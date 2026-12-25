/* node tests/game.test.js [headsup|six|phone|trainer|lab]  — plays the real page in Chromium */
const { chromium } = require('playwright'), path = require('path');
const part = process.argv[2] || 'headsup', shots = process.env.SHOTS;
const URL_ = 'file://' + path.join(__dirname, '..', 'index.html');
const ok = (n, p, i) => { console.log((p ? 'ok   ' : 'FAIL ') + part + ': ' + n + (i ? '  ' + i : '')); if (!p) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(), phone = part === 'phone' || part === 'phonetrainer';
  const p = await b.newPage({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: phone, hasTouch: phone, reducedMotion: 'reduce' });
  const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) errs.push(m.text()); });
  await p.route(/fonts\./, (r) => r.abort());
  await p.goto(URL_);
  const shot = (n) => shots && p.screenshot({ path: path.join(shots, part + '-' + n + '.png') });
  if (part === 'headsup' || part === 'six' || part === 'phone' || part === 'allin') {
    await p.click('#introDeal');
    if (part === 'six') await p.evaluate(() => { const s = document.getElementById('seatSelect'); s.value = '6'; s.dispatchEvent(new Event('change')); });
    const end = Date.now() + 50000, seen = { solved: 0, est: 0, chart: 0, sizes: 0, streets: {} };
    let stall = 0, last = '', maxWait = 0, t0 = Date.now(), hands = 0, bad = [], cut = [], shotDone = {};
    while (Date.now() < end && stall < 12000) {
      const st = await p.evaluate(() => {
        const g = __lab.G, vis = (e) => e && !e.disabled && e.offsetParent;
        const go = document.getElementById('goRematch'); if (go && go.offsetParent) { go.click(); return { k: 'rematch' + __lab.G.handNo + Math.random() }; }
        const v = document.getElementById('vcContinue');
        if (v) { const d = g.decisions[g.decisions.length - 1]; const r = { k: 'verdict' + g.handNo + g.decisions.length, street: d.street, solved: !!d.solved, chart: !!d.chart, tier: d.tier, loss: d.evLoss, line: d.reason, live: Object.values(g.folded).filter((x) => !x).length, between: !!d.user.between, t: d.act.t, wide: document.documentElement.scrollWidth - innerWidth, far: !!d.solved && d.act.t === 'bet' && !d.mix.some((m) => m.type === 'bet' && !m.between && (m.allin || m.size >= d.act.amt * 0.88)), bad: d.mix.some((m) => !isFinite(m.ev)) || !d.mix.includes(d.user) || /NaN|undefined/.test(document.getElementById('verdictBand').textContent + document.getElementById('coachStrip').textContent) }; return r; }
        const deal = document.getElementById('dealBtn'); if (vis(deal)) { const tot = g.seats.reduce((s, x) => s + g.stacks[x.id], 0), st = g.seats.reduce((s, x) => s + g.startTotals[x.id], 0); deal.click(); return { k: 'deal' + g.handNo, leak: Math.abs(tot - st) }; }
        const bt = ['actFold', 'actCheckCall', 'actBetRaise'].map((i) => document.getElementById(i));
        if (bt.some(vis)) return { k: 'act' + g.handNo + g.street + g.log.length, act: true, street: g.street, can: bt.map(vis).map(Boolean), slider: !document.getElementById('sizeRow').hidden };
        return { k: 'wait' };
      });
      if (st.k === 'wait' || st.k === last) { await p.waitForTimeout(25); stall = Date.now() - t0; maxWait = Math.max(maxWait, stall); continue; }
      last = st.k; t0 = Date.now(); stall = 0;
      if (st.k.startsWith('verdict')) {
        if (st.bad) bad.push(st.line); if (st.far) bad.push('priced beyond the solved sizes'); if (st.wide > 0) bad.push('verdict overflows by ' + st.wide); seen[st.solved ? 'solved' : st.chart ? 'chart' : 'est']++;
        if (st.street !== 'preflop' && st.live === 2 && !st.solved && st.t !== 'fold') bad.push('unsolved heads-up ' + st.street);
        if (st.solved) { seen.streets[st.street] = (seen.streets[st.street] || 0) + 1; if (st.between) seen.sizes++; if (st.t === 'bet' && !shotDone.v) { shotDone.v = 1; await shot('verdict'); await p.evaluate(() => { document.getElementById('coachStrip').scrollIntoView(); }); await shot('why'); await p.evaluate(() => window.scrollTo(0, 0)); } }
        await p.evaluate(() => document.getElementById('vcContinue').click());
      } else if (st.k.startsWith('deal')) { hands++; if (st.leak > 0.05) bad.push('chips leaked ' + st.leak); }
      else if (st.act) {
        if (phone) {
          const c = await p.evaluate(() => { window.scrollTo(0, 0); const a = document.getElementById('actionArea').getBoundingClientRect(), h = document.getElementById('heroCards').getBoundingClientRect(), bd = document.getElementById('board').getBoundingClientRect(); return { cards: a.top - h.bottom, board: h.top - bd.bottom, btn: innerHeight - document.getElementById('actCheckCall').getBoundingClientRect().bottom, wide: document.documentElement.scrollWidth - innerWidth }; });
          if (c.cards < 0 || c.board < 0 || c.btn < 0 || c.wide > 0) cut.push(JSON.stringify(c));
        }
        if (st.street !== 'preflop' && !shotDone[st.street]) { shotDone[st.street] = 1; await shot(st.street); }
        await p.evaluate((x) => {
          const r = x.jam ? 0 : Math.random(), pre = x.street === 'preflop', $ = (i) => document.getElementById(i);
          if (x.can[2] && r < (pre ? 0.25 : 0.4)) { if (x.slider) { const s = $('sizeSlider'); s.value = +s.min + (s.max - s.min) * (x.jam ? 1 : Math.pow(Math.random(), 4)); s.dispatchEvent(new Event('input')); } $('actBetRaise').click(); }
          else if (x.can[0] && (r > 0.93 || !x.can[1])) $('actFold').click(); else $('actCheckCall').click();
        }, Object.assign(st, { jam: part === 'allin' }));
      }
    }
    if (stall >= 12000) console.log('      stuck at', await p.evaluate(() => { const g = __lab.G; return JSON.stringify({ phase: g.phase, street: g.street, toAct: g.toAct, stacks: g.stacks, bets: g.bets, folded: g.folded, solve: g.solve && { acts: g.solve.acts, done: !!g.solve.sol }, over: __lab.SES.over, rec: !!(g.recHolder && g.recHolder.rec), band: document.getElementById('verdictBand').textContent.slice(0, 80), banner: document.getElementById('banner').textContent }); }));
    ok('no stall', stall < 12000, 'longest wait ' + maxWait + 'ms'); ok('hands finished', hands >= 5, String(hands));
    ok('verdicts sound', !bad.length, bad.slice(0, 4).join(' | ')); console.log('     ', JSON.stringify(seen));
    if (part === 'headsup' || part === 'phone') ok('solver graded postflop play', seen.solved >= 5);
    if (phone) ok('cards, board and buttons visible without scrolling', !cut.length, cut.slice(0, 2).join(' '));
  }
  if (part === 'trainer' || part === 'phonetrainer') {
    await p.click('#introClose'); await p.click('#trainBtn');
    const ids = ['open', 'defend', 'flopbet', 'flopdef', 'turn', 'riverbet', 'rivercall'], waits = [];
    for (const id of ids) for (let k = 0; k < (phone ? 1 : 3); k++) {
      const t = Date.now();
      if (!k) await p.click('.tr-sk[data-s="' + id + '"]'); else await p.keyboard.press('Space');
      await p.waitForFunction(() => { const o = document.getElementById('trOpts'); return o && !o.hidden && !document.getElementById('trNext'); }, null, { timeout: 25000 });
      waits.push(Date.now() - t);
      if (!k) await shot(id + '-q');
      const n = await p.locator('#trOpts button').count(); await p.locator('#trOpts button').nth((Math.random() * n) | 0).click();
      const r = await p.evaluate(() => ({ t: document.getElementById('trAnswer').textContent, s: document.querySelector('.tr-skill').textContent, name: document.querySelector('.tr-sk.on .sk-n').textContent, w: document.documentElement.scrollWidth - innerWidth }));
      ok(id + ' ' + (k + 1), !/NaN|undefined|Infinity/.test(r.t) && r.s === r.name && r.w <= 0, r.t.slice(1, 120).replace(/\s+/g, ' '));
      if (!k) { await p.waitForTimeout(80); await shot(id + '-a'); }
    }
    const n = +(await p.locator('#trStats b').nth(3).textContent());
    await p.reload(); await p.click('#trainBtn').catch(() => {}); await p.waitForTimeout(200);
    ok('progress survives a reload', n > 0 && +(await p.locator('#trStats b').nth(3).textContent()) === n, n + ' spots'); console.log('      waits', waits.join(' '));
  }
  if (part === 'lab') {
    await p.click('#introClose'); await p.click('#scenarioBtn');
    const n = await p.locator('.sc-preset').count(), out = {};
    for (let i = 0; i < n; i++) {
      await p.locator('.sc-preset').nth(i).click(); await p.click('#scSolve');
      await p.waitForFunction(() => document.querySelector('.sc-verdict') && !document.getElementById('scStatus').textContent, null, { timeout: 25000 });
      const t = await p.locator('#scOut').innerText(); ok('preset ' + (i + 1), !/NaN|undefined/.test(t), t.slice(0, 150).replace(/\s+/g, ' ')); if (i < 2) await shot('p' + i);
    }
    for (const pos of ['ip', 'oop']) { await p.locator('.sc-preset').nth(3).click(); await p.selectOption('#scPos', pos); await p.click('#scSolve'); await p.waitForFunction(() => document.querySelector('.sc-verdict') && !document.getElementById('scStatus').textContent, null, { timeout: 25000 }); out[pos] = await p.locator('.ob').innerText(); }
    ok('position changes the answer', out.ip !== out.oop);
  }
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | ')); await b.close();
})().catch((e) => { ok('ran to the end', false, e.message.slice(0, 300)); process.exit(1); });

/* node tests/fuzz.test.js [seed] — random stacks, bets and ranges must always solve cleanly */
const { E, solve, ok } = require('./load.js');
let s = +(process.argv[2] || 1); const R = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
const end = Date.now() + 40000; let n = 0, slow = 0, bad = [];
while (Date.now() < end) {
  const d = []; while (d.length < 9) { const c = (R() * 52) | 0; if (!d.includes(c)) d.push(c); }
  const nb = 3 + ((R() * 3) | 0), stack = Math.round((R() < 0.3 ? 0.3 + R() * 3 : 3 + R() * 120) * 100) / 100, oop = R() < 0.5;
  const bet = Math.min(stack, Math.round(R() * stack * 100) / 100), kind = R();
  const p = { board: d.slice(4, 4 + nb), hero: d.slice(0, 2), vilHand: d.slice(2, 4), pot: Math.round((1 + R() * 40) * 100) / 100, stack, heroIsOOP: oop, budgetMs: 1, seed: n,
    toAct: (R() * 2) | 0, raises: (R() * 4) | 0, inv: [0, 0], heroRange: new Array(1326).fill(0).map(() => (R() < 0.4 ? R() : 0)), vilRange: new Array(1326).fill(0) };
  if (kind < 0.6) p.inv[1 - p.toAct] = bet; if (kind < 0.2) p.inv[p.toAct] = Math.round(bet * R() * 100) / 100;
  const dens = R() < 0.2 ? 0.004 : R(); for (let i = 0; i < 1326; i++) if (R() < dens) p.vilRange[i] = R();
  const t = Date.now(); let r;
  try { r = solve(p); } catch (e) { bad.push(e.message + ' ' + JSON.stringify(Object.assign({}, p, { heroRange: 0, vilRange: 0 }))); n++; continue; }
  slow = Math.max(slow, Date.now() - t); n++;
  if (!r) { bad.push('null'); continue; }
  for (const k in r.nodes) { const q = r.nodes[k];
    if (q.probs.some((x) => !(x >= 0 && x <= 1.0001)) || (q.evs && q.evs.some((x) => !isFinite(x) || Math.abs(x) > p.pot + 2 * stack + 1)) || (q.equity !== undefined && !(q.equity >= -1e-6 && q.equity <= 1.000001))) { bad.push('bad numbers at "' + k + '" ' + JSON.stringify({ b: p.board, pot: p.pot, stack, inv: p.inv, t: p.toAct, ev: q.evs, eq: q.equity })); break; } }
}
ok(n + ' random spots solve cleanly', !bad.length, 'slowest ' + slow + 'ms ' + [...new Set(bad)].slice(0, 3).join(' | '));

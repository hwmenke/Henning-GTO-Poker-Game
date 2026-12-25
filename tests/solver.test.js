/* node tests/solver.test.js [theory|streets|flop|all] */
const { E, solve, cards, ok } = require('./load.js');
const part = process.argv[2] || 'all', want = (p) => part === 'all' || part === p;
const only = (hands) => { const r = new Array(1326).fill(0); for (const h of hands) { const [a, b] = cards(h); r[E.comboId(a, b)] = 1; } return r; };
const any = () => Array.from(E.fullRange());
const near = (a, b, t) => Math.abs(a - b) <= t;

if (want('theory')) {
  /* Nuts-or-air against bluff-catchers has a known answer: bluffs per value bet
     = bet / (pot + bet), and villain calls pot / (pot + bet). */
  const board = cards('Ks Kd 8c 5h 2s'), nuts = ['Kh Kc', '8s 8h', '8s 8d', '8h 8d'];
  const air = ['4c 3c', '4d 3d', '4h 3h', '4s 3s', '4c 3d', '4d 3h', '4h 3s', '4s 3c'];
  const ids = new Set(nuts.map((h) => E.comboId(...cards(h))));
  for (const bet of [0.5, 1, 2]) {
    const r = solve({ board, pot: 10, stack: 10 * bet, inv: [0, 0], toAct: 0, heroIsOOP: true, hero: cards('Kh Kc'), heroRange: only([...nuts, ...air]),
      vilRange: only(['Ah Ac', 'Ad As', 'Ah Ad', 'Ac As', 'Qh Qc', 'Qd Qs']), iters: 2000, menu: { bets: [bet], raises: [], maxRaises: 0, jam: 0 } });
    const n = r.nodes[''], A = n.acts.length; let v = 0, b = 0, c = 0;
    r.heroIds.forEach((id, i) => { if (ids.has(id)) v += n.probs[i * A + 1]; else b += n.probs[i * A + 1]; });
    r.vilIds.forEach((id, i) => { c += r.nodes.b0.probs[i * 2 + 1]; });
    ok('bluff ratio at ' + bet + 'x pot', near(b / v, bet / (1 + bet), 0.02), (b / v).toFixed(3) + ' vs ' + (bet / (1 + bet)).toFixed(3));
    ok('call rate at ' + bet + 'x pot', near(c / r.vilIds.length, 1 / (1 + bet), 0.02), (c / r.vilIds.length).toFixed(3) + ' vs ' + (1 / (1 + bet)).toFixed(3));
  }
}
if (want('streets')) {
  const spots = [
    ['river', { board: cards('Ks 9d 4c 2h 7s'), pot: 10, stack: 40, inv: [0, 0], toAct: 0, heroIsOOP: true }, 0.01],
    ['river, odd bet faced', { board: cards('Ks 9d 4c 2h 7s'), pot: 10, stack: 40, inv: [0, 6.3], toAct: 0, heroIsOOP: true }, 0.01],
    ['river, facing all-in', { board: cards('Ks 9d 4c 2h 7s'), pot: 10, stack: 12, inv: [12, 0], toAct: 1, heroIsOOP: false }, 0.01],
    ['turn', { board: cards('Ks 9d 4c 2h'), pot: 10, stack: 40, inv: [0, 0], toAct: 0, heroIsOOP: true, iters: 300 }, 0.03],
    ['turn, facing a raise', { board: cards('Ks 9d 4c 2h'), pot: 10, stack: 60, inv: [5, 17], toAct: 0, raises: 1, heroIsOOP: true, iters: 300 }, 0.03],
  ];
  for (const [name, p, tol] of spots) {
    const r = solve(Object.assign({ hero: cards('Ah Kd'), heroRange: any(), vilRange: any() }, p)), n = r.nodes[''];
    ok(name + ': exploitability', r.exploit < tol, (r.exploit * 100).toFixed(2) + '% pot, ' + r.ms + 'ms');
    ok(name + ': folding is worth 0', n.acts.every((a, i) => a.k !== 'f' || Math.abs(n.evs[i]) < 1e-9));
    ok(name + ': EV of a bet = sum of its replies', n.replies.every((q, i) => !q || near(q.reduce((s, x) => s + x.p * x.ev, 0), n.evs[i], 1e-6)));
    ok(name + ': reply shares add to 1', n.replies.every((q) => !q || near(q.reduce((s, x) => s + x.p, 0), 1, 1e-6)));
  }
  /* calling an all-in on the river is plain pot-odds arithmetic */
  const r = solve({ board: cards('Ks 9d 4c 2h 7s'), pot: 10, stack: 12, inv: [12, 0], toAct: 1, heroIsOOP: false, hero: cards('9h 8h'), heroRange: any(), vilRange: any() });
  const n = r.nodes[''], i = n.acts.findIndex((a) => a.k === 'c');
  ok('all-in call EV matches pot odds', near(n.evs[i], n.equity * 22 - (1 - n.equity) * 12, 1e-6), n.evs[i].toFixed(3));
}
if (want('flop')) {
  /* The flop solve shares strategies between similar hands on later streets. Compare its flop
     decisions with a slower solve that keeps every card separate, and with the old heuristic. */
  const later = { bets: [0.75], raises: [], maxRaises: 0, jam: 0 }, menu = { bets: [0.33, 0.75], raises: [], maxRaises: 0, jam: 0 };
  const boards = process.argv[3] ? [process.argv[3]] : ['Ks 9d 4c', '9h 8h 4c'];
  for (const b of boards) {
    const base = { board: cards(b), pot: 6, stack: 40, inv: [0, 0], toAct: 0, heroIsOOP: true, hero: cards('Ah Kd'), heroRange: any(), vilRange: any(), cap: 60, menu, laterMenu: later, seed: 5, rootVals: true, exploit: false };
    const ref = solve(Object.assign({ noBuckets: true, iters: 40000 }, base)), q = solve(Object.assign({ iters: 800 }, base)), A = 3;
    let L = 0, H = 0, eS = 0, eH = 0; const n = ref.heroIds.length, vil = E.fullRange();
    for (let i = 0; i < n; i++) {
      const v = ref.rootVals.map((x) => x[i]), top = Math.max(...v), id = ref.heroIds[i];
      for (let a = 0; a < A; a++) L += q.nodes[''].probs[i * A + a] * (top - v[a]);
      const h = E.recommend({ hero: [E.COMBO_A[id], E.COMBO_B[id]], board: base.board, pot: 6, toCall: 0, heroRange: vil, vilRange: vil, street: 'flop', effStack: 40 });
      const hb = h.actions.find((x) => x.action === 'bet').ev, hc = h.actions.find((x) => x.action === 'check').ev;
      eS += Math.abs((q.rootVals[1][i] - q.rootVals[0][i]) - (v[1] - v[0])); eH += Math.abs((hb - hc) - ((v[1] + v[2]) / 2 - v[0]));
      const f = h.actions.find((x) => x.action === 'bet').freq;
      H += (1 - f) * (top - v[0]) + f * (top - (v[1] + v[2]) / 2);
    }
    L /= n * 6; H /= n * 6;
    ok('flop decisions on ' + b, L < 0.01, 'solver gives up ' + (L * 100).toFixed(2) + '% of the pot, old heuristic ' + (H * 100).toFixed(2) + '%');
    ok('bet-versus-check EV gap on ' + b, eS < eH, 'average error: solver ' + (eS / n / 6 * 100).toFixed(1) + '% of the pot, old heuristic ' + (eH / n / 6 * 100).toFixed(1) + '%');
  }
}

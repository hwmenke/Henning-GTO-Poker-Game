/* Loads the engine and the worker code straight out of index.html, so the tests
   always run against exactly what ships. */
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const get = (id) => html.match(new RegExp('<script[^>]*id="' + id + '"[^>]*>([\\s\\S]*?)</script>'))[1];
global.self = { postMessage() {} };
module.exports = new Function(get('engineScript') + '\n' + get('outcomesScript') + '\n' + get('workerCode') +
  '\n;return { E: globalThis.PokerEngine, O: globalThis.PokerOutcomes, solve: solvePostflop };')();
module.exports.cards = (s) => s.split(' ').map(module.exports.E.parseCard);
let failed = 0;
module.exports.ok = (name, pass, info) => { console.log((pass ? 'ok   ' : 'FAIL ') + name + (info ? '  ' + info : '')); if (!pass) { failed++; process.exitCode = 1; } };

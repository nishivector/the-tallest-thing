// The storms that should lose: silent, always holding, and tapping or holding steadily over the town or anywhere. Then one that thinks, which should win.
// usage: node mindless.mjs [runs per player]
import { Sim, STEP, SQUALLS } from './sim.js';
import { think } from './bot.mjs';
const N = +process.argv[2] || 20; let bad = 0;
const run = (seed, field, act) => { const s = new Sim(seed, field); s.begin(); while (s.state === 'play' && s.time < 600) { act(s); s.step(); s.events.length = 0; } return s; };
const show = (name, r, must) => { const won = r.filter(s => s.state === 'win').length; if (!must) bad += won; console.log(name.padEnd(30), `won ${won}/${r.length}`, `reached squall ${(r.reduce((a, s) => a + s.squall + 1, 0) / r.length).toFixed(1)} of ${SQUALLS.length}`, `${(r.reduce((a, s) => a + s.time, 0) / r.length).toFixed(0)}s`, must ? 'lights ' + r.map(s => s.lights).join('') + ' wasted ' + r.map(s => s.wasted).join(',') : ''); };
for (const [name, f] of [['phone', 7.2], ['wide', 11]]) {
  console.log(name); const many = (n, make) => show(n, Array.from({ length: N }, (_, i) => run(100 + i * 77, f, make(i))));
  many('silent', () => () => {}); many('always holding', () => s => s.press(true));
  for (const [on, off] of [[0.05, 0.3], [0.3, 0.3], [0.8, 0.3], [1.4, 0.4]]) for (const where of ['town', 'sweeping', 'anywhere', 'nearest']) many(`${on}s, ${where}`, i => { let was = 0; return s => { const T = on + off, k = (s.time + i * 0.13) % T; if (k < was) { if (where === 'anywhere') s.move((Math.random() * 2 - 1) * f); } was = k; if (where === 'sweeping') s.move(Math.sin(s.time * 0.8 + i) * f); if (where === 'nearest' && s.walkers[0]) s.move(s.walkers.reduce((a, b) => Math.abs(b.x) < Math.abs(a.x) ? b : a).x); s.press(k < on); }; });
  for (const [n, lag] of [['thinks', 0], ['thinks, slowly', 0.13]]) show(n, Array.from({ length: N }, (_, i) => run(9 + i * 31, f, (() => { let q = [], next = 0; return s => { q.push({ t: s.time + lag, ...think(s) }); while (q.length && q[0].t <= s.time) { const a = q.shift(); s.move(a.x); s.press(a.hold); } }; })())), true);
}
console.log(bad ? `${bad} mindless wins` : 'PASS: no mindless wins');

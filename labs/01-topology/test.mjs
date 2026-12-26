// node labs/01-topology/test.mjs
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { writeFileSync } from 'node:fs';
import './physics.js';
const P = globalThis.Physics, { TAU } = P;
const ok = (name, extra = '') => console.log('ok  ' + name + (extra && '  ' + extra));

// --- loops
const circle = (cx, cy, r, turns = 1, n = 240, wob = 0) => Array.from({ length: n }, (_, i) => {
  const a = TAU * turns * i / n, R = r * (1 + wob * Math.sin(5 * a / turns)); return [cx + R * Math.cos(a), cy + R * Math.sin(a)];
});
assert.equal(P.winding(circle(0, 0, 50), [0, 0]), 1);
assert.equal(P.winding(circle(0, 0, 50, -2), [0, 0]), -2);
assert.equal(P.winding(circle(90, 0, 50), [0, 0]), 0);
for (const [name, pts, w] of [['wobbly', circle(0, 0, 90, 1, 240, .4), 1], ['double', circle(10, 0, 90, 2, 240, .2), 2], ['beside', circle(150, 0, 90), 0]]) {
  let q = P.resample(pts, 160);
  for (let i = 0; i < 9000; i++) { q = P.tighten(q, [0, 0], 14); if (i % 5 == 0) q = P.resample(q, 160); }
  const L = P.loopLength(q);
  assert.equal(P.winding(q, [0, 0]), w);
  if (w) assert.ok(Math.abs(L - w * TAU * 14) < 3, name + ' ' + L); else assert.ok(L < 3, name + ' ' + L);
  ok('loop tightens: ' + name, 'length ' + L.toFixed(2));
}

// --- cone: closed trips turn the arrow by winding * deficit, whatever their shape
for (const [turns, wob] of [[1, 0], [1, .7], [2, .3], [-1, .5], [0, 0]]) {
  const D = 1.1; let a = .3, n = 4000, last = null, first;
  for (let i = 0; i <= n; i++) {
    const s = i / n, phi = turns ? TAU * turns * s + wob * Math.sin(3 * TAU * s) : Math.sin(TAU * s);
    if (last === null) first = a; else a = P.carry(a, phi - last, D);
    last = phi;
  }
  // Relative to the outward direction, which is back where it was.
  assert.ok(Math.abs(P.wrap(a - first - turns * D)) < 1e-9);
}
ok('cone: turning = winding x deficit');

// --- two slits: one worker per run, reference.js holds the zero-flux patterns the page compares with
const PI = Math.PI, jobs = {
  base: {}, half: { phi: PI }, full: { phi: TAU }, outside: { phi: PI, place: 'outside' },
  one: { open: [true, false] }, oneHalf: { phi: PI, open: [true, false] },
  smooth: { phi: 2 }, right: { phi: 2, gauge: 0 }, slit: { phi: 2, gauge: PI / 2 },
};
const code = `import(${JSON.stringify(new URL('./physics.js', import.meta.url).href)}).then(() => {
  const { parentPort, workerData } = require('node:worker_threads'), s = new Physics.TwoSlit(workerData);
  s.advance(100); const norm = s.norm(); s.advance(Physics.STEPS - 100); parentPort.postMessage({ hits: [...s.hits], norm });
})`;
const R = {}, queue = Object.entries(jobs);
await Promise.all(Array.from({ length: Math.min(3, availableParallelism()) }, async () => {
  for (let j; (j = queue.shift());) R[j[0]] = await new Promise((res, rej) =>
    new Worker(code, { eval: true, workerData: j[1] }).once('message', res).once('error', rej));
}));
const ref = new URL('./reference.js', import.meta.url);
if (process.argv.includes('--write-reference')) writeFileSync(ref,
  '// Zero-flux screen patterns from physics.js. Rebuild: node test.mjs --write-reference\n' +
  'globalThis.REFERENCE = ' + JSON.stringify({ two: R.base.hits.map(v => +v.toPrecision(5)), one: R.one.hits.map(v => +v.toPrecision(5)) }) + ';\n');
await import(ref);
// Share of the pattern that moved: 0 = identical, 1 = no overlap.
const diff = (a, b) => { let s = 0, m = 0; a.forEach((v, i) => { s += Math.abs(v - b[i]); m += v + b[i]; }); return s / m; };
const same = (name, a, b) => { const d = diff(a, b); assert.ok(d < 1e-3, name + ' ' + d); ok(name, d.toExponential(1)); };
const mid = P.GRID.h / 2;
assert.ok(Math.abs(R.half.norm - 1) < 1e-3); ok('probability conserved', R.half.norm.toFixed(5));
assert.ok(R.half.hits[mid] < .05 * R.base.hits[mid]); ok('half quantum: bright centre goes dark', 'moved ' + diff(R.half.hits, R.base.hits).toFixed(2));
same('full quantum: back to the original', R.full.hits, R.base.hits);
same('flux outside both slits: nothing', R.outside.hits, R.base.hits);
same('one slit open: nothing', R.oneHalf.hits, R.one.hits);
same('gauge, ray to the right', R.right.hits, R.smooth.hits);
same('gauge, ray through a slit', R.slit.hits, R.smooth.hits);
same('reference.js, two slits', REFERENCE.two, R.base.hits);
same('reference.js, one slit', REFERENCE.one, R.one.hits);

// node tools/test_steady.mjs : src/steady.js on made-up screens and computers. Every case: a screen, and how long a picture
// takes to draw at a given share of the pixels (graphics) and beside it (processor). What counts: even pictures.
import assert from 'node:assert/strict';
import { createSteady, SHARES, EASES } from '../src/steady.js';

/** hz: the screen. gpu(share, ease, t): ms the graphics need, cpu(ease, t): ms the processor needs. Pictures are shown at a turn of the screen. */
function run({ hz = 60, gpu, cpu = () => 4, seconds = 60, most = 60, halve = () => true, jitter = 0.4 }) {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
  const S = createSteady({ most, halve }), P = 1000 / hz, shown = [], changes = [];
  let t = 0;
  while (t < seconds * 1000) {
    if (S.turn(t + rnd() * jitter)) {
      const c = cpu(S.ease, t), g = gpu(S.share, S.ease, t); shown.push(t);
      S.drawn(c); if (S.changed) { S.changed = false; changes.push(+(t / 1000).toFixed(1)); }
      t += P * Math.max(1, Math.ceil(Math.max(c, g) / P - 0.02)); // the next turn the page hears of
    } else t += P;
  }
  const gaps = shown.slice(1).map((x, i) => x - shown[i]), tail = gaps.slice(Math.floor(gaps.length / 2)), usual = [...tail].sort((a, b) => a - b)[tail.length >> 1];
  return { S, changes, rate: 1000 / (tail.reduce((a, b) => a + b) / tail.length), uneven: tail.filter((d) => Math.abs(d - usual) > P / 2).length / tail.length, gaps };
}
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not ${b} +- ${by}`);

{ // fast enough: nothing changes, on any screen
  for (const [hz, rate] of [[60, 60], [75, 75], [90, 90], [120, 60], [144, 72], [165, 55], [240, 60]]) {
    const r = run({ hz, gpu: () => 5 }); near(r.rate, rate, 1, `${hz} Hz`); assert.equal(r.uneven, 0); assert.equal(r.changes.length, 0); assert.equal(r.S.share, 1); assert.equal(r.S.ease, 1);
  }
}
{ // pictures of 20 ms on a 60 Hz screen: fewer pixels bring them under 16.7 and they come evenly
  const r = run({ gpu: (s) => 4 + 16 * s }); near(r.rate, 60, 1.5, 'rate'); assert.ok(r.uneven < 0.03, `uneven ${r.uneven}`); assert.ok(r.S.share < 1 && r.S.share > 0.5);
}
{ // now under, now over: the worst kind, every third picture late
  let n = 0; const r = run({ gpu: (s) => (n++ % 3 ? 14 : 19) * s }); assert.ok(r.uneven < 0.03, `uneven ${r.uneven}`); near(r.rate, 60, 1.5, 'rate');
}
{ // the processor is slow, fewer pixels would not help: details nearer first, and 30 even pictures when that is not enough
  const r = run({ gpu: () => 5, cpu: (e) => 26 * (0.8 + 0.2 * e) }); near(r.rate, 30, 1, 'rate'); assert.ok(r.uneven < 0.03, `uneven ${r.uneven}`); assert.equal(r.S.share, 1);
}
{ // much too slow: the least of everything, and even
  const r = run({ gpu: (s) => 60 * s, seconds: 90 }); assert.ok(r.uneven < 0.05, `uneven ${r.uneven}`); near(r.rate, 30, 1, 'rate');
}
{ // a busy square for 20 s, then a quiet lane: back to the full picture, without going back and forth
  const r = run({ gpu: (s, e, t) => (t > 5000 && t < 25000 ? 24 : 9) * s, seconds: 120 }); assert.equal(r.S.share, 1); assert.ok(r.changes.length <= 9, `changes ${r.changes}`);
}
{ // always just too much at one step: tried again more and more seldom
  const r = run({ gpu: (s) => (s > 0.9 ? 18 : 12), seconds: 600 }); assert.ok(r.changes.length <= 14, `changes ${r.changes.length}`); assert.ok(r.uneven < 0.02, `uneven ${r.uneven}`);
}
{ // a very slow computer, a picture a second: down to the least within a quarter of a minute
  const r = run({ gpu: (s) => 1000 * s, seconds: 40 }); assert.equal(r.S.share, SHARES.at(-1)); assert.ok(r.changes[0] < 12 && r.changes.length <= 6, `changes ${r.changes}`);
}
{ // where it ended is where the next start begins, at the same number of pictures on a faster screen too
  const slow = createSteady({ from: [2, 1, 2] }); assert.deepEqual([slow.share, slow.ease, slow.every, slow.changed], [SHARES[2], EASES[1], 2, true]); assert.deepEqual(slow.found, [2, 1, 2]);
  const S = createSteady({ from: [0, 0, 2] }); for (let i = 0; i < 200; i++) S.turn(i * 1000 / 120); assert.equal(S.every, 4); assert.deepEqual(S.found, [0, 0, 2]);
  for (const from of [null, 'x', [9], [99, -4, 1], [0.5, 0, 1]]) { const Q = createSteady({ from }); assert.ok(SHARES.includes(Q.share) && EASES.includes(Q.ease)); }
}
{ // a pause (hidden page, loading) is no slow picture
  const S = createSteady({}); let t = 0; for (let i = 0; i < 300; i++) { if (S.turn(t)) S.drawn(4); t += i === 200 ? 5000 : 16.67; } assert.equal(S.share, 1); assert.equal(S.ease, 1); assert.equal(S.every, 1);
}
assert.ok(SHARES[0] === 1 && EASES[0] === 1);
console.log('steady: ok');

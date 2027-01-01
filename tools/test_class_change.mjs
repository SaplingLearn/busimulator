// When a class ends (src/class-times.js, src/class-doors.js, setClasses in src/people-sim.js), in the streets as the game runs them:
// traffic and people in one step (src/life-core.js), the walls that hide things, a player on Marsh Plaza who slowly looks round.
//
//   node tools/test_class_change.mjs                    10:45 on a weekday, seeds 7, 11, 17
//   node tools/test_class_change.mjs --seeds 1,2,3      other crowds
//   node tools/test_class_change.mjs --at kenmore,union --end 12.25 --look     other places, another class: numbers only, nothing is judged
//                                       (--series all along, --every 15 how often, --after 4.3 how long, --modes on, --share 0.5 as with quality low)
//
// Fails on:
//   1. a wave that is none: fewer than WAVE times as many who walk 0.15 to 0.4 h after the end as 0.1 h before it, or not gone after 0.9 h
//   2. somebody who appears or vanishes in the camera's sight (but at a train's or a bus's door)
//   3. more who cross against the light than without classes; anybody who starts on "stop" and is none of those few
//   4. a jam: at a kerb longer than a light takes, somebody held up long, two in one place; also after three classes in a row
//   5. more people than there are places for, or a step that takes more than SLOWER times as long
//   6. streets that are not the very same as ever once it is no day with classes
//   7. somebody who sits down where the player sits, rooms and doors that empty at different times, src/class-doors.js out of date
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { loadWorld, readJson, ROOT } from './robot/world.mjs';
import { classDoors, written } from './make_class_doors.mjs';
import { createLifeCore, FRAME_LENGTH, IN, STEP } from '../src/life-core.js';
import { createOccluders } from '../src/occlusion.js';
import { ST } from '../src/people-sim.js';
import { SPOT } from '../src/people-places.js';
import { landY } from '../src/land.js';
import { SPOT_FIELDS } from '../src/poses.js';
import { CLASSES, isClassDay, letOut, lull } from '../src/class-times.js';
import { CLASS_DOORS } from '../src/class-doors.js';
import { classAt } from '../src/inside-places.js';

const args = process.argv.slice(2), opt = (name, or) => { const k = args.indexOf(name); return k < 0 ? or : args[k + 1]; };
const SEEDS = opt('--seeds', '7,11,17').split(',').map(Number), END = Number(opt('--end', 10.75)), LOOK = args.includes('--look'), MODES = opt('--modes', 'off,on').split(',');
const PLACES = { marsh: [80, -32.6], kenmore: [820, 120], packards: [-1300, -200], union: [-60, 0], west: [-640, -80], stop: [271, 31] }, AT = opt('--at', 'marsh').split(',');
const WAVE = 1.5, NEARER = 1.3, BACK = 1.15, SLOWER = 1.2, LIGHT = 110, KERB = 20, AFTER = Number(opt('--after', 1.05));
let failed = 0;
const check = (ok, what, more = '') => { if (!ok) failed++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? `  (${more})` : ''}`); };

const w = await loadWorld(), { net, places } = w;
const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 6000), M = new THREE.Matrix4(), frustum = new THREE.Frustum();
const occluders = await createOccluders({ collision: w.base, camera: {}, models: readJson('public/data/building-models.json') });

/** One crowd from `before` h before the end of the class to `after` h after it. told: it was a day with classes, and is none now. mine: a seat the player has.
 *  slower: from that hour on half as many, as when the quality is turned down. */
function run(seed, [fx, fz], classes, { end = END, before = 0.35, after = AFTER, turning = 90, share = 1, told = false, mine = null, slower = 0 } = {}) {
  const core = createLifeCore({ net, signals: w.signals, layout: w.layout, decks: w.decks, places, collision: w.base, seed, occluders });
  core.electric(Uint8Array.from({ length: 64 }, (_, i) => (i % 4 === 1 ? 1 : 0)));
  const P = core.people, N = P.N, p = w.parked, I = new Float64Array(IN.length), F = new Float32Array(FRAME_LENGTH);
  core.posts(w.posts); core.spots(w.spots);
  core.parked = { n: p.length, x: p.map((c) => c.x), z: p.map((c) => c.z), h: p.map((c) => c.h), hl: p.map((c) => c.hl), hw: p.map((c) => c.hw) };
  if (classes) core.classes(true); else if (told) { core.classes(true); core.classes(false); }
  if (share < 1) core.share({ people: share });
  const T0 = 1_780_000_000 + seed * 37, h0 = end - before, steps = Math.round((before + after) * 60 / STEP);
  let T = T0, yaw = -0.17;
  const go = (from) => {
    yaw = -0.17 + (T - T0) / turning * 2 * Math.PI;
    camera.position.set(fx + Math.sin(yaw) * 3, landY(fx, fz) + 2.2, fz + Math.cos(yaw) * 3); camera.rotation.set(0, yaw, 0); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
    frustum.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    I[IN.now] = from; I[IN.target] = T; I[IN.hours] = h0 + (T - T0) / 60; I[IN.cars] = I[IN.people] = 1; I[IN.fx] = I[IN.px] = fx; I[IN.fz] = I[IN.pz] = fz; I[IN.py] = landY(fx, fz);
    I[IN.near] = camera.near; I[IN.aspect] = camera.aspect; I[IN.occlusion] = 1; camera.position.toArray(I, IN.eye); I.set(camera.matrixWorldInverse.elements, IN.view); I.set(camera.projectionMatrix.elements, IN.projection);
    frustum.planes.forEach((q, i) => { const o = IN.planes + i * 4; I[o] = q.normal.x; I[o + 1] = q.normal.y; I[o + 2] = q.normal.z; I[o + 3] = q.constant; });
    core.go(I, () => F, () => {});
  };
  go(T);
  const r = { seed, at: [], sum: 0, appeared: [], vanished: [], jay: 0, red: 0, entries: 0, most: 0, ms: 0, longest: 0, kerb: 0, held: 0, twice: 0, boarded: 0, onHim: 0, N }, took = new Float64Array(steps);
  const was = new Int32Array(N), px = new Float32Array(N), pz = new Float32Array(N), waits = new Float32Array(N), stands = new Float32Array(N), over = new Map();
  const near = (x, z) => places.hotspots.some((h) => h.kind === 'bus' && Math.hypot(h.x - x, h.z - z) < h.r + 15);
  const seen = (x, z) => core.seen(x, 1 + landY(x, z), z, 0.5, 140);
  for (let n = 0; n < steps; n++) {
    for (let i = 0; i < N; i++) { was[i] = P.state[i] ? P.look[i] + 1 : 0; if (was[i] && (P.act[i] === P.ACT.vanish || P.act[i] === P.ACT.board)) was[i] = -was[i]; px[i] = P.shown.x[i]; pz[i] = P.shown.z[i]; }
    if (slower && h0 + (T - T0) / 60 >= slower) { core.share({ people: 0.5 }); slower = 0; }
    T += STEP; go(T - STEP); took[n] = P.ms;
    const now = core.time;
    for (let i = 0; i < N; i++) {
      const id = P.state[i] ? P.look[i] + 1 : 0, old = was[i];
      if (id !== Math.abs(old)) {
        waits[i] = stands[i] = 0;
        if (old > 0 && seen(px[i], pz[i])) r.vanished.push(`${px[i].toFixed(0)}, ${pz[i].toFixed(0)} at ${I[IN.hours].toFixed(2)}`);
        if (id && P.act[i] !== P.ACT.board && seen(P.x[i], P.z[i]) && !near(P.x[i], P.z[i])) r.appeared.push(`${P.x[i].toFixed(0)}, ${P.z[i].toFixed(0)} at ${I[IN.hours].toFixed(2)}`);
      }
      if (!id) continue;
      if (mine && P.spotOf[i] >= 0 && Math.hypot(P.spots.x[P.spotOf[i]] - mine[0], P.spots.z[P.spotOf[i]] - mine[1]) < 0.5) r.onHim++;
      if (P.enteredX[i] >= 0 && P.enteredAt[i] === now) { r.entries++; if (P.enteredJay[i]) r.jay++; else if (w.signals.crossingAt(P.enteredX[i], now) === 'stop') r.red++; }
      if (P.state[i] === ST.waitX) { waits[i] += STEP; r.longest = Math.max(r.longest, waits[i]); } else waits[i] = 0;
      if (P.state[i] === ST.walk && P.speed[i] < 0.15) { stands[i] += STEP; if (stands[i] > 8 && stands[i] - STEP <= 8) r.held++; } else stands[i] = 0;
    }
    if (n % 3 === 0) {
      for (let i = 0; i < P.used; i++) if (P.state[i]) for (let j = i + 1; j < P.used; j++) {
        if (!P.state[j] || Math.abs(P.x[i] - P.x[j]) > 0.35 || Math.hypot(P.x[i] - P.x[j], P.z[i] - P.z[j]) > 0.35 || (P.leader[i] >= 0 ? P.leader[i] : i) === (P.leader[j] >= 0 ? P.leader[j] : j)) { over.delete(i * N + j); continue; }
        const t = (over.get(i * N + j) ?? 0) + 3 * STEP; over.set(i * N + j, t); if (t > 3 && t - 3 * STEP <= 3) r.twice++;
      }
    }
    if (n % 15 === 0) {
      let walking = 0, close = 0, view = 0, wait = 0; const kerb = new Map(), kinds = {};
      for (let i = 0; i < N; i++) {
        if (!P.state[i]) continue;
        const d = Math.hypot(P.x[i] - fx, P.z[i] - fz), goes = P.act[i] !== P.ACT.spot && P.act[i] !== P.ACT.groupStand;
        { const s = P.spotOf[i], k = !goes ? (P.act[i] === P.ACT.groupStand ? 'group' : Object.keys(SPOT).find((n) => SPOT[n] === P.spots.kind[s]) ?? '?') : null; if (k) kinds[k] = (kinds[k] ?? 0) + 1; }
        if (goes) { walking++; if (d < 80) close++; if (seen(P.x[i], P.z[i])) view++; }
        if (P.state[i] === ST.waitX) { wait++; const c = P.rE[i * P.P.maxRoute + P.rK[i] + 1], k = `${c} ${Math.round(P.tx[i] / 12)}`; kerb.set(k, (kerb.get(k) ?? 0) + 1); }
      }
      const k = Math.max(0, ...kerb.values()); r.kerb = Math.max(r.kerb, k); r.most = Math.max(r.most, P.alive);
      r.at.push({ h: I[IN.hours] - end, walking, close, view, wait, kerb: k, alive: P.alive, kinds: JSON.stringify(kinds).replace(/["{}]/g, '') });
    }
  }
  for (let i = 0; i < N; i++) if (P.state[i]) r.sum += P.x[i] + P.z[i];
  r.ms = took.sort()[steps >> 1]; r.boarded = P.boarded; // (the middle one: other programs run on this computer, too)
  const mean = (a, b, k) => { const l = r.at.filter((q) => q.h >= a && q.h <= b); return l.reduce((s, q) => s + q[k], 0) / l.length; };
  r.of = (k, t = 0) => [mean(t - 0.12, t - 0.08, k), mean(t + 0.15, t + 0.4, k), mean(t + 0.86, t + 0.94, k)];
  return r;
}

if (LOOK) {
  for (const at of AT) for (const seed of SEEDS) for (const mode of MODES) {
    const r = run(seed, PLACES[at], mode === 'on', { share: Number(opt('--share', 1)) }), f = (v) => v.map((q) => q.toFixed(0)).join(' / ');
    console.log(`${at}, seed ${seed}, classes ${mode}: walking ${f(r.of('walking'))}, within 80 m ${f(r.of('close'))}, in the picture ${f(r.of('view'))}, at kerbs ${f(r.of('wait'))}; at most ${r.most} people, ${r.kerb} at one kerb, longest wait ${r.longest.toFixed(0)} s; ${r.entries} crossings, ${r.jay} against the light, ${r.red} on stop; held up ${r.held}, in one place ${r.twice}; appeared ${r.appeared.length}, vanished ${r.vanished.length}; ${r.boarded} boarded; step ${r.ms.toFixed(2)} ms`);
    if (args.includes('--series')) console.log(r.at.filter((_, k) => k % Number(opt('--every', 6)) === 0).map((q) => `   ${q.h.toFixed(2)}: ${q.walking} walk, ${q.close} near, ${q.view} seen, ${q.wait} wait (${q.kerb}), ${q.alive} in all; ${q.kinds}`).join('\n'));
    for (const n of [...r.appeared.slice(0, 3).map((a) => `appeared ${a}`), ...r.vanished.slice(0, 3).map((a) => `vanished ${a}`)]) console.log(`    ${n}`);
  }
  process.exit(0);
}

console.log('the hours and the doors');
{
  check(CLASSES.every(([from, to], k) => to > from && letOut(to) > 0.4 && letOut(to - 0.01) === 0 && letOut(to + 0.6) === 0 && lull(to - 0.1) > 0.4 && lull(to) === 0 && (!k || from > CLASSES[k - 1][1])), 'each class lets out as it ends, and that is over before the next one ends');
  let on = 0, late = 0; for (let room = 0; room < 400; room++) for (const [, to] of CLASSES) { if (classAt(1, room, 3, to - 0.01) >= 0) on++; if (classAt(1, room, 3, to + 0.01) >= 0) late++; }
  check(on > 400 && !late, 'the rooms inside empty at the same moment', `${on} full before, ${late} after`);
  check([0, 1, 2, 3, 4, 5, 6, 7, 8].map(isClassDay).join() === 'false,true,true,true,true,true,false,false,true' && !isClassDay(undefined), 'Monday to Friday');
  check(written(await classDoors(w)) === fs.readFileSync(path.join(ROOT, 'src/class-doors.js'), 'utf8'), 'src/class-doors.js is what tools/make_class_doors.mjs writes', `${CLASS_DOORS.length} doors`);
}

const all = { off: [], on: [] }, sum = (l, k) => l.reduce((a, r) => a + r[k], 0), f = (v) => v.map((q) => q.toFixed(0)).join(', ');
for (const seed of SEEDS) {
  const off = run(seed, PLACES[AT[0]], false), on = run(seed, PLACES[AT[0]], true), W = on.of('walking'), near = on.of('close'), was = off.of('walking'); all.off.push(off); all.on.push(on);
  console.log(`\n${AT[0]}, class until ${END}, seed ${seed}: walking 0.1 h before, 0.15 to 0.4 h after, 0.9 h after: ${f(W)} (without classes ${f(was)}); within 80 m ${f(near)} (${f(off.of('close'))})`);
  check(W[1] >= WAVE * W[0], `${WAVE} times as many walk when it has ended`, (W[1] / W[0]).toFixed(2));
  check(near[1] >= NEARER * near[0], `and ${NEARER} times as many round the player`, (near[1] / near[0]).toFixed(2));
  check(W[2] <= BACK * W[0], 'then it is calm again', (W[2] / W[0]).toFixed(2));
  check(!on.appeared.length && !on.vanished.length, 'nobody appears or vanishes in sight', `${[...on.appeared, ...on.vanished].slice(0, 4).join('; ') || 'none'}; without classes ${off.appeared.length + off.vanished.length}`);
  check(on.most <= on.N, 'nobody more than there are places for', `${on.most} of ${on.N}`);
  check(!on.red, 'nobody sets out on "stop" (but for the few who always do)', `${on.red}`);
  check(on.longest <= Math.max(LIGHT, off.longest) && on.kerb <= Math.max(off.kerb * 1.5, KERB) && on.held <= off.held + 2 && !on.twice, 'no jam', `at a kerb ${on.longest.toFixed(0)} s at most (${off.longest.toFixed(0)}), ${on.kerb} people at one (${off.kerb}), held up ${on.held} (${off.held}), two in one place ${on.twice}`);
}
console.log('\nall crowds together');
{ // (out of some 150 in each: as a share, and no more apart than chance takes them)
  const a = sum(all.on, 'jay'), n = sum(all.on, 'entries'), b = sum(all.off, 'jay'), m = sum(all.off, 'entries'), p = (a + b) / (n + m), chance = 2 * Math.sqrt(p * (1 - p) * (1 / n + 1 / m));
  check(a / n <= b / m + chance, 'no more cross against the light than without classes', `${a} of ${n}, without ${b} of ${m}; ${((a / n - b / m) * 100).toFixed(1)} in a hundred apart, chance alone up to ${(chance * 100).toFixed(1)}`);
}
check(sum(all.on, 'ms') <= SLOWER * sum(all.off, 'ms'), `a step takes no more than ${SLOWER} times as long`, `${(sum(all.on, 'ms') / SEEDS.length).toFixed(2)} ms, without ${(sum(all.off, 'ms') / SEEDS.length).toFixed(2)} ms`);
{ // three classes, one after the other: a queue that does not clear shows only later (somebody who found no room on an island stood in the lane, a car waited for him, and everybody for the car)
  const long = run(11, PLACES[AT[0]], true, { after: 4 }), later = [0, 1.5, 3].map((t) => long.of('walking', t));
  check(later.every((W) => W[1] >= WAVE * W[0] && W[2] <= BACK * W[0]), 'the next two classes let out as many', later.map(f).join(' | '));
  check(long.longest <= LIGHT && long.kerb <= KERB && !long.twice && !long.red, 'and no queue grows', `at a kerb ${long.longest.toFixed(0)} s at most, ${long.kerb} people at one`);
}
{
  const late = run(SEEDS[0], PLACES[AT[0]], true, { end: 20.75 }), without = run(SEEDS[0], PLACES[AT[0]], false, { end: 20.75 }), E = late.of('walking'), O = without.of('walking');
  check(E[1] >= 1.3 * E[0] && E[2] <= BACK * E[0] && E[2] >= 0.85 * O[2], 'after the last one in the evening a smaller one, and then no fewer are out than on any evening', `${f(E)}, without classes ${f(O)}`);
  const less = run(SEEDS[0], PLACES[AT[0]], true, { share: 0.5 }), W = less.of('walking');
  check(W[1] >= WAVE * W[0] && W[2] <= BACK * W[0] && less.most < 0.7 * less.N && !less.appeared.length && !less.vanished.length, 'the same with half as many people (low quality)', `${f(W)}, ${less.most} at most`);
  const first = 9.25, turned = run(SEEDS[0], PLACES[AT[0]], true, { end: first, after: 2.5, slower: 10 }), A = turned.of('walking'), Z = turned.of('walking', 1.5);
  check(Z[0] <= 0.65 * A[0], 'who turns the quality down between two classes has half the crowd before the next', `${f(A)}, then ${f(Z)}`);
  // somebody sits on a bench of the plaza all the while: that place is his
  const seats = w.spots, mine = []; for (let o = 0; o < seats.length; o += SPOT_FIELDS) if (seats[o + 4] === SPOT.bench && Math.hypot(seats[o] - PLACES.marsh[0], seats[o + 1] - PLACES.marsh[1]) < 60) mine.push([seats[o], seats[o + 1]]);
  const seat = mine[mine.length >> 1], r = run(SEEDS[0], seat, true, { mine: seat });
  check(mine.length > 5 && !r.onHim, 'nobody sits down on the player', `${mine.length} benches, he at ${f(seat)}`);
  const never = run(SEEDS[0], PLACES[AT[0]], false, { before: 0.1, after: 0.4 }), saturday = run(SEEDS[0], PLACES[AT[0]], false, { before: 0.1, after: 0.4, told: true });
  check(never.sum === saturday.sum && never.entries === saturday.entries, 'on a day without classes everybody is where he would be if there were none', `${never.sum.toFixed(3)}`);
}
console.log(failed ? `\n${failed} FAILED` : '\nall fine');
process.exit(failed ? 1 : 0);

#!/usr/bin/env node
// The back wheels lose their grip (createTail in src/car-pace.js), and every car stands on the ground it is drawn on:  node tools/test_drift.mjs
//   1. alone: how far the tail comes out, that it comes back, the same at 20, 60 and 144 pictures a second
//   2. in the robot player's world: nobody and no car is higher over the road while driven than parked; a drift, a burnout, a donut with the game's keys;
//      marks and smoke where the tyres slide, none where they roll
import { createMotor, createTail, carPace, steerMost, steerSpeed } from '../src/car-pace.js';
import { loadWorld } from './robot/world.mjs';
import { createDriving } from '../src/driving.js';
import { createTireMarks } from '../src/tire-marks.js';
import { createTireSmoke, SMOKE } from '../src/tire-smoke.js';
import { BODIES } from '../src/vehicles.js';
import { KIND } from '../src/obstacles.js';

let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); return ok; }, DEG = 57.29578;
console.log('the tail alone');
/** script: [[s, keys]]; W gas, Q with Shift, A and D, H the hand brake. */
function alone(body, v, hz, script, base = 2.7) {
  const K = carPace(body), M = createMotor(), T = createTail(), dt = 1 / hz; M.on(K); T.on(K); let steer = 0, h = 0, x = 0, z = 0, most = 0, first = 0;
  script.forEach(([s, keys], i) => { const has = (k) => keys.includes(k); for (let n = 0; n < s * hz - 1e-6; n++) {
    const side = has('A') ? 1 : has('D') ? -1 : 0, W = has('W'), H = has('H'); if (H) v = Math.max(0, v - 7 * dt); else v = M.step(dt, v, W, has('Q'), 0);
    T.grip(dt, v, { gas: W && !H ? 1 : 0, hard: has('Q'), hand: H, wet: 0, both: false, turning: side }); v = T.scrub(dt, v);
    const m = steerMost(K, v, base, 0.75), want = T.slides ? T.ask(side, m, 0.75) : side * m, r = (T.slides ? 3.4 : steerSpeed(m, side ? 2.4 : 4.5, !!side) * 0.5) * dt; steer += Math.max(-r, Math.min(r, want - steer));
    const go = v * dt, N = Math.max(1, Math.ceil(go / 0.14)); for (let k = 0; k < N; k++) { const dh = (go / N) * T.bend(steer, base), w = h - T.angle; x -= (Math.sin(w) * go) / N; z -= (Math.cos(w) * go) / N; h += dh; T.went(dh, dt / N, v); }
    most = Math.max(most, Math.abs(T.angle)); if (!i) first = most; } });
  return { most: most * DEG, first: first * DEG, end: Math.abs(T.angle) * DEG, turned: h * DEG, x, z };
}
for (const [what, body, v, script, lo, hi] of [
  ['foot to the floor in a bend: the tail comes out', 'sedanA', 12, [[2.5, 'WQA'], [1.6, 'W']], 22, 45], ['an ordinary foot: a little', 'sedanA', 12, [[1.2, 'WA'], [1.6, 'W']], 2, 15],
  ['the hand brake', 'hatchA', 14, [[1.2, 'HA'], [1.6, 'W']], 20, 45], ['from one side to the other', 'pickupA', 12, [[1.5, 'WQA'], [1.5, 'WQD'], [1.6, 'W']], 20, 45],
  ['straight on it stays in line', 'hatchF', 4, [[4, 'WQ']], 0, 0.01], ['a bus does not drift', 'bus', 11, [[3, 'WQA'], [1, 'W']], 0, 0.01]]) {
  const a = alone(body, v, 60, script), b = alone(body, v, 20, script), c = alone(body, v, 144, script), off = Math.max(Math.hypot(a.x - b.x, a.z - b.z), Math.hypot(a.x - c.x, a.z - c.z));
  check(a.most >= lo && a.most <= hi && a.end < 1 && Math.abs(b.most - a.most) < 3 && off < 2.5, what, `${a.most.toFixed(0)} degrees at most, ${a.end.toFixed(1)} at the end; at 20 and 144 pictures a second ${off.toFixed(1)} m beside that`);
}

const w = await loadWorld({ bodies: true }), { ctx, player, traffic, people, net } = w, ob = ctx.obstacles; ctx.culling = { sphereVisible: () => true, manage() {}, tunables: { bands: {} } }; ctx.falls = null;
const drv = createDriving(ctx, { traffic, people }), car = drv.car, { mine, park } = traffic.driven, marks = ctx.tireMarks ?? createTireMarks(ctx), smoke = createTireSmoke(ctx), at = {};
console.log('on the ground');
{ const high = []; let n = 0; for (let i = 0; i < park.n; i++) {
  if (traffic.driven.fixed(i)) continue; n++; const B = BODIES[park.body[i]], s = Math.sin(park.h[i]), c = Math.cos(park.h[i]), e = park.hw[i] - 0.15, y = [0, 1].map((a) => [-e, e].reduce((q, r) => q + player.groundAt(park.x[i] - s * B.wheels[a].u + c * r, park.z[i] - c * B.wheels[a].u - s * r, park.y[i]) / 2, 0)), slope = (y[0] - y[1]) / (B.wheels[0].u - B.wheels[1].u), d = y[0] - slope * B.wheels[0].u - park.y[i];
  if (Math.abs(d) > 0.04 || Math.abs(slope - park.py[i]) > 0.02) high.push(`${B.name} ${park.x[i].toFixed(0)}, ${park.z[i].toFixed(0)}: ${(d * 100).toFixed(0)} cm`); }
  check(high.length <= n * 0.001, 'no parked car leaps when somebody gets in', `${n} cars, ${high.length} over 4 cm${high.length ? `: ${high.slice(0, 4).join('; ')}` : ''}`);
  let road = 0, over = 0; for (let l = 0; l < net.lanes.length; l += 3) { const L = net.lanes[l]; if ((L.layer ?? 0) !== 0) continue; net.sampleLane(L, L.length / 2, at); const low = ctx.surface.surfaceY(at.x, at.z); if (low > -0.1) continue; road++; if (Math.abs(player.groundAt(at.x, at.z, 0) - ctx.decks.groundY(at.x, at.z, 0, low)) > 0.01) over++; }
  check(road > 200 && !over, 'who walks or rides on the road is down on the road', `${road} places, ${over} too high`); }

const HZ = 30; function frame(dt = 1 / HZ) { ctx.clock.seconds += dt; player.update(dt); ctx.focus.copy(player.position); ctx.camera.updateMatrixWorld(); ob.swap(); if (player.car) player.car.body(ob); else ob.addCircle(player.position.x, player.position.z, 0.35, 0, 0, KIND.player, player.position.y); marks.update(dt); smoke.update(dt); }
const run = (s, keys = [], each = null) => { keys.forEach(w.press); for (let n = 0; n < s * HZ; n++) { frame(); each?.(); } keys.forEach(w.release); };
function take() { // the nearest sedan or hatchback with room beside it
  for (const i of [...Array(park.n).keys()].filter((q) => /^(sedan|hatch)/.test(BODIES[park.body[q]].name) && !traffic.driven.fixed(q)).sort((a, b) => Math.hypot(park.x[a] + 640, park.z[a] + 70) - Math.hypot(park.x[b] + 640, park.z[b] + 70)).slice(0, 30)) {
    const s = Math.sin(park.h[i]), c = Math.cos(park.h[i]); for (const sd of [-1, 1]) { const x = park.x[i] + c * sd * (park.hw[i] + 0.55), z = park.z[i] - s * sd * (park.hw[i] + 0.55); if (!w.collision.isFree(x, z, 0.35)) continue; player.teleport(x, z, 0); run(0.3); w.press('KeyF'); w.release('KeyF'); frame(); if (!car.on) continue; const y0 = mine.y, ys = []; run(9, [], () => { ys.push(mine.y); }); if (car.on && !car.stage) return ys.reduce((m, y) => Math.max(m, Math.abs(y - y0)), 0); } }
  return NaN;
}
console.log('with the keys');
const leap = take(); check(leap < 0.03, 'F: in, and the car stays where it stood', `${(leap * 100).toFixed(1)} cm`);
/** Wide open road: the longest straight lanes, away from everybody. */
const wide = net.lanes.map((L, i) => ({ L, i })).filter(({ L }) => (L.layer ?? 0) === 0 && L.length > 60).sort((a, b) => b.L.length - a.L.length).slice(0, 40);
const set = ({ L }, v) => { net.sampleLane(L, 15, at); mine.x = at.x; mine.z = at.z; mine.h = at.heading; mine.v = v; mine.y = player.groundAt(at.x, at.z, 0); };
ob.swap(); ob.swap();
{ const got = []; for (const l of wide.slice(0, 14)) { set(l, 11); run(0.2, ['KeyW']); const m0 = marks.count, s0 = smoke.made; let most = 0, h0 = mine.h; run(1.2, ['KeyW', 'KeyA', 'ShiftLeft'], () => { most = Math.max(most, Math.abs(car.drift)); }); got.push({ most: most * DEG, marks: marks.count - m0, smoke: smoke.made - s0, turned: (mine.h - h0) * DEG }); run(2); }
  const good = got.filter((g) => g.most > 12); check(good.length >= 7 && good.every((g) => g.smoke > 0 && g.marks > 0), 'W, Shift and A: it drifts, with marks and smoke', `${good.length} of ${got.length} (the others met a kerb or a wall), ${Math.max(...got.map((g) => g.most)).toFixed(0)} degrees at most, ${Math.max(...got.map((g) => g.marks))} pieces of a mark, ${Math.max(...got.map((g) => g.smoke))} puffs`); }
{ set(wide[0], 0); run(0.3); const x = mine.x, z = mine.z, m0 = marks.count, s0 = smoke.made; let revs = 0; run(2.5, ['KeyW', 'KeyS'], () => { revs = Math.max(revs, car.motor.revs); }); const far = Math.hypot(mine.x - x, mine.z - z); check(far < 1.6 && smoke.made - s0 > 30 && marks.count > m0 && revs > 80, 'W and S together: a burnout, on the spot', `${far.toFixed(1)} m, ${smoke.made - s0} puffs, ${revs.toFixed(0)} firings a second, ${marks.count - m0} pieces of a mark`);
  const spins = [], inner = net.lanes.map((L) => ({ L })).filter(({ L }) => (L.layer ?? 0) === 0 && L.length > 35 && (net.sampleLane(L, 15, at), Math.abs(at.x) < 650 && at.z > -30 && at.z < 60)).sort((a, b) => b.L.length - a.L.length); // (on the campus, away from the border)
  for (const l of inner.slice(0, 14)) { run(1); set(l, 0); drv.stoppedBy = ''; run(1, ['KeyW', 'KeyS']); const x1 = mine.x, z1 = mine.z; let turned = 0, was = mine.h; const rate = [], go = (s, keys) => run(s, keys, () => { const d = Math.atan2(Math.sin(mine.h - was), Math.cos(mine.h - was)); turned += d * DEG; was = mine.h; rate.push(d * HZ * DEG); });
    go(3.5, ['KeyW', 'KeyS', 'KeyA']); const q = { turned, soon: rate[Math.round(HZ * 0.3)], full: rate[rate.length - 1], off: Math.hypot(mine.x - x1, mine.z - z1) }; go(0.5, ['KeyW', 'KeyS']); q.after = rate[rate.length - 1]; go(1.6, []); q.end = rate[rate.length - 1]; q.leap = rate.reduce((m, r, i) => (i ? Math.max(m, Math.abs(r - rate[i - 1])) : m), 0); q.why = drv.stoppedBy; spins.push(q); }
  const free = spins.filter((q) => !q.why), all = (f) => free.every(f), say = (k) => `${Math.min(...free.map((q) => q[k])).toFixed(0)} to ${Math.max(...free.map((q) => q[k])).toFixed(0)}`;
  check(free.length >= 5 && all((q) => q.turned > 90 && q.off < 7), 'and with A the tail comes round the front wheels', `${say('turned')} degrees in 3.5 s at ${free.length} of ${spins.length} places (at the others it met something: ${spins.map((q) => q.why).filter(Boolean).join(', ')})`);
  check(all((q) => q.soon < q.full * 0.35 && q.full > 45 && q.leap < 12), 'slowly at first: nothing pushes it', `${say('soon')} degrees a second after 0.3 s, ${say('full')} after 3.5 s, never more than ${Math.max(...free.map((q) => q.leap)).toFixed(0)} more from one picture to the next`);
  check(all((q) => q.after > q.full * 0.5 && Math.abs(q.end) < 2), 'it swings on when A is let go, until the back wheels grip again', `${say('after')} half a second later`); run(3); }
{ set(wide[1], 9); run(0.3, ['KeyW']); const m0 = marks.count, s0 = smoke.made; run(3, ['KeyW']); check(marks.count === m0 && smoke.made === s0 && car.drift === 0, 'just driving: no mark, no smoke'); run(SMOKE.life + 2.5); check(smoke.count === 0 && !smoke.mesh.visible, 'and what there was is gone, and costs nothing'); }
console.log(bad ? `drifting: ${bad} FAILED` : 'drifting: all good'); process.exit(bad ? 1 : 0);

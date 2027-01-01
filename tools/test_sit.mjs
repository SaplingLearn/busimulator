#!/usr/bin/env node
// Sitting down on a bench, a low wall, steps or the grass (src/sit.js, src/gestures.js): node --expose-gc tools/test_sit.mjs [-v]
//   steps   the second step up is a seat, a kerb, a narrow ledge and a wall are none, whichever way the stairs face
//   pose    on seats of every height the feet are on the floor, the knees over the edge, and no leg and no hand is in the wood
//   seats   in the world of the robot player, 60 places all over the map: he walks up, stands still, is told, E: he sits on that very seat and faces its
//           way, while he himself stands on free ground; a step and he walks
//   hint    never while he walks, once and not again until he has been away, never in the way of a bike or of anybody else's word; none for a taken seat
//   not     on a bike, in a car, in the air, in a room, with something open; key 6 beside a bench is the bench; a jump leaves nothing behind
//   eyes    through his own eyes he looks out from the height of who sits, and the body stays when he looks round
//   others  nobody sits down on his lap, in minutes of a busy noon
//   cost    nothing is allocated while he walks or stands; while he sits the few numbers of the view that goes round
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({ load: (url, more, next) => (url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, more)) });
const { SIT, stepSeat } = await import('../src/sit.js'), { createGestures } = await import('../src/gestures.js'), { BONE, Pose, RIG, poseSeated, poseSit, poseSitForward, poseSitLegs } = await import('../src/character.js');
const { SPOT } = await import('../src/people-places.js'), { SPOT_FIELDS, seated } = await import('../src/poses.js'), { KIND } = await import('../src/obstacles.js'), { TIMES_OF_YEAR } = await import('../src/season-choice.js'), { readHint } = await import('../src/touch.js');
const { loadWorld } = await import('./robot/world.mjs');
const verbose = process.argv.includes('-v'), began = performance.now(), wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI, tell = (...a) => console.log('  ok  ', ...a);

// ---- steps
{
  /** Stairs that go up along yaw a from the line `from` m ahead of 0, each `rise` high and `tread` deep, n of them, `wide` to each side. */
  const stairs = (a, { from = 0.4, rise = 0.17, tread = 0.3, n = 6, wide = 2 } = {}) => (x, z) => { const d = -x * Math.sin(a) - z * Math.cos(a) - from, side = x * Math.cos(a) - z * Math.sin(a); return d < 0 || Math.abs(side) > wide ? 0 : Math.min(n, Math.floor(d / tread) + 1) * rise; };
  for (let a = -3; a < 3.2; a += 0.37) {
    const s = stepSeat(stairs(a), 0, 0, 0); assert.ok(s, `stairs towards ${a.toFixed(2)}`); assert.ok(Math.abs(wrap(s.h - a - Math.PI)) < 0.05, 'the back to the stairs'); assert.ok(Math.abs(s.high - 0.34) < 1e-6, 'on the second step');
    const edge = -s.sx * Math.sin(a) - s.sz * Math.cos(a), at = -s.x * Math.sin(a) - s.z * Math.cos(a); assert.ok(Math.abs(edge - 0.7) < 0.02 && Math.abs(edge - at - s.feet) < 0.002 && at < 0.4 - 0.05, 'its edge; the feet are before the first one'); assert.ok(s.out > 0.38 && s.out < 0.42);
    assert.equal(stepSeat(stairs(a, { n: 1, rise: 0.15 }), 0, 0, 0), null, 'a kerb'); assert.equal(stepSeat(stairs(a, { n: 1, rise: 0.8 }), 0, 0, 0), null, 'a wall'); assert.equal(stepSeat(stairs(a, { wide: 0.2 }), 0, 0, 0), null, 'too narrow'); assert.equal(stepSeat(stairs(a, { from: 1.5 }), 0, 0, 0), null, 'too far');
    const ledge = stepSeat(stairs(a, { n: 1, rise: 0.4 }), 0, 0, 0); assert.ok(ledge && ledge.out === 0 && Math.abs(ledge.high - 0.4) < 1e-6, 'a ledge');
  }
  assert.equal(stepSeat(() => 0, 0, 0, 0), null); assert.equal(stepSeat(() => undefined, 0, 0, 0), null); assert.equal(stepSeat((x) => x * 0.3, 0, 0, 0), null, 'a slope is no step');
  tell('steps: the second one up, square to them; no kerb, wall or slope');
}

// ---- the pose, against the seat: the wood is all that lies behind z = 0 and under `high`
{
  const p = new Pose(), at = RIG.at; let least = 1;
  for (const [name, fn] of [['sit', poseSit], ['sitLegs', poseSitLegs], ['sitForward', poseSitForward]]) for (const [high, out] of [[0.45, 0], [0.42, 0], [0.48, 0], [0.55, 0], ...(fn === poseSitForward ? [[0.3, 0.4], [0.35, 0.42], [0.4, 0.4]] : [])]) for (let t = 0; t < 8; t += 1) {
    poseSeated(p, fn, t, high, out); RIG.pose(p); const say = `${name}, a seat of ${high} m, at ${t} s`;
    for (const [thigh, shin, foot, hand] of [[BONE.thighL, BONE.shinL, BONE.footL, BONE.handL], [BONE.thighR, BONE.shinR, BONE.footR, BONE.handR]]) {
      assert.ok(Math.abs(at[thigh].y - high - 0.07) < 0.03, `${say}: the hips lie on it`); assert.ok(at[shin].z < -0.15, `${say}: the knee is past the edge`);
      const crossed = name === 'sitLegs' && foot === BONE.footR; if (!crossed) { assert.ok(at[foot].y > RIG.ANKLE_H - 0.01 && at[foot].y < RIG.ANKLE_H + 0.035, `${say}: the foot is on the floor (${at[foot].y.toFixed(3)})`); assert.ok(at[foot].z <= -out + 1e-6 && at[foot].z < -0.15, `${say}: and before the edge`); }
      for (let u = 0; u <= 1; u += 0.05) { const z = at[shin].z + (at[foot].z - at[shin].z) * u, y = at[shin].y + (at[foot].y - at[shin].y) * u; if (y < high) least = Math.min(least, -z); if (out && y < high / 2) assert.ok(-z > out - 0.1 + 0.03, `${say}: the shin is clear of the step below`); }
      assert.ok(at[hand].y > high + 0.12 || at[hand].z < -0.2, `${say}: the hand is over the seat or before it`); const k = (at[hand].z - at[thigh].z) / (at[shin].z - at[thigh].z); if (k >= 0 && k <= 1) assert.ok(at[hand].y > at[thigh].y + (at[shin].y - at[thigh].y) * k + 0.07, `${say}: not in it`);
    }
  }
  assert.ok(least > 0.14, 'no shin in the wood'); tell(`the poses fit seats of 0.30 to 0.55 m: the feet on the floor, the shins ${(least * 100).toFixed(0)} cm before the edge, the hands on the knees`);
}

// ---- the world
{ let a = Number(process.env.SEED ?? 1) >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const w = await loadWorld({ bodies: true }), { ctx, player, people, traffic } = w, P = player.position, clock = ctx.clock, char = () => player.character, all = w.collision.forPlayer ?? w.collision;
if (verbose) console.log(`the world took ${((performance.now() - began) / 1000).toFixed(0)} s`);
const keys = []; let ready = true, open = false; const systems = { people };
const G = createGestures(ctx, { systems, ready: () => ready, up: () => open, win: { addEventListener: (k, f) => keys.push(f) }, doc: { getElementById: () => null } });
const digit = (n) => { for (const f of keys) f({ code: `Digit${n}`, repeat: false, target: {} }); }, tap = (code) => { w.press(code); w.release(code); };
let LIVE = false, each = null;
function frame(dt = 1 / 30) { clock.seconds += dt; G.update(dt); player.update(dt); ctx.obstacles.swap(); ctx.obstacles.addCircle(P.x, P.z, 0.35, 0, 0, KIND.player, P.y); if (LIVE) { ctx.focus.copy(P); traffic.update(dt, ctx); people.update(dt, ctx); } each?.(); }
const run = (s) => { for (let t = 0; t < s - 1e-6; t += 1 / 30) frame(); };
const home = () => { w.releaseAll(); player.teleport(w.collision.spawn.x, w.collision.spawn.z, w.collision.spawn.yaw); run(0.5); };
/** He walks 1.5 m or more up to (x, z) from the side `from` (yaw he comes from), looking there, and stops. */
function walkUp(x, z, from) {
  const sx = x - Math.sin(from) * 1.6, sz = z - Math.cos(from) * 1.6; player.teleport(w.collision.spawn.x, w.collision.spawn.z, 0); frame(); player.teleport(sx, sz, wrap(from + Math.PI)); frame(); // (from far away: the last seat is forgotten)
  w.press('KeyW'); for (let i = 0; i < 90; i++) { const d = Math.hypot(P.x - x, P.z - z); if (d < 0.25) break; player.turn(wrap(Math.atan2(P.x - x, P.z - z) - player.view.yaw), 0, true); frame(); } w.release('KeyW');
  return Math.hypot(P.x - x, P.z - z);
}
const spots = people.spots, kinds = { bench: [], rim: [], lawn: [] }; for (let o = 0; o < spots.length; o += SPOT_FIELDS) { const k = spots[o + 4]; (k === SPOT.bench ? kinds.bench : k === SPOT.sit ? kinds.rim : k === SPOT.grass ? kinds.lawn : []).push(o); }
clock.hours = 13;

const some = (l, n) => l.filter((_, i) => i % Math.max(1, Math.floor(l.length / n)) === 0).slice(0, n + 6);
{
  const count = {}, bikes = [], far = []; let worst = 0;
  for (const [name, list] of [['bench', kinds.bench], ['rim', kinds.rim]]) {
    count[name] = 0;
    for (const o of some(list, 20)) {
      const [x, z, y, h] = spots.slice(o, o + 4), sx = x - Math.sin(h) * 0.6, sz = z - Math.cos(h) * 0.6, d = walkUp(sx, sz, h), id = `${name} at ${x.toFixed(1)} ${z.toFixed(1)}`;
      if (d > 0.5) { far.push(id); continue; } // (something stands before it: another way in)
      let while_ = ''; run(0.4); while_ = player.hint; assert.ok(!/sit/.test(while_), `${id}: no word before he stands still`); run(0.6);
      if (player.byBike) { bikes.push(id); assert.match(player.hint, /bike/, `${id}: a bike beside it keeps its E`); continue; }
      assert.equal(player.hint, 'E · sit down', id); tap('KeyE'); assert.equal(G.now, 6, `${id}: E`); run(2.9); assert.equal(player.hint, 'E · get up');
      const s = G.chair, c = char(); assert.ok(s, `${id}: on a seat`); assert.equal(c.low, 1, id); assert.ok(Math.hypot(s.sx - x, s.sz - z) < 0.9, `${id}: that one or the next on the same bench`); assert.ok(Math.abs(wrap(player.yaw - s.h)) < 0.01, `${id}: faces its way`);
      assert.ok(Math.hypot(P.x - s.x, P.z - s.z) < 0.03 && all.isFree(P.x, P.z, 0.34, 0, 1.75), `${id}: he himself is on free ground`);
      // where the body is: over the seat, not over the ground
      RIG.pose(c.pose); const b = RIG.at[0].clone().multiplyScalar(c.object.scale.x).applyAxisAngle(w.THREE.Object3D.DEFAULT_UP, player.yaw).add(P), back = (b.x - s.sx) * Math.sin(s.h) + (b.z - s.sz) * Math.cos(s.h); worst = Math.max(worst, Math.abs(b.y - (P.y + s.high) - 0.095)); assert.ok(back > 0.08 && back < 0.26, `${id}: the hips are ${back.toFixed(2)} m behind its edge`);
      const x0 = P.x, z0 = P.z; player.displace(0.4, 0.1); assert.ok(P.x === x0 && P.z === z0, 'nobody pushes him off it');
      player.turn(wrap(s.h - player.view.yaw), 0); w.press('KeyW'); let t = 0; while (t < 2 && !(player.speed > 1)) { frame(); t += 1 / 30; } assert.ok(t < 1.2, `${id}: walks after ${t.toFixed(1)} s`); run(0.6); w.release('KeyW'); assert.equal(G.now, 0); assert.equal(c.poseName, 'auto'); assert.equal(c.low, 0); assert.ok(all.isFree(P.x, P.z, 0.34, 0, 1.75), `${id}: on free ground`);
      count[name]++;
    }
  }
  assert.ok(count.bench >= 15 && count.rim >= 15, `${JSON.stringify(count)}, by a bike ${bikes.length}, not reached ${far.join('; ')}`); assert.ok(worst < 0.03, `the hips are ${worst} m off the seat`);
  let lawns = 0; for (const o of some(kinds.lawn, 20)) {
    const [x, z, , h] = spots.slice(o, o + 4); if (walkUp(x, z, h) > 0.5) continue; G.sit.update(300); run(1); if (player.byBike || player.hint) continue; run(2.6); if (!player.hint) continue;
    assert.equal(player.hint, 'E · sit on the grass'); tap('KeyE'); assert.equal(G.now, 6); run(1.5); assert.equal(G.chair, null, 'on the ground'); assert.equal(char().low, 1); assert.equal(player.hint, 'E · get up'); tap('KeyE'); assert.equal(G.now, 0, 'E again: up'); run(1); assert.equal(char().low, 0); lawns++;
  }
  assert.ok(lawns >= 12, `${lawns} on the grass`);
  tell(`${count.bench} benches, ${count.rim} low walls, ${lawns} lawns: told, sat, up again (${bikes.length} had a bike beside them, ${far.length} have something before them)`);
}
{ // steps before the houses: somewhere on the map there are some, and what is found is one
  let tried = 0, sat = 0; const B = w.bounds; for (let x = B.minX; x < B.maxX && sat < 12; x += 3) for (let z = B.minZ; z < B.maxZ && sat < 12; z += 3) {
    const v = w.collision.stepAt(x, z); if (!(v > 0.25 && v < 1.4)) continue; for (let a = 0; a < 6.2 && sat < 12; a += 0.785) for (let r = 0.6; r < 2.6; r += 0.4) {
      const px = x - Math.sin(a) * r, pz = z - Math.cos(a) * r; if (w.collision.stepAt(px, pz) > 0.01 || !all.isFree(px, pz, 0.36, 0, 1.75)) continue;
      player.teleport(px, pz, a); run(0.1); const s = G.sit.near(); tried++; if (!s || !s.out) continue;
      digit(6); assert.equal(G.now, 6); run(3); assert.equal(G.chair && G.chair.high.toFixed(2), s.high.toFixed(2), 'on the step'); assert.ok(Math.abs(P.y - s.y) < 0.03, 'the feet on the ground before it'); if (verbose) console.log(`       steps at ${s.sx.toFixed(1)} ${s.sz.toFixed(1)}: ${s.high.toFixed(2)} m, the step below ${(s.out - 0.1).toFixed(2)} m deep`);
      player.turn(wrap(s.h - player.view.yaw), 0); w.press('KeyW'); run(1.5); w.releaseAll(); assert.ok(Math.hypot(P.x - s.x, P.z - s.z) > 0.6, 'and away'); sat++; break;
    }
  }
  assert.ok(sat >= 6, `${sat} of ${tried}`); tell(`steps before houses: sat on ${sat}`);
}

// ---- the hint, on one bench with nothing beside it
const bench = kinds.bench.map((o) => spots.slice(o, o + 4)).find(([x, z, , h]) => { const d = walkUp(x - Math.sin(h) * 0.6, z - Math.cos(h) * 0.6, h); run(1); return d < 0.3 && player.hint === 'E · sit down' && !player.byBike; }), [bx, bz, , bh] = bench;
const front = () => { player.teleport(bx - Math.sin(bh) * 6, bz - Math.cos(bh) * 6, 0); run(0.2); walkUp(bx - Math.sin(bh) * 0.6, bz - Math.cos(bh) * 0.6, bh); run(0.2); };
{
  assert.deepEqual(readHint('E · sit down').acts.map((a) => [a.code, a.label]), [['KeyE', 'Sit down']]); // (with fingers: a button)
  front(); run(1); assert.equal(player.hint, 'E · sit down'); run(SIT.shows); assert.equal(player.hint, '', 'it goes by itself'); run(20); assert.equal(player.hint, '', 'and stays away'); tap('KeyE'); assert.equal(G.now, 6, 'E works all the same'); run(2.5); tap('KeyE'); run(1); assert.equal(G.now, 0); run(5); assert.equal(player.hint, '', 'not again for who has just got up'); assert.equal(char().low, 0);
  front(); player.teleport(P.x, P.z, bh); run(3); assert.equal(player.hint, 'E · sit down'); player.teleport(w.collision.spawn.x, w.collision.spawn.z, 0); frame(); player.teleport(bx - Math.sin(bh) * 0.6, bz - Math.cos(bh) * 0.6, 0); run(3); assert.equal(player.hint, '', 'who has only been put there is told nothing');
  // walking past
  let seen = 0; player.teleport(bx - Math.sin(bh) * 0.7 - Math.cos(bh) * 4, bz - Math.cos(bh) * 0.7 + Math.sin(bh) * 4, bh - Math.PI / 2); w.press('KeyW'); each = () => { if (/sit/.test(player.hint)) seen++; }; run(3); each = null; w.releaseAll(); assert.equal(seen, 0, 'nothing while he walks past');
  // somebody else's word, or key, comes first
  const other = { on: true, did: 0, get hint() { return this.on ? 'E · talk to them' : ''; }, distance: 1.4, act() { if (!this.on) return false; this.did++; return true; } }; player.setInteract(other); front(); run(1.5); assert.equal(player.hint, 'E · talk to them'); tap('KeyE'); assert.equal(other.did, 1); assert.equal(G.now, 0);
  other.on = false; digit(6); run(2.5); assert.ok(G.chair); other.on = true; run(0.1); assert.equal(player.hint, 'E · talk to them', 'also while he sits'); tap('KeyE'); assert.equal(other.did, 2); assert.equal(G.now, 6); other.on = false; digit(6); assert.equal(G.now, 0); run(1);
  const car = { on: true, key: 'KeyF', distance: 2, get hint() { return this.on ? 'F · drive' : ''; }, act: () => false }; player.setInteract(car); front(); run(1.5); assert.equal(player.hint, 'F · drive', 'a car beside it'); car.on = false;
  // a seat that is taken
  const taken = (s) => ctx.obstacles.addCircle(s.sx, s.sz, 0.25, 0, 0, KIND.person, s.y); front(); const s = G.sit.near(); each = () => taken(s); run(1.5); const q = G.sit.near(); assert.ok(!q || q !== s, 'somebody sits there: not that one'); each = null; run(0.2); assert.equal(G.sit.near(), s);
  tell('the hint: standing still only, once, last of all; a taken seat is none');
}
{ // not now
  front(); run(1);
  ready = false; run(0.2); assert.equal(player.hint, ''); tap('KeyE'); assert.equal(G.now, 0, 'with the map open'); ready = true;
  player.setIndoors({ resolve: (x, z) => ({ x, z, hit: false }), feet: P.y, reach: () => 2, walk: 2, run: 4, boom: 2 }); assert.equal(G.sit.near(), null, 'in a room'); player.setIndoors(null);
  const real = ctx.ride; ctx.ride = { on: true }; assert.equal(G.sit.near(), null, 'in the trolley'); ctx.ride = real; player.canFly = true; tap('KeyF'); run(0.3); assert.ok(player.flying); assert.equal(G.sit.near(), null, 'in the air'); tap('KeyF'); for (let i = 0; i < 300 && player.flying; i++) frame(); assert.ok(!player.flying); player.canFly = false;
  front(); digit(6); run(2.5); assert.ok(G.chair); player.teleport(w.collision.spawn.x, w.collision.spawn.z, 0); run(0.1); assert.equal(G.now, 0); assert.equal(player.settled, false); assert.equal(char().poseName, 'auto'); run(1); assert.equal(char().low, 0, 'a jump on the map leaves nothing behind');
  front(); digit(6); run(0.2); assert.equal(G.now, 6); w.press('KeyS'); run(0.1); assert.equal(G.now, 0, 'a key on the way there: he thinks better of it'); w.releaseAll(); run(0.5);
  front(); digit(6); run(1.6); ctx.falls.trip({ px: 3, pz: 2 }); run(0.1); assert.equal(G.now, 0); assert.ok(!player.settled, 'run into, he falls'); while (player.fallen) frame(); run(1);
  front(); digit(6); run(2.5); open = true; run(0.1); assert.equal(G.now, 0, 'the progress wants him on his feet'); open = false; run(1);
  // photo mode: Stand, then Sit again: back on to the bench, whichever way he was turned meanwhile
  front(); digit(6); run(2.5); player.setPose('wave'); run(0.8); assert.equal(G.now, 0); player.yaw += 2; assert.equal(G.sits(), ''); player.setPose('cross'); run(1.3); assert.ok(G.chair && Math.abs(wrap(player.yaw - G.chair.h)) < 1e-6 && char().low === 1, 'the pose "Sit" is the bench'); player.setPose('auto'); run(1);
  // winter
  const lawn = kinds.lawn.map((o) => spots.slice(o, o + 4)).find(([x, z, , h]) => { player.teleport(x, z, h); run(0.2); return !G.sit.near() && G.sits() === '' && G.sit.lawn(P.x, P.z); }); assert.ok(lawn); const L = TIMES_OF_YEAR.summer, was = L.lawns; L.lawns = 0; digit(6); assert.equal(G.now, 0, 'nobody sits in the snow'); assert.match(G.sits(), /snow/); front(); digit(6); run(2.5); assert.ok(G.chair, 'a bench is a bench'); L.lawns = was; digit(6); run(1);
  tell('not in a room, a trolley, the air or a page; a step, a jump, a fall end it; photo mode finds the bench again; no lawn in winter');
}
{ // through his own eyes
  front(); player.firstPerson = true; run(0.3); digit(6); run(3); const c = ctx.camera, s = G.chair, up = () => c.position.y - P.y, yaw = player.yaw; assert.ok(s && player.seesOut); assert.ok(Math.abs(wrap(player.cameraYaw - s.h)) < 0.15, 'he looks away from the bench'); const k = char().object.scale.x; assert.ok(up() > 0.98 * k && up() < 1.35 * k, `eyes ${up().toFixed(2)} m over the ground`); const back = (c.position.x - s.sx) * Math.sin(s.h) + (c.position.z - s.sz) * Math.cos(s.h); assert.ok(back > -0.35 && back < 0.35);
  player.turn(1.2, 0); run(0.5); assert.equal(player.yaw, yaw, 'the body stays'); player.turn(9, 0); run(0.5); assert.ok(Math.abs(wrap(player.cameraYaw - yaw)) < 1.65, 'and he cannot look through his own back'); player.firstPerson = false; player.turn(wrap(yaw + 3 - player.view.yaw), 0); run(0.3); player.firstPerson = true; run(0.3); assert.ok(Math.abs(wrap(player.cameraYaw - yaw)) < 0.1, 'V while he sits: he looks ahead'); w.press('KeyW'); run(1.5); w.releaseAll(); assert.equal(G.now, 0); assert.ok(up() > 1.45 * k); player.firstPerson = false; run(0.3); tell('through his own eyes: from where who sits looks out');
}

// ---- others
{
  LIVE = true; const S = people.sim, B = S.shown ?? S; let lap = 0, about = 0, most = 0, sats = 0; const busy = [...kinds.bench, ...kinds.rim].map((o) => ({ o, n: [...kinds.bench, ...kinds.rim].filter((q) => Math.hypot(spots[q] - spots[o], spots[q + 1] - spots[o + 1]) < 40).length })).sort((a, b) => b.n - a.n);
  for (const { o } of [busy[0], busy[40], busy[90]]) {
    const [x, z, , h] = spots.slice(o, o + 4); player.teleport(x - Math.sin(h) * 3, z - Math.cos(h) * 3, h); run(1); let s = null; for (const q of kinds.bench.concat(kinds.rim).filter((q) => Math.hypot(spots[q] - x, spots[q + 1] - z) < 30)) { const [a, b, , e] = spots.slice(q, q + 4); player.teleport(a - Math.sin(e) * 0.7, b - Math.cos(e) * 0.7, e); run(0.1); if ((s = G.sit.near())) break; }
    assert.ok(s, 'a free one among them'); digit(6); run(3); if (!G.chair) continue; sats++; const c = G.chair;
    each = () => { let n = 0; for (let i = 0; i < S.used; i++) if (S.state[i]) { const d = Math.hypot(B.x[i] - c.sx, B.z[i] - c.sz); if (d < 30) n++; if (d < 0.45 && Math.abs(B.y[i] - c.y) < 1) lap++; if (d < 30 && seated(B.pose[i])) most = Math.max(most, 1); } about = Math.max(about, n); }; run(100); each = null; assert.equal(G.now, 6, 'he sits as long as he likes'); assert.ok(G.chair, 'where he sat down'); digit(6); run(1);
  }
  assert.ok(sats >= 2); assert.equal(lap, 0, 'nobody sits down where he sits'); assert.ok(about > 5, `${about} about`); LIVE = false; tell(`${sats * 100} s on busy benches with up to ${about} people about: nobody on his lap`);
}

// ---- cost
{
  const cost = (what, most = 8, n = 20000) => { if (!globalThis.gc) return NaN; let least = Infinity; for (let k = 0; k < 4; k++) { globalThis.gc(); const m0 = process.memoryUsage().heapUsed; for (let i = 0; i < n; i++) G.update(1 / 60); least = Math.min(least, (process.memoryUsage().heapUsed - m0) / n); } assert.ok(least < most, `${what}: ${least.toFixed(1)} bytes a picture`); return least; };
  home(); run(12); const a = cost('standing about'); front(); run(10); const b = cost('beside a bench'); digit(6); run(3); const c = cost('sitting', 64); const t0 = performance.now(); front(); let n = 0; for (; performance.now() - t0 < 300; n++) G.sit.near(); const ms = 300 / n;
  if (globalThis.gc) tell(`memory a picture: ${a.toFixed(1)} bytes standing about, ${b.toFixed(1)} beside a bench, ${c.toFixed(1)} sitting; one look for a seat ${ms.toFixed(3)} ms, twice a second and only while the hint may come`); else console.log('  --   memory not measured: node --expose-gc');
}
console.log(`sit: ok (${((performance.now() - began) / 1000).toFixed(0)} s)`);
process.exit(0);

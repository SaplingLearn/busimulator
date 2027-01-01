#!/usr/bin/env node
// Who falls over whom (src/falls.js, src/fall-body.js, docs/falls.md):  node --expose-gc tools/test_falls.mjs [-v] [--body] [--seed=1] [--only=foot|bike|car|cyclist|many|self|wall|folk|cost]
//   1. the body alone, 600 falls: finite, at rest in time, no bone longer than it is, nothing under the ground, in no wall, not on the
//      rails, not under a car; up again. --body: only this, without the world
//   2. in the world of the robot player, with the game's own keys: walking, running, by bike, at the wheel (4 to 31 m/s, pedal and none),
//      flying low; a cyclist; what is as fast as it should be falls, and what is not does not
//   3. everybody gets up on free ground, goes on with what he did, and lies in the simulation meanwhile; never more than eight at once
//   4. the player: by a tram, from the air, off the bike at a wall: he has his legs back in time, a key makes it faster
//   5. somebody of a happening is back at his place; the simulation's part without the world of pictures (src/life-core.js)
//   6. what a picture costs, and that nothing is allocated in it
import { BONE, Pose, RIG, poseRide, poseStand } from '../src/character.js';
import { FALLS, LIES, createFallBody, lowest } from '../src/fall-body.js';

let bad = 0; const verbose = process.argv.includes('-v'), check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); return ok; };
const SEED = Number(process.argv.find((a) => a.startsWith('--seed='))?.slice(7)) || 1; let sd = 7 * SEED; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, hyp = Math.hypot, lots = { s: SEED * 7919 }, turnBy = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

// The game draws lots as well, all day: they come from here, so that a run can be had again. (--seed=2 and so on: other ones)
Math.random = () => { let t = (lots.s = (lots.s + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---- 1 ----------------------------------------------------------------------------------------------------------------------------
console.log('one body');
{
  const none = { n: 0 }, flat = { ground: () => 0, free: () => true, rails: () => 99, boxes: none };
  const worlds = {
    'flat ground': flat, 'a slope of 12 %': { ...flat, ground: (x, z) => x * 0.12 }, 'a kerb': { ...flat, ground: (x) => (x > 1 ? -0.15 : 0) },
    'a wall 1.2 m away': { ...flat, free: (x, z, r) => x + r < 1.2 }, 'beside the rails': { ...flat, rails: (x) => 1.1 - x }, 'between the rails': { ...flat, rails: (x) => Math.max(0, Math.abs(x) - 3.2) - 1.7, more: 2.6 }, // (two tracks with room between them: 4.9 m to where no train comes)
    'a parked car': { ...flat, boxes: { n: 1, x: [2.2], y: [0], z: [0], h: [0], hl: [2.3], hw: [0.9], top: [1.45], nose: [0.95], vx: [0], vz: [0] } },
  };
  const LONG = { [`${BONE.thighL} ${BONE.shinL}`]: RIG.THIGH_LEN, [`${BONE.shinL} ${BONE.footL}`]: RIG.SHIN_LEN, [`${BONE.uarmR} ${BONE.farmR}`]: RIG.UARM_LEN, [`${BONE.farmR} ${BONE.handR}`]: RIG.FARM_LEN };
  for (const [name, w] of Object.entries(worlds)) {
    const b = createFallBody(), p = new Pose(); let finite = true, slow = 0, stretch = 0, sunk = 0, over = 0, inWall = 0, high = 0, feet = 0, leap = 0, up = 0; const N = name === 'flat ground' ? 200 : 80;
    for (let q = 0; q < N; q++) {
      const a = name === 'flat ground' ? rnd() * 6.28 : (rnd() - 0.5) * 1.6, v = 2 + rnd() * 9, car = rnd() < 0.4; (rnd() < 0.2 ? poseRide : poseStand)(p, 0);
      b.start(p, 0, 0, 0, rnd() * 6.28, 0.92 + rnd() * 0.16, { px: Math.cos(a) * v, pz: Math.sin(a) * v, py: car ? 2 + rnd() * 3.4 : 0, low: car ? 1 : 0, spin: (rnd() - 0.5) * 6, seed: rnd() }, w);
      let t = 0, rest = 0; const last = new Pose(); last.copy(b.pose); let phase = 0, lx = 0, lz = 0, lr = b.pose.root.y;
      while (b.step(1 / 60, w) && t < 20) {
        t += 1 / 60; for (const c of b.pose.q) finite &&= Number.isFinite(c.x + c.y + c.z + c.w); finite &&= Number.isFinite(b.x + b.y + b.z + b.h + b.pose.root.y);
        if (b.phase !== phase) { phase = b.phase; if (phase === LIES) { rest = t; if (b.pose.root.y > 0.3) high++; } }
        if (b.phase !== FALLS) { const low = lowest(b.pose); if (w === flat && b.phase !== LIES) { sunk = Math.max(sunk, -low); over = Math.max(over, low); } }
        RIG.pose(b.pose); for (const k in LONG) { const [i, j] = k.split(' ').map(Number); stretch = Math.max(stretch, Math.abs(RIG.at[i].distanceTo(RIG.at[j]) - LONG[k])); }
        if (b.phase === LIES && w === flat && Math.max(RIG.at[BONE.footL].y, RIG.at[BONE.footR].y) > 0.26 && t > rest + 0.45) feet++;
        const r = b.pose.root, hx = b.x + (r.x * Math.cos(b.h) + r.z * Math.sin(b.h)) * b.scale, hz = b.z + (r.z * Math.cos(b.h) - r.x * Math.sin(b.h)) * b.scale; if (t > 0.2) leap = Math.max(leap, hyp(hx - lx, hz - lz) * 60 / 15, Math.abs(b.y + r.y - lr) * 60 / 15); lx = hx; lz = hz; lr = b.y + r.y; // the hips, m a picture
      }
      slow = Math.max(slow, rest); up = Math.max(up, t); if (!w.free(b.x, b.z, 0.2, 0) || w.rails(b.x, b.z) < 0) inWall++; if (w.boxes.n && Math.abs(b.x - 2.2) < 1.1 && Math.abs(b.z) < 2.5) inWall++;
    }
    check(finite && stretch < 2e-3 && slow < 4.2 && up < 7.3 + (w.more ?? 0) && !inWall && high <= N * 0.08 && sunk < 0.025 && over < 0.03 && leap < 1 && !feet, name, `${N} falls, at rest after ${slow.toFixed(1)} s at most, up after ${up.toFixed(1)} s; ${(stretch * 1000).toFixed(1)} mm of a bone; ${inWall} in something; getting up ${(sunk * 1000).toFixed(0)} mm deep, ${(over * 1000).toFixed(0)} mm over the ground; ${feet} pictures with a foot up; ${high} propped up by something; hips at most ${(leap * 15).toFixed(0)} m/s${finite ? '' : '; NOT A NUMBER'}`);
  }
  if (process.argv.includes('--body')) { console.log(bad ? `\n${bad} FAILED` : '\nall good'); process.exit(bad ? 1 : 0); }
}

// ---- the world ----------------------------------------------------------------------------------------------------------------------
const { loadWorld } = await import('./robot/world.mjs'), { DRIVE, createDriving } = await import('../src/driving.js'), { KIND } = await import('../src/obstacles.js'), { footing } = await import('../src/land.js'), { listen } = await import('../src/sound-cue.js'), { seated } = await import('../src/poses.js');
const t0 = performance.now(), w = await loadWorld({ bodies: true }), { ctx, player, traffic, people } = w, ob = ctx.obstacles, col = w.collision, P = player.position, F = ctx.falls, S = people.sim, C = people.crowd, HIT = F.HIT;
ctx.culling = { sphereVisible: () => true, manage() {}, tunables: { bands: {} } }; ctx.driving = createDriving(ctx, { traffic, people }); const { mine } = traffic.driven, car = ctx.driving.car, cues = []; listen((...a) => cues.push(a));
console.log(`in the world (it took ${((performance.now() - t0) / 1000).toFixed(0)} s)`);
const HZ = 60, push = { x: 0, z: 0, hit: -1 }; let most = 0, live = true, hook = null;
const downNow = () => F.down.filter((a) => a.at).length, tick = (dt) => { ctx.clock.seconds += dt; player.update(dt); F.update(dt); };
const waiting = []; // [pictures, what people.fell() is told]
function frame(dt = 1 / HZ) {
  for (let k = 0; k < waiting.length; k++) if (--waiting[k][0] < 0) { const [, f] = waiting.splice(k--, 1)[0]; people.sim.fell(f[0], f[0] < people.sim.N ? people.sim.look[f[0]] : 0, ...f.slice(1)); }
  tick(dt); if (!player.car) { ob.pushOut(P.x, P.z, 0.35, push, KIND.player, P.y); if (push.hit >= 0) player.displace(push.x - P.x, push.z - P.z, dt, 0); }
  ctx.focus.copy(P); ctx.camera.updateMatrixWorld(); ob.swap(); if (player.car) player.car.body(ob); else ob.addCircle(P.x, P.z, 0.35, 0, 0, KIND.player, P.y); hook?.();
  if (live) { ctx.signals.update(ctx.clock.seconds); traffic.update(dt, ctx); people.update(dt, ctx); } most = Math.max(most, downNow());
}
const run = (s, until = null) => { let n = 0; for (; n < s * HZ; n++) { frame(); if (until?.()) return n / HZ; } return until ? -1 : s; };
const look = (x, z) => w.mouse(Math.max(-400, Math.min(400, turnBy(player.cameraYaw - Math.atan2(-(x - P.x), -(z - P.z))) / 0.0024)));
const clear = (x0, z0, x1, z1, r = 0.4) => { const y = player.groundAt(x1, z1); for (let k = 0; k <= 10; k++) { const x = x0 + (x1 - x0) * k / 10, z = z0 + (z1 - z0) * k / 10, g = player.groundAt(x, z), f = footing(x, g, z); if (Math.abs(g - y) > 0.3 || !col.isFree(x, z, r, f + 0.1, f + 1.7) || people.places.railSlack(x, z) < 1) return false; } return true; };
const nobody = (x, z, but, r = 2.2) => { for (let i = 0; i < S.used; i++) if (S.state[i] && i !== but && hyp(S.x[i] - x, S.z[i] - z) < r) return false; for (let i = 0; i < ob.count; i++) if (ob.kind[i] !== KIND.player && hyp(ob.x[i] - x, ob.z[i] - z) < ob.r[i] + 1.2 && ob.kind[i] !== KIND.person) return false; return true; };
/** Walkers with a free straight line of `far` m to them, on the flat: [slot, x, z] of where the player begins. */
function victims(far, walking = null, r = 0.4) {
  const all = []; for (let i = 0; i < S.used; i++) { if (!S.state[i] || seated(S.pose[i]) || seated(C.poseNow(i)) || people.felled[i] || hyp(S.x[i] - P.x, S.z[i] - P.z) > 34 || (walking !== null && (S.speed[i] > 0.6) !== walking)) continue; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6 + rnd() * 0.3, x = S.x[i] + Math.cos(a) * far, z = S.z[i] + Math.sin(a) * far; if (clear(S.x[i], S.z[i], x, z, r) && nobody(S.x[i], S.z[i], i) && nobody((S.x[i] + x) / 2, (S.z[i] + z) / 2, i, far / 2) && nobody(x, z, i, 1.5)) { all.push([i, x, z]); break; } } } return all;
}
const settle = () => { w.releaseAll(); run(9, () => !downNow() && !player.fallen); run(0.4); };
/** Goes at somebody with the keys; what came of it. */
/** On the bike the view does not steer: A and D do. */
const aim = (x, z) => { const off = turnBy(Math.atan2(-(x - P.x), -(z - P.z)) - player.yaw); for (const [key, on] of [['KeyA', off > 0.03], ['KeyD', off < -0.03]]) (on ? w.press : w.release)(key); };
function charge(i, keys, most = 4) {
  if (hyp(C.x[i] - P.x, C.z[i] - P.z) > 24) return null; // (the streets have been filled anew)
  keys.forEach(w.press); let hit = null, self = false, before = F.bowled, fell = F.fell, slack = 0;
  for (let n = 0; n < most * HZ; n++) { look(C.x[i], C.z[i]); if (player.riding) aim(C.x[i], C.z[i]); frame(); const a = F.down.find((q) => q.at && q.slot === i); if (a && !hit) hit = { reel: a.body.phase === 5, v: player.speed }; if (player.fallen) self = true; if (hit && ++slack > 12) break; }
  w.releaseAll(); return { hit, bowled: F.bowled > before, fell: F.fell > fell, self };
}
const place = (x, z, i) => { player.teleport(x, z, Math.atan2(-(S.x[i] - x), -(S.z[i] - z))); frame(); };
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7), on = (part) => !only || only.split(',').includes(part);
run(4); const at0 = [P.x, P.z];
const tally = (l) => `${l.filter((r) => r.hit && !r.hit.reel).length} fell, ${l.filter((r) => r.hit?.reel).length} staggered, ${l.filter((r) => !r.hit).length} nothing; the player ${l.filter((r) => r.fell).length} down, ${l.filter((r) => r.self && !r.fell).length} staggered, of ${l.length}`;
/** Everybody who has been hit stands on free ground afterwards, and goes on. */
const after = { n: 0, wall: 0, rails: 0, stuck: 0, longest: 0, leap: 0 };
function gotUp(i, was) {
  const q = F.down.find((a) => a.at && a.slot === i); let lx = C.x[i], lz = C.z[i]; const t = run(9, () => { const d = hyp(C.x[i] - lx, C.z[i] - lz), a = F.down.find((q) => q.at && q.slot === i); lx = C.x[i]; lz = C.z[i]; if (a && a.body.phase !== FALLS && S.state[i] && S.look[i] === was) { after.leap = Math.max(after.leap, d); if (verbose && d > 0.1) console.log('       a leap', d.toFixed(2), lx.toFixed(1), lz.toFixed(1), S.state[i], S.speed[i].toFixed(1)); } return !people.felled[i]; }); after.n++; if (t < 0) { after.stuck++; return; } after.longest = Math.max(after.longest, t); if (S.look[i] !== was || !S.state[i]) return;
  const x = S.x[i], z = S.z[i], y = S.y[i], f = footing(x, y, z); if (!col.isFree(x, z, 0.15, f + 0.1, f + 1.6)) { after.wall++; if (verbose) console.log('       in something', x.toFixed(1), z.toFixed(1), JSON.stringify(col.solidAt(x, z, f + 0.1, f + 1.6)?.name), ['the walls', 'the player only'].filter((_, k) => !(k ? { isFree: ctx.collision.isFree } : col.forPlayer ?? col).isFree(x, z, 0.15, f + 0.1, f + 1.6)).join(), y.toFixed(2), S.state[i]); } if (people.places.trainSlack(x, z) < 0) { // (a train would touch him)
    after.rails++; if (verbose) console.log('       on the rails', x.toFixed(1), z.toFixed(1), S.state[i], people.places.trainSlack(x, z).toFixed(2), q && [q.body.x, q.body.z, q.body.endX, q.body.endZ, people.places.trainSlack(q.body.x, q.body.z)].map((v) => v.toFixed(1)).join()); }
}
function series(name, keys, far, count, walking = null) {
  const out = []; for (let go = 0; go < 14 && out.length < count; go++) { player.teleport(at0[0] + (go % 5) * 28 - 56, at0[1] - 6 * (go % 2), 0); run(1.5); for (const [i] of victims(far, walking).slice(0, count)) { if (out.length >= count) break; const again = victims(far, walking).find((v) => v[0] === i); if (!again) continue; place(again[1], again[2], i); const was = S.look[i], r = charge(i, keys); if (!r) continue; out.push(r); if (r.hit) gotUp(i, was); settle(); } } if (verbose) console.log('      ', name, tally(out)); return out;
}
if (on('foot')) { const l = series('walk', ['KeyW'], 3, 10); check(l.length > 5 && !l.some((r) => r.bowled || r.fell), 'at a walk nobody falls', tally(l)); }
if (on('foot')) { const l = series('run', ['KeyW', 'ShiftLeft'], 5, 14); check(l.length > 7 && l.filter((r) => r.hit).length > l.length * 0.6 && l.filter((r) => r.bowled).length > l.length * 0.4, 'running into them: they fall or stagger', tally(l)); }

if (on('bike')) { // by bike
  const take = () => { const L = player.bikes.list, order = [...L.keys()].filter((k) => L[k]).sort((a, b) => hyp(L[a].x - at0[0], L[a].z - at0[1]) - hyp(L[b].x - at0[0], L[b].z - at0[1])); for (const k of order.slice(0, 60)) { const b = L[k], s = Math.sin(b.h), c = Math.cos(b.h), q = [[-0.7, 0], [0.7, 0], [0, 1.2]].map(([a, u]) => [b.x + c * a - s * u, b.z - s * a - c * u]).find(([x, z]) => clear(x, z, x, z)); if (!q) continue; player.teleport(...q, 0); run(0.2); player.toggleBike(); if (run(4, () => player.riding) >= 0) return true; } return false; };
  const out = [], bikes = []; for (let n = 0; n < 24 && out.length < 6; n++) {
    if (!player.riding && !take()) break; const v = victims(14, null, 0.5)[0]; if (!v) { player.teleport(at0[0] + 30 * (n % 5) - 60, at0[1], 0); run(1.5); continue; }
    place(v[1], v[2], v[0]); const was = S.look[v[0]], r = charge(v[0], ['KeyW', 'ShiftLeft'], 5); if (!r?.hit) continue; out.push(r); if (verbose) console.log('       bike', r.hit.v.toFixed(1), 'm/s after it', r.hit.reel ? 'staggered' : 'fell', r.fell ? 'both' : ''); if (r.fell) { const b = player.bikes.list.map((q, k) => [hyp(q.x - P.x, q.z - P.z), k]).sort((a, c) => a[0] - c[0])[0], t = run(4, () => !player.fallen); run(0.6); bikes.push([t, player.rideState, Math.abs(player.bikes.crowd.getLean(b[1])), b[0]]); }
    gotUp(v[0], was); settle();
  }
  check(out.length > 2 && out.filter((r) => r.fell && r.bowled).length > out.length * 0.6, 'on the bike both go down', tally(out)); check(bikes.length && bikes.every((b) => b[0] >= 0 && b[0] < 2.6 && !b[1] && b[2] > 1), 'the bike lies beside him, and he has his legs back', `${bikes.map((b) => b[0].toFixed(1)).join(', ')} s`);
  settle(); if (bikes.length) { player.teleport(P.x, P.z, 0); run(0.3); const near = player.byBike; if (near) { player.toggleBike(); const t = run(5, () => player.riding); check(t >= 0, 'and can be taken again'); run(1); player.leaveBike(); settle(); } }
}

if (on('car')) { // at the wheel: somebody of ours is set down before the car, on a straight lane
  if (player.riding || player.rideState) { player.leaveBike(); run(0.5); } // (from the part before)
  const { park } = traffic.driven, net = w.net, at = {}, nearCar = [...Array(park.n).keys()].filter((i) => park.type[i] < 4 && !traffic.driven.fixed(i)).sort((a, b) => hyp(park.x[a] - at0[0], park.z[a] - at0[1]) - hyp(park.x[b] - at0[0], park.z[b] - at0[1]));
  for (const i of nearCar.slice(0, 40)) { const s = Math.sin(park.h[i]), c = Math.cos(park.h[i]); for (const sd of [-1, 1]) { const x = park.x[i] + c * sd * (park.hw[i] + 0.55), z = park.z[i] - s * sd * (park.hw[i] + 0.55); if (car.on || !col.isFree(x, z, 0.35)) continue; player.teleport(x, z, 0); run(0.2); w.press('KeyF'); w.release('KeyF'); frame(); if (car.on) run(9, () => !car.stage); } if (car.on) break; }
  check(car.on && !car.stage, 'a car is taken');
  let lane = -1, best = 0; for (let i = 0; i < net.lanes.length; i++) { const L = net.lanes[i]; if (L.width < 2.6 || L.layer !== 0 || L.length < 60) continue; net.sampleLane(i, 5, at); const h = at.heading, d = hyp(at.x - at0[0], at.z - at0[1]); net.sampleLane(i, 55, at); if (Math.abs(turnBy(at.heading - h)) < 0.02 && 500 - d > best) { best = 500 - d; lane = i; } }
  const drive = (speed, keys, r, ahead, letGo = 0, thumb = null, aside = 0) => { // in an empty street
    net.sampleLane(lane, 6, at); const s = Math.sin(at.heading), c = Math.cos(at.heading), px = at.x - s * ahead + c * r, pz = at.z - c * ahead - s * r, start = (v) => { mine.x = at.x; mine.z = at.z; mine.h = at.heading; mine.v = v; };
    start(0); let i = -1; for (let go = 0; go < 12 && i < 0; go++) { run(0.6); for (let k = 0; k < S.used; k++) if (S.state[k] && !seated(S.pose[k]) && !people.felled[k] && hyp(S.x[k] - at.x, S.z[k] - at.z) < 120) { i = k; break; } } if (i < 0) return { near: 0 };
    // (till he really stands there: a word about the last one may still be on its way)
    for (let go = 0; go < 6; go++) { people.fell(i, px, pz, rnd() * 6, 60); run(0.3); if (hyp(C.x[i] - px, C.z[i] - pz) < 0.5) break; } start(speed); if (aside) ctx.driving.blow(0, aside); const before = F.bowled; keys.forEach(w.press); player.steer(thumb); let v0 = speed, v1 = speed, near = 99, a = null, high = 0, bounded = true, stop = 0, jolt = 0;
    for (let n = 0; n < 3.2 * HZ; n++) { v0 = mine.v; const hits = F.bowled; if (hyp(C.x[i] - mine.x, C.z[i] - mine.z) < letGo) w.releaseAll(); if (thumb) player.steer(thumb); frame(); if (a && F.bowled === hits) jolt = Math.max(jolt, v0 - mine.v); const f = -(C.x[i] - mine.x) * s - (C.z[i] - mine.z) * c - mine.hl; if (!a && n === 0 && verbose) console.log('      ', 'he stands', f.toFixed(1), 'm ahead'); near = Math.min(near, f); if (F.bowled > before && !a) { a = { v0, v1: mine.v }; } const q = F.down.find((d) => d.at && d.slot === i); if (q) { high = Math.max(high, q.body.pose.root.y); bounded &&= Number.isFinite(q.body.x + q.body.pose.root.y); } if (mine.v < 0.05) stop++; }
    w.releaseAll(); player.steer(null); mine.v = 0; const was = S.look[i]; const fx = C.x[i], fz = C.z[i]; if (a) gotUp(i, was); else people.fell(i, fx, fz, 0, 0); const sd = Math.sin(mine.h), cd = Math.cos(mine.h), dx = S.x[i] - mine.x, dz = S.z[i] - mine.z, under = S.look[i] === was && Math.abs(dx * sd + dz * cd) < mine.hl && Math.abs(dx * cd - dz * sd) < mine.hw; settle(); return { a, near, high, bounded, under, thrown: hyp(fx - px, fz - pz), stop, v1, jolt };
  };
  const real = traffic.update; traffic.update = () => {}; // (an empty street; who walks does)
  // in the game the people live in a worker (src/life.js), and it hears of a fall some pictures later: the same with that delay
  const fell = people.fell; for (const late of [0, 3, 8]) {
  people.fell = late ? (...f) => { waiting.push([late, f]); } : fell;
  const { fast } = DRIVE; for (const v of late ? [8, 11, 13.9, 22] : [6, 11, 13.9, 22, 31]) for (const r of [0, 0.8]) { DRIVE.fast = Math.max(fast, v); const q = drive(v, ['KeyW', ...(v > 12 ? ['ShiftLeft'] : [])], r, 14 + v * 0.3); check(q.a && q.bounded && !q.under && q.a.v1 < q.a.v0 && q.a.v1 > 0.5 * q.a.v0 && q.jolt < 2, `W held at ${v} m/s, ${r} m beside the middle${late ? `, heard of ${late} pictures late` : ''}: bowled over, and the car goes on`, q.a ? `${q.jolt < 2 ? '' : `then it loses ${q.jolt.toFixed(1)} m/s at once; `}${q.a.v0.toFixed(1)} to ${q.a.v1.toFixed(1)} m/s, ${q.high.toFixed(1)} m up, ${q.thrown.toFixed(1)} m on` : 'nobody hit'); }
  DRIVE.fast = fast; } people.fell = fell; { const q = drive(3, ['KeyW'], 0, 7); check(!q.a || q.a.v0 >= HIT.bold - 0.5, 'W held from 3 m/s', q.a ? `hit at ${q.a.v0.toFixed(1)}` : 'it waits'); }
  for (const v of [6, 11, 13.9]) { const q = drive(v, [], 0, 24); check(!q.a && q.near > 0.2, `off the pedal at ${v} m/s: it stops by itself`, `${q.near.toFixed(1)} m before him`); }
  { const q = drive(11, ['KeyW'], 0, 24, 9); check(q.bounded && (!q.a || q.a.v0 < 9), 'let go 9 m before him: it brakes', q.a ? `touches him at ${q.a.v0.toFixed(1)} m/s` : `stops ${q.near.toFixed(1)} m before him`); }
  { const q = drive(11, [], 0, 17, 0, { x: 0, y: 1 }), t = drive(8, [], 0, 24, 0, { x: 0, y: 0.3 }); check(q.a && q.a.v1 > 0.5 * q.a.v0, 'a thumb pushed ahead goes on like W', q.a ? `${q.a.v0.toFixed(1)} to ${q.a.v1.toFixed(1)} m/s` : 'nobody hit'); check(!t.a && t.near > 0.2, 'one that only steers does not', t.a ? `hit at ${t.a.v0.toFixed(1)}` : `${t.near.toFixed(1)} m before him`); }
  for (const sd of [-1, 1]) { const q = drive(1, [], 2.6 * sd, 0, 0, null, 8 * sd); check(q.a && !q.under && q.bounded, `after a blow it slides sideways over him, to the ${sd < 0 ? 'left' : 'right'}: he goes down, not through it`, q.a ? `thrown ${q.thrown.toFixed(1)} m` : 'he stays standing'); }
  traffic.update = real; car.leave(); player.teleport(...at0, 0); settle();
}

if (on('cyclist')) { // a cyclist of the streets
  let done = 0, ok = 0, more = ''; for (let n = 0; n < 40 && done < 3; n++) { run(0.5); for (let k = 0; k < S.usedB && done < 3; k++) { if (!S.bAlive[k] || people.felled[S.N + k] || S.bv[k] < 2) continue; done++; const a = F.hit(S.N + k, { px: 3, pz: 1, py: 0.6, low: 0.3 }), x = S.bx[k], z = S.bz[k]; run(1.5); const still = hyp(S.bx[k] - x, S.bz[k] - z) < 0.2, lean = Math.abs(people.cyclists.bikes.getLean(k)); const t = run(14, () => !people.felled[S.N + k]); const v = run(75, () => S.bv[k] > 1.5 || !S.bAlive[k]); /* (a red light may hold him) */ if (a && still && lean > 1.2 && t >= 0 && v >= 0) ok++; more += `${(t + 1.5).toFixed(1)} s${v > 6 ? ` and ${v.toFixed(0)} s at a light` : ''}${a && still && lean > 1.2 && t >= 0 && v >= 0 ? '' : ` (hit ${!!a}, lies still ${still}, leans ${lean.toFixed(2)}, up ${t.toFixed(1)}, rides ${v.toFixed(1)})`} `; } }
  check(done > 0 && ok === done, 'cyclists: bike and rider lie, he walks back to it and rides on', more);
}
if (on('many')) { // more than there are bodies
  let n = 0; for (let i = 0; i < S.used && n < 14; i++) if (S.state[i] && !seated(S.pose[i]) && !people.felled[i]) { if (F.hit(i, { px: 3 * Math.cos(n), pz: 3 * Math.sin(n) })) n++; } check(n === 8 && downNow() === 8, 'eight at once, no more', `${n}`); const t = run(9, () => !downNow()); check(t >= 0, 'and all of them get up', `${t.toFixed(1)} s`);
}
check(!after.wall && !after.rails && !after.stuck && after.leap < 0.3, 'everybody who fell stands on free ground and goes on', `${after.n} of them, the longest ${after.longest.toFixed(1)} s; ${after.wall} in something, ${after.rails} on the rails, ${after.stuck} never up, ${after.leap.toFixed(2)} m in one picture at most afterwards`);

// ---- the player himself --------------------------------------------------------------------------------------------------------------
console.log('the player');
if (on('self')) {
  const legs = () => run(5, () => !player.fallen); player.teleport(...at0, 0); live = false; run(0.3);
  const go = (h) => { player.teleport(...at0, 0); run(0.3); F.trip(h); return legs(); }; let worst = 0; for (let k = 0; k < 24; k++) { const a = rnd() * 6.28, v = 1 + rnd() * 8; worst = Math.max(worst, go({ px: Math.cos(a) * v, pz: Math.sin(a) * v, py: rnd() * 4, low: rnd() })); const f = footing(P.x, P.y, P.z); if (!col.isFree(P.x, P.z, 0.2, f + 0.1, f + 1.7)) worst = 99; } check(worst < 2.6, 'has his legs back', `${worst.toFixed(2)} s at most, of 24`);
  player.teleport(...at0, 0); run(0.3); F.trip({ px: 2, pz: 2 }); run(0.5); w.press('KeyW'); const t = legs(); w.release('KeyW'); player.teleport(...at0, 0); run(0.3); F.trip({ px: 2, pz: 2 }); const slow = legs() - 0.5; check(t < slow, 'a key gets him up faster', `${t.toFixed(2)} instead of ${slow.toFixed(2)} s`);
  player.teleport(...at0, 0); run(0.3); F.trip({ px: 2, pz: 2 }); run(0.5); player.steer({ x: 0, y: 1, run: false }); const thumb = legs(); player.steer(null); check(thumb < slow, 'and so does a thumb', `${thumb.toFixed(2)} s`);
  const n0 = F.fell; player.teleport(...at0, 0); run(0.2); hook = () => { const x = at0[0], z = at0[1] + 7 - hyp(0, (hook.t = (hook.t ?? 0) + 8 / HZ)); ob.addBox(x, z, 0, 5, 1.3, 0, -8, KIND.train, P.y); }; run(1.5); hook = null; check(F.fell === n0 + 1, 'a trolley at 8 m/s throws him down', `${hyp(P.x - at0[0], P.z - at0[1]).toFixed(1)} m`); legs(); run(0.5);
  const n1 = F.fell; player.teleport(...at0, 0); run(0.2); hook = () => { const z = at0[1] + 7 - (hook.t = (hook.t ?? 0) + 2 / HZ); ob.addBox(at0[0], z, 0, 5, 1.3, 0, -2, KIND.train, P.y); }; run(1.2); hook = null; check(F.fell === n1, 'one at 2 m/s only pushes him'); run(0.3);
  let air = at0; for (let k = 0; k < 60; k++) { const x = at0[0] + (k % 10) * 6 - 30, z = at0[1] - Math.floor(k / 10) * 5; if (!Array.from({ length: 30 }, (_, y) => col.isFree(x, z, 1.5, y + 0.3, y + 1.3)).includes(false) && player.groundAt(x, z) < 0.1) { air = [x, z]; break; } }
  player.canFly = true; for (const [high, falls] of [[0.5, false], [25, true]]) { await new Promise((ok) => setTimeout(ok, 400)); player.teleport(...air, 0); run(0.2); const n = F.fell; w.press('KeyF'); w.release('KeyF'); w.press('Space'); run(8, () => P.y > high); w.release('Space'); run(1); w.press('KeyF'); w.release('KeyF'); run(6, () => !player.flying); run(0.1); if (verbose) console.log('      ', P.y.toFixed(1), player.flying, F.fell - n); check((F.fell > n) === falls, `let go in the air ${high} m up: ${falls ? 'he rolls over the ground' : 'he lands on his feet'}`); legs(); run(0.4); } player.canFly = false;
  live = true; settle();
}
if (on('wall')) { // the bike against a wall
  let done = false, tries = 0, missed = 0; const L = player.bikes.list; for (let k = 0; k < L.length && !done; k += 7) { const b = L[k]; if (!b) continue; for (let a = 0; a < 6.28 && !done; a += 0.52) { const dx = -Math.sin(a), dz = -Math.cos(a), f = footing(b.x, 0, b.z); let d = 0; while (d < 40 && col.isFree(b.x + dx * (d + 1), b.z + dz * (d + 1), 0.3, f, f + 1.7)) d++; if (d < 14 || d >= 40 || !clear(b.x + dx * 2, b.z + dz * 2, b.x + dx * (d - 1), b.z + dz * (d - 1))) continue; const s = Math.sin(b.h), c = Math.cos(b.h); player.teleport(b.x - c * 0.7, b.z + s * 0.7, 0); live = false; run(0.2); if (!player.byBike) continue; player.toggleBike(); if (run(4, () => player.riding) < 0) continue; player.teleport(b.x + dx * 2, b.z + dz * 2, a); const n = F.fell; w.press('KeyW'); w.press('ShiftLeft'); let v = 0, was = 0; tries++;
      for (let q = 0; q < 5 * HZ && F.fell === n; q++) { was = player.speed; frame(); if (F.fell === n && was > HIT.wall + 0.1 && player.speed < was * 0.3) missed++; } w.releaseAll(); v = was; if (F.fell === n) { player.leaveBike(); run(0.2); if (tries > 25) break; continue; } done = true; run(4, () => !player.fallen); check(!player.rideState && !missed, 'off the bike at a wall', `${v.toFixed(1)} m/s, the ${tries}. ride; ${missed} times he only stopped`); } } live = true; if (!done) check(false, 'off the bike at a wall', 'no wall found'); settle();
}

// ---- those who belong to something --------------------------------------------------------------------------------------------------------
console.log('and');
if (on('folk')) {
  const i = people.guests.first + 3, x = at0[0] + 4, z = at0[1] + 2, set = () => { C.setTransform(i, x, player.groundAt(x, z), z, 1); C.setSpeed(i, 0); C.setPose(i, 0); }; player.teleport(...at0, 0); C.setLook(i, people.lookNo(5)); C.setVisible(i, true); hook = set; run(0.5); const a = F.hit(i, { px: 4, pz: 1 }); run(1.2); const off = hyp(C.x[i] - x, C.z[i] - z), empty = F.vacant(x, z); const t = run(14, () => !F.down.some((d) => d.at && d.slot === i)); check(a && off > 0.5 && empty && t >= 0 && hyp(C.x[i] - x, C.z[i] - z) < 0.02 && !F.vacant(x, z), 'somebody of a happening walks back to his place', `${off.toFixed(1)} m away, back after ${(t + 1.2).toFixed(1)} s`);
  { const s1 = () => { C.setTransform(i, x, player.groundAt(x, z), z, 1); C.setSpeed(i, 0); }; hook = s1; C.setPose(i, 3); run(0.3); F.hit(i, { px: 4, pz: 1 }); run(1); player.teleport(x, z, 0); let near = 9; run(8, () => { near = Math.min(near, hyp(C.x[i] - P.x, C.z[i] - P.z)); return false; }); const waits = F.down.some((d) => d.at && d.slot === i); player.teleport(x - 4, z - 2, 0); const t = run(8, () => !F.down.some((d) => d.at && d.slot === i)); check(waits && near > 0.55 && t >= 0 && C.poseNow(i) === 3, 'the player stands in his place: he waits before it, and does what he did once it is free', `${near.toFixed(2)} m, ${t.toFixed(1)} s`); hook = set; }
  F.hit(i, { px: 4, pz: 1 }); run(0.5); hook = null; C.setVisible(i, false); run(0.1); check(!F.down.some((d) => d.at && d.slot === i), 'is taken away while he lies: nothing is left over'); }
if (on('cost')) { // memory and time
  const fall = () => { let n = 0; for (let i = 0; i < S.used && n < 8; i++) if (S.state[i] && !seated(S.pose[i]) && !people.felled[i]) if (F.hit(i, { px: 3 * Math.cos(n), pz: 3 * Math.sin(n), py: 1 })) n++; return n; }; const bare = () => { people.overlay(1 / HZ); };
  settle(); fall(); for (let k = 0; k < 400; k++) bare(); settle(); if (process.argv.includes('--memory')) { const { Session } = await import('node:inspector/promises'), I = new Session(); I.connect(); fall(); await I.post('HeapProfiler.startSampling', { samplingInterval: 256, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true }); for (let k = 0; k < 90; k++) bare(); const { profile } = await I.post('HeapProfiler.stopSampling'), by = {}; (function walk(q) { const f = q.callFrame, z = q.selfSize; if (z) by[`${f.functionName} ${f.url.split('/').pop()}:${f.lineNumber + 1}`] = (by[`${f.functionName} ${f.url.split('/').pop()}:${f.lineNumber + 1}`] ?? 0) + z; q.children.forEach(walk); })(profile.head); for (const [k, z] of Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 14)) console.log('      ', (z / 90 / 1024).toFixed(2), 'KB', k); settle(); }
  let least = 1e9, ms = 0, n = 0; for (let go = 0; go < 6; go++) { fall(); bare(); globalThis.gc?.(); const m = process.memoryUsage().heapUsed, t = performance.now(); for (let k = 0; k < 60; k++) bare(); ms += performance.now() - t; n += 60 * 8; least = Math.min(least, (process.memoryUsage().heapUsed - m) / 60); settle(); }
  check(least < 90000 || !globalThis.gc, 'a picture with eight of them leaves little to the collector (numbers handed from call to call)', `${(least / 1024).toFixed(1)} KB`); check(ms / n < 0.25, 'what one costs', `${(ms / n).toFixed(3)} ms a picture`);
}
check(most <= 8, 'never more than eight', `${most}`); check(cues.some((c) => c[0] === 'fall'), 'it is heard');
console.log(bad ? `\n${bad} checks FAILED` : `\nall good (${((performance.now() - t0) / 1000).toFixed(0)} s)`); process.exit(bad ? 1 : 0);

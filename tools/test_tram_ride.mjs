#!/usr/bin/env node
// The player and others in the trolleys (src/tram-ride.js, tram-riders.js, tram-car.js), in the world of the robot player:
//   node --expose-gc tools/test_tram_ride.mjs [--memory]
//   1. the plan of the car is the car that is drawn: sections, doors, where every section stands
//   2. from every stop to the next, both ways, with the game's keys: in through an open door, about the car, on a seat, out again
//      in every picture: he is in the car or on the platform, never between, and moves with it to a tenth of a millimetre
//   3. he tries to get stuck: in every door while it shuts, at the edges, on the rails as a train comes, off the far side, by the shut doors
//   4. the ends: Packard's Corner puts him out, the tunnel leads to Kenmore's stairs, and from there back
//   5. the people: they come in over the sill and out of it, one after the other, clear of the player; as many ride as got on
//   6. who goes along, the bike, a frozen clock, memory from picture to picture
import { Session } from 'node:inspector';
import { loadWorld } from './robot/world.mjs';
import { createTramRide, RIDE } from '../src/tram-ride.js';
import { createErrands } from '../src/errands/index.js';
import { CAR, DOORS, PLACES, SECTIONS, FREE, alighting, chainage, createFrame, dToX, frameAt, fullness, headingOf, served, toCar, toWorld } from '../src/tram-car.js';
import { B_BRANCH_LINE, SERVICE, createPlace, placeOf, stopTimes, trainsAt, whenAt } from '../src/transit-schedule.js';
import { createPassport } from '../src/passport.js';
import { KIND } from '../src/obstacles.js';

let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); return ok; };
const began = performance.now(), w = await loadWorld({ bodies: true }), { ctx, player, people, THREE } = w, L = w.layout, ob = ctx.obstacles, wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
ctx.culling = { sphereVisible: () => true, manage() {}, tunables: { bands: {} } }; ctx.passport = createPassport({ clock: ctx.clock, storage: null }); player.canFly = false;
const ride = createTramRide(ctx, { people }); ctx.ride = ride; const errands = createErrands(ctx, { people, storage: null });
console.log(`trolley ride (the world took ${((performance.now() - began) / 1000).toFixed(0)} s)`);

// ---- one picture, in the order of src/main.js, and what must hold in each ----------------------------------------------------------
const HZ = 30, o = {}, P = createPlace(), F = createFrame(), cam = new THREE.Vector3(), faults = { between: [], slip: [], camera: [], height: [], under: [] }; let LIVE = false, pictures = 0, far = { d: 0, w: 0 }, slipMost = 0;
const where = () => `${player.position.x.toFixed(1)}, ${player.position.y.toFixed(2)}, ${player.position.z.toFixed(1)}${ride.on ? ` d ${ride.at.d.toFixed(2)} w ${ride.at.w.toFixed(2)} u ${ride.at.u.toFixed(1)}` : ''}`;
const tmp = { x: 0, z: 0, hit: -1 };
function frame(dt = 1 / HZ, tick = true) {
  if (tick) ctx.clock.seconds += dt; const T = ctx.clock.seconds, before = ride.on ? { ...ride.at, y: player.yaw } : null;
  ride.carry(dt); const p = player.position;
  if (before && ride.on && !ride.seated) { // carried: at the same place in the car to a hair
    frameAt(L, before.dir, placeOf(before.dir, before.n, T, P).s, F); toWorld(F, ride.at.d, ride.at.w, 0, o); const e = Math.hypot(p.x - o.x, p.z - o.z); slipMost = Math.max(slipMost, e); if (e > 1e-4) faults.slip.push(where());
  }
  player.update(dt); if (!ride.on) { ob.pushOut(p.x, p.z, 0.35, tmp, KIND.player, p.y); if (tmp.hit >= 0) player.displace(tmp.x - p.x, tmp.z - p.z, dt, Math.hypot(ob.vx[tmp.hit], ob.vz[tmp.hit])); }
  ctx.focus.copy(p); ctx.camera.updateMatrixWorld(); ob.swap(); ob.addCircle(p.x, p.z, 0.35, 0, 0, KIND.player, p.y); ctx.transit.update(T, ctx); ride.update(dt); errands.update(dt, ctx);
  trainsInto(ob, T); if (LIVE) people.update(dt, ctx); pictures++;
  // where is he?
  for (const t of trainsAt(T)) {
    L.at(Math.max(-60, Math.min(L.length, t.s)), o); if (Math.abs(o.x - p.x) + Math.abs(o.z - p.z) > 60) continue; frameAt(L, t.dir, t.s, F); toCar(F, p.x, p.z, far); if (far.d < 0.4 || far.d > CAR.length - 0.4) continue;
    if (ride.on && t.dir === ride.at.dir && t.n === ride.at.n) {
      const { d, w: W, car } = ride.at; toWorld(F, d, W, CAR.floor, o); if (W < 1.3 && Math.abs(p.y - o.y) > 0.36) faults.height.push(`${where()} ${(p.y - o.y).toFixed(2)}`);
      if (W < 1.04 && !ride.seated && !ride.mate) { const free = FREE[car].some((r) => d > r[0] - 0.03 && d < r[1] + 0.03 && W > r[2] - 0.03 && W < r[3] + 0.03) || SECTIONS.some((S) => Math.abs(d - S.door) < S.width / 2 && W > 0); if (!free && !gliding()) faults.between.push(`in a bench at ${where()}`); }
      if (t.v > 0.05 && W > 1.06) faults.between.push(`in a door of a moving train at ${where()}`);
      cam.copy(ctx.camera.position); toCar(F, cam.x, cam.z, far); if (W < 1.0 && far.w < -CAR.wall + 0.02) faults.camera.push(where()); if (W < 1.3 && cam.y > o.y + CAR.ceiling - CAR.floor) faults.camera.push(`through the roof ${where()}`);
    } else if (Math.abs(far.w) < CAR.half - 0.05 && t.v < 0.01) faults.under.push(`${where()} w ${far.w.toFixed(2)}`);
    else if (Math.abs(far.w) < CAR.half - 0.25) deep++; else deep = 0; if (deep > 20) { faults.under.push(`${where()} under a moving one`); deep = 0; }
  }
}
let deep = 0, slideFor = 0; const gliding = () => slideFor-- > 0;
const bodies = { q: {} };
function trainsInto(B, T) { for (const t of trainsAt(T)) for (const c of [11.85, -11.85]) { const s = t.s + t.dir * c; if (s < 40 || s > L.length + 40) continue; L.at(s, bodies.q); const q = bodies.q, tx = q.tx * t.dir, tz = q.tz * t.dir, h = Math.atan2(-tx, -tz); B.addBox(q.x + q.ox * t.dir, q.z + q.oz * t.dir, h, 11.9, 1.35, tx * t.v, tz * t.v, KIND.train); } }
const run = (s, keys = [], until = null) => { keys.forEach(w.press); let n = 0; for (; n < s * HZ; n++) { frame(); if (until?.()) break; } keys.forEach(w.release); return n / HZ; };
const E = () => { w.press('KeyE'); w.release('KeyE'); };
/** The view turned so that W goes this way in the car: 0 forward, + left. */
const face = (a) => { const h = headingOf(toWorld(ride.frame, ride.at.d, ride.at.w, 0, o)) + a; w.mouse(wrap(player.cameraYaw - h) / 0.0024); for (let k = 0; k < 12 && Math.abs(wrap(h - player.cameraYaw)) > 0.02; k++) { frame(1 / HZ); w.mouse(Math.max(-150, Math.min(150, wrap(player.cameraYaw - (headingOf(toWorld(ride.frame, ride.at.d, ride.at.w, 0, o)) + a)) / 0.0024))); } };
const lookAt = (x, z) => { for (let k = 0; k < 40; k++) { const e = wrap(player.cameraYaw - Math.atan2(-(x - player.position.x), -(z - player.position.z))); if (Math.abs(e) < 0.02) break; w.mouse(Math.max(-150, Math.min(150, e / 0.0024))); player.update(1e-3); } };

const times = stopTimes(), T0 = 1_700_000_000, dirName = (d) => (d > 0 ? 'outbound' : 'inbound');
/** The clock to `u` s after the arrival of a train of direction dir at stop i; its number. */
function toStop(dir, i, u) { const l = times[dirName(dir)], st = l.stops.find((s) => s.id === L.stops[i].id), n = Math.ceil((T0 - st.phase - st.arrive) / SERVICE.headway); ctx.clock.seconds = st.phase + st.arrive + n * SERVICE.headway + u; return n; }
/** He stands on the platform before door k, `off` m from the track. */
function standAt(dir, i, k, off = 2.2, along = 0) { frameAt(L, dir, L.stops[i].s, F); toWorld(F, SECTIONS[k].door + along, off, 0, o); player.teleport(o.x, o.z, headingOf(o) + Math.PI / 2); return { x: o.x, z: o.z }; }
/** Straight in through the door he stands at. */
function walkIn(dir, i, k) { frameAt(L, dir, L.stops[i].s, F); toWorld(F, SECTIONS[k].door, 0, 0, o); lookAt(o.x, o.z); return run(3, ['KeyW'], () => ride.on && ride.at.w < 0.5); }
const doorBeside = (k) => { const a = ride.at; if (a.w > 1) return; run(9, [], () => true); const go = (d) => { for (let n = 0; n < 700 && ride.on && Math.abs(ride.at.d - d) > 0.12; n++) { if (n % 8 === 0) face(d < ride.at.d ? 0 : Math.PI); w.press('KeyW'); frame(); w.release('KeyW'); if (Math.abs(ride.at.w) > 0.2 && n % 8 === 4) { const s = ride.at.w; face(s > 0 ? Math.PI / 2 : -Math.PI / 2); w.press('KeyW'); for (let q = 0; q < 6 && ride.at.w * s > 0; q++) frame(); w.release('KeyW'); } } }; go(SECTIONS[k].door); };
const walkOut = () => { face(-Math.PI / 2); return run(4, ['KeyW'], () => !ride.on); };
const onPlatform = (dir, i) => { frameAt(L, dir, L.stops[i].s, F); toCar(F, player.position.x, player.position.z, far); const y = L.platformY(L.stops[i], chainage(F, far.d)); return !ride.on && !player.indoors && far.w > 1.6 && far.w < 1.5 + L.stops[i].width && Math.abs(player.position.y - y) < 0.3; };

// ---- 1 -----------------------------------------------------------------------------------------------------------------------------------
console.log('the plan and the car that is drawn');
{
  const S = ctx.transit.sections, spec = ctx.transit.secSpec; let off = 0;
  SECTIONS.forEach((s, k) => { const t = S[k], q = spec[s.id]; off = Math.max(off, Math.abs(t.off - (s.d0 + s.len / 2)), Math.abs(t.len - s.len), t.facing === s.facing ? 0 : 9, t.geo === s.id ? 0 : 9, Math.abs(-s.len / 2 + s.len * q.doors[0].at - dToX(s, s.door)), Math.abs(q.doors[0].w - s.width)); });
  check(off < 0.006, 'sections and doors lie where src/transit.js draws them', `${(off * 1000).toFixed(0)} mm`);
  const m = new THREE.Matrix4(), c = new THREE.Vector4(), q = new THREE.Vector3(); let worst = 0, worstAt = '';
  for (let i = 0; i < 40; i++) { const t = T0 + i * 37.3; ctx.transit.update(t, ctx); ctx.transit.state.trains.forEach((tr, j) => { if (tr.s < 0 || tr.s > 2300) return; frameAt(L, tr.dir, tr.s, F); SECTIONS.forEach((s, k) => { ctx.transit.sectionAt(j, k, m, c); for (const d of [s.d0 + 0.5, s.door]) { q.set(dToX(s, d), 0.5, 0.8 * s.facing).applyMatrix4(m); toWorld(F, d, 0.8, 0.5, o); { const e = q.distanceTo(new THREE.Vector3(o.x, o.y, o.z)); if (e > worst) { worst = e; worstAt = `${s.id} s ${tr.s.toFixed(0)} dir ${tr.dir} ${(q.x - o.x).toFixed(2)} ${(q.y - o.y).toFixed(2)} ${(q.z - o.z).toFixed(2)}`; } } } }); }); }
  check(worst < 0.03, 'and every section stands where the ride thinks it does', `${(worst * 1000).toFixed(1)} mm at the most, ${worstAt}`);
  let e = 0; for (let t = T0; t < T0 + 1200; t += 3.7) for (const tr of trainsAt(t)) { placeOf(tr.dir, tr.n, t, P); e = Math.max(e, Math.abs(P.s - tr.s), Math.abs(P.v - tr.v), tr.dwelling === P.stop >= 0 ? 0 : 9); } check(e < 1e-9, 'placeOf() is trainsAt() for one train');
  check(PLACES.length > 90 && L.stops.every((st, i) => [1, -1].every((d) => ride.usable.get(d * (i + 1)))), 'every stop has a door he can use, both ways', [1, -1].map((d) => L.stops.map((_, i) => ride.usable.get(d * (i + 1)).toString(2).replace(/0/g, '').length).join('')).join(' / '));
}

// ---- 2 -----------------------------------------------------------------------------------------------------------------------------------
console.log('from stop to stop');
ctx.clock.hours = 13; let sat = 0, walked = 0, hints = new Set();
for (const [dir, list] of [[1, [0, 1, 2, 3, 4]], [-1, [5, 4, 3, 2, 1]]]) {
  const res = [];
  for (const [q, i] of list.entries()) {
    const j = i + dir, bits = ride.usable.get(dir * (i + 1)), k = [0, 1, 2, 3, 4].filter((d) => bits & (1 << d))[q % 3 + (q === 4 ? 1 : 0)] ?? 2; toStop(dir, i, -3); standAt(dir, i, k, 2.5); run(5.2); hints.add(ride.offer.hint);
    const why = []; if (q % 2) { E(); run(2.5, [], () => ride.on && ride.at.w < 0.8 && !player.offer); } else walkIn(dir, i, k); if (!ride.on) { res.push(`${L.stops[i].id}: not in at ${where()}`); continue; }
    const n = ride.at.n; const c = ride.at.car; run(17, [], () => ride.at.stop < 0); hints.add(ride.offer.hint);
    // about the car: to both ends, turned any way
    face(0); const d0 = ride.at.d; run(6, ['KeyW']); const a = ride.at.d; face(Math.PI); run(9, ['KeyW']); const b = ride.at.d; walked += Math.abs(d0 - a) + Math.abs(b - a); if (b - a < 6) why.push(`walked only from ${a.toFixed(1)} to ${b.toFixed(1)}`);
    run(1.2); hints.add(ride.offer.hint); for (let z = 0; z < 5 && !ride.seated; z++) { E(); if (!ride.seated) { face(0); run(0.5, ['KeyW']); run(0.3); } } if (ride.seated) { sat++; slideFor = 25; run(3); const at = ride.at; if (!PLACES.some((p) => Math.abs(p.d - at.d) < 0.01 && Math.abs(p.w - at.w) < 0.01)) why.push('not on the seat'); E(); slideFor = 30; run(1); if (ride.seated) why.push('stays seated'); } else why.push('no seat');
    const next = [0, 1, 2, 3, 4].filter((d) => ride.usable.get(dir * (j + 1)) & (1 << d) && SECTIONS[d].car === c).sort((x, y) => Math.abs(SECTIONS[x].door - ride.at.d) - Math.abs(SECTIONS[y].door - ride.at.d))[0];
    if (next === undefined) why.push('no door out'); else { doorBeside(next); if (ride.at.n !== n || !ride.on) why.push('lost'); run(200, [], () => ride.at.stop === j && ride.at.u > DOORS.open + 0.2); hints.add(ride.offer.hint); walkOut(); run(0.6); if (!onPlatform(dir, j)) why.push(`not on the platform: ${where()}`); }
    if (why.length) res.push(`${L.stops[i].id} to ${L.stops[j].id}: ${why.join(', ')}`);
  }
  check(!res.length, `${dirName(dir)}: in, about the car, on a seat, out at the next stop, five times`, res.join('; '));
}
check(!faults.slip.length && slipMost < 1e-4, 'he moves with the car to a tenth of a millimetre', `${(slipMost * 1e6).toFixed(1)} µm at the most, ${walked.toFixed(0)} m walked, ${sat} times seated`);
check([...hints].some((h) => /get on/.test(h)) && [...hints].some((h) => /^Next stop: /.test(h)) && [...hints].some((h) => /sit down/.test(h)), 'the line says what there is to do and which stop is next', [...hints].filter(Boolean).slice(0, 7).join(' | '));
check(ctx.passport.has('gift', 'sticker/first-ride'), 'the first ride is in the passport');

// ---- 3 -----------------------------------------------------------------------------------------------------------------------------------
console.log('trying to get stuck');
{
  const res = [], keys = [['KeyW'], ['KeyS'], ['KeyA'], ['KeyD'], []]; let held = 0, left = 0, inn = 0;
  for (let q = 0; q < 20; q++) { // in the door while it shuts, pushing any way
    const i = q % 5, dir = q % 2 ? 1 : -1, k = q % 5; toStop(dir, i, DOORS.close - 2.5); standAt(dir, i, k, 2.1, (q % 3 - 1) * 0.3); if (!(ride.usable.get(dir * (i + 1)) & (1 << k))) continue;
    walkInto(dir, i, k, 1.2 + (q % 4) * 0.12); face(-Math.PI / 2); let was = false; run(6, keys[(q >> 1) % 5], () => { if (ride.holding >= 0) was = true; return false; }); if (was) held++;
    if (ride.on ? ride.at.w > 1.06 : !onPlatform(dir, i)) res.push(`${L.stops[i].id} door ${k}: ${where()}`); if (ride.on) inn++; else left++; if (ride.on) run(1, ['KeyD']);
  }
  function walkInto(dir, i, k, depth) { frameAt(L, dir, L.stops[i].s, F); toWorld(F, SECTIONS[k].door, 0, 0, o); lookAt(o.x, o.z); run(2, ['KeyW'], () => ride.on && ride.at.w < depth); }
  check(!res.length && held > 5 && inn > 2, 'a door that shuts waits for him, then he is in or out', res.slice(0, 3).join('; ') || `${held} waited, ${inn} went along, ${left} got out`);
}
{
  const res = []; let tries = 0;
  for (const dir of [1, -1]) for (const i of [0, 1, 2, 4, 5]) for (const [off, along] of [[0, 0], [0.7, 6], [-0.8, -5], [1.15, 1]]) { // on the rails as it comes in
    toStop(dir, i, -7); frameAt(L, dir, L.stops[i].s, F); toWorld(F, 12 + along, off, 0, o); player.teleport(o.x, o.z, 0); if (Math.abs(player.position.x - o.x) + Math.abs(player.position.z - o.z) > 0.5) continue; tries++; run(9); toCar(F, player.position.x, player.position.z, far);
    if (Math.abs(far.w) < CAR.half - 0.02 && far.d > 0 && far.d < CAR.length) res.push(`${L.stops[i].id} ${dir}: ${where()} w ${far.w.toFixed(2)}`); run(13, ['KeyW']); toCar(F, player.position.x, player.position.z, far); if (!ride.on && Math.abs(far.w) < CAR.half - 0.02 && far.d > 0 && far.d < CAR.length && ctx.transit.state.trains.some((t) => t.dwelling && Math.abs(t.s - L.stops[i].s) < 1)) res.push(`later ${where()}`);
  }
  check(!res.length && tries > 25, 'on the rails when a train comes in: beside it or up on the platform', res.slice(0, 4).join('; ') || `${tries} times`);
}
{
  const res = []; let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // in the moving car, any way, for a long time
  for (const [dir, i, k] of [[1, 2, 1], [-1, 4, 3], [-1, 1, 2]]) { toStop(dir, i, 3); standAt(dir, i, k); walkIn(dir, i, k); if (!ride.on) { res.push('not in'); continue; } run(16, [], () => ride.at.stop < 0); let least = 9, most = 0;
    run(40, [], () => { if (rnd() < 0.08) { w.releaseAll(); w.press(['KeyW', 'KeyA', 'KeyS', 'KeyD'][Math.floor(rnd() * 4)]); if (rnd() < 0.5) w.press('ShiftLeft'); w.mouse((rnd() - 0.5) * 900); } if (ride.on) { least = Math.min(least, ride.at.w); most = Math.max(most, ride.at.w); } return !ride.on || ride.at.stop >= 0; }); w.releaseAll();
    if (!ride.on) res.push(`fell out at ${where()}`); if (least < -1.04 || most > 1.04) res.push(`w ${least} .. ${most}`); }
  check(!res.length, 'pushing about at random while it drives: he stays in', res.join('; '));
  toStop(-1, 3, 4); standAt(-1, 3, 1); walkIn(-1, 3, 1); face(Math.PI / 2); run(3, ['KeyW']); check(ride.on && ride.at.w > -1.04, 'the doors of the far side let nobody out'); 
  toStop(1, 1, DOORS.shut + 0.3); standAt(1, 1, 2, 2.0); frameAt(L, 1, L.stops[1].s, F); toWorld(F, SECTIONS[2].door, 0, 0, o); lookAt(o.x, o.z); run(1.2, ['KeyW']); check(!ride.on, 'nor in through a shut one');
}
for (const [k, what] of [['between', 'never between car and platform, in a bench or in the door of a moving train'], ['height', 'his feet on the floor'], ['under', 'never under a train'], ['camera', 'the camera stays in the car']]) check(!faults[k].length, what, faults[k].slice(0, 3).join('; ') || (k === 'between' ? `${pictures} pictures` : ''));

// ---- 4 -----------------------------------------------------------------------------------------------------------------------------------
console.log('the ends');
{
  toStop(1, 4, 3); standAt(1, 4, 1); walkIn(1, 4, 1); run(150, [], () => !ride.on); run(0.5); { const f = onPlatform(1, 5); void f; } check(!ride.on && onPlatform(1, 5) && w.edge.distance(player.position.x, player.position.z) > 0.3 && ride.dark > 0.9, "who stays in at Packard's Corner is put on its platform", `w ${far.w.toFixed(2)} ${where()}, ${w.edge.distance(player.position.x, player.position.z).toFixed(1)} m inside`); run(5); check(ride.dark === 0, 'and it gets light again');
  toStop(1, 5, 4); const k = [0, 1, 2, 3, 4].find((q) => ride.usable.get(6) & (1 << q)); check(k !== undefined, 'a door inside the border'); standAt(1, 5, k, 2.0); run(0.3); const said = ride.offer.hint; walkIn(1, 5, k); E(); run(1); check(!ride.on && /leaves the campus/.test(said), 'nobody gets on there to leave the world', said);
  toStop(-1, 0, 3); standAt(-1, 0, 2); walkIn(-1, 0, 2); let bright = 1; run(40, [], () => { if (ride.on && chainage(ride.frame, ride.at.d) < -3) bright = Math.min(bright, 1 - ride.dark); return !ride.on; }); const S = RIDE.stairs, there = Math.hypot(player.position.x - S.x, player.position.z - S.z);
  check(!ride.on && there < 0.6 && ride.dark === 1, "down the tunnel it gets dark, and he stands at Kenmore's stairs", `${there.toFixed(2)} m from the place, ${where()}`); run(4); const f = w.collision.isFree(player.position.x, player.position.z, 0.3, 0, 1.75); let away = 0; for (const yaw of [0, 1.6, 3.1, -1.6]) { player.teleport(S.x, S.z, yaw); run(1.5, ['KeyW']); away = Math.max(away, Math.hypot(player.position.x - S.x, player.position.z - S.z)); } check(f && away > 3 && ride.dark === 0, 'on free ground, from which he can walk off', `${away.toFixed(1)} m`);
  player.teleport(S.x, S.z, S.yaw); run(0.3); const h = ride.offer.hint, t0 = ctx.clock.seconds; E(); run(4, [], () => ride.on); const sp = ride.on ? chainage(ride.frame, ride.at.d) : 0; check(ride.on && ride.at.dir === 1 && ride.dark === 1 && sp < 0 && ctx.clock.seconds - t0 < SERVICE.headway + 5, 'E takes him down to the next train, which comes up out of the tunnel', `${h}; ${(ctx.clock.seconds - t0).toFixed(0)} s later`);
  run(40, [], () => ride.at.stop === 0 && ride.at.u > 3); doorBeside(2); walkOut(); run(0.5); check(onPlatform(1, 0), 'and lets him out at Blandford Street', where());
}

// ---- 5 -----------------------------------------------------------------------------------------------------------------------------------
console.log('the people');
{
  LIVE = true; const sim = people.sim, res = [], close = []; let inside = 0, outside = 0, seated = 0, jumps = [], count = [], got = 0, before = 0, pops = [];
  const px = new Float64Array(sim.N), pz = new Float64Array(sim.N), was = new Uint8Array(sim.N), lk = new Int32Array(sim.N);
  for (const [dir, i, hours, me] of [[1, 2, 17.95, 'out'], [-1, 1, 13, 'in'], [1, 3, 12, 'door']]) {
    ctx.clock.hours = hours; const n = toStop(dir, i, -25); standAt(dir, i, 2, 2.9, me === 'out' ? 3.5 : 0.2); ob.swap(); run(26.5); if (me !== 'out') { walkIn(dir, i, 2); if (me === 'door') { face(-Math.PI / 2); run(1, ['KeyW'], () => ride.at.w > 0.9); } } before = sim.boarded; const seen = new Set(), load0 = ride.riders.count; let most = 0;
    for (let s = 0; s < sim.N; s++) { was[s] = sim.state[s] ? 1 : 0; px[s] = sim.x[s]; pz[s] = sim.z[s]; lk[s] = sim.look[s]; }
    run(16.4, [], () => { frameAt(L, dir, L.stops[i].s, F); const p = player.position;
      for (let s = 0; s < sim.N; s++) { const on = sim.state[s] > 0; const X = sim.x[s], Z = sim.z[s]; if (on) toCar(F, X, Z, far); const inCar = on && far.d > 0 && far.d < CAR.length && Math.abs(far.w) < CAR.half;
        if (on && was[s] && lk[s] === sim.look[s] && Math.abs(far.w) < 5 && far.d > -3 && far.d < 48 && Math.hypot(X - px[s], Z - pz[s]) > 0.2) jumps.push(`${sim.act[s]} ${sim.state[s]} ${Math.hypot(X - px[s], Z - pz[s]).toFixed(2)} m to d ${far.d.toFixed(1)} w ${far.w.toFixed(2)} at u ${(ctx.clock.seconds % 1000).toFixed(1)}`);
        if (inCar) { seen.add(s); const k = SECTIONS.findIndex((S) => Math.abs(far.d - S.door) < S.width / 2); if (k < 0) res.push(`through the wall at d ${far.d.toFixed(2)} w ${far.w.toFixed(2)}`); if (Math.hypot(X - p.x, Z - p.z) < 0.42) close.push(`${Math.hypot(X - p.x, Z - p.z).toFixed(2)} m at ${where()}`); }
        if (on && was[s] === 0 && !inCar && pictures > 5 && Math.abs(far.w) < 4 && far.d > -2 && far.d < 47 && Math.hypot(X - p.x, Z - p.z) < 60) pops.push(`appears d ${far.d.toFixed(1)} w ${far.w.toFixed(1)}`);
        was[s] = on ? 1 : 0; px[s] = X; pz[s] = Z; lk[s] = sim.look[s]; }
      most = Math.max(most, ride.riders.walking); return false; });
    inside += seen.size; got += sim.boarded - before; count.push(`${load0} to ${ride.riders.count}`); outside += SECTIONS.reduce((a, _, k) => a + (served(L.stops[i], dir, k) ? 1 : 0), 0); seated += most;
  }
  check(got > 5 && inside > got, 'they walk in over the sill and out of it', `${got} got on, ${inside} seen in the doors`); check(!res.length, 'and only through doors', res.slice(0, 3).join('; ')); check(!jumps.length, 'step by step', jumps.slice(0, 5).join('; ')); check(!close.length, 'clear of the player, who stands in the way', close.slice(0, 3).join('; ')); check(!pops.length, 'nobody appears beside the train', pops.slice(0, 3).join('; '));
  check(seated > 3, 'beside him they go to their seats and get up from them', `in his car: ${count.join(', ')}`);
  let up = 0, down = 0; for (let n = 100; n < 160; n++) { const at = (u) => { P.dir = 1; P.n = n; P.stop = 2; P.next = 3; P.u = u; return fullness(P, 0.7); }, off = SECTIONS.reduce((a, _, k) => a + alighting(1, n, 2, k, 0.7), 0); if (off && at(5) < at(0) - 1e-9) down++; if (!off) down++; if (at(18) > at(6)) up++; } check(up > 55 && down === 60, 'the painted riders of the others: fewer once some have got off, more once some have got on');
  LIVE = false;
}

// ---- 6 -----------------------------------------------------------------------------------------------------------------------------------
console.log('and the rest');
{
  ctx.clock.hours = 13; errands.take('first-day'); const F0 = errands.followers.person; toStop(1, 1, 0); standAt(1, 1, 2, 2.3); toWorld(frameAt(L, 1, L.stops[1].s, F), SECTIONS[2].door + 1.2, 3, 0, o); F0.start(o.x, people.places.groundY(o.x, o.z), o.z, 0); run(2.4); walkIn(1, 1, 2); run(5); toCar(ride.frame, F0.x, F0.z, far); check(ride.on && ride.mate === 2 && far.w < 1.1 && Math.abs(F0.y - player.position.y) < 0.1, 'who goes along gets on too', `${ride.mate} w ${far.w.toFixed(2)}`);
  run(60, [], () => ride.at.stop === 2 && ride.at.u > 2.6); toCar(ride.frame, F0.x, F0.z, far); const rode = far.w < 1.1; if (ride.at.w < 1) doorBeside(2); walkOut(); run(6, ['KeyW'], () => false); check(rode && !ride.mate && F0.dist < 9 && Math.abs(F0.y) < 0.35, 'and out again after him', `${F0.dist.toFixed(1)} m behind`);
  toStop(-1, 1, 1.6); standAt(-1, 1, 2, 2.3); F0.start(player.position.x + 30, 0, player.position.z + 6, 0); run(0.6); walkIn(-1, 1, 2); run(3); check(ride.on && !ride.mate && F0.dist > 16, 'or waits, when he is too far behind'); errands.drop();
  toStop(1, 2, 3); standAt(1, 2, 2); walkIn(1, 2, 2); player.teleport(87, -30, 0); run(0.3); check(!ride.on && !player.indoors && Math.hypot(player.position.x - 87, player.position.z + 30) < 2, 'put somewhere else he is no longer in it');
  const t = toStop(-1, 2, 6); standAt(-1, 2, 2); void t; for (let k = 0; k < 10; k++) frame(1 / HZ, false); frameAt(L, -1, L.stops[2].s, F); toWorld(F, SECTIONS[2].door, 0, 0, o); lookAt(o.x, o.z); w.press('KeyW'); for (let k = 0; k < 40; k++) frame(1 / HZ, false); w.release('KeyW'); const inn = ride.on; face2(); w.press('KeyW'); for (let k = 0; k < 60; k++) frame(1 / HZ, false); w.release('KeyW'); check(inn && !ride.on, 'with a frozen clock he walks in and out of a train that stands');
  function face2() { for (let k = 0; k < 30; k++) { const h = headingOf(toWorld(ride.frame, ride.at.d, ride.at.w, 0, o)) - Math.PI / 2; w.mouse(Math.max(-150, Math.min(150, wrap(player.cameraYaw - h) / 0.0024))); frame(1 / HZ, false); } }
}
if (globalThis.gc) {
  toStop(1, 2, 3); standAt(1, 2, 2); walkIn(1, 2, 2); run(20); const dt = 1 / 60; const go = (n) => { for (let k = 0; k < n; k++) { ctx.clock.seconds += dt; ride.carry(dt); player.update(dt); ride.update(dt); } }; const hold = ctx.transit.state.trains; void hold; go(400); gc(); const a = process.memoryUsage().heapUsed; go(600); const b = (process.memoryUsage().heapUsed - a) / 600; if (process.argv.includes('--memory')) { const s = new Session(); s.connect(); const post = (m, a) => new Promise((k, e) => s.post(m, a, (x, r) => (x ? e(x) : k(r)))); await post('HeapProfiler.startSampling', { samplingInterval: 512, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true }); go(1500); const { profile } = await post('HeapProfiler.stopSampling'), sum = {}; const visit = (x) => { const c = x.callFrame, key = `${c.functionName} ${c.url.split('/').pop()}:${c.lineNumber + 1}`; sum[key] = (sum[key] ?? 0) + x.selfSize; x.children.forEach(visit); }; visit(profile.head); for (const [k, v] of Object.entries(sum).sort((x, y) => y[1] - x[1]).slice(0, 14)) console.log(`       ${(v / 1500).toFixed(0)} bytes a picture: ${k}`); }
  check(b < 9000, 'hardly any memory from picture to picture', `${b.toFixed(0)} bytes`);
}
console.log(`${bad ? `${bad} check(s) FAILED` : 'all ride checks passed'} in ${((performance.now() - began) / 1000).toFixed(0)} s`); process.exit(bad ? 1 : 0);
void createFrame; void B_BRANCH_LINE; void whenAt;

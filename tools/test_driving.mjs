#!/usr/bin/env node
// The player at the wheel (src/driving.js), in the world of the robot player:  node --expose-gc tools/test_driving.mjs [--way] [--memory]
//   1. five parked cars at five places are taken with E and leave their bays; the driver gets out on free ground, the car stays and is solid
//   2. round the blocks along the avenue with the game's own keys, among live traffic and people
//   3. straight at walls, trees, parked cars, down to the river, against the border: it stops, and reverse gets it away again
//   4. people in the way: standing, walking, crossing; and a car that stands in a lane makes a jam that goes away
//   6. on the rails: a tram pushes it off, and never runs through it
//   in every picture: the box is in nothing that is built, touches nobody, and no vehicle drives through it
//   5. what E does when there is no room, the hold on E, memory from picture to picture
import { listen } from '../src/sound-cue.js';
import { Session } from 'node:inspector';
import { loadWorld } from './robot/world.mjs';
import { createDriving, DRIVE } from '../src/driving.js';
import { CAR_PACE, MPH } from '../src/car-pace.js';
import { createErrands } from '../src/errands/index.js';
import { KIND } from '../src/obstacles.js';
import { footing } from '../src/land.js';

let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); return ok; };
const began = performance.now(), w = await loadWorld({ bodies: true }), { ctx, player, traffic, people, net } = w, ob = ctx.obstacles, col = w.collision, sim = traffic.sim;
let seen = () => true; ctx.culling = { sphereVisible: (...a) => seen(...a), manage() {}, tunables: { bands: {} } };
ctx.falls = null; // (here it stops for everybody; who goes over when W is held: tools/test_falls.mjs)
const drv = createDriving(ctx, { traffic, people }), car = drv.car, { mine, park } = traffic.driven, wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI, at = {};
console.log(`driving (the world took ${((performance.now() - began) / 1000).toFixed(0)} s)`);

// ---- one picture, in the order of src/main.js, and what must hold in each ----------------------------------------------------
const HZ = 30, faults = { wall: [], person: [], vehicle: [], fall: [] }; let pictures = 0, driveMs = 0, metres = 0, fastest = 0, LIVE = true, watch = true, deepFor = 0, extra = null;
const where = () => `${mine.x.toFixed(1)}, ${mine.z.toFixed(1)}`;
const inBox = (dx, dz, h, hl, hw) => { const s = Math.sin(h), c = Math.cos(h), f = Math.abs(-dx * s - dz * c), r = Math.abs(dx * c - dz * s); return Math.hypot(Math.max(0, f - hl), Math.max(0, r - hw)); };
/** m that two boxes lie in each other. */
function overlap(ax, az, ah, al, aw, bx, bz, bh, bl, bw) {
  let least = Infinity; const dx = bx - ax, dz = bz - az;
  for (const h of [ah, ah + Math.PI / 2, bh, bh + Math.PI / 2]) { const ux = -Math.sin(h), uz = -Math.cos(h), half = (k, l, b) => l * Math.abs(-Math.sin(k) * ux - Math.cos(k) * uz) + b * Math.abs(Math.cos(k) * ux - Math.sin(k) * uz); least = Math.min(least, half(ah, al, aw) + half(bh, bl, bw) - Math.abs(dx * ux + dz * uz)); }
  return least;
}
const was = new Map();
function frame(dt = 1 / HZ) {
  ctx.clock.seconds += dt; const x0 = mine.x, z0 = mine.z, y0 = mine.y, t = performance.now(); player.update(dt); if (car.on) driveMs += performance.now() - t;
  ctx.focus.copy(player.position); ctx.camera.updateMatrixWorld(); ob.swap(); if (player.car) player.car.body(ob); else ob.addCircle(player.position.x, player.position.z, 0.35, 0, 0, KIND.player, player.position.y);
  extra?.(dt);
  if (LIVE) { ctx.signals.update(ctx.clock.seconds); traffic.update(dt, ctx); people.update(dt, ctx); }
  if (!car.on) { was.clear(); return; } pictures++; const moved = Math.hypot(mine.x - x0, mine.z - z0); metres += moved; fastest = Math.max(fastest, Math.abs(mine.v));
  if (!watch) return;
  const f = footing(mine.x, mine.y, mine.z), d = col.boxDepth(mine.x, mine.z, mine.h, mine.hl, mine.hw, f + 0.2, f + 1.5); deepFor = d > 0.02 ? deepFor + 1 : 0; if (d > 0.15 || deepFor > 6) faults.wall.push(`${where()} ${d.toFixed(2)} m in ${col.boxOut.name}`);
  if (Math.abs(mine.y - y0) > 0.3 && moved < 1) faults.fall.push(where());
  if (LIVE) for (let q = 0; q < sim.count; q++) { const i = sim.act[q]; if (Math.abs(sim.x[i] - mine.x) > 14 || Math.abs(sim.z[i] - mine.z) > 14 || (net.lanes[sim.path[i * sim.P]]?.layer ?? 0) !== 0) continue; const o = overlap(mine.x, mine.z, mine.h, mine.hl, mine.hw, sim.x[i], sim.z[i], sim.heading[i], sim.len[i] / 2, sim.wid[i] / 2); if (o > 0.25) faults.vehicle.push(`${where()} ${o.toFixed(2)} m, it ${sim.speed[i].toFixed(1)}, he ${mine.v.toFixed(1)}`); }
}
/** People after everybody has moved: ob still holds last frame's; so they are asked of the writer's next read, one picture later. */
function touched() {
  if (!car.on) return; for (let i = 0; i < ob.count; i++) if (ob.kind[i] === KIND.person || ob.kind[i] === KIND.bike) { const d = inBox(ob.x[i] - mine.x, ob.z[i] - mine.z, mine.h, mine.hl, mine.hw); if (d < 0.05 && Math.abs(mine.v) > 0.2) { const f = -(ob.x[i] - mine.x) * Math.sin(mine.h) - (ob.z[i] - mine.z) * Math.cos(mine.h); if (f * Math.sign(mine.v) > mine.hl - 0.6) faults.person.push(`${where()} at ${mine.v.toFixed(1)} m/s`); } }
}
const run = (s, keys = [], until = null) => { keys.forEach(w.press); let n = 0; for (; n < s * HZ; n++) { frame(); touched(); if (until?.()) break; } keys.forEach(w.release); return n / HZ; };
const E = () => { w.press('KeyE'); w.release('KeyE'); }, off = () => { w.press('KeyF'); w.release('KeyF'); }; // F gets in and out, E is the horn
const free = (x, z) => { const y = player.position.y, f = footing(x, y, z); return col.isFree(x, z, 0.34, f, f + 1.8); };

function beside(i) {
  const s = Math.sin(park.h[i]), c = Math.cos(park.h[i]);
  for (const sd of [-1, 1]) for (const u of [0.3, -1, 1.2]) { const x = park.x[i] - s * u + c * sd * (park.hw[i] + 0.55), z = park.z[i] - c * u - s * sd * (park.hw[i] + 0.55); if (col.isFree(x, z, 0.35) && !park.x.some((q, j) => j !== i && inBox(x - q, z - park.z[j], park.h[j], park.hl[j], park.hw[j]) < 0.35)) { player.teleport(x, z, park.h[i]); return true; } }
  return false;
}
const nearestCar = (x, z, skip = 0) => [...Array(park.n).keys()].filter((i) => park.type[i] < 4 && !traffic.driven.fixed(i)).sort((a, b) => Math.hypot(park.x[a] - x, park.z[a] - z) - Math.hypot(park.x[b] - x, park.z[b] - z))[skip];
function take(x, z) { for (let q = 0; q < 30; q++) { const i = nearestCar(x, z, q); if (!beside(i)) continue; run(0.3); off(); frame(); if (car.on) { run(9, [], () => !car.stage); return car.k; } } return -1; }
/** Out of the bay, as anybody does it: forward to the lane, back the other way, until he is free. */
function leaveBay() {
  const x0 = mine.x, z0 = mine.z, L = net.nearestLane(x0, z0); if (!L) return false; net.sampleLane(L.lane, L.s, at); const right = (at.x - x0) * Math.cos(mine.h) - (at.z - z0) * Math.sin(mine.h) > 0, [a, b] = right ? ['KeyD', 'KeyA'] : ['KeyA', 'KeyD'];
  for (let n = 0; n < 14; n++) { let still = 0; run(3, n % 2 ? ['KeyS', b] : ['KeyW', a], () => (still = Math.abs(mine.v) < 0.05 ? still + 1 : 0) > 8 || Math.hypot(mine.x - x0, mine.z - z0) > 6.5); if (Math.hypot(mine.x - x0, mine.z - z0) > 6.5) return true; }
  return false;
}
/** Put into a lane, as after holding E: for the runs that start somewhere else. */
function putInLane(x, z, min = 0) { const L = net.nearestLane(x, z, {}, (l) => l.length > min && !(l.layer < 0)); if (!L) return -1; net.sampleLane(L.lane, L.s, at); mine.x = at.x; mine.z = at.z; mine.h = at.heading; mine.v = 0; mine.y = w.groundY(at.x, at.z); player.position.set(at.x, mine.y, at.z); return L.lane; }

const pedals = [0, 0, 0, 0]; // pictures with W and with S, and how many of them the car said so (src/sound.js hears it)
/** Drives along lanes with W, S, A, D for `s` seconds; turn: which way at a crossing. Waits for what is before it, as one does. */
function drive(s, lane, turn = 0, quick = false) {
  let l = lane, back = 0, tries = 0, stuck = 0, turns = 0, ss = 0; const keys = { KeyW: 0, KeyS: 0, KeyA: 0, KeyD: 0, ShiftLeft: 0 }, set = (k, on) => { if (!!keys[k] !== !!on) { keys[k] = on; (on ? w.press : w.release)(k); } };
  const m0 = metres;
  for (let n = 0; n < s * HZ; n++) {
    const L = net.lanes[l]; let best = 1e9; for (let q = Math.max(0, ss - 3); q <= Math.min(L.length, ss + 12); q += 0.5) { net.sampleLane(l, q, at); const d = Math.hypot(at.x - mine.x, at.z - mine.z); if (d < best) { best = d; ss = q; } }
    const next = net.lanes[l].next, pick = (o) => (o.length ? o[(turn + turns) % o.length] : -1); let nl = pick(next.map((q) => q.lane ?? q));
    if (ss > L.length - 0.6 && nl >= 0) { l = nl; ss = 0; turns++; continue; }
    net.sampleLane(l, ss, at); const eh = wrap(at.heading - mine.h), ahead = 4 + Math.max(0, mine.v) * 0.7; if (ss + ahead <= L.length || nl < 0) net.sampleLane(l, Math.min(L.length, ss + ahead), at); else net.sampleLane(nl, Math.min(net.lanes[nl].length, ss + ahead - L.length), at);
    const e = wrap(Math.atan2(-(at.x - mine.x), -(at.z - mine.z)) - mine.h), want = Math.abs(e) > 0.5 ? 3 : Math.abs(e) > 0.22 ? 5.5 : quick ? 20 : 9;
    let clear = 99; for (let i = 0; i < ob.count; i++) if (ob.kind[i] >= KIND.car && ob.open[i] !== 2 && Math.abs(ob.y[i] - mine.y) < 2.5) { const dx = ob.x[i] - mine.x, dz = ob.z[i] - mine.z, f = -dx * Math.sin(mine.h) - dz * Math.cos(mine.h), r = dx * Math.cos(mine.h) - dz * Math.sin(mine.h); if (f > 0 && Math.abs(r + e * f * 0.5) < mine.hw + ob.hw[i] * 0.9) clear = Math.min(clear, f - mine.hl - ob.hl[i]); }
    const go = clear < 1.5 ? 0 : Math.min(want, Math.sqrt(10 * (clear - 1.2))); stuck = Math.abs(mine.v) < 0.2 ? stuck + 1 : 0; const backing = back > 0; if (backing) back--; else if (stuck > 2 * HZ && (clear > 1.5 || clear < 0.4)) { back = 2.2 * HZ; stuck = 0; tries++; }
    set('KeyA', backing ? eh < -0.05 : e > 0.04 + Math.abs(car.steer) * 0.02 && car.steer < e * 1.4); set('KeyD', backing ? eh > 0.05 : e < -0.04 - Math.abs(car.steer) * 0.02 && car.steer > e * 1.4); set('KeyW', !backing && mine.v < go - 0.2); set('KeyS', backing || mine.v > go + 0.8); set('ShiftLeft', quick);
    if (process.argv.includes('--way') && n % (2 * HZ) === 0) console.log(n / HZ, where(), 'h', mine.h.toFixed(2), 'v', mine.v.toFixed(1), 'lane', l, ss.toFixed(1), 'of', L.length.toFixed(0), 'e', e.toFixed(2), 'clear', clear.toFixed(1), backing ? 'back' : '', drv.stoppedBy, 'before', drv.before(1).toFixed(1));
    const vWas = mine.v; frame(); touched(); if (keys.KeyW && vWas > 0.2) { pedals[0]++; if (car.gas === 1 && !car.brake) pedals[1]++; } if (keys.KeyS && vWas > 0.5) { pedals[2]++; if (car.brake === 1 && !car.gas) pedals[3]++; } if (stuck > 35 * HZ || tries > 6) break;
  }
  for (const k of Object.keys(keys)) set(k, 0); return { metres: metres - m0, tries, turns };
}

// ---- 1, 2: five cars, and off --------------------------------------------------------------------------------------------------
const PLACES = [['the student union', 0, -20], ['the west campus', -640, -70], ['Bay State Road', 480, -90], ['Kenmore', 860, 40], ["Packard's Corner", -1290, -230]];
{ // the key: E beside a car does nothing, F gets in, F held on the way in is no call for help, F gets out
  let k = -1; for (let q = 0; q < 30 && k < 0; q++) { const i = nearestCar(-640, -70, q); if (beside(i)) { run(0.3); if (!player.byBike) k = i; } }
  E(); run(0.3); const byE = car.on; w.press('KeyF'); run(8, [], () => !car.stage && car.on); const x = mine.x, z = mine.z; run(1.5); w.release('KeyF'); run(0.2); const stays = car.on && Math.hypot(mine.x - x, mine.z - z) < 0.3; off(); run(4); check(k >= 0 && !byE && stays && !car.on, 'F gets in and out, E does not, and who keeps F down stays where he is', `${k} ${byE} ${stays} ${car.on}`); if (car.on) car.leave(); }
let boxed = 0; const laneHere = () => (net.nearestLane(mine.x, mine.z, {}, (l) => Math.abs(wrap((net.sampleLane(l.id, l.length / 2, at), at.heading) - mine.h)) < 1.2) ?? net.nearestLane(mine.x, mine.z)).lane; const hold = () => { w.press('KeyF'); run(1.5); w.release('KeyF'); run(0.1); };
run(3);
for (const [name, x, z] of PLACES) {
  console.log(name); const k = take(x, z); if (!check(k >= 0 && player.rideState === 5, 'F takes a parked car', k >= 0 ? `no. ${k} at ${where()}` : '')) continue;
  { const l = []; listen((what, _x, _z, n) => { if (what === 'horn') l.push(n); }); w.press('KeyE'); run(0.5); const on = car.horn && l.join() === '1'; w.release('KeyE'); run(0.1); check(on && !car.horn && l.join() === '1,0', 'E is the horn, as long as it is held', l.join()); listen(null); }
  if (!leaveBay()) { boxed++; hold(); check(car.on && drv.depth(mine.x, mine.z, mine.h) <= 0, 'boxed in: F held puts it onto the street', drv.stoppedBy); } else check(true, 'it leaves its bay'); 
  let r = drive(30, laneHere(), k % 3), again = ''; if (r.metres < 60) { boxed++; hold(); again = ', after F held'; r = drive(30, laneHere(), k % 3); } check(r.metres > 60, 'and drives round the blocks', `${r.metres.toFixed(0)} m, ${r.turns} lanes${again}, stopped at last by ${drv.stoppedBy || 'nothing'}`);
  run(3, ['KeyS'], () => mine.v <= 0); off(); run(7, [], () => !car.on); let out = !car.on; // (F again while he climbs out would be: in again)
  if (!out) { hold(); off(); run(7, [], () => !car.on); out = !car.on; }
  const px = player.position.x, pz = player.position.z, d = inBox(px - park.x[k], pz - park.z[k], park.h[k], park.hl[k], park.hw[k]);
  if (out) { let n = 0; listen((what) => { if (what === 'horn') n++; }); E(); run(0.3); check(!n && !car.horn && !car.on, 'on foot E honks at nobody'); listen(null); if (player.rideState) player.leaveBike(); }
  check(out && free(px, pz) && d > 0.3 && d < 1.6 && ob.blocked(px, pz, 0.3, KIND.player, player.position.y) < 0, 'F gets out beside it on free ground', `${d.toFixed(2)} m from the car`);
  frame(); frame(); let solid = false; for (let i = 0; i < ob.count; i++) if (ob.kind[i] === KIND.car && Math.hypot(ob.x[i] - park.x[k], ob.z[i] - park.z[k]) < 0.1) solid = true; check(solid && traffic.driven.own.n > 0, 'the car stays, solid, and the traffic knows it');
}

check(pedals[0] > 500 && pedals[2] > 10 && pedals[1] > pedals[0] * 0.8 && pedals[3] > pedals[2] * 0.95, 'the car says what the pedals do', pedals.join(' '));
// Measured on 30 December 2026 from eight moments of the traffic, before and after a change of it: 34 of 80 drives, one to three of the five each time.
check(boxed <= 3, 'the hold on F is not needed most of the time', `${boxed} of ${PLACES.length}`);

// ---- 3: against things ------------------------------------------------------------------------------------------------------------
console.log('against what is built');
take(0, -20); LIVE = false; ob.swap(); ob.swap();
/** Fast over a kerb and off a tree it may come to stand across, a wall close behind: to and fro with the wheel turned, as anybody does it, first to one side, then to the other. */
const rocks = () => { const x = mine.x, z = mine.z; for (const [a, b] of [['KeyA', 'KeyD'], ['KeyD', 'KeyA']]) for (let n = 0; n < 8; n++) { run(0.9, ['KeyS', a]); run(0.9, ['KeyW', b]); if (Math.hypot(mine.x - x, mine.z - z) > 2) return true; } return false; };
let runs = 0, stops = {}, trapped = [], wedged = 0; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let q = 0; q < 60; q++) { // from a lane, at any angle, with or without the wheel turned, until something stops it
  const x = -1300 + rnd() * 2400, z = -260 + rnd() * 330; if (putInLane(x, z, 12) < 0) continue; if (drv.depth(mine.x, mine.z, mine.h) > 0 || col.border.distance(mine.x, mine.z) < 6) continue; runs++;
  mine.h += (rnd() - 0.5) * 2.4; if (drv.depth(mine.x, mine.z, mine.h) > 0) continue; let still = 0; if (q > 19) mine.v = 12 + rnd() * 19; // (two in three of them fast)
  run(7, ['KeyW', ...(rnd() < 0.4 ? [rnd() < 0.5 ? 'KeyA' : 'KeyD'] : []), ...(rnd() < 0.5 ? ['ShiftLeft'] : [])], () => (still = Math.abs(mine.v) < 0.05 ? still + 1 : 0) > 10);
  const by = drv.stoppedBy; stops[by] = (stops[by] ?? 0) + 1; const bx = mine.x, bz = mine.z; run(1.6, ['KeyS']); if (Math.hypot(mine.x - bx, mine.z - bz) < 0.4 && still > 10 && ++wedged && !rocks()) trapped.push(`${bx.toFixed(1)}, ${bz.toFixed(1)}: ${by}`);
}
check(runs > 30, `${runs} runs from the lanes at things`, Object.entries(stops).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k, n]) => `${k} ${n}`).join(', ')); check(trapped.length < 1 && wedged < 3, 'reverse gets it away again', `${trapped.slice(0, 4).join('; ')}${trapped.length ? ', ' : ''}${wedged} times only to and fro with the wheel turned`);
{ // shallow along a wall: it slides on
  let best = null; for (let q = 0; q < 200 && !best; q++) { putInLane(-900 + rnd() * 1800, -60 + rnd() * 80, 12); const h = mine.h; for (const t of [0.22, -0.22]) { mine.h = h + t; let still = 0; const x0 = mine.x, z0 = mine.z; mine.v = 5; steps: for (let n = 0; n < 60; n++) { w.press('KeyW'); frame(); if (mine.v < 0.05) { if (++still > 5) break steps; } else still = 0; } w.release('KeyW'); if (/wall/.test(drv.stoppedBy) && mine.v > 2 && Math.hypot(mine.x - x0, mine.z - z0) > 8) best = where(); if (best) break; mine.x = x0; mine.z = z0; } }
  check(!!best, 'along a wall at a shallow angle it slides on', best ?? '');
}
{ const b = col.border, hits = []; let least = 99; // the border and the river
  for (const [name, x, z, h] of [['Beacon Street east', 1150, 60, -Math.PI / 2], ['the west end', -1380, -250, Math.PI / 2], ['Brookline Avenue', 820, 170, Math.PI], ['the bridge', -270, -240, 0], ['the parkway', 200, -190, 0], ['the parkway, west', -560, -260, 0]]) {
    if (putInLane(x, z, 8) < 0) continue; mine.h = h; if (drv.depth(mine.x, mine.z, mine.h) > 0) continue; let still = 0; if (/way/.test(name)) mine.v = 20; run(14, ['KeyW', 'ShiftLeft'], () => { least = Math.min(least, b.distance(mine.x, mine.z)); return (still = Math.abs(mine.v) < 0.05 ? still + 1 : 0) > 20; }); hits.push(`${name}: ${drv.stoppedBy || 'glide'}`); const px = mine.x, pz = mine.z; run(1.5, ['KeyS']); if (Math.hypot(mine.x - px, mine.z - pz) < 0.3 && still > 20) hits.push('NO WAY BACK'); }
  check(least > 0.5 && !hits.includes('NO WAY BACK'), 'the border and the river hold it', `${least.toFixed(1)} m from the border at least; ${hits.join('; ')}`);
}
{ // how fast on a long straight, and how far to stand: the real thing, on the avenue
  let best = 0, way = 0, to20 = 0, stop = 0, turns = 0; for (const [x, z] of [[-1100, -200], [-640, -70], [-200, -40], [420, -20], [900, 30], [200, -190], [-560, -260], [1100, 60]]) for (const back of [0, Math.PI]) {
    if (putInLane(x, z, 60) < 0) continue; mine.h += back; if (drv.depth(mine.x, mine.z, mine.h) > 0) continue; let t = 0, t20 = 0, was = 0; const x0 = mine.x, z0 = mine.z;
    w.press('KeyW'); w.press('ShiftLeft'); for (let n = 0; n < 20 * HZ; n++) { const L = net.nearestLane(mine.x, mine.z, {}, (l) => Math.abs(wrap((net.sampleLane(l.id, Math.min(l.length, 5), at), at.heading) - mine.h)) < 0.5); if (!L || L.dist > 6) break; net.sampleLane(L.lane, Math.min(net.lanes[L.lane].length, L.s + 6 + mine.v * 0.8), at); const e = wrap(Math.atan2(-(at.x - mine.x), -(at.z - mine.z)) - mine.h); (e > 0.02 ? w.press : w.release)('KeyA'); (e < -0.02 ? w.press : w.release)('KeyD'); frame(); t += 1 / HZ; if (!t20 && mine.v >= 20) t20 = t; if (mine.v < was - 1.5) break; was = mine.v; if (mine.v > best) { best = mine.v; way = Math.hypot(mine.x - x0, mine.z - z0); to20 = t20; } }
    w.releaseAll(); turns++; mine.v = 0; frame(); }
  if (putInLane(-640, -70, 60) >= 0) { mine.v = 20; const x0 = mine.x, z0 = mine.z; run(6, ['KeyS'], () => mine.v <= 0.05); stop = Math.hypot(mine.x - x0, mine.z - z0); mine.v = 0; }
  check(best > 20 && stop > 14 && stop < 32, 'with the foot to the floor on a straight', `${(best * MPH).toFixed(0)} mph after ${way.toFixed(0)} m (${turns} tries), 20 m/s after ${to20.toFixed(1)} s; stands ${stop.toFixed(0)} m after it`);
}
LIVE = true;

// ---- 4: people, and a jam ---------------------------------------------------------------------------------------------------------
console.log('people and traffic');
{ watch = false; const L = putInLane(-640, -70, 60); run(1); let far = 1e9, stood = 0, tries = 0, how = ''; const hit = [];
  for (const [r, vx] of [[0, 0], [0.6, 0], [-4, 1.3], [5, -1.4], [0, 1]]) { // somebody of ours in the way, whom nothing moves aside
    for (const speed of [6, 11, 13.9, 20, 31]) {
      LIVE = false; net.sampleLane(L, 6, at); mine.x = at.x; mine.z = at.z; mine.h = at.heading; mine.v = speed; const s = Math.sin(mine.h), c = Math.cos(mine.h), d0 = speed > 14 ? 75 : 26; let px = mine.x - s * d0 + c * r, pz = mine.z - c * d0 - s * r, near = 99; tries++; const body = car.body;
      w.press('KeyW'); if (speed > 12) w.press('ShiftLeft');
      for (let n = 0; n < (speed > 14 ? 7 : 4) * HZ; n++) { car.body = (o) => { body(o); const go = Math.abs(vx) > 0 && Math.abs((px - mine.x) * c - (pz - mine.z) * s) < 6 && -(px - mine.x) * s - (pz - mine.z) * c > mine.hl - 0.6 ? 1 : 0; /* (who has it beside him does not walk into its side) */ px += (c * vx * go) / HZ; pz -= (s * vx * go) / HZ; o.addCircle(px, pz, 0.28, c * vx * go, -s * vx * go, KIND.person, mine.y); }; frame(); const q = inBox(px - mine.x, pz - mine.z, mine.h, mine.hl, mine.hw); if (q < 0.28 && near >= 0.28) how = `${((-(px - mine.x) * s - (pz - mine.z) * c) - mine.hl).toFixed(1)} m before its bumper, at ${mine.v.toFixed(1)} m/s`; near = Math.min(near, q); }
      car.body = body; w.releaseAll(); far = Math.min(far, near); if (near < 0.28) { stood++; hit.push(`${r} ${vx} at ${speed}: ${near.toFixed(2)}, ${how}`); } mine.v = 0;
    } }
  LIVE = true; watch = true; check(stood === 0, `${tries} times somebody stands or walks before it: never touched`, `${far.toFixed(2)} m from the box at least${hit.length ? `; ${hit.join(', ')}` : ''}`);
}
{ // standing across a lane, then off
  const L = putInLane(-560, -30, 80); mine.h += 0.5; for (let i = 0; i < 3; i++) frame(); watch = false; run(1); watch = true; let waits = 0; run(45, [], () => { waits = 0; for (let q = 0, i; i = sim.act[q], q < sim.count; q++) if (sim.speed[i] < 0.3 && Math.hypot(sim.x[i] - mine.x, sim.z[i] - mine.z) < 60) waits++; return false; });
  off(); run(2); check(!car.on, 'he gets out of a car that stands across a lane', `${waits} cars stand near it after 45 s, lane ${L}`); const k = mine.k, x = park.x[k], z = park.z[k];
  seen = () => false; player.teleport(420, -20, 0); run(12); check(Math.hypot(park.x[k] - x, park.z[k] - z) > 3, 'far away and out of sight it goes back to where it was parked');
  seen = () => true; player.teleport(x + 6, z + 3, 0); run(40); let stand = 0, go = 0; for (let q = 0, i; i = sim.act[q], q < sim.count; q++) if (Math.hypot(sim.x[i] - x, sim.z[i] - z) < 80) { if (sim.speed[i] > 1) go++; else stand++; } check(go > 0, 'and the traffic there runs again', `${go} drive, ${stand} stand`);
}

// ---- a tram does not stop for a car on its rails: it goes ahead of it and off to the side, never through it --------------------
{
  console.log('on the rails'); if (!car.on) take(0, -20); LIVE = false; watch = false; const L = w.layout, q = {}, HL = 6.5, HW = 1.32; let n = 0, through = [], worst = 0;
  for (let s = 187; s < L.length - 60; s += 131) for (const dir of [1, -1]) for (const turn of [0, 1.1]) {
    L.at(s, q); const x = q.x + q.ox * dir, z = q.z + q.oz * dir; if (col.border.distance(x, z) < 4 || Math.abs(w.groundY(x, z) - w.surface.surfaceY(x, z)) > 0.4) continue;
    mine.x = x; mine.z = z; mine.h = Math.atan2(-q.tx, -q.tz) + turn; mine.v = 0; mine.y = w.groundY(x, z); if (drv.depth(x, z, mine.h) > 0.05) continue; n++; let at_ = s - dir * 22, inside = 0;
    extra = (dt) => { // a train of one piece at 9 m/s
      at_ += dir * 9 * dt; L.at(at_, q); const bx = q.x + q.ox * dir, bz = q.z + q.oz * dir, h = Math.atan2(-q.tx * dir, -q.tz * dir), dx = mine.x - bx, dz = mine.z - bz;
      const f = Math.abs(dx * Math.sin(h) + dz * Math.cos(h)), r = Math.abs(dx * Math.cos(h) - dz * Math.sin(h)); if (f < HL && r < HW) { inside += dt; worst = Math.max(worst, HW - r); }
      ob.addBox(bx, bz, h, HL, HW, -Math.sin(h) * 9, -Math.cos(h) * 9, KIND.train, w.groundY(bx, bz));
    };
    run(7); extra = null; if (inside > 0.3) through.push(`${s} ${dir > 0 ? 'out' : 'in'} ${inside.toFixed(1)} s`);
  }
  check(n > 20 && !through.length, 'a tram pushes the car off its rails', through.length ? through.slice(0, 6).join(', ') : `${n} places, ${worst.toFixed(2)} m in it at most`); hold(); off(); run(1); watch = LIVE = true;
}
{ // ... but the lane right behind a platform is a street: there he gets out
  if (!car.on) take(0, -20); LIVE = false; watch = false; const L = w.layout, q = {}, shut = []; let n = 0;
  for (const st of L.stops) for (const dir of [1, -1]) {
    L.at((st.s0 + st.s1) / 2, q); if (q.y < -0.5) continue; const near = net.nearestLane(q.x + q.ox * dir * 2.2, q.z + q.oz * dir * 2.2, {}, (l) => l.kind === 'lane' && !l.layer); if (!near || near.dist > 12) continue;
    if (!car.on) { run(0.5); off(); run(20, [], () => car.on && !car.stage); } const { lane, s: at_ } = near; net.sampleLane(lane, at_, at); mine.x = at.x; mine.z = at.z; mine.h = at.heading; mine.v = 0; mine.y = w.groundY(at.x, at.z); if (drv.depth(at.x, at.z, mine.h) > 0.05) continue; n++; run(0.3); off(); run(8, [], () => !car.on); if (car.on) shut.push(`${at.x.toFixed(0)}, ${at.z.toFixed(0)} "${car.hint}"`);
  }
  check(n >= 8 && !shut.length, 'beside a platform he gets out', shut.slice(0, 6).join('; ') || `${n} places`); watch = LIVE = true; run(1);
}

// ---- 5: the hold on E, memory --------------------------------------------------------------------------------------------------------
console.log('and');
{ take(-640, -70); player.canFly = true; player.takeOff(); frame(); const up = player.flying; off(); run(2.5); check(!up && !player.flying && !car.on, 'the flying word at the wheel lifts nobody off, nor afterwards'); player.canFly = false; }
{ take(-640, -70); const x = mine.x, z = mine.z; w.press('KeyF'); run(1.5); w.release('KeyF'); frame(); const L = net.nearestLane(mine.x, mine.z); check(car.on && Math.hypot(mine.x - x, mine.z - z) > 1.5 && L.dist < 0.5 && drv.depth(mine.x, mine.z, mine.h) <= 0, 'F held: it stands in a lane, free');
  player.teleport(0, -20, 0); frame(); check(!car.on && player.visual.position.length() < 0.5, 'put somewhere else, he sits in no car'); }
{ // somebody who goes along with him (src/errands/) gets in and out again
  const store = new Map(), er = createErrands(ctx, { people, storage: { getItem: (q) => store.get(q) ?? null, setItem: (q, v) => store.set(q, v), removeItem: (q) => store.delete(q) } }); extra = (dt) => er.update(dt, ctx);
  LIVE = false; er.take('first-day'); const F = er.followers.person; player.teleport(F.x + 1.2, F.z, 0); run(1.5); LIVE = true; take(F.x, F.z); off(); run(1.5); F.start(player.position.x, player.position.y, player.position.z, 0); run(0.5); off(); frame(); const rode = car.on && !er.along; let shown = 0; w.press('KeyF'); run(1.4); w.release('KeyF'); drive(12, laneHere()); if (er.along) shown++; run(1, ['KeyS'], () => mine.v <= 0); off(); run(2.5); if (car.on) { hold(); off(); run(2.5); } extra = null;
  check(rode && !car.on && F.dist < 5 && shown === 0, 'who goes along on an errand rides along and is beside him afterwards', `${F.dist.toFixed(1)} m`); er.drop(); }
if (globalThis.gc) { take(0, -20); LIVE = false; ob.swap(); ob.swap(); w.press('KeyW'); w.press('KeyA'); for (let i = 0; i < 3000; i++) { player.update(1 / HZ); if (i % 100 === 50) mine.v = 5; } const s = new Session(); s.connect(); const post = (m, p) => { let r; s.post(m, p, (e, v) => { r = v; }); return r; }; globalThis.gc(); post('HeapProfiler.startSampling', { samplingInterval: 512, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  for (let i = 0; i < 1500; i++) { player.update(1 / HZ); if (i % 100 === 50) mine.v = 5; } const { profile } = post('HeapProfiler.stopSampling'); let bytes = 0; const who = {}; (function add(n) { if (n.selfSize) who[`${n.callFrame.functionName} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber + 1}`] = (who[`${n.callFrame.functionName} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber + 1}`] ?? 0) + n.selfSize; if (/driving\.js|boxDepth/.test(n.callFrame.url + n.callFrame.functionName)) bytes += n.selfSize; n.children.forEach(add); })(profile.head); w.releaseAll(); if (process.argv.includes('--memory')) console.log(Object.entries(who).sort((a, b) => b[1] - a[1]).slice(0, 14)); check(bytes / 1500 < 4500, 'next to no memory from picture to picture', `${(bytes / 1500).toFixed(0)} bytes, numbers that V8 puts on the heap`); }

for (const [k, what] of [['wall', 'never in anything that is built'], ['person', 'nobody touched'], ['vehicle', 'no vehicle drives through it'], ['fall', 'no fall']]) check(!faults[k].length, what, faults[k].length ? `${faults[k].length}: ${[...new Set(faults[k])].slice(0, 5).join('; ')}` : '');
check(fastest <= Math.max(...Object.values(CAR_PACE).map((K) => K.top)) + 0.01, `top speed ${(fastest * 3.6).toFixed(0)} km/h`); console.log(`  ${(metres / 1000).toFixed(1)} km in ${pictures} pictures, ${(driveMs / pictures).toFixed(3)} ms each for the player; ${((performance.now() - began) / 1000).toFixed(0)} s`);
console.log(bad ? `driving: ${bad} FAILED` : 'driving: all good'); process.exit(bad ? 1 : 0);

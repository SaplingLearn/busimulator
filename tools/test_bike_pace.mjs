// How the player's bike rides (src/bike-pace.js, rideBike() in src/player.js): the numbers of every kind against what is known of
// real bikes (refs/survey/bike-pace.md), then rides on a made-up square with the game's own player and keys. Plain node, a few seconds:
//
//   node --expose-gc tools/test_bike_pace.mjs            (--table: the table of docs/reports/area-bike-ride.md)
import * as THREE from 'three';
import { BIKE_PACES, LEGAL_LIMIT, PACE, SHARE_LIMIT, createRide, feelGrade, paceOf, turnLimit } from '../src/bike-pace.js';
import { BIKE_KIND, BIKE_KINDS, NOT_RIDEABLE } from '../src/bicycle-models.js';
import { buildCollision } from '../src/collision.js';
import { BIKE_SPEED, BIKE_SPRINT, createPlayer } from '../src/player.js';

let failures = 0;
const check = (ok, label, detail = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? '  (' + detail + ')' : ''}`); if (!ok) failures++; };
const f1 = (v) => (Number.isFinite(v) ? v.toFixed(1) : '-'), DT = 1 / 60;

/** Straight on over level ground: seconds to each speed, the speed at the end, the cadence once it rolls. */
function away(K, hard, { dt = DT, seconds = 40, grade = 0 } = {}) {
  const r = createRide(), at = {}; r.on(K); let low = 999, high = 0, gain = 0, best = 0, brisk = true, way = 0;
  for (let i = 1; i <= seconds / dt; i++) {
    const was = r.v; r.step(dt, true, hard, 0, Infinity, grade); way += r.v * dt;
    for (const v of [3, 5, 7]) if (!at[v] && r.v >= v) at[v] = i * dt;
    if (r.v > 4) { low = Math.min(low, r.cadence); high = Math.max(high, r.cadence); }
    gain = (r.v - was) / dt; best = Math.max(best, gain); if (was > 5 && gain > 0.7 * best) brisk = false;
  }
  return { at, v: r.v, low, high, best, brisk, tired: r.tired, way };
}
function stop(K, v, brake) { const r = createRide(); r.on(K); r.v = v; let way = 0, t = 0; while (r.v > 0 && t < 120) { r.step(DT, false, false, brake, Infinity, 0); way += r.v * DT; t += DT; } return { way, t }; }

const kinds = Object.values(BIKE_PACES), ride = kinds.filter((K) => !NOT_RIDEABLE.has(BIKE_KIND[K.name]));
if (process.argv.includes('--table')) {
  console.log('| kind | cruising m/s | hard m/s (after 40 s) | s to 3 / 5 / 7, easy | s to 3 / 5 / 7, hard | stopping from cruising m | rolling out m |\n|---|---|---|---|---|---|---|');
  for (const K of ride) { const e = away(K, false), h = away(K, true); console.log(`| ${K.name}${K.electric ? ' (e-bike)' : ''} | ${f1(K.cruise)} | ${f1(K.sprint)} (${f1(h.v)}) | ${[3, 5, 7].map((v) => f1(e.at[v])).join(' / ')} | ${[3, 5, 7].map((v) => f1(h.at[v])).join(' / ')} | ${f1(stop(K, K.cruise, PACE.brake).way)} | ${stop(K, K.cruise, 0).way.toFixed(0)} |`); }
  process.exit(0);
}

console.log('1. the kinds');
{
  const K = BIKE_PACES, each = (list, ok) => list.filter((k) => !ok(k)).map((k) => k.name).join(', ');
  check(BIKE_KINDS.every((n) => K[n]), 'every kind of bike has its numbers', BIKE_KINDS.filter((n) => !K[n]).join(', '));
  check(paceOf('shareElectric').electric && paceOf('someElectric') === K.electric && paceOf(undefined) === K.city, 'one that nobody knows yet rides like an e-bike or a city bike, by its name');
  const legs = ride.filter((k) => !k.electric), motors = ride.filter((k) => k.electric);
  let bad = each(legs, (k) => k.cruise > 4.8 && k.cruise < 7.5 && k.sprint > k.cruise + 2 && k.sprint < 10.3); check(!bad, 'by leg: 17 to 27 km/h at ease, up to 37 with Shift', bad);
  check(Math.min(K.road.cruise, K.fixed.cruise) > K.hybrid.cruise && K.hybrid.cruise > K.city.cruise && Math.max(K.mountain.cruise, K.cruiser.cruise, K.share.cruise) < K.city.cruise, 'road and fixed quicker than the city bike, mountain, cruiser and shared slower');
  check(Math.min(...motors.map((k) => k.cruise)) > Math.max(...legs.map((k) => k.cruise)), 'every e-bike cruises faster than every other bike', motors.map((k) => `${k.name} ${f1(k.cruise)}`).join(', '));
  check(K.delivery.cruise < K.electric.cruise && K.delivery.cruise > K.city.cruise + 1, 'the loaded delivery bike is the slower one of the e-bikes of the street');
  bad = each(motors, (k) => k.sprint <= k.motor.limit && k.motor.limit <= LEGAL_LIMIT); check(!bad && K.shareElectric.motor.limit === SHARE_LIMIT, 'no motor carries anybody over its limit', bad || `20 mph ${LEGAL_LIMIT.toFixed(2)}, shared 18 mph ${SHARE_LIMIT.toFixed(2)} m/s`);
  const e = new Map(ride.map((k) => [k, [away(k, false), away(k, true)]]));
  bad = each(ride, (k) => e.get(k).every((q) => q.brisk && q.best > 1.5 && q.best < 3.6)); check(!bad, 'it starts briskly and gains less and less', bad);
  bad = each(legs, (k) => e.get(k)[0].at[3] < 2.5 && e.get(k)[1].at[5] > 2.2 && e.get(k)[1].at[5] < 3.8); check(!bad, 'by leg: 3 m/s within 2.5 s at ease, 5 m/s in 2.2 to 3.8 s with Shift', bad);
  bad = each(motors, (k) => e.get(k)[0].at[5] < e.get(K.city)[0].at[5] * 0.75 && e.get(k)[1].at[7] < e.get(K.city)[1].at[7] * 0.7); check(!bad, 'e-bikes are up to speed much sooner', bad || motors.map((k) => `${k.name} 5 m/s in ${f1(e.get(k)[0].at[5])} s`).join(', '));
  bad = each(ride, (k) => e.get(k)[0].v > k.cruise * 0.985 && e.get(k)[0].v <= k.cruise + 0.01); check(!bad, 'and near the cruising speed within 40 s', bad);
  bad = each(ride, (k) => k.gears.length < 2 || e.get(k).every((q) => q.low > 50 && q.high < 101)); check(!bad, 'with gears the cadence stays between 50 and 100', bad);
  bad = each(ride, (k) => { const c = away(k, false, { seconds: 60 }).v / k.gears.at(-1) * 60; return k.gears.length > 1 || (c > 50 && c < 100); }); check(!bad, 'with one gear at least at the cruising speed', bad);
  bad = each(legs, (k) => { const v = e.get(k)[1].v; return v > k.sprint * 0.87 && v < k.sprint * 0.985 && v > k.cruise + 1.5; }); check(!bad, 'riding hard tires a little over half a minute', bad || `city ${f1(K.city.sprint)} -> ${f1(e.get(K.city)[1].v)} m/s`);
  bad = each(ride, (k) => { const s = stop(k, k.cruise, PACE.brake); return s.way < 7.5 && s.t < 2; }); check(!bad, 'it stops within 7.5 m from cruising speed', bad);
  bad = each(ride, (k) => { const s = stop(k, k.cruise, 0); return s.t > 4.5 && s.t < 8.5; }); check(!bad, 'let go it rolls out in 4.5 to 8.5 s', bad);
  { const r = createRide(); r.on(K.city); r.v = 6; for (let i = 0; i < 60; i++) r.step(DT, false, false, 0, Infinity, 0); check(r.v > 5.5, 'and hardly slower after the first second', `6.0 -> ${r.v.toFixed(2)}`); }
  bad = each(ride, (k) => { const u = away(k, false, { grade: 0.08 }).v, s = away(k, false, { grade: 0.15 }).v, d = away(k, false, { grade: -0.05 }).v; return u < k.cruise - 0.8 && u > 3 && s > 2 && d > k.cruise + 0.4 && d <= k.sprint + 0.1; }); check(!bad, 'slower uphill, but over the steepest path; faster downhill', bad);
  check(away(K.road, true, { grade: -0.2 }).v <= PACE.top + 0.1, 'never faster than PACE.top, however steep');
  { const a = away(K.city, true, { dt: 1 / 30, seconds: 10 }), b = away(K.city, true, { dt: 1 / 144, seconds: 10 }); check(Math.abs(a.way - b.way) < 0.6 && Math.abs(a.v - b.v) < 0.05, 'the same ride at 30 and at 144 pictures a second', `${f1(a.way)} and ${f1(b.way)} m in 10 s`); }
  check(turnLimit(K.city, 0.2) === Infinity && turnLimit(K.city, Math.PI / 2) < 5 && turnLimit(K.city, 3) < 3.6, 'a bend costs nothing, a corner and turning back do');
  { let g = 0, top = 0; for (let i = 0; i < 60; i++) { g = feelGrade(g, i < 4 ? 0.0375 : 0, 0.1); top = Math.max(top, g); } let s = 0; for (let i = 0; i < 100; i++) s = feelGrade(s, 0.008, 0.1); check(top < 0.05 && Math.abs(s - 0.08) < 0.01, 'a kerb is not a slope, a slope is', `kerb ${(top * 100).toFixed(1)} %, slope of 8 % after 10 m ${(s * 100).toFixed(1)} %`); }
}

console.log('2. in the saddle');
const on = {}, target = () => ({ addEventListener: (type, fn) => { on[type] = fn; }, removeEventListener() {} });
const hint = { hidden: true, firstElementChild: { textContent: '' } };
const doc = { ...target(), defaultView: target(), pointerLockElement: null, hidden: false, getElementById: (id) => (id === 'hint' ? hint : null) }, canvas = { ...target(), ownerDocument: doc, requestPointerLock() {} };
const key = (type, code) => on[type]({ code, repeat: false, target: {}, preventDefault() {} }), tap = (code) => { key('keydown', code); key('keyup', code); };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
const col = buildCollision({ models: { campuses: [{ id: 'charles-river', buildings: [] }] }, footprints: [] });
col.setBounds({ minX: -400, maxX: 400, minZ: -400, maxZ: 400 });
const HANDS = [[0.8, 0.6, 1.3], [0.45, 0.3, 1.3], [0.3, 0.3, 0.8], [1, 0.6, 1.3], [0.6, 0.45, 0.8], [0.6, 0.3, 1.1], [0.35, 0.2, 1]]; // s looked ahead, turn for a metre beside the line, m to either side
const POSTS = 7, SLALOM = [[200, 8, false], [260, 10, true]]; // x of a line of bollards along -z from z = -20, m between them, with Shift?
for (const [X, GAP] of SLALOM) col.addWalls(Array.from({ length: POSTS }, (_, k) => ({ ax: X, az: -20 - k * GAP, bx: X + 0.01, bz: -20 - k * GAP, top: 1, pad: 0.1 })), 'post');
const camera = new THREE.PerspectiveCamera(60, 1.6, 0.3, 6000), p = createPlayer({ scene: new THREE.Scene(), camera, domElement: canvas, collision: col.forPlayer });
let kind = BIKE_KIND.city, crank = 0;
const own = [{ x: 0, z: 0, h: 0 }];
p.setBikes({ list: own, crowd: { setTransform() {}, setScale() {}, setWheel() {}, setSteer() {}, setLean() {}, setCrank(i, v) { crank = v; }, getKind: () => kind, getWheel: () => 0, getCrank: () => 0, getSteer: () => 0, getLean: () => 0 } });
if (!await p.characterReady) { check(false, 'the character is built without a browser'); process.exit(1); }
let slope = 0; p.setGround((x, z) => slope * -z);
const run = (s, each) => { for (let i = 0; i < s / DT; i++) { p.update(DT); each?.(i * DT); } };
const pos = p.position;
let said = '';
function mount(k, x = 0, z = 0) {
  on.blur({}); if (p.riding) { tap('KeyE'); run(6); }
  kind = k; Object.assign(own[0], { x: 1, z: 0, h: 0 }); p.teleport(0, 0, 0); run(0.1); said = hint.hidden ? '' : hint.firstElementChild.textContent;
  tap('KeyE'); run(4); p.teleport(x, z, 0);
}
for (const name of ['city', 'share', 'road', 'electric', 'delivery']) {
  const K = BIKE_PACES[name]; mount(BIKE_KIND[name]);
  check(p.riding && /e-bike/.test(said) === K.electric, `${name}: E gets on, and the line says whether it is an e-bike`, said);
  key('keydown', 'KeyW'); let t5 = 0; run(45, (t) => { if (!t5 && p.speed >= 5) t5 = t; });
  check(Math.abs(p.speed - K.cruise) < 0.12 && Math.abs(pos.x) < 0.01, `${name}: W rides straight on at its cruising speed`, `${f1(p.speed)} m/s, 5 m/s after ${f1(t5)} s`);
  { let turns = 0, was = crank; run(6, () => { turns += Math.abs(wrap(crank - was)) / (2 * Math.PI); was = crank; }); check(turns * 10 > 50 && turns * 10 < 100, `${name}: the cranks turn as a rider's do`, `${(turns * 10).toFixed(0)} a minute`); }
  // a corner: A held beside W, from cruising speed
  { const z0 = pos.z, v0 = p.speed, h0 = p.yaw; key('keydown', 'KeyA'); let least = 9, t = 0, wide = 0, was = p.yaw, turned = 0; run(4, (s) => { least = Math.min(least, p.speed); turned += wrap(p.yaw - was); was = p.yaw; if (!t && turned > Math.PI / 2 - 0.05) { t = s; wide = z0 - pos.z; key('keyup', 'KeyA'); } }); void h0;
    check(t > 0 && t < 2.6 && wide < 10 && least > 2, `${name}: round a corner in one go`, `${f1(t)} s, ${f1(wide)} m wide, ${f1(v0)} -> ${f1(least)} m/s`); check(Math.abs(turned - Math.PI / 2) < 0.35, `${name}: A let go, it rides straight on`, `${(turned * 57.3).toFixed(0)} degrees`); }
  // looking round steers nothing, and the view comes back by itself
  { on.blur({}); p.teleport(0, 0, 0); key('keydown', 'KeyW'); run(3); doc.pointerLockElement = canvas; let off = 0, yawed = 0; run(3, () => { on.mousemove({ movementX: 6, movementY: 0 }); off = Math.max(off, Math.abs(pos.x)); yawed = Math.max(yawed, Math.abs(wrap(p.cameraYaw))); }); check(off < 0.01 && Math.abs(p.yaw) < 1e-6 && yawed > 1.2, `${name}: looking to the side does not steer`, `looked ${(yawed * 57.3).toFixed(0)} degrees round, ${off.toFixed(3)} m off the line`); run(6); check(Math.abs(wrap(p.cameraYaw - p.yaw)) < 0.1, `${name}: then the view swings back behind the bike`); }
  // S: brakes, then back, slowly, facing the same way
  { on.blur({}); p.teleport(0, 0, 0); key('keydown', 'KeyW'); run(20); const z0 = pos.z; key('keyup', 'KeyW'); key('keydown', 'KeyS'); let far = z0; run(6, () => { far = Math.min(far, pos.z); }); check(z0 - far < 9 && pos.z > far + 1.5 && Math.abs(p.yaw) < 0.01 && p.speed < 1.3, `${name}: S brakes, then rolls it back`, `${f1(z0 - far)} m on, ${f1(pos.z - far)} m back`); on.blur({}); run(1.5); check(p.speed < 0.02, `${name}: and stands when S is let go`); const h = p.yaw; key('keydown', 'KeyA'); run(1); key('keyup', 'KeyA'); check(wrap(p.yaw - h) > 0.8, `${name}: standing, A turns it round on the spot`); }
  // slalom: W held, steered with A and D. How a hand does that differs: one of a few must get through
  for (const [X, GAP, hard] of SLALOM) {
    let best = null;
    for (const [lead, gain, wide] of HANDS) {
      on.blur({}); p.teleport(X + 1, 30, 0); doc.pointerLockElement = canvas; key('keydown', 'KeyW'); if (hard) key('keydown', 'ShiftLeft');
      let least = 9, t = 0, from = 0, look = 0;
      for (; t < 40 && pos.z > -20 - (POSTS - 1) * GAP - 3; t += DT) {
        const s = (-20 - pos.z + p.speed * lead) / GAP, want = X + (s < -0.5 ? 0.8 : wide * Math.cos(Math.PI * s)), aim = clamp((pos.x - want) * gain, -0.7, 0.7), off = wrap(aim - p.yaw), z = pos.z, press = Math.abs(off) < 0.06 ? 0 : Math.sign(off);
        if (press !== look) { if (look) key('keyup', look > 0 ? 'KeyA' : 'KeyD'); if (press) key('keydown', press > 0 ? 'KeyA' : 'KeyD'); look = press; } p.update(DT); if (z > -20 && pos.z <= -20) from = t;
        for (let q = 0; q < POSTS; q++) { const pz = -20 - q * GAP; if (z > pz && pos.z <= pz) least = Math.min(least, (pos.x - X) * (q & 1 ? -1 : 1)); } // m past the bollard, < 0: on the wrong side
      }
      if (!best || least > best.least) best = { least, v: (POSTS - 1) * GAP / (t - from) };
    }
    check(best.least > 0.5 && best.v > 4, `${name}: slalom between bollards ${GAP} m apart${hard ? ', with Shift' : ''}`, `${best.least.toFixed(2)} m past them at the nearest, ${f1(best.v)} m/s`);
  }
}
{ // up a ramp and down again; the slope is felt through the ground the player follows
  mount(BIKE_KIND.city); key('keydown', 'KeyW'); run(20); const level = p.speed; slope = 0.08; p.teleport(0, 0, 0); run(20); const up = p.speed; slope = -0.05; p.teleport(0, 0, 0); run(20); const down = p.speed; slope = 0; p.teleport(0, 0, 0);
  check(up < level - 0.8 && up > 3 && down > level + 0.5, 'up a slope of 8 % and down one of 5 %', `${f1(level)}, ${f1(up)}, ${f1(down)} m/s`);
}
{ // Shift, and the camera
  mount(BIKE_KIND.city); run(1); const near = camera.position.distanceTo(pos), fov = camera.fov; key('keydown', 'KeyW'); key('keydown', 'ShiftLeft'); let top = 0, jump = 0, was = near; run(12, () => { top = Math.max(top, p.speed); const d = camera.position.distanceTo(pos); jump = Math.max(jump, Math.abs(d - was)); was = d; });
  check(top > BIKE_SPEED + 1.5 && top <= BIKE_SPRINT, 'Shift rides hard', `${f1(top)} m/s`);
  check(was > near && was < near * 1.35 && jump < 0.05 && camera.fov === fov, 'the camera falls back a little, never at a jump', `${f1(near)} -> ${f1(was)} m, at most ${(jump * 100).toFixed(1)} cm a picture`);
  tap('KeyE'); let t = 0; for (; p.speed > 0 && t < 5; t += DT) p.update(DT); check(t < 2.2, 'E stops it', `${f1(t)} s`);
}
{ // a thumb instead of the keys (src/touch.js): up pedals, sideways steers and in between too, back brakes
  const push = (x, y, hard = false) => p.steer({ x, y, run: hard }), deg = () => p.yaw * 57.3;
  run(4); mount(BIKE_KIND.city); push(0.12, 0.99); run(20); check(Math.abs(p.speed - BIKE_PACES.city.cruise) < 0.12 && Math.abs(pos.x) < 0.01, 'a thumb pushed up, not quite straight, rides straight on', `${f1(p.speed)} m/s`);
  { const w = p.yaw; push(-0.3, 0.95); run(1.5); const little = wrap(p.yaw - w), v = p.yaw; push(-1, 0.05); run(1.5); const much = wrap(p.yaw - v); check(little > 0.05 && much > little * 1.8 && p.speed > 2, 'a little to the left turns a little, all the way a lot, and it goes on rolling', `${(little * 57.3).toFixed(0)} and ${(much * 57.3).toFixed(0)} degrees`); }
  push(0, 1); run(6); { const w = deg(); push(0.2, -0.98); run(6); const back = p.speed; push(0, 0); run(2); check(back > 0.8 && back < 1.3 && p.speed < 0.05 && Math.abs(deg() - w) < 40, 'back brakes and rolls it back, let go it stands', `${f1(back)} m/s`); }
  push(0, 1, true); { let top = 0; run(12, () => { top = Math.max(top, p.speed); }); check(top > BIKE_SPEED + 1.5, 'past the ring: as hard as with Shift', `${f1(top)} m/s`); }
  const [X, GAP] = SLALOM[0]; let best = -9;
  for (const [lead, gain, wide] of HANDS) {
    p.steer(null); p.teleport(X + 1, 30, 0); let least = 9;
    for (let t = 0; t < 40 && pos.z > -20 - (POSTS - 1) * GAP - 3; t += DT) {
      const s = (-20 - pos.z + p.speed * lead) / GAP, want = X + (s < -0.5 ? 0.8 : wide * Math.cos(Math.PI * s)), off = wrap(clamp((pos.x - want) * gain, -0.7, 0.7) - p.yaw), x = clamp(-off * 3, -1, 1), z = pos.z; push(x, Math.sqrt(1 - x * x)); p.update(DT);
      for (let q = 0; q < POSTS; q++) { const pz = -20 - q * GAP; if (z > pz && pos.z <= pz) least = Math.min(least, (pos.x - X) * (q & 1 ? -1 : 1)); }
    }
    best = Math.max(best, least);
  }
  check(best > 0.5, 'slalom with a thumb', `${best.toFixed(2)} m past them at the nearest`); p.steer(null); tap('KeyE'); run(4);
}
{ // in the air: W flies where one looks
  on.blur({}); run(4); check(!p.riding, 'off the bike'); p.canFly = true; doc.pointerLockElement = canvas; const look = (px) => { for (let i = 0; i < 5; i++) on.mousemove({ movementX: 0, movementY: px / 5 }); }; let y = 0, z = 0;
  p.teleport(0, 0, 0); run(1); tap('KeyF'); key('keydown', 'Space'); run(4); key('keyup', 'Space'); run(1); y = pos.y; key('keydown', 'KeyW'); run(3); check(p.flying && Math.abs(pos.y - y) < 0.1 && pos.z < -20, 'flying, the usual view: level', `${(pos.y - y).toFixed(2)} m up over ${(-pos.z).toFixed(0)} m`);
  look(-150); run(0.5); y = pos.y; z = pos.z; run(2); const up = pos.y - y, on1 = z - pos.z; check(up > 8 && on1 > 10, 'looking up it climbs', `${f1(up)} m up, ${f1(on1)} m on`);
  key('keyup', 'KeyW'); key('keydown', 'KeyS'); run(0.6); y = pos.y; run(1); check(pos.y < y - 3, 'backward it goes the other way'); key('keyup', 'KeyS'); run(1); y = pos.y; run(1); check(Math.abs(pos.y - y) < 0.05, 'no key: it hovers, wherever one looks');
  look(400); run(1); key('keydown', 'KeyW'); let low = 1e9; run(1); y = pos.y; run(1); check(pos.y < y - 6, 'looking down it dives', `${f1(y - pos.y)} m in a second`); run(12, () => { low = Math.min(low, pos.y); }); check(p.flying && low > 0.8 && low < 1.1, 'and glides along over the ground instead of ending there', `${low.toFixed(2)} m over it`);
  key('keydown', 'ShiftLeft'); run(2); check(!p.flying, 'Shift lands'); on.blur({}); p.canFly = false; p.teleport(0, 0, 0);
}
{ // nothing on the heap while riding
  const r = createRide(); r.on(BIKE_PACES.electric); for (let i = 0; i < 2e5; i++) r.step(DT, i % 900 < 700, i % 300 < 100, 0, Infinity, 0.01);
  globalThis.gc?.(); const h0 = process.memoryUsage().heapUsed; for (let i = 0; i < 2e5; i++) r.step(DT, i % 900 < 700, i % 300 < 100, 0, Infinity, 0.01);
  const each = (process.memoryUsage().heapUsed - h0) / 2e5; check(each < 40, 'next to nothing on the heap from picture to picture', `${each.toFixed(1)} bytes a step (V8 boxes a number now and then)`);
}
console.log(failures ? `\n${failures} CHECK(S) FAILED` : '\nall checks passed');
process.exit(failures ? 1 : 0);

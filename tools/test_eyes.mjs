#!/usr/bin/env node
// V: through the player's own eyes and back (src/player.js), in the world of the robot player: on foot, in a room, on the bike, in the air, at the
// wheel, and under the start menu.   node tools/test_eyes.mjs
import * as THREE from 'three';
import { loadWorld } from './robot/world.mjs';
import { createDriving } from '../src/driving.js';
import { KIND } from '../src/obstacles.js';
import { BODIES } from '../src/vehicles.js';

let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); return ok; };
const began = performance.now(), w = await loadWorld({ bodies: true }), { ctx, player, traffic, people, camera } = w, ob = ctx.obstacles, col = w.base;
ctx.culling = { sphereVisible: () => true, manage() {}, tunables: { bands: {} } }; const drv = createDriving(ctx, { traffic, people }), car = drv.car, { mine, park } = traffic.driven, HZ = 60; let LIVE = false;
function frame() { player.update(1 / HZ); ob.swap(); if (player.car) player.car.body(ob); if (LIVE) { ctx.focus.copy(player.position); traffic.update(1 / HZ, ctx); } }
const run = (s, keys = [], each) => { for (const k of keys) w.press(k); for (let i = 0; i < s * HZ; i++) { frame(); if (each?.(i)) break; } for (const k of keys) w.release(k); }, tap = (k) => { w.press(k); w.release(k); };
const look = new THREE.Vector3(), dirOf = () => look.set(0, 0, -1).applyQuaternion(camera.quaternion), pitch = () => Math.asin(dirOf().y), yawOf = () => Math.atan2(-dirOf().x, -look.z), off = (a, b) => Math.abs(a - b - Math.round((a - b) / 6.28318530718) * 6.28318530718);
const P = player.position, eyeOver = () => camera.position.y - P.y, aside = () => Math.hypot(camera.position.x - P.x, camera.position.z - P.z), who = player.character, START = [P.x, P.z];
console.log(`through his own eyes (the world took ${((performance.now() - began) / 1000).toFixed(0)} s)`);

console.log('on foot'); run(1); const back = camera.position.distanceTo(P); check(!player.seesOut && back > 3 && camera.near === 0.3 && !who.own, 'at first one sees him from behind', `${back.toFixed(1)} m`);
tap('KeyV'); frame(); check(player.seesOut && aside() < 0.15 && eyeOver() > 1.5 && eyeOver() < 1.75, 'V: the lens is where his eyes are, at once', `${eyeOver().toFixed(2)} m up, ${aside().toFixed(2)} m before him`);
check(Math.abs(pitch()) < 0.01, 'and one looks out level', `${(pitch() * 57.3).toFixed(1)} degrees`); check(who.own && player.visual.visible && camera.near < 0.2, 'he is drawn without his head, and the lens sees what is near', `${camera.near} m`);
{ let lo = 9, hi = 0, side = 0; run(4, ['KeyW'], (i) => { if (i > 60) { lo = Math.min(lo, eyeOver()); hi = Math.max(hi, eyeOver()); side = Math.max(side, aside()); } }); check(hi - lo < 0.045 && side < 0.2, 'walking the picture hardly bobs', `${((hi - lo) * 100).toFixed(1)} cm`); }
w.mouse(0, -5000); w.mouse(0, -150); for (let i = 0; i < 20; i++) w.mouse(0, -150); run(0.5); const up = pitch(); for (let i = 0; i < 40; i++) w.mouse(0, 150); run(0.5); const down = pitch(); check(up > 1.35 && down < -1.35, 'up and down as far as 80 degrees', `${(up * 57.3).toFixed(0)}, ${(down * 57.3).toFixed(0)}`);
w.press('ArrowUp'); run(0.5); w.release('ArrowUp'); run(0.2); check(pitch() > down + 0.3, 'the arrow keys look up too'); player.teleport(...START, 0); for (let i = 0; i < 9; i++) w.mouse(0, -150); run(0.1);
{ const a = yawOf(), x = P.x, z = P.z; run(1, ['KeyS']); check((P.x - x) * Math.sin(a) + (P.z - z) * Math.cos(a) > 2 && off(yawOf(), a) < 0.02 && off(player.yaw, a) < 0.1, 'S goes backwards, and he still looks ahead'); }
{ let worst = 0, n = 0, inside = 0, low = 0; let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; // against walls, looking every way
  for (let q = 0; q < 160; q++) { player.teleport(-1000 + rnd() * 1900, -230 + rnd() * 260, rnd() * 6.283); w.press('KeyW'); if (q % 2) w.press('ShiftLeft'); for (let i = 0; i < 4 * HZ; i++) { if (i % 7 === 0) w.mouse((rnd() - 0.5) * 60); player.update(1 / HZ); n++; const c = camera.position; worst = Math.max(worst, aside()); if (col.pointInSolid(c.x, c.y, c.z) || col.pointInSolid(c.x + dirOf().x * camera.near, c.y, c.z + look.z * camera.near)) { if (col.pointInSolid(P.x, c.y, P.z)) low++; else inside++; if (process.argv.includes('--way')) console.log(P.x.toFixed(2), P.y.toFixed(2), P.z.toFixed(2), 'eye', c.y.toFixed(2)); } } w.releaseAll(); }
  check(inside === 0, `${(n / HZ / 60).toFixed(0)} minutes against walls: never in one`, `${inside} pictures, at most ${worst.toFixed(2)} m from him; ${low} where the player himself stands under something lower than his head`); }
for (let i = 0; i < 90 && pitch() > 0.02; i++) { w.mouse(0, 8); player.update(1 / HZ); }
tap('KeyV'); frame(); check(!player.seesOut && camera.position.distanceTo(P) > 0.5 && camera.near === 0.3 && !who.own, 'V again: from behind him'); player.teleport(...START, 0); run(1); { const a = Math.asin(-dirOf().y); check(Math.abs(a - 0.3) < 0.15, 'with the usual view down on him', `${a.toFixed(2)} rad`); }
tap('KeyV');

console.log('he falls over'); // (src/falls.js)
{ run(0.2); const F = ctx.falls; F.trip({ px: 3, pz: 2 }); let low = 9, leap = 0, t = 0; const last = camera.position.clone(), step = () => { player.update(1 / HZ); F.update(1 / HZ); people.update(1 / HZ, ctx); leap = Math.max(leap, camera.position.distanceTo(last)); last.copy(camera.position); low = Math.min(low, eyeOver()); };
  while (player.fallen && t < 5) { step(); t += 1 / HZ; } for (let i = 0; i < HZ; i++) step(); check(player.seesOut && low < 0.8 && low > 0.15, 'the eyes go down with him', `${low.toFixed(2)} m over the ground`); check(leap < 0.16, 'in one movement', `${(leap * 100).toFixed(0)} cm in a picture at most`); check(eyeOver() > 1.5 && Math.abs(camera.rotation.z) < 0.02, 'and up again, level', `${eyeOver().toFixed(2)} m after ${t.toFixed(1)} s`); player.teleport(...START, 0); run(0.2); }

console.log('under the menu, in rooms'); player.pose({ yaw: 1, pitch: 0.2, distance: 4 }); frame(); check(!player.seesOut && camera.position.distanceTo(P) > 1.5 && !who.own, 'the start menu shows him from outside all the same'); player.pose(null, 0.5); frame(); check(player.seesOut && Math.abs(pitch()) < 0.02 && off(yawOf(), 0.5) < 0.02, 'and gives the view back, level');
player.setIndoors({ resolve: (x, z) => ({ x, z, hit: false }), feet: P.y, reach: () => 0.6, walk: 2, run: 4, boom: 3 }); run(1, ['KeyW']); check(aside() < 0.15 && camera.near <= 0.06, 'in a room too, with a lens for small rooms', `${camera.near} m`); player.setIndoors(null); run(0.2);

console.log('in the air'); player.teleport(...START, 0); run(0.2); player.canFly = true; player.takeOff(); run(1, ['Space']);
{ const angle = (deg) => { for (let i = 0; i < 60 && Math.abs(pitch() * 57.3 - deg) > 0.6; i++) { w.mouse(0, -(deg - pitch() * 57.3) / 57.3 / 0.0024 * 0.5); run(0.05); } const x = P.x, y = P.y, z = P.z; run(0.6, ['KeyW']); const x1 = P.x, y1 = P.y, z1 = P.z; run(0.6, ['KeyW']); void x; void y; void z; return Math.atan2(P.y - y1, Math.hypot(P.x - x1, P.z - z1)) * 57.3; };
  const l = angle(0), u = angle(40), d = angle(-20); check(Math.abs(l) < 3 && Math.abs(u - 40) < 6 && Math.abs(d + 20) < 6, 'W flies exactly where one looks', `level ${l.toFixed(0)}, 40 up ${u.toFixed(0)}, 20 down ${d.toFixed(0)}`); check(aside() < 1.1 && who.own, 'the lens goes with his head'); }
for (let i = 0; i < 20; i++) w.mouse(0, -20); player.teleport(...START, 0); player.canFly = false;

console.log('on the bike');
{ let on = false; for (const b of w.bikes) { if (on) break; if (Math.hypot(b.x - P.x, b.z - P.z) > 900) continue; player.teleport(b.x + 1.2, b.z + 0.4, 0); if (!player.byBike) continue; player.toggleBike(); let step = 0; const last = camera.position.clone(); run(4, [], (i) => { if (i) step = Math.max(step, camera.position.distanceTo(last)); last.copy(camera.position); return player.riding; }); on = player.riding; if (on) check(step < 0.12, 'getting on is one movement for the eyes', `${(step * 100).toFixed(0)} cm in a picture at most`); else player.leaveBike(); }
  check(on, 'he rides'); player.teleport(...START, 0); run(1.2, ['KeyW']); const y0 = player.yaw; w.press('KeyW'); for (let i = 0; i < 12; i++) w.mouse(40, 6); run(0.5); const turned = off(yawOf(), player.yaw); check(turned > 0.8 && off(player.yaw, y0) < 0.02, 'looking round does not steer', `${(turned * 57.3).toFixed(0)} degrees aside`);
  run(2.6); check(off(yawOf(), player.yaw) < 0.06 && Math.abs(pitch() + 0.06) < 0.05, 'a second later the view goes back to the front'); w.releaseAll(); run(0.4, ['KeyW', 'KeyA']); check(off(yawOf(), player.yaw) < 0.12 && eyeOver() > 1.3, 'and turns with the bike'); w.releaseAll(); player.leaveBike(); }

console.log('at the wheel');
{ LIVE = true; let taken = 0, kinds = new Set(), faults = []; const local = (v) => { const dx = v.x - mine.x, dz = v.z - mine.z, s = Math.sin(mine.h), c = Math.cos(mine.h); return [-dx * s - dz * c, dx * c - dz * s, v.y - mine.y]; };
  for (const B of BODIES) { if (!(B.type >= 0 && B.type < 4)) continue; for (let i = 0, n = 0; i < park.n && n < 12; i++) { if (BODIES[park.body[i]] !== B || traffic.driven.fixed(i) || Math.abs(park.x[i]) > 1200) continue; n++;
    const c = Math.cos(park.h[i]), s = Math.sin(park.h[i]); player.teleport(park.x[i] - c * (park.hw[i] + 0.55), park.z[i] + s * (park.hw[i] + 0.55), 0); run(0.05); if (player.byBike) continue; tap('KeyF'); for (let q = 0; q < 4; q++) frame(); if (!car.on) continue; const atOnce = !car.stage; let step = 0; const last = camera.position.clone(); run(6, [], (i) => { if (i) step = Math.max(step, camera.position.distanceTo(last)); last.copy(camera.position); return !car.stage; }); run(0.8); if (!car.on) continue;
    const [f, r, y] = local(camera.position), C = B.cab; taken++; kinds.add(B.name); if (Math.abs(r - C.x) > 0.12 || y > C.ceil - 0.1 || y < C.wheel[0] + 0.2 || -f < C.wheel[1] + 0.2 || -f > C.back + 0.1) faults.push(`${B.name}: ${f.toFixed(2)}, ${r.toFixed(2)}, ${y.toFixed(2)}`); if (step > 0.2 && !atOnce) faults.push(`${B.name}: a leap of ${step.toFixed(2)} m getting in`); if (camera.near > 0.06) faults.push(`${B.name}: near`);
    if (!car.inside) faults.push(`${B.name}: the car does not know`); car.leave(); break; } }
  check(taken > 9 && !faults.length, `the eyes are in the driver's place in ${taken} bodies, and got there in one movement`, faults.slice(0, 5).join('; ') || [...kinds].join(' '));
  const i = [...Array(park.n).keys()].find((k) => { if (park.type[k] !== 0 || traffic.driven.fixed(k) || Math.abs(park.x[k]) > 900) return false; const c = Math.cos(park.h[k]), s = Math.sin(park.h[k]); player.teleport(park.x[k] - c * (park.hw[k] + 0.55), park.z[k] + s * (park.hw[k] + 0.55), 0); run(0.05); if (player.byBike) return false; tap('KeyF'); frame(); if (car.on) run(6, [], () => !car.stage); return car.on; }); void i; LIVE = false;
  const at = {}; const L = ctx.roadnet.nearestLane(-500, -70); ctx.roadnet.sampleLane(L.lane ?? L.index ?? L.i ?? 0, 20, at); mine.x = at.x; mine.z = at.z; mine.h = at.heading; mine.v = 6; run(0.5, ['KeyW']); const h0 = mine.h; w.press('KeyW'); for (let k = 0; k < 14; k++) w.mouse(-40, 5); run(0.4); const turned = off(yawOf(), mine.h); check(turned > 0.8 && off(mine.h, h0) < 0.03, 'looking round does not steer', `${(turned * 57.3).toFixed(0)} degrees aside`);
  run(2.6); check(off(yawOf(), mine.h) < 0.06, 'a second later one looks ahead again'); w.releaseAll(); mine.v = 5; run(0.6, ['KeyW', 'KeyA']); check(off(yawOf(), mine.h) < 0.05, 'and turns with the car'); for (let k = 0; k < 60; k++) w.mouse(-60); run(0.2); check(off(yawOf(), mine.h) < 2.45, 'nobody turns his head right round');
  tap('KeyV'); run(0.1); check(!player.seesOut && camera.near === 0.3 && camera.position.distanceTo(P) > 2, 'V shows the car from behind'); car.leave(); void KIND; }
console.log(bad ? `eyes: ${bad} FAILED` : `eyes: all good (${((performance.now() - began) / 1000).toFixed(0)} s)`); process.exit(bad ? 1 : 0);

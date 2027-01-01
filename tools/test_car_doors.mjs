#!/usr/bin/env node
// Getting in and out of a car (src/driving.js, "through the door"), in the world of the robot player: every body that can be driven, from every side,
// with one side blocked and then the other, cut short, and broken off half way. In every picture he stands where there is room.
//   node tools/test_car_doors.mjs [--way]
import { loadWorld } from './robot/world.mjs';
import { createDriving, DRIVE } from '../src/driving.js';
import { BODIES } from '../src/vehicles.js';
import { KIND } from '../src/obstacles.js';
import { footing } from '../src/land.js';

let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); return ok; };
const began = performance.now(), w = await loadWorld({ bodies: true }), { ctx, player, traffic, people } = w, ob = ctx.obstacles, col = w.collision;
ctx.culling = { sphereVisible: () => true, manage() {}, tunables: { bands: {} } };
const drv = createDriving(ctx, { traffic, people }), car = drv.car, { mine, park } = traffic.driven, HZ = 30; let extra = null;
function frame(dt = 1 / HZ) { ctx.clock.seconds += dt; player.update(dt); ctx.focus.copy(player.position); ob.swap(); if (player.car) player.car.body(ob); else ob.addCircle(player.position.x, player.position.z, 0.35, 0, 0, KIND.player, player.position.y); traffic.update(dt, ctx); extra?.(); }
const run = (s, stop) => { for (let i = 0; i < s * HZ; i++) { frame(); if (stop?.()) return i / HZ; } return s; }, E = () => { w.press('KeyE'); w.release('KeyE'); }, F = () => { w.press('KeyF'); w.release('KeyF'); }; // E gets in, F out
const side = (x, z, i) => (x - mine.x) * Math.cos(mine.h) - (z - mine.z) * Math.sin(mine.h);
const free = (x, z) => { const y = player.groundAt(x, z, player.position.y), f = footing(x, y, z); return col.isFree(x, z, 0.3, f, f + 1.7) && ob.blocked(x, z, 0.25, KIND.player, y) < 0; };
/** Only somebody who walks or drives by brushes him (the test puts him down beside the traffic): nothing he has walked into himself. */
const passer = (x, z) => { const y = player.groundAt(x, z, player.position.y), f = footing(x, y, z), j = ob.blocked(x, z, 0.25, KIND.player, y); return col.isFree(x, z, 0.3, f, f + 1.7) && j >= 0 && Math.hypot(ob.vx[j], ob.vz[j]) > 0.3; };
const at = (i, f, r) => [park.x[i] - Math.sin(park.h[i]) * f + Math.cos(park.h[i]) * r, park.z[i] - Math.cos(park.h[i]) * f - Math.sin(park.h[i]) * r];
/** In from (f, r) of car i: what happened. */
function getIn(i, f, r, how = {}) {
  const [x, z] = at(i, f, r); player.teleport(x, z, 0); if (Math.hypot(player.position.x - x, player.position.z - z) > 0.3) return null; for (let q = 0; q < 4; q++) frame(); if (!free(player.position.x, player.position.z)) return null;
  F(); frame(); if (!car.on || mine.k !== i) { if (car.on) car.leave(); player.leaveBike(); return null; } const o = { t: 0, walls: 0, through: 0, leap: 0, door: 0, s: 0, stages: new Set() }; let lx = player.position.x, lz = player.position.z;
  o.t = run(9, () => { o.stages.add(car.stage); if (car.afoot) { const p = player.position, dx = p.x - mine.x, dz = p.z - mine.z, a = Math.abs(-dx * Math.sin(mine.h) - dz * Math.cos(mine.h)), b = Math.abs(dx * Math.cos(mine.h) - dz * Math.sin(mine.h)); if (!(a < mine.hl + 0.25 && b < mine.hw + 0.25) && !free(p.x, p.z) && !passer(p.x, p.z)) { o.walls++; o.where ??= `stage ${car.stage} at ${a.toFixed(2)}, ${b.toFixed(2)} of ${mine.hl.toFixed(2)}, ${mine.hw.toFixed(2)}`; } if (a < mine.hl + 0.05 && b < mine.hw + 0.05) o.through++; o.leap = Math.max(o.leap, Math.hypot(p.x - lx, p.z - lz)); lx = p.x; lz = p.z; } else if (car.stage) { o.door = Math.max(o.door, mine.openL, mine.openR); o.s = mine.openR > 0 ? 1 : mine.openL > 0 ? -1 : o.s; } how.each?.(o); return !car.stage; });
  return o;
}
function getOut() { F(); const seen = { door: 0 }; const t = run(4, () => { seen.door = Math.max(seen.door, mine.openL, mine.openR); return !car.on; }), p = player.position; return { t, on: car.on, ok: free(p.x, p.z), d: side(p.x, p.z), door: seen.door, y: Math.abs(p.y - player.groundAt(p.x, p.z, p.y)) }; }
console.log(`car doors (the world took ${((performance.now() - began) / 1000).toFixed(0)} s)`); run(3);

const drivable = BODIES.map((b, k) => [b, k]).filter(([b]) => b.type >= 0 && b.type < 4), kinds = {}, faults = []; let ins = 0, left = 0, right = 0, straight = 0, tIn = 0, tMost = 0, outs = 0, tOut = 0;
/** Parked cars of body k near the avenue, a few of them. */
function some(k, n) { const l = []; for (let i = 0; i < park.n; i++) if (park.body[i] === k && Math.abs(park.x[i]) < 1500 && park.type[i] < 4 && !traffic.driven.fixed(i)) l.push(i); const o = []; for (let q = 0; q < n && l.length; q++) o.push(l[Math.floor((q + 0.5) * l.length / n)]); return [...new Set(o)]; }
for (const [B, k] of drivable) {
  let tried = 0, got = 0; for (const i of some(k, 40)) for (const [f, r] of [[0.2, -1.5], [0.2, 1.5], [2.9, 0], [-2.9, 0]]) {
    if (tried > 9) break; const o = getIn(i, f, r); if (!o) continue; tried++; if (!car.on || car.stage) { faults.push(`${B.name} ${i}: not in after ${o.t} s`); car.leave(); continue; } got++; ins++;
    if (o.walls) faults.push(`${B.name} ${i} from ${f},${r}: ${o.walls} pictures without room (${o.where})`); if (o.through) faults.push(`${B.name} ${i} from ${f},${r}: through the car`); if (o.leap > DRIVE.jog / HZ + 0.02) faults.push(`${B.name} ${i}: a leap of ${o.leap.toFixed(2)} m`);
    if (o.s < 0) left++; else if (o.s > 0) right++; else straight++; if (o.s) { tIn += o.t; tMost = Math.max(tMost, o.t); if (o.door < DRIVE.narrow - 0.01) faults.push(`${B.name}: the door opened ${o.door.toFixed(2)}`); }
    if (mine.openL || mine.openR || !mine.runs) faults.push(`${B.name}: door or motor`);
    const q = getOut(); if (q.on) { car.leave(); continue; } outs++; tOut += q.t; if (!q.ok || q.y > 0.05) faults.push(`${B.name} ${i}: out where there is no room, ${q.d.toFixed(2)}`);
    if (process.argv.includes('--way')) console.log(B.name, i, f, r, 'side', o.s, 'in', o.t.toFixed(1), 'out', q.t.toFixed(1), q.d.toFixed(2), [...o.stages].join(''));
  }
  kinds[B.name] = `${got}/${tried}`;
}
check(drivable.every(([B]) => !/^0/.test(kinds[B.name])), 'every body can be got into', Object.entries(kinds).map((e) => e.join(' ')).join(', '));
check(!faults.length, `${ins} times in and ${outs} times out: always where there is room, round the car, one step at a time`, faults.slice(0, 6).join('; '));
check(left > ins * 0.6 && straight < ins * 0.12, 'mostly by the driver\'s door', `${left} left, ${right} right, ${straight} without a door`);
check(tIn / (left + right) < 3 && tMost < 6 && tOut / outs < 1.5, 'and it does not take long', `in ${(tIn / (left + right)).toFixed(1)} s with the walk, at most ${tMost.toFixed(1)}; out ${(tOut / outs).toFixed(1)}`);

// ---- one side blocked, then the other ----
const block = (i, sd) => () => { const [x, z] = at2(sd * (mine.hw + 1.1)); ob.addBox(x, z, mine.h, 2.2, 0.5, 0, 0, KIND.car, player.position.y); }, at2 = (r) => [mine.x + Math.cos(mine.h) * r, mine.z - Math.sin(mine.h) * r];
let tests = 0, wrong = []; for (const [B, k] of drivable) for (const i of some(k, 7)) {
  mine.x = park.x[i]; mine.z = park.z[i]; mine.h = park.h[i]; mine.hw = park.hw[i]; const b = [-1, 1].map((sd) => { extra = null; const o = getIn(i, 0.2, -sd * 1.5, { }); if (car.on) car.leave(); return o?.s; }); if (b[0] !== -1 && b[0] !== 1) continue; // (only where he gets in at all)
  for (const sd of [-1, 1]) { mine.x = park.x[i]; mine.z = park.z[i]; mine.h = park.h[i]; mine.hw = park.hw[i]; extra = block(i, sd); const o = getIn(i, 0.2, -sd * 1.5); if (!o) { extra = null; continue; } tests++; if (!car.on || o.s === sd || o.walls) wrong.push(`${B.name} ${i} side ${sd}: ${o.s}, ${o.walls}`); if (car.on) { const q = getOut(); if (!q.on && (!q.ok || q.d * sd > 0.6)) wrong.push(`${B.name} ${i} out on the blocked side ${q.d.toFixed(1)}`); if (car.on) car.leave(); } extra = null; frame(); }
}
check(tests > 20 && !wrong.length, `${tests} times with one side blocked: by the other one`, wrong.slice(0, 5).join('; '));

// ---- cut short, broken off ----
{ let slow = 0, n = 0, off = [], both = 0; for (const [B, k] of drivable) for (const i of some(k, 60).filter((i) => { const o = getIn(i, 0.2, -1.5); if (car.on) car.leave(); return o?.s; }).slice(0, 2)) for (const [u, what] of [[0.1, 'W'], [0.4, 'W'], [0.7, 'E'], [1.2, 'leave'], [0.6, 'teleport'], [1.6, 'leave'], [0.2, 'leave']]) {
    let t = 0, done = false; const o = getIn(i, 0.2, -1.5, { each: () => { t += 1 / HZ; if (t < u || done) return; done = true; if (what === 'W') w.press('KeyW'); else if (what === 'E') E(); else if (what === 'leave') car.leave(); else player.teleport(0, -20, 0); } }); w.releaseAll(); if (!o) continue; if (!done) { car.leave(); continue; } n++;
    if (what === 'W' || what === 'E') { if (!car.on) off.push(`${B.name} ${what} at ${u}: not in`); if (o.t > u + 1.3) slow++; mine.v = 0; if (car.on) { F(); run(0.15); F(); run(1.4); if (car.on) both++; else if (!free(player.position.x, player.position.z)) off.push(`${B.name} out, cut short: no room`); if (car.on) car.leave(); } }
    else { frame(); frame(); const v = player.visual.position; if (car.on || car.stage || mine.openL || mine.openR || Math.hypot(v.x, v.z) > 0.3 || !player.visual.matrixAutoUpdate || player.character?.poseName === 'drive') off.push(`${B.name} ${what} at ${u}: ${car.stage} ${v.x.toFixed(2)} ${player.character?.poseName}`); }
  } check(n > 60 && !off.length, `${n} times cut short or broken off: he is in, or he stands beside it as ever`, off.slice(0, 5).join('; ')); check(slow === 0, 'W or another E makes it quick'); check(both < n * 0.1, 'and quick out again', `${both} had no room`); }
console.log(bad ? `car doors: ${bad} FAILED` : `car doors: all good (${((performance.now() - began) / 1000).toFixed(0)} s)`); process.exit(bad ? 1 : 0);

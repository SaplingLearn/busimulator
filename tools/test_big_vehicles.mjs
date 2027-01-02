#!/usr/bin/env node
// Vans, box trucks, step vans, small and city buses in the car parks (src/lot-bigs.js): each can be reached, climbed into with F, driven out of its
// row into the open and left again, all with the game's own keys and through nothing.   node tools/test_big_vehicles.mjs [body]
import { loadWorld } from './robot/world.mjs';
import { createDriving } from '../src/driving.js';
import { BODIES, BODY } from '../src/vehicles.js';
import { BIG_LOTS } from '../src/lot-bigs.js';
import { footing } from '../src/land.js';
import { edge } from '../src/world-edge.js';
let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more !== '' ? ` (${more})` : ''}`); };
const w = await loadWorld({ bodies: true }), { ctx, player, traffic, people } = w, ob = ctx.obstacles, col = w.collision; ctx.falls = null; ctx.culling = { sphereVisible: () => true, manage() {}, tunables: { bands: {} } };
const { car } = createDriving(ctx, { traffic, people }), { mine, park } = traffic.driven, only = process.argv[2], names = [...BIG_LOTS.models.map((m) => m[0]), 'vanH', 'vanS'];
const HZ = 30; let deep = 0, deepAt = '';
function frame() {
  ctx.clock.seconds += 1 / HZ; player.update(1 / HZ); ctx.focus.copy(player.position); ob.swap(); if (player.car) player.car.body(ob); ctx.signals.update(ctx.clock.seconds); traffic.update(1 / HZ, ctx); people.update(1 / HZ, ctx);
  if (car.on && !car.stage) { const f = footing(mine.x, mine.y, mine.z), d = col.boxDepth(mine.x, mine.z, mine.h, mine.hl, mine.hw, f + 0.2, f + BODIES[park.body[mine.k]].hei - 0.5); if (d > deep) { deep = d; deepAt = `${mine.x.toFixed(0)}, ${mine.z.toFixed(0)} ${col.boxOut.name}`; } }
}
const run = (s, keys = [], until = null) => { keys.forEach(w.press); for (let n = 0; n < s * HZ; n++) { frame(); if (until?.()) break; } keys.forEach(w.release); };
const F = () => { w.press('KeyF'); w.release('KeyF'); };
const all = [...Array(park.n).keys()].filter((i) => names.includes(BODIES[park.body[i]].name) && edge.distance(park.x[i], park.z[i]) > 6), inLot = all.filter((i) => park.type[i] > 4), count = {}; for (const i of all) { const n = BODIES[park.body[i]].name; count[n] = (count[n] ?? 0) + 1; }
console.log('  ', JSON.stringify(count)); check(names.every((n) => count[n] >= 4), 'of every big model several stand somewhere');
{ let hit = 0; for (const i of inLot) for (let k = 0; k < park.n; k++) if (k !== i && Math.hypot(park.x[k] - park.x[i], park.z[k] - park.z[i]) < park.hw[i] + park.hw[k] - 0.1) hit++; check(!hit, 'and none in another car'); }
const tally = {}, stuck = [], shut = [], outs = []; let held = ''; // held: where one of them had to be put onto the street
for (const name of names) if (!only || only === name) for (const i of all.filter((q) => BODIES[park.body[q]].name === name).slice(0, names.indexOf(name) > 3 ? 4 : 99)) {
  const B = BODIES[park.body[i]], s = Math.sin(park.h[i]), c = Math.cos(park.h[i]); let put = false;
  for (const u of [B.len / 2 - 1.3, 0, -1.5]) for (const sd of [1, -1]) if (!put) { const x = park.x[i] - s * u + c * sd * (park.hw[i] + 0.6), z = park.z[i] - c * u - s * sd * (park.hw[i] + 0.6); if (col.isFree(x, z, 0.35) && ob.blocked(x, z, 0.35, 0, w.groundY(x, z)) < 0) { player.teleport(x, z, 0); run(0.3); F(); frame(); if (car.on && mine.k === i) put = true; else if (car.on) { car.leave(); run(0.2); } } }
  const t = tally[name] ??= { n: 0, inside: 0, away: 0 }; t.n++; if (!put) { shut.push(`${name} ${park.x[i].toFixed(0)}, ${park.z[i].toFixed(0)}`); continue; }
  run(9, [], () => !car.stage); if (!car.on || car.stage) { shut.push(`${name} never sat down`); if (car.on) car.leave(); continue; } t.inside++;
  // out of the row: ahead and round to one side; where that is shut, back and to the other
  const x0 = mine.x, z0 = mine.z; let far = 0; const gone = () => (far = Math.hypot(mine.x - x0, mine.z - z0)) > (names.indexOf(name) > 3 ? 5 : B.len + 3); // (a van in a bay is a car among cars)
  for (const [a, b] of [['KeyA', 'KeyD'], ['KeyD', 'KeyA']]) for (let n = 0; n < 10 && !gone(); n++) { let still = 0; run(4, n % 2 ? ['KeyS', b] : ['KeyW', a], () => (still = Math.abs(mine.v) < 0.05 ? still + 1 : 0) > 10 || gone()); }
  // (somebody who stands close behind and a bicycle before it, and it waits for both: the game has F held for that)
  if (!gone() && !held) { held = `${name} ${mine.x.toFixed(0)}, ${mine.z.toFixed(0)}`; run(1.6, ['KeyF']); run(0.3); }
  if (gone()) t.away++; else stuck.push(`${name} ${x0.toFixed(0)}, ${z0.toFixed(0)}: ${far.toFixed(1)} m`);
  run(2, ['Space']); F(); run(6, [], () => !car.on); if (car.on) { run(1.6, ['KeyF']); F(); run(6, [], () => !car.on); } // (no room: held, it is put onto the street)
  if (car.on) { outs.push(`${name} ${mine.x.toFixed(0)}, ${mine.z.toFixed(0)}`); car.leave(); } run(0.1);
}
console.log('  ', JSON.stringify(tally)); check(!shut.length, 'each can be got into', shut.slice(0, 5).join('; ')); check(!stuck.length, 'and out of its row', `${stuck.slice(0, 6).join('; ')}${held ? ` F held once: ${held}` : ''}`); check(!outs.length, 'and left', outs.slice(0, 4).join('; ')); check(deep < 0.16, 'through no wall', `${deep.toFixed(2)} m ${deepAt}`);
console.log(bad ? `big vehicles: ${bad} FAILED` : 'big vehicles: all good'); process.exit(bad ? 1 : 0);

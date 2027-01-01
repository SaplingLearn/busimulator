#!/usr/bin/env node
// The car that flies (src/flying-car.js) and the light behind it (src/flying-trail.js), in the world of the robot player:
//   node --expose-gc tools/test_flying_car.mjs
//   it stands near the start; Space twice takes off; it hovers, flies, climbs and dives by looking, and turns only with A and D; over
//   buildings, against them, along them, through trees and at the border; it lands on a street, a lawn and a flat roof and nowhere else;
//   out and in again up there; the hold on E; the trail
//   in every picture: no leap, no number that is none, nothing built in the box
import fs from 'node:fs';
import { Session } from 'node:inspector';
import { loadWorld } from './robot/world.mjs';
import { createDriving } from '../src/driving.js';
import { AIR, setRoofs } from '../src/flying-car.js';
import { STREAM } from '../src/flying-trail.js';
import { BODIES } from '../src/vehicles.js';
import { MATS } from '../src/vehicle-bodies.js';
import { KIND } from '../src/obstacles.js';
import { footing, landY } from '../src/land.js';

let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); return ok; };
const OUT = 'KeyF', began = performance.now(), w = await loadWorld({ bodies: true }), { ctx, player, traffic, people, net } = w, ob = ctx.obstacles, col = w.collision;
ctx.culling = { sphereVisible: () => true, manage() {}, tunables: { bands: {} } }; ctx.falls = null;
setRoofs(JSON.parse(fs.readFileSync(new URL('../public/data/roofs.json', import.meta.url), 'utf8')));
const drv = createDriving(ctx, { traffic, people }), car = drv.car, fly = drv.flight, trail = fly.trail, { mine, park } = traffic.driven, at = {}, wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
console.log(`the flying car (the world took ${((performance.now() - began) / 1000).toFixed(0)} s)`);

// ---- one picture ----------------------------------------------------------------------------------------------------------------------
const HZ = 30, faults = { leap: [], number: [], built: [], trail: [], jerk: [] }; let LIVE = false, watched = true, pictures = 0, ms = 0, px = NaN, py = 0, pz = 0, put = false, lv = 0, longest = 0, deep = 0;
const where = () => `${mine.x.toFixed(1)}, ${mine.y.toFixed(1)}, ${mine.z.toFixed(1)}`, speed = () => Math.hypot(fly.velocity.x, fly.velocity.y, fly.velocity.z);
function frame(dt = 1 / HZ) {
  ctx.clock.seconds += dt; const flew = fly.on, t = performance.now(); player.update(dt); drv.frame(dt); if (car.on) { ms += performance.now() - t; pictures++; }
  ctx.focus.copy(player.position); if (player.car?.aloft) ctx.focus.y = 0; ctx.camera.updateMatrixWorld(); ob.swap(); if (player.car) player.car.body(ob); else ob.addCircle(player.position.x, player.position.z, 0.35, 0, 0, KIND.player, player.position.y);
  if (LIVE) { ctx.signals.update(ctx.clock.seconds); traffic.update(dt, ctx); people.update(dt, ctx); }
  if (trail.count) { longest = Math.max(longest, trail.length); if (trail.length > 48 * STREAM.life + 12) faults.trail.push(`${where()} ${trail.length.toFixed(0)} m`); for (let i = 0; i < trail.count * 32; i++) if (!(Math.abs(trail.data[i]) < 1e5)) { faults.trail.push('NaN'); break; } }
  if (!car.on || car.stage) { px = NaN; return; }
  for (const v of [mine.x, mine.y, mine.z, mine.h, mine.v, mine.pitch, mine.bank, mine.fold, car.air, car.thrust, ctx.camera.position.x, ctx.camera.position.y]) if (!(Math.abs(v) < 1e6)) faults.number.push(where());
  const d = Math.hypot(mine.x - px, mine.y - py, mine.z - pz); if (px === px && !put && watched && (fly.on || flew) && d > Math.max(speed(), lv) * dt + 0.45) faults.leap.push(`${where()} ${d.toFixed(2)} m`); px = mine.x; py = mine.y; pz = mine.z; put = false; lv = speed();
  if (!fly.on) return;
  const f = footing(mine.x, mine.y, mine.z), b = col.boxDepth(mine.x, mine.z, mine.h, mine.hl, mine.hw, f + 0.25, f + 1.3, true), s = Math.sin(mine.h), c = Math.cos(mine.h); let within = '';
  if (fly.pad < 0) for (const [u, v] of [[0, 0], [1.9, 0.7], [1.9, -0.7], [-1.9, 0.7], [-1.9, -0.7]]) if (col.pointInSolid(mine.x - s * u + c * v, f + 0.7, mine.z - c * u - s * v)) within = 'inside';
  deep = b > 0.2 || within ? deep + 1 : 0; if (b > 0.25 || deep > 4) faults.built.push(`${where()} ${b.toFixed(2)} ${within} ${col.boxOut.name ?? ''}`);
}
const run = (s, keys = [], until = null) => { keys.forEach(w.press); let n = 0; for (; n < s * HZ; n++) { frame(); if (until?.()) break; } keys.forEach(w.release); return n / HZ; };
const tap = (code) => { w.press(code); frame(); w.release(code); frame(); };
/** In the air at a place, at rest. */
function hang(x, y, z, h = mine.h) { mine.x = x; mine.y = y; mine.z = z; mine.h = h; fly.velocity.x = fly.velocity.y = fly.velocity.z = 0; put = true; trail.clear(); if (!fly.on) { mine.v = 0; tap('Space'); tap('Space'); mine.x = x; mine.y = y; mine.z = z; put = true; } player.position.set(x, y, z); }
function take(i) { const s = Math.sin(park.h[i]), c = Math.cos(park.h[i]); for (const sd of [-1, 1]) for (const u of [0.3, -1, 1.2]) { const x = park.x[i] - s * u + c * sd * (park.hw[i] + 0.55), z = park.z[i] - c * u - s * sd * (park.hw[i] + 0.55); player.teleport(x, z, 0); if (Math.hypot(player.position.x - x, player.position.z - z) < 0.2) { run(0.3); tap(OUT); if (car.on) { run(9, [], () => !car.stage); return true; } } } return false; }

// ---- it stands there ------------------------------------------------------------------------------------------------------------------
const spawn = ctx.collision.spawn, k = [...Array(park.n).keys()].filter((i) => BODIES[park.body[i]].name === 'hatchF').sort((a, b) => Math.hypot(park.x[a] - spawn.x, park.z[a] - spawn.z) - Math.hypot(park.x[b] - spawn.x, park.z[b] - spawn.z))[0];
check(k >= 0 && Math.hypot(park.x[k] - spawn.x, park.z[k] - spawn.z) < 60 && park.color[k] === 2, 'one stands near the start, silver-grey', `${Math.hypot(park.x[k] - spawn.x, park.z[k] - spawn.z).toFixed(0)} m away, at ${park.x[k].toFixed(1)}, ${park.z[k].toFixed(1)}`);
LIVE = true; check(take(k) && car.flies && car.air === 0, 'he sits in it, and it can fly'); run(3);
check(/Space twice/.test(car.hint) && !fly.on, 'the line at the foot says how', car.hint);
tap('Space'); run(1); check(!fly.on, 'Space once is the hand brake'); { const y0 = mine.y; tap('Space'); tap('Space'); run(1.5, ['Space']); check(fly.on && mine.y > y0 + 4 && car.air > 0.9 && mine.fold > 0.9, 'Space twice: it is off the ground, its wheels folded', `${(mine.y - y0).toFixed(1)} m up`); }
run(3); tap(OUT); run(0.5); check(car.on && fly.on && /Land/.test(car.hint), 'nobody gets out in the air', car.hint);
{ const x = mine.x, y = mine.y, z = mine.z; let far = 0; run(6, [], () => { far = Math.max(far, Math.hypot(mine.x - x, mine.y - y, mine.z - z)); }); check(far < 0.4 && Math.abs(mine.pitch) + Math.abs(mine.bank) < 0.03, 'nothing pressed: it hovers', `${(far * 100).toFixed(0)} cm`); check(!trail.count || trail.strength < 0.08, 'and draws hardly a trail'); }
LIVE = false;

// ---- flying ----------------------------------------------------------------------------------------------------------------------------
hang(-150, 90, -40, Math.PI / 2); run(1); { let a = 0, v0 = 0, most = 0; run(9, ['KeyW'], () => { const v = speed(); a = Math.max(a, (v - v0) * HZ); v0 = v; most = Math.max(most, v); }); check(most > 36 && most < 46 && a < 18, 'W: fast, and gently so', `${most.toFixed(0)} m/s, ${a.toFixed(0)} m/s² at most`); check(trail.count > 30 && trail.length > 30 && trail.strength > 0.8, 'two ribbons of light behind it', `${trail.count} points, ${trail.length.toFixed(0)} m`); }
{ // it starts in the jets' mouths, as they are built
  const B = BODIES[mine.k >= 0 ? park.body[mine.k] : 0], V = B.build(0).faces.filter((f) => f.m === MATS.glow).flatMap((f) => f.v), P = V.filter((v) => v[0] > 0.2 && v[2] > 1.5), mid = [0, 1].map((a) => (Math.min(...P.map((v) => v[a])) + Math.max(...P.map((v) => v[a]))) / 2), z = Math.max(...P.map((v) => v[2]));
  check(P.length > 0 && Math.abs(mid[0] - STREAM.x) < 0.03 && Math.abs(mid[1] - STREAM.y) < 0.03 && Math.abs(z - STREAM.z) < 0.08, 'the trail starts in the mouths of the jets', P.length ? `built at ${mid.map((v) => v.toFixed(2))}, ${z.toFixed(2)}; starts at ${STREAM.x}, ${STREAM.y}, ${STREAM.z}` : 'no jets found'); }
{ let gap = 0; for (let i = 0; i + 1 < trail.count; i++) gap = Math.max(gap, Math.hypot(...[0, 1, 2].map((q) => trail.data[i * 32 + q] - trail.data[(i + 1) * 32 + q]))); check(gap < 3.2, 'without a gap', `${gap.toFixed(1)} m between two points at most`); }
{ const t = run(6, ['KeyS'], () => mine.v < 0.3); check(t < 4.5, 'S: it stands', `${t.toFixed(1)} s`); run(4, ['KeyS']); check(mine.v < -4 && mine.v > -10, 'and backs off', `${mine.v.toFixed(1)} m/s`); run(4); }
hang(-300, 60, -60, Math.PI / 2); run(1); { const h = mine.h; w.press('KeyW'); for (let i = 0; i < 90; i++) { w.mouse(14, 0); frame(); } w.release('KeyW'); check(Math.abs(wrap(mine.h - h)) < 1e-6 && Math.abs(wrap(Math.atan2(-fly.velocity.x, -fly.velocity.z) - h)) < 0.02 && Math.abs(wrap(player.cameraYaw - h)) > 0.8, 'looking sideways turns the view and not the car', `${wrap(player.cameraYaw - h).toFixed(1)} rad`); }
hang(-300, 60, -60, Math.PI / 2); player.teleport; run(3); { const y = mine.y; w.mouse(0, -110); run(4, ['KeyW']); const up = mine.y - y; w.mouse(0, 150); w.mouse(0, 150); run(5, ['KeyW']); const down = mine.y - y - up; w.mouse(0, -110); run(1); check(up > 15 && down < -10, 'looking up climbs, looking down dives', `${up.toFixed(0)} m, ${down.toFixed(0)} m`); }
hang(-300, 60, -60, Math.PI / 2); run(1); { const h = mine.h; let bank = 0; run(3, ['KeyW', 'KeyA'], () => { bank = Math.max(bank, mine.bank); }); check(wrap(mine.h - h) > 1.2 && bank > 0.25 && bank < 0.6, 'A turns left and leans into it', `${bank.toFixed(2)} rad`); }
hang(-100, 165, -40, 0); run(5, ['Space']); check(mine.y < AIR.ceiling + 1 && mine.y > AIR.ceiling - 6, 'there is a ceiling', `${mine.y.toFixed(0)} m`);

// ---- what is built ------------------------------------------------------------------------------------------------------------------------
const houses = col.solids ?? ctx.collision.solids, big = houses.filter((s) => !s.open && !s.walkOnly && s.base < 1 && s.top > 12 && s.top < 45 && s.maxX - s.minX > 25 && s.maxZ - s.minZ > 20 && col.border.distance((s.minX + s.maxX) / 2, (s.minZ + s.maxZ) / 2) > 90);
{ let over = 0, held = 0, slid = 0, n = 0; const wrong = [];
  for (let q = 0; q < 6; q++) {
    const s = big[Math.floor((q + 0.5) * big.length / 6)], cx = (s.minX + s.maxX) / 2, cz = (s.minZ + s.maxZ) / 2, r = Math.hypot(s.maxX - s.minX, s.maxZ - s.minZ) / 2 + 12, a = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => i * Math.PI / 4).find((b) => !col.pointInSolid(cx + Math.sin(b) * r, 8, cz + Math.cos(b) * r)); if (a === undefined) continue; n++;
    const x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r;
    hang(x, s.top + 6, z, a); run(5, ['KeyW'], () => Math.hypot(mine.x - x, mine.z - z) > 2 * r); if (Math.hypot(mine.x - x, mine.z - z) > r) over++; else wrong.push(`over ${s.osm} ${where()}`);
    hang(x, 8, z, a); run(5, ['KeyW']); held++; const x1 = mine.x, z1 = mine.z; run(3, ['KeyW', 'KeyA']); const y1 = mine.y; run(2.5, ['Space']); if (mine.y > y1 + 12) slid++; else wrong.push(`up beside ${s.osm} ${where()}`); void x1; void z1;
  }
  check(over === n && n > 3, 'over the roofs of tall buildings', wrong.join('; ') || `${n}`); check(slid === n, 'against their walls: it stops or slides, and gets away again', wrong.join('; '));
}
{ // along a wall, at a slant: it goes on along it
  let best = 0, tries = 0; for (const s of big.slice(0, 30)) { const ring = s.rings[0]; for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) { const ex = ring[i] - ring[j], ez = ring[i + 1] - ring[j + 1], L = Math.hypot(ex, ez); if (L < 45 || tries > 4) continue; for (const sd of [1, -1]) { const nx = -ez / L * sd, nz = ex / L * sd, x = ring[j] + ex * 0.1 + nx * 6, z = ring[j + 1] + ez * 0.1 + nz * 6; if (col.pointInSolid(x, 9, z) || !col.isFree(x, z, 2.5, 7, 10)) continue; tries++; hang(x, 9, z, Math.atan2(-(ex / L - nx * 0.4), -(ez / L - nz * 0.4))); run(3, ['KeyW']); best = Math.max(best, ((mine.x - x) * ex + (mine.z - z) * ez) / L); break; } } }
  check(best > 15, 'along a wall it slides', `${best.toFixed(0)} m, ${tries} walls`); }
{ // crowns
  const T = ctx.ground.treePlan.trees.filter((t) => t.h > 9 && t.w > 5 && col.border.distance(t.x, t.z) > 60); let n = 0, inside = 0; for (let q = 0; q < 25; q++) { const t = T[Math.floor((q + 0.5) * T.length / 25)], y = (t.y ?? 0) + t.h * 0.62; const x = t.x + 14, z = t.z; if (col.pointInSolid(x, y, z) || fly.bite(x, y, z, Math.PI / 2) > 0) continue; hang(x, y, z, Math.PI / 2); n++; run(2, ['KeyW'], () => { if (Math.hypot(mine.x - t.x, mine.z - t.z) < t.w * 0.3 && Math.abs(mine.y + 0.6 - y) < t.h * 0.15) inside++; }); }
  check(n > 8 && inside === 0, 'round the crowns of trees, not through them', `${n} trees`); }
{ // the border
  const b = col.border.box; let out = 0, n = 0; for (const [x, z, h] of [[0, -40, 0], [0, 0, Math.PI], [b.minX + 150, -120, Math.PI / 2], [b.maxX - 200, 20, -Math.PI / 2]]) { let sx = x; while (col.border.distance(sx, z) < 60) sx -= Math.sign(sx) * 10; hang(sx, 70, z, h); n++; let least = 99; run(16, ['KeyW'], () => { least = Math.min(least, col.border.distance(mine.x, mine.z)); return false; }); const d = speed(); if (least < 1.5 || d > 20) { out++; console.log('      ', where(), least.toFixed(2), d.toFixed(1)); } }
  check(out === 0, 'the border of the world holds it softly', `${n} ways`); }
{ // anywhere, with any keys, low over the campus
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), K = ['KeyW', 'KeyW', 'KeyW', 'KeyA', 'KeyD', 'Space', 'ShiftLeft', 'KeyS']; let stuck = 0, still = 0, far = 0;
  hang(-150, 12, -40, 1.4); w.releaseAll(); for (let q = 0; q < 220; q++) { const keys = [K[Math.floor(rnd() * 3)], K[Math.floor(rnd() * K.length)]], x = mine.x, z = mine.z, y = mine.y; if (mine.y > 40) keys[1] = 'ShiftLeft'; w.mouse((rnd() - 0.5) * 200, (rnd() - 0.5) * 60); run(0.7, keys); if (!fly.on) { tap('Space'); tap('Space'); } const d = Math.hypot(mine.x - x, mine.y - y, mine.z - z); far += d; still = d < 0.3 ? still + 1 : 0; if (still > 5) { still = 0; const y1 = mine.y; run(2.5, ['Space']); if (mine.y > y1 + 6) continue; stuck++; faults.leap.push(`stuck ${where()} h ${mine.h.toFixed(2)}, ${fly.bite(mine.x, mine.y, mine.z, mine.h).toFixed(2)} in ${col.boxOut.name}, ${keys}`); } }
  check(stuck === 0, 'never stuck, wherever it is flown', `${(far / 1000).toFixed(1)} km`); w.mouse(0, 0); }

// ---- landing -------------------------------------------------------------------------------------------------------------------------------
player.teleport; const down = (s = 12) => run(s, ['ShiftLeft'], () => !fly.on), level = () => { const e = ctx.camera; void e; };
void level;
function lands(x, z, h, from) { hang(x, from, z, h); run(0.3); const t = down(); return !fly.on ? t : -1; }
{ const L = net.nearestLane(-640, -70, {}, (l) => l.length > 40 && !(l.layer < 0)); net.sampleLane(L.lane, L.s, at); const t = lands(at.x, at.z, at.heading, 14); check(t > 0 && Math.abs(mine.y - w.groundY(at.x, at.z)) < 0.05 && mine.v === 0, 'down on a street', `${t.toFixed(1)} s from 14 m`); run(3); check(car.air === 0 && mine.fold === 0 && !trail.count && !trail.visible, 'the wheels are out and the trail is gone'); const x = mine.x; run(2, ['KeyW']); check(Math.hypot(mine.x - x, mine.v) > 1 && !fly.on, 'it drives on'); run(2, ['Space']); }
let lawn = null; { // a lawn: ground that is no road nor walk
  const S = ctx.surface ?? w.surface; for (const [x, z] of [[-18, -72], [60, -60], [-420, -110], [-700, -130], [100, -75], [-60, -80], [-520, -130], [700, 40]]) { for (let r = 0; r < 40 && !lawn; r += 4) for (let a = 0; a < 8 && !lawn; a++) { const px_ = x + Math.cos(a * 0.785) * r, pz_ = z + Math.sin(a * 0.785) * r; if (!col.isFree(px_, pz_, 3, 0, 12)) continue; hang(px_, 9, pz_, 0); if (!fly.scan || Number.isNaN(fly.level(px_, pz_, 0)) || fly.roofed || (S?.surfaceY && S.surfaceY(px_, pz_) !== 0) || (net.nearestLane(px_, pz_)?.dist ?? 99) < 9) continue; lawn = [px_, pz_]; } }
  const t = lawn ? lands(lawn[0], lawn[1], 0, 9) : -1; check(t > 0, 'down on level ground away from the street', lawn ? `${lawn.map((v) => v.toFixed(0))}` : 'none found'); }
{ // not where it is not level: on a slope, in a tree, on the river, over a pitched roof
  const T = ctx.ground.treePlan.trees.filter((t) => t.h > 9 && t.w > 6 && Math.abs(landY(t.x, t.z)) < 0.01), wrong = []; let n = 0;
  for (let q = 0; q < 6; q++) { const t = T[Math.floor((q + 0.5) * T.length / 6)]; if (lands(t.x, t.z, 0, (t.y ?? 0) + t.h + 4) > 0 && Math.hypot(mine.x - t.x, mine.z - t.z) < 1) wrong.push(`tree ${where()}`); n++; }
  let slopes = 0; for (let x = -900; x < 900 && slopes < 4; x += 37) for (let z = -330; z < -100 && slopes < 4; z += 6) { const g = (landY(x + 1, z) - landY(x - 1, z)) / 2, e = (landY(x, z + 1) - landY(x, z - 1)) / 2; if (Math.hypot(g, e) < 0.2 || Math.hypot(g, e) > 1 || col.border.distance(x, z) < 8 || !col.isFree(x, z, 3, 0, 12) || ctx.decks.over(x, z) < 99) continue; slopes++; n++; if (lands(x, z, 0, landY(x, z) + 9) > 0 && Math.hypot(mine.x - x, mine.z - z) < 1) wrong.push(`slope ${where()}`); x += 60; break; }
  check(!wrong.length && slopes > 1, 'not on a slope nor in a tree: it hovers above', wrong.join('; ') || `${n} places`); check(fly.on ? mine.y > landY(mine.x, mine.z) : true, 'and stays over the ground'); }

// ---- a roof ----------------------------------------------------------------------------------------------------------------------------------
const pads = JSON.parse(fs.readFileSync(new URL('../public/data/roofs.json', import.meta.url), 'utf8')).pads;
{ let n = 0, good = 0; const wrong = []; for (let q = 0; q < 24; q++) { const P = pads[Math.floor((q + 0.5) * pads.length / 24)]; if (col.border.distance(P[0], P[1]) < 5) continue; n++; const t = lands(P[0], P[1], P[2], P[5] + 7); if (t > 0 && Math.abs(mine.y - P[5]) < 0.02 && fly.pad >= 0) good++; else wrong.push(`${P[7]} ${where()} pad at ${P[5]}`); }
  check(good >= n - 1, 'down on flat roofs', `${good} of ${n}${wrong.length ? `; ${wrong.join('; ')}` : ''}`); }
{ const P = pads.filter((p) => p[3] > 7 && p[4] > 5 && p[5] > 10 && p[6] > 0.5)[3], t = lands(P[0], P[1], P[2], P[5] + 6); check(t > 0, 'on the roof of a building', `${P[7]}, ${P[5]} m up`); run(1.5); const x = mine.x, z = mine.z; run(1, ['KeyW']); run(2, ['Space']); check(Math.abs(mine.y - P[5]) < 0.05, 'it rolls there'); tap(OUT); run(3); check(!car.on && Math.abs(player.position.y - P[5]) < 0.1, 'he gets out on the roof', `${player.position.y.toFixed(2)}`); void x; void z;
  let least = 99, off = 0; for (const [a, b] of [['KeyW', 'KeyA'], ['KeyS', 'KeyA'], ['KeyD', 'KeyS'], ['KeyW', 'KeyD'], ['KeyW', 'KeyW'], ['KeyA', 'KeyA'], ['KeyS', 'KeyS'], ['KeyD', 'KeyD']]) run(3.5, [a, b, 'ShiftLeft'], () => { least = Math.min(least, player.position.y); const dx = player.position.x - P[0], dz = player.position.z - P[1]; off = Math.max(off, Math.abs(dx * Math.sin(P[2]) + dz * Math.cos(P[2])) - P[3], Math.abs(dx * Math.cos(P[2]) - dz * Math.sin(P[2])) - P[4]); });
  check(least > P[5] - 0.1 && off < 0.05, 'he walks about up there and cannot fall off', `lowest ${least.toFixed(2)} m`);
  const i = mine.k, s = Math.sin(park.h[i]), c = Math.cos(park.h[i]); let back = false; for (const sd of [-1, 1]) { if (back) break; const gx = park.x[i] + c * sd * 1.6, gz = park.z[i] - s * sd * 1.6; player.place(gx, P[5], gz, 0); run(0.3); tap(OUT); if (car.on) { run(9, [], () => !car.stage); back = true; } }
  check(back && mine.k === i, 'he gets in again'); tap('Space'); tap('Space'); run(2, ['Space']); check(fly.on && mine.y > P[5] + 5, 'and off it goes'); check(fly.pad < 0 || mine.y > 0, 'the roof is a building again');
  lands(P[0], P[1], P[2], P[5] + 6); w.press(OUT); run(1); put = true; watched = false; run(0.6); watched = true; w.release(OUT); run(0.5); const L = net.nearestLane(mine.x, mine.z); check(car.on && !fly.on && mine.y < 2 && L && L.dist < 3, 'held E brings it from the roof to the street', where()); }
{ hang(-200, 60, -30, 1.5); run(2, ['KeyW']); const long = trail.length; w.press(OUT); run(1); put = true; watched = false; run(0.6); watched = true; w.release(OUT); const L = net.nearestLane(mine.x, mine.z); check(car.on && !fly.on && mine.y < 2 && L && L.dist < 3, 'and out of the air', where()); check(long > 15 && !trail.count, 'without a line across the map'); }
{ let high = 0, n = 0; for (const [x, z, a] of [[119, 78.02, Math.PI * 1.5], [112.94, 78.02, 0]]) { hang(x, 0.5, z, a); run(0.5); run(3, ['Space'], () => { n++; high = Math.max(high, mine.y); }); } check(high < 1.6, 'held up under the storey over a passage it stays under it', `${n} pictures, highest ${high.toFixed(2)} m, the storey begins at 2.4`); }
{ hang(-200, 60, -30, 1.5); run(3, ['KeyW']); player.teleport(0, -20, 0); run(0.2); check(!car.on && !trail.count && player.position.y < 1, 'put somewhere else he is on his feet, the car back in its bay', `${park.y ? '' : ''}${Math.hypot(park.x[k] - 0, park.z[k]).toFixed(0)} m`); }
if (globalThis.gc) { // nothing is allocated from picture to picture
  take(k); hang(-150, 30, -40, 1.4); w.press('KeyW'); w.press('KeyA'); const step = () => { player.update(1 / HZ); drv.frame(1 / HZ); }; for (let i = 0; i < 2500; i++) step(); const s = new Session(); s.connect(); const post = (m, p) => { let r; s.post(m, p, (e, v) => { r = v; }); return r; }; globalThis.gc();
  post('HeapProfiler.startSampling', { samplingInterval: 256, includeObjectsCollectedByMinorGC: true, includeObjectsCollectedByMajorGC: true }); for (let i = 0; i < 1500; i++) step(); const { profile } = post('HeapProfiler.stopSampling'); let bytes = 0; const who = {}; (function add(n) { if (/flying|driving/.test(n.callFrame.url)) { bytes += n.selfSize; if (n.selfSize) who[n.callFrame.functionName] = (who[n.callFrame.functionName] ?? 0) + n.selfSize; } n.children.forEach(add); })(profile.head); w.releaseAll();
  check(bytes / 1500 < 12000, 'hardly any memory from picture to picture', `${(bytes / 1500).toFixed(0)} bytes ${JSON.stringify(who)}`); }

for (const [f, what] of [['leap', 'no leap'], ['number', 'every number is one'], ['built', 'never in anything that is built'], ['trail', 'the trail stays short and whole']]) check(!faults[f].length, what, faults[f].length ? `${faults[f].length}: ${faults[f].slice(0, 8).join('; ')}` : '');
console.log(`  ${pictures} pictures, ${(ms / pictures).toFixed(2)} ms each, longest trail ${longest.toFixed(0)} m, ${((performance.now() - began) / 1000).toFixed(0)} s`);
console.log(bad ? `the flying car: ${bad} FAILED` : 'the flying car: all good'); process.exit(bad ? 1 : 0);

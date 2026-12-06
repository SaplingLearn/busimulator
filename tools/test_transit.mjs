// Green Line B branch tests (src/transit-data.js, src/transit-schedule.js and their use of
// src/collision.js and src/ground.js). Plain node, run by `npm test` after test_collision.mjs.
//
//   node tools/test_transit.mjs
//
//   1. the B branch is found in ground.json: two main tracks from the portal to the west edge of
//      the map, the portal between Kenmore and Blandford Street, every stop on the line
//   2. stops and platforms: in order, long enough, clear of every crossing and of the open cut
//   3. the schedule's built-in line (B_BRANCH_LINE) matches what the layout measures
//   4. the schedule: deterministic, headway, speed and acceleration limits, dwell, no overtaking
//   5. collision: windscreens and platform back fences stop the player; crossings and the
//      reservation fence between stops do not
//   6. ground.js leaves the B branch rails to transit.js and still draws every other rail line
// Exit code 1 if any check fails.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildTransitLayout, identifyBBranch, STOPS, KENMORE_LNGLAT, DIMS } from '../src/transit-data.js';
import { trainsAt, stopTimes, planTrip, B_BRANCH_LINE, SERVICE } from '../src/transit-schedule.js';
import { buildCollision, SPAWN_LNGLAT } from '../src/collision.js';
import { toWorld } from '../src/frame.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
let failures = 0;
function check(ok, label, detail = '') {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? `  (${detail})` : ''}`);
  if (!ok) failures++;
}
const f1 = (v) => v.toFixed(1);

const ground = readJson('public/data/ground.json');
const L = buildTransitLayout(ground);

console.log('\n1. the B branch in ground.json');
{
  const id = identifyBBranch(ground);
  check(id.wb.length > 0 && id.eb.length > 0 && id.wb.every((i) => !id.eb.includes(i)), 'two separate main tracks', `outbound rails ${id.wb.join(',')}, inbound ${id.eb.join(',')}, extra ${id.extras.join(',')}`);
  const lastW = id.wbPts.length - 2, lastE = id.ebPts.length - 2;
  check(Math.abs(id.wbPts[lastW] - ground.bounds.minX) < 1 && Math.abs(id.ebPts[lastE] - ground.bounds.minX) < 1, 'both run to the west edge of the map');
  const [kx] = toWorld(...KENMORE_LNGLAT), [bx] = toWorld(...STOPS[0].lnglat);
  check(L.portal.x > bx && L.portal.x < kx, 'the portal lies between Blandford Street and Kenmore', `portal x ${f1(L.portal.x)}, Blandford ${f1(bx)}, Kenmore ${f1(kx)}; lng/lat ${L.portal.lnglat.map((v) => v.toFixed(6)).join(', ')}`);
  check(L.length > 2000, 'line length', `${f1(L.length)} m`);
  let maxH = 0, minH = Infinity;
  for (let s = 0; s <= L.length; s += 5) { const h = L.at(s).h; maxH = Math.max(maxH, h); minH = Math.min(minH, h); }
  check(minH > 1.3 && maxH < 3.5, 'track centres 2.6 to 7 m apart everywhere', `half spacing ${minH.toFixed(2)} .. ${maxH.toFixed(2)} m`);
  const others = ground.rails.length - id.ids.size;
  check(others > 40, 'most rail lines are not the B branch (commuter rail etc.)', `${id.ids.size} B branch, ${others} other`);
}

console.log('\n2. stops and platforms');
{
  let prev = -Infinity, ok = true;
  for (const st of L.stops) {
    const inGap = L.gaps.some((g) => g.s0 < st.s1 && g.s1 > st.s0);
    check(!inGap && st.s0 > DIMS.cutLength && st.s1 - st.s0 >= 50 && st.s0 > prev && st.offLine < 8,
      `${st.name}: platform clear of crossings and the cut`, `published stop ${f1(st.offLine)} m off the centre line; platforms s ${f1(st.s0)}..${f1(st.s1)} (${f1(st.s1 - st.s0)} m)`);
    ok &&= st.s0 > prev;
    prev = st.s1;
  }
  check(ok, 'stops are in order east to west, not overlapping');
  check(L.gaps.length >= 10, 'crossings found (roads and mapped paths)', `${L.gaps.length} gaps`);
  check(L.fences.every(([a, b]) => !L.gaps.some((g) => g.s0 < b - 1e-6 && g.s1 > a + 1e-6)), 'the reservation fence opens at every crossing');
}

console.log('\n3. the schedule\'s line matches the layout');
{
  check(Math.abs(B_BRANCH_LINE.length - L.length) < 0.5, 'length', `${B_BRANCH_LINE.length} vs ${f1(L.length)}`);
  const worst = Math.max(...L.stops.map((st, i) => Math.abs(st.s - B_BRANCH_LINE.stops[i].s) + (st.id === B_BRANCH_LINE.stops[i].id ? 0 : 1e9)));
  check(worst < 0.5, 'stopping points (platform middles)', `largest difference ${worst.toFixed(2)} m`);
}

console.log('\n4. schedule');
{
  const a = JSON.stringify(trainsAt(1765000123.25)), b = JSON.stringify(trainsAt(1765000123.25));
  check(a === b, 'same clock value, same answer');
  const st = stopTimes();
  check(st.outbound.stops.length === 5 && st.inbound.stops.length === 5, 'every trip stops five times', `trip ${f1(st.outbound.duration)} s each way`);
  check(st.outbound.stops.every((x) => Math.abs(x.depart - x.arrive - SERVICE.dwell) < 1e-9), 'dwell 20 s');
  // sample a long stretch of time at a fine step and follow each train
  const dt = 0.25, T0 = 1765000000;
  const seen = new Map();
  let maxV = 0, maxA = 0, overtakes = 0, jumps = 0, minGap = Infinity, starts = { 1: new Set(), [-1]: new Set() };
  for (let t = T0; t < T0 + 3600; t += dt) {
    const trains = trainsAt(t);
    for (const tr of trains) {
      maxV = Math.max(maxV, tr.v);
      const p = seen.get(tr.id);
      if (p) {
        const v = (tr.s - p.s) / dt * tr.dir;
        if (v < -1e-6 || v > SERVICE.cruise + 1e-6) jumps++;
        if (p.v != null) maxA = Math.max(maxA, Math.abs(v - p.v) / dt);
        seen.set(tr.id, { s: tr.s, v });
      } else {
        seen.set(tr.id, { s: tr.s, v: null });
        starts[tr.dir].add(tr.id);
      }
      if (tr.dwelling) {
        const stop = B_BRANCH_LINE.stops.find((x) => x.id === tr.stop);
        if (Math.abs(stop.s - tr.s) > 1e-6) overtakes += 1e6; // dwelling away from its stop
      }
    }
    for (const dir of [1, -1]) {
      const ss = trains.filter((x) => x.dir === dir).map((x) => x.s).sort((p, q) => p - q);
      for (let i = 1; i < ss.length; i++) minGap = Math.min(minGap, ss[i] - ss[i - 1]);
    }
  }
  check(maxV <= SERVICE.cruise + 1e-9 && jumps === 0, 'never faster than cruise, never backwards', `top speed ${maxV.toFixed(2)} m/s`);
  check(maxA <= Math.max(SERVICE.accel, SERVICE.decel) + 0.3, 'acceleration and braking about 1 m/s2 (finite differences)', `largest ${maxA.toFixed(2)} m/s2`);
  check(overtakes === 0, 'a dwelling train stands exactly at its stop');
  check(minGap > 600, 'trains in the same direction stay far apart', `closest ${f1(minGap)} m`);
  check(starts[1].size >= 9 && starts[1].size <= 12 && starts[-1].size >= 9 && starts[-1].size <= 12, 'about one train every 6 minutes each way', `in an hour: ${starts[1].size} outbound, ${starts[-1].size} inbound seen`);
  const trip = planTrip([100, 200], 400);
  const end = trip.pieces[trip.pieces.length - 1];
  check(Math.abs(end.d0 + end.v0 * end.dur + 0.5 * end.a * end.dur * end.dur - 400) < 1e-6, 'a planned trip ends exactly at its end');
  const ex = trainsAt(118);
  console.log(`  example: trainsAt(118) = ${JSON.stringify(ex.map((t) => ({ ...t, s: +t.s.toFixed(1), v: +t.v.toFixed(2) })))}`);
}

console.log('\n5. collision');
{
  const col = buildCollision({ models: readJson('public/data/building-models.json'), footprints: readJson('public/data/building-footprints.json'), river: readJson('public/data/river.json') });
  col.setBounds(ground.bounds);
  const n = col.addWalls(L.walls, 'transit');
  check(n === L.walls.length && n > 0, 'walls added', `${n} segments`);
  const R = 0.35;
  const q = {};
  const pt = (s, lat) => { L.at(s, q); const k = 1 / (q.h || 1); return [q.x + q.ox * k * lat, q.z + q.oz * k * lat]; };
  const backD = DIMS.platformEdge + DIMS.platformWidth;
  let blockedScreens = 0, blockedFences = 0, freeGaps = 0, freeFence = 0, total = 0;
  for (const st of L.stops) {
    for (const side of [1, -1]) {
      total++;
      const H = L.at(st.s).h;
      // from the road behind the shelter toward the track, through the middle of the shelter
      const [ax, az] = pt(st.s + 1.3, side * (H + backD + 2)), [bx, bz] = pt(st.s + 1.3, side * (H + backD - 1.2));
      if (col.move(ax, az, bx, bz, R).hit) blockedScreens++;
      // through the back fence away from the shelter
      const sf = st.s0 + (st.shelter.s0 - st.s0) / 2;
      const [cx, cz] = pt(sf, side * (H + backD + 2)), [dx, dz] = pt(sf, side * (H + 2.5));
      if (col.move(cx, cz, dx, dz, R).hit) blockedFences++;
    }
  }
  check(blockedScreens === total, 'shelter windscreens stop the player', `${blockedScreens}/${total}`);
  check(blockedFences === total, 'platform back fences stop the player', `${blockedFences}/${total}`);
  // straight across the whole reservation at every crossing gap, and between stops
  let gapsTried = 0;
  for (const g of L.gaps) {
    if (g.s0 < DIMS.cutLength || g.s1 > L.length - 5) continue;
    gapsTried++;
    const s = (g.s0 + g.s1) / 2, H = L.at(s).h;
    const [ax, az] = pt(s, H + 6), [bx, bz] = pt(s, -(H + 6));
    if (!col.move(ax, az, bx, bz, R).hit) freeGaps++;
  }
  check(freeGaps === gapsTried, 'every crossing is walkable across the tracks', `${freeGaps}/${gapsTried}`);
  let fenceTried = 0;
  for (const [a, b] of L.fences) {
    if (b - a < 20) continue;
    fenceTried++;
    const s = (a + b) / 2, H = L.at(s).h;
    const [ax, az] = pt(s, H + 5), [bx, bz] = pt(s, -(H + 5));
    if (!col.move(ax, az, bx, bz, R).hit) freeFence++;
  }
  check(freeFence === fenceTried, 'the reservation fence between stops does not collide', `${freeFence}/${fenceTried}`);
  const [sx, sz] = toWorld(...SPAWN_LNGLAT);
  check(col.isFree(sx, sz, R), 'the spawn is still free');
}

console.log('\n6. ground.js');
{
  let buildGround;
  try { ({ buildGround } = await import('../src/ground.js')); } catch (err) { console.log(`  (skipped: ${err.message})`); }
  if (buildGround) {
    const ids = identifyBBranch(ground).ids;
    const all = buildGround(ground, null), without = buildGround(ground, null, { omitRails: () => ids });
    check(without.stats.triangles < all.stats.triangles, 'omitRails removes the B branch rails from the ground mesh', `${all.stats.triangles - without.stats.triangles} triangles fewer`);
    const otherOnly = { ...ground, rails: ground.rails.filter((_, i) => !ids.has(i)) };
    const ref = buildGround(otherOnly, null);
    check(ref.stats.triangles === without.stats.triangles, 'and draws every other rail line exactly as before');
  }
}

console.log(failures ? `\n${failures} CHECK(S) FAILED` : '\nall checks passed');
process.exit(failures ? 1 : 0);

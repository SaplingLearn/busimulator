// Green Line B branch tests (src/transit-data.js, src/transit-schedule.js and their use of
// src/collision.js and src/ground.js). Plain node, run by `npm test` after test_collision.mjs.
//
//   node tools/test_transit.mjs
//
//   1. the B branch is found in ground.json: two main tracks from the portal to the west edge of
//      the map, the portal between Kenmore and Blandford Street, every stop on the line
//   2. stops and platforms: in order, long enough, clear of every crossing and of the open cut;
//      each stop built to its own design (STOP_DESIGN); the barrier stretches
//   3. the schedule's built-in line (B_BRANCH_LINE) matches what the layout measures, slow
//      zones included
//   4. the schedule: deterministic, headway, speed limits (cruise between stops, the restricted
//      speed through crossings and along platforms), acceleration, dwell, no overtaking
//   5. collision: windscreens, platform back fences / railings / barriers and the reservation
//      fence or barrier stop the player; every crossing is open
//   6. ground.js leaves the B branch rails to transit.js and still draws every other rail line
// Exit code 1 if any check fails.

import fs from 'node:fs';
import path from 'node:path';
import { Color } from 'three';
import { fileURLToPath } from 'node:url';
import { buildTransitLayout, identifyBBranch, STOPS, STOP_DESIGN, KENMORE_LNGLAT, DIMS } from '../src/transit-data.js';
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
    check(!inGap && st.s0 > DIMS.cutLength && st.s1 - st.s0 >= (st.id === 'packards' ? 30 : 50) && st.s0 > prev && st.offLine < 8,
      `${st.name}: platform clear of crossings and the cut`, `published stop ${f1(st.offLine)} m off the centre line; platforms s ${f1(st.s0)}..${f1(st.s1)} (${f1(st.s1 - st.s0)} m)`);
    ok &&= st.s0 > prev;
    prev = st.s1;
  }
  check(ok, 'stops are in order east to west, not overlapping');
  check(L.gaps.length >= 10, 'crossings found (roads and mapped paths)', `${L.gaps.length} gaps`);
  check(L.fences.every(([a, b]) => !L.gaps.some((g) => g.s0 < b - 1e-6 && g.s1 > a + 1e-6)), 'the reservation fence opens at every crossing');
  check(L.barriers.every((r) => !L.gaps.some((g) => g.s0 < r.s1 - 1e-6 && g.s1 > r.s0 + 1e-6) && !L.stops.some((st) => st.s0 < r.s1 - 1e-6 && st.s1 > r.s0 + 1e-6)), 'every barrier run opens at crossings and stops at platforms');
  check(L.stops.length === 6 && L.stops[5].id === 'packards' && L.stops[5].s0 > L.fenceEnd, "Packard's Corner is the sixth stop, west of the chain link", `s ${f1(L.stops[5].s0)}..${f1(L.stops[5].s1)}, chain link ends ${f1(L.fenceEnd)}`);
  // the edge of the reservation changes five times (docs/streets/central.md section 3, west.md section 1)
  const fence = L.barriers.filter((r) => r.kind === 'fence'), jersey = L.barriers.filter((r) => r.kind === 'jersey'), at = (id) => L.stops.find((st) => st.id === id);
  const styles = (from, to, side) => [...new Set(L.edges.filter((e) => e.s0 >= from && e.s1 <= to && e.side === side && e.s1 - e.s0 > 12).map((e) => e.style ?? 'open'))].join();
  const bridge = L.middle.find((m) => m.style === 'tall')?.s0 ?? 0;
  check(styles(at('blandford').s1, at('bu-east').s0, 1) === 'rust' && styles(at('bu-east').s1, at('bu-central').s0, -1) === 'picket' && styles(at('bu-central').s1, at('bu-central').s1 + 140, 1) === 'greypicket' && styles(at('bu-central').s1 + 140, bridge, -1) === 'black' && styles(at('bu-central').s1 + 140, bridge, 1) === 'open' && [1, -1].every((side) => styles(bridge, L.fenceEnd, side) === 'open,black'),
    'five kinds of edge, east to west: rust, picket, grey picket, black on the south only, open but for the walks up to the platforms', `${fence.length} fenced runs`);
  check(fence.every((r) => r.s1 <= L.fenceEnd + 1e-6 && r.s1 - r.s0 > 1), 'no fence west of the crossover, none on the little islands between two crossings');
  const tall = L.middle.filter((m) => m.style === 'tall').reduce((a, m) => a + m.s1 - m.s0, 0);
  check(tall > 700 && L.middle.every((m) => !L.gaps.some((g) => g.s0 < m.s1 - 1e-6 && g.s1 > m.s0 + 1e-6)), 'a fence between the tracks west of the bridge, at Blandford Street and BU Central, open at every crossing', `${f1(tall)} m tall, ${L.middle.length} runs`);
  check(jersey.length > 0 && jersey.every((r) => r.s0 >= L.fenceEnd - 1e-6) && jersey.some((r) => r.side === 1) && jersey.some((r) => r.side === -1) && !jersey.some((r) => r.side === 1 && r.s0 > L.gaps.find((g) => g.s0 > L.fenceEnd).s0), "Packard's Corner: jersey barriers on both sides up to the junction, inbound only beyond it", `${jersey.length} runs, ${f1(jersey.reduce((a, r) => a + r.s1 - r.s0, 0))} m`);
  const clear = Math.min(...L.middle.flatMap((m) => { const o = []; for (let s = m.s0; s <= m.s1; s += 2) o.push(L.at(s, {}).h); return o; }));
  check(clear > 2.65 / 2 + 0.08, 'the fence between the tracks is clear of the trains', `${(clear - 2.65 / 2).toFixed(2)} m at the least`);
  const lenOk = L.stops.every((st) => { const want = STOP_DESIGN[st.id].length; return st.s1 - st.s0 <= want + 1e-6 && (st.id === 'blandford' || st.id === 'packards' || Math.abs(st.s1 - st.s0 - want) < 1e-6); });
  check(lenOk, 'platform lengths per stop (BU East 79.5, BU Central 74.1, Amory and Babcock 68.6 m)', L.stops.map((st) => `${st.id} ${f1(st.s1 - st.s0)}`).join(', '));
  const hi = L.stops.filter((st) => Math.abs(st.height - (DIMS.railTop + 0.2)) < 1e-9).map((st) => st.id), low = L.stops.filter((st) => st.height <= DIMS.railTop).map((st) => st.id);
  check(hi.join() === 'bu-east,bu-central,amory,babcock' && low.join() === 'blandford,packards', 'platform heights: top of rail + 8 in, Blandford and Packard\'s low', `raised ${hi.join(' ')}; low ${low.join(' ')}`);
  const count = (id, kind, side) => L.stops.find((x) => x.id === id).shelters.filter((sh) => sh.kind === kind && sh.side === side).length;
  check(count('bu-central', 'redgreen', 1) === 2 && count('bu-central', 'redgreen', -1) === 2 && count('bu-east', 'canopy', 1) === 2 && count('blandford', 'bus', -1) === 2 && count('blandford', 'bus', 1) === 2 && count('amory', 'wavy', 1) === 1 && count('packards', 'dome', -1) === 1 && count('packards', 'dome', 1) === 0,
    'shelters per stop as surveyed');
  const shOk = L.stops.every((st) => st.shelters.every((sh) => sh.s0 >= st.s0 + st.ramp - 1e-6 && sh.s1 <= st.s1 - st.ramp + 1e-6));
  check(shOk, 'every shelter stands on the level part of its platform');
}

console.log('\n2b. bends, the walks to the platforms, past the edge of the map');
{
  const a = {}, b = {}; let worst = 0, at = 0, step = 0;
  for (let s = L.D.cutLength; s + 2 < L.outside - 2; s += 1) {
    L.at(s, a); L.at(s + 2, b); const t = Math.acos(Math.min(1, a.tx * b.tx + a.tz * b.tz)) * 180 / Math.PI; if (t > worst) { worst = t; at = s; }
    step = Math.max(step, Math.abs(b.y - a.y));
  }
  check(worst < 5, 'the rails bend, they have no kink', `${worst.toFixed(1)} degrees in 2 m at ${at.toFixed(0)}`);
  check(L.outside > L.length + 800 && step < 0.12, 'the line goes on past the edge of the map, without a step', `${(L.outside - L.length).toFixed(0)} m`);
  const net = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/roadnet.json'), 'utf8')).walk, bad = [];
  for (let k = 0; k < net.e.length; k += 4) { // nobody is led along the open track: beside it only on a paved walk behind its fence, over it only on a crossing
    const [i, j] = [net.e[k], net.e[k + 1]], ax = net.n[2 * i], az = net.n[2 * i + 1], bx = net.n[2 * j], bz = net.n[2 * j + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
    let m = 0;
    for (let q = 0; q <= n; q++) {
      const x = ax + (bx - ax) * q / n, z = az + (bz - az) * q / n, p = L.project(x, z); if (p.s < L.D.cutLength || p.s > L.length - 1) continue;
      L.at(p.s, a); const off = p.d - a.h, side = (x - a.x) * a.ox + (z - a.z) * a.oz > 0 ? 1 : -1;
      if (off > 2.9 || L.gaps.some((g) => p.s > g.s0 - 3.5 && p.s < g.s1 + 3.5) || L.stops.some((st) => p.s > st.s0 - 3.5 && p.s < st.s1 + 3.5)) continue;
      if (!L.edges.some((e) => e.side === side && e.verge === 'walk' && p.s > e.s0 && p.s < e.s1 && off > 2.3)) m++;
    }
    if (m > 2) bad.push(`${ax.toFixed(0)},${az.toFixed(0)}`);
  }
  check(!bad.length, 'nobody is led along the open track', bad.slice(0, 5).join(' '));
}

console.log('\n3. the schedule\'s line matches the layout');
{
  check(Math.abs(B_BRANCH_LINE.length - L.length) < 0.5, 'length', `${B_BRANCH_LINE.length} vs ${f1(L.length)}`);
  const worst = Math.max(...L.stops.map((st, i) => Math.abs(st.s - B_BRANCH_LINE.stops[i].s) + (st.id === B_BRANCH_LINE.stops[i].id ? 0 : 1e9)));
  check(worst < 0.5 && L.stops.length === B_BRANCH_LINE.stops.length, 'stopping points (platform middles)', `largest difference ${worst.toFixed(2)} m`);
  const zs = B_BRANCH_LINE.slow;
  const zWorst = zs.length === L.slow.length ? Math.max(...L.slow.map(([a, b], i) => Math.max(Math.abs(a - zs[i][0]), Math.abs(b - zs[i][1])))) : Infinity;
  check(zWorst < 0.5, 'slow zones (crossings and platforms)', `${L.slow.length} zones, largest difference ${zWorst.toFixed(2)} m`);
}

console.log('\n4. schedule');
{
  const a = JSON.stringify(trainsAt(1765000123.25)), b = JSON.stringify(trainsAt(1765000123.25));
  check(a === b, 'same clock value, same answer');
  const st = stopTimes();
  check(st.outbound.stops.length === 6 && st.inbound.stops.length === 6, 'every trip stops six times', `trip ${f1(st.outbound.duration)} s each way`);
  check(st.outbound.stops.every((x) => Math.abs(x.depart - x.arrive - SERVICE.dwell) < 1e-9), 'dwell 20 s');
  { // the signals, the people who wait and the traffic go by the trains: how far beyond the map these appear must not move them (the profile is worked out on a grid of half a metre)
    const near = stopTimes({ ...B_BRANCH_LINE, exit: B_BRANCH_LINE.length + 60 }, { ...SERVICE, inboundPhase: 240 }).inbound.stops;
    const off = Math.max(...st.inbound.stops.map((x, k) => Math.abs(x.phase + x.arrive - near[k].phase - near[k].arrive)));
    check(off < 0.2, 'inbound trains keep their times however far out they appear', `${off.toFixed(3)} s`);
  }
  // sample a long stretch of time at a fine step and follow each train
  const dt = 0.25, T0 = 1765000000;
  const seen = new Map();
  let maxV = 0, maxA = 0, overtakes = 0, jumps = 0, minGap = Infinity, starts = { 1: new Set(), [-1]: new Set() };
  let maxSlowV = 0, slowSamples = 0;
  const pad = SERVICE.trainHalf;
  const inSlow = (s) => B_BRANCH_LINE.slow.some(([a, b]) => s > a - pad && s < b + pad);
  for (let t = T0; t < T0 + 3600; t += dt) {
    const trains = trainsAt(t);
    for (const tr of trains) {
      maxV = Math.max(maxV, tr.v);
      if (inSlow(tr.s)) { maxSlowV = Math.max(maxSlowV, tr.v); slowSamples++; }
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
  check(maxV <= SERVICE.cruise + 1e-9 && maxV > SERVICE.cruise - 0.5 && jumps === 0, 'never faster than 25 mph (and reaches it), never backwards', `top speed ${maxV.toFixed(2)} m/s`);
  check(slowSamples > 0 && maxSlowV <= SERVICE.slow + 1e-9, 'never faster than 10 mph with any part of the train on a crossing or platform', `${maxSlowV.toFixed(2)} m/s at most, ${slowSamples} samples`);
  check(maxA <= Math.max(SERVICE.accel, SERVICE.decel) + 0.3, 'acceleration and braking about 1 m/s2 (finite differences)', `largest ${maxA.toFixed(2)} m/s2`);
  check(overtakes === 0, 'a dwelling train stands exactly at its stop');
  check(minGap > 600, 'trains in the same direction stay far apart', `closest ${f1(minGap)} m`);
  check(SERVICE.headway === 480 && starts[1].size >= 7 && starts[1].size <= 9 && starts[-1].size >= 7 && starts[-1].size <= 9, 'one train every 8 minutes each way', `in an hour: ${starts[1].size} outbound, ${starts[-1].size} inbound seen`);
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
  let blockedScreens = 0, screens = 0, blockedFences = 0, fenced = 0, openBacks = 0, openTried = 0, freeGaps = 0;
  for (const st of L.stops) {
    const backD = DIMS.platformEdge + st.width;
    for (const sh of st.shelters) {
      if (sh.kind !== 'redgreen' && sh.kind !== 'bus') continue;
      screens++;
      const s = (sh.s0 + sh.s1) / 2 + 0.7, H = L.at(s).h;
      // from the road behind the shelter toward the track, through the middle of the shelter
      const [ax, az] = pt(s, sh.side * (H + backD + 2)), [bx, bz] = pt(s, sh.side * (H + backD - 1.2));
      if (col.move(ax, az, bx, bz, R).hit) blockedScreens++;
    }
    for (const side of [1, -1]) {
      // through the platform back, away from any shelter, from the road to the track
      const free = [];
      for (let s = st.s0 + st.ramp + 1; s < st.s1 - st.ramp - 1; s += 1) if (!st.shelters.some((sh) => s > sh.s0 - 1.5 && s < sh.s1 + 1.5)) free.push(s);
      const sf = free[Math.floor(free.length / 2)] ?? st.s;
      const H = L.at(sf).h;
      const [cx, cz] = pt(sf, side * (H + backD + 2)), [dx, dz] = pt(sf, side * (H + DIMS.platformEdge + 0.6));
      const hit = col.move(cx, cz, dx, dz, R).hit;
      if (st.back[side]) { fenced++; if (hit) blockedFences++; } else { openTried++; if (!hit) openBacks++; }
    }
  }
  check(screens > 0 && blockedScreens === screens, 'shelter windscreens stop the player', `${blockedScreens}/${screens}`);
  check(blockedFences === fenced, 'platform back fences, railings and barriers stop the player', `${blockedFences}/${fenced}`);
  check(openTried === 1 && openBacks === openTried, "Packard's Corner outbound platform is open at the back", `${openBacks}/${openTried}`);
  // straight across the whole reservation at every crossing gap
  let gapsTried = 0;
  for (const g of L.gaps) {
    if (g.s0 < DIMS.cutLength || g.s1 > L.length - 5) continue;
    gapsTried++;
    const s = (g.s0 + g.s1) / 2, H = L.at(s).h;
    const [ax, az] = pt(s, H + 6), [bx, bz] = pt(s, -(H + 6));
    if (!col.move(ax, az, bx, bz, R).hit) freeGaps++;
  }
  check(freeGaps === gapsTried, 'every crossing is walkable across the tracks', `${freeGaps}/${gapsTried}`);
  // into the reservation from the road through every fenced or barriered run, on its side
  let runsTried = 0, runsClosed = 0;
  const leaks = [];
  for (const r of L.barriers) {
    if (r.s1 - r.s0 < 2) continue;
    runsTried++;
    const s = (r.s0 + r.s1) / 2, H = L.at(s).h;
    const [ax, az] = pt(s, r.side * (H + DIMS.fenceOffset + 2)), [bx, bz] = pt(s, r.side * (H - 0.5));
    if (col.move(ax, az, bx, bz, R).hit) runsClosed++; else if (leaks.length < 6) leaks.push(`${r.kind} ${f1(r.s0)}..${f1(r.s1)} side ${r.side}`);
  }
  check(runsTried >= 10 && runsClosed === runsTried, 'every fenced or barriered run stops the player', `${runsClosed}/${runsTried} ${leaks.join('; ')}`);
  let midTried = 0, midClosed = 0;
  for (const m of L.middle) { midTried++; const s = (m.s0 + m.s1) / 2, [ax, az] = pt(s, 1), [bx, bz] = pt(s, -1); if (col.move(ax, az, bx, bz, R).hit) midClosed++; }
  check(midClosed === midTried, 'the fence between the tracks stops the player', `${midClosed}/${midTried}`);
  const [sx, sz] = toWorld(...SPAWN_LNGLAT);
  check(col.isFree(sx, sz, R), 'the spawn is still free');
}

console.log('\n6. ground.js');
{
  let buildGround, PALETTE;
  try { ({ buildGround, PALETTE } = await import('../src/ground.js')); } catch (err) { console.log(`  (skipped: ${err.message})`); }
  if (buildGround) {
    const ids = identifyBBranch(ground).ids;
    const all = buildGround(ground, null), without = buildGround(ground, null, { omitRails: () => ids });
    check(without.stats.triangles < all.stats.triangles, 'omitRails removes the B branch rails from the ground mesh', `${all.stats.triangles - without.stats.triangles} triangles fewer`);
    const otherOnly = { ...ground, rails: ground.rails.filter((_, i) => !ids.has(i)) };
    const ref = buildGround(otherOnly, null);
    // (only the beds of the rails: the decks over the turnpike reach as far as the lines on them, src/streets/cutting.js)
    const bed = new Color(PALETTE.railBed), beds = (g) => { let n = 0; g.group.traverse((o) => { const c = o.name === 'ground-flat' && o.geometry.attributes.color; if (c) for (let i = 0; i < c.count; i++) if (Math.abs(c.getX(i) - bed.r) + Math.abs(c.getY(i) - bed.g) + Math.abs(c.getZ(i) - bed.b) < 0.01) n++; }); return n; };
    check(beds(without) > 0 && beds(ref) === beds(without) && beds(all) > beds(without), 'and draws every other rail line exactly as before', `${beds(without)} corners`);
  }
}

console.log('\n7. bus stops');
{
  const { buildRoadnet } = await import('../src/roadnet.js'), { createSurface } = await import('../src/surface.js');
  const { applyStreetRecords, RECORDS_PATH } = await import('../src/street-records.js'), { busStopPlaces, BUS_SHELTER } = await import('../src/bus-stops.js');
  const net = buildRoadnet(readJson('public/data/roadnet.json')), g = applyStreetRecords(ground, readJson(`public/${RECORDS_PATH}`));
  const col = buildCollision({ models: readJson('public/data/building-models.json'), footprints: readJson('public/data/building-footprints.json'), river: readJson('public/data/river.json') });
  col.setBounds(ground.bounds);
  col.addWalls(L.walls, 'transit');
  const surface = createSurface({ ground: g, layout: L, net, collision: col }), places = busStopPlaces({ net, ground: g, surface, collision: col });
  const served = net.places.filter((p) => p.kind === 'bus-stop'), lost = served.filter((p) => !places.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 7));
  check(lost.length === 0, 'a post beside the front door at every stop the buses serve', `${served.length} stops, ${places.length} posts ${lost.map((p) => `${f1(p.x)},${f1(p.z)}`).join(' ')}`);
  check(places.every((p) => surface.surfaceY(p.x, p.z) > -0.1), 'every post stands on the sidewalk');
  const shelters = places.filter((p) => p.shelter), tracks = net.bikeways.filter((b) => b.kind === 'track');
  const bad = shelters.filter(({ shelter: s }) => [-1, 0, 1].some((u) => [-1, 0, 1].some((v) => {
    const a = (u * BUS_SHELTER.L) / 2, b = (v * BUS_SHELTER.D) / 2, x = s.x + Math.cos(s.h) * a + Math.sin(s.h) * b, z = s.z - Math.sin(s.h) * a + Math.cos(s.h) * b;
    return surface.surfaceY(x, z) < -0.01 || tracks.some((t) => { for (let i = 0; i < t.pts.length; i += 2) if (Math.hypot(t.pts[i] - x, t.pts[i + 1] - z) < 0.8) return true; return false; });
  })));
  check(shelters.length >= 12 && bad.length === 0, 'the shelters stand clear of the road and of the cycle tracks', `${shelters.length} shelters`);
}

console.log(failures ? `\n${failures} CHECK(S) FAILED` : '\nall checks passed');
process.exit(failures ? 1 : 0);

// Road / walk / bike network and signal tests (public/data/roadnet.json, src/roadnet.js,
// src/signals.js). Plain node:
//
//   node tools/test_roadnet.mjs
//
//   1. lanes: every lane goes on (or is a map-edge sink); every lane is reachable from a source
//   2. right-hand traffic: opposing lanes of a two-way road are on the left; on Comm Ave the
//      rail reservation is on the left of both carriageways
//   3. nothing runs through a building (lanes, connectors, walk edges)
//   4. the walk graph is one connected piece over almost everything
//   5. signals: no two conflicting movements green or yellow together, at any second of a cycle;
//      no crosswalk shows walk while a lane that crosses it head-on is green or yellow
//   6. rail crossings are held whenever a train is on them (one hour of schedule)
//   7. API: samplers, nearest queries, paths
//  11. everything stands and lies where it belongs on the streets as drawn (src/surface.js): no pole,
//      tree, parked car or fence inside a carriageway, no crossing bar outside one, no paint past a
//      kerb or under a deck, lanes on the road, one mast for each approach
// Exit code 1 if any check fails.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRoadnet } from '../src/roadnet.js';
import { createSignals, RAIL } from '../src/signals.js';
import { applyStreetRecords } from '../src/street-records.js';
import { buildCollision, BAKED_SEGMENTS_PATH } from '../src/collision.js';
import { buildTransitLayout } from '../src/transit-data.js';
import { trainsAt } from '../src/transit-schedule.js';
import { stationShut } from '../src/kenmore-station.js';
import { DEEP } from '../src/streets/cutting.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
// Known faults of parts that another crew owns; lower these when they are fixed, never raise them.
const TREES_IN_ROAD = 0, LAMPS_IN_ROAD = 0;
let failures = 0;
function check(ok, label, detail = '') {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? `  (${detail})` : ''}`);
  if (!ok) failures++;
}
const show = (arr, n = 8) => arr.slice(0, n).join('; ') + (arr.length > n ? ` ... ${arr.length} in all` : '');

const raw = readJson('public/data/roadnet.json');
const net = buildRoadnet(raw);
const sig = createSignals({ roadnet: net, clock: { seconds: 0 } });
const { lanes, walk, crossings, bikeways } = net;
const at = (l, s) => { const o = {}; net.sampleLane(l, s, o); return o; };
const xy = (l, i) => [l.pts[2 * i], l.pts[2 * i + 1]];

console.log('\n1. lanes go somewhere and come from somewhere');
{
  const dead = lanes.filter((l) => !l.next.length && !l.isSink).map((l) => `lane ${l.id} at ${xy(l, 0).map((v) => v.toFixed(0))}`);
  check(!dead.length, 'every lane has a next lane or is a map-edge sink', show(dead));
  const reach = new Uint8Array(lanes.length), st = [];
  for (const l of lanes) if (l.isSource) { reach[l.id] = 1; st.push(l.id); }
  while (st.length) for (const j of lanes[st.pop()].next) if (!reach[j]) { reach[j] = 1; st.push(j); }
  const un = lanes.filter((l) => !reach[l.id]).map((l) => `lane ${l.id}`);
  check(!un.length, 'every lane is reachable from a source', show(un));
  check(lanes.filter((l) => l.isSource).length > 10 && lanes.filter((l) => l.isSink).length > 10, 'sources and sinks at the map edge', `${lanes.filter((l) => l.isSource).length} sources, ${lanes.filter((l) => l.isSink).length} sinks`);
  const badNext = lanes.filter((l) => l.next.some((j) => { const a = xy(l, (l.pts.length >> 1) - 1), b = xy(lanes[j], 0); return Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.35; }));
  check(!badNext.length, 'every next lane starts where its lane ends', show(badNext.map((l) => `lane ${l.id}`)));
  let worst = 0, wl = -1;
  for (const l of lanes) {
    if (l.kind !== 'connector' || l.turn === 'u') continue;
    for (let i = 1; i + 1 < (l.pts.length >> 1); i++) {
      const a = xy(l, i - 1), b = xy(l, i), c = xy(l, i + 1);
      const d1 = Math.atan2(b[1] - a[1], b[0] - a[0]), d2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
      let d = Math.abs(d2 - d1); if (d > Math.PI) d = 2 * Math.PI - d;
      if (d > worst) { worst = d; wl = l.id; }
    }
  }
  check(worst < 1.2, 'connectors are smooth (no kink over 70 degrees between samples)', `worst ${(worst * 180 / Math.PI).toFixed(0)} deg on lane ${wl}`);
}

console.log('\n2. right-hand traffic');
{
  const byRoad = new Map();
  for (const l of lanes) if (l.kind === 'lane') { if (!byRoad.has(l.road)) byRoad.set(l.road, []); byRoad.get(l.road).push(l); }
  const bad = [];
  let checked = 0;
  for (const [, ls] of byRoad) {
    const dirs = new Set(ls.map((l) => l.dir));
    if (dirs.size < 2) continue;
    for (const l of ls) {
      // at a quarter, half and three quarters of the lane: the nearest opposing point must be on the left
      const opp = ls.filter((o) => o.dir !== l.dir);
      let wrong = 0, m = null;
      for (const f of [0.25, 0.5, 0.75]) {
        m = at(l, l.length * f);
        const d = [-Math.sin(m.heading), -Math.cos(m.heading)], rgt = [-d[1], d[0]];
        let best = null;
        for (const o of opp) { const q = net.nearestLane(m.x, m.z, {}, (x) => x.id === o.id); if (q && (!best || q.dist < best.d)) { const p = at(o, q.s); best = { d: q.dist, x: p.x, z: p.z, o }; } }
        // only the cross-section of this road (a U-shaped road's other leg does not count)
        if (best && best.d < Math.abs(l.offset) + Math.abs(best.o.offset) + 1.5 && (best.x - m.x) * rgt[0] + (best.z - m.z) * rgt[1] > 0.05) wrong++;
      }
      checked++;
      if (wrong >= 2) bad.push(`lane ${l.id} at ${m.x.toFixed(0)},${m.z.toFixed(0)}`);
    }
  }
  check(!bad.length, 'opposing lanes of a two-way road are on the left', `${checked} lanes checked; ${show(bad)}`);
  const T = buildTransitLayout(readJson('public/data/ground.json'));
  const bad2 = []; let n2 = 0;
  for (const l of lanes) {
    if (l.kind !== 'lane' || !l.main || l.length < 10) continue;
    const m = at(l, l.length / 2);
    const p = T.project(m.x, m.z);
    if (p.d > 30 || p.s < T.D.cutLength || p.s > T.fenceEnd) continue;
    const q = T.at(p.s), d = [-Math.sin(m.heading), -Math.cos(m.heading)], rgt = [-d[1], d[0]];
    if (Math.abs(d[0] * q.tx + d[1] * q.tz) < 0.8) continue;
    n2++;
    if ((q.x - m.x) * rgt[0] + (q.z - m.z) * rgt[1] > 0) bad2.push(`lane ${l.id} at ${m.x.toFixed(0)},${m.z.toFixed(0)}`);
  }
  check(n2 > 10 && !bad2.length, 'Comm Ave: the rail reservation is on the left of both carriageways', `${n2} lanes checked; ${show(bad2)}`);
}

console.log('\n3. out of buildings');
{
  const col = buildCollision({ models: readJson('public/data/building-models.json'), footprints: readJson('public/data/building-footprints.json') });
  const inB = (x, z) => { const s = col.solidAt(x, z, 0.2, 2); return !!s && s.kind !== 'river'; };
  const inside = (pts) => { let n = 0; for (let i = 0; i + 3 < pts.length; i += 2) { const L = Math.hypot(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]); for (let s = 0.5; s < L; s += 1) if (inB(pts[i] + (pts[i + 2] - pts[i]) * s / L, pts[i + 1] + (pts[i + 3] - pts[i + 1]) * s / L)) n++; } return n; };
  const badL = lanes.filter((l) => l.layer > DEEP && inside(l.pts) >= 3).map((l) => `lane ${l.id} (${l.cls}) at ${xy(l, 0).map((v) => v.toFixed(0))}`);
  check(!badL.length, 'no lane or connector runs 3 m or more inside a building', show(badL));
  // (the map's lines into Kenmore station's closed stairs are shut to walkers: src/people-places.js)
  const shut = (e) => stationShut(walk.nodeX[e.a], walk.nodeZ[e.a], walk.nodeX[e.b], walk.nodeZ[e.b]);
  const badW = walk.edges.filter((e) => !shut(e) && inside([walk.nodeX[e.a], walk.nodeZ[e.a], walk.nodeX[e.b], walk.nodeZ[e.b]]) >= 2).map((e) => `edge ${e.id} at ${walk.nodeX[e.a].toFixed(0)},${walk.nodeZ[e.a].toFixed(0)}`);
  check(!badW.length, 'no walk edge runs 2 m or more inside a building', show(badW));
}

console.log('\n4. walk graph');
{
  const comp = new Int32Array(walk.nodes.length).fill(-1);
  let best = 0, nc = 0;
  for (let s = 0; s < walk.nodes.length; s++) {
    if (comp[s] >= 0 || walk.adjStart[s + 1] === walk.adjStart[s]) continue;
    let ne = 0; const st = [s]; comp[s] = nc;
    while (st.length) { const v = st.pop(); for (let k = walk.adjStart[v]; k < walk.adjStart[v + 1]; k++) { ne++; const e = walk.edges[walk.adjEdge[k]], o = e.a === v ? e.b : e.a; if (comp[o] < 0) { comp[o] = nc; st.push(o); } } }
    best = Math.max(best, ne / 2); nc++;
  }
  const share = best / walk.edges.length;
  check(share >= 0.9, 'the largest connected part holds at least 90% of the walk edges', `${(share * 100).toFixed(1)}% of ${walk.edges.length}, ${nc} parts`);
  const xe = walk.edges.filter((e) => e.kind === 'crossing');
  check(xe.every((e) => e.crossing != null && crossings[e.crossing]?.walkA >= 0), 'every crossing edge names its crossing', `${xe.length} crossing edges`);
}

console.log('\n5. signals');
{
  const L = (i) => lanes[i];
  const endDir = (l) => { const a = at(l, l.length - Math.min(3, l.length / 2)), n = l.pts.length; const bx = l.pts[n - 2], bz = l.pts[n - 1]; const d = Math.hypot(bx - a.x, bz - a.z) || 1; return [(bx - a.x) / d, (bz - a.z) / d]; };
  const segX = (a, b, c, d) => { const rx = b[0] - a[0], rz = b[1] - a[1], sx = d[0] - c[0], sz = d[1] - c[1]; const den = rx * sz - rz * sx; if (Math.abs(den) < 1e-12) return null; const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / den, u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / den; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null; };
  const crossesP = (p, q) => {
    const np = p.length >> 1, nq = q.length >> 1;
    for (let i = 0; i + 1 < np; i++) for (let j = 0; j + 1 < nq; j++) {
      const h = segX([p[2 * i], p[2 * i + 1]], [p[2 * i + 2], p[2 * i + 3]], [q[2 * j], q[2 * j + 1]], [q[2 * j + 2], q[2 * j + 3]]);
      if (!h) continue;
      const tp = (i + h[0]) / (np - 1), tq = (j + h[1]) / (nq - 1);
      if (tp > 0.04 && tp < 0.96 && tq > 0.04 && tq < 0.96) return true;
    }
    return false;
  };
  // a stopless lane inside a signal group: vehicles on it were let in at the outer stop line
  const internal = (l) => l.kind === 'lane' && !l.stop && net.intersections[l.from].signal >= 0 && net.intersections[l.from].signal === net.intersections[l.to].signal && l.length < 15;
  const branches = (l) => {
    const out = [];
    const walk = (id, path, depth) => {
      const k = L(id), p2 = [...path, id];
      if (depth > 8) { out.push(p2); return; }
      if (k.kind === 'connector' || internal(k)) { if (!k.next.length) { out.push(p2); return; } for (const n2 of k.next) walk(n2, p2, depth + 1); }
      else out.push(p2);
    };
    for (const id of l.next) walk(id, [], 0);
    return out;
  };
  const turnOf = (br) => { const cs = br.map(L).filter((k) => k.kind === 'connector'); const t = cs.find((k) => k.turn !== 's'); return t ? t.turn : 's'; };
  const conflict = (l1, l2) => {
    if (l1.road === l2.road && l1.dir === l2.dir) return false;
    const d1 = endDir(l1), d2 = endDir(l2), opposing = d1[0] * d2[0] + d1[1] * d2[1] < -0.77;
    for (const b1 of branches(l1)) for (const b2 of branches(l2)) {
      if (opposing && (turnOf(b1) !== 's' || turnOf(b2) !== 's')) continue; // permissive turn
      if (b1.some((id) => b2.includes(id))) return true;
      for (const i1 of b1) for (const i2 of b2) {
        const k1 = L(i1), k2 = L(i2);
        if ((k1.kind === 'lane' && !internal(k1)) || (k2.kind === 'lane' && !internal(k2))) continue;
        if (crossesP(k1.pts, k2.pts)) return true;
      }
    }
    return false;
  };
  let pairs = 0; const bad = [];
  for (const s of sig.list) {
    const appr = s.intersections.flatMap((ni) => net.intersections[ni].approaches).map(L).filter((l) => l.stop?.signal === s.id);
    const conf = [];
    for (let i = 0; i < appr.length; i++) for (let j = i + 1; j < appr.length; j++) if (conflict(appr[i], appr[j])) conf.push([appr[i].id, appr[j].id]);
    pairs += conf.length;
    for (let t = 0; t < s.cycle; t += 0.5) {
      for (const [a, b] of conf) {
        const sa = sig.laneAt(a, t + s.offset), sb = sig.laneAt(b, t + s.offset);
        if (sa !== 'r' && sb !== 'r') { bad.push(`signal ${s.id} lanes ${a}/${b} at ${t}s`); break; }
      }
    }
  }
  check(!bad.length, 'no two conflicting movements are green or yellow together in a full cycle', `${pairs} conflicting pairs at ${sig.list.length} signals; ${show(bad)}`);
  const bad2 = []; let nx = 0;
  const strict = new Map();
  for (const l of lanes) if (l.stop && l.stop.signal >= 0) for (const c of l.stop.crossings) { if (!strict.has(c)) strict.set(c, []); strict.get(c).push(l.id); }
  for (const c of crossings) {
    if (!c.walk || c.signal < 0) continue;
    nx++;
    const s = sig.list[c.signal];
    const ls = strict.get(c.id) ?? [];
    for (let t = 0; t < s.cycle; t += 0.5) {
      if (sig.crossingAt(c.id, t + s.offset) !== 'walk') continue;
      const g = ls.find((li) => { const st = sig.laneAt(li, t + s.offset); return st === 'g' || st === 'y'; });
      if (g != null) { bad2.push(`crossing ${c.id} walk while lane ${g} is ${sig.laneAt(g, t + s.offset)} at ${t}s`); break; }
    }
  }
  check(!bad2.length, 'no crosswalk shows walk while a lane across it is green or yellow', `${nx} signalized crosswalks; ${show(bad2)}`);
  const neverWalk = crossings.filter((c) => c.walk && c.signal >= 0 && !c.rail).filter((c) => { const s = sig.list[c.signal]; for (let t = 0; t < s.cycle; t += 1) if (sig.crossingAt(c.id, t + s.offset) === 'walk') return false; return true; });
  check(!neverWalk.length, 'every signalized crosswalk gets a walk phase', show(neverWalk.map((c) => `crossing ${c.id}`)));
  const busy = sig.list.filter((s) => s.busy);
  check(busy.length === 1 && busy.every((s) => s.pedPhase >= 0), 'the busiest crossing has an exclusive pedestrian phase', `${busy.length} group(s)`);
}

console.log('\n6. rail crossings');
{
  const rails = crossings.filter((c) => c.rail);
  const bad = [];
  let samples = 0, held = 0;
  for (let t = 0; t < 3600; t += 0.5) {
    const trains = trainsAt(1.7e9 + t);
    for (const c of rails) {
      const on = trains.some((tr) => Math.abs(tr.s - c.railS) < RAIL.TRAIN_HALF - 0.5 + c.railHalf);
      if (!on) continue;
      samples++;
      if (sig.holdAt(c.id, 1.7e9 + t)) held++; else if (bad.length < 20) bad.push(`crossing ${c.id} at t+${t}`);
    }
  }
  check(rails.length > 0 && samples > 0 && !bad.length, 'every rail crossing is held while a train is on it (one hour)', `${rails.length} rail crossings, ${samples} train-on-crossing samples, ${held} held; ${show(bad)}`);
  const railLanes = lanes.filter((l) => l.stop && l.stop.crossings.some((c) => crossings[c].rail && crossings[c].road));
  const badL = [];
  for (const l of railLanes) for (let t = 0; t < 900; t += 0.5) {
    const rc = l.stop.crossings.find((c) => crossings[c].rail && crossings[c].road);
    if (sig.holdAt(rc, 1.7e9 + t) && sig.laneAt(l.id, 1.7e9 + t) !== 'r') { badL.push(`lane ${l.id}`); break; }
  }
  check(railLanes.length > 0 && !badL.length, 'lanes holding for a reservation crossing show red while it is held', `${railLanes.length} lanes; ${show(badL)}`);
  const share = (() => { let h = 0, n = 0; for (const c of rails) for (let t = 0; t < 360; t += 1) { n++; if (sig.holdAt(c.id, t)) h++; } return h / n; })();
  check(share < 0.5, 'crossings are not held most of the time', `${(share * 100).toFixed(0)}% of the time on average`);
}

console.log('\n7. API');
{
  const o = { x: 0, z: 0, heading: 0 };
  const l = lanes.find((x) => x.kind === 'lane' && x.length > 20);
  net.sampleLane(l, l.length / 2, o);
  const n = net.nearestLane(o.x, o.z, {});
  check(n && n.dist < 0.01, 'nearestLane finds the lane under a sampled point', n ? `lane ${n.lane} dist ${n.dist.toFixed(3)}` : 'none');
  const a = net.nearestWalkNode(87, 0), b = net.nearestWalkNode(1000, 120);
  const p = net.walkPath(a, b);
  check(a >= 0 && b >= 0 && p && p.length > 10, 'walkPath from Marsh Plaza to Kenmore', p ? `${p.length} nodes` : 'no path');
  const src = lanes.find((x) => x.isSource && x.main);
  // route 57 (survey b5): 8 stops westbound, 7 eastbound, in route order, at least 100 m apart
  const spacingOk = (r) => { let prev = null, acc = 0, ok = true; const pos = new Map(); for (const li of r.lanes) { pos.set(li, acc); acc += lanes[li].length; } for (const st of r.stops) { const d = pos.get(st.lane) + st.s; if (prev != null && d - prev < 100) ok = false; prev = d; } return ok; };
  const main = net.busRoutes.filter((r) => r.line === 'main'), shut = net.busRoutes.filter((r) => r.line === 'shuttle');
  check(!!src && main.length === 2 && main.every((r) => r.stops.length === (r.dir === 'west' ? 8 : 7) && spacingOk(r)), 'route 57 both ways along Comm Ave, stops in order and at least 100 m apart (8 west, 7 east)', main.map((r) => `${r.dir}: ${r.lanes.length} lanes, ${r.stops.length} stops`).join(', '));
  check(shut.length === 2 && shut.every((r) => r.stops.length === (r.dir === 'west' ? 6 : 1) && spacingOk(r)), 'the shuttle: 6 stops westbound, 1 eastbound', shut.map((r) => `${r.dir}: ${r.stops.length} stops`).join(', '));
  check(net.places.filter((p) => p.kind === 'bus-stop' && p.line === 'crosstown').length === 1, 'one cross-town bus stop (University Rd)');
  const brBad = net.busRoutes.filter((r) => r.lanes.some((li, i) => i && !lanes[r.lanes[i - 1]].next.includes(li) && !(lanes[li].road === lanes[r.lanes[i - 1]].road && lanes[li].dir === lanes[r.lanes[i - 1]].dir && Math.abs(lanes[li].index - lanes[r.lanes[i - 1]].index) === 1))); // (or the lane beside it)
  check(!brBad.length, 'bus routes are connected lane sequences');
  const bw = bikeways.filter((x) => !x.next.length && !x.exits.length && !x.isSink);
  check(bw.length <= bikeways.length * 0.05, 'bikeways lead on (next, a car lane, or the map edge)', `${bw.length} of ${bikeways.length} stop dead`);
}

console.log('\n8. network faults (each was a workaround in the traffic module once)');
{
  const L = (i) => lanes[i];
  const segX = (a, b, c, d) => { const rx = b[0] - a[0], rz = b[1] - a[1], sx = d[0] - c[0], sz = d[1] - c[1]; const den = rx * sz - rz * sx; if (Math.abs(den) < 1e-12) return null; const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / den, u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / den; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null; };
  const hitS = (l, a, b) => { let acc = 0; for (let i = 0; i + 3 < l.pts.length; i += 2) { const p = [l.pts[i], l.pts[i + 1]], q = [l.pts[i + 2], l.pts[i + 3]], sl = Math.hypot(q[0] - p[0], q[1] - p[1]); const h = segX(p, q, a, b); if (h) return acc + h[0] * sl; acc += sl; } return null; };
  // a. every vehicle crossing of the reservation is signalized, and every way onto it holds for trains
  const roadX = crossings.filter((c) => c.road);
  const badA = [];
  for (const c of roadX) {
    if (c.signal < 0) { badA.push(`crossing ${c.id} has no signal`); continue; }
    for (const li of c.lanes) {
      // walk back to the stop lines vehicles pass before reaching this lane
      const seen = new Set(), st = [li];
      let ok = true, found = 0;
      while (st.length) {
        const k = L(st.pop());
        if (seen.has(k.id)) continue; seen.add(k.id);
        if (k.stop && k.id !== li) { found++; if (!k.stop.crossings.includes(c.id) || k.stop.signal < 0) ok = false; continue; }
        if (k.stop && k.id === li) { if (!k.stop.crossings.includes(c.id)) ok = false; found++; continue; }
        if (k.isSource) { ok = false; continue; }
        for (const p of k.prev) st.push(p);
      }
      if (!ok || !found) { badA.push(`crossing ${c.id} lane ${li}: a way onto it without a signal holding for trains`); break; }
    }
  }
  check(roadX.length > 0 && !badA.length, 'vehicle crossings of the reservation are signalized and held at every way in', `${roadX.length} crossings; ${show(badA)}`);
  // b. no stop line inside a crossing band (walk crossings and the reservation), 0.5 m margin
  const badB = [];
  for (const l of lanes) {
    if (!l.stop) continue;
    for (const c of crossings) {
      if (c.walk && !c.lanes.includes(l.id)) continue;
      let cs, half;
      if (c.walk) { cs = hitS(l, c.a, c.b); half = c.width / 2; }
      else { if (!c.lanes.includes(l.id)) continue; const m = [(c.a[0] + c.b[0]) / 2, (c.a[1] + c.b[1]) / 2]; const q = net.nearestLane(m[0], m[1], {}, (o) => o.id === l.id); cs = q?.s; half = Math.hypot(c.a[0] - c.b[0], c.a[1] - c.b[1]) / 2; }
      if (cs == null) continue;
      if (l.stop.s > cs - half - 0.5 && l.stop.s < cs + half) badB.push(`lane ${l.id} stop ${l.stop.s.toFixed(1)} in crossing ${c.id} band ${(cs - half).toFixed(1)}..${(cs + half).toFixed(1)}`);
    }
  }
  check(!badB.length, 'no stop line inside a crossing band', show(badB));
  // c. no stub lanes out of a junction
  const badC = lanes.filter((l) => l.kind === 'lane' && net.intersections[l.from].kind === 'junction' && net.intersections[l.to].kind === 'junction' && l.length < 2.5).map((l) => `lane ${l.id} ${l.length.toFixed(1)} m at ${xy(l, 0).map((v) => v.toFixed(0))}`);
  check(!badC.length, 'no lane between two junctions is shorter than 2.5 m', show(badC));
  // d. lanes of one approach never cross each other inside a junction
  const badD = [];
  const conns = lanes.filter((l) => l.kind === 'connector' && l.turn !== 'u');
  const byApp = new Map();
  for (const k of conns) { const s0 = L(k.source); const key = `${s0.road}:${s0.dir}:${k.from}`; if (!byApp.has(key)) byApp.set(key, []); byApp.get(key).push(k); }
  for (const [, ks] of byApp) for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
    const a = ks[i], b = ks[j];
    if (a.source === b.source || a.next[0] === b.next[0]) continue;
    let crossed = false;
    for (let p = 0; p + 3 < a.pts.length && !crossed; p += 2) for (let q = 0; q + 3 < b.pts.length; q += 2) {
      const h = segX([a.pts[p], a.pts[p + 1]], [a.pts[p + 2], a.pts[p + 3]], [b.pts[q], b.pts[q + 1]], [b.pts[q + 2], b.pts[q + 3]]);
      if (h) { const tp = (p / 2 + h[0]) / ((a.pts.length >> 1) - 1), tq = (q / 2 + h[1]) / ((b.pts.length >> 1) - 1); if (tp > 0.03 && tp < 0.97 && tq > 0.03 && tq < 0.97) { crossed = true; break; } }
    }
    if (crossed) badD.push(`connectors ${a.id}/${b.id}`);
  }
  check(!badD.length, 'connectors from lanes of one approach never cross each other', show(badD));
  // e. a lane never runs over another road without a node between them
  const badE = [];
  for (const l of lanes) {
    if (l.kind !== 'lane') continue;
    let run = 0, worst = 0;
    for (let s0 = 0; s0 <= l.length; s0 += 1) {
      const q = at(l, s0);
      const r = net.nearestLane(q.x, q.z, {}, (o) => o.kind === 'lane' && o.road !== l.road && o.layer === l.layer && o.from !== l.from && o.to !== l.to && o.from !== l.to && o.to !== l.from);
      const par = r && (() => { const p = at(L(r.lane), r.s); return Math.abs(Math.cos(p.heading - q.heading)) > 0.9; })(); // lying along it, not crossing it
      if (r && par && r.dist < Math.max(l.width, L(r.lane).width) / 2) { run++; worst = Math.max(worst, run); } else run = 0; // centre lines within half a lane: on top of each other
    }
    if (worst >= 5) badE.push(`lane ${l.id} (${l.cls}) over another road for ${worst} m at ${xy(l, 0).map((v) => v.toFixed(0))}`);
  }
  check(!badE.length, 'no lane runs over another road without a node', show(badE));
  // f. a dead end turns around on one path
  const badF = [];
  for (const n of net.intersections) {
    if (n.kind !== 'end') continue;
    const us = lanes.filter((l) => l.kind === 'connector' && l.from === n.id && l.turn === 'u');
    const targets = new Set(us.map((u) => u.next[0]));
    if (targets.size > 1) badF.push(`node ${n.id}: ${us.length} U-turns into ${targets.size} lanes`);
  }
  check(!badF.length, 'dead ends turn around into one lane (no nested U-turns)', show(badF));
}

console.log('\n9. Comm Ave bike facility (survey b5: per stretch and per side)');
{
  const ground = readJson('public/data/ground.json');
  const T = buildTransitLayout(ground);
  const o = {};
  const sideAt = (x, z) => { const p = T.project(x, z), q = T.at(p.s); return { s: p.s, side: (x - q.x) * q.ox + (z - q.z) * q.oz > 0 ? 'N' : 'S' }; };
  const brick = bikeways.filter((b) => b.surface === 'brick').filter((b) => { net.sampleLane(b, b.length / 2, o); const a = sideAt(o.x, o.z); return a.side === 'N' && a.s > 810 && a.s < 872; });
  check(brick.length >= 1 && brick.every((b) => b.kind === 'track'), 'a raised brick track on the north side between chainage 810 and 872', `${brick.length} piece(s), ${brick.map((b) => b.length.toFixed(0) + ' m').join(', ')}`);
  const southPainted = bikeways.filter((b) => b.kind === 'lane').filter((b) => { net.sampleLane(b, b.length / 2, o); const a = sideAt(o.x, o.z); return a.side === 'S' && a.s > 780 && a.s < 860 && T.project(o.x, o.z).d < 30; });
  check(southPainted.length >= 1, 'opposite it, the south side has the painted lane', `${southPainted.length} piece(s)`);
  // painted lanes on Comm Ave: right of the kerb-side travel lane (not on it), and short of the
  // kerb by a parking strip (not on the parked cars). The kerb comes from ground.json's width.
  const segs = [];
  for (const r of ground.roads) if (r.k === 'primary') for (let i = 0; i + 3 < r.pts.length; i += 2) segs.push([r.pts[i], r.pts[i + 1], r.pts[i + 2], r.pts[i + 3], r.w]);
  const near = (x, z) => { let best = null; for (const sg of segs) { const ex = sg[2] - sg[0], ez = sg[3] - sg[1], L2 = ex * ex + ez * ez; let t = L2 ? ((x - sg[0]) * ex + (z - sg[1]) * ez) / L2 : 0; t = Math.max(0, Math.min(1, t)); const px = sg[0] + ex * t, pz = sg[1] + ez * t, d = Math.hypot(px - x, pz - z); if (!best || d < best.d) best = { d, px, pz, w: sg[4] }; } return best; };
  const MIN_PARK = 2.2; // m left between the painted lane and the kerb for the parked cars (tools/patch_ground.mjs widened the kerb side)
  let n = 0, worstPark = Infinity, worstLane = Infinity;
  const bad = [];
  for (const b of bikeways) {
    if (b.kind !== 'lane') continue;
    net.sampleLane(b, b.length / 2, o);
    const ln = net.nearestLane(o.x, o.z, {}, (l) => l.kind === 'lane' && l.main && l.index === 0);
    if (!ln || ln.dist > 6) continue;
    n++;
    const L = lanes[ln.lane], q = {}; net.sampleLane(L, ln.s, q);
    if (Math.cos(q.heading - o.heading) < 0.8) { n--; continue; } // (a street that crosses it)
    const rx = Math.cos(q.heading), rz = -Math.sin(q.heading);
    const lat = (o.x - q.x) * rx + (o.z - q.z) * rz;           // bike centre, right of the lane centre
    const c = near(q.x, q.z), kerb = c.w / 2 - ((q.x - c.px) * rx + (q.z - c.pz) * rz);
    const toLane = lat - 0.76 - L.width / 2, toKerb = kerb - (lat + 0.76);
    worstLane = Math.min(worstLane, toLane); worstPark = Math.min(worstPark, toKerb);
    const parked = (raw.parking ?? []).some((pk) => pk.lane === L.id && ln.s >= pk.s0 && ln.s <= pk.s1);
    if (toLane < -0.15 || (parked && toKerb < MIN_PARK)) bad.push(`bikeway ${b.id}: ${toLane.toFixed(2)} m from the travel lane, ${toKerb.toFixed(2)} m of parking strip`);
  }
  // (only where the parking list says cars park: elsewhere the strip may be cut short by a junction)
  check(n > 10 && !bad.length, 'painted lanes on Comm Ave lie between the travel lanes and a 2.2 m parking strip', `${n} checked; least clearance to the travel lane ${worstLane.toFixed(2)} m, least parking strip ${worstPark.toFixed(2)} m; ${show(bad)}`);
}

console.log('\n10. kerbside parking and the widened carriageways (tools/patch_ground.mjs)');
{
  const ground = readJson('public/data/ground.json');
  const pk = raw.parking ?? [];
  check(pk.length > 10, 'kerbside parking strips listed', `${pk.length} strips, ${(pk.reduce((a, p) => a + p.s1 - p.s0, 0) / 1000).toFixed(2)} km`);
  const o = {}, bad = { lane: [], bike: [], cross: [], bus: [], width: [] };
  const busStops = net.busRoutes.flatMap((r) => r.stops);
  for (const p of pk) {
    const L = lanes[p.lane];
    if (p.width < (L.main ? 2.2 : 2.05)) bad.width.push(`lane ${p.lane} ${p.width}`);
    for (let s0 = p.s0; s0 <= p.s1; s0 += 2) {
      net.sampleLane(L, s0, o);
      const rx = Math.cos(o.heading), rz = -Math.sin(o.heading);
      const cx = o.x + rx * p.offset, cz = o.z + rz * p.offset, half = p.width / 2;
      // travel lanes (any lane or connector) whose centre comes within half a lane of the strip
      const tl = net.nearestLane(cx, cz, {}, (x) => x.layer === 0);
      if (tl && tl.dist < half + lanes[tl.lane].width / 2 - 0.15) { bad.lane.push(`strip on lane ${p.lane} at s ${s0} over lane ${tl.lane}`); break; }
      const bw = net.nearestBikeway(cx, cz, {});
      if (bw && net.bikeways[bw.bikeway].kind !== 'path' && bw.dist < half + 0.7) { bad.bike.push(`strip on lane ${p.lane} at s ${s0} over bikeway ${bw.bikeway}`); break; }
      const cr = crossings.find((c) => { const ex = c.b[0] - c.a[0], ez = c.b[1] - c.a[1], L2 = ex * ex + ez * ez; let t = L2 ? ((cx - c.a[0]) * ex + (cz - c.a[1]) * ez) / L2 : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(c.a[0] + ex * t - cx, c.a[1] + ez * t - cz) < half + c.width / 2 - 0.2; });
      if (cr) { bad.cross.push(`strip on lane ${p.lane} at s ${s0} over crossing ${cr.id}`); break; }
    }
    for (const st of busStops) if (st.lane === p.lane && st.s >= p.s0 - 5 && st.s <= p.s1 + 5) bad.bus.push(`strip on lane ${p.lane} ${p.s0}..${p.s1} at the bus stop at ${st.s}`);
  }
  check(!bad.width.length, 'every strip is at least 2.2 m wide (2.1 m on residential streets)', show(bad.width));
  check(!bad.lane.length, 'no parking strip overlaps a travel lane', show(bad.lane));
  check(!bad.bike.length, 'no parking strip overlaps a bikeway', show(bad.bike));
  check(!bad.cross.length, 'no parking strip overlaps a crossing', show(bad.cross));
  check(!bad.bus.length, 'no parking strip runs through a bus stop', show(bad.bus));
  // the patched carriageways: the edge along the reservation did not move
  const pairs = (f) => { const o2 = []; for (let i = 0; i + 1 < f.length; i += 2) o2.push([f[i], f[i + 1]]); return o2; };
  const offs = (p, off) => { const n = p.length, out = [], N = []; for (let i = 0; i + 1 < n; i++) { const dx = p[i + 1][0] - p[i][0], dz = p[i + 1][1] - p[i][1], l = Math.hypot(dx, dz) || 1; N.push([-dz / l, dx / l]); } for (let i = 0; i < n; i++) { const a = N[Math.max(0, i - 1)], b = N[Math.min(n - 2, i)]; let nx = a[0] + b[0], nz = a[1] + b[1]; const l = Math.hypot(nx, nz); if (l < 1e-6) { nx = b[0]; nz = b[1]; } else { nx /= l; nz /= l; } const cos = Math.max(0.5, nx * b[0] + nz * b[1]); out.push([p[i][0] + (nx * off) / cos, p[i][1] + (nz * off) / cos]); } return out; };
  const patched = ground.roads.filter((r) => r.w0 != null);
  let worst = 0;
  for (const r of patched) {
    const a = offs(pairs(r.pts0), -r.w0 / 2), b = offs(pairs(r.pts), -r.w / 2);
    for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1]));
  }
  check(patched.length > 10 && worst < 0.15, 'widened carriageways keep their reservation-side edge', `${patched.length} roads, largest move ${worst.toFixed(2)} m`);
  check(patched.every((r) => r.w > r.w0 && Math.abs(r.shift - (r.w - r.w0) / 2) < 0.06), 'each widened carriageway shifts out by half the added width');
}

console.log('\n11. on the streets as drawn');
{
  const { createStreetShape, drawnSurface } = await import('../src/street-shape.js');
  const { TYPES } = await import('../src/traffic-sim.js');
  const ground = applyStreetRecords(readJson('public/data/ground.json'), readJson('public/data/street-records.json')), layout = buildTransitLayout(ground), o = {}, hyp = Math.hypot;   // trees and lamps where the game has them
  const col = buildCollision({ models: readJson('public/data/building-models.json'), footprints: readJson('public/data/building-footprints.json') });
  col.setBounds(ground.bounds);
  const G = createStreetShape(ground, drawnSurface({ ground, layout, read: (f) => readJson(`public/data/${f}`), segments: fs.readFileSync(path.join(ROOT, 'public', BAKED_SEGMENTS_PATH)) }));
  const where = (x, z) => `${x.toFixed(1)},${z.toFixed(1)}`;
  const seg = (x, z, a, b) => { const ex = b[0] - a[0], ez = b[1] - a[1], L2 = ex * ex + ez * ez, t = L2 ? Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / L2)) : 0; return hyp(a[0] + ex * t - x, a[1] + ez * t - z); };
  // a. poles
  const poles = new Map(), put = (kind, x, z) => { const k = `${x},${z}`; if (!poles.has(k)) poles.set(k, { kind, x, z }); };
  for (const h of sig.heads) put(h.post ? 'signal post' : 'mast', h.poleX, h.poleZ);
  for (const h of sig.pedHeads) put('walk signal', h.x, h.z);
  for (const h of sig.bikeHeads) put('bike signal', h.x, h.z);
  const P = [...poles.values()], bad = { road: [], track: [], cross: [], wall: [], close: [] };
  const tracks = []; for (const b of bikeways) if (b.kind === 'track') for (let i = 0; i + 3 < b.pts.length; i += 2) tracks.push([[b.pts[i], b.pts[i + 1]], [b.pts[i + 2], b.pts[i + 3]]]);
  P.forEach((p, i) => {
    const say = `${p.kind} at ${where(p.x, p.z)}`;
    if (G.clear(p.x, p.z) < 0.3) bad.road.push(say);
    if (tracks.some(([a, b]) => seg(p.x, p.z, a, b) < 0.76 + 0.2)) bad.track.push(say);
    if (crossings.some((c) => c.walk && seg(p.x, p.z, c.a, c.b) < c.width / 2)) bad.cross.push(say);
    if (!col.isFree(p.x, p.z, 0.3)) bad.wall.push(say);
    for (let j = 0; j < i; j++) if (hyp(P[j].x - p.x, P[j].z - p.z) < 0.7) bad.close.push(`${say} beside a ${P[j].kind}`);
  });
  check(P.length > 250 && !bad.road.length, 'no signal pole in a carriageway or within 0.3 m of one', `${P.length} poles; ${show(bad.road)}`);
  check(!bad.track.length, 'no signal pole in a cycle track', show(bad.track));
  check(!bad.cross.length, 'no signal pole in a crossing', show(bad.cross));
  check(!bad.wall.length, 'no signal pole in a wall', show(bad.wall));
  check(!bad.close.length, 'no two poles within 0.7 m of each other', show(bad.close));
  {
    // one mast for the lanes of one approach, its heads on one straight arm
    const by = new Map(), many = [], bent = [];
    for (const h of sig.heads) if (!h.post) { const k = `${lanes[h.lane].road}:${lanes[h.lane].dir}`; if (!by.has(k)) by.set(k, []); by.get(k).push(h); }
    for (const [, hs] of by) {
      if (new Set(hs.map((h) => `${h.poleX},${h.poleZ}`)).size > 1) many.push(where(hs[0].poleX, hs[0].poleZ));
      const f = hs.reduce((a, h) => (hyp(h.x - h.poleX, h.z - h.poleZ) > hyp(a.x - a.poleX, a.z - a.poleZ) ? h : a));
      for (const h of hs) if (seg(h.x, h.z, [f.poleX, f.poleZ], [f.x, f.z]) > 0.35) { bent.push(where(h.x, h.z)); break; }
    }
    check(!many.length && !bent.length, 'an approach has one mast, all its heads along one arm', `${by.size} approaches with an arm; ${show([...many, ...bent])}`);
    const lost = sig.list.filter((s) => !sig.heads.some((h) => h.signal === s.id)).map((s) => where(s.x, s.z));
    check(!lost.length, 'every signal has heads', show(lost));
  }
  // b. crosswalks and pads
  {
    const road = (x, z) => { const k = G.at(x, z); return k === 'street' || k === 'drive'; };
    const off = [], ends = [], twice = [], pad = [], bars = [], X = net.crosswalks;
    const fr = (c) => { const L = hyp(c.b[0] - c.a[0], c.b[1] - c.a[1]), ux = (c.b[0] - c.a[0]) / L, uz = (c.b[1] - c.a[1]) / L; return { L, ux, uz, at: (s, v) => [c.a[0] + ux * s + uz * v, c.a[1] + uz * s - ux * v] }; }; // v: to the left
    for (const c of X) {
      const f = fr(c), w = c.width / 2;
      let miss = 0;
      for (let s = c.bars[0] + 0.15; s < c.bars[1] - 0.1; s += 0.3) for (const v of [-w + 0.35, 0, w - 0.35]) if (!road(...f.at(s, v))) miss++;
      for (const [side, v] of [[c.left, w - 0.15], [c.right, -w + 0.15]]) for (let s = side[0] + 0.1; s < side[1] - 0.05; s += 0.3) if (!road(...f.at(s, v))) miss++;
      if (miss) off.push(`${where(...c.a)} (${miss} spots)`);
      for (const [s, sg] of [[0, -1], [f.L, 1]]) if (!road(...f.at(s - sg * 0.1, 0)) || road(...f.at(s + sg * 0.1, 0))) ends.push(where(...f.at(s, 0)));
      if (c.bars[1] - c.bars[0] < 1) bars.push(where(...c.a));
    }
    for (let i = 0; i < X.length; i++) for (let j = 0; j < i; j++) {
      const a = X[i], b = X[j]; if (a.layer !== b.layer || hyp(a.a[0] - b.a[0], a.a[1] - b.a[1]) > 80) continue;
      const f = fr(a); let on = 0, n = 0; for (let s = 0.3; s < f.L; s += 0.4) { n++; const g = fr(b), [x, z] = f.at(s, 0), px = x - b.a[0], pz = z - b.a[1], t = px * g.ux + pz * g.uz; if (t > 0 && t < g.L && Math.abs(pz * g.ux - px * g.uz) < (a.width + b.width) / 2 - 0.3) on++; }
      if (on / n > 0.2) twice.push(where(...a.a));
    }
    const R = net.ramps.filter((r) => r.pad);
    R.forEach((r, i) => {
      for (const [d, v] of [[0.02, -0.58], [0.02, 0.58], [0.58, -0.58], [0.58, 0.58], [0.3, 0]]) if (G.at(r.x + r.nx * (r.pad + d) - r.nz * v, r.z + r.nz * (r.pad + d) + r.nx * v) !== 'walk') { pad.push(where(r.x, r.z)); break; }
      for (let j = 0; j < i; j++) if (hyp(R[j].x - r.x, R[j].z - r.z) < 1.2) pad.push(`${where(r.x, r.z)} twice`);
      if (Math.abs(G.S.kerbDist(r.x, r.z)) > 0.12) pad.push(`${where(r.x, r.z)} off the kerb line`);
    });
    check(X.length > 300 && !off.length, 'no crossing bar or side line outside a carriageway', `${X.length} crosswalks; ${show(off)}`);
    check(!ends.length, 'crosswalks run from kerb to kerb', show(ends));
    check(!twice.length, 'no crosswalk lies on another', show(twice));
    check(R.length > 500 && !pad.length, 'tactile pads lie on the sidewalk at a kerb, each once', `${R.length} pads of ${net.ramps.length} ramps; ${show(pad)}`);
  }
  // c. lanes on the drawn road
  {
    let n = 0, nS = 0; const out = [], outS = [];
    for (const l of lanes) {
      if (l.kind !== 'lane' || l.layer <= DEEP) continue; // (the cuttings lie under the streets and go on into their tunnels: tools/test_river.mjs)
      let miss = 0, k = 0;
      for (let s = 1; s < l.length; s += 2) {
        net.sampleLane(l, s, o); k++;
        const rx = Math.cos(o.heading), rz = -Math.sin(o.heading), e = l.cls === 'service' ? 0 : l.width / 2 - 0.6;
        // (off it, unless a deck lies over the lane there, or the strip that keeps a wall out of the road: AUDIT.md B19)
        const lost = (x, z) => { if (G.at(x, z) !== 'walk') return false; const p = G.S.pieceAt(x, z); return !(p && (p.kind === 'wall' || Math.floor(p.rank / 10) > (l.layer ?? 0))); };
        if (lost(o.x + rx * e, o.z + rz * e) || lost(o.x - rx * e, o.z - rz * e)) miss++;
      }
      if (l.cls === 'service') { nS++; if (miss > 3) outS.push(`lane ${l.id} ${where(...xy(l, 0))}`); } else { n++; if (miss > 1) out.push(`lane ${l.id} ${l.cls} ${where(...xy(l, 0))} ${miss * 2} m`); }
    }
    check(out.length <= 5, 'street lanes lie on the drawn carriageway', `${n} lanes; ${show(out)}`);
    check(outS.length <= nS * 0.04, 'driveway lanes run on the driveway', `${outS.length} of ${nS}; ${show(outS, 4)}`);
  }
  // d. paint
  {
    const off = [], stop = [], cross = [];
    const { PAINT_LINES } = await import('../src/road-paint.js');
    for (const [k, p] of net.paint.lines) {
      let miss = 0, over = 0, L = 0;
      for (let i = 0; i + 3 < p.length; i += 2) { const l = hyp(p[i + 2] - p[i], p[i + 3] - p[i + 1]); L += l; for (let s = 0.2; s < l; s += 0.5) { const x = p[i] + ((p[i + 2] - p[i]) * s) / l, z = p[i + 1] + ((p[i + 3] - p[i + 1]) * s) / l; if (G.at(x, z) === 'walk' || G.at(x, z) === 'rail') miss++; if (k !== 4 && net.crosswalks.some((c) => c.style !== 'none' && seg(x, z, c.a, c.b) < c.width / 2 - 0.2)) over++; } }
      if (miss > 1) off.push(`${PAINT_LINES[k].name} line at ${where(p[0], p[1])}`);
      if (over > 2) cross.push(`${PAINT_LINES[k].name} line at ${where(p[0], p[1])}`);
    }
    for (const [x, z, ux, uz, a, b] of net.paint.stops) if ([-a + 0.05, 0, b - 0.05].some((v) => { const k = G.at(x - uz * v, z + ux * v); return k === 'walk' || k === 'rail'; })) stop.push(where(x, z));
    check(net.paint.lines.length > 200 && !off.length, 'no line painted past a kerb or on the tracks', `${net.paint.lines.length} lines; ${show(off)}`);
    check(!stop.length, 'no stop line past a kerb', `${net.paint.stops.length}; ${show(stop)}`);
    check(!cross.length, 'no line runs over a painted crosswalk', show(cross));
    // on a deck only its own paint: lines that run along the road that shows there
    const deck = net.paint.lines.filter(([k, p]) => { if (/^(hatch|box)/.test(PAINT_LINES[k].name)) return false; let n = 0; // (slanting bars: their edge lines are looked at)
      for (let i = 0; i + 3 < p.length; i += 2) {
      const L = hyp(p[i + 2] - p[i], p[i + 3] - p[i + 1]); if (L < 1) continue; const x = (p[i] + p[i + 2]) / 2, z = (p[i + 1] + p[i + 3]) / 2, q = G.S.pieceAt(x, z);
      if (!q?.open || q.road < 0 || (ground.roads[q.road].l ?? 0) < 1) continue;
      const r = ground.roads[q.road].pts; let best = 9e9, c = 1;
      for (let k = 0; k + 3 < r.length; k += 2) { const d = seg(x, z, [r[k], r[k + 1]], [r[k + 2], r[k + 3]]), m = hyp(r[k + 2] - r[k], r[k + 3] - r[k + 1]) || 1; if (d < best) { best = d; c = Math.abs(((r[k + 2] - r[k]) * (p[i + 2] - p[i]) + (r[k + 3] - r[k + 1]) * (p[i + 3] - p[i + 1])) / m / L); } }
      if (c < 0.8) n++; } return n > 0; });
    check(!deck.length, 'no paint of a road below a deck on it', show(deck.map(([, p]) => where(p[0], p[1]))));
  }
  // d2. arrows, words, bicycles, green paint, stalls (src/road-marks.js)
  {
    const { GLYPHS } = await import('../src/road-marks.js'), { glyph } = await import('../src/road-glyphs.js'), off = [], over = [], fld = [], twice = [];
    const track = (x, z) => tracks.some(([a, b]) => seg(x, z, a, b) < 1.1), M = net.marks;
    M.glyphs.forEach(([k, x, z, ux, uz], i) => {
      const g = glyph(GLYPHS[k]);
      for (const [r, f] of [[-g.w / 2, 0], [g.w / 2, 0], [-g.w / 2, g.h], [g.w / 2, g.h]]) {
        const px = x - uz * r + ux * f, pz = z + ux * r + uz * f;
        if (G.layer(px, pz) === null && !track(px, pz)) { off.push(`${GLYPHS[k]} at ${where(x, z)}`); break; }
        if (net.crosswalks.some((c) => c.style !== 'none' && seg(px, pz, c.a, c.b) < c.width / 2 - 0.1)) { over.push(`${GLYPHS[k]} at ${where(x, z)}`); break; }
      }
      if (GLYPHS[k] !== 'tooth') for (let j = 0; j < i; j++) { const q = M.glyphs[j]; if (hyp(q[1] - x, q[2] - z) < 0.8 && GLYPHS[q[0]] !== 'tooth') twice.push(`${GLYPHS[k]} on ${GLYPHS[q[0]]} at ${where(x, z)}`); }
    });
    for (const [c, ...p] of M.fields) { let x = 0, z = 0; for (let i = 0; i < p.length; i += 2) { x += p[i]; z += p[i + 1]; } x /= p.length / 2; z /= p.length / 2; if (!G.street(x, z) && !track(x, z) && G.at(x, z) !== 'drive') fld.push(`${c} at ${where(x, z)}`); }
    check(M.glyphs.length > 600 && !off.length, 'arrows, words and bicycles lie wholly on the road or a track', `${M.glyphs.length}; ${show(off)}`);
    check(!over.length, 'none of them on a crosswalk', show(over));
    check(!twice.length, 'none on another', show(twice));
    check(fld.length <= M.fields.length * 0.02, 'green paint, stalls and old paint lie on the road or a track', `${M.fields.length}; ${show(fld)}`);
  }
  // e. parked cars: every slot of every strip, for the widest and the longest car parked there
  {
    const bad2 = []; let n = 0;
    const wid = Math.max(...[0, 1, 2, 3, 4].map((t) => TYPES[t].wid)), len = Math.max(...[0, 1, 2, 3, 4].map((t) => TYPES[t].len));
    for (const st of net.parking) for (let s = st.s0 + 2.8; s <= st.s1 - 2.8; s += 1.6) {
      net.sampleLane(lanes[st.lane], s, o); n++;
      const ux = -Math.sin(o.heading), uz = -Math.cos(o.heading), x = o.x - uz * st.offset, z = o.z + ux * st.offset;
      if ([[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 1], [0, -1]].some(([a, b]) => { const f = (a * (len - 0.4)) / 2, r = (b * (wid - 0.1)) / 2; return !G.street(x + ux * f - uz * r, z + uz * f + ux * r); })) { bad2.push(where(x, z)); break; }
    }
    check(n > 3000 && !bad2.length, 'no parked car stands over a kerb', `${n} places; ${show(bad2)}`);
  }
  // f. what other parts place: trees (tools/patch_ground.mjs), lamps, the mall's fences and kerbs
  {
    let trees = 0; for (let i = 0; i < ground.trees.length; i += 2) if (G.clear(ground.trees[i], ground.trees[i + 1]) < -0.5) trees++;
    check(trees <= TREES_IN_ROAD, 'no tree more than 0.5 m inside a carriageway', `${trees} (the known ones: AUDIT.md A16, crew records)`);
    const { placeCityLamps } = await import('../src/citylights.js');
    const { placed: lamps } = placeCityLamps(ground, readJson('public/data/building-footprints.json'), net, G.S);
    const wrong = lamps.filter((l) => G.clear(l.x, l.z) < -0.3).map((l) => where(l.x, l.z));
    check(lamps.length > 300 && wrong.length <= LAMPS_IN_ROAD, 'no street lamp in a carriageway', `${lamps.length} lamps, ${wrong.length} in a road; ${show(wrong, 3)}`);
    const THREE = await import('three'), { createTreesLandscape } = await import('../src/trees-landscape.js'), info = console.info; console.info = () => {};
    const tl = await createTreesLandscape({ THREE, ground: { data: ground, bounds: ground.bounds }, collision: col, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), frustum: new THREE.Frustum() }); console.info = info;
    const E = tl.edging, cut = []; let m = 0;
    for (let i = 0; i < E.length; i += 5) { const [h, ax, az, bx, bz] = E.slice(i, i + 5), L = hyp(bx - ax, bz - az); m += L; for (let s = 0; s <= L; s += 0.4) if (G.clear(ax + ((bx - ax) * s) / (L || 1), az + ((bz - az) * s) / (L || 1)) < 0.25) { cut.push(`${h > 0.3 ? 'fence' : 'kerb'} ${where(ax, az)}`); break; } }
    check(m > 100 && !cut.length, "the Mall's fences and kerbs stay out of every street", `${m.toFixed(0)} m; ${show(cut)}`);
  }
}

// ---- summary -----------------------------------------------------------------------------------
const km = (arr) => (arr.reduce((s, x) => s + x, 0) / 1000).toFixed(1);
const roadLanes = lanes.filter((l) => l.kind === 'lane');
console.log('\nsummary');
console.log(`  lanes ${roadLanes.length} (${km(roadLanes.map((l) => l.length))} km) + connectors ${lanes.length - roadLanes.length}; sources ${lanes.filter((l) => l.isSource).length}, sinks ${lanes.filter((l) => l.isSink).length}`);
const ik = {}; for (const n of net.intersections) ik[n.kind] = (ik[n.kind] ?? 0) + 1;
console.log(`  intersections ${net.intersections.length} (${Object.entries(ik).map(([k, v]) => `${k} ${v}`).join(', ')}), signalized nodes ${net.intersections.filter((n) => n.signalized).length}`);
console.log(`  signals ${sig.list.length} groups (${sig.list.filter((s) => s.main).length} on Comm Ave, ${sig.list.filter((s) => s.pedPhase >= 0).length} with a walk phase), heads ${sig.heads.length}, ped heads ${sig.pedHeads.length}`);
console.log(`  walk ${walk.nodes.length} nodes, ${walk.edges.length} edges, ${km(walk.edges.map((e) => e.length))} km; crossings ${crossings.length} (${crossings.filter((c) => c.walk).length} walk, ${crossings.filter((c) => c.road).length} road-rail, ${crossings.filter((c) => c.rail).length} rail, ${crossings.filter((c) => c.signal >= 0).length} signalized)`);
const bk = {}; for (const b of bikeways) bk[b.kind] = (bk[b.kind] ?? 0) + 1;
console.log(`  bikeways ${bikeways.length} (${Object.entries(bk).map(([k, v]) => `${k} ${v}`).join(', ')}), ${km(bikeways.filter((b) => b.kind !== 'connector').map((b) => b.length))} km`);
console.log(`  bus routes ${net.busRoutes.map((r) => `${r.dir} ${km(r.lanes.map((i) => lanes[i].length))} km ${r.stops.length} stops`).join(', ')}; places ${net.places.length}`);
console.log(`  file ${(fs.statSync(path.join(ROOT, 'public/data/roadnet.json')).size / 1024).toFixed(0)} kB`);
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall roadnet checks passed');
process.exit(failures ? 1 : 0);

// Traffic simulation test (src/traffic-sim.js), plain node, no browser:
//
//   node tools/test_traffic.mjs [minutes]
//
// Ten simulated minutes at 30 Hz around three focus points (Marsh Plaza, the BU Bridge junction,
// Kenmore), after a warm start. Fails on:
//   - two vehicle boxes overlapping
//   - a vehicle crossing a stop line while its lane shows red (a lane that turned red less than
//     YELLOW_GRACE s ago is the yellow dilemma zone and allowed)
//   - a vehicle standing on a rail crossing while the train hold is on
//   - a vehicle stationary for more than 120 s with no red light, train hold, bus stop or
//     double-parked vehicle to wait for (itself or at the head of the queue it is in)
//   - no vehicle on Commonwealth Ave by day
//   - the share of the usual traffic (setShare, the low and medium presets) changed while running: a vehicle
//     vanishing or appearing in view, the number not following, no bus left, a vehicle left standing
// Prints a summary: vehicles spawned, mean speed, longest queue, update ms.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRoadnet } from '../src/roadnet.js';
import { joinLanes } from '../src/beyond-ways.js';
import { createSignals } from '../src/signals.js';
import { buildTransitLayout } from '../src/transit-data.js';
import { trainsAt } from '../src/transit-schedule.js';
import { toWorld } from '../src/frame.js';
import { createTrafficSim, trainBoxes, REASON, TYPES, BUS, ARTIC, ARTIC_FRONT } from '../src/traffic-sim.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
const MINUTES = Number(process.argv[2]) || 10;
const SEED = Number((process.argv.find((a) => a.startsWith('seed=')) ?? 'seed=7').slice(5));
const ONLY = (process.argv.find((a) => a.startsWith('site=')) ?? '').slice(5);   // a name fragment
const HZ = 30, YELLOW_GRACE = 4.5, STILL_LIMIT = 120;

const raw = readJson('public/data/roadnet.json'); joinLanes(raw, readJson('public/data/beyond.json')); // as the game drives: out over the edge of the map
const net = buildRoadnet(raw);
const signals = createSignals({ roadnet: net, clock: { seconds: 0 } });
const layout = buildTransitLayout(readJson('public/data/ground.json'));
const boxes = Array.from({ length: 16 }, () => ({ x: 0, z: 0, heading: 0, hl: 0, hw: 0, v: 0 }));
const railX = net.crossings.filter((c) => c.rail && c.road);

let failures = 0;
const fail = [];
function check(ok, label, detail = '') { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? `  (${detail})` : ''}`); if (!ok) failures++; }

// a vehicle's body as boxes: one, or two for the articulated bus (front section, trailing section)
function boxesOf(sim, i, out) {
  out.length = 0;
  if (sim.type[i] === ARTIC) {
    out.push([sim.x[i], sim.z[i], sim.heading[i], ARTIC_FRONT / 2, sim.wid[i] / 2]);
    out.push([sim.x2[i], sim.z2[i], sim.h2[i], (sim.len[i] - ARTIC_FRONT) / 2 - 0.3, sim.wid[i] / 2]);
  } else out.push([sim.x[i], sim.z[i], sim.heading[i], sim.len[i] / 2, sim.wid[i] / 2]);
  return out;
}
function obb([ax, az, ah, ahl0, ahw0], [bx, bz, bh, bhl0, bhw0], shrink) {
  const ahl = ahl0 - shrink, ahw = ahw0 - shrink, bhl = bhl0 - shrink, bhw = bhw0 - shrink;
  const ca = Math.cos(ah), sa = Math.sin(ah), cb = Math.cos(bh), sb = Math.sin(bh);
  const dx = bx - ax, dz = bz - az;
  for (const [ux, uz] of [[-sa, -ca], [ca, -sa], [-sb, -cb], [cb, -sb]]) {
    const ra = Math.abs(ahl * (-sa * ux - ca * uz)) + Math.abs(ahw * (ca * ux - sa * uz));
    const rb = Math.abs(bhl * (-sb * ux - cb * uz)) + Math.abs(bhw * (cb * ux - sb * uz));
    if (Math.abs(dx * ux + dz * uz) > ra + rb) return false;
  }
  return true;
}
const BA = [], BB = [];
function overlap(sim, i, j, shrink = 0.08) {
  boxesOf(sim, i, BA); boxesOf(sim, j, BB);
  for (const a of BA) for (const b of BB) if (obb(a, b, shrink)) return true;
  return false;
}
/** vehicle i is on a stretch of its lane that lies under a bridge deck */
function below(sim, i) { const u = net.lanes[sim.lane[i]].under; if (u) for (let k = 0; k < u.length; k += 2) if (sim.s[i] >= u[k] && sim.s[i] <= u[k + 1]) return true; return false; }
const trackAt = {};
function boxOnTracks(sim, i, c) { // box i over the two tracks where road crossing c crosses them?
  const q = layout.at(c.railS, trackAt), tx = q.tx, tz = q.tz;
  const half = q.h + 0.72 + 0.3; // outer rail of either track, plus a little
  const h = sim.heading[i], f = [-Math.sin(h), -Math.cos(h)], r = [Math.cos(h), -Math.sin(h)];
  const hl = sim.len[i] / 2, hw = sim.wid[i] / 2;
  let minL = Infinity, maxL = -Infinity, minA = Infinity, maxA = -Infinity;
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const px = sim.x[i] + f[0] * hl * a + r[0] * hw * b - q.x, pz = sim.z[i] + f[1] * hl * a + r[1] * hw * b - q.z;
    const along = px * tx + pz * tz, lat = px * tz - pz * tx;
    minL = Math.min(minL, lat); maxL = Math.max(maxL, lat); minA = Math.min(minA, along); maxA = Math.max(maxA, along);
  }
  return maxL > -half && minL < half && maxA > -c.width && minA < c.width;
}

function run(name, lng, lat, hours, t0) {
  if (ONLY && !name.toLowerCase().includes(ONLY.toLowerCase())) return;
  const [fx, fz] = toWorld(lng, lat);
  const sim = createTrafficSim({ net, signals, seed: SEED });
  const env = { people: null, trains: boxes, visible: () => false };
  trainBoxes(trainsAt(t0 - 75), layout, boxes);
  const w0 = performance.now();
  sim.reset(t0, fx, fz, hours, env);
  const warmMs = performance.now() - w0;
  const steps = MINUTES * 60 * HZ, dt = 1 / HZ;
  let overlaps = 0, reds = 0, rails = 0, stuck = 0, emptyMain = 0, sumV = 0, nV = 0, maxQueue = 0, maxCount = 0, minCount = 1e9;
  const firsts = [];
  const prevLane = new Map(), prevS = new Map();
  let ms = 0, msN = 0;
  const startSpawned = sim.spawned;
  for (let k = 0; k < steps; k++) {
    const t = t0 + k * dt;
    trainBoxes(trainsAt(t), layout, boxes);
    const a = performance.now();
    sim.step(dt, t, fx, fz, hours, env);
    ms += performance.now() - a; msN++;
    const n = sim.count;
    maxCount = Math.max(maxCount, n); minCount = Math.min(minCount, n);
    // stop lines crossed on red
    const seen = new Set();
    for (let q = 0; q < n; q++) {
      const i = sim.act[q], id = sim.serial[i];
      seen.add(id);
      const l = sim.lane[i], ss = sim.s[i];
      const pl = prevLane.get(id), ps = prevS.get(id);
      if (pl !== undefined && sim.gLane[i] !== pl) { // (a lane change moves sideways, it crosses no stop line)
        const crossed = (lane, from, to) => { const st = net.lanes[lane].stop; return st && from < st.s && to >= st.s ? st : null; };
        const st = pl === l ? crossed(l, ps, ss) : crossed(pl, ps, Infinity) || crossed(l, -1, ss);
        const stLane = pl === l ? l : (crossed(pl, ps, Infinity) ? pl : l);
        if (st && signals.laneAt(stLane, t) === 'r') {
          let wasGo = false;
          for (let b = 0.25; b <= YELLOW_GRACE; b += 0.25) if (signals.laneAt(stLane, t - b) !== 'r') wasGo = true;
          if (!wasGo) { reds++; if (firsts.length < 6) firsts.push(`red: lane ${stLane} at t+${(k * dt).toFixed(1)} v=${sim.speed[i].toFixed(1)} type ${TYPES[sim.type[i]].name}`); }
        }
      }
      prevLane.set(id, l); prevS.set(id, ss);
      sumV += sim.speed[i]; nV++;
      if (sim.still[i] > STILL_LIMIT && !sim.waitingLegally(i)) {
        if (sim.still[i] < STILL_LIMIT + dt * 1.5) { stuck++; if (firsts.length < 12) firsts.push(`stuck: lane ${l} s ${ss.toFixed(1)} reason ${sim.reason[i]} at ${sim.x[i].toFixed(0)},${sim.z[i].toFixed(0)}`); }
      }
    }
    if (k % 300 === 0) for (const id of prevLane.keys()) if (!seen.has(id)) { prevLane.delete(id); prevS.delete(id); }
    if (k % 3 === 0) {
      // overlaps
      for (let q = 0; q < n; q++) for (let r = q + 1; r < n; r++) {
        const i = sim.act[q], j = sim.act[r];
        const dx = sim.x[i] - sim.x[j], dz = sim.z[i] - sim.z[j], R = (sim.len[i] + sim.len[j]) / 2 + 1;
        if (dx * dx + dz * dz > R * R) continue;
        if (sim.layerOf[sim.lane[i]] !== sim.layerOf[sim.lane[j]] || sim.separated(sim.lane[i], sim.lane[j])) continue; // grade separated
        if (below(sim, i) !== below(sim, j)) continue; // one is under a deck, the other's rear is still on it
        if (overlap(sim, i, j)) { overlaps++; if (firsts.length < 18) firsts.push(`overlap: ${TYPES[sim.type[i]].name} lane ${sim.lane[i]} s ${sim.s[i].toFixed(1)} v ${sim.speed[i].toFixed(1)} r${sim.reason[i]} n${sim.near[i]} g${sim.gap[i].toFixed(1)} / ${TYPES[sim.type[j]].name} lane ${sim.lane[j]} s ${sim.s[j].toFixed(1)} v ${sim.speed[j].toFixed(1)} r${sim.reason[j]} n${sim.near[j]} g${sim.gap[j].toFixed(1)} at ${sim.x[i].toFixed(0)},${sim.z[i].toFixed(0)}`); }
      }
      // rail
      for (const c of railX) {
        if (!signals.holdAt(c.id, t)) continue;
        const deck = layout.at(c.railS, trackAt).layer ?? 0; // (the turnpike passes under the tracks at the bridge junction)
        for (let q = 0; q < n; q++) { const i = sim.act[q]; if (sim.speed[i] < 0.5 && sim.layerOf[sim.lane[i]] === deck && boxOnTracks(sim, i, c)) { rails++; if (firsts.length < 20) firsts.push(`rail: crossing ${c.id} lane ${sim.lane[i]}`); } }
      }
      // queues: stationary vehicles per lane
      const q2 = new Map();
      for (let q = 0; q < n; q++) { const i = sim.act[q]; if (sim.speed[i] < 0.5) q2.set(sim.lane[i], (q2.get(sim.lane[i]) || 0) + 1); }
      for (const c of q2.values()) maxQueue = Math.max(maxQueue, c);
      // Comm Ave
      if (hours > 7 && hours < 20) { let m = 0; for (let q = 0; q < n; q++) if (net.lanes[sim.lane[sim.act[q]]].main) m++; if (m === 0) emptyMain++; }
    }
  }
  console.log(`\n${name}  (hour ${hours}, ${MINUTES} min at ${HZ} Hz)`);
  console.log(`  vehicles ${minCount}..${maxCount}, spawned ${sim.spawned - startSpawned} after the warm start, removed stuck ${sim.removedStuck}, lane changes ${sim.laneChanges}, mean speed ${(sumV / nV).toFixed(2)} m/s, longest queue ${maxQueue}, warm start ${warmMs.toFixed(0)} ms, step ${(ms / msN).toFixed(3)} ms`);
  for (const f of firsts) console.log('    ' + f);
  check(overlaps === 0, `${name}: no overlapping vehicles`, `${overlaps}`);
  check(reds === 0, `${name}: no stop line crossed on red`, `${reds}`);
  check(rails === 0, `${name}: nobody stands on the tracks during a hold`, `${rails}`);
  check(stuck === 0, `${name}: nobody stuck > ${STILL_LIMIT} s with a clear way`, `${stuck}`);
  check(emptyMain === 0, `${name}: Commonwealth Ave never empty by day`, `${emptyMain}`);
}

if (!process.argv.includes('walkers')) run('Marsh Plaza', -71.1056, 42.35, 13, 1000);
if (!process.argv.includes('walkers')) run('BU Bridge', -71.1105, 42.3508, 8.5, 5000);
if (!process.argv.includes('walkers')) run('Kenmore', -71.0952, 42.3489, 18, 9000);
if (process.argv[3] !== 'quick') run('Marsh Plaza night', -71.1056, 42.35, 2, 3000);

// ---- scripted walkers ------------------------------------------------------------------------
// One walker per crosswalk: waits off the carriageway beyond a kerb end, then crosses at 1.3 m/s (on a signalized crossing
// when it shows walk, on an unsignalized one every `period` s, without waiting for a gap: the cars
// must give way; it only holds back from a car alongside or one too close to stop), waits at the far kerb, crosses back. Fails when a vehicle body touches a walker on the
// roadway, or when a vehicle is held for people for more than 15 s while every walker merely stands
// at a kerb.
function walkersTest(name, lng, lat, hours, t0, crossIds, period = 45) {
  if (ONLY && !name.toLowerCase().includes(ONLY.toLowerCase())) return;
  const [fx, fz] = toWorld(lng, lat);
  const sim = createTrafficSim({ net, signals, seed: SEED + 4 });
  const W = crossIds.map((id, k) => {
    const c = net.crossings[id], L = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]);
    const ux = (c.b[0] - c.a[0]) / L, uz = (c.b[1] - c.a[1]) / L;
    // waiting spots: on the walk nodes at the two kerbs (the network's own sidewalk ends), 0.6 m back
    // waiting spots: 1.2 m beyond each end, further out if that is still on a roadway (a short
    // crosswalk across a service road mouth): people waiting stand off the carriageway
    const onRoad = (u) => { const px = c.a[0] + ux * u, pz = c.a[1] + uz * u; const r = net.nearestLane(px, pz, {}); return r && r.dist < net.lanes[r.lane].width / 2 + 1.2; };
    let uA = -1.2, uB = L + 1.2;
    while (onRoad(uA) && uA > -5) uA -= 0.5;
    while (onRoad(uB) && uB < L + 5) uB += 0.5;
    return { id, c, L, ux, uz, uA, uB, u: uA, dir: 1, walking: false, next: t0 + 20 + k * 7 };
  });
  const ob = { count: W.length, kind: new Uint8Array(W.length).fill(1), x: new Float32Array(W.length), z: new Float32Array(W.length), r: new Float32Array(W.length).fill(0.3), vx: new Float32Array(W.length), vz: new Float32Array(W.length) };
  const env = { people: ob, trains: null, visible: () => false };
  const place = () => W.forEach((w, k) => {
    ob.x[k] = w.c.a[0] + w.ux * w.u; ob.z[k] = w.c.a[1] + w.uz * w.u;
    ob.vx[k] = w.walking ? w.ux * 1.3 * w.dir : 0; ob.vz[k] = w.walking ? w.uz * 1.3 * w.dir : 0;
  });
  place();
  sim.reset(t0, fx, fz, hours, env);
  const dt = 1 / 30, steps = Math.min(MINUTES, 4) * 60 * 30;
  let hits = 0, crossingsDone = 0, held = 0; const pedT = new Map(), notes = [];
  for (let k = 0; k < steps; k++) {
    const t = t0 + k * dt;
    for (const w of W) {
      if (!w.walking && t >= w.next) {
        const sig = signals.crossingAt(w.id, t);
        // it does not wait for a gap, but it does not step into the side of a car passing right there
        const ex = w.c.a[0] + w.ux * (w.dir > 0 ? 0.3 : w.L - 0.3), ez = w.c.a[1] + w.uz * (w.dir > 0 ? 0.3 : w.L - 0.3);
        let blocked = false;
        for (let q = 0; q < sim.count && !blocked; q++) {
          const i = sim.act[q], dx = ex - sim.x[i], dz = ez - sim.z[i], h = sim.heading[i];
          const f = -dx * Math.sin(h) - dz * Math.cos(h), r = dx * Math.cos(h) - dz * Math.sin(h);
          // (f > 0: the point is ahead of the car's centre) a car alongside, or one too close to stop
          const reach = sim.len[i] / 2 + 0.6 + sim.speed[i] * sim.speed[i] / (2 * 5) + sim.speed[i] * 0.6;
          if (Math.abs(r) < sim.wid[i] / 2 + 1.5 && (Math.abs(f) < sim.len[i] / 2 + 0.2 || (sim.speed[i] > 0.5 && f > 0 && f < reach))) blocked = true;
          // a turning car comes at the crossing from the side: measure from its front, straight line
          const fxp = sim.x[i] - Math.sin(h) * sim.len[i] / 2, fzp = sim.z[i] - Math.cos(h) * sim.len[i] / 2;
          if (sim.speed[i] > 0.5 && f > 0 && Math.hypot(ex - fxp, ez - fzp) < reach - sim.len[i] / 2 + 2) blocked = true;
        }
        if ((sig === null || sig === 'walk') && !blocked) w.walking = true;
      }
      if (w.walking) {
        w.u += w.dir * 1.3 * dt;
        if ((w.dir > 0 && w.u >= w.uB) || (w.dir < 0 && w.u <= w.uA)) { w.walking = false; w.dir = -w.dir; w.next = t + period; crossingsDone++; }
      }
    }
    place();
    sim.step(dt, t, fx, fz, hours, env);
    const anyWalking = W.some((w) => w.walking && w.u > 0 && w.u < w.L);
    for (let q = 0; q < sim.count; q++) {
      const i = sim.act[q];
      for (let p = 0; p < W.length; p++) {
        const w = W[p];
        if (w.u < 0.3 || w.u > w.L - 0.3) continue;
        const dx = ob.x[p] - sim.x[i], dz = ob.z[p] - sim.z[i];
        if (dx * dx + dz * dz > 100) continue;
        const h = sim.heading[i], f = -dx * Math.sin(h) - dz * Math.cos(h), r = dx * Math.cos(h) - dz * Math.sin(h);
        // (the scripted walker does not look: it walks into a vehicle that is standing still; only a
        // vehicle moving into a walker counts)
        if (sim.speed[i] > 0.3 && Math.abs(f) < sim.len[i] / 2 + 0.25 && Math.abs(r) < sim.wid[i] / 2 + 0.25) { hits++; if (notes.length < 4) notes.push(`hit: ${TYPES[sim.type[i]].name} on lane ${sim.lane[i]} v ${sim.speed[i].toFixed(1)} walker on crossing ${w.id}`); }
      }
      const id = sim.serial[i];
      if (sim.reason[i] === REASON.ped && !anyWalking) { const v = (pedT.get(id) || 0) + dt; pedT.set(id, v); if (v > 15 && v < 15 + dt * 1.5) { held++; if (notes.length < 8) notes.push(`held: lane ${sim.lane[i]} for people only standing at the kerb`); } }
      else pedT.delete(id);
    }
  }
  console.log(`\n${name}  walkers on crossings ${crossIds.join(', ')}: ${crossingsDone} crossings walked, lane changes ${sim.laneChanges}`);
  for (const n of notes) console.log('    ' + n);
  check(hits === 0, `${name}: no vehicle touches a walker on the roadway`, `${hits}`);
  check(held === 0, `${name}: nobody held more than 15 s by people only waiting at the kerb`, `${held}`);
}
// the busy signalized crossing at St Mary's St (and its neighbours), and an unsignalized crosswalk
walkersTest('Walkers, St Mary\'s St', -71.1056, 42.35, 13, 2000, net.crossings.filter((c) => c.busy && c.walk).map((c) => c.id));
walkersTest('Walkers, unsignalized', -71.1049, 42.3497, 13, 2600, net.crossings.filter((c) => c.walk && c.signal < 0 && !c.rail && !c.minor && net.lanes.some((l) => l.stop?.crossings.includes(c.id))).filter((c) => Math.hypot(c.a[0] - toWorld(-71.1049, 42.3497)[0], c.a[1] - toWorld(-71.1049, 42.3497)[1]) < 150).slice(0, 3).map((c) => c.id), 30);

// ---- fewer vehicles, and more again, while running ----------------------------------------------
// The camera stands at the focus and looks round once in 90 s. Whoever is in view may neither vanish nor appear.
// Left out, at any share the same: whoever drives out of the simulated range (420 m) or into a tunnel at the end of its lane.
function shareTest(name, lng, lat, hours, t0) {
  if (ONLY && !name.toLowerCase().includes(ONLY.toLowerCase())) return;
  const [fx, fz] = toWorld(lng, lat), sim = createTrafficSim({ net, signals, seed: SEED });
  let yaw = 0;
  const seen = (x, z, r) => { const dx = x - fx, dz = z - fz, d = Math.hypot(dx, dz); return d < 420 && (d < r || -dx * Math.sin(yaw) - dz * Math.cos(yaw) > d * 0.6 - r); };
  const env = { people: null, trains: boxes, visible: seen }, dt = 1 / HZ;
  const prev = new Map(), notes = [], counts = [];
  let k = 0, vanished = 0, appeared = 0, stuck = 0, overlaps = 0, noBus = 0;
  trainBoxes(trainsAt(t0), layout, boxes);
  sim.setShare(0.5); sim.reset(t0, fx, fz, hours, env); const half = sim.count;
  sim.setShare(1); sim.reset(t0, fx, fz, hours, env); const full = sim.count;
  const watch = (seconds) => {
    for (const end = k + seconds * HZ; k < end; k++) {
      const t = t0 + k * dt; yaw = k * dt / 90 * 2 * Math.PI;
      prev.clear(); for (let q = 0; q < sim.count; q++) { const i = sim.act[q]; prev.set(sim.serial[i], [sim.x[i], sim.z[i], sim.len[i] / 2, net.lanes[sim.lane[i]]?.isSink]); }
      trainBoxes(trainsAt(t), layout, boxes);
      const gone = sim.removedStuck; sim.step(dt, t, fx, fz, hours, env);
      let buses = 0;
      for (let q = 0; q < sim.count; q++) {
        const i = sim.act[q]; if (sim.type[i] >= BUS) buses++;
        if (sim.still[i] > STILL_LIMIT && sim.still[i] < STILL_LIMIT + dt * 1.5 && !sim.waitingLegally(i)) stuck++;
        // (a new one may appear in view beyond spawnHidden, 260 m: too far away to notice)
        if (!prev.delete(sim.serial[i]) && seen(sim.x[i], sim.z[i], 0) && Math.hypot(sim.x[i] - fx, sim.z[i] - fz) < 255) { appeared++; if (notes.length < 6) notes.push(`appeared at ${sim.x[i].toFixed(0)},${sim.z[i].toFixed(0)}, second ${(k * dt).toFixed(1)}`); }
        if (k % 6 === 0) for (let r = q + 1; r < sim.count; r++) {
          const j = sim.act[r], R = (sim.len[i] + sim.len[j]) / 2 + 1;
          if ((sim.x[i] - sim.x[j]) ** 2 + (sim.z[i] - sim.z[j]) ** 2 > R * R || sim.layerOf[sim.lane[i]] !== sim.layerOf[sim.lane[j]] || sim.separated(sim.lane[i], sim.lane[j]) || below(sim, i) !== below(sim, j)) continue;
          if (overlap(sim, i, j)) overlaps++;
        }
      }
      if (sim.removedStuck === gone) for (const [x, z, r, tunnel] of prev.values()) if (!tunnel && Math.hypot(x - fx, z - fz) < 415 && seen(x, z, r)) { vanished++; if (notes.length < 6) notes.push(`vanished at ${x.toFixed(0)},${z.toFixed(0)}, second ${(k * dt).toFixed(1)}`); }
      if (!buses) noBus++;
    }
    counts.push(sim.count);
  };
  watch(10); sim.setShare(0.5); watch(10); const soon = counts.pop(); watch(50); sim.setShare(0.7); watch(60); sim.setShare(1); watch(90);
  console.log(`\n${name}, share of the traffic: starts with ${full} vehicles at 1, ${half} at 0.5; running ${counts[0]}, after 10 s at 0.5 ${soon}, after 60 s ${counts[1]}, after 60 s at 0.7 ${counts[2]}, after 90 s at 1 ${counts[3]}`);
  for (const n of notes) console.log('    ' + n);
  check(half < full * 0.62 && half > full * 0.4, `${name}: half the share starts with about half the vehicles`, `${half} of ${full}`);
  check(soon < counts[0] * 0.62 && counts[1] < counts[0] * 0.62 && counts[2] > counts[1] * 1.15 && counts[3] > counts[0] * 0.85, `${name}: the number follows the share while running, down within 10 s`, `${soon}; ${counts.join(', ')}`);
  check(!vanished && !appeared, `${name}: nobody vanishes or appears in view`, `${vanished}, ${appeared}`);
  check(noBus < 3 * HZ, `${name}: buses run at any share`, `${(noBus / HZ).toFixed(1)} s without one`); // (a moment may pass between one that drives out of the circle and the next)
  check(!stuck && !overlaps, `${name}: nobody left standing, no overlaps`, `${stuck}, ${overlaps}`);
}
if (!process.argv.includes('walkers')) { shareTest('Share, St Mary\'s St', -71.1040, 42.34955, 13, 4000); shareTest('Share, Kenmore', -71.0953, 42.3488, 18, 7000); }
console.log(failures ? `\n${failures} check(s) failed` : '\nall traffic checks passed');
process.exit(failures ? 1 : 0);

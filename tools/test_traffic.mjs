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
//   - a vehicle stationary for more than 120 s with no red light, train hold or bus stop to wait for
//   - no vehicle on Commonwealth Ave by day
// Prints a summary: vehicles spawned, mean speed, longest queue, update ms.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRoadnet } from '../src/roadnet.js';
import { createSignals } from '../src/signals.js';
import { buildTransitLayout } from '../src/transit-data.js';
import { trainsAt } from '../src/transit-schedule.js';
import { toWorld } from '../src/frame.js';
import { createTrafficSim, trainBoxes, REASON, TYPES } from '../src/traffic-sim.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
const MINUTES = Number(process.argv[2]) || 10;
const HZ = 30, YELLOW_GRACE = 4.5, STILL_LIMIT = 120;

const net = buildRoadnet(readJson('public/data/roadnet.json'));
const signals = createSignals({ roadnet: net, clock: { seconds: 0 } });
const layout = buildTransitLayout(readJson('public/data/ground.json'));
const boxes = Array.from({ length: 16 }, () => ({ x: 0, z: 0, heading: 0, hl: 0, hw: 0, v: 0 }));
const railX = net.crossings.filter((c) => c.rail && c.road);

let failures = 0;
const fail = [];
function check(ok, label, detail = '') { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? `  (${detail})` : ''}`); if (!ok) failures++; }

function overlap(sim, i, j, shrink = 0.08) {
  const ah = sim.heading[i], bh = sim.heading[j];
  const ahl = sim.len[i] / 2 - shrink, ahw = sim.wid[i] / 2 - shrink, bhl = sim.len[j] / 2 - shrink, bhw = sim.wid[j] / 2 - shrink;
  const ca = Math.cos(ah), sa = Math.sin(ah), cb = Math.cos(bh), sb = Math.sin(bh);
  const axes = [[-sa, -ca], [ca, -sa], [-sb, -cb], [cb, -sb]];
  const dx = sim.x[j] - sim.x[i], dz = sim.z[j] - sim.z[i];
  for (const [ux, uz] of axes) {
    const ra = Math.abs(ahl * (-sa * ux - ca * uz)) + Math.abs(ahw * (ca * ux - sa * uz));
    const rb = Math.abs(bhl * (-sb * ux - cb * uz)) + Math.abs(bhw * (cb * ux - sb * uz));
    if (Math.abs(dx * ux + dz * uz) > ra + rb) return false;
  }
  return true;
}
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
  const [fx, fz] = toWorld(lng, lat);
  const sim = createTrafficSim({ net, signals, seed: 7 });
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
      if (pl !== undefined) {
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
      if (sim.still[i] > STILL_LIMIT && sim.reason[i] !== REASON.red && sim.reason[i] !== REASON.rail && sim.reason[i] !== REASON.dwell) {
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
        if (overlap(sim, i, j)) { overlaps++; if (firsts.length < 18) firsts.push(`overlap: ${TYPES[sim.type[i]].name} lane ${sim.lane[i]} s ${sim.s[i].toFixed(1)} v ${sim.speed[i].toFixed(1)} r${sim.reason[i]} n${sim.near[i]} g${sim.gap[i].toFixed(1)} / ${TYPES[sim.type[j]].name} lane ${sim.lane[j]} s ${sim.s[j].toFixed(1)} v ${sim.speed[j].toFixed(1)} r${sim.reason[j]} n${sim.near[j]} g${sim.gap[j].toFixed(1)} at ${sim.x[i].toFixed(0)},${sim.z[i].toFixed(0)}`); }
      }
      // rail
      for (const c of railX) {
        if (!signals.holdAt(c.id, t)) continue;
        for (let q = 0; q < n; q++) { const i = sim.act[q]; if (sim.speed[i] < 0.5 && boxOnTracks(sim, i, c)) { rails++; if (firsts.length < 20) firsts.push(`rail: crossing ${c.id} lane ${sim.lane[i]}`); } }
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
  console.log(`  vehicles ${minCount}..${maxCount}, spawned ${sim.spawned - startSpawned} after the warm start, removed stuck ${sim.removedStuck}, mean speed ${(sumV / nV).toFixed(2)} m/s, longest queue ${maxQueue}, warm start ${warmMs.toFixed(0)} ms, step ${(ms / msN).toFixed(3)} ms`);
  for (const f of firsts) console.log('    ' + f);
  check(overlaps === 0, `${name}: no overlapping vehicles`, `${overlaps}`);
  check(reds === 0, `${name}: no stop line crossed on red`, `${reds}`);
  check(rails === 0, `${name}: nobody stands on the tracks during a hold`, `${rails}`);
  check(stuck === 0, `${name}: nobody stuck > ${STILL_LIMIT} s with a clear way`, `${stuck}`);
  check(emptyMain === 0, `${name}: Commonwealth Ave never empty by day`, `${emptyMain}`);
}

run('Marsh Plaza', -71.1056, 42.35, 13, 1000);
run('BU Bridge', -71.1105, 42.3508, 8.5, 5000);
run('Kenmore', -71.0952, 42.3489, 18, 9000);
if (process.argv[3] !== 'quick') run('Marsh Plaza night', -71.1056, 42.35, 2, 3000);
console.log(failures ? `\n${failures} check(s) failed` : '\nall traffic checks passed');
process.exit(failures ? 1 : 0);

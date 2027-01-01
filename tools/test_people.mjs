// Pedestrian and cyclist behaviour tests (src/people-sim.js on src/people-places.js). Plain node,
// no browser: the simulation core has no rendering.
//
//   node tools/test_people.mjs                    ten minutes at 30 Hz around each site, seeds 7, 11, 17
//   node tools/test_people.mjs --minutes 2        the routine run (npm test)
//   node tools/test_people.mjs --seeds 7-25       other seeds ("a,b,c" or "a-b"); one process per
//                                                 seed, run side by side
//   node tools/test_people.mjs --site "BU East"   only the sites whose name contains this
//
// Around Marsh Plaza, the busiest crossing and a train stop, from a warm start at 13:00, with a
// obstacle list built as the game builds it: the walkers and cyclists themselves, the moving
// traffic of src/traffic-sim.js (cars and buses, which brake for people) and the trains (parked
// cars are drawn by src/traffic.js and are not in this test). Fails on:
//   1. a walker inside a building, on the tracks away from a crossing, or on the road away from
//      a crossing
//   2. a walker starting across a signalized crossing on 'stop' (jaywalkers, who only go when the
//      road is empty, are counted and reported, not failed)
//   3. a walker starting across the rail reservation during a train hold
//   4. two walkers overlapping for more than 3 s
//   5. a walker not moving for more than 90 s while not waiting, standing or sitting
//   6. no walkers at a hotspot (plaza, busy crossing, platform) within the area at 13:00
//   7. a walker or cyclist moving into the body of a moving vehicle (overlap while heading into it)
//   8. the share of the usual number (setShare, the low and medium presets) changed while running: somebody
//      vanishing or appearing in view, the number not following, nobody waiting at the stops
// Exit code 1 if any check fails. Prints a summary.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRoadnet } from '../src/roadnet.js';
import { buildCollision, decodeGlbSegments, BAKED_SEGMENTS_PATH } from '../src/collision.js';
import { buildTransitLayout } from '../src/transit-data.js';
import { createSurface } from '../src/surface.js';
import { createDecks, markDecks } from '../src/streets/decks.js';
import { createSignals } from '../src/signals.js';
import { createObstacles, KIND } from '../src/obstacles.js';
import { buildPlaces, SPOT } from '../src/people-places.js';
import { createPeopleSim, ST } from '../src/people-sim.js';
import { TIMES_OF_YEAR } from '../src/season-choice.js';
import { createTrafficSim, trainBoxes, BUS } from '../src/traffic-sim.js';
import { trainsAt } from '../src/transit-schedule.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
const arg = (name, dflt) => { const k = process.argv.indexOf(name); return k > 0 ? process.argv[k + 1] : dflt; };
const MINUTES = Number(arg('--minutes', 10));
const SEEDS = (() => {
  const v = arg('--seeds', arg('--seed', '7,11,17'));
  if (/^\d+-\d+$/.test(v)) { const [a, b] = v.split('-').map(Number); return Array.from({ length: b - a + 1 }, (_, k) => a + k); }
  return v.split(',').map(Number);
})();
const SITE_FILTER = arg('--site', '');
const MOTORS = Uint8Array.from({ length: 64 }, (_, i) => (i % 4 === 1 ? 1 : 0)); // every fourth rider has an e-bike

// several seeds: one child process each, side by side; this process only collects
if (SEEDS.length > 1) {
  const { spawn } = await import('node:child_process');
  const self = fileURLToPath(import.meta.url);
  const pass = process.argv.slice(2).filter((a, k, all) => a !== '--seeds' && a !== '--seed' && all[k - 1] !== '--seeds' && all[k - 1] !== '--seed');
  const os = await import('node:os');
  const limit = Math.max(1, Math.min(SEEDS.length, (os.availableParallelism?.() ?? os.cpus().length)));
  const results = [];
  let next = 0;
  await new Promise((done) => {
    let running = 0;
    const launch = () => {
      while (running < limit && next < SEEDS.length) {
        const seed = SEEDS[next++], out = [];
        running++;
        const child = spawn(process.execPath, [self, ...pass, '--seed', String(seed)], { stdio: ['ignore', 'pipe', 'pipe'] });
        child.stdout.on('data', (d) => out.push(d)); child.stderr.on('data', (d) => out.push(d));
        child.on('close', (code) => { results.push({ seed, code, text: Buffer.concat(out).toString() }); running--; if (next >= SEEDS.length && running === 0) done(); else launch(); });
      }
    };
    launch();
  });
  results.sort((a, b) => a.seed - b.seed);
  for (const r of results) {
    const lines = r.text.split('\n');
    const keep = lines.filter((l) => /FAIL|^\S|summary|^ {2}\S.*people .*cyclists/.test(l) || / {4}(walker|walkers|cyclist) /.test(l));
    console.log(`\n== seed ${r.seed}: ${r.code ? 'FAILED' : 'passed'}`);
    for (const l of keep) if (l.trim()) console.log(l);
  }
  const bad = results.filter((r) => r.code);
  console.log(`\n${results.length - bad.length} of ${results.length} seeds passed${bad.length ? ` (failed: ${bad.map((r) => r.seed).join(', ')})` : ''}`);
  process.exit(bad.length ? 1 : 0);
}
const SEED = SEEDS[0];
const HZ = 30, DT = 1 / HZ;

let failures = 0;
function check(ok, label, detail = '') {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? `  (${detail})` : ''}`);
  if (!ok) failures++;
}

// ---- the world, as the browser builds it -----------------------------------------------------
const t0 = performance.now();
const ground = readJson('public/data/ground.json'); markDecks(ground);
const net = buildRoadnet(readJson('public/data/roadnet.json'));
const collision = buildCollision({
  models: readJson('public/data/building-models.json'), footprints: readJson('public/data/building-footprints.json'),
  river: readJson('public/data/river.json'), glbSegments: decodeGlbSegments(fs.readFileSync(path.join(ROOT, 'public', BAKED_SEGMENTS_PATH))).segments,
});
collision.setBounds(ground.bounds);
const layout = buildTransitLayout(ground);
collision.addWalls(layout.walls, 'transit');
const signals = createSignals({ roadnet: net, clock: { seconds: 0 } });
const t1 = performance.now();
const surface = createSurface({ ground, layout, net, collision });
const places = buildPlaces({ net, collision, layout, ground, surface, decks: createDecks(ground) });
const placesMs = performance.now() - t1;
console.log(`world ${(t1 - t0).toFixed(0)} ms, places ${placesMs.toFixed(0)} ms: ${places.spots.n} spots, ${places.benches.length} benches, ${places.racks.length} racks`);

// ---- where the tracks are (1.25 m either side of each track centre: rails and ties), 0.25 m raster -------------
const TR = 0.25, B = ground.bounds;
const tw = Math.ceil((B.maxX - B.minX) / TR) + 1, th = Math.ceil((B.maxZ - B.minZ) / TR) + 1;
const track = new Uint8Array(tw * th);
const ti = (x, z) => Math.floor((x - B.minX) / TR) + tw * Math.floor((z - B.minZ) / TR);
{
  const q = {};
  for (let s = 0; s <= layout.length; s += 0.25) {
    layout.at(s, q);
    if (q.y < -0.5) continue; // the open cut: fenced off anyway
    for (const side of [1, -1]) for (let d = -1.25; d <= 1.25; d += 0.125) {
      const off = side * q.h + d;
      track[ti(q.x + (q.ox / q.h) * off, q.z + (q.oz / q.h) * off)] = 1;
    }
  }
}
const railX = net.crossings.filter((c) => c.rail);
const walkX = net.crossings.filter((c) => c.walk);
function nearCrossing(x, z, list, margin) {
  for (const c of list) {
    const ax = c.a[0], az = c.a[1], ex = c.b[0] - ax, ez = c.b[1] - az, L2 = ex * ex + ez * ez;
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L2));
    if (Math.hypot(ax + ex * t - x, az + ez * t - z) < c.width / 2 + margin) return true;
  }
  return false;
}
function nearRailCrossing(x, z) {
  for (const c of railX) {
    const ax = c.a[0], az = c.a[1], ex = c.b[0] - ax, ez = c.b[1] - az, L2 = ex * ex + ez * ez;
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L2));
    if (Math.hypot(ax + ex * t - x, az + ez * t - z) < c.width / 2 + 1.0) return true;
  }
  return false;
}

// ---- run ---------------------------------------------------------------------------------------
const SITES = [
  { name: 'Marsh Plaza', x: 87, z: -30 },
  { name: 'busy crossing', x: 75.6, z: -1.2 },
  { name: 'BU East stop', x: 271, z: 31 },
  { name: 'west-end stop', x: -1453, z: -205 },
  { name: 'bus stop', x: 104, z: -16 },
];
const T0 = 1_780_000_000; // any clock value
const summary = [];
let toBuses = 0;
for (const site of SITES.filter((x) => x.name.toLowerCase().includes(SITE_FILTER.toLowerCase()))) {
  console.log(`\n${site.name} (${site.x}, ${site.z}), ${MINUTES} min at ${HZ} Hz from 13:00, seed ${SEED}`);
  const obstacles = createObstacles();
  const sim = createPeopleSim({ net, signals, collision, layout, places, seed: SEED }); sim.setElectric(MOTORS);
  const traffic = createTrafficSim({ net, signals, seed: 3 });
  const boxes = [];
  const env = { people: obstacles, trains: boxes, visible: null };
  trainBoxes(trainsAt(T0), layout, boxes);
  traffic.reset(T0, site.x, site.z, 13, env);
  const addTraffic = (ob) => {
    for (let q = 0; q < traffic.count; q++) {
      const i = traffic.act[q], h = traffic.heading[i], v = traffic.speed[i];
      ob.addBox(traffic.x[i], traffic.z[i], h, traffic.len[i] / 2, traffic.wid[i] / 2, -Math.sin(h) * v, -Math.cos(h) * v, traffic.type[i] === BUS ? KIND.bus : KIND.car, 0, traffic.type[i] === BUS && traffic.dwell[i] > 0 ? 1 : 0);
    }
    for (let k = 0; k < boxes.count; k++) { const b = boxes[k]; ob.addBox(b.x, b.z, b.heading, b.hl, b.hw, -Math.sin(b.heading) * b.v, -Math.cos(b.heading) * b.v, KIND.train); }
  };
  obstacles.swap(); addTraffic(obstacles); obstacles.swap(); addTraffic(obstacles);
  const tr0 = performance.now();
  sim.reset(T0, 13, site.x, site.z);
  const resetMs = performance.now() - tr0;
  const N = sim.N;

  // 6. hotspots populated at 13:00
  const hotEmpty = [];
  for (const h of places.hotspots) {
    if (!['plaza', 'busy', 'platform'].includes(h.kind)) continue;
    if (Math.hypot(h.x - site.x, h.z - site.z) > sim.P.radius - 30) continue;
    let n = 0;
    for (let i = 0; i < N; i++) if (sim.state[i] && Math.hypot(sim.x[i] - h.x, sim.z[i] - h.z) < h.r + 6) n++;
    if (!n) hotEmpty.push(h.name);
  }
  const startAlive = sim.alive;

  let intoCar = 0, bikeIntoCar = 0, carIntoBike = 0, carIntoWalker = 0, boarded = 0;
  let inside = 0, onRoad = 0, onTrack = 0, redStart = 0, holdStart = 0, jay = 0, entries = 0, stuckLong = 0;
  const roadRun = new Float32Array(N);
  const insideRun = new Float32Array(N), trackRun = new Float32Array(N);
  const overlap = new Map(); let overlapFail = 0, worstOverlap = 0;
  let msSum = 0, msMax = 0, steps = 0, aliveSum = 0, bikeSum = 0, waitSum = 0;
  const detail = [];
  const lastEntered = new Float64Array(N).fill(-1);
  // the live walkers sorted by x (an insertion sort: the order barely changes frame to frame),
  // so the pair and vehicle checks sweep a window instead of every walker
  const ord = new Int32Array(N); let nOrd = 0;
  const sortByX = () => {
    nOrd = 0;
    for (let i = 0; i < N; i++) if (sim.state[i]) ord[nOrd++] = i;
    for (let a = 1; a < nOrd; a++) { const v = ord[a], xv = sim.x[v]; let b = a - 1; while (b >= 0 && sim.x[ord[b]] > xv) { ord[b + 1] = ord[b]; b--; } ord[b + 1] = v; }
  };
  const firstAtX = (x) => { let lo = 0, hi = nOrd; while (lo < hi) { const m = (lo + hi) >> 1; if (sim.x[ord[m]] < x) lo = m + 1; else hi = m; } return lo; };
  const treadT = new Float32Array(N), treadX = new Float32Array(N), treadZ = new Float32Array(N); let treads = 0;
  const STEPS = Math.round(MINUTES * 60 * HZ);
  for (let k = 0; k < STEPS; k++) {
    const T = T0 + (k + 1) * DT, hours = 13 + ((k + 1) * DT) / 3600;
    obstacles.swap();
    trainBoxes(trainsAt(T), layout, boxes);
    traffic.step(DT, T, site.x, site.z, hours, env);
    addTraffic(obstacles);
    const aliveBefore = sim.alive;
    sim.step(DT, T, hours, site.x, site.z, obstacles);
    sim.writeObstacles(obstacles, KIND.person, KIND.bike);
    void aliveBefore;
    // 7. into a moving vehicle: this frame's vehicle bodies against walkers and cyclists
    if (k % 2 === 0 || k % 3 === 0) sortByX();
    if (k % 2 === 0) {
      for (let q = 0; q < traffic.count; q++) {
        const v = traffic.act[q], sp = traffic.speed[v];
        if (sp < 0.5) continue;
        const h = traffic.heading[v], sn = Math.sin(h), cs = Math.cos(h), hl = traffic.len[v] / 2, hw = traffic.wid[v] / 2;
        const vx = traffic.x[v], vz = traffic.z[v];
        if (Math.hypot(vx - site.x, vz - site.z) > 240) continue;
        const vl = net.lanes[traffic.lane[v]];
        if (vl && (vl.cls === 'motorway' || vl.cls === 'motorway_link')) continue; // on the motorway, below the street, its bridges and footbridges
        const inside = (x, z, pad) => { const dx = x - vx, dz = z - vz, f = -dx * sn - dz * cs, r = dx * cs - dz * sn; return Math.abs(f) < hl + pad && Math.abs(r) < hw + pad; };
        const reach = hl + hw + 0.2;
        for (let o = firstAtX(vx - reach); o < nOrd; o++) {
          const i = ord[o];
          if (sim.x[i] > vx + reach) break;
          if (!inside(sim.x[i], sim.z[i], 0.1)) continue;
          // only when the walker is the one moving in (the car brakes for people; a walker must not step into its side)
          const into = sim.vx[i] * (vx - sim.x[i]) + sim.vz[i] * (vz - sim.z[i]) > 0.3 * Math.hypot(vx - sim.x[i], vz - sim.z[i]);
          // on a marked crosswalk the walker has the right of way: a car moving into them there
          // is the car's doing (counted apart)
          const L = sim.leader[i] >= 0 ? sim.leader[i] : i;
          if (into && (sim.onEdgeCrossing[i] >= 0 || sim.onEdgeCrossing[L] >= 0)) { carIntoWalker++; continue; }
          if (into) { intoCar++; if (detail.length < 8) detail.push(`walker ${i} walks into a moving ${traffic.type[v] === BUS ? 'bus' : 'car'} at ${sim.x[i].toFixed(1)}, ${sim.z[i].toFixed(1)} state ${sim.state[i]}`); }
        }
        for (let i = 0; i < sim.NB; i++) {
          if (!sim.bAlive[i] || !inside(sim.bx[i], sim.bz[i], -0.1)) continue;
          // the cyclist riding in (a stopped rider hit by a turning car is the car's doing: counted apart)
          const fx = -Math.sin(sim.bh[i]), fz = -Math.cos(sim.bh[i]);
          if (sim.bv[i] < 1 || fx * (vx - sim.bx[i]) + fz * (vz - sim.bz[i]) <= 0) { carIntoBike++; continue; }
          bikeIntoCar++; if (detail.length < 8) detail.push(`cyclist ${i} inside a moving vehicle at ${sim.bx[i].toFixed(1)}, ${sim.bz[i].toFixed(1)}`);
        }
      }
    }
    boarded = `${sim.boarded} (${sim.boardedBus} to buses)`; if (k === STEPS - 1) toBuses += sim.boardedBus;
    const ms = sim.ms; msSum += ms; msMax = Math.max(msMax, k > 30 ? ms : 0); steps++;
    aliveSum += sim.alive; bikeSum += sim.cyclists; waitSum += sim.waiting;

    // the drawn figure: legs that go while the body stays (a second at walking pace, a hand's breadth covered)
    for (let i = 0; i < N; i++) {
      const X = sim.shown.x[i], Z = sim.shown.z[i];
      if (sim.state[i] && sim.shown.speed[i] >= 0.4) { treadT[i] += DT; if (treadT[i] < 1) continue; if (Math.hypot(X - treadX[i], Z - treadZ[i]) < 0.25) { treads++; if (detail.length < 6) detail.push(`walker ${i} treads on the spot at ${X.toFixed(1)}, ${Z.toFixed(1)}`); } }
      treadT[i] = 0; treadX[i] = X; treadZ[i] = Z;
    }
    for (let i = 0; i < N; i++) {
      if (!sim.state[i]) { insideRun[i] = trackRun[i] = roadRun[i] = 0; lastEntered[i] = -1; continue; }
      // 2, 3: starting across a crossing
      if (sim.enteredX[i] >= 0 && sim.enteredAt[i] === T && lastEntered[i] !== T) {
        lastEntered[i] = T; entries++;
        const c = net.crossings[sim.enteredX[i]];
        const s = signals.crossingAt(c.id, T);
        if (sim.enteredJay[i]) jay++;
        else if (s === 'stop') { redStart++; if (detail.length < 6) detail.push(`walker ${i} started across crossing ${c.id} on stop at t+${(k * DT).toFixed(1)}`); }
        if (c.rail && signals.holdAt(c.id, T)) { holdStart++; if (detail.length < 6) detail.push(`walker ${i} started across rail crossing ${c.id} during a hold`); }
      }
      // 5: stuck
      if ((sim.state[i] === ST.walk || sim.state[i] === ST.goto || sim.state[i] === ST.follow) && sim.still[i] > 90) { stuckLong++; if (detail.length < 6) detail.push(`walker ${i} still for 90 s at ${sim.x[i].toFixed(1)}, ${sim.z[i].toFixed(1)} state ${sim.state[i]}`); sim.still[i] = -1e9; }
    }
    // 1: buildings and tracks, every 10 steps (a third of a second)
    if (k % 10 === 0) {
      for (let i = 0; i < N; i++) {
        if (!sim.state[i]) continue;
        const x = sim.x[i], z = sim.z[i];
        const sp = sim.spotOf[i];
        const seated = sim.state[i] === ST.idle && sp >= 0 && places.spots.kind[sp] === SPOT.sit; // on a planter rim
        if (seated) { insideRun[i] = 0; continue; }
        if (!collision.isFree(x, z, 0.05)) { insideRun[i] += 10 * DT; if (insideRun[i] > 1.0) { inside++; insideRun[i] = -1e9; if (detail.length < 6) detail.push(`walker ${i} inside a building at ${x.toFixed(1)}, ${z.toFixed(1)}`); } } else if (insideRun[i] > 0) insideRun[i] = 0;
        const L = sim.leader[i] >= 0 ? sim.leader[i] : i;
        // a path that crosses (or runs in) a road in the data: on it, or at its kerb waiting for a gap
        const MR = sim.P.maxRoute, eNext = sim.rE[L * MR + sim.rK[L] + 1];
        const eNow = sim.rE[L * MR + sim.rK[L]];
        const onUnmarked = sim.onEdgeCrossing[L] === -2 || sim.onEdgeCrossing[i] === -2 || (eNow >= 0 && places.roadEdge[eNow] === 2 && sim.state[L] === ST.walk) || (eNext >= 0 && places.roadEdge[eNext] === 2 && sim.state[L] !== ST.idle);
        const boarding = sim.act[i] === sim.ACT.vanish && sim.state[i] === ST.goto; // stepping up into a bus at the kerb
        const crossingAlley = sim.state[L] === ST.goto && places.level(x, z); // (level with the lawn, once nothing is coming; who goes with him, too)
        if (places.roadClear(x, z) < -0.4 && !crossingAlley && !onUnmarked && !boarding && !nearCrossing(x, z, walkX, 1.2)) { roadRun[i] += 10 * DT; if (roadRun[i] > 1.0) { onRoad++; roadRun[i] = -1e9; if (detail.length < 6) detail.push(`walker ${i} on the road at ${x.toFixed(1)}, ${z.toFixed(1)} state ${sim.state[i]} edge ${sim.rE[i * sim.P.maxRoute + sim.rK[i]]} leader ${sim.leader[i]}`); } } else if (roadRun[i] > 0) roadRun[i] = 0;
        const c = ti(x, z);
        if (c >= 0 && c < track.length && track[c] && !nearRailCrossing(x, z) && sim.act[i] !== sim.ACT.board) /* (through the door of a train: tools/test_tram_ride.mjs) */ { trackRun[i] += 10 * DT; if (trackRun[i] > 0.5) { onTrack++; trackRun[i] = -1e9; if (detail.length < 6) detail.push(`walker ${i} on the tracks at ${x.toFixed(1)}, ${z.toFixed(1)} state ${sim.state[i]}`); } } else if (trackRun[i] > 0) trackRun[i] = 0;
      }
    }
    // 4: overlaps, every 3 steps
    if (k % 3 === 0) {
      const seen = new Set();
      for (let a = 0; a < nOrd; a++) {
        const i0 = ord[a];
        for (let b = a + 1; b < nOrd; b++) {
          const j0 = ord[b];
          if (sim.x[j0] - sim.x[i0] > 0.35) break;
          const i = Math.min(i0, j0), j = Math.max(i0, j0);
          const gi = sim.leader[i] >= 0 ? sim.leader[i] : i;
          const dx = sim.x[j] - sim.x[i], dz = sim.z[j] - sim.z[i];
          if (dx * dx + dz * dz > 0.35 * 0.35) continue;
          const gj = sim.leader[j] >= 0 ? sim.leader[j] : j;
          if (gi === gj) continue;
          const key = i * N + j; seen.add(key);
          const t = (overlap.get(key) ?? 0) + 3 * DT;
          overlap.set(key, t); worstOverlap = Math.max(worstOverlap, t);
          if (t > 3 && t - 3 * DT <= 3) { overlapFail++; if (detail.length < 6) detail.push(`walkers ${i} and ${j} overlap at ${sim.x[i].toFixed(1)}, ${sim.z[i].toFixed(1)} states ${sim.state[i]} ${sim.state[j]}`); }
        }
      }
      for (const key of overlap.keys()) if (!seen.has(key)) overlap.delete(key);
    }
  }
  const s = {
    site: site.name, resetMs, startAlive, alive: aliveSum / steps, bikes: bikeSum / steps, waiting: waitSum / steps,
    ms: msSum / steps, msMax, entries, jay,
  };
  summary.push(s);
  console.log(`  warm start ${resetMs.toFixed(0)} ms, ${startAlive} people; average ${s.alive.toFixed(0)} people, ${s.bikes.toFixed(1)} cyclists, ${s.waiting.toFixed(0)} waiting; step ${s.ms.toFixed(2)} ms (max ${msMax.toFixed(1)}); ${entries} crossings started, ${jay} jaywalks`);
  for (const d of detail) console.log(`    ${d}`);
  check(!inside, 'nobody inside a building', `${inside}`);
  check(!intoCar, 'nobody walks into a moving vehicle', `${intoCar}`);
  check(!bikeIntoCar, 'no cyclist rides through a vehicle', `${bikeIntoCar}`);
  console.log(`    ${traffic.count} vehicles around; ${boarded} people boarded buses and trains; ${carIntoBike} frames a vehicle overlapped a stopped or slow cyclist, ${carIntoWalker} a walker on a crosswalk (traffic's side)`);
  check(!onRoad, 'nobody on the road away from a crossing', `${onRoad}`);
  check(!onTrack, 'nobody on the tracks away from a crossing', `${onTrack}`);
  check(!redStart, 'nobody starts across a signalized crossing on stop (jaywalks aside)', `${redStart}`);
  check(!holdStart, 'nobody starts across the rail reservation during a train hold', `${holdStart}`);
  check(!overlapFail, 'no two walkers overlap for more than 3 s', `${overlapFail}, longest ${worstOverlap.toFixed(1)} s`);
  check(!treads, 'nobody treads on the spot', `${treads} s`);
  check(!stuckLong, 'nobody stands still for 90 s unless waiting, standing or sitting', `${stuckLong}`);
  check(!hotEmpty.length, 'every hotspot in the area has people at 13:00', hotEmpty.join(', '));
}

if (!SITE_FILTER) check(toBuses > 0, 'people get on the buses at their stops', `${toBuses}`);

// ---- 8. fewer people, and more again, while running ------------------------------------------------
// The camera stands at the focus and looks round once in 90 s. Whoever is in view may neither vanish nor appear
// (but for those who step into a train or a bus, or out of one).
if ('share'.includes(SITE_FILTER.toLowerCase())) {
  const site = SITES[0], sim = createPeopleSim({ net, signals, collision, layout, places, seed: SEED }), N = (sim.setElectric(MOTORS), sim.N), notes = [], counts = [], bikes = [];
  let yaw = 0, k = 0, vanished = 0, appeared = 0, waitLow = 0, waitN = 0, stray = 0, over = 0;
  const seen = (x, z) => { const dx = x - site.x, dz = z - site.z, d = Math.hypot(dx, dz); return d < 150 && (d < 1.2 || -dx * Math.sin(yaw) - dz * Math.cos(yaw) > d * 0.6 - 1.2); };
  sim.visible = seen;
  const atStop = (i) => sim.state[i] === ST.idle && sim.spotOf[i] >= 0 && [SPOT.platform, SPOT.bus].includes(places.spots.kind[sim.spotOf[i]]);
  const stops = () => { let n = 0; for (let i = 0; i < N; i++) if (atStop(i)) n++; return n; };
  const nearStop = (x, z) => places.hotspots.some((h) => (h.kind === 'platform' || h.kind === 'bus') && Math.hypot(h.x - x, h.z - z) < h.r + 25);
  sim.setShare(0.5); sim.reset(T0, 13, site.x, site.z); const half = sim.alive, halfStops = stops(), halfBikes = sim.cyclists;
  sim.setShare(1); sim.reset(T0, 13, site.x, site.z); const full = sim.alive, fullStops = stops(), fullBikes = sim.cyclists;
  const was = new Int32Array(N), px = new Float32Array(N), pz = new Float32Array(N), bWas = new Int32Array(sim.NB), bpx = new Float32Array(sim.NB), bpz = new Float32Array(sim.NB);
  const walking = () => { let n = 0; for (let i = 0; i < N; i++) if (sim.state[i] && sim.act[i] !== sim.ACT.spot && sim.act[i] !== sim.ACT.groupStand) n++; return n; };
  const watch = (seconds, low = false) => {
    for (const end = k + seconds * HZ; k < end; k++) {
      yaw = k * DT / 90 * 2 * Math.PI;
      for (let i = 0; i < N; i++) { was[i] = sim.state[i] && sim.act[i] !== sim.ACT.vanish && sim.act[i] !== sim.ACT.board ? sim.look[i] + 1 : 0; if (sim.state[i] && !was[i]) was[i] = -1; px[i] = sim.x[i]; pz[i] = sim.z[i]; }
      for (let i = 0; i < sim.NB; i++) { bWas[i] = sim.bAlive[i] ? sim.bLook[i] + 1 : 0; bpx[i] = sim.bx[i]; bpz[i] = sim.bz[i]; }
      sim.step(DT, T0 + (k + 1) * DT, 13 + (k + 1) * DT / 3600, site.x, site.z, null);
      for (let i = 0; i < N; i++) {
        const now = sim.state[i] ? sim.look[i] + 1 : 0;
        if (now && i >= sim.used) stray++;
        if (was[i] === now || (was[i] < 0 && now)) continue;
        if (was[i] > 0 && seen(px[i], pz[i])) { vanished++; if (notes.length < 6) notes.push(`walker vanished at ${px[i].toFixed(0)}, ${pz[i].toFixed(0)}, second ${(k * DT).toFixed(1)}`); }
        if (now && seen(sim.x[i], sim.z[i]) && !nearStop(sim.x[i], sim.z[i])) { appeared++; if (notes.length < 6) notes.push(`walker appeared at ${sim.x[i].toFixed(0)}, ${sim.z[i].toFixed(0)}, second ${(k * DT).toFixed(1)}`); }
      }
      for (let i = 0; i < sim.NB; i++) {
        const now = sim.bAlive[i] ? sim.bLook[i] + 1 : 0;
        if (now && i >= sim.usedB) stray++;
        if (bWas[i] !== now && ((bWas[i] && seen(bpx[i], bpz[i])) || (now && seen(sim.bx[i], sim.bz[i])))) { if (now) appeared++; else vanished++; if (notes.length < 6) notes.push(`cyclist ${now ? 'appeared' : 'vanished'} in view, second ${(k * DT).toFixed(1)}`); }
      }
      if (low && k % HZ === 0) { waitLow += stops(); waitN++; over = Math.max(over, walking() - sim.target); }
    }
    counts.push(walking()); bikes.push(sim.cyclists);
  };
  watch(10); sim.setShare(0.5); watch(90); watch(60, true); sim.setShare(1); watch(120);
  console.log(`\nshare of the usual number, ${site.name}, seed ${SEED}: starts with ${full} people (${fullStops} at stops, ${fullBikes} cyclists) at 1, ${half} (${halfStops}, ${halfBikes}) at 0.5; walking ${counts.join(', ')} and cycling ${bikes.join(', ')} after 10 s at 1, 90 s and 150 s at 0.5, 120 s at 1; ${(waitLow / waitN).toFixed(0)} at the stops at 0.5`);
  for (const n of notes) console.log(`    ${n}`);
  // (a full start does not always find room for every cyclist; half of what the simulation can hold is half all the same)
  check(half < full * 0.7 && half > full * 0.4 && halfBikes <= Math.max(fullBikes * 0.62, sim.NB / 2), 'half the share starts with about half the people', `${half} of ${full}, ${halfBikes} of ${fullBikes} cyclists`);
  // (a train that empties puts some over the target for a moment)
  check(counts[1] < counts[0] * 0.75 && over <= 25 && bikes[1] <= sim.NB / 2 && counts[3] > counts[0] * 0.85 && bikes[3] > bikes[1] * 1.5, 'the number follows the share while running', `${counts.join(', ')}, at most ${over} over the target; cyclists ${bikes.join(', ')}`);
  check(!vanished && !appeared, 'nobody vanishes or appears in view', `${vanished}, ${appeared}`);
  // (5 to 17 on average over 18 crowds, before and after companions got on together: a train takes everybody along)
  check(waitLow / waitN >= Math.min(4, fullStops / 3) && halfStops >= fullStops * 0.6, 'people wait at the stops at half the share', `${(waitLow / waitN).toFixed(1)}, ${halfStops} of ${fullStops} at the start`);
  check(!stray, 'everybody is in the slots the loops walk over', `${stray}`);
}

// ---- 9. trunks and lamp posts ------------------------------------------------------------------------
// Posts put where people were seen walking: once the simulation knows of them, they step round nearly all of them.
if ('posts'.includes(SITE_FILTER.toLowerCase())) {
  const site = SITES[0], list = [], R = 0.12, cells = new Map(); let told = null, blind = null;
  for (const mode of ['look', 'blind', 'told']) {
    const sim = createPeopleSim({ net, signals, collision, layout, places, seed: SEED }); sim.setPosts(mode === 'told' ? Float32Array.from(list) : null);
    sim.reset(T0, 13, site.x, site.z); let inside = 0, walked = 0, still = 0;
    for (let k = 0; k < 60 * HZ; k++) {
      sim.step(DT, T0 + (k + 1) * DT, 13, site.x, site.z, null); if (k % 5) continue;
      for (let i = 0; i < sim.N; i++) {
        if (!sim.state[i] || sim.speed[i] < 0.5) { if (sim.state[i] && sim.still[i] > 30 && sim.state[i] === ST.follow) still++; continue; }
        const x = sim.x[i], z = sim.z[i], cell = `${Math.floor(x / 5)},${Math.floor(z / 5)}`; walked++;
        if (mode === 'look') { if (k > 10 * HZ && !cells.has(cell) && places.roadClear(x, z) > 0.8 && places.straightClear(x - 0.8, z - 0.8, x + 0.8, z + 0.8) && places.straightClear(x - 0.8, z + 0.8, x + 0.8, z - 0.8)) { cells.set(cell, [x, z]); list.push(x, z, R, 0); } } else { const c = cells.get(cell); if (c && Math.hypot(x - c[0], z - c[1]) < R + 0.05) inside++; }
      }
    }
    if (mode === 'blind') blind = { inside, walked }; else if (mode === 'told') told = { inside, walked, still };
  }
  check(cells.size > 50 && blind.inside > 20 && told.inside < blind.inside * 0.1 && told.walked > blind.walked * 0.93, 'people step round trunks and posts', `${cells.size} posts; inside one ${told.inside} times of ${told.walked}, without knowing of them ${blind.inside} of ${blind.walked}`);
}

// ---- 10. the season (src/season-choice.js) ---------------------------------------------------------
// By the lawns above the river at 14:00: in summer everything is as without a season; in winter nobody comes to sit on the grass, and fewer sit on benches.
if ('season'.includes(SITE_FILTER.toLowerCase())) {
  const lawn = places.hotspots.find((h) => h.kind === 'lawn'), run = (options, at = lawn, seed = SEED) => {
    const sim = createPeopleSim({ net, signals, collision, layout, places, seed, options }); let grass = 0, seats = 0, sum = 0; sim.reset(T0, 14, at.x, at.z);
    for (let k = 0; k < 40 * HZ; k++) sim.step(DT, T0 + (k + 1) * DT, 14 + (k + 1) * DT / 3600, at.x, at.z, null);
    for (let i = 0; i < sim.N; i++) if (sim.state[i]) { const s = sim.spotOf[i], kind = s >= 0 ? places.spots.kind[s] : -1; if (kind === SPOT.grass) grass++; else if (kind === SPOT.bench || kind === SPOT.sit || kind === SPOT.table) seats++; sum += sim.x[i] + sim.z[i]; }
    return { grass, seats, sum, alive: sim.alive };
  };
  const usual = run({}), summer = run(TIMES_OF_YEAR.summer), winter = run(TIMES_OF_YEAR.winter), say = (r) => `${r.grass} on the grass, ${r.seats} on seats, ${r.alive} in all`;
  check(JSON.stringify(usual) === JSON.stringify(summer), 'summer is what there was without a season', say(usual));
  check(usual.grass > 5 && winter.grass === 0 && winter.alive > usual.alive * 0.6, 'in winter nobody sits on the lawns', say(winter));
  const seats = (options) => [0, 100, 200, 300].reduce((n, k) => n + run(options, SITES[0], SEED + k).seats, 0); // (four crowds: in one there are some seven)
  const warm = seats({}), cold = seats(TIMES_OF_YEAR.winter); check(warm > 20 && cold < warm * 0.7, 'and fewer on the benches of the square', `${warm}, ${cold}`);
}

console.log('\nsummary');
for (const s of summary) console.log(`  ${s.site.padEnd(14)} people ${s.alive.toFixed(0).padStart(4)}  cyclists ${s.bikes.toFixed(1).padStart(5)}  waiting ${s.waiting.toFixed(0).padStart(3)}  step ${s.ms.toFixed(2)} ms  warm start ${s.resetMs.toFixed(0)} ms  jaywalks ${s.jay}/${s.entries}`);
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall people checks passed');
process.exit(failures ? 1 : 0);

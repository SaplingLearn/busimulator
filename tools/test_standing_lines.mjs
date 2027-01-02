#!/usr/bin/env node
// Nobody stands in a line for minutes: not behind a double-parked car, not at a light whose green a train has eaten, not at people who wait at the kerb.
//   node tools/test_standing_lines.mjs [seed ...] [--old folder]     (--old: the sources of another version, to see what they did)
// The lights: over the whole while after which their turns and the trains repeat, second by second. The cars: traffic alone round the
// plaza, for 4.6 minutes from starts where lines stood for three to four minutes before.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const at = process.argv.indexOf('--old'), SRC = at > 0 ? path.resolve(process.argv[at + 1]) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
const from = (f) => import(path.join(SRC, f));
const { buildRoadnet } = await from('roadnet.js'), { joinLanes } = await from('beyond-ways.js'), { createSignals } = await from('signals.js'), { buildTransitLayout } = await from('transit-data.js');
const { SERVICE, trainsAt } = await from('transit-schedule.js'), { createTrafficSim, trainBoxes, TRAFFIC, TYPES } = await from('traffic-sim.js');
const { createPeopleSim } = await from('people-sim.js'), { createObstacles, KIND } = await from('obstacles.js'), { loadWorld } = await import('./robot/world.mjs');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), json = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
let failures = 0; const check = (ok, what, more = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); if (!ok) failures++; };
const raw = json('public/data/roadnet.json'); joinLanes(raw, json('public/data/beyond.json'));
const net = buildRoadnet(raw), signals = createSignals({ roadnet: net, clock: { seconds: 0 } }), layout = buildTransitLayout(json('public/data/ground.json'));

console.log('lights beside the tracks');
{
  const gcd = (a, b) => (b ? gcd(b, a % b) : a), waits = [], odd = [], clash = [], across = []; let turns = 0, late = 0;
  for (const sig of signals.list) {
    const lanes = net.lanes.filter((l) => l.stop?.signal === sig.id && l.stop.phase >= 0 && !l.closed), walks = net.crossings.filter((c) => c.signal === sig.id && c.walkTimes), D = sig.cycle * SERVICE.headway / gcd(sig.cycle, SERVICE.headway);
    if (!lanes.some((l) => l.stop.crossings.some((c) => net.crossings[c].rail))) continue;
    turns += D / sig.cycle; late += sig.late ? sig.late.filter((d) => d >= 0).length : 0;
    const N = D * 2, L = lanes.map((l) => { const s = new Array(N); for (let k = 0; k < N; k++) s[k] = signals.laneAt(l.id, k / 2); return s; }), W = walks.map((c) => { const s = new Array(N); for (let k = 0; k < N; k++) s[k] = signals.crossingAt(c.id, k / 2); return s; });
    lanes.forEach((l, q) => { // the longest time without 4 s of green; and no green that ends without yellow, unless a train comes (then it is short)
      let red = 0, green = 0, most = 0; for (let k = 0; k < 2 * N; k++) { const s = L[q][k % N]; if (s === 'g') { if (++green === 8) { most = Math.max(most, red); red = 0; } } else { if (green < 8) red += green; green = 0; red++; } if (s === 'r' && L[q][(k + N - 1) % N] === 'g' && k < N) odd.push(`lane ${l.id} at ${k / 2} s`); }
      waits.push([most / 2, l]);
    });
    walks.forEach((c, q) => { for (let k = 0; k < N; k++) if (W[q][k] === 'stop' && W[q][(k + N - 1) % N] === 'walk') odd.push(`crossing ${c.id} at ${k / 2} s`); });
    // who has green together in an ordinary turn may; nobody else does in a late one
    const inTurn = new Set(); for (const a of lanes) for (const b of lanes) if (a.stop.phase === b.stop.phase) inTurn.add(`${a.id}/${b.id}`);
    lanes.forEach((a, q) => { for (let p = q + 1; p < lanes.length; p++) if (!inTurn.has(`${a.id}/${lanes[p].id}`)) for (let k = 0; k < N; k++) if (L[q][k] !== 'r' && L[p][k] !== 'r') { clash.push(`${a.id}/${lanes[p].id} at ${k / 2} s`); break; } });
    lanes.forEach((l, q) => walks.forEach((c, p) => { if (l.stop.crossings.includes(c.id)) for (let k = 0; k < N; k++) if (L[q][k] !== 'r' && W[p][k] === 'walk') { across.push(`crossing ${c.id}, lane ${l.id} at ${k / 2} s`); break; } }));
  }
  waits.sort((a, b) => b[0] - a[0]); const near = waits.filter(([, l]) => Math.hypot(l.pts.at(-2), l.pts.at(-1)) < 1400);
  check(near[0][0] <= 130, 'no street waits for its green longer than a turn and a train', `${near[0][0]} s at lane ${near[0][1].id}; ${turns} turns, ${late} late; at the map's end ${waits[0][0]} s`);
  check(!odd.length, 'every green ends with yellow, every walk with a flashing hand', odd.slice(0, 3).join('; '));
  check(!clash.length, 'no two phases are open together, in a late turn either', clash.slice(0, 3).join('; '));
  check(!across.length, 'nobody is sent across a lane that has green', across.slice(0, 3).join('; '));
}

console.log('behind a double-parked car');
const boxes = Array.from({ length: 16 }, () => ({ x: 0, z: 0, heading: 0, hl: 0, hw: 0, v: 0 })), HZ = 30, [fx, fz] = [80, -32.6], HOUR = 10.4, MIN = 4.6, asked = process.argv.slice(2, at > 0 ? at : undefined).map(Number).filter((n) => n > 0);
let parked = 0, wait = 0, whose = '', reach = Infinity, blinked = 0, over = 0; const lines = [], near = [];
for (const seed of asked.length ? asked : [2, 5, 10, 13]) {
  const sim = createTrafficSim({ net, signals, seed }), T0 = 1_780_000_000 + seed * 37, stood = new Map(), behind = new Map(), seen = new Set(); let yaw = 0, most = 0;
  const env = { people: null, trains: boxes, visible: (x, z, r) => { const dx = x - fx, dz = z - fz, d = Math.hypot(dx, dz); return d < 420 && (d < r || -dx * Math.sin(yaw) - dz * Math.cos(yaw) > d * 0.6 - r); } };
  trainBoxes(trainsAt(T0), layout, boxes); sim.reset(T0, fx, fz, HOUR, env);
  for (let k = 0; k < MIN * 60 * HZ; k++) {
    const t = T0 + (k + 1) / HZ; yaw = k / HZ / 90 * 6.283; trainBoxes(trainsAt(t), layout, boxes); sim.step(1 / HZ, t, fx, fz, HOUR + k / HZ / 3600, env); if (k % HZ) continue;
    let n = 0, spot = ''; const by = new Map();
    for (let q = 0; q < sim.count; q++) {
      const i = sim.act[q], id = sim.serial[i]; if (sim.dpark[i] > 0) { if (!seen.has(id)) { seen.add(id); parked++; reach = Math.min(reach, sim.s[i] - sim.len[i]); } continue; }
      const c = stood.get(id); if (!c || Math.hypot(c.x - sim.x[i], c.z - sim.z[i]) > 0.4) stood.set(id, { x: sim.x[i], z: sim.z[i], t: k ? 0 : sim.still[i] }); else if (++c.t > 150) { const l = `${sim.lane[i]}`; by.set(l, (by.get(l) ?? 0) + 1); }
      const j = sim.blockBy[i]; if (j >= 0 && sim.dpark[j] > 0 && sim.speed[i] < 0.2) { const w = (behind.get(id) ?? 0) + 1; behind.set(id, w); if (w > 1 && sim.brake[i] & 12) blinked++; if (w === 2) near.push((sim.s[j] - sim.len[j] - sim.s[i]) / sim.len[i]); if (w > wait) { wait = w; whose = `a ${TYPES[sim.type[i]].name} at ${sim.x[i].toFixed(0)}, ${sim.z[i].toFixed(0)}, seed ${seed}`; } } else behind.set(id, 0);
    }
    for (const [l, c] of by) { n += c; spot += ` lane ${l}: ${c}`; } if (n > most) { most = n; lines[seed] = `seed ${seed}: ${n} at ${k / HZ} s,${spot}`; }
  }
  if (most < 4) lines[seed] = undefined;
}
const bad = lines.filter(Boolean);
check(!bad.length, 'no four cars stand for more than 150 s', bad.join('; '));
check(parked >= 8, 'some still double-park', `${parked}`);
check(wait < 75, 'who comes up behind one gets past', `at most ${wait} s, ${whose}`);
check(reach > TRAFFIC.doublePark.busStopClear + 15, 'and he leaves room for a line behind him', `at least ${reach.toFixed(0)} m to the crossing`);
check(blinked > 0, 'who waits behind him has his blinker on', `${blinked} s`);

console.log('Kenmore at half past five');
{ // the inner lane westbound crosses the oncoming avenue: with its green beside theirs 3 to 13 cars got over in five minutes, and the line stood back to the next light
  const l = net.lanes.find((q) => q.kind === 'lane' && q.stop?.signal >= 0 && Math.hypot(q.pts.at(-2) - 886, q.pts.at(-1) - 116) < 2.5), over = [];
  for (const seed of [1, 2]) {
    const sim = createTrafficSim({ net, signals, seed }), T0 = 1_780_000_000 + seed * 37, env = { people: null, trains: boxes }, was = new Map(); let n = 0; trainBoxes(trainsAt(T0), layout, boxes); sim.reset(T0, 920, 30, 17.5, env);
    for (let k = 0; k < 300 * HZ; k++) { const t = T0 + (k + 1) / HZ; trainBoxes(trainsAt(t), layout, boxes); sim.step(1 / HZ, t, 920, 30, 17.5, env); if (k % 6) continue; for (let q = 0; q < sim.count; q++) { const i = sim.act[q], id = sim.serial[i]; if (was.get(id) === l.id && sim.lane[i] !== l.id) n++; was.set(id, sim.lane[i]); } }
    over.push(n);
  }
  check(Math.min(...over) >= 20, 'who turns across the oncoming avenue gets over', `${over.join(' and ')} cars in five minutes`);
}

console.log('past people who wait at the kerb');
{ // they wait for him to leave the crossing, he for them to step aside: each where such a pair stood for minutes. The third is a cyclist, long and narrow, who keeps back (see below)
  const at = [[198.46, 39.54], [63.3, 3.8], [-149.87, -18.09, 0.31]], n = at.length, bike = at.map((p) => p.length > 2), zero = at.map(() => 0);
  const people = { count: n, kind: bike.map((b) => (b ? 2 : 1)), x: at.map((p) => p[0]), z: at.map((p) => p[1]), r: bike.map((b) => (b ? 0.96 : 0.28)), hl: bike.map((b) => (b ? 0.9 : 0.28)), hw: bike.map((b) => (b ? 0.32 : 0.28)), heading: at.map((p) => p[2] ?? 0), vx: zero, vz: zero };
  for (const seed of [1, 2]) {
    const sim = createTrafficSim({ net, signals, seed }), T0 = 1_780_000_000 + seed * 41, env = { people, trains: boxes }, stand = new Map(), worst = at.map(() => 0), past = at.map(() => new Set()); let close = Infinity, closeBike = Infinity;
    trainBoxes(trainsAt(T0), layout, boxes); sim.reset(T0, fx, fz, HOUR, env);
    for (let k = 0; k < 3 * 60 * HZ; k++) {
      const t = T0 + (k + 1) / HZ; trainBoxes(trainsAt(t), layout, boxes); sim.step(1 / HZ, t, fx, fz, HOUR, env); if (k % 6) continue;
      for (let q = 0; q < sim.count; q++) {
        const i = sim.act[q], id = sim.serial[i], m = at.findIndex(([x, z]) => Math.hypot(sim.x[i] - x, sim.z[i] - z) < 9); if (m < 0) continue;
        const h = sim.heading[i], dx = at[m][0] - sim.x[i], dz = at[m][1] - sim.z[i], along = Math.abs(dx * Math.sin(h) + dz * Math.cos(h));
        if (along < sim.len[i] / 2) past[m].add(id);
        for (let u = bike[m] ? -0.58 : 0; u < 0.6; u += bike[m] ? 0.29 : 1) { // (the cyclist: along his wheels, half a handlebar wide)
          const px = dx + Math.sin(at[m][2] ?? 0) * u, pz = dz + Math.cos(at[m][2] ?? 0) * u, a = Math.abs(px * Math.sin(h) + pz * Math.cos(h)) - sim.len[i] / 2, b = Math.abs(px * Math.cos(h) - pz * Math.sin(h)) - sim.wid[i] / 2;
          const gap = Math.hypot(Math.max(0, a), Math.max(0, b)) + Math.min(0, Math.max(a, b)); if (bike[m]) closeBike = Math.min(closeBike, gap - 0.32); else close = Math.min(close, gap);
        }
        const w = sim.speed[i] < 0.1 && sim.reason[i] === 5 && sim.blockBy[i] < 0 ? (stand.get(id) ?? 0) + 6 / HZ : 0; stand.set(id, w); worst[m] = Math.max(worst[m], w);
      }
    }
    check(Math.max(...worst) < 20 && past.every((s) => s.size > 1), `a car goes on past somebody who stands beside its way, seed ${seed}`, `waits at most ${worst.map((w) => w.toFixed(0)).join(' and ')} s; ${past.map((s) => s.size).join(' and ')} cars past`);
    check(close > 0.15 && closeBike > 0, 'and does not touch him', `${close.toFixed(2)} m from the middle of a walker to its side, ${closeBike.toFixed(2)} m from a cyclist`);
  }
}
{ // a car on its way across stands with its nose in the line of a cyclist: he rolls back a step, so that it can go on
  const w = await loadWorld(), sim = createPeopleSim({ net, signals: w.signals, collision: w.base, layout: w.layout, places: w.places, seed: 1 }), ob = createObstacles(); let back = 0;
  for (let seed = 1; seed <= 6 && back < 1; seed++) { // (until somebody rides up there)
    const T0 = 1_780_000_000 + seed * 370, first = new Map(); sim.reset(T0, 13, -152, -20, seed);
    for (let k = 0; k < 240 * HZ && back < 1; k++) {
      ob.addBox(-151.5, -18.6, -0.04, 2.4, 0.92, 0, 0, KIND.car); ob.swap(); sim.step(1 / HZ, T0 + (k + 1) / HZ, 13, -152, -20, ob);
      for (let i = 0; i < sim.NB; i++) {
        if (!sim.bAlive[i] || sim.bv[i] > 0.02 || Math.hypot(sim.bx[i] + 150, sim.bz[i] + 19) > 3) { first.delete(i); continue; }
        if (!first.has(i)) first.set(i, [sim.bx[i], sim.bz[i]]); else { const [x, z] = first.get(i); back = Math.max(back, Math.hypot(sim.bx[i] - x, sim.bz[i] - z)); }
      }
    }
  }
  check(back >= 1, 'a cyclist before whose wheel a car stands rolls back a step', `${back.toFixed(1)} m`);
}
console.log(failures ? `standing lines: ${failures} FAILED` : 'standing lines: all good'); process.exit(failures ? 1 : 0);

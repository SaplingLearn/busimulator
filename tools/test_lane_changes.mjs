#!/usr/bin/env node
// A car that changes lanes drives over: it turns its nose first and its tail follows, and who stands stays where he is.
//   node tools/test_lane_changes.mjs [minutes] [--sim ../src/traffic-sim.js]
// In every step of every lane change: how far the middle of the vehicle goes to its own side (not where it points), how much
// it turns; and that they still get past who is double-parked, and nobody is stuck half way for long.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRoadnet } from '../src/roadnet.js';
import { joinLanes } from '../src/beyond-ways.js';
import { createSignals } from '../src/signals.js';
import { buildTransitLayout } from '../src/transit-data.js';
import { trainsAt } from '../src/transit-schedule.js';
import { toWorld } from '../src/frame.js';

const at = process.argv.indexOf('--sim'), { createTrafficSim, trainBoxes } = await import(at > 0 ? process.argv[at + 1] : '../src/traffic-sim.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), json = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const MINUTES = Number(process.argv[2]) || 4, HZ = 30, DEG = 180 / Math.PI;
let failures = 0; const check = (ok, what, more = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); if (!ok) failures++; };
const raw = json('public/data/roadnet.json'); joinLanes(raw, json('public/data/beyond.json'));
const net = buildRoadnet(raw), signals = createSignals({ roadnet: net, clock: { seconds: 0 } }), layout = buildTransitLayout(json('public/data/ground.json'));
const boxes = Array.from({ length: 16 }, () => ({ x: 0, z: 0, heading: 0, hl: 0, hw: 0, v: 0 }));

for (const [name, lng, lat, hours, seed] of [['Marsh Plaza, 17:30', -71.1066, 42.3503, 17.5, 3], ['Kenmore, 17:30', -71.0958, 42.3489, 17.5, 5], ["Packard's Corner, 13:00", -71.1163, 42.3520, 13, 7]]) {
  const sim = createTrafficSim({ net, signals, seed }), [fx, fz] = toWorld(lng, lat), env = { people: null, trains: boxes }, t0 = 1000, was = new Map(), on = new Map();
  sim.reset(t0, fx, fz, hours, env);
  let slides = 0, worst = 0, crept = 0, most = 0, longest = 0, turns = 0, n = 0, who = '', waits = 0, whose = ''; const behind = new Map(), stuckAt = []; const first = [];
  for (let k = 0; k < MINUTES * 60 * HZ; k++) {
    const t = t0 + k / HZ; trainBoxes(trainsAt(t), layout, boxes); sim.step(1 / HZ, t, fx, fz, hours, env);
    for (let q = 0; q < sim.count; q++) { // (the middle of a car that turns does go a little aside: its rear axle is what follows straight)
      const i = sim.act[q], id = sim.serial[i], b = was.get(id), g = sim.latOff[i] !== 0, h = sim.heading[i];
      if (b && g && b.g) {
        const dx = sim.x[i] - b.x, dz = sim.z[i] - b.z, m = (h + b.h) / 2, along = -dx * Math.sin(m) - dz * Math.cos(m), side = Math.abs(dx * Math.cos(m) - dz * Math.sin(m)), slip = Math.atan2(side, Math.max(1e-6, along)) * DEG;
        n++; if (along > 0.01) { if (slip > worst) worst = slip; if (slip > 18) { slides++; if (first.length < 3) first.push(`${sim.x[i].toFixed(0)}, ${sim.z[i].toFixed(0)} at ${sim.speed[i].toFixed(1)} m/s ${slip.toFixed(0)} deg, ${sim.latOff[i].toFixed(1)} m beside, type ${sim.type[i]}, lane ${sim.lane[i]} from ${sim.gLane[i]}`); } } else crept = Math.max(crept, side * HZ);
        let turned = Math.abs(h - b.h); if (turned > Math.PI) turned = 2 * Math.PI - turned; most = Math.max(most, turned * HZ * DEG);
      }
      { const j = sim.blockBy[i], c = j >= 0 && sim.dpark[j] > 0 && sim.speed[i] < 0.2 && !g ? (behind.get(id) ?? 0) + 1 / HZ : 0; behind.set(id, c); if (c > 40 && c < 40 + 1 / HZ) stuckAt.push(`${id} gap ${sim.gap[i].toFixed(1)} type ${sim.type[i]} s ${sim.s[i].toFixed(0)} at ${(k / HZ).toFixed(0)} s, other's s ${sim.s[j].toFixed(0)} lane ${sim.lane[i]}/${sim.lane[j]}`); if (c > waits) { waits = c; whose = `${sim.x[i].toFixed(0)}, ${sim.z[i].toFixed(0)}: type ${sim.type[i]}, gap ${sim.gap[i].toFixed(1)}, reason ${sim.reason[i]}, lane ${sim.lane[i]}`; } }
      if (g) { const c = on.get(id) ?? 0; if (!c) turns++; on.set(id, c + 1 / HZ); if (c > longest) { longest = c; who = `${sim.x[i].toFixed(0)}, ${sim.z[i].toFixed(0)}: type ${sim.type[i]}, ${sim.latOff[i].toFixed(2)} m beside, reason ${sim.reason[i]}, gap ${sim.gap[i].toFixed(2)}, held by type ${sim.type[sim.blockBy[i]] ?? sim.blockBy[i]}${sim.dpark[sim.blockBy[i]] > 0 ? ' (double-parked)' : ''}`; } } else on.delete(id);
      was.set(id, { x: sim.x[i], z: sim.z[i], h, g });
    }
  }
  console.log(`${name}: ${turns} lane changes in ${MINUTES} min, ${sim.count} vehicles`);
  check(turns > 3, 'they change lanes');
  check(!slides, 'and go where they point', `at most ${worst.toFixed(1)} deg beside it; ${slides} of ${n} steps over 18${first.length ? `: ${first.join('; ')}` : ''}`);
  check(crept < 0.05, 'who stands does not move to the side', `${crept.toFixed(2)} m/s`);
  check(most < 60, 'they turn as fast as a car can', `${most.toFixed(0)} deg/s`);
  check(waits < 150, 'who comes up behind a double-parked car gets past', `at most ${waits.toFixed(0)} s, ${whose}`);
  if (process.argv.includes('--who')) console.log(stuckAt.join('\n'));
  check(longest < 90, 'nobody stays half way', `at most ${longest.toFixed(0)} s, ${who}; ${sim.removedStuck} taken away`);
}
console.log(failures ? `lane changes: ${failures} FAILED` : 'lane changes: all good'); process.exit(failures ? 1 : 0);

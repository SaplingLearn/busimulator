#!/usr/bin/env node
// Everybody at every step, as the game shows them: how the vehicles drive, how the walkers move, who stands where.
//
//   node tools/test_flow.mjs [seconds, default 40] [--at kenmore,packards,bridge] [--seed 5]
//
// Fails on:
//   1. a turn on a public road that runs over a sidewalk or an island
//   2. a vehicle that leaps, that stops dead (over 3 m/s in one step), or that drives into something solid
//   3. a road full of vehicles that stand for over 45 s, or many of them taken away
//   4. a walker who leaps, slides on standing legs, or whose speed flips up and down
//   5. somebody standing in the road (not: on a low platform, on a bridge; nor on a crosswalk or where two of them meet between the lanes, for a car or the light)
import { loadWorld } from './robot/world.mjs';
import { createLifeCore, FRAME_LENGTH, IN, STEP } from '../src/life-core.js';
import { ST } from '../src/people-sim.js';
import { POSE } from '../src/poses.js';
import { DEEP } from '../src/streets/cutting.js';
import { landY } from '../src/land.js';

const args = process.argv.slice(2), opt = (name, or) => { const k = args.indexOf(name); return k < 0 ? or : args[k + 1]; };
const SECONDS = Number(args[0]) || 40, SEED = Number(opt('--seed', 5));
const PLACES = { kenmore: [820, 120], packards: [-1300, -200], bridge: [-280, -60], blandford: [420, 60], marsh: [70, -30], charlesgate: [1240, 160], fenway: [1000, 500], circle: [-270, -470] };
const w = await loadWorld(), { net, decks, places, surface } = w;
let failed = 0;
const check = (ok, what, more = '') => { if (!ok) failed++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? `  (${more})` : ''}`); };
const onCrosswalk = (x, z) => net.crossings.some(({ a: [ax, az], b: [bx, bz] }) => { const u = bx - ax, v = bz - az, f = Math.max(0, Math.min(1, ((x - ax) * u + (z - az) * v) / (u * u + v * v || 1))); return Math.hypot(x - ax - f * u, z - az - f * v) < 2.5; });
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

console.log('the map');
{
  const o = {}, over = [];
  for (const l of net.lanes) {
    if (l.closed || l.kind === 'lane' || l.layer !== 0 || l.turn === 'u' || /service|motorway|busway/.test(l.cls)) continue;
    if ([...l.prev, ...l.next].some((n) => /service|motorway|busway/.test(net.lanes[n].cls))) continue; // a driveway or a ramp has to cross it
    let most = -9; for (let s = 0; s <= l.length; s += 0.5) { net.sampleLane(l, s, o); most = Math.max(most, surface.kerbDist(o.x, o.z)); }
    if (most > 0.3) over.push(`${l.id}: ${most.toFixed(1)} m`);
  }
  check(over.length <= 2, 'turns keep off the sidewalks and islands', `${over.length} do not${over.length ? `: ${over.slice(0, 5).join(', ')}` : ''}`);
}

for (const name of opt('--at', 'kenmore,packards,bridge').split(',')) {
  const [fx, fz] = PLACES[name], core = createLifeCore({ net, signals: w.signals, layout: w.layout, decks, places, collision: w.collision, seed: SEED });
  core.electric(Uint8Array.from({ length: 64 }, (_, i) => (i % 4 === 1 ? 1 : 0))); // every fourth rider has an e-bike
  const cars = core.cars, people = core.people, shown = people.shown, I = new Float64Array(IN.length), F = new Float32Array(FRAME_LENGTH), p = w.parked;
  core.posts(w.posts);
  core.parked = { n: p.length, x: p.map((c) => c.x), z: p.map((c) => c.z), h: p.map((c) => c.h), hl: p.map((c) => c.hl), hw: p.map((c) => c.hw) };
  let T = 5000 + SEED * 37;
  const go = (from) => { I[IN.now] = from; I[IN.target] = T; core.go(I, () => F, () => {}); };
  I[IN.cars] = I[IN.people] = 1; I[IN.hours] = 13; I[IN.fx] = I[IN.eye] = fx; I[IN.fz] = I[IN.eye + 2] = fz; I[IN.px] = I[IN.pz] = 1e5; I[IN.eye + 1] = 2; I[IN.near] = 0.1; I[IN.aspect] = 1.7;
  for (let k = 0; k < 6; k++) I[IN.planes + k * 4 + 3] = 1e6; // all round in sight
  go(T);
  const leaps = [], dead = [], solid = new Map(), slides = new Set(), stands = new Map(), road = [], was = new Map(), body = [], at = {};
  let stutters = 0, steps = 0;
  for (let n = 0; n < SECONDS / STEP; n++) {
    T += STEP; go(T - STEP);
    const now = new Map();
    for (let q = 0; q < cars.count; q++) {
      const i = cars.act[q], id = cars.serial[i], l = net.lanes[cars.lane[i]], c = { x: cars.x[i], z: cars.z[i], v: cars.speed[i] }, b = was.get(id), h = cars.heading[i];
      now.set(id, c);
      if (b && Math.hypot(c.x - b.x, c.z - b.z) > Math.max(c.v, b.v) * STEP * 1.25 + 0.5) leaps.push(`${c.x.toFixed(0)}, ${c.z.toFixed(0)}`);
      if (b && b.v - c.v > 3) dead.push(`${b.v.toFixed(1)} to ${c.v.toFixed(1)} at ${c.x.toFixed(0)}, ${c.z.toFixed(0)}`);
      if (n % 6 || l.layer <= DEEP || Math.hypot(c.x - fx, c.z - fz) > 260) continue;
      const y = decks.laneY(c.x, c.z, l.layer, surface.surfaceY(c.x, c.z)) - landY(c.x, c.z); let deep = 0;
      for (const u of [-0.46, -0.15, 0.15, 0.46]) deep = Math.max(deep, cars.wid[i] / 2 - w.collision.clearance(c.x - Math.sin(h) * cars.len[i] * u, c.z - Math.cos(h) * cars.len[i] * u, y + 0.35, y + 1.4, 3));
      if (deep > 0.5) solid.set(id, [(solid.get(id)?.[0] ?? 0) + 1, `${c.x.toFixed(0)}, ${c.z.toFixed(0)}`]);
    }
    was.clear(); for (const [k, v] of now) was.set(k, v);
    for (let i = 0; i < people.N; i++) {
      const b = body[i]; if (!people.state[i]) { body[i] = null; stands.delete(i); continue; }
      const c = { x: shown.x[i], z: shown.z[i], look: people.look[i], v: 0, a: 0, n: 0 }; body[i] = c;
      if (!b || b.look !== c.look || n < 45) continue;
      steps++; c.n = b.n + 1; c.v = Math.hypot(c.x - b.x, c.z - b.z) / STEP; c.a = (c.v - b.v) / STEP;
      const walks = shown.pose[i] === POSE.walk || shown.pose[i] === POSE.run;
      if (c.v > 4) leaps.push(`a walker at ${c.x.toFixed(0)}, ${c.z.toFixed(0)}`);
      if (!walks && c.v > 0.12 && shown.mode[i] < 2) slides.add(i);
      if (walks && c.n > 2 && c.a * b.a < 0 && Math.abs(c.a - b.a) > 6) stutters++;
      if (n % 15) continue;
      const x = people.x[i], z = people.z[i], y = people.y[i];
      if (people.speed[i] > 0.12 || y > -0.05 || places.kerbClear(x, z) > -0.12 || (people.state[i] !== ST.idle && onCrosswalk(x, z))) { stands.delete(i); continue; }
      const k = places.platformAt(x, z, at); if (k >= 0 && y > surface.surfaceY(x, z) + 0.05) { stands.delete(i); continue; }
      const t = (stands.get(i) ?? 0) + 0.5; stands.set(i, t);
      if (t === 2) road.push(`${Object.keys(ST).find((s) => ST[s] === people.state[i])} at ${x.toFixed(0)}, ${z.toFixed(0)}`);
    }
  }
  let long = 0; for (let q = 0; q < cars.count; q++) if (cars.still[cars.act[q]] > 45 && !(cars.dpark[cars.act[q]] > 0)) long++;
  const hit = [...solid.values()].filter((v) => v[0] > 2), min = (steps * STEP) / 60, first = (a) => (a.length ? `: ${a.slice(0, 3).join('; ')}` : '');
  console.log(`${name}: ${SECONDS} s, seed ${SEED}, ${cars.count} vehicles, ${min.toFixed(0)} person-minutes`);
  check(!leaps.length, 'nobody and nothing leaps', `${leaps.length}${first(leaps)}`);
  check(dead.length <= 1, 'no vehicle stops dead', `${dead.length}${first(dead)}`);
  check(!hit.length, 'none drives into something solid', `${hit.length}${first(hit.map((v) => v[1]))}`);
  check(long <= cars.count * 0.2 && cars.removedStuck < 6, 'the traffic moves', `${long} stand for over 45 s, ${cars.removedStuck} taken away`);
  check(stutters < min * 0.5 && slides.size <= 1, 'walkers walk evenly', `${stutters} stutters, ${slides.size} slide`);
  check(!road.length, 'nobody stands in the road', `${road.length}${first(road)}`);
}
console.log(failed ? `\n${failed} FAILED` : '\nall fine');
process.exit(failed ? 1 : 0);

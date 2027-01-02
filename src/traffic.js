// Cars, vans, trucks and buses on the lane network, the traffic-signal hardware, and the trains
// as obstacles. The simulation is src/traffic-sim.js (pure, tested by tools/test_traffic.mjs);
// this file draws it and connects it to the frame.
//
// Where there is a worker the simulation runs there and `sim` is ctx.life.cars (src/life.js), which carries the
// fields that are drawn; without one it is stepped here (docs/worker.md).
//
// Contract (docs/plan-life-and-light.md): createTraffic(ctx) -> { update(dt, ctx), stats() }.
// Also exposes:
//   traffic.vehicles   { count, x, z, heading, speed, kind }  flat typed arrays, refreshed every
//                      frame (kind = index into TYPES: 0 sedan 1 hatchback 2 suv 3 pickup 4 van
//                      5 box truck 6 bus)
//   traffic.reset()    warm start again around ctx.focus
//   traffic.sim        the simulation (src/traffic-sim.js), or what stands in for it
//
// Every frame it adds to ctx.obstacles: one box per vehicle within OBSTACLE_RADIUS of the focus
// (KIND.car, KIND.bus; heading, half length, half width, velocity), one box per Green Line car
// (KIND.train, two per train, from the transit schedule), and the parked cars near the focus
// (KIND.car, velocity 0).
//
// Draw calls: src/vehicles.js has the three levels of detail in 1 batch (close and middle models), 1 for
// the clear glass of the close ones, and 1 instanced mesh for everything far away (plus 1 for all
// shadows) + 1 for headlight pools and the dark under each vehicle + 3 signal hardware.
import { lean } from './lean.js';
import * as THREE from 'three';
import { baked, breathe, inSteps } from './baked.js';
import { createTrafficSim, trainBoxes, TRAFFIC, TYPES, PAINT, PAINT_WORK, BUS_COLORS, SHUTTLE_COLORS, PALETTE, BUS, ARTIC, ARTIC_FRONT, REASON, prepareLanes } from './traffic-sim.js';
import { bigsIn } from './lot-bigs.js';
import { edge } from './world-edge.js';
import { vehicleSteps, vehicleShapes, createPoolMesh, BODIES, BODY, LIGHT, VAR, wheelTurn, pickBody, vehicleBits, chance, plateOf, paintOf } from './vehicles.js';
import { modelOf } from './car-models.js';
import { createSignalHardware, HARDWARE } from './signal-hardware.js';
import { carsJumped, createOwnCars, createTrainBoxes, createVehicleBodies, GONE, moveParked, trafficTunables } from './life-core.js';
import { enableShadows } from './daynight.js';
import { send } from './send.js';
import { landY } from './land.js';
import { HOJO_CARS, hojoTop } from './hojo-grounds.js';
import { stuviBays } from './stuvi-lot.js';
import { kcbBays } from './kcb-grounds.js';
import { GAS_CARS } from './gas-station.js';

export { TRAFFIC, TYPES, PAINT, PAINT_WORK, BUS_COLORS, SHUTTLE_COLORS, HARDWARE };

// ---- Tunables (drawing; the mix, colours and densities are in src/traffic-sim.js) ---------------
export const DRAW = {
  vehicleDistance: 620,     // m from the camera
  nearShare: 0.34,          // the middle models this near: share of the quality preset's building-detail
                            // distance (low 22 m, medium 36, high 51, ultra 82), but at least ...
  nearLeast: 28,            // ... this many metres: nearer than that one sees that the far model is made of boxes
  closeShare: 0.25,         // the close models: share of that again, but ...
  closeRange: [7, 15],      // ... between these (m), and never more than ...
  closeMost: 8,             // ... this many vehicles (the nearest in view)
  keepClose: 1.08, keepNear: 1.05,  // a level once shown stays to this share of its distance ...
  fadeTime: 0.35,           // ... and one takes over from the other in this time (s), then nothing is left half drawn
  poolDistance: 170,        // headlight pools this near
  shadowDistance: 130,      // m from the camera: a car's own shadow in the shadow map
  parked: {
    enabled: true,
    pitch: [6.3, 7.7],        // m from car to car on side streets (meters stand about 7.6 apart)
    stall: 6.4,               // on the avenue the painted stalls count: STALL of src/road-marks.js
    fill: 0.93, sideFill: 0.82, // share of the places used: avenue, side streets
    kerb: [0.12, 0.38],       // m from the kerb to the tyres; less where the car would stand in its lane
    laneKeep: 0.1,            // m of the lane beside it a parked car may take at most
    passing: 1.05,            // m from the lane's middle to a parked car, at least (half a car and its mirror)
    lotFill: [0.3, 0.88], backedIn: 0.22, lotWide: 0.9, // in lots: share of the bays used, by lot; share of cars that were backed in; m of half a car that stops a walker, so that one gets through between two
    barrierClear: 2.0,        // m from the Green Line's barriers
    stuviFill: 0.62,          // the car park under Student Village I (src/stuvi-lot.js): share of its bays, ESTIMATE
    drawDistance: 260,
    types: [[0, 27], [1, 11], [2, 45], [3, 10], [4, 7]],   // vans and pickups: photographs 2023-2026, ESTIMATE
  },
};

const MAXV = 640, PARK_CAP = 6000;
const DECK2 = 120 ** 2, GARAGE2 = 62 ** 2; // m squared: how far the cars on the hotel's deck and in its garage are drawn (walls hide them from further off)

export async function createTraffic(ctx) {
  const net = ctx.roadnet, signals = ctx.signals;
  if (!net || !signals) return { update() {}, stats: () => 'traffic: no road network' };
  const seed = Number(ctx.params?.get?.('seed') ?? 1) || 1;
  // debugging / screenshots: ?busspacing=<m> puts the buses closer together
  const tunables = trafficTunables(Number(ctx.params?.get?.('busspacing')));
  let life = ctx.life ?? null; // the worker, if there is one
  const lanes = () => baked('traffic-lanes', () => prepareLanes(net));
  let sim = life ? life.cars : createTrafficSim({ net, signals, seed, tunables, prepared: await lanes() });

  await breathe();
  // ---- meshes -------------------------------------------------------------------------------------
  const group = new THREE.Group();
  group.name = 'traffic';
  const shapes = await baked('vehicles', vehicleShapes);
  const fleet = await inSteps(vehicleSteps(shapes)), V = fleet.v;
  group.add(fleet.group);
  await breathe();
  const pools = createPoolMesh(640);
  group.add(pools.mesh);
  await breathe();
  await breathe();
  const hardware = createSignalHardware(ctx);
  await breathe();
  enableShadows(hardware.group, { cast: true, receive: true });
  group.add(hardware.group);
  ctx.scene.add(group);
  const paint = PALETTE.map((h) => new THREE.Color(h));

  // ---- parked cars (static) -------------------------------------------------------------------
  const P = DRAW.parked;
  let gasFrom = Infinity, hotelFrom = Infinity; // the first parked car of src/hojo-grounds.js
  const park = { n: 0, x: new Float32Array(PARK_CAP), z: new Float32Array(PARK_CAP), h: new Float32Array(PARK_CAP), hl: new Float32Array(PARK_CAP), hw: new Float32Array(PARK_CAP), steer: new Float32Array(PARK_CAP), body: new Uint8Array(PARK_CAP), y: new Float32Array(PARK_CAP), py: new Float32Array(PARK_CAP), type: new Uint8Array(PARK_CAP), color: new Uint8Array(PARK_CAP) };
  // the road's height under a vehicle: asked at both axles, `half` metres before and behind its middle
  const surface = ctx.surface ?? null, rest = { y: 0, py: 0 };
  const decks = ctx.decks ?? null; // raised ways (src/streets/decks.js)
  let layer = 0; // OSM layer of the lane the vehicle being placed drives on: tells a deck from the road under it
  const heightAt = (x, z) => { const low = surface.surfaceY(x, z); return decks ? decks.laneY(x, z, layer, low) : low; };
  function standOn(x, z, h, half) {
    if (!surface) return rest;
    const fx = -Math.sin(h) * half, fz = -Math.cos(h) * half, a = heightAt(x + fx, z + fz), b = heightAt(x - fx, z - fz);
    rest.y = (a + b) / 2; rest.py = (a - b) / (2 * half);
    return rest;
  }
  // A vehicle's ground is asked for again only when it has moved: at all where it is near, farther off by a 250th of the way to it.
  const askedX = new Float64Array(sim.x.length * 2).fill(NaN), askedZ = new Float64Array(sim.x.length * 2), askedH = new Float32Array(sim.x.length * 2), askedY = new Float32Array(sim.x.length * 2), askedP = new Float32Array(sim.x.length * 2), askedL = new Int8Array(sim.x.length * 2);
  function standAgain(k, x, z, h, half, d) {
    const dx = x - askedX[k], dz = z - askedZ[k], far = d > 25 ? d * 0.004 : 0;
    if (dx * dx + dz * dz <= far * far && askedL[k] === layer && Math.abs(h - askedH[k]) <= far * 0.1) { rest.y = askedY[k]; rest.py = askedP[k]; return rest; }
    const r = standOn(x, z, h, half); if (r !== rest) return r;
    askedX[k] = x; askedZ[k] = z; askedH[k] = h; askedL[k] = layer; askedY[k] = r.y; askedP[k] = r.py;
    return r;
  }
  // on its springs: a kerb or a rail crossing is taken in a few pictures, not in one. By slot; two places for the two halves of a long bus.
  const springs = sim.x.length * 2, springY = new Float32Array(springs), springP = new Float32Array(springs), springOf = new Float64Array(springs).fill(-1);
  function ride(k, serial, r, speed, dt) {
    if (springOf[k] !== serial || Math.abs(springY[k] - r.y) > 0.6) { springOf[k] = serial; springY[k] = r.y; springP[k] = r.py; return r; }
    const u = 1 - Math.exp(-dt * (5 + speed * 1.6)); // (faster, or he would float over a slope)
    springY[k] += (r.y - springY[k]) * u; springP[k] += (r.py - springP[k]) * u; r.y = springY[k]; r.py = springP[k];
    return r;
  }
  await breathe();
  if (P.enabled) await buildParked();
  for (let k = 0; k < park.n; k++) { const r = standOn(park.x[k], park.z[k], park.h[k], 1.35); park.y[k] = r.y; park.py[k] = r.py; }
  HOJO_CARS.forEach(([x, z, , level], i) => { const k = hotelFrom + i; if (k < park.n) { park.y[k] = level ? hojoTop(x, z) : landY(x, z); park.py[k] = 0; } });
  async function buildParked() {
    let st = seed * 9301 + 49297;
    const rnd = () => { st = (st * 16807) % 2147483647; return st / 2147483647; };
    const pickW = (tbl) => { let tot = 0; for (const [, w] of tbl) tot += w; let r = rnd() * tot; for (const [k, w] of tbl) { r -= w; if (r <= 0) return k; } return tbl[0][0]; };
    const o = { x: 0, z: 0, heading: 0 };
    // the Green Line's barriers (jersey barrier, fences, railings) as points every 2 m
    const barrierPts = [], L = ctx.transit?.layout, q = {};
    if (L?.barriers) for (const b of L.barriers) for (let s = b.s0; s <= b.s1; s += 2) {
      L.at(s, q); const off = q.h + 2.4, nx = q.ox / (q.h || 1), nz = q.oz / (q.h || 1);
      barrierPts.push(q.x + nx * off * b.side, q.z + nz * off * b.side);
    }
    const kerb = {}, pass = { x: 0, z: 0, heading: 0 }, K = ctx.surface;
    // nobody parks on a mapped path: a car that a walk edge crosses, or whose middle one runs along
    // (on narrow streets the mapped sidewalk lies where the parking lane would be), is left out
    const WN = net.walk?.nodes ?? [], pathCells = new Map(), PC = 16;
    for (const e of net.walk?.edges ?? []) {
      const a = WN[e.a], b = WN[e.b];
      if ((a.layer ?? 0) !== 0) continue;
      for (let i = Math.floor((Math.min(a.x, b.x) - 4) / PC); i <= Math.floor((Math.max(a.x, b.x) + 4) / PC); i++) for (let j = Math.floor((Math.min(a.z, b.z) - 4) / PC); j <= Math.floor((Math.max(a.z, b.z) + 4) / PC); j++) {
        const k = i * 100003 + j; if (!pathCells.has(k)) pathCells.set(k, []); pathCells.get(k).push(a, b);
      }
    }
    const onPath = (x, z, h) => {
      const l = pathCells.get(Math.floor(x / PC) * 100003 + Math.floor(z / PC)); if (!l) return false;
      const c = Math.cos(h), s = Math.sin(h);
      for (let k = 0; k < l.length; k += 2) {
        // the edge in the car's frame: v across, u along
        const v0 = (l[k].x - x) * c - (l[k].z - z) * s, u0 = -(l[k].x - x) * s - (l[k].z - z) * c, v1 = (l[k + 1].x - x) * c - (l[k + 1].z - z) * s, u1 = -(l[k + 1].x - x) * s - (l[k + 1].z - z) * c;
        const dv = v1 - v0, du = u1 - u0; const wide = Math.abs(dv) < 0.36 * Math.abs(du) ? 0.95 : 1.35; // a path along the street only counts when it lies under the car
        // does it come within the car's box and a person's half width? (clipped to the box)
        let t0 = 0, t1 = 1;
        for (const [p0, d, m] of [[v0, dv, wide], [u0, du, 2.85]]) {
          if (Math.abs(d) < 1e-6) { if (Math.abs(p0) > m) t1 = -1; continue; }
          const a = (-m - p0) / d, b = (m - p0) / d; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
        }
        if (t0 <= t1) return true;
      }
      return false;
    };
    /** Stand a car on the strip st beside lane l, heading h: (x, z) is the strip's middle, (rx, rz) points to the lane's right. */
    const addCar = (st, l, along, x, z, h, rx, rz) => {
      const t = st.type ?? pickW(P.types), id = park.n + 4096, body = pickBody(t, id), B = BODIES[body], side = Math.sign(st.offset) || 1;
      const g0 = rnd(), crooked = (rnd() - 0.5) * 0.05, turned = rnd() < 0.35 ? (rnd() - 0.5) * 0.95 : (rnd() - 0.5) * 0.12, ci0 = rnd();
      // how far the kerb is from the strip's middle, along its own cross line (the strip's edge where none is found)
      const k = K?.nearestKerb(x, z, 3.2, kerb), c = k ? (k.nx * rx + k.nz * rz) * side : 0;
      const edge = c > 0.8 ? ((k.x - x) * k.nx + (k.z - z) * k.nz) / c : st.width / 2, skew = Math.abs(crooked) * B.len / 2;
      const most = edge + Math.abs(st.offset) - l.width / 2 + P.laneKeep - B.wid - skew; // the gap that is left at the kerb
      if (most < 0.04) return false;
      const d = (edge - Math.min(most, P.kerb[0] + (P.kerb[1] - P.kerb[0]) * g0 ** 1.6) - B.wid / 2 - skew) * side;
      x += rx * d; z += rz * d;
      if (onPath(x, z, h) || decks?.cut.open(x, z, 2.6)) return false;
      if (K) for (const list of [K.aprons, K.ramps]) for (const m of list) { // not across a driveway or a kerb ramp
        const ex = x - m.x, ez = z - m.z; if (Math.abs(ex) + Math.abs(ez) < 16 && Math.abs(ex * m.nx + ez * m.nz) < 3 && Math.abs(ez * m.nx - ex * m.nz) < m.half + B.len / 2 + 0.4) return false;
      }
      // on the inside of a bend the lane comes closer than beside the car's middle: room for a car to pass
      for (let q = -4; q <= 4; q += 1) {
        if (along + q < 0 || along + q > l.length) continue;
        net.sampleLane(l, along + q, pass); const dx = pass.x - x, dz = pass.z - z, s = Math.sin(h), c = Math.cos(h);
        if (Math.hypot(Math.max(0, Math.abs(dx * s + dz * c) - B.len / 2), Math.max(0, Math.abs(dx * c - dz * s) - B.wid / 2)) < P.passing) return false;
      }
      // two rows meet at a bend, or where the strip steps: no two cars on the same ground
      for (let q = Math.max(0, park.n - 400); q < park.n; q++) {
        const dx = park.x[q] - x, dz = park.z[q] - z; if (dx * dx + dz * dz > 40) continue;
        const fx = Math.sin(h), fz = Math.cos(h); if (Math.abs(dx * fx + dz * fz) < B.len / 2 + park.hl[q] + 0.3 && Math.abs(dx * fz - dz * fx) < B.wid / 2 + park.hw[q] + 0.1) return false;
      }
      keep(x, z, h + crooked, t, body, turned, ci0);
      return true;
    };
    /** One more parked car; paint: 0..1, which colour it has. */
    /** Would a car of this body stand in one that is parked already? (bays of two sources overlap, and a long car fills more than its bay) */
    const taken = (x, z, h, body) => {
      const B = BODIES[body], L = B.len / 2, W = B.wid / 2, c = Math.cos(h), s = Math.sin(h);
      for (let k = 0; k < park.n; k++) {
        const dx = park.x[k] - x, dz = park.z[k] - z, l = park.hl[k], w = park.hw[k];
        if (Math.abs(dx) > L + l || Math.abs(dz) > L + l) continue;
        const C = Math.cos(park.h[k]), S = Math.sin(park.h[k]), cc = Math.abs(c * C + s * S), ss = Math.abs(s * C - c * S);
        if (Math.abs(dx * s + dz * c) < L + l * cc + w * ss && Math.abs(dx * c - dz * s) < W + l * ss + w * cc
          && Math.abs(dx * S + dz * C) < l + L * cc + W * ss && Math.abs(dx * C - dz * S) < w + L * ss + W * cc) return true;
      }
      return false;
    };
    /** Room for a big vehicle there: where the player gets to, no path, no wall, no other car, level ground. */
    const bigFits = (x, z, h, body) => {
      const id = BODY[body], B = BODIES[id], s = Math.sin(h), c = Math.cos(h), y = landY(x, z), box = ctx.collision?.forPlayer?.boxDepth;
      if (edge.distance(x, z) < 12) return false;
      for (let u = -B.len / 2; u <= B.len / 2 + 5; u += 2) { const px = x - s * u, pz = z - c * u; if (Math.abs(landY(px, pz) - y) > 0.25 || decks?.cut.open(px, pz, 2.6) || (u <= B.len / 2 && onPath(px, pz, h))) return false; }
      return !(box && box(x, z, h, B.len / 2 + 0.3, B.wid / 2 + 0.15, y + 0.2, y + B.hei) > 0) && !taken(x, z, h, id);
    };
    const keep = (x, z, h, t, body, steer, paint) => {
      const n = park.n++, B = BODIES[body];
      park.x[n] = x; park.z[n] = z; park.h[n] = h; park.type[n] = t; park.body[n] = body; park.steer[n] = steer;
      park.hl[n] = B.len / 2; park.hw[n] = B.wid / 2;
      const tbl = t === 4 ? PAINT_WORK : PAINT, off = t === 4 ? PAINT.length : 0;
      let tot = 0; for (const [, w] of tbl) tot += w;
      let r = paint * tot, ci = 0; for (let q = 0; q < tbl.length; q++) { r -= tbl[q][1]; if (r <= 0) { ci = q; break; } }
      park.color[n] = off + ci;
    };
    // the baked kerbside parking strips (roadnet.parking: already cut at junction approaches,
    // crossings, bus stops and driveways, and always inside the drawn carriageway, along
    // one kerb or both): the lanes leave this room, so the cars stand at the kerb and traffic keeps to its lane
    for (const st of net.parking ?? []) {
      await breathe();
      const l = net.lanes[st.lane];
      if (!l) continue;
      const len = st.s1 - st.s0, n = Math.floor(len / P.stall), pad = (len - n * P.stall) / 2;
      // the avenue: a car in each painted stall. Side streets: one after the other, begun anywhere the row leaves room
      const step = () => P.pitch[0] + (P.pitch[1] - P.pitch[0]) * rnd();
      for (let k = 0, s = l.main ? st.s0 + pad + P.stall / 2 : st.s0 + 2.7 + rnd() * Math.max(0, (len - 5.4) % 6.6); (l.main ? k < n : s <= st.s1 - 2.65) && park.n < PARK_CAP; k++, s += l.main ? P.stall : step()) {
        if (rnd() > (l.main ? P.fill : P.sideFill)) continue;
        if (net.marks.bays.some(([a, b]) => a === l.id && Math.abs(b - s) < (l.main ? 1 : 5))) continue; // the accessible bay is free
        net.sampleLane(l, s, o);
        const rx = Math.cos(o.heading), rz = -Math.sin(o.heading);
        const x = o.x + rx * st.offset, z = o.z + rz * st.offset;
        let skip = false;
        for (let b = 0; b < barrierPts.length; b += 2) if (Math.hypot(barrierPts[b] - x, barrierPts[b + 1] - z) < P.barrierClear + 1) { skip = true; break; }
        if (!skip) addCar(st, l, s, x, z, o.heading, rx, rz);
      }
    }
    // along a kerb hatched against parking (roadnet strips of kind 2) a van stands and delivers here and there
    for (const l of net.lanes) for (const [r0, r1, k] of l.strips ?? []) {
      if (k !== 2 || l.kind !== 'lane') continue;
      const st = { offset: (r0 + r1) / 2, width: Math.abs(r1 - r0), type: 0 };
      for (let s = 14 + rnd() * 20; s < l.length - 14 && park.n < PARK_CAP; s += 26 + rnd() * 34) {
        st.type = rnd() < 0.7 ? 4 : 3; net.sampleLane(l, s, o); const rx = Math.cos(o.heading), rz = -Math.sin(o.heading);
        addCar(st, l, s, o.x + rx * st.offset, o.z + rz * st.offset, o.heading, rx, rz);
      }
    }
    // the car parks under Student Village I and beside the classroom building at Kenmore: clear of its aisles, its walks and its lamps
    const lamps = ctx.ground?.data?.records?.lamps ?? [];
    for (const [x, z, h] of [...stuviBays(), ...kcbBays()]) {
      await breathe();
      const nose = h + (rnd() < 0.75 ? 0 : Math.PI);
      if (rnd() > P.stuviFill || park.n >= PARK_CAP || onPath(x, z, h) || (net.nearestLane(x, z, pass)?.dist ?? 9) < 2.9 || lamps.some((m) => Math.hypot(m.x - x, m.z - z) < 1.9)) continue;
      const t = pickW(P.types), body = pickBody(t, park.n + 4096), B = BODIES[body];
      if (taken(x, z, nose, body)) continue;
      const n = park.n++;
      park.x[n] = x; park.z[n] = z; park.h[n] = nose + (rnd() - 0.5) * 0.05; park.type[n] = t; park.body[n] = body; park.steer[n] = (rnd() - 0.5) * 0.3; park.hl[n] = B.len / 2; park.hw[n] = B.wid / 2;
      park.color[n] = t === 4 ? PAINT.length + pickW(PAINT_WORK.map(([, w], i) => [i, w])) : pickW(PAINT.map(([, w], i) => [i, w]));
    }
    // the lots and yards (src/cover.js): a bay each, nose in or backed in; some lots are fuller than others
    const stalls = ctx.ground?.data?.cover?.stalls ?? [], bigs = bigsIn(stalls, { fits: bigFits }); // the big ones first, over several bays each (src/lot-bigs.js)
    for (const b of bigs.list) if (park.n < PARK_CAP) keep(b.x, b.z, b.h, b.type, BODY[b.body], 0, chance(Math.round(b.x) * 7 + Math.round(b.z), 23));
    for (let i = 0; i < stalls.length; i++) {
      const q = stalls[i]; await breathe();
      if (park.n >= PARK_CAP) break;
      const full = chance(Math.floor(q.x / 55) * 131 + Math.floor(q.z / 55), 21), take = rnd(), t = pickW(P.types), id = park.n + 4096, back = rnd() < P.backedIn, off = rnd() - 0.5, skew = (rnd() - 0.5) * 0.04, steer = (rnd() - 0.5) * 0.3, tone = rnd();
      if (take > P.lotFill[0] + (P.lotFill[1] - P.lotFill[0]) * full || bigs.used.has(i)) continue;
      const x = q.x + Math.cos(q.h) * off * 0.08, z = q.z - Math.sin(q.h) * off * 0.08, h = q.h + (back ? 0 : Math.PI);
      if (!onPath(x, z, h) && !decks?.cut.open(x, z, 2.6) && !taken(x, z, h + skew, pickBody(t, id))) { keep(x, z, h + skew, t, pickBody(t, id), steer, tone); park.hw[park.n - 1] = Math.min(park.hw[park.n - 1], P.lotWide); }
    }
    gasFrom = park.n; for (const [x, z, h, t, paint] of GAS_CARS) if (park.n < PARK_CAP) keep(x, z, h, t, pickBody(t, park.n + 4096), 0, paint);
    // the deck and the garage of the former hotel: the bays that are taken are settled there
    hotelFrom = park.n; for (const [x, z, h] of HOJO_CARS) { const t = Math.min(pickW(P.types), 3); keep(x, z, h + (rnd() - 0.5) * 0.03, t, pickBody(t, park.n + 4096), (rnd() - 0.5) * 0.3, rnd()); }
  }

  const parkBits = new Uint32Array(PARK_CAP);
  const future = theFuture();
  for (let k = 0; k < park.n; k++) { parkBits[k] = vehicleBits(park.body[k], k + 4096, true); if (k < gasFrom || k >= hotelFrom) park.color[k] = paintOf(park.body[k], k + 4096, park.color[k]); } // (those at the pumps have theirs from src/gas-station.js)
  if (future >= 0) park.color[future] = 2; // silver-grey
  life?.parked(park); // people walk round them

  // ---- per-frame state ----------------------------------------------------------------------------
  const vehicles = { count: 0, x: new Float32Array(MAXV), z: new Float32Array(MAXV), heading: new Float32Array(MAXV), speed: new Float32Array(MAXV), kind: new Uint8Array(MAXV) };
  const boxes = createTrainBoxes();
  const sphere = new THREE.Sphere();
  // ctx.culling.sphereVisible (frustum + distance + occlusion by buildings) when present
  const visible = (x, z, r, on = landY(x, z)) => {
    const sv = ctx.culling?.sphereVisible;
    const y = 1.2 + on; if (sv) return sv(x, y, z, r);
    sphere.center.set(x, y, z); sphere.radius = r; return ctx.frustum.intersectsSphere(sphere);
  };
  /** The one car that flies always stands in the bay nearest to where the player begins, whatever stood there. */
  function theFuture() {
    const at = ctx.collision?.spawn, b = BODY.hatchF; let best = 90 * 90, k = -1; if (!at) return -1;
    for (let i = 0; i < Math.min(park.n, gasFrom); i++) { const d = (park.x[i] - at.x) ** 2 + (park.z[i] - at.z) ** 2; if (d < best && park.type[i] < 3 && BODIES[park.body[i]].len >= BODIES[b].len - 0.2 && park.y[i] > -0.5) { best = d; k = i; } }
    if (k >= 0) { park.body[k] = b; park.type[k] = BODIES[b].type; park.hl[k] = BODIES[b].len / 2; park.hw[k] = BODIES[b].wid / 2; park.steer[k] = 0; }
    return k;
  }
  const mine = { on: false, k: -1, x: 0, y: 0, z: 0, h: 0, v: 0, hl: 0, hw: 0, slope: 0, roll: 0, steer: 0, dip: 0, lean: 0, lights: 0, driver: false, runs: false, openL: 0, openR: 0, wings: false, air: 0, fold: 0, pitch: 0, bank: 0, hop: 0 }; // the car the player drives (src/driving.js)
  const env = { people: ctx.obstacles ?? null, trains: boxes, own: createOwnCars(), decks, visible };
  const netLanes = net.lanes, bodies = createVehicleBodies({ net, decks });
  let started = false, lastSeconds = 0, lastFX = 0, lastFZ = 0, ms = 0, frames = 0, drawCalls = 0, tris = 0;
  const frozen = ctx.params?.has?.('t');
  const warmSeconds = Number(ctx.params?.get?.('trafficwarm')) || TRAFFIC.warmSeconds; // debugging: a longer settle

  function readTrains() {
    const tr = ctx.transit?.state?.trains, layout = ctx.transit?.layout;
    if (tr && layout) trainBoxes(tr, layout, boxes); else boxes.count = 0;
  }
  function reset() {
    if (life) { life.again(); return; }
    readTrains();
    sim.reset(ctx.clock.seconds, ctx.focus.x, ctx.focus.z, ctx.clock.hours, env, warmSeconds);
    lastSeconds = ctx.clock.seconds; lastFX = ctx.focus.x; lastFZ = ctx.focus.z; started = true;
  }

  // ---- street lamps: what they throw on a vehicle, as one light (parked cars: worked out once)
  let lampList = null, lampHead = null, lampNext = null;
  const LR = 26, LX0 = -4000, LW = 340, parkLamp = new Float32Array(PARK_CAP * 4), lampOut = new Float32Array(4);
  const lampCell = (x, z) => Math.max(0, Math.min(LW - 1, Math.floor((x - LX0) / LR))) + LW * Math.max(0, Math.min(LW - 1, Math.floor((z - LX0) / LR)));
  function readLamps(list) {
    lampList = list; lampHead = new Int32Array(LW * LW).fill(-1); lampNext = new Int32Array(list.length / 4);
    for (let i = 0; i < lampNext.length; i++) { const c = lampCell(list[i * 4], list[i * 4 + 1]); lampNext[i] = lampHead[c]; lampHead[c] = i; }
    for (let k = 0; k < park.n; k++) { lampsAt(park.x[k], park.z[k]); parkLamp.set(lampOut, k * 4); }
  }
  function lampsAt(x, z) {
    let sx = 0, sz = 0, sy = 0, w = 0;
    if (lampList) { const c = lampCell(x, z); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (let q = lampHead[c + j * LW + i] ?? -1; q >= 0; q = lampNext[q]) {
      const o = q * 4, dx = lampList[o] - x, dz = lampList[o + 1] - z, d2 = dx * dx + dz * dz; if (d2 > LR * LR) continue;
      const f = (1 - Math.sqrt(d2) / LR) ** 2 * (lampList[o + 3] === 0 ? 1 : 0.45); sx += dx * f; sz += dz * f; sy += lampList[o + 2] * f; w += f;
    } }
    lampOut[0] = x + (w ? sx / w : 0); lampOut[1] = w ? sy / w : 6; lampOut[2] = z + (w ? sz / w : 0); lampOut[3] = Math.min(1.4, w * 1.5);
  }
  const lampTo = (A, o) => { V.lampX = A[o]; V.lampY = A[o + 1]; V.lampZ = A[o + 2]; V.lamp = A[o + 3]; };
  // ---- how a moving vehicle holds itself: from its speed and heading, smoothed, per simulation slot
  const CAP = sim.x.length, mSerial = new Int32Array(CAP).fill(-1), mBody = new Uint8Array(CAP), mBits = new Uint32Array(CAP), mColor = new Uint8Array(CAP), mPlate = new Uint32Array(CAP), mH = new Float32Array(CAP), mV = new Float32Array(CAP), mAcc = new Float32Array(CAP), mYaw = new Float32Array(CAP), mRoll = new Float32Array(CAP), mSeed = new Float32Array(CAP);
  // the body on its springs: nose down (rad), leaning (rad), and how fast each changes. It goes a little past where it belongs and settles
  const mDip = new Float32Array(CAP), mDipV = new Float32Array(CAP), mLean = new Float32Array(CAP), mLeanV = new Float32Array(CAP), SPRING = 8.5, DAMP = 0.32;
  const TAXI = new THREE.Color(0xeeeeec), WHITE = new THREE.Color(0xeeeeec);
  function carriage(i, dt) {
    const id = sim.serial[i], h = sim.heading[i], v = sim.speed[i];
    if (mSerial[i] !== id) { // a new vehicle in this slot
      const t = sim.type[i];
      lvT[i * 4] = lvT[i * 4 + 2] = -1;
      mSerial[i] = id; mBody[i] = t === ARTIC ? BODY.articR : pickBody(t, id); mBits[i] = t >= BUS ? VAR.driver | (1 << sim.variant[i]) : vehicleBits(mBody[i], id, false);
      if (t === 0 && chance(id, 21) < 0.05) { mBody[i] = BODY.sedanB; mBits[i] = VAR.driver | VAR.rack; } // a cab: a blank light on the roof
      mColor[i] = paintOf(mBody[i], id, sim.color[i]); mPlate[i] = plateOf(id, true);
      mSeed[i] = chance(id, 10);
      mH[i] = h; mV[i] = v; mAcc[i] = mYaw[i] = mDip[i] = mDipV[i] = mLean[i] = mLeanV[i] = 0; mRoll[i] = chance(id, 11) * 6;
    }
    if (!(dt > 0)) return;
    let dh = h - mH[i]; dh -= Math.round(dh / (2 * Math.PI)) * 2 * Math.PI;
    const k = Math.min(1, dt * 5);
    mAcc[i] += (Math.max(-6, Math.min(4, (v - mV[i]) / dt)) - mAcc[i]) * k;
    if (v > 0.3) mYaw[i] += (Math.max(-1.2, Math.min(1.2, dh / dt)) - mYaw[i]) * k; // standing: the wheels stay as they were
    mRoll[i] = (mRoll[i] + (v * dt) / BODIES[mBody[i]].wheels[0].r) % (2 * Math.PI);
    mH[i] = h; mV[i] = v;
    const heavy = sim.type[i] >= BUS, w = heavy ? SPRING * 0.65 : SPRING, dip = -mAcc[i] * (heavy ? 0.003 : 0.0062), lean = -mYaw[i] * v * (heavy ? 0.004 : 0.0065) * (BODIES[mBody[i]].hei > 2 ? 1.3 : 1), T = Math.min(dt, 0.1);
    mDipV[i] += ((dip - mDip[i]) * w * w - 2 * DAMP * w * mDipV[i]) * T; mDip[i] += mDipV[i] * T;
    mLeanV[i] += ((lean - mLean[i]) * w * w - 2 * DAMP * w * mLeanV[i]) * T; mLean[i] += mLeanV[i] * T;
  }
  /** Indicators: before and through a turn, pulling into and out of a stop, and the hazards. */
  function signalsOf(i) {
    const b = sim.brake[i]; if (b === 2) return LIGHT.left | LIGHT.right;
    if (b & 12) return b & 4 ? LIGHT.left : LIGHT.right; // wants to get over to the next lane, or is on the way
    if (sim.reason[i] === REASON.dwell) return LIGHT.right;
    const o = i * sim.P, L = netLanes[sim.lane[i]]; let turn = L.turn;
    if (!turn && sim.plen[i] > 1 && L.length - sim.s[i] < 32) turn = netLanes[sim.path[o + 1]].turn;
    return turn === 'l' || turn === 'u' ? LIGHT.left : turn === 'r' ? LIGHT.right : 0;
  }
  // the nearest few in view get the close model: distances kept sorted, no allocation
  const nearest = new Float64Array(DRAW.closeMost + 1);
  function rank(d2) { let k = nearest.length - 1; if (d2 >= nearest[k]) return; while (k > 0 && nearest[k - 1] > d2) { nearest[k] = nearest[k - 1]; k--; } nearest[k] = d2; }
  /** How much of each level a vehicle shows: [close, middle] of slot k, moving in time to what its distance asks for. */
  const lvT = new Float32Array(CAP * 4).fill(-1), lvP = new Float32Array(PARK_CAP * 2).fill(-1);
  function levels(A, k, d, cd, nd, step) {
    const c = A[k], wantC = d < cd * (c > 0 ? DRAW.keepClose : 1), wantM = wantC || d < nd * (A[k + 1] > 0 ? DRAW.keepNear : 1);
    if (c < 0) { A[k] = wantC ? 1 : 0; A[k + 1] = wantM ? 1 : 0; return; } // just come into view
    if (wantM || c > 0) A[k + 1] = Math.min(1, A[k + 1] + step); else A[k + 1] = Math.max(0, A[k + 1] - step);
    if (!wantC) A[k] = Math.max(0, c - step); else if (A[k + 1] >= 1) A[k] = Math.min(1, c + step);
  }
  /** The player's own: always the close model, he sits in it. */
  function drawMine(cam, night) {
    const k = mine.k, id = k + 4096, B = BODIES[park.body[k]], dx = mine.x - cam.x, dz = mine.z - cam.z;
    V.paint = B.paints ? B.paints[k % B.paints.length] : paint[park.color[k]]; V.band = WHITE; V.metal = park.type[k] !== 4 && park.color[k] !== 0 && chance(id, 12) < 0.75 ? 1 : 0;
    V.seed = chance(id, 10); V.roll = mine.roll; V.steer = mine.steer; V.bits = parkBits[k] | (mine.driver ? VAR.driver : 0); V.plate = plateOf(id);
    if (night > 0.02) { lampsAt(mine.x, mine.z); lampTo(lampOut, 0); } else V.lamp = 0;
    V.lights = (mine.runs ? LIGHT.on | LIGHT.drl : 0) | (mine.openL || mine.openR ? LIGHT.cabin : 0) | LIGHT.mine | mine.lights; fleet.mine(park.body[k], wheelTurn(mine.steer), mine.openL, mine.openR); const own = ctx.player?.car; fleet.dash(Math.abs(mine.v) * 2.23694, own?.revs ?? 0, mine.runs ? own?.gear ?? 1 : -1, !!own?.inside); V.dip = mine.dip; V.lean = mine.lean; V.cast = dx * dx + dz * dz < Math.min(DRAW.shadowDistance, lean.cast) ** 2 ? 1 : 0;
    V.x = mine.x; V.y = mine.y + mine.hop; V.z = mine.z; V.h = mine.h; V.slope = mine.slope; V.body = park.body[k];
    const fly = own?.flies ? own.air : 0; fleet.jets(fly, own?.flies ? own.thrust : 0); V.pitch = mine.pitch; V.bank = mine.bank; V.fold = mine.fold;
    fleet.put(1, 0); V.pitch = V.bank = V.fold = 0;
    if (fly > 0) { drawShade(own, B, night); return; }
    pool(mine.x, mine.y, mine.z, mine.h, mine.slope, mine.lights & LIGHT.brake ? 1 : 0, B.len / 2, B.wid / 2, night > 0.02 && mine.runs ? 1 : 0, night > 0.02 && mine.runs ? 1 : 0, B.lamps, night > 0.02 ? freeAhead(-1, mine.x, mine.z, mine.h, B.len / 2) : 0);
  }
  /** Under the car that flies (src/flying-car.js): the dark on the ground, the less the higher it is; its lamps' haloes stay with it. */
  function drawShade(own, B, night) {
    const lit = night > 0.02 && mine.runs ? 0.002 : 0, up = mine.y - own.below; if (up < 7) { pool(mine.x, own.below, mine.z, mine.h, 0, 0, B.len / 2, B.wid / 2, 0, 0, B.lamps, 0, 0.75 * (1 - up / 7) ** 2); }
    if (lit) pool(mine.x, mine.y, mine.z, mine.h, 0, mine.lights & LIGHT.brake ? 1 : 0, B.len / 2, B.wid / 2, lit, lit, B.lamps, 0, 0);
  }
  const put = (A, k) => fleet.put(A[k], A[k] >= 1 ? 0 : A[k + 1]);
  /** Metres from a vehicle's front to the next one ahead in its way: as far as its light reaches along the road. */
  function freeAhead(i, x, z, h, half) {
    const fx = -Math.sin(h), fz = -Math.cos(h); let best = 10.2;
    for (let q = 0; q < sim.count; q++) {
      const j = sim.act[q]; if (j === i) continue;
      const long = sim.type[j] === ARTIC, dx = sim.x[j] - x, dz = sim.z[j] - z; if (dx * dx + dz * dz > 900) continue;
      const a = dx * fx + dz * fz, r = Math.abs(dx * fz - dz * fx); if (a > 0 && r < 1.7) best = Math.min(best, a - half - (long ? ARTIC_FRONT : sim.len[j]) / 2);
      if (long) { const ex = sim.x2[j] - x, ez = sim.z2[j] - z, b = ex * fx + ez * fz; if (b > 0 && Math.abs(ex * fz - ez * fx) < 1.7) best = Math.min(best, b - half - (sim.len[j] - ARTIC_FRONT) / 2); }
    }
    return Math.max(0, best);
  }
  const visT = new Uint8Array(CAP), visP = new Uint8Array(PARK_CAP);
  // the parked cars that can be seen from round here, of all 5,000: gathered anew when the eye has gone ROUND metres, or one was moved
  const round = new Int16Array(PARK_CAP), ROUND = 20; let nRound = 0, roundX = NaN, roundZ = NaN;
  function gather(cam) {
    roundX = cam.x; roundZ = cam.z; nRound = 0;
    for (let k = 0; k < park.n; k++) {
      const dx = park.x[k] - cam.x, dz = park.z[k] - cam.z;
      if (dx * dx + dz * dz <= (P.drawDistance + ROUND) ** 2) round[nRound++] = k; else { visP[k] = 0; lvP[k * 2] = -1; }
    }
  }
  let np = 0;
  function pool(x, y, z, h, slope, brake, hl, hw, head, tail, L, ahead = 10.2, dark = 0.75) {
    if (np >= 640) return;
    const o = np * 4, pa = pools.iA.array, pb = pools.iB.array;
    pa[o] = x; pa[o + 1] = z; pa[o + 2] = h; pa[o + 3] = brake;
    pb[o] = hl; pb[o + 1] = hw; pb[o + 2] = ahead; pb[o + 3] = head;
    pools.iY.array[np * 2] = y; pools.iY.array[np * 2 + 1] = slope; pools.iC.array[np * 2] = dark; pools.iC.array[np * 2 + 1] = tail;
    if (head + tail > 0) { const a = pools.iHead.array, b = pools.iTail.array, k = np * 3; for (let j = 0; j < 3; j++) { a[k + j] = L[0][j]; b[k + j] = L[1][j]; } }
    np++;
  }
  function draw(dt, real) {
    const cam = ctx.camera.position, D2 = DRAW.vehicleDistance ** 2, PD2 = DRAW.poolDistance ** 2, PK2 = P.drawDistance ** 2, SD2 = Math.min(DRAW.shadowDistance, lean.cast) ** 2, step = real / DRAW.fadeTime;
    const night = ctx.clock.night, n = sim.count;
    fleet.uniforms.uNight.value = night;
    fleet.uniforms.uBlink.value = (ctx.clock.seconds % 0.8) < 0.42 ? 1 : 0;
    pools.material.uniforms.uNight.value = night;
    const nd = Math.max(DRAW.nearLeast, (ctx.culling?.tunables?.bands?.['building-detail']?.far ?? 220) * DRAW.nearShare);
    let cd = Math.max(DRAW.closeRange[0], Math.min(DRAW.closeRange[1], nd * DRAW.closeShare));
    nearest.fill(1e9); np = 0;
    // who is in view, and how near
    for (let q = 0; q < n; q++) {
      const i = sim.act[q], x = sim.x[i], z = sim.z[i], dx = x - cam.x, dz = z - cam.z, d2 = dx * dx + dz * dz;
      carriage(i, dt);
      visT[i] = d2 <= D2 && visible(x, z, sim.len[i] / 2 + 1) && !bodies.underDeck(sim, i) ? 1 : 0;
      if (visT[i]) rank(d2); else { lvT[i * 4] = lvT[i * 4 + 2] = -1; springOf[i * 2] = springOf[i * 2 + 1] = -1; }
    }
    if (!(Math.abs(cam.x - roundX) + Math.abs(cam.z - roundZ) < ROUND)) gather(cam);
    for (let q = 0; q < nRound; q++) {
      const k = round[q], dx = park.x[k] - cam.x, dz = park.z[k] - cam.z, d2 = dx * dx + dz * dz;
      visP[k] = d2 <= (k < hotelFrom ? PK2 : HOJO_CARS[k - hotelFrom]?.[3] ? DECK2 : GARAGE2) && visible(park.x[k], park.z[k], Math.max(3, park.hl[k]), park.y[k] > 5 ? park.y[k] : undefined) ? 1 : 0; // (over 5 m: the flying car, left on a roof)
      if (visP[k]) rank(d2); else lvP[k * 2] = -1;
    }
    cd = Math.min(cd, Math.sqrt(nearest[DRAW.closeMost]));
    fleet.begin();
    for (let q = 0; q < n; q++) {
      const i = sim.act[q]; if (!visT[i]) continue;
      layer = sim.layerOf[sim.lane[i]];
      const x = sim.x[i], z = sim.z[i], h = sim.heading[i], t = sim.type[i], id = mSerial[i], big = t >= BUS;
      // how far: to the nearest point of a long vehicle, not to its middle
      const reach = big ? sim.len[i] / 2 - 2.4 : 0, dx = x - cam.x, dz = z - cam.z, d = Math.max(0, Math.sqrt(dx * dx + dz * dz) - reach);
      const B = BODIES[mBody[i]], lights = night > 0.02 && d * d < PD2; levels(lvT, i * 4, d, cd, nd, step); V.cast = d * d < SD2 ? 1 : 0;
      const taxi = !big && t === 0 && (mBits[i] & VAR.rack) !== 0;
      V.paint = B.paints ? B.paints[id % B.paints.length] : taxi ? TAXI : paint[mColor[i]]; V.band = paint[sim.band[i]];
      V.metal = !big && t !== 5 && V.paint !== TAXI && mColor[i] !== 0 && chance(id, 12) < 0.75 ? 1 : 0;
      V.seed = mSeed[i]; V.roll = mRoll[i]; V.bits = mBits[i] | (t > 3 && t < BUS && sim.brake[i] === 2 ? VAR.rails : 0); V.plate = mPlate[i];
      const br = sim.brake[i] & 3;
      V.lights = LIGHT.on | LIGHT.drl | (br === 1 || (br === 2 && chance(id, 13) < 0.5) ? LIGHT.brake : 0) | signalsOf(i) | (br === 2 && night > 0.3 && t < BUS ? LIGHT.cabin : 0);
      if (night > 0.02) { lampsAt(x, z); lampTo(lampOut, 0); } else V.lamp = 0;
      const v = sim.speed[i];
      V.dip = mDip[i]; V.lean = mLean[i];
      V.steer = v > 0.3 || mYaw[i] !== 0 ? Math.max(-0.6, Math.min(0.6, Math.atan2(mYaw[i] * B.len * 0.58, Math.max(1.5, v)))) : 0;
      if (t === ARTIC) {
        let r = ride(i * 2, id, standAgain(i * 2, x, z, h, ARTIC_FRONT * 0.32, d), v, dt); const y0 = r.y, p0 = r.py;
        V.x = x; V.y = r.y; V.z = z; V.h = h; V.slope = r.py; V.body = BODY.articF; put(lvT, i * 4);
        r = ride(i * 2 + 1, id, standAgain(i * 2 + 1, sim.x2[i], sim.z2[i], sim.h2[i], 2.5, d), v, dt);
        const ex = sim.x2[i] - cam.x, ez = sim.z2[i] - cam.z, e = Math.max(0, Math.sqrt(ex * ex + ez * ez) - 1.5);
        V.x = sim.x2[i]; V.y = r.y; V.z = sim.z2[i]; V.h = sim.h2[i]; V.slope = r.py; V.body = BODY.articR; V.lean = 0; V.dip = 0; levels(lvT, i * 4 + 2, e, cd, nd, step); put(lvT, i * 4 + 2);
        if (d * d < PD2) { pool(x, y0, z, h, p0, br > 0 ? 1 : 0, ARTIC_FRONT / 2, B.wid / 2, night > 0.02 ? 1.15 : 0, 0, BODIES[BODY.articF].lamps, lights ? freeAhead(i, x, z, h, ARTIC_FRONT / 2) : 0); pool(V.x, r.y, V.z, V.h, r.py, br > 0 ? 1 : 0, B.len / 2, B.wid / 2, 0, night > 0.02 ? 1.15 : 0, B.lamps); }
      } else {
        const r = ride(i * 2, id, standAgain(i * 2, x, z, h, sim.len[i] * 0.3, d), v, dt), y = r.y;
        V.x = x; V.y = y; V.z = z; V.h = h; V.slope = r.py; V.body = mBody[i]; put(lvT, i * 4);
        if (d * d < PD2) pool(x, y, z, h, r.py, br > 0 ? 1 : 0, B.len / 2, B.wid / 2, night > 0.02 ? (big ? 1.15 : 1) : 0, night > 0.02 ? 1 : 0, B.lamps, lights ? freeAhead(i, x, z, h, B.len / 2) : 0);
      }
    }
    if (mine.on) drawMine(cam, night);
    V.dip = V.lean = V.roll = 0; V.band = WHITE; V.lights = 0;
    layer = 0;
    for (let q = 0; q < nRound; q++) {
      const k = round[q]; if (!visP[k]) continue;
      const x = park.x[k], z = park.z[k], dx = x - cam.x, dz = z - cam.z, d = Math.sqrt(dx * dx + dz * dz), id = k + 4096, B = BODIES[park.body[k]];
      V.paint = B.paints ? B.paints[k % B.paints.length] : paint[park.color[k]]; V.metal = park.type[k] !== 4 && park.color[k] !== 0 && chance(id, 12) < 0.75 ? 1 : 0;
      V.seed = chance(id, 10); V.roll = chance(id, 11) * 6; V.steer = park.steer[k]; V.bits = parkBits[k]; V.plate = plateOf(id); lampTo(parkLamp, k * 4);
      V.x = x; V.y = park.y[k]; V.z = z; V.h = park.h[k]; V.slope = park.py[k]; V.body = park.body[k];
      levels(lvP, k * 2, d, cd, nd, step); V.cast = d * d < SD2 ? 1 : 0; put(lvP, k * 2);
      if (d * d < PD2) pool(x, park.y[k], z, park.h[k], park.py[k], 0, B.len / 2, B.wid / 2, 0, 0, null);
    }
    fleet.end();
    drawCalls = fleet.stats.calls; tris = fleet.stats.triangles;
    pools.geometry.instanceCount = np; pools.mesh.visible = np > 0;
    send(pools.iA, np); send(pools.iB, np); send(pools.iY, np); send(pools.iC, np); send(pools.iHead, np); send(pools.iTail, np);
    if (np) { drawCalls++; tris += np * 14; }
  }

  function obstacles() {
    let nv = 0;
    for (let q = 0; q < sim.count && nv < MAXV; q++, nv++) {
      const i = sim.act[q];
      vehicles.x[nv] = sim.x[i]; vehicles.z[nv] = sim.z[i]; vehicles.heading[nv] = sim.heading[i]; vehicles.speed[nv] = sim.speed[i]; vehicles.kind[nv] = sim.type[i];
    }
    vehicles.count = nv;
    if (ctx.obstacles) bodies.add(ctx.obstacles, sim, boxes, park, ctx.focus.x, ctx.focus.z);
  }

  function update(dt) {
    const t0 = performance.now();
    if (!lampList) { const lamps = globalThis.window?.__sim?.systems?.cityLights?.lamps; if (lamps) readLamps(lamps); }
    readTrains();
    const secs = ctx.clock.seconds; let moved = 0;
    if (life?.failed) { // go on here
      const k = sim.share;
      life = null; started = false; sim = createTrafficSim({ net, signals, seed, tunables, prepared: lanes() }); mSerial.fill(-1);
      if (k >= 0) sim.setShare?.(k);
    }
    env.own.fill(park, mine, sim, sim.held ? heightOf : null, ctx.focus.x, ctx.focus.z);
    if (life) { life.update(); if (started) moved = Math.min(0.1, Math.max(0, secs - lastSeconds)); lastSeconds = secs; started = true; }
    else if (!started || carsJumped(Math.hypot(ctx.focus.x - lastFX, ctx.focus.z - lastFZ), secs - lastSeconds)) reset();
    else {
      // follow the simulation clock: frozen by ?t= means the streets hold still
      const sdt = Math.min(0.1, Math.max(0, secs - lastSeconds));
      lastSeconds = secs; moved = sdt;
      if (sdt > 0 || !frozen) sim.step(sdt, secs, ctx.focus.x, ctx.focus.z, ctx.clock.hours, env);
    }
    lastFX = ctx.focus.x; lastFZ = ctx.focus.z;
    driven.over?.(sim); obstacles();
    draw(moved, dt);
    hardware.update(ctx);
    frames++;
    const el = performance.now() - t0;
    ms = frames < 10 ? el : ms * 0.97 + el * 0.03;
  }

  /** Parked car k stands here now; slope: how far its nose is up, m per m. home: where it was parked at first. */
  function place(k, x, z, h, y, slope, steer, home = false) {
    const to = { k, x, z, h, y, home }; moveParked(park, to); life?.moved(to); roundX = NaN;
    park.py[k] = slope; park.steer[k] = steer; lvP[k * 2] = -1;
    if (x !== GONE) { lampsAt(x, z); parkLamp.set(lampOut, k * 4); }
  }

  const heightOf = (s, i) => (ctx.decks ? ctx.decks.laneY(s.x[i], s.z[i], netLanes[s.lane[i]].layer) : 0);
  /** For src/driving.js and src/loose.js: `mine` is what it fills while the player is at the wheel. */
  const driven = {
    mine, park, get own() { return env.own; }, get sim() { return sim; }, fixed: (k) => k >= hotelFrom, // (the two decks of the former hotel are walls and no parked cars)
    bits: (k) => parkBits[k],
    take(k) { place(k, GONE, GONE, 0, 0, 0, 0); },
    leave: place,
    /** Parked car k has been pushed here; tell: the simulation hears of it as well (now and then, and once it stands). */
    slide(k, x, z, h, y, slope, tell) {
      if (!park.moved?.[k] || tell) { const to = { k, x, z, h, y }; moveParked(park, to); if (tell) life?.moved(to); }
      park.x[k] = x; park.z[k] = z; park.h[k] = h; park.y[k] = y; park.py[k] = slope; if (tell) { lampsAt(x, z); parkLamp.set(lampOut, k * 4); }
    },
    /** The body (src/vehicle-bodies.js) of the vehicle in slot i. */
    bodyOf: (i) => mBody[i],
    /** The player has run into the vehicle in slot i (STRUCK in src/traffic-sim.js). */
    struck(i, who, x, z, h, what) { if (life) life.struck([i, who, x, z, h, what]); else sim.struck(i, who, x, z, h, what); },
    /** src/loose.js: after the simulation, before anybody is drawn: those it moves itself. */ over: null,
  };

  return {
    update, reset, setShare: (k) => sim.setShare?.(k), vehicles, group, hardware,
    get sim() { return sim; },
    get parked() { return park.n; },
    /** The model of the car that drives nearest to a place (src/car-models.js), within 6 m: whose horn that is. */
    modelAt(x, z) {
      let best = 36, at = -1; for (let q = 0; q < sim.count; q++) { const i = sim.act[q], dx = sim.x[i] - x, dz = sim.z[i] - z, d = dx * dx + dz * dz; if (d < best) { best = d; at = i; } }
      return at < 0 || mSerial[at] !== sim.serial[at] ? null : modelOf(mBody[at], mSerial[at]);
    },
    driven,
    parkedCars: park,   // { n, x, z, h, hl, hw, type, body } of every parked car: hl, hw half its length and width (tools/robot)
    stats: () => `traffic ${sim.count} vehicles, ${park.n} parked, ${fleet.stats.close} close, ${fleet.stats.middle} middle, ${drawCalls + hardware.drawCalls()} calls, ${((tris + hardware.triangles) / 1000).toFixed(1)}k tris, ${ms.toFixed(2)} ms`,
    info: () => ({ vehicles: sim.count, parked: park.n, near: fleet.stats.middle, close: fleet.stats.close, fleet, drawCalls: drawCalls + hardware.drawCalls(), triangles: tris + hardware.triangles, ms }),
  };
}

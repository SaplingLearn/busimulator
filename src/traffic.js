// Cars, vans, trucks and buses on the lane network, the traffic-signal hardware, and the trains
// as obstacles. The simulation is src/traffic-sim.js (pure, tested by tools/test_traffic.mjs);
// this file draws it and connects it to the frame.
//
// Contract (docs/plan-life-and-light.md): createTraffic(ctx) -> { update(dt, ctx), stats() }.
// Also exposes:
//   traffic.vehicles   { count, x, z, heading, speed, kind }  flat typed arrays, refreshed every
//                      frame (kind = index into TYPES: 0 sedan 1 hatchback 2 suv 3 pickup 4 van
//                      5 box truck 6 bus)
//   traffic.reset()    warm start again around ctx.focus
//   traffic.sim        the simulation (src/traffic-sim.js)
//
// Every frame it adds to ctx.obstacles: one box per vehicle within OBSTACLE_RADIUS of the focus
// (KIND.car, KIND.bus; heading, half length, half width, velocity), one box per Green Line car
// (KIND.train, two per train, from the transit schedule), and the parked cars near the focus
// (KIND.car, velocity 0).
//
// Draw calls: 1 vehicle batch (src/vehicles.js createVehicleBatch, one multi-draw call: the
// detailed NEAR models of every vehicle within DRAW.nearShare of the building-detail distance, and
// the FAR models of the rarer types) + the FAR sedans, hatchbacks and SUVs (instanced,
// per-instance paint, lamps in the shader; the other types' meshes take only what overflows the
// batch) + 1 headlight pools + 3 signal hardware. Parked cars use the same meshes.
import * as THREE from 'three';
import { createTrafficSim, trainBoxes, TRAFFIC, TYPES, PAINT, PAINT_WORK, BUS_COLORS, SHUTTLE_COLORS, PALETTE, BUS, ARTIC, ARTIC_FRONT } from './traffic-sim.js';
import { buildVehicleGeometry, buildArticRearGeometry, createVehicleMaterial, createPoolMesh, createVehicleBatch, vehicleVariantBits, NEAR_ARTIC_FRONT, BATCH_FAR_FROM, BATCH_FAR0 } from './vehicles.js';
import { createSignalHardware, HARDWARE } from './signal-hardware.js';
import { KIND } from './obstacles.js';
import { enableShadows } from './daynight.js';

export { TRAFFIC, TYPES, PAINT, PAINT_WORK, BUS_COLORS, SHUTTLE_COLORS, HARDWARE };

// ---- Tunables (drawing; the mix, colours and densities are in src/traffic-sim.js) ---------------
export const DRAW = {
  vehicleDistance: 620,     // m from the camera
  nearShare: 0.3,           // detailed (NEAR) models this near: share of the quality preset's
                            // building-detail distance (low 27 m, medium 42, high 66, ultra 96)
  batchCap: 260,            // vehicles in the batch at most (NEAR first come first served); the
                            // rest are drawn by the per-type InstancedMeshes
  poolDistance: 170,        // headlight pools this near
  obstacleRadius: 260,      // vehicles added to ctx.obstacles this near the focus
  teleport: 90,             // a focus jump this large (m in one frame) re-seeds the streets
  parked: {
    enabled: true,
    spacing: 6.4, fill: 0.95, kerbGap: 1.25,   // m between slots, share of slots used (survey b5: 90-100 %
                                               // on the campus stretch), beyond the lane edge
    bikeLaneHalf: 0.76,       // a painted bike lane beside the travel lane (1.52 m): park outside it ...
    doorGap: 0.5,             // ... leaving this door zone
    barrierClear: 2.0,        // and this far from the Green Line's barriers
    endClear: 14, crossingClear: 7, busStopClear: [26, 8], drawDistance: 260,
    sideStreets: true, sideClasses: ['residential'], sideFill: 0.55, sideMinWidth: 3.0,
    types: [[0, 40], [1, 18], [2, 34], [3, 4], [4, 4]],
  },
};

const MAXV = 640, PARK_CAP = 1400;

export async function createTraffic(ctx) {
  const net = ctx.roadnet, signals = ctx.signals;
  if (!net || !signals) return { update() {}, stats: () => 'traffic: no road network' };
  const seed = Number(ctx.params?.get?.('seed') ?? 1) || 1;
  // debugging / screenshots: ?busspacing=<m> puts the buses closer together
  const bs = Number(ctx.params?.get?.('busspacing'));
  const tunables = bs > 0 ? { ...TRAFFIC, busSpacing: { main: bs, shuttle: bs } } : TRAFFIC;
  const sim = createTrafficSim({ net, signals, seed, tunables });

  // ---- meshes -------------------------------------------------------------------------------------
  const group = new THREE.Group();
  group.name = 'traffic';
  const mat = createVehicleMaterial();
  // one mesh per type; the articulated shuttle is the bus mesh (front section, shortened) plus
  // its own trailing-section mesh (slot ARTIC)
  const meshes = TYPES.map((T, k) => {
    const cap = k >= BUS ? 48 : MAXV + PARK_CAP / 2;
    const m = new THREE.InstancedMesh(k === ARTIC ? buildArticRearGeometry() : buildVehicleGeometry(k), mat, cap);
    const extra = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); // band rgb, roof variant
    extra.setUsage(THREE.DynamicDrawUsage);
    m.geometry.setAttribute('iExtra', extra);
    m.userData.extra = extra;
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    const brake = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
    brake.setUsage(THREE.DynamicDrawUsage);
    m.geometry.setAttribute('iBrake', brake);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false; m.count = 0; m.name = `traffic-${T.name}`;
    m.userData.brake = brake;
    m.userData.tris = m.geometry.attributes.position.count / 3;
    group.add(m);
    return m;
  });
  const vbatch = createVehicleBatch(mat.userData.uniforms, DRAW.batchCap);
  group.add(vbatch.mesh);
  enableShadows(group, { cast: true, receive: true });
  const pools = createPoolMesh(320);
  group.add(pools.mesh);
  const hardware = createSignalHardware(ctx);
  enableShadows(hardware.group, { cast: true, receive: true });
  group.add(hardware.group);
  ctx.scene.add(group);
  const paint = PALETTE.map((h) => new THREE.Color(h));

  // ---- parked cars (static) -------------------------------------------------------------------
  const P = DRAW.parked;
  const park = { n: 0, x: new Float32Array(PARK_CAP), z: new Float32Array(PARK_CAP), h: new Float32Array(PARK_CAP), type: new Uint8Array(PARK_CAP), color: new Uint8Array(PARK_CAP) };
  if (P.enabled) buildParked();
  function buildParked() {
    let st = seed * 9301 + 49297;
    const rnd = () => { st = (st * 16807) % 2147483647; return st / 2147483647; };
    const pickW = (tbl) => { let tot = 0; for (const [, w] of tbl) tot += w; let r = rnd() * tot; for (const [k, w] of tbl) { r -= w; if (r <= 0) return k; } return tbl[0][0]; };
    const busStops = [];
    for (const r of net.busRoutes) for (const s of r.stops) busStops.push(s);
    const o = { x: 0, z: 0, heading: 0 }, bwq = { bikeway: -1, s: 0, dist: 0 }, bwo = { x: 0, z: 0, heading: 0 };
    // the Green Line's barriers (jersey barrier, fences, railings) as points every 2 m
    const barrierPts = [], L = ctx.transit?.layout, q = {};
    if (L?.barriers) for (const b of L.barriers) for (let s = b.s0; s <= b.s1; s += 2) {
      L.at(s, q); const off = q.h + 2.4, nx = q.ox / (q.h || 1), nz = q.oz / (q.h || 1);
      barrierPts.push(q.x + nx * off * b.side, q.z + nz * off * b.side);
    }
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
        const dv = v1 - v0, du = u1 - u0; const wide = Math.abs(dv) < 0.36 * Math.abs(du) ? 0.6 : 1.35; // a path along the street only counts when it lies under the car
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
    const addCar = (x, z, h) => {
      if (onPath(x, z, h)) return;
      const t = pickW(P.types);
      park.x[park.n] = x; park.z[park.n] = z; park.h[park.n] = h + (rnd() - 0.5) * 0.03; park.type[park.n] = t;
      let ci = 0, tot = 0; for (const [, w] of PAINT) tot += w;
      let r = rnd() * tot; for (let k = 0; k < PAINT.length; k++) { r -= PAINT[k][1]; if (r <= 0) { ci = k; break; } }
      park.color[park.n] = ci; park.n++;
    };
    // the baked kerbside parking strips (roadnet.parking: already cut at junction approaches,
    // crossings, bus stops and driveways): cars centred on the strip, one slot every P.spacing
    const stripLanes = new Set();
    for (const st of net.parking ?? []) {
      const l = net.lanes[st.lane];
      if (!l) continue;
      stripLanes.add(st.lane);
      const n = Math.floor((st.s1 - st.s0) / P.spacing);
      const pad = ((st.s1 - st.s0) - n * P.spacing) / 2;
      for (let k = 0; k < n && park.n < PARK_CAP; k++) {
        if (rnd() > P.fill) continue;
        const s = st.s0 + pad + (k + 0.5) * P.spacing;
        net.sampleLane(l, s, o);
        const rx = Math.cos(o.heading), rz = -Math.sin(o.heading);
        const x = o.x + rx * st.offset, z = o.z + rz * st.offset;
        let skip = false;
        for (let b = 0; b < barrierPts.length; b += 2) if (Math.hypot(barrierPts[b] - x, barrierPts[b + 1] - z) < P.barrierClear + 1) { skip = true; break; }
        if (!skip) addCar(x, z, o.heading);
      }
    }
    // streets with no baked strips (residential side streets): the old rule
    for (const l of net.lanes) {
      if (l.kind !== 'lane' || l.index !== 0 || l.layer !== 0 || stripLanes.has(l.id)) continue;
      if ((net.parking ?? []).length && l.main) continue; // Comm Ave parks only where the strips are
      const main = l.main && (l.cls === 'primary');
      const side = P.sideStreets && P.sideClasses.includes(l.cls) && l.width >= P.sideMinWidth && l.dir > 0;
      if (!main && !side) continue;
      const fill = main ? P.fill : P.sideFill;
      const stopS = l.stop ? l.stop.s : l.length;
      for (let s = P.endClear; s < stopS - P.endClear && park.n < PARK_CAP; s += P.spacing) {
        if (rnd() > fill) continue;
        let skip = false;
        for (const b of busStops) if (b.lane === l.id && s > b.s - P.busStopClear[0] && s < b.s + P.busStopClear[1]) { skip = true; break; }
        if (skip) continue;
        net.sampleLane(l, s, o);
        const rx = Math.cos(o.heading), rz = -Math.sin(o.heading);
        let off = l.width / 2 + P.kerbGap;
        // a painted bike lane between the travel lane and the kerb (read from the network): park
        // outside it, clear of the door zone. A raised track, or none: the plain placement.
        const nbw = net.nearestBikeway(o.x + rx * (l.width / 2 + 0.76), o.z + rz * (l.width / 2 + 0.76), bwq);
        if (nbw && nbw.dist < 1.2 && net.bikeways[nbw.bikeway].kind === 'lane') {
          net.sampleLane(net.bikeways[nbw.bikeway], nbw.s, bwo);
          const lat = (bwo.x - o.x) * rx + (bwo.z - o.z) * rz; // bike lane centre, right of the travel lane centre
          if (lat > 0) off = Math.max(off, lat + P.bikeLaneHalf + P.doorGap + 0.95);
        }
        const x = o.x + rx * off, z = o.z + rz * off;
        for (let k = 0; k < barrierPts.length; k += 2) if (Math.hypot(barrierPts[k] - x, barrierPts[k + 1] - z) < P.barrierClear + 1) { skip = true; break; }
        if (skip) continue;
        // clear of crossings and of every other lane
        for (const c of net.crossings) {
          const ax = c.a[0], az = c.a[1], ex = c.b[0] - ax, ez = c.b[1] - az, L2 = ex * ex + ez * ez;
          let t = L2 > 0 ? ((x - ax) * ex + (z - az) * ez) / L2 : 0; t = Math.max(0, Math.min(1, t));
          if (Math.hypot(ax + ex * t - x, az + ez * t - z) < P.crossingClear) { skip = true; break; }
        }
        if (skip) continue;
        const near = net.nearestLane(x, z, {}, (q) => q.id !== l.id && q.layer === 0);
        if (near && near.dist < 2.9) continue;
        if (onPath(x, z, o.heading)) continue;
        const t = pickW(P.types);
        park.x[park.n] = x; park.z[park.n] = z; park.h[park.n] = o.heading + (rnd() - 0.5) * 0.03;
        park.type[park.n] = t;
        // paint index into PALETTE
        let ci = 0, tot = 0; for (const [, w] of PAINT) tot += w;
        let r = rnd() * tot; for (let k = 0; k < PAINT.length; k++) { r -= PAINT[k][1]; if (r <= 0) { ci = k; break; } }
        park.color[park.n] = ci;
        park.n++;
      }
    }
  }

  // ---- per-frame state ----------------------------------------------------------------------------
  const vehicles = { count: 0, x: new Float32Array(MAXV), z: new Float32Array(MAXV), heading: new Float32Array(MAXV), speed: new Float32Array(MAXV), kind: new Uint8Array(MAXV) };
  const boxes = Array.from({ length: 16 }, () => ({ x: 0, z: 0, heading: 0, hl: 0, hw: 0, v: 0 }));
  boxes.count = 0;
  const sphere = new THREE.Sphere();
  // ctx.culling.sphereVisible (frustum + distance + occlusion by buildings) when present
  const visible = (x, z, r) => {
    const sv = ctx.culling?.sphereVisible;
    if (sv) return sv(x, 1.2, z, r);
    sphere.center.set(x, 1.2, z); sphere.radius = r; return ctx.frustum.intersectsSphere(sphere);
  };
  const env = { people: ctx.obstacles ?? null, trains: boxes, visible };
  // Under a bridge deck (lane.under): the ground is flat and the deck is painted over the road
  // below, so a vehicle down there is neither drawn nor in anyone's way on the deck.
  const netLanes = net.lanes;
  const underDeck = (i) => {
    const u = netLanes[sim.lane[i]].under;
    if (!u) return false;
    const s = sim.s[i];
    for (let k = 0; k < u.length; k += 2) if (s >= u[k] && s <= u[k + 1]) return true;
    return false;
  };
  let started = false, lastSeconds = 0, lastFX = 0, lastFZ = 0, ms = 0, frames = 0, snapped = false, drawCalls = 0, tris = 0;
  const frozen = ctx.params?.has?.('t');
  const warmSeconds = Number(ctx.params?.get?.('trafficwarm')) || TRAFFIC.warmSeconds; // debugging: a longer settle

  function readTrains() {
    const tr = ctx.transit?.state?.trains, layout = ctx.transit?.layout;
    if (tr && layout) trainBoxes(tr, layout, boxes); else boxes.count = 0;
  }
  function reset() {
    readTrains();
    sim.reset(ctx.clock.seconds, ctx.focus.x, ctx.focus.z, ctx.clock.hours, env, warmSeconds);
    lastSeconds = ctx.clock.seconds; lastFX = ctx.focus.x; lastFZ = ctx.focus.z; started = true;
  }

  const counts = new Int32Array(TYPES.length);
  let nearNow = false; // the vehicle being put is within the NEAR distance
  function put(t, x, z, h, ci, br, bi = 0, vr = 0, sz = 1) {
    if (nearNow) { if (vbatch.put(sz !== 1 ? NEAR_ARTIC_FRONT : t, x, z, h, paint[ci], br, paint[bi], vr)) return; }
    else if (t >= BATCH_FAR_FROM && vbatch.put(BATCH_FAR0 + t - BATCH_FAR_FROM, x, z, h, paint[ci], br, paint[bi], vr, sz)) return;
    if (counts[t] >= meshes[t].instanceMatrix.count) return;
    const m = meshes[t], k = counts[t]++;
    const a = m.instanceMatrix.array, o = k * 16, c = Math.cos(h), s = Math.sin(h);
    a[o] = c; a[o + 1] = 0; a[o + 2] = -s; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = 1; a[o + 6] = 0; a[o + 7] = 0;
    a[o + 8] = s * sz; a[o + 9] = 0; a[o + 10] = c * sz; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = 0; a[o + 14] = z; a[o + 15] = 1;
    const col = paint[ci], ca = m.instanceColor.array;
    ca[k * 3] = col.r; ca[k * 3 + 1] = col.g; ca[k * 3 + 2] = col.b;
    m.userData.brake.array[k] = br;
    const bc = paint[bi], ea = m.userData.extra.array;
    ea[k * 4] = bc.r; ea[k * 4 + 1] = bc.g; ea[k * 4 + 2] = bc.b; ea[k * 4 + 3] = vr;
  }
  function draw() {
    const cam = ctx.camera.position, D2 = DRAW.vehicleDistance ** 2, PD2 = DRAW.poolDistance ** 2;
    const night = ctx.clock.night;
    mat.userData.uniforms.uNight.value = night;
    mat.userData.uniforms.uBlink.value = (ctx.clock.seconds % 0.9) < 0.45 ? 1 : 0; // hazard lights
    pools.material.uniforms.uNight.value = night;
    counts.fill(0);
    vbatch.begin();
    const nd = (ctx.culling?.tunables?.bands?.['building-detail']?.far ?? 220) * DRAW.nearShare, N2 = nd * nd;
    let np = 0;
    const pa = pools.iA.array, pb = pools.iB.array;
    const n = sim.count;
    for (let q = 0; q < n; q++) {
      const i = sim.act[q], x = sim.x[i], z = sim.z[i];
      const dx = x - cam.x, dz = z - cam.z, d2 = dx * dx + dz * dz;
      if (d2 > D2) continue;
      const t = sim.type[i];
      if (!visible(x, z, sim.len[i] / 2 + 1) || underDeck(i)) continue;
      nearNow = d2 < N2;
      const vb = t >= BUS ? 1 << sim.variant[i] : vehicleVariantBits(t, i); // variant bits (src/vehicles.js)
      if (t === ARTIC) {
        put(BUS, x, z, sim.heading[i], sim.color[i], sim.brake[i], sim.band[i], vb, ARTIC_FRONT / TYPES[BUS].len);
        put(ARTIC, sim.x2[i], sim.z2[i], sim.h2[i], sim.color[i], sim.brake[i], sim.band[i], vb);
      } else put(t, x, z, sim.heading[i], sim.color[i], sim.brake[i], sim.band[i], vb);
      if (night > 0.02 && d2 < PD2 && np < 320) {
        const o = np * 4;
        pa[o] = x; pa[o + 1] = z; pa[o + 2] = sim.heading[i]; pa[o + 3] = sim.brake[i];
        const hl = t === ARTIC ? ARTIC_FRONT / 2 : sim.len[i] / 2;
        pb[o] = hl; pb[o + 1] = sim.wid[i] / 2; pb[o + 2] = hl; pb[o + 3] = t >= BUS ? 1.15 : 1;
        np++;
      }
    }
    const PK2 = P.drawDistance ** 2;
    for (let k = 0; k < park.n; k++) {
      const x = park.x[k], z = park.z[k], dx = x - cam.x, dz = z - cam.z, d2 = dx * dx + dz * dz;
      if (d2 > PK2) continue;
      const t = park.type[k];
      nearNow = d2 < N2;
      if ((!nearNow && t < BATCH_FAR_FROM && counts[t] >= meshes[t].instanceMatrix.count) || !visible(x, z, 3)) continue;
      put(t, x, z, park.h[k], park.color[k], -1, 0, vehicleVariantBits(t, k + 4096));
    }
    vbatch.end();
    drawCalls = 0; tris = 0;
    for (let t = 0; t < TYPES.length; t++) {
      const m = meshes[t];
      m.count = counts[t];
      m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.userData.brake.needsUpdate = true; m.userData.extra.needsUpdate = true;
      if (counts[t]) { drawCalls++; tris += counts[t] * m.userData.tris; }
    }
    if (vbatch.count) { drawCalls++; tris += vbatch.triangles; }
    pools.geometry.instanceCount = np;
    pools.iA.needsUpdate = true; pools.iB.needsUpdate = true;
    if (np) { drawCalls++; tris += np * 4; }
  }

  function obstacles() {
    const ob = ctx.obstacles;
    if (!ob) return;
    const R2 = DRAW.obstacleRadius ** 2, fx = ctx.focus.x, fz = ctx.focus.z;
    const n = sim.count;
    let nv = 0;
    for (let q = 0; q < n; q++) {
      const i = sim.act[q], x = sim.x[i], z = sim.z[i], h = sim.heading[i], v = sim.speed[i];
      if (nv < MAXV) {
        vehicles.x[nv] = x; vehicles.z[nv] = z; vehicles.heading[nv] = h; vehicles.speed[nv] = v; vehicles.kind[nv] = sim.type[i]; nv++;
      }
      const dx = x - fx, dz = z - fz;
      if (dx * dx + dz * dz > R2 || underDeck(i)) continue;
      if (sim.type[i] === ARTIC) {
        ob.addBox(x, z, h, ARTIC_FRONT / 2, sim.wid[i] / 2, -Math.sin(h) * v, -Math.cos(h) * v, KIND.bus);
        const g = sim.h2[i];
        ob.addBox(sim.x2[i], sim.z2[i], g, (sim.len[i] - ARTIC_FRONT) / 2, sim.wid[i] / 2, -Math.sin(g) * v, -Math.cos(g) * v, KIND.bus);
      } else ob.addBox(x, z, h, sim.len[i] / 2, sim.wid[i] / 2, -Math.sin(h) * v, -Math.cos(h) * v, sim.type[i] >= BUS ? KIND.bus : KIND.car);
    }
    vehicles.count = nv;
    for (let k = 0; k < boxes.count; k++) {
      const b = boxes[k];
      ob.addBox(b.x, b.z, b.heading, b.hl, b.hw, -Math.sin(b.heading) * b.v, -Math.cos(b.heading) * b.v, KIND.train);
    }
    for (let k = 0; k < park.n; k++) {
      const dx = park.x[k] - fx, dz = park.z[k] - fz;
      if (dx * dx + dz * dz > 80 * 80) continue;
      const T = TYPES[park.type[k]];
      ob.addBox(park.x[k], park.z[k], park.h[k], T.len / 2, T.wid / 2, 0, 0, KIND.car);
    }
  }

  function update(dt) {
    const t0 = performance.now();
    if (!snapped) {
      // signal poles and street lamps share a pole where they stand together
      const lamps = globalThis.window?.__sim?.systems?.cityLights?.lamps;
      if (lamps) { hardware.snapPoles(lamps); snapped = true; } else if (frames > 5) snapped = true;
    }
    readTrains();
    const secs = ctx.clock.seconds;
    const jumped = Math.hypot(ctx.focus.x - lastFX, ctx.focus.z - lastFZ) > DRAW.teleport;
    if (!started || jumped || secs - lastSeconds < -0.5 || secs - lastSeconds > 20) reset();
    else {
      // follow the simulation clock: frozen by ?t= means the streets hold still
      const sdt = Math.min(0.1, Math.max(0, secs - lastSeconds));
      lastSeconds = secs;
      if (sdt > 0 || !frozen) sim.step(sdt, secs, ctx.focus.x, ctx.focus.z, ctx.clock.hours, env);
    }
    lastFX = ctx.focus.x; lastFZ = ctx.focus.z;
    obstacles();
    draw();
    hardware.update(ctx);
    frames++;
    const el = performance.now() - t0;
    ms = frames < 10 ? el : ms * 0.97 + el * 0.03;
  }

  return {
    update, reset, sim, vehicles, group, hardware,
    get parked() { return park.n; },
    parkedCars: park,   // { n, x, z, h, type } of every parked car (tools/robot)
    stats: () => `traffic ${sim.count} vehicles, ${park.n} parked, ${vbatch.near} detailed, ${drawCalls + hardware.drawCalls()} calls, ${((tris + hardware.triangles) / 1000).toFixed(1)}k tris, ${ms.toFixed(2)} ms`,
    info: () => ({ vehicles: sim.count, parked: park.n, near: vbatch.near, drawCalls: drawCalls + hardware.drawCalls(), triangles: tris + hardware.triangles, ms }),
  };
}

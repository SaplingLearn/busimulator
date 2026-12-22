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
// Draw calls: src/vehicles.js has the three levels of detail in 1 batch (close and middle models), 1 for
// the clear glass of the close ones, and 1 instanced mesh for everything far away (plus 1 for all
// shadows) + 1 for headlight pools and the dark under each vehicle + 3 signal hardware.
import * as THREE from 'three';
import { createTrafficSim, trainBoxes, TRAFFIC, TYPES, PAINT, PAINT_WORK, BUS_COLORS, SHUTTLE_COLORS, PALETTE, BUS, ARTIC, ARTIC_FRONT, REASON } from './traffic-sim.js';
import { createVehicles, createPoolMesh, BODIES, BODY, LIGHT, VAR, pickBody, vehicleBits, chance } from './vehicles.js';
import { createSignalHardware, HARDWARE } from './signal-hardware.js';
import { KIND } from './obstacles.js';
import { enableShadows } from './daynight.js';

export { TRAFFIC, TYPES, PAINT, PAINT_WORK, BUS_COLORS, SHUTTLE_COLORS, HARDWARE };

// ---- Tunables (drawing; the mix, colours and densities are in src/traffic-sim.js) ---------------
export const DRAW = {
  vehicleDistance: 620,     // m from the camera
  nearShare: 0.4,           // the middle models this near: share of the quality preset's building-detail
                            // distance (low 36 m, medium 56, high 60, ultra 96)
  closeShare: 0.25,         // the close models: share of that again, but ...
  closeRange: [7, 15],      // ... between these (m), and never more than ...
  closeMost: 8,             // ... this many vehicles (the nearest in view)
  fadeClose: 0.91, fadeNear: 0.95,  // a level starts to give way at this share of its distance
  poolDistance: 170,        // headlight pools this near
  obstacleRadius: 260,      // vehicles added to ctx.obstacles this near the focus
  teleport: 90,             // a focus jump this large (m in one frame) re-seeds the streets
  parked: {
    enabled: true,
    spacing: [6.3, 7.7], fill: 0.93,           // m between slots (meters stand about 7.6 apart), share used
    kerbGap: 1.25,                             // beyond the lane edge, where no kerb is found
    kerb: [0.12, 0.38],                        // m from the kerb to the tyres
    bikeLaneHalf: 0.76,       // a painted bike lane beside the travel lane (1.52 m): park outside it ...
    doorGap: 0.5,             // ... leaving this door zone
    barrierClear: 2.0,        // and this far from the Green Line's barriers
    endClear: 14, crossingClear: 7, busStopClear: [26, 8], drawDistance: 260,
    sideStreets: true, sideFill: 0.82, sideMinWidth: 2.7,
    sideClasses: ['residential', 'unclassified', 'tertiary', 'secondary', 'primary'], // metered or permit bays on nearly all of them
    sideStep: 0.95,           // m: where cars stand at the kerb of a side street, traffic keeps this far to the left
    types: [[0, 27], [1, 11], [2, 45], [3, 10], [4, 7]],   // vans and pickups: photographs 2023-2026, ESTIMATE
  },
};

const MAXV = 640, PARK_CAP = 2800;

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
  const fleet = createVehicles(), V = fleet.v;
  group.add(fleet.group);
  const pools = createPoolMesh(640);
  group.add(pools.mesh);
  const hardware = createSignalHardware(ctx);
  enableShadows(hardware.group, { cast: true, receive: true });
  group.add(hardware.group);
  ctx.scene.add(group);
  const paint = PALETTE.map((h) => new THREE.Color(h));

  // ---- parked cars (static) -------------------------------------------------------------------
  const P = DRAW.parked;
  const park = { n: 0, x: new Float32Array(PARK_CAP), z: new Float32Array(PARK_CAP), h: new Float32Array(PARK_CAP), steer: new Float32Array(PARK_CAP), body: new Uint8Array(PARK_CAP), y: new Float32Array(PARK_CAP), py: new Float32Array(PARK_CAP), type: new Uint8Array(PARK_CAP), color: new Uint8Array(PARK_CAP) };
  // the road's height under a vehicle: asked at both axles, `half` metres before and behind its middle
  const surface = ctx.surface ?? null, rest = { y: 0, py: 0 };
  function standOn(x, z, h, half) {
    if (!surface) return rest;
    const fx = -Math.sin(h) * half, fz = -Math.cos(h) * half, a = surface.surfaceY(x + fx, z + fz), b = surface.surfaceY(x - fx, z - fz);
    rest.y = (a + b) / 2; rest.py = (a - b) / (2 * half);
    return rest;
  }
  const beside = new Uint8Array(net.lanes.length); // side-street lanes with cars parked along them
  if (P.enabled) buildParked();
  for (let k = 0; k < park.n; k++) { const r = standOn(park.x[k], park.z[k], park.h[k], 1.35); park.y[k] = r.y; park.py[k] = r.py; }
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
    const kerb = {}, K = ctx.surface;
    /** Stand a car at the kerb near (x, z), heading h; `onlyKerb`: not at all where there is no kerb. */
    const addCar = (x, z, h, onlyKerb = false, lx = 0, lz = 0, clear = 0, bike = null) => {
      const t = pickW(P.types), id = park.n + 4096, body = pickBody(t, id), B = BODIES[body], rx = Math.cos(h), rz = -Math.sin(h);
      const gap = P.kerb[0] + (P.kerb[1] - P.kerb[0]) * rnd() ** 1.6, crooked = (rnd() - 0.5) * 0.05, turned = rnd() < 0.35 ? (rnd() - 0.5) * 0.95 : (rnd() - 0.5) * 0.12, ci0 = rnd();
      const k = K?.nearestKerb(x, z, 3.2, kerb);
      if (k && k.nx * rx + k.nz * rz > 0.8 && !K.isRoad(k.x + k.nx * 0.3, k.z + k.nz * 0.3)) { const d = B.wid / 2 + gap + Math.abs(crooked) * B.len / 2; x = k.x - k.nx * d; z = k.z - k.nz * d; } else if (onlyKerb) return;
      const across = (x - lx) * rx + (z - lz) * rz;
      if (clear && across < clear + B.wid / 2) return; // would stand in the lane
      if (K) for (const list of [K.aprons, K.ramps]) for (const m of list) { // not across a driveway or a kerb ramp
        const ex = x - m.x, ez = z - m.z; if (Math.abs(ex) + Math.abs(ez) < 16 && Math.abs(ex * m.nx + ez * m.nz) < 3 && Math.abs(ez * m.nx - ex * m.nz) < m.half + B.len / 2 + 0.4) return;
      }
      if (bike !== null && Math.abs(across - bike) < P.bikeLaneHalf + B.wid / 2) return; // or on the painted bike lane
      const n = park.n++;
      park.x[n] = x; park.z[n] = z; park.h[n] = h + crooked; park.type[n] = t; park.body[n] = body; park.steer[n] = turned;
      const tbl = t === 4 ? PAINT_WORK : PAINT, off = t === 4 ? PAINT.length : 0;
      let tot = 0; for (const [, w] of tbl) tot += w;
      let r = ci0 * tot, ci = 0; for (let q = 0; q < tbl.length; q++) { r -= tbl[q][1]; if (r <= 0) { ci = q; break; } }
      park.color[n] = off + ci;
      return true;
    };
    const step = () => P.spacing[0] + (P.spacing[1] - P.spacing[0]) * rnd();
    // the baked kerbside parking strips (roadnet.parking: already cut at junction approaches,
    // crossings, bus stops and driveways): cars centred on the strip, one slot every P.spacing
    const stripLanes = new Set();
    for (const st of net.parking ?? []) {
      const l = net.lanes[st.lane];
      if (!l) continue;
      stripLanes.add(st.lane);
      for (let s = st.s0 + 2.7; s < st.s1 - 2.6 && park.n < PARK_CAP; s += step()) {
        if (rnd() > P.fill) continue;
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
      for (let s = P.endClear; s < stopS - P.endClear && park.n < PARK_CAP; s += step()) {
        if (rnd() > fill) continue;
        let skip = false;
        for (const b of busStops) if (b.lane === l.id && s > b.s - P.busStopClear[0] && s < b.s + P.busStopClear[1]) { skip = true; break; }
        if (skip) continue;
        net.sampleLane(l, s, o);
        const rx = Math.cos(o.heading), rz = -Math.sin(o.heading);
        let off = l.width / 2 + P.kerbGap, bike = null;
        // a painted bike lane between the travel lane and the kerb (read from the network): park
        // outside it, clear of the door zone. A raised track, or none: the plain placement.
        const nbw = net.nearestBikeway(o.x + rx * (l.width / 2 + 0.76), o.z + rz * (l.width / 2 + 0.76), bwq);
        if (nbw && nbw.dist < 1.2 && net.bikeways[nbw.bikeway].kind === 'lane') {
          net.sampleLane(net.bikeways[nbw.bikeway], nbw.s, bwo);
          const lat = (bwo.x - o.x) * rx + (bwo.z - o.z) * rz; // bike lane centre, right of the travel lane centre
          bike = lat;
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
        if (addCar(x, z, o.heading, !!K, o.x, o.z, 0.3, bike)) beside[l.id] = 1;
      }
    }
  }

  const parkBits = new Uint8Array(PARK_CAP);
  for (let k = 0; k < park.n; k++) parkBits[k] = vehicleBits(park.body[k], k + 4096, true);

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

  // Side streets are drawn as wide as their lanes, so traffic passes parked cars as it does in life:
  // a little to the left. Only where it is shown and what others bump into; the simulation's own
  // place on the lane stays.
  const at = { x: 0, z: 0, h: 0 };
  const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  function place(i) {
    const L = netLanes[sim.lane[i]], s = sim.s[i], h = sim.heading[i];
    at.x = sim.x[i]; at.z = sim.z[i]; at.h = h;
    if (!beside[L.id] || sim.type[i] === ARTIC) return at;
    const mid = s - sim.len[i] / 2, end = L.stop ? L.stop.s : L.length, a = ease((mid - 5) / 9), b = ease((end - mid - 5) / 9), k = P.sideStep * Math.min(a, b);
    if (k > 0 && k < P.sideStep) { const t = a < b ? (mid - 5) / 9 : (end - mid - 5) / 9; at.h += Math.atan((P.sideStep * 6 * t * (1 - t)) / 9) * (a < b ? 1 : -1); }
    at.x -= Math.cos(h) * k; at.z += Math.sin(h) * k;
    return at;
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
  const CAP = sim.x.length, mSerial = new Int32Array(CAP).fill(-1), mBody = new Uint8Array(CAP), mBits = new Uint8Array(CAP), mH = new Float32Array(CAP), mV = new Float32Array(CAP), mAcc = new Float32Array(CAP), mYaw = new Float32Array(CAP), mRoll = new Float32Array(CAP), mRim = new Uint8Array(CAP), mSeed = new Float32Array(CAP);
  const TAXI = new THREE.Color(0xeeeeec), WHITE = new THREE.Color(0xeeeeec);
  function carriage(i, dt) {
    const id = sim.serial[i], h = sim.heading[i], v = sim.speed[i];
    if (mSerial[i] !== id) { // a new vehicle in this slot
      const t = sim.type[i];
      mSerial[i] = id; mBody[i] = t === ARTIC ? BODY.articR : pickBody(t, id); mBits[i] = t >= BUS ? VAR.driver | (1 << sim.variant[i]) : vehicleBits(mBody[i], id, false);
      if (t === 0 && chance(id, 21) < 0.05) { mBody[i] = BODY.sedanB; mBits[i] = VAR.driver | VAR.rack; } // a cab: a blank light on the roof
      const R = BODIES[mBody[i]].rims; mRim[i] = R[Math.floor(chance(id, 9) * R.length)]; mSeed[i] = chance(id, 10);
      mH[i] = h; mV[i] = v; mAcc[i] = mYaw[i] = 0; mRoll[i] = chance(id, 11) * 6;
    }
    if (!(dt > 0)) return;
    let dh = h - mH[i]; dh -= Math.round(dh / (2 * Math.PI)) * 2 * Math.PI;
    const k = Math.min(1, dt * 5);
    mAcc[i] += (Math.max(-6, Math.min(4, (v - mV[i]) / dt)) - mAcc[i]) * k;
    if (v > 0.3) mYaw[i] += (Math.max(-1.2, Math.min(1.2, dh / dt)) - mYaw[i]) * k; // standing: the wheels stay as they were
    mRoll[i] = (mRoll[i] + (v * dt) / BODIES[mBody[i]].wheels[0].r) % (2 * Math.PI);
    mH[i] = h; mV[i] = v;
  }
  /** Indicators: before and through a turn, pulling into and out of a stop, and the hazards. */
  function signalsOf(i) {
    if (sim.brake[i] === 2) return LIGHT.left | LIGHT.right;
    if (sim.reason[i] === REASON.dwell) return LIGHT.right;
    const o = i * sim.P, L = netLanes[sim.lane[i]]; let turn = L.turn;
    if (!turn && sim.plen[i] > 1 && L.length - sim.s[i] < 32) turn = netLanes[sim.path[o + 1]].turn;
    return turn === 'l' || turn === 'u' ? LIGHT.left : turn === 'r' ? LIGHT.right : 0;
  }
  // the nearest few in view get the close model: distances kept sorted, no allocation
  const nearest = new Float64Array(DRAW.closeMost + 1);
  function rank(d2) { let k = nearest.length - 1; if (d2 >= nearest[k]) return; while (k > 0 && nearest[k - 1] > d2) { nearest[k] = nearest[k - 1]; k--; } nearest[k] = d2; }
  const fade = (d, far, share) => (d >= far ? 0 : d <= far * share ? 1 : (far - d) / (far * (1 - share)));
  const visT = new Uint8Array(CAP), visP = new Uint8Array(PARK_CAP);
  let np = 0;
  function pool(x, y, z, h, brake, hl, hw, head, tail, L) {
    if (np >= 640) return;
    const o = np * 4, pa = pools.iA.array, pb = pools.iB.array;
    pa[o] = x; pa[o + 1] = z; pa[o + 2] = h; pa[o + 3] = brake;
    pb[o] = hl; pb[o + 1] = hw; pb[o + 2] = 0; pb[o + 3] = head;
    pools.iY.array[np] = y; pools.iC.array[np * 2] = 0.75; pools.iC.array[np * 2 + 1] = tail;
    if (head + tail > 0) { const a = pools.iHead.array, b = pools.iTail.array, k = np * 3; for (let j = 0; j < 3; j++) { a[k + j] = L[0][j]; b[k + j] = L[1][j]; } }
    np++;
  }
  function draw(dt) {
    const cam = ctx.camera.position, D2 = DRAW.vehicleDistance ** 2, PD2 = DRAW.poolDistance ** 2, PK2 = P.drawDistance ** 2;
    const night = ctx.clock.night, n = sim.count;
    fleet.uniforms.uNight.value = night;
    fleet.uniforms.uBlink.value = (ctx.clock.seconds % 0.8) < 0.42 ? 1 : 0;
    pools.material.uniforms.uNight.value = night;
    const nd = (ctx.culling?.tunables?.bands?.['building-detail']?.far ?? 220) * DRAW.nearShare;
    let cd = Math.max(DRAW.closeRange[0], Math.min(DRAW.closeRange[1], nd * DRAW.closeShare));
    nearest.fill(1e9); np = 0;
    // who is in view, and how near
    for (let q = 0; q < n; q++) {
      const i = sim.act[q], a = place(i), x = a.x, z = a.z, dx = x - cam.x, dz = z - cam.z, d2 = dx * dx + dz * dz;
      carriage(i, dt);
      visT[i] = d2 <= D2 && visible(x, z, sim.len[i] / 2 + 1) && !underDeck(i) ? 1 : 0;
      if (visT[i]) rank(d2);
    }
    for (let k = 0; k < park.n; k++) {
      const dx = park.x[k] - cam.x, dz = park.z[k] - cam.z, d2 = dx * dx + dz * dz;
      visP[k] = d2 <= PK2 && visible(park.x[k], park.z[k], 3) ? 1 : 0;
      if (visP[k]) rank(d2);
    }
    cd = Math.min(cd, Math.sqrt(nearest[DRAW.closeMost]));
    fleet.begin();
    for (let q = 0; q < n; q++) {
      const i = sim.act[q]; if (!visT[i]) continue;
      const a = place(i), x = a.x, z = a.z, h = a.h, t = sim.type[i], id = mSerial[i], big = t >= BUS;
      // how far: to the nearest point of a long vehicle, not to its middle
      const reach = big ? sim.len[i] / 2 - 2.4 : 0, dx = x - cam.x, dz = z - cam.z, d = Math.max(0, Math.sqrt(dx * dx + dz * dz) - reach);
      const c = fade(d, cd, DRAW.fadeClose), m = c >= 1 ? 0 : fade(d, nd, DRAW.fadeNear) , B = BODIES[mBody[i]];
      const taxi = !big && t === 0 && (mBits[i] & VAR.rack) !== 0;
      V.paint = B.paints ? B.paints[id % B.paints.length] : taxi ? TAXI : paint[sim.color[i]]; V.band = paint[sim.band[i]];
      V.metal = !big && t !== 5 && V.paint !== TAXI && sim.color[i] !== 0 && chance(id, 12) < 0.75 ? 1 : 0;
      V.seed = mSeed[i]; V.rim = mRim[i]; V.roll = mRoll[i]; V.bits = mBits[i] | (t > 3 && t < BUS && sim.brake[i] === 2 ? VAR.rails : 0);
      const br = sim.brake[i];
      V.lights = LIGHT.on | LIGHT.drl | (br === 1 || (br === 2 && chance(id, 13) < 0.5) ? LIGHT.brake : 0) | signalsOf(i) | (br === 2 && night > 0.3 && t < BUS ? LIGHT.cabin : 0);
      if (night > 0.02) { lampsAt(x, z); lampTo(lampOut, 0); } else V.lamp = 0;
      const v = sim.speed[i];
      V.dip = -mAcc[i] * (big ? 0.003 : 0.006); V.lean = -mYaw[i] * v * (big ? 0.004 : 0.0065) * (B.hei > 2 ? 1.3 : 1);
      V.steer = v > 0.3 || mYaw[i] !== 0 ? Math.max(-0.6, Math.min(0.6, Math.atan2(mYaw[i] * B.len * 0.58, Math.max(1.5, v)))) : 0;
      if (t === ARTIC) {
        let r = standOn(x, z, h, ARTIC_FRONT * 0.32); const y0 = r.y;
        V.x = x; V.y = r.y; V.z = z; V.h = h; V.slope = r.py; V.body = BODY.articF; fleet.put(c, m);
        r = standOn(sim.x2[i], sim.z2[i], sim.h2[i], 2.5);
        const ex = sim.x2[i] - cam.x, ez = sim.z2[i] - cam.z, e = Math.max(0, Math.sqrt(ex * ex + ez * ez) - 1.5), c2 = fade(e, cd, DRAW.fadeClose);
        V.x = sim.x2[i]; V.y = r.y; V.z = sim.z2[i]; V.h = sim.h2[i]; V.slope = r.py; V.body = BODY.articR; V.lean = 0; V.dip = 0; fleet.put(c2, c2 >= 1 ? 0 : fade(e, nd, DRAW.fadeNear));
        if (d * d < PD2) { pool(x, y0, z, h, br > 0 ? 1 : 0, ARTIC_FRONT / 2, B.wid / 2, night > 0.02 ? 1.15 : 0, 0, BODIES[BODY.articF].lamps); pool(V.x, r.y, V.z, V.h, br > 0 ? 1 : 0, B.len / 2, B.wid / 2, 0, night > 0.02 ? 1.15 : 0, B.lamps); }
      } else {
        const r = standOn(x, z, h, sim.len[i] * 0.3), y = r.y;
        V.x = x; V.y = y; V.z = z; V.h = h; V.slope = r.py; V.body = mBody[i]; fleet.put(c, m);
        if (d * d < PD2) pool(x, y, z, h, br > 0 ? 1 : 0, B.len / 2, B.wid / 2, night > 0.02 ? (big ? 1.15 : 1) : 0, night > 0.02 ? 1 : 0, B.lamps);
      }
    }
    V.dip = V.lean = V.roll = 0; V.band = WHITE; V.lights = 0;
    for (let k = 0; k < park.n; k++) {
      if (!visP[k]) continue;
      const x = park.x[k], z = park.z[k], dx = x - cam.x, dz = z - cam.z, d = Math.sqrt(dx * dx + dz * dz), c = fade(d, cd, DRAW.fadeClose), id = k + 4096, B = BODIES[park.body[k]];
      V.paint = B.paints ? B.paints[k % B.paints.length] : paint[park.color[k]]; V.metal = park.type[k] !== 4 && park.color[k] !== 0 && chance(id, 12) < 0.75 ? 1 : 0;
      V.seed = chance(id, 10); V.rim = B.rims[Math.floor(chance(id, 9) * B.rims.length)]; V.roll = chance(id, 11) * 6; V.steer = park.steer[k]; V.bits = parkBits[k]; lampTo(parkLamp, k * 4);
      V.x = x; V.y = park.y[k]; V.z = z; V.h = park.h[k]; V.slope = park.py[k]; V.body = park.body[k];
      fleet.put(c, c >= 1 ? 0 : fade(d, nd, DRAW.fadeNear));
      if (d * d < PD2) pool(x, park.y[k], z, park.h[k], 0, B.len / 2, B.wid / 2, 0, 0, null);
    }
    fleet.end();
    drawCalls = fleet.stats.calls; tris = fleet.stats.triangles;
    pools.geometry.instanceCount = np; pools.mesh.visible = np > 0;
    pools.iA.needsUpdate = pools.iB.needsUpdate = pools.iY.needsUpdate = pools.iC.needsUpdate = pools.iHead.needsUpdate = pools.iTail.needsUpdate = true;
    if (np) { drawCalls++; tris += np * 14; }
  }

  function obstacles() {
    const ob = ctx.obstacles;
    if (!ob) return;
    const R2 = DRAW.obstacleRadius ** 2, fx = ctx.focus.x, fz = ctx.focus.z;
    const n = sim.count;
    let nv = 0;
    for (let q = 0; q < n; q++) {
      const i = sim.act[q], a = place(i), x = a.x, z = a.z, h = a.h, v = sim.speed[i];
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
      const T = BODIES[park.body[k]];
      ob.addBox(park.x[k], park.z[k], park.h[k], T.len / 2, T.wid / 2, 0, 0, KIND.car);
    }
  }

  function update(dt) {
    const t0 = performance.now();
    if (!snapped) {
      // signal poles and street lamps share a pole where they stand together
      const lamps = globalThis.window?.__sim?.systems?.cityLights?.lamps;
      if (lamps && !lampList) readLamps(lamps);
      if (lamps) { hardware.snapPoles(lamps); snapped = true; } else if (frames > 5) snapped = true;
    }
    readTrains();
    const secs = ctx.clock.seconds; let moved = 0;
    const jumped = Math.hypot(ctx.focus.x - lastFX, ctx.focus.z - lastFZ) > DRAW.teleport;
    if (!started || jumped || secs - lastSeconds < -0.5 || secs - lastSeconds > 20) reset();
    else {
      // follow the simulation clock: frozen by ?t= means the streets hold still
      const sdt = Math.min(0.1, Math.max(0, secs - lastSeconds));
      lastSeconds = secs; moved = sdt;
      if (sdt > 0 || !frozen) sim.step(sdt, secs, ctx.focus.x, ctx.focus.z, ctx.clock.hours, env);
    }
    lastFX = ctx.focus.x; lastFZ = ctx.focus.z;
    obstacles();
    draw(moved);
    hardware.update(ctx);
    frames++;
    const el = performance.now() - t0;
    ms = frames < 10 ? el : ms * 0.97 + el * 0.03;
  }

  return {
    update, reset, sim, vehicles, group, hardware,
    get parked() { return park.n; },
    stats: () => `traffic ${sim.count} vehicles, ${park.n} parked, ${fleet.stats.close} close, ${fleet.stats.middle} middle, ${drawCalls + hardware.drawCalls()} calls, ${((tris + hardware.triangles) / 1000).toFixed(1)}k tris, ${ms.toFixed(2)} ms`,
    info: () => ({ vehicles: sim.count, parked: park.n, near: fleet.stats.middle, close: fleet.stats.close, fleet, drawCalls: drawCalls + hardware.drawCalls(), triangles: tris + hardware.triangles, ms }),
  };
}

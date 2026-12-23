// Where people go, wait and sit, and where bikes are parked: everything static that src/people-sim.js
// and src/people.js need, worked out once from the road network, the collision world and the
// transit layout. Pure (no three.js), so tools/test_people.mjs runs it under node.
//
//   const places = buildPlaces({ net, collision, layout })
//
// places = {
//   hotspots: [ { kind: 'plaza'|'platform'|'busy'|'bus'|'dorm', x, z, r, day, night,
//                 nodes: Int32Array (walk nodes that lead there), stop?, side? } ],
//   nodeDay, nodeNight: Float32Array(walk nodes)   how likely a walk starts or ends at each node
//   frontage: Uint8Array(walk nodes)               1: a node beside a building (a door, roughly)
//   spots: { n, x, z, y, h, kind, hot, node }      places to sit, stand and wait (SPOT.*);
//                                                  node: the walk node to arrive from / leave by
//   platforms: [ { stop, side, s0, s1, access, hot, x0, z0, x1, z1 } ]
//   groundY(x, z)                                  height of the walkable surface: platforms, the
//                                                  Marsh Chapel steps, else src/surface.js (road,
//                                                  sidewalk, ramps; 0 without a surface)
//   kerbClear(x, z)                                metres behind the kerb, negative on the road, at
//                                                  most 3: where somebody may stand
//   benches:  [ { x, z, h } ]                      plain benches at the student union plaza
//   racks:    [ { x, z, h } ]                      inverted-U hoops (src/bicycle.js createBikeRacks)
//   docks:    [ { x, z, h } ]                      the dock row outside the dorm towers
//   parked:   [ { x, z, h, color } ]               parked bikes (in racks and docks)
//   plazaPoint(hot, rng, out) -> out { x, z } | null   a free standing point on a plaza
// }
//
// HEADING: as everywhere (src/roadnet.js), forward = (-sin h, -cos h).

/** Seat height of the 'sit' pose (src/character.js SIT_SEAT_HEIGHT; not imported: no three.js here). */
/** sqrt(a² + b²): Math.hypot takes a rest argument and allocates on every call. */
const hyp = (a, b) => Math.sqrt(a * a + b * b);
import { atOnce, baked } from './baked.js';

export const SEAT_HEIGHT = 0.45;
export const SPOT = { sit: 0, stand: 1, platform: 2, bus: 3, grass: 4, step: 5 };
/** Seat above the feet in the 'sitStep' pose: two risers (src/character.js SIT_STEP_DROP). */
const STEP_SEAT_DROP = 0.26;
/** Sitting on the grass: the sit pose lowered so the seat is the ground (legs folded under). */
export const GRASS_SIT_Y = -0.36;

// Marsh Chapel's front steps and planters, read from the building glb (horizontal faces between
// 0.1 and 0.8 m near the chapel's south front). Steps: three 0.13 m risers, 0.6 m treads, along
// the line from STEP_A to STEP_B; a narrower stair of three more between u 4.2 and 11.8 m.
const STEP_A = [75.95, -55.36], STEP_B = [91.75, -52.87];
const STEP_LEN = hyp(STEP_B[0] - STEP_A[0], STEP_B[1] - STEP_A[1]);
const STEP_U = [(STEP_B[0] - STEP_A[0]) / STEP_LEN, (STEP_B[1] - STEP_A[1]) / STEP_LEN];
const STEP_N = [-STEP_U[1], STEP_U[0]];          // outward (south, toward the plaza)
const STEP_NARROW = [4.2, 11.8];
// planter rims 0.52 m high: the plaza-facing (south) edge of each, west then east
const PLANTER_EDGES = [[[69.59, -53.89], [74.63, -53.09]], [[92.31, -50.30], [97.35, -49.51]]];
const PLANTER_RIM = 0.52;

// Marsh Plaza's open floor (chapel front at z -56, bollards at about z -25), and the seal set in
// its paving at the centre on the chapel axis (b5 (e)1: walkers skirt it, nobody stands on it;
// diameter 1.8-2.4 m, the modest 1.8 m taken). Exported for whoever paints the disc.
export const MARSH_SEAL = { x: 81.6, z: -41.3, r: 0.9 };
const MARSH_PLAZA = { x: 82, z: -40, r: 17 };
/** Discs walkers step around and never stand on. */
const AVOID = [MARSH_SEAL];
// the student union's outdoor rooms, measured from the collision footprint (b5 (e)2)
const UNION_ROOMS = [
  { name: 'union', x: -81, z: -74, r: 10, day: 5 },          // GSU Plaza, front, on Comm Ave
  { name: 'patio', x: -74.5, z: -104, r: 8.5, day: 2 },      // Fox Fountain Patio, rear, on BU Beach
];
// BU Beach: the lawn between the buildings' rear and Storrow Drive (b5 (e)4); sampled for open
// grass inside this box. Busy on fine afternoons, sparse otherwise, empty at night.
const BEACH_BOX = { x0: -62, x1: 250, z0: -162, z1: -100 };

// the second dock row, 725 Comm Ave (the BU Central block, north side)
const DOCK_725 = { x: 128, z: -17 };

// dorms: never quite empty, busiest late at night (lng/lat of the street front)
const DORMS = [
  { name: 'towers', x: 255, z: 47, r: 45 },      // the dorm towers on Comm Ave (frontage)
  { name: 'west', x: -1137, z: -217, r: 60 },    // the west-end towers
];

const hashU = (a, b = 0) => { let x = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35); x ^= x >>> 15; x = Math.imul(x, 0x27d4eb2d); return ((x ^ (x >>> 13)) >>> 0) / 4294967296; };

export const buildPlaces = (world) => atOnce(placesSteps(world));
/** The same, for inSteps() (src/baked.js). */
export function* placesSteps({ net, collision, layout, ground = null, surface = null }) {
  const W = net.walk, nN = W.nodes.length, nX = W.nodeX, nZ = W.nodeZ;
  const B = net.bounds;
  const deg = (n) => W.adjStart[n + 1] - W.adjStart[n];

  // ---- coarse grid: near Commonwealth Ave ------------------------------------------------------
  const G = 5, gw = Math.ceil((B.maxX - B.minX) / G) + 1, gh = Math.ceil((B.maxZ - B.minZ) / G) + 1;
  const nearMain = new Uint8Array(gw * gh);
  const gi = (x, z) => Math.max(0, Math.min(gw - 1, Math.floor((x - B.minX) / G))) + gw * Math.max(0, Math.min(gh - 1, Math.floor((z - B.minZ) / G)));
  for (const l of net.lanes) {
    if (!l.main || l.kind !== 'lane') continue;
    const o = { x: 0, z: 0, heading: 0 };
    for (let s = 0; s <= l.length; s += 4) {
      net.sampleLane(l, s, o);
      for (let dz = -22; dz <= 22; dz += G) for (let dx = -22; dx <= 22; dx += G) if (dx * dx + dz * dz <= 22 * 22) nearMain[gi(o.x + dx, o.z + dz)] = 1;
    }
  }
  const isNearMain = (x, z) => nearMain[gi(x, z)] === 1;

  // ---- walk edges near a point (for keeping furniture off the walking lines) ------------------
  function edgeDist(x, z, list) {
    let best = Infinity;
    for (const e of list) {
      const ax = nX[e.a], az = nZ[e.a], ex = nX[e.b] - ax, ez = nZ[e.b] - az, L2 = ex * ex + ez * ez;
      let t = L2 > 0 ? ((x - ax) * ex + (z - az) * ez) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = hyp(ax + ex * t - x, az + ez * t - z);
      if (d < best) best = d;
    }
    return best;
  }
  const edgesNear = (x, z, r) => W.edges.filter((e) => {
    const ax = nX[e.a], az = nZ[e.a], bx = nX[e.b], bz = nZ[e.b];
    return Math.min(ax, bx) < x + r && Math.max(ax, bx) > x - r && Math.min(az, bz) < z + r && Math.max(az, bz) > z - r;
  });
  // distance from the edge of the nearest car lane: lane segments bucketed in 8 m cells (each
  // segment in every cell its box plus ROAD_CAP touches), exact distance on query
  const ROAD_CAP = 3, RC = 8, rcw = Math.ceil((B.maxX - B.minX) / RC) + 1, rch = Math.ceil((B.maxZ - B.minZ) / RC) + 1;
  const { segF, segW, rcStart, rcItems } = baked('people-lanes', () => { // at build time: src/baked.js
  const segA = [], segHW = [];
  const buckets = new Map();
  for (const l of net.lanes) {
    // lanes and the connectors across junctions (a junction's middle has only connectors), at
    // street level (not the motorway in its cutting, not bridges)
    if (l.layer !== 0 || l.cls === 'motorway' || l.cls === 'motorway_link') continue;
    const p = l.pts, hw = l.width / 2, reach = hw + ROAD_CAP;
    for (let k = 0; k + 3 < p.length; k += 2) {
      const id = segHW.length;
      segA.push(p[k], p[k + 1], p[k + 2], p[k + 3]); segHW.push(hw);
      // split long segments into pieces for bucketing only
      const L = hyp(p[k + 2] - p[k], p[k + 3] - p[k + 1]), n = Math.max(1, Math.ceil(L / RC));
      const seen = new Set();
      for (let m = 0; m <= n; m++) {
        const x = p[k] + (p[k + 2] - p[k]) * (m / n), z = p[k + 1] + (p[k + 3] - p[k + 1]) * (m / n);
        for (let dz = -reach; dz <= reach + RC; dz += RC) for (let dx = -reach; dx <= reach + RC; dx += RC) {
          const i = Math.floor((Math.min(x + dx, x + reach) - B.minX) / RC), j = Math.floor((Math.min(z + dz, z + reach) - B.minZ) / RC);
          if (i < 0 || j < 0 || i >= rcw || j >= rch) continue;
          const c = j * rcw + i;
          if (seen.has(c)) continue; seen.add(c);
          if (!buckets.has(c)) buckets.set(c, []); buckets.get(c).push(id);
        }
      }
    }
  }
  const rcStart = new Int32Array(rcw * rch + 1);
  for (const [c, a] of buckets) rcStart[c + 1] = a.length;
  for (let i = 0; i < rcw * rch; i++) rcStart[i + 1] += rcStart[i];
  const rcItems = new Int32Array(rcStart[rcw * rch]);
  for (const [c, a] of buckets) rcItems.set(a, rcStart[c]);
  return { segF: Float32Array.from(segA), segW: Float32Array.from(segHW), rcStart, rcItems };
  });
  // a vehicle on the motorway in its cutting (nothing to people on the street above) against
  // one on a street lane, bridge decks included (Commonwealth Ave crosses the motorway on one):
  // filled lazily on a 2 m grid from the nearest lane
  const MG = 2, mgw = Math.ceil((B.maxX - B.minX) / MG) + 1, mgh = Math.ceil((B.maxZ - B.minZ) / MG) + 1;
  const mway = new Uint8Array(mgw * mgh), mo = { lane: -1, s: 0, dist: 0 }; // 0 unknown, 1 street, 2 motorway
  function onMotorway(x, z) {
    const i = Math.floor((x - B.minX) / MG), j = Math.floor((z - B.minZ) / MG);
    if (i < 0 || j < 0 || i >= mgw || j >= mgh) return false;
    const c = j * mgw + i;
    if (!mway[c]) {
      const r = net.nearestLane(B.minX + (i + 0.5) * MG, B.minZ + (j + 0.5) * MG, mo);
      const l = r ? net.lanes[r.lane] : null;
      mway[c] = l && (l.cls === 'motorway' || l.cls === 'motorway_link') ? 2 : 1;
    }
    return mway[c] === 2;
  }
  /** Metres from (x, z) to the edge of the nearest car lane (negative: on it), at most ROAD_CAP. */
  function roadClear(x, z) {
    const i = Math.floor((x - B.minX) / RC), j = Math.floor((z - B.minZ) / RC);
    if (i < 0 || j < 0 || i >= rcw || j >= rch) return ROAD_CAP;
    const c = j * rcw + i;
    let best = ROAD_CAP;
    for (let k = rcStart[c]; k < rcStart[c + 1]; k++) {
      const id = rcItems[k], o = id * 4;
      const ax = segF[o], az = segF[o + 1], ex = segF[o + 2] - ax, ez = segF[o + 3] - az, L2 = ex * ex + ez * ez;
      let t = L2 > 0 ? ((x - ax) * ex + (z - az) * ez) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = hyp(ax + ex * t - x, az + ez * t - z) - segW[id];
      if (d < best) best = d;
    }
    return best;
  }
  /** Metres behind the kerb and off the car lanes (driveways have lanes but no kerb), at most ROAD_CAP. */
  const kerbClear = surface ? (x, z) => Math.min(roadClear(x, z), surface.kerbDist(x, z)) : roadClear;
  const nl = { lane: -1, s: 0, dist: 0 }, nb = { bikeway: -1, s: 0, dist: 0 };
  const laneClear = kerbClear;
  const bikeClear = (x, z) => { const r = net.nearestBikeway(x, z, nb); return r && net.bikeways[r.bikeway].kind !== 'connector' ? r.dist : 60; };
  // near the rail reservation (within 9 m of the line's centre), on a 2 m grid
  const RG = 2, rw = Math.ceil((B.maxX - B.minX) / RG) + 1, rh = Math.ceil((B.maxZ - B.minZ) / RG) + 1;
  const railNear = new Uint8Array(rw * rh), railS = new Float32Array(rw * rh);
  const ri = (x, z) => Math.max(0, Math.min(rw - 1, Math.floor((x - B.minX) / RG))) + rw * Math.max(0, Math.min(rh - 1, Math.floor((z - B.minZ) / RG)));
  if (layout) {
    const C = layout.centre;
    for (let i = 0; i < C.N; i++) for (let dz = -10; dz <= 10; dz += 1) for (let dx = -10; dx <= 10; dx += 1) if (dx * dx + dz * dz <= 81) { const c = ri(C.X[i] + dx, C.Z[i] + dz); railNear[c] = 1; railS[c] = i * layout.step; }
  }
  const railClear = (x, z) => (railNear[ri(x, z)] ? 0 : 1e9);
  /** layout.project limited to chainages s0..s1 (the full one scans the whole line). */
  function projectWin(x, z, s0, s1, out) {
    const C = layout.centre, st = layout.step;
    let best = Infinity, bs = 0;
    for (let i = Math.max(0, Math.floor(s0 / st)); i < Math.min(C.N - 1, Math.ceil(s1 / st)); i++) {
      const ax = C.X[i], az = C.Z[i], ex = C.X[i + 1] - ax, ez = C.Z[i + 1] - az, L2 = ex * ex + ez * ez;
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L2));
      const d = hyp(ax + ex * t - x, az + ez * t - z);
      if (d < best) { best = d; bs = (i + t) * st; }
    }
    out.s = bs; out.d = best;
    return out;
  }
  const mainHeading = (x, z) => { const r = net.nearestLane(x, z, nl, (l) => l.main && l.kind === 'lane'); if (!r) return 0; const o = { x: 0, z: 0, heading: 0 }; net.sampleLane(r.lane, r.s, o); return o.heading; };

  yield; // a frame may pass here (src/baked.js inSteps)
  // ---- hotspots --------------------------------------------------------------------------------
  const { hotspots, riverNode } = baked('people-hotspots', () => {
  const hotspots = [];
  const nodesWithin = (x, z, r) => { const a = []; for (let n = 0; n < nN; n++) if (deg(n) && (nX[n] - x) ** 2 + (nZ[n] - z) ** 2 <= r * r) a.push(n); return Int32Array.from(a); };
  const spawn = collision.spawn;
  // The plazas as the model has them. The surveyed centres in roadnet.places fall on the chapel
  // and on the union's east wing, so the open floors are measured here instead (b5 chunk 3):
  //   Marsh Plaza: between the chapel front and the bollard row, centred on the chapel axis;
  //   the student union's three outdoor rooms: the GSU Plaza in front (Comm Ave), the Fox Fountain
  //   Patio at the rear (facing BU Beach); the interior courtyard is not placed (no position).
  void spawn;
  for (const p of MARSH_PLAZA ? [MARSH_PLAZA] : []) hotspots.push({ kind: 'plaza', name: 'marsh', x: p.x, z: p.z, r: p.r, day: 5, night: 0.4, nodes: nodesWithin(p.x, p.z, p.r + 8) });
  for (const p of UNION_ROOMS) hotspots.push({ kind: 'plaza', name: p.name, x: p.x, z: p.z, r: p.r, day: p.day, night: 0.2, nodes: nodesWithin(p.x, p.z, p.r + 10) });
  for (const p of net.places) {
    if (p.kind === 'busy-crossing') {
      // the kerb ends of the busy crosswalks: people head for the far side
      const pairs = [];
      for (const c of net.crossings) if (c.walk && c.busy && hyp((c.a[0] + c.b[0]) / 2 - p.x, (c.a[1] + c.b[1]) / 2 - p.z) < p.r + 10) pairs.push(c.walkA, c.walkB);
      hotspots.push({ kind: 'busy', name: 'busy', x: p.x, z: p.z, r: p.r, day: 18, night: 1.2, nodes: nodesWithin(p.x, p.z, p.r), pairs: Int32Array.from(pairs) });
    }
    if (p.kind === 'bus-stop') {
      // one stop may serve several lines (the route bus and the shuttle stop at the same kerb)
      const same = hotspots.find((h) => h.kind === 'bus' && hyp(h.x - p.x, h.z - p.z) < 3);
      if (same) { same.lines.push(p.line ?? 'main'); same.day += 0.6; continue; }
      const n = net.nearestWalkNode(p.x, p.z, 25);
      hotspots.push({ kind: 'bus', name: `bus-${p.line ?? 'main'}`, lines: [p.line ?? 'main'], far: !!p.far, x: p.x, z: p.z, r: p.r, heading: p.heading, day: p.line === 'shuttle' ? 1.6 : 1.2, night: 0.15, nodes: Int32Array.of(n).filter((v) => v >= 0) });
    }
  }
  // lawns: the river lawn (roadnet.places 'lawn', a long strip along `heading`) and BU Beach;
  // points of open grass, off paths, roads and bike paths
  // grass from public/data/ground.json areas.grass (when given): lawns are only where grass is drawn
  const grass = (ground?.areas?.grass ?? []).map((poly) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    const r0 = poly[0];
    for (let k = 0; k < r0.length; k += 2) { x0 = Math.min(x0, r0[k]); x1 = Math.max(x1, r0[k]); z0 = Math.min(z0, r0[k + 1]); z1 = Math.max(z1, r0[k + 1]); }
    return { poly, x0, x1, z0, z1 };
  });
  const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const zi = r[i + 1], zj = r[j + 1]; if ((zi > z) !== (zj > z) && x < (r[j] - r[i]) * (z - zi) / (zj - zi) + r[i]) c = !c; } return c; };
  const onGrass = (x, z) => {
    if (!grass.length) return true;
    for (const g of grass) {
      if (x < g.x0 || x > g.x1 || z < g.z0 || z > g.z1) continue;
      let c = false;
      for (const r of g.poly) if (inRing(r, x, z)) c = !c; // holes flip it back
      if (c) return true;
    }
    return false;
  };
  const lawnPts = (inside) => {
    const pts = [];
    for (let z = Math.floor(inside.z0); z <= inside.z1; z += 3) for (let x = Math.floor(inside.x0); x <= inside.x1; x += 3) {
      const jx = x + (hashU(x * 31 + 7, z) - 0.5) * 2.4, jz = z + (hashU(z * 17 + 3, x) - 0.5) * 2.4;
      if (!inside.test(jx, jz) || !onGrass(jx, jz)) continue;
      if (!collision.isFree(jx, jz, 1.2) || roadClear(jx, jz) < 3 || bikeClear(jx, jz) < 2.5 || railClear(jx, jz) < 8) continue;
      pts.push(jx, jz);
    }
    return pts;
  };
  const lawnEdgeOk = (pts) => {
    const out = [];
    const list = edgesNear((Math.min(...pts.filter((_, k) => !(k & 1))) + Math.max(...pts.filter((_, k) => !(k & 1)))) / 2, (Math.min(...pts.filter((_, k) => k & 1)) + Math.max(...pts.filter((_, k) => k & 1))) / 2, 400);
    for (let k = 0; k < pts.length; k += 2) if (edgeDist(pts[k], pts[k + 1], list) > 1.8) out.push(pts[k], pts[k + 1]);
    return Float32Array.from(out);
  };
  for (const p of net.places) {
    if (p.kind !== 'lawn') continue;
    const fx = -Math.sin(p.heading), fz = -Math.cos(p.heading), L = p.length ?? 2 * p.r;
    const test = (x, z) => { const u = (x - p.x) * fx + (z - p.z) * fz, v = (x - p.x) * -fz + (z - p.z) * fx; return Math.abs(u) <= L / 2 && Math.abs(v) <= p.r; };
    const ext = hyp(L / 2, p.r);
    const raw = lawnPts({ x0: p.x - ext, x1: p.x + ext, z0: p.z - ext, z1: p.z + ext, test });
    if (raw.length < 6) continue;
    const pts = lawnEdgeOk(raw);
    if (pts.length < 6) continue;
    hotspots.push({ kind: 'lawn', name: 'river-lawn', x: p.x, z: p.z, r: Math.max(p.r, L / 2), day: 1.6, night: 0.05, pts, nodes: new Int32Array(0) });
  }
  {
    const raw = lawnPts({ ...BEACH_BOX, test: () => true });
    const pts = raw.length >= 6 ? lawnEdgeOk(raw) : new Float32Array(0);
    if (pts.length >= 6) {
      let cx = 0, cz = 0; for (let k = 0; k < pts.length; k += 2) { cx += pts[k]; cz += pts[k + 1]; }
      cx /= pts.length / 2; cz /= pts.length / 2;
      hotspots.push({ kind: 'lawn', name: 'beach', x: cx, z: cz, r: (BEACH_BOX.x1 - BEACH_BOX.x0) / 2, day: 2.4, night: 0.05, pts, nodes: new Int32Array(0) });
    }
  }
  // a lawn is reached from the walk nodes nearest its points (straight across the grass)
  // nodes along the river lawn (the Esplanade path): busier than an ordinary path, some run
  const riverNode = new Uint8Array(nN);
  for (const h of hotspots) {
    if (h.kind !== 'lawn') continue;
    const set = new Set();
    for (let k = 0; k < h.pts.length; k += 2) { const n = net.nearestWalkNode(h.pts[k], h.pts[k + 1], 30); if (n >= 0 && roadClear(nX[n], nZ[n]) >= 0.6) set.add(n); }
    h.nodes = Int32Array.from(set);
    if (h.name === 'river-lawn') {
      for (let n = 0; n < nN; n++) {
        if (!deg(n)) continue;
        for (let k = 0; k < h.pts.length; k += 6) if (Math.abs(nX[n] - h.pts[k]) < 25 && Math.abs(nZ[n] - h.pts[k + 1]) < 25) { riverNode[n] = 1; break; }
      }
    }
  }
  for (const d of DORMS) hotspots.push({ kind: 'dorm', name: d.name, x: d.x, z: d.z, r: d.r, day: 0.8, night: 3, nodes: nodesWithin(d.x, d.z, d.r) });
  return { hotspots, riverNode };
  });

  const onCrossing = new Uint8Array(nN), railEnd = new Uint8Array(nN);
  for (const e of W.edges) if (e.kind === 'crossing') { onCrossing[e.a] = 1; onCrossing[e.b] = 1; if (net.crossings[e.crossing]?.rail) { railEnd[e.a] = 1; railEnd[e.b] = 1; } }

  yield; // a frame may pass here (src/baked.js inSteps)
  // ---- platforms ---------------------------------------------------------------------------------
  const platforms = [];
  const D = layout?.D;
  const q = {};
  // each stop is built to its own design (src/transit-data.js STOP_DESIGN): st.height, st.width,
  // st.ramp (0: a kerb step), st.shelters, st.miniHigh
  const backOf = (st) => D.platformEdge + st.width;
  // which ends people use to reach a platform (CHANGE-PLAN (a)10 / (e)8): 'east' = s0, 'west' = s1
  const ACCESS_END = { blandford: 'west', 'bu-central': 'east' };
  if (layout) {
    layout.stops.forEach((st, si) => {
      for (const side of [1, -1]) {
        // the walk node nearest an allowed end of the platform, on its side of the line
        let best = -1, bd = 1e9, bEnd = 0;
        const ends = ACCESS_END[st.id] === 'west' ? [[st.s1, 1]] : ACCESS_END[st.id] === 'east' ? [[st.s0, -1]] : [[st.s0, -1], [st.s1, 1]];
        for (const [sEnd, dir] of ends) {
          layout.at(sEnd, q);
          const d = q.h + D.platformEdge + st.width / 2;
          const px = q.x + (q.ox / q.h) * side * d, pz = q.z + (q.oz / q.h) * side * d;
          for (let n = 0; n < nN; n++) {
            if (!deg(n) || (onCrossing[n] && !railEnd[n])) continue;
            // the end of a rail crossing at the platform ramp will do, a node off it is better
            const dd = hyp(nX[n] - px, nZ[n] - pz) + (railEnd[n] ? 4 : 0);
            if (dd < bd && dd < 40) {
              // must be on this side of the centre line, not across the tracks
              const lat = ((nX[n] - q.x) * q.ox + (nZ[n] - q.z) * q.oz) / q.h * side;
              if (lat > q.h + 0.5) { bd = dd; best = n; bEnd = dir; }
            }
          }
        }
        layout.at((st.s0 + st.s1) / 2, q);
        const hot = hotspots.length;
        const mid = q.h + D.platformEdge + st.width / 2;
        const hx = q.x + (q.ox / q.h) * side * mid, hz = q.z + (q.oz / q.h) * side * mid;
        hotspots.push({ kind: 'platform', name: `${st.id}${side > 0 ? '+' : '-'}`, x: hx, z: hz, r: (st.s1 - st.s0) / 2, day: 2.5, night: 0.3, nodes: best >= 0 ? Int32Array.of(best) : new Int32Array(0), stop: si, side });
        // the access node must be reachable on foot from the platform end without stepping into
        // the road: if not, nobody walks on or off there (people come and go with the trains,
        // refilled out of sight). Every stop has one today; Amory and Babcock are reached along
        // the mapped paths that run the length of their platforms between the crossings.
        if (best >= 0) {
          layout.at(bEnd < 0 ? st.s0 + 0.5 : st.s1 - 0.5, q);
          const d = q.h + D.platformEdge + st.width / 2;
          const ax = q.x + (q.ox / q.h) * side * d, az = q.z + (q.oz / q.h) * side * d;
          const L = hyp(nX[best] - ax, nZ[best] - az);
          for (let t = 0; t <= L; t += 0.75) if (roadClear(ax + (nX[best] - ax) * t / L, az + (nZ[best] - az) * t / L) < -0.3) { best = -1; break; }
        }
        hotspots[hot].nodes = best >= 0 ? Int32Array.of(best) : new Int32Array(0);
        platforms.push({ stop: si, id: st.id, side, s0: st.s0, s1: st.s1, s: st.s, access: best, end: bEnd, hot });
      }
    });
  }

  yield; // a frame may pass here (src/baked.js inSteps)
  // ---- height of the walkable surface -------------------------------------------------------
  // platforms: a small raster per stop (0.5 m), ramps included; chapel steps: analytic
  const rasters = [], pw = { s: 0, d: 0 };
  if (layout) {
    for (const st of layout.stops) {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let s = st.s0; s <= st.s1; s += 2) for (const side of [1, -1]) {
        layout.at(s, q);
        for (const d of [0, backOf(st) + 0.5]) { const x = q.x + (q.ox / q.h) * side * (q.h + d), z = q.z + (q.oz / q.h) * side * (q.h + d); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      }
      const R = 0.5, w = Math.ceil((x1 - x0) / R) + 1, h = Math.ceil((z1 - z0) / R) + 1;
      const y = new Float32Array(w * h).fill(NaN); // NaN: not on the platform
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const x = x0 + i * R, z = z0 + j * R;
        const p = projectWin(x, z, st.s0 - 8, st.s1 + 8, pw);
        if (p.s < st.s0 || p.s > st.s1) continue;
        layout.at(p.s, q);
        const lat = Math.abs(((x - q.x) * q.ox + (z - q.z) * q.oz) / q.h);
        if (lat < q.h + D.platformEdge - 0.05 || lat > q.h + backOf(st) + 0.05) continue;
        y[j * w + i] = layout.platformY(st, p.s);
      }
      rasters.push({ x0, z0, x1, z1, w, h, R, y, s0: st.s0, s1: st.s1, st });
    }
  }
  function stepY(x, z) {
    const dx = x - STEP_A[0], dz = z - STEP_A[1];
    const u = dx * STEP_U[0] + dz * STEP_U[1], n = dx * STEP_N[0] + dz * STEP_N[1];
    if (u < 0 || u > STEP_LEN || n > 0 || n < -2.6) return 0;
    if (n > -0.6) return 0.13;
    if (n > -1.2) return 0.26;
    if (n > -1.8) return 0.39;
    if (u < STEP_NARROW[0] || u > STEP_NARROW[1]) return 0.39;
    if (n > -2.15) return 0.52;
    if (n > -2.5) return 0.65;
    return 0.78;
  }
  // ---- the platforms as polygons: each stop's own extent (s0..s1) and depth (st.width) ----------
  // platformAt(x, z, out) -> platform index (places.platforms) or -1, with out.s, out.lat (metres
  //   from the platform edge into the platform: 0 the edge over the track, st.width the back),
  //   out.inside (within the polygon), out.end (within a metre of either end: where people come
  //   and go), out.lane (where to walk past a shelter: lat of a lane clear of its end screens, or
  //   -1 when not beside one)
  // platformPoint(pk, s, lat, out) -> the world point at chainage s, lat from the edge
  const ppq = {}, ppw = { s: 0, d: 0 };
  const platformIndex = new Int32Array((layout?.stops.length ?? 0) * 2).fill(-1);
  platforms.forEach((pl, k) => { platformIndex[pl.stop * 2 + (pl.side > 0 ? 0 : 1)] = k; });
  function platformAt(x, z, out) {
    out.inside = false; out.end = false; out.lane = -1;
    for (let k = 0; k < rasters.length; k++) {
      const r = rasters[k];
      if (x < r.x0 - 3 || x > r.x1 + 3 || z < r.z0 - 3 || z > r.z1 + 3) continue;
      const st = r.st;
      projectWin(x, z, st.s0 - 8, st.s1 + 8, ppw);
      if (ppw.s < st.s0 - 3 || ppw.s > st.s1 + 3) return -1;
      layout.at(ppw.s, ppq);
      const latC = ((x - ppq.x) * ppq.ox + (z - ppq.z) * ppq.oz) / ppq.h;  // from the centre line
      const side = latC >= 0 ? 1 : -1, a = Math.abs(latC);
      if (a < ppq.h + 0.2) return -1;                                       // between the tracks
      const pk = platformIndex[k * 2 + (side > 0 ? 0 : 1)];
      if (pk < 0) return -1;
      out.s = ppw.s; out.lat = a - ppq.h - D.platformEdge; out.side = side; out.width = st.width;
      out.inside = ppw.s >= st.s0 && ppw.s <= st.s1 && out.lat >= 0 && out.lat <= st.width;
      out.end = ppw.s < st.s0 + 1.2 || ppw.s > st.s1 - 1.2;
      for (const sh of st.shelters) {
        if (sh.side !== side || (sh.kind !== 'redgreen' && sh.kind !== 'bus') || ppw.s < sh.s0 - 1.5 || ppw.s > sh.s1 + 1.5) continue;
        // the end screens reach in from the back to `tip` (src/transit-data.js): walk in front
        const tip = sh.kind === 'bus' ? st.width - 0.3 - 1.3 : st.width - 0.45 - 1.4;
        out.lane = Math.max(0.55, Math.min(tip - 0.5, st.width / 2));
      }
      return pk;
    }
    return -1;
  }
  function platformPoint(pk, s, lat, out) {
    const pl = platforms[pk];
    layout.at(s, ppq);
    const d = (ppq.h + D.platformEdge + lat) * pl.side / ppq.h;
    out.x = ppq.x + ppq.ox * d; out.z = ppq.z + ppq.oz * d;
    return out;
  }

  /** Keep (x, z) off the track side of a platform edge: moves out.x/out.z, true if it moved. */
  const pq = {}, pp = { s: 0, d: 0 };
  function keepOffTracks(x, z, out, minEdge = 0.25) {
    out.x = x; out.z = z;
    for (let k = 0; k < rasters.length; k++) {
      const r = rasters[k];
      if (x < r.x0 - 2 || x > r.x1 + 2 || z < r.z0 - 2 || z > r.z1 + 2) continue;
      projectWin(x, z, r.s0 - 6, r.s1 + 6, pp);
      if (pp.s < r.s0 - 2.4 || pp.s > r.s1 + 2.4) return false;
      layout.at(pp.s, pq);
      const lat = ((x - pq.x) * pq.ox + (z - pq.z) * pq.oz) / pq.h, a = Math.abs(lat);
      const lim = pq.h + D.platformEdge + minEdge;
      // and not off the back of a narrow platform with nothing behind it (Packard's Corner)
      const back = pq.h + D.platformEdge + r.st.width - 0.3;
      if (a > back && a < back + 1.2 && pp.s > r.s0 && pp.s < r.s1) { const k3 = (Math.sign(lat) * back - lat) / pq.h; out.x = x + pq.ox * k3; out.z = z + pq.oz * k3; return true; }
      if (a < pq.h + 0.2 || a >= lim) return false; // between the tracks (a crossing) or on the platform
      const k2 = (Math.sign(lat) * lim - lat) / pq.h;
      out.x = x + pq.ox * k2; out.z = z + pq.oz * k2;
      return true;
    }
    return false;
  }
  function groundY(x, z) {
    for (let k = 0; k < rasters.length; k++) {
      const r = rasters[k];
      if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) continue;
      const i = Math.round((x - r.x0) / r.R), j = Math.round((z - r.z0) / r.R);
      const y = r.y[j * r.w + i];
      if (y === y) return y;
      break;
    }
    if (x > 70 && x < 100 && z > -62 && z < -48) { const y = stepY(x, z); if (y > 0) return y; }
    return surface ? surface.surfaceY(x, z) : 0;
  }

  // walk edges that cross a roadway: the marked crossings, and the unmarked ones in the data
  // (driveways, alley mouths, kerb-less paths) where walkers must look for cars too
  const roadEdge = new Uint8Array(W.edges.length);
  for (const e of W.edges) {
    if (e.kind === 'crossing') { roadEdge[e.id] = 1; continue; }
    if (W.nodes[e.a].layer || W.nodes[e.b].layer) continue;
    const n = Math.max(2, Math.ceil(e.length / 1.5));
    for (let k = 1; k < n; k++) {
      const t = k / n;
      if (roadClear(nX[e.a] + (nX[e.b] - nX[e.a]) * t, nZ[e.a] + (nZ[e.b] - nZ[e.a]) * t) < -0.3) { roadEdge[e.id] = 2; break; }
    }
  }

  // walk edges that run inside the fenced rail reservation away from a platform (a chord of the
  // mapped footway cutting inside the fence): never used
  const banned = new Uint8Array(W.edges.length);
  if (layout) {
    const fq = {}, fp = { s: 0, d: 0 };
    for (const e of W.edges) {
      if (e.kind === 'crossing' || e.length < 10) continue; // short stubs lead onto rail crossings
      const n = Math.max(2, Math.ceil(e.length / 2));
      let inside = 0;
      for (let k = 1; k < n; k++) {
        const t = k / n, x = nX[e.a] + (nX[e.b] - nX[e.a]) * t, z = nZ[e.a] + (nZ[e.b] - nZ[e.a]) * t;
        if (!railNear[ri(x, z)]) continue;
        const p = layout.project(x, z);
        layout.at(p.s, fq);
        const lat = Math.abs(((x - fq.x) * fq.ox + (z - fq.z) * fq.oz) / fq.h);
        if (lat > fq.h + D.fenceOffset - 0.2 || fq.y < -0.5) continue;
        const onPlatform = layout.stops.some((st) => p.s > st.s0 - 0.5 && p.s < st.s1 + 0.5 && lat > fq.h + D.platformEdge + 0.2 && lat < fq.h + backOf(st) + 0.3);
        if (!onPlatform && ++inside >= 2) { banned[e.id] = 1; break; }
      }
      void fp;
    }
  }

  /** Metres to spare before (x, z) is inside the rail reservation fence (or over a platform edge);
   *  99 when far from the line. */
  const rq = {}, rp = { s: 0, d: 0 };
  function railSlack(x, z) {
    const c = ri(x, z);
    if (!layout || !railNear[c]) return 99;
    const p = projectWin(x, z, railS[c] - 14, railS[c] + 14, rp);
    layout.at(p.s, rq);
    if (rq.y < -0.5) return 99;
    const lat = Math.abs(((x - rq.x) * rq.ox + (z - rq.z) * rq.oz) / rq.h);
    for (const st of layout.stops) if (p.s > st.s0 - 0.5 && p.s < st.s1 + 0.5 && lat > rq.h + 0.5) return Math.min(lat - (rq.h + D.platformEdge + 0.35), rq.h + backOf(st) - 0.3 - lat + 1.5);
    return lat < rq.h + 0.3 ? -1 : lat - (rq.h + D.fenceOffset);
  }

  yield; // a frame may pass here (src/baked.js inSteps)
  // ---- node weights and frontage --------------------------------------------------------------
  const nodeDay = new Float32Array(nN), nodeNight = new Float32Array(nN), frontage = new Uint8Array(nN);
  for (let n = 0; n < nN; n++) {
    if (!deg(n)) continue;
    const x = nX[n], z = nZ[n];
    const main = isNearMain(x, z);
    let d = main ? 1.3 : 0.22, ni = main ? 0.25 : 0.06;
    for (const h of hotspots) {
      if (h.kind === 'lawn') continue; // long and thin: weighted by their own nodes below
      const dd = hyp(x - h.x, z - h.z), rr = h.r * 1.6 + 10;
      if (dd < rr) { const k = 1 - dd / rr; d += h.day * k; ni += h.night * k; }
    }
    nodeDay[n] = d; nodeNight[n] = ni;
    if (riverNode[n]) { nodeDay[n] += 0.9; nodeNight[n] += 0.04; } // the river path: walkers and runners
    if (!onCrossing[n]) {
      const c = collision.clearance(x, z, 0, 1.8, 4);
      if (c < 3.2 && c > 0.3) frontage[n] = 1;
    }
  }

  /** The nearest walk node that can be reached in a straight line from (x, z) without stepping
   *  onto a road or through a wall (falls back to the plain nearest node). */
  const kerbNode = new Uint8Array(nN);
  for (const e of W.edges) if (roadEdge[e.id]) { kerbNode[e.a] = 1; kerbNode[e.b] = 1; }
  // walk nodes in 10 m cells
  const NC = 10, ncw = Math.ceil((B.maxX - B.minX) / NC) + 1, nch = Math.ceil((B.maxZ - B.minZ) / NC) + 1;
  const ncStart = new Int32Array(ncw * nch + 1), ncItems = new Int32Array(nN);
  {
    const cellOf = (n) => Math.max(0, Math.min(ncw - 1, Math.floor((nX[n] - B.minX) / NC))) + ncw * Math.max(0, Math.min(nch - 1, Math.floor((nZ[n] - B.minZ) / NC)));
    for (let n = 0; n < nN; n++) ncStart[cellOf(n) + 1]++;
    for (let c = 0; c < ncw * nch; c++) ncStart[c + 1] += ncStart[c];
    const fill = ncStart.slice(0, ncw * nch);
    for (let n = 0; n < nN; n++) ncItems[fill[cellOf(n)]++] = n;
  }
  function nearestClearNode(x, z, maxD = 40, strict = false) {
    let best = -1, bd = maxD;
    const r = Math.ceil(maxD / NC), ci = Math.floor((x - B.minX) / NC), cj = Math.floor((z - B.minZ) / NC);
    for (let j = Math.max(0, cj - r); j <= Math.min(nch - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(ncw - 1, ci + r); i++) {
      const c = j * ncw + i;
      for (let k = ncStart[c]; k < ncStart[c + 1]; k++) {
        const n = ncItems[k];
        // a node off the road and not a kerb end of a crossing: a route from it starts on the
        // sidewalk, so a crossing on it is decided at its kerb like any other
        if (!deg(n) || roadClear(nX[n], nZ[n]) < 0.5 || kerbNode[n]) continue;
        const d = hyp(nX[n] - x, nZ[n] - z);
        if (d >= bd || !straightClear(x, z, nX[n], nZ[n])) continue;
        best = n; bd = d;
      }
    }
    return best >= 0 || strict ? best : net.nearestWalkNode(x, z, maxD);
  }
  function straightClear(ax, az, bx, bz) {
    const L = hyp(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 1.0));
    for (let k = 1; k <= n; k++) {
      const t = k / n, px = ax + (bx - ax) * t, pz = az + (bz - az) * t;
      if (laneClear(px, pz) < 0.1 || !collision.isFree(px, pz, 0.15) || railSlack(px, pz) < -0.2) return false;
    }
    return true;
  }

  yield; // a frame may pass here (src/baked.js inSteps)
  // ---- spots -------------------------------------------------------------------------------------
  const sx = [], sz = [], sy = [], sh = [], sk = [], shot = [], snode = [];
  const addSpot = (x, z, y, h, kind, hot, node) => { sx.push(x); sz.push(z); sy.push(y); sh.push(h); sk.push(kind); shot.push(hot); snode.push(node); };
  const hotOf = (name) => hotspots.findIndex((h) => h.name === name);
  const headingTo = (dx, dz) => Math.atan2(-dx, -dz);

  // Marsh Plaza: chapel steps (on the top tread's front edge, clear of the entrance stair) and the
  // plaza side of the two planters
  const mh = hotOf('marsh');
  if (mh >= 0) {
    const out = headingTo(STEP_N[0], STEP_N[1]);
    // On the steps people sit low (SPOT.step, the 'sitStep' pose): on the front edge of a tread
    // with their feet two risers down, in two groups either side of the middle. The upper row
    // sits on the edge of the third tread with their feet on the first, the lower row (staggered,
    // out of the way of those legs) on the second tread with their feet on the plaza. (The ordinary sit pose needs a 0.45 m seat: it
    // is used on the planter rims.)
    for (const [u, edge] of [[3.3, -1.2], [4.4, -1.2], [11.6, -1.2], [12.7, -1.2], [5.5, -0.6], [6.5, -0.6], [9.5, -0.6], [10.5, -0.6]]) {
      const x = STEP_A[0] + STEP_U[0] * u + STEP_N[0] * edge, z = STEP_A[1] + STEP_U[1] * u + STEP_N[1] * edge;
      const seatY = stepY(x - STEP_N[0] * 0.2, z - STEP_N[1] * 0.2);
      if (Math.abs(seatY - STEP_SEAT_DROP - stepY(x + STEP_N[0] * 0.69, z + STEP_N[1] * 0.69)) > 0.02 || !collision.isFree(x, z, 0.25)) continue; // (the glb's steps, not these numbers, have the last word)
      addSpot(x, z, seatY - STEP_SEAT_DROP, out + (hashU(u * 10, 5) - 0.5) * 0.3, SPOT.step, mh, nearestClearNode(x + STEP_N[0] * 2, z + STEP_N[1] * 2));
    }
    for (const [a, b] of PLANTER_EDGES) {
      const L = hyp(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
      const nx = uz, nz = -ux; // outward (south): rotate (ux, uz) to the right... check below
      const sgn = nz > 0 ? 1 : -1; // the plaza is south (+z)
      for (let u = 0.6; u < L - 0.4; u += 1.0) {
        const x = a[0] + ux * u + nx * sgn * 0.04, z = a[1] + uz * u + nz * sgn * 0.04;
        addSpot(x, z, PLANTER_RIM - SEAT_HEIGHT, headingTo(nx * sgn, nz * sgn), SPOT.sit, mh, nearestClearNode(x, z));
      }
    }
    // the planters' short ends (the long north sides face the chapel wall)
    for (const [a, b] of PLANTER_EDGES) {
      const L = hyp(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
      for (const [p0, sg] of [[a, -1], [b, 1]]) {
        const x = p0[0] + ux * sg * 0.04 + uz * 0.65, z = p0[1] + uz * sg * 0.04 - ux * 0.65; // half the depth in
        addSpot(x, z, PLANTER_RIM - SEAT_HEIGHT, headingTo(ux * sg, uz * sg), SPOT.sit, mh, nearestClearNode(x + ux * sg * 0.8, z + uz * sg * 0.8));
      }
    }
    // standing on the steps, on the treads (heights from stepY)
    // (in the middle, between the two groups of sitters; the plinths either side of the steps and
    // the stair up to the doors are solid in the collision data)
    for (const [u, n] of [[7.3, -1.5], [8.7, -0.9], [7.8, -0.3], [8.4, -1.55]]) {
      const x = STEP_A[0] + STEP_U[0] * u + STEP_N[0] * n, z = STEP_A[1] + STEP_U[1] * u + STEP_N[1] * n;
      if (collision.isFree(x, z, 0.25)) addSpot(x, z, stepY(x - 0, z), out + (hashU(u * 10, 3) - 0.5) * 1.2, SPOT.stand, mh, nearestClearNode(x - STEP_N[0] * 2, z - STEP_N[1] * 2));
    }
  }

  // dorm fronts: a few standing outside, talking or on the phone (day and night): points along
  // the walking lines near the building, stepped a little toward it
  hotspots.forEach((hs, hi) => {
    if (hs.kind !== 'dorm') return;
    const pts = [];
    for (const e of edgesNear(hs.x, hs.z, hs.r)) {
      if (e.kind === 'crossing') continue;
      const ax = nX[e.a], az = nZ[e.a], ex = nX[e.b] - ax, ez = nZ[e.b] - az, L = hyp(ex, ez);
      for (let d = 2; d < L - 2; d += 5) {
        const x0 = ax + ex * d / L, z0 = az + ez * d / L;
        if (hyp(x0 - hs.x, z0 - hs.z) > hs.r || collision.clearance(x0, z0, 0, 1.8, 8) > 6) continue;
        for (const side of [1, -1]) {
          const x = x0 - ez / L * side * 1.3, z = z0 + ex / L * side * 1.3;
          if (collision.clearance(x, z, 0, 1.8, 8) < collision.clearance(x0, z0, 0, 1.8, 8) && collision.isFree(x, z, 0.4) && laneClear(x, z) > 1 && bikeClear(x, z) > 1.2) { pts.push([x, z, e.a]); break; }
        }
      }
    }
    const chosen = [];
    for (let k = 0; k < pts.length && chosen.length < 8; k++) {
      const p = pts[Math.floor(hashU(hi, k) * pts.length)];
      if (chosen.some((c) => hyp(c[0] - p[0], c[1] - p[1]) < 5)) continue;
      chosen.push(p);
      addSpot(p[0], p[1], groundY(p[0], p[1]), hashU(k, hi) * 6.28, SPOT.stand, hi, nearestClearNode(p[0], p[1]));
    }
  });

  yield; // a frame may pass here (src/baked.js inSteps)
  // ---- the student union plaza (b5 (e)3, ESTIMATE layout) -------------------------------------
  // A clear paved spine from the doors straight to Comm Ave (x -86.5 .. -80); benches and a low
  // planter (0.46 m sittable rim) on the west flank against the building return; long rack runs
  // parallel to the east face, near the east door, with a bike repair station; two benches on the
  // east flank by the sidewalk. Pieces that would not stand free are dropped.
  // nothing of this stands in a trunk (collision does not know the trees)
  const tr = ground?.trees ?? [];
  const treeFree = (x, z, r) => { for (let i = 0; i + 1 < tr.length; i += 2) if (Math.abs(tr[i] - x) < r && Math.abs(tr[i + 1] - z) < r && hyp(tr[i] - x, tr[i + 1] - z) < r) return false; return true; };
  const benches = [], racks = [], docks = [], parked = [], planters = [], stations = [];
  const uh = hotOf('union');
  if (uh >= 0) {
    const EAST = -Math.PI / 2, WEST = Math.PI / 2; // headings facing +x / -x
    const want = [
      ...[-80.5, -77, -73.5].map((z) => ({ x: -91.2, z, h: EAST })),
      ...[-69.5, -66.6].map((z) => ({ x: -75.5, z, h: WEST })),
    ];
    for (const b of want) if (collision.isFree(b.x, b.z, 0.9) && treeFree(b.x, b.z, 1.1) && laneClear(b.x, b.z) > 1.5) benches.push(b);
    for (const b of benches) for (const off of [-0.45, 0.45]) {
      const c = Math.cos(b.h), sn = Math.sin(b.h);
      // the seat's front edge: 0.22 m in front of the bench centre line
      const x = b.x + c * off - sn * 0.22, z = b.z - sn * off - c * 0.22;
      addSpot(x, z, 0, b.h, SPOT.sit, uh, nearestClearNode(x, z));
    }
    // the planter: 1.4 x 3 m, people sit on its plaza (east) side
    const pl = { x: -91.4, z: -69.2, w: 1.4, l: 3.0, top: 0.46 };
    if (collision.isFree(pl.x, pl.z, 1.4) && roadClear(pl.x, pl.z) > 2) {
      planters.push(pl);
      for (const dz of [-0.8, 0.4]) { const x = pl.x + pl.w / 2 + 0.03, z = pl.z + dz; addSpot(x, z, pl.top - SEAT_HEIGHT, EAST, SPOT.sit, uh, nearestClearNode(x + 0.6, z)); }
    }
    // racks: two runs along the east face, hoops across the run so bikes stand east-west
    for (const x of [-71.4, -74.0]) for (let z = -83.6; z <= -72.4; z += 0.9) if (collision.isFree(x, z, 0.95) && treeFree(x, z, 1.1)) racks.push({ x, z, h: EAST, union: true });
    for (const [x, z] of [[-70.6, -85.0], [-71.0, -84.4], [-76.6, -83.8], [-76.6, -82.8], [-72.7, -71.2]]) {
      if (!collision.isFree(x, z, 0.35) || racks.some((r) => hyp(r.x - x, r.z - z) < 1.3)) continue;
      stations.push({ x, z, h: WEST }); break;
    }
  }

  // bike-share dock rows (b5 (e)5): outside the dorm towers (700 Comm Ave) and in the BU Central
  // block (725): 18 docks a metre apart in one straight row at the kerb (the furniture zone), each
  // facing the road with its bike standing behind it; a pay pillar at one end
  const dockRows = [];
  function placeDockRow(cx, cz, n) {
    const rh = mainHeading(cx, cz), c = Math.cos(rh), s = Math.sin(rh);
    const near = edgesNear(cx, cz, 40);
    let best = null;
    for (let v = -12; v <= 12; v += 0.25) {      // across the street (right of the lane heading)
      for (const u0 of [0, -5, 5, -10, 10]) {
        let good = 0;
        const x0 = cx + c * v - s * u0, z0 = cz - s * v - c * u0;
        const lc = laneClear(x0, z0);
        if (lc < 1.5 || lc > 7) continue;
        const roadRight = laneClear(x0 + c, z0 - s) < laneClear(x0 - c, z0 + s);
        const bx = roadRight ? -c : c, bz = roadRight ? s : -s; // toward the buildings
        for (let k = 0; k < n; k++) {
          const u = u0 + (k - (n - 1) / 2) * 1.0;
          const x = cx + c * v - s * u, z = cz - s * v - c * u;
          if (collision.isFree(x, z, 0.45) && collision.isFree(x + bx * 0.7, z + bz * 0.7, 0.45) && laneClear(x, z) > 0.8 && bikeClear(x, z) > 0.9 && bikeClear(x + bx * 0.7, z + bz * 0.7) > 0.9 && edgeDist(x + bx * 0.7, z + bz * 0.7, near) > 0.7 && edgeDist(x, z, near) < 3.2 && railClear(x, z) > 8) good++;
        }
        // on the sidewalk (within 3.2 m of its walking line, so never in the parking lane), and of
        // those the row nearest the traffic: the kerbside furniture zone
        if (good === n) { const sc = lc + Math.abs(u0) * 0.15; if (!best || sc < best.sc) best = { v, u0, sc, roadRight }; }
      }
    }
    if (!best) return;
    const h = best.roadRight ? rh - Math.PI / 2 : rh + Math.PI / 2;
    const row = [];
    for (let k = 0; k < n; k++) {
      const u = best.u0 + (k - (n - 1) / 2) * 1.0;
      const d = { x: cx + c * best.v - s * u, z: cz - s * best.v - c * u, h, row: dockRows.length };
      docks.push(d); row.push(d);
    }
    dockRows.push(row);
  }
  placeDockRow(DORMS[0].x, DORMS[0].z, 18);
  placeDockRow(DOCK_725.x, DOCK_725.z, 17);

  // small racks by building entrances along Comm Ave and on the plazas
  {
    const near = new Map();
    for (let n = 0; n < nN; n++) {
      if (!frontage[n] || !isNearMain(nX[n], nZ[n]) || hashU(n, 7) > 0.035) continue;
      // two hoops beside the node, parallel to the street, on whichever side is clear
      const rh = mainHeading(nX[n], nZ[n]), c = Math.cos(rh), s = Math.sin(rh);
      const key = Math.round(nX[n] / 30) + ',' + Math.round(nZ[n] / 30);
      if (near.has(key)) continue;
      const list = edgesNear(nX[n], nZ[n], 12);
      for (const v of [1.6, -1.6, 2.4, -2.4]) {
        const pts = [-0.45, 0.45].map((u) => [nX[n] + c * v - s * u, nZ[n] - s * v - c * u]);
        if (pts.every(([x, z]) => collision.isFree(x, z, 0.9) && treeFree(x, z, 1.2) && laneClear(x, z) > 1.5 && bikeClear(x, z) > 1.4 && edgeDist(x, z, list) > 1.0 && railClear(x, z) > 8)) {
          for (const [x, z] of pts) racks.push({ x, z, h: rh });
          near.set(key, 1);
          break;
        }
      }
    }
  }

  // bikes: most hoops have one or two, docks about two in three
  {
    const COLORS = [0x1f2226, 0x2a3b5c, 0x8c2a2a, 0x2e5a44, 0xd8d6cf, 0x6b6f75, 0x3f7fa8, 0xc9a23a, 0x5e3a6e, 0x9cc4b2, 0xb85c2c, 0x14161a];
    racks.forEach((r, k) => {
      const c = Math.cos(r.h), s = Math.sin(r.h);
      for (const off of [-0.22, 0.22]) {
        if (hashU(k, off > 0 ? 1 : 2) > (r.union ? 0.78 : 0.5)) continue;
        // a hoop's bikes stand parallel to it, either way round
        const flip = hashU(k, off > 0 ? 3 : 4) < 0.5 ? 0 : Math.PI;
        parked.push({ x: r.x + c * off, z: r.z - s * off, h: r.h + flip, color: COLORS[Math.floor(hashU(k, off > 0 ? 5 : 6) * COLORS.length)] });
      }
    });
    docks.forEach((d, k) => {
      if (hashU(k, 11) > 0.68) return;
      // the bike stands across the row, front wheel in the dock; the shared fleet is one colour
      const f = { x: -Math.sin(d.h), z: -Math.cos(d.h) };
      parked.push({ x: d.x - f.x * 0.55, z: d.z - f.z * 0.55, h: d.h, color: 0x2e3640, dock: true }); // one dark colour, no marks
    });
  }

  // the lawns: people sitting on the grass (singles and little clusters facing the sun or each other)
  hotspots.forEach((hs, hi) => {
    if (hs.kind !== 'lawn') return;
    const want = hs.name === 'beach' ? 56 : 26, chosen = [];
    for (let k = 0; k < hs.pts.length / 2 && chosen.length < want; k++) {
      const j = Math.floor(hashU(hi * 131 + k, 17) * (hs.pts.length >> 1)) * 2;
      const x = hs.pts[j], z = hs.pts[j + 1];
      if (chosen.some((c) => hyp(c[0] - x, c[1] - z) < 3.5) || !treeFree(x, z, 1.3)) continue;
      chosen.push([x, z]);
      const n = nearestClearNode(x, z, 40);
      // a friend beside some of them, facing the same way or turned in
      const h0 = hashU(k, hi) * 6.28;
      addSpot(x, z, GRASS_SIT_Y, h0, SPOT.grass, hi, n);
      if (hashU(k, hi + 5) < 0.4) addSpot(x + Math.cos(h0) * 0.85, z - Math.sin(h0) * 0.85, GRASS_SIT_Y, h0 + (hashU(k, 9) - 0.5) * 1.2, SPOT.grass, hi, n);
    }
  });

  // platform waiting spots: along both platforms of each stop, a little back from the edge, in
  // front of the shelters' back screens; not on the mini-high deck
  for (const pl of platforms) {
    const st = layout.stops[pl.stop];
    const usable = st.width - 1.0 - 0.45;           // from 1 m back from the edge to 0.45 m off the back
    for (let s = pl.s0 + st.ramp + 1.2, k = 0; s < pl.s1 - st.ramp - 0.8; s += 1.35, k++) {
      const inShelter = st.shelters.some((sh) => sh.side === pl.side && s > sh.s0 - 0.4 && s < sh.s1 + 0.4);
      const mh = st.miniHigh;
      if (mh && mh.side === pl.side && s > mh.s0 - 1 && s < mh.rampEnd + 1) continue;
      const span = Math.max(0, usable - (inShelter ? 0.5 : 0));
      const d = D.platformEdge + Math.min(1.0, st.width * 0.4) + hashU(k + pl.stop * 97, pl.side + 5) * span;
      layout.at(s, q);
      const nx = (q.ox / q.h) * pl.side, nz = (q.oz / q.h) * pl.side;
      const x = q.x + nx * (q.h + d), z = q.z + nz * (q.h + d);
      const y = groundY(x, z);
      if (!collision.isFree(x, z, 0.28) || y < layout.platformY(st, s) - 0.05) continue;
      addSpot(x, z, y, headingTo(-nx, -nz) + (hashU(k, pl.side + 9) - 0.5) * 1.4, SPOT.platform, pl.hot, pl.access);
    }
  }

  // bus stops: a loose queue on the kerb side of the stop
  hotspots.forEach((hs, hi) => {
    if (hs.kind !== 'bus') return;
    const c = Math.cos(hs.heading), s = Math.sin(hs.heading); // right of the bus = (c, -s)
    for (let k = 0; k < 8; k++) {
      const u = (k - 3.5) * 1.1, v = 2.2 + hashU(hi, k) * 1.4;
      const x = hs.x + c * v - s * u, z = hs.z - s * v - c * u;
      if (!collision.isFree(x, z, 0.3) || laneClear(x, z) < 0.6 || bikeClear(x, z) < 0.9) continue;
      addSpot(x, z, groundY(x, z), headingTo(-c, s) + (hashU(k, hi + 3) - 0.5) * 1.6, SPOT.bus, hi, nearestClearNode(x, z));
    }
  });

  const spots = {
    n: sx.length,
    x: Float32Array.from(sx), z: Float32Array.from(sz), y: Float32Array.from(sy), h: Float32Array.from(sh),
    kind: Uint8Array.from(sk), hot: Int16Array.from(shot), node: Int32Array.from(snode),
  };

  // walk edges near each plaza: groups stand off the walking lines
  const plazaEdges = hotspots.map((h) => (h.kind === 'plaza' ? edgesNear(h.x, h.z, h.r + 4) : null));
  /** A free point to stand on a plaza (for groups), or null after a few tries. */
  /** A free spot on a lawn's grass, or null. */
  function lawnPoint(hi, rng, out) {
    const h = hotspots[hi];
    if (!h.pts || !h.pts.length) return null;
    const k = (Math.floor(rng() * (h.pts.length >> 1))) * 2;
    out.x = h.pts[k] + (rng() - 0.5) * 1.5; out.z = h.pts[k + 1] + (rng() - 0.5) * 1.5;
    return collision.isFree(out.x, out.z, 0.6) ? out : null;
  }
  function plazaPoint(hi, rng, out) {
    const h = hotspots[hi];
    if (h.kind === 'lawn') return lawnPoint(hi, rng, out);
    const near = plazaEdges[hi] ?? [];
    for (let k = 0; k < 12; k++) {
      const a = rng() * 2 * Math.PI, r = Math.sqrt(rng()) * h.r * 0.85;
      const x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r;
      if (!collision.isFree(x, z, 1.1) || laneClear(x, z) < 2.9 || bikeClear(x, z) < 2.5 || railClear(x, z) < 8 || edgeDist(x, z, near) < 1.6) continue;
      let clash = false;
      for (const a of AVOID) if (hyp(a.x - x, a.z - z) < a.r + 1.4) clash = true;
      for (const b of benches) if (hyp(b.x - x, b.z - z) < 2.2) clash = true;
      for (const r2 of racks) if (hyp(r2.x - x, r2.z - z) < 1.8) clash = true;
      if (clash) continue;
      out.x = x; out.z = z;
      return out;
    }
    return null;
  }

  return { onMotorway, platformAt, platformPoint, riverNode, dockRows, planters, stations, avoid: AVOID, lawnPoint, railSlack, banned, nearestClearNode, straightClear, roadEdge, roadClear, kerbClear, keepOffTracks, hotspots, nodeDay, nodeNight, frontage, onCrossing, spots, platforms, groundY, benches, racks, docks, parked, plazaPoint, isNearMain };
}

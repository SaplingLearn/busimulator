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
//   plazaPoint(hot, rng, out) -> out { x, z } | null   a free standing point on a plaza
// }
//
// HEADING: as everywhere (src/roadnet.js), forward = (-sin h, -cos h).


/** Seat height of the 'sit' pose (src/character.js SIT_SEAT_HEIGHT; not imported: no three.js here). */
/** sqrt(a² + b²): Math.hypot takes a rest argument and allocates on every call. */
const hyp = (a, b) => Math.sqrt(a * a + b * b);
import { SECTIONS as CAR_SECTIONS, doorS, served } from './tram-car.js';
import { atOnce, baked } from './baked.js';
import { ARENA_BENCHES, ARENA_RACKS } from './arena-plaza.js';
import { CDS_SEATS } from './cds-grounds.js';
import { METCALF_SEATS } from './metcalf-plaza.js';
import { GAS_STAND } from './gas-station.js';
import { STUVI_BENCHES } from './stuvi-grounds.js';
import { COURT_BENCHES, COURT_RACKS } from './cummington-court.js';
import { stationShut } from './kenmore-station.js';
import { SEAL, marshGreen } from './marsh-plaza.js';

export const SEAT_HEIGHT = 0.45;
/** sit: a rim or a seat without a back; bench: one with a back; table: a chair or bench at a table (src/seats.js). */
export const SPOT = { sit: 0, stand: 1, platform: 2, bus: 3, grass: 4, step: 5, bench: 6, table: 7 };
/** Seat above the feet in the 'sitStep' pose: two risers (src/character.js SIT_STEP_DROP). */
const STEP_SEAT_DROP = 0.26;

// Marsh Chapel's front steps, as tools/closeup/chapel_theology.py builds them (steps_main):
// ten risers up to a landing before the doors, between two cheek walls, from the line STEP_A to STEP_B
// (the foot) towards the chapel.
const STEP_A = [81.38, -52.89], STEP_B = [85.83, -52.19];
const STEP_COUNT = 10, STEP_RISE = 0.148, STEP_TREAD = 0.34, STEP_DEEP = 4.7;
const STEP_LEN = hyp(STEP_B[0] - STEP_A[0], STEP_B[1] - STEP_A[1]);
const STEP_U = [(STEP_B[0] - STEP_A[0]) / STEP_LEN, (STEP_B[1] - STEP_A[1]) / STEP_LEN];
const STEP_N = [-STEP_U[1], STEP_U[0]];          // outward (south, toward the plaza)

// Marsh Plaza's open floor (chapel front at z -56, bollards at about z -25), and the seal set in its paving on the chapel's axis
// (src/marsh-plaza.js; walkers skirt it, nobody stands on it).
export const MARSH_SEAL = SEAL;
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


// dorms: never quite empty, busiest late at night (lng/lat of the street front)
const DORMS = [
  { name: 'towers', x: 255, z: 47, r: 45 },      // the dorm towers on Comm Ave (frontage)
  { name: 'west', x: -1137, z: -217, r: 60 },    // the west-end towers
];

const hashU = (a, b = 0) => { let x = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35); x ^= x >>> 15; x = Math.imul(x, 0x27d4eb2d); return ((x ^ (x >>> 13)) >>> 0) / 4294967296; };

export const buildPlaces = (world) => atOnce(placesSteps(world));
/** The same, for inSteps() (src/baked.js). */
export function* placesSteps({ net, collision, layout, ground = null, surface = null, decks = null }) {
  const W = net.walk, nN = W.nodes.length, nX = W.nodeX, nZ = W.nodeZ;
  const B = net.bounds;
  const deg = (n) => W.adjStart[n + 1] - W.adjStart[n];

  // ---- coarse grid: near Commonwealth Ave ------------------------------------------------------
  const G = 5, gw = Math.ceil((B.maxX - B.minX) / G) + 1, gh = Math.ceil((B.maxZ - B.minZ) / G) + 1;
  const nearMain = new Uint8Array(gw * gh);
  const gi = (x, z) => Math.max(0, Math.min(gw - 1, Math.floor((x - B.minX) / G))) + gw * Math.max(0, Math.min(gh - 1, Math.floor((z - B.minZ) / G)));
  for (const l of net.lanes) {
    yield;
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
  /** No kerb near: a lane there (an alley behind the houses) runs level with the path and the lawn beside it. */
  const level = surface ? (x, z) => surface.kerbDist(x, z) > 1 : () => false;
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
  // grass from public/data/ground.json areas.grass (when given): lawns are only where grass is drawn
  let lawns = null; // (asked for the first time, not at the start: with the baked places few ask)
  const grassAreas = () => lawns ??= (ground?.areas?.grass ?? []).map((poly) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    const r0 = poly[0];
    for (let k = 0; k < r0.length; k += 2) { x0 = Math.min(x0, r0[k]); x1 = Math.max(x1, r0[k]); z0 = Math.min(z0, r0[k + 1]); z1 = Math.max(z1, r0[k + 1]); }
    return { poly, x0, x1, z0, z1 };
  });
  const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const zi = r[i + 1], zj = r[j + 1]; if ((zi > z) !== (zj > z) && x < (r[j] - r[i]) * (z - zi) / (zj - zi) + r[i]) c = !c; } return c; };
  const onGrass = (x, z) => {
    const grass = grassAreas();
    if (!grass.length) return true;
    for (const g of grass) {
      if (x < g.x0 || x > g.x1 || z < g.z0 || z > g.z1) continue;
      let c = false;
      for (const r of g.poly) if (inRing(r, x, z)) c = !c; // holes flip it back
      if (c) return true;
    }
    return false;
  };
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
  hotspots.push({ kind: 'plaza', name: 'metcalf', x: 591.5, z: 125, r: 12, day: 2.2, night: 0.3, nodes: nodesWithin(591.5, 125, 20) }); // (src/metcalf-plaza.js)
  hotspots.push({ kind: 'plaza', name: 'cds', x: 343, z: -45, r: 9, day: 1.6, night: 0.2, nodes: nodesWithin(343, -45, 16) }); // (src/cds-grounds.js)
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
      yield;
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
    if (u < 0 || u > STEP_LEN || n > 0 || n < -STEP_DEEP) return 0;
    return STEP_RISE * Math.min(STEP_COUNT, 1 + Math.floor(-n / STEP_TREAD));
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
  const stepAt = collision?.stepAt ?? null;
  /** from: how high the asker stands now; it tells a bridge from the path under it (src/streets/decks.js). */
  function groundY(x, z, from) {
    for (let k = 0; k < rasters.length; k++) {
      const r = rasters[k];
      if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) continue;
      const i = Math.round((x - r.x0) / r.R), j = Math.round((z - r.z0) / r.R);
      const y = r.y[j * r.w + i];
      if (y === y) return y;
      break;
    }
    if (x > 70 && x < 100 && z > -62 && z < -48) { const y = stepY(x, z); if (y > 0) return y; }
    let low = surface ? surface.surfaceY(x, z) : 0;
    if (stepAt) { const h = stepAt(x, z); if (h > 0) low = Math.max(low, h); } // the stoops of the houses (0 beside them, which is no height: the road lies lower)
    return decks ? decks.groundY(x, z, from, low) : low;
  }

  // walk edges that cross a roadway: the marked crossings, and the unmarked ones in the data
  // (driveways, alley mouths, kerb-less paths) where walkers must look for cars too
  const roadEdge = new Uint8Array(W.edges.length);
  for (const e of W.edges) {
    yield;
    if (e.kind === 'crossing') { roadEdge[e.id] = 1; continue; }
    if (W.nodes[e.a].layer || W.nodes[e.b].layer) continue;
    const n = Math.max(2, Math.ceil(e.length / 1.5));
    for (let k = 1; k < n; k++) {
      const t = k / n;
      if (roadClear(nX[e.a] + (nX[e.b] - nX[e.a]) * t, nZ[e.a] + (nZ[e.b] - nZ[e.a]) * t) < -0.3) { roadEdge[e.id] = 2; break; }
    }
    // (a metre of lane between two of those points)
    const m = Math.ceil(e.length / 0.25);
    for (let k = 0, run = 0; k <= m && !roadEdge[e.id]; k++) {
      const t = k / m;
      run = roadClear(nX[e.a] + (nX[e.b] - nX[e.a]) * t, nZ[e.a] + (nZ[e.b] - nZ[e.a]) * t) < -0.3 ? run + 1 : 0;
      if (run >= 4) roadEdge[e.id] = 2;
    }
  }

  // walk edges that run inside the fenced rail reservation away from a platform (a chord of the
  // mapped footway cutting inside the fence): never used
  const banned = new Uint8Array(W.edges.length);
  for (const e of W.edges) if (stationShut(nX[e.a], nZ[e.a], nX[e.b], nZ[e.b])) banned[e.id] = 1; // closed stairs at Kenmore
  if (layout) {
    const fq = {}, fp = { s: 0, d: 0 };
    for (const e of W.edges) {
      yield;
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
   *  99 when far from the line. Who has come over the back of a platform has none either, but for a
   *  car (car: true): behind it is the street. */
  const rq = {}, rp = { s: 0, d: 0 };
  function railSlack(x, z, car = false) {
    const c = ri(x, z);
    if (!layout || !railNear[c]) return 99;
    const p = projectWin(x, z, railS[c] - 14, railS[c] + 14, rp);
    layout.at(p.s, rq);
    if (rq.y < -0.5) return 99;
    const lat = Math.abs(((x - rq.x) * rq.ox + (z - rq.z) * rq.oz) / rq.h);
    for (const st of layout.stops) if (p.s > st.s0 - 0.5 && p.s < st.s1 + 0.5 && lat > rq.h + 0.5) return Math.min(lat - (rq.h + D.platformEdge + 0.35), car ? 99 : rq.h + backOf(st) - 0.3 - lat + 1.5);
    return lat < rq.h + 0.3 ? -1 : lat - (rq.h + D.fenceOffset);
  }
  /** Metres to spare beside a train that comes by, whatever stands there (platform, fence, the street behind them); -BESIDE between the tracks; 99 when far from the line. */
  const BESIDE = 1.7; // m from a track's middle: half a train, and somebody's shoulder
  function trainSlack(x, z) {
    const c = ri(x, z); if (!layout || !railNear[c]) return 99;
    const p = projectWin(x, z, railS[c] - 14, railS[c] + 14, rp); layout.at(p.s, rq); if (rq.y < -0.5) return 99;
    return Math.max(0, Math.abs(((x - rq.x) * rq.ox + (z - rq.z) * rq.oz) / rq.h) - rq.h) - BESIDE;
  }

  // the short pieces of such a way along the rails go with the long ones; what leads straight across stays (the
  // second half of a crossing)
  for (const e of W.edges) {
    yield;
    if (e.crossing != null || e.kind === 'crossing' || e.length >= 10 || banned[e.id]) continue;
    const x = (nX[e.a] + nX[e.b]) / 2, z = (nZ[e.a] + nZ[e.b]) / 2;
    if (railSlack(x, z) > -0.9) continue; // (rq: the rails there)
    if (Math.abs((nX[e.b] - nX[e.a]) * rq.ox + (nZ[e.b] - nZ[e.a]) * rq.oz) < 0.6 * rq.h * e.length) banned[e.id] = 1;
  }

  // a path that ends in the middle of a road leads nowhere: never used
  const open = new Uint8Array(nX.length);
  for (const e of W.edges) if (!banned[e.id]) { open[e.a]++; open[e.b]++; }
  for (let more = true; more;) {
    yield;
    more = false;
    for (const e of W.edges) for (const n of [e.a, e.b]) if (!banned[e.id] && open[n] === 1 && roadClear(nX[n], nZ[n]) < 0.1) { banned[e.id] = 1; open[e.a]--; open[e.b]--; more = true; }
  }

  // A point of the paths where a post, a tree or a hydrant stands (the paths are older than the street
  // furniture): moved to the nearest free place, or whoever makes for it walks on the spot against the
  // post. Never nearer to the road or the rails than it was; what finds no place within a metre stays.
  const ASIDE = { body: 0.3, step: 0.05, most: 1, ways: 24 };
  for (let n = 0; n < nN; n++) {
    yield;
    const x = nX[n], z = nZ[n];
    if (!deg(n) || W.nodes[n].layer || collision.isFree(x, z, ASIDE.body)) continue;
    const road = Math.min(0.4, kerbClear(x, z)), rails = Math.min(0.1, railSlack(x, z));
    search: for (let d = ASIDE.step; d <= ASIDE.most; d += ASIDE.step) for (let k = 0; k < ASIDE.ways; k++) {
      const a = k / ASIDE.ways * Math.PI * 2, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (!collision.isFree(px, pz, ASIDE.body) || kerbClear(px, pz) < road - 0.02 || railSlack(px, pz) < rails - 0.02) continue;
      nX[n] = px; nZ[n] = pz; break search;
    }
  }

  yield; // a frame may pass here (src/baked.js inSteps)
  // ---- node weights and frontage --------------------------------------------------------------
  const nodeDay = new Float32Array(nN), nodeNight = new Float32Array(nN), frontage = new Uint8Array(nN);
  for (let n = 0; n < nN; n++) {
    yield;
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
  /** Walk nodes off the road that one reaches from (x, z) straight on, the nearest first. */
  function clearNodes(x, z, maxD, most = 8) {
    const l = [], r = Math.ceil(maxD / NC), ci = Math.floor((x - B.minX) / NC), cj = Math.floor((z - B.minZ) / NC);
    for (let j = Math.max(0, cj - r); j <= Math.min(nch - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(ncw - 1, ci + r); i++) for (let k = ncStart[j * ncw + i]; k < ncStart[j * ncw + i + 1]; k++) {
      const n = ncItems[k], d = hyp(nX[n] - x, nZ[n] - z);
      if (d < maxD && deg(n) && roadClear(nX[n], nZ[n]) >= 0.5 && !kerbNode[n]) l.push([d, n]);
    }
    return l.sort((a, b) => a[0] - b[0]).map((e) => e[1]).filter((n) => straightClear(x, z, nX[n], nZ[n])).slice(0, most);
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

  // Marsh Plaza: the sides of the chapel's steps (the benches: src/seats.js)
  const mh = hotOf('marsh');
  if (mh >= 0) {
    const out = headingTo(STEP_N[0], STEP_N[1]);
    // On the steps people sit low (SPOT.step, the 'sitStep' pose): on the front edge of a tread
    // with their feet two risers down, beside the cheek walls, so that the way up stays free.
    for (const [u, edge] of [[0.45, -4], [4.05, -2], [4.0, -6]].map(([a, k]) => [a, k * STEP_TREAD])) {
      yield;
      const x = STEP_A[0] + STEP_U[0] * u + STEP_N[0] * edge, z = STEP_A[1] + STEP_U[1] * u + STEP_N[1] * edge;
      const seatY = stepY(x - STEP_N[0] * 0.2, z - STEP_N[1] * 0.2);
      if (Math.abs(seatY - STEP_SEAT_DROP - stepY(x + STEP_N[0] * 0.6, z + STEP_N[1] * 0.6)) > 0.05 || !collision.isFree(x, z, 0.25)) continue; // (the glb's steps, not these numbers, have the last word)
      addSpot(x, z, seatY - STEP_SEAT_DROP, out + (hashU(u * 10, 5) - 0.5) * 0.3, SPOT.step, mh, nearestClearNode(x + STEP_N[0] * 2, z + STEP_N[1] * 2));
    }
    // standing on the landing, beside the doors (heights from stepY)
    for (const [u, n] of [[0.6, -3.75]]) {
      yield;
      const x = STEP_A[0] + STEP_U[0] * u + STEP_N[0] * n, z = STEP_A[1] + STEP_U[1] * u + STEP_N[1] * n;
      if (collision.isFree(x, z, 0.25)) addSpot(x, z, stepY(x - 0, z), out + (hashU(u * 10, 3) - 0.5) * 1.2, SPOT.stand, mh, nearestClearNode(x - STEP_N[0] * 2, z - STEP_N[1] * 2));
    }
  }

  // the seats in the walls before the science center (src/metcalf-plaza.js)
  const metcalf = hotOf('metcalf');
  for (const s of METCALF_SEATS) addSpot(s.x, s.z, s.y - SEAT_HEIGHT, s.h, SPOT.sit, metcalf, nearestClearNode(s.x - Math.sin(s.h) * 0.8, s.z - Math.cos(s.h) * 0.8));

  const cds = hotOf('cds'); // the benches in its beds and on its planters (src/cds-grounds.js)
  for (const s of CDS_SEATS) addSpot(s.x, s.z, s.y - SEAT_HEIGHT, s.h, SPOT.sit, cds, nearestClearNode(s.x - Math.sin(s.h) * 0.8, s.z - Math.cos(s.h) * 0.8));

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

  { // somebody fills up at the service station (src/gas-station.js), with those at the bus stop before it
    const { x, z, dx, dz } = GAS_STAND, hi = hotspots.findIndex((h) => h.kind === 'bus' && hyp(h.x - x, h.z - z) < 30);
    if (hi >= 0 && collision.isFree(x, z, 0.2)) addSpot(x, z, groundY(x, z), headingTo(dx, dz), SPOT.stand, hi, nearestClearNode(x, z));
  }

  yield; // a frame may pass here (src/baked.js inSteps)
  // ---- the student union plaza (b5 (e)3, ESTIMATE layout) -------------------------------------
  // A clear paved spine from the doors straight to Comm Ave (x -86.5 .. -80); benches and a low
  // planter (0.46 m sittable rim) on the west flank against the building return; long rack runs
  // parallel to the east face, near the east door, with a bike repair station; two benches on the
  // east flank by the sidewalk. Pieces that would not stand free are dropped.
  const benches = [], racks = [], planters = [], stations = [];
  // nothing of this stands in a trunk (collision does not know the trees)
  const tr = ground?.trees ?? [];
  const treeFree = (x, z, r) => { for (let i = 0; i + 1 < tr.length; i += 2) if (Math.abs(tr[i] - x) < r && Math.abs(tr[i + 1] - z) < r && hyp(tr[i] - x, tr[i + 1] - z) < r) return false; return true; };
  const uh = hotOf('union');
  if (uh >= 0) {
    const EAST = -Math.PI / 2, WEST = Math.PI / 2; // headings facing +x / -x
    const want = [
      ...[-80.5, -77, -73.5].map((z) => ({ x: -91.2, z, h: EAST })),
      ...[-69.5, -66.6].map((z) => ({ x: -75.5, z, h: WEST })),
    ];
    for (const b of want) if (collision.isFree(b.x, b.z, 0.9) && treeFree(b.x, b.z, 1.1) && laneClear(b.x, b.z) > 1.5) benches.push(b);
    for (const b of benches) for (const off of [-0.45, 0.45]) { // (as every other bench once src/seats.js has been through)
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
      yield;
      if (!collision.isFree(x, z, 0.35) || racks.some((r) => hyp(r.x - x, r.z - z) < 1.3)) continue;
      stations.push({ x, z, h: WEST }); break;
    }
  }

  // the plaza at the arena (src/arena-plaza.js)
  for (const b of [...ARENA_BENCHES, ...STUVI_BENCHES, ...COURT_BENCHES]) if (collision.isFree(b.x, b.z, 0.35)) benches.push({ ...b });
  for (const r of [...ARENA_RACKS, ...COURT_RACKS]) if (collision.isFree(r.x, r.z, 0.7)) racks.push({ ...r });

  // small racks by building entrances along Comm Ave and on the plazas
  {
    const near = new Map();
    for (let n = 0; n < nN; n++) {
      yield;
      if (!frontage[n] || !isNearMain(nX[n], nZ[n]) || hashU(n, 7) > 0.035) continue;
      // two hoops beside the node, parallel to the street, 2.4 m from middle to middle (a bike is
      // 1.7 m long), on whichever side is clear
      const rh = mainHeading(nX[n], nZ[n]), c = Math.cos(rh), s = Math.sin(rh);
      const key = Math.round(nX[n] / 30) + ',' + Math.round(nZ[n] / 30);
      if (near.has(key)) continue;
      const list = edgesNear(nX[n], nZ[n], 12);
      for (const v of [1.6, -1.6, 2.4, -2.4]) {
        const pts = [-1.2, 1.2].map((u) => [nX[n] + c * v - s * u, nZ[n] - s * v - c * u]);
        if (pts.every(([x, z]) => collision.isFree(x, z, 0.9) && treeFree(x, z, 1.2) && laneClear(x, z) > 1.5 && bikeClear(x, z) > 1.4 && edgeDist(x, z, list) > 1.0 && railClear(x, z) > 8)) {
          for (const [x, z] of pts) racks.push({ x, z, h: rh });
          near.set(key, 1);
          break;
        }
      }
    }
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
      addSpot(x, z, 0, h0, SPOT.grass, hi, n);
      if (hashU(k, hi + 5) < 0.4) addSpot(x + Math.cos(h0) * 0.85, z - Math.sin(h0) * 0.85, 0, h0 + (hashU(k, 9) - 0.5) * 1.2, SPOT.grass, hi, n);
    }
  });

  // platform waiting spots: along both platforms of each stop, a little back from the edge, in
  // front of the shelters' back screens; not on the mini-high deck
  for (const pl of platforms) {
    yield;
    const st = layout.stops[pl.stop];
    const usable = st.width - 1.0 - 0.45;           // from 1 m back from the edge to 0.45 m off the back
    // near where the doors will be (src/tram-car.js), beside them and not before them, and a few anywhere
    const at = [], from = pl.s0 + st.ramp + 1.2, to = pl.s1 - st.ramp - 0.8;
    for (let i = 0; i < CAR_SECTIONS.length; i++) if (served(st, pl.side, i)) for (const o of [-1.25, 1.25, -2.1, 2.1, -2.95, 2.95]) at.push(doorS(st, pl.side, i) + o);
    for (let s = from; s < to; s += 5.4) if (at.every((q) => Math.abs(q - s) > 0.8)) at.push(s);
    for (let k = 0; k < at.length; k++) {
      yield;
      const s = at[k]; if (s < from || s > to || CAR_SECTIONS.some((_, i) => Math.abs(doorS(st, pl.side, i) - s) < 0.95) || at.some((q, i) => i < k && Math.abs(q - s) < 0.7)) continue;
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
    return (collision.forPlayer ?? collision).isFree(out.x, out.z, 0.6) ? out : null; // (furniture, trees and hedges too)
  }
  const inBed = (x, z) => grassAreas().length > 0 && (onGrass(x, z) || onGrass(x + 1.1, z) || onGrass(x - 1.1, z) || onGrass(x, z + 1.1) || onGrass(x, z - 1.1));
  function plazaPoint(hi, rng, out) {
    const h = hotspots[hi];
    if (h.kind === 'lawn') return lawnPoint(hi, rng, out);
    const near = plazaEdges[hi] ?? [];
    for (let k = 0; k < 12; k++) {
      const a = rng() * 2 * Math.PI, r = Math.sqrt(rng()) * h.r * 0.85;
      const x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r;
      if (marshGreen(x, z) || !(collision.forPlayer ?? collision).isFree(x, z, 1.1) || laneClear(x, z) < 2.9 || bikeClear(x, z) < 2.5 || railClear(x, z) < 8 || edgeDist(x, z, near) < 1.6) continue;
      let clash = false;
      for (const a of AVOID) if (hyp(a.x - x, a.z - z) < a.r + 1.4) clash = true;
      for (const b of benches) if (hyp(b.x - x, b.z - z) < 2.2) clash = true;
      for (const r2 of racks) if (hyp(r2.x - x, r2.z - z) < 1.8) clash = true;
      if (clash || inBed(x, z)) continue; // (not in a bed, among its shrubs)
      out.x = x; out.z = z;
      return out;
    }
    return null;
  }

  return { onMotorway, platformAt, platformPoint, riverNode, planters, stations, avoid: AVOID, lawnPoint, railSlack, trainSlack, banned, clearNodes, nX, nZ, nearestClearNode, straightClear, roadEdge, roadClear, kerbClear, level, keepOffTracks, hotspots, nodeDay, nodeNight, frontage, onCrossing, spots, platforms, groundY, benches, racks, plazaPoint, isNearMain };
}

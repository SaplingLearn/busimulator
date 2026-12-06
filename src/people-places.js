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
//   groundY(x, z)                                  height of the walkable surface: platforms and
//                                                  the Marsh Chapel steps, else 0
//   benches:  [ { x, z, h } ]                      plain benches at the student union plaza
//   racks:    [ { x, z, h } ]                      inverted-U hoops (src/bicycle.js createBikeRacks)
//   docks:    [ { x, z, h } ]                      the dock row outside the dorm towers
//   parked:   [ { x, z, h, color } ]               parked bikes (in racks and docks)
//   plazaPoint(hot, rng, out) -> out { x, z } | null   a free standing point on a plaza
// }
//
// HEADING: as everywhere (src/roadnet.js), forward = (-sin h, -cos h).

/** Seat height of the 'sit' pose (src/character.js SIT_SEAT_HEIGHT; not imported: no three.js here). */
export const SEAT_HEIGHT = 0.45;
export const SPOT = { sit: 0, stand: 1, platform: 2, bus: 3 };

// Marsh Chapel's front steps and planters, read from the building glb (horizontal faces between
// 0.1 and 0.8 m near the chapel's south front). Steps: three 0.13 m risers, 0.6 m treads, along
// the line from STEP_A to STEP_B; a narrower stair of three more between u 4.2 and 11.8 m.
const STEP_A = [75.95, -55.36], STEP_B = [91.75, -52.87];
const STEP_LEN = Math.hypot(STEP_B[0] - STEP_A[0], STEP_B[1] - STEP_A[1]);
const STEP_U = [(STEP_B[0] - STEP_A[0]) / STEP_LEN, (STEP_B[1] - STEP_A[1]) / STEP_LEN];
const STEP_N = [-STEP_U[1], STEP_U[0]];          // outward (south, toward the plaza)
const STEP_NARROW = [4.2, 11.8];
// planter rims 0.52 m high: the plaza-facing (south) edge of each, west then east
const PLANTER_EDGES = [[[69.59, -53.89], [74.63, -53.09]], [[92.31, -50.30], [97.35, -49.51]]];
const PLANTER_RIM = 0.52;

// dorms: never quite empty, busiest late at night (lng/lat of the street front)
const DORMS = [
  { name: 'towers', x: 255, z: 47, r: 45 },      // the dorm towers on Comm Ave (frontage)
  { name: 'west', x: -1137, z: -217, r: 60 },    // the west-end towers
];

const hashU = (a, b = 0) => { let x = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35); x ^= x >>> 15; x = Math.imul(x, 0x27d4eb2d); return ((x ^ (x >>> 13)) >>> 0) / 4294967296; };

export function buildPlaces({ net, collision, layout }) {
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
      const d = Math.hypot(ax + ex * t - x, az + ez * t - z);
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
      const L = Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]), n = Math.max(1, Math.ceil(L / RC));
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
  const segF = Float32Array.from(segA), segW = Float32Array.from(segHW);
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
      const d = Math.hypot(ax + ex * t - x, az + ez * t - z) - segW[id];
      if (d < best) best = d;
    }
    return best;
  }
  const nl = { lane: -1, s: 0, dist: 0 }, nb = { bikeway: -1, s: 0, dist: 0 };
  const laneClear = (x, z) => roadClear(x, z);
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
      const d = Math.hypot(ax + ex * t - x, az + ez * t - z);
      if (d < best) { best = d; bs = (i + t) * st; }
    }
    out.s = bs; out.d = best;
    return out;
  }
  const mainHeading = (x, z) => { const r = net.nearestLane(x, z, nl, (l) => l.main && l.kind === 'lane'); if (!r) return 0; const o = { x: 0, z: 0, heading: 0 }; net.sampleLane(r.lane, r.s, o); return o.heading; };

  // ---- hotspots --------------------------------------------------------------------------------
  const hotspots = [];
  const nodesWithin = (x, z, r) => { const a = []; for (let n = 0; n < nN; n++) if (deg(n) && (nX[n] - x) ** 2 + (nZ[n] - z) ** 2 <= r * r) a.push(n); return Int32Array.from(a); };
  const spawn = collision.spawn;
  const plazas = net.places.filter((p) => p.kind === 'plaza');
  const marsh = plazas.reduce((a, p) => (!a || Math.hypot(p.x - spawn.x, p.z - spawn.z) < Math.hypot(a.x - spawn.x, a.z - spawn.z) ? p : a), null);
  for (const p of plazas) {
    hotspots.push({ kind: 'plaza', name: p === marsh ? 'marsh' : 'union', x: p.x, z: p.z, r: p.r, day: 5, night: 0.4, nodes: nodesWithin(p.x, p.z, p.r + 6) });
  }
  for (const p of net.places) {
    if (p.kind === 'busy-crossing') {
      // the kerb ends of the busy crosswalks: people head for the far side
      const pairs = [];
      for (const c of net.crossings) if (c.walk && c.busy && Math.hypot((c.a[0] + c.b[0]) / 2 - p.x, (c.a[1] + c.b[1]) / 2 - p.z) < p.r + 10) pairs.push(c.walkA, c.walkB);
      hotspots.push({ kind: 'busy', name: 'busy', x: p.x, z: p.z, r: p.r, day: 18, night: 1.2, nodes: nodesWithin(p.x, p.z, p.r), pairs: Int32Array.from(pairs) });
    }
    if (p.kind === 'bus-stop') {
      const n = net.nearestWalkNode(p.x, p.z, 25);
      hotspots.push({ kind: 'bus', name: 'bus', x: p.x, z: p.z, r: p.r, heading: p.heading, day: 1.2, night: 0.15, nodes: Int32Array.of(n).filter((v) => v >= 0) });
    }
  }
  for (const d of DORMS) hotspots.push({ kind: 'dorm', name: d.name, x: d.x, z: d.z, r: d.r, day: 0.8, night: 3, nodes: nodesWithin(d.x, d.z, d.r) });

  const onCrossing = new Uint8Array(nN);
  for (const e of W.edges) if (e.kind === 'crossing') { onCrossing[e.a] = 1; onCrossing[e.b] = 1; }

  // ---- platforms ---------------------------------------------------------------------------------
  const platforms = [];
  const D = layout?.D;
  const q = {};
  const backD = D ? D.platformEdge + D.platformWidth : 0;
  if (layout) {
    layout.stops.forEach((st, si) => {
      for (const side of [1, -1]) {
        // the walk node nearest either end of the platform, on its side of the line
        let best = -1, bd = 1e9, bEnd = 0;
        for (const [sEnd, dir] of [[st.s0, -1], [st.s1, 1]]) {
          layout.at(sEnd, q);
          const d = q.h + D.platformEdge + D.platformWidth / 2;
          const px = q.x + (q.ox / q.h) * side * d, pz = q.z + (q.oz / q.h) * side * d;
          for (let n = 0; n < nN; n++) {
            if (!deg(n) || onCrossing[n]) continue;
            const dd = Math.hypot(nX[n] - px, nZ[n] - pz);
            if (dd < bd && dd < 16) {
              // must be on this side of the centre line, not across the tracks
              const lat = ((nX[n] - q.x) * q.ox + (nZ[n] - q.z) * q.oz) / q.h * side;
              if (lat > q.h + 0.5) { bd = dd; best = n; bEnd = dir; }
            }
          }
        }
        layout.at((st.s0 + st.s1) / 2, q);
        const hot = hotspots.length;
        const mid = q.h + D.platformEdge + D.platformWidth / 2;
        const hx = q.x + (q.ox / q.h) * side * mid, hz = q.z + (q.oz / q.h) * side * mid;
        hotspots.push({ kind: 'platform', name: `${st.id}${side > 0 ? '+' : '-'}`, x: hx, z: hz, r: (st.s1 - st.s0) / 2, day: 2.5, night: 0.3, nodes: best >= 0 ? Int32Array.of(best) : new Int32Array(0), stop: si, side });
        platforms.push({ stop: si, id: st.id, side, s0: st.s0, s1: st.s1, s: st.s, access: best, end: bEnd, hot });
      }
    });
  }

  // ---- height of the walkable surface -------------------------------------------------------
  // platforms: a small raster per stop (0.5 m), ramps included; chapel steps: analytic
  const rasters = [], pw = { s: 0, d: 0 };
  if (layout) {
    for (const st of layout.stops) {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let s = st.s0; s <= st.s1; s += 2) for (const side of [1, -1]) {
        layout.at(s, q);
        for (const d of [0, backD + 0.5]) { const x = q.x + (q.ox / q.h) * side * (q.h + d), z = q.z + (q.oz / q.h) * side * (q.h + d); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      }
      const R = 0.5, w = Math.ceil((x1 - x0) / R) + 1, h = Math.ceil((z1 - z0) / R) + 1;
      const y = new Float32Array(w * h);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const x = x0 + i * R, z = z0 + j * R;
        const p = projectWin(x, z, st.s0 - 8, st.s1 + 8, pw);
        if (p.s < st.s0 || p.s > st.s1) continue;
        layout.at(p.s, q);
        const lat = Math.abs(((x - q.x) * q.ox + (z - q.z) * q.oz) / q.h);
        if (lat < q.h + D.platformEdge || lat > q.h + backD) continue;
        y[j * w + i] = D.platformHeight * Math.max(0, Math.min(1, Math.min(p.s - st.s0, st.s1 - p.s) / D.rampLength)) + q.y;
      }
      rasters.push({ x0, z0, x1, z1, w, h, R, y, s0: st.s0, s1: st.s1 });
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
      return r.y[j * r.w + i];
    }
    if (x > 70 && x < 100 && z > -62 && z < -48) return stepY(x, z);
    return 0;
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
        const onPlatform = layout.stops.some((st) => p.s > st.s0 - 0.5 && p.s < st.s1 + 0.5 && lat > fq.h + D.platformEdge + 0.2);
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
    for (const st of layout.stops) if (p.s > st.s0 - 0.5 && p.s < st.s1 + 0.5 && lat > rq.h + 0.5) return lat - (rq.h + D.platformEdge + 0.35);
    return lat < rq.h + 0.3 ? -1 : lat - (rq.h + D.fenceOffset);
  }

  // ---- node weights and frontage --------------------------------------------------------------
  const nodeDay = new Float32Array(nN), nodeNight = new Float32Array(nN), frontage = new Uint8Array(nN);
  for (let n = 0; n < nN; n++) {
    if (!deg(n)) continue;
    const x = nX[n], z = nZ[n];
    const main = isNearMain(x, z);
    let d = main ? 1.3 : 0.22, ni = main ? 0.25 : 0.06;
    for (const h of hotspots) {
      const dd = Math.hypot(x - h.x, z - h.z), rr = h.r * 1.6 + 10;
      if (dd < rr) { const k = 1 - dd / rr; d += h.day * k; ni += h.night * k; }
    }
    nodeDay[n] = d; nodeNight[n] = ni;
    if (!onCrossing[n]) {
      const c = collision.clearance(x, z, 0, 1.8, 4);
      if (c < 3.2 && c > 0.3) frontage[n] = 1;
    }
  }

  /** The nearest walk node that can be reached in a straight line from (x, z) without stepping
   *  onto a road or through a wall (falls back to the plain nearest node). */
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
  function nearestClearNode(x, z, maxD = 40) {
    let best = -1, bd = maxD;
    const r = Math.ceil(maxD / NC), ci = Math.floor((x - B.minX) / NC), cj = Math.floor((z - B.minZ) / NC);
    for (let j = Math.max(0, cj - r); j <= Math.min(nch - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(ncw - 1, ci + r); i++) {
      const c = j * ncw + i;
      for (let k = ncStart[c]; k < ncStart[c + 1]; k++) {
        const n = ncItems[k];
        if (!deg(n)) continue;
        const d = Math.hypot(nX[n] - x, nZ[n] - z);
        if (d >= bd || !straightClear(x, z, nX[n], nZ[n])) continue;
        best = n; bd = d;
      }
    }
    return best >= 0 ? best : net.nearestWalkNode(x, z, maxD);
  }
  function straightClear(ax, az, bx, bz) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 1.0));
    for (let k = 1; k <= n; k++) {
      const t = k / n, px = ax + (bx - ax) * t, pz = az + (bz - az) * t;
      if (roadClear(px, pz) < 0.1 || !collision.isFree(px, pz, 0.15)) return false;
    }
    return true;
  }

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
    for (let u = 0.7; u < STEP_LEN - 0.5; u += 0.95) {
      if (u > STEP_NARROW[0] - 0.6 && u < STEP_NARROW[1] + 0.6) continue;
      const x = STEP_A[0] + STEP_U[0] * u + STEP_N[0] * -1.2, z = STEP_A[1] + STEP_U[1] * u + STEP_N[1] * -1.2;
      addSpot(x, z, 0.39 - SEAT_HEIGHT, out, SPOT.sit, mh, nearestClearNode(x, z));
    }
    for (const [a, b] of PLANTER_EDGES) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
      const nx = uz, nz = -ux; // outward (south): rotate (ux, uz) to the right... check below
      const sgn = nz > 0 ? 1 : -1; // the plaza is south (+z)
      for (let u = 0.6; u < L - 0.4; u += 1.0) {
        const x = a[0] + ux * u + nx * sgn * 0.04, z = a[1] + uz * u + nz * sgn * 0.04;
        addSpot(x, z, PLANTER_RIM - SEAT_HEIGHT, headingTo(nx * sgn, nz * sgn), SPOT.sit, mh, nearestClearNode(x, z));
      }
    }
    // a few standing on the steps
    for (const u of [2.6, 13.4]) {
      const x = STEP_A[0] + STEP_U[0] * u + STEP_N[0] * -0.35, z = STEP_A[1] + STEP_U[1] * u + STEP_N[1] * -0.35;
      if (collision.isFree(x, z, 0.3)) addSpot(x, z, 0.13, out + 0.4, SPOT.stand, mh, nearestClearNode(x, z));
    }
  }

  // dorm fronts: a few standing outside, talking or on the phone (day and night): points along
  // the walking lines near the building, stepped a little toward it
  hotspots.forEach((hs, hi) => {
    if (hs.kind !== 'dorm') return;
    const pts = [];
    for (const e of edgesNear(hs.x, hs.z, hs.r)) {
      if (e.kind === 'crossing') continue;
      const ax = nX[e.a], az = nZ[e.a], ex = nX[e.b] - ax, ez = nZ[e.b] - az, L = Math.hypot(ex, ez);
      for (let d = 2; d < L - 2; d += 5) {
        const x0 = ax + ex * d / L, z0 = az + ez * d / L;
        if (Math.hypot(x0 - hs.x, z0 - hs.z) > hs.r || collision.clearance(x0, z0, 0, 1.8, 8) > 6) continue;
        for (const side of [1, -1]) {
          const x = x0 - ez / L * side * 1.3, z = z0 + ex / L * side * 1.3;
          if (collision.clearance(x, z, 0, 1.8, 8) < collision.clearance(x0, z0, 0, 1.8, 8) && collision.isFree(x, z, 0.4) && laneClear(x, z) > 1 && bikeClear(x, z) > 1.2) { pts.push([x, z, e.a]); break; }
        }
      }
    }
    const chosen = [];
    for (let k = 0; k < pts.length && chosen.length < 8; k++) {
      const p = pts[Math.floor(hashU(hi, k) * pts.length)];
      if (chosen.some((c) => Math.hypot(c[0] - p[0], c[1] - p[1]) < 5)) continue;
      chosen.push(p);
      addSpot(p[0], p[1], groundY(p[0], p[1]), hashU(k, hi) * 6.28, SPOT.stand, hi, nearestClearNode(p[0], p[1]));
    }
  });

  // ---- the student union plaza: benches and a field of bike racks --------------------------------
  const benches = [], racks = [], docks = [], parked = [];
  const uh = hotOf('union');
  if (uh >= 0) {
    const p = hotspots[uh];
    const near = edgesNear(p.x, p.z, p.r + 10);
    const rh = mainHeading(p.x, p.z);
    const ok = (x, z, r, walkGap) => collision.isFree(x, z, r) && laneClear(x, z) > 2 && bikeClear(x, z) > 1.8 && edgeDist(x, z, near) > walkGap && railClear(x, z) > 8;
    // benches: on a ring around the middle, facing in
    const cand = [];
    for (let a = 0; a < 48; a++) for (const rr of [0.35, 0.5, 0.65]) {
      const ang = (a / 48) * 2 * Math.PI, x = p.x + Math.cos(ang) * p.r * rr, z = p.z + Math.sin(ang) * p.r * rr;
      if (ok(x, z, 1.25, 1.8)) cand.push([x, z, Math.abs(rr - 0.5) + hashU(a, rr * 100) * 0.2]);
    }
    cand.sort((a, b) => a[2] - b[2]);
    for (const [x, z] of cand) {
      if (benches.length >= 7) break;
      if (benches.some((b) => Math.hypot(b.x - x, b.z - z) < 4.5)) continue;
      // face the plaza centre, snapped to the street grid so the row reads as laid out
      let h = headingTo(p.x - x, p.z - z);
      const k = Math.round((h - rh) / (Math.PI / 2)); h = rh + k * (Math.PI / 2);
      benches.push({ x, z, h });
    }
    for (const b of benches) for (const off of [-0.45, 0.45]) {
      const c = Math.cos(b.h), s = Math.sin(b.h);
      // the seat's front edge: 0.22 m in front of the bench centre line
      const x = b.x + c * off - s * 0.22, z = b.z - s * off - c * 0.22;
      addSpot(x, z, 0, b.h, SPOT.sit, uh, nearestClearNode(x, z));
    }
    // racks: rows along the street, 0.9 m apart, rows 2.6 m apart
    const c = Math.cos(rh), s = Math.sin(rh); // right = (c, -s), forward = (-s, -c)
    const cells = [];
    for (let v = -p.r; v <= p.r; v += 2.6) for (let u = -p.r; u <= p.r; u += 0.9) {
      const x = p.x + c * v - s * u, z = p.z - s * v - c * u;
      if (Math.hypot(x - p.x, z - p.z) > p.r + 4) continue;
      if (benches.some((b) => Math.hypot(b.x - x, b.z - z) < 2.6)) continue;
      if (!ok(x, z, 1.0, 1.7)) continue;
      cells.push({ x, z, v, u });
    }
    // keep whole runs: a cell counts if a neighbour in its row is also free
    for (const cl of cells) {
      const run = cells.filter((o) => o.v === cl.v && Math.abs(o.u - cl.u) < 1.0).length;
      if (run >= 2 && racks.length < 34) racks.push({ x: cl.x, z: cl.z, h: rh + Math.PI / 2, union: true });
    }
  }

  // the dock row outside the dorm towers: a straight row along the street on the building side of
  // the cycle track, 18 docks a metre apart
  {
    const t = DORMS[0];
    const rh = mainHeading(t.x, t.z), c = Math.cos(rh), s = Math.sin(rh);
    const near = edgesNear(t.x, t.z, 40);
    let best = null;
    for (let v = -10; v <= 10; v += 0.25) {      // across the street (right of the lane heading)
      for (const u0 of [0, -6, 6, -12, 12]) {
        let good = 0;
        for (let k = 0; k < 18; k++) {
          const u = u0 + (k - 8.5) * 1.0;
          const x = t.x + c * v - s * u, z = t.z - s * v - c * u;
          if (collision.isFree(x, z, 1.0) && laneClear(x, z) > 1.5 && bikeClear(x, z) > 1.5 && edgeDist(x, z, near) > 1.0 && railClear(x, z) > 8) good++;
        }
        if (good === 18) {
          // nearest the kerb (the furniture zone), then nearest the towers' middle
          const x = t.x + c * v - s * u0, z = t.z - s * v - c * u0;
          const sc = laneClear(x, z) + Math.abs(u0) * 0.2;
          if (!best || sc < best.sc) best = { v, u0, sc };
        }
      }
    }
    if (best) {
      // each dock faces the road; its bike stands behind it, toward the buildings
      const x0 = t.x + c * best.v - s * best.u0, z0 = t.z - s * best.v - c * best.u0;
      const roadRight = laneClear(x0 + c, z0 - s) < laneClear(x0 - c, z0 + s);
      const h = roadRight ? rh - Math.PI / 2 : rh + Math.PI / 2;
      for (let k = 0; k < 18; k++) {
        const u = best.u0 + (k - 8.5) * 1.0;
        const x = t.x + c * best.v - s * u, z = t.z - s * best.v - c * u;
        docks.push({ x, z, h });
      }
    }
  }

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
        if (pts.every(([x, z]) => collision.isFree(x, z, 0.9) && laneClear(x, z) > 1.5 && bikeClear(x, z) > 1.4 && edgeDist(x, z, list) > 1.0 && railClear(x, z) > 8)) {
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
      parked.push({ x: d.x - f.x * 0.55, z: d.z - f.z * 0.55, h: d.h, color: 0xa8adb3, dock: true });
    });
  }

  // platform waiting spots: along both platforms of each stop, a little back from the edge
  for (const pl of platforms) {
    const st = layout.stops[pl.stop];
    const sh0 = st.shelter.s0, sh1 = st.shelter.s1;
    for (let s = pl.s0 + D.rampLength + 1.2, k = 0; s < pl.s1 - D.rampLength - 0.8; s += 1.35, k++) {
      const inShelter = s > sh0 - 0.4 && s < sh1 + 0.4;
      const d = D.platformEdge + 1.0 + hashU(k + pl.stop * 97, pl.side + 5) * (inShelter ? 0.9 : 1.6);
      layout.at(s, q);
      const nx = (q.ox / q.h) * pl.side, nz = (q.oz / q.h) * pl.side;
      const x = q.x + nx * (q.h + d), z = q.z + nz * (q.h + d);
      const y = groundY(x, z);
      if (!collision.isFree(x, z, 0.28)) continue;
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
  function plazaPoint(hi, rng, out) {
    const h = hotspots[hi];
    const near = plazaEdges[hi] ?? [];
    for (let k = 0; k < 12; k++) {
      const a = rng() * 2 * Math.PI, r = Math.sqrt(rng()) * h.r * 0.85;
      const x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r;
      if (!collision.isFree(x, z, 1.1) || laneClear(x, z) < 2.9 || bikeClear(x, z) < 2.5 || railClear(x, z) < 8 || edgeDist(x, z, near) < 1.6) continue;
      let clash = false;
      for (const b of benches) if (Math.hypot(b.x - x, b.z - z) < 2.2) clash = true;
      for (const r2 of racks) if (Math.hypot(r2.x - x, r2.z - z) < 1.8) clash = true;
      if (clash) continue;
      out.x = x; out.z = z;
      return out;
    }
    return null;
  }

  return { railSlack, banned, nearestClearNode, straightClear, roadEdge, roadClear, keepOffTracks, hotspots, nodeDay, nodeNight, frontage, onCrossing, spots, platforms, groundY, benches, racks, docks, parked, plazaPoint, isNearMain };
}

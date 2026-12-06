// The Green Line B branch on Commonwealth Avenue, as plain data: which ground.json rail lines it
// is, its centre line and chainage, the open cut at the tunnel portal, the five surface stops and
// their platforms, where the reservation fence runs and where it opens for a crossing, the
// overhead poles, and the thin walls the player cannot walk through. No three.js import, so the
// tools/ scripts (and a server, later) can run it under node.
//
// World frame (src/frame.js): metres, +x east, +y up, north is -z.
//
// CHAINAGE: everything along the line is placed by `s`, metres along the line's centre line
// (the midpoint between the two main tracks) measured WEST from the tunnel portal: s = 0 at the
// portal mouth, s = layout.length at the west edge of the map. Negative s is inside the tunnel.
// Outbound (westbound, toward Boston College) trains run toward +s on the north track; inbound
// (eastbound, toward Kenmore) toward -s on the south track (right-hand running).
//
// How the B branch is found in ground.json (whose rail entries carry no names or tags):
//   1. seeds: rail lines that run along the polyline through the five published stop positions,
//      i.e. at least 80% of their points (where they lie alongside that polyline) within 12 m
//      of it and running in its direction;
//   2. grow: rail lines that continue a selected one end to end (endpoints within 0.5 m) without
//      turning more than 35 degrees, repeated (this picks up the track west of Babcock Street to
//      the map edge, and the crossover at Packard's Corner);
//   3. the two main tracks are walked from the two east-most free ends (the portal) westward,
//      always taking the straightest continuation. What is selected but not on either main track
//      (the centre pocket track between BU East and Blandford Street, the crossover) is drawn as
//      extra track. The portal is where the two main tracks end in the east: OpenStreetMap stops
//      the surface rails where the line goes into tunnel.

import { toWorld, fromWorld } from './frame.js';

/** Published MBTA stop positions, east to west. `sign` is the plain-text name board. */
export const STOPS = [
  { id: 'blandford', name: 'Blandford Street', sign: 'Blandford Street', lnglat: [-71.100258, 42.349293] },
  { id: 'bu-east', name: 'Boston University East', sign: 'BU East', lnglat: [-71.103889, 42.349735] },
  { id: 'bu-central', name: 'Boston University Central', sign: 'BU Central', lnglat: [-71.106865, 42.350082] },
  { id: 'amory', name: 'Amory Street', sign: 'Amory Street', lnglat: [-71.114748, 42.350992] },
  { id: 'babcock', name: 'Babcock Street', sign: 'Babcock Street', lnglat: [-71.119924, 42.351616] },
];
/** Kenmore (underground): only used to check the portal lies between it and Blandford Street. */
export const KENMORE_LNGLAT = [-71.095169, 42.348949];

/** Dimensions in metres. Tune here. */
export const DIMS = {
  gauge: 1.435,
  sampleStep: 2,          // centre line resampling
  // open cut west of the portal: the track descends from street level to CUT_DEPTH at the mouth
  cutLength: 105,
  cutDepth: 6.0,
  cutWall: 2.3,           // inner face of the retaining wall, beyond each main track's centre
  parapetHeight: 1.0,     // concrete parapet above street level
  tunnelHalfWidth: 1.5,   // the mouth opening, beyond each main track's centre
  tunnelHeight: 5.8,      // above the floor at the mouth
  // track bed
  ballastTop: 0.10,
  ballastHalf: 1.6,       // flat top of the bed, beyond each main track's centre
  ballastToe: 2.2,        // where the shoulder meets the ground
  tieTop: 0.13,
  tieLength: 2.5,
  tieWidth: 0.24,
  tieSpacing: 0.75,
  railTop: 0.24,
  railHead: 0.07,
  // reservation
  fenceOffset: 2.4,       // beyond each main track's centre
  fenceHeight: 1.2,
  fencePostSpacing: 3,
  poleOffset: 2.05,
  poleSpacing: 30,
  poleHeight: 6.6,
  wireHeight: 5.4,        // contact wire above the rail
  messengerHeight: 6.2,
  // stops
  platformLength: 62,
  platformEdge: 1.45,     // platform face, from the track centre
  platformWidth: 3.0,
  platformHeight: 0.25,
  rampLength: 2.5,
  shelterLength: 9,       // three 3 m bays
  shelterDepth: 2.3,
  // collision
  fenceWallTop: 1.3,
  screenWallTop: 2.4,
};

// crossing features that do not cross at grade
const NOT_CROSSING_ROADS = new Set(['motorway', 'motorway_link']);
const GAP_MARGIN = 0.6;          // extra fence gap each side of a crossing, along the line
const PLATFORM_CLEAR = 2;        // platforms keep this clear of a crossing gap

// ---------------------------------------------------------------------------------------------
// small geometry helpers on flat [x, z, x, z, ...] arrays

const npts = (p) => p.length >> 1;

function polyLength(p) {
  let L = 0;
  for (let i = 0; i + 3 < p.length; i += 2) L += Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]);
  return L;
}

/** Points every `step` metres (and every original vertex) along a polyline. */
function resample(p, step) {
  const out = [p[0], p[1]];
  for (let i = 0; i + 3 < p.length; i += 2) {
    const L = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]);
    const n = Math.max(1, Math.ceil(L / step));
    for (let k = 1; k <= n; k++) out.push(p[i] + ((p[i + 2] - p[i]) * k) / n, p[i + 1] + ((p[i + 3] - p[i + 1]) * k) / n);
  }
  return out;
}

/** Closest point on polyline p to (x, z): { d, x, z, seg, t } */
function nearestOn(p, x, z) {
  let best = { d: Infinity, x: 0, z: 0, seg: 0, t: 0 };
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i], az = p[i + 1], ex = p[i + 2] - ax, ez = p[i + 3] - az;
    const L2 = ex * ex + ez * ez;
    let t = L2 > 0 ? ((x - ax) * ex + (z - az) * ez) / L2 : 0;
    t = Math.max(0, Math.min(1, t));
    const px = ax + ex * t, pz = az + ez * t;
    const d = Math.hypot(px - x, pz - z);
    if (d < best.d) best = { d, x: px, z: pz, seg: i >> 1, t };
  }
  return best;
}

/** Segment intersection: parameters [t, u] along a->b and c->d, or null. */
function segX(ax, az, bx, bz, cx, cz, dx, dz) {
  const rx = bx - ax, rz = bz - az, sx = dx - cx, sz = dz - cz;
  const den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((cx - ax) * sz - (cz - az) * sx) / den;
  const u = ((cx - ax) * rz - (cz - az) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null;
}

const endpoint = (p, which) => (which === 0 ? [p[0], p[1]] : [p[p.length - 2], p[p.length - 1]]);
/** Unit direction leaving the line at an end, into the line. */
function inward(p, which) {
  const n = npts(p);
  const [ax, az, bx, bz] = which === 0 ? [p[0], p[1], p[2], p[3]] : [p[n * 2 - 2], p[n * 2 - 1], p[n * 2 - 4], p[n * 2 - 3]];
  const L = Math.hypot(bx - ax, bz - az) || 1;
  return [(bx - ax) / L, (bz - az) / L];
}

// ---------------------------------------------------------------------------------------------
// 1. which rails

/**
 * Find the B branch among ground.json's rail lines.
 * @returns {{ ids: Set<number>, wb: number[], eb: number[], extras: number[],
 *   wbPts: number[], ebPts: number[], wbLayer: number[], wbLayerAt: Function }}
 */
export function identifyBBranch(ground) {
  const rails = ground.rails ?? [];
  const P = [];
  for (const st of STOPS) P.push(...toWorld(st.lnglat[0], st.lnglat[1]));
  // the stop polyline, east to west
  const pDir = (i) => { const L = Math.hypot(P[i * 2 + 2] - P[i * 2], P[i * 2 + 3] - P[i * 2 + 1]); return [(P[i * 2 + 2] - P[i * 2]) / L, (P[i * 2 + 3] - P[i * 2 + 1]) / L]; };

  const selected = new Set();
  rails.forEach((r, i) => {
    const pts = resample(r.pts, 2);
    let alongside = 0, close = 0;
    for (let k = 0; k + 1 < pts.length; k += 2) {
      const x = pts[k], z = pts[k + 1];
      // alongside: the projection onto the stop polyline is not clamped to its ends
      let best = null;
      for (let j = 0; j + 1 < STOPS.length; j++) {
        const ax = P[j * 2], az = P[j * 2 + 1];
        const [ux, uz] = pDir(j);
        const L = Math.hypot(P[j * 2 + 2] - ax, P[j * 2 + 3] - az);
        const t = (x - ax) * ux + (z - az) * uz;
        if (t < 0 || t > L) continue;
        const d = Math.abs((x - ax) * uz - (z - az) * ux);
        if (!best || d < best.d) best = { d, j };
      }
      if (!best) continue;
      alongside++;
      if (best.d > 12) continue;
      // and running the same way (either direction)
      const kk = Math.min(k, pts.length - 4);
      const sx = pts[kk + 2] - pts[kk], sz = pts[kk + 3] - pts[kk + 1], sl = Math.hypot(sx, sz) || 1;
      const [ux, uz] = pDir(best.j);
      if (Math.abs((sx * ux + sz * uz) / sl) > Math.cos((25 * Math.PI) / 180)) close++;
    }
    if (alongside >= 3 && close / alongside >= 0.8) selected.add(i);
  });

  // grow end to end
  const JOIN = 0.5, TURN = Math.cos((35 * Math.PI) / 180);
  const continues = (a, ea, b, eb) => {
    const [ax, az] = endpoint(rails[a].pts, ea), [bx, bz] = endpoint(rails[b].pts, eb);
    if (Math.hypot(ax - bx, az - bz) > JOIN) return false;
    const [ix, iz] = inward(rails[a].pts, ea), [jx, jz] = inward(rails[b].pts, eb);
    return -(ix * jx + iz * jz) > TURN; // leaving a at ea is -inward(a); entering b is inward(b)
  };
  for (let changed = true; changed;) {
    changed = false;
    for (const a of [...selected]) {
      for (let b = 0; b < rails.length; b++) {
        if (selected.has(b)) continue;
        if ([0, 1].some((ea) => [0, 1].some((eb) => continues(a, ea, b, eb)))) { selected.add(b); changed = true; }
      }
    }
  }

  // free ends (not joined to another selected rail); the two east-most are the portal
  const free = [];
  for (const a of selected) {
    for (const ea of [0, 1]) {
      const [x, z] = endpoint(rails[a].pts, ea);
      const joined = [...selected].some((b) => b !== a && [0, 1].some((eb) => { const [bx, bz] = endpoint(rails[b].pts, eb); return Math.hypot(bx - x, bz - z) <= JOIN; }));
      if (!joined) free.push({ a, ea, x, z });
    }
  }
  free.sort((p, q) => q.x - p.x);
  const used = new Set();
  const walk = (start) => {
    const chain = [];
    let a = start.a, ea = start.ea;
    for (;;) {
      used.add(a);
      chain.push({ id: a, reversed: ea === 1 });
      const eb = 1 - ea; // leave at the other end
      let next = null, bestDot = TURN;
      const [ox, oz] = inward(rails[a].pts, eb);
      for (const b of selected) {
        if (used.has(b)) continue;
        for (const e of [0, 1]) {
          const [x0, z0] = endpoint(rails[a].pts, eb), [x1, z1] = endpoint(rails[b].pts, e);
          if (Math.hypot(x1 - x0, z1 - z0) > JOIN) continue;
          const [ix, iz] = inward(rails[b].pts, e);
          const dot = -(ox * ix + oz * iz);
          if (dot > bestDot) { bestDot = dot; next = { a: b, ea: e }; }
        }
      }
      if (!next) break;
      a = next.a; ea = next.ea;
    }
    return chain;
  };
  if (free.length < 2) throw new Error('transit: B branch not found in ground.json');
  const chainA = walk(free[0]);
  const chainB = walk(free.find((f) => !used.has(f.a)) ?? free[1]);
  const flatten = (chain) => {
    const pts = [], layer = [];
    for (const { id, reversed } of chain) {
      const p = rails[id].pts;
      const n = npts(p);
      for (let k = 0; k < n; k++) {
        const i = reversed ? n - 1 - k : k;
        if (pts.length && k === 0) continue; // shared joint: it stays with the rail before
        pts.push(p[i * 2], p[i * 2 + 1]);
        layer.push(rails[id].l ?? 0);
      }
    }
    return { pts, layer }; // layer[k]: OSM layer of the segment ending at point k
  };
  const A = flatten(chainA), B = flatten(chainB);
  // right-hand running: heading west (-x), the outbound track is on the right, i.e. north (-z)
  const aNorth = A.pts[1] < B.pts[1];
  const wb = aNorth ? chainA : chainB, eb = aNorth ? chainB : chainA;
  const W = aNorth ? A : B, E = aNorth ? B : A;
  const onMain = new Set([...chainA, ...chainB].map((c) => c.id));
  return {
    ids: selected,
    wb: wb.map((c) => c.id),
    eb: eb.map((c) => c.id),
    extras: [...selected].filter((i) => !onMain.has(i)).sort((p, q) => p - q),
    wbPts: W.pts, ebPts: E.pts, wbLayer: W.layer,
  };
}

// ---------------------------------------------------------------------------------------------
// 2. the layout

/** Track bed height offset at chainage s: 0 on the street, down the open cut, level in the tunnel. */
export function profileY(s, D = DIMS) {
  if (s >= D.cutLength) return 0;
  if (s <= 0) return -D.cutDepth;
  const u = s / D.cutLength; // 0 at the mouth, 1 at the top
  return -D.cutDepth * (1 - u * u * (3 - 2 * u));
}

/**
 * Everything about the line that is not drawing: see the header comment.
 * @param ground parsed public/data/ground.json
 */
export function buildTransitLayout(ground, D = DIMS) {
  const id = identifyBBranch(ground);
  const step = D.sampleStep;

  // centre line: walk the outbound track every `step` m, pair each point with the nearest point
  // of the inbound track, take the midpoint
  const wbS = resample(id.wbPts, step);
  const raw = [];
  for (let k = 0; k + 1 < wbS.length; k += 2) {
    const x = wbS[k], z = wbS[k + 1];
    const e = nearestOn(id.ebPts, x, z);
    const w = nearestOn(id.wbPts, x, z);
    raw.push({ x: (x + e.x) / 2, z: (z + e.z) / 2, ox: (x - e.x) / 2, oz: (z - e.z) / 2, layer: id.wbLayer[Math.min(id.wbLayer.length - 1, w.seg + 1)] ?? 0 });
  }
  // resample the centre to exactly `step` m by chainage
  const cs = [0];
  for (let i = 1; i < raw.length; i++) cs.push(cs[i - 1] + Math.hypot(raw[i].x - raw[i - 1].x, raw[i].z - raw[i - 1].z));
  const length = cs[cs.length - 1];
  const N = Math.floor(length / step) + 1;
  const X = new Float64Array(N), Z = new Float64Array(N), OX = new Float64Array(N), OZ = new Float64Array(N), LAYER = new Int8Array(N);
  for (let i = 0, j = 0; i < N; i++) {
    const s = i * step;
    while (j + 2 < raw.length && cs[j + 1] < s) j++;
    const t = Math.max(0, Math.min(1, (s - cs[j]) / (cs[j + 1] - cs[j] || 1)));
    const a = raw[j], b = raw[j + 1];
    X[i] = a.x + (b.x - a.x) * t; Z[i] = a.z + (b.z - a.z) * t;
    OX[i] = a.ox + (b.ox - a.ox) * t; OZ[i] = a.oz + (b.oz - a.oz) * t;
    LAYER[i] = t < 0.5 ? a.layer : b.layer;
  }
  // smooth the half-separation a little (the pairing jitters where a track has a kink)
  const SM = 3, ox2 = new Float64Array(N), oz2 = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    let sx = 0, sz = 0, n = 0;
    for (let k = Math.max(0, i - SM); k <= Math.min(N - 1, i + SM); k++) { sx += OX[k]; sz += OZ[k]; n++; }
    ox2[i] = sx / n; oz2[i] = sz / n;
  }
  OX.set(ox2); OZ.set(oz2);

  /**
   * The centre line at chainage s (extrapolated straight beyond both ends):
   * { x, z, tx, tz (unit, toward +s), ox, oz (centre -> outbound track), h (half separation), layer }
   */
  function at(s, out = {}) {
    const f = s / step;
    const i = Math.max(0, Math.min(N - 2, Math.floor(f)));
    const t = f - i; // may be < 0 or > 1 beyond the ends: straight extrapolation
    const tc = Math.max(0, Math.min(1, t));
    let tx = X[i + 1] - X[i], tz = Z[i + 1] - Z[i];
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl; tz /= tl;
    out.x = X[i] + (X[i + 1] - X[i]) * t;
    out.z = Z[i] + (Z[i + 1] - Z[i]) * t;
    out.tx = tx; out.tz = tz;
    out.ox = OX[i] + (OX[i + 1] - OX[i]) * tc;
    out.oz = OZ[i] + (OZ[i + 1] - OZ[i]) * tc;
    out.h = Math.hypot(out.ox, out.oz);
    out.layer = LAYER[tc < 0.5 ? i : i + 1];
    out.y = profileY(s, D);
    return out;
  }

  /** Chainage of the centre-line point nearest (x, z). */
  function project(x, z) {
    let best = Infinity, bs = 0;
    for (let i = 0; i + 1 < N; i++) {
      const ax = X[i], az = Z[i], ex = X[i + 1] - ax, ez = Z[i + 1] - az;
      const L2 = ex * ex + ez * ez;
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L2));
      const d = Math.hypot(ax + ex * t - x, az + ez * t - z);
      if (d < best) { best = d; bs = (i + t) * step; }
    }
    return { s: bs, d: best };
  }

  // ---- crossings: roads and mapped paths that cross the line at grade --------------------------
  const crossings = [];
  const centre = [];
  for (let i = 0; i < N; i++) centre.push(X[i], Z[i]);
  // bounding boxes of chunks of the centre line, for a quick reject
  const CH = 20, chunks = [];
  for (let i = 0; i + 1 < N; i += CH) {
    const j = Math.min(N - 1, i + CH);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let k = i; k <= j; k++) { x0 = Math.min(x0, X[k]); x1 = Math.max(x1, X[k]); z0 = Math.min(z0, Z[k]); z1 = Math.max(z1, Z[k]); }
    chunks.push({ i, j, x0: x0 - 8, x1: x1 + 8, z0: z0 - 8, z1: z1 + 8 });
  }
  const consider = (f, kind) => {
    if (kind === 'road' && NOT_CROSSING_ROADS.has(f.k)) return;
    const p = f.pts, fl = f.l ?? 0;
    for (let k = 0; k + 3 < p.length; k += 2) {
      const ax = p[k], az = p[k + 1], bx = p[k + 2], bz = p[k + 3];
      const sx = bx - ax, sz = bz - az, sl = Math.hypot(sx, sz);
      if (sl < 1e-6) continue;
      for (const c of chunks) {
        if (Math.max(ax, bx) < c.x0 || Math.min(ax, bx) > c.x1 || Math.max(az, bz) < c.z0 || Math.min(az, bz) > c.z1) continue;
        for (let i = c.i; i < c.j; i++) {
          const hit = segX(X[i], Z[i], X[i + 1], Z[i + 1], ax, az, bx, bz);
          if (!hit) continue;
          const s = (i + hit[0]) * step;
          const q = at(s);
          if (q.layer !== fl) continue; // passes over or under
          const sin = Math.abs((sx * q.tz - sz * q.tx) / sl);
          if (sin < Math.sin((25 * Math.PI) / 180)) continue; // runs along the line, not across
          const half = Math.min(12, (f.w / 2) / sin) + GAP_MARGIN;
          crossings.push({ s0: s - half, s1: s + half, kind, k: f.k ?? null });
        }
      }
    }
  };
  for (const r of ground.roads ?? []) consider(r, 'road');
  for (const p of ground.paths ?? []) consider(p, 'path');
  crossings.sort((a, b) => a.s0 - b.s0);
  const gaps = [];
  for (const c of crossings) {
    const last = gaps[gaps.length - 1];
    if (last && c.s0 <= last.s1) { last.s1 = Math.max(last.s1, c.s1); last.kinds.add(c.kind); }
    else gaps.push({ s0: c.s0, s1: c.s1, kinds: new Set([c.kind]) });
  }
  const gapList = gaps.map((g) => ({ s0: g.s0, s1: g.s1, kinds: [...g.kinds] }));

  // ---- stops and platforms --------------------------------------------------------------------
  const stops = STOPS.map((st) => {
    const [x, z] = toWorld(st.lnglat[0], st.lnglat[1]);
    const { s: sc, d } = project(x, z);
    // the free stretch around the published position: between the nearest gaps and clear of the cut
    let lo = D.cutLength + 5, hi = length - 5;
    for (const g of gapList) {
      if (g.s1 <= sc) lo = Math.max(lo, g.s1 + PLATFORM_CLEAR);
      else if (g.s0 >= sc) hi = Math.min(hi, g.s0 - PLATFORM_CLEAR);
      else { // the stop point itself is in a gap: take the longer side
        if (sc - g.s0 > g.s1 - sc) hi = Math.min(hi, g.s0 - PLATFORM_CLEAR); else lo = Math.max(lo, g.s1 + PLATFORM_CLEAR);
      }
    }
    const len = Math.min(D.platformLength, hi - lo);
    let s0 = sc - len / 2;
    s0 = Math.max(lo, Math.min(hi - len, s0));
    const s1 = s0 + len;
    const mid = (s0 + s1) / 2;
    return {
      ...st, sPublished: sc, offLine: d, s0, s1, s: mid,
      shelter: { s0: mid - D.shelterLength / 2, s1: mid + D.shelterLength / 2 },
    };
  });

  // ---- fences between stops -------------------------------------------------------------------
  // from the top of the cut to where the line leaves the reservation in the west (the crossover
  // at Packard's Corner, where the tracks start running in the street), minus crossings and
  // platforms
  const lastStop = stops[stops.length - 1];
  let fenceEnd = length;
  for (const e of id.extras) {
    const p = ground.rails[e].pts;
    for (let k = 0; k + 1 < p.length; k += 2) {
      const s = project(p[k], p[k + 1]).s;
      if (s > lastStop.s1 + 20) fenceEnd = Math.min(fenceEnd, s - 5);
    }
  }
  const blocked = [...gapList.map((g) => [g.s0, g.s1]), ...stops.map((st) => [st.s0, st.s1])].sort((a, b) => a[0] - b[0]);
  const fenceRuns = [];
  let cur = D.cutLength;
  for (const [a, b] of blocked) {
    if (a > cur && a < fenceEnd) fenceRuns.push([cur, Math.min(a, fenceEnd)]);
    cur = Math.max(cur, b);
  }
  if (cur < fenceEnd) fenceRuns.push([cur, fenceEnd]);
  const fences = fenceRuns.filter(([a, b]) => b - a > 1);

  // ---- overhead poles -------------------------------------------------------------------------
  // one on each side every poleSpacing, nudged out of crossings and shelters. side +1: outbound
  // (north) track, -1: inbound.
  const inRanges = (s, ranges, pad) => ranges.some(([a, b]) => s > a - pad && s < b + pad);
  const avoid = [...gapList.map((g) => [g.s0, g.s1]), ...stops.map((st) => [st.shelter.s0, st.shelter.s1])];
  const poleS = [];
  for (let s = 8; s < length - 2; s += D.poleSpacing) {
    let best = null;
    for (const d of [0, 3, -3, 6, -6, 9, -9, 12, -12]) {
      const t = s + d;
      if (t < 4 || t > length - 2 || inRanges(t, avoid, 1)) continue;
      best = t; break;
    }
    if (best != null && (!poleS.length || best - poleS[poleS.length - 1] > 10)) poleS.push(best);
  }
  const onPlatform = (s) => stops.find((st) => s >= st.s0 && s <= st.s1) ?? null;
  const poles = [];
  for (const s of poleS) {
    for (const side of [1, -1]) {
      const pl = onPlatform(s);
      // on a platform the pole stands at its back edge
      const off = pl ? D.platformEdge + D.platformWidth - 0.25 : D.poleOffset;
      poles.push({ s, side, off, base: pl ? D.platformHeight : 0 });
    }
  }

  // ---- collision: platform back fences and shelter windscreens --------------------------------
  // Thin walls (world x/z segments). Nothing else on the line blocks walking: not the reservation
  // fence, not the poles, not the trains.
  const walls = [];
  const q = {};
  const sideAt = (s, side, off) => { at(s, q); return [q.x + (q.ox / (q.h || 1)) * side * (q.h + off), q.z + (q.oz / (q.h || 1)) * side * (q.h + off)]; };
  const wallAlong = (s0, s1, side, off, top, name) => {
    const n = Math.max(1, Math.ceil((s1 - s0) / 4));
    for (let k = 0; k < n; k++) {
      const [ax, az] = sideAt(s0 + ((s1 - s0) * k) / n, side, off);
      const [bx, bz] = sideAt(s0 + ((s1 - s0) * (k + 1)) / n, side, off);
      walls.push({ ax, az, bx, bz, base: 0, top, name });
    }
  };
  const backOff = D.platformEdge + D.platformWidth - 0.08;
  const screenOff = D.platformEdge + D.platformWidth - 0.45;
  for (const st of stops) {
    for (const side of [1, -1]) {
      wallAlong(st.s0 + D.rampLength, st.s1 - D.rampLength, side, backOff, D.fenceWallTop, `${st.id} back fence`);
      wallAlong(st.shelter.s0, st.shelter.s1, side, screenOff, D.screenWallTop, `${st.id} windscreen`);
      // end screens: from the back screen 1.4 m toward the track
      for (const s of [st.shelter.s0, st.shelter.s1]) {
        const [ax, az] = sideAt(s, side, screenOff), [bx, bz] = sideAt(s, side, screenOff - 1.4);
        walls.push({ ax, az, bx, bz, base: 0, top: D.screenWallTop, name: `${st.id} end screen` });
      }
    }
  }

  const portal = at(0);
  const [plng, plat] = fromWorld(portal.x, portal.z);

  return {
    D, length, step, at, project, profileY: (s) => profileY(s, D),
    centre: { X, Z, OX, OZ, N },
    rails: id,
    extras: id.extras.map((e) => ground.rails[e].pts),
    portal: { s: 0, x: portal.x, z: portal.z, lnglat: [plng, plat] },
    gaps: gapList,
    stops,
    fences,
    fenceEnd,
    poles,
    walls,
  };
}

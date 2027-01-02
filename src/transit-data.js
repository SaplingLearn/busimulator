// The Green Line B branch on Commonwealth Avenue, as plain data: which ground.json rail lines it
// is, its centre line and chainage, the open cut at the tunnel portal, the six surface stops and
// their platforms (each built to its own survey, STOP_DESIGN), where the reservation fence or
// barrier runs and where it opens for a crossing, the overhead poles, and the thin walls the
// player cannot walk through. No three.js import, so the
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

import { atOnce, eachOf } from './baked.js';
import { ROAD_Y, RAIL_DROP, RAIL_PAVING_Y, RESERVATION, CROSSING_END } from './surface-levels.js';
import { toWorld, fromWorld } from './frame.js';

/**
 * Published MBTA stop positions, east to west. `sign` is the plain-text name board. `seed`:
 * whether the stop's position helps find the line in ground.json (identifyBBranch); Packard's
 * Corner sits on the curve west of the Brighton Avenue junction, where a straight chord from
 * Babcock Street would leave the rails, so it does not.
 */
export const STOPS = [
  { id: 'blandford', name: 'Blandford Street', sign: 'Blandford Street', lnglat: [-71.100258, 42.349293] },
  { id: 'bu-east', name: 'Boston University East', sign: 'BU East', lnglat: [-71.103889, 42.349735] },
  { id: 'bu-central', name: 'Boston University Central', sign: 'BU Central', lnglat: [-71.106865, 42.350082] },
  { id: 'amory', name: 'Amory Street', sign: 'Amory Street', lnglat: [-71.114748, 42.350992] },
  { id: 'babcock', name: 'Babcock Street', sign: 'Babcock Street', lnglat: [-71.119924, 42.351616] },
  { id: 'packards', name: "Packard's Corner", sign: "Packard's Corner", lnglat: [-71.125031, 42.351967], seed: false },
];

/**
 * How each stop is built (refs/survey/b5/06-transit.md with its #58 correction, and
 * refs/survey/transit.json, which wins where they differ). Sides: +1 the outbound (north)
 * platform, -1 the inbound (south) one.
 *   length   wanted platform length, m (capped by the crossings either side)
 *   height   platform top above the bottom of the track bed, m. MBTA standard: top of rail + 8 in (railTop + 0.20);
 *            Blandford and Packard's Corner are "at or below top of rail"
 *   width    platform depth, m; ramp: length of the slope at each end (0: a kerb step, no ramp)
 *   back     what stands along the back of each platform: 'bar' black vertical-bar fence, 'barwall' the same
 *            on a low concrete wall, 'shrubs' a clipped row of rose bushes, 'pipe' pipe railing,
 *            'jersey' concrete barrier, null nothing (docs/streets/central.md section 3)
 *   floor    'asphalt' (black) or 'pavers' (grey concrete, running bond)
 *   edge     the 0.6 m yellow band: 'paint' on the asphalt, 'domes' tactile plates
 *   middle   the fence between the two tracks along the platforms, or null
 *   shelters [{ kind, side, at (m from the platform middle) | east (m from the top of the east
 *            ramp), length }]. kind: 'redgreen' the red-frame green-screen shelter, 'bus' a small
 *            bus-stop shelter, 'canopy' a simple open canopy, 'wavy' the long canopy with wavy
 *            panels, 'dome' the narrow black frame with two white domed roof sections
 *   sign     name board on the shelter at mid height, facing the track
 *   reach    per side, the ends one walks up to along the reservation, over a paved walk between the crossing and
 *            the ramp (WALK); the other end is shut: there is no room for a walk between the track and the lane
 * Unsurveyed details (colours at BU East, Amory, Babcock, Packard's; their fences) keep what was
 * built or use a neutral.
 */
export const STOP_DESIGN = {
  blandford: {
    // ~62.5 / 65.8 m (ESTIMATE): the cut and the Blandford St crossing leave about 57 m
    length: 62.5, height: 0.22, width: 3.0, ramp: 2.5, back: { 1: 'shrubs', [-1]: 'shrubs' },
    floor: 'asphalt', edge: 'paint', middle: 'chain',
    // two on each platform (photo 2019, aerial 2025)
    shelters: [[1, -4.7], [1, 17.3], [-1, -15.7], [-1, 6.3]].map(([side, at]) => ({ kind: 'bus', side, at, length: 4.2 })),
    endBarrier: true,  // a rusty pipe rail across the east end of each platform, up to the parapet's pier
    fenceTo: 90,       // the fence between the tracks goes on down the grade to here
    cabinet: true,     // tall stainless equipment cabinet at the east end of the outbound platform
    sign: false,       // "no signage showing the station name"
  },
  'bu-east': {
    length: 79.5, height: 0.44, width: 3.0, ramp: 5, back: { 1: 'bar', [-1]: 'bar' },
    shelters: [-9, 9].flatMap((at) => [1, -1].map((side) => ({ kind: 'canopy', side, at, length: 6 }))),
    lifts: true,       // a stored mobile lift (0.97 m) on each platform
    sign: true,
  },
  'bu-central': {
    length: 74.1, height: 0.44, width: 3.0, ramp: 5, back: { 1: 'barwall', [-1]: 'barwall' },
    floor: 'pavers', edge: 'domes', middle: 'greybar',
    shelters: [-10, 10].flatMap((at) => [1, -1].map((side) => ({ kind: 'redgreen', side, at, length: 9 }))),
    // wooden mini-high on the inbound platform, one car door long (3-4.5 m ESTIMATE: 3 m), deck at
    // the old high-floor door height, ramp up from the west
    miniHigh: { side: -1, east: 4.5, deck: 3, deckHeight: 1.12, ramp: 6 },
    sign: true,
  },
  amory: {
    length: 68.6, height: 0.44, width: 3.0, ramp: 5, back: { 1: 'bar', [-1]: 'bar' },
    floor: 'concrete', edge: 'domes', middle: 'tall',
    shelters: [1, -1].map((side) => ({ kind: 'wavy', side, at: 0, length: 45.7 })),
    reach: { 1: ['east', 'west'], [-1]: ['east'] }, // (ESTIMATE)
    sign: true,
  },
  babcock: {
    length: 68.6, height: 0.44, width: 3.0, ramp: 5, back: { 1: 'bar', [-1]: 'bar' },
    floor: 'concrete', edge: 'domes', middle: 'tall',
    shelters: [1, -1].map((side) => ({ kind: 'wavy', side, at: 0, length: 45.7 })),
    reach: { 1: ['west'], [-1]: ['east'] }, // (ESTIMATE)
    sign: true,
  },
  packards: {
    // two narrow low platforms (length NOT RESOLVED: what fits between the crossing and the map
    // edge); one shelter, inbound only; the only entrance from the south sidewalk at the east end
    length: 45, height: 0.22, width: 1.8, ramp: 0, back: { 1: null, [-1]: 'jersey' },
    shelters: [{ kind: 'dome', side: -1, east: 2.5, length: 7 }],
    sign: false,       // NOT RESOLVED
  },
};

/**
 * The edge of the reservation, by stretch, east to west (docs/streets/central.md section 3, west.md section 1). from, to: names
 * worked out from the layout (`where` in buildTransitLayout). fence: what stands FENCE_OFFSET beyond the track, on
 * both sides or { 1: outbound, [-1]: inbound }; guard: a weathered guard rail in front of it; verge: what covers the ground
 * from the fence to the road's kerb (null: bare paving); middle: the fence between the two tracks.
 * short: so many metres sooner it ends on that side (the left lane swings over the tracks before the crossing proper).
 * An island between two crossings shorter than ISLAND has no fence, only its kerb; nor has a piece shorter than STUB
 * (between a platform's end and the crossing beside it).
 */
export const EDGE_STRETCHES = [
  { from: 'mouth', to: 'cut', fence: null, verge: 'mulch', middle: null }, // outside the parapets of the cut
  { from: 'cut', to: 'bu-east', fence: 'rust', guard: true, verge: 'grass', middle: null },
  { from: 'bu-east', to: 'bu-central', fence: 'picket', verge: 'grass', middle: null },
  { from: 'bu-central', to: 'campusEnd', fence: 'greypicket', verge: 'grass', middle: null },
  { from: 'campusEnd', to: 'bridge', fence: { 1: null, [-1]: 'black' }, verge: null, middle: null },
  { from: 'bridge', to: 'fenceEnd', fence: null, verge: 'ballast', middle: 'tall' },
  { from: 'fenceEnd', to: 'lastCrossing', fence: 'jersey', verge: null, middle: null, short: { 1: 11 } },
  { from: 'lastCrossing', to: 'end', fence: { 1: null, [-1]: 'jersey' }, verge: null, middle: null },
];
const ISLAND = 12, STUB = 6;
/** The walk along the reservation up to a platform (STOP_DESIGN reach): the fence between it and the track; `from`: metres beyond the track where the paving starts. */
export const WALK = { fence: 'black', from: 2.3 };
/** Heights, m, and how each fence is made: pickets every `pitch`, `bar` wide, rails, a post every `post`. */
export const FENCES = {
  rust: { height: 1.35, post: 2.4, pitch: 0.125, bar: 0.02, rails: [0.12, 1.22] },
  black: { height: 1.15, post: 2.4, pitch: 0.12, bar: 0.018, rails: [0.12, 1.08] },
  picket: { height: 1.1, post: 2.4, pitch: 0.11, bar: 0.013, rails: [0.14, 0.98] },
  greypicket: { height: 1.1, post: 2.4, pitch: 0.11, bar: 0.013, rails: [0.14, 0.98] },
  greybar: { height: 1.1, post: 2.0, pitch: 0.12, bar: 0.018, rails: [0.12, 1.06] },
  tall: { height: 1.83, post: 2.4, pitch: 0.125, bar: 0.018, rails: [0.16, 1.66] },
  chain: { height: 1.15, post: 2.5, pitch: 0, bar: 0, rails: [0.06, 1.13] },
};
/** Weathered guard rail in front of the rust-brown fence: metres beyond the track, top of the beam. */
export const GUARD = { offset: 3.05, top: 0.7, beam: 0.31, post: 1.9 };

/** The middle between the tracks past the map's west edge (© OpenStreetMap contributors, as in ground.json), so that the line does not end where the map does. */
const OUTSIDE = [-1502.4, -157.7, -1550.1, -119.2, -1567.4, -107.3, -1585.3, -96.4, -1605.7, -85.9, -1628.3, -76.9, -1646.4, -71.3, -1667.8, -66.9, -1688.2, -64.1, -1714.8, -62.6, -1726.7, -62.7, -1739.4, -63.7,
  -1821.9, -75.1, -1836, -76.4, -1853.4, -76.4, -1867.4, -75.1, -1881.5, -72, -1895.6, -67.7, -1909, -62, -1933.1, -48.1, -1991.9, -9.9, -2272.4, 170.3];
/** m past the edge over which the bed rises from the trough to the open ground, and how high it lies there. */
const RISE = { over: 60, y: -0.02 };

/** Kenmore (underground): only used to check the portal lies between it and Blandford Street. */
export const KENMORE_LNGLAT = [-71.095169, 42.348949];

/** Dimensions in metres. Tune here. */
export const DIMS = {
  gauge: 1.435,
  sampleStep: 2,          // centre line resampling
  // open cut west of the portal: the track descends from street level to cutDepth at the mouth
  cutLength: 105,
  cutDepth: 5.45,         // the bed at the mouth, below the sidewalk: 5.2 m under the road (lidar 2021)
  cutCurve: 4,            // the vertical curve at each end of the even 4.9 % grade between
  cutWall: 2.3,           // inner face of the retaining wall, beyond each main track's centre
  parapetHeight: 1.6,     // solid concrete parapet above the sidewalk, no rail on it (src/trolley-cut.js)
  tunnelHalfWidth: 2.2,   // the one arch over both tracks, beyond each main track's centre: nearly wall to wall
  tunnelHeight: 4.8,      // its crown above the bed (ESTIMATE, +-0.3)
  poleOutside: 2.85,      // the poles beside the cut stand behind the parapet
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
  poleOffset: 2.05,
  poleSpacing: 30,
  poleHeight: 6.6,
  wireHeight: 5.4,        // contact wire above the rail
  messengerHeight: 6.2,
  wireDrop: { from: 35, to: 4, contact: 4.2, messenger: 4.33 }, // both come down on the way to the tunnel to pass under the arch (ESTIMATE)
  // stops
  // (defaults: the standard raised platform; each stop's own numbers are in STOP_DESIGN and on
  // the layout's stops as st.length, st.height, st.width, st.ramp)
  platformLength: 62,
  platformEdge: 1.45,     // platform face, from the track centre
  platformWidth: 3.0,
  platformHeight: 0.44,   // top of rail + 8 in
  rampLength: 5,
  shelterLength: 9,       // three 3 m bays (the red / green shelter)
  shelterDepth: 2.3,
  jerseyHeight: 0.81,     // 32 in
  jerseyBase: 0.61,       // 24 in
  pipeRailHeight: 1.07,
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
export const identifyBBranch = (ground) => atOnce(branchSteps(ground));
function* branchSteps(ground) {
  const rails = ground.rails ?? [];
  const SEEDS = STOPS.filter((st) => st.seed !== false);
  const P = [];
  for (const st of SEEDS) P.push(...toWorld(st.lnglat[0], st.lnglat[1]));
  // the stop polyline, east to west
  const pDir = (i) => { const L = Math.hypot(P[i * 2 + 2] - P[i * 2], P[i * 2 + 3] - P[i * 2 + 1]); return [(P[i * 2 + 2] - P[i * 2]) / L, (P[i * 2 + 3] - P[i * 2 + 1]) / L]; };

  const selected = new Set();
  for (const [i, r] of rails.entries()) {
    yield; // a frame may pass here (src/baked.js inSteps)
    const pts = resample(r.pts, 2);
    let alongside = 0, close = 0;
    for (let k = 0; k + 1 < pts.length; k += 2) {
      const x = pts[k], z = pts[k + 1];
      // alongside: the projection onto the stop polyline is not clamped to its ends
      let best = null;
      for (let j = 0; j + 1 < SEEDS.length; j++) {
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
  }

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
      yield;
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

/**
 * Where trains must run at the restricted speed (src/transit-schedule.js SERVICE.slow): every
 * crossing gap and the full length of every platform, merged, rounded to 0.1 m. The schedule
 * widens them by half a train so the whole train is slow while any part of it is inside.
 */
export function slowZones(gaps, stops) {
  const z = [...gaps.map((g) => [g.s0, g.s1]), ...stops.map((st) => [st.s0, st.s1])].sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const [a, b] of z) {
    const last = out[out.length - 1];
    if (last && a <= last[1] + 0.5) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out.map(([a, b]) => [Math.round(a * 10) / 10, Math.round(b * 10) / 10]);
}

/**
 * Track bed height at chainage s: every height in DIMS counts from it. On the street it is RAIL_DROP
 * under the sidewalk, so that the rail heads lie 0.05 m above the carriageway;
 * then down the open cut, level in the tunnel.
 */
export function profileY(s, D = DIMS) {
  if (s >= D.cutLength) return -RAIL_DROP;
  if (s <= 0) return -D.cutDepth;
  // an even grade with a short vertical curve at either end
  const c = D.cutCurve, L = D.cutLength, d = D.cutDepth, g = (d - RAIL_DROP) / (L - c);
  if (s < c) return -d + (g * s * s) / (2 * c);
  return s < L - c ? -d + g * (s - c / 2) : -RAIL_DROP - (g * (L - s) ** 2) / (2 * c);
}
/** The contact wire (or the messenger above it) above the rail heads at chainage s. */
export function wireHeight(s, messenger = false, D = DIMS) {
  const W = D.wireDrop, t = Math.max(0, Math.min(1, (W.from - s) / (W.from - W.to))), h = messenger ? D.messengerHeight : D.wireHeight;
  return h + ((messenger ? W.messenger : W.contact) - h) * t;
}

/**
 * Everything about the line that is not drawing: see the header comment.
 * @param ground parsed public/data/ground.json
 */
export const buildTransitLayout = (ground, D) => atOnce(layoutSteps(ground, D));
/** The same, for inSteps() (src/baked.js). */
export function* layoutSteps(ground, D = DIMS) {
  const id = yield* branchSteps(ground);
  const step = D.sampleStep;

  // centre line: walk the outbound track every `step` m, pair each point with the nearest point
  // of the inbound track, take the midpoint
  const wbS = resample(id.wbPts, step);
  const raw = [];
  for (let k = 0; k + 1 < wbS.length; k += 2) {
    if (k % 64 === 0) yield;
    const x = wbS[k], z = wbS[k + 1];
    const e = nearestOn(id.ebPts, x, z);
    const w = nearestOn(id.wbPts, x, z);
    raw.push({ x: (x + e.x) / 2, z: (z + e.z) / 2, ox: (x - e.x) / 2, oz: (z - e.z) / 2, layer: id.wbLayer[Math.min(id.wbLayer.length - 1, w.seg + 1)] ?? 0 });
  }
  const last = raw[raw.length - 1], hOut = Math.hypot(last.ox, last.oz);
  for (let k = 0, [x, z] = [last.x, last.z], sg = Math.sign((last.x - raw[raw.length - 3].x) * last.oz - (last.z - raw[raw.length - 3].z) * last.ox); k < OUTSIDE.length; k += 2) {
    const ex = OUTSIDE[k] - x, ez = OUTSIDE[k + 1] - z, l = Math.hypot(ex, ez); x += ex; z += ez;
    raw.push({ x, z, ox: (-ez / l) * sg * hOut, oz: (ex / l) * sg * hOut, layer: 0 });
  }
  // resample the centre to exactly `step` m by chainage
  const onMap = raw.length - OUTSIDE.length / 2, cs = [0];
  for (let i = 1; i < raw.length; i++) cs.push(cs[i - 1] + Math.hypot(raw[i].x - raw[i - 1].x, raw[i].z - raw[i - 1].z));
  // N samples on the map, ALL with the piece outside it
  const length = cs[onMap - 1], N = Math.floor(length / step) + 1, ALL = Math.floor(cs[cs.length - 1] / step) + 1, outside = (ALL - 1) * step;
  const X = new Float64Array(ALL), Z = new Float64Array(ALL), OX = new Float64Array(ALL), OZ = new Float64Array(ALL), LAYER = new Int8Array(ALL);
  for (let i = 0, j = 0; i < ALL; i++) {
    const s = i * step;
    while (j + 2 < raw.length && cs[j + 1] < s) j++;
    const t = Math.max(0, Math.min(1, (s - cs[j]) / (cs[j + 1] - cs[j] || 1)));
    const a = raw[j], b = raw[j + 1];
    X[i] = a.x + (b.x - a.x) * t; Z[i] = a.z + (b.z - a.z) * t;
    OX[i] = a.ox + (b.ox - a.ox) * t; OZ[i] = a.oz + (b.oz - a.oz) * t;
    LAYER[i] = t < 0.5 ? a.layer : b.layer;
  }
  // smooth the half-separation a little (the pairing jitters where a track has a kink)
  const SM = 3, ox2 = new Float64Array(ALL), oz2 = new Float64Array(ALL);
  for (let i = 0; i < ALL; i++) {
    let sx = 0, sz = 0, n = 0;
    for (let k = Math.max(0, i - SM); k <= Math.min(ALL - 1, i + SM); k++) { sx += OX[k]; sz += OZ[k]; n++; }
    ox2[i] = sx / n; oz2[i] = sz / n;
  }
  OX.set(ox2); OZ.set(oz2);
  // the map draws a bend with a few corners: round them, rails and wires do not turn on the spot (a straight stretch
  // stays where it is; the bend at Packard's Corner moves in by up to 0.3 m)
  const ROUND = 5;
  for (const V of [X, Z, OX, OZ]) {
    const w = Float64Array.from(V);
    for (let i = 1; i + 1 < ALL; i++) {
      const r = Math.min(ROUND, i, ALL - 1 - i); let sum = 0, n = 0;
      for (let k = -r; k <= r; k++) { const c = r + 1 - Math.abs(k); sum += w[i + k] * c; n += c; }
      V[i] = sum / n;
    }
  }

  /** The bed: profileY(), and past the map's edge up on to the open ground. */
  const heightAt = (s) => { if (s <= length) return profileY(s, D); const u = Math.min(1, (s - length) / RISE.over); return -RAIL_DROP + (RISE.y + RAIL_DROP) * u * u * (3 - 2 * u); };

  /**
   * The centre line at chainage s (past `length` as far as `outside`, then and before 0 straight on):
   * { x, z, tx, tz (unit, toward +s), ox, oz (centre -> outbound track), h (half separation), layer }
   */
  function at(s, out = {}) {
    const f = s / step;
    const i = Math.max(0, Math.min(ALL - 2, Math.floor(f)));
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
    out.y = heightAt(s);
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
  yield* eachOf(ground.roads ?? [], 32, (r) => consider(r, 'road'));
  yield* eachOf(ground.paths ?? [], 32, (p) => consider(p, 'path'));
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
    const des = STOP_DESIGN[st.id] ?? {};
    // the free stretch around the published position: between the nearest gaps and clear of the
    // cut; at the west map edge the platform may run to within 2 m of it
    let lo = D.cutLength + 5, hi = length - 2;
    for (const g of gapList) {
      if (g.s1 <= sc) lo = Math.max(lo, g.s1 + PLATFORM_CLEAR);
      else if (g.s0 >= sc) hi = Math.min(hi, g.s0 - PLATFORM_CLEAR);
      else { // the stop point itself is in a gap: take the longer side
        if (sc - g.s0 > g.s1 - sc) hi = Math.min(hi, g.s0 - PLATFORM_CLEAR); else lo = Math.max(lo, g.s1 + PLATFORM_CLEAR);
      }
    }
    const len = Math.min(des.length ?? D.platformLength, hi - lo);
    let s0 = sc - len / 2;
    s0 = Math.max(lo, Math.min(hi - len, s0));
    const s1 = s0 + len;
    const mid = (s0 + s1) / 2;
    const ramp = des.ramp ?? D.rampLength;
    const shelters = (des.shelters ?? []).map((sh) => {
      const c = sh.east != null ? s0 + ramp + sh.east + sh.length / 2 : mid + (sh.at ?? 0);
      return { kind: sh.kind, side: sh.side, s0: c - sh.length / 2, s1: c + sh.length / 2 };
    });
    const shelter = shelters.length
      ? { s0: Math.min(...shelters.map((x) => x.s0)), s1: Math.max(...shelters.map((x) => x.s1)) }
      : { s0: mid, s1: mid };
    const mh = des.miniHigh;
    return {
      ...st, sPublished: sc, offLine: d, s0, s1, s: mid,
      height: des.height ?? D.platformHeight, width: des.width ?? D.platformWidth, ramp,
      back: des.back ? { 1: des.back[1] ?? null, [-1]: des.back[-1] ?? null } : { 1: 'bar', [-1]: 'bar' },
      shelter, shelters,
      miniHigh: mh ? { side: mh.side, s0: s0 + ramp + mh.east, s1: s0 + ramp + mh.east + mh.deck, rampEnd: s0 + ramp + mh.east + mh.deck + mh.ramp, deckHeight: mh.deckHeight } : null,
      floor: des.floor ?? 'asphalt', edge: des.edge ?? 'paint',
      endBarrier: !!des.endBarrier, cabinet: !!des.cabinet, lifts: !!des.lifts, sign: des.sign !== false, reach: des.reach ?? null,
    };
  });

  // ---- what separates the reservation from the roadway ----------------------------------------
  // EDGE_STRETCHES, from the top of the cut to the map's edge; fenceEnd is where the line leaves the
  // straight reservation in the west (the crossover east of Packard's Corner), from there jersey barriers;
  // both open at every crossing and stop at the platforms, whose own back treatment takes over
  // (at Packard's Corner the inbound platform's back is the same jersey barrier).
  yield;
  const lastStop = stops[stops.length - 1];
  let fenceEnd = length;
  const prevStop = stops.filter((st) => st.s1 < lastStop.s0 - 50).pop() ?? lastStop;
  for (const e of id.extras) {
    const p = ground.rails[e].pts;
    for (let k = 0; k + 1 < p.length; k += 2) {
      const s = project(p[k], p[k + 1]).s;
      if (s > prevStop.s1 + 20) fenceEnd = Math.min(fenceEnd, s - 5);
    }
  }
  const runsBetween = (from, to, blocks) => {
    const sorted = [...blocks].sort((p, r) => p[0] - r[0]);
    const out = [];
    let cur = from;
    for (const [a, b] of sorted) {
      if (a >= to) break; // (what lies beyond must not swallow the last run)
      if (a > cur) out.push([cur, a]);
      cur = Math.max(cur, b);
    }
    if (cur < to) out.push([cur, to]);
    return out.filter(([a, b]) => b - a > 1);
  };
  const gapBlocks = gapList.map((g) => [g.s0, g.s1]);
  const stopAt = Object.fromEntries(stops.map((st) => [st.id, (st.s0 + st.s1) / 2])), firstGap = (s, or) => gapList.find((g) => g.s0 > s)?.s0 ?? or;
  const where = {
    mouth: 0, cut: D.cutLength, ...stopAt, campusEnd: firstGap(stopAt['bu-central'], length),
    bridge: gapList.filter((g) => g.s1 < stops.find((st) => st.id === 'amory').s0 - 100).pop()?.s1 ?? 0, // the crossings at the bridge are the last ones well before Amory
    fenceEnd, lastCrossing: firstGap(fenceEnd, length), end: length,
  };
  // edges: every piece of the reservation's edge between the crossings, both sides; barriers: those with something on them;
  // middle: the runs of fence between the tracks
  const TIP = 3, edges = [], barriers = [], middle = [], blocks = [...gapBlocks, ...stops.map((x) => [x.s0, x.s1])];
  const both = (v, side) => (v && typeof v === 'object' ? v[side] : v) ?? null;
  for (const e of EDGE_STRETCHES) {
    for (const [s0, s1] of runsBetween(where[e.from], where[e.to], blocks)) {
      const between = (s, sg) => gapList.some((g) => Math.abs((sg > 0 ? g.s0 : g.s1) - s) < 0.01);
      const island = s1 - s0 < STUB || (s1 - s0 < ISLAND && between(s0, -1) && between(s1, 1));
      for (const side of [1, -1]) {
        const walk = stops.some((st) => st.reach && ((Math.abs(st.s0 - s1) < 0.01 && st.reach[side].includes('east')) || (Math.abs(st.s1 - s0) < 0.01 && st.reach[side].includes('west'))));
        const style = walk ? WALK.fence : island ? null : both(e.fence, side);
        const verge = walk ? 'walk' : island && s1 - s0 >= STUB ? null : e.verge, edge = { side, style, guard: !!e.guard && !island };
        // the tip of the median beside a crossing is paved: people wait there, and loose stone or grass would lie in the walk's way
        const a = verge && verge !== 'walk' && between(s0, -1) ? s0 + TIP : s0, b = verge && verge !== 'walk' && between(s1, 1) ? s1 - TIP : s1;
        if (b - a < TIP / 2) edges.push({ s0, s1, ...edge, verge: a > s0 || b < s1 ? null : verge });
        else for (const [p, q, v] of [[s0, a, null], [a, b, verge], [b, s1, null]]) if (q - p > 0.01) edges.push({ s0: p, s1: q, ...edge, verge: v });
        if (style) barriers.push({ s0, s1: Math.abs(s1 - where[e.to]) < 0.01 ? s1 - (e.short?.[side] ?? 0) : s1, side, kind: style === 'jersey' ? 'jersey' : 'fence', style, guard: !!e.guard });
      }
    }
    if (e.middle) for (const [s0, s1] of runsBetween(where[e.from], where[e.to], blocks)) if (s1 - s0 > ISLAND) middle.push({ s0, s1, style: e.middle });
  }
  for (const st of stops) if (STOP_DESIGN[st.id]?.middle) middle.push({ s0: STOP_DESIGN[st.id].fenceTo ?? st.s0, s1: st.s1, style: STOP_DESIGN[st.id].middle });
  middle.sort((a, b) => a.s0 - b.s0);
  for (let i = middle.length - 1; i > 0; i--) if (middle[i].style === middle[i - 1].style && middle[i].s0 - middle[i - 1].s1 < 0.01) { middle[i - 1].s1 = middle[i].s1; middle.splice(i, 1); }
  // the runs that are fenced on both sides
  const fences = barriers.filter((b) => b.kind === 'fence' && b.side === 1).map((b) => [b.s0, b.s1]);

  // ---- overhead poles -------------------------------------------------------------------------
  // one on each side every poleSpacing, nudged out of crossings and shelters. side +1: outbound
  // (north) track, -1: inbound.
  const inRanges = (s, ranges, pad) => ranges.some(([a, b]) => s > a - pad && s < b + pad);
  const avoid = [...gapList.map((g) => [g.s0, g.s1]), ...stops.flatMap((st) => st.shelters.map((x) => [x.s0, x.s1]))];
  const poleS = [];
  for (let s = 8; s < length - 2; s += D.poleSpacing) {
    let best = null;
    for (const d of [0, 3, -3, 6, -6, 9, -9, 12, -12]) {
      const t = s + d;
      if (t < 4 || t > length - 2 || inRanges(t, avoid, 1)) continue;
      best = t; break;
    }
    // (on an island hardly wider than its own foundation, rather than none for sixty metres)
    for (let d = 1; best == null && d < 13; d++) for (const t of [s + d, s - d]) if (best == null && t < length - 2 && !inRanges(t, avoid, 0.7)) best = t;
    if (best != null && (!poleS.length || best - poleS[poleS.length - 1] > 10)) poleS.push(best);
  }
  const outerPoles = []; // past the edge, drawn only
  for (let s = length + 22; s < outside - 30; s += D.poleSpacing) for (const side of [1, -1]) outerPoles.push({ s, side, off: D.poleOffset, base: 0 });
  const onPlatform = (s) => stops.find((st) => s >= st.s0 && s <= st.s1) ?? null;
  const poles = [];
  for (const s of poleS) {
    for (const side of [1, -1]) {
      const pl = onPlatform(s);
      // on a platform the pole stands at its back edge
      // (beside the cut behind its parapet, on the ground: no foundation of its own shows)
      const cut = s < D.cutLength, off = pl ? D.platformEdge + pl.width - 0.25 : cut ? D.poleOutside : D.poleOffset;
      poles.push({ s, side, off, base: pl ? pl.height : cut ? -profileY(s, D) : 0 });
    }
  }

  yield;
  // ---- collision ------------------------------------------------------------------------------
  // Thin walls (world x/z segments): the reservation fence and barrier (open at every crossing),
  // platform back fences / railings / barriers, the rail across Blandford's platform
  // ends, and shelter windscreens. Not the poles, not the trains.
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
  const wallAcross = (s, side, off0, off1, top, name) => {
    const [ax, az] = sideAt(s, side, off0), [bx, bz] = sideAt(s, side, off1);
    walls.push({ ax, az, bx, bz, base: 0, top, name });
  };
  for (const b of barriers) {
    const top = b.kind === 'jersey' ? D.jerseyHeight : FENCES[b.style].height;
    wallAlong(b.s0, b.s1, b.side, D.fenceOffset, top, b.kind === 'jersey' ? 'jersey barrier' : 'reservation fence');
    if (b.guard) wallAlong(b.s0 + 0.6, b.s1 - 0.6, b.side, GUARD.offset, GUARD.top, 'guard rail');
  }
  for (const m of middle) {
    const n = Math.max(1, Math.ceil((m.s1 - m.s0) / 4));
    for (let k = 0; k < n; k++) {
      const a = at(m.s0 + ((m.s1 - m.s0) * k) / n, {}), b = at(m.s0 + ((m.s1 - m.s0) * (k + 1)) / n, {});
      walls.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, base: 0, top: FENCES[m.style].height, name: 'fence between the tracks' });
    }
  }
  const backTop = { bar: D.fenceWallTop, barwall: D.fenceWallTop + 0.2, shrubs: 0.9, pipe: D.pipeRailHeight + 0.1, jersey: D.jerseyHeight };
  for (const st of stops) {
    const backOff = D.platformEdge + st.width - 0.08;
    const screenOff = D.platformEdge + st.width - 0.45;
    for (const side of [1, -1]) {
      const kind = st.back[side];
      if (kind) {
        // fences and railings leave the ramps open; a jersey barrier (no ramps there) runs the
        // whole length
        const r = kind === 'jersey' ? 0 : st.ramp;
        const off = kind === 'jersey' ? D.platformEdge + st.width + D.jerseyBase / 2 : backOff; // on the street behind
        wallAlong(st.s0 + r, st.s1 - r, side, off, backTop[kind] + (kind === 'jersey' ? 0 : st.height), `${st.id} back ${kind.startsWith('bar') ? 'fence' : kind}`);
      }
      // the end of a ramp: shut where no walk comes up to it, else only the piece beside the trough
      if (st.reach) for (const [end, s] of [['east', st.s0], ['west', st.s1]]) wallAcross(s, side, D.platformEdge, st.reach[side].includes(end) ? D.fenceOffset : backOff, FENCES[WALK.fence].height, `${st.id} ramp end`);
      if (st.endBarrier) wallAcross(st.s0 - 0.4, side, D.platformEdge, D.platformEdge + st.width, D.pipeRailHeight, `${st.id} end rail`);
    }
    for (const sh of st.shelters) {
      if (sh.kind !== 'redgreen' && sh.kind !== 'bus') continue; // the others have no windscreens
      const off = sh.kind === 'bus' ? D.platformEdge + st.width - 0.3 : screenOff;
      const depth = sh.kind === 'bus' ? 1.3 : 1.4;
      wallAlong(sh.s0, sh.s1, sh.side, off, D.screenWallTop + st.height, `${st.id} windscreen`);
      for (const s of [sh.s0, sh.s1]) wallAcross(s, sh.side, off, off - depth, D.screenWallTop + st.height, `${st.id} end screen`);
    }
  }

  const portal = at(0);
  const [plng, plat] = fromWorld(portal.x, portal.z);

  // ---- heights of the platforms, and the edges of the trough the track lies in -------------------
  // A ramp that comes down beside a crossing ends at the crossing's level, any other on the sidewalk's.
  const LOW = D.railTop; // a platform at or below the rail heads lies in the trough, behind a kerb
  for (const st of stops) {
    st.low = st.height <= LOW;
    const beside = (s, sg) => gapList.some((g) => (sg > 0 ? g.s0 - s : s - g.s1) > -0.1 && (sg > 0 ? g.s0 - s : s - g.s1) < 3.2);
    const top = st.height - RAIL_DROP;
    st.foot = [beside(st.s0, -1) ? ROAD_Y : Math.min(0, top), beside(st.s1, 1) ? ROAD_Y : Math.min(0, top)];
  }
  /** Height of stop st's platform at chainage s (world y), its ramps included. */
  const platformY = (st, s) => {
    const top = st.height - RAIL_DROP;
    if (!(st.ramp > 0)) return top;
    const a = Math.max(0, Math.min(1, (s - st.s0) / st.ramp)), b = Math.max(0, Math.min(1, (st.s1 - s) / st.ramp));
    return a < b ? st.foot[0] + (top - st.foot[0]) * a : st.foot[1] + (top - st.foot[1]) * b;
  };
  // where a ramp comes up through the sidewalk's level: below it the platform lies in the trough
  for (const st of stops) {
    const top = st.height - RAIL_DROP, at0 = (foot) => (foot < 0 && top > 0 ? st.ramp * (-foot / (top - foot)) : 0);
    st.up = [st.s0 + at0(st.foot[0]), st.s1 - at0(st.foot[1])];
  }
  /** Metres beyond the main tracks' centres to the edge of the trough at chainage s. */
  const bedEdge = (s) => {
    const st = stops.find((x) => s > x.s0 && s < x.s1);
    if (st) return st.low || s < st.up[0] || s > st.up[1] ? D.platformEdge + st.width : D.platformEdge;
    return s > fenceEnd ? RESERVATION.innerJersey : RESERVATION.inner;
  };

  /** How much higher than elsewhere the ballast lies at chainage s: it is banked up against the headers of the crossings. */
  const bedLift = (s) => {
    let d = Infinity; for (const g of gapList) d = Math.min(d, s < g.s0 ? g.s0 - s : Math.max(0, s - g.s1));
    return (RAIL_PAVING_Y + RAIL_DROP - 0.03 - D.ballastTop) * (1 - Math.max(0, Math.min(1, (d - CROSSING_END.head) / CROSSING_END.fall)));
  };

  return {
    D, length, outside, step, at, project, profileY: heightAt,
    centre: { X, Z, OX, OZ, N },
    rails: id,
    extras: id.extras.map((e) => ground.rails[e].pts),
    portal: { s: 0, x: portal.x, z: portal.z, lnglat: [plng, plat] },
    gaps: gapList,
    stops,
    fences,
    barriers, edges, middle,
    fenceEnd, platformY, bedEdge, bedLift,
    slow: slowZones(gapList, stops),
    poles, outerPoles,
    walls,
  };
}

/** The roofs of the shelters on the platforms, for who comes from above (src/flying-car.js): fn(x, z, half along, half across, lowest, top, heading). Shapes: src/transit.js. */
export function shelterRoofs(layout, fn) {
  const D = layout.D, q = {}; for (const st of layout.stops) for (const sh of st.shelters) {
    const back = D.platformEdge + st.width, [d0, d1, y0, y1, more] = sh.kind === 'redgreen' ? [back - D.shelterDepth - 0.75, back - 0.15, 2.72, 3.4, 0.3] : sh.kind === 'canopy' ? [back - 2.75, back - 0.15, 2.6, 3.1, 0] : sh.kind === 'wavy' ? [D.platformEdge + 0.3, back - 0.1, 2.5, 3.4, 0] : sh.kind === 'bus' ? [back - 1.85, back - 0.15, 2.2, 2.66, 0.1] : [back - 1.5, back - 0.2, 2.35, 2.95, 0];
    const n = Math.max(1, Math.round((sh.s1 - sh.s0) / 8)), l = (sh.s1 - sh.s0) / n; // (along a bend: in pieces)
    for (let k = 0; k < n; k++) { const s = sh.s0 + l * (k + 0.5), y = layout.platformY(st, s); layout.at(s, q); const nx = (q.ox / q.h) * sh.side, nz = (q.oz / q.h) * sh.side, d = q.h + (d0 + d1) / 2; fn(q.x + nx * d, q.z + nz * d, l / 2 + more, (d1 - d0) / 2, y + y0, y + y1, Math.atan2(-nz, nx)); }
  }
}

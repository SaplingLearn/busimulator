// Painted and paved surfaces that come from the road network rather than the base map: bike
// lanes and tracks, lane lines, stop lines, crossings, tactile pads, plaza paving.
//
// Contract: createMarkings(ctx) -> { update(dt, ctx), stats() }. Created after ctx.roadnet and
// ctx.signals exist (and after culling, which it hands its batch to with ctx.culling.manage).
//
// Everything is static, built once, flat, in vertex colours: one FlatBuilder (src/ground.js) per
// distance class, clipped to the ground's grid cells exactly like the painted ground
// (chunkFlat), all in ONE ChunkedBatch (one draw call). Like the ground it does not write depth:
// it is painted after the ground (renderOrder between the ground and the ground's depth plate),
// in triangle order inside a cell and far to near across cells, so it can never z-fight with
// the ground or with itself. The classes, bottom to top, each with its own distance band
// (MARKINGS_LOD; markings are small and stop well before the buildings do):
//   paving   plaza fields and banding, the Marsh Plaza seal disc, brick bands, cycle track
//            surfaces, the buffer strip, brick crossing surfaces
//   line     lane lines, edge lines, stop lines, crossing bars, bike lane lines, kerb lines,
//            seal ring, tree pits, brick course lines
//   symbol   bike symbols, tactile pads at signalised crossings
//
// What is drawn, and where it comes from (refs/survey/b5/CHANGE-PLAN.md (b), chunk 1, chunk 3,
// refs/survey/street-life-and-night.md, refs/survey/sidewalks.json):
//   - bikeways kind 'lane': two white lines 1.52 m apart and a white bike symbol every
//     BIKE_SYMBOL_EVERY m. No green anywhere (the survey reads none).
//   - bikeways kind 'track': the surface strip at sidewalk level with a pale granite kerb line on
//     the roadway side; red brick with charcoal bike symbols where `surface` is 'brick', dark
//     asphalt elsewhere (ESTIMATE in the survey). West of the BU Bridge also the outer kerb and
//     the 0.91 m raised buffer strip towards the parked cars.
//   - lanes: dashed white between same-direction lanes, solid yellow centre line on two-way
//     streets of the bigger classes, solid white parking line along Comm Ave's kerb lane where
//     no painted bike lane runs (it carries the line there), yellow dashed edge line along the
//     reservation side west of the BU Bridge (the survey's "yellow dashed edge lines", put on the
//     left edge, where US practice puts yellow), white stop lines at every signal or stop
//     controlled stop.
//   - crossings (roadnet.crossings, walk crossings of a roadway; the base map no longer draws
//     its own bars, see GROUND_OPTIONS.crossingBars): white ladder (bars plus two side rails);
//     the busy crossings at St Mary's St: red brick pattern edged with white stripes; brick-red
//     tactile pads at both kerbs of every signalised crossing.
//   - Marsh Plaza: warm grey-pink granite field with darker banding courses, a plain dark seal
//     disc with a pale ring on the chapel axis (no emblem, no lettering), the red brick band
//     between the field and the bollard row.
//   - the student union plaza: running-bond red brick.
//   - the north sidewalk along the student union block: red brick band with tree pits at the
//     street trees that stand in it.

import * as THREE from 'three';
import { FlatBuilder, chunkFlat, PALETTE, GROUND_OPTIONS } from './ground.js';
import { ChunkedBatch } from './chunks.js';
import { FANCY } from './look.js';
import { KIND, groundMaterial } from './street-surface.js';

// ---- Tunables ------------------------------------------------------------------------------
/** Distance bands, metres from the camera to the nearest point of a grid cell's box. */
export const MARKINGS_LOD = { paving: 600, line: 300, symbol: 150 };

export const MARKING_COLORS = {
  white: 0xe8e8e4,          // sidewalks.json crosswalk stripe
  yellow: 0xd9ad3c,
  granite: 0xbcbdbb,        // pale grey granite kerb
  trackAsphalt: 0x4a4c51,   // ESTIMATE: black asphalt between granite kerbs
  trackBrick: 0xa04c37,     // the red brick track at the student union block
  buffer: 0xc8c3b9,         // the raised buffer strip west of the bridge
  charcoal: 0x3a3a3d,       // bike symbols on brick
  brickBand: 0x9d4f3b,      // sidewalk brick band
  treePit: 0x594a3d,
  crossBrickA: 0xa2573f,    // terracotta brick pattern at St Mary's St
  crossBrickB: 0x955039,
  tactile: 0xb8470f,        // sidewalks.json: brick-red cast panels
  plazaGranite: 0xcdbdb2,   // Marsh Plaza: warm grey-pink pavers
  plazaBand: 0xa69388,      // ... and the darker banding course
  seal: 0x252527,
  sealRing: 0x9a958e,
  unionBrick: 0xa45b45,     // student union plaza, running bond
  unionCourse: 0x8b4a38,
  // Kenmore Square (ESTIMATE colours; the materials are READ): Hanover-style concrete pavers in
  // the junction, wire-cut red brick sidewalks with a darker soldier course at the kerb, and
  // crossings as paver paths in a contrasting pale buff
  kenmorePaver: 0x8c5646,
  kenmoreBrick: 0xa8604a,
  kenmoreSoldier: 0x8e4d3b,
  kenmoreCross: 0xcdc2aa,
  kenmoreCrossB: 0xbcb097,
  // "Grow Your Future" (2022), interwoven turf strips at the west end of the Booth Theatre plaza
  turfA: 0x6fa25a,
  turfB: 0x4f8446,

  patioPaver: 0xd0c8ba,     // Fox Fountain Patio: concrete pavers (material ESTIMATE: "hard terrace")
  patioJoint: 0xb1a898,
};

const Y = 0.08;                  // above every ground layer (crossings 0.055, raised paths 0.06)
const LINE_W = 0.12;             // painted line width
const BIKE_LANE_W = 1.52;        // painted bike lane (5 ft, READ)
const BIKE_SYMBOL_EVERY = 40;    // m along a painted lane (not in the survey: a modest spacing)
const BRICK_SYMBOL_EVERY = 25;
const TRACK_W = 1.52;            // the modest end of 1.52-1.98 m (survey #56)
const BUFFER_W = 0.91;           // raised buffer west of the bridge (READ)
const BRIDGE_S = 1048;           // BU Bridge chainage
const DIVIDER = [3, 9];          // dashed lane divider: 10 ft line, 30 ft gap
const EDGE_DASH = [3, 6];
const STOP_DEPTH = 0.45;
const BAR = [0.6, 0.6];          // crossing bar along the walk, gap
const RAIL_W = 0.3;              // ladder side rails
const TACTILE = [1.2, 0.6];      // pad width across the ramp, depth
const BIG_ROADS = new Set(['primary', 'secondary', 'tertiary', 'trunk', 'primary_link', 'secondary_link', 'tertiary_link', 'trunk_link']);

// Marsh Plaza in a frame along the bollard row (tools/make_building_models.py CHAPEL_BOLLARD_*:
// line (87.1, 23.2) -> (216.2, 2.7) local, offset 2 m north, span x 50..113; the chapel axis and
// front from its two planters, which collision.js records). World = O + t * E + v * N.
const MARSH = {
  O: [86.79, -25.18], E: [0.98795, 0.15689],   // N = left of E (north-ish)
  t: [-37.5, 26.2],          // the bollard span
  band: [0.3, 3.3],          // red brick band just inside the bollards (3 m: modest of 3-4.3 m)
  field: [3.3, 29.9],        // granite field to the chapel front
  axisT: -7.45,              // the chapel axis
  sealV: 16.0,               // the field's middle on the axis
  sealR: 0.9,                // 1.8 m across (modest of 1.8-2.4 m)
  bandEvery: 6, bandW: 0.4,  // banding course (spacing not in the survey: ESTIMATE)
};
const UNION_PLACE = [-68.2, -81.2];   // roadnet place 'plaza' at the student union (-71.10833, 42.35073)
const UNION_BAND_S = [780, 872];     // the student union block, north side (repo Street View)
// Kenmore Square paving (refs/survey/b5/11-second-pass-transit-and-street.md, READ: "intersection
// paving Hanover Prest Brick pavers; sidewalks wire-cut brick"; OPEN-ITEMS (b)1). World x, z.
// zone: the square between its cross streets, Brookline Ave / Beacon St to the east cross street
// (ESTIMATE extent); every sidewalk, footway and plaza inside it is brick and every crossing a
// paver path. box: the main junction's carriageway inside its crosswalks (convex; ESTIMATE).
const KENMORE = {
  zone: [[805, 60], [1036, 60], [1036, 168], [805, 168]],
  box: [[831, 102], [865, 104.5], [865, 145.5], [856, 151.5], [842, 151.5], [819, 141], [813, 128]],
  soldier: 0.3,              // the darker brick course along the kerb
};
// "Grow Your Future" (b5 09 item 29, READ: interwoven turf strips, west end of the 820 Booth
// plaza): a square of woven strips at the plaza's west end, square to the building's north face.
// Size, strip width and greens ESTIMATE.
const BOOTH_TURF = { c: [-414, -47.5], angle: 0.17, half: [3.2, 2.4], strip: 0.8, gap: 0.08 };

// The Fox Fountain Patio: the student union's rear room, facing BU Beach (b5 (b)4, chunk 3 READ:
// three separate rooms). Its floor is the base map's plaza polygon behind the union's low wing,
// found by the room's centre in src/people-places.js (UNION_ROOMS 'patio').
const PATIO_PLACE = [-74.5, -104];
const PATIO_JOINT = 1.5;             // paver joint grid, m (ESTIMATE)
// --------------------------------------------------------------------------------------------

export async function createMarkings(ctx) {
  const net = ctx.roadnet, ground = ctx.ground;
  if (!net || !ground?.data) return { update() {}, stats: () => 'markings: off' };
  const layout = ctx.transit?.layout ?? null;
  const t0 = performance.now();

  const P = new FlatBuilder(), L = new FlatBuilder(), S = new FlatBuilder();
  const col = {};
  for (const [k, v] of Object.entries(MARKING_COLORS)) col[k] = Object.assign(P.color(v), { kind: KIND[k] ?? 0 });
  const counts = { laneLines: 0, stopLines: 0, crossings: 0, brickCrossings: 0, tactile: 0, bikeLanes: 0, tracks: 0, bikeSymbols: 0 };

  const chain = (x, z) => (layout ? layout.project(x, z).s : -1);
  const o = { x: 0, z: 0, heading: 0 };

  // ---- 1. bike facility ----------------------------------------------------------------------
  for (const b of net.bikeways) {
    if (b.length < 2) continue;
    if (b.kind === 'lane') {
      line(L, b.pts, BIKE_LANE_W / 2, LINE_W, col.white);
      line(L, b.pts, -BIKE_LANE_W / 2, LINE_W, col.white);
      for (let s = 8; s < b.length - 4; s += BIKE_SYMBOL_EVERY) { net.sampleLane(b, s, o); bikeSymbol(S, o, 1, col.white); counts.bikeSymbols++; }
      counts.bikeLanes++;
    } else if (b.kind === 'track') {
      const brick = b.surface === 'brick';
      net.sampleLane(b, b.length / 2, o);
      const west = chain(o.x, o.z) >= BRIDGE_S;
      strip(P, b.pts, -TRACK_W / 2, TRACK_W / 2, brick ? col.trackBrick : col.trackAsphalt);
      if (west) strip(P, b.pts, TRACK_W / 2, TRACK_W / 2 + BUFFER_W, col.buffer);
      line(L, b.pts, TRACK_W / 2 + 0.075, 0.15, col.granite);                 // roadway-side kerb
      if (west) line(L, b.pts, -TRACK_W / 2 - 0.075, 0.15, col.granite);     // sidewalk-side kerb
      if (brick) for (let s = 6; s < b.length - 3; s += BRICK_SYMBOL_EVERY) { net.sampleLane(b, s, o); bikeSymbol(S, o, 0.8, col.charcoal); counts.bikeSymbols++; }
      counts.tracks++;
    }
  }

  // ---- 2. lane lines and stop lines ----------------------------------------------------------
  const byRoad = new Map();
  for (const l of net.lanes) {
    if (l.kind !== 'lane' || l.layer) continue;
    let r = byRoad.get(l.road);
    if (!r) byRoad.set(l.road, (r = { fwd: [], bwd: [] }));
    (l.dir > 0 ? r.fwd : r.bwd)[l.index] = l;
  }
  const nb = {};
  for (const r of byRoad.values()) {
    for (const side of [r.fwd, r.bwd]) {
      for (let i = 0; i + 1 < side.length; i++) {
        if (!side[i] || !side[i + 1]) continue;
        dashed(L, side[i].pts, side[i].width / 2, LINE_W, col.white, DIVIDER[0], DIVIDER[1]);
        counts.laneLines++;
      }
    }
    const top = r.fwd[r.fwd.length - 1];
    if (top && r.bwd.length && BIG_ROADS.has(top.cls) && !top.main) {
      line(L, top.pts, top.width / 2, LINE_W, col.yellow);
      counts.laneLines++;
    }
    for (const side of [r.fwd, r.bwd]) {
      const kerb = side[0], left = side[side.length - 1];
      if (!kerb || !kerb.main || kerb.cls !== 'primary') continue;
      // parking line: where no painted bike lane runs along this lane's right edge
      const pts = kerb.pts, n = pts.length >> 1;
      net.sampleLane(kerb, kerb.length / 2, o);
      const rx = Math.cos(o.heading), rz = -Math.sin(o.heading);
      const bk = net.nearestBikeway(o.x + rx * (kerb.width / 2 + 0.8), o.z + rz * (kerb.width / 2 + 0.8), nb);
      const painted = bk && bk.dist < 1.2 && net.bikeways[bk.bikeway]?.kind === 'lane';
      if (!painted && n >= 2) { line(L, pts, -kerb.width / 2, LINE_W, col.white); counts.laneLines++; }
      if (left && chain(o.x, o.z) > BRIDGE_S) { dashed(L, left.pts, left.width / 2, LINE_W, col.yellow, EDGE_DASH[0], EDGE_DASH[1]); counts.laneLines++; }
    }
  }
  for (const l of net.lanes) {
    if (l.kind !== 'lane' || l.layer || !l.stop) continue;
    if (l.stop.control !== 'signal' && l.stop.control !== 'stop') continue;
    net.sampleLane(l, Math.min(l.length, l.stop.s + STOP_DEPTH / 2 + 0.1), o);
    const ux = -Math.sin(o.heading), uz = -Math.cos(o.heading);
    rect(L, o.x, o.z, ux, uz, -STOP_DEPTH / 2, STOP_DEPTH / 2, -l.width / 2 + 0.05, l.width / 2 - 0.05, col.white);
    counts.stopLines++;
  }

  // ---- 3. crossings ------------------------------------------------------------------------
  const kenmoreZone = KENMORE.zone.flat(), kenmoreCrossings = [];
  for (const c of net.crossings) {
    if (!c.walk || c.rail || c.minor) continue;
    const ax = c.a[0], az = c.a[1], dx = c.b[0] - ax, dz = c.b[1] - az, len = Math.hypot(dx, dz);
    if (len < 2) continue;
    const ux = dx / len, uz = dz / len, w = c.width || 3;
    if (insideRing(kenmoreZone, (ax + c.b[0]) / 2, (az + c.b[1]) / 2)) {
      kenmoreCrossings.push({ ax, az, ux, uz, len, w });
    } else if (c.busy) {
      // terracotta brick pattern: alternating courses across the walk, white stripes along both edges
      const step = 0.5;
      for (let a = 0, k = 0; a < len; a += step, k++) rect(P, ax, az, ux, uz, a, Math.min(len, a + step), -w / 2, w / 2, k % 2 ? col.crossBrickB : col.crossBrickA);
      for (const sgn of [-1, 1]) rect(L, ax, az, ux, uz, 0, len, sgn * w / 2 - RAIL_W / 2, sgn * w / 2 + RAIL_W / 2, col.white);
      counts.brickCrossings++;
    } else {
      const trim = 0.3, period = BAR[0] + BAR[1];
      const nBars = Math.max(1, Math.floor((len - 2 * trim + BAR[1]) / period));
      const start = (len - (nBars * period - BAR[1])) / 2;
      for (let k = 0; k < nBars; k++) rect(L, ax, az, ux, uz, start + k * period, start + k * period + BAR[0], -w / 2 + RAIL_W, w / 2 - RAIL_W, col.white);
      for (const sgn of [-1, 1]) rect(L, ax, az, ux, uz, 0, len, sgn * w / 2 - RAIL_W, sgn * w / 2, col.white);
      counts.crossings++;
    }
    if (c.signal >= 0) {
      // at both kerbs, on the sidewalk side of the ramp
      rect(S, ax, az, ux, uz, -TACTILE[1] - 0.05, -0.05, -TACTILE[0] / 2, TACTILE[0] / 2, col.tactile);
      rect(S, ax, az, ux, uz, len + 0.05, len + 0.05 + TACTILE[1], -TACTILE[0] / 2, TACTILE[0] / 2, col.tactile);
      counts.tactile += 2;
    }
  }

  // ---- 4. plazas ---------------------------------------------------------------------------
  {
    const M = MARSH, E = M.E, N = [E[1], -E[0]];
    const at = (t, v) => [M.O[0] + E[0] * t + N[0] * v, M.O[1] + E[1] * t + N[1] * v];
    const box = (B, t0, t1, v0, v1, c) => {
      const p = [at(t0, v0), at(t1, v0), at(t1, v1), at(t0, v1)];
      B.quad(B.vert(p[0][0], Y, p[0][1], c), B.vert(p[1][0], Y, p[1][1], c), B.vert(p[2][0], Y, p[2][1], c), B.vert(p[3][0], Y, p[3][1], c));
    };
    box(P, M.t[0], M.t[1], M.band[0], M.band[1], col.brickBand);
    box(P, M.t[0], M.t[1], M.field[0], M.field[1], col.plazaGranite);
    const half = M.bandW / 2;
    for (let t = M.axisT + M.bandEvery / 2 - Math.ceil((M.axisT - M.t[0]) / M.bandEvery) * M.bandEvery; t < M.t[1]; t += M.bandEvery) {
      if (t - half > M.t[0]) box(P, t - half, t + half, M.field[0], M.field[1], col.plazaBand);
    }
    for (let v = M.sealV + M.bandEvery / 2 - Math.ceil((M.sealV - M.field[0]) / M.bandEvery) * M.bandEvery; v < M.field[1]; v += M.bandEvery) {
      if (v - half > M.field[0]) box(P, M.t[0], M.t[1], v - half, v + half, col.plazaBand);
    }
    const [sx, sz] = at(M.axisT, M.sealV);
    P.disc(sx, sz, M.sealR, Y, col.seal, 24);
    ring(L, sx, sz, M.sealR - 0.16, M.sealR - 0.08, 24, col.sealRing);
  }
  {
    // the student union plaza: the base map's plaza polygon at the union's place, in brick
    const poly = (ground.data.areas?.plaza ?? []).find((rings) => insideRing(rings[0], UNION_PLACE[0], UNION_PLACE[1] + 4)) ??
      (ground.data.areas?.plaza ?? []).find((rings) => insideRing(rings[0], UNION_PLACE[0], UNION_PLACE[1] + 12));
    if (poly) {
      P.polygon([poly[0]], Y, col.unionBrick);
      // running-bond courses along the avenue
      let ex = 1, ez = 0;
      if (layout) { const q = layout.at(chain(UNION_PLACE[0], UNION_PLACE[1]), {}); ex = q.tx; ez = q.tz; }
      const nx = ez, nz = -ex;
      const r = poly[0];
      let v0 = Infinity, v1 = -Infinity, t0 = Infinity, t1 = -Infinity;
      for (let i = 0; i < r.length; i += 2) {
        const t = r[i] * ex + r[i + 1] * ez, v = r[i] * nx + r[i + 1] * nz;
        t0 = Math.min(t0, t); t1 = Math.max(t1, t); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
      }
      for (let v = Math.ceil(v0) + 0.5; v < v1; v += 1.0) {
        const ax = ex * t0 + nx * v, az = ez * t0 + nz * v, bx = ex * t1 + nx * v, bz = ez * t1 + nz * v;
        for (const [s0, s1] of segmentInside(r, ax, az, bx, bz)) {
          const len = Math.hypot(bx - ax, bz - az);
          rect(L, ax, az, ex, ez, s0 * len, s1 * len, -0.03, 0.03, col.unionCourse);
        }
      }
    }
  }
  counts.kenmore = kenmorePaving(P, L, col, ground.data, kenmoreCrossings);
  {
    // the turf weave at the Booth Theatre plaza: over-under strips, the paving showing in the gaps
    const T = BOOTH_TURF, ca = Math.cos(T.angle), sa = Math.sin(T.angle);
    const ux = ca, uz = sa;            // along the building face (east-ish)
    const nU = Math.round((2 * T.half[0]) / T.strip), nV = Math.round((2 * T.half[1]) / T.strip);
    for (let i = 0; i < nU; i++) for (let j = 0; j < nV; j++) {
      const a0 = -T.half[0] + i * T.strip, b0 = -T.half[1] + j * T.strip;
      const over = (i + j) % 2 === 0;   // which strip is on top in this cell
      const g = T.gap;
      // the strip on top runs through the cell; the one under shows as two short stubs at its ends
      if (over) {
        rect(P, T.c[0], T.c[1], ux, uz, a0, a0 + T.strip, -(b0 + g), -(b0 + T.strip - g), col.turfA);
        rect(P, T.c[0], T.c[1], ux, uz, a0 + g, a0 + T.strip - g, -(b0), -(b0 + g), col.turfB);
        rect(P, T.c[0], T.c[1], ux, uz, a0 + g, a0 + T.strip - g, -(b0 + T.strip - g), -(b0 + T.strip), col.turfB);
      } else {
        rect(P, T.c[0], T.c[1], ux, uz, a0 + g, a0 + T.strip - g, -b0, -(b0 + T.strip), col.turfB);
        rect(P, T.c[0], T.c[1], ux, uz, a0, a0 + g, -(b0 + g), -(b0 + T.strip - g), col.turfA);
        rect(P, T.c[0], T.c[1], ux, uz, a0 + T.strip - g, a0 + T.strip, -(b0 + g), -(b0 + T.strip - g), col.turfA);
      }
    }
  }

  {
    // the Fox Fountain Patio as its own paved surface: concrete pavers on a joint grid square
    // to the avenue, over the plain plaza tint the base map gives the whole terrace
    const poly = (ground.data.areas?.plaza ?? []).find((rings) => insideRing(rings[0], PATIO_PLACE[0], PATIO_PLACE[1]));
    if (poly) transit_ground_patio(P, L, poly[0], layout ? layout.at(chain(PATIO_PLACE[0], PATIO_PLACE[1]), {}) : null, col);
  }
  if (layout) {
    // the north sidewalk along the student union block: brick band, tree pits at its trees
    const trees = ground.data.trees ?? [];
    for (const l of net.lanes) {
      if (l.kind !== 'lane' || !l.main || l.index !== 0 || l.layer || l.cls !== 'primary') continue;
      net.sampleLane(l, l.length / 2, o);
      const q = layout.project(o.x, o.z), at = layout.at(q.s, {});
      const north = (o.x - at.x) * at.ox + (o.z - at.z) * at.oz > 0;
      if (!north) continue;
      const kerbOff = kerbOffset(ground.data.roads, l, net, o);
      if (kerbOff === null) continue;
      const inner = kerbOff + 0.8, outer = inner + 1.5;
      // the stretch of this lane inside the block
      const [s0, s1] = laneRange(l, UNION_BAND_S[0], UNION_BAND_S[1], layout, net, o);
      if (s1 - s0 < 2) continue;
      const pts = subPolyline(l, s0, s1, net, o);
      strip(P, pts, -outer, -inner, col.brickBand);
      for (let i = 0; i < trees.length; i += 2) {
        const hit = net.nearestLane(trees[i], trees[i + 1], {}, (x) => x.id === l.id);
        if (!hit || hit.s < s0 || hit.s > s1) continue;
        if (hit.dist < inner - 0.4 || hit.dist > outer + 0.4) continue;
        net.sampleLane(l, hit.s, o);
        rect(L, trees[i], trees[i + 1], -Math.sin(o.heading), -Math.cos(o.heading), -0.6, 0.6, -0.6, 0.6, col.treePit);
      }
    }
  }

  // ---- build: clip to the ground's cells, one batch -------------------------------------------
  const parts = [];
  for (const [B, kind, far] of [[P, 'mk-paving', MARKINGS_LOD.paving], [L, 'mk-line', MARKINGS_LOD.line], [S, 'mk-symbol', MARKINGS_LOD.symbol]]) {
    if (!B.idx.length) continue;
    for (const piece of chunkFlat(B, ground.bounds)) parts.push({ geometry: piece.geometry, cell: piece.cell, kind, far });
  }
  if (FANCY) parts.reverse(); // symbols, then lines, then paving: the top first, as in the ground
  const material = FANCY ? groundMaterial('markings') : new THREE.MeshLambertMaterial({ vertexColors: true, depthWrite: false });
  material.name = 'markings';
  const batch = new ChunkedBatch(parts, material, 'markings');
  batch.painter = true;         // drawn far to near by culling.js (orderBackToFront)
  batch.renderOrder = FANCY ? -10.5 : -9.5;     // after the ground (-10), before its depth plate (-9)
  batch.receiveShadow = true;
  const group = new THREE.Group();
  group.name = 'markings';
  group.add(batch);
  ctx.scene.add(group);
  ctx.culling?.manage?.(group);
  // if there is no culling to order the cells, order them once from the map centre
  if (!ctx.culling?.manage) batch.orderBackToFront((ground.bounds.minX + ground.bounds.maxX) / 2, (ground.bounds.minZ + ground.bounds.maxZ) / 2);

  let triangles = 0;
  for (let i = 0; i < batch.chunks.count; i++) triangles += batch.chunks.tris[i];
  const buildMs = performance.now() - t0;

  return {
    group,
    batch,
    counts,
    update() {},
    stats() {
      const c = batch.chunks;
      let n = 0, tris = 0;
      for (let i = 0; i < c.count; i++) if (c.main[i]) { n++; tris += c.tris[i]; }
      return `markings: ${n}/${c.count} chunks, ${(tris / 1000).toFixed(1)}k of ${(triangles / 1000).toFixed(1)}k tris, built in ${buildMs.toFixed(0)} ms`;
    },
  };
}

// ---- geometry helpers ------------------------------------------------------------------------
// Directions: for travel (dx, dz), left is (dz, -dx) (east -> north); offsets are positive to the
// LEFT, like FlatBuilder.ribbon's hl.

/** A strip between left offsets lo and hi (lo < hi) along the polyline. */
function strip(B, pts, lo, hi, c) {
  B.ribbon(pts, hi, -lo, Y, c, null, 6);
}

/** A solid line of width w, its centre `off` m left of the polyline. */
function line(B, pts, off, w, c) {
  strip(B, pts, off - w / 2, off + w / 2, c);
}

/** A dashed line, `on` m painted every on + gap. */
function dashed(B, pts, off, w, c, on, gap) {
  B.dashes(offsetPolyline(pts, off), w / 2, Y, c, on, gap, 0.5);
}

/** Rectangle in the frame at (x, z) with unit direction (ux, uz): a0..a1 along it, r0..r1 to
 *  its LEFT. */
/** A paved polygon r (flat x, z list) with a square joint grid along (q.tx, q.tz). */
function transit_ground_patio(P, L, r, q, col) {
  P.polygon([r], Y, col.patioPaver);
  const ex = q ? q.tx : 1, ez = q ? q.tz : 0, nx = ez, nz = -ex;
  let t0 = Infinity, t1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (let i = 0; i < r.length; i += 2) {
    const t = r[i] * ex + r[i + 1] * ez, v = r[i] * nx + r[i + 1] * nz;
    t0 = Math.min(t0, t); t1 = Math.max(t1, t); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
  }
  const J = PATIO_JOINT, hw = 0.025;
  // joints along the avenue (constant v), then across it (constant t)
  for (const [a0, a1, b0, b1, ux, uz, wx, wz] of [[v0, v1, t0, t1, ex, ez, nx, nz], [t0, t1, v0, v1, nx, nz, ex, ez]]) {
    for (let w = Math.ceil(a0 / J) * J; w < a1; w += J) {
      const ax = ux * b0 + wx * w, az = uz * b0 + wz * w, bx = ux * b1 + wx * w, bz = uz * b1 + wz * w;
      const len = Math.hypot(bx - ax, bz - az);
      for (const [s0, s1] of segmentInside(r, ax, az, bx, bz)) rect(L, ax, az, ux, uz, s0 * len, s1 * len, -hw, hw, col.patioJoint);
    }
  }
}

function rect(B, x, z, ux, uz, a0, a1, r0, r1, c) {
  const lx = uz, lz = -ux;
  const p = (a, r) => B.vert(x + ux * a + lx * r, Y, z + uz * a + lz * r, c);
  B.frame = [ux, uz];
  B.quad(p(a0, r0), p(a1, r0), p(a1, r1), p(a0, r1));
  B.frame = null;
}

function ring(B, x, z, r0, r1, n, c) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
    B.quad(B.vert(x + Math.cos(a) * r0, Y, z + Math.sin(a) * r0, c), B.vert(x + Math.cos(a) * r1, Y, z + Math.sin(a) * r1, c),
      B.vert(x + Math.cos(b) * r1, Y, z + Math.sin(b) * r1, c), B.vert(x + Math.cos(b) * r0, Y, z + Math.sin(b) * r0, c));
  }
}

/**
 * A plain bicycle (two wheels side by side across the lane, the frame pointing the way of
 * travel, as painted lane symbols read to an approaching rider), about 1.1 m across and 1.6 m
 * along. o: { x, z, heading } of the travel direction.
 */
function bikeSymbol(B, o, k, c) {
  const ux = -Math.sin(o.heading), uz = -Math.cos(o.heading); // along (glyph up)
  const rx = -uz, rz = ux;                                       // across, to the right
  const at = (r, a) => [o.x + rx * r * k + ux * a * k, o.z + rz * r * k + uz * a * k];
  const wheel = (cr) => {
    const n = 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
      const q = [[Math.cos(a), Math.sin(a)], [Math.cos(b), Math.sin(b)]];
      const pt = (cs, ro, ao) => at(cr + cs[0] * ro, cs[1] * ao);
      const p = [pt(q[0], 0.3, 0.45), pt(q[0], 0.23, 0.36), pt(q[1], 0.23, 0.36), pt(q[1], 0.3, 0.45)];
      B.quad(...p.map(([x, z]) => B.vert(x, Y, z, c)));
    }
  };
  wheel(-0.42); wheel(0.42);
  const bar = (r0, a0, r1, a1) => {
    const [x0, z0] = at(r0, a0), [x1, z1] = at(r1, a1);
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz) || 1, hw = 0.04 * k;
    const lx = dz / L * hw, lz = -dx / L * hw;
    B.quad(B.vert(x0 + lx, Y, z0 + lz, c), B.vert(x1 + lx, Y, z1 + lz, c), B.vert(x1 - lx, Y, z1 - lz, c), B.vert(x0 - lx, Y, z0 - lz, c));
  };
  bar(-0.42, 0, -0.02, 0);       // chain stay
  bar(-0.02, 0, -0.15, 0.7);     // seat tube
  bar(-0.42, 0, -0.15, 0.7);     // seat stay
  bar(-0.15, 0.7, 0.32, 0.65);   // top tube
  bar(-0.02, 0, 0.32, 0.65);     // down tube
  bar(0.32, 0.65, 0.42, 0);      // fork
  bar(0.24, 0.85, 0.42, 0.85);   // handlebar
  bar(0.32, 0.65, 0.33, 0.85);   // stem
  bar(-0.27, 0.78, -0.03, 0.78); // saddle
}

/** The polyline moved `d` m to its left (mitred joints). */
function offsetPolyline(pts, d) {
  const n = pts.length >> 1, out = new Float64Array(n * 2);
  for (let i = 0; i < n; i++) {
    const i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1);
    let ax = pts[i * 2] - pts[i0 * 2], az = pts[i * 2 + 1] - pts[i0 * 2 + 1];
    let bx = pts[i1 * 2] - pts[i * 2], bz = pts[i1 * 2 + 1] - pts[i * 2 + 1];
    const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
    if (la > 1e-6) { ax /= la; az /= la; } else { ax = bx / (lb || 1); az = bz / (lb || 1); }
    if (lb > 1e-6) { bx /= lb; bz /= lb; } else { bx = ax; bz = az; }
    let mx = az + bz, mz = -ax - bx;
    const ml = Math.hypot(mx, mz) || 1;
    mx /= ml; mz /= ml;
    const k = Math.min(3, 1 / Math.max(0.33, mx * az - mz * ax));
    out[i * 2] = pts[i * 2] + mx * d * k;
    out[i * 2 + 1] = pts[i * 2 + 1] + mz * d * k;
  }
  return out;
}

function insideRing(r, x, z) {
  let inside = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const xi = r[i], zi = r[i + 1], xj = r[j], zj = r[j + 1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Parameter intervals [t0, t1] of segment a-b inside the ring (even-odd). */
function segmentInside(r, ax, az, bx, bz) {
  const ts = [0, 1];
  const dx = bx - ax, dz = bz - az;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const ex = r[i] - r[j], ez = r[i + 1] - r[j + 1];
    const den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-12) continue;
    const t = ((r[j] - ax) * ez - (r[j + 1] - az) * ex) / den;
    const u = ((r[j] - ax) * dz - (r[j + 1] - az) * dx) / den;
    if (t > 0 && t < 1 && u >= 0 && u <= 1) ts.push(t);
  }
  ts.sort((p, q) => p - q);
  const out = [];
  for (let k = 0; k + 1 < ts.length; k++) {
    const m = (ts[k] + ts[k + 1]) / 2;
    if (ts[k + 1] - ts[k] > 1e-4 && insideRing(r, ax + dx * m, az + dz * m)) out.push([ts[k], ts[k + 1]]);
  }
  return out;
}

/** Metres right of lane l's centre to the kerb: the nearest base-map carriageway's right edge. */
function kerbOffset(roads, l, net, o) {
  net.sampleLane(l, l.length / 2, o);
  const rx = Math.cos(o.heading), rz = -Math.sin(o.heading);
  let best = null, bd = 12;
  for (const r of roads) {
    if (r.k !== 'primary' || (r.l ?? 0) !== 0) continue;
    const p = r.pts;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ex = p[i + 2] - p[i], ez = p[i + 3] - p[i + 1], L2 = ex * ex + ez * ez;
      if (L2 < 1e-6) continue;
      const t = Math.max(0, Math.min(1, ((o.x - p[i]) * ex + (o.z - p[i + 1]) * ez) / L2));
      const cx = p[i] + ex * t, cz = p[i + 1] + ez * t, d = Math.hypot(cx - o.x, cz - o.z);
      if (d < bd) { bd = d; best = { cx, cz, w: r.w }; }
    }
  }
  if (!best) return null;
  // signed distance of the lane centre right of the road centre, then out to its right edge
  const side = (o.x - best.cx) * rx + (o.z - best.cz) * rz;
  return best.w / 2 - side;
}

/** [s0, s1] along lane l whose chainage lies within [c0, c1] (chainage taken as linear in s). */
function laneRange(l, c0, c1, layout, net, o) {
  net.sampleLane(l, 0, o);
  const sA = layout.project(o.x, o.z).s;
  net.sampleLane(l, l.length, o);
  const sB = layout.project(o.x, o.z).s;
  if (Math.abs(sB - sA) < 1e-3) return [0, 0];
  const f = (c) => Math.max(0, Math.min(l.length, ((c - sA) / (sB - sA)) * l.length));
  const p = f(c0), q = f(c1);
  return [Math.min(p, q), Math.max(p, q)];
}

/** The lane's centre line between s0 and s1, sampled every 4 m. */
function subPolyline(l, s0, s1, net, o) {
  const out = [];
  const n = Math.max(1, Math.ceil((s1 - s0) / 4));
  for (let i = 0; i <= n; i++) { net.sampleLane(l, s0 + ((s1 - s0) * i) / n, o); out.push(o.x, o.z); }
  return out;
}

// ---- Kenmore Square paving -------------------------------------------------------------------
// The ground draws Kenmore like any other street: pale sidewalk ribbons, then the carriageways on
// top. Here the same layer-0 pieces are drawn again inside KENMORE.zone, in the same order, so
// whatever the ground shows as pavement becomes brick and the carriageways stay what they were:
// footways and plazas, then the sidewalk ribbons with a soldier course along the kerb (brick),
// then every carriageway in the ground's own road colours (covering the brick where a sidewalk
// ribbon runs under another street), then the junction's carriageway inside KENMORE.box in
// pavers, then the crossings as paver paths. Everything is clipped to the zone (and the pavers to
// the box) triangle by triangle, so the edges are straight cuts across the streets.

// streets with a sidewalk ribbon, and the carriageway draw order (as in src/ground.js buildFlat)
const KM_SIDEWALK = new Set(['primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'road',
  'primary_link', 'secondary_link', 'tertiary_link', 'busway']);
const KM_RANK = { service: 0, living_street: 1, residential: 2, unclassified: 2, road: 2, busway: 2, tertiary_link: 3, tertiary: 3,
  secondary_link: 4, secondary: 4, primary_link: 5, primary: 5, trunk_link: 6, trunk: 6, motorway_link: 7, motorway: 7 };

function kenmorePaving(P, L, col, data, crossings) {
  const O = GROUND_OPTIONS;
  const zone = KENMORE.zone, box = KENMORE.box;
  const near = (pts) => { for (let i = 0; i < pts.length; i += 2) if (pts[i] > zone[0][0] - 40 && pts[i] < zone[1][0] + 40 && pts[i + 1] > zone[0][1] - 40 && pts[i + 1] < zone[2][1] + 40) return true; return false; };
  const roads = (data.roads ?? []).filter((r) => (r.l ?? 0) === 0 && near(r.pts));
  roads.sort((p, q) => (KM_RANK[p.k] ?? 2) - (KM_RANK[q.k] ?? 2));
  const K = new FlatBuilder();
  const brick = col.kenmoreBrick, soldier = col.kenmoreSoldier;
  const road = Object.assign(K.color(PALETTE.road), { kind: KIND.road }), service = Object.assign(K.color(PALETTE.roadService), { kind: KIND.roadService });
  // 1. plazas and footways
  for (const rings of data.areas?.plaza ?? []) if (near(rings[0])) K.polygon(rings, Y, brick);
  {
    const caps = new Map();
    for (const p of data.paths ?? []) if ((p.l ?? 0) === 0 && (p.k === 'f' || p.k === 'x') && near(p.pts)) K.ribbon(p.pts, p.w / 2, p.w / 2, Y, brick, caps, 8);
    K.flushCaps(caps, Y, brick, 8);
  }
  // 2. sidewalk ribbons, then the soldier course at each kerb that has a sidewalk
  {
    const caps = new Map();
    for (const r of roads) {
      if (!KM_SIDEWALK.has(r.k)) continue;
      const left = r.w / 2 + (r.ns === 1 || r.ns === 2 ? O.curbWidth : O.sidewalkWidth);
      const right = r.w / 2 + (r.ns === 1 || r.ns === 3 ? O.curbWidth : O.sidewalkWidth);
      K.ribbon(r.pts, left, right, Y, brick, caps);
    }
    K.flushCaps(caps, Y, brick);
    for (const r of roads) {
      if (!KM_SIDEWALK.has(r.k)) continue;
      const hw = r.w / 2, s = KENMORE.soldier;
      if (!(r.ns === 1 || r.ns === 2)) K.ribbon(offsetPolyline(r.pts, hw + s / 2), s / 2, s / 2, Y, soldier, null, 6);
      if (!(r.ns === 1 || r.ns === 3)) K.ribbon(offsetPolyline(r.pts, -hw - s / 2), s / 2, s / 2, Y, soldier, null, 6);
    }
  }
  // 3. the carriageways again, minor to major, rounded off at their ends like the ground's
  {
    const caps = new Map(), done = new Map();
    let rank = -1, cur = road;
    for (const r of roads) {
      const k = KM_RANK[r.k] ?? 2;
      if (k !== rank) { K.flushCaps(caps, Y, cur, 10, done); rank = k; }
      cur = r.k === 'service' ? service : road;
      K.ribbon(r.pts, r.w / 2, r.w / 2, Y, cur, caps);
    }
    K.flushCaps(caps, Y, cur, 10, done);
  }
  let tris = clipInto(K, P, zone);
  // 4. the junction in pavers: its carriageways inside the box, in one tone (two-tone bands read
  //    as a fan of stripes from street level)
  const J = new FlatBuilder();
  {
    const caps = new Map();
    for (const r of roads) if (r.k !== 'service') J.ribbon(r.pts, r.w / 2, r.w / 2, Y, col.kenmorePaver, caps);
    J.flushCaps(caps, Y, col.kenmorePaver, 10);
  }
  tris += clipInto(J, P, box);
  // 5. the crossings: paver paths in a pale contrasting colour, edged in white
  for (const c of crossings) {
    const step = 0.5;
    for (let a = 0, k = 0; a < c.len; a += step, k++) rect(P, c.ax, c.az, c.ux, c.uz, a, Math.min(c.len, a + step), -c.w / 2, c.w / 2, k % 2 ? col.kenmoreCrossB : col.kenmoreCross);
    for (const sgn of [-1, 1]) rect(L, c.ax, c.az, c.ux, c.uz, 0, c.len, sgn * c.w / 2 - RAIL_W / 2, sgn * c.w / 2 + RAIL_W / 2, col.white);
  }
  return { triangles: tris, crossings: crossings.length };
}

/** Sutherland-Hodgman: the polygon `poly` ([[x, z], ...]) cut to the convex polygon `clip`. */
function clipPolygon(poly, clip) {
  let area = 0;
  for (let i = 0; i < clip.length; i++) { const a = clip[i], b = clip[(i + 1) % clip.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const sgn = area >= 0 ? 1 : -1;
  let out = poly;
  for (let i = 0; i < clip.length && out.length; i++) {
    const a = clip[i], b = clip[(i + 1) % clip.length];
    const side = (p) => sgn * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
    const inp = out;
    out = [];
    for (let k = 0; k < inp.length; k++) {
      const p = inp[k], q = inp[(k + 1) % inp.length], sp = side(p), sq = side(q);
      if (sp >= 0) out.push(p);
      if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
  }
  return out;
}

/** Every triangle of `src` cut to the convex polygon `clip`, appended to `dst` at height Y (in
 *  its own colour, or `c`). Returns the triangles added. */
function clipInto(src, dst, clip, c = null) {
  const P = src.pos, C = src.col, I = src.idx, X = src.ext;
  let n = 0;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], d = I[t + 2];
    const tri = [[P[a * 3], P[a * 3 + 2]], [P[b * 3], P[b * 3 + 2]], [P[d * 3], P[d * 3 + 2]]];
    const out = clipPolygon(tri, clip);
    if (out.length < 3) continue;
    const cc = c ?? [C[a * 3], C[a * 3 + 1], C[a * 3 + 2]];
    if (X && !c) cc.kind = X[a * 4];
    const v = out.map(([x, z]) => {
      if (X) { // where the point is on the source's own surface
        const [[ax, az], [bx, bz], [qx, qz]] = tri, D = (bx - ax) * (qz - az) - (qx - ax) * (bz - az) || 1e-9;
        const s = ((x - ax) * (qz - az) - (qx - ax) * (z - az)) / D, r = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / D;
        const g = (k) => X[a * 4 + k] + s * (X[b * 4 + k] - X[a * 4 + k]) + r * (X[d * 4 + k] - X[a * 4 + k]);
        dst.at = [g(2), g(3), X[a * 4 + 1]];
      }
      const i = dst.vert(x, Y, z, cc); dst.at = null; return i;
    });
    for (let k = 1; k + 1 < v.length; k++) { dst.tri(v[0], v[k], v[k + 1]); n++; }
  }
  return n;
}

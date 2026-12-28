// Painted and paved surfaces that come from the road network rather than the base map: bike
// lanes and tracks, lane lines, stop lines, crossings, plaza paving.
//
// Contract: createMarkings(ctx) -> { update(dt, ctx), stats() }. Created after ctx.roadnet and
// ctx.signals exist (and after culling, which it hands its batch to with ctx.culling.manage).
//
// Everything is static, built once, flat, in vertex colours: one FlatBuilder (src/ground.js) per
// level and distance class, clipped to the ground's grid cells exactly like the painted ground
// (chunkFlat), in one ChunkedBatch (one draw call) per level: the sidewalk's (y = 0, renderOrder
// -10.6) and the road's (y = ROAD_Y, -10.8, seen only through the openings: paint that runs
// over a kerb ends there by itself; the list at the top of src/ground.js). Like the ground they do not write
// depth: they are drawn top first inside a cell and before the ground, each pixel once (the stencil,
// src/street-surface.js), so they can never z-fight with the ground or with themselves. The warning panels at the ramps are in src/street-kerbs.js. The classes, bottom to top, each with its own distance band
// (MARKINGS_LOD; markings are small and stop well before the buildings do):
//   paving   plaza fields and banding, the Marsh Plaza seal disc, brick bands, cycle track
//            surfaces, the buffer strip, brick crossing surfaces
//   line     lane lines, edge lines, stop lines, crossing bars, bike lane lines, kerb lines,
//            seal ring, tree pits, brick course lines
//   symbol   bike symbols, arrows, words: each a rectangle with a piece of one small sheet (src/road-glyphs.js)
// How paint looks (edges, wear, what shows under it): src/street-paint.js.
//
// What is drawn, and where it comes from (refs/survey/b5/CHANGE-PLAN.md (b), chunk 1, chunk 3,
// refs/survey/street-life-and-night.md, refs/survey/sidewalks.json):
//   - arrows, words, bicycles, green paint, stalls, bus boxes, ghosts of old paint: src/road-marks.js,
//     placed in the bake from the map's turn lanes and the city's plans (tools/street-marks.mjs).
//   - bikeways kind 'track': the surface strip at sidewalk level with a pale granite kerb line on
//     the roadway side; red brick with charcoal bike symbols where `surface` is 'brick', dark
//     asphalt elsewhere (ESTIMATE in the survey). West of the BU Bridge also the outer kerb and
//     the 0.91 m raised buffer strip towards the parked cars.
//   - lanes: dashed white between same-direction lanes, solid yellow centre line on two-way
//     streets of the bigger classes, solid white parking line along Comm Ave's kerb lane where
//     no painted bike lane runs, solid yellow edge line along the reservation, stop lines: all
//     worked out in the bake (src/road-paint.js), so that a test can check them.
//   - crosswalks (roadnet.crosswalks; the base map no longer draws its own bars, see
//     GROUND_OPTIONS.crossingBars): white ladder, two plain lines, or nothing where none is mapped;
//     the busy crossings at St Mary's St: red brick pattern edged with white stripes;
//     The warning panels are part of the ramps (src/street-kerbs.js).
//   - Marsh Plaza: warm grey-pink granite field with darker banding courses, a plain dark seal
//     disc with a pale ring on the chapel axis (no emblem, no lettering), the red brick band
//     between the field and the bollard row.
//   - the student union plaza: running-bond red brick.
//   - the north sidewalk along the student union block: red brick band with tree pits at the
//     street trees that stand in it.

import * as THREE from 'three';
import { baked } from './baked.js';
import { FlatBuilder, chunkFlat, lowOpenings, roadUnder, PALETTE, GROUND_OPTIONS } from './ground.js';
import { sinkFlat } from './land.js';
import { KIND, groundMaterial } from './street-surface.js';
import { UNDER, UNDER_COLORS, boxMark, signMark, signSheet } from './street-paint.js';
import { ChunkedBatch } from './chunks.js';
import { ROAD_Y, KERB_WIDTH, isLowered } from './surface.js';
import { PAINT_LINES, STOP_DEPTH } from './road-paint.js';
import { GLYPHS, MARK_COLORS } from './road-marks.js';
import { glyphSheet } from './road-glyphs.js';
import { arenaPlaza } from './arena-plaza.js';
import { stuviGrounds } from './stuvi-grounds.js';
import { comPlaza } from './com-plaza.js';
import { sinkBanks } from './com-banks.js';
import { kcbGrounds } from './kcb-grounds.js';
import { cummingtonCourt } from './cummington-court.js';
import { paintBorder, trackRuns, without } from './ground-paving.js';
import { clipBox, sportsPlan } from './sports-fields.js';
import { metcalfPlaza } from './metcalf-plaza.js';

// ---- Tunables ------------------------------------------------------------------------------
/** Distance bands, metres from the camera to the nearest point of a grid cell's box. */
export const MARKINGS_LOD = { paving: 600, line: 300, symbol: 150 };

export const MARKING_COLORS = {
  white: 0xe8e8e4,          // sidewalks.json crosswalk stripe
  yellow: 0xe8b434,
  green: UNDER_COLORS.green,          // fresh green on the bike lanes (markings_covers.md 1c)
  seaGreen: UNDER_COLORS.seaGreen,       // the older bluish one
  blue: UNDER_COLORS.blue,           // accessible bays
  ghost: 0x929398,          // what is left of old paint
  blackout: 0x717277,       // old paint covered up
  kenmoreAsphalt: PALETTE.road,
  granite: 0xbcbdbb,        // pale grey granite kerb
  trackAsphalt: UNDER_COLORS.track,   // ESTIMATE: black asphalt between granite kerbs
  trackBrick: UNDER_COLORS.brick,     // the red brick track at the student union block
  buffer: 0x9a4a3c,         // the raised buffer strip west of the bridge: red herringbone pavers (surfaces.md 1c)
  charcoal: 0x3a3a3d,       // bike symbols on brick
  brickBand: 0x9c6454,      // sidewalk brick band
  treePit: 0x594a3d,
  crossBrickA: 0xa2573f,    // terracotta brick pattern at St Mary's St
  crossBrickB: 0x955039,
  plazaGranite: 0xcdbdb2,   // Marsh Plaza: warm grey-pink pavers
  plazaBand: 0xa69388,      // ... and the darker banding course
  seal: 0x252527,
  sealRing: 0x9a958e,
  unionBrick: 0xa45b45,     // student union plaza, running bond
  unionCourse: 0x8b4a38,
  arenaBrick: 0x9a675b,     // the plaza at the arena (src/arena-plaza.js)
  arenaBand: 0xb5b0a6,
  // round Student Village I (src/stuvi-grounds.js)
  stuviLawn: PALETTE.grass, stuviMulch: 0x6f5443, stuviCourt: 0xa89c92, stuviRing: 0xc9c2b6, stuviLot: 0x8d8e8f, stuviBay: 0xd2ab3a, stuviApron: 0xc3beb4,
  comGranite: 0x9c8a80, comWater: 0x86989a, comEdge: 0xcfc6ba, // before the College of Communication (src/com-plaza.js)
  kcbBrick: 0x986052, kcbCourse: 0x7e4a3f, kcbMulch: 0x6a4c3d, kcbLawn: PALETTE.grass, kcbGravel: 0x9a9ea2, kcbLot: 0x85878a, kcbBay: 0xc8a94a, kcbBlue: 0x5b86b8, kcbWalk: 0xc6c1b6, // src/kcb-grounds.js
  // Kenmore Square (ESTIMATE colours; the materials are READ): Hanover-style concrete pavers in
  // the junction, wire-cut red brick sidewalks with a darker soldier course at the kerb, and
  // crossings as paver paths in a contrasting pale buff
  kenmorePaver: 0xada398,   // pale warm grey to tan (photos: docs/streets/kenmore.md 2.4)
  kenmoreBrick: 0xa8604a,
  kenmoreSoldier: 0x8e4d3b,
  // "Grow Your Future" (2022), interwoven turf strips at the west end of the Booth Theatre plaza
  turfA: 0x6fa25a,
  turfB: 0x4f8446,

  metcalfBrick: 0xa3614f, metcalfSlab: 0xc4b9a9, metcalfSoil: 0x64503f, metcalfStep: 0xa79f93, // src/metcalf-plaza.js; the brick is that of src/questrom-walks.js
  // playing fields and courts (src/sports-fields.js); all ESTIMATE but the kinds of ground, which the map has
  fieldLine: 0xe9ebe2, fieldFaint: 0xc9bf62, courtLine: 0xe8e8e2, // on grass and turf; the second sport's; on courts and the track
  fieldTurf: 0x5c9a55, fieldGrass: PALETTE.pitch, fieldDirt: 0xa28260,
  trackRubber: 0xa4594b, courtClay: 0x8b9a83, courtOut: 0x4f7a5c, courtIn: 0x6d9c7a, courtAsphalt: 0x74757a,
  patioPaver: 0xd0c8ba,     // Fox Fountain Patio: concrete pavers (material ESTIMATE: "hard terrace")
  patioJoint: 0xb1a898,
};

const LINE_W = 0.12;             // painted line width
const TRACK_W = 1.52;            // the modest end of 1.52-1.98 m (survey #56)
const BUFFER_W = 0.91;           // raised buffer west of the bridge (READ)
const BRIDGE_S = 1048;           // BU Bridge chainage
const BAR = [0.305, 0.915];      // crossing bar along the walk, gap (city sheet A308)
const RAIL_W = 0.3;              // ladder side rails

// Marsh Plaza in a frame along the bollard row (tools/make_building_models.py CHAPEL_BOLLARD_*:
// line (87.1, 23.2) -> (216.2, 2.7) local, offset 2 m north, span x 50..113; the chapel axis and
// front from its two planters, which collision.js records). World = O + t * E + v * N.
const MARSH = {
  O: [86.79, -25.18], E: [0.98795, 0.15689],   // N = left of E (north-ish)
  t: [-37.5, 26.2],          // the bollard span
  field: [-0.1, 29.9],       // granite field from the bollards to the chapel front (the brick is outside them: air photos)
  axisT: -7.45,              // the chapel axis
  sealV: 16.0,               // on the axis
  sealR: 0.9,                // 1.8 m across (modest of 1.8-2.4 m)
  bandEvery: 6, bandW: 0.4,  // banding course (spacing not in the survey: ESTIMATE)
};
const UNION_BAND_S = [780, 872];     // the student union block, north side (repo Street View)
// Kenmore Square paving (refs/survey/b5/11-second-pass-transit-and-street.md, READ: "intersection
// paving Hanover Prest Brick pavers; sidewalks wire-cut brick"; OPEN-ITEMS (b)1). World x, z.
// zone: convex pieces, their sides square to the streets (the paving ends in a flush granite course, `course` wide): the square
// between its cross streets, from past the corner of Brookline Ave / Beacon St to past the corner of the east cross street
// (ESTIMATE extent), and the west end of the reservation; every sidewalk, footway and plaza inside it is brick and every
// crossing a paver path. junctions: the carriageways of the two paved junctions, between the outer sides of these crosswalks
// ([x, z] near their middles) and the lines `cut` (docs/streets/kenmore.md 2.4), each piece round its point `in`:
// Brookline Ave and Beacon in the west, Kenmore St and Raleigh in the east.
const KENMORE = {
  zone: [[[821.1, 40], [1042, 40], [1042, 168], [800.8, 168]], [[776, 104], [812, 107], [809, 131], [776, 121]]],
  course: 0.45,
  junctions: [
    { in: [845, 110], walks: [[830, 109], [848.5, 101.3], [866.6, 115.4]], cut: [[815, 117, 850, 121]] },
    { in: [840, 135], walks: [[808, 129], [813.7, 143.8], [849.5, 153.1], [866.5, 138]], cut: [[815, 117, 850, 121]] },
    { in: [1028, 72], walks: [[1018, 74], [1026.3, 61.6], [1036, 67.5]], cut: [[1010, 86, 1045, 86]] },
    { in: [1028, 95], walks: [[1019.4, 95.5], [1036.5, 95.1]], cut: [[1010, 86, 1045, 86], [1010, 113, 1045, 113]] },
    { in: [1028, 130], walks: [[1019.8, 133.8], [1037.5, 133.2], [1030, 144.8]], cut: [[1010, 113, 1045, 113]] },
  ],
  banded: [[787, 136], [849, 101], [849, 153], [1026, 62]],   // the short crossings with red bands (photos)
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
  if (!net || !ground?.data || !ctx.surface) return { update() {}, stats: () => 'markings: off' };
  const layout = ctx.transit?.layout ?? null;
  const t0 = performance.now();
  const { frozen, counts, sheet } = await baked('markings', () => { // everything to the end of `build`, once, at build time

  // P, L, S: paving, lines, symbols on the sidewalk's level; Pr, Lr, Sr: on the road
  const level = (y) => { const b = new FlatBuilder(true); b.y = y; return b; };
  const P = level(0), L = level(0), S = level(0), Pr = level(ROAD_Y), Lr = level(ROAD_Y), Sr = level(ROAD_Y);
  const surface = ctx.surface;
  const streets = roadUnder(ground.data, surface, net); Pr.streets = Lr.streets = Sr.streets = streets;
  const col = {};
  for (const [k, v] of Object.entries(MARKING_COLORS)) col[k] = Object.assign(P.color(v), { kind: KIND[k] });
  // (a colour with an `age`, 0 fresh to 1, is paint with an edge of its own: rect() and lines tell the shader where that is)
  for (const k of ['white', 'stuviBay', 'kcbBay']) col[k].age = 0.35;
  const counts = { laneLines: 0, stopLines: 0, crossings: 0, brickCrossings: 0, bikeLanes: 0, tracks: 0, bikeSymbols: 0 };

  const chain = (x, z) => (layout ? layout.project(x, z).s : -1);
  const o = { x: 0, z: 0, heading: 0 };

  // ---- 1. bike facility ----------------------------------------------------------------------
  for (const b of net.bikeways) {
    if (b.length < 2) continue;
    if (b.kind === 'lane') {
      counts.bikeLanes++;
    }
  }
  const tracks = trackRuns(surface, net); // (on to where they come down to the road: src/surface.js bikeRamps)
  for (const { pts, bikeway, brick, link, whole } of tracks.runs) {
    if (!link) net.sampleLane(net.bikeways[bikeway], net.bikeways[bikeway].length / 2, o);
    const west = !link && chain(o.x, o.z) >= BRIDGE_S;
    strip(P, pts, -TRACK_W / 2, TRACK_W / 2, brick ? col.trackBrick : col.trackAsphalt);
    if (west) strip(P, whole ? net.bikeways[bikeway].pts : pts, TRACK_W / 2, TRACK_W / 2 + BUFFER_W, col.buffer); // (not down the ramp)
    line(L, pts, TRACK_W / 2 + 0.075, 0.15, col.granite);                 // roadway-side kerb
    if (west) line(L, pts, -TRACK_W / 2 - 0.075, 0.15, col.granite);     // sidewalk-side kerb
    if (!link) counts.tracks++;
  }
  for (const [x, z, ux, uz] of tracks.ends) rect(L, x, z, ux, uz, 0, 0.15, -TRACK_W / 2 - 0.15, TRACK_W / 2 + 0.15, col.granite);
  const walks = (net.crosswalks ?? []).filter((c) => c.style !== 'none').map((c) => { const L = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]) || 1; return { x: c.a[0], z: c.a[1], ux: (c.b[0] - c.a[0]) / L, uz: (c.b[1] - c.a[1]) / L, L, half: c.width / 2 + 0.35 }; });
  const onWalk = (x, z) => walks.some((c) => { const s = (x - c.x) * c.ux + (z - c.z) * c.uz; return s > -0.3 && s < c.L + 0.3 && Math.abs((z - c.z) * c.ux - (x - c.x) * c.uz) < c.half; }); // (one kind of paint at a place)
  for (const pts of tracks.road) for (const s of [-1, 1]) dashed(Lr, pts, s * TRACK_W / 2, LINE_W, col.white, 0.6, 0.6, onWalk); // (only what lies on the road shows)

  // across a side street, from one track to the next: two dashed lines (green paint has its own white blocks along both edges)
  const greenAt = (net.marks?.fields ?? []).filter(([c]) => /reen/.test(MARK_COLORS[c])).map(([, ...p]) => { let x = 0, z = 0, r = 0; for (let i = 0; i < p.length; i += 2) { x += (2 * p[i]) / p.length; z += (2 * p[i + 1]) / p.length; } for (let i = 0; i < p.length; i += 2) r = Math.max(r, Math.hypot(p[i] - x, p[i + 1] - z)); return [x, z, r + 0.7]; });
  const onGreen = (x, z) => greenAt.some(([a, b, r]) => (x - a) ** 2 + (z - b) ** 2 < r * r);
  for (const b of net.bikeways) {
    if (b.kind !== 'connector' || b.length < 4) continue;
    const to = b.next.some((i) => net.bikeways[i]?.kind === 'track'), from = net.bikeways.some((x) => x.kind === 'track' && x.next.includes(b.id));
    if (!to || !from) continue;
    for (const s of [-1, 1]) dashed(Lr, b.pts, s * TRACK_W / 2, LINE_W, col.white, 0.6, 0.6, (x, z) => onWalk(x, z) || onGreen(x, z));
    counts.trackCrossings = (counts.trackCrossings ?? 0) + 1;
  }

  // ---- 2. lane lines and stop lines ----------------------------------------------------------
  // no two pieces of paint are the same age: from fresh to four years old, by place
  // (green: one tone for a whole lane, its pieces join)
  const worn = (c, x, z, step = 0) => { if (step) { x = Math.round(x / step) * step; z = Math.round(z / step) * step; } const h = Math.sin(x * 0.731 + z * 1.377) * 9631.7, a = 0.26 * (h - Math.floor(h)), g = grey; return Object.assign([c[0] + (g[0] - c[0]) * a, c[1] + (g[1] - c[1]) * a, c[2] + (g[2] - c[2]) * a], { age: h - Math.floor(h), kind: c.kind }); };
  const grey = L.color(PALETTE.road);
  // (worked out in the bake: src/road-paint.js)
  // (what lies on a raised deck is drawn by src/streets/bridges.js, at its height)
  // (nor is anything painted on the pavers of Kenmore's two junctions, where the network's lines run on into them)
  const low = ctx.decks?.paintLow ?? { ...net.paint, ...net.marks }, paved = kenmoreJunctions(net.crosswalks.map((c) => { const L = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]); return { ax: c.a[0], az: c.a[1], ux: (c.b[0] - c.a[0]) / L, uz: (c.b[1] - c.a[1]) / L, a0: 0, a1: L, w: c.width }; })).map((q) => q.flat());
  const onPavers = (x, z) => x > 770 && x < 1060 && z > 40 && z < 180 && paved.some((q) => insideRing(q, x, z));
  for (const [k, whole] of low.lines) for (const pts of whole.some((v, i) => i % 2 === 0 && v > 770 && v < 1060) ? without(whole, onPavers) : [whole]) {
    const p = PAINT_LINES[k], c = col[p.color];
    const sides = p.double ? [-(p.double + p.w) / 2, (p.double + p.w) / 2] : [0], w = worn(c, pts[0], pts[1]);
    for (const at of sides) if (p.dash) painted(Lr, w, () => Lr.dashes(at ? offsetPolyline(pts, at) : pts, p.w / 2, Lr.y, w, p.dash[0], p.dash[1], 0.5)); else line(Lr, pts, at, p.w, w);
    counts.laneLines++;
  }
  for (const [x, z, ux, uz, left, right] of low.stops) {
    rect(Lr, x, z, ux, uz, -STOP_DEPTH / 2, STOP_DEPTH / 2, -right, left, worn(col.white, x, z));
    counts.stopLines++;
  }
  // arrows, words, bicycles, green paint, stalls, old paint (src/road-marks.js)
  // (on the road, or on a raised track: at the level of the ground under their middle)
  const greens = [], sheet = glyphSheet(GLYPHS), joined = (p, q) => p && q && p[0] === q[0] && p.length === 9 && q.length === 9 && Math.hypot(p[3] - q[1], p[4] - q[2]) < 0.02 && Math.hypot(p[5] - q[7], p[6] - q[8]) < 0.02;
  // what lies under a sign: where the paint is gone, that shows
  const under = (x, z) => {
    let u = null; for (const [n, p] of greens) if (insideRing(p, x, z)) u = n;
    return u ?? (surface.isRoad(x, z) ? UNDER.road : net.bikeways[net.nearestBikeway(x, z, {})?.bikeway]?.surface === 'brick' ? UNDER.brick : UNDER.track);
  };
  low.fields.forEach(([c, ...p], k) => {
    let mx = 0, mz = 0; for (let i = 0; i < p.length; i += 2) { mx += (2 * p[i]) / p.length; mz += (2 * p[i + 1]) / p.length; }
    if (onPavers(mx, mz)) return;
    const name = MARK_COLORS[c], sheetOf = /green|blue/i.test(name), road = surface.isRoad(mx, mz), B = name === 'white' ? (road ? Lr : L) : road ? Pr : P, w = worn(col[name], p[0], p[1], /reen/.test(name) ? 40 : 0), v = [];
    const old = name === 'ghost' ? 0.95 : name === 'blackout' ? 0.5 : w.age;
    // a strip comes in pieces of 3 m: only where it really ends has it an edge
    const L1 = Math.hypot(p[2] - p[0], p[3] - p[1]), half = Math.hypot(p[4] - p[2], p[5] - p[3]) / 2, back = joined(low.fields[k - 1], low.fields[k]), on = joined(low.fields[k], low.fields[k + 1]), far = back || on ? 100 : L1 / 2;
    const a0 = back && on ? 0 : back ? far - L1 : -far, u = sheetOf || p.length !== 8 ? null : under(mx, mz);
    B.street = B.streets?.(mx, mz) ?? null;
    for (let i = 0; i < p.length; i += 2) { const j = i / 2; B.mark = u === null ? [0, 8 * Math.round(old * 15), 0, 0] : boxMark(j < 2 ? -half : half, half, a0 + (j === 1 || j === 2 ? L1 : 0), far, old, u); v.push(B.vert(p[i], B.y, p[i + 1], w)); }
    B.street = B.mark = null;
    facing(B, v, p);
    if (sheetOf) greens.push([UNDER[name], p]);
  });
  // a sign is one rectangle with a piece of the sheet (src/road-glyphs.js) on it
  for (const [k, x, z, ux, uz, c] of low.glyphs) {
    if (onPavers(x, z)) continue;
    const w = worn(col[MARK_COLORS[c]], x, z), B = surface.isRoad(x, z) ? Sr : S, g = sheet.cells[GLYPHS[k]], r = -g.x0, f0 = g.y0, f1 = f0 + g.h * sheet.m * sheet.texel, p = [], v = [];
    const fm = (f0 + f1) / 2, mx = x + ux * fm, mz = z + uz * fm, u = under(mx, mz); B.street = B.streets?.(mx, mz) ?? null;
    for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
      const f = b ? f1 : f0, px = x - uz * r * a + ux * f, pz = z + ux * r * a + uz * f; p.push(px, pz);
      B.mark = signMark(g.u + (g.flip ? 1 - a : 1 + a) / 2 * g.w, g.v + b * g.h, w.age, u); v.push(B.vert(px, B.y, pz, w));
    }
    B.street = B.mark = null;
    facing(B, v, p);
    counts.bikeSymbols += GLYPHS[k] === 'bike' ? 1 : 0;
  }

  // ---- 3. crossings ------------------------------------------------------------------------
  const inKenmore = (x, z) => KENMORE.zone.some((q) => insideRing(q.flat(), x, z)), kenmoreCrossings = [];
  // (net.crosswalks: from kerb line to kerb line, cut at islands, each once. The sides of a walk
  // meet a kerb that lies at an angle, or a rounded corner, elsewhere than its middle does)
  for (const c of net.crosswalks) {
    const ax = c.a[0], az = c.a[1], dx = c.b[0] - ax, dz = c.b[1] - az, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len, w = c.width;
    // rect's r0..r1 count to the left of a -> b; `left`/`right` hold where that side starts and ends
    const rails = (at) => { for (const [side, sg] of [[c.left, 1], [c.right, -1]]) rect(Lr, ax, az, ux, uz, side[0], side[1], sg * at - RAIL_W / 2, sg * at + RAIL_W / 2, worn(col.white, ax, az)); };
    if (inKenmore((ax + c.b[0]) / 2, (az + c.b[1]) / 2)) {
      kenmoreCrossings.push({ ax, az, ux, uz, a0: c.bars[0], a1: c.bars[1], left: c.left, right: c.right, w });
    } else if (c.busy) {
      // terracotta brick pattern: alternating courses across the walk, white stripes along both edges
      const step = 0.5;
      for (let a = c.bars[0], k = 0; a < c.bars[1]; a += step, k++) rect(Pr, ax, az, ux, uz, a, Math.min(c.bars[1], a + step), -w / 2, w / 2, k % 2 ? col.crossBrickB : col.crossBrickA);
      rails(w / 2 - RAIL_W / 2);
      counts.brickCrossings++;
    } else if (c.style !== 'none') {
      const paintC = worn(col.white, ax, az);
      if (c.style !== 'lines') {
        const trim = 0.35, period = BAR[0] + BAR[1], run = c.bars[1] - c.bars[0];
        const nBars = Math.max(1, Math.floor((run - 2 * trim + BAR[1]) / period)), start = c.bars[0] + (run - (nBars * period - BAR[1])) / 2;
        for (let k = 0; k < nBars; k++) rect(Lr, ax, az, ux, uz, start + k * period, start + k * period + BAR[0], -w / 2 + (c.style === 'bars' ? 0.05 : RAIL_W), w / 2 - (c.style === 'bars' ? 0.05 : RAIL_W), paintC);
      }
      if (c.style !== 'bars') rails(w / 2 - RAIL_W / 2);
      counts.crossings++;
    }
  }

  // ---- 4. plazas ---------------------------------------------------------------------------
  {
    const M = MARSH, E = M.E, N = [E[1], -E[0]];
    const at = (t, v) => [M.O[0] + E[0] * t + N[0] * v, M.O[1] + E[1] * t + N[1] * v];
    const box = (B, t0, t1, v0, v1, c) => {
      const p = [at(t0, v0), at(t1, v0), at(t1, v1), at(t0, v1)];
      B.quad(B.vert(p[0][0], B.y, p[0][1], c), B.vert(p[1][0], B.y, p[1][1], c), B.vert(p[2][0], B.y, p[2][1], c), B.vert(p[3][0], B.y, p[3][1], c));
    };
    box(P, M.t[0], M.t[1], M.field[0], M.field[1], col.plazaGranite);
    const half = M.bandW / 2;
    for (let t = M.axisT + M.bandEvery / 2 - Math.ceil((M.axisT - M.t[0]) / M.bandEvery) * M.bandEvery; t < M.t[1]; t += M.bandEvery) {
      if (t - half > M.t[0]) box(P, t - half, t + half, M.field[0], M.field[1], col.plazaBand);
    }
    for (let v = M.sealV + M.bandEvery / 2 - Math.ceil((M.sealV - M.field[0]) / M.bandEvery) * M.bandEvery; v < M.field[1]; v += M.bandEvery) {
      if (v - half > M.field[0]) box(P, M.t[0], M.t[1], v - half, v + half, col.plazaBand);
    }
    const [sx, sz] = at(M.axisT, M.sealV);
    P.disc(sx, sz, M.sealR, P.y, col.seal, 24);
    ring(L, sx, sz, M.sealR - 0.16, M.sealR - 0.08, 24, col.sealRing);
  }
  // (the student union's plaza and the brick before Marsh Plaza's bollards: src/questrom-walks.js, painted with the ground)
  arenaPlaza(P, L, rect, segmentInside, col);
  stuviGrounds(P, L, { rect, ring, inside: segmentInside, hit: insideRing }, col, ground.data, surface);
  metcalfPlaza(P, L, { rect }, col);
  cummingtonCourt(P, L, col);
  comPlaza(P, L, { ring }, col);
  { // playing fields: the ground of the courts and diamonds, and the lines
    const plan = sportsPlan();
    for (const q of plan.paint) P.polygon(q.hole ? [q.ring, q.hole] : [q.ring], P.y, col[q.c]);
    for (const q of plan.lines) { const r = clipBox(q.ring, ground.data.bounds); if (r) { const v = []; for (let i = 0; i < r.length; i += 2) v.push(L.vert(r[i], L.y, r[i + 1], col[q.c])); for (let k = 1; k + 1 < v.length; k++) L.tri(v[0], v[k], v[k + 1]); } }
    counts.fields = plan.lines.length;
  }
  counts.kenmore = kenmorePaving(P, Pr, Lr, col, ground.data, kenmoreCrossings, surface);
  kcbGrounds(P, L, { rect, inside: segmentInside }, col, surface);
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
  const parts = [], roadParts = [], lowParts = [], open = lowOpenings(surface); // the top first: symbols, then lines, then paving
  for (const [B, kind, far] of [[S, 'mk-symbol', MARKINGS_LOD.symbol], [L, 'mk-line', MARKINGS_LOD.line], [P, 'mk-paving', MARKINGS_LOD.paving],
    [Sr, 'mk-symbol', MARKINGS_LOD.symbol], [Lr, 'mk-line', MARKINGS_LOD.line], [Pr, 'mk-paving', MARKINGS_LOD.paving]]) {
    if (!B.idx.length) continue;
    const low = sinkFlat(B, new FlatBuilder(true), B.y < 0 ? [] : open); // what lies lower than the avenue (src/land.js)
    sinkBanks(B, low);
    if (low.idx.length) for (const piece of chunkFlat(low, ground.bounds)) lowParts.push({ geometry: piece.geometry, cell: piece.cell, kind, far });
    const list = B.y < 0 ? roadParts : parts;
    for (const piece of chunkFlat(B, ground.bounds)) list.push({ geometry: piece.geometry, cell: piece.cell, kind, far });
  }
  return { counts, sheet: { n: sheet.n, m: sheet.m, data: sheet.data }, frozen: [new ChunkedBatch(parts, null, 'markings').freeze(), new ChunkedBatch(roadParts, null, 'markings-road').freeze(), new ChunkedBatch(lowParts, null, 'markings-low').freeze()] };
  });
  signSheet(sheet);
  const group = new THREE.Group();
  group.name = 'markings';
  const batches = [[frozen[0], -10.6], [frozen[1], -10.8], [frozen[2], -10.4]].map(([f, order]) => {
    const batch = ChunkedBatch.thaw(f, groundMaterial(f.name, PALETTE.road, f !== frozen[0], true));
    batch.renderOrder = order;
    batch.receiveShadow = true;
    group.add(batch);
    return batch;
  });
  ctx.scene.add(group);
  ctx.culling?.manage?.(group);

  let triangles = 0;
  for (const batch of batches) for (let i = 0; i < batch.chunks.count; i++) triangles += batch.chunks.tris[i];
  const buildMs = performance.now() - t0;

  return {
    group,
    batches,
    counts,
    update() {},
    stats() {
      let n = 0, all = 0, tris = 0;
      for (const { chunks: c } of batches) { all += c.count; for (let i = 0; i < c.count; i++) if (c.main[i]) { n++; tris += c.tris[i]; } }
      return `markings: ${n}/${all} chunks, ${(tris / 1000).toFixed(1)}k of ${(triangles / 1000).toFixed(1)}k tris, built in ${buildMs.toFixed(0)} ms`;
    },
  };
}

// ---- geometry helpers ------------------------------------------------------------------------
// Directions: for travel (dx, dz), left is (dz, -dx) (east -> north); offsets are positive to the
// LEFT, like FlatBuilder.ribbon's hl.

/** A strip between left offsets lo and hi (lo < hi) along the polyline. */
function strip(B, pts, lo, hi, c) {
  B.ribbon(pts, hi, -lo, B.y, c, null, 6);
}

/** A solid line of width w, its centre `off` m left of the polyline. */
function line(B, pts, off, w, c) {
  painted(B, c, () => strip(B, pts, off - w / 2, off + w / 2, c));
}

/** What `draw` adds to B is one stroke of paint of colour c: each vertex says where on it it lies. */
function painted(B, c, draw) {
  if (c.age !== undefined) B.mark = (along, across, half, length) => boxMark(across, half, along, length / 2, c.age);
  draw(); B.mark = null;
}

/** A dashed line, `on` m painted every on + gap. */
function dashed(B, pts, off, w, c, on, gap, skip = null) {
  painted(B, c, () => B.dashes(offsetPolyline(pts, off), w / 2, B.y, c, on, gap, 0.5, skip));
}

/** Rectangle in the frame at (x, z) with unit direction (ux, uz): a0..a1 along it, r0..r1 to
 *  its LEFT. */
/** A paved polygon r (flat x, z list) with a square joint grid along (q.tx, q.tz). */
function transit_ground_patio(P, L, r, q, col) {
  P.polygon([r], P.y, col.patioPaver);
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
  paintBorder(L, r, 0.45, col.granite, L.y); // a course of granite all round it
}

function rect(B, x, z, ux, uz, a0, a1, r0, r1, c) {
  const lx = uz, lz = -ux;
  const am = (a0 + a1) / 2, rm = (r0 + r1) / 2, edged = B.wide && c.age !== undefined;
  const p = (a, r) => { if (edged) B.mark = boxMark(r - rm, Math.abs(r1 - r0) / 2, a - am, Math.abs(a1 - a0) / 2, c.age); return B.vert(x + ux * a + lx * r, B.y, z + uz * a + lz * r, c); };
  B.frame = [ux, uz]; B.street = B.streets?.(x + ux * am + lx * rm, z + uz * am + lz * rm) ?? null;
  B.quad(p(a0, r0), p(a1, r0), p(a1, r1), p(a0, r1));
  B.frame = B.street = B.mark = null;
}

function ring(B, x, z, r0, r1, n, c) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
    B.quad(B.vert(x + Math.cos(a) * r0, B.y, z + Math.sin(a) * r0, c), B.vert(x + Math.cos(a) * r1, B.y, z + Math.sin(a) * r1, c),
      B.vert(x + Math.cos(b) * r1, B.y, z + Math.sin(b) * r1, c), B.vert(x + Math.cos(b) * r0, B.y, z + Math.sin(b) * r0, c));
  }
}

/** The flat convex polygon p (x, z, ...) of vertices v, turned to face up. */
function facing(B, v, p) {
  let a = 0; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; a += p[i] * p[j + 1] - p[j] * p[i + 1]; }
  for (let k = 1; k + 1 < v.length; k++) if (a < 0) B.tri(v[0], v[k], v[k + 1]); else B.tri(v[0], v[k + 1], v[k]);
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
// The ground draws Kenmore like any other street: pale sidewalk ribbons with the carriageways a step
// below. Here the sidewalk level is painted again inside KENMORE.zone in brick (footways, plazas,
// ribbons), with a soldier course behind the granite of every kerb, and the driveways over it in the
// ground's own colour; the openings cut all of it at the kerbs. On the road, the junction's
// carriageways inside KENMORE.junctions are in pavers and the crossings are paver paths. Everything is clipped
// to the zone (and the pavers to the box) triangle by triangle, so the edges are straight cuts.

function kenmorePaving(P, Pr, Lr, col, data, crossings, surface) {
  const O = GROUND_OPTIONS, zone = KENMORE.zone[0].map(([, z], i) => [i % 3 ? 1042 : 776, z]); // the box round it all
  const near = (pts) => { for (let i = 0; i < pts.length; i += 2) if (pts[i] > zone[0][0] - 40 && pts[i] < zone[1][0] + 40 && pts[i + 1] > zone[0][1] - 40 && pts[i + 1] < zone[2][1] + 40) return true; return false; };
  const roads = (data.roads ?? []).filter((r) => (r.l ?? 0) === 0 && near(r.pts));
  const K = new FlatBuilder();
  const brick = col.kenmoreBrick, soldier = col.kenmoreSoldier, service = Object.assign(K.color(PALETTE.roadService), { kind: KIND.roadService });
  // 1. plazas
  for (const rings of data.areas?.plaza ?? []) if (near(rings[0])) K.polygon(rings, 0, brick);
  const caps = new Map();
  // 2. sidewalk ribbons, lawns, the footways over them (as src/ground.js has it), then the soldier course behind every kerb
  for (const r of roads) if (isLowered(r)) K.ribbon(r.pts, r.w / 2 + O.pavedReach, r.w / 2 + O.pavedReach, 0, brick, caps);
  K.flushCaps(caps, 0, brick);
  for (const [kind, hex] of [['grass', PALETTE.grass], ['parking', PALETTE.parking]]) for (const rings of data.areas?.[kind] ?? []) if (near(rings[0])) K.polygon(rings, 0, Object.assign(K.color(hex), { kind: KIND[kind] })); // (their grain with them: plain green looked like a painted floor)
  for (const p of data.paths ?? []) if ((p.l ?? 0) === 0 && (p.k === 'f' || p.k === 'x') && near(p.pts)) K.ribbon(p.pts, p.w / 2, p.w / 2, 0, brick, caps, 8);
  K.flushCaps(caps, 0, brick, 8);
  for (const r of roads) if (r.k === 'service') K.ribbon(r.pts, r.w / 2, r.w / 2, 0, service, caps);
  K.flushCaps(caps, 0, service);
  for (const k of surface.kerbs) if (near(k.pts)) K.ribbon(offsetPolyline(k.pts, KERB_WIDTH + KENMORE.soldier / 2), KENMORE.soldier / 2, KENMORE.soldier / 2, 0, soldier, null, 6);
  let tris = 0; for (const piece of KENMORE.zone) tris += clipInto(K, P, piece);
  // where the brick meets the concrete of the next block: a flush course of granite across the walk
  KENMORE.zone[0].forEach((p, i, z) => { // (a ring that runs clockwise on the map: inwards is to the right)
    const q = z[(i + 1) % 4], L = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (-(q[1] - p[1]) / L) * KENMORE.course, nz = ((q[0] - p[0]) / L) * KENMORE.course;
    tris += clipInto(K, P, [p, q, [q[0] + nx, q[1] + nz], [p[0] + nx, p[1] + nz]], col.granite);
  });
  // 3. the junctions in pavers: their carriageways inside the boxes, in one tone (two-tone bands read
  //    as a fan of stripes from street level)
  const J = new FlatBuilder();
  for (const p of surface.pieces) {
    if (!p.open || p.kind === 'bed' || !near(p.q)) continue;
    const v = []; for (let i = 0; i < p.q.length; i += 2) v.push(J.vert(p.q[i], 0, p.q[i + 1], col.kenmorePaver));
    for (let k = 1; k + 1 < v.length; k++) J.tri(v[0], v[k], v[k + 1]);
  }
  for (const box of kenmoreJunctions(crossings)) tris += clipInto(J, Pr, box);
  // 4. the crossings (docs/streets/kenmore.md 2.4): a strip of asphalt through the pavers between two white
  //    lines; the short ones have two bands of red pavers along the walk, a dark band between them
  for (const c of crossings) {
    const lie = (a, b, k) => rect(Pr, c.ax, c.az, c.ux, c.uz, c.a0, c.a1, a, b, k), h = c.w / 2 - RAIL_W;
    lie(-c.w / 2, c.w / 2, col.kenmoreAsphalt);
    if (KENMORE.banded.some(([x, z]) => Math.hypot(c.ax + c.ux * (c.a0 + c.a1) / 2 - x, c.az + c.uz * (c.a0 + c.a1) / 2 - z) < 7)) for (const sg of [-1, 1]) { const a = sg * h * 0.36, b = sg * h * 0.98; lie(Math.min(a, b), Math.max(a, b), col.kenmoreBrick); }
    for (const [side, sg] of [[c.left, 1], [c.right, -1]]) { const m = sg * (c.w / 2 - RAIL_W / 2); rect(Lr, c.ax, c.az, c.ux, c.uz, side[0], side[1], m - RAIL_W / 2, m + RAIL_W / 2, col.white); }
  }
  return { triangles: tris, crossings: crossings.length };
}

/** KENMORE.junctions as convex polygons [[x, z], ...]; crossings: { ax, az, ux, uz, a0, a1, w } of net.crosswalks. */
function kenmoreJunctions(crossings) {
  return KENMORE.junctions.map(({ in: [cx, cz], walks, cut }) => {
    let q = [[cx - 60, cz - 60], [cx + 60, cz - 60], [cx + 60, cz + 60], [cx - 60, cz + 60]];
    const lines = cut.map(([ax, az, bx, bz]) => [ax, az, bx, bz]);
    for (const [wx, wz] of walks) {
      let c = null, best = 9; for (const o of crossings) { const m = (o.a0 + o.a1) / 2, d = Math.hypot(o.ax + o.ux * m - wx, o.az + o.uz * m - wz); if (d < best) { best = d; c = o; } }
      if (!c) continue;
      const sg = (cx - c.ax) * -c.uz + (cz - c.az) * c.ux > 0 ? -1 : 1, x = c.ax - c.uz * sg * (c.w / 2), z = c.az + c.ux * sg * (c.w / 2); lines.push([x, z, x + c.ux * 10, z + c.uz * 10]); // its far side
    }
    for (const [ax, az, bx, bz] of lines) {
      const side = (p) => (bx - ax) * (p[1] - az) - (bz - az) * (p[0] - ax), sg = Math.sign(side([cx, cz])), o = [];
      q.forEach((p, i) => { const r = q[(i + 1) % q.length], s = side(p) * sg, t = side(r) * sg; if (s >= 0) o.push(p); if ((s >= 0) !== (t >= 0)) { const f = s / (s - t); o.push([p[0] + (r[0] - p[0]) * f, p[1] + (r[1] - p[1]) * f]); } });
      q = o;
    }
    return q;
  });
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

/** Every triangle of `src` cut to the convex polygon `clip`, appended to `dst` at its height (in
 *  its own colour, or `c`). Returns the triangles added. */
function clipInto(src, dst, clip, c = null) {
  const P = src.pos, C = src.col, I = src.idx, X = src.ext; // (paving: four numbers a vertex)
  let n = 0;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], d = I[t + 2];
    const tri = [[P[a * 3], P[a * 3 + 2]], [P[b * 3], P[b * 3 + 2]], [P[d * 3], P[d * 3 + 2]]];
    const out = clipPolygon(tri, clip);
    if (out.length < 3) continue;
    const cc = c ?? [C[a * 3], C[a * 3 + 1], C[a * 3 + 2]];
    if (!c) cc.kind = Math.floor(X[a * 4]);
    const v = out.map(([x, z]) => { // where the point is on the source's own surface
      const [[ax, az], [bx, bz], [qx, qz]] = tri, D = (bx - ax) * (qz - az) - (qx - ax) * (bz - az) || 1e-9;
      const s = ((x - ax) * (qz - az) - (qx - ax) * (z - az)) / D, r = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / D;
      const g = (k) => X[a * 4 + k] + s * (X[b * 4 + k] - X[a * 4 + k]) + r * (X[d * 4 + k] - X[a * 4 + k]);
      dst.at = [g(2), g(3), X[a * 4 + 1] % 64]; const i = dst.vert(x, dst.y, z, cc); dst.at = null; return i;
    });
    for (let k = 1; k + 1 < v.length; k++) { dst.tri(v[0], v[k], v[k + 1]); n++; }
  }
  return n;
}

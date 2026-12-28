// Draws the Green Line B branch on Commonwealth Avenue and runs its trains.
//
//   const transit = buildTransit(groundData);  // the parsed ground.json (loadGround() returns it)
//   scene.add(transit.group);
//   collision.addWalls(transit.walls);          // reservation fence / barrier, platform backs, windscreens
//   transit.finish({ surface, net, collision }); // once, after createSurface(): the verges beside the tracks, the bus stops
//                                               // (src/bus-stops.js) and the static batch itself
//   every frame: transit.update(clockSeconds)
//
// Stones, timber, rust, pavers, worn paint and the pickets of the fences are worked out in the shader
// (src/transit-surface.js); what stands out close up comes from tools/streets/parts (places: tools/streets/line.mjs).
//
// Where things go comes from src/transit-data.js (pure); where the trains are comes from
// src/transit-schedule.js (pure). This file only builds meshes. Flat colours, no textures except
// the station name boards, which are plain text drawn into a small canvas (white on dark green,
// no roundel, no agency name).
//
// Draw calls (7):
//   transit-static       every fixed opaque part: ballast, ties, rails, platforms, shelters,
//                        fences, barriers, poles, portal cut, tunnel mouth. A ChunkedBatch (src/chunks.js):
//                        one geometry per grid cell and distance class, one multi-draw call
//   transit-cut-mask     resets the depth buffer over the open cut so it can be seen below y = 0
//   transit-glass        windscreen glass and chain-link fabric (vertex alpha)
//   transit-signs        the station name boards
//   transit-wires        contact and messenger wires, droppers, stays (1-pixel lines, which read
//                        at the low render resolution where thin geometry would vanish)
//   transit-prints       posters, line diagrams and screens at the stops, only near one (src/trolley-look.js)
//   transit-station-lamps  the shelter lamps' lit lenses, at night and near the camera only
//                        (the stations wave 3 block); not counted in the 6
//   transit-near         close-up track and overhead hardware within tens of metres of the camera
//                        (rail feet, tie plates, spikes, switch parts, cantilevers, insulators,
//                        wire tubes), one BatchedMesh (one multi-draw call, none when nothing is
//                        near): track-wires wave 3, TrackWiresNear
//   transit-trains       every train section, one BatchedMesh (one multi-draw call): the Type 8
//                        style lead car's three sections and the Type 7 style trailer's two;
//                        each section far, near (within TRAINS_NEAR of the camera: trucks,
//                        doors, lamps, pantograph...) or near with its doors open at a stop, and
//                        lit at night by its own lamp codes (see "trains wave 3")
//
// The open cut: the world's ground is one flat plane that writes depth at y = 0 (ground.js), so
// nothing below it shows. The cut mask is drawn after that plane (renderOrder) and pushes the depth
// back to the far plane over the cut's opening, and along the street over the trough the track lies in
// (its bed is lower than the sidewalk and the road, src/surface-levels.js) and over the paved crossings;
// the cut's walls, floor, the tunnel mouth and the bed are drawn next, then trains like anything else.
//
// Trains do not collide: they pass through the player without pushing (collision.js knows
// nothing about them), the same as any other moving scenery here.

import * as THREE from 'three';
import { atOnce } from './baked.js';
import { SKY_GLSL, skyUniforms } from './look.js';
import { buildTransitLayout, DIMS, STOPS, FENCES, GUARD, WALK, wireHeight } from './transit-data.js';
import { CUT_COLORS, STORED, alongTrack, drawCut, drawEndRail, drawIsland, drawPad, storedAt } from './trolley-cut.js';
import { FACING, TRACK, trackMaterial, trackFenceMaterial } from './transit-surface.js';
import { ROAD_Y, KERB_WIDTH, RAIL_DROP, RAIL_PAVING_Y, RESERVATION, CROSSING_END } from './surface-levels.js';
import { busStopPlaces, drawBusStops } from './bus-stops.js';
import { OPENINGS, stationGlass } from './kenmore-station.js';
import { RAMP } from './questrom-walks.js';
import { trainsAt, B_BRANCH_LINE } from './transit-schedule.js';
import { KIND } from './obstacles.js';
import { PANEL, WRAP_Y, createLooks, createStopPrints, printsInto } from './trolley-look.js';
import { ChunkedBatch, splitGeometry, cellIndex, cellKey } from './chunks.js';

/**
 * Distance classes of the static parts, metres to the nearest point of a grid cell's box
 * (src/chunks.js). culling.js applies them and can override them from its own tunables.
 */
/** Metres: the fixed parts are cut into pieces of this size, so that those beside and behind the camera drop out. */
const PIECE = 50;
export const TRANSIT_LOD = { shelterFar: 900, detailFar: 320, tieFar: 420, poleFar: 800, cutFar: 240, wireFar: Infinity };

/** Flat colours (sRGB hex). Survey values from refs/survey/transit.json where it gives them. */
export const TRANSIT_COLORS = {
  ballast: 0x8e8c86,
  ballastShoulder: 0x84827c,
  tie: 0x6b5a46,
  railTop: 0xb9bec2,
  railSide: 0x6e6258,
  cutFloor: 0x6d6c68,       // (the cut itself: CUT_COLORS in src/trolley-cut.js)
  cutBallast: CUT_COLORS.ballast, mulch: CUT_COLORS.mulch,
  concrete: 0xbab5ab,
  concreteShade: 0x8a867e,
  platform: 0x505356,      // dark asphalt
  platformBand: 0xe8b23a,  // broad yellow painted band
  platformLip: 0xd6d1c6,   // pale concrete lip
  platformFace: 0xb3aea4,
  backFence: 0x1c1d1f,
  shelterFrame: 0xc0392b,  // red posts and brackets
  shelterRoof: 0xb8bcbe,
  shelterRoofUnder: 0x9da2a5,
  shelterRib: 0xa2a7aa,
  screenFrame: 0x3e6b4f,   // dark green
  bench: 0x2f6a45,
  pipeRail: 0x9a9fa2,      // galvanised (colour not surveyed)
  busShelter: 0x1f2123,    // Blandford's small shelters: black, with an arched roof (central.md section 3)
  busShelterRoof: 0x2b2e30,
  // BU East canopies: BU Central's 2002-03 contract colours (b5 (c)2, ESTIMATE, medium): red
  // frame, light grey roof. (The contract's dark green screens #3E6B4F have no part to go on:
  // these canopies have no windscreens.)
  canopyFrame: 0xc0392b,
  canopyRoof: 0xb8bcbe,
  // Amory / Babcock (2021): frame and roof white or near-white (b5 (c)6, weak ESTIMATE); only the
  // wavy side panels carry colour, and those colours are NOT RESOLVED: a neutral
  wavyFrame: 0xe9eae6,
  wavyRoof: 0xf0f0ec,
  wavyRoofUnder: 0xd2d4d1,
  wavyPanel: 0xc9cbc8,
  domeFrame: 0x1e1f21,     // Packard's Corner: black frame
  domeRoof: 0xf1f1ec,      //   white domed roof sections
  lift: 0x8e9396,
  liftBase: 0x3a3d40,
  wood: 0x9a7a55,          // BU Central mini-high
  woodSide: 0x7a5d3e,
  signBoard: 0x1f4d36,
  cabinet: 0xb4b9bc,
  cabinetVent: 0x5a5e61,
  pole: 0x22382f,          // dark green steel (docs/streets/poles_signs.md 1.6), some of it faded:
  poleFaded: 0x3a5048,
  wire: 0x2a2a2a,
  pier: 0xb3aea4,          // cast-in-place pole foundation piers
  // grade crossings: paved full depth, a bare flangeway slot inside each rail, no rubber filler,
  // no tactile strip (b5 (b)5, READ)
  crossingRoad: 0x838489,  // the roadway's asphalt (ground.js PALETTE.road)
  crossingWalk: 0x7d8084,  // walkway crossings: an asphalt deck, with dark rubbery panels between the rails (central.md section 3)
  crossingPanel: 0x3b3c3e,
  crossingStrip: 0xd9a230, // yellow strips across both sides, seen at Blandford Street only
  platformPavers: 0x9d9c97, // BU Central: grey concrete pavers
  platformConcrete: 0xb4b1a8,
  walk: 0xaaa69c,           // the paved walk between a crossing and a platform's ramp
  platformDomes: 0xdda22c,
  fenceRust: 0x6a4433, fenceBlack: 0x1b1c1e, fencePicket: 0x3b4043, fenceGrey: 0x8c9194, fenceChain: 0x8f9594,
  guardRail: 0x77655a,     // weathering steel, faded
  verge: 0x74804f, bark: 0x5a4433, bush: 0x4d6a38, bushDark: 0x35502b, edging: 0x5d4a3a,
  flangeway: 0x2b2a28,
  flangewayWall: 0x5d5a55,
  // track-wires wave 3 (close-up track and overhead hardware; colours ESTIMATE unless noted)
  railWeb: 0x52483f,       // the rail's web, in the head's shade
  tiePlate: 0x45413d,      // steel tie plates (survey READ: timber ties with tie plates and spikes)
  spike: 0x34312e,
  frog: 0x5f5953,          // the frog casting at a switch
  switchMachine: 0x5a6064, // a plain grey box, no markings
  poleBand: 0x2c443a,      // the clamp band where the arm meets the pole, the pole cap
  basePlate: 0x7f8487,
  insulator: 0x6e5a4c,     // brown glazed insulators
  sectionInsulator: 0x3b3d3f,
  glass: 0xa9c6c0,
  // train
  body: 0xc9cdd0,
  band: 0x2e8b57,
  windows: 0x2a2c2e,
  door: 0x6f777c,
  doorFold: 0x5c6367,      // the Type 7's folding leaves, every other one (they fold outward)
  roofGear: 0x9ea3a6,
  under: 0x2f3133,
  bellows: 0x26282a,
  pantograph: 0x3a3d40,
  dest: 0xfff6d0,          // lit, blank
  endAccent: 0xc0392b,
  headlight: 0xf4f1e6,
};

const GLASS_ALPHA = 0.32;
/** Grass and ballast beside the tracks: from here (metres beyond the track) to the road's kerb, this much above the sidewalk. */
const VERGE = { from: 2.32, lift: 0.02 };
const WAVY_CEILING = 0.36; // m below the top of the wavy canopies
const FENCE_KINDS = Object.keys(FENCES);
const FENCE_COLOR = { rust: 'fenceRust', black: 'fenceBlack', tall: 'fenceBlack', picket: 'fencePicket', greypicket: 'fenceGrey', greybar: 'fenceGrey', chain: 'fenceChain' };

// Train dimensions. A train is two cars (b5 (c)1, refs/survey/b5/02-vehicles.md section 5; READ
// dimensions, ESTIMATE mix): a Type 8 style car leading, 22.6 m, three sections over two
// articulations, three sliding doors a side; a Type 7 style car trailing, 22 m, two sections over
// one articulation, two outward-folding doors a side. Both carry a pantograph on their leading
// section. Colours stay the built silver over green (repo observation).
const SW = 2.65;            // body width
const ART = 0.5;            // articulation gap between two sections of a car
const COUPLE = 0.9;         // gap between the two cars
const T8_LENGTH = 22.6, T7_LENGTH = 22.0;
const T8_MID = 3.6;                                // the short centre section (ESTIMATE)
const T8_END = (T8_LENGTH - 2 * ART - T8_MID) / 2; // 9.0: each cab section
const T7_SEC = (T7_LENGTH - ART) / 2;              // 10.75
const TRAIN_LENGTH = T8_LENGTH + COUPLE + T7_LENGTH; // 45.5 (the schedule's SERVICE.trainHalf, 23.4, pads it)
const MAX_TRAINS = 8;
const SLOTS = MAX_TRAINS + 1; // and the one that stands on the storage track (src/trolley-cut.js STORED)
/**
 * The five sections of a train, front to back: which geometry, the middle as a distance behind
 * the train's front, the length, and whether the section's +x end faces forward (1) or back (-1).
 */
const TRAIN_SECTIONS = [
  { geo: 't8a', car: 0, off: T8_END / 2, len: T8_END, facing: 1 },
  { geo: 't8m', car: 0, off: T8_END + ART + T8_MID / 2, len: T8_MID, facing: 1 },
  { geo: 't8b', car: 0, off: T8_LENGTH - T8_END / 2, len: T8_END, facing: -1 },
  { geo: 't7a', car: 1, off: T8_LENGTH + COUPLE + T7_SEC / 2, len: T7_SEC, facing: 1 },
  { geo: 't7b', car: 1, off: TRAIN_LENGTH - T7_SEC / 2, len: T7_SEC, facing: -1 },
];

// ---------------------------------------------------------------------------------------------
// geometry builder: non-indexed triangles, a flat normal per triangle, a colour per vertex

const _c = new THREE.Color();
function rgb(hex, a = null) {
  _c.setHex(hex);
  return a === null ? [_c.r, _c.g, _c.b] : [_c.r, _c.g, _c.b, a];
}

// What a colour is made of (TRACK in src/transit-surface.js), by the colour's own array: a face drawn with
// col.ballast is ballast. madeOf() makes a shade of a colour that is made of the same.
const MADE_OF = new WeakMap();
const madeOf = (c, kind) => { MADE_OF.set(c, kind); return c; };
const shadeOf = (c, k) => madeOf(c.map((v, i) => (i < 3 ? v * k : v)), MADE_OF.get(c) ?? 0);

class Builder {
  constructor(alpha = false) {
    this.alpha = alpha;
    this.pos = []; this.nor = []; this.col = []; this.uv = null;
    this.trk = [];      // aTrack: along, across, what it is made of
    this.uvq = null;    // the along and across of the next quad's four corners; else worked out from its place
  }

  tri(a, b, c, ca, cb = ca, cc = ca, ta = null, tb = null, tc = null) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-12) return;
    nx /= l; ny /= l; nz /= l;
    // Everything built here is drawn double-sided, so lighting never depended on the winding, but
    // the shadow lookup is pushed along THIS normal (normalBias). A top face wound the other way
    // was pushed down into itself: moire on the track bed and wall caps on a real GPU. Faces that
    // are not near vertical always get the upward normal.
    // (Walls and undersides seen from their back: FACING in src/transit-surface.js.)
    if (ny < -0.3) { nx = -nx; ny = -ny; nz = -nz; [b, c] = [c, b]; [cb, cc] = [cc, cb]; [tb, tc] = [tc, tb]; }
    const kind = MADE_OF.get(ca) ?? 0, flat = ny > 0.6;
    for (const [p, col, t] of [[a, ca, ta], [b, cb, tb], [c, cc, tc]]) {
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(nx, ny, nz);
      this.col.push(...col);
      if (!this.trk) continue;
      if (t) this.trk.push(t[0], t[1], kind); else if (!kind) this.trk.push(0, 0, 0);
      else if (flat) this.trk.push(p[0], p[2], kind); else { const l = Math.hypot(nx, nz) || 1; this.trk.push((p[2] * nx - p[0] * nz) / l, p[1], kind); }
    }
  }

  /** a b c d in order round the quad. Optional per-corner colours. */
  quad(a, b, c, d, ca, cb = ca, cc = ca, cd = ca) {
    const t = this.uvq; this.uvq = null;
    if (t) { this.tri(a, b, c, ca, cb, cc, t[0], t[1], t[2]); this.tri(a, c, d, ca, cc, cd, t[0], t[2], t[3]); }
    else { this.tri(a, b, c, ca, cb, cc); this.tri(a, c, d, ca, cc, cd); }
  }

  /** A box between two points with a w x h cross-section (w horizontal, h at right angles). */
  beam(A, B, w, h, col, caps = true) {
    const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2];
    const L = Math.hypot(dx, dy, dz);
    if (L < 1e-6) return;
    const d = [dx / L, dy / L, dz / L];
    let s = [d[2], 0, -d[0]]; // horizontal, at right angles to d
    let sl = Math.hypot(s[0], s[2]);
    if (sl < 1e-6) { s = [1, 0, 0]; sl = 1; }
    s = [s[0] / sl, 0, s[2] / sl];
    const u = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]];
    const corner = (P, i, j) => [P[0] + s[0] * w * i / 2 + u[0] * h * j / 2, P[1] + s[1] * w * i / 2 + u[1] * h * j / 2, P[2] + s[2] * w * i / 2 + u[2] * h * j / 2];
    const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const a = ring.map(([i, j]) => corner(A, i, j)), b = ring.map(([i, j]) => corner(B, i, j));
    for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; this.quad(a[k], a[m], b[m], b[k], col); }
    if (caps) { this.quad(a[0], a[1], a[2], a[3], col); this.quad(b[0], b[1], b[2], b[3], col); }
  }

  /** Upright prism (sides only, plus a top cap), `sides` faces. */
  post(x, y0, z, y1, r, sides, col) {
    const ring = [];
    for (let i = 0; i < sides; i++) { const a = (i / sides) * Math.PI * 2 + Math.PI / sides; ring.push([x + Math.cos(a) * r, z + Math.sin(a) * r]); }
    for (let i = 0; i < sides; i++) {
      const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % sides];
      this.quad([bx, y0, bz], [ax, y0, az], [ax, y1, az], [bx, y1, bz], col); // (outward, or a post stands in its own shadow)
    }
    for (let i = 1; i + 1 < sides; i++) this.tri([ring[0][0], y1, ring[0][1]], [ring[i][0], y1, ring[i][1]], [ring[i + 1][0], y1, ring[i + 1][1]], col);
  }

  get triangles() { return this.pos.length / 9; }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, this.alpha ? 4 : 3));
    if (this.trk) g.setAttribute('aTrack', new THREE.Float32BufferAttribute(this.trk, 3));
    if (this.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeBoundingSphere();
    return g;
  }
}

// ---------------------------------------------------------------------------------------------
// street details along the line (b5 (b)5, (c)4)

/** Grade crossings and pole foundations, metres. */
const TRANSIT_GROUND = {
  flangeway: 0.065,   // bare slot inside each rail at a crossing (width ESTIMATE, about 2.5 in)
  slotFloor: 0.04,    // its floor (depth ESTIMATE)
  paving: RAIL_PAVING_Y + RAIL_DROP, // the crossing's paving above the bed, just under the rail heads
  pierSize: 0.5,      // pole foundation pier, square in plan (ESTIMATE)
  pierHeight: 0.5,    // standing above grade: at least 0.46 m (READ for the GLX standard)
};

/**
 * Pave every crossing gap full depth: the ballast's cross-section (flat top and both shoulders)
 * in the roadway's or walkway's paving, with a bare flangeway slot on the gauge side of each
 * rail (no filler, no tactile strip). The rails themselves run through (their sides reach down
 * to the slot floor everywhere).
 */
function transit_ground_crossings(B, gaps, { strip, at, H, D, col, samples, toe }) {
  const T = TRANSIT_GROUND, top = T.paving, bh = D.ballastHalf, out = RESERVATION.outer + 0.15, low = ROAD_Y + RAIL_DROP - 0.004;
  const g2 = D.gauge / 2 + D.railHead / 2, rh = D.railHead / 2, fw = T.flangeway, yF = T.slotFloor;
  // lateral edges of the paved pieces between the rails and slots, across the bed (left to right)
  const edges = (s) => {
    const h = H(s);
    return [-(h + bh), -h - g2 - rh, -h - g2 + rh + fw, -h + g2 - rh - fw, -h + g2 + rh, h - g2 - rh, h - g2 + rh + fw, h + g2 - rh - fw, h + g2 + rh, h + bh];
  };
  for (const g of gaps) {
    const ss = samples(g.s0, g.s1); // (in a bend as often as the opening in the ground, or the sky shows between them)
    const road = g.kinds.includes('road'), c = road ? col.crossingRoad : col.crossingWalk;
    // down to the street's level at the edges of the reservation (the same slope as in src/surface.js)
    strip(B, ss, (s) => [[-(H(s) + out), low], [-(H(s) + bh), top]], c);
    strip(B, ss, (s) => [[H(s) + bh, top], [H(s) + out, low]], c);
    if (g.strips) {
      const y = (d) => top + ((low - top) * (d - bh)) / (out - bh) + 0.006;
      for (const m of [-1, 1]) strip(B, ss, (s) => [[m * (H(s) + 1.85), y(1.85), 1.85], [m * (H(s) + 2.46), y(2.46), 2.46]], col.crossingStrip);
    }
    // the paving's ends: a concrete header from kerb to kerb, level with it; the ballast is banked up against that (bedLift)
    for (const [s, e] of [[g.s0, -1], [g.s1, 1]]) {
      const to = s + e * CROSSING_END.head, sh = [Math.min(s, to), Math.max(s, to)], p = (lat, y) => at(to, lat, y), w = (x) => toe(to) + x;
      B.quad(p(-w(0), 0), p(w(0), 0), p(w(0), top), p(-w(0), top), col.concrete);
      for (const m of [-1, 1]) {
        strip(B, sh, (x) => [[m * edges(x)[9], top], [m * toe(to), top]], col.concrete);
        B.quad(at(s, m * (H(s) + bh), 0), at(s, m * (H(s) + out), 0), at(s, m * (H(s) + out), low), at(s, m * (H(s) + bh), top), c);
      }
      for (const k of [0, 2, 4, 6, 8]) strip(B, sh, (x) => { const q = edges(x); return [[q[k], top], [q[k + 1], top]]; }, col.concrete);
      for (const k of [1, 3, 5, 7]) strip(B, sh, (x) => { const q = edges(x); return [[q[k], yF], [q[k + 1], yF]]; }, col.flangeway); // (the slots go on through it)
    }
    // where people cross: panels between the rails and a narrow one outside each rail
    const F = 0.42, pieces = road ? [[0, 1, c], [2, 3, c], [4, 5, c], [6, 7, c], [8, 9, c]] : [[2, 3, col.crossingPanel], [6, 7, col.crossingPanel]];
    for (const [k, m, cc] of pieces) strip(B, ss, (s) => { const e = edges(s); return [[e[k], top], [e[m], top]]; }, cc);
    if (!road) for (const [k, m, a] of [[0, 1, 1], [4, 5, 0], [5, 4, 0], [9, 8, 1]]) { // k the far side, m the rail
      const inner = (e) => e[m] + Math.sign(e[k] - e[m]) * F;
      strip(B, ss, (s) => { const e = edges(s); return [[e[m], top], [inner(e), top]]; }, col.crossingPanel);
      if (a) strip(B, ss, (s) => { const e = edges(s); return [[inner(e), top], [e[k], top]]; }, c);
      else if (k === 4) strip(B, ss, (s) => { const e = edges(s); return [[e[4] + F, top], [e[5] - F, top]]; }, c);
    }
    // the slots: a dark floor and the wall on the paving's side (the rail's side is the other)
    for (const side of [-1, 1]) {
      for (const r of [-1, 1]) {
        const d = -r; // toward the track centre: the gauge side
        const e0 = (s) => side * H(s) + r * g2 + d * rh, e1 = (s) => e0(s) + d * fw;
        strip(B, ss, (s) => [[e0(s), yF], [e1(s), yF]], col.flangeway);
        strip(B, ss, (s) => [[e1(s), yF], [e1(s), top]], col.flangewayWall);
      }
    }
  }
}

/** A square concrete pier at a pole's foot, sides along the track direction (tx, tz). */
function transit_ground_pier(B, x, y, z, tx, tz, c) {
  const h = TRANSIT_GROUND.pierSize / 2, y1 = y + TRANSIT_GROUND.pierHeight, nx = -tz, nz = tx;
  const pt = (i, j, yy) => [x + tx * h * i + nx * h * j, yy, z + tz * h * i + nz * h * j];
  const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let k = 0; k < 4; k++) {
    const [i0, j0] = ring[k], [i1, j1] = ring[(k + 1) % 4];
    B.quad(pt(i0, j0, y - 0.05), pt(i1, j1, y - 0.05), pt(i1, j1, y1), pt(i0, j0, y1), c);
  }
  B.quad(pt(-1, -1, y1), pt(1, -1, y1), pt(1, 1, y1), pt(-1, 1, y1), c);
}

// ---- stations wave 3 ------------------------------------------------------------------------
// Close-up furniture and finish on the six surface stops, on top of what the stop loop in
// buildTransit draws (refs/survey/b5/06-transit.md, 11-second-pass-transit-and-street.md section 1,
// OPEN-ITEMS (c)): edge nosing and kerb joints, ramp handrails, bench arms and slats, leaning
// rails, litter and recycling bins, blank information panels, blank sign blades, Amory and
// Babcock's countdown screens and call boxes, shelter lamps, gutters, fascias and downpipes, and
// mullions on Blandford's small shelters.
//
// Drawn only near the camera: everything is one distance class, 'transit-station', inside the
// transit-static batch (no extra draw call), one piece per platform so each platform switches off
// on its own. The lit lenses of the shelter lamps are a second small batch,
// 'transit-station-lamps' (unlit, like citylights' lenses), shown only at night
// (stationsNight(clock.night), from main.js); by day an unlit grey diffuser in the static batch
// stands in for them. citylights.js already lights the deck of the platforms.
// Solid pieces (bins, panels, sign posts, call boxes, ramp handrails) are returned as thin
// collision walls and added to transit.walls.
//
// Kept from the survey: BU East / BU Central's red frames, dark green screens and grey roofs,
// Amory / Babcock's white frames and neutral panels, the painted band and pale lip with no
// truncated domes, Blandford's "no signage showing the station name" (READ: no sign blade there),
// Packard's Corner's outbound platform with "no fence, no amenities at all" (READ: nothing added
// on it), benches one per 200 ft (READ: no extra benches). Not added: fare equipment (no source
// has fares collected on these surface platforms) and any new fence (west of the BU Bridge the
// fence is a CONFLICT: the built chain link stays as it is). Every size here is an ESTIMATE;
// signs, screens and panels are blank, with no lettering or marks.

/** Distance limits, metres to the nearest point of a platform's box (src/culling.js). */
export const STATIONS_LOD = { near: 130, lamps: 300 };

const STATIONS_COLORS = {
  nosing: 0x9d9a92,     // precast edge nosing
  joint: 0x7f7c75,      // joints between the kerb units of the platform face
  steel: 0x3a3d40,      // bench arms, lamp housings, brackets: dark painted steel
  lean: 0x5b6064,       // leaning rail
  slat: 0x22502d,       // gaps between the bench slats (a darker bench green)
  binTrash: 0x2e3133,   // generic litter bin, dark charcoal (bins are NOT RESOLVED in the survey)
  binRecycle: 0x3d5f7c, // generic recycling bin, plain blue, no marks
  binLid: 0x1c1e20,
  binSlot: 0x0b0c0d,
  panelFace: 0xe3e5e0,  // blank map / information panel
  panelBack: 0x5f6468,
  blade: 0x1f4d36,      // blank sign blade, the name boards' dark green
  pylon: 0x2f3234,
  screen: 0x121417,     // blank countdown screen
  callBox: 0x80868a,
  callFace: 0x2a2d30,
  lensDay: 0xd5d8d2,    // lamp diffuser by day
  lensNight: 0xeef3ff,  // and lit (citylights GLOW.colors.platform)
  gutter: 0x8f9497,
};

/**
 * What each stop gets, per platform side (+1 outbound, -1 inbound). nosing: a precast edge
 * nosing (the rebuilt raised platforms only; Blandford and Packard's Corner are kerbs).
 */
// ads: cases with a poster on either side at the back of the platform; digital: one of them is a screen (how many: ESTIMATE)
const STATIONS_SIDE_FULL = { bins: 2, panel: true, pylon: true, ads: 1 };
const STATIONS_SIDE_2021 = { bins: 2, panel: true, pylon: true, callBox: true, screen: true, ads: 2, digital: true };
const STATIONS_STOPS = {
  blandford: { nosing: false, sides: { 1: { bins: 1, endCase: true }, [-1]: { bins: 1, endCase: true } } },       // makeshift
  'bu-east': { nosing: true, sides: { 1: STATIONS_SIDE_FULL, [-1]: STATIONS_SIDE_FULL } },
  'bu-central': { nosing: true, sides: { 1: STATIONS_SIDE_FULL, [-1]: STATIONS_SIDE_FULL } },
  // 2021: "countdown clocks, screens, call boxes, benches, lighting, maps, wayfinding" (READ)
  amory: { nosing: true, sides: { 1: STATIONS_SIDE_2021, [-1]: STATIONS_SIDE_2021 } },
  babcock: { nosing: true, sides: { 1: STATIONS_SIDE_2021, [-1]: STATIONS_SIDE_2021 } },
  // inbound only: a freestanding sign post (ESTIMATE, low); the outbound platform has nothing
  packards: { nosing: false, sides: { [-1]: { pylon: true } } },
};

/** A box in a stop's local frame W(a, d, y): a along the line, d across, y up. */
function stations_box(B, W, a0, a1, d0, d1, y0, y1, c, bottom = false) {
  const p000 = W(a0, d0, y0), p100 = W(a1, d0, y0), p110 = W(a1, d1, y0), p010 = W(a0, d1, y0);
  const p001 = W(a0, d0, y1), p101 = W(a1, d0, y1), p111 = W(a1, d1, y1), p011 = W(a0, d1, y1);
  B.quad(p000, p100, p101, p001, c); B.quad(p100, p110, p111, p101, c);
  B.quad(p110, p010, p011, p111, c); B.quad(p010, p000, p001, p011, c);
  B.quad(p001, p101, p111, p011, c);
  if (bottom) B.quad(p000, p010, p110, p100, c);
}

/**
 * Builds the wave-3 station pieces. env: the closures of buildTransit (L, D, P, H, strip, col).
 * Returns { parts (for the transit-static ChunkedBatch), lampBatch, walls, setNight, stats }.
 */
function stations_build({ L, D, P, H, strip, col, prints }) {
  const C = Object.fromEntries(Object.entries(STATIONS_COLORS).map(([k, v]) => [k, rgb(v)]));
  const parts = [], lampParts = [], walls = [];
  const stats = { triangles: 0, lampTriangles: 0, walls: 0, bins: 0, panels: 0, pylons: 0, lamps: 0 };
  const q = {};

  for (const st of L.stops) {
    const cfg = STATIONS_STOPS[st.id] ?? { nosing: false, sides: {} };
    const E = D.platformEdge, backD = E + st.width;
    const ph = (s) => L.platformY(st, s) + RAIL_DROP; // above the bed, like everything here
    const ss = [];
    for (let s = st.s0; s < st.s1; s += 2) ss.push(s);
    ss.push(st.s1);
    if (st.ramp > 0) for (const r of [st.s0 + st.ramp, st.s1 - st.ramp]) if (!ss.includes(r)) ss.push(r);
    ss.sort((a, b) => a - b);

    for (const side of [1, -1]) {
      const B = new Builder(), LB = new Builder();
      const sc = cfg.sides[side] ?? null;
      const lat = (s, d) => side * (H(s) + d);
      const frame = (sm) => {
        L.at(sm, q);
        const f = { ux: q.tx, uz: q.tz, nx: (q.ox / q.h) * side, nz: (q.oz / q.h) * side, x: q.x, z: q.z, h0: q.h, base: q.y + st.height };
        f.W = (a, d, y) => [f.x + f.ux * a + f.nx * (f.h0 + d), f.base + y, f.z + f.uz * a + f.nz * (f.h0 + d)];
        return f;
      };
      // a solid footprint (a0..a1 x d0..d1 in frame f) as four thin walls, `top` above the deck
      const solid = (f, a0, a1, d0, d1, top, name) => {
        const c = [f.W(a0, d0, 0), f.W(a1, d0, 0), f.W(a1, d1, 0), f.W(a0, d1, 0)];
        for (let k = 0; k < 4; k++) {
          const A = c[k], Bp = c[(k + 1) % 4];
          walls.push({ ax: A[0], az: A[2], bx: Bp[0], bz: Bp[2], base: 0, top: st.height + top, name: `${st.id} ${name}` });
        }
      };
      const toTrack = [-frame(st.s).nx, -frame(st.s).nz], back = [-toTrack[0], -toTrack[1]];
      if (sc) prints.stop(frame(st.s).x, frame(st.s).z);
      // a lamp: dark housing under a roof whose underside is at `under`, a diffuser below it
      const lamp = (W, a, d, under, len) => {
        stations_box(B, W, a - len / 2, a + len / 2, d - 0.08, d + 0.08, under - 0.07, under, C.steel, true);
        B.quad(W(a - len / 2 + 0.03, d - 0.055, under - 0.074), W(a + len / 2 - 0.03, d - 0.055, under - 0.074), W(a + len / 2 - 0.03, d + 0.055, under - 0.074), W(a - len / 2 + 0.03, d + 0.055, under - 0.074), C.lensDay);
        LB.uvq = LIT_FACE;
        LB.quad(W(a - len / 2 + 0.03, d - 0.055, under - 0.078), W(a + len / 2 - 0.03, d - 0.055, under - 0.078), W(a + len / 2 - 0.03, d + 0.055, under - 0.078), W(a - len / 2 + 0.03, d + 0.055, under - 0.078), C.lensNight);
        stats.lamps++;
      };
      // bench arms (ends and every ~1 m, so nobody lies along it) and slat gaps on the seat
      const benchDetail = (W, a0, a1, bd) => {
        const n = Math.max(1, Math.round((a1 - a0) / 1.0));
        for (let k = 0; k <= n; k++) {
          const a = a0 + 0.06 + ((a1 - a0 - 0.12) * k) / n;
          // an open loop: a front upright and a top bar running back
          B.beam(W(a, bd - 0.16, 0.48), W(a, bd - 0.16, 0.665), 0.025, 0.025, C.steel, false);
          B.beam(W(a, bd - 0.18, 0.665), W(a, bd + 0.1, 0.665), 0.035, 0.02, C.steel);
          B.beam(W(a, bd + 0.08, 0.48), W(a, bd + 0.08, 0.665), 0.025, 0.025, C.steel, false);
        }
        for (const t of [-0.07, 0.07]) B.quad(W(a0 + 0.02, bd + t - 0.008, 0.483), W(a1 - 0.02, bd + t - 0.008, 0.483), W(a1 - 0.02, bd + t + 0.008, 0.483), W(a0 + 0.02, bd + t + 0.008, 0.483), C.slat);
      };
      // a U-section gutter along a, d0..d1 wide, y0 (bottom)..y1 (rim)
      const gutter = (W, a0, a1, d0, d1, y0, y1) => {
        B.quad(W(a0, d0, y0), W(a1, d0, y0), W(a1, d1, y0), W(a0, d1, y0), C.gutter);
        for (const d of [d0, d1]) B.quad(W(a0, d, y0), W(a1, d, y0), W(a1, d, y1), W(a0, d, y1), C.gutter);
        for (const a of [a0, a1]) B.quad(W(a, d0, y0), W(a, d1, y0), W(a, d1, y1), W(a, d0, y1), C.gutter);
      };
      const pipe = (A, Bp) => B.beam(A, Bp, 0.075, 0.075, C.gutter);

      // ---- what stands at the back of the platform already: where new things must not go
      const blocked = [];
      for (const sh of st.shelters) {
        if (sh.side !== side) continue;
        if (sh.kind !== 'wavy') { blocked.push([sh.s0 - 0.4, sh.s1 + 0.4]); continue; }
        const c = (sh.s0 + sh.s1) / 2, half = (sh.s1 - sh.s0) / 2, nb = Math.max(2, Math.round((2 * half) / 5.7));
        for (let k = 0; k <= nb; k++) { const s = c - half + 0.3 + ((2 * half - 0.6) * k) / nb; blocked.push([s - 0.45, s + 0.45]); }
        blocked.push([c - 2.4, c + 2.4]); // the bench
      }
      for (const p of L.poles) if (p.side === side && p.base > 0 && p.s > st.s0 - 1 && p.s < st.s1 + 1) blocked.push([p.s - 0.55, p.s + 0.55]);
      if (st.cabinet && side === 1) blocked.push([st.s0 + st.ramp + 0.4, st.s0 + st.ramp + 2.0]);
      if (st.lifts) blocked.push([st.s1 - st.ramp - 3.5, st.s1 - st.ramp - 1.5]);
      if (st.miniHigh && st.miniHigh.side === side) blocked.push([st.miniHigh.s0 - 0.6, st.miniHigh.rampEnd + 0.6]);
      const lo = st.s0 + st.ramp + 0.35, hi = st.s1 - st.ramp - 0.35;
      // the nearest free chainage to `want` (searching toward `dir` first) for a thing `len` long
      const place = (want, len, dir) => {
        for (const dd of [dir, -dir]) {
          for (let k = dd === dir ? 0 : 1; k < 160; k++) {
            const s = want + dd * k * 0.25, a = s - len / 2, b = s + len / 2;
            if (a < lo || b > hi) continue;
            if (blocked.some(([x0, x1]) => b > x0 && a < x1)) continue;
            blocked.push([a - 0.15, b + 0.15]);
            return s;
          }
        }
        return null;
      };

      // ---- platform edge: nosing (rebuilt stops) and kerb-unit joints on the face (all)
      if (cfg.nosing) {
        const n0 = E - 0.018, n1 = E + 0.06, yb = -0.05, yt = 0.009;
        strip(B, ss, (s) => [[lat(s, n0), ph(s) + yb], [lat(s, n0), ph(s) + yt]], C.nosing);
        strip(B, ss, (s) => [[lat(s, n0), ph(s) + yt], [lat(s, n1), ph(s) + yt]], C.nosing);
        strip(B, ss, (s) => [[lat(s, n1), ph(s) + 0.002], [lat(s, n1), ph(s) + yt]], C.nosing);
        strip(B, ss, (s) => [[lat(s, n0), ph(s) + yb], [lat(s, E), ph(s) + yb]], C.nosing);
      }
      for (let s = st.s0 + 1.5; s < st.s1 - 0.5; s += 1.5) {
        const yTop = ph(s) - (cfg.nosing ? 0.055 : 0.012);
        if (yTop < D.ballastTop + 0.03) continue;
        const l = lat(s, E - 0.005);
        B.quad(P(s - 0.007, l, D.ballastTop), P(s + 0.007, l, D.ballastTop), P(s + 0.007, l, yTop), P(s - 0.007, l, yTop), C.joint);
      }

      // ---- ramp handrails along the back, where the back fence or railing leaves the ramps open
      if (st.ramp > 0 && (st.back[side]?.startsWith('bar') || st.back[side] === 'pipe')) {
        const rd = backD - 0.1;
        for (const [ra, rb] of [[st.s0 + 0.15, st.s0 + st.ramp - 0.1], [st.s1 - st.ramp + 0.1, st.s1 - 0.15]]) {
          for (const s of [ra, (ra + rb) / 2, rb]) B.beam(P(s, lat(s, rd), ph(s)), P(s, lat(s, rd), ph(s) + 0.95), 0.05, 0.05, col.pipeRail, false);
          for (const y of [0.92, 0.45]) B.beam(P(ra, lat(ra, rd), ph(ra) + y), P(rb, lat(rb, rd), ph(rb) + y), 0.048, 0.048, col.pipeRail);
          const [ax, , az] = P(ra, lat(ra, rd), 0), [bx, , bz] = P(rb, lat(rb, rd), 0);
          walls.push({ ax, az, bx, bz, base: 0, top: st.height + 1.0, name: `${st.id} ramp handrail` });
        }
      }

      // ---- shelters: bench arms and slats, leaning rails, lamps, gutters, fascias, mullions
      let firstShelter = null;
      for (const sh of st.shelters) {
        if (sh.side !== side) continue;
        if (!firstShelter || sh.s0 < firstShelter.s0) firstShelter = sh;
        const f = frame((sh.s0 + sh.s1) / 2), W = f.W, half = (sh.s1 - sh.s0) / 2;
        if (sh.kind === 'redgreen') {
          const postD = backD - 0.5, frontD = postD - D.shelterDepth, sd = postD + 0.12;
          const roofY = (d) => { const u = (postD + 0.35 - d) / (postD + 0.35 - (frontD - 0.25)); return 2.95 + 0.25 * u + 0.16 * Math.sin(Math.PI * u); };
          benchDetail(W, -2, 2, sd - 0.35);
          // leaning rails on the back screen either side of the bench
          for (const m of [-1, 1]) {
            const a0 = m * 2.4, a1 = m * (half - 0.35);
            B.beam(W(a0, sd - 0.2, 0.8), W(a1, sd - 0.2, 0.8), 0.08, 0.06, C.lean);
            for (const a of [a0, a1]) B.beam(W(a, sd - 0.17, 0.8), W(a, sd - 0.04, 0.8), 0.03, 0.03, C.steel);
          }
          const dm = (postD + frontD) / 2;
          for (const a of [-half / 2, half / 2]) lamp(W, a, dm, Math.min(roofY(dm - 0.08), roofY(dm + 0.08)) - 0.05, 1.2);
          // gutter under the low (back) edge of the curved roof, a downpipe at the east end
          const rd0 = postD + 0.35, yr = roofY(rd0);
          gutter(W, -half - 0.3, half + 0.3, rd0 - 0.13, rd0 - 0.01, yr - 0.2, yr - 0.08);
          pipe(W(-half - 0.15, rd0 - 0.07, yr - 0.2), W(-half - 0.15, rd0 - 0.07, 0.04));
        } else if (sh.kind === 'canopy') {
          const postD = backD - 0.4, frontD = postD - 2.2, y0 = 2.9, y1 = 3.05;
          const dB = postD + 0.25, dF = frontD - 0.15;
          const under = (d) => y1 - 0.08 + ((y0 - y1) * (dB - d)) / (dB - dF);
          benchDetail(W, -1.6, 1.6, postD - 0.35);
          for (const a of [-1.2, 1.2]) lamp(W, a, postD - 1.2, Math.min(under(postD - 1.12), under(postD - 1.28)), 1.0);
          // a deeper fascia front and back (roof grey), the gutter behind the low front one, and
          // its downpipe under an arm and down a post
          for (const [d, y] of [[dF - 0.012, y0], [dB + 0.012, y1]]) B.quad(W(-half, d, y - 0.22), W(half, d, y - 0.22), W(half, d, y + 0.03), W(-half, d, y + 0.03), col.canopyRoof);
          gutter(W, -half + 0.02, half - 0.02, dF + 0.005, dF + 0.13, y0 - 0.21, y0 - 0.11);
          const ap = half - 0.4 - 0.13;
          pipe(W(ap, dF + 0.07, y0 - 0.2), W(ap, postD, y0 - 0.2));
          pipe(W(ap, postD, y0 - 0.2), W(ap, postD, 0.04));
        } else if (sh.kind === 'wavy') {
          const postD = backD - 0.4, frontD = E + 0.35, yT = 3.25;
          const nb = Math.max(2, Math.round((2 * half) / 5.7)), pitch = (2 * half - 0.6) / nb;
          const ak = (k) => -half + 0.3 + pitch * k;
          benchDetail(W, -2, 2, postD - 0.35);
          for (let k = 0; k < nb; k++) lamp(W, ak(k) + pitch / 2, (postD + frontD) / 2, yT - WAVY_CEILING, 1.5);
          // leaning rails between two pairs of posts, toward the ends
          if (nb >= 4) {
            for (const k of [1, nb - 2]) {
              B.beam(W(ak(k) + 0.2, postD - 0.13, 0.8), W(ak(k + 1) - 0.2, postD - 0.13, 0.8), 0.08, 0.06, C.lean);
              for (const [a, a2] of [[ak(k) + 0.08, ak(k) + 0.2], [ak(k + 1) - 0.08, ak(k + 1) - 0.2]]) B.beam(W(a, postD, 0.8), W(a2, postD - 0.13, 0.8), 0.03, 0.03, C.steel);
              const sm = (sh.s0 + sh.s1) / 2 + (ak(k) + ak(k + 1)) / 2;
              blocked.push([sm - pitch / 2, sm + pitch / 2]);
            }
          }
          // downpipes on the back of the two end posts, with a hopper under the roof
          for (const k of [0, nb]) {
            stations_box(B, W, ak(k) - 0.09, ak(k) + 0.09, postD + 0.09, postD + 0.25, yT - 0.26, yT - 0.08, C.gutter, true);
            pipe(W(ak(k), postD + 0.15, yT - 0.26), W(ak(k), postD + 0.15, 0.04));
          }
          // Amory / Babcock: a blank countdown screen hung from the roof, across the platform
          if (sc?.screen) {
            const a = ak(Math.floor(nb / 2)) + pitch * 0.25, dm = (postD + frontD) / 2;
            stations_box(B, W, a - 0.06, a + 0.06, dm - 0.55, dm + 0.55, yT - 0.66, yT - 0.3, C.steel, true);
            for (const s2 of [-1, 1]) B.quad(W(a + s2 * 0.064, dm - 0.5, yT - 0.62), W(a + s2 * 0.064, dm + 0.5, yT - 0.62), W(a + s2 * 0.064, dm + 0.5, yT - 0.34), W(a + s2 * 0.064, dm - 0.5, yT - 0.34), C.screen);
            for (const s2 of [-1, 1]) { // the next train, read from either end
              const p = (w, y0, y1) => [W(a + s2 * 0.068, dm - w / 2, yT + y0), W(a + s2 * 0.068, dm + w / 2, yT + y0), W(a + s2 * 0.068, dm + w / 2, yT + y1), W(a + s2 * 0.068, dm - w / 2, yT + y1)];
              prints.arrivals(p(0.92, -0.46, -0.35), p(0.34, -0.6, -0.471), [f.ux * s2, f.uz * s2], st.id, side);
            }
            for (const d of [dm - 0.4, dm + 0.4]) B.beam(W(a, d, yT - 0.3), W(a, d, yT - 0.06), 0.03, 0.03, C.steel, false);
          }
        } else if (sh.kind === 'bus') {
          const bk = backD - 0.3, fr0 = bk - 1.3, top = 2.3;
          benchDetail(W, -1.1, 1.1, bk - 0.3);
          // mullions in the back and end screens
          for (let k = 1; k < 4; k++) { const a = -half + (2 * half * k) / 4; B.beam(W(a, bk, 0.1), W(a, bk, top - 0.05), 0.045, 0.045, col.busShelter, false); }
          for (const a of [-half, half]) B.beam(W(a, (bk + fr0 + 0.4) / 2, 0.1), W(a, (bk + fr0 + 0.4) / 2, top - 0.05), 0.045, 0.045, col.busShelter, false);
          // fascia round the flat roof
          const r0 = bk - 1.425 - 0.012, r1 = bk + 0.125 + 0.012, ra = half + 0.112;
          for (const d of [r0, r1]) B.quad(W(-ra, d, top - 0.04), W(ra, d, top - 0.04), W(ra, d, top + 0.12), W(-ra, d, top + 0.12), col.busShelter);
          for (const a of [-ra, ra]) B.quad(W(a, r0, top - 0.04), W(a, r1, top - 0.04), W(a, r1, top + 0.12), W(a, r0, top + 0.12), col.busShelter);
          lamp(W, 0, bk - 0.65, top - 0.002, 0.9);
          if (sc?.endCase && sh === firstShelter) { // the poster case that closes one end of the first shelter
            const a = half - 0.02, d0 = bk - 1.2, y0 = 0.42, y1 = 2.02, m = (bk + d0) / 2, w = 0.55;
            stations_box(B, W, a - 0.07, a + 0.07, d0, bk, y0 - 0.08, y1 + 0.08, C.pylon, true);
            for (const s2 of [-1, 1]) prints.poster([W(a + s2 * 0.074, m - w, y0), W(a + s2 * 0.074, m + w, y0), W(a + s2 * 0.074, m + w, y1), W(a + s2 * 0.074, m - w, y1)], [f.ux * s2, f.uz * s2], false);
            solid(f, a - 0.08, a + 0.08, d0, bk, 2.1, 'poster case'); stats.cases = (stats.cases ?? 0) + 1;
          }
        } else if (sh.kind === 'dome') {
          const bk = backD - 0.25, fr0 = Math.max(E + 0.45, bk - 1.15), yT = 2.4, secL = (2 * half - 1) / 2;
          for (const c of [-half + secL / 2, half - secL / 2]) lamp(W, c, (bk + fr0) / 2, yT + 0.04, 0.8);
        }
      }

      // ---- free-standing things along the back
      if (sc) {
        const dB = backD; // the back edge; the back fence or railing stands 0.08-0.1 in from it
        if (sc.pylon) {
          // a blank sign blade on a post at the entrance (east) end, the blade over the deck, 2.1 m clear
          const s = place(st.s0 + st.ramp + 0.6, 0.5, 1);
          if (s != null) {
            const f = frame(s), W = f.W, dp = dB - 0.3;
            B.beam(W(0, dp, 0), W(0, dp, 3.05), 0.1, 0.1, C.pylon);
            stations_box(B, W, -0.035, 0.035, dp - 0.62, dp - 0.05, 2.12, 2.98, C.blade, true);
            stations_box(B, W, -0.045, 0.045, dp - 0.64, dp + 0.05, 2.98, 3.02, C.pylon, true);
            for (const d of [dp - 0.6, dp - 0.12]) B.beam(W(0, d, 2.98), W(0, d, 3.04), 0.02, 0.02, C.pylon, false);
            solid(f, -0.08, 0.08, dp - 0.08, dp + 0.08, 3.0, 'sign post');
            stats.pylons++;
          }
        }
        if (sc.bins) {
          const n = sc.bins, len = 0.6 * n;
          const s = place(st.s0 + st.ramp + 2.2, len + 0.1, 1);
          if (s != null) {
            const f = frame(s), W = f.W, d0 = dB - 0.76, d1 = dB - 0.2;
            for (let k = 0; k < n; k++) {
              const a = -len / 2 + 0.3 + 0.6 * k;
              stations_box(B, W, a - 0.26, a + 0.26, d0, d1, 0, 0.9, k === 1 ? C.binRecycle : C.binTrash);
              stations_box(B, W, a - 0.28, a + 0.28, d0 - 0.02, d1 + 0.02, 0.9, 1.0, C.binLid);
              B.quad(W(a - 0.17, d0 - 0.025, 0.925), W(a + 0.17, d0 - 0.025, 0.925), W(a + 0.17, d0 - 0.025, 0.975), W(a - 0.17, d0 - 0.025, 0.975), C.binSlot);
              stats.bins++;
            }
            solid(f, -len / 2, len / 2, d0 - 0.02, d1 + 0.02, 1.0, 'bins');
          }
        }
        if (sc.panel) {
          // a blank map / information panel on two posts, its face to the track
          const want = firstShelter ? (firstShelter.kind === 'wavy' ? firstShelter.s0 + 3 : firstShelter.s0 - 1.3) : st.s;
          const s = place(want, 1.3, firstShelter && firstShelter.kind !== 'wavy' ? -1 : 1);
          if (s != null) {
            const f = frame(s), W = f.W, dp = dB - 0.24;
            for (const a of [-0.5, 0.5]) B.beam(W(a, dp, 0), W(a, dp, 2.0), 0.06, 0.06, C.panelBack);
            stations_box(B, W, -0.58, 0.58, dp - 0.05, dp + 0.05, 0.62, 1.92, C.panelBack, true);
            B.quad(W(-0.52, dp - 0.054, 0.68), W(0.52, dp - 0.054, 0.68), W(0.52, dp - 0.054, 1.86), W(-0.52, dp - 0.054, 1.86), C.panelFace);
            prints.map([W(-0.52, dp - 0.058, 0.68), W(0.52, dp - 0.058, 0.68), W(0.52, dp - 0.058, 1.86), W(-0.52, dp - 0.058, 1.86)], toTrack);
            solid(f, -0.6, 0.6, dp - 0.07, dp + 0.07, 2.0, 'information panel');
            stats.panels++;
          }
        }
        for (let k = 0; k < (sc.ads ?? 0); k++) {
          // a poster case on two legs, printed on both sides (sizes: a shelter poster's, 47 x 68 inches; the place is an ESTIMATE)
          const s = place(k ? st.s0 + st.ramp + 6 : st.s1 - st.ramp - 5, 1.45, k ? 1 : -1);
          if (s == null) continue;
          const f = frame(s), W = f.W, dp = dB - 0.26, screen = !!sc.digital && k === 0, w = 0.58, y0 = 0.52, y1 = 2.2;
          for (const a of [-0.55, 0.55]) B.beam(W(a, dp, 0), W(a, dp, y0 - 0.1), 0.09, 0.09, C.pylon);
          stations_box(B, W, -w - 0.08, w + 0.08, dp - 0.08, dp + 0.08, y0 - 0.1, y1 + 0.1, C.pylon, true);
          for (const m of [-1, 1]) prints.poster([W(-w, dp + m * 0.084, y0), W(w, dp + m * 0.084, y0), W(w, dp + m * 0.084, y1), W(-w, dp + m * 0.084, y1)], m < 0 ? toTrack : back, screen);
          solid(f, -w - 0.08, w + 0.08, dp - 0.09, dp + 0.09, 2.3, 'poster case'); stats.cases = (stats.cases ?? 0) + 1;
        }
        if (sc.callBox) {
          // a call box on a short post toward the west end (blank: no marks, no lamp)
          const s = place(st.s1 - st.ramp - 1.0, 0.4, -1);
          if (s != null) {
            const f = frame(s), W = f.W, dp = dB - 0.3;
            B.beam(W(0, dp, 0), W(0, dp, 1.12), 0.12, 0.12, C.callBox);
            stations_box(B, W, -0.14, 0.14, dp - 0.12, dp + 0.1, 1.1, 1.55, C.callBox, true);
            B.quad(W(-0.1, dp - 0.124, 1.18), W(0.1, dp - 0.124, 1.18), W(0.1, dp - 0.124, 1.46), W(-0.1, dp - 0.124, 1.46), C.callFace);
            solid(f, -0.15, 0.15, dp - 0.13, dp + 0.11, 1.55, 'call box');
          }
        }
      }

      if (B.triangles) {
        const g = B.geometry();
        parts.push({ geometry: g, kind: 'transit-station', far: STATIONS_LOD.near });
        stats.triangles += B.triangles;
      }
      if (LB.triangles) {
        lampParts.push({ geometry: LB.geometry(), kind: 'transit-station-lamp', far: STATIONS_LOD.lamps });
        stats.lampTriangles += LB.triangles;
      }
    }
  }
  stats.walls = walls.length;

  // the lit lenses: unlit colour, drawn over the day diffusers (polygon offset), night only
  const lampMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  litFace(lampMat);
  let lampMesh = null;
  /** Made last, so that the lit panels of the bus shelters can go into the same batch: more = [geometry]. */
  const lampBatch = (more = []) => {
    lampMesh = new ChunkedBatch([...lampParts, ...more.map((geometry) => ({ geometry, kind: 'transit-station-lamp', far: STATIONS_LOD.lamps }))], lampMat, 'transit-station-lamps');
    lampMesh.userData.noShadow = true;
    lampMesh.visible = false;
    return lampMesh;
  };
  /** clock.night (0 day .. 1 night): the lenses light with the platform lamps' dusk ripple. */
  const setNight = (night) => {
    const on = night > 0.14;
    if (lampMesh) lampMesh.visible = on;
    if (on) lampMat.color.setScalar(Math.min(1, 0.35 + night));
  };
  return { parts, lampBatch, walls, setNight, stats };
}

// ---------------------------------------------------------------------------------------------
// ---- track-wires wave 3
// Close-up detail of the track and the overhead (refs/survey/b5/06-transit.md,
// 11-second-pass-transit-and-street.md section 4, OPEN-ITEMS (c)4). The far shapes stay in transit-static and transit-wires; everything here
// that costs many triangles is drawn only near the camera, by TrackWiresNear (one BatchedMesh, one
// multi-draw call, no shadow pass): rail feet, tie plates and spikes, the sides of the ties, the
// switch parts, the pole bases, bands and cantilevers with their insulators, section insulators and
// the wires as thin tubes. Static additions (always drawn, about 2,500 triangles over the whole
// line): the rails' web, the switch blades, the restraining rail on the sharp curve at Packard's.
//
// Survey: open ballasted track, timber ties with tie plates and spikes, restraining rail on curves
// (READ); simple catenary, messenger and contact with droppers, side poles with a single bracket
// arm (READ, repo observation); span wires crossing the roadway diagonally at intersections and
// anchoring on far-side poles, "a web rather than a line" (transit.json). Not in the survey and
// built as plain generic forms, sizes ESTIMATE: tie plates, spikes, the rail profile, the switch
// parts and the switch machine box, the cantilever's drop tube and steady arm, insulators, section
// insulators (their positions too). Trolley signal heads: the survey says operators wait for a
// signal at St Paul St and Crowninshield Rd but not what it looks like, so none are drawn.
//
// The contact wire is DIMS.wireHeight (5.40 m) above the top of rail, the messenger
// DIMS.messengerHeight (6.20 m): pantographs reach up to 5.40 m above the rail.

const TRACK_WIRES = {
  headDepth: 0.045,    // rail head below the top of rail (the rail is stylised, 0.11 m above the tie)
  footHalf: 0.065,     // rail foot half width (about a 115 lb rail's)
  footThick: 0.012,
  footRise: 0.012,     // the foot's top slopes up toward the web
  web: 0.008,          // where the foot's slope meets the web (half width)
  plateLen: 0.36,      // tie plate, across the track
  plateWid: 0.18,      //   along the track
  plateThick: 0.016,
  spike: 0.024,        // cut spike head, square
  bladeLength: 3.5,    // switch blade: from its tip to where it is a full rail
  bladeTip: 0.012,     // width of the blade at its tip
  frogLength: 2.6, frogWidth: 0.34,
  guardLength: 4.0, guardGap: 0.045, // guard rail opposite each frog, flangeway between the heads
  machine: [1.1, 0.42, 0.36],        // switch machine box: along, across, high (a plain box)
  tieBars: [0.5, 1.7],               // switch rods, metres from the switch point
  contactTube: 0.014,  // the contact wire as a thin tube near the camera (real ~12 mm; fat enough to read)
  messengerTube: 0.016,
  restrainRadius: 150, // curves tighter than this get a restraining rail (READ: restraining rail on curves; threshold ESTIMATE)
  restrainGap: 0.05,   // flangeway between the running rail and the restraining rail
  sectionPad: 8,       // section insulators this far beyond the outermost switch of each extra track
  // metres from the camera within which each kind of close-up part is drawn
  near: { ties: 20, poles: 70, wires: 45, switches: 90 },
};

/** Box from x0..x1, y0..y1, z0..z1 in a local frame given by f(x, y, z) -> world point. */
function track_wires_box(B, f, x0, x1, y0, y1, z0, z1, ctop, cside = ctop, bottom = false) {
  const p = f;
  B.quad(p(x0, y1, z0), p(x1, y1, z0), p(x1, y1, z1), p(x0, y1, z1), ctop);
  B.quad(p(x0, y0, z0), p(x1, y0, z0), p(x1, y1, z0), p(x0, y1, z0), cside);
  B.quad(p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1), cside);
  B.quad(p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1), p(x0, y1, z0), cside);
  B.quad(p(x1, y0, z0), p(x1, y0, z1), p(x1, y1, z1), p(x1, y1, z0), cside);
  if (bottom) B.quad(p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1), cside);
}

/** A local frame on the ground: origin (ox, y, oz), x along (ax, az), z at right angles. */
function track_wires_frame(ox, oy, oz, ax, az) {
  return (x, y, z) => [ox + ax * x - az * z, oy + y, oz + az * x + ax * z];
}

/** A plain rail (head top and sides, web plate) between two ground points, y the bed level. */
function track_wires_rail(B, ax, az, bx, bz, y, webFrom, D, col, top = D.railTop + 0.004) {
  const len = Math.hypot(bx - ax, bz - az);
  if (len < 1e-6) return;
  const nx = -(bz - az) / len, nz = (bx - ax) / len, hw = D.railHead / 2;
  const yt = y + top, yh = yt - TRACK_WIRES.headDepth, yw = y + webFrom;
  B.uvq = [[0, -hw], [len, -hw], [len, hw], [0, hw]];
  B.quad([ax - nx * hw, yt, az - nz * hw], [bx - nx * hw, yt, bz - nz * hw], [bx + nx * hw, yt, bz + nz * hw], [ax + nx * hw, yt, az + nz * hw], col.railTop);
  for (const e of [-1, 1]) B.quad([ax + nx * hw * e, yh, az + nz * hw * e], [bx + nx * hw * e, yh, bz + nz * hw * e], [bx + nx * hw * e, yt, bz + nz * hw * e], [ax + nx * hw * e, yt, az + nz * hw * e], col.railSide);
  B.quad([ax, yw, az], [bx, yw, bz], [bx, yh, bz], [ax, yh, az], col.railWeb);
}

/**
 * Switches: every end of an extra track (the pocket track, the crossovers) that lies on a main
 * track or on another extra track. For each: the end point, the direction into the extra track,
 * the through track's centre and direction there, the side it diverges to, and the frogs (where
 * a diverging rail crosses a through rail).
 */
function track_wires_turnouts(L, D) {
  const out = [], q = {}, R = D.gauge / 2 + D.railHead / 2;
  L.extras.forEach((pts, ei) => {
    const last = pts.length - 2;
    for (const end of [0, 1]) {
      const i0 = end === 0 ? 0 : last, i1 = end === 0 ? 2 : last - 2;
      const ex = pts[i0], ez = pts[i0 + 1];
      let dx = pts[i1] - ex, dz = pts[i1 + 1] - ez;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 1e-6) continue;
      dx /= segLen; dz /= segLen;
      // the through track: a main track whose centre is within 0.45 m, else another extra track
      let thr = null;
      const pr = L.project(ex, ez);
      L.at(pr.s, q);
      const nx = q.ox / (q.h || 1), nz = q.oz / (q.h || 1);
      const lat = (ex - q.x) * nx + (ez - q.z) * nz;
      for (const side of [1, -1]) {
        if (Math.abs(lat - side * q.h) < 0.45) thr = { cx: q.x + nx * side * q.h, cz: q.z + nz * side * q.h, tx: q.tx, tz: q.tz, y: L.profileY(pr.s), extraY: 0, mainSide: side };
      }
      if (!thr) {
        L.extras.forEach((o, oi) => {
          if (oi === ei || thr) return;
          for (let k = 0; k + 3 < o.length; k += 2) {
            const sx = o[k + 2] - o[k], sz = o[k + 3] - o[k + 1], sl = Math.hypot(sx, sz);
            if (sl < 1e-6) continue;
            const u = Math.max(0, Math.min(sl, ((ex - o[k]) * sx + (ez - o[k + 1]) * sz) / sl));
            const cx = o[k] + sx / sl * u, cz = o[k + 1] + sz / sl * u;
            if (Math.hypot(ex - cx, ez - cz) < 0.45) { thr = { cx, cz, tx: sx / sl, tz: sz / sl, y: -RAIL_DROP, extraY: 0.004, mainSide: 0 }; return; }
          }
        });
      }
      if (!thr) continue;
      if (thr.tx * dx + thr.tz * dz < 0) { thr.tx = -thr.tx; thr.tz = -thr.tz; }
      // the side it diverges to (unit, at right angles to the through track)
      let mx = dx - (dx * thr.tx + dz * thr.tz) * thr.tx, mz = dz - (dx * thr.tx + dz * thr.tz) * thr.tz;
      const ml = Math.hypot(mx, mz) || 1;
      mx /= ml; mz /= ml;
      const sinA = Math.max(0.02, Math.abs(thr.tx * dz - thr.tz * dx));
      // frogs: where a diverging rail line crosses a through rail line, within the first segment
      const frogs = [];
      const dnx = -dz, dnz = dx, tnx = -thr.tz, tnz = thr.tx;
      for (const a of [-1, 1]) {
        for (const b of [-1, 1]) {
          const px = ex + dnx * R * a, pz = ez + dnz * R * a; // diverging rail line: p + d * u
          const rx = thr.cx + tnx * R * b, rz = thr.cz + tnz * R * b; // through rail line: r + t * v
          const den = dx * thr.tz - dz * thr.tx;
          if (Math.abs(den) < 1e-6) continue;
          const u = ((rx - px) * thr.tz - (rz - pz) * thr.tx) / den;
          if (u < 1.5 || u > Math.min(40, segLen * 0.6)) continue;
          frogs.push({ x: px + dx * u, z: pz + dz * u, u, divRail: a, thrRail: b });
        }
      }
      out.push({ extra: ei, end, x: ex, z: ez, dx, dz, mx, mz, sinA, thr, frogs, y: thr.y });
    }
  });
  return out;
}

/** Which rail (r = -1 / +1 along the extra's segment normal (nx, nz)) is a switch's inner rail. */
function track_wires_inner_r(tw, nx, nz) {
  return nx * tw.mx + nz * tw.mz > 0 ? -1 : 1;
}

/**
 * The switch blade: the inner diverging rail's first bladeLength, starting as a thin tip on the
 * gauge side of the stock rail and curving out to meet the extra track's rail.
 */
function track_wires_blade(B, tw, D, col) {
  const T = TRACK_WIRES, R = D.gauge / 2 + D.railHead / 2, n = 8;
  const { thr } = tw, y = 0.004;
  const tnx = -thr.tz, tnz = thr.tx;
  const sgn = tnx * tw.mx + tnz * tw.mz > 0 ? 1 : -1; // through-track normal toward the diverging side
  // where the blade ends: the extra track's inner rail, bladeLength along it, in the through
  // track's frame (along, and across from the stock rail's centre toward the diverging side)
  const dnx = -tw.dz, dnz = tw.dx, rin = dnx * tw.mx + dnz * tw.mz > 0 ? -1 : 1;
  const ex = tw.x + tw.dx * T.bladeLength + dnx * rin * R - thr.cx, ez = tw.z + tw.dz * T.bladeLength + dnz * rin * R - thr.cz;
  const len = ex * thr.tx + ez * thr.tz, end = (ex * tnx + ez * tnz) * sgn + R;
  const pt = (d, off) => { // d along the through track, off from the stock rail's centre
    const o = (off - R) * sgn;
    return [thr.cx + thr.tx * d + tnx * o, thr.cz + thr.tz * d + tnz * o];
  };
  const yt = y + D.railTop + 0.002, yb = y + D.tieTop + T.plateThick;
  const f0 = D.railHead / 2 + 0.002; // the tip lies on the stock rail's gauge face
  let prev = null;
  for (let k = 0; k <= n; k++) {
    const u = k / n, d = u * len;
    const w = T.bladeTip + (D.railHead - T.bladeTip) * Math.min(1, u * 1.4);
    const field = f0 + (end - D.railHead / 2 - f0) * u * u;
    const a = pt(d, field), b = pt(d, field + w);
    if (prev) {
      B.quad([prev[0][0], yt, prev[0][1]], [a[0], yt, a[1]], [b[0], yt, b[1]], [prev[1][0], yt, prev[1][1]], col.railTop);
      B.quad([prev[0][0], yb, prev[0][1]], [a[0], yb, a[1]], [a[0], yt, a[1]], [prev[0][0], yt, prev[0][1]], col.railSide);
      B.quad([prev[1][0], yb, prev[1][1]], [b[0], yb, b[1]], [b[0], yt, b[1]], [prev[1][0], yt, prev[1][1]], col.railSide);
    }
    prev = [a, b];
  }
}

/** Restraining rail inside the inner rail of each track where the line curves tightly (static). */
function track_wires_restraining(B, { L, D, col, strip, H, inCrossing, s0, s1 }) {
  const T = TRACK_WIRES, a = {}, b = {}, c = {}, w = 5;
  const R = D.gauge / 2 + D.railHead / 2, inset = R - D.railHead - T.restrainGap;
  const runs = [];
  let cur = null;
  for (let s = Math.max(s0, D.cutLength) + w; s < s1 - w; s += 1) {
    L.at(s - w, a); L.at(s + w, b); L.at(s, c);
    const cross = a.tx * b.tz - a.tz * b.tx;
    const radius = (2 * w) / Math.max(1e-6, Math.abs(Math.asin(Math.max(-1, Math.min(1, cross)))));
    // which way the centre of curvature lies, along the lateral axis (+ toward the outbound track)
    const inner = ((b.tx - a.tx) * c.ox + (b.tz - a.tz) * c.oz) > 0 ? 1 : -1;
    const ok = radius < T.restrainRadius && !inCrossing(s, 1);
    if (ok && cur && cur.inner === inner) cur.s1 = s;
    else if (ok) runs.push((cur = { s0: s, s1: s, inner }));
    else cur = null;
  }
  const yHead = D.railTop + 0.01 - T.headDepth;
  for (const run of runs) {
    if (run.s1 - run.s0 < 6) continue;
    const ss = [];
    for (let s = run.s0; s < run.s1; s += 2) ss.push(s);
    ss.push(run.s1);
    for (const side of [1, -1]) {
      const lat = (s) => side * H(s) + run.inner * inset;
      strip(B, ss, (s) => [[lat(s) - D.railHead / 2, D.railTop + 0.01], [lat(s) + D.railHead / 2, D.railTop + 0.01]], col.railTop);
      strip(B, ss, (s) => [[lat(s) - D.railHead / 2, yHead], [lat(s) - D.railHead / 2, D.railTop + 0.01]], col.railSide);
      strip(B, ss, (s) => [[lat(s) + D.railHead / 2, yHead], [lat(s) + D.railHead / 2, D.railTop + 0.01]], col.railSide);
      strip(B, ss, (s) => [[lat(s), D.tieTop], [lat(s), yHead]], col.railWeb);
    }
  }
}

/** A short prism (a disc) centred at C along the unit axis (ax, ay, az). */
function track_wires_disc(B, C, ax, ay, az, r, h, sides, col) {
  let ux = ay * 0 - az * 1, uy = az * 0 - ax * 0, uz = ax * 1 - ay * 0; // axis x up
  let ul = Math.hypot(ux, uy, uz);
  if (ul < 1e-4) { ux = 1; uy = 0; uz = 0; ul = 1; }
  ux /= ul; uy /= ul; uz /= ul;
  const vx = ay * uz - az * uy, vy = az * ux - ax * uz, vz = ax * uy - ay * ux;
  const ring = (t) => {
    const out = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r;
      out.push([C[0] + ax * t + ux * c + vx * s, C[1] + ay * t + uy * c + vy * s, C[2] + az * t + uz * c + vz * s]);
    }
    return out;
  };
  const r0 = ring(-h / 2), r1 = ring(h / 2);
  for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; B.quad(r0[i], r0[j], r1[j], r1[i], col); }
  for (let i = 1; i + 1 < sides; i++) { B.tri(r0[0], r0[i], r0[i + 1], col); B.tri(r1[0], r1[i], r1[i + 1], col); }
}

/** An insulator between A and Bp: `n` sheds (discs), and a rod through them when `rod`. */
function track_wires_insulator(B, A, Bp, n, r, col, rod = true) {
  const dx = Bp[0] - A[0], dy = Bp[1] - A[1], dz = Bp[2] - A[2], l = Math.hypot(dx, dy, dz);
  if (l < 1e-4) return;
  if (rod) B.beam(A, Bp, 0.028, 0.028, col, false);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    track_wires_disc(B, [A[0] + dx * t, A[1] + dy * t, A[2] + dz * t], dx / l, dy / l, dz / l, r, Math.min(0.03, l / n * 0.55), 6, col);
  }
}

/** The tie set: what one tie carries on one track, in the tie's own frame (x along the track). */
function track_wires_tie_geometry(D, col) {
  const T = TRACK_WIRES, B = new Builder(), f = (x, y, z) => [x, y, z];
  const hl = D.tieLength / 2, hw = D.tieWidth / 2, R = D.gauge / 2 + D.railHead / 2;
  const y0 = D.ballastTop - 0.01, y1 = D.tieTop, yP = y1 + T.plateThick, yF = yP + T.footThick;
  // the tie's sides (transit-static draws only its top)
  B.quad([-hw, y0, -hl], [hw, y0, -hl], [hw, y1, -hl], [-hw, y1, -hl], col.tie);
  B.quad([-hw, y0, hl], [hw, y0, hl], [hw, y1, hl], [-hw, y1, hl], col.tie);
  B.quad([-hw, y0, -hl], [-hw, y0, hl], [-hw, y1, hl], [-hw, y1, -hl], col.tie);
  B.quad([hw, y0, -hl], [hw, y0, hl], [hw, y1, hl], [hw, y1, -hl], col.tie);
  const half = D.tieSpacing / 2;
  for (const r of [-1, 1]) {
    const zc = r * R;
    track_wires_box(B, f, -T.plateWid / 2, T.plateWid / 2, y1, yP, zc - T.plateLen / 2, zc + T.plateLen / 2, col.tiePlate);
    for (const e of [-1, 1]) {
      // the rail's foot, one tie spacing long (it meets the next tie's)
      const zo = zc + e * T.footHalf, zi = zc + e * T.web;
      B.quad([-half, yF, zo], [half, yF, zo], [half, yF + T.footRise, zi], [-half, yF + T.footRise, zi], col.railWeb);
      B.quad([-half, yP, zo], [half, yP, zo], [half, yF, zo], [-half, yP + T.footThick, zo], col.railWeb);
      // a spike each side of the foot, staggered: head top and its faces along the track
      const zs = zc + e * (T.footHalf + T.spike / 2 + 0.006), xs = e * r * 0.05, h = T.spike / 2, yS = yP + 0.022;
      B.quad([xs - h, yS, zs - h], [xs + h, yS, zs - h], [xs + h, yS, zs + h], [xs - h, yS, zs + h], col.spike);
      B.quad([xs - h, yP, zs - h], [xs - h, yP, zs + h], [xs - h, yS, zs + h], [xs - h, yS, zs - h], col.spike);
      B.quad([xs + h, yP, zs - h], [xs + h, yP, zs + h], [xs + h, yS, zs + h], [xs + h, yS, zs - h], col.spike);
    }
  }
  return B.geometry();
}

/**
 * Everything TrackWiresNear draws: [{ geometry, x, y, z, r, tx?, tz? }] (tx, tz: the instance's
 * direction for shared geometry; without them the geometry is in world coordinates). Also adds
 * line segments to the wire mesh: the far form of the cantilevers, the span-wire web over road
 * crossings and the extra tracks' own wires.
 */
function track_wires_near_items({ L, D, col, P, H, q, railY, inCrossing, sTrack0, sTrack1, turnouts, polesBySide, spans, line }) {
  const T = TRACK_WIRES, items = [], R = D.gauge / 2 + D.railHead / 2;

  // ties: one shared tie set per tie per track
  const tieGeo = track_wires_tie_geometry(D, col);
  for (const side of [1, -1]) {
    for (let s = sTrack0 + 0.3; s < sTrack1; s += D.tieSpacing) {
      if (inCrossing(s, D.tieWidth / 2)) continue;
      const [x, y, z] = P(s, side * H(s));
      items.push({ geometry: tieGeo, x, y, z, r: T.near.ties, tx: q.tx, tz: q.tz });
    }
  }
  // the extra tracks' ties, except where they lie under a main track's or another extra's
  const nearOther = (x, z, ei) => {
    const pr = L.project(x, z), c = L.at(pr.s, {});
    const lat = (x - c.x) * (c.ox / (c.h || 1)) + (z - c.z) * (c.oz / (c.h || 1));
    if (Math.abs(lat - c.h) < 1.7 || Math.abs(lat + c.h) < 1.7) return true;
    return L.extras.some((o, oi) => {
      if (oi === ei) return false;
      for (let k = 0; k + 3 < o.length; k += 2) {
        const sx = o[k + 2] - o[k], sz = o[k + 3] - o[k + 1], sl = Math.hypot(sx, sz);
        if (sl < 1e-6) continue;
        const u = Math.max(0, Math.min(sl, ((x - o[k]) * sx + (z - o[k + 1]) * sz) / sl));
        if (Math.hypot(x - o[k] - sx / sl * u, z - o[k + 1] - sz / sl * u) < 1.7) return true;
      }
      return false;
    });
  };
  L.extras.forEach((pts, ei) => {
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const ax = pts[i], az = pts[i + 1], bx = pts[i + 2], bz = pts[i + 3];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 1e-6) continue;
      const tx = (bx - ax) / len, tz = (bz - az) / len;
      for (let d = 0.3; d < len; d += D.tieSpacing) {
        const x = ax + tx * d, z = az + tz * d;
        if (!nearOther(x, z, ei)) items.push({ geometry: tieGeo, x, y: 0.004 - RAIL_DROP, z, r: T.near.ties, tx, tz });
      }
    }
  });

  // switches: tie bars, the switch machine and its throw rod, the frogs, the guard rails
  for (const tw of turnouts) {
    const B = new Builder(), { thr } = tw, y = tw.y + thr.extraY;
    const tnx = -thr.tz, tnz = thr.tx;
    const sgn = tnx * tw.mx + tnz * tw.mz > 0 ? 1 : -1;
    const f = track_wires_frame(thr.cx, y, thr.cz, thr.tx, thr.tz); // z along the through track's normal
    for (const d of T.tieBars) track_wires_box(B, f, d - 0.035, d + 0.035, D.tieTop + 0.026, D.tieTop + 0.05, -R - 0.06, R + 0.06, col.tiePlate);
    // the machine on the field side away from the diverging track (a plain box with a lid)
    const [mL, mW, mH] = T.machine, zm = -sgn * (R + 0.55 + mW / 2);
    // clear of the pole piers: slide it along the track until no pole foot is within reach
    let d0 = T.tieBars[0];
    const poleNear = (d) => { const [mx, , mz] = f(d, 0, zm); return [...polesBySide[1], ...polesBySide[-1]].some((p) => Math.hypot(p.x - mx, p.z - mz) < 1.05); };
    for (let k = 0; k < 4 && poleNear(d0); k++) d0 += 0.8;
    track_wires_box(B, f, d0 - mL / 2, d0 + mL / 2, D.ballastTop - 0.02, D.ballastTop + mH, zm - mW / 2, zm + mW / 2, col.switchMachine);
    track_wires_box(B, f, d0 - mL / 2 + 0.05, d0 + mL / 2 - 0.05, D.ballastTop + mH, D.ballastTop + mH + 0.03, zm - mW / 2 + 0.04, zm + mW / 2 - 0.04, col.poleBand);
    const zr0 = zm + sgn * mW / 2, zr1 = -sgn * (R - 0.1);
    track_wires_box(B, f, d0 - 0.02, d0 + 0.02, D.tieTop + 0.03, D.tieTop + 0.06, Math.min(zr0, zr1), Math.max(zr0, zr1), col.tiePlate);
    for (const fr of tw.frogs) {
      // the frog casting under the crossing rails, along the bisector of the two directions
      let bx = thr.tx + tw.dx, bz = thr.tz + tw.dz;
      const bl = Math.hypot(bx, bz) || 1;
      bx /= bl; bz /= bl;
      const ff = track_wires_frame(fr.x, y, fr.z, bx, bz);
      track_wires_box(B, ff, -T.frogLength / 2, T.frogLength / 2, D.tieTop + T.plateThick, D.railTop - 0.006, -T.frogWidth / 2, T.frogWidth / 2, col.frog);
      // guard rails: on the through track's other rail and on the diverging track's other rail
      const v = (fr.x - thr.cx) * thr.tx + (fr.z - thr.cz) * thr.tz;
      const zg = -fr.thrRail * (R - D.railHead - T.guardGap); // inside the gauge of the opposite rail
      const g0 = [thr.cx + thr.tx * (v - T.guardLength / 2) + tnx * zg, thr.cz + thr.tz * (v - T.guardLength / 2) + tnz * zg];
      const g1 = [thr.cx + thr.tx * (v + T.guardLength / 2) + tnx * zg, thr.cz + thr.tz * (v + T.guardLength / 2) + tnz * zg];
      track_wires_rail(B, g0[0], g0[1], g1[0], g1[1], y, D.tieTop + T.plateThick, D, col, D.railTop);
      const dnx = -tw.dz, dnz = tw.dx, zd = -fr.divRail * (R - D.railHead - T.guardGap);
      const h0 = [tw.x + tw.dx * (fr.u - T.guardLength / 2) + dnx * zd, tw.z + tw.dz * (fr.u - T.guardLength / 2) + dnz * zd];
      const h1 = [tw.x + tw.dx * (fr.u + T.guardLength / 2) + dnx * zd, tw.z + tw.dz * (fr.u + T.guardLength / 2) + dnz * zd];
      track_wires_rail(B, h0[0], h0[1], h1[0], h1[1], 0, D.tieTop + T.plateThick, D, col, D.railTop + 0.004);
    }
    items.push({ geometry: B.geometry(), x: tw.x + tw.dx * 5, y, z: tw.z + tw.dz * 5, r: T.near.switches });
  }

  // poles: base plate and anchor nuts, clamp band and cap; the cantilever: insulators, the
  // messenger's support, a drop tube and a steady arm holding the contact wire at its stagger
  for (const side of [1, -1]) {
    for (const p of polesBySide[side]) {
      const B = new Builder(), s = p.s, h = H(s), st = p.stagger ?? 0, ry = railY(s);
      L.at(s, q);
      const tx = q.tx, tz = q.tz;
      const yb = p.base ? p.y : p.y + TRANSIT_GROUND.pierHeight;
      const fb = track_wires_frame(p.x, yb, p.z, tx, tz);
      track_wires_box(B, fb, -0.21, 0.21, 0, 0.025, -0.21, 0.21, col.basePlate);
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) track_wires_box(B, fb, i * 0.15 - 0.022, i * 0.15 + 0.022, 0.025, 0.07, j * 0.15 - 0.022, j * 0.15 + 0.022, col.spike);
      B.post(p.x, p.armY - 0.13, p.z, p.armY + 0.13, 0.155, 6, col.poleBand);
      B.post(p.x, p.topY, p.z, p.topY + 0.05, 0.16, 6, col.poleBand);
      const armY = p.armY, aBot = armY - 0.055;
      const Mh = ry + wireHeight(s, true), Ch = ry + wireHeight(s);
      const wl = side * (h + st), dl = side * (h + st + 0.75);
      // insulator in the arm near the pole
      track_wires_insulator(B, P(s, side * (h + p.off - 0.45), 0, armY), P(s, side * (h + p.off - 0.8), 0, armY), 3, 0.075, col.insulator, false);
      // the messenger hangs from the arm on a short insulator
      if (aBot - Mh > 0.04) track_wires_insulator(B, P(s, wl, 0, aBot), P(s, wl, 0, Mh + 0.012), 2, 0.05, col.insulator);
      // the drop tube from the arm, an insulator at its top, the steady arm out to the wire
      const dTop = P(s, dl, 0, aBot), dIns = P(s, dl, 0, aBot - 0.3), dBot = P(s, dl, 0, Ch + 0.3);
      track_wires_insulator(B, dTop, dIns, 3, 0.07, col.insulator);
      B.beam(dIns, dBot, 0.042, 0.042, col.pole);
      const wireAt = P(s, wl, 0, Ch + 0.02);
      B.beam(dBot, wireAt, 0.034, 0.034, col.pole);
      B.beam(P(s, wl, 0, Ch + 0.005), P(s, wl, 0, Ch + 0.045), 0.05, 0.03, col.sectionInsulator); // the clamp on the wire
      // the arm's brace as a tube (its line stays for the far view)
      B.beam([p.x, armY - 1.0, p.z], P(s, side * (h + 0.4), 0, aBot), 0.035, 0.035, col.pole);
      items.push({ geometry: B.geometry(), x: p.x, y: (yb + p.topY) / 2, z: p.z, r: T.near.poles });
      // far form: the drop and the steady arm as lines
      line(dTop, dBot); line(dBot, wireAt);
    }
  }

  // section insulators on both contact wires, beyond the outermost switch of each extra track
  // (positions ESTIMATE: the survey does not place them)
  const secS = [];
  for (const pts of L.extras) {
    let a = Infinity, b = -Infinity;
    for (let k = 0; k < pts.length; k += 2) { const s = L.project(pts[k], pts[k + 1]).s; a = Math.min(a, s); b = Math.max(b, s); }
    for (const s of [a - T.sectionPad, b + T.sectionPad]) if (!secS.some((o) => Math.abs(o - s) < 15)) secS.push(s);
  }

  // the wires as thin tubes near the camera, one geometry per span
  for (const sp of spans) {
    const B = new Builder();
    for (let k = 0; k + 1 < sp.C.length; k++) {
      B.beam(sp.C[k], sp.C[k + 1], T.contactTube, T.contactTube, col.wire, false);
      B.beam(sp.M[k], sp.M[k + 1], T.messengerTube, T.messengerTube, col.wire, false);
    }
    for (const s of secS) {
      if (s <= sp.a.s || s > sp.b.s) continue;
      const u = (s - sp.a.s) / (sp.b.s - sp.a.s), stg = sp.a.stagger + (sp.b.stagger - sp.a.stagger) * u;
      const lat = sp.side * (H(s) + stg), Ch = railY(s) + wireHeight(s);
      const A = P(s - 0.45, lat, 0, Ch), Bq = P(s + 0.45, lat, 0, Ch);
      for (const e of [-1, 1]) B.beam(P(s - 0.45, lat + e * 0.06, 0, Ch - 0.01), P(s + 0.45, lat + e * 0.06, 0, Ch - 0.01), 0.022, 0.026, col.sectionInsulator);
      B.beam(P(s - 0.15, lat, 0, Ch + 0.035), P(s + 0.15, lat, 0, Ch + 0.035), 0.07, 0.05, col.insulator);
      B.beam(A, Bq, 0.03, 0.02, col.sectionInsulator);
    }
    if (B.triangles === 0) continue;
    const a = sp.C[0], b = sp.C[sp.C.length - 1];
    items.push({ geometry: B.geometry(), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2, r: T.near.wires + Math.hypot(b[0] - a[0], b[2] - a[2]) / 2 });
  }

  // lines: the span-wire web over each road crossing, diagonally from the last pole before the
  // road on one side to the first pole after it on the other, with a hanger down to each contact
  // wire it passes over (transit.json: "a web rather than a line")
  for (const g of L.gaps) {
    if (!g.kinds.includes('road')) continue;
    const before = {}, after = {};
    for (const side of [1, -1]) {
      before[side] = polesBySide[side].filter((p) => p.s < g.s0 && g.s0 - p.s < 25).pop();
      after[side] = polesBySide[side].find((p) => p.s > g.s1 && p.s - g.s1 < 25);
    }
    for (const side of [1, -1]) {
      const A = before[side], Bp = after[-side];
      if (!A || !Bp || L.at(A.s, {}).tx * L.at(Bp.s, {}).tx + L.at(A.s, {}).tz * L.at(Bp.s, {}).tz < 0.98) continue; // (in a bend the wires over the tracks are web enough)
      const a = [A.x, A.armY + 0.1, A.z], b = [Bp.x, Bp.armY + 0.1, Bp.z];
      const n = 4, pts = [];
      for (let k = 0; k <= n; k++) { const u = k / n; pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - 0.35 * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u]); }
      for (let k = 0; k < n; k++) line(pts[k], pts[k + 1]);
      // where it passes over a contact wire: a hanger down to that very point
      for (const sp of spans) for (let i = 0; i + 1 < sp.C.length; i++) {
        const [cx, cy, cz] = sp.C[i], [dx, dy, dz] = sp.C[i + 1], ex = b[0] - a[0], ez = b[2] - a[2], fx = dx - cx, fz = dz - cz, d = ex * fz - ez * fx;
        if (Math.abs(d) < 1e-6) continue;
        const u = ((cx - a[0]) * fz - (cz - a[2]) * fx) / d, v = ((cx - a[0]) * ez - (cz - a[2]) * ex) / d;
        if (u < 0.05 || u > 0.95 || v < 0 || v > 1) continue;
        line([cx + fx * v, a[1] + (b[1] - a[1]) * u - 0.35 * 4 * u * (1 - u), cz + fz * v], [cx + fx * v, cy + (dy - cy) * v, cz + fz * v]);
      }
    }
  }

  // lines: the extra tracks' own contact and messenger wires (with droppers), held up by cross
  // spans between the two poles of a pair where the extra track runs between the main tracks
  L.extras.forEach((pts) => {
    let prevC = null, prevM = null;
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const ax = pts[i], az = pts[i + 1], bx = pts[i + 2], bz = pts[i + 3];
      const len = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.ceil(len / 6));
      for (let k = (i === 0 ? 0 : 1); k <= n; k++) {
        const u = k / n, x = ax + (bx - ax) * u, z = az + (bz - az) * u;
        const C = [x, 0.004 - RAIL_DROP + D.railTop + D.wireHeight, z], M = [x, 0.004 - RAIL_DROP + D.railTop + D.messengerHeight, z];
        if (prevC) { line(prevC, C); line(prevM, M); line(C, M); }
        prevC = C; prevM = M;
      }
    }
    for (const p of polesBySide[1]) {
      const o = polesBySide[-1].find((r) => Math.abs(r.s - p.s) < 0.5);
      if (!o) continue;
      // where the extra track crosses this pole pair's line, if it does, away from both mains
      for (let i = 0; i + 3 < pts.length; i += 2) {
        const sa = L.project(pts[i], pts[i + 1]).s, sb = L.project(pts[i + 2], pts[i + 3]).s;
        if ((p.s - sa) * (p.s - sb) > 0 || Math.abs(sb - sa) < 1e-3) continue;
        const u = (p.s - sa) / (sb - sa);
        const x = pts[i] + (pts[i + 2] - pts[i]) * u, z = pts[i + 1] + (pts[i + 3] - pts[i + 1]) * u;
        const c = L.at(p.s, {}), lat = (x - c.x) * (c.ox / (c.h || 1)) + (z - c.z) * (c.oz / (c.h || 1));
        if (Math.abs(lat - c.h) < 1.2 || Math.abs(lat + c.h) < 1.2) continue;
        const yS = Math.min(p.armY, o.armY) + 0.15;
        line([p.x, yS, p.z], [o.x, yS, o.z]);
        line([x, yS, z], [x, 0.004 - RAIL_DROP + D.railTop + D.messengerHeight, z]);
      }
    }
  });
  return items;
}

/**
 * The close-up hardware: one BatchedMesh, one multi-draw call. Each part is shown only while the
 * camera is within its radius (checked when the camera has moved, no allocation); three.js then
 * frustum-culls what is shown, part by part. Never casts shadows (it would add a shadow-pass
 * draw call), never used for collision.
 */
class TrackWiresNear extends THREE.BatchedMesh {
  constructor(items, material) {
    const geos = [...new Set(items.map((it) => it.geometry))];
    let verts = 0;
    for (const g of geos) verts += g.attributes.position.count;
    super(Math.max(1, items.length), Math.max(3, verts), 0, material);
    this.name = 'transit-near';
    this.sortObjects = false;
    this.perObjectFrustumCulled = true;
    this.frustumCulled = false; // onBeforeRender must run every frame: it picks the near parts
    this.matrixAutoUpdate = false;
    this.castShadow = false;
    this.receiveShadow = true;
    this.userData.shadowSeen = true; // daynight.js: keep these choices
    const ids = new Map(geos.map((g) => [g, this.addGeometry(g)]));
    const m = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3();
    this._c = new Float32Array(items.length * 4);
    this._on = new Uint8Array(items.length);
    this._cam = new Float64Array([Infinity, Infinity, Infinity]);
    items.forEach((it, i) => {
      const id = this.addInstance(ids.get(it.geometry));
      if (it.tx !== undefined) m.makeBasis(X.set(it.tx, 0, it.tz), Y, Z.set(-it.tz, 0, it.tx)).setPosition(it.x, it.y, it.z);
      else m.identity();
      this.setMatrixAt(id, m);
      this.setVisibleAt(id, false);
      this._c[i * 4] = it.x; this._c[i * 4 + 1] = it.y; this._c[i * 4 + 2] = it.z; this._c[i * 4 + 3] = it.r * it.r;
    });
    let tris = 0;
    for (const g of geos) { tris += g.attributes.position.count / 3; g.dispose(); }
    this.stats = { parts: items.length, geometries: geos.length, triangles: tris };
  }

  onBeforeRender(renderer, scene, camera, geometry, material, group) {
    const e = camera.matrixWorld.elements, x = e[12], y = e[13], z = e[14], cam = this._cam;
    const mx = x - cam[0], my = y - cam[1], mz = z - cam[2];
    if (mx * mx + my * my + mz * mz > 0.04) {
      cam[0] = x; cam[1] = y; cam[2] = z;
      const c = this._c, on = this._on;
      for (let i = 0, n = on.length; i < n; i++) {
        const dx = c[i * 4] - x, dy = c[i * 4 + 1] - y, dz = c[i * 4 + 2] - z;
        const v = dx * dx + dy * dy + dz * dz < c[i * 4 + 3] ? 1 : 0;
        if (v !== on[i]) { on[i] = v; this.setVisibleAt(i, v === 1); }
      }
    }
    super.onBeforeRender(renderer, scene, camera, geometry, material, group);
  }
}
// ---- end track-wires wave 3

// ---------------------------------------------------------------------------------------------

const layoutCache = new WeakMap();
/** The layout for a parsed ground.json, computed once. */
export function transitLayout(groundData) {
  let l = layoutCache.get(groundData);
  if (!l) layoutCache.set(groundData, (l = buildTransitLayout(groundData)));
  return l;
}

/** For loadGround({ omitRails }): the ground.json rail indices drawn here instead of by ground.js. */
export function transitRailIds(groundData) {
  return transitLayout(groundData).rails.ids;
}

/**
 * The transit clock: `?t=<seconds>` freezes it (screenshots); otherwise Unix time in seconds,
 * so every browser with a correct clock shows each train in the same place.
 */
export function transitClock(params = new URLSearchParams(globalThis.location?.search ?? '')) {
  const t = params.get('t');
  if (t !== null && t !== '' && Number.isFinite(Number(t))) {
    const frozen = Number(t);
    return () => frozen;
  }
  return () => Date.now() / 1000;
}

export const buildTransit = (groundData) => atOnce(transitSteps(groundData));
/** The same, for inSteps(): the game's start does not stand still meanwhile. */
export function* transitSteps(groundData) {
  const L = transitLayout(groundData);
  const D = DIMS, C = TRANSIT_COLORS;
  const col = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, rgb(v)]));
  const is = (kind, ...names) => { for (const n of names) madeOf(col[n], TRACK[kind]); };
  is('ballast', 'ballast', 'ballastShoulder', 'cutBallast'); is('timber', 'tie'); is('railTop', 'railTop'); is('rust', 'railSide', 'railWeb', 'tiePlate', 'spike', 'guardRail', 'frog');
  is('asphalt', 'platform', 'crossingRoad', 'crossingWalk'); is('paint', 'platformBand'); is('domes', 'platformDomes', 'crossingStrip'); is('pavers', 'platformPavers');
  is('flags', 'platformConcrete', 'walk'); is('concrete', 'concrete', 'concreteShade', 'platformLip', 'platformFace', 'pier', 'cutFloor'); is('rubber', 'crossingPanel');
  is('grass', 'verge'); is('bark', 'bark', 'mulch'); is('leaves', 'bush', 'bushDark');
  const group = new THREE.Group();
  group.name = 'transit';

  // static opaque, one builder per distance class (see src/culling.js for the distances):
  const S = new Builder();           // platforms, cut, tunnel: always
  const Sb = new Builder();          // track bed, rails, crossings, verges: always, but they throw no shadow
  const St = new Builder();          // ties: to tieFar, no shadow
  const Ssh = new Builder();         // shelters, benches, cabinets: to SHELTER_FAR
  const Sd = new Builder();          // fences, railings, back fence bars, ribs, frames: to DETAIL_FAR
  const Sp = new Builder();          // overhead poles and arms: to POLE_FAR
  const Sc = new Builder();          // the relief of the cut's walls: to cutFar, no shadow
  const cutLit = new Builder();      // lamps in the tunnel and the signal before it, at night
  const G = new Builder(true);       // glass + chain link (vertex alpha)

  // point at chainage s, `lat` metres across (+ toward the outbound / north track), `dy` above
  // the track bed's level there
  const q = {};
  const P = (s, lat, dy = 0, yBase = null) => {
    L.at(s, q);
    const nx = q.ox / (q.h || 1), nz = q.oz / (q.h || 1);
    return [q.x + nx * lat, (yBase ?? q.y) + dy, q.z + nz * lat];
  };
  const H = (s) => L.at(s, q).h;
  const Y = (s) => L.profileY(s);

  // chainages to build strips on: every sample in the cut, elsewhere only where the line bends,
  // the track spacing changes, or every 30 m
  const samplesBetween = (s0, s1, fine = false) => {
    const out = [s0];
    const step = L.step;
    let last = L.at(s0, {});
    for (let s = Math.ceil(s0 / step) * step; s < s1; s += step) {
      if (s <= s0 + 1e-6) continue;
      const cur = L.at(s, {});
      const turn = Math.abs(cur.tx * last.tz - cur.tz * last.tx);
      if (fine || s < D.cutLength + 2 || turn > (s > L.length + 60 ? 0.04 : 0.004) || Math.abs(cur.h - last.h) > 0.03 || Math.abs(cur.y - last.y) > 0.03 || s - out[out.length - 1] >= 30) {
        out.push(s); last = cur;
      }
    }
    out.push(s1);
    return out;
  };
  /**
   * A strip between two cross-section points, along the chainages ss. f(s) -> [[lat, dy], [lat, dy]],
   * dy above the track bed there, or above `yBase` when given. A third number is what the shader counts across (else lat).
   */
  const strip = (B, ss, f, ca, cb = ca, yBase = null) => {
    for (let i = 0; i + 1 < ss.length; i++) {
      const [a0, a1] = f(ss[i]), [b0, b1] = f(ss[i + 1]);
      B.uvq = [[ss[i], a0[2] ?? a0[0]], [ss[i + 1], b0[2] ?? b0[0]], [ss[i + 1], b1[2] ?? b1[0]], [ss[i], a1[2] ?? a1[0]]]; // metres along and across
      B.quad(P(ss[i], a0[0], a0[1], yBase), P(ss[i + 1], b0[0], b0[1], yBase), P(ss[i + 1], b1[0], b1[1], yBase), P(ss[i], a1[0], a1[1], yBase), ca, ca, cb, cb);
    }
  };

  yield; // a frame may pass here (src/baked.js inSteps)
  // ---- track bed: ballast, ties, rails ---------------------------------------------------------
  const sTrack0 = -40, sTrack1 = L.outside, onMap = (s) => s <= L.length; // (past the map's edge the line goes on until it is too small to see)
  const bedS = samplesBetween(sTrack0, sTrack1);
  // where the ballast's shoulder ends: at the foot of the kerb or the platform the trough lies between
  const toe = (s) => H(s) + (s < D.cutLength ? D.cutWall : L.bedEdge(s) + 0.01);
  const vergeAt = (s, side) => L.edges.find((e) => e.side === side && s >= e.s0 - 1e-6 && s <= e.s1 + 1e-6)?.verge ?? null;
  // grade crossings (layout gaps) are paved instead of ballasted: the bed is built between them
  const xGaps = L.gaps.filter((g) => g.s0 > sTrack0 && g.s1 < sTrack1).map((g) => ({ ...g, strips: !g.kinds.includes('road') && L.stops.some((st) => st.id === 'blandford' && g.s0 > st.s1 && g.s0 < st.s1 + 35) }));
  const inCrossing = (s, pad = 0) => xGaps.some((g) => s > g.s0 - pad && s < g.s1 + pad);
  const HEAD = CROSSING_END.head, lift = L.bedLift;
  for (let i = 0, a = sTrack0; i <= xGaps.length; i++) {
    const b = i < xGaps.length ? xGaps[i].s0 - HEAD : sTrack1;
    if (b - a > 1e-3) {
      // a sample either side of every place where the trough changes its width, and where the bank of ballast before a crossing begins
      const ends = L.stops.flatMap((st) => [st.s0, ...st.up, st.s1]).concat(D.cutLength, L.fenceEnd, L.length, L.edges.flatMap((e) => [e.s0, e.s1])).filter((s) => s > a + 0.1 && s < b - 0.1).flatMap((s) => [s - 0.005, s + 0.005]);
      for (const s of [a + CROSSING_END.fall, b - CROSSING_END.fall]) if (s > a + 0.01 && s < b - 0.01) ends.push(s);
      const ss = [...samplesBetween(a, b), ...ends].sort((p, q) => p - q), bh = D.ballastHalf;
      for (const m of [-1, 1]) {
        // the shoulder: down to the kerb the trough lies between, or up over it where the ground beside the tracks is grass or ballast
        const loose = (s) => { const v = vergeAt(s, m); return v && v !== 'walk'; };
        for (const [part, stone] of [[ss.filter((s) => s <= D.cutLength + 1e-6), col.cutBallast], [ss.filter((s) => s >= D.cutLength - 1e-6), col.ballast]]) {
        if (part.length < 2) continue;
        strip(Sb, part, (s) => [[m * (H(s) + bh), D.ballastTop + lift(s), bh], s > D.cutLength && loose(s) ? [m * (H(s) + VERGE.from), RAIL_DROP + VERGE.lift, VERGE.from] : onMap(s) ? [m * toe(s), 0.03 + lift(s), toe(s) - H(s)] : [m * (H(s) + VERGE.from), 0.035 - Y(s), VERGE.from]], stone);
        strip(Sb, part, (s) => [[0, D.ballastTop + lift(s), -H(s)], [m * (H(s) + bh), D.ballastTop + lift(s), bh]], stone);
        }
      }
    }
    if (i < xGaps.length) a = xGaps[i].s1 + HEAD;
  }
  // the two metres between a crossing and the foot of a platform's ramp lie at the street's level (src/surface.js), so there
  // is no kerb that would close the trough's sides
  const feet = L.gaps.flatMap((g) => L.stops.flatMap((st) => [[st.s1, g.s0], [g.s1, st.s0]])).filter(([a, b]) => b - a > 0.02 && b - a < 3.2);
  for (const [a, b] of feet) for (const m of [-1, 1]) strip(Sb, samplesBetween(a, b), (s) => [[m * (H(s) + L.bedEdge((a + b) / 2)), 0], [m * (H(s) + L.bedEdge((a + b) / 2)), RAIL_DROP + ROAD_Y]], col.concrete);
  transit_ground_crossings(Sb, xGaps, { strip, at: P, H, D, col, samples: samplesBetween, toe });

  let tieN = 0;
  const tieTones = [0.72, 0.84, 0.92, 1, 1.06, 1.16].map((k) => shadeOf(col.tie, k));
  const tie = (cx, cy, cz, tx, tz, len, lift = 0) => {
    const nx = -tz, nz = tx, hl = len / 2, hw = D.tieWidth / 2, y = cy + D.tieTop + lift, n = tieN++, s = n * 0.75;
    const old = ((Math.sin(n * 127.1) * 43758.5453) % 1 + 1) % 1;
    St.uvq = [[-hl, s - hw], [hl, s - hw], [hl, s + hw], [-hl, s + hw]];
    St.quad(
      [cx - nx * hl - tx * hw, y, cz - nz * hl - tz * hw], [cx + nx * hl - tx * hw, y, cz + nz * hl - tz * hw],
      [cx + nx * hl + tx * hw, y, cz + nz * hl + tz * hw], [cx - nx * hl + tx * hw, y, cz - nz * hl + tz * hw], tieTones[Math.floor(old * tieTones.length)]);
  };
  for (const side of [1, -1]) {
    for (let s = sTrack0 + 0.3; s < Math.min(sTrack1, L.length + TRANSIT_LOD.tieFar); s += D.tieSpacing) {
      if (inCrossing(s, HEAD)) continue; // paved over
      const [x, y, z] = P(s, side * H(s));
      tie(x, y, z, q.tx, q.tz, D.tieLength);
    }
    for (const r of [-1, 1]) {
      const lat = (s) => side * H(s) + r * (D.gauge / 2 + D.railHead / 2);
      // a head and a web (track-wires wave 3): the head's top and sides, then one thin plate for
      // the web down into the bed, so it also lines the flangeway slots at the crossings. The foot,
      // tie plates and spikes are close-up detail (TrackWiresNear).
      const yHead = D.railTop - TRACK_WIRES.headDepth;
      strip(Sb, bedS, (s) => [[lat(s) - D.railHead / 2, D.railTop, -D.railHead / 2], [lat(s) + D.railHead / 2, D.railTop, D.railHead / 2]], col.railTop);
      strip(Sb, bedS, (s) => [[lat(s) - D.railHead / 2, yHead], [lat(s) - D.railHead / 2, D.railTop]], col.railSide);
      strip(Sb, bedS, (s) => [[lat(s) + D.railHead / 2, yHead], [lat(s) + D.railHead / 2, D.railTop]], col.railSide);
      strip(Sb, bedS, (s) => [[lat(s), TRANSIT_GROUND.slotFloor], [lat(s), yHead]], col.railWeb);
    }
  }
  track_wires_restraining(Sb, { L, D, col, strip, H, inCrossing, s0: sTrack0, s1: L.length });
  // extra track (the centre pocket track, the crossover): ties and rails along its own line, a
  // hair above the main ties where they overlap
  // (track-wires wave 3: the rails have the main rails' head and web; at a switch the inner rail
  // starts as a tapered blade, see track_wires_blade)
  const turnouts = track_wires_turnouts(L, D);
  L.extras.forEach((pts, ei) => {
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const ax = pts[i], az = pts[i + 1], bx = pts[i + 2], bz = pts[i + 3];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 1e-6) continue;
      const tx = (bx - ax) / len, tz = (bz - az) / len, nx = -tz, nz = tx;
      for (let d = 0.3; d < len; d += D.tieSpacing) tie(ax + tx * d, -RAIL_DROP, az + tz * d, tx, tz, D.tieLength, 0.004);
      for (const r of [-1, 1]) {
        const o = r * (D.gauge / 2 + D.railHead / 2);
        let u0 = 0, u1 = len;
        for (const tw of turnouts) {
          if (tw.extra !== ei || track_wires_inner_r(tw, nx, nz) !== r) continue;
          if (tw.end === 0 && i === 0) u0 = Math.max(u0, TRACK_WIRES.bladeLength);
          if (tw.end === 1 && i + 3 === pts.length - 1) u1 = Math.min(u1, len - TRACK_WIRES.bladeLength);
        }
        if (u1 - u0 > 1e-3) track_wires_rail(Sb, ax + tx * u0 + nx * o, az + tz * u0 + nz * o, ax + tx * u1 + nx * o, az + tz * u1 + nz * o, -RAIL_DROP, D.tieTop, D, col);
      }
    }
  });
  for (const tw of turnouts) track_wires_blade(Sb, tw, D, col);

  // ---- portal: open cut, parapets, tunnel mouth (src/trolley-cut.js) ------------------------------
  const cutS = samplesBetween(0, D.cutLength, true), wallLat = (s) => H(s) + D.cutWall, K = { L, D, P, H, strip, rgb, madeOf };
  drawCut({ S, Sc, lit: cutLit }, K);
  if (L.extras.length) drawPad({ S, Sb, Sc }, K, L.extras[0]);

  // ---- jersey barriers: a concrete New Jersey profile between two points on the ground ---------
  // profile across the barrier: [half width, height], from the foot up
  const JERSEY = [[D.jerseyBase / 2, 0], [D.jerseyBase / 2 - 0.01, 0.08], [0.16, 0.33], [0.075, D.jerseyHeight]];
  const jersey = (B, A, Bp, y0, capA = true, capB = true) => {
    const dx = Bp[0] - A[0], dz = Bp[2] - A[2], l = Math.hypot(dx, dz);
    if (l < 1e-6) return;
    const nx = -dz / l, nz = dx / l;
    const pt = (P0, k, sgn) => [P0[0] + nx * JERSEY[k][0] * sgn, y0 + JERSEY[k][1], P0[2] + nz * JERSEY[k][0] * sgn];
    for (const sgn of [-1, 1]) {
      for (let k = 0; k + 1 < JERSEY.length; k++) {
        const shade = k === 0 ? col.concreteShade : col.concrete;
        B.quad(pt(A, k, sgn), pt(Bp, k, sgn), pt(Bp, k + 1, sgn), pt(A, k + 1, sgn), shade, shade, col.concrete, col.concrete);
      }
    }
    const top = JERSEY.length - 1;
    B.quad(pt(A, top, -1), pt(Bp, top, -1), pt(Bp, top, 1), pt(A, top, 1), col.concrete);
    for (const [P0, cap] of [[A, capA], [Bp, capB]]) {
      if (!cap) continue;
      for (let k = 0; k + 1 < JERSEY.length; k++) B.quad(pt(P0, k, -1), pt(P0, k, 1), pt(P0, k + 1, 1), pt(P0, k + 1, -1), col.concrete);
    }
  };
  /** A jersey barrier along the line, `lat` across (signed), on the street. */
  const jerseyAlong = (B, s0, s1, lat) => {
    const ss = [];
    for (const s of samplesBetween(s0, s1)) ss.push(s);
    // break long straight pieces into 6 m sections, like the real precast units
    const out = [ss[0]];
    for (let i = 1; i < ss.length; i++) { const n = Math.ceil((ss[i] - ss[i - 1]) / 6); for (let k = 1; k <= n; k++) out.push(ss[i - 1] + ((ss[i] - ss[i - 1]) * k) / n); }
    for (let i = 0; i + 1 < out.length; i++) jersey(B, P(out[i], lat(out[i]), 0, 0), P(out[i + 1], lat(out[i + 1]), 0, 0), 0, i === 0, i === out.length - 2);
  };

  /**
   * A fence along the line, `lat(s)` across: square posts and two rails; its pickets or chain link are one strip on the
   * see-through mesh, drawn by the shader (src/transit-surface.js). foot(s): its foot above the bed (default: the kerb).
   */
  const fenceRun = (f0, f1, lat, style, foot = () => RAIL_DROP, posts = true) => {
    const F = FENCES[style], c = col[FENCE_COLOR[style]], ss = samplesBetween(f0, f1), n = Math.max(1, Math.round((f1 - f0) / F.post)), ph = style === 'chain' ? 0.028 : 0.025;
    if (posts) for (let k = 0; k <= n; k++) { const s = f0 + ((f1 - f0) * k) / n, y = foot(s); Sd.beam(P(s, lat(s), y - 0.05), P(s, lat(s), y + F.height + 0.05), ph * 2, ph * 2, c, false); }
    for (const [y, up] of [[F.rails[0], 0.03], [F.rails[1], 0.036]]) {
      if (y > 0.5) strip(Sd, ss, (s) => [[lat(s) - 0.016, foot(s) + y + up], [lat(s) + 0.016, foot(s) + y + up]], c);
      for (const e of y > 0.5 ? [-0.016, 0.016] : [0]) strip(Sd, ss, (s) => [[lat(s) + e, foot(s) + y], [lat(s) + e, foot(s) + y + up]], c);
    }
    const web = madeOf([...c, 1], TRACK.fence + FENCE_KINDS.indexOf(style)), top = style === 'chain' ? F.rails[1] : F.height;
    strip(G, ss, (s) => [[lat(s), foot(s) + F.rails[0] - 0.06, 0], [lat(s), foot(s) + top, top]], web);
  };

  /** The same fence across the line at chainage s, from l0 to l1 (signed), its foot y above the bed. */
  const fenceAcross = (s, l0, l1, y, style = WALK.fence) => {
    const F = FENCES[style], c = col[FENCE_COLOR[style]], w = Math.abs(l1 - l0), n = Math.max(1, Math.round(w / F.post)), pt = (k, h) => P(s, l0 + (l1 - l0) * k, y + h);
    for (let k = 0; k <= n; k++) Sd.beam(pt(k / n, -0.05), pt(k / n, F.height + 0.05), 0.05, 0.05, c, false);
    for (const h of F.rails) Sd.beam(pt(0, h + 0.016), pt(1, h + 0.016), 0.032, 0.032, c, false);
    G.uvq = [[0, 0], [w, 0], [w, F.height], [0, F.height]]; G.quad(pt(0, F.rails[0] - 0.06), pt(1, F.rails[0] - 0.06), pt(1, F.height), pt(0, F.height), madeOf([...c, 1], TRACK.fence + FENCE_KINDS.indexOf(style)));
  };

  // ---- reservation fence and barriers (collision: transit-data.js walls) ------------------------
  for (const run of L.barriers) {
    const { s0: f0, s1: f1, side } = run;
    const lat = (s) => side * (H(s) + D.fenceOffset);
    if (run.kind === 'jersey') { jerseyAlong(Ssh, f0, f1, lat); continue; }
    fenceRun(f0, f1, lat, run.style);
    if (!run.guard) continue;
    // a weathered guard rail in front of it: a folded beam on posts, both faces
    const g0 = f0 + 0.6, g1 = f1 - 0.6, gl = (s, d) => side * (H(s) + GUARD.offset + d), y1 = GUARD.top, y0 = y1 - GUARD.beam, gs = samplesBetween(g0, g1), m = Math.max(1, Math.round((g1 - g0) / GUARD.post));
    if (g1 - g0 < 2) continue;
    const prof = [[0.0, y0], [0.045, y0 + 0.06], [0.045, y0 + 0.11], [0.0, y0 + 0.155], [0.045, y0 + 0.2], [0.045, y0 + 0.25], [0.0, y1]];
    for (let k = 0; k + 1 < prof.length; k++) strip(Sd, gs, (s) => [[gl(s, prof[k][0]), prof[k][1]], [gl(s, prof[k + 1][0]), prof[k + 1][1]]], col.guardRail, col.guardRail, 0);
    for (let k = 0; k <= m; k++) { const s = g0 + ((g1 - g0) * k) / m; Sd.beam(P(s, gl(s, -0.06), -0.02, 0), P(s, gl(s, -0.06), y1 - 0.03, 0), 0.1, 0.1, col.guardRail, false); }
  }
  for (const m of L.middle) fenceRun(m.s0, m.s1, () => 0, m.style, () => D.ballastTop - 0.03);

  /** A row of low bushes along the line from s = a to b; at(s, d): d metres to the back of its middle; half its width. */
  const bushes = (a, b, at, foot, half) => {
    const n = Math.max(2, Math.round((b - a) / 0.42)), rnd = (k, j) => ((Math.sin(k * 127.1 + j * 311.7 + a * 7.3) * 43758.5453) % 1 + 1) % 1;
    const ring = (k) => {
      const s = a + ((b - a) * k) / n, end = k === 0 || k === n ? 0.45 : 1, clump = 0.75 + 0.25 * Math.sin(k * 1.9 + a) * Math.sin(k * 0.7), h = (0.42 + 0.36 * rnd(k, 1)) * clump * end + 0.12;
      return [[-half, 0.03, 0.8], [-half * (0.85 + 0.35 * rnd(k, 2)), h * 0.55, 1], [-half * 0.35, h * (0.86 + 0.14 * rnd(k, 3)), 0.6], [half * 0.4, h * (0.86 + 0.14 * rnd(k, 4)), 0.6], [half * (0.8 + 0.35 * rnd(k, 5)), h * 0.5, 1], [half, 0.03, 0.8]]
        .map(([d, y]) => [P(s + (rnd(k, 6) - 0.5) * 0.2, at(s, d), foot(s) + y), [s, d + y]]);
    };
    let p = ring(0);
    for (let k = 1; k <= n; k++) {
      const r = ring(k);
      for (let i = 0; i + 1 < r.length; i++) { const low = i === 0 || i === r.length - 2, c0 = low ? col.bushDark : col.bush, c1 = col.bush; void c1; Ssh.uvq = [p[i][1], r[i][1], r[i + 1][1], p[i + 1][1]]; Ssh.quad(p[i][0], r[i][0], r[i + 1][0], p[i + 1][0], c0); }
      p = r;
    }
    const ss = samplesBetween(a, b);
    strip(S, ss, (s) => [[at(s, -half - 0.1), foot(s) + 0.02], [at(s, half + 0.1), foot(s) + 0.02]], col.bark);
    for (const [d, y0, y1] of [[-half - 0.1, 0, 0.09], [-half - 0.13, 0, 0.09]]) strip(S, ss, (s) => [[at(s, d), foot(s) + y0], [at(s, d), foot(s) + y1]], col.edging);
    strip(S, ss, (s) => [[at(s, -half - 0.13), foot(s) + 0.09], [at(s, -half - 0.1), foot(s) + 0.09]], col.edging);
  };

  yield; // a frame may pass here (src/baked.js inSteps)
  // ---- stops -----------------------------------------------------------------------------------
  const signs = []; // collected while the shelters are built
  const glass = rgb(C.glass, GLASS_ALPHA);
  for (const st of L.stops) {
    const backD = D.platformEdge + st.width;
    const ph = (s) => L.platformY(st, s) + RAIL_DROP; // above the bed, like everything here
    const ss = [];
    for (let s = st.s0; s < st.s1; s += 2) ss.push(s);
    ss.push(st.s1);
    if (st.ramp > 0) for (const r of [st.s0 + st.ramp, st.s1 - st.ramp]) if (!ss.includes(r)) ss.push(r);
    ss.sort((a, b) => a - b);

    for (const side of [1, -1]) {
      const lat = (s, d) => side * (H(s) + d);
      // deck: pale lip, yellow band, asphalt; faces at the track and at the back
      const band = (d0, d1, c) => strip(S, ss, (s) => [[lat(s, d0), ph(s) + 0.002, d0], [lat(s, d1), ph(s) + 0.002, d1]], c);
      const E = D.platformEdge, lip = st.edge === 'domes' ? 0.06 : 0.16, edgeC = st.edge === 'domes' ? col.platformDomes : col.platformBand;
      band(E, E + lip, col.platformLip);
      band(E + lip, E + lip + 0.6, edgeC);
      band(E + lip + 0.6, backD, st.floor === 'pavers' ? col.platformPavers : st.floor === 'concrete' ? col.platformConcrete : col.platform);
      strip(S, ss, (s) => [[lat(s, D.platformEdge), 0], [lat(s, D.platformEdge), ph(s) + 0.002]], col.platformFace);
      strip(S, ss, (s) => [[lat(s, backD), 0], [lat(s, backD), ph(s) + 0.002]], col.platformFace);
      {
        // the ends: a kerb step without ramps, else whatever the foot of the ramp stands above the bed
        for (const s of [st.s0, st.s1]) S.quad(P(s, lat(s, D.platformEdge), 0), P(s, lat(s, backD), 0), P(s, lat(s, backD), ph(s) + 0.002), P(s, lat(s, D.platformEdge), ph(s) + 0.002), col.platformFace);
      }

      // along the back: black vertical-bar fence, pipe railing, jersey barrier, or nothing
      const kind = st.back[side];
      const fs0 = st.s0 + st.ramp, fs1 = st.s1 - st.ramp;
      const fss = [fs0, ...ss.filter((s) => s > fs0 && s < fs1), fs1];
      if (kind === 'bar' || kind === 'barwall') {
        const fd = backD - 0.08, wallH = kind === 'barwall' ? 0.36 : 0;
        if (wallH) { // a low concrete wall under it
          for (const [d0, y0, d1, y1] of [[fd - 0.1, 0, fd - 0.1, wallH], [fd - 0.1, wallH, fd + 0.08, wallH], [fd + 0.08, wallH, fd + 0.08, -0.3]]) strip(S, fss, (s) => [[lat(s, d0), ph(s) + y0], [lat(s, d1), ph(s) + y1]], col.concrete);
          for (const s of [fs0, fs1]) S.quad(P(s, lat(s, fd - 0.1), ph(s)), P(s, lat(s, fd + 0.08), ph(s)), P(s, lat(s, fd + 0.08), ph(s) + wallH), P(s, lat(s, fd - 0.1), ph(s) + wallH), col.concrete);
        }
        fenceRun(fs0, fs1, (s) => lat(s, fd), 'black', (s) => ph(s) + wallH);
      } else if (kind === 'shrubs') {
        // rose bushes in bark behind a brown edging, open where a shelter stands
        const holes = st.shelters.filter((sh) => sh.side === side).map((sh) => [sh.s0 - 0.25, sh.s1 + 0.25]);
        let from = fs0; const runs = [];
        for (const [a, b] of holes) { runs.push([from, a]); from = b; } runs.push([from, fs1]);
        for (const [a, b] of runs) if (b - a > 1) bushes(a, b, (s, d) => lat(s, backD + 0.06 + d), ph, 0.3);
      } else if (kind === 'pipe') {
        const fd = backD - 0.1, fh = D.pipeRailHeight;
        const n = Math.max(1, Math.round((fs1 - fs0) / 1.8));
        for (let k = 0; k <= n; k++) {
          const s = fs0 + ((fs1 - fs0) * k) / n;
          Sd.beam(P(s, lat(s, fd), ph(s)), P(s, lat(s, fd), ph(s) + fh), 0.05, 0.05, col.pipeRail, false);
        }
        for (const y of [fh, fh * 0.5]) {
          for (let i = 0; i + 1 < fss.length; i++) Sd.beam(P(fss[i], lat(fss[i], fd), ph(fss[i]) + y), P(fss[i + 1], lat(fss[i + 1], fd), ph(fss[i + 1]) + y), 0.05, 0.05, col.pipeRail, false);
        }
      } else if (kind === 'jersey') {
        jerseyAlong(Ssh, st.s0, st.s1, (s) => lat(s, backD + D.jerseyBase / 2));
      }

      // the ends of the ramps: a fence across where no walk comes up to one, else between the walk and the trough
      if (st.reach) for (const [end, s] of [['east', st.s0 + 0.03], ['west', st.s1 - 0.03]]) fenceAcross(s, lat(s, E + 0.05), lat(s, st.reach[side].includes(end) ? D.fenceOffset : backD - 0.08), ph(s));

      // Blandford: a pipe rail across the east end of the platform
      if (st.endBarrier) drawEndRail(Ssh, K, st.s0 - 0.05, lat(st.s0, D.platformEdge + 0.1), lat(st.s0, backD), L.platformY(st, st.s0), D.pipeRailHeight);

      // local frame at chainage sm on this side: a along the line, d across from the track
      // centre (toward the back of the platform), y up from the platform top
      const frame = (sm) => {
        L.at(sm, q);
        const f = { x: q.x, z: q.z, ux: q.tx, uz: q.tz, nx: (q.ox / q.h) * side, nz: (q.oz / q.h) * side, h0: q.h, base: q.y + st.height };
        f.W = (a, d, y) => [f.x + f.ux * a + f.nx * (f.h0 + d), f.base + y, f.z + f.uz * a + f.nz * (f.h0 + d)];
        return f;
      };
      const addSign = (f, a0, a1, d, y0, y1, frameCol) => {
        if (!st.sign) return;
        const Wl = f.W;
        Sd.beam(Wl(a0 - 0.05, d, y0 - 0.04), Wl(a1 + 0.05, d, y0 - 0.04), 0.07, 0.04, frameCol);
        Sd.beam(Wl(a0 - 0.05, d, y1 + 0.04), Wl(a1 + 0.05, d, y1 + 0.04), 0.07, 0.04, frameCol);
        for (const a of [a0 - 0.05, a1 + 0.05]) Sd.beam(Wl(a, d, y0 - 0.06), Wl(a, d, y1 + 0.06), 0.07, 0.04, frameCol);
        signs.push({ stop: st, corners: [Wl(a0, d, y0), Wl(a1, d, y0), Wl(a1, d, y1), Wl(a0, d, y1)], n: [f.nx, f.nz] });
      };
      const bench = (Wl, a0, a1, bd, backD2) => {
        Ssh.beam(Wl(a0, bd, 0.45), Wl(a1, bd, 0.45), 0.42, 0.06, col.bench);
        if (backD2 != null) Ssh.beam(Wl(a0, backD2, 0.62), Wl(a1, backD2, 0.62), 0.05, 0.3, col.bench);
        const n = Math.max(1, Math.round((a1 - a0) / 1.8));
        for (let k = 0; k <= n; k++) Ssh.beam(Wl(a0 + 0.2 + ((a1 - a0 - 0.4) * k) / n, bd, 0), Wl(a0 + 0.2 + ((a1 - a0 - 0.4) * k) / n, bd, 0.42), 0.06, 0.3, col.bench);
      };

      for (const sh of st.shelters) {
        if (sh.side !== side) continue;
        const f = frame((sh.s0 + sh.s1) / 2), Wl = f.W;
        const half = (sh.s1 - sh.s0) / 2;

        if (sh.kind === 'redgreen') {
          // open steel shelter: red posts and cantilever brackets, curved light grey ribbed roof,
          // green-framed windscreens with near-square lights, a green bench
          const postD = backD - 0.5, frontD = postD - D.shelterDepth;
          const roofY = (d) => { const u = (postD + 0.35 - d) / (postD + 0.35 - (frontD - 0.25)); return 2.95 + 0.25 * u + 0.16 * Math.sin(Math.PI * u); };
          for (const a of [-half, -half / 3, half / 3, half]) {
            Ssh.beam(Wl(a, postD, 0), Wl(a, postD, roofY(postD) - 0.02), 0.16, 0.16, col.shelterFrame);
            Ssh.beam(Wl(a, postD + 0.1, roofY(postD) - 0.08), Wl(a, frontD, roofY(frontD) - 0.08), 0.1, 0.16, col.shelterFrame);
            Ssh.beam(Wl(a, postD, 2.2), Wl(a, postD - 0.9, roofY(postD - 0.9) - 0.1), 0.08, 0.08, col.shelterFrame);
          }
          const rd = [];
          for (let k = 0; k <= 6; k++) rd.push(postD + 0.35 - ((postD + 0.35 - (frontD - 0.25)) * k) / 6);
          for (let k = 0; k < 6; k++) {
            const d0 = rd[k], d1 = rd[k + 1];
            Ssh.quad(Wl(-half - 0.3, d0, roofY(d0)), Wl(half + 0.3, d0, roofY(d0)), Wl(half + 0.3, d1, roofY(d1)), Wl(-half - 0.3, d1, roofY(d1)), col.shelterRoof);
            Ssh.quad(Wl(-half - 0.3, d0, roofY(d0) - 0.05), Wl(half + 0.3, d0, roofY(d0) - 0.05), Wl(half + 0.3, d1, roofY(d1) - 0.05), Wl(-half - 0.3, d1, roofY(d1) - 0.05), col.shelterRoofUnder);
          }
          for (let a = -half - 0.15; a <= half + 0.15 + 1e-6; a += 0.45) {
            for (let k = 0; k < 6; k++) { const d0 = rd[k], d1 = rd[k + 1]; Sd.quad(Wl(a, d0, roofY(d0)), Wl(a, d1, roofY(d1)), Wl(a, d1, roofY(d1) + 0.04), Wl(a, d0, roofY(d0) + 0.04), col.shelterRib); }
          }
          for (const d of [rd[0], rd[6]]) Ssh.quad(Wl(-half - 0.3, d, roofY(d) - 0.07), Wl(half + 0.3, d, roofY(d) - 0.07), Wl(half + 0.3, d, roofY(d) + 0.02), Wl(-half - 0.3, d, roofY(d) + 0.02), col.shelterRoof);
          for (const a of [-half - 0.3, half + 0.3]) {
            for (let k = 0; k < 6; k++) { const d0 = rd[k], d1 = rd[k + 1]; Ssh.quad(Wl(a, d0, roofY(d0) - 0.05), Wl(a, d1, roofY(d1) - 0.05), Wl(a, d1, roofY(d1)), Wl(a, d0, roofY(d0)), col.shelterRoof); }
          }
          const sd = postD + 0.12, y0 = 0.12, y1 = 2.25, ym = 1.18;
          const fr = (A, B) => Sd.beam(A, B, 0.07, 0.07, col.screenFrame);
          for (const y of [y0, ym, y1]) fr(Wl(-half, sd, y), Wl(half, sd, y));
          for (let a = -half; a <= half + 1e-6; a += (2 * half) / 9) fr(Wl(a, sd, y0), Wl(a, sd, y1));
          G.quad(Wl(-half, sd, y0), Wl(half, sd, y0), Wl(half, sd, y1), Wl(-half, sd, y1), glass);
          for (const a of [-half, half]) {
            const e0 = sd, e1 = sd - 1.4;
            for (const y of [y0, ym, y1]) fr(Wl(a, e0, y), Wl(a, e1, y));
            fr(Wl(a, e1, y0), Wl(a, e1, y1));
            fr(Wl(a, (e0 + e1) / 2, y0), Wl(a, (e0 + e1) / 2, y1));
            G.quad(Wl(a, e0, y0), Wl(a, e1, y0), Wl(a, e1, y1), Wl(a, e0, y1), glass);
          }
          bench(Wl, -2, 2, sd - 0.35, sd - 0.12);
          // name board on the windscreen at mid height, facing the track, over the bench
          addSign(f, -1.3, 1.3, sd - 0.06, 1.32, 1.76, col.signBoard);
        } else if (sh.kind === 'bus') {
          // a small bus-stop shelter: dark frame, glass back and ends, flat roof, small bench
          const bk = backD - 0.3, fr0 = bk - 1.3, top = 2.3;
          for (const a of [-half, half]) for (const d of [bk, fr0]) Ssh.beam(Wl(a, d, 0), Wl(a, d, top), 0.08, 0.08, col.busShelter);
          { // a black arched roof, its ribs over the posts
            const d0 = bk + 0.12, d1 = fr0 - 0.22, arc = (k) => { const u = k / 6; return [d0 + (d1 - d0) * u, top + 0.02 + 0.34 * Math.sin(Math.PI * (0.08 + 0.84 * u)) - 0.08]; };
            for (let k = 0; k < 6; k++) {
              const [a0, y0] = arc(k), [a1, y1] = arc(k + 1);
              for (const [e, c] of [[0.03, col.busShelterRoof], [0, col.busShelter]]) Ssh.quad(Wl(-half - 0.15, a0, y0 + e), Wl(half + 0.15, a0, y0 + e), Wl(half + 0.15, a1, y1 + e), Wl(-half - 0.15, a1, y1 + e), c);
              for (const a of [-half - 0.15, half + 0.15]) Ssh.quad(Wl(a, a0, y0 - 0.03), Wl(a, a1, y1 - 0.03), Wl(a, a1, y1 + 0.03), Wl(a, a0, y0 + 0.03), col.busShelter);
              for (const a of [-half, 0, half]) Ssh.beam(Wl(a, a0, y0 - 0.03), Wl(a, a1, y1 - 0.03), 0.05, 0.05, col.busShelter, false);
            }
            for (const d of [bk, fr0]) Ssh.beam(Wl(-half, d, top), Wl(half, d, top), 0.06, 0.06, col.busShelter);
          }
          for (const y of [0.1, top - 0.05]) Sd.beam(Wl(-half, bk, y), Wl(half, bk, y), 0.05, 0.05, col.busShelter);
          G.quad(Wl(-half, bk, 0.1), Wl(half, bk, 0.1), Wl(half, bk, top - 0.05), Wl(-half, bk, top - 0.05), glass);
          for (const a of [-half, half]) {
            for (const y of [0.1, top - 0.05]) Sd.beam(Wl(a, bk, y), Wl(a, fr0 + 0.4, y), 0.05, 0.05, col.busShelter);
            G.quad(Wl(a, bk, 0.1), Wl(a, fr0 + 0.4, 0.1), Wl(a, fr0 + 0.4, top - 0.05), Wl(a, bk, top - 0.05), glass);
          }
          bench(Wl, -1.1, 1.1, bk - 0.3, null);
        } else if (sh.kind === 'canopy') {
          // a simple open canopy: two back posts, cantilever arms, a flat roof, bench under
          const postD = backD - 0.4, frontD = postD - 2.2, y0 = 2.9, y1 = 3.05;
          for (const a of [-half + 0.4, half - 0.4]) {
            Ssh.beam(Wl(a, postD, 0), Wl(a, postD, y1), 0.14, 0.14, col.canopyFrame);
            Ssh.beam(Wl(a, postD, y0 - 0.08), Wl(a, frontD, y0 - 0.08), 0.1, 0.14, col.canopyFrame);
          }
          const roofA = [-half, half];
          Ssh.quad(Wl(roofA[0], postD + 0.25, y1), Wl(roofA[1], postD + 0.25, y1), Wl(roofA[1], frontD - 0.15, y0), Wl(roofA[0], frontD - 0.15, y0), col.canopyRoof);
          Ssh.quad(Wl(roofA[0], postD + 0.25, y1 - 0.08), Wl(roofA[1], postD + 0.25, y1 - 0.08), Wl(roofA[1], frontD - 0.15, y0 - 0.08), Wl(roofA[0], frontD - 0.15, y0 - 0.08), col.shelterRoofUnder);
          for (const [d, y] of [[postD + 0.25, y1], [frontD - 0.15, y0]]) Ssh.quad(Wl(roofA[0], d, y - 0.08), Wl(roofA[1], d, y - 0.08), Wl(roofA[1], d, y), Wl(roofA[0], d, y), col.canopyRoof);
          bench(Wl, -1.6, 1.6, postD - 0.35, postD - 0.1);
          addSign(f, -1.2, 1.2, postD - 0.1, 1.45, 1.89, col.signBoard);
          Sd.beam(Wl(-1.25, postD - 0.06, 1.66), Wl(-half + 0.4, postD, 1.66), 0.04, 0.04, col.canopyFrame);
          Sd.beam(Wl(1.25, postD - 0.06, 1.66), Wl(half - 0.4, postD, 1.66), 0.04, 0.04, col.canopyFrame);
        } else if (sh.kind === 'wavy') {
          // one long steel canopy: posts along the back every ~5.7 m, a flat roof, wavy panels on
          // both long sides (colours NOT RESOLVED: neutral), a bench, name boards. Frame and roof
          // near-white (b5 (c)6)
          const postD = backD - 0.4, frontD = D.platformEdge + 0.35, yT = 3.25;
          const nb = Math.max(2, Math.round((2 * half) / 5.7));
          for (let k = 0; k <= nb; k++) {
            const a = -half + 0.3 + ((2 * half - 0.6) * k) / nb;
            Ssh.beam(Wl(a, postD, 0), Wl(a, postD, yT), 0.16, 0.16, col.wavyFrame);
            Ssh.beam(Wl(a, postD + 0.15, yT - 0.15), Wl(a, frontD + 0.1, yT - 0.15), 0.1, 0.18, col.wavyFrame);
          }
          Ssh.quad(Wl(-half, postD + 0.3, yT), Wl(half, postD + 0.3, yT), Wl(half, frontD, yT), Wl(-half, frontD, yT), col.wavyRoof);
          // its ceiling as high as the crests of the waves: any higher, and one sees dark slivers of it through them
          Ssh.quad(Wl(-half, postD + 0.3, yT - WAVY_CEILING), Wl(half, postD + 0.3, yT - WAVY_CEILING), Wl(half, frontD, yT - WAVY_CEILING), Wl(-half, frontD, yT - WAVY_CEILING), col.wavyRoofUnder);
          const wave = (a) => yT - 0.55 - 0.2 * Math.sin((2 * Math.PI * (a + half)) / 3.8);
          for (const d of [postD + 0.3, frontD]) {
            for (let a = -half; a < half - 1e-6; a += 0.475) {
              const b2 = Math.min(half, a + 0.475);
              Ssh.quad(Wl(a, d, wave(a)), Wl(b2, d, wave(b2)), Wl(b2, d, yT + 0.12), Wl(a, d, yT + 0.12), col.wavyPanel);
            }
          }
          for (const a of [-half, half]) Ssh.quad(Wl(a, postD + 0.3, yT - WAVY_CEILING - 0.02), Wl(a, frontD, yT - WAVY_CEILING - 0.02), Wl(a, frontD, yT + 0.12), Wl(a, postD + 0.3, yT + 0.12), col.wavyPanel);
          bench(Wl, -2, 2, postD - 0.35, postD - 0.1);
          const pitch = (2 * half - 0.6) / nb;
          for (const k of [Math.floor(nb / 2) - 2, Math.floor(nb / 2) + 1]) {
            const a0 = -half + 0.3 + pitch * k;
            addSign(f, a0 + 0.9, a0 + pitch - 0.9, postD - 0.1, 1.45, 1.89, col.signBoard);
            Sd.beam(Wl(a0, postD, 1.66), Wl(a0 + 0.85, postD - 0.06, 1.66), 0.04, 0.04, col.wavyFrame);
            Sd.beam(Wl(a0 + pitch - 0.85, postD - 0.06, 1.66), Wl(a0 + pitch, postD, 1.66), 0.04, 0.04, col.wavyFrame);
          }
        } else if (sh.kind === 'dome') {
          // narrow black frame carrying two separate white domed roof sections
          const bk = backD - 0.25, fr0 = Math.max(D.platformEdge + 0.45, bk - 1.15), yT = 2.4, secL = (2 * half - 1) / 2;
          for (const c of [-half + secL / 2, half - secL / 2]) {
            for (const a of [c - secL / 2 + 0.1, c + secL / 2 - 0.1]) for (const d of [bk, fr0]) Ssh.beam(Wl(a, d, 0), Wl(a, d, yT), 0.07, 0.07, col.domeFrame);
            for (const d of [bk, fr0]) Ssh.beam(Wl(c - secL / 2, d, yT), Wl(c + secL / 2, d, yT), 0.07, 0.09, col.domeFrame);
            // dome: a low pillow over the frame
            const NA = 6, ND = 4, dA = secL / 2 + 0.1, d0 = fr0 - 0.2, d1 = bk + 0.2;
            const yy = (u, v) => yT + 0.05 + 0.45 * Math.sqrt(Math.max(0, (1 - u * u) * (1 - v * v)));
            for (let i = 0; i < NA; i++) for (let j = 0; j < ND; j++) {
              const u0 = -1 + (2 * i) / NA, u1 = -1 + (2 * (i + 1)) / NA, v0 = -1 + (2 * j) / ND, v1 = -1 + (2 * (j + 1)) / ND;
              const pt = (u, v) => Wl(c + u * dA, (d0 + d1) / 2 + (v * (d1 - d0)) / 2, yy(u, v));
              Ssh.quad(pt(u0, v0), pt(u1, v0), pt(u1, v1), pt(u0, v1), col.domeRoof);
            }
          }
        }
      }

      // tall brushed-steel equipment cabinet at the east end of the outbound platform
      if (st.cabinet && side === 1) {
        const f = frame(st.s0 + st.ramp + 1.2), cab = (a, d, y) => f.W(a, backD - 0.55 + d, y);
        Ssh.beam(cab(0, 0, 0), cab(0, 0, 2.1), 0.9, 0.6, col.cabinet);
        Ssh.beam(cab(0, 0, 2.1), cab(0, 0, 2.16), 1.0, 0.7, col.cabinet);
        for (const y of [0.18, 0.3, 0.42]) Ssh.quad(cab(-0.35, -0.31, y), cab(0.35, -0.31, y), cab(0.35, -0.31, y + 0.06), cab(-0.35, -0.31, y + 0.06), col.cabinetVent);
        Ssh.quad(cab(-0.4, -0.305, 0.8), cab(0.4, -0.305, 0.8), cab(0.4, -0.305, 0.81), cab(-0.4, -0.305, 0.81), col.cabinetVent);
      }

      // BU East: a stored mobile lift (a 0.97 m obstruction) near the west end of each platform
      if (st.lifts) {
        const f = frame(st.s1 - st.ramp - 2.5), Wl = f.W, d = backD - 0.75;
        // folded away: a cage on four wheels, thin sheets between its posts, the ramp plate turned up at one end
        for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          Sd.beam(Wl(x * 0.45 - 0.07, d + z * 0.3, 0.08), Wl(x * 0.45 + 0.07, d + z * 0.3, 0.08), 0.04, 0.14, col.liftBase);
          Ssh.beam(Wl(x * 0.55, d + z * 0.38, 0.14), Wl(x * 0.55, d + z * 0.38, 0.97), 0.045, 0.045, col.lift);
        }
        Ssh.beam(Wl(-0.55, d, 0.18), Wl(0.55, d, 0.18), 0.76, 0.07, col.lift);
        for (const z of [-0.38, 0.38]) { Ssh.beam(Wl(-0.53, d + z, 0.5), Wl(0.53, d + z, 0.5), 0.012, 0.56, col.lift); Ssh.beam(Wl(-0.55, d + z, 0.95), Wl(0.55, d + z, 0.95), 0.045, 0.045, col.lift); }
        for (const x of [-0.55, 0.55]) Sd.beam(Wl(x, d - 0.38, 0.95), Wl(x, d + 0.38, 0.95), 0.045, 0.045, col.lift);
        Ssh.beam(Wl(0.63, d - 0.35, 0.56), Wl(0.63, d + 0.35, 0.56), 0.02, 0.7, col.lift);
      }

      // BU Central: wooden mini-high at the platform edge, ramp up from the west
      const mh = st.miniHigh;
      if (mh && mh.side === side) {
        const dIn = D.platformEdge + 0.05, dOut = D.platformEdge + 1.5, top = mh.deckHeight - st.height;
        const f = frame(mh.s0), Wl = (s, d, y) => { L.at(s, q); return [q.x + (q.ox / q.h) * side * (q.h + d), q.y + st.height + y, q.z + (q.oz / q.h) * side * (q.h + d)]; };
        void f;
        const box = (s0, s1, d0, d1, y0a, y1a, y0b = y0a, y1b = y1a) => {
          Ssh.quad(Wl(s0, d0, y1a), Wl(s1, d0, y1b), Wl(s1, d1, y1b), Wl(s0, d1, y1a), col.wood);
          for (const d of [d0, d1]) Ssh.quad(Wl(s0, d, y0a), Wl(s1, d, y0b), Wl(s1, d, y1b), Wl(s0, d, y1a), col.woodSide);
          Ssh.quad(Wl(s0, d0, y0a), Wl(s0, d1, y0a), Wl(s0, d1, y1a), Wl(s0, d0, y1a), col.woodSide);
          Ssh.quad(Wl(s1, d0, y0b), Wl(s1, d1, y0b), Wl(s1, d1, y1b), Wl(s1, d0, y1b), col.woodSide);
        };
        box(mh.s0, mh.s1, dIn, dOut, 0, top);
        box(mh.s1, mh.rampEnd, dIn + 0.15, dOut - 0.15, 0, top, 0, 0.01);
        // railings: back of the deck and the ramp, and the east end of the deck
        const rail = (A, B) => Sd.beam(A, B, 0.06, 0.06, col.woodSide);
        const yr = (s) => (s <= mh.s1 ? top : top * (1 - (s - mh.s1) / (mh.rampEnd - mh.s1)));
        for (let s = mh.s0; s <= mh.rampEnd + 1e-6; s += 1.5) rail(Wl(s, dOut - 0.05, yr(s)), Wl(s, dOut - 0.05, yr(s) + 1.0));
        rail(Wl(mh.s0, dOut - 0.05, top + 1.0), Wl(mh.s1, dOut - 0.05, top + 1.0));
        rail(Wl(mh.s1, dOut - 0.05, top + 1.0), Wl(mh.rampEnd, dOut - 0.05, 1.0));
        rail(Wl(mh.s0, dIn + 0.3, top), Wl(mh.s0, dIn + 0.3, top + 1.0));
        rail(Wl(mh.s0, dIn + 0.3, top + 1.0), Wl(mh.s0, dOut - 0.05, top + 1.0));
      }
    }
  }

  const prints = createStopPrints();
  const stations = stations_build({ L, D, P, H, strip, col, prints }); // stations wave 3

  yield; // a frame may pass here (src/baked.js inSteps)
  // ---- overhead: poles with one bracket arm each, wires as lines -------------------------------
  const wirePos = [];
  const line = (A, B) => wirePos.push(A[0], A[1], A[2], B[0], B[1], B[2]);
  const railY = (s) => Y(s) + D.railTop;
  const polesBySide = { 1: [], [-1]: [] };
  const wireAt = { 1: [], [-1]: [] }; // every pole that carries the wire, polesBySide only those one can come near
  for (const p of [...L.poles, ...L.outerPoles]) {
    const lat = p.side * (H(p.s) + p.off);
    const [x, y, z] = P(p.s, lat, p.base);
    const topY = Math.max(railY(p.s) + wireHeight(p.s, true) + 0.35, y + 2.9);
    const fade = ((Math.sin(p.s * 12.9898 + p.side) * 43758.5453) % 1 + 1) % 1, paint = col.pole.map((v, i) => v + (col.poleFaded[i] - v) * fade * fade);
    Sp.post(x, y, z, topY, 0.14, 8, paint);
    // cast-in-place foundation pier under every pole off the platforms (on a platform it is part
    // of the platform)
    if (!p.base) transit_ground_pier(Sd, x, y, z, q.tx, q.tz, col.pier);
    const armY = topY - 0.2;
    const armEnd = P(p.s, p.side * (H(p.s) - 0.7), 0, armY);
    Sp.beam([x, armY, z], armEnd, 0.09, 0.11, paint, false);
    line([x, armY - 1.0, z], P(p.s, p.side * (H(p.s) + 0.4), 0, armY));
    const o = { s: p.s, armY, x, y, z, topY, base: p.base, side: p.side, off: p.off };
    wireAt[p.side].push(o); if (p.s < L.length + 60) polesBySide[p.side].push(o);
  }
  /** How far the line turns from chainage a to b, radians, + toward the outbound track. */
  const bend = (a, b) => { const A = L.at(a, {}), B = L.at(b, {}); return Math.asin(Math.max(-1, Math.min(1, (A.tx * B.tz - A.tz * B.tx) * Math.sign(A.tx * A.oz - A.tz * A.ox)))); };
  const spans = []; // track-wires wave 3: the wire points of every span, for the close-up tubes
  for (const side of [1, -1]) {
    const list = [{ s: -12, armY: null }, ...wireAt[side]]; // (from inside the tunnel)
    const lat = (s) => side * H(s);
    // from side to side on the straight, always to the outside of a bend
    list.forEach((p, i) => { const t = bend(Math.max(0, p.s - 8), p.s + 8); p.stagger = Math.abs(t) > 0.08 ? -0.2 * Math.sign(t) * side : (i % 2 ? 1 : -1) * 0.2; });
    for (let i = 0; i + 1 < list.length; i++) {
      const a = list[i], b = list[i + 1];
      const tight = Math.abs(bend(a.s, b.s)) > 0.08, n = Math.max(2, Math.ceil((b.s - a.s) / (tight ? 3 : 6)));
      const sag = Math.min(0.35, (b.s - a.s) * 0.01);
      let prevC = null, prevM = null;
      const span = { side, a, b, C: [], M: [] };
      if (a.s < L.length + 60) spans.push(span);
      for (let k = 0; k <= n; k++) {
        const u = k / n, s = a.s + (b.s - a.s) * u;
        const st = a.stagger + (b.stagger - a.stagger) * u;
        const hC = wireHeight(s), hM = wireHeight(s, true); // (closer together, and with less slack, on the way into the tunnel)
        const C2 = P(s, lat(s) + side * st, 0, railY(s) + hC);
        const M2 = P(s, lat(s) + side * st, 0, railY(s) + hM - sag * ((hM - hC) / (D.messengerHeight - D.wireHeight)) * 4 * u * (1 - u));
        if (prevC) { line(prevC, C2); line(prevM, M2); }
        if (k > 0 && k < n && !(tight && k % 2)) line(C2, M2);
        prevC = C2; prevM = M2;
        span.C.push(C2); span.M.push(M2);
      }
    }
  }

  yield; // a frame may pass here (src/baked.js inSteps)
  // ---- track-wires wave 3: close-up track and overhead hardware, one draw call -----------------
  const nearItems = track_wires_near_items({ L, D, col, P, H, q, railY, inCrossing, sTrack0, sTrack1: L.length + 60, turnouts, polesBySide, spans, line });

  yield; // a frame may pass here (src/baked.js inSteps)
  // ---- cut mask: the opening of the cut at street level ----------------------------------------
  const maskB = new Builder();
  strip(maskB, cutS, (s) => [[-(wallLat(s) + 0.01), 0], [wallLat(s) + 0.01, 0]], col.cutFloor, col.cutFloor, 0);
  { // and of the trough along the street, crossings and low platforms included
    const marks = [D.cutLength, ...L.gaps.flatMap((g) => [g.s0, g.s1]), ...L.stops.flatMap((st) => [st.s0, ...st.up, st.s1]), L.fenceEnd, L.length, L.length + 62].filter((s) => s >= D.cutLength).sort((a, b) => a - b);
    // The opening lies where the ground beside it lies: at the sidewalk's level, but at the street's on a crossing and on the two metres
    // from there to a platform's ramp (as in src/surface.js). Any higher, and seen at a slant it takes a strip of the road away behind the paving.
    const low = (m) => L.gaps.some((g) => m > g.s0 && m < g.s1) || feet.some(([a, b]) => m > a && m < b);
    let last = null; // the piece before: { y, w }
    for (let i = 0; i + 1 < marks.length; i++) {
      const a = marks[i], b = marks[i + 1], m = (a + b) / 2;
      if (b - a < 0.01) continue;
      const w = L.gaps.some((g) => m > g.s0 && m < g.s1) ? RESERVATION.outer + 0.1 /* (a little inside the paving's rim) */ : onMap(m) ? L.bedEdge(m) : VERGE.from, y = low(m) ? ROAD_Y : 0, ss = [a];
      if (last && last.y !== y) { // where the two meet one looks through upright, along the track into the trough
        const l = y === 0 ? w : last.w; maskB.quad(P(a, -(H(a) + l), ROAD_Y, 0), P(a, H(a) + l, ROAD_Y, 0), P(a, H(a) + l, 0, 0), P(a, -(H(a) + l), 0, 0), col.cutFloor);
      }
      last = { y, w };
      for (let k = 1, n = Math.max(1, Math.ceil((b - a) / 4)); k <= n; k++) ss.push(a + ((b - a) * k) / n); // the samples of src/surface.js
      strip(maskB, ss, (s) => [[-(H(s) + w), 0], [H(s) + w, 0]], col.cutFloor, col.cutFloor, y);
    }
  }
  for (const [a, b, c, d] of [...OPENINGS, ...RAMP]) maskB.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [c[0], 0, c[1]], [d[0], 0, d[1]], col.cutFloor); // and over the stairs at Kenmore, and the ramp of Questrom's garage

  // ---- sign boards: plain text on a canvas atlas -----------------------------------------------
  const signGeo = buildSignGeometry(signs);

  // ---- meshes ----------------------------------------------------------------------------------
  // the static parts, cut into grid cells and batched: one draw call, culled cell by cell. The batch is made by
  // finish(), when the heights of the street are known: the verges beside the tracks reach to the road's kerb
  const material = trackMaterial();
  let finished = false;
  const api = { busStops: null }; // what buildTransit returns; busStops: the places, once finish() has run
  /** Once, after createSurface(): env { surface, net, collision } (each may be missing) adds what needs them and makes the meshes. */
  const finish = (env) => atOnce(finishSteps(env));
  function* finishSteps(env = {}) {
    if (finished) return;
    finished = true;
    if (env.surface) { verges(env.surface); drawIsland({ S, Sb }, K, env.surface); }
    yield;
    const lit = [cutLit]; // stations wave 3: shelter lamp lenses, and the panels of the bus shelters, night only
    if (env.surface && env.net) api.busStops = busStopPlaces({ net: env.net, ground: groundData, surface: env.surface, collision: env.collision });
    if (api.busStops) stats.busStops = drawBusStops({ solid: Ssh, detail: Sd, glass: G, rgb, glassAlpha: GLASS_ALPHA, lamp: () => { const B = new Builder(); lit.push(B); return B; } }, api.busStops);
    stationGlass(G, rgb);
    yield;
    const staticParts = [];
    for (const [B, kind, far] of [[S, 'transit-bed', Infinity], [Sb, 'transit-track', Infinity], [St, 'transit-ties', TRANSIT_LOD.tieFar], [Ssh, 'transit-shelter', TRANSIT_LOD.shelterFar], [Sd, 'transit-detail', TRANSIT_LOD.detailFar], [Sp, 'transit-pole', TRANSIT_LOD.poleFar], [Sc, 'transit-cut', TRANSIT_LOD.cutFar]]) {
      if (B.triangles === 0) continue;
      const g = B.geometry();
      for (const piece of splitGeometry(g, (x, z) => cellKey(Math.floor(x / PIECE), Math.floor(z / PIECE))).values()) staticParts.push({ geometry: piece, kind, far, noShadow: B === Sb || B === St || B === Sc });
      g.dispose();
    }
    staticParts.push(...stations.parts); // stations wave 3: near-only furniture, same batch
    yield;
    const staticMesh = new ChunkedBatch(staticParts, material, 'transit-static', { small: true });
    staticMesh.renderOrder = -8; // after the cut mask, see the header comment
    const glassMesh = new THREE.Mesh(G.geometry(), trackFenceMaterial(FENCE_KINDS.map((k) => FENCES[k])));
    glassMesh.name = 'transit-glass';
    glassMesh.renderOrder = 7; // after the lamps' pools of light (6), or these would wash out the pickets in front of them
    glassMesh.matrixAutoUpdate = false;
    group.add(staticMesh, glassMesh, stations.lampBatch(lit.map((B) => B.geometry())));
    stats.triangles.static = S.triangles + Sb.triangles + St.triangles + Ssh.triangles + Sd.triangles + Sp.triangles + Sc.triangles; stats.triangles.glass = G.triangles;
  }
  /** Grass, ballast or a paved walk from the edge of the trough to the road's kerb. */
  function verges(surface) {
    const c = { x: 0, z: 0 };
    for (const e of L.edges) {
      if (!e.verge) continue;
      const walk = e.verge === 'walk', mulch = e.verge === 'mulch', lift = e.verge === 'grass' || mulch ? 0.035 : 0, from = mulch ? D.cutWall + 0.34 : VERGE.from; // (beside the cut from the parapet on)
      const m = e.side, kerb = (s) => { // metres from the track to where the ground drops to the road
        for (let d = RESERVATION.outer - 0.1; d < 9; d += 0.05) { const p = P(s, m * (H(s) + d)); c.x = p[0]; c.z = p[2]; if (surface.surfaceY(c.x, c.z) < -0.01) return d - 0.025 - KERB_WIDTH; }
        return 9;
      };
      // a sample every metre, and of those the ones the outline needs
      const all = []; for (let k = 0, n = Math.max(2, Math.ceil((e.s1 - e.s0) * 2)); k <= n; k++) { const s = e.s0 + ((e.s1 - e.s0) * k) / n; all.push([s, kerb(Math.min(e.s1 - 0.05, Math.max(e.s0 + 0.05, s)))]); }
      const ss = [all[0]]; let i = 0;
      while (i < all.length - 1) {
        let j = i + 1;
        while (j + 1 < all.length && all[j + 1][0] - all[i][0] < 14 && all.slice(i + 1, j + 1).every(([s, d]) => Math.abs(all[i][1] + ((all[j + 1][1] - all[i][1]) * (s - all[i][0])) / (all[j + 1][0] - all[i][0]) - d) < 0.04)) j++;
        ss.push(all[j]); i = j;
      }
      const cc = e.verge === 'grass' ? col.verge : walk ? col.walk : mulch ? col.mulch : col.ballast;
      const up = (s) => (mulch ? -Y(s) : RAIL_DROP) + (walk ? 0.012 : VERGE.lift), low = (s) => (mulch ? -Y(s) : RAIL_DROP) + 0.006; // above the bed
      for (let k = 0; k + 1 < ss.length; k++) {
        const [a, da] = ss[k], [b, db] = ss[k + 1];
        if (Math.max(da, db) < from + 0.25) continue;
        const D0 = (s) => da + ((db - da) * (s - a)) / (b - a), to = (s) => Math.max(from + 0.02, D0(s)), mid = (s) => (from + to(s)) / 2;
        const ab = mulch ? samplesBetween(a, b).filter((s, i, l) => i === 0 || i === l.length - 1 || i % 4 === 0) : [a, b];
        strip(Sb, ab, (s) => [[m * (H(s) + from), up(s), from], [m * (H(s) + mid(s)), up(s) + lift, mid(s)]], cc);
        strip(Sb, ab, (s) => [[m * (H(s) + mid(s)), up(s) + lift, mid(s)], [m * (H(s) + to(s)), low(s), to(s)]], cc);
      }
    }
  }

  const maskMesh = new THREE.Mesh(maskB.geometry(), new THREE.ShaderMaterial({
    vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'void main(){ gl_FragDepth = 0.9999; gl_FragColor = vec4(0.0); }',
    colorWrite: false, depthWrite: true, depthTest: true, depthFunc: THREE.AlwaysDepth, side: THREE.DoubleSide, fog: false,
  }));
  maskMesh.name = 'transit-cut-mask';
  maskMesh.renderOrder = -8.5; // after ground.js's depth plate (-9)
  maskMesh.matrixAutoUpdate = false;

  const signMesh = new THREE.Mesh(signGeo.geometry, new THREE.MeshLambertMaterial({ map: signGeo.texture, side: THREE.FrontSide }));
  signMesh.name = 'transit-signs';
  // their shadows only near one of them: far off nobody sees them, and they cost a draw call
  signMesh.onBeforeShadow = (renderer, object, camera) => {
    const e = camera.matrixWorld.elements; let near = false;
    for (let i = 0; i < signs.length && !near; i++) { const c = signs[i].corners[0]; near = (c[0] - e[12]) ** 2 + (c[2] - e[14]) ** 2 < SIGN_SHADOW * SIGN_SHADOW; }
    signGeo.geometry.setDrawRange(0, near ? Infinity : 0);
  };
  signMesh.onAfterShadow = () => signGeo.geometry.setDrawRange(0, Infinity);
  signMesh.matrixAutoUpdate = false;

  // wires: segments sorted by grid cell (west to east), one range per cell; culling.js draws the
  // one contiguous span of ranges that covers every cell in view and within wireFar
  const wireCells = new Map();
  for (let i = 0; i < wirePos.length; i += 6) {
    const key = cellKey(cellIndex((wirePos[i] + wirePos[i + 3]) / 2), cellIndex((wirePos[i + 2] + wirePos[i + 5]) / 2));
    let list = wireCells.get(key);
    if (!list) wireCells.set(key, (list = []));
    list.push(i);
  }
  const wireKeys = [...wireCells.keys()].sort((a, b) => a - b); // keys order by x cell, then z cell
  const sortedWire = new Float32Array(wirePos.length);
  const wireChunks = { count: wireKeys.length, start: new Uint32Array(wireKeys.length), size: new Uint32Array(wireKeys.length), box: new Float32Array(wireKeys.length * 6), far: TRANSIT_LOD.wireFar };
  let wo = 0;
  wireKeys.forEach((key, c) => {
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    wireChunks.start[c] = wo / 3;
    for (const i of wireCells.get(key)) {
      for (let k = 0; k < 6; k++) {
        const v = wirePos[i + k];
        sortedWire[wo++] = v;
        const a = k % 3;
        if (v < b[a]) b[a] = v;
        if (v > b[a + 3]) b[a + 3] = v;
      }
    }
    wireChunks.size[c] = wo / 3 - wireChunks.start[c];
    wireChunks.box.set(b, c * 6);
  });
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.BufferAttribute(sortedWire, 3));
  wireGeo.computeBoundingSphere();
  const wires = new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: C.wire }));
  wires.name = 'transit-wires';
  wires.matrixAutoUpdate = false;
  wires.userData.chunks = wireChunks;

  yield; // a frame may pass here (src/baked.js inSteps)
  // ---- trains ----------------------------------------------------------------------------------
  // every section of every train in one BatchedMesh (one multi-draw call): fifteen geometries (each
  // of the five sections far, near, and near with the platform-side doors open; trains wave 3),
  // five instances a train
  const trainMat = trains_material(L);
  const T8_DOOR = [{ at: 0.42, w: 1.3, fold: false }], T7_DOOR = [{ at: 0.74, w: 1.25, fold: true }];
  const facingOf = Object.fromEntries(TRAIN_SECTIONS.map((sec) => [sec.geo, sec.facing]));
  const secSpec = {
    t8a: { len: T8_END, cab: 't8', pantograph: true, doors: T8_DOOR, role: 'head', trucks: [{ x: 0.5, motor: true }] },
    t8m: { len: T8_MID, cab: null, pantograph: false, doors: [{ at: 0.5, w: 1.6, fold: false }], role: null, trucks: [{ x: 0, motor: false }] },
    t8b: { len: T8_END, cab: 't8', pantograph: false, doors: T8_DOOR, role: 'coupled', trucks: [{ x: 0.5, motor: true }] },
    t7a: { len: T7_SEC, cab: 't7', pantograph: true, doors: T7_DOOR, role: 'coupled', trucks: [{ x: T7_SEC / 2 - 3.0, motor: true }, { x: -T7_SEC / 2 - ART / 2, motor: false }] },
    t7b: { len: T7_SEC, cab: 't7', pantograph: false, doors: T7_DOOR, role: 'tail', trucks: [{ x: T7_SEC / 2 - 3.0, motor: true }], clear: [-T7_SEC / 2 - ART / 2] },
  };
  for (const [k, sp] of Object.entries(secSpec)) sp.facing = facingOf[k];
  // where the section lies in its own car, and the board on its flanks
  for (const sec of TRAIN_SECTIONS) secSpec[sec.geo].car = { type: sec.car ? 't7' : 't8', at: sec.off - (sec.car ? T8_LENGTH + COUPLE : 0), len: sec.car ? T7_LENGTH : T8_LENGTH };
  secSpec.t8a.panel = secSpec.t8b.panel = { x: 1.72, size: PANEL.queen }; secSpec.t7a.panel = secSpec.t7b.panel = { x: -1.75, size: PANEL.king };
  const secB = Object.fromEntries(Object.entries(secSpec).map(([k, sp]) => [k, buildSection(sp, col)]));
  const secNearB = Object.fromEntries(Object.entries(secSpec).map(([k, sp]) => [k, trains_buildSectionNear(sp, col, false)]));
  const secOpenB = Object.fromEntries(Object.entries(secSpec).map(([k, sp]) => [k, trains_buildSectionNear(sp, col, true)]));
  const geoSets = [secB, secNearB, secOpenB].map((set) => Object.fromEntries(Object.entries(set).map(([k, b]) => [k, b.geometry()])));
  let maxVerts = 0;
  for (const set of geoSets) for (const g of Object.values(set)) maxVerts += g.attributes.position.count;
  const trains = new THREE.BatchedMesh(SLOTS * TRAIN_SECTIONS.length, maxVerts, 0, trainMat);
  trains.name = 'transit-trains';
  trains.frustumCulled = false;   // instances move every frame; per-section culling still runs
  trains.sortObjects = false;
  trains.perObjectFrustumCulled = true;
  // LOD 0 far, 1 near, 2 near with the doors open: geometry id per section and LOD
  const lodGeo = geoSets.map((set) => Object.fromEntries(Object.entries(set).map(([k, g]) => [k, trains.addGeometry(g)])));
  const geoId = lodGeo[0];
  const NSEC = TRAIN_SECTIONS.length;
  const secLodGeo = TRAIN_SECTIONS.map((sec) => [lodGeo[0][sec.geo], lodGeo[1][sec.geo], lodGeo[2][sec.geo]]);
  const instLod = new Int8Array(SLOTS * NSEC);
  const white = new THREE.Color(1, 1, 1);
  for (let i = 0; i < SLOTS; i++) {
    for (const sec of TRAIN_SECTIONS) {
      const id = trains.addInstance(geoId[sec.geo]);
      trains.setColorAt(id, white);
      trains.setVisibleAt(id, false);
    }
  }

  // the shadow map draws every section far (half the near triangles; the near detail is small
  // against the shadow map's texels): swap to the far geometry around the shadow pass
  const trainsShadowBase = trains.onBeforeShadow;
  trains.onBeforeShadow = function (...args) {
    for (let id = 0; id < instLod.length; id++) if (instLod[id]) this.setGeometryIdAt(id, secLodGeo[id % NSEC][0]);
    trainsShadowBase.apply(this, args);
  };
  // the panes of the close sections: one more draw call, and only while a train is close
  const paneSets = [secNearB, secOpenB].map((set) => Object.fromEntries(Object.entries(set).map(([k, b]) => [k, b.panes.geometry()])));
  const panes = new THREE.BatchedMesh(SLOTS * NSEC, paneSets.reduce((a, set) => a + Object.values(set).reduce((n, g) => n + g.attributes.position.count, 0), 0), 0, trains_glass(trainMat.userData.uniforms));
  panes.name = 'transit-train-glass'; panes.frustumCulled = false; panes.sortObjects = false; panes.visible = false; panes.renderOrder = 7;
  const paneGeo = paneSets.map((set) => { const o = Object.fromEntries(Object.entries(set).map(([k, g]) => [k, panes.addGeometry(g)])); return TRAIN_SECTIONS.map((sec) => o[sec.geo]); });
  for (let i = 0; i < SLOTS * NSEC; i++) { panes.addInstance(paneGeo[0][i % NSEC]); panes.setColorAt(i, white); panes.setVisibleAt(i, false); }
  trains.onAfterShadow = function () {
    for (let id = 0; id < instLod.length; id++) if (instLod[id]) this.setGeometryIdAt(id, secLodGeo[id % NSEC][instLod[id]]);
  };

  const near = new TrackWiresNear(nearItems, material);
  group.add(maskMesh, signMesh, wires, trains, panes, near, prints.mesh()); // finish() adds the static batch and the glass

  // place one section: chainage of its middle, its length, direction of travel, and whether its
  // +x end (the cab of a cab section) faces forward or back
  const m4 = new THREE.Matrix4(), vx = new THREE.Vector3(), vy = new THREE.Vector3(), vz = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const tc = new THREE.Color();
  const trackPoint = (s, dir) => { const lat = dir * H(s); return P(s, lat, D.railTop); };
  const secMid = new Float32Array(3);
  /** m4 and secMid for a section whose ends stand at f (front) and b. */
  function stand(f, b, facing) {
    vx.set(f[0] - b[0], f[1] - b[1], f[2] - b[2]).normalize().multiplyScalar(facing);
    vy.copy(up).addScaledVector(vx, -vx.dot(up)).normalize();
    vz.crossVectors(vx, vy);
    secMid[0] = (f[0] + b[0]) / 2; secMid[1] = (f[1] + b[1]) / 2; secMid[2] = (f[2] + b[2]) / 2;
    m4.makeBasis(vx, vy, vz).setPosition(secMid[0], secMid[1], secMid[2]);
  }
  function placeSection(id, sc, len, dir, facing, carries, who) {
    stand(trackPoint(sc + (dir * len) / 2, dir), trackPoint(sc - (dir * len) / 2, dir), facing);
    trains.setMatrixAt(id, m4);
    // darker in the cut and the tunnel
    const k = sc < 0 ? Math.max(0.08, 0.7 + sc / 30) : 0.7 + 0.3 * Math.min(1, sc / D.cutLength);
    trains.setColorAt(id, tc.setRGB(k, carries, who));
    trains.setVisibleAt(id, true);
  }

  // ---- the train that waits on the storage track: placed once, shown at its hours, never of the timetable
  // (trainsAt() does not know it: signals and cars have nothing to do with it)
  const looks = createLooks(TRAIN_SECTIONS), storedLook = looks('in-5');
  const stored = { on: false, hour: NaN, mid: new Float32Array(NSEC * 3), boxes: [], x: 0, z: 0 };
  if (L.extras.length) {
    const on = alongTrack(L, L.extras[0], STORED.s), y = 0.004 - RAIL_DROP + D.railTop, pt = (d) => { const [x, z] = on(TRAIN_LENGTH / 2 - d); return [x, y, z]; }; // d: metres behind its front, which looks east
    TRAIN_SECTIONS.forEach((sec, k) => {
      const id = MAX_TRAINS * NSEC + k; stand(pt(sec.off - sec.len / 2), pt(sec.off + sec.len / 2), sec.facing); stored.mid.set(secMid, k * 3);
      trains.setMatrixAt(id, m4); panes.setMatrixAt(id, m4); tc.setRGB(DARK, storedLook.carries[k], storedLook.who[k]); trains.setColorAt(id, tc); panes.setColorAt(id, tc);
    });
    for (const [a, b] of [[0, T8_LENGTH], [T8_LENGTH + COUPLE, TRAIN_LENGTH]]) { const f = pt(a), e = pt(b); stored.boxes.push({ x: (f[0] + e[0]) / 2, z: (f[2] + e[2]) / 2, heading: Math.atan2(e[0] - f[0], e[2] - f[2]), hl: (b - a) / 2 }); }
    [stored.x, , stored.z] = pt(TRAIN_LENGTH / 2);
  }
  /** It comes and goes where nobody looks: far off, behind the camera, or when the hour jumps. */
  function storedTrain(ctx, near2) {
    const hour = ctx?.clock?.hours ?? NaN, want = stored.boxes.length > 0 && storedAt(hour), cam = ctx?.camera;
    if (want !== stored.on) {
      const jump = !(Math.abs(hour - stored.hour) < 0.3); let hidden = jump || !cam;
      if (!hidden) { const e = cam.matrixWorld.elements, dx = stored.x - e[12], dz = stored.z - e[14], d = Math.hypot(dx, dz); hidden = d > 450 || (d > 40 && dx * e[8] + dz * e[10] > 0.35 * d); } // (e[8], e[10]: backwards)
      if (hidden) stored.on = want;
    }
    stored.hour = hour;
    let close = 0;
    for (let k = 0; k < NSEC; k++) {
      const id = MAX_TRAINS * NSEC + k; let lod = 0;
      if (stored.on && cam) { const p = cam.position, dx = stored.mid[k * 3] - p.x, dy = stored.mid[k * 3 + 1] - p.y, dz = stored.mid[k * 3 + 2] - p.z; if (dx * dx + dy * dy + dz * dz < near2) lod = 1; }
      if (trains.getVisibleAt(id) !== stored.on) trains.setVisibleAt(id, stored.on);
      if (instLod[id] !== lod) { instLod[id] = lod; trains.setGeometryIdAt(id, secLodGeo[k][lod]); if (lod) panes.setGeometryIdAt(id, paneGeo[0][k]); }
      if (panes.getVisibleAt(id) !== (lod > 0)) panes.setVisibleAt(id, lod > 0);
      close += lod;
    }
    // nobody walks through it
    if (stored.on && ctx?.obstacles) for (let k = 0; k < stored.boxes.length; k++) { const b = stored.boxes[k]; ctx.obstacles.addBox(b.x, b.z, b.heading, b.hl, SW / 2, 0, 0, KIND.train, 0); }
    return close;
  }

  const state = { trains: [], stored };
  // ctx (optional): ctx.camera picks near or far geometry per section, ctx.clock.night lights the
  // lamps. Without it every section stays far and unlit, as before.
  function update(t, ctx = null) {
    const list = trainsAt(t, B_BRANCH_LINE);
    state.trains = list;
    const n = Math.min(MAX_TRAINS, list.length);
    const cam = ctx?.camera?.position;
    const detailFar = globalThis.window?.__sim?.quality?.preset?.detailFar ?? TRAINS_NEAR.fallbackDetailFar;
    const near2 = (detailFar * TRAINS_NEAR.share) ** 2;
    trainMat.userData.uniforms.uNight.value = ctx?.clock?.night ?? 0;
    let close = 0;
    for (let j = 0; j < MAX_TRAINS; j++) {
      const tr = j < n ? list[j] : null, look = tr ? looks(tr.id) : null;
      for (let k = 0; k < NSEC; k++) {
        const id = j * NSEC + k, sec = TRAIN_SECTIONS[k];
        const sc = tr ? tr.s + tr.dir * (TRAIN_LENGTH / 2 - sec.off) : 0;
        // deep in the tunnel or off the map: hidden
        if (!tr || sc < -55 || sc > L.outside - 40) { if (trains.getVisibleAt(id)) trains.setVisibleAt(id, false); if (panes.getVisibleAt(id)) panes.setVisibleAt(id, false); continue; }
        placeSection(id, sc, sec.len, tr.dir, sec.facing, look.carries[k], look.who[k]);
        let lod = 0;
        if (cam) {
          const dx = secMid[0] - cam.x, dy = secMid[1] - cam.y, dz = secMid[2] - cam.z;
          if (dx * dx + dy * dy + dz * dz < near2) lod = tr.dwelling ? 2 : 1;
        }
        if (instLod[id] !== lod) { instLod[id] = lod; trains.setGeometryIdAt(id, secLodGeo[k][lod]); if (lod) panes.setGeometryIdAt(id, paneGeo[lod - 1][k]); }
        if (lod) { panes.setMatrixAt(id, m4); panes.setColorAt(id, tc); close++; }
        if (panes.getVisibleAt(id) !== (lod > 0)) panes.setVisibleAt(id, lod > 0);
      }
    }
    close += storedTrain(ctx, near2);
    panes.visible = close > 0;
    prints.update(t, ctx);
  }

  const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  const trainTris = TRAIN_SECTIONS.reduce((a, sec) => a + secB[sec.geo].triangles, 0);
  const stats = {
    drawCalls: 7,
    near: near.stats,
    triangles: {
      static: 0, glass: 0, signs: tris(signGeo.geometry), mask: maskB.triangles,
      trainSections: Object.fromEntries(Object.entries(secB).map(([k, b]) => [k, b.triangles])),
      trainSectionsNear: Object.fromEntries(Object.entries(secNearB).map(([k, b]) => [k, b.triangles])),
      train: trainTris,
      trainNear: TRAIN_SECTIONS.reduce((a, sec) => a + secNearB[sec.geo].triangles, 0),
      trainNearOpen: TRAIN_SECTIONS.reduce((a, sec) => a + secOpenB[sec.geo].triangles, 0),
      trainsMax: SLOTS * trainTris,
    },
    wireSegments: wirePos.length / 6,
    poles: L.poles.length,
    fenceRuns: L.fences.length,
  };
  stats.stations = stations.stats; // stations wave 3
  Object.assign(api, { group, walls: L.walls.concat(stations.walls), finish, finishSteps, update, layout: L, stats, state, stationsNight: stations.setNight });
  return api;
}

/** Plain-text station name boards: one canvas atlas, one row per stop, white on dark green. */
const SIGN_SHADOW = 130; // m, as for cars
function buildSignGeometry(list) {
  const rows = STOPS.length, RW = 1024, RH = 160;
  const canvas = document.createElement('canvas');
  canvas.width = RW; canvas.height = RH * rows;
  const g = canvas.getContext('2d');
  g.fillStyle = '#' + TRANSIT_COLORS.signBoard.toString(16).padStart(6, '0');
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  STOPS.forEach((st, i) => {
    let size = 104;
    g.font = `700 ${size}px Helvetica, Arial, sans-serif`;
    while (g.measureText(st.sign).width > RW * 0.9 && size > 40) { size -= 4; g.font = `700 ${size}px Helvetica, Arial, sans-serif`; }
    g.fillText(st.sign, RW / 2, RH * i + RH / 2 + 4);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const pos = [], nor = [], uv = [];
  for (const sg of list) {
    const row = STOPS.findIndex((s) => s.id === sg.stop.id);
    const v0 = 1 - (row + 1) / rows, v1 = 1 - row / rows;
    const [a, b, c, d] = sg.corners; // a, b along the bottom edge; c, d along the top
    // two faces: one read from the track, one from behind. Each is wound counter-clockwise as its
    // viewer sees it, so the u = 0 corner is on that viewer's left and the text is not mirrored.
    for (const toward of [[-sg.n[0], -sg.n[1]], [sg.n[0], sg.n[1]]]) {
      const cross = (p, q2, r) => {
        const e1 = [q2[0] - p[0], q2[1] - p[1], q2[2] - p[2]], e2 = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
        return [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      };
      const n0 = cross(a, b, c);
      const ccw = n0[0] * toward[0] + n0[2] * toward[1] > 0;
      const order = ccw ? [a, b, c, d] : [b, a, d, c];
      const quad = order.map((p) => [p[0] + toward[0] * 0.04, p[1], p[2] + toward[1] * 0.04]);
      const uvs = [[0, v0], [1, v0], [1, v1], [0, v1]];
      for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...quad[k]); uv.push(...uvs[k]); }
      let n = cross(quad[0], quad[1], quad[2]);
      const l = Math.hypot(...n); n = n.map((v) => v / l);
      for (let k = 0; k < 6; k++) nor.push(...n);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeBoundingSphere();
  return { geometry, texture };
}

// ---- trains wave 3 ---------------------------------------------------------------------------
// Close-up rolling stock and the trains' night lights. Every section has two geometries in the
// trains' BatchedMesh: the plain far one (buildSection) and a near one (trains_buildSectionNear:
// trucks and wheels, bellows, framed windows, door leaves with windows, cab lamps, wipers,
// mirrors, coupler and anti-climber, roof boxes and a full pantograph whose head touches the
// contact wire), plus a near one with the platform-side doors open, used while the train dwells.
// update() picks one per section by its distance to the camera (TRAINS_NEAR), so the extra
// triangles are spent only near the camera and the draw call count is unchanged.
//
// Night: the trains' MeshLambertMaterial reads a per-vertex lamp code (aLamp, TRAINS_LAMP) and
// adds emission like the traffic's lamps (src/vehicles.js): headlights and marker lamps at the
// leading cab, tail lamps at the rear, the blank destination panels at both outer ends, and a
// warm interior glow through the passenger windows. uNight follows ctx.clock.night; a section in
// the tunnel or the cut (darkened by its instance colour) keeps its lights on by day too.
//
// The survey leaves the fronts, the belt line and the door colour NOT RESOLVED (02-vehicles.md):
// the fronts keep the plain forms and colour bands built before; every size added here is an
// ESTIMATE of a generic light-rail part (truck, wheel, coupler, pantograph, mirror), no maker's
// detail, no lettering, and the destination panel is blank.

/** Lamp codes in the aLamp attribute. */
const TRAINS_LAMP = { lamp: 1, tail: 2, sign: 3, interior: 4, cabin: 5, strip: 6, rider: 5.2, arm: 0.3 }; // cabin: what stands inside, in the light of the strips under the ceiling
/** Instance colour of a train that is switched off: no lamp burns and nobody is in it. Riders and the pantograph's arm have lamp codes of
 *  their own (rider, arm): the shader takes the riders away, and folds the arm down to the wire, which is lower before the tunnel. */
const DARK = 1.02;
/** Near/far switch, metres from the camera to a section's middle, as a share of the quality
 *  preset's building-detail distance (high 220 m -> 99 m; low 90 m -> 40 m). */
const TRAINS_NEAR = { share: 0.45, fallbackDetailFar: 220 };
const TRAINS_COLORS = {
  frame: 0x1d1f21,       // window and door rubber / frames, wiper arms
  pillar: 0xb7bbbe,      // window pillars, a shade under the body silver so they read
  sill: 0xaeb2b5,        // belt line and rain gutter strips (belt height NOT RESOLVED: at the sill)
  doorEdge: 0x4b5155,
  step: 0x8f9396,
  stanchion: 0xc9cbca,
  truck: 0x2a2c2e,
  wheel: 0x66696c,       // steel tread
  wheelFace: 0x3f4245,
  motor: 0x202224,
  equip: 0x34373a,
  bellowsRib: 0x1a1b1c,
  roofBox: 0xa9aeb1,
  roofGrille: 0x55595c,
  insulator: 0x7b2a22,   // generic glazed insulators, dark red-brown (ESTIMATE)
  panHead: 0x2e3032,
  carbon: 0x161617,
  lensOff: 0x9a9b95,     // an unlit headlamp lens
  tailOn: 0xff3322,
  tailOff: 0x5e1a15,
  signOff: 0x2c2e30,     // the coupled cabs' unlit destination panel
  mirror: 0x2b2d2f,
  floor: 0x4c4f52, wall: 0xc4c5c0, ceiling: 0xdcdcd6, bulkhead: 0x8d9294, seat: 0x37506b, seatBack: 0x2f455d, console: 0x33373a, cable: 0x17181a, lampStrip: 0xfff4e2,
  coupler: 0x3a3c3e,
  anticlimber: 0x3d4043,
};
/** Below the windows: [from, to, colour]. The high car is green down to its skirt, the low one keeps a light strip there (ESTIMATE, refs/survey/trolley-look.md). */
const LIVERY = { t7: [[0.45, 1.36, 'band'], [1.36, 1.45, 'body']], t8: [[0.45, 0.6, 'body'], [0.6, 1.36, 'band'], [1.36, 1.45, 'body']] };
const TRAINS_RGB = Object.fromEntries(Object.entries(TRAINS_COLORS).map(([k, v]) => [k, rgb(v)]));

/** Builder with a per-vertex lamp code: set `lamp` before drawing a part. */
/** Builder with a print code per vertex (src/trolley-look.js): set `code` before drawing what a wrap covers; print() draws a printed quad. */
class PrintBuilder extends Builder {
  constructor(place) { super(false); this.trk = null; this.code = 0; this.prints = []; this.corners = null; this.place = place; }
  tri(a, b, c, ca, cb = ca, cc = ca) {
    const n0 = this.pos.length;
    super.tri(a, b, c, ca, cb, cc);
    if (this.pos.length === n0) return;
    const skin = this.code && !this.corners && Math.abs(this.nor[n0 + 2]) > 0.7; // (upright sides only: no roof, no end wall)
    for (let i = n0, k = 0; i < this.pos.length; i += 3, k++) {
      if (this.corners) this.prints.push(this.corners[k][0], this.corners[k][1], this.code);
      else if (!skin) this.prints.push(0, 0, 0);
      else {
        // along the whole car: `behind` metres behind its front; the reader at its right side has the front on the right
        const { car, facing } = this.place, right = facing * (a[2] + b[2] + c[2]) > 0, share = (car.at - facing * this.pos[i]) / car.len;
        this.prints.push(right ? 1 - share : share, (this.pos[i + 1] - WRAP_Y[0]) / (WRAP_Y[1] - WRAP_Y[0]), this.code);
      }
    }
  }
  /** a b along the foot from the reader's left, c d back along the head. */
  print(code, a, b, c, d, col) {
    const was = this.code; this.code = code;
    this.corners = [[0, 0], [1, 0], [1, 1]]; this.tri(a, b, c, col); this.corners = [[0, 0], [1, 1], [0, 1]]; this.tri(a, c, d, col);
    this.corners = null; this.code = was;
  }
  geometry() { const g = super.geometry(); g.setAttribute('aPrint', new THREE.Float32BufferAttribute(this.prints, 3)); return g; }
}
/** A printed board on both flanks: x its middle, y0..y1, `out` of the wall; code for the train's right side, the left one's is `step` more. */
function trains_board(B, code, step, x, w, y0, y1, z, c) {
  for (const s of [-1, 1]) { const left = x - (s * w) / 2, right = x + (s * w) / 2; B.print(code + (B.place.facing * s > 0 ? 0 : step), [left, y0, s * z], [right, y0, s * z], [right, y1, s * z], [left, y1, s * z], c); }
}

class TrainsBuilder extends PrintBuilder {
  constructor(place) { super(place); this.lampArr = []; this.lamp = 0; this.panes = new PrintBuilder(place); }
  tri(a, b, c, ca, cb = ca, cc = ca) {
    const n0 = this.pos.length;
    super.tri(a, b, c, ca, cb, cc);
    for (let i = (this.pos.length - n0) / 3; i > 0; i--) this.lampArr.push(this.lamp);
  }
  geometry() {
    const g = super.geometry();
    g.setAttribute('aLamp', new THREE.Float32BufferAttribute(this.lampArr, 1));
    return g;
  }
}

/** Axis-aligned box, all six faces. */
function trains_box(B, xa, xb, ya, yb, za, zb, c) {
  B.quad([xa, ya, za], [xb, ya, za], [xb, yb, za], [xa, yb, za], c);
  B.quad([xa, ya, zb], [xb, ya, zb], [xb, yb, zb], [xa, yb, zb], c);
  B.quad([xa, yb, za], [xb, yb, za], [xb, yb, zb], [xa, yb, zb], c);
  B.quad([xa, ya, za], [xb, ya, za], [xb, ya, zb], [xa, ya, zb], c);
  B.quad([xb, ya, za], [xb, ya, zb], [xb, yb, zb], [xb, yb, za], c);
  B.quad([xa, ya, za], [xa, ya, zb], [xa, yb, zb], [xa, yb, za], c);
}
/** A strip raised `out` off the body side at z = sgn * zs: outer face, top, bottom (6 triangles). */
function trains_strip(B, xa, xb, ya, yb, sgn, zs, out, c) {
  const z0 = sgn * zs, z1 = sgn * (zs + out);
  B.quad([xa, ya, z1], [xb, ya, z1], [xb, yb, z1], [xa, yb, z1], c);
  B.quad([xa, yb, z0], [xb, yb, z0], [xb, yb, z1], [xa, yb, z1], c);
  B.quad([xa, ya, z0], [xb, ya, z0], [xb, ya, z1], [xa, ya, z1], c);
}
/** An upright strip raised off the body side: outer face and its two edges (6 triangles). */
function trains_post(B, xa, xb, ya, yb, sgn, zs, out, c) {
  const z0 = sgn * zs, z1 = sgn * (zs + out);
  B.quad([xa, ya, z1], [xb, ya, z1], [xb, yb, z1], [xa, yb, z1], c);
  B.quad([xa, ya, z0], [xa, ya, z1], [xa, yb, z1], [xa, yb, z0], c);
  B.quad([xb, ya, z0], [xb, ya, z1], [xb, yb, z1], [xb, yb, z0], c);
}
/** A lamp lens raised d off a front face at x: front, top and side faces (8 triangles). */
function trains_lamp(B, x, ya, yb, za, zb, d, c) {
  B.quad([x + d, ya, za], [x + d, ya, zb], [x + d, yb, zb], [x + d, yb, za], c);
  B.quad([x, yb, za], [x + d, yb, za], [x + d, yb, zb], [x, yb, zb], c);
  B.quad([x, ya, za], [x + d, ya, za], [x + d, yb, za], [x, yb, za], c);
  B.quad([x, ya, zb], [x + d, ya, zb], [x + d, yb, zb], [x, yb, zb], c);
}
/** A wheel: a `sides`-gon prism along z from za to zb (zb the outer face, which is capped), a
 *  flat edge at the bottom (y - r cos(PI / sides)) for an even `sides`. */
function trains_wheel(B, x, y, r, za, zb, sides, cRim, cFace) {
  const ring = [];
  for (let i = 0; i < sides; i++) { const a = (i / sides) * Math.PI * 2; ring.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
  for (let i = 0; i < sides; i++) {
    const [ax, ay] = ring[i], [bx, by] = ring[(i + 1) % sides];
    B.quad([ax, ay, za], [bx, by, za], [bx, by, zb], [ax, ay, zb], cRim);
  }
  for (let i = 1; i + 1 < sides; i++) B.tri([ring[0][0], ring[0][1], zb], [ring[i][0], ring[i][1], zb], [ring[i + 1][0], ring[i + 1][1], zb], cFace);
}

/**
 * A truck (bogie) centred at x: two axles, four wheels on the rails, side frames with axle boxes
 * outside the wheels, a motor block between the axles of a powered truck. Sizes ESTIMATE
 * (generic light-rail truck: wheel 0.66 m, wheelbase 1.9 m powered / 1.8 m trailer).
 */
function trains_truck(B, x, motor) {
  const R = TRAINS_RGB, r = 0.33, wb = motor ? 1.9 : 1.8, zw0 = 0.69, zw1 = 0.82;
  for (const ax of [x - wb / 2, x + wb / 2]) {
    for (const s of [-1, 1]) trains_wheel(B, ax, r * Math.cos(Math.PI / 6), r, s * zw0, s * zw1, 6, R.wheel, R.wheelFace); // flat edge on the rail
  }
  for (const s of [-1, 1]) {
    trains_box(B, x - wb / 2 - 0.42, x + wb / 2 + 0.42, 0.3, 0.5, s * 0.86, s * 0.97, R.truck); // side frame
    for (const ax of [x - wb / 2, x + wb / 2]) trains_post(B, ax - 0.14, ax + 0.14, 0.2, 0.46, s, 0.97, 0.05, R.equip); // axle boxes
  }
  if (motor) trains_box(B, x - 0.55, x + 0.55, 0.2, 0.44, -0.52, 0.52, R.motor);
  else trains_box(B, x - 0.12, x + 0.12, 0.3, 0.44, -0.86, 0.86, R.truck); // transom
}

/** Half a set of articulation bellows at the -x end (`sx` -1) or the +x end (`sx` 1): three folds, each two leaves that lean. */
function trains_bellows(B, xe, sx, hw, col) {
  const R = TRAINS_RGB, n = 3, w = ART / 2 / n, out = hw - 0.06, inn = hw - 0.17;
  let xa = xe, za = inn, ya = 3.03;
  for (let k = 0; k < n * 2; k++) {
    const crest = k % 2 === 0, xb = xe + (sx * w * (k + 1)) / 2, zb = crest ? out : inn, yb = crest ? 3.14 : 3.03, c = crest ? col.bellows : R.bellowsRib;
    for (const s of [-1, 1]) B.quad([xa, 0.5, s * za], [xb, 0.5, s * zb], [xb, yb, s * zb], [xa, ya, s * za], c);
    B.quad([xa, ya, -za], [xb, yb, -zb], [xb, yb, zb], [xa, ya, za], c);
    xa = xb; za = zb; ya = yb;
  }
  B.quad([xe, 0.5, -inn], [xe + (sx * ART) / 2, 0.5, -inn], [xe + (sx * ART) / 2, 0.5, inn], [xe, 0.5, inn], R.bellowsRib);
}

/** An upright block that narrows: half sizes hx0, hz0 at y0 and hx1, hz1 at y1; sides and top. */
function trains_taper(B, x, z, y0, y1, hx0, hz0, hx1, hz1, c) {
  const p = (i, j, up) => [x + i * (up ? hx1 : hx0), up ? y1 : y0, z + j * (up ? hz1 : hz0)], ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let k = 0; k < 4; k++) { const [a, b] = ring[k], [e, d] = ring[(k + 1) % 4]; B.quad(p(a, b, 0), p(e, d, 0), p(e, d, 1), p(a, b, 1), c); }
  B.quad(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1), c);
}
/** A round thing turned about the upright through x, z: rings [height, radius] from below. */
function trains_round(B, x, z, rings, c, n = 6) {
  const p = ([y, r], k) => [x + r * Math.cos((k / n) * Math.PI * 2), y, z + r * Math.sin((k / n) * Math.PI * 2)];
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n; k++) {
    if (rings[i + 1][1] > 0) B.quad(p(rings[i], k), p(rings[i], k + 1), p(rings[i + 1], k + 1), p(rings[i + 1], k), c);
    else if (k % 2 === 0) B.quad(p(rings[i], k), p(rings[i], k + 1), p(rings[i], k + 2), p(rings[i + 1], k), c);
  }
}
const TRAINS_CLOTHES = [0x2c3442, 0x6d2a2c, 0x3d4a3a, 0x8a8478, 0x22252b, 0x41607a, 0x9a6b3a, 0xa9a7a1].map((c) => rgb(c));
const TRAINS_SKIN = [0xe2b896, 0xc68e66, 0x8f5d3c, 0x5a3a28].map((c) => rgb(c)), TRAINS_HAIR = [0x17130f, 0x3a2617, 0x6b4a2a, 0x201c1a].map((c) => rgb(c));
/** Somebody in the car: seated with the floor of the car at `floor`, or standing. n picks the clothes. */
function trains_rider(B, x, z, floor, sits, n) {
  const was = B.lamp; B.lamp = TRAINS_LAMP.rider;
  const pick = (L, k) => L[Math.floor((((Math.sin(n * 12.9898 + k * 78.233) * 43758.5453) % 1) + 1) % 1 * L.length)], c = pick(TRAINS_CLOTHES, 1), skin = pick(TRAINS_SKIN, 2), hair = pick(TRAINS_HAIR, 3);
  const hip = floor + (sits ? 0.46 : 0.84), neck = hip + 0.52, legs = pick(TRAINS_CLOTHES, 4);
  if (sits) trains_taper(B, x + 0.2, z, hip - 0.03, hip + 0.12, 0.26, 0.17, 0.24, 0.16, legs); else trains_taper(B, x, z, floor, hip, 0.09, 0.13, 0.11, 0.17, legs);
  trains_taper(B, x, z, hip, neck, 0.13, 0.19, 0.1, 0.2, c); trains_taper(B, x, z, neck, neck + 0.05, 0.1, 0.2, 0.05, 0.06, c);
  trains_round(B, x + 0.012, z, [[neck + 0.04, 0.05], [neck + 0.14, 0.08], [neck + 0.24, 0.084]], skin);
  trains_round(B, x - 0.016, z, [[neck + 0.13, 0.074], [neck + 0.21, 0.094], [neck + 0.29, 0.076], [neck + 0.325, 0]], hair);
  B.lamp = was;
}
/** Who drives: high enough to be seen over the desk, in a light shirt, both hands on it. hip: the height of the seat. */
function trains_driver(B, x, z, hip) {
  const was = B.lamp, shirt = rgb(0xb9cbdc), skin = rgb(0xc98f68), hair = rgb(0x2a1c14), dark = rgb(0x2b3140); B.lamp = TRAINS_LAMP.rider;
  trains_taper(B, x, z, hip, hip + 0.4, 0.12, 0.17, 0.115, 0.215, shirt); trains_taper(B, x, z, hip + 0.4, hip + 0.52, 0.115, 0.215, 0.06, 0.07, shirt);
  trains_taper(B, x + 0.124, z, hip + 0.1, hip + 0.44, 0.005, 0.018, 0.005, 0.028, dark); // a tie
  for (const s of [-1, 1]) {
    B.beam([x, hip + 0.42, z + s * 0.235], [x + 0.1, hip + 0.17, z + s * 0.285], 0.09, 0.09, shirt, false); B.beam([x + 0.1, hip + 0.17, z + s * 0.285], [x + 0.36, hip + 0.22, z + s * 0.19], 0.075, 0.075, shirt, false);
    B.beam([x + 0.36, hip + 0.22, z + s * 0.19], [x + 0.45, hip + 0.22, z + s * 0.17], 0.06, 0.08, skin);
  }
  const n = hip + 0.52;
  trains_round(B, x + 0.01, z, [[n - 0.02, 0.055], [n + 0.06, 0.053]], skin, 8);
  trains_round(B, x + 0.02, z, [[n + 0.035, 0.03], [n + 0.075, 0.066], [n + 0.15, 0.08], [n + 0.215, 0.078], [n + 0.25, 0.05]], skin, 8);
  trains_round(B, x - 0.006, z, [[n + 0.09, 0.07], [n + 0.17, 0.092], [n + 0.24, 0.089], [n + 0.275, 0.055], [n + 0.285, 0]], hair, 8);
  B.quad([x + 0.098, n + 0.12, z - 0.012], [x + 0.098, n + 0.12, z + 0.012], [x + 0.093, n + 0.17, z + 0.008], [x + 0.093, n + 0.17, z - 0.008], skin); // the nose
  for (const s of [-1, 1]) B.quad([x + 0.0985, n + 0.165, z + s * 0.031 - 0.012], [x + 0.0985, n + 0.165, z + s * 0.031 + 0.012], [x + 0.0985, n + 0.178, z + s * 0.031 + 0.012], [x + 0.0985, n + 0.178, z + s * 0.031 - 0.012], hair);
  B.lamp = was;
}
/**
 * What one sees through the panes: floor, walls, ceiling with two strips of lamps, seats in pairs, poles and riders.
 * xa..xb: the room; doors: [from, to] of the doorways; seed: another crowd in every section.
 */
function trains_inside(B, xa, xb, doors, hw, seed, turn) {
  const R = TRAINS_RGB, W = TRAINS_LAMP, F = 0.5, C = 2.94, zi = hw - 0.05;
  B.lamp = W.cabin;
  B.quad([xa, F, -zi], [xb, F, -zi], [xb, F, zi], [xa, F, zi], R.floor);
  B.quad([xa, C, -0.95], [xb, C, -0.95], [xb, C, 0.95], [xa, C, 0.95], R.ceiling);
  let from = xa; const rows = [];
  for (const [a, b] of doors) { rows.push([from, a - 0.12]); from = b + 0.12; } rows.push([from, xb]);
  for (const s of [-1, 1]) {
    B.quad([xa, 2.57, s * zi], [xb, 2.57, s * zi], [xb, C, s * 0.95], [xa, C, s * 0.95], R.wall);
    for (const [a, b] of rows) if (b - a > 0.1) B.quad([a, F, s * zi], [b, F, s * zi], [b, 1.44, s * zi], [a, 1.44, s * zi], R.wall);
    B.lamp = W.strip; B.quad([xa + 0.2, C - 0.02, s * 0.5 - 0.09], [xb - 0.2, C - 0.02, s * 0.5 - 0.09], [xb - 0.2, C - 0.02, s * 0.5 + 0.09], [xa + 0.2, C - 0.02, s * 0.5 + 0.09], R.lampStrip); B.lamp = W.cabin;
    B.beam([xa + 0.1, 2.36, s * 0.42], [xb - 0.1, 2.36, s * 0.42], 0.035, 0.035, R.stanchion, false); // the rail one holds on to
  }
  const rnd = (k) => (((Math.sin(seed * 31.7 + k * 91.3) * 24634.6345) % 1) + 1) % 1;
  let k = 0;
  for (const [a, b] of rows) {
    const n = Math.floor((b - a) / 0.84); if (n < 1) continue;
    const pitch = (b - a) / n;
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const x = a + pitch * (i + 0.42), z = s * 0.86, back = x - turn * 0.24; k++;
      trains_taper(B, x, z, F + 0.3, F + 0.46, 0.2, 0.36, 0.22, 0.4, R.seat);
      B.quad([back, F + 0.42, z - 0.4], [back, F + 0.42, z + 0.4], [back - turn * 0.09, F + 1.04, z + 0.4], [back - turn * 0.09, F + 1.04, z - 0.4], R.seatBack);
      if (rnd(k) < 0.42) trains_rider(B, x - turn * 0.06, z + s * 0.17, F, true, seed * 20 + k);
      if (rnd(k + 50) < 0.12) trains_rider(B, x - turn * 0.06, z - s * 0.2, F, true, seed * 20 + k + 9);
    }
    for (const x of [a, b]) if (x > xa + 0.3 && x < xb - 0.3) for (const s of [-1, 1]) B.post(x, F, s * 0.44, C, 0.02, 4, R.stanchion);
  }
  for (const [a, b] of doors) for (const s of [-1, 1]) if (rnd(k++) < 0.6) trains_rider(B, (a + b) / 2 + (rnd(k) - 0.5) * 0.7, s * (0.25 + 0.4 * rnd(k + 3)), F, false, seed * 20 + k);
  B.lamp = 0;
}

/**
 * Single-arm pantograph on a base frame on four insulators, raised so the top of its collector
 * head is at the contact wire (DIMS.wireHeight above the rail; the section's y = 0 is the rail).
 * Sizes ESTIMATE.
 */
function trains_pantograph(B, px, col) {
  const R = TRAINS_RGB, base = 3.25, top = DIMS.wireHeight;
  for (const x of [px - 0.6, px + 0.6]) for (const z of [-0.45, 0.45]) B.post(x, base, z, base + 0.16, 0.06, 4, R.insulator);
  const yf = base + 0.16;
  for (const z of [-0.5, 0.5]) trains_box(B, px - 0.75, px + 0.75, yf, yf + 0.07, z - 0.04, z + 0.04, col.pantograph);
  for (const x of [px - 0.7, px + 0.7]) trains_box(B, x - 0.04, x + 0.04, yf, yf + 0.07, -0.5, 0.5, col.pantograph);
  // lower arm: a pivoting frame from the base to the knee, narrowing
  const piv = [px + 0.55, yf + 0.1], knee = [px - 0.78, top - 0.92], head = [px + 0.05, top - 0.12];
  for (const z of [-0.32, 0.32]) B.beam([piv[0], piv[1], z], [knee[0], knee[1], z * 0.3], 0.06, 0.06, col.pantograph);
  B.beam([piv[0], piv[1], -0.34], [piv[0], piv[1], 0.34], 0.07, 0.07, col.pantograph);
  // the damper / push rod beside it
  B.beam([px + 0.25, yf + 0.08, 0], [px - 0.32, knee[1] - 0.45, 0], 0.035, 0.035, R.panHead);
  // upper arm: knee to head
  B.beam([knee[0], knee[1], -0.1], [head[0], head[1], -0.03], 0.05, 0.05, col.pantograph);
  B.beam([knee[0], knee[1], 0.1], [head[0], head[1], 0.03], 0.05, 0.05, col.pantograph);
  B.beam([knee[0], knee[1], -0.12], [knee[0], knee[1], 0.12], 0.08, 0.08, col.pantograph);
  // head: two collector strips (carbon on top, top face at the wire), horns curving down at the
  // ends, a cross frame down to the upper arm
  for (const dx of [-0.13, 0.13]) {
    const x = head[0] + dx;
    trains_box(B, x - 0.03, x + 0.03, top - 0.07, top, -0.62, 0.62, R.carbon);
    for (const s of [-1, 1]) B.beam([x, top - 0.045, s * 0.62], [x, top - 0.16, s * 0.92], 0.035, 0.035, R.panHead, false);
  }
  for (const z of [-0.35, 0.35]) B.beam([head[0] - 0.13, top - 0.07, z], [head[0] + 0.13, top - 0.07, z], 0.04, 0.04, R.panHead, false);
  B.beam([head[0], head[1], 0], [head[0], top - 0.07, -0.35], 0.03, 0.03, R.panHead, false);
  B.beam([head[0], head[1], 0], [head[0], top - 0.07, 0.35], 0.03, 0.03, R.panHead, false);
}

/**
 * The near version of a section, same frame and arguments as buildSection, plus:
 *   role      'head' (the train's leading cab: headlights), 'tail' (the rear cab: tail lamps),
 *             'coupled' (a cab coupled to the other car: dark) or null (no cab)
 *   facing    1 / -1 as in TRAIN_SECTIONS: the platform (right-hand) side is +z when 1, -z when -1
 *   trucks    [{ x, motor }] in section metres
 *   clear     [x]: keep the underframe clear here too (the next section's truck reaches under)
 *   open      draw the platform-side doors open
 * The panes are holes in it: B.panes has their glass, faces outward, for a second mesh (trains_glass()).
 */
function trains_buildSectionNear({ len, cab, pantograph, doors, role = null, facing = 1, car, panel = null, trucks = [], clear = [] }, col, open = false) {
  const B = new TrainsBuilder({ car, facing }), R = TRAINS_RGB, W = TRAINS_LAMP;
  const x0 = -len / 2, x1 = len / 2, hw = SW / 2;
  const t8 = cab === 't8';
  const xc = cab ? x1 - (t8 ? 1.0 : 0.6) : x1;    // where the straight body ends
  const rake = cab ? (t8 ? 0.18 : 0.06) : 0;
  const nw = cab ? hw * (t8 ? 0.8 : 0.9) : hw;
  const lean = (y) => (y > 1.45 ? (y - 1.45) * rake : 0);
  const openSide = facing, pane = (sgn, a, b, c, d) => (sgn > 0 ? B.panes.quad(a, b, c, d, col.glass) : B.panes.quad(d, c, b, a, col.glass)); // a b along +x at the foot, c d back at the head
  // the body profile, +z half, bottom to top: [z share 0, y0, z share 1, y1, colour, glass]
  const PROF = [
    ...LIVERY[car.type].map(([a, b, c]) => [1, a, 1, b, col[c], 0]),
    [1, 1.45, 1, 2.55, col.windows, 1], [1, 2.55, 1, 3.07, col.body, 0], [1, 3.07, 0.86, 3.25, col.body, 0],
    [0.86, 3.25, 0, 3.25, col.body, 0],
  ];
  const doorSpan = doors.map((d) => { const xd = x0 + len * d.at; return [xd - d.w / 2, xd + d.w / 2, d]; });

  // ---- straight body: each side in runs that skip the open doorways
  const ends = cab ? [x0, xc] : [x0, x1];
  for (const sgn of [-1, 1]) {
    const gaps = open && sgn === openSide ? doorSpan.map(([a, b]) => [a, b]) : [];
    const runs = [];
    let xa = ends[0];
    for (const [a, b] of gaps) { runs.push([xa, a]); xa = b; }
    runs.push([xa, ends[1]]);
    for (const [z0, y0, z1, y1, c, glass] of PROF) {
      if (glass) continue;
      const pa = (x) => [x, y0, sgn * z0 * hw], pb = (x) => [x, y1, sgn * z1 * hw];
      B.code = y0 < 3 ? 1 : 0;
      if (y0 >= 2.5 || z0 < 1) { B.quad(pa(ends[0]), pa(ends[1]), pb(ends[1]), pb(ends[0]), c); continue; }
      for (const [ra, rb] of runs) B.quad(pa(ra), pa(rb), pb(rb), pb(ra), c);
      if (y1 > 2.5) for (const [ga, gb] of gaps) B.quad([ga, 2.5, sgn * hw], [gb, 2.5, sgn * hw], [gb, y1, sgn * hw], [ga, y1, sgn * hw], c);
    }
  }
  B.code = 0;
  const inner = cab ? xc - (t8 ? 0.75 : 0.85) : x1 - 0.06; // the wall behind the driver
  trains_inside(B, x0 + 0.06, inner, doorSpan, hw, len * 3.1 + (role?.length ?? 0) * 1.7 + (pantograph ? 5 : 0), cab ? 1 : facing);
  // floor underside
  B.quad([ends[0], 0.45, -hw], [ends[1], 0.45, -hw], [ends[1], 0.45, hw], [ends[0], 0.45, hw], col.under);
  // the articulated end(s): an end wall (the bellows cover most of it)
  const endWall = (x) => {
    B.quad([x, 0.45, -hw], [x, 0.45, hw], [x, 3.07, hw], [x, 3.07, -hw], col.body);
    B.quad([x, 3.07, -hw], [x, 3.07, hw], [x, 3.25, 0.86 * hw], [x, 3.25, -0.86 * hw], col.body);
  };
  endWall(x0);
  if (!cab) endWall(x1);

  // ---- cab nose: lofted from the full profile at xc to the narrowed, raked one at the front
  if (cab) {
    const xf = x1;
    for (const sgn of [-1, 1]) {
      for (const [z0, y0, z1, y1, c, glass] of PROF) {
        const at = (t, y, z) => [xc + (xf - lean(y) - xc) * t, y, sgn * z * (hw + (nw - hw) * t)];
        if (!glass) { B.quad(at(0, y0, z0), at(1, y0, z0), at(1, y1, z1), at(0, y1, z1), c); continue; }
        for (const [t0, t1] of [[0, 0.08], [0.84, 1]]) B.quad(at(t0, y0, 1), at(t1, y0, 1), at(t1, y1, 1), at(t0, y1, 1), col.body);
        pane(sgn, at(0.08, y0, 1), at(0.84, y0, 1), at(0.84, y1, 1), at(0.08, y1, 1));
      }
    }
    B.quad([xc, 0.45, -hw], [xf, 0.45, -nw], [xf, 0.45, nw], [xc, 0.45, hw], col.under);
    // front face, band by band (the window band is the windscreen)
    for (const [z0, y0, z1, y1, c, glass] of PROF) {
      if (z0 < 1) continue;
      if (glass) { pane(1, [xf - lean(y0), y0, nw], [xf - lean(y0), y0, -nw], [xf - lean(y1), y1, -nw], [xf - lean(y1), y1, nw]); continue; }
      B.quad([xf - lean(y0), y0, -z0 * nw], [xf - lean(y0), y0, z0 * nw], [xf - lean(y1), y1, z1 * nw], [xf - lean(y1), y1, -z1 * nw], c);
    }
    // the driver's place: a wall behind it, the desk, and who drives
    B.lamp = W.cabin;
    B.quad([inner, 0.5, -hw + 0.05], [inner, 0.5, hw - 0.05], [inner, 2.94, hw - 0.05], [inner, 2.94, -hw + 0.05], R.bulkhead);
    B.quad([inner, 0.5, -hw + 0.05], [xf - 0.05, 0.5, -nw + 0.05], [xf - 0.05, 0.5, nw - 0.05], [inner, 0.5, hw - 0.05], R.floor); B.quad([inner, 2.94, -0.95], [xf - 0.3, 2.94, -0.9], [xf - 0.3, 2.94, 0.9], [inner, 2.94, 0.95], R.ceiling);
    trains_taper(B, xf - 0.32, 0, 0.5, 1.38, 0.28, nw - 0.12, 0.2, nw - 0.14, R.console);
    if (role === 'head') { trains_taper(B, xf - 1.0, 0.1, 0.5, 1.16, 0.2, 0.22, 0.22, 0.25, R.seatBack); trains_driver(B, xf - 0.95, 0.1, 1.2); }
    B.lamp = 0;
    const fx = (y, d = 0) => xf - lean(y) + d; // a point on the front face, d proud of it
    const fq = (za, zb, ya, yb, d, c) => B.quad([fx(ya, d), ya, za], [fx(ya, d), ya, zb], [fx(yb, d), yb, zb], [fx(yb, d), yb, za], c);
    // windscreen frame: corner posts in body colour, rubber surround, wipers parked low
    for (const s of [-1, 1]) {
      fq(s * nw, s * (nw - 0.13), 1.45, 2.55, 0.006, t8 ? R.frame : col.body);
      fq(s * (nw - 0.13), s * (nw - 0.17), 1.5, 2.5, 0.008, R.frame);
    }
    fq(-nw + 0.13, nw - 0.13, 1.45, 1.5, 0.008, R.frame);
    fq(-nw + 0.13, nw - 0.13, 2.5, 2.55, 0.008, R.frame);
    if (!t8) fq(-0.06, 0.06, 1.45, 2.55, 0.01, col.body); // the two-piece screen's mullion
    const outer = role === 'head' || role === 'tail';
    if (outer) for (const zp of t8 ? [-0.55, 0.25] : [-0.6, 0.35]) {
      const y0 = 1.56, y1 = 1.9, z1 = zp + 0.62;
      B.beam([fx(y0, 0.02), y0, zp], [fx(y1, 0.02), y1, z1], 0.025, 0.02, R.frame, false);
    }
    // the low car's screen and sign are one dark face
    if (t8) fq(-nw + 0.02, nw - 0.02, 2.55, 2.98, 0.004, R.frame);
    B.print(8, [fx(1.1, 0.012), 1.1, 0.21], [fx(1.1, 0.012), 1.1, -0.21], [fx(1.27, 0.012), 1.27, -0.21], [fx(1.27, 0.012), 1.27, 0.21], col.band);
    // destination panel in a dark frame, lit at the outer ends
    fq(-0.82, 0.82, 2.58, 2.94, 0.01, R.frame);
    B.lamp = outer ? W.sign : 0;
    if (outer) B.print(7, [fx(2.64, 0.02), 2.64, 0.74], [fx(2.64, 0.02), 2.64, -0.74], [fx(2.88, 0.02), 2.88, -0.74], [fx(2.88, 0.02), 2.88, 0.74], R.signOff); else fq(-0.75, 0.75, 2.62, 2.9, 0.02, R.signOff);
    B.lamp = 0;
    // marker lamps either side of the panel: white at the head, red at the tail
    if (outer) for (const s of [-1, 1]) {
      B.lamp = role === 'head' ? W.lamp : W.tail;
      const zm = s * Math.min(0.97, nw - 0.1), y = 2.76;
      trains_lamp(B, fx(y), y - 0.055, y + 0.055, zm - 0.055, zm + 0.055, 0.03, role === 'head' ? col.headlight : R.tailOn);
    }
    B.lamp = 0;
    // red accent low on the front; headlamps and, outboard of them, tail lamps
    fq(-nw + 0.1, nw - 0.1, 0.55, 0.8, 0.008, col.endAccent);
    for (const s of [-1, 1]) {
      const zh = s * (nw - 0.38), zt = s * (nw - 0.1);
      if (!outer) { fq(zh - 0.17, zh + 0.17, 0.84, 0.97, 0.012, R.lensOff); fq(zt - 0.07, zt + 0.07, 0.84, 0.97, 0.012, R.tailOff); continue; }
      fq(zh - 0.2, zh + 0.2, 0.82, 0.99, 0.01, R.frame);
      B.lamp = role === 'head' ? W.lamp : 0;
      trains_lamp(B, xf, 0.84, 0.97, zh - 0.17, zh + 0.17, 0.04, role === 'head' ? col.headlight : R.lensOff);
      B.lamp = role === 'tail' ? W.tail : 0;
      trains_lamp(B, xf, 0.84, 0.97, zt - 0.07, zt + 0.07, 0.035, role === 'tail' ? R.tailOn : R.tailOff);
      B.lamp = 0;
    }
    // anti-climber across the front over the accent, and the coupler under it: the coupled ends'
    // couplers meet in the middle of the gap between the cars
    trains_box(B, xf - 0.02, xf + 0.1, 0.6, 0.74, -nw + 0.2, nw - 0.2, R.anticlimber);
    for (const y of [0.635, 0.67, 0.705]) B.quad([xf + 0.102, y - 0.007, -nw + 0.2], [xf + 0.102, y - 0.007, nw - 0.2], [xf + 0.102, y + 0.007, nw - 0.2], [xf + 0.102, y + 0.007, -nw + 0.2], R.frame);
    const reach = role === 'coupled' ? COUPLE / 2 : 0.34;
    trains_box(B, xf - 0.3, xf + reach - 0.14, 0.42, 0.54, -0.07, 0.07, R.coupler);
    trains_box(B, xf + reach - 0.14, xf + reach, 0.38, 0.58, -0.15, 0.15, R.coupler);
    if (role === 'coupled') for (const s of [-1, 1]) { // cables that hang between the cars; each car brings half
      let p = [xf, 0.92, s * 0.42]; for (const [d, y] of [[0.14, 0.62], [0.3, 0.44], [reach, 0.38]]) { const e = [xf + d, y, s * (0.42 + 0.05 * d)]; B.beam(p, e, 0.045, 0.045, R.cable, false); p = e; }
    }
    // mirrors at the outer ends (folded away on the coupled cabs). ESTIMATE
    if (outer) {
      for (const s of [-1, 1]) {
        const xm = xf - 0.5, zb = s * (hw + (nw - hw) * (xm - xc) / (xf - xc));
        B.beam([xm, 2.25, zb], [xm + 0.12, 2.3, s * (hw + 0.24)], 0.04, 0.04, R.mirror, false);
        trains_box(B, xm + 0.08, xm + 0.14, 2.12, 2.46, s * (hw + 0.16), s * (hw + 0.34), R.mirror);
      }
    }
    // nose roof: a low cab-equipment hood
    trains_box(B, xc - 1.0, xc - 0.1, 3.25, 3.36, -0.6, 0.6, R.roofBox);
  }

  // ---- side detail along the straight body: belt line, window pillars and frames, gutter
  const sx0 = ends[0] + 0.12, sx1 = cab ? xc : ends[1] - 0.12;
  const free = [];
  let fa = sx0;
  for (const [a, b] of doorSpan) { free.push([fa, a - 0.08]); fa = b + 0.08; }
  free.push([fa, sx1]);
  if (panel) { // an advertisement in a thin frame, folded away where there is none
    const [w, h] = panel.size, y0 = PANEL.y - h / 2, e = PANEL.rim;
    trains_board(B, 5, 1, panel.x, w + 2 * e, y0 - e, y0 + h + e, hw + PANEL.out * 0.6, R.pillar);
    trains_board(B, 3, 1, panel.x, w, y0, y0 + h, hw + PANEL.out, R.pillar);
  }
  if (cab) { // where to, over the windows beside the door; the car's number at the cab
    const x = doorSpan[0][0] - 0.9;
    trains_board(B, 0, 0, x, 1.34, 2.63, 2.9, hw + 0.008, R.frame); trains_board(B, 7, 0, x, 1.26, 2.66, 2.87, hw + 0.012, R.signOff);
    trains_board(B, 9, 0, xc - 0.36, 0.4, 2.68, 2.84, hw + 0.006, col.body);
  }
  for (const sgn of [-1, 1]) {
    for (const [a, b] of free) {
      if (b - a < 0.2) continue;
      B.code = B.panes.code = 1;
      trains_strip(B, a, b, 1.41, 1.47, sgn, hw, 0.025, R.sill);
      trains_strip(B, a, b, 2.53, 2.58, sgn, hw, 0.012, R.frame);
      const n = Math.max(1, Math.round((b - a) / 1.45));
      pane(sgn, [a, 1.45, sgn * hw], [b, 1.45, sgn * hw], [b, 2.55, sgn * hw], [a, 2.55, sgn * hw]);
      trains_strip(B, a, b, 2.2, 2.235, sgn, hw, 0.01, R.frame); // the bar under the small upper panes
      for (let i = 0; i <= n; i++) {
        const x = a + ((b - a) * i) / n, w = i === 0 || i === n ? 0.09 : 0.065;
        trains_post(B, Math.max(a, x - w), Math.min(b, x + w), 1.47, 2.53, sgn, hw, 0.014, R.pillar);
      }
      B.code = B.panes.code = 0;
    }
    trains_strip(B, ends[0] + 0.05, (cab ? xc : ends[1]) - 0.05, 3.02, 3.07, sgn, hw, 0.02, R.sill);
  }

  // ---- doors, both sides (positions ESTIMATE): frame, leaves with windows; open on the platform side
  for (const [da, db, d] of doorSpan) {
    const ya = 0.47, yb = 2.5, w = db - da;
    for (const sgn of [-1, 1]) {
      const isOpen = open && sgn === openSide, z = sgn * (hw + 0.012), zw = sgn * (hw + 0.018);
      trains_post(B, da - 0.06, da, ya, yb + 0.05, sgn, hw, 0.02, R.frame);
      trains_post(B, db, db + 0.06, ya, yb + 0.05, sgn, hw, 0.02, R.frame);
      trains_strip(B, da, db, yb, yb + 0.05, sgn, hw, 0.02, R.frame);
      const leaf = (xa, xb, zl, c) => {
        const q4 = (a, b, y0, y1) => B.quad([a, y0, zl], [b, y0, zl], [b, y1, zl], [a, y1, zl], c), g0 = xa + 0.08, g1 = xb - 0.08;
        B.code = B.panes.code = 1; q4(xa, xb, ya, 1.2); q4(xa, xb, 2.32, yb); q4(xa, g0, 1.2, 2.32); q4(g1, xb, 1.2, 2.32);
        pane(sgn, [g0, 1.2, zl], [g1, 1.2, zl], [g1, 2.32, zl], [g0, 2.32, zl]); B.code = B.panes.code = 0;
      };
      if (!isOpen) {
        if (d.fold) for (let i = 0; i < 4; i++) leaf(da + (w * i) / 4, da + (w * (i + 1)) / 4, z, i % 2 ? col.doorFold : col.door);
        else {
          leaf(da, da + w / 2, z, col.door); leaf(da + w / 2, db, z, col.door);
          B.quad([da + w / 2 - 0.015, ya, zw + sgn * 0.002], [da + w / 2 + 0.015, ya, zw + sgn * 0.002], [da + w / 2 + 0.015, yb, zw + sgn * 0.002], [da + w / 2 - 0.015, yb, zw + sgn * 0.002], R.frame);
        }
        continue;
      }
      // open: the reveals and the step
      const zi = sgn * (hw - 0.09), zo = sgn * hw;
      B.quad([da, ya, zi], [da, ya, zo], [da, yb, zo], [da, yb, zi], R.doorEdge);
      B.quad([db, ya, zi], [db, ya, zo], [db, yb, zo], [db, yb, zi], R.doorEdge);
      B.quad([da, yb, zi], [db, yb, zi], [db, yb, zo], [da, yb, zo], R.doorEdge);
      B.quad([da, ya, zi], [db, ya, zi], [db, ya, zo + sgn * 0.02], [da, ya, zo + sgn * 0.02], R.step);
      B.post((da + db) / 2, ya, sgn * (hw - 0.14), yb, 0.022, 4, R.stanchion); // grab pole in the doorway (ESTIMATE)
      if (d.fold) {
        // the leaves fold outward in pairs and stand at the jambs (kept short: 0.26 m out)
        for (const [xj, k] of [[da, 1], [db, -1]]) {
          const xm = xj + k * 0.09, zm = sgn * (hw + 0.26);
          B.quad([xj + k * 0.015, ya + 0.08, zo], [xm, ya + 0.08, zm], [xm, yb - 0.04, zm], [xj + k * 0.015, yb - 0.04, zo], col.door);
          B.quad([xm, ya + 0.08, zm], [xj + k * 0.17, ya + 0.08, zo], [xj + k * 0.17, yb - 0.04, zo], [xm, yb - 0.04, zm], col.doorFold);
        }
      } else {
        // the plug leaves step out and slide back along the body, one each way
        const zl = sgn * (hw + 0.07);
        leaf(da - w / 2 + 0.02, da + 0.02, zl, col.door);
        leaf(db - 0.02, db + w / 2 - 0.02, zl, col.door);
      }
    }
  }

  // ---- under the body: trucks, equipment boxes
  for (const t of trucks) trains_truck(B, t.x, t.motor);
  const kept = [...trucks.map((t) => t.x), ...clear].map((x) => [x - 1.45, x + 1.45]);
  const eqA = ends[0] + 0.35, eqB = (cab ? xc : ends[1]) - 0.35;
  let ea = eqA;
  for (const [a, b] of [...kept].sort((p, q2) => p[0] - q2[0])) {
    if (a - ea > 0.6) trains_box(B, ea, a, 0.24, 0.45, -0.85, 0.85, R.equip);
    ea = Math.max(ea, b);
  }
  if (eqB - ea > 0.6) trains_box(B, ea, eqB, 0.24, 0.45, -0.85, 0.85, R.equip);

  // ---- articulation bellows: half at each articulated end
  trains_bellows(B, x0, -1, hw, col);
  if (!cab) trains_bellows(B, x1, 1, hw, col);

  // ---- roof: air-conditioning unit with grilles, an equipment box, the pantograph
  const acA = x0 + 1.2, acB = x0 + 1.2 + Math.min(4.4, len * 0.42);
  if (cab) {
    trains_box(B, acA, acB, 3.25, 3.5, -0.8, 0.8, col.roofGear);
    trains_box(B, acA + 0.15, acB - 0.15, 3.5, 3.58, -0.62, 0.62, R.roofBox);
    for (const k of [0.25, 0.62]) {
      const gx = acA + (acB - acA) * k;
      B.quad([gx - 0.5, 3.585, -0.5], [gx + 0.5, 3.585, -0.5], [gx + 0.5, 3.585, 0.5], [gx - 0.5, 3.585, 0.5], R.roofGrille);
    }
    if (pantograph) { B.lamp = W.arm; trains_pantograph(B, x1 - 3.2, col); B.lamp = 0; }
    else trains_box(B, x1 - 3.9, x1 - 2.3, 3.25, 3.45, -0.55, 0.55, R.roofBox);
  } else {
    trains_box(B, -1.0, 1.0, 3.25, 3.42, -0.55, 0.55, R.roofBox);
  }
  return B;
}
/** The corners of a lit panel, for uvq; litFace(): two tubes behind frosted plastic, dimmer and warmer along the rim, and never so bright that it is a white hole. */
const LIT_FACE = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
function litFace(m) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aTrack; varying vec2 vFace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace = aTrack.xy;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFace;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nvec2 face = 1.0 - pow(min(abs(vFace), 1.0), vec2(3.0)); float tubes = abs(vFace.x) - 0.42; diffuseColor.rgb *= mix(vec3(0.24, 0.155, 0.085), vec3(0.74, 0.70, 0.62), face.x * face.y * (0.66 + 0.34 * exp(-14.0 * tubes * tubes)));');
  };
  m.customProgramCacheKey = () => 'transit-lit-face';
}
/**
 * The trains' material: MeshLambertMaterial with vertex colours, double-sided as before, plus the
 * lamp emission (see TRAINS_LAMP). uniforms.uNight: 0 day .. 1 night (ctx.clock.night).
 */
function trains_material(L) {
  const o = L.at(0, {}), W = DIMS.wireDrop, f = (v) => v.toFixed(5), low = 3.41; // low: where the pantograph's arm begins
  const uniforms = { uNight: { value: 0 } };
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    printsInto(sh);
    sh.uniforms.uNight = uniforms.uNight; Object.assign(sh.uniforms, skyUniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aLamp;
uniform float uNight;
varying vec3 vTrainE;
varying float vTrainIn; varying float vTrainY;`)
      .replace('#include <color_vertex>', `#include <color_vertex>
vTrainE = vec3(0.0); vTrainIn = step(4.5, aLamp); vTrainY = position.y;
float tLit = uNight;
#ifdef USE_BATCHING_COLOR
  float tKind = getBatchingColor(getIndirectIndex(gl_DrawID)).r, tOff = step(1.01, tKind);
  tLit = max(tLit, smoothstep(0.7, 0.45, tKind)); // tunnel, deep cut
#else
  float tOff = 0.0;
#endif
#ifdef USE_COLOR
if (aLamp > 0.5 && aLamp < 1.5) vTrainE = color.rgb * (0.18 + 1.9 * tLit);        // head and marker lamps
else if (aLamp > 1.5 && aLamp < 2.5) vTrainE = color.rgb * (0.1 + 1.4 * tLit);    // tail lamps
else if (aLamp > 2.5 && aLamp < 3.5) vTrainE = color.rgb * (0.12 + 0.8 * tLit);   // destination panel
else if (aLamp > 5.5) vTrainE = color.rgb * (0.75 + 0.45 * tLit);                 // the strips under the ceiling
else if (aLamp > 4.5) vTrainE = color.rgb * vec3(1.0, 0.93, 0.81) * (0.16 + 0.62 * tLit); // what they light
else if (aLamp > 3.5) vTrainE = vec3(1.0, 0.82, 0.56) * (0.3 + 0.32 * clamp((position.y - 1.2) / 1.3, 0.0, 1.0)) * tLit; // interior glow, brighter toward the ceiling lights
vTrainE *= 1.0 - tOff;
#endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
if (tOff > 0.5 && aLamp > 5.1 && aLamp < 5.3) transformed = vec3(0.0, 0.6, 0.0); // nobody rides a train that is put away
#ifdef USE_BATCHING
if (aLamp > 0.2 && aLamp < 0.4) {
  float down = clamp((${f(W.from)} - dot((batchingMatrix * vec4(position, 1.0)).xz - vec2(${f(o.x)}, ${f(o.z)}), vec2(${f(o.tx)}, ${f(o.tz)}))) / ${f(W.from - W.to)}, 0.0, 1.0);
  transformed.y = ${f(low)} + (max(position.y, ${f(low)}) - ${f(low)}) * mix(1.0, ${f((W.contact - low) / (DIMS.wireHeight - low))}, down) + min(position.y - ${f(low)}, 0.0);
}
#endif`)
      // Riders and seats sit a hand behind the side one looks at. Of a face seen edge-on the depth is not exact enough for that, and
      // single pixels of it came through the closed side: what is inside on the near side counts as farther away, by the window most (so its order from the aisle to the window stays).
      .replace('#include <project_vertex>', `#include <project_vertex>
#ifdef USE_BATCHING
if (aLamp > 4.5) {
  mat4 car = modelMatrix * batchingMatrix; float eyeZ = dot(car[2].xyz, cameraPosition - car[3].xyz), back = 0.6 * smoothstep(0.3, 0.9, sign(eyeZ) * position.z);
  if (abs(eyeZ) > 1.33 && back > 0.0) { vec4 q = projectionMatrix * vec4(mvPosition.xyz * (1.0 + back / length(mvPosition.xyz)), 1.0); gl_Position.z = q.z / q.w * gl_Position.w; }
}
#endif`)
      .replace('#include <shadowmap_vertex>', FACING);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vTrainE; varying float vTrainIn; varying float vTrainY; uniform float uNight;
${SKY_GLSL}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += vTrainE;
if (vTrainIn < 0.5) diffuseColor.rgb *= mix(vec3(1.0), vec3(0.74, 0.70, 0.64), smoothstep(1.0, 0.4, vTrainY)); // brake dust and road spray low down`)
      // the lacquer of the painted sides: at a slant it mirrors the sky, after dark the lamps of the platform and the street
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
if (vTrainIn < 0.5) {
  vec3 E = lookFromEye(vViewPosition), V = normalize(E), n = normalize((vec4(normal, 0.0) * viewMatrix).xyz), R = reflect(V, n);
  float edge = 1.0 - abs(dot(n, V)), skin = 0.03 + 0.42 * edge * edge * edge * edge;
  totalEmissiveRadiance += skin * (R.y > 0.0 ? 1.0 : 0.3) * lookSky(R);
  if (uNight > 0.05 && lookState.y > 0.5) totalEmissiveRadiance += (0.5 * skin + 0.05 * edge) * lookLampLight(cameraPosition + E, vec3(n.x, 0.4, n.z));
}`);
  };
  m.customProgramCacheKey = () => 'transit-train';
  m.userData.uniforms = uniforms;
  return m;
}
/** The panes of the close trains: tinted, and what they mirror of the sky; the lamps of the car come through them. */
function trains_glass(uniforms) {
  const m = new THREE.MeshLambertMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false });
  m.onBeforeCompile = (sh) => {
    printsInto(sh);
    sh.uniforms.uNight = uniforms.uNight; Object.assign(sh.uniforms, skyUniforms);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uNight;\n${SKY_GLSL}`)
      .replace('#include <opaque_fragment>', `{
  vec3 E = lookFromEye(vViewPosition), V = normalize(E), n = normalize((vec4(normal, 0.0) * viewMatrix).xyz), R = reflect(V, n);
  vec3 film = outgoingLight; float held = max(vPrint.z, 0.0); // a wrap goes on over the windows as a film full of small holes
  float c = clamp(-dot(n, V), 0.0, 1.0), F = 0.07 + 0.93 * pow(1.0 - c, 5.0), dim = clamp(vPrintLit.x, 0.0, 1.0);
  // the street opposite stands dark before the lower sky
  vec3 far = mix(skyHorizon * 0.32, lookSky(R), smoothstep(0.02, 0.2, R.y + 0.05 * sin(atan(R.x, R.z) * 23.0)));
  outgoingLight = far * F * dim + (skySunC * skySunVis) * (F * 9.0 * pow(max(dot(R, skySun), 0.0), 900.0)) * dim;
  if (uNight > 0.05 && lookState.y > 0.5) outgoingLight += F * 1.4 * lookLampLight(cameraPosition + E, vec3(n.x, 0.4, n.z));
  diffuseColor.a = mix(0.36, 1.0, F);
  outgoingLight = mix(outgoingLight, film * 0.82 + outgoingLight * 0.3, held); diffuseColor.a = mix(diffuseColor.a, mix(0.84, 0.6, uNight), held); // (after dark the lamps inside show through)
}
#include <opaque_fragment>`).replace('#include <premultiplied_alpha_fragment>', '');
  };
  m.customProgramCacheKey = () => 'transit-train-glass';
  return m;
}
// ---- end trains wave 3

/**
 * One train section in its own frame: x along, y up from the top of the rail, z across; the
 * section's middle at x = 0.
 *   len         section length
 *   cab         't8' (rounded, slightly raked, one screen), 't7' (squarer, two-piece screen) or
 *               null (the Type 8's short centre section, an articulation at both ends). A cab
 *               section has its cab at +x and its articulation at -x
 *   pantograph  carries the car's single-arm pantograph
 *   doors       [{ at, w, fold }] per side: centre as a fraction of the length from -x, width;
 *               fold: outward-folding leaves (Type 7), else a sliding pair (Type 8)
 * Fronts are ESTIMATE / NOT RESOLVED in the survey (02-vehicles.md): kept plain.
 */
function buildSection({ len, cab, pantograph, doors, role = null, facing = 1, car, panel = null }, col) {
  const B = new TrainsBuilder({ car, facing }); // far version: lamp codes only (see trains wave 3)
  const W = TRAINS_LAMP;
  const x0 = -len / 2, x1 = len / 2, hw = SW / 2;
  const box = (xa, xb, ya, yb, za, zb, c, cFront = c) => {
    const p = (x, y, z) => [x, y, z];
    B.quad(p(xa, ya, za), p(xb, ya, za), p(xb, yb, za), p(xa, yb, za), c); // -z side
    B.quad(p(xa, ya, zb), p(xb, ya, zb), p(xb, yb, zb), p(xa, yb, zb), c); // +z side
    B.quad(p(xa, yb, za), p(xb, yb, za), p(xb, yb, zb), p(xa, yb, zb), c); // top
    B.quad(p(xa, ya, za), p(xb, ya, za), p(xb, ya, zb), p(xa, ya, zb), c); // bottom
    B.quad(p(xb, ya, za), p(xb, ya, zb), p(xb, yb, zb), p(xb, yb, za), cFront); // +x end
    B.quad(p(xa, ya, za), p(xa, ya, zb), p(xa, yb, zb), p(xa, yb, za), c); // -x end
  };
  const bands = [...LIVERY[car.type].map(([a, b, c]) => [a, b, col[c]]), [1.45, 2.55, col.windows], [2.55, 3.25, col.body]];
  const lampBand = (ya, fn) => { B.lamp = ya === 1.45 ? W.interior : 0; fn(); B.lamp = 0; }; // the window band glows at night
  const skin = (ya, fn) => { B.code = ya === 1.45 ? 2 : 1; fn(); B.code = 0; };
  if (panel) { const [w, h] = panel.size; trains_board(B, 3, 1, panel.x, w, PANEL.y - h / 2, PANEL.y + h / 2, hw + PANEL.out, col.body); }
  if (cab) {
    // running gear and skirt
    box(x0 + 0.6, x1 - 0.9, 0.05, 0.45, -hw + 0.18, hw - 0.18, col.under);
    // body in colour bands; the cab end tapers in plan: the Type 8 over its last metre to 80 %
    // with a raked screen, the Type 7 over 0.6 m to 90 %, nearly upright
    const t8 = cab === 't8';
    const xc = x1 - (t8 ? 1.0 : 0.6), rake = t8 ? 0.18 : 0.06;
    for (const [ya, yb, c] of bands) lampBand(ya, () => skin(ya, () => box(x0, xc, ya, yb, -hw, hw, c)));
    const nw = hw * (t8 ? 0.8 : 0.9), xf = x1;
    const lean = (y) => (y > 1.45 ? (y - 1.45) * rake : 0); // windscreen leans back
    for (const [ya, yb, c] of bands) {
      for (const sgn of [-1, 1]) B.quad([xc, ya, sgn * hw], [xf - lean(ya), ya, sgn * nw], [xf - lean(yb), yb, sgn * nw], [xc, yb, sgn * hw], c);
      B.quad([xf - lean(ya), ya, -nw], [xf - lean(ya), ya, nw], [xf - lean(yb), yb, nw], [xf - lean(yb), yb, -nw], c);
    }
    // nose roof and floor
    const lt = (3.25 - 1.45) * rake;
    B.quad([xc, 3.25, -hw], [xf - lt, 3.25, -nw], [xf - lt, 3.25, nw], [xc, 3.25, hw], col.body);
    B.quad([xc, 0.45, -hw], [xf, 0.45, -nw], [xf, 0.45, nw], [xc, 0.45, hw], col.under);
    if (!t8) {
      // the two-piece screen: a body-coloured mullion down the middle of the window band
      const yA = 1.5, yB = 2.5;
      B.quad([xf - lean(yA) + 0.01, yA, -0.05], [xf - lean(yA) + 0.01, yA, 0.05], [xf - lean(yB) + 0.01, yB, 0.05], [xf - lean(yB) + 0.01, yB, -0.05], col.body);
    }
    // blank lit destination panel above the windscreen, red accent and lamps low on the front
    const ld = (2.62 - 1.45) * rake;
    // (wave 3: lit only at the two outer ends; the coupled cabs' panel and lamps are dark)
    const outer = role === 'head' || role === 'tail';
    B.lamp = outer ? W.sign : 0;
    B.print(outer ? 7 : 0, [xf - ld + 0.02, 2.62, 0.75], [xf - ld + 0.02, 2.62, -0.75], [xf - ld - 0.03, 2.9, -0.75], [xf - ld - 0.03, 2.9, 0.75], TRAINS_RGB.signOff);
    if (t8) B.quad([xf - lean(2.55) + 0.006, 2.55, -nw], [xf - lean(2.55) + 0.006, 2.55, nw], [xf - lean(2.98) + 0.006, 2.98, nw], [xf - lean(2.98) + 0.006, 2.98, -nw], TRAINS_RGB.frame);
    B.lamp = 0;
    B.quad([xf + 0.01, 0.55, -nw + 0.1], [xf + 0.01, 0.55, nw - 0.1], [xf + 0.01, 0.78, nw - 0.1], [xf + 0.01, 0.78, -nw + 0.1], col.endAccent);
    B.lamp = role === 'head' ? W.lamp : role === 'tail' ? W.tail : 0;
    const lampCol = role === 'head' ? col.headlight : role === 'tail' ? TRAINS_RGB.tailOn : TRAINS_RGB.lensOff;
    for (const z of [-nw + 0.35, nw - 0.35]) B.quad([xf + 0.012, 0.84, z - 0.16], [xf + 0.012, 0.84, z + 0.16], [xf + 0.012, 0.96, z + 0.16], [xf + 0.012, 0.96, z - 0.16], lampCol);
    B.lamp = 0;
    // coupler
    box(xf, xf + 0.4, 0.5, 0.75, -0.15, 0.15, col.under);
    // roof: air-conditioning box
    box(x0 + 1.2, x0 + 1.2 + Math.min(4.4, len * 0.42), 3.25, 3.55, -0.8, 0.8, col.roofGear);
  } else {
    // the short centre section: unpowered truck under it, plain body, both ends articulated
    box(-1.2, 1.2, 0.05, 0.45, -hw + 0.18, hw - 0.18, col.under);
    for (const [ya, yb, c] of bands) lampBand(ya, () => skin(ya, () => box(x0, x1, ya, yb, -hw, hw, c)));
  }
  // articulation bellows: half at each articulated end (the next section brings the other half)
  box(x0 - ART / 2, x0, 0.5, 3.1, -hw + 0.15, hw - 0.15, col.bellows);
  if (!cab) box(x1, x1 + ART / 2, 0.5, 3.1, -hw + 0.15, hw - 0.15, col.bellows);
  // doors, both sides (positions ESTIMATE)
  for (const d of doors) {
    const xd = x0 + len * d.at, h = d.w / 2, ya = 0.47, yb = 2.5;
    for (const sgn of [-1, 1]) {
      const z = sgn * (hw + 0.012);
      B.code = 1;
      if (d.fold) {
        // four leaves, alternately shaded: they fold outward in pairs
        for (let i = 0; i < 4; i++) {
          const xa = xd - h + (d.w * i) / 4, xb = xa + d.w / 4;
          B.quad([xa, ya, z], [xb, ya, z], [xb, yb, z], [xa, yb, z], i % 2 ? col.doorFold : col.door);
        }
      } else {
        // a sliding pair: one panel and the dark meeting line between the leaves
        B.quad([xd - h, ya, z], [xd + h, ya, z], [xd + h, yb, z], [xd - h, yb, z], col.door);
        const zs = sgn * (hw + 0.016);
        B.quad([xd - 0.02, ya, zs], [xd + 0.02, ya, zs], [xd + 0.02, yb, zs], [xd - 0.02, yb, zs], col.windows);
      }
    }
  }
  B.code = 0;
  if (pantograph) {
    // single-arm pantograph near the cab end of the car's leading section
    const px = x1 - 3.2, base = 3.25;
    box(px - 0.8, px + 0.8, base, base + 0.18, -0.6, 0.6, col.pantograph);
    const knee = [px - 0.9, base + 1.15], head = [px + 0.1, 5.4];
    B.lamp = W.arm;
    for (const z of [-0.35, 0.35]) {
      B.beam([px + 0.5, base + 0.18, z], [knee[0], knee[1], z * 0.4], 0.06, 0.06, col.pantograph);
      B.beam([knee[0], knee[1], z * 0.4], [head[0], head[1], z * 0.15], 0.05, 0.05, col.pantograph);
    }
    B.beam([head[0], head[1], -0.85], [head[0], head[1], 0.85], 0.08, 0.06, col.pantograph);
    B.lamp = 0;
  }
  return B;
}

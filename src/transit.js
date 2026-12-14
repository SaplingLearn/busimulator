// Draws the Green Line B branch on Commonwealth Avenue and runs its trains.
//
//   const transit = buildTransit(groundData);  // the parsed ground.json (loadGround() returns it)
//   scene.add(transit.group);
//   collision.addWalls(transit.walls);          // reservation fence / barrier, platform backs, windscreens
//   every frame: transit.update(clockSeconds)
//
// Where things go comes from src/transit-data.js (pure); where the trains are comes from
// src/transit-schedule.js (pure). This file only builds meshes. Flat colours, no textures except
// the station name boards, which are plain text drawn into a small canvas (white on dark green,
// no roundel, no agency name).
//
// Draw calls (6):
//   transit-static       every fixed opaque part: ballast, ties, rails, platforms, shelters,
//                        fences, barriers, poles, portal cut, tunnel mouth. A ChunkedBatch (src/chunks.js):
//                        one geometry per grid cell and distance class, one multi-draw call
//   transit-cut-mask     resets the depth buffer over the open cut so it can be seen below y = 0
//   transit-glass        windscreen glass and chain-link fabric (vertex alpha)
//   transit-signs        the station name boards
//   transit-wires        contact and messenger wires, droppers, stays (1-pixel lines, which read
//                        at the low render resolution where thin geometry would vanish)
//   transit-station-lamps  the shelter lamps' lit lenses, at night and near the camera only
//                        (the stations wave 3 block); not counted in the 6
//   transit-trains       every train section, one BatchedMesh (one multi-draw call): the Type 8
//                        style lead car's three sections and the Type 7 style trailer's two
//
// The open cut: the world's ground is one flat plane that writes depth at y = 0 (ground.js), so
// nothing below it shows. The cut mask is drawn right after that plane (renderOrder) and pushes
// the depth back to the far plane over the cut's opening only; the cut's walls, floor and the
// tunnel mouth are drawn next, then trains descend into it like anything else.
//
// Trains do not collide: they pass through the player without pushing (collision.js knows
// nothing about them), the same as any other moving scenery here.

import * as THREE from 'three';
import { buildTransitLayout, DIMS, STOPS } from './transit-data.js';
import { trainsAt, B_BRANCH_LINE } from './transit-schedule.js';
import { ChunkedBatch, splitByCell, cellIndex, cellKey } from './chunks.js';

/**
 * Distance classes of the static parts, metres to the nearest point of a grid cell's box
 * (src/chunks.js). culling.js applies them and can override them from its own tunables.
 */
export const TRANSIT_LOD = { shelterFar: 900, detailFar: 450, poleFar: 800, wireFar: Infinity };

/** Flat colours (sRGB hex). Survey values from refs/survey/transit.json where it gives them. */
export const TRANSIT_COLORS = {
  ballast: 0x8e8c86,
  ballastShoulder: 0x84827c,
  tie: 0x6b5a46,
  railTop: 0xb9bec2,
  railSide: 0x6e6258,
  cutFloor: 0x6d6c68,
  concrete: 0xbab5ab,
  concreteShade: 0x8a867e,
  parapetRail: 0x8d9295,
  tunnelMouth: 0x2a2b2c,
  tunnelDeep: 0x050506,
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
  busShelter: 0x3b3f42,    // Blandford's small shelters: material NOT RESOLVED, a neutral dark frame
  busShelterRoof: 0x6e7377,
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
  pole: 0x8a8f92,
  fence: 0x2b2f30,
  wire: 0x2a2a2a,
  pier: 0xb3aea4,          // cast-in-place pole foundation piers
  // grade crossings: paved full depth, a bare flangeway slot inside each rail, no rubber filler,
  // no tactile strip (b5 (b)5, READ)
  crossingRoad: 0x9aa0ad,  // the roadway's asphalt (ground.js PALETTE.road)
  crossingWalk: 0xd3cfc5,  // walkway crossings: concrete (surface ESTIMATE)
  flangeway: 0x2b2a28,
  flangewayWall: 0x5d5a55,
  glass: 0xa9c6c0,
  chainLink: 0x2b2f30,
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
const CHAINLINK_ALPHA = 0.45;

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
/**
 * The five sections of a train, front to back: which geometry, the middle as a distance behind
 * the train's front, the length, and whether the section's +x end faces forward (1) or back (-1).
 */
const TRAIN_SECTIONS = [
  { geo: 't8a', off: T8_END / 2, len: T8_END, facing: 1 },
  { geo: 't8m', off: T8_END + ART + T8_MID / 2, len: T8_MID, facing: 1 },
  { geo: 't8b', off: T8_LENGTH - T8_END / 2, len: T8_END, facing: -1 },
  { geo: 't7a', off: T8_LENGTH + COUPLE + T7_SEC / 2, len: T7_SEC, facing: 1 },
  { geo: 't7b', off: TRAIN_LENGTH - T7_SEC / 2, len: T7_SEC, facing: -1 },
];

// ---------------------------------------------------------------------------------------------
// geometry builder: non-indexed triangles, a flat normal per triangle, a colour per vertex

const _c = new THREE.Color();
function rgb(hex, a = null) {
  _c.setHex(hex);
  return a === null ? [_c.r, _c.g, _c.b] : [_c.r, _c.g, _c.b, a];
}

class Builder {
  constructor(alpha = false) {
    this.alpha = alpha;
    this.pos = []; this.nor = []; this.col = []; this.uv = null;
  }

  tri(a, b, c, ca, cb = ca, cc = ca) {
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
    if (ny < -0.3) { nx = -nx; ny = -ny; nz = -nz; [b, c] = [c, b]; [cb, cc] = [cc, cb]; }
    for (const [p, col] of [[a, ca], [b, cb], [c, cc]]) {
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(nx, ny, nz);
      this.col.push(...col);
    }
  }

  /** a b c d in order round the quad. Optional per-corner colours. */
  quad(a, b, c, d, ca, cb = ca, cc = ca, cd = ca) {
    this.tri(a, b, c, ca, cb, cc);
    this.tri(a, c, d, ca, cc, cd);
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
      this.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], col);
    }
    for (let i = 1; i + 1 < sides; i++) this.tri([ring[0][0], y1, ring[0][1]], [ring[i][0], y1, ring[i][1]], [ring[i + 1][0], y1, ring[i + 1][1]], col);
  }

  get triangles() { return this.pos.length / 9; }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, this.alpha ? 4 : 3));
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
  slotFloor: 0.04,    // its floor; the crossing's paving is at the ballast top (depth ESTIMATE)
  pierSize: 0.5,      // pole foundation pier, square in plan (ESTIMATE)
  pierHeight: 0.5,    // standing above grade: at least 0.46 m (READ for the GLX standard)
};

/**
 * Pave every crossing gap full depth: the ballast's cross-section (flat top and both shoulders)
 * in the roadway's or walkway's paving, with a bare flangeway slot on the gauge side of each
 * rail (no filler, no tactile strip). The rails themselves run through (their sides reach down
 * to the slot floor everywhere).
 */
function transit_ground_crossings(B, gaps, { strip, H, toe, D, col }) {
  const T = TRANSIT_GROUND, top = D.ballastTop, bh = D.ballastHalf;
  const g2 = D.gauge / 2 + D.railHead / 2, rh = D.railHead / 2, fw = T.flangeway, yF = T.slotFloor;
  // lateral edges of the paved pieces between the rails and slots, across the bed (left to right)
  const edges = (s) => {
    const h = H(s);
    return [-(h + bh), -h - g2 - rh, -h - g2 + rh + fw, -h + g2 - rh - fw, -h + g2 + rh, h - g2 - rh, h - g2 + rh + fw, h + g2 - rh - fw, h + g2 + rh, h + bh];
  };
  for (const g of gaps) {
    const ss = g.s1 - g.s0 > 8 ? [g.s0, (g.s0 + g.s1) / 2, g.s1] : [g.s0, g.s1];
    const c = g.kinds.includes('road') ? col.crossingRoad : col.crossingWalk;
    strip(B, ss, (s) => [[-toe(s), 0.03], [-(H(s) + bh), top]], c);
    strip(B, ss, (s) => [[H(s) + bh, top], [toe(s), 0.03]], c);
    for (let k = 0; k < 10; k += 2) strip(B, ss, (s) => { const e = edges(s); return [[e[k], top], [e[k + 1], top]]; }, c);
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
// stands in for them. citylights.js already puts the platforms' pools of light on the deck.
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
const STATIONS_SIDE_FULL = { bins: 2, panel: true, pylon: true };
const STATIONS_SIDE_2021 = { bins: 2, panel: true, pylon: true, callBox: true, screen: true };
const STATIONS_STOPS = {
  blandford: { nosing: false, sides: { 1: { bins: 1 }, [-1]: { bins: 1 } } },       // makeshift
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
 * Returns { parts (for the transit-static ChunkedBatch), lampMesh, walls, setNight, stats }.
 */
function stations_build({ L, D, P, H, strip, col }) {
  const C = Object.fromEntries(Object.entries(STATIONS_COLORS).map(([k, v]) => [k, rgb(v)]));
  const parts = [], lampParts = [], walls = [];
  const stats = { triangles: 0, lampTriangles: 0, walls: 0, bins: 0, panels: 0, pylons: 0, lamps: 0 };
  const q = {};

  for (const st of L.stops) {
    const cfg = STATIONS_STOPS[st.id] ?? { nosing: false, sides: {} };
    const E = D.platformEdge, backD = E + st.width;
    const ph = (s) => (st.ramp > 0 ? st.height * Math.max(0, Math.min(1, Math.min(s - st.s0, st.s1 - s) / st.ramp)) : st.height);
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
      // a lamp: dark housing under a roof whose underside is at `under`, a diffuser below it
      const lamp = (W, a, d, under, len) => {
        stations_box(B, W, a - len / 2, a + len / 2, d - 0.08, d + 0.08, under - 0.07, under, C.steel, true);
        B.quad(W(a - len / 2 + 0.03, d - 0.055, under - 0.074), W(a + len / 2 - 0.03, d - 0.055, under - 0.074), W(a + len / 2 - 0.03, d + 0.055, under - 0.074), W(a - len / 2 + 0.03, d + 0.055, under - 0.074), C.lensDay);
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
      if (st.ramp > 0 && (st.back[side] === 'bar' || st.back[side] === 'pipe')) {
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
          for (let k = 0; k < nb; k++) lamp(W, ak(k) + pitch / 2, (postD + frontD) / 2, yT - 0.06, 1.5);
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
            solid(f, -0.6, 0.6, dp - 0.07, dp + 0.07, 2.0, 'information panel');
            stats.panels++;
          }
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
  const lampMesh = new ChunkedBatch(lampParts, lampMat, 'transit-station-lamps');
  lampMesh.userData.noShadow = true;
  lampMesh.visible = false;
  /** clock.night (0 day .. 1 night): the lenses light with the platform lamps' dusk ripple. */
  const setNight = (night) => {
    const on = night > 0.14;
    lampMesh.visible = on;
    if (on) lampMat.color.setScalar(Math.min(1, 0.35 + night));
  };
  return { parts, lampMesh, walls, setNight, stats };
}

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

export function buildTransit(groundData) {
  const L = transitLayout(groundData);
  const D = DIMS, C = TRANSIT_COLORS;
  const col = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, rgb(v)]));
  const group = new THREE.Group();
  group.name = 'transit';

  // static opaque, one builder per distance class (see src/culling.js for the distances):
  const S = new Builder();           // track bed, ties, rails, platforms, cut, tunnel: always
  const Ssh = new Builder();         // shelters, benches, cabinets: to SHELTER_FAR
  const Sd = new Builder();          // fences, railings, back fence bars, ribs, frames: to DETAIL_FAR
  const Sp = new Builder();          // overhead poles and arms: to POLE_FAR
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
      if (fine || s < D.cutLength + 2 || turn > 0.004 || Math.abs(cur.h - last.h) > 0.03 || s - out[out.length - 1] >= 30) {
        out.push(s); last = cur;
      }
    }
    out.push(s1);
    return out;
  };
  /**
   * A strip between two cross-section points, along the chainages ss. f(s) -> [[lat, dy], [lat, dy]],
   * dy above the track bed there, or above `yBase` when given.
   */
  const strip = (B, ss, f, ca, cb = ca, yBase = null) => {
    for (let i = 0; i + 1 < ss.length; i++) {
      const [a0, a1] = f(ss[i]), [b0, b1] = f(ss[i + 1]);
      B.quad(P(ss[i], a0[0], a0[1], yBase), P(ss[i + 1], b0[0], b0[1], yBase), P(ss[i + 1], b1[0], b1[1], yBase), P(ss[i], a1[0], a1[1], yBase), ca, ca, cb, cb);
    }
  };

  // ---- track bed: ballast, ties, rails ---------------------------------------------------------
  const sTrack0 = -40, sTrack1 = L.length;
  const bedS = samplesBetween(sTrack0, sTrack1);
  const toe = (s) => H(s) + (s < D.cutLength ? D.cutWall : D.ballastToe);
  // grade crossings (layout gaps) are paved instead of ballasted: the bed is built between them
  const xGaps = L.gaps.filter((g) => g.s0 > sTrack0 && g.s1 < sTrack1);
  const inCrossing = (s, pad = 0) => xGaps.some((g) => s > g.s0 - pad && s < g.s1 + pad);
  for (let i = 0, a = sTrack0; i <= xGaps.length; i++) {
    const b = i < xGaps.length ? xGaps[i].s0 : sTrack1;
    if (b - a > 1e-3) {
      const ss = samplesBetween(a, b);
      strip(S, ss, (s) => [[-toe(s), 0.03], [-(H(s) + D.ballastHalf), D.ballastTop]], col.ballastShoulder, col.ballast);
      strip(S, ss, (s) => [[-(H(s) + D.ballastHalf), D.ballastTop], [H(s) + D.ballastHalf, D.ballastTop]], col.ballast);
      strip(S, ss, (s) => [[H(s) + D.ballastHalf, D.ballastTop], [toe(s), 0.03]], col.ballast, col.ballastShoulder);
    }
    if (i < xGaps.length) a = xGaps[i].s1;
  }
  transit_ground_crossings(S, xGaps, { strip, H, toe, D, col });

  const tie = (cx, cy, cz, tx, tz, len, lift = 0) => {
    const nx = -tz, nz = tx, hl = len / 2, hw = D.tieWidth / 2, y = cy + D.tieTop + lift;
    S.quad(
      [cx - nx * hl - tx * hw, y, cz - nz * hl - tz * hw], [cx + nx * hl - tx * hw, y, cz + nz * hl - tz * hw],
      [cx + nx * hl + tx * hw, y, cz + nz * hl + tz * hw], [cx - nx * hl + tx * hw, y, cz - nz * hl + tz * hw], col.tie);
  };
  for (const side of [1, -1]) {
    for (let s = sTrack0 + 0.3; s < sTrack1; s += D.tieSpacing) {
      if (inCrossing(s, D.tieWidth / 2)) continue; // paved over
      const [x, y, z] = P(s, side * H(s));
      tie(x, y, z, q.tx, q.tz, D.tieLength);
    }
    for (const r of [-1, 1]) {
      const lat = (s) => side * H(s) + r * (D.gauge / 2 + D.railHead / 2);
      strip(S, bedS, (s) => [[lat(s) - D.railHead / 2, D.railTop], [lat(s) + D.railHead / 2, D.railTop]], col.railTop);
      // sides down into the bed, so they also line the flangeway slots at the crossings
      strip(S, bedS, (s) => [[lat(s) - D.railHead / 2, TRANSIT_GROUND.slotFloor], [lat(s) - D.railHead / 2, D.railTop]], col.railSide);
      strip(S, bedS, (s) => [[lat(s) + D.railHead / 2, TRANSIT_GROUND.slotFloor], [lat(s) + D.railHead / 2, D.railTop]], col.railSide);
    }
  }
  // extra track (the centre pocket track, the crossover): ties and rails along its own line, a
  // hair above the main ties where they overlap
  for (const pts of L.extras) {
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const ax = pts[i], az = pts[i + 1], bx = pts[i + 2], bz = pts[i + 3];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 1e-6) continue;
      const tx = (bx - ax) / len, tz = (bz - az) / len, nx = -tz, nz = tx;
      for (let d = 0.3; d < len; d += D.tieSpacing) tie(ax + tx * d, 0, az + tz * d, tx, tz, D.tieLength, 0.004);
      for (const r of [-1, 1]) {
        const o = r * (D.gauge / 2 + D.railHead / 2);
        for (const e of [-1, 0, 1]) {
          const w = e * D.railHead / 2;
          const A = [ax + nx * (o + w), 0, az + nz * (o + w)], B = [bx + nx * (o + w), 0, bz + nz * (o + w)];
          const lo = e === 0 ? D.railTop + 0.004 : D.tieTop, hi = D.railTop + 0.004;
          if (e === 0) {
            const hw = D.railHead / 2;
            S.quad([A[0] - nx * hw, hi, A[2] - nz * hw], [B[0] - nx * hw, hi, B[2] - nz * hw], [B[0] + nx * hw, hi, B[2] + nz * hw], [A[0] + nx * hw, hi, A[2] + nz * hw], col.railTop);
          } else {
            S.quad([A[0], lo, A[2]], [B[0], lo, B[2]], [B[0], hi, B[2]], [A[0], hi, A[2]], col.railSide);
          }
        }
      }
    }
  }

  // ---- portal: open cut, parapets, tunnel mouth ------------------------------------------------
  const cutS = samplesBetween(0, D.cutLength, true);
  const wallLat = (s) => H(s) + D.cutWall;
  strip(S, cutS, (s) => [[-wallLat(s), -0.02], [wallLat(s), -0.02]], col.cutFloor);
  for (const side of [1, -1]) {
    // inner face of the retaining wall: from below the floor up to the parapet top, shaded low down
    for (let i = 0; i + 1 < cutS.length; i++) {
      const s0 = cutS[i], s1 = cutS[i + 1];
      const l0 = side * wallLat(s0), l1 = side * wallLat(s1);
      const top = D.parapetHeight;
      S.quad(P(s0, l0, -0.3), P(s1, l1, -0.3), P(s1, l1, top, 0), P(s0, l0, top, 0), col.concreteShade, col.concreteShade, col.concrete, col.concrete);
      // parapet top and street-side face
      const o0 = side * (wallLat(s0) + 0.35), o1 = side * (wallLat(s1) + 0.35);
      S.quad(P(s0, l0, top, 0), P(s1, l1, top, 0), P(s1, o1, top, 0), P(s0, o0, top, 0), col.concrete);
      S.quad(P(s0, o0, 0, 0), P(s1, o1, 0, 0), P(s1, o1, top, 0), P(s0, o0, top, 0), col.concrete);
    }
    // grey rail on the parapet, roadway side
    const railLat = (s) => side * (wallLat(s) + 0.2);
    for (let s = 0; s <= D.cutLength + 1e-6; s += 2.5) {
      Sd.beam(P(s, railLat(s), D.parapetHeight, 0), P(s, railLat(s), D.parapetHeight + 0.42, 0), 0.05, 0.05, col.parapetRail, false);
    }
    for (let i = 0; i + 1 < cutS.length; i++) {
      const s0 = cutS[i], s1 = cutS[i + 1];
      Sd.beam(P(s0, railLat(s0), D.parapetHeight + 0.42, 0), P(s1, railLat(s1), D.parapetHeight + 0.42, 0), 0.06, 0.06, col.parapetRail, false);
      Sd.beam(P(s0, railLat(s0), D.parapetHeight + 0.2, 0), P(s1, railLat(s1), D.parapetHeight + 0.2, 0), 0.04, 0.04, col.parapetRail, false);
    }
    // west end of each parapet
    const sE = D.cutLength;
    S.quad(P(sE, side * wallLat(sE), 0, 0), P(sE, side * (wallLat(sE) + 0.35), 0, 0), P(sE, side * (wallLat(sE) + 0.35), D.parapetHeight, 0), P(sE, side * wallLat(sE), D.parapetHeight, 0), col.concrete);
  }
  {
    // headwall at s = 0, facing west, with the mouth cut out of it
    const W = wallLat(0), M = H(0) + D.tunnelHalfWidth, yFloor = -D.cutDepth - 0.3, yTop = -D.cutDepth + D.tunnelHeight;
    const hw = (l0, l1, y0, y1, c0 = col.concrete, c1 = col.concrete) => S.quad(P(0, l0, y0, 0), P(0, l1, y0, 0), P(0, l1, y1, 0), P(0, l0, y1, 0), c0, c0, c1, c1);
    hw(-W, -M, yFloor, D.parapetHeight, col.concreteShade, col.concrete);
    hw(M, W, yFloor, D.parapetHeight, col.concreteShade, col.concrete);
    hw(-M, M, yTop, D.parapetHeight, col.concreteShade, col.concrete);
    // parapet across the top of the headwall, and its rail
    const back = -0.4;
    S.quad(P(0, -W - 0.35, D.parapetHeight, 0), P(0, W + 0.35, D.parapetHeight, 0), P(back, W + 0.35, D.parapetHeight, 0), P(back, -W - 0.35, D.parapetHeight, 0), col.concrete);
    S.quad(P(back, -W - 0.35, 0, 0), P(back, W + 0.35, 0, 0), P(back, W + 0.35, D.parapetHeight, 0), P(back, -W - 0.35, D.parapetHeight, 0), col.concrete);
    for (const side of [1, -1]) S.quad(P(0, side * (W + 0.35), 0, 0), P(back, side * (W + 0.35), 0, 0), P(back, side * (W + 0.35), D.parapetHeight, 0), P(0, side * (W + 0.35), D.parapetHeight, 0), col.concrete);
    Sd.beam(P(-0.2, -W - 0.15, D.parapetHeight + 0.42, 0), P(-0.2, W + 0.15, D.parapetHeight + 0.42, 0), 0.06, 0.06, col.parapetRail, false);
    for (let l = -W; l <= W + 1e-6; l += (2 * W) / 4) Sd.beam(P(-0.2, l, D.parapetHeight, 0), P(-0.2, l, D.parapetHeight + 0.42, 0), 0.05, 0.05, col.parapetRail, false);
    // the tunnel: dark box behind the mouth, darker with depth
    const deep = -40;
    const tunS = [0, -4, -10, -20, deep];
    const shade = (s) => { const k = Math.min(1, -s / 18); return col.tunnelMouth.map((v, i) => v + (col.tunnelDeep[i] - v) * k); };
    const yF = -D.cutDepth - 0.05;
    for (let i = 0; i + 1 < tunS.length; i++) {
      const a = tunS[i], b = tunS[i + 1], ca = shade(a), cb = shade(b);
      for (const side of [1, -1]) S.quad(P(a, side * M, yF, 0), P(b, side * M, yF, 0), P(b, side * M, yTop, 0), P(a, side * M, yTop, 0), ca, cb, cb, ca);
      S.quad(P(a, -M, yTop, 0), P(b, -M, yTop, 0), P(b, M, yTop, 0), P(a, M, yTop, 0), ca, cb, cb, ca);
      S.quad(P(a, -M, yF, 0), P(b, -M, yF, 0), P(b, M, yF, 0), P(a, M, yF, 0), ca, cb, cb, ca);
    }
    S.quad(P(deep, -M, yF, 0), P(deep, M, yF, 0), P(deep, M, yTop, 0), P(deep, -M, yTop, 0), col.tunnelDeep);
  }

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

  // ---- reservation fence and barriers (collision: transit-data.js walls) ------------------------
  for (const run of L.barriers) {
    const { s0: f0, s1: f1, side } = run;
    const lat = (s) => side * (H(s) + D.fenceOffset);
    if (run.kind === 'jersey') { jerseyAlong(Ssh, f0, f1, lat); continue; }
    // chain link: posts, top and bottom rail, translucent fabric
    const ss = samplesBetween(f0, f1);
    const n = Math.max(1, Math.round((f1 - f0) / D.fencePostSpacing));
    for (let k = 0; k <= n; k++) {
      const s = f0 + ((f1 - f0) * k) / n;
      const [x, y, z] = P(s, lat(s));
      const tx = q.tx * 0.03, tz = q.tz * 0.03, nx = -q.tz * 0.03, nz = q.tx * 0.03;
      Sd.quad([x - tx, y, z - tz], [x + tx, y, z + tz], [x + tx, y + D.fenceHeight, z + tz], [x - tx, y + D.fenceHeight, z - tz], col.fence);
      Sd.quad([x - nx, y, z - nz], [x + nx, y, z + nz], [x + nx, y + D.fenceHeight, z + nz], [x - nx, y + D.fenceHeight, z - nz], col.fence);
    }
    strip(Sd, ss, (s) => [[lat(s), D.fenceHeight - 0.05], [lat(s), D.fenceHeight]], col.fence);
    strip(Sd, ss, (s) => [[lat(s), 0.08], [lat(s), 0.12]], col.fence);
    const cl = rgb(C.chainLink, CHAINLINK_ALPHA);
    strip(G, ss, (s) => [[lat(s), 0.05], [lat(s), D.fenceHeight - 0.05]], cl);
  }

  // ---- stops -----------------------------------------------------------------------------------
  const signs = []; // collected while the shelters are built
  const glass = rgb(C.glass, GLASS_ALPHA);
  for (const st of L.stops) {
    const backD = D.platformEdge + st.width;
    const ph = (s) => (st.ramp > 0 ? st.height * Math.max(0, Math.min(1, Math.min(s - st.s0, st.s1 - s) / st.ramp)) : st.height);
    const ss = [];
    for (let s = st.s0; s < st.s1; s += 2) ss.push(s);
    ss.push(st.s1);
    if (st.ramp > 0) for (const r of [st.s0 + st.ramp, st.s1 - st.ramp]) if (!ss.includes(r)) ss.push(r);
    ss.sort((a, b) => a - b);

    for (const side of [1, -1]) {
      const lat = (s, d) => side * (H(s) + d);
      // deck: pale lip, yellow band, asphalt; faces at the track and at the back
      const band = (d0, d1, c) => strip(S, ss, (s) => [[lat(s, d0), ph(s) + 0.002], [lat(s, d1), ph(s) + 0.002]], c);
      band(D.platformEdge, D.platformEdge + 0.25, col.platformLip);
      band(D.platformEdge + 0.25, D.platformEdge + 0.85, col.platformBand);
      band(D.platformEdge + 0.85, backD, col.platform);
      strip(S, ss, (s) => [[lat(s, D.platformEdge), 0], [lat(s, D.platformEdge), ph(s) + 0.002]], col.platformFace);
      strip(S, ss, (s) => [[lat(s, backD), 0], [lat(s, backD), ph(s) + 0.002]], col.platformFace);
      if (st.ramp === 0) {
        // no ramps: a kerb step at each end
        for (const s of [st.s0, st.s1]) S.quad(P(s, lat(s, D.platformEdge), 0), P(s, lat(s, backD), 0), P(s, lat(s, backD), st.height + 0.002), P(s, lat(s, D.platformEdge), st.height + 0.002), col.platformFace);
      }

      // along the back: black vertical-bar fence, pipe railing, jersey barrier, or nothing
      const kind = st.back[side];
      const fs0 = st.s0 + st.ramp, fs1 = st.s1 - st.ramp;
      const fss = [fs0, ...ss.filter((s) => s > fs0 && s < fs1), fs1];
      if (kind === 'bar') {
        const fd = backD - 0.08, fh = 1.1;
        strip(Sd, fss, (s) => [[lat(s, fd), ph(s) + fh - 0.05], [lat(s, fd), ph(s) + fh]], col.backFence);
        strip(Sd, fss, (s) => [[lat(s, fd), ph(s) + 0.1], [lat(s, fd), ph(s) + 0.15]], col.backFence);
        for (let s = fs0; s <= fs1 + 1e-6; s += 0.2) {
          const [x, y, z] = P(s, lat(s, fd), ph(s));
          const tx = q.tx * 0.012, tz = q.tz * 0.012;
          const top = Math.abs((s - fs0) % 2.4) < 0.1 ? fh + 0.08 : fh;
          Sd.quad([x - tx, y, z - tz], [x + tx, y, z + tz], [x + tx, y + top, z + tz], [x - tx, y + top, z - tz], col.backFence);
        }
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

      // Blandford: a jersey barrier across the east end of the platform
      if (st.endBarrier) jersey(Ssh, P(st.s0 - 0.4, lat(st.s0 - 0.4, D.platformEdge + 0.1), 0, 0), P(st.s0 - 0.4, lat(st.s0 - 0.4, backD), 0, 0), 0);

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
          Ssh.beam(Wl(-half - 0.1, bk - 0.65, top + 0.04), Wl(half + 0.1, bk - 0.65, top + 0.04), 1.55, 0.08, col.busShelterRoof);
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
          Ssh.quad(Wl(-half, postD + 0.3, yT - 0.06), Wl(half, postD + 0.3, yT - 0.06), Wl(half, frontD, yT - 0.06), Wl(-half, frontD, yT - 0.06), col.wavyRoofUnder);
          const wave = (a) => yT - 0.55 - 0.2 * Math.sin((2 * Math.PI * (a + half)) / 3.8);
          for (const d of [postD + 0.3, frontD]) {
            for (let a = -half; a < half - 1e-6; a += 0.475) {
              const b2 = Math.min(half, a + 0.475);
              Ssh.quad(Wl(a, d, wave(a)), Wl(b2, d, wave(b2)), Wl(b2, d, yT + 0.12), Wl(a, d, yT + 0.12), col.wavyPanel);
            }
          }
          for (const a of [-half, half]) Ssh.quad(Wl(a, postD + 0.3, yT - 0.3), Wl(a, frontD, yT - 0.3), Wl(a, frontD, yT + 0.12), Wl(a, postD + 0.3, yT + 0.12), col.wavyPanel);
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
        Ssh.beam(Wl(-0.65, d, 0), Wl(0.65, d, 0), 0.9, 0.12, col.liftBase);
        Ssh.beam(Wl(-0.6, d, 0.12), Wl(-0.6, d, 0.97), 0.9, 0.08, col.lift);
        Ssh.beam(Wl(0.6, d, 0.12), Wl(0.6, d, 0.97), 0.9, 0.08, col.lift);
        Ssh.beam(Wl(-0.6, d, 0.9), Wl(0.6, d, 0.9), 0.9, 0.08, col.lift);
        Ssh.beam(Wl(-0.55, d, 0.2), Wl(0.55, d, 0.2), 0.8, 0.06, col.lift);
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

  const stations = stations_build({ L, D, P, H, strip, col }); // stations wave 3

  // ---- overhead: poles with one bracket arm each, wires as lines -------------------------------
  const wirePos = [];
  const line = (A, B) => wirePos.push(A[0], A[1], A[2], B[0], B[1], B[2]);
  const railY = (s) => Y(s) + D.railTop;
  const polesBySide = { 1: [], [-1]: [] };
  for (const p of L.poles) {
    const lat = p.side * (H(p.s) + p.off);
    const [x, y, z] = P(p.s, lat, p.base);
    const topY = Math.max(railY(p.s) + D.messengerHeight + 0.35, y + 2.5);
    Sp.post(x, y, z, topY, 0.13, 6, col.pole);
    // cast-in-place foundation pier under every pole off the platforms (on a platform it is part
    // of the platform)
    if (!p.base) transit_ground_pier(Sd, x, y, z, q.tx, q.tz, col.pier);
    const armY = topY - 0.2;
    const armEnd = P(p.s, p.side * (H(p.s) - 0.7), 0, armY);
    Sp.beam([x, armY, z], armEnd, 0.09, 0.11, col.pole, false);
    line([x, armY - 1.0, z], P(p.s, p.side * (H(p.s) + 0.4), 0, armY));
    polesBySide[p.side].push({ s: p.s, armY });
  }
  for (const side of [1, -1]) {
    const list = [{ s: 0, armY: null }, ...polesBySide[side], { s: L.length, armY: null }];
    const lat = (s) => side * H(s);
    list.forEach((p, i) => { p.stagger = (i % 2 ? 1 : -1) * 0.2; });
    for (let i = 0; i + 1 < list.length; i++) {
      const a = list[i], b = list[i + 1];
      const n = Math.max(2, Math.ceil((b.s - a.s) / 6));
      const sag = Math.min(0.35, (b.s - a.s) * 0.01);
      let prevC = null, prevM = null;
      for (let k = 0; k <= n; k++) {
        const u = k / n, s = a.s + (b.s - a.s) * u;
        const st = a.stagger + (b.stagger - a.stagger) * u;
        const C2 = P(s, lat(s) + side * st, 0, railY(s) + D.wireHeight);
        const M2 = P(s, lat(s) + side * st, 0, railY(s) + D.messengerHeight - sag * 4 * u * (1 - u));
        if (prevC) { line(prevC, C2); line(prevM, M2); }
        if (k > 0 && k < n) line(C2, M2);
        prevC = C2; prevM = M2;
      }
    }
  }

  // ---- cut mask: the opening of the cut at street level ----------------------------------------
  const maskB = new Builder();
  strip(maskB, cutS, (s) => [[-(wallLat(s) + 0.01), 0.07], [wallLat(s) + 0.01, 0.07]], col.cutFloor, col.cutFloor, 0);

  // ---- sign boards: plain text on a canvas atlas -----------------------------------------------
  const signGeo = buildSignGeometry(signs);

  // ---- meshes ----------------------------------------------------------------------------------
  // the static parts, cut into grid cells and batched: one draw call, culled cell by cell
  const staticParts = [];
  for (const [B, kind, far] of [[S, 'transit-bed', Infinity], [Ssh, 'transit-shelter', TRANSIT_LOD.shelterFar], [Sd, 'transit-detail', TRANSIT_LOD.detailFar], [Sp, 'transit-pole', TRANSIT_LOD.poleFar]]) {
    if (B.triangles === 0) continue;
    const g = B.geometry();
    for (const piece of splitByCell(g).values()) staticParts.push({ geometry: piece, kind, far });
    g.dispose();
  }
  staticParts.push(...stations.parts); // stations wave 3: near-only furniture, same batch
  const staticMesh = new ChunkedBatch(staticParts, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'transit-static');
  staticMesh.renderOrder = -8; // after the cut mask, see the header comment

  const maskMesh = new THREE.Mesh(maskB.geometry(), new THREE.ShaderMaterial({
    vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'void main(){ gl_FragDepth = 1.0; gl_FragColor = vec4(0.0); }',
    colorWrite: false, depthWrite: true, depthTest: true, depthFunc: THREE.AlwaysDepth, side: THREE.DoubleSide, fog: false,
  }));
  maskMesh.name = 'transit-cut-mask';
  maskMesh.renderOrder = -8.5; // after ground.js's depth plate (-9)
  maskMesh.matrixAutoUpdate = false;

  const glassMesh = new THREE.Mesh(G.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  glassMesh.name = 'transit-glass';
  glassMesh.material.forceSinglePass = true; // one draw call, not a back pass plus a front pass
  glassMesh.matrixAutoUpdate = false;

  const signMesh = new THREE.Mesh(signGeo.geometry, new THREE.MeshLambertMaterial({ map: signGeo.texture, side: THREE.FrontSide }));
  signMesh.name = 'transit-signs';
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

  // ---- trains ----------------------------------------------------------------------------------
  // every section of every train in one BatchedMesh (one multi-draw call): five geometries, five
  // instances a train
  const trainMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const secB = {
    t8a: buildSection({ len: T8_END, cab: 't8', pantograph: true, doors: [{ at: 0.42, w: 1.3, fold: false }] }, col),
    t8m: buildSection({ len: T8_MID, cab: null, pantograph: false, doors: [{ at: 0.5, w: 1.6, fold: false }] }, col),
    t8b: buildSection({ len: T8_END, cab: 't8', pantograph: false, doors: [{ at: 0.42, w: 1.3, fold: false }] }, col),
    t7a: buildSection({ len: T7_SEC, cab: 't7', pantograph: true, doors: [{ at: 0.74, w: 1.25, fold: true }] }, col),
    t7b: buildSection({ len: T7_SEC, cab: 't7', pantograph: false, doors: [{ at: 0.74, w: 1.25, fold: true }] }, col),
  };
  const secGeo = Object.fromEntries(Object.entries(secB).map(([k, b]) => [k, b.geometry()]));
  let maxVerts = 0;
  for (const g of Object.values(secGeo)) maxVerts += g.attributes.position.count;
  const trains = new THREE.BatchedMesh(MAX_TRAINS * TRAIN_SECTIONS.length, maxVerts, 0, trainMat);
  trains.name = 'transit-trains';
  trains.frustumCulled = false;   // instances move every frame; per-section culling still runs
  trains.sortObjects = false;
  trains.perObjectFrustumCulled = true;
  const geoId = Object.fromEntries(Object.entries(secGeo).map(([k, g]) => [k, trains.addGeometry(g)]));
  const white = new THREE.Color(1, 1, 1);
  for (let i = 0; i < MAX_TRAINS; i++) {
    for (const sec of TRAIN_SECTIONS) {
      const id = trains.addInstance(geoId[sec.geo]);
      trains.setColorAt(id, white);
      trains.setVisibleAt(id, false);
    }
  }

  group.add(maskMesh, staticMesh, glassMesh, signMesh, wires, trains);
  group.add(stations.lampMesh); // stations wave 3: shelter lamp lenses, night only

  // place one section: chainage of its middle, its length, direction of travel, and whether its
  // +x end (the cab of a cab section) faces forward or back
  const m4 = new THREE.Matrix4(), vx = new THREE.Vector3(), vy = new THREE.Vector3(), vz = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const tc = new THREE.Color();
  const trackPoint = (s, dir) => { const lat = dir * H(s); return P(s, lat, D.railTop); };
  function placeSection(id, sc, len, dir, facing) {
    const f = trackPoint(sc + (dir * len) / 2, dir), b = trackPoint(sc - (dir * len) / 2, dir);
    vx.set(f[0] - b[0], f[1] - b[1], f[2] - b[2]).normalize().multiplyScalar(facing);
    vy.copy(up).addScaledVector(vx, -vx.dot(up)).normalize();
    vz.crossVectors(vx, vy);
    m4.makeBasis(vx, vy, vz).setPosition((f[0] + b[0]) / 2, (f[1] + b[1]) / 2, (f[2] + b[2]) / 2);
    trains.setMatrixAt(id, m4);
    // darker in the cut and the tunnel
    const k = sc < 0 ? Math.max(0.08, 0.7 + sc / 30) : 0.7 + 0.3 * Math.min(1, sc / D.cutLength);
    trains.setColorAt(id, tc.setRGB(k, k, k));
    trains.setVisibleAt(id, true);
  }

  const state = { trains: [] };
  const NSEC = TRAIN_SECTIONS.length;
  function update(t) {
    const list = trainsAt(t, B_BRANCH_LINE);
    state.trains = list;
    const n = Math.min(MAX_TRAINS, list.length);
    for (let j = 0; j < MAX_TRAINS; j++) {
      const tr = j < n ? list[j] : null;
      for (let k = 0; k < NSEC; k++) {
        const id = j * NSEC + k, sec = TRAIN_SECTIONS[k];
        const sc = tr ? tr.s + tr.dir * (TRAIN_LENGTH / 2 - sec.off) : 0;
        // deep in the tunnel or off the map: hidden
        if (!tr || sc < -55 || sc > L.length + 40) { if (trains.getVisibleAt(id)) trains.setVisibleAt(id, false); continue; }
        placeSection(id, sc, sec.len, tr.dir, sec.facing);
      }
    }
  }

  const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  const trainTris = TRAIN_SECTIONS.reduce((a, sec) => a + secB[sec.geo].triangles, 0);
  const stats = {
    drawCalls: 6,
    triangles: {
      static: S.triangles + Ssh.triangles + Sd.triangles + Sp.triangles, glass: G.triangles, signs: tris(signGeo.geometry), mask: maskB.triangles,
      trainSections: Object.fromEntries(Object.entries(secB).map(([k, b]) => [k, b.triangles])),
      train: trainTris,
      trainsMax: MAX_TRAINS * trainTris,
    },
    wireSegments: wirePos.length / 6,
    poles: L.poles.length,
    fenceRuns: L.fences.length,
  };
  stats.stations = stations.stats; // stations wave 3
  return { group, walls: L.walls.concat(stations.walls), update, layout: L, stats, state, stationsNight: stations.setNight };
}

/** Plain-text station name boards: one canvas atlas, one row per stop, white on dark green. */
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
function buildSection({ len, cab, pantograph, doors }, col) {
  const B = new Builder();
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
  const bands = [[0.45, 1.0, col.body], [1.0, 1.32, col.band], [1.32, 1.45, col.body], [1.45, 2.55, col.windows], [2.55, 3.25, col.body]];
  if (cab) {
    // running gear and skirt
    box(x0 + 0.6, x1 - 0.9, 0.05, 0.45, -hw + 0.18, hw - 0.18, col.under);
    // body in colour bands; the cab end tapers in plan: the Type 8 over its last metre to 80 %
    // with a raked screen, the Type 7 over 0.6 m to 90 %, nearly upright
    const t8 = cab === 't8';
    const xc = x1 - (t8 ? 1.0 : 0.6), rake = t8 ? 0.18 : 0.06;
    for (const [ya, yb, c] of bands) box(x0, xc, ya, yb, -hw, hw, c);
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
    B.quad([xf - ld + 0.02, 2.62, -0.75], [xf - ld + 0.02, 2.62, 0.75], [xf - ld - 0.03, 2.9, 0.75], [xf - ld - 0.03, 2.9, -0.75], col.dest);
    B.quad([xf + 0.01, 0.55, -nw + 0.1], [xf + 0.01, 0.55, nw - 0.1], [xf + 0.01, 0.78, nw - 0.1], [xf + 0.01, 0.78, -nw + 0.1], col.endAccent);
    for (const z of [-nw + 0.35, nw - 0.35]) B.quad([xf + 0.012, 0.84, z - 0.16], [xf + 0.012, 0.84, z + 0.16], [xf + 0.012, 0.96, z + 0.16], [xf + 0.012, 0.96, z - 0.16], col.headlight);
    // coupler
    box(xf, xf + 0.4, 0.5, 0.75, -0.15, 0.15, col.under);
    // roof: air-conditioning box
    box(x0 + 1.2, x0 + 1.2 + Math.min(4.4, len * 0.42), 3.25, 3.55, -0.8, 0.8, col.roofGear);
  } else {
    // the short centre section: unpowered truck under it, plain body, both ends articulated
    box(-1.2, 1.2, 0.05, 0.45, -hw + 0.18, hw - 0.18, col.under);
    for (const [ya, yb, c] of bands) box(x0, x1, ya, yb, -hw, hw, c);
  }
  // articulation bellows: half at each articulated end (the next section brings the other half)
  box(x0 - ART / 2, x0, 0.5, 3.1, -hw + 0.15, hw - 0.15, col.bellows);
  if (!cab) box(x1, x1 + ART / 2, 0.5, 3.1, -hw + 0.15, hw - 0.15, col.bellows);
  // doors, both sides (positions ESTIMATE)
  for (const d of doors) {
    const xd = x0 + len * d.at, h = d.w / 2, ya = 0.47, yb = 2.5;
    for (const sgn of [-1, 1]) {
      const z = sgn * (hw + 0.012);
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
  if (pantograph) {
    // single-arm pantograph near the cab end of the car's leading section
    const px = x1 - 3.2, base = 3.25;
    box(px - 0.8, px + 0.8, base, base + 0.18, -0.6, 0.6, col.pantograph);
    const knee = [px - 0.9, base + 1.15], head = [px + 0.1, 5.4];
    for (const z of [-0.35, 0.35]) {
      B.beam([px + 0.5, base + 0.18, z], [knee[0], knee[1], z * 0.4], 0.06, 0.06, col.pantograph);
      B.beam([knee[0], knee[1], z * 0.4], [head[0], head[1], z * 0.15], 0.05, 0.05, col.pantograph);
    }
    B.beam([head[0], head[1], -0.85], [head[0], head[1], 0.85], 0.08, 0.06, col.pantograph);
  }
  return B;
}

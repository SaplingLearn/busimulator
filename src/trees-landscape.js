// Trees and soft landscape: tree forms chosen by place, and the close-up layer around the camera
// (trunk flare, limbs, canopy lobes, tree pits, mall kerbs and fence, bed edging, shrubs, hedges).
//
//   ground.js     const plan = trees_landscape_plan(data, PALETTE)   per-tree form, size, colour, pit
//                 trees_landscape_canopyVertex(form, x, y, z, out)    deforms the unit canopy
//   main.js       const trees = createTreesLandscape(ctx)             -> { update(dt, ctx), stats() }
//
// The far trees stay where they were: ground.js draws every tree (trunk + 20-face canopy, then
// an 8-face one past TREE_LOD) in one batch, one draw call, the same triangles as before. What
// changes there is the SHAPE: four forms chosen by where the tree stands (see PLACE below), made
// by moving the same 12 canopy vertices, so the form costs nothing.
//
// The near layer is ONE dynamic mesh (one draw call, no shadow pass). It is rebuilt only when the
// camera has moved a couple of metres or turned a few degrees: the pieces of every group (a tree's
// flare, limbs and lobes; a pit; a run of kerb, fence, hedge or shrubs) whose sphere is in the
// frustum and within its distance are written into preallocated buffers, nearest radii first
// shrunk until the triangles fit the cap. Nothing is allocated while it runs.
//
// Sources: refs/survey/street-life-and-night.md (tree pits in the brick band every 8-9 m "open or
// with a metal grate"; GSU plaza "brick-edged planting beds"; low planter walls with shrubs),
// refs/survey/sidewalks.json (east of Kenmore: open pits with low planting, canopies about 6 m
// south and 7 m north; the Commonwealth Ave Mall "granite kerbs, low black iron fence at the edge,
// lawn, mature shade trees"; the GSU frontage: "open pit set within the brick paving, edged by low
// brick retaining walls and planted with shrubs", canopy about 8 m), refs/survey/b5/04-west-end.md
// (Phase 2 west of the BU Bridge planted 70 trees in 2019: young trees; species NOT RESOLVED),
// refs/survey/b5/03-gathering-places.md (BU Beach trees planted in the 1970s, mature; Leventhal
// plaza red maple and honey locust; lawn species NOT RESOLVED).
// Since the public records (src/street-records.js: the two cities' tree lists) most street trees have
// a kind and a trunk size: those get the form, size and leaf colour of their kind (src/tree-kinds.js)
// and the place only decides the pit. Trees known from the map alone keep the rules below.
// Trunks, lawn fences and hedges stop the player through src/street-solids.js; nothing else here is
// solid. Bay State Rd has no mapped trees in ground.json and the
// survey says nothing about its planting, so none are added there.

import * as THREE from 'three';
import { baked } from './baked.js';
import { treeShape } from './tree-kinds.js';

// ---- Tunables ------------------------------------------------------------------------------
export const TREES_LANDSCAPE = {
  // near-layer distances (m, camera to a group's sphere) at the high preset; the quality preset's
  // building-detail band (main.js QUALITY.detailFar, 220 at high) scales them, and the cap
  tree: 75,             // flare, limbs, canopy lobes
  pit: 55,              // tree pits, grates, edging
  land: 90,             // kerbs, fence, bed edging, hedges, shrubs
  capTris: 6500,        // triangles in the near mesh at the high preset (scaled like the radii)
  refDetailFar: 220,
  rebuildMove: 2,       // m the camera moves before the near mesh is rebuilt
  rebuildTurnCos: Math.cos(5 * Math.PI / 180),
  mallX: [1035, 1575],  // east of Kenmore: the Commonwealth Ave Mall's lawns lie between these x
  gsuBlock: [-140, -35, -75, 0], // minX maxX minZ maxZ: GSU frontage, north side (brick-edged pits)
  westOfBridgeX: -285,  // Phase 2 (2019) trees west of the BU Bridge: young
  // Newbury St between Kenmore and Charlesgate West (its north side: low shrubs at the wall)
  backOfBlock: { x: [1020, 1570], z: [195, 225], doors: [[1128.5, 206.8]] }, // doors: kept clear, 1.4 m round (531's service door)
};

const COL = {
  soil: 0x5b4a3a,
  mulch: 0x4a3b2e,
  grate: 0x3d4043,      // cast-iron grate (ESTIMATE colour)
  brick: 0x9a4b38,      // brick edging, a little darker than the brick band
  granite: 0xb9b8b2,    // pale grey granite kerb (survey: "pale grey granite kerb")
  fence: 0x24272a,      // low black iron fence
  hedge: 0x4f7d45,
  shrub: [0x5d8f4e, 0x6b9a52, 0x527f4a, 0x77a35a],
  groundcover: 0x6f9c56,
  trunk: 0x9a7b62,      // ground.js PALETTE.trunk
};

/** Tree forms (index into the canopy shapes). */
export const TL_FORM = { round: 0, vase: 1, column: 2, small: 3, cone: 4 };
/** Tree pit types. */
export const TL_PIT = { none: 0, grate: 1, open: 2, brick: 3, plain: 4 };

// ---- deterministic randomness: the same hash as ground.js, so untouched trees keep their sizes
function hash01(x, z, salt = 0) {
  let h = Math.imul(Math.round(x * 10) | 0, 374761393) ^ Math.imul(Math.round(z * 10) | 0, 668265263) ^ Math.imul(salt + 1, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2654435761);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---- 2D helpers ----------------------------------------------------------------------------
function inRing(r, x, z) {
  let ins = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const zi = r[i + 1], zj = r[j + 1];
    if ((zi > z) !== (zj > z) && x < ((r[j] - r[i]) * (z - zi)) / (zj - zi) + r[i]) ins = !ins;
  }
  return ins;
}
function ringBox(r) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); b = Math.min(b, r[i + 1]); c = Math.max(c, r[i]); d = Math.max(d, r[i + 1]); }
  return [a, b, c, d];
}
function ringArea(r) {
  let a = 0;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1];
  return a / 2;
}
/** Polygons with boxes and a 25 m grid of them, for point tests. */
function polySet(polys) {
  const set = (polys ?? []).map((p) => ({ rings: p, box: ringBox(p[0]) }));
  set.cells = new Map();
  set.forEach((p, k) => {
    const b = p.box;
    for (let gx = Math.floor(b[0] / 25); gx <= Math.floor(b[2] / 25); gx++) {
      for (let gz = Math.floor(b[1] / 25); gz <= Math.floor(b[3] / 25); gz++) {
        const key = gx * 100003 + gz;
        let l = set.cells.get(key);
        if (!l) set.cells.set(key, (l = []));
        l.push(k);
      }
    }
  });
  return set;
}
const NONE = [];
function polyHit(set, x, z) {
  const list = set.cells.get(Math.floor(x / 25) * 100003 + Math.floor(z / 25)) ?? NONE;
  for (let i = 0; i < list.length; i++) {
    const k = list[i], p = set[k], b = p.box;
    if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
    if (!inRing(p.rings[0], x, z)) continue;
    let hole = false;
    for (let h = 1; h < p.rings.length; h++) if (inRing(p.rings[h], x, z)) { hole = true; break; }
    if (!hole) return k;
  }
  return -1;
}

/** Uniform grid of line segments with a half width and a tag: nearest edge queries. */
class SegIndex {
  constructor(cell = 20) { this.cell = cell; this.map = new Map(); this.segs = []; }
  add(pts, hw, tag) {
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const id = this.segs.length;
      this.segs.push([pts[i], pts[i + 1], pts[i + 2], pts[i + 3], hw, tag]);
      const c = this.cell;
      const x0 = Math.floor((Math.min(pts[i], pts[i + 2]) - hw) / c), x1 = Math.floor((Math.max(pts[i], pts[i + 2]) + hw) / c);
      const z0 = Math.floor((Math.min(pts[i + 1], pts[i + 3]) - hw) / c), z1 = Math.floor((Math.max(pts[i + 1], pts[i + 3]) + hw) / c);
      for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
        const k = gx * 100003 + gz;
        let l = this.map.get(k);
        if (!l) this.map.set(k, (l = []));
        l.push(id);
      }
    }
  }
  /** Nearest segment edge (centre distance - half width) within `reach`, optionally filtered. */
  nearest(x, z, reach, filter = null, out = {}) {
    out.d = Infinity; out.seg = null;
    const c = this.cell, seen = new Set();
    for (let gx = Math.floor((x - reach) / c); gx <= Math.floor((x + reach) / c); gx++) {
      for (let gz = Math.floor((z - reach) / c); gz <= Math.floor((z + reach) / c); gz++) {
        const l = this.map.get(gx * 100003 + gz);
        if (!l) continue;
        for (const id of l) {
          if (seen.has(id)) continue;
          seen.add(id);
          const s = this.segs[id];
          if (filter && !filter(s[5])) continue;
          const ex = s[2] - s[0], ez = s[3] - s[1];
          const t = Math.max(0, Math.min(1, ((x - s[0]) * ex + (z - s[1]) * ez) / (ex * ex + ez * ez || 1)));
          const d = Math.hypot(x - s[0] - ex * t, z - s[1] - ez * t) - s[4];
          if (d < out.d) { out.d = d; out.seg = s; }
        }
      }
    }
    return out;
  }
}

const MAIN = new Set(['primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'trunk', 'trunk_link', 'busway']);
const SIDE = new Set(['residential', 'unclassified', 'living_street', 'road']);
const MOTOR = new Set(['motorway', 'motorway_link', 'trunk', 'trunk_link']);

function trees_landscape_index(data) {
  const roads = new SegIndex(20), paths = new SegIndex(20);
  for (const r of data.roads ?? []) if (!r.l) roads.add(r.pts, r.w / 2, r);
  for (const p of data.paths ?? []) if (!p.l) paths.add(p.pts, p.w / 2, p);
  return {
    roads, paths,
    lawn: polySet([...(data.areas?.grass ?? []), ...(data.areas?.wood ?? []), ...(data.areas?.pitch ?? [])]),
    grass: polySet(data.areas?.grass),
    plaza: polySet(data.areas?.plaza),
    parking: polySet(data.areas?.parking),
  };
}

// ---- per-tree plan (ground.js and the near layer both read it) ----------------------------

/**
 * Form, size, colour and pit of every tree, decided by where it stands.
 *   PLACE                      form      size                                   pit
 *   Comm Ave Mall lawn (E of   vase      11-15 m tall, broad crown (ESTIMATE)   none (lawn)
 *     Kenmore, mallX)
 *   river edge and BU Beach    round,    8-14 m, mature (READ 1970s planting    none
 *     lawns (by Storrow)        1 in 5 vase  at BU Beach; sizes ESTIMATE)
 *   other lawns               round,    as before                              none
 *                              1 in 4 vase
 *   main-street sidewalks      round     E of Kenmore canopy 6-7 m (READ);       E of Kenmore open with
 *                                        GSU block 8 m (READ); W of the bridge   planting (READ); GSU block
 *                                        young, 5-6.5 m (ESTIMATE from the 2019  brick-edged with shrubs
 *                                        planting); elsewhere 8-10.5 m           (READ); else grate or open
 *   side streets               small     4.5-6 m ornamental on narrow streets,   plain open pit
 *                              / round   half of them on wider ones
 *   car parks, by driveways    column    narrow, 7-10 m (ESTIMATE)               plain open pit
 *   plazas                     small     5-6.5 m                                 grate
 *   anywhere else              round     as before                               none
 * A tree with a record (data.treeInfo, data.records: src/street-records.js) keeps the pit of its
 * place and takes the form, size and colour of its kind instead.
 */
export function trees_landscape_plan(data, palette) {
  const T = data.trees ?? [];
  const n = T.length >> 1;
  const plan = {
    n,
    x: new Float32Array(n), z: new Float32Array(n),
    form: new Uint8Array(n), pit: new Uint8Array(n), pitYaw: new Float32Array(n), pitHalf: new Float32Array(n),
    height: new Float32Array(n), trunkH: new Float32Array(n), radius: new Float32Array(n),
    girth: new Float32Array(n), sy: new Float32Array(n), yaw: new Float32Array(n),
    color: new Float32Array(n * 3),
  };
  const ix = trees_landscape_index(data);
  const L = TREES_LANDSCAPE;
  const near = {}, motor = {}, svc = {};
  const c = new THREE.Color(), tintC = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 };
  const isMain = (r) => MAIN.has(r.k), isMotor = (r) => MOTOR.has(r.k), isSvc = (r) => r.k === 'service';
  for (let i = 0; i < n; i++) {
    const x = T[i * 2], z = T[i * 2 + 1];
    plan.x[i] = x; plan.z[i] = z;
    const h1 = hash01(x, z, 1), h2 = hash01(x, z, 2), h3 = hash01(x, z, 3), h9 = hash01(x, z, 9);
    // as before (ground.js)
    let height = 5.5 + h1 * 5;
    let trunkH = height * (0.34 + h2 * 0.1);
    let radius = height * (0.28 + h3 * 0.1);
    let form = TL_FORM.round, pit = TL_PIT.none, pitHalf = 0.6; // 1.2 m pits, as markings.js draws them
    const lawn = polyHit(ix.lawn, x, z) >= 0;
    ix.roads.nearest(x, z, 16, null, near);
    const r = near.seg ? near.seg[5] : null;
    if (lawn) {
      ix.roads.nearest(x, z, 45, isMotor, motor);
      const mainNear = r && MAIN.has(r.k) && near.d < 14;
      if (x > L.mallX[0] && x < L.mallX[1] && mainNear && r.k.startsWith('primary')) {
        form = TL_FORM.vase;
        height = 11 + h1 * 4; trunkH = height * (0.36 + h2 * 0.08); radius = height * (0.25 + h3 * 0.06);
      } else if (motor.d < 45) {
        form = h9 < 0.2 ? TL_FORM.vase : TL_FORM.round;
        height = 8 + h1 * 6; trunkH = height * (0.32 + h2 * 0.1); radius = height * (0.27 + h3 * 0.09);
      } else if (h9 < 0.25) {
        form = TL_FORM.vase;
        trunkH = height * (0.4 + h2 * 0.08);
      }
    } else {
      const inPlaza = polyHit(ix.plaza, x, z) >= 0, inParking = polyHit(ix.parking, x, z) >= 0;
      ix.roads.nearest(x, z, 15, isMain, motor);
      ix.roads.nearest(x, z, 3, isSvc, svc);
      if (motor.seg && motor.d < 15 && !MOTOR.has(motor.seg[5].k)) {
        // a main street's sidewalk (or a plaza at its kerb line)
        const [gx0, gx1, gz0, gz1] = L.gsuBlock;
        if (x > L.mallX[0]) {
          height = 9 + h1 * 2; radius = 3 + h3 * 0.5; trunkH = height * (0.36 + h2 * 0.06);
          pit = TL_PIT.open; pitHalf = 0.75; // 1.5 m (ESTIMATE)
        } else if (x < L.westOfBridgeX) {
          // young trees of the 2019 planting: small crowns (ESTIMATE)
          form = TL_FORM.small;
          height = 5 + h1 * 1.5; radius = 1.6 + h3 * 0.5; trunkH = height * (0.4 + h2 * 0.06);
          pit = h9 < 0.5 ? TL_PIT.grate : TL_PIT.plain;
        } else if (x > gx0 && x < gx1 && z > gz0 && z < gz1) {
          height = 10 + h1 * 1.5; radius = 3.6 + h3 * 0.6; trunkH = height * (0.36 + h2 * 0.04);
          pit = TL_PIT.brick; pitHalf = 0.75;
        } else {
          height = 8 + h1 * 2.5; radius = height * (0.3 + h3 * 0.06); trunkH = height * (0.36 + h2 * 0.06);
          pit = h9 < 0.5 ? TL_PIT.grate : TL_PIT.open;
        }
        plan.pitYaw[i] = segYaw(motor.seg);
      } else if (inParking || svc.d < 2.5) {
        form = TL_FORM.column;
        height = 7 + h1 * 3; radius = 1.4 + h3 * 0.4; trunkH = height * 0.16;
        pit = inParking ? TL_PIT.plain : TL_PIT.none;
      } else if (inPlaza) {
        form = TL_FORM.small;
        height = 5 + h1 * 1.5; radius = 2 + h3 * 0.6; trunkH = height * (0.36 + h2 * 0.06);
        pit = TL_PIT.grate;
      } else if (r && SIDE.has(r.k) && near.d < 7) {
        if (r.w < 7 || h9 < 0.5) { form = TL_FORM.small; height = 4.5 + h1 * 1.5; radius = 1.8 + h3 * 0.5; trunkH = height * (0.34 + h2 * 0.06); }
        pit = TL_PIT.plain;
      }
      if (pit !== TL_PIT.none && !(motor.seg && motor.d < 15) && near.seg) plan.pitYaw[i] = segYaw(near.seg);
    }
    let squash = 0.95 + hash01(x, z, 5) * 0.35, girth = 0, tint = null;
    const info = data.treeInfo?.[i], shape = info && info.kind >= 0 ? treeShape(data.records.treeKinds[info.kind].latin, info.dbh, h1) : null;
    if (shape) {
      form = shape.form; tint = shape.tint;
      height = shape.height;
      // the crown stops at the wall it grows beside
      radius = Math.min(shape.crown / 2, Math.max(1.1, info.room + 0.3));
      trunkH = height * (form === TL_FORM.cone ? 0.24 : 0.32) + h2 * 0.3;
      if (!lawn) trunkH = Math.max(trunkH, Math.min(3.2, 2.3 + radius * 0.12));
      // the canopy is 1.8 radii tall from the trunk's top (canopyY): stretch it to the kind's height
      squash = Math.max(0.55, Math.min(1.9, (height - trunkH) / (1.8 * radius)));
      if (form === TL_FORM.column) radius /= 0.5;
      if (info.dbh) girth = Math.max(0.11, (info.dbh / 100) * 1.15);
    }
    // off the lawns the crown clears a walker's head: its lowest point (about trunkH - 0.05 R)
    // stays above 2.2 m, so nothing hangs into a sidewalk, a crossing or a doorway
    if (!lawn && trunkH < 2.3) { height += 2.3 - trunkH; trunkH = 2.3; }
    plan.form[i] = form; plan.pit[i] = pit; plan.pitHalf[i] = pitHalf;
    plan.height[i] = height; plan.trunkH[i] = trunkH; plan.radius[i] = radius;
    plan.girth[i] = girth || 0.45 + height * 0.035;
    plan.sy[i] = shape ? squash * (form === TL_FORM.column ? 0.5 : 1) : FORM_SY[form] * (form === TL_FORM.round ? squash : 1);
    plan.yaw[i] = hash01(x, z, 4) * Math.PI * 2;
    // colour exactly as before (ground.js)
    const pal = palette.canopy;
    c.setHex(pal[Math.floor(hash01(x, z, 6) * pal.length) % pal.length]);
    if (tint !== null) c.lerp(tintC.setHex(tint), 0.6);
    c.getHSL(hsl);
    c.setHSL(hsl.h + (hash01(x, z, 7) - 0.5) * 0.03, hsl.s, THREE.MathUtils.clamp(hsl.l + (hash01(x, z, 8) - 0.5) * 0.08, 0, 1));
    plan.color[i * 3] = c.r; plan.color[i * 3 + 1] = c.g; plan.color[i * 3 + 2] = c.b;
  }
  plan.index = ix;
  return plan;
}

function segYaw(s) { return Math.atan2(s[2] - s[0], s[3] - s[1]); }

// vertical scale of each form's canopy (the round one also gets the old per-tree squash)
const FORM_SY = [1, 0.8, 1.7, 0.85, 1.3];

/** The unit canopy (radius 1, centred) bent into a form. Writes out.x/y/z (before radius). */
export function trees_landscape_canopyVertex(form, x, y, z, sy, out) {
  if (form === TL_FORM.vase) {
    // narrow where the limbs leave the trunk, widest at the top: the elm / zelkova type
    const s = 0.55 + 0.6 * (y + 1) / 2;
    out.x = x * s; out.y = y * sy; out.z = z * s;
  } else if (form === TL_FORM.column) {
    out.x = x * 0.5; out.y = y * sy; out.z = z * 0.5;
  } else if (form === TL_FORM.cone) {
    // broad low down, narrowing upward: lindens, pin oaks, sweetgums, conifers
    const s = 1.12 - 0.66 * (y + 1) / 2;
    out.x = x * s; out.y = y * sy; out.z = z * s;
  } else if (form === TL_FORM.small) {
    out.x = x * 1.05; out.y = y * sy; out.z = z * 1.05;
  } else {
    out.x = x; out.y = y * sy; out.z = z;
  }
  return out;
}
/** Height of the canopy centre above the ground. */
export function trees_landscape_canopyY(plan, i) {
  return plan.trunkH[i] + plan.radius[i] * plan.sy[i] * 0.8;
}

// ---- templates: flat triangle lists in a unit frame ----------------------------------------
function tplFrustum(sides, r0, r1, phase = 0) {
  const out = [];
  for (let k = 0; k < sides; k++) {
    const a = phase + (k / sides) * Math.PI * 2, b = phase + ((k + 1) / sides) * Math.PI * 2;
    const p0 = [Math.sin(a) * r0, 0, Math.cos(a) * r0], p1 = [Math.sin(b) * r0, 0, Math.cos(b) * r0];
    const q0 = [Math.sin(a) * r1, 1, Math.cos(a) * r1], q1 = [Math.sin(b) * r1, 1, Math.cos(b) * r1];
    out.push(...p0, ...p1, ...q1, ...p0, ...q1, ...q0);
  }
  return new Float32Array(out);
}
function tplBox(faces) { // unit box x,z in [-0.5, 0.5], y in [0, 1]; faces: string of t,n,s,e,w
  const out = [];
  const q = (a, b, c, d) => out.push(...a, ...b, ...c, ...a, ...c, ...d);
  const h = 0.5;
  if (faces.includes('t')) q([-h, 1, -h], [-h, 1, h], [h, 1, h], [h, 1, -h]);
  if (faces.includes('s')) q([-h, 0, h], [h, 0, h], [h, 1, h], [-h, 1, h]);
  if (faces.includes('n')) q([h, 0, -h], [-h, 0, -h], [-h, 1, -h], [h, 1, -h]);
  if (faces.includes('e')) q([h, 0, h], [h, 0, -h], [h, 1, -h], [h, 1, h]);
  if (faces.includes('w')) q([-h, 0, -h], [-h, 0, h], [-h, 1, h], [-h, 1, -h]);
  return new Float32Array(out);
}
function tplFrom(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const a = Float32Array.from(g.attributes.position.array);
  geo.dispose(); if (g !== geo) g.dispose();
  return a;
}
const TPL = {
  flare: 0, limb: 1, box: 2, kerb: 3, quad: 4, octa: 5, ico: 6, post: 7, dome: 8,
};
/** A shrub: a five-sided dome, base radius 1 on y = 0, 1 tall (15 triangles). */
function tplDome(sides = 5) {
  const out = [], r1 = 0.78, y1 = 0.6;
  for (let k = 0; k < sides; k++) {
    const a = (k / sides) * Math.PI * 2, b = ((k + 1) / sides) * Math.PI * 2;
    const p0 = [Math.sin(a), 0, Math.cos(a)], p1 = [Math.sin(b), 0, Math.cos(b)];
    const q0 = [Math.sin(a) * r1, y1, Math.cos(a) * r1], q1 = [Math.sin(b) * r1, y1, Math.cos(b) * r1];
    out.push(...p0, ...p1, ...q1, ...p0, ...q1, ...q0, ...q0, ...q1, 0, 1, 0);
  }
  return new Float32Array(out);
}
function makeTemplates() {
  return [
    tplFrustum(6, 1, 0.64),                        // flare: matches the trunk's 6 sides
    tplFrustum(4, 1, 0.55, Math.PI / 4),           // limb
    tplBox('tnsew'),                               // box (hedge)
    tplBox('tns'),                                 // kerb / rail: top and both long sides
    tplBox('t').map((v, k) => (k % 3 === 1 ? 0 : v)), // quad on y = 0 (soil, grate bars)
    tplFrom(new THREE.OctahedronGeometry(1, 0)),   // shrub
    tplFrom(new THREE.IcosahedronGeometry(1, 0)),  // canopy lobe
    tplBox('nsew'),                                // fence post
    tplDome(5),                                    // shrub
  ];
}

// ---- the near layer ------------------------------------------------------------------------

/**
 * @param ctx  needs ctx.ground (with treePlan from ground.js), ctx.collision, ctx.scene,
 *             ctx.camera, ctx.frustum; reads ctx.culling's building-detail band for the preset
 */
export async function createTreesLandscape(ctx) {
  const t0 = performance.now();
  const L = TREES_LANDSCAPE;
  const data = ctx.ground.data;
  const plan = ctx.ground.treePlan ?? trees_landscape_plan(data, { canopy: [0x86c98a] });
  const ix = plan.index ?? trees_landscape_index(data);
  const tpl = makeTemplates();
  const tplTris = tpl.map((a) => a.length / 9);

  // pieces: template, 3x4 affine (row-major: m0 m1 m2 tx / m4 m5 m6 ty / m8 m9 m10 tz), colour
  const pTpl = [], pMat = [], pCol = [];
  // groups: x, y, z, radius (sphere), kind, first piece, piece count, triangles
  const gX = [], gY = [], gZ = [], gR = [], gKind = [], gFirst = [], gCount = [], gTris = [];
  const KIND_TREE = 0, KIND_PIT = 1, KIND_LAND = 2;
  const solid = []; // what of it stops the player (src/street-solids.js): the lawn fences and hedges
  const counts = { trees: 0, pits: 0, kerbM: 0, fenceM: 0, hedges: 0, rows: 0, shrubs: 0, beds: 0, at: [] };
  const edging = []; // the mall's kerbs and fences, [height, ax, az, bx, bz, ...] (tools/test_roadnet.mjs)

  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), sv = new THREE.Vector3(), tv = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  const lin = (hex) => { col.setHex(hex); return [col.r, col.g, col.b]; };
  let gOpen = -1, gTrisAcc = 0;
  function beginGroup(kind) { gOpen = pTpl.length; gTrisAcc = 0; gKind.push(kind); }
  function endGroup(x, y, z, r) {
    gX.push(x); gY.push(y); gZ.push(z); gR.push(r);
    gFirst.push(gOpen); gCount.push(pTpl.length - gOpen); gTris.push(gTrisAcc);
  }
  function piece(t, matrix, rgb) {
    const e = matrix.elements; // column-major
    pTpl.push(t);
    pMat.push(e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]);
    pCol.push(rgb[0], rgb[1], rgb[2]);
    gTrisAcc += tplTris[t];
  }
  /** template t at (x, y, z), turned by yaw about +y, scaled (sx, sy, sz) */
  function put(t, x, y, z, yaw, sx, sy, sz, rgb) {
    qq.setFromAxisAngle(up, yaw);
    piece(t, m4.compose(tv.set(x, y, z), qq, sv.set(sx, sy, sz)), rgb);
  }
  /** a limb-like template from point a to point b, thickness r (the unit is 1 tall along +y) */
  const da = new THREE.Vector3();
  function between(t, ax, ay, az, bx, by, bz, r, rgb) {
    da.set(bx - ax, by - ay, bz - az);
    const len = da.length();
    qq.setFromUnitVectors(up, da.multiplyScalar(1 / len));
    piece(t, m4.compose(tv.set(ax, ay, az), qq, sv.set(r, len, r)), rgb);
  }
  /** a straight run along a segment: template t centred on the line, width w, height h, at y0 */
  function run(t, ax, az, bx, bz, w, h, y0, rgb) {
    const len = Math.hypot(bx - ax, bz - az);
    put(t, (ax + bx) / 2, y0, (az + bz) / 2, Math.atan2(bx - ax, bz - az) + Math.PI / 2, len, h, w, rgb);
  }

  // ---- 1. trees: flare, limbs, canopy lobes; then their pits --------------------------------
  const trunkRGB = lin(COL.trunk), soilRGB = lin(COL.soil), grateRGB = lin(COL.grate), brickRGB = lin(COL.brick);
  const coverRGB = lin(COL.groundcover), shrubRGB = COL.shrub.map(lin);
  const LIMBS = [3, 4, 2, 3, 3];          // per form
  const LIMB_TILT = [0.68, 0.5, 0.2, 0.72, 0.6];   // radians from vertical
  const LOBES = [2, 3, 1, 1, 2];
  const LIMB_REACH = [0.55, 0.45, 0.25, 0.55, 0.5];  // of the crown radius, horizontally
  for (let i = 0; i < plan.n; i++) {
    const x = plan.x[i], z = plan.z[i], form = plan.form[i];
    const tH = plan.trunkH[i], R = plan.radius[i], sy = plan.sy[i], girth = plan.girth[i], yaw = plan.yaw[i];
    const cy = trees_landscape_canopyY(plan, i);
    beginGroup(KIND_TREE);
    // trunk flare: the trunk is a 6-sided cylinder, radius 0.5 girth at the foot (ground.js)
    put(TPL.flare, x, 0, z, yaw, girth * 0.7, 0.5, girth * 0.7, trunkRGB);
    // limbs: from the upper trunk out and up into the canopy, under its lower faces
    const nl = LIMBS[form], tilt = LIMB_TILT[form];
    const y0 = tH * (form === TL_FORM.vase ? 0.62 : 0.72);
    for (let k = 0; k < nl; k++) {
      const az = yaw + (k / nl) * Math.PI * 2 + (hash01(x, z, 20 + k) - 0.5) * 0.9;
      const tk = tilt * (0.8 + hash01(x, z, 30 + k) * 0.4);
      const ty = cy - R * sy * 0.15;
      // the end stays well inside the crown: no limb pokes out through a canopy face
      const reachH = Math.min(Math.tan(tk) * (ty - y0), R * LIMB_REACH[form]);
      const ex = x + Math.sin(az) * reachH, ez = z + Math.cos(az) * reachH;
      between(TPL.limb, x, y0, z, ex, ty, ez, girth * 0.24, trunkRGB);
    }
    // canopy lobes: a lumpier crown up close
    const nb = LOBES[form];
    const base = [plan.color[i * 3], plan.color[i * 3 + 1], plan.color[i * 3 + 2]];
    for (let k = 0; k < nb; k++) {
      const az = yaw + 0.6 + (k / nb) * Math.PI * 2 + hash01(x, z, 40 + k) * 0.8;
      const shade = 0.92 + hash01(x, z, 50 + k) * 0.14;
      const rgb = [base[0] * shade, base[1] * shade, base[2] * shade];
      let lr, ly, lo;
      if (form === TL_FORM.vase) { lr = R * 0.5; ly = cy + R * sy * (k === 1 ? 0 : 0.3); lo = R * 0.68; }
      else if (form === TL_FORM.column) { lr = R * 0.55; ly = cy + R * sy * 0.6; lo = 0; }
      else if (form === TL_FORM.cone) { lr = R * (k ? 0.5 : 0.42); ly = cy + R * sy * (k ? -0.35 : 0.3); lo = R * (k ? 0.6 : 0.3); }
      else if (form === TL_FORM.small) { lr = R * 0.5; ly = cy + R * sy * 0.3; lo = R * 0.6; }
      else { lr = R * 0.52; ly = cy + R * sy * (k ? -0.1 : 0.3); lo = R * 0.72; }
      put(TPL.ico, x + Math.sin(az) * lo, ly, z + Math.cos(az) * lo, az, lr, lr * (form === TL_FORM.column ? 1.5 : 0.85), lr, rgb);
    }
    const reach = R * (form === TL_FORM.vase ? 1.25 : 1.2);
    endGroup(x, cy * 0.6, z, Math.max(reach, cy));
    counts.trees++;

    // pit, square to the street
    const pit = plan.pit[i];
    if (pit === TL_PIT.none) continue;
    beginGroup(KIND_PIT);
    const py = plan.pitYaw[i], hs = plan.pitHalf[i], ux = Math.sin(py), uz = Math.cos(py); // u along the street
    put(TPL.quad, x, 0.088, z, py, hs * 2, 1, hs * 2, pit === TL_PIT.open || pit === TL_PIT.brick ? lin(COL.mulch) : soilRGB);
    if (pit === TL_PIT.grate) {
      // a cast-iron grate: a frame and bars across the pit (no pattern: plain bars)
      const fw = 0.09;
      // (local z runs along the street, u; local x across it)
      for (const s of [-1, 1]) {
        put(TPL.quad, x + ux * s * (hs - fw / 2), 0.1, z + uz * s * (hs - fw / 2), py, hs * 2, 1, fw, grateRGB);
        put(TPL.quad, x + uz * s * (hs - fw / 2), 0.1, z - ux * s * (hs - fw / 2), py, fw, 1, hs * 2 - fw * 2, grateRGB);
      }
      for (let b = -2; b <= 2; b++) {
        const o = b * hs * 0.36;
        put(TPL.quad, x + uz * o, 0.096, z - ux * o, py, 0.05, 1, hs * 2 - fw * 2, grateRGB);
      }
    } else if (pit === TL_PIT.brick) {
      // low brick retaining wall round the pit (READ, GSU frontage), shrubs inside
      const w = 0.2, h = 0.3;
      for (const s of [-1, 1]) {
        put(TPL.box, x + ux * s * (hs - w / 2), 0, z + uz * s * (hs - w / 2), py, hs * 2, h, w, brickRGB);
        put(TPL.box, x + uz * s * (hs - w / 2), 0, z - ux * s * (hs - w / 2), py, w, h, hs * 2 - w * 2, brickRGB);
      }
      for (const s of [-1, 1]) {
        const o = hs * 0.48;
        put(TPL.dome, x + ux * s * o + uz * 0.25 * s, 0.25, z + uz * s * o - ux * 0.25 * s, py + s, 0.32, 0.4, 0.3, shrubRGB[(i + (s > 0)) % 4]);
      }
    } else if (pit === TL_PIT.open) {
      // low planting in the pit (READ east of Kenmore): clumps of groundcover in the corners
      for (const [a, b] of [[1, 1], [-1, -1], [1, -1]]) {
        const o = hs * 0.68;
        put(TPL.dome, x + (ux * a + uz * b) * o, 0.07, z + (uz * a - ux * b) * o, py + a, 0.24, 0.16, 0.22, coverRGB);
      }
    }
    endGroup(x, 0.2, z, hs * 1.5);
    counts.pits++;
  }

  // planting places that stand empty (city records): a bare pit square to its street
  for (const { x, z } of data.records?.pits ?? []) {
    const near = ix.roads.nearest(x, z, 15), py = near.seg ? segYaw(near.seg) : 0;
    if (polyHit(ix.lawn, x, z) >= 0) continue;
    beginGroup(KIND_PIT);
    put(TPL.quad, x, 0.088, z, py, 1.2, 1, 1.2, soilRGB);
    endGroup(x, 0.2, z, 0.9);
    counts.pits++;
  }

  // ---- 2. Commonwealth Ave Mall lawns: granite kerb and low black iron fence -----------------
  const granRGB = lin(COL.granite), fenceRGB = lin(COL.fence), hedgeRGB = lin(COL.hedge);
  const pathTmp = {}, roadTmp = {};
  /** clear of every mapped path, crossing and carriageway by `pad` (m) */
  const pathClear = (x, z, pad) => ix.paths.nearest(x, z, pad + 4, null, pathTmp).d > pad;
  const roadClear = (x, z, pad) => ix.roads.nearest(x, z, pad + 8, null, roadTmp).d > pad;
  // The mall lies among carriageways of every level (the flyover too, drawn flat across it): metres
  // to the nearest one, less where two kerbs meet and the corner between them is rounded off
  const mallRoads = (data.roads ?? []).filter((r) => { for (let i = 0; i < r.pts.length; i += 2) if (r.pts[i] > L.mallX[0] - 200 && r.pts[i] < L.mallX[1] + 200) return true; return false; });
  const CORNER_R = 4.5;
  const streetClear = (x, z, pad) => {
    const near = [];
    for (const r of mallRoads) {
      const p = r.pts; let d = Infinity, nx = 0, nz = 0;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const ex = p[i + 2] - p[i], ez = p[i + 3] - p[i + 1], t = Math.max(0, Math.min(1, ((x - p[i]) * ex + (z - p[i + 1]) * ez) / (ex * ex + ez * ez || 1)));
        const dx = x - p[i] - ex * t, dz = z - p[i + 1] - ez * t, q = Math.hypot(dx, dz); if (q < d) { d = q; nx = dx / (q || 1); nz = dz / (q || 1); }
      }
      d -= r.w / 2; if (d < pad) return false;
      if (d < CORNER_R) near.push([d, nx, nz]);
    }
    for (let i = 0; i < near.length; i++) for (let j = 0; j < i; j++) if (Math.abs(near[i][1] * near[j][1] + near[i][2] * near[j][2]) < 0.6 && Math.hypot(CORNER_R - near[i][0], CORNER_R - near[j][0]) > CORNER_R - pad) return false;
    return true;
  };
  const treeCells = new Map(); // 4 m cells -> tree indices
  for (let i = 0; i < plan.n; i++) {
    const k = Math.floor(plan.x[i] / 4) * 100003 + Math.floor(plan.z[i] / 4);
    let l = treeCells.get(k);
    if (!l) treeCells.set(k, (l = []));
    l.push(i);
  }
  const treeNear = (x, z, d) => { // d <= 4
    const cx = Math.floor(x / 4), cz = Math.floor(z / 4);
    for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gz = cz - 1; gz <= cz + 1; gz++) {
      const l = treeCells.get(gx * 100003 + gz);
      if (l) for (const i of l) if (Math.hypot(plan.x[i] - x, plan.z[i] - z) < d) return true;
    }
    return false;
  };
  /**
   * Walk the edges of a ring in steps of about `step` m, calling emit(ax, az, bx, bz, nx, nz) for
   * every step whose middle passes keep(x, z). nx, nz is the edge's normal for one winding; the
   * callers test it once against the ring (inwardOk) and flip it so that it points inside.
   */
  function walkRing(ring, step, keep, emit) {
    const sgn = ringArea(ring) > 0 ? 1 : -1;
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const ax = ring[j], az = ring[j + 1], bx = ring[i], bz = ring[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.3) continue;
      const nx = (-(bz - az) / len) * sgn, nz = ((bx - ax) / len) * sgn;
      const k = Math.max(1, Math.round(len / step));
      for (let s = 0; s < k; s++) {
        const x0 = ax + ((bx - ax) * s) / k, z0 = az + ((bz - az) * s) / k;
        const x1 = ax + ((bx - ax) * (s + 1)) / k, z1 = az + ((bz - az) * (s + 1)) / k;
        if (keep((x0 + x1) / 2, (z0 + z1) / 2, nx, nz)) emit(x0, z0, x1, z1, nx, nz);
      }
    }
  }
  /**
   * The stretches of a ring's edges where keep(x, z, nx, nz) holds (n: inwards), at least `least` m
   * long, moved `off` m inwards with their corners mitred, in pieces of at most 6 m:
   * emit(ax, az, bx, bz, nx, nz, last) (last: nothing follows on from b).
   */
  function edgeRuns(ring, flip, keep, least, off, emit) {
    const sg = (ringArea(ring) > 0 ? 1 : -1) * flip, E = [];
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const ax = ring[j], az = ring[j + 1], ex = ring[i] - ax, ez = ring[i + 1] - az, len = Math.hypot(ex, ez); if (len < 0.02) continue;
      const ux = ex / len, uz = ez / len, nx = -uz * sg, nz = ux * sg, n = Math.max(1, Math.round(len / 0.4)), runs = []; let cur = null;
      for (let k = 0; k < n; k++) { const s = ((k + 0.5) * len) / n; if (keep(ax + ux * s, az + uz * s, nx, nz)) { if (!cur) runs.push((cur = [(k * len) / n, 0])); cur[1] = ((k + 1) * len) / n; } else cur = null; }
      E.push({ ax, az, ux, uz, nx, nz, len, runs });
    }
    const m = E.length;
    for (let i = 0; i < m; i++) {
      const e = E[i], p = E[(i + m - 1) % m], q = E[(i + 1) % m];
      for (const [s0, s1] of e.runs) {
        const fromP = s0 < 1e-6 && p.runs.some((r) => r[1] > p.len - 1e-6), toQ = s1 > e.len - 1e-6 && q.runs.some((r) => r[0] < 1e-6);
        if (s1 - s0 < least && !fromP && !toQ) continue;
        // where the inner lines of two edges meet: off * tan(half the turn) along the edge
        const cut = (a, b) => { const c = a.ux * b.ux + a.uz * b.uz, t = (a.ux * b.nx + a.uz * b.nz); return Math.max(-0.6, Math.min(1.5, (-off * t) / Math.max(0.15, 1 + c))); };
        const a0 = s0 + (fromP ? cut(p, e) : 0), a1 = s1 - (toQ ? cut(e, q) : 0); if (a1 - a0 < 0.05) continue;
        const k = Math.max(1, Math.ceil((a1 - a0) / 6));
        for (let h = 0; h < k; h++) { const t0 = a0 + ((a1 - a0) * h) / k, t1 = a0 + ((a1 - a0) * (h + 1)) / k; emit(e.ax + e.ux * t0 + e.nx * off, e.az + e.uz * t0 + e.nz * off, e.ax + e.ux * t1 + e.nx * off, e.az + e.uz * t1 + e.nz * off, e.nx, e.nz, h === k - 1 && !toQ); }
      }
    }
  }
  function inwardOk(ring, nx, nz, x, z) { return inRing(ring, x + nx * 0.8, z + nz * 0.8); }

  // (where they run is the slow part of all this: found at build time, src/baked.js)
  const mall = await baked('mall-edges', () => {
  const kerbs = [], fences = [];
  for (const p of ix.grass) {
    const ring = p.rings[0], b = p.box;
    const cx = (b[0] + b[2]) / 2, cz = (b[1] + b[3]) / 2;
    if (cx < L.mallX[0] || cx > L.mallX[1]) continue;
    // the mall's lawns lie between Comm Ave's two carriageways: main streets both north and south
    let north = false, south = false;
    for (const dz of [8, 14, 20, 26]) {
      if (ix.roads.nearest(cx, cz - dz, 3, (r) => r.k.startsWith('primary'), roadTmp).d < 0) north = true;
      if (ix.roads.nearest(cx, cz + dz, 3, (r) => r.k.startsWith('primary'), roadTmp).d < 0) south = true;
    }
    if (!north || !south || Math.abs(ringArea(ring)) < 40) continue;
    // fix the winding test once: does (-dz, dx)*sgn point inside?
    let flip = 1;
    {
      const ax = ring[0], az = ring[1], bx = ring[2], bz = ring[3], len = Math.hypot(bx - ax, bz - az) || 1;
      const sg = ringArea(ring) > 0 ? 1 : -1;
      const nx = (-(bz - az) / len) * sg, nz = ((bx - ax) / len) * sg;
      if (!inwardOk(ring, nx, nz, (ax + bx) / 2, (az + bz) / 2)) flip = -1;
    }
    // The kerb runs where the lawn really ends: not across a street or a path, and not where the lawn
    // of the next ring goes on outside this one. The fence only along the carriageways.
    const lawnOn = (x, z) => polyHit(ix.grass, x, z) >= 0 && pathClear(x, z, 0);
    const kerbHere = (x, z, nx, nz) => pathClear(x, z, 0.12) && streetClear(x, z, 0.5) && !lawnOn(x - nx * 0.4, z - nz * 0.4);
    // where the lawn runs up to the carriageway the street's own kerb is its edge (src/street-kerbs.js)
    const edgeHere = (x, z, nx, nz) => kerbHere(x, z, nx, nz) && !(ctx.surface?.kerbDist(x, z) < 0.7);
    const fenceHere = (x, z, nx, nz) => kerbHere(x, z, nx, nz) && !roadClear(x, z, 4) && streetClear(x + nx * 0.45, z + nz * 0.45, 0.8) && pathClear(x + nx * 0.45, z + nz * 0.45, 0.6);
    edgeRuns(ring, flip, edgeHere, 0.4, 0.075, (...run) => { kerbs.push(run.map(Number)); });
    edgeRuns(ring, flip, fenceHere, 2, 0.45, (...run) => { fences.push(run.map(Number)); });
  }
  return { kerbs, fences };
  });
    for (const [ax, az, bx, bz] of mall.kerbs) {
      beginGroup(KIND_LAND);
      // granite kerb on the lawn's edge (READ granite; 0.12 m high, 0.15 wide ESTIMATE)
      run(TPL.kerb, ax, az, bx, bz, 0.15, 0.12, 0, granRGB); edging.push(0.12, ax, az, bx, bz);
      const len = Math.hypot(bx - ax, bz - az); counts.kerbM += len;
      endGroup((ax + bx) / 2, 0.1, (az + bz) / 2, len / 2 + 0.3);
    }
    // low black iron fence 0.45 m in (READ "low black iron fence at the edge"; 0.6 m high, posts
    // every ~1.5 m ESTIMATE), a post at every end and corner
    for (const [ax, az, bx, bz, nx, nz, last] of mall.fences) {
      beginGroup(KIND_LAND);
      const len = Math.hypot(bx - ax, bz - az), k = Math.max(1, Math.round(len / 1.5));
      run(TPL.kerb, ax, az, bx, bz, 0.035, 0.035, 0.58, fenceRGB); edging.push(0.6, ax, az, bx, bz);
      run(TPL.kerb, ax, az, bx, bz, 0.03, 0.03, 0.22, fenceRGB);
      for (let q = 0; q < k + (last ? 1 : 0); q++) { const t = q / k, w = q === 0 || q === k ? 0.05 : 0.035; put(TPL.post, ax + (bx - ax) * t, 0, az + (bz - az) * t, Math.atan2(nx, nz), w, 0.62, w, fenceRGB); }
      counts.fenceM += len; solid.push({ ax, az, bx, bz, top: 0.62, pad: 0.03, name: 'lawn fence' });
      endGroup((ax + bx) / 2, 0.3, (az + bz) / 2, len / 2 + 0.5);
    }

  // ---- 3. planting beds in plazas: brick edging and shrubs (READ at GSU: "brick-edged planting
  //         beds"; elsewhere the same treatment for a small lawn inside or against a plaza) -----
  for (const p of ix.grass) {
    const ring = p.rings[0], b = p.box;
    const area = Math.abs(ringArea(ring));
    if (area > 900 || area < 6) continue;
    const cx = (b[0] + b[2]) / 2, cz = (b[1] + b[3]) / 2;
    if (cx > L.mallX[0]) continue;
    // touching a plaza: a ring vertex within 1.5 m of plaza paving
    let touch = false;
    for (let i = 0; i < ring.length && !touch; i += 2) {
      for (const [dx, dz] of [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) {
        if (polyHit(ix.plaza, ring[i] + dx, ring[i + 1] + dz) >= 0) { touch = true; break; }
      }
    }
    if (!touch) continue;
    counts.beds++;
    let flip = 1;
    {
      const ax = ring[0], az = ring[1], bx = ring[2], bz = ring[3], len = Math.hypot(bx - ax, bz - az) || 1;
      const sg = ringArea(ring) > 0 ? 1 : -1;
      if (!inwardOk(ring, (-(bz - az) / len) * sg, ((bx - ax) / len) * sg, (ax + bx) / 2, (az + bz) / 2)) flip = -1;
    }
    walkRing(ring, 2.2, (x, z) => pathClear(x, z, 0.3) && roadClear(x, z, 0.5), (ax, az, bx, bz, nx0, nz0) => {
      const nx = nx0 * flip, nz = nz0 * flip;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      beginGroup(KIND_LAND);
      run(TPL.kerb, ax + nx * 0.1, az + nz * 0.1, bx + nx * 0.1, bz + nz * 0.1, 0.2, 0.16, 0, brickRGB);
      // a shrub just inside the edging, not under a trunk
      const sx = mx + nx * 0.75, sz = mz + nz * 0.75;
      if (inRing(ring, sx, sz) && !treeNear(sx, sz, 1.3) && pathClear(sx, sz, 0.8)) {
        const h = 0.45 + hash01(sx, sz, 61) * 0.3;
        put(TPL.dome, sx, 0, sz, hash01(sx, sz, 62) * 3, 0.6, h, 0.55, shrubRGB[Math.floor(hash01(sx, sz, 63) * 4)]);
        counts.shrubs++;
      }
      endGroup(mx, 0.4, mz, Math.hypot(bx - ax, bz - az) / 2 + 1);
    });
  }

  // ---- 4. hedges and shrub rows against building walls, on lawns (ESTIMATE: foundation
  //         planting is common; where it is is not surveyed). Only on mapped grass, clear of
  //         paths, roads and trees, and never where the collision world finds something at the
  //         wall (door surrounds, door leaves, stoops, steps: the glb detail), with a gap
  //         either side of such a spot so a door is never planted over. ------------------------
  const col2 = ctx.collision;
  // sample spacing; centre line off the outline: against the wall (WALL_OUT + half a hedge), or at
  // the edge of a lawn that starts a little way out, past a strip of paving
  const STEP = 1, OFFS = [0.3 + 0.55, 1.6, 2.4];
  for (const s of col2?.solids ?? []) {
    if (s.base > 0.5 || (s.kind !== 'footprint' && s.kind !== 'volume') || s.walkOnly) continue;
    const ring = s.rings[0];
    const sg = ringArea(ring) > 0 ? 1 : -1;
    const hedgy = hash01(s.minX, s.minZ, 70) < 0.5; // per building: a clipped hedge or a row of shrubs
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const ax = ring[j], az = ring[j + 1], bx = ring[i], bz = ring[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 3) continue;
      // outward normal: away from the building
      let nx = ((bz - az) / len) * sg, nz = (-(bx - ax) / len) * sg;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      if (inRing(ring, mx + nx * 0.5, mz + nz * 0.5)) { nx = -nx; nz = -nz; }
      const k = Math.floor(len / STEP);
      let ok = null, OFF = 0, best = 0;
      for (const off of OFFS) {
        const o2 = new Uint8Array(k);
        let n = 0;
        for (let q = 0; q < k; q++) {
          const t = (q + 0.5) / k;
          const x = ax + (bx - ax) * t + nx * off, z = az + (bz - az) * t + nz * off;
          o2[q] = polyHit(ix.grass, x, z) >= 0 && polyHit(ix.plaza, x, z) < 0 &&
            pathClear(x, z, 0.9) && roadClear(x, z, 1.5) && !treeNear(x, z, 1.6) &&
            col2.isFree(x, z, 0.45) && (off < 1 || col2.isFree(x - nx * (off - 0.85), z - nz * (off - 0.85), 0.45)) ? 1 : 0;
          n += o2[q];
        }
        if (n > best + 1) { best = n; ok = o2; OFF = off; }
      }
      if (!ok) continue;
      // a blocked spot (a door, a stoop, a path) clears 1.5 m either side of it as well
      const keep = ok.slice();
      for (let q = 0; q < k; q++) if (!ok[q]) for (let d = -2; d <= 2; d++) if (q + d >= 0 && q + d < k) keep[q + d] = 0;
      // no planting over the corners
      if (k > 0) { keep[0] = 0; keep[k - 1] = 0; }
      // runs of at least 3 m, cut into pieces of at most 6 m with a gap between
      let q = 0;
      while (q < k) {
        if (!keep[q]) { q++; continue; }
        let e = q;
        while (e < k && keep[e] && e - q < 6) e++;
        const n = e - q;
        if (n >= 3) {
          const t0 = q / k, t1 = e / k;
          const x0 = ax + (bx - ax) * t0 + nx * OFF, z0 = az + (bz - az) * t0 + nz * OFF;
          const x1 = ax + (bx - ax) * t1 + nx * OFF, z1 = az + (bz - az) * t1 + nz * OFF;
          beginGroup(KIND_LAND);
          if (hedgy) {
            const h = 0.8 + hash01(x0, z0, 71) * 0.25;
            run(TPL.box, x0, z0, x1, z1, 0.75, h, 0, hedgeRGB);
            counts.hedges++;
            solid.push({ ax: x0, az: z0, bx: x1, bz: z1, top: h, pad: 0.3, name: 'hedge' });
            if (counts.at.length < 12) counts.at.push([+x0.toFixed(1), +z0.toFixed(1), 'hedge']);
          } else {
            counts.rows++;
            if (counts.at.length < 12) counts.at.push([+x0.toFixed(1), +z0.toFixed(1), 'row']);
            for (let u = 0; u < n; u++) {
              const tt = (u + 0.5) / n, sx = x0 + (x1 - x0) * tt, sz = z0 + (z1 - z0) * tt;
              const h = 0.55 + hash01(sx, sz, 72) * 0.4;
              put(TPL.dome, sx, 0, sz, hash01(sx, sz, 73) * 3, 0.6, h, 0.55, shrubRGB[Math.floor(hash01(sx, sz, 74) * 4)]);
              counts.shrubs++;
            }
          }
          endGroup((x0 + x1) / 2, 0.5, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2 + 0.8);
        }
        q = e + 1; // a 1 m gap between pieces
      }
    }
  }

  // ---- 5. low shrubs against the building line where the survey reads them: Newbury St, north
  //         side, Kenmore to Charlesgate West (refs/survey/sidewalks.json: "No street trees on this
  //         block face. Low shrubs planted directly against the building instead"; "two-step
  //         service stoops"). Shrub size and spacing ESTIMATE; gaps at stoops and doors (anything
  //         the collision world finds at the wall). ---------------------------------------------
  {
    const backIx = new SegIndex(20);
    for (const r of data.roads ?? []) {
      if (r.l || !SIDE.has(r.k)) continue;
      const p = r.pts;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const [x0, z0, x1, z1] = [p[i], p[i + 1], p[i + 2], p[i + 3]];
        const inBox = (x, z) => x > L.backOfBlock.x[0] && x < L.backOfBlock.x[1] && z > L.backOfBlock.z[0] && z < L.backOfBlock.z[1];
        if (inBox(x0, z0) && inBox(x1, z1) && Math.abs(x1 - x0) > Math.abs(z1 - z0)) backIx.add([x0, z0, x1, z1], r.w / 2, r);
      }
    }
    const bt = {};
    for (const s of col2?.solids ?? []) {
      if (!backIx.segs.length) break;
      if (s.base > 0.5 || (s.kind !== 'footprint' && s.kind !== 'volume') || s.walkOnly) continue;
      const ring = s.rings[0];
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const ax = ring[j], az = ring[j + 1], bx = ring[i], bz = ring[i + 1];
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 2.5) continue;
        let nx = (bz - az) / len, nz = -(bx - ax) / len;
        const mx = (ax + bx) / 2, mz = (az + bz) / 2;
        if (inRing(ring, mx + nx * 0.5, mz + nz * 0.5)) { nx = -nx; nz = -nz; }
        if (nz < 0.7) continue; // a wall facing south, onto the street (the block's north side)
        backIx.nearest(mx, mz, 12, null, bt);
        // the walls of the block face that look onto the street (the map has 6-8 m between them
        // and the kerb here)
        if (!bt.seg || bt.d > 9 || bt.d < 0.5) continue;
        const OFF = 0.3 + 0.3, k = Math.floor(len / 0.8);
        const ok = new Uint8Array(k);
        for (let q = 0; q < k; q++) {
          const t = (q + 0.5) / k, x = ax + (bx - ax) * t + nx * OFF, z = az + (bz - az) * t + nz * OFF;
          ok[q] = col2.isFree(x, z, 0.28) && pathClear(x, z, 0.3) && roadClear(x, z, 1.2)
            && !L.backOfBlock.doors.some((d) => Math.hypot(d[0] - x, d[1] - z) < 1.4) ? 1 : 0;
        }
        const keep = ok.slice();
        for (let q = 0; q < k; q++) if (!ok[q]) for (let d = -1; d <= 1; d++) if (q + d >= 0 && q + d < k) keep[q + d] = 0;
        let first = -1;
        for (let q = 0; q <= k; q++) {
          if (q < k && keep[q]) { if (first < 0) first = q; continue; }
          if (first >= 0 && q - first >= 2) {
            const t0 = first / k, t1 = q / k;
            const x0 = ax + (bx - ax) * t0 + nx * OFF, z0 = az + (bz - az) * t0 + nz * OFF;
            const x1 = ax + (bx - ax) * t1 + nx * OFF, z1 = az + (bz - az) * t1 + nz * OFF;
            beginGroup(KIND_LAND);
            const n = q - first;
            for (let u = 0; u < n; u++) {
              const tt = (u + 0.5) / n, sx = x0 + (x1 - x0) * tt, sz = z0 + (z1 - z0) * tt;
              const h = 0.4 + hash01(sx, sz, 80) * 0.25;
              put(TPL.dome, sx, 0, sz, hash01(sx, sz, 81) * 3, 0.42, h, 0.36, shrubRGB[Math.floor(hash01(sx, sz, 82) * 4)]);
              counts.shrubs++;
            }
            counts.rows++;
            if (counts.at.length < 12) counts.at.push([+x0.toFixed(1), +z0.toFixed(1), 'back']);
            endGroup((x0 + x1) / 2, 0.4, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2 + 0.6);
          }
          first = -1;
        }
      }
    }
  }

  // ---- packed arrays and a grid over the groups --------------------------------------------
  const NG = gX.length, NP = pTpl.length;
  const G = {
    x: Float32Array.from(gX), y: Float32Array.from(gY), z: Float32Array.from(gZ), r: Float32Array.from(gR),
    kind: Uint8Array.from(gKind), first: Uint32Array.from(gFirst), count: Uint16Array.from(gCount), tris: Uint16Array.from(gTris),
  };
  const P = { tpl: Uint8Array.from(pTpl), m: Float32Array.from(pMat), c: Float32Array.from(pCol) };
  const CELL = 32;
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (let g = 0; g < NG; g++) { minX = Math.min(minX, G.x[g]); maxX = Math.max(maxX, G.x[g]); minZ = Math.min(minZ, G.z[g]); maxZ = Math.max(maxZ, G.z[g]); }
  if (!NG) { minX = minZ = 0; maxX = maxZ = 1; }
  const GW = Math.floor((maxX - minX) / CELL) + 1, GH = Math.floor((maxZ - minZ) / CELL) + 1;
  const cellStart = new Uint32Array(GW * GH + 1), cellItems = new Uint32Array(NG);
  {
    const cnt = new Uint32Array(GW * GH);
    const cellOf = (g) => Math.floor((G.x[g] - minX) / CELL) * GH + Math.floor((G.z[g] - minZ) / CELL);
    for (let g = 0; g < NG; g++) cnt[cellOf(g)]++;
    for (let c = 0; c < GW * GH; c++) cellStart[c + 1] = cellStart[c] + cnt[c];
    const fill = cellStart.slice(0, GW * GH);
    for (let g = 0; g < NG; g++) cellItems[fill[cellOf(g)]++] = g;
  }
  let maxGR = 0;
  for (let g = 0; g < NG; g++) maxGR = Math.max(maxGR, G.r[g]);

  // ---- the mesh ----------------------------------------------------------------------------
  const MAX_SCALE = 1.5;
  const capMax = Math.ceil(L.capTris * MAX_SCALE) + 64;
  const pos = new Float32Array(capMax * 9), nor = new Float32Array(capMax * 9), rgb = new Float32Array(capMax * 9);
  const geo = new THREE.BufferGeometry();
  const aPos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const aNor = new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage);
  const aCol = new THREE.BufferAttribute(rgb, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', aPos); geo.setAttribute('normal', aNor); geo.setAttribute('color', aCol);
  geo.setDrawRange(0, 0);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, flatShading: true });
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'trees-landscape-near';
  mesh.frustumCulled = false;     // the groups were tested one by one when the mesh was built
  mesh.matrixAutoUpdate = false;
  mesh.castShadow = false;        // no shadow pass: that would be a second draw call
  mesh.receiveShadow = true;
  ctx.scene.add(mesh);

  // ---- rebuild -----------------------------------------------------------------------------
  const sphere = new THREE.Sphere();
  const camPos = new THREE.Vector3(), camDir = new THREE.Vector3(), lastPos = new THREE.Vector3(1e9, 0, 0), lastDir = new THREE.Vector3();
  const sel = new Uint32Array(NG), selD = new Float32Array(NG);
  let lastScale = -1, nTris = 0, nGroups = 0, rebuilds = 0, lastMs = 0;
  const radii = new Float32Array(3);

  function scaleNow() {
    const far = ctx.culling?.tunables?.bands?.['building-detail']?.far ?? L.refDetailFar;
    return Math.min(MAX_SCALE, Math.max(0.4, far / L.refDetailFar));
  }

  function rebuild(scale) {
    const t = performance.now();
    const cx = camPos.x, cy = camPos.y, cz = camPos.z;
    const rMax = Math.max(L.tree, L.pit, L.land) * scale;
    const reach = rMax + maxGR;
    // candidates: in range and in (a slightly widened) frustum
    let ns = 0;
    const gx0 = Math.max(0, Math.floor((cx - reach - minX) / CELL)), gx1 = Math.min(GW - 1, Math.floor((cx + reach - minX) / CELL));
    const gz0 = Math.max(0, Math.floor((cz - reach - minZ) / CELL)), gz1 = Math.min(GH - 1, Math.floor((cz + reach - minZ) / CELL));
    for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) {
      const c = gx * GH + gz;
      for (let k = cellStart[c]; k < cellStart[c + 1]; k++) {
        const g = cellItems[k];
        const dx = G.x[g] - cx, dy = G.y[g] - cy, dz = G.z[g] - cz;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) - G.r[g];
        if (d > rMax) continue;
        sphere.center.set(G.x[g], G.y[g], G.z[g]);
        sphere.radius = G.r[g] + 2 + Math.max(0, d) * 0.1; // margin: a small turn needs no rebuild
        if (!ctx.frustum.intersectsSphere(sphere)) continue;
        sel[ns] = g; selD[ns] = d; ns++;
      }
    }
    // shrink the radii until the triangles fit
    const cap = L.capTris * scale;
    radii[0] = L.tree * scale; radii[1] = L.pit * scale; radii[2] = L.land * scale;
    let total = 0;
    for (let it = 0; it < 8; it++) {
      total = 0;
      for (let k = 0; k < ns; k++) { const g = sel[k]; if (selD[k] <= radii[G.kind[g]]) total += G.tris[g]; }
      if (total <= cap) break;
      radii[0] *= 0.85; radii[1] *= 0.85; radii[2] *= 0.85;
    }
    // write
    let o = 0, ng = 0;
    for (let k = 0; k < ns; k++) {
      const g = sel[k];
      if (selD[k] > radii[G.kind[g]]) continue;
      if ((o / 9) + G.tris[g] > capMax) break;
      ng++;
      for (let p = G.first[g], pe = p + G.count[g]; p < pe; p++) {
        const src = tpl[P.tpl[p]], m = P.m, mo = p * 12;
        const m0 = m[mo], m1 = m[mo + 1], m2 = m[mo + 2], m3 = m[mo + 3], m4_ = m[mo + 4], m5 = m[mo + 5], m6 = m[mo + 6], m7 = m[mo + 7];
        const m8 = m[mo + 8], m9 = m[mo + 9], m10 = m[mo + 10], m11 = m[mo + 11];
        const r = P.c[p * 3], gg = P.c[p * 3 + 1], b = P.c[p * 3 + 2];
        for (let v = 0; v < src.length; v += 9) {
          for (let w = 0; w < 9; w += 3) {
            const x = src[v + w], y = src[v + w + 1], z = src[v + w + 2];
            pos[o + w] = m0 * x + m1 * y + m2 * z + m3;
            pos[o + w + 1] = m4_ * x + m5 * y + m6 * z + m7;
            pos[o + w + 2] = m8 * x + m9 * y + m10 * z + m11;
          }
          // flat normal of the transformed triangle (mirrored scales do not occur)
          const ax = pos[o + 3] - pos[o], ay = pos[o + 4] - pos[o + 1], az = pos[o + 5] - pos[o + 2];
          const bx = pos[o + 6] - pos[o], by = pos[o + 7] - pos[o + 1], bz = pos[o + 8] - pos[o + 2];
          let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
          const l = Math.hypot(nx, ny, nz) || 1;
          nx /= l; ny /= l; nz /= l;
          for (let w = 0; w < 9; w += 3) {
            nor[o + w] = nx; nor[o + w + 1] = ny; nor[o + w + 2] = nz;
            rgb[o + w] = r; rgb[o + w + 1] = gg; rgb[o + w + 2] = b;
          }
          o += 9;
        }
      }
    }
    nTris = o / 9; nGroups = ng;
    geo.setDrawRange(0, nTris * 3);
    for (const a of [aPos, aNor, aCol]) {
      a.clearUpdateRanges();
      if (o > 0) a.addUpdateRange(0, o);
      a.needsUpdate = true;
    }
    mesh.visible = nTris > 0;
    rebuilds++;
    lastMs = performance.now() - t;
  }

  console.info(`[trees-landscape] ${counts.trees} trees, ${counts.pits} pits, ${counts.kerbM.toFixed(0)} m mall kerb, ` +
    `${counts.fenceM.toFixed(0)} m fence, ${counts.beds} beds, ${counts.hedges} hedges, ${counts.rows} shrub rows, ${counts.shrubs} shrubs: ` +
    `${NG} groups, ${NP} pieces in ${(performance.now() - t0).toFixed(0)} ms`);

  return {
    mesh,
    counts, edging,
    solid,
    update(dt, ctx2) {
      const cam = ctx2.camera;
      camPos.setFromMatrixPosition(cam.matrixWorld);
      camDir.set(-cam.matrixWorld.elements[8], -cam.matrixWorld.elements[9], -cam.matrixWorld.elements[10]);
      const scale = scaleNow();
      if (scale !== lastScale || camPos.distanceToSquared(lastPos) > L.rebuildMove * L.rebuildMove || camDir.dot(lastDir) < L.rebuildTurnCos) {
        lastPos.copy(camPos); lastDir.copy(camDir); lastScale = scale;
        rebuild(scale);
      }
    },
    stats() {
      return `trees-landscape: ${nGroups} groups, ${nTris.toLocaleString()} tris near, ${rebuilds} rebuilds (${lastMs.toFixed(1)} ms)`;
    },
  };
}

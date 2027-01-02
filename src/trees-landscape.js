// Soft landscape close up, and the plan of every tree. The trees themselves (shape, leaves, shadow,
// far pictures) are drawn by src/trees/; their pits, stakes' ground and planters by the parts of the
// street kit (tools/streets/parts/tree_pits.mjs and others).
//
//   ground.js     const plan = trees_landscape_plan(data)       kind, trunk, height, crown, pit
//   main.js       const land = createTreesLandscape(ctx)        -> { update(dt, ctx), stats() }
//
// The near layer (mall kerbs and fence, bed edging, shrubs, hedges) is ONE dynamic mesh (one draw
// call, no shadow pass). It is rebuilt only when the camera has moved a couple of metres or turned a
// few degrees: the pieces of every group (a run of kerb, fence, hedge or shrubs) whose sphere is in
// the frustum and within its distance are written into preallocated buffers, nearest radii first
// shrunk until the triangles fit the cap. Nothing is allocated while it runs.
//
// Sources: refs/survey/street-life-and-night.md, refs/survey/sidewalks.json (the Commonwealth Ave
// Mall "granite kerbs, low black iron fence at the edge, lawn, mature shade trees"),
// docs/streets/planting.md (kinds, sizes, pits). Trunks, lawn fences and hedges stop the player
// through src/street-solids.js; nothing else here is solid.

import * as THREE from 'three';
import { baked, breathe } from './baked.js';
import { landSlope, landY } from './land.js';
import { reservationTrees, treeAt } from './trees/place.js';
import { ARENA_TREES } from './arena-plaza.js';
import { STUVI_TREES, stuviTree } from './stuvi-grounds.js';
import { CDS_TREES, cdsTree, inCdsBed } from './cds-grounds.js';
import { COM_TREES, comTree } from './com-plaza.js';
import { KCB_TREES, kcbTree } from './kcb-grounds.js';
import { COURT_TREES } from './cummington-court.js';
import { hash01 } from './trees/hash.js';
import { leafy } from './foliage.js';
import { SHRUBS, shrub } from './shrubs.js';
import { METCALF_TREES, metcalfTree } from './metcalf-plaza.js';
import { snowy } from './snow.js';

// ---- Tunables ------------------------------------------------------------------------------
export const TREES_LANDSCAPE = {
  // near-layer distances (m, camera to a group's sphere) at the high preset; the quality preset's
  // building-detail band (main.js QUALITY.detailFar, 220 at high) scales them, and the cap
  land: 90,             // kerbs, fence, bed edging, hedges, shrubs
  capTris: 6500,        // triangles in the near mesh at the high preset (scaled like the radii)
  leaves: [7, 22],      // m: a shrub has all its leaves, some of them (src/shrubs.js); less far where that is too much
  refDetailFar: 220,
  rebuildMove: 2,       // m the camera moves before the near mesh is rebuilt
  rebuildTurnCos: Math.cos(5 * Math.PI / 180),
  mallX: [1035, 1575],  // east of Kenmore: the Commonwealth Ave Mall's lawns lie between these x
  // Newbury St between Kenmore and Charlesgate West (its north side: low shrubs at the wall)
  backOfBlock: { x: [1020, 1570], z: [195, 225], doors: [[1128.5, 206.8]] }, // doors: kept clear, 1.4 m round (531's service door)
};

const COL = {
  brick: 0x9a4b38,      // brick edging, a little darker than the brick band
  granite: 0xb9b8b2,    // pale grey granite kerb (survey: "pale grey granite kerb")
  fence: 0x24272a,      // low black iron fence
  hedge: 0x4f7d45,
  shrub: [0x5d8f4e, 0x6b9a52, 0x527f4a, 0x77a35a],
  soil: 0x5a4030,       // the mulched strip under a row at a wall
};

/** Tree pit types. */
export const TL_PIT = { none: 0, kerb: 1, plain: 2 };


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

// ---- per-tree plan (src/trees/, the street kit and the near layer read it) -----------------

/**
 * Every tree: x, z, kind, trunk width at 1.37 m, height, crown width (m), summer tint or 0, and its pit.
 * `plan.trees` is the list; the typed arrays hold the same for quick reading:
 *   girth   trunk width (m)     trunkH  height of the first limbs     radius  half the crown's width
 *   pit     none (lawn, reservation), kerb (a street tree: the long pit that touches the kerb) or
 *           plain (car parks, plazas); pitYaw turns it along the street
 *   kerb    distance from the trunk to the kerb line; kerbX, kerbZ point from the trunk to it
 */
export function trees_landscape_plan(data) {
  const T = data.trees ?? [], ix = trees_landscape_index(data), L = TREES_LANDSCAPE;
  const near = {}, motor = {}, svc = {}, list = [], pits = [];
  const isMain = (r) => MAIN.has(r.k), isMotor = (r) => MOTOR.has(r.k), isSvc = (r) => r.k === 'service', isWay = (r) => r.k !== 'service' && !MOTOR.has(r.k);
  const kinds = data.records?.treeKinds ?? [];
  const water = polySet(data.areas?.water);
  for (let i = 0; i + 1 < T.length; i += 2) {
    const x = T[i], z = T[i + 1], info = data.treeInfo?.[i >> 1] ?? null;
    let where = 'side', pit = TL_PIT.none;
    ix.roads.nearest(x, z, 16, isWay, near);
    const r = near.seg ? near.seg[5] : null;
    if (polyHit(ix.lawn, x, z) >= 0) {
      ix.roads.nearest(x, z, 45, isMotor, motor);
      let wet = false; if (z < -100 && water.length) for (let a = 0; a < 6.2 && !wet; a += 0.785) wet = polyHit(water, x + Math.cos(a) * 7, z + Math.sin(a) * 7) >= 0;
      where = x > L.mallX[0] && x < L.mallX[1] && r && near.d < 14 && r.k.startsWith('primary') ? 'mall' : wet ? 'bank' : motor.d < 45 ? 'river' : 'lawn';
    } else {
      const inPlaza = polyHit(ix.plaza, x, z) >= 0, inParking = polyHit(ix.parking, x, z) >= 0;
      ix.roads.nearest(x, z, 15, isMain, motor);
      ix.roads.nearest(x, z, 3, isSvc, svc);
      if (motor.seg && motor.d < 15 && !MOTOR.has(motor.seg[5].k)) where = 'avenue';
      else if (inParking || svc.d < 2.5) where = 'lot';
      else if (inPlaza) where = 'plaza';
      pit = r && near.d > 0.2 && near.d < 3.4 ? TL_PIT.kerb : inParking || inPlaza || where === 'avenue' || (r && near.d < 7) ? TL_PIT.plain : TL_PIT.none;
      if (!pit) { ix.paths.nearest(x, z, 3, null, motor); if (motor.seg && motor.d < 0) pit = TL_PIT.plain; } // far from any street, but in the middle of a walk
    }
    const t = treeAt(x, z, where, info, kinds);
    t.pit = pit; t.yaw = near.seg ? segYaw(near.seg) : 0;
    t.kerb = near.d; t.where = where; t.away = away(near.seg, x, z);
    list.push(t);
  }
  for (const t of reservationTrees(data, (x, z) => ix.roads.nearest(x, z, 6, null, near).d)) { t.pit = TL_PIT.none; t.yaw = t.away = 0; t.kerb = 9; t.where = 'track'; list.push(t); }
  for (const m of METCALF_TREES) list.push(Object.assign(metcalfTree(treeAt, m), { pit: TL_PIT.none, yaw: 0.16, away: 0, kerb: 9, where: 'plaza' }));
  for (const [x, z, dbh, pit, shape] of [...ARENA_TREES, ...COURT_TREES]) {
    const t = Object.assign(treeAt(x, z, 'plaza', { kind: -1, dbh, room: 1.6 }, kinds), shape);
    t.pit = pit ? TL_PIT.plain : TL_PIT.none; t.yaw = 0.16; t.away = 0; t.kerb = 9; t.where = 'plaza'; list.push(t);
  }
  for (const row of STUVI_TREES) {
    const t = stuviTree(treeAt, row);
    t.pit = row[3] ? TL_PIT.plain : TL_PIT.none; t.yaw = 0.16; t.away = 0; t.kerb = 9; t.where = 'plaza'; list.push(t);
  }
  for (const row of COM_TREES) { const t = comTree(treeAt, row); t.pit = TL_PIT.none; t.yaw = 0.16; t.away = 0; t.kerb = 9; t.where = 'plaza'; list.push(t); }
  for (const row of KCB_TREES) list.push(Object.assign(kcbTree(treeAt, row), { pit: row[4] ? TL_PIT.plain : TL_PIT.none, yaw: -0.16, away: 0, kerb: 9, where: 'plaza' }));
  for (const row of CDS_TREES) list.push(Object.assign(cdsTree(treeAt, row), { pit: inCdsBed(row[0], row[1]) ? TL_PIT.none : TL_PIT.plain, yaw: -0.16, away: 0, kerb: 9, where: 'plaza' }));
  for (const c of data.cover?.trees ?? []) { // back yards, groves: seen from the air (src/cover.js)
    const t = c.place === 'shrub' ? { x: c.x, z: c.z, kind: 'shrub', dbh: 0.03, h: 0.9 + 0.9 * hash01(c.x, c.z, 73), w: 1.2 + 0.8 * hash01(c.x, c.z, 74), tint: 0, bloom: 0, row: true } : treeAt(c.x, c.z, c.place, { kind: -1, room: c.room }, kinds);
    t.pit = c.place === 'plaza' ? TL_PIT.plain : TL_PIT.none; t.yaw = t.away = 0; t.kerb = 9; t.where = c.place; list.push(t);
  }
  // planting places that stand empty (city records)
  for (const { x, z } of data.records?.pits ?? []) {
    ix.roads.nearest(x, z, 15, isWay, near);
    if (near.seg && polyHit(ix.lawn, x, z) < 0) pits.push({ x, z, away: away(near.seg, x, z), kerb: near.d });
  }
  const n = list.length, F = (f) => Float32Array.from(list, f);
  return {
    n, trees: list, emptyPits: pits, index: ix,
    x: F((t) => t.x), z: F((t) => t.z), pit: Uint8Array.from(list, (t) => t.pit), pitYaw: F((t) => t.yaw), pitHalf: F(() => 0.61),
    height: F((t) => t.h), trunkH: F((t) => Math.min(t.h * 0.34, 4)), radius: F((t) => t.w / 2), girth: F((t) => t.dbh),
    form: new Uint8Array(n),
  };
}

/** The turn that points +z from the street toward (x, z). */
function away(s, x, z) {
  if (!s) return 0;
  const ex = s[2] - s[0], ez = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * ex + (z - s[1]) * ez) / (ex * ex + ez * ez || 1)));
  return Math.atan2(x - s[0] - ex * t, z - s[1] - ez * t);
}
function segYaw(s) { return Math.atan2(s[2] - s[0], s[3] - s[1]); }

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
  flare: 0, limb: 1, box: 2, kerb: 3, quad: 4, octa: 5, ico: 6, post: 7,
  dome: 8, // and its other versions; TPL.leaves of them on, the same with leaves
};
/** Corners alone to corners with their triangle's normal and a tone of 1. */
function facet(tri) {
  const out = new Float32Array(tri.length / 3 * 7);
  for (let i = 0, o = 0; i < tri.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = tri.subarray(i, i + 9), ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
    for (let k = 0; k < 9; k += 3, o += 7) out.set([tri[i + k], tri[i + k + 1], tri[i + k + 2], nx / l, ny / l, nz / l, 1], o);
  }
  return out;
}
function makeTemplates() {
  const flat = [
    tplFrustum(6, 1, 0.64),                        // flare: matches the trunk's 6 sides
    tplFrustum(4, 1, 0.55, Math.PI / 4),           // limb
    tplBox('tnsew'),                               // box (hedge)
    tplBox('tns'),                                 // kerb / rail: top and both long sides
    tplBox('t').map((v, k) => (k % 3 === 1 ? 0 : v)), // quad on y = 0 (soil, grate bars)
    tplFrom(new THREE.OctahedronGeometry(1, 0)),   // shrub
    tplFrom(new THREE.IcosahedronGeometry(1, 0)),  // canopy lobe
    tplBox('nsew'),                                // fence post
  ];
  return [...flat.map(facet), ...[0, 1, 2].flatMap((level) => Array.from({ length: SHRUBS }, (_, v) => shrub(v, level)))];
}

// ---- the near layer ------------------------------------------------------------------------

/**
 * @param ctx  needs ctx.ground (with treePlan from ground.js), ctx.collision, ctx.scene,
 *             ctx.camera, ctx.frustum; reads ctx.culling's building-detail band for the preset
 */
/** seats: benches ({ x, z }) that no shrub grows through. */
export async function createTreesLandscape(ctx, { seats = [] } = {}) {
  const atSeat = (x, z) => seats.some((s) => Math.abs(s.x - x) < 1.8 && Math.abs(s.z - z) < 1.8);
  const underSeat = (x, z) => seats.some((s) => { // on the ground a bench and the feet of who sits there take up
    const dx = x - s.x, dz = z - s.z; if (dx * dx + dz * dz > 4) return false;
    const c = Math.cos(s.h ?? 0), n = Math.sin(s.h ?? 0), across = Math.abs(dx * c - dz * n), front = dx * n + dz * c;
    return across < 1.25 && front > -0.55 && front < 0.95;
  });
  const t0 = performance.now();
  const L = TREES_LANDSCAPE;
  const data = ctx.ground.data;
  const plan = ctx.ground.treePlan ?? trees_landscape_plan(data);
  const ix = plan.index ?? trees_landscape_index(data);
  await breathe();
  const tpl = makeTemplates();
  await breathe();
  const tplTris = tpl.map((a) => a.length / 21);

  // pieces: template, 3x4 affine (row-major: m0 m1 m2 tx / m4 m5 m6 ty / m8 m9 m10 tz), colour
  const pTpl = [], pMat = [], pCol = [];
  // groups: x, y, z, radius (sphere), kind, first piece, piece count, triangles
  const gX = [], gY = [], gZ = [], gR = [], gKind = [], gFirst = [], gCount = [], gTris = [], gShrubs = [];
  const KIND_LAND = 0;
  const solid = []; // what of it stops the player (src/street-solids.js): the lawn fences and hedges
  const edging = []; // the mall's kerbs and fences, [height, ax, az, bx, bz, ...] (tools/test_roadnet.mjs)
  const counts = { kerbM: 0, fenceM: 0, hedges: 0, rows: 0, shrubs: 0, beds: 0, at: [] };

  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), sv = new THREE.Vector3(), tv = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  const lin = (hex) => { col.setHex(hex); return [col.r, col.g, col.b]; };
  let gOpen = -1, gTrisAcc = 0, gShrubsAcc = 0;
  function beginGroup(kind) { gOpen = pTpl.length; gTrisAcc = gShrubsAcc = 0; gKind.push(kind); }
  function endGroup(x, y, z, r) {
    gX.push(x); gY.push(y); gZ.push(z); gR.push(r);
    gFirst.push(gOpen); gCount.push(pTpl.length - gOpen); gTris.push(gTrisAcc); gShrubs.push(gShrubsAcc);
  }
  function piece(t, matrix, rgb) {
    const e = matrix.elements; // column-major
    pTpl.push(t);
    pMat.push(e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]);
    pCol.push(rgb[0], rgb[1], rgb[2]);
    gTrisAcc += tplTris[t]; if (t >= TPL.dome) gShrubsAcc++;
  }
  /** a shrub: its version, turn and green by its place */
  const bush = (x, z, sx, h, sz, salt) => put(TPL.dome + Math.floor(hash01(x, z, salt + 100) * SHRUBS), x, 0, z, hash01(x, z, salt) * 6.28, sx, h, sz, shrubRGB[Math.floor(hash01(x, z, salt + 1) * 4)]);
  /** template t at (x, y, z), turned by yaw about +y, scaled (sx, sy, sz) */
  const fall = {};
  function put(t, x, y, z, yaw, sx, sy, sz, rgb) {
    qq.setFromAxisAngle(up, yaw);
    // on the slopes down to the parkway: so deep that it does not float on its lower side
    landSlope(x, z, fall); const c = Math.cos(yaw), s = Math.sin(yaw), sink = (Math.abs(fall.a * c - fall.b * s) * sx + Math.abs(fall.a * s + fall.b * c) * sz) * (t === TPL.dome ? 0.8 : 0.5);
    piece(t, m4.compose(tv.set(x, y + landY(x, z) - sink, z), qq, sv.set(sx, sy, sz)), rgb);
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

  /** The end of a kerb: from (x, z), where it is h high, down to nothing len m on along (ux, uz). */
  function sink(x, z, ux, uz, len, w, h, rgb) {
    m4.set(-ux * len, 0, uz * w, x + ux * len / 2, h, h, 0, -h / 2, -uz * len, 0, -ux * w, z + uz * len / 2, 0, 0, 0, 1);
    piece(TPL.kerb, m4, rgb);
  }

  /** Kerbs from the runs of edgeRuns: joined at the corners, and down into the ground where they stop in the open. each(run, length): after every piece. */
  function layKerbs(runs, w, h, rgb, each) {
    const key = (x, z) => `${Math.round(x * 20)},${Math.round(z * 20)}`, from = new Map(), to = new Map(), dir = (q) => { const l = Math.hypot(q[2] - q[0], q[3] - q[1]); return [(q[2] - q[0]) / l, (q[3] - q[1]) / l, l]; };
    for (const q of runs) { from.set(key(q[0], q[1]), q); to.set(key(q[2], q[3]), q); }
    // round a corner both go on by half their width, so that no wedge stays open outside
    const over = (q, o) => { if (!o) return 0; const [a, b] = dir(q), [c, d] = dir(o); return Math.min(0.2, (w / 2) * Math.sqrt(Math.max(0, 1 - (a * c + b * d)) / Math.max(0.05, 1 + (a * c + b * d)))); };
    for (const q of runs) {
      const [ax, az, bx, bz, , , last, first] = q, [ux, uz, len] = dir(q), fall = Math.min(0.7, len / 3), p0 = first ? fall : -over(q, to.get(key(ax, az))), p1 = last ? fall : -over(q, from.get(key(bx, bz)));
      beginGroup(KIND_LAND);
      run(TPL.kerb, ax + ux * p0, az + uz * p0, bx - ux * p1, bz - uz * p1, w, h, 0, rgb);
      if (first) sink(ax + ux * p0, az + uz * p0, -ux, -uz, fall, w, h, rgb);
      if (last) sink(bx - ux * p1, bz - uz * p1, ux, uz, fall, w, h, rgb);
      each?.(q, len);
      endGroup((ax + bx) / 2, 0.1, (az + bz) / 2, len / 2 + 0.3);
    }
  }

  const brickRGB = lin(COL.brick), shrubRGB = COL.shrub.map(lin);

  // ---- 2. Commonwealth Ave Mall lawns: granite kerb and low black iron fence -----------------
  const soilRGB = lin(COL.soil), granRGB = lin(COL.granite), fenceRGB = lin(COL.fence), hedgeRGB = lin(COL.hedge);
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
   * emit(ax, az, bx, bz, nx, nz, last, first) (last: nothing follows on from b; first: nothing comes
   * before a). Stretches that are together shorter than `whole` m are left out.
   */
  function edgeRuns(ring, flip, keep, least, off, emit, whole = 0) {
    const sg = (ringArea(ring) > 0 ? 1 : -1) * flip, E = [];
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const ax = ring[j], az = ring[j + 1], ex = ring[i] - ax, ez = ring[i + 1] - az, len = Math.hypot(ex, ez); if (len < 0.02) continue;
      const ux = ex / len, uz = ez / len, nx = -uz * sg, nz = ux * sg, n = Math.max(1, Math.round(len / 0.4)), runs = []; let cur = null;
      for (let k = 0; k < n; k++) { const s = ((k + 0.5) * len) / n; if (keep(ax + ux * s, az + uz * s, nx, nz)) { if (!cur) runs.push((cur = [(k * len) / n, 0])); cur[1] = ((k + 1) * len) / n; } else cur = null; }
      E.push({ ax, az, ux, uz, nx, nz, len, runs });
    }
    const m = E.length;
    /** metres that go on round the corners from edge i, one way or the other */
    const on = (i, way) => { let l = 0; for (let k = 1; k < m && l < whole; k++) { const e = E[(i + way * k + m * k) % m], r = e.runs.find((q) => (way > 0 ? q[0] < 1e-6 : q[1] > e.len - 1e-6)); if (!r) break; l += r[1] - r[0]; if (r[1] - r[0] < e.len - 1e-6) break; } return l; };
    for (let i = 0; i < m; i++) {
      const e = E[i], p = E[(i + m - 1) % m], q = E[(i + 1) % m];
      for (const [s0, s1] of e.runs) {
        const fromP = s0 < 1e-6 && p.runs.some((r) => r[1] > p.len - 1e-6), toQ = s1 > e.len - 1e-6 && q.runs.some((r) => r[0] < 1e-6);
        if (s1 - s0 < least && !fromP && !toQ) continue;
        if (s1 - s0 + (fromP ? on(i, -1) : 0) + (toQ ? on(i, 1) : 0) < whole) continue;
        // where the inner lines of two edges meet: off * tan(half the turn) along the edge
        const cut = (a, b) => { const c = a.ux * b.ux + a.uz * b.uz, t = (a.ux * b.nx + a.uz * b.nz); return Math.max(-0.6, Math.min(1.5, (-off * t) / Math.max(0.15, 1 + c))); };
        const a0 = s0 + (fromP ? cut(p, e) : 0), a1 = s1 - (toQ ? cut(e, q) : 0); if (a1 - a0 < 0.05) continue;
        const k = Math.max(1, Math.ceil((a1 - a0) / 6));
        for (let h = 0; h < k; h++) { const t0 = a0 + ((a1 - a0) * h) / k, t1 = a0 + ((a1 - a0) * (h + 1)) / k; emit(e.ax + e.ux * t0 + e.nx * off, e.az + e.uz * t0 + e.nz * off, e.ax + e.ux * t1 + e.nx * off, e.az + e.uz * t1 + e.nz * off, e.nx, e.nz, h === k - 1 && !toQ, h === 0 && !fromP); }
      }
    }
  }
  function inwardOk(ring, nx, nz, x, z) { return inRing(ring, x + nx * 0.8, z + nz * 0.8); }

  // (where they run is the slow part of all this: found at build time, src/baked.js)
  const mall = await baked('mall-edges', () => {
  const water = polySet(data.areas?.water);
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
    // (one lawn of the map reaches over the Muddy River: no edge of it on the water)
    const wet = (x, z) => polyHit(water, x, z) >= 0;
    const kerbHere = (x, z, nx, nz) => pathClear(x, z, 0.12) && streetClear(x, z, 0.5) && !lawnOn(x - nx * 0.4, z - nz * 0.4) && !wet(x, z) && !wet(x + nx * 0.45, z + nz * 0.45);
    // where the lawn runs up to the carriageway the street's own kerb is its edge (src/street-kerbs.js)
    const edgeHere = (x, z, nx, nz) => kerbHere(x, z, nx, nz) && !(ctx.surface?.kerbDist(x, z) < 0.7);
    const fenceHere = (x, z, nx, nz) => kerbHere(x, z, nx, nz) && !roadClear(x, z, 4) && streetClear(x + nx * 0.45, z + nz * 0.45, 0.8) && pathClear(x + nx * 0.45, z + nz * 0.45, 0.6);
    edgeRuns(ring, flip, edgeHere, 0.4, 0.075, (...run) => { kerbs.push(run.map(Number)); }, 6);
    edgeRuns(ring, flip, fenceHere, 2, 0.45, (...run) => { fences.push(run.map(Number)); });
  }
  return { kerbs, fences };
  });
    // granite kerb on the lawn's edge (READ granite; 0.12 m high, 0.15 wide ESTIMATE)
    layKerbs(mall.kerbs, 0.15, 0.12, granRGB, ([ax, az, bx, bz], len) => { edging.push(0.12, ax, az, bx, bz); counts.kerbM += len; });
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
    await breathe();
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
    // (the edging stops at a bench that stands on the edge of the bed: it would go through the sitter's legs)
    const rim = []; edgeRuns(ring, flip, (x, z, nx, nz) => pathClear(x, z, 0.3) && roadClear(x, z, 0.5) && !underSeat(x + nx * 0.1, z + nz * 0.1), 1, 0.1, (...q) => { rim.push(q); }, 2);
    layKerbs(rim, 0.2, 0.16, brickRGB);
    walkRing(ring, 2.2, (x, z) => pathClear(x, z, 0.3) && roadClear(x, z, 0.5), (ax, az, bx, bz, nx0, nz0) => {
      const nx = nx0 * flip, nz = nz0 * flip;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      beginGroup(KIND_LAND);
      // a shrub just inside the edging, not under a trunk
      const sx = mx + nx * 0.75, sz = mz + nz * 0.75;
      if (inRing(ring, sx, sz) && !atSeat(sx, sz) && !treeNear(sx, sz, 1.3) && pathClear(sx, sz, 0.8)) {
        const h = 0.45 + hash01(sx, sz, 61) * 0.3;
        bush(sx, sz, 0.6, h, 0.55, 62);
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
    await breathe();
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
          landSlope((x0 + x1) / 2, (z0 + z1) / 2, fall);
          if (Math.hypot(fall.a, fall.b) < 0.3) run(TPL.box, x0, z0, x1, z1, hedgy ? 1.05 : 1.25, 0.035, 0, soilRGB); // (level: on the slope to the river it would lie in the ground) // also where the ground at the wall is paved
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
              if (atSeat(sx, sz)) continue;
              const h = 0.55 + hash01(sx, sz, 72) * 0.4;
              bush(sx, sz, 0.6, h, 0.55, 73);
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
            run(TPL.box, x0, z0, x1, z1, 0.85, 0.035, 0, soilRGB);
            for (let u = 0; u < n; u++) {
              const tt = (u + 0.5) / n, sx = x0 + (x1 - x0) * tt, sz = z0 + (z1 - z0) * tt;
              const h = 0.4 + hash01(sx, sz, 80) * 0.25;
              bush(sx, sz, 0.42, h, 0.36, 81);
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
    kind: Uint8Array.from(gKind), first: Uint32Array.from(gFirst), count: Uint16Array.from(gCount), tris: Uint16Array.from(gTris), shrubs: Uint16Array.from(gShrubs),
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
  const material = snowy(leafy(new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true }), { mulch: true, bright: 0.5, cards: true }), 'green');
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
  const radii = new Float32Array(1);
  let leaves = 1; // how far the shrubs have leaves, of L.leaves
  const level = (d) => (d < L.leaves[0] * leaves ? 2 : d < L.leaves[1] * leaves ? 1 : 0);
  const trisOf = (g, l) => G.tris[g] + G.shrubs[g] * (tplTris[TPL.dome + l * SHRUBS] - tplTris[TPL.dome]);

  function scaleNow() {
    const far = ctx.culling?.tunables?.bands?.['building-detail']?.far ?? L.refDetailFar;
    return Math.min(MAX_SCALE, Math.max(0.4, far / L.refDetailFar));
  }

  function rebuild(scale) {
    const t = performance.now();
    const cx = camPos.x, cy = camPos.y, cz = camPos.z;
    const rMax = L.land * scale;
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
    // fewer leaves, then shorter radii, until the triangles fit
    const cap = L.capTris * scale;
    radii[0] = L.land * scale; leaves = 1;
    let total = 0;
    for (let it = 0; it < 14; it++) {
      total = 0;
      for (let k = 0; k < ns; k++) { const g = sel[k]; if (selD[k] <= radii[G.kind[g]]) total += trisOf(g, level(selD[k])); }
      if (total <= cap) break;
      if (it < 6) leaves *= it < 5 ? 0.75 : 0; else radii[0] *= 0.85;
    }
    // write
    let o = 0, ng = 0;
    for (let k = 0; k < ns; k++) {
      const g = sel[k];
      if (selD[k] > radii[G.kind[g]]) continue;
      const lod = level(selD[k]) * SHRUBS;
      if ((o / 9) + trisOf(g, level(selD[k])) > capMax) break;
      ng++;
      for (let p = G.first[g], pe = p + G.count[g]; p < pe; p++) {
        const t = P.tpl[p], src = tpl[t < TPL.dome ? t : t + lod], m = P.m, mo = p * 12;
        const m0 = m[mo], m1 = m[mo + 1], m2 = m[mo + 2], m3 = m[mo + 3], m4_ = m[mo + 4], m5 = m[mo + 5], m6 = m[mo + 6], m7 = m[mo + 7];
        const m8 = m[mo + 8], m9 = m[mo + 9], m10 = m[mo + 10], m11 = m[mo + 11];
        const r = P.c[p * 3], gg = P.c[p * 3 + 1], b = P.c[p * 3 + 2];
        for (let v = 0; v < src.length; v += 7, o += 3) {
          const x = src[v], y = src[v + 1], z = src[v + 2], a = src[v + 3], e = src[v + 4], f = src[v + 5], tone = src[v + 6];
          pos[o] = m0 * x + m1 * y + m2 * z + m3; pos[o + 1] = m4_ * x + m5 * y + m6 * z + m7; pos[o + 2] = m8 * x + m9 * y + m10 * z + m11;
          // the normal by the cofactors (mirrored scales do not occur), as long as it was
          const nx = (m5 * m10 - m6 * m9) * a + (m6 * m8 - m4_ * m10) * e + (m4_ * m9 - m5 * m8) * f;
          const ny = (m2 * m9 - m1 * m10) * a + (m0 * m10 - m2 * m8) * e + (m1 * m8 - m0 * m9) * f;
          const nz = (m1 * m6 - m2 * m5) * a + (m2 * m4_ - m0 * m6) * e + (m0 * m5 - m1 * m4_) * f;
          const l = Math.sqrt((a * a + e * e + f * f) / (nx * nx + ny * ny + nz * nz));
          nor[o] = nx * l; nor[o + 1] = ny * l; nor[o + 2] = nz * l;
          rgb[o] = r * tone; rgb[o + 1] = gg * tone; rgb[o + 2] = b * tone;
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

  console.info(`[trees-landscape] ${counts.kerbM.toFixed(0)} m mall kerb, ` +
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

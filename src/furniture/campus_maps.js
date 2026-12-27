// The campus map signs on the sidewalks: a waist-high red table with a tilted map on it, and beside most of them a square red pillar,
// head and shoulders above a person, that carries a picture and no map. campusmap: the table; campuspillar: the pillar, v 0 west,
// 1 central, 2 east (the word on its top panel).
// Places, shapes and colours: refs/survey/campus-maps.md (from dated photos and OpenStreetMap; sizes by eye, +-10 %: ESTIMATE).
// The real ones carry the university's name; ours say no more than CAMPUS MAP, YOU ARE HERE and WEST, CENTRAL or EAST.
// The map is our own, out of the game's OpenStreetMap data (tools/make_campus_map.mjs), as flat triangles: no texture. It has north
// at the far edge on every table (whether the one on the south side is printed the other way round: NOT RESOLVED).
// +z: the reader's side. Close-ups: tools/streets/parts/campus_maps.mjs. No lamp was seen on any: they do not glow.
import * as K from '../../tools/streets/kit.mjs';
import { WINDOW, MAP_MID } from './campus-map-data.js';
export const id = 'campus_maps';
const flat = (color) => ({ color, kind: 'plain', vary: 0 });
export const materials = {
  campus_maps_red: { color: 0xb5202a, kind: 'paint', vary: 0.03 }, campus_maps_joint: flat(0x7e1820), campus_maps_pale: flat(0xe9dada),
  campus_maps_strip: { color: 0xaeb3b6, kind: 'metal', vary: 0.03 }, campus_maps_cap: { color: 0x7c7f82, kind: 'metal', vary: 0.03 },
  campus_maps_foot: { color: 0x98908a, kind: 'stone', vary: 0.05 },
  campus_maps_plum: flat(0x7a2f73), campus_maps_slate: flat(0x3e4668), campus_maps_coral: flat(0xc9483e), campus_maps_sand: flat(0xe3b98a),
  campus_maps_ground: flat(0xd9dedb), campus_maps_water: flat(0xa9d3e6), campus_maps_green: flat(0xc4ddb4), campus_maps_street: flat(0xf4f4f0), campus_maps_pike: flat(0xc3c8ca),
  campus_maps_avenue: flat(0xf1e3b0), campus_maps_house: flat(0xb9b5ae), campus_maps_campus: flat(0xb8323a),
  campus_maps_ink: flat(0x2b2f33), campus_maps_bar: flat(0x4a5560), campus_maps_line: flat(0xa3abae), campus_maps_lines: flat(0xc6cccb), campus_maps_dot: flat(0xf2b600),
};

// ---- the table ---------------------------------------------------------------------------------------
/** w by d by h of the box, the slab's width, slope length and thickness, height of its middle, its tilt; the face: half width, and
 *  from the far edge (z -0.39) down to `split` the map, below it the index. */
export const TABLE = { w: 0.75, d: 0.45, foot: 0.08, W: 1.35, D: 0.86, t: 0.05, y: 0.92, z: 0.01, tilt: Math.atan2(0.36, 0.78), half: 0.635, edge: 0.39, split: 0.035 };
/** Underside of the slab over z. */
export const under = (z) => TABLE.y - TABLE.t / Math.cos(TABLE.tilt) - (z - TABLE.z) * Math.tan(TABLE.tilt);
/** Draw fn(o) on the tilted face: x to the reader's right, z towards the reader, y up from the face. */
export const onFace = (o, fn) => o.put([0, TABLE.y, TABLE.z], [TABLE.tilt, 0, 0], fn);
const KX = (2 * TABLE.half) / (WINDOW.a1 - WINDOW.a0), KZ = (TABLE.split + TABLE.edge) / (WINDOW.b1 - WINDOW.b0);
const sheet = (a, b) => [(a - WINDOW.a0) * KX - TABLE.half, (b - WINDOW.b0) * KZ - TABLE.edge];
/** World x, z -> x, z on the face. */
export const onMap = (x, z) => sheet((x - WINDOW.x0) * WINDOW.ux + (z - WINDOW.z0) * WINDOW.uz, (z - WINDOW.z0) * WINDOW.ux - (x - WINDOW.x0) * WINDOW.uz);
/** The layers of the map, from below up. */
const LAYERS = ['water', 'green', 'street', 'pike', 'avenue', 'house', 'campus'], LEVEL = { water: 1, green: 1, street: 2, pike: 3, avenue: 4, house: 5, campus: 5 };
/** Four-sided faces [a, b, a, b, a, b, a, b, ...] of each layer (tools/make_campus_map.mjs), `step` m of air between two layers. */
export function drawMap(o, data, step) {
  for (const k of LAYERS) for (let i = 0, T = data[k] ?? []; i < T.length; i += 8) {
    const q = [0, 2, 4, 6].map((j) => { const [x, z] = sheet(T[i + j], T[i + j + 1]); return [x, LEVEL[k] * step, z]; });
    if (T[i + 4] === T[i + 6] && T[i + 5] === T[i + 7]) o.tri(`campus_maps_${k}`, q[0], q[1], q[2]); else o.quad(`campus_maps_${k}`, ...q);
  }
}
/** A flat rectangle on the face. */
export const patch = (o, mat, x0, x1, z0, z1, y) => o.quad(mat, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]);
export function dot(o, x, z, y, r, n) {
  const ring = (R, h) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [x + Math.sin(a) * R, h, z + Math.cos(a) * R]; });
  o.poly('campus_maps_ink', ring(r * 1.45, y)); o.poly('campus_maps_dot', ring(r, y + 0.002));
}
/** The box under the slab, its top cut to the slab's tilt. */
export function tableBox(o, inset = 0) {
  const { w, d, foot } = TABLE, a = w / 2, b = d / 2, y = foot - inset, f = under(b) + 0.01, k = under(-b) + 0.01, m = 'campus_maps_red';
  o.quad(m, [-a, y, b], [a, y, b], [a, f, b], [-a, f, b]); o.quad(m, [a, y, -b], [-a, y, -b], [-a, k, -b], [a, k, -b]);
  o.quad(m, [a, y, b], [a, y, -b], [a, k, -b], [a, f, b]); o.quad(m, [-a, y, -b], [-a, y, b], [-a, f, b], [-a, k, -b]);
}

// ---- the pillar --------------------------------------------------------------------------------------
export const PILLAR = { w: 0.6, h: 3.3, foot: 0.2, footW: 0.64, cap: 0.06, rows: 5, strip: 0.03 };
export const WORD = ['WEST', 'CENTRAL', 'EAST'];
/** Bottom and top of row i of panels, from below. */
export const row = (i) => { const p = (PILLAR.h - PILLAR.cap - PILLAR.foot) / PILLAR.rows; return [PILLAR.foot + i * p + PILLAR.strip / 2, PILLAR.foot + (i + 1) * p - PILLAR.strip / 2]; };
/** Our own picture for the pillar's front, in the pillar's metres: [material, corners from below left], from behind to the front. */
export const PICTURE = [
  ['plum', -0.27, 0.27, 1.5, 2.63], ['coral', -0.27, 0.27, 1.05, 1.95],                // an evening sky
  ['sand', -0.05, 0.11, 1.62, 1.78],                                                   // the sun
  ['slate', -0.27, -0.12, 0.75, 2.2], ['slate', -0.12, 0.03, 0.75, 1.5], ['slate', 0.03, 0.16, 0.75, 1.3], ['slate', 0.16, 0.27, 0.75, 1.72], // houses
  ['plum', -0.27, 0.27, 0.2, 0.75], ['coral', -0.27, 0.05, 0.42, 0.5], ['sand', -0.1, 0.27, 0.58, 0.63],                                   // their light on the river
];
/** Draw fn(o) on side k (0 the front) of the pillar: z = 0 is the side's face. */
export const onSide = (o, k, fn) => o.put([Math.sin((k * Math.PI) / 2) * PILLAR.w / 2, 0, Math.cos((k * Math.PI) / 2) * PILLAR.w / 2], [0, (k * Math.PI) / 2, 0], fn);
export const upright = (o, mat, x0, x1, y0, y1, z) => o.quad(mat, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
/** The picture, cut by the bands between the rows. */
export function picture(o, z, step) {
  PICTURE.forEach(([m, x0, x1, y0, y1], i) => { for (let r = 0; r < 4; r++) { const [a, b] = row(r), lo = Math.max(a, y0), hi = Math.min(b, y1); if (hi > lo + 0.01) upright(o, `campus_maps_${m}`, x0, x1, lo, hi, z + i * step); } });
}

export const types = {
  campusmap: { size: 0.7, solid: [0.68, 0.4, 1.1], each: true,
    mid(o, v, it) {
      K.box(o, 'campus_maps_foot', 0.79, 0.08, 0.49, { bevel: 0 });
      tableBox(o);
      onFace(o, () => {
        const { half, edge, split } = TABLE, [x, z] = onMap(it.x, it.z);
        K.box(o, 'campus_maps_red', TABLE.W, TABLE.t, TABLE.D, { bevel: 0, open: '', at: [0, -TABLE.t, 0] });
        patch(o, 'campus_maps_ground', -half, half, -edge, edge, 0.004);
        o.put([0, 0.004, 0], null, () => drawMap(o, MAP_MID, 0.004));
        patch(o, 'campus_maps_bar', -half, half, split, split + 0.055, 0.008);
        for (const s of [-1, 0, 1]) patch(o, 'campus_maps_lines', s * 0.42 - 0.16, s * 0.42 + 0.16, 0.13, 0.35, 0.008);
        dot(o, x, z, 0.03, 0.018, 6);
      });
    },
    far(o) {
      tableBox(o, TABLE.foot);
      onFace(o, () => { K.box(o, 'campus_maps_red', TABLE.W, TABLE.t, TABLE.D, { bevel: 0, at: [0, -TABLE.t, 0] }); patch(o, 'campus_maps_ground', -TABLE.half, TABLE.half, -TABLE.edge, TABLE.edge, 0.012); });
    } },
  campuspillar: { size: 0.42, solid: [0.32, 0.32, PILLAR.h],
    mid(o) {
      const { w, h, foot, footW, cap, rows, strip } = PILLAR, a = w / 2 - strip;
      K.box(o, 'campus_maps_foot', footW, foot, footW, { bevel: 0 });
      K.box(o, 'campus_maps_strip', w, h - cap - foot, w, { bevel: 0, open: '-y +y', at: [0, foot, 0] });
      K.box(o, 'campus_maps_cap', footW, cap, footW, { bevel: 0, open: '', at: [0, h - cap, 0] });
      for (let k = 0; k < 4; k++) onSide(o, k, () => {
        for (let r = k ? 0 : rows - 1; r < rows; r++) upright(o, 'campus_maps_red', -a, a, ...row(r), 0.006);
        if (k) for (const y of [2.32, 2.2]) upright(o, 'campus_maps_pale', -0.2, 0.12, y, y + 0.03, 0.012); else { picture(o, 0.006, 0.006); upright(o, 'campus_maps_pale', -0.19, 0.19, 2.92, 3.0, 0.012); }
      });
    },
    far(o) {
      K.box(o, 'campus_maps_red', PILLAR.w, PILLAR.h - 0.06, PILLAR.w, { bevel: 0 });
      onSide(o, 0, () => { upright(o, 'campus_maps_plum', -0.27, 0.27, 1.75, 2.63, 0.02); upright(o, 'campus_maps_slate', -0.27, 0.27, 0.2, 1.75, 0.02); });
    } },
};

/** The known places: [name, table x, z, pillar x, z (null: none seen), rotation (+z to the reader), error of the place in m]. */
export const SITES = [
  ['M1', [435.6, 31.0], [437.7, 31.3], -0.16, 3],
  ['M2', [107.0, -24.5], [105.3, -25.8], -0.17, 5],
  ['M3', null, [-46, -74], -0.16, 4],
  ['M4', [-96.4, -54.8], null, -0.1, 3],                    // mapped at (-96.3, -56.0), in the fence of the lawn: on the walk before it
  ['M5', [-469.6, -116.9], [-467.5, -116.7], -0.16, 3],   // the pillar was worked out at (-470.3, -118.7), on the car park's asphalt here: on the grass strip
  ['M6', [-640.0, -144.7], [-638.0, -145.0], -0.16, 2],   // mapped at (-641.9, -144.9), before the door of 881: 1.9 m east, clear of the way in
  ['M7', [-889.9, -185.2], [-891.7, -186.0], -0.18, 6],
  ['M8', [613.6, 109.4], [615.5, 109.8], 2.99, 1.5],       // 0.8 m before the low wall, not on it
  ['M9', null, [836.5, 94.5], 1.92, 2],
  ['M10', [133.3, 223.9], null, 1.93, 1],
  ['M11', [32.3, 309.3], null, -1.71, 3],
];
/** Which word stands on a pillar at x: one photo shows "central" on M2; where it changes is an ESTIMATE. */
const area = (x) => (x < -330 ? 0 : x < 300 ? 1 : 2);

export function place(P) {
  /** The nearest free place within `most` m: first one off the walking lines, then one on them. The reader's stand (0.95 m in front of
   *  a table) has to be free of walls too. */
  const settle = (x, z, h, w, d, most, table) => {
    const fits = (px, pz, walkOk) => {
      if (!P.room(px, pz, h, w, d, { walkOk, apart: 0.2 })) return false;
      if (!table) return true;
      const [rx, rz] = P.local(px, pz, h, 0, 0.95);
      return P.collision.isFree(rx, rz, 0.35) && P.level(rx, rz);
    };
    for (const walkOk of [false, true]) for (let r = 0; r <= most; r += 0.2) {
      const n = r ? Math.ceil(r * 14) : 1;
      for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (fits(px, pz, walkOk)) return { x: px, z: pz, d: r, walkOk }; }
    }
    return null;
  };
  for (const [name, t, p, h] of SITES) {
    let dx = 0, dz = 0;
    if (t) {
      const q = P.tally('campusmap', settle(...t, h, TABLE.W, 0.8, 2.2, true));
      if (q) {
        const it = P.addBox('campusmap', q.x, q.z, h, 0, TABLE.W, 0.8, { site: name });
        P.keep(...P.local(it.x, it.z, h, 0, 0.95), 0.4);
        dx = q.x - t[0]; dz = q.z - t[1];
      }
    }
    if (p) {
      const q = P.tally('campuspillar', settle(p[0] + dx, p[1] + dz, h, PILLAR.footW, PILLAR.footW, 2.2, false));
      if (q) P.addBox('campuspillar', q.x, q.z, h, area(q.x), PILLAR.footW, PILLAR.footW, { site: name });
    }
  }
}

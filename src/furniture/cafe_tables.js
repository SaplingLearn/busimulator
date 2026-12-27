// Tables outdoors. v: 0, 1 a small steel table and two chairs in front of a cafe (0 square, 1 round), 2 the same with a third chair,
// 3 a timber picnic table with its benches. +x along the row (the chairs of a set face each other along x).
// Picnic tables stand where the map records them (R.tables). The cafes are the mapped places with seats outside that the study
// lists (docs/streets/furniture.md 1.5, source MAP); which way a row runs and how many sets: ESTIMATE. Sizes ESTIMATE, common ones.
import * as K from '../../tools/streets/kit.mjs';
import { rand } from './shared.js';
import { STUVI_TABLES } from '../stuvi-grounds.js';
export const id = 'cafe_tables';
const wood = (color) => ({ color, kind: 'wood', vary: 0.1 });
export const materials = {
  cafe_tables_steel: { color: 0x232528, kind: 'paint', vary: 0.05 }, cafe_tables_worn: { color: 0x4b4f53, kind: 'metal', vary: 0.07 },
  cafe_tables_top: { color: 0x33373b, kind: 'paint', vary: 0.05 },
  cafe_tables_wood: wood(0x8a7560), cafe_tables_wood_a: wood(0x96816a), cafe_tables_wood_b: wood(0x7c6955), cafe_tables_wood_frame: wood(0x6e5c4a),
};
export const SIZE = { top: 0.68, h: 0.74, seat: 0.45, back: 0.84, out: 0.62, chair: 0.41, picnic: { l: 1.83, top: 0.74, h: 0.76, seat: 0.45, reach: 0.72 } };
export const boxOf = (v) => (v === 3 ? [1.86, 1.62] : v === 2 ? [2.0, 1.3] : [2.0, 0.8]);
/** Where the chairs of a set stand: [x, z, turn]; a chair's front is its +z. */
export const chairs = (v) => [[-SIZE.out, 0, Math.PI / 2], [SIZE.out, 0, -Math.PI / 2], ...(v === 2 ? [[0, -SIZE.out, 0]] : [])];
function setMid(o, v) {
  const T = SIZE.top / 2, m = 'cafe_tables_steel', c = SIZE.chair / 2;
  if (v === 1) K.lathe(o, 'cafe_tables_top', [[T, SIZE.h - 0.03], [T, SIZE.h]], { n: 10 }); else K.box(o, 'cafe_tables_top', 2 * T, 0.03, 2 * T, { bevel: 0, open: '', at: [0, SIZE.h - 0.03, 0] });
  K.bar(o, m, [0, 0.02, 0], [0, SIZE.h - 0.03, 0], 0.05, 0.05); for (const a of [0, 1]) o.put([0, 0, 0], [0, a * Math.PI / 2 + Math.PI / 4, 0], () => K.box(o, m, 0.5, 0.03, 0.045, { bevel: 0 }));
  for (const [x, z, t] of chairs(v)) o.put([x, 0, z], [0, t, 0], () => {
    K.box(o, m, 2 * c, 0.025, 2 * c, { bevel: 0, open: '', at: [0, SIZE.seat - 0.025, 0] });
    for (const s of [-1, 1]) { K.bar(o, m, [s * (c - 0.012), 0, c], [s * (c - 0.012), SIZE.seat, c - 0.03], 0.022, 0.022, { ends: false }); K.bar(o, m, [s * (c - 0.012), 0, -c - 0.03], [s * (c - 0.012), SIZE.back, -c - 0.03], 0.022, 0.022); }
    for (const y of [0.62, 0.76]) K.bar(o, m, [-c, y, -c - 0.03], [c, y, -c - 0.03], 0.012, 0.05);
  });
}
function picnicMid(o) {
  const P = SIZE.picnic, m = 'cafe_tables_wood';
  K.box(o, m, P.l, 0.04, P.top, { bevel: 0, open: '', at: [0, P.h - 0.04, 0] });
  for (const s of [-1, 1]) { K.box(o, m, P.l, 0.04, 0.26, { bevel: 0, open: '', at: [0, P.seat - 0.04, s * (P.reach - 0.11)] });
    const x = s * 0.62; for (const z of [-1, 1]) K.bar(o, 'cafe_tables_wood_frame', [x, 0, z * 0.6], [x, P.h - 0.04, z * 0.2], 0.09, 0.04, { up: [1, 0, 0] }); K.bar(o, 'cafe_tables_wood_frame', [x, P.seat - 0.08, -P.reach], [x, P.seat - 0.08, P.reach], 0.04, 0.09); }
}
export const types = { cafe: { size: 0.4, solid: (it) => (it.v === 3 ? [0.92, 0.78, SIZE.h] : it.v === 2 ? [0.86, 0.6, SIZE.back, -0.26] : [0.86, SIZE.top / 2, SIZE.back]),
  mid(o, v) { if (v === 3) picnicMid(o); else setMid(o, v); },
  far(o, v) {
    const P = SIZE.picnic;
    if (v === 3) { K.box(o, 'cafe_tables_wood', P.l, 0.05, P.top, { bevel: 0, open: '', at: [0, P.h - 0.05, 0] }); for (const s of [-1, 1]) K.box(o, 'cafe_tables_wood_frame', P.l, 0.05, 0.26, { bevel: 0, open: '', at: [0, P.seat - 0.05, s * 0.6] }); return; }
    K.box(o, 'cafe_tables_top', 0.68, 0.04, 0.68, { bevel: 0, open: '', at: [0, SIZE.h - 0.04, 0] }); K.box(o, 'cafe_tables_steel', 0.06, SIZE.h, 0.06, { bevel: 0 });
    for (const [x, z] of chairs(v)) K.box(o, 'cafe_tables_steel', 0.36, 0.06, 0.36, { bevel: 0, open: '', at: [x, SIZE.seat - 0.05, z] });
  },
} };
/** Mapped places with seats outside, world x, z, and how many sets: the study's list, read 2026-12. */
const CAFES = [[333, -2, 4], [82, -40, 4], [-1256, -251, 3], [575, 558, 3], [592, 563, 2], [910, 439, 3], [740, 326, 5], [1327, 176, 3], [1430, 167, 3], [1558, 201, 3], ...STUVI_TABLES];
export function place(P) {
  for (const t of P.R?.tables ?? []) {
    const [w, d] = boxOf(3), w0 = P.walk(t.x, t.z), h0 = w0 ? P.headingOf(w0.x - t.x, w0.z - t.z) : 0, h = h0 + 0.5 * (rand(id, t.x, t.z, 'turn') - 0.5); let at = null;
    for (let r = 0; r <= 2.2 && !at; r += 0.3) for (let k = 0; k < (r ? 12 : 1) && !at; k++) { const x = t.x + Math.cos((k * Math.PI) / 6) * r, z = t.z + Math.sin((k * Math.PI) / 6) * r; if (P.room(x, z, h, w, d, { soft: true })) at = { x, z, d: r }; }
    P.tally('picnic table', at); if (at) P.addBox('cafe', at.x, at.z, h, 3, w, d);
  }
  for (const [cx, cz, n, round] of CAFES) {
    const row = []; let best = null;
    // the first set: the free place nearest to the mapped point, its row along the street or along the walk
    for (let r = 0; r <= 16 && !best; r += 0.5) for (let k = 0; k < Math.max(1, r * 6); k++) {
      const a = (k / Math.max(1, Math.round(r * 6))) * Math.PI * 2, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, s = P.street(x, z) ?? P.walk(x, z);
      const h0 = s ? P.headingOf(-s.uz, s.ux) : 0, h = [h0, h0 + Math.PI / 2].find((q) => P.room(x, z, q, 2.0, 0.8, { apart: 0.2 })); if (h !== undefined) { best = { x, z, h, d: r }; break; }
    }
    P.tally('cafe', best); if (!best) continue;
    for (let k = 0; row.length < n && k < 7; k++) for (const g of k ? [1, -1] : [0]) {
      if (row.length >= n) break;
      const [x, z] = P.local(best.x, best.z, best.h, 2.25 * k * g, 0.12 * (rand(id, cx, k, g) - 0.5)), h = best.h + 0.16 * (rand(id, x, z, 'h') - 0.5), three = rand(id, x, z, 'three') < 0.25;
      if (P.room(x, z, h, ...boxOf(three ? 2 : 0), { apart: 0.2 })) { const v = three && !round ? 2 : round || rand(id, cx, cz, 'round') < 0.4 ? 1 : 0; P.addBox('cafe', x, z, h, v, ...boxOf(v)); row.push(1); }
    }
  }
}

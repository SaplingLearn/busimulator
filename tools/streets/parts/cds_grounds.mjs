// What is low round the computing building: the granite rims of the long beds along the avenue's and Granby Street's kerbs with their
// soil, the grass-like green in them and in the stone planters of the grove and the court, the timber benches let into the beds'
// house side and laid on the planters' rims. Where: src/cds-grounds.js. LOOK: air photos of 2023 and 2025, photos of 2024 and 2025;
// heights are an ESTIMATE, the plants' kinds NOT RESOLVED (refs/survey/cds-grounds.md).
import * as K from '../kit.mjs';
import { tuft } from '../plants.mjs';
import { rand } from '../site.mjs';
import { BEDS, BENCHES, PLAN, RIM, RIM_H, SOIL } from '../../../src/cds-grounds.js';

export const id = 'cds_grounds';
export const order = 26;
export const budget = 9000;
export const materials = {
  cds_grounds_rim: { color: 0xb9b2a7, kind: 'stone', vary: 0.05 }, cds_grounds_soil: { color: 0x5b5a38, kind: 'soil', vary: 0.1 },
  cds_grounds_blade: { color: 0x6f9447, kind: 'leaf', vary: 0.18 }, cds_grounds_blade2: { color: 0x567a38, kind: 'leaf', vary: 0.18 }, cds_grounds_pale: { color: 0x90ab5e, kind: 'leaf', vary: 0.16 },
  cds_grounds_wood: { color: 0x9a7650, kind: 'wood', vary: 0.1 }, cds_grounds_wood2: { color: 0x8a6845, kind: 'wood', vary: 0.1 }, cds_grounds_iron: { color: 0x34373a, kind: 'paint', vary: 0.05 },
};
const GREEN = ['cds_grounds_blade', 'cds_grounds_blade2', 'cds_grounds_blade'], DRY = ['cds_grounds_blade', 'cds_grounds_pale'];
const inside = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const toRing = (r, x, z) => { let d = Infinity; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const ex = r[i] - r[j], ez = r[i + 1] - r[j + 1], t = Math.max(0, Math.min(1, ((x - r[j]) * ex + (z - r[j + 1]) * ez) / (ex * ex + ez * ez || 1))); d = Math.min(d, Math.hypot(r[j] + ex * t - x, r[j + 1] + ez * t - z)); } return d; };
/** A ring of four corners, clockwise seen from above, drawn in by d. */
const inset = (r, d) => { const n = r.length / 2, o = [], side = (i) => { const a = 2 * ((i + n) % n), b = 2 * ((i + 1 + n) % n), ex = r[b] - r[a], ez = r[b + 1] - r[a + 1], l = Math.hypot(ex, ez); return [-ez / l, ex / l]; };
  for (let i = 0; i < n; i++) { const p = side(i - 1), q = side(i), k = d / (1 + p[0] * q[0] + p[1] * q[1]); o.push(r[2 * i] + (p[0] + q[0]) * k, r[2 * i + 1] + (p[1] + q[1]) * k); } return o; };
const middle = (r) => [(r[0] + r[2] + r[4] + r[6]) / 4, (r[1] + r[3] + r[5] + r[7]) / 4];
const DEEP = 0.5; // m: a bench's seat, from the edge inwards
const onBench = (x, z, r) => BENCHES.some(([bx, bz, dx, dz, l]) => { const a = (x - bx) * dx + (z - bz) * dz; return Math.abs((x - bx) * dz - (z - bz) * dx) < l / 2 + r && a > -DEEP - 0.1 - r && a < r; });

let made = null;
function plants(S) {
  if (made?.S === S) return made.list;
  const list = [];
  for (const [k, r] of [...BEDS, ...PLAN.planters].entries()) {
    const low = k >= BEDS.length, rim = low ? PLAN.planter.rim : RIM, X = r.filter((_, i) => !(i & 1)), Z = r.filter((_, i) => i & 1), step = 0.69;
    for (let x = Math.min(...X); x < Math.max(...X); x += step) for (let z = Math.min(...Z); z < Math.max(...Z); z += step) {
      const a = x + 0.42 * rand(id, x, z, 'a'), c = z + 0.42 * rand(id, x, z, 'c');
      if (!inside(r, a, c) || toRing(r, a, c) < rim + 0.1 || onBench(a, c, 0.12) || S.near(S.trees, a, c, 0.4).length) continue;
      list.push({ x: a, z: c, low, v: Math.floor(rand(id, x, z, 'v') * 5), turn: Math.floor(rand(id, x, z, 't') * 12) * 0.5236, dry: rand(id, x, z, 'd') < 0.2 });
    }
  }
  made = { S, list };
  return list;
}

export function far(S, out) {
  for (const ring of BEDS) {
    // (the kit draws a face from the side its corners run counter-clockwise: the ring turned round)
    const [x, z] = middle(ring), turn = (r) => [r[0], r[1], r[6], r[7], r[4], r[5], r[2], r[3]], rows = [[ring, 0], [ring, RIM_H - 0.03], [inset(ring, 0.03), RIM_H], [inset(ring, RIM - 0.03), RIM_H], [inset(ring, RIM), SOIL]].map(([r, y]) => [turn(r), y]);
    const P = ([r, y], i) => [r[2 * (i % 4)] - x, y, r[2 * (i % 4) + 1] - z];
    out.stand(x, z, 0, (o) => {
      for (let i = 0; i < 4; i++) for (let j = 0; j + 1 < rows.length; j++) o.quad('cds_grounds_rim', P(rows[j], i + 1), P(rows[j], i), P(rows[j + 1], i), P(rows[j + 1], i + 1));
      const f = rows[4]; o.quad('cds_grounds_soil', P(f, 3), P(f, 2), P(f, 1), P(f, 0));
    }, { tone: 0, y: -SOIL }); // (its middle lies on the soil, src/raised-beds.js)
  }
  for (const p of plants(S)) out.stand(p.x, p.z, p.turn, (o) => tuft(o, p.dry ? DRY : GREEN, p.v, p.low ? 0.32 : 0.42, 0.23, 7), { y: -0.01 });
  bench(out, false);
}
export function build(S, out) {
  for (const p of plants(S)) out.stand(p.x, p.z, p.turn + 0.4, (o) => tuft(o, GREEN, p.v, p.low ? 0.26 : 0.35, 0.3, 9), { y: -0.01 });
  bench(out, true);
}
/** +z: out over the edge, where the feet are. The far shape is one board and one back; close up lie slats on them, on iron feet. */
function bench(out, close) {
  for (const [k, [x, z, dx, dz, l, h]] of BENCHES.entries()) {
    const bed = k < BENCHES.length - 7, foot = bed ? SOIL : PLAN.planter.soil, X = x - dx * 0.3, Z = z - dz * 0.3; // (its middle: in the bed, so on the soil)
    out.stand(X, Z, Math.atan2(dx, dz), (o) => {
      const c = 0.3 - DEEP / 2;
      if (!close) {
        K.box(o, 'cds_grounds_wood', l, 0.05, DEEP, { bevel: 0, open: '', at: [0, h - 0.055, c] });
        if (bed) K.box(o, 'cds_grounds_wood', l, 0.3, 0.04, { bevel: 0, open: '', at: [0, h + 0.1, c - DEEP / 2 - 0.02] });
        if (bed) for (const s of [-1, 0, 1]) K.box(o, 'cds_grounds_iron', 0.05, h - 0.05 - foot + 0.45, 0.05, { bevel: 0, open: '-y', at: [s * (l / 2 - 0.3), foot - 0.02, c - DEEP / 2 + 0.03] });
        return;
      }
      for (let i = 0; i < 5; i++) { const q = c - DEEP / 2 + 0.05 + i * 0.1, m = i % 2 ? 'cds_grounds_wood2' : 'cds_grounds_wood', y = h + 0.012; o.quad(m, [-l / 2, y, q + 0.043], [l / 2, y, q + 0.043], [l / 2, y, q - 0.043], [-l / 2, y, q - 0.043]); }
      if (bed) for (let i = 0; i < 3; i++) { const y = h + 0.15 + i * 0.1, q = c - DEEP / 2 + 0.006; o.quad(i % 2 ? 'cds_grounds_wood' : 'cds_grounds_wood2', [-l / 2, y - 0.043, q], [l / 2, y - 0.043, q], [l / 2, y + 0.043, q], [-l / 2, y + 0.043, q]); }
    }, { tone: 0, y: -foot });
  }
}
/** The beds and their benches stop the player; the planters are walls of the building's model (tools/closeup/cds_grounds.py). */
export const solid = () => [
  ...BEDS.map((r) => { const [x, z] = middle(r), a = Math.hypot(r[2] - r[0], r[3] - r[1]), b = Math.hypot(r[4] - r[2], r[5] - r[3]); return { x, z, h: Math.atan2(-(r[3] - r[1]) / a, (r[2] - r[0]) / a), w: a, d: b, top: RIM_H + 0.3 }; }),
  ...BENCHES.slice(0, -7).map(([x, z, dx, dz, l, h]) => ({ x: x - dx * DEEP / 2, z: z - dz * DEEP / 2, h: Math.atan2(dx, dz), w: l, d: DEEP, top: h + 0.4 })),
];

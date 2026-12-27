// The long planted beds along the kerb at the Questrom School of Business: a granite rim with a rounded top round
// bark mulch, clumps of tall grass, low plants between them. Rim, mulch and grass are far shapes; the close tier adds
// blades. Where: BEDS in src/questrom-walks.js. LOOK: air photos of 2021 to 2025, street photos of 2025; the height is ESTIMATE.
import { BEDS, BED_BOXES, BENCHES, HEADING, RIM, RIM_H, shrink } from '../../../src/questrom-walks.js';
import { inRing } from '../../../src/street-records.js';
import { weed } from './tree_pits.mjs';

export const id = 'questrom_beds';
export const order = 24;
export const budget = 9000;
export const materials = {
  questrom_beds_rim: { color: 0xb4aba2, kind: 'stone', vary: 0.05 },
  questrom_beds_mulch: { color: 0x5a3f2c, kind: 'soil', vary: 0.1 },
  questrom_beds_grass: { color: 0x7f9150, kind: 'leaf', vary: 0.2 },
  questrom_beds_straw: { color: 0xa79a63, kind: 'leaf', vary: 0.18 },
  questrom_beds_leaf: { color: 0x54733f, kind: 'leaf', vary: 0.22 },
};
const FILL = RIM_H - 0.05;

let made = null;
function plants(S) {
  if (made?.S === S) return made.list;
  const list = [];
  BEDS.forEach((ring, k) => {
    const inn = shrink(ring, RIM + 0.22), b = BED_BOXES[k], c = Math.cos(HEADING), s = Math.sin(HEADING);
    for (let u = -b.w / 2; u < b.w / 2; u += 0.62) for (let v = -b.d / 2; v < b.d / 2; v += 0.62) {
      const a = u + 0.4 * S.rand(id, k, u, v, 'u'), e = v + 0.4 * S.rand(id, k, u, v, 'v'), x = b.x + c * a + s * e, z = b.z - s * a + c * e;
      if (!inRing(inn, x, z) || S.trees.some((t) => Math.hypot(t.x - x, t.z - z) < 0.55)) continue;
      if (BENCHES.some((q) => { const dx = x - q.x, dz = z - q.z; return Math.abs(dx * c - dz * s) < 2.5 && Math.abs(dx * s + dz * c) < 0.85; })) continue;
      list.push({ x, z, tall: S.rand(id, k, u, v, 't') < 0.45, h: S.rand(id, k, u, v, 'h'), turn: S.rand(id, k, u, v, 'a') * 6.28 });
    }
  });
  made = { S, list };
  return list;
}
export function claim() {}

export function far(S, out) {
  BEDS.forEach((ring, k) => {
    const o0 = BED_BOXES[k], rings = [[ring, 0], [ring, RIM_H - 0.03], [shrink(ring, 0.04), RIM_H], [shrink(ring, RIM - 0.03), RIM_H], [shrink(ring, RIM), FILL]], n = ring.length / 2;
    const P = ([r, y], i) => [r[2 * (i % n)] - o0.x, y, r[2 * (i % n) + 1] - o0.z];
    out.stand(o0.x, o0.z, 0, (o) => {
      for (let i = 0; i < n; i++) for (let j = 0; j + 1 < rings.length; j++) o.quad('questrom_beds_rim', P(rings[j], i + 1), P(rings[j], i), P(rings[j + 1], i), P(rings[j + 1], i + 1));
      const f = [shrink(ring, RIM), FILL], h = n / 2; // the mulch in strips from one long side to the other
      for (let i = 0; i < h - 1; i++) o.quad('questrom_beds_mulch', P(f, i + 1), P(f, i), P(f, n - 1 - i), P(f, n - 2 - i));
    }, { tone: 0 });
  });
  for (const p of plants(S)) out.stand(p.x, p.z, p.turn, (o) => (p.tall ? weed(o, 0, 0, 0.62 + 0.3 * p.h, 0, p.h < 0.4 ? 'questrom_beds_straw' : 'questrom_beds_grass', 7) : weed(o, 0, 0, 0.26 + 0.14 * p.h, 0, 'questrom_beds_leaf', 5)), { y: FILL });
}
export function build(S, out) {
  for (const p of plants(S)) out.stand(p.x, p.z, p.turn + 0.4, (o) => {
    if (p.tall) { weed(o, 0, 0, 0.7 + 0.3 * p.h, 0, 'questrom_beds_grass', 11); weed(o, 0.05, 0.03, 0.5, 1, 'questrom_beds_straw', 7); } else for (let j = 0; j < 3; j++) weed(o, 0.13 * Math.cos(j * 2.1), 0.13 * Math.sin(j * 2.1), 0.2 + 0.1 * p.h, j, 'questrom_beds_leaf', 6);
  }, { y: FILL });
}
export const solid = () => BED_BOXES.map((b) => ({ x: b.x, z: b.z, h: HEADING, w: b.w, d: b.d, top: RIM_H + 0.3 }));

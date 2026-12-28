// The other litter bins, by place. v: 0 slat basket with a dome (parks), 1 the older square bin with coloured sides,
// 2 a plain barrel, 3 slat basket with an open flared top (Boston pavements).
// Only bin 1 has been seen (docs/streets/furniture.md P14, size ESTIMATE). What stands in Brookline and Cambridge is
// NOT RESOLVED there: the barrel is the plainest form there is, not a claim. The slat basket is a common kind, ESTIMATE.
import * as K from '../../tools/streets/kit.mjs';
import { isCompactor } from './compactors.js';
export const id = 'litter_baskets';
export const materials = {
  litter_baskets_dark: { color: 0x2f3337, kind: 'paint', vary: 0.06 },
  litter_baskets_teal: { color: 0x3fa0a8, kind: 'paint', vary: 0.05 },
  litter_baskets_teal_pale: { color: 0x7cc0bf, kind: 'paint', vary: 0.05 },
  litter_baskets_teal_deep: { color: 0x2f7f8c, kind: 'paint', vary: 0.05 },
  litter_baskets_bag: { color: 0xb9bdbb, kind: 'plastic', vary: 0.05 },   // a clear bag's edge, greyish
  litter_baskets_liner: { color: 0x1d1f21, kind: 'plastic', vary: 0.03 },
};
/** Outlines [radius, y] (m) and the square bin's sizes; the close-up takes the same. */
export const BASKET = { body: [[0.235, 0.07], [0.27, 0.8]], flare: [[0.235, 0.07], [0.255, 0.62], [0.3, 0.86]], dome: [[0.285, 0.945], [0.275, 0.985], [0.2, 1.055], [0.09, 1.095], [0, 1.1]] };
export const BARREL = [[0.245, 0], [0.27, 0.3], [0.285, 0.86], [0.297, 0.865], [0.297, 0.9]];
export const SQUARE = { w: 0.65, h: 1.15, post: 0.05, y0: 0.09, y1: 0.86, lid: 1.0 };
const round = (v) => v !== 1, TOPS = [1.1, 1.15, 0.9, 0.86], HALF = [0.285, 0.325, 0.297, 0.3];

/** The square bin's lid: flat eaves, sloping up to a small flat. */
export function squareLid(o) {
  const a = SQUARE.w / 2, b = 0.17, y = SQUARE.lid, e = y + 0.04, h = SQUARE.h, m = 'litter_baskets_dark';
  for (let k = 0; k < 4; k++) o.put([0, 0, 0], [0, (k * Math.PI) / 2, 0], () => { o.quad(m, [-a, y, a], [a, y, a], [a, e, a], [-a, e, a]); o.quad(m, [-a, e, a], [a, e, a], [b, h, b], [-b, h, b]); });
  o.quad(m, [-b, h, b], [b, h, b], [b, h, -b], [-b, h, -b]);
}
export const types = { bin: { size: 0.34, solid: (it) => [HALF[it.v], HALF[it.v], TOPS[it.v]],
  mid(o, v) {
    const D = 'litter_baskets_dark', bag = 'litter_baskets_bag';
    if (v === 1) {
      const { w, y0, y1, lid } = SQUARE, a = w / 2, i = a - SQUARE.post, z = a + 0.01;
      K.box(o, D, w, y1 + 0.03, w, { bevel: 0, open: '-y +y' }); squareLid(o);
      for (let k = 0; k < 4; k++) o.put([0, 0, 0], [0, (k * Math.PI) / 2, 0], () => {
        o.quad('litter_baskets_teal', [-i, y0 + 0.2, z], [i, y0 + 0.2, z], [i, y1 - 0.04, z], [-i, y1 - 0.04, z]); o.quad('litter_baskets_teal_deep', [-i, y0, z], [i, y0, z], [i, y0 + 0.2, z], [-i, y0 + 0.2, z]); o.quad(bag, [-i, y1 - 0.04, z], [i, y1 - 0.04, z], [i, y1 + 0.03, z], [-i, y1 + 0.03, z]);
        o.quad('gap_dark', [-a + 0.05, y1 + 0.03, a - 0.05], [a - 0.05, y1 + 0.03, a - 0.05], [a - 0.05, lid, a - 0.05], [-a + 0.05, lid, a - 0.05]);
        o.quad(D, [a - 0.05, y1 + 0.03, a], [a, y1 + 0.03, a], [a, lid, a], [a - 0.05, lid, a]); o.quad(D, [-a, y1 + 0.03, a], [-a + 0.05, y1 + 0.03, a], [-a + 0.05, lid, a], [-a, lid, a]);
      });
    } else if (v === 2) { K.lathe(o, D, BARREL, { n: 10, cap: false }); K.lathe(o, bag, [[0.301, 0.84], [0.301, 0.905], [0.25, 0.905]], { n: 10, cap: false }); K.disc(o, 'litter_baskets_liner', 0.27, { n: 10, y: 0.895 }); }
    else {
      const P = v ? BASKET.flare : BASKET.body, n = 20, top = P[P.length - 1];
      for (let i = 0; i + 1 < P.length; i++) { const a = K.circle(P[i][0], n), b = K.circle(P[i + 1][0], n); for (let k = 0; k < n; k++) { const j = (k + 1) % n; o.quad(k & 1 ? 'gap_dark' : D, [a[k][0], P[i][1], a[k][1]], [a[j][0], P[i][1], a[j][1]], [b[j][0], P[i + 1][1], b[j][1]], [b[k][0], P[i + 1][1], b[k][1]]); } }
      K.lathe(o, bag, [[top[0] + 0.006, top[1] - 0.06], [top[0] + 0.006, top[1] - 0.02]], { n: 10, cap: false }); K.disc(o, 'litter_baskets_liner', top[0], { n: 10, y: top[1] - 0.01 });
      K.lathe(o, D, [[0.12, 0], [0.12, 0.08]], { n: 6, cap: false });
      if (!v) { for (let k = 0; k < 3; k++) o.put([0, 0, 0], [0, (k / 3) * Math.PI * 2 + 0.5, 0], () => K.bar(o, D, [0, 0.79, 0.28], [0, 0.96, 0.28], 0.03, 0.006, { ends: false })); K.lathe(o, D, [BASKET.dome[0], BASKET.dome[1], BASKET.dome[2], [0, 1.1]], { n: 10 }); }
    }
  },
  far(o, v) {
    const D = 'litter_baskets_dark';
    if (v === 1) { K.box(o, 'litter_baskets_teal', 0.65, 0.88, 0.65, { bevel: 0, open: '-y +y' }); K.box(o, D, 0.65, 0.27, 0.65, { bevel: 0.12, at: [0, 0.88, 0] }); }
    else K.lathe(o, D, v === 2 ? [[0.25, 0], [0.297, 0.9]] : v ? [[0.23, 0.03], [0.295, 0.86]] : [[0.23, 0.03], [0.275, 0.95], [0.09, 1.1]], { n: 6 });
  },
} };
/** The decorated bin: by the Carlton stop, south side, and the one mapped on its street. */
const decorated = (p) => Math.hypot(p.x + 137, p.z + 54) < 20 || Math.hypot(p.x + 137, p.z + 216) < 6;
/** The free place nearest to p that is not among the hoops of src/people-places.js, where it would take a bicycle's room. */
function besideHoops(P, p, r) {
  const hoops = (P.places?.racks ?? []).filter((q) => Math.hypot(q.x - p.x, q.z - p.z) < 7), off = (x, z) => hoops.every((q) => Math.hypot(q.x - x, q.z - z) > 1.7);
  if (off(p.x, p.z)) return P.settle(p.x, p.z, r);
  for (let d = 0.2; d < 5; d += 0.2) for (let k = 0; k < 16; k++) { const x = p.x + Math.cos((k * Math.PI) / 8) * d, z = p.z + Math.sin((k * Math.PI) / 8) * d; if (off(x, z) && P.stands(x, z, r, false)) return { x, z, d }; }
  return null;
}
export function place(P) {
  const done = [];
  for (const p of P.R?.bins ?? []) {
    if (isCompactor(P, p) || done.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1.5)) continue;
    done.push(p); const v = decorated(p) ? 1 : P.town(p.x, p.z) !== 'boston' ? 2 : (P.street(p.x, p.z)?.d ?? 99) < 5 ? 3 : 0;
    const q = P.tally('bin', besideHoops(P, p, round(v) ? 0.38 : 0.42)); if (q) P.add('bin', q.x, q.z, P.facing(q.x, q.z), v);
  }
}

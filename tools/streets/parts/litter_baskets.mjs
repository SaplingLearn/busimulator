// Litter bins close up: real slats with the liner behind them, a bag folded over the rim, something in it.
import * as K from '../kit.mjs';
import { materials, types, BASKET, BARREL, SQUARE, squareLid } from '../../../src/furniture/litter_baskets.js';
export const id = 'litter_baskets', order = 60, budget = 900, replaces = ['bin'];
export { materials };
const D = 'litter_baskets_dark', BAG = 'litter_baskets_bag', IN = 'litter_baskets_liner', TAU = Math.PI * 2;

/** The bag's edge folded over a round rim (r, y): hangs down unevenly outside, sinks inside. */
function bag(o, r, y, deep = 0.1, n = 16) {
  const ring = (rr, yy, wob) => Array.from({ length: n }, (_, k) => { const a = (k / n) * TAU, w = Math.sin(k * 2.4) * 0.6 + Math.sin(k * 5.1 + 1) * 0.4; return [(rr + Math.abs(w) * wob * 0.15) * Math.cos(a), yy + w * wob, -(rr + Math.abs(w) * wob * 0.15) * Math.sin(a)]; });
  const R = [ring(r + 0.007, y - 0.055, 0.03), ring(r + 0.007, y + 0.004, 0), ring(r - 0.03, y - 0.004, 0), ring(r - 0.05, y - deep, 0.012)];
  for (let i = 0; i < 3; i++) for (let k = 0; k < n; k++) { const j = (k + 1) % n; o.quad(i === 2 ? IN : BAG, R[i][k], R[i][j], R[i + 1][j], R[i + 1][k]); }
  K.disc(o, IN, r - 0.035, { n, y: y - deep });
}
/** What people threw in: a cup on its side, crumpled paper, a box. */
function litter(o, y, r) {
  K.lathe(o, 'plastic_white', [[0.028, 0], [0.04, 0.11]], { n: 6, at: [0.06, y + 0.035, -0.04], turn: [1.2, r * 6, 0] });
  K.lathe(o, 'paper', [[0.02, 0], [0.055, 0.03], [0.03, 0.07]], { n: 5, spin: r * 3, at: [-0.08, y, 0.05] });
  K.box(o, 'timber', 0.13, 0.05, 0.1, { bevel: 0, at: [0.03, y, 0.1], turn: [0, r * 5, 0.2] });
}
function basket(o, v, r) {
  const P = v ? BASKET.flare : BASKET.body, n = 16, // the slats end under the bag, behind the upper hoop
    cut = ([a, y]) => (y < Y - 0.05 ? [a, y] : [a + (P[P.length - 2][0] - a) * 0.08 / (y - P[P.length - 2][1]), y - 0.08]), [R, Y] = P[P.length - 1], hw = 0.021;
  K.lathe(o, 'grout', [[0.17, 0], [0.16, 0.012]], { n: 8 }); K.lathe(o, D, [[0.125, 0.012], [0.11, 0.075]], { n: 6, cap: false });
  K.lathe(o, IN, P.map(([a, y]) => [a - 0.006, y]), { n: 16, cap: false }); // the liner seen between the slats
  for (let k = 0; k < n; k++) o.put([0, 0, 0], [0, (k / n) * TAU, 0], () => {
    for (let i = 0; i + 1 < P.length; i++) { const [a, y0] = P[i], [b, y1] = cut(P[i + 1]); o.quad(D, [-hw, y0, a], [hw, y0, a], [hw, y1, b], [-hw, y1, b]); }
  });
  const hoop = (a, y, h, e = 0.006) => K.lathe(o, D, [[a + e, y], [a + e, y + h], [a - 0.018, y + h]], { n: 16, cap: false });
  hoop(P[0][0], P[0][1] - 0.008, 0.035); K.lathe(o, D, [[R + 0.006, Y - 0.105], [R + 0.006, Y - 0.075], [R - 0.014, Y - 0.075]], { n: 16, cap: false });
  bag(o, R - 0.002, Y, 0.14); litter(o, Y - 0.14, r);
  if (!v) { // the dome on three straps
    for (let k = 0; k < 3; k++) o.put([0, 0, 0], [0, (k / 3) * TAU + 0.5, 0], () => K.bar(o, D, [0, Y - 0.08, R + 0.014], [0, 0.96, R + 0.004], 0.03, 0.006, { ends: false }));
    K.lathe(o, D, BASKET.dome, { n: 12 }); K.lathe(o, 'gap_dark', [[0.283, 0.946], [0, 1.05]].map(([a, y]) => [a, y - 0.004]), { n: 10, cap: false });
  }
}
function barrel(o, r) {
  K.lathe(o, D, BARREL, { n: 14, cap: false });
  for (const [a, y] of [[0.2695, 0.28], [0.2785, 0.58]]) K.lathe(o, D, [[a - 0.002, y], [a + 0.009, y + 0.012], [a + 0.009, y + 0.026], [a, y + 0.038]], { n: 14, cap: false }); // rolled hoops
  bag(o, 0.292, 0.9, 0.12, 14); litter(o, 0.78, r);
  if (r > 0.4) o.put([0, 0.44, 0.2785], [-0.03, 0, 0.06], () => { o.quad('paper', [-0.04, -0.03, 0.003], [0.04, -0.03, 0.003], [0.04, 0.03, 0.003], [-0.04, 0.03, 0.003]); });
}
function square(o, r) {
  const { w, y0, y1, lid, post: p } = SQUARE, a = w / 2, i = a - p, z = a - 0.012, sill = y1 + 0.03;
  for (const x of [-1, 1]) for (const s of [-1, 1]) K.box(o, D, p, lid, p, { bevel: 0, open: '-y +y', at: [x * (a - p / 2), 0, s * (a - p / 2)] });
  for (let k = 0; k < 4; k++) o.put([0, 0, 0], [0, (k * Math.PI) / 2, 0], () => {
    const f = (m, x0, x1, b, c, zz) => o.quad(m, [x0, b, zz], [x1, b, zz], [x1, c, zz], [x0, c, zz]);
    f('litter_baskets_teal', -i, i, y0 - 0.02, y1, z); f(D, -i, i, 0.02, y0, a - 0.004); f(D, -i, i, y1, sill, a - 0.004);
    o.quad(D, [-i, sill, a - 0.004], [i, sill, a - 0.004], [i, sill, a - 0.1], [-i, sill, a - 0.1]);
    // painted shapes, flat: a swell along the bottom and a disc
    const wave = [0.2, 0.3, 0.24, 0.36, 0.28]; for (let q = 0; q < 4; q++) { const x0 = -i + (q * i) / 2, x1 = x0 + i / 2; o.quad('litter_baskets_teal_deep', [x0, y0, z + 0.003], [x1, y0, z + 0.003], [x1, y0 + wave[q + 1], z + 0.003], [x0, y0 + wave[q], z + 0.003]); }
    o.put([k & 1 ? 0.09 : -0.1, 0.62, z + 0.003], [Math.PI / 2, 0, 0], () => K.disc(o, 'litter_baskets_teal_pale', 0.1, { n: 10, y: 0 }));
    // the mouth: the liner behind, the bag over its edge
    f('gap_dark', -i, i, sill - 0.02, lid, a - 0.1);
    const e = [0.03, 0.055, 0.035, 0.06, 0.03]; for (let q = 0; q < 4; q++) { const x0 = -i + 0.02 + (q * (i - 0.02)) / 2, x1 = x0 + (i - 0.02) / 2; o.quad(BAG, [x0, sill - e[q], a + 0.002], [x1, sill - e[q + 1], a + 0.002], [x1, sill + 0.006, a - 0.004], [x0, sill + 0.006, a - 0.004]); o.quad(BAG, [x0, sill + 0.006, a - 0.004], [x1, sill + 0.006, a - 0.004], [x1, sill + 0.012, a - 0.07], [x0, sill + 0.012, a - 0.07]); }
  });
  squareLid(o); K.box(o, 'paper', 0.12, 0.07, 0.09, { bevel: 0, at: [-0.1, sill + 0.01, a - 0.06], turn: [0, 0.4 + r, 0.2] });
}
function close(o, it, S) { const r = S.rand(id, it.x, it.z, 'what'); o.put([0, 0, 0], [0, 0, it.v === 1 ? 0 : (r - 0.5) * 0.03], () => (it.v === 1 ? square(o, r) : it.v === 2 ? barrel(o, r) : basket(o, it.v, r))); }
export function build(S, out) { for (const it of S.furniture) if (it.t === 'bin') out.stand(it.x, it.z, it.h, (o) => close(o, it, S)); }

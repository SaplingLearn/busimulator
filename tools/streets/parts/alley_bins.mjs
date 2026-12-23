// The close-up of src/furniture/alley_bins.js: the skip's fork pockets, ribs, folded lids on their rod, castors, dents gone to
// rust; the cart's rim, handle, hinge, ribs and wheels; bags with their knots; boxes pressed flat under a string.
import * as K from '../kit.mjs';
import { materials, types, SKIP, CART, CARD, COLOR, SIDE, hull } from '../../../src/furniture/alley_bins.js';
export const id = 'alley_bins', order = 60, budget = 2800, replaces = Object.keys(types);
export { materials };
const Q = Math.PI / 2;
/** Rust that eats up from an edge and runs down from it: x0 to x1 along the edge at y, ragged to `up` above it, two or three runs below [about 16]. */
function rust(o, m, x0, x1, y, up, down, z, R, k) {
  const n = 5, H = Array.from({ length: n + 1 }, (_, i) => (i && i < n ? up * (0.25 + 0.75 * R(`h${k}${i}`)) : 0.002)), at = (i) => x0 + ((x1 - x0) * i) / n;
  for (let i = 0; i < n; i++) o.quad(m, [at(i), y, z], [at(i + 1), y, z], [at(i + 1), y + H[i + 1], z], [at(i), y + H[i], z]);
  if (down) for (let i = 0; i < 3; i++) { const x = x0 + (x1 - x0) * (0.1 + 0.8 * R(`r${k}${i}`)), w = 0.004 + 0.006 * R(`w${k}${i}`); o.tri(m, [x - w, y, z], [x, y - down * (0.4 + 0.6 * R(`d${k}${i}`)), z], [x + w, y, z]); }
}
/** Scrapes from the lorry's forks and from walls: thin slanting streaks. */
function scrape(o, m, x, y, w, z, R, k) { for (let i = 0; i < 4; i++) { const a = x + w * (R(`a${k}${i}`) - 0.5), b = y + 0.12 * (R(`b${k}${i}`) - 0.5), l = 0.08 + 0.2 * R(`l${k}${i}`), s = 0.03 * (R(`s${k}${i}`) - 0.5), t = 0.003 + 0.004 * R(`t${k}${i}`); o.quad(m, [a, b, z], [a + l, b + s, z], [a + l * 0.96, b + s + t, z], [a + 0.01, b + t, z]); } }

/** What has run out below, dried at the edges. */
const stain = (o, a, b, z, R) => o.poly('alley_bins_wet', K.circle(1, 14).map(([x, y], i) => { const f = 0.78 + 0.22 * R(`st${i}`); return [x * a * f, 0.004, z + y * b * f]; }));

function skip(o, v, R) {
  const m = COLOR[v], worn = `${m}_worn`, a = SKIP.w / 2 - 0.05, { y0, low, h } = SKIP;
  // the box: two sides and what joins them; a bent rim round the top
  for (const s of [-1, 1]) { const P = SIDE.map(([z, y]) => [s * a, y, z]); o.poly(m, s > 0 ? P.reverse() : P); }
  for (const i of [1, 2, 4]) { const [z0, y_] = SIDE[i], [z1, y1] = SIDE[(i + 1) % SIDE.length]; o.quad(m, [-a, y_, z0], [a, y_, z0], [a, y1, z1], [-a, y1, z1]); }
  K.bar(o, m, [-a - 0.02, low - 0.03, 0.452], [a + 0.02, low - 0.03, 0.452], 0.05, 0.05);
  for (const s of [-1, 1]) K.bar(o, m, [s * (a + 0.012), low - 0.03, 0.45], [s * (a + 0.012), h - 0.09, -0.43], 0.045, 0.045);
  // pockets for the forks: a box along each side, open at both ends
  for (const s of [-1, 1]) o.put([s * (a + 0.045), 0.6, 0], [0, s * Q, 0], () => {
    K.box(o, m, 0.74, 0.16, 0.09, { bevel: 0.006, open: '-z' }); for (const e of [-1, 1]) o.put([e * 0.3705, 0.08, 0], [0, e * Q, 0], () => o.quad('gap_dark', [-0.036, -0.066, 0], [0.036, -0.066, 0], [0.036, 0.066, 0], [-0.036, 0.066, 0]));
    o.quad(worn, [-0.36, 0.004, 0.0465], [0.36, 0.004, 0.0465], [0.36, 0.02, 0.0465], [-0.36, 0.02, 0.0465]);
  });
  // ribs on the front, a dent between two of them, scratches, rust where water stands
  for (const x of [-0.45, 0.45]) K.box(o, m, 0.06, low - 0.55, 0.03, { bevel: 0.005, open: '-y -z +y', at: [x, 0.47, 0.452] });
  scrape(o, worn, 0, 0.72, 0.9, 0.4415, R, 0); scrape(o, 'alley_bins_rust', 0.1, 0.62, 0.8, 0.443, R, 1);
  for (let k = 0; k < 3; k++) { const x = -0.7 + 0.47 * k + 0.12 * R(`rx${k}`); rust(o, 'alley_bins_rust', x, x + 0.14 + 0.2 * R(`rw${k}`), 0.452, 0.035, 0, 0.442, R, k); }
  { const x = -0.5 + 0.6 * R('top'); rust(o, 'alley_bins_rust', x, x + 0.3, low - 0.06, 0.004, 0.2, 0.4425, R, 5); }
  for (const s of [-1, 1]) o.put([s * (a + 0.0015), 0, 0], [0, s * Q, 0], () => { rust(o, 'alley_bins_rust', -0.2, 0.25, y0 + 0.022, 0.07, 0, 0, R, 7); scrape(o, worn, -0.05, 0.86, 0.4, 0, R, 8); });
  // two lids side by side on a rod at the back; one may stand a hand open over a bag
  K.tube(o, 'galvanised', [[-a - 0.04, h - 0.03, -0.445], [a + 0.04, h - 0.03, -0.445]], 0.013, { n: 5 });
  const open = R('open');
  for (const s of [-1, 1]) {
    const lift = (s < 0 ? open < 0.4 : open > 0.85) ? 0.1 + 0.12 * R('lift') : 0, L = Math.hypot(0.9, h - low - 0.03), t = Math.atan2(h - 0.015 - (low + 0.02), 0.9);
    o.put([s * (a / 2 + 0.006), h - 0.012, -0.44], [t - lift, 0, 0], () => {
      K.box(o, 'alley_bins_lid', a - 0.004, 0.028, L + 0.02, { bevel: 0.008, open: '', at: [0, -0.014, L / 2] });
      for (const x of [-0.22, 0, 0.22]) K.box(o, 'alley_bins_lid_dusty', 0.05, 0.014, L - 0.14, { bevel: 0.005, at: [x, 0.012, L / 2] });
      o.quad('alley_bins_lid', [-a / 2 + 0.002, -0.055, L + 0.011], [a / 2 - 0.002, -0.055, L + 0.011], [a / 2 - 0.002, 0.01, L + 0.011], [-a / 2 + 0.002, 0.01, L + 0.011]);
    });
    if (lift > 0) K.lathe(o, 'alley_bins_bag', [[0.26, low - 0.1], [0.2, low + 0.06], [0.03, low + 0.13]], { n: 7, at: [s * 0.36, 0, 0.18] });
  }
  if (open >= 0.4 && open <= 0.85) { /* both shut */ } else o.quad('gap_dark', [-a, low - 0.02, 0.42], [a, low - 0.02, 0.42], [a, h - 0.1, -0.42], [-a, h - 0.1, -0.42]);
  // castors
  for (const x of [-1, 1]) for (const z of [-1, 1]) o.put([x * 0.62, 0, z * 0.27], [0, 0.6 * (R(`c${x}${z}`) - 0.5), 0], () => {
    K.box(o, 'galvanised', 0.09, 0.02, 0.1, { bevel: 0, open: '', at: [0, y0, 0] }); for (const e of [-1, 1]) K.bar(o, 'galvanised', [e * 0.03, y0 + 0.01, 0], [e * 0.03, 0.05, -0.02], 0.006, 0.03);
    o.put([0, 0.06, -0.02], [0, 0, Q], () => K.lathe(o, 'rubber', [[0.05, -0.02], [0.06, -0.012], [0.06, 0.012], [0.05, 0.02]], { n: 8 }));
  });
  stain(o, 0.62, 0.36, 0.12, R);
}
function cart(o, v, R) {
  const m = COLOR[v], { w, d, h, r } = CART, a = w / 2;
  hull(o, m, [[a - 0.085, -0.19, 0.19, 0.03], [a - 0.08, -0.2, 0.205, 0.05], [a - 0.024, -0.262, 0.315, h - 0.17]], false);
  // two ribs pressed out of the front, the grab bar low in it, the thick rim
  for (const s of [-1, 1]) o.quad(m, [s * 0.1 - 0.022, 0.12, 0.226], [s * 0.1 + 0.022, 0.12, 0.226], [s * 0.1 + 0.022, 0.74, 0.302], [s * 0.1 - 0.022, 0.74, 0.302]);
  o.quad('gap_dark', [-0.16, 0.775, 0.3], [0.16, 0.775, 0.3], [0.16, 0.845, 0.3085], [-0.16, 0.845, 0.3085]); K.bar(o, 'galvanised', [-0.16, 0.812, 0.318], [0.16, 0.812, 0.318], 0.018, 0.018);
  hull(o, m, [[a - 0.024, -0.262, 0.315, h - 0.17], [a - 0.004, -0.285, 0.345, h - 0.155], [a - 0.004, -0.285, 0.345, h - 0.105]], false);
  o.quad('gap_dark', [-a + 0.03, h - 0.104, 0.32], [a - 0.03, h - 0.104, 0.32], [a - 0.03, h - 0.104, -0.26], [-a + 0.03, h - 0.104, -0.26]);
  // the lid, domed, on its hinge; some do not close
  const ajar = R('ajar') < 0.25 ? 0.12 + 0.16 * R('how') : 0;
  o.put([0, h - 0.1, -0.3], [-ajar, 0, 0], () => {
    hull(o, m, [[a, -0.01, 0.665, 0], [a, -0.01, 0.665, 0.024], [a - 0.035, 0.03, 0.63, 0.058], [a - 0.12, 0.12, 0.54, 0.072]], true);
    if (ajar) o.quad('gap_dark', [-a, 0.0, 0.0], [-a, 0.0, 0.66], [a, 0.0, 0.66], [a, 0.0, 0.0]);
    K.box(o, m, 0.12, 0.012, 0.035, { bevel: 0.004, at: [0, 0.004, 0.675] });
  });
  if (ajar) K.lathe(o, R('bagc') < 0.5 ? 'alley_bins_bag_white' : 'alley_bins_bag', [[0.2, h - 0.12], [0.16, h - 0.04], [0.02, h]], { n: 7, at: [0.03, 0, 0.1] });
  // handle, axle, wheels
  for (const s of [-1, 1]) K.bar(o, m, [s * 0.2, h - 0.12, -0.27], [s * 0.2, h - 0.085, -0.355], 0.035, 0.03);
  K.tube(o, m, [[-0.24, h - 0.08, -0.36], [0.24, h - 0.08, -0.36]], 0.015, { n: 6 });
  K.tube(o, 'galvanised', [[-a + 0.02, r, -0.235], [a - 0.02, r, -0.235]], 0.01, { n: 4, caps: '' });
  for (const s of [-1, 1]) o.put([s * (a - 0.045), r, -0.235], [0, 0, -s * Q], () => K.lathe(o, 'rubber', [[r - 0.012, -0.026], [r, -0.016], [r, 0.016], [r - 0.012, 0.026], [r - 0.03, 0.026, 'alley_bins_lid_dusty'], [r - 0.036, 0.016], [0.026, 0.016], [0.022, 0.03]], { n: 12 }));
  // scuffs, a blank label, dirt at the foot
  if (R('label') < 0.6) o.quad('paper', [-0.07, 0.5, 0.2755], [0.07, 0.5, 0.2755], [0.07, 0.6, 0.2872], [-0.07, 0.6, 0.2872]);
  for (let k = 0; k < 3; k++) { const x = -0.18 + 0.15 * k, y = 0.09 + 0.05 * R(`s${k}`), z = 0.205 + (y - 0.05) * 0.132 + 0.002; o.quad('alley_bins_lid_dusty', [x, y, z], [x + 0.1, y + 0.01, z + 0.0013], [x + 0.08, y + 0.035, z + 0.0046], [x + 0.01, y + 0.02, z + 0.0026]); }
}
function heap(o, R) {
  stain(o, 0.5, 0.3, 0.02, R);
  [[-0.3, 0.02, 0.24, 0.42, 0], [0.24, 0.05, 0.25, 0.38, 0], [-0.02, -0.1, 0.2, 0.36, 0.2]].forEach(([x, z, r, h, y], i) => {
    const bag = R(`w${i}`) < 0.2 ? 'alley_bins_bag_white' : 'alley_bins_bag', n = 9;
    // a slumped sack: rings that bulge differently all round
    const ring = (k, rr, yy) => K.circle(1, n, k * 0.2).map(([a, b], j) => { const f = rr * (1 + 0.13 * (R(`b${i}${k}${j}`) - 0.5) * 2); return [x + a * f, y + yy * (1 + 0.1 * (R(`y${i}${k}${j}`) - 0.5)), z + b * f]; });
    const L = [ring(0, r * 0.86, 0.001), ring(1, r * 1.06, h * 0.26), ring(2, r * 0.94, h * 0.58), ring(3, r * 0.45, h * 0.86), ring(4, 0.035, h * 0.96), ring(5, 0.055, h * 1.14)];
    for (let k = 0; k + 1 < L.length; k++) for (let j = 0; j < n; j++) { const e = (j + 1) % n; o.quad((j * 7 + k * 3 + i) % 11 === 0 && bag === 'alley_bins_bag' ? 'alley_bins_shine' : bag, L[k][j], L[k][e], L[k + 1][e], L[k + 1][j]); }
  });
}
function cards(o, R) {
  const n = 6, { w, h } = CARD;
  o.put([0, 0, -0.1], [-0.14, 0, 0], () => {
    for (let i = 0; i < n; i++) { const a = w * (0.74 + 0.26 * R(`w${i}`)), b = h * (0.7 + 0.3 * R(`h${i}`)); o.put([0.1 * (R(`x${i}`) - 0.5), 0, i * 0.026], [0, 0, 0.05 * (R(`t${i}`) - 0.5)], () => { K.box(o, i % 3 === 1 ? 'alley_bins_card_in' : 'alley_bins_card', a, b, 0.012 + 0.01 * R(`d${i}`), { bevel: 0, open: '' }); if (i === n - 1) { o.quad('alley_bins_card_in', [-a / 2, b * 0.28, 0.0245], [a / 2, b * 0.28, 0.0245], [a / 2, b * 0.29, 0.0245], [-a / 2, b * 0.29, 0.0245]); o.quad('alley_bins_card_in', [-0.03, 0.02, 0.0245], [0.02, 0.02, 0.0245], [0.02, b * 0.28, 0.0245], [-0.03, b * 0.28, 0.0245]); } }); }
    for (const x of [-0.17, 0.2]) o.quad('alley_bins_bag_white', [x - 0.003, 0, 0.157], [x + 0.003, 0, 0.157], [x + 0.003, h * 0.74, 0.157], [x - 0.003, h * 0.74, 0.157]);
  });
}
export function build(S, out) {
  for (const it of S.furniture) if (it.t === 'alleybin') { const k = Math.floor(S.rand(id, it.x, it.z, 'v') * 7), R = (w) => S.rand(id, k, w); out.stand(it.x, it.z, it.h, (o) => (it.v < 2 ? skip(o, it.v, R) : it.v < 5 ? cart(o, it.v, R) : it.v === 5 ? heap(o, R) : cards(o, R))); }
}

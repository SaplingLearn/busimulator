// The close-up of src/furniture/cafe_tables.js: slats with gaps, bent tube, feet; boards, bolts and a grey bloom on the picnic tables.
import * as K from '../kit.mjs';
import { materials, types, SIZE, chairs } from '../../../src/furniture/cafe_tables.js';
export const id = 'cafe_tables', order = 60, budget = 3800, replaces = Object.keys(types);
export { materials };
const M = 'cafe_tables_steel', Q = Math.PI / 2;
function table(o, round, R) {
  const T = SIZE.top / 2, h = SIZE.h;
  if (round) { K.lathe(o, 'cafe_tables_top', [[T - 0.012, h - 0.026], [T, h - 0.02], [T, h - 0.006], [T - 0.006, h]], { n: 20 }); K.lathe(o, 'cafe_tables_worn', [[T + 0.0015, h - 0.015], [T + 0.0015, h - 0.008]], { n: 20, cap: false }); }
  else { // strips of steel in a frame, daylight between them
    for (const s of [-1, 1]) { K.box(o, M, 2 * T, 0.028, 0.03, { bevel: 0.004, at: [0, h - 0.028, s * (T - 0.015)] }); K.box(o, M, 0.03, 0.028, 2 * T - 0.06, { bevel: 0, open: '-y -z +z', at: [s * (T - 0.015), h - 0.028, 0] }); }
    const n = 9, p = (2 * T - 0.06) / n; for (let i = 0; i < n; i++) strip(o, 'cafe_tables_top', T - 0.03, h - 0.004, (i - (n - 1) / 2) * p, p - 0.012);
  }
  K.tube(o, M, [[0, 0.04, 0], [0, h - 0.028, 0]], 0.026, { n: 8, caps: '' }); K.lathe(o, M, [[0.05, h - 0.05], [0.11, h - 0.03]], { n: 8, cap: false });
  for (let k = 0; k < 4; k++) o.put([0, 0, 0], [0, k * Q + Q / 2, 0], () => { K.bar(o, M, [0, 0.055, 0.0], [0, 0.024, 0.27], 0.035, 0.02); K.box(o, 'plastic_black', 0.036, 0.018, 0.036, { bevel: 0, at: [0, 0, 0.262] }); });
  if (R('cup') < 0.35) K.lathe(o, 'plastic_white', [[0.028, h], [0.038, h + 0.095], [0.04, h + 0.1, 'plastic_black'], [0.034, h + 0.11]], { n: 8, at: [0.12, 0, 0.1] });
}
/** A flat slat along x: its top and its two long edges [6]. */
function strip(o, m, a, y, z, w) { const b = w / 2, t = 0.007; o.quad(m, [-a, y, z + b], [a, y, z + b], [a, y, z - b], [-a, y, z - b]); o.quad(m, [-a, y - t, z + b], [a, y - t, z + b], [a, y, z + b], [-a, y, z + b]); o.quad(m, [a, y - t, z - b], [-a, y - t, z - b], [-a, y, z - b], [a, y, z - b]); }
function chair(o) {
  const c = SIZE.chair / 2, s0 = SIZE.seat, b = SIZE.back, r = 0.0105;
  for (const s of [-1, 1]) {
    const x = s * (c - 0.012);
    K.tube(o, M, K.bend([[x, 0.006, -c - 0.07], [x, s0 - 0.02, -c + 0.015], [x, b, -c - 0.075]], 0.05, 1), r, { n: 4, caps: '' });
    K.tube(o, M, K.bend([[x, 0.006, c + 0.012], [x, s0 - 0.016, c - 0.02], [x, s0 - 0.016, -c + 0.02]], 0.035, 1), r, { n: 4, caps: '' });
    for (const z of [-c - 0.07, c + 0.012]) K.lathe(o, 'plastic_black', [[0.016, 0], [0.014, 0.02]], { n: 4, at: [x, 0, z] });
  }
  const n = 6, p = (2 * c - 0.02) / n; for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * p; strip(o, 'cafe_tables_top', c - 0.012, s0 - 0.002 - 0.006 * Math.cos((z / c) * 1.4), z, p - 0.013); }
  for (let i = 0; i < 3; i++) { const y = s0 + 0.15 + i * 0.09, z = -c + 0.015 - 0.09 * ((y - s0) / (b - s0)); o.put([0, y, z], [-0.22, 0, 0], () => { const a = c - 0.015, b = 0.03; o.quad('cafe_tables_top', [-a, -b, 0.003], [a, -b, 0.003], [a, b, 0.003], [-a, b, 0.003]); o.quad('cafe_tables_top', [a, -b, -0.003], [-a, -b, -0.003], [-a, b, -0.003], [a, b, -0.003]); o.quad('cafe_tables_worn', [-a, b, 0.003], [a, b, 0.003], [a, b, -0.003], [-a, b, -0.003]); }); }
  K.tube(o, M, [[-c + 0.012, b, -c - 0.075], [c - 0.012, b, -c - 0.075]], r, { n: 4, caps: '' });
}
function picnic(o, R) {
  const P = SIZE.picnic, W = ['cafe_tables_wood', 'cafe_tables_wood_a', 'cafe_tables_wood_b'], F = 'cafe_tables_wood_frame', board = (w, y, z, i) => K.box(o, W[Math.floor(R(`b${i}`) * 3)], P.l - 0.02 * R(`l${i}`), 0.038, w, { bevel: 0.006, open: '', at: [0.012 * (R(`x${i}`) - 0.5), y - 0.038 - 0.003 * R(`y${i}`), z] });
  const n = 5, p = P.top / n; for (let i = 0; i < n; i++) board(p - 0.012, P.h, (i - (n - 1) / 2) * p, i);
  for (const s of [-1, 1]) for (const k of [0, 1]) board(0.128, P.seat, s * (P.reach - 0.04 - k * 0.14), 5 + k + (s > 0 ? 2 : 0));
  for (const s of [-1, 1]) {
    const x = s * 0.62;
    for (const z of [-1, 1]) { K.bar(o, F, [x, 0, z * 0.64], [x, P.h - 0.045, z * 0.2], 0.09, 0.04, { up: [1, 0, 0] }); for (const [y, zz] of [[P.seat - 0.085, 0.4], [P.h - 0.09, 0.225]]) K.lathe(o, 'galvanised', [[0.014, 0], [0.01, 0.008]], { n: 6, at: [x + s * 0.0455, y, z * zz], turn: [0, 0, -s * Q] }); }
    K.box(o, F, 0.038, 0.09, 2 * P.reach, { bevel: 0.006, open: '', at: [x - s * 0.042, P.seat - 0.13, 0] }); K.box(o, F, 0.038, 0.07, P.top - 0.06, { bevel: 0, open: '', at: [x - s * 0.042, P.h - 0.112, 0] });
    K.bar(o, F, [x - s * 0.05, P.seat - 0.09, 0], [s * 0.12, P.h - 0.045, 0], 0.07, 0.036);
  }
}
export function build(S, out) {
  for (const it of S.furniture) if (it.t === 'cafe') {
    const v = Math.floor(S.rand(id, it.x, it.z, 'v') * 6), R = (w) => S.rand(id, v, w);
    out.stand(it.x, it.z, it.h, (o) => {
      if (it.v === 3) return picnic(o, R);
      table(o, it.v === 1, R);
      chairs(it.v).forEach(([x, z, t], i) => o.put([x * (0.98 + 0.06 * R(`o${i}`)), 0, z * (0.98 + 0.06 * R(`o${i}`))], [0, t + 0.3 * (R(`t${i}`) - 0.5), 0], () => chair(o)));
    });
  }
}

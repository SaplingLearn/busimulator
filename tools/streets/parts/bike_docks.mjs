// Bike-share stations close up: docks, their plates, the pay post, the map panel. All faces blank.
import * as K from '../kit.mjs';
import { materials, types, SIZE, PITCH, BODY, solar } from '../../../src/furniture/bike_docks.js';
export const id = 'bike_docks', order = 60, budget = 2600, replaces = Object.keys(types);
export { materials };
const M = 'bike_docks_silver', DARK = 'bike_docks_silver_dark', PLATE = 'bike_docks_plate', T = SIZE.T;
const up = (o, m, x0, x1, y0, y1, z) => o.quad(m, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);

/** One dock: folded metal, front corners cut, a slot up its back and one for the wheel, a rubber lip, a lamp, a patch.
 *  paired: another dock stands against its back, so the back is left out. */
function dock(o, wear, paired) {
  const cut = 0.018, ring = ([w, a, b, y]) => [[-w, y, a], [-w, y, b - cut], [-w + cut, y, b], [w - cut, y, b], [w, y, b - cut], [w, y, a]];
  const [foot, , top] = BODY, A = ring(foot), B = ring([top[0], top[1], top[2], top[3] - 0.012]), e = 0.012, to = [3, 0, 0, 1, 1, 2];
  const cap = [[-top[0] + e, top[3], top[2] - e], [top[0] - e, top[3], top[2] - e], [top[0] - e, top[3], top[1] + (paired ? 0 : e)], [-top[0] + e, top[3], top[1] + (paired ? 0 : e)]];
  for (let k = 0; k < (paired ? 5 : 6); k++) {
    const j = (k + 1) % 6, a = cap[to[k]], b = cap[to[j]];
    o.quad(M, A[k], A[j], B[j], B[k]); if (a === b) o.tri(M, B[k], B[j], a); else o.quad(M, B[k], B[j], b, a);
  }
  o.quad(M, ...cap);
  if (!paired) o.quad('gap_dark', [0.028, 0.1, -0.152], [-0.028, 0.1, -0.152], [-0.028, 0.74, -0.152], [0.028, 0.74, -0.152]);
  const z = (y) => foot[2] + ((top[2] - foot[2]) * (y - T)) / (top[3] - T) + 0.002;     // the sloping front
  const front = (m, w, y0, y1, e = 0) => o.quad(m, [-w, y0, z(y0) + e], [w, y0, z(y0) + e], [w, y1, z(y1) + e], [-w, y1, z(y1) + e]);
  front('gap_dark', 0.03, T + 0.005, 0.7);
  // the lip that takes the bike's bracket
  const L = [[0.074, 0.705, z(0.705)], [0.074, 0.735, 0.135], [0.07, 0.806, 0.045]], n = L.map(([x, y, q]) => [-x, y, q]);
  o.quad('rubber', n[0], L[0], L[1], n[1]); o.quad('rubber', n[1], L[1], L[2], n[2]);
  o.tri('rubber', L[1], L[0], L[2]); o.tri('rubber', n[0], n[1], n[2]);
  const y = 0.803; K.level(o, 'bike_docks_patch', 0, -0.075, 0.115, 0.1, y); K.level(o, wear > 0.5 ? 'bike_docks_lamp' : 'bike_docks_screen', 0, 0.002, 0.07, 0.026, y);
}

/** The plates under a row: one for every four places, with sloped edges, a dark joint, bolts and a wheel slot a dock. */
function plates(o, it) {
  const L = it.n * PITCH / 2, D = SIZE.deep / 2, e = SIZE.edge, g = 0.005, y = T + 0.0025, base = it.two ? 0 : -SIZE.off;
  for (let a = 0; a < it.n; a += 4) {
    const b = Math.min(it.n, a + 4), first = a === 0, last = b === it.n, x0 = -L + a * PITCH, x1 = -L + b * PITCH, u0 = x0 + (first ? e : g), u1 = x1 - (last ? e : g), v0 = first ? x0 : u0, v1 = last ? x1 : u1, m = 0.012;
    o.quad(PLATE, [u0, T, D - e], [u1, T, D - e], [u1, T, -D + e], [u0, T, -D + e]);
    o.quad(PLATE, [v0, 0, D], [v1, 0, D], [u1, T, D - e], [u0, T, D - e]); o.quad(PLATE, [v1, 0, -D], [v0, 0, -D], [u0, T, -D + e], [u1, T, -D + e]);
    if (first) o.quad(PLATE, [v0, 0, -D], [v0, 0, D], [u0, T, D - e], [u0, T, -D + e]);
    if (last) o.quad(PLATE, [v1, 0, D], [v1, 0, -D], [u1, T, -D + e], [u1, T, D - e]); else { // the joint: dark to the ground, both slopes too
      K.level(o, 'gap_dark', x1, 0, 0.05, 2 * D - 2 * e, T - m); for (const q of [1, -1]) o.quad('gap_dark', [x1 - q * 0.025, 0, q * (D - 0.002)], [x1 + q * 0.025, 0, q * (D - 0.002)], [x1 + q * 0.025, T - m, q * (D - e)], [x1 - q * 0.025, T - m, q * (D - e)]);
    }
    for (const x of [u0 + 0.05, u1 - 0.05]) for (const z of [-0.33, 0.33]) o.put([x, 0, z], null, () => K.disc(o, DARK, 0.014, { y: y + 0.002, n: 6 }));
  }
  // where the wheels stand: a slot from the dock's foot to the edge, worn bright beside it
  const slot = (k, s, from) => { const x = (k - (it.n - 1) / 2) * PITCH, z0 = from, z1 = D - e - 0.02, zm = (s * (z0 + z1)) / 2; K.level(o, 'bike_docks_wear', x, zm, 0.15, z1 - z0, y - 0.001); K.level(o, 'gap_dark', x, zm, 0.055, z1 - z0 - 0.02, y + 0.0015); };
  for (let k = 0; k < it.docks; k++) slot(k, 1, it.two ? SIZE.pair + 0.21 : base + 0.21);
}

/** The pay post: a folded cabinet with a door, a hood over the screen, twelve blank keys, a card slot; mast and solar panel. */
function pay(o) {
  K.box(o, DARK, 0.44, 0.03, 0.28, { bevel: 0.006, at: [0, T, 0] });
  for (const x of [-0.19, 0.19]) K.disc(o, 'galvanised', 0.012, { y: T + 0.033, n: 6, at: [x, 0, 0.125] });
  K.box(o, M, 0.4, 1.63, 0.24, { bevel: 0.012, edges: 'all', at: [0, T + 0.03, 0] });
  K.panel(o, DARK, 0.34, 0.66, { fold: 0.006, bevel: 0.003, at: [0, 0.45, 0.12] }); K.disc(o, 'stainless', 0.014, { y: 0, n: 6, at: [0.135, 0.5, 0.1275], turn: [Math.PI / 2, 0, 0] });
  K.box(o, 'plastic_black', 0.34, 0.6, 0.02, { bevel: 0.006, open: '-z', at: [0, 0.94, 0.12] });
  up(o, 'bike_docks_screen', -0.14, 0.14, 1.28, 1.5, 0.142); up(o, 'bike_docks_map_blue', -0.12, 0.12, 1.3, 1.48, 0.1435);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const x = -0.105 + i * 0.045, q = 1.03 + j * 0.045; up(o, 'stainless', x - 0.017, x + 0.017, q - 0.017, q + 0.017, 0.142); }
  K.box(o, DARK, 0.11, 0.09, 0.025, { bevel: 0.005, open: '-z', at: [0.085, 1.09, 0.14] }); up(o, 'gap_dark', 0.045, 0.125, 1.128, 1.138, 0.167);
  up(o, 'gap_dark', 0.05, 0.12, 0.985, 1.02, 0.142);
  K.box(o, 'bike_docks_patch', 0.42, 0.3, 0.26, { bevel: 0.012, edges: 'all', at: [0, 1.7, 0] });
  o.quad(DARK, [0.15, 0.2, -0.122], [-0.15, 0.2, -0.122], [-0.15, 0.9, -0.122], [0.15, 0.9, -0.122]);
  K.lathe(o, DARK, [[0.06, 2], [0.06, 2.03], [0.036, 2.045]], { n: 8, cap: false, at: [0, 0, -0.03] });
  K.tube(o, M, [[0, 2.02, -0.03], [0, 3.27, -0.03]], 0.035, { n: 8, caps: false });
  K.bar(o, DARK, [0, 3.1, -0.03], [0, 3.27, 0.12], 0.03, 0.03, { ends: false });
  solar(o);
  o.put([0, 3.27, -0.03], [0.5, 0, 0], () => { for (const x of [-0.155, 0, 0.155]) K.level(o, 'bike_docks_silver_dark', x, 0, 0.006, 0.48, 0.0385); K.level(o, 'bike_docks_silver_dark', 0, 0, 0.62, 0.006, 0.04); });
}

/** The panel at the end of a row: a map without a word on one side, a poster shape on the other. */
function map(o) {
  for (const s of [-1, 1]) { K.box(o, M, 0.06, 1.9, 0.06, { bevel: 0, at: [s * 0.42, 0, 0] }); K.box(o, DARK, 0.13, 0.012, 0.16, { bevel: 0, at: [s * 0.42, 0, 0] }); }
  K.box(o, M, 0.78, 1.3, 0.05, { bevel: 0, open: '-x +x', at: [0, 0.56, 0] });
  up(o, 'bike_docks_map', -0.35, 0.35, 0.62, 1.8, 0.027); up(o, 'bike_docks_map_blue', -0.35, 0.35, 1.5, 1.8, 0.029);
  up(o, 'bike_docks_map_green', -0.28, -0.08, 0.98, 1.16, 0.029); up(o, 'bike_docks_map_green', 0.1, 0.3, 1.26, 1.4, 0.029);
  for (const y of [0.92, 1.22, 1.45]) up(o, 'white_paint', -0.35, 0.35, y - 0.011, y + 0.011, 0.031);
  for (const x of [-0.05, 0.2]) up(o, 'white_paint', x - 0.009, x + 0.009, 0.72, 1.5, 0.033);
  o.put([0, 0, 0], [0, Math.PI, 0], () => { up(o, 'bike_docks_map', -0.35, 0.35, 0.62, 1.8, 0.027); up(o, 'bike_docks_patch', -0.35, 0.35, 1.62, 1.8, 0.029); up(o, 'bike_docks_map_blue', -0.27, 0.27, 0.95, 1.5, 0.029); });
}

export function build(S, out) {
  for (const it of S.furniture) {
    if (it.t === 'dock') { const w = S.rand(id, it.x, it.z, 'lamp'); out.stand(it.x, it.z, it.h, (o) => dock(o, w, it.v === 1)); }
    else if (it.t === 'dockplate') out.stand(it.x, it.z, it.h, (o) => plates(o, it));
    else if (it.t === 'dockpay') out.stand(it.x, it.z, it.h, pay);
    else if (it.t === 'dockmap') out.stand(it.x, it.z, it.h, map);
  }
}

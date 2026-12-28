// Bike-share stations close up: docks, their plates, the pay post, the map panel. The words are ours; no name, mark or sponsor of the real ones.
import * as K from '../kit.mjs';
import { words, wide } from './campus_maps.mjs';
import { materials, types, SIZE, PITCH, CHEEK, cheekX, GAP, PILLAR, PANEL, pillarRing, flat, rect, payFins, payFace, mapFace, posterFace, solar } from '../../../src/furniture/bike_docks.js';
export const id = 'bike_docks', order = 60, budget = 2600, replaces = Object.keys(types);
export { materials };
const G = 'bike_docks_grey', DARK = 'bike_docks_dark', SILVER = 'bike_docks_silver', BLACK = 'bike_docks_black', PLATE = 'bike_docks_plate', T = SIZE.T;
/** a face lying at height y */
const top = (o, m, x0, x1, z0, z1, y) => o.quad(m, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]);

/** The older dock: two tapering cheeks with a step at the foot, the wheel between them, a cap across, the black lock at its front. */
function dock(o, wear) {
  const n = CHEEK.length, H = SIZE.top, [zb, zf] = [CHEEK[1][0], CHEEK[2][0]], x = cheekX(H);
  for (const s of [1, -1]) o.put([0, 0, 0], null, () => {
    o.poly(G, CHEEK.map(([z, y]) => [cheekX(y), y, z])); o.poly(DARK, CHEEK.map(([z, y]) => [GAP, y, z]).reverse());
    for (const i of [0, 2, 3, 4]) { const [a, b] = [CHEEK[i], CHEEK[(i + 1) % n]]; o.quad(G, [cheekX(a[1]), a[1], a[0]], [GAP, a[1], a[0]], [GAP, b[1], b[0]], [cheekX(b[1]), b[1], b[0]]); }
  }, [s, 1, 1]);
  top(o, G, -x, x, zb, zf, H); top(o, 'bike_docks_white', -0.066, 0.066, zb + 0.015, 0.06, H + 0.002);
  o.poly('bike_docks_blue', [[-0.066, H + 0.004, 0.06], [0.066, H + 0.004, 0.06], [0.066, H + 0.004, 0.025], [-0.066, H + 0.004, -0.005]]);
  o.quad(G, [GAP, H - 0.14, zb], [-GAP, H - 0.14, zb], [-GAP, H, zb], [GAP, H, zb]);                  // across the back, over the wheel
  K.box(o, BLACK, 0.15, 0.135, 0.05, { bevel: 0, open: '-z', at: [0, H - 0.145, zf + 0.022] });
  rect(o, 'gap_dark', -0.022, 0.022, H - 0.13, H - 0.05, zf + 0.049); rect(o, wear > 0.35 ? 'bike_docks_lamp' : 'red_paint', 0.045, 0.06, H - 0.04, H - 0.025, zf + 0.049);
  top(o, 'stainless', -GAP, GAP, 0.12, 0.14, T + 0.02);                                              // the bar before the wheel
}
/** The newer one: a round-backed pillar, open to the front, a silver lock at its head, a dark solar strip down each side. */
function pillar(o, wear) {
  const P = PILLAR, R = pillarRing(4), H = P.top, zi = P.in;
  for (let i = 0; i + 1 < R.length; i++) { const [a, b] = [R[i], R[i + 1]]; o.quad(G, [a[0], T, a[1]], [b[0], T, b[1]], [b[0], H, b[1]], [a[0], H, a[1]]); }
  o.poly(G, R.map(([x, z]) => [x, H, z])); o.poly('bike_docks_white', [[-0.085, H + 0.002, 0.03], [0.085, H + 0.002, 0.03], [0.085, H + 0.002, -0.14], [0.04, H + 0.002, -0.22], [-0.04, H + 0.002, -0.22], [-0.085, H + 0.002, -0.14]]);
  o.poly('bike_docks_blue', [[-0.085, H + 0.004, -0.07], [0.085, H + 0.004, -0.11], [0.085, H + 0.004, -0.14], [-0.085, H + 0.004, -0.14]]);
  for (const s of [1, -1]) o.put([0, 0, 0], null, () => {
    o.quad(G, [P.gap, T, P.front], [P.w, T, P.front], [P.w, H, P.front], [P.gap, H, P.front]); o.quad(DARK, [P.gap, T, zi], [P.gap, T, P.front], [P.gap, H, P.front], [P.gap, H, zi]);
    o.put([P.w + 0.002, 0, 0], [0, Math.PI / 2, 0], () => {                                          // x here: to the back
      flat(o, 'bike_docks_solar', [[0.06, 0.17], [0.1, 0.13], [0.14, 0.17], [0.14, 0.7], [0.1, 0.74], [0.06, 0.7]], 0);
      if (s > 0) flat(o, 'bike_docks_white', Array.from({ length: 6 }, (_, i) => [0.1 + 0.022 * Math.cos(i * Math.PI / 3), 0.82 + 0.022 * Math.sin(i * Math.PI / 3)]), 0);
      rect(o, BLACK, -0.055, -0.02, 0.73, 0.83, 0.0025); rect(o, wear > 0.35 ? 'bike_docks_lamp' : BLACK, -0.047, -0.028, 0.735, 0.755, 0.004);
    });
  }, [s, 1, 1]);
  rect(o, DARK, -P.gap, P.gap, T, H, zi);
  K.box(o, SILVER, 0.246, 0.175, 0.1, { bevel: 0, open: '-z', at: [0, 0.7, 0.045] }); rect(o, 'gap_dark', -0.05, 0.05, 0.72, 0.8, 0.0965);
  for (const s of [1, -1]) K.box(o, SILVER, 0.07, 0.05, 0.05, { bevel: 0, open: '-y -z', at: [s * 0.08, T, P.front + 0.025] });
}

/** The plates under a row: one for every four places, with sloped edges, a dark joint and bolts. */
function plates(o, it) {
  const L = it.n * PITCH / 2, D = SIZE.deep / 2, e = SIZE.edge, g = 0.005, y = T + 0.0025;
  for (let a = 0; a < it.n; a += 4) {
    const b = Math.min(it.n, a + 4), first = a === 0, last = b === it.n, x0 = -L + a * PITCH, x1 = -L + b * PITCH, u0 = x0 + (first ? e : g), u1 = x1 - (last ? e : g), v0 = first ? x0 : u0, v1 = last ? x1 : u1, m = 0.012;
    o.quad(PLATE, [u0, T, D - e], [u1, T, D - e], [u1, T, -D + e], [u0, T, -D + e]);
    o.quad(PLATE, [v0, 0, D], [v1, 0, D], [u1, T, D - e], [u0, T, D - e]); o.quad(PLATE, [v1, 0, -D], [v0, 0, -D], [u0, T, -D + e], [u1, T, -D + e]);
    if (first) o.quad(PLATE, [v0, 0, -D], [v0, 0, D], [u0, T, D - e], [u0, T, -D + e]);
    if (last) o.quad(PLATE, [v1, 0, D], [v1, 0, -D], [u1, T, -D + e], [u1, T, D - e]); else { // the joint: dark to the ground, both slopes too
      K.level(o, 'gap_dark', x1, 0, 0.05, 2 * D - 2 * e, T - m); for (const q of [1, -1]) o.quad('gap_dark', [x1 - q * 0.025, 0, q * (D - 0.002)], [x1 + q * 0.025, 0, q * (D - 0.002)], [x1 + q * 0.025, T - m, q * (D - e)], [x1 - q * 0.025, T - m, q * (D - e)]);
    }
    for (const x of [u0 + 0.05, u1 - 0.05]) for (const z of [-0.33, 0.33]) o.put([x, 0, z], null, () => K.disc(o, 'gap_dark', 0.014, { y, n: 6 }));
  }
}

/** The pay post: a pale shell with a black front (blank head, blue card, lit screen, card reader, button), coloured side plates, black mast, solar panel. */
function pay(o) {
  K.box(o, 'bike_docks_shell', 0.4, 1.96, 0.24, { bevel: 0.015, edges: 'all', at: [0, T, 0] });
  K.box(o, BLACK, 0.35, 1.8, 0.016, { bevel: 0.005, open: '-z', at: [0, 0.12, 0.12] });
  payFace(o, 0.138); payFins(o);
  for (const y of [1.655, 1.625, 1.6]) rect(o, 'bike_docks_white', 0.02, y > 1.65 ? 0.12 : 0.14, y - 0.008, y, 0.14);
  rect(o, 'bike_docks_light', -0.09, -0.005, 1.26, 1.38, 0.14); for (const y of [1.29, 1.34]) rect(o, 'bike_docks_deep', 0.01, 0.085, y - 0.02, y + 0.02, 0.14);
  K.box(o, SILVER, 0.1, 0.13, 0.02, { bevel: 0.004, open: '-z', at: [0, 1.04, 0.134] }); rect(o, 'gap_dark', -0.006, 0.006, 1.06, 1.15, 0.156); rect(o, 'gap_dark', -0.035, 0.035, 1.065, 1.09, 0.155);
  o.put([0.12, 1.12, 0.139], [Math.PI / 2, 0, 0], () => { K.disc(o, 'stainless', 0.018, { y: 0, n: 8 }); K.disc(o, 'bike_docks_lamp', 0.011, { y: 0.002, n: 6 }); });
  rect(o, DARK, -0.14, 0.14, 0.2, 0.8, 0.138);
  K.tube(o, BLACK, [[0, 1.99, -0.03], [0, 3.27, -0.03]], 0.045, { n: 8, caps: false });
  K.bar(o, BLACK, [0, 3.08, -0.03], [0, 3.25, 0.13], 0.035, 0.035, { ends: false });
  solar(o);
  o.put([0, 3.27, -0.03], [0.5, 0, 0], () => { for (const x of [-0.155, 0, 0.155]) K.level(o, DARK, x, 0, 0.006, 0.48, 0.0385); K.level(o, DARK, 0, 0, 0.62, 0.006, 0.04); });
}

/** A plain bicycle in lines, its wheels' middle at y, k metres from axle to axle. */
function bicycle(o, m, y, k, z) {
  const t = 0.035 * k, r = 0.32 * k, line = (a, b, w = t) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [-(b[1] - a[1]) / L * w, (b[0] - a[0]) / L * w]; flat(o, m, [[a[0] - u[0], a[1] - u[1]], [b[0] - u[0], b[1] - u[1]], [b[0] + u[0], b[1] + u[1]], [a[0] + u[0], a[1] + u[1]]], z); };
  const B = [-0.05 * k, y], S = [-0.18 * k, y + 0.42 * k], F = [0.36 * k, y + 0.46 * k];
  for (const x of [-k / 2, k / 2]) for (let i = 0; i < 14; i++) { const [a, b] = [i, i + 1].map((q) => (q / 14) * 2 * Math.PI); flat(o, m, [[a, r - t], [a, r + t], [b, r + t], [b, r - t]].map(([q, R]) => [x + R * Math.cos(q), y + R * Math.sin(q)]), z); }
  line([-k / 2, y], B); line([-k / 2, y], S); line(B, S); line(B, F); line([k / 2, y], [0.33 * k, y + 0.58 * k]); line([0.33 * k, y + 0.58 * k], [0.2 * k, y + 0.6 * k]); line([-0.28 * k, y + 0.46 * k], [-0.1 * k, y + 0.46 * k], t * 1.3);
}
/** The panel at the end of a row: a map made of a few flat shapes on one side, an invented poster on the other. */
function map(o) {
  const { W, H, D, w } = PANEL, z = D / 2 + 0.002;
  K.box(o, BLACK, 2 * W, H, D, { bevel: 0.008, edges: 'all' });
  mapFace(o, z);
  words(o, 'bike_docks_deep', 'CYCLE MAP', -0.33, 1.83, 0.085, z + 0.004);
  for (let i = 0; i < 17; i++) if (i % 6 !== 5) rect(o, 'bike_docks_white', -w + 0.03, -0.17 - 0.09 * (((i * 7) % 5) / 5), 1.63 - i * 0.06, 1.642 - i * 0.06 + (i % 6 ? 0 : 0.012), z + 0.002); // lines nobody can read
  for (const [x, y] of [[-0.05, 0.72], [0.12, 1.12], [0.34, 0.8]]) flat(o, 'bike_docks_white', [[x - 0.012, 0.44], [x + 0.012, 0.44], [x + 0.03 + (y - 0.6) * 0.1, 1.22], [x + 0.008 + (y - 0.6) * 0.1, 1.22]], z + 0.004);
  for (const [x, y, m] of [[0.02, 1.13, 'orange'], [0.16, 1.09, 'deep'], [0.3, 1.05, 'deep'], [-0.06, 0.78, 'deep'], [0.34, 0.74, 'deep'], [0.27, 1.52, 'deep']]) flat(o, `bike_docks_${m}`, Array.from({ length: 6 }, (_, i) => [x + 0.02 * Math.cos(i * Math.PI / 3), y + 0.02 * Math.sin(i * Math.PI / 3)]), z + 0.006);
  o.put([0, 0, 0], [0, Math.PI, 0], () => { posterFace(o, z); bicycle(o, 'bike_docks_white', 1.06, 0.46, z + 0.006); const h = 0.13; words(o, 'bike_docks_white', 'HOP ON', -w + 0.07, 1.64, h, z + 0.004); });
}

export function build(S, out) {
  for (const it of S.furniture) {
    if (it.t === 'dock') { const w = S.rand(id, it.x, it.z, 'lamp'); out.stand(it.x, it.z, it.h, (o) => (it.v === 1 ? pillar : dock)(o, w > 0.1 ? 1 : 0)); }
    else if (it.t === 'dockplate') out.stand(it.x, it.z, it.h, (o) => plates(o, it));
    else if (it.t === 'dockpay') out.stand(it.x, it.z, it.h, pay);
    else if (it.t === 'dockmap') out.stand(it.x, it.z, it.h, map);
  }
}

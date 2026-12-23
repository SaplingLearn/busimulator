// The close-up of src/furniture/street_cabinets.js: louvres cut into all four sides of the lamp box, the doors, hinges, lock and
// roof edge of the phone cabinet, and what the street does to them: rust at the foot, dirt, a coat of the wrong paint.
import * as K from '../kit.mjs';
import { materials, types, SIZE, PLINTH } from '../../../src/furniture/street_cabinets.js';
export const id = 'street_cabinets', order = 60, budget = 900, replaces = Object.keys(types);
export { materials };
const Q = Math.PI / 2, quad = (o, m, x0, x1, y0, y1, z) => o.quad(m, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
/** An uneven band of dirt or rust at the foot of a face w wide. */
const splash = (o, m, w, y, z, R, k) => { const n = 5, H = Array.from({ length: n + 1 }, (_, i) => 0.012 + 0.045 * R(`sp${k}${i}`)); for (let i = 0; i < n; i++) { const a = -w / 2 + (w * i) / n, b = a + w / n; o.quad(m, [a, y, z], [b, y, z], [b, y + H[i + 1], z], [a, y + H[i], z]); } };

function lampBox(o, R) {
  const [w, d, h] = SIZE[0], a = w / 2, B = 'street_cabinets_black', U = 'street_cabinets_rub';
  K.box(o, 'grout', w + 0.05, 0.018, d + 0.05, { bevel: 0.008 });
  K.box(o, B, w, h - 0.034, d, { bevel: 0, edges: 'all', open: '-y +y' });
  K.box(o, B, w + 0.03, 0.034, d + 0.03, { bevel: 0.009, at: [0, h - 0.034, 0] });
  K.lathe(o, U, [[0.18, h], [0.165, h + 0.018]], { n: 12 });                     // the collar where the post comes out
  for (let k = 0; k < 4; k++) o.put([0, 0, 0], [0, k * Q, 0], () => {
    quad(o, U, -a, a, h - 0.046, h - 0.034, a + 0.002);                          // the light edge under the lid
    if (k === 0) { K.panel(o, B, w - 0.07, h - 0.12, { fold: 0.012, gap: 0.006, at: [0, h / 2 - 0.01, a] }); K.lathe(o, 'stainless', [[0.014, 0], [0.012, 0.005]], { n: 6, at: [a - 0.075, h * 0.5, a + 0.012], turn: [Q, 0, 0] }); }
    const z = a + (k ? 0.001 : 0.013);
    for (const y of [0.3, 0.68]) K.louvre(o, k ? U : U, 0.4, 0.17, { pitch: 0.034, deep: 0.012, at: [0, y, z] });
    splash(o, R(`r${k}`) < 0.5 ? 'street_cabinets_rust' : 'street_cabinets_dirt', w - 0.004, 0.019, z + (k ? 0.001 : 0.0015), R, k);
  });
  if (R('sticker') < 0.6) o.put([-0.12 + 0.2 * R('sx'), 0.49, a + 0.0145], [0, 0, 0.2 * (R('st') - 0.5)], () => quad(o, 'paper', -0.045, 0.045, -0.03, 0.03, 0));
}
function phoneBox(o, R) {
  const [w, d, h] = SIZE[1], G = 'street_cabinets_green', D = 'street_cabinets_door', y0 = PLINTH, y1 = h - 0.05;
  K.box(o, 'concrete', w + 0.08, y0, d + 0.08, { bevel: 0.012 });
  K.box(o, G, w, y1 - y0, d, { bevel: 0, open: '-y +y', at: [0, y0, 0] });
  // a roof that falls to the front, its edge turned down
  const a = w / 2 + 0.026, z0 = -d / 2 - 0.018, z1 = d / 2 + 0.036, f = h - 0.05, b = h;
  o.quad('street_cabinets_roof', [-a, f + 0.018, z1], [a, f + 0.018, z1], [a, b, z0], [-a, b, z0]);
  o.quad('street_cabinets_roof', [-a, f - 0.014, z1], [a, f - 0.014, z1], [a, f + 0.018, z1], [-a, f + 0.018, z1]);
  o.quad('street_cabinets_roof', [a, f - 0.014, z0], [-a, f - 0.014, z0], [-a, b, z0], [a, b, z0]);
  for (const s of [-1, 1]) { const P = [[s * a, f - 0.014, z1], [s * a, f - 0.014, z0], [s * a, b, z0], [s * a, f + 0.018, z1]]; o.quad('street_cabinets_roof', ...(s > 0 ? P : P.reverse())); }
  o.quad('gap_dark', [-a, f - 0.013, d / 2], [a, f - 0.013, d / 2], [a, f - 0.013, z1], [-a, f - 0.013, z1]);
  const H = y1 - y0 - 0.08, y = (y0 + y1) / 2 - 0.005;
  for (const s of [-1, 1]) {
    K.panel(o, D, 0.578, H, { fold: 0.014, bevel: 0.005, gap: 0.006, at: [s * 0.296, y, d / 2] });
    for (const t of [-0.36, 0, 0.36]) K.lathe(o, 'galvanised', [[0.009, -0.035], [0.009, 0.035]], { n: 6, at: [s * 0.592, y + t, d / 2 + 0.009] });
    K.louvre(o, 'street_cabinets_roof', 0.34, 0.09, { pitch: 0.03, deep: 0.011, at: [s * 0.296, y + H / 2 - 0.1, d / 2 + 0.014] });
    o.put([s * (w / 2), y + H / 2 - 0.16, 0], [0, s * Q, 0], () => K.louvre(o, 'street_cabinets_roof', 0.26, 0.09, { pitch: 0.03, deep: 0.01 }));
  }
  // lift handle and lock on the leaf that opens first
  K.box(o, 'galvanised', 0.03, 0.13, 0.02, { bevel: 0.004, open: '-z', at: [0.05, y - 0.065, d / 2 + 0.023] });
  K.lathe(o, 'stainless', [[0.013, 0], [0.011, 0.005]], { n: 6, at: [0.05, y - 0.1, d / 2 + 0.014], turn: [Q, 0, 0] });
  if (R('over') < 0.65) { const x = -0.296 + 0.1 * (R('ox') - 0.5), v = y - 0.1 + 0.2 * R('oy'), z = d / 2 + 0.0155, e = 0.19; o.poly('street_cabinets_over', [[x - e, v - 0.12, z], [x + e * 0.8, v - 0.14, z], [x + e, v - 0.02, z], [x + e * 0.9, v + 0.13, z], [x - e * 0.7, v + 0.15, z], [x - e * 1.1, v + 0.04, z]]); }
  if (R('st') < 0.7) o.put([0.36, y + 0.12, d / 2 + 0.0155], [0, 0, 0.3 * (R('s2') - 0.5)], () => quad(o, 'paper', -0.04, 0.04, -0.055, 0.055, 0));
  splash(o, 'street_cabinets_dirt', w, y0, d / 2 + 0.0012, R, 0); splash(o, 'street_cabinets_rust', 0.56, y0 + 0.036, d / 2 + 0.0155, R, 1);
}
function pillar(o, R) {
  const [w, d, h] = SIZE[2], M = 'street_cabinets_pillar';
  K.box(o, 'street_cabinets_dirt', w + 0.07, 0.012, d + 0.07, { bevel: 0.006 });
  K.box(o, M, w, 0.3, d, { bevel: 0, open: '-y +y' }); K.box(o, M, w + 0.012, h - 0.3, d + 0.012, { bevel: 0.014, at: [0, 0.3, 0] });
  quad(o, 'gap_dark', -w / 2 - 0.006, w / 2 + 0.006, 0.292, 0.3, d / 2 + 0.002);
  for (const s of [-1, 1]) K.lathe(o, 'stainless', [[0.009, 0], [0.007, 0.005]], { n: 5, at: [s * (w / 2 - 0.03), 0.35, d / 2 + 0.006], turn: [Q, 0, 0] });
  o.put([0, 0.78, d / 2 + 0.0075], null, () => quad(o, 'street_cabinets_over', -0.07, 0.07, -0.05, 0.05, 0));
  splash(o, 'street_cabinets_dirt', w, 0.012, d / 2 + 0.0015, R, 0);
}
export function build(S, out) {
  for (const it of S.furniture) if (it.t === 'streetbox') { const R = (w) => S.rand(id, it.x, it.z, w), lean = it.v === 2 ? 0.05 * (R('lean') - 0.5) : 0; out.stand(it.x, it.z, it.h, (o) => o.put([0, 0, 0], [0, 0, lean], () => [lampBox, phoneBox, pillar][it.v](o, R))); }
}

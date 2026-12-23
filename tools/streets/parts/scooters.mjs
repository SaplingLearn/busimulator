// The close-up of src/furniture/scooters.js.
import * as K from '../kit.mjs';
import { materials, types, SIZE, PAINT } from '../../../src/furniture/scooters.js';
export const id = 'scooters', order = 60, budget = 1100, replaces = Object.keys(types);
export { materials };
const Q = Math.PI / 2;
/** A wheel with its axle along z: tyre with a rounded tread, rim, hub, on both sides. */
function wheel(o, motor) {
  const r = SIZE.r, w = 0.023;
  o.put([0, 0, 0], [Q, 0, 0], () => {
    K.lathe(o, 'rubber', [[r - 0.014, -w], [r - 0.003, -w * 0.7], [r, 0], [r - 0.003, w * 0.7], [r - 0.014, w]], { n: 12, cap: false });
    for (const s of [-1, 1]) o.put([0, 0, 0], s < 0 ? [Math.PI, 0, 0] : null, () => {
      K.lathe(o, 'rubber', [[r - 0.014, w], [r - 0.032, w - 0.003]], { n: 12, cap: false });
      K.lathe(o, motor ? 'scooters_grey' : 'scooters_edge', [[r - 0.032, w - 0.003], [0.032, w - 0.012, 'scooters_black'], [0.026, w + 0.006], [0, w + 0.006]], { n: 8 });
    });
  });
}
function scooter(o, m, R) {
  const { r, base, deck, bar, half, rake, lean } = SIZE, x = base / 2;
  o.put([0, 0, 0], [lean, 0, 0], () => {
    o.put([-x, r, 0], null, () => wheel(o, true));
    const steer = 0.5 * (R('steer') - 0.35);
    // deck: a flat box, grip mat on top, a pale edge, the hump of the tail with its light
    K.box(o, m, 0.54, 0.05, 0.148, { bevel: 0.01, edges: 'all', open: '', at: [-0.07, deck - 0.05, 0] });
    K.level(o, 'scooters_grip', -0.07, 0, 0.5, 0.122, deck + 0.0015);
    for (const s of [-1, 1]) o.put([-0.07, deck - 0.026, s * 0.0745], s < 0 ? [0, Math.PI, 0] : null, () => o.quad('scooters_edge', [-0.25, -0.005, 0], [0.25, -0.005, 0], [0.25, 0.005, 0], [-0.25, 0.005, 0]));
    for (const s of [-1, 1]) K.bar(o, m, [-0.33, deck - 0.028, s * 0.046], [-x - 0.01, r + 0.004, s * 0.046], 0.034, 0.012);
    // rear guard over the wheel
    const G = Array.from({ length: 5 }, (_, i) => { const a = 0.35 + (i / 4) * 1.75; return [-x + Math.cos(a) * (r + 0.018), r + Math.sin(a) * (r + 0.018)]; });
    for (let i = 0; i < 4; i++) for (const up of [1, -1]) { const [a, b] = [G[i], G[i + 1]], P = [[a[0], a[1], -0.035], [a[0], a[1], 0.035], [b[0], b[1], 0.035], [b[0], b[1], -0.035]]; o.quad(m, ...(up > 0 ? P : P.reverse())); }
    o.put([G[4][0] - 0.004, G[4][1], 0], [0, -Q, 0], () => o.quad('scooters_mark', [-0.022, -0.012, 0], [0.022, -0.012, 0], [0.022, 0.012, 0], [-0.022, 0.012, 0]));
    // neck, fork, stem, all turned with the bar
    K.bar(o, m, [0.17, deck - 0.028, 0], [x - 0.055, deck + 0.13, 0], 0.052, 0.06);
    o.put([x - 0.04, 0, 0], [0, steer, 0], () => {
      const at = (y) => 0.03 - (rake + 0.02) * ((y - r) / (bar - r));
      o.put([0.04, r, 0], null, () => wheel(o, false));
      for (const s of [-1, 1]) K.bar(o, m, [0.04, r, s * 0.036], [at(0.29), 0.29, s * 0.034], 0.028, 0.012);
      K.box(o, m, 0.07, 0.03, 0.09, { bevel: 0.006, open: '', at: [at(0.29), 0.275, 0] });
      K.tube(o, m, [[at(0.27), 0.27, 0], [at(bar), bar, 0]], 0.022, { n: 8 });
      K.lathe(o, 'scooters_edge', [[0.028, 0], [0.028, 0.045]], { n: 8, at: [at(0.36), 0.35, 0] });              // the folding joint
      K.box(o, 'scooters_black', 0.02, 0.06, 0.012, { bevel: 0, at: [at(0.36) - 0.03, 0.34, 0] });
      const b = at(bar), y = bar;
      K.tube(o, m, [[b, y, -half + 0.1], [b, y, half - 0.1]], 0.014, { n: 6, caps: '' });
      for (const s of [-1, 1]) { K.tube(o, 'scooters_grip', [[b, y, s * (half - 0.11)], [b, y, s * half]], 0.018, { n: 6 }); K.bar(o, 'scooters_edge', [b + 0.016, y - 0.004, s * (half - 0.12)], [b + 0.045, y - 0.014, s * (half - 0.02)], 0.01, 0.008); }
      K.box(o, 'scooters_black', 0.055, 0.02, 0.075, { bevel: 0.004, open: '', at: [b, y + 0.008, 0] });       // the dark display
      K.lathe(o, 'glass', [[0.022, 0], [0.018, 0.016], [0, 0.02]], { n: 8, at: [at(y - 0.07) + 0.02, y - 0.07, 0], turn: [0, 0, -Q] });  // the lamp
      K.tube(o, 'scooters_grip', [[b + 0.02, y - 0.01, -0.09], [b + 0.055, y - 0.11, -0.05], [at(0.7) + 0.028, 0.7, 0], [at(0.33) + 0.03, 0.33, 0.012]], 0.0035, { n: 3, caps: '' });
    });
  });
  // the side stand, on the side it leans to
  const foot = Math.sin(lean) * deck; K.bar(o, 'scooters_edge', [-0.02, deck - 0.04, foot + 0.055], [-0.07, 0.004, foot + 0.15], 0.012, 0.012);
}
export function build(S, out) { for (const it of S.furniture) if (it.t === 'scooter') { const v = Math.floor(S.rand(id, it.x, it.z, 'v') * 5); out.stand(it.x, it.z, it.h, (o) => o.put([0, 0, -SIZE.aside], null, () => scooter(o, PAINT[it.v], (w) => S.rand(id, v, w)))); } }

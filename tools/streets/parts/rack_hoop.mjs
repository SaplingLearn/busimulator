// A bike hoop close up: one bent tube set in the brick, worn at the bend.
import * as K from '../kit.mjs';
import { materials, SIZE, line } from '../../../src/furniture/rack_hoop.js';
export const id = 'rack_hoop', order = 60, budget = 2200, replaces = ['rack'];
export { materials };
const BEND = 7, STEP = Math.PI / BEND, FLAT = Math.cos(Math.PI / 8);

/** A worn patch on the bend, from a to b (in pieces of the bend, 0 at the left leg), on the flat of the tube that
 *  looks out at `phi` from the plane of the hoop; it lies on that flat, 1.5 mm proud, and ends in a point. */
function worn(o, a, b, phi, w) {
  const { R, r, y } = SIZE, rho = r * FLAT + 0.0015, at = (t, e) => {
    const i = Math.min(BEND - 1, Math.floor(t)), f = t - i, p = (k) => { const g = k * STEP, n = (rho * Math.cos(phi) - e * Math.sin(phi)) / Math.cos(STEP / 2) + R; return [-Math.cos(g) * n, y + Math.sin(g) * n, rho * Math.sin(phi) + e * Math.cos(phi)]; };
    const u = p(i), v = p(i + 1); return u.map((c, k) => c + (v[k] - c) * f);
  };
  const cuts = [a]; for (let k = Math.ceil(a + 1e-6); k < b; k++) cuts.push(k); cuts.push(b);
  for (let k = 0; k + 1 < cuts.length; k++) {
    const e0 = k ? w : w * 0.35, e1 = k + 2 < cuts.length ? w : w * 0.2, m = (cuts[k] + cuts[k + 1]) / 2 * STEP;
    K.face(o, 'rack_hoop_scuff', at(cuts[k], -e0), at(cuts[k], e0), at(cuts[k + 1], e1), at(cuts[k + 1], -e1), [-Math.cos(m) * Math.cos(phi), Math.sin(m) * Math.cos(phi), Math.sin(phi)]);
  }
}
/** A lock somebody left: a shackle and its bar. Middle of the shackle's bow at 0, the bar 0.19 below, across z. */
export function lostLock(o) {
  K.tube(o, 'stainless', [[0, -0.19, -0.045], [0, -0.025, -0.045], [0, 0, 0], [0, -0.025, 0.045], [0, -0.19, 0.045]], 0.008, { n: 3, caps: '' });
  K.tube(o, 'plastic_black', [[0, -0.19, -0.08], [0, -0.19, 0.08]], 0.017, { n: 5 });
}
export function build(S, out) {
  for (const it of S.furniture) if (it.t === 'rack') out.stand(it.x, it.z, it.h, (o) => {
    const v = Math.floor(S.rand(id, it.x, it.z, 'kind') * 4), lean = v === 2 ? 0.02 : 0;
    o.put([0, 0, 0], [lean, 0, 0], () => {
      K.tube(o, 'rack_hoop_black', line(BEND), SIZE.r, { n: 8, caps: '' });
      if (v !== 3) worn(o, 2.1, 4.8, 0, 0.0095);
      if (v === 0 || v === 3) worn(o, 1.2, 2.9, Math.PI / 4, 0.009);
      if (v === 1) worn(o, 3.9, 5.7, -Math.PI / 4, 0.009);
      if (v === 1) o.quad('plastic_white', [-0.19, 0.24, 0.0292], [-0.17, 0.24, 0.0292], [-0.17, 0.275, 0.0292], [-0.19, 0.275, 0.0292]);
    });
    for (const s of [-1, 1]) K.disc(o, 'rack_hoop_dirt', SIZE.r + 0.018, { n: 7, y: 0.004, at: [s * SIZE.R, 0, 0] });
    if (S.rand(id, it.x, it.z, 'lock') < 0.08) o.put([SIZE.R - 0.035, 0.022, 0.01], [0.06, 0.5, -Math.PI / 2 + 0.06], () => lostLock(o));
  });
}

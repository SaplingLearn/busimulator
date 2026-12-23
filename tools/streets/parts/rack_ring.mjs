// The city's post-and-ring bike rack close up.
import * as K from '../kit.mjs';
import { materials, SIZE, ringLine } from '../../../src/furniture/rack_ring.js';
import { lostLock } from './rack_hoop.mjs';
export const id = 'rack_ring', order = 60, budget = 1400, replaces = ['ring'];
export { materials };
const N = 14;
/** Worn paint on the ring from piece a to piece b, on the flat that looks out and to side f, tapering to its ends. */
function worn(o, a, b, w, f) {
  const L = ringLine(N), rho = SIZE.r * Math.cos(Math.PI / 6) + 0.0015;
  for (let k = a; k < b; k++) {
    const P = [L[(k + N) % N], L[(k + 1 + N) % N]].map(([x, y]) => { return (e) => { const q = 1 + (rho * Math.cos(Math.PI / 6) - e * 0.5) / Math.cos(Math.PI / N) / SIZE.R; return [x * q, SIZE.y + (y - SIZE.y) * q, f * (rho * 0.5 + e * Math.cos(Math.PI / 6))]; }; });
    const e0 = k === a ? w * 0.3 : w, e1 = k === b - 1 ? w * 0.3 : w;
    K.face(o, 'rack_ring_scuff', P[0](-e0), P[0](e0), P[1](e1), P[1](-e1), [L[(k + N) % N][0] * 4, (L[(k + N) % N][1] - SIZE.y) * 4, f * 0.4]);
  }
}
export function build(S, out) {
  for (const it of S.furniture) if (it.t === 'ring') out.stand(it.x, it.z, it.h, (o) => {
    const { p, h, y } = SIZE, v = Math.floor(S.rand(id, it.x, it.z, 'kind') * 3), black = 'rack_ring_black';
    o.put([0, 0, 0], v === 1 ? [0.012, 0, 0.014] : null, () => {
      K.lathe(o, black, [[p, 0], [p, h]], { n: 8 });
      K.tube(o, black, ringLine(N), SIZE.r, { n: 6, closed: true });
      worn(o, v === 0 ? 8 : 10, v === 0 ? 11 : 13, 0.008, v === 1 ? -1 : 1);
      if (v === 2) o.quad('plastic_white', [-0.009, 0.3, p * 0.925 + 0.0015], [0.009, 0.3, p * 0.925 + 0.0015], [0.009, 0.332, p * 0.925 + 0.0015], [-0.009, 0.332, p * 0.925 + 0.0015]);
      if (S.rand(id, it.x, it.z, 'lock') < 0.125) o.put([0.06, y - SIZE.R + 0.012 + SIZE.r + 0.008, 0], [0.12, 0.2, 0], () => lostLock(o));
    });
    // the foot: a flange on four bolts, or the post simply set in the paving
    K.disc(o, 'rack_ring_dirt', p + (v === 0 ? 0.02 : 0.05), { n: 7, y: 0.003 });
    if (v === 0) return;
    K.lathe(o, black, [[0.068, 0.003], [0.064, 0.011], [p - 0.002, 0.013]], { n: 8, cap: false });
    K.around(o, 4, 0.049, () => K.lathe(o, 'galvanised', [[0.009, 0], [0.006, 0.008]], { n: 4 }), { y: 0.011, from: Math.PI / 4 });
  });
}

// The four kinds of bollard close up (src/furniture/bollards.js).
import * as K from '../kit.mjs';
import { materials, POST, GRANITE, granite, hang, bed, base } from '../../../src/furniture/bollards.js';
export const id = 'bollards', order = 60, budget = 900, replaces = ['bollard'];
export { materials };

function city(o) {
  K.lathe(o, 'black_paint', [[POST.r, 0], [POST.r, POST.h - 0.012], [POST.r - 0.012, POST.h]], { n: 10 });
  K.ring(o, 'grout', POST.r - 0.005, POST.r + 0.035, { n: 10, y: 0.005 });
}
function stone(o) {
  granite(o, 0.014, 0.07);
  granite(o, 0.014, 0, 0.07, 'bollards_granite_foot', false); // salt and splashes
  K.border(o, 'grout', GRANITE.foot * 2 - 0.01, GRANITE.foot * 2 - 0.01, 0.016, 0.004, 0);
}
/** A shaft with n flutes from y0 to y1: ridges at radius r, the flutes sunk to q. */
function fluted(o, mat, r, q, y0, y1, n) {
  const P = Array.from({ length: 2 * n }, (_, i) => { const a = ((i + 0.5) / n) * Math.PI, k = i % 2 ? r : q; return [Math.sin(a) * k, Math.cos(a) * k]; });
  P.forEach(([x, z], i) => { const [u, w] = P[(i + 1) % P.length]; o.quad(mat, [x, y0, z], [u, y0, w], [u, y1, w], [x, y1, z]); });
}
function green(o) {
  const m = 'bollards_green';
  K.lathe(o, m, [[0.128, 0], [0.118, 0.15], [0.09, 0.185]], { n: 8, cap: false });
  K.lathe(o, m, [[0.119, 0.195], [0.105, 0.24]], { n: 8, cap: false });
  fluted(o, m, 0.096, 0.077, 0.165, 0.757, 7);
  K.lathe(o, m, [[0.108, 0.755], [0.056, 0.825], [0.113, 0.885], [0.113, 0.97, 'bollards_rubbed'], [0.055, 1.045]], { n: 8 });
}
/** Links of a heavy chain, seen in turn from the front and from the edge. */
function chain(o) {
  const n = 14, m = 'bollards_chain';
  for (let i = 0; i < n; i++) {
    const a = hang(i / n), b = hang((i + 1) / n), t = Math.atan2(b[1] - a[1], b[0] - a[0]), l = Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.03;
    o.put([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0], [0, 0, t], () => {
      if (i % 2) K.tube(o, m, [[-l / 2, 0, 0], [l / 2, 0, 0]], 0.02, { n: 3, caps: '' });
      else for (const f of [-1, 1]) for (const s of [-1, 1]) K.face(o, m, [-l / 2, s * 0.012, 0], [l / 2, s * 0.012, 0], [l * 0.35, s * 0.036, 0], [-l * 0.35, s * 0.036, 0], [0, 0, f]);
    });
  }
}
function garden(o) {
  const G = 'bollards_garden', A = 'bollards_gold';
  K.box(o, G, 0.23, 0.16, 0.23, { bevel: 0 });
  // the undersides of the rings, which nobody sees, are left out
  for (const p of [[[0.092, 0.16], [0.09, 0.635]], [[0.128, 0.628, A], [0.112, 0.67, G], [0.084, 0.8]], [[0.106, 0.79, A], [0.092, 0.83, G], [0.07, 0.915, A], [0, 1]]]) K.lathe(o, G, p, { n: 8, cap: false });
}
export function build(S, out) {
  for (const it of S.furniture) if (it.t === 'bollard') out.stand(it.x, it.z, it.h, (o) => {
    if (it.v === 1) stone(o); else if (it.v === 2) green(o); else if (it.v === 3) garden(o); else if (it.v === 4) base(o, 16); else city(o);
  });
  // the chains and the bed by themselves: no post, so nothing that would stop a walker
  for (const it of S.furniture) if (it.t === 'bollard' && it.v === 3) { out.stand(it.x, it.z, it.h, chain); out.stand(it.x, it.z, it.h, bed); }
}

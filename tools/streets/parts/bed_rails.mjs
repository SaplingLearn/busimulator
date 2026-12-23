// The low black rail on the road side of the planted tree beds and round their ends: square posts with a ball
// on top, a top rail and a thin lower one. LOOK 2026-11: furniture.md section 2, row "Tree-bed rail".
import { bar, box, lathe } from '../kit.mjs';
import { treeBeds } from '../tree_beds.mjs';
import { B, H } from './granite_planters.mjs';

export const id = 'bed_rails';
export const order = 26;
export const budget = 1500;
export const materials = {};

export function claim() {}

export function build(S, out) {
  for (const t of treeBeds(S)) if (t.rail) out.stand(t.cx, t.cz, t.h, (o) => {
    const z = -t.w / 2 + B / 2, X = t.l / 2 - B / 2, back = Math.min(t.w / 2 - B / 2, z + 0.75), n = 3, tall = 0.46;
    const post = (x, z_) => {
      box(o, 'black_paint', 0.09, 0.012, 0.09, { bevel: 0, at: [x, H, z_] });
      box(o, 'black_paint', 0.04, tall, 0.04, { bevel: 0, open: '-y +y', at: [x, H, z_] });
      lathe(o, 'black_paint', [[0.018, 0], [0.032, 0.022], [0.026, 0.047], [0, 0.058]], { n: 6, at: [x, H + tall, z_] });
    };
    for (let i = 0; i <= n; i++) post(-X + (2 * X * i) / n, z);
    for (const x of [-X, X]) post(x, back);
    for (const [y, w] of [[tall - 0.05, 0.03], [0.14, 0.02]]) {
      bar(o, 'black_paint', [-X, H + y, z], [X, H + y, z], w, w, { ends: false });
      for (const x of [-X, X]) bar(o, 'black_paint', [x, H + y, z], [x, H + y, back], w, w, { ends: false });
    }
  });
}
/** Too low to climb, high enough to stop a step. */
export const solid = (S) => treeBeds(S).filter((t) => t.rail).map((t) => { const z = -t.w / 2 + B / 2; return { x: t.cx + Math.sin(t.h) * z, z: t.cz + Math.cos(t.h) * z, h: t.h, w: t.l - B, d: 0.06, top: 0.7 }; });

// A way on foot for those whom an event moves: points joined by straight lines, the corners taken in a curve of the heading.
//   const way = route([[x, z], ...])            made once, when the event is planned
//   way.long; way.at(d, out) -> out { x, z, h }  d metres along it; h: where he looks as he goes. No allocation.
import { ease } from '../poses.js';

const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
const TURN = 0.35; // m before and after a corner in which he turns

export function route(points) {
  const n = points.length - 1, sum = [0], hd = [];
  for (let i = 0; i < n; i++) { const dx = points[i + 1][0] - points[i][0], dz = points[i + 1][1] - points[i][1]; sum.push(sum[i] + Math.hypot(dx, dz)); hd.push(Math.atan2(-dx, -dz)); }
  return {
    points, long: sum[n],
    at(d, out) {
      d = Math.max(0, Math.min(sum[n], d));
      let k = 0; while (k < n - 1 && sum[k + 1] < d) k++;
      const L = sum[k + 1] - sum[k] || 1, t = (d - sum[k]) / L, a = points[k], b = points[k + 1];
      out.x = a[0] + (b[0] - a[0]) * t; out.z = a[1] + (b[1] - a[1]) * t; out.h = hd[k];
      const r = Math.min(TURN, L / 2), back = d - sum[k], on = sum[k + 1] - d;
      if (k > 0 && back < r) out.h = hd[k] - wrap(hd[k] - hd[k - 1]) * (0.5 - (0.5 * back) / r);
      else if (k < n - 1 && on < r) out.h = hd[k] + wrap(hd[k + 1] - hd[k]) * (0.5 - (0.5 * on) / r);
      return out;
    },
  };
}
/** From heading a to b, u (0..1) of the way round. */
export const turning = (a, b, u) => a + wrap(b - a) * ease(u);

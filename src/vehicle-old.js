// What makes a car of the 1940s out of the builder's narrow body (src/vehicle-bodies.js, `old: true` in its numbers): wings that stand off
// the bonnet, round lamps on them, an upright radiator, running boards, chrome bumpers. No real maker's shape.
//
//   oldParts(S, L, T, bars) -> { half, whole }   half: the right side (the builder mirrors it), whole: what stands in the middle
import { blob, box, circle, curve, flat, grid, inside } from './vehicle-kit.js';

/** A wing: a strip along [[u, y], ...] from the body (x0) outward (x1), its outer edge rolled down. */
function wing(path, x0, x1, roll, m, T, n, under) {
  const at = curve(path.map(([, y], i) => [i, y])), along = curve(path.map(([u], i) => [i, u])), N = Math.max(4, Math.round((path.length - 1) * n)), P = [], S = n > 1 ? [0, 0.35, 0.65, 0.84, 0.95, 1] : [0, 0.7, 1];
  const mid = path.reduce((a, p) => [a[0] + p[0] / path.length, a[1] + p[1] / path.length], [0, 0]);
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * (path.length - 1), e = 0.01, u = along(t), y = at(t), du = along(Math.min(path.length - 1, t + e)) - along(Math.max(0, t - e)), dy = at(Math.min(path.length - 1, t + e)) - at(Math.max(0, t - e)), L = Math.hypot(du, dy) || 1;
    let nu = -dy / L, ny = du / L; if (nu * (u - mid[0]) + ny * (y - mid[1] + 0.3) < 0) { nu = -nu; ny = -ny; }
    P.push(S.map((s) => { const down = roll * Math.min(1, Math.max(0.12, (y - 0.32) / 0.3)) * (1 - Math.sqrt(Math.max(0, 1 - s ** 4))); return [x0 + (x1 - x0) * s, y - ny * down, -(u - nu * down)]; }));
  }
  const f = grid(P, m, (a, b) => { const z = -(a[2] + b[2]) / 2, y = (a[1] + b[1]) / 2; return [((a[0] + b[0]) / 2 - x0) * 0.6, y - mid[1] + 0.3, -(z - mid[0])]; });
  return under ? [...f, ...inside(f, T.under, 0.015)] : f;
}
/** A round lamp looking ahead (or back): bowl, chrome ring, glass. */
function lamp(x, y, z, r, s, n, T, lens, bowl) {
  const f = [...blob(x, y, z + s * r * 0.75, r * 2.05, r * 2.05, r * 2.7, bowl, { p: 2.1, nu: n, nv: Math.max(4, n >> 1) })], c = (q, d) => { const p = circle(x, y, q, n).map(([a, b]) => [a, b, z - s * d]); return s > 0 ? p.reverse() : p; };
  return [...f, ...flat(c(r * 1.08, r * 0.2), T.chrome, [0, 0, -s]), ...flat(c(r * 0.92, r * 0.24), lens, [0, 0, -s])];
}
export function oldParts(S, L, T, bars) {
  const near = L === 0, far = L === 2, n = near ? 4 : far ? 1 : 2, hl = S.len / 2, hw = S.wid / 2, f = S.axF, b = S.axR, half = [], whole = [], R = S.r, k = near ? 16 : far ? 7 : 10;
  // front wings: from low before the wheel over it, and in one long sweep down to the running board; rear wings: a drop
  half.push(...wing([[f + 0.5, 0.36], [f + 0.44, 0.62], [f + 0.2, 0.83], [f - 0.12, 0.83], [f - 0.45, 0.64], [f - 0.75, 0.44], [f - 1.05, 0.345], [f - 1.2, 0.338]], 0.3, hw + 0.02, 0.17, T.paint, T, n, !far));
  half.push(...wing([[b + 0.62, 0.335], [b + 0.5, 0.52], [b + 0.24, 0.8], [b - 0.08, 0.86], [b - 0.38, 0.74], [b - 0.58, 0.53], [b - 0.68, 0.34]], 0.5, hw + 0.02, 0.17, T.paint, T, n, !far));
  { const u0 = f - 0.8, u1 = b + 0.56, x = hw * 0.72; half.push(...box((x + hw) / 2, 0.315, -(u0 + u1) / 2, hw - x + 0.02, 0.045, u0 - u1, T.rubber)); if (!far) half.push(...box(hw + 0.012, 0.32, -(u0 + u1) / 2, 0.012, 0.028, u0 - u1, T.chrome)); }
  half.push(...lamp(0.56, 0.86, -(f + 0.38), 0.105, 1, k, T, T.lampHead, T.paint)); if (!far) half.push(...lamp(0.7, 0.62, -(f + 0.47), 0.04, 1, near ? 10 : 6, T, T.ambR, T.chrome));
  half.push(...lamp(0.72, 0.66, -(b - 0.6), 0.05, -1, near ? 12 : 6, T, T.tail, T.chrome)); if (!far) half.push(...lamp(0.72, 0.535, -(b - 0.655), 0.034, -1, near ? 10 : 6, T, T.redR, T.chrome));
  // the radiator: a tall chrome frame, rounded above, upright bars in it
  const z = -hl - 0.01, ring = (w, y0, y1) => { const o = [[-w * 0.72, y0], [w * 0.72, y0], [w * 0.96, y0 + 0.2]], m = near ? 8 : 4; for (let i = 0; i <= m; i++) { const a = (i / m) * Math.PI; o.push([w * Math.cos(a), y1 - w * 0.8 + w * 0.8 * Math.sin(a)]); } o.push([-w * 0.96, y0 + 0.2]); return o; };
  const A = ring(0.29, 0.44, 1.06), B = ring(0.245, 0.485, 1.015), face = (o, zz, m) => flat(o.map(([x, y]) => [x, y, zz]).reverse(), m, [0, 0, -1]);
  whole.push(...face(A, z - 0.05, T.chrome), ...face(B, z - 0.056, bars));
  for (let i = 0; i < A.length; i++) { const p = A[i], q = A[(i + 1) % A.length], nx = (p[0] + q[0]) / 2, ny = (p[1] + q[1]) / 2 - 0.75; whole.push(...flat([[p[0], p[1], z - 0.05], [q[0], q[1], z - 0.05], [q[0], q[1], z + 0.22], [p[0], p[1], z + 0.22]], T.chrome, [nx, ny, 0])); }
  if (near) { whole.push(...blob(0, 1.085, z + 0.0, 0.05, 0.05, 0.16, T.chrome, { p: 2, nu: 8, nv: 4 })); for (let i = -3; i <= 3; i++) whole.push(...box(i * 0.062, 0.745, z - 0.06, 0.012, 0.47 - 0.02 * i * i, 0.012, T.chrome)); }
  // bumpers: a chrome blade in a bow, on two horns
  for (const [e, u, y] of [[-1, hl + 0.1, 0.43], [1, hl + 0.06, 0.45]]) {
    const m = near ? 10 : far ? 2 : 4, P = [[-0.055, 0], [-0.03, 0.022], [0.03, 0.022], [0.055, 0]].map(([dy, d]) => Array.from({ length: m + 1 }, (_, i) => { const x = (i / m) * 2 - 1; return [x * (hw - 0.03), y + dy, e * (u + d - 0.16 * x * x)]; }));
    whole.push(...grid(P, T.chrome, (a, c) => [0, ((a[1] + c[1]) / 2 - y) * 4, e])); if (!far) { whole.push(...inside(whole.slice(-(m * 3)), T.steel, 0.012)); for (const x of [-0.33, 0.33]) whole.push(...blob(x, y + 0.02, e * (u + 0.012), 0.055, 0.2, 0.07, T.chrome, { p: 2.6, nu: near ? 8 : 5, nv: near ? 5 : 3 })); }
  }
  return { half, whole };
}

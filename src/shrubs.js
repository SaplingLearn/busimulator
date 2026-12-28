// Round shrubs of the lawns and beds (src/trees-landscape.js): an uneven body and, close by, single leaves that stand
// out of it and break its outline. The pattern between them is painted by src/foliage.js. Pure (no three.js).
//
//   shrub(v, level) -> Float32Array, 7 numbers a corner: x y z, normal, tone     radius 1 on y = 0, 1 tall
//
// level 0: afar, 25 triangles; 1: body and 36 leaves, 107; 2: the same with 110 leaves, 255.
// A leaf's normal is half as long: that is how foliage.js tells it from the body.
import { hash01 } from './trees/hash.js';

export const SHRUBS = 4;  // versions
const RINGS = [[0, 0.8], [0.4, 1], [0.8, 0.74]], LEAVES = [0, 36, 110], TAU = Math.PI * 2;
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((c) => c / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function body(v, sides) {
  const at = RINGS.map(([y, r], k) => Array.from({ length: sides }, (_, i) => {
    const a = ((i + 0.35 * hash01(v, i, 90 + k)) / sides) * TAU, q = r * (0.84 + 0.28 * hash01(v, i, 80 + k)), h = y && y + 0.14 * (hash01(v, i, 85 + k) - 0.5);
    return [Math.sin(a) * q, h, Math.cos(a) * q];
  }));
  const top = [0.12 * (hash01(v, 1, 70) - 0.5), 1, 0.12 * (hash01(v, 2, 70) - 0.5)], out = [];
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    for (let k = 0; k < 2; k++) out.push([at[k][i], at[k][j], at[k + 1][j]], [at[k][i], at[k + 1][j], at[k + 1][i]]);
    out.push([at[2][i], at[2][j], top]);
  }
  return out;
}
/** Which way the round body looks at p: smooth over the edges. */
const round = (p) => unit([p[0], 1.1 * (p[1] - 0.25), p[2]]);

export function shrub(v, level) {
  const tris = body(v, level ? 7 : 5), out = [];
  const put = (p, n, tone) => out.push(...p, ...n, tone);
  for (const t of tris) for (const p of t) put(p, round(p), 0.72 + 0.3 * p[1]); // darker at the foot
  const area = tris.map(([a, b, c]) => Math.hypot(...cross(b.map((q, i) => q - a[i]), c.map((q, i) => q - a[i])))), all = area.reduce((s, a) => s + a, 0);
  for (let i = 0; i < LEAVES[level]; i++) {
    const r = (k) => hash01(v * 7.3 + 1, i, k);
    let u = ((i * 0.618034 + r(1) * 0.02) % 1) * all, t = 0; while (t < tris.length - 1 && u > area[t]) u -= area[t++];
    let a = r(2), b = r(3); if (a + b > 1) { a = 1 - a; b = 1 - b; }
    const [A, B, C] = tris[t], p = A.map((q, k) => q + (B[k] - q) * a + (C[k] - q) * b), n = round(p);
    if (p[1] < 0.08) p[1] = 0.08;
    // along the surface, upwards or to a side, the tip lifted off it
    const e = unit(cross([0, 1, 0], n)), f = cross(n, e), w = (r(4) - 0.5) * 3.4, lift = 0.45 + 0.7 * r(5), long = 0.15 + 0.08 * r(6), half = long * 0.29;
    const d = unit(f.map((q, k) => q * Math.cos(w) + e[k] * Math.sin(w) + n[k] * lift)), s = unit(cross(d, n)), g = cross(s, d), P = (x, y) => p.map((q, k) => q - n[k] * 0.03 + d[k] * long * x + s[k] * half * y);
    const k = 0.85 + 0.5 * r(7), X = [P(0, 0), P(0.42, 1), P(1, 0), P(0.42, -1)];
    for (const c of [[0, 1, 2], [0, 2, 3]]) { // its two halves, folded a little along the rib
      const N = unit(g.map((q, j) => q + n[j] + s[j] * (c[1] === 1 ? 0.5 : -0.5))).map((q) => q * 0.5);
      for (const q of c) put(X[q], N, k * (q === 0 ? 0.6 : q === 2 ? 1.1 : 1));
    }
  }
  return new Float32Array(out);
}

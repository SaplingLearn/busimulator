// What makes a car from the future, as people once drew it, out of the builder's low wedge (src/vehicle-bodies.js, `wedge: true` in its
// numbers): louvres over the rear glass, a black line round the body, light along the sills and the nose, two jets at the back.
// No real maker's shape. Its doors open upward: `gull` of its cab, turned in src/vehicle-paint.js.
//
//   wedgeParts(S, L, T, at) -> { half, whole }   half: the right side (the builder mirrors it), whole: what stands in the middle
//   at: { roof(u), belt(u), glass, side(u, y), w(v), rear(x, y), front(x, y) }: where the body's surfaces are
import { box, circle, flat, lerp, tube } from './vehicle-kit.js';

export function wedgeParts(S, L, T, at) {
  const near = L === 0, far = L === 2, hl = S.len / 2, hw = S.wid / 2, half = [], whole = [], n = near ? 7 : 4;
  // louvres: black blades, each level, one over the other up the rear glass, on two rails
  const rg = S.gh.rg, y0 = at.belt(rg[0]), y1 = at.roof(rg[1]), on = (v) => [lerp(rg[0], rg[1], v), lerp(y0, y1, v) + 0.045];
  if (!far) {
    for (let k = 0; k < n; k++) { const v = lerp(0.12, 0.94, k / (n - 1)), [u, y] = on(v), w = at.w(v) - 0.07, d = near ? 0.13 : 0.19; whole.push(...flat([[-w, y, -u - d * 0.5], [-w, y - 0.012, -u + d * 0.5], [w, y - 0.012, -u + d * 0.5], [w, y, -u - d * 0.5]], T.trim, [0, 1, 0]), ...flat([[-w, y - 0.012, -u + d * 0.5], [-w, y - 0.034, -u + d * 0.5], [w, y - 0.034, -u + d * 0.5], [w, y - 0.012, -u + d * 0.5]], T.trim, [0, 0, 1])); if (near) whole.push(...flat([[-w, y - 0.016, -u - d * 0.5], [w, y - 0.016, -u - d * 0.5], [w, y - 0.034, -u + d * 0.5], [-w, y - 0.034, -u + d * 0.5]], T.under, [0, -1, 0])); }
    for (const x of near ? [0.06, 0.5] : [0.5]) { const [a, b] = [on(0.06), on(0.97)]; half.push(...tube([[x, a[1] - 0.02, -a[0]], [x * 0.92, b[1] - 0.02, -b[0]]], 0.014, T.trim, near ? 5 : 3)); }
  } else { const [a, b] = [on(0.05), on(0.96)], w0 = at.w(0.05) - 0.06, w1 = at.w(0.96) - 0.06; whole.push(...flat([[-w0, a[1], -a[0]], [w0, a[1], -a[0]], [w1, b[1], -b[0]], [-w1, b[1], -b[0]]], T.trim, [0, 0.7, 0.7])); }
  // along the flank: a thin black line in the crease, light under the sill
  const strip = (u0, u1, y, h, out, m) => { const N = near ? 6 : 2, P = []; for (let k = 0; k <= N; k++) { const u = lerp(u0, u1, k / N), p = at.side(u, y); P.push([p[0] + out, u]); } for (let k = 0; k < N; k++) { const [a, b] = [P[k], P[k + 1]]; half.push(...flat([[b[0], y - h, -b[1]], [a[0], y - h, -a[1]], [a[0], y + h, -a[1]], [b[0], y + h, -b[1]]], m, [1, 0, 0])); } };
  if (!far) { const r = S.r + 0.09; strip(S.axF - r - 0.02, S.doors[0] + 0.015, 0.5, 0.013, 0.004, T.trim); strip(S.doors[1] - 0.02, S.axR + r + 0.02, 0.5, 0.013, 0.004, T.trim); strip(S.axF - r - 0.03, S.axR + r + 0.03, S.gc + 0.115, 0.012, 0.012, T.glow); }
  // the nose: one line of light from lamp to lamp
  if (!far) { const p = [0, 0.2, 0.4].map((x) => at.front(x, 0.552)).filter(Boolean); for (let k = 0; k + 1 < p.length; k++) { const [a, b] = [p[k], p[k + 1]]; half.push(...flat([[a[0], a[1] - 0.008, a[2] - 0.006], [a[0], a[1] + 0.008, a[2] - 0.004], [b[0], b[1] + 0.008, b[2] - 0.004], [b[0], b[1] - 0.008, b[2] - 0.006]], T.glow, [0, 0, -1])); } }
  // two jets at the back: a square box on the deck each, a ring in its mouth, light inside
  { const x = 0.52, y = at.belt(-hl + 0.3) + 0.085, z = hl - 0.24, r = 0.075, m = near ? 14 : far ? 5 : 8;
    half.push(...box(x, y, z, 0.26, 0.2, 0.42, T.trim, far ? '-y' : ''));
    const ring = (q, d) => circle(x, y, q, m).map(([a, b]) => [a, b, z + 0.21 + d]); half.push(...flat(ring(r * 1.2, 0.004), T.satin, [0, 0, 1]), ...flat(ring(r, 0.007), T.glow, [0, 0, 1])); if (!far) half.push(...flat(ring(r * 0.55, 0.01), T.trim, [0, 0, 1])); 
    if (near) { for (const k of [-1, 0, 1]) half.push(...box(x, y + 0.106, z - 0.02 + k * 0.1, 0.2, 0.012, 0.03, T.satin)); half.push(...tube([[x - 0.13, y - 0.02, z - 0.1], [x - 0.24, y - 0.01, z - 0.16], [x - 0.3, y - 0.05, z - 0.26]], 0.017, T.steel, 6)); }
  }
  return { half, whole };
}

// Clipped hedges of the front gardens, yew and box, 0.7 to 1.1 m high, behind the edge stone
// (docs/streets/planting.md 1.5, baystate.md sections 6 to 8). Which bed has one is front_gardens' plan. The clipped
// body is a far shape and stops the player; the close tier covers it with sprigs, thin at the foot where the twigs show.
import { leaf } from '../plants.mjs';
import { gardens } from './front_gardens.mjs';
import { rand } from '../site.mjs';

export const id = 'hedges';
export const order = 25;
export const budget = 4400;
export const materials = {
  hedges_yew: { color: 0x2f4530, kind: 'leaf', vary: 0.1 },
  hedges_yew2: { color: 0x48633f, kind: 'leaf', vary: 0.12 },
  hedges_yewbody: { color: 0x263a27, kind: 'leaf', vary: 0.1 },
  hedges_box: { color: 0x48683a, kind: 'leaf', vary: 0.1 },
  hedges_box2: { color: 0x64884a, kind: 'leaf', vary: 0.12 },
  hedges_boxbody: { color: 0x3a562f, kind: 'leaf', vary: 0.1 },
};
const WIDE = 0.62, FOOT = 0.05;

/** The hedges as straight pieces: { x, z (middle), h, L, top, kind, seed }. Pieces of one hedge touch. */
const lists = new WeakMap();
export function hedges(S) {
  let out = lists.get(S); if (out) return out; out = [];
  for (const b of gardens(S)) if (b.hedge) {
    const d = b.d0 + 0.17 + 0.1 + WIDE / 2, c = b.cols, kind = b.seed * 7 % 1 < (b.row ? 0.6 : 0.35) ? 'yew' : 'box', top = 0.7 + 0.4 * S.rand('hedge', b.x, b.z);
    let i = 0; while (i < c.length - 1) {
      let j = i + 1; while (j < c.length - 1 && c[j + 1].nx * c[i].nx + c[j + 1].nz * c[i].nz > 0.9995) j++;
      const at = (k, e) => [c[k].x + c[k].nx * d + c[k].nz * e, c[k].z + c[k].nz * d - c[k].nx * e], A = at(i, i ? 0 : -0.12), B = at(j, j < c.length - 1 ? 0 : 0.12), L = Math.hypot(B[0] - A[0], B[1] - A[1]);
      // Never where a wall or bay comes that far forward, nor over a trunk
      if (L > 0.8 && !c.slice(i, j + 1).some((q) => q.d1 < d + WIDE / 2)) out.push({ x: (A[0] + B[0]) / 2, z: (A[1] + B[1]) / 2, h: S.facing(c[i].nx, c[i].nz), L, top, kind, plain: b.kind === 'plain', seed: S.rand('hedge', A[0], A[1]) });
      i = j;
    }
  }
  lists.set(S, out);
  return out;
}
const cut = (p) => { const n = Math.max(1, Math.round(p.L)); return { n, w: p.L / n }; };
const wob = (p, k, w) => (rand('hedgecut', Math.floor(p.seed * 5), k, w) - 0.5);
/** The clipped outline at cut k, front foot over the top to the back foot: [z, y]. */
const outline = (p, k) => { const e = 0.05 * wob(p, k, 'z'), t = p.top + 0.05 * wob(p, k, 'y'), a = WIDE / 2; return [[-a * 0.84 + e, 0], [-a + e, t * 0.35], [-a * 0.95 + e, t - 0.09], [-a * 0.72 + e, t], [a * 0.72 + e, t], [a * 0.95 + e, t - 0.09], [a * 0.9 + e, 0]].map((q) => q.map((v) => Math.round(v * 500) / 500)); };

export function far(S, out) {
  for (const p of hedges(S)) out.stand(p.x, p.z, p.h, (o) => {
    const { n, w } = cut(p), m = `hedges_${p.kind}body`;
    for (let k = 0; k < n; k++) { const a = outline(p, k), b = outline(p, k + 1), x0 = -p.L / 2 + k * w, x1 = x0 + w; for (let i = 0; i < 6; i++) o.quad(m, [x0, a[i][1], a[i][0]], [x0, a[i + 1][1], a[i + 1][0]], [x1, b[i + 1][1], b[i + 1][0]], [x1, b[i][1], b[i][0]]); }
    for (const [k, x, s] of [[0, -p.L / 2, 1], [n, p.L / 2, -1]]) { const c = outline(p, k).map(([z, y]) => [x, y, z]); o.poly(m, s > 0 ? c.reverse() : c); }
  }, { y: FOOT });
}

export function build(S, out) {
  for (const p of hedges(S)) if (!p.plain) { // (before a background house: the clipped body alone)
    const { n, w } = cut(p), mats = [`hedges_${p.kind}`, `hedges_${p.kind}2`], C = Math.cos(p.h), N = Math.sin(p.h);
    for (let k = 0; k < n; k++) {
      const u = -p.L / 2 + (k + 0.5) * w, v = Math.floor(S.rand(id, p.x + k, p.z) * 4), top = p.top;
      out.stand(p.x + u * C, p.z - u * N, p.h, (o) => {
        const r = (i, q) => rand(id, v, i, q), W = w * 0.5, a = outline(p, k), b = outline(p, k + 1);
        // where the clipped body is, f of the way from cut to cut: its corners, and its side at a height. A leaf's foot is in it, its tip stands off
        const at = (c, f) => [a[c][0] + (b[c][0] - a[c][0]) * f, a[c][1] + (b[c][1] - a[c][1]) * f];
        const side = (f, y, back) => { let P = at(back ? 6 : 0, f); for (const c of back ? [5, 4] : [1, 2, 3]) { const Q = at(c, f); if (y <= Q[1]) return P[0] + (Q[0] - P[0]) * (y - P[1]) / (Q[1] - P[1]); P = Q; } return P[0]; };
        for (let i = 0; i < 58; i++) {
          const x = (((i * 0.618) % 1) * 2 - 1) * W, f = x / w + 0.5, m = mats[r(i, 'm') > 0.68 ? 1 : 0], spin = Math.PI / 2 + (r(i, 's') - 0.5) * 2.4, size = 0.07 + 0.045 * r(i, 'l'), tx = 0.9 * (r(i, 'x') - 0.5), lift = -0.2 - 0.55 * r(i, 'y');
          if (i < 34) { const y = 0.1 + (top - 0.16) * Math.pow(r(i, 'h'), 0.75); leaf(o, m, [x, y, side(f, y, 0) - size * 0.14], [tx, lift, -1], size, spin); } // the face to the walk
          else if (i < 52) { const e = r(i, 'x') * 6.28, z = r(i, 'z'), P = at(3, f), Q = at(4, f); leaf(o, m, [x, P[1] + (Q[1] - P[1]) * z + size * 0.22, P[0] + (Q[0] - P[0]) * z], [Math.cos(e), 0.6 + 0.6 * r(i, 'y'), Math.sin(e)], size, spin); }
          else { const y = 0.25 + (top - 0.35) * r(i, 'h'); leaf(o, m, [x, y, side(f, y, 1) + size * 0.14], [tx, lift, 1], size, spin); }
        }
        for (let i = 0; i < 3; i++) { const x = (i - 1) * W * 0.6 + 0.1 * r(i, 't'); o.quad('timber_dark', [x, 0, -WIDE / 2 * 0.9], [x + 0.05 * (r(i, 'a') - 0.5), 0.2, -WIDE / 2 - 0.004], [x + 0.012 + 0.05 * (r(i, 'a') - 0.5), 0.2, -WIDE / 2 - 0.004], [x + 0.012, 0, -WIDE / 2 * 0.9]); }
      }, { y: FOOT });
    }
    for (const s of [-1, 1]) out.stand(p.x + s * p.L / 2 * C, p.z - s * p.L / 2 * N, p.h, (o) => { for (let i = 0; i < 24; i++) leaf(o, mats[i % 3 ? 0 : 1], [s * 0.012, 0.12 + (p.top - 0.2) * rand(id, i, 'e'), (rand(id, i, 'f') - 0.5) * WIDE * 0.8], [s, -0.2 - 0.55 * rand(id, i, 'g'), 0.8 * (rand(id, i, 'k') - 0.5)], 0.075 + 0.04 * rand(id, i, 'l'), Math.PI / 2 + (rand(id, i, 's') - 0.5) * 2.4); }, { y: FOOT });
  }
}
export const solid = (S) => hedges(S).map((p) => ({ x: p.x, z: p.z, h: p.h, w: p.L, d: WIDE, top: p.top + FOOT }));

// Tree pits: 1.22 x 1.83 m at the kerb, flush, dark mulch a little domed round the trunk, bark pieces, a few
// weeds and stones; the empty ones bare soil. Sizes READ (City of Boston detail S.5), scatter ESTIMATE.
import { LAY } from '../kit.mjs';
import { treeBeds } from '../tree_beds.mjs';

export const id = 'tree_pits';
export const order = 12; // before every cover: a pit is where the tree is
export const budget = 2600;
export const materials = {
  tree_pits_edge: { color: 0x4d4943, kind: 'dark', vary: 0.05 },
  tree_pits_chip: { color: 0x6e5038, kind: 'soil', vary: 0.3 },
  tree_pits_weed: { color: 0x6f8f48, kind: 'leaf', vary: 0.25 },
};

export function claim(S) {
  for (const t of treeBeds(S)) if (!t.bed) {
    const r = t.w / 2 + 0.03, reach = Math.max(0, t.l / 2 + 0.12 - r), n = reach > 0.05 ? 2 : 0, c = Math.cos(t.h), s = Math.sin(t.h);
    for (let k = 0; k <= n; k++) { const u = n ? (k / n * 2 - 1) * reach : 0; S.claim(id, t.cx + c * u, t.cz - s * u, r, {}, { over: true, ground: true }); }
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const u = a * (t.l / 2 - 0.05), v = b * (t.w / 2 - 0.16); S.claim(id, t.cx + c * u + s * v, t.cz - s * u + c * v, 0.26, {}, { over: true, ground: true }); } // the corners
  }
}

export function build(S, out) {
  for (const t of treeBeds(S)) if (!t.bed) {
    out.at(t.cx, t.cz, t.h, (o) => pit(S, o, t));
    const n = weeds(S, t); if (n) out.stand(t.cx, t.cz, t.h, (o) => { for (let k = 0; k < n; k++) grow(S, o, t, k); });
  }
}

export function pit(S, o, t, { edge = true, bits = 14 } = {}) {
  const r = (k) => S.rand(id, t.x, t.z, k), W = t.w / 2, L = t.l / 2, trunk = -t.mid, soil = t.empty ? 'soil' : 'mulch', e = 0.018;
  if (edge) for (const [x0, z0, x1, z1] of [[-L, -W, L, -W + e], [-L, W - e, L, W], [-L, -W + e, -L + e, W - e], [L - e, -W + e, L, W - e]]) o.quad('tree_pits_edge', [x0, LAY.sheet, z1], [x1, LAY.sheet, z1], [x1, LAY.sheet, z0], [x0, LAY.sheet, z0]);
  // the mulch, highest near the trunk
  const nx = 4, nz = 3, X = (i) => (-L + e) + ((2 * (L - e)) * i) / nx, Z = (j) => (-W + e) + ((2 * (W - e)) * j) / nz;
  const y = (i, j) => (i % nx === 0 || j % nz === 0 ? LAY.sheet : LAY.sheet + (t.empty ? 0.002 : 0.0085) * Math.exp(-(X(i) ** 2 + (Z(j) - trunk) ** 2) / 0.35) + 0.0025 * r(`y${i}${j}`));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) o.quad(soil, [X(i), y(i, j + 1), Z(j + 1)], [X(i + 1), y(i + 1, j + 1), Z(j + 1)], [X(i + 1), y(i + 1, j), Z(j)], [X(i), y(i, j), Z(j)]);
  // shreds of bark, stones, last year's leaves, one to a square so that none overlap; some lie beside the pit
  const cols = 6, rows = 4;
  for (let k = 0; k < cols * rows; k++) {
    if (r(`k${k}`) > bits / (cols * rows)) continue;
    const l = 0.02 + 0.03 * r(`l${k}`), w = l * (0.25 + 0.3 * r(`w${k}`)), cw = (2 * L + 0.3) / cols, cd = (2 * W) / rows, a = r(`a${k}`) * 3.14, h = 0.0185;
    const u = -L - 0.15 + cw * ((k % cols) + 0.5) + (r(`u${k}`) - 0.5) * (cw - 0.12), v = -W + cd * (Math.floor(k / cols) + 0.5) + (r(`v${k}`) - 0.5) * (cd - 0.12);
    const m = k % 7 === 0 ? 'concrete' : k % 5 === 0 ? 'leaf_brown' : 'tree_pits_chip', c = Math.cos(a), s = Math.sin(a);
    if (Math.hypot(u, v - trunk) < 0.12) continue;
    const P = (p, q) => [u + p * c + q * s, h, v - p * s + q * c];
    o.quad(m, P(-l, w), P(l, w * 0.6), P(l * 0.9, -w), P(-l * 0.8, -w * 0.7));
  }
}
/** Weeds along the edge: how many, and one of them. */
const weeds = (S, t) => Math.floor(S.rand(id, t.x, t.z, 'weeds') * (t.empty ? 6 : 3.4));
function grow(S, o, t, k) {
  const r = (n) => S.rand(id, t.x, t.z, n + k);
  weed(o, (r('wx') - 0.5) * 0.9 * t.l, (r('wz') > 0.5 ? 1 : -1) * (t.w / 2 - 0.1), 0.05 + 0.09 * r('wh'), r('wa') * 6, 'tree_pits_weed');
}

/** A tuft: blades leaning out from one point, seen from both sides. */
export function weed(o, x, z, h, turn, mat, blades = 4) {
  for (let i = 0; i < blades; i++) {
    const a = turn + (i / blades) * 6.283, c = Math.cos(a), s = Math.sin(a), w = Math.min(0.03, h * 0.11), lean = h * (0.35 + 0.45 * ((i * 0.618) % 1));
    const A = [x - s * w, 0.005, z + c * w], B = [x + s * w, 0.005, z - c * w], T = [x + c * lean, h * (0.75 + 0.25 * ((i * 0.37) % 1)), z + s * lean];
    o.tri(mat, A, B, T); o.tri(mat, B, A, T);
  }
}

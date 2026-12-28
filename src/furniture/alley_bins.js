// What stands behind the houses: skips, wheeled carts, tied bags, flattened cardboard. v: 0 a blue two-yard skip, 1 a green one,
// 2 cart dark grey, 3 cart green, 4 cart blue (recycling), 5 a heap of tied bags, 6 cardboard tied in a bundle.
// Sizes: docs/streets/furniture.md 1.5: skip 1.60 x 0.91 x 1.27 m READ, cart of 0.24 m3 0.60 x 0.75 x 1.10 m. One skip to three to
// five buildings, two or three carts to a rear door: ESTIMATE. +z: away from the wall. All blank.
import * as K from '../../tools/streets/kit.mjs';
import { rand } from './shared.js';
export const id = 'alley_bins';
const paint = (color) => ({ color, kind: 'paint', vary: 0.09 }), plastic = (color) => ({ color, kind: 'plastic', vary: 0.09 });
export const materials = {
  alley_bins_blue: paint(0x1b456f), alley_bins_blue_worn: paint(0x3b5f80), alley_bins_green: paint(0x35543f), alley_bins_green_worn: paint(0x567060),
  alley_bins_rust: { color: 0x74503c, kind: 'iron', vary: 0.12 }, alley_bins_lid: plastic(0x24262a), alley_bins_lid_dusty: plastic(0x3b3e42),
  alley_bins_cart_grey: plastic(0x3f4246), alley_bins_cart_green: plastic(0x34503f), alley_bins_cart_blue: plastic(0x2f5f9e),
  alley_bins_bag: plastic(0x1e2023), alley_bins_bag_white: plastic(0xc9cac6), alley_bins_shine: plastic(0x43474c),
  alley_bins_card: { color: 0xa9875f, kind: 'plain', vary: 0.09 }, alley_bins_card_in: { color: 0x8a6c49, kind: 'plain', vary: 0.09 },
  alley_bins_wet: { color: 0x5a5751, kind: 'concrete', vary: 0.1 },
};
export const SKIP = { w: 1.6, d: 0.91, h: 1.27, low: 0.98, y0: 0.11 }, CART = { w: 0.58, d: 0.72, h: 1.08, r: 0.1 }, HEAP = { w: 1.1, d: 0.65, h: 0.55 }, CARD = { w: 0.9, d: 0.26, h: 0.7 };
export const COLOR = ['alley_bins_blue', 'alley_bins_green', 'alley_bins_cart_grey', 'alley_bins_cart_green', 'alley_bins_cart_blue'];
export const boxOf = (v) => (v < 2 ? SKIP : v < 5 ? CART : v === 5 ? HEAP : CARD);
/** A body with sloping sides: corners [half width, z back, z front] at height y, from below up [8 a step, 2 the top]. */
export function hull(o, mat, rings, top = true, open = '') {
  const C = rings.map(([a, b, f, y]) => [[-a, y, f], [a, y, f], [a, y, b], [-a, y, b]]);
  for (let i = 0; i + 1 < C.length; i++) for (let k = 0; k < 4; k++) if (!open.includes('frbl'[k])) { const j = (k + 1) % 4; o.quad(mat, C[i][k], C[i][j], C[i + 1][j], C[i + 1][k]); }
  if (top) o.quad(mat, ...C.at(-1));
}
/** The skip's side, seen along x: [z, y]; its front is lower, so that one can throw in. */
export const SIDE = [[-0.43, SKIP.y0 + 0.02], [0.3, SKIP.y0 + 0.02], [0.44, 0.45], [0.44, SKIP.low], [-0.43, SKIP.h - 0.06]];
function skipMid(o, v) {
  const m = COLOR[v], a = SKIP.w / 2 - 0.05, n = SIDE.length;
  for (const s of [-1, 1]) { const P = SIDE.map(([z, y]) => [s * a, y, z]); o.poly(m, s > 0 ? P.reverse() : P); o.put([s * (a + 0.03), 0, 0], null, () => K.box(o, m, 0.06, 0.14, 0.72, { bevel: 0, open: '', at: [0, 0.6, 0] })); }
  for (let i = 1; i < n; i++) { if (i === 3) continue; const [z0, y0] = SIDE[i], [z1, y1] = SIDE[(i + 1) % n]; o.quad(i === n - 1 ? m : m, [-a, y0, z0], [a, y0, z0], [a, y1, z1], [-a, y1, z1]); }
  const e = 0.02; o.quad('alley_bins_lid', [-a - e, SKIP.low + 0.03, 0.46], [a + e, SKIP.low + 0.03, 0.46], [a + e, SKIP.h, -0.44], [-a - e, SKIP.h, -0.44]);
  o.quad('alley_bins_lid', [-a - e, SKIP.low - 0.02, 0.462], [a + e, SKIP.low - 0.02, 0.462], [a + e, SKIP.low + 0.03, 0.46], [-a - e, SKIP.low + 0.03, 0.46]);
  for (const x of [-1, 1]) for (const z of [-1, 1]) K.box(o, 'rubber', 0.05, 0.13, 0.13, { bevel: 0, at: [x * 0.62, 0, z * 0.28] });
}
function cartMid(o, v) {
  const m = COLOR[v], { w, d, h, r } = CART, a = w / 2;
  hull(o, m, [[a - 0.08, -0.2, 0.2, 0.05], [a - 0.02, -0.27, 0.32, h - 0.14]], false);
  hull(o, m, [[a, -0.36, d / 2, h - 0.12], [a - 0.02, -0.34, d / 2 - 0.03, h - 0.02]], true);
  for (const s of [-1, 1]) o.put([s * (a - 0.05), r, -0.26], [0, 0, -Math.PI / 2], () => K.lathe(o, 'rubber', [[r, -0.025], [r, 0.025]], { n: 8 }));
}
export const types = { alleybin: { size: 0.45, solid: (it) => { const b = boxOf(it.v); return [b.w / 2, b.d / 2, b.h]; },
  mid(o, v) {
    if (v < 2) skipMid(o, v); else if (v < 5) cartMid(o, v);
    else if (v === 5) for (const [x, z, r, h] of [[-0.3, 0, 0.25, 0.5], [0.22, 0.04, 0.27, 0.46], [0.0, -0.1, 0.22, 0.66]]) K.lathe(o, 'alley_bins_bag', [[r * 0.8, 0], [r, h * 0.35], [r * 0.6, h * 0.75], [0.03, h * 0.9]], { n: 6, at: [x, 0, z] });
    else K.box(o, 'alley_bins_card', CARD.w, CARD.h, 0.14, { bevel: 0 });
  },
  far(o, v) { const b = boxOf(v); K.box(o, v < 5 ? COLOR[v] : v === 5 ? 'alley_bins_bag' : 'alley_bins_card', b.w * 0.92, b.h * 0.94, b.d * 0.9, { bevel: 0 }); },
} };

// two rear doors that only the close models draw (the collision world, which this goes by, has no leaves): kept free
const DOORS = [[48.9, 361.9], [66.9, 355.1],
  [144.2, 79.7], [146.3, 80.1], [149.9, 80.6], [152.1, 81.0], [156.0, 81.6], // (the Photonics Center's two docks, its service door ...
  ...Array.from({ length: 9 }, (_, i) => [110.9 + 2.22 * i, 74.9 + 0.35 * i])]; // ... and the open way in from Babbitt St)

export function place(P) {
  const skips = [], groups = [];
  const near = (list, p, r) => list.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < r);
  for (const p of P.fronts(5, 0.6, true, 5)) {
    // behind the plain background houses (tools/closeup/backdrop.py) only a third as many
    if (p.key % 0.1 > 0.03 && P.collision.solidAt(p.x + p.nx * (p.deep + 0.4), p.z + p.nz * (p.deep + 0.4))?.plain) continue;
    const h = P.headingOf(-p.nx, -p.nz), R = (w) => rand(id, p.x, p.z, w), ux = p.nz, uz = -p.nx;
    /** against the wall at `a` m along it: does it fit? */
    const put = (v, a, turn = 0) => {
      const b = boxOf(v), back = p.deep - b.d / 2 - (v < 2 ? 0.17 : 0.1); if (back - b.d / 2 < 0.1) return false;
      const x = p.x + p.nx * back + ux * a, z = p.z + p.nz * back + uz * a;
      if (!P.room(x, z, h + turn, b.w + 0.02, b.d, { apart: 0.04 }) || P.opening(x + p.nx * (p.deep - back), z + p.nz * (p.deep - back), b.w / 2) || DOORS.some(([a, c]) => Math.hypot(x - a, z - c) < b.w / 2 + 1.1)) return false;
      P.addBox('alleybin', x, z, h + turn, v, b.w, b.d); return true;
    };
    if (p.key < 0.35 && !near(skips, p, 38)) { // where the wall has neither door nor window
      const at = (a, d) => P.collision.isFree(p.x + p.nx * d + ux * a, p.z + p.nz * d + uz * a, 0.04), straight = (s) => [s - 1, s + 1].every((a) => at(a, p.deep - 0.15) && !at(a, p.deep + 0.15)); // no corner of the house there
      const a = [0, 1.6, -1.6].find((s) => (!s || straight(s)) && put(R('green') < 0.4 ? 1 : 0, s));
      if (a !== undefined) { skips.push(p); if (R('bags') < 0.4) put(5, a + 1.5); if (R('card') < 0.5) put(6, a - 1.35, 0.04); continue; }
    }
    if (near(groups, p, 17) || near(skips, p, 5)) continue;
    const n = 2 + Math.floor(R('n') * 2.2); let a = 0, got = 0;
    for (let k = 0; k < n; k++) { const v = [2, 4, 3, 2, 4][Math.floor(R(`c${k}`) * 5)]; if (put(v, a, 0.24 * (R(`t${k}`) - 0.5))) got++; a += CART.w + 0.1 + 0.12 * R(`g${k}`); }
    if (got && R('heap') < 0.3) put(R('what') < 0.6 ? 5 : 6, a + 0.3);
    if (got) groups.push(p);
  }
}

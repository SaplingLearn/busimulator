// Flowers: annuals in rows in some of the mulched front beds, and pots beside doors at street level
// (docs/streets/planting.md 1.5: annuals, grasses). Which beds and doors is an ESTIMATE; the pots stand against the
// wall, never in front of a door or on a line people walk, and stop the player.
import { lathe, box } from '../kit.mjs';
import { leaf, shrubBody, shrubLeaves, tuft } from '../plants.mjs';
import { frontage } from '../frontage.mjs';
import { gardens } from './front_gardens.mjs';
import { rand } from '../site.mjs';

export const id = 'beds';
export const order = 60;
export const budget = 1800;
export const materials = {
  beds_leaf: { color: 0x5b7f43, kind: 'leaf', vary: 0.15 }, beds_leaf2: { color: 0x7c9c58, kind: 'leaf', vary: 0.15 }, beds_body: { color: 0x3f5a31, kind: 'leaf', vary: 0.1 },
  beds_red: { color: 0xb8323a, kind: 'leaf', vary: 0.1 }, beds_white: { color: 0xeceadf, kind: 'leaf', vary: 0.04 }, beds_violet: { color: 0x7a5a9c, kind: 'leaf', vary: 0.1 }, beds_gold: { color: 0xdfae35, kind: 'leaf', vary: 0.1 },
  beds_clay: { color: 0xa8623f, kind: 'concrete', vary: 0.1 }, beds_pot: { color: 0x3c3f41, kind: 'metal', vary: 0.08 },
};
const FLOWERS = ['beds_red', 'beds_white', 'beds_violet', 'beds_gold'];
/** One clump of annuals, 0.3 m across [26]. */
function clump(o, colour, v) {
  for (let i = 0; i < 7; i++) { const a = i * 2.4 + v, r = 0.05 + 0.1 * Math.sqrt(i / 7), t = 0.5; leaf(o, i & 1 ? 'beds_leaf' : 'beds_leaf2', [Math.cos(a) * r, 0.06 + 0.05 * rand('clump', v, i), Math.sin(a) * r], [Math.cos(a) * t, 1, Math.sin(a) * t], 0.11, a, 0.7); }
  for (let i = 0; i < 6; i++) { const a = i * 2.4 + v + 1, r = 0.12 * Math.sqrt((i + 0.4) / 6), t = 0.45; leaf(o, colour, [Math.cos(a) * r, 0.16 + 0.05 * rand('clump', v, i, 'f'), Math.sin(a) * r], [Math.cos(a) * t, 1, Math.sin(a) * t], 0.055, a, 1); }
}
const lists = new WeakMap();
function pots(S) {
  let P = lists.get(S); if (P) return P; P = []; const F = frontage(S);
  for (const D of F.doors) {
    if (D.plain || D.sill > 0.25 || D.w < 0.9 || S.zone(D.x, D.z) === 'far' || S.rand(id, D.x, D.z) > 0.5) continue;
    for (const s of [-1, 1]) {
      const e = D.w / 2 + 0.62; let out = 0.3; // off the wall beside the door, however far that stands out
      for (; out < 0.9; out += 0.1) { const x = D.x - D.nz * s * e + D.nx * out, z = D.z + D.nx * s * e + D.nz * out; if (!F.blocked(x, z, 0.27) && !S.buildingAt(x, z) && !S.buildingAt(x - D.nx * 0.1, z - D.nz * 0.1)) break; }
      if (out >= 0.9) continue;
      const x = D.x - D.nz * s * e + D.nx * out, z = D.z + D.nx * s * e + D.nz * out;
      if (S.y(x, z) !== 0 || F.onWalkLine(x, z, 0.75) || F.doors.some((q) => q !== D && Math.hypot(q.x + q.nx * 0.6 - x, q.z + q.nz * 0.6 - z) < q.w / 2 + 0.7)) continue;
      if (S.free(x, z, 0.28, { on: ['sidewalk', 'path', 'plaza', 'base'] })) P.push({ x, z, h: S.facing(D.nx, D.nz), v: Math.floor(S.rand(id, D.x, D.z, 'v') * 8) });
    }
  }
  lists.set(S, P);
  return P;
}
export function claim(S) { for (const p of pots(S)) S.claim(id, p.x, p.z, 0.26, p); }
export function build(S, out) {
  for (const b of gardens(S)) if (b.kind === 'mulch' && !b.hedge && b.seed * 13 % 1 < 0.6) { // one colour to a bed, two at most
    const f = FLOWERS[Math.floor(b.seed * 101) % 4];
    for (let i = 0; i < b.cols.length; i++) for (let k = 0; k < (b.row ? 2 : 1); k++) {
      const c = b.cols[i], d = b.d0 + 0.36 + k * 0.33, q = S.rand(id, c.x, c.z, k); if (q < 0.15 || d > c.d1 - 0.5) continue;
      const x = c.x + c.nx * d + c.nz * (k ? 0.2 : 0), z = c.z + c.nz * d - c.nx * (k ? 0.2 : 0); if (b.shrubs.some((s) => Math.hypot(s.x - x, s.z - z) < s.r)) continue;
      out.stand(x, z, Math.floor(q * 11), (o) => clump(o, f, Math.floor(q * 31) % 4), { y: 0.055 });
    }
  }
  for (const p of S.claimed(id)) out.stand(p.x, p.z, p.h, (o) => {
    if (p.v & 1) { lathe(o, 'beds_clay', [[0.15, 0], [0.205, 0.36], [0.225, 0.36], [0.225, 0.42], [0.195, 0.42], [0.19, 0.38, 'mulch']], { n: 10 }); } else { box(o, 'beds_pot', 0.42, 0.45, 0.42, { bevel: 0.012 }); o.quad('mulch', [-0.18, 0.452, 0.18], [0.18, 0.452, 0.18], [0.18, 0.452, -0.18], [-0.18, 0.452, -0.18]); }
    const y = p.v & 1 ? 0.37 : 0.44;
    o.put([0, y, 0], null, () => {
      if (p.v < 3) { shrubBody(o, 'beds_body', 0.21, 0.42, p.v); shrubLeaves(o, ['beds_leaf', 'beds_leaf2'], 0.21, 0.42, p.v, 34, 0.09); } else if (p.v < 6) { for (const [x, z] of [[-0.07, -0.06], [0.08, -0.03], [0, 0.08]]) o.put([x, 0, z], [0, x * 20, 0], () => clump(o, FLOWERS[p.v % 4], p.v % 4)); } else { for (let i = 0; i < 4; i++) tuft(o, ['beds_leaf', 'beds_leaf2'], i, 0.55, 0.12, 7); }
    });
  });
}
export const solid = (S) => S.claimed(id).map((p) => (p.v & 1 ? { x: p.x, z: p.z, r: 0.22, top: 0.8 } : { x: p.x, z: p.z, h: p.h, w: 0.42, d: 0.42, top: 0.85 }));

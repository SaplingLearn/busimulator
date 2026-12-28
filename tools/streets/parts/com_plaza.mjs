// What grows before the College of Communication beside its trees: the clipped hedges on both sides of the way to the door, the
// tall shrubs above the eastern bank, four bushes behind the fountain, low plants in the mulch. Places and heights from the
// lidar (src/com-plaza.js); the kinds are NOT RESOLVED (refs/survey/com-plaza.md).
import { leaf, shrubBody, shrubLeaves, tuft } from '../plants.mjs';
import { rand } from '../site.mjs';
import { COM_BEDS, COM_HEDGES, COM_TREES, FOUNTAIN_BUSHES, SPHERE_BED, fountainAt } from '../../../src/com-plaza.js';

export const id = 'com_plaza';
export const order = 26;
export const budget = 6500;
export const materials = {
  com_plaza_body: { color: 0x3a5530, kind: 'leaf', vary: 0.14 }, com_plaza_body2: { color: 0x587640, kind: 'leaf', vary: 0.16 },
  com_plaza_leaf: { color: 0x4d6d3a, kind: 'leaf', vary: 0.16 }, com_plaza_leaf2: { color: 0x6d8c4c, kind: 'leaf', vary: 0.16 },
  com_plaza_low: { color: 0x6f9152, kind: 'leaf', vary: 0.16 }, com_plaza_low2: { color: 0x8aa765, kind: 'leaf', vary: 0.14 },
};
/** A hedge's straight pieces, each cut in lengths of about a metre: { x, z, h, L, w, top, cut, seed }. */
function pieces() {
  const out = [];
  for (const e of COM_HEDGES) for (let i = 0; i + 3 < e.line.length; i += 2) {
    const [ax, az, bx, bz] = e.line.slice(i, i + 4), l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 1.1)), h = Math.atan2(-(bz - az), bx - ax);
    // a clipped one reaches on at a bend until the outer sides meet, at its ends a hand's width
    const on = (k) => { if (!e.cut) return 0; const q = e.line.slice(k, k + 4); return k < 0 || q.length < 4 ? 0.12 : e.w / 2 * Math.abs(Math.tan((Math.atan2(-(q[3] - q[1]), q[2] - q[0]) - h) / 2)) + 0.02; };
    const s0 = -on(i - 2), L = (l + on(i + 2) - s0) / n;
    for (let q = 0; q < n; q++) { const t = (s0 + (q + 0.5) * L) / l; out.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t, h, L, w: e.w, top: e.h * (e.cut ? 1 : 0.9 + 0.2 * rand(id, ax, q)), cut: e.cut, first: q === 0, last: q === n - 1, seed: Math.floor(rand(id, ax, az, q) * 4) }); }
  }
  return out;
}
const inside = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const edge = (r, x, z) => { let d = Infinity; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const ex = r[i] - r[j], ez = r[i + 1] - r[j + 1], t = Math.max(0, Math.min(1, ((x - r[j]) * ex + (z - r[j + 1]) * ez) / (ex * ex + ez * ez || 1))); d = Math.min(d, Math.hypot(r[j] + ex * t - x, r[j + 1] + ez * t - z)); } return d; };
const lists = new WeakMap();
/** { hedge, shrubs, low }: all places, worked out once. */
export function plants(S) {
  let L = lists.get(S); if (L) return L; L = { hedge: pieces(), shrubs: [], low: [] }; lists.set(S, L);
  for (const [a, b, r, h] of FOUNTAIN_BUSHES) { const [x, z] = fountainAt(a, b); L.shrubs.push({ x, z, r, h, v: Math.floor(rand(id, a) * 4), turn: a, m: '' }); }
  // the loose shrubs stand as bodies of their own, in two rows a little apart
  for (const p of L.hedge.filter((q) => !q.cut)) for (const s of [-1, 1]) { const o = s * p.w * 0.2, r = p.w * 0.42; L.shrubs.push({ x: p.x + Math.sin(p.h) * o + 0.3 * s * Math.cos(p.h), z: p.z + Math.cos(p.h) * o - 0.3 * s * Math.sin(p.h), r, h: p.top * (0.9 + 0.12 * s), v: (p.seed + s + 4) % 4, turn: p.seed, m: p.seed % 2 ? '2' : '' }); }
  L.hedge = L.hedge.filter((q) => q.cut);
  for (const [name, r] of Object.entries(COM_BEDS)) {
    const xs = r.filter((_, i) => !(i & 1)), zs = r.filter((_, i) => i & 1), few = name.startsWith('cross') || name === 'south' || name === 'smallE';
    for (let z = Math.min(...zs); z < Math.max(...zs); z += 0.55) for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.6) {
      const px = x + 0.4 * rand(id, x, z, 'x'), pz = z + 0.4 * rand(id, x, z, 'z'), q = rand(id, x, z, 'q'), e = inside(r, px, pz) ? edge(r, px, pz) : 0;
      if (e < 0.25 || COM_TREES.some((t) => Math.hypot(t[0] - px, t[1] - pz) < 0.6) || S.near(S.lamps, px, pz, 0.35).length || S.furniture.some((f) => Math.abs(f.x - px) < 1.6 && Math.abs(f.z - pz) < 1.6 && Math.hypot(f.x - px, f.z - pz) < 1.35) || L.shrubs.some((s) => Math.hypot(s.x - px, s.z - pz) < s.r + 0.2)) continue;
      if (few && e > 0.5 && q > 0.86) L.shrubs.push({ x: px, z: pz, r: 0.38, h: 0.5, v: Math.floor(q * 97) % 4, turn: q * 6, m: '2' });
      else if (q < 0.42) L.low.push({ x: px, z: pz, v: Math.floor(q * 97) % 4, turn: q * 15, k: name === 'strip' ? 1.5 : 1 });
    }
  }
  for (let k = 0; k < 14; k++) { const a = k * 0.449, d = 1.15 + 0.25 * rand(id, k); L.low.push({ x: SPHERE_BED.x + d * Math.cos(a), z: SPHERE_BED.z + d * Math.sin(a), v: k % 4, turn: a, k: 1 }); }
  return L;
}
/** The clipped body: narrower at the top. */
function body(o, p) {
  const m = 'com_plaza_body', x0 = -p.L / 2, x1 = p.L / 2, a = p.w / 2, C = [[a * 0.96, 0], [a, p.top * 0.4], [a * 0.94, p.top - 0.08], [a * 0.8, p.top], [-a * 0.8, p.top], [-a * 0.94, p.top - 0.08], [-a, p.top * 0.4], [-a * 0.96, 0]];
  for (let i = 0; i < 7; i++) o.quad(m, [x0, C[i][1], C[i][0]], [x1, C[i][1], C[i][0]], [x1, C[i + 1][1], C[i + 1][0]], [x0, C[i + 1][1], C[i + 1][0]]);
  if (p.last) o.poly(m, C.map(([z, y]) => [x1, y, z]).reverse()); if (p.first) o.poly(m, C.map(([z, y]) => [x0, y, z]));
}
export function far(S, out) {
  const L = plants(S);
  for (const p of L.hedge) out.stand(p.x, p.z, p.h, (o) => body(o, p));
  for (const s of L.shrubs) out.stand(s.x, s.z, s.turn, (o) => shrubBody(o, `com_plaza_body${s.m}`, s.r, s.h, s.v), { y: -0.02 });
}
export function build(S, out) {
  const L = plants(S), G = ['com_plaza_leaf', 'com_plaza_leaf', 'com_plaza_leaf2'];
  for (const p of L.hedge) out.stand(p.x, p.z, p.h, (o) => {
    const r = (i, q) => rand(id, p.seed, i, q);
    for (let i = 0; i < 90; i++) {
      const x = (((i * 0.618) % 1) - 0.5) * p.L, m = G[Math.floor(r(i, 'm') * 3)], spin = r(i, 's') * 6.28, size = 0.1 + 0.05 * r(i, 'l'), t = 0.8 * (r(i, 'x') - 0.5), y = 0.08 + (p.top - 0.12) * r(i, 'h');
      if (i < 34) leaf(o, m, [x, p.top + 0.015, (r(i, 'z') - 0.5) * p.w * 0.84], [t, 1, 0.5 * (r(i, 'y') - 0.5)], size, spin); else leaf(o, m, [x, y, (i & 1 ? 1 : -1) * (p.w / 2 + 0.015)], [t, 0.3, i & 1 ? 1 : -1], size, spin);
    }
  });
  for (const s of L.shrubs) out.stand(s.x, s.z, s.turn, (o) => shrubLeaves(o, G, s.r, s.h, s.v, 26, 0.15), { y: -0.02 });
  for (const g of L.low) out.stand(g.x, g.z, g.turn, (o) => { tuft(o, ['com_plaza_low', 'com_plaza_low2'], g.v, 0.24 * g.k, 0.14, 9); tuft(o, ['com_plaza_low2', 'com_plaza_low'], g.v + 4, 0.17 * g.k, 0.2, 8); });
}
export const solid = (S) => [...plants(S).hedge.map((p) => ({ x: p.x, z: p.z, h: p.h, w: p.L, d: p.w - 0.1, top: p.top })), ...plants(S).shrubs.filter((s) => s.h > 0.45).map((s) => ({ x: s.x, z: s.z, h: 0, w: s.r * 1.4, d: s.r * 1.4, top: s.h }))];

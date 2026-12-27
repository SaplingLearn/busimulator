// What grows in the planted beds round Student Village I: shrubs along the walks and before the blank walls, a clump of
// tall grass and orange day lilies round the upright stone, a grass edge along the brick walks. The beds' outlines are
// those of src/stuvi-grounds.js. Kinds are NOT RESOLVED, sizes by eye from photographs (refs/survey/stuvi-grounds.md).
import { leaf, shrubBody, shrubLeaves, tuft } from '../plants.mjs';
import { rand } from '../site.mjs';
import { AREA, BEDS, STEPS_BED, STUVI_STONE, STUVI_TREES, WALKS } from '../../../src/stuvi-grounds.js';

import { soilY } from '../../../src/raised-beds.js';

export const id = 'stuvi_grounds';
export const order = 26;
export const budget = 6500;
export const materials = {
  stuvi_grounds_body: { color: 0x44602f, kind: 'leaf', vary: 0.16 }, stuvi_grounds_body2: { color: 0x5c7a42, kind: 'leaf', vary: 0.16 },
  stuvi_grounds_leaf: { color: 0x6b8b4b, kind: 'leaf', vary: 0.18 }, stuvi_grounds_leaf2: { color: 0x4b6c38, kind: 'leaf', vary: 0.18 },
  stuvi_grounds_grass: { color: 0x9db58a, kind: 'leaf', vary: 0.12 }, stuvi_grounds_grass2: { color: 0x7f9c66, kind: 'leaf', vary: 0.12 },
  stuvi_grounds_lily: { color: 0x5d8f4e, kind: 'leaf', vary: 0.12 }, stuvi_grounds_flower: { color: 0xe07b2e, kind: 'leaf', vary: 0.08 },
};
/** Per bed: metres between shrubs, least and most height, height of the soil. */
const GROWS = { ring: [1.15, 0.5, 0.95, 0], sunken: [1.6, 0.6, 1.1, 0], gym: [1.15, 0.8, 1.7, 0], east: [1.4, 0.5, 0.9, 0], wall: [1.25, 0.8, 1.6, 0], lot: [1.5, 0.6, 1.1, 0], landing: [1.4, 0.5, 0.9, 0], arc: [1.1, 0.35, 0.6, 0], court: [1.3, 0.5, 1, 0], bank: [1.7, 0.5, 1, 0.37], steps: [1.3, 0.4, 0.8, 0.42] };

const inside = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const toSeg = (x, z, ax, az, bx, bz) => { const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); return Math.hypot(ax + ex * t - x, az + ez * t - z); };
const toRing = (r, x, z) => { let d = Infinity; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) d = Math.min(d, toSeg(x, z, r[j], r[j + 1], r[i], r[i + 1])); return d; };
const toWalk = (x, z) => { let d = Infinity; for (const [h, ...p] of Object.values(WALKS)) for (let i = 0; i + 3 < p.length; i += 2) d = Math.min(d, toSeg(x, z, p[i], p[i + 1], p[i + 2], p[i + 3]) - h); return d; };
const paved = (x, z, r) => toWalk(x, z) < r || ['terrace', 'square', 'steps', 'landing', 'corner'].some((k) => inside(AREA[k], x, z) || toRing(AREA[k], x, z) < r);
const box = (r) => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < r.length; i += 2) { b[0] = Math.min(b[0], r[i]); b[1] = Math.min(b[1], r[i + 1]); b[2] = Math.max(b[2], r[i]); b[3] = Math.max(b[3], r[i + 1]); } return b; };
const built = (S, x, z, r) => { for (let k = 0; k < 8; k++) if (S.buildingAt(x + r * Math.cos(k * 0.785), z + r * Math.sin(k * 0.785))) return true; return !!S.buildingAt(x, z); };
const near = (list, x, z, r) => list.some((p) => Math.hypot(p[0] - x, p[1] - z) < r);

const lists = new WeakMap();
/** { shrubs, grass, lilies, edge }: all places, worked out once. */
export function plants(S) {
  let L = lists.get(S); if (L) return L; L = { shrubs: [], grass: [], lilies: [], edge: [] }; lists.set(S, L);
  for (const [name, [step, lo, hi, y]] of Object.entries(GROWS)) {
    const ring = name === 'steps' ? STEPS_BED : BEDS[name], [x0, z0, x1, z1] = box(ring); let row = 0;
    for (let z = z0; z < z1; z += step * 0.87, row++) for (let x = x0 + (row & 1) * step / 2; x < x1; x += step) {
      const px = x + (rand(id, x, z, 'x') - 0.5) * step * 0.6, pz = z + (rand(id, x, z, 'z') - 0.5) * step * 0.6, q = rand(id, x, z, 'q'); if (q < 0.12) continue;
      const h = lo + (hi - lo) * rand(id, x, z, 'h'), r = Math.min(0.95, h * (0.55 + 0.25 * q)), rim = y ? 0.5 : 0.05;
      if (!inside(ring, px, pz) || toRing(ring, px, pz) < r * 0.9 + rim || (name !== 'landing' && name !== 'steps' && paved(px, pz, r + 0.12)) || built(S, px, pz, r + 0.35) || near(STUVI_TREES, px, pz, 0.5) || S.near(S.lamps, px, pz, r + 0.2).length) continue;
      L.shrubs.push({ x: px, z: pz, r, h, y, v: Math.floor(q * 37) % 4, turn: Math.floor(q * 97) % 8 * Math.PI / 4, m: rand(id, Math.round(px / 4), Math.round(pz / 4), name) < 0.6 ? '' : '2' });
    }
  }
  const [x0, z0, x1, z1] = box(BEDS.clump), [sx, sz] = STUVI_STONE;
  for (let z = z0; z < z1; z += 0.62) for (let x = x0; x < x1; x += 0.62) {
    const px = x + 0.3 * rand(id, x, z, 'a'), pz = z + 0.3 * rand(id, x, z, 'b'), d = Math.hypot(px - sx, pz - sz);
    if (!inside(BEDS.clump, px, pz) || toRing(BEDS.clump, px, pz) < 0.22 || d < 0.75 || paved(px, pz, 0.2)) continue;
    // the grass stands round the stone and to its east, the lilies along the lawn's side
    (d < 2 && rand(id, x, z, 'k') < 0.75 || rand(id, x, z, 'k') < 0.3 ? L.grass : L.lilies).push({ x: px, z: pz, v: Math.floor(rand(id, x, z, 'v') * 4), h: Math.floor(rand(id, z, x, 'h') * 12) * Math.PI / 6 });
  }
  // lilies along the way to the main door, before the shrubs
  for (let z = -245; z < -226; z += 0.5) { const x = -691.4 + 0.35 * rand(id, z, 'east') + (z + 247) * 0.01; if (!paved(x, z, 0.2) && !near(STUVI_TREES, x, z, 0.4)) L.lilies.push({ x, z, v: Math.floor(rand(id, z, 'v') * 4), h: Math.floor(rand(id, z, 'h') * 12) * Math.PI / 6 }); }
  // the lawns' edges: short blades that lean over the brick
  for (const [h, ...p] of Object.values(WALKS)) for (let i = 0; i + 3 < p.length; i += 2) {
    const ex = p[i + 2] - p[i], ez = p[i + 3] - p[i + 1], l = Math.hypot(ex, ez);
    for (let t = 0.15; t < l; t += 0.3) for (const s of [1, -1]) {
      const o = h + 0.05 + 0.1 * rand(id, i, t, s), x = p[i] + (ex * t - ez * o * s) / l, z = p[i + 1] + (ez * t + ex * o * s) / l;
      if (inside(AREA.green, x, z) && !paved(x, z, 0.02) && !Object.values(BEDS).some((b) => inside(b, x, z)) && !built(S, x, z, 0.4)) L.edge.push({ x, z, v: Math.floor(rand(id, x, z, 'e') * 4), h: Math.floor(rand(id, z, x, 'e') * 8) * Math.PI / 4 });
    }
  }
  return L;
}
/** Arching blades from one root, both sides seen. */
function blades(o, mats, v, n, H, lean, w) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + v, h = H * (0.75 + 0.35 * rand('sgb', v, i)), l = lean * (0.5 + 0.8 * rand('sgb', v, i, 'l')), c = Math.cos(a), s = Math.sin(a), r = 0.02 + 0.1 * rand('sgb', v, i, 'r'), m = mats[i % mats.length];
    const at = (d, y, e) => [c * d - s * e, y, s * d + c * e], A = at(r, 0, -w), B = at(r, 0, w), C = at(r + l * 0.35, h * 0.72, w * 0.8), D = at(r + l * 0.35, h * 0.72, -w * 0.8), T = at(r + l, h, 0);
    o.quad(m, A, D, C, B); o.quad(m, B, C, D, A); o.tri(m, D, T, C); o.tri(m, C, T, D);
  }
}

export function far(S, out) {
  const L = plants(S);
  for (const s of L.shrubs) out.stand(s.x, s.z, s.turn, (o) => shrubBody(o, `stuvi_grounds_body${s.m}`, s.r, s.h, s.v), { y: s.y - soilY(s.x, s.z) - 0.02 });
  for (const g of L.grass) out.stand(g.x, g.z, g.h, (o) => blades(o, ['stuvi_grounds_grass', 'stuvi_grounds_grass2'], g.v, 12, 1.15, 0.7, 0.02));
  for (const g of L.lilies) out.stand(g.x, g.z, g.h, (o) => {
    blades(o, ['stuvi_grounds_lily'], g.v, 7, 0.48, 0.3, 0.025);
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + g.v, x = 0.16 * Math.cos(a), z = 0.16 * Math.sin(a), y = 0.56 + 0.05 * i; for (const n of [[Math.cos(a), 0.6, Math.sin(a)], [-Math.cos(a), 0.6, -Math.sin(a)]]) leaf(o, 'stuvi_grounds_flower', [x, y, z], n, 0.12, i, 0.8); }
  });
}
export function build(S, out) {
  const L = plants(S);
  for (const s of L.shrubs) out.stand(s.x, s.z, s.turn, (o) => shrubLeaves(o, s.m ? ['stuvi_grounds_leaf', 'stuvi_grounds_leaf', 'stuvi_grounds_leaf2'] : ['stuvi_grounds_leaf2', 'stuvi_grounds_leaf2', 'stuvi_grounds_leaf'], s.r, s.h, s.v, 22, 0.16), { y: s.y - soilY(s.x, s.z) - 0.02 });
  for (const g of L.grass) out.stand(g.x, g.z, g.h, (o) => blades(o, ['stuvi_grounds_grass', 'stuvi_grounds_grass', 'stuvi_grounds_grass2'], g.v + 5, 9, 1.25, 0.9, 0.014));
  for (const e of L.edge) out.stand(e.x, e.z, e.h, (o) => tuft(o, ['stuvi_grounds_leaf', 'stuvi_grounds_grass2'], e.v, 0.08, 0.09, 6));
}
export const solid = (S) => [...plants(S).shrubs.map((s) => ({ x: s.x, z: s.z, h: 0, w: s.r * 1.3, d: s.r * 1.3, top: s.y + s.h + 0.05 })), ...plants(S).grass.map((g) => ({ x: g.x, z: g.z, h: 0, w: 0.5, d: 0.5, top: 1.1 }))];

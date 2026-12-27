// Long grass and reeds where grass meets open water, in stretches with gaps (docs/streets/planting.md names them; how
// much grows where is an ESTIMATE, no source gives places). Whole clumps are far shapes: the bank is seen across the water.
import { rand } from '../site.mjs';

export const id = 'river_plants';
export const order = 88;
export const budget = 2600;
export const materials = {
  river_plants_reed: { color: 0x8a9a55, kind: 'leaf', vary: 0.14 }, river_plants_reed2: { color: 0xa8a468, kind: 'leaf', vary: 0.14 },
  river_plants_long: { color: 0x7f9a52, kind: 'leaf', vary: 0.15 }, river_plants_plume: { color: 0x9c7f58, kind: 'leaf', vary: 0.12 },
};
const lists = new WeakMap();
function clumps(S) {
  let L = lists.get(S); if (L) return L; L = []; const B = S.ground.bounds;
  for (const poly of S.ground.areas.water) for (const r of poly) for (let i = 0; i < r.length; i += 2) {
    const j = (i + 2) % r.length, ax = r[i], az = r[i + 1], len = Math.hypot(r[j] - ax, r[j + 1] - az); if (len < 0.5) continue; const ux = (r[j] - ax) / len, uz = (r[j + 1] - az) / len;
    if ([[ax, r[j], B.minX], [ax, r[j], B.maxX], [az, r[j + 1], B.minZ], [az, r[j + 1], B.maxZ]].some(([p, q, e]) => Math.abs(p - e) < 1.5 && Math.abs(q - e) < 1.5)) continue; // the edge of the map is no bank: the river goes on
    for (let t = 0.7; t < len; t += 1.9) {
      const x = ax + ux * t, z = az + uz * t, stretch = rand('bank', Math.round(x / 22), Math.round(z / 22)); if (stretch > 0.55 || rand('bank', x, z) > 0.75) continue;
      for (const s of [1, -1]) { const px = x - uz * s * (0.35 + 0.5 * rand('bank', z, x)), pz = z + ux * s * (0.35 + 0.5 * rand('bank', z, x)); if (!['grass', 'wood', 'base'].includes(S.surface(px, pz)) || S.surface(x + uz * s * 0.8, z - ux * s * 0.8) !== 'water' || S.y(px, pz) !== 0 || !S.free(px, pz, 0.4)) continue; L.push({ x: px, z: pz, reed: stretch < 0.28, v: Math.floor(rand('bank', x, z, 'v') * 5), h: rand('bank', x, z, 'h') }); break; }
    }
  }
  lists.set(S, L); return L;
}
export function far(S, out) {
  for (const c of clumps(S)) out.stand(c.x, c.z, Math.floor(c.h * 12) * Math.PI / 6, (o) => {
    const n = c.reed ? 18 : 11, H = c.reed ? 1.3 + 0.7 * c.h : 0.45 + 0.35 * c.h, R = c.reed ? 0.55 : 0.4;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4, d = R * Math.sqrt((i + 0.5) / n), h = H * (0.7 + 0.4 * rand('reed', c.v, i)), x = Math.cos(a) * d, z = Math.sin(a) * d, l = 0.18 * h * (0.5 + rand('reed', c.v, i, 'l')), w = c.reed ? 0.016 + 0.01 * rand('reed', c.v, i, 'w') : 0.022, m = c.reed ? (i & 1 ? 'river_plants_reed' : 'river_plants_reed2') : 'river_plants_long', s = Math.sin(a) * w, k = Math.cos(a) * w, T = [x + Math.cos(a) * l, h, z + Math.sin(a) * l];
      if (c.reed && i % 6 === 0) { // a stalk as wide at the top as below, or from afar its head hangs in the air
        const A = [x - s, 0, z + k], B = [x + s, 0, z - k], C = [T[0] + s * 0.7, T[1], T[2] - k * 0.7], D = [T[0] - s * 0.7, T[1], T[2] + k * 0.7]; o.quad(m, A, B, C, D); o.quad(m, B, A, D, C);
      } else { o.tri(m, [x - s, 0, z + k], [x + s, 0, z - k], T); o.tri(m, [x + s, 0, z - k], [x - s, 0, z + k], T); }
      if (c.reed && i % 6 === 0) { const q = [T[0], h - 0.02, T[2]]; for (const f of [1, -1]) o.quad('river_plants_plume', [q[0] - 0.03 * f, q[1], q[2]], [q[0], q[1] - 0.05, q[2]], [q[0] + 0.03 * f, q[1], q[2]], [q[0] + 0.02, q[1] + 0.22, q[2]]); }
    }
  });
}
export function build(S, out) { // between the tall blades, shorter ones, seen from both sides
  for (const c of clumps(S)) if (S.zone(c.x, c.z) !== 'far') out.stand(c.x, c.z, c.v, (o) => {
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4 + 0.7, d = 0.62 * Math.sqrt((i + 0.5) / 16), h = 0.18 + 0.2 * rand('low', c.v, i), x = Math.cos(a) * d, z = Math.sin(a) * d, w = 0.012, s = Math.sin(a) * w, k = Math.cos(a) * w, T = [x + Math.cos(a) * 0.45 * h, h, z + Math.sin(a) * 0.45 * h], m = i & 1 ? 'river_plants_long' : 'river_plants_reed';
      o.tri(m, [x - s, 0, z + k], [x + s, 0, z - k], T); o.tri(m, [x + s, 0, z - k], [x - s, 0, z + k], T);
    }
  });
}

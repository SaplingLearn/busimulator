// Reeds and long grass at open water, in stretches with gaps (docs/streets/planting.md names them; how much grows where is
// an ESTIMATE, no source gives places). The reeds stand in the shallows with their feet under water, the long grass hangs
// over the lip of the bank: nothing of it on the lawn or on a path beside the water. Whole clumps are far shapes: the bank
// is seen across the water; the close tier fills them.
import { rand } from '../site.mjs';
import { landY } from '../../../src/land.js';
import { WATER_HIGH, WATER_LOW } from '../../../src/streets/water-level.js';

export const id = 'river_plants';
export const order = 88;
export const budget = 2600;
export const materials = {
  river_plants_reed: { color: 0x8a9a55, kind: 'leaf', vary: 0.14 }, river_plants_reed2: { color: 0xa8a468, kind: 'leaf', vary: 0.14 },
  river_plants_long: { color: 0x7f9a52, kind: 'leaf', vary: 0.15 }, river_plants_plume: { color: 0x7a5636, kind: 'leaf', vary: 0.12 },
};
// The bank as src/streets/river.js draws it (PROF there), its top h metres over the water: how far out from the edge of the lawn it goes under.
const FOOT = -0.3, LIP = -0.3; // m: the reeds' foot from the water, the grass's from the top of the bank
const under = (big, h) => { if (!big) return 1.86; const g = Math.max(0, h - 1.15), y = 0.12 + g; return 0.5 + 1.35 * g + 1.6 * (h - y); };
const DOCKS = [[-213, -237.5, 21], [262, -165.4, 9], [705, -154.5, 10]]; // x, z, room to leave: the floats and their boats
const stone = (big, x, z) => (big ? z > -260 && ((x > -262 && x < -190) || (x > -20 && x < 330) || x > 900) : z > 60 && z < 290); // a cut stone edge, or perhaps one: no lip to hang over
const lists = new WeakMap();
export function clumps(S) {
  let L = lists.get(S); if (L) return L; L = []; const B = S.ground.bounds;
  for (const poly of S.ground.areas.water) for (const r of poly) for (let i = 0, big = poly[0].length > 100 && poly[0].some((v, k) => k % 2 && v < -300), water = big ? WATER_LOW : WATER_HIGH; i < r.length; i += 2) {
    const j = (i + 2) % r.length, ax = r[i], az = r[i + 1], len = Math.hypot(r[j] - ax, r[j + 1] - az); if (len < 0.5) continue; const ux = (r[j] - ax) / len, uz = (r[j + 1] - az) / len;
    if ([[ax, r[j], B.minX], [ax, r[j], B.maxX], [az, r[j + 1], B.minZ], [az, r[j + 1], B.maxZ]].some(([p, q, e]) => Math.abs(p - e) < 1.5 && Math.abs(q - e) < 1.5)) continue; // the edge of the map is no bank: the river goes on
    for (let t = 0.6; t < len; t += 1.25) {
      const x = ax + ux * t, z = az + uz * t, stretch = rand('bank', Math.round(x / 22), Math.round(z / 22)), reed = stretch < 0.3; if (stretch > 0.55 || rand('bank', x, z) > (reed ? 0.88 : 0.7) || (!reed && stone(big, x, z))) continue;
      for (const s of [1, -1]) { // s: on which side the water lies
        const at = (q) => [x + uz * s * q, z - ux * s * q], land = at(-0.6), top = landY(...at(-0.05)), h = top - water;
        const d = reed ? under(big, h) - 0.05 + 0.75 * rand('bank', z, x) : 0.25 + 0.3 * rand('bank', z, x);
        if (!['grass', 'wood', 'base', 'path'].includes(S.surface(...land)) || S.lie(...land) !== 0 || !S.free(...land, 0.3)) continue;
        if (![0.8, d, d + 0.8].every((q) => S.surface(...at(q)) === 'water')) continue;
        const [px, pz] = at(d); if (DOCKS.some(([a, b, m]) => Math.hypot(px - a, pz - b) < m)) continue;
        L.push({ x: px, z: pz, reed, foot: (reed ? water + FOOT : top + LIP) - S.foot(px, pz), near: [-8, -4, d].some((q) => S.zone(...at(q)) !== 'far'), v: Math.floor(rand('bank', x, z, 'v') * 5), h: Math.floor(rand('bank', x, z, 'h') * 3) / 2, turn: Math.floor(rand('bank', x, z, 't') * 12) * Math.PI / 6 }); break;
      }
    }
  }
  lists.set(S, L); return L;
}
/** One blade from its foot at (r, a) round the clump's middle, h high, leaning out by `lean` of its height, seen from both sides
 *  [2, or 6 when its upper third bends over]. */
function blade(o, m, a, r, h, w, lean, bent) {
  const c = Math.cos(a), s = Math.sin(a), at = (d, y, k) => [c * d - s * w * k, y, s * d + c * w * k];
  if (!bent) { const T = at(r + lean * h, h, 0); o.tri(m, at(r, 0, 1), at(r, 0, -1), T); o.tri(m, at(r, 0, -1), at(r, 0, 1), T); return; }
  const k = r + lean * h * 0.55, A = at(r, 0, 0.8), B = at(r, 0, -0.8), C = at(k, h * 0.68, -1), D = at(k, h * 0.68, 1), T = at(k + h * (0.1 + lean * 0.9), h * (0.92 - 0.3 * lean), 0);
  o.quad(m, A, B, C, D); o.quad(m, B, A, D, C); o.tri(m, D, C, T); o.tri(m, C, D, T);
}
const tall = (c) => 1.35 - FOOT + 0.65 * c.h;
export function far(S, out) {
  for (const c of clumps(S)) {
    const from = out.n;
    out.stand(c.x, c.z, c.turn, (o) => {
      const n = c.reed && c.near ? 20 : c.reed ? 16 : 12, H = c.reed ? tall(c) : 0.4 - LIP + 0.35 * c.h, R = c.reed ? 0.66 : 0.42;
      for (let i = 0; i < n; i++) {
        const q = (k) => rand('reed', c.v, i, k), a = i * 2.4 + q('a'), r = R * Math.sqrt((i + 0.5) / n), h = H * (0.72 + 0.34 * q('h'));
        blade(o, c.reed ? (i % 4 ? 'river_plants_reed' : 'river_plants_reed2') : 'river_plants_long', a, r, h, c.reed ? 0.021 + 0.011 * q('w') : 0.017, 0.05 + 0.2 * q('l') * (r / R), i % 3 === 0);
      }
      if (c.reed) for (let i = 0; i < (c.near ? 2 : 1); i++) { // cattails: a stalk as wide at the top as below, or from afar its head hangs in the air
        const q = (k) => rand('tail', c.v, i, k), a = i * 2.1 + 2 * q('a'), x = Math.cos(a) * 0.4, z = Math.sin(a) * 0.4, h = H * (0.9 + 0.14 * q('h')), w = 0.0075, X = x * 1.25, Z = z * 1.25;
        for (const f of [1, -1]) {
          o.quad('river_plants_reed2', [x - w * f, 0, z + w * f], [x + w * f, 0, z - w * f], [X + w * f, h, Z - w * f], [X - w * f, h, Z + w * f]);
          o.quad('river_plants_plume', [X - 0.024 * f, h, Z], [X + 0.024 * f, h, Z], [X + 0.024 * f, h + 0.19, Z], [X - 0.024 * f, h + 0.19, Z]); o.quad('river_plants_plume', [X, h, Z + 0.024 * f], [X, h, Z - 0.024 * f], [X, h + 0.19, Z - 0.024 * f], [X, h + 0.19, Z + 0.024 * f]);
        }
      }
    }, { y: c.foot });
    // light falls on a clump from above, on both sides of a blade alike; a short normal says: no leaves are painted on this (src/planting.js)
    for (let q = from; q < out.n; q++) for (let k = 0; k < 3; k++) out.nrm[q * 3 + k] = Math.round(out.nrm[q * 3 + k] * 0.28 + (k === 1 ? 66 : 0));
  }
}
export function build(S, out) { // near by the clump is full: finer blades between the wide ones, dry ones among them
  for (const c of clumps(S)) if (c.near) out.stand(c.x, c.z, c.turn, (o) => {
    const n = c.reed ? 20 : 12, H = c.reed ? tall(c) : 0.36 - LIP + 0.3 * c.h, R = c.reed ? 0.8 : 0.46;
    for (let i = 0; i < n; i++) {
      const q = (k) => rand('low', c.v, i, k), a = i * 2.4 + 0.9 + q('a'), r = R * Math.sqrt((i + 0.5) / n), h = H * (0.5 + 0.46 * q('h'));
      blade(o, i % 5 === 0 ? 'river_plants_reed2' : i & 1 ? 'river_plants_long' : 'river_plants_reed', a, r, h, 0.011 + 0.007 * q('w'), 0.08 + 0.3 * q('l') * (r / R), i % 2 === 0);
    }
  }, { y: c.foot });
}

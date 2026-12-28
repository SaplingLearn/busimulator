// Benches along the paths of parks and malls, which the lists know only here and there: backs to the lawn, now on this
// side of the path and now on the other, a litter bin beside every third. All ESTIMATE. It places what other files draw.
import { woodOf } from './bench_iron.js';
import { RIVER_BENCHES, RIVER_TABLES } from '../streets/river-things.js';
import { onField } from '../sports-fields.js';
export const id = 'park_seats';
export const materials = {};
export const types = {};
const EVERY = 34, STEP = 7, APART = 24, ROAD = 6; // m from one to the next along a path, on to the next try, to any other bench, to a street
const W = 1.88, D = 0.61;
export function place(P) {
  const lawns = [...(P.ground.areas?.grass ?? []), ...(P.ground.cover?.areas?.lawn ?? [])].map((g) => {
    const xs = g[0].filter((_, i) => !(i & 1)), zs = g[0].filter((_, i) => i & 1);
    return { g, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
  });
  const lawn = (x, z) => lawns.some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && P.inRings(b.g, x, z));
  /** a bench whose seat or feet would be on a playing field */
  const played = (x, z, h) => [-0.5, 0, 0.5].some((a) => [-0.5, 0.5].some((b) => onField(...P.local(x, z, h, a * W, b * D))));
  const river = [...RIVER_BENCHES, ...RIVER_TABLES]; let n = 0;
  for (const p of P.ground.paths ?? []) {
    if (p.k !== 'f' || (p.l ?? 0) !== 0) continue;
    const L = P.polyLen(p.pts), q = {}; if (L < 20) continue;
    for (let s = Math.min(L / 2, 8), k = 0; s < L - 4; s += STEP) {
      const c = P.sampleAt(p.pts, s, q) ?? q, nx = -c.dz, nz = c.dx, road = P.road(c.x, c.z); if (road && road.d < ROAD) continue;
      if (![1, -1].every((g) => [1.6, 4.5].every((d) => lawn(c.x + nx * g * (p.w / 2 + d), c.z + nz * g * (p.w / 2 + d))))) continue;
      for (const g of k & 1 ? [1, -1] : [-1, 1]) {
        const off = p.w / 2 + 0.6, x = c.x + nx * g * off, z = c.z + nz * g * off, h = P.headingOf(-nx * g, -nz * g);
        if (['bench', 'benchOther'].some((t) => P.near(t, x, z, APART)) || river.some(([a, b]) => Math.hypot(a - x, b - z) < APART) || played(x, z, h) || !P.level(x, z) || !P.room(x, z, h, W, D, { apart: 0.5 })) continue;
        P.addBox('bench', x, z, h, 2 * woodOf(P, { x, z }), W, D); k++; s += EVERY - STEP;
        const bx = x + c.dx * 1.7, bz = z + c.dz * 1.7;
        if (n++ % 3 === 0 && !P.near('bin', bx, bz, 40) && !onField(bx, bz) && P.stands(bx, bz, 0.38, false, 0.3)) P.add('bin', bx, bz, h, P.town(bx, bz) === 'boston' ? 0 : 2);
        break;
      }
    }
  }
}

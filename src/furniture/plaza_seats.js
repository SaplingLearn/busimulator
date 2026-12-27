// Somewhere to sit on the squares that would stand empty: benches of granite on both sides of the trees that
// tools/cover/plaza_trees.mjs plants there, looking away from them, tables with chairs in the shade and a litter bin.
// All ESTIMATE. It places what other files draw.
import { boxOf } from './cafe_tables.js';
import { DEPTH, LENGTH } from './bench_others.js';
import { rand } from './shared.js';
export const id = 'plaza_seats';
export const materials = {};
export const types = {};
const GRANITE = 4, OUT = 1.85, TABLES = 3; // OUT: m from the trunk to the middle of a bench; TABLES: sets on one square
export function place(P) {
  const trees = (P.ground.cover?.trees ?? []).filter((t) => t.place === 'plaza');
  /** nobody walks here and no door or low window is near */
  const quiet = (x, z) => { const w = P.walk(x, z); return P.level(x, z) && !(w && Math.hypot(w.x - x, w.z - z) < 2) && !P.opening(x, z, 3); };
  for (const [ring] of [...(P.ground.areas?.plaza ?? []), ...(P.ground.cover?.areas?.court ?? [])]) {
    const mine = trees.filter((t) => P.inRings([ring], t.x, t.z)); if (!mine.length) continue;
    let L = 0, h = 0; for (let i = 0; i < ring.length; i += 2) { const j = (i + 2) % ring.length, dx = ring[j] - ring[i], dz = ring[j + 1] - ring[i + 1], l = Math.hypot(dx, dz); if (l > L) { L = l; h = P.headingOf(-dz, dx); } } // across the longest side
    let tables = 0, bin = P.near('bin', mine[0].x, mine[0].z, 12);
    for (const [k, t] of mine.entries()) {
      for (const s of k % 3 === 2 ? [1] : [1, -1]) {
        const a = s > 0 ? h : h + Math.PI, [x, z] = P.local(t.x, t.z, a, 0, OUT); if (!quiet(x, z) || !P.room(x, z, a, LENGTH[GRANITE], DEPTH[GRANITE] + 0.3, { apart: 0.3 })) continue;
        P.addBox('benchOther', x, z, a, GRANITE, LENGTH[GRANITE], DEPTH[GRANITE]);
        const [bx, bz] = P.local(x, z, a, LENGTH[GRANITE] / 2 + 0.65, 0); if (!bin && P.level(bx, bz) && P.stands(bx, bz, 0.38, false, 0.2)) { P.add('bin', bx, bz, a, P.town(bx, bz) === 'boston' ? 0 : 2); bin = true; }
      }
      if (k % 2 === 0 && tables < TABLES) for (const g of [1, -1]) { // beside the tree, in the row
        const [x, z] = P.local(t.x, t.z, h, 4.3 * g, 0.8 * (rand(id, t.x, g) - 0.5)), a = h + 0.5 * (rand(id, t.z, g) - 0.5), v = rand(id, x, z) < 0.4 ? 2 : 1;
        if (quiet(x, z) && P.room(x, z, a, ...boxOf(v), { apart: 0.4 })) { P.addBox('cafe', x, z, a, v, ...boxOf(v)); tables++; break; }
      }
    }
  }
}

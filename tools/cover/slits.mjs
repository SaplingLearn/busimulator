// Strips of green a finger to a hand wide between the edge of a walk and the paving beside it: the outlines of lawns and courts follow a
// survey, the walks the map, and where the two miss each other by less than a cell of the survey the lawn shows as a thin line
// in the slabs. slits() finds them along the edges of every walk and gives a strip of paving for each. Pure.
import { inRing } from './grid.mjs';

const STEP = 0.5, LEAST = 1.5, OVER = 0.1, WIDE = 0.4; // m: along an edge; no shorter run; how far the strip lies under the walk, and beyond its edge
const WALKS = new Set(['sidewalk', 'path', 'plaza', 'road', 'crossing']), CELL = 20;

/** (x, z) => does one of these polygons ([outer, ...holes]) hold it? */
function inside(list) {
  const at = new Map();
  for (const p of list) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < p[0].length; i += 2) { x0 = Math.min(x0, p[0][i]); x1 = Math.max(x1, p[0][i]); z0 = Math.min(z0, p[0][i + 1]); z1 = Math.max(z1, p[0][i + 1]); }
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const k = i * 100003 + j; if (!at.has(k)) at.set(k, []); at.get(k).push(p); }
  }
  return (x, z) => (at.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL)) ?? []).some((p) => p.every((r, k) => inRing(r, x, z) === (k === 0)));
}

/** S: createSite(); areas: the cover's; seams: what is paved between walks already. Returns polygons like `seams`. */
export function slits({ S, areas, seams }) {
  const A = S.ground.areas, out = [], seam = inside(seams), walk = (x, z) => WALKS.has(S.surface(x, z)) || seam(x, z);
  const green = inside([...areas.lawn, ...areas.wood, ...A.grass ?? [], ...A.yard ?? [], ...A.wood ?? []]), hard = inside([...areas.court, ...areas.brick, ...A.plaza ?? [], ...A.walk ?? []]);
  const edges = [], flat = (r) => !((r.l ?? 0) > 0) && !r.deck;
  for (const p of S.ground.paths) if (flat(p)) edges.push([p.pts, p.w / 2, 1], [p.pts, p.w / 2, -1]);
  for (const r of S.ground.roads) if (flat(r) && r.k !== 'service') edges.push([r.pts, -r.w / 2, 1], [r.pts, -r.w / 2, -1]); // (its walk ends where the ground says so)
  for (const [pts, half, side] of edges) for (let i = 0; i + 3 < pts.length; i += 2) {
    const [ax, az, bx, bz] = pts.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az); if (L < STEP) continue;
    const ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz * side, nz = ux * side;
    /** m from the middle to the edge of the walk at s, if a slit lies there */
    const slit = (s) => {
      const x = ax + ux * s, z = az + uz * s, on = (d) => walk(x + nx * d, z + nz * d); let e = half;
      if (half < 0) { e = 0; for (let d = -half + 0.3; d < -half + 5; d += 0.05) if (!on(d)) { e = d; break; } if (!e) return 0; }
      if (![0.012, 0.03, 0.05].some((d) => !on(e + d) && green(x + nx * (e + d), z + nz * (e + d)))) return 0;
      return [0.08, 0.15, 0.25, 0.35].some((d) => on(e + d) || (hard(x + nx * (e + d), z + nz * (e + d)) && !green(x + nx * (e + d), z + nz * (e + d)))) ? e : 0;
    };
    let run = [];
    const flush = () => {
      if ((run.length - 1) * STEP >= LEAST) { // [along, edge]: one strip, as wide as its widest place asks
        const at = (s, d) => [ax + ux * s + nx * d, az + uz * s + nz * d], s0 = run[0][0] - STEP / 2, s1 = run[run.length - 1][0] + STEP / 2;
        out.push([[...at(s0, run[0][1] - OVER), ...run.flatMap(([s, e]) => at(s, e - OVER)), ...at(s1, run[run.length - 1][1] - OVER), ...at(s1, run[run.length - 1][1] + WIDE), ...[...run].reverse().flatMap(([s, e]) => at(s, e + WIDE)), ...at(s0, run[0][1] + WIDE)].map((v) => Math.round(v * 100) / 100)]);
      }
      run = [];
    };
    for (let s = 0; s <= L; s += STEP) { const e = slit(s); if (!e) { flush(); continue; } if (run.length && Math.abs(run[run.length - 1][1] - e) > 0.3) flush(); run.push([s, e]); }
    flush();
  }
  return out;
}

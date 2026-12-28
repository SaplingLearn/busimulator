// Where the player gets to on foot from the start, on every level: the street, the low ground, bridges, stairs and decks.
// For tools/test_passport.mjs. A flood over a grid of STEP metres; a cell is known once for each level it has.
//   const reach = reachOf(world)      world: loadWorld() of tools/robot/world.mjs
//   reach.near(x, z, r) -> [{ x, y, z }]
import { footing } from '../src/land.js';

const STEP = 1, FINE = 0.2, LEVEL = 1.2; // m: the grid, the samples along a step from cell to cell, two levels lie at least so far apart

export function reachOf(w) {
  const { collision: col, RADIUS, HEIGHT, STEP_UP, edge, groundY } = w, box = edge.box, B = { ...box, minX: Math.floor(box.minX), minZ: Math.floor(box.minZ) }; // (whole metres: the grid must not shift with the border, narrow stairs fall between its lines)
  const W = Math.ceil((B.maxX - B.minX) / STEP), H = Math.ceil((B.maxZ - B.minZ) / STEP), X = (c) => B.minX + (c + 0.5) * STEP, Z = (r) => B.minZ + (r + 0.5) * STEP;
  const first = new Float32Array(W * H).fill(NaN), more = new Map(); // the levels of a cell
  const known = (o, y) => Math.abs(first[o] - y) < LEVEL || !!more.get(o)?.some((v) => Math.abs(v - y) < LEVEL);
  const put = (o, y) => { if (Number.isNaN(first[o])) first[o] = y; else if (more.has(o)) more.get(o).push(y); else more.set(o, [y]); };
  const free = (x, y, z) => { const f = footing(x, y, z); return col.isFree(x, z, RADIUS, f, f + HEIGHT); };
  /** The height he has after walking from (x, y, z) to (a, b), or NaN: a wall, or a step too high. */
  function walk(x, y, z, a, b) {
    const n = Math.ceil(Math.hypot(a - x, b - z) / FINE);
    for (let i = 1; i <= n; i++) {
      const px = x + (a - x) * (i / n), pz = z + (b - z) * (i / n), g = groundY(px, pz, y);
      if (g - y > STEP_UP || !free(px, g, pz)) return NaN;
      y = g;
    }
    return y;
  }
  const s = col.spawn, c0 = Math.floor((s.x - B.minX) / STEP), r0 = Math.floor((s.z - B.minZ) / STEP), q = [];
  let count = 0;
  { const y = walk(s.x, groundY(s.x, s.z), s.z, X(c0), Z(r0)); if (Number.isNaN(y)) throw new Error('the start is not free'); put(r0 * W + c0, y); q.push(r0 * W + c0, y); }
  while (q.length) {
    const y = q.pop(), o = q.pop(), c = o % W, r = (o / W) | 0; count++;
    for (let d = 0; d < 4; d++) {
      const a = c + (d === 0) - (d === 1), b = r + (d === 2) - (d === 3), t = b * W + a;
      if (a < 0 || b < 0 || a >= W || b >= H || known(t, y) || edge.distance(X(a), Z(b)) < RADIUS) continue;
      const g = walk(X(c), y, Z(r), X(a), Z(b));
      if (Number.isNaN(g) || known(t, g)) continue;
      put(t, g); q.push(t, g);
    }
  }
  return {
    count,
    near(x, z, r) {
      const out = [];
      for (let j = Math.max(0, Math.floor((z - r - B.minZ) / STEP)); j <= Math.min(H - 1, (z + r - B.minZ) / STEP); j++) for (let i = Math.max(0, Math.floor((x - r - B.minX) / STEP)); i <= Math.min(W - 1, (x + r - B.minX) / STEP); i++) {
        if (Math.hypot(X(i) - x, Z(j) - z) > r) continue;
        const o = j * W + i; if (!Number.isNaN(first[o])) out.push({ x: X(i), y: first[o], z: Z(j) });
        for (const y of more.get(o) ?? []) out.push({ x: X(i), y, z: Z(j) });
      }
      return out;
    },
  };
}

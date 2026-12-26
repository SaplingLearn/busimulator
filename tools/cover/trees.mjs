// Trees where the survey sees a crown and the game has none: in back yards, beside the houses, in groves. Each stands
// inside a crown of the survey, as near its middle as the others leave room; how high it grows and its kind follow
// from the place (src/trees-landscape.js, src/trees/place.js), as with every tree that no list names.
//
//   setTrees({ g, own, seen, S, SOFT, PITCH, YARD, ... }) -> [{ x, z, place, room }]
//   place: yard, grove, lawn, back (of a house: alleys, courts), needles; shrub: a bush
//   room: metres to the wall
import { nearest } from './grid.mjs';

const APART = [6.2, 3.4];    // m between two of them: the least, and what some have more
const OLD = 5.6;             // m to a tree the game has
const WALL = 2.6, WAY = 1.5; // m to a wall, to a path or driveway

export function setTrees({ g, own, seen, S, code, green }) {
  const { w, h, step } = g, N = w * h, r1 = (v) => Math.round(v * 10) / 10;
  const mask = (f) => { const o = new Uint8Array(N); for (let i = 0; i < N; i++) if (f(i)) o[i] = 1; return o; }, far = (m) => { const { d2 } = nearest(m, g); return (i) => Math.sqrt(d2[i]) * step; };
  const wall = far(mask((i) => own[i] === code.HOUSE)), way = far(mask((i) => own[i] === code.ROAD || own[i] === code.DRIVE || own[i] === code.WALK || own[i] === code.RAIL || own[i] === code.HARD || own[i] === code.PITCH || own[i] === code.WATER));
  const edge = far(mask((i) => g.kind[i] !== 3)); // into the crown
  const paving = far(mask((i) => own[i] === 0 && !green(seen[i])));
  const R = (i, k) => { const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
  const list = [];
  for (let j = 1; j < h; j += 2) for (let i = 1; i < w; i += 2) {
    const c = j * w + i, o = own[c]; if (g.kind[c] !== 3 || !(o === code.YARD || o === code.SOFT || (o === 0 && green(seen[c])))) continue;
    if (wall(c) < WALL || way(c) < WAY || paving(c) < 0.8) continue;
    list.push([Math.min(edge(c), 4) + 2.2 * R(c, 1), c]);
  }
  list.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  const G = 10, grid = new Map(), put = (x, z, r) => { const k = Math.floor(x / G) * 100003 + Math.floor(z / G); if (!grid.has(k)) grid.set(k, []); grid.get(k).push([x, z, r]); };
  for (const t of S.treePlan.trees) if (t.kind !== 'shrub') put(t.x, t.z, OLD);
  const clear = (x, z, r) => { const a = Math.floor(x / G), b = Math.floor(z / G); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (const q of grid.get(i * 100003 + j) ?? []) if (Math.hypot(q[0] - x, q[1] - z) < Math.max(r, q[2])) return false; return true; };
  const taken = (x, z) => !['base', 'grass', 'wood'].includes(S.surface(x, z)); // a pond in a park, a corner of a walk
  const out = [];
  for (const [, c] of list) {
    const x = r1(g.x0 + ((c % w) + R(c, 2)) * step), z = r1(g.z0 + (Math.floor(c / w) + R(c, 3)) * step), r = APART[0] + APART[1] * R(c, 4);
    if (!clear(x, z, r) || taken(x, z) || !S.free(x, z, 0.9) || !S.collision.isFree(x, z, 1.4)) continue;
    put(x, z, r);
    const o = own[c], place = g.ever[c] && R(c, 5) < 0.7 ? 'needles' : o === code.SOFT ? 'lawn' : o === code.YARD ? 'yard' : seen[c] === code.WOOD ? 'grove' : way(c) < 9 && g.use[c] !== 2 ? 'back' : 'yard';
    out.push({ x, z, place, room: Math.min(9.9, r1(wall(c))) });
  }
  // bushes in the groves, between the trunks and along the edge
  for (let j = 3; j < h - 3; j += 9) for (let i = 3; i < w - 3; i += 9) {
    const c = j * w + i; if (seen[c] !== code.WOOD || R(c, 6) > 0.34) continue;
    const x = r1(g.x0 + (i + 7 * (R(c, 7) - 0.5)) * step), z = r1(g.z0 + (j + 7 * (R(c, 8) - 0.5)) * step), at = Math.floor((z - g.z0) / step) * w + Math.floor((x - g.x0) / step);
    if (own[at] !== 0 || wall(at) < 1.3 || way(at) < 1.2 || taken(x, z) || !S.free(x, z, 0.6) || !S.collision.isFree(x, z, 0.8) || out.some((t) => Math.hypot(t.x - x, t.z - z) < 1.5)) continue;
    out.push({ x, z, place: 'shrub', room: Math.min(9.9, r1(wall(at))) });
  }
  return out;
}

// Trees on the large lawns that stand empty. The survey sees no crown there (much of it was asphalt that leads nowhere, which
// the bake turns to lawn), and a lawn of half a block without a tree or a path reads as a hole in the map.
// ESTIMATE: that somebody planted there, and where: loose groups, no rows, with open grass between them.
//
//   lawnTrees({ g, lawn, trees, openings, S }) -> [{ x, z, place: 'lawn', room }]      lawn: mask of the cover's own lawns
import { nearest } from './grid.mjs';

const EDGE = 3.4, DEEP = 9;        // m to anything that is no lawn; a lawn is large where its middle lies so far in
const APART = [9, 24];             // m between two trees: within a group, and in the open between groups
const WALL = 5.5, DOOR = 6, LAMP = 4;
const RAISED = 8.5;                // m from the middle of a lane on a bridge or ramp: the ground plan shows lawn below it
const GROUP = 46;                  // m from one group to the next, about

export function lawnTrees({ g, lawn, trees, openings, S }) {
  const { w, h, step } = g, N = w * h, not = new Uint8Array(N); for (let i = 0; i < N; i++) not[i] = lawn[i] ? 0 : 1;
  const { d2 } = nearest(not, g), depth = (i) => Math.sqrt(d2[i]) * step, out = [];
  const R = (i, k) => { const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
  // how thick they stand: a smooth field with a hill in every GROUP metres
  const field = (x, z) => { const a = x / GROUP, b = z / GROUP, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, f = (t) => t * t * (3 - 2 * t), q = (m, n) => R((i + m) * 57 + (j + n) * 131, 5); return (q(0, 0) * (1 - f(u)) + q(1, 0) * f(u)) * (1 - f(v)) + (q(0, 1) * (1 - f(u)) + q(1, 1) * f(u)) * f(v); };
  const C = 12, at = new Map(), put = (t) => { const k = Math.floor(t.x / C) * 100003 + Math.floor(t.z / C); if (!at.has(k)) at.set(k, []); at.get(k).push(t); };
  for (const t of S.treePlan.trees) if (t.kind !== 'shrub') put(t); for (const t of trees) if (t.place !== 'shrub') put(t);
  const clear = (x, z, r) => { const n = Math.ceil(r / C), a = Math.floor(x / C), b = Math.floor(z / C); for (let i = a - n; i <= a + n; i++) for (let j = b - n; j <= b + n; j++) for (const t of at.get(i * 100003 + j) ?? []) if (Math.hypot(t.x - x, t.z - z) < r) return false; return true; };
  const over = new Set(), o = {}, RC = 3, reach = Math.ceil(RAISED / RC);
  for (const l of S.net.lanes) if (l.layer) for (let s = 0; s <= l.length + 2; s += RC) { S.net.sampleLane(l, Math.min(s, l.length), o); for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) if (Math.hypot(i, j) <= reach) over.add((Math.floor(o.x / RC) + i) * 100003 + Math.floor(o.z / RC) + j); }
  // within reach of a large lawn's middle
  const mid = new Uint8Array(N); for (let i = 0; i < N; i++) if (lawn[i] && depth(i) >= DEEP) mid[i] = 1; const { d2: m2 } = nearest(mid, g);
  const list = []; for (let j = 1; j < h; j += 3) for (let i = 1; i < w; i += 3) { const c = j * w + i; if (lawn[c] && depth(c) >= EDGE && Math.sqrt(m2[c]) * step < DEEP + 4) list.push([R(c, 1), c]); }
  list.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (const [, c] of list) {
    const x = Math.round((g.x0 + ((c % w) + 0.5) * step) * 10) / 10, z = Math.round((g.z0 + (Math.floor(c / w) + 0.5) * step) * 10) / 10, f = Math.min(1, Math.max(0, (field(x, z) - 0.3) / 0.45));
    if (!clear(x, z, APART[1] + (APART[0] - APART[1]) * f) || openings.some((q) => Math.abs(q.x - x) < DOOR && Math.hypot(q.x - x, q.z - z) < DOOR) || S.lamps.some((q) => Math.abs(q.x - x) < LAMP && Math.hypot(q.x - x, q.z - z) < LAMP)) continue;
    if (over.has(Math.floor(x / RC) * 100003 + Math.floor(z / RC)) || ![[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].every(([a, b]) => S.surface(x + a, z + b) === 'base')) continue; // (a bridge's road above the lawn)
    if (!S.free(x, z, 2) || !S.collision.isFree(x, z, WALL)) continue;
    const t = { x, z, place: 'lawn', room: 6 }; out.push(t); put(t);
  }
  return out;
}

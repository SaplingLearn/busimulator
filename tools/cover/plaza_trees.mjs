// Trees in pits on the large squares that stand empty: the lists know the trees of streets and parks, not every square.
// ESTIMATE: that somebody planted there, and where. Benches come to them by src/furniture/plaza_seats.js.
//
//   plazaTrees({ S, openings, trees, fences }) -> [{ x, z, place: 'plaza', room }]
const LEAST = 900;   // m2 of a square
const EACH = 170;    // m2 of empty paving to one tree
const MOST = 6;      // on one square
const APART = 9.5;   // m between two, and to any other tree
const DOOR = 6, WALL = 5.5, WAY = 2.2, LAMP = 4, FENCE = 3; // m to an entrance or low window, a wall, a walking line, a lamp, the railway's fence
/** Squares known as they are, bare: the one before the chapel. */
const AS_THEY_ARE = [[128, -85, 60]];

const area = (r) => { let a = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; a += r[i] * r[j + 1] - r[j] * r[i + 1]; } return Math.abs(a / 2); };
export function plazaTrees({ S, openings, trees, fences }) {
  const out = [], all = [...S.treePlan.trees.filter((t) => t.kind !== 'shrub'), ...trees.filter((t) => t.place !== 'shrub')], ways = [];
  for (const p of S.ground.paths) if (!(p.l > 0)) for (let i = 0; i + 3 < p.pts.length; i += 2) ways.push(p.pts.slice(i, i + 4));
  const wire = fences.flatMap((f) => Array.from({ length: f.length / 2 - 1 }, (_, i) => f.slice(2 * i, 2 * i + 4)));
  const near = (lines) => (x, z) => { let d = 1e9; for (const [ax, az, bx, bz] of lines) { if (Math.min(ax, bx) > x + 9 || Math.max(ax, bx) < x - 9 || Math.min(az, bz) > z + 9 || Math.max(az, bz) < z - 9) continue; const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t)); } return d; };
  const toWay = near(ways), toFence = near(wire);
  const far = (list, x, z, r) => list.every((q) => Math.abs(q.x - x) > r || Math.hypot(q.x - x, q.z - z) > r);
  const paved = (x, z, r) => { for (let k = 0; k < 12; k++) if (S.surface(x + Math.cos(k * 0.5236) * r, z + Math.sin(k * 0.5236) * r) !== 'plaza') return false; return S.surface(x, z) === 'plaza'; };
  for (const [ring] of S.ground.areas.plaza) {
    if (area(ring) < LEAST) continue;
    const xs = ring.filter((_, i) => !(i & 1)), zs = ring.filter((_, i) => i & 1), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), spots = []; let bare = 0;
    if (AS_THEY_ARE.some(([x, z, r]) => Math.hypot((x0 + x1) / 2 - x, (z0 + z1) / 2 - z) < r)) continue;
    // in rows along the longest side
    let L = 0, h = 0; for (let i = 0; i < ring.length; i += 2) { const j = (i + 2) % ring.length, l = Math.hypot(ring[j] - ring[i], ring[j + 1] - ring[i + 1]); if (l > L) { L = l; h = Math.atan2(ring[j + 1] - ring[i + 1], ring[j] - ring[i]); } }
    const c = Math.cos(h), s = Math.sin(h), R = Math.hypot(x1 - x0, z1 - z0) / 2, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    for (let a = -R; a < R; a += 1.6) for (let b = -R; b < R; b += 1.6) {
      const x = Math.round((mx + a * c - b * s) * 10) / 10, z = Math.round((mz + a * s + b * c) * 10) / 10;
      if (!paved(x, z, 3.2) || !far(all, x, z, 7)) continue;
      bare += 2.56;
      if (far(all, x, z, APART) && toWay(x, z) > WAY && toFence(x, z) > FENCE && far(openings, x, z, DOOR) && far(S.lamps, x, z, LAMP) && S.free(x, z, 2.4) && S.collision.isFree(x, z, WALL)) spots.push({ x, z, a, b });
    }
    // the first where most is free round it, the next at a tree's distance beside it in the row, or in the next row
    let left = Math.min(MOST, Math.floor(bare / EACH)); const mine = [];
    while (left-- > 0 && spots.length) {
      let best = null, most = -1e9;
      for (const q of spots) { if (!mine.every((t) => Math.hypot(t.x - q.x, t.z - q.z) >= APART)) continue; const d = mine.length ? -Math.min(...mine.map((t) => Math.min(Math.abs(t.a - q.a), Math.abs(t.b - q.b)) * 3 + Math.hypot(t.x - q.x, t.z - q.z))) : Math.min(14, ...all.map((t) => Math.hypot(t.x - q.x, t.z - q.z))); if (d > most) { most = d; best = q; } }
      if (!best) break; mine.push(best);
    }
    for (const q of mine) { const t = { x: q.x, z: q.z, place: 'plaza', room: 5 }; out.push(t); all.push(t); }
  }
  return out;
}

// What lies round the foot of each street tree: a flush pit, or a raised bed with a granite edge. Shared by
// the parts tree_pits, granite_planters and bed_rails, so that they agree.
//
// READ: standard pit 1.22 m across by 1.83 m along the kerb, touching it (City of Boston detail S.5); raised
// granite planters from Kenmore to the bridge (planting.md 1.5). LOOK: planted beds with the low black rail on
// the north side at x 137 .. 507 and at x -910 .. -881 (furniture.md 2). Which other trees stand in a raised bed
// is NOT RESOLVED: BED_SHARE of the avenue's trees between the bridge and Kenmore is an ESTIMATE, 0 turns it off.
import { inBed } from '../../src/questrom-walks.js';

export const BED_SHARE = 0.25;
const RAILED = [[120, 525], [-930, -860]], PLANTED = [-230, 760];
const FLAT = new Set(['sidewalk', 'plaza', 'path', 'base', 'cycletrack']), WALK = new Set(['sidewalk', 'plaza', 'path', 'base']);
const cache = new WeakMap();

/** [{ x, z, h, w (across), l (along), mid (z of the middle, seen from the trunk), bed, rail, dbh, kind, empty }] */
export function treeBeds(S) {
  if (cache.has(S)) return cache.get(S);
  const out = [], q = {};
  const corners = (t, z0, z1, l, on) => { const c = Math.cos(t.h), s = Math.sin(t.h); for (const x of [-l / 2, 0, l / 2]) for (const z of [z0, z1]) if (!on.has(S.surface(t.x + x * c + z * s, t.z - x * s + z * c))) return false; return true; };
  for (const t of [...S.trees.filter((t) => t.pit !== 'none' && !inBed(t.x, t.z)), ...S.emptyPits.map((p) => ({ ...p, pit: 'kerb', empty: true, dbh: 0, where: 'side', kind: '' }))]) {
    let w = 1.22, l = 1.83, z0 = -0.76; // READ: the trunk at least 0.76 m from the kerb, so not in the middle
    const atKerb = t.pit === 'kerb' && t.kerb < 1.75;
    if (atKerb) { z0 = -t.kerb + 0.02; w = Math.max(1.22, Math.min(1.6, t.kerb + 0.45)); if (t.kerb > 1.15) z0 = Math.max(z0, 0.45 - w); }
    else if (t.pit === 'plain') l = 1.4;
    let bed = false, rail = false;
    if (t.pit === 'kerb' && !t.empty && t.where === 'avenue' && t.kerb > 0.45) {
      const p = S.transit.project(t.x, t.z), at = S.transit.at(p.s, q), north = t.z < at.z, near = Math.hypot(t.x - at.x, t.z - at.z) < 30;
      rail = near && north && RAILED.some(([a, b]) => t.x > a && t.x < b);
      bed = rail || (near && t.x > PLANTED[0] && t.x < PLANTED[1] && S.rand('bed', t.x, t.z) < BED_SHARE);
      if (bed) { const L = 3.2, z = atKerb ? -t.kerb + 0.16 : -0.85, W = Math.max(1.5, atKerb ? t.kerb + 0.4 : 0); if (corners(t, z + 0.05, z + W, L, WALK) && !S.trees.some((o) => o !== t && Math.hypot(o.x - t.x, o.z - t.z) < 3.4)) { l = L; w = W; z0 = z; } else bed = rail = false; }
    }
    // a sign post's own patch of paving stays whole: the pit ends before it
    const posts = S.signs.filter((p) => !p.strapped && Math.abs(p.x - t.x) < 2 && Math.abs(p.z - t.z) < 2).map((p) => { const c = Math.cos(t.h), s = Math.sin(t.h), dx = p.x - t.x, dz = p.z - t.z; return [dx * c - dz * s, dx * s + dz * c]; });
    for (const f of S.near(S.furniture, t.x, t.z, 4)) { // nor does a pit run under a hydrant, a bench or a rack
      const size = f.t === 'bladeLamp' || (f.t === 'signpost' && f.v === 1) ? null : S.furnitureSize(f.t, f); if (!size) continue;
      const wide = size[0] + 0.26, deep = size[1] + 0.26; // (the drawn foot is wider than what stops the player)
      const c = Math.cos(t.h), s = Math.sin(t.h), C = Math.cos(f.h ?? 0), N = Math.sin(f.h ?? 0), n = Math.max(1, Math.ceil(size[0] / 0.25)), m = Math.max(1, Math.ceil(size[1] / 0.25));
      for (let i = -n; i <= n; i++) for (let j = -m; j <= m; j++) { const a = (i / n) * wide, b = (j / m) * deep, dx = f.x + a * C + b * N - t.x, dz = f.z - a * N + b * C - t.z; posts.push([dx * c - dz * s, dx * s + dz * c]); }
    }
    const free = (l) => !posts.some(([u, v]) => Math.abs(u) < l / 2 + 0.17 && v > z0 - 0.17 && v < z0 + w + 0.17);
    let ok = bed; for (; !ok && l > 0.7; l *= 0.8) if (free(l) && corners(t, z0 + 0.06, z0 + w - 0.04, l, FLAT)) { ok = true; break; }
    if (!ok) continue;
    const c = Math.cos(t.h), s = Math.sin(t.h), mid = z0 + w / 2;
    out.push({ x: t.x, z: t.z, h: t.h, w, l, mid, bed, rail, dbh: t.dbh, kind: t.kind, empty: !!t.empty, cx: t.x + mid * s, cz: t.z + mid * c });
  }
  // two pits that would overlap: the second gives way
  const keep = [];
  for (const p of out.sort((a, b) => b.bed - a.bed)) if (!keep.some((o) => Math.hypot(o.cx - p.cx, o.cz - p.cz) < (o.l + p.l) / 2 && Math.hypot(o.cx - p.cx, o.cz - p.cz) < 3.6)) keep.push(p);
  cache.set(S, keep);
  return keep;
}

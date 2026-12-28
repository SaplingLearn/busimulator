// What lies round the foot of each street tree: a flush pit, or a raised bed with a granite edge. Shared by
// the parts tree_pits, granite_planters and bed_rails, so that they agree.
//
// READ: standard pit 1.22 m across by 1.83 m along the kerb, touching it (City of Boston detail S.5); raised
// granite planters from Kenmore to the bridge (planting.md 1.5). LOOK: planted beds with the low black rail on
// the north side at x 137 .. 507 and at x -910 .. -881 (furniture.md 2). Which other trees stand in a raised bed
// is NOT RESOLVED: BED_SHARE of the avenue's trees between the bridge and Kenmore is an ESTIMATE, 0 turns it off.
import { inCdsBed } from '../../src/cds-grounds.js';
import { frontage } from './frontage.mjs';
import { inBed as inBrickBed } from '../../src/questrom-walks.js';
import { trackRuns } from '../../src/ground-paving.js';

export const BED_SHARE = 0.25;
const RAILED = [[120, 525], [-930, -860]], PLANTED = [-230, 760];
const FLAT = new Set(['sidewalk', 'plaza', 'path', 'base', 'cycletrack']), WALK = new Set(['sidewalk', 'plaza', 'path', 'base']);
const GREEN = new Set(['grass', 'wood']);
const HARD = new Set(['brick', 'court', 'lot']); // of the ground no map names (src/cover.js)
const TRACK = 0.93; // m from the middle of a cycle track to the outside of its granite edge, as src/markings.js draws it (a pit starts beyond)
const cache = new WeakMap();

/** [{ x, z, h, w (across), l (along), mid (z of the middle, seen from the trunk), bed, rail, dbh, kind, empty }] */
export function treeBeds(S) {
  if (cache.has(S)) return cache.get(S);
  const out = [], q = {}, tracks = new Map(), sq = (v) => Math.floor(v / 8);
  for (const { pts: p } of trackRuns(S.core, S.net).runs) for (let i = 0; i + 3 < p.length; i += 2) for (let a = sq(Math.min(p[i], p[i + 2]) - 4); a <= sq(Math.max(p[i], p[i + 2]) + 4); a++) for (let b = sq(Math.min(p[i + 1], p[i + 3]) - 4); b <= sq(Math.max(p[i + 1], p[i + 3]) + 4); b++) { const k = a * 100003 + b; if (!tracks.has(k)) tracks.set(k, []); tracks.get(k).push([p[i], p[i + 1], p[i + 2] - p[i], p[i + 3] - p[i + 1]]); }
  /** Does a pit (z0 .. z0 + w across, l along) keep clear of the cycle track's edge? */
  const offTrack = (t, z0, w, l) => {
    const near = tracks.get(sq(t.x) * 100003 + sq(t.z)); if (!near) return true;
    const c = Math.cos(t.h), s = Math.sin(t.h);
    for (let i = -3; i <= 3; i++) for (const z of [z0, z0 + w / 2, z0 + w]) { const u = (i / 6) * l, x = t.x + u * c + z * s, y = t.z - u * s + z * c; for (const [ax, az, ex, ez] of near) { const k = Math.max(0, Math.min(1, ((x - ax) * ex + (y - az) * ez) / (ex * ex + ez * ez || 1))); if (Math.hypot(ax + ex * k - x, az + ez * k - y) < TRACK) return false; } }
    return true;
  };
  const corners = (t, z0, z1, l, on) => { const c = Math.cos(t.h), s = Math.sin(t.h); for (const x of [-l / 2, 0, l / 2]) for (const z of [z0, z1]) if (!on(t.x + x * c + z * s, t.z - x * s + z * c)) return false; return true; };
  // a tree the plan gave no pit, a yard's or a park walk's, has one all the same where it comes up through paving
  // (not in a front garden: tools/streets/frontage.mjs)
  const inBed = (x, z, m = 0) => frontage(S).beds.some((b) => Math.hypot(b.x - x, b.z - z) < b.len + 6 && b.cols.some((c) => { const d = (x - c.x) * c.nx + (z - c.z) * c.nz; return d > b.d0 - m && d < c.d1 + m && Math.abs((x - c.x) * c.nz - (z - c.z) * c.nx) < 0.4 + m; }));
  const soft = (x, z) => (FLAT.has(S.surface(x, z)) || GREEN.has(S.surface(x, z))) && !inBed(x, z); // at the edge of a lawn
  const paved = (x, z) => { const k = S.surface(x, z); return k === 'base' ? HARD.has(S.cover(x, z)) : FLAT.has(k); };
  for (const t of [...S.trees.filter((t) => !inBrickBed(t.x, t.z) && !inCdsBed(t.x, t.z) && (t.pit !== 'none' || (t.where !== 'track' && paved(t.x, t.z) && !inBed(t.x, t.z, 0.12)))), ...S.emptyPits.map((p) => ({ ...p, pit: 'kerb', empty: true, dbh: 0, where: 'side', kind: '' }))]) {
    const flat = t.pit === 'none' ? (x, z) => paved(x, z) && !inBed(x, z) : (x, z) => FLAT.has(S.surface(x, z));
    let w = 1.22, l = 1.83, z0 = -0.76; // READ: the trunk at least 0.76 m from the kerb, so not in the middle
    const atKerb = t.pit === 'kerb' && t.kerb < 1.75;
    if (atKerb) { z0 = -t.kerb + 0.02; w = Math.max(1.22, Math.min(1.6, t.kerb + 0.45)); if (t.kerb > 1.15) z0 = Math.max(z0, 0.45 - w); }
    else if (t.pit !== 'kerb') l = 1.4;
    let bed = false, rail = false;
    if (t.pit === 'kerb' && !t.empty && t.where === 'avenue' && t.kerb > 0.45) {
      const p = S.transit.project(t.x, t.z), at = S.transit.at(p.s, q), north = t.z < at.z, near = Math.hypot(t.x - at.x, t.z - at.z) < 30;
      rail = near && north && RAILED.some(([a, b]) => t.x > a && t.x < b);
      bed = rail || (near && t.x > PLANTED[0] && t.x < PLANTED[1] && S.rand('bed', t.x, t.z) < BED_SHARE);
      if (bed) { const L = 3.2, z = atKerb ? -t.kerb + 0.16 : -0.85, W = Math.max(1.5, atKerb ? t.kerb + 0.4 : 0); if (corners(t, z + 0.05, z + W, L, (x, z) => WALK.has(S.surface(x, z))) && !S.trees.some((o) => o !== t && Math.hypot(o.x - t.x, o.z - t.z) < 3.4)) { l = L; w = W; z0 = z; } else bed = rail = false; }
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
    if (!bed && !offTrack(t, z0, w, l)) { // moved away from the track, else narrower, the trunk well inside
      const Z = z0, W = w, full = l; let found = false;
      for (const part of [1, 0.75, 0.5]) for (let less = 0; less <= 0.45 && !found; less += 0.05) for (let by = 0; by <= 0.5 && !found; by += 0.05) for (const g of [1, -1]) { const a = Z + g * by + (g > 0 ? less : 0); if (a < -0.28 && a + W - less > 0.28 && offTrack(t, a, W - less, full * part)) { z0 = a; w = W - less; l = full * part; found = true; break; } }
    }
    let ok = bed; for (; !ok && l > 0.7; l *= 0.8) if (free(l) && offTrack(t, z0, w, l) && corners(t, z0 + 0.06, z0 + w - 0.04, l, flat)) { ok = true; break; }
    // no room for that beside a post or where the paving ends: a square hole round the trunk
    // (moved a little away from the post)
    if (!ok && !t.empty) for (const [k, off] of [[0.94, 0], [0.94, 0.2], [0.94, -0.2], [0.74, 0], [0.74, 0.15], [0.74, -0.15]]) { z0 = Math.max(off - k / 2, atKerb ? 0.02 - t.kerb : -9); w = l = k; if (free(l) && offTrack(t, z0, w, l) && corners(t, z0 + 0.04, z0 + w - 0.04, l, t.pit === 'none' ? soft : flat)) { ok = true; break; } }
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

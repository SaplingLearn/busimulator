// What the parts of the alleys and edges share: the mapped steps, fences, docks and car parks
// (tools/streets/alleys.json, made by make_alleys_data.mjs) and the test that keeps everything that
// stands clear of walk lines, lanes, ramps, tracks and walls. Not a part itself.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DATA = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'alleys.json'), 'utf8'));

const CELL = 8, key = (i, j) => i * 100003 + j;
const segD = (x, z, s) => { const dx = s[2] - s[0], dz = s[3] - s[1], L = dx * dx + dz * dz; let t = L ? ((x - s[0]) * dx + (z - s[1]) * dz) / L : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(s[0] + dx * t - x, s[1] + dz * t - z); };
const cache = new WeakMap();
/** Everything somebody walks, rides or drives along, as segments [ax, az, bx, bz, half width to keep free]. */
function lines(S) {
  let g = cache.get(S); if (g) return g;
  g = new Map(); cache.set(S, g);
  const add = (ax, az, bx, bz, half, kind) => {
    const s = [ax, az, bx, bz, half, kind], r = half + 2;
    for (let i = Math.floor((Math.min(ax, bx) - r) / CELL); i <= Math.floor((Math.max(ax, bx) + r) / CELL); i++) for (let j = Math.floor((Math.min(az, bz) - r) / CELL); j <= Math.floor((Math.max(az, bz) + r) / CELL); j++) { const k = key(i, j), l = g.get(k); if (l) l.push(s); else g.set(k, [s]); }
  };
  const run = (p, half, kind) => { for (let i = 0; i + 3 < p.length; i += 2) add(p[i], p[i + 1], p[i + 2], p[i + 3], half, kind); };
  const W = S.net.walk;
  for (const e of W.edges) add(W.nodeX[e.a], W.nodeZ[e.a], W.nodeX[e.b], W.nodeZ[e.b], 0.55, 'walk');
  for (const l of S.net.lanes) run(l.pts, (l.width ?? 3.2) / 2 + 0.1, 'lane');
  for (const b of S.net.bikeways) run(b.pts, 0.8, 'bike');
  for (const p of S.ground.paths) if (p.k !== 's') run(p.pts, Math.min(p.w / 2, 0.8), 'path');
  for (const r of S.ground.roads) if (r.k === 'service') run(r.pts, r.w / 2, 'service');
  return g;
}
/** What is in the way of a thing of radius r at (x, z): a word, or null. ignore: kinds that do not matter. */
export function inTheWay(S, x, z, r = 0.1, ignore = []) {
  for (const s of lines(S).get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) if (!ignore.includes(s[5]) && segD(x, z, s) < s[4] + r) return s[5];
  for (const q of S.ramps) if (Math.hypot(q.x - x, q.z - z) < q.half + q.flare + 0.3) return 'ramp';
  if (Math.abs(S.y(x, z)) > 0.001) return 'road';
  const on = S.surface(x, z);
  return ['carriageway', 'crossing', 'cycletrack', 'track', 'water', 'building'].includes(on) || (on === 'driveway' && !ignore.includes('service')) ? on : null;
}
/** The straight pieces of a mapped line that may stand: [[ax, az, bx, bz], ...], each at least `least` long. */
export function freeRuns(S, pts, { r = 0.08, step = 0.3, least = 1.2, wall = 0.6, ignore = [], gates = 1.1, not = null } = {}) {
  const out = [];
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const [ax, az, bx, bz] = pts.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / step)); let from = -1;
    if (L < 0.3) continue;
    const ok = (k) => { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; return !not?.(x, z) && !inTheWay(S, x, z, r, ignore) && S.collision.isFree(x, z, wall) && S.free(x, z, 0.1, {}) && !DATA.gates.some(([a, b]) => Math.hypot(a - x, b - z) < gates); };
    for (let k = 0; k <= n + 1; k++) {
      const good = k <= n && ok(k);
      if (good && from < 0) from = k;
      if (!good && from >= 0) { const a = from / n, b = (k - 1) / n; if ((b - a) * L >= least) out.push([ax + (bx - ax) * a, az + (bz - az) * a, ax + (bx - ax) * b, az + (bz - az) * b]); from = -1; }
    }
  }
  return out;
}
/** Takes the ground under a straight piece for part `id`, in discs a metre apart. */
export function claimRun(S, id, [ax, az, bx, bz], r = 0.12) { const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az))); for (let k = 0; k <= n; k++) S.claim(id, ax + (bx - ax) * k / n, az + (bz - az) * k / n, r, {}, { over: true }); }
/** The middle, length and turn (+x along it) of a straight piece. */
export function lay([ax, az, bx, bz]) { const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L; return { x: (ax + bx) / 2, z: (az + bz) / 2, L, ux, uz, h: Math.atan2(-uz, ux) }; }
/** The nearest wall of a building within `max` m: { x, z (on the wall), nx, nz (away from it), h, d, L, along, osm }. */
export function wallAt(S, x, z, max = 4) {
  const seen = new Set(); let best = null;
  for (let a = 0; a < 16; a++) for (const d of [0, max * 0.5, max]) { const b = S.buildingPoly(x + Math.cos(a * Math.PI / 8) * d, z + Math.sin(a * Math.PI / 8) * d); if (b) seen.add(b); }
  for (const b of seen) for (const r of b.rings) for (let i = 0; i < r.length; i += 2) {
    const k = (i + 2) % r.length, s = [r[i], r[i + 1], r[k], r[k + 1]], L = Math.hypot(s[2] - s[0], s[3] - s[1]); if (L < 2) continue;
    const d = segD(x, z, s); if (d > max || (best && d >= best.d)) continue;
    const ux = (s[2] - s[0]) / L, uz = (s[3] - s[1]) / L, along = Math.max(0, Math.min(L, (x - s[0]) * ux + (z - s[1]) * uz)); let nx = -uz, nz = ux;
    const mx = s[0] + ux * L / 2, mz = s[1] + uz * L / 2; if (S.buildingPoly(mx + nx * 0.2, mz + nz * 0.2) === b) { nx = -nx; nz = -nz; }
    best = { x: s[0] + ux * along, z: s[1] + uz * along, nx, nz, h: Math.atan2(nx, nz), d, L, along, osm: b.osm };
  }
  return best;
}

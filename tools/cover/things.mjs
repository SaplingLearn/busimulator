// What stands on the ground of the cover, by rule: parking bays with their cars, and the fence along the railway.
//
//   bayRuns(S, isLot)             the rows of bays beside the mapped aisles: [{ lines: [{ x, z, pts }], h, aisle }]
//   setStalls({ S, ... })         -> [{ x, z, h, head }]  bays: middle, the way in (h: 0 = +z), head: what the front stops at
//   railFences({ ... })           -> [[x, z, x, z, ...], ...]
import { inTheWay } from '../streets/alleys.mjs';

export const BAY = 2.7, LONG = 5; // m: nine feet; narrower, and nobody fits between two parked cars

/** Bays on both sides of every mapped aisle, where isLot(x, z) holds under all of a line; at least three lines side by
 *  side: [{ h, lines: [{ x, z, pts }] }], x z the middle of the line, h the way from the aisle into the bay. */
export function bayRuns(S, isLot) {
  const taken = new Map(), key = (x, z) => `${Math.floor(x / 3)},${Math.floor(z / 3)}`, ALONG = [0, 1.25, 2.5, 3.75, LONG], out = [];
  /** Does a line, given by five of its points, come nearer than half a bay to one that is there? */
  const clash = (pts) => pts.some(([x, z]) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of taken.get(`${Math.floor(x / 3) + a},${Math.floor(z / 3) + b}`) ?? []) if (Math.hypot(q[0] - x, q[1] - z) < BAY * 0.6) return true; return false; });
  for (const r of S.ground.roads) {
    if (r.k !== 'service' || (r.l ?? 0) !== 0) continue;
    for (const side of [1, -1]) for (let i = 0; i + 3 < r.pts.length; i += 2) {
      const [ax, az, bx, bz] = r.pts.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az); if (L < 2 * BAY) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz * side, nz = ux * side, h = Math.atan2(nx, nz), n = Math.floor((L - 0.6) / BAY), s0 = (L - n * BAY) / 2;
      let run = [];
      const flush = () => {
        if (run.length >= 3) { let got = []; const end = () => { if (got.length) out.push({ h, lines: got }); got = []; };
          for (const l of run) if (clash(l.pts)) end(); else { got.push(l); for (const q of l.pts) { const k = key(...q); if (!taken.has(k)) taken.set(k, []); taken.get(k).push(q); } } end(); }
        run = []; }; // a lone line or two is no car park
      for (let k = 0; k <= n; k++) {
        const s = s0 + k * BAY, at = (v) => [ax + ux * s + nx * v, az + uz * s + nz * v], mid = at(r.w / 2 + 0.15 + LONG / 2);
        const ok = [0.2, 0.8, 1.4, 2, 2.6, 3.2, 3.8, 4.4, LONG].every((v) => { const [x, z] = at(r.w / 2 + 0.1 + v); return isLot(x, z) && !inTheWay(S, x, z, 0.1) && S.collision.isFree(x, z, 0.1) && S.free(x, z, 0.4); }) && S.free(...mid, 1.65);
        if (ok) run.push({ x: mid[0], z: mid[1], pts: ALONG.map((v) => at(r.w / 2 + 0.15 + v)) }); else flush();
      }
      flush();
    }
  }
  return out;
}

const ROW = 2.7, DEEP = 5.2, AISLE = 7; // m: bays of a lot whose aisles are on no map
/**
 * isLot(x, z): paved, a yard or lot; isWay(x, z): a driveway; lots: [{ x, z, dir, r }] the wide lots without an aisle on
 * the map (middle, radians of their long side, m to their farthest corner); hash(x, z, k).
 */
export function setStalls({ S, isLot, isWay, lots, hash }) {
  const out = [], round = (v) => Math.round(v * 10) / 10, grid = new Map();
  const near = (x, z, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of grid.get((Math.floor(x / 6) + i) * 100003 + Math.floor(z / 6) + j) ?? []) if (Math.hypot(q.x - x, q.z - z) < r) return true; return false; };
  const put = (x, z, h, kind) => { const q = { x: round(x), z: round(z), h, kind }, k = Math.floor(x / 6) * 100003 + Math.floor(z / 6); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(q); out.push(q); };
  const room = (x, z, r) => !inTheWay(S, x, z, r) && S.collision.isFree(x, z, r) && S.free(x, z, r);
  for (const run of bayRuns(S, isLot)) for (let i = 0; i + 1 < run.lines.length; i++) {
    const a = run.lines[i], b = run.lines[i + 1], x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, c = Math.cos(run.h), s = Math.sin(run.h);
    if (Math.hypot(a.x - b.x, a.z - b.z) < BAY * 1.2 && [-1.65, 0, 1.7].every((v) => room(x + s * v, z + c * v, 0.9)) && !near(x, z, 2.3)) put(x, z, run.h, 0);
  }
  const mapped = out.length;
  for (const lot of lots) {
    let best = [];
    for (const turn of [0, Math.PI / 2]) for (let phase = 0; phase < 4; phase++) {
      const dir = lot.dir + turn, ux = Math.cos(dir), uz = Math.sin(dir), vx = -uz, vz = ux, at = (u, v) => [lot.x + ux * u + vx * v, lot.z + uz * u + vz * v], got = [], step = 2 * DEEP + AISLE;
      for (let v0 = -lot.r + (phase * step) / 4; v0 < lot.r; v0 += step) for (const way of [-1, 1]) { // the aisle runs along v0; bays on both sides of it
        let run = [];
        const flush = () => { if (run.length >= 3) got.push(...run); run = []; };
        for (let u = -lot.r; u < lot.r; u += ROW) {
          const v = v0 + way * (AISLE / 2 + DEEP / 2); let ok = true;
          for (let a = -1.1; a <= 1.11 && ok; a += 1.1) for (let b = -DEEP / 2 - 5; b <= DEEP / 2 + 0.4 && ok; b += 1.1) { const [x, z] = at(u + a, v + way * b); ok = isLot(x, z) || (b < -DEEP / 2 && isWay(x, z)); }
          if (ok) { const [x, z] = at(u, v); ok = [-1.7, 0, 1.7].every((b) => room(x + vx * way * b, z + vz * way * b, 0.95)) && !near(x, z, 5.6); }
          if (ok) { const [x, z] = at(u, v); run.push([x, z, Math.atan2(vx * way, vz * way)]); } else flush();
        }
        flush();
      }
      if (got.length > best.length) best = got;
    }
    if (best.length >= 5) for (const [x, z, h] of best) put(x, z, h, 1);
  }
  return { stalls: out, mapped, hash };
}

/** Where the gravel of the railway ends at ground that people reach. rings: its outlines; open(x, z): may a fence stand and be seen here. */
export function railFences({ rings, open, inward = 0.5 }) {
  const out = [];
  for (const r of rings) {
    const n = r.length / 2; let line = [];
    const flush = () => { let L = 0; for (let i = 2; i < line.length; i += 2) L += Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]); if (L >= 12) out.push(line.map((v) => Math.round(v * 10) / 10)); line = []; };
    for (let i = 0; i <= n; i++) {
      const a = i % n, b = (i + 1) % n, ax = r[a * 2], az = r[a * 2 + 1], dx = r[b * 2] - ax, dz = r[b * 2 + 1] - az, L = Math.hypot(dx, dz) || 1, nx = dz / L, nz = -dx / L; // n: out of the gravel
      const m = Math.max(1, Math.round(L / 3)); let good = true;
      for (let k = 0; k < m && good; k++) { const t = (k + 0.5) / m; good = open(ax + dx * t + nx * 1.6, az + dz * t + nz * 1.6, ax + dx * t, az + dz * t); }
      if (!good) { flush(); continue; }
      if (!line.length) line.push(ax - nx * inward, az - nz * inward);
      line.push(ax + dx - nx * inward, az + dz - nz * inward);
    }
    flush();
  }
  return out;
}

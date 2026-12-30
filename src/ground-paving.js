// The paving that the map has no shapes for, worked out from the kerbs, the walls and the driveways. Pure: used by
// buildFlat (src/ground.js) in the bake, by tools/streets (bollards) and by the tests.
//
//   paintWalks(b, col, ...)   the sidewalk on to the houses, a course of darker pavers along their walls, the brick strip at
//                             the avenue's kerb (docs/streets/central.md 2)
//   paintDrives(b, col, ...)  driveways and alleys: asphalt with even sides (src/drive-shape.js) between flush granite
//                             edging, in concrete where they go over a sidewalk
//   aboveGround(pts, cut)     the parts of a way that do not run in the turnpike's cutting: what lies down there is
//                             drawn there (src/streets/cutting-draw.js), not on the deck over it
import { driveShape } from './drive-shape.js';
import { KERB_WIDTH } from './surface-levels.js';
import { comZone } from './com-plaza.js';

const hyp = Math.hypot;
const FRONT = 24;                    // m from the kerb within which a house stands on the street
const BAND = 6.5;                    // m: GROUND_OPTIONS.pavedReach, paved along every street anyway
const COURSE = 0.61;                 // m: the pavers along the walls
/** The avenue's brick strip: [side, from, to (chainage), brick, granite band behind it] (central.md 2.1, 2.2). */
const STRIPS = [['N', 205, 1040, 1.1, 0.3], ['S', 205, 1040, 0.5, 0]];
const EDGING = 0.17;                 // m: the flush stone along a driveway
const WALK = { main: 5.6, other: 3.4 }; // m of sidewalk that goes on over a driveway

/** A way without what runs in the cutting: runs of points. */
export const aboveGround = (pts, cut) => without(pts, (x, z) => cut.within(x, z));
/** A line without the parts where `not(x, z)`, looked at every `step` m. */
export function without(pts, not, step = 2) {
  const runs = []; let cur = null;
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const ex = pts[i + 2] - pts[i], ez = pts[i + 3] - pts[i + 1], n = Math.max(1, Math.ceil(hyp(ex, ez) / step));
    for (let k = 0; k < n; k++) {
      const a = k / n, b = (k + 1) / n, t = (a + b) / 2, gone = not(pts[i] + ex * t, pts[i + 1] + ez * t);
      if (gone) { if (cur) cur.push(pts[i] + ex * a, pts[i + 1] + ez * a); cur = null; continue; }
      if (!cur) runs.push((cur = [pts[i] + ex * a, pts[i + 1] + ez * a])); else if (k === 0) cur.push(pts[i], pts[i + 1]);
    }
  }
  if (cur) cur.push(pts[pts.length - 2], pts[pts.length - 1]);
  return runs;
}

const flat = (b, q, at, c, y) => { const v = []; for (let i = 0; i < q.length; i += 2) { b.at = at ? [at[i], at[i + 1], 0] : null; v.push(b.vert(q[i], y, q[i + 1], c)); } b.at = null; for (let k = 1; k + 1 < v.length; k++) b.tri(v[0], v[k], v[k + 1]); };

/** Where along its street's own middle line a kerb point lies: the slabs of the band beside the street count from there too. */
function runAlong(way) {
  const cum = [0]; for (let i = 2; i < way.length; i += 2) cum.push(cum[cum.length - 1] + hyp(way[i] - way[i - 2], way[i + 1] - way[i - 1]));
  return (x, z) => { let best = Infinity, s = 0; for (let i = 0; i + 3 < way.length; i += 2) { const ex = way[i + 2] - way[i], ez = way[i + 3] - way[i + 1], L2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - way[i]) * ex + (z - way[i + 1]) * ez) / L2)), d = hyp(way[i] + ex * t - x, way[i + 1] + ez * t - z); if (d < best) { best = d; s = cum[i / 2] + t * Math.sqrt(L2); } } return s; };
}

/** Runs of [{ x, z, nx, nz, d, s }]: kerb points, the way to the house in front of them, how far, and metres along the street.
 *  Where the wall steps back or forth there are two at one kerb point. */
export function walkFronts({ surface, collision }) {
  const out = [], { kerbs, segs } = surface;
  const wallAt = (x, z, nx, nz) => { // metres to the first wall; NaN: none, or another street comes before it
    for (let d = 1.5; d <= FRONT; d += 0.75) {
      if (surface.isRoad(x + nx * d, z + nz * d) || comZone(x + nx * d, z + nz * d)) return NaN; // (what stands in a lawn is no house)
      if (collision.isFree(x + nx * d, z + nz * d, 0.12)) continue;
      let a = d - 0.75, b = d; for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (collision.isFree(x + nx * m, z + nz * m, 0.12)) a = m; else b = m; }
      return b + 0.12;
    }
    return NaN;
  };
  for (const k of kerbs) {
    if (k.kind !== 'street' || k.road < 0 || k.layer !== 0 || k.length < 4) continue;
    const along = runAlong(surface.ways[k.road].pts); let run = [], miss = 0;
    const close = () => { if (run.length > 1) out.push({ main: k.main, run: straight(run) }); run = []; };
    for (const id of k.segs) {
      const g = segs[id], n = Math.max(1, Math.round(g.L / 1.5));
      for (let i = 0; i <= n; i++) {
        const t = Math.min(0.999, Math.max(0.001, i / n)), x = g.ax + (g.bx - g.ax) * t, z = g.az + (g.bz - g.az) * t, d = wallAt(x, z, g.nx, g.nz), last = run[run.length - 1];
        if (!(d > 2)) { if (d > 0 || ++miss > 2) close(); continue; } // (a doorway, a gap between two houses: the paving goes on across it)
        const v = { x, z, nx: g.nx, nz: g.nz, d, s: along(x, z) }; miss = 0;
        if (last && (last.nx * v.nx + last.nz * v.nz < 0.98 || hyp(x - last.x, z - last.z) > 5)) close();
        else if (last && Math.abs(last.d - d) > 1.2 && !(Math.abs(wallAt((last.x + x) / 2, (last.z + z) / 2, g.nx, g.nz) - (last.d + d) / 2) < 0.4)) /* (not a wall that runs askew to the kerb) */ { const m = (a, b) => (a + b) / 2, p = { x: m(last.x, x), z: m(last.z, z), nx: v.nx, nz: v.nz, s: m(last.s, v.s) }; run.push({ ...p, d: last.d }, { ...p, d }); }
        run.push(v);
      }
    }
    close();
  }
  return out;
}
/** The wall as a mason would lay a course along it: what stands out or back less than 0.45 m is passed in a straight line. */
function straight(run) {
  const X = (v) => v.x + v.nx * v.d, Z = (v) => v.z + v.nz * v.d, keep = new Uint8Array(run.length); keep[0] = keep[run.length - 1] = 1;
  const cut = (a, b) => {
    if (b - a < 2) return; let far = 0, at = -1; const ex = X(run[b]) - X(run[a]), ez = Z(run[b]) - Z(run[a]), l = hyp(ex, ez) || 1, fx = run[b].x - run[a].x, fz = run[b].z - run[a].z, m = hyp(fx, fz) || 1;
    for (let i = a + 1; i < b; i++) { const v = run[i], w = Math.abs((X(v) - X(run[a])) * ez - (Z(v) - Z(run[a])) * ex) / l, k = Math.abs((v.x - run[a].x) * fz - (v.z - run[a].z) * fx) / m, e = Math.max(w / 0.45, k / 0.03, Math.min(l, m) > 40 ? 1.01 : 0); if (e > far) { far = e; at = i; } }
    if (far > 1) { keep[at] = 1; cut(a, at); cut(at, b); }
  };
  let from = 0; for (let i = 1; i < run.length; i++) if (i === run.length - 1 || hyp(run[i].x - run[i - 1].x, run[i].z - run[i - 1].z) < 1e-6) { const j = i === run.length - 1 ? i : i - 1; keep[j] = keep[Math.min(run.length - 1, j + 1)] = 1; cut(from, j); from = i; }
  return run.filter((_, i) => keep[i]);
}
const UNDER = 0.6; // m: the paving goes on under the wall, which has pilasters and doorways

/** b: FlatBuilder of the sidewalk's level. Before everything the map knows better. */
export function paintWalks(b, col, y, fronts) {
  for (const { run } of fronts) for (let i = 0; i + 1 < run.length; i++) {
    const p = run[i], q = run[i + 1], P = (v, d) => [v.x + v.nx * d, v.z + v.nz * d], K = KERB_WIDTH; if (hyp(p.x - q.x, p.z - q.z) < 1e-3) continue;
    if (Math.max(p.d, q.d) > BAND - 0.9) flat(b, [...P(p, 0), ...P(q, 0), ...P(q, q.d + UNDER), ...P(p, p.d + UNDER)], [p.s, -K, q.s, -K, q.s, q.d + UNDER - K, p.s, p.d + UNDER - K], col.sidewalk, y);
  }
}

/** (g, from, to, colour): a course along the kerb segment g, mitred with its neighbours. */
export const kerbStrips = (b, segs, y) => (g, w0, w1, c) => {
  const N = (h) => { if (h < 0 || segs[h].nx * g.nx + segs[h].nz * g.nz < 0.5) return [g.nx, g.nz]; let x = g.nx + segs[h].nx, z = g.nz + segs[h].nz; const l = hyp(x, z), k = 1 / ((x * g.nx + z * g.nz) / l); return [(x / l) * k, (z / l) * k]; }, a = N(g.prev), e = N(g.next);
  flat(b, [g.ax + a[0] * w0, g.az + a[1] * w0, g.bx + e[0] * w0, g.bz + e[1] * w0, g.bx + e[0] * w1, g.bz + e[1] * w1, g.ax + a[0] * w1, g.az + a[1] * w1], [g.c0, 0, g.c0 + g.L, 0, g.c0 + g.L, w1 - w0, g.c0, w1 - w0], c, y);
};

/** The course of pavers along the walls and the avenue's brick strip: over the ribbons of the sidewalk. */
export function paintCourses(b, col, y, { fronts, surface, layout, green = () => false }) {
  for (const { run } of fronts) for (let i = 0, on = 0; i + 1 < run.length; i++) {
    const p = run[i], q = run[i + 1], P = (v, d) => [v.x + v.nx * d, v.z + v.nz * d], step = (j) => hyp(run[j].x - run[j + 1].x, run[j].z - run[j + 1].z); if (step(i) < 1e-3) continue;
    if (!i || step(i - 1) < 1e-3) { on = 0; for (let j = i; j + 1 < run.length && step(j) >= 1e-3; j++) on += step(j); } // metres to the next corner of the wall
    if (Math.min(p.d, q.d) < 2.6 || on < 2.4) continue; // (nobody lays two slabs by themselves)
    // (none where the house stands in its lawn: only the pieces of it with paving in front)
    const l = step(i), n = Math.max(1, Math.round(l / 0.8)), mix = (t) => ({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t, nx: p.nx + (q.nx - p.nx) * t, nz: p.nz + (q.nz - p.nz) * t, d: p.d + (q.d - p.d) * t, s: p.s + (q.s - p.s) * t });
    for (let k = 0, from = -1; k <= n; k++) {
      const m = k < n ? mix((k + 0.5) / n) : null, bare = m && !green(...P(m, m.d - COURSE - 0.4));
      if (bare && from < 0) from = k;
      if (bare || from < 0) continue;
      const u = mix(from / n), v = mix(k / n), whole = from === 0 && k === n; from = -1;
      if (whole || hyp(u.x - v.x, u.z - v.z) > 2.4) flat(b, [...P(u, u.d - COURSE), ...P(v, v.d - COURSE), ...P(v, v.d + UNDER), ...P(u, u.d + UNDER)], [u.s, 0, v.s, 0, v.s, COURSE + UNDER, u.s, COURSE + UNDER], col.wallCourse, y);
    }
  }
  if (!layout) return;
  const { kerbs, segs } = surface, o = {};
  const strip = kerbStrips(b, segs, y);
  for (const k of kerbs) {
    if (k.kind !== 'street' || !k.main || k.layer !== 0) continue;
    const m = k.pts.length > 4 ? 2 * Math.floor(k.pts.length / 4) : 0, s = layout.project(k.pts[m], k.pts[m + 1]); if (s.s < 150 || s.s > 1100) continue;
    for (const id of k.segs) {
      const g = segs[id], x = (g.ax + g.bx) / 2, z = (g.az + g.bz) / 2, h = layout.project(x, z); layout.at(h.s, o);
      if ((x - o.x) * g.nx + (z - o.z) * g.nz < 3) continue; // the reservation's side
      const side = (x - o.x) * o.ox + (z - o.z) * o.oz > 0 ? 'N' : 'S';
      for (const [who, s0, s1, brick, band] of STRIPS) if (who === side && h.s > s0 && h.s < s1) { strip(g, KERB_WIDTH, KERB_WIDTH + brick, col.kerbBrick); if (band) strip(g, KERB_WIDTH + brick, KERB_WIDTH + brick + band, col.wallCourse); }
    }
  }
}

/** A border course `w` wide just inside the outline of a plaza. */
export function paintBorder(b, ring, w, c, y) {
  const p = []; for (let i = 0; i < ring.length; i += 2) if (!p.length || hyp(ring[i] - p[p.length - 1][0], ring[i + 1] - p[p.length - 1][1]) > 0.05) p.push([ring[i], ring[i + 1]]);
  while (p.length > 3 && hyp(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 0.05) p.pop();
  let a = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; }); if (p.length < 3 || Math.abs(a) / 2 < 60) return;
  const sg = Math.sign(a), nor = (i) => { const q = p[(i + p.length) % p.length], r = p[(i + 1 + p.length) % p.length], L = hyp(r[0] - q[0], r[1] - q[1]); return [(-(r[1] - q[1]) / L) * sg, ((r[0] - q[0]) / L) * sg]; }; // inwards
  const inn = p.map((q, i) => { const m = nor(i - 1), n = nor(i), k = Math.min(2, 1 / Math.max(0.2, (1 + m[0] * n[0] + m[1] * n[1]) / 2)) / 2; return [q[0] + (m[0] + n[0]) * k * w, q[1] + (m[1] + n[1]) * k * w]; });
  let s = 0; p.forEach((q, i) => { const j = (i + 1) % p.length, r = p[j], L = hyp(r[0] - q[0], r[1] - q[1]); flat(b, [...q, ...r, ...inn[j], ...inn[i]], [s, 0, s + L, 0, s + L, w, s, w], c, y); s += L; });
}

const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
/** Is a point in one of these areas (rings, the first the outer)? Looked up by box. */
export function areaIndex(lists) {
  const all = lists.flat().map((p) => { const r = p[0]; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); } return { p, x0, x1, z0, z1 }; });
  return (x, z) => all.some((a) => x > a.x0 && x < a.x1 && z > a.z0 && z < a.z1 && a.p.every((r, k) => inRing(r, x, z) === (k === 0)));
}

/** Where the lawns of the map end at asphalt or slabs, in the open: runs of points for a flush kerb, half its width inside the lawn. */
export function lawnEdges({ areas = {}, cover }, wide) {
  const green = areaIndex([areas.grass ?? [], areas.wood ?? [], areas.pitch ?? [], areas.yard ?? [], cover?.areas.lawn ?? [], cover?.areas.wood ?? []]), hard = areaIndex([areas.parking ?? [], areas.plaza ?? [], cover?.areas.lot ?? [], cover?.areas.court ?? [], cover?.areas.brick ?? []]), out = [];
  for (const p of [...areas.grass ?? [], ...areas.wood ?? []]) p.forEach((r, k) => {
    let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1];
    const side = a > 0 === (k === 0) ? 1 : -1, n = r.length / 2; let run = null, last = -1; // (out of the lawn: to the right of its way round, z down)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ax = r[i * 2], az = r[i * 2 + 1], ex = r[j * 2] - ax, ez = r[j * 2 + 1] - az, L = hyp(ex, ez); if (L < 0.05) continue; const nx = (ez / L) * side, nz = (-ex / L) * side, m = Math.max(1, Math.round(L / 0.8));
      for (let t = 0; t < m; t++) {
        const x = ax + (ex * (t + 0.5)) / m, z = az + (ez * (t + 0.5)) / m, at = (s) => [ax + ex * s - (nx * wide) / 2, az + ez * s - (nz * wide) / 2];
        if (!hard(x + nx * 0.4, z + nz * 0.4) || green(x + nx * 0.4, z + nz * 0.4)) { run = null; continue; }
        if (!run) { out.push((run = at(t / m))); last = -1; } if (last === i) run.length -= 2; run.push(...at((t + 1) / m)); last = i;
      }
    }
  });
  return out.filter((q) => { let l = 0; for (let i = 2; i < q.length; i += 2) l += hyp(q[i] - q[i - 2], q[i + 1] - q[i - 1]); return l > 1.2; });
}

const FRINGE = 1.7; // m
/** Grass thins out into the bare earth under trees: a band outside the lawns, whose share of grass (across) falls from 1 to 0. */
export function lawnFringe(b, { areas = {}, cover }, y, c) {
  if (!cover) return;
  const lawns = [...areas.grass ?? [], ...areas.yard ?? [], ...cover.areas.lawn], lawn = areaIndex([lawns, areas.wood ?? [], areas.pitch ?? []]), bed = areaIndex([cover.areas.wood]), firm = areaIndex([areas.walk ?? [], areas.plaza ?? [], areas.parking ?? []]);
  for (const p of lawns) p.forEach((r, k) => {
    const n = r.length / 2, q = []; let a = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n, ex = r[j * 2] - r[i * 2], ez = r[j * 2 + 1] - r[i * 2 + 1], L = hyp(ex, ez); a += r[i * 2] * r[j * 2 + 1] - r[j * 2] * r[i * 2 + 1]; if (L > 0.02) q.push({ x: r[i * 2], z: r[i * 2 + 1], ex: ex / L, ez: ez / L, L }); }
    const side = a > 0 === (k === 0) ? 1 : -1; let last = null;
    const point = (x, z, nx, nz) => { let w = 0; while (w < FRINGE && bed(x + nx * (w + 0.35), z + nz * (w + 0.35)) && !lawn(x + nx * (w + 0.35), z + nz * (w + 0.35)) && !firm(x + nx * (w + 0.35), z + nz * (w + 0.35))) w += 0.35; return { x, z, w, nx, nz }; };
    const next = (v) => {
      if (last && Math.max(last.w, v.w) > 0.3) flat(b, [last.x, last.z, v.x, v.z, v.x + v.nx * v.w, v.z + v.nz * v.w, last.x + last.nx * last.w, last.z + last.nz * last.w], [0, 1, 0, 1, 0, 0, 0, 0], c, y);
      last = v;
    };
    for (let i = 0; i <= q.length; i++) {
      const e = q[i % q.length], o = q[(i + q.length - 1) % q.length]; let nx = (e.ez + o.ez) * side, nz = -(e.ex + o.ex) * side; const l = hyp(nx, nz) || 1, wide = Math.min(1.5, 2 / l); nx *= wide / l; nz *= wide / l; // (mitred)
      next(point(e.x, e.z, nx, nz)); if (i === q.length) break;
      const m = Math.max(1, Math.round(e.L / 2)); for (let t = 1; t < m; t++) next(point(e.x + e.ex * e.L * t / m, e.z + e.ez * e.L * t / m, e.ez * side, -e.ex * side));
    }
  });
}

/** { pieces, lines, ends } of src/drive-shape.js, and `walks`: where the sidewalk goes on over a driveway,
 *  { q: [x, z, ...], at: [along, across, ...] }. `inLot(x, z)`: on a parking lot, whose aisles have no edge. */
export function drivePlan({ data, surface }) {
  const strips = new Map(), cell = (v) => Math.floor(v / 8);
  for (const p of data.paths ?? []) if ((p.k === 'f' || p.k === 'c') && !(p.l ?? 0)) for (let i = 0; i + 3 < p.pts.length; i += 2) {
    const [ax, az, bx, bz] = p.pts.slice(i, i + 4), g = [ax, az, bx - ax, bz - az, p.w / 2];
    for (let u = cell(Math.min(ax, bx) - 2); u <= cell(Math.max(ax, bx) + 2); u++) for (let v = cell(Math.min(az, bz) - 2); v <= cell(Math.max(az, bz) + 2); v++) { const k = u * 100003 + v; if (!strips.has(k)) strips.set(k, []); strips.get(k).push(g); }
  }
  const walkAt = (x, z) => (strips.get(cell(x) * 100003 + cell(z)) ?? []).some(([ax, az, ex, ez, r]) => { const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); return hyp(ax + ex * t - x, az + ez * t - z) < r; });
  const shape = driveShape(surface.roads, surface.ways, surface.isRoad, walkAt), walks = [], near = {}, inLot = areaIndex([data.areas?.parking ?? [], data.cover?.areas?.lot ?? []]);
  for (const a of surface.aprons) {
    const r = surface.roads[a.road]; if (r.k !== 'service') continue;
    const k = surface.nearestKerb(a.x, a.z, 1, near), most = k && surface.kerbs[k.kerb].main ? WALK.main : WALK.other;
    let deep = 0; while (deep < most && !surface.isRoad(a.x + a.nx * (deep + 0.2), a.z + a.nz * (deep + 0.2))) deep += 0.2;
    if (deep < 1.2) continue;
    for (let d = 2.4; d < deep; d += 0.2) if ([-1, 1].some((s) => inLot(a.x + a.nx * d - a.nz * s * (r.w / 2 + 1), a.z + a.nz * d + a.nx * s * (r.w / 2 + 1)))) deep = d; // (beside a lot it is no deeper than the sidewalk)
    // along the driveway itself, which may meet the kerb askew
    const p = r.pts; let best = Infinity, ux = a.nx, uz = a.nz;
    for (let i = 0; i + 3 < p.length; i += 2) { const ex = p[i + 2] - p[i], ez = p[i + 3] - p[i + 1], L = hyp(ex, ez) || 1, t = Math.max(0, Math.min(1, ((a.x - p[i]) * ex + (a.z - p[i + 1]) * ez) / (L * L))), d = hyp(p[i] + ex * t - a.x, p[i + 1] + ez * t - a.z); if (d < best) { best = d; const sg = ex * a.nx + ez * a.nz < 0 ? -1 : 1; ux = (ex / L) * sg; uz = (ez / L) * sg; } }
    const c = Math.max(0.5, ux * a.nx + uz * a.nz), half = (r.w / 2 + EDGING + 0.1) / c, tx = -a.nz, tz = a.nx, P = (u, v) => [a.x + tx * u + (ux * v) / c, a.z + tz * u + (uz * v) / c];
    walks.push({ q: [...P(-half, -0.3), ...P(half, -0.3), ...P(half, deep), ...P(-half, deep)], at: [-half, -0.3, half, -0.3, half, deep, -half, deep] });
  }
  return { ...shape, walks, inLot };
}

/** In the place of the ribbons of service ways. */
export function paintDrives(b, col, y, plan) {
  for (const q of plan.pieces) flat(b, q, null, col.roadService, y);
  for (const { pts, closed } of plan.lines) {
    const n = pts.length / 2, m = closed ? n : n - 1, X = (i) => pts[2 * (((i % n) + n) % n)], Z = (i) => pts[2 * (((i % n) + n) % n) + 1];
    // the asphalt lies on the right of the line; out: the unit normal to the left, mitred
    const nor = (i) => { const dx = X(i + 1) - X(i), dz = Z(i + 1) - Z(i), l = hyp(dx, dz) || 1; return [dz / l, -dx / l]; };
    const out = []; for (let i = 0; i < n; i++) { const a = closed || i > 0 ? nor(i - 1) : nor(i), e = closed || i < n - 1 ? nor(i) : a; let x = a[0] + e[0], z = a[1] + e[1]; const l = hyp(x, z) || 1, k = 1 / Math.max(0.4, (x * a[0] + z * a[1]) / l); out.push([(x / l) * k, (z / l) * k]); }
    let run = 0;
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % n, L = hyp(X(j) - X(i), Z(j) - Z(i)), e = nor(i), s0 = run, k = Math.max(1, Math.round(L / 0.6)); run += L;
      const at = (t, w) => [X(i) + (X(j) - X(i)) * t + (out[i][0] + (out[j][0] - out[i][0]) * t) * w, Z(i) + (Z(j) - Z(i)) * t + (out[i][1] + (out[j][1] - out[i][1]) * t) * w];
      for (let a = 0, c = 0; a < k; a = c + 1) { // (as far as no lot lies beside it)
        for (c = a; c < k; c++) { const t = (c + 0.5) / k; if (plan.inLot(X(i) + (X(j) - X(i)) * t + e[0] * 0.6, Z(i) + (Z(j) - Z(i)) * t + e[1] * 0.6)) break; }
        if (c > a) flat(b, [...at(a / k, 0), ...at(c / k, 0), ...at(c / k, EDGING), ...at(a / k, EDGING)], [s0 + (L * a) / k, 0, s0 + (L * c) / k, 0, s0 + (L * c) / k, EDGING, s0 + (L * a) / k, EDGING], col.laneEdge, y);
      }
    }
  }
  for (const w of plan.walks) flat(b, w.q, w.at, col.driveWalk, y);
}

/**
 * The raised cycle tracks as they are paved: [{ pts, bikeway, brick, link, whole }], each on to where it comes down to the road
 * (surface.bikeRamps) and over the driveways between two of them (surface.bikeLinks: `link`). Where the line of a track
 * only grazes the kerb, half of it on the road for some metres, nothing is paved: a wedge of asphalt in the sidewalk is no
 * track, the riders are on the road there (src/markings.js draws them a dotted lane: `road`).
 */
export function trackRuns(surface, net) {
  const EDGE = 0.55, GRAZE = 1.8, LEAST = 15, STEP = 0.4, LAP = 0.6, out = [], road = [], ends = [];
  /** An end that comes down nowhere: the paving stops where the line begins to turn away to the street, cut square, with a stone across. */
  const square = (pts, last) => {
    const p = last ? pts : pts.reduceRight((a, _, i) => (i % 2 ? a : [...a, pts[i], pts[i + 1]]), []), n = p.length; let i = n - 2, d = 0;
    while (i > 2 && d < 9) { d += hyp(p[i] - p[i - 2], p[i + 1] - p[i - 1]); i -= 2; }
    const l = hyp(p[i + 2] - p[i], p[i + 3] - p[i + 1]) || 1, ux = (p[i + 2] - p[i]) / l, uz = (p[i + 3] - p[i + 1]) / l; let k = i;
    while (k + 3 < n && (p[k + 2] - p[k]) * ux + (p[k + 3] - p[k + 1]) * uz > 0.995 * hyp(p[k + 2] - p[k], p[k + 3] - p[k + 1])) k += 2;
    ends.push([p[k], p[k + 1], ux, uz]);
    const q = p.slice(0, k + 2); return last ? q : q.reduceRight((a, _, j) => (j % 2 ? a : [...a, q[j], q[j + 1]]), []);
  };
  const add = (pts, of, open0 = false, open1 = false) => {
    const cum = [0]; for (let i = 2; i < pts.length; i += 2) cum.push(cum[cum.length - 1] + hyp(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]));
    const L = cum[cum.length - 1], n = Math.max(1, Math.round(L / STEP)); let e = 1;
    const at = (s) => { while (e > 1 && cum[e - 1] > s) e--; while (e < cum.length - 1 && cum[e] < s) e++; const l = cum[e] - cum[e - 1] || 1, t = (s - cum[e - 1]) / l, i = 2 * e; return [pts[i - 2] + (pts[i] - pts[i - 2]) * t, pts[i - 1] + (pts[i + 1] - pts[i - 1]) * t, (pts[i] - pts[i - 2]) / l, (pts[i + 1] - pts[i - 1]) / l]; };
    const part = (a, b) => { const p = at(a), q = at(b), o = [p[0], p[1]]; for (let i = 0; i < cum.length; i++) if (cum[i] > a + 0.02 && cum[i] < b - 0.02) o.push(pts[2 * i], pts[2 * i + 1]); o.push(q[0], q[1]); return o; };
    const down = []; for (let k = 0; k <= n; k++) { const [x, z, ux, uz] = at((L * k) / n); down.push([-EDGE, EDGE].filter((r) => surface.isRoad(x - uz * r, z + ux * r)).length); }
    const bad = down.map((v) => v > 0); // (short ones are where a track goes over the kerb)
    for (let k = 0; k <= n;) { let j = k; while (j <= n && bad[j] === bad[k]) j++; if (bad[k] && ((j - k) * L) / n <= GRAZE) bad.fill(false, k, j); k = j; }
    for (let k = 0; k <= n;) { let j = k; while (j <= n && bad[j] === bad[k]) j++; const a = (L * Math.max(0, k - (k ? 0.5 : 0))) / n, b = (L * Math.min(n, j - (j <= n ? 0.5 : 0))) / n; if (!bad[k] && (b - a > LEAST || (!k && j > n))) { let p = !k && j > n ? pts : part(a, b); if (!of.link && (k || open0)) p = square(p, false); if (!of.link && (j <= n || open1)) p = square(p, true); out.push({ ...of, whole: !k && j > n && !open0 && !open1, pts: p }); } else if (b - a > 1) road.push(part(a, b)); k = j; }
  };
  for (const b of net?.bikeways ?? []) {
    if (b.kind !== 'track' || b.length < 2) continue;
    const pts = Array.from(b.pts), open = [false, false];
    for (const r of surface.bikeRamps) if (r.bikeway === b.id) { if (!r.ramp) open[r.last ? 1 : 0] = true; if (r.last) pts.push(...r.path.slice(2)); else for (let k = 2; k < r.path.length; k += 2) pts.unshift(r.path[k], r.path[k + 1]); }
    add(pts, { bikeway: b.id, brick: b.surface === 'brick', link: false }, ...open);
  }
  // (a link begins and ends a step inside the tracks it joins, so that its corners are mitred and no wedge of paving stays open there)
  const beside = (x, z, ax, az) => {
    for (const { pts: p } of out) for (const [i, j] of [[0, 2], [p.length - 2, p.length - 4]]) {
      if (hyp(p[i] - x, p[i + 1] - z) > 0.05) continue;
      const ex = p[j] - p[i], ez = p[j + 1] - p[i + 1], l = hyp(ex, ez), d = Math.min(LAP, l); if (l > 0.05 && ex * (ax - x) + ez * (az - z) < 0) return [x + (ex / l) * d, z + (ez / l) * d];
    }
    return [];
  };
  for (const pts of surface.bikeLinks.map((l) => { const p = Array.from(l.pts), n = p.length; return [...beside(...p.slice(0, 4)), ...p, ...beside(p[n - 2], p[n - 1], p[n - 4], p[n - 3])]; })) add(pts, { bikeway: -1, brick: false, link: true });
  return { runs: out, road, ends };
}

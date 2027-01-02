// The streets and the river do not end at the edge of the map: public/data/beyond.json (tools/bake_beyond.mjs) has
// what goes on. The first BAND metres of the streets and tracks outside are ways like all others in ground.json, so that the
// ground, the kerbs and the lamps run on through the edge without a seam; `out: 1` marks them. Nobody walks or drives
// there. Farther off the ground is painted (src/beyond.js).
//
//   joinWays(ground, river, json)      ground.json and river.json as parsed, or null; both are changed
import { atOnce, eachOf } from './baked.js';

export const WAYS_PATH = 'data/beyond.json';

const pairs = (p) => { const o = []; for (let i = 0; i < p.length; i += 2) o.push([p[i], p[i + 1]]); return o; };

export function joinWays(ground, river, json) {
  if (!json || ground.beyond) return;
  const B = ground.bounds, key = (x, z) => `${Math.round(x * 5)},${Math.round(z * 5)}`, starts = new Set();
  for (const { pts: p } of json.roads) for (const i of [0, p.length - 2]) starts.add(key(p[i], p[i + 1]));
  const met = (x, z) => { for (const dx of [-0.1, 0, 0.1]) for (const dz of [-0.1, 0, 0.1]) if (starts.has(key(x + dx, z + dz))) return true; return false; };
  // goes: is there more of it past its first and its last end
  for (const r of ground.roads) { const p = r.pts, n = p.length, at = (i) => p[i] < B.minX + 1 || p[i] > B.maxX - 1 || p[i + 1] < B.minZ + 1 || p[i + 1] > B.maxZ - 1; if (at(0) || at(n - 2)) r.goes = [at(0) && met(p[0], p[1]), at(n - 2) && met(p[n - 2], p[n - 1])]; }
  ground.roads.push(...json.roads);
  ground.pathsOut = json.paths ?? []; // drawn only (src/ground.js)
  // a track goes on as one with ours (pts1: the map's own line, by which src/streets/ways.js knows it)
  for (const on of json.rails ?? []) for (const r of ground.rails) {
    const p = r.pts, n = p.length, last = Math.hypot(p[n - 2] - on[0], p[n - 1] - on[1]) < 0.1; if (!last && Math.hypot(p[0] - on[0], p[1] - on[1]) > 0.1) continue;
    r.pts1 ??= p; r.pts = last ? [...p, ...on.slice(2)] : [...pairs(on.slice(2)).reverse().flat(), ...p]; break;
  }
  if (river) river.outer = json.river; // rings of [x, z, ...]: more water of the same kind (src/streets/river.js)
  ground.beyond = true;
}

/**
 * Traffic drives in and out over the edge: lanes and bicycle lanes that begin or end there go on along the outside street,
 * so that vehicles come and go some 100 m away from the nearest place where anybody can stand. raw: roadnet.json as parsed
 * (changed), before buildRoadnet(). Every distance along a lane that is counted from its start moves with it.
 */
export const joinLanes = (raw, json) => atOnce(joinSteps(raw, json));
/** The same, for inSteps() (src/baked.js). */
export function* joinSteps(raw, json) {
  if (!json || raw.beyond) return;
  raw.beyond = true;
  const hyp = Math.hypot, streets = json.roads.filter((r) => /^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|service)/.test(r.k)).map((r) => { const p = []; for (let i = 0; i < r.pts.length; i += 2) p.push([r.pts[i], r.pts[i + 1]]); return { p, w: r.w }; });
  const B = raw.bounds, out = ([x, z]) => Math.max(B.minX - x, x - B.maxX, B.minZ - z, z - B.maxZ);
  const unit = (a, b) => { const x = b[0] - a[0], z = b[1] - a[1], L = hyp(x, z) || 1; return [x / L, z / L]; };
  /** The way along a street from the point of it nearest to (x, z), within tol of it, that keeps best to the direction u: { p, s, c: cosine }. */
  const along = (x, z, u, tol, least, used) => {
    let best = null;
    for (const s of streets) {
      if (used?.has(s)) continue; let d0 = tol ?? s.w / 2 + 2.5, at = -1, q = null;
      for (let i = 0; i + 1 < s.p.length; i++) { const [a, b] = [s.p[i], s.p[i + 1]], ex = b[0] - a[0], ez = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1))), d = hyp(a[0] + ex * t - x, a[1] + ez * t - z); if (d < d0) { d0 = d; at = i; q = [a[0] + ex * t, a[1] + ez * t]; } }
      if (at < 0) continue;
      for (const p of [[q, ...s.p.slice(at + 1)], [q, ...s.p.slice(0, at + 1).toReversed()]]) { while (p.length > 1 && hyp(p[1][0] - p[0][0], p[1][1] - p[0][1]) < 0.3) p.splice(1, 1); if (p.length < 2 || out(p.at(-1)) < out(p[0]) - 1) continue; const v = unit(p[0], p[1]), c = v[0] * u[0] + v[1] * u[1]; if (c > least && c > (best?.c ?? -1)) best = { p, s, c }; }
    }
    return best;
  };
  /** The street that goes on from (x, z) in the direction u: its points from there outwards, as far as it is worth while (m). */
  const REACH = 150, onward = (x, z, u) => {
    const first = along(x, z, u, null, 0.6); if (!first) return null;
    const line = [first.p[0]], used = new Set(); let L = 0;
    for (let next = first; next && L < REACH;) {
      used.add(next.s); for (const q of next.p.slice(1)) { const e = line.at(-1), d = hyp(q[0] - e[0], q[1] - e[1]); if (L >= REACH) break; if (d > 0.2) { line.push(q); L += d; } }
      const e = line.at(-1); next = line.length > 1 ? along(e[0], e[1], unit(line.at(-2), e), 1.2, L > 70 ? 0.8 : -0.2, used) : null; // (round a corner only when it was short)
    }
    return line.length > 1 ? { line, w: first.s.w } : null;
  };
  /** A lane's points past its end p[n - 1], coming from p[n - 2]: beside the street's middle by as much as the lane is at the edge. */
  const past = (a, b) => {
    const u = unit(a, b), on = onward(b[0], b[1], u); if (!on) return [];
    const { line } = on, v = unit(line[0], line[1]), side = Math.max(-on.w / 2 + 0.6, Math.min(on.w / 2 - 0.6, -(b[0] - line[0][0]) * v[1] + (b[1] - line[0][1]) * v[0])), pts = [];
    line.forEach((q, i) => {
      const e = i ? unit(line[i - 1], q) : null, f = i < line.length - 1 ? unit(q, line[i + 1]) : null, d = e && f ? unit([0, 0], [e[0] + f[0], e[1] + f[1]]) : e ?? f, k = side / Math.max(0.5, f ? d[0] * f[0] + d[1] * f[1] : 1), r = [q[0] - d[1] * k, q[1] + d[0] * k];
      const was = pts.at(-1) ?? b; if ((r[0] - was[0]) * d[0] + (r[1] - was[1]) * d[1] > 1.5) pts.push(r);
    });
    return pts;
  };
  const grow = (p, atStart) => { // -> m added
    const n = p.length, add = atStart ? past([p[2], p[3]], [p[0], p[1]]) : past([p[n - 4], p[n - 3]], [p[n - 2], p[n - 1]]); if (!add.length) return 0;
    let L = 0, q = atStart ? [p[0], p[1]] : [p[n - 2], p[n - 1]]; for (const r of add) { L += hyp(r[0] - q[0], r[1] - q[1]); q = r; }
    if (atStart) p.unshift(...add.toReversed().flat()); else p.push(...add.flat());
    return L;
  };
  const moved = new Float64Array(raw.lanes.length); let n = 0;
  const go = (l, i) => {
    if (l.k) return;
    if (raw.nodes[l.t].k === 3 && !l.n.length) { const m = grow(l.p, false); if (m) { l.past = m; n++; } }
    if (raw.nodes[l.f].k !== 3) return;
    const m = moved[i] = grow(l.p, true); if (!m) return; n++; l.past = (l.past ?? 0) + m; // (metres outside the map)
    if (l.st) l.st[0] += m;
    if (l.u) for (let k = 0; k < l.u.length; k++) l.u[k] += m;
  };
  yield* eachOf(raw.lanes, 16, go);
  const shift = (list) => { for (const e of list ?? []) e[1] += moved[e[0]]; };
  for (const b of raw.bikeways) {
    yield;
    shift(b.x); shift(b.e);
    if (b.snk) grow(b.p, false);
    if (b.src) { const m = grow(b.p, true); if (m && b.st) b.st[0] += m; }
  }
  for (const r of raw.busRoutes) shift(r.s);
  for (const q of raw.parking ?? []) { q.s0 += moved[q.lane]; q.s1 += moved[q.lane]; }
  shift(raw.marks?.bays);
  return n;
}

// Outlines as somebody would lay them out: long even edges along the walls and ways beside them, no steps between two
// pieces of one edge, no splinters, and the corners of lawns and beds rounded. For tools/bake_cover.mjs.
import { areaOf } from './grid.mjs';

const hyp = Math.hypot, TURN = 0.21, JOG = 1.35, SHORT = 1.7, MOVED = 2.2; // rad; m: steps, edges and moves of a corner up to this size
const wrap = (a) => a - 2 * Math.PI * Math.floor(a / (2 * Math.PI) + 0.5);
const off = (e, x, z) => Math.abs((x - e.x) * Math.sin(e.dir) - (z - e.z) * Math.cos(e.dir));
const cross = (e, f) => { const ex = Math.cos(e.dir), ez = Math.sin(e.dir), fx = Math.cos(f.dir), fz = Math.sin(f.dir), det = ex * fz - ez * fx; if (Math.abs(det) < 0.2) return null; const t = ((f.x - e.x) * fz - (f.z - e.z) * fx) / det; return [e.x + ex * t, e.z + ez * t]; };

/** ring: [x, z, ...]; wayAt(x, z, dir): the way of the wall or street beside it, or null; hidden(x, z): under something else. */
export function tidy(ring, { wayAt, hidden, round = 0 }) {
  const n = ring.length / 2; if (n < 4) return ring;
  let E = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, ax = ring[i * 2], az = ring[i * 2 + 1], bx = ring[j * 2], bz = ring[j * 2 + 1], L = hyp(bx - ax, bz - az); if (L < 1e-3) continue;
    const x = (ax + bx) / 2, z = (az + bz) / 2, dir = Math.atan2(bz - az, bx - ax), to = L > 2.2 ? wayAt(x, z, dir) : null;
    E.push({ x, z, dir: to ?? dir, L, set: to !== null, a: [ax, az], b: [bx, bz] });
  }
  const join = (e, f) => { const w = e.L + f.L, main = e.set === f.set ? (e.L > f.L ? e : f) : e.set ? e : f; return { x: (e.x * e.L + f.x * f.L) / w, z: (e.z * e.L + f.z * f.L) / w, dir: main.set ? main.dir : e.dir + (wrap(f.dir - e.dir) * f.L) / w, L: w, set: main.set, a: e.a, b: f.b }; };
  for (let again = true; again && E.length > 4;) {
    again = false;
    for (let i = 0; i < E.length && E.length > 4; i++) {
      const j = (i + 1) % E.length, k = (i + 2) % E.length, e = E[i], f = E[j], g = E[k];
      if (Math.abs(wrap(f.dir - e.dir)) < TURN && off(e.L > f.L ? e : f, e.L > f.L ? f.x : e.x, e.L > f.L ? f.z : e.z) < JOG) { E[i] = join(e, f); E.splice(j, 1); again = true; break; }
      if (f.L > SHORT || (f.set && f.L > 1.3 * SHORT)) continue;
      if (Math.abs(wrap(g.dir - e.dir)) < TURN) { if (off(e.L > g.L ? e : g, e.L > g.L ? g.x : e.x, e.L > g.L ? g.z : e.z) < JOG) { E[i] = join(e, g); E = E.filter((q) => q !== f && q !== g); again = true; break; } continue; }
      const p = cross(e, g); if (p && hyp(p[0] - f.x, p[1] - f.z) < MOVED) { e.b = f.b; E.splice(j, 1); again = true; break; }
    }
  }
  const P = [];
  for (let i = 0; i < E.length; i++) {
    const e = E[(i + E.length - 1) % E.length], f = E[i], x = (e.b[0] + f.a[0]) / 2, z = (e.b[1] + f.a[1]) / 2, p = cross(e, f); if (p && hyp(p[0] - x, p[1] - z) < MOVED) { P.push(p); continue; }
    const on = (q) => { const c = Math.cos(q.dir), s = Math.sin(q.dir), t = (x - q.x) * c + (z - q.z) * s; return [q.x + c * t, q.z + s * t]; }, a = on(e), b = on(f);
    if (hyp(a[0] - b[0], a[1] - b[1]) < 0.4) P.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); else P.push(a, b);
  }
  const even = P.flat(), was = areaOf(ring), now = areaOf(even); if (P.length < 3 || now * was <= 0 || Math.abs(now - was) > 6 + 0.2 * Math.abs(was) || crossed(P)) return ring;
  if (!round) return even;
  const out = [];
  for (let i = 0; i < P.length; i++) {
    const [ax, az] = P[(i + P.length - 1) % P.length], [x, z] = P[i], [bx, bz] = P[(i + 1) % P.length], L = hyp(ax - x, az - z) || 1, M = hyp(bx - x, bz - z) || 1, ux = (ax - x) / L, uz = (az - z) / L, vx = (bx - x) / M, vz = (bz - z) / M;
    const turn = Math.PI - Math.acos(Math.max(-1, Math.min(1, ux * vx + uz * vz))), leg = Math.min(round * Math.tan(Math.min(1.25, turn / 2)), 0.46 * L, 0.46 * M);
    if (turn < 0.3 || leg < 0.15 || hidden(x, z)) { out.push(x, z); continue; }
    const m = Math.max(2, Math.ceil(turn / 0.5)); for (let k = 0; k <= m; k++) { const t = k / m, p = (1 - t) * (1 - t), q = 2 * t * (1 - t), r = t * t; out.push(p * (x + ux * leg) + q * x + r * (x + vx * leg), p * (z + uz * leg) + q * z + r * (z + vz * leg)); }
  }
  return out;
}
/** Does the ring cut itself? */
function crossed(P) {
  const n = P.length, side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue; const a = P[i], b = P[(i + 1) % n], c = P[j], d = P[(j + 1) % n]; if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true; }
  return false;
}

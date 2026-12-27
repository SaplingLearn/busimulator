// The mesh tools the vehicle models are made with (src/vehicle-bodies.js). Pure geometry, run once
// at load: smooth shells lofted between a few curves, cut up in side, front, rear and top view so
// that windows, lamps, wheel arches and shut lines lie IN the curved skin instead of on it.
//
// Frame: front toward -z, right +x, ground y = 0. `u` = -z is metres forward.
// A face is { v: [vertex, ...], m: material } with 3 or more vertices, convex seen from outside, counter-
// clockwise. A vertex is [x, y, z, nx, ny, nz, s, t]: s and t are the metres along the shell's outline
// from its front centre and from its rear centre, which is how a lamp wraps round a corner.
// A material is one of MAT below (src/vehicles.js draws them; two bytes each in the vertex data).

/** A smooth curve through [[x, y], ...] (x rising) that never overshoots; flat beyond its ends. */
export function curve(pts) {
  const n = pts.length;
  if (n === 1) return () => pts[0][1];
  const d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  return (x) => {
    if (x <= pts[0][0]) return pts[0][1];
    if (x >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0; while (x > pts[i + 1][0]) i++;
    const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * pts[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * pts[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** How a face is seen in 2D. */
export const VIEW = {
  side: (v) => [-v[2], v[1]], front: (v) => [v[0], v[1]], top: (v) => [v[0], -v[2]],
  arcF: (v) => [v[6], v[1]], arcR: (v) => [v[7], v[1]],
};

const area2 = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a; };
const mix = (a, b, t) => { const o = new Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] + (b[i] - a[i]) * t; return o; };

/** Split a convex list of vertices by the line through a and b: [left of it, right of it]. */
function split(vs, view, a, b) {
  const ex = b[0] - a[0], ey = b[1] - a[1], L = Math.hypot(ex, ey) || 1, EPS = 2e-5;
  const d = vs.map((v) => { const p = view(v); return (ex * (p[1] - a[1]) - ey * (p[0] - a[0])) / L; });
  if (d.every((x) => x >= -EPS)) return [vs, null];
  if (d.every((x) => x <= EPS)) return [null, vs];
  const l = [], r = [];
  for (let i = 0; i < vs.length; i++) {
    const j = (i + 1) % vs.length;
    if (d[i] >= -EPS) l.push(vs[i]);
    if (d[i] <= EPS) r.push(vs[i]);
    if ((d[i] > EPS && d[j] < -EPS) || (d[i] < -EPS && d[j] > EPS)) { const m = mix(vs[i], vs[j], d[i] / (d[i] - d[j])); l.push(m); r.push(m); }
  }
  return [l.length > 2 ? l : null, r.length > 2 ? r : null];
}

/**
 * Cut the convex polygon `poly` (2D, in `view`) out of the faces that `pick` lets through. The part
 * inside gets material `m`, or goes to `into` (an array) when given, or is dropped (m = null).
 * Returns the new list of faces.
 */
export function cut(faces, view, poly, m, { pick = null, into = null } = {}) {
  const P = area2(poly) < 0 ? [...poly].reverse() : poly, out = [];
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, y] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  for (const f of faces) {
    if (pick && !pick(f)) { out.push(f); continue; }
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const v of f.v) { const q = view(v); a0 = Math.min(a0, q[0]); a1 = Math.max(a1, q[0]); b0 = Math.min(b0, q[1]); b1 = Math.max(b1, q[1]); }
    if (a1 <= x0 || a0 >= x1 || b1 <= y0 || b0 >= y1) { out.push(f); continue; }
    let rest = f.v; const off = [];
    for (let i = 0; i < P.length && rest; i++) {
      const [l, r] = split(rest, view, P[i], P[(i + 1) % P.length]);
      if (r) off.push(r);
      rest = l;
    }
    if (!rest) { out.push(f); continue; }
    const id = f.id ?? { }; // (which whole face it was: see mend)
    for (const v of off) out.push({ v, m: f.m, id });
    if (into) into.push({ v: rest, m: m ?? f.m }); else if (m) out.push({ v: rest, m, id });
  }
  return out;
}
/** A line of `width` along [[a, b], ...] cut into the faces (shut lines, seams). */
export function cutLine(faces, view, pts, width, m, opt) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (-(b[1] - a[1]) / L) * width / 2, ny = ((b[0] - a[0]) / L) * width / 2;
    faces = cut(faces, view, [[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]], m, opt);
  }
  return faces;
}
/**
 * A shut line: a strip of `width` along pts whose corners know how far they lie from its middle (v[8]: -1 .. 1), so
 * that src/vehicle-paint.js can draw two rounded edges and the gap between them in the one strip. Corners are mitred.
 * of(material) gives the material of the strip where it crosses that one, or null: leave it.
 */
export function cutSeam(faces, view, pts, width, of, { pick = null } = {}) {
  const n = pts.length, w = width / 2, dir = [], off = [];
  for (let i = 0; i + 1 < n; i++) { const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], L = Math.hypot(dx, dy) || 1; dir.push([dx / L, dy / L]); }
  for (let i = 0; i < n; i++) {
    const p = dir[Math.max(0, i - 1)], q = dir[Math.min(n - 2, i)], k = Math.max(0.5, 1 + p[0] * q[0] + p[1] * q[1]);
    off.push([(-(p[1] + q[1]) / k) * w, ((p[0] + q[0]) / k) * w]);
  }
  for (let i = 0; i + 1 < n; i++) {
    const [a, b] = [pts[i], pts[i + 1]], [o, r] = [off[i], off[i + 1]], d = dir[i], into = [];
    faces = cut(faces, view, [[a[0] - o[0], a[1] - o[1]], [b[0] - r[0], b[1] - r[1]], [b[0] + r[0], b[1] + r[1]], [a[0] + o[0], a[1] + o[1]]], null, { pick: (f) => of(f.m) && (!pick || pick(f)), into });
    for (const f of into) faces.push({ v: f.v.map((v) => { const q = view(v), c = v.slice(0, 8); c.push(clamp((d[0] * (q[1] - a[1]) - d[1] * (q[0] - a[0])) / w, -1, 1), 0); return c; }), m: of(f.m) });
  }
  return faces;
}
/** The convex quad p ([inner low, outer low, outer high, inner high]) or the polygon `poly` inside it cut out as m; its corners know their place in p (v[8], v[9]: 0 .. 1). */
export function cutPatch(faces, view, p, m, { pick = null, poly = p } = {}) {
  const into = [], at = (x, y) => {
    let s = 0.5, t = 0.5;
    for (let k = 0; k < 6; k++) {
      const x0 = lerp(p[0][0], p[3][0], t), x1 = lerp(p[1][0], p[2][0], t); s = clamp((x - x0) / (x1 - x0 || 1), 0, 1);
      const y0 = lerp(p[0][1], p[1][1], s), y1 = lerp(p[3][1], p[2][1], s); t = clamp((y - y0) / (y1 - y0 || 1), 0, 1);
    }
    return [s, t];
  };
  faces = cut(faces, view, poly, null, { pick, into });
  for (const f of into) faces.push({ v: f.v.map((v) => { const q = view(v); return [...v.slice(0, 8), ...at(q[0], q[1])]; }), m });
  return faces;
}
/** The strip round a wheel's opening (arch), cut into the faces once the opening is out: v[8] runs from -1 at the opening to 0 (an edge that rolls inward). */
export function cutRing(faces, view, c, r0, r1, n, of, { pick = null } = {}) {
  const into = [];
  faces = cut(faces, view, arch(c[0], c[1], r1, n), null, { pick: (f) => of(f.m) && (!pick || pick(f)), into });
  const seg = Math.PI / n, far = (x, y) => { if (y <= 0) return Math.abs(x); const a = Math.atan2(y, x), k = Math.min(n - 1, Math.floor(a / seg)); return Math.hypot(x, y) * Math.cos(a - (k + 0.5) * seg) / Math.cos(seg / 2); };
  for (const f of into) faces.push({ v: f.v.map((v) => { const q = view(v); return [...v.slice(0, 8), clamp((far(q[0] - c[0], q[1] - c[1]) - r1) / (r1 - r0), -1, 0), 1]; }), m: of(f.m) });
  return faces;
}
/** Every cut divides whole faces along its lines; the pieces of one face that are still of one material, and convex together, become one again. */
export function mend(faces) {
  const groups = new Map(), out = [];
  for (const f of faces) {
    if (!f.id || f.v[0].length > 8) { out.push(f); continue; }
    let g = groups.get(f.id); if (!g) groups.set(f.id, g = new Map());
    if (g.has(f.m)) g.get(f.m).push(f.v); else g.set(f.m, [f.v]);
  }
  const same = (a, b) => Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6 && Math.abs(a[2] - b[2]) < 1e-6;
  const join = (P, Q) => {
    for (let i = 0; i < P.length; i++) for (let j = 0; j < Q.length; j++) {
      const a = P[i], b = P[(i + 1) % P.length], c = Q[j], d = Q[(j + 1) % Q.length]; if (!same(a, d) || !same(b, c)) continue;
      const o = []; for (let k = 1; k <= P.length; k++) o.push(P[(i + k) % P.length]); for (let k = 2; k < Q.length; k++) o.push(Q[(j + k) % Q.length]);
      // corners that are none any more go; a hollow one forbids it
      const n = faceNormal(o), L = Math.hypot(...n) || 1, keep = [];
      for (let k = 0; k < o.length; k++) {
        const p = keep.length ? keep[keep.length - 1] : o[o.length - 1], q = o[k], r = o[(k + 1) % o.length], e = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], f = [r[0] - q[0], r[1] - q[1], r[2] - q[2]], l = Math.hypot(...e) * Math.hypot(...f) || 1;
        const s = ((e[1] * f[2] - e[2] * f[1]) * n[0] + (e[2] * f[0] - e[0] * f[2]) * n[1] + (e[0] * f[1] - e[1] * f[0]) * n[2]) / L / l;
        if (s < -2e-3) return null;
        const bend = Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]) / l;
        if (bend > 2e-3) keep.push(q);
      }
      return keep.length > 2 ? keep : null;
    }
    return null;
  };
  for (const g of groups.values()) for (const [m, l] of g) {
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const o = join(l[i], l[j]); if (o) { l[i] = o; l.splice(j, 1); i = -1; break; } }
    for (const v of l) out.push({ v, m });
  }
  return out;
}
/** Clip a convex 2D polygon to a <= x <= b. */
export function clipX(poly, a, b) {
  const V = (p) => p;
  let p = split(poly, V, [a, 1], [a, 0])[0]; if (!p) return null;
  p = split(p, V, [b, 0], [b, 1])[0];
  return p;
}
export const circle = (cx, cy, r, n = 12, a0 = 0, ry = r) => Array.from({ length: n }, (_, k) => [cx + r * Math.cos(a0 + (k / n) * 2 * Math.PI), cy + ry * Math.sin(a0 + (k / n) * 2 * Math.PI)]);
/** A wheel's opening: half a circle, and straight down from the hub's height. */
export const arch = (cx, cy, r, n = 14) => [[cx - r, cy - 1], [cx + r, cy - 1], ...Array.from({ length: n + 1 }, (_, k) => [cx + r * Math.cos((k / n) * Math.PI), cy + r * Math.sin((k / n) * Math.PI)])];
export const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** Grow (d > 0) or shrink a convex polygon about its edges. */
export function inset(poly, d) {
  const P = area2(poly) < 0 ? [...poly].reverse() : poly, n = P.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n];
    const e1 = [b[0] - a[0], b[1] - a[1]], e2 = [c[0] - b[0], c[1] - b[1]], l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
    const n1 = [e1[1] / l1, -e1[0] / l1], n2 = [e2[1] / l2, -e2[0] / l2], k = Math.max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    out.push([b[0] + (d * (n1[0] + n2[0])) / k, b[1] + (d * (n1[1] + n2[1])) / k]);
  }
  return out;
}

const faceNormal = (v) => {
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < v.length; i++) { const a = v[i], b = v[(i + 1) % v.length]; x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]); }
  return [x / 2, y / 2, z / 2];
};
export { faceNormal };

/** A grid of points (rows of columns, [x, y, z, s, t]) with smooth normals. `out(p)` is the rough outward direction. */
export function grid(P, m, out, { mirror = false } = {}) {
  const R = P.length, C = P[0].length, N = P.map((r) => r.map(() => [0, 0, 0])), quads = [];
  for (let r = 0; r + 1 < R; r++) for (let c = 0; c + 1 < C; c++) {
    let q = [[r, c], [r, c + 1], [r + 1, c + 1], [r + 1, c]];
    q = q.filter(([i, j], k) => { const [a, b] = q[(k + 1) % 4]; const A = P[i][j], B = P[a][b]; return Math.abs(A[0] - B[0]) + Math.abs(A[1] - B[1]) + Math.abs(A[2] - B[2]) > 1e-5; });
    if (q.length < 3) continue;
    let n = faceNormal(q.map(([i, j]) => P[i][j]));
    if (Math.hypot(...n) < 1e-9) continue;
    const o = out(P[r][c], P[r + 1][c + 1]);
    if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0) { q.reverse(); n = n.map((x) => -x); }
    for (const [i, j] of q) for (let k = 0; k < 3; k++) N[i][j][k] += n[k];
    quads.push(q);
  }
  // points in the same place (a pole, a closed ring) share their normal
  const at = new Map();
  const key = (p) => `${Math.round(p[0] * 2e4)},${Math.round(p[1] * 2e4)},${Math.round(p[2] * 2e4)}`;
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const k = key(P[r][c]), e = at.get(k); if (e) for (let i = 0; i < 3; i++) e[i] += N[r][c][i]; else at.set(k, [...N[r][c]]); }
  const V = P.map((row) => row.map((p) => {
    const n = [...at.get(key(p))]; if (mirror && Math.abs(p[0]) < 1e-6) n[0] = 0;
    const L = Math.hypot(...n) || 1; return [p[0], p[1], p[2], n[0] / L, n[1] / L, n[2] / L, p[3] ?? 9, p[4] ?? 9];
  }));
  return quads.map((q) => ({ v: q.map(([i, j]) => V[i][j]), m }));
}

/**
 * The right half (x >= 0) of a smooth shell: a rounded outline in plan that changes with height, a
 * rounded top edge and a crowned lid.
 *   F(v), R(v)     u of the front and rear centre at height share v (0 bottom .. 1 top edge)
 *   w(u, v)        half width
 *   y0(u), y1(u)   bottom and top edge
 *   bow, corner    [front, rear]: how far the ends sweep back by the corner; [q0, depth] of the corner
 *   rr, crown(u)   radius of the top edge, height of the lid over it at the centre line
 *   n: { f, c, s: [u...], v: [...], r, lid: [..] }   columns: front, corner; stations along the side; rows
 *   bump(u, y, side) -> metres outward (wheel arch flares)
 */
export function shell(o, m, lidM = m) {
  const { n } = o, cols = [];
  for (let k = 0; k <= n.f; k++) cols.push(['e', 0, k / n.f]);
  for (let k = 1; k <= n.c; k++) cols.push(['c', 0, k / n.c]);
  for (const u of n.s) cols.push(['s', 0, u]);
  for (let k = n.c; k >= 1; k--) cols.push(['c', 1, k / n.c]);
  for (let k = n.f; k >= 0; k--) cols.push(['e', 1, k / n.f]);
  const sideEnds = (v) => [o.F(v) - o.bow[0] - o.corner[0][1], o.R(v) + o.bow[1] + o.corner[1][1]];
  const mid = sideEnds(0.5);
  const at = (col, v) => { // [x, u, nx, nu] on the outline
    const [k, e, q] = col;
    if (k === 's') {
      const [a, b] = sideEnds(v), u = lerp(a, b, (mid[0] - q) / (mid[0] - mid[1]));
      return [o.w(u, v), u, 1, 0];
    }
    const s = e ? -1 : 1, c = e ? o.R(v) : o.F(v), [q0, dep] = o.corner[e];
    const qx = k === 'e' ? q * q0 : q0 + (1 - q0) * Math.sin(q * Math.PI / 2);
    const u = c - s * (o.bow[e] * qx * qx + (k === 'c' ? dep * (1 - Math.cos(q * Math.PI / 2)) : 0));
    const a = k === 'c' ? q * Math.PI / 2 : 0;
    return [qx * o.w(u, v), u, Math.sin(a), s * Math.cos(a)];
  };
  const base = cols.map((c) => at(c, 0.4)), arc = [0];
  for (let i = 1; i < base.length; i++) arc.push(arc[i - 1] + Math.hypot(base[i][0] - base[i - 1][0], base[i][1] - base[i - 1][1]));
  const total = arc[arc.length - 1], rows = [];
  const put = (v, dv, ins) => rows.push(cols.map((c, i) => {
    const p = at(c, v), y0 = o.y0(p[1]), y1 = o.y1(p[1]), y = dv === null ? lerp(y0, y1 - o.rr, v) : y1 - o.rr + dv;
    const d = (o.ins ? o.ins(c[0] === 's' ? 2 : c[1], c[0] === 'c' ? c[2] : c[0] === 's' ? 1 : 0, y, v) : 0) + ins;
    const b = o.bump ? o.bump(p[1], y) * p[2] : 0;
    return [Math.max(0, p[0] - d * p[2] + b), y, -(p[1] - d * p[3]), arc[i], total - arc[i]];
  }));
  for (const v of n.v) put(v, null, 0);
  for (let k = 1; k <= n.r; k++) { const a = (k / n.r) * Math.PI / 2; put(1, o.rr * Math.sin(a), o.rr * (1 - Math.cos(a))); }
  // the lid: from the edge to the centre line; the ends' columns fan out along it
  const edge = rows[rows.length - 1], uF = -edge[0][2], uR = -edge[edge.length - 1][2];
  const cu = edge.map((p, i) => { const [k, e, q] = cols[i], u = -p[2]; return k === 's' ? u : e ? uR + (u - uR) * (k === 'c' ? 1 : 0.6 * q) : uF - (uF - u) * (k === 'c' ? 1 : 0.6 * q); });
  // (one height for each place, whichever column it belongs to: no fold where the columns crowd together)
  const wide = (u) => { let i = 1; while (i < edge.length - 1 && -edge[i][2] > u) i++; const a = edge[i - 1], b = edge[i], d = a[2] - b[2]; return Math.max(0.06, Math.abs(d) < 1e-6 ? b[0] : lerp(b[0], a[0], clamp((-b[2] - u) / d, 0, 1))); };
  const top = (x, u) => o.y1(u) + o.crown(u) * (1 - Math.min(1, x / wide(u)) ** 2) * smooth(-0.05, 0.6, Math.min(uF - u, u - uR));
  for (const t of n.lid) rows.push(edge.map((p, i) => { const x = p[0] * (1 - t), u = lerp(-p[2], cu[i], t); return [x, top(x, u), -u, 99, 99]; }));
  const nSide = n.v.length + n.r;
  const f = grid(rows, m, (a, b) => { const y = (a[1] + b[1]) / 2; void y; const u = -(a[2] + b[2]) / 2, uc = clamp(u, uR + 0.4, uF - 0.4); return [(a[0] + b[0]) / 2 * (Math.abs(u - uc) < 1e-6 ? 1 : 0.6), Math.abs(a[3]) > 90 || Math.abs(b[3]) > 90 ? 5 : 0.05, -(u - uc) * 3]; }, { mirror: true });
  for (const q of f) for (const v of q.v) if (v[6] > 90) { // the lid's normals from its height, not from the slivers it is made of
    const x = v[0], u = -v[2], e = 0.03, dx = x < 1e-4 ? 0 : (top(x + e, u) - top(Math.max(0, x - e), u)) / (x + e - Math.max(0, x - e)), du = (top(x, u + e) - top(x, u - e)) / (2 * e), L = Math.hypot(dx, 1, du);
    v[3] = -dx / L; v[4] = 1 / L; v[5] = du / L;
  }
  if (lidM !== m) for (const q of f) if (q.v.some((v) => v[6] > 90)) q.m = lidM;
  void nSide;
  return f;
}

/** x (or z) of the skin at a point of the side (front / rear) view, with the normal; null when off it. */
export function probe(faces, view, a, b, pick = null) {
  let best = null, bd = 1e9;
  for (const f of faces) {
    if (pick && !pick(f)) continue;
    for (let i = 1; i + 1 < f.v.length; i++) {
      const A = view(f.v[0]), B = view(f.v[i]), C = view(f.v[i + 1]);
      const d = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
      if (Math.abs(d) < 1e-10) continue;
      const s = ((a - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (b - A[1])) / d, t = ((B[0] - A[0]) * (b - A[1]) - (a - A[0]) * (B[1] - A[1])) / d;
      const e = Math.max(-s, -t, s + t - 1);
      if (e < bd) { bd = e; const S = clamp(s, 0, 1), T = clamp(t, 0, 1 - S); best = f.v[0].map((v, k) => v + (f.v[i][k] - v) * S + (f.v[i + 1][k] - v) * T); }
      if (e <= 1e-6) return best;
    }
  }
  return bd < 0.05 ? best : null;
}

export const mirrorX = (faces) => faces.map((f) => ({ v: f.v.map((v) => { const w = [...v]; w[0] = -v[0]; w[3] = -v[3]; return w; }).reverse(), m: f.m }));
/** The same skin seen from inside, moved in by d. */
export const inside = (faces, m, d = 0.012) => faces.map((f) => ({ v: f.v.map((v) => [v[0] - v[3] * d, v[1] - v[4] * d, v[2] - v[5] * d, -v[3], -v[4], -v[5], v[6], v[7]]).reverse(), m }));
export const move = (faces, dx, dy, dz) => faces.map((f) => ({ v: f.v.map((v) => { const w = [...v]; w[0] += dx; w[1] += dy; w[2] += dz; return w; }), m: f.m }));
/** Rotate about an axis ('x' | 'y' | 'z') through c. */
export function turn(faces, axis, a, c = [0, 0, 0]) {
  const C = Math.cos(a), S = Math.sin(a), [i, j] = axis === 'x' ? [1, 2] : axis === 'y' ? [2, 0] : [0, 1];
  return faces.map((f) => ({ v: f.v.map((v) => {
    const w = [...v], p = v[i] - c[i], q = v[j] - c[j]; w[i] = c[i] + p * C - q * S; w[j] = c[j] + p * S + q * C;
    w[3 + i] = v[3 + i] * C - v[3 + j] * S; w[3 + j] = v[3 + i] * S + v[3 + j] * C; return w;
  }), m: f.m }));
}

/** Flat polygon in space (3D points, counter-clockwise seen from the front). */
export function flat(pts, m, normal = null) {
  const n = normal ?? faceNormal(pts), L = Math.hypot(...n) || 1;
  return [{ v: pts.map((p) => [p[0], p[1], p[2], n[0] / L, n[1] / L, n[2] / L, 9, 9]), m }];
}
/** Box; `skip` names faces left out: any of '+x -x +y -y +z -z'. */
export function box(cx, cy, cz, sx, sy, sz, m, skip = '') {
  const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2, o = [];
  const F = { '+x': [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], '-x': [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], '+y': [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], '-y': [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], '+z': [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], '-z': [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]] };
  for (const k in F) if (!skip.includes(k)) o.push(...flat(F[k], m));
  return o;
}
/** A rounded lump: between a ball (p = 2) and a box (p large). */
export function blob(cx, cy, cz, sx, sy, sz, m, { p = 3, nu = 8, nv = 5 } = {}) {
  const f = (t) => Math.sign(t) * Math.abs(t) ** (2 / p), P = [];
  for (let i = 0; i <= nv; i++) {
    const a = -Math.PI / 2 + (i / nv) * Math.PI, row = [];
    for (let k = 0; k <= nu; k++) { const b = (k / nu) * 2 * Math.PI + Math.PI / nu; row.push([cx + sx / 2 * f(Math.cos(a)) * f(Math.cos(b)), cy + sy / 2 * f(Math.sin(a)), cz + sz / 2 * f(Math.cos(a)) * f(Math.sin(b))]); }
    P.push(row);
  }
  return grid(P, m, (a, b) => [(a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy, (a[2] + b[2]) / 2 - cz].map((v, i) => v / [sx, sy, sz][i]));
}
/** A tube along 3D points. */
export function tube(pts, r, m, n = 6, caps = true) {
  const P = [];
  let up = [0, 1, 0];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (a) => { const L = Math.hypot(...a) || 1; return a.map((x) => x / L); };
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    if (Math.abs(d[1]) > 0.9 && i === 0) up = [0, 0, 1];
    const e1 = norm(cross(d, up)), e2 = cross(e1, d); up = e2;
    P.push(Array.from({ length: n + 1 }, (_, k) => { const t = (k / n) * 2 * Math.PI; return [0, 1, 2].map((q) => p[q] + r * (Math.cos(t) * e1[q] + Math.sin(t) * e2[q])); }));
  });
  const mid = (a, b, i) => (a[i] + b[i]) / 2;
  const f = [];
  for (let i = 0; i + 1 < P.length; i++) f.push(...grid([P[i], P[i + 1]], m, (a, b) => [0, 1, 2].map((q) => mid(a, b, q) - (pts[i][q] + pts[i + 1][q]) / 2)));
  if (caps) { const A = P[0].slice(0, n), B = P[P.length - 1].slice(0, n); const d0 = pts[0].map((v, q) => v - pts[1][q]), k = pts.length - 1, d1 = pts[k].map((v, q) => v - pts[k - 1][q]);
    for (const [ring, d] of [[A, d0], [B, d1]]) { const nn = faceNormal(ring); const w = nn[0] * d[0] + nn[1] * d[1] + nn[2] * d[2] < 0 ? [...ring].reverse() : ring; f.push(...flat(w, m)); } }
  return f;
}
/** Turn a profile [[radius, x], ...] about the x axis through (0, cy, cz); outward = the profile's left. */
export function lathe(prof, cy, cz, n, m, { a0 = 0, a1 = 2 * Math.PI } = {}) {
  const f = [];
  // one strip per profile piece keeps rims crisp; pieces that share a flag `true` in [2] are smoothed together
  let run = [prof[0]];
  const flush = () => { if (run.length > 1) f.push(...grid(run.map(([r, x]) => Array.from({ length: n + 1 }, (_, k) => { const a = a0 + ((a1 - a0) * k) / n; return [x, cy + r * Math.sin(a), cz + r * Math.cos(a)]; })), typeof m === 'function' ? m(run) : run[1][3] ?? m, (a, b) => {
    const i = run.findIndex(([r, x], j) => j + 1 < run.length && Math.abs(Math.hypot(a[1] - cy, a[2] - cz) - r) < 1e-6 && Math.abs(a[0] - x) < 1e-6), p = run[Math.max(0, i)], q = run[Math.max(0, i) + 1];
    const dr = q[0] - p[0], dx = q[1] - p[1], my = (a[1] + b[1]) / 2 - cy, mz = (a[2] + b[2]) / 2 - cz, L = Math.hypot(my, mz) || 1; // normal = (dr, -dx) turned: x = dr, r = -dx
    return [dr, (-dx * my) / L, (-dx * mz) / L];
  })); };
  for (let i = 1; i < prof.length; i++) { run.push(prof[i]); if (!prof[i][2]) { flush(); run = [prof[i]]; } }
  flush();
  return f;
}
export const triangles = (faces) => faces.reduce((a, f) => a + f.v.length - 2, 0);

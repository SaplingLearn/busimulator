// The street kit: shapes for the parts in tools/streets/parts. docs/streets/KIT.md explains and shows them.
//
// `o` is what out.at() / out.stand() hand to their callback. Metres; +x along the kerb, +y up, +z away from
// the road (the front). Materials by name (src/street-materials.js). Every shape stands on y = 0 with its
// middle at x = z = 0 unless it says otherwise, and takes at: [x, y, z] and turn: [about x, y, z] (radians)
// to go elsewhere. Undersides that nobody sees are left out. Triangles in [brackets].

/** Heights of things that lie in the paving, above it. Two pieces that overlap never share one. */
export const LAY = { sheet: 0.004, ring: 0.007, lid: 0.010, relief: 0.013, most: 0.020 };

const TAU = Math.PI * 2;
/** n points round a circle in the level plane, counter-clockwise seen from above: [x, z]. */
export const circle = (r, n, turn = 0) => Array.from({ length: n }, (_, i) => { const a = turn + (i / n) * TAU; return [r * Math.cos(a), -r * Math.sin(a)]; });
/** How many sides a round thing of radius r needs to look round within arm's reach. */
export const sides = (r) => (r < 0.012 ? 5 : r < 0.035 ? 6 : r < 0.09 ? 8 : r < 0.18 ? 10 : r < 0.4 ? 16 : 20);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const L = Math.hypot(...a) || 1; return [a[0] / L, a[1] / L, a[2] / L]; };
const placed = (o, { at, turn } = {}, fn) => (at || turn ? o.put(at ?? [0, 0, 0], turn, fn) : fn(o));
/** A quad turned so that it faces `to`, whatever the order of its corners. */
export function face(o, mat, a, b, c, d, to) {
  if (dot(cross(sub(c, a), sub(d, b)), to) < 0) o.quad(mat, a, d, c, b); else o.quad(mat, a, b, c, d);
}

// ==== solids ===========================================================================================
/** A box w x h x d. bevel: 'top' edges only [18], edges: 'all' [34], bevel: 0 [10]. open: faces left out,
 *  any of '-x +x -y +y -z +z' (default '-y', the underside). A 5 mm bevel catches the light: keep it within reach. */
export function box(o, mat, w, h, d, opts = {}) {
  const { bevel = 0.005, edges = 'top', open = '-y' } = opts;
  placed(o, opts, () => {
    const H = [w / 2, h / 2, d / 2], shut = (ax, s) => !open.includes((s < 0 ? '-' : '+') + 'xyz'[ax]);
    const b = edges === 'all' ? Math.min(bevel, w / 2.01, h / 2.01, d / 2.01) : 0, top = edges === 'top' ? Math.min(bevel, w / 2.01, h / 1.01, d / 2.01) : 0;
    const p3 = (ax, s, u, su, v, sv) => { // the corner of face ax/s nearest to signs su, sv of axes u, v
      const p = [0, h / 2, 0]; p[ax] += s * H[ax];
      for (const [a, sg] of [[u, su], [v, sv]]) {
        let inset = b && shut(a, sg) ? b : 0;
        if (top && ((ax === 1 && s > 0) || (a === 1 && sg > 0)) && shut(1, 1)) inset = top;
        p[a] += sg * (H[a] - inset);
      }
      return p;
    };
    const F = [];
    for (const ax of [0, 1, 2]) for (const s of [-1, 1]) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3;
      F[ax * 2 + (s > 0)] = { ax, s, get: (su, sv) => p3(ax, s, u, su, v, sv), at: (signs) => p3(ax, s, u, signs[u], v, signs[v]) };
      if (!shut(ax, s)) continue;
      const n = [0, 0, 0]; n[ax] = s;
      const g = F[ax * 2 + (s > 0)].get; face(o, mat, g(-1, -1), g(1, -1), g(1, 1), g(-1, 1), n);
    }
    // edges between two faces, corners between three
    for (const [ax, bx] of [[0, 1], [1, 2], [2, 0]]) for (const s of [-1, 1]) for (const t of [-1, 1]) {
      if (!shut(ax, s) || !shut(bx, t) || !(b || (top && ((ax === 1 && s > 0) || (bx === 1 && t > 0))))) continue;
      const c = 3 - ax - bx, k = (q) => { const g = [0, 0, 0]; g[ax] = s; g[bx] = t; g[c] = q; return g; };
      const A = F[ax * 2 + (s > 0)], B = F[bx * 2 + (t > 0)];
      face(o, mat, A.at(k(-1)), A.at(k(1)), B.at(k(1)), B.at(k(-1)), k(0));
    }
    if (b) for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
      if (!shut(0, x) || !shut(1, y) || !shut(2, z)) continue;
      const g = [x, y, z], [p, q, r] = [0, 1, 2].map((a) => F[a * 2 + (g[a] > 0)].at(g));
      face(o, mat, p, q, r, r, g);
    }
  });
}
/** A square bar w x d from point a to point b [8, with its two ends 12]. up: which way its w side looks. */
export function bar(o, mat, a, b, w, d = w, opts = {}) {
  const { ends = true, up = [0, 1, 0] } = opts;
  placed(o, opts, () => {
    const t = unit(sub(b, a)); let s = cross(t, up); if (Math.hypot(...s) < 1e-3) s = cross(t, [0, 0, 1]);
    s = unit(s); const n = cross(s, t);
    const at = (p, i, j) => add(add(p, s, (i * w) / 2), n, (j * d) / 2), C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let k = 0; k < 4; k++) { const [i, j] = C[k], [p, q] = C[(k + 1) % 4]; face(o, mat, at(a, i, j), at(a, p, q), at(b, p, q), at(b, i, j), add(add([0, 0, 0], s, i + p), n, j + q)); }
    if (ends) for (const [p, k] of [[a, -1], [b, 1]]) face(o, mat, ...C.map(([i, j]) => at(p, i, j)), [t[0] * k, t[1] * k, t[2] * k]);
  });
}
/** A round bar or pipe along points [[x, y, z], ...] [2 n a stretch, n - 2 a cap]. n sides; closed: a loop;
 *  caps: 'both' 'start' 'end' or ''. Bends: tube(o, mat, bend(points, radius), r). */
export function tube(o, mat, path, r, opts = {}) {
  const { n = sides(r), closed = false, caps = 'both' } = opts;
  placed(o, opts, () => {
    const P = path, m = P.length, T = [];
    for (let i = 0; i < m; i++) {
      const p = closed ? P[(i + m - 1) % m] : P[Math.max(0, i - 1)], q = closed ? P[(i + 1) % m] : P[Math.min(m - 1, i + 1)];
      const a = i > 0 || closed ? unit(sub(P[i], p)) : null, b = i < m - 1 || closed ? unit(sub(q, P[i])) : null;
      T.push({ t: a && b ? unit(add(a, b)) : a ?? b, a: a ?? b });
    }
    let s = cross(T[0].t, Math.abs(T[0].t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]); s = unit(s);
    const R = [];
    for (let i = 0; i < m; i++) {
      const { t, a } = T[i]; s = unit(add(s, t, -dot(s, t))); const w = cross(t, s), k = 1 / Math.max(0.4, dot(t, a));
      const bendDir = unit(sub(a, t).map((v, j) => v + t[j] * (1 - dot(a, t)))); // the mitre stretches this way
      R.push(Array.from({ length: n }, (_, j) => { const g = ((j + 0.5) / n) * TAU, d = add(add([0, 0, 0], s, Math.cos(g) * r), w, Math.sin(g) * r); return add(add(P[i], d), bendDir, k > 1.001 ? dot(d, bendDir) * (k - 1) : 0); }));
    }
    let v = 0;
    for (let i = 0; i < (closed ? m : m - 1); i++) {
      const A = R[i], B = R[(i + 1) % m], L = Math.hypot(...sub(P[(i + 1) % m], P[i])), e = (TAU * r) / n;
      for (let j = 0; j < n; j++) { const k = (j + 1) % n; o.quad(mat, A[j], A[k], B[k], B[j], [[j * e, v], [(j + 1) * e, v], [(j + 1) * e, v + L], [j * e, v + L]]); }
      v += L;
    }
    if (!closed && (caps === 'both' || caps === 'start')) o.poly(mat, [...R[0]].reverse());
    if (!closed && (caps === 'both' || caps === 'end')) o.poly(mat, R[m - 1]);
  });
}
/** The points of a path with its corners rounded to radius R in `steps` pieces, for tube(). */
export function bend(pts, R, steps = 3) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], a = sub(pts[i - 1], p), b = sub(pts[i + 1], p), A = unit(a), B = unit(b), half = Math.acos(Math.max(-1, Math.min(1, dot(A, B)))) / 2;
    if (half > 1.55 || half < 0.02) { out.push(p); continue; }
    const cut = Math.min(R / Math.tan(half), Math.hypot(...a) * 0.49, Math.hypot(...b) * 0.49), r = cut * Math.tan(half);
    const c = add(p, unit(add(A, B)), r / Math.sin(half)), u = unit(sub(add(p, A, cut), c)), w = unit(sub(add(p, B, cut), c)), th = Math.acos(Math.max(-1, Math.min(1, dot(u, w))));
    for (let k = 0; k <= steps; k++) { const t = k / steps, s0 = Math.sin((1 - t) * th) / Math.sin(th), s1 = Math.sin(t * th) / Math.sin(th); out.push(add(add(c, u, r * s0), w, r * s1)); }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
/** A turned piece: profile [[radius, y], ...] from the bottom up, spun round the upright [2 n a step; a step
 *  to radius 0 n]. A third entry gives that step (up to the next point) its own material. cap: close the
 *  top. For bollards, lamp feet, hydrants, caps, knobs. */
export function lathe(o, mat, profile, opts = {}) {
  const { n = sides(Math.max(...profile.map((p) => p[0]))), cap = true, spin = 0 } = opts;
  placed(o, opts, () => {
    let v = 0;
    for (let i = 0; i + 1 < profile.length; i++) {
      const [r0, y0, own] = profile[i], [r1, y1] = profile[i + 1], a = circle(r0, n, spin), b = circle(r1, n, spin), L = Math.hypot(r1 - r0, y1 - y0), e = (TAU * Math.max(r0, r1)) / n;
      if (L < 1e-6) continue;
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n, A = [a[j][0], y0, a[j][1]], B = [a[k][0], y0, a[k][1]], C = [b[k][0], y1, b[k][1]], D = [b[j][0], y1, b[j][1]], u = [[j * e, v], [(j + 1) * e, v], [(j + 1) * e, v + L], [j * e, v + L]];
        if (r0 < 1e-6) o.tri(own ?? mat, A, C, D, [u[0], u[2], u[3]]); else if (r1 < 1e-6) o.tri(own ?? mat, A, B, C, u); else o.quad(own ?? mat, A, B, C, D, u);
      }
      v += L;
    }
    const [r, y] = profile[profile.length - 1];
    if (cap && r > 1e-6) o.poly(profile[profile.length - 1][2] ?? mat, circle(r, n, spin).map(([x, z]) => [x, y, z]));
  });
}
/** The profile of a rounded top for lathe(): from radius r at height y up to the middle, h high. */
export const dome = (r, y, h, steps = 3) => Array.from({ length: steps + 1 }, (_, i) => { const a = (i / steps) * Math.PI / 2; return [i === steps ? 0 : r * Math.cos(a), y + h * Math.sin(a)]; });

// ==== flat shapes with an edge ============================================================================
/** Outlines for sheet(), [[x, y], ...] counter-clockwise, middle at 0: a rectangle with round corners ... */
export function rect(w, h, r = 0, steps = 2) {
  if (!(r > 0)) return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
  const out = [];
  [[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]].forEach(([sx, sy, a0]) => { for (let k = 0; k <= steps; k++) { const a = ((a0 + (90 * k) / steps) * Math.PI) / 180; out.push([sx * (w / 2 - r) + r * Math.cos(a), sy * (h / 2 - r) + r * Math.sin(a)]); } });
  return out;
}
/** ... and one with n equal sides, `across` its flats: 3 point down with turn Math.PI, 4 a diamond, 8 a STOP plate. */
export const regular = (n, across, turn = 0) => Array.from({ length: n }, (_, i) => { const a = Math.PI / 2 + Math.PI / n * (n % 2 || n === 4 ? 0 : 1) + turn + (i / n) * TAU, r = across / 2 / (n % 2 ? 1 : Math.cos(Math.PI / n)); return [r * Math.cos(a), r * Math.sin(a)]; });
/** A sheet of thickness t cut to an outline, upright, its back on z = 0 and its face to +z [n corners: n - 2 +
 *  2 n for the edge, 2 n more with a bevel, n - 2 for back: 'name of a material' or true]. */
export function sheet(o, mat, outline, t = 0.003, opts = {}) {
  const { bevel = 0, back = false } = opts;
  placed(o, opts, () => {
    const n = outline.length, inner = bevel ? inset(outline, bevel) : outline, b = Math.min(bevel, t);
    o.poly(mat, inner.map(([x, y]) => [x, y, t]));
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, [x0, y0] = outline[i], [x1, y1] = outline[j];
      if (t - b > 1e-6) o.quad(mat, [x0, y0, 0], [x1, y1, 0], [x1, y1, t - b], [x0, y0, t - b]);
      if (b) o.quad(mat, [x0, y0, t - b], [x1, y1, t - b], [...inner[j], t], [...inner[i], t]);
    }
    if (back) o.poly(back === true ? mat : back, [...outline].reverse().map(([x, y]) => [x, y, 0]));
  });
}
/** An outline drawn in by d (convex ones). */
export function inset(p, d) {
  const n = p.length;
  return p.map((q, i) => { const a = p[(i + n - 1) % n], b = p[(i + 1) % n], u = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, v = Math.hypot(b[0] - q[0], b[1] - q[1]) || 1, m = [-(q[1] - a[1]) / u, (q[0] - a[0]) / u], k = [-(b[1] - q[1]) / v, (b[0] - q[0]) / v], c = 1 + m[0] * k[0] + m[1] * k[1]; return [q[0] + ((m[0] + k[0]) * d) / c, q[1] + ((m[1] + k[1]) * d) / c]; });
}
/** A level plate in the paving with sloping edges down to it: tactile plates, patch frames, steel road plates
 *  [square 10, round corners more]. y: its top (use LAY). r: corner radius. */
export function slab(o, mat, w, d, opts = {}) {
  const { y = LAY.ring, r = 0, edge = 0.004 } = opts;
  placed(o, opts, () => o.put([0, 0, 0], [-Math.PI / 2, 0, 0], () => {
    const big = rect(w + 2 * edge, d + 2 * edge, r ? r + edge : 0), top = rect(w, d, r);
    o.poly(mat, top.map(([x, q]) => [x, q, y]));
    if (edge) for (let i = 0; i < top.length; i++) { const j = (i + 1) % top.length; o.quad(mat, [...big[i], 0], [...big[j], 0], [...top[j], y], [...top[i], y]); }
  }));
}
/** A flat ring at height y with a bevelled outer edge down to the paving [4 n; 2 n with edge: 0]. */
export function ring(o, mat, r0, r1, opts = {}) {
  const { y = LAY.ring, n = sides(r1), edge = 0.004 } = opts;
  placed(o, opts, () => {
    const a = circle(r0, n), b = circle(r1, n), c = circle(r1 + edge, n);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      o.quad(mat, [a[i][0], y, a[i][1]], [b[i][0], y, b[i][1]], [b[j][0], y, b[j][1]], [a[j][0], y, a[j][1]]);
      if (edge) o.quad(mat, [b[i][0], y, b[i][1]], [c[i][0], 0, c[i][1]], [c[j][0], 0, c[j][1]], [b[j][0], y, b[j][1]]);
    }
  });
}
/** A level round plate [n - 2]. Its uv are metres from its middle, so the shader can draw studs on a lid. */
export function disc(o, mat, r, opts = {}) {
  const { y = LAY.lid, n = sides(r) } = opts;
  placed(o, opts, () => o.poly(mat, circle(r, n).map(([x, z]) => [x, y, z])));
}

// ==== covers and grates ===================================================================================
/** A blank round cover: ring, dark gap, lid, lifting holes [100]. */
export function lid(o, r = 0.33, opts = {}) {
  const { mat = 'cast_iron_lid', rim = 'cast_iron', n = 16, holes = 2 } = opts;
  placed(o, opts, () => {
    ring(o, rim, r, r + 0.045, { n });
    disc(o, 'gap_dark', r + 0.045, { n, y: LAY.sheet }); // under the ring too: no light through the joint
    disc(o, mat, r - 0.008, { n });
    for (let k = 0; k < holes; k++) disc(o, 'gap_dark', 0.018, { n: 6, y: LAY.relief, at: [(k ? -1 : 1) * r * 0.72, 0, 0] });
  });
}
/** A blank square cover in its frame: frame, dark gap, leaf or leaves, lifting slots [18 + 6]. */
export function hatch(o, w, d, opts = {}) {
  const { mat = 'cast_iron_lid', rim = 'cast_iron', leaves = 1, frame = 0.03, slots = true } = opts;
  placed(o, opts, () => {
    border(o, rim, w, d, frame, LAY.ring);
    level(o, 'gap_dark', 0, 0, w + 2 * frame, d + 2 * frame, LAY.sheet);
    const L = w / leaves;
    for (let i = 0; i < leaves; i++) {
      const x = -w / 2 + (i + 0.5) * L; level(o, mat, x, 0, L - 0.008, d - 0.008, LAY.lid);
      if (slots) for (const s of leaves > 1 ? [1] : [-1, 1]) level(o, 'gap_dark', x, s * d * 0.38, 0.05, 0.014, LAY.relief);
    }
  });
}
/** A level rectangle [2]. */
export function level(o, mat, x, z, w, d, y) { o.quad(mat, [x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2]); }
/** A flat frame round an opening w x d, with sloping outer edges [16]. */
export function border(o, mat, w, d, width, y = LAY.ring, edge = 0.004) {
  const c = (g, h) => rect(w + 2 * g, d + 2 * g).map(([x, z]) => [x, h, -z]), a = c(0, y), b = c(width, y), e = c(width + edge, 0);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; o.quad(mat, a[i], b[i], b[j], a[j]); if (edge) o.quad(mat, b[i], e[i], e[j], b[j]); }
}
/** A grate lying in the paving: frame, the dark below, bars along z (or 'x') [18 + 2 a bar]. For gutters and
 *  tree pits. cross: this many bars the other way, a little lower. */
export function grille(o, w, d, opts = {}) {
  const { mat = 'cast_iron', frame = 0.03, pitch = 0.05, bar: bw = 0.026, way = 'z', cross: other = 0 } = opts;
  placed(o, opts, () => {
    border(o, mat, w, d, frame);
    level(o, 'gap_dark', 0, 0, w + 2 * frame, d + 2 * frame, LAY.sheet - 0.002);
    const span = way === 'z' ? w : d, n = Math.max(1, Math.round(span / pitch) - 1), p = span / (n + 1);
    for (let i = 1; i <= n; i++) { const c = -span / 2 + i * p; if (way === 'z') level(o, mat, c, 0, bw, d, LAY.ring); else level(o, mat, 0, c, w, bw, LAY.ring); }
    for (let i = 1; i <= other; i++) { const L = way === 'z' ? d : w, c = -L / 2 + (i * L) / (other + 1); if (way === 'z') level(o, mat, 0, c, w, bw, LAY.sheet); else level(o, mat, c, 0, bw, d, LAY.sheet); }
  });
}
/** Raised studs in rows, for a tactile plate [10 each with 4 sides]. Put them on slab(o, 'tactile_yellow', ...). */
export function studs(o, mat, nx, nz, opts = {}) {
  const { pitch = 0.06, r = 0.018, h = 0.005, y = LAY.ring, n = 4 } = opts;
  placed(o, opts, () => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) lathe(o, mat, [[r, y], [r * 0.6, y + h]], { n, spin: Math.PI / 4, at: [(i - (nx - 1) / 2) * pitch, 0, (j - (nz - 1) / 2) * pitch] }); });
}

// ==== hardware ==============================================================================================
/** A bolt pointing up: hexagon head on a washer [32], kind: 'dome' (carriage bolt) [24], 'square' [26],
 *  'stud' (nut with the thread standing out) [46]; washer: false saves 16. r: half across the head. turn it with `turn`:
 *  [Math.PI / 2, 0, 0] points it to +z. */
export function bolt(o, r = 0.012, opts = {}) {
  const { mat = 'galvanised', kind = 'hex', h = r * 1.1, washer = kind !== 'dome', spin = 0.3 } = opts;
  placed(o, opts, () => {
    let y = 0;
    if (washer) { y = r * 0.22; lathe(o, mat, [[r * 1.7, 0], [r * 1.5, y]], { n: 6, cap: false }); }
    if (kind === 'dome') lathe(o, mat, [[r, 0], [r * 0.72, h * 0.6], [0, h * 0.8]], { n: 6 });
    else {
      if (washer) disc(o, mat, r * 1.5, { n: 6, y });
      lathe(o, mat, [[kind === 'square' ? r * 1.3 : r * 1.12, y], [kind === 'square' ? r * 1.3 : r * 1.12, y + h]], { n: kind === 'square' ? 4 : 6, spin });
      if (kind === 'stud') lathe(o, mat, [[r * 0.5, y + h], [r * 0.5, y + h * 2]], { n: 5 });
    }
  });
}
/** A butt hinge on an upright face (+z), its pin along y, h high [64; leaves: false 44]. */
export function hinge(o, h = 0.09, opts = {}) {
  const { mat = 'stainless', r = 0.008, leaves = true, leaf = 0.03 } = opts;
  placed(o, opts, () => {
    lathe(o, mat, [[r, -h / 2], [r, -h / 6]], { n: 6, at: [0, 0, r], cap: true });
    lathe(o, mat, [[r * 0.9, -h / 6], [r * 0.9, h / 6]], { n: 6, at: [0, 0, r], cap: false });
    lathe(o, mat, [[r, h / 6], [r, h / 2]], { n: 6, at: [0, 0, r], cap: true });
    if (leaves) for (const s of [-1, 1]) o.put([s * (leaf / 2 + r * 0.6), 0, 0], null, () => { sheet(o, mat, rect(leaf, h), 0.003); });
  });
}
/** A blank plate with round corners and its fixings, back on z = 0, face to +z. No lettering, ever.
 *  [34; + 24 a bolt] bolts: 0, 2 (above and below) or 4. */
export function plate(o, mat, w, h, opts = {}) {
  const { t = 0.004, r = Math.min(w, h) * 0.12, bolts = 0, boltMat = 'stainless', back = false } = opts;
  placed(o, opts, () => {
    sheet(o, mat, rect(w, h, r), t, { back });
    const m = Math.min(0.03, w * 0.18, h * 0.18), P = bolts === 4 ? [[-1, -1], [1, -1], [1, 1], [-1, 1]] : bolts === 2 ? [[0, -1], [0, 1]] : [];
    for (const [i, j] of P) bolt(o, Math.min(0.008, m * 0.4), { mat: boltMat, kind: 'dome', at: [i * (w / 2 - m), j * (h / 2 - m), t], turn: [Math.PI / 2, 0, 0] });
  });
}
/** A traffic sign plate: an outline (rect or regular) in one colour with a border in another and a plain
 *  metal back. [octagon 34] border: 0 for none. */
export function sign(o, outline, opts = {}) {
  const { mat = 'white_paint', edge = 'signal_black', back = 'aluminium', border: b = 0.012, t = 0.003 } = opts;
  placed(o, opts, () => {
    sheet(o, b ? edge : mat, outline, t, { back });
    if (b) o.poly(mat, inset(outline, b).map(([x, y]) => [x, y, t + 0.0015]));
  });
}
/** Sheet metal with its edges folded back: a door leaf, a cover, a box lid. Face to +z, standing `fold` off
 *  z = 0 [18; gap: a dark line round it 26]. */
export function panel(o, mat, w, h, opts = {}) {
  const { fold = 0.015, bevel = 0.004, gap = 0 } = opts;
  placed(o, opts, () => {
    sheet(o, mat, rect(w, h), fold, { bevel });
    if (gap) o.put([0, 0, 0.001], null, () => { const a = rect(w, h), c = rect(w + 2 * gap, h + 2 * gap); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; o.quad('gap_dark', [...c[i], 0], [...c[j], 0], [...a[j], 0], [...a[i], 0]); } });
  });
}
/** A small service door on an upright face: folded leaf, dark gap, hinges, a key plug [138]. hand: the
 *  hinge side, 'l' or 'r'. */
export function door(o, mat, w, h, opts = {}) {
  const { hand = 'l', hinges = 2, fold = 0.008, metal = 'stainless', gap = 0.004 } = opts, s = hand === 'l' ? -1 : 1;
  placed(o, opts, () => {
    panel(o, mat, w, h, { fold, gap });
    for (let i = 0; i < hinges; i++) hinge(o, Math.min(0.07, h * 0.16), { mat: metal, leaves: false, r: 0.006, at: [s * (w / 2 + gap / 2), hinges === 1 ? 0 : h * (0.34 - (0.68 * i) / (hinges - 1)), 0.002] });
    lathe(o, metal, [[0.014, 0], [0.012, 0.004]], { n: 8, at: [-s * (w / 2 - 0.035), 0, fold], turn: [Math.PI / 2, 0, 0] });
    o.put([-s * (w / 2 - 0.035), 0, fold + 0.0045], null, () => o.quad('gap_dark', [-0.002, -0.007, 0], [0.002, -0.007, 0], [0.002, 0.007, 0], [-0.002, 0.007, 0]));
  });
}
/** Sloping slats in an upright opening, face to +z [6 + 4 a slat]. */
export function louvre(o, mat, w, h, opts = {}) {
  const { pitch = 0.03, deep = 0.014 } = opts, n = Math.max(1, Math.round(h / pitch)), p = h / n;
  placed(o, opts, () => {
    o.quad('gap_dark', [-w / 2, -h / 2, 0.001], [w / 2, -h / 2, 0.001], [w / 2, h / 2, 0.001], [-w / 2, h / 2, 0.001]);
    for (let i = 0; i < n; i++) { const y = -h / 2 + i * p; o.quad(mat, [-w / 2, y + p * 0.2, deep], [w / 2, y + p * 0.2, deep], [w / 2, y + p, 0.002], [-w / 2, y + p, 0.002]); o.quad(mat, [-w / 2, y + p * 0.1, deep - 0.002], [w / 2, y + p * 0.1, deep - 0.002], [w / 2, y + p * 0.2, deep], [-w / 2, y + p * 0.2, deep]); }
  });
}
/** A chain from a to b that hangs through by `sag` metres [24 a link; about 480 a metre at the default size]. */
export function chain(o, a, b, opts = {}) {
  const { mat = 'galvanised', link = 0.06, wire = 0.0045, sag = 0.12 } = opts;
  const L = Math.hypot(...sub(b, a)), long = L + (8 * sag * sag) / (3 * L), n = Math.max(2, Math.round(long / (link - 2.4 * wire))), at = (t) => { const p = add(a, sub(b, a), t); p[1] -= sag * 4 * t * (1 - t); return p; };
  for (let i = 0; i < n; i++) {
    const p = at(i / n), q = at((i + 1) / n), t = unit(sub(q, p)), m = add(p, sub(q, p), 0.5), yaw = Math.atan2(t[0], t[2]), pitch = -Math.asin(t[1]), hw = link * 0.27, hl = link / 2;
    o.put(m, [pitch, yaw, i % 2 ? Math.PI / 2 : 0], () => tube(o, mat, [[-hw, 0, -hl * 0.55], [0, 0, -hl], [hw, 0, -hl * 0.55], [hw, 0, hl * 0.55], [0, 0, hl], [-hw, 0, hl * 0.55]], wire, { n: 3, closed: true }));
  }
}
/** A strap round a post of radius r, clamped with a bolt at +z [68; lug: false 36]. h: its width. Put a plate on it
 *  with at: [0, y, r + 0.02]. */
export function clamp(o, r, opts = {}) {
  const { mat = 'stainless', h = 0.02, t = 0.002, n = sides(r), lug = true } = opts;
  placed(o, opts, () => {
    lathe(o, mat, [[r, -h / 2], [r + t, -h / 2], [r + t, h / 2], [r, h / 2]], { n, cap: false });
    if (lug) { box(o, mat, 0.022, h, 0.018, { bevel: 0, open: '-z', at: [0, -h / 2, r + 0.008] }); bolt(o, 0.005, { mat, at: [0.011, 0, r + 0.009], turn: [0, 0, -Math.PI / 2], washer: false }); }
  });
}
/** What a post stands on: a bed of grout, a base plate and its anchor bolts. Square w x d, or round with r
 *  [square with 4 studs 210, kind: 'hex' 154]. The post itself starts at height foot.top = grout + t. */
export function foot(o, opts = {}) {
  const { w = 0.3, d = w, r = 0, t = 0.016, grout = 0.02, bolts = 4, kind = 'stud', size = 0.013, mat = 'galvanised', boltMat = 'galvanised' } = opts;
  placed(o, opts, () => {
    if (r) { if (grout) lathe(o, 'grout', [[r + 0.03, 0], [r + 0.008, grout]], { n: sides(r), cap: false }); lathe(o, mat, [[r, grout], [r, grout + t - 0.003], [r - 0.003, grout + t]], { n: sides(r) }); }
    else { if (grout) { const a = rect(w + 0.06, d + 0.06), b = rect(w + 0.012, d + 0.012); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; o.quad('grout', [a[i][0], 0, -a[i][1]], [a[j][0], 0, -a[j][1]], [b[j][0], grout, -b[j][1]], [b[i][0], grout, -b[i][1]]); } } box(o, mat, w, t, d, { bevel: 0.003, at: [0, grout, 0] }); }
    for (let i = 0; i < bolts; i++) {
      const a = ((i + 0.5) / bolts) * TAU, x = r ? Math.cos(a) * r * 0.8 : Math.sign(Math.cos(a)) * (w / 2 - 0.035), z = r ? Math.sin(a) * r * 0.8 : Math.sign(Math.sin(a)) * (d / 2 - 0.035);
      bolt(o, size, { mat: boltMat, kind, at: [x, grout + t, z], spin: i * 0.7 });
    }
  });
}
/** A three-cornered stiffener against an upright (its corner at 0, along +z and +y) [16]. */
export function gusset(o, mat, w, h, opts = {}) {
  const { t = 0.008 } = opts;
  placed(o, opts, () => o.put([-t / 2, 0, 0], [0, -Math.PI / 2, 0], () => { const P = [[0, 0], [w, 0], [w, h * 0.12], [w * 0.12, h], [0, h]]; o.put([0, 0, -t], null, () => sheet(o, mat, P, t, { back: true })); }));
}

// ==== placing ==================================================================================================
/** Repeat fn(o, i) round a post: each time +z points out from it at radius r. Bolts on a flange, clamps,
 *  doors: around(o, 4, 0.15, () => bolt(o)). from: the turn of the first (0: the front, +z). */
export function around(o, n, r, fn, { y = 0, from = 0, arc = TAU } = {}) { for (let i = 0; i < n; i++) { const a = from + (i / n) * arc; o.put([Math.sin(a) * r, y, Math.cos(a) * r], [0, a, 0], () => fn(o, i)); } }
/** Repeat fn(o, i) at even steps along x, n times, `pitch` apart, the middle at 0. */
export function row(o, n, pitch, fn) { for (let i = 0; i < n; i++) o.put([(i - (n - 1) / 2) * pitch, 0, 0], null, () => fn(o, i)); }
/** Items along a kerb line: every `every` m, `back` m behind it (towards the sidewalk; negative: into the
 *  road). fn(p) gets { x, z, h, nx, nz, s, i }: usually it claims. jitter: share of the step it may stray. */
export function onKerb(S, kerb, every, back, fn, { jitter = 0, from = every / 2, key = '' } = {}) {
  S.along(kerb, every, (p) => { const j = jitter ? (S.rand(key, p.x, p.z) - 0.5) * jitter * every : 0; fn({ ...p, x: p.x + p.nx * back + p.nz * j, z: p.z + p.nz * back - p.nx * j }); }, from);
}
/** Items along a building's wall (S.walls), `off` m in front of it: fn as above, +z away from the wall. */
export function onWall(S, wall, every, off, fn, opts) { onKerb(S, wall, every, off, fn, opts); }

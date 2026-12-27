// The small separate things of the buildings' basic tier (vents, chimneys, dormers, windows), by size, for tools/bake_world.mjs:
// a few pixels far down a street, and a quarter of the tier's triangles. src/culling.js stops drawing each class from
// its own distance on (SMALL in src/buildings.js). Never one that closes a wall: where it goes, a sight line has to meet
// the front of something, or nothing at all, but not the back of a face, which would be a hole into the building.
const CELL = 3, REACH = 90, NEAR = 3, PITCH = [-0.03, 0.12]; // m; slopes of the sight lines: from a roof, from the street
const THIN = 0.4; // m: flat things on a wall are no thicker
const HEADINGS = Array.from({ length: 8 }, (_, i) => [Math.cos((i + 0.5) * Math.PI / 4), Math.sin((i + 0.5) * Math.PI / 4)]);

const NARROW = 0.35, LEVEL = 0.95, SIDE = 3; // m; upright part of the normal; the wall's faces have so many times the area of what stands across them
const AZIMUTHS = 12, azimuth = (nx, nz) => ((Math.round(Math.atan2(nz, nx) * AZIMUTHS / Math.PI) % AZIMUTHS) + AZIMUTHS) % AZIMUTHS; // of a plane, whichever way it looks
/**
 * The narrow strips of the walls that show their edge or less than a pixel from afar: undersides and tops of sills, ledges and
 * window heads, the sides of the openings. Not the narrow pieces of the front itself (piers, bars, bands): these are the wall.
 * P: 9 numbers a triangle; kind: 0 for those still to be judged; gives them `as`.
 */
function markStrips(P, kind, as) {
  const count = kind.length, faces = new Map(), key = (t) => Math.floor(P[t * 9] / CELL) * 65536 + Math.floor(P[t * 9 + 2] / CELL), narrow = [];
  for (let t = 0; t < count; t++) {
    const i = t * 9, a = [P[i + 3] - P[i], P[i + 4] - P[i + 1], P[i + 5] - P[i + 2]], b = [P[i + 6] - P[i], P[i + 7] - P[i + 1], P[i + 8] - P[i + 2]];
    const nx = a[1] * b[2] - a[2] * b[1], ny = a[2] * b[0] - a[0] * b[2], nz = a[0] * b[1] - a[1] * b[0], l = Math.hypot(nx, ny, nz); if (l < 1e-9) continue;
    const width = l / Math.max(Math.hypot(...a), Math.hypot(...b), Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])), level = Math.abs(ny) > LEVEL * l;
    if (width < NARROW && kind[t] === 0) { if (level) { kind[t] = as; continue; } if (Math.abs(ny) < 0.3 * l) narrow.push(t, azimuth(nx, nz)); }
    if (Math.abs(ny) < 0.3 * l) { const k = key(t); let f = faces.get(k); if (!f) faces.set(k, f = new Float64Array(AZIMUTHS)); f[azimuth(nx, nz)] += l / 2; }
  }
  for (let q = 0; q < narrow.length; q += 2) {
    const t = narrow[q], f = faces.get(key(t)), near = (k) => f[k % AZIMUTHS] + f[(k + 1) % AZIMUTHS] + f[(k + AZIMUTHS - 1) % AZIMUTHS], k = narrow[q + 1];
    if (near(k + AZIMUTHS / 2) > SIDE * near(k)) kind[t] = as;
  }
}

/**
 * geometries: indexed, in metres; classes: { size, flat } by the distance they go at, rising (SMALL in src/buildings.js).
 * Returns for each geometry the class of every triangle: 0 always drawn, k: a thing of classes[k - 1]; classes.length + 1: a narrow strip.
 */
export function smallParts(geometries, classes) {
  const ids = new Map(), up = [], root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  const count = geometries.reduce((n, g) => n + g.index.count / 3, 0), P = new Float64Array(count * 9), body = new Int32Array(count);
  let t = 0;
  for (const { index, attributes: { position: p } } of geometries) for (let i = 0; i < index.count; i += 3, t++) {
    let first = -1;
    for (let k = 0; k < 3; k++) {
      const v = index.getX(i + k), q = [p.getX(v), p.getY(v), p.getZ(v)], key = q.map((c) => Math.round(c * 100)).join();
      P.set(q, t * 9 + k * 3);
      let id = ids.get(key); if (id === undefined) { ids.set(key, id = up.length); up.push(id); }
      if (first < 0) first = id; else up[root(id)] = root(first);
    }
    body[t] = first;
  }
  ids.clear();
  const box = new Map(), members = new Map();
  for (t = 0; t < count; t++) {
    const r = body[t] = root(body[t]); let b = box.get(r); if (!b) { box.set(r, b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]); members.set(r, []); }
    members.get(r).push(t);
    for (let k = 0; k < 9; k++) { const a = k % 3, v = P[t * 9 + k]; if (v < b[a]) b[a] = v; if (v > b[a + 3]) b[a + 3] = v; }
  }
  const normal = (i) => { const e = [P[i + 3] - P[i], P[i + 4] - P[i + 1], P[i + 5] - P[i + 2]], g = [P[i + 6] - P[i], P[i + 7] - P[i + 1], P[i + 8] - P[i + 2]]; return [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]]; };
  /** How far a body reaches along the normal of its largest upright face; Infinity: it has none. */
  const depth = (r) => {
    let n = null, l = 0; for (const f of members.get(r)) { const m = normal(f * 9), a = Math.hypot(...m); if (a > l && Math.abs(m[1]) < 0.3 * a) { l = a; n = m; } }
    if (!n) return Infinity;
    let lo = Infinity, hi = -Infinity; for (const f of members.get(r)) for (let k = f * 9; k < f * 9 + 9; k += 3) { const d = (P[k] * n[0] + P[k + 1] * n[1] + P[k + 2] * n[2]) / l; if (d < lo) lo = d; if (d > hi) hi = d; }
    return hi - lo;
  };
  const cls = new Map(), largest = Math.max(...classes.map((c) => c.size));
  for (const [r, b] of box) {
    const s = Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2]); if (s >= largest) continue;
    const flat = depth(r) < THIN, k = classes.findIndex((c) => !c.flat === !flat && s < c.size); if (k >= 0) cls.set(r, k + 1);
  }

  const lowest = new Float32Array(count), highest = new Float32Array(count);
  for (t = 0; t < count; t++) { const o = t * 9; lowest[t] = Math.min(P[o + 1], P[o + 4], P[o + 7]) - 0.01; highest[t] = Math.max(P[o + 1], P[o + 4], P[o + 7]) + 0.01; }
  const kind = Uint8Array.from(body, (r) => cls.get(r) ?? 0), cells = new Map(), at = (x, z) => (x + 8192) * 16384 + z + 8192;
  for (t = 0; t < count; t++) { const o = t * 9, lo = (a) => Math.floor(Math.min(P[o + a], P[o + a + 3], P[o + a + 6]) / CELL), hi = (a) => Math.floor(Math.max(P[o + a], P[o + a + 3], P[o + a + 6]) / CELL); for (let x = lo(0); x <= hi(0); x++) for (let z = lo(2); z <= hi(2); z++) { const k = at(x, z), l = cells.get(k); if (l) l.push(t); else cells.set(k, [t]); } }
  /** Is the first face of what stays (class above `gone`, or 0) that the ray meets seen from behind? */
  function hole(o, d, gone) {
    const ux = Math.floor(o[0] / CELL), uz = Math.floor(o[2] / CELL); let x = ux, z = uz, from = 0;
    const sx = Math.sign(d[0]), sz = Math.sign(d[2]), dx = CELL / Math.abs(d[0]), dz = CELL / Math.abs(d[2]);
    let nx = ((x + (sx > 0)) * CELL - o[0]) / d[0], nz = ((z + (sz > 0)) * CELL - o[2]) / d[2];
    while (from < REACH) {
      const to = Math.min(nx, nz), y0 = o[1] + d[1] * from, y1 = o[1] + d[1] * to, low = Math.min(y0, y1), high = Math.max(y0, y1); let best = to + 1e-6, back = null;
      for (const f of cells.get(at(x, z)) ?? []) {
        if (lowest[f] > high || highest[f] < low || (kind[f] > 0 && kind[f] <= gone)) continue;
        const i = f * 9, ax = P[i], ay = P[i + 1], az = P[i + 2], e1 = P[i + 3] - ax, e2 = P[i + 4] - ay, e3 = P[i + 5] - az, f1 = P[i + 6] - ax, f2 = P[i + 7] - ay, f3 = P[i + 8] - az;
        const h1 = d[1] * f3 - d[2] * f2, h2 = d[2] * f1 - d[0] * f3, h3 = d[0] * f2 - d[1] * f1, det = e1 * h1 + e2 * h2 + e3 * h3; if (Math.abs(det) < 1e-9) continue;
        const s1 = o[0] - ax, s2 = o[1] - ay, s3 = o[2] - az, u = (s1 * h1 + s2 * h2 + s3 * h3) / det; if (u < 0 || u > 1) continue;
        const q1 = s2 * e3 - s3 * e2, q2 = s3 * e1 - s1 * e3, q3 = s1 * e2 - s2 * e1, w = (d[0] * q1 + d[1] * q2 + d[2] * q3) / det; if (w < 0 || u + w > 1) continue;
        const r = (f1 * q1 + f2 * q2 + f3 * q3) / det; if (r > 1e-4 && r < best) { best = r; back = det < 0; }
      }
      if (back !== null) return back;
      from = to; if (nx < nz) { x += sx; nx += dx; } else { z += sz; nz += dz; }
    }
    return false;
  }
  /** Does a hole open where this body goes, with all classes up to `gone` gone? */
  const opens = (r, gone) => members.get(r).some((f) => {
    const i = f * 9, n = normal(i), l = Math.hypot(...n) || 1;
    const o = [0, 1, 2].map((k) => (P[i + k] + P[i + 3 + k] + P[i + 6 + k]) / 3 + n[k] / l * 0.01);
    return HEADINGS.some(([hx, hz]) => PITCH.some((y) => { const d = [hx, y, hz]; return n[0] * d[0] + n[1] * d[1] + n[2] * d[2] < -0.2 * l && hole(o, d, gone); }));
  });
  // one that has to stay may show its own back where its neighbour goes: look at those again, until none is left
  let look = [...cls.keys()];
  while (look.length) {
    const stay = look.filter((r) => { for (let gone = classes.length; gone >= cls.get(r); gone--) if (opens(r, gone)) return true; return false; });
    for (const r of stay) { cls.delete(r); for (const f of members.get(r)) kind[f] = 0; }
    const near = new Set(); for (const r of stay) { const b = box.get(r); for (let x = Math.floor((b[0] - NEAR) / CELL); x <= (b[3] + NEAR) / CELL; x++) for (let z = Math.floor((b[2] - NEAR) / CELL); z <= (b[5] + NEAR) / CELL; z++) for (const f of cells.get(at(x, z)) ?? []) if (kind[f]) near.add(body[f]); }
    look = [...near];
  }
  markStrips(P, kind, classes.length + 1);
  t = 0; return geometries.map((g) => kind.slice(t, t += g.index.count / 3));
}

// Steps the player can climb, found in the building glb at bake time (tools/bake_collision.mjs): the
// stoops of the row houses, the steps before a hall's doors. The glb draws them as flat faces a rise
// apart; collision alone sees only their risers and would stop the player at the third one.
//
//   { treads, flights } = findSteps(collision, primitives)   collision: the outlines alone (no glb walls)
//   treads: [[y, x0, z0, x1, z1, x2, z2 (, x3, z3)], ...]   metres (centimetre steps), flat pieces one can
//           stand on, each joined to the ground by rises of at most RISE
//   flights: [[x, z, nx, nz, w, y, foot], ...]   each way up: the middle of its top, the way down and out,
//           its width, the top's height, metres from the middle to where it meets the ground
//
// The baked file keeps them in its header; src/collision.js answers stepAt(x, z) from them and leaves
// out the risers between them. What is not a step: anything lower than LOW, higher than HIGH, or a strip
// that leads nowhere (the coping of a side wall, a window sill, the edge of a bed).

import { GLB_STEP_RISE } from '../src/collision.js';

const LOW = 0.05, HIGH = 1.5;   // m above the ground (over 1.5 m the player counts as on a bridge, src/player.js footing())
const RISE = GLB_STEP_RISE;
const NARROW = 0.17, WIDE = 0.5; // m: a strip narrower than this is no tread; a piece wider than that is a landing by itself
const LONG = 0.6;               // m: the least length of a tread
const NEAR = 0.08;              // m: how far apart on plan two pieces of one flight may lie

const key = (x, z) => `${Math.round(x * 200)},${Math.round(z * 200)}`;

/** Least and greatest width of a set of points over the directions of the given edges. */
function widths(pts, dirs) {
  let least = Infinity, long = 0;
  for (const [dx, dz] of dirs) {
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (let i = 0; i < pts.length; i += 2) { const a = pts[i] * dx + pts[i + 1] * dz, b = pts[i + 1] * dx - pts[i] * dz; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const lo = Math.min(a1 - a0, b1 - b0), hi = Math.max(a1 - a0, b1 - b0);
    if (lo < least) { least = lo; long = hi; }
  }
  return [least, long];
}
const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
const toSegment = (x, z, ax, az, bx, bz) => { const ex = bx - ax, ez = bz - az, L = ex * ex + ez * ez, t = L ? Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L)) : 0; return Math.hypot(ax + ex * t - x, az + ez * t - z); };
/** Do two convex pieces lie within d of each other on plan? */
function touch(p, q, d) {
  for (const [a, b] of [[p, q], [q, p]]) for (let i = 0; i < a.length; i += 2) {
    if (inside(b, a[i], a[i + 1])) return true;
    for (let k = 0, j = b.length - 2; k < b.length; j = k, k += 2) if (toSegment(a[i], a[i + 1], b[j], b[j + 1], b[k], b[k + 1]) <= d) return true;
  }
  return false;
}

export function findSteps(col, prims) {
  // flat faces that look up, outside the buildings
  const tris = [];
  for (const { pos, idx } of prims) for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ya = pos[a + 1], yb = pos[b + 1], yc = pos[c + 1];
    const y = Math.max(ya, yb, yc); if (y > HIGH || y < LOW || y - Math.min(ya, yb, yc) > 0.02) continue;
    const ux = pos[b] - pos[a], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vz = pos[c + 2] - pos[a + 2];
    if (uz * vx - ux * vz < 2e-3) continue;
    if (col.solidAt((pos[a] + pos[b] + pos[c]) / 3, (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3, 0, HIGH)) continue;
    tris.push({ y, p: [pos[a], pos[a + 2], pos[b], pos[b + 2], pos[c], pos[c + 2]] });
  }
  // two triangles over one long side are a rectangle; pieces of one height that share a side are one patch
  const sides = new Map(), root = tris.map((_, i) => i), find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  const quad = new Map(); // triangle -> [its partner, the partner's far corner's place in the ring]
  tris.forEach((t, i) => {
    for (let k = 0; k < 3; k++) {
      const a = k * 2, b = ((k + 1) % 3) * 2, c = ((k + 2) % 3) * 2, ka = key(t.p[a], t.p[a + 1]), kb = key(t.p[b], t.p[b + 1]), id = `${Math.round(t.y * 100)}|${ka < kb ? ka + ';' + kb : kb + ';' + ka}`;
      const o = sides.get(id);
      if (!o) { sides.set(id, { i, far: [t.p[c], t.p[c + 1]] }); continue; }
      root[find(i)] = find(o.i);
      if (!quad.has(i) && !quad.has(o.i)) {
        const ring = [t.p[a], t.p[a + 1], ...o.far, t.p[b], t.p[b + 1], t.p[c], t.p[c + 1]];
        let turn = 0, convex = true;
        for (let n = 0; n < 8; n += 2) { const m = (n + 2) % 8, q = (n + 4) % 8, s = (ring[m] - ring[n]) * (ring[q + 1] - ring[m + 1]) - (ring[m + 1] - ring[n + 1]) * (ring[q] - ring[m]); if (Math.abs(s) < 1e-6) continue; if (turn && Math.sign(s) !== turn) convex = false; turn = Math.sign(s); }
        if (convex) { quad.set(i, ring); quad.set(o.i, null); }
      }
    }
  });
  const patches = new Map();
  tris.forEach((t, i) => {
    const r = find(i), P = patches.get(r) ?? { y: t.y, pieces: [], pts: [], dirs: [] }; patches.set(r, P);
    P.pts.push(...t.p);
    for (let k = 0; k < 6; k += 2) { const m = (k + 2) % 6, dx = t.p[m] - t.p[k], dz = t.p[m + 1] - t.p[k + 1], L = Math.hypot(dx, dz); if (L > 0.05 && P.dirs.length < 24) P.dirs.push([dx / L, dz / L]); }
    if (!quad.has(i)) P.pieces.push(t.p); else if (quad.get(i)) P.pieces.push(quad.get(i));
  });
  const list = [];
  for (const P of patches.values()) {
    const [least, long] = widths(P.pts, P.dirs); if (least < NARROW || long < LONG) continue;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < P.pts.length; i += 2) { x0 = Math.min(x0, P.pts[i]); x1 = Math.max(x1, P.pts[i]); z0 = Math.min(z0, P.pts[i + 1]); z1 = Math.max(z1, P.pts[i + 1]); }
    list.push({ y: P.y, pieces: P.pieces, pts: P.pts, least, x0, x1, z0, z1, by: [] });
  }
  // neighbours a rise apart
  const C = 6, cells = new Map(), each = (P, d, fn) => { for (let i = Math.floor((P.x0 - d) / C); i <= Math.floor((P.x1 + d) / C); i++) for (let j = Math.floor((P.z0 - d) / C); j <= Math.floor((P.z1 + d) / C); j++) fn(i * 100003 + j); };
  list.forEach((P, n) => each(P, 0, (k) => { const l = cells.get(k); if (l) l.push(n); else cells.set(k, [n]); }));
  list.forEach((P, n) => {
    const seen = new Set();
    each(P, NEAR, (k) => { for (const m of cells.get(k) ?? []) {
      const Q = list[m]; if (m <= n || seen.has(m)) continue; seen.add(m);
      if (Math.abs(P.y - Q.y) > RISE + 0.005 || P.x0 > Q.x1 + NEAR || Q.x0 > P.x1 + NEAR || P.z0 > Q.z1 + NEAR || Q.z0 > P.z1 + NEAR) continue;
      if (P.pieces.some((p) => Q.pieces.some((q) => touch(p, q, NEAR)))) { P.by.push(Q); Q.by.push(P); }
    } });
  });
  // a strip counts only on the way up to something: take away the ones that lead nowhere, until none is left ...
  let live = new Set(list), before = -1;
  while (live.size !== before) { before = live.size; for (const P of [...live]) if (P.least < WIDE && !P.by.some((Q) => live.has(Q) && Q.y > P.y + 0.02)) live.delete(P); }
  // ... and of the rest keep what is reached from the ground
  const up = [...live].filter((P) => P.y <= RISE), reached = new Set(up);
  while (up.length) { const P = up.pop(); for (const Q of P.by) if (live.has(Q) && !reached.has(Q)) { reached.add(Q); up.push(Q); } }
  const cm = (v) => Math.round(v * 100) / 100, out = [];
  // (a flat piece one step high that leads to nothing is walked over as before)
  for (const P of reached) if (P.y > RISE || P.by.some((Q) => reached.has(Q) && Q.y > P.y)) for (const p of P.pieces) out.push([Math.round(P.y * 1000) / 1000, ...p.map(cm)]);
  const flights = [], done = new Set();
  for (const P of reached) {
    if (done.has(P) || P.y <= RISE || P.by.some((Q) => reached.has(Q) && Q.y > P.y + 0.02)) continue;
    // the top, and from there down as far as it goes
    const top = [P], down = new Set([P]), q = [P]; done.add(P);
    while (q.length) { const A = q.pop(); for (const B of A.by) if (reached.has(B) && !down.has(B) && B.y <= A.y + 0.02 && Math.hypot((B.x0 + B.x1 - P.x0 - P.x1) / 2, (B.z0 + B.z1 - P.z0 - P.z1) / 2) < 6) { down.add(B); q.push(B); if (B.y > P.y - 0.02) { top.push(B); done.add(B); } } }
    const low = Math.min(...[...down].map((A) => A.y)), mean = (l) => { let x = 0, z = 0, n = 0; for (const A of l) for (let i = 0; i < A.pts.length; i += 2) { x += A.pts[i]; z += A.pts[i + 1]; n++; } return [x / n, z / n]; };
    const [x, z] = mean(top), [u, v] = mean([...down].filter((A) => A.y < low + 0.02)), L = Math.hypot(u - x, v - z); if (L < 0.1) continue;
    const nx = (u - x) / L, nz = (v - z) / L; let foot = 0, w0 = Infinity, w1 = -Infinity;
    for (const A of down) for (let i = 0; i < A.pts.length; i += 2) foot = Math.max(foot, (A.pts[i] - x) * nx + (A.pts[i + 1] - z) * nz);
    for (const A of top) for (let i = 0; i < A.pts.length; i += 2) { const s = (A.pts[i + 1] - z) * nx - (A.pts[i] - x) * nz; w0 = Math.min(w0, s); w1 = Math.max(w1, s); }
    if (foot > 4) continue; // (not one flight: the edging of a bed joins it to the next)
    flights.push([cm(x), cm(z), Math.round(nx * 1000) / 1000, Math.round(nz * 1000) / 1000, cm(w1 - w0), cm(P.y), cm(foot)]);
  }
  const order = (a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0];
  return { treads: out.sort(order), flights: flights.sort(order) };
}

// Openings in the building outlines, found in the drawn model: set-back doors and shop windows,
// arcades, passages through a building. Collision knows a building by its outline, a closed polygon;
// where the model draws no wall at body height on that line but one further in, or none until the
// far side, the outline is opened that far. src/collision.js cuts them out (cutOpenings).
//
// Part of the collision bake (tools/bake_collision.mjs): the result is stored in the header of
// public/data/collision-glb-segments.bin.
//
//   findOpenings(col, triangles) -> [{ solid, osm, pass, pts: [a, b, b2, a2] } or { solid, osm, all: true }]
//     col        buildCollision({ models, footprints, river }): outlines only
//     triangles  readGlbTriangles(glb)
//     solid      index in col.solids (the outlines come first and in a fixed order)
//     over       it overlaps one before it in the list, or was found in what those before it leave
//     all        a roof on posts: nothing of the outline stops anybody, the posts come back as drawn walls
//     pts        world x, z: a, b on the outline (in its direction), a2, b2 the matching points inside
//                (a recess) or on the far edge (pass: a passage)
//
// How: from every outline edge a ray goes in every 10 cm. It ends at the first drawn face that looks
// back at it. A face seen from behind means the ray is inside a hollow model: never opened. Then the
// same again from the edges of what is left (a corner between two arcades, the open end of a porch).

import { WALL_OUT, cutOpenings } from '../src/collision.js';

const LO = 0.4, HI = 1.6;         // m: body height, as in src/collision.js
export const OPENING = {
  step: 0.1,        // m between rays
  minWidth: 1.0,    // m between the drawn jambs (the player is 0.7 m wide)
  minDepth: 0.6,    // m behind the drawn face: less is a window between two piers, nobody steps into it
  maxDepth: 12,     // m: deeper only when it goes right through
  maxPass: 45,      // m
  rounds: 4,        // how often what is left is looked at again
  strip: 2.5,       // m: how thick a rest before an outer wall is
  roof: 0.6,        // of the rays: so many run clear through under a roof on posts
};

export function findOpenings(col, triangles, O = OPENING) {
  // the drawn walls at body height: plan segments with the way they look
  const CELL = 4, grid = new Map(), key = (i, j) => i * 100003 + j;
  for (const { pos, idx } of triangles) for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3], P = [[pos[a], pos[a + 1], pos[a + 2]], [pos[b], pos[b + 1], pos[b + 2]], [pos[c], pos[c + 1], pos[c + 2]]];
    const top = Math.max(P[0][1], P[1][1], P[2][1]), bot = Math.min(P[0][1], P[1][1], P[2][1]);
    if (top <= LO || bot >= HI) continue;
    const u = [0, 1, 2].map((k) => P[1][k] - P[0][k]), v = [0, 1, 2].map((k) => P[2][k] - P[0][k]);
    const nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0], nh = Math.hypot(nx, nz);
    if (nh < 1e-9 || nh < 0.7 * Math.hypot(nh, ny)) continue;
    // its extent on the plan, cut to the slab
    const pts = [];
    for (let k = 0; k < 3; k++) {
      const p = P[k], q = P[(k + 1) % 3]; if (p[1] >= LO && p[1] <= HI) pts.push([p[0], p[2]]);
      for (const y of [LO, HI]) if ((p[1] < y) !== (q[1] < y)) { const s = (y - p[1]) / (q[1] - p[1]); pts.push([p[0] + (q[0] - p[0]) * s, p[2] + (q[2] - p[2]) * s]); }
    }
    if (pts.length < 2) continue;
    const dx = -nz / nh, dz = nx / nh; let lo = Infinity, hi = -Infinity, A = null, B = null;
    for (const p of pts) { const s = p[0] * dx + p[1] * dz; if (s < lo) { lo = s; A = p; } if (s > hi) { hi = s; B = p; } }
    if (hi - lo < 0.02) continue;
    const seg = { ax: A[0], az: A[1], bx: B[0], bz: B[1], nx: nx / nh, nz: nz / nh };
    for (let i = Math.floor(Math.min(A[0], B[0]) / CELL); i <= Math.floor(Math.max(A[0], B[0]) / CELL); i++) for (let j = Math.floor(Math.min(A[1], B[1]) / CELL); j <= Math.floor(Math.max(A[1], B[1]) / CELL); j++) { const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(seg); }
  }
  /** first drawn face from (x, z) along (dx, dz): distance, negative when seen from behind; Infinity */
  function ray(x, z, dx, dz, max) {
    let best = max, sign = 0; const seen = new Set();
    for (let s = 0; s <= max + CELL; s += CELL / 2) {
      if (s - CELL > best) break;
      const i0 = Math.floor((x + dx * s) / CELL), j0 = Math.floor((z + dz * s) / CELL);
      for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) {
        const k = key(i, j); if (seen.has(k)) continue; seen.add(k);
        for (const g of grid.get(k) ?? []) {
          const ex = g.bx - g.ax, ez = g.bz - g.az, den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue;
          const t = ((g.ax - x) * ez - (g.az - z) * ex) / den, w = ((g.ax - x) * dz - (g.az - z) * dx) / den;
          if (t > 0 && t < best && w >= -0.01 && w <= 1.01) { best = t; sign = g.nx * dx + g.nz * dz < 0 ? 1 : -1; }
        }
      }
    }
    return sign === 0 ? Infinity : best * sign;
  }

  /** the openings of one solid as its rings are now; again: they have been cut before */
  function openingsOf(s, si, again) {
    const out = []; let rays = 0, clear = 0;
    const END = again ? -0.05 : 0.02; // how near an opening comes to the end of its edge: up to it, or what is left there is a splinter
    const taken = []; // far ends of passages already found from the other side
    s.rings.forEach((r) => { for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const ax = r[j], az = r[j + 1], L = Math.hypot(r[i] - ax, r[i + 1] - az); if (L < O.minWidth) continue;
      const ux = (r[i] - ax) / L, uz = (r[i + 1] - az) / L;
      let nx = uz, nz = -ux; // inwards
      const mx = ax + ux * L / 2, mz = az + uz * L / 2, holds = (x, z) => { const q = col.solidAt(x, z, 0.01, 1.8); return q === s || (q && inside(s, x, z)); };
      if (!holds(mx + nx * 0.05, mz + nz * 0.05)) { nx = -nx; nz = -nz; if (!holds(mx + nx * 0.05, mz + nz * 0.05)) continue; }
      const n = Math.floor(L / O.step), depth = new Float64Array(n), far = new Array(n).fill(null);
      for (let k = 0; k < n; k++) {
        const d = (k + 0.5) * L / n, px = ax + ux * d, pz = az + uz * d, sx = px - nx * (WALL_OUT + 0.12), sz = pz - nz * (WALL_OUT + 0.12);
        if (col.solidAt(sx, sz)) continue;                        // another building stands against this wall
        const end = exit(s, px, pz, nx, nz, r, j), h = ray(sx, sz, nx, nz, O.maxPass + 1) - 0.12;
        rays++;
        if (h <= 0) {                                 // seen from behind
          if (again && end && end.t <= O.strip && -h > end.t + WALL_OUT / 2) far[k] = end; // (the outer wall on the far side of a strip that was left before it)
          continue;
        }
        if (end && end.t > O.minDepth * 3 && h > end.t - 2 * WALL_OUT) clear++; // (a thin screen is no roof)
        if (end && h > end.t + 2 * WALL_OUT - 0.05) { if (end.t <= O.maxPass && !col.solidAt(end.x + nx * (WALL_OUT + 0.4), end.z + nz * (WALL_OUT + 0.4))) far[k] = end; continue; }
        if (h > O.minDepth && h <= O.maxDepth && (!end || h < end.t - 0.3)) depth[k] = h;
      }
      const w = L / n;
      // passages through a rest, whichever edges they leave by
      if (again) for (let k = 0; k < n;) {
        if (!far[k]) { k++; continue; }
        let e = k + 1, D = far[k].t; while (e < n && far[e] && Math.abs(far[e].t - far[e - 1].t) < 0.5) { D = Math.max(D, far[e].t); e++; }
        if ((e - k) * w >= O.minWidth) {
          const g0 = Math.max(END, k * w - WALL_OUT), g1 = Math.min(L - END, e * w + WALL_OUT), at = (d, t) => [ax + ux * d + nx * t, az + uz * d + nz * t];
          out.push({ solid: si, osm: s.osm, pass: true, pts: [at(g0, 0), at(g1, 0), at(g1, D), at(g0, D)] });
        }
        k = e;
      }
      // passages: runs that leave by one and the same edge
      else for (let k = 0; k < n;) {
        if (!far[k]) { k++; continue; }
        let e = k; while (e < n && far[e] && far[e].edge === far[k].edge) e++;
        const d0 = k * w, d1 = e * w;
        if (d1 - d0 >= O.minWidth) {
          const g0 = Math.max(END, d0 - WALL_OUT), g1 = Math.min(L - END, d1 + WALL_OUT), at = (d) => [ax + ux * d, az + uz * d];
          const A = at(g0), B = at(g1), E0 = exit(s, A[0], A[1], nx, nz, r, j), E1 = exit(s, B[0], B[1], nx, nz, r, j);
          if (E0 && E1 && E0.edge === E1.edge && !taken.some((t) => Math.hypot(t[0] - (A[0] + B[0]) / 2, t[1] - (A[1] + B[1]) / 2) < 1)) {
            out.push({ solid: si, osm: s.osm, pass: true, pts: [A, B, [E1.x, E1.z], [E0.x, E0.z]] });
            taken.push([(E0.x + E1.x) / 2, (E0.z + E1.z) / 2]);
          }
        }
        k = e;
      }
      // recesses: the largest rectangle in each run of rays that go in
      const bays = [];
      for (let k = 0; k < n;) {
        if (!depth[k]) { k++; continue; }
        let e = k; while (e < n && depth[e]) e++;
        // (and what is left of the run beside it, when that is wide enough too: a post stands in the middle of some)
        const widest = (from, to) => {
          let best = null;
          for (let p = from; p < to; p++) { let m = Infinity; for (let q = p; q < to; q++) { m = Math.min(m, depth[q]); const W = (q + 1 - p) * w; if (W < O.minWidth) continue; const area = W * m; if (!best || area > best.area) best = { area, p, q: q + 1, m }; } }
          if (!best) return;
          widest(from, best.p); bays.push({ d0: best.p * w, d1: best.q * w, m: best.m }); widest(best.q, to);
        };
        widest(k, e);
        k = e;
      }
      // an arcade: deep bays with only a pier between them, and nothing drawn behind the pier, are one
      // space (the piers then come back as drawn walls of their own, see glbWallSegments)
      for (let k = 0; k + 1 < bays.length;) {
        const p = bays[k], q = bays[k + 1], m = Math.min(p.m, q.m), gap = q.d0 - p.d1;
        let open = m > 1.5 && gap < 2.2;
        for (const f of [0.5, 0.7, 0.9]) if (open) { // looked at from both sides, a player's radius off the back
          const dep = Math.max(0.9, m * f - 0.35), x0 = ax + ux * (p.d1 - 0.3) + nx * (dep - WALL_OUT), z0 = az + uz * (p.d1 - 0.3) + nz * (dep - WALL_OUT);
          if (Math.abs(ray(x0, z0, ux, uz, gap + 0.7)) < gap + 0.6) open = f < 0.9 ? open : false;
        }
        if (open && m * (q.d1 - p.d0) < Math.max(p.m * (p.d1 - p.d0), q.m * (q.d1 - q.d0))) open = false; // (never at the cost of the deeper one)
        if (open) bays.splice(k, 2, { d0: p.d0, d1: q.d1, m }); else k++;
      }
      for (const best of bays) {
        let g0 = Math.max(END, best.d0 - WALL_OUT), g1 = Math.min(L - END, best.d1 + WALL_OUT); const D = best.m;
        // (at a corner narrower than square the bay's side would leave the building: that much shorter)
        const fits = (d) => [0.1, 0.3, 0.5, 0.7, 0.9, 1].every((t) => inside(s, ax + ux * d + nx * D * t, az + uz * d + nz * D * t));
        if (!again) { while (g1 - g0 > O.minWidth && !fits(g0)) g0 += O.step; while (g1 - g0 > O.minWidth && !fits(g1)) g1 -= O.step; }
        const at = (d, dep) => [ax + ux * d + nx * dep, az + uz * d + nz * dep], A2 = at(g0, D), B2 = at(g1, D);
        if (again || (fits(g0) && fits(g1))) out.push({ solid: si, osm: s.osm, pass: false, pts: [at(g0, 0), at(g1, 0), B2, A2] });
      }
    } });
    return !again && rays > 20 && clear > O.roof * rays ? [{ solid: si, osm: s.osm, all: true }] : out;
  }
  // two openings of one building that meet (round a corner): the larger as it is, the smaller cut out
  // of what that leaves (`over`)
  const size = (o) => Math.hypot(o.pts[0][0] - o.pts[1][0], o.pts[0][1] - o.pts[1][1]) * Math.hypot(o.pts[0][0] - o.pts[3][0], o.pts[0][1] - o.pts[3][1]);
  const round = (o) => ({ ...o, pts: o.pts.map((p) => p.map((v) => +v.toFixed(3))) });
  const first = [], over = [];
  col.solids.forEach((s, si) => {
    if (s.open || s.walkOnly || s.kind === 'prop' || s.base > LO) return;
    let out = openingsOf(s, si, false); if (!out.length) return;
    if (out[0].all) { first.push(out[0]); return; }
    const whole = s.rings, mine = [];
    for (const o of out.sort((a, b) => size(b) - size(a))) mine.push(round(mine.some((k) => !k.over && meet(k.pts, o.pts)) ? { ...o, over: true } : o));
    mine.sort((a, b) => !!a.over - !!b.over);
    try {
      for (let n = 0; n < O.rounds; n++) {
        s.rings = cutOpenings(whole, mine);
        out = openingsOf(s, si, true); if (!out.length) break;
        for (const o of out) mine.push(round({ ...o, over: true }));
      }
    } finally { s.rings = whole; }
    for (const o of mine) (o.over ? over : first).push(o);
  });
  return [...first, ...over];
}

function inside(s, x, z) { let c = false; for (const r of s.rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; }
/** where a ray from (x, z) on edge j0 of ring r0 first leaves the solid */
function exit(s, x, z, dx, dz, r0, j0) {
  let best = null;
  s.rings.forEach((r, ri) => { for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    if (r === r0 && j === j0) continue;
    const ex = r[i] - r[j], ez = r[i + 1] - r[j + 1], den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue;
    const t = ((r[j] - x) * ez - (r[j + 1] - z) * ex) / den, w = ((r[j] - x) * dz - (r[j + 1] - z) * dx) / den;
    if (t > 1e-6 && w >= 0 && w <= 1 && (!best || t < best.t)) best = { t, x: x + dx * t, z: z + dz * t, edge: `${ri}:${j}` };
  } });
  return best;
}
/** do two convex quads overlap? (separating axes) */
function meet(P, Q) {
  for (const S of [P, Q]) for (let i = 0; i < 4; i++) {
    const a = S[i], b = S[(i + 1) % 4], nx = -(b[1] - a[1]), nz = b[0] - a[0]; let p0 = Infinity, p1 = -Infinity, q0 = Infinity, q1 = -Infinity;
    for (const p of P) { const d = p[0] * nx + p[1] * nz; p0 = Math.min(p0, d); p1 = Math.max(p1, d); } for (const p of Q) { const d = p[0] * nx + p[1] * nz; q0 = Math.min(q0, d); q1 = Math.max(q1, d); }
    if (p1 <= q0 + 0.02 * Math.hypot(nx, nz) || q1 <= p0 + 0.02 * Math.hypot(nx, nz)) return false;
  }
  return true;
}

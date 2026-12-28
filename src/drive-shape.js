// The outline of the driveways, alleys and parking aisles: ways of the map that lie level with the sidewalk. Pure.
//
//   driveShape(roads, ways, streetAt, walkAt) -> { pieces, lines, ends }
//     roads, ways   ground.roads and the surface's ways (the same, run on past the edge of the map)
//     pieces        convex polygons [x, z, ...] that together are the asphalt
//     lines         its edge as runs of points [x, z, ...], the asphalt on the right; `closed` ones come back to their start
//     walkAt(x, z)  is a mapped walk paved there? Optional: a narrow one keeps its square end at a corner of the asphalt
//     ends          where a drive stops at nothing: { x, z, ux, uz (outwards), half, road }; streetAt(x, z): is a street there?
//
// The map gives middle lines with corners. Drawn as ribbons with a round blob at every end and bend they had zigzag
// sides, points and wedges. Here the pieces of one drive are joined first (its width changes over some metres), its
// bends become arcs whose two sides stay parallel, it ends square, and where one drive comes out of another, or crosses
// it, the inner corners are rounded.

const hyp = Math.hypot, INNER = 3, FILLET = 2.6, TAPER = 3.5, CELL = 8, TOL = 0.05;

export const isDrive = (r) => r.k === 'service' && !(r.l ?? 0) && !r.deck;

/** Do `r` and `o` (widths) join end to end at a node: the straightest pairs first. */
function chains(roads, ways) {
  const at = new Map(), ends = [], key = (x, z) => `${Math.round(x * 5)},${Math.round(z * 5)}`;
  // a way that bends where another one starts is taken apart there: the straight way on may be the other one
  const count = new Map(), parts = [];
  roads.forEach((r, i) => { if (isDrive(r)) for (let p = ways[i].pts, k = 0; k < p.length; k += 2) { const q = key(p[k], p[k + 1]); count.set(q, (count.get(q) ?? 0) + 1); } });
  roads.forEach((r, i) => {
    if (!isDrive(r)) return;
    const p = ways[i].pts; let from = 0;
    for (let k = 2; k < p.length; k += 2) if (k === p.length - 2 || (count.get(key(p[k], p[k + 1])) > 1 && key(p[k], p[k + 1]) !== key(p[from], p[from + 1]))) { parts.push({ road: i, pts: p.slice(from, k + 2), w: r.w }); from = k; }
  });
  parts.forEach((r, i) => {
    const p = r.pts, n = p.length;
    for (const last of [false, true]) {
      const e = last ? n - 2 : 0, q = last ? n - 4 : 2, L = hyp(p[q] - p[e], p[q + 1] - p[e + 1]) || 1, E = { part: i, road: r.road, last, x: p[e], z: p[e + 1], dx: (p[q] - p[e]) / L, dz: (p[q + 1] - p[e + 1]) / L, mate: null };
      ends.push(E); const k = key(E.x, E.z); (at.get(k) ?? at.set(k, []).get(k)).push(E);
    }
  });
  for (const list of at.values()) {
    const pairs = [];
    for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) if (list[a].part !== list[b].part) pairs.push([list[a].dx * list[b].dx + list[a].dz * list[b].dz, list[a], list[b]]);
    pairs.sort((p, q) => p[0] - q[0]);
    for (const [c, a, b] of pairs) if (!a.mate && !b.mate && (c < -0.5 || (list.length === 2 && c < 0.6))) { a.mate = b; b.mate = a; }
  }
  // one that ends on a narrower one: no wider there than that (its corners stood out on the other side)
  for (const list of at.values()) for (const e of list) if (!e.mate && list.length > 1) { const o = Math.max(...list.filter((q) => q !== e).map((q) => parts[q.part].w / 2)); if (o < parts[e.part].w / 2) e.most = o; }
  const slim = (l) => { // `l` starts at such an end
    const [A, B] = l, w = A.most, L = hyp(B.x - A.x, B.z - A.z), t = Math.min(0.9, TAPER / (L || 1)); return [{ x: A.x, z: A.z, h: w }, { x: A.x + (B.x - A.x) * t, z: A.z + (B.z - A.z) * t, h: A.h }, ...l.slice(1)];
  };
  const first = new Map(ends.map((e) => [`${e.part}${e.last}`, e])), used = new Set(), out = [];
  const run = (start) => { // from a free end on
    const line = []; let e = start;
    for (;;) {
      const i = e.part, p = parts[i].pts, h = parts[i].w / 2; used.add(i);
      const q = []; for (let k = 0; k < p.length; k += 2) q.push({ x: p[k], z: p[k + 1], h }); if (e.last) q.reverse();
      if (line.length) { // the wider one narrows towards the joint
        const a = line[line.length - 1], b = q[0], w = Math.min(a.h, b.h);
        for (const [l, from, to] of [[line, line.length - 1, line.length - 2], [q, 0, 1]]) if (l[from].h > w + 0.05) { const A = l[from], B = l[to], L = hyp(B.x - A.x, B.z - A.z), t = Math.min(0.6, TAPER / (L || 1)); l.splice(l === q ? 1 : line.length - 1, 0, { x: A.x + (B.x - A.x) * t, z: A.z + (B.z - A.z) * t, h: A.h }); }
        line[line.length - 1] = { ...a, h: w }; q.shift();
      }
      line.push(...q);
      const out_ = first.get(`${i}${!e.last}`), m = out_.mate; if (!m || used.has(m.part)) {
        if (m && m === start && line.length > 2) { // a ring: it starts in the middle of a side, where both its ends lie alike
          const [A, B] = line, c = { x: (A.x + B.x) / 2, z: (A.z + B.z) / 2, h: Math.min(A.h, B.h) }; return { line: [c, ...line.slice(1), { ...c }], a: start, b: out_ };
        }
        let l = line; if (start.most) { l[0].most = start.most; l = slim(l); } if (out_.most) { l = [...l].reverse(); l[0].most = out_.most; l = slim(l).reverse(); }
        return { line: l, a: start, b: out_ };
      }
      e = m;
    }
  };
  for (const e of ends) if (!e.mate && !used.has(e.part)) out.push(run(e));
  for (const e of ends) if (!used.has(e.part)) out.push(run(e)); // a ring
  return out;
}

/** The bends as arcs. */
function smooth(line) {
  const p = line.filter((v, i) => !i || hyp(v.x - line[i - 1].x, v.z - line[i - 1].z) > 0.02), out = [p[0]];
  for (let i = 1; i + 1 < p.length; i++) {
    const a = p[i - 1], b = p[i], c = p[i + 1], L = hyp(b.x - a.x, b.z - a.z), M = hyp(c.x - b.x, c.z - b.z);
    const ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, vx = (c.x - b.x) / M, vz = (c.z - b.z) / M, turn = Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz), T = Math.abs(turn);
    if (T < 0.06 || T > 2.9) { out.push(b); continue; }
    const tan = Math.tan(T / 2), most = Math.min(i === 1 ? L * 0.9 : L * 0.48, i + 2 === p.length ? M * 0.9 : M * 0.48), leg = Math.min(most, (b.h + INNER) * tan, (0.75 * b.h) / Math.max(0.05, 1 / Math.cos(T / 2) - 1) * tan), r = leg / tan;
    const ax = b.x - ux * leg, az = b.z - uz * leg, s = Math.sign(turn), ox = ax - uz * r * s, oz = az + ux * r * s, n = Math.max(2, Math.ceil(T / 0.16)), a0 = Math.atan2(az - oz, ax - ox);
    for (let k = 0; k <= n; k++) { const t = a0 + (turn * k) / n; out.push({ x: ox + Math.cos(t) * r, z: oz + Math.sin(t) * r, h: b.h, sharp: r < b.h }); }
  }
  if (p.length > 1) out.push(p[p.length - 1]);
  return out;
}

const area2 = (q) => { let a = 0; for (let i = 0; i < q.length; i += 2) { const j = (i + 2) % q.length; a += q[i] * q[j + 1] - q[j] * q[i + 1]; } return a; };
const convex = (q) => { let s = 0; for (let i = 0; i < q.length; i += 2) { const j = (i + 2) % q.length, k = (i + 4) % q.length, c = (q[j] - q[i]) * (q[k + 1] - q[j + 1]) - (q[j + 1] - q[i + 1]) * (q[k] - q[j]); if (c < -1e-6) return false; if (c > 1e-6) s++; } return s > 0; };
const inside = (q, x, z) => { for (let i = 0; i < q.length; i += 2) { const j = (i + 2) % q.length; if ((q[j] - q[i]) * (z - q[i + 1]) - (q[j + 1] - q[i + 1]) * (x - q[i]) < 0) return false; } return true; };

/** The drives as pieces side by side, before their inner corners are rounded, and where they stop at nothing. */
function laid(roads, ways, streetAt) {
  const pieces = [], grid = new Map(), ends = [];
  const cells = (x0, z0, x1, z1, f) => { for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) f(i * 100003 + j); };
  const add = (q) => {
    if (area2(q) < 0) { const o = []; for (let i = q.length - 2; i >= 0; i -= 2) o.push(q[i], q[i + 1]); q = o; }
    if (area2(q) < 1e-3) return;
    if (!convex(q)) { if (q.length === 6) return; for (let k = 2; k + 3 < q.length; k += 2) add([q[0], q[1], q[k], q[k + 1], q[k + 2], q[k + 3]]); return; }
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let i = 0; i < q.length; i += 2) { x0 = Math.min(x0, q[i]); x1 = Math.max(x1, q[i]); z0 = Math.min(z0, q[i + 1]); z1 = Math.max(z1, q[i + 1]); }
    const p = { q, x0, x1, z0, z1, id: pieces.length }; pieces.push(p); cells(x0, z0, x1, z1, (k) => (grid.get(k) ?? grid.set(k, []).get(k)).push(p));
  };
  const covered = (x, z, not = null) => (grid.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL)) ?? []).some((p) => p !== not && x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 && inside(p.q, x, z));

  const runs = chains(roads, ways).map((c) => ({ ...c, line: smooth(c.line) }));
  for (const { line } of runs) {
    const n = line.length, cross = [];
    for (let i = 0; i < n; i++) {
      const a = line[Math.max(0, i - 1)], b = line[i], c = line[Math.min(n - 1, i + 1)];
      let ux = b.x - a.x, uz = b.z - a.z, vx = c.x - b.x, vz = c.z - b.z; const L = hyp(ux, uz), M = hyp(vx, vz);
      if (L > 1e-6) { ux /= L; uz /= L; } else { ux = vx / M; uz = vz / M; } if (M > 1e-6) { vx /= M; vz /= M; } else { vx = ux; vz = uz; }
      let mx = uz + vz, mz = -ux - vx; const l = hyp(mx, mz) || 1; mx /= l; mz /= l; const k = b.h * Math.min(1.5, 1 / Math.max(0.5, mx * vz - mz * vx));
      cross.push([b.x + mx * k, b.z + mz * k, b.x - mx * k, b.z - mz * k]);
      if (b.sharp) { const q = []; for (let t = 0; t < 20; t++) q.push(b.x + Math.cos(t * Math.PI / 10) * b.h, b.z + Math.sin(t * Math.PI / 10) * b.h); add(q); }
    }
    for (let i = 0; i + 1 < n; i++) { const a = cross[i], b = cross[i + 1]; add([a[0], a[1], b[0], b[1], b[2], b[3], a[2], a[3]]); }
  }
  // ends that lie on no other drive and on no street (nor on a motorway's slip road, which lies as high as the sidewalk)
  const others = roads.map((r, i) => (r.k === 'service' ? null : ways[i].pts)); // (of any level: what crosses above is painted there too)
  const onRoad = (x, z) => others.some((p, i) => { if (p) for (let k = 0, h = roads[i].w / 2 + 0.3; k + 3 < p.length; k += 2) { const ex = p[k + 2] - p[k], ez = p[k + 3] - p[k + 1], t = Math.max(0, Math.min(1, ((x - p[k]) * ex + (z - p[k + 1]) * ez) / (ex * ex + ez * ez || 1))); if (hyp(p[k] + ex * t - x, p[k + 1] + ez * t - z) < h) return true; } return false; });
  for (const { line, a, b } of runs) for (const [e, p, q] of [[a, line[0], line[1]], [b, line[line.length - 1], line[line.length - 2]]]) {
    if (e.mate || !q) continue;
    const L = hyp(p.x - q.x, p.z - q.z) || 1, ux = (p.x - q.x) / L, uz = (p.z - q.z) / L;
    if (covered(p.x + ux * 0.4, p.z + uz * 0.4) || streetAt(p.x + ux * 0.5, p.z + uz * 0.5) || [-1, 0, 1].some((t) => onRoad(p.x + ux * 0.35 * Math.abs(t) - uz * p.h * t, p.z + uz * 0.35 * Math.abs(t) + ux * p.h * t))) continue;
    ends.push({ x: p.x, z: p.z, ux, uz, half: p.h, road: e.road });
  }
  return { pieces, grid, ends, cells, add, covered };
}

/** `ends` alone (what closes a dead end stands there: src/street-furniture-place.js). */
export const driveEnds = (roads, ways, streetAt = () => false) => laid(roads, ways, streetAt).ends;

export function driveShape(roads, ways, streetAt = () => false, walkAt = null) {
  const { pieces, grid, ends, cells, add, covered } = laid(roads, ways, streetAt);

  // ---- the edge of them all: what of each piece's sides has asphalt on one side only
  const segs = [], ts = [];
  for (const p of pieces) for (let i = 0; i < p.q.length; i += 2) {
    const q = p.q, j = (i + 2) % q.length, ax = q[i], az = q[i + 1], ex = q[j] - ax, ez = q[j + 1] - az, L = hyp(ex, ez); if (L < 1e-3) continue;
    ts.length = 0; ts.push(0, 1); const near = new Set(), same = [];
    cells(Math.min(ax, q[j]) - 0.05, Math.min(az, q[j + 1]) - 0.05, Math.max(ax, q[j]) + 0.05, Math.max(az, q[j + 1]) + 0.05, (k) => { for (const o of grid.get(k) ?? []) if (o !== p) near.add(o); });
    for (const { q: o, id } of near) for (let u = 0; u < o.length; u += 2) {
      const v = (u + 2) % o.length, fx = o[v] - o[u], fz = o[v + 1] - o[u + 1], den = ex * fz - ez * fx, off = Math.abs((o[u] - ax) * ez - (o[u + 1] - az) * ex) / L;
      if (Math.abs(den) < 0.002 * L * hyp(fx, fz)) { if (off < 0.01) { const t0 = ((o[u] - ax) * ex + (o[u + 1] - az) * ez) / (L * L), t1 = ((o[v] - ax) * ex + (o[v + 1] - az) * ez) / (L * L); for (const t of [t0, t1]) if (t > 0 && t < 1) ts.push(t); if (id < p.id) same.push([Math.min(t0, t1), Math.max(t0, t1)]); } continue; }
      const t = ((o[u] - ax) * fz - (o[u + 1] - az) * fx) / den, w = ((o[u] - ax) * ez - (o[u + 1] - az) * ex) / den; if (t > 0 && t < 1 && w > -0.02 && w < 1.02) ts.push(t);
    }
    ts.sort((a, b) => a - b); const nx = ez / L, nz = -ex / L; // outwards: a positive polygon has its inside on the right
    let from = -1, to = 0; const flush = () => { if (from >= 0 && (to - from) * L > 0.02) segs.push({ ax: ax + ex * from, az: az + ez * from, bx: ax + ex * to, bz: az + ez * to }); from = -1; };
    for (let k = 0; k + 1 < ts.length; k++) {
      if (ts[k + 1] - ts[k] < 1e-5) continue; const t = (ts[k] + ts[k + 1]) / 2;
      if (covered(ax + ex * t + nx * 0.015, az + ez * t + nz * 0.015, p) || same.some(([a, b]) => t > a && t < b)) { flush(); continue; }
      if (from < 0) from = ts[k]; to = ts[k + 1];
    }
    flush();
  }
  // ---- end to start, into lines
  const at = new Map(), k2 = (x, z) => `${Math.round(x / TOL)},${Math.round(z / TOL)}`, next = new Int32Array(segs.length).fill(-1), prev = new Int32Array(segs.length).fill(-1);
  segs.forEach((s, i) => { const k = k2(s.ax, s.az); (at.get(k) ?? at.set(k, []).get(k)).push(i); });
  segs.forEach((s, i) => { let best = -1, bd = 0.08; const cx = Math.round(s.bx / TOL), cz = Math.round(s.bz / TOL); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const j of at.get(`${cx + a},${cz + b}`) ?? []) { if (j === i || prev[j] >= 0) continue; const d = hyp(segs[j].ax - s.bx, segs[j].az - s.bz); if (d < bd) { bd = d; best = j; } } if (best >= 0) { next[i] = best; prev[best] = i; } });
  const lines = [], used = new Uint8Array(segs.length), walk = (i0) => { const pts = [segs[i0].ax, segs[i0].az]; let i = i0; while (i >= 0 && !used[i]) { used[i] = 1; pts.push(segs[i].bx, segs[i].bz); i = next[i]; } lines.push(rounded(tidy(pts, i === i0), i === i0)); };
  for (let i = 0; i < segs.length; i++) if (prev[i] < 0) walk(i);
  for (let i = 0; i < segs.length; i++) if (!used[i]) walk(i);

  /** Points a hair apart, and those on a straight line, left out. */
  function tidy(pts, closed) {
    const o = [pts[0], pts[1]];
    for (let i = 2; i < pts.length; i += 2) {
      const n = o.length; if (hyp(pts[i] - o[n - 2], pts[i + 1] - o[n - 1]) < 0.04) continue;
      if (n >= 4) { const ax = o[n - 4], az = o[n - 3], ex = pts[i] - ax, ez = pts[i + 1] - az, l = hyp(ex, ez) || 1; if (Math.abs((o[n - 2] - ax) * ez - (o[n - 1] - az) * ex) / l < 0.012 && (o[n - 2] - ax) * ex + (o[n - 1] - az) * ez > 0) { o.length = n - 2; } }
      o.push(pts[i], pts[i + 1]);
    }
    if (closed && hyp(o[0] - o[o.length - 2], o[1] - o[o.length - 1]) < 0.09) o.length -= 2;
    return o;
  }
  /** Does a walk narrower than the arc run along one side of the corner? The arc made a tongue of its end: it goes up to the asphalt square. */
  function tongue(cx, cz, ux, uz, vx, vz, leg) {
    if (!walkAt) return false;
    const at = (a, b) => walkAt(cx - ux * a + vx * b, cz - uz * a + vz * b); // a, b m from the corner along its two sides, on the ground between them
    return at(0.3, 0.3) && at(leg, 0.3) !== at(0.3, leg);
  }
  /** The inner corners (the ground between two drives points into the asphalt) as arcs; what they add to it goes into `pieces`. */
  function rounded(p, closed) {
    const n = p.length / 2, out = []; if (n < 3) return { pts: p, closed };
    const P = (i) => { const k = ((i % n) + n) % n; return [p[k * 2], p[k * 2 + 1]]; }, legs = (i, d) => { // straight on (within 10 degrees) from corner i
      const [cx, cz] = P(i), [ax, az] = P(i + d), l0 = hyp(ax - cx, az - cz) || 1, ux = (ax - cx) / l0, uz = (az - cz) / l0; let len = l0, k = i + d;
      for (let g = 0; g < 12 && len < 8; g++) { if (!closed && (k + d < 0 || k + d >= n)) break; const [bx, bz] = P(k), [qx, qz] = P(k + d), l = hyp(qx - bx, qz - bz); if (((qx - bx) * ux + (qz - bz) * uz) / l < 0.985) return len * 0.5; len += l; k += d; }
      return len * 0.95;
    };
    for (let i = 0; i < n; i++) {
      const [cx, cz] = P(i); if (!closed && (i === 0 || i === n - 1)) { out.push(cx, cz); continue; }
      const [ax, az] = P(i - 1), [bx, bz] = P(i + 1), L = hyp(cx - ax, cz - az), M = hyp(bx - cx, bz - cz), ux = (cx - ax) / L, uz = (cz - az) / L, vx = (bx - cx) / M, vz = (bz - cz) / M;
      const turn = Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz); // > 0: to the right on the map, round the asphalt; < 0: an inner corner
      if (turn > -0.35 || turn < -2.7) { out.push(cx, cz); continue; }
      const T = -turn, tan = Math.tan(T / 2), leg = Math.min(FILLET * tan, legs(i, -1), legs(i, 1), tongue(cx, cz, ux, uz, vx, vz, FILLET * tan) ? 0.45 * tan : Infinity), r = leg / tan; if (r < 0.25) { out.push(cx, cz); continue; }
      const sx = cx - ux * leg, sz = cz - uz * leg, ox = sx + uz * r, oz = sz - ux * r, a0 = Math.atan2(sz - oz, sx - ox), m = Math.max(3, Math.ceil(T / 0.2)); let px = sx, pz = sz;
      // points of the edge between the arc's foot and the corner go (they made it run on into the asphalt and back)
      while (out.length > 2) { const qx = out[out.length - 2], qz = out[out.length - 1], d = (cx - qx) * ux + (cz - qz) * uz; if (d < leg - 0.01 && d > -0.01) out.length -= 2; else break; }
      out.push(sx, sz);
      for (let k = 1; k <= m; k++) { const a = a0 - (T * k) / m, qx = ox + Math.cos(a) * r, qz = oz + Math.sin(a) * r; add([cx, cz, px, pz, qx, qz]); out.push(qx, qz); px = qx; pz = qz; }
      while (i + 1 < n - (closed ? 0 : 1)) { const [qx, qz] = P(i + 1), d = (qx - cx) * vx + (qz - cz) * vz; if (d < leg - 0.01 && d > 0) i++; else break; }
    }
    return { pts: out, closed };
  }
  const r3 = (v) => Math.round(v * 1000) / 1000;
  return { pieces: pieces.map((p) => p.q.map(r3)), lines: lines.map((l) => ({ pts: l.pts.map(r3), closed: l.closed })), ends };
}

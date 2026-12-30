// What src/occlusion.js may hide things behind, found once in the bake (npm run collision):
//
// Sheets: long upright rectangles that run INSIDE whole rows of buildings, from the ground up to a height the solid
// mass has everywhere along them. Who stands outside and looks through a point of a sheet has to look through a wall
// first, so a sheet hides like a wall, and one covers a whole block. The walls themselves cannot do that from afar: each
// is drawn half a metre inside its outline, so every joint of a row leaves a slit, and the pieces of a bay window are
// narrower than a pixel of the buffer (at Kenmore 60,000 triangles came in through such slits).
//
// Bare edges: walls of an outline that are not really drawn (an open passage, a roof lower than the manifest says).
// They are left out, or things behind them would vanish in sight. `lower`: solids whose walls end a little under their top.
//
// Both are proven on the drawn triangles: from points on them, a ray outward has to meet a drawn face that looks outward
// before it leaves the solid mass.

const MIN_TOP = 4.5, MIN_LENGTH = 16, MIN_AREA = 200; // m, m2: with the 2,700 smaller ones not one more piece was hidden in six street views
const REACH = 360;        // m: how far a sheet may run from the building it was found at
const JOINT = 0.2;        // m: every outline counts so much bigger: the drawn walls stand 0.25 to 0.3 m out, so joints are closed
const SIDE = 0.6;         // m: clear mass on both sides of a sheet
const BESIDE = 12;        // m: two sheets this near each other do the same
const END = 0.5;          // m: a sheet stops so far before the end of the mass
const UNDER = { volume: 0.2, footprint: 1.6 }; // m under the recorded top (as in src/occlusion.js)
const RASTER = 0.5, CELL = 4;

/** Drawn faces that are not flat, and which rays cross them. */
function drawnFaces(meshes) {
  const T = [];
  for (const { pos, idx } of meshes) for (let i = 0; i + 2 < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (!(Math.abs(ny) < 0.95 * Math.hypot(nx, ny, nz))) continue;
    T.push(pos[a], pos[a + 1], pos[a + 2], ux, uy, uz, vx, vy, vz);
  }
  const F = Float64Array.from(T), grid = new Map(), key = (x, z) => (x + 5000) * 10000 + z + 5000;
  for (let t = 0; t < F.length; t += 9) {
    const x0 = F[t] + Math.min(0, F[t + 3], F[t + 6]), x1 = F[t] + Math.max(0, F[t + 3], F[t + 6]), z0 = F[t + 2] + Math.min(0, F[t + 5], F[t + 8]), z1 = F[t + 2] + Math.max(0, F[t + 5], F[t + 8]);
    for (let x = Math.floor(x0 / CELL); x <= Math.floor(x1 / CELL); x++) for (let z = Math.floor(z0 / CELL); z <= Math.floor(z1 / CELL); z++) { const k = key(x, z), l = grid.get(k); if (l) l.push(t); else grid.set(k, [t]); }
  }
  /** Does a drawn face that looks along (dx, dz) cross the way of `far` metres from the point in that direction? */
  return (x, y, z, dx, dz, far) => {
    let lx = NaN, lz = NaN;
    for (let s = 0; ; s += CELL / 2) {
      const at = Math.min(s, far), cx = Math.floor((x + dx * at) / CELL), cz = Math.floor((z + dz * at) / CELL);
      if (cx !== lx || cz !== lz) {
        // (a step may cut a corner of a cell: its neighbours along the way too)
        for (const [ex, ez] of Number.isNaN(lx) || cx === lx || cz === lz ? [[cx, cz]] : [[cx, cz], [lx, cz], [cx, lz]]) for (const t of grid.get(key(ex, ez)) ?? []) {
          const ux = F[t + 3], uy = F[t + 4], uz = F[t + 5], vx = F[t + 6], vy = F[t + 7], vz = F[t + 8];
          const nx = uy * vz - uz * vy, nz = ux * vy - uy * vx, det = dx * nx + dz * nz;
          if (det < 1e-9) continue; // looks the other way
          const wx = x - F[t], wy = y - F[t + 1], wz = z - F[t + 2], ny = uz * vx - ux * vz, h = -(wx * nx + wy * ny + wz * nz) / det;
          if (h < -0.02 || h > far) continue;
          const qx = wx + dx * h, qz = wz + dz * h, uu = ux * ux + uy * uy + uz * uz, vv = vx * vx + vy * vy + vz * vz, uv = ux * vx + uy * vy + uz * vz, wu = qx * ux + wy * uy + qz * uz, wv = qx * vx + wy * vy + qz * vz, D = uu * vv - uv * uv;
          const a = (wu * vv - wv * uv) / D, b = (wv * uu - wu * uv) / D;
          if (a > -0.003 && b > -0.003 && a + b < 1.003) return true;
        }
        lx = cx; lz = cz;
      }
      if (s >= far) return false;
    }
  };
}

/** solids: collision's. skip: ids of buildings one can see through. outlines: the walls src/occlusion.js would use. */
export function findSheets(solids, meshes, skip, outlines) {
  const mass = solids.filter((s) => (s.kind === 'volume' || s.kind === 'footprint') && !s.open && !s.walkOnly && !skip.has(s.osm))
    .map((s) => ({ s, base: s.base, top: s.top - UNDER[s.kind] })).sort((a, b) => a.base - b.base);
  const drawn = drawnFaces(meshes);

  // how high the mass is solid from the ground, on a raster: where a ray leaves it
  let X0 = Infinity, X1 = -Infinity, Z0 = Infinity, Z1 = -Infinity;
  for (const { s } of mass) { X0 = Math.min(X0, s.minX); X1 = Math.max(X1, s.maxX); Z0 = Math.min(Z0, s.minZ); Z1 = Math.max(Z1, s.maxZ); }
  X0 -= 2; Z0 -= 2; const W = Math.ceil((X1 + 2 - X0) / RASTER), H = Math.ceil((Z1 + 2 - Z0) / RASTER), high = new Float32Array(W * H), xs = [];
  for (const { s, base, top } of mass) for (let r = Math.floor((s.minZ - Z0) / RASTER); r <= (s.maxZ - Z0) / RASTER; r++) {
    const z = Z0 + (r + 0.5) * RASTER; xs.length = 0;
    for (const g of s.rings) for (let i = 0, n = g.length, j = n - 2; i < n; j = i, i += 2) if ((g[i + 1] > z) !== (g[j + 1] > z)) xs.push(g[i] + (g[j] - g[i]) * (z - g[i + 1]) / (g[j + 1] - g[i + 1]));
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let c = Math.ceil((xs[k] - X0) / RASTER - 0.5); c <= (xs[k + 1] - X0) / RASTER - 0.5; c++) { const p = r * W + c; if (base <= high[p] + 0.6 && top > high[p]) high[p] = top; }
  }
  const solidAt = (x, z) => high[Math.floor((z - Z0) / RASTER) * W + Math.floor((x - X0) / RASTER)] ?? 0;
  /** Behind something drawn, for whoever stands outside in the direction (dx, dz)? */
  const behind = (x, y, z, dx, dz) => {
    let far = 0, out = 0;
    // one raster cell of air is a joint; three in a row are outside
    for (; far < 150 && out < 3; far += RASTER) out = solidAt(x + dx * far, z + dz * far) > y ? 0 : out + 1;
    return drawn(x, y, z, dx, dz, far); // (the drawn wall stands 0.3 m outside the mass, and a raster cell may be off by its size)
  };

  // ---- the walls of the outlines that are not drawn ----------------------------------------------
  const bare = [], lower = [];
  for (const o of outlines) {
    const from = Math.max(0.4, o.y0), ys = []; let top = o.y1;
    for (let k = 0, n = Math.max(1, Math.round((o.y1 - 1.5 - from) / 1.5)); k <= n && o.y1 - 1.5 > from; k++) ys.push(from + (o.y1 - 1.5 - from) * (k / n));
    for (const d of [1, 0.6, 0.3, 0.03]) if (o.y1 - d > from) ys.push(o.y1 - d);
    for (let i = 0; i < o.n; i++) {
      if (!o.ok[i]) continue;
      const j = (i + 1) % o.n, L = Math.hypot(o.x[j] - o.x[i], o.z[j] - o.z[i]), m = Math.max(2, Math.round(L / 1.5)), end = 1.1 / Math.max(L, 2.2); // (its ends stand behind the next wall)
      const good = (y) => { for (let a = 0; a < m; a++) { const f = Math.min(1 - end, Math.max(end, (a + 0.5) / m)); if (!behind(o.x[i] + (o.x[j] - o.x[i]) * f, y, o.z[i] + (o.z[j] - o.z[i]) * f, o.nx[i], o.nz[i])) return false; } return true; };
      const at = ys.findIndex((y) => !good(y));
      // seen only just under its top (a cornice, a sloping edge): the building counts as so much lower
      if (at > 0 && o.y1 - ys[at - 1] < 1.6) top = Math.min(top, ys[at - 1]); else if (at >= 0) bare.push([o.solid, i]);
    }
    if (top < o.y1) lower.push([o.solid, Math.floor(top * 20) / 20]);
  }

  // ---- how high the mass is along a line ----------------------------------------------------------
  const G = 40, by = new Map(), gk = (x, z) => (x + 500) * 1000 + z + 500;
  mass.forEach((m, i) => { const s = m.s; for (let x = Math.floor((s.minX - 1) / G); x <= Math.floor((s.maxX + 1) / G); x++) for (let z = Math.floor((s.minZ - 1) / G); z <= Math.floor((s.maxZ + 1) / G); z++) { const k = gk(x, z), l = by.get(k); if (l) l.push(i); else by.set(k, [i]); } });
  const seen = new Uint32Array(mass.length); let round = 0;
  /** [t, height from there on, ...] along the line, t in metres from the point; the least of three lines side by side. */
  function profile(px, pz, dx, dz) {
    const cuts = new Set([-REACH, REACH]), lists = [];
    for (const side of [-SIDE, 0, SIDE]) {
      const ox = px - dz * side, oz = pz + dx * side, spans = []; round++;
      for (let t = -REACH; t <= REACH; t += G / 3) for (const i of by.get(gk(Math.floor((ox + dx * t) / G), Math.floor((oz + dz * t) / G))) ?? []) {
        if (seen[i] === round) continue; seen[i] = round;
        const { s, base, top } = mass[i], hits = [];
        for (const g of s.rings) for (let a = 0, n = g.length, b = n - 2; a < n; b = a, a += 2) {
          const da = (g[a] - ox) * dz - (g[a + 1] - oz) * dx, db = (g[b] - ox) * dz - (g[b + 1] - oz) * dx;
          if ((da > 0) !== (db > 0)) { const f = da / (da - db); hits.push((g[a] + (g[b] - g[a]) * f - ox) * dx + (g[a + 1] + (g[b + 1] - g[a + 1]) * f - oz) * dz); }
        }
        hits.sort((a, b) => a - b);
        for (let k = 0; k + 1 < hits.length; k += 2) { const e = { a: hits[k] - JOINT, b: hits[k + 1] + JOINT, base, top, i }; spans.push(e); cuts.add(e.a); cuts.add(e.b); }
      }
      spans.sort((a, b) => a.base - b.base); lists.push(spans);
    }
    const at = [...cuts].filter((t) => t >= -REACH && t <= REACH).sort((a, b) => a - b), out = [];
    for (let k = 0; k + 1 < at.length; k++) {
      const t = (at[k] + at[k + 1]) / 2; let least = Infinity;
      for (const spans of lists) { let h = 0; for (const e of spans) if (e.a < t && e.b > t && e.base <= h + 0.6 && e.top > h) h = e.top; least = Math.min(least, h); }
      out.push([at[k], at[k + 1], least]);
    }
    return out;
  }
  /** The biggest rectangles under a profile that touch [from, to]. */
  function rectangles(P, from, to) {
    const out = [], open = [];
    for (let k = 0; k <= P.length; k++) {
      const h = k < P.length ? P[k][2] : 0, t = k < P.length ? P[k][0] : REACH; let start = t;
      while (open.length && open[open.length - 1].h > h) { const o = open.pop(); start = o.t; if (o.h >= MIN_TOP && t - o.t >= MIN_LENGTH + 2 * END && (t - o.t - 2 * END) * o.h >= MIN_AREA && o.t < to && t > from) out.push({ a: o.t + END, b: t - END, h: o.h }); }
      if (h > 0 && !(open.length && open[open.length - 1].h === h)) open.push({ t: start, h });
    }
    return out;
  }
  /** A point of a sheet that can be seen from outside, or null. */
  function hole(r) {
    const { px, pz, dx, dz } = r;
    for (let n = Math.max(1, Math.ceil((r.h - 0.55) / 2.5)), k = 0; k <= n; k++) {
      const y = 0.5 + (r.h - 0.55) * (k / n);
      for (let m = Math.max(1, Math.ceil((r.b - r.a) / 2)), a = 0; a <= m; a++) {
        const t = r.a + 0.2 + (r.b - r.a - 0.4) * (a / m), x = px + dx * t, z = pz + dz * t;
        for (const [ex, ez] of [[-dz, dx], [dz, -dx], [0.7071 * (dx - dz), 0.7071 * (dz + dx)], [0.7071 * (dx + dz), 0.7071 * (dz - dx)], [-0.7071 * (dx - dz), -0.7071 * (dz + dx)], [-0.7071 * (dx + dz), -0.7071 * (dz - dx)]]) if (!behind(x, y, z, ex, ez)) return { t, y };
      }
    }
    return null;
  }

  const found = [];
  for (const { s } of mass) {
    if (s.base > 0.5) continue;
    // lines along the longest wall and across it, a few beside each other, through the building
    const g = s.rings[0]; let best = 0, dx = 1, dz = 0;
    for (let i = 0, n = g.length, j = n - 2; i < n; j = i, i += 2) { const L = Math.hypot(g[i] - g[j], g[i + 1] - g[j + 1]); if (L > best) { best = L; dx = (g[i] - g[j]) / L; dz = (g[i + 1] - g[j + 1]) / L; } }
    for (const [ex, ez] of [[dx, dz], [-dz, dx]]) {
      let lo = Infinity, hi = -Infinity, from = Infinity, to = -Infinity;
      for (let i = 0; i < g.length; i += 2) { const q = -g[i] * ez + g[i + 1] * ex, t = g[i] * ex + g[i + 1] * ez; lo = Math.min(lo, q); hi = Math.max(hi, q); from = Math.min(from, t); to = Math.max(to, t); }
      const n = Math.max(1, Math.min(9, Math.round((hi - lo) / 9)));
      for (let k = 0; k < n; k++) {
        const q = lo + (hi - lo) * ((k + 0.5) / n), mid = (from + to) / 2, px = ex * mid - ez * q, pz = ez * mid + ex * q;
        const P = profile(px, pz, ex, ez);
        for (const r of rectangles(P, from - mid, to - mid)) found.push({ px, pz, dx: ex, dz: ez, a: r.a, b: r.b, h: r.h });
      }
    }
  }
  // the big ones first; one that adds next to nothing to those kept is left out
  found.sort((a, b) => (b.b - b.a) * b.h - (a.b - a.a) * a.h);
  const kept = [];
  const adds = (r) => {
    // what of its length do sheets beside it leave uncovered?
    const ax = r.px + r.dx * r.a, az = r.pz + r.dz * r.a, bx = r.px + r.dx * r.b, bz = r.pz + r.dz * r.b, L = r.b - r.a, parts = [];
    for (const k of kept) {
      const turn = k.dx * r.dx + k.dz * r.dz;
      if (Math.abs(turn) < 0.97 || k.h < r.h - 1.5) continue;
      const beside = (x, z) => Math.abs((x - k.px) * k.dz - (z - k.pz) * k.dx), t0 = (k.px + k.dx * k.a - ax) * r.dx + (k.pz + k.dz * k.a - az) * r.dz, t1 = (k.px + k.dx * k.b - ax) * r.dx + (k.pz + k.dz * k.b - az) * r.dz;
      const from = Math.max(0, Math.min(t0, t1)), to = Math.min(L, Math.max(t0, t1));
      if (to - from < 1 || Math.min(beside(ax + r.dx * from, az + r.dz * from), beside(ax + r.dx * to, az + r.dz * to)) > BESIDE) continue;
      parts.push([from, to]);
    }
    parts.sort((a, b) => a[0] - b[0]);
    let open = 0, at = 0;
    for (const [from, to] of parts) { if (from > at) open += from - at; if (to > at) at = to; }
    return open + Math.max(0, L - at) >= Math.max(MIN_LENGTH, L * 0.15);
  };
  for (let q = 0; q < found.length; q++) {
    let r = found[q];
    for (let round = 0; r && round < 6; round++) {
      if (r.h < MIN_TOP || r.b - r.a < MIN_LENGTH || (r.b - r.a) * r.h < MIN_AREA || !adds(r)) { r = null; break; }
      const seen = hole(r);
      if (!seen) break;
      // seen high up: lower; else the longer part beside the hole
      if (seen.y > MIN_TOP + 0.8) r = { ...r, h: seen.y - 0.8 };
      else r = seen.t - r.a > r.b - seen.t ? { ...r, b: seen.t - 1.5 } : { ...r, a: seen.t + 1.5 };
      if (round === 5) r = null;
    }
    if (r) kept.push(r);
  }
  const cm = (v) => Math.round(v * 20); // steps of 5 cm
  // the ends in one fixed order: which came first hung on the last digit of a sum, and that differs from computer to computer
  const ends = (ax, az, bx, bz, h) => (ax < bx || (ax === bx && az <= bz) ? [ax, az, bx, bz, h] : [bx, bz, ax, az, h]);
  return { bare, lower, sheets: kept.map((r) => ends(cm(r.px + r.dx * r.a), cm(r.pz + r.dz * r.a), cm(r.px + r.dx * r.b), cm(r.pz + r.dz * r.b), Math.floor(r.h * 20))) };
}

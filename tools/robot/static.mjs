// The robot's map work: where the player can get to at all, and the checks that need no walking.
// Everything asks the game's own collision world and ground height.

import { hojoFeet, onHojo } from '../../src/hojo-grounds.js';
import { LO } from './drawn.mjs';

export const RES = 0.25;          // m, the reach grid
const hyp = Math.hypot;

/** Every edge of every solid that stops a walking player: [{ s: solid, ax, az, bx, bz }]. */
export function solidEdges(col, HEAD) {
  const out = [];
  for (const s of col.solids) {
    if (!(s.top > 0 && s.base < HEAD)) continue;
    for (const r of s.rings) for (let i = s.open ? 2 : 0, j = s.open ? 0 : r.length - 2; i < r.length; j = i, i += 2) out.push({ s, ax: r[j], az: r[j + 1], bx: r[i], bz: r[i + 1] });
  }
  return out;
}

/** Edges in 2 m cells, for "did this step cross a wall?". */
export function edgeGrid(edges, B, cell = 2) {
  const nx = Math.ceil((B.maxX - B.minX) / cell) + 1, m = new Map();
  edges.forEach((e, k) => {
    const L = hyp(e.bx - e.ax, e.bz - e.az), n = Math.max(1, Math.ceil(L / (cell * 0.5)));
    let last = -1;
    for (let i = 0; i <= n; i++) {
      const x = e.ax + (e.bx - e.ax) * i / n, z = e.az + (e.bz - e.az) * i / n;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { // (a line can clip a corner cell between samples)
        const c = Math.floor((z + b * 0.6 - B.minZ) / cell) * nx + Math.floor((x + a * 0.6 - B.minX) / cell);
        if (c === last) continue; last = c;
        let l = m.get(c); if (!l) m.set(c, (l = []));
        if (l[l.length - 1] !== k && !l.includes(k)) l.push(k);
      }
    }
  });
  return (x, z) => m.get(Math.floor((z - B.minZ) / cell) * nx + Math.floor((x - B.minX) / cell));
}
/** do the segments p-q and a-b cross? */
export function cross(px, pz, qx, qz, ax, az, bx, bz) {
  const d = (qx - px) * (bz - az) - (qz - pz) * (bx - ax);
  if (Math.abs(d) < 1e-12) return false;
  const t = ((ax - px) * (bz - az) - (az - pz) * (bx - ax)) / d, u = ((ax - px) * (qz - pz) - (az - pz) * (qx - px)) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

/**
 * Which cells the player's circle can stand in, and which of those are joined to the spawn.
 * free: 0 blocked, 1 free but cut off, 2 reachable. comp: component number of the cut-off cells.
 */
export function buildReach(w, edges) {
  const { collision: col, RADIUS: R, HEIGHT } = w, B = w.bounds;
  const W = Math.ceil((B.maxX - B.minX) / RES), H = Math.ceil((B.maxZ - B.minZ) / RES);
  const buf = new SharedArrayBuffer(W * H), free = new Uint8Array(buf).fill(1);
  const X = (i) => B.minX + (i + 0.5) * RES, Z = (j) => B.minZ + (j + 0.5) * RES;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { if (j > 1 && j < H - 2 && i === 2) i = W - 2; free[j * W + i] = 0; } // the map's rim
  if (w.edge) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (free[j * W + i] && w.edge.distance(X(i), Z(j)) < R) free[j * W + i] = 0; // and the border of the player's world
  const ii = (x) => Math.floor((x - B.minX) / RES), jj = (z) => Math.floor((z - B.minZ) / RES);
  // the insides (even-odd by scanline) ...
  for (const s of col.solids) {
    if (s.open || !(s.top > 0 && s.base < HEIGHT)) continue;
    for (let j = Math.max(0, jj(s.minZ)); j <= Math.min(H - 1, jj(s.maxZ)); j++) {
      const z = Z(j), xs = [];
      for (const r of s.rings) for (let a = 0, b = r.length - 2; a < r.length; b = a, a += 2) { const zi = r[a + 1], zj = r[b + 1]; if ((zi > z) !== (zj > z)) xs.push((r[b] - r[a]) * (z - zi) / (zj - zi) + r[a]); }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil((xs[k] - B.minX) / RES - 0.5)); i < W && X(i) <= xs[k + 1]; i++) free[j * W + i] = 0;
    }
  }
  // ... and everything within a radius of an edge
  for (const e of edges) {
    const r = R + e.s.pad, ex = e.bx - e.ax, ez = e.bz - e.az, L2 = ex * ex + ez * ez;
    for (let j = Math.max(0, jj(Math.min(e.az, e.bz) - r)); j <= Math.min(H - 1, jj(Math.max(e.az, e.bz) + r)); j++) for (let i = Math.max(0, ii(Math.min(e.ax, e.bx) - r)); i <= Math.min(W - 1, ii(Math.max(e.ax, e.bx) + r)); i++) {
      if (!free[j * W + i]) continue;
      const x = X(i), z = Z(j); let t = L2 > 0 ? ((x - e.ax) * ex + (z - e.az) * ez) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      if (hyp(e.ax + ex * t - x, e.az + ez * t - z) < r) free[j * W + i] = 0;
    }
  }
  const stack = new Int32Array(W * H);
  const flood = (k0, from, to) => { // 4-neighbours: a diagonal squeeze between two corners is no way through
    let n = 0, top = 0, area = 0; stack[top++] = k0; free[k0] = to; void n;
    while (top) { const k = stack[--top]; area++; for (const d of [1, -1, W, -W]) { const q = k + d; if (q >= 0 && q < W * H && free[q] === from) { free[q] = to; stack[top++] = q; } } }
    return area;
  };
  const sp = w.collision.spawn;
  let area = flood(jj(sp.z) * W + ii(sp.x), 1, 2);
  // (the river behind its shore walls is such a piece too, and stays shut)
  const dry = (v) => { let n = 0, wet = 0; for (let k = 0; k < W * H; k += 997) if (free[k] === v) { n++; if (inWater(w, X(k % W), Z(Math.floor(k / W)))) wet++; } return n > 0 && wet < n * 0.3; };
  // the other bank: a large piece one walks to over a bridge's deck, which this flat map does not know
  for (let k = 0; k < W * H; k++) if (free[k] === 1) { const n = flood(k, 1, 3); if (n * RES * RES > 5e4 && dry(3)) area += flood(k, 3, 2); else if (n * RES * RES > 5e4) flood(k, 3, 4); }
  for (let k = 0; k < W * H; k++) if (free[k] > 2) free[k] = 1;
  return { buf, W, H, area: area * RES * RES };
}
export function openReach(r, B) {
  const { W, H } = r, free = new Uint8Array(r.buf);
  const at = (x, z) => { const i = Math.floor((x - B.minX) / RES), j = Math.floor((z - B.minZ) / RES); return i < 0 || j < 0 || i >= W || j >= H ? 0 : free[j * W + i]; };
  /** can the player stand within d of (x, z)? */
  const near = (x, z, d = 0.5) => { for (let b = -d; b <= d; b += RES) for (let a = -d; a <= d; a += RES) if (at(x + a, z + b) === 2) return true; return false; };
  return { W, H, free, at, near };
}

const headingDeg = (dx, dz) => Math.atan2(-dx, -dz) * 180 / Math.PI;

/** Cut-off pieces of open ground bigger than a few square metres. */
/** Is (x, z) in the mapped water? */
export function inWater(w, x, z) {
  for (const poly of w.ground.areas?.water ?? []) { let c = false; for (const r of poly) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; if (c) return true; }
  return false;
}
export function cutOff(w, reach) {
  const { W, H, free } = reach, B = w.bounds, out = [], stack = [];
  const seen = new Uint8Array(W * H);
  for (let k0 = 0; k0 < W * H; k0++) {
    if (free[k0] !== 1 || seen[k0]) continue;
    let n = 0, sx = 0, sz = 0; stack.push(k0); seen[k0] = 1; const cells = [];
    while (stack.length) { const k = stack.pop(); n++; const i = k % W, j = (k - i) / W; sx += i; sz += j; if (cells.length < 4000) cells.push(k); for (const d of [1, -1, W, -W]) { const q = k + d; if (free[q] === 1 && !seen[q]) { seen[q] = 1; stack.push(q); } } }
    const area = n * RES * RES;
    if (area < 1.5) continue;
    // a cell of it near its middle
    const ci = sx / n, cj = sz / n; let b = cells[0], bd = Infinity;
    for (const k of cells) { const i = k % W, d = (i - ci) ** 2 + ((k - i) / W - cj) ** 2; if (d < bd) { bd = d; b = k; } }
    const bi = b % W;
    out.push({ x: B.minX + (bi + 0.5) * RES, z: B.minZ + ((b - bi) / W + 0.5) * RES, area, cells: n });
  }
  return out.filter((c) => c.area >= 6 && !inWater(w, c.x, c.z)); // water, and the areaway behind a railing, are meant to be shut
}

/** (a) Stopped by nothing that is drawn: along every blocking edge, the face the player touches. */
export function invisibleWalls(w, D, reach, edges, add) {
  const R = w.RADIUS, H = w.HEIGHT, col = w.collision;
  for (const e of edges) {
    if (e.s.kind === 'river' || e.s.name === 'water') continue; // the water is drawn; it is the reason
    const L = hyp(e.bx - e.ax, e.bz - e.az); if (L < 0.02) continue;
    const nx = -(e.bz - e.az) / L, nz = (e.bx - e.ax) / L, n = Math.max(1, Math.round(L / 0.5));
    for (let k = 0; k < n; k++) for (const sd of [1, -1]) {
      const t = (k + 0.5) / n, cx = e.ax + (e.bx - e.ax) * t + nx * sd * e.s.pad, cz = e.az + (e.bz - e.az) * t + nz * sd * e.s.pad;
      const px = cx + nx * sd * (R + 0.01), pz = cz + nz * sd * (R + 0.01);
      if (!reach.near(px, pz, 0.25) || !col.isFree(px, pz, R, 0, H)) continue;
      const q = D.nearest(cx, cz, 1.5, false);
      if (q.d <= 0.35) continue;
      let recess = false; // is the drawn wall only further in?
      for (let d = 0.35; d <= 3 && !recess; d += 0.15) recess = D.nearest(cx - nx * sd * d, cz - nz * sd * d, 0.12, false).i >= 0;
      if (recess && q.d <= 0.65) continue; // a window between two piers, half a metre back: nobody steps in there
      add({ kind: recess ? 'closed recess' : 'invisible wall', x: px, z: pz, dir: headingDeg(-nx * sd, -nz * sd), size: L / n, much: q.d, touch: e.s.name ?? e.s.kind, osm: e.s.osm, how: `static: edge of ${e.s.kind}` });
    }
  }
}

/** What the feet's height counts as for the walls, as footing() of src/player.js: on a deck its own, else the street's. */
export const footing = (x, y, z) => { const d = hojoFeet(x, y, z); return d >= 0 ? d : y > 1.5 ? y : 0; };

/** (b) Drawn at body height, and the player walks through it. */
export function walkThrough(w, D, reach, add, from = 0, to = D.n) {
  const col = w.collision, R = w.RADIUS, H = w.HEIGHT;
  for (let i = from; i < to; i++) {
    if (D.soft[D.src[i]] || D.hi[i] < 0.45 || (D.lo[i] > 1.45 && D.names[D.src[i]] !== 'tree limb')) continue; // (limbs come cut off at head height)
    const ex = D.bx[i] - D.ax[i], ez = D.bz[i] - D.az[i], n = Math.max(1, Math.ceil(hyp(ex, ez) / 0.3));
    for (let k = 0; k <= n; k++) {
      const x = D.ax[i] + ex * k / n, z = D.az[i] + ez * k / n;
      if (reach.at(x, z) !== 2) continue;
      const f = footing(x, w.groundY(x, z), z); if (!col.isFree(x, z, R - 0.05, f, f + H)) continue;
      add({ kind: 'walk-through', x, z, size: 0.3, much: D.hi[i], touch: D.names[D.src[i]], how: 'static: drawn piece in open ground' });
    }
  }
}

/** (c) Is there a way 0.6 m wide along this walk edge? */
export function corridor(w, e, solidCars, add) {
  const N = w.net.walk.nodes, a = N[e.a], b = N[e.b], L = hyp(b.x - a.x, b.z - a.z);
  if (L < 0.8) return;
  const ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, G = 0.15, r = 0.3, n = Math.ceil(L / G);
  // the path's own height along it: up a stair, over a bridge, or under it
  const foot = new Float64Array(n + 1); for (let i = 0, y; i <= n; i++) { const s = Math.min(L, i * G); y = w.groundY(a.x + ux * s, a.z + uz * s, y); foot[i] = footing(a.x + ux * s, y, a.z + uz * s); }
  const tryWidth = (half) => {
    const m = Math.floor(half / G), W = 2 * m + 1, seen = new Uint8Array((n + 1) * W), st = [];
    const free = (i, k) => { const s = Math.min(L, i * G), d = (k - m) * G, x = a.x + ux * s - uz * d, z = a.z + uz * s + ux * d; return w.collision.isFree(x, z, r, foot[i], foot[i] + w.HEIGHT) && !(foot[i] === 0 && solidCars(x, z, r)); };
    for (let k = 0; k < W; k++) if (free(0, k)) { seen[k] = 1; st.push(k); }
    let far = st.length ? 0 : -1;
    while (st.length) {
      const c = st.pop(), i = Math.floor(c / W), k = c % W;
      if (i > far) far = i; if (i === n) return -1;
      for (const [di, dk] of [[-1, 0], [0, 1], [0, -1], [1, 0]]) { const p = i + di, q = k + dk; if (p < 0 || p > n || q < 0 || q >= W) continue; const o = p * W + q; if (seen[o]) continue; seen[o] = 1; if (free(p, q)) st.push(o); }
    }
    return Math.max(0, far) * G;
  };
  // a path that leads up to a door, off the map or down to the water ends there: nothing is wrong
  const ends = (n, f) => !w.collision.isFree(n.x, n.z, 0.05, f, f + w.HEIGHT) || w.collision.clearance(n.x, n.z, f, f + w.HEIGHT, 2) < 0.31 || n.x < w.bounds.minX + 1 || n.x > w.bounds.maxX - 1 || n.z < w.bounds.minZ + 1 || n.z > w.bounds.maxZ - 1;
  if (ends(a, foot[0]) || ends(b, foot[n])) return;
  const at = tryWidth(1.2);
  if (at < 0) return;
  const wide = tryWidth(3);
  const s = Math.min(L, (wide < 0 ? at : wide) + r + 0.1), x = a.x + ux * s, z = a.z + uz * s;
  add({ kind: wide < 0 ? 'path pinched' : 'path blocked', x, z, dir: headingDeg(ux, uz), size: 1, much: L, touch: solidCars(x, z, r + 0.2) ? 'parked car' : blockerAt(w, x, z), osm: solidCars(x, z, r + 0.2) ? null : blockerAt(w, x, z, true), edgeKind: e.kind, how: `static: walk edge ${e.id} (${e.kind}), stopped ${s.toFixed(1)} m along ${L.toFixed(1)}` });
}
/** The name (or OSM id) of the solid nearest to a point. */
export function blockerAt(w, x, z, osm = false) {
  let best = null, bd = 4;
  for (const s of w.collision.solids) {
    if (x < s.minX - bd || x > s.maxX + bd || z < s.minZ - bd || z > s.maxZ + bd || !(s.top > 0 && s.base < w.HEIGHT)) continue;
    for (const r of s.rings) for (let i = s.open ? 2 : 0, j = s.open ? 0 : r.length - 2; i < r.length; j = i, i += 2) {
      const ex = r[i] - r[j], ez = r[i + 1] - r[j + 1], L2 = ex * ex + ez * ez; let t = L2 > 0 ? ((x - r[j]) * ex + (z - r[j + 1]) * ez) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = Math.max(0, hyp(r[j] + ex * t - x, r[j + 1] + ez * t - z) - s.pad); if (d < bd) { bd = d; best = s; }
    }
  }
  return osm ? best?.osm ?? null : best ? best.name ?? best.osm ?? best.kind : 'open ground';
}

/** Heights every 5 cm from (ax, az) to (bx, bz): the largest jump between two neighbours, and where. */
export function profile(w, ax, az, bx, bz, G = 0.05) {
  const L = hyp(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / G)); let py = w.groundY(ax, az, 0), step = 0, x = ax, z = az;
  for (let i = 1; i <= n; i++) { const qx = ax + (bx - ax) * i / n, qz = az + (bz - az) * i / n, y = w.groundY(qx, qz, py); if (Math.abs(y - py) > Math.abs(step)) { step = y - py; x = qx; z = qz; } py = y; }
  return { step, x, z };
}
/** (d) Every crossing can be entered by a ramp: no kerb left on the line people walk. */
export function crossingRamps(w, c, add) {
  if (!c.walk) return;
  const L = hyp(c.b[0] - c.a[0], c.b[1] - c.a[1]) || 1, ux = (c.b[0] - c.a[0]) / L, uz = (c.b[1] - c.a[1]) / L;
  for (const [p, s] of [[c.a, 1], [c.b, -1]]) {
    const q = profile(w, p[0] - ux * s * 2.5, p[1] - uz * s * 2.5, p[0] + ux * s * Math.min(1.5, L / 2), p[1] + uz * s * Math.min(1.5, L / 2));
    if (Math.abs(q.step) > 0.05) add({ kind: 'crossing without ramp', x: q.x, z: q.z, dir: headingDeg(ux * s, uz * s), size: 1, much: Math.abs(q.step), touch: `kerb of ${Math.abs(q.step).toFixed(2)} m`, how: `static: crossing ${c.id}` });
  }
}
export const MAX_STEP = 0.20;
/** (e) No step the player can take is higher than MAX_STEP: rows j0..j1 of the reach grid. */
export function highSteps(w, reach, j0, j1, add) {
  const { W, free } = reach, B = w.bounds, X = (i) => B.minX + (i + 0.5) * RES, Z = (j) => B.minZ + (j + 0.5) * RES;
  let prev = null;
  for (let j = j0; j <= Math.min(j1, reach.H - 1); j++) {
    const row = new Float32Array(W);
    for (let i = 0; i < W; i++) {
      const k = j * W + i; if (free[k] !== 2) { row[i] = NaN; continue; }
      const y = row[i] = w.groundY(X(i), Z(j), 0); // the level of the street; the decks are walked by tools/test_river.mjs
      for (const [o, dx, dz] of [[i ? row[i - 1] : NaN, -RES, 0], [prev ? prev[i] : NaN, 0, -RES]]) {
        if (!(Math.abs(y - o) > MAX_STEP + 0.005) || onHojo(X(i), Z(j), 0.4)) continue; // (two levels over each other there: tools/test_hojo.mjs walks them)
        const q = profile(w, X(i), Z(j), X(i) + dx, Z(j) + dz, 0.02);
        if (Math.abs(q.step) > MAX_STEP + 0.005) add({ kind: Math.abs(q.step) > w.STEP_UP ? 'edge' : 'high step', x: q.x, z: q.z, dir: headingDeg(dx, dz), size: RES, much: Math.abs(q.step), touch: `step of ${Math.abs(q.step).toFixed(2)} m`, how: 'static: ground height' });
      }
    }
    prev = row;
  }
}
/** (f) Standing on water, or on air over the rail cut. */
export function noFloor(w, reach, add) {
  const water = (w.ground.areas?.water ?? []), inR = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
  const ribbons = [...w.ground.roads, ...w.ground.paths].map((p) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < p.pts.length; i += 2) { x0 = Math.min(x0, p.pts[i]); x1 = Math.max(x1, p.pts[i]); z0 = Math.min(z0, p.pts[i + 1]); z1 = Math.max(z1, p.pts[i + 1]); } return { p, x0, x1, z0, z1, h: (p.w ?? 2.4) / 2 + 1.6 }; });
  const onRibbon = (x, z) => ribbons.some(({ p, x0, x1, z0, z1, h }) => { if (x < x0 - h || x > x1 + h || z < z0 - h || z > z1 + h) return false; for (let i = 0; i + 3 < p.pts.length; i += 2) { const ex = p.pts[i + 2] - p.pts[i], ez = p.pts[i + 3] - p.pts[i + 1], L2 = ex * ex + ez * ez; let t = L2 ? ((x - p.pts[i]) * ex + (z - p.pts[i + 1]) * ez) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; if (hyp(p.pts[i] + ex * t - x, p.pts[i + 1] + ez * t - z) < h) return true; } return false; });
  for (const poly of water) {
    const r = poly[0]; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); }
    x0 = Math.max(x0, w.bounds.minX); x1 = Math.min(x1, w.bounds.maxX); z0 = Math.max(z0, w.bounds.minZ); z1 = Math.min(z1, w.bounds.maxZ);
    for (let z = z0 + 0.5; z < z1; z += 2) for (let x = x0 + 0.5; x < x1; x += 2) {
      if (reach.at(x, z) !== 2) continue;
      let c = false; for (const q of poly) if (inR(q, x, z)) c = !c;
      if (c && !onRibbon(x, z)) add({ kind: 'walks on water', x, z, size: 2, much: 1, touch: 'water', how: 'static: water area with nothing round it' });
    }
  }
  const L = w.layout, q = {};
  for (let s = 0; s < L.D.cutLength; s += 1) { L.at(s, q); if (q.y > -0.4) continue; const half = q.h + (L.D.cutWall ?? 2) - 0.6; for (let d = -half; d <= half; d += 0.5) { const x = q.x + q.ox / q.h * d, z = q.z + q.oz / q.h * d; if (reach.at(x, z) === 2) add({ kind: 'walks on air', x, z, size: 1, much: -q.y, touch: 'rail cut', how: 'static: over the open rail cut' }); } }
}
void LO;

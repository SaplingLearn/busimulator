#!/usr/bin/env node
// Make the plain city beyond the map: tools/osm-snapshot/far-land.json.gz -> public/data/far-land.bin (format and drawing:
// src/far-land.js). Offline, a second or two, the same bytes every time.
//
//   node tools/bake_far_land.mjs        after `npm run ground` or `npm run buildings` (it leaves out what those draw)
//
// A house is an upright box: the outline's narrowest rectangle, shrunk to the outline's own area. Neighbours in a row become
// one box; for the view from afar whole pieces of a block do. Where only the number of houses in a square is known
// (beyond the near part), as many blocks as that calls for are put beside the streets. Heights: the map's, else by kind and size
// (ESTIMATE). Trees: in the parks and between the houses, places by chance (nobody recorded them out there).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import { toWorld } from '../src/frame.js';
import { encodeFar } from '../src/far-land.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'), read = (f) => readFileSync(resolve(ROOT, f));
const D = JSON.parse(gunzipSync(read('tools/osm-snapshot/far-land.json.gz'))), MAP = JSON.parse(read('public/data/ground.json')).bounds;
const SEE = 2700;                                 // m from the map: beyond, the haze hides everything but towers
const REACH = [MAP.minX - SEE, MAP.minZ - SEE, MAP.maxX + SEE, MAP.maxZ + SEE];
let seed = 20261226; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pairs = (r) => { const o = []; for (let i = 0; i < r.length; i += 2) o.push([r[i], r[i + 1]]); return o; };
const areaOf = (p) => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return Math.abs(a / 2); };
const inRing = (p, x, z) => { let odd = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) odd = !odd; return odd; };
const inMap = (x, z, m = 0) => x > MAP.minX - m && x < MAP.maxX + m && z > MAP.minZ - m && z < MAP.maxZ + m;

// ---- a map of what is taken, 10 m squares: 1 water, 2 green, 4 street, 8 house -------------------------------
const Q = 10, gw = Math.ceil((REACH[2] - REACH[0]) / Q), gh = Math.ceil((REACH[3] - REACH[1]) / Q), taken = new Uint8Array(gw * gh);
const at = (x, z) => { const i = Math.floor((x - REACH[0]) / Q), j = Math.floor((z - REACH[1]) / Q); return i < 0 || j < 0 || i >= gw || j >= gh ? -1 : j * gw + i; };
const stamp = (x, z, r, bit) => { for (let b = -r; b <= r; b += Q / 2) for (let a = -r; a <= r; a += Q / 2) { const o = at(x + a, z + b); if (o >= 0) taken[o] |= bit; } };
function fill(poly, bit) {
  let z0 = Infinity, z1 = -Infinity; for (const [, z] of poly[0]) { z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  for (let j = Math.max(0, Math.floor((z0 - REACH[1]) / Q)); j <= Math.min(gh - 1, Math.floor((z1 - REACH[1]) / Q)); j++) {
    const z = REACH[1] + (j + 0.5) * Q, xs = []; for (const p of poly) for (let i = 0, k = p.length - 1; i < p.length; k = i++) if ((p[i][1] > z) !== (p[k][1] > z)) xs.push((p[k][0] - p[i][0]) * (z - p[i][1]) / (p[k][1] - p[i][1]) + p[i][0]);
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil((xs[k] - REACH[0]) / Q - 0.5)); i < gw && REACH[0] + (i + 0.5) * Q <= xs[k + 1]; i++) taken[j * gw + i] |= bit;
  }
}

// ---- lines and areas, simplified, outside the map's rectangle only -----------------------------------------------
function thin(p, tol) {
  const keep = new Uint8Array(p.length), todo = [[0, p.length - 1]]; keep[0] = keep[p.length - 1] = 1;
  while (todo.length) {
    const [a, b] = todo.pop(), dx = p[b][0] - p[a][0], dz = p[b][1] - p[a][1], L = dx * dx + dz * dz; let far = tol * tol, k = -1;
    for (let i = a + 1; i < b; i++) { const t = L ? Math.min(1, Math.max(0, ((p[i][0] - p[a][0]) * dx + (p[i][1] - p[a][1]) * dz) / L)) : 0, d = (p[i][0] - p[a][0] - t * dx) ** 2 + (p[i][1] - p[a][1] - t * dz) ** 2; if (d > far) { far = d; k = i; } }
    if (k > 0) { keep[k] = 1; todo.push([a, k], [k, b]); }
  }
  return p.filter((_, i) => keep[i]);
}
/** What of a polygon lies on one side of a line (axis 0 x, 1 z; sign 1: above v). */
function half(p, axis, v, sign) {
  const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], da = (a[axis] - v) * sign, db = (b[axis] - v) * sign; if (da >= 0) o.push(a); if ((da > 0 && db < 0) || (da < 0 && db > 0)) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
  return o;
}
const around = (x0, z0, x1, z1) => [[[0, x0, -1]], [[0, x1, 1]], [[0, x0, 1], [0, x1, -1], [1, z0, -1]], [[0, x0, 1], [0, x1, -1], [1, z1, 1]]];
const STRIPS = around(MAP.minX, MAP.minZ, MAP.maxX, MAP.maxZ), WET = around(MAP.minX + 3, MAP.minZ + 3, MAP.maxX - 3, MAP.maxZ - 3); // water runs on a little under the map's own: no line between the two
const LIMIT = [[0, REACH[0], 1], [0, REACH[2], -1], [1, REACH[1], 1], [1, REACH[3], -1]];
const cut = (p, planes) => planes.reduce((q, [a, v, s]) => (q.length > 2 ? half(q, a, v, s) : []), p).map((q) => q.map(Math.round));
function polygons(list, tol, least, strips = STRIPS) {
  const pts = [], n = [];
  for (const poly of list) for (const strip of strips) {
    const rings = poly.map((r, i) => { const c = cut(pairs(r), [...LIMIT, ...strip]); if (c.length < 3) return []; const t = thin([...c, c[0]], tol).slice(0, -1); return t.length > 2 && areaOf(t) > (i ? least / 2 : least) ? t : []; });
    if (rings[0].length < 3) continue;
    const good = [rings[0], ...rings.slice(1).filter((r) => r.length > 2 && r.every(([x, z]) => inRing(rings[0], x + 1e-3, z + 1e-3)))];
    n.push(good.length, ...good.map((r) => r.length)); for (const r of good) for (const q of r) pts.push(...q);
  }
  return [Int16Array.from(pts), Int16Array.from(n)];
}
for (const k of ['green', 'wood']) for (const a of D.areas[k]) fill(a.map(pairs), 2);
for (const a of D.areas.water) fill(a.map(pairs), 1);

const RANK = { motorway: 6, trunk: 5, primary: 4, secondary: 3, tertiary: 2 };
const outsideNear = (x, z) => x < D.near[0] + 100 || x > D.near[2] - 100 || z < D.near[1] + 100 || z > D.near[3] - 100;
function lines(list) {
  const pts = [], n = [], w = [];
  const send = (p, r) => { if (p.length < 2) return; const L = p.reduce((s, q, i) => s + (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0); if (L < 12) return; const mid = p[p.length >> 1], out = outsideNear(...mid), t = thin(p, out ? 10 : 3.5).slice(0, 120); for (const q of t) pts.push(Math.round(q[0]), Math.round(q[1])); n.push(t.length); w.push(Math.min(127, r.w) + (out || r.bare || !inMap(...mid, 450) ? 128 : 0)); };
  for (const r of list) {
    let run = []; const p = pairs(r.pts);
    for (let i = 0; i < p.length; i++) {
      const [x, z] = p[i]; stamp(x, z, r.w / 2 + 4, 4);
      const good = !inMap(x, z) && x > REACH[0] && x < REACH[2] && z > REACH[1] && z < REACH[3];
      if (i) { // where it crosses the edge of the map it begins or ends there
        const [px, pz] = p[i - 1], L = Math.hypot(x - px, z - pz); for (let s = 8; s < L; s += 8) stamp(px + (x - px) * s / L, pz + (z - pz) * s / L, r.w / 2 + 4, 4);
        if (inMap(px, pz) !== inMap(x, z)) { let a = 0, b = 1; const s = inMap(px, pz); for (let k = 0; k < 24; k++) { const m = (a + b) / 2; if (inMap(px + (x - px) * m, pz + (z - pz) * m) === s) a = m; else b = m; } const e = Math.min(5, L * (s ? b : 1 - b)) / L * (s ? -1 : 1), q = [px + (x - px) * (b + e), pz + (z - pz) * (b + e)]; /* 5 m in, under the map's own street: no notch where it crosses at a slant */ if (s) run = [q]; else { run.push(q); send(run, r); run = []; } }
      }
      if (good) run.push([x, z]); else if (run.length > 1 && !inMap(x, z)) { send(run, r); run = []; }
    }
    send(run, r);
  }
  return [Int16Array.from(pts), Uint8Array.from(n), Uint8Array.from(w)];
}
const roads = D.roads.sort((a, b) => (RANK[a.k] ?? (/_link$/.test(a.k) ? 1 : 0)) - (RANK[b.k] ?? (/_link$/.test(b.k) ? 1 : 0)));
for (const r of roads) r.bare = /^motorway/.test(r.k);
const [street, streetN, streetW] = lines(roads), [rail, railN, railW] = lines(D.rails.map((r) => ({ ...r, w: 4, bare: true })));

// ---- houses -----------------------------------------------------------------------------------------------
function hull(p) { const s = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]), c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), go = (l) => { const h = []; for (const q of l) { while (h.length > 1 && c(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); return h; }; return [...go(s), ...go(s.reverse())]; }
/** The narrowest rectangle round points: { x, z, w >= d, a (of w, 0..pi) } */
function rect(p) {
  const h = hull(p); let best = null;
  for (let i = 0; i < h.length; i++) {
    const [x0, z0] = h[i], [x1, z1] = h[(i + 1) % h.length], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.5) continue;
    const ux = (x1 - x0) / L, uz = (z1 - z0) / L; let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [x, z] of h) { const a = x * ux + z * uz, b = -x * uz + z * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const A = (a1 - a0) * (b1 - b0); if (!best || A < best.A) { const a = (a0 + a1) / 2, b = (b0 + b1) / 2; best = { A, x: a * ux - b * uz, z: a * uz + b * ux, w: a1 - a0, d: b1 - b0, a: Math.atan2(uz, ux) }; }
  }
  if (!best) return null;
  if (best.d > best.w) { [best.w, best.d] = [best.d, best.w]; best.a += Math.PI / 2; }
  best.a = ((best.a % Math.PI) + Math.PI) % Math.PI;
  return best;
}
const corners = (b) => { const ux = Math.cos(b.a), uz = Math.sin(b.a); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => [b.x + ux * b.w / 2 * s - uz * b.d / 2 * t, b.z + uz * b.w / 2 * s + ux * b.d / 2 * t]); };
const drawn = JSON.parse(read('public/data/building-footprints.json')).map((f) => f.rings[0].map(([a, b]) => toWorld(a, b)));
const drawnAt = new Map(); for (const p of drawn) { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } for (let i = Math.floor(x0 / 50); i <= Math.floor(x1 / 50); i++) for (let j = Math.floor(z0 / 50); j <= Math.floor(z1 / 50); j++) { const k = i * 1e4 + j; if (!drawnAt.has(k)) drawnAt.set(k, []); drawnAt.get(k).push(p); } }
const isDrawn = (x, z) => (drawnAt.get(Math.floor(x / 50) * 1e4 + Math.floor(z / 50)) ?? []).some((p) => inRing(p, x, z));

let list = [];
for (const h of D.houses) {
  const p = pairs(h.p), A = areaOf(p); if (h.k === 's' || A < 45) continue;
  const b = rect(p); if (!b || inMap(b.x, b.z) || isDrawn(b.x, b.z) || p.some(([x, z]) => inMap(x, z) || isDrawn(x, z))) continue;
  const s = Math.sqrt(Math.max(0.35, Math.min(1, A / (b.w * b.d)))), r = rnd();
  b.w *= s; b.d *= s; b.A = b.w * b.d;
  const small = A < 260 && b.w < 26 && (!h.h || h.h < 14);
  b.g = small && b.w / b.d < 2.4;
  b.h = h.h ? h.h - (b.g ? 2 : 0) : small ? 6 + r * 2.5 : A < 700 ? 9 + r * 4 : A < 2500 ? 10 + r * 6 : 8 + r * 7;
  b.h = Math.min(240, Math.max(3.5, b.h));
  b.c = b.g ? [4, 5, 6, 7, 8, 9, 10, 11, 1][Math.floor(rnd() * 9)] : A > 2500 ? [3, 8, 5, 6, 1][Math.floor(rnd() * 5)] : [0, 1, 2, 0, 1, 3, 11][Math.floor(rnd() * 7)];
  list.push(b);
}
/** Join boxes whose common rectangle is hardly bigger than they are: gap m apart at most, waste: how much bigger. */
function join(boxes, gap, waste, longest) {
  const size = 40 + gap, grid = new Map(), key = (x, z) => Math.floor(x / size) * 1e4 + Math.floor(z / size); let L = boxes.map((b) => ({ ...b }));
  for (let round = 0; round < 6; round++) {
    grid.clear(); L.forEach((b, i) => { const k = key(b.x, b.z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
    const gone = new Uint8Array(L.length); let joined = 0;
    for (let i = 0; i < L.length; i++) {
      if (gone[i]) continue; const a = L[i]; let best = null, from = -1;
      for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const j of grid.get(key(a.x + u * size, a.z + v * size)) ?? []) {
        const b = L[j]; if (j <= i || gone[j] || Math.abs(a.h - b.h) > 4 + waste * 3 || a.h > 40 || b.h > 40) continue;
        if (Math.hypot(a.x - b.x, a.z - b.z) > (a.w + b.w) / 2 + gap) continue;
        const r = rect([...corners(a), ...corners(b)]), A = a.A + b.A; if (r.w > longest || r.w * r.d > A * waste) continue;
        if (!best || r.w * r.d / A < best.k) { best = { ...r, k: r.w * r.d / A, A, h: (a.h * a.A + b.h * b.A) / A, c: a.A > b.A ? a.c : b.c, g: false }; from = j; }
      }
      if (best) { L[i] = best; gone[from] = 1; joined++; }
    }
    L = L.filter((_, i) => !gone[i]); if (joined < L.length * 0.01) break;
  }
  return L;
}
const fine = join(list, 3, 1.2, 100), block = join(fine.filter((b) => b.A > 90), 20, 2.1, 160).filter((b) => b.A > 220);
for (const b of list) stamp(b.x, b.z, b.d / 2, 8);

// ---- beyond the near part: blocks beside the streets, as many as are counted there -----------------------------
const wide = [], C = D.count, mains = roads.filter((r) => RANK[r.k]).flatMap((r) => { const p = pairs(r.pts), o = []; for (let i = 1; i < p.length; i++) if (Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) > 30) o.push([(p[i][0] + p[i - 1][0]) / 2, (p[i][1] + p[i - 1][1]) / 2, Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0])]); return o; });
const town = [];
for (let j = 0; j < C.nz; j++) for (let i = 0; i < C.nx; i++) {
  const n = C.n[j * C.nx + i], x = C.x0 + i * C.cell, z = C.z0 + j * C.cell, mx = x + C.cell / 2, mz = z + C.cell / 2; if (n < 4) continue;
  if (mx < REACH[0] || mx > REACH[2] || mz < REACH[1] || mz > REACH[3]) continue;
  const near = mx > D.near[0] && mx < D.near[2] && mz > D.near[1] && mz < D.near[3];
  if (!inMap(x, z) && !inMap(x + 150, z) && !inMap(x, z + 150) && !inMap(x + 150, z + 150) && !(taken[at(mx, mz)] & 1)) town.push(x, z, n > 22 ? 0 : Math.floor(rnd() * 2) + 1);
  if (near) continue;
  let a = 0, d = Infinity; for (const m of mains) { const e = (m[0] - mx) ** 2 + (m[1] - mz) ** 2; if (e < d) { d = e; a = m[2]; } }
  const many = n > 24 ? 2 : 1, h = C.h[j * C.nx + i] ? C.h[j * C.nx + i] * 3.3 : 8;
  for (let k = 0, tries = 0; k < many && tries < 24; tries++) {
    const px = x + 15 + rnd() * (C.cell - 30), pz = z + 15 + rnd() * (C.cell - 30), o = at(px, pz); if (o < 0 || taken[o]) continue;
    const w = 50 + rnd() * 50, q = 18 + rnd() * 16; wide.push({ x: px, z: pz, w, d: q, a: (((a + (rnd() < 0.3 ? Math.PI / 2 : 0)) % Math.PI) + Math.PI) % Math.PI, h: Math.min(24, h * (0.85 + rnd() * 0.4)), c: Math.floor(rnd() * 12), g: false }); stamp(px, pz, 22, 8); k++;
  }
}
// ---- towers: the skyline, also far beyond where anything else is drawn --------------------------------------------
const towers = [];
for (const t of D.towers) {
  const p = pairs(t.p), A = areaOf(p), b = rect(p); if (!b || A < 120) continue;
  const near = b.x > D.near[0] && b.x < D.near[2] && b.z > D.near[1] && b.z < D.near[3], d = Math.hypot(Math.max(MAP.minX - b.x, 0, b.x - MAP.maxX), Math.max(MAP.minZ - b.z, 0, b.z - MAP.maxZ));
  if (near || (d > 1500 && t.h < 45) || (d > 2600 && t.h < 60)) continue; // (the near ones are among the houses)
  const s = Math.sqrt(Math.max(0.4, Math.min(1, A / (b.w * b.d)))); b.w *= s; b.d *= s; b.h = Math.min(240, t.h); b.A = A; b.c = [6, 5, 8, 9, 10, 3][Math.floor(rnd() * 6)]; b.g = false;
  if (towers.some((o) => Math.hypot(o.x - b.x, o.z - b.z) < (o.d + b.d) / 3 && (o.h >= b.h ? true : ((o.gone = true), false)))) continue;
  towers.push(b);
}
wide.push(...towers.filter((t) => !t.gone));

// ---- trees ------------------------------------------------------------------------------------------------
const tree = [], treeSize = [];
const plant = (x, z, r) => { if (inMap(x, z, 6)) return; tree.push(Math.round(x), Math.round(z)); treeSize.push(Math.round(r * 8)); };
for (let z = REACH[1] + 20; z < REACH[3]; z += 34) for (let x = REACH[0] + 20; x < REACH[2]; x += 34) {
  const px = x + (rnd() - 0.5) * 26, pz = z + (rnd() - 0.5) * 26, t = taken[at(px, pz)] ?? 0, near = px > D.near[0] && px < D.near[2] && pz > D.near[1] && pz < D.near[3], r = rnd();
  if (t & 13) continue;
  const cx = Math.floor((px - C.x0) / C.cell), cz = Math.floor((pz - C.z0) / C.cell), n = C.n[cz * C.nx + cx] ?? 0;
  if (t & 2 ? r < (near ? 0.4 : 0.1) : n > 5 && r < (near ? 0.36 : 0.02)) plant(px, pz, t & 2 ? 5 + rnd() * 5 : 3.5 + rnd() * 3);
}

// ---- out ----------------------------------------------------------------------------------------------------
const pack = (L) => { const S = [...L].sort((a, b) => Math.floor(a.x / 300) - Math.floor(b.x / 300) || a.z - b.z), xy = new Int16Array(S.length * 2), q = new Uint8Array(S.length * 6), u8 = (v, lo = 0) => Math.max(lo, Math.min(255, Math.round(v))); S.forEach((b, i) => { xy[i * 2] = Math.round(b.x * 2); xy[i * 2 + 1] = Math.round(b.z * 2); q.set([u8(b.w, 3), u8(b.d, 3), Math.round(b.a / Math.PI * 256) & 255, u8(b.h, 3), b.c, (b.g ? 4 : 0) + (Math.abs(Math.round(b.x + b.z)) % 4)], i * 6); }); return [xy, q]; };
const [fineA, fineB] = pack(fine), [blockA, blockB] = pack(block), [wideA, wideB] = pack(wide), [green, greenN] = polygons(D.areas.green, 5, 1500), [wood, woodN] = polygons(D.areas.wood, 6, 1500), [water, waterN] = polygons(D.areas.water, 5, 1200, WET);
const F = { fine: fineA, fineSize: fineB, block: blockA, blockSize: blockB, wide: wideA, wideSize: wideB, green, greenN, wood, woodN, water, waterN, street, streetN, streetW, rail, railN, railW, town: Int16Array.from(town), tree: Int16Array.from(tree), treeSize: Uint8Array.from(treeSize) };
const bytes = gzipSync(encodeFar(F), { level: 9 });
bytes[9] = 255; // (the maker's system: the same on every machine)
writeFileSync(resolve(ROOT, 'public/data/far-land.bin'), bytes);
console.log(`${list.length} houses -> ${fine.length} fine, ${block.length} blocks; ${wide.length} beyond (${towers.length} towers); ${streetN.length} streets, ${street.length / 2} corners; ${water.length / 2} water, ${green.length / 2} green, ${wood.length / 2} wood corners; ${treeSize.length} clumps; ${town.length / 3} squares of town; ${(bytes.length / 1024).toFixed(0)} KB`);

#!/usr/bin/env node
// Where the flying car (src/flying-car.js) can set down on a roof, and what stands up out of the roofs.
//
//   npm run roofs        -> public/data/roofs.json   (20 s; after `buildings` and `collision`)
//   ... -- --look x,z    prints the roof's heights round a place
//
// The collision knows a building as an outline and a height. What is really drawn up there (parapets, units, fans, skylights,
// pitched roofs) is in the two building files; here it is read from above, a point every half metre, and in every roof the largest
// level pieces are looked for on which nothing stands. Only on those does the car land, and only there does anybody walk.
//
//   pads: [[x, z, h, half length, half width, y, sill, osm]]   level and empty; sill: how much higher than y the collision has the building
//   tall: [x, z, half width east, half width south (quarter metres), top (tenths), ...]   what reaches more than 1.2 m over the building's own height
import fs from 'node:fs';
import zlib from 'node:zlib';
import { buildCollision, decodeGlbSegments, readGlbTriangles } from '../src/collision.js';
import { decodeDetail } from '../src/buildings.js';
import { edge } from '../src/world-edge.js';

const CELL = 0.5, LOW = 2.4;                      // m: of the raster; lower than that is no roof
const FLAT = 0.1, ROOM = [3.4, 2.6];              // m a pad may be uneven; half its length and width at least (the car: 2.15 and 0.9)
const PADS = 4, KEEP = 0.35, OVER = 1.2, SILL = 1.25;          // of one roof at most; m kept to whatever stands beside it; m over the building that count as `tall`; m the roof may lie under the building's height (the camera stays out of it)
const file = (name) => { const b = fs.readFileSync(new URL(`../public/${name}`, import.meta.url)); return b[0] === 0x1f ? zlib.gunzipSync(b) : b; };
const json = (name) => JSON.parse(fs.readFileSync(new URL(`../public/data/${name}`, import.meta.url), 'utf8'));
const buffer = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);

const seg = decodeGlbSegments(buffer(file('data/collision-glb-segments.bin')));
const col = buildCollision({ models: json('building-models.json'), footprints: json('building-footprints.json'), river: null, glbSegments: seg.segments });
const solids = col.solids.filter((s) => !s.open && !s.walkOnly);

// ---- from above: the highest thing over every point, and how level it is -------------------------------------------------------------
const { minX, maxX, minZ, maxZ } = edge.box, X0 = minX - 20, Z0 = minZ - 20, W = Math.ceil((maxX - minX + 40) / CELL), D = Math.ceil((maxZ - minZ + 40) / CELL);
const H = new Float32Array(W * D), put = (i, j, y) => { if (i >= 0 && j >= 0 && i < W && j < D && y > H[j * W + i]) H[j * W + i] = y; };
function face(P, a, b, c) {
  const ax = (P[a] - X0) / CELL, az = (P[a + 2] - Z0) / CELL, bx = (P[b] - X0) / CELL, bz = (P[b + 2] - Z0) / CELL, cx = (P[c] - X0) / CELL, cz = (P[c + 2] - Z0) / CELL, ay = P[a + 1], by = P[b + 1], cy = P[c + 1];
  if (Math.max(ay, by, cy) < LOW) return;
  const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
  if (Math.abs(den) > 1e-6) for (let j = Math.ceil(Math.min(az, bz, cz)); j <= Math.max(az, bz, cz); j++) for (let i = Math.ceil(Math.min(ax, bx, cx)); i <= Math.max(ax, bx, cx); i++) {
    const u = ((bz - cz) * (i - cx) + (cx - bx) * (j - cz)) / den, v = ((cz - az) * (i - cx) + (ax - cx) * (j - cz)) / den;
    if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) put(i, j, u * ay + v * by + (1 - u - v) * cy);
  }
  // (what is thinner than the raster: along its edges)
  for (const [px, py, pz, qx, qy, qz] of [[ax, ay, az, bx, by, bz], [bx, by, bz, cx, cy, cz], [cx, cy, cz, ax, ay, az]]) {
    const n = Math.ceil(Math.max(Math.abs(qx - px), Math.abs(qz - pz)) * 2); for (let k = 0; k <= n; k++) { const t = n ? k / n : 0; put(Math.round(px + (qx - px) * t), Math.round(pz + (qz - pz) * t), py + (qy - py) * t); }
  }
}
const each = (P, idx) => { for (let i = 0; i < idx.length; i += 3) face(P, idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3); };
for (const m of readGlbTriangles(file('models/buildings-charles-river.glb'))) each(m.pos, m.idx);
for (const m of decodeDetail(new Uint8Array(file('models/buildings-charles-river-detail.bin')), null).children) each(m.geometry.attributes.position.array, m.geometry.index.array);
const at = (x, z) => { const i = Math.round((x - X0) / CELL), j = Math.round((z - Z0) / CELL); return i < 0 || j < 0 || i >= W || j >= D ? 0 : H[j * W + i]; };

const inside = (ring, x, z) => { let odd = false; for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) if ((ring[i + 1] > z) !== (ring[j + 1] > z) && x < ring[i] + (z - ring[i + 1]) / (ring[j + 1] - ring[i + 1]) * (ring[j] - ring[i])) odd = !odd; return odd; };
const topAt = (x, z) => { let t = 0; for (const s of solids) if (x > s.minX - 1 && x < s.maxX + 1 && z > s.minZ - 1 && z < s.maxZ + 1 && col.pointInSolid(x, Math.max(s.base, s.top - 0.05), z)) t = Math.max(t, s.top); return t; };

// ---- the pads ----------------------------------------------------------------------------------------------------------------------
const pads = [], r2 = (v) => Math.round(v * 100) / 100;
for (const s of solids) {
  if (s.top < 3 || (s.maxX - s.minX) * (s.maxZ - s.minZ) < 60 || edge.distance((s.minX + s.maxX) / 2, (s.minZ + s.maxZ) / 2) < 4) continue;
  const ring = (s.whole ?? s.rings)[0]; let long = 0, h = 0; // the way its longest wall runs
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) { const dx = ring[i] - ring[j], dz = ring[i + 1] - ring[j + 1], l = Math.hypot(dx, dz); if (l > long) { long = l; h = Math.atan2(-dx, -dz); } }
  const sn = Math.sin(h), cs = Math.cos(h); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (let i = 0; i < ring.length; i += 2) { const u = -ring[i] * sn - ring[i + 1] * cs, v = ring[i] * cs - ring[i + 1] * sn; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const nu = Math.floor((u1 - u0) / CELL), nv = Math.floor((v1 - v0) / CELL), Y = new Float32Array(nu * nv), count = new Map();
  for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) { const u = u0 + (a + 0.5) * CELL, v = v0 + (b + 0.5) * CELL, x = -sn * u + cs * v, z = -cs * u - sn * v, y = inside(ring, x, z) ? at(x, z) : 0; Y[a * nv + b] = y; if (y > LOW && Math.abs(y - s.top) < 3) { const k = Math.round(y / 0.05); count.set(k, (count.get(k) ?? 0) + 1); } }
  for (let turn = 0, mine = 0; turn < 3 && mine < PADS; turn++) { // the levels it has most of
    let level = NaN, most = 60; for (const [k, n] of count) { const m = n + (count.get(k - 1) ?? 0) + (count.get(k + 1) ?? 0); if (m > most) { most = m; level = k * 0.05; } } if (level !== level) break;
    for (const k of [...count.keys()]) if (Math.abs(k * 0.05 - level) < 0.2) count.delete(k);
    const ok = new Uint8Array(nu * nv); for (let q = 0; q < ok.length; q++) ok[q] = Math.abs(Y[q] - level) < FLAT ? 1 : 0;
    while (mine < PADS) { // the largest empty rectangle, row by row
      const up = new Int32Array(nv); let best = 0, box = null;
      for (let a = 0; a < nu; a++) {
        for (let b = 0; b < nv; b++) up[b] = ok[a * nv + b] ? up[b] + 1 : 0;
        const stack = []; for (let b = 0; b <= nv; b++) { let from = b; const t = b < nv ? up[b] : 0; while (stack.length && stack[stack.length - 1][1] >= t) { const [f, n] = stack.pop(), w = b - f; const l = Math.max(n, w) * CELL / 2 - KEEP, k = Math.min(n, w) * CELL / 2 - KEEP; if (l >= ROOM[0] && k >= ROOM[1] && n * w > best) { best = n * w; box = [a - n + 1, a + 1, f, b]; } from = f; } stack.push([from, t]); }
      }
      if (!box) break; const [a0, a1, b0, b1] = box; for (let a = a0; a < a1; a++) for (let b = b0; b < b1; b++) ok[a * nv + b] = 0;
      const u = u0 + (a0 + a1) / 2 * CELL, v = v0 + (b0 + b1) / 2 * CELL, x = -sn * u + cs * v, z = -cs * u - sn * v, lu = (a1 - a0) * CELL / 2 - KEEP, lv = (b1 - b0) * CELL / 2 - KEEP, turned = lv > lu, sill = Math.max(0, topAt(x, z) - level);
      const p = { x, z, h: turned ? h + Math.PI / 2 : h, l: turned ? lv : lu, w: turned ? lu : lv, y: level, sill, of: s.osm };
      if (edge.distance(x, z) < p.l + 1 || sill > SILL || level - topAt(x, z) > 1.2 || pads.some((o) => Math.abs(o.y - p.y) < 3 && Math.hypot(o.x - x, o.z - z) < 1.5)) continue; // (outlines of two volumes over one roof)
      let y = 0, n = 0; for (let a = a0; a < a1; a++) for (let b = b0; b < b1; b++) { y += Y[a * nv + b]; n++; } p.y = y / n; p.sill = Math.max(0, topAt(x, z) - p.y); pads.push(p); mine++;
    }
  }
}

// ---- what is higher than the outlines say --------------------------------------------------------------------------------------------
// By squares of 1 m: how high the drawn thing is there, and how high the collision has it within a metre and a half (eaves and
// sills stand out over the outline). What is more than OVER higher is joined with its neighbours to boxes no longer than BOX.
const K = 2, w = Math.floor(W / K), d = Math.floor(D / K), M = new Float32Array(w * d), T = new Float32Array(w * d), tall = [], BOX = 6;
for (let j = 0; j < d * K; j++) for (let i = 0; i < w * K; i++) { const q = (j / K | 0) * w + (i / K | 0); M[q] = Math.max(M[q], H[j * W + i]); }
for (const s of solids) for (let j = Math.max(0, Math.floor(s.minZ - Z0 - 2)); j <= Math.min(d - 1, s.maxZ - Z0 + 2); j++) for (let i = Math.max(0, Math.floor(s.minX - X0 - 2)); i <= Math.min(w - 1, s.maxX - X0 + 2); i++) {
  if (!(s.top > T[j * w + i])) continue; const x = X0 + i + 0.25, z = Z0 + j + 0.25, y = Math.max(s.base, s.top - 0.05), ring = (s.whole ?? s.rings)[0]; let near = inside(ring, x, z);
  for (let k = 0, l = ring.length - 2; k < ring.length && !near; l = k, k += 2) { const ex = ring[k] - ring[l], ez = ring[k + 1] - ring[l + 1], t = Math.max(0, Math.min(1, ((x - ring[l]) * ex + (z - ring[l + 1]) * ez) / (ex * ex + ez * ez || 1))); near = Math.hypot(ring[l] + ex * t - x, ring[l + 1] + ez * t - z) < 1.9; }
  if (near) T[j * w + i] = s.top;
}
const high = (i, j) => i < w && j < d && M[j * w + i] > T[j * w + i] + OVER && M[j * w + i] > 3.5, done = new Uint8Array(w * d);
for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
  if (done[j * w + i] || !high(i, j) || edge.distance(X0 + i, Z0 + j) < -30) continue; const y = M[j * w + i], like = (a, b) => high(a, b) && !done[b * w + a] && Math.abs(M[b * w + a] - y) < 1.5;
  let nx = 1, nz = 1; while (nx < BOX && like(i + nx, j)) nx++; for (let more = true; nz < BOX && more;) { for (let a = 0; a < nx && more; a++) more = like(i + a, j + nz); if (more) nz++; }
  let top = 0, base = 1e9; for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) { const q = (j + b) * w + i + a; done[q] = 1; top = Math.max(top, M[q]); base = Math.min(base, T[q]); }
  tall.push([X0 + i + nx / 2 - 0.25, Z0 + j + nz / 2 - 0.25, nx / 2, nz / 2, base, top]);
}
const out = { pads: pads.map((p) => [r2(p.x), r2(p.z), Math.round(p.h * 1e4) / 1e4, r2(p.l), r2(p.w), Math.round(p.y * 1000) / 1000, r2(p.sill), p.of]), tall: tall.flatMap((t) => [...t.slice(0, 4).map((v) => Math.round(v * 4)), Math.ceil(t[5] * 10)]) };
const look = process.argv.indexOf('--look'); if (look > 0) { const [x, z] = process.argv[look + 1].split(',').map(Number); for (let b = -8; b <= 8; b++) console.log(Array.from({ length: 17 }, (_, a) => at(x + (a - 8) * 1.5, z + b * 1.5).toFixed(1).padStart(6)).join('')); console.log('collision', topAt(x, z)); process.exit(); }
fs.writeFileSync(new URL('../public/data/roofs.json', import.meta.url), `{"pads":[\n${out.pads.map((p) => JSON.stringify(p)).join(',\n')}\n],"tall":${JSON.stringify(out.tall)}}\n`);
console.log(`roofs: ${out.pads.length} level pieces on ${new Set(pads.map((p) => p.of)).size} buildings, ${tall.length} things higher than their building`);

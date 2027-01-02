// The far shape of what is long and thin beside the streets: timber poles, the wires between them,
// railings, fences and low walls. One batch, one draw call, no shadows. Everything comes from the head of
// streets-close.bin (`far`, handed over by the parts in tools/streets/parts), so it stands where the close
// tier puts the full thing. Poles, wires and walls are drawn here at every distance (the close tier only
// adds to them); of a fence there are posts, rails and some of its bars here, and the close tier puts the rest between them.
//
//   { kind: 'pole', x, z, y, lx, lz, top, r0, r1, color }          lx, lz: how far its top leans
//   { kind: 'wire', a: [x, y, z], b: [x, y, z], sag, r, color }
//   { kind: 'bar', a: [x, y, z], b: [x, y, z], w, color }           a straight square bar (goals, masts, benches of src/sports-fields.js)
//   { kind: 'face', p: [[x, y, z] x 4], color }                     a flat face, seen from both sides
//   { kind: 'fence', a: [x, z], b: [x, z], y, h, bay, color, body }  body: share of the bay that looks filled (0 to 1)
import { breathe, inSteps } from './baked.js';
import * as THREE from 'three';
import { ChunkedBatch, splitSteps } from './chunks.js';
import { snowy } from './snow.js';

export const LINES = { square: 100, pole: 420, wire: 170, fence: 150, bar: 260, face: 320 }; // m: squares; seen to
const NAMES = { pole: 'street-pole', wire: 'street-wire', fence: 'street-fence-far', bar: 'street-bar', face: 'street-face' };

export async function createStreetLines(ctx, list) {
  if (!list?.length) return null;
  const B = Object.fromEntries(Object.keys(NAMES).map((k) => [k, build()]));
  for (const e of list) { const pause = breathe(); if (pause) await pause; DRAW[e.kind]?.(B[e.kind], e); }
  const parts = [];
  for (const [k, b] of Object.entries(B)) {
    if (!b.pos.length) continue;
    await breathe();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
    const C = LINES.square;
    for (const piece of (await inSteps(splitSteps(g, (x, z) => Math.floor(x / C) * 65536 + Math.floor(z / C)))).values()) parts.push({ geometry: piece, kind: NAMES[k], far: LINES[k] });
    g.dispose();
  }
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.name = 'street-lines'; snowy(material, 'roofs');
  const batch = await ChunkedBatch.make(parts, material, 'street-lines');
  batch.castShadow = false; batch.receiveShadow = false;
  ctx.scene.add(batch);
  const bands = ctx.culling?.tunables?.bands;
  if (bands) for (const k of Object.keys(NAMES)) bands[NAMES[k]] = { far: LINES[k], always: true };
  ctx.culling?.manage(batch);
  return { batch, stats() { const c = batch.chunks; let t = 0; for (let i = 0; i < c.count; i++) if (c.main[i]) t += c.tris[i]; return `street-lines ${list.length}: ${t.toLocaleString()} tris`; } };
}

function build() { return { pos: [], nor: [], col: [] }; }
const color = new THREE.Color();
function quad(B, a, b, c, d, hex, n = null) {
  if (!n) { const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]]; n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const L = Math.hypot(...n) || 1; n = n.map((q) => q / L); }
  color.setHex(hex);
  for (const p of [a, b, c, a, c, d]) { B.pos.push(...p); B.nor.push(...n); B.col.push(color.r, color.g, color.b); }
}
const DRAW = {
  pole(B, e) {
    const N = 6, ring = (r, y, t) => Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2; return [e.x + e.lx * t + Math.cos(a) * r, y, e.z + e.lz * t + Math.sin(a) * r]; });
    const p = ring(e.r0, e.y, 0), q = ring(e.r1, e.y + e.top, 1);
    for (let i = 0; i < N; i++) { const k = (i + 1) % N; quad(B, p[k], p[i], q[i], q[k], e.color); }
    quad(B, q[4], q[2], q[1], q[0], e.color, [0, 1, 0]); quad(B, q[5], q[4], q[2], q[0], e.color, [0, 1, 0]);
    if (e.arm) { // the crossarm, a flat board across the line
      const [ux, uz] = e.arm, y = e.y + e.top - 0.55, x = e.x + e.lx * 0.95, z = e.z + e.lz * 0.95, w = 1.2;
      quad(B, [x - ux * w, y - 0.06, z - uz * w], [x + ux * w, y - 0.06, z + uz * w], [x + ux * w, y + 0.06, z + uz * w], [x - ux * w, y + 0.06, z - uz * w], e.color);
    }
  },
  bar(B, { a, b, w, color: c }) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1, [x, y, z] = d.map((v) => v / L), h = w / 2, k = Math.hypot(x, z);
    const s = k < 0.01 ? [h, 0, 0] : [(-z / k) * h, 0, (x / k) * h], t = k < 0.01 ? [0, 0, h] : [(-x * y / k) * h, k * h, (-z * y / k) * h]; // across it, level and upright
    const at = (p, i, j) => [p[0] + s[0] * i + t[0] * j, p[1] + s[1] * i + t[1] * j, p[2] + s[2] * i + t[2] * j];
    for (const [i, j, m, n] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) quad(B, at(a, i, j), at(b, i, j), at(b, m, n), at(a, m, n), c);
  },
  face(B, e) { quad(B, ...e.p, e.color); },
  wire(B, e) {
    const L = Math.hypot(e.b[0] - e.a[0], e.b[2] - e.a[2]) || 1, n = L > 14 ? 7 : 3, sx = (-(e.b[2] - e.a[2]) / L) * e.r, sz = ((e.b[0] - e.a[0]) / L) * e.r;
    const at = (t) => [e.a[0] + (e.b[0] - e.a[0]) * t, e.a[1] + (e.b[1] - e.a[1]) * t - e.sag * 4 * t * (1 - t), e.a[2] + (e.b[2] - e.a[2]) * t];
    for (let i = 0; i < n; i++) {
      const p = at(i / n), q = at((i + 1) / n);
      quad(B, [p[0], p[1] - e.r, p[2]], [q[0], q[1] - e.r, q[2]], [q[0], q[1] + e.r, q[2]], [p[0], p[1] + e.r, p[2]], e.color);
      quad(B, [p[0] - sx, p[1], p[2] - sz], [q[0] - sx, q[1], q[2] - sz], [q[0] + sx, q[1], q[2] + sz], [p[0] + sx, p[1], p[2] + sz], e.color, [0, -1, 0]);
    }
  },
  fence(B, e) {
    const [ax, az] = e.a, [bx, bz] = e.b, L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
    const strip = (s0, s1, y0, y1) => quad(B, [ax + ux * s0, e.y + y0, az + uz * s0], [ax + ux * s1, e.y + y0, az + uz * s1], [ax + ux * s1, e.y + y1, az + uz * s1], [ax + ux * s0, e.y + y1, az + uz * s0], e.color);
    if (e.solid) { // a wall: two faces and its top
      const nx = -uz * e.solid / 2, nz = ux * e.solid / 2;
      for (const k of [1, -1]) quad(B, [ax + nx * k, e.y, az + nz * k], [bx + nx * k, e.y, bz + nz * k], [bx + nx * k, e.y + e.h, bz + nz * k], [ax + nx * k, e.y + e.h, az + nz * k], e.color);
      quad(B, [ax - nx, e.y + e.h, az - nz], [ax + nx, e.y + e.h, az + nz], [bx + nx, e.y + e.h, bz + nz], [bx - nx, e.y + e.h, bz - nz], e.color, [0, 1, 0]);
      return;
    }
    strip(0, L, e.h - 0.05, e.h); strip(0, L, 0.1, 0.14);
    const n = Math.max(1, Math.round(L / e.bay)), more = Math.round((e.body ?? 0) * 8); // a few bars stand for all of them
    for (let i = 0; i <= n; i++) { const s = (L * i) / n; strip(Math.max(0, s - 0.03), Math.min(L, s + 0.03), 0, e.h); if (i < n) for (let k = 1; k <= more; k++) { const c = s + (L / n) * k / (more + 1); strip(c - 0.009, c + 0.009, 0.12, e.h - 0.03); } }
  },
};

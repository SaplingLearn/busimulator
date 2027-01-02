// Lamp posts seen from the middle distance and from far away, as flat-coloured triangles in vertex
// colours: one near and one far template per look (src/lamp-looks.js has the measures). They go into
// ONE batch (createLampPosts), so every post, arm, lantern and banner of the city is one draw call (the banners' print is
// a field of the texture src/street-prints.js; everything else lies on its white spot);
// the close-up detail (flutes, scrolls, bolts, doors) is the job of tools/streets/parts/lamp_*.mjs,
// which fits on the near shape.
import * as THREE from 'three';
import { breathe } from './baked.js';
import { ChunkedBatch } from './chunks.js';
import { LAMP_LOOKS } from './lamp-looks.js';
import { BANNERS, CLOTH, HANG } from './banner-art.js';
import { PLAIN, streetPrints, uvOf } from './street-prints.js';
import { snowy } from './snow.js';
import { SLIM, meltBeforeLens } from './lens-way.js';

export const LAMP_POSTS = { cell: 24, nearFar: 50, far: 380 }; // m: culling squares; near shapes to here (10 m of hysteresis: they are there before the close tier, 40 m, that fits on them); far ones to here

const col = new THREE.Color();
class Shape {
  constructor() { this.p = []; this.c = []; this.n = []; }
  /** n: the normals of the three corners, where the piece is round; else the face's own is worked out later */
  tri(a, b, c, hex, n = null) { this.p.push(...a, ...b, ...c); if (n) this.n.push(...n[0], ...n[1], ...n[2]); else this.n.push(0, 0, 0, 0, 0, 0, 0, 0, 0); col.setHex(hex); for (let k = 0; k < 3; k++) this.c.push(col.r, col.g, col.b); }
  quad(a, b, c, d, hex) { this.tri(a, b, c, hex); this.tri(a, c, d, hex); }
  /** turned round the upright line through (cx, cz): rows [[r, y], ...] bottom up */
  lathe(rows, n, hex, cx = 0, cz = 0, turn = Math.PI / n, round = false) {
    for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < n; k++) {
      const a = turn + (k / n) * Math.PI * 2, b = turn + ((k + 1) / n) * Math.PI * 2, [r0, y0] = rows[i], [r1, y1] = rows[i + 1];
      const at = (r, t, y) => [cx + r * Math.sin(t), y, cz + r * Math.cos(t)];
      const L = Math.hypot(y1 - y0, r0 - r1) || 1, na = [Math.sin(a) * (y1 - y0) / L, (r0 - r1) / L, Math.cos(a) * (y1 - y0) / L], nb = [Math.sin(b) * (y1 - y0) / L, (r0 - r1) / L, Math.cos(b) * (y1 - y0) / L];
      if (r0 > 1e-4) this.tri(at(r0, a, y0), at(r0, b, y0), at(r1, b, y1), hex, round ? [na, nb, nb] : null);
      if (r1 > 1e-4) this.tri(at(r0, a, y0), at(r1, b, y1), at(r1, a, y1), hex, round ? [na, nb, na] : null);
    }
  }
  /** a pipe with n sides along points in the plane x = 0 */
  pipe(pts, r, n, hex) {
    const rings = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dy, dz) || 1;
      // across: x, and the normal in the plane
      return Array.from({ length: n }, (_, k) => { const t = Math.PI / n + (k / n) * Math.PI * 2, u = Math.cos(t) * r, v = Math.sin(t) * r; return [p[0] + u, p[1] + v * (dz / L), p[2] - v * (dy / L)]; });
    });
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n; k++) { const m = (k + 1) % n; this.quad(rings[i][k], rings[i][m], rings[i + 1][m], rings[i + 1][k], hex); }
  }
  /** a three-sided rod between any two points */
  beam(a, b, r, hex) {
    const d = Math.atan2(b[0] - a[0], b[2] - a[2]), c = Math.cos(d) * r, e = -Math.sin(d) * r, ring = (p) => [[p[0] + c, p[1], p[2] + e], [p[0] - c, p[1], p[2] - e], [p[0], p[1] - 1.6 * r, p[2]]], A = ring(a), B = ring(b);
    for (let k = 0; k < 3; k++) { const m = (k + 1) % 3; this.quad(A[k], B[k], B[m], A[m], hex); }
  }
  box(w, h, d, x, y, z, hex) {
    const a = [x - w / 2, y, z - d / 2], q = (i, j, k) => [a[0] + i * w, a[1] + j * h, a[2] + k * d];
    this.quad(q(0, 0, 1), q(1, 0, 1), q(1, 1, 1), q(0, 1, 1), hex); this.quad(q(1, 0, 0), q(0, 0, 0), q(0, 1, 0), q(1, 1, 0), hex);
    this.quad(q(1, 0, 1), q(1, 0, 0), q(1, 1, 0), q(1, 1, 1), hex); this.quad(q(0, 0, 0), q(0, 0, 1), q(0, 1, 1), q(0, 1, 0), hex);
    this.quad(q(0, 1, 1), q(1, 1, 1), q(1, 1, 0), q(0, 1, 0), hex); this.quad(q(0, 0, 0), q(1, 0, 0), q(1, 0, 1), q(0, 0, 1), hex);
  }
  done() { return { pos: new Float32Array(this.p), nor: new Float32Array(this.n), col: new Float32Array(this.c), tris: this.p.length / 9 }; }
}

function build(look, near) {
  const L = LAMP_LOOKS[look], s = new Shape(), P = L.post, H = P.at(-1)[1], arm = L.armColor ?? L.color, A = L.arm, T = L.lantern;
  const foot = P.filter((p) => p[1] < 1), top = P.at(-1);
  const round = !['concrete', 'octagon'].includes(look); // (those two have true flats)
  if (near) s.lathe(P, Math.min(8, L.sides), L.color, 0, 0, undefined, round);
  else { // two frustums: the foot, where it has one, and the shaft
    const wide = Math.max(...foot.map((p) => p[0])), neck = foot.at(-1);
    if (foot.length > 2) s.lathe([[wide, 0], [neck[0], neck[1]]], 4, L.color, 0, 0, undefined, true);
    s.lathe([foot.length > 2 ? neck : P[0], top], 4, L.color, 0, 0, undefined, true);
  }
  if (A) {
    const n = near ? 6 : 4, z = -A.reach;
    s.pipe([[0, A.y, 0], [0, A.y + A.rise, z]], A.r * (near ? 1 : 1.15), n, arm);
    if (T.long) { // flat head at the end of the arm
      const zc = z - T.long * 0.25;
      s.box(T.r * 2, 0.11, T.long, 0, T.y0, zc, arm);
      if (near) { s.box(T.r * 1.3, 0.05, T.long * 0.6, 0, T.y0 + 0.11, zc, arm); s.lathe([[0.05, T.y0 + 0.16], [0.045, T.y0 + 0.21], [0, T.y0 + 0.22]], 6, 0x3a3f42, 0, zc); }
    } else if (near) {
      // bell pendant: clamp, dome, ringed neck, flared shroud, rim
      s.lathe([[T.r * 0.92, T.y0 + 0.06], [T.r, T.y0 + 0.09], [T.r, T.y0 + 0.16], [T.r * 0.86, T.y0 + 0.26], [T.r * 0.5, T.y0 + 0.46], [T.r * 0.42, T.y0 + 0.62], [T.r * 0.5, T.y0 + 0.66], [T.r * 0.2, T.y0 + 0.8], [0.04, T.y0 + 0.82], [0.04, A.y]], 8, L.color, 0, z);
      // scroll bracket under the arm, and the spear on top
      const c = [];
      for (let i = 0; i <= 7; i++) { const t = (i / 7) * Math.PI * 1.25; c.push([0, A.y - 0.41 + 0.41 * Math.sin(t * 0.4) + (i > 5 ? -0.05 * (i - 5) : 0), -0.09 - 0.57 * (i / 7)]); }
      s.pipe(c, 0.018, 4, L.color);
    } else {
      s.lathe([[T.r, T.y0 + 0.08], [T.r * 0.45, T.y0 + 0.5], [0.04, A.y]], 5, L.color, 0, z);
    }
    if (look === 'avenue') s.lathe(near ? [[0.05, H], [0.075, H + 0.06], [0.03, H + 0.12], [0.05, H + 0.2], [0, L.top]] : [[0.06, H], [0, L.top]], near ? 6 : 4, L.color);
  } else if (look === 'acorn') {
    // the leafy cup and the pointed cap; the globe itself is the lens of citylights.js
    s.lathe(near ? [[0.085, T.y0 - 0.12], [0.16, T.y0 - 0.02], [0.17, T.y0 + 0.08], [0.13, T.y0 + 0.1]] : [[0.08, T.y0 - 0.1], [0.16, T.y0 + 0.08]], near ? 8 : 4, L.color);
    s.lathe(near ? [[0.13, T.y1 - 0.275], [0.19, T.y1 - 0.27], [0.12, T.y1 - 0.15], [0.03, T.y1 - 0.08], [0, T.y1]] : [[0.12, T.y1 - 0.275], [0.18, T.y1 - 0.27], [0, T.y1]], near ? 8 : 4, L.color);
  } else if (L.globes) { // arms and cups; the globes are lenses of citylights.js
    const cup = (x, y, z) => s.lathe([[0.05, y - 0.26], [0.1, y - 0.15]], near ? 6 : 4, L.color, x, z);
    cup(0, L.lens.y, 0); for (const [x, y, z] of L.globes) { cup(x, y, z); s.beam([0, y - 0.45, 0], [x, y - 0.24, z], 0.02, L.color); }
  } else {
    s.lathe(near ? [[T.r, T.y0 + 0.02], [0.05, T.y1], [0, T.y1 + 0.18]] : [[T.r, T.y0 + 0.02], [0, T.y1 + 0.1]], near ? 8 : 5, L.color);
  }
  return s.done();
}
/**
 * A pair of printed banners on rods either side of the post, one before and one behind (in the plane of the arm). From
 * either side the pair is one picture: design.left on the reader's left. Near by the cloth bellies a little between its rods.
 */
function banner(near, design) {
  const s = new Shape(), uv = [], rows = near ? HANG.rows : 1;
  for (const face of [1, -1]) for (const [side, field] of [[-1, design.left], [1, design.right]]) {
    const [u0, v0, u1, v1] = uvOf(field), z0 = -face * (side < 0 ? -HANG.gap - CLOTH.w : HANG.gap), z1 = z0 - face * CLOTH.w; // reader's left and right
    const at = (t) => { // height, sideways, the normal there
      const a = near ? HANG.belly * Math.PI / CLOTH.h * Math.cos(t * Math.PI) : 0, L = Math.hypot(1, a);
      return { x: face * 0.004 + (near ? HANG.belly * Math.sin(t * Math.PI) : 0), y: HANG.y + t * CLOTH.h, v: v0 + (v1 - v0) * t, n: [face / L, -face * a / L, 0] };
    };
    for (let k = 0; k < rows; k++) {
      const a = at(k / rows), b = at((k + 1) / rows), p = [[a.x, a.y, z0], [a.x, a.y, z1], [b.x, b.y, z1], [b.x, b.y, z0]];
      s.tri(p[0], p[1], p[2], 0xffffff, [a.n, a.n, b.n]); s.tri(p[0], p[2], p[3], 0xffffff, [a.n, b.n, b.n]);
      uv.push(u0, a.v, u1, a.v, u1, b.v, u0, a.v, u1, b.v, u0, b.v);
    }
  }
  const end = HANG.gap + CLOTH.w + 0.03;
  if (near) for (const y of [HANG.y - 0.01, HANG.y + CLOTH.h + 0.01]) s.pipe([[0, y, -end], [0, y, end]], 0.016, 4, 0x1b1e1e);
  return { ...s.done(), uv }; // the first corners are the cloth's, the rest is plain
}

/**
 * All lamp posts in one batch.
 * @param list [{ x, y, z, h, look, banner: index into BANNERS (src/banner-art.js) | null }]   h: +z of the lamp away from the road
 */
export async function createLampPosts(list, culling) {
  const T = {}, B = [true, false].map((near) => BANNERS.map((d) => banner(near, d))), cells = new Map();
  const tpl = (look) => (T[look] ??= [build(look, true), build(look, false)]);
  for (const l of list) {
    const key = Math.floor(l.x / LAMP_POSTS.cell) * 100003 + Math.floor(l.z / LAMP_POSTS.cell);
    let c = cells.get(key); if (!c) cells.set(key, (c = [])); c.push(l);
  }
  await breathe();
  for (const l of list) if (!T[l.look]) { tpl(l.look); await breathe(); }
  const print = streetPrints();
  await breathe();
  const merge = (cell, lod) => {
    let n = 0; for (const l of cell) n += tpl(l.look)[lod].pos.length + (l.banner != null ? B[lod][l.banner].pos.length : 0);
    const pos = new Float32Array(n), nor = new Float32Array(n), cl = new Float32Array(n), uv = new Uint16Array(n / 3 * 2);
    for (let i = 0; i < uv.length; i += 2) { uv[i] = PLAIN[0] * 65535; uv[i + 1] = PLAIN[1] * 65535; }
    let o = 0;
    const put = (t, l) => {
      const c = Math.cos(l.h), s = Math.sin(l.h);
      cl.set(t.col, o); if (t.uv) for (let i = 0, q = o / 3 * 2; i < t.uv.length; i++) uv[q + i] = Math.round(t.uv[i] * 65535);
      for (let i = 0; i < t.nor.length; i += 3) { const x = t.nor[i], z = t.nor[i + 2]; nor[o + i] = x * c + z * s; nor[o + i + 1] = t.nor[i + 1]; nor[o + i + 2] = -x * s + z * c; }
      for (let i = 0; i < t.pos.length; i += 3) { const x = t.pos[i], z = t.pos[i + 2]; pos[o + i] = l.x + x * c + z * s; pos[o + i + 1] = l.y + t.pos[i + 1]; pos[o + i + 2] = l.z - x * s + z * c; }
      o += t.pos.length;
    };
    for (const l of cell) { put(tpl(l.look)[lod], l); if (l.banner != null) put(B[lod][l.banner], l); }
    for (let i = 0; i < n; i += 9) {
      if (nor[i] || nor[i + 1] || nor[i + 2]) continue;
      const ax = pos[i + 3] - pos[i], ay = pos[i + 4] - pos[i + 1], az = pos[i + 5] - pos[i + 2], bx = pos[i + 6] - pos[i], by = pos[i + 7] - pos[i + 1], bz = pos[i + 8] - pos[i + 2];
      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, L = Math.hypot(x, y, z) || 1;
      for (let k = 0; k < 9; k += 3) { nor[i + k] = x / L; nor[i + k + 1] = y / L; nor[i + k + 2] = z / L; }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true));
    return g;
  };
  const parts = [];
  for (const cell of cells.values()) { // a few shapes, a thousand places: quick, and 7 MB if it were baked
    parts.push({ geometry: () => merge(cell, 0), kind: 'lamp-post', far: LAMP_POSTS.nearFar }, { geometry: () => merge(cell, 1), kind: 'lamp-post-far', near: LAMP_POSTS.nearFar, far: LAMP_POSTS.far });
  }
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, map: print });
  material.onBeforeCompile = (sh) => meltBeforeLens(sh, { wide: SLIM }); material.customProgramCacheKey = () => 'lamp-posts';
  const batch = await ChunkedBatch.make(parts, snowy(material, 'roofs'), 'lamp-posts', { facing: true, small: true, weld: true });
  batch.castShadow = false;
  batch.name = 'citylights-posts';
  const bands = culling?.tunables?.bands;
  if (bands) { bands['lamp-post'] = { far: LAMP_POSTS.nearFar, always: true }; bands['lamp-post-far'] = { near: LAMP_POSTS.nearFar, far: LAMP_POSTS.far, always: true }; }
  const tris = Object.fromEntries(Object.entries(T).map(([k, v]) => [k, v.map((t) => t.tris)]));
  return { batch, tris, drawn() { let n = 0; for (let i = 0; i < batch.chunks.count; i++) if (batch.chunks.main[i]) n += batch.chunks.tris[i]; return n; } };
}

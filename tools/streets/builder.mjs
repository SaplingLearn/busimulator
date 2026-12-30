// `out`, what a part's build(S, out) draws into, and the writer of public/models/streets-close.bin.
//
// Everything is a quad. An ITEM is one thing in one place, made with out.at() (lying in the paving)
// or out.stand() (standing on it). Inside its callback coordinates are the item's own metres:
//   +x along the kerb, +y up, +z away from the road; y = 0 is the ground it lies or stands on.
// The same drawing repeated in a thousand items costs almost nothing in the file.
import { gzipSync } from 'node:zlib';
import { STREET_KINDS, STREET_MATERIALS } from '../../src/street-materials.js';

export const CELL = 25, UNIT = 0.0005, MAX_EDGE = 8;
const UV_MIN = -16;            // uv: metres, in steps of UNIT, so 16 bits reach from -16 to 16.7
const inv = 1 / UNIT;
const FLOATS = 20;             // per quad in the scratch store: 12 corner units, 8 uv steps

export class Builder {
  constructor(S = null) {
    this.S = S;
    this.items = [];           // { part, x, y, z, h, tone, flat }
    this.materials = []; this.matIndex = new Map(); this.matParts = new Map();
    this.n = 0;
    this._room(4096);
    this.part = null; this.item = null; this.m = null;
    this.problems = [];        // [part, text, x, z]
    this.reach = null;         // (x, z) => can a camera of the game ever come near enough to draw it? What cannot is left out
  }
  _room(cap) {
    const grow = (T, k, old) => { const a = new T(cap * k); if (old) a.set(old); return a; };
    this.data = grow(Int32Array, FLOATS, this.data);
    this.nrm = grow(Int8Array, 3, this.nrm);
    this.mat = grow(Uint16Array, 1, this.mat);
    this.own = grow(Uint32Array, 1, this.own);
    this.cap = cap;
  }

  /** Leave out the quads for which test(q) is false. */
  keep(test) {
    let n = 0;
    for (let q = 0; q < this.n; q++) {
      if (!test(q)) continue;
      if (n !== q) { this.data.copyWithin(n * FLOATS, q * FLOATS, (q + 1) * FLOATS); this.nrm.copyWithin(n * 3, q * 3, q * 3 + 3); this.mat[n] = this.mat[q]; this.own[n] = this.own[q]; }
      n++;
    }
    this.n = n;
  }

  // ---- placing ------------------------------------------------------------------------------
  /** One thing that lies IN the paving (and leans with it on a ramp) at (x, z), turned by h (S gives h: +z then points away from the
   *  road). fn(o) draws it. Inside another item: the same, but in that item's own metres.
   *  opts: y (metres above the ground), tone (-1 .. 1, else picked by place) */
  at(x, z, h, fn, opts = {}) { return this._item(x, z, h, fn, opts, false); }
  /** The same for things that STAND on the ground, beside what the game itself stands there. */
  stand(x, z, h, fn, opts = {}) { return this._item(x, z, h, fn, opts, true); }
  _item(x, z, h, fn, opts, standing) {
    if (this.item) return this.put([x, opts.y ?? 0, z], [0, h, 0], fn);
    if (!Number.isFinite(x + z + h)) { this.problem('an item at a place that is no number', x, z); return this; }
    if (this.reach && !this.reach(x, z)) return this;
    const S = this.S, ground = S ? (standing ? S.foot(x, z) : S.y(x, z)) : 0;
    const r = (v) => Math.round(v * inv) / inv;
    const tone = opts.tone ?? (S ? S.rand(this.part, 'tone', x, z) * 2 - 1 : 0);
    this.item = { part: this.part, x: r(x), y: r(ground + (opts.y ?? 0)), z: r(z), h, tone: Math.round(Math.max(-1, Math.min(1, tone)) * 127), standing, slope: null };
    this.items.push(this.item);
    this.itemId = this.items.length - 1;
    this.m = null;
    const g = standing ? null : S?.slope?.(x, z);
    if (g) { const c = Math.cos(h), s = Math.sin(h); this.item.slope = g; this.m = [1, 0, 0, 0, g[0] * c - g[1] * s, 1, g[0] * s + g[1] * c, 0, 0, 0, 1, 0]; }
    try { fn(this); } finally { this.item = null; this.m = null; }
    return this;
  }
  /** Draw fn(o) moved by p = [x, y, z], turned by r = [about x, about y, about z] (radians, y last) and
   *  scaled by k (a number or [x, y, z]; a negative one mirrors). */
  put(p, r, fn, k = 1) {
    const keep = this.m, [a = 0, b = 0, c = 0] = r ?? [], s = typeof k === 'number' ? [k, k, k] : k;
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
    // R = Ry(b) Rx(a) Rz(c), columns scaled
    const m = [
      (cb * cc + sb * sa * sc) * s[0], (-cb * sc + sb * sa * cc) * s[1], sb * ca * s[2], p[0],
      ca * sc * s[0], ca * cc * s[1], -sa * s[2], p[1],
      (-sb * cc + cb * sa * sc) * s[0], (sb * sc + cb * sa * cc) * s[1], cb * ca * s[2], p[2],
    ];
    this.m = keep ? mul(keep, m) : m;
    try { fn(this); } finally { this.m = keep; }
    return this;
  }

  // ---- drawing ------------------------------------------------------------------------------
  /** A flat quad, corners counter-clockwise seen from outside. uv: four [u, v] in metres (else taken
   *  from the corners themselves: a level face gets [x, z], an upright one [along, y]). */
  quad(mat, a, b, c, d, uv = null) {
    if (!this.item) throw new Error(`${this.part}: draw inside out.at() or out.stand()`);
    const n = normal(a, b, c, d);
    if (!uv) uv = planar(n, a, b, c, d);
    const m = this.m;
    if (m) { a = apply(m, a); b = apply(m, b); c = apply(m, c); d = apply(m, d); if (det(m) < 0) { [b, d] = [d, b]; uv = [uv[0], uv[3], uv[2], uv[1]]; } }
    const e = Math.max(dist(a, b), dist(c, d)), f = Math.max(dist(b, c), dist(d, a));
    if (e > MAX_EDGE || f > MAX_EDGE) return this._cut(mat, a, b, c, d, uv, Math.ceil(e / MAX_EDGE - 1e-9), Math.ceil(f / MAX_EDGE - 1e-9));
    this._store(this._mat(mat), a, b, c, d, uv);
    return this;
  }
  tri(mat, a, b, c, uv = null) { return this.quad(mat, a, b, c, c, uv ? [uv[0], uv[1], uv[2], uv[2]] : null); }
  /** A flat convex polygon, counter-clockwise seen from outside. */
  poly(mat, pts, uv = null) {
    if (!uv) { const n = normal(...pts.slice(0, 4), pts[Math.min(3, pts.length - 1)]); uv = planar(n, ...pts); }
    for (let k = 1; k < pts.length - 1; k += 2) {
      const l = Math.min(k + 2, pts.length - 1);
      this.quad(mat, pts[0], pts[k], pts[k + 1], pts[l], [uv[0], uv[k], uv[k + 1], uv[l]]);
    }
    return this;
  }
  _cut(mat, a, b, c, d, uv, nu, nv) {
    nu = Math.max(1, nu); nv = Math.max(1, nv);
    const keep = this.m; this.m = null;
    const at = (P, i, j) => lerp(lerp(P[0], P[1], i / nu), lerp(P[3], P[2], i / nu), j / nv), P = [a, b, c, d];
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const k = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      this._store(this._mat(mat), ...k.map(([p, q]) => at(P, p, q)), k.map(([p, q]) => at(uv, p, q)));
    }
    this.m = keep;
    return this;
  }
  _store(mi, a, b, c, d, uv) {
    const n = normal(a, b, c, d), L = Math.hypot(n[0], n[1], n[2]);
    if (!(L > 0)) { this.problem(Number.isFinite(L) ? 'a face without area' : 'a corner that is no number'); return; }
    if (L < 2e-8) this.problem('a face smaller than 1e-8 m2');
    if (this.n === this.cap) this._room(this.cap * 2);
    const q = this.n++, D = this.data;
    let o = q * FLOATS;
    for (const p of [a, b, c, d]) { D[o++] = Math.round(p[0] * inv); D[o++] = Math.round(p[1] * inv); D[o++] = Math.round(p[2] * inv); }
    // whole 16 m off the uv keep it in range (every pattern of the shader repeats in that)
    for (const k of [0, 1]) {
      const lo = Math.min(uv[0][k], uv[1][k], uv[2][k], uv[3][k]), hi = Math.max(uv[0][k], uv[1][k], uv[2][k], uv[3][k]);
      const off = lo < UV_MIN || hi > 16.7 ? Math.floor((lo + 16) / 16) * 16 : 0;
      for (let i = 0; i < 4; i++) D[o + i * 2 + k] = Math.max(0, Math.min(65535, Math.round((uv[i][k] - off - UV_MIN) * inv)));
    }
    for (let k = 0; k < 3; k++) this.nrm[q * 3 + k] = Math.round((n[k] / L) * 127);
    this.mat[q] = mi;
    this.own[q] = this.itemId;
  }
  _mat(name) {
    let i = this.matIndex.get(name);
    if (i === undefined) {
      const m = STREET_MATERIALS[name] ?? this.partMaterials?.[name];
      if (!m) throw new Error(`${this.part}: no material '${name}' (src/street-materials.js, or export it from the part)`);
      if (!STREET_KINDS.includes(m.kind)) throw new Error(`${this.part}: material ${name} has an unknown kind '${m.kind}'`);
      i = this.materials.length;
      this.materials.push({ name, ...m });
      this.matIndex.set(name, i);
    }
    return i;
  }
  problem(text, x = this.item?.x, z = this.item?.z) { this.problems.push([this.part, text, x, z]); }
}

// ---- small vector helpers ----------------------------------------------------------------------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** Twice the area times the normal, by the diagonals (right for a triangle that repeats a corner too). */
function normal(a, b, c, d) {
  const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
  return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
}
function planar(n, ...pts) {
  const x = Math.abs(n[0]), y = Math.abs(n[1]), z = Math.abs(n[2]);
  return pts.map(y >= x && y >= z ? (p) => [p[0], p[2]] : x > z ? (p) => [p[2], p[1]] : (p) => [p[0], p[1]]);
}
const apply = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]];
function mul(a, b) {
  const r = new Array(12);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) r[i * 4 + j] = a[i * 4] * b[j] + a[i * 4 + 1] * b[4 + j] + a[i * 4 + 2] * b[8 + j] + (j === 3 ? a[i * 4 + 3] : 0);
  return r;
}
const det = (m) => m[0] * (m[5] * m[10] - m[6] * m[9]) - m[1] * (m[4] * m[10] - m[6] * m[8]) + m[2] * (m[4] * m[9] - m[5] * m[8]);

// ---- the world corners of a quad, and its cell ---------------------------------------------------
/** The 12 world coordinates of quad q into `w`. */
export function worldQuad(B, q, w) {
  const it = B.items[B.own[q]], C = it.C ?? (it.C = Math.cos(it.h)), S = it.S ?? (it.S = Math.sin(it.h)), D = B.data;
  for (let k = 0, o = q * FLOATS; k < 12; k += 3, o += 3) {
    const x = D[o] * UNIT, z = D[o + 2] * UNIT;
    w[k] = it.x + x * C + z * S; w[k + 1] = it.y + D[o + 1] * UNIT; w[k + 2] = it.z - x * S + z * C;
  }
  return w;
}
export const cellOf = (x, z) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);
export const cellAt = (key) => { const j = ((key % 65536) + 65536 + 32768) % 65536 - 32768; return [(key - j) / 65536, j]; };

// ---- the file --------------------------------------------------------------------------------------
/** The bytes of the file: format 'BCL1' (write_close_bin in tools/make_building_models.py describes it;
 *  src/buildings-close.js reads it) with `uv` said by the table (uvSet: which row of uvRow, eight numbers, each quad has), one more column, runTone, and `solids` (and what `extra` holds) in the head. A run is
 *  one item's quads of one material in one cell, in the item's own frame. */
export function encode(B, solids = [], keep = null, extra = {}) {
  const cells = new Map(), w = new Float64Array(12);
  for (let q = 0; q < B.n; q++) {
    if (keep && !keep(q)) continue;
    worldQuad(B, q, w);
    const key = cellOf(w[0], w[2]);
    let c = cells.get(key);
    if (!c) cells.set(key, (c = []));
    c.push(q);
  }
  const col = { cellX: [], cellZ: [], cellRuns: [], cellBox: [], runMat: [], runTurn: [], runTone: [], runQuads: [], runX: [], runY: [], runZ: [], quadShape: [], quadX: [], quadY: [], quadZ: [], uvSet: [] };
  const shapes = new Map(), shapeList = [], sets = new Map(), setList = [], D = B.data;
  const keys = [...cells.keys()].map((k) => [...cellAt(k), k]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (const [i, j, key] of keys) {
    const list = cells.get(key).sort((a, b) => B.mat[a] - B.mat[b] || a - b), x0 = i * CELL, z0 = j * CELL;
    let runs = 0, item = -1, mat = -1, px = 0, py = 0, pz = 0;
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const q of list) {
      worldQuad(B, q, w);
      for (let k = 0; k < 12; k++) { const a = k % 3; if (w[k] < lo[a]) lo[a] = w[k]; if (w[k] > hi[a]) hi[a] = w[k]; }
      const o = q * FLOATS, x = D[o], y = D[o + 1], z = D[o + 2];
      const far = Math.max(Math.abs(x - px), Math.abs(y - py), Math.abs(z - pz)) > 32000;
      if (B.own[q] !== item || B.mat[q] !== mat || far) {
        item = B.own[q]; mat = B.mat[q];
        const it = B.items[item], turn = ((-it.h / (2 * Math.PI)) % 1 + 1) % 1;
        col.runMat.push(mat); col.runTurn.push(Math.round(turn * 2 ** 24) % 2 ** 24); col.runTone.push(it.tone + 128); col.runQuads.push(0);
        col.runX.push(Math.round((w[0] - x0) * inv)); col.runY.push(Math.round(w[1] * inv)); col.runZ.push(Math.round((w[2] - z0) * inv));
        runs++; px = x; py = y; pz = z;
      }
      col.runQuads[col.runQuads.length - 1]++;
      col.quadX.push(x - px); col.quadY.push(y - py); col.quadZ.push(z - pz);
      px = x; py = y; pz = z;
      const s = [];
      for (const k of [3, 9]) for (let a = 0; a < 3; a++) s.push(D[o + k + a] - D[o + a]);
      for (let a = 0; a < 3; a++) s.push(D[o + 6 + a] - D[o + a] - s[a] - s[3 + a]);
      s.push(B.nrm[q * 3], B.nrm[q * 3 + 1], B.nrm[q * 3 + 2]);
      const id = s.join();
      let n = shapes.get(id);
      if (n === undefined) { shapes.set(id, (n = shapeList.length)); shapeList.push(s); }
      col.quadShape.push(n);
      const uv = D.slice(o + 12, o + 20), us = uv.join(); // few are different: 186,000 rows for 2.1 million quads
      let m = sets.get(us);
      if (m === undefined) { sets.set(us, (m = setList.length)); setList.push(uv); }
      col.uvSet.push(m);
    }
    col.cellX.push(i); col.cellZ.push(j); col.cellRuns.push(runs);
    [x0, 0, z0].forEach((c, a) => col.cellBox.push(Math.floor((lo[a] - c) * 100 - 0.05)));
    [x0, 0, z0].forEach((c, a) => col.cellBox.push(Math.ceil((hi[a] - c) * 100 + 0.05)));
  }
  col.shapeV = []; col.shapeN = [];
  for (let k = 0; k < 9; k++) for (const s of shapeList) col.shapeV.push(s[k]);
  for (let k = 9; k < 12; k++) for (const s of shapeList) col.shapeN.push(s[k]);
  col.uvRow = [];
  for (let k = 0; k < 8; k++) for (const s of setList) col.uvRow.push(s[k]);

  const columns = [], body = [];
  const add = (name, size, signed) => {
    const v = col[name], n = v.length, bytes = Buffer.alloc(n * size), top = 256 ** size;
    for (let i = 0; i < n; i++) {
      const x = signed ? (v[i] >= 0 ? 2 * v[i] : -2 * v[i] - 1) : v[i];
      if (!(x >= 0 && x < top)) throw new Error(`streets-close.bin: ${name} ${v[i]} does not fit ${size} bytes`);
      for (let k = 0, r = x; k < size; k++, r = Math.floor(r / 256)) bytes[k * n + i] = r & 255;
    }
    columns.push([name, size, signed ? 1 : 0, n]);
    body.push(bytes);
  };
  add('cellX', 2, 1); add('cellZ', 2, 1); add('cellRuns', 2, 0); add('cellBox', 2, 1);
  add('runMat', B.materials.length > 256 ? 2 : 1, 0); add('runTurn', 3, 0); add('runTone', 1, 0); add('runQuads', 3, 0); add('runX', 2, 0); add('runY', 3, 1); add('runZ', 2, 0);
  add('shapeV', 2, 1); add('shapeN', 1, 1); add('quadShape', 3, 0); add('quadX', 2, 1); add('quadY', 2, 1); add('quadZ', 2, 1); add('uvSet', 3, 0); add('uvRow', 2, 0);
  const head = {
    version: 1, cell: CELL, unit: UNIT, uv: { min: [UV_MIN, UV_MIN], step: [UNIT, UNIT] }, columns, solids, replaces: B.replaces ?? [], ...extra,
    materials: B.materials.map((m) => ({ name: m.name, color: linear(m.color), kind: m.kind, vary: m.vary ?? 0.05, textured: true })),
  };
  let js = Buffer.from(JSON.stringify(head));
  js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]);
  const top = Buffer.alloc(8); top.write('BCL1', 0, 'latin1'); top.writeUInt32LE(js.length, 4);
  const raw = Buffer.concat([top, js, ...body]);
  return { raw, bytes: gzipSync(raw, { level: 7 }), cells: keys.length, runs: col.runMat.length, shapes: shapeList.length };
}
const linear = (hex) => [16, 8, 0].map((s) => { const c = ((hex >> s) & 255) / 255; return Number((c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4).toFixed(5)); });

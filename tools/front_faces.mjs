// What is drawn of the outdoors round the front doors: every face of the buildings' three tiers (silhouette, detail,
// close) near a list of places, each with its material's name and colour. For tools/bake_front_doors.mjs and its test.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { decodeDetail } from '../src/buildings.js';
import { parseClose } from '../src/close-file.js';

const MODEL = 'models/buildings-charles-river';
const file = (name) => { const b = fs.readFileSync(new URL(`../public/${name}`, import.meta.url)); return b[0] === 0x1f ? zlib.gunzipSync(b) : b; };
const CELL = 4; // m

/** fn(corners: 9 or 12 numbers, material { name, color: linear rgb, textured }, tier 0..2) of every triangle (silhouette, detail) and quad (close). */
export function eachFace(fn) {
  const P = new Float64Array(12), tri = (p, a, b, c, m, tier) => { for (let k = 0; k < 3; k++) { P[k] = p[a * 3 + k]; P[3 + k] = p[b * 3 + k]; P[6 + k] = p[c * 3 + k]; } fn(P, 3, m, tier); };
  { // the silhouette: the generator writes plain nodes, no transforms
    const b = file(`${MODEL}.glb`), jl = b.readUInt32LE(12), g = JSON.parse(b.subarray(20, 20 + jl)), at = 20 + jl + 8;
    const array = (i) => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType], o = at + (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return new T(Uint8Array.from(b.subarray(o, o + a.count * { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type] * T.BYTES_PER_ELEMENT)).buffer); };
    for (const n of g.nodes) for (const p of g.meshes[n.mesh].primitives) {
      const q = g.materials[p.material], f = q.pbrMetallicRoughness ?? {}, m = { name: q.name, color: (f.baseColorFactor ?? [1, 1, 1]).slice(0, 3), textured: !!f.baseColorTexture }, pos = array(p.attributes.POSITION), idx = array(p.indices);
      for (let i = 0; i < idx.length; i += 3) tri(pos, idx[i], idx[i + 1], idx[i + 2], m, 0);
    }
  }
  for (const o of decodeDetail(new Uint8Array(file(`${MODEL}-detail.bin`)), null).children) {
    const m = { name: o.material.name, color: o.material.color.toArray(), textured: !!o.geometry.attributes.uv }, pos = o.geometry.attributes.position.array, idx = o.geometry.index.array;
    for (let i = 0; i < idx.length; i += 3) tri(pos, idx[i], idx[i + 1], idx[i + 2], m, 1);
  }
  const C = parseClose(new Uint8Array(file(`${MODEL}-close.bin`))), { shapeV: V, shapes: ns, unit } = C; // (as _decode() in src/buildings-close.js puts them together)
  for (let c = 0; c < C.cells; c++) for (let r = C.cellRun[c]; r < C.cellRun[c + 1]; r++) {
    const m = C.materials[C.runMat[r]], turn = C.runTurn[r] * (Math.PI / 8388608), cs = Math.cos(turn) * unit, sn = Math.sin(turn) * unit;
    const ox = C.cellX[c] * C.cell + C.runX[r] * unit, oy = C.runY[r] * unit, oz = C.cellZ[c] * C.cell + C.runZ[r] * unit;
    let ax = 0, ay = 0, az = 0;
    for (let q = C.runQuad[r]; q < C.runQuad[r + 1]; q++) {
      ax += C.quadX[q]; ay += C.quadY[q]; az += C.quadZ[q];
      const s = C.quadShape[q], x1 = V[s], y1 = V[s + ns], z1 = V[s + 2 * ns], x3 = V[s + 3 * ns], y3 = V[s + 4 * ns], z3 = V[s + 5 * ns];
      const x = [0, x1, x1 + x3 + V[s + 6 * ns], x3], y = [0, y1, y1 + y3 + V[s + 7 * ns], y3], z = [0, z1, z1 + z3 + V[s + 8 * ns], z3];
      for (let k = 0; k < 4; k++) { P[k * 3] = ox + (ax + x[k]) * cs - (az + z[k]) * sn; P[k * 3 + 1] = oy + (ay + y[k]) * unit; P[k * 3 + 2] = oz + (ax + x[k]) * sn + (az + z[k]) * cs; }
      fn(P, 4, m, 2);
    }
  }
}

/** places: [{ x, z, y0, y1, nx, nz (out), r: how far to both sides }]: each gets `faces`, [{ p: [[s, y, o], ...], m, tier, n: [s, y, o] }]; s to the right of who looks at it
 *  from outside, o out. Faces farther back than `back` or farther out than `out` are left away. */
export function facesAt(places, { back = 0.6, out = 0.6, over = 0.5 } = {}) {
  const cells = new Map(), key = (i, j) => i * 100003 + j;
  for (const p of places) {
    p.faces = [];
    for (let i = Math.floor((p.x - p.r - 1) / CELL); i <= Math.floor((p.x + p.r + 1) / CELL); i++) for (let j = Math.floor((p.z - p.r - 1) / CELL); j <= Math.floor((p.z + p.r + 1) / CELL); j++) { const k = key(i, j); if (cells.has(k)) cells.get(k).push(p); else cells.set(k, [p]); }
  }
  const seen = new Set();
  eachFace((P, n, m, tier) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let k = 0; k < n * 3; k += 3) { x0 = Math.min(x0, P[k]); x1 = Math.max(x1, P[k]); y0 = Math.min(y0, P[k + 1]); y1 = Math.max(y1, P[k + 1]); z0 = Math.min(z0, P[k + 2]); z1 = Math.max(z1, P[k + 2]); }
    seen.clear();
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) for (const d of cells.get(key(i, j)) ?? []) {
      if (seen.has(d)) continue; seen.add(d);
      if (y1 < d.y0 - 0.2 || y0 > d.y1 + over) continue;
      const q = []; let s0 = Infinity, s1 = -Infinity, o0 = Infinity, o1 = -Infinity;
      for (let k = 0; k < n * 3; k += 3) { const dx = P[k] - d.x, dz = P[k + 2] - d.z, s = dx * d.nz - dz * d.nx, o = dx * d.nx + dz * d.nz; q.push([s, P[k + 1], o]); s0 = Math.min(s0, s); s1 = Math.max(s1, s); o0 = Math.min(o0, o); o1 = Math.max(o1, o); }
      if (s1 < -d.r || s0 > d.r || o1 < -back || o0 > out) continue;
      let a = [0, 0, 0]; // Newell
      for (let k = 0; k < n; k++) { const [ax, ay, az] = q[k], [bx, by, bz] = q[(k + 1) % n]; a[0] += (ay - by) * (az + bz); a[1] += (az - bz) * (ax + bx); a[2] += (ax - bx) * (ay + by); }
      const L = Math.hypot(...a); if (L < 1e-9) continue;
      d.faces.push({ p: q, m, tier, n: a.map((v) => v / L), area: L / 2 });
    }
  });
  return places;
}

/** facesAt() of the doors, and those with a light at one side only put where their leaf is: facades.json has the middle of both (the
 *  two stiles say where: as far from each other as the leaf is wide). d.shift: m, to the right of who stands outside. */
export function doorsAt(doors) {
  for (const d of facesAt(doors)) {
    d.shift = 0;
    if (d.kind !== 'kit' || d.leaves !== 1) continue;
    const h = d.y1 - d.y0, tall = d.faces.filter((f) => f.n[2] > 0.95 && !f.m.textured && !/glass|pane(?!l)/.test(f.m.name)).map((f) => ({ name: f.m.name, o: f.p[0][2], a: Math.min(...f.p.map((p) => p[0])), b: Math.max(...f.p.map((p) => p[0])), y0: Math.min(...f.p.map((p) => p[1])), y1: Math.max(...f.p.map((p) => p[1])) }))
      .filter((f) => f.y1 - f.y0 > h * 0.6 && f.y0 < d.y0 + h * 0.35 && f.y1 < d.y1 + 0.06);
    let s = Infinity;
    for (const p of tall) for (const q of tall) if (p.name === q.name && Math.abs(p.o - q.o) < 0.004 && Math.abs(q.b - p.a - d.w) < 0.03 && Math.abs(p.a + q.b) / 2 < Math.abs(s)) s = (p.a + q.b) / 2;
    if (!(Math.abs(s) > 0.03 && s < Infinity)) continue;
    d.shift = s; d.x += s * d.nz; d.z -= s * d.nx;
    for (const f of d.faces) for (const p of f.p) p[0] -= s;
  }
  return doors;
}

/** Every door of tools/interiors/facades.json that a house with an inside can be entered by, as a place. */
export function facadeDoors(wanted = null) {
  const out = [], rows = fs.readFileSync(new URL('./interiors/facades.json', import.meta.url), 'utf8').split('\n');
  for (const l of rows) {
    if (!l.startsWith('{"ref"')) continue;
    const r = JSON.parse(l.replace(/,\s*$/, '')); if (wanted && !wanted.has(r.ref)) continue;
    r.doors.forEach(([x, y, nx, ny, w, y0, y1, leaf, glazed, kind, , recess, look, leaves, hand], i) => out.push({ ref: r.ref, i, x, z: -y, nx, nz: -ny, w, y0, y1, r: w / 2 + (kind === 'kit' && leaves === 1 ? 0.8 : 0.4), leaf, glazed, kind, recess, look, leaves, hand }));
  }
  return out;
}

// What of the planting is seen from farther than the close tier reaches: hedges, beds and their edge stones, in one
// plain mesh of flat colours (src/planting.js draws it, one draw call, from any distance and UNDER the leaves the
// close tier adds, so nothing changes when a player comes near).
//
// A part asks for it with   export function far(S, out) { out.stand(x, z, h, (o) => ...) }   - the same drawing, the
// same materials as in build(), and as few quads as will do.
import { gzipSync } from 'node:zlib';
import { Builder, worldQuad } from './builder.mjs';
import { STREET_MATERIALS } from '../../src/street-materials.js';

export const FAR_CELL = 60, FAR_UNIT = 0.005;
/** The far pieces of all parts that have some: { B, quads by part }. Call after bakeParts (claims are made). */
export function bakeFar(S, parts) {
  const B = new Builder(S), by = {};
  for (const p of parts) if (p.far) { const n = B.n; B.part = p.id; B.partMaterials = p.materials ?? {}; p.far(S, B); by[p.id] = B.n - n; }
  return { B, by };
}
/** The file: a JSON head (cells, quads in each), then for each quad its 4 corners as uint16 x, int16 y, uint16 z
 *  (5 mm steps from the cell's corner), its normal (3 int8, 1 spare) and its colour (3 uint8 sRGB, 1 spare). */
export function encodeFar(B) {
  const cells = new Map(), w = new Float64Array(12), inv = 1 / FAR_UNIT;
  for (let q = 0; q < B.n; q++) { worldQuad(B, q, w); const i = Math.floor((w[0] + w[6]) / 2 / FAR_CELL), j = Math.floor((w[2] + w[8]) / 2 / FAR_CELL), k = `${i},${j}`; if (!cells.has(k)) cells.set(k, { i, j, list: [] }); cells.get(k).list.push(q); }
  const list = [...cells.values()].sort((a, b) => a.i - b.i || a.j - b.j), pos = Buffer.alloc(B.n * 24), attr = Buffer.alloc(B.n * 8); let n = 0;
  const pad = 20; // m a quad may stick out of its cell
  for (const c of list) for (const q of c.list) {
    worldQuad(B, q, w);
    for (let k = 0; k < 4; k++) {
      const u = (v) => Math.max(0, Math.min(65535, Math.round(v * inv)));
      pos.writeUInt16LE(u(w[k * 3] - c.i * FAR_CELL + pad), n * 24 + k * 6); pos.writeInt16LE(Math.round(w[k * 3 + 1] * inv), n * 24 + k * 6 + 2); pos.writeUInt16LE(u(w[k * 3 + 2] - c.j * FAR_CELL + pad), n * 24 + k * 6 + 4);
    }
    const it = B.items[B.own[q]], C = Math.cos(it.h), S = Math.sin(it.h), x = B.nrm[q * 3], z = B.nrm[q * 3 + 2];
    attr.writeInt8(Math.round(x * C + z * S), n * 8); attr.writeInt8(B.nrm[q * 3 + 1], n * 8 + 1); attr.writeInt8(Math.round(-x * S + z * C), n * 8 + 2);
    const m = B.materials[B.mat[q]], t = STREET_MATERIALS[m.name] ?? m, k = 1 + (t.vary ?? 0) * it.tone / 127;
    [16, 8, 0].forEach((s, a) => attr.writeUInt8(Math.max(0, Math.min(255, Math.round(((t.color >> s) & 255) * k))), n * 8 + 4 + a));
    n++;
  }
  let js = Buffer.from(JSON.stringify({ version: 1, cell: FAR_CELL, unit: FAR_UNIT, pad, quads: B.n, cells: list.map((c) => [c.i, c.j, c.list.length]) }));
  js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]);
  const head = Buffer.alloc(8); head.write('PLN1', 0, 'latin1'); head.writeUInt32LE(js.length, 4);
  return gzipSync(Buffer.concat([head, js, pos, attr]), { level: 7 });
}

// Reads the close-up files (public/models/*-close.bin; the format: write_close_bin in tools/make_building_models.py) for
// src/buildings-close.js. No three.js here: src/world-worker.js does it off the page's thread.
import { atOnce } from './baked.js';

/** True for the inflated bytes of a close file. */
export const isClose = (b) => b.length > 8 && b[0] === 0x42 && b[1] === 0x43 && b[2] === 0x4c && b[3] === 0x31; // 'BCL1'

/** One byte-plane column (write_close_bin) as a typed array. */
function* column(bytes, o, n, size, signed) {
  const p1 = o + n, p2 = p1 + n, every = 32767; // the second and third byte of every value; a frame may pass after so many
  if (size === 1) {
    if (!signed) return bytes.slice(o, p1);
    const a = new Int8Array(n);
    for (let i = 0; i < n; i++) { if (!(i & every)) yield; const v = bytes[o + i]; a[i] = (v >>> 1) ^ -(v & 1); }
    return a;
  }
  const a = size === 2 ? (signed ? new Int16Array(n) : new Uint16Array(n)) : signed ? new Int32Array(n) : new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    if (!(i & every)) yield;
    const v = bytes[o + i] | (bytes[p1 + i] << 8) | (size === 2 ? 0 : bytes[p2 + i] << 16); a[i] = signed ? (v >>> 1) ^ -(v & 1) : v;
  }
  return a;
}

/**
 * Read a close file into typed arrays (nothing is expanded yet). No DOM, runs under node.
 * @param {Uint8Array} bytes  the inflated file
 */
export const parseClose = (bytes) => atOnce(closeSteps(bytes));
/** The same, for inSteps() (src/baked.js). */
export function* closeSteps(bytes) {
  if (!isClose(bytes)) throw new Error('not a close-tier file');
  const jl = new DataView(bytes.buffer, bytes.byteOffset).getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + jl)));
  const cols = {};
  let o = 8 + jl;
  for (const [name, size, signed, n] of head.columns) {
    cols[name] = yield* column(bytes, o, n, size, signed);
    o += n * size;
    yield;
  }
  const { cellX, cellZ, cellRuns, cellBox, runMat, runQuads } = cols;
  const cells = cellX.length, runs = runMat.length;
  // where each cell's runs, and each run's quads and uvs, start; quads per cell and material kind
  const cellRun = new Uint32Array(cells + 1), runQuad = new Uint32Array(runs + 1), runUv = new Uint32Array(runs);
  const textured = head.materials.map((m) => (m.textured ? 1 : 0));
  const quads = [new Uint32Array(cells), new Uint32Array(cells)]; // [plain, atlas]
  const box = new Float32Array(cells * 6);
  for (let c = 0; c < cells; c++) {
    cellRun[c + 1] = cellRun[c] + cellRuns[c];
    for (let k = 0; k < 6; k++) box[c * 6 + k] = cellBox[c * 6 + k] / 100 + (k % 3 === 0 ? cellX[c] : k % 3 === 2 ? cellZ[c] : 0) * head.cell;
  }
  for (let c = 0, r = 0, uv = 0; c < cells; c++) {
    for (; r < cellRun[c + 1]; r++) {
      const t = textured[runMat[r]];
      runQuad[r + 1] = runQuad[r] + runQuads[r];
      runUv[r] = uv;
      if (t) uv += runQuads[r] * 8;
      quads[t][c] += runQuads[r];
    }
  }
  return { ...cols, head, cells, cell: head.cell, unit: head.unit, materials: head.materials, uvScale: head.uv, textured, cellRun, runQuad, runUv, quads, box, shapes: cols.shapeN.length / 3, uvRows: (cols.uvRow?.length ?? 0) / 8 };
}

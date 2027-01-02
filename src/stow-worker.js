// Keeps the parts of the fixed world that are not near (src/stow.js): each packed by itself, and given out when it is asked for.
//
//   { take, arrays: [{ array, itemSize }], index, parts: [v, n, i, m] each }   a batch: from corner v n corners, from index i m of them
//   first of all it says { there: true }
//   { part, of, base }   -> { part, of, bytes }: the corners' attributes one after the other, then the indices for a place that begins at `base`
//
// In a packed part each index stands as the step from the one before: they shrink to a hundredth then. The corners go in as they are.
import { sweep } from './sweep.js';

const batches = [];
const free = (b) => b?.transfer?.(0); // at once: a browser may look for what nobody uses only when the whole world is put up (src/memory.js)
const packs = typeof CompressionStream !== 'undefined' && (() => { try { return Boolean(new CompressionStream('deflate-raw')); } catch { return false; } })();
const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

/** A part as it is sent, but for the indices: steps. */
function gather(B, r) {
  const [v, n, i, m] = B.parts.subarray(r * 4, r * 4 + 4), sizes = B.arrays.map(({ array: a, itemSize: k }) => n * k * a.BYTES_PER_ELEMENT), all = sizes.reduce((s, b) => s + (b + 3 & ~3), 0) + m * 4, out = new Uint8Array(all); let o = 0;
  B.arrays.forEach(({ array: a, itemSize: k }, q) => { out.set(new Uint8Array(a.buffer, a.byteOffset + v * k * a.BYTES_PER_ELEMENT, sizes[q]), o); o += sizes[q] + 3 & ~3; });
  if (m) { const to = new Int32Array(out.buffer, o, m), I = B.index; let was = v; for (let q = 0; q < m; q++) { const x = I[i + q]; to[q] = x - was; was = x; } }
  return out;
}
function place(B, r, bytes, base) { const m = B.parts[r * 4 + 3]; if (m) { const at = new Int32Array(bytes.buffer, bytes.byteLength - m * 4, m); let x = base; for (let q = 0; q < m; q++) at[q] = x += at[q]; } return bytes; }

let row = Promise.resolve(); // one batch after the other
async function pack(B) {
  for (let r = 0; r < B.packed.length; r++) { const raw = gather(B, r); if (!packs) { B.packed[r] = raw; continue; } B.packed[r] = await through(raw, new CompressionStream('deflate-raw')); free(raw.buffer); }
  let sum = 0; for (const p of B.packed) sum += p.length;
  for (const { array } of B.arrays) free(array.buffer); free(B.index?.buffer);
  B.arrays = B.index = null; sweep(500); self.postMessage({ packed: sum, of: B.of });
}
self.onmessage = async ({ data }) => {
  if (data.take !== undefined) { const B = batches[data.take] = { of: data.take, arrays: data.arrays, index: data.index, parts: data.parts, packed: new Array(data.parts.length / 4).fill(null) }; row = row.then(() => pack(B)).catch((e) => { setTimeout(() => { throw e; }); }); return; }
  const B = batches[data.of], kept = B.packed[data.part]; let bytes = null;
  try { bytes = place(B, data.part, kept ? (packs ? await through(kept, new DecompressionStream('deflate-raw')) : kept.slice()) : gather(B, data.part), data.base); } catch (e) { console.warn('[stow]', String(e)); }
  self.postMessage({ part: data.part, of: data.of, bytes }, bytes ? [bytes.buffer] : []);
};
self.postMessage({ there: true });

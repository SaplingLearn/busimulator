// A small file format for typed arrays that are worked out at build time (tools/bake_world.mjs) and
// read by src/world-worker.js. No three.js here: the worker's download stays a few KB.
//
//   'WPK1', u32 length of the JSON, the JSON padded to 4 bytes, then the arrays' bytes; all of it gzipped.
//   JSON: { meta, arrays: [ { name, type, n, k, how, q? } ] }
//
// An array of n rows of k numbers is stored column by column, each number as the difference from the
// row above, the bytes of the differences sorted by significance: neighbours in a mesh are alike, so
// most of those bytes are 0 and gzip takes them out. how:
//   'bits'   exact, any type (floats: the difference of their bit patterns)
//   'guess'  xyz floats, exact, of the mesh whose index array is called `mesh` (stored before it): where a
//            vertex completes a parallelogram, the difference from that corner, else from the vertex before
//   'step'   floats rounded to multiples of 1/q
//   'rows'   for few different rows: a table of them, and for each row its number in the table, two bytes, or three if there are more
//   'index'  a triangle list: how far each index is below the next vertex never used before
//   'raw'    as it is

const TYPES = { Float64Array, Float32Array, Uint32Array, Int32Array, Uint16Array, Int16Array, Uint8Array, Int8Array, Uint8ClampedArray };
const WORDS = { 1: Uint8Array, 2: Uint16Array, 4: Uint32Array };

function split(words, k) { // rows of k words -> columns, differences, byte planes
  const n = words.length / k, w = words.BYTES_PER_ELEMENT, out = new Uint8Array(words.byteLength);
  const mask = w === 4 ? 0xffffffff : w === 2 ? 0xffff : 0xff;
  for (let c = 0, o = 0; c < k; c++) {
    for (let i = 0, was = 0; i < n; i++, o++) {
      const v = words[i * k + c], s = ((v - was) << (32 - 8 * w)) >> (32 - 8 * w);
      const d = ((s << 1) ^ (s >> 31)) & mask; // small either way: small number
      for (let b = 0; b < w; b++) out[b * words.length + o] = d >>> (8 * b);
      was = v;
    }
  }
  return out;
}
function planes(d) {
  const out = new Uint8Array(d.length * 4);
  for (let i = 0; i < d.length; i++) for (let b = 0; b < 4; b++) out[b * d.length + i] = d[i] >>> (8 * b);
  return out;
}
function join(bytes, Words, count, k) {
  const words = new Words(count), n = count / k, w = Words.BYTES_PER_ELEMENT;
  const b1 = count, b2 = count * 2, b3 = count * 3;
  for (let c = 0, o = 0; c < k; c++) {
    let was = 0;
    if (w === 4) for (let i = 0, j = c; i < n; i++, o++, j += k) { const d = bytes[o] | bytes[b1 + o] << 8 | bytes[b2 + o] << 16 | bytes[b3 + o] << 24; was = (was + ((d >>> 1) ^ -(d & 1))) | 0; words[j] = was; }
    else if (w === 2) for (let i = 0, j = c; i < n; i++, o++, j += k) { const d = bytes[o] | bytes[b1 + o] << 8; was = (was + ((d >>> 1) ^ -(d & 1))) | 0; words[j] = was; }
    else for (let i = 0, j = c; i < n; i++, o++, j += k) { const d = bytes[o]; was = (was + ((d >>> 1) ^ -(d & 1))) | 0; words[j] = was; }
  }
  return words;
}

/** For each vertex of an indexed mesh whose place can be guessed (shared + shared - opposite): the three, else -1. */
function parallelograms(index, n) {
  const p = new Int32Array(n * 3).fill(-1);
  let hi = 0, a = -1, b = -1, c = -1;
  for (let t = 0; t < index.length; t += 3) {
    const d = index[t], e = index[t + 1], f = index[t + 2];
    // a fan: the last triangle's first and third corner, then a new one
    if (f === hi && d === a && e === c && f > 0) { p[f * 3] = a; p[f * 3 + 1] = c; p[f * 3 + 2] = b; }
    hi = Math.max(hi, d + 1, e + 1, f + 1);
    a = d; b = e; c = f;
  }
  return p;
}

/** Bytes of a row's number + 1. */
const idBytes = (rows) => (rows > 65535 ? 3 : 2);

/** @param {{ name: string, array: ArrayLike<number>, k?: number, how?: string, q?: number }[]} arrays  @returns {Uint8Array} not gzipped yet */
export function encodePack(meta, arrays) {
  const heads = [], bodies = [];
  for (const { name, array, k = 1, how = 'bits', q, mesh } of arrays) {
    const w = array.BYTES_PER_ELEMENT;
    let body, rows;
    if (how === 'raw') body = new Uint8Array(array.buffer.slice(array.byteOffset, array.byteOffset + array.byteLength));
    else if (how === 'rows') {
      const seen = new Map(), table = [], ids = new Uint32Array(array.length / k);
      for (let i = 0; i < ids.length; i++) {
        const key = array.subarray(i * k, i * k + k).join();
        let id = seen.get(key);
        if (id === undefined) { seen.set(key, (id = seen.size)); table.push(...array.subarray(i * k, i * k + k)); }
        ids[i] = id;
      }
      rows = seen.size;
      if (rows > 0xfffffe) throw new Error(`${name}: ${rows} different rows`);
      const T = split(new WORDS[w](array.constructor.from(table).buffer), k), a = ids.length, wide = idBytes(rows);
      body = new Uint8Array(T.length + a * wide);
      body.set(T);
      // where a row is the same as the one above: 0; else its number + 1
      for (let i = 0; i < a; i++) { const d = i && ids[i] === ids[i - 1] ? 0 : ids[i] + 1; for (let b = 0; b < wide; b++) body[T.length + a * b + i] = d >>> (8 * b); }
    } else if (how === 'guess') {
      const n = array.length / 3, g = parallelograms(arrays.find((o) => o.name === mesh).array, n), d = new Uint32Array(n * 3);
      const bits = new Int32Array(array.buffer, array.byteOffset, array.length), f = new Float32Array(1), fb = new Int32Array(f.buffer);
      for (let c = 0; c < 3; c++) for (let i = 0; i < n; i++) {
        const o = i * 3;
        f[0] = g[o] >= 0 ? array[g[o] * 3 + c] + array[g[o + 1] * 3 + c] - array[g[o + 2] * 3 + c] : i ? array[o - 3 + c] : 0;
        const e = (bits[o + c] - fb[0]) | 0;
        d[c * n + i] = (e << 1) ^ (e >> 31);
      }
      body = planes(d);
    } else if (how === 'step') body = split(new Uint32Array(Int32Array.from(array, (v) => Math.round(v * q)).buffer), k);
    else if (how === 'index') {
      const d = new Uint32Array(array.length);
      for (let i = 0, hi = 0; i < array.length; i++) {
        if (array[i] > hi) throw new Error(`${name}: vertices are not in order of use`);
        d[i] = hi - array[i];
        if (array[i] === hi) hi++;
      }
      body = planes(d);
    } else if (w === 8) body = split(new Uint32Array(array.buffer.slice(array.byteOffset, array.byteOffset + array.byteLength)), k * 2);
    else body = split(new WORDS[w](array.buffer.slice(array.byteOffset, array.byteOffset + array.byteLength)), k);
    heads.push({ name, type: array.constructor.name, n: array.length, k, how, q, mesh, rows });
    bodies.push(body);
  }
  let json = JSON.stringify({ meta, arrays: heads });
  while (new TextEncoder().encode(json).length % 4) json += ' ';
  const head = new TextEncoder().encode(json);
  const out = new Uint8Array(8 + head.length + bodies.reduce((s, b) => s + b.length, 0));
  out.set([0x57, 0x50, 0x4b, 0x31]);
  new DataView(out.buffer).setUint32(4, head.length, true);
  out.set(head, 8);
  let o = 8 + head.length;
  for (const b of bodies) { out.set(b, o); o += b.length; }
  return out;
}

/** Several packs in one file: each with its length before it. */
export function joinPacks(packs) {
  const out = new Uint8Array(packs.reduce((n, p) => n + 4 + p.length, 0)), view = new DataView(out.buffer);
  let o = 0;
  for (const p of packs) { view.setUint32(o, p.length, true); out.set(p, o + 4); o += 4 + p.length; }
  return out;
}
export function* packsOf(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  for (let o = 0; o < bytes.length;) { const n = view.getUint32(o, true); yield bytes.subarray(o + 4, o + 4 + n); o += 4 + n; }
}

export const isPack = (b) => b.length > 8 && b[0] === 0x57 && b[1] === 0x50 && b[2] === 0x4b && b[3] === 0x31;

/** @param {Uint8Array} bytes inflated
 *  @returns {{ meta: any, arrays: Record<string, any> }} */
export function decodePack(bytes) {
  if (!isPack(bytes)) throw new Error('not a world pack');
  const jl = new DataView(bytes.buffer, bytes.byteOffset).getUint32(4, true);
  const { meta, arrays } = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + jl)));
  const out = {};
  let o = 8 + jl;
  for (const { name, type, n, k, how, q, mesh, rows } of arrays) {
    const T = TYPES[type], w = how === 'index' || how === 'step' || how === 'guess' ? 4 : T.BYTES_PER_ELEMENT;
    const size = how === 'rows' ? rows * k * w + (n / k) * idBytes(rows) : n * w, body = bytes.subarray(o, o + size);
    o += size;
    if (how === 'raw') out[name] = new T(body.slice().buffer);
    else if (how === 'rows') {
      const table = new T(join(body, WORDS[w], rows * k, k).buffer), a = new T(n), m = n / k, at = rows * k * w, wide = idBytes(rows) > 2;
      for (let i = 0, id = 0, j = 0; i < m; i++) {
        const d = body[at + i] | body[at + m + i] << 8 | (wide ? body[at + m * 2 + i] << 16 : 0);
        if (d) id = (d - 1) * k;
        for (let c = 0; c < k; c++, j++) a[j] = table[id + c];
      }
      out[name] = a;
    } else if (how === 'guess') {
      const m = n / 3, g = parallelograms(out[mesh], m), v = new T(n), bits = new Int32Array(v.buffer), n2 = n * 2, n3 = n * 3;
      const f = new Float32Array(1), fb = new Int32Array(f.buffer);
      for (let i = 0, j = 0; i < m; i++) {
        const p0 = g[j], p1 = g[j + 1], p2 = g[j + 2];
        for (let c = 0, e = i; c < 3; c++, j++, e += m) {
          const d = body[e] | body[n + e] << 8 | body[n2 + e] << 16 | body[n3 + e] << 24;
          let was;
          if (p0 >= 0) { f[0] = v[p0 * 3 + c] + v[p1 * 3 + c] - v[p2 * 3 + c]; was = fb[0]; } else was = i ? bits[j - 3] : 0;
          bits[j] = was + ((d >>> 1) ^ -(d & 1));
        }
      }
      out[name] = v;
    } else if (how === 'step') {
      const ints = new Int32Array(join(body, Uint32Array, n, k).buffer), f = new T(n);
      for (let i = 0; i < n; i++) f[i] = ints[i] / q;
      out[name] = f;
    } else if (how === 'index') {
      const a = new T(n), n2 = n * 2, n3 = n * 3;
      for (let i = 0, hi = 0; i < n; i++) {
        const d = body[i] | body[n + i] << 8 | body[n2 + i] << 16 | body[n3 + i] << 24;
        a[i] = hi - d;
        if (d === 0) hi++;
      }
      out[name] = a;
    } else if (w === 8) out[name] = new T(join(body, Uint32Array, n * 2, k * 2).buffer);
    else out[name] = new T(join(body, WORDS[w], n, k).buffer);
  }
  return { meta, arrays: out };
}

/** Only for the workers: a file of the bake, unpacked. tell(got, all or 0): so many of its bytes are here, four times a second. */
export async function inflated(url, { tell = null, ...how } = {}) {
  const res = await fetch(url, how);
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  if (!tell || !res.body) return unpacked(new Uint8Array(await res.arrayBuffer()));
  const all = res.headers.get('content-encoding') ? 0 : Number(res.headers.get('content-length')) || 0, parts = []; // (packed on the way: another number)
  let got = 0, at = 0, said = 0;
  for (const reader = res.body.getReader(); ;) {
    const { done, value } = await reader.read(), now = performance.now();
    if (value) { parts.push(value); got += value.length; }
    if (done || now - said > 250) { tell(got, all); said = now; }
    if (done) break;
  }
  const whole = new Uint8Array(got);
  for (const p of parts) { whole.set(p, at); at += p.length; }
  return unpacked(whole);
}
/** Gzipped by the bake; a host that already inflated it hands over the bare file. */
export async function unpacked(buf) {
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  return buf;
}

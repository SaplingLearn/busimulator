// Plain JavaScript values as a few typed arrays and a little JSON, for src/baked.js. What a builder
// returns goes in, the same value comes out: numbers, strings, booleans, null, undefined, arrays,
// plain objects, Map, Set and typed arrays, in any nesting, exact to the last bit. An object that is
// met twice comes out as one object again, circles too. Functions and objects of a class are refused.
// (One thing may differ: the order of the keys in a list of objects that do not all have the same keys.)
//
// Lists of like objects are stored as a table, a column for each key; numbers go into three pools
// (integers, 32 bit floats, doubles). No three.js here: src/world-worker.js runs the reading half.

const MISSING = Symbol('missing');
const isPlain = (v) => { const p = Object.getPrototypeOf(v); return p === Object.prototype || p === null; };
const isNumber = (v) => typeof v === 'number';
const isRow = (v) => v !== null && typeof v === 'object' && !Array.isArray(v) && !ArrayBuffer.isView(v) && !(v instanceof Map) && !(v instanceof Set) && isPlain(v);

/** @returns {{ tree: any, arrays: { name: string, array: any, k?: number, mesh?: string }[] }} for encodePack() (src/pack.js) */
export function encodeValues(value, name = 'value') {
  const ids = new Map(), arrays = [], ints = [], floats = [], doubles = [];
  const fail = (why, path) => { throw new Error(`baked '${name}': ${path || 'the value'} ${why}`); };
  /** All numbers: into the smallest pool that keeps them. */
  function numbers(v) {
    let int = true, single = true;
    for (const x of v) {
      if (int && (!Number.isInteger(x) || Math.abs(x) > 0x7fffffff || Object.is(x, -0))) int = false;
      if (single && Math.fround(x) !== x && !Number.isNaN(x)) single = false;
    }
    const pool = int ? ints : single ? floats : doubles;
    for (const x of v) pool.push(x);
    return [int ? 'i' : single ? 'f' : 'd', v.length];
  }
  function list(v, path) { // the elements of an array, or a column of a table
    if (v.length > 3) {
      if (v.includes(MISSING)) return ['h', numbers(v.map((x) => (x === MISSING ? 0 : 1))), list(v.filter((x) => x !== MISSING), path)];
      if (v.every(isNumber)) return numbers(v);
      if (v.every((x) => typeof x === 'boolean')) return ['b', numbers(v.map(Number))];
      if (v.every((x) => typeof x === 'string')) { const words = [...new Set(v)], at = new Map(words.map((w, i) => [w, i])); return ['s', words, numbers(v.map((x) => at.get(x)))]; }
      if (v.every((x) => x === null || (Array.isArray(x) && x.every(isNumber) && !ids.has(x)))) {
        const own = v.filter(Boolean);
        if (own.length && new Set(own).size === own.length) {
          for (const x of own) ids.set(x, ids.size);
          return ['l', numbers(v.map((x) => (x ? x.length : -1))), numbers(own.flat())];
        }
      }
      if (v.every((x) => isRow(x) && !ids.has(x)) && new Set(v).size === v.length) {
        const keys = []; for (const x of v) for (const k of Object.keys(x)) if (!keys.includes(k)) keys.push(k);
        for (const x of v) ids.set(x, ids.size);
        return ['t', v.length, keys, keys.map((k) => list(v.map((x) => (Object.hasOwn(x, k) ? x[k] : MISSING)), `${path}[].${k}`))];
      }
    }
    return ['a', v.map((x, i) => (x === MISSING ? ['0'] : one(x, `${path}[${i}]`)))];
  }
  function one(v, path) {
    if (v === null || typeof v === 'boolean' || typeof v === 'string') return v;
    if (v === undefined) return ['u'];
    if (typeof v === 'number') return Number.isFinite(v) && !Object.is(v, -0) ? v : ['n', Object.is(v, -0) ? '-0' : String(v)];
    if (typeof v !== 'object') return fail(`is a ${typeof v}`, path);
    if (ids.has(v)) return ['r', ids.get(v)];
    ids.set(v, ids.size);
    if (Array.isArray(v)) return ['A', list(v, path)];
    if (ArrayBuffer.isView(v)) { arrays.push({ name: `a${arrays.length}`, array: v }); return ['T', arrays.length - 1]; }
    if (v instanceof Map) return ['M', list([...v.keys()], `${path}.keys`), list([...v.values()], `${path}.values`)];
    if (v instanceof Set) return ['S', list([...v], path)];
    if (!isPlain(v)) return fail(`is a ${v.constructor?.name}: hand over plain data`, path);
    return ['o', Object.keys(v), Object.keys(v).map((k) => one(v[k], path ? `${path}.${k}` : k))];
  }
  const tree = one(value, '');
  // what the arrays are, for a smaller file: rows of three (attributes), the triangles a position belongs to
  const entry = (a) => arrays.find((x) => x.array === a);
  for (const v of ids.keys()) {
    if (ArrayBuffer.isView(v.array) && v.itemSize > 1) entry(v.array).k = v.itemSize;
    if (v.index instanceof Uint32Array && v.attributes?.position?.array instanceof Float32Array) entry(v.attributes.position.array).mesh = entry(v.index).name;
  }
  arrays.sort((a, b) => Boolean(a.mesh) - Boolean(b.mesh)); // the triangles first
  arrays.push({ name: 'ints', array: Int32Array.from(ints) }, { name: 'floats', array: Float32Array.from(floats) }, { name: 'doubles', array: Float64Array.from(doubles) });
  return { tree, arrays };
}

/** @param {{ tree: any, arrays: Record<string, any> }} pack */
export function decodeValues({ tree, arrays }) {
  const seen = [], at = { i: 0, f: 0, d: 0 }, pools = { i: arrays.ints, f: arrays.floats, d: arrays.doubles };
  const keep = (v) => { seen.push(v); return v; };
  const numbers = ([pool, n]) => { const o = at[pool]; at[pool] += n; return Array.from(pools[pool].subarray(o, o + n)); };
  function list(node, out = []) { // fills `out`, which may be known to somebody already
    const put = (v) => { for (const x of v) out.push(x); return out; };
    switch (node[0]) {
      case 'i': case 'f': case 'd': return put(numbers(node));
      case 'h': { const has = numbers(node[1]), v = list(node[2]); let k = 0; return put(has.map((h) => (h ? v[k++] : MISSING))); }
      case 'b': return put(numbers(node[1]).map(Boolean));
      case 's': return put(numbers(node[2]).map((k) => node[1][k]));
      case 'l': {
        const sizes = numbers(node[1]), [pool] = node[2], all = pools[pool];
        for (const n of sizes) { if (n < 0) { out.push(null); continue; } const o = at[pool]; at[pool] += n; out.push(keep(Array.from(all.subarray(o, o + n)))); }
        return out;
      }
      case 't': {
        const [, n, keys, columns] = node, rows = [];
        for (let i = 0; i < n; i++) rows.push(keep({}));
        columns.forEach((c, k) => { const v = list(c), key = keys[k]; for (let i = 0; i < n; i++) if (v[i] !== MISSING) rows[i][key] = v[i]; });
        return put(rows);
      }
      default: for (const x of node[1]) out.push(Array.isArray(x) && x[0] === '0' ? MISSING : one(x)); return out;
    }
  }
  function one(v) {
    if (!Array.isArray(v)) return v;
    switch (v[0]) {
      case 'u': return undefined;
      case 'n': return Number(v[1]);
      case 'r': return seen[v[1]];
      case 'A': return list(v[1], keep([]));
      case 'T': return keep(arrays[`a${v[1]}`]);
      case 'M': { const m = keep(new Map()), k = list(v[1]), x = list(v[2]); k.forEach((key, i) => m.set(key, x[i])); return m; }
      case 'S': { const s = keep(new Set()); for (const x of list(v[1])) s.add(x); return s; }
      case 'o': { const o = keep({}); v[1].forEach((k, i) => { o[k] = one(v[2][i]); }); return o; }
      default: throw new Error(`values: ${v[0]}`);
    }
  }
  return one(tree);
}

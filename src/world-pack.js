// The static world as tools/bake_world.mjs left it: fetched and unpacked in workers, put together
// here without touching a vertex. A file that is missing or unreadable is no fault: the game then works
// it out itself, slowly, as the bake does.
//
// What the files are called stands in src/world-files.js: a script can never meet the files of another version, not in a cache either.
import { setBaked } from './baked.js';
import { ChunkedBatch } from './chunks.js';
import { memory } from './memory.js';
import { gone } from './updated.js';
import { LATER, worldFile } from './world-files.js';

const CORES = 4, FEW = 2; // up to so many cores: so many pieces of `later` are unpacked side by side; else all at once. On a phone one after the other: each takes three times its size meanwhile

let told = () => {};
/** fn(name, got, all or 0): bytes of a file that the player waits for have come (src/loading.js). */
export const onBytes = (fn) => { told = fn; };
function ask(message, name, onValue = null) {
  if (typeof Worker === 'undefined') return Promise.resolve(null);
  return new Promise((ok) => {
    const worker = new Worker(new URL('./world-worker.js', import.meta.url), { type: 'module' });
    const done = (pack, why) => { worker.terminate(); if (!pack && (!why || / 404/.test(why)) && gone(name)) return; if (!pack) console.warn(`[world] ${name} not used:`, why); ok(pack); };
    worker.onmessage = ({ data }) => { if ('got' in data) told(name, data.got, data.all); else if (onValue && data.name) onValue(data.name, data.value); else done(data.pack ?? null, data.error); };
    worker.onerror = (e) => done(null, e.message);
    worker.postMessage(message);
  });
}
const full = (url) => (typeof Worker === 'undefined' ? url : new URL(url, location.href).href); // (under node nobody asks for it)
/** { levels: the facade atlas's mip chain, mask: the wall mask's, noise: the walls' grain } or null */
export const loadImages = (limit, surfaceUrl) => ask({ atlasUrl: full(worldFile('atlas.png')), surfaceUrl: full(surfaceUrl), limit }, 'atlas.png');

const readValues = (file) => ask({ valuesUrl: full(worldFile(`${file}.bin`)) }, `${file}.bin`, setBaked);
/** The values of src/baked.js: 'first' for the first picture, 'later' for the rest, which lies in several files. What does not come is made on the page. */
export async function readBaked(name) {
  if (name !== 'later') return readValues(name);
  const todo = [...LATER], came = [], lane = async () => { while (todo.length) came.push(await readValues(todo.shift())); };
  await Promise.all(Array.from({ length: memory.room !== 'full' ? 1 : (globalThis.navigator?.hardwareConcurrency ?? CORES) > CORES ? todo.length : FEW }, lane));
  return came.every(Boolean);
}

/** A close-up file, read (src/close-file.js), at the lowest priority: nobody waits for one (src/close-later.js). null: read it here. */
export const readClose = (url) => ask({ close: full(url) }, 'close-up file');

const cache = new Map();
/** @param {'near' | 'detail'} name  @returns {Promise<{ meta: any, arrays: any } | null>} */
export function loadPack(name) {
  if (!cache.has(name)) cache.set(name, ask({ url: full(worldFile(`${name}.bin`)) }, `${name}.bin`));
  return cache.get(name);
}
/** The arrays are the scene's now: forget the pack. */
export const dropPack = (name) => cache.set(name, Promise.resolve(null));

const TABLES = ['box', 'near', 'far', 'occluder', 'tris', 'cellX', 'cellZ', 'outside', 'sub', 'main', 'shadow'];
/** One batch of a pack, as ChunkedBatch.thaw() wants it. */
export function frozenBatch({ arrays: A }, { key, name, attributes, indexed, count, kinds }) {
  const chunks = { count, kind: Array.from(A[`${key}/kind`], (k) => kinds[k]) };
  for (const t of TABLES) chunks[t] = A[`${key}/${t}`];
  if (A[`${key}/facing.counts`]) chunks.facing = { counts: A[`${key}/facing.counts`], first: A[`${key}/facing.first`], planes: A[`${key}/facing.planes`], group: A[`${key}/facing.group`] ?? null };
  return {
    name, chunks, index: indexed ? A[`${key}.index`] : null, verts: A[`${key}.verts`], indices: A[`${key}.indices`],
    attributes: Object.fromEntries(Object.entries(attributes).map(([k, a]) => [k, { ...a, array: A[`${key}.${k}`] }])),
  };
}
export const thawBatch = (pack, head, material) => ChunkedBatch.thawing(frozenBatch(pack, head), material);

/** Pairs [key, angle] for building-surface.js. */
export function packedAngles({ arrays: A }) {
  const values = new Float64Array(A['angle.values'].buffer), keys = A['angle.keys'];
  return Array.from(keys, (k, i) => [k, values[i]]);
}

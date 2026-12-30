// The static world as tools/bake_world.mjs left it: fetched and unpacked in workers, put together
// here without touching a vertex. A file that is missing or unreadable is no fault: the game then works
// it out itself, slowly, as the bake does.
//
// The files lie in world/<key>/, and the key is made from everything they depend on (tools/vite-world.mjs)
// and built into the script: a script can never meet the files of another version, not in a cache either.
import { setBaked } from './baked.js';
import { ChunkedBatch } from './chunks.js';
import { gone } from './updated.js';

/* global __WORLD_KEY__ */
const DIR = `${import.meta.env?.BASE_URL ?? '/'}world/${typeof __WORLD_KEY__ === 'undefined' ? 'dev' : __WORLD_KEY__}/`;
const ATLAS_URL = `${DIR}atlas.png`;

function ask(message, name, onValue = null, give = []) {
  if (typeof Worker === 'undefined') return Promise.resolve(null);
  return new Promise((ok) => {
    const worker = new Worker(new URL('./world-worker.js', import.meta.url), { type: 'module' });
    const done = (pack, why) => { worker.terminate(); if (!pack && (!why || / 404/.test(why)) && gone(name)) return; if (!pack) console.warn(`[world] ${name} not used:`, why); ok(pack); };
    worker.onmessage = ({ data }) => { if (onValue && data.name) onValue(data.name, data.value); else done(data.pack ?? null, data.error); };
    worker.onerror = (e) => done(null, e.message);
    worker.postMessage(message, give);
  });
}
const full = (url) => new URL(url, location.href).href;
/** { levels: the facade atlas's mip chain, mask: the wall mask's, noise: the walls' grain } or null */
export const loadImages = (limit, surfaceUrl) => ask({ atlasUrl: full(ATLAS_URL), surfaceUrl: full(surfaceUrl), limit }, 'atlas.png');

/** The values of src/baked.js: 'first' for the first picture, 'later' for the rest. */
export const readBaked = (name) => ask({ valuesUrl: full(`${DIR}${name}.bin`) }, `${name}.bin`, setBaked);

/** A close-up file, read (src/close-file.js): from its bytes, which are gone afterwards, or from its address. null: read it here. */
export const readClose = (close) => ask({ close: typeof close === 'string' ? full(close) : close }, 'close-up file', null, typeof close === 'string' ? [] : [close.buffer]);

const cache = new Map();
/** @param {'near' | 'detail'} name  @returns {Promise<{ meta: any, arrays: any } | null>} */
export function loadPack(name) {
  if (!cache.has(name)) cache.set(name, ask({ url: full(`${DIR}${name}.bin`) }, `${name}.bin`));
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
export const thawBatch = (pack, head, material) => ChunkedBatch.thaw(frozenBatch(pack, head), material);

/** Pairs [key, angle] for building-surface.js. */
export function packedAngles({ arrays: A }) {
  const values = new Float64Array(A['angle.values'].buffer), keys = A['angle.keys'];
  return Array.from(keys, (k, i) => [k, values[i]]);
}

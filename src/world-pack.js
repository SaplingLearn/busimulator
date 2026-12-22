// The static world as tools/bake_world.mjs left it: fetched and unpacked in workers, put together
// here without touching a vertex. Every function gives null when the file is missing or unreadable
// (then buildings.js and ground.js work it out themselves, slowly, as the bake does).
import { ChunkedBatch } from './chunks.js';

const DIR = `${import.meta.env?.BASE_URL ?? '/'}world/`;
const ATLAS_URL = `${DIR}atlas.png`;

function ask(message, name) {
  if (typeof Worker === 'undefined') return Promise.resolve(null);
  return new Promise((ok) => {
    const worker = new Worker(new URL('./world-worker.js', import.meta.url), { type: 'module' });
    const done = (pack, why) => { worker.terminate(); if (!pack) console.warn(`[world] ${name} not used:`, why); ok(pack); };
    worker.onmessage = ({ data }) => done(data.pack ?? null, data.error);
    worker.onerror = (e) => done(null, e.message);
    worker.postMessage(message);
  });
}
const full = (url) => new URL(url, location.href).href;
/** { levels: the facade atlas's mip chain, mask: the wall mask's, noise: the walls' grain } or null */
export const loadImages = (limit, surfaceUrl) => ask({ atlasUrl: full(ATLAS_URL), surfaceUrl: full(surfaceUrl), limit }, 'atlas.png');

const cache = new Map();
/** @param {'near' | 'far' | 'detail'} name  @returns {Promise<{ meta: any, arrays: any } | null>} */
export function loadPack(name) {
  if (!cache.has(name)) cache.set(name, ask({ url: full(`${DIR}${name}.bin`) }, `${name}.bin`));
  return cache.get(name);
}
/** The arrays are the scene's now: forget the pack. */
export const dropPack = (name) => cache.set(name, Promise.resolve(null));

const TABLES = ['box', 'near', 'far', 'occluder', 'tris', 'cellX', 'cellZ', 'outside', 'sub', 'main', 'shadow'];
/** One batch of a pack, as ChunkedBatch.thaw() wants it. */
export function frozenBatch({ arrays: A }, { key, name, attributes, indexed, count, kinds, later }) {
  const chunks = { count, kind: Array.from(A[`${key}/kind`], (k) => kinds[k]) };
  for (const t of TABLES) chunks[t] = A[`${key}/${t}`];
  return {
    name, chunks, later, index: indexed ? A[`${key}.index`] : null, verts: A[`${key}.verts`], indices: A[`${key}.indices`],
    attributes: Object.fromEntries(Object.entries(attributes).map(([k, a]) => [k, { ...a, array: A[`${key}.${k}`] }])),
  };
}
export const thawBatch = (pack, head, material) => ChunkedBatch.thaw(frozenBatch(pack, head), material);

/** Pairs [key, angle] for building-surface.js. */
export function packedAngles({ arrays: A }) {
  const values = new Float64Array(A['angle.values'].buffer), keys = A['angle.keys'];
  return Array.from(keys, (k, i) => [k, values[i]]);
}

/** What buildGround() takes as options.baked. */
export async function bakedGround() {
  const pack = await loadPack('near');
  if (!pack) return null;
  const { meta, arrays } = pack;
  const plan = { n: arrays['plan.x'].length };
  for (const k of meta.plan) plan[k] = arrays[`plan.${k}`];
  return { stats: meta.groundStats, flat: frozenBatch(pack, meta.ground['ground-flat']), trees: frozenBatch(pack, meta.ground.trees), plan };
}

// Fetches and unpacks the baked world (tools/bake_world.mjs) off the main thread. No three.js here.
import { decodePack } from './pack.js';
import { mergeTrees } from './trees-merge.js';
import { atlasLevels, maskLevels, noisePixels, readPixels, readSurface } from './images.js';

async function inflated(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  let buf = new Uint8Array(await res.arrayBuffer());
  // gzipped by the bake; a host that already inflated it hands over the bare file
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  return buf;
}
async function get(url) {
  const pack = decodePack(await inflated(url)), A = pack.arrays;
  if (A['trees.order']) {
    const plan = {}, units = {};
    for (const k in A) {
      if (k.startsWith('plan.')) plan[k.slice(5)] = A[k];
      if (k.startsWith('trees.unit.')) units[k.slice(11)] = A[k];
    }
    const made = mergeTrees(plan, A['trees.order'], A['trees.cells'], units, pack.meta.trees.trunkColor);
    for (const k in made) A[`trees.${k}`] = made[k];
  }
  return pack;
}
/** The atlas's mip chain; null where a worker has no canvas (then the main thread makes it). */
async function atlas(url, limit) {
  if (typeof OffscreenCanvas === 'undefined') return null;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  const img = await createImageBitmap(await res.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  return atlasLevels(readPixels(img, limit, () => new OffscreenCanvas(1, 1)));
}
self.onmessage = async ({ data: { url, atlasUrl, surfaceUrl, limit } }) => {
  try {
    if (atlasUrl) {
      const files = [atlas(atlasUrl, limit), inflated(surfaceUrl)];
      const noise = noisePixels();
      const levels = await files[0], { head, cls } = readSurface(await files[1]), mask = maskLevels(cls, head);
      self.postMessage({ pack: { levels, mask, noise } }, [noise.buffer, ...[...(levels ?? []), ...mask].map((l) => l.data.buffer)]);
      return;
    }
    const pack = await get(url);
    self.postMessage({ pack }, Object.values(pack.arrays).map((a) => a.buffer));
  } catch (err) {
    self.postMessage({ error: String(err) });
  }
};

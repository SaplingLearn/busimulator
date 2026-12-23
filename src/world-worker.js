// Fetches and unpacks the baked world (tools/bake_world.mjs) off the main thread. No three.js here.
import { decodePack, packsOf } from './pack.js';
import { decodeValues } from './values.js';
import { atlasLevels, maskLevels, noisePixels, readPixels, readSurface } from './images.js';

async function inflated(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  let buf = new Uint8Array(await res.arrayBuffer());
  // gzipped by the bake; a host that already inflated it hands over the bare file
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  return buf;
}
/** The atlas's mip chain; null where a worker has no canvas (then the main thread makes it). */
async function atlas(url, limit) {
  if (typeof OffscreenCanvas === 'undefined') return null;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  const img = await createImageBitmap(await res.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  return atlasLevels(readPixels(img, limit, () => new OffscreenCanvas(1, 1)));
}
self.onmessage = async ({ data: { url, valuesUrl, atlasUrl, surfaceUrl, limit } }) => {
  try {
    if (valuesUrl) { // one message for each value: the main thread takes them in between frames
      for (const bytes of packsOf(await inflated(valuesUrl))) {
        const { meta, arrays } = decodePack(bytes), value = decodeValues({ tree: meta.tree, arrays });
        self.postMessage({ name: meta.name, value }, Object.entries(arrays).filter(([k]) => k[0] === 'a').map(([, a]) => a.buffer));
      }
      self.postMessage({ pack: true });
      return;
    }
    if (atlasUrl) {
      const files = [atlas(atlasUrl, limit), inflated(surfaceUrl)];
      const noise = noisePixels();
      const levels = await files[0], { head, cls } = readSurface(await files[1]), mask = maskLevels(cls, head);
      self.postMessage({ pack: { levels, mask, noise } }, [noise.buffer, ...[...(levels ?? []), ...mask].map((l) => l.data.buffer)]);
      return;
    }
    const pack = decodePack(await inflated(url));
    self.postMessage({ pack }, Object.values(pack.arrays).map((a) => a.buffer));
  } catch (err) {
    self.postMessage({ error: String(err) });
  }
};

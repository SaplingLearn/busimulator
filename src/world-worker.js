// Fetches and unpacks the baked world (tools/bake_world.mjs) off the main thread. No three.js here.
import './file-names.js'; // first
import { decodePack, inflated, packsOf } from './pack.js';
import { isClose, parseClose } from './close-file.js';
import { decodeValues } from './values.js';
import { atlasLevels, maskLevels, noisePixels, readPixels, readSurface } from './images.js';

/** The atlas's mip chain; null where a worker has no canvas (then the main thread makes it). */
async function atlas(url, limit) {
  if (typeof OffscreenCanvas === 'undefined') return null;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  const img = await createImageBitmap(await res.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  return atlasLevels(readPixels(img, limit, () => new OffscreenCanvas(1, 1)));
}
const tell = (got, all) => self.postMessage({ got, all }); // (the loading screen counts them)
self.onmessage = async ({ data: { url, valuesUrl, atlasUrl, surfaceUrl, limit, close } }) => {
  try {
    if (close) { // a close-up file
      const bytes = await inflated(close, { priority: 'low' });
      if (!isClose(bytes)) throw new Error('not a close-up file'); // a dev server answers a missing file with index.html
      const pack = parseClose(bytes);
      pack.bytes = bytes.length;
      self.postMessage({ pack }, [...new Set(Object.values(pack).flat().filter((v) => ArrayBuffer.isView(v)).map((v) => v.buffer))]);
      return;
    }
    if (valuesUrl) { // one message for each value: the main thread takes them in between frames
      for (const bytes of packsOf(await inflated(valuesUrl, { tell }))) {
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
    const pack = decodePack(await inflated(url, { tell }));
    self.postMessage({ pack }, Object.values(pack.arrays).map((a) => a.buffer));
  } catch (err) {
    self.postMessage({ error: String(err) });
  }
};

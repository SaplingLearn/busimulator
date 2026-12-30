// The town round the map (src/beyond-town.js), fetched and built off the main thread. No three.js here.
import './file-names.js'; // first
import { atOnce } from './baked.js';
import { mapSteps, townSteps } from './beyond-town.js';
import { decodePack, inflated } from './pack.js';

self.onmessage = async ({ data: { url, palette } }) => {
  try {
    const { meta, arrays } = decodePack(await inflated(url)), px = atOnce(mapSteps(arrays.map, meta.map.w, meta.map.h)), town = atOnce(townSteps(arrays, meta, palette));
    const { trees, treeKind, treeSize, lamps, lampKind, lines } = arrays, c = town.chunks, left = { trees, treeKind, treeSize, lamps, lampKind, lines, counts: arrays.counts };
    const all = [px, town.index, town.verts, town.indices, ...Object.values(town.attributes).map((a) => a.array), ...Object.values(c).filter((v) => v?.buffer), ...Object.values(c.facing), ...Object.values(left)];
    self.postMessage({ meta, arrays: left, px, town }, [...new Set(all.map((a) => a.buffer))]);
  } catch (err) {
    self.postMessage({ error: String(err) });
  }
};

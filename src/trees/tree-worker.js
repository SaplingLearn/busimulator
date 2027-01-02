// Grows the trees' forms away from the main thread and draws their leaves (src/trees/nursery.js asks). No three.js here.
import { atOnce } from '../baked.js';
import { growTree } from './grow.js';
import { KINDS } from './kinds/index.js';
import { leafSteps } from './leaves.js';

self.onmessage = ({ data: { key, kind, si, seed, look, rgb, leaves } }) => {
  if (leaves) {
    let pixels = null;
    try { pixels = atOnce(leafSteps(leaves.tile, leaves.sheet, new OffscreenCanvas(4, 4))); } catch { /* no canvas in a worker here: the page draws them */ }
    self.postMessage({ leaves: pixels }, pixels ? [pixels.buffer] : []); return;
  }
  try {
    const K = KINDS[kind];
    K.bark.rgb ??= rgb;
    const g = growTree(K, K.sizes[si], seed, look);
    self.postMessage({ key, g }, [...new Set(Object.values(g).filter(ArrayBuffer.isView).map((a) => a.buffer))]);
  } catch (err) { self.postMessage({ key, error: String(err) }); }
};

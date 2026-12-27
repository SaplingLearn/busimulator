// Grows the trees' forms away from the main thread (src/trees/nursery.js asks). No three.js here.
import { growTree } from './grow.js';
import { KINDS } from './kinds/index.js';

self.onmessage = ({ data: { key, kind, si, seed, look, rgb } }) => {
  try {
    const K = KINDS[kind];
    K.bark.rgb ??= rgb;
    const g = growTree(K, K.sizes[si], seed, look);
    self.postMessage({ key, g }, [...new Set(Object.values(g).filter(ArrayBuffer.isView).map((a) => a.buffer))]);
  } catch (err) { self.postMessage({ key, error: String(err) }); }
};

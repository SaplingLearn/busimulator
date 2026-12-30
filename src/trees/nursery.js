// The forms of the trees are grown in a worker while the rest of the world is put up: a second of the main thread's
// time at the start. The same numbers come out as on the main thread (src/trees/grow.js is pure and seeded).
//
//   const nursery = startNursery(trees, season)    as soon as it is known which trees there are; null: no worker here
//   const grown = await nursery.ready(trees)       Map: key of the form -> what growTree() gives. Asks for what is missing
//                                                  still (the town round the map brings trees too), then lets the worker go.
//                                                  A form that did not come is not in it: whoever needs it grows it
import { gone } from '../updated.js';
import { formsOf } from './forest.js';

const PATIENCE = 20_000; // ms

export function startNursery(trees, season) {
  if (typeof Worker === 'undefined') return null;
  let worker;
  try { worker = new Worker(new URL('./tree-worker.js', import.meta.url), { type: 'module' }); } catch { return null; }
  const asked = new Set(), grown = new Map();
  let open = 0, over = null, dead = false;
  const through = () => { if (open === 0 || dead) over?.(); };
  worker.onmessage = ({ data: { key, g } }) => { open--; if (g) grown.set(key, g); through(); };
  worker.onerror = (e) => { if (!e.message && gone('tree-worker')) return; dead = true; through(); };
  function ask(list) {
    for (const v of formsOf(list, season).values()) {
      if (asked.has(v.key)) continue;
      asked.add(v.key); open++;
      worker.postMessage({ key: v.key, kind: v.kind, si: v.si, seed: v.rngSeed, look: v.look, rgb: v.K.bark.rgb });
    }
  }
  ask(trees);
  return {
    season,
    async ready(all) {
      ask(all);
      const t = setTimeout(() => { dead = true; through(); }, PATIENCE);
      await new Promise((ok) => { over = ok; through(); });
      clearTimeout(t); worker.terminate();
      return grown;
    },
  };
}

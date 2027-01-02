// The forms of the trees are grown in a worker while the rest of the world is put up: a second of the main thread's
// time at the start. The same numbers come out as on the main thread (src/trees/grow.js is pure and seeded).
//
//   const nursery = startNursery(trees, season, tile)   as soon as it is known which trees there are; null: no worker here.
//                                                  tile: how fine the leaves are drawn (src/trees/leaves.js), they come from there too
//   const { grown, leaves } = await nursery.ready(trees)   grown, a Map: key of the form -> what growTree() gives. Asks for what is missing
//                                                  still (the town round the map brings trees too), then lets the worker go.
//                                                  A form that did not come is not in it: whoever needs it grows it.
//                                                  leaves: { tile, sheet, pixels } or null
import { gone } from '../updated.js';
import { inSteps } from '../baked.js';
import { formSteps } from './forest.js';
import { sheetOf } from './leaves.js';

const PATIENCE = 20_000; // ms

export function startNursery(trees, season, tile) {
  if (typeof Worker === 'undefined') return null;
  let worker;
  try { worker = new Worker(new URL('./tree-worker.js', import.meta.url), { type: 'module' }); } catch { return null; }
  const asked = new Set(), grown = new Map();
  let open = 0, over = null, dead = false, leaves = null;
  const through = () => { if (open === 0 || dead) over?.(); };
  worker.onmessage = ({ data: { key, g, leaves: pixels } }) => { open--; if (g) grown.set(key, g); if (pixels) leaves = { tile, sheet: sheetOf(season), pixels }; through(); };
  worker.onerror = (e) => { if (!e.message && gone('tree-worker')) return; dead = true; through(); };
  async function ask(list) {
    for (const v of (await inSteps(formSteps(list, season))).values()) {
      if (asked.has(v.key)) continue;
      asked.add(v.key); open++;
      worker.postMessage({ key: v.key, kind: v.kind, si: v.si, seed: v.rngSeed, look: v.look, rgb: v.K.bark.rgb });
    }
  }
  const first = ask(trees);
  open++; worker.postMessage({ leaves: { tile, sheet: sheetOf(season) } });
  return {
    season,
    async ready(all) {
      await first; await ask(all);
      const t = setTimeout(() => { dead = true; through(); }, PATIENCE);
      await new Promise((ok) => { over = ok; through(); });
      clearTimeout(t); worker.terminate();
      return { grown, leaves };
    },
  };
}

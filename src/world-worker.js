// Fetches and unpacks the baked world (tools/bake_world.mjs) off the main thread. No three.js here.
import { decodePack } from './pack.js';
import { mergeTrees } from './trees-merge.js';

async function get(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  let buf = new Uint8Array(await res.arrayBuffer());
  // gzipped by the bake; a host that already inflated it hands over the bare file
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const pack = decodePack(buf), A = pack.arrays;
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
self.onmessage = async ({ data: { url } }) => {
  try {
    const pack = await get(url);
    self.postMessage({ pack }, Object.values(pack.arrays).map((a) => a.buffer));
  } catch (err) {
    self.postMessage({ error: String(err) });
  }
};

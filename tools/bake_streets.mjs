// Bakes the street's close tier: finds every part in tools/streets/parts, writes
// public/models/streets-close.bin, which src/streets.js draws within 40 m of the camera.
//
//   node tools/bake_streets.mjs                  all parts (npm run streets)
//   node tools/bake_streets.mjs --only manholes    only these (comma between); the others keep their ground
//   node tools/bake_streets.mjs --with _standing  all parts and this draft (files starting with _ are left out)
//   node tools/bake_streets.mjs --winter         also the snow that ?snow=1 shows (tools/streets/snow.mjs)
//   node tools/bake_streets.mjs --out FILE       somewhere else
//
// The file is NOT committed (docs/streets/TEAM.md): whoever merges bakes it. How to make a part:
// docs/streets/KIT.md. Checks: node tools/check_streets.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { createSite, ROOT } from './streets/site.mjs';
import { loadParts, bakeParts, cellCounts } from './streets/bake.mjs';
import { Builder, encode } from './streets/builder.mjs';
import { bakeFar, encodeFar } from './streets/far.mjs';

const arg = (n) => { const k = process.argv.indexOf(n); return k > 0 ? process.argv[k + 1] : null; };
const t0 = performance.now();
const file = path.resolve(arg('--out') ?? path.join(ROOT, 'public/models/streets-close.bin'));
const S = await createSite(), parts = await loadParts(arg('--only')?.split(',') ?? null, arg('--with')?.split(',') ?? []);
const { B, solids, extra } = bakeParts(S, parts, console.log);
const f = encode(B, solids, null, extra);
fs.writeFileSync(file, f.bytes);
let full = { all: 0 }; for (const c of cellCounts(B).values()) if (c.all > full.all) full = c;
console.log(`${path.relative(ROOT, file)}: ${(2 * B.n).toLocaleString()} triangles, ${f.cells} cells (fullest ${full.all.toLocaleString()}${full.x === undefined ? '' : ` at x ${full.x.toFixed(0)} z ${full.z.toFixed(0)}`}), ${f.shapes.toLocaleString()} shapes, ${solids.length} solids, ` +
  `${(f.raw.length / 1e6).toFixed(2)} MB, ${(f.bytes.length / 1e6).toFixed(2)} MB zipped, ${((performance.now() - t0) / 1000).toFixed(1)} s`);
// hedges and beds seen from afar (src/planting.js); not with --only or --out, which are for trying one part
if (!arg('--only') && !arg('--out')) {
  const far = bakeFar(S, parts), b = encodeFar(far.B);
  fs.writeFileSync(path.join(ROOT, 'public/models/planting-far.bin'), b);
  console.log(`public/models/planting-far.bin: ${Object.entries(far.by).map(([id, n]) => `${id} ${(2 * n).toLocaleString()}`).join(', ')} triangles, ${(b.length / 1e3).toFixed(0)} KB zipped`);
  B.problems.push(...far.B.problems);
}
if (process.argv.includes('--winter')) { // the snow of ?snow=1, a file of its own that nobody loads otherwise
  const { drawSnow } = await import('./streets/snow.mjs'), W = new Builder(S); W.part = 'snow'; drawSnow(S, W);
  const b = encodeFar(W); fs.writeFileSync(path.join(ROOT, 'public/models/planting-snow.bin'), b);
  console.log(`public/models/planting-snow.bin: ${(2 * W.n).toLocaleString()} triangles, ${(b.length / 1e3).toFixed(0)} KB zipped`);
}
if (B.problems.length) console.log(`${B.problems.length} problems: node tools/check_streets.mjs`);

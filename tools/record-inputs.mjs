// Notes every file of the project that a bake reads, module or data, and every folder it lists:
//
//   node --import ./tools/record-inputs.mjs tools/bake_streets.mjs      (npm run streets)
//
// writes, when the bake wrote public/models/streets-close.bin, a list of [file, hash]
// to node_modules/.cache/inputs/<hash of the baked file>.json. stillFits() then tells
// whether a baked file was made from what is there now; tools/vite-world.mjs bakes again when it was not.
import crypto from 'node:crypto';
import fs from 'node:fs';
import module from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, 'node_modules/.cache/inputs');
const { readFileSync, existsSync, readdirSync, statSync } = fs;
const sha = (b) => crypto.createHash('sha1').update(b).digest('hex');
const now = (f) => (!existsSync(f) ? 'missing' : statSync(f).isDirectory() ? sha(readdirSync(f).sort().join('\n')) : sha(readFileSync(f)));
const sidecar = (bin) => path.join(CACHE, `${sha(readFileSync(bin))}.json`);

/** Was this baked file made from exactly the files that are there now? */
export function stillFits(bin) {
  if (!existsSync(bin) || !existsSync(sidecar(bin))) return false;
  return JSON.parse(readFileSync(sidecar(bin), 'utf8')).every(([f, h]) => now(path.join(ROOT, f)) === h);
}

const started = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (started.startsWith(path.join(ROOT, 'tools/bake_')) && module.registerHooks) { // older node: no list, so always baked again
  const seen = new Map();
  const note = (file) => {
    const f = path.resolve(file instanceof URL ? fileURLToPath(file) : String(file)), rel = path.relative(ROOT, f);
    if (!rel.startsWith('..') && !rel.startsWith('node_modules') && !seen.has(rel)) seen.set(rel, now(f));
  };
  module.registerHooks({ load(url, context, next) { if (url.startsWith('file:')) note(fileURLToPath(url)); return next(url, context); } });
  fs.readFileSync = (f, ...a) => { if (typeof f !== 'number') note(f); return readFileSync(f, ...a); };
  fs.existsSync = (f) => { note(f); return existsSync(f); };
  fs.readdirSync = (f, ...a) => { note(f); return readdirSync(f, ...a); };
  module.syncBuiltinESMExports();
  const written = new Set(), { writeFileSync } = fs;
  fs.writeFileSync = (f, ...a) => { if (typeof f === 'string') written.add(path.resolve(f)); return writeFileSync(f, ...a); };
  process.on('exit', (code) => {
    if (code) return;
    for (const f of written) if (f.startsWith(path.join(ROOT, 'public'))) {
      fs.mkdirSync(CACHE, { recursive: true });
      const list = [...seen].filter(([k]) => !written.has(path.join(ROOT, k)));
      note(started);
      writeFileSync(sidecar(f), JSON.stringify(list));
    }
  });
}

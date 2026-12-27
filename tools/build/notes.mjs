// Loaded before a bake or a test by tools/build/run.mjs: notes every file of the project that is read (module, data,
// folder) or written, one line each, in the file $BUILD_NOTES. A line is written at once, so nothing is lost when a worker is ended.
import fs from 'node:fs';
import module from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), OUT = process.env.BUILD_NOTES;
if (OUT) {
  const seen = new Set(), { appendFileSync } = fs;
  const note = (how, file) => {
    if (typeof file === 'number' || file == null) return;
    const rel = path.relative(ROOT, path.resolve(file instanceof URL || String(file).startsWith('file:') ? fileURLToPath(file) : String(file)));
    if (!rel || rel.startsWith('..') || /(^|\/)(node_modules|\.git|\.claude|__pycache__)(\/|$)/.test(rel) || seen.has(how + rel)) return;
    seen.add(how + rel);
    appendFileSync(OUT, `${how} ${rel}\n`);
  };
  module.registerHooks?.({ load(url, context, next) { if (url.startsWith('file:')) note('r', url); return next(url, context); } });
  const wrap = (o, name, how) => { const f = o[name]; o[name] = function (file, ...a) { note(how, file); return f.call(this, file, ...a); }; };
  for (const n of ['readFileSync', 'readFile', 'createReadStream', 'readdirSync', 'existsSync']) wrap(fs, n, 'r');
  for (const n of ['writeFileSync', 'writeFile', 'createWriteStream', 'unlinkSync']) wrap(fs, n, 'w');
  for (const n of ['readFile', 'readdir']) wrap(fs.promises, n, 'r');
  wrap(fs.promises, 'writeFile', 'w');
  module.syncBuiltinESMExports();
}

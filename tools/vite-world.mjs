// Vite plugin: world/*.bin, baked by tools/bake_world.mjs, for the dev server and the build. The result
// is kept in node_modules/.cache under a name made from everything it depends on (the data files and
// the code that reads them), so it is never stale and nobody has to run or commit anything.
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = ['public/models/buildings-charles-river.glb', 'public/models/buildings-charles-river-detail.bin', 'public/models/facade-surface.bin',
  'public/data/building-footprints.json', 'public/data/ground.json', 'public/data/river.json'];

/** The bake's own code: tools/bake_world.mjs and every file of src/ it imports, directly or not. */
function sources() {
  const seen = new Set(), todo = [path.join(ROOT, 'tools/bake_world.mjs')];
  for (let f; (f = todo.pop());) {
    if (seen.has(f) || !fs.existsSync(f)) continue;
    seen.add(f);
    for (const [, to] of fs.readFileSync(f, 'utf8').matchAll(/(?:from|import)\s*\(?\s*'(\.[^']+)'/g)) todo.push(path.resolve(path.dirname(f), to));
  }
  return [...seen].sort();
}
let running = null;
async function baked() {
  const hash = crypto.createHash('sha1');
  for (const f of [...sources(), ...DATA.map((d) => path.join(ROOT, d))]) if (fs.existsSync(f)) hash.update(path.relative(ROOT, f)).update(fs.readFileSync(f));
  const cache = path.join(ROOT, 'node_modules/.cache/world'), dir = path.join(cache, hash.digest('hex').slice(0, 16));
  if (fs.existsSync(dir)) return dir;
  running ??= new Promise((ok, no) => {
    const tmp = `${dir}.${process.pid}`;
    execFile(process.execPath, [path.join(ROOT, 'tools/bake_world.mjs'), tmp], (err, out, errors) => {
      running = null;
      if (err) { fs.rmSync(tmp, { recursive: true, force: true }); no(new Error(`bake_world: ${errors || err}`)); return; }
      for (const old of fs.readdirSync(cache)) if (path.join(cache, old) !== tmp) fs.rmSync(path.join(cache, old), { recursive: true, force: true });
      fs.renameSync(tmp, dir);
      console.log(out.trim());
      ok(dir);
    });
  });
  return running;
}

export default function world() {
  return {
    name: 'world',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const m = /\/world\/([\w-]+\.(?:bin|png))(?:\?|$)/.exec(req.url ?? '');
        if (!m) return next();
        try {
          const file = path.join(await baked(), m[1]);
          if (!fs.existsSync(file)) { res.statusCode = 404; return res.end(); }
          res.setHeader('Content-Type', m[1].endsWith('.png') ? 'image/png' : 'application/octet-stream');
          res.end(fs.readFileSync(file));
        } catch (err) { // the game then does it by itself
          console.error(String(err));
          res.statusCode = 404; res.end();
        }
      });
    },
    async generateBundle() {
      const dir = await baked();
      for (const f of fs.readdirSync(dir)) this.emitFile({ type: 'asset', fileName: `world/${f}`, source: fs.readFileSync(path.join(dir, f)) });
    },
  };
}

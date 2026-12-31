// Vite plugin: world/*, baked by tools/bake_world.mjs, for the dev server and the build; and before a
// build the street's close tier, when it does not fit the sources (tools/record-inputs.mjs).
//
// The key is a hash of everything the bake depends on: every file of public/ it read or missed, and
// every module it ran (it is noted while it runs, in inputs.json: there is no list to keep). The result
// is kept in node_modules/.cache/world/<key>. Before it is used all of that is hashed again: if a
// single byte differs the bake runs anew, so a stale one can never be built or served. The key stays here: in the
// built game each file is called after a hash of its own bytes (src/world-files.js), so most changes of the source rename none.
import { execFile, execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stillFits } from './record-inputs.mjs';
import { hashOf } from './world-shims.mjs';
import { withHash } from '../src/file-names.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, 'node_modules/.cache/world'); // may be shared by several work folders
const KEEP_DAYS = 3;

/**
 * What `make` says of a file's bytes (null: missing), made again only when the file is another: a page asks for ten files, each
 * is looked for among all the bakes that are kept, and to read and hash 35 MB each time held the server up for 5 s.
 */
const notes = new Map();
function noted(kind, f, make) {
  const s = fs.statSync(f, { throwIfNoEntry: false, bigint: true }), is = s ? `${s.ino} ${s.size} ${s.mtimeNs} ${s.ctimeNs}` : '', was = notes.get(kind + f);
  if (was?.is === is) return was.value;
  const value = make(s ? fs.readFileSync(f) : null);
  notes.set(kind + f, { is, value });
  return value;
}
const importsOf = (f) => noted('imports ', f, (b) => (b ? [...b.toString('utf8').matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)].map(([, to]) => path.resolve(path.dirname(f), to)) : []));
const hashNow = (rel) => noted('hash ', path.join(ROOT, rel), hashOf);

/** tools/bake_world.mjs and every file it imports, directly or not. */
export function modules() {
  const seen = new Set(), todo = [path.join(ROOT, 'tools/bake_world.mjs')];
  for (let f; (f = todo.pop());) {
    if (seen.has(f) || !fs.existsSync(f)) continue;
    seen.add(f);
    todo.push(...importsOf(f));
  }
  return [...seen, path.join(ROOT, 'node_modules/three/package.json')].map((f) => path.relative(ROOT, f)).sort();
}
/** The key: every module as it is now, and the files of public/ as { path: hash }. */
export function keyOf(files) {
  const hash = crypto.createHash('sha1');
  for (const f of modules()) hash.update(`\n${f}:${hashNow(f)}`);
  for (const f of Object.keys(files).sort()) hash.update(`\n${f}:${files[f]}`);
  return hash.digest('hex').slice(0, 16);
}
/** The same files as they are now. */
const now = (files) => Object.fromEntries(Object.keys(files).map((f) => [f, hashNow(f)]));

/** The folder of a bake that fits everything as it is now, or null. */
export function fresh() {
  for (const d of fs.existsSync(CACHE) ? fs.readdirSync(CACHE) : []) {
    const dir = path.join(CACHE, d);
    try {
      if (keyOf(now(JSON.parse(fs.readFileSync(path.join(dir, 'inputs.json'), 'utf8')))) !== d) continue;
      fs.utimesSync(dir, new Date(), new Date());
      return dir;
    } catch { /* half made, or gone */ }
  }
  return null;
}
let running = null;
export function baked() {
  const dir = fresh();
  if (dir) return Promise.resolve(dir);
  return (running ??= new Promise((ok, no) => {
    const tmp = path.join(CACHE, `.${process.pid}`);
    fs.mkdirSync(CACHE, { recursive: true });
    const before = keyOf({});
    execFile(process.execPath, [path.join(ROOT, 'tools/bake_world.mjs'), tmp], { maxBuffer: 1e8 }, (err, out, errors) => {
      running = null;
      const fail = (why) => { fs.rmSync(tmp, { recursive: true, force: true }); no(new Error(`bake_world: ${why}`)); };
      if (err) return fail(errors || err);
      const files = JSON.parse(fs.readFileSync(path.join(tmp, 'inputs.json'), 'utf8')), key = keyOf(files);
      if (keyOf({}) !== before || keyOf(now(files)) !== key) return fail('a file changed while it ran, start again');
      const to = path.join(CACHE, key);
      fs.rmSync(to, { recursive: true, force: true });
      fs.renameSync(tmp, to);
      for (const old of fs.readdirSync(CACHE)) { // what nobody has used for some days
        const p = path.join(CACHE, old);
        try { if (Date.now() - fs.statSync(p).mtimeMs > KEEP_DAYS * 864e5) fs.rmSync(p, { recursive: true, force: true }); } catch { /* gone */ }
      }
      console.log(out.trim());
      return ok(to);
    });
  }));
}

/** The street's close tier (npm run streets) is not committed: baked here when it is missing or stale. */
function bakeStreets() {
  const bin = path.join(ROOT, 'public/models/streets-close.bin');
  if (!fs.existsSync(path.join(ROOT, 'tools/bake_streets.mjs')) || stillFits(bin)) return;
  console.log('[world] public/models/streets-close.bin is missing or stale: baking it');
  execFileSync(process.execPath, ['--import', path.join(ROOT, 'tools/record-inputs.mjs'), path.join(ROOT, 'tools/bake_streets.mjs')], { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] });
}

const shortHash = (bytes) => crypto.createHash('sha1').update(bytes).digest('hex').slice(0, 10);
/** { 'first.bin': 'first.<hash>.bin' }: what the files of a bake are called in the built game (src/world-files.js). */
export const worldNames = (dir) => Object.fromEntries(fs.readdirSync(dir).filter((f) => f !== 'inputs.json').sort().map((f) => [f, withHash(f, shortHash(fs.readFileSync(path.join(dir, f))))]));

/** { 'models/a.bin': hash } of what src/file-names.js finds under another name in the built game. */
function fileNames() {
  const names = {}, all = (d) => fs.readdirSync(path.join(ROOT, 'public', d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? all(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  for (const f of ['models', 'data', 'interiors'].flatMap(all).sort()) names[f] = shortHash(fs.readFileSync(path.join(ROOT, 'public', f)));
  return names;
}

export default function world() {
  let dir = null, names = {}, world = {}, out = null;
  return {
    name: 'world',
    async config(_, { command }) {
      if (command !== 'build') return undefined;
      bakeStreets();
      dir = await baked();
      names = fileNames(); world = worldNames(dir);
      return { define: { __WORLD_FILES__: JSON.stringify(world), __FILE_NAMES__: JSON.stringify(names) } };
    },
    configResolved(c) { out = path.resolve(c.root, c.build.outDir); },
    closeBundle() { // (public/ has been copied by now)
      for (const [f, hash] of Object.entries(names)) { const from = path.join(out, f); if (fs.existsSync(from)) fs.renameSync(from, path.join(out, withHash(f, hash))); }
    },
    configureServer(server) {
      let told = false;
      const begin = () => {
        if (!told) { told = true; console.log('[world] baking in the background; until then the game starts slowly'); }
        baked().then(() => { told = false; }, (err) => { told = false; console.error(String(err)); });
      };
      if (!server.config.server.middlewareMode && !fresh()) begin(); // now, not when the first page asks: by then it may be through
      server.middlewares.use(async (req, res, next) => {
        const m = /\/world\/dev\/([\w-]+\.(?:bin|png))(?:\?|$)/.exec(req.url ?? '');
        if (!m) return next();
        const at = fresh();
        if (!at) begin(); // the page then works it all out itself, slowly; the next load has it
        const file = at && path.join(at, m[1]);
        if (!file || !fs.existsSync(file)) { res.statusCode = 404; return res.end(); }
        res.setHeader('Content-Type', m[1].endsWith('.png') ? 'image/png' : 'application/octet-stream');
        res.setHeader('Cache-Control', 'no-store');
        return res.end(fs.readFileSync(file));
      });
    },
    generateBundle() {
      if (fresh() !== dir) this.error('the world was baked from files that have changed since: build again');
      for (const [f, name] of Object.entries(world)) this.emitFile({ type: 'asset', fileName: `world/${name}`, source: fs.readFileSync(path.join(dir, f)) });
    },
  };
}

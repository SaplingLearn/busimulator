#!/usr/bin/env node
// The whole bake and all tests, as fast as the machine allows:
//
//   npm run bake                  every bake whose inputs changed, those that do not need each other at the same time
//   npm run test:fast             every part of `npm test` whose inputs changed since it passed, several at once
//   ... -- --all                  also what has not changed      -- --dry    only says what would run
//   ... -- --jobs 4               so many at once               -- roadnet  only these (and, for bakes, what they change)
//
// What a step reads and writes is noted while it runs (notes.mjs) and kept with the hashes of those files. A step is
// left out when all of them are still the same. Every step ends; one that fails stops only what needs it.
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const KEPT = path.join(ROOT, 'node_modules/.cache/build', crypto.createHash('sha1').update(ROOT).digest('hex').slice(0, 10));
const LOGS = path.join(KEPT, 'logs');
fs.mkdirSync(LOGS, { recursive: true });
const scripts = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).scripts;

// The order of CLAUDE.md. `reads`: for what is not node, and so notes nothing itself.
const BAKES = {
  buildings: { after: [], reads: ['tools/make_building_models.py', 'tools/closeup', 'tools/interiors/_facade.py', 'tools/osm-snapshot',
      'src/land-data.js', 'src/land-river.js', 'src/hojo-data.js', 'src/building-surface.js', 'src/com-plaza.js', 'src/metcalf-plaza.js', 'src/cds-grounds.js', 'src/marsh-plaza.js', 'tools/streets/alleys.json'],
    writes: ['public/models/buildings-charles-river.glb', 'public/models/buildings-charles-river-detail.bin', 'public/models/buildings-charles-river-close.bin',
      'public/models/facade-surface.bin', 'public/data/building-models.json', 'public/data/building-footprints.json', 'public/data/lit-windows.bin', 'tools/interiors/facades.json'] },
  rooms: { after: [] },
  'ground:patch': { after: ['buildings'] },
  collision: { after: ['buildings'] },
  roofs: { after: ['collision'] },
  'front-doors': { after: ['buildings'] },
  interiors: { after: ['front-doors'], reads: ['tools/make_interiors.py', 'tools/interiors', 'tools/closeup'], writes: ['public/interiors'] },
  fronts: { after: ['interiors'], reads: ['dev/fronts.js', 'src/front-pictures.js', 'src/interiors-building.js', 'src/interiors-material.js', 'src/interiors-light.js', 'src/interiors-make.js'], // (a browser reads these)
    writes: ['public/models/fronts.webp', 'public/models/fronts-half.webp', 'public/data/front-pictures.json', 'public/data/fronts.json'] },
  roadnet: { after: ['ground:patch', 'collision'] },
  records: { after: ['roadnet'] },
  cover: { after: ['records'] },
  'open-sky': { after: ['cover', 'beyond'] }, // (its ground is the game's own: src/ground.js puts the records, the cover and the ways beyond into it)
  beyond: { after: ['records'] },
  streets: { after: ['cover', 'beyond', 'rooms'] },
};

const args = process.argv.slice(2), what = args.shift(), flag = (n) => args.includes(n);
const jobs = flag('--jobs') ? +args.splice(args.indexOf('--jobs'), 2)[1] : what === 'test' ? Math.min(6, os.cpus().length >> 1) : 4;
const only = args.filter((a) => !a.startsWith('--'));
const steps = what === 'bake'
  ? Object.entries(BAKES).map(([name, s]) => ({ name, cmd: scripts[name], ...s }))
  : scripts.test.split('&&').map((c) => ({ name: c.trim().replace(/^node tools\//, ''), cmd: c.trim(), after: [] }));

const file = (name, kind) => path.join(kind === 'log' ? LOGS : KEPT, `${name.replace(/[^\w-]+/g, '_')}.${kind}`);
const memo = new Map();
function hash(rel) {
  if (memo.has(rel)) return memo.get(rel);
  const f = path.join(ROOT, rel), st = fs.statSync(f, { throwIfNoEntry: false });
  const h = !st ? 'none' : crypto.createHash('sha1').update(st.isDirectory() ? fs.readdirSync(f).filter((n) => n !== '__pycache__').sort().join('\n') : fs.readFileSync(f)).digest('hex');
  memo.set(rel, h);
  return h;
}
/** A folder named in BAKES stands for all files in it. */
const filesOf = (list = []) => list.flatMap((rel) => {
  const st = fs.statSync(path.join(ROOT, rel), { throwIfNoEntry: false });
  if (!st?.isDirectory()) return [rel];
  return [rel, ...fs.readdirSync(path.join(ROOT, rel), { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && !e.parentPath.includes('__pycache__'))
    .map((e) => path.relative(ROOT, path.join(e.parentPath, e.name)))];
});
const kept = (s) => { try { return JSON.parse(fs.readFileSync(file(s.name, 'json'), 'utf8')); } catch { return null; } };

const byName = new Map(steps.map((s) => [s.name, s]));
const later = (name, out = new Set()) => { for (const s of steps) if (s.after.includes(name) && !out.has(s.name)) { out.add(s.name); later(s.name, out); } return out; };
/** What a later bake writes and this one reads (the road network looks at the recorded signals, which are cleaned against it) does not count. */
const back = (s) => new Set([...later(s.name)].flatMap((n) => kept(byName.get(n))?.writes ?? byName.get(n).writes ?? []));
function why(s) {
  if (flag('--all') || only.length) return 'asked for';
  const k = kept(s);
  if (!k) return 'never run here';
  if (k.cmd !== s.cmd) return 'its command changed';
  const skip = back(s);
  const f = Object.keys(k.files).find((rel) => !skip.has(rel) && k.files[rel] !== hash(rel))
    ?? filesOf(s.reads).find((rel) => !(rel in k.files)); // a new file in a folder it reads
  return f ? `${f} changed` : null;
}

function run(s) {
  const notes = file(s.name, 'notes'), log = file(s.name, 'log'), t0 = Date.now(), fd = fs.openSync(log, 'w');
  fs.rmSync(notes, { force: true });
  const env = { ...process.env, BUILD_NOTES: notes, PATH: `${path.join(ROOT, 'node_modules/.bin')}${path.delimiter}${process.env.PATH}`,
    NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --import ${pathToFileURL(path.join(ROOT, 'tools/build/notes.mjs'))}` };
  fs.rmSync(file(s.name, 'json'), { force: true });
  return new Promise((done) => spawn(s.cmd, { cwd: ROOT, env, shell: true, stdio: ['ignore', fd, fd] }).on('close', (code) => {
    fs.closeSync(fd);
    memo.clear();
    if (code === 0) {
      const lines = fs.existsSync(notes) ? [...new Set(fs.readFileSync(notes, 'utf8').trim().split('\n'))].filter(Boolean) : [];
      const writes = [...new Set([...filesOf(s.writes), ...lines.filter((l) => l[0] === 'w').map((l) => l.slice(2))])];
      const all = [...new Set([...lines.map((l) => l.slice(2)), ...filesOf(s.reads), ...writes])].sort();
      fs.writeFileSync(file(s.name, 'json'), JSON.stringify({ cmd: s.cmd, writes, seconds: (Date.now() - t0) / 1000, files: Object.fromEntries(all.map((f) => [f, hash(f)])) }));
    }
    done({ code, seconds: (Date.now() - t0) / 1000 });
  }));
}

if (what !== 'bake' && what !== 'test') { console.error('run.mjs bake | test'); process.exit(2); }
const wrong = only.filter((n) => !steps.some((s) => s.name === n || what === 'test' && s.name.includes(n)));
if (wrong.length) { console.error(`no such step: ${wrong.join(', ')}. There are: ${[...byName.keys()].join(', ')}`); process.exit(2); }
const chosen = only.length ? steps.filter((s) => only.includes(s.name) || what === 'test' && only.some((n) => s.name.includes(n))) : steps;
const state = new Map(steps.map((s) => [s.name, chosen.includes(s) ? 'waits' : 'done']));
const seconds = (s) => kept(s)?.seconds ?? 60, length = new Map(steps.map((s) => [s.name, seconds(s)]));
const start = Date.now(), out = { ran: 0, same: 0, bad: [] };
let busy = 0;
await new Promise((finish) => {
  const next = () => {
    // the longest first, so that no long one is left alone at the end
    for (const s of [...chosen].sort((a, b) => length.get(b.name) - length.get(a.name))) {
      if (state.get(s.name) !== 'waits') continue;
      if (s.after.some((n) => state.get(n) === 'failed')) { state.set(s.name, 'failed'); out.bad.push(`${s.name} (not run)`); console.log(`--    ${s.name}: not run, a step before it failed`); continue; }
      if (busy >= jobs || s.after.some((n) => state.get(n) !== 'done')) continue;
      const reason = why(s);
      if (!reason) { state.set(s.name, 'done'); out.same++; console.log(`same  ${s.name}`); return next(); }
      if (flag('--dry')) { state.set(s.name, 'done'); console.log(`would ${s.name}: ${reason}`); return next(); }
      busy++; state.set(s.name, 'runs'); out.ran++;
      run(s).then(({ code, seconds: sec }) => {
        busy--; state.set(s.name, code ? 'failed' : 'done');
        if (code) out.bad.push(s.name);
        console.log(`${code ? 'FAIL ' : 'ok   '} ${s.name}: ${sec.toFixed(0)} s (${reason})${code ? `\n      ${path.relative(ROOT, file(s.name, 'log'))}` : ''}`);
        next();
      });
    }
    if (!busy && ![...state.values()].includes('waits')) finish();
  };
  next();
});
console.log(`\n${out.ran} ran, ${out.same} unchanged, ${out.bad.length} failed, ${((Date.now() - start) / 1000).toFixed(0)} s${out.bad.length ? `: ${out.bad.join(', ')}` : ''}`);
process.exit(out.bad.length ? 1 : 0);

// The files of the baked world and their names (src/world-files.js, tools/vite-world.mjs): who comes back after an update fetches
// only what is another one.
//   1. every value lies in exactly one file, and life.bin holds all that the worker of people and traffic reads, and nothing else;
//   2. another bake, of a source in which every module was changed without changing what it makes, gives the same names; and
//      where one part really is another one, only its own file has a new name;
//   3. the page asks for each piece once, on few cores two at a time, and says so when one did not come.
//   node tools/test_world_names.mjs        a minute: it bakes the world once more (twice when no bake fits the sources)
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { decodePack, packsOf } from '../src/pack.js';
import { decodeValues } from '../src/values.js';
import { recordBaked } from '../src/baked.js';
import { fileOf, LATER, worldFile } from '../src/world-files.js';
import { baked, modules, worldNames } from './vite-world.mjs';
import { installShims, ROOT } from './world-shims.mjs';

const t0 = performance.now(), one = await baked(), names = worldNames(one);
assert.deepEqual(Object.keys(names).sort(), ['atlas.png', 'detail.bin', 'near.bin', ...['first', ...LATER].map((f) => `${f}.bin`)].sort());
assert.equal(worldFile('river.bin', names), `/world/${names['river.bin']}`);
assert.equal(worldFile('river.bin'), '/world/dev/river.bin');
for (const n of Object.values(names)) assert.match(n, /^\w+\.[0-9a-f]{10}\.(bin|png)$/);
assert.deepEqual(['a-value-nobody-has-entered', 'way-hops'].map((n) => fileOf(n)), ['rest', 'rest'], 'a new value is never lost');
{ // 1
  const values = new Map(), lies = new Map();
  for (const file of ['first', ...LATER]) for (const bytes of packsOf(zlib.gunzipSync(fs.readFileSync(path.join(one, `${file}.bin`))))) {
    const { meta, arrays } = decodePack(bytes);
    assert(!lies.has(meta.name), `${meta.name} lies in two files`);
    lies.set(meta.name, file); values.set(meta.name, () => decodeValues({ tree: meta.tree, arrays }));
    assert.equal(file, fileOf(meta.name, file === 'first'));
  }
  const read = new Set(), said = [];
  installShims();
  globalThis.self = { postMessage: (m) => said.push(m) };
  recordBaked((name, make) => { read.add(name); return values.has(name) ? values.get(name)() : make(); });
  await import('../src/life-worker.js');
  const none = new Float32Array(1).fill(1e4);
  self.onmessage({ data: { start: { base: '', baked: [], seed: 1, trees: [], walls: [] } } });
  self.onmessage({ data: { parked: { n: 1, x: none, z: none, h: none, hl: none, hw: none } } });
  await new Promise((ok) => { self.onmessage({ data: { get input() { ok(); return null; } } }); }); // (one after the other: both are through)
  recordBaked(null);
  assert.deepEqual(said, []);
  assert.deepEqual([...read].sort(), [...lies].filter(([, f]) => f === 'life').map(([n]) => n).sort(), 'what the worker reads, and what is in its file');
  console.log(`1. ${lies.size} values, each in one file; the worker reads the ${read.size} of life.bin (${Math.round(fs.statSync(path.join(one, 'life.bin')).size / 1024)} KB)`);
}
{ // 2
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'world-names-')), to = path.join(copy, 'out'), PART = ['src/road-paint.js', 'STOP_DEPTH = 0.32', 'STOP_DEPTH = 0.33'];
  try {
    for (const f of modules().filter((f) => !f.startsWith('node_modules'))) {
      let text = fs.readFileSync(path.join(ROOT, f), 'utf8');
      if (f === PART[0]) { assert(text.includes(PART[1]), `${PART[0]} has changed: take another number of the ground's paint for this test`); text = text.replace(PART[1], PART[2]); }
      fs.mkdirSync(path.dirname(path.join(copy, f)), { recursive: true });
      fs.writeFileSync(path.join(copy, f), `${text}\nvoid 'another build';\n`);
    }
    for (const f of ['public', 'node_modules']) fs.symlinkSync(path.join(ROOT, f), path.join(copy, f));
    fs.copyFileSync(path.join(ROOT, 'package.json'), path.join(copy, 'package.json'));
    execFileSync(process.execPath, [path.join(copy, 'tools/bake_world.mjs'), to], { cwd: copy, stdio: ['ignore', 'ignore', 'inherit'] });
    const other = worldNames(to);
    assert.deepEqual(Object.keys(names).filter((f) => names[f] !== other[f]), ['markings.bin']);
  } finally { fs.rmSync(copy, { recursive: true, force: true }); }
  console.log(`2. every module changed, and one line of paint wider: markings.bin has a new name, the other ${Object.keys(names).length - 1} files keep theirs`);
}
{ // 3
  let open = 0, most = 0, gone = null; const asked = [];
  globalThis.location = { href: 'http://x/play' };
  Object.defineProperty(globalThis, 'navigator', { value: { hardwareConcurrency: 4 }, configurable: true });
  globalThis.Worker = class { postMessage({ valuesUrl }) { asked.push(valuesUrl.split('/').pop()); most = Math.max(most, ++open); setTimeout(() => { open--; this.onmessage({ data: valuesUrl.endsWith(`/${gone}`) ? { error: 'HTTP 500' } : { pack: true } }); }, 5); } terminate() {} };
  const { readBaked } = await import('../src/world-pack.js'), all = LATER.map((f) => `${f}.bin`), warn = console.warn;
  assert.equal(await readBaked('later'), true); assert.deepEqual([asked.splice(0), most], [all, 2]);
  navigator.hardwareConcurrency = 8; most = 0;
  assert.equal(await readBaked('later'), true); assert.deepEqual([asked.splice(0), most], [all, all.length]);
  gone = 'river.bin'; console.warn = () => {};
  assert.equal(await readBaked('later'), false); console.warn = warn; assert.deepEqual(asked, all, 'the others come all the same');
  console.log('3. each piece is asked for once');
}
console.log(`world names: all passed in ${((performance.now() - t0) / 1000).toFixed(0)} s`);

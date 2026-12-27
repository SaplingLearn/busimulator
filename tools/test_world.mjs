// The world that is worked out at build time (src/baked.js, tools/bake_world.mjs, tools/vite-world.mjs):
//   1. any value comes back from the file as it went in;
//   2. no baked value depends on the seed, the hour or the clock: the start is played twice, differently;
//   3. with the values from the files the whole start runs and nothing is made a second time;
//   4. the street's surface from the file answers as a fresh one does;
//   5. a bake cannot go stale unseen: every file and module that was used changes the key.
//   node tools/test_world.mjs        about a minute
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { decodePack, joinPacks, packsOf } from '../src/pack.js';
import { decodeValues } from '../src/values.js';
import { playStart, valuePack } from './bake_world.mjs';
import { keyOf, modules } from './vite-world.mjs';
import { files } from './world-shims.mjs';

const back = (bytes) => { const { meta, arrays } = decodePack(bytes); return decodeValues({ tree: JSON.parse(JSON.stringify(meta.tree)), arrays }); };
{ // 1
  const a = { x: 1, p: [1.5, 2, 3, 4, 5] };
  const v = {
    a, b: [a, a, null], m: new Map([['q', a], [3, [1, 2]]]), s: new Set([1, 2, 3, 4, 5]), n: [NaN, -0, Infinity, 1, 2], none: undefined, big: [1e300, 0.1, 2 ** 40, -3],
    t: [{ k: 1, z: 'a' }, { k: 2.25, z: 'b', w: undefined }, { k: 3, z: 'a', l: [1, 2, 3] }, { k: 4, z: 'c', l: null }, { k: -0, z: '' }], l: [null, [1, 2], [], [0.1, 0.2]],
    f: new Float32Array([1, 0.5]), d: new Float64Array([0.1, NaN]), i: new Uint32Array([0, 1, 2, 0, 2, 3]), y: [true, false, true, true], mix: [1, 'a', { q: 1 }, [2], undefined],
  };
  v.self = v; v.t[0].of = v.t[3]; v.t[3].of = a;
  const [d] = [...packsOf(joinPacks([valuePack('v', v)]))].map(back);
  assert.deepStrictEqual(d, v);
  assert(d.self === d && d.b[0] === d.a && d.t[0].of === d.t[3] && Object.is(d.n[1], -0) && 'w' in d.t[1] && !('w' in d.t[0]));
  assert.throws(() => valuePack('f', { a: () => 1 }), /baked 'f': a is a function/);
  console.log('1. values come back as they went in');
}
const made = new Map(), first = [];
const t0 = performance.now(), one = await playStart((name, value, now) => { made.set(name, valuePack(name, value)); if (now) first.push(name); });
const inputs = { ...files };
{ // 2
  const other = new Map(), wrong = [];
  await playStart((name, value) => { other.set(name, valuePack(name, value)); }, { vary: true });
  for (const [name, bytes] of made) if (!other.has(name) || Buffer.compare(bytes, other.get(name)) !== 0) wrong.push(name);
  assert.deepEqual(wrong, [], 'baked values that depend on the seed, the hour or the clock');
  console.log(`2. ${made.size} values, the same for another seed and hour (first picture: ${first.join(', ')})`);
}
{ // 3
  const twice = [], used = await playStart(null, { use: Object.assign((name, make) => (made.has(name) ? back(made.get(name)) : (twice.push(name), make())), { has: (name) => made.has(name) }) });
  assert.deepEqual(twice, [], 'made again although baked');
  console.log('3. the start runs on the baked values alone');
  // 4
  const A = one.surface, B = used.surface, b = one.ground.bounds, p = {}, q = {};
  let s = 1; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 40000; i++) {
    const x = b.minX + rnd() * (b.maxX - b.minX), z = b.minZ + rnd() * (b.maxZ - b.minZ);
    assert.equal(A.surfaceY(x, z), B.surfaceY(x, z)); assert.equal(A.kerbDist(x, z), B.kerbDist(x, z));
    assert.deepEqual(A.nearestKerb(x, z, 12, p), B.nearestKerb(x, z, 12, q));
  }
  assert.deepStrictEqual(one.ground.data.trees, used.ground.data.trees);
  console.log('4. the baked surface answers like the fresh one at 40,000 places');
  // what is only drawn is left out where it is baked (src/streets/river-bridges.js): the decks must answer as if it had been built
  const D = one.decks, E = used.decks;
  for (let i = 0; i < 40000; i++) {
    const x = b.minX + rnd() * (b.maxX - b.minX), z = b.minZ + rnd() * (b.maxZ - b.minZ), y = rnd() * 9;
    assert.equal(D.groundY(x, z, y, 0), E.groundY(x, z, y, 0)); assert.equal(D.standY(x, z, 0), E.standY(x, z, 0)); assert.equal(D.laneY(x, z, 1), E.laneY(x, z, 1));
  }
  assert.deepStrictEqual(one.systems.riverBridges.plan.walls, used.systems.riverBridges.plan.walls);
  console.log('   and so do the decks');
}
{ // 5
  const key = keyOf(inputs), list = Object.keys(inputs), code = modules();
  assert(list.length > 5 && list.every((f) => f.startsWith('public')));
  for (const f of list) assert.notEqual(keyOf({ ...inputs, [f]: 'other' }), key, `${f} does not change the key`);
  for (const f of ['src/surface.js', 'src/ground.js', 'src/world-start.js', 'tools/bake_world.mjs']) assert(code.includes(f), `${f} does not change the key`);
  for (const f of code) assert(!/import\((?!\s*['"])/.test(fs.readFileSync(f, 'utf8')), `${f} imports a module by a name that is worked out: the key cannot follow it`);
  console.log(`5. the key covers ${list.length} files and ${code.length} modules`);
}
console.log(`world: all passed in ${((performance.now() - t0) / 1000).toFixed(0)} s`);

// The finest parts of walls and street come when they come (src/close-later.js, src/streets.js): nobody waits for the two files, and
// nobody walks through anything meanwhile.
//   1. what the baked world says of the street's solid things, and of what is seen from afar, is what the file says;
//   2. with it the street stops the player before its file has been asked for: the same walls, early or late, and once;
//   3. street furniture: the shape seen from afar stands until the close-up is wholly there, then it steps aside;
//   4. a file in time is there before the first picture, a late one is taken in afterwards, one that never comes harms nothing;
//   5. the start does wait for neither.
//   node tools/test_close_later.mjs        some seconds; needs public/models/streets-close.bin (npm run streets)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as THREE from 'three';
import { recordBaked, setBaked } from '../src/baked.js';
import { createCloseLater } from '../src/close-later.js';
import { parseClose } from '../src/close-file.js';
import { createProgress, FILES, STAGES } from '../src/loading.js';
import { fileOf } from '../src/world-files.js';
import { decodePack } from '../src/pack.js';
import { decodeValues } from '../src/values.js';
import { createStreetFurniture } from '../src/street-furniture.js';
import { createStreets, solidWalls } from '../src/streets.js';
import { WebGLPrograms } from 'three/src/renderers/webgl/WebGLPrograms.js';
import { valuePack } from './bake_world.mjs';
import { installShims } from './world-shims.mjs';

const FILE = new URL('../public/models/streets-close.bin', import.meta.url), info = console.info, src = (f) => fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
if (!fs.existsSync(FILE)) { console.log('close later: left out, there is no street file (npm run streets)'); process.exit(0); }
installShims(); console.info = () => {};
const serve = globalThis.fetch, asked = []; let gone = false;
globalThis.fetch = async (url) => { asked.push(String(url).split('/').pop()); return gone ? new Response('', { status: 404 }) : serve(url); };

/** Enough of the game for the street: what it puts where. */
function world(more = {}) {
  const walls = [], scene = new THREE.Scene();
  return { walls, scene, renderer: { render() {} }, collision: { addWalls(list, kind) { walls.push(...list.map((w) => ({ ...w, kind }))); return list.length; } }, culling: { tunables: { bands: {} }, managed: [], manage(o) { this.managed.push(o.name); } }, clock: { night: 0 }, ...more };
}
const head = parseClose(new Uint8Array(zlib.gunzipSync(fs.readFileSync(FILE)))).head, camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 6000);

/** Which shader three.js takes for this object: by its own rule, so that two that ask for the same one are told from two that do not. */
function shaderOf(object, scene) {
  const none = () => null, programs = WebGLPrograms({ shadowMap: { enabled: true }, toneMapping: 0, outputColorSpace: 'srgb', getRenderTarget: none, xr: {}, state: { buffers: { depth: { getReversed: none } } } }, { get: none }, { has: () => true, get: none }, { maxVertexTextures: 16, getMaxPrecision: (p) => p, precision: 'highp' }, {}, { numPlanes: 0, numIntersection: 0 });
  const lights = Object.fromEntries(['sun', 'sunShadowMap', 'directional', 'point', 'spot', 'spotLightMap', 'rectArea', 'hemi', 'directionalShadowMap', 'pointShadowMap', 'spotShadowMap'].map((k) => [k, []]));
  return programs.getProgramCacheKey(programs.getParameters(object.material, lights, [], scene, object, []));
}

let value = null;
{ // 1
  recordBaked((name, make) => make().then((v) => { assert.equal(name, 'streets-head'); value = v; return v; }));
  const early = world({ closeNow: true }), streets = await createStreets(early); recordBaked(null);
  assert.deepStrictEqual(value, { solids: head.solids, replaces: head.replaces, far: head.far });
  const { meta, arrays } = decodePack(valuePack('streets-head', value));
  assert.deepStrictEqual(decodeValues({ tree: meta.tree, arrays }), value, 'through the bake and back');
  assert.equal(fileOf('streets-head'), 'rest', 'the worker of people and traffic does not read it');
  assert.ok(streets.tier && early.scene.children.includes(streets.tier), 'a picture with a fixed camera has it at once');
  assert.deepEqual(early.scene.children.map((o) => o.name), ['streets-close', 'street-lines']);
  console.log(`1. ${value.solids.length} solid things, ${value.far.length} seen from afar, as in the file`);
}
const put = () => setBaked('streets-head', structuredClone(value)), known = solidWalls(value.solids).map((w) => ({ ...w, kind: 'street' }));
{ // 2 and 3
  put(); asked.length = 0;
  const late = world(), streets = await createStreets(late);
  assert.deepEqual(asked, [], 'the file is not asked for before ask()');
  assert.deepStrictEqual(late.walls, known); assert.equal(streets.tier, null);
  streets.update(0.016, camera); streets.stats();
  assert.equal(late.culling.tunables.bands['street-close'].always, true, 'the quality preset can set how far it is drawn');
  const waits = late.scene.children.find((o) => o.name === 'streets-close-to-come');
  assert.ok(waits.isBatchedMesh && !waits.visible && waits.receiveShadow); const shader = shaderOf(waits, late.scene);

  // a bin and a hydrant where the file has cells
  const pick = (t) => { const s = head.solids.find((o) => o.part === 'bus_stops'); return { t, x: s.x + (t === 'bin' ? 1 : 2), z: s.z, h: 0, v: 0 }; };
  setBaked('furniture-places', [pick('bin'), pick('hydrant')]);
  const furniture = await createStreetFurniture(late), sh = { uniforms: {}, vertexShader: '', fragmentShader: '' };
  try { furniture.batch.material.onBeforeCompile(sh); } catch { /* there is no shader here: only its uniforms are looked at */ }
  const { uSwap, uSwapped } = sh.uniforms, aside = () => uSwap.value.image.data.reduce((n, v) => n + (v > 0 ? 1 : 0), 0);
  furniture.connect(null); furniture.connect(streets); furniture.update(0.016, late);
  assert.deepEqual([uSwapped.value, aside()], [0, 0], 'before the file is there every shape stands');

  const tier = await streets.arrive(), walls = late.walls.filter((w) => w.kind === 'street');
  assert.equal(tier, streets.tier); assert.deepEqual(asked, ['streets-close.bin']);
  assert.equal(walls.length, known.length, 'nothing solid is put up twice');
  assert.deepEqual(late.scene.children.filter((o) => /^streets-close/.test(o.name)), [tier]);
  assert.equal(tier.batches[1].material, waits.material); assert.equal(shaderOf(tier.batches[1], late.scene), shader, 'its shader was made with the others: none is made while somebody plays');
  furniture.connect(streets);
  assert.notEqual(uSwapped.value, 0);
  const at = pick('bin'); camera.position.set(at.x, 1.7, at.z); camera.updateMatrixWorld(); tier.last.copy(camera.position); // as src/close-later.js does
  tier.tune.budgetMs = 1000; // (so many quads a picture, however slow this computer is)
  let first = 0;
  for (let pictures = 0; pictures < 300; pictures++) {
    streets.update(1 / 60, camera); furniture.update(1 / 60, late);
    const ready = [...tier.state].filter((s, c) => s === 2 && tier.fade[c] === 1).length;
    assert.equal(aside(), ready, 'a shape steps aside where the close-up is wholly there, nowhere else');
    if (!first && ready) first = pictures;
  }
  assert.ok(first >= 29, `it fades in over half a second, not at once (${first} pictures)`); assert.equal(tier.numbers.waiting, 0); assert.ok(aside() > 0);
  console.log(`2. ${late.walls.length} walls stand before the file is asked for, and no more afterwards\n3. the shapes from afar step aside from the ${first}th picture on, in ${aside()} cells`);
}
{ // 4
  const part = (tier) => { let come; const file = new Promise((ok) => { come = ok; }); return { come, asked: 0, taken: 0, ask() { this.asked++; return file; }, async arrive() { this.taken++; return tier; } }; };
  const tierOf = (name) => ({ name, last: new THREE.Vector3(Infinity, 0, 0), tune: { rushMs: Infinity } }), turn = () => new Promise((ok) => { setTimeout(ok, 5); });
  globalThis.requestAnimationFrame = (f) => setTimeout(f, 1);
  const start = (walls, street) => {
    const seen = { managed: [], reach: 0, connected: 0 }, systems = { streets: street, streetFurniture: { connect(s) { assert.equal(s, street); seen.connected++; } } };
    return [createCloseLater({ buildings: { fine: walls }, systems, culling: { manage: (t) => seen.managed.push(t.name) }, camera, setReach: () => { seen.reach++; } }), seen];
  };
  const W = tierOf('walls'), Q = tierOf('street'), a = part(W), b = part(Q), [fine, seen] = start(a, b);
  assert.equal(a.asked + b.asked, 0);
  fine.ask(); a.come(); await turn(); await fine.inTime();
  assert.deepEqual([a.taken, b.taken, seen.managed, seen.connected], [1, 0, ['walls'], 0]); assert.equal(W.tune.rushMs, Infinity, 'in time: as if it had been waited for');
  const on = fine.goOn(); await turn(); assert.equal(b.taken, 0); // the game goes on without it
  b.come(); await on;
  assert.deepEqual([a.taken, b.taken, seen.managed, seen.connected, seen.reach], [1, 1, ['walls', 'street'], 1, 2]);
  assert.ok(Q.last.equals(camera.position) && Q.tune.rushMs === 5, 'late: a little at each picture, no jump');
  const c = part(null), d = part(tierOf('street')), [other, saw] = start(c, d); // one does not come
  other.ask(); await other.inTime(); const both = other.goOn(); c.come(); d.come(); await both; assert.deepEqual(saw.managed, ['street']);
  const [none] = start(undefined, null); none.ask(); await none.inTime(); await none.goOn();

  put(); gone = true;
  const lost = world(), streets = await createStreets(lost), wall = { ask: async () => null, arrive: async () => null }, warn = console.warn;
  const [last, had] = start(wall, streets); last.ask(); await turn(); await last.inTime(); await last.goOn(); console.warn = warn;
  streets.update(0.016, camera); streets.stats(); gone = false;
  assert.deepEqual([streets.tier, had.managed], [null, []]); assert.deepStrictEqual(lost.walls, known);
  console.log('4. in time, late, never: the start goes on, and what is solid stands');
}
{ // 5
  assert.ok(!FILES.some(([path]) => /close/.test(path)));
  const bar = createProgress(); for (const [name] of STAGES) bar.done(name); assert.equal(bar.value, 1);
  const main = src('main.js'), order = ["if (name === 'streets') fine?.ask()", 'await fine?.inTime()', 'await settle()', 'fine?.goOn()', 'await screen.ready()'].map((s) => main.lastIndexOf(s));
  assert.ok(order.every((at, i) => at > 0 && at > (order[i - 1] ?? 0)), `${order}`);
  assert.ok(!/ahead: \[[^\]]*close/.test(main));
  console.log('5. the start waits for neither');
}
console.info = info; console.log('close later: all passed');
process.exit(0);

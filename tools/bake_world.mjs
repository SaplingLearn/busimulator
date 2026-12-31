// Work the static world out once, at build time, instead of at every start of the game.
//
//   node tools/bake_world.mjs <outdir>     (vite does this by itself: tools/vite-world.mjs)
//
// Writes, cut into cells and ready for the graphics card:
//   first.bin, and river, life, vehicles, markings, rest .bin   what the systems wrapped in baked() (src/baked.js): this
//                file runs the game's own start (src/world-start.js) under node and keeps every value. Nothing about any
//                one system is written down here; which value lies in which file: src/world-files.js.
//   near.bin     the buildings' silhouettes, and what the walls' numbers were worked out with
//                (src/building-surface.js); detail.bin their detail tier; atlas.png the facade atlas,
//                taken out of the glb. These have their own way because the glb is not needed at all then
//   inputs.json  every file and every module this depended on, with its hash
// Format: src/pack.js. Read by src/world-pack.js.
import { AsyncLocalStorage } from 'node:async_hooks';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { files, installShims, read as readPublic } from './world-shims.mjs';
import { decodeDetail, mergeBuildings } from '../src/buildings.js';
import { smallParts } from './building_small.mjs';
import { freezeWalls, indexWalls, setSurfaceTables } from '../src/building-surface.js';
import { encodePack, joinPacks } from '../src/pack.js';
import { encodeValues } from '../src/values.js';
import { recordBaked } from '../src/baked.js';
import { startFirst, startRest } from '../src/world-start.js';
import { loadCollision } from '../src/collision.js';
import { GROUPS } from '../src/facing.js';
import { createObstacles } from '../src/obstacles.js';
import { fileOf, LATER } from '../src/world-files.js';

const read = (f) => readPublic(f) ?? (() => { throw new Error(`no public/${f}`); })();
const inflate = (b) => new Uint8Array(b[0] === 0x1f && b[1] === 0x8b ? zlib.gunzipSync(b) : b);

/** The glb as three.js's loader would hand it over (the generator's subset: one node, no extensions). */
function readGlb(b) {
  const jl = b.readUInt32LE(12), gltf = JSON.parse(b.subarray(20, 20 + jl)), start = 20 + jl + 8;
  const view = (i) => { const v = gltf.bufferViews[i], o = start + (v.byteOffset ?? 0); return b.subarray(o, o + v.byteLength); };
  const array = (i) => {
    const a = gltf.accessors[i], T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType], k = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type];
    if (!T || !k || a.normalized || gltf.bufferViews[a.bufferView].byteStride) throw new Error('glb: accessor not expected');
    const o = a.byteOffset ?? 0, bytes = view(a.bufferView).subarray(o, o + a.count * k * T.BYTES_PER_ELEMENT);
    return new THREE.BufferAttribute(new T(Uint8Array.from(bytes).buffer), k);
  };
  if (gltf.extensionsUsed?.length) throw new Error('glb: extensions not expected');
  const image = gltf.images?.length ? view(gltf.images[0].bufferView) : null;
  const atlas = new THREE.Texture();
  const materials = gltf.materials.map((m) => {
    const p = m.pbrMetallicRoughness ?? {}, f = p.baseColorFactor ?? [1, 1, 1, 1];
    const mat = new THREE.MeshStandardMaterial({ map: p.baseColorTexture ? atlas : null, side: m.doubleSided ? THREE.DoubleSide : THREE.FrontSide });
    mat.name = m.name; mat.color.setRGB(f[0], f[1], f[2]);
    if (m.alphaMode === 'BLEND') { mat.transparent = true; mat.opacity = f[3]; }
    if (m.alphaMode === 'MASK') mat.alphaTest = m.alphaCutoff ?? 0.5;
    if (m.emissiveFactor) mat.emissive.setRGB(...m.emissiveFactor);
    return mat;
  });
  const root = new THREE.Group();
  for (const node of gltf.nodes) {
    if (node.matrix || node.translation || node.rotation || node.scale || node.children) throw new Error('glb: transform not expected');
    const group = new THREE.Group();
    group.name = node.name ?? '';
    for (const p of gltf.meshes[node.mesh].primitives) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', array(p.attributes.POSITION));
      if (p.attributes.NORMAL !== undefined) g.setAttribute('normal', array(p.attributes.NORMAL));
      if (p.attributes.TEXCOORD_0 !== undefined) g.setAttribute('uv', array(p.attributes.TEXCOORD_0));
      if (p.attributes.COLOR_0 !== undefined) throw new Error('glb: vertex colours not expected');
      g.setIndex(array(p.indices));
      group.add(new THREE.Mesh(g, materials[p.material]));
    }
    root.add(group);
  }
  return { root, atlas, image };
}

// Positions are kept exact: rounded to half a millimetre, or even to 1/16384 m, faces that lie in one
// plane begin to flicker through each other. Normals to 16 bits, which cannot be seen.
/** Boxes for the occlusion test, rounded outwards to 1/64 m: a third of the size. Empty ones stay inside out. */
const outward = (sub) => sub.map((v, i) => (Number.isFinite(v) ? (i % 6 < 3 ? Math.floor(v * 64) : Math.ceil(v * 64)) / 64 : Math.sign(v) * 1e5));
const chunkArrays = ['box', 'near', 'far', 'occluder', 'tris', 'cellX', 'cellZ', 'outside', 'sub', 'main', 'shadow'];
function putBatch(batch, key, arrays, { wide = false } = {}) {
  const f = batch.freeze(), attributes = {};
  if (f.index) arrays.push({ name: `${key}.index`, array: f.index, how: 'index' }); // first: the positions are guessed from it
  for (let [k, a] of Object.entries(f.attributes)) {
    if (k === 'normal') { // four numbers, so that every vertex starts on four bytes
      const n = a.array.length / 3, four = new Int16Array(n * 4);
      for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) four[i * 4 + c] = Math.round(a.array[i * 3 + c] * 32767);
      a = { array: four, itemSize: 4, normalized: true };
    }
    attributes[k] = { itemSize: a.itemSize, normalized: a.normalized };
    arrays.push({ name: `${key}.${k}`, array: a.array, k: a.itemSize, ...(k === 'position' ? { how: f.index ? 'guess' : 'bits', mesh: `${key}.index` } : k === 'uv' ? {} : { how: 'rows' }) });
  }
  arrays.push({ name: `${key}.verts`, array: f.verts }, { name: `${key}.indices`, array: f.indices });
  for (const c of chunkArrays) arrays.push({ name: `${key}/${c}`, array: c === 'sub' ? outward(f.chunks.sub) : f.chunks[c], k: c === 'box' || c === 'sub' ? 6 : 1, ...(c === 'sub' ? { how: 'step', q: 64 } : {}) });
  if (f.chunks.facing) {
    const { counts, first, planes, group } = f.chunks.facing;
    arrays.push({ name: `${key}/facing.counts`, array: counts, k: GROUPS }, { name: `${key}/facing.first`, array: first }, { name: `${key}/facing.planes`, array: planes, k: 4 }, { name: `${key}/facing.group`, array: group });
  }
  const kinds = [...new Set(f.chunks.kind)];
  arrays.push({ name: `${key}/kind`, array: Uint8Array.from(f.chunks.kind, (k) => kinds.indexOf(k)) });
  return { key, name: f.name, attributes, indexed: Boolean(f.index), count: f.chunks.count, kinds, material: batch.material.userData.recipe ?? null };
}
const pack = (out, name, meta, arrays) => fs.writeFileSync(path.join(out, name), zlib.gzipSync(encodePack(meta, arrays), { level: 9 }));

function bakeBuildings(out) {
  // ---- buildings, in the order the game would: silhouette, then detail (the walls' angles depend on it)
  setSurfaceTables(inflate(read('models/facade-surface.bin')));
  indexWalls(JSON.parse(read('data/building-footprints.json')));
  const { root, atlas, image } = readGlb(read('models/buildings-charles-river.glb'));
  const near = mergeBuildings(root, { chunked: true, small: smallParts });
  const arrays = [], meta = { stats: near.stats, buildings: near.group.children.map((b, i) => putBatch(b, `b${i}`, arrays)) };
  const walls = freezeWalls();
  meta.walls = { w: walls.w, h: walls.h, x0: walls.x0, z0: walls.z0, seed: walls.seed, axis: walls.axis, shops: walls.shops };
  arrays.push({ name: 'walls.grid', array: walls.grid }, { name: 'walls.halls', array: walls.halls, k: 6 });
  const putAngles = (list, to) => to.push({ name: 'angle.keys', array: Int32Array.from(list, (a) => a[0]) }, { name: 'angle.values', array: new Uint32Array(Float64Array.from(list, (a) => a[1]).buffer), k: 2 });
  putAngles(walls.angles, arrays);

  pack(out, 'near.bin', meta, arrays);
  fs.writeFileSync(path.join(out, 'atlas.png'), image);

  // ---- the detail tier
  const fine = [], file = readPublic('models/buildings-charles-river-detail.bin');
  if (file) {
    const had = walls.angles.length, d = mergeBuildings(decodeDetail(inflate(file), atlas), { chunked: true, materials: near.materials });
    const fineMeta = { stats: d.stats, buildings: d.detail.map((b, i) => putBatch(b, `d${i}`, fine)) };
    putAngles(freezeWalls().angles.slice(had), fine);
    pack(out, 'detail.bin', fineMeta, fine);
  }
}

// ---- the values of src/baked.js ------------------------------------------------------------------------
const size = (b) => zlib.deflateRawSync(b, { level: 1 }).length;
/** The way to store an array (src/pack.js) that zips best: tried, not guessed. */
function cheapest(entry, arrays) {
  const ways = [{ ...entry }];
  if (!entry.k) ways.push({ ...entry, k: 2 });
  if (entry.k > 1 && entry.array.BYTES_PER_ELEMENT <= 4) ways.push({ ...entry, how: 'rows' });
  if (entry.mesh) ways.push({ ...entry, how: 'guess' });
  if (entry.array instanceof Uint32Array && !entry.k) ways.push({ ...entry, how: 'index' });
  let best = null, least = Infinity;
  for (const w of ways) {
    if ((w.array.length % (w.k ?? 1)) !== 0) continue;
    let n;
    try { n = size(encodePack({}, w.mesh && w.how === 'guess' ? [arrays.find((a) => a.name === w.mesh), w] : [w])); } catch { continue; } // not every way takes every array
    if (w.how === 'guess') n -= size(encodePack({}, [arrays.find((a) => a.name === w.mesh)]));
    if (n < least) { least = n; best = w; }
  }
  return best;
}
export function valuePack(name, value) {
  const { tree, arrays } = encodeValues(value, name);
  return encodePack({ name, tree }, arrays.map((a) => cheapest(a, arrays)));
}

/**
 * The game's own start, with nobody watching. onValue(name, value, first) for each baked value.
 * `vary`: another seed, hour and time, to see that no value depends on them (tools/test_world.mjs).
 */
export async function playStart(onValue, { vary = false, use = null } = {}) {
  installShims();
  const params = new URLSearchParams(vary ? 'seed=7&hour=22' : ''), group = () => new THREE.Group();
  const ctx = {
    THREE, params, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 6000), canvas: null, frame: {}, player: null,
    renderer: { shadowMap: { enabled: true }, capabilities: { maxTextureSize: 4096 } },
    clock: { seconds: vary ? 5000 : 40, hours: vary ? 22 : 13, night: vary ? 1 : 0 }, focus: new THREE.Vector3(), frustum: new THREE.Frustum(), obstacles: createObstacles(),
    dayNight: { adopt() {} }, culling: { manage() {}, tunables: { bands: {} }, sphereVisible: () => true },
  };
  const inside = new AsyncLocalStorage(), names = new Set(); // inside: a value asked for while another is made
  let first = true;
  recordBaked(Object.assign((name, make) => {
    if (names.has(name)) throw new Error(`baked '${name}': the name is used twice`);
    names.add(name);
    if (use) return use(name, make);
    const now = first && !inside.getStore(), value = inside.run(true, make);
    const keep = (v) => { onValue(name, v, now); return v; }; // at once: whoever asked may change it
    return typeof value?.then === 'function' ? value.then(keep) : keep(value);
  }, { has: (name) => Boolean(use?.has(name)) }));
  const info = console.info; console.info = () => {};
  try {
    await startFirst(ctx, { buildings: async () => ({ group: group(), detail: [], loadTiers: async () => {} }), collision: loadCollision, props: async () => ({ group: group() }) });
    first = false;
    ctx.systems = {};
    for await (const [name, system] of startRest(ctx)) if (system) ctx.systems[name] = system;
  } finally { console.info = info; recordBaked(null); }
  return ctx;
}

export async function bakeWorld(out) {
  fs.mkdirSync(out, { recursive: true });
  bakeBuildings(out);
  const packs = Object.fromEntries(['first', ...LATER].map((f) => [f, []])), sizes = [];
  await playStart((name, value, first) => {
    const p = valuePack(name, value);
    packs[fileOf(name, first)].push(p);
    sizes.push(`${name} ${Math.round(zlib.gzipSync(p).length / 1024)}`);
  });
  for (const [name, list] of Object.entries(packs)) fs.writeFileSync(path.join(out, `${name}.bin`), zlib.gzipSync(joinPacks(list), { level: 9 }));
  return { files, sizes };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const t0 = performance.now(), out = process.argv[2];
  if (!out) throw new Error('usage: node tools/bake_world.mjs <outdir>');
  const { files: used, sizes } = await bakeWorld(out);
  fs.writeFileSync(path.join(out, 'inputs.json'), JSON.stringify(used));
  console.log(`world baked in ${Math.round(performance.now() - t0)} ms: ${fs.readdirSync(out).filter((f) => f !== 'inputs.json').map((f) => `${f} ${Math.round(fs.statSync(path.join(out, f)).size / 1024)} KB`).join(', ')}\n  values, KB: ${sizes.join(', ')}`);
}

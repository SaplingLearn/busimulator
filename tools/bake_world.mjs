// Work the static world out once, at build time, instead of at every start of the game.
//
//   node tools/bake_world.mjs <outdir>     (vite does this by itself: tools/vite-world.mjs)
//
// Runs the game's own loaders (src/buildings.js, src/ground.js) under node on the files of public/
// and writes their results, cut into cells and ready for the graphics card:
//   near.bin     the buildings' silhouettes, the flat ground, the trees, what the walls' numbers were
//                worked out with (src/building-surface.js)
//   far.bin      the silhouettes further than FIRST_RADIUS from the place where the player starts
//   detail.bin   the buildings' detail tier
//   atlas.png    the facade atlas, taken out of the glb
// Format: src/pack.js. Read by src/world-pack.js, which falls back to the loaders when a file is missing.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { decodeDetail, mergeBuildings } from '../src/buildings.js';
import { freezeWalls, indexWalls, setSurfaceTables } from '../src/building-surface.js';
import { buildGround } from '../src/ground.js';
import { transitRailIds } from '../src/transit.js';
import { ChunkedBatch } from '../src/chunks.js';
import { SPAWN_LNGLAT } from '../src/collision.js';
import { toWorld } from '../src/frame.js';
import { encodePack } from '../src/pack.js';
import { mergeTrees } from '../src/trees-merge.js';

/** Metres. What stands further from the start may appear a moment later. */
const FIRST_RADIUS = Number(process.env.R) || 350;
const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const read = (f) => fs.readFileSync(path.join(PUBLIC, f));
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
function putBatch(f, material, key, arrays, { wide = false, room = null } = {}) { // room: the whole batch, this is its first part
  const attributes = {}, base = f.base ?? 0, V = room ? room.verts.reduce((a, b) => a + b, 0) : 0;
  if (f.index) arrays.push({ name: `${key}.index`, array: f.index, how: 'index', base, room: room?.index.length }); // first: the positions are guessed from it
  for (let [k, a] of Object.entries(f.attributes)) {
    if (k === 'normal' && !wide) { // four numbers, so that every vertex starts on four bytes
      const n = a.array.length / 3, four = new Int16Array(n * 4);
      for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) four[i * 4 + c] = Math.round(a.array[i * 3 + c] * 32767);
      a = { array: four, itemSize: 4, normalized: true };
    }
    attributes[k] = { itemSize: a.itemSize, normalized: a.normalized };
    arrays.push({ name: `${key}.${k}`, array: a.array, k: a.itemSize, room: room ? V * a.itemSize : undefined, ...(k === 'position' ? { how: f.index ? 'guess' : 'bits', mesh: `${key}.index` } : k === 'uv' ? {} : { how: 'rows' }) });
  }
  arrays.push({ name: `${key}.verts`, array: f.verts }, { name: `${key}.indices`, array: f.indices });
  for (const c of chunkArrays) arrays.push({ name: `${key}/${c}`, array: c === 'sub' ? outward(f.chunks.sub) : f.chunks[c], k: c === 'box' || c === 'sub' ? 6 : 1, ...(c === 'sub' ? { how: 'step', q: 64 } : {}) });
  const kinds = [...new Set(f.chunks.kind)];
  arrays.push({ name: `${key}/kind`, array: Uint8Array.from(f.chunks.kind, (k) => kinds.indexOf(k)) });
  return { key, name: f.name, attributes, indexed: Boolean(f.index), count: f.chunks.count, kinds, material: material.userData.recipe ?? null, later: room ? room.chunks.count - f.chunks.count : 0 };
}
const pack = (out, name, meta, arrays) => fs.writeFileSync(path.join(out, name), zlib.gzipSync(encodePack(meta, arrays), { level: 9 }));

export function bakeWorld(out) {
  fs.mkdirSync(out, { recursive: true });
  // ---- buildings, in the order the game would: silhouette, then detail (the walls' angles depend on it)
  setSurfaceTables(inflate(read('models/facade-surface.bin')));
  indexWalls(JSON.parse(read('data/building-footprints.json')));
  const { root, atlas, image } = readGlb(read('models/buildings-charles-river.glb'));
  const near = mergeBuildings(root, { chunked: true });
  // the cells round the place where the player starts go first; the others follow in far.bin
  const [sx, sz] = toWorld(...SPAWN_LNGLAT), far = [], farMeta = { buildings: [] };
  const close = (b) => Math.hypot(Math.max(b[0] - sx, 0, sx - b[3]), Math.max(b[2] - sz, 0, sz - b[5])) < FIRST_RADIUS;
  const arrays = [], meta = { stats: near.stats, buildings: near.group.children.map((b, i) => {
    const whole = b.freeze(), [first, rest] = ChunkedBatch.split(whole, close);
    farMeta.buildings.push(putBatch({ ...rest, base: first.verts.reduce((p, q) => p + q, 0) }, b.material, `b${i}`, far));
    return putBatch(first, b.material, `b${i}`, arrays, { room: whole });
  }) };
  const walls = freezeWalls();
  meta.walls = { w: walls.w, h: walls.h, x0: walls.x0, z0: walls.z0, seed: walls.seed, axis: walls.axis };
  arrays.push({ name: 'walls.grid', array: walls.grid });
  const putAngles = (list, to) => to.push({ name: 'angle.keys', array: Int32Array.from(list, (a) => a[0]) }, { name: 'angle.values', array: new Uint32Array(Float64Array.from(list, (a) => a[1]).buffer), k: 2 });
  putAngles(walls.angles, arrays);

  // ---- the ground and its trees
  const ground = buildGround(JSON.parse(read('data/ground.json')), JSON.parse(read('data/river.json')), { omitRails: transitRailIds });
  meta.groundStats = ground.stats;
  meta.ground = {};
  for (const b of ground.group.children) if (b.freeze) meta.ground[b.name] = putBatch(b.freeze(), b.material, b.name, arrays, { wide: true });
  // the trees' vertices are made by the worker, from the plan: check that it makes the same ones
  const { cells, units, trunkColor } = ground.group.getObjectByName('trees').userData.recipe;
  const order = Uint16Array.from(cells.flat()), counts = Uint16Array.from(cells, (c) => c.length);
  const made = mergeTrees(ground.treePlan, order, counts, units, trunkColor);
  for (const k of ['position', 'normal', 'color']) {
    const i = arrays.findIndex((a) => a.name === `trees.${k}`), was = arrays[i].array, w = was.length / 3, n = made[k].length / w, unit = k === 'normal' ? 32767 : 1;
    if (made[k].length !== w * n) throw new Error('trees: wrong number of vertices');
    for (let v = 0; v < w; v++) for (let c = 0; c < 3; c++) if (Math.abs(made[k][v * n + c] / unit - was[v * 3 + c]) > 2e-4) throw new Error(`trees: ${k} of vertex ${v} differs`);
    arrays.splice(i, 1);
  }
  meta.ground.trees.attributes.normal = { itemSize: 4, normalized: true };
  meta.trees = { trunkColor };
  arrays.push({ name: 'trees.order', array: order }, { name: 'trees.cells', array: counts });
  for (const [k, a] of Object.entries(units)) arrays.push({ name: `trees.unit.${k}`, array: a, how: 'raw' });
  meta.plan = Object.keys(ground.treePlan).filter((k) => ArrayBuffer.isView(ground.treePlan[k]));
  for (const k of meta.plan) arrays.push({ name: `plan.${k}`, array: ground.treePlan[k], k: k === 'color' ? 3 : 1 });
  pack(out, 'near.bin', meta, arrays);
  pack(out, 'far.bin', farMeta, far);
  fs.writeFileSync(path.join(out, 'atlas.png'), image);

  // ---- the detail tier
  const fine = [], file = path.join(PUBLIC, 'models/buildings-charles-river-detail.bin');
  if (fs.existsSync(file)) {
    const had = walls.angles.length, d = mergeBuildings(decodeDetail(inflate(fs.readFileSync(file)), atlas), { chunked: true, materials: near.materials });
    const fineMeta = { stats: d.stats, buildings: d.detail.map((b, i) => putBatch(b.freeze(), b.material, `d${i}`, fine)) };
    putAngles(freezeWalls().angles.slice(had), fine);
    pack(out, 'detail.bin', fineMeta, fine);
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const t0 = performance.now(), out = process.argv[2];
  if (!out) throw new Error('usage: node tools/bake_world.mjs <outdir>');
  bakeWorld(out);
  console.log(`world baked in ${Math.round(performance.now() - t0)} ms: ${fs.readdirSync(out).map((f) => `${f} ${Math.round(fs.statSync(path.join(out, f)).size / 1024)} KB`).join(', ')}`);
}

// Campus buildings: load the generated glb and collapse its ~51 per-material primitives into a
// couple of draw calls.
//
// The glb (tools/make_building_models.py) has one mesh, one primitive per material. The materials
// differ only by scalar factors: 7 sample the facade atlas with different baseColorFactor tints,
// 44 are plain colours with no texture. So the factor is baked into a per-vertex colour and the
// primitives are concatenated into one geometry per bucket that really can't share a draw:
// atlas-textured vs plain (plus, for any other glb, blended / alpha-tested / double-sided /
// emissive ones, see bucketKey). Roughness and metalness are dropped: the look is flat Lambert.
//
// loadBuildings() then cuts each bucket into grid cells (src/chunks.js): each bucket becomes a
// ChunkedBatch (a THREE.BatchedMesh, one geometry per cell), still one draw call, but culled cell
// by cell (src/culling.js). The group's children are those batches; their `geometry` holds every
// cell's vertices (position, normal, color, uv) one after another.
//
// The glb carries no normals: every face is flat and has vertices of its own, so mergeBucket's
// computeVertexNormals() rebuilds exactly the generator's normals.
//
// There are three tiers (docs/plan-realism-pass.md). The glb is the silhouette: always drawn, casts
// shadow, hides what is behind it, and collision is baked from it. The other two only refine it:
// they receive light and shadow but cast none, are never occluders, and collision never reads them.
//
// The detail tier: what reads from across the street (frames, sills, door surrounds, railings), in a
// compact file of its own, buildings-<campus>-detail.bin (gzip-wrapped, quantised, fans without
// indices; format in make_building_models.py write_detail_bin). decodeDetail() expands it into one
// mesh per material under a node named `detail`, the same shape an older glb with a `detail` node
// had. Its primitives go into buckets of their own, cut into DETAIL_CELL cells, kind
// 'building-detail': drawn only within the far distance the quality setting gives culling.js
// (TUNABLES.bands['building-detail']).
//
// The close tier: what only reads within a few tens of metres (recesses, mouldings, hardware), in
// buildings-<campus>-close.bin. It is far too much to keep on the GPU: src/buildings-close.js
// keeps it packed and streams the cells round the camera. main.js updates it every frame.
//
// Without either file the buildings load as before.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ChunkedBatch, splitGeometry, cellKey } from './chunks.js';
import { breathe, inSteps } from './baked.js';
import { maxTextureSize, prepareAtlas, setAtlasLevels } from './atlas.js';
import { CloseTier, closeSteps, isClose } from './buildings-close.js';
import { addSurfaceAttributes, addWallAngles, loadSurface, patchSurfaceMaterial, surfaceClass, TABLES_URL, thawWalls } from './building-surface.js';
import { bare, memory } from './memory.js';
import { dropPack, loadImages, loadPack, readClose, packedAngles, thawBatch } from './world-pack.js';
import { snowy } from './snow.js';

const MODEL_URL = '/models/buildings-charles-river.glb';
/** Name of the glb node that holds the detail tier (tools/make_building_models.py write_glb). */
export const DETAIL_NODE = 'detail';
/** Cell size (m) of the silhouette tier. Smaller than the ground's CELL_SIZE (src/chunks.js): most of
 *  its triangles are drawn twice, for the camera and for the shadow map, and 50 m cells leave out
 *  26,000 to 49,000 more of them in a busy view than 200 m ones, for some 700 more boxes to test. */
export const BUILDING_CELL = 50;
/** Small separate things of the silhouette tier (tools/building_small.mjs): up to `size` metres across, not drawn from
 *  `far` metres on. What stands on a roof is about five pixels then; flat things on a wall (windows, bands) make the
 *  wall's look from afar and stay until they are one. Parts of their own in the same batch: no draw call more. By `far`. */
export const SMALL = [{ size: 2, far: 400 }, { size: 4, far: 750 }, { size: 2, far: 1000, flat: true }, { size: 8, far: 1300 }, { size: 4, far: 1700, flat: true }];
/** Undersides and tops of ledges, the sides of openings, narrower than 35 cm: under a pixel from here on. Their shadow ends sooner (CAST in src/chunks.js). */
export const STRIP = { kind: 'building-strip', far: 400 };
/** Cell size (m) of the detail tier: small, so its distance band is close to the real distance. */
export const DETAIL_CELL = 50;
/** Far distance (m) of the detail tier until the quality setting sets its own (src/main.js). */
export const DETAIL_FAR = 140;

/**
 * @returns {Promise<{ group: THREE.Group, detail: THREE.Object3D[], close: CloseTier | null, stats: { sourcePrimitives: number, drawCalls: number, triangles: number, detailTriangles: number }, loadTiers: (pause?: () => Promise<void>) => Promise<void> }>}
 */
/** closeLate: the close tier's file is not asked for here. What comes back has `fine`, for src/close-later.js: ask() fetches the file, arrive() resolves with the tier when it is in the group. */
export async function loadBuildings(url = MODEL_URL, { closeLate = false } = {}) {
  let images = loadImages(maxTextureSize(), TABLES_URL), nearPack = loadPack('near');
  let surface = loadSurface({ footprints: false, made: images });
  let near = await nearPack; const levels = (await images)?.levels;
  // only now: until then they would take their share of the line from what the first picture needs
  const closeUrl = url.replace(/\.glb$/, '-close.bin');
  const askClose = async () => { // in a worker; else here
    const t0 = performance.now(), pack = await readClose(closeUrl);
    if (pack) { closeStats.bytes = pack.bytes; closeStats.decodeMs = performance.now() - t0; return pack; }
    const bytes = await fetchPacked(closeUrl, isClose, closeStats);
    return bytes && inSteps(closeSteps(bytes)).catch((err) => { console.warn('[buildings] close file unreadable, drawing without the close tier:', err); return null; });
  };
  let closeBytes = closeLate ? null : askClose();
  const frugal = memory.room !== 'full'; // a phone unpacks the 60 MB of frames and doors when their turn has come, or does without them
  let detailPack = frugal ? null : loadPack('detail');
  let out, detailBytes = null, atlas = null;
  if (near && levels) {
    // worked out at build time (tools/bake_world.mjs)
    await surface;
    const { meta } = near;
    thawWalls({ ...meta.walls, grid: near.arrays['walls.grid'], halls: near.arrays['walls.halls'], angles: packedAngles(near) });
    atlas = new THREE.Texture(); // as GLTFLoader would make it
    atlas.flipY = false;
    atlas.wrapS = atlas.wrapT = THREE.RepeatWrapping;
    setAtlasLevels(atlas, levels);
    const materials = { plain: null, atlas: null }, group = new THREE.Group();
    group.name = 'buildings';
    for (const head of meta.buildings) {
      const { slot, plainKind } = head.material;
      await breathe();
      const mesh = await thawBatch(near, head, makeMaterial(head.material, slot === 'atlas' ? atlas : null));
      if (plainKind) materials[slot] ??= mesh.material;
      group.add(mesh);
    }
    out = { group, detail: [], close: null, materials, stats: { ...meta.stats } };
  } else {
    detailBytes = fetchPacked(url.replace(/\.glb$/, '-detail.bin'), isDetail, detailStats);
    const [gltf] = await Promise.all([new GLTFLoader().loadAsync(url), loadSurface()]); // the materials and the vertex attributes need its tables
    atlas = findAtlas(gltf.scene);
    out = mergeBuildings(gltf.scene, { chunked: true });
  }
  near = nearPack = images = surface = null; // loadTiers() lives as long as the game and would keep all of this scope: 130 MB of files unpacked
  /** The two finer tiers, added to the group when they are ready. The silhouette stands without them. Once. */
  out.loadTiers = async (pause = () => {}) => {
    const pack = await (frugal ? (bare() ? null : loadPack('detail')) : detailPack), bytes = detailBytes && await detailBytes;
    detailPack = detailBytes = null;
    await pause();
    if (pack && !bytes) {
      addWallAngles(packedAngles(pack));
      for (const head of pack.meta.buildings) {
        await pause();
        const mesh = await thawBatch(pack, head, out.materials[head.material.slot] ?? makeMaterial(head.material, atlas));
        asDetail(mesh);
        out.group.add(mesh);
        out.detail.push(mesh);
      }
      out.stats.detailTriangles = pack.meta.stats.detailTriangles;
      out.stats.drawCalls += out.detail.length;
      dropPack('detail'); dropPack('near');
    } else if (bytes) {
      try {
        const t0 = performance.now();
        const d = mergeBuildings(decodeDetail(bytes, atlas), { chunked: true, materials: out.materials });
        for (const m of d.detail) out.group.add(m);
        out.detail.push(...d.detail);
        out.stats.detailTriangles = d.stats.detailTriangles;
        out.stats.drawCalls += d.detail.length;
        detailStats.decodeMs = performance.now() - t0;
      } catch (err) {
        console.warn('[buildings] detail file unreadable, drawing without the detail tier:', err);
      }
    }
    out.stats.detailBytes = detailStats.bytes;
    out.stats.detailDecodeMs = detailStats.decodeMs;
    if (closeLate) { let file = null; const ask = () => (file ??= askClose()); out.fine = { ask, arrive: async () => { await closeTier(ask(), pause); return out.close; } }; }
    else { const bytes = closeBytes; closeBytes = null; await closeTier(bytes, pause); }
  };
  async function closeTier(coming, pause) {
    const pack = await coming;
    await pause();
    if (pack) { out.close = new CloseTier(pack, out.materials, addVertexAttributes); out.group.add(out.close); }
    out.stats.closeBytes = closeStats.bytes;
    out.stats.closeParseMs = closeStats.decodeMs;
  }
  return out;
}

const detailStats = { bytes: 0, decodeMs: 0 }, closeStats = { bytes: 0, decodeMs: 0 };

/** The bytes (inflated) of the detail or close file, or null when there is none. */
async function fetchPacked(url, isRight, stats) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    let buf = new Uint8Array(await res.arrayBuffer());
    stats.bytes = buf.length;
    if (buf[0] === 0x1f && buf[1] === 0x8b) {
      // gzip-wrapped by the generator (a host that already inflated it hands over the bare file)
      buf = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    }
    return isRight(buf) ? buf : null; // a dev server answers a missing file with index.html
  } catch {
    return null;
  }
}

const isDetail = (b) => b.length > 8 && b[0] === 0x42 && b[1] === 0x44 && b[2] === 0x54 && b[3] === 0x31; // 'BDT1'

function findAtlas(root) {
  let map = null;
  root.traverse((o) => { if (!map && o.isMesh && o.material?.map) map = o.material.map; });
  return map;
}

/**
 * Expand a detail file (make_building_models.py write_detail_bin) into a Group named DETAIL_NODE
 * with one indexed mesh per material: positions, per-face normals, uvs for textured materials,
 * and a glTF-like material (linear colour factor, the atlas, emissive), which mergeBuildings
 * treats exactly like the glb's own. Exported so it can be checked under node.
 * @param {Uint8Array} bytes  the inflated file
 * @param {THREE.Texture|null} atlas  the glb's atlas texture, for textured materials
 */
export function decodeDetail(bytes, atlas) {
  if (!isDetail(bytes)) throw new Error('not a detail file');
  const ab = bytes.byteOffset % 4 === 0 ? bytes.buffer : bytes.slice().buffer;
  const base = bytes.byteOffset % 4 === 0 ? bytes.byteOffset : 0;
  const dv = new DataView(ab, base);
  const jl = dv.getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, base + 8, jl)));
  const pad = (o) => (o + 3) & ~3;

  // pass 1: where each group's sections are, and the vertex and index count of each material
  const nm = head.materials.length;
  const vCount = new Uint32Array(nm), iCount = new Uint32Array(nm);
  const at = [];
  let o = base + 8 + jl;
  for (const g of head.groups) {
    const m = head.materials[g.m];
    const s = { g, x: o, y: 0, z: 0, uv: 0, code: 0, nrm: 0, ex: 0 };
    o = pad(o + g.nv * 2); s.y = o; o = pad(o + g.nv * 2); s.z = o; o = pad(o + g.nv * 2);
    if (m.textured) { s.uv = o; o += g.nv * 8; } // textured groups have no parallelograms: one uv per stored vertex
    s.code = o; o = pad(o + g.np);
    s.nrm = o; o = pad(o + g.np * 3);
    s.ex = o;
    const code = new Uint8Array(ab, s.code, g.np);
    let verts = 0, tris = 0;
    for (let k = 0; k < g.np; k++) {
      const c = code[k];
      if (c === 255) {
        const n = dv.getUint32(o - base, true), t = dv.getUint32(o - base + 4, true);
        verts += n; tris += t; o += 8 + t * 12;
      } else if (c === 254) { verts += 4; tris += 2; } else { verts += c; tris += c - 2; }
    }
    at.push(s);
    vCount[g.m] += verts; iCount[g.m] += tris * 3;
  }

  // pass 2: fill one geometry per material
  const pos = [], nrm = [], uvs = [], idx = [], vo = new Uint32Array(nm), io = new Uint32Array(nm);
  for (let m = 0; m < nm; m++) {
    pos.push(new Float32Array(vCount[m] * 3));
    nrm.push(new Float32Array(vCount[m] * 3));
    uvs.push(head.materials[m].textured ? new Float32Array(vCount[m] * 2) : null);
    idx.push(vCount[m] > 65535 ? new Uint32Array(iCount[m]) : new Uint16Array(iCount[m]));
  }
  for (const s of at) {
    const g = s.g, m = g.m;
    const X = new Uint16Array(ab, s.x, g.nv), Y = new Uint16Array(ab, s.y, g.nv), Z = new Uint16Array(ab, s.z, g.nv);
    const UV = s.uv ? new Float32Array(ab, s.uv, g.nv * 2) : null;
    const code = new Uint8Array(ab, s.code, g.np), N = new Int8Array(ab, s.nrm, g.np * 3);
    const [x0, y0, z0] = g.min, [sx, sy, sz] = g.step;
    const P = pos[m], Nn = nrm[m], U = uvs[m], I = idx[m];
    let v = vo[m], ii = io[m], r = 0, e = s.ex - base; // r: next stored vertex
    const put = (qx, qy, qz) => { P[v * 3] = x0 + qx * sx; P[v * 3 + 1] = y0 + qy * sy; P[v * 3 + 2] = z0 + qz * sz; };
    for (let k = 0; k < g.np; k++) {
      let nx = N[k * 3] / 127, ny = N[k * 3 + 1] / 127, nz = N[k * 3 + 2] / 127;
      const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
      const c = code[k], first = v;
      let n;
      if (c === 254) {
        // parallelogram: stored v0 v1 v3, v2 = v1 + v3 - v0
        n = 4;
        put(X[r], Y[r], Z[r]); v++;
        put(X[r + 1], Y[r + 1], Z[r + 1]); v++;
        put(X[r + 1] + X[r + 2] - X[r], Y[r + 1] + Y[r + 2] - Y[r], Z[r + 1] + Z[r + 2] - Z[r]); v++;
        put(X[r + 2], Y[r + 2], Z[r + 2]); v++;
        r += 3;
      } else {
        n = c === 255 ? dv.getUint32(e, true) : c;
        for (let j = 0; j < n; j++, r++, v++) {
          put(X[r], Y[r], Z[r]);
          if (UV) { U[v * 2] = UV[r * 2]; U[v * 2 + 1] = UV[r * 2 + 1]; }
        }
      }
      for (let j = first; j < v; j++) { Nn[j * 3] = nx; Nn[j * 3 + 1] = ny; Nn[j * 3 + 2] = nz; }
      if (c === 255) {
        const t = dv.getUint32(e + 4, true);
        for (let j = 0; j < t * 3; j++) I[ii++] = first + dv.getUint32(e + 8 + j * 4, true);
        e += 8 + t * 12;
      } else {
        for (let j = 1; j < n - 1; j++) { I[ii++] = first; I[ii++] = first + j; I[ii++] = first + j + 1; }
      }
    }
    vo[m] = v; io[m] = ii;
  }

  const group = new THREE.Group();
  group.name = DETAIL_NODE;
  head.materials.forEach((mm, m) => {
    if (!vCount[m]) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos[m], 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nrm[m], 3));
    if (uvs[m]) geo.setAttribute('uv', new THREE.BufferAttribute(uvs[m], 2));
    geo.setIndex(new THREE.BufferAttribute(idx[m], 1));
    const mat = new THREE.MeshStandardMaterial({ map: mm.textured ? atlas : null });
    mat.name = mm.name;
    mat.color.setRGB(mm.color[0], mm.color[1], mm.color[2]); // linear, like glTF baseColorFactor
    if (mm.emissive) mat.emissive.setRGB(mm.emissive[0], mm.emissive[1], mm.emissive[2]);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `${DETAIL_NODE}-${mm.name}`;
    group.add(mesh);
  });
  return group;
}

/**
 * Merge every mesh under `root` into one mesh per bucket. The source geometries and materials are
 * disposed; the atlas texture is kept and reused. Exported so it can be checked under node.
 *
 * options.chunked: cut each bucket into grid cells (src/chunks.js) and return one ChunkedBatch per
 * bucket instead of one Mesh: still one draw call per bucket, but each cell is culled on its own.
 */
export function mergeBuildings(root, options = {}) {
  root.updateMatrixWorld(true);

  // everything under the node named DETAIL_NODE is the detail tier
  const inDetail = new Set();
  root.traverse((o) => { if (o.name === DETAIL_NODE) o.traverse((d) => inDetail.add(d)); });

  const buckets = new Map();
  const sources = [];
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    const material = Array.isArray(o.material) ? o.material[0] : o.material;
    const textured = Boolean(material.map && o.geometry.attributes.uv);
    const key = bucketKey(material, textured);
    let bucket = buckets.get(key);
    if (!bucket) buckets.set(key, (bucket = { material, textured, parts: [], detailParts: [] }));
    (inDetail.has(o) ? bucket.detailParts : bucket.parts).push({ mesh: o, material });
    sources.push({ mesh: o, material });
  });

  const group = new THREE.Group();
  group.name = 'buildings';
  let triangles = 0, detailTriangles = 0;
  const keptMaps = new Set();
  const detail = [];
  const materials = { plain: null, atlas: null }; // the opaque ones, for the close tier
  const near = [...buckets.values()].filter((b) => b.parts.length), merged = near.map(mergeBucket);
  const small = options.small?.(merged, SMALL) ?? []; // tools/bake_world.mjs only: takes seconds

  for (const bucket of buckets.values()) {
    const src = bucket.material;
    const map = bucket.textured ? src.map : null;
    if (map) {
      // band-safe mip chain, sized for the device, trilinear + anisotropic (src/atlas.js)
      if (!keptMaps.has(map) && !map.userData.atlasBands) prepareAtlas(map);
      keptMaps.add(map);
    }
    const blended = isBlended(src);
    // opaque, one-sided and dark: what nearly everything is, one material for all three tiers
    const plainKind = !blended && !src.alphaTest && src.side === THREE.FrontSide && !(src.emissive && src.emissive.getHex() !== 0);
    const slot = map ? 'atlas' : 'plain';
    let material = plainKind ? options.materials?.[slot] : null;
    if (!material) {
      material = makeMaterial({
        slot, plainKind, side: src.side, transparent: blended, opacity: blended ? src.opacity : 1, alphaTest: src.alphaTest,
        emissive: src.emissive && src.emissive.getHex() !== 0 ? src.emissive.toArray() : null, emissiveIntensity: src.emissiveIntensity ?? 1,
      }, map);
    }
    if (plainKind) materials[slot] ??= material;

    if (bucket.detailParts.length) {
      // the detail tier: same material (same program, same atlas), its own batch and band
      // what lies on the flat roofs (tools/closeup/fronts_roofs.py) in parts of its own: only an eye up high sees it
      const aloft = options.chunked ? bucket.detailParts.filter((p) => p.material.name.startsWith('aloft_')) : [];
      const dg = mergeBucket({ ...bucket, parts: bucket.detailParts.filter((p) => !aloft.includes(p)) }), up = aloft.length ? mergeBucket({ ...bucket, parts: aloft }) : null;
      detailTriangles += (dg.index.count + (up?.index.count ?? 0)) / 3;
      let dm;
      if (options.chunked) {
        const cut = (geometry, kind) => [...splitGeometry(geometry, detailCellKey).values()].map((g) => ({ geometry: g, kind, far: DETAIL_FAR, occluder: false }));
        const parts = [...cut(dg, 'building-detail'), ...(up ? cut(up, 'building-aloft') : [])];
        up?.dispose();
        dm = new ChunkedBatch(parts, material, `${material.name}-detail`, { facing: opaqueFront(material) });
      } else {
        dm = new THREE.Mesh(dg.clone(), material);
        dm.name = `${material.name}-detail`;
      }
      dg.dispose();
      asDetail(dm);
      group.add(dm);
      detail.push(dm);
    }
    if (!bucket.parts.length) continue;
    const geometry = merged[near.indexOf(bucket)], sizes = small[near.indexOf(bucket)];
    triangles += geometry.index.count / 3;

    let mesh;
    if (options.chunked) {
      // one instance per cell; the triangles go to the cell of their centroid, so a building on a
      // cell edge is split between two cells, each with its own (correct) box
      const parts = [...splitGeometry(geometry, (x, z, t) => buildingCellKey(x, z) + (sizes?.[t] ?? 0) * SMALL_KEY)].map(([key, g]) => {
        const c = Math.floor(key / SMALL_KEY), s = SMALL[c - 1];
        if (c > SMALL.length) return { geometry: g, kind: STRIP.kind, far: STRIP.far, occluder: false };
        return s ? { geometry: g, kind: `building-${s.flat ? 'flat' : 'small'}-${s.size}`, far: s.far, occluder: false } : { geometry: g, kind: 'building', occluder: true };
      });
      geometry.dispose();
      mesh = new ChunkedBatch(parts, material, material.name, { facing: opaqueFront(material) });
    } else {
      mesh = new THREE.Mesh(geometry, material);
      mesh.name = material.name;
    }
    mesh.frustumCulled = true;
    mesh.matrixAutoUpdate = false; // vertices are already in world space; move `group` if needed
    group.add(mesh);
  }

  // The originals are no longer referenced by anything we return.
  for (const { mesh, material } of sources) {
    mesh.geometry.dispose();
    for (const value of Object.values(material)) {
      if (value && value.isTexture && !keptMaps.has(value)) value.dispose();
    }
    material.dispose();
  }

  return { group, detail, close: null, materials, stats: { sourcePrimitives: sources.length, drawCalls: group.children.length, triangles, detailTriangles } };
}

function asDetail(mesh) {
  mesh.castShadow = false;            // too small to matter, and it would double the shadow pass
  mesh.receiveShadow = true;
  mesh.userData.shadowSeen = true;    // daynight.js enableShadows: leave this choice alone
  mesh.userData.tier = 'detail';
  mesh.frustumCulled = true;
  mesh.matrixAutoUpdate = false;
}

/** The material of a bucket, from plain data that tools/bake_world.mjs can keep (userData.recipe). */
export function makeMaterial(recipe, map, early = false) {
  const { side, transparent, opacity, alphaTest, emissive, emissiveIntensity } = recipe;
  const material = new THREE.MeshLambertMaterial({
    vertexColors: true, // carries each source material's baseColorFactor (linear)
    map, side, transparent, opacity, alphaTest,
  });
  if (emissive) {
    material.emissive.fromArray(emissive);
    material.emissiveIntensity = emissiveIntensity;
  }
  material.name = map ? 'buildings-atlas' : 'buildings-plain';
  material.userData.recipe = recipe;
  patchSurfaceMaterial(material, early); // brick, stone, weathering; keeps lookups inside their atlas band
  return transparent ? material : snowy(material, 'roofs');
}

const opaqueFront = (m) => !m.transparent && m.side === THREE.FrontSide;
const SMALL_KEY = 2 ** 30; // above every cellKey()
const buildingCellKey = (x, z) => cellKey(Math.floor(x / BUILDING_CELL), Math.floor(z / BUILDING_CELL));
const detailCellKey = (x, z) => cellKey(Math.floor(x / DETAIL_CELL), Math.floor(z / DETAIL_CELL));

function isBlended(material) {
  return material.transparent === true || material.opacity < 1;
}

// Everything in a bucket must be drawable with one material once the colour factor has moved into
// the vertices.
function bucketKey(material, textured) {
  const blended = isBlended(material);
  const emissive = material.emissive ? material.emissive.getHex() * (material.emissiveIntensity ?? 1) : 0;
  return [textured ? material.map.uuid : 'plain', blended ? `blend${material.opacity}` : 'opaque', material.alphaTest || 0, material.side, emissive].join('|');
}

function mergeBucket(bucket) {
  let vertexCount = 0;
  let indexCount = 0;
  for (const { mesh } of bucket.parts) {
    const g = mesh.geometry;
    if (!g.attributes.normal) g.computeVertexNormals();
    vertexCount += g.attributes.position.count;
    indexCount += g.index ? g.index.count : g.attributes.position.count;
  }

  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const ranges = []; // which vertices came from which source material
  const uvs = bucket.textured ? new Float32Array(vertexCount * 2) : null;
  const indices = vertexCount > 65535 ? new Uint32Array(indexCount) : new Uint16Array(indexCount);

  const v = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  let vo = 0; // vertex offset
  let io = 0; // index offset

  for (const { mesh, material } of bucket.parts) {
    const g = mesh.geometry;
    const pos = g.attributes.position;
    const nrm = g.attributes.normal;
    const uv = g.attributes.uv;
    const world = mesh.matrixWorld;
    normalMatrix.getNormalMatrix(world);
    const n = pos.count;
    ranges.push([vo, n, material, g.attributes.color]);

    for (let i = 0; i < n; i++) {
      const o = (vo + i) * 3;
      v.fromBufferAttribute(pos, i).applyMatrix4(world);
      positions[o] = v.x;
      positions[o + 1] = v.y;
      positions[o + 2] = v.z;
      v.fromBufferAttribute(nrm, i).applyMatrix3(normalMatrix).normalize();
      normals[o] = v.x;
      normals[o + 1] = v.y;
      normals[o + 2] = v.z;
      if (uvs) {
        uvs[(vo + i) * 2] = uv.getX(i);
        uvs[(vo + i) * 2 + 1] = uv.getY(i);
      }
    }

    // A mirrored transform turns the triangles inside out; swap two corners to keep them facing out.
    const flip = world.determinant() < 0;
    const count = g.index ? g.index.count : n;
    for (let i = 0; i < count; i += 3) {
      const a = g.index ? g.index.getX(i) : i;
      const b = g.index ? g.index.getX(i + 1) : i + 1;
      const c = g.index ? g.index.getX(i + 2) : i + 2;
      indices[io + i] = vo + a;
      indices[io + i + 1] = vo + (flip ? c : b);
      indices[io + i + 2] = vo + (flip ? b : c);
    }

    vo += n;
    io += count;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  if (uvs) geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  addVertexAttributes(geometry, ranges);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Give a geometry every vertex attribute that is worked out from its source materials (and from its
 * position, normal, uv and index, which it must have). ALL THREE TIERS go through here: mergeBucket()
 * for the glb and the detail tier, src/buildings-close.js page by page for the close tier. An
 * attribute added here reaches every building vertex; one added anywhere else does not.
 * @param {THREE.BufferGeometry} geometry
 * @param {Array<[number, number, { name: string, color: THREE.Color }, THREE.BufferAttribute?]>} ranges
 *        [first vertex, count, source material, the source's own vertex colours if it has any]
 */
export function addVertexAttributes(geometry, ranges) {
  // Linear colour, 16 bits a channel: the dark factors (0.008 for the scoreboard black) would
  // band at 8 bits, and floats would double the size for nothing.
  const colors = new Uint16Array(geometry.attributes.position.count * 3);
  for (const [first, count, { color }, own] of ranges) {
    const r = to16(color.r), g = to16(color.g), b = to16(color.b);
    for (let i = 0, o = first * 3; i < count; i++, o += 3) {
      colors[o] = own ? r * own.getX(i) : r;
      colors[o + 1] = own ? g * own.getY(i) : g;
      colors[o + 2] = own ? b * own.getZ(i) : b;
    }
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3, true));
  // what the surface shader needs to know per vertex
  addSurfaceAttributes(geometry, ranges.map(([first, count, material]) => [first, count, surfaceClass(material.name), material.name]));
}

function to16(x) {
  return Math.round(Math.min(1, Math.max(0, x)) * 65535);
}

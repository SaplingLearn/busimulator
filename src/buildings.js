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
// The detail tier: the generator writes small facade pieces (frames, sills, door surrounds,
// railings) as a second mesh node named `detail` over the same materials. Its primitives go into
// buckets of their own, cut into DETAIL_CELL cells, kind 'building-detail': drawn only within the
// far distance the quality setting gives culling.js (TUNABLES.bands['building-detail']), never an
// occluder, receives light and shadow but casts none. Collision ignores that node (collision.js).
// A glb without a detail node loads as before.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ChunkedBatch, splitByCell, splitGeometry, cellKey } from './chunks.js';
import { prepareAtlas, patchAtlasMaterial } from './atlas.js';

const MODEL_URL = '/models/buildings-charles-river.glb';
/** Name of the glb node that holds the detail tier (tools/make_building_models.py write_glb). */
export const DETAIL_NODE = 'detail';
/** Cell size (m) of the detail tier: small, so its distance band is close to the real distance. */
export const DETAIL_CELL = 50;
/** Far distance (m) of the detail tier until the quality setting sets its own (src/main.js). */
export const DETAIL_FAR = 140;

/**
 * @returns {Promise<{ group: THREE.Group, detail: THREE.Object3D[], stats: { sourcePrimitives: number, drawCalls: number, triangles: number, detailTriangles: number } }>}
 */
export async function loadBuildings(url = MODEL_URL) {
  const gltf = await new GLTFLoader().loadAsync(url);
  return mergeBuildings(gltf.scene, { chunked: true });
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

  for (const bucket of buckets.values()) {
    const src = bucket.material;
    const map = bucket.textured ? src.map : null;
    if (map) {
      // band-safe mip chain, sized for the device, trilinear + anisotropic (src/atlas.js)
      if (!keptMaps.has(map)) prepareAtlas(map);
      keptMaps.add(map);
    }
    const blended = isBlended(src);
    const material = new THREE.MeshLambertMaterial({
      vertexColors: true, // carries each source material's baseColorFactor (linear)
      map,
      side: src.side,
      transparent: blended,
      opacity: blended ? src.opacity : 1,
      alphaTest: src.alphaTest,
    });
    if (src.emissive && src.emissive.getHex() !== 0) {
      material.emissive.copy(src.emissive);
      material.emissiveIntensity = src.emissiveIntensity ?? 1;
    }
    material.name = map ? 'buildings-atlas' : 'buildings-plain';
    if (map) patchAtlasMaterial(material); // keep lookups inside their atlas band

    if (bucket.detailParts.length) {
      // the detail tier: same material (same program, same atlas), its own batch and band
      const dg = mergeBucket({ ...bucket, parts: bucket.detailParts });
      detailTriangles += dg.index.count / 3;
      let dm;
      if (options.chunked) {
        const parts = [...splitGeometry(dg, detailCellKey).values()]
          .map((g) => ({ geometry: g, kind: 'building-detail', far: DETAIL_FAR, occluder: false }));
        dm = new ChunkedBatch(parts, material, `${material.name}-detail`);
      } else {
        dm = new THREE.Mesh(dg.clone(), material);
        dm.name = `${material.name}-detail`;
      }
      dg.dispose();
      dm.castShadow = false;            // too small to matter, and it would double the shadow pass
      dm.receiveShadow = true;
      dm.userData.shadowSeen = true;    // daynight.js enableShadows: leave this choice alone
      dm.userData.tier = 'detail';
      dm.frustumCulled = true;
      dm.matrixAutoUpdate = false;
      group.add(dm);
      detail.push(dm);
    }
    if (!bucket.parts.length) continue;
    const geometry = mergeBucket(bucket);
    triangles += geometry.index.count / 3;

    let mesh;
    if (options.chunked) {
      // one instance per cell; the triangles go to the cell of their centroid, so a building on a
      // cell edge is split between two cells, each with its own (correct) box
      const parts = [...splitByCell(geometry).values()].map((g) => ({ geometry: g, kind: 'building', occluder: true }));
      geometry.dispose();
      mesh = new ChunkedBatch(parts, material, material.name);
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

  return { group, detail, stats: { sourcePrimitives: sources.length, drawCalls: group.children.length, triangles, detailTriangles } };
}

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
  // Linear colour, 16 bits a channel: the dark factors (0.008 for the scoreboard black) would
  // band at 8 bits, and floats would double the size for nothing.
  const colors = new Uint16Array(vertexCount * 3);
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
    const col = g.attributes.color;
    const world = mesh.matrixWorld;
    normalMatrix.getNormalMatrix(world);
    const tint = material.color;
    const n = pos.count;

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
      let r = tint.r, gr = tint.g, b = tint.b;
      if (col) {
        r *= col.getX(i);
        gr *= col.getY(i);
        b *= col.getZ(i);
      }
      colors[o] = to16(r);
      colors[o + 1] = to16(gr);
      colors[o + 2] = to16(b);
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
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3, true));
  if (uvs) geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

function to16(x) {
  return Math.round(Math.min(1, Math.max(0, x)) * 65535);
}

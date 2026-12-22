// Spatial chunks for the static world. Shared by the loaders (buildings.js, ground.js,
// transit.js) and read every frame by culling.js.
//
// The static world is cut into square cells of CELL_SIZE metres on one world-aligned grid. Each
// loader puts the pieces of one material into a ChunkedBatch: a THREE.BatchedMesh with one
// geometry (and one instance) per cell and kind. A BatchedMesh draws all its visible instances
// with one multi-draw call, so the draw call count does not grow with the number of cells, while
// three.js and culling.js can switch every cell on and off on its own.
//
// Each instance carries a world box, a distance band [near, far) and a kind. culling.js writes
// the instance's visibility for the camera pass (frustum, distance, occlusion) into chunks.main.
// The shadow pass (onBeforeShadow) ignores the camera's occlusion: something behind a building can
// still throw a shadow into view. It keeps the distance band, tests the boxes against the shadow
// camera, and leaves out a cell whose shadow cannot reach the camera's frustum: neither the box nor
// the box moved along the light down to under the ground comes inside it (within SHADOW_VIEW).
//
// Without culling.js the batch draws everything, frustum-culled per cell by three.js itself.
// No DOM use here: ground.js imports this under node (tools/test_transit.mjs).

import * as THREE from 'three';

/** Cell size in metres. 200 was the best measured trade-off, see the report in culling.js. */
export const CELL_SIZE = 200;

export const cellIndex = (v) => Math.floor(v / CELL_SIZE);
/** Integer key for cell (ix, iz); cells are within +-2^14 of the origin. */
export const cellKey = (ix, iz) => (ix + 16384) * 32768 + (iz + 16384);
export const keyCell = (k) => [Math.floor(k / 32768) - 16384, (k % 32768) - 16384];

/**
 * Split a geometry's triangles into groups by keyOf(centroidX, centroidZ). Works for indexed and
 * non-indexed geometry and any attribute set; triangle order inside a group is kept.
 * @returns {Map<any, THREE.BufferGeometry>}
 */
export function splitGeometry(geometry, keyOf) {
  const pos = geometry.attributes.position;
  const index = geometry.index;
  const triCount = (index ? index.count : pos.count) / 3;
  const vi = (t, k) => (index ? index.getX(t * 3 + k) : t * 3 + k);
  const groups = new Map();
  for (let t = 0; t < triCount; t++) {
    const a = vi(t, 0), b = vi(t, 1), c = vi(t, 2);
    const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3;
    const cz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
    const key = keyOf(cx, cz);
    let list = groups.get(key);
    if (!list) groups.set(key, (list = []));
    list.push(t);
  }
  const names = Object.keys(geometry.attributes);
  const out = new Map();
  const remap = new Int32Array(pos.count).fill(-1);
  for (const [key, tris] of groups) {
    const g = new THREE.BufferGeometry();
    if (index) {
      // compact the vertices this group uses
      const used = [];
      const idx = new Uint32Array(tris.length * 3);
      let n = 0;
      for (const t of tris) {
        for (let k = 0; k < 3; k++) {
          const v = vi(t, k);
          if (remap[v] < 0) { remap[v] = used.length; used.push(v); }
          idx[n++] = remap[v];
        }
      }
      for (const v of used) remap[v] = -1;
      for (const name of names) {
        const src = geometry.attributes[name], size = src.itemSize;
        const arr = new src.array.constructor(used.length * size);
        for (let i = 0; i < used.length; i++) for (let s = 0; s < size; s++) arr[i * size + s] = src.array[used[i] * size + s];
        g.setAttribute(name, new THREE.BufferAttribute(arr, size, src.normalized));
      }
      g.setIndex(new THREE.BufferAttribute(used.length > 65535 ? idx : Uint16Array.from(idx), 1));
    } else {
      for (const name of names) {
        const src = geometry.attributes[name], size = src.itemSize;
        const arr = new src.array.constructor(tris.length * 3 * size);
        let o = 0;
        for (const t of tris) for (let k = 0; k < 3; k++) for (let s = 0; s < size; s++) arr[o++] = src.array[(t * 3 + k) * size + s];
        g.setAttribute(name, new THREE.BufferAttribute(arr, size, src.normalized));
      }
    }
    g.computeBoundingBox();
    g.computeBoundingSphere();
    out.set(key, g);
  }
  return out;
}

/** Group by grid cell of the triangle centroid. */
export const splitByCell = (geometry) => splitGeometry(geometry, (x, z) => cellKey(cellIndex(x), cellIndex(z)));

/**
 * One material, many cells. parts: [{ geometry, kind?, near?, far?, occluder? }], all with the
 * same attributes, all indexed or all not. The geometries are copied and disposed.
 *
 *   chunks.box     Float32Array, 6 per instance: minX minY minZ maxX maxY maxZ (world)
 *   chunks.near/far  distance band (metres, to the nearest point of the box) the instance is drawn in
 *   chunks.kind    string per instance ('ground', 'building', 'tree-trunk', ...), for tunables
 *   chunks.tris    triangles per instance
 *   chunks.main    Uint8Array, 1 = draw in the camera pass (written by culling.js)
 *   chunks.shadow  Uint8Array, 1 = draw in the shadow pass (distance band only)
 */
export class ChunkedBatch extends THREE.BatchedMesh {
  constructor(parts, material, name = '') {
    if (parts.frozen) { // ChunkedBatch.thaw()
      const f = parts.frozen, n = f.chunks.count;
      super(Math.max(1, n + (f.later ?? 0)), f.attributes.position.array.length / f.attributes.position.itemSize, f.index ? f.index.length : 0, material);
      this._thaw(f);
      return;
    }
    parts = parts.filter((p) => p.geometry.attributes.position.count > 0);
    const indexed = parts.length > 0 && parts[0].geometry.index !== null;
    let verts = 0, indices = 0;
    for (const p of parts) {
      verts += p.geometry.attributes.position.count;
      indices += indexed ? p.geometry.index.count : p.geometry.attributes.position.count;
    }
    super(Math.max(1, parts.length), Math.max(3, verts), indexed ? Math.max(3, indices) : 0, material);
    this.name = name;
    const n = parts.length;
    const chunks = {
      count: n,
      box: new Float32Array(n * 6),
      near: new Float32Array(n),
      far: new Float32Array(n),
      kind: [],
      occluder: new Uint8Array(n),
      tris: new Uint32Array(n),
      cellX: new Int32Array(n),     // grid cell of each part (painter order, see orderBackToFront)
      cellZ: new Int32Array(n),
      outside: new Uint8Array(n),   // 1: not a grid cell (drawn first in painter order)
      // SUB x SUB tight boxes per part (triangles filed by centroid; empty ones have min > max),
      // for the occlusion test: a part is hidden when every one of its sub-boxes is
      sub: new Float32Array(n * SUB * SUB * 6),
      main: new Uint8Array(n).fill(1),
      shadow: new Uint8Array(n).fill(1),
      managed: false, // set by culling.js once it writes `main` every frame
      camera: null,   // the camera `main` is for
    };
    parts.forEach((p, i) => {
      const g = p.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      const b = g.boundingBox;
      chunks.box.set([b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z], i * 6);
      chunks.near[i] = p.near ?? 0;
      chunks.far[i] = p.far ?? Infinity;
      chunks.kind.push(p.kind ?? name);
      chunks.occluder[i] = p.occluder ? 1 : 0;
      if (p.cell) { chunks.cellX[i] = p.cell[0]; chunks.cellZ[i] = p.cell[1]; } else chunks.outside[i] = 1;
      chunks.tris[i] = (indexed ? g.index.count : g.attributes.position.count) / 3;
      subBoxes(g, b, chunks.sub, i * SUB * SUB * 6);
      const gid = this.addGeometry(g);
      this.addInstance(gid);
      // without culling.js: the near band of every LOD pair, everything else
      chunks.main[i] = chunks.shadow[i] = chunks.near[i] > 0 ? 0 : 1;
      g.dispose();
    });
    this._setChunks(chunks);
  }

  _setChunks(chunks) {
    const n = chunks.count;
    this.sortObjects = false; // fixed order: deterministic, no per-frame sort (and ground.js needs it)
    this.perObjectFrustumCulled = true;
    this.matrixAutoUpdate = false;
    this.chunks = chunks;
    // instance k draws part order[k]; parts are drawn in instance order (sortObjects is off)
    this.order = new Int32Array(n);
    for (let i = 0; i < n; i++) this.order[i] = i;
    this._orderKey = new Int32Array(n);
    this._orderCell = null;
  }

  /**
   * Everything the constructor worked out, as plain data: tools/bake_world.mjs does it at build time
   * and thaw() makes the batch again without touching a vertex.
   */
  freeze() {
    const { managed, camera, ...chunks } = this.chunks;
    const attributes = {};
    for (const [k, a] of Object.entries(this.geometry.attributes)) attributes[k] = { array: a.array, itemSize: a.itemSize, normalized: a.normalized };
    const info = this._geometryInfo;
    return {
      name: this.name, attributes, index: this.geometry.index?.array ?? null, chunks,
      verts: Uint32Array.from(info, (g) => g.vertexCount), indices: Uint32Array.from(info, (g) => Math.max(0, g.indexCount)),
    };
  }
  /** A frozen batch in two: the parts for which first(box) holds, and the others. */
  static split(f, first) {
    const n = f.chunks.count, bx = f.chunks.box, ids = [[], []];
    for (let i = 0; i < n; i++) ids[first(bx.subarray(i * 6, i * 6 + 6)) ? 0 : 1].push(i);
    const v0 = [0], x0 = [0];
    for (let i = 0; i < n; i++) { v0.push(v0[i] + f.verts[i]); x0.push(x0[i] + f.indices[i]); }
    const pick = (list, a, at) => { // the pieces [at[i], at[i + 1]) of a
      const out = new a.constructor(list.reduce((s, i) => s + at(i + 1) - at(i), 0));
      let o = 0;
      for (const i of list) { out.set(a.subarray(at(i), at(i + 1)), o); o += at(i + 1) - at(i); }
      return out;
    };
    return ids.map((list) => {
      const chunks = { count: list.length };
      for (const [k, a] of Object.entries(f.chunks)) if (k !== 'count') chunks[k] = Array.isArray(a) ? list.map((i) => a[i]) : pick(list, a, (i) => i * (a.length / n));
      const attributes = {};
      for (const [k, a] of Object.entries(f.attributes)) attributes[k] = { ...a, array: pick(list, a.array, (i) => v0[i] * a.itemSize) };
      const index = f.index && pick(list, f.index, (i) => x0[i]);
      for (let k = 0, o = 0, v = 0; index && k < list.length; v += f.verts[list[k]], k++) for (let e = o + f.indices[list[k]]; o < e; o++) index[o] += v - v0[list[k]];
      return { name: f.name, attributes, index, chunks, verts: pick(list, f.verts, (i) => i), indices: pick(list, f.indices, (i) => i) };
    });
  }
  static thaw(frozen, material) { return new ChunkedBatch({ frozen }, material); }
  _thaw(f) {
    this.name = f.name;
    const g = this.geometry;
    for (const [k, a] of Object.entries(f.attributes)) g.setAttribute(k, new THREE.BufferAttribute(a.array, a.itemSize, a.normalized));
    if (f.index) g.setIndex(new THREE.BufferAttribute(f.index, 1));
    this._geometryInitialized = true;
    this._addFrozen(f);
    this._setChunks({ ...f.chunks, managed: false, camera: null });
  }
  /**
   * More cells for a thawed batch that was given room for them (f.later): copied behind what is there,
   * only that is sent to the graphics card, and it stays one draw call. Tell culling.js (refresh()).
   */
  grow(f) {
    const g = this.geometry, put = (attribute, array, at) => {
      attribute.array.set(array, at);
      attribute.addUpdateRange(at, array.length);
      attribute.needsUpdate = true;
    };
    for (const [k, a] of Object.entries(f.attributes)) put(g.attributes[k], a.array, this._nextVertexStart * a.itemSize);
    if (f.index) put(g.index, f.index, this._nextIndexStart);
    this._addFrozen(f);
    const was = this.chunks, all = { count: was.count + f.chunks.count, managed: false, camera: null };
    for (const [k, v] of Object.entries(f.chunks)) {
      if (k === 'count') continue;
      if (Array.isArray(v)) { all[k] = was[k].concat(v); continue; }
      all[k] = new v.constructor(was[k].length + v.length);
      all[k].set(was[k]); all[k].set(v, was[k].length);
    }
    this.boundingBox = this.boundingSphere = null;
    this._casts = undefined;
    this._setChunks(all);
  }
  _addFrozen(f) {
    const n = f.chunks.count, bx = f.chunks.box, first = this._geometryCount;
    let v = this._nextVertexStart, x = this._nextIndexStart;
    for (let i = 0, o = 0; i < n; i++, o += 6) {
      const box = new THREE.Box3(new THREE.Vector3(bx[o], bx[o + 1], bx[o + 2]), new THREE.Vector3(bx[o + 3], bx[o + 4], bx[o + 5]));
      this._geometryInfo.push({
        vertexStart: v, vertexCount: f.verts[i], reservedVertexCount: f.verts[i],
        indexStart: f.index ? x : -1, indexCount: f.index ? f.indices[i] : -1, reservedIndexCount: f.index ? f.indices[i] : -1,
        start: f.index ? x : v, count: f.index ? f.indices[i] : f.verts[i],
        boundingBox: box, boundingSphere: box.getBoundingSphere(new THREE.Sphere()), active: true, // the box's own sphere: a little larger
      });
      v += f.verts[i]; x += f.indices[i];
      this._geometryCount++;
      this.addInstance(first + i);
    }
    this._nextVertexStart = v; this._nextIndexStart = x;
  }

  _setChunks(chunks) {
    const n = chunks.count;
    this.sortObjects = false; // fixed order: deterministic, no per-frame sort (and ground.js needs it)
    this.perObjectFrustumCulled = true;
    this.matrixAutoUpdate = false;
    this.chunks = chunks;
    // instance k draws part order[k]; parts are drawn in instance order (sortObjects is off)
    this.order = new Int32Array(n);
    for (let i = 0; i < n; i++) this.order[i] = i;
    this._orderKey = new Int32Array(n);
    this._orderCell = null;
  }

  /**
   * Everything the constructor worked out, as plain data: tools/bake_world.mjs does it at build time
   * and thaw() makes the batch again without touching a vertex.
   */
  freeze() {
    const { managed, camera, ...chunks } = this.chunks;
    const attributes = {};
    for (const [k, a] of Object.entries(this.geometry.attributes)) attributes[k] = { array: a.array, itemSize: a.itemSize, normalized: a.normalized };
    const info = this._geometryInfo;
    return {
      name: this.name, attributes, index: this.geometry.index?.array ?? null, chunks,
      verts: Uint32Array.from(info, (g) => g.vertexCount), indices: Uint32Array.from(info, (g) => Math.max(0, g.indexCount)),
    };
  }
  /** A frozen batch in two: the parts for which first(box) holds, and the others. */
  static split(f, first) {
    const n = f.chunks.count, bx = f.chunks.box, ids = [[], []];
    for (let i = 0; i < n; i++) ids[first(bx.subarray(i * 6, i * 6 + 6)) ? 0 : 1].push(i);
    const v0 = [0], x0 = [0];
    for (let i = 0; i < n; i++) { v0.push(v0[i] + f.verts[i]); x0.push(x0[i] + f.indices[i]); }
    const pick = (list, a, at) => { // the pieces [at[i], at[i + 1]) of a
      const out = new a.constructor(list.reduce((s, i) => s + at(i + 1) - at(i), 0));
      let o = 0;
      for (const i of list) { out.set(a.subarray(at(i), at(i + 1)), o); o += at(i + 1) - at(i); }
      return out;
    };
    return ids.map((list) => {
      const chunks = { count: list.length };
      for (const [k, a] of Object.entries(f.chunks)) if (k !== 'count') chunks[k] = Array.isArray(a) ? list.map((i) => a[i]) : pick(list, a, (i) => i * (a.length / n));
      const attributes = {};
      for (const [k, a] of Object.entries(f.attributes)) attributes[k] = { ...a, array: pick(list, a.array, (i) => v0[i] * a.itemSize) };
      const index = f.index && pick(list, f.index, (i) => x0[i]);
      for (let k = 0, o = 0, v = 0; index && k < list.length; v += f.verts[list[k]], k++) for (let e = o + f.indices[list[k]]; o < e; o++) index[o] += v - v0[list[k]];
      return { name: f.name, attributes, index, chunks, verts: pick(list, f.verts, (i) => i), indices: pick(list, f.indices, (i) => i) };
    });
  }
  static thaw(frozen, material) { return new ChunkedBatch({ frozen }, material); }
  _thaw(f) {
    this.name = f.name;
    const g = this.geometry, n = f.chunks.count, bx = f.chunks.box;
    for (const [k, a] of Object.entries(f.attributes)) g.setAttribute(k, new THREE.BufferAttribute(a.array, a.itemSize, a.normalized));
    if (f.index) g.setIndex(new THREE.BufferAttribute(f.index, 1));
    this._geometryInitialized = true;
    let v = 0, x = 0;
    for (let i = 0, o = 0; i < n; i++, o += 6) {
      const box = new THREE.Box3(new THREE.Vector3(bx[o], bx[o + 1], bx[o + 2]), new THREE.Vector3(bx[o + 3], bx[o + 4], bx[o + 5]));
      this._geometryInfo.push({
        vertexStart: v, vertexCount: f.verts[i], reservedVertexCount: f.verts[i],
        indexStart: f.index ? x : -1, indexCount: f.index ? f.indices[i] : -1, reservedIndexCount: f.index ? f.indices[i] : -1,
        start: f.index ? x : v, count: f.index ? f.indices[i] : f.verts[i],
        boundingBox: box, boundingSphere: box.getBoundingSphere(new THREE.Sphere()), active: true, // the box's own sphere: a little larger
      });
      v += f.verts[i]; x += f.indices[i];
      this._geometryCount++;
      this.addInstance(i);
    }
    this._nextVertexStart = v; this._nextIndexStart = x;
    this._setChunks({ ...f.chunks, managed: false, camera: null });
  }

  /**
   * Painter order for layered flat geometry (ground.js): the cells of one layer stack sit at
   * slightly different heights, so where two cells meet, a raised layer of the nearer cell can
   * cover a lower layer of the farther cell by a pixel or two on screen. Drawing the cells far to
   * near (by grid steps from the camera's cell) always lets the nearer cell win, like the single
   * mesh did. Only reorders when the camera changes cell. No allocation.
   */
  orderBackToFront(camX, camZ) {
    const cx = Math.floor(camX / CELL_SIZE), cz = Math.floor(camZ / CELL_SIZE);
    const cellId = cx * 65536 + cz;
    if (this._orderCell === cellId) return;
    this._orderCell = cellId;
    const c = this.chunks, key = this._orderKey, order = this.order, n = c.count;
    for (let i = 0; i < n; i++) key[i] = c.outside[i] ? 1 << 30 : Math.abs(c.cellX[i] - cx) + Math.abs(c.cellZ[i] - cz);
    // insertion sort, largest key first (n is a few hundred at most, and nearly sorted frame to frame)
    for (let i = 1; i < n; i++) {
      const v = order[i], k = key[v];
      let j = i - 1;
      while (j >= 0 && key[order[j]] < k) { order[j + 1] = order[j]; j--; }
      order[j + 1] = v;
    }
    for (let i = 0; i < n; i++) this.setGeometryIdAt(i, order[i]);
  }

  _applyMask(mask) {
    const info = this._instanceInfo, order = this.order;
    for (let i = 0, n = info.length; i < n; i++) info[i].visible = mask[order[i]] === 1;
    this._visibilityChanged = true;
  }

  /** chunks.shadow, less the cells that cannot matter to this light and this view. No allocation. */
  _shadowMask(camera, shadowCamera) {
    const c = this.chunks, bx = c.box, out = this._casts ??= new Uint8Array(c.count);
    planesOf(shadowCamera, lightPlanes, Infinity);
    planesOf(camera, viewPlanes, SHADOW_VIEW + 3 * Math.max(0, camera.matrixWorld.elements[13]));
    const e = shadowCamera.matrixWorld.elements; // the light shines along its -z axis
    const L = Math.hypot(e[8], e[9], e[10]) || 1, dx = -e[8] / L, dy = -e[9] / L, dz = -e[10] / L;
    for (let i = 0, o = 0; i < c.count; i++, o += 6) {
      out[i] = 0;
      if (!c.shadow[i] || !boxReaches(lightPlanes, bx, o, 0, 0, 0)) continue;
      const t = (bx[o + 4] + SHADOW_FLOOR) / Math.max(0.01, -dy); // metres along the light to the floor
      if (boxReaches(viewPlanes, bx, o, dx * t, dy * t, dz * t)) out[i] = 1;
    }
    return out;
  }

  onBeforeRender(renderer, scene, camera, geometry, material, group) {
    const c = this.chunks;
    // culling.js did the frustum test (with boxes, tighter than three's spheres) for this camera
    this.perObjectFrustumCulled = !c.managed || camera !== c.camera;
    this._applyMask(c.managed && camera === c.camera ? c.main : c.shadow);
    super.onBeforeRender(renderer, scene, camera, geometry, material, group);
  }

  onBeforeShadow(renderer, object, camera, shadowCamera, geometry, depthMaterial, group) {
    this.perObjectFrustumCulled = false; // done here, by box (three's per-object test is by sphere)
    this._applyMask(this._shadowMask(camera, shadowCamera));
    super.onBeforeShadow(renderer, object, camera, shadowCamera, geometry, depthMaterial, group);
  }
}

const SHADOW_FLOOR = 15; // metres below the ground: nothing lower receives a shadow
const PCF_MARGIN = 2;    // metres round the view, for the shadow filter's neighbouring texels
// Shadows are kept this far (metres) in front of the camera, more from a height. With the sun low a
// street of buildings up to a kilometre away throws shadows into the map (70,000 triangles at the
// bridge at 18:00) that nobody can make out: 20 of 230,000 pixels changed, by a shade.
const SHADOW_VIEW = 400;
const lightPlanes = new Float64Array(28), viewPlanes = new Float64Array(28);
const planeMatrix = new THREE.Matrix4(), planeFrustum = new THREE.Frustum();

/** The frustum planes of a camera, world space, as nx ny nz d, and a seventh: no further than `far`. */
function planesOf(camera, out, far) {
  const m = camera.matrixWorld.elements; // the camera looks along -z
  out[24] = m[8]; out[25] = m[9]; out[26] = m[10];
  out[27] = Math.min(far, 1e6) - m[8] * m[12] - m[9] * m[13] - m[10] * m[14];
  planeFrustum.setFromProjectionMatrix(planeMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
  for (let p = 0; p < 6; p++) {
    const { normal, constant } = planeFrustum.planes[p];
    out[p * 4] = normal.x; out[p * 4 + 1] = normal.y; out[p * 4 + 2] = normal.z; out[p * 4 + 3] = constant;
  }
}

/** Is any of the box (6 numbers at bx[o]), swept along (mx, my, mz), inside every plane? (Or near it: conservative.) */
function boxReaches(planes, bx, o, mx, my, mz) {
  for (let p = 0; p < planes.length; p += 4) {
    const nx = planes[p], ny = planes[p + 1], nz = planes[p + 2];
    const d = nx * bx[nx > 0 ? o + 3 : o] + ny * bx[ny > 0 ? o + 4 : o + 1] + nz * bx[nz > 0 ? o + 5 : o + 2] + planes[p + 3];
    if (d + Math.max(0, nx * mx + ny * my + nz * mz) < -PCF_MARGIN) return false;
  }
  return true;
}

/** Sub-boxes per part for the occlusion test (see ChunkedBatch chunks.sub). */
export const SUB = 4;

function subBoxes(g, b, out, o) {
  for (let k = 0; k < SUB * SUB; k++) out.set([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], o + k * 6);
  const pos = g.attributes.position, index = g.index;
  const tri = (index ? index.count : pos.count) / 3;
  const sx = (b.max.x - b.min.x) / SUB || 1, sz = (b.max.z - b.min.z) / SUB || 1;
  for (let t = 0; t < tri; t++) {
    const a = index ? index.getX(t * 3) : t * 3, c = index ? index.getX(t * 3 + 1) : t * 3 + 1, d = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    const mx = (pos.getX(a) + pos.getX(c) + pos.getX(d)) / 3, mz = (pos.getZ(a) + pos.getZ(c) + pos.getZ(d)) / 3;
    const ix = Math.min(SUB - 1, Math.max(0, Math.floor((mx - b.min.x) / sx)));
    const iz = Math.min(SUB - 1, Math.max(0, Math.floor((mz - b.min.z) / sz)));
    const q = o + (iz * SUB + ix) * 6;
    for (const v of [a, c, d]) {
      const x = pos.getX(v), y = pos.getY(v), z = pos.getZ(v);
      if (x < out[q]) out[q] = x;
      if (y < out[q + 1]) out[q + 1] = y;
      if (z < out[q + 2]) out[q + 2] = z;
      if (x > out[q + 3]) out[q + 3] = x;
      if (y > out[q + 4]) out[q + 4] = y;
      if (z > out[q + 5]) out[q + 5] = z;
    }
  }
}

/** Every ChunkedBatch under the given roots, and anything else that keeps a table of cells for
 *  culling.js in `chunks` (isCellTable: the buildings' close tier, src/buildings-close.js). */
export function findChunkedBatches(...roots) {
  const out = [];
  for (const r of roots) r?.traverse((o) => { if (o instanceof ChunkedBatch || o.isCellTable) out.push(o); });
  return out;
}

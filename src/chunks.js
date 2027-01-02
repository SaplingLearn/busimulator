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
import { atOnce, baked, inSteps } from './baked.js';
import { MOST_RUNS, orderTriangles, packFacing, visibleRuns } from './facing.js';
import { sameForAll } from './multi-draw.js';
import { SMALL_PARTS, lean } from './lean.js';
import { FacedBatch, orderSteps } from './faced-batch.js';
import { free, freeAll, memory } from './memory.js';

/** Cell size in metres. 200 was the best measured trade-off, see the report in culling.js. */
export const CELL_SIZE = 200;

export const cellIndex = (v, size = CELL_SIZE) => Math.floor(v / size);
/** Integer key for cell (ix, iz); cells are within +-2^14 of the origin. */
export const cellKey = (ix, iz) => (ix + 16384) * 32768 + (iz + 16384);
export const keyCell = (k) => [Math.floor(k / 32768) - 16384, (k % 32768) - 16384];

/**
 * Split a geometry's triangles into groups by keyOf(centroidX, centroidZ, triangle). Works for indexed and
 * non-indexed geometry and any attribute set; triangle order inside a group is kept.
 * @returns {Map<any, THREE.BufferGeometry>}
 */
export const splitGeometry = (geometry, keyOf) => atOnce(splitSteps(geometry, keyOf));
/** The same, for inSteps() (src/baked.js). */
export function* splitSteps(geometry, keyOf) {
  const pos = geometry.attributes.position;
  const index = geometry.index;
  const triCount = (index ? index.count : pos.count) / 3;
  const vi = (t, k) => (index ? index.getX(t * 3 + k) : t * 3 + k);
  const groups = new Map();
  const file = (from, to) => { // (a function of its own: a loop inside a generator runs slower)
    for (let t = from; t < to; t++) {
      const a = vi(t, 0), b = vi(t, 1), c = vi(t, 2);
      const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3;
      const cz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
      const key = keyOf(cx, cz, t);
      let list = groups.get(key);
      if (!list) groups.set(key, (list = []));
      list.push(t);
    }
  };
  for (let t = 0; t < triCount; t += AT_ONCE) { file(t, Math.min(triCount, t + AT_ONCE)); yield; }
  const names = Object.keys(geometry.attributes);
  const out = new Map();
  const remap = new Int32Array(pos.count).fill(-1);
  const cut = (key, tris) => {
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
  };
  for (const [key, tris] of groups) { cut(key, tris); yield; }
  return out;
}
const AT_ONCE = 8192; // triangles or corners between two pauses: a millisecond

/** Group by grid cell of the triangle centroid. */
export const splitByCell = (geometry) => splitGeometry(geometry, (x, z) => cellKey(cellIndex(x), cellIndex(z)));

/**
 * One material, many cells. parts: [{ geometry, kind?, near?, far?, occluder?, noShadow?, onlyShadow? }], all with the
 * same attributes, all indexed or all not. The geometries are copied and disposed.
 * facing: put each part's triangles in order of the direction they face and draw only those that can show
 * their front (src/facing.js). For opaque geometry that does not move; nothing looks different by it.
 *
 *   chunks.box     Float32Array, 6 per instance: minX minY minZ maxX maxY maxZ (world)
 *   chunks.near/far  distance band (metres, to the nearest point of the box) the instance is drawn in
 *   chunks.kind    string per instance ('ground', 'building', 'tree-trunk', ...), for tunables
 *   chunks.tris    triangles per instance
 *   chunks.main    Uint8Array, 1 = draw in the camera pass (written by culling.js)
 *   chunks.shadow  Uint8Array, 1 = draw in the shadow pass (distance band only)
 *   chunks.facing  packFacing()'s tables, or null
 */
/**
 * Normals and colours made here come as floats; as 16-bit numbers (what the buildings' files hold) they take half the
 * memory, here and on the graphics card, and are exact to 1/32,000. null: leave it as it is (a colour above 1).
 */
function slim(name, { array: a, itemSize }) { const r = slimming(name, a, itemSize); return r && atOnce(r); }
function slimming(name, a, itemSize) { return a instanceof Float32Array && itemSize === 3 && (name === 'normal' || name === 'color') ? slimSteps(name, a) : null; }
function* slimSteps(name, a) {
  const n = a.length / 3, normal = name === 'normal', size = normal ? 4 : 3, b = normal ? new Int16Array(n * 4) : new Uint16Array(a.length); // a normal's 4th is padding
  for (let v = 0; v < n;) {
    const e = Math.min(n, v + 60_000);
    if (normal) for (; v < e; v++) { const i = v * 4, o = v * 3; b[i] = Math.round(a[o] * 32767); b[i + 1] = Math.round(a[o + 1] * 32767); b[i + 2] = Math.round(a[o + 2] * 32767); }
    else { for (let i = v * 3; i < e * 3; i++) { if (!(a[i] >= 0 && a[i] <= 1)) return null; b[i] = Math.round(a[i] * 65535); } v = e; }
    yield;
  }
  return new THREE.BufferAttribute(b, size, true);
}

/** What ChunkedBatch._thaw() would do to every corner and triangle, done to the frozen batch itself: it finds nothing left to do then. */
function* easeThaw(f) {
  for (const [k, a] of Object.entries(f.attributes)) { const r = slimming(k, a.array, a.itemSize), b = r && (yield* r); if (b) f.attributes[k] = { array: b.array, itemSize: b.itemSize, normalized: b.normalized }; }
  const group = f.chunks.facing?.group;
  if (group) {
    for (let i = 0, x = 0, done = 0; i < f.chunks.count; i++) {
      orderTriangles(f.index, x, 3, group, x / 3, f.indices[i] / 3);
      x += f.indices[i];
      if (x - done > AT_ONCE * 3) { done = x; yield; }
    }
    f.chunks.facing.group = null;
  }
  return f;
}

/**
 * A corner that the triangle before has as well, exactly, is kept once (the two halves of a quad: four corners and an index
 * instead of six). A third fewer corners to keep, to send and to work out, for the same picture. The geometry given is disposed.
 */
export const pairs = (g) => atOnce(pairSteps(g));
/** The same, for inSteps() (src/baked.js). */
export function* pairSteps(g) {
  if (g.index) return g;
  const list = Object.values(g.attributes), n = g.attributes.position.count, index = new Uint32Array(n), from = new Uint32Array(n);
  const P = g.attributes.position.array, kp = g.attributes.position.itemSize; // looked at first: nearly every pair already differs there
  const same = (i, j) => { if (P[i * kp + 1] !== P[j * kp + 1]) return false; for (const { array: a, itemSize: k } of list) for (let c = 0; c < k; c++) if (a[i * k + c] !== a[j * k + c]) return false; return true; };
  let m = 0;
  const join = (first, end) => {
    for (let i = first; i < end; i += 3) {
      for (let k = i; k < i + 3; k++) {
        let at = -1; const x = P[k * kp];
        for (let j = i ? i - 3 : 0; at < 0 && j < i; j++) if (x === P[j * kp] && same(k, j)) at = index[j];
        if (at < 0) { at = m; from[m++] = k; }
        index[k] = at;
      }
    }
  };
  for (let i = 0; i < n; i += AT_ONCE * 3) { join(i, Math.min(n, i + AT_ONCE * 3)); yield; }
  const out = new THREE.BufferGeometry();
  for (const [name, { array: a, itemSize: k, normalized }] of Object.entries(g.attributes)) {
    const b = new a.constructor(m * k);
    if (k === 3) for (let i = 0, o = 0; i < m; i++, o += 3) { const s = from[i] * 3; b[o] = a[s]; b[o + 1] = a[s + 1]; b[o + 2] = a[s + 2]; }
    else for (let i = 0, o = 0; i < m; i++) for (let c = 0, s = from[i] * k; c < k; c++) b[o++] = a[s + c];
    out.setAttribute(name, new THREE.BufferAttribute(b, k, normalized));
    yield;
  }
  out.setIndex(new THREE.BufferAttribute(index, 1));
  g.dispose();
  return out;
}

export class ChunkedBatch extends FacedBatch {
  constructor(parts, material, name = '', { facing = false, small = false, weld = false, cell = CELL_SIZE, later = false } = {}) { // cell: the grid that parts[].cell counts in; weld: pairs() for parts without an index; small: slim() its normals and colours (not for a batch that will freeze())
    if (parts.frozen) { // ChunkedBatch.thaw()
      const f = parts.frozen, n = f.chunks.count;
      super(Math.max(1, n), f.attributes.position.array.length / f.attributes.position.itemSize, f.index ? f.index.length : 0, material);
      this._thaw(f);
      return;
    }
    parts = parts.filter((p) => p.geometry.attributes.position.count > 0);
    if (weld) parts = parts.map((p) => ({ ...p, geometry: pairs(p.geometry) }));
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
      count: n, size: cell,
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
      noShadow: new Uint8Array(n),  // 1: lies flat on the ground, never drawn into the shadow map
      onlyShadow: new Uint8Array(n), // 1: drawn into the shadow map alone
      facing: null,
      managed: false, // set by culling.js once it writes `main` every frame
      bands: 0,       // and counted up by it whenever `shadow` has changed
      camera: null,   // the camera `main` is for
    };
    const sorted = [];
    const put = function* (p, i) {
      const g = p.geometry;
      if (facing) sorted.push(yield* orderSteps(g));
      if (!g.boundingBox) g.computeBoundingBox();
      const b = g.boundingBox;
      chunks.box.set([b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z], i * 6);
      chunks.near[i] = p.near ?? 0;
      chunks.far[i] = p.far ?? Infinity;
      chunks.kind.push(p.kind ?? name);
      chunks.occluder[i] = p.occluder ? 1 : 0;
      chunks.noShadow[i] = p.noShadow ? 1 : 0;
      chunks.onlyShadow[i] = p.onlyShadow ? 1 : 0;
      if (p.cell) { chunks.cellX[i] = p.cell[0]; chunks.cellZ[i] = p.cell[1]; } else chunks.outside[i] = 1;
      chunks.tris[i] = (indexed ? g.index.count : g.attributes.position.count) / 3;
      yield* subBoxes(g, b, chunks.sub, i * SUB * SUB * 6);
      const gid = this.addGeometry(g);
      { const info = this._geometryInfo[gid]; info.boundingBox = b; info.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); } // (known already; the box's own sphere is a little larger)
      this.addInstance(gid);
      // without culling.js: the near band of every LOD pair, everything else
      chunks.main[i] = chunks.shadow[i] = chunks.near[i] > 0 ? 0 : 1;
      g.dispose(); if (later) { if (p.own) freeAll(g); p.geometry = null; }
    }.bind(this);
    const steps = function* () {
      for (let i = 0; i < n; i++) { yield* put(parts[i], i); yield; }
      if (facing) {
        chunks.facing = packFacing(sorted);
        // indexed: freeze() needs them, a mesh is stored smallest in the order it was made in
        if (indexed) { const all = new Uint8Array(indices / 3); let o = 0; for (const f of sorted) { all.set(f.group, o); o += f.group.length; } chunks.facing.group = all; }
      }
      if (small) for (const [k, a] of Object.entries(this.geometry.attributes)) { const r = slimming(k, a.array, a.itemSize), b = r && (yield* r); if (b) { this.geometry.setAttribute(k, b); free(a.array); } }
      this._setChunks(chunks);
    }.call(this);
    if (later) this._steps = steps; else atOnce(steps);
  }

  /**
   * The same batch as `new`, put together a part at a time with pauses: `await ChunkedBatch.make(parts, material, name, options)`.
   * parts[].geometry may be a function that makes it, and each part's geometry is let go as soon as it is in the batch (the
   * parts given have none afterwards): the whole of a large batch never stands in memory three times.
   */
  static make(parts, material, name, options) { return inSteps(ChunkedBatch.makeSteps(parts, material, name, options)); }
  /** The same as a generator, for inSteps() (src/baked.js). */
  static* makeSteps(parts, material, name, { weld = false, ...options } = {}) {
    for (const p of parts) {
      const own = typeof p.geometry === 'function', g = own ? p.geometry() : p.geometry;
      if (own) yield;
      const w = weld ? yield* pairSteps(g) : g;
      p.geometry = w; p.own = own || w !== g; if (own && w !== g) freeAll(g);
      yield;
    }
    const batch = new ChunkedBatch(parts, material, name, { ...options, later: true });
    yield* batch._steps; batch._steps = null;
    return batch;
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
    this.useFacing(chunks.facing);
    // for _list(): where each part stands in the buffer
    this._runs ??= new Int32Array(2);
    this._live = new Int32Array(n); this._liveCount = 0; this._liveOf = -1;
    this._kept = [null, null];
    this._first = Uint32Array.from(this._geometryInfo, (g) => g.start); this._size = Uint32Array.from(this._geometryInfo, (g) => g.count);
    this._indirectTexture.needsUpdate = true; // once: every matrix is the identity, so it does not matter which one a part takes
    sameForAll.set(this._multiDrawCounts, this.geometry);
  }

  /**
   * Everything the constructor worked out, as plain data: tools/bake_world.mjs does it at build time
   * and thaw() makes the batch again without touching a vertex.
   */
  freeze() {
    const { managed, bands, camera, ...chunks } = this.chunks;
    const attributes = {};
    for (const [k, a] of Object.entries(this.geometry.attributes)) attributes[k] = { array: a.array, itemSize: a.itemSize, normalized: a.normalized };
    const info = this._geometryInfo;
    let index = this.geometry.index?.array ?? null;
    if (chunks.facing?.group) { index = index.slice(); for (const g of info) orderTriangles(index, g.indexStart, 3, chunks.facing.group, g.indexStart / 3, g.indexCount / 3, true); }
    return {
      name: this.name, attributes, index, chunks,
      verts: Uint32Array.from(info, (g) => g.vertexCount), indices: Uint32Array.from(info, (g) => Math.max(0, g.indexCount)),
    };
  }
  static thaw(frozen, material) { return new ChunkedBatch({ frozen }, material); }
  /** The same with pauses: what goes through every corner and triangle is done ahead, a piece at a time. */
  static thawing(frozen, material) { return inSteps(ChunkedBatch.thawSteps(frozen, material)); }
  static* thawSteps(frozen, material) { return ChunkedBatch.thaw(yield* easeThaw(frozen), material); }
  _thaw(f) {
    this.name = f.name;
    const g = this.geometry, n = f.chunks.count, bx = f.chunks.box;
    for (const [k, a] of Object.entries(f.attributes)) { const b = slim(k, a); g.setAttribute(k, b ?? new THREE.BufferAttribute(a.array, a.itemSize, a.normalized)); if (b && memory.room !== 'full') free(a.array); } // (a baked value has one owner)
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
    const facing = f.chunks.facing;
    if (facing?.group) { for (const p of this._geometryInfo) orderTriangles(f.index, p.indexStart, 3, facing.group, p.indexStart / 3, p.indexCount / 3); facing.group = null; }
    this._setChunks({ noShadow: new Uint8Array(n), onlyShadow: new Uint8Array(n), facing: null, ...f.chunks, managed: false, bands: 0, camera: null });
  }

  /**
   * Painter order for layered flat geometry (ground.js): the cells of one layer stack sit at
   * slightly different heights, so where two cells meet, a raised layer of the nearer cell can
   * cover a lower layer of the farther cell by a pixel or two on screen. Drawing the cells far to
   * near (by grid steps from the camera's cell) always lets the nearer cell win, like the single
   * mesh did. Only reorders when the camera changes cell. No allocation.
   */
  orderBackToFront(camX, camZ) {
    const size = this.chunks.size ?? CELL_SIZE, cx = Math.floor(camX / size), cz = Math.floor(camZ / size);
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
    this._liveOf = -1;
  }

  _applyMask(mask) {
    const info = this._instanceInfo, order = this.order;
    for (let i = 0, n = info.length; i < n; i++) info[i].visible = mask[order[i]] === 1;
    this._visibilityChanged = true;
  }

  /** Part i stands elsewhere in the buffers now (the first of its indices, or of its corners where there are none), or is not there: -1 (src/stow.js). */
  moveTo(i, start) {
    const g = this._geometryInfo[i]; this._first[i] = start < 0 ? ABSENT : start;
    g.start = Math.max(0, start); g.count = start < 0 ? 0 : this._size[i];
  }

  /** The instances whose part is inside its distance band, in order: of 15,000 parts a few hundred, and the same ones for many frames. */
  _inBand() {
    const c = this.chunks, live = this._live, of = c.managed ? c.bands : -2;
    if (of === this._liveOf && of >= 0) return this._liveCount;
    let o = 0;
    for (let k = 0, order = this.order, n = c.count; k < n; k++) if (c.shadow[order[k]] === 1) live[o++] = k;
    this._liveOf = of; this._casts?.fill(0);
    return this._liveCount = o;
  }

  /** chunks.shadow, less the cells that cannot matter to this light and this view. No allocation. */
  _shadowMask(camera, shadowCamera) {
    const c = this.chunks, bx = c.box, out = this._casts ??= new Uint8Array(c.count);
    planesOf(shadowCamera, lightPlanes, Infinity);
    // indoors only the windows' part of the picture is drawn outside, but the sun comes in from all of it
    camera = camera.userData.shadowView ?? camera;
    planesOf(camera, viewPlanes, Math.min(SHADOW_VIEW, lean.shadowView) + (camera.userData.shadowRise ?? 3) * Math.max(0, camera.matrixWorld.elements[13]));
    const e = shadowCamera.matrixWorld.elements; // the light shines along its -z axis
    const reach = this._castTo ??= Float64Array.from(c.kind, (k) => (CAST[k] ?? Infinity) ** 2), eye = camera.matrixWorld.elements, most = lean.castFar ** 2;
    const bare = lean.smallCast ? null : this._tiny ??= Uint8Array.from(c.kind, (k) => (SMALL_PARTS.test(k) ? 1 : 0));
    const L = Math.hypot(e[8], e[9], e[10]) || 1, dx = -e[8] / L, dy = -e[9] / L, dz = -e[10] / L;
    const live = this._live, order = this.order;
    for (let q = 0, n = this._inBand(); q < n; q++) {
      const i = order[live[q]], o = i * 6;
      out[i] = 0;
      if (bare && bare[i]) continue;
      const far = Math.min(reach[i], most);
      if (far < Infinity) { const x = Math.max(bx[o] - eye[12], 0, eye[12] - bx[o + 3]), z = Math.max(bx[o + 2] - eye[14], 0, eye[14] - bx[o + 5]); if (x * x + z * z > far) continue; }
      if (c.noShadow[i] || !boxReaches(lightPlanes, bx, o, 0, 0, 0)) continue;
      const t = (bx[o + 4] + SHADOW_FLOOR) / Math.max(0.01, -dy); // metres along the light to the floor
      if (lean.wholeShadow || boxReaches(viewPlanes, bx, o, dx * t, dy * t, dz * t)) out[i] = 1;
    }
    return out;
  }

  /**
   * The draw list: the parts in `mask`, in instance order, of each the runs that can show their front. What
   * three.js and FacedBatch would list, without their objects and without sending the parts' numbers to the graphics
   * card. Ranges that touch are one.
   * Which runs a part shows is worked out again only when the eye (or the sun) has moved so far that it can be others.
   */
  _list(mask, camera, geometry, material, forShadow) {
    const c = this.chunks, order = this.order, first = this._first, size = this._size, starts = this._multiDrawStarts, counts = this._multiDrawCounts, runs = this._runs;
    const bytes = geometry.index ? geometry.index.array.BYTES_PER_ELEMENT : 1, faced = this._seenFrom(camera, material), E = this.seen;
    const kept = this._kept[forShadow ? 1 : 0] ??= { runs: new Int32Array(faced || this.facing ? c.count * MOST_RUNS * 2 : 0), many: new Uint8Array(c.count), until: new Float64Array(c.count).fill(-1), trip: new Float64Array(1), at: new Float64Array(4) };
    const { trip, at, until, many } = kept, live = this._live;
    if (faced) { trip[0] += E[3] === at[3] ? Math.sqrt((E[0] - at[0]) ** 2 + (E[1] - at[1]) ** 2 + (E[2] - at[2]) ** 2) : 1e6; for (let q = 0; q < 4; q++) at[q] = E[q]; }
    let o = 0, end = -1; // where the last range ends
    for (let j = 0, n = this._inBand(); j < n; j++) {
      const i = order[live[j]], from = first[i];
      const other = forShadow ? c.noShadow?.[i] : c.onlyShadow?.[i]; // belongs to the other pass
      if (mask[i] !== 1 || other || from === ABSENT) continue;
      let r = 2, list = runs, b = 0;
      if (faced) {
        list = kept.runs; b = i * MOST_RUNS * 2;
        if (!(trip[0] < until[i])) { ROOM[0] = Infinity; many[i] = visibleRuns(c.facing, i, E[0], E[1], E[2], E[3], list, b, 0, b, MOST_RUNS, ROOM) - b; until[i] = trip[0] + ROOM[0] - NEAR; }
        r = many[i];
      } else { runs[0] = 0; runs[1] = size[i] / 3; }
      for (let q = 0; q < r; q += 2) {
        const s = from + list[b + q] * 3, l = list[b + q + 1] * 3;
        if (s === end) counts[o - 1] += l; else { starts[o] = s; counts[o++] = l; }
        end = s + l;
      }
    }
    for (let k = 0; k < o; k++) starts[k] *= bytes;
    this._multiDrawCount = o;
    this._multiDrawBytesPerElement = bytes;
  }

  _show(mask, tested, camera, geometry, material, forShadow) {
    this.perObjectFrustumCulled = !tested;
    if (tested && !this._colorsTexture && !material.wireframe) { this._list(mask, camera, geometry, material, forShadow); return; }
    this._applyMask(mask);
    this._updateDrawParameters(camera, geometry, material);
  }

  onBeforeRender(renderer, scene, camera, geometry, material) {
    const c = this.chunks, ours = c.managed && camera === c.camera;
    // culling.js did the frustum test (with boxes, tighter than three's spheres) for this camera
    this._show(ours ? c.main : c.shadow, ours, camera, geometry, material, false);
  }

  onBeforeShadow(renderer, object, camera, shadowCamera, geometry, depthMaterial) {
    this._show(this._shadowMask(camera, shadowCamera), true, shadowCamera, geometry, depthMaterial, true); // tested by box (three's per-object test is by sphere)
  }
}

const ROOM = new Float64Array(1), NEAR = 1e-4; // m: rounding
const ABSENT = 0xffffffff; // in _first: the part is not on the graphics card just now
const SHADOW_FLOOR = 15; // metres below the ground: nothing lower receives a shadow
const PCF_MARGIN = 2;    // metres round the view, for the shadow filter's neighbouring texels
// Shadows are kept this far (metres) in front of the camera, more from a height. With the sun low a
// street of buildings up to a kilometre away throws shadows into the map (70,000 triangles at the
// bridge at 18:00) that nobody can make out: 20 of 230,000 pixels changed, by a shade.
const SHADOW_VIEW = 400;
/** What throws no shadow farther than so many metres from the eye, by kind: a ledge's shadow is a line there, and what lies flat on a wall throws it
 *  on that wall (sizes: SMALL in src/buildings.js). */
const CAST = { 'building-strip': 150, 'building-flat-2': 150, 'building-flat-4': 150, 'building-small-2': 150, 'building-small-4': 250 };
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

function* subBoxes(g, b, out, o) {
  const tri = (g.index ? g.index.count : g.attributes.position.count) / 3;
  for (let k = 0; k < SUB * SUB; k++) out.set([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], o + k * 6);
  for (let t = 0; t < tri; t += AT_ONCE) { subBoxesOf(g, b, out, o, t, Math.min(tri, t + AT_ONCE)); yield; }
}
function subBoxesOf(g, b, out, o, from, to) {
  const pos = g.attributes.position, index = g.index, P = pos.array, I = index?.array, plain = pos.isBufferAttribute && !pos.normalized && pos.itemSize === 3 && P instanceof Float32Array;
  const corners = [0, 0, 0];
  const sx = (b.max.x - b.min.x) / SUB || 1, sz = (b.max.z - b.min.z) / SUB || 1;
  for (let t = from; t < to; t++) {
    const a = I ? I[t * 3] : t * 3, c = I ? I[t * 3 + 1] : t * 3 + 1, d = I ? I[t * 3 + 2] : t * 3 + 2;
    corners[0] = a; corners[1] = c; corners[2] = d;
    const mx = plain ? (P[a * 3] + P[c * 3] + P[d * 3]) / 3 : (pos.getX(a) + pos.getX(c) + pos.getX(d)) / 3, mz = plain ? (P[a * 3 + 2] + P[c * 3 + 2] + P[d * 3 + 2]) / 3 : (pos.getZ(a) + pos.getZ(c) + pos.getZ(d)) / 3;
    const ix = Math.min(SUB - 1, Math.max(0, Math.floor((mx - b.min.x) / sx)));
    const iz = Math.min(SUB - 1, Math.max(0, Math.floor((mz - b.min.z) / sz)));
    const q = o + (iz * SUB + ix) * 6;
    for (let n = 0; n < 3; n++) {
      const v = corners[n], x = plain ? P[v * 3] : pos.getX(v), y = plain ? P[v * 3 + 1] : pos.getY(v), z = plain ? P[v * 3 + 2] : pos.getZ(v);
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

/**
 * A batch that is worked out at build time (src/baked.js, whose rules hold for `parts`).
 * @param name   of the baked value, and of the batch
 * @param parts  () => [{ geometry, kind, near?, far?, cell? }], or a promise of it: what the constructor takes
 */
export async function bakedBatch(name, parts, material, options) {
  return ChunkedBatch.thawing(await baked(name, async () => new ChunkedBatch(await parts(), material, name, options).freeze()), material);
}

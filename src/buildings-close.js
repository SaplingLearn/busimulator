// The buildings' close tier: recesses, sashes, moulding profiles, hardware, joints. It only reads
// within a few tens of metres, and there is far too much of it (up to 2.2 million triangles) to keep
// on the GPU, so it streams: the whole file stays packed in memory (about 10 bytes a quad) and only
// the 25 m cells round the camera are expanded into a batch of fixed size.
//
// File: public/models/buildings-<campus>-close.bin, written by write_close_bin in
// tools/make_building_models.py, which documents the format. Everything is a quad: the batch has one
// index buffer that never changes, and a cell takes whole pages of PAGE quads.
//
// CloseTier.update() runs once a frame, after culling.update() and before the render:
//   1. distance of every cell's box to the camera
//   2. load: nearest missing cell first, a little every frame (budgetMs). The first update, and any
//      jump of the camera (over `jump` metres in one frame), loads everything in range at once and
//      without a fade, so the first frame of a fixed ?view= is complete
//   3. fade: see fadeS
//   4. the list of index ranges to draw: the loaded cells culling.js left visible
// Cells are freed `keep` metres beyond the far edge, or earlier when nearer ones need the room: a
// full batch drops the farthest pieces, never the nearest.
//
// It uses the very materials of the other tiers (same programs, atlas and plain: one draw call
// each), receives light and shadow, casts none, and nothing here is an occluder or collision.
import * as THREE from 'three';
import { Facing, GROUPS, visibleRuns } from './facing.js';
import { atOnce } from './baked.js';

// ---- Tunables ------------------------------------------------------------------------------
/** Far distance (m) until the quality preset sets its own (src/main.js QUALITY closeFar). */
export const CLOSE_FAR = 50;
export const CLOSE = {
  capacity: 160_000, // quads on the GPU at most, per material kind (104 bytes each, textured 168, on both sides)
  budgetMs: 2,       // decoding per frame while walking; checked every page (about 20 us)
  budgetQuads: 8192, // and no more than this many a frame, so at most 0.9 MB (textured 1.4) goes to the GPU
  hysteresis: 3,     // metres either side of the far edge before a cell appears / goes away
  preload: 10,       // metres beyond the far edge a cell is loaded, so it is ready when it appears
  keep: 20,          // metres beyond the far edge a loaded cell is kept
  jump: 15,          // metres in one frame: a teleport, everything in range is loaded at once ...
  rushMs: Infinity,  // ... or, once somebody plays (src/main.js), the nearest first and so many ms a picture until it is there
  // Appearing and going: the whole cell is scaled a little about the camera. That leaves every
  // vertex where it is on the screen and only pushes it back, so for fadeS seconds the pieces
  // come out of the wall they sit on, the flattest last. Nothing is blended or discarded, MSAA edges stay
  // clean, and the shaders know nothing about it.
  fadeS: 0.5,
  fadePush: 3,       // metres pushed back at the start (enough for 0.3 m pieces seen along a wall)
};
/** Quads per page. A cell's quads of one material kind fill whole pages; the last one is part empty. */
const PAGE_BITS = 7, PAGE = 1 << PAGE_BITS;
/**
 * What of a cell is drawn: it is cut into SIDE x SIDE blocks, and of the blocks inside the picture only the quads
 * that can show their front (src/facing.js) go into the draw list, in at most MOST_RUNS runs a material kind.
 */
const SIDE = 3, BLOCKS = SIDE * SIDE, MOST_RUNS = 16;
const WAYS = BLOCKS * GROUPS;
/** Cells of a batch that can be loaded at once: each has its tables (9 KB). 35 are within 70 m. */
const SLOTS = 192;
const viewPlanes = new Float64Array(16), viewMatrix = new THREE.Matrix4(), viewFrustum = new THREE.Frustum();
// --------------------------------------------------------------------------------------------

const EMPTY = 0, LOADING = 1, READY = 2;

/** True for the inflated bytes of a close file. */
export const isClose = (b) => b.length > 8 && b[0] === 0x42 && b[1] === 0x43 && b[2] === 0x4c && b[3] === 0x31; // 'BCL1'

/** One byte-plane column (write_close_bin) as a typed array. */
function* column(bytes, o, n, size, signed) {
  const p1 = o + n, p2 = p1 + n, every = 32767; // the second and third byte of every value; a frame may pass after so many
  if (size === 1) {
    if (!signed) return bytes.slice(o, p1);
    const a = new Int8Array(n);
    for (let i = 0; i < n; i++) { if (!(i & every)) yield; const v = bytes[o + i]; a[i] = (v >>> 1) ^ -(v & 1); }
    return a;
  }
  const a = size === 2 ? (signed ? new Int16Array(n) : new Uint16Array(n)) : signed ? new Int32Array(n) : new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    if (!(i & every)) yield;
    const v = bytes[o + i] | (bytes[p1 + i] << 8) | (size === 2 ? 0 : bytes[p2 + i] << 16); a[i] = signed ? (v >>> 1) ^ -(v & 1) : v;
  }
  return a;
}

/**
 * Read a close file into typed arrays (nothing is expanded yet). No DOM, runs under node.
 * @param {Uint8Array} bytes  the inflated file
 */
export const parseClose = (bytes) => atOnce(closeSteps(bytes));
/** The same, for inSteps() (src/baked.js). */
export function* closeSteps(bytes) {
  if (!isClose(bytes)) throw new Error('not a close-tier file');
  const jl = new DataView(bytes.buffer, bytes.byteOffset).getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + jl)));
  const cols = {};
  let o = 8 + jl;
  for (const [name, size, signed, n] of head.columns) {
    cols[name] = yield* column(bytes, o, n, size, signed);
    o += n * size;
    yield;
  }
  const { cellX, cellZ, cellRuns, cellBox, runMat, runQuads } = cols;
  const cells = cellX.length, runs = runMat.length;
  // where each cell's runs, and each run's quads and uvs, start; quads per cell and material kind
  const cellRun = new Uint32Array(cells + 1), runQuad = new Uint32Array(runs + 1), runUv = new Uint32Array(runs);
  const textured = head.materials.map((m) => (m.textured ? 1 : 0));
  const quads = [new Uint32Array(cells), new Uint32Array(cells)]; // [plain, atlas]
  const box = new Float32Array(cells * 6);
  for (let c = 0; c < cells; c++) {
    cellRun[c + 1] = cellRun[c] + cellRuns[c];
    for (let k = 0; k < 6; k++) box[c * 6 + k] = cellBox[c * 6 + k] / 100 + (k % 3 === 0 ? cellX[c] : k % 3 === 2 ? cellZ[c] : 0) * head.cell;
  }
  for (let c = 0, r = 0, uv = 0; c < cells; c++) {
    for (; r < cellRun[c + 1]; r++) {
      const t = textured[runMat[r]];
      runQuad[r + 1] = runQuad[r] + runQuads[r];
      runUv[r] = uv;
      if (t) uv += runQuads[r] * 8;
      quads[t][c] += runQuads[r];
    }
  }
  return { ...cols, cells, cell: head.cell, unit: head.unit, materials: head.materials, uvScale: head.uv, textured, cellRun, runQuad, runUv, quads, box, shapes: cols.shapeN.length / 3, uvRows: (cols.uvRow?.length ?? 0) / 8 };
}

/** Fill an index array for quads of four vertices each: 0 1 2, 0 2 3, 4 5 6 ... */
function quadIndex(index) {
  for (let i = 0, v = 0; i < index.length; v += 4) {
    index[i++] = v; index[i++] = v + 1; index[i++] = v + 2;
    index[i++] = v; index[i++] = v + 2; index[i++] = v + 3;
  }
  return index;
}

/**
 * One material kind's share of the tier: a fixed vertex buffer cut into pages. A BatchedMesh only so
 * that three.js draws it with the program the other tiers use and one multi-draw call; its own
 * bookkeeping is not used, CloseTier writes the draw list and the matrices.
 */
class CloseBatch extends THREE.BatchedMesh {
  constructor(quads, cells, material, textured, addAttributes, name) {
    const pages = Math.ceil(quads / PAGE);
    super(Math.max(pages * 3, cells), 1, 1, material); // instances: as many as there can be draw ranges, a matrix per cell
    this.name = name;
    const n = pages * PAGE * 4, g = this.geometry;
    const add = (key, array, size, normalized) => {
      const a = new THREE.BufferAttribute(array, size, normalized);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(key, a);
      return array;
    };
    this.position4 = add('position', new Float32Array(n * 3), 3, false);
    this.normal4 = add('normal', new Int8Array(n * 4), 4, true); // the 4th is padding
    this.uv4 = textured ? add('uv', new Float32Array(n * 2), 2, false) : null;
    g.setIndex(new THREE.BufferAttribute(quadIndex(new Uint32Array(pages * PAGE * 6)), 1));
    g.index.setUsage(THREE.DynamicDrawUsage);
    // Quads are expanded into this page first (all floats, like the other tiers' geometry), so that
    // addAttributes (addVertexAttributes in buildings.js) can add what it adds to them; one call
    // now tells which attributes those are
    this.page = {
      geometry: new THREE.BufferGeometry(), quads: 0, ranges: [],
      position: new Float32Array(PAGE * 12), normal: new Float32Array(PAGE * 12), uv: textured ? new Float32Array(PAGE * 8) : null,
      index: quadIndex(new Uint16Array(PAGE * 6)),
    };
    this.addAttributes = addAttributes;
    this.extra = [];
    for (const [key, a] of Object.entries(this._finish(1).attributes)) {
      if (g.attributes[key]) continue;
      this.extra.push({ key, size: a.itemSize, array: add(key, new a.array.constructor(n * a.itemSize), a.itemSize, a.normalized) });
    }
    this._multiDrawBytesPerElement = 4;
    const m = this._matricesTexture.image.data;
    for (let c = 0; c < cells; c++) m[c * 16] = m[c * 16 + 5] = m[c * 16 + 10] = m[c * 16 + 15] = 1;
    this._matricesTexture.needsUpdate = this._indirectTexture.needsUpdate = true;

    this.pages = pages;
    this.free = pages;
    this.next = new Int32Array(pages).fill(-1);      // the page after this one in its cell's list
    this.used = new Uint8Array(pages);
    this.head = new Int32Array(cells).fill(-1);      // per cell: its first page
    // Which way the quads face (src/facing.js): a cell's index lists them block by block and direction by
    // direction, over all its pages. The tables of a cell stand in its slot.
    const slots = this.slots = Math.min(SLOTS, cells, pages);
    this.slot = new Int16Array(cells).fill(-1);
    this.taken = new Uint8Array(slots);
    this.box = new Float32Array(slots * BLOCKS * 6); // of each block's quads
    this.blockTris = new Uint32Array(slots * BLOCKS);
    this.making = new Facing(BLOCKS);
    this.group = new Uint8Array(pages * PAGE);       // per quad
    this.x0 = this.z0 = 0;                           // the corner of the cell being loaded
    const k = slots * WAYS;
    this.facing = { counts: new Uint32Array(k), first: Uint32Array.from({ length: k + 1 }, (_, i) => i * 4), planes: new Float32Array(k * 16) };
    this.at = new Uint32Array(WAYS);
    this.sequence = new Int32Array(pages);           // scratch: a cell's pages in order
    this.runs = new Int32Array(MOST_RUNS * 2);
    this.attrs = Object.values(g.attributes);
    this.frustumCulled = false; // culling.js does it, per cell
    this.castShadow = false;
    this.receiveShadow = true;
    this.matrixAutoUpdate = false;
    this.visible = false;
    this.userData.shadowSeen = true; // daynight.js enableShadows: leave these choices alone
    this.userData.tier = 'close';
  }

  // the draw list is ready before the render starts
  onBeforeRender() {}
  onBeforeShadow() {}

  /** Is there room for n quads more? */
  fits(n) { return !n || (this.free >= Math.ceil(n / PAGE) && this.taken.indexOf(0) >= 0); }

  /** Give cell c room for n quads (the caller asked fits()): lowest free pages first. */
  allocate(c, n) {
    if (!n) return;
    const slot = this.slot[c] = this.taken.indexOf(0), box = this.box;
    this.taken[slot] = 1;
    for (let o = slot * BLOCKS * 6, e = o + BLOCKS * 6; o < e; o += 3) { const v = o % 6 ? -Infinity : Infinity; box[o] = box[o + 1] = box[o + 2] = v; }
    let left = Math.ceil(n / PAGE), prev = -1;
    this.free -= left;
    for (let p = 0; left > 0; p++) {
      if (this.used[p]) continue;
      this.used[p] = 1;
      if (prev < 0) this.head[c] = p; else this.next[prev] = p;
      prev = p;
      left--;
    }
    if (prev >= 0) this.next[prev] = -1;
  }

  release(c) {
    for (let p = this.head[c]; p >= 0; p = this.next[p]) { this.used[p] = 0; this.free++; }
    this.head[c] = -1;
    if (this.slot[c] >= 0) { this.taken[this.slot[c]] = 0; this.slot[c] = -1; }
  }

  /** After the last page of cell c is in: page p's corners (n quads), for the blocks' boxes and the directions' limits. */
  bound(c, p, n) {
    const F = this.making, P = this.position4, B = this.box, at = this.slot[c] * BLOCKS * 6;
    for (let q = p * PAGE, e = q + n; q < e; q++) {
      const g = this.group[q], b = at + Math.floor(g / GROUPS) * 6, many = F.many[g];
      for (let k = 0, o = q * 12; k < 4; k++, o += 3) {
        const x = P[o], y = P[o + 1], z = P[o + 2];
        if (x < B[b]) B[b] = x; if (x > B[b + 3]) B[b + 3] = x;
        if (y < B[b + 1]) B[b + 1] = y; if (y > B[b + 4]) B[b + 4] = y;
        if (z < B[b + 2]) B[b + 2] = z; if (z > B[b + 5]) B[b + 5] = z;
        if (many) F.bound(P, o, g);
      }
    }
  }

  /** And then: the cell's tables, and its index, direction by direction. */
  arrange(c, quads) {
    const F = this.making, T = this.facing, h = this.slot[c] * WAYS, at = this.at, index = this.geometry.index;
    for (let b = 0; b < BLOCKS; b++) this.blockTris[this.slot[c] * BLOCKS + b] = 0;
    for (let g = 0, sum = 0; g < WAYS; g++) {
      this.blockTris[this.slot[c] * BLOCKS + Math.floor(g / GROUPS)] += F.counts[g];
      T.counts[h + g] = F.counts[g]; at[g] = sum; sum += F.counts[g] / 2;
      for (let k = 0; k < 4; k++) { // four directions each: the first one again where there are fewer
        const o = (h + g) * 16 + k * 4, i = g * 16 + (k < F.many[g] ? k * 4 : 0);
        for (let q = 0; q < 3; q++) T.planes[o + q] = F.many[g] ? F.planes[i + q] : 0;
        T.planes[o + 3] = F.many[g] ? F.least(i) : -Infinity;
      }
    }
    let n = 0;
    const list = this.sequence;
    for (let p = this.head[c]; p >= 0; p = this.next[p]) list[n++] = p;
    for (let k = 0, left = quads; k < n; k++, left -= PAGE) {
      for (let q = list[k] * PAGE, e = q + Math.min(left, PAGE); q < e; q++) {
        const to = at[this.group[q]]++, i = (list[to >> PAGE_BITS] * PAGE + (to & (PAGE - 1))) * 6, v = q * 4, I = index.array;
        I[i] = v; I[i + 1] = v + 1; I[i + 2] = v + 2; I[i + 3] = v; I[i + 4] = v + 2; I[i + 5] = v + 3;
      }
      index.addUpdateRange(list[k] * PAGE * 6, Math.min(left, PAGE) * 6);
    }
    index.needsUpdate = true;
    F.reset();
  }

  /** The first n quads of the scratch page as a geometry with every attribute. */
  _finish(n) {
    const { geometry: g, position, normal, uv, index, ranges } = this.page;
    for (const key of Object.keys(g.attributes)) g.deleteAttribute(key);
    g.setAttribute('position', new THREE.BufferAttribute(position.subarray(0, n * 12), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(normal.subarray(0, n * 12), 3));
    if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv.subarray(0, n * 8), 2));
    g.setIndex(new THREE.BufferAttribute(index.subarray(0, n * 6), 1));
    this.addAttributes(g, ranges);
    return g;
  }

  /** Move the scratch page into page p of the batch and mark it for upload. */
  flush(p) {
    const n = this.page.quads, { attributes } = this._finish(n), v = p * PAGE * 4;
    this.position4.set(attributes.position.array, v * 3);
    const nrm = attributes.normal.array, to = this.normal4;
    for (let i = 0, o = v * 4; i < n * 12; i += 3, o += 4) { to[o] = Math.round(nrm[i] * 127); to[o + 1] = Math.round(nrm[i + 1] * 127); to[o + 2] = Math.round(nrm[i + 2] * 127); }
    if (this.uv4) this.uv4.set(attributes.uv.array, v * 2);
    const F = this.making, P = this.page.position, k = SIDE / this.side;
    for (let q = 0, o = 0; q < n; q++, o += 12) {
      const bx = Math.min(SIDE - 1, Math.max(0, Math.floor((P[o] - this.x0) * k))), bz = Math.min(SIDE - 1, Math.max(0, Math.floor((P[o + 2] - this.z0) * k)));
      const a = F.add(P, o, o + 3, o + 6, -1, bz * SIDE + bx);
      if (F.add(P, o, o + 6, o + 9, a) < 0) { F.counts[a]++; F.spoil(a); } // bent: its group is always drawn
      this.group[p * PAGE + q] = a;
    }
    for (const e of this.extra) e.array.set(attributes[e.key].array, v * e.size);
    this.page.quads = 0;
    this.page.ranges.length = 0;
    for (const a of this.attrs) {
      a.addUpdateRange(p * PAGE * 4 * a.itemSize, n * 4 * a.itemSize);
      a.needsUpdate = true;
    }
  }
}

/**
 * The whole tier: a Group with one or two batches. `chunks` describes the cells to culling.js the
 * way a ChunkedBatch does (boxes, triangles, kind 'building-close'); culling.js writes chunks.main.
 */
export class CloseTier extends THREE.Group {
  /**
   * @param {ReturnType<typeof parseClose>} pack
   * @param {{ plain: THREE.Material, atlas: THREE.Material }} materials  those of the other tiers
   * @param {(geometry, ranges) => void} addAttributes  addVertexAttributes of buildings.js. A range is
   *        [first vertex, count, source material, undefined, index of the run in the pack]
   * @param {{ name?: string, kind?: string, far?: number } & Partial<typeof CLOSE>} options  another tier of
   *        the same make (src/streets.js): its name, its band in culling.js, any of CLOSE's numbers
   */
  constructor(pack, materials, addAttributes, options = {}) {
    super();
    const { name = 'buildings-close', kind = 'building-close', far = CLOSE_FAR, ...numbers } = options;
    const T = this.tune = { ...CLOSE, ...numbers };
    this.name = name;
    this.matrixAutoUpdate = false;
    this.pack = pack;
    this.far = far;
    const n = pack.cells;
    const total = pack.quads.map((q) => q.reduce((s, v) => s + Math.ceil(v / PAGE) * PAGE, 0));
    this.batches = [materials.plain, materials.atlas].map((m, t) => {
      if (!total[t] || !m) return null;
      const b = new CloseBatch(Math.min(T.capacity, total[t]), n, m, t === 1, addAttributes, `${m.name}-close`);
      this.add(b);
      return b;
    });
    this.sources = pack.materials.map((m) => ({ name: m.name, color: new THREE.Color().setRGB(m.color[0], m.color[1], m.color[2]) })); // linear
    const tris = new Uint32Array(n);
    for (let c = 0; c < n; c++) tris[c] = 2 * (pack.quads[0][c] + pack.quads[1][c]);
    this.chunks = {
      count: n, box: pack.box, sub: null, tris,
      near: new Float32Array(n), far: new Float32Array(n).fill(far), kind: new Array(n).fill(kind),
      occluder: new Uint8Array(n), main: new Uint8Array(n).fill(1), shadow: new Uint8Array(n), managed: false, bands: 0, camera: null,
    };
    this.isCellTable = true; // findChunkedBatches (chunks.js)

    this.state = new Uint8Array(n);
    this.shown = new Uint8Array(n);      // inside the far edge, with hysteresis
    this.fade = new Float32Array(n);     // 0 .. 1 (in place)
    this.moved = new Uint8Array(n);      // its matrix is not the identity
    this.dist = new Float32Array(n);
    this.job = { cell: -1, run: 0, quad: 0, ax: 0, ay: 0, az: 0, page: [0, 0], batch: -1, left: 0 };
    this.last = new THREE.Vector3(Infinity, 0, 0);
    this.rush = false; // catching up after a jump
    this.cam = new THREE.Vector3();
    this.numbers = { drawn: 0, drawnCells: 0, loaded: 0, loadedCells: 0, waiting: 0, decoded: 0, ms: 0, worstMs: 0, jumps: 0 };
  }

  /** @param {number} dt seconds  @param {THREE.Camera} camera  @param {number} far metres */
  update(dt, camera, far = this.far) {
    const t0 = performance.now();
    const { state, shown, dist, fade, numbers: N } = this, n = this.pack.cells, box = this.pack.box;
    this.far = far;
    const cam = this.cam.setFromMatrixPosition(camera.matrixWorld);
    const x = cam.x, y = cam.y, z = cam.z;
    const jump = !(cam.distanceToSquared(this.last) < this.tune.jump * this.tune.jump);
    this.last.copy(cam);
    if (jump) N.jumps++;

    const on = jump ? far : far - this.tune.hysteresis, off = jump ? far : far + this.tune.hysteresis;
    const keep = far + this.tune.keep, load = far + this.tune.preload;
    let waiting = 0;
    for (let c = 0, o = 0; c < n; c++, o += 6) {
      const ex = Math.max(box[o] - x, 0, x - box[o + 3]);
      const ey = Math.max(box[o + 1] - y, 0, y - box[o + 4]);
      const ez = Math.max(box[o + 2] - z, 0, z - box[o + 5]);
      const d = dist[c] = Math.sqrt(ex * ex + ey * ey + ez * ez);
      shown[c] = d < (shown[c] ? off : on) ? 1 : 0;
      if (state[c] === EMPTY) { if (d < load) waiting++; } else if (d > keep) this._drop(c);
    }

    if (waiting || this.job.cell >= 0) {
      if (jump) this.rush = true;
      const whole = jump && this.tune.rushMs === Infinity, until = this.rush ? t0 + this.tune.rushMs : t0 + this.tune.budgetMs, most = N.decoded + (this.rush ? Infinity : this.tune.budgetQuads);
      while (N.decoded < most && (this.job.cell >= 0 || this._next(jump ? far : load))) {
        this._decode(whole ? 1 << 30 : PAGE);
        if (performance.now() >= until) break;
      }
    } else this.rush = false;

    // fades, and what to draw
    viewFrustum.setFromProjectionMatrix(viewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
    for (let p = 0; p < 4; p++) { const { normal: v, constant } = viewFrustum.planes[p]; viewPlanes[p * 4] = v.x; viewPlanes[p * 4 + 1] = v.y; viewPlanes[p * 4 + 2] = v.z; viewPlanes[p * 4 + 3] = constant; } // the four sides
    const step = jump || !(this.tune.fadeS > 0) ? 1 : dt / this.tune.fadeS, main = this.chunks.main;
    for (const b of this.batches) if (b) b._multiDrawCount = 0;
    let drawn = 0, drawnCells = 0, loaded = 0, loadedCells = 0;
    for (let c = 0; c < n; c++) {
      if (state[c] !== READY) continue;
      loadedCells++; loaded += this.chunks.tris[c];
      const f = fade[c] = shown[c] ? Math.min(1, fade[c] + step) : Math.max(0, fade[c] - step);
      if (f === 0) continue;
      if (f < 1 || this.moved[c]) this._push(c, f);
      if (!main[c]) continue;
      drawnCells++;
      for (let t = 0; t < 2; t++) if (this.batches[t]) drawn += this._list(this.batches[t], c);
    }
    for (const b of this.batches) if (b) b.visible = b._multiDrawCount > 0;
    N.drawn = drawn; N.drawnCells = drawnCells; N.loaded = loaded; N.loadedCells = loadedCells; N.waiting = waiting;
    N.ms = performance.now() - t0;
    if (!jump) N.worstMs = Math.max(N.worstMs, N.ms);
  }

  /** Free a cell's pages. */
  _drop(c) {
    if (this.job.cell === c) {
      this.job.cell = -1;
      for (const b of this.batches) if (b) { b.page.quads = b.page.ranges.length = 0; b.making.reset(); }
    }
    for (const b of this.batches) if (b) b.release(c);
    this.state[c] = EMPTY;
    this.fade[c] = 0;
  }

  /** Start on the nearest cell that is missing and fits. */
  _next(load) {
    const { state, dist } = this, n = this.pack.cells;
    let c = -1, best = load;
    for (let i = 0; i < n; i++) if (state[i] === EMPTY && dist[i] < best) { best = dist[i]; c = i; }
    if (c < 0) return false;
    // a full batch: the farthest cells make room, if they are farther than this one
    for (let t = 0; t < 2; t++) {
      const b = this.batches[t];
      while (b && !b.fits(this.pack.quads[t][c])) {
        let far = -1, worst = best;
        for (let i = 0; i < n; i++) if (state[i] !== EMPTY && b.head[i] >= 0 && dist[i] > worst) { worst = dist[i]; far = i; }
        if (far < 0) return false;
        this._drop(far);
      }
    }
    const j = this.job;
    j.cell = c; j.run = this.pack.cellRun[c]; j.quad = 0; j.batch = -1;
    for (let t = 0; t < 2; t++) {
      if (!this.batches[t]) continue;
      const b = this.batches[t], P = this.pack;
      b.x0 = P.cellX[c] * P.cell; b.z0 = P.cellZ[c] * P.cell; b.side = P.cell;
      b.allocate(c, P.quads[t][c]);
      j.page[t] = this.batches[t].head[c];
    }
    state[c] = LOADING;
    return true;
  }

  /** Expand up to `budget` quads of the current cell; marks it READY when it is complete. */
  _decode(budget) {
    const j = this.job, P = this.pack, c = j.cell, end = P.cellRun[c + 1];
    const { shapeV: V, shapeN: SN, shapes: ns, quadShape, quadX, quadY, quadZ, unit } = P;
    const x0 = P.cellX[c] * P.cell, z0 = P.cellZ[c] * P.cell;
    while (j.run < end && budget > 0) {
      const r = j.run, mi = P.runMat[r], t = P.textured[mi], b = this.batches[t], page = b.page;
      const turn = P.runTurn[r] * (Math.PI / 8388608), C = Math.cos(turn) * unit, S = Math.sin(turn) * unit;
      const ox = x0 + P.runX[r] * unit, oy = P.runY[r] * unit, oz = z0 + P.runZ[r] * unit;
      if (j.quad === 0) j.ax = j.ay = j.az = 0;
      const left = P.runQuads[r] - j.quad, take = Math.min(left, PAGE - page.quads, budget);
      const p4 = page.position, n4 = page.normal;
      let ax = j.ax, ay = j.ay, az = j.az, o = page.quads * 12;
      for (let q = P.runQuad[r] + j.quad, qe = q + take; q < qe; q++) {
        ax += quadX[q]; ay += quadY[q]; az += quadZ[q];
        const s = quadShape[q];
        const x1 = V[s], y1 = V[s + ns], z1 = V[s + 2 * ns], x3 = V[s + 3 * ns], y3 = V[s + 4 * ns], z3 = V[s + 5 * ns];
        const x2 = x1 + x3 + V[s + 6 * ns], y2 = y1 + y3 + V[s + 7 * ns], z2 = z1 + z3 + V[s + 8 * ns];
        // out of the run's frame: x' = x C - z S, z' = x S + z C
        const wx = ox + ax * C - az * S, wy = oy + ay * unit, wz = oz + ax * S + az * C;
        p4[o] = wx; p4[o + 1] = wy; p4[o + 2] = wz;
        p4[o + 3] = wx + x1 * C - z1 * S; p4[o + 4] = wy + y1 * unit; p4[o + 5] = wz + x1 * S + z1 * C;
        p4[o + 6] = wx + x2 * C - z2 * S; p4[o + 7] = wy + y2 * unit; p4[o + 8] = wz + x2 * S + z2 * C;
        p4[o + 9] = wx + x3 * C - z3 * S; p4[o + 10] = wy + y3 * unit; p4[o + 11] = wz + x3 * S + z3 * C;
        const nx = SN[s], ny = SN[s + ns], nz = SN[s + 2 * ns], k = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz), ku = k / unit;
        const mx = (nx * C - nz * S) * ku, my = ny * k, mz = (nx * S + nz * C) * ku;
        for (const e = o + 12; o < e; o += 3) { n4[o] = mx; n4[o + 1] = my; n4[o + 2] = mz; }
      }
      j.ax = ax; j.ay = ay; j.az = az;
      page.ranges.push([page.quads * 4, take * 4, this.sources[mi], undefined, r]);
      if (t) {
        const { min, step } = P.uvScale, uv = P.uv, u4 = page.uv, set = P.uvSet, row = P.uvRow, rows = P.uvRows;
        if (set) for (let i = page.quads * 8, u = P.runUv[r] / 8 + j.quad, e = i + take * 8; i < e; u++) { // the streets: rows of a table
          for (let a = set[u], z = i + 8; i < z; i += 2, a += rows * 2) { u4[i] = min[0] + row[a] * step[0]; u4[i + 1] = min[1] + row[a + rows] * step[1]; }
        } else for (let i = page.quads * 8, u = P.runUv[r] + j.quad * 8, e = i + take * 8; i < e; i += 2, u += 2) {
          u4[i] = min[0] + uv[u] * step[0]; u4[i + 1] = min[1] + uv[u + 1] * step[1];
        }
      }
      budget -= take; this.numbers.decoded += take;
      j.quad += take; page.quads += take;
      if (page.quads === PAGE) { b.flush(j.page[t]); j.page[t] = b.next[j.page[t]]; }
      if (j.quad === P.runQuads[r]) { j.run++; j.quad = 0; }
    }
    if (j.run < end) return;
    // all quads are in place: now which way they face, a page at a time as well
    for (;; budget -= PAGE) {
      if (j.batch < 0) for (let t = 0; t < 2; t++) if (this.batches[t] && this.batches[t].page.quads > 0) this.batches[t].flush(j.page[t]);
      while (j.batch < 2 && (j.batch < 0 || j.left <= 0)) {
        if (j.batch >= 0 && P.quads[j.batch][c] && this.batches[j.batch]) this.batches[j.batch].arrange(c, P.quads[j.batch][c]);
        const b = this.batches[++j.batch];
        j.left = b ? P.quads[j.batch][c] : 0;
        if (j.left) { j.page[j.batch] = b.head[c]; b.making.close(); }
      }
      if (j.batch > 1) break;
      if (budget <= 0) return;
      const b = this.batches[j.batch], p = j.page[j.batch];
      b.bound(c, p, Math.min(j.left, PAGE)); j.left -= PAGE; j.page[j.batch] = b.next[p];
    }
    this.state[c] = READY;
    j.cell = -1;
  }

  /** The matrix of a cell part way through its fade (see this.tune.fadeS); the identity at f = 1. */
  _push(c, f) {
    const cam = this.cam, box = this.pack.box, g = 1 - f;
    const dx = (box[c * 6] + box[c * 6 + 3]) / 2 - cam.x, dz = (box[c * 6 + 2] + box[c * 6 + 5]) / 2 - cam.z;
    const s = 1 + (this.tune.fadePush * g * g * g) / Math.max(5, Math.sqrt(dx * dx + dz * dz));
    for (let t = 0; t < 2; t++) {
      const b = this.batches[t];
      if (!b || b.head[c] < 0) continue;
      const m = b._matricesTexture.image.data, o = c * 16;
      m[o] = m[o + 5] = m[o + 10] = s;
      m[o + 12] = (1 - s) * cam.x; m[o + 13] = (1 - s) * cam.y; m[o + 14] = (1 - s) * cam.z;
      b._matricesTexture.needsUpdate = true;
    }
    this.moved[c] = f < 1 ? 1 : 0;
  }

  /** Append to the draw list what a cell can show, runs of neighbouring pages as one range. */
  _list(b, c) {
    const slot = b.slot[c];
    if (slot < 0) return 0;
    const starts = b._multiDrawStarts, counts = b._multiDrawCounts, ids = b._indirectTexture.image.data, runs = b.runs, cam = this.cam, B = b.box, V = viewPlanes;
    let n = 0;
    // (while it appears, the cell is scaled about the camera: that turns no face round and moves nothing on the screen)
    for (let q = 0, at = 0, i = slot * BLOCKS; q < BLOCKS; q++, i++) {
      const tris = b.blockTris[i], o = i * 6;
      let inside = tris > 0;
      for (let p = 0; inside && p < 16; p += 4) if (V[p] * B[V[p] > 0 ? o + 3 : o] + V[p + 1] * B[V[p + 1] > 0 ? o + 4 : o + 1] + V[p + 2] * B[V[p + 2] > 0 ? o + 5 : o + 2] + V[p + 3] < -0.1) inside = false;
      if (inside) n = visibleRuns(b.facing, i, cam.x, cam.y, cam.z, 1, runs, n, at, 0, MOST_RUNS);
      at += tris;
    }
    let k = b._multiDrawCount, tris = 0, p = b.head[c], p0 = 0; // p: the page with the cell's quads from p0 on
    for (let r = 0; r < n; r += 2) {
      let q = runs[r] / 2, left = runs[r + 1] / 2, end = -1;
      tris += runs[r + 1];
      while (left > 0) {
        while (q >= p0 + PAGE) { p = b.next[p]; p0 += PAGE; }
        const from = p * PAGE + q - p0, take = Math.min(left, p0 + PAGE - q);
        if (from === end) counts[k - 1] += take * 6;
        else {
          starts[k] = from * 24; counts[k] = take * 6;
          if (ids[k] !== c) { ids[k] = c; b._indirectTexture.needsUpdate = true; } // which matrix
          k++;
        }
        end = from + take; q += take; left -= take;
      }
    }
    b._multiDrawCount = k;
    return tris;
  }

  /** One line for the F3 overlay. */
  stats() {
    const N = this.numbers, room = this.batches.reduce((s, b) => s + (b ? b.pages * PAGE * 2 : 0), 0);
    return `${this.name === 'buildings-close' ? 'close tier' : this.name} ${this.far} m: ${N.drawn.toLocaleString()} tris in ${N.drawnCells} cells, ${N.loaded.toLocaleString()}/${room.toLocaleString()} loaded` +
      `${N.waiting ? `, ${N.waiting} cells to come` : ''}, ${N.ms.toFixed(2)} ms`;
  }
}

// The fixed world on devices with little memory (phones): what is only drawn close by is on the graphics card only close by.
//
// All corners of the campus at once are 430 MB there, and they lie in the page's memory as well until they are sent. A phone's
// browser ends a page at some 1.5 GB, the graphics counted in. Yet half of it is small things (window frames, lamps, railings,
// benches) that nobody sees from more than 50 to 300 m: 200 MB, of which at most 25 are near at once.
//
//   const stow = createStow({ renderer, culling, late })
//   await stow.ready      the workers answer, or there are none (or they say nothing for PATIENCE): nothing is given away before, and nothing at all then
//   stow.take(root)       the ChunkedBatches under it that culling.manage() knows: their arrays leave the page at once
//   stow.update(camera)   each picture: what comes near is asked for, what has come is sent, what is left behind gives up its place
//   stow.waiting          parts that are on their way
//   await stow.calm()     until the worker has packed most of what it was given: unpacked it takes as much there as it did here
//
// The parts that go live in src/stow-worker.js, packed to a seventh. Here each batch has one set of buffers: at its start what is
// always there, behind it room for what is near (createRoom). Where a part stands is all that the batch must know: moveTo() in
// src/chunks.js. A part is asked for AHEAD metres before it is to be seen; one that comes late is left out of the picture until then.
//
// Whoever still wants to read such a batch's corners finds no arrays (`attribute.array` is undefined): read them before the batch
// joins the scene.
import * as THREE from 'three';
import { findChunkedBatches } from './chunks.js';
import { drawsAreDear } from './multi-draw.js';
import { createRoom } from './stow-room.js';
import { fixedArrays, measure } from './let-go.js';
import { atOnce } from './baked.js';
import { free } from './memory.js';
import { gone } from './updated.js';

const AHEAD = 30, BEHIND = 18;      // m beyond a part's distance where it is asked for, and how much farther it must be to go
const STEP = 4;                     // m the camera moves before the distances are looked at again
const FARTHEST = 400;               // m: what is seen from farther off stays
const PART = 2_000, BATCH = 500_000; // bytes: smaller parts stay, a batch with less to give stays whole
const PICTURE = 1_500_000;          // bytes sent in one picture
const WORKERS = 2, BACKLOG = 40_000_000;       // bytes that may lie in the worker as they came, while more of the world is being made
const PATIENCE = 15_000;            // ms without a word from the workers: then nobody waits for them any more, and what they have not been given stays on the graphics card
const AWAY = 0, ASKED = 1, HERE = 2, UNWANTED = 3; // (unwanted: asked for, and no longer near when it comes)

const typeOf = (gl, a, half = false) => (half ? gl.HALF_FLOAT : a instanceof Float32Array ? gl.FLOAT : a instanceof Int16Array ? gl.SHORT : a instanceof Uint16Array ? gl.UNSIGNED_SHORT : a instanceof Int8Array ? gl.BYTE : a instanceof Uint8Array ? gl.UNSIGNED_BYTE : a instanceof Uint32Array ? gl.UNSIGNED_INT : gl.INT);
const bytesOf = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);

/** late(): something that should be in sight already has only now come (the shadows that are kept know nothing of it). */
export function createStow({ renderer, culling, late = () => {}, patience = PATIENCE }) {
  const gl = renderer.getContext(), taken = new WeakSet(), list = [], arrived = [];
  const numbers = { saved: 0, room: 0, here: 0, asked: 0, grown: 0, waited: 0, packed: 0, calm: 0 };
  let waiting = 0, sure = -1, unpacked = 0, calmed = []; const at = new THREE.Vector3(Infinity, 0, 0), eye = new THREE.Vector3();
  const workers = []; // two: packing takes longer than making the world, and a batch goes to who has less to pack
  let answers = false; // all of them have said that they are there. (What they are given is gone from here: a script that does not come must not take it along)
  const start = () => new Promise((ok) => {
    setTimeout(() => setTimeout(ok, 500, false), patience); // (twice: after a long piece of work here an answer that waits is heard first)
    const port = new Worker(new URL('./stow-worker.js', import.meta.url), { type: 'module' }), w = { port, left: 0 };
    port.onmessage = ({ data }) => {
      if (data.there) { ok(true); return; }
      if (data.packed === undefined) { arrived.push(data); return; }
      const n = list[data.of].given; numbers.packed += data.packed; heard = performance.now(); unpacked = Math.max(0, unpacked - n); w.left = Math.max(0, w.left - n); rest();
    };
    port.onerror = (e) => { if (!e.message && gone('stow-worker')) return; console.warn('[stow]', e.message || 'no worker: everything stays on the graphics card'); stop(); unpacked = Math.max(0, unpacked - w.left); w.left = 0; rest(); ok(false); };
    workers.push(w);
  }).catch((e) => { console.warn('[stow]', e?.message ?? e); return false; }); // (a browser that does not let one begin)
  const able = !drawsAreDear.value && typeof Worker !== 'undefined'; // (without WEBGL_multi_draw the indices are read here at every change)
  const ready = able ? Promise.all(Array.from({ length: WORKERS }, start)).then((all) => { answers = !ended && all.every(Boolean); if (!answers) for (const { port } of workers) port.terminate(); return answers; }) : Promise.resolve(false);

  let ended = false, heard = 0;
  /** One of them has failed: nothing more is given to them. What they have and still answer for goes on coming. */
  function stop() { ended = true; answers = false; }
  function rest() { if (unpacked <= BACKLOG) for (const ok of calmed.splice(0)) ok(); }

  /** A buffer for so many bytes. An index may never have been anything else before (WebGL 2), and binding it must not change who is drawn. */
  function buffer(bytes, index, data = null) {
    const b = gl.createBuffer(), target = index ? gl.ELEMENT_ARRAY_BUFFER : gl.ARRAY_BUFFER, drawn = index ? gl.getParameter(gl.VERTEX_ARRAY_BINDING) : null;
    if (index) gl.bindVertexArray(null);
    gl.bindBuffer(target, b); gl.bufferData(target, data ?? bytes, gl.STATIC_DRAW); gl.bindBuffer(target, null);
    if (index) gl.bindVertexArray(drawn);
    return b;
  }
  function send(b, offset, data, from = 0, n = data.length) { if (!n) return; gl.bindBuffer(gl.COPY_WRITE_BUFFER, b); gl.bufferSubData(gl.COPY_WRITE_BUFFER, offset, data, from, n); gl.bindBuffer(gl.COPY_WRITE_BUFFER, null); }
  /** three.js draws from a buffer of ours. (A new object each time: an old one would go on meaning the old buffer.) */
  function show(batch, E) {
    const g = batch.geometry;
    for (const k of E.attributes) { const a = new THREE.GLBufferAttribute(k.buffer, k.type, k.itemSize, k.size, E.verts, k.normalized); a.name = k.name; g.setAttribute(k.name, a); }
    if (E.index) { const a = new THREE.GLBufferAttribute(E.index.buffer, E.index.type, 1, E.index.size, E.indices); a.array = E.index.bare; g.index = a; } // (who lists the ranges asks how wide an index is)
  }

  function takeOne(batch) {
    const g = batch.geometry, chunks = batch.chunks, info = batch._geometryInfo, n = chunks.count, old = { ...g.attributes }, index = g.index;
    if (!batch.chunks.managed || batch.userData.grows || batch._colorsTexture || Object.values(old).some((a) => !a.isBufferAttribute || a.isInstancedBufferAttribute || !a.array.length) || (index && !index.isBufferAttribute)) return 0;
    const wide = Object.values(old).reduce((s, a) => s + a.itemSize * a.array.BYTES_PER_ELEMENT, 0), iw = index ? index.array.BYTES_PER_ELEMENT : 0, sizeOf = (i) => info[i].vertexCount * wide + (index ? info[i].indexCount * iw : 0);
    if (!g.boundingBox) batch.computeBoundingBox?.(), g.boundingBox = batch.boundingBox?.clone() ?? null;
    if (!g.boundingSphere) g.boundingSphere = (g.boundingBox ?? new THREE.Box3()).getBoundingSphere(new THREE.Sphere());
    let gives = 0; const goes = new Uint8Array(n);
    for (let i = 0; i < n; i++) { const s = sizeOf(i); if (s >= PART && culling.reachOf(batch, i) <= FARTHEST) { goes[i] = 1; gives += s; } }
    if (gives < BATCH) { goes.fill(0); gives = 0; }
    g.dispose(); // (what three.js may have sent of it already)
    const E = { batch, id: list.length, state: new Uint8Array(n), goes: null, place: null, verts: 0, indices: 0, attributes: [], index: null, room: null, rows: null };
    if (!gives) { // all of it stays: to the card, and the arrays are free
      E.verts = old.position.count; E.indices = index ? index.count : 0;
      for (const [name, a] of Object.entries(old)) E.attributes.push({ name, itemSize: a.itemSize, size: a.array.BYTES_PER_ELEMENT, normalized: a.normalized, type: typeOf(gl, a.array), buffer: buffer(0, false, a.array) });
      if (index) E.index = { size: iw, type: typeOf(gl, index.array), buffer: buffer(0, true, index.array), bare: new index.array.constructor(0) };
      show(batch, E); for (const a of Object.values(old)) free(a.array); free(index?.array); return old.position.count * wide + (index ? index.count * iw : 0); // (now, and not when the browser next looks: see free())
    }
    // what stays moves together at the start; the rest gets half as much room as will be needed at the most crowded place, or grows
    let v = 0, x = 0; const rest = [];
    for (let i = 0; i < n; i++) { if (goes[i]) { rest.push(i); continue; } v += info[i].vertexCount; x += index ? info[i].indexCount : 0; }
    let needV = 0, needX = 0; for (const i of rest) { needV += info[i].vertexCount; needX += index ? info[i].indexCount : 0; }
    const share = (need) => Math.max(3000, Math.ceil(need * 0.08)), spareV = share(needV), spareX = index ? share(needX) : 0;
    E.verts = v + spareV; E.indices = x + spareX;
    for (const [name, a] of Object.entries(old)) E.attributes.push({ name, itemSize: a.itemSize, size: a.array.BYTES_PER_ELEMENT, normalized: a.normalized, type: typeOf(gl, a.array), buffer: buffer(E.verts * a.itemSize * a.array.BYTES_PER_ELEMENT, false) });
    if (index) E.index = { size: 4, type: gl.UNSIGNED_INT, buffer: buffer(E.indices * 4, true), bare: new Uint32Array(0) };
    const stays = index ? new Uint32Array(x) : null;
    { let vo = 0, xo = 0;
      for (let i = 0; i < n; i++) {
        if (goes[i]) continue;
        let j = i + 1, count = info[i].vertexCount; while (j < n && !goes[j] && info[j].vertexStart === info[i].vertexStart + count) count += info[j++].vertexCount; // side by side: in one go
        for (const k of E.attributes) { const a = old[k.name]; send(k.buffer, vo * a.itemSize * k.size, a.array, info[i].vertexStart * a.itemSize, count * a.itemSize); }
        for (let q = i, V = vo; q < j; q++) {
          const p = info[q], by = V - p.vertexStart;
          if (index) { for (let m = 0; m < p.indexCount; m++) stays[xo + m] = index.array[p.indexStart + m] + by; batch.moveTo(q, xo); xo += p.indexCount; } else batch.moveTo(q, V);
          V += p.vertexCount;
        }
        vo += count; i = j - 1;
      }
      if (index) { send(E.index.buffer, 0, stays); free(stays); }
    }
    E.room = createRoom(v, spareV); E.rows = index ? createRoom(x, spareX) : null; E.goes = Int32Array.from(rest); E.place = new Int32Array(rest.length * 2);
    const parts = new Int32Array(rest.length * 4); rest.forEach((i, r) => { const p = info[i]; parts.set([p.vertexStart, p.vertexCount, index ? p.indexStart : 0, index ? p.indexCount : 0], r * 4); batch.moveTo(i, -1); });
    const own = (a) => (a.byteLength === a.buffer.byteLength ? a : a.slice()), arrays = E.attributes.map((k) => ({ array: own(old[k.name].array), itemSize: k.itemSize })), rows = index ? own(index.array) : null;
    const w = workers.reduce((a, b) => (b.left < a.left ? b : a)); E.port = w.port;
    E.port.postMessage({ take: E.id, arrays, index: rows, parts }, [...arrays.map((a) => a.array.buffer), ...(rows ? [rows.buffer] : [])]);
    list.push(E); show(batch, E); sure = -1; E.given = old.position.count * wide + (index ? index.count * iw : 0); unpacked += E.given; w.left += E.given;
    numbers.room += spareV * wide + spareX * 4;
    return gives;
  }

  /** Any other mesh that nobody changes: to the card at once, and not only when it is first drawn (as src/let-go.js does, whose meshes wait here until the end of the start). */
  const shared = new WeakMap(), empty = new Map(); // two meshes may have the same corners
  function sendOne(o) {
    const g = o.geometry, arrays = fixedArrays(o); if (!arrays || arrays.some((a) => !a.array.length)) return 0;
    atOnce(measure(o)); let bytes = 0;
    const ours = (a, index) => {
      if (shared.has(a)) return shared.get(a);
      const T = a.array.constructor; if (!empty.has(T)) empty.set(T, new T(0));
      const b = new THREE.GLBufferAttribute(buffer(0, index, a.array), typeOf(gl, a.array, a.isFloat16BufferAttribute), a.itemSize, a.array.BYTES_PER_ELEMENT, a.count, a.normalized);
      b.name = a.name; b.array = empty.get(T); b.gpuType = a.gpuType; bytes += a.array.byteLength; shared.set(a, b); return b;
    };
    const had = { ...g.attributes }, index = g.index; g.dispose();
    for (const [k, a] of Object.entries(had)) g.setAttribute(k, ours(a, false));
    if (index && arrays.includes(index)) g.index = ours(index, true);
    return bytes;
  }

  /** More room for a batch: the card copies what is there. */
  function grow(E, v, x) {
    const moreV = v ? Math.ceil(Math.max(v, E.room.size * 0.4)) : 0, moreX = x ? Math.ceil(Math.max(x, E.rows.size * 0.4)) : 0, copy = (k, was, now, index) => {
      const b = buffer(now, index); gl.bindBuffer(gl.COPY_READ_BUFFER, k.buffer); gl.bindBuffer(gl.COPY_WRITE_BUFFER, b); gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, 0, 0, was);
      gl.bindBuffer(gl.COPY_READ_BUFFER, null); gl.bindBuffer(gl.COPY_WRITE_BUFFER, null); gl.deleteBuffer(k.buffer); k.buffer = b; numbers.room += now - was;
    };
    if (moreV) { for (const k of E.attributes) copy(k, E.verts * k.itemSize * k.size, (E.verts + moreV) * k.itemSize * k.size, false); E.verts += moreV; E.room.more(moreV); }
    if (moreX) { copy(E.index, E.indices * 4, (E.indices + moreX) * 4, true); E.indices += moreX; E.rows.more(moreX); }
    numbers.grown++; show(E.batch, E);
  }
  function leave(E, r) {
    const i = E.goes[r], p = E.batch._geometryInfo[i];
    E.batch.moveTo(i, -1); E.room.give(E.place[r * 2], p.vertexCount); E.rows?.give(E.place[r * 2 + 1], p.indexCount); E.state[i] = AWAY; numbers.here--;
  }
  const want = []; // [how near, batch, part], anew at every look
  function look() {
    want.length = 0;
    for (const E of list) {
      const { batch, goes, state } = E, bx = batch.chunks.box;
      for (let r = 0; r < goes.length; r++) {
        const i = goes[r], far = culling.farOf(batch, i); if (state[i] === AWAY && !(far > 0)) continue;
        const o = i * 6, dx = Math.max(bx[o] - at.x, 0, at.x - bx[o + 3]), dy = Math.max(bx[o + 1] - at.y, 0, at.y - bx[o + 4]), dz = Math.max(bx[o + 2] - at.z, 0, at.z - bx[o + 5]), d = Math.sqrt(dx * dx + dy * dy + dz * dz), near = far > 0 && d < far + AHEAD;
        if (near) { if (state[i] === AWAY) want.push([d - far, E, r]); else if (state[i] === UNWANTED) state[i] = ASKED; } else if (!(far > 0) || d > far + AHEAD + BEHIND) { if (state[i] === HERE) leave(E, r); else if (state[i] === ASKED) state[i] = UNWANTED; }
      }
    }
    if (!want.length) return;
    want.sort((a, b) => a[0] - b[0]);
    for (const [, E, r] of want) {
      const i = E.goes[r], p = E.batch._geometryInfo[i]; let v = E.room.take(p.vertexCount), x = E.rows ? E.rows.take(p.indexCount) : 0;
      if (v < 0 || x < 0) { grow(E, v < 0 ? p.vertexCount : 0, x < 0 ? p.indexCount : 0); if (v < 0) v = E.room.take(p.vertexCount); if (x < 0) x = E.rows.take(p.indexCount); }
      E.place[r * 2] = v; E.place[r * 2 + 1] = x; E.state[i] = ASKED; waiting++; numbers.asked++;
      E.port.postMessage({ part: r, of: E.id, base: v });
    }
    want.length = 0;
  }
  /** Sends one part that has come; the bytes. */
  function bring({ of, part: r, bytes }) {
    const E = list[of], i = E.goes[r], p = E.batch._geometryInfo[i], dropped = E.state[i] === UNWANTED; waiting--;
    E.state[i] = HERE; numbers.here++; if (dropped || !bytes) { leave(E, r); return 0; }
    let o = 0; for (const k of E.attributes) { const n = p.vertexCount * k.itemSize * k.size; send(k.buffer, E.place[r * 2] * k.itemSize * k.size, bytes, o, n); o += n + 3 & ~3; }
    if (E.index) send(E.index.buffer, E.place[r * 2 + 1] * 4, bytes, o, p.indexCount * 4);
    E.batch.moveTo(i, E.index ? E.place[r * 2 + 1] : E.place[r * 2]);
    if (E.batch.chunks.shadow[i] === 1) { numbers.waited++; tardy = true; }
    return bytes.length;
  }
  let tardy = false;

  return {
    numbers, ready,
    get waiting() { return waiting; },
    calm() { if (unpacked <= BACKLOG) return null; const t = performance.now(); heard = t; return new Promise((ok) => {
      const look = setInterval(() => { if (performance.now() - heard < patience) return; console.warn('[stow] the workers say nothing: the rest stays on the graphics card'); stop(); unpacked = 0; rest(); }, 1000);
      calmed.push(() => { clearInterval(look); numbers.calm += performance.now() - t; ok(); });
    }); },
    /** Takes what is new under root, but for those keep(mesh) is true of. Returns the bytes that are no longer kept here. */
    take(root, keep = () => false) {
      if (!answers) return 0;
      let bytes = 0;
      for (const b of findChunkedBatches(root)) if (!taken.has(b) && b._geometryInfo && b.chunks.managed && !keep(b)) { taken.add(b); bytes += takeOne(b); }
      root.traverse((o) => { if (o.isMesh && !o.chunks && o.geometry && !taken.has(o.geometry) && !keep(o)) { taken.add(o.geometry); bytes += sendOne(o); } });
      numbers.saved += bytes; return bytes;
    },
    /** most: bytes to send in this picture. */
    update(camera, most = PICTURE) {
      if (!list.length) return;
      eye.setFromMatrixPosition(camera.matrixWorld);
      if (sure !== culling.looks || eye.distanceToSquared(at) > STEP * STEP) { sure = culling.looks; at.copy(eye); look(); }
      let sum = 0, k = 0; while (k < arrived.length && sum < most) sum += bring(arrived[k++]);
      if (k) arrived.splice(0, k);
      if (tardy && !waiting) { tardy = false; late(); }
    },
    /** For tests: where every part of a batch that comes and goes stands. */
    of(batch) { return list.find((E) => E.batch === batch) ?? null; },
  };
}

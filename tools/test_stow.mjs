// What is only near on the graphics card where memory is short (src/stow.js): node tools/test_stow.mjs (2 s)
// The card is stood in for by arrays, the worker by its own code on this thread.
import * as THREE from 'three';
import { ChunkedBatch } from '../src/chunks.js';
import { createRoom } from '../src/stow-room.js';

let bad = 0; const check = (ok, what) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), int = (n) => Math.floor(rnd() * n);

// ---- places in a buffer
{
  const room = createRoom(50, 1000), own = new Map(); let clash = 0, lost = 0, full = 1000;
  for (let t = 0; t < 20_000; t++) {
    if (own.size && rnd() < 0.5) { const k = [...own.keys()][int(own.size)]; room.give(k, own.get(k)); own.delete(k); }
    else { const n = 1 + int(60), a = room.take(n); if (a >= 0) { for (const [b, m] of own) if (a < b + m && b < a + n) clash++; if (a < 50 || a + n > 50 + full) clash++; own.set(a, n); } else if (room.gaps().some(([, l]) => l >= n)) lost++; }
    if (t === 9_000) { room.more(300); full += 300; }
    const gaps = room.gaps(); if (gaps.some(([a, l], i) => i && a <= gaps[i - 1][0] + gaps[i - 1][1])) lost++;
  }
  for (const [a, n] of own) room.give(a, n);
  check(clash === 0 && lost === 0, 'nobody is given a place twice, and no gap is overlooked (20,000 times)');
  check(room.gaps().length === 1 && room.free === 1300 && room.gaps()[0][0] === 50, 'when all have gone the room is whole again');
}

// ---- the card, as arrays
const T = { ARRAY_BUFFER: 1, ELEMENT_ARRAY_BUFFER: 2, COPY_READ_BUFFER: 3, COPY_WRITE_BUFFER: 4, VERTEX_ARRAY_BINDING: 5, STATIC_DRAW: 6, FLOAT: 7, SHORT: 8, UNSIGNED_SHORT: 9, BYTE: 10, UNSIGNED_BYTE: 11, UNSIGNED_INT: 12, INT: 13 };
function fakeCard() {
  const bound = {}, card = { bytes: 0, most: 0, kinds: new WeakMap(), faults: 0, vao: 'three' };
  const gl = { ...T, getParameter: () => card.vao, bindVertexArray: (v) => { card.vao = v; }, createBuffer: () => ({ data: null }), deleteBuffer: (b) => { card.bytes -= b.data.length; b.data = null; },
    bindBuffer(t, b) { if (b && t === T.ELEMENT_ARRAY_BUFFER && card.vao !== null) card.faults++; if (b && t <= 2) { const k = card.kinds.get(b); if (k && k !== t) card.faults++; card.kinds.set(b, t); } else if (b && !card.kinds.has(b)) card.faults++; bound[t] = b; },
    bufferData(t, d) { const b = bound[t], data = typeof d === 'number' ? new Uint8Array(d) : new Uint8Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)); card.bytes += data.length - (b.data?.length ?? 0); card.most = Math.max(card.most, card.bytes); b.data = data; },
    bufferSubData(t, at, d, from = 0, n = d.length) { const B = d.BYTES_PER_ELEMENT, s = new Uint8Array(d.buffer, d.byteOffset + from * B, n * B); if (at + s.length > bound[t].data.length) card.faults++; bound[t].data.set(s, at); },
    copyBufferSubData(a, b, i, o, n) { bound[b].data.set(bound[a].data.subarray(i, i + n), o); } };
  return { gl, card };
}
// the worker's own code, on this thread: messages keep their order and come later
const inbox = []; let busy = 0;
globalThis.self = { postMessage: (m) => inbox.push(m) };
await import('../src/stow-worker.js');
const says = inbox.splice(0); let comes = true; // (comes: the script of the worker is there)
globalThis.Worker = class { constructor() { globalThis.__stowWorker = this; const there = comes; setTimeout(() => { if (there) this.onmessage({ data: says[0] }); else this.onerror({}); }, 0); } terminate() {} postMessage(m, move = []) { busy++; const c = structuredClone(m, { transfer: move }); setTimeout(() => Promise.resolve(globalThis.self.onmessage({ data: c })).finally(() => { busy--; }), 0); } };
const calm = async () => { for (let i = 0; i < 400; i++) { await new Promise((ok) => setTimeout(ok, 1)); while (inbox.length) globalThis.__stowWorker.onmessage({ data: inbox.shift() }); if (!busy && !inbox.length) break; } };
const { createStow } = await import('../src/stow.js');

// ---- a street of a hundred and fifty pieces of any size, indexed or not
function street(indexed, n) {
  const parts = [];
  for (let i = 0; i < n; i++) {
    const quads = 6 + int(60), pos = [], nor = [], col = [], idx = []; const x0 = i * 12, far = i % 5 === 0 ? 1000 : 60;
    for (let q = 0; q < quads; q++) { const x = x0 + rnd() * 10, y = rnd() * 8, z = rnd() * 20, c = [[x, y, z], [x + 1, y, z], [x + 1, y + 1, z], [x, y + 1, z]], put = (k) => { pos.push(...c[k]); nor.push(0, 0, 1); col.push(rnd(), rnd(), rnd()); }; if (indexed) { const o = pos.length / 3; [0, 1, 2, 3].forEach(put); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); } else [0, 1, 2, 0, 2, 3].forEach(put); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); if (indexed) g.setIndex(idx); parts.push({ geometry: g, kind: far === 60 ? 'small' : 'wall', far });
  }
  return new ChunkedBatch(parts, new THREE.MeshBasicMaterial(), indexed ? 'indexed' : 'plain', { facing: indexed, small: true });
}
for (const indexed of [true, false]) {
  const name = indexed ? 'with indices' : 'without', batch = street(indexed, 1500), C = batch.chunks, n = C.count, info = batch._geometryInfo; C.managed = true;
  const A = Object.fromEntries(Object.entries(batch.geometry.attributes).map(([k, a]) => [k, { array: a.array.slice(), size: a.itemSize }])), I = batch.geometry.index?.array.slice(), was = info.map((g) => ({ v: g.vertexStart, n: g.vertexCount, i: g.indexStart, m: g.indexCount, start: g.start, count: g.count }));
  const { gl, card } = fakeCard(), culling = { looks: 1, farOf: (b, i) => C.far[i], reachOf: (b, i) => C.far[i] }; let late = 0;
  const stow = createStow({ renderer: { getContext: () => gl }, culling, late: () => { late++; } }), all = Object.values(batch.geometry.attributes).reduce((s, a) => s + a.array.byteLength, 0) + (I?.byteLength ?? 0), early = stow.take(batch), there = await stow.ready, saved = stow.take(batch);
  const camera = new THREE.PerspectiveCamera(), E = stow.of(batch), goes = new Set(E.goes);
  check(!early && there, `${name}: nothing is given away before the workers answer`);
  check(saved > all * 0.7 && card.bytes < all * 0.45, `${name}: ${(all / 1e6).toFixed(1)} MB of corners, ${(card.bytes / 1e6).toFixed(1)} on the card`);
  /** Every corner of every triangle of a part as the card has it, against what it was. */
  const buffers = () => { const g = batch.geometry, of = {}; for (const [k, a] of Object.entries(g.attributes)) of[k] = new A[k].array.constructor(a.buffer.data.buffer); return { of, ix: g.index ? new Uint32Array(g.index.buffer.data.buffer) : null }; };
  const same = (i, { of, ix }) => { const p = was[i], first = batch._first[i]; for (let t = 0; t < p.count; t++) { const from = I ? I[p.start + t] : p.start + t, to = ix ? ix[first + t] : first + t; for (const [k, a] of Object.entries(A)) for (let c = 0; c < a.size; c++) if (a.array[from * a.size + c] !== of[k][to * a.size + c]) return false; } return true; };
  let wrong = 0, missing = 0, seen = 0, kept = 0, most = 0;
  for (let t = 0; t < 60; t++) {
    camera.position.x = t < 40 ? t * 21 : rnd() * n * 12; camera.updateMatrixWorld();
    for (let i = 0; i < n; i++) { const x = i * 6, d = Math.max(C.box[x] - camera.position.x, 0, camera.position.x - C.box[x + 3]); C.shadow[i] = d < C.far[i] ? 1 : 0; }
    if (t === 10) for (let k = 0; k < 4000 && !stow.numbers.packed; k++) { await new Promise((ok) => setTimeout(ok, 5)); await calm(); } // (the first were given out before they were packed)
    stow.update(camera); await calm(); for (let k = 0; k < 30 && (stow.waiting || k < 2); k++) { stow.update(camera, k > 20 ? Infinity : undefined); await calm(); }
    const B = buffers();
    for (let i = 0; i < n; i++) { const there = batch._first[i] !== 0xffffffff; if (C.shadow[i] && !there) missing++; if (there) { seen++; if ((i + t) % 7 === 0 && !same(i, B)) wrong++; if (info[i].count !== was[i].count) wrong++; } else if (info[i].count) wrong++; if (there && goes.has(i)) { const x = i * 6, d = Math.max(C.box[x] - camera.position.x, 0, camera.position.x - C.box[x + 3]); if (d > 60 + 30 + 18 + 4) kept++; } }
    most = Math.max(most, card.bytes);
  }
  check(missing === 0 && seen > 1000, `${name}: whatever is near is there, walking and after 20 leaps (${seen} times looked)`);
  check(wrong === 0, `${name}: and is what it was, corner by corner`);
  check(kept === 0, `${name}: what was left behind has given up its place`);
  check(most < all * 0.45 && card.faults === 0 && card.vao === 'three', `${name}: never more than ${(most / 1e6).toFixed(1)} MB on the card, no buffer used for two things, nobody's bindings changed`);
  check(stow.numbers.packed > 0 && stow.numbers.packed < all / 2.5, `${name}: packed away it takes ${(stow.numbers.packed / 1e6).toFixed(2)} MB`);
  // asked for, and left before it has come
  camera.position.x = 6000; camera.updateMatrixWorld(); stow.update(camera); camera.position.x = 0; camera.updateMatrixWorld(); stow.update(camera); await calm(); for (let k = 0; k < 20; k++) { stow.update(camera, Infinity); await calm(); }
  const free = E.room.free + [...E.goes].reduce((s, i) => s + (batch._first[i] !== 0xffffffff ? was[i].n : 0), 0);
  check(stow.waiting === 0 && free === E.room.size, `${name}: who turns round before it has come leaves no place behind`);
}
// a batch with nothing small goes to the card whole, and its arrays go
{
  const batch = street(true, 40); batch.chunks.managed = true; const { gl, card } = fakeCard(), all = Object.values(batch.geometry.attributes).reduce((s, a) => s + a.array.byteLength, 0) + batch.geometry.index.array.byteLength, first = [...batch._first];
  const stow = createStow({ renderer: { getContext: () => gl }, culling: { looks: 1, farOf: () => 1000, reachOf: () => 1000 } });
  await stow.ready;
  check(stow.take(batch) === all && card.bytes === all && batch.geometry.attributes.position.array === undefined && first.every((x, i) => x === batch._first[i]), 'a batch that stays is sent at once, as it is');
  check(stow.take(batch) === 0, 'and only once');
}
{ // the site has just been updated, and the worker's script is gone
  comes = false; const batch = street(true, 300), { gl, card } = fakeCard(), warn = console.warn; batch.chunks.managed = true; console.warn = () => {};
  const stow = createStow({ renderer: { getContext: () => gl }, culling: { looks: 1, farOf: () => 60, reachOf: () => 60 } }), there = await stow.ready, saved = stow.take(batch); stow.update(new THREE.PerspectiveCamera()); console.warn = warn;
  check(!there && !saved && !card.bytes && batch.geometry.attributes.position.array.length > 0 && !stow.waiting, 'a worker that does not come: everything stays where it was, and nobody waits'); comes = true;
}
for (const [what, Kind] of [['a browser that lets no worker begin', class { constructor() { throw new Error('blocked'); } }], ['a worker that never says a word', class { postMessage() {} terminate() { this.over = true; } }]]) { // the start of the game waits for stow.ready
  const was = globalThis.Worker, warn = console.warn, batch = street(true, 300), { gl, card } = fakeCard(); batch.chunks.managed = true; globalThis.Worker = Kind; console.warn = () => {};
  const stow = createStow({ renderer: { getContext: () => gl }, culling: { looks: 1, farOf: () => 60, reachOf: () => 60 }, patience: 20 }), there = await Promise.race([stow.ready.catch(() => 'broke'), new Promise((ok) => setTimeout(ok, 3000, 'waits'))]); console.warn = warn; globalThis.Worker = was;
  check(there === false && !stow.take(batch) && !card.bytes && batch.geometry.attributes.position.array.length > 0, `${what}: the game goes on, and everything stays where it was`);
}
console.log(bad ? `${bad} FAILED` : 'all fine'); process.exit(bad ? 1 : 0);

// src/first-draw.js, gently() and src/send-pieces.js against a driver made of numbers: every shader is drawn with in just the way the game
// will draw with it, no question is asked while the driver has work, and a large buffer arrives whole though it goes in pieces.
//   node tools/test_first_draw.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFirstDraw, gently } from '../src/first-draw.js';
import { sendPieces } from '../src/send-pieces.js';

/** A driver that takes its time over what it is given; a question asked meanwhile stands still until it is through (`stood`). */
function machine() {
  let t = 0, free = 0, stood = 0, frame = 0, into = null, last = null; const draws = [], programs = [], props = new WeakMap(), at = new Map();
  const give = (ms) => { free = Math.max(free, t) + ms; }, ask = () => { const w = Math.max(0, free - t); stood += w; t += w; };
  const known = { SYNC_STATUS: 1, SIGNALED: 2, LINK_STATUS: 4, ACTIVE_UNIFORMS: 5, FLOAT: 0x1406, isContextLost: () => false, flush() {}, deleteSync() {}, fenceSync: () => ({ at: Math.max(free, t) }), getSyncParameter: (f) => (t >= f.at ? 2 : 0),
    getProgramParameter: () => { ask(); return 0; }, getUniform: () => { ask(); return 0; }, getActiveUniform: () => { ask(); return null; }, getParameter: () => 32, createVertexArray: () => ({}), createBuffer: () => ({}),
    useProgram: (p) => { last = p; }, enableVertexAttribArray: (i) => at.set(i, ''), disableVertexAttribArray: (i) => at.delete(i), vertexAttribPointer: (i, n, type, norm, stride) => at.set(i, `${n}/${type}/${norm}/${stride}`), drawArrays: () => { draws.push({ p: last, format: into && `${into.texture.type} ${into.texture.format} ${into.depthBuffer} ${into.stencilBuffer} ${into.samples}`, at: [...at].map((x) => x.join(':')).sort().join(' '), blending: mat?.blending ?? null }); give(1); } };
  let mat = null;
  const gl = new Proxy(known, { get: (o, k) => o[k] ?? (() => 0) });
  const program = (material, reads) => {
    const p = { id: programs.length, program: { n: programs.length }, readyAt: 0, isReady: () => t >= p.readyAt, getUniforms: () => { if (!p.u) { ask(); p.u = { map: {} }; } return p.u; }, getAttributes: () => { if (!p.a) { ask(); p.a = reads; } return p.a; } };
    programs.push(p); give(5); p.readyAt = free - 2; // (it says so before the driver is through with the rest)
    const of = props.get(material) ?? { programs: new Map() }; of.programs.set(`k${p.id}`, p); of.currentProgram = p; props.set(material, of); return p;
  };
  const reads = new WeakMap();
  const renderer = { info: { programs, render: { get frame() { return frame; } } }, properties: { get: (m) => props.get(m) ?? {} }, state: { setMaterial: (m) => { mat = m; } }, getContext: () => gl, getRenderTarget: () => into, setRenderTarget: (r) => { into = r; }, resetState() { at.clear(); mat = null; },
    compile(scene) { scene.traverse((o) => { if (o.material && !props.get(o.material)) program(o.material, reads.get(o.material) ?? { position: { location: 0, locationSize: 1 } }); }); }, picture(ms) { frame++; give(ms); } };
  return { gl, renderer, reads, draws, give, pause: async (ms) => { t += ms || 0.1; }, now: () => t, get stood() { return stood; } };
}
const mesh = (material, more = {}) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); for (const [k, a] of Object.entries(more)) g.setAttribute(k, a); return new THREE.Mesh(g, material); };
const like = { texture: { type: THREE.HalfFloatType, format: THREE.RGBAFormat }, samples: 4, depthBuffer: true, stencilBuffer: true };

{ // each in the way it was asked for: target, layout, blending; once for each way; what nobody has said the use of only when somebody waits
  const m = machine(), a = new THREE.MeshBasicMaterial(), b = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending });
  m.reads.set(a, { position: { location: 0, locationSize: 1 }, normal: { location: 2, locationSize: 1 } });
  const draw = createFirstDraw(m.renderer, like, { now: m.now, pause: m.pause }), scene = new THREE.Scene(), bytes = () => new THREE.BufferAttribute(new Int8Array(12), 4, true), floats = () => new THREE.BufferAttribute(new Float32Array(9), 3);
  scene.add(mesh(a, { normal: bytes() }), mesh(a, { normal: floats() }), mesh(a, { normal: bytes(), color: floats() }), mesh(b)); // (the third has more, but the shader does not read it)
  m.renderer.setRenderTarget(like); m.renderer.compile(scene); m.renderer.setRenderTarget(null);
  m.renderer.info.programs.push({ id: 99, program: { n: 99 } });
  m.renderer.picture(40);
  assert.equal(await draw(), true); assert.equal(m.stood, 0, 'asked while the driver had work');
  const of = (n) => m.draws.filter((d) => d.p.n === n), format = `${THREE.HalfFloatType} ${THREE.RGBAFormat} true true 4`;
  assert.deepEqual(of(0).map((d) => d.at), ['0:3/5126/false/12 2:4/5120/true/4', '0:3/5126/false/12 2:3/5126/false/12']);
  assert.deepEqual(of(1).map((d) => d.blending), [THREE.AdditiveBlending]); assert.ok(m.draws.every((d) => d.format === format), m.draws[0].format);
  assert.equal(of(99).length, 0); assert.equal(m.renderer.getRenderTarget(), null);
  await draw(true); assert.equal(of(99).length, 1); assert.equal(m.draws.length, 4);
  m.renderer.setRenderTarget(like); m.renderer.compile(scene); await draw(true); assert.equal(m.draws.length, 4); // nothing new
}
{ // Firefox: a program is a program, in the order they come
  const m = machine(), draw = createFirstDraw(m.renderer, like, { now: m.now, pause: m.pause, patient: { take: () => true, give() {} } }), scene = new THREE.Scene(), a = new THREE.MeshBasicMaterial();
  scene.add(mesh(a), mesh(a, { normal: new THREE.BufferAttribute(new Int8Array(12), 4) }), mesh(new THREE.MeshBasicMaterial()));
  m.renderer.setRenderTarget(like); m.renderer.compile(scene); await draw(); assert.deepEqual(m.draws.map((d) => d.p.n), [0, 1]);
}
{ // steps that draw with a shader of their own wait for it without a stop, and give back what they made
  const m = machine(), a = new THREE.MeshBasicMaterial(), scene = new THREE.Scene(); scene.add(mesh(a)); let known = false;
  const made = await gently(m.renderer, { pause: m.pause })((function* () { m.renderer.compile(scene); m.give(30); yield a; known = !!m.renderer.properties.get(a).currentProgram.u; yield; return 'made'; })());
  assert.equal(made, 'made'); assert.ok(known); assert.equal(m.stood, 0);
}
{ // in pieces: all of it arrives, also when it is changed, let go or thrown away meanwhile; what is small or changes goes as ever
  const bound = {}, sizes = [], gl = { ARRAY_BUFFER: 1, ELEMENT_ARRAY_BUFFER: 2, COPY_WRITE_BUFFER: 3, STATIC_DRAW: 4, DYNAMIC_DRAW: 5 };
  const proto = { bindBuffer(t, b) { bound[t] = b; }, bufferData(t, d) { bound[t].bytes = typeof d === 'number' ? new Uint8Array(d) : new Uint8Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)); sizes.push(typeof d === 'number' ? 0 : d.byteLength); },
    bufferSubData(t, at, d, from = 0, n = d.length - from) { const b = new Uint8Array(d.buffer, d.byteOffset + from * d.BYTES_PER_ELEMENT, n * d.BYTES_PER_ELEMENT); bound[t].bytes.set(b, at); sizes.push(b.length); }, deleteBuffer() {} };
  Object.setPrototypeOf(gl, proto);
  const P = sendPieces(gl, { least: 1000, piece: 300 }), put = (t, d, usage = gl.STATIC_DRAW) => { const b = {}; gl.bindBuffer(t, b); gl.bufferData(t, d, usage); return b; };
  const numbers = (n) => Float32Array.from({ length: n + 3 }, (_, i) => i * 1.5).subarray(3), same = (b, a) => assert.deepEqual(b.bytes, new Uint8Array(a.buffer.slice(a.byteOffset, a.byteOffset + a.byteLength)));
  const small = put(1, numbers(100)), moving = put(1, numbers(600), gl.DYNAMIC_DRAW); same(small, numbers(100)); same(moving, numbers(600)); assert.equal(P.waiting, 0);
  const walls = numbers(1000), w = put(1, walls), index = Uint32Array.from({ length: 500 }, (_, i) => i), x = put(2, index), thrown = put(1, numbers(700));
  assert.equal(P.waiting, 4000 + 2000 + 2800); sizes.length = 0;
  assert.equal(P.send(500), 600); assert.ok(sizes.every((n) => n <= 300));
  gl.deleteBuffer(thrown); assert.equal(P.waiting, 5400);
  gl.bindBuffer(1, w); gl.bufferSubData(1, 8, new Float32Array([7, 8])); walls.set([7, 8], 2); same(w, walls); assert.equal(P.waiting, 2000);
  while (P.waiting) assert.ok(P.send(700) > 0); same(x, index);
  const late = put(1, walls); P.stop(); same(late, walls); assert.ok(!Object.hasOwn(gl, 'bufferData') && gl.bufferData === proto.bufferData);
}
console.log('first draw: ok');

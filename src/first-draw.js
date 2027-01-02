// A graphics driver finishes a shader when something is drawn with it for the first time, however long ago it was asked
// for: half of the game's hundred and more shaders (the night, the insides, cars, the close tiers) were first drawn in the
// middle of the game, and on graphics inside a processor each of them stopped it. So one triangle without any area is
// drawn with every one of them behind the loading screen. Fences tell how far the driver is; nothing here waits for it.
//
// What the driver makes then is good for one sort of drawing only. On a Mac Chrome draws through ANGLE on Metal, and there a shader
// becomes a "pipeline state" for these formats of the target (depth and stencil too), samples, blending, colour mask and this layout of
// the corners' numbers, made at the first draw that needs it. (ANGLE: ContextMtl::checkIfPipelineChanged, ProgramExecutableMtl::setupDraw;
// mtl_pipeline_cache.h keeps 128 of them.) A triangle drawn in any other way made one that nobody used, and the picture made its own. So
// whoever asks for shaders (renderer.compile) is listened to here: for each program what it will draw and into what, and the triangle is
// drawn in just that way, once for each way there is. Firefox, where a program is a program, gets one triangle each.
//
// Nothing is asked of the driver either while it has work: every answer but "is it ready" and "is the fence through" comes after all that
// was handed over before (a MacBook M4, 1 January 2027: 25 to 46 ms, four times). Test: node tools/test_first_draw.mjs
import * as THREE from 'three';

const STILL = 75;      // s without one that is finished: go on without the rest (an Intel chip took 35 s for its first eight; who gives up too early stands still in every picture after)
const MOST = 240;      // s in all
const TOGETHER = 8;    // shaders between two fences, where the browser can say which are ready: one at a time took a second longer in all
const PAUSE = 4;       // ms between two looks at a driver that takes longer

const channel = typeof MessageChannel === 'undefined' ? null : new MessageChannel(), turns = [];
if (channel) { channel.port1.onmessage = () => turns.shift()?.(); channel.port1.unref?.(); channel.port2.unref?.(); }
/** 0: the next turn of the page (a timer would take 4 ms at least). */
const wait = (ms) => new Promise((ok) => { if (ms || !channel) setTimeout(ok, ms); else { turns.push(ok); channel.port2.postMessage(0); } });

/** When the graphics are through with everything asked of them so far; the page goes on meanwhile. */
async function through(gl, pause) {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
  for (let looks = 0; !gl.isContextLost() && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED;) await pause(looks++ < 4 ? 0 : PAUSE);
  gl.deleteSync(fence);
}
/**
 * Runs the steps of something that draws with shaders of its own (src/look-grain.js, src/clouds.js, src/trees/pictures.js) without a stop:
 * a material that they yield is waited for until it is made and all that three.js asks about it is known; a bare yield lets the page go on.
 * Returns what the steps return.
 */
export const gently = (renderer, { pause = wait } = {}) => async (steps) => {
  const gl = renderer.getContext();
  for (;;) {
    const { done, value } = steps.next(); if (done) return value;
    const p = value && renderer.properties.get(value).currentProgram;
    if (!p) { await pause(0); continue; }
    while (!gl.isContextLost() && p.program && !p.isReady()) await pause(PAUSE);
    await through(gl, pause);
    if (p.program && !gl.isContextLost()) { p.getUniforms(); p.getAttributes(); }
  }
};

/**
 * @param {THREE.WebGLRenderer} renderer
 * @param {THREE.WebGLRenderTarget} like  the target the game draws into: the driver looks at its format too
 * @returns {(tell?: ((done: number, all: number) => void) | true) => Promise<boolean>} goes on until every shader there is has been
 *          drawn with; false: it gave up, the driver is still busy. Call it whenever new ones may have come and leave it to
 *          run beside other work; who waits for it gives `tell` (or true): then also those nobody has said the use of
 */
export function createFirstDraw(renderer, like, { now = () => performance.now(), pause = wait, patient = null } = {}) {
  const seen = new WeakSet(), gl = renderer.getContext(), uses = patient || !renderer.compile ? null : listen(renderer);
  let run = null, say = null, was = null, all = false, done = 0, began = 0, last = 0;
  const ready = (p) => p.program && !seen.has(p) && (p.isReady?.() ?? true);
  /** The next to draw: [program, use or null]; null: none is ready. */
  function next() {
    const list = renderer.info.programs;
    if (!uses) { const p = list.find(ready); return p ? [p, null] : null; }
    for (const p of list) { const todo = uses.get(p); if (todo?.length && p.program && (p.isReady?.() ?? true)) return [p, todo.shift()]; }
    const p = all ? list.find(ready) : null;
    return p ? [p, null] : null;
  }
  const left = () => renderer.info.programs.some((p) => p.program && (uses?.get(p)?.length || ((all || !uses) && !seen.has(p))));
  async function go() {
    await null; // (`run` is set by now)
    const targets = new Map(), ways = new Set(), asked = new WeakSet(), usual = formatOf(like); // ways: drawn in just this way already
    const handed = () => `${renderer.info.render?.frame} ${renderer.info.programs.length}`; // changes with every picture and every new shader
    const lot = []; let fence = null, drew = false, fresh = 0, tries = 0, clean = '', mark = '', looks = 0, given = false, vao = null, numbers = null;
    while (fence || lot.length || left()) {
      if (!fence) { // a few at a time: whatever is asked of the driver meanwhile would wait for the shaders it is at
        if (!lot.length) while (lot.length < (uses ? TOGETHER : 1)) { const one = next(); if (one) lot.push(one); if (!one?.[1]) break; }
        if (lot.length && (patient?.take() ?? true)) { // (src/patient-programs.js: nothing else is handed over until these are drawn)
          // The first question about a program waits until the driver is through with all that was handed over before, pictures and other
          // shaders, whatever isReady() says of this one (on a MacBook 25 to 46 ms each). So a fence first, and the question after it.
          drew = patient || lot.every(([p]) => asked.has(p)) || handed() === clean || tries > 2;
          if (drew) {
            let on = false; was = renderer.getRenderTarget(); fresh = tries = 0;
            for (const [p] of lot) if (p.program) { p.getUniforms?.(); p.getAttributes?.(); readBy(gl, p); asked.add(p); } // what three.js asks about a program when it first draws with it: of all of them before the first is drawn with (in Firefox each question waits for all that was handed over, a whole picture in the end)
            for (const [p, use] of lot) if (p.program && draw(p, use)) on = true;
            lot.length = 0; if (!on) { done += fresh; continue; }
          } else tries++;
          fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); looks = 0; mark = handed();
          gl.flush();
          if (drew) { renderer.resetState(); renderer.setRenderTarget(was); } // three.js knows nothing of what was set here
        } else if (!lot.length) patient?.give(); // all that are ready are drawn: the next few
      }
      await pause(looks++ < 4 ? 0 : PAUSE);
      if (gl.isContextLost()) { given = true; break; }
      const t = now();
      if (fence && gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED) {
        gl.deleteSync(fence); fence = null; last = t; clean = mark;
        if (drew) done += fresh;
        if (drew) say?.(done, Math.max(done, renderer.info.programs.length));
      }
      if (t - last > STILL * 1000 || t - began > MOST * 1000) { given = true; break; }
    }
    if (fence) gl.deleteSync(fence);
    patient?.give();
    if (vao) { gl.deleteVertexArray(vao); gl.deleteBuffer(numbers); }
    for (const t of targets.values()) t.dispose();
    run = null; all = false;
    return !given;

    /** false: nothing to draw, it has been drawn with in this way. */
    function draw(p, use) {
      const format = use?.format ?? usual;
      const reads = p.getAttributes?.();
      if (use && !use.sure && reads && use.instanced !== ('instanceMatrix' in reads)) return false; // (of a material both plain and instanced meshes have: the other one's program)
      const way = use ? wayOf(use, reads) : null, key = way && `${p.id}|${format.key}|${use.blend}|${way.key}`;
      if (!seen.has(p)) fresh++; seen.add(p);
      if (key && ways.has(key)) return false;
      if (key) ways.add(key);
      let small = targets.get(format.key);
      if (!small) targets.set(format.key, small = new THREE.WebGLRenderTarget(4, 4, { ...format }));
      renderer.setRenderTarget(small);
      if (use) renderer.state.setMaterial(use.material, false); // blending, colour mask, coverage
      if (way && !vao) { vao = gl.createVertexArray(); numbers = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, numbers); gl.bufferData(gl.ARRAY_BUFFER, ROOM, gl.STATIC_DRAW); }
      drawOnce(gl, p, way, vao, numbers);
      return true;
    }
  }
  return (tell = null) => { say = typeof tell === 'function' ? tell : null; all ||= !!tell; began = last = now(); return (run ??= go()); };
}

const ROOM = 4096;     // bytes of nothing that the corners' numbers are read from
/** What of a target a driver looks at. Also the options of another one like it. */
function formatOf(t) {
  const { type, format, internalFormat, colorSpace } = t.texture, { samples, depthBuffer = true, stencilBuffer = false } = t;
  return { type, format, internalFormat, colorSpace, samples, depthBuffer, stencilBuffer, generateMipmaps: false, key: [type, format, internalFormat, colorSpace, samples, depthBuffer, stencilBuffer].join() };
}
const BLEND = ['blending', 'transparent', 'premultipliedAlpha', 'blendEquation', 'blendSrc', 'blendDst', 'blendEquationAlpha', 'blendSrcAlpha', 'blendDstAlpha', 'colorWrite', 'alphaToCoverage'];
const TYPES = new Map([[Float32Array, 0x1406], [Int8Array, 0x1400], [Uint8Array, 0x1401], [Uint8ClampedArray, 0x1401], [Int16Array, 0x1402], [Uint16Array, 0x1403], [Int32Array, 0x1404], [Uint32Array, 0x1405]]);
/** How an attribute's numbers lie in its buffer: as WebGLBindingStates of three.js tells the driver. */
function layoutOf(a) {
  const data = a.isInterleavedBufferAttribute ? a.data : a, array = data.array, type = a.isFloat16BufferAttribute ? 0x140B : TYPES.get(array?.constructor), each = array?.BYTES_PER_ELEMENT;
  if (!type) return null;
  const size = a.itemSize, divisor = data.isInstancedInterleavedBuffer || data.isInstancedBufferAttribute ? data.meshPerAttribute : 0;
  return { size, type, each, normalized: a.normalized, whole: type === 0x1404 || type === 0x1405 || a.gpuType === THREE.IntType, stride: (a.isInterleavedBufferAttribute ? data.stride ?? data.itemSize : size) * each, divisor, key: [size, type, a.normalized, a.gpuType, a.isInterleavedBufferAttribute ? data.stride ?? data.itemSize : size, divisor].join('.') };
}
/** Hears every renderer.compile(): program -> what will be drawn with it and has not been yet. */
function listen(renderer) {
  const uses = new WeakMap(), known = new WeakMap(), compile = renderer.compile;
  renderer.compile = function (scene, ...rest) {
    const made = compile.call(this, scene, ...rest), into = renderer.getRenderTarget(); if (!into) return made; // (the screen: one program, drawn as it comes)
    const format = formatOf(into);
    scene.traverse((o) => {
      const g = o.geometry; if (!o.material || !g?.attributes) return;
      let layout = null, key = '';
      for (const material of Array.isArray(o.material) ? o.material : [o.material]) { const programs = renderer.properties.get(material).programs; for (const p of programs?.values() ?? []) {
        if (!layout) {
          layout = new Map();
          for (const [name, a] of [...Object.entries(g.attributes), ['instanceMatrix', o.instanceMatrix], ['instanceColor', o.instanceColor]]) { const l = a && layoutOf(a); if (l) { layout.set(name, l); key += `${name} ${l.key} `; } }
        }
        const blend = BLEND.map((k) => material[k]).join(), whole = `${format.key}|${blend}|${key}`;
        let ks = known.get(p); if (!ks) { known.set(p, ks = new Set()); uses.set(p, []); }
        if (ks.has(whole)) continue;
        ks.add(whole); uses.get(p).push({ material, blend, format, layout, instanced: !!o.isInstancedMesh, sure: programs.size === 1 });
      } }
    });
    return made;
  };
  return uses;
}
/** Of a use only what this program reads: [[location, layout, offset] ...]. */
function wayOf(use, reads) {
  const at = []; let key = '';
  for (const [name, { location, locationSize = 1 }] of Object.entries(reads ?? {})) {
    const l = location < 0 ? null : use.layout.get(name); if (!l) continue;
    for (let i = 0; i < locationSize; i++) at.push([location + i, l, l.size / locationSize, (l.size / locationSize) * i * l.each]);
    key += `${location} ${l.key} `;
  }
  return { at, key };
}

const known = new WeakMap(); // program of three.js -> what it reads
/** What a program reads: textures [type, name, which of the array, place] and the corners' numbers [type, place]. Asked of the driver once, and before anything is drawn. */
function readBy(gl, p) {
  let r = known.get(p); if (r) return r;
  const program = p.program; known.set(p, r = { samplers: [], inputs: [] });
  for (let i = 0, n = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i < n; i++) {
    const u = gl.getActiveUniform(program, i); if (!SAMPLERS.has(u.type)) continue;
    for (let k = 0; k < u.size; k++) { const at = gl.getUniformLocation(program, k ? u.name.replace(/\[0\]$/, `[${k}]`) : u.name); if (at) r.samplers.push([u.type, u.name, k, at]); }
  }
  for (let i = 0, n = gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES); i < n; i++) {
    const a = gl.getActiveAttrib(program, i), at = gl.getAttribLocation(program, a.name); if (at >= 0) r.inputs.push([a.type, at]); // (not gl_VertexID and the like)
  }
  return r;
}
/** Everything a program reads stays at nothing, but of the right sort: two sorts of texture on one unit, or a float where a whole number is read, and it would not be drawn at all. */
function drawOnce(gl, p, way = null, vao = null, numbers = null) {
  const program = p.program, set = p.getUniforms?.(), { samplers, inputs } = readBy(gl, p);
  gl.useProgram(program);
  gl.bindVertexArray(way ? vao : null);
  const back = []; // three.js remembers what it has set in a program it has drawn with, and would not set it again: all as it was, afterwards
  const units = new Map(), most = gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS);
  for (const [type, name, k, at] of samplers) {
    if (!units.has(type)) units.set(type, most - 1 - units.size); // from the last unit down: nothing of the game's is bound there
    back.push([at, unitOf(set, name, k)]); gl.uniform1i(at, units.get(type));
  }
  for (const [type, at] of inputs) {
    gl.disableVertexAttribArray(at);
    if (INTS.has(type)) gl.vertexAttribI4i(at, 0, 0, 0, 0); else if (UINTS.has(type)) gl.vertexAttribI4ui(at, 0, 0, 0, 0); else gl.vertexAttrib4f(at, 0, 0, 0, 1);
  }
  if (way) {
    gl.bindBuffer(gl.ARRAY_BUFFER, numbers);
    for (const [at, l, size, from] of way.at) {
      gl.enableVertexAttribArray(at); gl.vertexAttribDivisor(at, l.divisor);
      if (l.whole) gl.vertexAttribIPointer(at, size, l.type, l.stride, from); else gl.vertexAttribPointer(at, size, l.type, l.normalized, l.stride, from);
    }
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  if (way) { for (const [at] of way.at) gl.disableVertexAttribArray(at); gl.bindBuffer(gl.ARRAY_BUFFER, null); gl.bindVertexArray(null); }
  for (const [at, unit] of back) gl.uniform1i(at, unit);
  for (const [, at] of inputs) gl.vertexAttrib4f(at, 0, 0, 0, 1); // (a whole number left here would be an error for the next that reads a float)
}
/** The unit that three.js has given this sampler, by its own notes (WebGLUniforms); 0, as every program starts, if none. Not asked of the driver: it answers after all that was handed over, and may make the whole shader first. */
function unitOf(set, name, k) {
  const path = name.replace(/\[0\]$/, '').match(/\w+/g); let at = set;
  for (const id of path) at = at?.map?.[id];
  return at?.cache?.[k] ?? 0;
}
// (the numbers of WebGL 2: sampler2D, 3D, Cube, 2DShadow, 2DArray, 2DArrayShadow, CubeShadow, and those of whole numbers)
const SAMPLERS = new Set([0x8B5E, 0x8B5F, 0x8B60, 0x8B62, 0x8DC1, 0x8DC4, 0x8DC5, 0x8DCA, 0x8DCB, 0x8DCC, 0x8DCF, 0x8DD2, 0x8DD3, 0x8DD4, 0x8DD7]);
const INTS = new Set([0x1404, 0x8B53, 0x8B54, 0x8B55]), UINTS = new Set([0x1405, 0x8DC6, 0x8DC7, 0x8DC8]);

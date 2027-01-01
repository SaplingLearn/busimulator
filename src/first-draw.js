// A graphics driver finishes a shader when something is drawn with it for the first time, however long ago it was asked
// for: half of the game's hundred and more shaders (the night, the insides, cars, the close tiers) were first drawn in the
// middle of the game, and on graphics inside a processor each of them stopped it. So one triangle without any area is
// drawn with every one of them behind the loading screen. Fences tell how far the driver is; nothing here waits for it.
import * as THREE from 'three';

const STILL = 75;      // s without one that is finished: go on without the rest (an Intel chip took 35 s for its first eight; who gives up too early stands still in every picture after)
const MOST = 240;      // s in all
const PAUSE = 4;       // ms between two looks at a driver that takes longer

const channel = typeof MessageChannel === 'undefined' ? null : new MessageChannel(), turns = [];
if (channel) { channel.port1.onmessage = () => turns.shift()?.(); channel.port1.unref?.(); channel.port2.unref?.(); }
/** 0: the next turn of the page (a timer would take 4 ms at least). */
const wait = (ms) => new Promise((ok) => { if (ms || !channel) setTimeout(ok, ms); else { turns.push(ok); channel.port2.postMessage(0); } });

/**
 * @param {THREE.WebGLRenderer} renderer
 * @param {THREE.WebGLRenderTarget} like  the target the game draws into: the driver looks at its format too
 * @returns {(tell?: (done: number, all: number) => void) => Promise<boolean>} goes on until every shader there is has been
 *          drawn with; false: it gave up, the driver is still busy. Call it whenever new ones may have come and leave it to
 *          run beside other work; who waits for it gives `tell`
 */
export function createFirstDraw(renderer, like, { now = () => performance.now(), pause = wait, patient = null } = {}) {
  const seen = new WeakSet(), gl = renderer.getContext();
  let run = null, say = null, done = 0, began = 0, last = 0;
  const ready = (p) => p.program && !seen.has(p) && (p.isReady?.() ?? true);
  async function go() {
    await null; // (`run` is set by now)
    const small = new THREE.WebGLRenderTarget(4, 4, { type: like.texture.type, format: like.texture.format, colorSpace: like.texture.colorSpace, samples: like.samples });
    let fence = null, looks = 0, given = false;
    while (fence || renderer.info.programs.some((p) => p.program && !seen.has(p))) {
      if (!fence) { // one at a time: whatever is asked of the driver meanwhile would wait for the shader it is at
        const p = renderer.info.programs.find(ready);
        if (p && (patient?.take() ?? true)) { // (src/patient-programs.js: nothing else is handed over until these are drawn)
          seen.add(p);
          const was = renderer.getRenderTarget();
          renderer.setRenderTarget(small);
          p.getUniforms?.(); p.getAttributes?.(); // what three.js asks about a program when it first draws with it: now, while nothing waits before it (in Firefox each question waits for all that was handed over, a whole picture in the end)
          drawOnce(gl, p.program);
          fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); looks = 0;
          gl.flush();
          renderer.resetState(); // three.js knows nothing of what was set here
          renderer.setRenderTarget(was);
        } else if (!p) patient?.give(); // all that are ready are drawn: the next few
      }
      await pause(looks++ < 4 ? 0 : PAUSE);
      if (gl.isContextLost()) { given = true; break; }
      const t = now();
      if (fence && gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED) { gl.deleteSync(fence); fence = null; last = t; done++; say?.(done, Math.max(done, renderer.info.programs.length)); }
      if (t - last > STILL * 1000 || t - began > MOST * 1000) { given = true; break; }
    }
    if (fence) gl.deleteSync(fence);
    patient?.give();
    small.dispose();
    run = null;
    return !given;
  }
  return (tell = null) => { say = tell; began = last = now(); return (run ??= go()); };
}

/** Everything a program reads stays at nothing, but of the right sort: two sorts of texture on one unit, or a float where a whole number is read, and it would not be drawn at all. */
function drawOnce(gl, program) {
  gl.useProgram(program);
  gl.bindVertexArray(null);
  const back = []; // three.js remembers what it has set in a program it has drawn with, and would not set it again: all as it was, afterwards
  const units = new Map(), most = gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS);
  for (let i = 0, n = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i < n; i++) {
    const u = gl.getActiveUniform(program, i);
    if (!SAMPLERS.has(u.type)) continue;
    if (!units.has(u.type)) units.set(u.type, most - 1 - units.size); // from the last unit down: nothing of the game's is bound there
    for (let k = 0; k < u.size; k++) {
      const at = gl.getUniformLocation(program, k ? u.name.replace(/\[0\]$/, `[${k}]`) : u.name); if (!at) continue;
      back.push([at, gl.getUniform(program, at)]); gl.uniform1i(at, units.get(u.type));
    }
  }
  const whole = [];
  for (let i = 0, n = gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES); i < n; i++) {
    const a = gl.getActiveAttrib(program, i), at = gl.getAttribLocation(program, a.name);
    if (at < 0) continue; // gl_VertexID and the like
    gl.disableVertexAttribArray(at); whole.push(at);
    if (INTS.has(a.type)) gl.vertexAttribI4i(at, 0, 0, 0, 0); else if (UINTS.has(a.type)) gl.vertexAttribI4ui(at, 0, 0, 0, 0); else gl.vertexAttrib4f(at, 0, 0, 0, 1);
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  for (const [at, unit] of back) gl.uniform1i(at, unit);
  for (const at of whole) gl.vertexAttrib4f(at, 0, 0, 0, 1); // (a whole number left here would be an error for the next that reads a float)
}
// (the numbers of WebGL 2: sampler2D, 3D, Cube, 2DShadow, 2DArray, 2DArrayShadow, CubeShadow, and those of whole numbers)
const SAMPLERS = new Set([0x8B5E, 0x8B5F, 0x8B60, 0x8B62, 0x8DC1, 0x8DC4, 0x8DC5, 0x8DCA, 0x8DCB, 0x8DCC, 0x8DCF, 0x8DD2, 0x8DD3, 0x8DD4, 0x8DD7]);
const INTS = new Set([0x1404, 0x8B53, 0x8B54, 0x8B55]), UINTS = new Set([0x1405, 0x8DC6, 0x8DC7, 0x8DC8]);

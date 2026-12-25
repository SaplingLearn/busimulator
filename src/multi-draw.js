// Fewer draw calls where the browser has no WEBGL_multi_draw (Firefox).
//
// The static world, the trees, the bikes and the vehicles are drawn as lists of index ranges, a list in one call
// (THREE.BatchedMesh and what passes for one). Without the extension three.js draws the ranges one by one, each with
// its number in a uniform: 1,250 calls at the start instead of 50, half of them trees of two triangles. Here such a
// list is drawn in as few calls as it allows:
//   - ranges that are equal and stand side by side (trees of one form far away) become one instanced call; the shader's
//     gl_DrawID is then the first one's number plus gl_InstanceID;
//   - in a list whose ranges all stand where the geometry has them (sameForAll) nobody asks for the number,
//     and whoever makes the list joins ranges that touch (src/chunks.js).
// With the extension nothing of this is used and every list is what it was.
import * as THREE from 'three';

/** Lists (their array of counts) in which the number of a range means nothing: no uniform is set for them. */
export const sameForAll = new WeakSet();
/** True once standInForMultiDraw() has found the extension missing: makers of lists may then sort and join them. */
export const drawsAreDear = { value: false };

/** Before the first program is made. @param {THREE.WebGLRenderer} renderer */
export function standInForMultiDraw(renderer) {
  const { extensions, info } = renderer, gl = renderer.getContext();
  if (extensions.has('WEBGL_multi_draw')) return;
  const chunk = THREE.ShaderChunk.batching_pars_vertex, plain = '#define gl_DrawID _gl_DrawID';
  if (!chunk.includes(plain)) { console.warn('[multi-draw] three.js words its batching differently now: ranges are drawn one by one'); return; }
  THREE.ShaderChunk.batching_pars_vertex = chunk.replace(plain, '#define gl_DrawID ( _gl_DrawID + gl_InstanceID )');
  drawsAreDear.value = true;

  // the uniform of the program in use, and what it holds
  const useProgram = gl.useProgram, places = new WeakMap();
  let program = null;
  gl.useProgram = function (p) { program = p; useProgram.call(gl, p); };
  function place() {
    let u = places.get(program);
    if (!u) places.set(program, (u = { at: gl.getUniformLocation(program, '_gl_DrawID'), holds: -1 }));
    return u;
  }
  function draw(mode, starts, counts, type, n) {
    const u = place(), numbered = !sameForAll.has(counts);
    let calls = 0;
    for (let i = 0, k; i < n; i = k) {
      const start = starts[i], count = counts[i], id = numbered ? i : 0;
      for (k = i + 1; numbered && k < n && starts[k] === start && counts[k] === count;) k++;
      if (u.holds !== id) { gl.uniform1i(u.at, id); u.holds = id; }
      if (type) { if (k - i > 1) gl.drawElementsInstanced(mode, count, type, start, k - i); else gl.drawElements(mode, count, type, start); }
      else if (k - i > 1) gl.drawArraysInstanced(mode, start, count, k - i); else gl.drawArrays(mode, start, count);
      calls++;
    }
    info.render.calls += calls - 1; // three.js counts the list as one: say what it took
  }
  // what three.js asks for, with the arguments it gives
  const standIn = {
    multiDrawElementsWEBGL(mode, counts, _c, type, starts, _s, n) { draw(mode, starts, counts, type, n); },
    multiDrawArraysWEBGL(mode, starts, _s, counts, _c, n) { draw(mode, starts, counts, 0, n); },
  };
  const get = extensions.get;
  extensions.get = (name) => (name === 'WEBGL_multi_draw' ? standIn : get(name));
}

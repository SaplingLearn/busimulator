// Fewer draw calls where the browser has no WEBGL_multi_draw (Firefox).
//
// The static world, the trees, the bikes and the vehicles are drawn as lists of index ranges, a list in one call
// (THREE.BatchedMesh and what passes for one). Without the extension three.js draws the ranges one by one, each with
// its number in a uniform: 1,250 calls at the start instead of 50, half of them trees of two triangles. Here such a
// list is drawn in as few calls as it allows:
//   - ranges that are equal and stand side by side (trees of one form far away) become one instanced call; the shader's
//     gl_DrawID is then the first one's number plus gl_InstanceID;
//   - in a list whose ranges all stand where the geometry has them (sameForAll) nobody asks for the number: the
//     indices of its ranges are copied one behind the other into a buffer of their own (Gathered) and that is drawn
//     in one call. The same triangles in the same order; the copy is made and sent only when the list has changed.
// With the extension nothing of this is used and every list is what it was.
import * as THREE from 'three';

/** Lists (their array of counts, and the geometry they are of) in which the number of a range means nothing. */
export const sameForAll = new WeakMap();
/** True once standInForMultiDraw() has found the extension missing: makers of lists may then sort and join them. */
export const drawsAreDear = { value: false };

/** Are this mesh's indices still read after the start? Then they must stay (src/let-go.js). */
export const copiesIndices = (mesh) => drawsAreDear.value && !!mesh._multiDrawCounts && sameForAll.has(mesh._multiDrawCounts);

const LISTS = 3;  // of one batch are kept: for the picture, for the shadow map, and one for a mirror or an inside
const FEW = 2;    // ranges are drawn as they are

/** The indices of a list's ranges one behind the other, in buffers of their own. */
class Gathered {
  constructor(gl) { this.gl = gl; this.lists = Array.from({ length: LISTS }, () => ({ buffer: null, room: 0, n: 0, starts: new Int32Array(64), counts: new Int32Array(64), total: 0, used: 0 })); this.time = 0; this.array = null; this.index = null; }

  /** The list, its buffer up to date and bound. No allocation once the buffers are large enough. */
  take(index, starts, counts, n) {
    const { gl, lists } = this, target = gl.ELEMENT_ARRAY_BUFFER;
    if (this.index !== index) { this.index = index; for (const l of lists) l.n = 0; } // another geometry, or its index anew
    let old = lists[0];
    for (const l of lists) {
      if (l.n === n) {
        let k = 0; while (k < n && l.starts[k] === starts[k] && l.counts[k] === counts[k]) k++;
        if (k === n) { l.used = ++this.time; gl.bindBuffer(target, l.buffer); return l; }
      }
      if (l.used < old.used) old = l;
    }
    let total = 0; for (let k = 0; k < n; k++) total += counts[k];
    if (old.starts.length < n) { old.starts = new Int32Array(n * 2); old.counts = new Int32Array(n * 2); }
    const from = index ? index.array : null, wide = !from || from.BYTES_PER_ELEMENT === 4, shift = from ? (wide ? 2 : 1) : 0;
    if (!this.array || this.array.length < total || (this.array.BYTES_PER_ELEMENT === 4) !== wide) this.array = new (wide ? Uint32Array : Uint16Array)(Math.ceil(total * 1.5));
    const to = this.array;
    for (let k = 0, o = 0; k < n; k++) {
      const c = counts[k], s = starts[k] >> shift;
      old.starts[k] = starts[k]; old.counts[k] = c;
      if (from) for (let i = s, e = s + c; i < e; i++) to[o++] = from[i]; else for (let i = s, e = s + c; i < e; i++) to[o++] = i;
    }
    gl.bindBuffer(target, (old.buffer ??= gl.createBuffer()));
    gl.bufferData(target, to, gl.STREAM_DRAW, 0, total); // (a new store: the card may still be reading the old one)
    old.n = n; old.total = total; old.used = ++this.time;
    return old;
  }
  /** The graphics card has forgotten everything. */
  forget() { for (const l of this.lists) { l.buffer = null; l.n = 0; } }
}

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
  const gathered = new WeakMap(), all = new Set();
  gl.canvas.addEventListener?.('webglcontextrestored', () => { for (const g of all) g.deref()?.forget(); }, true);
  function draw(mode, starts, counts, type, n) {
    const u = place(), geometry = sameForAll.get(counts), numbered = !geometry;
    if (geometry && n > FEW && !(type && geometry.index.array.length === 0)) { // (an index let go of all the same: range by range)
      let g = gathered.get(counts); if (!g) { gathered.set(counts, (g = new Gathered(gl))); all.add(new WeakRef(g)); }
      if (u.holds !== 0) { gl.uniform1i(u.at, 0); u.holds = 0; }
      const was = gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING), l = g.take(type ? geometry.index : null, starts, counts, n);
      gl.drawElements(mode, l.total, type || gl.UNSIGNED_INT, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, was); // the vertex array object remembers it
      return;
    }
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

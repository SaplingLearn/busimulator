// Stands in for KHR_parallel_shader_compile where a browser does not have it (Firefox): "is this program ready?" without a stop.
//
// There every question about a program waits until the driver is through with everything handed over before, and the game hands
// over a hundred: on graphics inside a processor the page stood still for half a minute, just when Play was pressed. So programs
// are kept here and handed over a few at a time (a driver with several threads works on all of them), a
// fence behind each. (useProgram() is a question too: Firefox looks whether the program is a good one.) three.js and src/first-draw.js ask the extension's own
// question and are answered from here. Whoever cannot wait (a picture that needs one now) gets it at once, and waits for that one.
//
//   const patient = patientPrograms(gl)     null where the browser can do it itself. Call it before the first program is made
//   patient.take()     true: the driver is at none, and gets no other before give(): now questions are answered at once
//   patient.give()
//   await patient.through()   the graphics are through with all that was asked of them; the page goes on meanwhile
//   patient.open       how many are not finished
const DONE = 0x91B1; // COMPLETION_STATUS_KHR
const NAME = 'KHR_parallel_shader_compile';
const ASK = ['getProgramParameter', 'getProgramInfoLog', 'getActiveUniform', 'getActiveAttrib', 'getUniformLocation', 'getAttribLocation', 'getActiveUniforms', 'getUniformBlockIndex',
  'getActiveUniformBlockParameter', 'getActiveUniformBlockName', 'getUniformIndices', 'getFragDataLocation', 'getTransformFeedbackVarying', 'getUniform', 'uniformBlockBinding', 'validateProgram', 'useProgram'];

const CONSTANT = new Set([0x1F00, 0x1F01, 0x9245, 0x9246, 0x8B4D, 0x0D33]); // VENDOR, RENDERER, both unmasked, MAX_COMBINED_TEXTURE_IMAGE_UNITS, MAX_TEXTURE_SIZE
const BATCH = 8, AGAIN = 3; // so many at once; the next ones when no more than so many are left
// NVIDIA's driver makes one after the other and lets nothing else of the browser draw meanwhile, not even the film in the start
// menu (30 December 2026: eight at once, six seconds without a picture). There they go one by one, and the page draws in between.
export function patientPrograms(gl, { pause = (fn, ms) => setTimeout(fn, ms) } = {}) {
  if (gl.getExtension(NAME)) return null;
  const single = /NVIDIA/i.test(String(gl.getParameter(gl.RENDERER))), batch = single ? 1 : BATCH, again = single ? 0 : AGAIN;
  const own = {}, wrap = (name, make) => { const f = gl[name]; if (typeof f !== 'function') return; own[name] = f.bind(gl); gl[name] = make(own[name]); };
  const parts = new WeakMap(); // program -> its shaders
  const raw = new Set();       // shaders not compiled yet
  const jobs = new Map();      // program -> null: waits; a fence: the driver is at it. In the order they were asked for
  let busy = 0, taken = false, timer = false, looks = 0; // busy: how many the driver is at

  const compile = (s) => { if (raw.delete(s)) own.compileShader(s); };
  function submit(p) { for (const s of parts.get(p) ?? []) compile(s); own.linkProgram(p); }
  function turn() {
    timer = false;
    if (gl.isContextLost()) { jobs.clear(); raw.clear(); busy = 0; return; } // three.js makes them anew
    for (const [p, fence] of jobs) { // they come in the order they went
      if (!fence || gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) break;
      gl.deleteSync(fence); jobs.delete(p); busy--; looks = 0;
    }
    if (busy <= again && !taken) {
      const next = [];
      for (const [p, fence] of jobs) if (!fence) { next.push(p); if (next.length + busy >= batch) break; }
      for (const p of next) submit(p);
      for (const p of next) { jobs.set(p, gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)); busy++; }
      if (next.length) { gl.flush(); looks = 0; }
    }
    if (busy) later();
  }
  // (a page may look at a fence only once a turn; the first ones are close together, for a quick driver)
  function later() { if (!timer) { timer = true; pause(turn, looks++ < 4 ? 0 : 4); } }
  /** Somebody needs it now. */
  function need(p) {
    if (!jobs.has(p)) return;
    const fence = jobs.get(p);
    if (fence) { gl.deleteSync(fence); busy--; } else submit(p);
    jobs.delete(p);
    if (jobs.size) later();
  }

  wrap('getExtension', (f) => (name) => (name === NAME ? { COMPLETION_STATUS_KHR: DONE } : f(name)));
  wrap('compileShader', () => (s) => { raw.add(s); });
  for (const name of ['getShaderParameter', 'getShaderInfoLog']) wrap(name, (f) => (s, what) => { compile(s); return f(s, what); });
  wrap('attachShader', (f) => (p, s) => { let l = parts.get(p); if (!l) parts.set(p, l = []); l.push(s); f(p, s); });
  wrap('linkProgram', () => (p) => { jobs.set(p, null); later(); });
  for (const name of ASK) wrap(name, (f) => (name === 'getProgramParameter' ? (p, what) => { if (what === DONE) return !jobs.has(p); if (jobs.size) need(p); return f(p, what); }
      : name === 'useProgram' ? (p) => { if (jobs.size && p) need(p); f(p); }
        : (p, a, b) => { if (jobs.size) need(p); return a === undefined ? f(p) : b === undefined ? f(p, a) : f(p, a, b); }));
  const told = new Map(); // what never changes is asked once, at the start (src/trees/forest.js asked for the chip's name in the middle of it all: a second and a half)
  wrap('getParameter', (f) => (what) => { if (!CONSTANT.has(what)) return f(what); if (!told.has(what)) told.set(what, f(what)); return told.get(what); });
  for (const what of [gl.RENDERER, gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS, gl.MAX_TEXTURE_SIZE]) if (what) gl.getParameter(what);
  wrap('deleteShader', (f) => (s) => { compile(s); f(s); }); // (three.js throws them away before its first question: the program still needs them)
  wrap('deleteProgram', (f) => (p) => {
    if (jobs.has(p)) { const fence = jobs.get(p); if (fence) { gl.deleteSync(fence); busy--; } jobs.delete(p); }
    f(p);
  });

  gl.canvas?.addEventListener?.('webglcontextlost', () => { jobs.clear(); raw.clear(); busy = 0; taken = false; });

  return {
    /** When the graphics are through with everything asked of them so far. */
    through: () => new Promise((ok) => {
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
      const look = () => { if (gl.isContextLost() || gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED) { gl.deleteSync(fence); ok(); } else pause(look, 4); };
      pause(look, 0);
    }),
    take() { taken = true; return !busy; },
    give() { taken = false; if (jobs.size) later(); },
    get open() { return jobs.size; },
  };
}

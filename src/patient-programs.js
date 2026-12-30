// Stands in for KHR_parallel_shader_compile where a browser does not have it (Firefox): "is this program ready?" without a stop.
//
// There every question about a program waits until the driver is through with everything handed over before, and the game hands
// over a hundred: on graphics inside a processor the page stood still for half a minute, just when Play was pressed. So programs
// are kept here and handed over one at a time, a fence behind each; three.js and src/first-draw.js ask the extension's own
// question and are answered from here. Whoever cannot wait (a picture that needs one now) gets it at once, and waits for that one.
//
//   const patient = patientPrograms(gl)     null where the browser can do it itself. Call it before the first program is made
//   patient.take()     true: the driver is at none, and gets no other before give(): now questions are answered at once
//   patient.give()
//   patient.open       how many are not finished
const DONE = 0x91B1; // COMPLETION_STATUS_KHR
const NAME = 'KHR_parallel_shader_compile';
const ASK = ['getProgramParameter', 'getProgramInfoLog', 'getActiveUniform', 'getActiveAttrib', 'getUniformLocation', 'getAttribLocation', 'getActiveUniforms', 'getUniformBlockIndex',
  'getActiveUniformBlockParameter', 'getActiveUniformBlockName', 'getUniformIndices', 'getFragDataLocation', 'getTransformFeedbackVarying', 'getUniform', 'uniformBlockBinding', 'validateProgram', 'useProgram'];

export function patientPrograms(gl, { pause = (fn, ms) => setTimeout(fn, ms) } = {}) {
  if (gl.getExtension(NAME)) return null;
  const own = {}, wrap = (name, make) => { const f = gl[name]; if (typeof f !== 'function') return; own[name] = f.bind(gl); gl[name] = make(own[name]); };
  const parts = new WeakMap(); // program -> its shaders
  const raw = new Set();       // shaders not compiled yet
  const jobs = new Map();      // program -> null: waits; a fence: the driver is at it. In the order they were asked for
  let busy = null, taken = false, timer = false, looks = 0;

  const compile = (s) => { if (raw.delete(s)) own.compileShader(s); };
  function submit(p) { for (const s of parts.get(p) ?? []) compile(s); own.linkProgram(p); }
  function turn() {
    timer = false;
    if (gl.isContextLost()) { jobs.clear(); raw.clear(); busy = null; return; } // three.js makes them anew
    if (busy) {
      const fence = jobs.get(busy);
      if (gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED) { gl.deleteSync(fence); jobs.delete(busy); busy = null; }
    }
    if (!busy && !taken) for (const p of jobs.keys()) { // the oldest one
      submit(p); busy = p; looks = 0;
      jobs.set(p, gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)); gl.flush();
      break;
    }
    if (busy) later();
  }
  // (a page may look at a fence only once a turn; the first ones are close together, for a quick driver)
  function later() { if (!timer) { timer = true; pause(turn, looks++ < 4 ? 0 : 4); } }
  /** Somebody needs it now. */
  function need(p) {
    if (!jobs.has(p)) return;
    const fence = jobs.get(p);
    if (fence) { gl.deleteSync(fence); busy = null; } else submit(p);
    jobs.delete(p);
    if (jobs.size && !busy) later();
  }

  wrap('getExtension', (f) => (name) => (name === NAME ? { COMPLETION_STATUS_KHR: DONE } : f(name)));
  wrap('compileShader', () => (s) => { raw.add(s); });
  for (const name of ['getShaderParameter', 'getShaderInfoLog']) wrap(name, (f) => (s, what) => { compile(s); return f(s, what); });
  wrap('attachShader', (f) => (p, s) => { let l = parts.get(p); if (!l) parts.set(p, l = []); l.push(s); f(p, s); });
  wrap('linkProgram', () => (p) => { jobs.set(p, null); if (!busy) later(); });
  for (const name of ASK) wrap(name, (f) => (name === 'getProgramParameter' ? (p, what) => { if (what === DONE) return !jobs.has(p); if (jobs.size) need(p); return f(p, what); }
      : name === 'useProgram' ? (p) => { if (jobs.size && p) need(p); f(p); }
        : (p, a, b) => { if (jobs.size) need(p); return a === undefined ? f(p) : b === undefined ? f(p, a) : f(p, a, b); }));
  wrap('deleteShader', (f) => (s) => { compile(s); f(s); }); // (three.js throws them away before its first question: the program still needs them)
  wrap('deleteProgram', (f) => (p) => {
    if (jobs.has(p)) { const fence = jobs.get(p); if (fence) { gl.deleteSync(fence); busy = null; } jobs.delete(p); if (jobs.size && !busy) later(); }
    f(p);
  });

  gl.canvas?.addEventListener?.('webglcontextlost', () => { jobs.clear(); raw.clear(); busy = null; taken = false; });

  return {
    take() { taken = true; return !busy; },
    give() { taken = false; if (jobs.size && !busy) later(); },
    get open() { return jobs.size; },
  };
}

// The queue that stands in for KHR_parallel_shader_compile (src/patient-programs.js), against a driver made of numbers:
// it takes its time over each program, and every question asked meanwhile stands still until it is through with all it was given.
//   node tools/test_patient_programs.mjs
import { patientPrograms } from '../src/patient-programs.js';

let bad = 0; const check = (ok, what) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const EACH = 50; // ms of the driver for a program
function machine({ extension = false } = {}) {
  let t = 0, free = 0, stood = 0, id = 0; const timers = [], log = [];
  const ask = () => { const w = Math.max(0, free - t); stood += w; t += w; };
  const gl = {
    SYNC_STATUS: 1, SIGNALED: 2, SYNC_GPU_COMMANDS_COMPLETE: 3, LINK_STATUS: 4, canvas: null, lost: false,
    getExtension: (n) => (extension && n.startsWith('KHR_par') ? {} : null),
    createShader: () => ({ id: ++id }), createProgram: () => ({ id: ++id, shaders: [] }),
    compileShader: (s) => { s.compiled = true; }, attachShader: (p, s) => p.shaders.push(s), deleteShader: (s) => { s.gone = true; },
    linkProgram: (p) => { p.linked = p.shaders.length === 2 && p.shaders.every((s) => s.compiled); free = Math.max(free, t) + EACH; log.push(p.id); },
    deleteProgram: (p) => { p.gone = true; }, isContextLost: () => gl.lost,
    getProgramParameter: (p, w) => { ask(); return w === gl.LINK_STATUS ? p.linked : 7; }, getUniform: (p, at) => { ask(); return at; }, getUniformLocation: (p, n) => { ask(); return n; }, useProgram: (p) => { gl.using = p; },
    RENDERER: 0x1F01, getParameter: (w) => { ask(); return `p${w}`; },
    fenceSync: () => ({ at: Math.max(free, t) }), deleteSync: () => {}, getSyncParameter: (f) => (t >= f.at ? 2 : 0), flush() {},
  };
  const run = (ms) => { const end = t + ms; for (;;) { timers.sort((a, b) => a.at - b.at); if (!timers.length || timers[0].at > end) break; const k = timers.shift(); t = Math.max(t, k.at); k.fn(); } t = Math.max(t, end); };
  return { gl, run, log, pause: (fn, ms) => timers.push({ fn, at: t + ms + 0.1 }), get stood() { return stood; }, get t() { return t; } };
}
const make = (gl) => { const p = gl.createProgram(), s = [gl.createShader(), gl.createShader()]; for (const x of s) { gl.compileShader(x); gl.attachShader(p, x); } gl.linkProgram(p); p.s = s; return p; };
const DONE = 0x91B1;

{ const m = machine({ extension: true }), was = m.gl.linkProgram; check(patientPrograms(m.gl) === null && m.gl.linkProgram === was, 'a browser that can say so itself is left alone'); }
{
  const m = machine(), q = patientPrograms(m.gl, { pause: m.pause }), gl = m.gl;
  check(gl.getExtension('KHR_parallel_shader_compile')?.COMPLETION_STATUS_KHR === DONE, 'three.js finds the extension');
  make(gl); m.run(1); check(gl.getParameter(gl.RENDERER) === `p${0x1F01}` && m.stood === 0, "the chip's name is known without asking again"); m.run(EACH * 2);
  const all = Array.from({ length: 40 }, () => make(gl));
  check(all.every((p) => gl.getProgramParameter(p, DONE) === false) && m.stood === 0, 'forty asked for: none is ready, and to ask costs nothing');
  m.run(EACH * 10); const some = all.filter((p) => gl.getProgramParameter(p, DONE)).length;
  check(some >= 6 && some <= 10 && m.stood === 0, `after the time of ten, ${some} are ready`);
  const last = all.at(-1), t0 = m.t; check(gl.getProgramParameter(last, gl.LINK_STATUS) === true && m.t - t0 <= EACH * 9 + 1, `who needs the last one now waits for one lot at most (${Math.round(m.t - t0)} ms, not ${EACH * 30})`);
  const before = m.stood; m.run(EACH * 60);
  check(all.every((p) => gl.getProgramParameter(p, DONE) && p.linked) && q.open === 0 && m.stood === before, 'all come, each linked with both its shaders');
  check(new Set(m.log).size === 41 && m.log.length === 41, 'none was handed over twice');
}
{
  const m = machine(), q = patientPrograms(m.gl, { pause: m.pause }), gl = m.gl;
  const a = make(gl), b = make(gl); for (const s of b.s) gl.deleteShader(s); // three.js throws the shaders away before it asks
  gl.useProgram(b); check(b.linked, 'thrown away shaders were compiled before');
  gl.deleteProgram(a); m.run(500); check(q.open === 0, 'a program nobody wants any more is forgotten');
  const c = Array.from({ length: 12 }, () => make(gl)); m.run(1); check(q.take() === false, 'taken while the driver is at some: not yet');
  m.run(EACH * 20); const made = c.filter((p) => gl.getProgramParameter(p, DONE)).length;
  check(q.take() === true && made > 0 && made <= 8, `then it stands free with ${made} made, and the others wait`);
  const t0 = m.stood; gl.getProgramParameter(c[0], gl.LINK_STATUS); check(m.stood === t0, 'a question then is answered at once');
  gl.useProgram(c[0]); q.give(); m.run(EACH * 20); check(c.every((p) => gl.getProgramParameter(p, DONE)), 'given back, it goes on');
  check(gl.using === c[0], 'the program in use is still the one the game had chosen');
  { let done = false; make(gl); m.run(1); q.through().then(() => { done = true; }); m.run(EACH / 2); await null; const early = done; m.run(EACH * 2); await null; await null; check(!early && done, 'through(): only when the driver is'); }
  make(gl); gl.lost = true; m.run(50); check(q.open === 0, 'graphics taken away: nothing is waited for');
}
console.log(bad ? `${bad} FAILED` : 'patient programs: all good'); process.exit(bad ? 1 : 0);

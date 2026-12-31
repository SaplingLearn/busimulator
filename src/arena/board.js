// The boards that show something: the one hung over the middle of the ice (four faces and a ring round its top), the long ones over the
// suites along both sides, all out of one painted picture; the net behind the goals; and the brightness on the ice on a game night.
// Words are ours and general: HOME, GUESTS; while somebody shoots at the goalkeeper, how that goes (shots of src/arena/shootout.js). Painted anew when something on it changes, at most twice a second.
import * as THREE from 'three';
import { textWidth, write } from '../print-letters.js';
import { AFTER, BREAK, NONE, OPEN, WARMUP } from './schedule.js';
import { DONE, IN, MISSED, OVER, POST, SAVED, SHOTS } from './shootout.js';

const W = 1024, H = 608, MW = 760, MH = 526, RY = 538, RH = 64; // the picture of a face; the strip
const INK = '#0b0d12', RED = '#c8202f', PALE = '#f4f1e8', GOLD = '#f0c24a';

/** plan: at(t, s) -> [x, z] of the world. */
export function createBoards(uniforms, at) {
  const pos = [], uv = [], col = [], idx = [];
  const quad = (q, c, u) => { const o = pos.length / 3; q.forEach((p, i) => { pos.push(...p); uv.push(...(u ? u[i] : [-1, -1])); col.push(...c); }); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  const P = (t, s, y) => { const [x, z] = at(t, s); return [x, y, z]; };
  const dark = [0.03, 0.032, 0.04], steel = [0.4, 0.41, 0.43], main = [[0, 1 - MH / H], [MW / W, 1 - MH / H], [MW / W, 1], [0, 1]], strip = (a, b) => [[a, 1 - (RY + RH) / H], [b, 1 - (RY + RH) / H], [b, 1 - RY / H], [a, 1 - RY / H]];
  // the body: 5 m square, faces 3.96 x 2.74 m; [the way out (t, s), to the right as one looks at it]
  const LOW = 6.5, TOP = 11.7, R = 2.5;
  for (const [n, r] of [[[1, 0], [0, 1]], [[0, 1], [-1, 0]], [[-1, 0], [0, -1]], [[0, -1], [1, 0]]]) {
    const f = (d, x, y) => P(n[0] * d + r[0] * x, n[1] * d + r[1] * x, y), face = (d, x0, x1, y0, y1, c, u) => quad([f(d, x0, y0), f(d, x1, y0), f(d, x1, y1), f(d, x0, y1)], c, u);
    face(R, -R, R, LOW, TOP - 0.9, dark); face(R + 0.04, -1.98, 1.98, 7.55, 10.29, [1, 1, 1], main); face(R + 0.04, -2.3, 2.3, 6.68, 7.36, [1, 1, 1], strip(0, 1));
    quad([f(R, -R, LOW), f(0, 0, LOW), f(0, 0, LOW), f(R, R, LOW)].map((p) => p), dark);
    for (const x of [-1.8, 1.8]) { quad([f(x === 0 ? 0 : 1.8, x - 0.03, TOP), f(1.8, x + 0.03, TOP), f(1.8, x + 0.03, 14), f(1.8, x - 0.03, 14)], steel); }
  }
  const N = 24, RR = 3.65, h0 = TOP - 0.95; // the ring
  for (let k = 0; k < N; k++) {
    const a = (k / N) * 2 * Math.PI, b = ((k + 1) / N) * 2 * Math.PI, p = (r, w, y) => P(Math.sin(w) * r, -Math.cos(w) * r, y), u0 = (k % 6) / 6, u1 = u0 + 1 / 6;
    quad([p(RR, a, h0), p(RR, b, h0), p(RR, b, TOP), p(RR, a, TOP)], [1, 1, 1], strip(u0, u1));
    quad([p(RR, b, h0), p(RR, a, h0), p(RR, a, TOP), p(RR, b, TOP)], dark); quad([p(R, a, h0), p(R, b, h0), p(RR, b, h0), p(RR, a, h0)], dark); quad([p(RR, a, TOP), p(RR, b, TOP), p(0.1, b, TOP), p(0.1, a, TOP)], dark);
  }
  for (const e of [1, -1]) for (let k = 0; k < 3; k++) { // over the suites: three times the strip a side
    const s0 = -15 + 10 * k, s1 = s0 + 10, t = e * 28.28, a = e > 0 ? s1 : s0, b = e > 0 ? s0 : s1; // seen from the ice
    quad([P(t, a, 7.72), P(t, b, 7.72), P(t, b, 8.36), P(t, a, 8.36)], [1, 1, 1], strip(0, 1));
  }
  for (const e of [1, -1]) for (const t of [-0.55, 0.55]) { // the red lamps behind each goal, on the glass: uv -2, they turn for a goal
    const y = -1.55, f = (x, h, d) => P(t + x, e * (30.62 + d), y + h), lit = [[-2, 0], [-2, 0], [-2, 0], [-2, 0]], c = [1, 0.05, 0.04];
    for (const [ax, az, bx, bz] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { const w = 0.16, q = [f(ax * w, 0, az * w), f(bx * w, 0, bz * w), f(bx * w * 0.8, 0.34, bz * w * 0.8), f(ax * w * 0.8, 0.34, az * w * 0.8)], a = [f(ax * 0.1, -0.12, az * 0.1), f(bx * 0.1, -0.12, bz * 0.1), f(bx * 0.1, 0, bz * 0.1), f(ax * 0.1, 0, az * 0.1)]; quad(q, c, lit); quad([...q].reverse(), c, lit); quad(a, dark); quad([...a].reverse(), dark); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d'); canvas.width = W; canvas.height = H; c.fillStyle = INK; c.fillRect(0, 0, W, H);
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.name = 'arena-boards';
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    name: 'arena-boards', uniforms: { ...uniforms, tBoard: { value: tex } }, side: THREE.FrontSide,
    vertexShader: 'attribute vec3 color; varying vec2 vUv; varying vec3 vC; void main() { vUv = uv; vC = color; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tBoard; uniform vec3 uAlw; uniform float uGoal; varying vec2 vUv; varying vec3 vC;
void main() { vec3 c = vUv.x < -1.5 ? vC * (0.12 + 9.0 * uGoal) : vUv.x < -0.5 ? vC * uAlw * 0.3 : texture2D(tBoard, vUv).rgb * 1.15; gl_FragColor = vec4(c, 0.5);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }));
  mesh.name = 'arena-boards'; mesh.matrixAutoUpdate = false; mesh.frustumCulled = false;

  // the net behind each goal, let down for a game
  const np = [], nu = []; for (const e of [1, -1]) for (let k = 0; k < 6; k++) { const a = -10.8 + 3.6 * k, b = a + 3.6, z = (t) => e * (30.6 - Math.max(0, Math.abs(t) - 7) * 0.62); for (const [t, y] of [[a, -1], [b, -1], [b, 11.6], [a, -1], [b, 11.6], [a, 11.6]]) { np.push(...P(t, z(t), y)); nu.push(t, y); } }
  const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(np, 3)); ng.setAttribute('uv', new THREE.Float32BufferAttribute(nu, 2));
  const net = new THREE.Mesh(ng, new THREE.ShaderMaterial({
    name: 'arena-net', transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vUv; void main() { vec2 q = vUv / 0.1, w = fwidth(q); vec2 d = abs(fract(q) - 0.5) * 2.0; vec2 l = clamp((0.05 + w * 1.2 - d) / max(w * 1.2, 0.001), 0.0, 1.0) * min(vec2(1.0), 0.05 / max(w, 0.001)); gl_FragColor = vec4(vec3(0.02), 0.05 + 0.4 * max(l.x, l.y)); }` }));
  net.name = 'arena-net'; net.matrixAutoUpdate = false; net.frustumCulled = false; net.renderOrder = 3;

  // more light on the ice than the lamps of a quiet day give: what is drawn there already, lifted; red before the goals after one (uGlow, once and slowly: no flicker): times (rgb + alpha)
  const ip = [], iu = [], ro = 6.6, wx = 13.68, wy = 30.45, ring = []; for (let q = 0; q < 4; q++) for (let k = 0; k <= 6; k++) { const a = (q + k / 6) * Math.PI / 2, x = Math.cos(a), y = Math.sin(a), sx = q === 0 || q === 3 ? 1 : -1, sy = q < 2 ? 1 : -1; ring.push([sx * (wx - ro) + x * ro, sy * (wy - ro) + y * ro]); }
  for (let k = 0; k < ring.length; k++) { const a = ring[k], b = ring[(k + 1) % ring.length]; ip.push(...P(0, 0, -4.448), ...P(b[0], b[1], -4.448), ...P(a[0], a[1], -4.448)); iu.push(0, 0, ...b, ...a); }
  const ig = new THREE.BufferGeometry(); ig.setAttribute('position', new THREE.Float32BufferAttribute(ip, 3)); ig.setAttribute('uv', new THREE.Float32BufferAttribute(iu, 2));
  const flood = new THREE.Mesh(ig, new THREE.ShaderMaterial({
    name: 'arena-flood', uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'varying vec2 vR; void main() { vR = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float uFlood, uGlow; varying vec2 vR; void main() { vec2 d = vec2(vR.x, abs(vR.y) - 27.1); float g = uGlow * exp(-dot(d, d) / 90.0); gl_FragColor = vec4(uFlood * mix(vec3(1.0), vec3(1.0, 0.1, 0.08), g) + vec3(0.55 * g, 0.0, 0.0), 1.0 - 0.55 * g); }' }));
  flood.name = 'arena-flood'; flood.matrixAutoUpdate = false; flood.frustumCulled = false; flood.renderOrder = -2;

  let last_ = -1; // what is on it
  const two = (n) => (n < 10 ? `0${n}` : `${n}`);
  const FELL = { [IN]: 'GOAL!', [SAVED]: 'SAVED', [MISSED]: 'WIDE', [OVER]: 'TOO HIGH', [POST]: 'THE POST!' };
  /** Five shots at the goalkeeper (src/arena/shootout.js): a lamp for each, and what became of the last. */
  function five(g, blink) {
    const last = g.last, goal = last === IN && g.phase !== DONE; let code = 0; for (let k = 0; k < SHOTS; k++) code = code * 6 + g.marks[k]; code = -2 - code * 40 - g.shot * 4 - (g.phase === DONE ? 2 : 0) - (goal && blink ? 1 : 0);
    if (code === last_) return; last_ = code; const say = (t, x, y, h, color) => write(c, t, x, y, h, color, { align: 0.5, wide: 1.05 }), [on, off] = goal && blink ? [GOLD, INK] : [RED, PALE];
    c.fillStyle = INK; c.fillRect(0, 0, W, H); c.fillStyle = on; c.fillRect(0, 0, MW, 120); say('FIVE SHOTS', MW / 2, 88, 58, off);
    for (let k = 0; k < SHOTS; k++) { const x = MW / 2 + (k - 2) * 128; c.beginPath(); c.arc(x, 204, 40, 0, 7); c.fillStyle = g.marks[k] === IN ? GOLD : '#1d2430'; c.fill(); if (g.marks[k] && g.marks[k] !== IN) { c.fillStyle = '#7d8696'; c.fillRect(x - 24, 199, 48, 10); } }
    const word = g.phase === DONE ? `${g.scored} OF ${SHOTS}` : FELL[last] ?? `SHOT ${g.shot + 1}`, h = Math.min(130, 660 / textWidth(word, 1, 1.05)); c.fillStyle = goal ? on : '#141a24'; c.fillRect(0, 290, MW, MH - 290); say(word, MW / 2, 290 + (MH - 290 + h) / 2, h, goal ? off : PALE);
    c.fillStyle = on; c.fillRect(0, RY - 6, W, RH + 12); [goal ? 'GOAL!' : 'FIVE SHOTS', `${g.scored} IN`, goal ? 'GOAL!' : 'OPEN ICE'].forEach((t, i) => say(t, W * (i + 0.5) / 3, RY + 48, 34, off)); tex.needsUpdate = true;
  }
  /** now: of schedule.look(); goal: just scored; saved for `code`, so that nothing is painted twice. shots: somebody shoots at the goalkeeper. */
  function paint(now, home, guests, goal, tonight, blink = false, shots = null) {
    if (shots) { five(shots, blink); return; }
    const left = Math.ceil(now.left), code = now.phase * 1e7 + (now.phase === NONE ? (tonight ? 1 : 0) : left * 100 + home * 10 + guests + now.period * 1e6) + (goal ? (blink ? 0.5 : 0.25) : 0);
    if (code === last_) return; last_ = code;
    const say = (t, x, y, h, color, align = 0.5) => write(c, t, x, y, h, color, { align, wide: 1.05 });
    c.fillStyle = INK; c.fillRect(0, 0, W, H);
    if (now.phase === NONE) {
      c.fillStyle = RED; c.fillRect(0, 0, MW, 120); say('NEXT GAME', MW / 2, 88, 58, PALE);
      say(tonight ? 'TONIGHT' : 'FRIDAY', MW / 2, 262, 92, GOLD); say('PUCK DROPS 7:00', MW / 2, 372, 52, PALE); say('DOORS 5:30', MW / 2, 456, 40, PALE);
    } else {
      for (const [x, name, n, bg] of [[0, 'HOME', home, RED], [MW - 236, 'GUESTS', guests, '#28415f']]) { c.fillStyle = bg; c.fillRect(x, 0, 236, 306); say(name, x + 118, 62, 34, PALE); say(`${n}`, x + 118, 270, 170, PALE); }
      say(`${Math.floor(left / 60)}:${two(left % 60)}`, MW / 2, 118, 76, GOLD); say('PERIOD', MW / 2, 178, 26, PALE); say(`${now.period}`, MW / 2, 274, 76, PALE);
      const [on, off] = blink ? [RED, PALE] : [GOLD, INK]; c.fillStyle = goal ? on : '#141a24'; c.fillRect(0, 318, MW, MH - 318);
      const word = goal ? 'GOAL!' : now.phase === OPEN ? 'WELCOME' : now.phase === WARMUP ? 'WARM-UP' : now.phase === BREAK ? 'BREAK' : now.phase === AFTER ? 'GOOD NIGHT' : left % 90 < 45 ? 'MAKE NOISE' : 'GO HOME TEAM';
      const h = Math.min(120, 660 / textWidth(word, 1, 1.05)); say(word, MW / 2, 318 + (MH - 318 + h) / 2, h, goal ? off : PALE);
    }
    c.fillStyle = goal && !blink ? GOLD : RED; c.fillRect(0, RY - 6, W, RH + 12);
    const run = now.phase === NONE ? ['THE ICE IS OPEN', 'FIVE SHOTS', 'HOCKEY FRIDAY 7:00'] : goal ? ['GOAL!', 'GOAL!', 'GOAL!'] : ['HOME', `${home} - ${guests}`, 'GUESTS'];
    run.forEach((t, i) => say(t, W * (i + 0.5) / 3, RY + 48, 34, goal && !blink ? INK : PALE));
    tex.needsUpdate = true;
  }
  return { mesh, net, flood, paint, triangles: idx.length / 3 };
}

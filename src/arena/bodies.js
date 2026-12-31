// The figures of a game night that are too many or too different for src/crowd.js: the far spectators (28 triangles each, one draw call a
// block of the stands), the nearer ones (the street people's own coarse body, bent once into the few poses of the stands: one draw call for
// all) and those on the ice and on the benches (one draw call for all). Everything that moves on them is worked out in
// the vertex shader from a few numbers. The light is the bowl's own (uAlw of src/interiors.js), as on the seats round them.
import * as THREE from 'three';
import { Pose, SKIN_ROWS, SLOT, personGeometry, poseCheer, poseClap, poseSit, poseStand, writeSkinRows } from '../character.js';

const LIGHT = /* glsl */`
uniform vec3 uAlw;
varying vec3 vCol;
vec3 shade(vec3 c, vec3 n, float lit) { return c * c * uAlw * lit * (0.66 + 0.3 * n.y + 0.1 * abs(n.x)) * 0.31831; }
`;
// Spectators: lit from above and below as src/crowd.js lights its people in a room (LIT in index.js). And who of the two figures of
// one person is drawn: about uReach metres from the eye, each at a distance of his own, the one dissolves into the other.
const SEEN = /* glsl */`
uniform float uReach;
varying float vFar;
vec3 shadeFan(vec3 c, vec3 n, float lit) { return c * (c * (c * 0.305306 + 0.682171) + 0.012523) * uAlw * lit * (0.7375 + 0.2625 * n.y) * 0.31831; }
float farOff(vec3 at, float own) { return clamp((distance(at + vec3(0.0, 0.9, 0.0), cameraPosition) - uReach + 3.0 * own) / 0.9, 0.0, 1.0); }
`;
const FRAG_FAN = (keep) => /* glsl */`
varying vec3 vCol; varying float vFar;
void main() {
  float dots = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
  if (${keep}) discard;
  gl_FragColor = vec4(vCol, 0.6);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
const FRAG = /* glsl */`
varying vec3 vCol;
void main() { gl_FragColor = vec4(vCol, 0.6);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
const TURN = /* glsl */`
vec3 turned(vec3 v, float h) { float c = cos(h), s = sin(h); return vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c); }
`;

/** Collects flat faces: each a list of corners, seen from the side they turn round anticlockwise. tell: of each extra attribute one number, or a list a corner. */
function faces(extra) {
  const pos = [], nrm = [], idx = [], more = Object.fromEntries(extra.map((k) => [k, []]));
  return {
    face(q, tell) {
      const [a, b, c] = q, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, at = pos.length / 3;
      q.forEach((p, i) => { pos.push(...p); nrm.push(n[0] / l, n[1] / l, n[2] / l); for (const k of extra) more[k].push(...(Array.isArray(tell[k]) ? tell[k][i] : [tell[k]])); });
      for (let i = 2; i < q.length; i++) idx.push(at, at + i - 1, at + i);
    },
    done(sizes) {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
      for (const k of extra) g.setAttribute(k, new THREE.Float32BufferAttribute(more[k], sizes[k])); g.setIndex(idx); return g;
    },
  };
}
/** The sides and top of a box that is narrower at the top; no underside. b: [x0, x1, z0, z1] below at y0, t the same above at y1. */
const box = (y0, b, y1, t) => {
  const [a, c, e, f] = b, [A, C, E, G] = t, p = [[a, y0, e], [c, y0, e], [c, y0, f], [a, y0, f]], q = [[A, y1, E], [C, y1, E], [C, y1, G], [A, y1, G]];
  return { front: [p[1], p[0], q[0], q[1]], right: [p[2], p[1], q[1], q[2]], back: [p[3], p[2], q[2], q[3]], left: [p[0], p[3], q[3], q[0]], top: [q[3], q[2], q[1], q[0]] };
};

/** Seen from: 0 the front, 1 the front and both sides, 2 the front and his right (screen left), 3 the front and his left, 4 behind and both sides: the first of the groups of four triangles, and how many. */
const WINDOW = [[1, 2], [0, 4], [1, 3], [0, 3], [3, 4]];
// ---- spectators: looks along -z, y 0 the step he sits on, z 0 the middle of his seat

function fanGeometry() {
  const K = faces(['aK', 'aStand']), up = (q, y, z = 0) => q.map((p) => [p[0], p[1] + y, p[2] + z]);
  const put = (q, k, stand) => K.face(q, { aK: k, aStand: stand });
  const torso = box(0.44, [-0.17, 0.17, -0.12, 0.1], 0.99, [-0.17, 0.17, -0.07, 0.08]), head = box(1.0, [-0.08, 0.08, -0.1, 0.08], 1.22, [-0.055, 0.055, -0.075, 0.055]);
  const some = (names) => { for (const k of names) { put(torso[k], 0, up(torso[k], 0.42, 0.02)); put(head[k], k === 'front' ? 1 : 2, up(head[k], 0.42, 0.02)); } };
  for (const k of ['left', 'front', 'top', 'right', 'back', 'top', 'left']) some([k]); // (each four triangles; in this order, so that from every side a run of it is all one sees of him: WINDOW)
  put([[0.16, 0.56, 0], [0.16, 0.54, -0.42], [-0.16, 0.54, -0.42], [-0.16, 0.56, 0]], 3, [[0.16, 0.9, -0.08], [0.15, 0.5, -0.1], [-0.15, 0.5, -0.1], [-0.16, 0.9, -0.08]]);
  put([[0.16, 0.54, -0.42], [0.15, 0.03, -0.44], [-0.15, 0.03, -0.44], [-0.16, 0.54, -0.42]], 3, [[0.15, 0.5, -0.1], [0.14, 0.02, -0.08], [-0.14, 0.02, -0.08], [-0.15, 0.5, -0.1]]);
  for (const e of [1, -1]) { // an arm: shoulder, shoulder, hand, hand (aK 4: they rise)
    const q = [[e * 0.24, 0.9, -0.05], [e * 0.15, 0.96, -0.09], [e * 0.1, 0.6, -0.36], [e * 0.17, 0.6, -0.34]], s = [[e * 0.24, 1.32, -0.04], [e * 0.15, 1.38, -0.08], [e * 0.13, 0.98, -0.26], [e * 0.2, 0.98, -0.24]];
    if (e < 0) { q.reverse(); s.reverse(); }
    K.face(q, { aK: e > 0 ? [[0], [0], [4], [4]] : [[4], [4], [0], [0]], aStand: s });
  }
  return K.done({ aK: 1, aStand: 3 });
}
export function createFans(uniforms) {
  const base = fanGeometry();
  const material = new THREE.ShaderMaterial({
    name: 'arena-fans', uniforms,
    vertexShader: /* glsl */`
attribute float aK; attribute vec3 aStand;
attribute vec4 iP; attribute vec4 iR; attribute vec3 iT, iS, iH, iL;   // place, heading; chance, stands, light, hidden; top, skin, hair, legs
uniform float uTime, uCheer, uFill, uBeat;
${LIGHT}${SEEN}${TURN}
void main() {
  vFar = farOff(iP.xyz, fract(iR.x * 91.7)); if (vFar <= 0.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  float up = smoothstep(iR.x * 0.6, iR.x * 0.6 + 0.25, uCheer), stand = max(iR.y, up), beat = abs(sin(uTime * 3.6 + (iR.y > 0.5 ? 0.0 : iR.x * 6.3)));
  vec3 p = mix(position, aStand, stand);
  p.x += 0.03 * sin(uTime * 0.7 + iR.x * 40.0) * step(0.5, p.y);
  if (aK > 3.5) { p.y += (0.72 * up + 0.3 * uBeat * iR.y) * (0.75 + 0.25 * beat); p.x *= 1.0 + 0.7 * up; }
  p.y += 0.1 * beat * up + 0.05 * beat * uBeat * iR.y;
  p *= step(iR.x, uFill) * step(iR.w, 0.5) * (0.94 + 0.12 * fract(iR.x * 57.0));
  vec3 n = turned(normal, iP.w), c = aK < 0.5 ? iT : aK < 1.5 ? iS : aK < 2.5 ? iH : aK < 3.5 ? iL : iS;
  vCol = shadeFan(c, n, iR.z * 4.0) * (aK > 2.5 && aK < 3.5 ? 0.75 : 1.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(turned(p, iP.w) + iP.xyz, 1.0);
}`,
    fragmentShader: FRAG_FAN('vFar <= dots'),
  });
  /** One block of the stands. list: [{ x, y, z, h, r, stands, light, top, skin, hair, legs }], colours THREE.Color as painted. */
  return function block(list) {
    const n = list.length, g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of Object.keys(base.attributes)) g.setAttribute(k, base.attributes[k]);
    const P = new Float32Array(n * 4), R = new Uint8Array(n * 4), C = ['top', 'skin', 'hair', 'legs'].map(() => new Uint8Array(n * 3)), ball = new THREE.Box3();
    list.forEach((f, i) => { P.set([f.x, f.y, f.z, f.h], i * 4); R.set([f.r * 254 + 1, f.stands ? 255 : 0, f.light * 255, 0], i * 4); ['top', 'skin', 'hair', 'legs'].forEach((k, q) => C[q].set([f[k] >> 16 & 255, f[k] >> 8 & 255, f[k] & 255], i * 3)); ball.expandByPoint(new THREE.Vector3(f.x, f.y + 0.9, f.z)); });
    g.setAttribute('iP', new THREE.InstancedBufferAttribute(P, 4)); const r = new THREE.InstancedBufferAttribute(R, 4, true); g.setAttribute('iR', r);
    ['iT', 'iS', 'iH', 'iL'].forEach((k, q) => g.setAttribute(k, new THREE.InstancedBufferAttribute(C[q], 3, true)));
    g.instanceCount = n; g.boundingSphere = ball.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 1.2;
    const m = new THREE.Mesh(g, material); m.name = 'arena-fans'; m.matrixAutoUpdate = false; m.userData.triangles = 16; // (at most)
    m.userData.simple = (from) => { g.setDrawRange(WINDOW[from][0] * 12, WINDOW[from][1] * 12); return n * WINDOW[from][1] * 4; } // legs and arms nobody sees from where he is drawn so
    m.userData.hide = (i, on) => { R[i * 4 + 3] = on ? 255 : 0; r.needsUpdate = true; };
    return m;
  };
}

// ---- the nearer spectators: the coarse body of src/character.js as it sits, stands, claps and cheers

export const BACK = 0.14; // m: so far towards his seat, tipped up, steps who lets somebody by
const LONG = 7, BARE = 9; // colour slot of a forearm that may be bare
function nearGeometry() {
  const own = [], idx = [], rows = [], pose = new Pose();
  for (const f of [(p) => poseSit(p, 1), (p) => poseStand(p, 1), (p) => poseClap(p, 0.1), (p) => poseCheer(p, 0.4)]) { pose.reset(); f(pose); rows.push(writeSkinRows(pose, new Float32Array(SKIN_ROWS * 4))); }
  const at = rows.map(() => []), bent = rows.map(() => []);
  /** A corner: where it is on the upright body, which way it looks, its two bones and the second one's weight, whose colour (as aK of the far figure), how much light it gets. */
  const corner = (p, n, b0, b1, w, k, light) => {
    rows.forEach((r, q) => {
      const by = (b, h, one) => [0, 1, 2].map((e) => { const o = b * 12 + e * 4; return r[o] * h[0] + r[o + 1] * h[1] + r[o + 2] * h[2] + (one ? r[o + 3] : 0); }), mixed = (h, one) => { const x = by(b0, h, one), y = w > 0 ? by(b1, h, one) : x; return x.map((e, i) => e + (y[i] - e) * w); };
      at[q].push(...mixed(p, true)); const m = mixed(n, false), l = Math.hypot(...m) || 1; bent[q].push(...m.map((e) => e / l));
    });
    own.push(k, light); return own.length / 2 - 1;
  };
  const take = (g, want) => {
    const P = g.attributes.position.array, N = g.attributes.normal.array, S = g.attributes.aSkin.array, F = g.attributes.aInfo.array, I = g.index.array, seen = new Map();
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i]; if (!want(F[a * 4], F[a * 4 + 2], S[a * 4 + 3])) continue;
      for (let j = 0; j < 3; j++) {
        const v = I[i + j], slot = S[I[i + 2] * 4 + 3], key = v * 32 + slot; let k = seen.get(key); // (a face has the colour of its last corner, as there)
        if (k === undefined) {
          const p = P.slice(v * 3, v * 3 + 3), n = N.slice(v * 3, v * 3 + 3), region = F[v * 4 + 2], w = S[v * 4 + 2] > 1.5 ? S[v * 4 + 2] - 2 : S[v * 4 + 2];
          // aK as the far figure has it: 0 top, 1 skin, 2 hair, 3 legs; 5 shoes; the light kept off under the arms, the chin, between the legs
          const inward = Math.max(0, -F[v * 4 + 1] * n[0]), up = (a, b) => Math.min(1, Math.max(0, (p[1] - a) / (b - a)));
          const hid = region === 2 ? 0.42 * inward * up(0.35, 0.86) + 0.35 * up(0.84, 0.9) : region === 1 ? 0.4 * inward * up(1.0, 1.32) : region === 3 && p[1] < 1.56 ? 0.42 * up(1.47, 1.545) * (0.45 - 0.55 * n[2]) : 0;
          k = corner(p, n, S[v * 4], S[v * 4 + 1], w, slot === SLOT.skin ? 1 : slot === SLOT.hair ? 2 : slot === SLOT.forearm ? BARE : slot === SLOT.hips || slot === SLOT.thigh || slot === SLOT.shin ? 3 : slot === SLOT.sock ? 3 : 0, 1 - hid); seen.set(key, k);
        }
        idx.push(k);
      }
    }
  };
  take(personGeometry(2), (part, region, slot) => part === 0 && (region === 0 && slot !== SLOT.hips && slot !== SLOT.waist || region === 1 || region === 4 ));
  take(personGeometry(3), (part, region) => part === 0 && region === 2); // (of the legs little is seen behind the row before him, of the shoes nothing)
  // the head: rounder than the coarse body's, which is only ever seen from 40 m
  const R = [0.076, 0.117, 0.096], M = [0, 1.652, -0.004], ROUND = 8, UP = [-0.82, -0.25, 0.42, 0.85], on = (i, y, big) => { const a = (i + 0.5) / ROUND * 2 * Math.PI, r = Math.sqrt(1 - y * y), n = [Math.sin(a) * r, y, -Math.cos(a) * r]; return [[M[0] + n[0] * R[0] * big, M[1] + y * R[1] * big, M[2] + n[2] * R[2] * big * (y < 0 ? 1 + 0.08 * y : 1)], n]; };
  const memo = new Map(), head = (i, j, k) => { const key = `${i % ROUND} ${j} ${k}`; let v = memo.get(key); if (v === undefined) { const [p, n] = j < 0 ? [[0, M[1] - R[1] * 0.98, -0.03], [0, -1, 0]] : j >= UP.length ? [[0, M[1] + R[1] * 1.07, M[2]], [0, 1, 0]] : on(i, UP[j], k === 2 ? 1.07 : 1); memo.set(key, v = corner(p, n, 2, 2, 0, k, j < 1 ? 0.8 : 1)); } return v; };
  for (let j = -1; j < UP.length; j++) for (let i = 0; i < ROUND; i++) {
    const face = Math.min((i + 1) % ROUND, ROUND - (i + 1) % ROUND), k = j >= 2 || j === 1 && face > 1 || j === 0 && face > 2 ? 2 : 1; // (face: 0 looks straight ahead)
    if (j < UP.length - 1) idx.push(head(i, j, k), head(i, j + 1, k), head(i + 1, j + 1, k)); if (j >= 0) idx.push(head(i, j, k), head(i + 1, j + 1, k), head(i + 1, j, k));
  }
  const quad = (q, n, k, b = 2, light = 1) => { const c = q.map((p) => corner(p, n, b, b, 0, k, light)); idx.push(c[0], c[1], c[2], c[0], c[2], c[3]); };
  for (const e of [-1, 1]) { const x = e * 0.031; quad([[x + 0.013, 1.66, -0.102], [x - 0.013, 1.66, -0.102], [x - 0.013, 1.669, -0.101], [x + 0.013, 1.669, -0.101]], [0, 0, -1], 4); } // eyes
  quad([[0.02, 1.592, -0.0975], [-0.02, 1.592, -0.0975], [-0.02, 1.599, -0.0985], [0.02, 1.599, -0.0985]], [0, 0, -1], 6); // mouth
  for (let i = 0; i < 5; i++) { const at = (j) => (j / 5 - 0.5) * 2 * Math.PI, a = at(i), b = at(i + 1), v = (t, r, y) => corner([Math.sin(t) * r, y, 0.016 + Math.cos(t) * r], [Math.sin(t), 0, Math.cos(t)], y < 1.5 ? 1 : 2, 2, 0, 1, y < 1.5 ? 1 : 0.75), q = [v(a, 0.066, 1.42), v(b, 0.066, 1.42), v(b, 0.052, 1.57), v(a, 0.052, 1.57)]; idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); } // neck
  // the shoulders up to the neck: the chest taken above is open there, and from a row higher one looked into it
  const RIM = [[0.108, 0.1], [0.159, -0.031], [0, -0.096], [-0.159, -0.031], [-0.108, 0.1]].map(([x, z]) => { const t = Math.atan2(x, z), n = [Math.sin(t) * 0.45, 0.89, Math.cos(t) * 0.45]; return [corner([x, 1.37, z], n, 1, 1, 0, 0, 1), corner([Math.sin(t) * 0.064, 1.435, 0.016 + Math.cos(t) * 0.064], n, 1, 1, 0, 0, 0.85)]; });
  for (let i = 0; i < 5; i++) { const [a, d] = RIM[i], [b, c] = RIM[(i + 1) % 5]; idx.push(a, b, c, a, c, d); }
  for (let i = 0; i < 4; i++) { const at = (j) => (j / 4 - 0.5) * 1.15 * Math.PI, v = (t, r, y) => corner([Math.sin(t) * r, y, 0.012 + Math.cos(t) * r * 1.1], [Math.sin(t), 0.1, Math.cos(t)], 2, 1, y < 1.5 ? 0.5 : 0, LONG, 1), a = at(i), b = at(i + 1), q = [v(a, 0.096, 1.4), v(b, 0.096, 1.4), v(b, 0.083, 1.66), v(a, 0.083, 1.66)]; idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); } // long hair
  const g = new THREE.InstancedBufferGeometry(); g.setIndex(idx);
  ['position', 'aStand', 'aClap', 'aCheer'].forEach((k, q) => g.setAttribute(k, new THREE.Float32BufferAttribute(at[q], 3)));
  ['normal', 'aUp'].forEach((k, q) => g.setAttribute(k, new THREE.Float32BufferAttribute(bent[q], 3))); g.setAttribute('aK', new THREE.Float32BufferAttribute(own, 2));
  return g;
}
/** Those within uReach of the eye: { mesh, put(f), send() }, filled anew each picture; f: as createFans() takes it, and `back`: how far he has stepped back to let somebody by (0..1). */
export function createNear(uniforms, most) {
  const g = nearGeometry(), iP = new Float32Array(most * 4), iR = new Uint8Array(most * 4), C = new Uint8Array(most * 16), add = (k, a, n, u) => { const b = new THREE.InstancedBufferAttribute(a, n, u).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b; };
  const P = add('iP', iP, 4, false), R = add('iR', iR, 4, true), col = new THREE.InstancedInterleavedBuffer(C, 16, 1).setUsage(THREE.DynamicDrawUsage);
  ['iT', 'iS', 'iH', 'iL'].forEach((k, q) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(col, 4, q * 4, true)));
  const material = new THREE.ShaderMaterial({
    name: 'arena-near', uniforms, vertexShader: /* glsl */`
attribute vec2 aK; attribute vec3 aStand, aClap, aCheer, aUp;
attribute vec4 iP, iR, iT, iS, iH, iL;   // place, heading; chance, stands, light, stepped back; top (w: bare forearms), skin, hair (w: long), legs
uniform float uTime, uCheer, uFill, uBeat;
${LIGHT}${SEEN}${TURN}
void main() {
  vFar = farOff(iP.xyz, fract(iR.x * 91.7));
  float up = smoothstep(iR.x * 0.6, iR.x * 0.6 + 0.25, uCheer), by = iR.w, stand = max(max(iR.y, up), by), beat = abs(sin(uTime * 3.6 + (iR.y > 0.5 ? 0.0 : iR.x * 6.3)));
  vec3 p = mix(position, mix(aStand, aClap, uBeat * iR.y * (1.0 - by) * (0.7 + 0.3 * beat)), smoothstep(0.0, 1.0, stand)); p = mix(p, aCheer, up * (1.0 - by));
  vec3 n = turned(normalize(mix(normal, aUp, stand)), iP.w);
  p.x += 0.03 * sin(uTime * 0.7 + iR.x * 40.0) * smoothstep(0.5, 1.4, p.y);
  p.y += (0.1 * beat * up + 0.05 * beat * uBeat * iR.y) * (1.0 - by);
  p.z += ${BACK.toFixed(3)} * by;
  p *= 0.94 + 0.12 * fract(iR.x * 57.0);
  vec3 c = aK.x < 0.5 ? iT.rgb : aK.x < 1.5 ? iS.rgb : aK.x < 2.5 ? iH.rgb : aK.x < 3.5 ? iL.rgb : aK.x < 4.5 ? iS.rgb * 0.3 : aK.x < 6.5 ? iS.rgb * vec3(0.74, 0.55, 0.55) : aK.x < 7.5 ? iH.rgb : mix(iT.rgb, iS.rgb, step(0.5, iT.w));
  if (aK.x > 6.5 && aK.x < 7.5 && iH.w < 0.5) p = vec3(0.0, 1.0, 0.0); // short hair
  vCol = shadeFan(c, n, iR.z * 4.0) * aK.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(turned(p, iP.w) + iP.xyz, 1.0);
}`, fragmentShader: FRAG_FAN('vFar > dots'),
  });
  const mesh = new THREE.Mesh(g, material); mesh.name = 'arena-near'; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.userData.triangles = g.index.count / 3; g.instanceCount = 0;
  let n = 0; const parts = [[P, 4], [R, 4], [col, 16]];
  return {
    mesh, get count() { return n; },
    put(f) {
      if (n >= most) return; const o = n * 4, c = n++ * 16; iP[o] = f.x; iP[o + 1] = f.y; iP[o + 2] = f.z; iP[o + 3] = f.h; iR[o] = f.r * 254 + 1; iR[o + 1] = f.stands ? 255 : 0; iR[o + 2] = f.light * 255; iR[o + 3] = f.back * 255;
      C[c] = f.top >> 16; C[c + 1] = f.top >> 8; C[c + 2] = f.top; C[c + 3] = f.bare ? 255 : 0; C[c + 4] = f.skin >> 16; C[c + 5] = f.skin >> 8; C[c + 6] = f.skin; C[c + 8] = f.hair >> 16; C[c + 9] = f.hair >> 8; C[c + 10] = f.hair; C[c + 11] = f.long ? 255 : 0; C[c + 12] = f.legs >> 16; C[c + 13] = f.legs >> 8; C[c + 14] = f.legs;
    },
    begin() { n = 0; },
    send() { g.instanceCount = n; mesh.visible = n > 0; if (!n) return; for (const [b, k] of parts) { b.clearUpdateRanges(); b.addUpdateRange(0, n * k); b.needsUpdate = true; } },
  };
}
// ---- on the ice: looks along -z, y 0 the ice. Bones: 0 body, 1 and 2 legs, 3 arms and stick. Colours: 0 jersey, 1 stripe, 2 breeches, 3 helmet, 4 skin, 5 black, 6 socks, 7 stick, 8 number

function skaterGeometry() {
  const K = faces(['aK', 'aB']), put = (o, k, b, only) => { for (const [f, q] of Object.entries(o)) if (!only || only.includes(f)) K.face(q, { aK: k, aB: b }); };
  const sides = ['front', 'right', 'back', 'left'];
  for (const e of [-1, 1]) {
    const x = e * 0.13, b = e < 0 ? 1 : 2, w = (a, z0, z1) => [x - a, x + a, z0, z1];
    put(box(0.0, w(0.012, -0.2, 0.16), 0.05, w(0.012, -0.2, 0.16)), 5, b, ['right', 'left']); // the blade
    put(box(0.05, w(0.05, -0.19, 0.12), 0.2, w(0.055, -0.08, 0.1)), 5, b);
    put(box(0.18, w(0.065, -0.08, 0.09), 0.36, w(0.075, -0.09, 0.09)), 6, b, sides); put(box(0.36, w(0.077, -0.095, 0.09), 0.42, w(0.079, -0.097, 0.09)), 1, b, sides); put(box(0.42, w(0.077, -0.1, 0.09), 0.56, w(0.08, -0.09, 0.09)), 6, b, sides);
    put(box(0.5, w(0.115, -0.12, 0.13), 0.98, w(0.12, -0.12, 0.15)), 2, b);
  }
  put(box(0.86, [-0.25, 0.25, -0.15, 0.17], 1.0, [-0.25, 0.25, -0.15, 0.17]), 0, 0, sides); put(box(1.0, [-0.255, 0.255, -0.155, 0.175], 1.09, [-0.255, 0.255, -0.155, 0.175]), 1, 0, sides);
  put(box(1.09, [-0.25, 0.25, -0.15, 0.17], 1.5, [-0.27, 0.27, -0.13, 0.13]), 0, 0); K.face([[-0.12, 1.16, 0.171], [0.12, 1.16, 0.171], [0.12, 1.42, 0.146], [-0.12, 1.42, 0.146]], { aK: 8, aB: 0 });
  put(box(1.5, [-0.08, 0.08, -0.13, 0.07], 1.62, [-0.085, 0.085, -0.14, 0.07]), 4, 0, sides); put(box(1.62, [-0.1, 0.1, -0.15, 0.12], 1.8, [-0.08, 0.08, -0.1, 0.09]), 3, 0); put(box(1.52, [-0.1, 0.1, 0.0, 0.12], 1.63, [-0.1, 0.1, -0.02, 0.12]), 3, 0, ['right', 'left', 'back']);
  const limb = (a, b, r, s, k) => { // a square rod from a to b
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), u = Math.abs(d[1]) / l > 0.9 ? [1, 0, 0] : [0, 1, 0], cr = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    let v = cr(d, u); const lv = Math.hypot(...v); v = v.map((x) => x / lv); const w = cr(d, v).map((x) => x / l), at = (p, i, q) => p.map((x, j) => x + (v[j] * [1, 1, -1, -1][i] + w[j] * [-1, 1, 1, -1][i]) * q);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; K.face([at(a, i, r), at(a, j, r), at(b, j, s), at(b, i, s)], { aK: k, aB: 3 }); }
  };
  limb([-0.29, 1.42, 0], [-0.36, 1.13, -0.16], 0.075, 0.07, 0); limb([-0.36, 1.13, -0.16], [-0.2, 0.98, -0.4], 0.066, 0.055, 1); limb([-0.2, 0.98, -0.4], [-0.15, 0.95, -0.49], 0.062, 0.058, 5);
  limb([0.29, 1.42, 0], [0.38, 1.12, -0.1], 0.075, 0.07, 0); limb([0.38, 1.12, -0.1], [0.28, 0.84, -0.36], 0.066, 0.055, 1); limb([0.28, 0.84, -0.36], [0.26, 0.76, -0.44], 0.062, 0.058, 5);
  limb([-0.21, 1.03, -0.4], [0.62, 0.07, -0.95], 0.016, 0.016, 7);
  put({ a: [[0.6, 0.02, -0.93], [0.6, 0.1, -0.93], [0.42, 0.09, -1.2], [0.42, 0.02, -1.2]], b: [[0.42, 0.02, -1.2], [0.42, 0.09, -1.2], [0.6, 0.1, -0.93], [0.6, 0.02, -0.93]] }, 5, 3);
  return K.done({ aK: 1, aB: 1 });
}
export function createSkaters(uniforms, most) {
  const g = skaterGeometry(), P = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage), M = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const col = ['iJ', 'iU', 'iB', 'iF'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Uint8Array(most * 4), 4, true); g.setAttribute(k, a); return a; });
  g.setAttribute('iP', P); g.setAttribute('iM', M); g.instanceCount = 0;
  const material = new THREE.ShaderMaterial({
    name: 'arena-skaters', uniforms, vertexShader: /* glsl */`
attribute float aK, aB;
attribute vec4 iP, iM, iJ, iU, iB, iF;   // place, heading; stride, how far (0..1), bent over, 1 sits; jersey (w: keeper), stripe (w: no stick), breeches, face
// iM.w below 0: a goalkeeper so far down on his pads (to -1), iM.y is then to which side he throws himself; 2: nothing but a stick, as somebody holds it who
// stands upright, swung to the right and back by iM.z (0..1; below 0: through, to the left), iM.y times as large (the player's: src/arena/shoot-view.js)
const vec3 S0 = vec3(-0.21, 1.03, -0.4), S1 = vec3(0.83, -0.96, -0.55), H0 = vec3(-0.2, 1.1, -0.27), H1 = vec3(0.68, -1.05, -0.75);
uniform float uIce;
${LIGHT}${TURN}
vec3 pitch(vec3 v, float y, float a) { float c = cos(a), s = sin(a), dy = v.y - y; return vec3(v.x, y + dy * c + v.z * s, -dy * s + v.z * c); }
void main() {
  vec3 p = position, n = normal; float keeper = iJ.w, legs = step(0.5, aB) * step(aB, 2.5), e = aB < 1.5 ? -1.0 : 1.0, down = clamp(-iM.w, 0.0, 1.0), way = down > 0.0 ? iM.y : 0.0, far = iM.w < 0.0 ? 0.0 : iM.y;
  if (iM.w > 1.5) {
    if (aB > 2.5 && (aK > 6.5 || position.z < -0.8)) { float u = clamp(dot(p - S0, S1) / dot(S1, S1), 0.0, 1.0); p = H1 * u + (p - S0 - S1 * u) * 1.25; float c = cos(iM.z * 1.5), s = sin(iM.z * 1.5), w = abs(iM.z); p = vec3((p.x * c - p.z * s) * (1.0 + 0.25 * w), p.y * (1.0 - 0.55 * w), (p.x * s + p.z * c) * (1.0 + 0.25 * w)); n = vec3(n.x * c - n.z * s, n.y, n.x * s + n.z * c); p = (p + H0) * iM.y; p.y = max(p.y, 0.02); } else p = vec3(0.0, 1.0, 0.0);
  } else if (legs > 0.5) {
    float w = sin(iM.x + (e > 0.0 ? 3.14159 : 0.0)), a = iM.w > 0.5 ? -1.45 * step(0.4, p.y) : w * 0.62 * far;
    if (keeper > 0.5) { p.x = e * 0.13 + (p.x - e * 0.13) * (aK > 5.5 || aK == 1.0 ? 1.75 : 1.2) + e * 0.12; }
    if (iM.w > 0.5) { p = p.y > 0.45 ? vec3(p.x, 0.9 + p.z * 0.6, -(0.98 - p.y)) : vec3(p.x, p.y + 0.4, p.z - 0.42); }
    else { p = pitch(p, 0.95, a); n = pitch(n, 0.0, a); p.x += e * (0.05 + 0.24 * max(0.0, -w)) * far * (0.95 - position.y); p.y = max(p.y, position.y * 0.5); }
    if (down > 0.0) { // on his knees, the pads out to both sides along the ice
      float l = (0.56 - position.y) / 0.56, k = (position.y - 0.5) * 2.1; vec3 q = aK == 2.0 ? vec3(p.x + e * 0.08, mix(0.12, 0.55, k), p.z - 0.22 * (1.0 - k)) : vec3(e * (0.2 + l * 0.38), 0.15 + (p.x - e * 0.25) * e * 1.1, p.z - 0.24 - 0.1 * l);
      p = mix(p, q, down); p.x += way * 0.16 * down;
    }
  } else {
    if (aB > 2.5) { if (iU.w > 0.5 && aK > 6.5 || iU.w > 0.5 && position.z < -0.8) p = vec3(0.0, 1.0, 0.0); p.x += 0.12 * sin(iM.x) * far * step(p.z, -0.3);
      if (down > 0.0 && aK < 6.5 && p.z > -0.7) { float to = step(0.0, p.x * way) * abs(way) * down, out_ = clamp((1.42 - p.y) * 2.0, 0.0, 1.0); p.x += way * 0.34 * to * out_; p.y += 0.3 * to * out_; p.z += 0.12 * to * out_; } } // the glove goes out
    if (keeper > 0.5) p.x *= 1.18;
    p = pitch(p, 0.95, iM.z); n = pitch(n, 0.0, iM.z);
    if (down > 0.0) { p.y -= 0.36 * down; p.x += way * down * (0.1 + 0.42 * max(0.0, p.y - 0.45)); }
    if (aB > 2.5 && iM.w < 0.5) p.y = max(p.y, 0.02);
  }
  if (iM.w < 1.5) p.y -= (iM.w > 0.5 ? 0.42 : 0.07 * far + 0.1 * keeper * (1.0 - down)) * step(0.45, position.y);
  n = turned(n, iP.w);
  vec3 c = aK < 0.5 ? iJ.rgb : aK < 1.5 ? iU.rgb : aK < 2.5 ? iB.rgb : aK < 3.5 ? iU.rgb * iB.w + iB.rgb * (1.0 - iB.w) : aK < 4.5 ? iF.rgb : aK < 5.5 ? vec3(0.13) : aK < 6.5 ? iJ.rgb : aK < 7.5 ? vec3(0.62, 0.5, 0.33) : iU.rgb;
  if (keeper > 0.5 && aK > 5.5 && aK < 6.5) c = vec3(0.93);
  vCol = shade(c, n, 1.0) * uIce;
  gl_Position = projectionMatrix * viewMatrix * vec4(turned(p, iP.w) + iP.xyz, 1.0);
}`, fragmentShader: FRAG,
  });
  const mesh = new THREE.Mesh(g, material); mesh.name = 'arena-skaters'; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.userData.triangles = g.index.count / 3;
  const rgb = (h) => [h >> 16 & 255, h >> 8 & 255, h & 255];
  return {
    mesh,
    /** kit: { jersey, stripe, breeches, helmet (1: the stripe's colour), keeper, stick } */
    dress(i, k, face) { col[0].array.set([...rgb(k.jersey), k.keeper ? 255 : 0], i * 4); col[1].array.set([...rgb(k.stripe), k.stick === false ? 255 : 0], i * 4); col[2].array.set([...rgb(k.breeches), k.helmet ? 255 : 0], i * 4); col[3].array.set([...rgb(face), 0], i * 4); for (const c of col) c.needsUpdate = true; },
    put(i, x, y, z, h, stride, far, bent, sits) { const p = P.array, m = M.array, o = i * 4; p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = h; m[o] = stride; m[o + 1] = far; m[o + 2] = bent; m[o + 3] = sits; },
    send(n) { g.instanceCount = n; mesh.visible = n > 0; P.needsUpdate = M.needsUpdate = true; },
  };
}

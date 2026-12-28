// The figures of a game night that are too many or too different for src/crowd.js: the far spectators (28 triangles each, one draw call a
// block of the stands) and those on the ice and on the benches (one draw call for all). Everything that moves on them is worked out in
// the vertex shader from a few numbers. The light is the bowl's own (uAlw of src/interiors.js), as on the seats round them.
import * as THREE from 'three';

const LIGHT = /* glsl */`
uniform vec3 uAlw;
varying vec3 vCol;
vec3 shade(vec3 c, vec3 n, float lit) { return c * c * uAlw * lit * (0.66 + 0.3 * n.y + 0.1 * abs(n.x)) * 0.31831; }
`;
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

const FEW = 48;
// ---- spectators: looks along -z, y 0 the step he sits on, z 0 the middle of his seat

function fanGeometry() {
  const K = faces(['aK', 'aStand']), up = (q, y, z = 0) => q.map((p) => [p[0], p[1] + y, p[2] + z]);
  const put = (q, k, stand) => K.face(q, { aK: k, aStand: stand });
  const torso = box(0.44, [-0.17, 0.17, -0.12, 0.1], 0.99, [-0.17, 0.17, -0.07, 0.08]), head = box(1.0, [-0.08, 0.08, -0.1, 0.08], 1.22, [-0.055, 0.055, -0.075, 0.055]);
  const some = (names) => { for (const k of names) { put(torso[k], 0, up(torso[k], 0.42, 0.02)); put(head[k], k === 'front' ? 1 : 2, up(head[k], 0.42, 0.02)); } };
  some(['front', 'right', 'left', 'top']); some(['back']); // (the first four are all there is of him across the ice: FEW)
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
${LIGHT}${TURN}
void main() {
  float up = smoothstep(iR.x * 0.6, iR.x * 0.6 + 0.25, uCheer), stand = max(iR.y, up), beat = abs(sin(uTime * 3.6 + (iR.y > 0.5 ? 0.0 : iR.x * 6.3)));
  vec3 p = mix(position, aStand, stand);
  p.x += 0.03 * sin(uTime * 0.7 + iR.x * 40.0) * step(0.5, p.y);
  if (aK > 3.5) { p.y += (0.72 * up + 0.3 * uBeat * iR.y) * (0.75 + 0.25 * beat); p.x *= 1.0 + 0.7 * up; }
  p.y += 0.1 * beat * up + 0.05 * beat * uBeat * iR.y;
  p *= step(iR.x, uFill) * step(iR.w, 0.5) * (0.94 + 0.12 * fract(iR.x * 57.0));
  vec3 n = turned(normal, iP.w), c = aK < 0.5 ? iT : aK < 1.5 ? iS : aK < 2.5 ? iH : aK < 3.5 ? iL : iS;
  vCol = shade(c, n, iR.z * 4.0) * (aK > 2.5 && aK < 3.5 ? 0.75 : 1.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(turned(p, iP.w) + iP.xyz, 1.0);
}`,
    fragmentShader: FRAG,
  });
  /** One block of the stands. list: [{ x, y, z, h, r, stands, light, top, skin, hair, legs }], colours THREE.Color as painted. */
  return function block(list) {
    const n = list.length, g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of Object.keys(base.attributes)) g.setAttribute(k, base.attributes[k]);
    const P = new Float32Array(n * 4), R = new Uint8Array(n * 4), C = ['top', 'skin', 'hair', 'legs'].map(() => new Uint8Array(n * 3)), ball = new THREE.Box3();
    list.forEach((f, i) => { P.set([f.x, f.y, f.z, f.h], i * 4); R.set([f.r * 254 + 1, f.stands ? 255 : 0, f.light * 255, 0], i * 4); ['top', 'skin', 'hair', 'legs'].forEach((k, q) => C[q].set([f[k] >> 16 & 255, f[k] >> 8 & 255, f[k] & 255], i * 3)); ball.expandByPoint(new THREE.Vector3(f.x, f.y + 0.9, f.z)); });
    g.setAttribute('iP', new THREE.InstancedBufferAttribute(P, 4)); const r = new THREE.InstancedBufferAttribute(R, 4, true); g.setAttribute('iR', r);
    ['iT', 'iS', 'iH', 'iL'].forEach((k, q) => g.setAttribute(k, new THREE.InstancedBufferAttribute(C[q], 3, true)));
    g.instanceCount = n; g.boundingSphere = ball.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 1.2;
    const m = new THREE.Mesh(g, material); m.name = 'arena-fans'; m.matrixAutoUpdate = false; m.userData.triangles = base.index.count / 3;
    m.userData.simple = (on) => g.setDrawRange(0, on ? FEW : Infinity); // far off: without back, legs and arms, which nobody sees there
    m.userData.hide = (i, on) => { R[i * 4 + 3] = on ? 255 : 0; r.needsUpdate = true; };
    return m;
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
uniform float uIce;
${LIGHT}${TURN}
vec3 pitch(vec3 v, float y, float a) { float c = cos(a), s = sin(a), dy = v.y - y; return vec3(v.x, y + dy * c + v.z * s, -dy * s + v.z * c); }
void main() {
  vec3 p = position, n = normal; float keeper = iJ.w, legs = step(0.5, aB) * step(aB, 2.5), e = aB < 1.5 ? -1.0 : 1.0;
  if (legs > 0.5) {
    float w = sin(iM.x + (e > 0.0 ? 3.14159 : 0.0)), a = iM.w > 0.5 ? -1.45 * step(0.4, p.y) : w * 0.62 * iM.y;
    if (keeper > 0.5) { p.x = e * 0.13 + (p.x - e * 0.13) * (aK > 5.5 || aK == 1.0 ? 1.75 : 1.2) + e * 0.12; }
    if (iM.w > 0.5) { p = p.y > 0.45 ? vec3(p.x, 0.9 + p.z * 0.6, -(0.98 - p.y)) : vec3(p.x, p.y + 0.4, p.z - 0.42); }
    else { p = pitch(p, 0.95, a); n = pitch(n, 0.0, a); p.x += e * (0.05 + 0.24 * max(0.0, -w)) * iM.y * (0.95 - position.y); p.y = max(p.y, position.y * 0.5); }
  } else {
    if (aB > 2.5) { if (iU.w > 0.5 && aK > 6.5 || iU.w > 0.5 && position.z < -0.8) p = vec3(0.0, 1.0, 0.0); p.x += 0.12 * sin(iM.x) * iM.y * step(p.z, -0.3); }
    if (keeper > 0.5) p.x *= 1.18;
    p = pitch(p, 0.95, -iM.z); n = pitch(n, 0.0, -iM.z);
    if (aB > 2.5 && iM.w < 0.5) p.y = max(p.y - 0.18 * iM.z * step(p.z, -0.55), 0.02);
  }
  p.y -= (iM.w > 0.5 ? 0.42 : 0.07 * iM.y + 0.1 * keeper) * step(0.45, position.y) ;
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

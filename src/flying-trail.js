// The light the flying car draws behind it: two soft ribbons, one from each jet, white-hot at the jet, then the car's cyan, then nothing.
//
//   createFlyingTrail(ctx) -> { object, update(dt, car, speed, thrust), clear(), count, length, visible }     asked by src/flying-car.js
//   car: `driven.mine` while the player sits in it (its place, h, pitch, bank, wings: does it fly), else null
//
// Both are one mesh, one draw call, at most 4 x (points - 1) triangles, and nothing at all while there is no trail. The last places of the
// jets lie in one buffer, newest first; it is moved along and sent only while something shows. A ribbon follows the way really flown,
// turns to the eye and has no edge: brightest along its middle, fading to its sides and its end. How much of it there is goes with speed
// and thrust: hovering hardly any. It hides nothing and is hidden by what stands before it. Test: tools/test_flying_car.mjs.
import * as THREE from 'three';
import { PIVOT } from './vehicle-tilt.js';

export const STREAM = { points: 60, every: 1 / 36, life: 1.7, jump: 9, x: 0.52, y: 0.952, z: 2.13 }; // kept of each; s between two; s until one is gone; m in one picture that are no flight; the jets' mouths (src/vehicle-wedge.js), from the middle of the car
const FLOATS = 8; // of one corner: x, y, z, when it was laid | which way it went, side x strength

export function createFlyingTrail(ctx) {
  const N = STREAM.points, ROW = 4 * FLOATS, data = new Float32Array(N * ROW), buffer = new THREE.InterleavedBuffer(data, FLOATS).setUsage(THREE.DynamicDrawUsage), g = new THREE.BufferGeometry(), index = new Uint16Array((N - 1) * 12);
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(buffer, 3, 0)); g.setAttribute('aBorn', new THREE.InterleavedBufferAttribute(buffer, 1, 3)); g.setAttribute('aGo', new THREE.InterleavedBufferAttribute(buffer, 4, 4));
  for (let i = 0; i < N - 1; i++) for (let q = 0; q < 2; q++) { const a = i * 4 + q * 2; index.set([a, a + 1, a + 4, a + 4, a + 1, a + 5], i * 12 + q * 6); }
  g.setIndex(new THREE.BufferAttribute(index, 1)); g.setDrawRange(0, 0);
  const now = { value: 0 }, night = { value: 0 };
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, fog: false }); // (light laid over what is there, and a little of it taken away, so that it shows before a bright sky too)
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNow = now; sh.uniforms.uDark = night;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aBorn; attribute vec4 aGo; uniform float uNow; varying vec4 vJet;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float age = max(0.0, uNow - aBorn), old = clamp(age / ${STREAM.life.toFixed(2)}, 0.0, 1.0), much = abs(aGo.w), side = sign(aGo.w), wide = (0.075 + 0.17 * smoothstep(0.0, 0.5, old)) * (0.55 + 0.45 * much) * (1.0 - 0.6 * old * old);
        vec3 eye = cameraPosition - transformed, over = cross(aGo.xyz, eye); float away = length(eye);
        transformed += over / max(length(over), 0.001) * side * wide * (1.0 + away * 0.006);
        vJet = vec4(side, much * pow(1.0 - old, 1.6) * smoothstep(0.7, 3.2, away) * exp(-away * 0.0016), age, away);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vJet; uniform float uDark;')
      .replace('#include <opaque_fragment>', `
        float across = max(0.0, 1.0 - vJet.x * vJet.x), core = pow(across, 7.0), body = across * across, hot = exp(-vJet.z * 11.0);
        vec3 light = mix(vec3(0.05, 0.62, 1.0), vec3(0.8, 0.97, 1.0), clamp(hot * (0.4 + 0.6 * body) + core * 0.1, 0.0, 1.0)) * (body * 0.7 + core * (0.3 + 1.5 * hot)) * mix(1.0, 1.5, uDark);
        gl_FragColor = vec4(light * vJet.y, body * vJet.y * mix(0.62, 0.2, uDark));`);
  };
  m.customProgramCacheKey = () => 'flying-trail';
  const mesh = new THREE.Mesh(g, m); mesh.name = 'flying-trail'; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 6; mesh.visible = false; mesh.castShadow = mesh.receiveShadow = false; mesh.userData.shadowSeen = mesh.userData.noShadow = true;
  ctx.scene?.add(mesh);

  let n = 0, since = 0, strong = 0; const at = new Float64Array(6), was = new Float64Array(6).fill(NaN), dir = new Float64Array([0, 0, 1, 0, 0, 1]);
  /** Where the two jets are, into `at`. */
  function jets(c) {
    const cb = Math.cos(c.bank), sb = Math.sin(c.bank), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch), ch = Math.cos(c.h), sh = Math.sin(c.h);
    for (let q = 0; q < 2; q++) { const x = q ? STREAM.x : -STREAM.x, y = STREAM.y - PIVOT, x1 = x * cb - y * sb, y1 = x * sb + y * cb, y2 = y1 * cp - STREAM.z * sp + PIVOT, z2 = y1 * sp + STREAM.z * cp; at[q * 3] = c.x + x1 * ch + z2 * sh; at[q * 3 + 1] = c.y + y2; at[q * 3 + 2] = c.z - x1 * sh + z2 * ch; }
  }
  function head() {
    for (let q = 0; q < 2; q++) for (let s = 0; s < 2; s++) { const o = (q * 2 + s) * FLOATS, k = q * 3; data[o] = at[k]; data[o + 1] = at[k + 1]; data[o + 2] = at[k + 2]; data[o + 3] = now.value; data[o + 4] = dir[k]; data[o + 5] = dir[k + 1]; data[o + 6] = dir[k + 2]; data[o + 7] = (s ? 1 : -1) * Math.max(1e-4, strong); }
  }
  function hide() { n = 0; since = 0; now.value = 0; if (mesh.visible) { mesh.visible = false; g.setDrawRange(0, 0); } }
  return {
    object: mesh, get count() { return n; }, get visible() { return mesh.visible; }, get strength() { return strong; }, data,
    /** Metres of the left ribbon. */ get length() { let d = 0; for (let i = 0; i + 1 < n; i++) { const a = i * ROW, b = a + ROW; d += Math.hypot(data[a] - data[b], data[a + 1] - data[b + 1], data[a + 2] - data[b + 2]); } return d; },
    /** All of it gone at once: the car is somewhere else. */
    clear() { strong = 0; was.fill(NaN); hide(); },
    update(dt, car, speed, thrust) {
      const flies = !!car && !!car.wings; if (!flies && !n) { if (was[0] === was[0]) was.fill(NaN); strong = 0; return; }
      now.value += dt; since += dt; night.value = ctx.clock?.night ?? 0;
      while (n && now.value - data[(n - 1) * ROW + 3] > STREAM.life) n--;
      if (flies) {
        const v = Math.min(1, Math.max(0, (speed - 1.5) / 24)), want = Math.min(1, v * v * (3 - 2 * v) * (0.6 + 0.5 * thrust) + 0.05 * thrust); strong += (want - strong) * (1 - Math.exp(-3.5 * dt));
        jets(car); let d = 0; if (was[0] === was[0]) { for (let q = 0; q < 2; q++) { const k = q * 3, x = at[k] - was[k], y = at[k + 1] - was[k + 1], z = at[k + 2] - was[k + 2], l = Math.sqrt(x * x + y * y + z * z); d = Math.max(d, l); if (l > 0.02) { dir[k] = x / l; dir[k + 1] = y / l; dir[k + 2] = z / l; } } }
        if (d > STREAM.jump) { hide(); d = 0; }
        for (let i = 0; i < 6; i++) was[i] = at[i];
        if (d > 0.02 || !n) { if (!n || since >= STREAM.every) { since = 0; n = Math.min(N, n + 1); data.copyWithin(ROW, 0, (N - 1) * ROW); } }
        head(); // (the newest is always at the jet)
      } else { if (was[0] === was[0]) was.fill(NaN); strong = 0; }
      if (n < 2) { if (mesh.visible) { mesh.visible = false; g.setDrawRange(0, 0); } if (!flies && n) hide(); return; }
      buffer.needsUpdate = true; g.setDrawRange(0, (n - 1) * 12); mesh.visible = true;
    },
  };
}

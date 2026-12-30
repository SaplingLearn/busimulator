// The trail: a soft pale ribbon behind the player when he flies or rides fast, for who has it and wears it (src/wardrobe.js).
//
//   const trail = createTrailRibbon(ctx, wardrobe)      trail.update(dt) every picture, after the player has moved
//   trail.object -> the mesh, for the scene             trail.on -> is any of it to be seen
//
// One mesh, one draw call, at most 94 triangles, and nothing at all while there is none. The last POINTS places he was at are kept
// in one buffer of 6 KB, newest first; it is moved along and sent while the ribbon is there. Nothing is allocated from picture to
// picture. How wide it is, how it fades and that it faces the eye is the shader's work. Test: tools/test_trail.mjs.
import * as THREE from 'three';

export const TRAIL = { points: 48, every: 0.035, life: 1.55, flyFrom: 6, rideFrom: 6.4, most: 0.3 }; // points kept; s between two; s until one is gone; m/s from which it shows, in the air and on two wheels; how thick at its thickest
const WIDTH = { fly: 0.17, ride: 0.09 }, HEIGHT = { fly: 0.75, ride: 0.42 }, FULL = 5, SOFT = 3.2; // m, half of it; m over his feet; m/s over the threshold at which it is all there; how fast it comes and goes, 1/s
const LEAP = 12;                // m in one picture: he was put somewhere else
const FLOATS = 8;               // of one corner: x, y, z, when it was laid | which way he went, which side

export function createTrailRibbon(ctx, wardrobe) {
  const N = TRAIL.points, data = new Float32Array(N * 2 * FLOATS), buffer = new THREE.InterleavedBuffer(data, FLOATS).setUsage(THREE.DynamicDrawUsage), g = new THREE.BufferGeometry(), index = new Uint16Array((N - 1) * 6), much = new Float32Array(N * 2);
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(buffer, 3, 0)); g.setAttribute('aBorn', new THREE.InterleavedBufferAttribute(buffer, 1, 3)); g.setAttribute('aGo', new THREE.InterleavedBufferAttribute(buffer, 4, 4));
  const share = new THREE.BufferAttribute(much, 1).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aMuch', share); // (sign: in the air or on wheels)
  for (let i = 0; i < N - 1; i++) index.set([i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3], i * 6);
  g.setIndex(new THREE.BufferAttribute(index, 1)); g.setDrawRange(0, 0);
  const now = { value: 0 }, m = new THREE.MeshBasicMaterial({ color: 0xf4f8ff, transparent: true, opacity: TRAIL.most, depthWrite: false, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNow = now;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aBorn, aMuch; attribute vec4 aGo; uniform float uNow; varying vec2 vTrail;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float old = clamp((uNow - aBorn) / ${TRAIL.life.toFixed(2)}, 0.0, 1.0), wide = (aMuch < 0.0 ? ${WIDTH.ride} : ${WIDTH.fly}) * (0.35 + 0.65 * smoothstep(0.0, 0.25, old)) * (1.0 - 0.55 * old);
        vec3 eye = cameraPosition - transformed, over = cross(aGo.xyz, eye); float far = length(eye);
        transformed += over / max(length(over), 0.001) * aGo.w * wide;
        vTrail = vec2(aGo.w, abs(aMuch) * (1.0 - old) * (1.0 - old) * smoothstep(0.0, 0.08, old) * smoothstep(1.5, 6.5, far));`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vTrail;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n float across = 1.0 - vTrail.x * vTrail.x; diffuseColor.a *= across * across * vTrail.y;');
  };
  const mesh = new THREE.Mesh(g, m); mesh.name = 'trail'; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 6; mesh.visible = false; mesh.castShadow = mesh.receiveShadow = false; mesh.userData.shadowSeen = true;

  let n = 0, since = 0, strong = 0, lx = NaN, ly = 0, lz = 0, wheels = false;
  /** The newest of all: where he is now. */
  function head(x, y, z, dx, dy, dz) {
    for (let s = 0; s < 2; s++) { const o = s * FLOATS; data[o] = x; data[o + 1] = y; data[o + 2] = z; data[o + 3] = now.value; data[o + 4] = dx; data[o + 5] = dy; data[o + 6] = dz; data[o + 7] = s ? 1 : -1; much[s] = wheels ? -strong : strong; }
  }
  const nothing = () => { n = 0; now.value = 0; since = 0; if (mesh.visible) { mesh.visible = false; g.setDrawRange(0, 0); } };

  return {
    object: mesh, get on() { return mesh.visible; }, get points() { return n; }, get strength() { return strong; },
    update(dt) {
      const p = ctx.player, { x, y: feet, z } = p.position, fly = p.flying, ride = p.riding, mine = wardrobe.trail && !p.indoors && (fly || ride), from = fly ? TRAIL.flyFrom : TRAIL.rideFrom;
      const dx = x - lx, dz = z - lz, dy = feet - ly, d = Math.sqrt(dx * dx + dy * dy + dz * dz); lx = x; ly = feet; lz = z;
      if (!(d < LEAP)) { strong = 0; nothing(); return; }
      const v = dt > 0 ? d / dt : 0, want = mine ? Math.min(1, Math.max(0, (v - from) / FULL)) : 0;
      strong += (want - strong) * Math.min(1, dt * SOFT); if (strong < 0.004 && !want) strong = 0;
      if (!n && !(strong > 0)) return;
      if (mine && (ride !== wheels) && n < 2) wheels = ride; // (one ribbon is one kind; the next begins when this one has gone)
      now.value += dt; since += dt;
      while (n && now.value - data[(n - 1) * 2 * FLOATS + 3] > TRAIL.life) n--;
      if (!n && !(strong > 0)) { nothing(); return; }
      if (mine && strong > 0 && ride === wheels && d > 1e-4) {
        const y = feet + (wheels ? HEIGHT.ride : HEIGHT.fly), q = 1 / d;
        if (!n || since >= TRAIL.every) { since = 0; n = Math.min(N, n + 1); data.copyWithin(2 * FLOATS, 0, (N - 1) * 2 * FLOATS); much.copyWithin(2, 0, (N - 1) * 2); }
        head(x, y, z, dx * q, dy * q, dz * q);
      }
      buffer.needsUpdate = true; share.needsUpdate = true; g.setDrawRange(0, Math.max(0, n - 1) * 6); mesh.visible = n > 1;
    },
  };
}

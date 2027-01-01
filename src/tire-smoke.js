// Smoke from the back tyres of the player's car: a burnout (W and S together), a hard start, a drift, all four wheels locked. It comes where one hears
// them cry and where they leave a mark: all three ask `rubber` (src/sound-rules.js).
//
//   createTireSmoke(ctx) -> { update(dt), count, mesh }      ctx: scene, player, ctx.weather?, ctx.clock
//
// One mesh, one draw call, and none while there is none. A puff is one square that faces the eye; where it goes, how it grows and thins is worked out in
// the shader from the moment it was born, so only a new one is sent. Nothing is allocated while driving.
import * as THREE from 'three';
import { rubber } from './sound-rules.js';
import { BODIES } from './vehicles.js';

export const SMOKE = {
  most: 72,          // puffs at once
  life: 1.9,         // s
  rate: 17,          // a second from each back wheel, at the most
  least: 0.3,        // so much slip gives none
  small: 0.22, big: 1.5, // m: half its width when it is born, when it is gone
  thick: 0.34,       // how much one puff hides at the most
  far: 120,          // m: none beyond
};

export function createTireSmoke(ctx) {
  const N = SMOKE.most, born = new Float32Array(N * 4).fill(-99), goes = new Float32Array(N * 4); // place and moment; speed and seed * 2 + strength
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.instanceCount = N;
  const A = new THREE.InstancedBufferAttribute(born, 4).setUsage(THREE.DynamicDrawUsage), B = new THREE.InstancedBufferAttribute(goes, 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aBorn', A); g.setAttribute('aGoes', B);
  const uniforms = { uNow: { value: 0 }, uLight: { value: new THREE.Color(0.8, 0.8, 0.8) } };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
attribute vec4 aBorn, aGoes; uniform float uNow; varying vec4 vPuff;
void main() {
  float age = uNow - aBorn.w, u = age / ${SMOKE.life.toFixed(2)}, seed = floor(aGoes.w) / 64.0, much = fract(aGoes.w);
  if (u < 0.0 || u >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vPuff = vec4(0.0); return; }
  float slows = (1.0 - exp(-age * 2.2)) / 2.2, size = mix(${SMOKE.small.toFixed(2)}, ${SMOKE.big.toFixed(2)}, 1.0 - (1.0 - u) * (1.0 - u)) * (0.75 + 0.5 * seed);
  vec3 p = aBorn.xyz + vec3(aGoes.x, 0.0, aGoes.z) * slows + vec3(0.25 * age, aGoes.y * age + size * 0.45, 0.1 * age);
  vec4 mv = viewMatrix * vec4(p, 1.0); float d = -mv.z; mv.xy += position.xy * size; mv.z += size * 0.4;
  vPuff = vec4(position.xy, much * smoothstep(0.0, 0.08, u) * (1.0 - u) * (1.0 - u) * smoothstep(0.5, 2.5, d) * (1.0 - smoothstep(${(SMOKE.far * 0.5).toFixed(1)}, ${SMOKE.far.toFixed(1)}, d)), seed * 6.28 + age * (seed - 0.5));
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: /* glsl */ `
varying vec4 vPuff; uniform vec3 uLight;
void main() { // a soft ball with a few lumps in it, lighter on top
  vec2 p = vPuff.xy; float r = length(p), a = atan(p.y, p.x) + vPuff.w, edge = 0.8 + 0.12 * sin(a * 3.0) + 0.08 * sin(a * 5.0 + 1.7);
  float body = 1.0 - smoothstep(0.1, edge, r), k = body * body * (3.0 - 2.0 * body) * vPuff.z * ${SMOKE.thick.toFixed(2)}; if (k < 0.004) discard;
  gl_FragColor = vec4(uLight * (0.9 + 0.14 * p.y), k);
}`,
  });
  const mesh = new THREE.Mesh(g, material); mesh.name = 'tire-smoke'; mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.castShadow = mesh.receiveShadow = false; mesh.userData.noShadow = true; ctx.scene.add(mesh); // (seen until the first picture: so its shader is asked for while the rest loads)

  const R = { slip: 0, side: 0, spin: 0, tail: 0 }; let now = 100, head = 0, last = -99, due = 0, born_ = 0;
  function puff(x, y, z, vx, vz, much) {
    const i = head * 4; head = (head + 1) % N; last = now; born_++;
    born[i] = x + (Math.random() - 0.5) * 0.25; born[i + 1] = y + 0.05; born[i + 2] = z + (Math.random() - 0.5) * 0.25; born[i + 3] = now;
    goes[i] = vx + (Math.random() - 0.5) * 0.9; goes[i + 1] = 0.35 + Math.random() * 0.35; goes[i + 2] = vz + (Math.random() - 0.5) * 0.9; goes[i + 3] = Math.floor(Math.random() * 64) + Math.min(0.98, much);
    A.needsUpdate = B.needsUpdate = true;
  }
  function update(dt) {
    now += dt; uniforms.uNow.value = now; mesh.visible = now - last < SMOKE.life;
    const c = ctx.player?.car; if (!c?.model || !c.runs || (c.air ?? 0) > 0.01) { due = 0; return; }
    const m = c.mine, v = m.v, body = BODIES[c.bodyNo]; if (!body) return; rubber(v, c.turn, c, 1, R);
    const much = Math.max(R.spin, R.tail * 0.8, R.slip * 0.75, R.side * 0.4) * (1 - 0.7 * Math.min(1, (ctx.weather?.wet ?? 0) * 1.6)); if (much < SMOKE.least) { due = 0; return; }
    due += dt * SMOKE.rate * much; const night = ctx.clock?.night ?? 0, w = 0.86 - 0.66 * night; uniforms.uLight.value.setRGB(w, w, w * (1 + 0.06 * night));
    const h = m.h, s = Math.sin(h), n = Math.cos(h), W = body.wheels[body.wheels.length - 1], back = 0.9 * R.spin + 0.25 * Math.max(0, v) * (1 - R.spin);
    while (due >= 1) { due -= 1; for (let e = -1; e < 2; e += 2) { const u = W.u - 0.15, q = e * W.x; puff(m.x - s * u + n * q, m.y + m.slope * u, m.z - n * u - s * q, s * 2.4 * R.spin - s * back * 0.2, n * 2.4 * R.spin - n * back * 0.2, (much - SMOKE.least * 0.5) * 1.1); } }
  }
  return { update, mesh, get count() { let k = 0; for (let i = 0; i < N; i++) if (now - born[i * 4 + 3] < SMOKE.life) k++; return k; }, get made() { return born_; } };
}

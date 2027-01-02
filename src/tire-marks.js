// The dark marks a tyre leaves where it slides: the player's car when it brakes hard, with the hand brake, in a corner taken too fast, or when the
// wheels spin at the start. Just where one hears them cry: both ask `rubber` (src/sound-rules.js).
//
//   createTireMarks(ctx) -> { update(dt), count, group }      ctx: scene, player, ctx.weather?, places
//
// A mark lies along the way the tyre goes, not along the car, and is as wide as what touches the ground is seen from there: in a spin the tail goes
// sideways, along its own axle.
//
// One mesh, one draw call, and none while there is nothing to see. A ring of MOST short pieces: the oldest give way to the new ones, and each fades
// after a while by itself (in the shader, nothing is sent for it). Nothing is allocated while driving.
import * as THREE from 'three';
import { rubber } from './sound-rules.js';
import { BODIES } from './vehicles.js';

export const MARKS = {
  most: 2400,        // pieces: about 100 m of all four wheels
  step: 0.2,         // m: a piece is so long
  least: 0.12,       // so much slip leaves none
  dark: 0.88,        // the most the road is darkened
  stay: 50, fade: 25, // s
  lift: 0.03,        // m over the ground
  far: 110,          // m: farther off they are too thin to be seen
  wide: 0.86,        // share of the tyre that touches
  long: 0.2,         // m of it that touch: so wide is a mark when the tyre goes sideways
};

export function createTireMarks(ctx) {
  const N = MARKS.most, pos = new Float32Array(N * 12), look = new Float32Array(N * 16), index = new Uint16Array(N * 6); // look: across -1..1, how dark, born, seed
  for (let i = 0; i < N; i++) { const v = i * 4; index.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], i * 6); }
  const g = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), L = new THREE.BufferAttribute(look, 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', P); g.setAttribute('look', L); g.setIndex(new THREE.BufferAttribute(index, 1)); g.setDrawRange(0, 0);
  const uniforms = { uNow: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
attribute vec4 look; uniform float uNow; varying vec3 vLook; varying vec2 vAt;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0); float age = uNow - look.z, d = length(mv.xyz);
  vLook = vec3(look.x, look.y * (1.0 - smoothstep(${MARKS.stay.toFixed(1)}, ${(MARKS.stay + MARKS.fade).toFixed(1)}, age)) * (1.0 - smoothstep(${(MARKS.far * 0.6).toFixed(1)}, ${MARKS.far.toFixed(1)}, d)), look.w); vAt = position.xz;
  gl_Position = vLook.y < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv; gl_Position.z -= 0.0002 * gl_Position.w / max(1.0, gl_Position.w * 0.05);
}`,
    fragmentShader: /* glsl */ `
varying vec3 vLook; varying vec2 vAt;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() { // two darker edges, as a loaded tyre leaves them; the stones' tops take the rubber, the hollows between them do not
  float x = abs(vLook.x), edge = 1.0 - smoothstep(0.78, 1.0, x), ribs = 0.72 + 0.28 * smoothstep(0.35, 0.75, x), px = fwidth(vAt.x) + fwidth(vAt.y);
  float stones = mix(0.55 + 0.6 * grain(vAt * 46.0), 0.85, smoothstep(0.01, 0.05, px)) * (0.8 + 0.4 * grain(vAt * 2.3));
  float a = vLook.y * edge * ribs * min(stones, 1.15); if (a < 0.004) discard;
  gl_FragColor = vec4(0.012, 0.012, 0.014, a);
}`,
  });
  const mesh = new THREE.Mesh(g, material); mesh.name = 'tire-marks'; mesh.frustumCulled = false; mesh.renderOrder = -2; mesh.userData.noShadow = true; ctx.scene.add(mesh);

  const W = Array.from({ length: 6 }, () => ({ on: false, lx: 0, ly: 0, lz: 0, rx: 0, ry: 0, rz: 0, x: 0, z: 0, dx: 0, dz: 0, dark: 0 })), R = { slip: 0, side: 0, spin: 0 }; // the wheels: where the last piece ended
  let now = 0, head = 0, used = 0, last = -1e9, from = -1, sent = 0;
  const lift = () => { for (const w of W) w.on = false; };
  function piece(w, lx, ly, lz, rx, ry, rz, dark) {
    const a = head * 12, b = head * 16, s = Math.random();
    pos[a] = w.lx; pos[a + 1] = w.ly; pos[a + 2] = w.lz; pos[a + 3] = w.rx; pos[a + 4] = w.ry; pos[a + 5] = w.rz; pos[a + 6] = lx; pos[a + 7] = ly; pos[a + 8] = lz; pos[a + 9] = rx; pos[a + 10] = ry; pos[a + 11] = rz;
    for (let i = 0; i < 4; i++) { const k = b + i * 4; look[k] = i & 1 ? 1 : -1; look[k + 1] = i < 2 ? w.dark : dark; look[k + 2] = now; look[k + 3] = s; }
    if (from < 0) from = head; sent++; head = (head + 1) % N; used = Math.min(N, used + 1); last = now;
  }
  function update(dt) {
    now += dt; uniforms.uNow.value = now; const p = ctx.player, c = p?.car;
    if (used && now - last > MARKS.stay + MARKS.fade) { used = head = 0; } g.setDrawRange(0, used * 6); mesh.visible = used > 0;
    if (!c?.model || !c.runs || (c.air ?? 0) > 0.01 || c.mine.hop > 0.02) { lift(); return; }
    const m = c.mine, v = m.v, B = BODIES[c.bodyNo]; if (!B) return;
    rubber(v, c.turn, c, 1, R); const wet = ctx.weather?.wet ?? 0, soft = 1 - 0.65 * Math.min(1, wet * 1.6), h = c.h, s = Math.sin(h), n = Math.cos(h), x0 = m.x, z0 = m.z, y0 = m.y, slope = m.slope, axles = B.wheels;
    for (let a = 0, k = 0; a < axles.length && k < W.length; a++) for (let sd = -1; sd < 2; sd += 2, k++) {
      const q = axles[a], w = W[k], rear = a > 0, slip = Math.max(c.hand && !rear ? 0 : R.slip, R.side * (c.drift && !rear ? 0.4 : 1), rear ? Math.max(R.spin, R.tail) : 0), half = ((q.dual ? q.w * 2.2 : q.w) / 2) * MARKS.wide, e = sd * q.x; // (dx, dz: the way the last piece went; none yet: 0)
      const dark = slip < MARKS.least ? 0 : MARKS.dark * soft * Math.min(1, slip * 1.15) * (rear ? 0.85 : 1), x = x0 - s * q.u + n * e, z = z0 - n * q.u - s * e;
      if (!dark && !w.on) continue; const y = y0 + slope * q.u + (m.bank || 0) * e + MARKS.lift; // (bank: two wheels on a kerb)
      if (!w.on) { w.on = true; w.x = x; w.z = z; w.ly = w.ry = y; w.dx = w.dz = 0; w.dark = 0; continue; } // (it begins and ends thin)
      const dx = x - w.x, dz = z - w.z, d = Math.sqrt(dx * dx + dz * dz); if (d < MARKS.step) continue;
      if (d < 2) { const ux = dx / d, uz = dz / d, along = Math.abs(ux * s + uz * n), a = half * along + (MARKS.long / 2) * Math.sqrt(Math.max(0, 1 - along * along)), ox = uz * a, oz = -ux * a; // across the way
        if (ux * w.dx + uz * w.dz < 0.3) { w.lx = w.x + ox; w.lz = w.z + oz; w.rx = w.x - ox; w.rz = w.z - oz; } // (the first piece, or it turned back: from here on across the new way)
        piece(w, x + ox, y, z + oz, x - ox, y, z - oz, dark); w.lx = x + ox; w.lz = z + oz; w.rx = x - ox; w.rz = z - oz; w.dx = ux; w.dz = uz; w.dark = dark; } else { w.dx = w.dz = 0; w.dark = 0; }
      w.on = dark > 0; w.ly = w.ry = y; w.x = x; w.z = z;
    }
    if (from < 0) return; // only what is new goes to the graphics card
    P.clearUpdateRanges(); L.clearUpdateRanges(); const one = Math.min(sent, N - from), two = sent - one;
    P.addUpdateRange(from * 12, one * 12); L.addUpdateRange(from * 16, one * 16); if (two > 0) { P.addUpdateRange(0, two * 12); L.addUpdateRange(0, two * 16); } P.needsUpdate = L.needsUpdate = true; from = -1; sent = 0; g.setDrawRange(0, used * 6); mesh.visible = true;
  }
  return { update, get count() { return used; }, mesh, pos, look };
}

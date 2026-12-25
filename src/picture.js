// What happens to a drawn frame before it is shown: light that spreads round bright things (bloom), the air
// between the eye and what it sees (haze, sunbeams between buildings and leaves, the glow under a street
// lamp in mist), and the last frame kept for the mirrors (wet paving, the river: src/look-mirror.js).
//
//   bloom   the frame is halved LEVELS times and put together again from the smallest up. No threshold: a lens
//           spreads a little of everything, and only what is far brighter than its surroundings shows it.
//   air     half size: STEPS samples along the ray to what the depth shows, each asking the sun's shadow map
//           whether the sun reaches it and the map of the lamps how much of their light does.
// Both are laid over the picture by lookFinish() (src/look.js) in the last pass, before the film curve.
//
// Presets: low none; medium bloom; high and ultra all (the air and the mirrors need the depth texture).
// ?bloom=0, ?air=0 and ?mirror=0 leave one out, for comparing.
import * as THREE from 'three';
import { DECK_MAX, LAMP_FADE, LAMP_MAX, finishUniforms, lookUniforms, skyUniforms } from './look.js';
import { mirrorUniforms } from './look-mirror.js';

// ---- Tunables --------------------------------------------------------------------------------
const LEVELS = 6;
const SPREAD = 0.62;                 // how much of each larger blur goes into the next smaller one
const BLOOM = { day: 0.045, night: 0.12 };
const BRIGHTEST = 14;                // a pixel counts as no brighter than this: one white-hot pixel must not flicker as a disc
const STEPS = 14, REACH = 170;       // m: how far the ray is sampled; behind that the air is worked out
const HAZE = { day: 0.00042, dawn: 0.0021, night: 0.0011, wet: 0.0006 }; // share of light lost per metre at the ground
const HEIGHT = 34;                   // m: the air is e times clearer this much higher
const BEAM = 1.5, LAMP_AIR = 0.0026;  // strength of the sun's and of the lamps' light in the air

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const f = (x) => (Number.isInteger(x) ? `${x}.0` : String(x));

const DOWN = /* glsl */ `
uniform sampler2D tFrom; uniform vec2 uTexel; uniform float uFirst; varying vec2 vUv;
vec3 at(vec2 o) { vec3 c = min(max(texture2D(tFrom, vUv + o * uTexel).rgb, 0.0), vec3(${f(BRIGHTEST)})); return c; }
void main() {
  vec3 a = at(vec2(-1, -1)), b = at(vec2(1, -1)), c = at(vec2(-1, 1)), d = at(vec2(1, 1)), m = at(vec2(0.0));
  if (uFirst > 0.5) { // bright single pixels count less, or they crawl
    vec4 w = 1.0 / (1.0 + vec4(max(a.r, max(a.g, a.b)), max(b.r, max(b.g, b.b)), max(c.r, max(c.g, c.b)), max(d.r, max(d.g, d.b))));
    float wm = 1.0 / (1.0 + max(m.r, max(m.g, m.b)));
    gl_FragColor = vec4((a * w.x + b * w.y + c * w.z + d * w.w + m * wm) / (dot(w, vec4(1.0)) + wm), 1.0);
  } else gl_FragColor = vec4((a + b + c + d) * 0.1875 + m * 0.25, 1.0);
}`;
const UP = /* glsl */ `
uniform sampler2D tFrom; uniform vec2 uTexel; varying vec2 vUv;
void main() { // a tent of nine taps
  vec3 s = texture2D(tFrom, vUv).rgb * 4.0;
  for (int i = -1; i <= 1; i += 2) s += 2.0 * (texture2D(tFrom, vUv + vec2(i, 0) * uTexel).rgb + texture2D(tFrom, vUv + vec2(0, i) * uTexel).rgb)
    + texture2D(tFrom, vUv + vec2(i, i) * uTexel).rgb + texture2D(tFrom, vUv + vec2(i, -i) * uTexel).rgb;
  gl_FragColor = vec4(s / 16.0, ${f(SPREAD)});
}`;

const AIR = /* glsl */ `
uniform highp sampler2D tDepth;
uniform vec2 uDepth, uRay;         // as in src/ambient-occlusion.js
uniform mat4 uWorld, uSunMat;      // eye to world; world to shadow map
uniform highp sampler2DShadow tSun;
uniform sampler2D lookLamps, lookDeck, lookMarks;
uniform vec4 lookBox, lookState, uSun; // uSun: direction of the key light, w its shadows are on
uniform vec3 uSunC, uFogC;
uniform float uHaze, uT;
varying vec2 vUv;
float thick(float y) { return exp(-max(y, 0.0) / ${f(HEIGHT)}); }
void main() {
  ivec2 size = textureSize(tDepth, 0), p = min(ivec2(gl_FragCoord.xy) * 2, size - 1);
  float d = texelFetch(tDepth, p, 0).r;
  vec2 ndc = (vec2(p) + 0.5) / vec2(size) * 2.0 - 1.0;
  vec3 ray = mat3(uWorld) * vec3(ndc * uRay, -1.0), eye = uWorld[3].xyz;
  float slant = length(ray); ray /= slant;
  bool sky = d >= 0.99999;
  float far = sky ? 1e5 : slant / (uDepth.x - uDepth.y * d), end = min(far, ${f(REACH)});
  float mu = dot(ray, uSun.xyz);
  // light scatters mostly on forward: strong against the sun, little across it
  float m1 = max(mu, 0.0), m2 = m1 * m1, phase = 0.06 + 0.20 * m2 * m2 * m1 + 0.75 * exp(38.0 * (mu - 1.0));
  float jitter = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
  float seen = 1.0, from = 0.0;
  vec3 sum = vec3(0.0);
  bool lamps = lookState.x > 0.05;
  for (int i = 0; i < ${STEPS}; i++) {
    float u = (float(i) + 1.0) / ${f(STEPS)}, to = end * u * u, at = mix(from, to, jitter), len = to - from; from = to;
    vec3 w = eye + ray * at;
    float rho = uHaze * thick(w.y), thickAt = 1.0;
    if (at < 90.0) { thickAt = 1.0 + 2.6 * (textureLod(lookMarks, w.xz * 0.013 + vec2(uT * 0.004, w.y * 0.02), 1.0).b - 0.5) * (1.0 - at / 90.0); rho *= thickAt; } // drifts of it near by
    float lit = 1.0;
    if (uSun.w > 0.5) {
      vec4 s = uSunMat * vec4(w, 1.0);
      if (all(greaterThan(s.xyz, vec3(0.0))) && all(lessThan(s.xyz, vec3(1.0)))) lit = texture(tSun, vec3(s.xy, s.z - 0.0002));
    }
    vec3 L = uSunC * (lit * phase * ${f(BEAM)}) + uFogC * (0.55 + 0.45 * lit);
    float take = exp(-rho * len);
    sum += L * (seen * (1.0 - take)); seen *= take;
    if (lamps && w.y < 16.0) {
      vec2 q = (w.xz - lookBox.xy) * lookBox.zw;
      vec4 c = textureLod(lookLamps, q, 0.0);
      float over = w.y - textureLod(lookDeck, q, 0.0).r * ${DECK_MAX.toFixed(1)};
      // narrow and bright under the lamp's head, wide and faint on the ground
      float up = clamp(over / 8.0, 0.0, 1.0);
      vec3 g = c.rgb * c.rgb; float v = max(g.r, max(g.g, g.b));
      g *= mix(v, 3.2 * v * v * v * v, up);
      sum += g * (${f(LAMP_AIR * LAMP_MAX)} * (uHaze / ${f(HAZE.night)}) * min(len, 6.0) * thickAt * seen * smoothstep(c.a, c.a + ${LAMP_FADE}, lookState.x) * smoothstep(9.5, 7.6, over) * smoothstep(-0.2, 1.2, over));
    }
  }
  if (!sky && far > end) { // the rest of the way, as if the sun reached all of it; the height of its middle counts
    float mid = eye.y + ray.y * mix(end, far, 0.4), take = exp(-uHaze * thick(mid) * (far - end));
    sum += (uSunC * (phase * ${f(BEAM)} * 0.7) + uFogC) * (seen * (1.0 - take)); seen *= take;
  }
  if (sky) seen = 1.0;             // the dome is painted with its own haze
  gl_FragColor = vec4(sum * (sky ? 0.8 : 1.0), seen);
}`;
const SMOOTH = /* glsl */ `
uniform sampler2D tFrom; uniform highp sampler2D tDepth; uniform vec2 uDepth; uniform ivec2 uStep;
float near(ivec2 h) { return uDepth.x - uDepth.y * texelFetch(tDepth, min(h * 2, textureSize(tDepth, 0) - 1), 0).r; }
void main() { // five taps cancel the pattern of the samples; what lies far in front or behind is left out
  ivec2 p = ivec2(gl_FragCoord.xy), last = textureSize(tFrom, 0) - 1;
  float c = near(p), sum = 2.0; vec4 s = texelFetch(tFrom, p, 0) * 2.0;
  for (int i = -3; i <= 3; i++) {
    if (i == 0) continue;
    ivec2 q = clamp(p + uStep * i, ivec2(0), last); float n = near(q), w = max(0.0, 1.0 - abs(n - c) / (0.25 * c + 0.0006)) * (abs(i) == 3 ? 0.6 : 1.3);
    s += texelFetch(tFrom, q, 0) * w; sum += w;
  }
  gl_FragColor = s / sum;
}`;

export function createPicture(renderer, params) {
  const on = (k) => params.get(k) !== '0';
  const scene = new THREE.Scene(), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
  const pass = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, fog: false, toneMapped: false, ...extra });
  const down = pass(DOWN, { tFrom: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 1 } });
  // out = up * SPREAD + what is there * (1 - SPREAD)
  const up = pass(UP, { tFrom: { value: null }, uTexel: { value: new THREE.Vector2() } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const tDepth = { value: null }, uDepth = { value: new THREE.Vector2() };
  const { lookLamps, lookDeck, lookMarks, lookBox, lookState } = lookUniforms;
  const air = pass(AIR, { tDepth, uDepth, uRay: { value: new THREE.Vector2() }, uWorld: { value: new THREE.Matrix4() }, uSunMat: { value: new THREE.Matrix4() }, tSun: { value: null },
    lookLamps, lookDeck, lookMarks, lookBox, lookState, uSun: { value: new THREE.Vector4(0, 1, 0, 0) }, uSunC: { value: new THREE.Color() }, uFogC: { value: new THREE.Color() }, uHaze: { value: 0 }, uT: { value: 0 } });
  const smooth = pass(SMOOTH, { tFrom: { value: null }, tDepth, uDepth, uStep: { value: new THREE.Vector2() } });
  let source = null, levels = [], airA = null, airB = null, ran = '';
  const make = (w, h, type = THREE.HalfFloatType) => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  function draw(material, to) { quad.material = material; renderer.setRenderTarget(to); renderer.render(scene, flat); }
  function ask(material, to) { quad.material = material; renderer.setRenderTarget(to); renderer.compile(scene, flat); }
  const smoothstep = THREE.MathUtils.smoothstep, viewProj = new THREE.Matrix4(), toSun = new THREE.Vector3();

  return {
    /** Does this preset need the depth of the frame? */
    wantsDepth: (preset) => preset.air === true && (on('air') || on('mirror')),
    /** The scene target, whenever it is made anew. */
    attach(target, preset) {
      for (const t of [...levels, airA, airB]) t?.dispose();
      levels = []; airA = airB = null; source = target;
      mirrorUniforms.lookPrevInfo.value.z = 0;
      finishUniforms.lookBloom.value = finishUniforms.lookAir.value = null;
      finishUniforms.lookFinish.value.set(0, 0, preset.finish ? 1 : 0, 0);
      if (preset.bloom && on('bloom')) {
        let w = target.width, h = target.height;
        for (let i = 0; i < LEVELS && Math.min(w, h) > 6; i++) { w = Math.ceil(w / 2); h = Math.ceil(h / 2); levels.push(make(w, h)); }
        finishUniforms.lookBloom.value = levels[0].texture;
      }
      tDepth.value = target.depthTexture;
      if (preset.air && on('air') && target.depthTexture) {
        const w = Math.ceil(target.width / 2), h = Math.ceil(target.height / 2);
        airA = make(w, h); airB = make(w, h);
        finishUniforms.lookAir.value = airA.texture;
        finishUniforms.lookAirDepth.value = target.depthTexture;
      }
    },
    /** Have the passes' shaders made, ahead of the first picture (call attach first). */
    ask() {
      if (levels.length) { ask(down, levels[0]); ask(up, levels[0]); }
      if (airA) { ask(air, airA); ask(smooth, airB); }
    },
    /** After the scene is drawn, before the last pass. fog null (?view=top): no air. */
    render(camera, fog, ctx) {
      const F = finishUniforms.lookFinish.value, night = ctx.clock.night, k = ctx.dayNight.key;
      F.x = F.y = 0; F.w = ctx.clock.seconds % 61; ran = '';
      const { near: n, far: z } = camera, e = camera.projectionMatrix.elements;
      uDepth.value.set(1 / n, (z - n) / (z * n));
      finishUniforms.lookDepthK.value.copy(uDepth.value);
      if (levels.length) {
        down.uniforms.uFirst.value = 1;
        let from = source;
        for (const to of levels) {
          down.uniforms.tFrom.value = from.texture; down.uniforms.uTexel.value.set(1 / from.width, 1 / from.height);
          draw(down, to); from = to; down.uniforms.uFirst.value = 0;
        }
        const auto = renderer.autoClear; renderer.autoClear = false;
        for (let i = levels.length - 2; i >= 0; i--) {
          up.uniforms.tFrom.value = levels[i + 1].texture; up.uniforms.uTexel.value.set(1 / levels[i + 1].width, 1 / levels[i + 1].height);
          draw(up, levels[i]);
        }
        renderer.autoClear = auto;
        F.x = BLOOM.day + (BLOOM.night - BLOOM.day) * night;
        ran += ` bloom ${levels.length}`;
      }
      if (airA && fog && camera.position.y < 400) {
        const u = air.uniforms, h = ctx.clock.sunElevation * 180 / Math.PI, m = k.shadow.map;
        const dawn = smoothstep(h, -6, 2) * (1 - smoothstep(h, 6, 22));
        u.uHaze.value = HAZE.day + (HAZE.night - HAZE.day) * night + HAZE.dawn * dawn + HAZE.wet * lookUniforms.lookWet.value;
        u.uRay.value.set(1 / e[0], 1 / e[5]); u.uWorld.value.copy(camera.matrixWorld); u.uT.value = ctx.clock.seconds % 3600;
        toSun.copy(k.position).sub(k.target.position).normalize(); u.uSun.value.set(toSun.x, toSun.y, toSun.z, 0);
        if (m?.depthTexture && ctx.dayNight.shadows && k.visible) { u.tSun.value = m.depthTexture; u.uSunMat.value.copy(k.shadow.matrix); u.uSun.value.w = 1; }
        u.uSunC.value.copy(k.color).multiplyScalar(k.visible ? k.intensity : 0); u.uFogC.value.copy(fog.color);
        draw(air, airA);
        smooth.uniforms.tFrom.value = airA.texture; smooth.uniforms.uStep.value.set(1, 0); draw(smooth, airB);
        smooth.uniforms.tFrom.value = airB.texture; smooth.uniforms.uStep.value.set(0, 1); draw(smooth, airA);
        F.y = 1; ran += ` air ${STEPS} steps`;
      }
      // this frame is what the mirrors of the next one see
      const P = mirrorUniforms, info = P.lookPrevInfo.value;
      info.set(uDepth.value.x, uDepth.value.y, source.depthTexture && source.samples > 0 && on('mirror') && fog ? 1 : 0, 0);
      P.lookPrev.value = source.texture; P.lookPrevDepth.value = source.depthTexture;
      P.lookSoft.value = levels[1]?.texture ?? source.texture;
      P.lookPrevMat.value.copy(viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      if (info.z) ran += ' mirrors';
    },
    get targets() { return { air: airA, levels, airMaterial: air }; }, // for looking into
    stats: () => `picture:${ran || ' plain'}  wet ${lookUniforms.lookWet.value.toFixed(2)}`,
  };
}
export { skyUniforms };

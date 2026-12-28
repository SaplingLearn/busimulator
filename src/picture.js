// What happens to a drawn frame before it is shown: light that spreads round bright things (bloom), the air
// between the eye and what it sees (haze, sunbeams between buildings and leaves, the glow under a street
// lamp in mist), and the last frame kept for the mirrors (wet paving, the river: src/look-mirror.js).
//
//   bloom   the frame is halved LEVELS times and put together again from the smallest up. No threshold: a lens
//           spreads a little of everything, and only what is far brighter than its surroundings shows it.
//   air     half size: STEPS samples along the ray to what the depth shows, each asking the sun's shadow map
//           whether the sun reaches it, the map of the lamps how much of their light does, and while there is mist
//           (src/weather.js) how much of it lies there; then FAR steps for the banks farther off. Two blurs across the
//           picture take out the pattern of the samples.
//   lens    one texel holds how far away the middle of the picture is; what is very near or very far is blurred by it.
// All are laid over the picture by lookOver() and lookSoften() (src/look.js) in the last pass, before the film curve.
//
// Presets: low none; medium bloom, and haze and mist worked out in the last pass (lookThin() in src/look.js: no beams, no
// pass); high and ultra all (the air and the mirrors need the depth texture); the lens is ultra's.
// ?bloom=0, ?air=0, ?mirror=0 and ?dof=0 leave one out, for comparing; ?dof=1 adds the lens to high.
//
// Texture reads per pixel of the half-size picture: 1 + STEPS (sun) by a clear day; in mist 3 STEPS + FAR + 1; at night
// 4 STEPS + FAR + 1 (lamps in place of the moon's shadows). 14 in each of the two blurs.
import * as THREE from 'three';
import { AIR_GLSL, AIR_HEIGHT, DECK_LOW, DECK_MAX, LAMP_FADE, LAMP_MAX, LOW_HEIGHT, finishUniforms, lookUniforms, skyUniforms } from './look.js';
import { mirrorUniforms } from './look-mirror.js';

// ---- Tunables --------------------------------------------------------------------------------
const LEVELS = 6;
const SPREAD = 0.62;                 // how much of each larger blur goes into the next smaller one
const BLOOM = { day: 0.045, night: 0.12, mist: 0.9 }; // mist: where it hides everything behind it, at night
const BRIGHTEST = 14;                // a pixel counts as no brighter than this: one white-hot pixel must not flicker as a disc
const STEPS = 12, REACH = 170;       // m: how far the ray is sampled for beams and wisps
const FAR = 4, FARTHEST = 1400;      // steps from there on, for the banks of mist alone; m
// Share of light lost per metre at the ground. fog: what the mist adds everywhere; low: the bank over the water (a map says where)
const HAZE = { day: 0.00042, dawn: 0.0022, night: 0.0011, wet: 0.0006, fog: 0.0009, low: 0.014 };
const LAMP_AIR = 0.0026;             // strength of the lamps' light in the air
const BEAM = { low: 2.6, high: 1.1 }; // of the sun's, low and high in the sky
const MOONBEAM = 0.22;               // of the moon's: more, and the far town stands paler than the sky behind it, with a hard edge along the horizon
const SKYLIGHT = 0.6;                // how much of the air's own light comes from the whole sky
const DRIFT = [0.62, 0.2];           // m/s: the banks go down the wind, as the leaves do (src/drift.js)
const TILE = [0.0046, 0.0064];       // tiles of lookMarks to a metre
const LENS = { near: 5, far: 1.7, eye: 3.5 }; // pixels at 1080 lines; 1/s: how fast the eye settles on another distance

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
uniform vec2 uDepth, uRay, uWind;  // as in src/ambient-occlusion.js; how far the wind has carried the wisps, tiles
uniform mat4 uWorld, uSunMat;      // eye to world; world to shadow map
uniform highp sampler2DShadow tSun;
uniform sampler2D lookLamps, lookDeck, lookMarks, lookLow;
uniform vec4 lookBox, lookState, uSun, uAir; // uSun: direction of the key light, w its shadows are on. uAir: share of light lost in a metre, x haze, y mist everywhere, z mist near the ground; w how much of the air the sun reaches where the shadow map ends
uniform vec3 uSunC, uFogC;
varying vec2 vUv;
${AIR_GLSL}
void main() {
  ivec2 size = textureSize(tDepth, 0), p = min(ivec2(gl_FragCoord.xy) * 2, size - 1);
  float d = texelFetch(tDepth, p, 0).r;
  vec2 ndc = (vec2(p) + 0.5) / vec2(size) * 2.0 - 1.0;
  vec3 ray = mat3(uWorld) * vec3(ndc * uRay, -1.0), eye = uWorld[3].xyz;
  float slant = length(ray); ray /= slant;
  bool sky = d >= 0.99999, misty = uAir.z > 0.0, lamps = lookState.x > 0.05;
  float far = sky ? ${f(FARTHEST)} : slant / (uDepth.x - uDepth.y * d), end = min(far, ${f(REACH)});
  float phase = airPhase(dot(ray, uSun.xyz)), thick = 0.05 + min(phase, 0.22); // light scatters mostly on forward: strong against the sun, little across it; in mist it goes every way
  float jitter = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
  float seen = 1.0, veil = 1.0, from = 0.0; // veil: what the mist alone lets through. The sky is painted with its own haze
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ${STEPS}; i++) {
    float u = (float(i) + 1.0) / ${f(STEPS)}, to = end * u * u, at = mix(from, to, jitter), len = to - from;
    vec3 w = eye + ray * at;
    float a = eye.y + ray.y * from, b = eye.y + ray.y * to, high = airMean(a, b, ${f(AIR_HEIGHT)}), clear = uAir.x * high, mist = uAir.y * high;
    if (misty) { // wisps of it, and the bank near the ground, higher in some places than in others, thin round the eye itself
      float n = smoothstep(0.34, 0.68, textureLod(lookMarks, w.xz * vec2(${f(TILE[0])}, ${f(TILE[1])}) - uWind + w.y * 0.012, clamp(log2(len * 2.4), 1.0, 5.0)).b);
      mist *= 0.6 + 0.8 * n;
      if (min(a, b) < 20.0) mist += uAir.z * textureLod(lookLow, (w.xz - lookBox.xy) * lookBox.zw, 0.0).r * (0.05 + 1.9 * n * n) * min(1.0, 0.12 + at / 70.0) * airMean(a + 1.0, b + 1.0, ${f(LOW_HEIGHT)} * (0.4 + 1.2 * n));
    }
    float lit = mix(uAir.w, 1.0, clamp(w.y / 30.0, 0.0, 1.0));
    if (uSun.w > 0.5) {
      vec4 s = uSunMat * vec4(w, 1.0); vec2 e = min(s.xy, 1.0 - s.xy);
      if (min(e.x, e.y) > 0.0 && s.z > 0.0 && s.z < 1.0) lit = mix(lit, texture(tSun, vec3(s.xy, s.z - 0.0002)), smoothstep(0.0, 0.07, min(e.x, e.y)));
    }
    float rho = max(clear + mist, 1e-9), take = 1.0 - exp(-rho * len);
    vec3 L = uSunC * (lit * (phase * clear + thick * mist) / rho) + uFogC * (0.4 + 0.6 * lit);
    sum += L * (seen * take);
    if (lamps && w.y < 16.0) {
      vec2 q = (w.xz - lookBox.xy) * lookBox.zw;
      vec4 c = textureLod(lookLamps, q, 0.0);
      float over = w.y - dot(textureLod(lookDeck, q, 0.0).rg, vec2(${DECK_MAX.toFixed(1)}, -${DECK_LOW.toFixed(1)}));
      // narrow and bright under the lamp's head, wide and faint on the ground
      float up = clamp(over / 8.0, 0.0, 1.0);
      vec3 g = c.rgb * c.rgb; float v = max(g.r, max(g.g, g.b));
      g *= mix(v, 3.2 * v * v * v * v, up);
      sum += g * (${f(LAMP_AIR * LAMP_MAX)} * min(rho / ${f(HAZE.night)}, 5.0) * min(len, 6.0) * seen * smoothstep(c.a, c.a + ${LAMP_FADE}, lookState.x) * smoothstep(9.5, 7.6, over) * smoothstep(-0.2, 1.2, over));
    }
    seen *= 1.0 - take; veil *= exp(-mist * len); from = to;
  }
  if (far > end) { // the rest of the way: no beams, no wisps
    float grow = pow(far / end, ${f(1 / FAR)}); vec3 L = uSunC * ((misty ? thick : phase) * uAir.w) + uFogC * (0.4 + 0.6 * uAir.w);
    for (int i = 0; i < ${FAR}; i++) {
      float to = from * grow, a = eye.y + ray.y * from, b = eye.y + ray.y * to, high = airMean(a, b, ${f(AIR_HEIGHT)}), mist = uAir.y * high;
      if (misty && min(a, b) < 20.0) mist += uAir.z * textureLod(lookLow, (eye.xz + ray.xz * mix(from, to, jitter) - lookBox.xy) * lookBox.zw, 0.0).r * airMean(a + 1.0, b + 1.0, ${f(LOW_HEIGHT)});
      float keep = exp(-(mist + (sky ? 0.0 : uAir.x * high)) * (to - from));
      sum += L * (seen * (1.0 - keep)); seen *= keep; veil *= exp(-mist * (to - from)); from = to;
    }
  }
  gl_FragColor = vec4(sum, sky ? veil : seen);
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

/** The distance the eye rests on: 1 / m at five places round the middle, laid over the last value (alpha: how fast). */
const FOCUS = /* glsl */ `
uniform highp sampler2D tDepth; uniform vec2 uDepth; uniform float uRate;
void main() {
  vec2 size = vec2(textureSize(tDepth, 0)); float s = 0.0;
  for (int i = 0; i < 5; i++) { float a = float(i) * 2.399963; s += uDepth.x - uDepth.y * texelFetch(tDepth, ivec2(size * (0.5 + 0.045 * float(i) * 0.25 * vec2(cos(a), sin(a)))), 0).r; }
  gl_FragColor = vec4(s * 0.2, 0.0, 0.0, uRate);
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
  const { lookLamps, lookDeck, lookMarks, lookLow, lookBox, lookState } = lookUniforms;
  const air = pass(AIR, { tDepth, uDepth, uRay: { value: new THREE.Vector2() }, uWorld: { value: new THREE.Matrix4() }, uSunMat: { value: new THREE.Matrix4() }, tSun: { value: null },
    lookLamps, lookDeck, lookMarks, lookLow, lookBox, lookState, uSun: { value: new THREE.Vector4(0, 1, 0, 0) }, uSunC: { value: new THREE.Color() }, uFogC: { value: new THREE.Color() }, uAir: { value: new THREE.Vector4() }, uWind: { value: new THREE.Vector2() } });
  const smooth = pass(SMOOTH, { tFrom: { value: null }, tDepth, uDepth, uStep: { value: new THREE.Vector2() } });
  const focus = pass(FOCUS, { tDepth, uDepth, uRate: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  let source = null, levels = [], airA = null, airB = null, eye = null, thin = false, mirrors = false, was = 0, ran = '';
  const make = (w, h, type = THREE.HalfFloatType) => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  function draw(material, to) { quad.material = material; renderer.setRenderTarget(to); renderer.render(scene, flat); }
  function ask(material, to) { quad.material = material; renderer.setRenderTarget(to); renderer.compile(scene, flat); }
  const lens = (preset) => preset.finish && (params.has('dof') ? on('dof') : preset.lens === true);
  const smoothstep = THREE.MathUtils.smoothstep, viewProj = new THREE.Matrix4(), toSun = new THREE.Vector3(), haze = new THREE.Vector4(), skyC = new THREE.Color(), tmpC = new THREE.Color();

  const seenFrom = new THREE.Vector3(), seenTo = new THREE.Vector3(); // of the last frame: the eye, and where it looked
  return {
    /** Before the scene is drawn: is the last frame still of this place? Or the mirrors would show what stood round the old one. */
    before(camera) {
      const e = camera.matrixWorld.elements, info = mirrorUniforms.lookPrevInfo.value;
      if (info.z && ((e[12] - seenFrom.x) ** 2 + (e[13] - seenFrom.y) ** 2 + (e[14] - seenFrom.z) ** 2 > 36 || e[8] * seenTo.x + e[9] * seenTo.y + e[10] * seenTo.z < 0.5)) info.z = 0;
    },
    /** Does this preset need the depth of the frame? */
    wantsDepth: (preset) => (preset.air > 0 && on('air')) || (preset.air > 1 && on('mirror')) || lens(preset),
    /** The scene target, whenever it is made anew. */
    attach(target, preset) {
      for (const t of [...levels, airA, airB, eye]) t?.dispose();
      levels = []; airA = airB = eye = null; source = target;
      thin = preset.air === 1 && on('air') && !!target.depthTexture; mirrors = preset.air > 1 && on('mirror') && !!target.depthTexture;
      mirrorUniforms.lookPrevInfo.value.z = 0;
      finishUniforms.lookBloom.value = finishUniforms.lookAir.value = null;
      finishUniforms.lookFinish.value.set(0, 0, preset.finish ? 1 : 0, 0);
      if (preset.bloom && on('bloom')) {
        let w = target.width, h = target.height;
        for (let i = 0; i < LEVELS && Math.min(w, h) > 6; i++) { w = Math.ceil(w / 2); h = Math.ceil(h / 2); levels.push(make(w, h)); }
        finishUniforms.lookBloom.value = levels[0].texture;
      }
      tDepth.value = target.depthTexture;
      finishUniforms.lookAirDepth.value = target.depthTexture; finishUniforms.lookLens.value.set(0, 0);
      if (lens(preset) && target.depthTexture) {
        eye = make(1, 1); finishUniforms.lookFocus.value = eye.texture; was = 0;
        finishUniforms.lookLens.value.set(LENS.near, LENS.far).multiplyScalar(target.height / 1080);
      }
      if (preset.air > 1 && on('air') && target.depthTexture) {
        const w = Math.ceil(target.width / 2), h = Math.ceil(target.height / 2);
        airA = make(w, h); airB = make(w, h);
        finishUniforms.lookAir.value = airA.texture;
      }
    },
    /** Have the passes' shaders made, ahead of the first picture (call attach first). */
    ask() {
      if (levels.length) { ask(down, levels[0]); ask(up, levels[0]); }
      if (airA) { ask(air, airA); ask(smooth, airB); }
      if (eye) ask(focus, eye);
    },
    /** After the scene is drawn, before the last pass. fog null (?view=top): no air. */
    render(camera, fog, ctx) {
      const F = finishUniforms.lookFinish.value, night = ctx.clock.night, k = ctx.dayNight.key;
      F.x = F.y = F.w = 0; ran = '';
      const cut = Math.floor(ctx.clock.seconds * 24) % 9973; finishUniforms.lookGrainAt.value.set((cut * 313) % 997, (cut * 571) % 883);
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
        F.x = BLOOM.day + (BLOOM.night - BLOOM.day) * night; F.w = BLOOM.mist * night;
        ran += ` bloom ${levels.length}`;
      }
      if ((airA || thin) && fog && camera.position.y < 400) {
        const h = ctx.clock.sunElevation * 180 / Math.PI, m = k.shadow.map, wet = lookUniforms.lookWet.value, mist = lookUniforms.lookFog.value;
        const dawn = smoothstep(h, -6, 2) * (1 - smoothstep(h, 6, 22)), low = 1 - smoothstep(h, 8, 34);
        const strong = k.visible ? k.intensity * (h > -2 ? BEAM.high + (BEAM.low - BEAM.high) * low : MOONBEAM) : 0; // (-2: KEY_SWITCH in src/daynight.js, where it is 0)
        haze.set(HAZE.day + (HAZE.night - HAZE.day) * night + HAZE.dawn * dawn + HAZE.wet * wet, HAZE.fog * mist * (1 + 1.6 * night), HAZE.low * mist, 0.95 - 0.55 * low);
        // where no sun reaches it the air has the colour of the whole sky, not of the glow above the horizon
        const { hemi } = ctx.dayNight; skyC.copy(fog.color).lerp(tmpC.copy(hemi.color).multiplyScalar(0.62 * hemi.intensity), SKYLIGHT * (1 - night));
        toSun.copy(k.position).sub(k.target.position).normalize();
        if (thin) {
          const U = finishUniforms, M = camera.matrixWorld.elements, x = 1 / e[0], y = 1 / e[5];
          U.lookHaze.value.copy(haze); U.lookEye.value.setFromMatrixPosition(camera.matrixWorld); U.lookSunTo.value.copy(toSun);
          U.lookRays.value.set(M[0] * x, M[4] * y, -M[8], M[1] * x, M[5] * y, -M[9], M[2] * x, M[6] * y, -M[10]);
          U.lookSunLight.value.copy(k.color).multiplyScalar(strong * 0.8); U.lookFogC.value.copy(skyC);
          F.y = 2; ran += ' thin air';
        } else {
          const u = air.uniforms, t = ctx.clock.seconds;
          u.uAir.value.copy(haze); u.uRay.value.set(1 / e[0], 1 / e[5]); u.uWorld.value.copy(camera.matrixWorld);
          u.uWind.value.set((t * DRIFT[0] * TILE[0]) % 1, (t * DRIFT[1] * TILE[1]) % 1);
          u.uSun.value.set(toSun.x, toSun.y, toSun.z, 0);
          if (m?.depthTexture && ctx.dayNight.shadows && k.visible && h > -2) { u.tSun.value = m.depthTexture; u.uSunMat.value.copy(k.shadow.matrix); u.uSun.value.w = 1; } // (the moon's beams nobody sees)
          u.uSunC.value.copy(k.color).multiplyScalar(strong); u.uFogC.value.copy(skyC);
          draw(air, airA);
          smooth.uniforms.tFrom.value = airA.texture; smooth.uniforms.uStep.value.set(1, 0); draw(smooth, airB);
          smooth.uniforms.tFrom.value = airB.texture; smooth.uniforms.uStep.value.set(0, 1); draw(smooth, airA);
          F.y = 1; ran += ` air ${STEPS} + ${FAR} steps`;
        }
        if (mist > 0) ran += `, mist ${mist.toFixed(2)}`;
      }
      if (eye) {
        const now = performance.now(), auto = renderer.autoClear; focus.uniforms.uRate.value = was ? 1 - Math.exp(-LENS.eye * Math.min(0.2, (now - was) / 1000)) : 1; was = now;
        renderer.autoClear = false; draw(focus, eye); renderer.autoClear = auto; ran += ' lens';
      }
      // this frame is what the mirrors of the next one see; if nothing was drawn, the last picture stays, and the place it was taken from
      const P = mirrorUniforms, info = P.lookPrevInfo.value;
      if (renderer.info.render.calls > 0) {
        info.set(uDepth.value.x, uDepth.value.y, mirrors && source.samples > 0 && fog ? 1 : 0, 0);
        P.lookPrev.value = source.texture; P.lookPrevDepth.value = source.depthTexture;
        P.lookSoft.value = levels[1]?.texture ?? source.texture;
        P.lookPrevMat.value.copy(viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        const m = camera.matrixWorld.elements; seenFrom.set(m[12], m[13], m[14]); seenTo.set(m[8], m[9], m[10]);
      }
      if (info.z) ran += ' mirrors';
    },
    get targets() { return { air: airA, levels, airMaterial: air }; }, // for looking into
    stats: () => `picture:${ran || ' plain'}  wet ${lookUniforms.lookWet.value.toFixed(2)}`,
  };
}
export { skyUniforms };

// The sky dome: one back-facing sphere around the camera, coloured by a shader. It is drawn after everything
// solid (and before what is blended), at the far end of the depth range, so that its shader only runs
// where the sky shows. For that nothing solid may leave the depth of its pixels at 1: whoever opens the
// ground (src/ground.js, src/transit.js) writes 0.9999.
// Zenith/horizon gradient, twilight glow on the sun's side of the horizon, a sun disc with a
// soft halo, a lit moon disc (its phase comes from the real sun direction), procedural stars
// that turn slowly around the celestial pole, and clouds: thin ice, read from the blotches of src/look-grain.js, and
// before it the heaps of a fair day (src/clouds.js); while a shower falls through the low sun, a rainbow opposite it.
// daynight.js owns it and feeds the uniforms.
import * as THREE from 'three';
import { CLOUD_GLSL, cloudUniforms, createClouds } from './clouds.js';
import { lookUniforms } from './look.js';
import { TOWN_GLSL } from './town-glow.js';

const LATITUDE = 42.35 * Math.PI / 180;
const POLE = new THREE.Vector3(0, Math.sin(LATITUDE), -Math.cos(LATITUDE)); // north is -z

const vertexShader = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position.z = gl_Position.w;
}`;

const fragmentShader = /* glsl */`
uniform vec3 zenith;
uniform vec3 horizon;
uniform vec3 below;
uniform vec3 glowColor;
uniform vec3 antiColor;
uniform vec3 sunColor;
uniform vec3 sunDir;
uniform vec3 moonDir;
uniform vec3 moonRight;
uniform vec3 moonUp;
uniform float twilight;
uniform float glowLow;   // 0 sun up .. 1 sun well below: the glow sinks into a thin band
uniform float sunVis;
uniform float moonVis;
uniform float starI;
uniform float night;
uniform mat3 starRot;
uniform sampler2D lookMarks;
uniform vec4 lookState;
uniform float uBow;     // the rainbow: src/weather.js
uniform vec2 drift;
varying vec3 vDir;

const float SUN_R = 0.018;   // rad, stylised: about twice the real sun
const float MOON_R = 0.026;
const float STAR_K = 150.0;  // star cells per unit of direction

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
vec3 hash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

const float BOW = 0.11; // how bright at its best: rather too faint than too strong
/** The colours of a rainbow, violet at 0 to red at 1. */
vec3 bowBand(float t) {
  vec3 q = (vec3(t) - vec3(0.80, 0.52, 0.24)) / vec3(0.20, 0.19, 0.19); vec3 c = exp(-q * q); float v = (t - 0.05) / 0.13;
  return c + vec3(0.28, 0.0, 0.10) * exp(-v * v);
}

${CLOUD_GLSL}
${TOWN_GLSL}
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  float px = max(length(fwidth(d)), 1e-5); // about one pixel, in radians

  // ---- base gradient --------------------------------------------------------------------------
  float hu = max(h, 0.0);
  vec3 col = mix(horizon, zenith, pow(hu, 0.55));
  col = mix(col, below, smoothstep(0.0, -0.25, h));

  // ---- twilight: warm glow hugging the horizon around the sun's azimuth, a pink band opposite --
  vec2 sxz = normalize(sunDir.xz + vec2(1e-5, 0.0));
  vec2 dxz = normalize(d.xz + vec2(1e-5, 0.0));
  float az = dot(sxz, dxz) * 0.5 + 0.5;           // 1 toward the sun, 0 away from it
  float ah = abs(h + 0.01);
  float band = exp(-ah * (7.0 + 9.0 * glowLow));
  float wide = exp(-ah * 2.2);
  float glow = twilight * (pow(az, 4.0) * band * 0.95 + pow(az, 3.0) * wide * 0.3 * (1.0 - glowLow));
  col = mix(col, glowColor, clamp(glow, 0.0, 0.92));
  float anti = twilight * pow(1.0 - az, 2.0) * exp(-abs(h - 0.06) * 9.0) * 0.2;
  col = mix(col, antiColor, clamp(anti, 0.0, 1.0));
  col += townGlow(d, night);

  // ---- sun ------------------------------------------------------------------------------------
  float cs = dot(d, sunDir);
  float sAng = length(cross(d, sunDir));
  float sunHorizon = smoothstep(-0.01, 0.004, h);
  float halo = pow(max(cs, 0.0), 900.0) * 0.9 + pow(max(cs, 0.0), 40.0) * 0.18 + pow(max(cs, 0.0), 6.0) * 0.06 * (0.4 + twilight);
  col += sunColor * halo * sunVis * mix(0.6, 1.0, sunHorizon);
  float disc = (cs > 0.0 ? 1.0 : 0.0) * (1.0 - smoothstep(SUN_R - px, SUN_R + px, sAng));
  col = mix(col, sunColor * 6.0, disc * sunVis * sunHorizon);

  // ---- clouds ----------------------------------------------------------------------------------
  float open = 1.0; // what of the stars and the moon comes through
  if (h > 0.012) {
    vec2 q = d.xz / (h + 0.09) + drift;
    float day = sunVis * (1.0 - 0.75 * twilight), low = smoothstep(0.02, 0.14, h);
    // high ice: thin strands
    float ice = texture2D(lookMarks, q * vec2(0.07, 0.045)).a * texture2D(lookMarks, q.yx * 0.021 + 0.6).b * 2.0;
    vec3 iceC = mix(horizon * 1.05, vec3(1.0), 0.45 * day) + glowColor * twilight * pow(az, 3.0) * 0.16 * (1.0 - glowLow);
    col = mix(col, iceC, smoothstep(0.46, 0.9, ice) * 0.3 * low);
    // heaps: src/clouds.js. Their edges are frayed here, finer than the map is
    vec3 e = d;
    if (LOOK_F > 0.5) { vec2 w = d.xz / h; e.xz += h * 0.012 * vec2(texture2D(lookMarks, w * 0.9 + drift).b - 0.5, texture2D(lookMarks, w.yx * 0.9 + drift + 0.5).b - 0.5) * 2.0; }
    vec4 C = cloudAt(normalize(e), 0.0);
    col = cloudsLit(col, C, d, horizon, zenith, sunColor, glowColor, sunDir, twilight, sunVis);
    open = 1.0 - C.a;
  }

  // ---- the rainbow: 42 degrees round the point opposite the sun, red outside --------------------
  if (uBow > 0.0 && h > 0.0) {
    float a = acos(clamp(-cs, -1.0, 1.0)) * 57.29578;
    vec3 band = bowBand((a - 40.1) / 2.8);                                                         // (1.4 times as wide as the real one)
    band += vec3(0.30) * (1.0 - smoothstep(38.5, 41.0, a)) * smoothstep(12.0, 40.0, a);            // the sky within is a little lighter
    if (LOOK_LEVEL > 1) band += 0.3 * bowBand((54.0 - a) / 3.8);                                   // the second one, its colours turned round
    col += band * mix(vec3(1.0), sunColor / max(sunColor.r, 1e-3), 0.3) * (uBow * BOW * smoothstep(0.0, 0.12, h)); // the low sun has little blue left
  }

  // ---- stars ----------------------------------------------------------------------------------
  if (starI > 0.001 && h > -0.02) {
    vec3 sd = starRot * d;
    vec3 p = sd * STAR_K;
    vec3 cell = floor(p);
    float has = step(0.995, hash13(cell + 17.0));
    if (has > 0.0) {
      vec3 spos = 0.2 + 0.6 * hash33(cell);
      float dist = length(p - cell - spos);
      float r = hash13(cell + 5.0);
      float size = mix(0.06, 0.2, r * r);
      float sigma = max(size, px * STAR_K * 0.65);   // never thinner than a pixel: no flicker
      float b = exp(-dist * dist / (sigma * sigma)) * (size * size) / (sigma * sigma);
      float mag = 0.25 + 2.2 * pow(hash13(cell + 41.0), 8.0);
      vec3 tint = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.9, 0.75), hash13(cell + 77.0));
      col += tint * b * mag * starI * open * 2.2 * smoothstep(0.0, 0.22, h);
    }
  }

  // ---- moon: a sphere lit by the real sun direction, so the phase is right --------------------
  float cm = dot(d, moonDir);
  if (moonVis > 0.001 && cm > 0.0) {
    vec3 t = (d - moonDir * cm) / MOON_R;
    float r2 = dot(t, t);
    float edge = 1.0 - smoothstep(1.0 - px / MOON_R * 1.2, 1.0 + px / MOON_R * 1.2, sqrt(r2));
    if (edge > 0.0) {
      vec3 n = normalize(t - moonDir * sqrt(max(0.0, 1.0 - r2))); // the face toward us
      float lit = smoothstep(-0.05, 0.2, dot(n, sunDir));
      vec2 uv = vec2(dot(t, moonRight), dot(t, moonUp));
      float maria = smoothstep(0.42, 0.3, length(uv - vec2(-0.25, 0.2))) * 0.25
                  + smoothstep(0.3, 0.2, length(uv - vec2(0.2, -0.05))) * 0.2
                  + smoothstep(0.22, 0.12, length(uv - vec2(-0.05, -0.45))) * 0.15;
      vec3 moonCol = vec3(1.0, 0.97, 0.9) * 0.95 * (1.0 - maria);
      vec3 dark = col * 0.9 + vec3(0.004, 0.006, 0.012);
      col = mix(col, mix(dark, moonCol, lit), edge * moonVis * open * smoothstep(-0.005, 0.01, h));
    }
  }
  col += vec3(0.55, 0.65, 0.9) * pow(max(cm, 0.0), 1500.0) * 0.06 * moonVis
       + vec3(0.35, 0.45, 0.8) * pow(max(cm, 0.0), 60.0) * 0.012 * moonVis;

  // ---- dither in (roughly) display space so the 8-bit output does not band --------------------
  vec3 s = sqrt(max(col, 0.0));
  s += (hash12(gl_FragCoord.xy) - 0.5) / 255.0;
  col = s * s;

  gl_FragColor = vec4(col, 1.0);
}`;

/** The sky dome mesh plus its uniforms. update() takes the colours from daynight.js. */
export function createSky() {
  const C = () => new THREE.Color();
  const V = () => new THREE.Vector3();
  const uniforms = {
    zenith: { value: C() }, horizon: { value: C() }, below: { value: C() },
    glowColor: { value: C() }, antiColor: { value: C() }, sunColor: { value: C() },
    sunDir: { value: V() }, moonDir: { value: V() }, moonRight: { value: V() }, moonUp: { value: V() },
    twilight: { value: 0 }, glowLow: { value: 0 }, sunVis: { value: 1 }, moonVis: { value: 0 }, starI: { value: 0 }, night: { value: 0 }, uBow: { value: 0 },
    starRot: { value: new THREE.Matrix3() },
    lookMarks: lookUniforms.lookMarks, lookState: lookUniforms.lookState, ...cloudUniforms,
    drift: { value: new THREE.Vector2() }, // the wind: clouds come from the west
  };
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader,
    side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, toneMapped: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), material);
  mesh.name = 'sky';
  mesh.scale.setScalar(5000);
  mesh.renderOrder = 1000;
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.userData.noShadow = true;

  const q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), worldUp = new THREE.Vector3(0, 1, 0);

  const clouds = createClouds();
  /** @param camera  the dome is centred on it every frame. renderer: draws the map of the clouds. still: all of it now */
  function update(camera, hours, renderer, seconds, still) {
    if (renderer) clouds.update(renderer, uniforms.sunDir.value, hours, seconds, lookUniforms.lookState.value.y, still);
    mesh.position.copy(camera.position);
    mesh.updateMatrix();
    uniforms.drift.value.set(-hours * 0.9, hours * 0.25);
    // stars: the sky turns 15 degrees an hour about the pole; undo that to get fixed star coords
    q.setFromAxisAngle(POLE, hours * 15 * Math.PI / 180);
    uniforms.starRot.value.setFromMatrix4(m4.makeRotationFromQuaternion(q));
    // a frame on the moon's face for the dark patches (kept upright)
    const md = uniforms.moonDir.value;
    uniforms.moonRight.value.crossVectors(md, worldUp).normalize();
    uniforms.moonUp.value.crossVectors(uniforms.moonRight.value, md).normalize();
  }

  return { mesh, uniforms, update, clouds };
}

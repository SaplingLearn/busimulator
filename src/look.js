// The look of the whole picture: the film tone of the finished frame, and the data every lit thing shares.
// Everything is worked out in code; no picture is loaded.
//
//   toneUniforms, TONE_GLSL, toneBlit()   the last step of a frame: src/ambient-occlusion.js, or main.js's plain upscale
//   lookUniforms                          textures and numbers shared by the ground, the kerbs and the close parts
//   LAMP_GLSL                             the light of the street's lamps on everything lit, at night
//   updateLook(clock)                     once a frame, from src/daynight.js
import * as THREE from 'three';

/** A uniform's value that stays ONE object in every material (three.js clones a shader's uniforms). */
const shared = (value) => { value.clone = () => value; return value; };
const blank = (r, g, b, a) => { const t = shared(new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1)); t.needsUpdate = true; return t; };

/** x night 0..1, y level (0 low, 1 medium, 2 high and ultra), z sun height 0..1, w free. */
export const lookUniforms = {
  lookState: { value: shared(new THREE.Vector4(0, 2, 1, 0)) },
  lookGrain: { value: blank(128, 128, 128, 128) },           // src/look-grain.js
  lookMarks: { value: blank(255, 255, 128, 128) },
  lookField: { value: blank(255, 255, 0, 0) },               // src/look-fields.js: r metres to the kerb line, below 0 on the road; g to a wall
  lookLamps: { value: blank(0, 0, 0, 0) },                   // src/look-fields.js: light of the lamps on the ground; a: when they come on
  lookBox: { value: shared(new THREE.Vector4(0, 0, 1e-6, 1e-6)) }, // west and north edge, 1 / width, 1 / depth of the maps
  lookDeck: { value: blank(0, 0, 0, 0) },                    // src/look-fields.js: height of a bridge deck there, a share of DECK_MAX
  lookSun: { value: shared(new THREE.Vector4(0, 1, 0, 1)) }, // level direction to the sun (x, z), y its height, w strength of relief
  lookSunSoft: { value: shared(new THREE.Vector4()) },       // softSun(): share of the shadow map's depth in a metre, share of its width in a metre
  lookWet: { value: 0 },                                     // src/weather.js: 0 dry .. 1 just after rain
  lookNearLamps: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) }, // src/weather.js: place and strength
};
export const NEAR_LAMPS = 12;

/** The sky dome's own uniforms under names of their own: bindLookSky(), before the first material is compiled. */
const plainC = (h) => ({ value: new THREE.Color(h) });
export const skyUniforms = {
  skyZenith: plainC(0x6fa8dc), skyHorizon: plainC(0xdcebf5), skyGlow: plainC(0xff8a3c), skySunC: plainC(0xfff3dc),
  skySun: { value: new THREE.Vector3(0, 1, 0) }, skyMoon: { value: new THREE.Vector3(0, -1, 0) }, skyTwilight: { value: 0 }, skySunVis: { value: 1 }, skyMoonVis: { value: 0 },
};
export function bindLookSky(U) {
  Object.assign(skyUniforms, { skyZenith: U.zenith, skyHorizon: U.horizon, skyGlow: U.glowColor, skySunC: U.sunColor, skySun: U.sunDir, skyMoon: U.moonDir, skyTwilight: U.twilight, skySunVis: U.sunVis, skyMoonVis: U.moonVis });
}
/** lookSky(r): the sky in direction r without its clouds; lookGlint(r, w): the sun and the moon in a mirror, w how sharp. */
export const SKY_GLSL = /* glsl */ `
uniform vec3 skyZenith, skyHorizon, skyGlow, skySunC, skySun, skyMoon;
uniform float skyTwilight, skySunVis, skyMoonVis;
vec3 lookSky(vec3 r) {
  float h = max(r.y, 0.0);
  vec3 c = mix(skyHorizon, skyZenith, pow(h, 0.55));
  float az = dot(normalize(skySun.xz + 1e-5), normalize(r.xz + 1e-5)) * 0.5 + 0.5;
  return mix(c, skyGlow, clamp(skyTwilight * pow(az, 4.0) * exp(-h * 8.0) * 0.9, 0.0, 0.9));
}
vec3 lookGlint(vec3 r, float w) {
  return skySunC * (pow(max(dot(r, skySun), 0.01), w) * skySunVis) + vec3(0.7, 0.8, 1.0) * (pow(max(dot(r, skyMoon), 0.01), w * 0.6) * 0.12 * skyMoonVis);
}
`;

/** For the shaders of the ground, the kerbs and the close parts (their materials get lookUniforms). */
export const LOOK_GLSL = /* glsl */ `
uniform sampler2D lookGrain;
uniform sampler2D lookMarks;
uniform sampler2D lookField;
uniform vec4 lookSun;
float lookHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;

// ---- lamps ---------------------------------------------------------------------------------------------
// One map of all the lamps in place of discs of light laid over the paving: the light is multiplied by the colour
// it falls on, so a white line stays white beside the asphalt, and cars, people, walls and trees stand in it too.
// It is part of three.js's own Lambert shader, so EVERY MeshLambertMaterial has it, also one made later.
// A material that works out its own light from the nearest lamps (cars, crowns) has defines.NO_LAMP_MAP.
export const LAMP_MAX = 2.5;     // the light that the map's white stands for
export const DECK_MAX = 20;      // m: the height the deck map's white stands for
export const LAMP_FADE = 0.05;   // of clock.night: how long a lamp takes to come on
const LAMP_GLSL = /* glsl */ `
uniform sampler2D lookLamps;
uniform sampler2D lookDeck;
uniform vec4 lookBox;
uniform vec4 lookState;
vec2 lookAt(vec2 xz) { return (xz - lookBox.xy) * lookBox.zw; }
/** Where this pixel is: metres from the eye, along the world's axes. */
vec3 lookFromEye(vec3 view) { return (vec4(-view, 0.0) * viewMatrix).xyz; }
/** Light of the street and path lamps at p on a surface facing n (world). */
vec3 lookLampLight(vec3 p, vec3 n) {
  vec4 c = textureLod(lookLamps, lookAt(p.xz + n.xz * 1.5), 0.0);
  float deck = textureLod(lookDeck, lookAt(p.xz), 0.0).r * ${DECK_MAX.toFixed(1)}, over = p.y - deck;       // on a bridge its lamps stand on it, and light nothing below
  float up = n.y > 0.0 ? 0.55 + 0.45 * n.y : 0.55 + 0.35 * n.y;     // what faces up takes the light in full
  return c.rgb * c.rgb * (${LAMP_MAX.toFixed(1)} * up * smoothstep(c.a, c.a + ${LAMP_FADE}, lookState.x) * (1.0 - 0.9 * smoothstep(4.0, 11.0, over)) * (deck > 2.5 ? smoothstep(-3.0, -1.0, over) : 1.0));
}
`;
{
  const { lookLamps, lookDeck, lookBox, lookState, lookSunSoft } = lookUniforms;
  Object.assign(THREE.ShaderLib.lambert.uniforms, { lookLamps, lookDeck, lookBox, lookState, lookSunSoft });
  const C = THREE.ShaderChunk;
  C.lights_lambert_pars_fragment += LAMP_GLSL;
  C.lights_fragment_end += /* glsl */ `
#if defined(LAMBERT) && !defined(NO_LAMP_MAP)
  if (lookState.x > 0.05) reflectedLight.directDiffuse += diffuseColor.rgb * RECIPROCAL_PI
    * lookLampLight(cameraPosition + lookFromEye(vViewPosition), normalize((vec4(normal, 0.0) * viewMatrix).xyz));
#endif
`;
}

// ---- the sun's shadows ---------------------------------------------------------------------------------
// The sun is a disc: a shadow is sharp at the foot of what throws it and soft far from it. The shadow map only
// answers "lit or not at this depth", so four places round the pixel are asked twice: is something 3 m nearer to the
// sun in the way, or something 20 m nearer? That gives the width of the edge. Every place is asked at the depth that
// the surface itself has there (its slope, from the triangle), so that a wide edge neither shades its own ground nor
// lets light in at the foot of a wall.
// It is part of three.js's own shadow lookup; a material without the uniform (value 0) keeps the plain one.
{
  const C = THREE.ShaderChunk, at = 'vec2 texelSize = vec2( 1.0 ) / shadowMapSize;', head = 'float getShadow( sampler2DShadow shadowMap,', first = 'shadowCoord.xyz /= shadowCoord.w;';
  let t = C.shadowmap_pars_fragment;
  if (![at, head, first].every((x) => t.includes(x)) || t.indexOf(first) < t.indexOf(head)) console.warn('look: three.js has another shadow lookup now, the edges stay as they are');
  else {
    t = t.replace(head, `uniform vec4 lookSunSoft;\n\t\t${head}`).replace(first, /* glsl */ `${first}
        vec3 sx = dFdx(shadowCoord.xyz), sy = dFdy(shadowCoord.xyz); float det = sx.x * sy.y - sx.y * sy.x;
        vec2 slope = vec2(sy.y * sx.z - sx.y * sy.z, sx.x * sy.z - sy.x * sx.z) / (abs(det) < 1e-14 ? 1e-14 : det);`).replace(at, /* glsl */ `
        if (lookSunSoft.y > 0.0) {
          slope *= min(1.0, 8.0 * lookSunSoft.x / (lookSunSoft.y * max(length(slope), 1e-9)));
          float turn = interleavedGradientNoise(gl_FragCoord.xy) * PI2, near3 = 0.0, near20 = 0.0;
          for (int i = 0; i < 4; i++) {
            vec2 o = vogelDiskSample(i, 4, turn) * lookSunSoft.y * 0.9; vec3 q = vec3(shadowCoord.xy + o, shadowCoord.z + dot(o, slope));
            near3 += 1.0 - texture(shadowMap, q - vec3(0.0, 0.0, 3.0 * lookSunSoft.x)); near20 += 1.0 - texture(shadowMap, q - vec3(0.0, 0.0, 20.0 * lookSunSoft.x));
          }
          // all four places behind something 20 m nearer to the sun: in the middle of a building's shadow, no edge to find
          if (near20 > 3.99 && near3 > 3.99) return 1.0 - shadowIntensity;
          float wide = shadowRadius / shadowMapSize.x + (0.13 * min(near3 * 0.5, 1.0) + 0.55 * min(near20 * 0.5, 1.0)) * lookSunSoft.y, sum = 0.0;
          int n = near3 > 0.0 ? 14 : 5; // a sharp edge needs few
          for (int i = 0; i < n; i++) { vec2 o = vogelDiskSample(i, n, turn) * wide; sum += texture(shadowMap, vec3(shadowCoord.xy + o, shadowCoord.z + (n > 5 ? dot(o, slope) - 0.04 * lookSunSoft.x : 0.0))); }
          return mix(1.0, sum / float(n), shadowIntensity);
        }
        ${at}`);
    C.shadowmap_pars_fragment = t;
  }
  // A surface turned away from the sun gets none of its light, in shadow or not: its shadow is not looked up (up to 22
  // places in the map, for about half of all walls). Leaves let light through from behind and say so (LIT_FROM_BEHIND).
  const ask = '( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]';
  if (!C.lights_fragment_begin.includes(ask)) console.warn('look: three.js words its sun loop otherwise now, shadows are looked up everywhere');
  else C.lights_fragment_begin = C.lights_fragment_begin.replace(ask, '( directLight.visible && receiveShadow && SUN_REACHES( geometryNormal, directLight.direction ) ) ? getShadow( directionalShadowMap[ i ]')
    .replace(/^/, '#if defined( LAMBERT ) && ! defined( LIT_FROM_BEHIND )\n#define SUN_REACHES( n, l ) ( dot( n, l ) > 0.0 )\n#else\n#define SUN_REACHES( n, l ) true\n#endif\n');
}
/** light: the key light with its shadow box; on: this preset has the soft edges. */
export function softSun(light, on) {
  const c = light.shadow.camera;
  const v = lookUniforms.lookSunSoft.value; v.x = 1 / (c.far - c.near); v.y = on ? 1 / (c.right - c.left) : 0;
}

const LEVEL = { low: 0, medium: 1 };
export function setLookQuality(preset) { lookUniforms.lookState.value.y = LEVEL[preset] ?? 2; }

// ---- the tone of the finished picture ----------------------------------------------------------------
const EXPOSURE = { day: 0.8, night: 1.25 };
/** What src/picture.js lays over the frame. lookFinish: x bloom, y air, z film (grade, vignette, grain), w seconds. */
export const finishUniforms = {
  lookBloom: { value: null }, lookAir: { value: null }, lookAirDepth: { value: null }, lookDepthK: { value: new THREE.Vector2() },
  lookFinish: { value: new THREE.Vector4() },
};
export const toneUniforms = { lookExposure: { value: EXPOSURE.day }, ...finishUniforms };
export const TONE_GLSL = /* glsl */ `
uniform float lookExposure;
uniform sampler2D lookBloom, lookAir;
uniform highp sampler2D lookAirDepth;
uniform vec2 lookDepthK;
uniform vec4 lookFinish;
/** The air and the spread light over a colour of the frame (uv: across the picture), before the film curve. */
vec3 lookOver(vec3 c, vec2 uv) {
  if (lookFinish.y > 0.5) { // half size: of the four neighbours, those at this pixel's own distance
    ivec2 last = textureSize(lookAirDepth, 0) - 1, p = min(ivec2(uv * vec2(last + 1)), last), h = textureSize(lookAir, 0) - 1;
    float n = lookDepthK.x - lookDepthK.y * texelFetch(lookAirDepth, p, 0).r;
    ivec2 a = min(p / 2, h), b = min(a + (p & 1), h); vec4 s = vec4(0.0); float sum = 0.0;
    for (int i = 0; i < 4; i++) {
      ivec2 q = ivec2((i & 1) == 0 ? a.x : b.x, i < 2 ? a.y : b.y);
      float m = lookDepthK.x - lookDepthK.y * texelFetch(lookAirDepth, min(q * 2, last), 0).r, w = 1.0 / (abs(m - n) / (n + 0.0002) + 0.02);
      s += texelFetch(lookAir, q, 0) * w; sum += w;
    }
    s /= sum; c = c * s.a + s.rgb;
  }
  if (lookFinish.x > 0.0) c += texture2D(lookBloom, uv).rgb * lookFinish.x;
  return c;
}
/** After the film curve: shadows a breath cooler and lights warmer, corners darker, the grain of film. */
vec3 lookFilm(vec3 c, vec2 uv) {
  if (lookFinish.z < 0.5) return c;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(mix(vec3(l), c, 1.0 + 0.16 * lookFinish.z), 0.0);                                      // colours a little fuller
  c *= mix(vec3(0.95, 1.0, 1.07), vec3(1.02, 1.0, 0.985), smoothstep(0.02, 0.5, l));
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);                                                    // shadows deeper, lights clearer
  vec2 q = (uv - 0.5) * vec2(1.0, 0.86); c *= 1.0 - 0.20 * smoothstep(0.16, 0.62, dot(q, q) * 1.55);
  float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 17.0 * floor(lookFinish.w * 24.0), vec2(0.06711056, 0.00583715)))) - 0.5;
  return max(c * (1.0 + g * 0.035 * (1.0 - l)), 0.0);
}
/** A gentle film curve: soft toe and shoulder; bright colours pale instead of clipping. */
vec3 lookTone(vec3 c) {
  c = max(c, 0.0) * lookExposure;
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 0.77); // the curve deepens every colour: this takes it back
  return clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
}
`;
/** Lays the tone over a MeshBasicMaterial that shows the finished frame (src/main.js, without ambient occlusion). */
export function toneBlit(material) {
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, toneUniforms);
    for (const at of ['#include <common>', '#include <colorspace_fragment>']) if (!sh.fragmentShader.includes(at)) throw new Error(`look: ${at} is gone from three.js`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', () => `#include <common>\n${TONE_GLSL}`)
      .replace('#include <colorspace_fragment>', () => 'gl_FragColor.rgb = lookFilm(lookTone(lookOver(gl_FragColor.rgb, vMapUv)), vMapUv);\n#include <colorspace_fragment>');
  };
}

const smooth = THREE.MathUtils.smoothstep;
export function updateLook(clock) {
  const s = lookUniforms.lookState.value, d = clock.sunDir, e = clock.sunElevation * 180 / Math.PI;
  s.x = clock.night;
  s.z = smooth(e, -2, 12);
  const flat = Math.hypot(d.x, d.z) || 1;
  lookUniforms.lookSun.value.set(d.x / flat, d.y, d.z / flat, s.z * smooth(70 - e, 0, 40));
  toneUniforms.lookExposure.value = EXPOSURE.day + (EXPOSURE.night - EXPOSURE.day) * smooth(-e, -6, 10);
}

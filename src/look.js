// The look of the whole picture: the film tone of the finished frame, and the data every lit thing shares.
// Everything is worked out in code; no picture is loaded.
//
//   toneUniforms, TONE_GLSL, toneBlit()   the last step of a frame: src/ambient-occlusion.js, or main.js's plain upscale
//   AIR_GLSL                              how air loses and scatters light: src/picture.js and the thin air of medium
//   lookUniforms                          textures and numbers shared by the ground, the kerbs and the close parts
//   LAMP_GLSL                             the light of the street's lamps on everything lit, at night
//   updateLook(clock)                     once a frame, from src/daynight.js
import * as THREE from 'three';
import { levelOf } from './shader-level.js'; // (first: no material may be made before it)
import { MARKS_TILE } from './look-grain.js';

/** A uniform's value that stays ONE object in every material (three.js clones a shader's uniforms). */
const shared = (value) => { value.clone = () => value; return value; };
const blank = (r, g, b, a) => { const t = shared(new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1)); t.needsUpdate = true; return t; };

/** x night 0..1, y level (0 low, 1 medium, 2 high and ultra), z sun height 0..1, w free. */
export const lookUniforms = {
  lookState: { value: shared(new THREE.Vector4(0, 2, 1, 0)) },
  lookGrain: { value: blank(128, 128, 128, 128) },           // src/look-grain.js
  lookMarks: { value: blank(255, 255, 128, 128) },
  lookRelief: { value: (() => { const t = shared(new THREE.DataArrayTexture(new Uint8Array([128, 128, 128, 128]), 1, 1, 1)); t.needsUpdate = true; return t; })() }, // src/look-grain.js: growRelief(), high and ultra
  lookPaint: { value: blank(0, 0, 0, 0) },                   // src/street-paint.js: the signs on the road
  lookField: { value: blank(255, 255, 0, 0) },               // src/look-fields.js: r metres to the kerb line, below 0 on the road; g to a wall
  lookLamps: { value: blank(0, 0, 0, 0) },                   // src/look-fields.js: light of the lamps on the ground; a: when they come on
  lookBox: { value: shared(new THREE.Vector4(0, 0, 1e-6, 1e-6)) }, // west and north edge, 1 / width, 1 / depth of the maps
  lookDeck: { value: blank(0, 0, 0, 0) },                    // src/look-fields.js: r height of a bridge deck there, a share of DECK_MAX; g how low the ground lies (src/land.js), of DECK_LOW
  lookSun: { value: shared(new THREE.Vector4(0, 1, 0, 1)) }, // level direction to the sun (x, z), y its height, w strength of relief
  lookSunSoft: { value: shared(new THREE.Vector4()) },       // softSun(): share of the shadow map's depth in a metre, share of its width in a metre, level
  lookWet: { value: 0 },                                     // src/weather.js: 0 dry .. 1 just after rain
  lookFog: { value: 0 },                                     // src/weather.js: 0 clear .. 1 a thick morning mist
  lookLow: { value: blank(0, 0, 0, 0) },                     // src/weather.js: where mist gathers near the ground (river, railway cut, lawns), a share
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
export const DECK_CELL = 2;       // m of one of its pixels. The box of the maps (lookBox) is that of lookField, 1.5 m a pixel: a little shorter, so whoever reads pixels counts them by this
export const DECK_LOW = 8;        // m: and its green's, downwards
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
  float deck = dot(textureLod(lookDeck, lookAt(p.xz), 0.0).rg, vec2(${DECK_MAX.toFixed(1)}, -${DECK_LOW.toFixed(1)})), over = p.y - deck;       // on a bridge its lamps stand on it, and light nothing below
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
// lets light in at the foot of a wall. Where the sun only strokes a wall (less than 7 degrees) its depth changes too fast
// to be known: the little light it has fades out there, or it would be striped.
// The cheap form (medium): three places are asked once, about what is 8 m nearer to the sun, and the edge has 8 samples
// where something is, 4 in the open.
// It is part of three.js's own shadow lookup; a material without the uniform (value 0) keeps the plain one.
{
  const C = THREE.ShaderChunk, at = 'vec2 texelSize = vec2( 1.0 ) / shadowMapSize;', head = 'float getShadow( sampler2DShadow shadowMap,', first = 'shadowCoord.xyz /= shadowCoord.w;';
  let t = C.shadowmap_pars_fragment;
  if (![at, head, first].every((x) => t.includes(x)) || t.indexOf(first) < t.indexOf(head)) console.warn('look: three.js has another shadow lookup now, the edges stay as they are');
  else {
    t = t.replace(head, `uniform vec4 lookSunSoft;\n\t\t${head}`).replace(first, /* glsl */ `${first}
        #if LOOK_LEVEL > 0
        vec3 sx = dFdx(shadowCoord.xyz), sy = dFdy(shadowCoord.xyz); float det = sx.x * sy.y - sx.y * sy.x;
        vec2 slope = vec2(sy.y * sx.z - sx.y * sy.z, sx.x * sy.z - sy.x * sx.z) / (abs(det) < 1e-14 ? 1e-14 : det);
        #endif`).replace(at, /* glsl */ `
        #if LOOK_LEVEL > 0
        if (lookSunSoft.y > 0.0) {
          float steep = min(1.0, 8.0 * lookSunSoft.x / (lookSunSoft.y * max(length(slope), 1e-9))); slope *= steep;
          float slack = length(slope) / shadowMapSize.x; // a texel holds one depth: that much is lost across it
          float turn = interleavedGradientNoise(gl_FragCoord.xy) * PI2, near3 = 0.0, near20 = 0.0; const bool fine = LOOK_LEVEL > 1;
          for (int i = 0; i < 4; i++) {
            vec2 o = vogelDiskSample(i, 4, turn) * lookSunSoft.y * (fine ? 0.9 : 0.6); vec3 q = vec3(shadowCoord.xy + o, shadowCoord.z + dot(o, slope));
            if (fine) { near3 += 1.0 - texture(shadowMap, q - vec3(0.0, 0.0, 3.0 * lookSunSoft.x)); near20 += 1.0 - texture(shadowMap, q - vec3(0.0, 0.0, 20.0 * lookSunSoft.x)); }
            else if (i < 3) near3 += 1.0 - texture(shadowMap, q - vec3(0.0, 0.0, 8.0 * lookSunSoft.x));
          }
          float wide = shadowRadius / shadowMapSize.x + (fine ? 0.13 * min(near3 * 0.5, 1.0) + 0.55 * min(near20 * 0.5, 1.0) : 0.24 * min(near3 * 0.6, 1.0)) * lookSunSoft.y, sum = 0.0;
          int n = fine ? (near3 > 0.0 ? 14 : 5) : near3 > 0.0 ? 8 : 4; // a sharp edge needs few
          for (int i = 0; i < (fine ? 14 : 8); i++) {
            if (i >= n) break;
            vec2 o = vogelDiskSample(i, n, turn) * wide; sum += texture(shadowMap, vec3(shadowCoord.xy + o, shadowCoord.z + dot(o, slope) - slack - (n > 5 ? 0.04 * lookSunSoft.x : 0.0)));
          }
          return mix(1.0, sum / float(n) * smoothstep(0.3, 1.0, steep), shadowIntensity);
        }
        #endif
        ${at}`);
    C.shadowmap_pars_fragment = t;
  }
}
/** light: the key light with its shadow box; level: 0 plain edges, 1 soft ones the cheap way, 2 soft ones. */
export function softSun(light, level) {
  const c = light.shadow.camera;
  const v = lookUniforms.lookSunSoft.value; v.x = 1 / (c.far - c.near); v.y = level ? 1 / (c.right - c.left) : 0; v.z = Number(level) || 0;
}

/** What works by number follows at once; the shaders' own constant (src/shader-level.js) is changed by who calls this. */
export function setLookQuality(preset) { lookUniforms.lookState.value.y = levelOf(preset); }

// ---- the tone of the finished picture ----------------------------------------------------------------
export const EXPOSURE = { day: 0.8, night: 1.25 };
/** What src/picture.js lays over the frame. lookFinish: x bloom, y air (0 none, 1 its own half-size picture, 2 worked out here), z film (grade, corners, grain), w bloom in full mist. */
export const finishUniforms = {
  lookBloom: { value: null }, lookAir: { value: null }, lookAirDepth: { value: null }, lookDepthK: { value: new THREE.Vector2() },
  lookFinish: { value: new THREE.Vector4() }, lookGrainAt: { value: new THREE.Vector2() },
  lookCool: { value: new THREE.Vector3(1, 1, 1) }, lookWarm: { value: new THREE.Vector3(1, 1, 1) }, // what the dark and the light parts are multiplied by: updateLook()
  // the thin air of medium
  lookRays: { value: new THREE.Matrix3() }, lookEye: { value: new THREE.Vector3() }, lookSunTo: { value: new THREE.Vector3(0, 1, 0) }, lookSunLight: { value: new THREE.Color() }, lookFogC: { value: new THREE.Color() },
  lookHaze: { value: new THREE.Vector4() }, lookLow: lookUniforms.lookLow, lookBox: lookUniforms.lookBox,
  // the lens: x and y blur (pixels) of what is very near and very far, 0 none; the texel holds 1 / distance of what the eye rests on
  lookLens: { value: new THREE.Vector2() }, lookFocus: { value: null },
};
export const toneUniforms = { lookExposure: { value: EXPOSURE.day }, ...finishUniforms };

export const AIR_HEIGHT = 34;    // m: the haze is e times thinner this much higher
export const LOW_HEIGHT = 2.8;   // m: and so the mist over the water
/** airMean(a, b, h): the mean of exp(-y / h) on a straight way from height a to height b. airPhase(mu): the sun's light that air sends on, mu the cosine to the sun. */
export const AIR_GLSL = /* glsl */ `
float airMean(float a, float b, float h) { a = max(a, 0.0) / h; b = max(b, 0.0) / h; float d = b - a; return abs(d) < 0.02 ? exp(-0.5 * (a + b)) : (exp(-a) - exp(-b)) / d; }
float airPhase(float mu) { float m = max(mu, 0.0), m2 = m * m; return 0.06 + 0.10 * m2 * m + 0.17 * m2 * m2 * m2 + 0.75 * exp(38.0 * (mu - 1.0)); }
`;
export const TONE_GLSL = /* glsl */ `
uniform float lookExposure;
uniform sampler2D lookBloom, lookAir, lookLow, lookFocus;
uniform highp sampler2D lookAirDepth;
uniform vec2 lookDepthK, lookGrainAt, lookLens;
uniform vec4 lookFinish, lookHaze, lookBox;
uniform mat3 lookRays;
uniform vec3 lookEye, lookSunTo, lookSunLight, lookFogC, lookCool, lookWarm;
${AIR_GLSL}
/** Haze and low mist without a pass of its own (medium): how much light a straight way loses is known, no sample is taken but two of the map of the mist. */
vec4 lookThin(vec2 uv) {
  ivec2 last = textureSize(lookAirDepth, 0) - 1;
  float d = texelFetch(lookAirDepth, min(ivec2(uv * vec2(last + 1)), last), 0).r;
  vec3 ray = lookRays * vec3(uv * 2.0 - 1.0, 1.0);
  float slant = length(ray); ray /= slant;
  bool sky = d >= 0.99999;
  float far = sky ? 1400.0 : slant / (lookDepthK.x - lookDepthK.y * d), y = lookEye.y + ray.y * far;
  float loss = ((sky ? 0.0 : lookHaze.x) + lookHaze.y) * airMean(lookEye.y, y, ${AIR_HEIGHT.toFixed(1)});
  if (lookHaze.z > 0.0) {
    vec2 a = (lookEye.xz - lookBox.xy) * lookBox.zw, b = ray.xz * min(far, 700.0) * lookBox.zw;
    loss += lookHaze.z * 0.5 * min(1.0, 0.1 + far / 140.0) * (textureLod(lookLow, a + b * 0.3, 0.0).r + textureLod(lookLow, a + b * 0.95, 0.0).r) * airMean(lookEye.y + 1.0, y + 1.0, ${LOW_HEIGHT.toFixed(1)});
  }
  float seen = exp(-loss * far);
  return vec4((lookSunLight * (min(airPhase(dot(ray, lookSunTo)), 0.5) * lookHaze.w) + lookFogC * (0.4 + 0.6 * lookHaze.w)) * (1.0 - seen), seen);
}
/** The air and the spread light over a colour of the frame (uv: across the picture), before the film curve. */
vec3 lookOver(vec3 c, vec2 uv) {
  vec4 s = vec4(0.0, 0.0, 0.0, 1.0);
  if (lookFinish.y > 1.5) s = lookThin(uv);
  else if (lookFinish.y > 0.5) { // half size: of the four neighbours, those at this pixel's own distance
    ivec2 last = textureSize(lookAirDepth, 0) - 1, p = min(ivec2(uv * vec2(last + 1)), last), h = textureSize(lookAir, 0) - 1;
    float n = lookDepthK.x - lookDepthK.y * texelFetch(lookAirDepth, p, 0).r;
    ivec2 a = min(p / 2, h), b = min(a + (p & 1), h); float sum = 0.0; s = vec4(0.0);
    for (int i = 0; i < 4; i++) {
      ivec2 q = ivec2((i & 1) == 0 ? a.x : b.x, i < 2 ? a.y : b.y);
      float m = lookDepthK.x - lookDepthK.y * texelFetch(lookAirDepth, min(q * 2, last), 0).r, w = 1.0 / (abs(m - n) / (n + 0.0002) + 0.02);
      s += texelFetch(lookAir, q, 0) * w; sum += w;
    }
    s /= sum;
  }
  c = c * s.a + s.rgb;
  // light spreads farther in mist: signs, signals and windows bleed into it as much as it hides
  if (lookFinish.x > 0.0) c += texture2D(lookBloom, uv).rgb * (lookFinish.x + lookFinish.w * (1.0 - s.a));
  return c;
}
/** The lens: what is very near, or very far while the eye rests on something near, is a little soft. Never the middle of the picture. */
vec3 lookSoften(sampler2D map, vec3 c, vec2 uv) {
  if (lookLens.x <= 0.0) return c;
  ivec2 last = textureSize(lookAirDepth, 0) - 1; vec2 size = vec2(last + 1);
  float d = texelFetch(lookAirDepth, min(ivec2(uv * size), last), 0).r, n = lookDepthK.x - lookDepthK.y * d, eye = texelFetch(lookFocus, ivec2(0), 0).r;
  if (d >= 0.99999) return c;
  float near = smoothstep(0.7, 2.2, n) * (1.0 - smoothstep(0.35, 0.9, eye)), far = (1.0 - smoothstep(0.0016, 0.005, n)) * smoothstep(0.008, 0.022, eye);
  vec2 q = uv - 0.5; float r = max(near * lookLens.x, far * lookLens.y) * smoothstep(0.012, 0.09, dot(q, q));
  if (r < 0.4) return c;
  float turn = 6.2831853 * fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))), sum = 1.0;
  for (int i = 0; i < 8; i++) {
    float a = turn + float(i) * 2.399963; vec2 at = uv + vec2(cos(a), sin(a)) * (r * sqrt((float(i) + 0.5) / 8.0)) / size;
    float m = lookDepthK.x - lookDepthK.y * texelFetch(lookAirDepth, clamp(ivec2(at * size), ivec2(0), last), 0).r, w = m < n * 1.5 + 0.0005 ? 1.0 : 0.0; // what stands in front stays out of it
    c += min(texture2D(map, at).rgb, vec3(12.0)) * w; sum += w;
  }
  return c / sum;
}
float lookSpeck(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
/** After the film curve: dark parts a breath cooler and light ones warmer (by the hour), corners darker, the grain of film. */
vec3 lookFilm(vec3 c, vec2 uv) {
  if (lookFinish.z < 0.5) return c;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(mix(vec3(l), c, 1.0 + 0.16 * lookFinish.z), 0.0);                                      // colours a little fuller
  c *= mix(mix(lookCool, lookWarm, smoothstep(0.02, 0.5, l)), vec3(1.0), smoothstep(0.8, 1.0, l)); // (white stays white)
  c = min(c, 1.0); c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);                                    // shadows deeper, lights clearer
  vec2 q = (uv - 0.5) * vec2(1.0, 0.86); c *= 1.0 - 0.20 * smoothstep(0.16, 0.62, dot(q, q) * 1.55);
  // Another speck at every pixel and every picture of the film (24 a second): it lives, but nothing in it travels.
  float g = lookSpeck(gl_FragCoord.xy + lookGrainAt) + lookSpeck(gl_FragCoord.xy + lookGrainAt.yx + 71.7) - 1.0;
  return max(c * (1.0 + g * 0.026 * (1.0 - l)), 0.0);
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
      .replace('#include <colorspace_fragment>', () => 'gl_FragColor.rgb = lookFilm(lookTone(lookOver(lookSoften(map, gl_FragColor.rgb, vMapUv), vMapUv)), vMapUv);\n#include <colorspace_fragment>');
  };
}

const smooth = THREE.MathUtils.smoothstep;
// the split of the film by the hour: [dark parts, light parts]
const SPLIT = { noon: [[0.97, 1, 1.045], [1.012, 1, 0.99]], low: [[0.945, 0.99, 1.085], [1.045, 1, 0.945]], night: [[0.935, 0.995, 1.085], [1.035, 1, 0.955]] };
function split(out, i, low, night) { const { noon: a, low: b, night: c } = SPLIT, at = (k) => { const x = a[i][k] + (b[i][k] - a[i][k]) * low; return x + (c[i][k] - x) * night; }; out.set(at(0), at(1), at(2)); }
export function updateLook(clock) {
  const s = lookUniforms.lookState.value, d = clock.sunDir, e = clock.sunElevation * 180 / Math.PI;
  s.x = clock.night;
  s.z = smooth(e, -2, 12);
  const flat = Math.hypot(d.x, d.z) || 1;
  lookUniforms.lookSun.value.set(d.x / flat, d.y, d.z / flat, s.z * smooth(70 - e, 0, 40));
  const low = smooth(e, -7, 2) * (1 - smooth(e, 9, 26));
  split(toneUniforms.lookCool.value, 0, low, clock.night); split(toneUniforms.lookWarm.value, 1, low, clock.night);
  toneUniforms.lookExposure.value = EXPOSURE.day + (EXPOSURE.night - EXPOSURE.day) * smooth(-e, -6, 10);
}

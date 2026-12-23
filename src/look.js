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
};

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
  const { lookLamps, lookDeck, lookBox, lookState } = lookUniforms;
  Object.assign(THREE.ShaderLib.lambert.uniforms, { lookLamps, lookDeck, lookBox, lookState });
  const C = THREE.ShaderChunk;
  C.lights_lambert_pars_fragment += LAMP_GLSL;
  C.lights_fragment_end += /* glsl */ `
#if defined(LAMBERT) && !defined(NO_LAMP_MAP)
  if (lookState.x > 0.05) reflectedLight.directDiffuse += diffuseColor.rgb * RECIPROCAL_PI
    * lookLampLight(cameraPosition + lookFromEye(vViewPosition), normalize((vec4(normal, 0.0) * viewMatrix).xyz));
#endif
`;
}

const LEVEL = { low: 0, medium: 1 };
export function setLookQuality(preset) { lookUniforms.lookState.value.y = LEVEL[preset] ?? 2; }

// ---- the tone of the finished picture ----------------------------------------------------------------
const EXPOSURE = { day: 0.8, night: 1.25 };
export const toneUniforms = { lookExposure: { value: EXPOSURE.day } };
export const TONE_GLSL = /* glsl */ `
uniform float lookExposure;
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
      .replace('#include <colorspace_fragment>', () => 'gl_FragColor.rgb = lookTone(gl_FragColor.rgb);\n#include <colorspace_fragment>');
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

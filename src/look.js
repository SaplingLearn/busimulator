// The look test (branch realism/look-test only, docs/streets/look-test/README.md): the same campus in
// three looks. ?look=now   the game as it is (this file then changes nothing)
//              ?look=made  surfaces, sky and light worked out in code, no photographs
//              ?look=photo the same with a small set of CC0 photographs (public/look, CREDITS.md)
//
// What is here: the switch; the light on every lit thing (sky light from the sky picture, lamps at
// night, shade between buildings, softer shadow edges), haze, the film tone, gloss for cars. The
// ground is in src/street-surface.js, the sky in src/look-sky.js, the walls in src/building-surface.js.
import * as THREE from 'three';

let asked = null, search = '';
try { search = globalThis.location?.search ?? ''; asked = new URLSearchParams(search).get('look'); } catch { /* node */ }
export const LOOK = asked === 'made' || asked === 'photo' ? asked : 'now';
export const FANCY = LOOK !== 'now';
export const PHOTO = LOOK === 'photo';

/** Layers of the material arrays: the same places in both looks. */
export const LAYERS = ['asphalt_worn', 'asphalt', 'concrete', 'granite', 'grass', 'brick', 'brick_old', 'limestone', 'brownstone', 'bark', 'slate', 'metal', 'leaves'];
export const LAYER = Object.freeze(Object.fromEntries(LAYERS.map((n, i) => [n, i])));

const black = () => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; };
/** Shared by every patched material. */
export const lookUniforms = {
  lookC: { value: null }, lookN: { value: null },            // material arrays: colour over its average x 0.4; normal xy + roughness
  lookNoise: { value: null },                                // the walls' own tiling grain (building-surface.js)
  lookCrack: { value: null },                                // r: distance to the nearest crack, g: fine net, b: slow blotches
  lookField: { value: black() },                             // r: metres to the carriageway (inside < 0), g: metres to a building
  lookLamps: { value: black() },                             // light of all lamps on the ground, square root / lookLampMax
  lookBox: { value: new THREE.Vector4(0, 0, 1, 1) },         // west, north edge, 1 / width, 1 / depth of both
  lookNight: { value: 0 },
  lookSkyA: { value: black() }, lookSkyB: { value: black() }, // upper half of the sky, equirectangular
  lookSkyMix: { value: new THREE.Vector4(1, 0, 0, 1) },      // gain of A, gain of B, share of the plain night sky, range (photo: decode)
  lookSkyTurn: { value: new THREE.Vector2(0, 0) },
  lookSunDir: { value: new THREE.Vector3(0, 1, 0) },
};
export const LAMP_MAX = 4;

export const LOOK_GLSL = /* glsl */ `
#ifndef LOOK_PARS
#define LOOK_PARS
uniform highp sampler2DArray lookC;
uniform highp sampler2DArray lookN;
uniform sampler2D lookNoise;
uniform sampler2D lookField;
uniform sampler2D lookLamps;
uniform vec4 lookBox;
uniform float lookNight;
uniform sampler2D lookSkyA;
uniform sampler2D lookSkyB;
uniform vec4 lookSkyMix;
uniform vec2 lookSkyTurn;
uniform vec3 lookSunDir;

vec3 lookSkyTex(sampler2D t, vec3 d, float turn, float lod) {
  vec2 uv = vec2(atan(d.x, -d.z) * 0.15915494 + turn, asin(clamp(d.y, 0.0, 1.0)) * 0.63661977);
  uv.y = clamp(uv.y, exp2(lod) / 1024.0, 1.0 - exp2(lod) / 2048.0);
  vec3 c = textureLod(t, uv, lod).rgb;
  return lookSkyMix.w > 1.5 ? pow(c, vec3(2.2)) * lookSkyMix.w : c;
}
/** Radiance of the sky in direction d (world), blurred by lod. */
vec3 lookSky(vec3 d, float lod) {
  vec3 c = vec3(0.0);
  if (lookSkyMix.x > 0.001) c += lookSkyTex(lookSkyA, d, lookSkyTurn.x, lod) * lookSkyMix.x;
  if (lookSkyMix.y > 0.001) c += lookSkyTex(lookSkyB, d, lookSkyTurn.y, lod) * lookSkyMix.y;
  return c;
}
vec2 lookAt(vec3 p) { return (p.xz - lookBox.xy) * lookBox.zw; }
/** Light of the street and path lamps at p on a surface facing n (world). */
vec3 lookLampLight(vec3 p, vec3 n) {
  vec3 c = texture2D(lookLamps, lookAt(p + n * 1.6)).rgb;
  float h = max(p.y, 0.0);
  return c * c * ${LAMP_MAX.toFixed(1)} * lookNight * (n.y > 0.0 ? 0.5 + 0.5 * n.y : 0.5 + 0.35 * n.y) * (1.0 - smoothstep(4.0, 11.0, h));
}
/** Share of the sky a place between buildings still sees. */
float lookOpen(vec3 p, vec3 n) {
  float d = texture2D(lookField, lookAt(p + n * 1.2)).g;
  float low = 1.0 - smoothstep(0.0, 16.0, p.y);
  return 1.0 - low * (n.y > 0.5 ? 0.34 * exp(-d * 0.24) : 0.2);
}
float lookGgx(vec3 n, vec3 v, vec3 l, float rough, float f0) {
  vec3 h = normalize(v + l);
  float a = rough * rough, a2 = a * a, nh = max(dot(n, h), 0.0), nv = max(dot(n, v), 0.02), nl = max(dot(n, l), 0.0);
  float q = nh * nh * (a2 - 1.0) + 1.0, k = (rough + 1.0) * (rough + 1.0) * 0.125;
  float g = 1.0 / ((nv * (1.0 - k) + k) * (nl * (1.0 - k) + k)); // over 4 nv nl already
  float f = f0 + (1.0 - f0) * pow(1.0 - max(dot(h, v), 0.0), 5.0);
  return a2 / (3.14159 * q * q) * g * f * 0.25;
}
/** One material: rgb = colour over its average, slope = tilt of the surface (along uv), rough. */
vec3 lookMat(int layer, vec2 uv, vec2 dx, vec2 dy, out vec2 slope, out float rough) {
  vec3 c = textureGrad(lookC, vec3(uv, float(layer)), dx, dy).rgb * 2.5;
  vec3 n = textureGrad(lookN, vec3(uv, float(layer)), dx, dy).rgb;
  slope = (n.xy * 2.0 - 1.0) / 0.9;
  rough = n.b;
  return c;
}
/** The same, laid at another place wherever a slow noise says so: no tile shows from afar. */
vec3 lookSpread(int layer, vec2 p, vec2 dx, vec2 dy, float tile, out vec2 slope, out float rough) {
  float k = textureLod(lookNoise, p / 41.0, 1.0).g * 9.0, i = floor(k), f = smoothstep(0.35, 0.65, k - i);
  vec2 s2; float r2;
  vec3 a = lookMat(layer, p / tile + fract(vec2(i * 0.731, i * 0.417)), dx / tile, dy / tile, slope, rough);
  if (f < 0.003) return a;
  vec3 b = lookMat(layer, p / tile + fract(vec2((i + 1.0) * 0.731, (i + 1.0) * 0.417)), dx / tile, dy / tile, s2, r2);
  slope = mix(slope, s2, f); rough = mix(rough, r2, f);
  return mix(a, b, f);
}
float lookRough = 0.9;   // set by a material that knows better
float lookF0 = 0.0;      // 0: no shine at all
float lookClear = 0.0;   // how much of the sky a lacquer mirrors
#endif
`;

export const TONE_GLSL = /* glsl */ `
uniform float lookExposure;
/** A gentle film curve: a soft toe and shoulder, and bright colours that pale instead of clipping. */
vec3 lookTone(vec3 c) {
  c *= lookExposure;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(mix(vec3(l), c, 0.9), 0.0);
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  return clamp(c, 0.0, 1.0);
}
`;
export const toneUniforms = { lookExposure: { value: 1 } };

const swap = (chunk, from, to) => {
  const s = THREE.ShaderChunk[chunk];
  if (!s.includes(from)) throw new Error(`look: ${chunk} has changed in three.js`);
  THREE.ShaderChunk[chunk] = s.replace(from, () => to);
};
if (FANCY) {
  // twelve taps in place of five: the wider, softer shadow edge would show its grain with five
  const s = THREE.ShaderChunk.shadowmap_pars_fragment, a = s.indexOf('shadow = (\n'), b = s.indexOf(') * 0.2;', a);
  if (a < 0 || b < 0) throw new Error('look: the shadow filter has changed in three.js');
  swap('shadowmap_pars_fragment', s.slice(a, b + 8), `shadow = 0.0;
        for (int i = 0; i < 12; i++) shadow += texture(shadowMap, vec3(shadowCoord.xy + vogelDiskSample(i, 12, phi) * radius, shadowCoord.z));
        shadow /= 12.0;`);
  THREE.ShaderChunk.lights_lambert_pars_fragment += LOOK_GLSL;
  THREE.ShaderChunk.lights_fragment_end += /* glsl */ `
#ifdef LAMBERT
  {
    vec3 lookP = cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz;
    vec3 lookW = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
    reflectedLight.indirectDiffuse *= lookOpen(lookP, lookW);
    #if NUM_DIR_LIGHTS > 0
    if (lookF0 > 0.0) {
      vec3 sun = reflectedLight.directDiffuse * PI / max(diffuseColor.rgb, vec3(1e-3));
      totalEmissiveRadiance += sun * min(lookGgx(normal, normalize(vViewPosition), directionalLights[0].direction, lookRough, lookF0), 12.0);
    }
    #endif
    if (lookClear > 0.0) {
      vec3 v = normalize(lookP - cameraPosition), r = reflect(v, lookW);
      float f = 0.04 + 0.96 * pow(1.0 - max(-dot(v, lookW), 0.0), 5.0);
      vec3 sky = r.y > -0.02 ? lookSky(vec3(r.x, max(r.y, 0.01), r.z), 3.5) : vec3(0.0);
      // houses across the street stand in front of the low sky
      sky = mix(irradiance * 0.05, sky, smoothstep(0.08, 0.45, r.y));
      totalEmissiveRadiance += sky * f * lookClear;
    }
    if (lookNight > 0.0) reflectedLight.directDiffuse += diffuseColor.rgb * RECIPROCAL_PI * lookLampLight(lookP, lookW);
  }
#endif
`;
}

/** Give every lit material in the scene the shared uniforms. Call it once they all exist. */
export function applyLook(scene) {
  if (!FANCY) return;
  const seen = new Set();
  scene.traverse((o) => {
    for (const m of [o.material].flat()) {
      if (!m || seen.has(m)) continue;
      seen.add(m);
      if (!m.isMeshLambertMaterial) continue;
      const before = m.onBeforeCompile, key = m.customProgramCacheKey();
      const extra = m.userData.look ?? (/trees/.test(o.name) ? 'tree' : m.userData.uniforms?.uBlink ? 'car' : '');
      m.onBeforeCompile = function (sh, r) {
        before.call(this, sh, r);
        Object.assign(sh.uniforms, lookUniforms);
        const add = EXTRA[extra];
        if (add) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', () => `#include <normal_fragment_maps>\n${add}`);
      };
      m.customProgramCacheKey = () => `${key}|look-${LOOK}-${extra}`;
    }
  });
}

const EXTRA = {
  // lacquer and glass: what is dark and grey is a window or a tyre, the rest is paint
  car: /* glsl */ `
  { float hi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)); lookClear = 1.0; lookF0 = 0.04; lookRough = 0.22 + 0.2 * step(hi, 0.03); }`,
  // crowns, trunks, shrubs, pits: told apart by their colour
  tree: /* glsl */ `
  {
    vec3 p = cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz, w = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
    vec3 a = abs(w); a = pow(a, vec3(4.0)); a /= a.x + a.y + a.z;
    vec3 c = diffuseColor.rgb;
    bool leaf = c.g > c.r * 1.12 && c.g > c.b;
    bool wood = c.r > c.b * 1.35 && !leaf;
    int layer = leaf ? ${LAYER.leaves} : wood ? ${LAYER.bark} : ${LAYER.granite};
    float tile = leaf ? 1.7 : wood ? 1.1 : 1.0;
    vec3 q = p / tile, dx = dFdx(q), dy = dFdy(q);
    vec2 s1, s2, s3; float r;
    vec3 k = lookMat(layer, q.zy, dx.zy, dy.zy, s1, r) * a.x + lookMat(layer, q.xz, dx.xz, dy.xz, s2, r) * a.y + lookMat(layer, q.xy, dx.xy, dy.xy, s3, r) * a.z;
    vec3 tilt = vec3(0.0, s1.y, s1.x) * a.x + vec3(s2.x, 0.0, s2.y) * a.y + vec3(s3.x, s3.y, 0.0) * a.z;
    if (leaf) {
      // see-through between the twigs, more so near: the crown is a few flat faces and must not look it
      float gap = texture2D(lookNoise, vec2(p.x + 0.6 * p.y, p.z - 0.7 * p.y) / 3.1).g * 0.6 + texture2D(lookNoise, vec2(p.x - 0.8 * p.y, p.z + 0.5 * p.y) / 1.3).g * 0.4;
      if (gap < 0.415) discard;
      float clump = texture2D(lookNoise, vec2(p.x + p.y * 0.7, p.z - p.y * 0.6) / 9.0).g;
      c = pow(c, vec3(1.25)) * vec3(0.34, 0.36, 0.26) * (0.3 + 1.3 * clump) * (0.35 + 1.5 * smoothstep(0.4, 0.62, gap));
      k = mix(vec3(dot(k, vec3(0.34))), k, 0.45);
      k = 0.25 + 0.75 * k * k;
      tilt *= 1.6;
    } else c *= wood ? 0.55 : 0.75;
    diffuseColor.rgb = c * k;
    normal = normalize(normal - (viewMatrix * vec4(tilt * 0.8, 0.0)).xyz);
  }`,
};

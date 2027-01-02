// The two tiling textures behind every surface of the street, grown here from random cells by the graphics
// card, once, at the start (a processor needs a second for it). No picture is involved. Each channel that
// is a tone averages 0.5, so it vanishes with distance on its own, through the mipmaps.
//
//   lookGrain  512 x 512   r asphalt: stones in a dark binder (0.75 m a tile)   g concrete: sand and clouds of tone (2.2 m)
//                          b granite: crystals (0.6 m)                          a grass: short blades, how high they reach (1 m)
//   lookMarks  512 x 512   MARKS_TILE m a tile. r metres / 0.25 to the nearest crack, g metres / 0.1 to the nearest line of a
//                          finer net, b slow blotches, a torn streaks: the high cloud of src/sky.js
//   lookRelief 1024 x 1024, four layers (22 MB of graphics memory, nothing to download), only from medium on: growRelief()
//     0 asphalt, stones of three sizes in their binder   1 concrete, the lines of the broom across the walk, pores
//     2 the face of a brick, wire-cut: drag lines, pits   (r, g slope along x and y, RELIEF_LEAN at the ends; b tone; a height)
//     3 what ages all of them: r metres / 0.04 to the nearest line of a crazed net, g metres / 0.06 to a long crack, b shreds
//       (what has flaked, frayed edges), a loose grit: stones that lie by themselves, 0 none
import * as THREE from 'three';
import { atOnce } from './baked.js';

export const MARKS_TILE = 12;
/** What the channels average before they are centred on 0.5 (measured; a change of a formula below changes them). */
export const MEAN = { stone: 0.33, concrete: 0, crystal: 0.1, grass: 0.3 };

/** Metres of ground one tile of each layer covers; the slope its first two channels end at; what its tone averages (measured: dev/street.html). */
export const RELIEF_TILE = [1.28, 1.28, 0.64, 5.12], RELIEF_LEAN = 1.2, RELIEF_MEAN = [0.411, 0.496, 0.482];
const HIGH = [0.0026, 0.0034, 0.0018]; // m: from the lowest to the highest

const COMMON = /* glsl */ `
precision highp float;
precision highp int;
varying vec2 vUv;
uvec3 mix3(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
vec3 rnd(vec2 c, vec2 k, float s) { c = mod(c, k); return vec3(mix3(uvec3(uint(c.x), uint(c.y), uint(s)))) / 4294967295.0; }
/** Smooth noise -1..1 on a lattice of k cells a tile. */
float lat(vec2 u, vec2 k, float s) {
  u *= k; vec2 i = floor(u), f = u - i; f = f * f * (3.0 - 2.0 * f);
  return 2.0 * mix(mix(rnd(i, k, s).x, rnd(i + vec2(1, 0), k, s).x, f.x), mix(rnd(i + vec2(0, 1), k, s).x, rnd(i + vec2(1, 1), k, s).x, f.x), f.y) - 1.0;
}
/** Random cells: x gap between the two nearest seeds, y a number of the nearest, z distance to the border between them; in cells. */
vec3 cells(vec2 u, float k, float s) {
  u *= k; vec2 i = floor(u); float a = 9.0, b = 9.0, id = 0.0; vec2 pa = vec2(0), pb = vec2(0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = i + vec2(x, y); vec3 r = rnd(c, vec2(k), s); vec2 p = c + r.xy - u; float d = dot(p, p);
    if (d < a) { b = a; pb = pa; a = d; pa = p; id = r.z; } else if (d < b) { b = d; pb = p; }
  }
  return vec3(sqrt(b) - sqrt(a), id, (b - a) / (2.0 * max(length(pb - pa), 1e-4)));
}
`;
const GRAIN = /* glsl */ `${COMMON}
/** Mown grass from above: how high it stands there, 0 the earth .. 1 the tips. Four rounds of blades, 2 to 5 cm long, each by itself, rooted low and
 *  rising to its tip, a little bent, with a fold along its middle; in tufts that lie more or less one way. */
float turf(vec2 u) {
  const float n = 34.0; float top = 0.1 + 0.08 * lat(u, vec2(60.0), 21.0);
  for (int l = 0; l < 4; l++) {
    vec2 q = u * n + 0.31 * float(l), i = floor(q);
    for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
      vec2 c = i + vec2(x, y); vec3 a = rnd(c, vec2(n), 30.0 + float(l)), b = rnd(c, vec2(n), 40.0 + float(l)), t = rnd(floor(mod(c, n) / 4.25), vec2(8.0), 50.0);
      float w = 6.2832 * (t.x + 0.55 * (a.z - 0.5)), len = 0.75 + 0.95 * b.x; vec2 d = vec2(cos(w), sin(w)), p = q - c - a.xy; // the tuft's way, and its own
      float s = dot(p, d) / len; if (s < 0.0 || s > 1.0) continue; float side = p.y * d.x - p.x * d.y - (b.y - 0.5) * 0.5 * s * s, wide = 0.085 * (1.0 - s * s) + 0.012;
      float on = 1.0 - smoothstep(wide * 0.75, wide * 1.15, abs(side)), h = (0.22 + 0.38 * b.z + 0.4 * s) * (0.82 + 0.18 * smoothstep(0.0, wide, side + 0.3 * wide));
      top = max(top, h * on);
    }
  }
  return top;
}
void main() {
  vec3 c = cells(vUv, 100.0, 1.0); float stone = min(1.0, c.x * 3.0) * (c.y < 0.62 ? 0.75 : 1.1) * c.y;
  c = cells(vUv, 190.0, 2.0);
  float f = lat(vUv, vec2(256.0), 3.0), k = lat(vUv, vec2(70.0), 4.0);
  float r = 0.8 * stone + 0.3 * min(1.0, c.x * 2.5) * c.y + 0.1 * f;
  float g = 0.34 * f + 0.3 * k + 0.4 * lat(vUv, vec2(9.0), 5.0) + 0.3 * lat(vUv, vec2(21.0), 6.0) + 0.24 * (rnd(gl_FragCoord.xy, vec2(512.0), 7.0).x - 0.5);
  float q = cells(vUv, 150.0, 8.0).y, b = (q < 0.17 ? -1.0 : q < 0.6 ? 0.05 : 0.55) + 0.25 * k + 0.1 * f;
  float blades = turf(vUv);
  gl_FragColor = vec4(0.5) + vec4(0.59 * (r - ${MEAN.stone}), 0.39 * (g - ${MEAN.concrete.toFixed(2)}), 0.37 * (b - ${MEAN.crystal}), 0.5 * (blades - ${MEAN.grass}));
}`;
const MARKS = /* glsl */ `${COMMON}
void main() {
  vec2 w = vUv + 0.016 * vec2(lat(vUv, vec2(14.0), 1.0), lat(vUv, vec2(14.0), 2.0)) + 0.0035 * vec2(lat(vUv, vec2(70.0), 3.0), lat(vUv, vec2(70.0), 4.0));
  float b = 0.27 * lat(vUv, vec2(6.0), 5.0) + 0.15 * lat(vUv, vec2(17.0), 6.0) + 0.075 * lat(vUv, vec2(41.0), 7.0);
  // strands of ice: noise drawn out one way, bent by a slower one
  vec2 s = vUv + vec2(0.1 * lat(vUv, vec2(7.0), 8.0), 0.12 * lat(vUv, vec2(3.0), 9.0) + 0.03 * lat(vUv, vec2(7.0), 10.0));
  float t = 0.5 * lat(s, vec2(3.0, 9.0), 11.0) + 0.31 * lat(s, vec2(6.0, 22.0), 12.0) + 0.19 * lat(s, vec2(11.0, 50.0), 13.0) + 0.12 * lat(s, vec2(23.0, 110.0), 14.0) + 0.07 * lat(s, vec2(48.0, 220.0), 15.0);
  gl_FragColor = vec4(cells(w, 4.0, 16.0).z * ${(MARKS_TILE / 4 / 0.25).toFixed(2)}, cells(w, 40.0, 17.0).z * ${(MARKS_TILE / 40 / 0.1).toFixed(2)}, 0.5 + b, 0.5 + 0.5 * t);
}`;

// height 0..1 and tone of the first three layers; the height goes out in two channels, for the slopes that RELIEF works out of it
const SHAPE = /* glsl */ `${COMMON}
uniform int layer;
/** Stones, k cells across: x how high (0 between them), y their number, 0..1; have: how many of the cells hold one. */
vec2 stones(vec2 u, float k, float s, float have) {
  vec3 c = cells(u, k, s); float n = fract(c.y * 17.31);
  return n > have ? vec2(0.0, c.y) : vec2(smoothstep(0.04, 0.6, c.x) * (0.75 + 0.25 * fract(c.y * 71.7)), c.y);
}
void main() {
  vec2 u = vUv; float h = 0.0, tone = 0.0;
  if (layer == 0) {
    vec2 a = stones(u, 84.0, 21.0, 0.5), b = stones(u + 0.37, 150.0, 22.0, 0.62), c = stones(u + 0.71, 300.0, 23.0, 0.75);
    float binder = 0.5 + 0.5 * lat(u, vec2(330.0), 24.0), low = 0.5 + 0.5 * lat(u, vec2(23.0), 25.0);
    float ha = a.x, hb = 0.8 * b.x, hc = 0.58 * c.x; h = max(max(ha, hb), max(hc, 0.16 * binder));
    vec2 top = ha >= max(hb, hc) ? a : hb >= hc ? b : c;
    float own = fract(top.y * 5.77), stone = own < 0.12 ? 0.1 : own < 0.8 ? 0.42 + 0.3 * own : 0.95; // dark ones, the many greys, a few pale
    tone = mix(0.2 + 0.12 * binder, stone, smoothstep(0.12, 0.34, h)) + 0.1 * (low - 0.5) + 0.07 * lat(u, vec2(400.0), 26.0);
    h = 0.92 * h + 0.08 * low;
  } else if (layer == 1) {
    vec2 w = u + vec2(0.004 * lat(u, vec2(7.0, 5.0), 31.0) + 0.0012 * lat(u, vec2(40.0, 9.0), 32.0), 0.0);
    float broom = 0.55 * lat(w, vec2(310.0, 9.0), 33.0) + 0.45 * lat(w, vec2(170.0, 5.0), 34.0), firm = 0.5 + 0.5 * lat(u, vec2(6.0), 35.0), sand = lat(u, vec2(420.0), 36.0);
    vec3 p = cells(u, 105.0, 37.0); float pore = p.y < 0.07 ? smoothstep(0.35, 0.75, p.x) : 0.0;
    vec3 q = cells(u, 260.0, 38.0); float speck = q.y < 0.08 ? -1.0 : q.y > 0.95 ? 0.8 : 0.0; speck *= smoothstep(0.1, 0.4, q.x);
    h = clamp(0.55 + 0.3 * broom * (0.45 + 0.55 * firm) + 0.04 * sand - 0.5 * pore, 0.0, 1.0);
    tone = 0.5 + 0.24 * broom * (0.45 + 0.55 * firm) + 0.08 * sand + 0.22 * speck - 0.3 * pore + 0.1 * lat(u, vec2(17.0), 39.0);
  } else {
    float drag = lat(u + vec2(0.0, 0.003 * lat(u, vec2(21.0), 41.0)), vec2(14.0, 190.0), 42.0), sand = lat(u, vec2(300.0), 43.0), lump = lat(u, vec2(38.0), 44.0);
    vec3 p = cells(u, 92.0, 45.0); float pit = p.y < 0.17 ? smoothstep(0.3, 0.8, p.x) : 0.0, burnt = p.y > 0.93 ? smoothstep(0.1, 0.5, p.x) : 0.0;
    h = clamp(0.6 + 0.16 * drag + 0.11 * sand + 0.14 * lump - 0.5 * pit, 0.0, 1.0);
    tone = 0.5 + 0.1 * drag + 0.12 * sand + 0.13 * lump - 0.24 * pit - 0.36 * burnt;
  }
  h = clamp(h, 0.0, 0.9999); float hi = floor(h * 255.0) / 255.0;
  gl_FragColor = vec4(hi, (h - hi) * 255.0, clamp(tone, 0.0, 1.0), 1.0);
}`;
const RELIEF = /* glsl */ `${COMMON}
uniform int layer; uniform float steep; uniform sampler2D shape;
float at(ivec2 p, ivec2 o, int n) { vec4 t = texelFetch(shape, (p + o + n) % n, 0); return t.r + t.g / 255.0; }
void main() {
  vec2 u = vUv;
  if (layer < 3) {
    ivec2 p = ivec2(gl_FragCoord.xy); int n = textureSize(shape, 0).x;
    vec2 s = vec2(at(p, ivec2(1, 0), n) - at(p, ivec2(-1, 0), n), at(p, ivec2(0, 1), n) - at(p, ivec2(0, -1), n)) * steep;
    gl_FragColor = vec4(0.5 + 0.5 * clamp(s, -1.0, 1.0), texelFetch(shape, p, 0).b, at(p, ivec2(0), n));
    return;
  }
  vec2 w = u + 0.006 * vec2(lat(u, vec2(37.0), 51.0), lat(u, vec2(37.0), 52.0)) + 0.0022 * vec2(lat(u, vec2(130.0), 53.0), lat(u, vec2(130.0), 54.0));
  float net = cells(w, 34.0, 55.0).z * ${(5.12 / 34 / 0.04).toFixed(3)}, crack = cells(w + 0.01 * vec2(lat(u, vec2(11.0), 56.0), lat(u, vec2(11.0), 57.0)), 5.0, 58.0).z * ${(5.12 / 5 / 0.06).toFixed(3)};
  float shred = 0.3 * lat(u, vec2(19.0), 59.0) + 0.3 * lat(u, vec2(53.0), 60.0) + 0.26 * lat(u, vec2(131.0), 61.0) + 0.24 * lat(u, vec2(310.0), 62.0);
  vec3 g = cells(u, 330.0, 63.0); float grit = g.y < 0.3 ? smoothstep(0.15, 0.5, g.x) * (0.55 + 1.5 * g.y) : 0.0;
  gl_FragColor = vec4(net, crack, 0.5 + 0.5 * shred, grit);
}`;

/** @returns the texture with the relief, drawn when this returns. */
export const growRelief = (...o) => atOnce(growReliefSteps(...o));
/** The same in steps: a bare yield where a picture may pass, and a material where it is better to wait until the driver has it (gently() in src/first-draw.js). */
export function* growReliefSteps(renderer, n = 1024) {
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), before = renderer.getRenderTarget();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
  const make = (fragmentShader) => new THREE.ShaderMaterial({ uniforms: { layer: { value: 0 }, steep: { value: 1 }, shape: { value: null } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false });
  const shape = make(SHAPE), relief = make(RELIEF), plain = { depthBuffer: false, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
  const heights = new THREE.WebGLRenderTarget(n, n, plain);
  const rt = new THREE.WebGLArrayRenderTarget(n, n, 4, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: Math.min(4, renderer.capabilities.getMaxAnisotropy()) });
  yield* asked(renderer, quad, scene, cam, [shape, relief], heights, before);
  for (let layer = 0; layer < 4; layer++) {
    const was = renderer.getRenderTarget();
    if (layer < 3) { quad.material = shape; shape.uniforms.layer.value = layer; renderer.setRenderTarget(heights); renderer.render(scene, cam); }
    quad.material = relief; Object.assign(relief.uniforms, { layer: { value: layer }, steep: { value: (HIGH[layer] ?? 0) / (2 * RELIEF_TILE[layer] / n) / RELIEF_LEAN }, shape: { value: heights.texture } });
    rt.texture.mipmapsAutoUpdate = layer === 3; // once, for all of them
    renderer.setRenderTarget(rt, layer); renderer.render(scene, cam);
    renderer.setRenderTarget(was);
    yield;
  }
  for (const o of [shape, relief, heights, quad.geometry]) o.dispose();
  return rt.texture;
}
/** Has the driver begin with all of them, then waits for one after the other. */
function* asked(renderer, quad, scene, cam, materials, into, before) {
  for (const m of materials) { quad.material = m; renderer.setRenderTarget(into); renderer.compile(scene, cam); }
  renderer.setRenderTarget(before);
  yield* materials;
}

/** @returns {{ lookGrain, lookMarks }} textures, drawn when this returns */
export const growLook = (...o) => atOnce(growLookSteps(...o));
export function* growLookSteps(renderer, n = 512) {
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), before = renderer.getRenderTarget();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
  const out = {}, of = (fragmentShader) => new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false });
  const parts = [['lookGrain', of(GRAIN)], ['lookMarks', of(MARKS)]].map(([name, material]) => [name, material, new THREE.WebGLRenderTarget(n, n, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: Math.min(4, renderer.capabilities.getMaxAnisotropy()) })]);
  yield* asked(renderer, quad, scene, cam, parts.map(([, m]) => m), parts[0][2], before);
  for (const [name, material, rt] of parts) {
    const was = renderer.getRenderTarget();
    quad.material = material; renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(was);
    material.dispose();
    out[name] = rt.texture;
    yield;
  }
  quad.geometry.dispose();
  return out;
}

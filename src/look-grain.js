// The two tiling textures behind every surface of the street, grown here from random cells by the graphics
// card, once, at the start (a processor needs a second for it). No picture is involved. Each channel that
// is a tone averages 0.5, so it vanishes with distance on its own, through the mipmaps.
//
//   lookGrain  512 x 512   r asphalt: stones in a dark binder (0.75 m a tile)   g concrete: sand and clouds of tone (2.2 m)
//                          b granite: crystals (0.6 m)                          a grass: blades laid over each other (1.7 m)
//   lookMarks  512 x 512   MARKS_TILE m a tile. r metres / 0.25 to the nearest crack, g metres / 0.1 to the nearest line of a
//                          finer net, b slow blotches, a torn streaks: the high cloud of src/sky.js
import * as THREE from 'three';

export const MARKS_TILE = 12;
/** What the channels average before they are centred on 0.5 (measured; a change of a formula below changes them). */
const MEAN = { stone: 0.33, concrete: 0, crystal: 0.1, grass: 0.5 };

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
void main() {
  vec3 c = cells(vUv, 100.0, 1.0); float stone = min(1.0, c.x * 3.0) * (c.y < 0.62 ? 0.75 : 1.1) * c.y;
  c = cells(vUv, 190.0, 2.0);
  float f = lat(vUv, vec2(256.0), 3.0), k = lat(vUv, vec2(70.0), 4.0);
  float r = 0.8 * stone + 0.3 * min(1.0, c.x * 2.5) * c.y + 0.1 * f;
  float g = 0.34 * f + 0.3 * k + 0.4 * lat(vUv, vec2(9.0), 5.0) + 0.3 * lat(vUv, vec2(21.0), 6.0) + 0.24 * (rnd(gl_FragCoord.xy, vec2(512.0), 7.0).x - 0.5);
  float q = cells(vUv, 150.0, 8.0).y, b = (q < 0.17 ? -1.0 : q < 0.6 ? 0.05 : 0.55) + 0.25 * k + 0.1 * f;
  vec2 w = vUv + 0.02 * vec2(lat(vUv, vec2(11.0), 9.0), lat(vUv, vec2(11.0), 10.0));
  float blades = max(max(lat(w, vec2(22.0, 150.0), 11.0), lat(w, vec2(140.0, 26.0), 12.0)), lat(vec2(w.x + w.y, w.y - w.x), vec2(18.0, 110.0), 13.0));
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

/** @returns {{ lookGrain, lookMarks }} textures, drawn when this returns */
export function growLook(renderer, n = 512) {
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), before = renderer.getRenderTarget();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
  const out = {};
  for (const [name, fragmentShader] of [['lookGrain', GRAIN], ['lookMarks', MARKS]]) {
    const rt = new THREE.WebGLRenderTarget(n, n, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: Math.min(4, renderer.capabilities.getMaxAnisotropy()) });
    quad.material = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false });
    renderer.setRenderTarget(rt); renderer.render(scene, cam);
    quad.material.dispose();
    out[name] = rt.texture;
  }
  quad.geometry.dispose();
  renderer.setRenderTarget(before);
  return out;
}

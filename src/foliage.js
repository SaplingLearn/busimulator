// Leaves for the smooth green bodies: hedges, clipped shrubs, ivy and ground cover, bark mulch. The bodies
// are plain boxes and domes; this breaks their colour into lit leaves and dark gaps, by the place in the world,
// so that a hedge, its neighbour and the single leaves that stand out of it are one plant.
//
//   leafy(material, { mulch, bright, lawn })    a vertexColors Lambert material: green vertices get leaves; mulch: brown ones chips; bright: greens above it are
//                                            no leaves; lawn: they are mown grass, like the ground's
//
// Nothing is drawn for a leaf that is under a pixel: from there on only the average is left, so it does not shimmer.
import { lookUniforms } from './look.js';
import { LAWN_GLSL } from './street-surface.js';

/** flLeaves(): also in the walls' shader (src/building-surface.js), for the hedges and shrubs the building models have. */
export const LEAVES_GLSL = /* glsl */ `
float flHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
/** Leaves d across, laid over each other: x tone 0..1, y how far from the gap 0..1, zw the lean of the leaf. */
vec4 flLeaves(vec2 p, float d) {
  vec2 q = p / d, c = floor(q); float a = 9.0, b = 9.0; vec2 id = c, at = vec2(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = c + vec2(float(i), float(j)); float h = flHash(g), t = 6.2831 * flHash(g + 41.0);
    vec2 o = g + 0.15 + 0.7 * vec2(h, flHash(g + 17.0)) - q, u = vec2(cos(t), sin(t));
    o = vec2(dot(o, u) * 0.72, dot(o, vec2(-u.y, u.x)) * 1.3); // longer than wide, each its own way
    float k = dot(o, o); if (k < a) { b = a; a = k; id = g; at = o; } else if (k < b) b = k;
  }
  return vec4(flHash(id + 7.0), smoothstep(0.02, 0.34, sqrt(b) - sqrt(a)), (vec2(flHash(id + 31.0), flHash(id + 53.0)) - 0.5) * 1.3 - at * 0.8);
}`;

export function leafy(material, { mulch = false, bright = 0.3, lawn = false } = {}) {
  const before = material.onBeforeCompile, had = material.customProgramCacheKey?.();
  material.onBeforeCompile = (sh, r) => {
    before?.call(material, sh, r);
    if (lawn) Object.assign(sh.uniforms, { lookGrain: lookUniforms.lookGrain, lookMarks: lookUniforms.lookMarks });
    const swap = (at, text) => { if (!sh.fragmentShader.includes(at)) throw new Error(`foliage: three.js no longer has ${at}`); sh.fragmentShader = sh.fragmentShader.replace(at, () => text); };
    swap('#include <lights_lambert_pars_fragment>', `#include <lights_lambert_pars_fragment>\n${LEAVES_GLSL}${lawn ? `\nuniform sampler2D lookGrain, lookMarks;\n${LAWN_GLSL}` : ''}`);
    swap('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
{
  vec3 C = diffuseColor.rgb;
  bool green = C.g > C.r * 1.12 && C.g > C.b * 1.25 && C.g < ${bright.toFixed(2)}, chips = ${mulch ? 'C.r > C.g * 1.15 && C.g > C.b && C.r < 0.13' : 'false'};
${lawn ? `  vec2 G = lookFromEye(vViewPosition).xz, Gx = dFdx(G), Gy = dFdy(G);
  if (C.g >= ${bright.toFixed(2)} && C.g > C.r * 1.12 && C.g > C.b * 1.25) diffuseColor.rgb = lawnAt(C, cameraPosition.xz + G, Gx, Gy);
` : ''}  if (green || chips) {
    vec3 E = lookFromEye(vViewPosition), P = cameraPosition + E, N = abs((vec4(normal, 0.0) * viewMatrix).xyz);
    vec2 p = N.y > max(N.x, N.z) ? P.xz : N.x > N.z ? P.zy : P.xy;
    float w = min(length(dFdx(P)), length(dFdy(P))), d = green ? 0.055 : 0.04, see = 1.0 - smoothstep(0.35, 0.9, w / d);
    float big = flHash(floor(p * 3.0)) - 0.5;
    C *= green ? 1.25 : 1.35;
    if (see > 0.0) {
      vec4 a = flLeaves(p, d), b = flLeaves(p.yx * 1.03 + 3.7, d * 0.62);
      float on = step(0.4, fract(a.x * 5.71)) * smoothstep(0.08, 0.2, a.y);
      vec4 s = mix(vec4(b.x * 0.8, b.y * 0.7, b.zw), a, on);
      vec3 L = C * (0.62 + 0.95 * s.x) * (0.3 + 0.95 * s.y);
      if (green) L *= mix(vec3(1.0), vec3(1.25, 1.08, 0.8), step(0.7, fract(s.x * 7.3)));
      C = mix(C, L, see);
      vec3 T = N.y > max(N.x, N.z) ? vec3(s.z, 0.0, s.w) : N.x > N.z ? vec3(0.0, s.w, s.z) : vec3(s.z, s.w, 0.0);
      normal = normalize(normal + (viewMatrix * vec4(T, 0.0)).xyz * 0.7 * see);
    }
    diffuseColor.rgb = C * (1.0 + 0.12 * big * see);
  }
}`);
  };
  material.customProgramCacheKey = () => `leafy${bright}${mulch ? '-mulch' : ''}${lawn ? '-lawn' : ''}/${had ?? ''}`;
  return material;
}

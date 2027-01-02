// Leaves for the smooth green bodies: hedges, clipped shrubs, ivy and ground cover, bark mulch. The bodies
// are plain boxes and domes; this breaks their colour into lit leaves and dark gaps, by the place in the world,
// so that a hedge, its neighbour and the single leaves that stand out of it are one plant.
//
//   leafy(material, { mulch, bright, lawn, cards })    a vertexColors Lambert material: green vertices get leaves; mulch: brown ones chips; bright: greens above it are
//                                            no leaves; lawn: they are mown grass, like the ground's; cards: where the normal is half as long there is a single leaf
//                                            (src/shrubs.js), and nothing is painted on it
//
// Nothing is drawn for a leaf that is under a pixel: from there on only the average is left, so it does not shimmer.
import { lookUniforms } from './look.js';
import { LAWN_GLSL } from './street-surface.js';

/** flLeaves(): also in the walls' shader (src/building-surface.js), for the hedges and shrubs the building models have. */
export const LEAVES_GLSL = /* glsl */ `
float flHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
/** Pointed leaves one and a half d long, each its own way, the upper ones over the lower: x tone 0..1, y light 0..1 (nothing there: 0 to -1, how
 *  near under the rim of a leaf), zw the lean, folded along the rib. */
vec4 flLeaves(vec2 p, float d) {
  vec2 q = p / d, c = floor(q); float top = -1.0, over = -1.0, near = 0.0; vec4 r = vec4(0.5, 0.0, 0.0, 0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = c + vec2(float(i), float(j)); float h = flHash(g), k = fract(h * 57.31), t = 6.2831 * flHash(g + 41.0);
    vec2 u = vec2(cos(t), sin(t)), w = vec2(-u.y, u.x), o = q - g - 0.15 - 0.7 * vec2(h, fract(h * 91.7));
    float s = dot(o, u) / 0.8, v = dot(o, w), e = 0.44 * (1.0 - s * s) * (1.0 - 0.4 * s) - abs(v);
    if (e > 0.0) { if (k > top) { top = k; r = vec4(fract(h * 23.9), (0.7 + 0.3 * s) * (0.72 + 0.28 * smoothstep(0.0, 0.07, abs(v))), (vec2(fract(h * 7.3), fract(h * 13.7)) - 0.5) * 1.1 + w * sign(v) * 0.4); } }
    else if (e > -0.2 && k > over) { over = k; near = 1.0 + e * 5.0; }
  }
  if (top < 0.0) r.y = -near; else if (over > top) r.y *= 1.0 - 0.5 * near;
  return r;
}
/** Blossoms d across, five petals each, strewn like the leaves: x tone 0..1, y light 0..1 (none there: 0), z the eye in the middle. */
vec3 flBlossoms(vec2 p, float d) {
  vec2 q = p / d, c = floor(q); float top = -1.0; vec3 r = vec3(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = c + vec2(float(i), float(j)); float h = flHash(g + 5.0), k = fract(h * 57.31); if (h > 0.8 || k < top) continue;
    vec2 o = q - g - 0.1 - 0.8 * vec2(fract(h * 7.7), fract(h * 91.7)); float l = length(o), e = 0.4 + 0.14 * cos(5.0 * atan(o.y, o.x) + h * 40.0) - l;
    if (e > 0.0) { top = k; r = vec3(fract(h * 23.9), 0.55 + 0.45 * smoothstep(0.0, 0.3, l) - 0.25 * smoothstep(0.1, 0.0, e), step(l, 0.12)); }
  }
  return r;
}
const vec3 flMean = vec3(0.83, 0.79, 0.72); // what flPlant comes to from afar, its leaves tilted: a hedge across the street is no lighter than one close by
/** What to multiply the colour of a plant with at p, a place on the plane its surface lies in; lean: how its leaves tilt. Two layers and the dark behind them. */
vec3 flPlant(vec2 p, float d, out vec2 lean) {
  vec4 a = flLeaves(p, d); float light = a.y; vec2 tone = a.xx;
  if (a.y <= 0.0) { vec4 b = flLeaves(p.yx * 1.03 + 3.7, d * 0.85); light = max(b.y, 0.0) * 0.6 * (1.0 + 0.6 * a.y); tone = vec2(0.7 * b.x, b.x); a = b; }
  lean = a.zw;
  return (0.62 + 0.8 * tone.x) * (0.16 + 1.25 * light) * mix(vec3(1.0), vec3(1.25, 1.08, 0.8), step(0.7, fract(tone.y * 7.3)));
}`;

export function leafy(material, { mulch = false, bright = 0.3, lawn = false, cards = false } = {}) {
  const before = material.onBeforeCompile, had = material.customProgramCacheKey?.();
  material.onBeforeCompile = (sh, r) => {
    before?.call(material, sh, r);
    if (lawn) Object.assign(sh.uniforms, { lookGrain: lookUniforms.lookGrain, lookMarks: lookUniforms.lookMarks });
    const swap = (at, text) => { if (!sh.fragmentShader.includes(at)) throw new Error(`foliage: three.js no longer has ${at}`); sh.fragmentShader = sh.fragmentShader.replace(at, () => text); };
    swap('#include <lights_lambert_pars_fragment>', `#include <lights_lambert_pars_fragment>\n${cards ? 'varying float vCard;' : ''}\n${LEAVES_GLSL}${lawn ? `\nuniform sampler2D lookGrain, lookMarks;\n${LAWN_GLSL}` : ''}`);
    if (cards) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vCard;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  vCard = 1.0 - step(0.5, dot(normal, normal));');
    swap('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
{
  vec3 C = diffuseColor.rgb;
  bool green = C.g > C.r * 1.12 && C.g > C.b * 1.25 && C.g < ${bright.toFixed(2)}, chips = ${mulch ? 'C.r > C.g * 1.15 && C.g > C.b && C.r < 0.13' : 'false'};
${lawn ? `  vec2 G = lookFromEye(vViewPosition).xz, Gx = dFdx(G), Gy = dFdy(G);
  vec2 bow; if (C.g >= ${bright.toFixed(2)} && C.g > C.r * 1.12 && C.g > C.b * 1.25) { diffuseColor.rgb = lawnAt(C, cameraPosition + lookFromEye(vViewPosition), Gx, Gy, bow); normal = normalize(normal - (viewMatrix * vec4(bow.x, 0.0, bow.y, 0.0)).xyz); }
` : ''}  if ((green || chips)${cards ? ' && vCard < 0.5' : ''}) {
    vec3 E = lookFromEye(vViewPosition), P = cameraPosition + E, N = abs((vec4(normal, 0.0) * viewMatrix).xyz);
    vec2 p = N.y > max(N.x, N.z) ? P.xz : N.x > N.z ? P.zy : P.xy;
    float w = min(length(dFdx(P)), length(dFdy(P))), d = green ? 0.055 : 0.04, see = 1.0 - smoothstep(0.35, 0.9, w / d);
    float big = flHash(floor(p * 3.0)) - 0.5;
    vec3 far = C * (green ? 1.25 * flMean : vec3(1.35)); C *= green ? 1.25 : 1.35;
    if (see > 0.0) {
      vec2 lean; vec3 L = C * flPlant(p, d, lean);
      C = mix(far, L, see);
      vec3 T = N.y > max(N.x, N.z) ? vec3(lean.x, 0.0, lean.y) : N.x > N.z ? vec3(0.0, lean.y, lean.x) : vec3(lean.x, lean.y, 0.0);
      normal = normalize(normal + (viewMatrix * vec4(T, 0.0)).xyz * 0.7 * see);
    } else C = far;
    diffuseColor.rgb = C * (1.0 + 0.12 * big * see);
  }
}`);
  };
  material.customProgramCacheKey = () => `leafy${bright}${mulch ? '-mulch' : ''}${lawn ? '-lawn' : ''}${cards ? '-cards' : ''}/${had ?? ''}`;
  return material;
}

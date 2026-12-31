// The walls of the town round the map (src/beyond.js): nobody comes nearer than some 50 m, most stand hundreds of metres
// off, so windows, sills and cornices are worked out in the fragment shader from two numbers, the bay and the storey.
// Every edge is the exact share of the pixel that it covers (periodic box filter), so nothing shimmers however far
// away it is, and far off a wall keeps the colour that it has near by. The colours are those of the facade atlas.
//
// Attributes: color: the wall's own colour, linear; aWall: bays along the wall, storeys up; aHow: [style, seed, storeys,
// metres of a storey x 20]. Style 0 is plain (roofs, banks, bridges).
import * as THREE from 'three';
import { lookUniforms, skyUniforms, SKY_GLSL } from './look.js';
import { STYLE } from './beyond-kinds.js';
import { snowy } from './snow.js';

const S = STYLE;
/** One bay, in shares of it: window from x0 to x1 and from y0 (sill) to y1; panes across and up; frame, trim over and under; share lit in the evening, its light (0 lamps at home, 1 white). */
const LOOKS = {
  [S.brick]: { at: [0.3, 0.7, 0.2, 0.78], panes: [2, 2], frame: 0xe2dfd6, trim: 0xcec5b2, lintel: 0.09, lit: 0.36, white: 0, crown: 0xcec5b2 },
  [S.brown]: { at: [0.3, 0.7, 0.17, 0.84], panes: [1, 2], frame: 0x3a322c, trim: 0x88644f, lintel: 0.1, lit: 0.34, white: 0, crown: 0x6b4c3d },
  [S.wood]: { at: [0.33, 0.67, 0.22, 0.78], panes: [2, 2], frame: 0xeae8e0, trim: 0xeae8e0, lintel: 0.05, lit: 0.34, white: 0, crown: 0xe6e3da },
  [S.buff]: { at: [0.28, 0.72, 0.17, 0.81], panes: [2, 1], frame: 0x54565a, trim: 0xc4beb4, lintel: 0.03, lit: 0.36, white: 0, crown: 0xc4beb4 },
  [S.pair]: { at: [0.17, 0.83, 0.16, 0.8], panes: [2, 1], frame: 0xe6e2d8, trim: 0xc4bcac, lintel: 0.07, lit: 0.36, white: 0.1, crown: 0xc4bcac },
  [S.concrete]: { at: [0.17, 0.83, 0.27, 0.87], panes: [2, 1], frame: 0x36383c, trim: 0xc8c2b8, lintel: 0.05, lit: 0.3, white: 0.5, crown: 0xaba59b },
  [S.ribbon]: { at: [0, 1, 0.33, 0.82], panes: [3, 1], frame: 0x707072, trim: 0xb0aaa0, lintel: 0.05, lit: 0.3, white: 0.8, crown: 0xb0aaa0 },
  [S.glass]: { at: [0.02, 0.98, 0.21, 0.985], panes: [2, 1], frame: 0x525860, trim: 0x707c88, lintel: 0, lit: 0.26, white: 0.9, crown: 0x707c88 },
  [S.decks]: { at: [0.06, 0.94, 0.34, 0.72], panes: [1, 1], frame: 0xb0aaa0, trim: 0xb0aaa0, lintel: 0.04, lit: 0.85, white: 0.6, crown: 0xb0aaa0 },
  [S.loft]: { at: [0.1, 0.9, 0.2, 0.86], panes: [4, 3], frame: 0x3a3a38, trim: 0xe0d8c4, lintel: 0.05, lit: 0.22, white: 0.7, crown: 0xe0d8c4 },
  [S.lime]: { at: [0.33, 0.67, 0.15, 0.84], panes: [2, 3], frame: 0x4a4c50, trim: 0xbeb5a2, lintel: 0.05, lit: 0.25, white: 0.5, crown: 0xdcd3bf },
  [S.shop]: { at: [0.03, 0.97, 0.12, 0.72], panes: [2, 1], frame: 0x3c3a38, trim: 0x4a4642, lintel: 0.14, lit: 0.8, white: 0.35, crown: 0xb8b0a2 },
};
const N = Object.keys(STYLE).length, f = (v) => Number(v).toFixed(4), c3 = (hex) => { const c = new THREE.Color(hex); return `vec3(${f(c.r)}, ${f(c.g)}, ${f(c.b)})`; };
const table = (type, pick, none) => `${type}[${N}](${Array.from({ length: N }, (_, i) => (LOOKS[i] ? pick(LOOKS[i]) : none)).join(', ')})`;

const PARS = /* glsl */ `
${SKY_GLSL}
varying vec2 vWall;
flat varying vec4 vHow;
const vec4 wAt[${N}] = ${table('vec4', (l) => `vec4(${l.at.map(f)})`, 'vec4(0.0)')};
const vec4 wMore[${N}] = ${table('vec4', (l) => `vec4(${f(l.panes[0])}, ${f(l.panes[1])}, ${f(l.lintel)}, ${f(l.lit)})`, 'vec4(1.0)')};
const vec3 wFrame[${N}] = ${table('vec3', (l) => c3(l.frame), 'vec3(0.0)')};
const vec3 wTrim[${N}] = ${table('vec3', (l) => c3(l.trim), 'vec3(0.0)')};
const vec4 wCrown[${N}] = ${table('vec4', (l) => `vec4(${c3(l.crown)}, ${f(l.white)})`, 'vec4(0.0)')};
vec3 wGlow = vec3(0.0);
/** Share of the stretch w round x that lies in a..b, a part of every whole number. */
float wIn(float x, float a, float b, float w) {
  float p = x - 0.5 * w, q = x + 0.5 * w;
  return clamp(((floor(q) - floor(p)) * (b - a) + clamp(fract(q) - a, 0.0, b - a) - clamp(fract(p) - a, 0.0, b - a)) / w, 0.0, 1.0);
}
float wHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;
const BODY = /* glsl */ `
#include <color_fragment>
{
  int k = int(vHow.x + 0.5);
  vec3 E = lookFromEye(vViewPosition);
  float high = cameraPosition.y + E.y;
  if (k > 0) {
    vec2 g = vWall, w = max(vec2(length(vec2(dFdx(g.x), dFdy(g.x))), length(vec2(dFdx(g.y), dFdy(g.y)))), vec2(1e-3));
    vec4 a = wAt[k], m = wMore[k];
    float metre = 20.0 / max(vHow.w, 1.0), top = vHow.z - g.y, seed = vHow.y; // a metre in storeys; storeys to the roof
    // a wall is not the same all over: patches a few metres wide, and darker under the roof and at the foot
    vec3 c = diffuseColor.rgb * (1.0 + 0.10 * (wHash(floor(g * vec2(0.5, 1.0)) + seed) - 0.5) * (1.0 - smoothstep(0.4, 1.5, max(w.x, w.y))));
    c *= 1.0 - 0.10 * exp(-high * 0.5);
    float fx = wIn(g.x, a.x - 0.028, a.y + 0.028, w.x), fy = wIn(g.y, a.z - 0.02, a.w + 0.02, w.y);
    float gx = wIn(g.x, a.x, a.y, w.x), gy = wIn(g.y, a.z, a.w, w.y);
    float wide = wIn(g.x, a.x - 0.05, a.y + 0.05, w.x);
    float trim = wide * (m.z > 0.0 ? wIn(g.y, a.w, min(a.w + m.z, 1.0), w.y) + wIn(g.y, a.z - 0.055, a.z, w.y) : 0.0);
    c = mix(c, wTrim[k], min(trim, 1.0));
    c = mix(c, wFrame[k], fx * fy);
    // the panes: bars between them
    vec2 pane = vec2((g.x - a.x) / (a.y - a.x), (g.y - a.z) / (a.w - a.z)) * m.xy, pw = w / vec2(a.y - a.x, a.w - a.z) * m.xy;
    float bars = wIn(pane.x, 0.04, 0.96, pw.x) * (m.y > 1.5 ? wIn(pane.y, 0.03, 0.97, pw.y) : 1.0), glass = gx * gy * bars;
    // what the glass shows: the room, a blind here and there, and the sky as a mirror
    vec2 id = floor(vec2(g.x, g.y)); float h = wHash(id * vec2(1.0, 7.0) + seed * 3.0), far = smoothstep(0.35, 1.2, max(w.x, w.y));
    float blind = mix(step(0.62, h) * step(fract(g.y) , 1.0) * smoothstep(a.w - (a.w - a.z) * fract(h * 17.0) - 0.01, a.w - (a.w - a.z) * fract(h * 17.0) + 0.01, fract(g.y)), 0.16, far);
    vec3 V = normalize(E), nn = normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz), R = reflect(V, nn);
    float fres = 0.10 + 0.75 * pow(1.0 - clamp(-dot(V, nn), 0.0, 1.0), 4.0); if (k == ${S.glass}) fres += 0.22;
    vec3 dark = mix(vec3(0.030, 0.038, 0.048), vec3(0.42, 0.40, 0.35), blind * 0.75);
    if (k == ${S.decks}) { dark = vec3(0.022); fres = 0.0; }
    if (k == ${S.glass}) dark += vec3(0.02, 0.045, 0.06);
    c = mix(c, dark * (1.0 - fres), glass);
    if (k != ${S.decks}) wGlow += lookSky(vec3(R.x, abs(R.y) + 0.04, R.z)) * (fres * glass * mix(0.75, 0.35, smoothstep(0.0, 6.0, 9.0 - high) * float(k != ${S.glass})));
    // the edge of the roof
    float crown = clamp((0.42 * metre - top) / max(w.y, 0.01) + 0.5, 0.0, 1.0);
    c = mix(c, wCrown[k].rgb, crown); wGlow *= 1.0 - crown;
    c *= 1.0 - 0.30 * clamp((0.62 * metre - top) / max(w.y, 0.01) + 0.5, 0.0, 1.0) * (1.0 - crown); // and its shade
    diffuseColor.rgb = c;
    // after dark: rooms with their lamps on, fewer the later it gets (uLate); the mean of them where a window is less than a pixel
    float night = smoothstep(0.12, 0.6, lookState.x);
    if (night > 0.0) {
      float share = m.w * uLate[wCrown[k].w > 0.45 ? 1 : 0], on = step(wHash(id * vec2(3.0, 5.0) + seed * 1.7 + 11.0), share), tone = fract(h * 91.0);
      vec3 light = mix(mix(vec3(1.0, 0.56, 0.24), vec3(1.0, 0.74, 0.46), tone), vec3(0.86, 0.95, 1.0), clamp(wCrown[k].w * (0.6 + 0.8 * tone), 0.0, 1.0));
      wGlow += light * glass * (1.0 - crown) * night * mix(on * (0.35 + 0.9 * fract(h * 37.0)), share * 0.8, far) * (1.0 - 0.45 * blind) * 0.85;
    }
  }
}
`;
/** The material of everything that stands outside the map. uLate: share of the lamps still on, at home and at work. */
export function beyondMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.name = 'beyond'; m.defines = { ...m.defines, NO_LAMP_MAP: '' };
  m.userData.uLate = { value: [1, 1] };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, skyUniforms, { uLate: m.userData.uLate, lookState: lookUniforms.lookState });
    const put = (k, at, text) => { if (!sh[k].includes(at)) throw new Error(`beyond: ${at} is gone from three.js`); sh[k] = sh[k].replace(at, () => text); };
    put('vertexShader', '#include <common>', '#include <common>\nattribute vec2 aWall;\nattribute vec4 aHow;\nvarying vec2 vWall;\nflat varying vec4 vHow;');
    put('vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\n  vWall = aWall; vHow = aHow;');
    put('fragmentShader', '#include <lights_lambert_pars_fragment>', `#include <lights_lambert_pars_fragment>\nuniform float uLate[2];\n${PARS}`);
    put('fragmentShader', '#include <color_fragment>', BODY);
    // the lamps of the street light the foot of the houses
    put('fragmentShader', '#include <lights_fragment_end>', `#include <lights_fragment_end>
  totalEmissiveRadiance += wGlow + diffuseColor.rgb * vec3(1.0, 0.80, 0.55) * (smoothstep(0.1, 0.4, lookState.x) * 0.30 * exp(-max(cameraPosition.y + lookFromEye(vViewPosition).y, 0.0) * 0.17));`);
  };
  m.customProgramCacheKey = () => 'beyond-walls';
  return snowy(m, 'far');
}

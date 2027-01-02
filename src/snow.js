// The snow that lies in winter: on lawns, roofs, ledges, hedges, benches, branches; trodden on the walks, a bank along the kerbs, slush in
// the gutters, the roads black and wet. No geometry and no draw call: every material that takes snow gets some lines more in its shader.
//
//   snowy(material, kind)     where a material is made, once its own shader text is in it. In summer, autumn and spring it hands the material
//                             back untouched, so that not a letter of any shader and no program's key differs from what it was without snow
//   snow.on                   does it lie? Decided once a page (src/season-choice.js); tests set it
//   await layRoofs(crossings) after bakeDecks(): the roofs over every place (src/open-sky.js), so that none lies under them, and where people cross
//                             the road (roadnet.crossings), so that no bank lies in their way; in winter only
//   roadsWet()                how wet the ground is at least, 0..1: the roads are never dry between the banks (src/weather.js)
//
// Opt in, by the KINDS below: a material nobody named has no snow. So people, animals, vehicles, trams and what is in them, rooms, the arena
// and everything one can carry never turn white. Look and numbers: docs/look.md. Test: tools/test_snow.mjs.
import { inSteps } from './baked.js';
import { DECK_CELL } from './look.js';
import { SHUT_GLSL, loadOpenSky } from './open-sky.js';
import { seasonNow } from './season-choice.js';
import { STREET_KINDS } from './street-materials.js';

export const snow = { on: null };
const lies = () => (snow.on ??= seasonNow() === 'winter');

/** Snow and slush, linear. Fresh snow gives back nearly all light; whether a lawn at noon is white or paper is held by the test. */
export const SNOW = [0.86, 0.88, 0.92], SLUSH = [0.235, 0.235, 0.245];
/** What the light of the sky becomes on snow: blue. In the sun it does not show, for that is much stronger; the shade is blue, and the night;
 *  NIGHT: and so much more of it then, for a white town throws its light back and forth and is never as dark as a green one. */
export const SHADE = [0.84, 0.97, 1.19], NIGHT = 1.2;

const v3 = (c) => `vec3(${c.map((x) => x.toFixed(3)).join(', ')})`;
const close = (names) => names.map((n) => `sk == ${STREET_KINDS.indexOf(n)}`).join(' || ');

const PARS = /* glsl */ `
${SHUT_GLSL}
float gSnow = 0.0; // share of the pixel under snow
/** Drifts creep under the edge of a roof, and up to the foot of a wall. */
float snOpen(vec3 p) { return 1.0 - smoothstep(0.7, 0.98, skyShut(p)); }
float snHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
/** 0..1, a hill or a hollow every metre or so of p. */
float snWave(vec2 p) {
  vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  return mix(mix(snHash(i), snHash(i + vec2(1.0, 0.0)), f.x), mix(snHash(i + vec2(0.0, 1.0)), snHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
/** Lumps of a metre, of a hand and of a finger, as far as a pixel px metres wide can show them. */
vec3 snLumps(vec2 p, float px) {
  float w = mix(0.5, snWave(p * 1.3), 1.0 - smoothstep(0.2, 0.8, px)); if (LOOK_LEVEL == 0) return vec3(w, 0.5, 0.5);
  return vec3(w, mix(0.5, snWave(p * 5.3), 1.0 - smoothstep(0.05, 0.2, px)), mix(0.5, snWave(p * 19.0), 1.0 - smoothstep(0.015, 0.05, px)));
}
/** How ragged an edge is there, about -0.4..0.4. */
float snRag(vec3 n) { return 0.5 * (n.x - 0.5) + 0.35 * (n.y - 0.5) + 0.16 * (n.z - 0.5); }
/** 1 where v is over t: a sharp edge close by, a soft one where a pixel covers more. Snow ends in a crust, it does not fade out. */
float snOver(float v, float t, float px) { float s = 0.05 + 1.2 * px; return smoothstep(t - s, t + s, v); }
/** The bank a plough leaves along the kerb: open at every crossing, and here and there somebody has dug a way through. x: metres from the kerb line to the walk's side, below 0 on the road. */
float snBank(float x, vec2 p, float rag, float px) {
  if (x < -0.9 || x > 1.6) return 0.0;
  ivec2 last = textureSize(lookDeck, 0) - 1; vec2 q = (p - lookBox.xy) / ${DECK_CELL.toFixed(1)} - 0.5, f = fract(q); ivec2 i = clamp(ivec2(floor(q)), ivec2(0), last - 1);
  float dug = mix(mix(texelFetch(lookDeck, i, 0).a, texelFetch(lookDeck, i + ivec2(1, 0), 0).a, f.x), mix(texelFetch(lookDeck, i + ivec2(0, 1), 0).a, texelFetch(lookDeck, i + 1, 0).a, f.x), f.y);
  float there = snOver(dug + 0.4 * rag, 0.5, px) * (LOOK_LEVEL > 0 ? smoothstep(0.24, 0.36, snWave(p * 0.11 + 7.0)) : 1.0);
  return there * min(snOver(x + 0.35 * rag, -0.12, px), 1.0 - snOver(x + 0.7 * rag, 0.55, px));
}
/** A walk that was cleared and is walked on: patches of what was trodden fast. */
float snTrodden(vec2 p, vec3 n, float px) { return snOver(0.55 * n.x + 0.45 * (LOOK_LEVEL > 0 ? snWave(p * 0.37 + 3.0) : 0.62) + 0.35 * (n.y - 0.5) + 0.2 * (n.z - 0.5), 0.71, px); }
/** Somebody went over the lawn, along d: their steps, 0..1; gap: metres to the next one's way. */
float snSteps(vec2 p, vec2 d, float gap) {
  float u = dot(p, d), v = p.y * d.x - p.x * d.y + 2.6 * sin(u * 0.11) + 1.3 * sin(u * 0.043 + 1.7), row = floor(v / gap), h = snHash(vec2(row + 0.5, gap)), t = u / 0.7 + h;
  v -= (row + 0.3 + 0.4 * h) * gap;
  return h < 0.25 ? 0.0 : 1.0 - smoothstep(0.55, 1.1, length(vec2((fract(t) - 0.5) * 4.7, (v - 0.2 * mod(floor(t), 2.0) + 0.1) * 16.0)));
}
`;

/** What lies where, for everything but the ground. before: at which piece of three.js's own text; more: how the kind differs. `lie` is how much of the pixel is under it. */
const lying = (more, roofs = true) => /* glsl */ `
{
  vec3 snP = cameraPosition + lookFromEye(vViewPosition), snN = normalize((vec4(nonPerturbedNormal, 0.0) * viewMatrix).xyz); float px = length(fwidth(snP));
  if (snN.y > 0.25) {
    vec3 n = snLumps(snP.xz, px); float lie = smoothstep(0.44, 0.74, snN.y + 0.4 * snRag(n))${roofs ? ' * snOpen(snP)' : ''};
    ${more}
    diffuseColor.rgb = mix(diffuseColor.rgb, ${v3(SNOW)} * (0.90 + 0.08 * n.x + 0.05 * n.y), lie);
    normal = normalize(mix(normal, nonPerturbedNormal, lie)); gSnow = lie;
  }
}
`;

export const KINDS = {
  /** Roofs, ledges, sills, copings; benches, bins, shelters, lamps, lines: whatever looks up. */
  roofs: lying(''),
  /** The town outside the map: no map of its roofs, and nothing under them that one could see. */
  far: lying('', false),
  /** Hedges, shrubs and beds with their lawns (src/foliage.js). A spray without a direction of its own holds less. */
  green: lying(/* glsl */ `if (vCard > 0.5) lie *= 0.5;`),
  /** The kerbs, and the ramps and tables between them (src/street-kerbs.js: 2 the warning plates, which stay clear). */
  kerbs: lying(/* glsl */ `int sk = int(vStreet.z + 0.5); lie *= sk == 2 ? 0.0 : sk == 1 ? snBank(0.12, snP.xz, snRag(n), px) : 0.7 * snTrodden(snP.xz, n, px);`),
  /** The close parts of the street (src/streets.js): iron and warning plates are bare, stone and brick trodden, posts and boxes have their caps. */
  close: lying(/* glsl */ `int sk = int(vKind.x + 0.5); if (${close(['iron', 'lid', 'weave', 'tread', 'tactile', 'dark', 'glass', 'sheeting'])}) lie = 0.0; else if (${close(['stone', 'concrete', 'brick', 'pebble'])}) lie *= snP.y < 0.6 ? 0.7 * snTrodden(snP.xz, n, px) : 1.0;`),
  /** The trolley line: the rails are bright and the marked edges to be seen, platforms and crossings cleared, stones look out between the ties (TRACK in src/transit-surface.js). */
  line: lying(/* glsl */ `float sk = vTrack.z; lie *= sk < 0.5 ? 1.0 : sk < 1.5 ? 0.92 * smoothstep(0.12, 0.45, n.x + 0.5 * (n.y - 0.5)) : sk < 2.5 ? 0.6 * smoothstep(0.3, 0.6, n.x) : sk < 3.5 ? 0.0 : sk < 4.5 ? 0.15 : sk < 5.5 ? 0.7 * snTrodden(snP.xz, n, px) : sk < 7.5 ? 0.0 : sk < 10.5 || sk > 13.5 ? 0.7 * snTrodden(snP.xz, n, px) : 1.0;`),
  /** Bridges, railway and turnpike (src/streets/mesh-kit.js: 1 concrete, 2 asphalt, 7 and 13 broken stone, 14 a track's bed, 15 rails). */
  bridges: lying(/* glsl */ `float sk = floor(vFin + 0.5); lie *= sk == 2.0 || sk == 15.0 ? 0.0 : sk == 1.0 ? max(0.35, 0.7 * snTrodden(snP.xz, n, px)) : sk == 14.0 ? 0.45 * smoothstep(0.2, 0.6, n.x) : sk == 7.0 || sk == 13.0 ? 0.92 * smoothstep(0.12, 0.45, n.x + 0.5 * (n.y - 0.5)) : 1.0;`),
  /** Trees (src/trees/shade.js): along the tops of the boughs, and in the green of pines and spruces. */
  trees: lying(/* glsl */ `lie *= mix(0.85, vLeaf.z >= 31.0 ? 0.5 : 0.62, leafy);`),
};

/** The ground (src/street-surface.js), where its own text ends: kind, edge (metres to the kerb, below 0 on the road), F.g (to a wall), P, px, Dx, Dy, mid, slow are its own. */
export const groundSnow = (K) => /* glsl */ `
  if (kind != ${K.water}) {
    vec3 n = snLumps(P, px); float rag = snRag(n), open = snOpen(cameraPosition + E), lie = 0.0, worn = 0.0, slush = 0.0, damp = 0.0, bank = 0.0, step_ = 0.0;
    open = smoothstep(0.2, 0.8, open + 3.6 * open * (1.0 - open) * rag); // blown in under the edge of a bridge, no line
    if (kind == ${K.grass} || kind == ${K.turf} || kind == ${K.soil} || kind == ${K.litter} || kind == ${K.fringe}) { // a few blades look out where it was blown thin; people went across
      lie = 1.0 - (kind == ${K.litter} || kind == ${K.fringe} ? 0.75 : 0.5) * smoothstep(0.72, 0.92, 0.6 * n.x + 0.4 * n.y + 0.2 * (n.z - 0.5) + 0.6 * slow);
      if (LOOK_LEVEL > 0 && (kind == ${K.grass} || kind == ${K.turf}) && px < 0.09) step_ = max(snSteps(P, vec2(0.94, 0.342), 11.0), snSteps(P, vec2(-0.5, 0.866), 17.0)) * (1.0 - smoothstep(0.03, 0.09, px));
      c = mix(c, dot(c, vec3(0.3, 0.6, 0.1)) * vec3(1.25, 1.0, 0.6), 0.65); // what shows of the grass is asleep: straw, not green
    } else if (kind == ${K.ballast} || kind == ${K.gravel}) lie = 0.95 * smoothstep(0.2, 0.5, 0.6 * n.x + 0.4 * n.y + 0.2 * (n.z - 0.5) - 0.4 * slow);
    else if ((kind >= ${K.road} && kind <= ${K.paint}) || edge < -0.05) { // (and crossings of brick or stone): cleared and salted, grey slush along the kerb, in the corners of a lot what nobody drives over
      damp = 0.36; slush = smoothstep(-1.5, -0.25, edge + 1.1 * rag) * step(edge, 0.3) * (0.3 + 0.7 * smoothstep(0.34, 0.6, 0.5 * n.y + 0.5 * n.z)); lie = bank = snBank(edge, P, rag, px) * step(edge, 0.3);
      if (kind == ${K.lot}) lie = max(lie, snOver(0.6 * n.x + 0.3 * n.y + 0.5 * exp(-F.g * 0.8) + 0.5 * slow, 0.72, px));
    } else { // walks and squares: cleared, trodden, the rest of it along kerbs and walls; on a wide square fields with broad ways between them
      float way = LOOK_LEVEL > 0 ? 2.5 * abs(snWave(P * 0.10 + 1.7) - 0.5) : 0.38 + 1.5 * slow;
      bank = snBank(edge, P, rag, px);
      lie = max(max(bank, 1.0 - snOver(F.g + 0.6 * rag, 0.32, px)), snOver(way + 0.45 * rag, 0.5, px) * smoothstep(2.6, 5.0, min(edge, F.g)));
      worn = snTrodden(P, n, px) * (1.0 - lie); damp = 0.36 * (1.0 - 0.5 * n.y);
    }
    lie *= open; worn *= open; slush *= open * (1.0 - lie);
    c *= 1.0 - damp * (1.0 - lie) * open;
    c = mix(c, ${v3(SLUSH)} * (0.7 + 0.7 * n.y), 0.8 * slush);
    c = mix(c, ${v3(SNOW)} * (0.42 + 0.22 * n.y + 0.12 * n.z), 0.75 * worn); // packed hard, grey with what was carried in
    c = mix(c, ${v3(SNOW)} * (0.90 + 0.08 * n.x + 0.05 * n.y + 0.03 * n.z) * (1.0 - 0.2 * step_), lie);
    float all = max(lie, 0.8 * worn);
    if (LOOK_LEVEL > 0) { // it has a thickness: its edges catch the light or lie in the shade, and it is never quite level
      float h = 0.06 * lie + 0.012 * worn + (0.05 * n.x + 0.016 * n.y + 0.004 * n.z) * lie + 0.02 * slush * n.y - 0.05 * step_ + 0.10 * bank * exp(-16.0 * (edge - 0.22) * (edge - 0.22)); vec2 d = vec2(dFdx(h), dFdy(h));
      vec2 rise = clamp(vec2(d.x * Dy.y - d.y * Dx.y, d.y * Dx.x - d.x * Dy.x) / turn_, -0.55, 0.55) * (1.0 - smoothstep(0.06, 0.3, px));
      gSlope = mix(gSlope, vec2(0.0), max(all, 0.7 * slush)) + rise;
    }
    gShine *= 1.0 - all; gFilm *= 1.0 - all; gPool *= 1.0 - max(all, slush); gShade = mix(gShade, 1.0, all); gSnow = all;
  }
`;

function put(src, at, text) { if (!src.includes(at)) throw new Error(`snow: ${at} is gone from the shader`); return src.replace(at, () => text); }
const AIR = '#include <lights_fragment_end>', LAMBERT = '#include <lights_lambert_fragment>', END = '  diffuseColor.rgb = max(c, 0.0);';

/** kind: a name of KINDS, or { ground: the table of its surfaces } for the ground itself. */
export function snowy(material, kind) {
  if (!lies()) return material;
  const own = material.onBeforeCompile, key = material.customProgramCacheKey, was = key.call(material), ground = kind.ground; // (was: with the text of its own hook; asked later it would be that of the one below, the same for all of a kind)
  if (!ground && !KINDS[kind]) throw new Error(`snow: no such kind: ${kind}`);
  material.onBeforeCompile = (sh, renderer) => {
    own.call(material, sh, renderer);
    let f = put(sh.fragmentShader, 'void main() {', `${PARS}\nvoid main() {`);
    f = ground ? put(f, END, `${groundSnow(ground)}\n${END}`) : put(f, LAMBERT, `${KINDS[kind]}\n${LAMBERT}`);
    sh.fragmentShader = put(f, AIR, `${AIR}\n  reflectedLight.indirectDiffuse *= mix(vec3(1.0), ${v3(SHADE)} * (1.0 + ${NIGHT.toFixed(2)} * lookState.x), gSnow);`);
  };
  material.customProgramCacheKey = () => `snow-${ground ? 'ground' : kind}/${was}/${key.call(material)}`;
  return material;
}

export async function layRoofs(crossings = []) { const sky = lies() && await loadOpenSky(); if (sky) await inSteps(sky.deckSteps(crossings.flatMap((c) => [c.a, c.b].map(([x, z]) => [x, z, c.width / 2 + 0.6])))); }
export const roadsWet = () => (lies() ? 0.29 : 0);

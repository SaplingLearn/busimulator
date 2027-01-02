// What the street is made of: asphalt with stones, wheel tracks, seams, repairs and a few cracks; concrete
// slabs with tooled joints and a tone for each; brick, herringbone, pavers; granite; worn paint; lawn;
// water. One shader for the ground and the markings (groundMaterial), and the same surfaces for the
// kerbs (KERB_GLSL, src/street-kerbs.js) and for the street's close-up parts (closeSurface, src/streets.js).
//
// Rules, as for the walls (src/building-surface.js): the vertex colour is the average, every pattern multiplies
// it by something that averages about 1, is averaged over the pixel, and is gone before its unit goes under a
// pixel, so nothing shimmers. Sizes: docs/streets/surfaces.md. No pattern moves a kerb or a lane: slabs count
// from the kerb line (lookField), wheel tracks and seams from the lanes of the road network, and where the ribbons
// of two streets overlap in a junction their patterns fade out, so that no seam shows.
//
// A ground vertex carries `ground` (FlatBuilder in src/ground.js): kind of surface + where a lane begins (a share of
// its width), half width of the ribbon + 64 x width of a lane in decimetres (0: no lanes), metres along, metres across.
//
// Each pixel is shaded ONCE: the top layer is drawn first and marks the stencil, what lies below is then left out.
//
// Levels (LOOK_LEVEL, src/shader-level.js): 0 low: slabs, joints, courses, wheel tracks, patches, paint, and one texture of blotches;
// 1 medium: the grain of the material, cracks, and relief: joints are cut in with rounded edges, the grain is rough.
// The relief tilts the normal (sRim, sTilt: worked out from the pattern and from the grain that is read anyway), so it
// follows the sun and goes flat in the shade; 2 high and ultra: gum, cracked slabs, moss in the joints, and lookRelief
// (src/look-grain.js) near by: the stones of the asphalt, the broom lines of the concrete, the skin of the bricks with their true
// slopes, crazed asphalt, frayed edges, grit in the gutter; and worn stone shines toward a low sun (gShine).
import * as THREE from 'three';
import { CLOUD_GLSL, cloudUniforms } from './clouds.js';
import { LOOK_GLSL, NEAR_LAMPS, SKY_GLSL, lookUniforms, skyUniforms } from './look.js';
import { MIRROR_GLSL, mirrorUniforms } from './look-mirror.js';
import { MARKS_TILE, MEAN as GRAIN_MEAN, RELIEF_LEAN, RELIEF_MEAN, RELIEF_TILE } from './look-grain.js';
import { PAINT_BODY, PAINT_HEAD, paintPars } from './street-paint.js';
import { snowy } from './snow.js';

const K = { plain: 0, base: 1, slab: 2, flag: 3, road: 4, lot: 5, fresh: 6, paint: 7, brick: 8, herring: 9, brickRoad: 10, paver: 11, granite: 12, soil: 13, gravel: 14, grass: 15, turf: 16, water: 17, litter: 18, ballast: 19, fringe: 20, square: 21 };
/** What a colour of PALETTE (src/ground.js) or MARKING_COLORS (src/markings.js) is made of. One that is not here stays plain. */
export const KIND = {
  base: K.base, outside: K.litter, grass: K.grass, wood: K.grass, pitch: K.turf, water: K.water, parking: K.lot, plaza: K.flag, sidewalk: K.slab, path: K.slab, pathAsphalt: K.lot,
  cycleway: K.gravel, steps: K.granite, road: K.road, laneEdge: K.granite, driveWalk: K.slab, wallCourse: K.paver, kerbBrick: K.brick, roadService: K.lot, walkBrick: K.brick, plazaBrick: K.brick, walkGranite: K.granite, walkBand: K.granite, bedSoil: K.soil, crossing: K.paint, railBed: K.gravel, railTie: K.soil,
  white: K.paint, yellow: K.paint, green: K.paint, seaGreen: K.paint, blue: K.paint, ghost: K.paint, blackout: K.paint, kenmoreAsphalt: K.road,
  granite: K.granite, trackAsphalt: K.fresh, trackBrick: K.brick, buffer: K.herring, charcoal: K.plain, brickBand: K.brick,
  treePit: K.soil, crossBrickA: K.brickRoad, crossBrickB: K.brickRoad, marshPaver: K.square, marshBand: K.square, marshKerb: K.granite, seal: K.plain, sealRing: K.plain, sealBronze: K.plain, // src/marsh-plaza.js
  unionBrick: K.brick, arenaBrick: K.brick, unionCourse: K.plain, kenmorePaver: K.herring, kenmoreBrick: K.brick, kenmoreSoldier: K.brickRoad,
  turfA: K.turf, turfB: K.turf, patioPaver: K.paver, patioJoint: K.granite,
  stuviLawn: K.grass, stuviMulch: K.soil, stuviCourt: K.paver, stuviRing: K.granite, stuviLot: K.lot, stuviBay: K.paint, stuviApron: K.flag,
  cdsSlab: K.slab, cdsPaver: K.paver, cdsBrick: K.brick, cdsBed: K.grass, // src/cds-grounds.js
  kcbBrick: K.brick, kcbCourse: K.brickRoad, kcbMulch: K.soil, kcbLawn: K.grass, kcbGravel: K.gravel, kcbLot: K.lot, kcbBay: K.paint, kcbBlue: K.paint, kcbWalk: K.slab, // src/kcb-grounds.js
  gasAsphalt: K.lot, gasPad: K.plain, gasConcrete: K.plain, gasStrip: K.plain, gasJoint: K.plain, gasStain: K.plain, gasLid: K.plain, // src/gas-station.js
  fieldLine: K.turf, fieldFaint: K.turf, fieldTurf: K.turf, fieldGrass: K.turf, fieldDirt: K.soil, courtLine: K.plain, trackRubber: K.plain, courtClay: K.soil, courtOut: K.plain, courtIn: K.plain, courtAsphalt: K.fresh, // src/sports-fields.js
  coverLot: K.lot, coverCourt: K.slab, coverBrick: K.brick, coverGravel: K.ballast, coverWood: K.litter, coverLawn: K.grass, coverFringe: K.fringe, coverKerb: K.granite, // src/cover.js
  metcalfBrick: K.brick, metcalfSlab: K.slab, metcalfSoil: K.soil, metcalfStep: K.granite, // src/metcalf-plaza.js
};
const KINDS = Object.keys(K).length;
/** Per kind: metres of ground one tile of lookGrain covers, its channel, how strongly it shows. */
const GRAIN = { plain: [1.5, 'g', 0.1], base: [2.2, 'g', 0.24], slab: [2.2, 'g', 0.2], flag: [2.2, 'g', 0.2], road: [0.75, 'r', 0.44], lot: [0.7, 'r', 0.44], fresh: [0.75, 'r', 0.36], paint: [0.75, 'r', 0.44],
  brick: [1.3, 'g', 0.2], herring: [1.3, 'g', 0.2], brickRoad: [1.3, 'g', 0.2], paver: [0.7, 'b', 0.2], granite: [0.6, 'b', 0.3], soil: [0.9, 'r', 0.6], gravel: [1.1, 'r', 0.4], grass: [1.7, 'a', 0.55], turf: [1.7, 'a', 0.3], water: [2.2, 'g', 0], litter: [1.3, 'a', 0.5], ballast: [1.1, 'r', 0.5], fringe: [1.7, 'a', 0.5], square: [0.7, 'b', 0.26] };

const f = (x) => (Number.isInteger(x) ? `${x}.0` : String(x));
const EARTH = new THREE.Color(0x84795a).toArray().map((v) => v.toFixed(4)).join(', '); // coverWood of src/ground.js
const ROUGH = 0.4; // how far the grain leans, for a grain that shows with strength 1

/** Shared by the three shaders. */
const BASE = /* glsl */ `
/** Share of a pixel w wide at r that lies within d / 2 of 0. */
float sLine(float r, float d, float w) { return clamp((min(r + 0.5 * w, 0.5 * d) - max(r - 0.5 * w, -0.5 * d)) / w, 0.0, 1.0); }
float sNear(float x, float s) { return x - s * floor(x / s + 0.5); }
/** Share of a pixel w wide that lies inside an edge, o metres beyond it. Along and across apart: down a road a pixel is long but narrow. */
float sIn(float o, float w) { return clamp(0.5 - o / w, 0.0, 1.0); }
/** A piece of road dug up and closed again; o: metres beyond its sides. x: how much of the pixel it is, y: the tar poured along its edge. */
vec2 sDug(vec2 o, vec2 w) {
  float in_ = sIn(o.x, w.x) * sIn(o.y, w.y);
  return vec2(in_, max(sLine(o.x, 0.07, w.x) * sIn(o.y - 0.035, w.y), sLine(o.y, 0.07, w.y) * sIn(o.x - 0.035, w.x)));
}
/** Rounded edge of a unit, r wide and k deep, o metres in from its joint: how steeply it rises inward, over the pixel.
 *  The two edges at one joint take each other away once a pixel covers both, so it fades by itself. */
float sRim(float o, float r, float k, float w) {
  return k / r * (clamp((min(o + 0.5 * w, r) - max(o - 0.5 * w, 0.0)) / w, 0.0, 1.0) - clamp((min(o + 0.5 * w, 0.0) - max(o - 0.5 * w, -r)) / w, 0.0, 1.0));
}
/** The normal N (view) of a surface with relief. p: from the eye; m: where on the surface, rim: its slope along m. */
vec3 sTilt(vec3 N, vec3 p, vec2 m, vec2 rim) {
  vec3 x = dFdx(p), y = dFdy(p), a = cross(y, N), b = cross(N, x);
  float det = dot(x, a);
  vec2 d = vec2(dot(rim, dFdx(m)), dot(rim, dFdy(m)));
  d *= min(1.0, 0.8 * sqrt(abs(det)) / max(length(d), 1e-9)); // never steeper than some 40 degrees
  return normalize(abs(det) * N - sign(det) * (d.x * a + d.y * b));
}
/** What is left of a paving of small units (h: the size of one) where they are too small to be seen: the lots they came in, a
 *  few tones in ever larger patches, each gone before it is a pixel high itself. So a pattern does not end in a flat sheet. */
float sLots(vec2 g, vec2 w, float h) {
  float c = 0.0, a = 0.13, s = h * 6.0;
  for (int k = 0; k < 3; k++) {
    vec2 id = floor(g / s + 0.31 * float(k)), gone = smoothstep(vec2(0.12), vec2(0.6), w / s);
    c += a * (lookHash(id + 17.0 * float(k + 1)) - 0.5) * (1.0 - max(gone.x, gone.y)); s *= 4.3; a *= 0.8;
  }
  return 1.0 + c;
}
/** Units laid flat, courses along g.x: x length, y height, z joint. Colour over its average.
 *  rim: slope along g, and the share of joint; worn: 0..1 how much grit feet have rubbed into the joints. */
vec3 sBricks(vec2 g, vec2 w, vec3 size, float dark, float worn, out float id, out vec3 rim) {
  float row = floor(g.y / size.y), x = g.x + 0.5 * size.x * mod(row, 2.0), col = floor(x / size.x);
  vec2 q = vec2(x - size.x * (col + 0.5), g.y - size.y * (row + 0.5)), o = 0.5 * size.xy - abs(q);
  id = lookHash(vec2(col, row));
  // gone well before a course is a pixel high: at a flat angle that is what shimmers. And little by little: no line where it ends
  vec2 gone = smoothstep(vec2(0.1), vec2(0.65), w / size.xy);
  float ax = mix(sLine(o.x, size.z, w.x), size.z / size.x, gone.x), ay = mix(sLine(o.y, size.z, w.y), size.z / size.y, gone.y);
  float joint = 1.0 - (1.0 - ax) * (1.0 - ay), seen = 1.0 - max(gone.x, gone.y), id2 = fract(id * 57.3);
  float share = size.z / size.x + size.z / size.y;
  rim = vec3(0.0, 0.0, joint);
  if (LOOK_F > 0.5 && w.y < 0.02) {
    rim.xy = -sign(q) * vec2(sRim(o.x, 0.007, 0.0035, w.x), sRim(o.y, 0.007, 0.0035, w.y)) * (1.0 - gone) * (1.0 - 0.4 * worn);
    rim.xy += (vec2(id2, fract(id * 91.7)) - 0.5) * 0.045 * seen; // none lies quite level
  }
  vec3 c = 1.0 + seen * (0.3 * (id - 0.5) * vec3(1.0, 0.86, 0.8) + 0.1 * (id2 - 0.5) * vec3(0.4, -0.1, -0.4));
  c *= mix(vec3(1.0), vec3(0.66, 0.74, 0.8), seen * step(id2, dark));
  return mix(c * (1.0 + 0.35 * share), vec3(0.62, 0.68, 0.7), joint);
}
/** Bricks in pairs at right angles (herringbone), square cells of h; every unit takes two of them. */
vec3 sHerring(vec2 g, float w, float h, float jointW, float dark, float worn, out vec3 rim) {
  vec2 c = floor(g / h), q = g - h * c, unit;
  vec4 e = vec4(q, h - q); // metres to the cell's sides; the one inside the brick does not count
  float r = mod(c.x - c.y, 4.0);
  if (r < 0.5) { e.z = 9.0; unit = c; }
  else if (r < 1.5) { e.x = 9.0; unit = c - vec2(1.0, 0.0); }
  else if (r < 2.5) { e.y = 9.0; unit = c - vec2(0.0, 1.0) + 0.5; }
  else { e.w = 9.0; unit = c + 0.5; }
  vec2 s = min(e.xy, e.zw); float d = min(s.x, s.y);
  float id = lookHash(unit * 1.7 + 3.0), id2 = fract(id * 57.3), gone = smoothstep(0.1, 0.62, w / h);
  float joint = mix(sLine(d, jointW, w), 1.5 * jointW / h, gone);
  rim = vec3(0.0, 0.0, joint);
  if (LOOK_F > 0.5 && w < 0.02) {
    rim.xy = (step(e.xy, e.zw) * 2.0 - 1.0) * vec2(sRim(s.x, 0.007, 0.0035, w), sRim(s.y, 0.007, 0.0035, w)) * (1.0 - gone) * (1.0 - 0.4 * worn);
    rim.xy += (vec2(id2, fract(id * 91.7)) - 0.5) * 0.045 * (1.0 - gone);
  }
  vec3 t = 1.0 + (1.0 - gone) * 0.28 * (id - 0.5) * vec3(1.0, 0.86, 0.8);
  t *= mix(1.0 - 0.26 * step(id2, dark), 1.0 - 0.26 * dark, gone) / (1.0 - 0.26 * dark); // (single darker stones, not blots)
  return mix(t * (1.0 + 0.4 * jointW / h), vec3(0.62, 0.68, 0.7), joint);
}
`;

/** Wet ground: a film of water that darkens what is porous, and pools in the low places. wetLight() is what they mirror. */
export const WET_GLSL = /* glsl */ `
${SKY_GLSL}
${CLOUD_GLSL}
${MIRROR_GLSL}
uniform float lookWet;
uniform vec4 lookNearLamps[${NEAR_LAMPS}];
float gPool = 0.0, gFilm = 0.0;   // share of the pixel under a pool; how much of a film lies on the rest
vec2 gTilt = vec2(0.0);           // slope of the stones that look out of the film
/** p: world; E: from the eye to it. a: how much of the ground's own colour is lost under the mirror. */
vec4 wetLight(vec3 p, vec3 E, float px) {
  float dist = length(E); vec3 V = -E / dist;
  float rough = 1.0 - gPool, calm = smoothstep(0.0, 0.6, gPool);
  vec3 N = normalize(vec3(gTilt.x * rough, 1.0, gTilt.y * rough)), R = reflect(-V, N); R.y = abs(R.y);
  float F = 0.02 + 0.98 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);
  float share = F * mix(gFilm * 0.42, 1.0, calm);
  if (share < 0.004) return vec4(0.0);
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), open;
  vec4 m = lookMirror(p + vec3(0.0, 0.02, 0.0), R, 140.0, clamp(rough * 0.9 + 0.1, 0.0, 1.0), jitter, open);
  vec3 sky = lookSky(R);
  sky = cloudsLit(sky, cloudAt(R, 3.0 * rough), R, skyHorizon, skyZenith, skySunC, skyGlow, skySun, skyTwilight, skySunVis) * mix(0.42, 1.0, open);            // beside the picture there are more often walls than sky
  vec3 c = mix(sky, m.rgb, m.a);
  c += lookGlint(R, mix(90.0, 1400.0, calm)) * mix(0.8, 7.0, calm) * (1.0 - m.a) * open;
  if (lookState.x > 0.05) for (int i = 0; i < ${NEAR_LAMPS}; i++) { // a lamp stands in the wet as a column of light toward the eye
    vec4 L = lookNearLamps[i]; if (L.w <= 0.0) continue;
    vec3 l = L.xyz - p; float d = length(l); vec3 H = normalize(l / d + V);
    vec2 s = H.xz / max(H.y, 0.05) + gTilt * rough, a = normalize(V.xz + 1e-5);
    float along = dot(s, a), across = dot(s, vec2(-a.y, a.x)), w = mix(0.012, 0.0006, calm);
    c += vec3(1.0, 0.80, 0.55) * (exp(-along * along / (w * 5.0) - across * across / (w * 0.45)) * L.w * lookState.x * mix(1.6, 6.0, calm) / (1.0 + d * d * 0.0006));
  }
  return vec4(c * share, share);
}
`;

/** Mown grass. The flat ground has it, and what is laid on it: the lawns of the front gardens (src/foliage.js) and the noise
 *  bank (src/streets/mesh-kit.js), or each would be a lawn of another make. After lights_lambert_pars_fragment; it wants lookGrain and lookMarks. */
export const LAWN_GLSL = /* glsl */ `
/** Near by single blades, dark down between them; from a few steps on tufts, then only patches, drier and lusher.
 *  P metres in the world, Dx and Dy from one pixel to the next, E from the eye to it; mid, slow: lookMarks; dry: 0 on a playing field. lean: how the blades tilt, 0 from afar. */
vec3 lawnAt(vec3 c, vec2 P, vec2 Dx, vec2 Dy, vec3 E, float mid, float slow, float dry, out vec2 lean) {
  float px = max(length(Dx), length(Dy)), see = 1.0 - smoothstep(0.008, 0.034, px); lean = vec2(0.0);
  c *= vec3(0.77, 0.71, 0.86); // (the palette's green is that of a map)
  vec4 T = textureGrad(lookMarks, P.yx / 3.1 + 0.17, Dx.yx / 3.1, Dy.yx / 3.1); float tuft = T.b - 0.5;
  c *= (1.0 + 0.4 * tuft) * (1.0 + 0.16 * mid + 0.16 * slow);
  c = mix(c, c * vec3(0.84, 0.97, 0.86), smoothstep(0.02, 0.3, tuft - 0.5 * slow));
  c = mix(c, c * vec3(1.09, 1.0, 0.86), dry * smoothstep(0.0, 0.5, slow + 0.7 * mid + 0.3 * tuft));
  if (see > 0.0 && LOOK_F < 0.5) { // low: the same blades, looked up once
    float k = smoothstep(0.06, 0.8, textureGrad(lookGrain, P, Dx, Dy).a); c = mix(c, c * mix(vec3(0.60, 0.66, 0.58), vec3(1.78, 1.70, 1.52), k), see);
  } else if (see > 0.0) {
    const mat2 R = mat2(0.799, 0.602, -0.602, 0.799) / 1.27; // the same blades once more, turned, so that no tile is seen again
    vec2 to = E.xz / max(abs(E.y), 0.5 * length(E.xz)) * 0.022; // the tips stand nearer to the eye than the earth between them
    float h = ${f(GRAIN_MEAN.grass)} - 1.0 + 2.0 * max(textureGrad(lookGrain, P, Dx, Dy).a, textureGrad(lookGrain, R * P, R * Dx, R * Dy).a - 0.03);
    vec2 Q = P - to * (1.0 - h) * see;
    float a = textureGrad(lookGrain, Q, Dx, Dy).a; h = ${f(GRAIN_MEAN.grass)} - 1.0 + 2.0 * max(a, textureGrad(lookGrain, R * Q, R * Dx, R * Dy).a - 0.03);
    float k = smoothstep(0.08, 0.92, h); vec3 blade = c * mix(vec3(0.42, 0.50, 0.40), vec3(1.88, 1.80, 1.58), k); // (so far as it averages out it is c)
    c = mix(c, blade, see);
    if (px < 0.007) lean = vec2(textureGrad(lookGrain, Q + vec2(0.004, 0.0), Dx, Dy).a - a, textureGrad(lookGrain, Q + vec2(0.0, 0.004), Dx, Dy).a - a) * 1.1 * (1.0 - smoothstep(0.003, 0.007, px));
  }
  return c * mix(vec3(1.0), vec3(0.62, 0.62, 0.64), lookState.x); // after dark the light comes from the side: it catches the tips, and between the blades it is dark
}
/** The same for what is not the flat ground: W, where it is in the world. */
vec3 lawnAt(vec3 c, vec3 W, vec2 Dx, vec2 Dy, out vec2 lean) {
  float mid = textureGrad(lookMarks, W.xz / ${f(MARKS_TILE)}, Dx / ${f(MARKS_TILE)}, Dy / ${f(MARKS_TILE)}).b - 0.5, slow = textureLod(lookMarks, W.zx / 71.0 + 0.3, 1.0).b - 0.5;
  return lawnAt(c, W.xz, Dx, Dy, W - cameraPosition, mid, slow, 1.0, lean);
}
`;

const pars = /* glsl */ `
${LOOK_GLSL}
${BASE}
${LAWN_GLSL}
${WET_GLSL}
vec3 gE; float gPx;
flat varying vec2 vMade;
varying vec2 vOn;
float gShade = 1.0;      // light lost in joints and gutters
float gOpen = 1.0;       // share of the sky seen beside a wall
vec2 gSlope = vec2(0.0); // relief: how the ground rises along the world's x and z
float gShine = 0.0;      // how smooth it is worn: what it throws toward the eye of a low sun
uniform sampler2DArray lookRelief;
/** One layer of lookRelief at m, metres. rg slope, b tone round 0, a height. */
vec4 sRelief(vec2 m, vec2 dx, vec2 dy, int layer) {
  const vec4 tile = vec4(${RELIEF_TILE.map((v) => (1 / v).toFixed(6)).join(', ')}); const vec3 mean = vec3(${RELIEF_MEAN.map((v) => v.toFixed(3)).join(', ')});
  float t = tile[layer]; vec4 r = textureGrad(lookRelief, vec3(m * t, float(layer)), dx * t, dy * t);
  return layer > 2 ? r : vec4((r.rg * 2.0 - 1.0) * ${RELIEF_LEAN.toFixed(2)}, r.b - mean[layer], r.a);
}
`;

const body = /* glsl */ `
#include <color_fragment>
{
  vec3 E = lookFromEye(vViewPosition);
  vec2 P = cameraPosition.xz + E.xz, Dx = dFdx(E.xz), Dy = dFdy(E.xz), g = vOn;
  vec2 W = max(vec2(length(vec2(dFdx(g.x), dFdy(g.x))), length(vec2(dFdx(g.y), dFdy(g.y)))), vec2(1e-4));
  float px = max(max(length(Dx), length(Dy)), 1e-4); // the pixel on the ground, its longer side
  int kind = int(vMade.x);
  float lane = floor(vMade.y / 64.0) * 0.1, halfW = mod(vMade.y, 64.0);
  const bool mid_ = LOOK_LEVEL > 0, full = LOOK_LEVEL > 1;
  vec2 F = textureLod(lookField, lookAt(P), 0.0).rg;
  float edge = F.r;                                     // metres to the kerb line, below 0 on the road
  vec4 M = textureGrad(lookMarks, P / ${f(MARKS_TILE)}, Dx / ${f(MARKS_TILE)}, Dy / ${f(MARKS_TILE)});
  float mid = M.b - 0.5, slow = 0.0, grain = 0.0;
  vec2 gx = vec2(dFdx(g.x), dFdy(g.x)), gy = vec2(dFdx(g.y), dFdy(g.y)), ey = vec2(dFdx(edge), dFdy(edge)); // for the relief below
  float turn_ = Dx.x * Dy.y - Dx.y * Dy.x; turn_ = abs(turn_) < 1e-12 ? 1e-12 : turn_;
  vec2 rough = vec2(0.0); vec3 rim = vec3(0.0); // lean of the grain (world), -1..1; slope of the pattern along g, and share of joint
  slow = textureLod(lookMarks, P.yx / 71.0 + 0.3, 1.0).b - 0.5;
#ifdef MARKS
  ${PAINT_HEAD}
#endif
  // the skin near by: lift 0..1 how far a stone stands up, skin its slope (world), A what has aged (lookRelief's last layer), smooth_ 0..1 filled or worn even
  bool road_ = kind >= ${K.road} && kind <= ${K.paint}, stone_ = road_ || kind <= ${K.flag} || kind == ${K.brick} || kind == ${K.brickRoad} || kind == ${K.herring};
  float near_ = full && stone_ ? 1.0 - smoothstep(0.02, 0.045, px) : 0.0, lift = 0.38, smooth_ = 0.0; vec2 skin = vec2(0.0), face = vec2(0.0); vec4 A = vec4(1.0, 1.0, 0.5, 0.0);
  if (near_ > 0.0) {
    A = mix(A, sRelief(P, Dx, Dy, 3), near_);
    if (road_) { vec4 R = sRelief(P, Dx, Dy, 0); grain = 0.82 * R.b; lift = R.a; skin = R.rg; }
  }
  vec2 dA = vec2(dFdx(A.r), dFdy(A.r)) * 0.04, rimA = vec2(0.0);
  if (mid_ && !(road_ && near_ >= 1.0)) {
    vec3 gk = gGrain[kind];
    vec4 G = textureGrad(lookGrain, P / gk.x, Dx / gk.x, Dy / gk.x) * 2.0 - 1.0;
    vec4 ch = vec4(equal(ivec4(0, 1, 2, 3), ivec4(int(gk.y))));
    rough = G.rb * (1.0 - near_); // two grains that know nothing of each other: which way the stone here leans
    grain = mix(dot(G, ch) * gk.z, grain, road_ ? near_ : 0.0);
  }
  vec3 tint = diffuseColor.rgb, c = tint;
  // where people walk: clear of the kerb and of the walls. Grit fills the joints there, soles rub the stones smooth
  float tread = mid_ ? smoothstep(0.35, 1.2, edge) * smoothstep(0.25, 1.1, F.g) * clamp(0.75 + 0.9 * mid + 0.8 * slow, 0.0, 1.0) : 0.6;
  if (kind >= ${K.road} && kind <= ${K.paint}) {
    bool main_ = kind == ${K.road}, paint_ = kind == ${K.paint};
    if (paint_) c = gAsphalt; // what is under it comes first, then PAINT_BODY
    c *= 1.0 + grain + 0.3 * slow + 0.24 * mid;
    if (mid_) { // worn bare in blotches a step or two wide, and stained
      float b1 = textureGrad(lookMarks, P / 5.3 + 0.21, Dx / 5.3, Dy / 5.3).b - 0.5, b2 = textureGrad(lookMarks, P.yx / 17.0 + 0.63, Dx.yx / 17.0, Dy.yx / 17.0).b - 0.5;
      c *= (1.0 + 0.2 * b1) * (1.0 - 0.2 * smoothstep(0.05, 0.22, b2 + 0.3 * b1));
    }
    float whose = 0.0, wheel = 0.0, torn = 0.0; // 1: a street's own lanes; 1: tyres run here
    if (lane > 0.0) {
      // in a junction, where the kerb is farther than the ribbon's own side, a street's own pattern fades out
      float own = 1.0 - smoothstep(0.3, 2.0, -edge - (halfW - abs(g.y)));
      float u = g.y / lane - fract(vMade.x) / 0.95, x = (fract(u) - 0.5) * lane + 0.1 * slow;
      whose = own;
      if (own > 0.0) {
        float t = abs(x) - 0.85, driven = own * smoothstep(1.2, 2.6, -edge), age = 0.5;
        if (mid_) {
          // laid a stretch at a time, each half of the road by itself: the new is dark and whole, the old pale and mended
          float side = step(0.0, g.y), from = g.x + 31.0 * side, y = (fract(u) - 0.5) * lane, tar = 0.0;
          age = lookHash(vec2(floor(from / 83.0), 3.0 + side + floor(halfW * 3.0)));
          c *= 1.0 + own * 0.36 * (age - 0.55);
          tar = sLine(sNear(from, 83.0) + 0.03 * mid, 0.05, W.x);
          float old = smoothstep(0.25, 0.6, age), w1 = textureLod(lookMarks, vec2(g.x / 23.0, 0.31 + 0.17 * side), 0.0).b - 0.5;
          { // a trench along the lane, for a pipe
            vec2 id = vec2(floor(g.x / 67.0), floor(u)); float h = lookHash(id + 19.0);
            if (h < 0.4) {
              vec2 size = vec2(8.0 + 20.0 * fract(h * 37.0), 0.42 + 0.25 * fract(h * 71.0));
              vec2 d = sDug(abs(vec2(g.x - 67.0 * (id.x + 0.5), y) - (vec2(fract(h * 113.0), fract(h * 151.0)) - 0.5) * (vec2(66.0, lane - 0.3) - 2.0 * size)) - size, W);
              c *= 1.0 + own * d.x * (fract(h * 211.0) < 0.65 ? -0.25 : 0.15); tar = max(tar, 0.8 * d.y); M.r = mix(M.r, 1.0, own * d.x);
            }
          }
          { // and one from the main to a house
            float id = floor(from / 29.0), h = lookHash(vec2(id, 41.0 + side));
            if (h < 0.4) {
              vec2 d = sDug(vec2(abs(from - 29.0 * (id + 0.2 + 0.6 * fract(h * 37.0))) - 0.4 - 0.25 * fract(h * 71.0), 0.7 - abs(g.y)), W);
              c *= 1.0 + own * d.x * (fract(h * 211.0) < 0.5 ? -0.24 : 0.14); tar = max(tar, 0.8 * d.y); M.r = mix(M.r, 1.0, own * d.x);
            }
          }
          { // cold winters tear the road across, and it opens beside the lines: sealed with a band of tar
            float id = floor(from / 11.0), h = lookHash(vec2(id, 67.0 + side)), bend = textureLod(lookMarks, vec2(g.y / 11.0, id * 0.37), 0.0).b - 0.5;
            if (h < 0.55 * old) tar = max(tar, sLine(from - 11.0 * (id + 0.25 + 0.5 * fract(h * 37.0)) - 1.5 * bend + 0.05 * grain, 0.05 + 0.06 * fract(h * 71.0), W.x) * step(fract(h * 113.0) * 0.8 - 0.4, abs(fract(u) - 0.5)));
            tar = max(tar, 0.85 * old * smoothstep(-0.04, 0.02, w1) * sLine(sNear(u * lane, lane) + 0.2 + 0.5 * w1 + 0.04 * grain, 0.075, W.y));
          }
          { // somebody braked hard
            vec2 id = vec2(floor(g.x / 43.0), floor(u) + 0.5); float h = lookHash(id + 83.0), len = 3.0 + 5.0 * fract(h * 37.0), a = g.x - 43.0 * (id.x + 0.5);
            if (h < 0.12) c *= 1.0 - own * 0.3 * smoothstep(-len, 0.3 * len, a) * sIn(a - len, max(W.x, 0.6)) * sLine(abs(y + 0.3 * (fract(h * 71.0) - 0.5) + 0.02 * a) - 0.78, 0.19, W.y);
          }
          c *= 1.0 - own * 0.58 * tar; smooth_ = max(smooth_, 0.85 * own * tar);
        }
        wheel = driven * exp(-t * t * 6.0);
        c *= 1.0 + driven * (0.09 * exp(-t * t * 8.0) - 0.15 * exp(-x * x * 5.0) * (0.7 + mid));  // polished where tyres roll, oil between
        c *= 1.0 - own * 0.32 * sLine(sNear(u * lane, lane) + 0.03 * mid, 0.009, max(px, 0.004)) * (1.0 - smoothstep(0.02, 0.09, px)); // the paver's seam
        // repairs: rectangles of another mix, cut square with a saw, their edge sealed. Few
        vec2 cell = vec2(31.0, lane), id = floor(vec2(g.x / cell.x, u)), q = vec2(g.x - cell.x * (id.x + 0.5), (fract(u) - 0.5) * lane);
        float h = lookHash(id + 7.0);
        if (h < 0.075) {
          vec2 size = vec2(0.5 + 1.4 * lookHash(id + 1.3), 0.35 + 0.7 * lookHash(id + 2.7));
          vec2 o = abs(q - (vec2(lookHash(id + 4.1), lookHash(id + 5.9)) - 0.5) * (cell - 2.0 * size) * 0.8) - size;
          float e = max(o.x, o.y), in_ = own * clamp(0.5 - e / max(px, 0.01), 0.0, 1.0);
          c *= mix(1.0, fract(h * 91.0) < 0.6 ? 0.82 : 1.1, in_);
          c *= 1.0 - own * 0.4 * sLine(e, 0.02, max(px, 0.006)) * min(1.0, 0.03 / px);
          M.r = mix(M.r, 1.0, in_);
        }
      }
    }
    float loose = kind == ${K.fresh} ? 0.0 : 1.0 - whose; // junctions and parking lots, where no lane says how things lie
    if (mid_ && loose > 0.01) {
      const mat2 TURN = mat2(0.985, 0.174, -0.174, 0.985); // near enough the way the avenue runs
      vec2 A = TURN * P, wa = vec2(length(vec2((TURN * Dx).x, (TURN * Dy).x)), length(vec2((TURN * Dx).y, (TURN * Dy).y))) + 1e-4;
      for (int k = 0; k < 2; k++) { // small ones, and wide ones under them
        vec2 cell = k == 0 ? vec2(23.0, 15.0) : vec2(9.5, 7.0), id = floor(A / cell + 0.37 * float(k)); float h = lookHash(id + 5.0 + 31.0 * float(k));
        if (h > 0.55) continue;
        vec2 size = cell * (k == 0 ? vec2(0.2, 0.12) : vec2(0.08, 0.07)) + cell * vec2(0.26, 0.24) * vec2(fract(h * 37.0), fract(h * 71.0));
        vec2 d = loose * sDug(abs(A - (id + 0.5 - 0.37 * float(k)) * cell - (vec2(fract(h * 113.0), fract(h * 151.0)) - 0.5) * (cell - 2.0 * size - 0.2)) - size, wa);
        c *= (1.0 + d.x * (fract(h * 211.0) < 0.6 ? -0.22 : 0.14)) * (1.0 - 0.5 * d.y); M.r = mix(M.r, 1.0, d.x);
      }
    }
    if (mid_ && kind == ${K.lot}) { // where cars stand they drip
      vec2 id = floor(P / 2.7); float h = lookHash(id + 9.0);
      if (h < 0.3) {
        vec2 o = P - 2.7 * (id + 0.25 + 0.5 * vec2(fract(h * 71.0), fract(h * 113.0))); float r = 0.07 + 0.16 * fract(h * 37.0);
        float d = length(o) + 0.5 * r * (textureLod(lookMarks, P / 1.7, 1.0).b * 4.0 - 2.0) + 0.05 * grain;
        c *= 1.0 - (0.16 + 0.16 * fract(h * 151.0)) * (1.0 - smoothstep(0.3 * r - 0.5 * px, r + 0.5 * px, d)) * min(1.0, 0.3 / px);
      }
    }
    if (mid_ && px < 0.3 && kind != ${K.fresh}) { // cracks: here and there, thin; the widest sealed with a narrow band of tar
      float where_ = smoothstep(0.0, 0.12, slow + 0.4 * mid + (kind == ${K.lot} ? 0.1 : 0.0));
      if (where_ > 0.0) {
        bool tarred = slow > (kind == ${K.lot} ? 0.05 : 0.09);
        where_ *= smoothstep(0.46, 0.53, textureLod(lookMarks, P / (tarred ? 14.0 : 6.1) + 0.7, 0.0).b);  // broken off, so that they never close to a net
        if (!tarred) where_ *= 1.0 - smoothstep(0.06, 0.1, px);
        float d = M.r * 0.25 + 0.012 * abs(grain), wide = tarred ? 0.06 : 0.005;
        float in_ = where_ * clamp(0.5 - (d - 0.5 * wide) / max(px, 0.006), 0.0, 1.0) * min(1.0, wide / px + 0.05);
        c *= 1.0 - (tarred ? 0.5 : 0.45) * in_; if (tarred) smooth_ = max(smooth_, 0.85 * in_); else torn = in_;
      }
    }
    if (near_ > 0.0) {
      // crazed where the ground gives: a net of fine cracks, most under the wheels, a few stones gone out of it
      float craze = near_ * smoothstep(0.1, 0.24, slow + 0.45 * mid + 0.1 * wheel + (kind == ${K.lot} ? 0.03 : 0.0)) * (1.0 - smooth_) * (kind == ${K.fresh} ? 0.0 : 1.0), d = A.r * 0.04;
      float line = clamp(0.5 - (d - 0.0016) / max(px, 0.003), 0.0, 1.0) * min(1.0, 0.004 / px + 0.15);
      c *= 1.0 - craze * (0.5 * line + 0.1 * (1.0 - smoothstep(0.0, 0.5, A.r)));
      torn = max(torn, craze * line);
      rimA = craze * sRim(d, 0.006, 0.003, max(px, 0.003)) * dA;
      // the edge at the kerb is never cut clean: it frays, and what the wheels throw aside lies there
      if (kind != ${K.fresh}) {
        float lie = smoothstep(-0.7, -0.03, edge) * step(edge, 0.3), fray = near_ * smoothstep(0.0, 0.07, A.b - 0.58 + min(edge, 0.0) * 1.1) * step(edge, 0.2) * step(-0.45, edge);
        c *= 1.0 - 0.24 * fray * (0.6 + 0.8 * lift);
        float grit = near_ * smoothstep(0.1, 0.4, A.a) * clamp(lie * (0.5 + 1.6 * mid) + 0.12 * loose * smoothstep(0.0, 0.2, slow), 0.0, 1.0);
        c = mix(c, vec3(0.30, 0.262, 0.215) * (0.45 + 0.9 * A.a), 0.75 * grit);
      }
    }
    if (kind == ${K.lot}) { // never swept along the walls: dust, moss, damp out of the brick
      float foot = exp(-F.g * 1.5);
      c *= 1.0 - 0.2 * foot;
      c = mix(c, c * vec3(0.86, 0.86, 0.68), smoothstep(0.35, 0.8, foot + 0.9 * mid));
    }
    if (kind != ${K.fresh} && kind != ${K.lot}) { // the gutter: dust, damp and leaves
      float gut = smoothstep(-0.45, -0.02, edge) * step(edge, 0.4);
      c = mix(c, c * vec3(0.84, 0.77, 0.66), gut * clamp(0.7 + 1.6 * mid, 0.2, 1.0));
      gShade *= 1.0 - 0.25 * smoothstep(-0.14, 0.0, edge) * step(edge, 0.4);
    }
#ifdef MARKS
    if (paint_) {${PAINT_BODY}    }
#else
    if (paint_) { // gone first on the stones that stand up, and here and there in patches
      float wear = 0.42 + 0.7 * mid + 0.7 * slow + 0.55 * grain;
      c = mix(c, tint * (1.0 + 0.1 * mid + 0.12 * grain), 1.0 - 0.8 * smoothstep(0.5, 0.85, wear));
    }
#endif
    gShine = 0.35 + 0.35 * wheel + 0.5 * smooth_;
  } else if (kind <= ${K.flag}) {
    if (near_ > 0.0) { vec4 R = sRelief(g, vec2(gx.x, gy.x), vec2(gx.y, gy.y), 1); face = R.rg * near_ * (1.0 - 0.5 * tread); grain += 0.8 * near_ * R.b * (1.0 - 0.35 * tread); }
    c *= 1.0 + grain * (1.0 - 0.3 * tread) + 0.12 * slow + 0.1 * mid + 0.05 * (tread - 0.6);
    // (bare ground beside a street or a house is poured in slabs as well)
    if (kind >= ${K.slab} || (kind == ${K.base} && (F.g < 6.5 || (edge > 0.0 && edge < 8.5)))) {
      float s = kind == ${K.flag} ? 1.2 : 1.5;
      float corner = 0.0;
      if (kind <= ${K.slab} && edge > 0.0 && edge < 7.6 && max(W.x, W.y) < s) { // slabs count from the back of the kerb, where that runs straight on
        // N: away from the kerb, T: along it. Bent more than a street bends (radius under 20 m), it is a corner
        vec2 d = vec2(dFdx(g.x), dFdy(g.x)), own = vec2(d.x * Dy.y - d.y * Dx.y, d.y * Dx.x - d.x * Dy.x), N = vec2(ey.x * Dy.y - ey.y * Dx.y, ey.y * Dx.x - ey.x * Dy.x); N /= max(length(N), 1e-12);
        vec2 T = 1.5 * vec2(-N.y, N.x); float bend = abs(textureLod(lookField, lookAt(P - T), 0.0).r + textureLod(lookField, lookAt(P + T), 0.0).r - 2.0 * edge);
        if (bend > 0.12) corner = 1.0 - smoothstep(5.0, 7.0, edge); // round a corner the walk is poured in one piece with the ramps
        else if (abs(dot(own, N)) < 0.09 * length(own)) { g.y = edge - 0.15; gy = ey; } // (paving that lies askew to the kerb keeps its own joints)
      }
      vec2 id = floor(g / s), q = g - s * (id + 0.5), o = 0.5 * s - abs(q);
      float h = lookHash(id * 1.7 + 11.0), h2 = fract(h * 57.3), wide = max(W.x, W.y) / s;
      float seen = (1.0 - corner) * (1.0 - smoothstep(0.35, 0.9, wide));
      c *= 1.0 + seen * (0.13 * (h - 0.5) + (h2 < 0.05 ? 0.09 : 0.0));           // each cast by itself; one in twenty anew
      { vec2 bay = floor(id / 4.0); float b_ = lookHash(bay * 1.3 + 29.0); c *= 1.0 + (1.0 - corner) * (1.0 - smoothstep(0.1, 0.5, wide * 0.25)) * 0.08 * (b_ - 0.5); } // sixteen in one day's pour
      c = mix(c, c * vec3(1.04, 0.98, 0.9), seen * step(0.94, h2));
      float e = min(o.x, o.y);
      c *= 1.0 + 0.04 * smoothstep(0.07, 0.05, e) * (1.0 - smoothstep(0.012, 0.04, px)); // the smooth rim beside a joint
      vec2 jw = (1.0 - corner) * (1.0 - smoothstep(vec2(0.1), vec2(0.5), W / s));
      float groove = max(sLine(o.x, 0.01, W.x) * jw.x, sLine(o.y, 0.01, W.y) * jw.y);
      c *= 1.0 - 0.5 * groove;
      c *= 1.0 - 0.13 * max(sLine(o.x, 0.09, W.x + 0.05) * jw.x, sLine(o.y, 0.09, W.y + 0.05) * jw.y);    // and the dirt that lies along it: seen from farther off
      if (mid_ && px < 0.03) rim = vec3(-sign(q) * vec2(sRim(o.x, 0.012, 0.005, W.x), sRim(o.y, 0.012, 0.005, W.y)) * jw + (vec2(h2, fract(h * 91.7)) - 0.5) * 0.012 * seen, groove);
      if (full && px < 0.03) { // gum trodden flat: two sizes of loose cells, so that no row of it shows
        vec2 gc = floor(P / 1.9 + 0.35 * slow), gq = P / 1.9 + 0.35 * slow - gc; float gh_ = lookHash(gc + 0.5);
        if (gh_ < 0.3) {
          float r = 0.01 + 0.012 * fract(gh_ * 31.0), d = 1.9 * length(gq - 0.05 - 0.9 * vec2(fract(gh_ * 97.0), fract(gh_ * 213.0))) + 0.01 * mid;
          c *= 1.0 - 0.24 * clamp((r - d) / max(px, 0.004) + 0.5, 0.0, 1.0);
        }
        // a corner knocked off, one in seven or so; a hairline through the slab where the ground has moved
        float knock = o.x + o.y - 0.05 - 0.09 * fract(h * 311.0) * A.b, lost = seen * near_ * step(fract(h * 127.0 + step(0.0, q.x) * 0.37 + step(0.0, q.y) * 0.59), 0.13) * clamp(0.5 - knock / max(px, 0.004), 0.0, 1.0);
        c *= 1.0 - lost * (0.22 + 0.2 * A.b); face *= 1.0 - lost; face += lost * (A.rb - 0.5) * 0.5;
        if (h2 > 0.72) c *= 1.0 - 0.34 * seen * near_ * clamp(0.5 - (A.g * 0.06 - 0.0009) / max(px, 0.002), 0.0, 1.0) * min(1.0, 0.0025 / px + 0.05);
        if (h > 0.96) c *= 1.0 - 0.4 * clamp(0.5 - (M.r * 0.25 - 0.002) / max(px, 0.005), 0.0, 1.0) * min(1.0, 0.005 / px + 0.1); // a cracked slab
      }
      c *= 1.0 - 0.07 * smoothstep(0.1, 0.3, slow + 0.7 * mid);                   // damp and spills
    }
    c *= 1.0 - 0.12 * exp(-F.g * 2.4);                                            // dirt along the foot of the houses
    gShine = 0.12 + 0.2 * tread;
  } else if (kind == ${K.brick} || kind == ${K.brickRoad}) {
    float id; bool turn = kind == ${K.brickRoad};
    vec3 b = sBricks(turn ? g.yx : g, turn ? W.yx : W, vec3(0.206, 0.104, 0.004), 0.05, tread, id, rim);
    if (turn) rim.xy = rim.yx;
    if (near_ > 0.0) { // every brick has a face of its own; some have sunk, a few lost a corner
      vec4 R = sRelief(g + 7.3 * vec2(id, fract(id * 91.7)), vec2(gx.x, gy.x), vec2(gx.y, gy.y), 2); face = R.rg * near_ * (1.0 - 0.6 * tread) * (1.0 - rim.z); grain += 0.85 * near_ * R.b * (1.0 - 0.4 * tread);
      c *= 1.0 - near_ * (1.0 - rim.z) * (0.13 * step(0.93, fract(id * 23.7)) + 0.3 * step(0.8, fract(id * 41.3)) * smoothstep(0.03, 0.1, A.b - 0.66));
    }
    gShine = 0.1 + 0.3 * tread;
    c *= b * sLots(g, W, 0.15) * (1.0 + grain + 0.2 * slow + 0.16 * mid + 0.07 * (tread - 0.6));
  } else if (kind == ${K.herring}) {
    mat2 turn = mat2(0.70711, -0.70711, 0.70711, 0.70711);
    vec3 b = sHerring(turn * g, max(W.x, W.y), 0.104, 0.004, 0.16, tread, rim);
    rim.xy = rim.xy * turn;
    if (near_ > 0.0) { vec4 R = sRelief(g, vec2(gx.x, gy.x), vec2(gx.y, gy.y), 2); face = R.rg * near_ * (1.0 - 0.6 * tread) * (1.0 - rim.z); grain += 0.85 * near_ * R.b * (1.0 - 0.4 * tread); }
    gShine = 0.1 + 0.3 * tread;
    c *= b * sLots(g, W, 0.15) * (1.0 + grain + 0.2 * slow + 0.16 * mid + 0.07 * (tread - 0.6));
    if (edge < -0.3) { // a whole crossing of them: laid in fields between courses of darker stone, which show from far off, and greyed by tyres
      vec2 line_ = vec2(sLine(sNear(g.x, 4.6), 0.22, W.x), sLine(sNear(g.y, 4.6), 0.22, W.y)) * (1.0 - smoothstep(vec2(0.5), vec2(2.2), W));
      c *= 1.0 - 0.24 * max(line_.x, line_.y); c *= 0.95 + 0.42 * slow + 0.3 * mid;
    }
  } else if (kind == ${K.paver} || kind == ${K.square}) { // square: Marsh Plaza's, each its own pink or grey
    vec2 s = vec2(kind == ${K.square} ? 0.61 : 0.92, 0.61), id = floor(g / s), q = g - s * (id + 0.5), o = 0.5 * s - abs(q);
    float h = lookHash(id * 1.7 + 11.0), gone = smoothstep(0.25, 0.7, max(W.x / s.x, W.y / s.y));
    c *= (1.0 + grain + 0.12 * slow + 0.1 * mid) * (1.0 + 0.15 * (h - 0.5) * (1.0 - gone));
    if (kind == ${K.square}) c *= 1.0 + (1.0 - gone) * (fract(h * 57.3) - 0.5) * vec3(0.16, 0.02, -0.06);
    float groove = max(sLine(o.x, 0.007, W.x), sLine(o.y, 0.007, W.y)) * (1.0 - gone);
    c *= 1.0 - 0.4 * groove;
    if (mid_ && px < 0.03) rim = vec3(-sign(q) * vec2(sRim(o.x, 0.006, 0.0025, W.x), sRim(o.y, 0.006, 0.0025, W.y)) + (vec2(h, fract(h * 91.7)) - 0.5) * 0.016 * (1.0 - gone), groove);
  } else if (kind == ${K.granite}) {
    c *= 1.0 + grain + 0.1 * slow;
    float q = sNear(g.x, 2.1), groove = sLine(q, 0.01, W.x) * (1.0 - smoothstep(0.02, 0.1, W.x));
    c *= 1.0 - 0.35 * groove;
    if (mid_ && px < 0.03) rim = vec3(sign(q) * sRim(abs(q), 0.01, 0.005, W.x), 0.0, groove);
  } else if (kind == ${K.water}) {
    float a = textureLod(lookMarks, P / 31.0, 2.0).b + textureLod(lookMarks, P.yx / 7.0 + 0.4, 2.0).b - 1.0;
    c *= 1.0 + 0.3 * a * exp(-px * 0.7);
  } else if (kind == ${K.soil} || kind == ${K.gravel}) {
    c *= 1.0 + grain + 0.24 * mid + 0.16 * slow;
  } else if (kind == ${K.litter} || kind == ${K.fringe}) { // under trees: old leaves on bare earth, and low green in between, never cut
    vec3 lawn_ = c; if (kind == ${K.fringe}) tint = vec3(${EARTH});
    float b1 = textureGrad(lookMarks, P / 3.7 + 0.37, Dx / 3.7, Dy / 3.7).b - 0.5, low = smoothstep(-0.12, 0.16, 0.8 * mid + 0.9 * slow + 0.6 * b1);
    c = mix(tint * vec3(1.06, 0.95, 0.83) * (1.0 + 0.8 * grain), tint * vec3(0.7, 1.04, 0.56) * (1.0 + 1.25 * grain), low) * (1.0 + 0.3 * b1 + 0.2 * slow);
    if (mid_ && px < 0.06) { // leaves that lie by themselves
      vec2 id = floor(P / 0.14); float h = lookHash(id + 23.0), a = 6.2832 * fract(h * 71.0);
      vec2 q = P - 0.14 * (id + 0.35 + 0.3 * vec2(fract(h * 37.0), fract(h * 113.0))); q = vec2(q.x * cos(a) + q.y * sin(a), (q.y * cos(a) - q.x * sin(a)) * 1.7);
      float on = clamp(0.5 - (length(q) - 0.018 - 0.022 * fract(h * 151.0)) / max(px, 0.004), 0.0, 1.0) * step(h, mix(0.8, 0.3, low)) * (1.0 - smoothstep(0.02, 0.06, px));
      c = mix(c, tint * mix(vec3(1.7, 1.2, 0.7), vec3(1.0, 0.72, 0.55), fract(h * 211.0)), 0.75 * on);
    }
    c *= mix(vec3(1.0), vec3(0.55, 0.52, 0.56), lookState.x);
    if (kind == ${K.fringe}) { // where the lawn begins: g.y is its share of the ground
      lawn_ *= (1.0 + grain) * (1.0 + 0.3 * mid + 0.25 * slow);
      lawn_ = mix(lawn_, lawn_ * vec3(1.18, 1.01, 0.8), smoothstep(-0.02, 0.3, slow + 0.7 * mid)) * mix(vec3(1.0), vec3(0.46, 0.44, 0.50), lookState.x);
      float far_ = 2.0 * g.y - 1.0; c = mix(c, lawn_, smoothstep(-0.22, 0.22, far_ + (1.0 - abs(far_)) * (2.2 * b1 + 1.6 * mid + 0.5 * grain)));
    }
  } else if (kind == ${K.ballast}) { // broken stone and cinders, driven over: grey, rusty and earthy by turns, weeds where nobody drives
    float b1 = textureGrad(lookMarks, P / 9.3 + 0.21, Dx / 9.3, Dy / 9.3).b - 0.5, b2 = textureGrad(lookMarks, P.yx / 47.0 + 0.63, Dx.yx / 47.0, Dy.yx / 47.0).b - 0.5;
    c *= 1.0 + grain + 0.26 * mid + 0.3 * b1 + 0.45 * b2;
    c = mix(c, c * vec3(1.05, 0.99, 0.9), smoothstep(-0.05, 0.2, b2 + 0.5 * mid));
    c = mix(c, c * vec3(0.76, 0.87, 0.58), 0.85 * smoothstep(0.06, 0.24, slow + 0.6 * b1 - 0.5 * b2));
    if (mid_ && px < 0.035) { // the stones themselves: two sizes, each a little off its place, dark between them
      float show = 1.0 - smoothstep(0.012, 0.035, px); vec3 ground_ = c; c *= 1.0 - 0.2 * show;
      for (int k = 0; k < 2; k++) {
        float s = k == 0 ? 0.037 : 0.071; vec2 id = floor(P / s); float h = lookHash(id + 41.0 + 17.0 * float(k)), a = 6.2832 * fract(h * 71.0);
        vec2 q = P / s - id - 0.5 - 0.24 * (vec2(fract(h * 37.0), fract(h * 113.0)) * 2.0 - 1.0); q = vec2(q.x * cos(a) + q.y * sin(a), (q.y * cos(a) - q.x * sin(a)) * 1.35);
        float on = clamp(0.5 - (max(length(q), 1.1 * max(abs(q.x), abs(q.y))) - 0.2 - 0.2 * fract(h * 151.0)) / max(1.4 * px / s, 0.06), 0.0, 1.0) * (k == 0 ? 1.0 : step(fract(h * 19.0), 0.6));
        c = mix(c, ground_ * (0.78 + 0.5 * fract(h * 211.0)) * mix(vec3(1.0), vec3(1.07, 1.0, 0.9), fract(h * 307.0)), on * show);
      }
    }
  } else { // lawn, playing field
    vec2 lean_; c = lawnAt(c, P, Dx, Dy, E, mid, slow, kind == ${K.turf} ? 0.0 : 1.0, lean_); rough = vec2(0.0); skin = lean_; grain = 0.0;
  }
  if (full && rim.z > 0.0 && px < 0.02) c = mix(c, c * vec3(0.62, 0.8, 0.42), rim.z * (1.0 - tread) * smoothstep(-0.12, 0.2, mid + slow)); // moss where nobody walks
  gE = E; gPx = px;
  if (mid_) { // sharp near by, level before a joint is as narrow as a pixel
    vec2 d = rim.x * gx + rim.y * gy + rimA;
#ifdef MARKS
    d += rimP;
#endif
    gSlope = vec2(d.x * Dy.y - d.y * Dx.y, d.y * Dx.x - d.x * Dy.x) / turn_ * (1.0 - smoothstep(0.012, 0.03, px));
    { // the skin: gone before a stone is as small as a pixel
      vec2 e = face.x * gx + face.y * gy; skin += vec2(e.x * Dy.y - e.y * Dx.y, e.y * Dx.x - e.x * Dy.x) / turn_;
      skin *= (1.0 - 0.75 * smooth_) * (1.0 - smoothstep(0.004, 0.02, px)); gSlope += 0.75 * skin; rough += skin;
    }
    if (kind != ${K.water}) gSlope += rough * gGrain[kind].z * ${ROUGH} * (1.0 - smoothstep(0.003, 0.009, px)) * (1.0 - 0.4 * tread);
    gSlope = clamp(gSlope, -0.8, 0.8);
  }
  if (lookWet > 0.003 && kind != ${K.water} && kind != ${K.grass} && kind != ${K.turf} && kind != ${K.base}) {
    // low places: slow waves of the ground, the gutter, the ruts of the wheels; the film dries last where they are
    bool hard = kind != ${K.soil} && kind != ${K.gravel} && kind != ${K.litter} && kind != ${K.fringe} && kind != ${K.ballast};
    float road_ = float(kind >= ${K.road} && kind <= ${K.paint});
    float low = 0.5 + 1.25 * slow + 0.75 * mid + 0.30 * smoothstep(-0.8, -0.03, edge) * step(edge, 0.02) + 0.10 * road_ + 0.3 * rim.z; // and it stands in the joints when the stones are dry already
    if (!mid_) grain = 0.0;
    gPool = hard ? smoothstep(0.0, 0.07, low + 0.25 * grain - (1.12 - 0.46 * lookWet)) * smoothstep(0.1, 0.5, lookWet) : 0.0;
    gPool *= 1.0 - smoothstep(0.5, 1.6, px);
    gFilm = lookWet * clamp(0.55 + 1.1 * (low - 0.5), 0.15, 1.0) * (hard ? 1.0 : 0.25);
    c *= mix(vec3(1.0), vec3(0.60, 0.61, 0.64), clamp(gFilm * 1.1, 0.0, 1.0));   // water fills the pores: darker, and a little deeper in colour
    c = mix(c, c * 0.72, gPool);
    if (mid_) gTilt = -(0.13 * rough * (1.0 - smoothstep(0.02, 0.05, px)) + 0.4 * gSlope * (1.0 - smoothstep(0.006, 0.02, px))); // the stones' own slopes break the mirror of the film
  }
  gShine *= 1.0 - smoothstep(0.02, 0.4, px) * 0.4;
  diffuseColor.rgb = max(c, 0.0);
  gOpen = 1.0 - 0.3 * exp(-F.g * 0.3) * step(F.g, 6.9);
}`;

/** Worn stone and tar throw a low sun toward whoever looks against it. By day the direct light is the sun's alone, with its
 *  shadow in it already: divided by the colour it is the light that falls here, and no shadow is looked up again. */
const SHINE_GLSL = /* glsl */ `
  if (LOOK_F > 1.5 && lookState.x < 0.5 && gShine > 0.0) {
    vec3 V = -normalize(gE), H = normalize(V + skySun); float m = max(dot(normalize(vec3(-gSlope.x, 1.0, -gSlope.y)), H), 0.0), f = 1.0 - max(dot(V, H), 0.0);
    reflectedLight.directDiffuse += reflectedLight.directDiffuse / max(diffuseColor.rgb, vec3(0.03)) * (1.5 * gShine * pow(m, 20.0) * (0.04 + 0.96 * f * f * f * f * f) * (1.0 - 2.0 * lookState.x));
  }`;

const put = (src, at, text) => { if (!src.includes(at)) throw new Error(`street surface: ${at} is gone from three.js`); return src.replace(at, () => text); };

/** The material of the ground's two levels and of what is painted and paved on them.
 *  asphalt: PALETTE.road, what shows where paint has worn off. sunk: the road's level, which is seen through the
 *  openings by the depth test; the sidewalk's level fills whatever nothing has marked yet.
 *  marks: for src/markings.js, whose vertices carry `mark` as well (src/street-paint.js). */
export function groundMaterial(name, asphalt, sunk, marks = false) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, depthWrite: false, depthTest: sunk });
  m.name = name;
  m.stencilWrite = true; m.stencilRef = 1;
  m.stencilFunc = THREE.NotEqualStencilFunc; m.stencilZPass = THREE.ReplaceStencilOp;
  const c = new THREE.Color(asphalt), tables = `
const vec3 gAsphalt = vec3(${[c.r, c.g, c.b].map((v) => v.toFixed(5)).join(', ')});
const vec3 gGrain[${KINDS}] = vec3[](${Object.keys(K).map((k) => `vec3(${f(GRAIN[k][0])}, ${f('rgba'.indexOf(GRAIN[k][1]))}, ${f(GRAIN[k][2])})`).join(', ')});`;
  if (marks) m.defines = { MARKS: 1 };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, lookUniforms, skyUniforms, cloudUniforms, mirrorUniforms);
    sh.vertexShader = put(sh.vertexShader, '#include <common>', '#include <common>\nattribute vec4 ground;\nflat varying vec2 vMade;\nvarying vec2 vOn;\n#ifdef MARKS\nattribute vec4 mark; varying vec4 vMark;\n#endif');
    sh.vertexShader = put(sh.vertexShader, '#include <begin_vertex>', '#include <begin_vertex>\n  vMade = ground.xy; vOn = ground.zw;\n#ifdef MARKS\n  vMark = mark;\n#endif');
    sh.fragmentShader = put(sh.fragmentShader, '#include <lights_lambert_pars_fragment>', `#include <lights_lambert_pars_fragment>\n${pars}${tables}${marks ? paintPars(asphalt) : ''}`);
    sh.fragmentShader = put(sh.fragmentShader, '#include <color_fragment>', body);
    sh.fragmentShader = put(sh.fragmentShader, '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  if (LOOK_F > 0.5) normal = normalize(normal - (viewMatrix * vec4(gSlope.x, 0.0, gSlope.y, 0.0)).xyz);');
    sh.fragmentShader = put(sh.fragmentShader, '#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse *= gShade * gOpen; reflectedLight.directDiffuse *= gShade;' + SHINE_GLSL + '\n  if (gFilm > 0.0) { vec4 w = wetLight(cameraPosition + gE, gE, gPx); reflectedLight.indirectDiffuse *= 1.0 - w.a; reflectedLight.directDiffuse *= 1.0 - w.a; totalEmissiveRadiance += w.rgb * mix(1.0, gShade * gOpen, 0.5); }');
    if (marks) sh.fragmentShader = put(sh.fragmentShader, '#include <dithering_fragment>', '#include <dithering_fragment>\n  if (gGone) discard; // (last: the slopes on the screen need their neighbours)');
  };
  m.customProgramCacheKey = () => (marks ? 'ground-marks' : 'ground-surface');
  return snowy(m, { ground: K });
}

// ---- the kerbs (src/street-kerbs.js) ---------------------------------------------------------------------
export const KERB_PARS = `${LOOK_GLSL}${BASE}
vec2 sAt = vec2(0.0); vec3 sCut = vec3(0.0); // for the relief: metres on the piece; slope along them, share of joint
`;
/** After normal_fragment_maps, for the kerbs and the close parts: grooves and grain, from medium on. */
export const RELIEF_GLSL = '  if (LOOK_F > 0.5) normal = sTilt(normal, -vViewPosition, sAt, sCut.xy);';
/** vStreet: metres along, metres across (a top: 0 at the road; a face: height, 0 at the top), kind (KIND there). */
export const KERB_GLSL = /* glsl */ `
{
  int kind = int(vStreet.z + 0.5);
  vec2 m = vStreet.xy, w = max(fwidth(m), vec2(1e-4));
  float px = max(w.x, w.y);
  vec4 G = LOOK_F > 0.5 ? texture2D(lookGrain, m / (kind == 1 ? 0.6 : 2.2)) * 2.0 - 1.0 : vec4(0.0);
  float mid = texture2D(lookMarks, m / 5.0).b - 0.5, close_ = 1.0 - smoothstep(0.004, 0.012, px);
  sAt = m;
  if (kind == 1) {
    // granite: sawn on top, split on the face; stones about 2.1 m long, each its own tone, mortar between
    float cell = floor(m.x / 2.1), a = cell * 2.1 + (lookHash(vec2(cell, 1.0)) - 0.5) * 0.3, b = (cell + 1.0) * 2.1 + (lookHash(vec2(cell + 1.0, 1.0)) - 0.5) * 0.3;
    float id = m.x < a ? cell - 1.0 : m.x > b ? cell + 1.0 : cell, n = abs(m.x - a) < abs(m.x - b) ? m.x - a : m.x - b, d = abs(n), h = lookHash(vec2(id, 7.0));
    sCut.xy = vec2(sign(n) * sRim(d, 0.012, 0.007, w.x), m.y < 0.002 ? 0.0 : sRim(m.y, 0.014, 0.008, w.y)) * (1.0 - smoothstep(0.012, 0.03, px));
    sCut.xy += (m.y < 0.002 ? 0.35 : 0.09) * G.br * close_; // split on the face, sawn on top
    diffuseColor.rgb *= (0.93 + 0.14 * h) * (1.0 + 0.3 * G.b);
    if (m.y < 0.002) diffuseColor.rgb *= (1.0 + 0.5 * mid + 0.12 * G.r) * mix(vec3(0.62, 0.58, 0.52), vec3(1.0), smoothstep(-0.155, -0.06, m.y + 0.06 * mid)); // dirt at the foot
    else diffuseColor.rgb *= 1.0 + 0.1 * sLine(m.y - 0.012, 0.02, w.y) - 0.35 * sLine(m.y - 0.147, 0.012, w.y) * (1.0 - smoothstep(0.02, 0.06, px)); // the worn front edge; the gap behind
    diffuseColor.rgb *= 1.0 - 0.42 * sLine(d, 0.011, w.x) * (1.0 - smoothstep(0.03, 0.12, w.x));
  } else if (kind == 2) {
    // truncated domes, 60 mm apart: a lit crown and a shaded foot
    float f = 1.0 - smoothstep(0.012, 0.035, px);
    vec2 q = fract(m / 0.06) - 0.5; float r = length(q) * 0.06;
    float dome = 1.0 - smoothstep(0.009, 0.014, r), foot = smoothstep(0.012, 0.015, r) * (1.0 - smoothstep(0.016, 0.021, r));
    diffuseColor.rgb *= (1.0 + f * (0.22 * dome - 0.34 * foot)) * (1.0 + 0.15 * G.g + 0.3 * mid * (0.5 + dome));
  } else if (kind == 3) {
    diffuseColor.rgb *= 1.0 + 0.2 * G.g + 0.2 * mid;
  } else if (kind == 4) {
    float id;
    diffuseColor.rgb *= sBricks(m, w, vec3(0.206, 0.104, 0.004), 0.07, 0.5, id, sCut);
  } else if (LOOK_F > 0.5) { // asphalt slopes
    diffuseColor.rgb *= 1.0 + 0.44 * (texture2D(lookGrain, (cameraPosition + lookFromEye(vViewPosition)).xz / 0.75).r * 2.0 - 1.0);
  }
}`;

// ---- the street's close-up parts (streetMaterial() in src/streets.js) ----------------------------------------
/** vUvS: metres on the piece; vKind: x place in STREET_KINDS, y the item's own number / 255. names: STREET_KINDS. */
export function closeSurface(names) {
  const is = (...list) => list.filter((n) => names.includes(n)).map((n) => `k == ${names.indexOf(n)}`).join(' || ') || 'false';
  return /* glsl */ `
#include <color_fragment>
{
  int k = int(vKind.x + 0.5);
  vec2 m = vUvS, w = max(fwidth(m), vec2(1e-4));
  float px = max(w.x, w.y), own = vKind.y;
  vec4 G = LOOK_F > 0.5 ? texture2D(lookGrain, m / (${is('stone')} ? 0.6 : ${is('soil', 'leaf')} ? 0.9 : 1.4) + own * 7.0) * 2.0 - 1.0 : vec4(0.0);
  float slow = texture2D(lookMarks, m / 2.3 + own * 5.0).b - 0.5, close_ = 1.0 - smoothstep(0.004, 0.012, px);
  sAt = m;
  vec3 c = vec3(1.0);
  if (${is('stone')}) { c *= 1.0 + 0.3 * G.b + 0.24 * slow; sCut.xy = 0.12 * G.br * close_; }
  else if (${is('concrete')}) { c *= 1.0 + 0.2 * G.g + 0.24 * slow; sCut.xy = 0.08 * G.rb * close_; }
  else if (${is('brick')}) { float id; c *= sBricks(m, w, vec3(0.206, 0.069, 0.009), 0.07, 0.0, id, sCut) * (1.0 + 0.2 * G.g); }
  else if (${is('iron', 'lid', 'weave', 'tread')}) {
    c *= 1.0 + 0.24 * G.g + 0.3 * slow;
    c = mix(c, c * vec3(1.3, 0.96, 0.72), smoothstep(0.08, 0.32, slow));    // a breath of rust
    // cast patterns (sizes: docs/streets/markings_covers.md): up, how much of the pixel stands proud, polished by soles and tyres; dirt in the hollows
    float up = 0.5, d = 9.0; vec2 n = vec2(0.0);
    if (${is('lid')}) { // diamonds, 38 x 19 mm, in rows
      float row = floor(m.y / 0.019); vec2 q = vec2(sNear(m.x + 0.019 * mod(row, 2.0), 0.038), m.y - 0.019 * (row + 0.5));
      n = sign(q) * vec2(0.447, 0.894); d = 0.0073 - dot(abs(q), vec2(0.447, 0.894)); up = 0.42;
    } else if (${is('weave')}) { // squares of 83 mm, their ridges by turns along and across
      vec2 id = floor(m / 0.083); bool across = mod(id.x + id.y, 2.0) > 0.5; float r = sNear(across ? m.x : m.y, 0.0208); vec2 e = 0.0385 - abs(m - 0.083 * (id + 0.5));
      n = across ? vec2(sign(r), 0.0) : vec2(0.0, sign(r)); d = min(0.0055 - abs(r), across ? e.y : e.x); up = 0.5;
    } else if (${is('tread')}) { // short bars, by turns this way and that
      vec2 id = floor(m / 0.03), q = m - 0.03 * (id + 0.5); float s = mod(id.x + id.y, 2.0) > 0.5 ? 0.7071 : -0.7071; q = vec2(q.x * 0.7071 + q.y * s, q.y * 0.7071 - q.x * s);
      n = sign(q.y) * vec2(-s, 0.7071); d = min(0.0032 - abs(q.y), 0.0125 - abs(q.x)); up = 0.25;
    }
    if (d < 8.0) {
      float f_ = 1.0 - smoothstep(0.006, 0.02, px), on = clamp(0.5 + d / max(px, 0.0015), 0.0, 1.0);
      c *= 1.0 + f_ * 0.42 * (on - up) * (1.0 + 0.6 * slow);
      sCut = vec3(-n * sRim(d, 0.003, 0.0018, max(px, 0.001)) * f_, 0.0);
    } else sCut.xy = 0.06 * G.rb * close_;
  }
  else if (${is('pebble')}) { c *= 1.0 + 0.34 * G.r + 0.16 * slow; sCut.xy = 0.16 * G.rb * close_; }
  else if (${is('metal')}) c *= 1.0 + 0.08 * G.g + 0.12 * slow;
  else if (${is('paint', 'plastic')}) c *= 1.0 + 0.05 * G.g + 0.1 * slow;
  else if (${is('wood')}) { // the grain runs along the plank, soft years worn down between the hard ones
    vec4 y = texture2D(lookMarks, vec2(m.x / 3.0, m.y / 0.5) + own * 3.0);
    float line = y.a - 0.5;
    c *= 1.0 + 0.45 * (y.b - 0.5) + 0.3 * line + 0.1 * G.g;
    sCut.y = 0.5 * line * close_;
  }
  else if (${is('soil', 'leaf')}) c *= 1.0 + 0.45 * G.r + 0.3 * slow;
  else if (${is('tactile')}) { float r = length(vec2(sNear(m.x, 0.06), sNear(m.y, 0.06))), f_ = 1.0 - smoothstep(0.012, 0.035, px); c *= 1.0 + f_ * (0.22 * (1.0 - smoothstep(0.009, 0.014, r)) - 0.34 * smoothstep(0.012, 0.015, r) * (1.0 - smoothstep(0.016, 0.021, r))) + 0.2 * slow; }
  else if (${is('rubber')}) c *= 1.0 + 0.16 * slow;
  diffuseColor.rgb *= max(c, 0.0);
}`;
}

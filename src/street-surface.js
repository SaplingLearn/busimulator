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
// Levels (lookState.y): 0 low: slabs, joints, courses, wheel tracks, patches, paint, and one texture of blotches;
// 1 medium: the grain of the material, cracks, and relief: joints are cut in with rounded edges, the grain is rough.
// The relief tilts the normal (sRim, sTilt: worked out from the pattern and from the grain that is read anyway), so it
// follows the sun and goes flat in the shade; 2 high and ultra: gum, cracked slabs, moss in the joints.
import * as THREE from 'three';
import { LOOK_GLSL, NEAR_LAMPS, SKY_GLSL, lookUniforms, skyUniforms } from './look.js';
import { MIRROR_GLSL, mirrorUniforms } from './look-mirror.js';
import { MARKS_TILE } from './look-grain.js';

const K = { plain: 0, base: 1, slab: 2, flag: 3, road: 4, lot: 5, fresh: 6, paint: 7, brick: 8, herring: 9, brickRoad: 10, paver: 11, granite: 12, soil: 13, gravel: 14, grass: 15, turf: 16, water: 17 };
/** What a colour of PALETTE (src/ground.js) or MARKING_COLORS (src/markings.js) is made of. One that is not here stays plain. */
export const KIND = {
  base: K.base, grass: K.grass, wood: K.grass, pitch: K.turf, water: K.water, parking: K.lot, plaza: K.flag, sidewalk: K.slab, path: K.slab, pathAsphalt: K.lot,
  cycleway: K.gravel, steps: K.granite, road: K.road, laneEdge: K.granite, roadService: K.lot, crossing: K.paint, railBed: K.gravel, railTie: K.soil,
  white: K.paint, yellow: K.paint, green: K.paint, seaGreen: K.paint, blue: K.paint, ghost: K.paint, blackout: K.paint, kenmoreAsphalt: K.road,
  granite: K.granite, trackAsphalt: K.fresh, trackBrick: K.brick, buffer: K.herring, charcoal: K.plain, brickBand: K.brick,
  treePit: K.soil, crossBrickA: K.brickRoad, crossBrickB: K.brickRoad, plazaGranite: K.paver, plazaBand: K.paver, seal: K.granite, sealRing: K.granite,
  unionBrick: K.brick, arenaBrick: K.brick, unionCourse: K.plain, kenmorePaver: K.herring, kenmoreBrick: K.brick, kenmoreSoldier: K.brickRoad,
  turfA: K.turf, turfB: K.turf, patioPaver: K.paver, patioJoint: K.granite,
};
const KINDS = Object.keys(K).length;
/** Per kind: metres of ground one tile of lookGrain covers, its channel, how strongly it shows. */
const GRAIN = { plain: [1.5, 'g', 0.1], base: [2.2, 'g', 0.24], slab: [2.2, 'g', 0.2], flag: [2.2, 'g', 0.2], road: [0.75, 'r', 0.44], lot: [0.7, 'r', 0.44], fresh: [0.75, 'r', 0.36], paint: [0.75, 'r', 0.44],
  brick: [1.3, 'g', 0.2], herring: [1.3, 'g', 0.2], brickRoad: [1.3, 'g', 0.2], paver: [0.7, 'b', 0.2], granite: [0.6, 'b', 0.3], soil: [0.9, 'r', 0.6], gravel: [1.1, 'r', 0.4], grass: [1.7, 'a', 0.55], turf: [1.7, 'a', 0.3], water: [2.2, 'g', 0] };

const f = (x) => (Number.isInteger(x) ? `${x}.0` : String(x));
const ROUGH = 0.4; // how far the grain leans, for a grain that shows with strength 1

/** Shared by the three shaders. */
const BASE = /* glsl */ `
/** Share of a pixel w wide at r that lies within d / 2 of 0. */
float sLine(float r, float d, float w) { return clamp((min(r + 0.5 * w, 0.5 * d) - max(r - 0.5 * w, -0.5 * d)) / w, 0.0, 1.0); }
float sNear(float x, float s) { return x - s * floor(x / s + 0.5); }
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
/** Units laid flat, courses along g.x: x length, y height, z joint. Colour over its average.
 *  rim: slope along g, and the share of joint; worn: 0..1 how much grit feet have rubbed into the joints. */
vec3 sBricks(vec2 g, vec2 w, vec3 size, float dark, float worn, out float id, out vec3 rim) {
  float row = floor(g.y / size.y), x = g.x + 0.5 * size.x * mod(row, 2.0), col = floor(x / size.x);
  vec2 q = vec2(x - size.x * (col + 0.5), g.y - size.y * (row + 0.5)), o = 0.5 * size.xy - abs(q);
  id = lookHash(vec2(col, row));
  // gone well before a course is a pixel high: at a flat angle that is what shimmers
  vec2 gone = smoothstep(vec2(0.25), vec2(0.6), w / size.xy);
  float ax = mix(sLine(o.x, size.z, w.x), size.z / size.x, gone.x), ay = mix(sLine(o.y, size.z, w.y), size.z / size.y, gone.y);
  float joint = 1.0 - (1.0 - ax) * (1.0 - ay), seen = 1.0 - max(gone.x, gone.y), id2 = fract(id * 57.3);
  float share = size.z / size.x + size.z / size.y;
  rim = vec3(0.0, 0.0, joint);
  if (lookState.y > 0.5 && w.y < 0.02) {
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
  float id = lookHash(unit * 1.7 + 3.0), id2 = fract(id * 57.3), gone = smoothstep(0.22, 0.55, w / h);
  float joint = mix(sLine(d, jointW, w), 1.5 * jointW / h, gone);
  rim = vec3(0.0, 0.0, joint);
  if (lookState.y > 0.5 && w < 0.02) {
    rim.xy = (step(e.xy, e.zw) * 2.0 - 1.0) * vec2(sRim(s.x, 0.007, 0.0035, w), sRim(s.y, 0.007, 0.0035, w)) * (1.0 - gone) * (1.0 - 0.4 * worn);
    rim.xy += (vec2(id2, fract(id * 91.7)) - 0.5) * 0.045 * (1.0 - gone);
  }
  vec3 t = 1.0 + (1.0 - gone) * 0.28 * (id - 0.5) * vec3(1.0, 0.86, 0.8);
  t *= mix(1.0 - 0.45 * step(id2, dark), 1.0 - 0.45 * dark, gone) / (1.0 - 0.45 * dark);
  return mix(t * (1.0 + 0.4 * jointW / h), vec3(0.62, 0.68, 0.7), joint);
}
`;

/** Wet ground: a film of water that darkens what is porous, and pools in the low places. wetLight() is what they mirror. */
export const WET_GLSL = /* glsl */ `
${SKY_GLSL}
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
  vec3 sky = lookSky(R) * mix(0.42, 1.0, open);            // beside the picture there are more often walls than sky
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

const pars = /* glsl */ `
${LOOK_GLSL}
${BASE}
${WET_GLSL}
vec3 gE; float gPx;
flat varying vec2 vMade;
varying vec2 vOn;
float gShade = 1.0;      // light lost in joints and gutters
float gOpen = 1.0;       // share of the sky seen beside a wall
vec2 gSlope = vec2(0.0); // relief: how the ground rises along the world's x and z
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
  bool mid_ = lookState.y > 0.5, full = lookState.y > 1.5;
  vec2 F = textureLod(lookField, lookAt(P), 0.0).rg;
  float edge = F.r;                                     // metres to the kerb line, below 0 on the road
  vec4 M = textureGrad(lookMarks, P / ${f(MARKS_TILE)}, Dx / ${f(MARKS_TILE)}, Dy / ${f(MARKS_TILE)});
  float mid = M.b - 0.5, slow = 0.0, grain = 0.0;
  vec2 gx = vec2(dFdx(g.x), dFdy(g.x)), gy = vec2(dFdx(g.y), dFdy(g.y)), ey = vec2(dFdx(edge), dFdy(edge)); // for the relief below
  float turn_ = Dx.x * Dy.y - Dx.y * Dy.x; turn_ = abs(turn_) < 1e-12 ? 1e-12 : turn_;
  vec2 rough = vec2(0.0); vec3 rim = vec3(0.0); // lean of the grain (world), -1..1; slope of the pattern along g, and share of joint
  slow = textureLod(lookMarks, P.yx / 71.0 + 0.3, 1.0).b - 0.5;
  if (mid_) {
    vec3 gk = gGrain[kind];
    vec4 G = textureGrad(lookGrain, P / gk.x, Dx / gk.x, Dy / gk.x) * 2.0 - 1.0;
    vec4 ch = vec4(equal(ivec4(0, 1, 2, 3), ivec4(int(gk.y))));
    grain = dot(G, ch);
    rough = G.rb; // two grains that know nothing of each other: which way the stone here leans
    grain *= gk.z;
  }
  vec3 tint = diffuseColor.rgb, c = tint;
  // where people walk: clear of the kerb and of the walls. Grit fills the joints there, soles rub the stones smooth
  float tread = mid_ ? smoothstep(0.35, 1.2, edge) * smoothstep(0.25, 1.1, F.g) * clamp(0.75 + 0.9 * mid + 0.8 * slow, 0.0, 1.0) : 0.6;
  if (kind >= ${K.road} && kind <= ${K.paint}) {
    bool main_ = kind == ${K.road}, paint_ = kind == ${K.paint};
    if (paint_) c = gAsphalt;
    c *= 1.0 + grain + 0.2 * slow + 0.13 * mid;
    if (lane > 0.0) {
      // in a junction, where the kerb is farther than the ribbon's own side, a street's own pattern fades out
      float own = 1.0 - smoothstep(0.3, 2.0, -edge - (halfW - abs(g.y)));
      float u = g.y / lane - fract(vMade.x) / 0.95, x = (fract(u) - 0.5) * lane + 0.1 * slow;
      if (own > 0.0) {
        float t = abs(x) - 0.85, driven = own * smoothstep(1.2, 2.6, -edge);
        c *= 1.0 + driven * (0.07 * exp(-t * t * 8.0) - 0.09 * exp(-x * x * 5.0) * (0.7 + mid));  // polished where tyres roll, oil between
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
    if (mid_ && px < 0.1 && kind != ${K.fresh}) { // cracks: here and there, thin; the widest sealed with a narrow band of tar
      float where_ = smoothstep(0.15, 0.25, slow + 0.4 * mid);
      if (where_ > 0.0) {
        where_ *= smoothstep(0.5, 0.6, textureLod(lookMarks, P / 6.1 + 0.7, 0.0).b);  // broken off, so that they never close to a net
        bool tarred = slow > 0.24;
        float d = M.r * 0.25 + 0.012 * abs(grain), wide = tarred ? 0.026 : 0.005;
        c *= 1.0 - where_ * (tarred ? 0.34 : 0.45) * clamp(0.5 - (d - 0.5 * wide) / max(px, 0.006), 0.0, 1.0) * min(1.0, wide / px + 0.05);
      }
    }
    if (kind != ${K.fresh} && kind != ${K.lot}) { // the gutter: dust, damp and leaves
      float gut = smoothstep(-0.45, -0.02, edge) * step(edge, 0.4);
      c = mix(c, c * vec3(0.84, 0.77, 0.66), gut * clamp(0.7 + 1.6 * mid, 0.2, 1.0));
      gShade *= 1.0 - 0.25 * smoothstep(-0.14, 0.0, edge) * step(edge, 0.4);
    }
    if (paint_) { // gone first on the stones that stand up, and here and there in patches
      float wear = 0.42 + 0.7 * mid + 0.7 * slow + 0.55 * grain;
      c = mix(c, tint * (1.0 + 0.1 * mid + 0.12 * grain), 1.0 - 0.8 * smoothstep(0.5, 0.85, wear));
    }
  } else if (kind <= ${K.flag}) {
    c *= 1.0 + grain * (1.0 - 0.3 * tread) + 0.12 * slow + 0.1 * mid + 0.05 * (tread - 0.6);
    if (kind >= ${K.slab}) {
      float s = kind == ${K.flag} ? 1.2 : 1.5;
      float corner = 0.0;
      if (kind == ${K.slab} && edge > 0.0 && edge < 7.6 && max(W.x, W.y) < s) { // slabs count from the back of the kerb, where that runs straight on
        vec2 d = vec2(dFdx(g.x), dFdy(g.x)), T = vec2(d.x * Dy.y - d.y * Dx.y, d.y * Dx.x - d.x * Dy.x);
        T *= 1.5 / max(length(T), 1e-12);
        float e0 = textureLod(lookField, lookAt(P - T), 0.0).r, e1 = textureLod(lookField, lookAt(P + T), 0.0).r;
        if (abs(e0 + e1 - 2.0 * edge) < 0.05 && abs(e1 - e0) < 0.25) { g.y = edge - 0.15; gy = ey; }
        else corner = 1.0 - smoothstep(5.0, 7.0, edge); // round a corner the walk is poured in one piece with the ramps
      }
      vec2 id = floor(g / s), q = g - s * (id + 0.5), o = 0.5 * s - abs(q);
      float h = lookHash(id * 1.7 + 11.0), h2 = fract(h * 57.3), wide = max(W.x, W.y) / s;
      float seen = (1.0 - corner) * (1.0 - smoothstep(0.35, 0.9, wide));
      c *= 1.0 + seen * (0.1 * (h - 0.5) + (h2 < 0.05 ? 0.09 : 0.0));            // each cast by itself; one in twenty anew
      c = mix(c, c * vec3(1.04, 0.98, 0.9), seen * step(0.94, h2));
      float e = min(o.x, o.y);
      c *= 1.0 + 0.04 * smoothstep(0.07, 0.05, e) * (1.0 - smoothstep(0.012, 0.04, px)); // the smooth rim beside a joint
      vec2 jw = (1.0 - corner) * (1.0 - smoothstep(vec2(0.06), vec2(0.3), W / s));
      float groove = max(sLine(o.x, 0.01, W.x) * jw.x, sLine(o.y, 0.01, W.y) * jw.y);
      c *= 1.0 - 0.5 * groove;
      if (mid_ && px < 0.03) rim = vec3(-sign(q) * vec2(sRim(o.x, 0.012, 0.005, W.x), sRim(o.y, 0.012, 0.005, W.y)) * jw + (vec2(h2, fract(h * 91.7)) - 0.5) * 0.012 * seen, groove);
      if (full && px < 0.03) { // gum trodden flat: two sizes of loose cells, so that no row of it shows
        vec2 gc = floor(P / 1.9 + 0.35 * slow), gq = P / 1.9 + 0.35 * slow - gc; float gh_ = lookHash(gc + 0.5);
        if (gh_ < 0.3) {
          float r = 0.01 + 0.012 * fract(gh_ * 31.0), d = 1.9 * length(gq - 0.05 - 0.9 * vec2(fract(gh_ * 97.0), fract(gh_ * 213.0))) + 0.01 * mid;
          c *= 1.0 - 0.24 * clamp((r - d) / max(px, 0.004) + 0.5, 0.0, 1.0);
        }
        if (h > 0.96) c *= 1.0 - 0.4 * clamp(0.5 - (M.r * 0.25 - 0.002) / max(px, 0.005), 0.0, 1.0) * min(1.0, 0.005 / px + 0.1); // a cracked slab
      }
      c *= 1.0 - 0.07 * smoothstep(0.1, 0.3, slow + 0.7 * mid);                   // damp and spills
    }
    c *= 1.0 - 0.12 * exp(-F.g * 2.4);                                            // dirt along the foot of the houses
  } else if (kind == ${K.brick} || kind == ${K.brickRoad}) {
    float id; bool turn = kind == ${K.brickRoad};
    vec3 b = sBricks(turn ? g.yx : g, turn ? W.yx : W, vec3(0.206, 0.104, 0.004), 0.05, tread, id, rim);
    if (turn) rim.xy = rim.yx;
    c *= b * (1.0 + grain + 0.2 * slow + 0.16 * mid + 0.07 * (tread - 0.6));
  } else if (kind == ${K.herring}) {
    mat2 turn = mat2(0.70711, -0.70711, 0.70711, 0.70711);
    vec3 b = sHerring(turn * g, max(W.x, W.y), 0.104, 0.004, 0.16, tread, rim);
    rim.xy = rim.xy * turn;
    c *= b * (1.0 + grain + 0.2 * slow + 0.16 * mid + 0.07 * (tread - 0.6));
  } else if (kind == ${K.paver}) {
    vec2 s = vec2(0.92, 0.61), id = floor(g / s), q = g - s * (id + 0.5), o = 0.5 * s - abs(q);
    float h = lookHash(id * 1.7 + 11.0), gone = smoothstep(0.25, 0.7, max(W.x / s.x, W.y / s.y));
    c *= (1.0 + grain + 0.12 * slow + 0.1 * mid) * (1.0 + 0.15 * (h - 0.5) * (1.0 - gone));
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
  } else { // lawn, playing field: patches of dry and lush, blades near by
    c *= (1.0 + grain) * (1.0 + 0.3 * mid + 0.25 * slow);
    if (kind != ${K.turf}) c = mix(c, c * vec3(1.18, 1.01, 0.8), smoothstep(-0.02, 0.3, slow + 0.7 * mid));
    c *= mix(vec3(1.0), vec3(0.46, 0.44, 0.50), lookState.x); // after dark the light comes from the side: it catches the tips, and between the blades it is dark
  }
  if (full && rim.z > 0.0 && px < 0.02) c = mix(c, c * vec3(0.62, 0.8, 0.42), rim.z * (1.0 - tread) * smoothstep(-0.12, 0.2, mid + slow)); // moss where nobody walks
  gE = E; gPx = px;
  if (mid_) { // sharp near by, level before a joint is as narrow as a pixel
    vec2 d = rim.x * gx + rim.y * gy;
    gSlope = vec2(d.x * Dy.y - d.y * Dx.y, d.y * Dx.x - d.x * Dy.x) / turn_ * (1.0 - smoothstep(0.012, 0.03, px));
    if (kind != ${K.water}) gSlope += rough * gGrain[kind].z * ${ROUGH} * (1.0 - smoothstep(0.003, 0.009, px)) * (1.0 - 0.4 * tread);
    gSlope = clamp(gSlope, -0.8, 0.8);
  }
  if (lookWet > 0.003 && kind != ${K.water} && kind != ${K.grass} && kind != ${K.turf} && kind != ${K.base}) {
    // low places: slow waves of the ground, the gutter, the ruts of the wheels; the film dries last where they are
    bool hard = kind != ${K.soil} && kind != ${K.gravel};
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
  diffuseColor.rgb = max(c, 0.0);
  gOpen = 1.0 - 0.3 * exp(-F.g * 0.3) * step(F.g, 6.9);
}`;

const put = (src, at, text) => { if (!src.includes(at)) throw new Error(`street surface: ${at} is gone from three.js`); return src.replace(at, () => text); };

/** The material of the ground's two levels and of what is painted and paved on them.
 *  asphalt: PALETTE.road, what shows where paint has worn off. sunk: the road's level, which is seen through the
 *  openings by the depth test; the sidewalk's level fills whatever nothing has marked yet. */
export function groundMaterial(name, asphalt, sunk) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, depthWrite: false, depthTest: sunk });
  m.name = name;
  m.stencilWrite = true; m.stencilRef = 1;
  m.stencilFunc = THREE.NotEqualStencilFunc; m.stencilZPass = THREE.ReplaceStencilOp;
  const c = new THREE.Color(asphalt), tables = `
const vec3 gAsphalt = vec3(${[c.r, c.g, c.b].map((v) => v.toFixed(5)).join(', ')});
const vec3 gGrain[${KINDS}] = vec3[](${Object.keys(K).map((k) => `vec3(${f(GRAIN[k][0])}, ${f('rgba'.indexOf(GRAIN[k][1]))}, ${f(GRAIN[k][2])})`).join(', ')});`;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, lookUniforms, skyUniforms, mirrorUniforms);
    sh.vertexShader = put(sh.vertexShader, '#include <common>', '#include <common>\nattribute vec4 ground;\nflat varying vec2 vMade;\nvarying vec2 vOn;');
    sh.vertexShader = put(sh.vertexShader, '#include <begin_vertex>', '#include <begin_vertex>\n  vMade = ground.xy; vOn = ground.zw;');
    sh.fragmentShader = put(sh.fragmentShader, '#include <lights_lambert_pars_fragment>', `#include <lights_lambert_pars_fragment>\n${pars}${tables}`);
    sh.fragmentShader = put(sh.fragmentShader, '#include <color_fragment>', body);
    sh.fragmentShader = put(sh.fragmentShader, '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  if (lookState.y > 0.5) normal = normalize(normal - (viewMatrix * vec4(gSlope.x, 0.0, gSlope.y, 0.0)).xyz);');
    sh.fragmentShader = put(sh.fragmentShader, '#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse *= gShade * gOpen; reflectedLight.directDiffuse *= gShade;\n  if (gFilm > 0.0) { vec4 w = wetLight(cameraPosition + gE, gE, gPx); reflectedLight.indirectDiffuse *= 1.0 - w.a; reflectedLight.directDiffuse *= 1.0 - w.a; totalEmissiveRadiance += w.rgb * mix(1.0, gShade * gOpen, 0.5); }');
  };
  m.customProgramCacheKey = () => 'ground-surface';
  return m;
}

// ---- the kerbs (src/street-kerbs.js) ---------------------------------------------------------------------
export const KERB_PARS = `${LOOK_GLSL}${BASE}
vec2 sAt = vec2(0.0); vec3 sCut = vec3(0.0); // for the relief: metres on the piece; slope along them, share of joint
`;
/** After normal_fragment_maps, for the kerbs and the close parts: grooves and grain, from medium on. */
export const RELIEF_GLSL = '  if (lookState.y > 0.5) normal = sTilt(normal, -vViewPosition, sAt, sCut.xy);';
/** vStreet: metres along, metres across (a top: 0 at the road; a face: height, 0 at the top), kind (KIND there). */
export const KERB_GLSL = /* glsl */ `
{
  int kind = int(vStreet.z + 0.5);
  vec2 m = vStreet.xy, w = max(fwidth(m), vec2(1e-4));
  float px = max(w.x, w.y);
  vec4 G = lookState.y > 0.5 ? texture2D(lookGrain, m / (kind == 1 ? 0.6 : 2.2)) * 2.0 - 1.0 : vec4(0.0);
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
  } else if (lookState.y > 0.5) { // asphalt slopes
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
  vec4 G = lookState.y > 0.5 ? texture2D(lookGrain, m / (${is('stone')} ? 0.6 : ${is('soil', 'leaf')} ? 0.9 : 1.4) + own * 7.0) * 2.0 - 1.0 : vec4(0.0);
  float slow = texture2D(lookMarks, m / 2.3 + own * 5.0).b - 0.5, close_ = 1.0 - smoothstep(0.004, 0.012, px);
  sAt = m;
  vec3 c = vec3(1.0);
  if (${is('stone')}) { c *= 1.0 + 0.3 * G.b + 0.24 * slow; sCut.xy = 0.12 * G.br * close_; }
  else if (${is('concrete')}) { c *= 1.0 + 0.2 * G.g + 0.24 * slow; sCut.xy = 0.08 * G.rb * close_; }
  else if (${is('brick')}) { float id; c *= sBricks(m, w, vec3(0.206, 0.069, 0.009), 0.07, 0.0, id, sCut) * (1.0 + 0.2 * G.g); }
  else if (${is('iron', 'lid')}) {
    c *= 1.0 + 0.24 * G.g + 0.3 * slow;
    c = mix(c, c * vec3(1.3, 0.96, 0.72), smoothstep(0.08, 0.32, slow));    // a breath of rust
    if (${is('lid')}) { // studs, 38 mm apart
      vec2 q = vec2(sNear(m.x, 0.038), sNear(m.y, 0.038)); float d = max(abs(q.x), abs(q.y)), f_ = 1.0 - smoothstep(0.006, 0.02, px);
      c *= 1.0 + f_ * (0.3 * step(d, 0.010) - 0.36 * step(0.010, d) * step(d, 0.0135));
    }
  }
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

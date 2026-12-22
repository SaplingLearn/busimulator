// The ground's own shader, for ?look=made and ?look=photo (src/look.js): asphalt with stones, seams,
// cracks, sealed cracks, patches, wheel tracks and oil; concrete slabs with tooled joints and a tone
// per slab; brick courses; granite; worn paint; grass; water. One shader for the ground and the
// markings, one draw call each. The two looks differ only in where the grain comes from (src/look-materials.js).
//
// Rules, as for the walls: every pattern multiplies a colour by something that averages about 1, is
// averaged over the pixel and is gone before it would go under a pixel. No discard: the stencil lets
// each pixel be shaded once, top layer first (docs/streets/code_drawing.md, section 2).
import * as THREE from 'three';
import { LAYER, LOOK, LOOK_GLSL } from './look.js';

const K = { base: 0, grass: 1, wood: 2, turf: 3, water: 4, lot: 5, road: 6, slab: 7, path: 8, brick: 9, paver: 10, granite: 11, paint: 12, cast: 13, soil: 14, fresh: 15, bed: 16, brickRoad: 17 };
/** What a colour of ground.js (PALETTE) or markings.js (MARKING_COLORS) stands for. */
export const KIND = {
  base: K.base, grass: K.grass, wood: K.wood, pitch: K.turf, water: K.water, parking: K.lot, plaza: K.path, sidewalk: K.slab, path: K.path,
  cycleway: K.path, steps: K.granite, road: K.road, roadService: K.lot, crossing: K.paint, railBed: K.bed, railTie: K.bed,
  white: K.paint, yellow: K.paint, granite: K.granite, trackAsphalt: K.fresh, trackBrick: K.brick, buffer: K.slab, charcoal: K.paint, brickBand: K.brick,
  treePit: K.soil, crossBrickA: K.brickRoad, crossBrickB: K.brickRoad, tactile: K.cast, plazaGranite: K.paver, plazaBand: K.paver, seal: K.granite, sealRing: K.granite,
  unionBrick: K.brick, unionCourse: K.brick, kenmorePaver: K.brickRoad, kenmoreBrick: K.brick, kenmoreSoldier: K.brick, kenmoreCross: K.brickRoad, kenmoreCrossB: K.brickRoad,
  turfA: K.turf, turfB: K.turf, patioPaver: K.paver, patioJoint: K.granite,
};

const pars = /* glsl */ `
${LOOK_GLSL}
uniform sampler2D lookCrack;
varying vec4 vGround;             // kind, half width of the ribbon, metres along and across
vec2 gTilt = vec2(0.0);           // slope of the surface in world x, z
float gShade = 1.0;               // light lost in joints and gutters, ambient and sun alike
float gh(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
/** Share of a pixel w wide at r that lies within d / 2 of 0. */
float gLine(float r, float d, float w) { return clamp((min(r + 0.5 * w, 0.5 * d) - max(r - 0.5 * w, -0.5 * d)) / w, 0.0, 1.0); }
float gNear(float x, float s) { return x - s * floor(x / s + 0.5); }

vec3 gAsphalt(vec2 p, vec2 dx, vec2 dy, vec2 g, vec2 w, float half_, float edge, float px, bool fresh, bool lanes) {
  vec2 s; float r;
  ${LOOK === 'photo' ? `vec3 k = lookSpread(${LAYER.asphalt}, p, dx, dy, 1.5, s, r);
  if (!fresh) { // the cracked picture only here and there: its cracks are what the eye would find again
    float m = smoothstep(0.55, 0.68, texture2D(lookNoise, p / 37.0 + 0.77).g);
    if (m > 0.0) { vec2 s2; float r2; k = mix(k, lookSpread(${LAYER.asphalt_worn}, p.yx, dx.yx, dy.yx, 3.0, s2, r2), m); s = mix(s, s2.yx, m); }
  }` : `vec3 k = lookSpread(fresh ? ${LAYER.asphalt} : ${LAYER.asphalt_worn}, p, dx, dy, fresh ? 1.5 : 0.62, s, r);`}
  k = mix(vec3(dot(k, vec3(0.3333))), k, 0.6);
  ${LOOK === 'photo' ? `// the worn road's own stones, seen close, from the finer picture
  if (!fresh) { vec2 s2; float r2; vec3 k2 = lookMat(${LAYER.asphalt}, p.yx / 0.9, dx.yx / 0.9, dy.yx / 0.9, s2, r2); k *= mix(1.0, k2.g, 0.55); s += s2.yx * 0.5; }` : ''}
  gTilt += s * 0.55;
  float slow = texture2D(lookNoise, p / 31.0).g - 0.5, mid = texture2D(lookNoise, p.yx / 7.3 + 0.3).g - 0.5;
  vec3 c = (fresh ? vec3(0.062, 0.063, 0.066) : vec3(0.108, 0.107, 0.105)) * k * (1.0 + 0.42 * slow + 0.24 * mid);
  float fine = 1.0 - smoothstep(0.02, 0.12, px);
  vec4 net = texture2D(lookCrack, p / 9.0);
  if (!fresh) {
    // repairs: rectangles of another mix, cut square, sealed round the edge
    vec2 cell = vec2(9.0, 3.4), id = floor(g / cell), q = g - cell * (id + 0.5);
    float h = gh(id + 7.0);
    if (h < 0.2) {
      vec2 size = vec2(1.0 + 3.0 * gh(id + 1.3), 0.7 + 0.9 * gh(id + 2.7)), o = abs(q - (vec2(gh(id + 4.1), gh(id + 5.9)) - 0.5) * (cell - 2.0 * size) * 0.8) - size;
      float e = max(o.x, o.y) + 0.03 * mid, in_ = clamp(0.5 - e / max(px, 0.012), 0.0, 1.0);
      c *= mix(1.0, h < 0.13 ? 0.62 : 1.16, in_);
      c = mix(c, vec3(0.022), 0.85 * gLine(e, 0.05, max(px, 0.006)));
      net.r = mix(net.r, 1.0, in_);
    }
    // cracks: some places have them, most of those sealed with tar
    float where_ = smoothstep(0.52, 0.72, texture2D(lookNoise, p / 57.0 + 0.61).g + 0.25 * slow);
    float d = net.r * 0.25, sealed = step(0.45, gh(floor(p / 9.0) + 3.0));
    float wide = mix(0.007, 0.055 * (0.8 + 0.8 * mid), sealed);
    float cr = clamp(0.5 - (d - wide * 0.5) / max(px, 0.006), 0.0, 1.0) * min(1.0, wide / max(px, 1e-4) + 0.25) * where_;
    c = mix(c, vec3(0.02, 0.02, 0.022), cr * mix(0.75, 0.86, sealed));
    lookRough = mix(lookRough, 0.45, cr * sealed);
    float fn = smoothstep(0.6, 0.74, texture2D(lookNoise, p / 23.0 + 0.17).g) * fine;
    c *= 1.0 - 0.6 * fn * clamp(0.5 - (net.g * 0.25 - 0.004) / max(px, 0.004), 0.0, 1.0);
  }
  if (lanes && half_ > 2.4) {
    float n = max(1.0, floor(2.0 * half_ / 3.3 + 0.35)), lane = 2.0 * half_ / n, u = (g.y + half_) / lane, x = (fract(u) - 0.5) * lane;
    float wob = 0.12 * (texture2D(lookNoise, vec2(g.x / 60.0, 0.37)).g - 0.5);
    float tr = abs(abs(x + wob) - 0.84), track = exp(-tr * tr * 9.0), mid_ = exp(-x * x * 5.0);
    c *= 1.0 + 0.10 * track - 0.17 * mid_ * (0.7 + mid);          // polished where tyres roll, oil between them
    lookRough -= 0.1 * track;
    // the seam where two passes of the paver met
    float se = gNear(u, 1.0) * lane + 0.05 * mid + 0.02 * (net.b - 0.5);
    if (abs(u - 0.5 * n) < 0.5 * n - 0.3) c *= 1.0 - 0.62 * gLine(se, 0.02 + 0.03 * max(0.0, slow), max(px, 0.004)) * (1.0 - smoothstep(0.05, 0.25, px));
  }
  // drips
  c *= 1.0 - 0.32 * smoothstep(0.42, 0.2, texture2D(lookNoise, p / 5.1).a) * smoothstep(0.56, 0.75, texture2D(lookNoise, p / 7.7).g);
  // the gutter: dust, damp and leaves gather there
  float gut = smoothstep(-0.55, -0.02, edge) * step(edge, 0.3);
  c *= 1.0 - 0.45 * gut * (0.75 + 0.5 * mid);
  gShade *= 1.0 - 0.45 * smoothstep(-0.13, 0.0, edge) * step(edge, 0.3);
  return c;
}

/** Cast slabs: size (along, across); a tooled, smoother rim at every joint. */
vec3 gSlabs(vec2 p, vec2 dx, vec2 dy, vec2 g, vec2 w, vec2 size, vec3 colour, int layer, float tone, float px) {
  vec2 id = floor(g / size), q = g - size * (id + 0.5), o = 0.5 * size - abs(q);
  float h = gh(id * 1.7 + 11.0), h2 = gh(id * 2.3 + 5.0), e = min(o.x, o.y);
  vec2 s; float r;
  vec2 off = vec2(h, h2) * 7.0;
  vec3 k = lookMat(layer, p / 2.1 + off, dx / 2.1, dy / 2.1, s, r);
  float rim = smoothstep(0.075, 0.055, e) * (1.0 - smoothstep(0.02, 0.06, px));
  gTilt += s * mix(0.6, 0.15, rim);
  float far = 1.0 - smoothstep(0.4, 1.1, max(w.x / size.x, w.y / size.y));
  float slow = texture2D(lookNoise, p / 19.0).g - 0.5, mid = texture2D(lookNoise, p / 3.1 + 0.4).g - 0.5;
  float t = 1.0 + far * tone * (2.0 * h - 1.0) + 0.26 * slow + 0.12 * mid + 0.07 * rim;
  t *= h2 < 0.04 ? 1.0 + 0.16 * far : 1.0;                                 // one in twenty-five was cast anew
  k = mix(vec3(1.0), k, ${LOOK === 'photo' ? '0.6' : '1.0'});
  vec3 c = colour * k * t * mix(vec3(1.0), vec3(1.02, 1.0, 0.96), h2);
  // stains, gum
  float spot = texture2D(lookNoise, p / 4.3 + 0.7).a;
  c *= 1.0 - 0.24 * smoothstep(0.3, 0.12, spot) * smoothstep(0.58, 0.72, texture2D(lookNoise, p / 2.9 + 0.23).g) * (1.0 - smoothstep(0.02, 0.07, px));
  float gx = max(gLine(o.x, 0.012, w.x), gLine(o.y, 0.012, w.y)) * (1.0 - smoothstep(0.15, 0.5, max(w.x / size.x, w.y / size.y)));
  c = mix(c, colour * 0.2, gx * 0.85);
  // a crack across one slab in fifteen
  if (h > 0.93) { float d = texture2D(lookCrack, p / 9.0).r * 0.25; c *= 1.0 - 0.7 * clamp(0.5 - (d - 0.002) / max(px, 0.004), 0.0, 1.0) * min(1.0, 0.005 / px + 0.2); }
  return c;
}

/** Bricks laid flat, courses along g.x: length, height, joint. */
vec3 gBricks(vec2 p, vec2 dx, vec2 dy, vec2 g, vec2 w, vec3 colour, vec3 size, float px) {
  float row = floor(g.y / size.y), x = g.x + 0.5 * size.x * mod(row, 2.0), col = floor(x / size.x);
  vec2 q = vec2(x - size.x * (col + 0.5), g.y - size.y * (row + 0.5)), o = 0.5 * size.xy - abs(q);
  float h = gh(vec2(col, row)), h2 = gh(vec2(row, col) + 3.0);
  vec2 far = smoothstep(vec2(0.45), vec2(1.0), w / size.xy);
  float ax = mix(gLine(o.x, size.z, w.x), size.z / size.x, far.x), ay = mix(gLine(o.y, size.z, w.y), size.z / size.y, far.y);
  float joint = 1.0 - (1.0 - ax) * (1.0 - ay), seen = 1.0 - max(far.x, far.y);
  vec2 s; float r;
  vec3 k = lookMat(${LAYER.concrete}, p / 0.8 + vec2(h, h2) * 5.0, dx / 0.8, dy / 0.8, s, r);
  float slow = texture2D(lookNoise, p / 13.0).g - 0.5;
  vec3 c = colour * mix(vec3(1.0), k, 0.8) * (1.0 + 0.3 * slow) * (1.0 + seen * 0.3 * (2.0 * h - 1.0) * vec3(1.0, 0.8, 0.7));
  gTilt += s * 0.5 + seen * (vec2(h, h2) - 0.5) * 0.05;
  gTilt += seen * 0.35 * vec2(sign(q.x) * smoothstep(0.008, 0.002, o.x), sign(q.y) * smoothstep(0.008, 0.002, o.y)) * (1.0 - smoothstep(0.003, 0.012, px));
  return mix(c, vec3(0.13, 0.12, 0.105) * k, joint * 0.8);
}
`;

const body = /* glsl */ `
#include <color_fragment>
  vec3 gE = (vec4(-vViewPosition, 0.0) * viewMatrix).xyz, gP3 = cameraPosition + gE;
  vec2 gP = gP3.xz, gDx = dFdx(gE.xz), gDy = dFdy(gE.xz), gG = vGround.zw;
  vec2 gW = max(vec2(length(vec2(dFdx(gG.x), dFdy(gG.x))), length(vec2(dFdx(gG.y), dFdy(gG.y)))), vec2(1e-4));
  float gPx = max(sqrt(length(gDx) * length(gDy)), 1e-4), gHalf = vGround.y;
  int kind = int(vGround.x + 0.5);
  vec2 gF = texture2D(lookField, lookAt(gP3)).rg;
  float edge = gF.r;
  vec3 tint = diffuseColor.rgb;
  lookF0 = 0.04; lookRough = 0.86;
  if (kind == ${K.road} || kind == ${K.lot} || kind == ${K.fresh}) {
    diffuseColor.rgb = gAsphalt(gP, gDx, gDy, gG, gW, gHalf, kind == ${K.road} ? edge : -9.0, gPx, kind == ${K.fresh}, kind == ${K.road});
    if (kind == ${K.lot}) diffuseColor.rgb *= 1.12;
  } else if (kind == ${K.paint}) {
    vec3 under = gAsphalt(gP, gDx, gDy, gG, gW, 0.0, -9.0, gPx, false, false);
    vec2 s; float r;
    vec3 grain = lookMat(${LAYER.asphalt}, gP / 0.7, gDx / 0.7, gDy / 0.7, s, r);
    float wear = 0.5 + 1.5 * (texture2D(lookNoise, gP / 6.1 + 0.2).g - 0.5) + 1.5 * (texture2D(lookNoise, gP / 1.3).g - 0.5)
      + 1.2 * (texture2D(lookNoise, gP / 0.31).r - 0.5) + 0.3 * (grain.g - 1.0);
    vec4 split = texture2D(lookCrack, gP / 9.0);                          // it breaks first along the fine cracks
    wear += 0.5 * smoothstep(0.03, 0.0, split.g * 0.25) * (1.0 - smoothstep(0.01, 0.05, gPx));
    float on = 1.0 - smoothstep(0.52, 1.0, wear) * 0.95;
    diffuseColor.rgb = mix(under, mix(vec3(dot(tint, vec3(0.3333))), tint, 0.78) * vec3(0.62, 0.62, 0.60) * (0.9 + 0.1 * grain), on * 0.93);
    lookRough = mix(0.86, 0.6, on);
  } else if (kind == ${K.slab} || kind == ${K.base} || kind == ${K.path}) {
    vec2 size = kind == ${K.path} ? vec2(1.8, 1.8) : vec2(1.5, 1.5);
    vec2 g = gG;
    if (kind == ${K.slab} && gHalf > 0.0) g.y = abs(g.y) - gHalf;       // count the slabs from the outer edge
    vec3 colour = kind == ${K.base} ? vec3(0.212, 0.206, 0.193) : kind == ${K.path} ? vec3(0.26, 0.247, 0.226) : vec3(0.268, 0.261, 0.247);
    diffuseColor.rgb = gSlabs(gP, gDx, gDy, g, gW, size, colour, ${LAYER.concrete}, 0.1, gPx);
    // the kerb: long granite stones along the carriageway, dark where the gutter meets them
    float k = clamp((0.165 - edge) / max(gPx, 0.004) + 0.5, 0.0, 1.0) * step(-0.6, edge);
    if (k > 0.0 && kind != ${K.path}) {
      vec2 s; float r;
      float a = gNear(gG.x, 2.1), id = floor(gG.x / 2.1 + 0.5);
      vec3 m = lookMat(${LAYER.granite}, gP / 0.55 + gh(vec2(id, 3.0)), gDx / 0.55, gDy / 0.55, s, r);
      vec3 st = vec3(0.34, 0.335, 0.33) * mix(vec3(1.0), m, 0.75) * (0.9 + 0.22 * gh(vec2(id, 1.0)));
      st *= 1.0 - 0.75 * gLine(a, 0.012, gW.x) - 0.55 * smoothstep(0.04, -0.02, edge) - 0.45 * gLine(edge - 0.165, 0.014, gPx);
      st *= 1.0 + 0.16 * gLine(edge - 0.05, 0.03, gPx);
      diffuseColor.rgb = mix(diffuseColor.rgb, st, k); gTilt = mix(gTilt, s * 0.2, k); lookRough = mix(lookRough, 0.6, k);
    }
    diffuseColor.rgb *= 1.0 - 0.22 * exp(-gF.g * 2.2);                  // dirt along the foot of the houses
  } else if (kind == ${K.brick} || kind == ${K.brickRoad}) {
    diffuseColor.rgb = gBricks(gP, gDx, gDy, kind == ${K.brickRoad} ? gG.yx : gG, kind == ${K.brickRoad} ? gW.yx : gW, tint * vec3(0.82, 0.86, 0.9), vec3(0.213, 0.108, 0.007), gPx);
  } else if (kind == ${K.paver}) {
    diffuseColor.rgb = gSlabs(gP, gDx, gDy, gG, gW, vec2(0.92, 0.61), tint * vec3(0.5, 0.5, 0.5), ${LAYER.granite}, 0.13, gPx);
    lookRough = 0.62;
  } else if (kind == ${K.granite} || kind == ${K.cast}) {
    vec2 s; float r;
    vec3 m = lookMat(${LAYER.granite}, gP / 0.6, gDx / 0.6, gDy / 0.6, s, r);
    diffuseColor.rgb = tint * 0.7 * mix(vec3(1.0), m, kind == ${K.cast} ? 0.2 : 0.75);
    if (kind == ${K.cast}) { vec2 q = vec2(gNear(gG.x, 0.06), gNear(gG.y, 0.06)); float d = length(q), f = 1.0 - smoothstep(0.012, 0.04, gPx); gTilt += f * q / 0.03 * smoothstep(0.02, 0.012, d) * 0.8; diffuseColor.rgb *= 1.0 - 0.3 * f * smoothstep(0.012, 0.016, d) * smoothstep(0.024, 0.018, d); }
    lookRough = 0.6;
  } else if (kind == ${K.water}) {
    vec2 a = texture2D(lookNoise, gP / 23.0).rg - 0.5, b = texture2D(lookNoise, gP.yx / 7.0 + 0.4).gr - 0.5;
    gTilt = (a + b) * 0.16 * (1.0 - smoothstep(0.4, 3.0, gPx));
    diffuseColor.rgb = vec3(0.028, 0.045, 0.05); lookRough = 0.25; lookClear = 1.0; lookF0 = 0.02;
  } else {
    // lawn, playing field, wood floor, soil, track bed
    vec2 s; float r;
    bool soil = kind == ${K.soil} || kind == ${K.bed};
    vec3 m = lookSpread(soil ? ${LAYER.asphalt} : ${LAYER.grass}, gP, gDx, gDy, soil ? 0.9 : 1.6, s, r);
    float slow = texture2D(lookNoise, gP / 27.0).g - 0.5, mid = texture2D(lookNoise, gP / 5.3).g - 0.5;
    vec3 lawn = mix(vec3(0.062, 0.095, 0.026), vec3(0.13, 0.125, 0.05), clamp(0.3 + 1.1 * slow + 0.7 * mid, 0.0, 1.0));
    if (kind == ${K.turf}) lawn = vec3(0.04, 0.10, 0.035);
    if (kind == ${K.wood}) lawn *= 0.62;
    diffuseColor.rgb = (soil ? tint * 0.5 * (1.0 + mid) : lawn) * mix(vec3(dot(m, vec3(0.3333))), m, 0.5) * (1.0 + 0.4 * slow);
    gTilt = s * 0.8; lookF0 = 0.02;
  }
`;

/** The material of the ground ('ground') or of what is painted and paved on it ('markings'). */
export function groundMaterial(name) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, depthWrite: false });
  m.name = name;
  m.userData.look = 'ground';
  m.stencilWrite = true; m.stencilRef = 1;
  m.stencilFunc = THREE.NotEqualStencilFunc; m.stencilZPass = THREE.ReplaceStencilOp;
  m.onBeforeCompile = (sh) => {
    const put = (src, at, add) => { if (!src.includes(at)) throw new Error(`street surface: ${at} is gone from three.js`); return src.replace(at, () => add); };
    sh.vertexShader = put(sh.vertexShader, '#include <common>', '#include <common>\nattribute vec4 ground;\nvarying vec4 vGround;');
    sh.vertexShader = put(sh.vertexShader, '#include <begin_vertex>', '#include <begin_vertex>\n  vGround = ground;');
    sh.fragmentShader = put(sh.fragmentShader, '#include <lights_lambert_pars_fragment>', `#include <lights_lambert_pars_fragment>\n${pars}`);
    sh.fragmentShader = put(sh.fragmentShader, '#include <color_fragment>', body);
    sh.fragmentShader = put(sh.fragmentShader, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  normal = normalize(normal - (viewMatrix * vec4(gTilt.x, 0.0, gTilt.y, 0.0)).xyz);`);
    sh.fragmentShader = put(sh.fragmentShader, '#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse *= gShade; reflectedLight.directDiffuse *= gShade;');
  };
  m.customProgramCacheKey = () => `street-surface-1-${LOOK}`;
  return m;
}

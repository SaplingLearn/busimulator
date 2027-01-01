// Bicycles: fourteen kinds of bike built in code (the shapes: src/bicycle-models.js), drawn as one
// multi-draw call for any number of bikes, ridden or parked, near or far; cyclists (a bike crowd
// plus a rider crowd in the 'ride' pose, kept in step), and bike racks.
//
// The kinds that are ridden share the numbers of RIDE (src/character.js): saddle, grips, bottom
// bracket and crank length are what the rider's 'ride' pose reaches for, so hands and feet land on
// the bars and pedals. Scale a bike with its rider's height (frame sizes).
//
// Moving parts are animated in the vertex shader from four numbers per bike: wheel angle, crank
// angle, steering angle and lean. Wheels turn with distance, cranks with the rider's pedalling
// (RIDE.metresPerCrank), the bars steer toward the turn, the whole bike leans into it.
//
// How it is drawn: all kinds, all levels of detail and all things a bike can carry are ranges of ONE
// index buffer. Every frame each visible bike adds its ranges to a list, and the list is drawn with
// one WEBGL_multi_draw call (three.js does this for objects marked isBatchedMesh; without the
// extension it draws them one by one). A bike's numbers are four texels of a texture, found through
// a second texture by draw number. So a basket nobody has costs nothing, and four levels cost no
// more calls than one. The sun's shadow map gets a list of its own, all at the coarsest level.
//
// Which bikes: bikeSpec() below (kind, paint, what it carries, wear); shares are ESTIMATES from
// street photographs (docs/streets/furniture.md): most are black, grey or dark blue. No brand
// marks, no lettering; the shared scheme's bikes have the real ones' colours, with plain fields where those carry a name.

import { lean } from './lean.js';
import { drawsAreDear } from './multi-draw.js';
import { BIKE_SHARE } from './furniture/shared.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RIDE, blobMaterial, BLOB_SHADOW_Y, randomLook, makeRng } from './character.js';
import { createCrowd, POSE } from './crowd.js';
import { bikeModels, bikeTriangles, BIKE_KIND, BIKE_KINDS, BIKE_LODS, ITEM, ITEMS, KIND_AXLES, KIND_HEADS, NOT_RIDEABLE, SLOT } from './bicycle-models.js';

export { BIKE_KIND, BIKE_KINDS };
/** Has this kind a motor? (pure; src/player.js may ask it for the speed) */
export const isElectric = (kind) => kind === BIKE_KIND.electric || kind === BIKE_KIND.delivery || kind === BIKE_KIND.shareElectric || kind === BIKE_KIND.scooter;

/** Frame colours (plain paint, no marks). */
export const BIKE_COLORS = [0x1f2226, 0x2a3b5c, 0x8c2a2a, 0x2e5a44, 0xd8d6cf, 0x6b6f75, 0x3f7fa8, 0xc9a23a, 0x5e3a6e, 0x9cc4b2, 0xb85c2c, 0x14161a];
/** The shared scheme's blue, that of the real one (src/furniture/shared.js, refs/survey/bike-share.md). */
export const SHARE_COLOR = BIKE_SHARE.frame, SHARE_ELECTRIC_COLOR = BIKE_SHARE.electric;

/**
 * Bits of a bike's options mask. Bits 8..10: the panniers' colour, an index into PANNIERS. The
 * locks through a rack, the bag over the saddle and the stand's position belong to a parked bike:
 * they go when it is taken (setTransform). noFront / noSeat: that part has been stolen.
 */
export const BIKE_OPT = {
  basket: 1, rack: 2, panniers: 4, fenders: 8, lamps: 16, lit: 32,
  bottle: 1 << 11, cover: 1 << 12, lockFrame: 1 << 13, lockLeft: 1 << 14, lockRight: 1 << 15, stand: 1 << 16, crate: 1 << 17, box: 1 << 18,
  reflectors: 1 << 19, bell: 1 << 20, guard: 1 << 21, noFront: 1 << 22, noSeat: 1 << 23,
};
const O = BIKE_OPT;
const PARKED_ONLY = O.cover | O.lockLeft | O.lockRight;
// option bit -> item, and the coarsest level of detail it is still drawn at
const OPTION_ITEMS = [['basket', 3], ['rack', 3], ['panniers', 3], ['fenders', 2], ['lamps', 1], ['bottle', 2], ['cover', 3], ['lockFrame', 1], ['lockLeft', 2], ['lockRight', 2], ['crate', 3], ['box', 3], ['reflectors', 1], ['bell', 1], ['guard', 2]]
  .map(([n, lod]) => ({ bit: O[n], item: ITEM[n], lod }));
const PANNIERS = [0x1d1f22, 0x3a3d42, 0xc9a23a, 0x9a2e2a, 0x27344f, 0x4f5a3a, 0xc2662e, 0x2d6b70]; // ESTIMATE: plain

const BIKE_FLOATS = 16;           // per bike: x y z heading | wheel crank steer lean | colour scale pitch kind | flags wear seed 0
const LEAN_RATE = 6;
const LOD_AT = [2.8, 7.5, 20];      // m: level 0 nearer than the first, then 1, 2 and 3 (distances for lodDistance 14 or more)
const CAST_DISTANCE = 120;        // m: no shadow from the sun beyond this (as for people, src/crowd.js)
const LOD_SLACK = 1.07;           // a level is left only this far past its distance: no flicker at the edge
const MAX_NEAR = 5, MAX_MIDDLE = 16; // bikes at level 0 and 1 at once; a full rack beside the camera pulls the distances in
const DRAWS_PER_BIKE = 11;        // the most ranges one bike is drawn as
const NO_WHEEL_PITCH = -0.3, NO_WHEEL_DROP = 0.38; // rad, and metres down per radian (the back wheel stays on the ground)
const IND_W = 256;                // width of the draw-number -> bike texture

// colour (linear), gloss, metal: by SLOT
const SLOTS = {
  frame: [0, 0.55, 0], tire: [0x26262a, 0.05, 0], alu: [0xb4b8bb, 0.5, 0.75], black: [0x1b1c1e, 0.16, 0], dark: [0x3c3f43, 0.35, 0.4], basket: [0x222427, 0.25, 0],
  pannier: [0, 0.06, 0], lampFront: [0xdfe2e0, 0.9, 0.2], lampRear: [0x8c1512, 0.8, 0], chrome: [0xd4d8da, 0.9, 1], rimAlu: [0xbfc3c6, 0.5, 0.7], rimBlack: [0x1a1b1d, 0.4, 0],
  chain: [0x5b574f, 0.4, 0.5], cog: [0x8d9091, 0.5, 0.7], leather: [0x5b3a22, 0.25, 0], red: [0xa81812, 0.9, 0], white: [0xd9d7cd, 0.4, 0], amber: [0xd97a14, 0.9, 0], tan: [0xa98455, 0.08, 0],
  cable: [0x17181a, 0.3, 0], bottle: [0, 0.4, 0], bag: [0, 0.35, 0], fork: [0, 0.5, 0], crate: [0, 0.2, 0], box: [0, 0.1, 0], lock: [0, 0.3, 0], grip: [0, 0.08, 0], rotor: [0xa6aaad, 0.7, 0.8],
  battery: [0x141517, 0.6, 0], grey: [0xa4a8aa, 0.3, 0.2],
  guard: [0x3b3e41, 0.25, 0], field: [BIKE_SHARE.white, 0.45, 0], deep: [BIKE_SHARE.deep, 0.45, 0], teal: [BIKE_SHARE.teal, 0.45, 0], orange: [BIKE_SHARE.orange, 0.45, 0], // the share bike's guards and plates
};
const lin = (hex) => { const k = new THREE.Color(hex); return `vec3(${k.r.toFixed(4)}, ${k.g.toFixed(4)}, ${k.b.toFixed(4)})`; };
const names = Object.keys(SLOT), f4 = (v) => v.toFixed(4);
// parts whose colour differs from bike to bike: four choices each, by the bike's seed
const CHOICES = {
  bottle: [0x2c3036, 0xbfd3dc, 0xd8d8d4, 0x7fa9c4], bag: [0xe4e4e0, 0xe4e4e0, 0x23252a, 0xc9b48c], fork: [0, 0x17181a, 0, 0x17181a], crate: [0x2a2d33, 0x2b4a86, 0x8c8f92, 0x9a2c26],
  box: [0x1a1b1e, 0x1a1b1e, 0x2c3138, 0x7d2420], lock: [0x17181a, 0x17181a, 0x202329, 0xc4791c], grip: [0x17181a, 0x17181a, 0x5b3a22, 0x3a3c40],
};

const VERT_HEAD = /* glsl */ `
attribute vec4 aBike;   // part, colour slot, shade 0..255, 0
#ifdef BIKE_COLOR
flat varying vec3 vBikeColor;
flat varying vec4 vBikeInfo;  // slot, wear, seed, lit
varying vec4 vBikeAt;         // the point on the bike, at rest, and the shade
const vec3 SLOT_COLOR[${names.length}] = vec3[${names.length}](${names.map((n) => lin(SLOTS[n][0])).join(', ')});
const vec3 PANNIERS[8] = vec3[8](${PANNIERS.map(lin).join(', ')});
${Object.entries(CHOICES).map(([n, c]) => `const vec3 PICK_${n}[4] = vec3[4](${c.map(lin).join(', ')});`).join('\n')}
#endif
const vec4 AXLES[${KIND_AXLES.length}] = vec4[${KIND_AXLES.length}](${KIND_AXLES.map((a) => `vec4(${a.map(f4).join(', ')})`).join(', ')});
const vec4 HEADS[${KIND_HEADS.length}] = vec4[${KIND_HEADS.length}](${KIND_HEADS.map((a) => `vec4(${a.map(f4).join(', ')})`).join(', ')});
const vec3 BB = vec3(${RIDE.bb.map(f4).join(', ')});
vec3 bikeRotX(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c); }
vec3 bikeRotAxis(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
void bikeTransform(out vec3 P, out vec3 N) {
  ivec2 size = textureSize(batchingIdTexture, 0);
  int draw = gl_DrawID;
#ifndef BIKE_COLOR
  draw += size.x * (size.y / 2);   // the shadow map's own list: the second half
#endif
  int bike = int(texelFetch(batchingIdTexture, ivec2(draw % size.x, draw / size.x), 0).r) * 4;
  int w = textureSize(batchingTexture, 0).x;
  ivec2 at = ivec2(bike % w, bike / w);
  vec4 iPos = texelFetch(batchingTexture, at, 0), iBike = texelFetch(batchingTexture, at + ivec2(1, 0), 0), iCol = texelFetch(batchingTexture, at + ivec2(2, 0), 0);
  int part = int(aBike.x + 0.5), kind = int(iCol.w + 0.5);
  vec4 ax = AXLES[kind], hd = HEADS[kind];
  vec3 p = position, n = normal;
  if (part == 1) { vec3 c = vec3(0.0, ax.y, ax.x); float a = -iBike.x * ${f4(RIDE.wheelRadius)} / ax.y; p = bikeRotX(p - c, a) + c; n = bikeRotX(n, a); }
  else if (part == 2) { vec3 c = vec3(0.0, ax.w, ax.z); float a = -iBike.x * ${f4(RIDE.wheelRadius)} / ax.w; p = bikeRotX(p - c, a) + c; n = bikeRotX(n, a); }
  else if (part == 4) { p = bikeRotX(p - BB, -iBike.y) + BB; n = bikeRotX(n, -iBike.y); }
  else if (part == 5 || part == 6) {
    vec3 arm = vec3(0.0, 0.0, part == 6 ? -${f4(RIDE.crank)} : ${f4(RIDE.crank)});
    p += bikeRotX(arm, -iBike.y) - arm;
  }
  if (part == 2 || part == 3) { vec3 o = vec3(0.0, hd.xy), k = vec3(0.0, hd.zw); p = bikeRotAxis(p - o, k, iBike.z) + o; n = bikeRotAxis(n, k, iBike.z); }
  p *= iCol.y;
  float cr = cos(iBike.w), sr = sin(iBike.w), cp = cos(iCol.z), sp = sin(iCol.z), ch = cos(iPos.w), sh = sin(iPos.w);
  p = vec3(p.x * cr - p.y * sr, p.x * sr + p.y * cr, p.z); n = vec3(n.x * cr - n.y * sr, n.x * sr + n.y * cr, n.z);
  p = vec3(p.x, p.y * cp - p.z * sp, p.y * sp + p.z * cp); n = vec3(n.x, n.y * cp - n.z * sp, n.y * sp + n.z * cp);
  P = vec3(p.x * ch + p.z * sh, p.y, -p.x * sh + p.z * ch) + iPos.xyz;
  N = normalize(vec3(n.x * ch + n.z * sh, n.y, -n.x * sh + n.z * ch));
#ifdef BIKE_COLOR
  vec4 iMore = texelFetch(batchingTexture, at + ivec2(3, 0), 0);
  int slot = int(aBike.y + 0.5), flags = int(iMore.x + 0.5);
  float c = iCol.x; float r = floor(c / 65536.0); float g = floor((c - r * 65536.0) / 256.0); float b = c - r * 65536.0 - g * 256.0;
  vec3 s = vec3(r, g, b) / 255.0;
  vec3 paint = mix(s / 12.92, pow((s + 0.055) / 1.055, vec3(2.4)), step(0.04045, s));
  vBikeColor = SLOT_COLOR[slot];
  if (slot == ${SLOT.frame}) vBikeColor = paint;
  else if (slot == ${SLOT.pannier}) vBikeColor = PANNIERS[(flags >> 1) & 7];
${Object.keys(CHOICES).map((n, i) => `  else if (slot == ${SLOT[n]}) { int q = int(fract(iMore.z * ${(7.31 + i * 3.77).toFixed(2)}) * 4.0); vBikeColor = ${n === 'fork' ? 'q == 0 || q == 2 ? paint : ' : ''}PICK_${n}[q]; }`).join('\n')}
  vBikeInfo = vec4(float(slot), iMore.y, iMore.z, float(flags & 1));
  vBikeAt = vec4(position, aBike.z / 255.0);
#endif
}
`;
const FRAG_HEAD = /* glsl */ `
flat varying vec3 vBikeColor;
flat varying vec4 vBikeInfo;
varying vec4 vBikeAt;
const vec2 SLOT_GLOSS[${names.length}] = vec2[${names.length}](${names.map((n) => `vec2(${f4(SLOTS[n][1])}, ${f4(SLOTS[n][2])})`).join(', ')});
float bikeHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float bikeNoise(vec3 p) {
  vec3 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(bikeHash(i), bikeHash(i + vec3(1, 0, 0)), f.x), mix(bikeHash(i + vec3(0, 1, 0)), bikeHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(bikeHash(i + vec3(0, 0, 1)), bikeHash(i + vec3(1, 0, 1)), f.x), mix(bikeHash(i + vec3(0, 1, 1)), bikeHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
`;
// paint, dirt and rust: dust on what is low, brown specks on worn steel, the chain's links; fine
// grain fades out with distance (it would shimmer)
const FRAG_COLOR = /* glsl */ `
  int bikeSlot = int(vBikeInfo.x + 0.5);
  float bikeWear = vBikeInfo.y, bikeNear = 1.0 - smoothstep(3.0, 9.0, vViewPosition.z);
  vec2 bikeGloss = SLOT_GLOSS[bikeSlot];
  vec3 bikeCol = vBikeColor * vBikeAt.w;
  {
    vec3 q = vBikeAt.xyz + vBikeInfo.z * 17.0;
    float coarse = bikeNear > 0.0 ? mix(0.5, bikeNoise(q * 38.0), bikeNear) : 0.5, fine = bikeNear > 0.0 ? mix(0.5, bikeNoise(q * 210.0), bikeNear) : 0.5;
    if (bikeSlot == ${SLOT.chain}) {
      float link = abs(fract(vBikeAt.z / 0.0254) - 0.5) * 2.0;
      bikeCol *= mix(1.0, 0.45 + 0.9 * smoothstep(0.25, 0.5, link), bikeNear);
      bikeCol = mix(bikeCol, vec3(0.16, 0.055, 0.02), smoothstep(0.35, 0.9, bikeWear) * (0.5 + 0.5 * coarse));
    }
    bool steel = bikeSlot == ${SLOT.cog} || bikeSlot == ${SLOT.dark} || bikeSlot == ${SLOT.chrome} || bikeSlot == ${SLOT.alu} || bikeSlot == ${SLOT.basket} || bikeSlot == ${SLOT.rotor};
    float rust = steel ? smoothstep(0.5, 1.0, bikeWear) * smoothstep(0.45, 0.75, coarse * 0.6 + fine * 0.4) * 0.85
      : bikeSlot == ${SLOT.frame} ? 0.8 * smoothstep(0.5, 1.0, bikeWear) * smoothstep(0.66, 0.79, coarse * 0.55 + fine * 0.45 + 0.05 * bikeWear) * bikeNear : 0.0;
    bikeCol = mix(bikeCol, vec3(0.14, 0.062, 0.03) * (0.6 + 0.8 * fine), rust);
    bool tyre = bikeSlot == ${SLOT.tire};
    float low = tyre ? 0.55 : 1.0 - smoothstep(0.12, 0.62, vBikeAt.y);
    float dust = (0.1 + 0.6 * bikeWear) * low * (0.35 + 0.9 * coarse);
    bikeCol = mix(bikeCol, vec3(0.15, 0.125, 0.095), clamp(dust * (tyre ? 0.6 : 0.62), 0.0, 0.8));
    bikeGloss *= (1.0 - 0.9 * max(rust, clamp(dust * 1.3, 0.0, 1.0))) * (1.0 - 0.45 * bikeWear);
  }
  vec4 diffuseColor = vec4( diffuse * bikeCol, opacity );`;
// gloss: the sky (and the ground, darker) mirrored in paint and metal, and the sun's glint, both
// scaled by the light that falls on the spot, so nothing shines in the dark
const FRAG_GLOSS = /* glsl */ `
  #include <aomap_fragment>
  if (bikeGloss.x > 0.02) {
    vec3 k = 1.0 / max(diffuseColor.rgb, vec3(0.002)), amb = reflectedLight.indirectDiffuse * k, dir = reflectedLight.directDiffuse * k;
    vec3 V = normalize(vViewPosition), up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, M = reflect(-V, normal);
    float sky = smoothstep(-0.12, 0.35, dot(M, up)), edge = pow(1.0 - clamp(dot(normal, V), 0.0, 1.0), 4.0);
    float mirror = bikeGloss.x * (0.045 + 0.4 * edge) * (0.12 + 0.88 * sky);
    vec3 metal = diffuseColor.rgb * bikeGloss.y;
    reflectedLight.directDiffuse *= 1.0 - 0.55 * bikeGloss.y; reflectedLight.indirectDiffuse *= 1.0 - 0.45 * bikeGloss.y;
    reflectedLight.indirectDiffuse += (amb + 0.35 * dir) * (mirror + metal * bikeGloss.x * (0.15 + 1.0 * sky));
    #if NUM_DIR_LIGHTS > 0
      float glint = pow(max(dot(M, directionalLights[0].direction), 0.0), 48.0);
      reflectedLight.directDiffuse += dir * glint * bikeGloss.x * (0.5 + 1.5 * metal);
    #endif
    if (lookState.x > 0.05 && LOOK_F > 0.5) { // after dark, from medium up, the lamps stand in it: along every edge, and on what faces up
      vec3 n = (vec4(normal, 0.0) * viewMatrix).xyz;
      reflectedLight.directDiffuse += lookLampLight(cameraPosition + lookFromEye(vViewPosition), vec3(n.x, 0.6, n.z)) * bikeGloss.x * (0.32 * edge + 0.1 * smoothstep(0.75, 1.0, dot(M, up)) * (0.2 + metal));
    }
  }`;

let _materials = null;
function bikeMaterials() {
  if (_materials) return _materials;
  const identity = 'mat4 batchingMatrix = mat4(1.0);'; // the bikes place themselves
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff });
  material.name = 'bicycle';
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>\n#define BIKE_COLOR\n${VERT_HEAD}`)
      .replace('#include <batching_vertex>', identity)
      .replace('#include <beginnormal_vertex>', 'vec3 bikeP, bikeN; bikeTransform(bikeP, bikeN); vec3 objectNormal = bikeN;')
      .replace('#include <begin_vertex>', 'vec3 transformed = bikeP;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_HEAD}`)
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', FRAG_COLOR)
      .replace('#include <aomap_fragment>', FRAG_GLOSS)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vBikeInfo.w > 0.5) totalEmissiveRadiance += bikeSlot == ${SLOT.lampFront} ? vec3(1.6, 1.5, 1.3) : bikeSlot == ${SLOT.lampRear} ? vec3(1.5, 0.06, 0.04) : vec3(0.0);`);
  };
  material.customProgramCacheKey = () => 'bicycle';
  const depth = new THREE.MeshDepthMaterial();
  depth.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>\n${VERT_HEAD}`)
      .replace('#include <batching_vertex>', identity)
      .replace('#include <begin_vertex>', 'vec3 bikeP, bikeN; bikeTransform(bikeP, bikeN); vec3 transformed = bikeP;');
  };
  depth.customProgramCacheKey = () => 'bicycle-depth';
  _materials = { material, depth };
  return _materials;
}
/** The default bike's geometry at a level of detail (0 near .. 3 far), as a geometry of its own. */
export function buildBicycleGeometry(lod = 0, kind = 0) {
  const { geometry, ranges } = bikeModels(), b = (kind * BIKE_LODS + lod) * ITEMS.length * 2, g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'aBike']) g.setAttribute(k, geometry.getAttribute(k));
  g.setIndex(new THREE.BufferAttribute(geometry.index.array.slice(ranges[b], ranges[b + 4] + ranges[b + 5]), 1));
  return g;
}

/** The mesh three.js draws with one multi-draw call: two draw lists (camera, shadow map) over the shared geometry. */
class BikeBatch extends THREE.Mesh {
  constructor(capacity) {
    const { material, depth } = bikeMaterials(), max = capacity * DRAWS_PER_BIKE;
    super(bikeModels().geometry, material);
    this.isBatchedMesh = true;
    this.customDepthMaterial = depth;
    this.frustumCulled = false;
    this.name = 'bicycles';
    const rows = Math.ceil(max / IND_W), w = Math.max(4, Math.ceil(Math.sqrt(capacity)) * 4);
    this.half = rows * IND_W;
    this.data = new Float32Array(w * Math.ceil((capacity * 4) / w) * 4);
    this.ids = new Uint32Array(this.half * 2);
    this._matricesTexture = new THREE.DataTexture(this.data, w, this.data.length / 4 / w, THREE.RGBAFormat, THREE.FloatType);
    this._indirectTexture = new THREE.DataTexture(this.ids, IND_W, rows * 2, THREE.RedIntegerFormat, THREE.UnsignedIntType);
    this._matricesTexture.needsUpdate = this._indirectTexture.needsUpdate = true;
    this._colorsTexture = null;
    this._multiDrawBytesPerElement = 4;
    this.lists = [0, 1].map(() => ({ starts: new Int32Array(max), counts: new Int32Array(max), n: 0 }));
    this.use(0);
  }
  use(k) { const l = this.lists[k]; this._multiDrawStarts = l.starts; this._multiDrawCounts = l.counts; this._multiDrawCount = l.n; }
  onBeforeShadow() { this.use(1); }
  onAfterShadow() { this.use(0); }
  dispose() { this._matricesTexture.dispose(); this._indirectTexture.dispose(); } // the geometry is shared
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const wrapAngle = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

/**
 * Many bikes, ridden or parked, in one draw call. Per bike: kind, position, heading, colour, scale,
 * what it carries, wear, and either a speed (wheels and cranks then turn, bars steer and the bike
 * leans from the heading changes) or fixed angles for a parked bike.
 * lodDistance: below 14 m it pulls the detail distances in proportion. occlude: leave out what stands behind
 * a building (view.culling), for bikes nobody else has tested.
 */
export function createBicycleCrowd({ capacity = 64, lodDistance = 30, maxDistance = 350, castShadow = false, receiveShadow = true, camera = null, occlude = false } = {}) {
  const { ranges } = bikeModels(), I2 = ITEMS.length * 2;
  const object = new THREE.Group();
  object.name = 'bicycles';
  const mesh = new BikeBatch(capacity);
  mesh.castShadow = castShadow; mesh.receiveShadow = receiveShadow;
  object.add(mesh);
  const N = capacity, data = mesh.data, ids = mesh.ids, half = mesh.half, main = mesh.lists[0], shade = mesh.lists[1];
  const px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N), hd = new Float32Array(N);
  const speed = new Float32Array(N), wheelA = new Float32Array(N), crankA = new Float32Array(N), steer = new Float32Array(N);
  const roll = new Float32Array(N), pitch = new Float32Array(N), lastHd = new Float32Array(N);
  const color = new Float32Array(N), scale = new Float32Array(N).fill(1), opts = new Int32Array(N), kind = new Uint8Array(N), wear = new Float32Array(N).fill(0.2), seed = new Float32Array(N);
  const visible = new Uint8Array(N).fill(1), auto = new Uint8Array(N).fill(1), fresh = new Uint8Array(N).fill(1), dirty = new Uint8Array(N).fill(1), moved = new Uint8Array(N), lodOf = new Uint8Array(N).fill(3);
  for (let i = 0; i < N; i++) { color[i] = BIKE_COLORS[i % BIKE_COLORS.length]; crankA[i] = (i * 2.399) % (2 * Math.PI); wheelA[i] = i * 1.3; seed[i] = (i * 0.61803) % 1; }
  let count = 0, nNear = 0, nFar = 0, nTris = 0, triNear = 0, triFar = 0, lastMs = 0, idDirty = false, pull = 1, held = -1;
  const at = LOD_AT.map((d) => d * Math.min(1, lodDistance / 14)), nLod = new Int32Array(BIKE_LODS);
  const camPos = new THREE.Vector3(), sphere = new THREE.Sphere();

  /** Puts the ranges of a list in order of where they start. They are a hundred at most. */
  function alike(list, off) {
    const { starts: S, counts: C } = list;
    for (let k = 1; k < list.n; k++) {
      const s = S[k], c = C[k], id = ids[off + k]; let j = k - 1;
      while (j >= 0 && (S[j] > s || (S[j] === s && C[j] > c))) { S[j + 1] = S[j]; C[j + 1] = C[j]; ids[off + j + 1] = ids[off + j]; j--; }
      if (j + 1 !== k) { S[j + 1] = s; C[j + 1] = c; ids[off + j + 1] = id; idDirty = true; }
    }
  }
  /** Add one range to a list, joining it to the one before when they touch and belong to the same bike. */
  function draw(list, off, i, base, item) {
    const c = ranges[base + item * 2 + 1];
    if (!c) return 0;
    const s = ranges[base + item * 2] * 4, n = list.n;
    if (n && ids[off + n - 1] === i && list.starts[n - 1] + list.counts[n - 1] * 4 === s) { list.counts[n - 1] += c; return c; }
    list.starts[n] = s; list.counts[n] = c;
    if (ids[off + n] !== i) { ids[off + n] = i; idDirty = true; }
    list.n = n + 1;
    return c;
  }
  function drawBike(list, off, i, lod) {
    const base = (kind[i] * BIKE_LODS + lod) * I2, o = opts[i];
    let n = draw(list, off, i, base, ITEM.body);
    if (!(o & O.noFront)) n += draw(list, off, i, base, ITEM.front);
    if (!(o & O.noSeat)) n += draw(list, off, i, base, ITEM.seat);
    for (let k = 0; k < OPTION_ITEMS.length; k++) {
      const q = OPTION_ITEMS[k];
      if ((o & q.bit) && (lod <= q.lod || (q.bit === O.lamps && (o & O.lit)))) n += draw(list, off, i, base, q.item);
    }
    if ((o & O.stand) && lod < 2) n += draw(list, off, i, base, !auto[i] && !moved[i] && roll[i] > -0.02 && roll[i] < 0.135 ? ITEM.standDown : ITEM.standUp);
    return n / 3;
  }
  function write(i) {
    const o = i * BIKE_FLOATS, nose = opts[i] & O.noFront ? NO_WHEEL_PITCH : 0; // no front wheel: down on the fork's ends
    data[o] = px[i]; data[o + 1] = py[i] + nose * NO_WHEEL_DROP; data[o + 2] = pz[i]; data[o + 3] = hd[i];
    data[o + 4] = wheelA[i]; data[o + 5] = crankA[i]; data[o + 6] = steer[i]; data[o + 7] = roll[i];
    data[o + 8] = color[i]; data[o + 9] = scale[i]; data[o + 10] = pitch[i] + nose; data[o + 11] = kind[i];
    data[o + 12] = ((opts[i] & O.lit) ? 1 : 0) + ((opts[i] >> 8) & 7) * 2; data[o + 13] = wear[i]; data[o + 14] = seed[i];
    dirty[i] = 0;
  }

  function update(dt, view = null) {
    const t0 = performance.now();
    dt = Math.min(Math.max(dt, 0), 0.1);
    const cam = view?.camera ?? camera, frustum = view?.frustum ?? null, see = occlude ? view?.culling?.sphereVisible ?? null : null;
    if (cam) cam.getWorldPosition(camPos);
    main.n = shade.n = 0; nTris = triNear = triFar = 0; idDirty = false;
    nLod.fill(0);
    const k = 1 - Math.exp(-LEAN_RATE * dt);
    let any = false;
    for (let i = 0; i < count; i++) {
      if (!visible[i]) continue;
      if (auto[i]) {
        const v = speed[i];
        wheelA[i] = (wheelA[i] + v / (RIDE.wheelRadius * scale[i]) * dt) % (200 * Math.PI);
        if (fresh[i]) { lastHd[i] = hd[i]; fresh[i] = 0; }
        const turn = dt > 0 ? wrapAngle(hd[i] - lastHd[i]) / dt : 0;
        lastHd[i] = hd[i];
        const wb = (RIDE.rearAxleZ - RIDE.frontAxleZ) * scale[i];
        const steerT = v > 0.3 ? clamp(Math.atan(wb * turn / v), -0.5, 0.5) : steer[i];
        steer[i] += (steerT - steer[i]) * k;
        roll[i] += (clamp(Math.atan(turn * v / 9.81), -0.45, 0.45) - roll[i]) * k;
        dirty[i] = 1;
      }
      let lod = 0, d = 0;
      if (cam) {
        const dx = px[i] - camPos.x, dy = py[i] + 0.5 - camPos.y, dz = pz[i] - camPos.z; d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d > maxDistance) continue;
        // the level by distance; the one it has now holds a little longer
        const old = lodOf[i];
        for (lod = 0; lod < 3; lod++) if (d < at[lod] * lean.near * (lod < 2 ? pull : 1) * (old <= lod ? LOD_SLACK : 1)) break;
        if (held >= 0) lod = held;
        lodOf[i] = lod;
      }
      if (see) { if (!see(px[i], py[i] + 0.55 * scale[i], pz[i], 1.0 * scale[i])) { moved[i] = 0; continue; } } // (behind a building too)
      else if (frustum) { sphere.center.set(px[i], py[i] + 0.55 * scale[i], pz[i]); sphere.radius = 1.0 * scale[i]; if (!frustum.intersectsSphere(sphere)) { moved[i] = 0; continue; } }
      nLod[lod]++;
      if (dirty[i]) { write(i); any = true; }
      const n = drawBike(main, 0, i, lod);
      if (lod < 2) triNear += n; else triFar += n;
      if (mesh.castShadow && d < CAST_DISTANCE && d < lean.cast) drawBike(shade, half, i, 3); // the coarsest: a shadow map texel is 6 to 13 cm
      moved[i] = 0;
    }
    nNear = nLod[0] + nLod[1]; nFar = nLod[2] + nLod[3]; nTris = triNear + triFar;
    // a full rack beside the camera: bring the near distances in, gently; let them out again later
    if (nLod[0] > MAX_NEAR || nLod[1] > MAX_MIDDLE) pull = Math.max(0.6, pull * 0.96); else if (pull < 1 && nLod[0] < MAX_NEAR && nLod[1] < MAX_MIDDLE - 3) pull = Math.min(1, pull * 1.002);
    if (any) mesh._matricesTexture.needsUpdate = true;
    if (drawsAreDear.value) { alike(main, 0); alike(shade, half); } // equal bikes side by side: one instanced call (src/multi-draw.js)
    if (idDirty) mesh._indirectTexture.needsUpdate = true;
    mesh.visible = main.n > 0;
    mesh.use(0);
    lastMs = performance.now() - t0;
  }

  const api = {
    object, capacity,
    get count() { return count; },
    setCount(n) { const old = count; count = clamp(n | 0, 0, capacity); for (let i = old; i < count; i++) fresh[i] = 1; },
    /** Move a bike. A parked one that is moved has been taken: its lock, saddle bag and stand come off or up. */
    setTransform(i, x, y, z, heading) { px[i] = x; py[i] = y; pz[i] = z; hd[i] = heading; dirty[i] = moved[i] = 1; opts[i] &= ~PARKED_ONLY; },
    /** m/s; turns the wheels (and, for a ridden bike, steering and lean follow the heading). */
    setSpeed(i, v) { speed[i] = v; },
    setColor(i, hex) { color[i] = hex; dirty[i] = 1; },
    /** Which kind of bike (BIKE_KIND). */
    setKind(i, k) { kind[i] = k; dirty[i] = 1; },
    getKind(i) { return kind[i]; }, getColor(i) { return color[i]; },
    /** Everything about a bike but where it is: { kind, color, options, wear } (bikeSpec). */
    setSpec(i, s) { kind[i] = s.kind; color[i] = s.color; opts[i] = s.options; wear[i] = s.wear; seed[i] = s.seed; dirty[i] = 1; },
    /** 0 new .. 1 rusty and dirty. */
    setWear(i, w) { wear[i] = w; dirty[i] = 1; },
    /** Options mask (BIKE_OPT bits, panniers' colour index << 8). */
    setOptions(i, mask) { opts[i] = mask; dirty[i] = 1; },
    getOptions(i) { return opts[i]; },
    /** Light (or put out) the lamps of every bike that has them. */
    setLit(on) { for (let i = 0; i < N; i++) { const m = opts[i], b = on && (m & O.lamps) ? m | O.lit : m & ~O.lit; if (b !== m) { opts[i] = b; dirty[i] = 1; } } },
    /** Frame size: the rider's build height (1 = reference). */
    setScale(i, s) { scale[i] = s; dirty[i] = 1; },
    /** Crank angle, radians (0 = right pedal forward, then down). */
    setCrank(i, a) { crankA[i] = a; dirty[i] = 1; },
    setWheel(i, a) { wheelA[i] = a; dirty[i] = 1; },
    setSteer(i, a) { steer[i] = a; dirty[i] = 1; },
    setLean(i, r, p = 0) { roll[i] = r; pitch[i] = p; dirty[i] = 1; },
    getCrank(i) { return crankA[i]; }, getWheel(i) { return wheelA[i]; }, getSteer(i) { return steer[i]; }, getLean(i) { return roll[i]; }, getScale(i) { return scale[i]; },
    /** false: a parked bike: nothing is derived from speed or heading; set the angles yourself. */
    setAuto(i, on) { auto[i] = on ? 1 : 0; },
    setVisible(i, v) { visible[i] = v ? 1 : 0; },
    /** A parked bike in one call: still, front wheel turned a little; lean (radians, + to its left) against a rack. */
    park(i, x, y, z, heading, colorHex = color[i], turned = 0.25, lean = 0) {
      px[i] = x; py[i] = y; pz[i] = z; hd[i] = heading; color[i] = colorHex;
      auto[i] = 0; speed[i] = 0; roll[i] = lean; pitch[i] = 0; steer[i] = turned; dirty[i] = 1;
    },
    /** Draw every bike at one level of detail (0..3; -1: by distance again), for looking at them. */
    holdLod(k) { held = k; },
    update,
    stats() { return `bikes ${count}: ${nLod.join('/')} by detail, ${main.n ? 1 : 0} call (${main.n} ranges), ${(nTris / 1000).toFixed(1)}k tris, ${lastMs.toFixed(2)} ms`; },
    get info() { return { count, near: nNear, far: nFar, ms: lastMs, calls: main.n ? 1 : 0, triangles: nTris, trianglesNear: nNear ? triNear / nNear : bikeTriangles(0, 1), trianglesFar: nFar ? triFar / nFar : bikeTriangles(0, 3) }; },
    dispose() { object.removeFromParent(); mesh.dispose(); },
  };
  return api;
}

// ==== which bikes there are =========================================================================
// weight of each kind among parked and among ridden bikes, percent (ESTIMATES; e-bikes together one in
// eight and a scooter or two at a busy rack: furniture.md 1.4). Shared bikes park only at docks.
const K = BIKE_KIND;
const PARKED_MIX = [[K.city, 17], [K.hybrid, 19], [K.mountain, 13], [K.road, 11], [K.fixed, 9], [K.stepthrough, 8], [K.electric, 8.5], [K.delivery, 3], [K.folding, 3], [K.cruiser, 2.5], [K.bmx, 1.5], [K.scooter, 4.5]];
const RIDDEN_MIX = [[K.city, 13], [K.hybrid, 17], [K.mountain, 8], [K.road, 12], [K.fixed, 8], [K.stepthrough, 6], [K.electric, 9], [K.delivery, 8], [K.folding, 2], [K.cruiser, 1], [K.share, 11], [K.shareElectric, 5]]; // the scheme's electric ones: one ride in three
const DOCK_ELECTRIC = 0.21; // of the scheme's bikes: 1,273 of 6,100 (December 2026, refs/survey/bike-share.md)
const shared = (kind, r, seed) => ({ kind, color: kind === K.share ? SHARE_COLOR : SHARE_ELECTRIC_COLOR, options: O.lamps | O.bell | O.reflectors, wear: 0.12 + 0.3 * r(), seed, ride: true });
// paint: mostly black, grey and dark blue
const COMMON = [[0x17181a, 30], [0x1f2226, 10], [0x4a4e53, 13], [0x83888c, 9], [0x1f2d4a, 15], [0x2a3b5c, 6], [0x7a2322, 5], [0xc9c8c1, 5], [0x24483a, 4], [0x2f6a94, 2], [0xa8561f, 1]];
const LADIES = [[0x17181a, 26], [0x9fc0b4, 12], [0xcfccc0, 16], [0x1f2d4a, 14], [0x7a2322, 10], [0x7fa6bd, 8], [0x5b6066, 14]];
const ELECTRIC = [[0x17181a, 48], [0x2b2e33, 14], [0xd8d6cc, 26], [0x4a4e53, 12]];
const DARK = [[0x17181a, 80], [0x3a3d42, 20]];
const PAINT = { [K.stepthrough]: LADIES, [K.cruiser]: LADIES, [K.electric]: ELECTRIC, [K.delivery]: DARK, [K.scooter]: DARK };
const pick = (list, u) => { let sum = 0; for (const [, w] of list) sum += w; u *= sum; for (const [v, w] of list) if ((u -= w) < 0) return v; return list[0][0]; };
// chance of each extra by kind: [lamps, mudguards, rack, basket, bottle cage, bell, reflectors, chain guard]
const EXTRAS = {
  [K.city]: [0.55, 0.55, 0.4, 0.14, 0.15, 0.5, 0.75, 0.45], [K.stepthrough]: [0.5, 0.7, 0.4, 0.45, 0.05, 0.6, 0.75, 0.7], [K.road]: [0.5, 0.08, 0.05, 0, 0.75, 0.15, 0.2, 0], [K.fixed]: [0.6, 0.12, 0.1, 0.05, 0.2, 0.15, 0.15, 0],
  [K.mountain]: [0.4, 0, 0.2, 0.04, 0.35, 0.2, 0.7, 0], [K.hybrid]: [0.6, 0.35, 0.42, 0.08, 0.5, 0.4, 0.75, 0], [K.folding]: [0.6, 0.7, 0.4, 0.05, 0, 0.6, 0.6, 0], [K.electric]: [1, 0.9, 0.9, 0.15, 0.1, 0.8, 0.6, 0],
  [K.delivery]: [1, 1, 1, 0.06, 0, 0.4, 0.5, 0], [K.share]: [1, 1, 0, 1, 0, 1, 1, 1], [K.shareElectric]: [1, 1, 0, 1, 0, 1, 1, 1], [K.cruiser]: [0.2, 0.7, 0.2, 0.4, 0, 0.6, 0.6, 0.9], [K.bmx]: [0, 0, 0, 0, 0, 0, 0.3, 0], [K.scooter]: [1, 0, 0, 0, 0, 0, 0, 0],
};
/**
 * One bike of the street: { kind, color, options, wear, seed, ride } from a number (always the same
 * for the same number). where: 'rack' (parked; rackSide -1 / 1: the rack is on its left / right),
 * 'dock' (the shared scheme) or 'ride'. ride false: nobody can take it (a wheel or the saddle gone,
 * a child's bike, a kick scooter). kind: ask for one kind.
 */
export function bikeSpec(i, where = 'rack', { rackSide = 0, kind: want = -1 } = {}) {
  const r = makeRng(i * 2654435761 + 977);
  r(); // the first number follows i too closely
  const seed = r(), uKind = r(), uPaint = r();
  if (where === 'dock') return shared(uKind < DOCK_ELECTRIC ? K.shareElectric : K.share, r, seed);
  const riding = where === 'ride', k = want >= 0 ? want : pick(riding ? RIDDEN_MIX : PARKED_MIX, uKind);
  if (k === K.share || k === K.shareElectric) return shared(k, r, seed);
  const e = EXTRAS[k];
  let m = 0;
  if (r() < e[0] * (riding ? 1.3 : 1)) m |= O.lamps;
  if (r() < e[1]) m |= O.fenders;
  if (r() < e[2]) m |= O.rack;
  if (r() < e[3]) m |= O.basket;
  if (r() < e[4]) m |= O.bottle;
  if (r() < e[5]) m |= O.bell;
  if (r() < e[6]) m |= O.reflectors;
  if (r() < e[7]) m |= O.guard;
  const load = r();
  if (k === K.delivery) m |= riding || load < 0.75 ? O.box : O.crate;
  else if ((m & O.rack) && load < (riding ? 0.5 : 0.14)) m |= O.panniers | (Math.floor(r() * 8) << 8);
  else if ((m & O.rack) && load > 0.86) m |= O.crate;
  if (r() < (k === K.road || k === K.fixed ? 0.04 : 0.7)) m |= O.stand;
  let wear = riding ? 0.08 + 0.4 * r() : 0.06 + 0.62 * r() ** 1.4;
  let ride = !NOT_RIDEABLE.has(k);
  const motor = isElectric(k);
  if (!riding) {
    const u = r();
    if (!motor && u < 0.09) { // left behind
      wear = 0.75 + 0.25 * r();
      if (u < 0.05) { m |= O.noFront; m &= ~(O.basket | O.lamps | O.fenders | O.stand); ride = false; } else if (u < 0.075) { m |= O.noSeat; m &= ~(O.lamps | O.reflectors); ride = false; }
    }
    const lock = r();
    if (k !== K.scooter) { if (lock < 0.72 && rackSide) m |= rackSide < 0 ? O.lockLeft : O.lockRight; else if (lock > 0.86) m |= O.lockFrame; }
    if (r() < 0.07 && !(m & O.noSeat) && k !== K.scooter) m |= O.cover;
  } else if (r() < 0.3) m |= O.lockFrame;
  if (m & O.lockFrame) m &= ~O.bottle;
  return { kind: k, color: pick(PAINT[k] ?? COMMON, uPaint), options: m, wear, seed, ride };
}

/** The options of bikeSpec alone, for kind 0 (`dock`: a shared-scheme bike). */
export function people_bikeOptions(i, dock = false) {
  return dock ? O.basket | O.fenders | O.lamps : bikeSpec(i, 'ride', { kind: 0 }).options;
}

/** Riders kept in someone else's crowd, at slots offset .. offset + capacity (createCyclists({ crowd })). */
function people_riderView(crowd, offset, capacity) {
  const object = new THREE.Group();
  object.name = 'riders (in the crowd)';
  return {
    object, capacity, shared: true,
    setPose: (i, p, instant) => crowd.setPose(offset + i, p, instant),
    setLook: (i, l) => crowd.setLook(offset + i, l),
    height: (i) => crowd.height(offset + i),
    setCount() {},
    setTransform: (i, x, y, z, h) => crowd.setTransform(offset + i, x, y, z, h),
    setSpeed: (i, v) => crowd.setSpeed(offset + i, v),
    setSteer: (i, a) => crowd.setSteer(offset + i, a),
    setVisible: (i, v) => crowd.setVisible(offset + i, v),
    set: (i, o) => crowd.set(offset + i, o),
    getPhase: (i) => crowd.getPhase(offset + i),
    update() {},
    stats: () => 'riders: drawn with the crowd',
    get info() { return { count: capacity, near: 0, far: 0, distant: 0, shadows: 0, ms: 0, trianglesNear: 0, trianglesFar: 0, trianglesDistant: 0 }; },
    dispose() {},
  };
}

/**
 * Cyclists: bikes with riders, kept in step (one crank phase, one lean, frame sized to the
 * rider). Three or four draw calls for any number: riders near/far, their shadows, and the bikes.
 * `crowd` (optional): draw the riders as people offset .. offset + capacity of that crowd instead
 * (no draw calls of their own; its owner then updates it BEFORE calling update() here, which reads
 * the riders' crank phase).
 */
export function createCyclists({ capacity = 32, lodDistance = 30, castShadow = false, camera = null, crowd = null, offset = 0 } = {}) {
  const riders = crowd ? people_riderView(crowd, offset, capacity) : createCrowd({ capacity, lodDistance, riders: true, castShadow, camera });
  const bikes = createBicycleCrowd({ capacity, lodDistance, castShadow, camera });
  const object = new THREE.Group();
  object.name = 'cyclists';
  object.add(riders.object, bikes.object);
  const N = capacity;
  for (let i = 0; i < N; i++) {
    riders.setPose(i, POSE.ride, true); riders.setLook(i, randomLook(i * 104729 + 3, { rider: true }));
    bikes.setScale(i, riders.height(i) / 1.76); bikes.setAuto(i, 1); bikes.setSpec(i, bikeSpec(i + 31, 'ride'));
  }
  let count = 0;
  const api = {
    object, riders, bikes, capacity,
    get count() { return count; },
    setCount(n) { count = clamp(n | 0, 0, capacity); riders.setCount(count); bikes.setCount(count); },
    setTransform(i, x, y, z, heading) { riders.setTransform(i, x, y, z, heading); bikes.setTransform(i, x, y, z, heading); },
    setSpeed(i, v) { riders.setSpeed(i, v); bikes.setSpeed(i, v); },
    setLook(i, look) { riders.setLook(i, look); bikes.setScale(i, riders.height(i) / 1.76); },
    setFrameColor(i, hex) { bikes.setColor(i, hex); },
    /** Lamps on (night) or off, on every bike that has them. */
    setLights(on) { bikes.setLit(on); },
    setVisible(i, v) { riders.setVisible(i, v); bikes.setVisible(i, v); },
    /** Any of { x, y, z, heading, speed, look, color }. */
    set(i, o) {
      riders.set(i, o);
      if (o.x !== undefined || o.heading !== undefined) bikes.setTransform(i, o.x ?? 0, o.y ?? 0, o.z ?? 0, o.heading ?? 0);
      if (o.speed !== undefined) bikes.setSpeed(i, o.speed);
      if (o.look !== undefined) bikes.setScale(i, riders.height(i) / 1.76);
      if (o.color !== undefined) bikes.setColor(i, o.color);
    },
    update(dt, view = null) {
      for (let i = 0; i < count; i++) riders.setSteer(i, bikes.getSteer(i)); // (their hands go with the bars)
      riders.update(dt, view);
      for (let i = 0; i < count; i++) bikes.setCrank(i, riders.getPhase(i) * 2 * Math.PI);
      bikes.update(dt, view);
    },
    stats() { return `cyclists ${count}: ${riders.stats()} | ${bikes.stats()}`; },
    dispose() { riders.dispose(); bikes.dispose(); },
  };
  return api;
}

const HOOP_HALF = 0.205;   // m: half the width of a hoop, between the middles of its legs
/** How far off a rack's centre line a bike's wheels stand, and how far it leans over onto it (rad). */
export const RACK_OFFSET = 0.2, RACK_LEAN = 0.17;
/**
 * Bike racks, black pipe: 'hoop' (an inverted U 0.47 m wide and 0.90 m tall, bikes lean on either
 * side, parallel to it) or 'post' (a 0.87 m post, 60 mm thick, with a ring 0.42 m across, in line
 * with the heading): furniture.md section 1.1. One draw call.
 * rack.slots(x, z, heading) -> the two parking spots of a hoop as [x, z, heading, x, z, heading].
 */
export function createBikeRacks({ capacity = 32, style = 'hoop' } = {}) {
  let geo;
  if (style === 'post') {
    geo = mergeGeometries([
      new THREE.CylinderGeometry(0.03, 0.03, 0.87, 10).translate(0, 0.435, 0),
      new THREE.TorusGeometry(0.191, 0.019, 6, 20).rotateY(Math.PI / 2).translate(0, 0.62, 0), // the ring lies along the rack's heading, as a hoop does
    ].map((g) => { g.deleteAttribute('uv'); return g.toNonIndexed(); }));
  } else {
    const pts = [new THREE.Vector3(0, 0, -HOOP_HALF)];
    for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; pts.push(new THREE.Vector3(0, 0.665 + HOOP_HALF * Math.sin(a), -HOOP_HALF * Math.cos(a))); }
    pts.push(new THREE.Vector3(0, 0, HOOP_HALF));
    geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 22, 0.03, 8, false);
    geo.deleteAttribute('uv');
  }
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0x17181a }), capacity);
  mesh.name = `bike-racks-${style}`;
  mesh.count = 0;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  return {
    object: mesh,
    setCount(n) { mesh.count = clamp(n | 0, 0, capacity); },
    set(i, x, y, z, heading) { mesh.setMatrixAt(i, m.compose(p.set(x, y, z), q.setFromAxisAngle(up, heading), one)); mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); },
    slots(x, z, heading, out = new Array(6)) {
      const c = Math.cos(heading), s = Math.sin(heading);
      for (let k = 0; k < 2; k++) { const off = k ? RACK_OFFSET : -RACK_OFFSET; out[k * 3] = x + c * off; out[k * 3 + 1] = z - s * off; out[k * 3 + 2] = heading; }
      return out;
    },
    dispose() { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose(); },
  };
}

/**
 * One bike as an ordinary Object3D: object, update(dt, { speed, steer, lean, crank? }). One draw
 * call. (The player's bike is not one of these: it is an instance of the parked bikes' crowd,
 * moved through setTransform / setWheel / setCrank / setSteer / setLean; see src/player.js.)
 */
export function createBicycle({ color = BIKE_COLORS[1], scale = 1 } = {}) {
  const bikes = createBicycleCrowd({ capacity: 1 });
  bikes.setCount(1); bikes.setTransform(0, 0, 0, 0, 0); bikes.setColor(0, color); bikes.setScale(0, scale); bikes.setAuto(0, 0);
  let wheel = 0, crank = 0;
  for (const m of bikes.object.children) { m.castShadow = true; }
  return {
    object: bikes.object,
    update(dt, { speed = 0, steer = 0, lean = 0, crank: c = null } = {}) {
      wheel = (wheel + speed / (RIDE.wheelRadius * scale) * dt) % (2 * Math.PI);
      crank = c ?? (crank + speed / (RIDE.metresPerCrank * scale) * 2 * Math.PI * dt) % (2 * Math.PI);
      bikes.setWheel(0, wheel); bikes.setCrank(0, crank); bikes.setSteer(0, steer); bikes.setLean(0, lean);
      bikes.update(dt);
    },
    dispose: bikes.dispose,
  };
}

export { blobMaterial, BLOB_SHADOW_Y };

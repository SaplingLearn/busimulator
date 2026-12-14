// Bicycles: a low-poly bike built in code, drawn instanced (one draw call for any number of
// bikes, ridden or parked), cyclists (a bike crowd plus a rider crowd in the 'ride' pose, kept
// in step), and bike racks.
//
// The bike is built around RIDE (src/character.js): saddle, grips, bottom bracket and crank
// length are the numbers the rider's 'ride' pose reaches for, so hands and feet land on the
// bars and pedals. Scale a bike with its rider's height (frame sizes).
//
// Moving parts are animated in the vertex shader from four numbers per bike: wheel angle,
// crank angle, steering angle and lean. Wheels turn with distance, cranks with the rider's
// pedalling (RIDE.metresPerCrank), the bars steer toward the turn, the whole bike leans into it.
// No brand marks, no lettering.
//
// Each bike also carries an options mask (BIKE_OPT): a front basket, a rear rack with or without
// two panniers (one of a few plain colours), mudguards, lamps, and whether the lamps are lit (a
// ridden bike at night: a white front and a red rear lamp, emissive). The parts are in the one
// geometry and collapse when off, like the people's overlays. Sizes are ESTIMATES of ordinary
// city bikes; plain colours, no marks.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RIDE, blobMaterial, BLOB_SHADOW_Y, randomLook, makeRng } from './character.js';
import { createCrowd, POSE } from './crowd.js';

/** Frame colours (plain paint, no marks). */
export const BIKE_COLORS = [0x1f2226, 0x2a3b5c, 0x8c2a2a, 0x2e5a44, 0xd8d6cf, 0x6b6f75, 0x3f7fa8, 0xc9a23a, 0x5e3a6e, 0x9cc4b2, 0xb85c2c, 0x14161a];

const PART = { frame: 0, rearWheel: 1, frontWheel: 2, steer: 3, crank: 4, pedalL: 5, pedalR: 6 };
const COLOR = { frame: 0, tire: 1, metal: 2, black: 3, dark: 4, basket: 5, pannier: 6, lampFront: 7, lampRear: 8 };
/** Bits of a bike's options mask (bits 8..10: the panniers' colour, an index into PANNIERS). */
export const BIKE_OPT = { basket: 1, rack: 2, panniers: 4, fenders: 8, lamps: 16, lit: 32 };
const PANNIERS = [0x1d1f22, 0x3a3d42, 0xc9a23a, 0x9a2e2a, 0x27344f, 0x4f5a3a, 0xc2662e, 0x2d6b70]; // ESTIMATE: plain
const BIKE_FLOATS = 12;
const LEAN_RATE = 6;

const V = (x, y, z) => new THREE.Vector3(x, y, z);
let _opt = 0; // the option bit the parts made now belong to (0: always there)
const tag = (g, part, slot) => {
  const n = g.getAttribute('position').count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = part; a[i * 3 + 1] = slot; a[i * 3 + 2] = _opt; }
  g.setAttribute('aBike', new THREE.BufferAttribute(a, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'aBike'].includes(k)) g.deleteAttribute(k);
  return g.index ? g.toNonIndexed() : g;
};
/** A cylinder from a to b. */
function rod(a, b, r, part, slot, segs = 6) {
  const d = new THREE.Vector3().subVectors(b, a);
  const g = new THREE.CylinderGeometry(r, r, d.length(), segs, 1, false);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return tag(g, part, slot);
}
function wheel(z, part, near) {
  const R = RIDE.wheelRadius, y = R;
  const parts = [];
  const tire = new THREE.TorusGeometry(R - 0.017, 0.019, near ? 4 : 3, near ? 18 : 10).rotateY(Math.PI / 2).translate(0, y, z);
  parts.push(tag(tire, part, COLOR.tire));
  if (near) parts.push(tag(new THREE.TorusGeometry(R - 0.042, 0.008, 3, 14).rotateY(Math.PI / 2).translate(0, y, z), part, COLOR.metal));
  const spokes = near ? 9 : 3; // near: 18 spokes
  for (let k = 0; k < spokes; k++) {
    const a = (k / spokes) * Math.PI;
    const s = new THREE.BoxGeometry(0.004, 2 * (R - 0.04), 0.006).rotateX(a).translate(0, y, z);
    parts.push(tag(s, part, COLOR.metal));
  }
  parts.push(tag(new THREE.CylinderGeometry(0.022, 0.022, 0.1, 6).rotateZ(Math.PI / 2).translate(0, y, z), part, COLOR.dark));
  return parts;
}

/** The bike geometry (reference size, facing -z, ground at y = 0). lod 0 near, 1 far. */
export function buildBicycleGeometry(lod = 0) {
  const near = lod === 0;
  const [, by, bz] = RIDE.bb;
  const BB = V(0, by, bz);
  const seat = V(0, RIDE.saddle[1], RIDE.saddle[2]);
  const cluster = new THREE.Vector3().lerpVectors(BB, seat, 0.8);
  const headTop = V(...RIDE.headTop), headBot = V(...RIDE.headBottom);
  const rear = V(0, RIDE.wheelRadius, RIDE.rearAxleZ), front = V(0, RIDE.wheelRadius, RIDE.frontAxleZ);
  const s = near ? 6 : 4;
  const F = PART.frame;
  const g = [
    rod(BB, cluster, 0.017, F, COLOR.frame, s),
    rod(cluster, headTop.clone().add(V(0, -0.025, 0)), 0.016, F, COLOR.frame, s),
    rod(BB, headBot.clone().add(V(0, 0.02, 0.005)), 0.02, F, COLOR.frame, s),
    rod(headBot, headTop, 0.022, F, COLOR.frame, s),
    rod(cluster, seat.clone().add(V(0, -0.03, 0)), 0.012, F, COLOR.metal, s),
  ];
  for (const x of near ? [-0.06, 0.06] : [0]) {
    g.push(rod(BB.clone().add(V(x * 0.5, 0, 0)), rear.clone().add(V(x, 0, 0)), 0.011, F, COLOR.frame, s));
    g.push(rod(cluster.clone().add(V(x * 0.3, -0.01, 0)), rear.clone().add(V(x, 0, 0)), 0.01, F, COLOR.frame, s));
  }
  // saddle
  g.push(tag(new THREE.SphereGeometry(1, near ? 8 : 5, near ? 4 : 3).scale(0.07, 0.024, 0.13).translate(0, RIDE.saddle[1], RIDE.saddle[2] - 0.01), F, COLOR.black));
  // wheels
  g.push(...wheel(RIDE.rearAxleZ, PART.rearWheel, near), ...wheel(RIDE.frontAxleZ, PART.frontWheel, near));
  // fork, stem, bars (steer)
  const ST = PART.steer;
  for (const x of near ? [-0.045, 0.045] : [0]) g.push(rod(headBot.clone().add(V(x, 0, 0)), front.clone().add(V(x * 1.1, 0, 0)), 0.012, ST, COLOR.frame, s));
  const barC = V(0, RIDE.grip[1] - 0.025, RIDE.grip[2] - 0.035);
  g.push(rod(headTop, barC, 0.015, ST, COLOR.metal, s));
  const gx = RIDE.grip[0];
  for (const sx of [-1, 1]) {
    const mid = V(sx * 0.17, RIDE.grip[1] - 0.012, RIDE.grip[2] - 0.035);
    const end = V(sx * (gx + 0.035), RIDE.grip[1] + 0.004, RIDE.grip[2] + 0.012);
    const gripStart = new THREE.Vector3().lerpVectors(mid, end, 0.35);
    g.push(rod(barC, mid, 0.011, ST, COLOR.metal, s));
    g.push(rod(mid, gripStart, 0.011, ST, COLOR.metal, s));
    g.push(rod(gripStart, end, 0.016, ST, COLOR.black, s));
  }
  // cranks and pedals: right arm forward, left back (bind = crank angle 0)
  const c = RIDE.crank, px = RIDE.pedalX;
  g.push(rod(V(0.07, by, bz), V(0.07, by, bz - c), 0.011, PART.crank, COLOR.metal, 4));
  g.push(rod(V(-0.07, by, bz), V(-0.07, by, bz + c), 0.011, PART.crank, COLOR.metal, 4));
  g.push(tag(new THREE.CylinderGeometry(0.095, 0.095, 0.008, near ? 12 : 6).rotateZ(Math.PI / 2).translate(0.06, by, bz), PART.crank, COLOR.dark));
  g.push(tag(new THREE.BoxGeometry(0.09, 0.02, 0.06).translate(px, by, bz - c), PART.pedalR, COLOR.black));
  g.push(tag(new THREE.BoxGeometry(0.09, 0.02, 0.06).translate(-px, by, bz + c), PART.pedalL, COLOR.black));
  if (near) {
    // chain
    g.push(rod(V(0.06, by + 0.095, bz), V(0.06, RIDE.wheelRadius + 0.04, RIDE.rearAxleZ), 0.005, F, COLOR.dark, 3));
    g.push(rod(V(0.06, by - 0.095, bz), V(0.06, RIDE.wheelRadius - 0.04, RIDE.rearAxleZ), 0.005, F, COLOR.dark, 3));
  }
  people_bikeOptionParts(g, near, { barC, seat, rear, front });
  const geo = mergeGeometries(g);
  geo.computeBoundingSphere();
  geo.name = `bicycle-lod${lod}`;
  return geo;
}

/** A box (centre, size) as a tagged, non-indexed geometry. */
function slab(c, sz, part, slot) { return tag(new THREE.BoxGeometry(sz[0], sz[1], sz[2]).translate(c[0], c[1], c[2]), part, slot); }
/** An open-topped box (five faces, seen from inside and out). */
function openBox(c, sz, part, slot) {
  const [w, h, d] = sz, out = [];
  const faces = [[[0, -h / 2, 0], [w, 0.004, d]], [[-w / 2, 0, 0], [0.004, h, d]], [[w / 2, 0, 0], [0.004, h, d]], [[0, 0, -d / 2], [w, h, 0.004]], [[0, 0, d / 2], [w, h, 0.004]]];
  for (const [o, s] of faces) out.push(slab([c[0] + o[0], c[1] + o[1], c[2] + o[2]], s, part, slot));
  return out;
}
/** A mudguard: an arc of a thin torus over a wheel, from angle a0 (0 = forward, pi/2 = up) through `arc`. */
function fender(z, a0, arc, part) {
  const R = RIDE.wheelRadius;
  const g = new THREE.TorusGeometry(R + 0.022, 0.012, 3, 9, arc).rotateZ(a0).rotateY(Math.PI / 2).translate(0, R, z);
  g.scale(1.6, 1, 1); // a little wider than the tyre (scales the x of the cross-section only: the arc lies in x = 0)
  return tag(g, part, COLOR.dark);
}

/** The optional parts (BIKE_OPT), appended to the part list `g` of buildBicycleGeometry. */
function people_bikeOptionParts(g, near, { barC, seat, rear, front }) {
  const F = PART.frame, ST = PART.steer;
  // front basket on the bars, over the front wheel (ESTIMATE 0.30 x 0.20 x 0.24 m, black wire)
  _opt = BIKE_OPT.basket;
  const bc = [0, 0.845, -0.665];
  if (near) {
    g.push(...openBox(bc, [0.3, 0.2, 0.24], ST, COLOR.basket));
    g.push(rod(V(0, bc[1] + 0.06, bc[2] + 0.12), barC.clone().add(V(0, -0.01, 0)), 0.006, ST, COLOR.dark, 3));
    g.push(rod(V(0, bc[1] - 0.1, bc[2] + 0.06), front.clone().add(V(0, 0.05, 0)), 0.006, ST, COLOR.dark, 3));
  } else g.push(slab(bc, [0.3, 0.2, 0.24], ST, COLOR.basket));
  // rear rack: a flat grid over the rear wheel on two pairs of struts
  _opt = BIKE_OPT.rack;
  const ry = 0.735, rz0 = 0.24, rz1 = 0.6;
  if (near) {
    for (const x of [-0.065, 0.065]) {
      g.push(rod(V(x, ry, rz0), V(x, ry, rz1), 0.006, F, COLOR.dark, 3));
      g.push(rod(V(x, ry, rz1 - 0.02), rear.clone().add(V(x * 1.05, 0, 0)), 0.006, F, COLOR.dark, 3));
      g.push(rod(V(x, ry, rz0 + 0.01), seat.clone().add(V(x * 0.4, -0.2, 0.04)), 0.005, F, COLOR.dark, 3));
    }
    for (const z of [rz0, (rz0 + rz1) / 2, rz1]) g.push(rod(V(-0.068, ry, z), V(0.068, ry, z), 0.005, F, COLOR.dark, 3));
  } else g.push(slab([0, ry, (rz0 + rz1) / 2], [0.13, 0.012, rz1 - rz0], F, COLOR.dark));
  // panniers either side of the rack (ESTIMATE 0.10 x 0.30 x 0.27 m each)
  _opt = BIKE_OPT.panniers;
  for (const x of [-0.125, 0.125]) {
    g.push(slab([x, 0.59, 0.43], [0.1, 0.29, 0.27], F, COLOR.pannier));
    if (near) g.push(slab([x * 1.06, 0.69, 0.43], [0.11, 0.07, 0.275], F, COLOR.pannier)); // the flap
  }
  // mudguards
  if (near) {
    _opt = BIKE_OPT.fenders;
    g.push(fender(RIDE.rearAxleZ, 0.45 * Math.PI, 0.72 * Math.PI, F));
    g.push(fender(RIDE.frontAxleZ, 0.18 * Math.PI, 0.72 * Math.PI, ST));
  }
  // lamps: front on the bars, rear on the seat post (they glow when the bike is ridden at night)
  _opt = BIKE_OPT.lamps;
  g.push(tag(new THREE.CylinderGeometry(0.024, 0.02, 0.05, near ? 8 : 4).rotateX(Math.PI / 2).translate(0, barC.y - 0.035, barC.z - 0.04), ST, COLOR.lampFront));
  g.push(slab([0, seat.y - 0.15, seat.z + 0.035], [0.04, 0.05, 0.022], F, COLOR.lampRear));
  _opt = 0;
}

const VERT_HEAD = /* glsl */ `
attribute vec3 aBike;   // part, colour slot, option bit (0: always)
attribute vec4 iPos;    // x, y, z, heading
attribute vec4 iBike;   // wheel angle, crank angle, steering angle, lean (roll)
attribute vec4 iCol;    // frame colour 0xRRGGBB, scale, pitch, options (BIKE_OPT)
#ifdef BIKE_COLOR
flat varying vec3 vBikeColor;
flat varying vec3 vBikeGlow;
const vec3 PANNIERS[8] = vec3[8](${PANNIERS.map((c) => { const k = new THREE.Color(c); return `vec3(${k.r.toFixed(4)}, ${k.g.toFixed(4)}, ${k.b.toFixed(4)})`; }).join(', ')});
#endif
const vec3 REAR = vec3(0.0, ${RIDE.wheelRadius.toFixed(4)}, ${RIDE.rearAxleZ.toFixed(4)});
const vec3 FRONT = vec3(0.0, ${RIDE.wheelRadius.toFixed(4)}, ${RIDE.frontAxleZ.toFixed(4)});
const vec3 BB = vec3(${RIDE.bb.map((v) => v.toFixed(4)).join(', ')});
const vec3 HEAD_TOP = vec3(${RIDE.headTop.map((v) => v.toFixed(4)).join(', ')});
const vec3 HEAD_AXIS = normalize(vec3(${RIDE.headTop.map((v, i) => (v - RIDE.headBottom[i]).toFixed(4)).join(', ')}));
vec3 bikeRotX(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c); }
vec3 bikeRotAxis(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
void bikeTransform(out vec3 P, out vec3 N) {
  int part = int(aBike.x + 0.5);
  vec3 p = position, n = normal;
  if (part == 1) { p = bikeRotX(p - REAR, -iBike.x) + REAR; n = bikeRotX(n, -iBike.x); }
  else if (part == 2) { p = bikeRotX(p - FRONT, -iBike.x) + FRONT; n = bikeRotX(n, -iBike.x); }
  else if (part == 4) { p = bikeRotX(p - BB, -iBike.y) + BB; n = bikeRotX(n, -iBike.y); }
  else if (part == 5 || part == 6) {
    vec3 arm = vec3(0.0, 0.0, part == 6 ? -${RIDE.crank.toFixed(4)} : ${RIDE.crank.toFixed(4)});
    p += bikeRotX(arm, -iBike.y) - arm;
  }
  if (part == 2 || part == 3) { p = bikeRotAxis(p - HEAD_TOP, HEAD_AXIS, iBike.z) + HEAD_TOP; n = bikeRotAxis(n, HEAD_AXIS, iBike.z); }
  p *= iCol.y;
  float cr = cos(iBike.w), sr = sin(iBike.w), cp = cos(iCol.z), sp = sin(iCol.z), ch = cos(iPos.w), sh = sin(iPos.w);
  p = vec3(p.x * cr - p.y * sr, p.x * sr + p.y * cr, p.z); n = vec3(n.x * cr - n.y * sr, n.x * sr + n.y * cr, n.z);
  p = vec3(p.x, p.y * cp - p.z * sp, p.y * sp + p.z * cp); n = vec3(n.x, n.y * cp - n.z * sp, n.y * sp + n.z * cp);
  P = vec3(p.x * ch + p.z * sh, p.y, -p.x * sh + p.z * ch) + iPos.xyz;
  N = normalize(vec3(n.x * ch + n.z * sh, n.y, -n.x * sh + n.z * ch));
  int opts = int(iCol.w + 0.5);
  if (iCol.y <= 0.0 || (aBike.z > 0.5 && (opts & int(aBike.z + 0.5)) == 0)) P = vec3(0.0, -100.0, 0.0);
#ifdef BIKE_COLOR
  int slot = int(aBike.y + 0.5);
  bool lit = (opts & ${BIKE_OPT.lit}) != 0;
  vBikeGlow = slot == 7 && lit ? vec3(1.6, 1.5, 1.3) : slot == 8 && lit ? vec3(1.5, 0.06, 0.04) : vec3(0.0);
  if (slot == 0) {
    float c = iCol.x; float r = floor(c / 65536.0); float g = floor((c - r * 65536.0) / 256.0); float b = c - r * 65536.0 - g * 256.0;
    vec3 s = vec3(r, g, b) / 255.0;
    vBikeColor = mix(s / 12.92, pow((s + 0.055) / 1.055, vec3(2.4)), step(0.04045, s));
  } else if (slot == 6) vBikeColor = PANNIERS[(opts >> 8) & 7];
  else vBikeColor = slot == 1 ? vec3(0.012) : slot == 2 ? vec3(0.42, 0.44, 0.46) : slot == 3 ? vec3(0.01) : slot == 5 ? vec3(0.03, 0.032, 0.035)
    : slot == 7 ? vec3(0.75, 0.74, 0.7) : slot == 8 ? vec3(0.35, 0.02, 0.02) : vec3(0.05, 0.052, 0.056);
#endif
}
`;

let _materials = null;
function bikeMaterials() {
  if (_materials) return _materials;
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff });
  material.name = 'bicycle';
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n#define BIKE_COLOR\n${VERT_HEAD}`)
      .replace('#include <beginnormal_vertex>', 'vec3 bikeP, bikeN; bikeTransform(bikeP, bikeN); vec3 objectNormal = bikeN;')
      .replace('#include <begin_vertex>', 'vec3 transformed = bikeP;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nflat varying vec3 vBikeColor;\nflat varying vec3 vBikeGlow;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( diffuse * vBikeColor, opacity );')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vBikeGlow;');
  };
  material.customProgramCacheKey = () => 'bicycle';
  const depth = new THREE.MeshDepthMaterial();
  depth.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_HEAD}`)
      .replace('#include <begin_vertex>', 'vec3 bikeP, bikeN; bikeTransform(bikeP, bikeN); vec3 transformed = bikeP;');
  };
  depth.customProgramCacheKey = () => 'bicycle-depth';
  _materials = { material, depth };
  return _materials;
}
const _geo = new Map();
const bikeGeometry = (lod) => { if (!_geo.has(lod)) _geo.set(lod, buildBicycleGeometry(lod)); return _geo.get(lod); };

function instanced(geo, capacity) {
  const ig = new THREE.InstancedBufferGeometry();
  for (const k of ['position', 'normal', 'aBike']) ig.setAttribute(k, geo.getAttribute(k));
  const data = new Float32Array(capacity * BIKE_FLOATS);
  const buf = new THREE.InstancedInterleavedBuffer(data, BIKE_FLOATS, 1);
  buf.setUsage(THREE.DynamicDrawUsage);
  ig.setAttribute('iPos', new THREE.InterleavedBufferAttribute(buf, 4, 0));
  ig.setAttribute('iBike', new THREE.InterleavedBufferAttribute(buf, 4, 4));
  ig.setAttribute('iCol', new THREE.InterleavedBufferAttribute(buf, 4, 8));
  ig.instanceCount = 0;
  ig.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
  return { geometry: ig, data, buffer: buf };
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const wrapAngle = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

/**
 * Many bikes, ridden or parked, in one or two draw calls (near and far detail).
 * Per bike: position, heading, colour, scale, and either a speed (wheels and cranks then turn,
 * bars steer and the bike leans from the heading changes) or fixed angles for a parked bike.
 */
export function createBicycleCrowd({ capacity = 64, lodDistance = 30, maxDistance = 350, castShadow = false, receiveShadow = true, camera = null } = {}) {
  const { material, depth } = bikeMaterials();
  const near = instanced(bikeGeometry(0), capacity), far = instanced(bikeGeometry(1), capacity);
  const object = new THREE.Group();
  object.name = 'bicycles';
  const meshes = [near, far].map((g, k) => {
    const m = new THREE.Mesh(g.geometry, material);
    m.customDepthMaterial = depth; m.frustumCulled = false; m.castShadow = castShadow; m.receiveShadow = receiveShadow;
    m.name = k ? 'bicycles-far' : 'bicycles-near';
    object.add(m);
    return m;
  });
  const N = capacity;
  const px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N), hd = new Float32Array(N);
  const speed = new Float32Array(N), wheelA = new Float32Array(N), crankA = new Float32Array(N), steer = new Float32Array(N);
  const roll = new Float32Array(N), pitch = new Float32Array(N), lastHd = new Float32Array(N);
  const color = new Float32Array(N), scale = new Float32Array(N).fill(1), opts = new Float32Array(N);
  const visible = new Uint8Array(N).fill(1), auto = new Uint8Array(N).fill(1), fresh = new Uint8Array(N).fill(1);
  for (let i = 0; i < N; i++) { color[i] = BIKE_COLORS[i % BIKE_COLORS.length]; crankA[i] = (i * 2.399) % (2 * Math.PI); wheelA[i] = i * 1.3; }
  let count = 0, nNear = 0, nFar = 0, lastMs = 0;
  const camPos = new THREE.Vector3(), sphere = new THREE.Sphere();
  const upload = (g, n, m) => {
    g.geometry.instanceCount = n; m.visible = n > 0;
    if (n) { g.buffer.clearUpdateRanges(); g.buffer.addUpdateRange(0, n * BIKE_FLOATS); g.buffer.needsUpdate = true; }
  };

  function write(d, slot, i) {
    const o = slot * BIKE_FLOATS;
    d[o] = px[i]; d[o + 1] = py[i]; d[o + 2] = pz[i]; d[o + 3] = hd[i];
    d[o + 4] = wheelA[i]; d[o + 5] = crankA[i]; d[o + 6] = steer[i]; d[o + 7] = roll[i];
    d[o + 8] = color[i]; d[o + 9] = scale[i]; d[o + 10] = pitch[i]; d[o + 11] = opts[i];
  }

  function update(dt, view = null) {
    const t0 = performance.now();
    dt = Math.min(Math.max(dt, 0), 0.1);
    const cam = view?.camera ?? camera, frustum = view?.frustum ?? null;
    if (cam) cam.getWorldPosition(camPos);
    nNear = nFar = 0;
    const k = 1 - Math.exp(-LEAN_RATE * dt);
    for (let i = 0; i < count; i++) {
      if (!visible[i]) continue;
      if (auto[i]) {
        const v = speed[i];
        wheelA[i] = (wheelA[i] + v / (RIDE.wheelRadius * scale[i]) * dt) % (2 * Math.PI);
        if (fresh[i]) { lastHd[i] = hd[i]; fresh[i] = 0; }
        const turn = dt > 0 ? wrapAngle(hd[i] - lastHd[i]) / dt : 0;
        lastHd[i] = hd[i];
        const wb = (RIDE.rearAxleZ - RIDE.frontAxleZ) * scale[i];
        const steerT = v > 0.3 ? clamp(Math.atan(wb * turn / v), -0.5, 0.5) : steer[i];
        steer[i] += (steerT - steer[i]) * k;
        roll[i] += (clamp(Math.atan(turn * v / 9.81), -0.45, 0.45) - roll[i]) * k;
      }
      let d = 0;
      if (cam) { const dx = px[i] - camPos.x, dy = py[i] + 0.5 - camPos.y, dz = pz[i] - camPos.z; d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > maxDistance) continue; }
      if (frustum) { sphere.center.set(px[i], py[i] + 0.55 * scale[i], pz[i]); sphere.radius = 1.0 * scale[i]; if (!frustum.intersectsSphere(sphere)) continue; }
      if (!cam || d < lodDistance) write(near.data, nNear++, i); else write(far.data, nFar++, i);
    }
    upload(near, nNear, meshes[0]); upload(far, nFar, meshes[1]);
    lastMs = performance.now() - t0;
  }

  const api = {
    object, capacity,
    get count() { return count; },
    setCount(n) { const old = count; count = clamp(n | 0, 0, capacity); for (let i = old; i < count; i++) fresh[i] = 1; },
    setTransform(i, x, y, z, heading) { px[i] = x; py[i] = y; pz[i] = z; hd[i] = heading; },
    /** m/s; turns the wheels (and, for a ridden bike, steering and lean follow the heading). */
    setSpeed(i, v) { speed[i] = v; },
    setColor(i, hex) { color[i] = hex; },
    /** Options mask (BIKE_OPT bits, panniers' colour index << 8). */
    setOptions(i, mask) { opts[i] = mask; },
    getOptions(i) { return opts[i]; },
    /** Light (or put out) the lamps of every bike that has them. */
    setLit(on) { for (let i = 0; i < N; i++) { const m = opts[i] | 0; opts[i] = on && (m & BIKE_OPT.lamps) ? m | BIKE_OPT.lit : m & ~BIKE_OPT.lit; } },
    /** Frame size: the rider's build height (1 = reference). */
    setScale(i, s) { scale[i] = s; },
    /** Crank angle, radians (0 = right pedal forward, then down). */
    setCrank(i, a) { crankA[i] = a; },
    setWheel(i, a) { wheelA[i] = a; },
    setSteer(i, a) { steer[i] = a; },
    setLean(i, r, p = 0) { roll[i] = r; pitch[i] = p; },
    getCrank(i) { return crankA[i]; }, getWheel(i) { return wheelA[i]; }, getSteer(i) { return steer[i]; }, getLean(i) { return roll[i]; }, getScale(i) { return scale[i]; },
    /** false: a parked bike: nothing is derived from speed or heading; set the angles yourself. */
    setAuto(i, on) { auto[i] = on ? 1 : 0; },
    setVisible(i, v) { visible[i] = v ? 1 : 0; },
    /** A parked bike in one call: still, front wheel turned a little. */
    park(i, x, y, z, heading, colorHex = color[i], turned = 0.25) {
      px[i] = x; py[i] = y; pz[i] = z; hd[i] = heading; color[i] = colorHex;
      auto[i] = 0; speed[i] = 0; roll[i] = 0; pitch[i] = 0; steer[i] = turned;
    },
    update,
    stats() { return `bikes ${count}: ${nNear} near ${nFar} far, ${(nNear ? 1 : 0) + (nFar ? 1 : 0)} calls, ${((nNear * near.geometry.attributes.position.count + nFar * far.geometry.attributes.position.count) / 3000).toFixed(1)}k tris, ${lastMs.toFixed(2)} ms`; },
    get info() { return { count, near: nNear, far: nFar, ms: lastMs, trianglesNear: near.geometry.attributes.position.count / 3, trianglesFar: far.geometry.attributes.position.count / 3 }; },
    dispose() { object.removeFromParent(); near.geometry.dispose(); far.geometry.dispose(); },
  };
  return api;
}

/**
 * A plausible mix of options for bike `i` (ESTIMATES: lamps on most, mudguards on half, a rack on
 * a third with panniers on half of those, a basket on one in seven). `dock`: a shared-scheme bike
 * (basket, mudguards, lamps, no marks).
 */
export function people_bikeOptions(i, dock = false) {
  if (dock) return BIKE_OPT.basket | BIKE_OPT.fenders | BIKE_OPT.lamps;
  const r = makeRng(i * 2654435761 + 977);
  let m = 0;
  if (r() < 0.8) m |= BIKE_OPT.lamps;
  if (r() < 0.5) m |= BIKE_OPT.fenders;
  if (r() < 0.33) { m |= BIKE_OPT.rack; if (r() < 0.5) m |= BIKE_OPT.panniers | (Math.floor(r() * 8) << 8); }
  if (r() < 0.14) m |= BIKE_OPT.basket;
  return m;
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
 * rider). Four or five draw calls for any number: riders near/far, their shadows, bikes near/far.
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
    bikes.setScale(i, riders.height(i) / 1.76); bikes.setAuto(i, 1); bikes.setOptions(i, people_bikeOptions(i));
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
      riders.update(dt, view);
      for (let i = 0; i < count; i++) bikes.setCrank(i, riders.getPhase(i) * 2 * Math.PI);
      bikes.update(dt, view);
    },
    stats() { return `cyclists ${count}: ${riders.stats()} | ${bikes.stats()}`; },
    dispose() { riders.dispose(); bikes.dispose(); },
  };
  return api;
}

/**
 * Bike racks: 'hoop' (an inverted U, bikes lean on either side, parallel to it, about 0.22 m
 * off its centre line) or 'post' (a short bollard with a ring). One draw call.
 * rack.slots(x, z, heading) -> the two parking spots of a hoop as [x, z, heading, x, z, heading].
 */
export function createBikeRacks({ capacity = 32, style = 'hoop' } = {}) {
  let geo;
  if (style === 'post') {
    geo = mergeGeometries([
      new THREE.CylinderGeometry(0.05, 0.05, 0.9, 8).translate(0, 0.45, 0),
      new THREE.TorusGeometry(0.2, 0.02, 4, 12).translate(0, 0.62, 0),
    ].map((g) => { g.deleteAttribute('uv'); return g.toNonIndexed(); }));
  } else {
    const pts = [];
    for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; pts.push(new THREE.Vector3(0, 0.62 + 0.2 * Math.sin(a), -0.35 * Math.cos(a) * (1 + 0.0))); }
    pts.unshift(new THREE.Vector3(0, 0, -0.35)); pts.push(new THREE.Vector3(0, 0, 0.35));
    geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 20, 0.025, 6, false);
    geo.deleteAttribute('uv');
  }
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0x8e9398 }), capacity);
  mesh.name = `bike-racks-${style}`;
  mesh.count = 0;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  return {
    object: mesh,
    setCount(n) { mesh.count = clamp(n | 0, 0, capacity); },
    set(i, x, y, z, heading) { mesh.setMatrixAt(i, m.compose(p.set(x, y, z), q.setFromAxisAngle(up, heading), one)); mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); },
    slots(x, z, heading, out = new Array(6)) {
      const c = Math.cos(heading), s = Math.sin(heading);
      for (let k = 0; k < 2; k++) { const off = k ? 0.22 : -0.22; out[k * 3] = x + c * off; out[k * 3 + 1] = z - s * off; out[k * 3 + 2] = heading; }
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

// Vehicle models made in code: low-poly, flat-coloured, no badges or lettering. One geometry per
// type (src/traffic-sim.js TYPES), each drawn as one InstancedMesh with a per-instance paint colour.
//
//   buildVehicleGeometry(type)       -> BufferGeometry, model frame: front toward -z, right +x,
//                                       ground at y = 0, centred on the footprint
//   createVehicleMaterial()          -> MeshLambertMaterial that paints only the `aPaint` parts with
//                                       the instance colour and lights the lamps (`aLamp`):
//                                       1 headlamp, 2 tail lamp (brighter with iBrake), 4 lit cabin
//                                       (bus windows at night). uniforms.uNight: 0 day .. 1 night
//
// Vertex attributes: position, normal, color (base colour; paint parts white), aPaint, aLamp.
// Per instance: instanceMatrix, instanceColor (paint), iBrake (0 / 1).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TYPES, ARTIC, ARTIC_FRONT } from './traffic-sim.js';

const C = {
  glass: 0x1c2229, tyre: 0x19191b, rim: 0x6b6e72, trim: 0x232426, grille: 0x1a1b1d, bumper: 0x2b2c2e,
  head: 0xf4f0e2, tail: 0x8a1414, plate: 0xdedbd2, chassis: 0x202022, box: 0xe9e9e6, boxRib: 0xcfcfcb,
  dest: 0x121314, door: 0x2a3138, bed: 0x2c2c2e, roof: 0xc9ccce, roofPod: 0xb9bcbf,
};

class Parts {
  constructor() { this.list = []; }
  add(g, color, { paint = 0, lamp = 0, variant = 0 } = {}) {
    g = g.index ? g.toNonIndexed() : g;
    g.deleteAttribute('uv');
    g.computeVertexNormals();
    const n = g.attributes.position.count, c = new THREE.Color(color);
    const col = new Float32Array(n * 3), p = new Float32Array(n), l = new Float32Array(n), vr = new Float32Array(n);
    for (let i = 0; i < n; i++) { col[3 * i] = paint ? 1 : c.r; col[3 * i + 1] = paint ? 1 : c.g; col[3 * i + 2] = paint ? 1 : c.b; p[i] = paint; l[i] = lamp; vr[i] = variant; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aPaint', new THREE.BufferAttribute(p, 1));
    g.setAttribute('aLamp', new THREE.BufferAttribute(l, 1));
    g.setAttribute('aVar', new THREE.BufferAttribute(vr, 1));
    this.list.push(g);
    return this;
  }
  /** Box: x across, y up, z along (front -z). */
  box(cx, cy, cz, sx, sy, sz, color, o) { return this.add(new THREE.BoxGeometry(sx, sy, sz).translate(cx, cy, cz), color, o); }
  /** A side profile [[u forward, y] ...] (counter-clockwise seen from the right) extruded across `w`. */
  profile(pts, w, color, o, x0 = 0) {
    const shape = new THREE.Shape(pts.map(([u, y]) => new THREE.Vector2(u, y)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false, curveSegments: 1 });
    // shape (u, y, depth) -> model (x = depth - w/2 + x0, y, z = -u)
    g.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, -w / 2 + x0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1));
    return this.add(g, color, o);
  }
  wheel(u, side, r, w, halfTrack) {
    const g = new THREE.CylinderGeometry(r, r, w, 7).rotateZ(Math.PI / 2).translate(side * halfTrack, r, -u);
    this.add(g, C.tyre);
    return this.add(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.02, 6).rotateZ(Math.PI / 2).translate(side * halfTrack, r, -u), C.rim);
  }
  build() { return mergeGeometries(this.list); }
}

/** Lamps, bumpers and wheels shared by the cars. */
function carEnds(P, T, { lampY, wheelR, wheelU, bumperY = 0.45 }) {
  const L = T.len, W = T.wid, hl = L / 2;
  for (const s of [-1, 1]) {
    P.box(s * (W / 2 - 0.27), lampY, -hl + 0.04, 0.36, 0.13, 0.1, C.head, { lamp: 1 });
    P.box(s * (W / 2 - 0.2), lampY + 0.02, hl - 0.04, 0.26, 0.15, 0.1, C.tail, { lamp: 2 });
    for (const u of wheelU) P.wheel(u, s, wheelR, 0.24, W / 2 - 0.14);
  }
  P.box(0, bumperY - 0.05, -hl + 0.02, W - 0.1, 0.22, 0.12, C.bumper);
  P.box(0, bumperY - 0.05, hl - 0.02, W - 0.1, 0.22, 0.12, C.bumper);
  P.box(0, lampY - 0.02, -hl + 0.03, W * 0.38, 0.16, 0.08, C.grille);
  P.box(0, bumperY + 0.08, hl + 0.01, 0.52, 0.12, 0.04, C.plate);
}

function sedan(T) {
  const P = new Parts(), h = T.len / 2, W = T.wid;
  // lower body to the belt line; the cabin is dark glass with a painted roof
  P.profile([[-h, 0.3], [h - 0.05, 0.3], [h, 0.62], [h - 0.2, 0.8], [0.95, 0.9], [-1.55, 0.95], [-h + 0.12, 0.92], [-h, 0.62]], W, 0, { paint: 1 });
  P.profile([[0.98, 0.9], [-1.55, 0.95], [-1.2, 1.38], [0.12, 1.38]], W - 0.12, C.glass);
  P.profile([[0.14, 1.36], [-1.22, 1.36], [-1.17, T.hei], [0.08, T.hei]], W - 0.18, 0, { paint: 1 });
  carEnds(P, T, { lampY: 0.72, wheelR: 0.33, wheelU: [1.45, -1.42] });
  return P.build();
}
function hatchback(T) {
  const P = new Parts(), h = T.len / 2, W = T.wid;
  P.profile([[-h, 0.3], [h - 0.05, 0.3], [h, 0.62], [h - 0.18, 0.8], [0.85, 0.92], [-h + 0.05, 0.96], [-h, 0.62]], W, 0, { paint: 1 });
  P.profile([[0.88, 0.92], [-h + 0.06, 0.96], [-h + 0.2, 1.42], [0.0, 1.42]], W - 0.12, C.glass);
  P.profile([[0.02, 1.4], [-h + 0.18, 1.4], [-h + 0.22, T.hei], [-0.04, T.hei]], W - 0.18, 0, { paint: 1 });
  carEnds(P, T, { lampY: 0.74, wheelR: 0.32, wheelU: [1.3, -1.28] });
  return P.build();
}
function suv(T) {
  const P = new Parts(), h = T.len / 2, W = T.wid;
  P.profile([[-h, 0.38], [h - 0.05, 0.38], [h, 0.78], [h - 0.12, 0.98], [1.1, 1.08], [-h + 0.05, 1.1], [-h, 0.78]], W, 0, { paint: 1 });
  P.profile([[1.12, 1.08], [-h + 0.06, 1.1], [-h + 0.14, 1.66], [0.45, 1.66]], W - 0.12, C.glass);
  P.profile([[0.47, 1.64], [-h + 0.12, 1.64], [-h + 0.14, T.hei], [0.42, T.hei]], W - 0.16, 0, { paint: 1 });
  carEnds(P, T, { lampY: 0.88, wheelR: 0.38, wheelU: [1.48, -1.45], bumperY: 0.55 });
  return P.build();
}
function pickup(T) {
  const P = new Parts(), h = T.len / 2, W = T.wid;
  // cab and hood
  P.profile([[-0.55, 0.45], [h - 0.05, 0.45], [h, 0.85], [h - 0.15, 1.08], [1.1, 1.15], [-0.55, 1.15]], W, 0, { paint: 1 });
  P.profile([[1.12, 1.15], [-0.5, 1.15], [-0.45, 1.75], [0.55, 1.75]], W - 0.12, C.glass);
  P.profile([[0.57, 1.73], [-0.47, 1.73], [-0.46, T.hei], [0.52, T.hei]], W - 0.16, 0, { paint: 1 });
  // bed: sides and tailgate, dark floor
  const bedZ0 = 0.58, bedZ1 = h; // z range (rear is +z)
  P.box(0, 0.72, (bedZ0 + bedZ1) / 2, W - 0.1, 0.12, bedZ1 - bedZ0, C.bed);
  for (const s of [-1, 1]) P.box(s * (W / 2 - 0.05), 0.95, (bedZ0 + bedZ1) / 2, 0.1, 0.5, bedZ1 - bedZ0, 0, { paint: 1 });
  P.box(0, 0.95, bedZ1 - 0.05, W, 0.5, 0.1, 0, { paint: 1 });
  P.box(0, 0.58, (bedZ0 + bedZ1) / 2, W - 0.1, 0.26, bedZ1 - bedZ0, C.chassis);
  carEnds(P, T, { lampY: 0.95, wheelR: 0.4, wheelU: [1.75, -1.65], bumperY: 0.6 });
  return P.build();
}
function van(T) {
  const P = new Parts(), h = T.len / 2, W = T.wid, H = T.hei;
  P.profile([[-h, 0.35], [h - 0.05, 0.35], [h, 0.85], [h - 0.35, 1.12], [h - 1.0, 1.4], [h - 1.05, H - 0.1], [h - 1.2, H], [-h + 0.05, H], [-h, H - 0.1]], W, 0, { paint: 1 });
  // windscreen and front side windows (just proud of the body)
  P.profile([[h - 0.33, 1.15], [h - 0.98, 1.44], [h - 1.02, 2.0], [h - 0.55, 1.35]].reverse(), W + 0.02, C.glass);
  for (const s of [-1, 1]) P.box(s * (W / 2 + 0.005), 1.7, -(h - 1.55), 0.02, 0.5, 0.8, C.glass);
  carEnds(P, T, { lampY: 0.92, wheelR: 0.36, wheelU: [1.95, -1.85], bumperY: 0.55 });
  return P.build();
}
function boxtruck(T) {
  const P = new Parts(), h = T.len / 2, W = T.wid, H = T.hei;
  const cabL = 2.1, cabFront = h, cabRear = h - cabL;
  // cab (paint), its glass, then the cargo box (white) on a dark chassis
  P.profile([[cabRear, 0.55], [cabFront - 0.05, 0.55], [cabFront, 1.0], [cabFront - 0.15, 1.3], [cabFront - 0.45, 2.45], [cabRear, 2.5]], W - 0.1, 0, { paint: 1 });
  P.profile([[cabFront - 0.17, 1.34], [cabFront - 0.47, 2.36], [cabFront - 0.6, 2.36], [cabFront - 0.3, 1.32]].reverse(), W - 0.08, C.glass);
  for (const s of [-1, 1]) P.box(s * ((W - 0.1) / 2 + 0.01), 1.85, -(cabFront - 1.05), 0.02, 0.55, 0.8, C.glass);
  const bx0 = -h + 0.05, bx1 = cabRear - 0.15;
  P.box(0, (0.95 + H) / 2, -(bx0 + bx1) / 2, W, H - 0.95, bx1 - bx0, C.box);
  P.box(0, 0.95 + 0.06, -(bx0 + bx1) / 2, W + 0.02, 0.12, bx1 - bx0 + 0.02, C.boxRib);
  P.box(0, 0.62, 0, W - 0.5, 0.35, T.len - 0.4, C.chassis);
  for (const s of [-1, 1]) {
    P.box(s * (W / 2 - 0.3), 1.0, -(cabFront - 0.04), 0.34, 0.16, 0.1, C.head, { lamp: 1 });
    P.box(s * (W / 2 - 0.15), 1.1, h - 0.02, 0.2, 0.25, 0.08, C.tail, { lamp: 2 });
    for (const u of [cabFront - 1.0, -h + 1.6, -h + 2.6]) P.wheel(u, s, 0.48, 0.32, W / 2 - 0.22);
  }
  P.box(0, 0.75, -(cabFront - 0.03), W - 0.2, 0.28, 0.1, C.bumper);
  P.box(0, 1.15, -(cabFront - 0.06), W * 0.45, 0.25, 0.08, C.grille);
  return P.build();
}
// The 40 ft low-floor bus (city bus and university shuttle share it; the 60 ft articulated
// shuttle uses it, shortened, for its front section). Survey b5: off-white body (instance paint),
// sill band carried round front and rear (paint 2: the band colour per instance), dark grey skirt,
// dark window ribbon, light grey roof; kerb-side doors only: a single leaf ahead of the front axle,
// a double leaf about two thirds back. Two roof variants on one mesh (aVar 1 / 2, picked per
// instance): the CNG full-length low fairing, or the hybrid pack behind the front door plus a
// cooling unit at the back.
function busBody(P, L, W, H, { front = true, rearDoor = -0.66, rearLamps = true, x0 = 0 } = {}) {
  const h = L / 2;
  const fz = front ? h : h - 0.05, bz = -h; // u forward of centre
  P.profile(front
    ? [[bz, 0.32], [fz - 0.05, 0.32], [fz, 0.6], [fz, 2.55], [fz - 0.12, H - 0.05], [fz - 0.25, H], [bz + 0.15, H], [bz, H - 0.15]]
    : [[bz, 0.32], [fz, 0.32], [fz, H], [bz + 0.15, H], [bz, H - 0.15]], W, 0, { paint: 1 });
  // skirt and sill band, round the sides and ends
  for (const sd of [-1, 1]) {
    P.box(sd * (W / 2 + 0.008), 0.54, -(fz + bz) / 2, 0.02, 0.44, L - 0.1, C.bumper);
    P.box(sd * (W / 2 + 0.01), 0.92, -(fz + bz) / 2, 0.02, 0.3, L - 0.1, 0, { paint: 2 });
    P.box(sd * (W / 2 + 0.012), 1.95, -(fz + bz) / 2 + (front ? 0.35 : 0), 0.02, 1.15, L - (front ? 2.4 : 1.4), C.glass, { lamp: 4 });
  }
  if (front) {
    P.box(0, 0.54, -fz - 0.008, W - 0.05, 0.44, 0.02, C.bumper);
    P.box(0, 0.92, -fz - 0.01, W - 0.05, 0.3, 0.02, 0, { paint: 2 });
    P.box(0, 1.8, -fz - 0.012, W - 0.25, 1.45, 0.02, C.glass);                      // raked windscreen
    P.box(0, 2.78, -fz - 0.02, W - 0.4, 0.34, 0.03, C.dest);                          // destination recess
    P.box(0, 0.42, -fz - 0.03, W - 0.05, 0.25, 0.1, C.bumper);                        // bumper shelf
    for (const sd of [-1, 1]) P.box(sd * (W / 2 - 0.3), 0.72, -fz - 0.02, 0.32, 0.16, 0.06, C.head, { lamp: 1 });
    // front door: single leaf ahead of the front axle (kerb side, +x)
    P.box(W / 2 + 0.016, 1.45, -(fz - 1.35), 0.02, 2.3, 1.05, C.door);
  }
  if (rearLamps) {
    P.box(0, 0.54, -bz + 0.008, W - 0.05, 0.44, 0.02, C.bumper);
    P.box(0, 0.92, -bz + 0.01, W - 0.05, 0.3, 0.02, 0, { paint: 2 });
    P.box(0, 2.0, -bz + 0.012, W - 0.5, 0.75, 0.02, C.glass, { lamp: 4 });
    P.box(0, 0.42, -bz + 0.03, W - 0.05, 0.25, 0.1, C.bumper);
    for (const sd of [-1, 1]) P.box(sd * (W / 2 - 0.2), 1.0, -bz + 0.02, 0.2, 0.35, 0.06, C.tail, { lamp: 2 });
  }
  // rear double door, and the plain light rectangle a wrap leaves low between the doors
  if (rearDoor != null) P.box(W / 2 + 0.016, 1.45, -(fz + rearDoor * L), 0.02, 2.3, 1.3, C.door);
  if (front) P.box(W / 2 + 0.014, 1.12, -(fz - 1.35 + rearDoor * L) / 2 - 0.0, 0.02, 0.32, 1.4, 0xe6e6e1);
  // roof (unpainted light grey)
  P.box(0, H + 0.01, -(fz + bz) / 2, W - 0.3, 0.04, L - 0.4, C.roof);
  void x0;
}
function bus(T) {
  const P = new Parts(), L = T.len, W = T.wid, H = T.hei, h = L / 2;
  busBody(P, L, W, H, { rearDoor: -0.66 });
  for (const sd of [-1, 1]) for (const u of [h - 2.6, -h + 3.2]) P.wheel(u, sd, 0.5, 0.3, W / 2 - 0.2);
  // roof variants
  P.box(0, H + 0.2, 0.6, W - 0.7, 0.36, L - 2.6, C.roofPod, { variant: 1 });          // CNG fairing
  P.box(0, H + 0.24, -(h - 3.4), W - 0.6, 0.46, 2.6, C.roofPod, { variant: 2 });      // hybrid pack
  P.box(0, H + 0.18, h - 1.3, W - 0.8, 0.34, 1.6, C.roofPod, { variant: 2 });         // cooling
  return P.build();
}
/** The trailing section of the 60 ft articulated shuttle: bellows at the front (local -z), a
 *  double door, the rear axle and the rear end. Placed by src/traffic.js behind the pivot. */
export function buildArticRearGeometry() {
  const T = TYPES[ARTIC], P = new Parts(), W = T.wid, H = T.hei;
  const L = T.len - ARTIC_FRONT, h = L / 2;
  // bellows: black ribbed concertina over the first 0.9 m
  for (let k = 0; k < 4; k++) P.box(0, H / 2 + 0.25, -h + 0.12 + k * 0.22, W - 0.12 - (k % 2) * 0.1, H - 0.4, 0.14, k % 2 ? 0x101112 : 0x1d1e20);
  const P2 = new Parts();
  busBody(P2, L - 0.9, W, H, { front: false, rearDoor: -0.45 });
  const g2 = P2.build(); g2.translate(0, 0, 0.45);
  P.list.push(g2);
  for (const sd of [-1, 1]) P.wheel(-(h - 2.0), sd, 0.5, 0.3, W / 2 - 0.2);
  const g = P.build(); g.computeBoundingSphere();
  return g;
}

const BUILDERS = { sedan, hatchback, suv, pickup, van, boxtruck, bus };

export function buildVehicleGeometry(typeIndex) {
  const T = TYPES[typeIndex];
  const g = BUILDERS[T.name](T);
  g.computeBoundingSphere();
  return g;
}

export function createVehicleMaterial() {
  const uniforms = { uNight: { value: 0 }, uBlink: { value: 0 } };
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = uniforms.uNight; sh.uniforms.uBlink = uniforms.uBlink;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aPaint;
attribute float aLamp;
attribute float aVar;
attribute float iBrake;
attribute vec4 iExtra;
uniform float uNight;
uniform float uBlink;
varying vec3 vLampE;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
if (aVar > 0.5 && abs(aVar - 1.0 - iExtra.w) > 0.5) transformed = vec3(0.0); // the other roof variant`)
      .replace('#include <color_vertex>', `
vColor = vColor * 0.0 + 1.0;
#ifdef USE_COLOR
  vColor.rgb *= color.rgb;
#endif
#ifdef USE_INSTANCING_COLOR
  vColor.rgb *= aPaint > 1.5 ? iExtra.rgb : mix(vec3(1.0), instanceColor.rgb, aPaint);
#endif
vLampE = vec3(0.0);
if (iBrake < -0.5) {} // parked: lamps off
else if (iBrake > 1.5 && (aLamp > 0.5 && aLamp < 2.5)) vLampE = vec3(1.0, 0.55, 0.08) * uBlink * (0.9 + 1.4 * uNight); // hazards
else if (aLamp > 0.5 && aLamp < 1.5) vLampE = vec3(1.0, 0.93, 0.78) * (0.12 + 2.2 * uNight);
else if (aLamp > 1.5 && aLamp < 2.5) vLampE = vec3(1.0, 0.05, 0.03) * (0.04 + 0.9 * uNight + iBrake * (0.55 + 1.6 * uNight));
else if (aLamp > 3.5) vLampE = vec3(0.95, 0.88, 0.7) * 0.55 * uNight;
`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vLampE;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += vLampE;`);
  };
  m.customProgramCacheKey = () => 'traffic-vehicle';
  m.userData.uniforms = uniforms;
  return m;
}

// ---- headlight pools: soft additive light on the road ahead and a red glow behind -------------
export function createPoolMesh(capacity) {
  const pos = [], kind = [];
  const quad = (x0, z0, x1, z1, k) => { pos.push(x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z0, x1, 0, z1, x0, 0, z1); for (let i = 0; i < 6; i++) kind.push(k); };
  quad(-1, -1, 1, 1, 0); // front pool (unit; scaled in the shader)
  quad(-1, -1, 1, 1, 1); // rear glow
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1));
  const iA = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4); // x, z, heading, brake
  const iB = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4); // half length, half width, front offset, gain
  iA.setUsage(THREE.DynamicDrawUsage); iB.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('iA', iA); g.setAttribute('iB', iB);
  g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uNight: { value: 0 } }]),
    vertexShader: /* glsl */ `
attribute float aKind;
attribute vec4 iA;
attribute vec4 iB;
uniform float uNight;
varying vec2 vUv;
varying vec3 vCol;
#include <fog_pars_vertex>
void main() {
  vUv = position.xz;
  float c = cos(iA.z), s = sin(iA.z);
  vec2 fwd = vec2(-s, -c), right = vec2(c, -s);
  vec2 p;
  if (aKind < 0.5) {
    // ahead: from the bumper out to ~10 m, widening
    float along = iB.z + 5.2 + position.z * -5.0;
    float across = position.x * (1.3 + 0.9 * (0.5 - position.z * 0.5)) * iB.y / 0.95;
    p = iA.xy + fwd * along + right * across;
    vCol = vec3(1.0, 0.9, 0.72) * 0.42 * uNight * iB.w;
  } else {
    float along = -iB.x - 0.9 + position.z * 1.1;
    p = iA.xy + fwd * along + right * position.x * iB.y * 1.05;
    vCol = vec3(1.0, 0.08, 0.04) * (0.12 + 0.3 * iA.w) * uNight * iB.w;
  }
  vec4 mvPosition = modelViewMatrix * vec4(p.x, 0.17, p.y, 1.0);
  gl_Position = uNight < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: /* glsl */ `
varying vec2 vUv;
varying vec3 vCol;
#include <fog_pars_fragment>
void main() {
  float r2 = dot(vUv, vUv);
  if (r2 >= 1.0) discard;
  float a = (1.0 - r2); a *= a;
  float f = 1.0;
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      f = exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      f = 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
    #endif
  #endif
  gl_FragColor = vec4(vCol * a * f, 1.0);
}`,
    fog: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.name = 'traffic-pools';
  mesh.renderOrder = 2;
  mesh.userData.noShadow = true;
  return { mesh, iA, iB, geometry: g, material: mat };
}

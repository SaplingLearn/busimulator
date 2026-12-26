// The vehicles as drawn. The shapes come from src/vehicle-bodies.js (cars, vans, pickups) and
// src/vehicle-big.js (buses, trucks); this file packs them, shades them and puts them on the street.
// No badges, names or lettering anywhere; plates, displays and permit cards are blank.
//
// Three levels: CLOSE (nearest few, to about 12 m), MIDDLE (to a share of the quality preset's
// detail distance) and FAR. Two neighbouring levels are both drawn over a short stretch, each
// leaving out the pixels the other keeps (a dither), so that nobody sees one replace the other.
//
//   BODIES                    every body: { name, type (traffic-sim TYPES), share, len, wid, hei, rims, axles, ... }
//   pickBody(type, id)        a stable body for a type and an id;  vehicleBits(body, id): its extras
//   createVehicles(shapes)  { group, begin(), put(...), end(), ... }: the meshes and their per-frame lists
//     vehicles-batch   BatchedMesh, one multi-draw call: close and middle bodies, close wheels
//     vehicles-glass   BatchedMesh: the clear glass of the close ones
//     vehicles-far     InstancedMesh, one draw call for ALL kinds: the vertex shader reads the body's
//                      points from a small texture. It also casts everybody's shadow (its own pass
//                      draws the nearer vehicles too), so the detailed bodies cost nothing there.
//   createPoolMesh(capacity)  light on the road ahead and behind at night, and the dark under each vehicle
//
// Model frame: front toward -z, right +x, ground at y = 0, centred on the footprint.
// Per vertex: position, normal (int16), aCol (square root of the colour, ambient occlusion), aMat
// (surface class CLS, paint code, lamp code LAMP, variant bits VAR). Per vehicle four texels:
//   paint rgb, lights (LIGHT bits) | band rgb, variant bits | fade, wheel pattern + 16 metallic, roll, seed |
//   where the street lamps about it pull from (world), how strongly
// fade: 1 whole; 0..1 only the pixels whose dither is below it; -1..0 only those above; 2 shadow only.
import * as THREE from 'three';
import { FacedBatch } from './faced-batch.js';
import { groupsOf, orderTriangles, packFacing } from './facing.js';
import { TYPES, ARTIC, BUS } from './traffic-sim.js';
import { CARS, car, CLS, LAMP, VAR, MATS } from './vehicle-bodies.js';
import { BIG } from './vehicle-big.js';
import { lathe, flat, circle, box, triangles, turn, grid } from './vehicle-kit.js';
import { glassUniforms } from './building-glass.js';
import { send } from './send.js';

export { VAR };
export const LIGHT = { on: 1, brake: 2, left: 4, right: 8, cabin: 16, reverse: 32, drl: 64 };

export const BODIES = [
  ...Object.entries(CARS).map(([name, s]) => ({ name, type: s.type, share: s.share, len: s.len, wid: s.wid, hei: s.hei, rims: s.rim ?? [0, 1, 2, 3], paints: null, build: (L) => car(s, L) })),
  ...Object.entries(BIG).map(([name, s]) => ({ name, rims: null, paints: s.paints?.map((h) => new THREE.Color(h)) ?? null, ...s, paints0: s.paints })),
];
for (const b of BODIES) if (b.paints0) b.paints = b.paints0.map((h) => new THREE.Color(h));
export const BODY = Object.fromEntries(BODIES.map((b, k) => [b.name, k]));

/** A stable random number 0..1 for a vehicle; `n` picks which one. */
export function chance(id, n = 0) {
  let x = Math.imul(id + 1, 2654435761) ^ Math.imul(n + 7, 40503);
  x ^= x >>> 15; x = Math.imul(x, 2246822519); x ^= x >>> 13; x = Math.imul(x, 3266489917); x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}
const OF_TYPE = TYPES.map((_, t) => BODIES.map((b, k) => k).filter((k) => BODIES[k].type === t));
const TOTAL = OF_TYPE.map((l) => l.reduce((a, k) => a + BODIES[k].share, 0));
export function pickBody(type, id) {
  const l = OF_TYPE[type]; let r = chance(id, 1) * TOTAL[type];
  for (let i = 0; i < l.length; i++) { r -= BODIES[l[i]].share; if (r <= 0) return l[i]; }
  return l[l.length - 1];
}
/**
 * The extras of a vehicle (VAR bits). Shares are ESTIMATES: rails on 45 % of SUVs and wagons, a blank
 * ride-hail card on 8 % of cars, a black roof on 12 %, a rack with ladders on 40 % of vans, a load or
 * a tool chest in half the pickups, a snow brush on one back seat in four, a child's seat in one of six.
 */
export function vehicleBits(body, id, parked) {
  const t = BODIES[body].type; let b = parked ? 0 : VAR.driver;
  if (t === 2 || (t === 1 && BODIES[body].name === 'wagon')) b |= chance(id, 2) < 0.45 ? VAR.rails : 0;
  if (t <= 2 && chance(id, 3) < (parked ? 0.03 : 0.08)) b |= VAR.permit;
  if ((t === 1 || t === 2) && chance(id, 4) < 0.12) b |= VAR.blackRoof;
  if (t === 4 && chance(id, 5) < 0.4) b |= VAR.rack | (chance(id, 6) < 0.6 ? VAR.cargo : 0);
  if (t === 3) b |= (chance(id, 5) < 0.3 ? VAR.rack : 0) | (chance(id, 6) < 0.35 ? VAR.cargo : 0);
  if (chance(id, 7) < 0.25) b |= VAR.brush;
  if (chance(id, 8) < 0.16) b |= VAR.seat;
  return b;
}

// ---- wheels --------------------------------------------------------------------------------------
const M = MATS, RIMS = 9;
/** A close wheel: hub at the origin, axle along x, outside toward +x; radius 1/3 m, scaled when placed. */
function buildWheel(p, w = 0.225, R = 0.335) {
  const truck = p >= 7, rr = R * (truck ? 0.6 : 0.69), x = w / 2, N = 26, f = [];
  // tyre: bead, bulging wall, shoulder, tread with two grooves
  f.push(...lathe([[rr, x - 0.012], [rr + 0.012, x + 0.002, true], [lerpN(rr, R, 0.5), x + 0.008, true], [R - 0.016, x - 0.004, true], [R - 0.004, x - 0.018, true], [R, x - 0.036], [R, w * 0.03], [R - 0.009, w * 0.015], [R - 0.009, -w * 0.015], [R, -w * 0.03], [R, -x + 0.03], [R - 0.02, -x]], 0, 0, N, M.tyre));
  const face = p === 4 || p === 2 ? M.gloss : p === 5 ? M.steel : p === 7 ? { ...M.steel, c: [0.09, 0.09, 0.095] } : M.satin, deep = truck ? 0.05 : 0.075;
  // rim: lip, barrel, disc and drum behind
  f.push(...lathe([[rr - 0.016, x - 0.008], [rr + 0.002, x - 0.006], [rr + 0.002, x - 0.014]], 0, 0, N, p === 2 ? M.satin : face));
  f.push(...grid([0, 1].map((k) => Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * 2 * Math.PI; return [x - 0.008 - k * (deep + 0.05), (rr - 0.016 - k * 0.012) * Math.sin(a), (rr - 0.016 - k * 0.012) * Math.cos(a)]; })), M.steel, (a) => [0, -a[1], -a[2]]));
  const disc = (r, xx, m) => flat(circle(0, 0, r, 20).map(([z, y]) => [xx, y, z]).reverse(), m, [1, 0, 0]);
  if (p < 7) {
    f.push(...disc(rr - 0.02, x - deep - 0.055, M.well), ...disc(rr * 0.76, x - deep - 0.03, M.steel), ...disc(rr * 0.4, x - deep - 0.02, M.liner));
    for (const m of [M.clad]) f.push(...box(x - deep - 0.02, rr * 0.2, rr * 0.56, 0.05, rr * 0.62, rr * 0.3, m)); // caliper
    const n = [5, 10, 5, 7, 5, 6, 6][p], half = [0.13, 0.055, 0.1, 0.09, 0.26, 0.13, 0.17][p], split = p === 1 || p === 2;
    for (let k = 0; k < n; k++) for (const s of split ? [-1, 1] : [0]) {
      // a spoke: a bar from hub to rim, dished, with bevelled flanks
      const a = ((k + s * (p === 1 ? 0.0 : 0.13)) / n) * 2 * Math.PI, C = Math.cos(a), S = Math.sin(a), hw0 = rr * half * (p === 4 ? 0.7 : 1.15), hw1 = rr * half * (p === 4 ? 1.75 : 0.9), r0 = rr * 0.16, r1 = rr - 0.012;
      if (p === 1 && s < 0) continue;
      const pt = (r, t, xx) => [xx, r * S + t * C, r * C - t * S], x0 = x - 0.035, x1 = x - 0.014, b = 0.022;
      const A = [pt(r0, -hw0, x0), pt(r0, hw0, x0), pt(r1, hw1, x1), pt(r1, -hw1, x1)];
      f.push(...flat(A, face));
      const B = [pt(r0, -hw0 * 1.1, x0 - b), pt(r0, hw0 * 1.1, x0 - b), pt(r1, hw1 * 1.15, x1 - b * 1.6), pt(r1, -hw1 * 1.15, x1 - b * 1.6)];
      f.push(...flat([A[1], B[1], B[2], A[2]], face), ...flat([A[0], A[3], B[3], B[0]], face));
    }
    f.push(...lathe([[0, x - 0.02], [rr * 0.17, x - 0.022], [rr * 0.24, x - 0.036], [rr * 0.24, x - 0.07]], 0, 0, 14, face));
    for (let k = 0; k < 5; k++) { const a = ((k + 0.5) / 5) * 2 * Math.PI; f.push(...lathe([[0, x - 0.026], [0.009, x - 0.026], [0.011, x - 0.045]], rr * 0.2 * Math.sin(a), rr * 0.2 * Math.cos(a), 5, M.steel)); }
  } else {
    // pressed steel: a dished disc with round holes, a cap or a ring of nuts
    const m = p === 7 ? { ...M.steel, c: [0.09, 0.09, 0.095] } : { ...M.satin, c: [0.42, 0.42, 0.42] };
    f.push(...lathe([[rr * 0.3, x - 0.03], [rr * 0.55, x - 0.035, true], [rr * 0.8, x - 0.07, true], [rr - 0.016, x - 0.045]], 0, 0, N, m));
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 2 * Math.PI, cy = rr * 0.68 * Math.sin(a), cz = rr * 0.68 * Math.cos(a); f.push(...flat(circle(cz, cy, rr * 0.095, 8).map(([z, y]) => [x - 0.034 - 0.03 * ((Math.hypot(y, z) / rr - 0.55) / 0.25) + 0.003, y, z]).reverse(), M.well)); }
    f.push(...lathe([[0, x - 0.004], [rr * 0.2, x - 0.006], [rr * 0.27, x - 0.03], [rr * 0.32, x - 0.034]], 0, 0, 14, p === 7 ? M.steel : m));
    for (let k = 0; k < (p === 7 ? 5 : 10); k++) { const a = (k / (p === 7 ? 5 : 10)) * 2 * Math.PI; f.push(...lathe([[0, x - 0.016], [0.012, x - 0.016], [0.013, x - 0.036]], rr * 0.42 * Math.sin(a), rr * 0.42 * Math.cos(a), 5, M.satin)); }
  }
  return f;
}
const lerpN = (a, b, t) => a + (b - a) * t;
/** The wheels of a middle (or far) body: a tyre and a face whose spokes the shader paints. */
function flatWheels(wheels, L) {
  const f = [], n = L === 1 ? 14 : 7;
  for (const w of wheels) for (const s of [1, -1]) {
    const x = s * (w.x + w.w / 2 + (L === 1 ? -0.006 : 0.07)), ring = (r) => circle(0, 0, r, n, 0.2).map(([z, y]) => [x, w.r + y, -w.u + z]);
    const tyre = L === 1 ? grid([0, 1].map((k) => Array.from({ length: n + 1 }, (_, i) => { const a = 0.2 + (i / n) * 2 * Math.PI; return [x - s * k * (w.w - 0.02), w.r + w.r * Math.sin(a), -w.u + w.r * Math.cos(a)]; })), M.tyre, (a, b) => [0, (a[1] + b[1]) / 2 - w.r, (a[2] + b[2]) / 2 + w.u]) : [];
    f.push(...tyre);
    const order = (v) => (s > 0 ? v.reverse() : v);
    if (L === 1) f.push(...flat(order(ring(w.r)), M.tyre, [s, 0, 0]));
    const q = 1.08, sq = L === 1 ? [[-q, -q], [q, -q], [q, q], [-q, q]] : ring(1).map((p) => [p[2] + w.u, p[1] - w.r]);
    const r = L === 1 ? w.r * 0.7 : w.r;
    f.push({ v: order(sq.map(([z, y]) => [x + s * (L === 1 ? 0.004 : 0), w.r + y * r, -w.u + z * r, s, 0, 0, 9, 9, z / 1.1, y / 1.1])), m: { ...M.tyre, cls: CLS.face, ao: L === 1 ? 0 : 1, disc: true } });
  }
  return f;
}

// ---- closing the seams ----------------------------------------------------------------------------
/**
 * The cuts (door lines, lamps, arches) leave corners of one face in the middle of a neighbour's edge. Rounded to
 * pixels the two edges do not quite meet, and the dark inside shows through as single dark dots on pale paint.
 * Here every edge gets the corners that lie on it, and corners a hair apart become one.
 */
export function heal(faces, near = 0.0008) {
  const C = 0.06, cells = new Map(), key = (i, j, k) => (i + 512) * 1048576 + (j + 512) * 1024 + (k + 512), c = (v) => Math.floor(v / C); let count = 0;
  const weld = (v) => {
    for (let i = c(v[0] - near); i <= c(v[0] + near); i++) for (let j = c(v[1] - near); j <= c(v[1] + near); j++) for (let k = c(v[2] - near); k <= c(v[2] + near); k++) for (const p of cells.get(key(i, j, k)) ?? []) if (Math.abs(p[0] - v[0]) < near && Math.abs(p[1] - v[1]) < near && Math.abs(p[2] - v[2]) < near) return p;
    const p = [v[0], v[1], v[2], count++, false], q = key(c(p[0]), c(p[1]), c(p[2])); if (!cells.has(q)) cells.set(q, []); cells.get(q).push(p); return p;
  };
  const all = faces.map((f) => { const at = f.v.map(weld); return { ...f, at, v: f.v.map((v, k) => { const o = v.slice(); o[0] = at[k][0]; o[1] = at[k][1]; o[2] = at[k][2]; return o; }) }; });
  // an edge that a neighbour shares the other way round is closed already
  const seen = new Set(), shared = new Set(), id = (a, b) => a[3] * 65536 + b[3];
  for (const f of all) f.at.forEach((a, n) => shared.add(id(a, f.at[(n + 1) % f.at.length])));
  for (const f of all) f.at.forEach((a, n) => { const b = f.at[(n + 1) % f.at.length]; if (!shared.has(id(b, a))) a[4] = b[4] = true; });
  for (const f of all) {
    const out = [];
    f.v.forEach((a, n) => {
      const b = f.v[(n + 1) % f.v.length], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L2 = dx * dx + dy * dy + dz * dz, on = [], ends = [f.at[n], f.at[(n + 1) % f.v.length]];
      out.push(a); if (ends[0] === ends[1] || shared.has(id(ends[1], ends[0]))) return;
      seen.clear();
      const steps = Math.ceil(Math.sqrt(L2) / (C * 0.5));
      for (let s = 0; s <= steps; s++) { // the cells along the edge
        const x = a[0] + dx * s / steps, y = a[1] + dy * s / steps, z = a[2] + dz * s / steps;
        for (let i = c(x - 0.016); i <= c(x + 0.016); i++) for (let j = c(y - 0.016); j <= c(y + 0.016); j++) for (let k = c(z - 0.016); k <= c(z + 0.016); k++) {
          const q = key(i, j, k); if (seen.has(q)) continue; seen.add(q);
          for (const p of cells.get(q) ?? []) {
            if (!p[4]) continue;
            const px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2], t = (px * dx + py * dy + pz * dz) / L2; if (t <= 0 || t >= 1) continue;
            const ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t; if (ex * ex + ey * ey + ez * ez > near * near || p === ends[0] || p === ends[1]) continue;
            on.push([t, p]);
          }
        }
      }
      on.sort((u, w) => u[0] - w[0]);
      for (const [t, p] of on) { const o = a.map((v, k) => v + (b[k] - v) * t); o[0] = p[0]; o[1] = p[1]; o[2] = p[2]; out.push(o); }
    });
    if (out.length > f.v.length) f.v = out, f.split = true;
  }
  return all;
}
/** Corner numbers, three a triangle, of a convex face: fanned, or where corners lie on its edges cut ear by ear, the roundest first. */
function cutUp(f) {
  const n = f.v.length, out = [];
  if (!f.split) { for (let i = 1; i + 1 < n; i++) out.push(0, i, i + 1); return out; }
  const l = f.v.map((_, i) => i), d = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const round = (a, b, c) => { const p = d(a, b), q = d(b, c), r = d(a, c), s = 2 * (p * q + q * r + r * p) - p * p - q * q - r * r; return s / (p + q + r) ** 2; };
  while (l.length > 3) {
    let best = -1, at = 0;
    for (let i = 0; i < l.length; i++) {
      const k = l.length, q = round(f.v[l[(i + k - 1) % k]], f.v[l[i]], f.v[l[(i + 1) % k]]);
      if (q > best) { // (what is left must not be a line)
        let rest = 0; if (k === 4) rest = round(f.v[l[(i + 1) % k]], f.v[l[(i + 2) % k]], f.v[l[(i + 3) % k]]);
        if (k > 4 || rest > 1e-7) { best = q; at = i; }
      }
    }
    const k = l.length; out.push(l[(at + k - 1) % k], l[at], l[(at + 1) % k]); l.splice(at, 1);
  }
  out.push(...l); return out;
}

// ---- packing ------------------------------------------------------------------------------------
const PAINTS = { 0: 0, 1: 1, 2: 2, 3: 3 };
/** Faces to an indexed geometry with small vertex attributes (equal vertices shared). */
export function pack(faces) {
  const pos = [], nor = [], col = [], mat = [], idx = [], seen = new Map(), I = (x) => Math.round(Math.max(-1, Math.min(1, x)) * 32767), B = (x) => Math.round(Math.max(0, Math.min(1, x)) * 255);
  for (const f of faces) {
    const m = f.m, c = m.c.map((x) => B(Math.sqrt(x))), ao = B(m.ao), id = f.v.map((v) => {
      const cc = m.disc ? [B(v[8] * 0.5 + 0.5), B(v[9] * 0.5 + 0.5), 0] : c;
      const k = `${Math.round(v[0] * 4000)},${Math.round(v[1] * 4000)},${Math.round(v[2] * 4000)},${Math.round(v[3] * 60)},${Math.round(v[4] * 60)},${Math.round(v[5] * 60)},${cc},${m.cls},${m.paint},${m.lamp},${m.var},${ao}`;
      let i = seen.get(k);
      if (i === undefined) { i = pos.length / 3; seen.set(k, i); pos.push(v[0], v[1], v[2]); nor.push(I(v[3]), I(v[4]), I(v[5])); col.push(...cc, ao); mat.push(m.cls, PAINTS[m.paint], m.lamp, m.var); }
      return i;
    });
    const t = cutUp(f);
    for (let i = 0; i < t.length; i += 3) { const a = id[t[i]], b = id[t[i + 1]], c = id[t[i + 2]]; if (a !== b && b !== c && a !== c) idx.push(a, b, c); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int16Array(nor), 3, true));
  g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(col), 4, true));
  g.setAttribute('aMat', new THREE.BufferAttribute(new Uint8Array(mat), 4));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 10); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1.5, 0, -7), new THREE.Vector3(1.5, 3.5, 7));
  return g;
}

// ---- shaders ------------------------------------------------------------------------------------
const VERT_PARS = /* glsl */`#include <common>
#if defined(VEH_FAR)
uniform highp sampler2D uShapes;
attribute vec4 i0; attribute vec4 i1; attribute vec4 i2; attribute vec4 i3; attribute float iShape;
#else
uniform highp sampler2D uVData;
attribute vec4 aCol; attribute vec4 aMat;
#endif
centroid varying vec4 vCol; centroid varying vec3 vLoc; centroid varying vec3 vWorld; flat varying vec3 vSeed;
flat varying vec4 vKind; flat varying vec4 vInst; flat varying float vFade; flat varying vec4 vStreet;`;
const VERT_DATA = /* glsl */`
#if defined(VEH_FAR)
  vec4 d0 = i0, d1 = i1, d2 = i2, d3 = i3;
  ivec2 vAt = ivec2(gl_VertexID * 2, int(iShape + 0.5));
  vec4 s0 = texelFetch(uShapes, vAt, 0), s1 = texelFetch(uShapes, vAt + ivec2(1, 0), 0);
  vec3 vehPos = s0.xyz;
  int packN = int(s1.w); vec3 vehNor = normalize(vec3(float(packN & 255), float((packN >> 8) & 255), float((packN >> 16) & 255)) / 127.0 - 1.0);
  int packM = int(s0.w); vec4 aMat = vec4(float(packM & 15), float((packM >> 4) & 3), float((packM >> 6) & 15), float((packM >> 10) & 255));
  vec4 aCol = vec4(s1.rgb, 1.0);
#else
  int vw = textureSize(uVData, 0).x, vj = int(getIndirectIndex(gl_DrawID)) * 4;
  vec4 d0 = texelFetch(uVData, ivec2(vj % vw, vj / vw), 0), d1 = texelFetch(uVData, ivec2((vj + 1) % vw, (vj + 1) / vw), 0), d2 = texelFetch(uVData, ivec2((vj + 2) % vw, (vj + 2) / vw), 0), d3 = texelFetch(uVData, ivec2((vj + 3) % vw, (vj + 3) / vw), 0);
  vec3 vehPos = position, vehNor = normal;
#endif
  int vehBits = int(d1.a + 0.5);
  if (aMat.w > 0.5 && (int(aMat.w + 0.5) & vehBits) == 0) vehPos = vec3(0.0, 0.3, 0.0);`;
const VERT_COLOR = /* glsl */`
  vCol = vec4(aCol.rgb * aCol.rgb, aCol.a);
  if (aMat.x > 7.5 && aMat.x < 8.5) vCol = aCol;
  vec3 vehPaint = aMat.y > 2.5 ? ((vehBits & 4) != 0 ? vec3(0.006) : d0.rgb) : aMat.y > 1.5 ? d1.rgb : aMat.y > 0.5 ? d0.rgb : vec3(1.0);
  if (aMat.x < 7.5 || aMat.x > 8.5) vCol.rgb *= vehPaint;
  vKind = vec4(aMat.xyz, d0.a); vInst = vec4(d2.yzw, aMat.y); vFade = d2.x; vStreet = d3; vLoc = vehPos;
  vSeed = fract(vec3(d2.w * 7.13, d2.w * 31.7, d2.w * 113.3));`;
const VERT_WORLD = /* glsl */`
  { vec4 vw4 = vec4(transformed, 1.0);
  #ifdef USE_BATCHING
    vw4 = batchingMatrix * vw4;
  #endif
  #ifdef USE_INSTANCING
    vw4 = instanceMatrix * vw4;
  #endif
  vWorld = (modelMatrix * vw4).xyz; }
#if defined(VEH_FAR)
  if (vFade > 1.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
#endif`;

const FRAG_PARS = /* glsl */`#include <common>
centroid varying vec4 vCol; centroid varying vec3 vLoc; centroid varying vec3 vWorld; flat varying vec3 vSeed;
flat varying vec4 vKind; flat varying vec4 vInst; flat varying float vFade; flat varying vec4 vStreet;
uniform float uNight; uniform float uBlink;
uniform vec3 skyZenith; uniform vec3 skyHorizon; uniform vec3 skyGlow; uniform vec3 skySun; uniform vec3 skySunDir; uniform float skySunVis; uniform float skyTwilight;
float vh(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(vh(i), vh(i + vec2(1, 0)), f.x), mix(vh(i + vec2(0, 1)), vh(i + vec2(1, 1)), f.x), f.y); }
/** What the bodywork mirrors: sky, a row of houses along the street, the road. soft: 0 mirror .. 1 blurred */
vec3 vehSky(vec3 r, float soft) {
  float a = atan(r.z, r.x), h = r.y;
  vec3 sky = mix(skyHorizon, skyZenith, pow(max(h, 0.0), 0.55));
  if (skyTwilight > 0.01) { float t = dot(normalize(skySunDir.xz + 1e-5), normalize(r.xz + 1e-5)) * 0.5 + 0.5; sky = mix(sky, skyGlow, clamp(skyTwilight * t * t * t * exp(-max(h, 0.0) * 5.0) * 0.9, 0.0, 0.9)); }
  float c = a * 5.0 + dot(vWorld.xz, vec2(0.021, 0.017)), k = floor(c), j = smoothstep(0.44 - 0.4 * soft, 0.56 + 0.4 * soft, fract(c)), roof = mix(mix(0.16, 0.4, vh(vec2(k, 3.0))), mix(0.16, 0.4, vh(vec2(k + 1.0, 3.0))), j);
  vec3 wall = skyHorizon * mix(mix(0.24, 0.36, vh(vec2(k, 9.0))), mix(0.24, 0.36, vh(vec2(k + 1.0, 9.0))), j) * vec3(1.0, 0.93, 0.86);
  float e = 0.05 + 0.3 * soft;
  vec3 col = mix(wall, sky, smoothstep(roof - e, roof + e, h));
  col += uNight * vec3(1.0, 0.76, 0.5) * mix(0.2, 0.1, soft) * pow(max(0.0, cos(c * 3.1)), mix(60.0, 6.0, soft)) * smoothstep(0.05 + soft * 0.25, 0.0, abs(h - 0.3));
  return mix(skyHorizon * 0.17, col, smoothstep(-0.06 - soft * 0.4, 0.03 + soft * 0.4, h));
}`;
const FRAG_START = /* glsl */`
  if (vFade < 0.999 && vFade > -0.999) { float d = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))); if (vFade >= 0.0 ? d >= vFade : d < -vFade) discard; }
  int cls = int(vKind.x + 0.5), lamp = int(vKind.z + 0.5), lights = int(vKind.w + 0.5);
  float vGloss = 0.0, vF0 = 0.04, vMetal = 0.0;
  diffuseColor.rgb *= vCol.rgb;
  float vAo = vCol.a;
  bool vPaint = cls == 1;
  if (cls == 8) { // a wheel seen from the side: tyre, rim, spokes by pattern
    vec2 q = (vCol.rg * 2.0 - 1.0) * 1.1; float full = vCol.a, R = length(q) * (full > 0.5 ? 1.43 : 1.0), px = max(fwidth(R), 0.01);
    if (full < 0.5 && R > 1.0) discard;
    int pat = int(mod(vInst.x, 16.0) + 0.5); float n = pat == 1 ? 10.0 : pat == 3 ? 7.0 : pat == 5 || pat == 6 ? 6.0 : pat >= 7 ? 8.0 : 5.0;
    float a = atan(q.y, q.x) + vInst.y, s = abs(fract(a / 6.28318 * n) - 0.5) / n * 6.28318 * R, w = pat == 4 ? 0.13 + 0.22 * R : pat == 1 ? 0.075 : 0.15;
    if (pat == 2) s = abs(s - 0.13), w = 0.075;
    float spoke = pat >= 7 ? 1.0 - 0.8 * (1.0 - smoothstep(0.08, 0.08 + px, length(vec2(R - 0.68, s)))) : 1.0 - smoothstep(w - px * 0.7, w + px * 0.7, s);
    spoke = max(spoke, 1.0 - smoothstep(0.24, 0.24 + px, R)); spoke = max(spoke, smoothstep(0.9 - px, 0.9, R));
    vec3 rim = pat == 4 || pat == 2 ? vec3(0.02) : pat == 7 ? vec3(0.1) : vec3(0.21, 0.215, 0.225);
    vec3 c = mix(vec3(0.018), rim, mix(spoke, 0.6, smoothstep(0.25, 0.7, px)));
    float tyre = smoothstep(1.0 - px * 0.5, 1.0 + px * 0.5, R);
    diffuseColor.rgb = mix(c, vec3(0.012), tyre); vAo = 1.0; vGloss = 0.5 * (1.0 - tyre) * spoke; vF0 = 0.2;
  }
  if (cls == 1 || cls == 7) vGloss = 1.0;
  if (cls == 2) { vGloss = 1.0; vF0 = 0.07; }
  if (cls == 3) { vGloss = 0.75; vF0 = 0.45; diffuseColor.rgb *= 0.55; }
  if (cls == 4) { vGloss = 1.0; vF0 = 0.05; }
  if (cls == 5) vAo *= 0.62;
  if (cls == 6) { float px = fwidth(vLoc.y) * 45.0; diffuseColor.rgb *= mix(mix(0.25, 1.6, smoothstep(0.35, 0.65, abs(fract(vLoc.y * 45.0) - 0.5) * 2.0)), 0.8, clamp(px * 1.4, 0.0, 1.0)); vGloss = 0.15; }
  // road film: low on the doors, behind the wheels, on tyres; washed cars have little
  float film = 0.0;
  if (cls != 5 && cls != 4 && cls != 2) {
    float amt = 0.15 + 0.85 * vSeed.x * vSeed.x, n = vn(vec2(vLoc.z * 5.0, vLoc.y * 9.0) + vSeed.yz * 40.0) * 0.6 + vn(vec2(vLoc.z * 23.0, vLoc.y * 17.0)) * 0.4;
    film = amt * smoothstep(0.95, 0.12, vLoc.y + (n - 0.5) * 0.35) * (0.35 + 0.65 * n);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.18, 0.155), film * (cls == 1 ? 0.62 : 0.32)); vGloss *= 1.0 - film * 0.75;
  }
  vAo *= mix(0.55, 1.0, smoothstep(0.02, 0.6, vLoc.y));`;
const FRAG_NORMAL = /* glsl */`
#include <normal_fragment_maps>
#ifdef VEH_DENTS
  if (cls == 1 && vSeed.y > 0.6) { // a dent or two in a door or a wing
    vec3 c = vec3(vSeed.z > 0.5 ? 0.9 : -0.9, 0.55 + 0.25 * vSeed.x, mix(-1.7, 1.7, fract(vSeed.z * 5.0))), d = vLoc - c; d.x *= 0.3;
    float r = length(d) / (0.09 + 0.1 * vSeed.x); if (r < 1.0) normal = normalize(normal + (viewMatrix * vec4(0.0, d.y, 0.0, 0.0)).xyz * 5.0 * r * (1.0 - r) * (1.0 - r));
  }
#endif`;
const FRAG_LIGHT = /* glsl */`
  bool lampOn = (lights & 1) != 0; float amber = uBlink * (0.9 + 1.4 * uNight);
  if (lamp == 1) totalEmissiveRadiance += vec3(1.0, 0.96, 0.88) * (lampOn ? 0.25 + 2.6 * uNight : 0.0);
  else if (lamp == 3) totalEmissiveRadiance += vec3(1.0, 0.98, 0.94) * (lampOn ? 1.1 + 0.8 * uNight : 0.0);
  else if (lamp == 2) totalEmissiveRadiance += vec3(1.0, 0.045, 0.03) * ((lampOn ? 0.03 + 0.85 * uNight : 0.0) + ((lights & 2) != 0 ? 0.9 + 1.4 * uNight : 0.0));
  else if (lamp == 10) totalEmissiveRadiance += vec3(1.0, 0.045, 0.03) * ((lights & 2) != 0 ? 0.9 + 1.4 * uNight : 0.0);
  else if (lamp == 5 || lamp == 8) totalEmissiveRadiance += ((lights & (lamp == 5 ? 8 : 4)) != 0 ? amber : 0.0) * (vCol.g > 0.05 ? vec3(1.0, 0.5, 0.06) : vec3(1.0, 0.06, 0.03));
  else if (lamp == 9) totalEmissiveRadiance += (lights & 32) != 0 ? vec3(1.2) : vec3(0.0);
  else if (lamp == 4) { if (cls == 2) totalEmissiveRadiance += lampOn ? vec3(0.95, 0.88, 0.7) * 0.3 * uNight : vec3(0.0); else totalEmissiveRadiance += lampOn ? diffuseColor.rgb * vec3(1.0, 0.94, 0.8) * 1.5 * uNight : vec3(0.0); }
  else if (lamp == 6) totalEmissiveRadiance += lampOn ? vec3(1.0, 0.6, 0.16) * (0.02 + 0.32 * uNight) : vec3(0.0);
  else if (lamp == 11) totalEmissiveRadiance += lampOn ? vec3(1.0, 0.9, 0.7) * (0.25 + 0.9 * uNight) : vec3(0.0);
  else if (lamp == 7) totalEmissiveRadiance += lampOn ? vec3(1.0, 0.45, 0.06) * 0.9 * uNight : vec3(0.0);
  if (cls == 5 && (lights & 16) != 0) totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.86, 0.62) * (0.3 + 1.6 * uNight);
#include <emissivemap_fragment>`;
const FRAG_OUT = /* glsl */`
  outgoingLight = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) * vAo + totalEmissiveRadiance;
  #ifdef VEH_GLASS
    float vAlpha = lamp == 12 ? 0.66 : 0.52;
    outgoingLight = vec3(0.0);
  #endif
  // the street lamps about it: one light standing where they pull, as strong as they are together
  vec3 toLamp = normalize(vStreet.xyz - vWorld), Nw = inverseTransformDirection(normal, viewMatrix);
  vec3 lampLight = vec3(1.0, 0.94, 0.84) * vStreet.w * uNight;
  #ifndef VEH_GLASS
    outgoingLight += diffuseColor.rgb * lampLight * (0.13 + 0.8 * max(dot(Nw, toLamp), 0.0)) * vAo * (cls == 5 ? 0.35 : 1.0);
  #endif
  if (vGloss > 0.01) {
    vec3 N = inverseTransformDirection(normal, viewMatrix), V = normalize(cameraPosition - vWorld), R = reflect(-V, N);
    float nv = clamp(dot(N, V), 0.0, 1.0), F = (vF0 + (1.0 - vF0) * pow(1.0 - nv, 5.0)) * vGloss;
    float lit = clamp(dot(reflectedLight.directDiffuse, vec3(1.0)) / (dot(diffuseColor.rgb, vec3(1.0)) * 0.25 + 1e-4), 0.0, 1.0);
    float under = smoothstep(-0.3, 0.35, N.y + 0.35) * (0.45 + 0.55 * vAo);
    vec3 env = vehSky(R, cls == 3 || cls == 8 ? 0.5 : 0.0) * under;
    #ifdef VEH_GLASS
      lit = 1.0; vAlpha = mix(vAlpha, 1.0, F); outgoingLight = env * F;
    #else
      outgoingLight = outgoingLight * (1.0 - F * 0.9) + env * F * (cls == 3 ? vec3(0.95, 0.97, 1.0) : vec3(1.0));
      if (cls == 1 && vInst.x > 15.5) outgoingLight += vehSky(normalize(R + N * 0.6), 1.0) * vCol.rgb * 0.3 * vGloss * under * (0.35 + 0.65 * nv); // flakes in the paint
      if (cls == 2) outgoingLight += vec3(0.012) * dot(skyHorizon, vec3(0.33));
      if (cls == 1) { // the lacquer: toward the edge of a panel the light of sky and lamps lies on it like a skin
        float skin = 1.0 - nv; skin *= skin; skin *= skin * vGloss * under;
        outgoingLight += skin * (0.1 * mix(skyHorizon, skyZenith, clamp(N.y, 0.0, 1.0)) + 0.045 * lampLight * (0.25 + max(dot(N, toLamp), 0.0)));
      }
    #endif
    outgoingLight += lampLight * vGloss * (F * 14.0 * pow(max(dot(R, toLamp), 0.0), 500.0) + (cls == 1 ? 0.12 : 0.03) * pow(max(dot(R, toLamp), 0.0), 40.0));
    float sun = max(dot(R, skySunDir), 0.0);
    outgoingLight += skySun * skySunVis * lit * vGloss * (F * 22.0 * pow(sun, 1400.0) + (cls == 1 ? 0.09 : 0.02) * pow(sun, 60.0));
  }
  #ifdef VEH_GLASS
    diffuseColor.a = vAlpha;
  #endif
#include <opaque_fragment>`;

/** kind: 'batch' | 'glass' | 'far'. `data`: the per-vehicle texture, or the far shapes. */
function vehicleMaterial(kind, uniforms, data) {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  m.defines = { VEH: 1, NO_LAMP_MAP: 1 };
  if (kind === 'far') m.defines.VEH_FAR = 1; else if (kind === 'glass') m.defines.VEH_GLASS = 1; else m.defines.VEH_DENTS = 1;
  if (kind === 'glass') { m.transparent = true; m.premultipliedAlpha = true; m.depthWrite = false; }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uNight: uniforms.uNight, uBlink: uniforms.uBlink, [kind === 'far' ? 'uShapes' : 'uVData']: { value: data } });
    for (const k of ['skyZenith', 'skyHorizon', 'skyGlow', 'skySun', 'skySunDir', 'skySunVis', 'skyTwilight']) sh.uniforms[k] = glassUniforms[k];
    sh.vertexShader = sh.vertexShader.replace('#include <common>', VERT_PARS).replace('#include <uv_vertex>', VERT_DATA)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vehNor;').replace('#include <begin_vertex>', 'vec3 transformed = vehPos;')
      .replace('#include <color_vertex>', VERT_COLOR).replace('#include <fog_vertex>', `#include <fog_vertex>\n${VERT_WORLD}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', FRAG_PARS).replace('#include <color_fragment>', FRAG_START)
      .replace('#include <normal_fragment_maps>', FRAG_NORMAL).replace('#include <emissivemap_fragment>', FRAG_LIGHT).replace('#include <opaque_fragment>', FRAG_OUT)
      .replace('#include <premultiplied_alpha_fragment>', '');
  };
  m.customProgramCacheKey = () => `vehicle-${kind}`;
  return m;
}

// ---- the meshes ---------------------------------------------------------------------------------
/**
 * All the bodies' vertices, as plain data (src/baked.js 'vehicles'): cutting and rounding them takes seconds.
 * @returns {{ bodies: { lamps, wheels, rims }[], shapes: Float32Array, FV: number, farTris: number[], geos: object[], glass: object[], facing: object }}
 */
export function vehicleShapes({ farMost = 196 } = {}) {
  const built = BODIES.map((b) => [0, 1, 2].map((L) => b.build(L)));
  // where the lamps are, for their haloes: mean height of the lit faces of the middle model
  const lampAt = (faces, m, z0) => { let x = 0, y = 0, z = 0, n = 0; for (const f of faces) if (f.m === m) for (const v of f.v) { x += Math.abs(v[0]); y += v[1]; z += v[2]; n++; } return n ? [x / n, y / n, z / n] : [0.6, 0.8, z0]; };
  const bodies = BODIES.map((b, k) => { const f = built[k][1].faces; return {
    lamps: [lampAt(f, M.lampHead, -b.len / 2), lampAt(f, M.tail, b.len / 2)], // [head, tail]: [x, y, z]
    wheels: built[k][0].wheels.map(({ x, r, u, w }) => ({ x, r, u, w })), rims: [...(b.rims ?? built[k][0].S.rim)],
  }; });

  // ---- far: every body's points in one texture, one row each
  const farFaces = built.map((l) => [...l[2].faces, ...flatWheels(l[2].wheels, 2)]);
  // every instance of the far mesh costs as much as the largest body, so the few large ones lose their smallest faces
  farFaces.forEach((faces, b) => {
    const area = (f) => { let a = 0; const p = f.v[0]; for (let k = 1; k + 1 < f.v.length; k++) { const q = f.v[k], r = f.v[k + 1], ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], wx = r[0] - p[0], wy = r[1] - p[1], wz = r[2] - p[2]; a += Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx); } return a; };
    let n = triangles(faces); const drop = new Set();
    for (const f of faces.filter((e) => !e.m.lamp && !e.m.disc).sort((p, q) => area(p) - area(q))) { if (n <= farMost) break; drop.add(f); n -= f.v.length - 2; }
    if (drop.size) farFaces[b] = faces.filter((f) => !drop.has(f));
  });
  const farTris = farFaces.map(triangles), FV = Math.max(...farTris) * 3;
  const shapes = new Float32Array(FV * 2 * BODIES.length * 4);
  farFaces.forEach((faces, b) => {
    let i = 0;
    const put = (v, m) => {
      const o = (b * FV + i++) * 8, q = (x) => Math.round((Math.max(-1, Math.min(1, x)) + 1) * 127), c = m.disc ? [v[8] * 0.5 + 0.5, v[9] * 0.5 + 0.5, 0] : m.c.map(Math.sqrt);
      shapes.set([v[0], v[1], v[2], m.cls | (m.paint << 4) | (m.lamp << 6) | (m.var << 10), ...c, q(v[3]) | (q(v[4]) << 8) | (q(v[5]) << 16)], o);
    };
    for (const f of faces) for (let k = 1; k + 1 < f.v.length; k++) { put(f.v[0], f.m); put(f.v[k], f.m); put(f.v[k + 1], f.m); }
  });
  // close and middle bodies and the close wheels; the close glass
  const NB = BODIES.length, geos = [], plain = (g) => ({ index: g.index.array, attributes: Object.fromEntries(Object.entries(g.attributes).map(([k, a]) => [k, { array: a.array, itemSize: a.itemSize, normalized: a.normalized }])) });
  for (let L = 0; L < 2; L++) for (let b = 0; b < NB; b++) geos.push(plain(pack(L ? [...built[b][1].faces, ...flatWheels(built[b][1].wheels, 1)] : heal(built[b][0].faces))));
  for (let p = 0; p < RIMS; p++) geos.push(plain(pack(buildWheel(p))));
  const glass = built.map((l) => plain(pack(l[0].glass.length ? l[0].glass : [{ v: flat([[0, 0, 0], [0.001, 0, 0], [0, 0.001, 0]], M.glass)[0].v, m: M.glass }])));
  const facing = packFacing(geos.map((g) => { const f = groupsOf(g.attributes.position.array, g.index); orderTriangles(g.index, 0, 3, f.group, 0, f.group.length); return f; }));
  return { bodies, shapes, FV, farTris, geos, glass, facing };
}
/** pack()'s geometry again, from plain data. */
function unpack({ index, attributes }) {
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(attributes)) g.setAttribute(k, new THREE.BufferAttribute(a.array, a.itemSize, a.normalized));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 10); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1.5, 0, -7), new THREE.Vector3(1.5, 3.5, 7));
  return g;
}

export function createVehicles(made = vehicleShapes(), { closeCap = 16, batchCap = 420, farCap = 900 } = {}) {
  const uniforms = { uNight: { value: 0 }, uBlink: { value: 0 } }, group = new THREE.Group();
  group.name = 'vehicles';
  BODIES.forEach((b, k) => Object.assign(b, made.bodies[k]));
  // ---- far: every body's points in one texture, one row each
  const { shapes, FV, farTris } = made;
  const shapeTex = new THREE.DataTexture(shapes, FV * 2, BODIES.length, THREE.RGBAFormat, THREE.FloatType); shapeTex.needsUpdate = true;
  const fg = new THREE.InstancedBufferGeometry();
  fg.setAttribute('position', new THREE.BufferAttribute(new Uint8Array(FV * 3), 3));
  const farI = [0, 1, 2, 3].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(farCap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); fg.setAttribute(`i${k}`, a); return a; });
  const farS = new THREE.InstancedBufferAttribute(new Float32Array(farCap), 1); farS.setUsage(THREE.DynamicDrawUsage); fg.setAttribute('iShape', farS);
  const far = new THREE.InstancedMesh(fg, vehicleMaterial('far', uniforms, shapeTex), farCap);
  far.instanceMatrix.setUsage(THREE.DynamicDrawUsage); far.frustumCulled = false; far.count = 0; far.name = 'vehicles-far';
  const depth = new THREE.MeshDepthMaterial();
  depth.onBeforeCompile = (sh) => {
    sh.uniforms.uShapes = { value: shapeTex };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform highp sampler2D uShapes;\nattribute vec4 i0; attribute vec4 i1; attribute float iShape;`)
      .replace('#include <begin_vertex>', `ivec2 vAt = ivec2(gl_VertexID * 2, int(iShape + 0.5));
  vec4 s0 = texelFetch(uShapes, vAt, 0), s1 = texelFetch(uShapes, vAt + ivec2(1, 0), 0);
  int packN = int(s1.w), vv = (int(s0.w) >> 10) & 255; vec3 vehNor = normalize(vec3(float(packN & 255), float((packN >> 8) & 255), float((packN >> 16) & 255)) / 127.0 - 1.0);
  vec3 transformed = s0.xyz - vehNor * 0.035;
  if (vv != 0 && (vv & int(i1.a + 0.5)) == 0) transformed = vec3(0.0, 0.3, 0.0);`);
  };
  depth.customProgramCacheKey = () => 'vehicle-far-depth';
  far.customDepthMaterial = depth;
  far.castShadow = far.receiveShadow = true;
  far.onBeforeShadow = () => { far.count = ns; }; far.onAfterShadow = () => { far.count = nf; }; // those that cast come first
  group.add(far);

  // ---- close and middle bodies and the close wheels: one batch; the close glass: another
  const NB = BODIES.length, geos = made.geos.map(unpack);
  const makeBatch = (gs, cap, kind, facing = null) => {
    const TW = 96, data = new Float32Array(TW * Math.ceil((cap * 4) / TW) * 4), tex = new THREE.DataTexture(data, TW, data.length / 4 / TW, THREE.RGBAFormat, THREE.FloatType);
    const mesh = new FacedBatch(cap, gs.reduce((a, g) => a + g.attributes.position.count, 0), gs.reduce((a, g) => a + g.index.count, 0), vehicleMaterial(kind, uniforms, tex));
    mesh.name = `vehicles-${kind}`; mesh.frustumCulled = false; mesh.perObjectFrustumCulled = false; mesh.sortObjects = false;
    mesh.useFacing(facing, true); // (the shader moves nothing of the bodies and wheels)
    const ids = gs.map((g) => mesh.addGeometry(g)), tris = gs.map((g) => g.index.count / 3), geoOf = new Int16Array(cap), shown = new Uint8Array(cap);
    for (let i = 0; i < cap; i++) { mesh.addInstance(ids[0]); mesh.setVisibleAt(i, false); }
    let n = 0, prev = 0, tri = 0;
    return {
      mesh, tris,
      begin() { n = 0; tri = 0; },
      put(g, m4) { // returns the offset of the vehicle's texels, -1 when full
        if (n >= cap) return -1;
        const k = n++;
        mesh.setMatrixAt(k, m4);
        if (geoOf[k] !== g) { mesh.setGeometryIdAt(k, ids[g]); geoOf[k] = g; }
        if (!shown[k]) { mesh.setVisibleAt(k, true); shown[k] = 1; }
        tri += tris[g]; return k * 16;
      },
      end() { for (let k = n; k < prev; k++) if (shown[k]) { mesh.setVisibleAt(k, false); shown[k] = 0; } prev = n; if (n) tex.needsUpdate = true; mesh.visible = n > 0; },
      data, get count() { return n; }, get triangles() { return tri; },
    };
  };
  const batch = makeBatch(geos, batchCap, 'batch', made.facing);
  const glass = makeBatch(made.glass.map(unpack), closeCap, 'glass');
  glass.mesh.renderOrder = 1;
  batch.mesh.castShadow = false; batch.mesh.receiveShadow = true; glass.mesh.castShadow = glass.mesh.receiveShadow = false;
  group.add(batch.mesh, glass.mesh);
  group.traverse((o) => { o.userData.shadowSeen = true; });

  const m4 = new THREE.Matrix4(), w4 = new THREE.Matrix4(), l4 = new THREE.Matrix4(), one = { r: 1, g: 1, b: 1 };
  let nf = 0, ns = 0, nc = 0, nm = 0, farTri = 0;
  const v = { x: 0, y: 0, z: 0, h: 0, slope: 0, dip: 0, lean: 0, steer: 0, roll: 0, body: 0, paint: one, band: one, lights: 0, bits: 0, rim: 0, metal: 0, seed: 0, lampX: 0, lampY: 6, lampZ: 0, lamp: 0, cast: 1 };
  const write = (D, o, fade, bits = v.bits) => {
    D[o] = v.paint.r; D[o + 1] = v.paint.g; D[o + 2] = v.paint.b; D[o + 3] = v.lights;
    D[o + 4] = v.band.r; D[o + 5] = v.band.g; D[o + 6] = v.band.b; D[o + 7] = bits;
    D[o + 8] = fade; D[o + 9] = v.rim + (v.metal ? 16 : 0); D[o + 10] = v.roll; D[o + 11] = v.seed;
    D[o + 12] = v.lampX; D[o + 13] = v.lampY; D[o + 14] = v.lampZ; D[o + 15] = v.lamp;
  };
  return {
    group, uniforms, meshes: { batch: batch.mesh, glass: glass.mesh, far }, v,
    begin() { batch.begin(); glass.begin(); nf = ns = nc = nm = 0; farTri = 0; },
    /**
     * Draw the vehicle described by `v` (fill it first; it is reused): place, heading h, slope of the
     * road, dip (nose down, rad), lean (rad), steer (rad), roll (wheel angle), body, colours, lights, bits.
     * close, middle: how much of each level shows (0..1); what is left is the far one.
     */
    put(close, middle) {
      const c = Math.cos(v.h), s = Math.sin(v.h), b = v.body, B = BODIES[b];
      // yaw, then the road's slope and the body's own dip and lean as small shears about the ground
      const p = v.slope;
      m4.set(c, 0, s, v.x, 0, 1, -p, v.y, -s, 0, c, v.z, 0, 0, 0, 1);
      if (nf < farCap) {
        let k = nf++;
        if (v.cast) { // the first one that casts no shadow makes room at the end
          if (k !== ns) { far.instanceMatrix.array.copyWithin(k * 16, ns * 16, ns * 16 + 16); farS.array[k] = farS.array[ns]; for (let q = 0; q < 4; q++) farI[q].array.copyWithin(k * 4, ns * 4, ns * 4 + 4); }
          k = ns++;
        }
        m4.toArray(far.instanceMatrix.array, k * 16); farS.array[k] = b;
        const f = close + middle >= 1 ? 2 : middle > 0 ? -middle : 1; farTri += FV / 3 * (v.cast ? 2 : 1);
        const o = k * 4, A = farI[0].array, Q = farI[1].array, D = farI[2].array;
        A[o] = v.paint.r; A[o + 1] = v.paint.g; A[o + 2] = v.paint.b; A[o + 3] = v.lights; Q[o] = v.band.r; Q[o + 1] = v.band.g; Q[o + 2] = v.band.b; Q[o + 3] = v.bits;
        D[o] = f; D[o + 1] = v.rim + (v.metal ? 16 : 0); D[o + 2] = v.roll; D[o + 3] = v.seed;
        const E = farI[3].array; E[o] = v.lampX; E[o + 1] = v.lampY; E[o + 2] = v.lampZ; E[o + 3] = v.lamp;
      }
      if (close + middle <= 0) return;
      w4.copy(m4);
      l4.set(1, -v.lean, 0, v.lean * 0.35, v.lean, 1, v.dip, 0, 0, -v.dip, 1, v.dip * 0.35, 0, 0, 0, 1);
      m4.multiply(l4);
      if (middle > 0) { const o = batch.put(NB + b, m4); if (o >= 0) { write(batch.data, o, close > 0 ? -close : middle); nm++; } }
      if (close > 0) {
        const o = batch.put(b, m4);
        if (o >= 0) {
          nc++; write(batch.data, o, close);
          const g = glass.put(b, m4); if (g >= 0) write(glass.data, g, close);
          for (let i = 0; i < B.wheels.length; i++) for (let sd = -1; sd < 2; sd += 2) {
            const w = B.wheels[i], st = i === 0 && b !== BODY.articR ? v.steer : 0, k = w.r / 0.335, q = w.w / 0.225, C = Math.cos(st), S = Math.sin(st), a = -v.roll * sd, ca = Math.cos(a), sa = Math.sin(a), e = sd * q;
            // spin about the axle, turn the left wheel round (its outside is -x), steer, place
            l4.set(C * e, S * sd * k * sa, S * sd * k * ca, sd * w.x, 0, k * ca, -k * sa, w.r, -S * e, C * sd * k * sa, C * sd * k * ca, -w.u, 0, 0, 0, 1);
            m4.multiplyMatrices(w4, l4); const j = batch.put(2 * NB + v.rim, m4); if (j >= 0) write(batch.data, j, close);
          }
        }
      }
    },
    end() {
      batch.end(); glass.end(); far.count = nf; far.visible = nf > 0;
      send(far.instanceMatrix, nf); send(farS, nf); for (let k = 0; k < 4; k++) send(farI[k], nf);
    },
    stats: { get close() { return nc; }, get middle() { return nm; }, get far() { return nf; }, get calls() { return (batch.count ? 1 : 0) + (glass.count ? 1 : 0) + (nf ? 2 : 0); }, get triangles() { return batch.triangles + glass.triangles + farTri; } },
    tris: { far: farTris, batch: batch.tris },
  };
}
void LAMP; void ARTIC; void BUS; void turn;

// ---- headlight pools: soft additive light on the road ahead and a red glow behind -------------
export function createPoolMesh(capacity) {
  const pos = [], kind = [];
  const quad = (x0, z0, x1, z1, k) => { pos.push(x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z0, x1, 0, z1, x0, 0, z1); for (let i = 0; i < 6; i++) kind.push(k); };
  quad(-1, -1, 1, 1, 0); // front pool (unit; scaled in the shader)
  quad(-1, -1, 1, 1, 1); // rear glow
  for (const k of [3, 4, 5, 6]) quad(-1, -1, 1, 1, k); // haloes: head lamps left and right, tail lamps left and right (night)
  quad(-1, -1, 1, 1, 2); // the dark under the vehicle, by day and by night
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1));
  const iA = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4); // x, z, heading, brake
  const iB = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4); // half length, half width, metres free ahead, gain of the head lamps
  iA.setUsage(THREE.DynamicDrawUsage); iB.setUsage(THREE.DynamicDrawUsage);
  const iY = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1); // height of the road there
  iY.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('iA', iA); g.setAttribute('iB', iB); g.setAttribute('iY', iY);
  const iC = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 2), 2); // strength of the dark under it, gain of the tail lamps
  const iHead = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3), iTail = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3); // the lamps, from the middle
  iHead.setUsage(THREE.DynamicDrawUsage); iTail.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iHead', iHead); g.setAttribute('iTail', iTail);
  iC.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iC', iC);
  g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uNight: { value: 0 } }]),
    vertexShader: /* glsl */ `
attribute float aKind;
attribute vec4 iA;
attribute vec4 iB;
attribute vec3 iHead; attribute vec3 iTail;
attribute float iY;
uniform float uNight;
varying vec2 vUv;
varying vec3 vCol;
varying vec2 vHalf;
varying float vDark;
varying float vHalo;
attribute vec2 iC;
#include <fog_pars_vertex>
void main() {
  vUv = position.xz;
  float c = cos(iA.z), s = sin(iA.z);
  vec2 fwd = vec2(-s, -c), right = vec2(c, -s);
  vec2 p;
  vDark = 0.0; vHalf = vec2(1.0);
  float lift = 0.17;
  vHalo = 0.0;
  if (aKind > 2.5) { p = iA.xy; vCol = vec3(0.0); } else if (aKind > 1.5) {
    vHalf = vec2(iB.y + 0.12, iB.x + 0.12); lift = 0.035;
    p = iA.xy + right * position.x * vHalf.x - fwd * position.z * vHalf.y;
    vCol = vec3(0.0); vDark = iC.x;
  } else if (aKind < 0.5) {
    // ahead: from the bumper out to ~10 m, widening
    // (no farther than the vehicle ahead: iB.z)
    float far = (0.5 - position.z * 0.5) * clamp(iB.z - 0.2, 0.0, 10.0), along = iB.x + 0.2 + far;
    vUv.y = 1.0 - far * 0.2;
    float across = position.x * (1.3 + 0.09 * far) * iB.y / 0.95;
    p = iA.xy + fwd * along + right * across;
    vCol = vec3(1.0, 0.9, 0.72) * 0.42 * uNight * iB.w;
  } else {
    float along = -iB.x - 0.9 + position.z * 1.1;
    p = iA.xy + fwd * along + right * position.x * iB.y * 1.05;
    vCol = vec3(1.0, 0.08, 0.04) * (0.12 + 0.3 * iA.w) * uNight * iC.y;
  }
  vec4 mvPosition = modelViewMatrix * vec4(p.x, iY + lift, p.y, 1.0);
  gl_Position = aKind < 1.5 && (uNight < 0.02 || iB.w + iC.y <= 0.0) ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mvPosition;
  if (aKind > 2.5) { // faces the camera, stands a little before the lamp, fades when seen from the side
    bool tail = aKind > 4.5; float sd = aKind > 5.5 || (aKind > 3.5 && aKind < 4.5) ? 1.0 : -1.0;
    vec3 l = tail ? iTail : iHead; vec2 dir = tail ? -fwd : fwd, at = iA.xy - fwd * l.z + right * sd * l.x;
    vec3 lamp = vec3(at.x, iY + l.y, at.y), to = cameraPosition - lamp; float dist = length(to);
    float face = dot(normalize(to.xz), dir);
    vec4 mv = viewMatrix * vec4(lamp, 1.0); mv.xy += position.xz * (tail ? 0.26 : 0.45) * (1.0 + dist * 0.012); mv.xyz *= 1.0 - min(0.5, 0.25 / max(dist, 0.5));
    vHalo = 1.0; vCol = tail ? vec3(1.0, 0.05, 0.03) * (0.16 + 0.34 * iA.w) * smoothstep(0.05, 0.6, face) : vec3(1.0, 0.94, 0.82) * 0.62 * smoothstep(0.1, 0.95, face);
    float gain = tail ? iC.y : iB.w; vCol *= uNight * step(0.001, gain) * smoothstep(1.5, 5.0, dist);
    gl_Position = uNight < 0.02 || face < 0.05 || gain <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
    mvPosition = mv;
  } else if (aKind > 1.5) gl_Position.z -= 0.0002 * gl_Position.w / max(1.0, gl_Position.w * 0.05);
  #include <fog_vertex>
}`,
    fragmentShader: /* glsl */ `
varying vec2 vUv;
varying vec3 vCol;
varying vec2 vHalf;
varying float vDark;
varying float vHalo;
#include <fog_pars_fragment>
void main() {
  if (vDark > 0.0) { // soft-edged box: darkest between the wheels
    vec2 q = abs(vUv) * vHalf - (vHalf - vec2(0.36)); float d = length(max(q, 0.0)) / 0.36;
    float a = vDark * (1.0 - smoothstep(0.0, 1.0, d)); if (a < 0.01) discard;
    gl_FragColor = vec4(0.0, 0.0, 0.0, a); return;
  }
  float r2 = dot(vUv, vUv);
  if (r2 >= 1.0) discard;
  float a = (1.0 - r2); a *= a; if (vHalo > 0.5) { float r = sqrt(r2); a = (1.0 - r) * (1.0 - r) * (0.18 + 0.82 * exp(-r * 9.0)); a *= 1.6; }
  float f = 1.0;
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      f = exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      f = 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
    #endif
  #endif
  gl_FragColor = vec4(vCol * a * f, 0.0);
}`,
    fog: true, transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide, // colour is added, alpha darkens
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.name = 'traffic-pools';
  mesh.renderOrder = -1;
  mesh.userData.noShadow = true;
  return { mesh, iA, iB, iY, iC, iHead, iTail, geometry: g, material: mat };
}

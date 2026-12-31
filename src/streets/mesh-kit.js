// A small builder for structures: triangles with a normal, a colour and a FINISH per vertex, sorted
// into grid cells and distance tiers, so that everything made of them is one batch and one draw call.
//
//   const B = new Kit(); B.tier = 'main' | 'mid' | 'close'; B.fin = FIN.concrete; B.col = 0x8a8f86;
//   B.quad(a, b, c, d)          points [x, y, z], counter-clockwise seen from outside
//   B.box(c, h, ax?)            centre, half sizes [along, up, across], unit direction [x, z] of `along`
//   B.beam(p, q, w, h)          a square bar from p to q
//   B.tube(p, q, r, sides)      a round bar
//   B.lathe(x, y, z, prof, n)   a turned shape: prof [[r, y], ...]
//   B.batch()                   -> ChunkedBatch
//   B.shade = (p) => 0..1       darkens what is built while it is set (under a deck)
//   B.lift = (x, z) => y        heights are counted from there while it is set: B.lift = landY (src/land.js) for what stands
//                               on the low ground. B.drape = true: flat pieces are cut along its folds as well (paint)
//   a fourth number in a point  added to the finish there: metres from the middle of the track / 10 (FIN.bed), of the rail / 0.2 (FIN.rail)
//
// Finishes are flat colour plus a pattern worked out in the fragment shader from the world position
// (no textures): grain, joints, courses, planks, rust. They fade out with distance.

import * as THREE from 'three';
import { LAWN_GLSL } from '../street-surface.js';
import { ChunkedBatch } from '../chunks.js';
import { lookUniforms, skyUniforms } from '../look.js';
import { STONE_GLSL, TRACK, trackFenceMaterial } from '../transit-surface.js';
import { CAUSTIC_GLSL, WATER_LOW, WATER_HIGH, WATER_PART, bankUniforms } from './water-light.js';
import { landY, sinkPoly } from '../land.js';
import { snowy } from '../snow.js';

export const FIN = { plain: 0, concrete: 1, asphalt: 2, steel: 3, wood: 4, stone: 5, grass: 6, ballast: 7, mesh: 8, lamp: 9, bars: 10, lattice: 11, picket: 12, crushed: 13, bed: 14, rail: 15 };
/** What one sees through goes into a batch of its own (nets()), where a pixel gets the share the wires have of it. By finish: how it is woven. */
const NETS = { [FIN.mesh]: { pitch: 0, bar: 0 }, [FIN.bars]: { pitch: 0.13, bar: 0.025 }, [FIN.lattice]: { pitch: 0, bar: 0.03, mesh: 0.3 }, [FIN.picket]: { pitch: 0.09, bar: 0.045, deep: 0.3 } }, NET_KINDS = Object.keys(NETS);
// (main: only the river bridge is big enough to be seen from everywhere; rails, walls and barriers along the parkway go earlier)
const BIG = { x: [-340, -180], z: [-420, -130] }, SMALL_FAR = 650;
export const TIERS = { main: { far: 1500, cell: 100 }, mid: { far: 200, cell: 60 }, close: { far: 55, cell: 30 } };

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export class Kit {
  constructor() { this.cells = new Map(); this.woven = new Map(); this.tier = 'main'; this.fin = FIN.plain; this.col = 0xffffff; this._c = new THREE.Color(); this._hex = -1; this._rgb = [1, 1, 1]; this.shade = null; this.lift = null; this.drape = false; }
  rgb() { if (this._hex !== this.col) { this._hex = this.col; this._c.setHex(this.col); this._rgb = [this._c.r, this._c.g, this._c.b]; } return this._rgb; }
  bucket(x, z) { // deep: what lies in a hole of the ground. The hole is open at any distance, and so its floor and walls are drawn at any
    const deep = this.deep && this.tier === 'main', c = TIERS[this.tier].cell, k = `${deep ? 'deep' : this.tier}|${Math.floor(x / c)}|${Math.floor(z / c)}`;
    let b = this.cells.get(k);
    if (!b) this.cells.set(k, (b = { tier: this.tier, deep, pos: [], nor: [], col: [], fin: [] }));
    return b;
  }
  tri(a, b, c, n = null) {
    if (this.drape) { for (const p of sinkPoly([a, b, c])) for (let k = 1; k + 1 < p.length; k++) this.put(p[0], p[k], p[k + 1], n); return; }
    if (this.lift) { const l = this.lift, up = (p) => { const y = l(p[0], p[2]); return y ? [p[0], p[1] + y, p[2], p[3]] : p; }; a = up(a); b = up(b); c = up(c); }
    this.put(a, b, c, n);
  }
  put(a, b, c, n) {
    const N = n ?? unit(cross(sub(b, a), sub(c, a))), o = this.bucket((a[0] + b[0] + c[0]) / 3, (a[2] + b[2] + c[2]) / 3), k = this.rgb();
    // (the finish's fraction: a point's fourth number, else how far the ground there lies under the avenue; crushed stone and rails keep it free)
    for (const p of [a, b, c]) { const d = this.shade ? this.shade(p) : 1; o.pos.push(p[0], p[1], p[2]); o.nor.push(N[0], N[1], N[2]); o.col.push(k[0] * d, k[1] * d, k[2] * d); o.fin.push(this.fin + (p[3] ?? (this.fin >= FIN.crushed ? 0 : Math.min(0.45, -landY(p[0], p[2]) / 10)))); }
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  /** A quad seen from both sides; a and b its foot. Of a see-through finish it goes to nets(). */
  sheet(a, b, c, d) {
    if (this.lift && NET_KINDS.includes(String(this.fin))) { const up = (p) => [p[0], p[1] + this.lift(p[0], p[2]), p[2]]; a = up(a); b = up(b); c = up(c); d = up(d); }
    const kind = NET_KINDS.indexOf(String(this.fin)); if (kind < 0) { this.quad(a, b, c, d); this.quad(d, c, b, a); return; }
    const s = TIERS.mid.cell, k = `${Math.floor((a[0] + b[0]) / 2 / s)}|${Math.floor((a[2] + b[2]) / 2 / s)}`; let o = this.woven.get(k); if (!o) this.woven.set(k, (o = { pos: [], nor: [], col: [], trk: [] }));
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, tx = (b[0] - a[0]) / l, tz = (b[2] - a[2]) / l, rgb = this.rgb(), foot = (p) => (p === a || p === d ? a : b)[1];
    for (const p of [a, b, c, a, c, d]) { const g = this.shade ? this.shade(p) : 1; o.pos.push(p[0], p[1], p[2]); o.nor.push(-tz, 0, tx); o.col.push(rgb[0] * g, rgb[1] * g, rgb[2] * g, 1); o.trk.push(p[0] * tx + p[2] * tz, p[1] - foot(p), TRACK.fence + kind); }
  }
  poly(pts, y, up = true) { // a convex ring [x, z, ...] at one height
    for (let i = 1; i + 1 < pts.length / 2; i++) {
      const a = [pts[0], y, pts[1]], b = [pts[i * 2], y, pts[i * 2 + 1]], c = [pts[i * 2 + 2], y, pts[i * 2 + 3]];
      const ccw = cross(sub(b, a), sub(c, a))[1] > 0; if (ccw === up) this.tri(a, b, c); else this.tri(a, c, b);
    }
  }
  /** skip: letters of faces to leave out: t top, b bottom, f front (+along), k back, l, r. */
  box(c, h, ax = [1, 0], skip = '') {
    const [X, Y, Z] = c, [l, u, w] = h, [dx, dz] = ax, nx = -dz, nz = dx;
    const p = (i, j, k) => [X + dx * l * i + nx * w * k, Y + u * j, Z + dz * l * i + nz * w * k];
    if (!skip.includes('t')) this.quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1));
    if (!skip.includes('b')) this.quad(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1));
    if (!skip.includes('r')) this.quad(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1));
    if (!skip.includes('l')) this.quad(p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1));
    if (!skip.includes('f')) this.quad(p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1));
    if (!skip.includes('k')) this.quad(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1));
  }
  /** A bar from p to q, w across and h high (in its own frame), without end faces unless asked. */
  beam(p, q, w, h, ends = false) {
    const d = unit(sub(q, p)), s = Math.abs(d[1]) > 0.98 ? [1, 0, 0] : unit(cross(d, [0, 1, 0])), u = cross(s, d);
    const at = (b, i, j) => [b[0] + s[0] * w * 0.5 * i + u[0] * h * 0.5 * j, b[1] + s[1] * w * 0.5 * i + u[1] * h * 0.5 * j, b[2] + s[2] * w * 0.5 * i + u[2] * h * 0.5 * j];
    const R = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
    for (let k = 0; k < 4; k++) { const [a, b] = R[k], [c, e] = R[(k + 1) % 4]; this.quad(at(p, a, b), at(q, a, b), at(q, c, e), at(p, c, e)); }
    if (ends) { this.quad(at(q, 1, -1), at(q, -1, -1), at(q, -1, 1), at(q, 1, 1)); this.quad(at(p, -1, -1), at(p, 1, -1), at(p, 1, 1), at(p, -1, 1)); }
  }
  tube(p, q, r, n = 6, r2 = r) {
    const d = unit(sub(q, p)), s = Math.abs(d[1]) > 0.9 ? unit(cross(d, [1, 0, 0])) : unit(cross(d, [0, 1, 0])), u = cross(s, d);
    const at = (b, i, R) => { const a = (i / n) * Math.PI * 2, c = Math.cos(a) * R, e = Math.sin(a) * R; return [b[0] + s[0] * c + u[0] * e, b[1] + s[1] * c + u[1] * e, b[2] + s[2] * c + u[2] * e]; };
    for (let i = 0; i < n; i++) this.quad(at(p, i, r), at(q, i, r2), at(q, i + 1, r2), at(p, i + 1, r));
  }
  lathe(x, y, z, prof, n = 8) {
    const at = (k, i) => { const a = (i / n) * Math.PI * 2; return [x + Math.cos(a) * prof[k][0], y + prof[k][1], z + Math.sin(a) * prof[k][0]]; };
    for (let k = 0; k + 1 < prof.length; k++) for (let i = 0; i < n; i++) {
      const a = at(k, i), b = at(k, i + 1), c = at(k + 1, i + 1), d = at(k + 1, i);
      if (prof[k][0] > 0) this.tri(a, c, b); if (prof[k + 1][0] > 0) this.tri(a, d, c);
    }
  }
  get triangles() { let n = 0; for (const m of [this.cells, this.woven]) for (const c of m.values()) n += c.pos.length / 9; return n; }
  stats() { const o = {}; for (const c of this.cells.values()) o[c.tier] = (o[c.tier] ?? 0) + c.pos.length / 9; return o; }
  /** Everything in one geometry (for a thing that moves). */
  geometry() {
    const g = new THREE.BufferGeometry(), all = [...this.cells.values()], put = (n, k, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(all.flatMap((c) => c[k]), s));
    put('position', 'pos', 3); put('normal', 'nor', 3); put('color', 'col', 3); put('aFin', 'fin', 1);
    return g;
  }
  batch(name = 'river-structures') {
    const parts = [];
    for (const c of this.cells.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(c.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(c.nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(c.col, 3));
      g.setAttribute('aFin', new THREE.Float32BufferAttribute(c.fin, 1));
      parts.push({ geometry: g, kind: `river-${c.tier}`, far: c.deep ? Infinity : c.tier === 'main' && !(c.pos[0] > BIG.x[0] && c.pos[0] < BIG.x[1] && c.pos[2] > BIG.z[0] && c.pos[2] < BIG.z[1]) ? SMALL_FAR : TIERS[c.tier].far });
    }
    this.cells.clear();
    return batchLook(new ChunkedBatch(parts, snowy(structureMaterial(), 'bridges'), name, { facing: true, small: true, weld: true }));
  }
  /** The see-through fences and railings: one more draw call where any is near. They throw no shadow (a sheet would throw a solid one). */
  nets(name = 'river-nets') {
    const parts = [...this.woven.values()].map((c) => {
      const g = new THREE.BufferGeometry(), put = (n, a, size) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, size));
      put('position', c.pos, 3); put('normal', c.nor, 3); put('color', c.col, 4); put('aTrack', c.trk, 3);
      return { geometry: g, kind: 'river-mid', far: TIERS.mid.far, noShadow: true };
    });
    this.woven.clear(); if (!parts.length) return null;
    return netsLook(new ChunkedBatch(parts, netsMaterial(), name, { small: true }));
  }
}
/** Takes everything and draws nothing: for who only needs what the building of a thing works out besides. */
export class MuteKit extends Kit { tri() {} quad() {} sheet() {} poly() {} box() {} beam() {} tube() {} lathe() {} }

export const batchLook = (b) => { b.castShadow = true; b.receiveShadow = true; return b; };
export const netsLook = (b) => { b.castShadow = false; b.receiveShadow = true; b.renderOrder = 7; return b; }; // (after the lamps' pools of light, as the trolley line's)
export const netsMaterial = () => trackFenceMaterial(Object.values(NETS));

/** MeshLambert with the finishes. uNight lights the lamp lenses (FIN.lamp). */
export function structureMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.userData.uniforms = { uNight: { value: 0 } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, m.userData.uniforms, bankUniforms, { lookGrain: lookUniforms.lookGrain, lookMarks: lookUniforms.lookMarks, skySun: skyUniforms.skySun, skySunC: skyUniforms.skySunC, skySunVis: skyUniforms.skySunVis });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFin;\nvarying float vFin;\nvarying vec3 vWp;\nvarying vec3 vWn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFin = aFin; vWp = position; vWn = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying float vFin;
varying vec3 vWp;
varying vec3 vWn;
uniform float uNight, uWaterT, skySunVis;
uniform vec3 skySun, skySunC;
uniform sampler2D lookMarks;
${CAUSTIC_GLSL}
${STONE_GLSL}
vec2 rbTilt = vec2(0.0);
float rbHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float rbNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(rbHash(i), rbHash(i + vec2(1, 0)), f.x), mix(rbHash(i + vec2(0, 1)), rbHash(i + vec2(1, 1)), f.x), f.y); }
// a joint every 1.0 in v, w wide, softened to the pixel
float rbLine(float v, float w) { float d = abs(fract(v - 0.5) - 0.5), a = fwidth(v); return (1.0 - smoothstep(w, w + a * 1.2, d)) * clamp(1.0 - a * 1.6, 0.0, 1.0); }`)
      .replace('#include <lights_lambert_pars_fragment>', `#include <lights_lambert_pars_fragment>\nuniform sampler2D lookGrain;\n${LAWN_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 n = abs(vWn);
  bool flatTop = n.y > 0.7;
  // u along the face, v up it
  vec2 q = flatTop ? vWp.xz : vec2(n.x > n.z ? vWp.z : vWp.x, vWp.y);
  vec2 wx = dFdx(vWp.xz), wz = dFdy(vWp.xz);
  float px = max(length(fwidth(q)), 1e-4), nearF = clamp(1.2 - px * 14.0, 0.0, 1.0), midF = clamp(1.3 - px * 2.2, 0.0, 1.0);
  float f = floor(vFin + 0.5), k = 1.0, up = vWp.y + (vFin - f) * 10.0; // up: above the ground there, which vFin's fraction tells
  if (f == 1.0) { // concrete: board marks, stains running down, damp foot
    k += (rbNoise(q * 38.0) - 0.5) * 0.13 * nearF + (rbNoise(q * 1.7) - 0.5) * 0.12 * midF;
    if (!flatTop) { float s = rbNoise(vec2(q.x * 2.6, q.y * 0.22)); k -= smoothstep(0.62, 0.95, s) * 0.16 * midF; k -= smoothstep(0.7, 0.0, up) * 0.14 * (0.6 + 0.4 * rbNoise(q * 3.0)); k -= rbLine(q.y / 1.22, 0.008) * 0.12; }
  } else if (f == 2.0) { // asphalt
    k += (rbNoise(q * 95.0) - 0.5) * 0.30 * nearF + (rbNoise(q * 11.0) - 0.5) * 0.08 * midF + (rbNoise(q * 0.45) - 0.5) * 0.10;
  } else if (f == 3.0) { // painted steel: dirt, rust that creeps out of the seams
    k += (rbNoise(q * 6.0) - 0.5) * 0.10 * midF;
    float r = rbNoise(q * 1.3 + 7.0) * 0.6 + rbNoise(q * 7.0) * 0.4;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.075, 0.035), smoothstep(0.66, 0.86, r) * 0.55 * midF);
  } else if (f == 4.0) { // timber: grain along the longer way
    k += (rbNoise(vec2(q.x * 4.0, q.y * 60.0)) - 0.5) * 0.18 * nearF + (rbNoise(q * 1.1) - 0.5) * 0.16;
  } else if (f == 5.0) { // cut stone in courses, 0.6 m high, blocks 1.2 m, broken joints
    float row = floor(q.y / 0.6), c = q.x / 1.2 + 0.5 * mod(row, 2.0);
    float id = rbHash(vec2(floor(c), row));
    k += (id - 0.5) * 0.16 * midF + (rbNoise(q * 24.0) - 0.5) * 0.12 * nearF;
    if (!flatTop) { k -= max(rbLine(q.y / 0.6, 0.014), rbLine(c, 0.007)) * 0.30; k -= smoothstep(0.62, 0.95, rbNoise(vec2(q.x * 1.8, q.y * 0.2))) * 0.18 * midF; k -= smoothstep(0.5, -0.9, up) * 0.22; }
  } else if (f == 6.0) { // grass
    if (flatTop) { diffuseColor.rgb = lawnAt(diffuseColor.rgb, vWp.xz, wx, wz, rbTilt); rbTilt = -rbTilt; } // mown, as on the flat ground beside it
    else k += (rbNoise(q * 42.0) - 0.5) * 0.34 * nearF + (rbNoise(q * 0.8) - 0.5) * 0.18;
  } else if (f == 7.0) { // ballast and rip-rap
    float s = rbNoise(q * 17.0) * 0.6 + rbNoise(q * 41.0) * 0.4; k += (s - 0.5) * 0.75 * nearF + (rbNoise(q * 2.0) - 0.5) * 0.15;
  }
  else if (f == 13.0 || f == 14.0) { // crushed stone; the bed of a track, trodden and oily between the rails
    diffuseColor.rgb = tballast(diffuseColor.rgb, vWp.xz, dFdx(vWp.xz), dFdy(vWp.xz), rbTilt);
    if (f == 14.0) diffuseColor.rgb = ttrodden(diffuseColor.rgb, vWp.x + vWp.z, (vFin - 14.0) * 10.0);
  } else if (f == 15.0) { // rails: a bright band on the head, rust below
    if (flatTop) diffuseColor.rgb = trailtop(diffuseColor.rgb, vWp.x + vWp.z, (vFin - 15.0) * 0.2, px);
    else { float a = tnoise(q * 5.0); k *= 0.72 + 0.5 * mix(0.5, tnoise(q * vec2(38.0, 90.0)), tsee(0.02, px)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.115, 0.065), 0.25 + 0.3 * a); }
  }
  diffuseColor.rgb *= clamp(k, 0.25, 1.6);
}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (dot(rbTilt, rbTilt) > 0.0) normal = normalize(normal + (viewMatrix * vec4(rbTilt.x, 0.0, rbTilt.y, 0.0)).xyz);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (vFin > 8.5 && vFin < 9.5) totalEmissiveRadiance += diffuseColor.rgb * (uNight * 1.6);
float hW = vWp.y - (vWp.z < ${WATER_PART.toFixed(1)} ? ${WATER_LOW.toFixed(2)} : ${WATER_HIGH.toFixed(2)});
// (under a deck: where the ray comes from; on a wall: along it and up it, or a low sun would squeeze the net into lines)
vec2 qW = (vWn.y < -0.4 ? vWp.xz + skySun.xz / max(skySun.y, 0.25) * hW : vec2(dot(vWp.xz, normalize(vec2(-vWn.z, vWn.x) + 1e-5)), hW * 0.62)) * 0.36; // (one scale at every height: the places are hundreds of metres from the origin)
float softW = causticLod(qW);
if (skySunVis > 0.0 && vWn.y < 0.4 && vWp.y < 9.0) { // sunlight thrown up by the ripples: on the undersides of bridges and on walls that stand in the water
  float over = bankAt(vWp.xz + vWn.xz * 2.5);
  if (over > 0.05) {
    float high = smoothstep(0.05, 0.35, skySun.y);
    totalEmissiveRadiance += diffuseColor.rgb * skySunC * (caustic(lookMarks, qW, uWaterT, max(softW, 0.35 * hW)) * high * skySunVis * smoothstep(0.0, 2.0, over) * exp(-0.18 * max(hW, 0.0)) * (vWn.y < -0.4 ? 0.62 : 0.26));
  }
}`);
  };
  m.customProgramCacheKey = () => 'river-structures';
  return m;
}

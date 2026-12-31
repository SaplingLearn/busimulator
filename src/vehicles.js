// The vehicles as drawn. The shapes come from src/vehicle-bodies.js (cars, vans, pickups) and
// src/vehicle-big.js (buses, trucks); this file packs them, shades them and puts them on the street.
// Every body is a model of an invented maker (src/car-models.js), with its name, emblem and a plate of its own at its ends
// (src/car-badges.js). No real maker, badge or plate; displays and permit cards are blank.
//
// Three levels: CLOSE (nearest few, to about 12 m), MIDDLE (to a share of the quality preset's
// detail distance) and FAR. Two neighbouring levels are both drawn over a short stretch, each
// leaving out the pixels the other keeps (a dither), so that nobody sees one replace the other.
//
//   BODIES                    every body: { name, type (traffic-sim TYPES), share, len, wid, hei, rims, axles, ... }
//   pickBody(type, id)        a stable body for a type and an id;  vehicleBits(body, id): its extras
//   createVehicles(shapes)  { group, begin(), put(...), end(), ... }: the meshes and their per-frame lists
//     vehicles-batch   BatchedMesh, one multi-draw call: close and middle bodies, close wheels, what some carry (src/car-extras.js)
//     vehicles-glass   BatchedMesh: the clear glass of the close ones
//     vehicles-far     InstancedMesh, one draw call for ALL kinds: the vertex shader reads the body's
//                      points from a small texture. It also casts everybody's shadow (its own pass
//                      draws the nearer vehicles too), so the detailed bodies cost nothing there.
//   createPoolMesh(capacity)  light on the road ahead and behind at night, and the dark under each vehicle
//
// Model frame: front toward -z, right +x, ground at y = 0, centred on the footprint.
// The shading is in src/vehicle-paint.js. Per vertex: position, normal (int16), aCol (square root of the colour, ambient
// occlusion; some classes keep other numbers there), aMat (surface class CLS, paint code + 4 x panel, lamp code LAMP +
// 16 x PARTS, variant bits VAR). Per vehicle four texels:
//   paint rgb, lights (LIGHT bits) | band rgb, bits (VAR, from 256 on LOOK) | fade, wheel pattern + 16 metallic + 128 x plate, roll, seed |
//   where the street lamps about it pull from (world), how strongly
// fade: 1 whole; 0..1 only the pixels whose dither is below it; -1..0 only those above; 2 shadow only.
import * as THREE from 'three';
import { FacedBatch } from './faced-batch.js';
import { groupsOf, orderTriangles, packFacing } from './facing.js';
import { TYPES, ARTIC, BUS } from './traffic-sim.js';
import { CARS, car, CLS, LAMP, VAR, MATS, WHEEL_TILT } from './vehicle-bodies.js';
import { BIG } from './vehicle-big.js';
import { lathe, flat, circle, box, triangles, turn, grid } from './vehicle-kit.js';
import { vehicleMaterial } from './vehicle-paint.js';
import { send } from './send.js';
import { VARIANTS, SHAPE, variantOf, lookOf, markOf, plateOf, colourOf, mixColours, setBodies, railsOf, blackOf } from './car-models.js';
import { badge, badgeSheet } from './car-badges.js';
import { EXTRAS, extraOf, anchorsOf } from './car-extras.js';
import { tilted } from './vehicle-tilt.js';

export { VAR, plateOf, WHEEL_TILT };
/** How far the driver turns the steering wheel for so much of the front wheels, rad: much for little, or one would not see it at speed; the hands never cross. */
export const wheelTurn = (steer) => Math.sign(steer) * 1.5 * (Math.abs(steer) / 0.75) ** 0.65;
export const LIGHT = { on: 1, brake: 2, left: 4, right: 8, cabin: 16, reverse: 32, drl: 64, mine: 128 }; // mine: the player's, its steering wheel turns (uWheel)

const carBody = (name, s) => ({ name, type: s.type, share: s.share, len: s.len, wid: s.wid, hei: s.hei, rims: s.rim ?? [0, 1, 2, 3], paints: null, build: (L) => badge(car(s, L), name, L) });
export const BODIES = [
  ...Object.entries(CARS).map(([name, s]) => carBody(name, { ...s, ...SHAPE[name] })),
  ...Object.entries(BIG).map(([name, s]) => ({ name, rims: null, paints: s.paints?.map((h) => new THREE.Color(h)) ?? null, ...s, paints0: s.paints, build: (L) => badge(s.build(L), name, L) })),
  ...Object.entries(VARIANTS).map(([name, { of, share, ...own }]) => carBody(name, { ...CARS[of], ...own, share: share * 0 })), // (their share is of body `of`)
];
setBodies(BODIES.map((b) => b.name));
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
  for (let i = 0; i < l.length; i++) { r -= BODIES[l[i]].share; if (r <= 0) return BODY[variantOf(BODIES[l[i]].name, id)]; }
  return l[0];
}
/** The bodies of a type and how many of a hundred are each. */
export const sharesOf = (type) => OF_TYPE[type].flatMap((k) => { const { name, share } = BODIES[k], v = Object.keys(VARIANTS).filter((n) => VARIANTS[n].of === name), own = v.reduce((a, n) => a - VARIANTS[n].share, 1); return share ? [[name, share * own], ...v.map((n) => [n, share * VARIANTS[n].share])] : []; });
mixColours([0, 1, 2, 3].map(sharesOf));
/** Its colour in PAINT, by model; `given` for what comes as it was painted (work vans, trucks, buses). */
export const paintOf = (body, id, given) => { const c = colourOf(BODIES[body].name, id); return c < 0 ? given : c; };
/**
 * The extras of a vehicle (VAR bits, and those of LOOK in src/car-models.js). Shares are ESTIMATES: rails on 45 % of SUVs and wagons (by model), a blank
 * ride-hail card on 8 % of cars, a roof box on 7 % of the tall ones, a black roof on 12 %, a rack with ladders on 40 % of vans, a load or
 * a tool chest in half the pickups, a snow brush on one back seat in four, a child's seat in one of six.
 */
export function vehicleBits(body, id, parked) {
  const { type: t, name } = BODIES[body]; let b = (parked ? 0 : VAR.driver) | lookOf(name, id);
  if (t === 2 || name === 'wagon') b |= chance(id, 2) < (railsOf(name) ?? 0.45) ? VAR.rails : 0;
  if (t <= 2 && chance(id, 3) < (parked ? 0.03 : 0.08)) b |= VAR.permit;
  if ((t === 1 || t === 2) && chance(id, 4) < blackOf(name)) b |= VAR.blackRoof;
  if (t === 2 && chance(id, 22) < 0.07 && !markOf(b)) b |= VAR.rails | VAR.cargo; // a box on the roof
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
  // tyre: bead, bulging wall, shoulder, tread (its blocks and the ribs of the wall: src/vehicle-paint.js)
  f.push(...lathe([[rr, x - 0.012], [rr + 0.012, x + 0.002, true], [lerpN(rr, R, 0.5), x + 0.008, true], [R - 0.013, x - 0.006, true], [R, x - 0.032], [R, -x + 0.032], [R - 0.016, -x]], 0, 0, N, M.tyre));
  const face = p === 4 || p === 2 ? M.gloss : p === 5 ? M.steel : p === 7 ? { ...M.steel, c: [0.09, 0.09, 0.095] } : M.satin, deep = truck ? 0.05 : 0.075;
  // rim: lip, barrel, disc and drum behind
  f.push(...lathe([[rr - 0.016, x - 0.008], [rr + 0.002, x - 0.006], [rr + 0.002, x - 0.014]], 0, 0, N, p === 2 ? M.satin : face));
  f.push(...grid([0, 1].map((k) => Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * 2 * Math.PI; return [x - 0.008 - k * (deep + 0.05), (rr - 0.016 - k * 0.012) * Math.sin(a), (rr - 0.016 - k * 0.012) * Math.cos(a)]; })), M.steel, (a) => [0, -a[1], -a[2]]));
  const disc = (r, xx, m) => flat(circle(0, 0, r, 20).map(([z, y]) => [xx, y, z]).reverse(), m, [1, 0, 0]);
  if (p < 7) {
    f.push(...disc(rr - 0.014, x - deep - 0.045, M.brakeDisc)); // brake disc and caliper: src/vehicle-paint.js
    // the spokes, cast: a rounded back, waisted, flaring into the rim, dished toward the hub
    const n = [5, 10, 5, 7, 5, 6, 6][p], half = [0.13, 0.055, 0.065, 0.09, 0.2, 0.13, 0.17][p], split = p === 2;
    for (let k = 0; k < n; k++) for (const s of split ? [-1, 1] : [0]) {
      const rows = [[0.17, 1.25, -0.036, 0], [0.5, 0.82, -0.03, 0.07], [0.8, p === 4 ? 1.5 : 0.92, -0.02, 0.12], [0.955, p === 4 ? 2.1 : 1.35, -0.013, 0.14]].map(([q, wide, dx, lean]) => {
        const a = (k / n) * 2 * Math.PI, C = Math.cos(a), S = Math.sin(a), r = rr * q, h = rr * half * wide, mid = s * rr * (0.09 + lean);
        return [[-1.2, -0.024], [-0.86, 0], [0, 0.005], [0.86, 0], [1.2, -0.024]].map(([t, up]) => [x + dx + up, r * S + (mid + t * h) * C, r * C - (mid + t * h) * S, 9, 9, C, -S, mid]);
      });
      f.push(...grid(rows, face, (a, b) => { const y = (a[1] + b[1]) / 2, z = (a[2] + b[2]) / 2, t = y * a[5] + z * a[6] - (a[7] + b[7]) / 2; return [0.012 + (a[0] + b[0]) / 2 - x + 0.036, t * a[5], t * a[6]]; }));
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
    const tyre = L === 1 ? grid([0, 1].map((k) => Array.from({ length: n + 1 }, (_, i) => { const a = 0.2 + (i / n) * 2 * Math.PI; return [x - s * k * (w.w - 0.02), w.r + w.r * Math.sin(a), -w.u + w.r * Math.cos(a)]; })), M.rubberM, (a, b) => [0, (a[1] + b[1]) / 2 - w.r, (a[2] + b[2]) / 2 + w.u]) : [];
    f.push(...tyre);
    const order = (v) => (s > 0 ? v.reverse() : v);
    if (L === 1) f.push(...flat(order(ring(w.r)), M.rubberM, [s, 0, 0]));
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
/** Faces to an indexed geometry with small vertex attributes (equal vertices shared). */
export function pack(faces) {
  const pos = [], nor = [], col = [], mat = [], idx = [], seen = new Map(), I = (x) => Math.round(Math.max(-1, Math.min(1, x)) * 32767), B = (x) => Math.round(Math.max(0, Math.min(1, x)) * 255);
  for (const f of faces) {
    const m = f.m, c = m.c.map((x) => B(Math.sqrt(x))), ao = B(m.ao), id = f.v.map((v) => {
      const cc = m.disc || m.seam ? [B(v[8] * 0.5 + 0.5), m.disc ? B(v[9] * 0.5 + 0.5) : B(m.grey), m.disc ? 0 : B(m.shine)] : m.patch ? [B(v[8]), B(v[9]), B(m.kind)] : m.asIs ? m.asIs.map(B) : c;
      const k = `${Math.round(v[0] * 4000)},${Math.round(v[1] * 4000)},${Math.round(v[2] * 4000)},${Math.round(v[3] * 60)},${Math.round(v[4] * 60)},${Math.round(v[5] * 60)},${cc},${m.cls},${m.paint},${m.panel ?? 0},${m.lamp},${m.part ?? 0},${m.var},${ao}`;
      let i = seen.get(k);
      if (i === undefined) { i = pos.length / 3; seen.set(k, i); pos.push(v[0], v[1], v[2]); nor.push(I(v[3]), I(v[4]), I(v[5])); col.push(...cc, ao); mat.push(m.cls, m.paint + 4 * (m.panel ?? 0), m.lamp + 16 * (m.part ?? 0), m.var); }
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

// ---- the meshes ---------------------------------------------------------------------------------
/**
 * All the bodies' vertices, as plain data (src/baked.js 'vehicles'): cutting and rounding them takes seconds.
 * @returns {{ bodies: { lamps, wheels, rims, at }[], shapes: Float32Array, FV: number, farTris: number[], geos: object[], glass: object[], facing: object }}
 */
export function vehicleShapes({ farMost = 196 } = {}) {
  const built = BODIES.map((b) => [0, 1, 2].map((L) => b.build(L)));
  // where the lamps are, for their haloes: mean height of the lit faces of the middle model
  const lampAt = (faces, lamp, z0) => { let x = 0, y = 0, z = 0, n = 0; for (const f of faces) if (f.m.lamp === lamp) for (const v of f.v) { x += Math.abs(v[0]); y += v[1]; z += v[2]; n++; } return n ? [x / n, y / n, z / n] : [0.6, 0.8, z0]; };
  const bodies = BODIES.map((b, k) => { const f = built[k][1].faces; return {
    lamps: [lampAt(f, LAMP.head, -b.len / 2), lampAt(f, LAMP.tail, b.len / 2)], // [head, tail]: [x, y, z]
    wheels: built[k][0].wheels.map(({ x, r, u, w }) => ({ x, r, u, w })), rims: [...(b.rims ?? built[k][0].S.rim)], at: anchorsOf(built[k][0], b), cab: built[k][0].cab ?? null,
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
  // close and middle bodies, the close wheels, what some cars carry; the close glass
  const NB = BODIES.length, geos = [], plain = (g) => ({ index: g.index.array, attributes: Object.fromEntries(Object.entries(g.attributes).map(([k, a]) => [k, { array: a.array, itemSize: a.itemSize, normalized: a.normalized }])) });
  for (let L = 0; L < 2; L++) for (let b = 0; b < NB; b++) geos.push(plain(pack(L ? [...built[b][1].faces, ...flatWheels(built[b][1].wheels, 1)] : heal(built[b][0].faces))));
  for (let p = 0; p < RIMS; p++) geos.push(plain(pack(buildWheel(p))));
  for (const e of EXTRAS) geos.push(plain(pack(e.faces())));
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
  const uniforms = { uNight: { value: 0 }, uBlink: { value: 0 }, uWheel: { value: new THREE.Vector4() }, uDoor: { value: new THREE.Vector4() }, uDash: { value: new THREE.Vector4() }, uDial: { value: 0 }, uJet: { value: new THREE.Vector2() } }, group = new THREE.Group();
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
  far.material.shadowSide = THREE.DoubleSide; // the shape has no underside: from its back faces alone the sun shone through under every car, and it seemed to hover
  far.onBeforeShadow = () => { far.count = ns; }; far.onAfterShadow = () => { far.count = nf; }; // those that cast come first
  group.add(far);

  // ---- close and middle bodies and the close wheels: one batch; the close glass: another
  const NB = BODIES.length, geos = made.geos.map(unpack);
  const makeBatch = (gs, cap, kind, facing = null) => {
    const TW = 96, data = new Float32Array(TW * Math.ceil((cap * 4) / TW) * 4), tex = new THREE.DataTexture(data, TW, data.length / 4 / TW, THREE.RGBAFormat, THREE.FloatType);
    const mesh = new FacedBatch(cap, gs.reduce((a, g) => a + g.attributes.position.count, 0), gs.reduce((a, g) => a + g.index.count, 0), vehicleMaterial(kind, uniforms, tex, kind === 'batch' ? badgeSheet() : null));
    mesh.name = `vehicles-${kind}`; mesh.frustumCulled = false; mesh.perObjectFrustumCulled = false; mesh.sortObjects = false;
    mesh.useFacing(facing, true); const whole = mesh.whole = new Uint8Array(cap); // (the shader moves nothing of the bodies and wheels but parts of the player's car)
    const ids = gs.map((g) => mesh.addGeometry(g)), tris = gs.map((g) => g.index.count / 3), geoOf = new Int16Array(cap), shown = new Uint8Array(cap);
    for (let i = 0; i < cap; i++) { mesh.addInstance(ids[0]); mesh.setVisibleAt(i, false); }
    let n = 0, prev = 0, tri = 0;
    return {
      mesh, tris,
      begin() { n = 0; tri = 0; },
      put(g, m4) { // returns the offset of the vehicle's texels, -1 when full
        if (n >= cap) return -1;
        const k = n++; whole[k] = v.lights & LIGHT.mine ? 1 : 0;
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

  const m4 = new THREE.Matrix4(), w4 = new THREE.Matrix4(), l4 = new THREE.Matrix4(), f4 = new THREE.Matrix4(), one = { r: 1, g: 1, b: 1 };
  let nf = 0, ns = 0, nc = 0, nm = 0, farTri = 0;
  const v = { x: 0, y: 0, z: 0, h: 0, slope: 0, dip: 0, lean: 0, steer: 0, roll: 0, body: 0, paint: one, band: one, lights: 0, bits: 0, rim: 0, metal: 0, plate: 0, seed: 0, lampX: 0, lampY: 6, lampZ: 0, lamp: 0, cast: 1, pitch: 0, bank: 0, fold: 0 }; // (the last three: the car that flies, src/flying-car.js)
  const write = (D, o, fade, bits = v.bits) => {
    D[o] = v.paint.r; D[o + 1] = v.paint.g; D[o + 2] = v.paint.b; D[o + 3] = v.lights;
    D[o + 4] = v.band.r; D[o + 5] = v.band.g; D[o + 6] = v.band.b; D[o + 7] = bits;
    D[o + 8] = fade; D[o + 9] = v.rim + (v.metal ? 16 : 0) + 128 * v.plate; D[o + 10] = v.roll; D[o + 11] = v.seed;
    D[o + 12] = v.lampX; D[o + 13] = v.lampY; D[o + 14] = v.lampZ; D[o + 15] = v.lamp;
  };
  return {
    /** The player's car (LIGHT.mine): how far its steering wheel is turned, rad to the left; how far its front doors are open, rad. */
    mine(body, turn, left = 0, right = 0) { const c = BODIES[body].cab; if (!c) return; uniforms.uWheel.value.set(c.x, c.wheel[0], c.wheel[1], turn); uniforms.uDial.value = c.wheel[0] + (c.dial ?? 0); if (c.gull) uniforms.uDoor.value.set(-c.gull[0], c.gull[1], left * 1.52, right * 1.52); else if (c.hinge) uniforms.uDoor.value.set(c.hinge[0], c.hinge[1], left, right); },
    /** Its instruments: miles an hour, how fast the motor turns (0..1), the gear (0: reverse, -1: the motor is off); inside: seen by who sits in it. */
    dash(mph, revs, gear, inside) { uniforms.uDash.value.set(mph, revs, gear, inside ? 1 : 0); },
    /** Does the player's car fly (0..1), and how hard do its jets push? Its blue lights shine so much brighter. */
    jets(air, thrust) { uniforms.uJet.value.set(air, thrust); },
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
      m4.set(c, 0, s, v.x, 0, 1, -p, v.y, -s, 0, c, v.z, 0, 0, 0, 1); if (v.pitch || v.bank) m4.multiply(tilted(l4, v.pitch, v.bank));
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
      const x = extraOf(markOf(v.bits)), hang = x < 0 ? null : B.at[EXTRAS[x].at];
      if (hang && (close > 0 || EXTRAS[x].at !== 'glass')) { // (dice hang behind real glass only)
        l4.makeTranslation(0, hang[0], hang[1]).premultiply(m4); const o = batch.put(2 * NB + RIMS + x, l4); if (o >= 0) write(batch.data, o, EXTRAS[x].at === 'glass' ? close : close > 0 ? 1 : middle);
      }
      if (close > 0) {
        const o = batch.put(b, m4);
        if (o >= 0) {
          nc++; write(batch.data, o, close);
          const g = glass.put(b, m4); if (g >= 0) write(glass.data, g, close);
          for (let i = 0; i < B.wheels.length; i++) for (let sd = -1; sd < 2; sd += 2) {
            const w = B.wheels[i], st = i === 0 && b !== BODY.articR ? v.steer : 0, k = w.r / 0.335, q = w.w / 0.225, C = Math.cos(st), S = Math.sin(st), a = -v.roll * sd, ca = Math.cos(a), sa = Math.sin(a), e = sd * q;
            // spin about the axle, turn the left wheel round (its outside is -x), steer, place
            l4.set(C * e, S * sd * k * sa, S * sd * k * ca, sd * w.x, 0, k * ca, -k * sa, w.r, -S * e, C * sd * k * sa, C * sd * k * ca, -w.u, 0, 0, 0, 1);
            if (v.fold) { f4.makeRotationZ(-sd * v.fold * Math.PI / 2).setPosition(sd * (w.x - 0.17 * v.fold), w.r * (1 - 0.3 * v.fold), -w.u); l4.setPosition(0, 0, 0).premultiply(f4); } // (in the air they lie flat under the car)
            m4.multiplyMatrices(w4, l4); const j = batch.put(2 * NB + v.rim, m4); if (j >= 0) { write(batch.data, j, close); batch.data[j + 9] = v.rim + (sd < 0 ? 96 : 64); batch.data[j + 10] = v.roll * sd; }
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
  const iY = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 2), 2); // height of the road there, how much it climbs a metre ahead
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
attribute vec2 iY;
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
    vCol = vec3(1.0, 0.9, 0.72) * 0.13 * uNight * iB.w; vDark = -1.4 * uNight * iB.w; // most of it as what the road there throws back: paint flares up, asphalt hardly
  } else {
    float along = -iB.x - 0.9 + position.z * 1.1;
    p = iA.xy + fwd * along + right * position.x * iB.y * 1.05;
    vCol = vec3(1.0, 0.08, 0.04) * (0.12 + 0.3 * iA.w) * uNight * iC.y;
  }
  vec4 mvPosition = modelViewMatrix * vec4(p.x, iY.x + iY.y * dot(p - iA.xy, fwd) + lift, p.y, 1.0);
  gl_Position = aKind < 1.5 && (uNight < 0.02 || iB.w + iC.y <= 0.0) ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mvPosition;
  if (aKind > 2.5) { // faces the camera, stands a little before the lamp, fades when seen from the side
    bool tail = aKind > 4.5; float sd = aKind > 5.5 || (aKind > 3.5 && aKind < 4.5) ? 1.0 : -1.0;
    vec3 l = tail ? iTail : iHead; vec2 dir = tail ? -fwd : fwd, at = iA.xy - fwd * l.z + right * sd * l.x;
    vec3 lamp = vec3(at.x, iY.x + iY.y * dot(at - iA.xy, fwd) + l.y, at.y), to = cameraPosition - lamp; float dist = length(to);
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
  gl_FragColor = vec4(vCol * a * f, min(vDark, 0.0) * a * f); // (below 0: what is there shows so much more; the frame holds halves, nothing is clamped)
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

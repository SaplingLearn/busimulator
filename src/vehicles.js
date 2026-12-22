// Vehicle models made in code: low-poly, flat-coloured, no badges, names or lettering (plates,
// screens and permit cards are blank). Two levels of detail per type (src/traffic-sim.js TYPES):
//
//   buildVehicleGeometry(type)          FAR version: body, glass, lamps, cheap wheels. One
//                                       InstancedMesh per type in src/traffic.js (beyond NEAR m)
//   buildVehicleGeometry(type, true)    NEAR version: wheel arches with dark liners, tyres with
//                                       rims, spokes and hubs, pillars, door seams and handles,
//                                       mirrors, shaped lamps, bumpers, plates; bus doors with
//                                       glass, mirrors on stalks, blank destination displays, roof
//                                       units; truck ribs and rear doors; the artic's bellows
//   createVehicleBatch(uniforms, cap)   every NEAR vehicle of every type, and the FAR versions of
//                                       the rarer types, in ONE BatchedMesh (one multi-draw call),
//                                       per-instance data in a small texture
//   createVehicleMaterial()             MeshLambertMaterial that paints the `aPaint` parts with
//                                       the instance colour and lights the lamps (`aLamp`)
//
// Model frame: front toward -z, right +x, ground at y = 0, centred on the footprint.
// Vertex attributes: position, normal, color (base colour; paint parts white), aPaint, aLamp, aVar.
//   aPaint 0 base colour, 1 instance paint, 2 instance band colour (buses), 3 accent: the paint,
//          or near-black on a vehicle with the black-roof bit (roofs and mirror caps)
//   aLamp  1 headlamp, 2 tail lamp (brighter with brake), 4 lit cabin (bus windows at night),
//          5 amber indicator (hazards only), 6 blank amber display (dim at night), 7 amber marker
//   aVar   a part shown only when the instance's variant bits include it (VARIANT below); 0 always
// Per instance: paint colour, band colour, brake (-1 parked: lamps off, 0, 1 braking, 2 hazards),
// variant bits. FAR: instanceColor, iExtra (band rgb, bits), iBrake. NEAR: a data texture.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TYPES, ARTIC, ARTIC_FRONT } from './traffic-sim.js';

const C = {
  glass: 0x1c2229, tyre: 0x19191b, rim: 0x8a8d91, rimDark: 0x3a3c3f, hub: 0xb4b7ba, trim: 0x232426,
  grille: 0x1a1b1d, bumper: 0x2b2c2e, head: 0xf4f0e2, tail: 0x8a1414, amber: 0xc9771a, reverse: 0xe4e4e0,
  plate: 0xdedbd2, chassis: 0x202022, box: 0xe9e9e6, boxRib: 0xcfcfcb, boxRail: 0xb9bbbd, steel: 0x8f9295,
  dest: 0x121314, door: 0x2a3138, doorFrame: 0x3b3f44, bed: 0x2c2c2e, roof: 0xc9ccce, roofPod: 0xb9bcbf,
  bellows: 0x101112, bellows2: 0x1d1e20, liner: 0x0e0e0f, mirror: 0x2e3a44, permit: 0xe2ded2, rail: 0x2a2b2d,
  louvre: 0x3a3b3d, tank: 0xa7aaad,
};
/** Variant bits (per instance; buses: 1 CNG roof, 2 hybrid roof). */
export const VARIANT = { rails: 1, permit: 2, blackRoof: 4, vanWindows: 8, cng: 1, hybrid: 2 };
/** Geometry slots in the vehicle batch (createVehicleBatch): NEAR versions 0..7 follow TYPES, then
 *  the artic's NEAR front section, then the FAR versions of the types from BATCH_FAR_FROM on. */
export const NEAR_ARTIC_FRONT = TYPES.length, BATCH_FAR_FROM = 3, BATCH_FAR0 = TYPES.length + 1;

/**
 * Stable variant bits for a car-like vehicle (types 0-5) from a stable id (the simulation slot or
 * the parked-car index). Shares are ESTIMATES: roof rails on 45 % of SUVs and 10 % of hatchbacks,
 * a roof rack on 25 % of vans, a blank ride-hail permit card in the windscreen corner on 8 % of
 * sedans, hatchbacks and SUVs (survey b5 chunk 2: ride-hail about 7 % of the stream), a black roof
 * and mirror caps on 25 % of hatchbacks, 15 % of SUVs, 6 % of sedans, passenger windows on 40 %
 * of vans (minivan-like).
 */
export function vehicleVariantBits(type, id) {
  let x = (id * 2654435761 + type * 40503) >>> 0;
  x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13;
  const a = x % 100, b = (x >>> 8) % 100, c = (x >>> 16) % 100;
  let bits = 0;
  if ((type === 2 && a < 45) || (type === 1 && a < 10) || (type === 4 && a < 25)) bits |= VARIANT.rails;
  if (type <= 2 && b < 8) bits |= VARIANT.permit;
  if ((type === 1 && c < 25) || (type === 2 && c < 15) || (type === 0 && c < 6)) bits |= VARIANT.blackRoof;
  if (type === 4 && c < 40) bits |= VARIANT.vanWindows;
  return bits;
}

const flipWinding = (g) => {
  const p = g.attributes.position.array, n = p.length / 9;
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) { const a = t * 9 + 3 + k, b = t * 9 + 6 + k, v = p[a]; p[a] = p[b]; p[b] = v; }
  return g;
};

class Parts {
  constructor() { this.list = []; }
  add(g, color, { paint = 0, lamp = 0, variant = 0 } = {}) {
    g = g.index ? g.toNonIndexed() : g;
    if (g.attributes.uv) g.deleteAttribute('uv');
    g.computeVertexNormals();
    const n = g.attributes.position.count, c = new THREE.Color(color);
    const col = new Float32Array(n * 3), p = new Float32Array(n), l = new Float32Array(n), vr = new Float32Array(n);
    const white = paint ? 1 : 0;
    for (let i = 0; i < n; i++) { col[3 * i] = white || c.r; col[3 * i + 1] = white || c.g; col[3 * i + 2] = white || c.b; p[i] = paint; l[i] = lamp; vr[i] = variant; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aPaint', new THREE.BufferAttribute(p, 1));
    g.setAttribute('aLamp', new THREE.BufferAttribute(l, 1));
    g.setAttribute('aVar', new THREE.BufferAttribute(vr, 1));
    this.list.push(g);
    return this;
  }
  /** Box: x across, y up, z along (front -z). */
  box(cx, cy, cz, sx, sy, sz, color, o) { return this.add(new THREE.BoxGeometry(sx, sy, sz).translate(cx, cy, cz), color, o); }
  /** A side profile [[u forward, y] ...] extruded across `w` (centred on x0). */
  profile(pts, w, color, o, x0 = 0) {
    const shape = new THREE.Shape(pts.map(([u, y]) => new THREE.Vector2(u, y)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false, curveSegments: 1 });
    // shape (u, y, depth) -> model (x = depth - w/2 + x0, y, z = -u)
    g.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, -w / 2 + x0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1));
    return this.add(g, color, o);
  }
  /** A flat polygon [[u, y] ...] on the side sd (+1 right, -1 left) at |x| = xoff, facing outward. */
  side(sd, pts, xoff, color, o) {
    const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([u, y]) => new THREE.Vector2(u, y))), 1).toNonIndexed();
    g.applyMatrix4(new THREE.Matrix4().set(0, 0, sd, sd * xoff, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1));
    if (sd < 0) flipWinding(g);
    return this.add(g, color, o);
  }
  sideRect(sd, u0, u1, y0, y1, xoff, color, o) { return this.side(sd, [[u0, y0], [u1, y0], [u1, y1], [u0, y1]], xoff, color, o); }
  /** Both sides at once. */
  sides(pts, xoff, color, o) { this.side(1, pts, xoff, color, o); return this.side(-1, pts, xoff, color, o); }
  sideRects(u0, u1, y0, y1, xoff, color, o) { this.sideRect(1, u0, u1, y0, y1, xoff, color, o); return this.sideRect(-1, u0, u1, y0, y1, xoff, color, o); }
  /** A rectangle on an end: e = -1 the front face (z = -zoff, facing -z), +1 the rear. */
  endRect(e, cx, cy, sx, sy, zoff, color, o) {
    const g = new THREE.PlaneGeometry(sx, sy);
    if (e < 0) g.rotateY(Math.PI);
    return this.add(g.translate(cx, cy, e * zoff), color, o);
  }
  /** A flat rectangle facing up at height y. */
  topRect(cx, y, cz, sx, sz, color, o) { return this.add(new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2).translate(cx, y, cz), color, o); }
  /** Dark liner inside a wheel arch: a strip over the wheel, facing the wheel centre. */
  liner(u, rc, ra, yb, w, seg = 6) {
    const a0 = Math.asin(Math.max(-1, Math.min(1, (yb - rc) / ra))), pos = [];
    const pt = (a) => [rc + ra * Math.sin(a), -(u + ra * Math.cos(a))];
    for (let k = 0; k < seg; k++) {
      const [y1, z1] = pt(a0 + ((Math.PI - 2 * a0) * k) / seg), [y2, z2] = pt(a0 + ((Math.PI - 2 * a0) * (k + 1)) / seg);
      pos.push(-w / 2, y1, z1, w / 2, y1, z1, w / 2, y2, z2, -w / 2, y1, z1, w / 2, y2, z2, -w / 2, y2, z2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    // face the wheel centre
    const p = g.attributes.position.array;
    for (let t = 0; t < p.length / 9; t++) {
      const o = t * 9, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2];
      const bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2];
      const ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      const cy = rc - p[o + 1], cz = -u - p[o + 2];
      if (ny * cy + nz * cz < 0) for (let k = 0; k < 3; k++) { const v = p[o + 3 + k]; p[o + 3 + k] = p[o + 6 + k]; p[o + 6 + k] = v; }
    }
    return this.add(g, C.liner);
  }
  /** FAR wheel: hexagonal tyre and a plain light disc (24 triangles). */
  wheel(u, side, r, w, halfTrack) {
    const x = side * halfTrack;
    this.add(new THREE.CylinderGeometry(r, r, w, 6, 1, true).rotateZ(Math.PI / 2).translate(x, r, -u), C.tyre);
    this.add(new THREE.CircleGeometry(r, 6).rotateY(side * Math.PI / 2).translate(x + side * w / 2, r, -u), C.tyre);
    return this.add(new THREE.CircleGeometry(r * 0.6, 6).rotateY(side * Math.PI / 2).translate(x + side * (w / 2 + 0.006), r, -u), C.rim);
  }
  /** NEAR wheel: ten-sided tyre, rim, dark dish, spokes and hub (74 triangles with five spokes). */
  wheelNear(u, side, r, w, halfTrack, { spokes = 5, rim = C.rim, hub = C.hub } = {}) {
    const x = side * halfTrack, face = (g, d) => g.rotateY(side * Math.PI / 2).translate(x + side * (w / 2 + d), r, -u);
    this.add(new THREE.CylinderGeometry(r, r, w, 10).rotateZ(Math.PI / 2).translate(x, r, -u), C.tyre);
    this.add(face(new THREE.CircleGeometry(r * 0.66, 10), 0.006), rim);
    this.add(face(new THREE.CircleGeometry(r * 0.5, 10), 0.012), C.rimDark);
    for (let k = 0; k < spokes; k++) {
      const a = (k / spokes) * Math.PI * 2 + 0.3, len = r * 0.4;
      const g = new THREE.PlaneGeometry(len, r * 0.13).translate(r * 0.1 + len / 2, 0, 0).rotateZ(a);
      this.add(face(g, 0.018), rim);
    }
    return this.add(face(new THREE.CircleGeometry(r * 0.17, 6), 0.024), hub);
  }
  build() { return mergeGeometries(this.list); }
}

/**
 * The bottom edge of a side, from u0 to u1 at height y0 (endpoints excluded), cut up over each
 * wheel arch [u, rc (wheel centre height), ra (arch radius)], the arc clamped below ymax.
 */
function archPath(u0, u1, y0, arches, ymax = Infinity, seg = 6) {
  const out = [];
  for (const [u, rc, ra] of [...arches].sort((a, b) => a[0] - b[0])) {
    if (u + ra < u0 || u - ra > u1 || rc + ra <= y0) continue;
    const a0 = Math.asin(Math.max(-1, Math.min(1, (y0 - rc) / ra)));
    for (let k = 0; k <= seg; k++) {
      const a = Math.PI - a0 - ((Math.PI - 2 * a0) * k) / seg;
      const pu = u + ra * Math.cos(a);
      if (pu <= u0 || pu >= u1) continue;
      out.push([pu, Math.min(ymax, Math.max(y0, rc + ra * Math.sin(a)))]);
    }
  }
  return out;
}
/** A side band u0..u1, y0..y1, cut by the arches (pieces over an arch become a 1 mm sliver). */
function bandPts(u0, u1, y0, y1, arches) {
  return [[u0, y0], ...archPath(u0, u1, y0, arches, y1 - 0.001), [u1, y0], [u1, y1], [u0, y1]];
}

// ---- cars ------------------------------------------------------------------------------------
// One spec per car type. `upper`: the side profile from the front bumper top round to the rear
// (the bottom edge is added, with arches on the NEAR version). Pillars, seams and handles are
// [u, y] polygons / lines on the sides. Sizes of the small parts are ESTIMATES.
const CAR = {
  sedan: (h) => ({
    yb: 0.3, r: 0.33, wheelU: [1.45, -1.42], lampY: 0.72, bumperY: 0.45,
    upper: [[h, 0.62], [h - 0.2, 0.8], [0.95, 0.9], [-1.55, 0.95], [-h + 0.12, 0.92], [-h, 0.62]],
    glass: [[0.98, 0.9], [-1.55, 0.95], [-1.2, 1.38], [0.12, 1.38]],
    roof: (H) => [[0.14, 1.36], [-1.22, 1.36], [-1.17, H], [0.08, H]],
    pillars: [[[0.98, 0.9], [0.86, 0.9], [0.03, 1.38], [0.12, 1.38]], [[-0.38, 0.92], [-0.5, 0.92], [-0.5, 1.38], [-0.38, 1.38]],
      [[-1.2, 1.38], [-1.55, 0.95], [-1.22, 0.94], [-0.98, 1.38]]],
    seams: [[0.9, 0.4, 0.9], [-0.44, 0.38, 0.93], [-1.42 + 0.0, 0.78, 0.94]], handles: [-0.22, -1.2], beltY: 0.9,
    mirrorU: 0.82, hmsl: [-1.24, 1.33], trunk: [-h + 0.05, 0.9], tailY: 0.76, permit: [0.92, 0.93, 0.83, 0.99],
  }),
  hatchback: (h) => ({
    yb: 0.3, r: 0.32, wheelU: [1.3, -1.28], lampY: 0.74, bumperY: 0.45,
    upper: [[h, 0.62], [h - 0.18, 0.8], [0.85, 0.92], [-h + 0.05, 0.96], [-h, 0.62]],
    glass: [[0.88, 0.92], [-h + 0.06, 0.96], [-h + 0.2, 1.42], [0.0, 1.42]],
    roof: (H) => [[0.02, 1.4], [-h + 0.18, 1.4], [-h + 0.22, H], [-0.04, H]],
    pillars: [[[0.88, 0.92], [0.76, 0.92], [-0.09, 1.42], [0.0, 1.42]], [[-0.5, 0.94], [-0.62, 0.94], [-0.62, 1.42], [-0.5, 1.42]],
      [[-h + 0.2, 1.42], [-h + 0.06, 0.96], [-h + 0.42, 0.95], [-h + 0.52, 1.42]]],
    seams: [[0.8, 0.4, 0.92], [-0.56, 0.38, 0.95], [-1.62, 0.76, 0.96]], handles: [-0.34, -1.45], beltY: 0.93,
    mirrorU: 0.72, hmsl: [-h + 0.2, 1.39], trunk: null, tailY: 0.86, permit: [0.82, 0.95, 0.73, 1.0],
  }),
  suv: (h) => ({
    yb: 0.38, r: 0.38, wheelU: [1.48, -1.45], lampY: 0.88, bumperY: 0.55,
    upper: [[h, 0.78], [h - 0.12, 0.98], [1.1, 1.08], [-h + 0.05, 1.1], [-h, 0.78]],
    glass: [[1.12, 1.08], [-h + 0.06, 1.1], [-h + 0.14, 1.66], [0.45, 1.66]],
    roof: (H) => [[0.47, 1.64], [-h + 0.12, 1.64], [-h + 0.14, H], [0.42, H]],
    pillars: [[[1.12, 1.08], [1.0, 1.08], [0.36, 1.66], [0.45, 1.66]], [[-0.28, 1.09], [-0.4, 1.09], [-0.4, 1.66], [-0.28, 1.66]],
      [[-h + 0.14, 1.66], [-h + 0.06, 1.1], [-h + 0.36, 1.1], [-h + 0.4, 1.66]]],
    seams: [[1.02, 0.48, 1.08], [-0.34, 0.46, 1.1], [-1.5, 0.92, 1.1]], handles: [-0.1, -1.2], beltY: 1.08,
    mirrorU: 0.98, hmsl: [-h + 0.14, 1.63], trunk: null, tailY: 1.0, permit: [1.06, 1.11, 0.96, 1.18],
  }),
};

function carBody(P, T, S, near) {
  const h = T.len / 2, W = T.wid, H = T.hei;
  const arches = near ? S.wheelU.map((u) => [u, S.r, S.r + 0.07]) : [];
  P.profile([[-h, S.yb], ...archPath(-h, h - 0.05, S.yb, arches), [h - 0.05, S.yb], ...S.upper], W, 0, { paint: 1 });
  P.profile(S.glass, W - 0.12, C.glass);
  P.profile(S.roof(H), W - 0.18, 0, { paint: 3 });
  carEnds(P, T, S, near);
  if (!near) return;
  const gx = (W - 0.12) / 2 + 0.006, bx = W / 2 + 0.004;
  for (const [u] of arches) P.liner(u, S.r, S.r + 0.065, S.yb, W - 0.006);
  for (const pl of S.pillars) P.sides(pl, gx, 0, { paint: 1 });
  for (const [u, y0, y1] of S.seams) P.sideRects(u - 0.007, u + 0.007, y0, y1, bx, C.trim);
  for (const u of S.handles) P.sideRects(u - 0.09, u + 0.09, S.beltY - 0.1, S.beltY - 0.065, bx + 0.004, C.trim);
  // rocker strip between the arches
  const [uf, ur] = S.wheelU, ra = S.r + 0.07;
  P.sideRects(ur + ra, uf - ra, S.yb, S.yb + 0.08, bx, C.trim);
  // mirrors: an accent-painted housing on the door, the glass facing back
  for (const sd of [-1, 1]) {
    P.box(sd * (W / 2 + 0.06), S.beltY + 0.07, -S.mirrorU, 0.15, 0.11, 0.2, 0, { paint: 3 });
    P.endRect(1, sd * (W / 2 + 0.07), S.beltY + 0.07, 0.12, 0.08, -S.mirrorU + 0.105, C.mirror);
  }
  // blank permit card in the kerb-side lower corner of the windscreen (variant)
  {
    const [[ua, ya], , , [ub, yb]] = S.glass, x0 = (W - 0.12) / 2 - 0.2;
    const at = (t, d) => [ua + (ub - ua) * t + d, ya + (yb - ya) * t];
    P.profile([at(0.06, 0.01), at(0.2, 0.01), at(0.2, 0.022), at(0.06, 0.022)], 0.16, C.permit, { variant: VARIANT.permit }, x0);
  }
}

/** Lamps, bumpers, grille, plates and wheels of a car-like body (lampY etc. from the spec). */
function carEnds(P, T, S, near) {
  const W = T.wid, hl = T.len / 2, { lampY, bumperY } = S, tailY = S.tailY ?? lampY;
  const wr = S.r;
  for (const s of [-1, 1]) {
    P.box(s * (W / 2 - 0.27), lampY, -hl + 0.04, 0.36, 0.13, 0.1, C.head, { lamp: 1 });
    P.box(s * (W / 2 - 0.2), tailY + 0.02, hl - 0.04, 0.26, 0.15, 0.1, C.tail, { lamp: 2 });
    for (const u of S.wheelU) {
      if (near) P.wheelNear(u, s, wr, 0.24, W / 2 - 0.14);
      else P.wheel(u, s, wr, 0.24, W / 2 - 0.14);
    }
  }
  // bumpers: painted cover, dark lower lip
  P.box(0, bumperY, -hl + 0.03, W - 0.06, 0.18, 0.12, 0, { paint: 1 });
  P.box(0, bumperY, hl - 0.03, W - 0.06, 0.18, 0.12, 0, { paint: 1 });
  P.box(0, bumperY - 0.13, -hl + 0.04, W - 0.24, 0.08, 0.1, C.bumper);
  P.box(0, bumperY - 0.13, hl - 0.04, W - 0.24, 0.08, 0.1, C.bumper);
  P.box(0, lampY - 0.02, -hl + 0.03, W * 0.38, 0.16, 0.08, C.grille);
  P.endRect(1, 0, bumperY + 0.01, 0.52, 0.12, hl + 0.04, C.plate);
  if (!near) return;
  // NEAR: lamp wraps, indicators, reverse lamps, a high-mount stop lamp, lower intake, front plate
  for (const s of [-1, 1]) {
    P.endRect(-1, s * (W / 2 - 0.13), lampY - 0.01, 0.1, 0.07, hl + 0.016, C.amber, { lamp: 5 });
    P.endRect(1, s * (W / 2 - 0.12), tailY + 0.02, 0.06, 0.15, hl + 0.016, C.amber, { lamp: 5 });
    P.box(s * (W / 2 - 0.39), tailY + 0.02, hl - 0.04, 0.1, 0.07, 0.1, C.reverse);
    P.endRect(-1, s * (W / 2 - 0.24), bumperY - 0.02, 0.14, 0.05, hl + 0.036, C.grille);
  }
  P.endRect(-1, 0, bumperY - 0.03, W * 0.42, 0.07, hl + 0.036, C.grille);
  P.endRect(-1, 0, bumperY + 0.0, 0.5, 0.11, hl + 0.04, C.plate);
  P.endRect(1, 0, bumperY + 0.01, 0.58, 0.16, hl + 0.034, C.trim);
  if (S.hmsl) P.box(0, S.hmsl[1], -S.hmsl[0], 0.32, 0.035, 0.05, C.tail, { lamp: 2 });
  // grille bars
  for (let k = -1; k <= 1; k++) P.endRect(-1, 0, lampY - 0.02 + k * 0.045, W * 0.36, 0.012, hl + 0.016, C.trim);
}

function carType(name) {
  return (T, near) => {
    const P = new Parts(), S = CAR[name](T.len / 2);
    carBody(P, T, S, near);
    if (near && name === 'suv') suvRails(P, T, S);
    if (near && name === 'hatchback') suvRails(P, T, S);
    return P.build();
  };
}
/** Roof rails (variant): two low rails on short feet along the roof edges. */
function suvRails(P, T, S) {
  const r = S.roof(T.hei), u0 = Math.min(r[0][0], r[3][0]) - 0.12, u1 = Math.max(r[1][0], r[2][0]) + 0.12;
  const x = (T.wid - 0.18) / 2 - 0.06, y = T.hei + 0.045, o = { variant: VARIANT.rails };
  for (const sd of [-1, 1]) {
    P.box(sd * x, y, -(u0 + u1) / 2, 0.04, 0.035, u0 - u1, C.rail, o);
    for (const u of [u0 - 0.05, u1 + 0.05]) P.box(sd * x, T.hei + 0.015, -u, 0.05, 0.04, 0.08, C.rail, o);
  }
}

function pickup(T, near) {
  const P = new Parts(), h = T.len / 2, W = T.wid, r = 0.4, ra = r + 0.07;
  const wheelU = [1.75, -1.65], arches = near ? wheelU.map((u) => [u, r, ra]) : [];
  // cab and hood
  P.profile([[-0.55, 0.45], ...archPath(-0.55, h - 0.05, 0.45, arches), [h - 0.05, 0.45], [h, 0.85], [h - 0.15, 1.08], [1.1, 1.15], [-0.55, 1.15]], W, 0, { paint: 1 });
  P.profile([[1.12, 1.15], [-0.5, 1.15], [-0.45, 1.75], [0.55, 1.75]], W - 0.12, C.glass);
  P.profile([[0.57, 1.73], [-0.47, 1.73], [-0.46, T.hei], [0.52, T.hei]], W - 0.16, 0, { paint: 3 });
  // bed: sides and tailgate, dark floor
  const bedZ0 = 0.58, bedZ1 = h; // z range (rear is +z)
  P.box(0, 0.72, (bedZ0 + bedZ1) / 2, W - 0.1, 0.12, bedZ1 - bedZ0, C.bed);
  if (near) {
    for (const sd of [-1, 1]) P.profile(bandPts(-h, -bedZ0, 0.45, 1.2, arches), 0.1, 0, { paint: 1 }, sd * (W / 2 - 0.05));
    P.box(0, 0.58, (bedZ0 + bedZ1) / 2, W - 0.7, 0.26, bedZ1 - bedZ0, C.chassis);
  } else {
    for (const sd of [-1, 1]) P.box(sd * (W / 2 - 0.05), 0.95, (bedZ0 + bedZ1) / 2, 0.1, 0.5, bedZ1 - bedZ0, 0, { paint: 1 });
    P.box(0, 0.58, (bedZ0 + bedZ1) / 2, W - 0.1, 0.26, bedZ1 - bedZ0, C.chassis);
  }
  P.box(0, 0.95, bedZ1 - 0.05, W, 0.5, 0.1, 0, { paint: 1 });
  carEnds(P, T, { lampY: 0.95, tailY: 0.98, r, wheelU, bumperY: 0.6 }, near);
  if (!near) return P.build();
  const bx = W / 2 + 0.004, gx = (W - 0.12) / 2 + 0.006;
  for (const [u] of arches) P.liner(u, r, ra - 0.005, 0.45, W - 0.04);
  P.sides([[1.12, 1.15], [1.0, 1.15], [0.46, 1.75], [0.55, 1.75]], gx, 0, { paint: 1 });          // A pillar
  P.sides([[-0.5, 1.15], [-0.28, 1.15], [-0.3, 1.75], [-0.45, 1.75]], gx, 0, { paint: 1 });       // B / cab back
  for (const [u, y0, y1] of [[1.05, 0.5, 1.14], [-0.5, 0.5, 1.14]]) P.sideRects(u - 0.007, u + 0.007, y0, y1, bx, C.trim);
  P.sideRects(-0.4, -0.22, 1.0, 1.035, bx + 0.004, C.trim);
  P.sideRects(-0.55 + 0.02, 1.75 - ra, 0.45, 0.53, bx, C.trim);
  for (const sd of [-1, 1]) {
    P.box(sd * (W / 2 + 0.07), 1.22, -0.95, 0.15, 0.2, 0.08, 0, { paint: 3 });
    P.endRect(1, sd * (W / 2 + 0.08), 1.22, 0.12, 0.16, -0.95 + 0.045, C.mirror);
    P.box(sd * (W / 2 - 0.06), 0.98, h - 0.02, 0.1, 0.32, 0.08, C.tail, { lamp: 2 });
    P.topRect(sd * (W / 2 - 0.05), 1.201, (bedZ0 + bedZ1) / 2, 0.1, bedZ1 - bedZ0, C.trim);   // bed rail caps
  }
  P.endRect(1, 0, 1.1, 0.24, 0.05, h + 0.004, C.trim);                                          // tailgate handle
  P.endRect(1, 0, 0.72, W - 0.1, 0.012, h + 0.004, C.trim);                                     // tailgate seam
  return P.build();
}

function van(T, near) {
  const P = new Parts(), h = T.len / 2, W = T.wid, H = T.hei, r = 0.36, ra = r + 0.07;
  const wheelU = [1.95, -1.85], arches = near ? wheelU.map((u) => [u, r, ra]) : [];
  P.profile([[-h, 0.35], ...archPath(-h, h - 0.05, 0.35, arches), [h - 0.05, 0.35], [h, 0.85], [h - 0.35, 1.12], [h - 1.0, 1.4], [h - 1.05, H - 0.1], [h - 1.2, H], [-h + 0.05, H], [-h, H - 0.1]], W, 0, { paint: 1 });
  // windscreen and front side windows (just proud of the body)
  P.profile([[h - 0.33, 1.15], [h - 0.98, 1.44], [h - 1.02, 2.0], [h - 0.55, 1.35]].reverse(), W + 0.02, C.glass);
  for (const s of [-1, 1]) P.box(s * (W / 2 + 0.005), 1.7, -(h - 1.55), 0.02, 0.5, 0.8, C.glass);
  // passenger windows (variant: minivan-like)
  P.sideRects(-h + 0.5, h - 2.05, 1.48, 1.95, W / 2 + 0.006, C.glass, { variant: VARIANT.vanWindows });
  carEnds(P, T, { lampY: 0.92, tailY: 1.05, r, wheelU, bumperY: 0.55 }, near);
  if (!near) return P.build();
  const bx = W / 2 + 0.004;
  for (const [u] of arches) P.liner(u, r, ra - 0.005, 0.35, W - 0.006);
  // front doors, the kerb-side sliding door and its track, the rear doors
  for (const [u, y0, y1] of [[h - 1.0, 0.45, 2.0], [h - 2.0, 0.45, 2.05]]) P.sideRects(u - 0.008, u + 0.008, y0, y1, bx, C.trim);
  P.sideRect(1, h - 3.25, h - 3.23, 0.45, 2.05, bx, C.trim);
  P.sideRect(1, -h + 0.25, h - 3.25, 1.42, 1.44, bx, C.trim);
  P.sideRects(h - 2.2, h - 2.04, 1.25, 1.285, bx + 0.004, C.trim);
  P.sideRect(1, h - 3.18, h - 3.02, 1.25, 1.285, bx + 0.004, C.trim);
  P.sideRects(-h + 0.4, h - 2.4 - ra - 0.05, 0.35, 0.44, bx, C.trim);
  P.endRect(1, 0, 1.3, 0.016, 1.85, h + 0.004, C.trim);
  for (const s of [-1, 1]) {
    P.endRect(1, s * 0.48, 1.72, 0.78, 0.5, h + 0.004, C.glass);
    P.endRect(1, s * 0.12, 1.25, 0.14, 0.04, h + 0.008, C.trim);
    P.box(s * (W / 2 - 0.08), 1.15, h - 0.02, 0.12, 0.5, 0.08, C.tail, { lamp: 2 });
    // mirror on a short arm
    P.box(s * (W / 2 + 0.07), 1.5, -(h - 1.12), 0.14, 0.04, 0.05, C.trim);
    P.box(s * (W / 2 + 0.15), 1.5, -(h - 1.12), 0.08, 0.3, 0.14, 0, { paint: 3 });
    P.endRect(1, s * (W / 2 + 0.15), 1.5, 0.06, 0.26, -(h - 1.12) + 0.072, C.mirror);
  }
  P.sides([[h - 0.98, 1.44], [h - 1.1, 1.44], [h - 1.1, 2.0], [h - 1.02, 2.0]], W / 2 + 0.017, 0, { paint: 1 });
  // roof rack (variant): two rails and three bars
  const o = { variant: VARIANT.rails };
  for (const s of [-1, 1]) P.box(s * (W / 2 - 0.12), H + 0.025, 0.4, 0.05, 0.05, T.len - 1.8, C.rail, o);
  for (const z of [-1.3, 0.4, 2.1]) P.box(0, H + 0.067, z, W - 0.2, 0.035, 0.05, C.rail, o);
  return P.build();
}

function boxtruck(T, near) {
  const P = new Parts(), h = T.len / 2, W = T.wid, H = T.hei;
  const cabL = 2.1, cabFront = h, cabRear = h - cabL, r = 0.48, ra = r + 0.08;
  const wheelU = [cabFront - 1.0, -h + 1.6, -h + 2.6], arches = near ? [[wheelU[0], r, ra]] : [];
  // cab (paint), its glass, then the cargo box (white) on a dark chassis
  P.profile([[cabRear, 0.55], ...archPath(cabRear, cabFront - 0.05, 0.55, arches), [cabFront - 0.05, 0.55], [cabFront, 1.0], [cabFront - 0.15, 1.3], [cabFront - 0.45, 2.45], [cabRear, 2.5]], W - 0.1, 0, { paint: 1 });
  P.profile([[cabFront - 0.17, 1.34], [cabFront - 0.47, 2.36], [cabFront - 0.6, 2.36], [cabFront - 0.3, 1.32]].reverse(), W - 0.08, C.glass);
  for (const s of [-1, 1]) P.box(s * ((W - 0.1) / 2 + 0.01), 1.85, -(cabFront - 1.05), 0.02, 0.55, 0.8, C.glass);
  const bx0 = -h + 0.05, bx1 = cabRear - 0.15, boxMid = -(bx0 + bx1) / 2, boxLen = bx1 - bx0;
  P.box(0, (0.95 + H) / 2, boxMid, W, H - 0.95, boxLen, C.box);
  P.box(0, 0.95 + 0.06, boxMid, W + 0.02, 0.12, boxLen + 0.02, C.boxRib);
  P.box(0, 0.62, 0, W - 0.5, 0.35, T.len - 0.4, C.chassis);
  for (const s of [-1, 1]) {
    P.box(s * (W / 2 - 0.3), 1.0, -(cabFront - 0.04), 0.34, 0.16, 0.1, C.head, { lamp: 1 });
    P.box(s * (W / 2 - 0.15), 1.1, h - 0.02, 0.2, 0.25, 0.08, C.tail, { lamp: 2 });
    for (const u of wheelU) {
      if (near) P.wheelNear(u, s, r, 0.32, W / 2 - 0.22, { spokes: 0, rim: C.steel });
      else P.wheel(u, s, r, 0.32, W / 2 - 0.22);
    }
  }
  P.box(0, 0.75, -(cabFront - 0.03), W - 0.2, 0.28, 0.1, C.bumper);
  P.box(0, 1.15, -(cabFront - 0.06), W * 0.45, 0.25, 0.08, C.grille);
  if (!near) return P.build();
  const cx = (W - 0.1) / 2 + 0.004;
  P.liner(wheelU[0], r, ra - 0.005, 0.55, W - 0.14);
  // cab door seam, handle, step, mirrors on stalks, amber roof markers
  P.sideRects(cabFront - 1.6, cabFront - 1.585, 0.6, 2.4, cx, C.trim);
  P.sideRects(cabRear + 0.05, cabRear + 0.065, 0.6, 2.4, cx, C.trim);
  P.sideRects(cabRear + 0.18, cabRear + 0.36, 1.45, 1.49, cx + 0.004, C.trim);
  for (const s of [-1, 1]) {
    P.box(s * ((W - 0.1) / 2 + 0.05), 0.45, -(cabFront - 1.95), 0.12, 0.05, 0.42, C.trim);    // step
    P.box(s * ((W - 0.1) / 2 + 0.12), 2.0, -(cabFront - 0.75), 0.24, 0.035, 0.035, C.trim);   // stalk
    P.box(s * ((W - 0.1) / 2 + 0.24), 1.85, -(cabFront - 0.75), 0.03, 0.42, 0.03, C.trim);
    P.box(s * ((W - 0.1) / 2 + 0.26), 1.75, -(cabFront - 0.8), 0.1, 0.36, 0.06, C.trim);
    P.endRect(1, s * ((W - 0.1) / 2 + 0.26), 1.75, 0.08, 0.32, -(cabFront - 0.8) + 0.031, C.mirror);
    P.endRect(-1, s * (W / 2 - 0.2), 0.75, 0.2, 0.08, cabFront + 0.026, C.amber, { lamp: 5 });
    // fuel tank (one side), mudguards behind the rear axles
    P.sideRect(s, -h + 0.7, -h + 1.0, 0.25, 0.95, W / 2 - 0.05, C.liner);
  }
  P.add(new THREE.CylinderGeometry(0.26, 0.26, 0.9, 8).rotateX(Math.PI / 2).translate(-(W / 2 - 0.4), 0.62, -(cabRear - 0.7)), C.tank);
  for (let k = -2; k <= 2; k++) P.box(k * 0.32, 2.51, -(cabRear + 0.4), 0.08, 0.05, 0.05, C.amber, { lamp: 7 });
  // grille bars
  for (let k = -2; k <= 2; k++) P.endRect(-1, 0, 1.15 + k * 0.045, W * 0.42, 0.014, cabFront - 0.014, C.trim);
  P.endRect(-1, 0, 0.75, 0.52, 0.12, cabFront + 0.026, C.plate);
  // cargo box: side ribs, top and bottom rails, corner posts, rear doors with bars and hinges
  const ribs = Math.round(boxLen / 0.62);
  for (let k = 1; k < ribs; k++) {
    const u = -(boxMid) - boxLen / 2 + (k * boxLen) / ribs;
    P.sideRects(u - 0.03, u + 0.03, 1.07, H - 0.08, W / 2 + 0.004, C.boxRib);
  }
  P.sideRects(-h + 0.05, cabRear - 0.15, H - 0.09, H, W / 2 + 0.006, C.boxRail);
  for (const sd of [-1, 1]) {
    P.box(sd * (W / 2 - 0.02), (0.95 + H) / 2, h - 0.05, 0.08, H - 0.95, 0.08, C.boxRail);
    for (const y of [1.4, 2.2, 2.95]) P.endRect(1, sd * (W / 2 - 0.12), y, 0.12, 0.1, h - 0.05 + 0.006, C.steel);
  }
  P.endRect(1, 0, (0.95 + H) / 2, 0.02, H - 1.05, h - 0.05 + 0.006, C.trim);
  for (const x of [-0.75, -0.25, 0.25, 0.75]) P.endRect(1, x, (1.1 + H) / 2, 0.035, H - 1.2, h - 0.05 + 0.01, C.steel);
  P.box(0, 0.55, h - 0.15, W - 0.3, 0.12, 0.1, C.bumper);                                  // underride bar
  for (const sd of [-1, 1]) P.box(sd * (W / 2 - 0.5), 0.75, h - 0.25, 0.08, 0.35, 0.08, C.bumper);
  P.endRect(1, 0, 0.55, 0.5, 0.12, h - 0.096, C.plate);
  return P.build();
}

// ---- buses -------------------------------------------------------------------------------------
// The 40 ft low-floor bus (city bus and university shuttle share it; the 60 ft articulated
// shuttle has its own front and trailing sections). Survey b5: off-white body (instance paint),
// sill band carried round front and rear (paint 2: the band colour per instance), dark grey skirt,
// dark window ribbon, light grey roof; kerb-side doors only: a single leaf ahead of the front axle,
// a double leaf about two thirds back. Two roof variants (VARIANT.cng / hybrid, picked per
// instance): the CNG full-length low fairing, or the hybrid pack behind the front door plus a
// cooling unit at the back. Displays (survey: amber-on-black, above the windscreen, kerb side
// behind the front door, a small one at the rear) are blank amber fields, dim at night.
function busBody(P, L, W, H, { front = true, rearDoor = -0.66, rearLamps = true, near = false, wheelU = [] } = {}) {
  const h = L / 2;
  const fz = front ? h : h - 0.05, bz = -h; // u forward of centre
  const r = 0.5, ra = r + 0.08, arches = near ? wheelU.map((u) => [u, r, ra]) : [];
  const bottom = (a, b) => [[a, 0.32], ...archPath(a, b, 0.32, arches), [b, 0.32]];
  P.profile(front
    ? [...bottom(bz, fz - 0.05), [fz, 0.6], [fz, 2.55], [fz - 0.12, H - 0.05], [fz - 0.25, H], [bz + 0.15, H], [bz, H - 0.15]]
    : [...bottom(bz, fz), [fz, H], [bz + 0.15, H], [bz, H - 0.15]], W, 0, { paint: 1 });
  // skirt and sill band, round the sides and ends
  const sMid = -(fz + bz) / 2, sLen = L - 0.1;
  if (near) {
    for (const sd of [-1, 1]) {
      P.side(sd, bandPts(bz + 0.05, fz - 0.05, 0.32, 0.77, arches), W / 2 + 0.008, C.bumper);
      P.side(sd, bandPts(bz + 0.05, fz - 0.05, 0.77, 1.07, arches), W / 2 + 0.01, 0, { paint: 2 });
    }
  } else {
    for (const sd of [-1, 1]) {
      P.box(sd * (W / 2 + 0.008), 0.54, sMid, 0.02, 0.44, sLen, C.bumper);
      P.box(sd * (W / 2 + 0.01), 0.92, sMid, 0.02, 0.3, sLen, 0, { paint: 2 });
    }
  }
  for (const sd of [-1, 1]) P.box(sd * (W / 2 + 0.012), 1.95, sMid + (front ? 0.35 : 0), 0.02, 1.15, L - (front ? 2.4 : 1.4), C.glass, { lamp: 4 });
  const fDoorU = fz - 1.35, rDoorU = fz + rearDoor * L;
  if (front) {
    P.box(0, 0.54, -fz - 0.008, W - 0.05, 0.44, 0.02, C.bumper);
    P.box(0, 0.92, -fz - 0.01, W - 0.05, 0.3, 0.02, 0, { paint: 2 });
    P.box(0, 1.8, -fz - 0.012, W - 0.25, 1.45, 0.02, C.glass);                      // raked windscreen
    P.box(0, 2.78, -fz - 0.02, W - 0.4, 0.34, 0.03, C.dest, near ? { lamp: 6 } : {}); // destination display
    P.box(0, 0.42, -fz - 0.03, W - 0.05, 0.25, 0.1, C.bumper);                        // bumper shelf
    for (const sd of [-1, 1]) P.box(sd * (W / 2 - 0.3), 0.72, -fz - 0.02, 0.32, 0.16, 0.06, C.head, { lamp: 1 });
    // front door: single leaf ahead of the front axle (kerb side, +x)
    P.box(W / 2 + 0.016, 1.45, -fDoorU, 0.02, 2.3, 1.05, C.door);
  }
  if (rearLamps) {
    P.box(0, 0.54, -bz + 0.008, W - 0.05, 0.44, 0.02, C.bumper);
    P.box(0, 0.92, -bz + 0.01, W - 0.05, 0.3, 0.02, 0, { paint: 2 });
    P.box(0, 2.0, -bz + 0.012, W - 0.5, 0.75, 0.02, C.glass, { lamp: 4 });
    P.box(0, 0.42, -bz + 0.03, W - 0.05, 0.25, 0.1, C.bumper);
    for (const sd of [-1, 1]) P.box(sd * (W / 2 - 0.2), 1.0, -bz + 0.02, 0.2, 0.35, 0.06, C.tail, { lamp: 2 });
  }
  // rear double door, and the plain light rectangle a wrap leaves low between the doors
  if (rearDoor != null) P.box(W / 2 + 0.016, 1.45, -rDoorU, 0.02, 2.3, 1.3, C.door);
  if (front && rearDoor != null) P.box(W / 2 + 0.014, 1.12, -(fDoorU + rDoorU) / 2, 0.02, 0.32, 1.4, 0xe6e6e1);
  // roof (unpainted light grey)
  P.box(0, H + 0.01, -(fz + bz) / 2, W - 0.3, 0.04, L - 0.4, C.roof);
  if (!near) return;

  // ---- NEAR detail ----
  const sx = W / 2 + 0.026;
  for (const [u] of arches) P.liner(u, r, ra - 0.005, 0.32, W - 0.006);
  // window pillars over the ribbon, skipping the doors
  const w0 = bz + 0.9, w1 = fz - (front ? 1.6 : 0.75), doorsU = [front ? [fDoorU - 0.6, fDoorU + 0.6] : null, rearDoor != null ? [rDoorU - 0.72, rDoorU + 0.72] : null].filter(Boolean);
  const nP = Math.max(1, Math.round((w1 - w0) / 1.3));
  for (let k = 0; k <= nP; k++) {
    const u = w0 + ((w1 - w0) * k) / nP;
    for (const sd of [-1, 1]) {
      if (sd > 0 && doorsU.some(([a, b]) => u > a && u < b)) continue;
      P.sideRect(sd, u - 0.05, u + 0.05, 1.38, 2.52, sx, 0, { paint: 1 });
    }
  }
  // doors: dark frame, two glass panes per leaf, centre seam on the double door
  const door = (u, w, leaves) => {
    const lw = w / leaves;
    for (let k = 0; k < leaves; k++) {
      const c = u - w / 2 + lw * (k + 0.5);
      P.sideRect(1, c - lw / 2 + 0.07, c + lw / 2 - 0.07, 1.25, 2.45, W / 2 + 0.03, C.glass);
      P.sideRect(1, c - lw / 2 + 0.07, c + lw / 2 - 0.07, 0.55, 1.15, W / 2 + 0.03, C.glass);
    }
    if (leaves > 1) P.sideRect(1, u - 0.012, u + 0.012, 0.32, 2.58, W / 2 + 0.034, C.trim);
    P.sideRect(1, u - w / 2 - 0.04, u - w / 2, 0.32, 2.62, W / 2 + 0.03, C.doorFrame);
    P.sideRect(1, u + w / 2, u + w / 2 + 0.04, 0.32, 2.62, W / 2 + 0.03, C.doorFrame);
  };
  if (front) door(fDoorU, 1.05, 1);
  if (rearDoor != null) door(rDoorU, 1.3, 2);
  if (front) {
    const fzz = fz + 0.025;
    // kerb-side display behind the front door
    P.sideRect(1, fDoorU - 1.3, fDoorU - 0.65, 2.25, 2.48, sx + 0.002, C.dest, { lamp: 6 });
    // windscreen frame and wipers, indicators, a second lamp pair, blank plate, bumper corners
    P.endRect(-1, 0, 1.07, W - 0.25, 0.04, fzz, C.trim);
    P.endRect(-1, 0, 2.55, W - 0.25, 0.04, fzz, C.trim);
    for (const sd of [-1, 1]) {
      P.add(new THREE.PlaneGeometry(0.03, 0.75).rotateZ(sd * 0.5).rotateY(Math.PI).translate(sd * 0.45, 1.4, -fzz - 0.004), C.trim);
      P.endRect(-1, sd * (W / 2 - 0.62), 0.72, 0.18, 0.12, fzz + 0.0, C.head, { lamp: 1 });
      P.endRect(-1, sd * (W / 2 - 0.12), 0.72, 0.12, 0.12, fzz + 0.0, C.amber, { lamp: 5 });
      // mirror on a stalk: arm forward from the roof corner, then the head hanging down
      P.box(sd * (W / 2 + 0.05), 2.62, -(fz - 0.1), 0.18, 0.04, 0.04, C.trim);
      P.box(sd * (W / 2 + 0.12), 2.62, -(fz + 0.18), 0.04, 0.04, 0.58, C.trim);
      P.box(sd * (W / 2 + 0.12), 2.45, -(fz + 0.45), 0.04, 0.38, 0.04, C.trim);
      P.box(sd * (W / 2 + 0.16), 2.12, -(fz + 0.45), 0.2, 0.42, 0.08, C.trim);
      P.endRect(1, sd * (W / 2 + 0.16), 2.12, 0.16, 0.38, fz + 0.45 - 0.041, C.mirror);
    }
    P.endRect(-1, 0, 0.45, 0.52, 0.12, fz + 0.085, C.plate);
  }
  if (rearLamps) {
    // engine louvres, tail lamp clusters, the small rear display, plate
    for (let k = 0; k < 5; k++) P.endRect(1, 0, 1.18 + k * 0.08, W - 0.9, 0.035, -bz + 0.004, C.louvre);
    P.endRect(1, 0, 2.48, 0.7, 0.16, -bz + 0.004, C.dest, { lamp: 6 });
    for (const sd of [-1, 1]) {
      P.endRect(1, sd * (W / 2 - 0.2), 1.27, 0.2, 0.16, -bz + 0.006, C.amber, { lamp: 5 });
      P.endRect(1, sd * (W / 2 - 0.2), 0.72, 0.2, 0.12, -bz + 0.024, C.reverse);
    }
    P.endRect(1, 0, 0.45, 0.52, 0.12, -bz + 0.085, C.plate);
  }
  // roof: two escape hatches
  for (const u of [0.25 * L, -0.15 * L]) if (u > bz + 1 && u < fz - 1) P.box(0, H + 0.05, -u, 0.8, 0.05, 0.8, C.roofPod);
}
/** The two roof variants on the 40 ft bus (or a section; u0/u1 range). */
function busRoof(P, L, W, H, near) {
  const h = L / 2;
  P.box(0, H + 0.2, 0.6, W - 0.7, 0.36, L - 2.6, C.roofPod, { variant: VARIANT.cng });          // CNG fairing
  P.box(0, H + 0.24, -(h - 3.4), W - 0.6, 0.46, 2.6, C.roofPod, { variant: VARIANT.hybrid });   // hybrid pack
  P.box(0, H + 0.18, h - 1.3, W - 0.8, 0.34, 1.6, C.roofPod, { variant: VARIANT.hybrid });      // cooling
  if (!near) return;
  // grilles on the cooling unit and the fairing's front ramp
  for (let k = -1; k <= 1; k++) P.topRect(k * 0.45, H + 0.352, h - 1.3, 0.32, 1.2, C.louvre, { variant: VARIANT.hybrid });
  for (let k = -1; k <= 1; k++) P.topRect(k * 0.5, H + 0.382, 0.6 + (L - 2.6) / 2 - 1.2, 0.36, 1.4, C.louvre, { variant: VARIANT.cng });
}
function bus(T, near) {
  const P = new Parts(), L = T.len, W = T.wid, H = T.hei, h = L / 2;
  const wheelU = [h - 2.6, -h + 3.2];
  busBody(P, L, W, H, { rearDoor: -0.66, near, wheelU });
  for (const sd of [-1, 1]) for (const u of wheelU) {
    if (near) P.wheelNear(u, sd, 0.5, 0.3, W / 2 - 0.2, { spokes: 0, rim: C.steel });
    else P.wheel(u, sd, 0.5, 0.3, W / 2 - 0.2);
  }
  busRoof(P, L, W, H, near);
  return P.build();
}
/** NEAR front section of the 60 ft articulated shuttle: front single door, mid double door, front
 *  and middle axles, the rear closed by a dark end wall under the bellows. Centred on its length. */
function articFront() {
  const T = TYPES[ARTIC], P = new Parts(), W = T.wid, H = T.hei, L = ARTIC_FRONT, h = L / 2;
  const wheelU = [h - 2.6, -h + 1.7];
  busBody(P, L, W, H, { rearDoor: -0.6, rearLamps: false, near: true, wheelU });
  P.endRect(1, 0, H / 2 + 0.15, W - 0.1, H - 0.3, h + 0.002, C.bellows);
  for (const sd of [-1, 1]) for (const u of wheelU) P.wheelNear(u, sd, 0.5, 0.3, W / 2 - 0.2, { spokes: 0, rim: C.steel });
  busRoof(P, L, W, H, true);
  const g = P.build(); g.computeBoundingSphere();
  return g;
}
/** The trailing section of the 60 ft articulated shuttle: bellows at the front (local -z), a
 *  double door, the rear axle and the rear end. Placed by src/traffic.js behind the pivot. */
export function buildArticRearGeometry(near = false) {
  const T = TYPES[ARTIC], P = new Parts(), W = T.wid, H = T.hei;
  const L = T.len - ARTIC_FRONT, h = L / 2;
  // bellows: black ribbed concertina over the first 0.9 m (NEAR: twice the ribs, a turntable skirt)
  const ribs = near ? 8 : 4, step = 0.88 / ribs;
  for (let k = 0; k < ribs; k++) P.box(0, H / 2 + 0.25, -h + 0.06 + step / 2 + k * step, W - 0.12 - (k % 2) * 0.1, H - 0.4, step * 0.75 + (k % 2) * step * 0.25, k % 2 ? C.bellows : C.bellows2);
  if (near) P.box(0, 0.32, -h + 0.45, W - 0.5, 0.2, 0.9, C.chassis);
  const P2 = new Parts();
  const wheelU = [-(h - 2.0) + 0.45];   // in P2's frame (shifted 0.45 m back below)
  busBody(P2, L - 0.9, W, H, { front: false, rearDoor: -0.45, near, wheelU });
  const g2 = P2.build(); g2.translate(0, 0, 0.45);
  P.list.push(g2);
  for (const sd of [-1, 1]) {
    if (near) P.wheelNear(-(h - 2.0), sd, 0.5, 0.3, W / 2 - 0.2, { spokes: 0, rim: C.steel });
    else P.wheel(-(h - 2.0), sd, 0.5, 0.3, W / 2 - 0.2);
  }
  const g = P.build(); g.computeBoundingSphere();
  return g;
}

const BUILDERS = { sedan: carType('sedan'), hatchback: carType('hatchback'), suv: carType('suv'), pickup, van, boxtruck, bus };

/** FAR geometry of a type (near = false), or the NEAR one. */
export function buildVehicleGeometry(typeIndex, near = false) {
  if (typeIndex === ARTIC) return buildArticRearGeometry(near);
  const T = TYPES[typeIndex];
  const g = BUILDERS[T.name](T, near);
  g.computeBoundingSphere();
  return g;
}

const VERT_PARS = `#include <common>
attribute float aPaint;
attribute float aLamp;
attribute float aVar;
#ifdef USE_BATCHING
uniform highp sampler2D uVData;
#else
attribute float iBrake;
attribute vec4 iExtra;
#endif
uniform float uNight;
uniform float uBlink;
varying vec3 vLampE;`;
const VERT_COLOR = `
vec3 vehPaint = vec3(1.0), vehBand = vec3(1.0);
float vehBrake = 0.0, vehVar = 0.0;
#ifdef USE_BATCHING
{
  int vw = textureSize(uVData, 0).x, j = int(getIndirectIndex(gl_DrawID)) * 2;
  vec4 d0 = texelFetch(uVData, ivec2(j % vw, j / vw), 0);
  vec4 d1 = texelFetch(uVData, ivec2((j + 1) % vw, (j + 1) / vw), 0);
  vehPaint = d0.rgb; vehBrake = d0.a; vehBand = d1.rgb; vehVar = d1.a;
}
#else
vehBrake = iBrake; vehBand = iExtra.rgb; vehVar = iExtra.w;
#ifdef USE_INSTANCING_COLOR
vehPaint = instanceColor.rgb;
#endif
#endif
int vehBits = int(vehVar + 0.5);
vColor = vColor * 0.0 + 1.0;
#ifdef USE_COLOR
  vColor.rgb *= color.rgb;
#endif
vec3 vehAccent = (vehBits & 4) != 0 ? vec3(0.03) : vehPaint;
vColor.rgb *= aPaint > 2.5 ? vehAccent : aPaint > 1.5 ? vehBand : mix(vec3(1.0), vehPaint, aPaint);
vLampE = vec3(0.0);
bool vehHaz = vehBrake > 1.5;
if (vehBrake < -0.5) {} // parked: lamps off
else if (vehHaz && ((aLamp > 0.5 && aLamp < 2.5) || (aLamp > 4.5 && aLamp < 5.5))) vLampE = vec3(1.0, 0.55, 0.08) * uBlink * (0.9 + 1.4 * uNight); // hazards
else if (aLamp > 0.5 && aLamp < 1.5) vLampE = vec3(1.0, 0.93, 0.78) * (0.12 + 2.2 * uNight);
else if (aLamp > 1.5 && aLamp < 2.5) vLampE = vec3(1.0, 0.05, 0.03) * (0.04 + 0.9 * uNight + vehBrake * (0.55 + 1.6 * uNight));
else if (aLamp > 3.5 && aLamp < 4.5) vLampE = vec3(0.95, 0.88, 0.7) * 0.55 * uNight;
else if (aLamp > 5.5 && aLamp < 6.5) vLampE = vec3(1.0, 0.6, 0.16) * (0.012 + 0.32 * uNight);
else if (aLamp > 6.5) vLampE = vec3(1.0, 0.5, 0.08) * 0.9 * uNight;
`;

/**
 * The vehicle material. `batched`: the NEAR BatchedMesh's copy (per-instance data from the uVData
 * texture). Pass `uniforms` to share uNight / uBlink with another copy.
 */
export function createVehicleMaterial({ batched = false, uniforms = null, data = null } = {}) {
  uniforms = uniforms ?? { uNight: { value: 0 }, uBlink: { value: 0 } };
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = uniforms.uNight; sh.uniforms.uBlink = uniforms.uBlink;
    if (batched) sh.uniforms.uVData = { value: data };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', VERT_PARS)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
if (aVar > 0.5 && (int(aVar + 0.5) & vehBits) == 0) transformed = vec3(0.0); // a part of another variant`)
      .replace('#include <color_vertex>', VERT_COLOR);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vLampE;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += vLampE;`);
  };
  m.customProgramCacheKey = () => (batched ? 'traffic-vehicle-near' : 'traffic-vehicle');
  m.userData.uniforms = uniforms;
  return m;
}

/**
 * One BatchedMesh (one multi-draw call) for every NEAR vehicle and for the FAR versions of the
 * rarer types (BATCH_FAR_FROM.. : pickup, van, box truck, bus, artic), so those cost no draw call
 * of their own. Geometry slots: 0..7 the NEAR versions of TYPES (7 the artic's trailing section),
 * NEAR_ARTIC_FRONT the artic's NEAR front section, then BATCH_FAR0 + (type - BATCH_FAR_FROM) the
 * FAR versions. Per frame: begin(), put(...) for each vehicle (false when full: use the
 * InstancedMesh), end().
 */
export function createVehicleBatch(uniforms, capacity) {
  const geos = TYPES.map((_, k) => buildVehicleGeometry(k, true));
  geos.push(articFront());
  for (let k = BATCH_FAR_FROM; k < TYPES.length; k++) geos.push(buildVehicleGeometry(k));
  let maxV = 0;
  for (const g of geos) maxV += g.attributes.position.count;
  const TW = 64, rows = Math.ceil((capacity * 2) / TW);
  const data = new Float32Array(TW * rows * 4);
  const tex = new THREE.DataTexture(data, TW, rows, THREE.RGBAFormat, THREE.FloatType);
  tex.needsUpdate = true;
  const material = createVehicleMaterial({ batched: true, uniforms, data: tex });
  const mesh = new THREE.BatchedMesh(capacity, maxV, 0, material);
  mesh.name = 'traffic-batch';
  mesh.frustumCulled = false;            // src/traffic.js culls each vehicle before it is put
  mesh.perObjectFrustumCulled = false;
  mesh.sortObjects = false;
  const ids = geos.map((g) => mesh.addGeometry(g));
  const tris = geos.map((g) => g.attributes.position.count / 3);
  for (let i = 0; i < capacity; i++) { mesh.addInstance(ids[0]); mesh.setVisibleAt(i, false); }
  const geoOf = new Int16Array(capacity), shown = new Uint8Array(capacity), m4 = new THREE.Matrix4();
  let n = 0, nearN = 0, prev = 0, triCount = 0;
  return {
    mesh, tris,
    begin() { n = 0; nearN = 0; triCount = 0; },
    /** y, py: height of the road there and its slope along the vehicle (rise per metre ahead). g: geometry slot; paint, band: THREE.Color; brake as iBrake; bits: variant bits; sz: length scale. */
    put(g, x, y, z, h, py, paint, brake, band, bits, sz = 1) {
      if (n >= capacity) return false;
      const k = n++, c = Math.cos(h), s = Math.sin(h);
      // leaned along its length by a shear: the slopes are a few per cent
      m4.set(c, 0, s * sz, x, 0, 1, -py * sz, y, -s, 0, c * sz, z, 0, 0, 0, 1);
      mesh.setMatrixAt(k, m4);
      if (geoOf[k] !== g) { mesh.setGeometryIdAt(k, ids[g]); geoOf[k] = g; }
      if (!shown[k]) { mesh.setVisibleAt(k, true); shown[k] = 1; }
      const o = k * 8;
      data[o] = paint.r; data[o + 1] = paint.g; data[o + 2] = paint.b; data[o + 3] = brake;
      data[o + 4] = band.r; data[o + 5] = band.g; data[o + 6] = band.b; data[o + 7] = bits;
      triCount += tris[g];
      if (g < BATCH_FAR0) nearN++;
      return true;
    },
    end() {
      for (let k = n; k < prev; k++) if (shown[k]) { mesh.setVisibleAt(k, false); shown[k] = 0; }
      prev = n;
      if (n) tex.needsUpdate = true;
      mesh.visible = n > 0;
    },
    get count() { return n; },
    get near() { return nearN; },
    get triangles() { return triCount; },
  };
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
  const iY = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1); // height of the road there
  iY.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('iA', iA); g.setAttribute('iB', iB); g.setAttribute('iY', iY);
  g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uNight: { value: 0 } }]),
    vertexShader: /* glsl */ `
attribute float aKind;
attribute vec4 iA;
attribute vec4 iB;
attribute float iY;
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
  vec4 mvPosition = modelViewMatrix * vec4(p.x, iY + 0.17, p.y, 1.0);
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
  return { mesh, iA, iB, iY, geometry: g, material: mat };
}

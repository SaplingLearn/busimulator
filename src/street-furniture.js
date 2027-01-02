// Street furniture along the sidewalks: fire hydrants, trash and recycling bins, parking pay
// stations, bollards at footpath mouths, free-paper boxes, signal / utility cabinets, post boxes,
// bike hoops, street-name blades (on lamp poles or their own posts) and parking / speed sign posts.
// Placement is src/street-furniture-place.js (procedural from ground.json and the road network,
// fixed seed); this file draws it and makes the solid pieces stop the player.
//
// Contract (docs/plan-life-and-light.md): createStreetFurniture(ctx, extra) -> { update(dt, ctx), stats() }
//   extra.cityLights  the lamps (blades mount on them, nothing stands in them)
//   extra.places      src/people-places.js places (their racks, benches, docks and waiting spots
//                     are kept clear)
//
// Drawing: ONE ChunkedBatch (src/chunks.js; one multi-draw call where WEBGL_multi_draw exists),
// flat vertex colours, MeshLambertMaterial, no textures. The items are cut into CELL m squares; each
// square has a near geometry (the full shapes) and a far one (a plain box per solid item, nothing
// for thin things). culling.js draws a square's near geometry only when the square is within
// NEAR_FAR m of the camera, its far geometry from there to FAR m, and neither beyond FAR (also in
// the fog-free ?view=top: the bands are `always`). It also does the frustum and occlusion tests.
// Per frame update() only sets the night level (pay station screens glow after dark) and counts
// for F3; no allocation.
//
// Collision: every solid item (hydrant, bin, pay station, bollard, paper box, cabinet, post box)
// is a closed ring of thin walls added with collision.addWalls() (kind 'street-furniture'), the way
// src/transit.js adds its shelter walls: they come from ground.json and the road network, not from
// the collision bake's inputs, so they are not baked (and `npm run collision` is not affected).
//
// Sizes and colours are ESTIMATE (generic forms of each type) unless marked READ in the comments;
// no lettering, logos or marks on anything: plates, blades, screens and box fronts are blank.

import { meltBeforeLens } from './lens-way.js';
import { GONE_GLSL, createLightThings, gone, goneDepth } from './light-things.js';
import * as THREE from 'three';
import { baked, breathe } from './baked.js';
import { ChunkedBatch } from './chunks.js';
import { Pen, toneAt } from './furniture/shared.js';
import { payParts, signLayout, signpostParts } from './street-signs.js';
import { LAMP_LOOKS } from './lamp-looks.js';
import { FURNITURE_TYPES, placeStreetFurniture, streetFurnitureAvoidList, streetFurnitureWalls, SF_SIGN } from './street-furniture-place.js';
import { addWallsSlowly } from './collision.js';
import { snowy } from './snow.js';

// ---- Tunables ------------------------------------------------------------------------------
export const STREET_FURNITURE = {
  cell: 40,        // m: culling squares
  nearFar: 65,     // m: full shapes up to here (to the nearest point of a square)
  far: 140,        // m: cheap boxes up to here, nothing beyond
  shade: 120,      // m: shadows of thin posts and of the street lamps up to here
  bladePost: 2.6,  // m: lower blade on its own post (ESTIMATE)
  bladeLamp: 3.3,  // m: lower blade on a street lamp pole, on a short bracket (ESTIMATE)
  colors: {
    pay: 0x3a3e44, payScreen: 0x2a4258, payPlate: 0x8c9196, payGlow: 0x9cc8e8,
    cabinet: [0x9ba1a6, 0xbcc2c6], cabinetDoor: [0x8f959a, 0xadb3b7], plinth: 0xb5b0a6, louvre: 0x5a5f64, // READ: grey or stainless
    post: 0x2a2c2e, galv: 0x9ea3a6,
    blade: 0x1d6b3a, bladeEdge: 0xeeeeea,            // READ: green street-name blades (blank here)
    plate: 0xefefea, plateGreen: 0x2f7d4a, plateRed: 0xb8322a, plateBack: 0x2a2c2e,
  },
};

// ---- geometry: templates of flat-coloured triangles ------------------------------------------
// A template is { pos, nrm, col } (Float32Arrays, non-indexed). Faces looking straight down are
// dropped (nobody sees the underside of anything standing on the ground).
const _c = new THREE.Color();
function streetFurnitureTemplate(parts) {
  const P = [], N = [], C = [], G = [];
  for (const [geo, hex, glow = 0] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    _c.setHex(hex);
    for (let t = 0; t < p.length; t += 9) {
      if (n[t + 1] < -0.99 && n[t + 4] < -0.99 && n[t + 7] < -0.99) continue;
      for (let k = 0; k < 9; k += 3) {
        P.push(p[t + k], p[t + k + 1], p[t + k + 2]);
        N.push(n[t + k], n[t + k + 1], n[t + k + 2]);
        C.push(_c.r, _c.g, _c.b);
        G.push(glow);
      }
    }
    g.dispose(); geo.dispose();
  }
  return { pos: new Float32Array(P), nrm: new Float32Array(N), col: new Float32Array(C), glow: new Float32Array(G), tris: P.length / 9 };
}
const box = (sx, sy, sz, x, y, z, rotY = 0) => {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  if (rotY) g.rotateY(rotY);
  return g.translate(x, y, z);
};
/** box standing on y0 (its bottom), centred at x, z */
const boxOn = (sx, sy, sz, x, y0, z) => box(sx, sy, sz, x, y0 + sy / 2, z);
const cyl = (rt, rb, h, sides, x, y0, z, open = false) => new THREE.CylinderGeometry(rt, rb, h, sides, 1, open).translate(x, y0 + h / 2, z);
function buildTemplates() {
  const K = STREET_FURNITURE.colors;
  const T = {};
  // pay places: slim pole meter or slant-top kiosk (src/street-signs.js)
  T.pay = [0, 1].map((v) => streetFurnitureTemplate(payParts(v)));
  T.payFar = [[0.17, 0.12, 0.75, 0.75], [0.35, 0.3, 0, 1.45]].map(([w, d, y, h]) => streetFurnitureTemplate([[boxOn(w, h, d, 0, y, 0), 0x1c1d1f]]));
  // signal / utility cabinet, head high (READ), grey or stainless (READ): pad, body, a roof that falls to
  // the back and hangs over the front, one full door, louvres under the roof edge and low in the door.
  // tools/streets/parts/control_cabinets.mjs lays the close-up pieces 3 to 6 mm outside these faces.
  const cabinetRoof = () => new THREE.ExtrudeGeometry( // drawn as (-z, y), then turned to lie along x
    new THREE.Shape([[0.28, 1.46], [-0.262, 1.5], [-0.31, 1.535], [-0.31, 1.6], [0.28, 1.51]].map(([x, y]) => new THREE.Vector2(x, y))),
    { depth: 0.98, bevelEnabled: false }).translate(0, 0, -0.49).rotateY(Math.PI / 2);
  T.cabinet = [0, 1].map((i) => streetFurnitureTemplate([
    [boxOn(0.98, 0.11, 0.6, 0, 0, 0), K.plinth],
    [boxOn(0.9, 1.395, 0.52, 0, 0.11, 0), K.cabinet[i]],
    [cabinetRoof(), K.cabinet[i]],
    [boxOn(0.8, 1.22, 0.02, 0, 0.17, 0.26), K.cabinetDoor[i]],
    [boxOn(0.5, 0.14, 0.02, 0, 0.26, 0.27), K.louvre],
    [boxOn(0.74, 0.06, 0.01, 0, 1.415, 0.259), K.louvre],
  ]));
  T.cabinetFar = [0, 1].map((i) => streetFurnitureTemplate([
    [boxOn(1.0, 0.12, 0.62, 0, 0, 0), K.plinth],
    [boxOn(0.9, 1.37, 0.54, 0, 0.12, 0), K.cabinet[i]],
    [cabinetRoof(), K.cabinet[i]],
  ]));
  // sign posts: a post and blank plates facing along the street (thin across x)
  const plate = (y, band) => [
    [boxOn(0.02, 0.46, 0.31, 0.035, y, 0), K.plateBack],
    [boxOn(0.03, 0.42, 0.27, 0.035, y + 0.02, 0), K.plate],
    ...(band ? [[boxOn(0.034, 0.1, 0.27, 0.035, y + 0.32, 0), band]] : []),
  ];
  T.sign = [];
  T.sign[SF_SIGN.parking] = streetFurnitureTemplate([[boxOn(0.05, 2.6, 0.05, 0, 0, 0), K.galv], ...plate(2.05, K.plateGreen)]);
  T.sign[SF_SIGN.parkingEnd] = streetFurnitureTemplate([[boxOn(0.05, 2.6, 0.05, 0, 0, 0), K.galv], ...plate(2.08, K.plateGreen), ...plate(1.56, K.plateRed)]);
  T.sign[SF_SIGN.speed] = streetFurnitureTemplate([[boxOn(0.05, 2.6, 0.05, 0, 0, 0), K.galv], ...plate(2.08, null), ...plate(1.56, null)]); // READ: stacked two to a post
  return T;
}
/** two blank street-name blades (long side along local z), each turned to its own street */
function bladeParts(K, y, a1, a2, offset) {
  const parts = [];
  [[a1, y + 0.2], [a2, y]].forEach(([a, yy]) => {
    parts.push([box(0.025, 0.22, 0.92, 0, yy, offset).rotateY(a), K.bladeEdge]);
    parts.push([box(0.035, 0.17, 0.86, 0, yy, offset).rotateY(a), K.blade]);
    if (offset) parts.push([box(0.04, 0.04, offset + 0.1, 0, yy + 0.13, offset / 2).rotateY(a), K.post]);
  });
  return parts;
}

// ---- shadows of what is thinner than a dot of the shadow map (0.13 m): a post would throw none, and its plates a loose
// blot. A stouter stand-in goes into the shadow map alone; the lamps' own batch throws none, so theirs are here too.
const SHADE = 0.1;
/** three-sided bars from a to b, r round their middle, and flat plates, as a template */
function shadeTemplate(bars, plates = []) {
  const P = [], N = [], tri = (a, b, c) => { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], L = Math.hypot(...n) || 1; for (const p of [a, b, c]) { P.push(...p); N.push(n[0] / L, n[1] / L, n[2] / L); } };
  for (const [a, b, r = SHADE] of bars) {
    const d = b.map((v, i) => v - a[i]), up = Math.abs(d[1]) > Math.abs(d[2]), at = (p, k) => { const t = (k / 3) * Math.PI * 2, c = Math.cos(t) * r, s = Math.sin(t) * r; return up ? [p[0] + s, p[1], p[2] + c] : [p[0] + c, p[1] + s, p[2]]; }, turn = (up ? d[1] : d[2]) > 0;
    for (let k = 0; k < 3; k++) { const q = [at(a, k), at(a, k + 1), at(b, k + 1), at(b, k)]; if (!turn) q.reverse(); tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); }
  }
  for (const q of plates) for (const p of [q, [...q].reverse()]) { tri(p[0], p[1], p[2]); tri(p[0], p[2], p[3]); }
  const n = P.length / 3; return { pos: new Float32Array(P), nrm: new Float32Array(N), col: new Float32Array(P.length), glow: new Float32Array(n), shade: true };
}
/** A lamp as its shadow has it: post, arm, lantern and banners (+z away from the road, as in src/lamp-models.js). */
function lampShade(look, banner) {
  const L = LAMP_LOOKS[look], A = L.arm, T = L.lantern, H = L.post.at(-1)[1], z = A ? -A.reach : 0, y = (T.y0 + T.y1) / 2, r = T.r, l = T.long ? T.long / 2 : r;
  const flat = [[-r, y, z - l], [-r, y, z + l], [r, y, z + l], [r, y, z - l]], cloth = (k) => [[0, 4.3, k * 0.13], [0, 4.3, k * 1.04], [0, 5.82, k * 1.04], [0, 5.82, k * 0.13]];
  return shadeTemplate([[[0, 0, 0], [0, H, 0]], ...(A ? [[[0, A.y, 0], [0, A.y + A.rise, z], 0.07]] : [])], [flat, [[-r, T.y0, z], [r, T.y0, z], [r, T.y1, z], [-r, T.y1, z]], ...(banner ? [cloth(1), cloth(-1)] : [])]);
}

// ---- the system ------------------------------------------------------------------------------
export async function createStreetFurniture(ctx, extra = {}) {
  const t0 = performance.now();
  const SF = STREET_FURNITURE, K = SF.colors;
  const lamps = extra.cityLights?.lamps ?? null;
  const sig = ctx.signals;
  const poles = [
    ...(sig?.heads ?? []).map((h) => ({ x: h.poleX, z: h.poleZ })),
    ...(sig?.pedHeads ?? []).map((h) => ({ x: h.x, z: h.z })),
    ...(sig?.bikeHeads ?? []).map((h) => ({ x: h.x, z: h.z })),
  ];
  const items = await baked('furniture-places', () => placeStreetFurniture({
    ground: ctx.ground.data, net: ctx.roadnet, collision: ctx.collision, surface: ctx.surface ?? null, lamps, poles,
    avoid: streetFurnitureAvoidList(extra.places), places: extra.places, decks: ctx.decks ?? null,
  }));
  // what stands on a bridge or a bank stands at its height (src/streets/decks.js)
  if (ctx.decks) for (const it of items) it.y = ctx.decks.standY(it.x, it.z, 0);
  await breathe();
  const T = buildTemplates();

  // The close tier (src/streets.js) draws a part of its own for most of these. Where a cell of it is wholly in
  // place, the shape here steps aside: a texel per tier cell says so, and the vertex shader folds the shape up.
  const swapData = new Uint8Array(256 * 256), swapMap = new THREE.DataTexture(swapData, 256, 256, THREE.RedFormat, THREE.UnsignedByteType);
  swapMap.needsUpdate = true;
  const typeNames = Object.keys(FURNITURE_TYPES);
  const swapCode = (it) => typeNames.indexOf(it.t) * 65536 + (Math.floor(it.z / 25) + 128) * 256 + Math.floor(it.x / 25) + 128;
  let tier = null, tierTexel = null;
  /** With src/streets.js's system (or null), at the start and again when its file has come: until then every shape here stands. */
  function connect(streets) {
    if (!streets?.tier) return;
    tier = streets.tier;
    if (tier.pack.cell !== 25 || typeNames.length > 31) throw new Error('street-furniture: swapCode() no longer fits');
    tierTexel = Int32Array.from({ length: tier.pack.cells }, (_, c) => (tier.pack.cellZ[c] + 128) * 256 + tier.pack.cellX[c] + 128);
    for (const t of streets.replaces) uSwapped.value |= 1 << typeNames.indexOf(t);
  }
  function followTier() {
    if (!tier) return;
    let changed = false;
    for (let c = 0; c < tierTexel.length; c++) { const v = tier.fade[c] === 1 && tier.state[c] === 2 ? 255 : 0; if (swapData[tierTexel[c]] !== v) { swapData[tierTexel[c]] = v; changed = true; } }
    if (changed) swapMap.needsUpdate = true;
  }

  // near / far template per item
  const made = new Map(), draw = (d, fn, it) => { if (!fn) return null; const o = new Pen(d.of.materials); fn(o, it.v, it); return o.pos.length ? o.template() : null; };
  const pick = (it) => {
    const d = FURNITURE_TYPES[it.t];
    if (d) { // a thing of src/furniture
      const k = d.each ? it : `${it.t}/${it.v}`;
      if (!made.has(k)) made.set(k, [draw(d, d.mid, it), draw(d, d.far, it)]);
      return made.get(k);
    }
    switch (it.t) {
      case 'pay': return [T.pay[it.v & 1], T.payFar[it.v & 1]];
      case 'cabinet': return [T.cabinet[it.v & 1], T.cabinetFar[it.v & 1]];
      case 'signpost': return signpostParts(it.plates, it.v === 1).map((p) => (p ? streetFurnitureTemplate(p) : null));
      case 'sign': return [T.sign[it.v] ?? T.sign[0], null];
      case 'blade': return [streetFurnitureTemplate([[boxOn(0.06, 3.0, 0.06, 0, 0, 0), K.post], ...bladeParts(K, SF.bladePost, it.a1 - it.h, it.a2 - it.h, 0)]), null];
      case 'bladeLamp': return [streetFurnitureTemplate(bladeParts(K, SF.bladeLamp, it.a1, it.a2, 0.6)), null];
      default: return [null, null];
    }
  };

  // cells: near and far vertex lists
  const cells = new Map();
  const cellOf = (x, z) => {
    const i = Math.floor(x / SF.cell), j = Math.floor(z / SF.cell), key = i * 100003 + j;
    let c = cells.get(key);
    if (!c) cells.set(key, (c = { near: [], far: [], shade: [], nearN: 0, farN: 0, shadeN: 0 }));
    return c;
  };
  const shades = new Map();
  function shadeOf(key, make, at) { if (!shades.has(key)) shades.set(key, make()); const t = shades.get(key), c = cellOf(at.x, at.z); c.shade.push([t, at]); c.shadeN += t.pos.length; }
  for (const it of items) {
    await breathe();
    const [near, far] = pick(it);
    const c = cellOf(it.x, it.z);
    if (near) { c.near.push([near, it]); c.nearN += near.pos.length; }
    if (far) { c.far.push([far, it]); c.farN += far.pos.length; }
    const high = it.t === 'signpost' ? (it.v === 1 ? 0 : signLayout(it.plates, false).top) : it.t === 'sign' ? 2.6 : it.t === 'blade' ? 3 : 0;
    if (high) shadeOf(high.toFixed(1), () => shadeTemplate([[[0, 0, 0], [0, high, 0]]]), it);
  }
  const lights = extra.cityLights;
  for (let i = 0; i < (lights?.lampLooks?.length ?? 0); i++) shadeOf(`${lights.lampLooks[i]}/${!!lights.banners[i]}`, () => lampShade(lights.lampLooks[i], lights.banners[i]), { x: lamps[i * 4], y: lights.lampY0[i], z: lamps[i * 4 + 1], h: Math.atan2(-lights.lampDirs[i * 2], -lights.lampDirs[i * 2 + 1]) });
  function geometryOf(list, n) {
    const pos = new Float32Array(n), nrm = new Float32Array(n), col = new Float32Array(n), glow = new Float32Array(n / 3), swap = new Float32Array(n / 3).fill(-1);
    let o = 0;
    for (const [t, it] of list) {
      const c = Math.cos(it.h), s = Math.sin(it.h);
      for (let k = 0; k < t.pos.length; k += 3) {
        const x = t.pos[k], y = t.pos[k + 1], z = t.pos[k + 2];
        pos[o + k] = it.x + x * c + z * s; pos[o + k + 1] = y + (it.y ?? 0); pos[o + k + 2] = it.z - x * s + z * c;
        const nx = t.nrm[k], nz = t.nrm[k + 2];
        nrm[o + k] = nx * c + nz * s; nrm[o + k + 1] = t.nrm[k + 1]; nrm[o + k + 2] = -nx * s + nz * c;
      }
      col.set(t.col, o);
      glow.set(t.glow, o / 3);
      if (t.vary) { // the tone the close-up part of this very item has, and where its close-up is
        const own = FURNITURE_TYPES[it.t], tone = toneAt(own.of.id, it.x, it.z);
        for (let k = 0; k < t.pos.length; k++) col[o + k] *= 1 + t.vary[(k / 3) | 0] * tone;
        swap.fill(swapCode(it), o / 3, (o + t.pos.length) / 3);
      }
      if (t.shade) swap.fill(-2, o / 3, (o + t.pos.length) / 3);
      o += t.pos.length;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1));
    g.setAttribute('aSwap', new THREE.BufferAttribute(swap, 1));
    return g;
  }
  const parts = [];
  for (const c of cells.values()) {
    if (c.nearN) parts.push({ geometry: () => geometryOf(c.near, c.nearN), kind: 'street-furniture', far: SF.nearFar });
    if (c.farN) parts.push({ geometry: () => geometryOf(c.far, c.farN), kind: 'street-furniture-far', near: SF.nearFar, far: SF.far });
    if (c.shadeN) parts.push({ geometry: () => geometryOf(c.shade, c.shadeN), kind: 'street-furniture-shade', far: SF.shade, onlyShadow: true });
  }
  // Lambert with one addition: vertices marked aGlow (pay station screens) are lit from inside
  // after dark (ctx.clock.night), a soft pale blue; below 0, sign faces give back their own colour
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const uNight = { value: 0 }, uSwap = { value: swapMap }, uSwapped = { value: 0 };
  const glowC = new THREE.Color(K.payGlow);
  material.onBeforeCompile = (sh) => {
    meltBeforeLens(sh);
    sh.uniforms.uNight = uNight; sh.uniforms.uSwap = uSwap; sh.uniforms.uSwapped = uSwapped; Object.assign(sh.uniforms, gone);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow;\nattribute float aSwap;\nuniform sampler2D uSwap;\nuniform int uSwapped;\nvarying float vGlow;\n' + GONE_GLSL)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vGlow = aGlow;
if (aSwap < -1.5) transformed = vec3(0.0); // for the shadow map only
if (aSwap >= 0.0) { // its close-up is drawn: this shape folds up to nothing
  transformed = goneBy(transformed); // (or it lies somewhere else: src/light-things.js)
  int code = int(aSwap + 0.5);
  if (((uSwapped >> (code >> 16)) & 1) == 1 && texelFetch(uSwap, ivec2(code & 255, (code >> 8) & 255), 0).r > 0.5) transformed = vec3(0.0);
}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += max(0.0, -vGlow) * uNight * diffuseColor.rgb;
totalEmissiveRadiance += max(0.0, vGlow) * uNight * vec3(${glowC.r.toFixed(4)}, ${glowC.g.toFixed(4)}, ${glowC.b.toFixed(4)}) * 0.8;`);
  };
  snowy(material, 'roofs');
  const batch = await ChunkedBatch.make(parts, material, 'street-furniture', { facing: true, small: true, weld: true });
  batch.castShadow = true;           // one draw call more; a thing without a shadow floats
  batch.userData.shadowSeen = true;
  batch.receiveShadow = true;
  batch.customDepthMaterial = goneDepth();
  const group = new THREE.Group();
  group.name = 'street-furniture';
  group.add(batch);
  ctx.scene.add(group);
  const bands = ctx.culling?.tunables?.bands;
  if (bands) {
    bands['street-furniture'] = { far: SF.nearFar, always: true };
    bands['street-furniture-far'] = { near: SF.nearFar, far: SF.far, always: true };
    bands['street-furniture-shade'] = { far: SF.shade };
  }
  ctx.culling?.manage(group);

  // ---- collision: a closed ring of thin walls round each solid item -------------------------
  await breathe();
  const ring = ctx.collision?.addWalls ? streetFurnitureWalls(items) : []; await breathe();
  const nWalls = ring.length ? await addWallsSlowly(ctx.collision, ring, 'street-furniture') : 0;
  await breathe();
  const light = ctx.light = ctx.collision?.solids ? createLightThings(ctx, { items, material, solidOf: (it) => { const own = FURNITURE_TYPES[it.t]?.solid; return typeof own === 'function' ? own(it) : own; }, shapeOf: (it) => pick(it)[0] }) : null; // what gives way to a car

  const counts = {};
  for (const it of items) counts[it.t] = (counts[it.t] ?? 0) + 1;
  const ch = batch.chunks;
  let drawn = 0, tris = 0;
  console.info(`[street-furniture] ${items.length} items, ${parts.length} parts, ${nWalls} walls, ready in ${(performance.now() - t0).toFixed(0)} ms`, counts, items.records);

  function update(dt, c = ctx) {
    // nothing moves: culling.js picks the squares; count what it drew (for F3)
    uNight.value = c.clock?.night ?? 0; light?.update(dt);
    followTier();
    drawn = 0; tris = 0;
    for (let i = 0; i < ch.count; i++) if (ch.main[i] && !ch.onlyShadow[i]) { drawn++; tris += ch.tris[i]; }
  }
  return {
    update, connect, items, batch, group,
    stats() { return `street furniture ${items.length}: ${drawn}/${ch.count} squares, ${tris.toLocaleString()} tris`; },
  };
}

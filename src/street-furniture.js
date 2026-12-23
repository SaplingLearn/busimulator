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

import * as THREE from 'three';
import { ChunkedBatch } from './chunks.js';
import { createLampLight, lampLit, LAMP_NIGHT } from './lamp-light.js';
import { Pen, toneAt } from './furniture/shared.js';
import { payParts, signpostParts } from './street-signs.js';
import { FURNITURE_TYPES, placeStreetFurniture, streetFurnitureAvoidList, streetFurnitureWalls, SF_SIGN } from './street-furniture-place.js';

// ---- Tunables ------------------------------------------------------------------------------
export const STREET_FURNITURE = {
  cell: 40,        // m: culling squares
  nearFar: 65,     // m: full shapes up to here (to the nearest point of a square)
  far: 140,        // m: cheap boxes up to here, nothing beyond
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
  const items = placeStreetFurniture({
    ground: ctx.ground.data, net: ctx.roadnet, collision: ctx.collision, surface: ctx.surface ?? null, lamps, poles,
    avoid: streetFurnitureAvoidList(extra.places), places: extra.places,
  });
  // what stands on a bridge or a bank stands at its height (src/streets/decks.js)
  if (ctx.decks) for (const it of items) it.y = ctx.decks.standY(it.x, it.z, 0);
  const T = buildTemplates();

  // The close tier (src/streets.js) draws a part of its own for most of these. Where a cell of it is wholly in
  // place, the shape here steps aside: a texel per tier cell says so, and the vertex shader folds the shape up.
  const swapData = new Uint8Array(256 * 256), swapMap = new THREE.DataTexture(swapData, 256, 256, THREE.RedFormat, THREE.UnsignedByteType);
  swapMap.needsUpdate = true;
  const typeNames = Object.keys(FURNITURE_TYPES);
  const swapCode = (it) => typeNames.indexOf(it.t) * 65536 + (Math.floor(it.z / 25) + 128) * 256 + Math.floor(it.x / 25) + 128;
  let tier = null, tierTexel = null;
  /** Called once with src/streets.js's system (or null). */
  function connect(streets) {
    if (!streets) return;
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

  const lit = createLampLight(lamps);
  // cells: near and far vertex lists
  const cells = new Map();
  const cellOf = (x, z) => {
    const i = Math.floor(x / SF.cell), j = Math.floor(z / SF.cell), key = i * 100003 + j;
    let c = cells.get(key);
    if (!c) cells.set(key, (c = { near: [], far: [], nearN: 0, farN: 0 }));
    return c;
  };
  for (const it of items) {
    const [near, far] = pick(it);
    const c = cellOf(it.x, it.z);
    if (near) { c.near.push([near, it]); c.nearN += near.pos.length; }
    if (far) { c.far.push([far, it]); c.farN += far.pos.length; }
  }
  function geometryOf(list, n) {
    const pos = new Float32Array(n), nrm = new Float32Array(n), col = new Float32Array(n), glow = new Float32Array(n / 3), swap = new Float32Array(n / 3).fill(-1), lamp = new Uint8Array((n / 3) * 4);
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
      lit.write(lamp, o / 3, it.x, 0.5, it.z);
      for (let k = (o / 3) * 4 + 4; k < ((o + t.pos.length) / 3) * 4; k++) lamp[k] = lamp[k - 4];
      o += t.pos.length;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1));
    g.setAttribute('aLamp', new THREE.BufferAttribute(lamp, 4, true));
    g.setAttribute('aSwap', new THREE.BufferAttribute(swap, 1));
    return g;
  }
  const parts = [];
  for (const c of cells.values()) {
    if (c.nearN) parts.push({ geometry: geometryOf(c.near, c.nearN), kind: 'street-furniture', far: SF.nearFar });
    if (c.farN) parts.push({ geometry: geometryOf(c.far, c.farN), kind: 'street-furniture-far', near: SF.nearFar, far: SF.far });
  }
  // Lambert with one addition: vertices marked aGlow (pay station screens) are lit from inside
  // after dark (ctx.clock.night), a soft pale blue; below 0, sign faces give back their own colour
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const uNight = { value: 0 }, uSwap = { value: swapMap }, uSwapped = { value: 0 };
  const glowC = new THREE.Color(K.payGlow);
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = uNight; sh.uniforms.uSwap = uSwap; sh.uniforms.uSwapped = uSwapped;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow;\nattribute float aSwap;\nuniform sampler2D uSwap;\nuniform int uSwapped;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vGlow = aGlow;
if (aSwap >= 0.0) { // its close-up is drawn: this shape folds up to nothing
  int code = int(aSwap + 0.5);
  if (((uSwapped >> (code >> 16)) & 1) == 1 && texelFetch(uSwap, ivec2(code & 255, (code >> 8) & 255), 0).r > 0.5) transformed = vec3(0.0);
}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += max(0.0, -vGlow) * uNight * diffuseColor.rgb;
totalEmissiveRadiance += max(0.0, vGlow) * uNight * vec3(${glowC.r.toFixed(4)}, ${glowC.g.toFixed(4)}, ${glowC.b.toFixed(4)}) * 0.8;`);
  };
  lampLit(material);
  const batch = new ChunkedBatch(parts, material, 'street-furniture');
  batch.castShadow = true;           // one draw call more; a thing without a shadow floats
  batch.userData.shadowSeen = true;
  batch.receiveShadow = true;
  const group = new THREE.Group();
  group.name = 'street-furniture';
  group.add(batch);
  ctx.scene.add(group);
  const bands = ctx.culling?.tunables?.bands;
  if (bands) {
    bands['street-furniture'] = { far: SF.nearFar, always: true };
    bands['street-furniture-far'] = { near: SF.nearFar, far: SF.far, always: true };
  }
  ctx.culling?.manage(group);

  // ---- collision: a closed ring of thin walls round each solid item -------------------------
  const nWalls = ctx.collision?.addWalls ? ctx.collision.addWalls(streetFurnitureWalls(items), 'street-furniture') : 0;

  const counts = {};
  for (const it of items) counts[it.t] = (counts[it.t] ?? 0) + 1;
  const ch = batch.chunks;
  let drawn = 0, tris = 0;
  console.info(`[street-furniture] ${items.length} items, ${parts.length} parts, ${nWalls} walls, ready in ${(performance.now() - t0).toFixed(0)} ms`, counts, items.records);

  function update(dt, c = ctx) {
    // nothing moves: culling.js picks the squares; count what it drew (for F3)
    LAMP_NIGHT.value = uNight.value = c.clock?.night ?? 0;
    followTier();
    drawn = 0; tris = 0;
    for (let i = 0; i < ch.count; i++) if (ch.main[i]) { drawn++; tris += ch.tris[i]; }
  }
  return {
    update, connect, items, batch, group,
    stats() { return `street furniture ${items.length}: ${drawn}/${ch.count} squares, ${tris.toLocaleString()} tris`; },
  };
}

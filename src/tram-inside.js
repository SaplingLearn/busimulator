// The inside of the trolleys: what one sees through their windows, and, close up, the room one stands in.
//
//   drawCabin(B, S, kit)      floor, walls, ceiling, lamps, benches, poles and riders of section S (src/tram-car.js), for the close
//                             sections of src/transit.js. Benches, poles and riders have lamp codes of their own (CODE): the shader of
//                             the trains takes the riders away whose number is over the train's `fill`, and all of it (fill 2) where ...
//   drawRoom(B, S, kit)       ... the room is drawn instead: benches with cushions, rails, straps, tape, signs, the driver's door
//   createTramInside(transit) -> { group, show(slot, car), leaves(...), setPosters(texture, rects), fields }
//
// The room is drawn for one car at a time, the one the player is in or stands beside: one draw call. The leaves of doors that are
// moving are a second one, for the second they move.
//
// POSTERS: over the windows there are fields for small cards, `fields` of them, plain colours until somebody calls
//   ctx.transit.inside.setPosters(texture, rects)     rects: [[u0, v0, u1, v1], ...] in the texture; card i shows rects[i % rects.length]
// (null takes them away again). Each card is POSTER.w x POSTER.h metres. That is all another file needs to know.
//
// Frame of a section: x along, y up from the top of the rails, z across. Sources: refs/survey/trolley-inside.md.
import * as THREE from 'three';
import { CAR, CARS, BENCHES, PLACES, SECTIONS, dToX } from './tram-car.js';
import { POSTER, cardAt, cardsOf, drawLeaf, drawRoom, roomMaterial } from './tram-room.js';
import { sheetOr } from './trolley-look.js';
import { cabin } from './character.js';

/** Lamp codes (aLamp in src/transit.js), all in the light of the cabin. rider(rank): shown while the rank is below the train's fill. */
export const CODE = { cabin: 5, driver: 5.09, rider: (rank) => 5.11 + 0.18 * rank, thing: 5.4 };
export { POSTER };
const COLORS = {
  floor: 0x54585b, floorEdge: 0xd9b52e, wall: 0xd8d9d3, wallLow: 0xb9bcb8, ceiling: 0xe4e4de, cove: 0xdcddd7, bulkhead: 0xc4c7c4, frame: 0x8d9294,
  shell: 0x9aa0a3, cushion: 0x2f58a6, cushionBack: 0x8e9296, steel: 0xc9cbca, strap: 0x23262a, tape: 0xe2bf33, rubber: 0x1d1f21, sign: 0x15181a, amber: 0xf2a53a, grille: 0x7b8083, lampStrip: 0xfff4e2, box: 0xa4a9ab,
  cards: [0x7fa3b8, 0xc9a35f, 0xa9b08a, 0xb98074, 0x8f93b3, 0xd1cbb8],
};
/** The high car: a red-brown ribbed floor, dark wood at the doors and behind the driver (photographs, refs/survey/trolley-inside.md). */
const HIGH = { floor: 0x74493d, wallLow: 0x4b2a20, bulkhead: 0x5a3529 };
const RGB = [null, null];
const colours = (rgb, car) => (RGB[car] ??= Object.fromEntries(Object.entries(car ? { ...COLORS, ...HIGH } : COLORS).map(([k, v]) => [k, Array.isArray(v) ? v.map((c) => rgb(c)) : rgb(v)])));
const F = CAR.floor, C = CAR.ceiling, Z = CAR.wall, COVE = [2.57, 0.95]; // the cove: from the wall at that height up to the ceiling, so far from the middle

/** [from, to] in a section's x of a stretch in d. */
const span = (S, a, b) => { const p = dToX(S, a), r = dToX(S, b); return p < r ? [p, r] : [r, p]; };
/** z of a section for w. */
const across = (S, w) => w * S.facing;

/** What does not depend on how near one is. */
function walls(B, S, c, lamp) {
  const [xa, xb] = span(S, ...S.room), door = span(S, S.door - S.width / 2, S.door + S.width / 2);
  B.lamp = CODE.thing;
  B.quad([xa, F, -Z], [xb, F, -Z], [xb, F, Z], [xa, F, Z], c.floor);
  B.quad([xa, C, -COVE[1]], [xb, C, -COVE[1]], [xb, C, COVE[1]], [xa, C, COVE[1]], c.ceiling);
  for (const s of [-1, 1]) {
    B.quad([xa, COVE[0], s * Z], [xb, COVE[0], s * Z], [xb, C, s * COVE[1]], [xa, C, s * COVE[1]], c.cove);
    for (const [a, b] of [[xa, door[0]], [door[1], xb]]) if (b - a > 0.05) B.quad([a, F, s * Z], [b, F, s * Z], [b, 1.44, s * Z], [a, 1.44, s * Z], c.wall);
    B.lamp = lamp; B.quad([xa + 0.2, C - 0.02, s * 0.5 - 0.09], [xb - 0.2, C - 0.02, s * 0.5 - 0.09], [xb - 0.2, C - 0.02, s * 0.5 + 0.09], [xa + 0.2, C - 0.02, s * 0.5 + 0.09], c.lampStrip); B.lamp = CODE.thing;
  }
}
/** Seen from the street. kit: { rgb, taper, rider } of src/transit.js. */
export function drawCabin(B, S, kit) {
  const c = colours(kit.rgb, S.car), k = SECTIONS.indexOf(S), [xa, xb] = span(S, ...S.room);
  walls(B, S, c, kit.strip);
  B.lamp = CODE.thing;
  for (const s of [-1, 1]) {
    B.beam([xa + 0.1, 2.36, s * 0.42], [xb - 0.1, 2.36, s * 0.42], 0.035, 0.035, c.steel, false); // the rail one holds on to
    for (const r of S.rows) for (const e of span(S, r.from, r.to)) if (e > xa + 0.3 && e < xb - 0.3) B.post(e, F, s * 0.44, C, 0.02, 4, c.steel);
  }
  for (const b of BENCHES) if (b.k === k) {
    const x = dToX(S, b.d), z = across(S, b.side) * 0.86, t = b.turn * S.facing, back = x - t * 0.24;
    kit.taper(B, x, z, F + 0.3, F + 0.46, 0.2, 0.36, 0.22, 0.4, c.cushion);
    B.quad([back, F + 0.42, z - 0.4], [back, F + 0.42, z + 0.4], [back - t * 0.09, F + 1.04, z + 0.4], [back - t * 0.09, F + 1.04, z - 0.4], c.cushionBack);
  }
  for (const p of PLACES) if (p.k === k) kit.rider(B, dToX(S, p.d) - p.turn * S.facing * (p.stand ? 0.06 : 0.34), across(S, p.w), F, !p.stand, p.id + 3, CODE.rider(p.rank), p.turn * S.facing);
  B.lamp = 0;
}

const SIDES = [1, -1];
/** The leaf of a door, one metre wide from x 0 to 1, its panes left open; the same leaf as on the closed car. */
function leafGeometry(kit, type, odd) {
  const B = kit.builder(); B.lamp = 0;
  kit.doorLeaf(type, 0, 1, odd, (a, b, y0, y1, c) => B.quad([a, y0, 0], [b, y0, 0], [b, y1, 0], [a, y1, 0], c), () => {});
  return B.geometry();
}

/** t: what buildTransit() returns; its `kit` is made for this. */
export function createTramInside(t) {
  const kit = t.kit, group = new THREE.Group(), L = SECTIONS.length; group.name = 'tram-inside';
  const verts = (list) => list.reduce((a, g) => a + g.attributes.position.count, 0), plain = (m, name) => { m.name = name; m.frustumCulled = false; m.sortObjects = false; m.castShadow = false; m.visible = false; group.add(m); return m; };
  // the room, and the insides of its doors: one draw call
  const rooms = SECTIONS.map((S) => drawRoom(S, kit.rgb).geometry()), skins = SECTIONS.map((S) => drawLeaf(S.car ? 't7' : 't8', S.width / (S.car ? 4 : 2), kit.rgb).geometry()), INNER = 32, look = roomMaterial(t.kit.material.userData.uniforms, sheetOr());
  const mesh = plain(new THREE.BatchedMesh(L + INNER, verts(rooms) + verts(skins), 0, look), 'tram-inside'), ids = rooms.map((g) => mesh.addInstance(mesh.addGeometry(g))), skinGeo = skins.map((g) => mesh.addGeometry(g)), skinIds = Array.from({ length: INNER }, () => mesh.addInstance(skinGeo[0]));
  // the outsides of the leaves that are moving: another, for the second they move
  const leaf = [leafGeometry(kit, 't8', false), leafGeometry(kit, 't7', false), leafGeometry(kit, 't7', true)], MOST = 48;
  const moving = plain(new THREE.BatchedMesh(MOST, verts(leaf), 0, kit.material), 'tram-leaves'), leafGeo = leaf.map((g) => moving.addGeometry(g)), leafIds = Array.from({ length: MOST }, () => moving.addInstance(leafGeo[0])); moving.receiveShadow = true;
  const white = new THREE.Vector4(1, 1, 1, 1), tone = new THREE.Vector4(1, 1, 1, 1), own = new THREE.Vector4(1, 0, 0, 1), m = new THREE.Matrix4(), local = new THREE.Matrix4();
  for (const [b, list] of [[mesh, ids], [mesh, skinIds], [moving, leafIds]]) for (const id of list) { b.setColorAt(id, white); b.setVisibleAt(id, false); }
  t.group.add(group);

  let slot = -1, car = -1, used = 0, was = 0;
  /** Show the room of car `c` of the train in slot j of transit.state.trains; -1: none. open(k, side): how far its door on that side is open, 0..1. */
  function show(j, c, open = null) {
    slot = j; car = j < 0 ? -1 : c; let n = 0;
    for (let k = 0; k < L; k++) {
      const on = j >= 0 && SECTIONS[k].car === c; mesh.setVisibleAt(ids[k], on); if (posters) posters.setVisibleAt(cardIds[k], on); if (!on) continue;
      t.sectionAt(j, k, m, tone); mesh.setMatrixAt(ids[k], m); own.x = tone.x; own.w = 1; mesh.setColorAt(ids[k], own); if (posters) { posters.setMatrixAt(cardIds[k], m); }
      own.w = 0; for (const side of SIDES) { const v = side > 0 && open ? open(k) : 0; if (v < 1) n = skinsOf(k, side, v, n); } // (open ones stand outside, edge on)
    }
    for (let i = n; i < INNER; i++) if (mesh.getVisibleAt(skinIds[i])) mesh.setVisibleAt(skinIds[i], false);
    if (posters) posters.visible = j >= 0;
    lightUp(j);
  }
  /** Who rides along is lit by the lamps of the car: where it stands, and how it bends. */
  const A = new THREE.Vector3(), B_ = new THREE.Vector3(), M = new THREE.Vector3(), clamp01 = (v) => Math.min(1, Math.max(0, v));
  function lightUp(j) {
    const is = cabin.cabinIs.value; if (j < 0) { is.x = 0; return; } const C_ = CARS[car], k = C_.a, mid = (C_.a + C_.b - 1) / 2;
    t.sectionAt(j, k, m, tone); A.setFromMatrixPosition(m); const joint = mid % 1 ? M.set(dToX(SECTIONS[k], SECTIONS[k].d0 + SECTIONS[k].len), 0, 0).applyMatrix4(m) : null;
    t.sectionAt(j, C_.b - 1, m, tone); B_.setFromMatrixPosition(m); if (!joint) { t.sectionAt(j, mid, m, tone); M.setFromMatrixPosition(m); }
    const dx = B_.x - A.x, dz = B_.z - A.z, l = Math.hypot(dx, dz) || 1, tx = dx / l, tz = dz / l, x = (A.x + B_.x) / 2, z = (A.z + B_.z) / 2, o = (M.z - z) * tx - (M.x - x) * tz;
    cabin.cabinAt.value.set(x - tz * o, z + tx * o, tx, tz); is.set(l / 2 + SECTIONS[k].len / 2, (-4 * o) / (l * l), 0);
    const cut = clamp01((0.7 - tone.x) / 0.28), on = Math.max(t.kit.material.userData.uniforms.uNight.value, cut); is.z = 0.8 - 0.5 * on; cabin.cabinLamp.value.set(0.22 + 0.5 * on, 0.21 + 0.45 * on, 0.2 + 0.37 * on);
  }
  /** The insides of the leaves of door k: on the platform's side (1) they move as the leaves do, where leaves() has them. */
  function skinsOf(k, right, open, n) {
    const S = SECTIONS[k], x = dToX(S, S.door), w = S.width, side = S.facing * right, a = S.car ? 1.28 * open : 0, l = S.car ? w / 4 : w / 2;
    const z = side * (CAR.half + 0.012 + (S.car ? 0 : 0.058 * Math.min(1, open * 5))), o = S.car ? 0 : (w / 2 - 0.02) * open, cs = Math.cos(a), sn = Math.sin(a) * side;
    for (const r of SIDES) {
      const x0 = x - (r * w) / 2 - r * o; n = skin(k, x0, z, r * cs, sn, l, side, n); // the one at the jamb: from there towards the middle, turned out by a
      if (S.car) n = skin(k, x0 + 2 * l * r * cs, z, -r * cs, sn, l, side, n); // its mate, hinged to its far end
    }
    return n;
  }
  /** A leaf from (x, z) on along (dx, dz), l m wide. Its own frame has the car behind it (-z), so it starts at the end that lies to that frame's left. */
  function skin(k, x, z, dx, dz, l, side, n) {
    if (n >= INNER) return n; const id = skinIds[n]; if (dx * side < 0) { x += dx * l; z += dz * l; dx = -dx; dz = -dz; }
    local.set(dx, 0, -dz, x, 0, 1, 0, 0, dz, 0, dx, z, 0, 0, 0, 1); local.premultiply(m); mesh.setMatrixAt(id, local); mesh.setColorAt(id, own); mesh.setGeometryIdAt(id, skinGeo[k]); mesh.setVisibleAt(id, true); return n + 1;
  }
  function put(k, colour, x, z, angle, w, right) {
    if (used >= MOST) return; const id = leafIds[used++]; // (angle about the upright; right: +1, -1 which way it goes from its foot)
    const c = Math.cos(angle) * right, s = Math.sin(angle); local.set(c * w, 0, -s, x, 0, 1, 0, 0, s * w, 0, c, z, 0, 0, 0, 1); local.premultiply(m); moving.setMatrixAt(id, local); moving.setColorAt(id, tone); moving.setGeometryIdAt(id, leafGeo[colour]); moving.setVisibleAt(id, true);
  }
  /** The leaves of door k of the train in slot j, `open` (0..1) of the way; between begin() and end(). */
  function leaves(j, k, open) {
    t.sectionAt(j, k, m, tone); tone.w = 1;
    const S = SECTIONS[k], x = dToX(S, S.door), w = S.width, side = S.facing;
    if (S.car === 0) { const z = side * (CAR.half + 0.012 + 0.058 * Math.min(1, open * 5)), o = (w / 2 - 0.02) * open; put(k, 0, x - w / 2 - o, z, 0, w / 2, 1); put(k, 0, x + w / 2 + o, z, 0, w / 2, -1); } else {
      const a = 1.28 * open, l = w / 4, z = side * (CAR.half + 0.012);
      for (const r of [1, -1]) { const x0 = x - (r * w) / 2; put(k, 1, x0, z, side * a, l, r); put(k, 2, x0 + r * 2 * l * Math.cos(a), z, side * a, l, -r); }
    }
  }
  const begin = () => { used = 0; }, end = () => { for (let i = used; i < was; i++) moving.setVisibleAt(leafIds[i], false); was = used; moving.visible = used > 0; mesh.visible = slot >= 0; };

  // ---- the cards ----------------------------------------------------------------------------------------------------------
  const cards = SECTIONS.map(cardsOf), fields = cards.reduce((a, l) => a + l.length, 0); let posters = null, cardIds = [];
  function setPosters(texture, rects) {
    if (posters) { group.remove(posters); posters.dispose(); posters.material.dispose(); posters = null; }
    if (!texture || !rects?.length) return;
    let i = 0; const geo = cards.map((list) => {
      const pos = [], uv = []; for (const card of list) { const p = cardAt(card, 0.016), [u0, v0, u1, v1] = rects[i++ % rects.length], t4 = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; for (const n of [0, 1, 2, 0, 2, 3]) { pos.push(...p[n]); uv.push(...t4[n]); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
    });
    posters = new THREE.BatchedMesh(L, fields * 6, 0, new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, color: 0xd8d4cc })); // (lit from behind the lamps' cove, by day and at night)
    posters.name = 'tram-posters'; posters.frustumCulled = false; posters.visible = false; cardIds = geo.map((g) => posters.addInstance(posters.addGeometry(g))); for (const id of cardIds) posters.setVisibleAt(id, false);
    group.add(posters); show(slot, car);
  }
  return {
    group, mesh, show, /** Is there a camera behind him? Then poles and straps right before it melt away. */ lens(on) { look.userData.lens.value = on ? 1 : 0; }, begin, leaves, end, setPosters, fields, get slot() { return slot; }, get car() { return car; },
    triangles: CARS.map((c) => rooms.slice(c.a, c.b).reduce((a, g) => a + g.attributes.position.count / 3, 0)),
  };
}

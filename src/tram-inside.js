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

/** Lamp codes (aLamp in src/transit.js), all in the light of the cabin. rider(rank): shown while the rank is below the train's fill. */
export const CODE = { cabin: 5, driver: 5.09, rider: (rank) => 5.11 + 0.18 * rank, thing: 5.4 };
export const POSTER = { w: 0.66, h: 0.3, gap: 0.06 };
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
  B.lamp = CODE.cabin;
  B.quad([xa, F, -Z], [xb, F, -Z], [xb, F, Z], [xa, F, Z], c.floor);
  B.quad([xa, C, -COVE[1]], [xb, C, -COVE[1]], [xb, C, COVE[1]], [xa, C, COVE[1]], c.ceiling);
  for (const s of [-1, 1]) {
    B.quad([xa, COVE[0], s * Z], [xb, COVE[0], s * Z], [xb, C, s * COVE[1]], [xa, C, s * COVE[1]], c.cove);
    for (const [a, b] of [[xa, door[0]], [door[1], xb]]) if (b - a > 0.05) B.quad([a, F, s * Z], [b, F, s * Z], [b, 1.44, s * Z], [a, 1.44, s * Z], c.wall);
    B.lamp = lamp; B.quad([xa + 0.2, C - 0.02, s * 0.5 - 0.09], [xb - 0.2, C - 0.02, s * 0.5 - 0.09], [xb - 0.2, C - 0.02, s * 0.5 + 0.09], [xa + 0.2, C - 0.02, s * 0.5 + 0.09], c.lampStrip); B.lamp = CODE.cabin;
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
  for (const p of PLACES) if (p.k === k) kit.rider(B, dToX(S, p.d) - p.turn * S.facing * 0.06, across(S, p.w), F, !p.stand, p.id + 3, CODE.rider(p.rank), p.turn * S.facing);
  B.lamp = 0;
}

/** Where the cards hang in a section: { x, side (-1, 1 in z) }. */
function cardsOf(S) {
  const out = [];
  for (const [a, b] of [[S.room[0] + 0.25, S.door - S.width / 2 - 0.3], [S.door + S.width / 2 + 0.3, S.room[1] - 0.2]]) {
    const [p, r] = span(S, a, b), n = Math.floor((r - p + POSTER.gap) / (POSTER.w + POSTER.gap)), from = (p + r) / 2 - (n * (POSTER.w + POSTER.gap)) / 2 + (POSTER.w + POSTER.gap) / 2;
    for (let i = 0; i < n; i++) for (const side of [-1, 1]) out.push({ x: from + i * (POSTER.w + POSTER.gap), side });
  }
  return out;
}
const slope = Math.hypot(C - COVE[0], Z - COVE[1]);
/** The four corners of a card on the cove, `off` m in front of it: foot left, foot right, head right, head left as one looks at it. */
function cardAt({ x, side }, off, w = POSTER.w / 2, h = POSTER.h) {
  const uy = (C - COVE[0]) / slope, uz = (Z - COVE[1]) / slope, mid = (slope - h) / 2, p = (dx, v) => [x - dx * side, COVE[0] + uy * v - uz * off, side * (Z - uz * v - uy * off)];
  return [p(-w, mid), p(w, mid), p(w, mid + h), p(-w, mid + h)];
}

/** Close up. */
export function drawRoom(B, S, kit) {
  const c = colours(kit.rgb, S.car), k = SECTIONS.indexOf(S), [xa, xb] = span(S, ...S.room), door = span(S, S.door - S.width / 2, S.door + S.width / 2), { box } = kit;
  B.lamp = CODE.cabin;
  // ---- benches: a frame on one leg at the aisle, two cushions, two backs with a handle on the corner
  for (const b of BENCHES) {
    if (b.k !== k) continue;
    const x = dToX(S, b.d), t = b.turn * S.facing, s = across(S, b.side);
    box(B, x - 0.2, x + 0.21, F + 0.33, F + 0.37, s * 0.48, s * 1.25, c.shell);
    box(B, x - 0.03, x + 0.03, F, F + 0.33, s * 0.6, s * 0.66, c.steel); box(B, x - 0.16, x + 0.16, F, F + 0.025, s * 0.57, s * 0.69, c.steel);
    const bk = (y) => x - t * (0.2 + (y - 0.42) * 0.16);
    for (const w of [0.67, 1.05]) {
      const za = s * (w - 0.18), zb = s * (w + 0.18);
      box(B, x - 0.2, x + 0.22, F + 0.37, F + 0.45, za, zb, c.cushion); B.quad([x + t * 0.22, F + 0.37, za], [x + t * 0.25, F + 0.41, za], [x + t * 0.25, F + 0.41, zb], [x + t * 0.22, F + 0.37, zb], c.cushion);
      for (const [y0, y1, dx, col] of [[0.46, 0.96, 0.03, c.cushion], [0.4, 1.02, -0.02, c.shell]]) { // the cushion before, the shell behind it
        const p = (y, z) => [bk(y) + t * dx, F + y, z];
        B.quad(p(y0, za), p(y0, zb), p(y1, zb), p(y1, za), col);
      }
      const p = (y, z, dx) => [bk(y) + t * dx, F + y, z]; B.quad(p(1.02, za, -0.02), p(1.02, zb, -0.02), p(0.96, zb, 0.03), p(0.96, za, 0.03), c.shell);
      for (const z of [za, zb]) B.quad(p(0.4, z, -0.02), p(1.02, z, -0.02), p(0.96, z, 0.03), p(0.46, z, 0.03), c.shell);
    }
    const h = bk(1.0) - t * 0.02, z = s * 0.5; B.beam([h, F + 0.9, z], [h - t * 0.05, F + 1.09, z], 0.025, 0.025, c.steel, false); B.beam([h - t * 0.05, F + 1.09, z], [h - t * 0.05, F + 1.09, s * 0.72], 0.025, 0.025, c.steel, false);
  }
  // ---- what one holds on to: poles at the ends of the rows and beside the doors, two rails with straps
  for (const s of [-1, 1]) {
    const pole = (x, z) => { B.post(x, F, z, C, 0.018, 8, c.steel); B.post(x, F, z, F + 0.03, 0.05, 8, c.steel); B.post(x, C - 0.03, z, C, 0.05, 8, c.steel); };
    for (const r of S.rows) for (const e of span(S, r.from, r.to)) if (e > xa + 0.3 && e < xb - 0.3) { pole(e, s * 0.46); box(B, e - 0.012, e + 0.012, F + 0.32, F + 0.95, s * 0.5, s * 1.25, c.wallLow); }
    B.beam([xa + 0.1, 2.4, s * 0.42], [xb - 0.1, 2.4, s * 0.42], 0.032, 0.032, c.steel, false);
    for (let x = xa + 0.45; x < xb - 0.3; x += 0.62) {
      B.beam([x, 2.4, s * 0.42], [x, 2.18, s * 0.42], 0.03, 0.008, c.strap, false);
      for (const [dx, y0, dx2, y1] of [[-0.06, 2.06, 0.06, 2.06], [-0.06, 2.06, 0, 2.18], [0.06, 2.06, 0, 2.18]]) B.beam([x + dx, y0, s * 0.42], [x + dx2, y1, s * 0.42], 0.016, 0.016, c.strap, false);
    }
    // ---- the side: a warm-air duct along the floor, a sill, the tape one presses to be let out, frames of the windows
    for (const [a, b] of [[xa, door[0] - 0.05], [door[1] + 0.05, xb]]) {
      if (b - a < 0.2) continue;
      box(B, a, b, F, F + 0.16, s * (Z - 0.07), s * Z, c.grille);
      box(B, a, b, 1.42, 1.46, s * (Z - 0.035), s * (Z + 0.04), c.frame);
      box(B, a, b, 2.54, 2.58, s * (Z - 0.02), s * (Z + 0.04), c.frame);
      const n = Math.max(1, Math.round((b - a) / 1.45));
      for (let i = 0; i <= n; i++) { const x = a + ((b - a) * i) / n; box(B, Math.max(a, x - 0.055), Math.min(b, x + 0.055), 1.46, 2.54, s * (Z - 0.01), s * (Z + 0.035), c.wall); if (i > 0 && i < n) { const z = s * (Z - 0.014); B.quad([x - 0.02, 1.55, z], [x + 0.02, 1.55, z], [x + 0.02, 2.4, z], [x - 0.02, 2.4, z], c.tape); } }
    }
    // ---- the door: posts, a lintel with its lamp, a yellow edge on the floor, a bar on either side
    for (const [x, o] of [[door[0], -1], [door[1], 1]]) { box(B, Math.min(x, x + o * 0.09), Math.max(x, x + o * 0.09), F, 2.6, s * (Z - 0.07), s * (Z + 0.03), c.frame); B.post(x + o * 0.02, F + 0.5, s * (Z - 0.11), F + 1.7, 0.016, 6, c.steel); }
    box(B, door[0] - 0.09, door[1] + 0.09, 2.44, 2.62, s * (Z - 0.1), s * (Z + 0.03), c.box);
    B.quad([door[0], F + 0.004, s * (Z - 0.12)], [door[1], F + 0.004, s * (Z - 0.12)], [door[1], F + 0.004, s * (Z + 0.04)], [door[0], F + 0.004, s * (Z + 0.04)], c.floorEdge);
    B.lamp = kit.strip; B.quad([S.door ? (door[0] + door[1]) / 2 - 0.12 : 0, 2.45, s * (Z - 0.102)], [(door[0] + door[1]) / 2 + 0.12, 2.45, s * (Z - 0.102)], [(door[0] + door[1]) / 2 + 0.12, 2.5, s * (Z - 0.102)], [(door[0] + door[1]) / 2 - 0.12, 2.5, s * (Z - 0.102)], c.lampStrip); B.lamp = CODE.cabin;
  }
  for (const card of cardsOf(S)) {
    const i = Math.floor(Math.abs(Math.sin(card.x * 12.9 + card.side * 3 + k * 7.7) * 4375)) % c.cards.length;
    B.quad(...cardAt(card, 0.006, POSTER.w / 2 + 0.02, POSTER.h + 0.04), c.frame); B.quad(...cardAt(card, 0.012), c.cards[i]);
  }
  // ---- the ends: the driver's door (its glass is a hole) with the board for the next stop over it, or the bellows
  for (const x of [xa, xb]) {
    const o = x === xa ? 1 : -1, cab = S.cab && Math.abs(x - dToX(S, S.facing > 0 ? S.room[0] : S.room[1])) < 0.01;
    if (cab) {
      box(B, x, x + o * 0.03, F, 2.3, -0.4, -0.36, c.frame); box(B, x, x + o * 0.03, F, 2.3, 0.36, 0.4, c.frame); box(B, x, x + o * 0.03, 2.3, 2.34, -0.4, 0.4, c.frame); box(B, x, x + o * 0.03, 1.33, 1.37, -0.36, 0.36, c.frame);
      box(B, x + o * 0.03, x + o * 0.06, F + 0.95, F + 1.0, 0.22, 0.34, c.steel);
      box(B, x, x + o * 0.12, 2.5, 2.76, -0.5, 0.5, c.box); const xs = x + o * 0.122; B.quad([xs, 2.54, -0.46], [xs, 2.54, 0.46], [xs, 2.72, 0.46], [xs, 2.72, -0.46], c.sign);
      B.lamp = kit.strip; for (let i = 0; i < 9; i++) { const z = -0.36 + i * 0.085; if (i === 4) continue; B.quad([xs + o * 0.002, 2.59, z], [xs + o * 0.002, 2.59, z + 0.05], [xs + o * 0.002, 2.67, z + 0.05], [xs + o * 0.002, 2.67, z], c.amber); } B.lamp = CODE.cabin; // blank blocks for letters
    } else {
      for (const s of [-1, 1]) { box(B, x - 0.02, x + 0.05 * o + 0.02, F, 2.62, s * CAR.gangway, s * (CAR.gangway + 0.06), c.frame); box(B, x - 0.02, x + 0.06, F + 0.8, F + 0.84, s * (CAR.gangway - 0.03), s * Z, c.steel); }
      box(B, x - 0.02, x + 0.07, 2.56, 2.64, -CAR.gangway - 0.06, CAR.gangway + 0.06, c.frame);
      const out = -o * 0.32; B.quad([x, F + 0.006, -CAR.gangway], [x + out, F + 0.006, -CAR.gangway], [x + out, F + 0.006, CAR.gangway], [x, F + 0.006, CAR.gangway], c.grille); // half the plate that turns
    }
  }
  B.lamp = 0;
}

/** The leaf of a door, one metre wide from x 0 to 1, its panes left open; the same leaf as on the closed car. */
function leafGeometry(kit, type, odd) {
  const B = kit.builder(); B.lamp = 0;
  kit.doorLeaf(type, 0, 1, odd, (a, b, y0, y1, c) => B.quad([a, y0, 0], [b, y0, 0], [b, y1, 0], [a, y1, 0], c), () => {});
  return B.geometry();
}

/** t: what buildTransit() returns; its `kit` is made for this. */
export function createTramInside(t) {
  const kit = t.kit, group = new THREE.Group(), L = SECTIONS.length; group.name = 'tram-inside';
  const rooms = SECTIONS.map((S) => { const B = kit.builder(); drawRoom(B, S, kit); return B.geometry(); });
  const leaf = [leafGeometry(kit, 't8', false), leafGeometry(kit, 't7', false), leafGeometry(kit, 't7', true)], MOST = 48;
  const verts = [...rooms, ...leaf].reduce((a, g) => a + g.attributes.position.count, 0);
  const mesh = new THREE.BatchedMesh(L + MOST, verts, 0, kit.material), ids = rooms.map((g) => mesh.addInstance(mesh.addGeometry(g))), leafGeo = leaf.map((g) => mesh.addGeometry(g)), leafIds = Array.from({ length: MOST }, () => mesh.addInstance(leafGeo[0]));
  mesh.name = 'tram-inside'; mesh.frustumCulled = false; mesh.sortObjects = false; mesh.castShadow = false; mesh.receiveShadow = true; mesh.visible = false;
  const white = new THREE.Vector4(1, 1, 1, 1), tone = new THREE.Vector4(1, 1, 1, 1), m = new THREE.Matrix4(), local = new THREE.Matrix4();
  for (const id of [...ids, ...leafIds]) { mesh.setColorAt(id, white); mesh.setVisibleAt(id, false); }
  group.add(mesh); t.group.add(group);

  let slot = -1, car = -1, used = 0, was = 0;
  /** Show the room of car `c` of the train in slot j of transit.state.trains; -1: none. */
  function show(j, c) {
    slot = j; car = j < 0 ? -1 : c;
    for (let k = 0; k < L; k++) {
      const on = j >= 0 && SECTIONS[k].car === c; mesh.setVisibleAt(ids[k], on); if (posters) posters.setVisibleAt(cardIds[k], on); if (!on) continue;
      t.sectionAt(j, k, m, tone); mesh.setMatrixAt(ids[k], m); tone.w = 1; mesh.setColorAt(ids[k], tone); if (posters) { posters.setMatrixAt(cardIds[k], m); }
    }
    if (posters) posters.visible = j >= 0;
  }
  function put(k, colour, x, z, angle, w, right) {
    if (used >= MOST) return; const id = leafIds[used++]; // (angle about the upright; right: +1, -1 which way it goes from its foot)
    const c = Math.cos(angle) * right, s = Math.sin(angle); local.set(c * w, 0, -s, x, 0, 1, 0, 0, s * w, 0, c, z, 0, 0, 0, 1); local.premultiply(m); mesh.setMatrixAt(id, local); mesh.setColorAt(id, tone); mesh.setGeometryIdAt(id, leafGeo[colour]); mesh.setVisibleAt(id, true);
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
  const begin = () => { used = 0; }, end = () => { for (let i = used; i < was; i++) mesh.setVisibleAt(leafIds[i], false); was = used; mesh.visible = slot >= 0 || used > 0; };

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
    group, mesh, show, begin, leaves, end, setPosters, fields, get slot() { return slot; }, get car() { return car; },
    triangles: CARS.map((c) => rooms.slice(c.a, c.b).reduce((a, g) => a + g.attributes.position.count / 3, 0)),
  };
}

// What stands in the rooms behind ground-floor windows: which wall, which counter, which chairs, where, and how often.
//
// A kit is a room 3 to 8 m deep and as wide as the front asks for. It is a list of flat pictures (src/room-sheet.js) from the
// back to the front; the glass shader (glassKit() in src/building-glass.js) looks at each of them along the ray of a pixel, so
// a furnished room costs no triangle, no draw call and nothing in the models, and shows the same by day and lit at night.
// Rooms are picked by the look of the front (what its band of the atlas is, how wide a bay) and by a number of the wall; none
// of it was surveyed and nothing says what a real building is used for.
//
// x: metres from the left wall; below 0: from the right one; [share, metres]: share of the width, and so much more.
// z: metres behind the glass; below 0: before the back wall. Pure: runs under node (tools/test_rooms.mjs).
import { PLACES, SHEET } from './room-sheet.js';

export const CARD = 0, TURNS = 1, BOX = 2, FLAT = 3; // a sheet that stands; one that turns to the viewer (people, plants); a box; one that lies
export const HEAD = 5, PER = 4, MOST = 18;           // texels before the list, per thing, things in a room at most
export const KIT_W = HEAD + PER * MOST;

const at = (x) => (Array.isArray(x) ? x : x < 0 || Object.is(x, -0) ? [1, x] : [0, x]);
/**
 * A thing. x: where it begins; to: where the row of its copies ends (default: one copy); every: from one copy to the next (0:
 * edge to edge); y, h: foot and height (default its own); skip: share of the copies left out; jit: metres a copy may stand
 * off its place; v: which versions, [first, how many]; group: things with the same number are left out and shifted together;
 * glow: light of its own; deep: of a box or of what lies; low: only the lower part of the picture, so high.
 */
const thing = (type, name, z, x, { to = null, every = 0, y = 0, h = null, skip = 0, jit = 0, v = null, group = 0, glow = 0, deep = 0.6, low = false, wide = null } = {}) => ({ type, name, z, x, to, every, y, h, skip, jit, v, group, glow, deep, low, wide });
const card = (...a) => thing(CARD, ...a), turns = (...a) => thing(TURNS, ...a), box = (...a) => thing(BOX, ...a), flat = (...a) => thing(FLAT, ...a);
/** A picture along the whole back wall. */
const wall = (name, more = {}) => card(name, -0.02, 0, { to: -0, ...more });
/** Small tables with two chairs in a row, and their tops. */
const tables = (z, x, to, every, more = {}) => [card('set', z, x, { to, every, ...more }), flat('tabletop', z - 0.4, at(x).map((q, i) => q + i * 0.45), { to: at(to).map((q, i) => q - i * 0.45), every, y: 0.765, deep: 0.8, ...more })];
/** A table for four: chairs behind, its top, chairs before. */
const longTables = (z, x, to, every, more = {}) => [card('chairs', z + 0.62, x, { to, every, ...more }), flat('tablelong', z - 0.4, at(x).map((q, i) => q + i * 0.05), { to: at(to).map((q, i) => q - i * 0.05), every, y: 0.75, deep: 0.8, ...more, v: null }), card('chairs', z - 0.5, x, { to, every, ...more })];

// floors: 0 boards, 1 small tiles, 2 large tiles, 3 black and white, 4 plain. ceilings: 0 spots, 1 tubes, 2 panels, 3 dark with spots, 4 long lines, 5 concrete beams with tubes between
const WARM = 0, WHITE = 1, COOL = 2; // the lamps' colour
export const KITS = {
  // ---- shops ----
  cafe: { deep: 5.4, wall: 0xb9a488, side: 'dining', sideV: 1, floor: [0, 0x7d5638], ceil: 3, lamps: WARM, list: [
    wall('cafewall', { glow: 0.3 }), turns('keeper', -0.95, 1.4, { to: -1.2, every: 2.6, skip: 0.3, jit: 0.5 }), box('counter', 3.35, 0.7, { to: [0.86, 0], deep: 0.7, v: [0, 1] }),
    card('machine', 3.75, 1.1, { y: 1.05 }), card('cakes', 3.6, [0.4, 0.1], { y: 1.05, glow: 0.35 }), card('till', 3.65, [0.76, 0], { y: 1.05, v: [1, 1] }),
    turns('person', 2.75, [0.5, 0], { to: -0.8, every: 1.6, skip: 0.45, jit: 0.3 }), card('pendant', 3.3, 1.0, { to: [0.84, 0], every: 1.15, y: 2.0, glow: 3, v: [0, 1] }),
    turns('seated', 1.95, 0.4, { to: -0.6, every: 2.35, skip: 0.5, group: 3 }), ...tables(1.45, 0.3, -0.3, 2.35, { group: 2, jit: 0.1 }), turns('plant', 0.7, -1.05, { v: [0, 1] })] },
  takeaway: { deep: 5, wall: 0xc9bfae, side: 'counterwall', floor: [1, 0x9a8c7a], ceil: 0, lamps: WHITE, list: [
    wall('ovenwall', { glow: 0.35 }), turns('keeper', -0.9, 1.2, { to: -0.9, every: 1.9, skip: 0.25, jit: 0.4 }), box('counter', 3.0, 0.4, { to: [0.9, 0], deep: 0.7, v: [2, 1] }),
    card('cakes', 3.2, 0.7, { to: [0.6, 0], y: 1.05, glow: 0.4 }), card('till', 3.25, [0.7, 0], { y: 1.05 }), turns('person', 2.25, [0.35, 0], { to: -0.4, every: 1.3, skip: 0.4, jit: 0.25 }),
    card('pendant', 2.95, 0.7, { to: [0.9, 0], every: 1.3, y: 2.05, glow: 3, v: [1, 1] }), ...tables(1.15, 0.2, [0.62, 0], 2.1, { group: 2, v: [1, 1] }), card('parcel', 0.7, -0.9, { v: [0, 1] })] },
  bakery: { deep: 4.8, wall: 0xd6c6a8, side: 'goods', sideV: 1, floor: [1, 0xa58d72], ceil: 0, lamps: WARM, list: [
    wall('goods', { v: [1, 1] }), card('art', -0.05, [0.5, -0.75], { y: 2.2, h: 0.7, v: [0, 1] }), turns('keeper', -0.9, [0.3, 0], { to: -0.8, every: 1.8, skip: 0.2, jit: 0.3 }), box('counter', 2.75, 0.6, { to: -0.7, deep: 0.7, v: [0, 1] }),
    card('cakes', 2.9, 0.75, { to: [0.72, 0], y: 1.05, glow: 0.45 }), card('till', 3.0, [0.78, 0], { y: 1.05 }), card('pendant', 2.7, 0.8, { to: -0.8, every: 1.4, y: 2.0, glow: 3, v: [2, 1] }),
    turns('person', 2.05, 0.6, { to: -0.8, every: 1.9, skip: 0.5, jit: 0.4 }), card('parcel', 1.5, -1.0, { v: [1, 1] }), ...tables(1.1, 0.3, [0.6, 0], 2.2, { group: 2 })] },
  grocer: { deep: 7.6, wall: 0xc9c9c2, side: 'goods', floor: [1, 0xa3a29c], ceil: 1, lamps: WHITE, list: [
    wall('fridge', { glow: 0.55 }), turns('person', 6.2, 1.6, { to: -1, every: 3.1, skip: 0.4, jit: 0.8 }), box('gondola', 4.9, 1.5, { to: [0.66, 0], deep: 0.8 }), turns('person', 4.1, 1.2, { to: -2, every: 3.4, skip: 0.45, jit: 0.8 }),
    box('gondola', 2.7, 1.3, { to: [0.6, 0], deep: 0.8 }), turns('keeper', 2.95, -1.9, { v: [0, 4] }), box('counter', 1.9, -2.5, { to: -0.5, deep: 0.6, v: [3, 1] }), card('till', 2.1, -1.3, { y: 1.05 }), card('pots', 2.05, -2.4, { y: 1.05, h: 0.5, wide: 0.86 }),
    turns('person', 1.75, 1.0, { to: [0.6, 0], every: 2.2, skip: 0.55, jit: 0.5 }), card('produce', 1.0, 0.4, { to: [0.62, 0], every: 1.75 }), card('parcel', 0.8, [0.64, 0], { v: [1, 1] })] },
  clothes: { deep: 6.8, wall: 0xd8d2c6, side: 'wear', floor: [0, 0xa98a66], ceil: 0, lamps: WHITE, list: [
    wall('wear', {}), card('art', -0.05, 0.9, { to: -0.8, every: 2.7, y: 2.5, h: 0.95, wide: 1.3 }), turns('keeper', -0.8, -2.3, { skip: 0.2 }), box('counter', 5.0, -2.9, { to: -0.8, deep: 0.55, v: [3, 1] }), card('till', 5.2, -1.6, { y: 1.05, v: [1, 1] }), card('rail', 4.3, 0.7, { to: -1.6, every: 2.2, jit: 0.2 }),
    turns('person', 3.6, 0.8, { to: -0.8, every: 2.4, skip: 0.45, jit: 0.6 }), flat('rug', 2.2, [0.5, -1.2], { deep: 1.6, y: 0.01 }), card('piles', 3.0, [0.5, -1.6], { v: [0, 2] }), card('rail', 2.0, -2.2, {}), card('rail', 2.0, 0.3, {}),
    turns('mannequin', 0.85, 0.5, { to: -0.4, every: 1.35, skip: 0.2, jit: 0.2 })] },
  boutique: { deep: 5.2, wall: 0xc7b8a2, side: 'shoes', floor: [4, 0x8d8478], ceil: 3, lamps: WARM, list: [
    wall('shoes', {}), card('art', -0.05, [0.5, -0.75], { y: 2.2, h: 0.7, v: [1, 1] }), turns('person', 4.2, 3.0, { to: -0.8, every: 2.5, skip: 0.4, jit: 0.5 }), card('rail', 3.6, -2.1, {}), turns('keeper', 3.9, 0.9, {}), box('counter', 3.0, 0.5, { to: 2.3, deep: 0.5, v: [1, 1] }), card('till', 3.2, 1.0, { y: 1.05, v: [1, 1] }),
    flat('rug', 1.3, [0.5, -1.2], { deep: 1.6, y: 0.01, v: [1, 1] }), turns('armchair', 2.1, [0.5, -0.9], {}), turns('armchair', 2.0, [0.5, 0.2], {}), card('pendant', 2.0, 0.9, { to: -0.7, every: 1.5, y: 2.1, glow: 3, v: [1, 1] }), turns('mannequin', 0.8, 0.3, { to: -0.3, every: 1.25, skip: 0.25, jit: 0.15 }), turns('plant', 1.0, -0.95, { v: [1, 1], skip: 0.5 })] },
  books: { deep: 6.2, wall: 0xb8a58a, side: 'books', floor: [0, 0x7a5232], ceil: 0, lamps: WARM, list: [
    wall('books', {}), card('board', -0.05, [0.5, -1], { y: 2.25, h: 0.6, v: [1, 1] }), turns('person', 5.2, 0.7, { to: -0.7, every: 2.6, skip: 0.45, jit: 0.7 }), box('books', 3.7, 0.9, { to: [0.55, 0], deep: 0.5, h: 1.42, low: true, v: [1, 1] }), turns('keeper', 4.3, -1.7, {}), box('counter', 3.5, -2.4, { to: -0.4, deep: 0.6, v: [0, 1] }), card('till', 3.7, -1.2, { y: 1.05 }),
    turns('person', 2.9, 0.6, { to: -1, every: 2.7, skip: 0.5, jit: 0.6 }), card('piles', 2.0, 0.6, { to: -1.4, every: 2.4, v: [0, 1], jit: 0.2 }), card('pendant', 2.2, 0.9, { to: -0.6, every: 1.9, y: 2.15, glow: 3, v: [0, 1] }), turns('lamp', 1.15, -1.75, { glow: 1.6 }), turns('armchair', 1.0, -1.3, {}), box('books', 0.55, 0.3, { to: [0.4, 0], deep: 0.35, h: 0.72, low: true, v: [0, 1] })] },
  packets: { deep: 6.4, wall: 0xe0e2de, side: 'packets', floor: [2, 0xb4b3ac], ceil: 2, lamps: COOL, list: [
    wall('packets', { glow: 0.12 }), card('board', -0.05, 1.0, { to: -0.9, every: 3.4, y: 2.5, h: 0.75, wide: 1.25, v: [1, 1] }), turns('keeper', -0.95, 1.2, { to: -1, every: 2.3, skip: 0.2, jit: 0.4 }), box('counter', 4.6, 0.6, { to: [0.7, 0], deep: 0.7, v: [3, 1] }), card('till', 4.8, 1.3, { to: [0.66, 0], every: 1.9, y: 1.05, v: [1, 1] }), turns('person', 3.9, 0.7, { to: -0.7, every: 2.1, skip: 0.45, jit: 0.4 }),
    box('gondola', 2.5, 1.0, { to: [0.52, 0], deep: 0.8, v: [1, 1] }), box('gondola', 2.5, [0.62, 0], { to: -0.7, deep: 0.8, v: [1, 1] }), turns('person', 1.8, 0.8, { to: -0.8, every: 2.9, skip: 0.55, jit: 0.8 }), card('parcel', 1.0, 0.3, { v: [1, 1] }), turns('plant', 0.8, -1.05, { v: [1, 1] })] },
  dining: { deep: 7.2, wall: 0xb98a5a, side: 'dining', floor: [0, 0x5f3f28], ceil: 3, lamps: WARM, list: [
    wall('dining', { v: [0, 1] }), card('bottles', -0.04, 0.5, { to: [0.55, 0] }), card('door', -0.05, -1.4, { v: [1, 1] }), turns('keeper', -0.95, 1.0, { to: [0.5, 0], every: 1.7, skip: 0.2, jit: 0.3 }), box('counter', 5.3, 0.5, { to: [0.56, 0], deep: 0.6, v: [1, 1] }), card('stool', 5.0, 0.8, { to: [0.55, 0], every: 0.72 }),
    turns('seated', 4.0, 0.9, { to: -0.6, every: 2.5, skip: 0.35 }), ...longTables(3.3, 0.5, -0.4, 2.5, { group: 2 }), turns('person', 2.3, 0.6, { to: -0.6, every: 4.1, skip: 0.5, jit: 1 }), card('pendant', 1.4, 1.1, { to: -0.7, every: 2.3, y: 1.9, glow: 3, v: [2, 1] }),
    turns('seated', 1.95, 0.4, { to: -0.6, every: 2.3, skip: 0.4, group: 5 }), ...tables(1.35, 0.35, -0.2, 2.3, { group: 6, v: [0, 1] })] },
  bistro: { deep: 6, wall: 0xcfc3a6, side: 'dining', sideV: 1, floor: [3, 0x8d8a84], ceil: 0, lamps: WARM, list: [
    wall('dining', { v: [1, 1] }), card('art', -0.05, 0.7, { to: -0.6, every: 2.3, y: 2.5, h: 0.8, wide: 1.1 }), card('settle', -0.55, 0.3, { to: -0.3 }), turns('seated', -0.8, 0.5, { to: -0.4, every: 1.9, skip: 0.35, jit: 0.2 }), ...tables(4.4, 0.3, -0.3, 1.9, { group: 2, v: [1, 1] }), turns('keeper', 3.4, 1.0, { to: -1, every: 4, skip: 0.3, jit: 1 }), card('pendant', 2.4, 0.9, { to: -0.6, every: 2.2, y: 1.95, glow: 3, v: [0, 1] }),
    turns('seated', 2.75, 0.6, { to: -0.6, every: 2.6, skip: 0.4 }), ...longTables(2.0, 0.3, -0.3, 2.6, { group: 7, v: [1, 1] }), turns('plant', 0.7, 0.1, { v: [2, 1] }), turns('plant', 0.7, -1.1, { v: [2, 1] })] },
  training: { deep: 7.4, wall: 0xb9b8b2, side: 'mirrors', floor: [4, 0x3a3c40], ceil: 1, lamps: COOL, list: [
    wall('mirrors', { glow: 0.06 }), card('weights', 6.6, 0.5, { to: [0.6, 0], every: 1.95 }), turns('person', 5.4, 0.8, { to: -0.8, every: 2.6, skip: 0.4, jit: 0.7 }), card('weights', 4.4, -2.4, {}), card('treadmill', 4.2, 0.5, { to: [0.62, 0], every: 1.3 }), turns('treadmill', 1.95, 0.5, { to: -0.3, every: 1.35 }), turns('runner', 1.9, 0.5, { to: -0.3, every: 1.35, skip: 0.4 }), turns('plant', 0.7, -0.9, { v: [1, 1] })] },
  salon: { deep: 5, wall: 0xc9c1b2, side: 'stations', floor: [2, 0xb9b2a4], ceil: 0, lamps: WHITE, list: [
    wall('stations', { glow: 0.25 }), turns('salon', 3.7, 0.4, { to: -0.2, every: 1.6 }), turns('keeper', 3.35, 0.9, { to: -0.2, every: 1.6, skip: 0.5, jit: 0.15 }), box('counter', 2.0, -2.0, { to: -0.4, deep: 0.5, v: [2, 1] }), card('till', 2.2, -1.2, { y: 1.05, v: [1, 1] }), card('pots', 2.15, -1.95, { y: 1.05, h: 0.4, wide: 0.7, v: [1, 1] }), card('pendant', 2.4, 0.8, { to: -0.6, every: 1.6, y: 2.15, glow: 3, v: [1, 1] }),
    turns('seated', 1.3, 0.4, { to: [0.55, 0], every: 0.95, skip: 0.5, group: 3 }), turns('armchair', 1.0, [0.55, 0], {}), turns('plant', 0.7, 0.1, { v: [0, 1] })] },
  bikes: { deep: 6.4, wall: 0x9aa09c, side: 'workshop', floor: [4, 0x77736c], ceil: 1, lamps: WHITE, list: [
    wall('workshop', {}), turns('keeper', -0.9, 1.2, { to: -1, every: 3, skip: 0.2, jit: 0.6 }), box('counter', 4.7, 0.6, { to: 2.8, deep: 0.6, v: [1, 1] }), card('till', 4.9, 1.8, { y: 1.05 }), card('bike', 4.4, 3.0, { to: -0.2, every: 1.9 }), turns('person', 3.4, 0.8, { to: -0.8, every: 2.9, skip: 0.4, jit: 0.8 }), card('bike', 2.7, 0.4, { to: -0.3, every: 2.05, jit: 0.1 }), card('bike', 1.2, 0.7, { to: -0.4, every: 2.3, jit: 0.2, skip: 0.15 }), card('parcel', 0.8, 0.1, { v: [0, 1] })] },
  furnishing: { deep: 6.8, wall: 0xcdbfa6, side: 'homeware', floor: [0, 0x9a7650], ceil: 0, lamps: WARM, list: [
    wall('homeware', {}), card('art', -0.05, 0.5, { to: -0.4, every: 2.4, y: 2.2, h: 0.75 }), turns('person', 5.6, 0.7, { to: -0.7, every: 3, skip: 0.4, jit: 0.8 }), flat('rug', 3.3, 0.6, { to: -0.4, every: 3.4, deep: 1.6, y: 0.01 }), card('sofa', 4.6, 0.8, { to: -0.4, every: 3.4, group: 3 }), turns('lamp', 4.5, 2.9, { to: -0.3, every: 3.4, glow: 1.6 }), turns('person', 2.9, 1.0, { to: -0.8, every: 3.4, skip: 0.5, jit: 1 }),
    turns('armchair', 2.4, 0.5, { to: -0.4, every: 2.1, jit: 0.2 }), card('pendant', 1.6, 0.7, { to: -0.5, every: 1.2, y: 2.0, glow: 3 }), ...tables(1.3, 0.6, -0.3, 2.9, { group: 7 }), turns('plant', 0.7, 0, { to: -0.2, every: 4.2, v: [0, 3] })] },
  plants: { deep: 4.8, wall: 0xb7b59f, side: 'counterwall', floor: [1, 0x8f8b82], ceil: 0, lamps: WHITE, list: [
    wall('goods', { v: [1, 1] }), turns('keeper', 3.6, -2.0, {}), box('counter', 2.8, -2.6, { to: -0.5, deep: 0.6, v: [0, 1] }), card('pots', 3.0, -2.3, { y: 1.05, h: 0.5 }), box('counter', 2.6, 0.3, { to: [0.5, 0], deep: 0.5, h: 0.95, v: [0, 1] }), card('pots', 2.8, 0.35, { to: [0.5, 0], y: 0.95, v: [0, 2] }), box('counter', 1.9, 0.3, { to: [0.52, 0], deep: 0.6, h: 0.5, low: true, v: [0, 1] }), card('pots', 2.1, 0.35, { to: [0.52, 0], y: 0.5, v: [1, 1] }),
    turns('person', 1.9, [0.55, 0], { to: -0.4, every: 1.6, skip: 0.5, jit: 0.3 }), card('pendant', 2.4, 0.8, { to: -0.5, every: 1.7, y: 2.1, glow: 3, v: [2, 1] }), card('pots', 0.9, 0.2, { to: -0.6, every: 1.3, v: [0, 2] }), turns('plant', 0.7, -1.1, { v: [0, 3] })] },
  // ---- halls: wide, so their things come again and again ----
  reception: { deep: 7.4, wall: 0xb9ab96, side: 'slats', floor: [2, 0xa59a88], ceil: 4, lamps: WHITE, list: [
    wall('slats', {}), card('lifts', -0.05, 1.0, { to: -0.8, every: 13 }), card('art', -0.06, 6.0, { to: -1, every: 13, y: 1.1, h: 1.3, wide: 1.8 }), turns('person', 6.2, [0.5, -0.8], {}), box('counter', 5.0, [0.5, -1.7], { to: [0.5, 1.7], deep: 0.8, v: [0, 1] }), card('till', 5.3, [0.5, 0.3], { y: 1.05, v: [1, 1] }),
    turns('person', 4.4, 1.5, { to: -1, every: 4.7, skip: 0.45, jit: 1.6 }), flat('rug', 2.0, 0.9, { to: -0.8, every: 8.2, deep: 1.8, y: 0.01 }), card('sofa', 3.3, 1.2, { to: -0.8, every: 8.2 }), turns('seated', 3.3, 3.4, { to: -0.8, every: 8.2, skip: 0.4, jit: 0.1 }), turns('person', 2.65, 2.6, { to: -1, every: 6.1, skip: 0.5, jit: 1.5 }), turns('armchair', 2.0, 0.5, { to: -0.8, every: 2.75, skip: 0.45 }), turns('plant', 1.2, 0.2, { to: -0.2, every: 4.6, v: [0, 3], jit: 0.4 })] },
  tellers: { deep: 6.6, wall: 0xc4b8a2, side: 'dining', sideV: 1, floor: [2, 0xb0a48e], ceil: 2, lamps: WHITE, list: [
    wall('slats', {}), turns('person', 6.0, 1.2, { to: -1, every: 1.8, skip: 0.35 }), card('teller', 5.3, 0.8, { to: -0.8, every: 1.8, glow: 0.05 }), turns('person', 4.5, 1.2, { to: -1, every: 2.6, skip: 0.45, jit: 0.4 }), turns('seated', 3.2, 0.9, { to: -0.8, every: 5.2, skip: 0.2 }), card('desk', 2.7, 0.5, { to: -0.6, every: 5.2, v: [1, 1] }), turns('armchair', 2.0, 2.9, { to: -0.6, every: 2.6, skip: 0.2 }), turns('person', 1.45, 2, { to: -1, every: 5.7, skip: 0.5, jit: 1.2 }), turns('plant', 1.0, 0.1, { to: -0.1, every: 3.9, v: [0, 3], jit: 0.3 })] },
  lounge: { deep: 7, wall: 0xd6d0c2, side: 'dining', sideV: 1, floor: [0, 0x9a7a56], ceil: 0, lamps: WARM, list: [
    card('art', -0.05, 0.9, { to: -0.5, every: 2.9, y: 1.2, h: 1.25, wide: 1.7 }), turns('person', 6.0, 1, { to: -1, every: 4.3, skip: 0.45, jit: 1.4 }), flat('rug', 3.6, 0.6, { to: -0.4, every: 5.3, deep: 1.8, y: 0.01 }), card('sofa', 5.0, 0.8, { to: -0.4, every: 5.3 }), turns('lamp', 4.9, 3.1, { to: -0.4, every: 5.3, glow: 1.6 }), turns('seated', 4.7, 3.8, { to: -0.8, every: 5.3, skip: 0.35 }), turns('armchair', 3.5, 0.9, { to: -0.6, every: 2.65, skip: 0.3, jit: 0.3 }),
    card('pendant', 1.9, 1.3, { to: -0.5, every: 1.75, y: 2.1, glow: 3, v: [1, 1] }), turns('seated', 2.35, 0.5, { to: -0.6, every: 2.6, skip: 0.45 }), ...tables(1.7, 0.4, -0.3, 2.6, { group: 6, skip: 0.15, v: [1, 1] }), turns('plant', 0.9, 2.1, { to: -0.2, every: 5.2, v: [0, 3] })] },
  reading: { deep: 7, wall: 0xc6b699, side: 'books', floor: [4, 0x5d6468], ceil: 4, lamps: WHITE, list: [
    wall('books', {}), card('board', -0.05, 1.2, { to: -0.5, every: 5.1, y: 2.25, h: 0.7 }), turns('person', 5.9, 1.0, { to: -1, every: 3.4, skip: 0.4, jit: 1 }), turns('seated', 4.6, 0.9, { to: -0.6, every: 1.35, skip: 0.45 }), ...longTables(3.9, 0.5, -0.4, 2.7, { group: 2, v: [1, 1] }), turns('person', 2.9, 1.5, { to: -1, every: 5.9, skip: 0.5, jit: 1.6 }), card('sofa', 2.0, 0.8, { to: -0.4, every: 6.3 }), turns('lamp', 1.9, 2.8, { to: -0.4, every: 6.3, glow: 1.6 }), turns('seated', 1.85, 5.0, { to: -0.8, every: 6.3, skip: 0.4, jit: 0.2 }), turns('armchair', 1.6, 3.9, { to: -0.4, every: 6.3 }), turns('plant', 0.9, 5.3, { to: -0.2, every: 6.3, v: [0, 3] })] },
  // ---- where people live: the way in ----
  entry: { deep: 5.4, wall: 0xcbbfa8, side: 'dining', sideV: 1, floor: [2, 0xa09482], ceil: 0, lamps: WARM, list: [
    card('mail', -0.04, 0.5, { to: -0.5, every: 12.8, y: 0.62 }), card('lifts', -0.05, 2.7, { to: -0.3, every: 12.8 }), card('art', -0.05, 7.4, { to: -0.6, every: 12.8, y: 1.15, h: 1.2, wide: 1.64 }), card('door', -0.05, 10.4, { to: -0.6, every: 12.8, v: [1, 1] }), turns('person', 4.3, 1.4, { to: -1, every: 12.8, skip: 0.2 }), box('counter', 3.3, 0.8, { to: 2.9, deep: 0.6, v: [0, 1] }), flat('rug', 1.6, 3.2, { to: -0.3, every: 6.4, deep: 1.6, y: 0.01, v: [1, 1] }), card('sofa', 2.8, 3.4, { to: -0.3, every: 6.4 }), turns('lamp', 2.7, 5.4, { to: -0.2, every: 6.4, glow: 1.6 }), turns('seated', 2.7, 6.1, { to: -0.3, every: 6.4, skip: 0.4 }), turns('person', 2.25, 1.7, { to: -0.8, every: 5.6, skip: 0.55, jit: 0.9 }), turns('armchair', 1.7, 0.8, { to: -0.3, every: 6.4 }), turns('plant', 0.9, 0.1, { to: -0.1, every: 3.3, v: [0, 3] })] },
  parlour: { deep: 4.8, wall: 0xb8a68a, side: 'books', sideV: 1, floor: [0, 0x7a5232], ceil: 0, lamps: WARM, list: [
    card('art', -0.05, 0.6, { to: -0.3, every: 2.6, y: 1.15 }), flat('rug', 1.6, 0.4, { to: -0.2, every: 4.6, deep: 1.7, y: 0.01 }), card('sofa', 3.6, 0.6, { to: -0.2, every: 3.4 }), turns('lamp', 3.5, 2.6, { to: -0.1, every: 3.4, glow: 1.6 }), turns('seated', 3.3, 3.15, { to: -0.2, every: 3.4, skip: 0.4 }), turns('armchair', 2.0, 0.5, { to: -0.2, every: 1.9, skip: 0.2 }), turns('plant', 0.9, -1.1, { v: [0, 3] })] },
  mailroom: { deep: 3.6, wall: 0xcbbfa8, side: 'dining', floor: [3, 0x8d8a84], ceil: 0, lamps: WARM, list: [
    card('door', -0.04, -1.2, { v: [1, 1] }), card('mail', -0.04, 0.3, { y: 0.62 }), card('art', -0.05, [0.5, -0.4], { y: 2.2, h: 0.55, wide: 0.75 }), turns('person', 2.5, 0.6, { to: -0.4, every: 2, skip: 0.65, jit: 0.6 }), flat('rug', 0.7, [0.5, -1.2], { deep: 1.5, y: 0.01, v: [1, 1] }), turns('plant', 1.3, 0.05, { v: [0, 3] }), card('pendant', 1.6, [0.5, -0.25], { y: 2.1, glow: 3, v: [1, 1] })] },
  // ---- an open parking level, seen through its long openings ----
  parking: { deep: 15, wall: 0xb4b1a6, side: null, floor: [4, 0x7b7a76], ceil: 5, lamps: WHITE, list: [
    card('door', -0.04, 4.0, { every: 24, to: -0, v: [1, 1] }), card('car', 13.6, 0.5, { to: -0.2, every: 2.6, skip: 0.3, jit: 0.1, v: [0, 4] }), card('column', 8.8, 5.7, { to: -0, every: 6, h: 10, wide: 0.6 }), card('car', 8.0, 0.5, { to: -0.2, every: 2.6, skip: 0.45, jit: 0.1, v: [0, 4] }),
    card('column', 3.6, 5.7, { to: -0, every: 6, h: 10, wide: 0.6 }), card('car', 1.1, 0.4, { to: -0.2, every: 2.6, skip: 0.5, jit: 0.1, v: [0, 4] })] },
  // ---- offices ----
  desks: { deep: 6, wall: 0xc9c7bf, side: 'binders', floor: [4, 0x54585c], ceil: 2, lamps: WHITE, list: [
    wall('binders', {}), card('art', -0.05, 1.0, { to: -0.4, every: 3.3, y: 2.2, h: 0.55, wide: 0.75 }), turns('person', 4.8, 0.7, { to: -0.7, every: 3.7, skip: 0.5, jit: 1 }), turns('seated', 3.6, 0.8, { to: -0.4, every: 2.2, skip: 0.35 }), card('desk', 3.2, 0.4, { to: -0.3, every: 2.2 }), turns('seated', 1.8, 1.0, { to: -0.4, every: 2.4, skip: 0.4 }), card('desk', 1.4, 0.6, { to: -0.3, every: 2.4 }), turns('plant', 0.7, -1.05, { v: [0, 3] })] },
  meeting: { deep: 5.4, wall: 0xd2cec2, side: 'slats', floor: [4, 0x666a6a], ceil: 4, lamps: WHITE, list: [
    card('board', -0.05, [0.5, -1.0], { y: 0.95, h: 1.3, wide: 2.1 }), card('door', -0.04, -1.2, { v: [0, 1] }), turns('seated', 3.5, 0.6, { to: -0.6, every: 0.95, skip: 0.45 }), ...longTables(2.7, 0.4, -0.4, 1.7, { v: [1, 1] }), card('pendant', 2.7, 0.9, { to: -0.8, every: 1.6, y: 2.05, glow: 3, v: [0, 1] }), turns('plant', 0.8, 0.05, { v: [0, 3] })] },
};
export const KIT_NAMES = Object.keys(KITS);

// ---- which rooms a front may have: sixteen lots each -----------------------------------------------------------------
/** By the look of the front. narrow: under 7.2 m from wall to wall. */
export const LOTS = {
  shopNarrow: ['cafe', 'cafe', 'takeaway', 'takeaway', 'bakery', 'bakery', 'boutique', 'boutique', 'salon', 'salon', 'books', 'packets', 'plants', 'dining', 'bistro', 'clothes'],
  shopWide: ['cafe', 'grocer', 'grocer', 'clothes', 'clothes', 'books', 'packets', 'dining', 'dining', 'bistro', 'training', 'bikes', 'furnishing', 'furnishing', 'salon', 'plants'],
  hall: ['reception', 'reception', 'reception', 'reception', 'reception', 'lounge', 'lounge', 'lounge', 'lounge', 'reading', 'reading', 'reading', 'tellers', 'tellers', 'reception', 'lounge'],
  hallNarrow: ['meeting', 'parlour', 'parlour', 'bistro', 'lounge', 'desks', 'meeting', 'cafe', 'reading', 'parlour', 'desks', 'lounge', 'bistro', 'reading', 'meeting', 'parlour'],
  home: ['entry'], homeNarrow: ['mailroom', 'mailroom', 'parlour', 'mailroom'],
  front: ['reception', 'reception', 'lounge', 'dining', 'reception', 'reading', 'cafe', 'lounge', 'reception', 'clothes', 'dining', 'reading', 'furnishing', 'lounge', 'bistro', 'tellers'], // glass without paint, any width
  office: ['desks', 'desks', 'meeting', 'desks'],
};
export const LOT_NAMES = Object.keys(LOTS);
export const KIT_ROWS = KIT_NAMES.length + LOT_NAMES.length;

// ---- as numbers for the shader --------------------------------------------------------------------------------------
const linear = (hex) => [hex >> 16 & 255, hex >> 8 & 255, hex & 255].map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
/** The part of the sheet a version of a thing fills: left, top, width, height, 0..1. */
const part = (p, v, share = 1) => [(p.u + v * p.step) / SHEET.w, (p.v + p.h * (1 - share)) / SHEET.h, p.w / SHEET.w, (p.h * share) / SHEET.h];
const lookOf = (name) => (name === 'counterwall' ? null : name);

/**
 * One row a kit, then one row a list of lots. Texels of a kit: [depth, things, floor, ceiling] [wall rgb, width of the side
 * walls' picture, 0: none] [its part of the sheet] [its height, lamps, 0, 0] [floor rgb, 0], and of each thing
 * [z, foot, height, type + 8 (versions - 1) + 64 skip/15 + 1024 jitter in 0.1 m + 16384 group] [begin: share, metres; end: share,
 * metres] [part of the sheet] [every, width, depth, glow].
 * @returns {Float32Array} KIT_ROWS rows of `width` texels
 */
export function kitTable(width) {
  if (width < KIT_W) throw new Error('rooms: table too narrow');
  const D = new Float32Array(width * KIT_ROWS * 4);
  KIT_NAMES.forEach((name, row) => {
    const k = KITS[name], put = (i, ...v) => D.set(v, (row * width + i) * 4), side = lookOf(k.side), s = side ? PLACES[side] : null;
    if (k.list.length > MOST) throw new Error(`rooms: ${name} has ${k.list.length} things, ${MOST} fit`);
    put(0, k.deep, k.list.length, k.floor[0], k.ceil);
    put(1, ...linear(k.wall), s ? s.width : 0);
    put(2, ...(s ? part(s, k.sideV ?? 0) : [0, 0, 0, 0]));
    put(3, s ? s.height : 0, k.lamps, 0, 0);
    put(4, ...linear(k.floor[1]), 0);
    k.list.forEach((t, i) => {
      const p = PLACES[t.name];
      if (!p) throw new Error(`rooms: ${name}: no picture ${t.name}`);
      // several rows of the same people in a room: each row has versions of its own, so nobody is there twice
      const rows = t.v ? [] : k.list.filter((o) => o.name === t.name && !o.v), own = Math.max(1, Math.floor(p.n / (rows.length || 1)));
      const [first, many] = t.v ?? (['person', 'keeper', 'seated'].includes(t.name) ? [(rows.indexOf(t) * own) % p.n, own] : [0, p.n]), h = t.h ?? p.height, wide = t.wide ?? p.width * (t.h && !t.low && t.type !== BOX ? t.h / p.height : 1), z = t.z < 0 ? k.deep + t.z : t.z, from = at(t.x);
      const to = t.to === null ? [from[0], from[1] + wide + 0.01] : at(t.to);
      if (first + many > p.n) throw new Error(`rooms: ${name}: ${t.name} has no version ${first + many - 1}`);
      put(HEAD + i * PER, z, t.y, h, t.type + 8 * (many - 1) + 64 * Math.round(t.skip * 15) + 1024 * Math.min(15, Math.round(t.jit * 10)) + 16384 * (t.group || 20 + i));
      put(HEAD + i * PER + 1, ...from, ...to);
      put(HEAD + i * PER + 2, ...part(p, first, t.low ? h / p.height : 1));
      put(HEAD + i * PER + 3, t.every || wide, wide, t.deep, t.glow);
    });
  });
  LOT_NAMES.forEach((name, i) => { const row = KIT_NAMES.length + i, lots = LOTS[name]; for (let q = 0; q < 16; q++) D[(row * width + q) * 4] = KIT_NAMES.indexOf(lots[q % lots.length]); });
  return D;
}

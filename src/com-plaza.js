// The lawn and plaza before the College of Communication (640 Commonwealth Avenue): what stands where. Pure data, read by
//   src/markings.js                       mulch beds, the fountain's paving and basin, the grass of the banks
//   src/com-banks.js                      the banks that fall from the south walk to the basement
//   src/furniture/lawn_chairs.js          lawn chairs, red tables, granite benches (they get their sitters from src/seats.js)
//   tools/closeup/com_plaza.py            the fountain, low walls, boulders, rails, the pillar, the basement's wall (its numbers: PLAN below)
//   tools/streets/parts/com_plaza.mjs     hedges, shrubs, low plants
//   src/trees-landscape.js, src/citylights-place.js, src/street-solids.js, tools/bake_cover.mjs
// World metres, x east, z south, read off the state's air photos of 2019 to 2025 and the federal lidar of 2021. Sources, how
// certain each thing is, and what is not known: refs/survey/com-plaza.md.

/** Between the avenue's walk, Hinsdale Mall, the court in the east and the building: no lamp, tree or shrub by rule. */
export const comZone = (x, z) => x > 382 && x < 457 && z > 74 + (x - 384) * 0.125 && z < 111.5 + (x - 380) * 0.169;

/** Mulch in the walks' corners, at the crossing and round the fountain, as [x, z, ...]. */
const round = (r) => { for (let n = 0; n < 2; n++) r = r.flatMap((v, i) => { if (i & 1) return []; const j = (i + 2) % r.length; return [0.8 * v + 0.2 * r[j], 0.8 * r[i + 1] + 0.2 * r[j + 1], 0.2 * v + 0.8 * r[j], 0.2 * r[i + 1] + 0.8 * r[j + 1]]; }); return r; };
export const COM_BEDS = Object.fromEntries(Object.entries({
  corner: [386.2, 73.9, 391.5, 79.9, 388.4, 80.6, 385.3, 79.6],
  north: [393.2, 74.9, 398.4, 75.7, 397.7, 78.7, 395.9, 79.6, 392.9, 76.2],
  crossN: [403.8, 90.2, 405.2, 89.9, 407.1, 90.6, 408.7, 91.9, 406.2, 93.1, 405.6, 92.9],
  crossW: [400.3, 92.1, 401.5, 91.7, 403.3, 94.1, 403.0, 94.5, 399.7, 95.9, 399.1, 94.3],
  crossE: [407.2, 95, 409.4, 93.9, 410.1, 95.6, 409.7, 98.4, 408.8, 98.2],
  crossS: [404.0, 96.6, 405.5, 99.2, 403.8, 100.1, 401.6, 99.4, 400.6, 98.1],
  west: [386.1, 100.7, 388, 99.9, 390, 100.1, 389.4, 101.3, 387.1, 101.7],
  small: [391.9, 102.8, 393, 101.3, 395.6, 100.6, 397.6, 101.7, 397.9, 103.9, 394.2, 103.6],
  smallE: [405.8, 103.4, 407.7, 103.2, 409, 104.9, 408.2, 105.5, 405.7, 105.1],
  south: [411.8, 104.3, 413.3, 103.5, 415.3, 104, 416, 105.6, 413.4, 105.4],
  east: [425.8, 83.4, 427, 81.6, 429.3, 80.7, 431.2, 80.9, 431.1, 81.4, 426.6, 83.4],
  top: [433.6, 83.7, 437.8, 82.2, 439.4, 82.5, 440.5, 83.4, 437, 84.5],
  fountain: [430.7, 89.2, 431.6, 88.1, 433.2, 87.3, 435.4, 87, 437.4, 87.4, 439.1, 88.5, 440.3, 90.6, 435.5, 90.1],
  strip: [427.5, 105.5, 446.4, 108.6, 446.3, 109.3, 427.4, 106.2],
}).map(([k, r]) => [k, round(r)]));
/** The armillary sphere's round bed (the sphere: src/props-data.js). */
export const SPHERE_BED = { x: 429.6, z: 102.1, r: 1.7 };

/** Trees: x, z, height and width (lidar), form (src/trees/kinds; the kinds themselves are NOT RESOLVED: the form is what comes
 *  nearest to the crown seen from above). */
export const COM_TREES = [
  [387.5, 78.4, 5.4, 5.8, 'cherry'], [395.9, 77.5, 5.7, 6, 'cherry'], [411.7, 81.3, 5, 6.6, 'cherry'], [428.3, 81.45, 4, 5.2, 'cherry'],
  [391.4, 87.6, 4.4, 3.2, 'cherry'], [393.4, 92.6, 7.8, 8.2, 'pine'], [384.6, 95.6, 11.3, 8, 'maple'], [388, 97.3, 11.9, 8.4, 'maple'],
  [387.7, 100.3, 10, 7.4, 'maple'], [395, 102.6, 6, 4.4, 'cherry'], [440.7, 87.1, 7.4, 3.6, 'honeylocust'], [447.7, 91.6, 6.5, 3.4, 'honeylocust'],
  [450.4, 98.9, 7, 3.6, 'honeylocust'], [435.4, 104.6, 8.4, 7.4, 'cherry'], [440.8, 107.2, 4.9, 2.6, 'cherry'],
];

/** Lamps of the lidar that the city's list lacks: [x, z]. */
export const COM_LAMPS = [[446.3, 88.4], [450.35, 104]];

/** The frame of the building's front and of the fountain, which stands square to it: s along the wall from its west corner, d out from it. */
export const FRONT = { o: [380.1, 111.2], u: [0.9861, 0.1664] };
export const frontAt = (s, d) => [FRONT.o[0] + FRONT.u[0] * s + FRONT.u[1] * d, FRONT.o[1] + FRONT.u[1] * s - FRONT.u[0] * d];
/** The fountain (Edward Monti, 1976): its platform's north-west corner; a along the front (east), b towards the building. */
export const FOUNTAIN = { o: [431, 89.4], w: 9.1, d: 8.7, basin: [-2.75, 1, 0, 7.75] };
export const fountainAt = (a, b) => [FOUNTAIN.o[0] + FRONT.u[0] * a - FRONT.u[1] * b, FOUNTAIN.o[1] + FRONT.u[1] * a + FRONT.u[0] * b];

/** Banks: stations along the front, [s, d of the upper edge, d of the foot, height of the foot]; from the foot to the wall it is level. */
export const BANKS = [
  [[0.9, 1.3, 0.3, 0], [2.4, 3.7, 0.8, -1.2], [4.4, 5.3, 1.1, -2.1], [7, 5.75, 1.2, -2.25], [16, 6.5, 1.3, -2.35], [22.5, 6.8, 1.4, -2.25], [25, 6.5, 1.5, -1.3], [26.6, 5.4, 1.4, -0.5], [27.6, 3.4, 1, 0]],
  [[37.2, 1.2, 0.4, 0], [38, 3.4, 0.9, -0.8], [39.4, 6, 1.4, -1.8], [42.3, 7, 1.9, -2.35], [49.4, 7.2, 3, -2.4], [54.6, 6.6, 2.7, -2.4], [55.6, 6.4, 2.6, -2.4]],
];
/** The rail along their upper edges, by station (that there is one: seen before the west end, I for the rest). */
export const BANK_RAILS = [[0, 7], [2, 4]];

/** Hedges and dense shrubs: middle line, height, width, clipped or loose. Heights and places from the lidar. */
export const COM_HEDGES = [
  { line: [409.2, 115.86, 409.5, 112.6, 409.2, 109.9], h: 1.05, w: 2.2, cut: true },
  { line: [416.5, 116.8, 416.9, 113.9, 419, 111.6], h: 1, w: 2.2, cut: true }, // (0.4 m west of the lidar's place at the door: else it hangs over the bank)
  { line: [384, 106.9, 389.4, 106.6], h: 0.6, w: 1.3, cut: true },
  { line: [430.6, 112.4, 434, 112.7, 436.4, 112.8], h: 1.7, w: 1.7, cut: false },
  { line: [439.4, 113.1, 443, 113.9, 445.6, 114.7], h: 1.25, w: 1.2, cut: false },
];
/** The four bushes on the fountain's north side: a, b, radius, height. */
export const FOUNTAIN_BUSHES = [[2.1, -1.35, 0.6, 0.8], [5.7, -1.5, 0.6, 0.85], [7.5, -1.05, 0.55, 0.75], [3.1, -1.6, 0.5, 0.7]];

/** Granite benches without a back, 2.4 m: x, z, heading of the sitter's side (+z of the piece). */
const E = -0.1672;
export const COM_BENCHES = [
  [...fountainAt(10.75, 2.15), E + Math.PI / 2], [...fountainAt(11, 6.4), E + Math.PI / 2], [...fountainAt(5.1, 10.45), E],
  [431.2, 107.1, E], [437.1, 108.1, E], [442.9, 109.1, E],
];
/** Red round tables, six seats each (places of 2021; how many are left today: E). */
export const COM_TABLES = [[390.7, 83.3], [402.8, 83.4], [418.9, 82.8], [448, 95.2]];
/** Lawn chairs as the photos of 2021 and 2025 show them: [x, z, what they face x, z, colour]; loosely round something, or in twos looking one way. */
const C = { white: 0, red: 1, blue: 2, green: 3, yellow: 4, orange: 5 };
export const CHAIR_COLOURS = Object.keys(C);
export const COM_CHAIRS = [
  // a ring between the diagonal walk and the fountain
  [416.2, 93.9, 417.6, 94.3, C.white], [418.6, 92.7, 417.6, 94.3, C.blue], [417.4, 95.8, 417.6, 94.3, C.red], [419.1, 95, 417.6, 94.3, C.white],
  // three and one south of it
  [422.9, 97, 423.7, 98.2, C.yellow], [424.9, 97, 423.7, 98.2, C.green], [423.4, 99.8, 423.7, 98.2, C.white],
  // north field, by the walk, in the sun
  [420.9, 84.5, 420.2, 90, C.blue], [422.9, 83.3, 422, 89, C.green], [404, 86.6, 405.4, 88.2, C.yellow], [406.6, 87.2, 405.2, 88.4, C.white], [409.6, 87.6, 408, 91, C.red],
  // round the crossing's west side, under the trees
  [396.4, 86.6, 394, 88.6, C.orange], [398.4, 90.4, 396, 90, C.white],
  // before the armillary sphere, and two that look at the fountain
  [426, 101.4, 427.8, 99.6, C.red], [426.9, 98.4, 430, 95.6, C.white], [425.7, 91.2, 429, 92.6, C.orange], [425.4, 93.2, 429, 93.4, C.blue],
  // east of the fountain
  [445.4, 96.8, 443, 95, C.green], [446, 99, 443.4, 97, C.white], [444.4, 102.6, 441, 100, C.yellow],
];

/** @param paint { ring } of src/markings.js; P paving, L lines on it */
export function comPlaza(P, L, paint, col) {
  const quad = (at, a0, b0, a1, b1) => [...at(a0, b0), ...at(a1, b0), ...at(a1, b1), ...at(a0, b1)];
  for (const b of BANKS) P.polygon([bankRing(b)], P.y, col.stuviLawn);
  for (const k in COM_BEDS) P.polygon([COM_BEDS[k]], P.y, col.stuviMulch);
  P.disc(SPHERE_BED.x, SPHERE_BED.z, SPHERE_BED.r, P.y, col.stuviMulch, 24);
  const { w, d, basin: [a0, b0, a1, b1] } = FOUNTAIN;
  P.polygon([quad(fountainAt, 0, 0, w, d)], P.y, col.comGranite);
  P.polygon([quad(fountainAt, a0, b0, a1, b1)], P.y, col.comWater);
  for (const [p, q, r, s] of [[0, 0, w, 0.16], [0, d - 0.16, w, d], [w - 0.16, 0.16, w, d - 0.16], [0, 0.16, 0.16, d - 0.16]]) L.polygon([quad(fountainAt, p, q, r, s)], L.y, col.comEdge);
}
/** The whole outline of a bank: along its upper edge, back along the wall. */
export function bankRing(b) { const r = b.flatMap(([s, d]) => frontAt(s, d)); for (let i = b.length - 1; i >= 0; i--) r.push(...frontAt(b[i][0], -0.1)); return r; }

/** A tree of the list above for src/trees-landscape.js, from its treeAt(). */
export function comTree(treeAt, [x, z, h, w, kind]) { return Object.assign(treeAt(x, z, 'plaza', { kind: -1, dbh: 2.2 * h, room: w / 2 }, []), { h, w, kind }); }
/** What keeps the player off the banks: it runs along the rail and through the hedges that stand at their upper edges. */
export function comWalls() {
  const out = [];
  for (const b of BANKS) for (let i = 0; i + 1 < b.length; i++) { const [ax, az] = frontAt(b[i][0], b[i][1] + 0.05), [bx, bz] = frontAt(b[i + 1][0], b[i + 1][1] + 0.05); out.push({ ax, az, bx, bz, top: 1, pad: 0.04, name: 'rail above the bank' }); }
  for (const b of BANKS) for (const [s, d] of [b[0], b[b.length - 1]]) { const [ax, az] = frontAt(s, d + 0.05), [bx, bz] = frontAt(s, 0); out.push({ ax, az, bx, bz, top: 1, pad: 0.04, name: 'end of the bank' }); }
  return out;
}

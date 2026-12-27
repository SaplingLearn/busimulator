// The ground round the Kenmore Classroom Building (way/316156068) and the way to the dining hall on Deerfield Street:
// the garden in the building's notch as rebuilt in 2026, the car park with its bays, the walk between building and car
// park, the forecourt on the alley, Deerfield Street's west sidewalk and the two forecourts of the hotel next door.
// Here is what lies flat (drawn by src/markings.js), trees (src/trees-landscape.js) and where cars stand (src/traffic.js).
// What stands up, walls, rails, booth and gate: tools/closeup/kcb_grounds.py; what grows: tools/streets/parts/kcb_grounds.mjs.
// World metres, x east, z south, read off the state's air photos of 2019 to 2025 (to about 0.5 m) and three photographs
// of 2026. Everything lies at 0. Sources, and what is NOT RESOLVED: refs/survey/kcb-grounds.md.

/** The garden, flat x, z lists. Drawn in this order. */
export const GARDEN = {
  brick: [763.1, 84.4, 765.7, 68.4, 773.6, 69.6, 773.45, 70.8, 769.4, 70.2, 768.7, 73.6, 767.9, 78, 767.1, 81.6, 767.1, 82.7, 767.8, 83.4, 768.7, 83.3, 769.8, 82.5, 772, 80.2, 775, 77.3, 778, 74.9, 781, 72.7, 783.1, 71.3, 783.3, 69.9, 787.5, 70.6, 787.4, 72.8, 785, 73.3, 781.5, 74.9, 778.5, 76.9, 775.5, 79.2, 773, 81.6, 771.3, 83.4, 770.2, 84.8, 770.3, 85.5],
  north: [769.4, 70.2, 771.2, 70.5, 771.9, 73, 772.6, 75.8, 774, 78.3, 772, 80.2, 769.8, 82.5, 768.7, 83.3, 767.8, 83.4, 767.1, 82.7, 767.1, 81.6, 767.9, 78, 768.7, 73.6],
  wall: [773.8, 68.4, 783.3, 69.9, 783.1, 71.3, 773.45, 69.8],
  lawn: [771.2, 70.5, 773.45, 70.8, 773.45, 69.8, 783.1, 71.3, 782.4, 71.75, 780.8, 71.7, 778.8, 72.2, 777, 73.3, 775.8, 75, 775.4, 77, 775, 77.3, 774, 78.3, 772.6, 75.8, 771.9, 73],
  gravel: [775.4, 77, 775.8, 75, 777, 73.3, 778.8, 72.2, 780.8, 71.7, 782.4, 71.75, 781, 72.7, 778, 74.9],
  south: [770.3, 85.5, 770.2, 84.8, 771.3, 83.4, 773, 81.6, 775.5, 79.2, 778.5, 76.9, 781.5, 74.9, 785, 73.3, 787.4, 72.8, 785.2, 87.4, 785, 87.9],
  green: [774.3, 80.35, 775.5, 79.2, 778.5, 76.9, 781.5, 74.9, 783.6, 73.95, 784.7, 75, 784.5, 78, 783.2, 80.7, 780.8, 82.4, 777.8, 82.9, 775.3, 82.3],
};
/** The darker course of brick along the beds: each line keeps it on its right. */
const COURSES = [
  [773.45, 70.8, 769.4, 70.2, 768.7, 73.6, 767.9, 78, 767.1, 81.6, 767.1, 82.7, 767.8, 83.4, 768.7, 83.3, 769.8, 82.5, 772, 80.2, 775, 77.3, 778, 74.9, 781, 72.7, 783.1, 71.3],
  [787.4, 72.8, 785, 73.3, 781.5, 74.9, 778.5, 76.9, 775.5, 79.2, 773, 81.6, 771.3, 83.4, 770.2, 84.8, 770.3, 85.5],
];
/** The car park: asphalt as far as its kerbs, in the air photo of 2025. */
export const LOT = [793.3, 47.9, 805, 49.5, 808, 49.9, 811, 50.7, 815, 52.3, 818, 53.7, 820, 54.8, 821.2, 57.6, 822.7, 62, 824.3, 66.4, 826.5, 72, 828.5, 77.8, 829.6, 81, 831.2, 86.2, 832.7, 89.6, 833, 91.4, 832.5, 93, 831.3, 94.1, 829.8, 94.6, 822.2, 93.2, 822, 94.6, 817.2, 93.8, 817.5, 92.4, 785, 86.9, 787.4, 72.8, 789.6, 73];
/** Its planted strips: between kerb and wall on Deerfield Street, along the avenue, before the booth, beside the way in. */
export const STRIPS = {
  east: [808.2, 47.6, 811, 48.1, 814, 49.2, 817, 50.7, 821.4, 52.9, 823, 58, 825, 63.3, 827.3, 70, 829.4, 75, 831.1, 80, 833, 85, 834.4, 89, 834.6, 91, 834, 93, 832.4, 94.6, 830.4, 95.4, 829.8, 94.6, 831.3, 94.1, 832.5, 93, 833, 91.4, 832.7, 89.6, 831.2, 86.2, 829.6, 81, 828.5, 77.8, 826.5, 72, 824.3, 66.4, 822.7, 62, 821.2, 57.6, 820, 54.8, 818, 53.7, 815, 52.3, 811, 50.7, 808, 49.9],
  avenue: [785, 86.9, 812.8, 91.7, 812.5, 93.2, 785, 88.5],
  booth: [812.7, 92.1, 816.5, 92.7, 816.3, 93.7, 812.5, 93.1],
  way: [822.3, 93.3, 830.2, 94.7, 830.2, 95.5, 822.1, 94.7],
};
/** Concrete: the walk beside the building, the forecourt on the alley. */
const WALK = [791.6, 44.6, 793.9, 45, 789.6, 73, 787.4, 72.6], FORE = [791.6, 43.6, 796.6, 44.3, 808.4, 45.8, 808.2, 47.5, 808, 49.9, 805, 49.5, 793.3, 47.9, 793.5, 47, 791.3, 46.7];
/** The brick panels among the avenue's trees (city record of its sidewalks). */
const PANELS = [
  [792.8, 94.2, 792.5, 96.2, 804.6, 98.3, 804.9, 96, 800.6, 95.1], [777.5, 93.8, 789.5, 95.7, 790, 93.4, 785.6, 92.6, 782.2, 92.2, 777.9, 91.5],
  [744.8, 88.5, 758.3, 90.7, 758.7, 88.6, 753.7, 87.4, 750.3, 86.8, 745.3, 86.1], [772, 91.2, 777.5, 92.1, 777.2, 94, 771.7, 93.1],
];
/** The hotel's forecourts on both sides of its lobby; the arcs beside the ramps and the beds outside them. */
const HOTEL = {
  pave: [[736.2, 67.9, 753.9, 70.5, 753.3, 74, 751.8, 77.4, 748.7, 80.2, 742, 81.6, 731, 80, 731.5, 76, 735, 75.4], [686, 60, 702.6, 62.8, 701.5, 70, 705, 71.2, 704.5, 75.8, 692.5, 73.7, 688.7, 70.3, 686.3, 65.7]],
  beds: [[748, 80.6, 752, 77.7, 751.3, 83.2], [683.5, 68, 688, 70.7, 692.3, 73.9, 683, 72.3]],
};

/** Rows of bays: [from x, z, to x, z, how many, metres to the left, to the right of that line, line painted]. */
const ROWS = [[792.1, 54.1, 819.5, 58.6, 11, 6.2, 0, 0], [789.8, 69, 812.4, 72.4, 9, 5.2, 5.2, 1], [785.1, 87.1, 812.8, 91.8, 11, 5.3, 0, 1]];
/** The slanting row along Deerfield Street: the lot's end of each line, and how long it is; -1: a bay for the disabled follows it. */
const EAST = { to: [0.937, -0.349], lines: [[819.6, 70.2, 4.5], [820.4, 72.6, 5.2], [821.2, 75, 5.3], [822, 77.4, 5.5], [823.4, 81, 5.6], [824.2, 83.4, 5.6], [825.6, 87.3, 5.5], [826.4, 89.5, 5.5]], bays: [0, 1, 2, 3, 4], blue: [[825.15, 84.3], [826.5, 88.2], [827.3, 90.3]] };
/** Hatched ground, kept free. */
const HATCHED = [
  [812.9, 67.9, 815.5, 68.3, 814.1, 77.7, 811.4, 77.3], [822.9, 79.6, 828.3, 77.6, 828.8, 79, 823.4, 81], [825.1, 85.9, 830.4, 83.9, 830.9, 85.3, 825.6, 87.3],
  [827.1, 91.7, 832.8, 89.8, 833, 91.4, 832.5, 93, 831.3, 94.1, 829.6, 94.4, 828, 94.1],
];

const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const ZONE = [762.9, 84.5, 765.5, 68.2, 787.3, 70.4, 791.5, 43.2, 809, 45.2, 822.5, 50.2, 825.5, 58, 836, 87, 836, 93, 833, 97, 770, 87.2];
const AT_HOTEL = [684.5, 58, 704, 60, 704, 76.5, 731, 80.5, 734, 66.5, 755, 69.5, 752.5, 84, 731, 81, 683, 73.5];
/** What this file draws whole: no rule puts lawn, court, bays, gardens or lamps here. */
export const kcbZone = (x, z) => x > 683 && x < 836 && z > 43 && z < 97 && (inRing(ZONE, x, z) || inRing(AT_HOTEL, x, z));
export const inKcbLot = (x, z) => x > 785 && x < 834 && z > 47 && z < 95 && inRing(LOT, x, z);

/** Where a car can stand: [x, z, heading]; the bays for the disabled stay free, so that their blue squares are seen. */
export function kcbBays() {
  const out = [], fits = (x, z, dx, dz) => [[-0.95, -2.3], [0.95, -2.3], [-0.95, 2.3], [0.95, 2.3]].every(([u, v]) => inRing(LOT, x - dz * u + dx * v, z + dx * u + dz * v)), put = (x, z, dx, dz) => {
    for (let k = 0; k < 6; k++) { const X = x - dx * 0.3 * k, Z = z - dz * 0.3 * k; if (fits(X, Z, dx, dz)) { out.push([X, Z, Math.atan2(dx, dz)]); return; } } // (back a little where the kerb cuts the bay short)
  };
  for (const [ax, az, bx, bz, n, left, right] of ROWS) for (const [side, len] of [[1, left], [-1, right]]) if (len) {
    const l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l, m = side * (len > 6 ? 3.1 : 2.65);
    for (let k = 0; k < n; k++) { const a = (l * (k + 0.5)) / n; put(ax + ux * a + uz * m, az + uz * a - ux * m, uz * side, -ux * side); }
  }
  const { to: [dx, dz], lines, bays } = EAST;
  for (const k of bays) { const [x, z] = lines[k], q = k === 3 ? [822.9, 79.6] : lines[k + 1]; put((x + q[0]) / 2 + dx * 2.7, (z + q[1]) / 2 + dz * 2.7, dx, dz); }
  return out;
}

/** @param h  { rect, ring, inside, hit } of src/markings.js; P paving, L lines on it */
export function kcbGrounds(P, L, { rect, inside }, col, surface) {
  const poly = (r, c) => P.polygon([r], P.y, c), w = 0.055;
  const line = (ax, az, bx, bz, half, c, clip = null) => { const l = Math.hypot(bx - ax, bz - az); if (l > 0.2) for (const [s0, s1] of clip ? inside(clip, ax, az, bx, bz) : [[0, 1]]) rect(L, ax, az, (bx - ax) / l, (bz - az) / l, s0 * l, s1 * l, -half, half, c); };
  deerfield(P, surface, col);
  poly(FORE, col.kcbWalk); poly(WALK, col.kcbWalk);
  for (const r of PANELS) poly(r, col.kcbBrick);
  for (const r of HOTEL.pave) poly(r, col.kcbWalk);
  for (const r of HOTEL.beds) poly(r, col.kcbMulch);
  // the car park
  poly(LOT, col.kcbLot);
  for (const k in STRIPS) poly(STRIPS[k], col.kcbMulch);
  for (const [ax, az, bx, bz, n, left, right, spine] of ROWS) {
    const l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l;
    if (spine) line(ax, az, bx, bz, w, col.kcbBay, LOT);
    for (let k = 0; k <= n; k++) { const x = ax + (ux * l * k) / n, z = az + (uz * l * k) / n; line(x - uz * right, z + ux * right, x + uz * left, z - ux * left, w, col.kcbBay, LOT); }
  }
  const [dx, dz] = EAST.to;
  for (const [x, z, l] of EAST.lines) line(x, z, x + dx * l, z + dz * l, w, col.kcbBay, LOT);
  for (const [x, z] of EAST.blue) rect(L, x, z, dx, dz, -0.55, 0.55, -0.55, 0.55, col.kcbBlue);
  for (const r of HATCHED) {
    let d0 = Infinity, d1 = -Infinity;
    for (let i = 0; i < r.length; i += 2) { line(r[i], r[i + 1], r[(i + 2) % r.length], r[(i + 3) % r.length], w, col.kcbBay); const d = r[i] + r[i + 1]; d0 = Math.min(d0, d); d1 = Math.max(d1, d); }
    for (let d = d0 + 0.8; d < d1; d += 1.25) line((d + 700) / 2, (d - 700) / 2, (d + 760) / 2, (d - 760) / 2, w, col.kcbBay, r);
  }
  // the garden
  poly(GARDEN.brick, col.kcbBrick);
  for (const k of ['north', 'wall', 'south']) poly(GARDEN[k], col.kcbMulch);
  poly(GARDEN.lawn, col.kcbLawn); poly(GARDEN.green, col.kcbLawn); poly(GARDEN.gravel, col.kcbGravel);
  for (const c of COURSES) L.ribbon(c, 0, 0.24, L.y, col.kcbCourse, null, 6);
}

/** Deerfield Street's west sidewalk and the corner of the avenue: concrete from the wall, a strip of brick with the trees
 *  at the kerb. Strips from the wall outwards that end where the kerb stone, a ramp or an apron begins. */
function deerfield(P, surface, col) {
  const rows = [], out = (x, z, dx, dz, far) => { let d = 0; while (d < far && !(surface.kerbDist(x + dx * d, z + dz * d) < 0.17 || surface.surfaceY(x + dx * d, z + dz * d) < -0.002)) d += 0.05; return d; };
  const add = (x, z, dx, dz, far, brick) => rows.push([x, z, dx, dz, out(x, z, dx, dz, far), brick]);
  const wall = [[45.6, 808.5], [47.6, 811], [49.2, 814.4], [50.7, 817.4], [52.9, 821.4], [58, 823], [63.3, 825], [70, 827.3], [75, 829.4], [80, 831.1], [85, 833], [89, 834.4]];
  const at = (z) => { let i = 1; while (i < wall.length - 1 && wall[i][0] < z) i++; const [a, b] = [wall[i - 1], wall[i]]; return a[1] + ((b[1] - a[1]) * (z - a[0])) / (b[0] - a[0]); };
  for (let z = 49; z < 89; z += 1) add(at(z), z, 0.94, -0.342, 14, true);
  for (let k = 0; k <= 12; k++) { const a = -0.35 + ((Math.PI / 2 + 0.35 + 0.16) * k) / 12; add(832.5 + 1.6 * Math.cos(a), 92 + 2 * Math.sin(a), Math.cos(a), Math.sin(a), 14, false); }
  for (let x = 831; x >= 811; x -= 1) add(x, 95.3 - (831 - x) * 0.12, -0.165, 0.986, 12, false);
  for (let i = 1; i < rows.length; i++) {
    const [a, b] = [rows[i - 1], rows[i]]; if (a[4] < 0.3 || b[4] < 0.3 || a[4] > 11.9 || b[4] > 11.9) continue;
    const p = ([x, z, dx, dz], d) => [x + dx * d, z + dz * d], s = a[5] && b[5] ? 1 : 0;
    P.polygon([[...p(a, -0.3), ...p(a, a[4]), ...p(b, b[4]), ...p(b, -0.3)]], P.y, col.kcbWalk);
    if (s) P.polygon([[...p(a, a[4] - 1), ...p(a, a[4]), ...p(b, b[4]), ...p(b, b[4] - 1)]], P.y, col.kcbBrick);
  }
}

/** Trees, [x, z, height, crown, in a pit]: the garden's one great tree, small ones in the strip along the avenue (lidar of 2021), two on
 *  the forecourt. Kinds are NOT RESOLVED. */
export const KCB_TREES = [[780.2, 78.7, 9, 9, 0], [788, 88.2, 4.5, 2.6, 0], [795, 89.5, 4.5, 2.6, 0], [802, 90.6, 4.5, 2.6, 0], [809.5, 91.9, 4.5, 2.6, 0], [799, 47, 7, 4.6, 1], [805, 48, 6.3, 4.4, 1]];
/** One of them for src/trees-landscape.js, from its treeAt(). */
export function kcbTree(treeAt, [x, z, h, w]) {
  const t = treeAt(x, z, 'plaza', { kind: w > 6 ? 0 : -1, dbh: w > 6 ? 35 : 2 * h, room: 9.9 }, [{ latin: 'Acer' }]);
  t.h = h; t.w = w; return t;
}

// The car parks and the arena's delivery yard below the lawn's wall, between Student Village I, the arena and Student
// Village II: asphalt, two grass islands, the concrete apron before the arena's docks, the rows of bays. One drawing call for
// src/stuvi-grounds.js. World metres, x east, z south; read off the state's air photos of 2021 and 2025 to about 1 m. The bays are
// drawn here and not by tools/streets/parts/bay_lines.mjs, which guesses them from the mapped aisles. Notes:
// refs/survey/stuvi-grounds.md. It is drawn at 0 like all paving; src/land.js lets it down to its level, 4 to 6 m under the lawn.

/** The two mapped car parks, by a point in each. */
const LOTS = [[-760, -300], [-815, -349]];
/** The yard between them, as far as the street's kerb (which toKerb() finds), and its concrete part. */
const YARD = [-786.4, -366.6, -776, -359, -751.5, -342.5, -750, -300, -790.5, -300, -797, -301, -806, -321, -799.5, -336, -794.5, -337, -790.5, -365.5];
const APRON = [-799.5, -327.6, -785.6, -318.1, -784.6, -313, -790, -306, -793, -300, -800, -300, -812, -311, -808, -320];
const KERBSIDE = [[-787.4, -368], [-752.5, -343.5]];
/** Asphalt from the lawn's wall to the mapped edge of the car park. */
const FOOT = [-791.1, -277.6, -794, -276.85, -782, -274.85, -766, -272.05, -750, -269.65, -733.6, -267.05, -729.4, -267.9];
/** Grass islands and strips. */
const GRASS = [
  [-770.6, -351.3, -768.8, -352.5, -764.5, -352, -762.5, -350.3, -764.4, -346.3, -772.5, -337.5, -776.9, -325, -779, -312.5, -784.4, -313.1, -784.1, -320, -783.8, -331.3, -776.9, -340.6],
  [-786.6, -366.4, -790, -338.8, -797, -330, -806.8, -321, -809.4, -321.4, -808.1, -323.3, -800.4, -336.4, -795, -335.7, -790.4, -366],
];
const BED = [-753, -339, -749.6, -341.6, -745.8, -340, -746.5, -336.8, -750, -337];
/** Rows of bays: from, to (along the row), how many, length to the left and to the right of that line, whether the line is painted. */
const ROWS = [
  [-773.8, -293.5, -738.8, -287.9, 13, 5.3, 5, 1], [-759.4, -309.1, -735.6, -305.4, 9, 4.8, 5, 1], // the two double rows
  [-754.6, -337.4, -772, -309.6, 12, 5, 0, 0], [-743.8, -337.4, -729.8, -328.2, 6, 0, 4.8, 0],          // beside the pay lane; along the street
  [-722.9, -315.5, -726.3, -290, 9, 0, 5, 0], [-785.6, -312, -789.3, -290.5, 8, 5, 0, 0],                // under Student Village I; the arena's side
  [-784.5, -274.9, -740.5, -267.9, 16, 5.2, 0, 0],                                                    // at the foot of the wall
  [-808.4, -365.6, -812, -338.8, 9, 5, 5, 1], [-790.8, -364.6, -794.6, -337.8, 10, 0, 5, 0],            // the western car park
];
/** Hatched places nobody parks on. */
const HATCHED = [
  [-775.7, -299, -774.2, -298.8, -774.4, -288.6, -775.9, -288.2], [-756.5, -313.5, -758.7, -308.6, -756.9, -308.8],
  [-751.3, -321.3, -748.3, -325.4, -737.5, -318.6, -738.4, -317.9], [-788.4, -287.5, -784, -287.2, -784.8, -282.6, -788.6, -283.2],
  [-813.2, -370.4, -803.4, -362.6, -808.4, -363.6, -813.2, -366.4],
];

/** Where a car can stand: [x, z, heading], nose or tail to the end of the bay; none on a hatched place, an island or the bed. */
export function stuviBays() {
  const out = [], inside = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
  for (const [ax, az, bx, bz, n, left, right] of ROWS) for (const [side, len] of [[1, left], [-1, right]]) if (len) {
    const l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l;
    for (let k = 0; k < n; k++) {
      const a = (l * (k + 0.5)) / n, r = side * len / 2, at = (u, v) => [ax + ux * (a + u) + uz * (r + v), az + uz * (a + u) - ux * (r + v)];
      if (![[0, 0], [-1, -2.2], [1, -2.2], [-1, 2.2], [1, 2.2]].some(([u, v]) => [...HATCHED, ...GRASS, BED].some((g) => inside(g, ...at(u, v))))) out.push([...at(0, 0), Math.atan2(-uz, ux)]);
    }
  }
  return out;
}
export const inStuviLot = (x, z) => x > -831 && x < -721 && z > -386 && z < -267;

/** @param h  { rect, inside, hit } of src/markings.js; P paving, L lines on it */
export function stuviLot(P, L, { rect, inside, hit }, col, data, surface) {
  const poly = (r, c) => P.polygon([r], P.y, c), w = 0.055;
  for (const rings of data.areas?.parking ?? []) if (LOTS.some(([x, z]) => hit(rings[0], x, z))) P.polygon(rings, P.y, col.stuviLot);
  poly(FOOT, col.stuviLot); poly(YARD, col.stuviLot); toKerb(P, surface, col.stuviLot);
  poly(APRON, col.stuviApron);
  for (const r of GRASS) { poly(r, col.stuviLawn); for (let i = 0; i < r.length; i += 2) line(r[i], r[i + 1], r[(i + 2) % r.length], r[(i + 3) % r.length], 0.08, col.arenaBand); }
  poly(BED, col.stuviMulch);
  for (const [ax, az, bx, bz, n, left, right, spine] of ROWS) {
    const l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l;
    if (spine) rect(L, ax, az, ux, uz, 0, l, -w, w, col.stuviBay);
    for (let k = 0; k <= n; k++) rect(L, ax, az, ux, uz, (l * k) / n - w, (l * k) / n + w, -right, left, col.stuviBay);
  }
  for (const r of HATCHED) {
    let x0 = Infinity, x1 = -Infinity;
    for (let i = 0; i < r.length; i += 2) { line(r[i], r[i + 1], r[(i + 2) % r.length], r[(i + 3) % r.length], w, col.stuviBay); x0 = Math.min(x0, r[i] - r[i + 1]); x1 = Math.max(x1, r[i] - r[i + 1]); }
    for (let d = x0 + 0.9; d < x1; d += 1.3) { const ax = (d - 1600) / 2, az = ax - d; for (const [s0, s1] of inside(r, ax, az, ax + 800, az + 800)) line(ax + 800 * s0, az + 800 * s0, ax + 800 * s1, az + 800 * s1, w, col.stuviBay); }
  }
  function line(ax, az, bx, bz, half, c) { const l = Math.hypot(bx - ax, bz - az); if (l > 0.2) rect(L, ax, az, (bx - ax) / l, (bz - az) / l, 0, l, -half, half, c); }
}

/** The yard's mouth: strips of asphalt that end where the street's kerb stone or the ramp of the drive begins. */
function toKerb(P, surface, c) {
  const [[ax, az], [bx, bz]] = KERBSIDE, l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l;
  let last = null;
  for (let s = 0; s <= l; s += 1) {
    const x = ax + ux * s, z = az + uz * s; let d = 0;
    while (d < 3 && !(surface.kerbDist(x + uz * d, z - ux * d) < 0.17 || surface.surfaceY(x + uz * d, z - ux * d) < -0.002)) d += 0.05;
    const row = [x - uz * 1.5, z + ux * 1.5, x + uz * d, z - ux * d];
    if (last) P.polygon([[last[0], last[1], last[2], last[3], row[2], row[3], row[0], row[1]]], P.y, c);
    last = row;
  }
}

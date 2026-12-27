// The small brick court at the west end of Cummington Mall, between 110-112 and 96-100: its paving (drawn by
// src/markings.js), the round bed and its tree (src/trees-landscape.js), its benches and a bike hoop
// (src/people-places.js), and what stops the player at the steel stair of 111. The court's block wall and the
// stair are built with the buildings, in tools/closeup/cummington_west.py. World metres, x east, z south.
// Sources, and what is not known: refs/survey/mall-warren-back-as-built.md.

/** Red brick from the kerb of the Mall's bend to the walls and to the middle of the Turnpike wall. It runs on under the buildings. */
const PAVED = [
  189.7, 82.6, 188.2, 91, 187.1, 96.8, 186.4, 97.9, 185.75, 100.4, 186.4, 102.9, 188.2, 104.65, 189.6, 105, 198.4, 107.2,
  197.2, 112.6, 194, 125.1, 176, 119.85, 183, 84.6, 184.6, 81.6,
];
const BED = { x: 186.7, z: 115.3, r: 2.2 };

/** @param P paving, L lines on it, from src/markings.js */
export function cummingtonCourt(P, L, col) {
  P.polygon([PAVED], P.y, col.arenaBrick);
  const ring = (r) => Array.from({ length: 48 }, (_, i) => { const a = (Math.floor(i / 2) / 24) * 2 * Math.PI; return i % 2 ? BED.z + Math.sin(a) * r : BED.x + Math.cos(a) * r; });
  L.polygon([ring(BED.r + 0.22), ring(BED.r)], L.y, col.unionCourse);   // the course of bricks on end round the bed
  L.polygon([ring(BED.r)], L.y, col.treePit);
}

/** One low, broad tree in the bed (its kind is NOT RESOLVED; the habit of a cherry comes near).
 *  [x, z, trunk in cm, in a pit, what is known of its shape] */
export const COURT_TREES = [[BED.x, BED.z, 28, 0, { kind: 'cherry', h: 6.8, w: 7 }]];
/** Two white-slatted black benches on the east side, their backs to 96-100. h: heading, PI / 2 faces west */
export const COURT_BENCHES = [{ x: 191.35, z: 112.6, h: Math.PI / 2 - 0.2 }, { x: 190.85, z: 115.0, h: Math.PI / 2 - 0.2 }];
/** Hoops on the paved apron before the steel stair of 111. */
export const COURT_RACKS = [{ x: 353.8, z: 130.65, h: 0.167 }, { x: 356.2, z: 131.05, h: 0.167 }];
/** The steel stair: nobody climbs it. The rectangle its flights and landings fill, as [x, z] corners. */
export const STAIR_111 = [[81.95, 0], [89.05, 0], [89.05, 2.95], [81.95, 2.95]].map(([u, o]) => [271.65 + 0.9858 * u - 0.1678 * o, 111 + 0.1678 * u + 0.9858 * o]);
/** Middle lines of the shrub beds that cummington_west.py plants (two at the
 *  court's wall, two along 96-100, one before 111), and how far to each side a player is kept off: [ax, az, bx, bz, half]. */
export const COURT_SHRUBS = [
  [190.36, 123.45, 187.25, 122.68, 0.45], [181.79, 121.33, 179.36, 120.72, 0.45],
  [193.59, 110.05, 192.93, 113.94, 0.5], [192.41, 117, 191.61, 121.7, 0.5], [334.31, 122.51, 350.02, 125.18, 0.6],
];

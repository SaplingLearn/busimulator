// The small brick court at the west end of Cummington Mall, between 110-112 and 96-100: its paving (drawn by
// src/markings.js), the round bed and its tree (src/trees-landscape.js), its benches and a bike hoop
// (src/people-places.js), and what stops the player at the steel stair of 111. The court's block wall and the
// stair are built with the buildings, in tools/closeup/cummington_west.py. World metres, x east, z south.
// Sources, and what is not known: refs/survey/mall-warren-back-as-built.md.

/** Red brick from the kerb of the Mall's bend to the walls and to the Turnpike wall. It runs on under the buildings. */
const PAVED = [
  189.7, 82.6, 188.2, 91, 187.1, 96.8, 186.4, 97.9, 185.75, 100.4, 186.4, 102.9, 188.2, 104.65, 189.6, 105, 198.4, 107.2,
  197.2, 112.6, 194, 126, 176, 121.8, 183, 84.6, 184.6, 81.6,
];
const BED = { x: 186.7, z: 115.3, r: 2.2 };

/** @param P paving, L lines on it, from src/markings.js */
export function cummingtonCourt(P, L, col) {
  P.polygon([PAVED], P.y, col.unionBrick);
  const ring = (r) => Array.from({ length: 48 }, (_, i) => { const a = (Math.floor(i / 2) / 24) * 2 * Math.PI; return i % 2 ? BED.z + Math.sin(a) * r : BED.x + Math.cos(a) * r; });
  L.polygon([ring(BED.r + 0.22), ring(BED.r)], L.y, col.unionCourse);   // the course of bricks on end round the bed
  L.polygon([ring(BED.r)], L.y, col.treePit);
}

/** One broad tree in the bed (kind NOT RESOLVED). [x, z, trunk in cm, in a pit] */
export const COURT_TREES = [[BED.x, BED.z, 24, 0]];
/** Two white-slatted black benches on the east side, their backs to 96-100. h: heading, PI / 2 faces west */
export const COURT_BENCHES = [{ x: 191.35, z: 112.6, h: Math.PI / 2 - 0.2 }, { x: 190.85, z: 115.0, h: Math.PI / 2 - 0.2 }];
/** Hoops on the paved apron before the steel stair of 111. */
export const COURT_RACKS = [{ x: 341.0, z: 126.0, h: 0.167 }, { x: 343.4, z: 126.4, h: 0.167 }];
/** The steel stair: nobody climbs it. The rectangle its flights and landings fill, as [x, z] corners. */
export const STAIR_111 = [[69.7, 0], [76.8, 0], [76.8, 2.95], [69.7, 2.95]].map(([u, o]) => [271.65 + 0.9858 * u - 0.1678 * o, 111 + 0.1678 * u + 0.9858 * o]);

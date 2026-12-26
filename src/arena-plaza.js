// The brick plaza between the arena and the recreation center, and what of it does not belong to a building:
// its paving (drawn by src/markings.js), its trees (src/trees-landscape.js), its benches and bike hoops
// (src/people-places.js). Beds, piers, poles and the statue are built with the two buildings, in
// tools/closeup/arena_fitrec.py. World metres, x east, z south. Sources, and what is not known:
// refs/survey/realism/arena_fitrec_as_built.md.

/** The paved ground: red brick along Harry Agganis Way, before both fronts as far as Buick Street, and up the
 *  alley to the parking lot (state air photo 2023). It runs on under the buildings, whose walls stand on it,
 *  and stops north of the concrete walk beside the avenue. */
const PAVED = [
  -898.2, -183.6, -766.5, -162.1, -687.2, -149.2, -688.4, -156.5, -768, -173, -776, -192, -790, -200, -789, -230, -782.4, -275, -794, -277, -806, -200, -822, -195, -868, -203, -868, -306, -877.7, -308, -889.2, -238, -896.6, -199,
];
/** The part of it with bands: not the alley, whose squares src/stuvi-grounds.js draws. */
const BANDED = [...PAVED.slice(0, 14), ...PAVED.slice(20)];
/** Pale granite bands that make rectangles: along and across the avenue. The spacing is an ESTIMATE. */
const GRID = { o: [-803.6, -168.2], e: [0.98692, 0.16121], every: 6.1, half: 0.17 };

/** @param rect, inside  rect() and segmentInside() of src/markings.js; P paving, L lines on it */
export function arenaPlaza(P, L, rect, inside, col) {
  P.polygon([PAVED], P.y, col.arenaBrick);
  const { o, e, every, half } = GRID;
  for (const [ux, uz] of [e, [e[1], -e[0]]]) {
    const vx = -uz, vz = ux;
    for (let k = -20; k <= 20; k++) {
      const cx = o[0] + vx * k * every, cz = o[1] + vz * k * every;
      const ax = cx - ux * 140, az = cz - uz * 140;
      for (const [s0, s1] of inside(BANDED, ax, az, cx + ux * 140, cz + uz * 140)) rect(L, ax, az, ux, uz, s0 * 280, s1 * 280, -half, half, col.arenaBand);
    }
  }
}

/** Small trees in the raised beds (the row in the alley: src/stuvi-grounds.js; places from the state's air photo; kinds NOT
 *  RESOLVED). [x, z, trunk in cm, in a pit] */
export const ARENA_TREES = [
  [-808.5, -179.4, 9, 0], [-798.9, -175.4, 11, 0], [-889.1, -193.8, 6, 0], [-827.4, -174, 7, 0],
];

/** Bike hoops across four of the alley's southern squares (rows seen there in the air photos of 2021 and 2025, bikes along the
 *  alley; the exact rows move from year to year), black benches by the recreation center's doors.
 *  h: heading, PI / 2 faces west */
export const ARENA_RACKS = [[-798.5, -212], [-799.5, -206], [-800.5, -200], [-801.6, -193.9]].flatMap(([x, z]) => [-1.2, -0.4, 0.4, 1.2].map((o) => ({ x: x + 0.986 * o, z: z + 0.167 * o, h: -0.167 })));
export const ARENA_BENCHES = [{ x: -792.75, z: -174.3, h: Math.PI / 2 - 0.18 }, { x: -792.3, z: -171.4, h: Math.PI / 2 - 0.18 }];

/** The two silver poles, too thin for the walls taken from the buildings' mesh; drawn by mast() in arena_fitrec.py. */
export const ARENA_MASTS = [[-812.6, -178], [-800.3, -181.3]];

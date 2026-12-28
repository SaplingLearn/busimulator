// Heights of the street in metres, from the sidewalk at 0. Its own file, without imports, so that
// src/transit-data.js and src/surface.js can both read it.

/** Carriageways: a 6 in kerb (City of Boston Roadway Design Standards, October 2026, sheet C.1). */
export const ROAD_Y = -0.15;
/** Granite kerb stones, 6 in wide. */
export const KERB_WIDTH = 0.15;

// The Green Line's reservation on the street. The rail heads lie 0.05 above the carriageway, so that
// a street crosses them almost level and a platform (8 in above the rail) stands a low step above
// the sidewalk; between crossings the ballast lies in a trough between two granite kerbs.
/** How much lower the line lies on the street than a line whose bed starts at 0 (src/transit-data.js profileY). */
export const RAIL_DROP = 0.34;
/** Ballast top: DIMS.ballastTop - RAIL_DROP. */
export const RAIL_BED_Y = -0.24;
/** Paving between the rails at a crossing, just under the rail heads (DIMS.railTop - RAIL_DROP = -0.10). */
export const RAIL_PAVING_Y = -0.11;
/** A paved crossing ends in a concrete header, `head` metres wide and level with the paving; the ballast falls from it to the bed over `fall`. */
export const CROSSING_END = { head: 0.3, fall: 1.6 };
/** The reservation's kerbs, metres beyond each main track's centre: from `inner` to `outer`; where a
 *  jersey barrier stands on them they are wider. The fence stands at 2.4. */
export const RESERVATION = { inner: 2.28, outer: 2.62, innerJersey: 2.06, outerJersey: 2.8 };

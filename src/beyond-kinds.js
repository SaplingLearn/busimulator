// The numbers that tools/bake_beyond.mjs writes and src/beyond.js reads.
/** Which side of the map (for the reports). */
export const SIDE = { north: 0, east: 1, south: 2, west: 3 };
/** What a wall is made of and how its windows sit: LOOKS in src/beyond-walls.js. */
export const STYLE = { plain: 0, brick: 1, brown: 2, wood: 3, buff: 4, pair: 5, concrete: 6, ribbon: 7, glass: 8, decks: 9, loft: 10, lime: 11, shop: 12 };
/** gable, hip: over the rectangle that the house fills; inset: sloping sides round a flat top, for any outline. */
export const ROOF = { flat: 0, gable: 1, hip: 2, inset: 3 };
/** Channel a of the map of the ground: what lies there that is neither street, lawn nor plain paving. */
export const SURE = { none: 0, path: 1, plaza: 2, pitch: 3, parking: 4, sand: 5, rail: 6, lane: 7, motorway: 8, water: 9 };
/** Rows of parking bays: every `row` m along v an island (half its width), then bays `deep` m long, then the lane. u: along the row. */
export const BAYS = { u: [0.98795, 0.15689], v: [0.15689, -0.98795], row: 19, island: 1.5, deep: 5, wide: 2.7 };

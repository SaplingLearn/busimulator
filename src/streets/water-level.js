/** How high the water lies: the Charles below the low ground beside it (src/land-river.js), the Muddy River and the pond below streets that are
 *  drawn at the avenue's level; the two are apart at WATER_PART (z). refs/survey/river-slope.md. Pure: src/beyond-worker.js reads it too. */
export const WATER_LOW = -3.8, WATER_HIGH = -1.05, WATER_PART = -107;
export const waterAt = (z) => (z < WATER_PART ? WATER_LOW : WATER_HIGH);

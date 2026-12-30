// The wind over the campus, as src/drift.js blows the leaves about and src/sound.js lets one hear it. Pure.
/** Gusts: the wind blows with 1 + the sum of a sin(w t + p); its way is known at once, here and in the shader. [a, w, p] */
export const GUSTS = [[0.5, 0.41, 0], [0.4, 1.07, 1.3]], GUST_WAY = 0.045; // the second: a gust comes over the street from the west, 1/m
/** How hard it blows at x at time t, as a share of its mean: 0.1 .. 1.9. */
export const gustAt = (t, x) => { let k = 1; for (let i = 0; i < GUSTS.length; i++) k += GUSTS[i][0] * Math.sin(GUSTS[i][1] * t + GUSTS[i][2] - x * GUST_WAY); return k; };

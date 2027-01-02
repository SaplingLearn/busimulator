// Work done once, at build time, instead of at every start of the game.
//
//   const parts = await baked('kerbs', () => buildStreetKerbs(surface).parts);
//
// In the built game the value comes out of a file that tools/bake_world.mjs made by running the very
// same start (src/world-start.js) under node and keeping what `make` returned. Where there is no such
// file (the dev server while it bakes, the tools, the tests) `make` runs, so nothing depends on it.
// Everything about files and staleness is settled elsewhere: a system only wraps its slow part.
//
// The rules for `make`:
//   - it depends on files, constants and other baked values only: not on the query, the seed, the
//     clock, the screen or the player (tools/test_world.mjs makes everything twice and compares);
//   - it returns plain data (src/values.js): no functions, no three.js objects. For a mesh use
//     bakedBatch() in src/chunks.js;
//   - the caller owns the value and may change it; two baked values never share an object;
//   - its name is used once in a start.

const values = new Map();
let record = null, last = performance.now(), wait = null;

/** The value called `name`: baked, else made now. Await it, unless `make` is not async: then the value itself comes back. */
export function baked(name, make) {
  if (record) return record(name, make);
  if (!values.has(name)) return make();
  const v = values.get(name);
  values.delete(name);
  return v;
}
/** Is it there? (For who can then leave out more than `make`.) */
export const hasBaked = (name) => (record ? Boolean(record.has?.(name)) : values.has(name));
/** Only for src/world-pack.js (hands over what it read) and tools/bake_world.mjs (listens). */
export const setBaked = (name, value) => values.set(name, value);
export const recordBaked = (fn) => { record = fn; };

/**
 * For a slow builder that cannot be baked: `await breathe()` in its loop lets a frame through after
 * every few ms of work (SLICE: the least and the most). It costs nothing where nobody watches (fixed views, tests, bakes).
 */
export const SLICE = [6, 12];
/**
 * The same once the player has pressed Play. It was 100, and then the page drew ten pictures a second and the bar jerked. A pause is
 * mostly no wait for a picture then (src/loading.js, breath()), only a turn in which the browser draws if a picture is due: 12 cost no time.
 */
export const SLICE_ASKED = 12;
const FEW = 8;
let slice = SLICE[0], asked = () => false;
export function breathe() {
  const t0 = performance.now();
  if (!wait || t0 - last < (asked() ? SLICE_ASKED : slice)) return null;
  // work for as long as a frame took, so that a slow machine does not need for ever
  return wait().then(() => { last = performance.now(); slice = Math.min(SLICE[1], Math.max(SLICE[0], last - t0)); });
}
/** A long builder written as a generator, with a bare `yield` where a frame may pass: its result, a step at a time... */
export async function inSteps(steps) {
  // the clock is not looked at after every step: where steps are short that took longer than the steps. (After FEW of them at the
  // latest: long ones may follow short ones, and 256 of those once held the page for half a second)
  for (let n = 0, each = 1, t0 = performance.now(); ;) {
    const r = steps.next(); if (r.done) return r.value;
    if (++n < each) continue;
    const t = performance.now(); each = t - t0 > 2 ? Math.max(1, each >> 2) : t - t0 < 0.5 ? Math.min(FEW, each * 2) : each; n = 0;
    const pause = breathe(); if (pause) await pause;
    t0 = pause ? performance.now() : t;
  }
}
/** A long list of small things: fn(item, index) for each, with a pause after every `n` of them. `yield* eachOf(list, 64, fn)`. */
export function* eachOf(list, n, fn) {
  let i = 0;
  for (const v of list) { fn(v, i); if (++i % n === 0) yield; }
}
/** ... or in one go, for who cannot wait (tools, tests). */
export function atOnce(steps) {
  for (;;) { const r = steps.next(); if (r.done) return r.value; }
}
/** Only for src/main.js: how to let a frame through, or null; and whether the player waits for it now. */
export const setBreath = (fn, waiting = () => false) => { wait = fn; asked = waiting; last = performance.now(); };

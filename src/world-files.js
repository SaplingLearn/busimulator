/* global __WORLD_FILES__ */
// The files of the baked world (tools/bake_world.mjs): which value lies in which of them, and what they are called. Pure; read by
// the bake, by vite and by the browser, so the three cannot disagree.
//
//   first.bin        what the first picture needs
//   later, in pieces: whoever comes back after an update fetches only the piece that is another one
//     life.bin       the street's surface, the ways of people, the lanes: all that src/life-worker.js reads, and nothing else
//     river.bin, vehicles.bin, markings.bin, rest.bin
//   near.bin, detail.bin, atlas.png   the buildings
//
// In the built game each is called after a hash of its own bytes (tools/vite-world.mjs): world/river.0a1b2c3d4e.bin. So a script
// never meets another build's file, and a file that an update did not change keeps its name and stays in the browser's store. On
// the dev server they are world/dev/river.bin.

const NAMES = typeof __WORLD_FILES__ === 'undefined' ? null : __WORLD_FILES__;
/** Do the files have names that last? */
export const NAMED = Boolean(NAMES);

// A new value needs no entry here: it lies in rest.bin. One that src/life-worker.js reads has to be named in `life`, or
// tools/test_world_names.mjs fails; one of a megabyte or more is worth a piece of its own.
const PIECES = [['river', /^river-/], ['life', /^(surface-|people-(lanes|hotspots)$|traffic-lanes$)/], ['vehicles', /^vehicles$/], ['markings', /^markings$/], ['rest', /./]];
/** The pieces of what comes after the first picture, the largest first. */
export const LATER = PIECES.map(([piece]) => piece);
/** The file (without .bin) of a value of src/baked.js. `first`: it is needed for the first picture. */
export const fileOf = (value, first = false) => (first ? 'first' : PIECES.find(([, names]) => names.test(value))[0]);

/** Where a file of the bake is: 'river.bin' -> '/world/river.0a1b2c3d4e.bin'. */
export const worldFile = (name, names = NAMES) => `${import.meta.env?.BASE_URL ?? '/'}world/${names ? names[name] : `dev/${name}`}`;

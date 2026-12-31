// Which car sounds how: for every model of src/car-models.js its engine (made by src/car-voice.js) and its two horns (tools/sound/horn-voices.mjs). Pure.
//
//   voiceOf(body)    { burns, sings, runs, horn, funny }   burns: the engine, sings: the electric one, runs: which of the two it has
//
// burns: cyl; size: over 1 its pipes are short and high, under 1 long and deep; pipe: m; edge, dirt, intake, tick, open: bite, roughness, air box, valves,
// how open the exhaust is; uneven: how far from even it fires; pops: crackles off the gas; turbo; weight: what presses on its tyres.
// sings: chords as [root in semitones, tones as whole-number ratios ...], one for each stretch of speed; climb: semitones it rises with each.
const MAJ = [1, 5 / 4, 3 / 2], MIN = [1, 6 / 5, 3 / 2], ADD9 = [1, 9 / 8, 5 / 4, 3 / 2], SIX = [1, 5 / 4, 3 / 2, 5 / 3], MAJ7 = [1, 5 / 4, 3 / 2, 15 / 8], MIN7 = [1, 6 / 5, 3 / 2, 9 / 5], SUS = [1, 4 / 3, 3 / 2], NINE = [1, 5 / 4, 3 / 2, 16 / 9, 9 / 8], OPEN = [1, 3 / 2];
const way = (...l) => l.map(([root, tones]) => [root, ...tones]);
/** Ways through chords, each made of whole-number ratios: always in tune. */
export const WAYS = {
  sunrise: way([0, ADD9], [5, ADD9], [9, MIN7], [7, SUS], [0, SIX], [5, MAJ7], [7, MAJ], [0, ADD9]),
  harbour: way([0, NINE], [5, NINE], [0, NINE], [3, NINE], [5, NINE], [7, NINE], [10, NINE], [0, NINE]), // the big horn's own chord, moved about
  lantern: way([0, MIN7], [8, MAJ7], [3, ADD9], [10, SUS], [0, MIN7], [5, MIN7], [8, MAJ7], [10, ADD9]),
  snow: way([0, OPEN], [0, ADD9], [7, OPEN], [5, ADD9], [9, MIN], [5, MAJ7], [7, SUS], [0, ADD9]),
  carousel: way([0, SIX], [2, MIN7], [5, SIX], [7, SIX], [9, MIN7], [5, SIX], [7, NINE], [0, SIX]),
  tide: way([0, OPEN], [8, MAJ], [10, SUS], [0, MIN], [3, MAJ7], [5, MIN7], [8, ADD9], [0, OPEN]),
};
const sing = (chords, voice, base, o = {}) => ({ chords: WAYS[chords], way: chords, voice, base, climb: 2.4, top: 27, ...o });

export const VOICES = {
  suvA: { burns: { cyl: 4, size: 0.95, pipe: 2.6, edge: 0.75, intake: 0.4, open: 0.8, weight: 1.15 }, sings: sing('sunrise', 'choir', 131), horn: 'fourth', funny: 'sheep' },
  suvA2: { burns: { cyl: 5, size: 1.02, pipe: 2.3, uneven: 0.35, edge: 1.1, dirt: 0.45, turbo: 0.7, weight: 1.15 }, sings: sing('carousel', 'reed', 147, { bright: 1.2 }), horn: 'climb', funny: 'goose' },
  suvB: { burns: { cyl: 4, size: 0.9, pipe: 2.8, edge: 0.7, intake: 0.5, dirt: 0.35, weight: 1.2 }, sings: sing('tide', 'organ', 123), horn: 'lydian', funny: 'duck' },
  minivan: { burns: { cyl: 6, size: 0.92, pipe: 2.9, edge: 0.6, intake: 0.55, open: 0.75, weight: 1.3 }, sings: sing('carousel', 'organ', 131), horn: 'bulb', funny: 'trombone' },
  sedanA: { burns: { cyl: 4, size: 1.0, pipe: 2.5, edge: 0.7, intake: 0.35, open: 0.75 }, sings: sing('snow', 'choir', 139), horn: 'lullaby', funny: 'yawn' },
  sedanA2: { burns: { cyl: 4, size: 1.12, pipe: 1.9, edge: 1.35, dirt: 0.4, intake: 0.9, open: 1.25, pops: 0.7 }, sings: sing('sunrise', 'reed', 156, { bright: 1.3 }), horn: 'triumph', funny: 'whistle' },
  sedanO: { burns: { cyl: 4, size: 0.9, pipe: 3.1, edge: 0.9, dirt: 0.6, tick: 0.75, rough: 0.5, miss: 0.1, idle: 24 }, sings: sing('lantern', 'organ', 123), horn: 'ooga', funny: 'cough' },
  suvB2: { burns: { cyl: 4, size: 0.86, pipe: 2.7, uneven: 0.8, edge: 0.95, dirt: 0.45, intake: 0.5, weight: 1.2 }, sings: sing('snow', 'glass', 147), horn: 'north', funny: 'squeak' },
  sedanB: { burns: { cyl: 6, size: 1.0, pipe: 2.4, edge: 0.85, intake: 0.6, tick: 0.15, rough: 0.12, open: 0.95 }, sings: sing('lantern', 'choir', 131), horn: 'pair', funny: 'kazoo' },
  wagon: { burns: { cyl: 5, size: 0.96, pipe: 2.5, uneven: 0.3, edge: 0.9, turbo: 0.9, intake: 0.5 }, sings: sing('tide', 'choir', 139), horn: 'resolve', funny: 'cow' },
  pickupA: { burns: { cyl: 8, size: 0.72, pipe: 3.4, uneven: 0.95, edge: 0.95, deep: 1.4, dirt: 0.4, intake: 0.8, idle: 40, open: 1.05, weight: 1.5 }, sings: sing('harbour', 'reed', 117), horn: 'train', funny: 'elephant' },
  pickupB: { burns: { cyl: 6, size: 0.82, pipe: 3.0, uneven: 0.4, edge: 1.0, deep: 1.2, dirt: 0.45, intake: 0.7, idle: 32, weight: 1.35 }, sings: sing('harbour', 'organ', 131), horn: 'oogashort', funny: 'boing' },
  vanH: { burns: { cyl: 4, diesel: true, size: 0.8, pipe: 3.0, edge: 0.7, dirt: 0.8, tick: 1.3, turbo: 0.8, open: 0.7, weight: 1.5 }, sings: sing('tide', 'organ', 110), horn: 'parp', funny: 'duck' },
  boxtruck: { burns: { cyl: 6, diesel: true, size: 0.66, pipe: 3.8, edge: 0.7, deep: 1.4, dirt: 0.8, tick: 1.2, turbo: 1.1, idle: 30, open: 0.65, weight: 1.9 }, sings: sing('lantern', 'reed', 98), horn: 'meep', funny: 'kazoo' },
  bus: { burns: { cyl: 6, diesel: true, size: 0.6, pipe: 4.2, edge: 0.6, deep: 1.5, dirt: 0.7, tick: 1.0, turbo: 1.2, idle: 30, open: 0.6, weight: 2.1 }, sings: sing('sunrise', 'organ', 98), horn: 'oogadeep', funny: 'yodel' },
  articR: { burns: { cyl: 6, diesel: true, size: 0.56, pipe: 4.6, edge: 0.6, deep: 1.6, dirt: 0.75, tick: 1.0, turbo: 1.3, idle: 28, open: 0.6, weight: 2.2 }, sings: sing('snow', 'reed', 98), horn: 'bulbtwo', funny: 'trombone' },
  suvC: { burns: { cyl: 6, size: 0.85, pipe: 2.9, edge: 0.85, deep: 1.15, intake: 0.6, weight: 1.4 }, sings: sing('lantern', 'organ', 117), horn: 'tired', funny: 'cow' },
  suvD: { burns: { cyl: 3, size: 1.05, pipe: 2.2, uneven: 0.1, edge: 1.0, dirt: 0.4, turbo: 0.6, weight: 1.1 }, sings: sing('carousel', 'glass', 165), horn: 'dream', funny: 'jelly' },
  suvE: { burns: { cyl: 4, size: 1.0, pipe: 2.3, edge: 0.8, turbo: 0.7, weight: 1.35 }, sings: sing('lantern', 'glass', 147, { bright: 1.1 }), horn: 'stars', funny: 'theremin' },
  sedanE: { burns: { cyl: 4, size: 1.1, pipe: 2.1, edge: 0.9, turbo: 0.6 }, sings: sing('sunrise', 'glass', 175), horn: 'twinkle', funny: 'jelly' },
  hatchA: { burns: { cyl: 3, size: 1.15, pipe: 1.9, edge: 1.2, dirt: 0.45, intake: 0.9, open: 1.1 }, sings: sing('harbour', 'reed', 156, { bright: 1.2 }), horn: 'sixth', funny: 'chicken' },
  hatchB: { burns: { cyl: 3, size: 1.2, pipe: 1.8, edge: 0.9, dirt: 0.35, intake: 0.6, tick: 0.45 }, sings: sing('sunrise', 'organ', 175), horn: 'train', funny: 'baby' },
  hatchB2: { burns: { cyl: 2, size: 1.1, pipe: 1.8, uneven: 0.7, edge: 1.1, dirt: 0.5, rough: 0.35, intake: 0.7 }, sings: sing('carousel', 'reed', 175, { bright: 1.3 }), horn: 'little', funny: 'fanfare' },
  vanS: { burns: { cyl: 4, diesel: true, size: 0.95, pipe: 2.5, edge: 0.7, dirt: 0.7, tick: 1.1, turbo: 0.6, open: 0.75, weight: 1.25 }, sings: sing('snow', 'organ', 131), horn: 'market', funny: 'goose' },
  stepvan: { burns: { cyl: 4, diesel: true, size: 0.72, pipe: 3.4, edge: 0.7, deep: 1.2, dirt: 0.9, tick: 1.4, rough: 0.4, idle: 25, open: 0.65, weight: 1.7 }, sings: sing('tide', 'choir', 110), horn: 'pairold', funny: 'chicken' },
  minibus: { burns: { cyl: 5, diesel: true, size: 0.75, pipe: 3.3, edge: 0.65, deep: 1.2, dirt: 0.7, tick: 1.1, turbo: 0.7, open: 0.65, weight: 1.7 }, sings: sing('carousel', 'choir', 117), horn: 'bulblow', funny: 'whistle' },
};
/** [engine, electric]: what makes all of them equally loud when they pull, as an ear hears it. */
const LEVEL = { suvA: [0.57, 0.81], suvA2: [0.38, 0.76], suvB: [0.52, 0.57], minivan: [0.53, 0.59], sedanA: [0.59, 0.79], sedanA2: [0.39, 0.74], sedanO: [0.38, 0.55], suvB2: [0.45, 0.43], sedanB: [0.48, 0.93], wagon: [0.49, 0.88], pickupA: [0.4, 0.86], pickupB: [0.39, 0.59], vanH: [0.3, 0.62], boxtruck: [0.29, 0.79], bus: [0.33, 0.64], articR: [0.32, 0.83], suvC: [0.48, 0.61], suvD: [0.5, 0.43], suvE: [0.53, 0.45], sedanE: [0.52, 0.4], hatchA: [0.44, 0.73], hatchB: [0.53, 0.49], hatchB2: [0.47, 0.7], vanS: [0.31, 0.6], stepvan: [0.3, 1], minibus: [0.32, 0.93] };
/** Pibbet's cars are electric, and so are two of the others that are quiet people's. The rest burn something. */
const SINGS = /^(suvC|suvD|suvE|sedanE|hatch|sedanA2|wagon)/;
for (const [body, v] of Object.entries(VOICES)) { v.runs = SINGS.test(body) ? 'sings' : 'burns'; v.sings.weight = v.burns.weight ?? 1; [v.burns.level, v.sings.level] = LEVEL[body]; }
export const voiceOf = (body) => VOICES[body === 'articF' ? 'articR' : body];

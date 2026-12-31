// Which car sounds how: for every model of src/car-models.js its engine (made by src/car-voice.js) and its two horns (tools/sound/horn-voices.mjs). Pure.
//
//   voiceOf(body)    { engine, horn, funny }
//
// engine: cyl; size: over 1 its pipes are short and high, under 1 long and deep; pipe: m; edge, dirt, intake, tick, open: bite, roughness, air box, valves,
// how open the exhaust is; uneven: how far from even it fires; pops: crackles off the gas; turbo; weight: what presses on its tyres.
export const VOICES = {
  suvA: { engine: { cyl: 4, size: 0.95, pipe: 2.6, edge: 0.75, intake: 0.4, open: 0.8, weight: 1.15 }, horn: 'fourth', funny: 'sheep' },
  suvA2: { engine: { cyl: 5, size: 1.02, pipe: 2.3, uneven: 0.35, edge: 1.1, dirt: 0.45, turbo: 0.7, weight: 1.15 }, horn: 'climb', funny: 'goose' },
  suvB: { engine: { cyl: 4, size: 0.9, pipe: 2.8, edge: 0.7, intake: 0.5, dirt: 0.35, weight: 1.2 }, horn: 'lydian', funny: 'duck' },
  minivan: { engine: { cyl: 6, size: 0.92, pipe: 2.9, edge: 0.6, intake: 0.55, open: 0.75, weight: 1.3 }, horn: 'bulb', funny: 'trombone' },
  sedanA: { engine: { cyl: 4, size: 1.0, pipe: 2.5, edge: 0.7, intake: 0.35, open: 0.75 }, horn: 'lullaby', funny: 'yawn' },
  sedanA2: { engine: { cyl: 4, size: 1.12, pipe: 1.9, edge: 1.35, dirt: 0.4, intake: 0.9, open: 1.25, pops: 0.7 }, horn: 'triumph', funny: 'whistle' },
  sedanO: { engine: { cyl: 4, size: 0.9, pipe: 3.1, edge: 0.9, dirt: 0.6, tick: 0.75, rough: 0.5, miss: 0.1, idle: 24 }, horn: 'ooga', funny: 'cough' },
  suvB2: { engine: { cyl: 4, size: 0.86, pipe: 2.7, uneven: 0.8, edge: 0.95, dirt: 0.45, intake: 0.5, weight: 1.2 }, horn: 'north', funny: 'squeak' },
  sedanB: { engine: { cyl: 6, size: 1.0, pipe: 2.4, edge: 0.85, intake: 0.6, tick: 0.15, rough: 0.12, open: 0.95 }, horn: 'pair', funny: 'kazoo' },
  wagon: { engine: { cyl: 5, size: 0.96, pipe: 2.5, uneven: 0.3, edge: 0.9, turbo: 0.9, intake: 0.5 }, horn: 'resolve', funny: 'cow' },
  pickupA: { engine: { cyl: 8, size: 0.72, pipe: 3.4, uneven: 0.95, edge: 0.95, deep: 1.4, dirt: 0.4, intake: 0.8, idle: 40, open: 1.05, weight: 1.5 }, horn: 'train', funny: 'elephant' },
  pickupB: { engine: { cyl: 6, size: 0.82, pipe: 3.0, uneven: 0.4, edge: 1.0, deep: 1.2, dirt: 0.45, intake: 0.7, idle: 32, weight: 1.35 }, horn: 'oogashort', funny: 'boing' },
  vanH: { engine: { cyl: 4, diesel: true, size: 0.8, pipe: 3.0, edge: 0.7, dirt: 0.8, tick: 1.3, turbo: 0.8, open: 0.7, weight: 1.5 }, horn: 'parp', funny: 'duck' },
  boxtruck: { engine: { cyl: 6, diesel: true, size: 0.66, pipe: 3.8, edge: 0.7, deep: 1.4, dirt: 0.8, tick: 1.2, turbo: 1.1, idle: 30, open: 0.65, weight: 1.9 }, horn: 'meep', funny: 'kazoo' },
  bus: { engine: { cyl: 6, diesel: true, size: 0.6, pipe: 4.2, edge: 0.6, deep: 1.5, dirt: 0.7, tick: 1.0, turbo: 1.2, idle: 30, open: 0.6, weight: 2.1 }, horn: 'oogadeep', funny: 'yodel' },
  articR: { engine: { cyl: 6, diesel: true, size: 0.56, pipe: 4.6, edge: 0.6, deep: 1.6, dirt: 0.75, tick: 1.0, turbo: 1.3, idle: 28, open: 0.6, weight: 2.2 }, horn: 'bulbtwo', funny: 'trombone' },
  suvC: { engine: { cyl: 6, size: 0.85, pipe: 2.9, edge: 0.85, deep: 1.15, intake: 0.6, weight: 1.4 }, horn: 'tired', funny: 'cow' },
  suvD: { engine: { cyl: 3, size: 1.05, pipe: 2.2, uneven: 0.1, edge: 1.0, dirt: 0.4, turbo: 0.6, weight: 1.1 }, horn: 'dream', funny: 'jelly' },
  suvE: { engine: { cyl: 4, size: 1.0, pipe: 2.3, edge: 0.8, turbo: 0.7, weight: 1.35 }, horn: 'stars', funny: 'theremin' },
  sedanE: { engine: { cyl: 4, size: 1.1, pipe: 2.1, edge: 0.9, turbo: 0.6 }, horn: 'twinkle', funny: 'jelly' },
  hatchA: { engine: { cyl: 3, size: 1.15, pipe: 1.9, edge: 1.2, dirt: 0.45, intake: 0.9, open: 1.1 }, horn: 'sixth', funny: 'chicken' },
  hatchB: { engine: { cyl: 3, size: 1.2, pipe: 1.8, edge: 0.9, dirt: 0.35, intake: 0.6, tick: 0.45 }, horn: 'train', funny: 'baby' },
  hatchB2: { engine: { cyl: 2, size: 1.1, pipe: 1.8, uneven: 0.7, edge: 1.1, dirt: 0.5, rough: 0.35, intake: 0.7 }, horn: 'little', funny: 'fanfare' },
  vanS: { engine: { cyl: 4, diesel: true, size: 0.95, pipe: 2.5, edge: 0.7, dirt: 0.7, tick: 1.1, turbo: 0.6, open: 0.75, weight: 1.25 }, horn: 'market', funny: 'goose' },
  stepvan: { engine: { cyl: 4, diesel: true, size: 0.72, pipe: 3.4, edge: 0.7, deep: 1.2, dirt: 0.9, tick: 1.4, rough: 0.4, idle: 25, open: 0.65, weight: 1.7 }, horn: 'pairold', funny: 'chicken' },
  minibus: { engine: { cyl: 5, diesel: true, size: 0.75, pipe: 3.3, edge: 0.65, deep: 1.2, dirt: 0.7, tick: 1.1, turbo: 0.7, open: 0.65, weight: 1.7 }, horn: 'bulblow', funny: 'whistle' },
};
/** What makes all of them equally loud when they pull, as an ear hears it. */
const LEVEL = { suvA: 0.57, suvA2: 0.38, suvB: 0.52, minivan: 0.53, sedanA: 0.59, sedanA2: 0.39, sedanO: 0.38, suvB2: 0.45, sedanB: 0.48, wagon: 0.49, pickupA: 0.4, pickupB: 0.39, vanH: 0.3, boxtruck: 0.29, bus: 0.33, articR: 0.32, suvC: 0.48, suvD: 0.5, suvE: 0.53, sedanE: 0.52, hatchA: 0.44, hatchB: 0.53, hatchB2: 0.47, vanS: 0.31, stepvan: 0.3, minibus: 0.32 };
for (const [body, v] of Object.entries(VOICES)) v.engine.level = LEVEL[body];
export const voiceOf = (body) => VOICES[body === 'articF' ? 'articR' : body];

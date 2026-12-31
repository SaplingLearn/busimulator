// Which car sounds how: for every model of src/car-models.js which recorded engines it has (tools/sound/takes.mjs, played by src/car-voice.js). Pure.
//
//   voiceOf(body)    { engine }
//
// of; with, share: one recording, and how much of a second lies under it; rest: another one for where the first never turned as slowly; small: over 1 a
// smaller engine (higher), under 1 a bigger one; deep, edge: more of its lowest and of its sharp tones; start: how it is started; weight: what presses on
// its tyres (1 a sedan): the heavier, the deeper they squeal.
export const VOICES = {
  suvA: { engine: { of: 'plain', small: 0.95, rest: 'open', deep: 0.3, edge: 0, start: 'startcar', weight: 1.15 } },
  suvA2: { engine: { of: 'boxer', small: 0.97, deep: 0.2, edge: 0.6, start: 'startcar', weight: 1.15 } },
  suvB: { engine: { of: 'honda', small: 0.88, rest: 'open', deep: 0.5, edge: 0, start: 'startcar', weight: 1.2 } },
  minivan: { engine: { of: 'six', small: 0.88, rest: 'boxer', deep: 0.4, edge: 0, start: 'startcar', weight: 1.3 } },
  sedanA: { engine: { of: 'plain', small: 1.04, rest: 'open', deep: 0.1, edge: 0, start: 'startcar', weight: 1.0 } },
  sedanA2: { engine: { of: 'open', small: 1.12, with: 'six', share: 0.3, deep: 0, edge: 0.3, start: 'starthonda', weight: 1.0 } },
  sedanO: { engine: { of: 'honda', small: 0.92, with: 'eight', share: 0.4, rest: 'eight', deep: 0.5, edge: 0.2, start: 'startcar', weight: 1.0 } },
  suvB2: { engine: { of: 'boxer', small: 0.9, with: 'plain', share: 0.3, deep: 0.4, edge: 0.4, start: 'startcar', weight: 1.2 } },
  sedanB: { engine: { of: 'six', small: 1.02, rest: 'open', deep: 0.2, edge: 0, start: 'startcar', weight: 1.05 } },
  wagon: { engine: { of: 'small', small: 0.98, with: 'boxer', share: 0.35, rest: 'boxer', deep: 0.3, edge: 0, start: 'startcar', weight: 1.05 } },
  pickupA: { engine: { of: 'eight', small: 0.84, deep: 1.0, edge: 0.4, start: 'startcar', weight: 1.5 } },
  pickupB: { engine: { of: 'eight', small: 0.96, with: 'plain', share: 0.35, deep: 0.7, edge: 0.2, start: 'startcar', weight: 1.35 } },
  vanH: { engine: { of: 'diesel', small: 0.88, deep: 0.5, edge: 0, start: 'starttruck', weight: 1.5, diesel: true } },
  boxtruck: { engine: { of: 'diesel', small: 0.74, with: 'coach', share: 0.45, deep: 0.9, edge: 0, start: 'starttruck', weight: 1.9, diesel: true } },
  bus: { engine: { of: 'coach', small: 0.86, rest: 'diesel', deep: 1.0, edge: 0, start: 'starttruck', weight: 2.1, diesel: true } },
  articR: { engine: { of: 'coach', small: 0.77, rest: 'diesel', deep: 1.2, edge: 0, start: 'starttruck', weight: 2.2, diesel: true } },
  suvC: { engine: { of: 'six', small: 0.84, with: 'eight', share: 0.35, rest: 'eight', deep: 0.6, edge: 0, start: 'startcar', weight: 1.4 } },
  suvD: { engine: { of: 'small', small: 1.06, rest: 'open', deep: 0.2, edge: 0, start: 'starthonda', weight: 1.1 } },
  suvE: { engine: { of: 'six', small: 0.95, with: 'plain', share: 0.4, rest: 'open', deep: 0.3, edge: 0, start: 'startcar', weight: 1.35 } },
  sedanE: { engine: { of: 'honda', small: 1.08, rest: 'open', deep: 0.1, edge: 0, start: 'starthonda', weight: 1.0 } },
  hatchA: { engine: { of: 'open', small: 1.22, deep: 0, edge: 0.2, start: 'starthonda', weight: 0.95 } },
  hatchB: { engine: { of: 'small', small: 1.26, rest: 'open', deep: 0, edge: 0, start: 'starthonda', weight: 0.9 } },
  hatchB2: { engine: { of: 'boxer', small: 1.24, deep: 0, edge: 0.8, start: 'starthonda', weight: 0.9 } },
  vanS: { engine: { of: 'diesel', small: 1.02, deep: 0.3, edge: 0, start: 'startcar', weight: 1.25, diesel: true } },
  stepvan: { engine: { of: 'diesel', small: 0.8, with: 'eight', share: 0.3, deep: 0.8, edge: 0, start: 'starttruck', weight: 1.7, diesel: true } },
  minibus: { engine: { of: 'diesel', small: 0.78, with: 'plain', share: 0.25, deep: 0.7, edge: 0, start: 'starttruck', weight: 1.7, diesel: true } },
  hatchF: { engine: { of: 'plasma', weight: 1.0 } }, // electric: a motor, a Tesla coil, arcs (owner, 31 December 2026)
  wagonO: { engine: { of: 'eight', small: 0.9, with: 'coach', share: 0.3, deep: 0.9, edge: 0, start: 'startcar', weight: 1.35 } },
};
/**
 * What each stands on. pitch: of its squeal, besides what its weight does; takes: which squeals were recorded that it has, in this order; roll: how loud
 * the road is under it; hum, blocks: the growl of a coarse tread, and how many blocks a metre pass; say: in words, for the listening page.
 */
export const TYRES = {
  hatchF: { pitch: 1.12, takes: ['slide3', 'corner'], roll: 0.6, say: 'Smooth, hard, quiet tires: a short, high squeal' },
  wagonO: { pitch: 1.24, takes: ['slide2', 'corner', 'slide'], roll: 0.8, hum: 0.12, blocks: 22, say: 'Tall, narrow old whitewalls: a thin, high howl' },
  hatchA: { pitch: 1.08, takes: ['corner', 'slide3'], roll: 0.9, say: 'Small everyday tires: a light, clear squeal' },
  hatchB: { pitch: 1.18, takes: ['slide3', 'slide2', 'corner'], roll: 0.8, say: 'Tiny tires: a quick little chirp of a squeal' },
  hatchB2: { pitch: 1.14, takes: ['slide2', 'slide3'], roll: 0.9, say: 'Tiny sporty tires: high and sharp' },
  sedanA: { pitch: 1.0, takes: ['corner', 'slide'], roll: 0.9, say: 'Ordinary tires: an even, middle squeal' },
  sedanA2: { pitch: 1.05, takes: ['slide', 'corner', 'slide2'], roll: 1, say: 'Wide sports tires: a bright, tearing squeal' },
  sedanO: { pitch: 1.1, takes: ['slide2', 'slide', 'corner'], roll: 1, hum: 0.1, blocks: 18, say: 'Worn old tires: a loose, warbling squeal' },
  sedanB: { pitch: 0.96, takes: ['corner', 'slide3', 'slide'], roll: 0.7, say: 'Soft, quiet tires: a low, smooth squeal' },
  sedanE: { pitch: 1.07, takes: ['slide3', 'corner', 'slide'], roll: 0.75, say: 'Narrow tires that roll easily: a fine, high squeal' },
  wagon: { pitch: 0.98, takes: ['slide', 'slide3', 'corner'], roll: 1, say: 'Sturdy family tires: a dry, rubbery squeal' },
  suvA: { pitch: 1.02, takes: ['corner', 'slide2', 'slide'], roll: 1, say: 'Road tires for a tall car: a round, full squeal' },
  suvA2: { pitch: 1.0, takes: ['slide2', 'corner'], roll: 1.15, hum: 0.25, blocks: 11, say: 'All-weather tires: a coarse squeal over a soft hum' },
  suvB: { pitch: 0.97, takes: ['slide', 'corner'], roll: 1, say: 'Broad road tires: a wide, steady squeal' },
  suvB2: { pitch: 0.94, takes: ['slide3', 'slide', 'corner'], roll: 1.2, hum: 0.3, blocks: 10, say: 'Winter tires: a dull squeal, and they sing on the road' },
  suvC: { pitch: 0.94, takes: ['corner', 'slide', 'slide2'], roll: 1.1, say: 'Very wide tires: a deep, heavy squeal' },
  suvD: { pitch: 1.08, takes: ['slide2', 'corner', 'slide3'], roll: 1.1, hum: 0.2, blocks: 12, say: 'Chunky little tires: a cheeky squeal with a hum' },
  suvE: { pitch: 1.0, takes: ['slide3', 'slide2', 'corner'], roll: 0.8, say: 'Big, smooth tires: a clean, falling squeal' },
  minivan: { pitch: 0.98, takes: ['corner', 'slide3', 'slide2'], roll: 0.95, say: 'Family van tires: a soft squeal that leans over' },
  pickupA: { pitch: 0.9, takes: ['slide', 'slide2', 'corner'], roll: 1.5, hum: 0.7, blocks: 7, say: 'Huge mud tires: they growl on the road and howl deeply' },
  pickupB: { pitch: 0.95, takes: ['slide2', 'slide', 'corner'], roll: 1.35, hum: 0.5, blocks: 8.5, say: 'Off-road tires: a rough squeal over a low growl' },
  vanS: { pitch: 1.04, takes: ['slide', 'slide3'], roll: 1.1, say: 'Hard delivery tires: a dry, short squeal' },
  vanH: { pitch: 1.0, takes: ['slide3', 'slide'], roll: 1.2, say: 'Heavy van tires: a groaning squeal' },
  stepvan: { pitch: 1.03, takes: ['slide', 'corner'], roll: 1.25, hum: 0.2, blocks: 9, say: 'Old truck tires: a hoarse moan' },
  minibus: { pitch: 1.0, takes: ['corner', 'slide'], roll: 1.2, say: 'Twin tires at the back: two squeals at once' },
  boxtruck: { pitch: 0.98, takes: ['slide2', 'slide'], roll: 1.4, hum: 0.35, blocks: 7.5, say: 'Big truck tires: a deep groan and a loud rumble' },
  bus: { loud: 1.35, pitch: 0.96, takes: ['corner', 'slide2'], roll: 1.45, hum: 0.2, blocks: 8, say: 'Bus tires: a low, long moan' },
  articR: { loud: 1.35, pitch: 0.92, takes: ['slide', 'corner', 'slide3'], roll: 1.6, hum: 0.25, blocks: 7, say: 'Ten bus tires: the deepest moan of all' },
};
/** What makes all of them equally loud when they pull, as an ear hears it. */
const LEVEL = {hatchF:0.75,suvA:0.53,suvA2:0.85,suvB:0.5,minivan:0.64,sedanA:0.51,sedanA2:0.54,sedanO:0.66,suvB2:0.93,sedanB:0.68,wagon:0.71,pickupA:0.88,pickupB:0.95,vanH:0.57,boxtruck:0.85,bus:0.73,articR:0.73,suvC:0.89,suvD:0.52,suvE:0.82,sedanE:0.45,hatchA:0.42,hatchB:0.49,hatchB2:0.8,vanS:0.55,stepvan:0.77,minibus:0.69,wagonO:1.01};
for (const [body, v] of Object.entries(VOICES)) { v.engine.level = LEVEL[body] ?? 1; v.engine.tyre = TYRES[body]; }
export const voiceOf = (body) => VOICES[body === 'articF' ? 'articR' : body];

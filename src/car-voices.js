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
  hatchF: { engine: { of: 'six', small: 1.0, with: 'eight', share: 0.3, rest: 'boxer', deep: 0.4, edge: 0.4, start: 'startcar', weight: 1.0 } },
  wagonO: { engine: { of: 'eight', small: 0.9, with: 'coach', share: 0.3, deep: 0.9, edge: 0, start: 'startcar', weight: 1.35 } },
};
/** What makes all of them equally loud when they pull, as an ear hears it. */
const LEVEL = {hatchF:0.75,suvA:0.53,suvA2:0.85,suvB:0.5,minivan:0.64,sedanA:0.51,sedanA2:0.54,sedanO:0.66,suvB2:0.93,sedanB:0.68,wagon:0.71,pickupA:0.88,pickupB:0.95,vanH:0.57,boxtruck:0.85,bus:0.73,articR:0.73,suvC:0.89,suvD:0.52,suvE:0.82,sedanE:0.45,hatchA:0.42,hatchB:0.49,hatchB2:0.8,vanS:0.55,stepvan:0.77,minibus:0.69,wagonO:1.01};
for (const [body, v] of Object.entries(VOICES)) v.engine.level = LEVEL[body] ?? 1;
export const voiceOf = (body) => VOICES[body === 'articF' ? 'articR' : body];

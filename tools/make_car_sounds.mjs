// The cars' horns, tunes, engines and tyres for the game: node tools/make_car_sounds.mjs   (npm run sounds:cars; offline, a minute, needs ffmpeg)
// Out of the recordings in tools/sound/takes/ (whose they are: docs/sound.md) -> public/sound/cars/, src/car-clips.js. Played by src/car-sound.js.
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { writeCars } from './sound/cars.mjs';
const ROOT = new URL('..', import.meta.url).pathname, to = `${ROOT}public/sound/cars`, { held, least, seconds, version } = await writeCars({ horns: to, recs: to });
writeFileSync(`${ROOT}src/car-clips.js`, `// Written by tools/make_car_sounds.mjs (npm run sounds:cars): what stands in public/sound/cars/.
// <body>-e: its horn, <body>-t: its tune. HELD: a chord that lasts as long as the key is down, but at least LEAST s (0.24). SECONDS: how long each file is.
export const VERSION = '${version}';
export const HELD = new Set(${JSON.stringify(held)});
export const LEAST = ${JSON.stringify(least)};
export const SECONDS = ${JSON.stringify(seconds)};
`);
const L = readdirSync(to); console.log(`${L.length} files, ${(L.reduce((a, f) => a + statSync(`${to}/${f}`).size, 0) / 1e6).toFixed(1)} MB, version ${version}`);

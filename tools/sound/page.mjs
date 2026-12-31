// The listening page for the cars (its engines, tyres and horns, live): node tools/sound/page.mjs <dir>   writes index.html, voice.js, cars.js beside cars/ and horns/
import fs from 'node:fs';
import { makeCarVoice } from '../../src/car-voice.js';
import { TYRES as TREADS, VOICES } from '../../src/car-voices.js';
import { MODELS } from '../../src/car-models.js';
import { spawnSync } from 'node:child_process';
import { SR } from './dsp.mjs';
import { EFFECTS } from './effects.mjs';
import { HORNS2, tuneText } from './horn-voices.mjs';
import { RECS, writeCars } from './cars.mjs';
const to = process.argv[2], here = import.meta.dirname;
const up = (t) => t[0].toUpperCase() + t.slice(1);
const OF = { small: 'a small four-cylinder at its exhaust', honda: 'a Japanese four-cylinder', open: 'a little roadster', boxer: 'a flat four with its uneven burble', plain: 'an ordinary four-cylinder', six: 'a smooth six-cylinder', diesel: 'a diesel', eight: 'a V8', coach: 'an old bus' };
const fuel = (e) => e.of === 'plasma' ? 'Electric. A real motor, a Tesla coil and electric arcs: it hums, and crackles when you floor it.' : `Recorded from ${OF[e.of]}${e.with ? ` with ${OF[e.with]} under it` : ''}${e.small > 1.04 ? ', made smaller' : e.small < 0.92 ? ', made bigger' : ''}.`;
const cars = Object.entries(VOICES).map(([id, v]) => { const m = MODELS[id]; return { id, name: m.name, full: m.full, line: m.line, engine: v.engine, horn: `${id}-e`, funny: `${id}-t`, tune: up(tuneText(id)), engineText: fuel(v.engine), tyreText: `${TREADS[id].say}.`, hornText: `${up(HORNS2[id].text)}.` }; });
const order = ['hatchF', 'wagonO', 'hatchB', 'hatchB2', 'hatchA', 'suvD', 'wagon', 'sedanA', 'sedanA2', 'sedanE', 'sedanO', 'sedanB', 'suvA', 'suvA2', 'suvB', 'suvB2', 'suvE', 'suvC', 'minivan', 'pickupB', 'pickupA', 'vanS', 'vanH', 'stepvan', 'minibus', 'boxtruck', 'bus', 'articR']; cars.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
const { held, least } = await writeCars({ horns: `${to}/horns`, recs: `${to}/rec`, tune: 48, clean: 72 });
{ const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', `${SR}`, '-ac', '1', '-i', '-', '-b:a', '72k', `${to}/horns/bike-bell.mp3`], { input: Buffer.from(Float32Array.from(EFFECTS.bike_bell.x[0]).buffer) }); if (r.status) throw new Error(String(r.stderr)); }
fs.writeFileSync(`${to}/voice.js`, `// src/car-voice.js and src/car-pace.js of the game\n${makeCarVoice}\n${fs.readFileSync(`${here}/../../src/car-pace.js`, 'utf8').replace(/^export /gm, '')}`);
fs.writeFileSync(`${to}/cars.js`, `const RECS = ${JSON.stringify(RECS)};\nconst LEAST = ${JSON.stringify(least)};\nconst HELD = ${JSON.stringify(held)};\nconst CARS = [\n${cars.map((c) => JSON.stringify(c)).join(',\n')}\n];\n`);
fs.copyFileSync(`${here}/page/cars.html`, `${to}/index.html`); console.log(cars.length, 'cars');

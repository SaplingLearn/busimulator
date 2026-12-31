// The listening page for the cars (its engines, tyres and horns, live): node tools/sound/page.mjs <dir>   writes index.html, voice.js, cars.js beside cars/ and horns/
import fs from 'node:fs';
import { makeCarVoice } from '../../src/car-voice.js';
import { VOICES } from '../../src/car-voices.js';
import { MODELS } from '../../src/car-models.js';
import { spawnSync } from 'node:child_process';
import { SR } from './dsp.mjs';
import { EFFECTS } from './effects.mjs';
import { HORNS2, hornOf, tuneOf, tuneText } from './horn-voices.mjs';
import { take } from './takes.mjs';
import { ENGINES, STARTS, TYRES, tracks } from './bank.mjs';
const to = process.argv[2], here = import.meta.dirname;
const up = (t) => t[0].toUpperCase() + t.slice(1);
const OF = { small: 'a small four-cylinder at its exhaust', honda: 'a Japanese four-cylinder', open: 'a little roadster', boxer: 'a flat four with its uneven burble', plain: 'an ordinary four-cylinder', six: 'a smooth six-cylinder', diesel: 'a diesel', eight: 'a V8', coach: 'an old bus' };
const fuel = (e) => `Recorded from ${OF[e.of]}${e.with ? ` with ${OF[e.with]} under it` : ''}${e.small > 1.04 ? ', made smaller' : e.small < 0.92 ? ', made bigger' : ''}.`;
const cars = Object.entries(VOICES).map(([id, v]) => { const m = MODELS[id]; return { id, name: m.name, full: m.full, line: m.line, engine: v.engine, horn: `${id}-e`, funny: `${id}-t`, tune: up(tuneText(id)), engineText: fuel(v.engine), tyreText: v.engine.weight > 1.6 ? 'Real squeals, slowed down for its weight: deep and heavy.' : v.engine.weight > 1.2 ? 'Real squeals, a little deeper for its weight.' : 'Real squeals, as light as the car.', hornText: `${up(HORNS2[id].text)}.` }; });
const order = ['hatchF', 'wagonO', 'hatchB', 'hatchB2', 'hatchA', 'suvD', 'wagon', 'sedanA', 'sedanA2', 'sedanE', 'sedanO', 'sedanB', 'suvA', 'suvA2', 'suvB', 'suvB2', 'suvE', 'suvC', 'minivan', 'pickupB', 'pickupA', 'vanS', 'vanH', 'stepvan', 'minibus', 'boxtruck', 'bus', 'articR']; cars.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
// ---- the horns: as loud as each other where they are loudest (0.3 s), as an ear hears it
const loud = (x) => { let a = 0, best = 0; const W = Math.round(0.3 * SR), q = new Float64Array(x.length + 1), k = Math.exp((-2 * Math.PI * 350) / SR); for (let i = 0; i < x.length; i++) { a = k * a + (1 - k) * x[i]; const h = x[i] - 0.75 * a; q[i + 1] = q[i] + h * h; } for (let i = 0; i + W <= x.length; i += 800) best = Math.max(best, (q[i + W] - q[i]) / W); return Math.sqrt(best || (q[x.length] / x.length)); };
const held = [], least = {}; fs.rmSync(`${to}/horns`, { recursive: true, force: true }); fs.mkdirSync(`${to}/horns`, { recursive: true });
function put(name, x, raw, rate = 72) {
  let g = 1; if (!raw) { g = 0.2 / loud(x); let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); g = Math.min(g, 1.35 / p); } const y = Float32Array.from(x, (v) => { v *= g; const a = Math.abs(v); return a < 0.7 || raw ? v : Math.sign(v) * (0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28)); });
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', `${SR}`, '-ac', '1', '-i', '-', '-b:a', `${rate}k`, `${to}/horns/${name}.mp3`], { input: Buffer.from(y.buffer) }); if (r.status) throw new Error(String(r.stderr));
}
for (const { id } of cars) { const h = hornOf(id); if (h.held) held.push(`${id}-e`); if (h.least) least[`${id}-e`] = h.least; put(`${id}-e`, h.x, h.least > 5); const t = tuneOf(id); put(`${id}-t`, t.x, t.clean, t.clean ? 80 : 56); }
put('bike-ahooga', take('ahooga'), true); put('bike-bell', EFFECTS.bike_bell.x[0]);
fs.writeFileSync(`${to}/voice.js`, `// src/car-voice.js and src/car-pace.js of the game\n${makeCarVoice}\n${fs.readFileSync(`${here}/../../src/car-pace.js`, 'utf8').replace(/^export /gm, '')}`);
fs.mkdirSync(`${to}/rec`, { recursive: true });
for (const n of [...ENGINES, ...TYRES, ...STARTS]) { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', `${SR}`, '-ac', '1', '-i', '-', '-b:a', '64k', `${to}/rec/${n}.mp3`], { input: Buffer.from(take(n).buffer) }); if (r.status) throw new Error(String(r.stderr)); }
fs.writeFileSync(`${to}/rec/tracks.json`, JSON.stringify(tracks()));
fs.writeFileSync(`${to}/cars.js`, `const RECS = ${JSON.stringify([...ENGINES, ...TYRES, ...STARTS])};\nconst LEAST = ${JSON.stringify(least)};\nconst HELD = ${JSON.stringify(held)};\nconst CARS = [\n${cars.map((c) => JSON.stringify(c)).join(',\n')}\n];\n`);
fs.copyFileSync(`${here}/page/cars.html`, `${to}/index.html`); console.log(cars.length, 'cars');

// The recordings src/car-voice.js plays, for node: bank() -> { name: { x, sr, hop, f, pull, level } }
import fs from 'node:fs';
import { SR } from './dsp.mjs';
import { take } from './takes.mjs';
export const ENGINES = ['small', 'honda', 'open', 'boxer', 'plain', 'six', 'diesel', 'eight', 'coach'], TYRES = ['corner', 'burnout', 'slide', 'slide2', 'slide3'], STARTS = ['startcar', 'starthonda', 'starttruck'], PLASMA = ['evmotor', 'evdown', 'coil', 'arcs', 'sparks', 'plasma', 'evstart'];
export const tracks = () => JSON.parse(fs.readFileSync(`${import.meta.dirname}/takes/tracks.json`, 'utf8'));
export function bank() { const T = tracks(), B = {}; for (const n of [...ENGINES, ...TYRES, ...STARTS, ...PLASMA]) B[n] = { x: take(n), sr: SR, ...(T[n] ?? {}) }; return B; }

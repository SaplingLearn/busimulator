// A plaza like the one before the chapel, small enough for a test: trees, a dozen people, the club tables, cars on the avenue 32 m off that come when
// they please, a river 150 m away. Everything that sounds there goes through the game's own code and is worked out sample by sample; nothing is played.
//   await plaza({ seconds, hours, wet, falls, go: [m/s, m up], seed, floor, alone, fine }) -> { curves: Map layer -> power of each STEP s, log: [[when, what, from]], failed }
import { BANK, FILES } from '../../src/sound-bank.js';
import { createSound } from '../../src/sound.js';
import { KIND } from '../../src/obstacles.js';
import { BLOCK, RATE, offline, recipes } from './offline.mjs';

export const STEP = (12 * BLOCK) / RATE;
/** Which layers are noise that goes on: what may never be noticed as such. */
export const NOISES = ['air', 'leaves', 'river', 'crickets', 'murmur', 'fountain', 'rain'];
const ALL = [[-400, -140, 400, -140, 400, 400, -400, 400]], INDOORS = { tile: 'tile_grey', wood: 'maple_strip', carpet: 'carpet_red', soft: 'rubber_black' };
let groups = null;
export async function plaza({ seconds = 60, hours = 10, wet = 0.14, falls = 0, go: [v, up] = [0, 0], seed = 5, tables = true, drive = null, each = null, floor = null, alone = false, fine = 1 }) { // floor: what is underfoot everywhere; alone: nobody else, no cars; fine: pictures in each STEP
  groups ??= await recipes(BANK); const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, was = globalThis.fetch;
  globalThis.fetch = async (u) => ({ ok: true, arrayBuffer: async () => /sound\/(?:cars\/)?([\w-]+)/.exec(u)[1] });
  const O = { count: 0 }; for (const k of ['x', 'z', 'y', 'vx', 'vz', 'hl', 'hw', 'heading', 'kind', 'open']) O[k] = new Float64Array(40);
  const P = { position: { x: 0, y: up, z: 0 }, cameraYaw: 0, speed: v, flying: up > 3, flyingFast: v > 25, rideState: 0, bikePace: null, car: null, character: { phase: -1 }, groundAt: () => 0 }, clock = { hours, seconds: 0, night: hours > 19 || hours < 6 ? 1 : 0 };
  const trees = Array.from({ length: 9 }, (_, i) => ({ x: -20 + i * 5, z: 8 + (i % 3) * 5 })), happenings = { active: tables ? [{ on: true, closing: false, ev: { id: 'club-tables', at: { x: -9, z: 8 } } }] : [] };
  const ctx = { player: P, clock, obstacles: O, weather: { wet, fog: 0, falling: falls, snows: false }, params: new URLSearchParams(''), ground: { data: { areas: { water: [[[-900, -150, 900, -150, 900, -400, -900, -400]]], grass: floor && floor !== 'grass' ? [] : [floor ? ALL : [[30, -50, 90, -50, 90, 50, 30, 50]]] }, cover: { areas: { gravel: floor === 'gravel' ? [ALL] : [], court: [], brick: floor === 'brick' ? [ALL] : [] } }, paths: [] }, treePlan: { trees } } };
  const interiors = INDOORS[floor] ? { houses: new Map(), inside: { floors: [0], data: { names: [INDOORS[floor]], parts: [], rooms: [], doors: [], placed: { n: 0, part: [], x: [], y: [], z: [], room: [] } }, toWorld: (x, z) => [x, z] }, room: { i: 0, use: 'hall', name: 'hall', y: 0 } } : undefined;
  const C = offline({ groups, bank: BANK }), S = createSound(ctx, { systems: { happenings, interiors }, settings: { mute: false, music: 0.35, effects: 0.6, on() {} }, context: C, base: '/', doc: null, random }); for (const g of Object.keys(FILES)) await S.engine.ready(g); await S.cars.clip('sedanA-e'); globalThis.fetch = was;
  const n = Math.round(seconds / STEP), curves = new Map(), cars = Array.from({ length: 4 }, (_, k) => ({ x: 200, v: 9, next: k * 7 * random(), z: 32 + (k % 2) * 3 })); let far = 0;
  for (let i = 0; i < n; i++) {
    const t = i * STEP; clock.seconds += STEP; far += v * STEP; if (up > 3) { P.position.x = 30 * Math.sin(far / v / 3); P.position.z = v * 3 * (1 - Math.cos(far / v / 3)); } else if (v) { P.position.x = Math.abs((far % 40) - 20) - 10; P.character.phase = (far / 1.5) % 1; }
    let k = 0; const put = (kind, x, z, vx, hl) => { O.kind[k] = kind; O.x[k] = x; O.z[k] = z; O.vx[k] = vx; O.vz[k] = 0; O.hl[k] = hl; O.y[k] = 0; O.open[k] = 0; O.heading[k] = -Math.PI / 2; k++; };
    for (let j = 0; j < 8; j++) put(KIND.person, -6 + j * 1.7, 5 + (j % 2), 0, 0.3); put(KIND.person, ((t * 1.3) % 80) - 40, -4, 1.3, 0.3); put(KIND.person, 40 - ((t * 1.2 + 31) % 95), 3, -1.2, 0.3);
    for (const c of cars) { if (c.x > 95) { if (t < c.next) continue; c.x = -95; c.v = 6 + 6 * random(); c.next = t + 190 / c.v + 25 * random(); } c.x += c.v * STEP; put(KIND.car, c.x, c.z, c.v, 2.3); } O.count = alone ? 0 : k;
    for (let f = 0; f < fine; f++) { drive?.(t + (f * STEP) / fine, ctx, O); S.update(STEP / fine); C.run(STEP / fine, (stems) => { for (const [name, [l, r]] of stems) { let q = 0; for (let j = 0; j < BLOCK; j++) q += l[j] * l[j] + r[j] * r[j]; let c = curves.get(name); if (!c) curves.set(name, (c = new Float64Array(n))); c[i] += q / 12 / BLOCK; } each?.(stems, t); }); }
  }
  return { curves, log: C.log, failed: S.failed, sound: S };
}
/** The power of several layers together. */
export function sum(curves, names) { let out = null; for (const n of names) { const c = curves.get(n); if (c) { out ??= new Float64Array(c.length); for (let i = 0; i < c.length; i++) out[i] += c[i]; } } return out ?? new Float64Array(curves.values().next().value.length); }
/** Is there a beat in when something comes? Of the pauses between: how many, how unlike each other (0: a clock), and how many of them lie within a twentieth of one length. */
export function beat(times) {
  const g = times.slice(1).map((t, i) => t - times[i]), m = g.reduce((a, b) => a + b, 0) / g.length; let most = 0; for (const a of g) most = Math.max(most, g.filter((b) => Math.abs(b - a) < a * 0.05).length);
  return { n: g.length, odd: Math.sqrt(g.reduce((a, b) => a + (b - m) ** 2, 0) / g.length) / m, same: most / g.length, mean: m };
}

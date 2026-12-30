// The instruments of the campus's music (src/music-score.js), a few notes of each: src/sound-music.js plays the others faster or slower.
import { SR, TAU, add, buf, gen, hit, loop, pink, rng, room, rmsOf, scale, shape, band, high, toPeak, white } from './dsp.mjs';
const hz = (n) => 440 * 2 ** ((n - 69) / 12), I = {};
const put = (name, notes, make, peak = 0.7, on = false) => notes.forEach((n) => { const x = make(hz(n), n); I[`${name}_${n}`] = { x: [on ? scale(toPeak(x, 0.8), Math.min(1, 0.16 / rmsOf(toPeak(x, 0.8)))) : toPeak(x, peak)], loop: on, note: n }; });
const piano = (f) => { const l = Math.min(3.2, 1.3 + 420 / f), d = 0.8 + f / 1000, y = gen(l, (t) => { let s = 0; for (let k = 1; k < 8; k++) { const q = f * k * Math.sqrt(1 + 0.00035 * k * k); if (q > 9000) break; s += Math.sin(TAU * q * t + k) * Math.exp(-(k - 1) * 1.12) * Math.exp(-t * (d + 0.6 * (k - 1))) * (1 + 0.12 * Math.sin(TAU * 0.7 * k * t)); } return s * Math.min(1, t / 0.007) * Math.min(1, (l - t) / 0.3); }); add(y, shape(band(white(0.08, rng(5)), 500, 0.8), hit(0.004, 0.015)), 0, 0.12); return room(y, 1.5, 0.3, 2600, 0.5); };
put('piano', [45, 51, 57, 63, 69, 75, 81], piano);
put('bars', [57, 66, 75, 84], (f) => room(gen(2.6, (t) => (Math.sin(TAU * f * t) * Math.exp(-t * 1.25) + 0.2 * Math.sin(TAU * f * 3.99 * t) * Math.exp(-t * 6)) * (0.84 + 0.16 * Math.sin(TAU * 4.5 * t)) * Math.min(1, t / 0.004) * Math.min(1, (2.6 - t) / 0.4)), 1.5, 0.3, 3500, 0.4));
put('glint', [90], (f) => room(gen(1.8, (t) => (Math.sin(TAU * f * t) * Math.exp(-t * 2.2) + 0.12 * Math.sin(TAU * f * 2.76 * t) * Math.exp(-t * 7)) * Math.min(1, t / 0.006)), 1.8, 0.45, 5000, 0.6), 0.6);
put('drop', [76, 88], (f) => room(gen(0.8, (t) => Math.sin(TAU * f * (t + 0.0035 * (1 - Math.exp(-t / 0.012)))) * Math.exp(-t * 7) * Math.min(1, t / 0.002)), 1.2, 0.4, 4000, 0.6), 0.6);
put('bass', [34, 41], (f) => gen(2.6, (t) => (Math.sin(TAU * f * t) + 0.34 * Math.sin(TAU * 2 * f * t) * Math.exp(-t * 2.5) + 0.12 * Math.sin(TAU * 3 * f * t) * Math.exp(-t * 5)) * Math.min(1, t / 0.014) * Math.exp(-t * 0.75) * Math.min(1, (2.6 - t) / 0.3)));
/** Slow bows: some players a hair apart, whole swings only, so that the loop is one. */
const bows = (f, rich, air) => { const s = 3, y = buf(s), r = rng(Math.round(f)); for (const c of [-3, -1, 0, 2, 4]) for (let k = 1; k < 6; k++) { const q = Math.round((f * k) * s + c) / s, p = r() * TAU, g = rich ** (k - 1); if (q > 9000) break; for (let i = 0; i < y.length; i++) y[i] += g * Math.sin((TAU * q * i) / SR + p); } if (air) add(y, loop(s, (q) => band(pink(q, r), f * 3, 1.5)), 0, air); return y; };
put('pad', [57, 64, 71], (f) => bows(f, 0.3, 0.6), 0.7, true);
put('wide', [76, 84], (f) => bows(f, 0.22, 1.1), 0.7, true);
I.brush_0 = { x: [toPeak(shape(high(pink(0.4, rng(3)), 1800), (t) => Math.min(1, t / 0.03) * Math.exp(-t / 0.085)), 0.6), toPeak(shape(high(pink(0.25, rng(4)), 2600), (t) => Math.min(1, t / 0.012) * Math.exp(-t / 0.035)), 0.6)], loop: false };
export const INSTRUMENTS = I;

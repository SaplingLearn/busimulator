// The comic half: syllables out of which the game puts everybody's gibberish together (src/sound-funny.js), and noises without words that people,
// the player and the animals make. All out of the same buzz and hiss as the rest; nobody's voice, no language, nobody mocked.
import { add, band, brown, buf, ease, gate, gen, high, hit, low, mix, pink, rng, room, shape, struck, toPeak, tone, voice, white } from './dsp.mjs';

const E = {}; let seed = 77; const R = () => rng((seed = (seed * 7919 + 17) >>> 0));
const once = (name, k, make, peak = 0.8) => { E[name] = { x: Array.from({ length: k }, (_, i) => toPeak(make(R(), i), peak)), loop: false }; };
/** A held note of a voice: s seconds, Hz from a over b to c, vowels, how breathy. Nobody here is deep: what is written low is lifted by up to 8 half tones, what is
 *  high by less; no vibrato and hardly any breath, which made ghosts of them (owner, 30 December 2026: "creepy, make the pitch higher"). flat: at the pitch that is written; raw: a cat's. */
const lift = (f) => 1 + 0.58 * (1 - ease((f - 200) / 380));
const v = (s, [a, b, c = b], vowels, r, { breath = 0.08, on = 0.03, off = 0.08, wob = 0, hz = 5.5, raw = false, flat = false } = {}) => { const k = raw || flat ? 1 : lift((a + b + c) / 3); return shape(voice(s, (t) => { const u = t / s; return k * (u < 0.5 ? a + (b - a) * ease(u * 2) : b + (c - b) * ease(u * 2 - 1)) * (1 + wob * Math.sin(t * hz * 6.283)); }, vowels, r, raw ? breath : Math.min(breath, 0.16), raw ? 1 : 1.2), gate(s, on, off)); };
const puff = (s, f, r, a = 0.01, d = 0.08, q = 0.9) => shape(band(white(s, r), f, q), hit(a, d));

// ---- syllables: six mouths each, plain, through the nose, soft, under one's breath; short, each with a little rise and fall ----------------------------------------------------------------
const MOUTHS = ['ba', 'oe', 'ie', 'ou', 'ea', 'ro'].map((m) => m.replace('b', 'm')), HISS = [0, 3800, 0, 2300, 0, 3000];
const syllable = (r, i, make) => { const y = buf(0.17); if (HISS[i]) add(y, puff(0.05, HISS[i], r, 0.008, 0.014, 1.4), 0, 0.3); add(y, make(MOUTHS[i]), HISS[i] ? 0.022 : 0); return y; };
once('syl_plain', 6, (r, i) => syllable(r, i, (m) => v(0.125, [270, 318, 272], m, r, { on: 0.012, off: 0.045, flat: true })), 0.7);
once('syl_nose', 6, (r, i) => syllable(r, i, (m) => { const x = v(0.125, [276, 322, 280], `m${m[1]}`, r, { on: 0.012, off: 0.045, breath: 0.03, flat: true }); return mix(0.13, [x], [band(x, 1350, 3), 0, 1.2]); }), 0.7);
once('syl_air', 6, (r, i) => syllable(r, i, (m) => v(0.13, [266, 305, 262], m, r, { on: 0.022, off: 0.06, breath: 0.12, flat: true })), 0.65);
once('syl_whisper', 6, (r, i) => syllable(r, i, (m) => mix(0.12, [v(0.11, [290, 318, 285], m, r, { on: 0.02, off: 0.05, breath: 0.35, flat: true })], [shape(band(white(0.11, r), [1300, 2000, 2600, 1100, 2200, 1600][i], 2), gate(0.11, 0.02, 0.05)), 0, 0.35])), 0.5);

// ---- caught by surprise ----------------------------------------------------------------------------------------------------------------------------
once('oof', 3, (r, i) => mix(0.36, [v(0.2, [[230, 165, 120], [190, 150, 105], [290, 210, 150]][i], ['uo', 'ou', 'au'][i], r, { on: 0.008, off: 0.1, breath: 0.3 })], [puff(0.16, 1500, r, 0.01, 0.05), 0.12, 0.35]));
once('huff', 2, (r, i) => mix(0.62, [shape(band(pink(0.3, r), (t) => (i ? 1900 : 1600) - 700 * t, 0.9), (t) => Math.sin((t / 0.3) * Math.PI) ** 0.7), 0, 0.35], [v(0.2, [230, 250, 170], 'mm', r), 0.24, 1]), 0.55);
once('gasp', 2, (r, i) => mix(0.5, [shape(band(white(0.36, r), (t) => 900 + 3600 * t, 1.3), (t) => ease(t / 0.3) * (t < 0.32 ? 1 : Math.exp(-(t - 0.32) / 0.01)))], [v(0.3, [260, 420 + i * 90, 560], 'ae', r, { on: 0.1 }), 0.03, 0.55]), 0.6);
once('oooh', 2, (r, i) => { const y = buf(1.3); [[210, 0, 1], [262, 0.07, 0.8], [330, 0.13, 0.6]].forEach(([f, at, g]) => add(y, v(1.05, [f * 0.85, f * (i ? 1.5 : 1.25), f * 0.95], 'uou', r, { on: 0.12, off: 0.35 }), at, g)); return y; }, 0.7);
once('yelp', 2, (r, i) => v(0.3, [[420, 880, 520], [360, 700, 610]][i], 'aie', r, { on: 0.008, off: 0.1, breath: 0.25 }));
once('scream', 1, (r) => { const y = v(1.7, [620, 940, 640], 'aaeaa', r, { on: 0.03, off: 0.4, breath: 0.4 }); return shape(low(y, (t) => 7000 * Math.exp(-t * 0.8) + 900, 0.5), (t) => Math.exp(-t * 1.7)); }, 0.75);

// ---- bodies ---------------------------------------------------------------------------------------------------------------------------------------------
once('sneeze', 2, (r, i) => { const f = i ? 330 : 190, y = buf(1.25); add(y, shape(band(white(0.3, r), (t) => 1200 + 2600 * t, 1.2), (t) => ease(t / 0.26) * (t > 0.27 ? 0 : 1)), 0, 0.3); add(y, v(0.24, [f, f * 1.25, f * 1.5], 'aa', r, { breath: 0.8, on: 0.1 }), 0.05, 0.5); add(y, puff(0.4, 3300, r, 0.004, 0.09, 0.6), 0.52, 1.1); add(y, v(0.24, [f * 2, f * 1.3, f * 0.8], 'iu', r, { on: 0.006, breath: 0.6 }), 0.52, 0.8); return y; });
once('bless', 2, (r, i) => { const y = buf(0.8), n = i ? [294, 220] : [262, 330]; n.forEach((f, k) => add(y, v(0.26 + k * 0.1, [f, f, f * 0.94], k ? 'ue' : 'me', r, { on: 0.03, off: 0.12 }), k * 0.25)); return y; }, 0.6);
once('hiccup', 2, (r, i) => mix(0.24, [v(0.09, [250 + i * 90, 520 + i * 120, 640], 'iu', r, { on: 0.005, off: 0.015, breath: 0.5 })], [struck(0.04, [[320, 0.008, 1]]), 0.085, 0.5]), 0.7);
once('yawn', 3, (r, i) => { const f = [235, 330, 280][i], s = 1.05 + i * 0.12; return mix(s + 0.1, [v(s, [f * 1.1, f * 1.75, f * 0.6], 'eaaom', r, { breath: 0.9, on: 0.35, off: 0.4 })], [shape(band(pink(s, r), 1500, 0.7), (t) => Math.sin((t / s) * Math.PI)), 0, 0.05]); }, 0.6);
once('giggle', 2, (r, i) => { const y = buf(0.95); for (let k = 0, t = 0; k < 6; k++) { const f = (i ? 390 : 470) + (k % 2) * 60 - k * 14; add(y, v(0.085, [f, f * 1.1, f], 'ie', r, { on: 0.01, off: 0.03, breath: 0.5 }), t, 1 - k * 0.11); t += 0.115 + r() * 0.03; } return y; }, 0.6);
once('slurp', 2, (r, i) => { const s = 0.75 + i * 0.3; return mix(s + 0.35, [shape(gen(s, () => r() * 2 - 1).map((x, n) => x * (0.45 + 0.55 * Math.sign(Math.sin(n * 0.0074 + Math.sin(n * 0.0011) * 3)))), gate(s, 0.12, 0.04)).map((x) => x * 0.4)], [shape(band(white(s, r), (t) => 1500 + 1900 * (t / s), 3), gate(s, 0.1, 0.03)), 0, 1.6], [v(0.26, [170, 220, 150], 'aa', r, { breath: 0.8 }), s + 0.06, 0.5]); }, 0.5);
once('chew', 1, (r) => { const y = buf(1.7); for (let k = 0; k < 5; k++) { add(y, shape(low(white(0.14, r), 1500, 0.8), (t) => (Math.sin(t * 480) > 0 ? 1 : 0.2) * hit(0.012, 0.045)(t)), k * 0.32 + r() * 0.03, 1); add(y, shape(band(white(0.05, r), 2600, 2), hit(0.003, 0.012)), k * 0.32 + 0.13, 0.7); } return y; }, 0.4);
once('rumble', 2, (r, i) => { const s = 1.1 + i * 0.5, y = tone(s, (t) => 62 + 26 * Math.sin(t * (7 + i * 3)) + 40 * ease(t / s), [1, 0.8, 0.6, 0.4, 0.3]); return shape(low(mix(s, [y], [band(brown(s, r), 210, 2), 0, 2]), 520, 1), (t) => gate(s, 0.1, 0.3)(t) * (0.55 + 0.45 * Math.sin(t * 38 + 5 * Math.sin(t * 5)))); }, 0.6);
once('snore', 2, (r, i) => { const y = buf(2); add(y, shape(band(tone(0.95, (t) => 84 + 26 * t, [1, 0.9, 0.8, 0.8, 0.7, 0.6, 0.5, 0.4]), 700 + i * 160, 1.2), gate(0.95, 0.25, 0.12)), 0, 1); add(y, shape(band(white(0.95, r), 700, 1), gate(0.95, 0.25, 0.12)), 0, 0.25); add(y, shape(band(white(0.75, r), (t) => 2300 - 900 * t, 2.4), gate(0.75, 0.12, 0.4)), 1.15, 0.3); return y; }, 0.55);
once('snort', 1, (r) => mix(0.7, [shape(band(tone(0.22, (t) => 80 + 160 * t, [1, 1, 0.9, 0.8, 0.6]), 600, 1), gate(0.22, 0.02, 0.05))], [v(0.26, [170, 240, 190], 'mam', r), 0.3, 0.7]), 0.6);
once('sigh', 2, (r, i) => mix(0.9, [shape(band(white(0.2, r), (t) => 1400 + 1600 * t, 1), gate(0.2, 0.1, 0.05)), 0, 0.08], [v(0.6, [i ? 340 : 260, i ? 330 : 250, i ? 210 : 165], 'aeu', r, { on: 0.04, off: 0.28 }), 0.2]), 0.6);

// ---- in a good mood ------------------------------------------------------------------------------------------------------------------------------------------
const TUNES = [[0, 2, 4, 2, 5, 4, 0], [4, 0, 2, -3, 0, 2, 4]], hum = (r, k, f0, one) => { const y = buf(3); let t = 0; for (const [i, n] of TUNES[k].entries()) { const s = i % 3 === 2 ? 0.42 : 0.24, f = f0 * 2 ** ((n + (r() - 0.5) * 0.35) / 12); add(y, one(s, f, i), t); t += s + 0.03; } return y; }; // (out of tune by up to half a semitone)
once('hum_tune', 2, (r, i) => hum(r, i, i ? 392 : 311, (s, f) => v(s, [f * 0.97, f, f], 'mu', r, { on: 0.03, off: 0.06, flat: true })), 0.5);
once('whistle_tune', 2, (r, i) => hum(r, 1 - i, i ? 1180 : 1400, (s, f) => mix(s, [shape(tone(s, (t) => f * (1 + 0.003 * Math.sin(t * 34)) * (0.94 + 0.06 * ease(t / 0.05)), [1, 0.06]), gate(s, 0.03, 0.06))], [shape(band(white(s, r), f, 6), gate(s, 0.03, 0.06)), 0, 0.12])), 0.45);
once('yay', 1, (r) => { const y = buf(0.8); [420, 530].forEach((f, k) => add(y, v(0.6, [f, f * 1.45, f * 1.1], 'iea', r, { on: 0.03, off: 0.25, breath: 0.3 }), k * 0.05, 1 - k * 0.3)); return y; }, 0.6);
once('whoa', 2, (r, i) => v(0.65, [[210, 330, 150], [300, 430, 240]][i], 'uoa', r, { on: 0.03, off: 0.2 }));
once('bored', 1, (r) => v(0.6, [230, 240, 180], 'mem', r, { on: 0.08, off: 0.35 }), 0.5);

// ---- the player's own ------------------------------------------------------------------------------------------------------------------------------------------------
once('hup', 2, (r, i) => mix(0.24, [v(0.13, [180 + i * 40, 290 + i * 40, 240], 'ua', r, { on: 0.008, off: 0.03, breath: 0.4 })], [puff(0.06, 1700, r, 0.003, 0.015), 0.13, 0.3]), 0.7);
once('wheee', 2, (r, i) => v(1.5 + i * 0.3, [[380, 830, 640], [450, 760, 980]][i], 'uiii', r, { on: 0.08, off: 0.35, breath: 0.25 }), 0.65);
once('ow', 3, (r, i) => v(0.34, [[330, 420, 210], [270, 360, 170], [380, 470, 300]][i], 'aau', r, { on: 0.01, off: 0.12, breath: 0.2 }));
once('boing', 1, () => gen(1.15, (t) => Math.sin(6.283 * (150 * t + 14 * Math.sin(t * 58) * Math.exp(-t * 1.5)) + 40 * (1 - Math.exp(-t * 5))) * Math.exp(-t * 3.6) * Math.min(1, t / 0.004)), 0.8);

// ---- things and animals ---------------------------------------------------------------------------------------------------------------------------------------------------
const honk = (s, f, q = 1150) => shape(band(tone(s, (t) => f * (1 + 0.28 * Math.sin((t / s) * 2.7)), [0.5, 1, 0.9, 0.7, 0.5, 0.3]), q, 1.5), gate(s, 0.02, 0.06));
once('honk_band', 2, (r, i) => { const y = buf(1.7), n = i ? [[0, 330, 0.16], [0.2, 330, 0.16], [0.4, 440, 0.3], [0.8, 350, 0.16], [1, 440, 0.5]] : [[0, 440, 0.2], [0.26, 350, 0.12], [0.4, 350, 0.12], [0.54, 392, 0.2], [0.8, 350, 0.24], [1.15, 440, 0.4]]; for (const [t, f, s] of n) { add(y, honk(s, f), t); add(y, honk(s, f * 0.665, 800), t + 0.012, 0.6); } return y; }, 0.65);
once('coo_huff', 1, (r) => { const y = buf(1.1); for (const [t, s, f] of [[0, 0.2, 330], [0.26, 0.42, 390], [0.74, 0.2, 300]]) add(y, shape(band(tone(s, (q) => f * (1 + 0.1 * Math.sin((q / s) * 3.1) + 0.03 * Math.sin(q * 170)), [1, 0.25]), 450, 1), gate(s, 0.04, 0.07)), t); return y; }, 0.6);
once('cheeky', 1, (r) => { const y = buf(1.1); let t = 0; for (let k = 0; k < 9; k++) { add(y, shape(band(tone(0.05, (q) => 2100 + (k % 3) * 420 - 7000 * q, [1, 0.8, 0.6]), 2600, 1.2), hit(0.003, 0.015)), t, 1); t += k < 6 ? 0.075 : 0.16; } return y; }, 0.5);
once('gobble', 2, (r, i) => shape(band(tone(0.95, (t) => (620 - 260 * t) * (1 + 0.32 * Math.sign(Math.sin(t * (70 + i * 9)))), [0.6, 1, 0.8, 0.5]), 1250, 1), gate(0.95, 0.03, 0.2)), 0.65);
once('sad_horn', 1, () => { const s = 0.75; return shape(band(tone(s, (t) => 350 - 55 * ease(t / s) + 5 * Math.sin(t * 40), [1, 0.7, 0.6, 0.45, 0.3]), 900, 0.6), gate(s, 0.02, 0.25)); }, 0.6);
once('wrong_note', 1, () => { const y = buf(1.2); for (const f of [196, 207.7, 311]) add(y, gen(1.1, (t) => (Math.sin(6.283 * f * t) + 0.5 * Math.sin(12.57 * f * t) * Math.exp(-t * 4)) * Math.exp(-t * 4.5) * Math.min(1, t / 0.002)), f > 300 ? 0.02 : 0); return high(y, 120); }, 0.6);

// ---- the encounters' own (src/encounters/) ---------------------------------------------------------------------------------------------------------------------------------
// A meow: a small throat that opens (m, i, a, o) while the tone rises and falls; the third is the short "mrrp" of a cat that greets.
once('cat_meow', 3, (r, i) => (i === 2
  ? mix(0.34, [shape(v(0.28, [430, 560, 760], 'mie', r, { on: 0.02, off: 0.07, breath: 0.2, raw: true }), (t) => 0.62 + 0.38 * Math.sin(t * 176) * (t < 0.2 ? 1 : 0.2))])
  : mix(0.85, [high(v(0.72 + i * 0.1, [[560, 790, 470], [640, 720, 400]][i], ['mieaou', 'miaaou'][i], r, { on: 0.05, off: 0.22, wob: 0.012, hz: 6, breath: 0.16, raw: true }), 380), 0, 1])), 0.55);
// Purring: some 26 soft beats a second, out and in, the breath in a little brighter.
once('cat_purr', 1, (r) => { const s = 3.2, y = buf(s), n = brown(s, r), w = pink(s, r); let p = 0; const beat = gen(s, (t) => { const out = (t % 1.6) < 0.85; p += (out ? 25 : 28) / 32000; const q = p % 1; return Math.exp(-q * 5) * Math.min(1, q * 14) * (0.35 + 0.65 * Math.sin((((t % 1.6) - (out ? 0 : 0.85)) / (out ? 0.85 : 0.75)) * Math.PI)) * (out ? 1 : 0.75); }); add(y, shape(band(n, 170, 0.8), (t) => beat[Math.min(beat.length - 1, Math.round(t * 32000))]), 0, 3); add(y, shape(band(w, 620, 0.7), (t) => beat[Math.min(beat.length - 1, Math.round(t * 32000))]), 0, 0.5); return shape(y, gate(s, 0.25, 0.5)); }, 0.5);
// A hawk far up: one hoarse, falling whistle.
once('hawk_cry', 2, (r, i) => { const s = 1.5 + i * 0.3, f = (t) => (2350 - i * 150) * (0.72 + 0.28 * ease(t / 0.12)) * (1 - 0.34 * ease((t - 0.25) / (s - 0.3))) * (1 + 0.012 * Math.sin(t * 210)); return room(shape(mix(s, [tone(s, f, [1, 0.4, 0.22, 0.1])], [band(white(s, r), f, 5), 0, 0.9]), (t) => gate(s, 0.05, 0.5)(t) * (0.8 + 0.2 * Math.sin(t * 160 + r()))), 0.9, 0.35); }, 0.5);
// Somebody small in a bin: tins against sheet iron, paper, the lid that swings back.
once('bin_rattle', 3, (r, i) => { const y = buf(1.15); for (let k = 0, t = 0.02; k < 6 + i; k++) { const f = 700 + r() * 1500; add(y, struck(0.22, [[f, 0.025 + r() * 0.03, 0.6], [f * 2.31, 0.016, 0.4], [f * 3.9, 0.008, 0.2], [210 + r() * 60, 0.05, 0.7]], 0.0006), t, 0.35 + r() * 0.65); add(y, puff(0.09, 2600 + r() * 1800, r, 0.006, 0.02, 0.8), t + 0.02, 0.5); t += 0.06 + r() * 0.11; } add(y, struck(0.4, [[148, 0.09, 1], [317, 0.07, 0.6], [702, 0.04, 0.3]], 0.001), 0.82, 0.8); return y; }, 0.65);
export const FUNNY = E;

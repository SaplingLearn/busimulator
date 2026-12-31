// The cars' horns, two for each: pressed once, and twice in a row. Made out of nothing, no recording. HORN_SOUNDS[name](r) -> samples (SR of dsp.mjs)
//
// CHORDS: a few air chimes at once (owner, 31 December 2026: "perfect melodies like the snorvig clomper ... just make different variations of that"). Every
// chord is of whole-number ratios, so it stands still and does not grind. They differ in notes, in how the chimes come in, and some go on to a second chord.
// OLD: what small cars had a lifetime ago, for the large ones. FUNNY: the second one, for all.
import { TAU, rng, buf, white, pink, low, high, band, shape, add, mix, hit, gate, ease, tone, soft, wander, voice, struck, SR, gen } from './dsp.mjs';

export const HOLD = 6.5; // s that a held one lasts: the game ends it when the key is let go
const REED = [0.4, 0.7, 1, 1, 1, 0.95, 0.85, 0.75, 0.6, 0.5, 0.4, 0.3], SMALL = [0.55, 1, 0.95, 0.85, 0.7, 0.6, 0.45, 0.36, 0.28, 0.2], SOFT = [1, 0.75, 0.5, 0.32, 0.22, 0.14, 0.09, 0.05], BRIGHT = [0.5, 0.9, 1, 1, 1, 0.9, 0.85, 0.75, 0.65, 0.55, 0.45, 0.36, 0.28, 0.2];
/**
 * notes: ratios to `base`; in: s between one chime and the next; then: [s, ratios], the chord it goes on to; reed: how the chimes are built; air: breath.
 * A chime starts a little flat and breathy, and speaks a moment later: air has to reach it.
 */
function chimes({ base, notes, each = 0, then, reed = REED, air = 0.24, top = 4200, deep = 0, order, drive = reed === SOFT ? 0.24 : 0.5 }, r, s = HOLD) {
  const y = buf(s), at = (order ?? notes.map((_, i) => i));
  notes.forEach((q, i) => {
    const from = at[i] * each + r() * 0.018, slow = 0.05 + 0.05 * r(), a = r() * 6, b = 0.13 + 0.2 * r(), f0 = base * q, f1 = then ? base * then[1][i] : f0;
    const f = (t) => { const u = then ? ease((t + from - then[0] - i * 0.035) / 0.05) : 0; return (f0 + (f1 - f0) * u) * (1 - 0.035 * Math.exp(-t / slow)) * (1 + 0.0011 * Math.sin(TAU * b * t + a)); };
    const x = low(tone(s - from, f, reed), top, 0.6); add(y, shape(x, (t) => Math.min(1, t / (0.03 + slow * 0.6)) ** 1.4 * (0.94 + 0.06 * Math.sin(TAU * b * 1.7 * t + a))), from, [1, 0.92, 0.86, 0.78, 0.62, 0.5][i] ?? 0.5);
  });
  if (deep) add(y, shape(low(tone(s, base / 2, reed), 1500, 0.6), (t) => Math.min(1, t / 0.12)), 0, deep);
  add(y, shape(band(pink(s, r), 1300, 0.5), (t) => (0.6 + 1.6 * Math.exp(-t / 0.05)) * Math.min(1, t / 0.008)), 0, air); return shape(soft(y, drive), gate(s, 0.004, 0.25));
}
const C = (o) => (r) => chimes(o, r);
export const CHORDS = {
  // the Clomper's own is horn_train (tools/sound/effects.mjs), as it is
  sixth: C({ base: 311, notes: [1, 5 / 4, 3 / 2, 5 / 3, 2] }),                                                         // open and glad
  little: C({ base: 466, notes: [1, 5 / 4, 3 / 2, 2], reed: SMALL, top: 5200, air: 0.18 }),                              // the same train, a toy's size
  fourth: C({ base: 262, notes: [1, 4 / 3, 5 / 3, 2], then: [0.42, [1, 5 / 4, 3 / 2, 2]] }),                             // amen
  resolve: C({ base: 247, notes: [1, 4 / 3, 3 / 2, 2, 8 / 3], then: [0.5, [1, 5 / 4, 3 / 2, 2, 5 / 2]] }),               // leans, then comes to rest
  climb: C({ base: 277, notes: [1, 5 / 4, 3 / 2, 2, 5 / 2], each: 0.085, top: 4800 }),                                   // up the chord, and it stays
  triumph: C({ base: 294, notes: [1, 5 / 4, 3 / 2, 2], then: [0.3, [4 / 3, 5 / 3, 2, 8 / 3]], reed: BRIGHT, top: 5600 }), // and on to the next floor
  lydian: C({ base: 220, notes: [1, 3 / 2, 15 / 8, 9 / 4, 5 / 2], reed: SOFT, deep: 0.3 }),                              // wide, a little far away
  lullaby: C({ base: 330, notes: [1, 6 / 5, 3 / 2, 9 / 5], each: 0.12, order: [0, 2, 1, 3], reed: SOFT, air: 0.14 }),
  north: C({ base: 196, notes: [1, 3 / 2, 2, 9 / 4, 3], deep: 0.35 }),                                                    // open fifths: a ferry in the snow
  dream: C({ base: 349, notes: [1, 5 / 4, 3 / 2, 15 / 8, 9 / 4], reed: SOFT, each: 0.05, air: 0.12 }),
  stars: C({ base: 392, notes: [1, 5 / 4, 3 / 2, 15 / 8, 5 / 2], each: 0.07, order: [4, 2, 3, 1, 0], reed: SOFT, top: 5200, air: 0.1 }), // down out of the sky
  twinkle: C({ base: 440, notes: [1, 9 / 8, 3 / 2, 2, 9 / 4], each: 0.06, order: [0, 2, 1, 4, 3], reed: SOFT, then: [0.62, [1, 5 / 4, 3 / 2, 2, 5 / 2]], top: 5200, air: 0.1 }),
  market: C({ base: 330, notes: [1, 5 / 4, 3 / 2, 5 / 3], then: [0.36, [9 / 8, 27 / 20, 5 / 3, 9 / 4]], reed: SMALL }),
};

// ---- old ones -----------------------------------------------------------------------------------------------------------------------------------------------
/** A membrane that a toothed wheel strikes, wound up and let go: ah-OO-gah. A tin horn round it. */
function klaxon(r, { lowest = 95, most = 410, s = 1.35, tin = 1, up = 0.3, dip = 0 }) {
  const f = (t) => { const u = t / s; return lowest + (most - lowest) * ease(u / up) * (1 - 0.72 * ease((u - 0.62) / 0.38)) * (1 - dip * Math.exp(-(((u - 0.3) / 0.05) ** 2))) + 5 * Math.sin(t * 60); }; let p = 0;
  const x = gen(s, (t) => { p += f(t) / SR; const q = p % 1; return Math.exp(-q * 7) - 0.14 + (r() - 0.5) * 0.12; }); // the tooth snaps past the pin
  return shape(soft(mix(s, [band(x, 620 * tin, 2.2), 0, 1.2], [band(x, 1180 * tin, 3), 0, 1], [band(x, 2350 * tin, 2.5), 0, 0.6], [low(x, 420), 0, 0.35]), 1.6), (t) => gate(s, 0.03, 0.22)(t) * (0.45 + 0.55 * ease(t / (s * up))));
}
/** One electric horn on six volts: a disc that rattles against its magnet. */
const disc = (s, f, r, { nose = 1450, sag = 0.012, rasp = 1.5 } = {}) => { const x = tone(s, (t) => f * (1 + 0.03 * Math.exp(-t / 0.02) - sag * ease(t / 2)) * (1 + 0.0015 * Math.sin(t * 31)), [0.7, 1, 0.8, 0.95, 0.7, 0.8, 0.55, 0.6, 0.4, 0.4, 0.3, 0.25]); return mix(s, [band(soft(x, rasp), nose, 1.1), 0, 1], [band(x, nose * 2.1, 2), 0, 0.45], [low(x, 700), 0, 0.3], [shape(band(white(s, r), nose * 1.6, 1), (t) => Math.max(0, Math.sin(TAU * f * t))), 0, 0.08]); };
/** A rubber ball on a brass trumpet: a reed that is blown on and sucked back. */
function bulb(r, f0, s = 0.26) { const f = (t) => f0 * (0.9 + 0.14 * Math.sin(Math.min(1, t / 0.13) * 1.9) - 0.12 * ease((t - s * 0.6) / (s * 0.4))), x = tone(s, f, [0.8, 1, 0.95, 0.8, 0.75, 0.55, 0.45, 0.3, 0.22, 0.15]); return mix(s + 0.14, [shape(soft(mix(s, [band(x, f0 * 2.6, 1.1)], [band(x, f0 * 5.2, 2), 0, 0.5], [low(x, f0 * 1.6), 0, 0.5]), 1.8), (t) => gate(s, 0.014, 0.05)(t) * (1 - 0.3 * t / s))], [shape(band(white(0.13, r), (t) => 700 + 3000 * t, 1.6), gate(0.13, 0.03, 0.07)), s - 0.01, 0.12]); }
const twice = (a, b, at) => mix(at + b.length / SR + 0.02, [a], [b, at]);
export const OLD = {
  ooga: (r) => klaxon(r, {}), oogashort: (r) => klaxon(r, { s: 0.85, lowest: 140, most: 520, tin: 1.12, up: 0.24 }), oogadeep: (r) => klaxon(r, { s: 1.7, lowest: 70, most: 300, tin: 0.82, up: 0.34 }),
  bulb: (r) => twice(bulb(r, 311), bulb(r, 294, 0.3), 0.34), bulblow: (r) => twice(bulb(r, 220, 0.3), bulb(r, 208, 0.42), 0.4), bulbtwo: (r) => mix(1.15, [bulb(r, 262)], [bulb(r, 349, 0.22), 0.3], [bulb(r, 262, 0.4), 0.56]),
  meep: (r) => shape(disc(HOLD, 405, r), gate(HOLD, 0.006, 0.1)),
  pair: (r) => shape(mix(HOLD, [disc(HOLD, 330, r)], [disc(HOLD, 412.5, r, { nose: 1700 }), 0.004, 0.9]), gate(HOLD, 0.006, 0.1)),
  pairold: (r) => shape(mix(HOLD, [disc(HOLD, 277, r, { nose: 1200, rasp: 2.4 })], [disc(HOLD, 332.4, r, { nose: 1500, rasp: 2.4 }), 0.03, 0.8]), gate(HOLD, 0.01, 0.1)),
  parp: (r) => { const s = 0.7, f = (t) => 185 * (1 + 0.05 * ease(t / 0.1) - 0.09 * ease((t - 0.45) / 0.25)) * (1 + 0.006 * Math.sin(t * 44)), x = tone(s, f, [0.6, 0.9, 1, 1, 0.9, 0.8, 0.7, 0.55, 0.45, 0.35, 0.28, 0.2]); return shape(soft(mix(s, [band(x, 640, 0.9)], [band(x, 1350, 1.5), 0, 0.7], [band(pink(s, r), 900, 0.7), 0, 0.12]), 1.4), gate(s, 0.02, 0.12)); },
  tired: (r) => { const s = 2.1, dying = (t) => 1 - 0.34 * ease((t - 0.45) / 1.4), f = (t) => 349 * dying(t), x = tone(s, f, [0.7, 1, 0.8, 0.95, 0.7, 0.7, 0.5, 0.45, 0.3]), y = tone(s, (t) => f(t) * 1.25, [0.7, 1, 0.8, 0.8, 0.6, 0.5, 0.4]); return shape(mix(s, [band(soft(x, 1.6), (t) => 1500 * dying(t), 1), 0, 1], [band(soft(y, 1.6), (t) => 1800 * dying(t), 1), 0, 0.7]), (t) => gate(s, 0.008, 0.5)(t) * (1 - 0.25 * ease((t - 0.4) / 1) * (0.5 + 0.5 * Math.sin(t * (50 - 14 * t))))); },
};

// ---- the second one ----------------------------------------------------------------------------------------------------------------------------------------
const quack = (r, s, f0) => { const f = (t) => f0 * (1.14 - 0.34 * ease(t / s)) * (1 + 0.035 * Math.sin(t * 190)), x = tone(s, f, [0.4, 0.6, 1, 1, 0.95, 0.85, 0.8, 0.7, 0.6, 0.5, 0.45, 0.4, 0.3, 0.25]); return shape(soft(mix(s, [band(x, (t) => 1150 + 420 * Math.sin((t / s) * 3.1), 3.6)], [band(x, 2500, 4.5), 0, 0.7], [band(white(s, r), 1500, 1.5), 0, 0.06]), 1.8), (t) => gate(s, 0.006, 0.05)(t) * (1 - 0.35 * t / s)); };
const slide = (s, f, parts, r, breath = 0.08) => mix(s, [tone(s, (t) => f(t) * (1 + 0.009 * Math.sin(t * 36) * ease(t / 0.3)), parts)], [band(white(s, r), (t) => f(t) * 1.02, 9), 0, breath * 4]);
const spring = (s, f0, r) => { let p = 0; return gen(s, (t) => { const f = f0 * (1 + 0.55 * Math.sin(TAU * (13 - 4 * t) * t) * Math.exp(-t * 2.4)) * (1 + 0.5 * ease(t / s)); p += f / SR; return (Math.sin(TAU * p) + 0.5 * Math.sin(TAU * 2.76 * p) + 0.24 * Math.sin(TAU * 5.4 * p)) * Math.exp(-t * 3.2) * Math.min(1, t / 0.002) + (r() - 0.5) * 0.3 * Math.exp(-t * 90); }); };
/** An animal's: the voice of a throat that is long or short (size), with a flutter. */
const beast = (s, f, vowels, r, { size = 1, flutter = 0, rate = 7, breath = 0.1, a = 0.03, z = 0.15 }) => shape(voice(s, f, vowels, r, breath, size), (t) => gate(s, a, z)(t) * (1 - flutter * (0.5 + 0.5 * Math.sin(TAU * rate * t + 1.1 * Math.sin(t * 5)))));
export const FUNNY = {
  duck: (r) => mix(1.02, [quack(r, 0.2, 262)], [quack(r, 0.16, 278), 0.27, 0.85], [quack(r, 0.13, 270), 0.47, 0.7], [quack(r, 0.12, 255), 0.62, 0.55], [quack(r, 0.12, 240), 0.76, 0.4]),
  goose: (r) => { const honk = (s, f0) => { const cut = s * 0.38, f = (t) => f0 * (t < cut ? 1 + 0.1 * (t / cut) : 1.6 - 0.3 * ((t - cut) / (s - cut))) * (1 + 0.02 * Math.sin(t * 150)); return shape(soft(mix(s, [band(tone(s, f, [0.6, 1, 0.95, 0.85, 0.7, 0.55, 0.4, 0.3]), 1300, 1.3)], [band(tone(s, f, [0, 0.5, 0.8, 1, 0.8, 0.6]), 2600, 2), 0, 0.5]), 1.5), gate(s, 0.012, 0.08)); }; return mix(1.0, [honk(0.3, 392)], [honk(0.4, 415), 0.46]); },
  squeak: (r) => { const press = (s, a, b) => mix(s, [shape(slide(s, (t) => a + (b - a) * ease(t / s), [1, 0.35, 0.2, 0.08], r, 0.05), gate(s, 0.012, 0.04))]); return mix(0.95, [press(0.15, 1250, 2250)], [press(0.13, 2050, 1150), 0.19, 0.55], [press(0.13, 1350, 2450), 0.42], [press(0.2, 2300, 950), 0.6, 0.6]); },
  trombone: () => { const y = buf(2.5); for (const [at, f, s] of [[0, 311.1, 0.36], [0.42, 293.7, 0.36], [0.84, 277.2, 0.36], [1.26, 261.6, 1.2]]) { const last = s > 1, x = tone(s, (t) => f * (1 - 0.025 * Math.exp(-t / 0.025)) * (last ? 1 - 0.1 * ease((t - 0.55) / 0.6) + 0.014 * Math.sin(t * 33) * ease(t / 0.3) : 1), [0.8, 1, 0.95, 0.8, 0.66, 0.52, 0.4, 0.3, 0.22, 0.15]); add(y, shape(low(x, (t) => 380 + 1900 * (last ? 0.35 + 0.65 * Math.sin(t * 16.5) ** 2 : Math.sin((t / s) * Math.PI) ** 0.8), 2), gate(s, 0.025, last ? 0.35 : 0.06)), at); } return y; }, // wah, wah, wah, waaah
  kazoo: (r) => { const T = [[0, 0.16], [0, 0.16], [7, 0.3], [5, 0.16], [4, 0.16], [2, 0.16], [12, 0.62]], y = buf(1.95); let at = 0; for (const [n, s] of T) { const f0 = 262 * 2 ** (n / 12), x = tone(s, (t) => f0 * (1 - 0.05 * Math.exp(-t / 0.03)) * (1 + 0.012 * Math.sin(t * 38)), [0.6, 0.8, 1, 0.8, 0.9, 0.7, 0.75, 0.6, 0.55, 0.45, 0.4, 0.3, 0.3, 0.2]), h = soft(x, 2.4); add(y, shape(mix(s, [band(h, 950, 0.8), 0, 0.8], [band(h, 2600, 1.6), 0, 0.7], [shape(band(white(s, r), 3400, 1), (t) => Math.max(0, Math.sin(TAU * f0 * t))), 0, 0.12]), gate(s, 0.015, 0.03)), at); at += s + 0.02; } return y; }, // a little tune of our own
  fanfare: (r) => { const y = buf(1.95), brass = [0.7, 1, 0.95, 0.85, 0.7, 0.55, 0.45, 0.35, 0.25, 0.18]; for (const [at, f, s, g] of [[0, 392, 0.1, 0.8], [0.13, 392, 0.1, 0.8], [0.26, 392, 0.1, 0.85], [0.4, 523.3, 0.3, 1], [0.74, 659.3, 0.3, 1]]) for (const k of [1, 0.75]) add(y, shape(low(tone(s, (t) => f * k * (1 - 0.04 * Math.exp(-t / 0.018)), brass), (t) => 1400 + 2600 * ease(t / 0.05), 0.8), gate(s, 0.012, 0.04)), at, g * (k < 1 ? 0.5 : 0.9)); add(y, shape(soft(band(tone(0.75, (t) => 784 * (1 - 0.62 * ease((t - 0.08) / 0.5)) * (1 + 0.05 * Math.sin(t * 95) * ease(t / 0.2) + 0.02 * (r() - 0.5)), brass), (t) => 1500 - 900 * ease(t / 0.6), 0.7), 2), gate(0.75, 0.02, 0.25)), 1.1, 1.1); return y; },
  jelly: () => shape(tone(1.3, (t) => 420 * (1 + 0.32 * Math.sin(TAU * (7.5 - 2.2 * t) * t) * Math.exp(-t * 1.1)) * (1 + 0.25 * ease(t / 1.3)), [1, 0.5, 0.34, 0.14, 0.08]), gate(1.3, 0.01, 0.4)),
  boing: (r) => mix(1.4, [spring(1.35, 150, r)], [band(spring(1.35, 150, r), 900, 1.2), 0, 0.8]),
  whistle: (r) => shape(slide(1.25, (t) => (t < 0.55 ? 700 + 1500 * ease(t / 0.5) : 2200 - 1750 * ease((t - 0.62) / 0.6)), [1, 0.12, 0.2], r, 0.1), gate(1.25, 0.03, 0.08)), // up, and down again
  theremin: (r) => { const N = [0, 7, 12, 11, 7, 8, 7], s = 2.3, step = s / N.length, f = (t) => { const u = t / step, i = Math.min(N.length - 1, Math.floor(u)), b = N[Math.min(N.length - 1, i + 1)]; return 330 * 2 ** ((N[i] + (b - N[i]) * ease((u - i - 0.45) / 0.55)) / 12) * (1 + 0.013 * Math.sin(t * 37)); }; return shape(mix(s, [tone(s, f, [1, 0.35, 0.16, 0.08, 0.04])], [band(white(s, r), 2400, 1), 0, 0.01]), gate(s, 0.12, 0.3)); }, // a saucer looks for a place to park
  cough: (r) => { const y = buf(1.7), hack = (s, g) => shape(mix(s, [band(white(s, r), 900, 1), 0, 0.9], [tone(s, (t) => 150 * (1 - 0.3 * t / s), [1, 0.8, 0.7, 0.5, 0.3]), 0, 0.5]), hit(0.006, s * 0.3)); add(y, hack(0.16), 0); add(y, hack(0.14), 0.24, 0.9); add(y, hack(0.13), 0.42, 0.7); add(y, shape(disc(0.62, 380, r, { sag: 0.3 }), (t) => gate(0.62, 0.03, 0.4)(t) * (0.6 + 0.4 * Math.sign(Math.sin(t * 70)))), 0.8, 0.9); return y; }, // it clears its throat first
  sheep: (r) => beast(1.0, (t) => 320 * (1 - 0.12 * t) * (1 + 0.05 * Math.sin(TAU * 8.5 * t)), 'eaae', r, { size: 1.15, flutter: 0.75, rate: 8.5, z: 0.2 }),
  cow: (r) => beast(1.7, (t) => 128 * (1 + 0.3 * Math.sin(Math.min(1, t / 1.25) * 2.6) - 0.2 * ease((t - 1.1) / 0.6)), 'muuoo', r, { size: 0.86, breath: 0.08, a: 0.12, z: 0.45 }),
  chicken: (r) => { const y = buf(1.5), buk = (s, f) => beast(s, (t) => f * (1.15 - 0.3 * t / s), 'oa', r, { size: 1.7, a: 0.008, z: 0.04 }); for (const [at, s, f] of [[0, 0.09, 480], [0.19, 0.09, 500], [0.36, 0.08, 470], [0.52, 0.08, 510]]) add(y, buk(s, f), at, 0.7); add(y, beast(0.62, (t) => 560 + 520 * Math.sin(Math.min(1, t / 0.5) * 2.5), 'aaea', r, { size: 1.65, a: 0.02, z: 0.2 }), 0.72, 1.1); return y; }, // buk buk buk ba-GAWK
  elephant: (r) => { const s = 1.4, f = (t) => 300 + 420 * ease(t / 0.35) - 260 * ease((t - 0.9) / 0.5), x = tone(s, (t) => f(t) * (1 + 0.06 * Math.sin(t * 170)), [0.6, 1, 0.95, 0.9, 0.8, 0.65, 0.5, 0.4, 0.3]); return shape(soft(mix(s, [band(x, 1400, 0.9)], [band(x, 2900, 1.6), 0, 0.5], [band(white(s, r), 1900, 1), 0, 0.14]), 1.8), (t) => gate(s, 0.06, 0.4)(t)); },
  baby: (r) => mix(1.5, [beast(0.42, (t) => 430 + 190 * Math.sin((t / 0.42) * 2.6), 'ea', r, { size: 1.75, z: 0.08 })], [beast(0.5, (t) => 640 - 220 * ease(t / 0.45), 'ie', r, { size: 1.75, z: 0.12 }), 0.42], [shape(tone(0.2, (t) => 700 + 1500 * ease(t / 0.18), [1, 0.2]), gate(0.2, 0.01, 0.03)), 1.1, 0.5]), // it giggles, and hiccups
  yodel: (r) => { const y = buf(2.0); for (const [at, s, n, v] of [[0, 0.22, 0, 'oo'], [0.22, 0.2, 9, 'ee'], [0.42, 0.2, 4, 'oo'], [0.62, 0.22, 12, 'ii'], [0.86, 0.2, 7, 'oo'], [1.08, 0.8, 16, 'uu']]) add(y, beast(s + 0.04, (t) => 247 * 2 ** (n / 12) * (1 + 0.012 * Math.sin(t * 34)), v, r, { size: 1.15, a: 0.012, z: s > 0.5 ? 0.35 : 0.03 }), at); return y; },
  yawn: (r) => beast(1.9, (t) => 190 + 170 * Math.sin(Math.min(1, t / 0.7) * 1.7) - 190 * ease((t - 0.7) / 1.1), 'eaaou', r, { size: 1.1, breath: 0.3, a: 0.2, z: 0.5 }),
};
export const HORN_SOUNDS = { ...CHORDS, ...OLD, ...FUNNY };
/** Those that go on for as long as the key is held; the others end by themselves and come again. */
export const HELD = new Set([...Object.keys(CHORDS), 'meep', 'pair', 'pairold', 'train']);
void high; void struck; void wander;

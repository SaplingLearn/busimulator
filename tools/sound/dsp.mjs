// Small tools for making sounds out of nothing: noise, filters, struck things, voices without words, a room. Pure, no files.
export const SR = 32000, TAU = Math.PI * 2;
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const buf = (s) => new Float32Array(Math.round(s * SR));
/** n seconds of f(t, i). */
export function gen(s, f) { const b = buf(s); for (let i = 0; i < b.length; i++) b[i] = f(i / SR, i); return b; }
export const white = (s, r) => gen(s, () => r() * 2 - 1);
export function pink(s, r) { let a = 0, b = 0, c = 0; return gen(s, () => { const w = r() * 2 - 1; a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; c = 0.57 * c + w * 1.0526913; return (a + b + c + w * 0.1848) * 0.25; }); }
export function brown(s, r) { let a = 0; return gen(s, () => { a = a * 0.995 + (r() * 2 - 1) * 0.08; return a; }); }
/** State variable filter; f a number or f(t); mode low, band, high. */
export function filt(x, mode, f, q = 0.7) {
  const y = new Float32Array(x.length), fn = typeof f === 'function'; let a = 0, b = 0, g = 0, k = 1 / q;
  for (let i = 0; i < x.length; i++) {
    if (!i || (fn && !(i & 15))) g = Math.tan(Math.PI * Math.min(0.46, Math.max(10, fn ? f(i / SR) : f) / SR));
    const h = 1 / (1 + g * (g + k)), v3 = x[i] - b, v1 = h * (a + g * v3), v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b;
    y[i] = mode === 'low' ? v2 : mode === 'band' ? v1 * k : x[i] - k * v1 - v2;
  }
  return y;
}
export const low = (x, f, q) => filt(x, 'low', f, q), high = (x, f, q) => filt(x, 'high', f, q), band = (x, f, q = 1) => filt(x, 'band', f, q);
export function shape(x, f) { const y = new Float32Array(x.length); for (let i = 0; i < x.length; i++) y[i] = x[i] * f(i / SR); return y; }
export function add(d, x, at = 0, g = 1) { const o = Math.round(at * SR); for (let i = Math.max(0, -o); i < x.length && i + o < d.length; i++) d[i + o] += x[i] * g; return d; }
export const mix = (s, ...parts) => { const d = buf(s); for (const [x, at = 0, g = 1] of parts) add(d, x, at, g); return d; };
/** Quick attack a, then falling to 1/e in d seconds. */
export const hit = (a, d) => (t) => (t < a ? t / a : Math.exp(-(t - a) / d));
/** Up in a, down in r at the end of s. */
export const gate = (s, a, r) => (t) => Math.max(0, Math.min(1, t / a, (s - t) / r));
export const ease = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
/** Something struck: [[Hz, seconds to 1/e, how loud] ...]. */
export function struck(s, modes, a = 0.0008) { return gen(s, (t) => { let v = 0; for (const [f, d, g] of modes) v += g * Math.sin(TAU * f * t) * Math.exp(-t / d); return v * Math.min(1, t / a); }); }
export const tone = (s, f, partials = [1]) => { let p = 0; const fn = typeof f === 'function'; return gen(s, (t) => { p += (fn ? f(t) : f) / SR; let v = 0; for (let k = 0; k < partials.length; k++) if (partials[k]) v += partials[k] * Math.sin(TAU * p * (k + 1)); return v; }); };
export function peakOf(x) { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); return m; }
export function rmsOf(x) { let m = 0; for (const v of x) m += v * v; return Math.sqrt(m / x.length); }
export const scale = (x, g) => shape(x, () => g);
export const toPeak = (x, p) => scale(x, p / (peakOf(x) || 1));
/** make(seconds) -> a stretch of something that goes on; back comes one that joins its own beginning, s long. */
export function loop(s, make, over = 0.35) {
  const n = Math.round(s * SR), m = Math.round(over * SR), x = make(s + over), y = x.slice(0, n);
  for (let i = 0; i < m; i++) { const u = i / m, a = Math.sin(u * Math.PI / 2), b = Math.cos(u * Math.PI / 2); y[i] = x[i] * a + x[n + i] * b; }
  return y;
}
/** One after another in a ring: a sound that reaches over the end goes on at the beginning. put(at, x, gain). */
export function ring(s, fill) { const d = buf(s), n = d.length; fill((at, x, g = 1) => { const o = Math.round(at * SR); for (let i = 0; i < x.length; i++) d[(((o + i) % n) + n) % n] += x[i] * g; }); return d; }
/** A small room: two sums of echoes that die away in rt seconds. */
export function room(x, rt = 0.4, wet = 0.25, damp = 3500, tail = rt) {
  const y = new Float32Array(x.length + Math.round(tail * SR)); y.set(x); const inp = y.slice(), sum = new Float32Array(y.length);
  for (const d of [0.0137, 0.0191, 0.0233, 0.0297, 0.0361, 0.0419]) { const n = Math.round(d * SR), g = 10 ** ((-3 * d) / rt), k = Math.exp((-TAU * damp) / SR), l = new Float32Array(n); let p = 0, f = 0; for (let i = 0; i < y.length; i++) { const o = l[p]; f = o * (1 - k) + f * k; l[p] = inp[i] + f * g; sum[i] += o; p = (p + 1) % n; } }
  for (let i = 0; i < y.length; i++) y[i] = inp[i] * (1 - wet * 0.5) + sum[i] * wet * 0.4; return y;
}
export const soft = (x, d = 1) => { const y = new Float32Array(x.length); for (let i = 0; i < x.length; i++) y[i] = Math.tanh(x[i] * d) / Math.tanh(d); return y; };

/** A line that wanders between lo and hi and never comes back to a beat: for what moves in a noise. */
export function wander(s, r, lo, hi, quick = 1.2) { const at = [0], v = [r()]; while (at[at.length - 1] < s + 1) { at.push(at[at.length - 1] + quick * (0.4 + 1.5 * r())); v.push(r()); } let i = 0; return (t) => { if (t < at[i]) i = 0; while (t > at[i + 1]) i++; const u = ease((t - at[i]) / (at[i + 1] - at[i])); return lo + (hi - lo) * (v[i] + (v[i + 1] - v[i]) * u); }; }

// ---- voices without words: a buzz through the shape of a mouth. No recording, no language, nobody's voice.
const VOWEL = { a: [760, 1240, 2550], e: [520, 1780, 2500], i: [320, 2150, 2900], o: [480, 880, 2450], u: [350, 760, 2350], m: [260, 1050, 2200], r: [430, 1250, 1650] };
/** size: how small the head is: its formants lie that much higher (1: a grown man; everybody in the game is 1.2, and talks high: src/sound-funny.js). */
export function voice(s, f0, vowels, r, breath = 0.12, size = 1.2) {
  let p = 0, j = 0; const at = (t) => { const u = (t / s) * (vowels.length - 1), i = Math.min(vowels.length - 2, Math.floor(u)); return [VOWEL[vowels[i]], VOWEL[vowels[i + 1]] ?? VOWEL[vowels[i]], ease(u - i)]; };
  if (vowels.length < 2) vowels = [vowels[0], vowels[0]];
  const src = gen(s, (t) => { j = j * 0.995 + (r() - 0.5) * 0.004; p += (f0(t) * (1 + j)) / SR; const q = p % 1; return (q < 0.6 ? 3 * (q / 0.6) ** 2 - 2 * (q / 0.6) ** 3 : 1 - ease((q - 0.6) / 0.16)) - 0.45 + (r() - 0.5) * breath; }), d = high(src, 90), out = buf(s); if (size > 1) add(d, high(src, 900), 0, 1.6); // (bright, as a small mouth is: without this the high ones hum like through a wall)
  (size > 1 ? [0.8, 1, 0.6] : [1, 0.55, 0.22]).forEach((g, k) => add(out, band(d, (t) => { const [a, b, u] = at(t); return (a[k] + (b[k] - a[k]) * u) * size; }, [5, 8, 9][k]), 0, g));
  return out;
}
/** Talk one cannot understand: syllables, some with a hiss before them, the tune of a sentence. */
export function babble(s, base, r, ask = false) {
  const d = buf(s + 0.3), V = 'aeiouer', C = [0, 0, 1, 2]; let t = 0.02;
  while (t < s - 0.1) {
    const l = 0.09 + r() * 0.13, u = t / s, f = base * (1.12 - 0.2 * u + (ask ? 0.34 * ease((u - 0.7) / 0.3) : 0) + (r() - 0.5) * 0.14), c = C[Math.floor(r() * 4)], v = V[Math.floor(r() * 7)] + V[Math.floor(r() * 7)], g = 0.6 + r() * 0.4;
    if (c) add(d, shape(band(white(0.07, r), c === 1 ? 3800 : 2200, 1.4), hit(0.012, 0.02)), t - 0.03, 0.22);
    add(d, shape(voice(l + 0.05, (q) => f * (1 + 0.05 * Math.sin((q / l) * 3)), v, r), gate(l + 0.05, 0.022, 0.05)), t, g);
    t += l + (r() < 0.16 ? 0.09 + r() * 0.12 : 0.012);
  }
  return d;
}

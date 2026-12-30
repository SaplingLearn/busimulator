// The music of the campus: what is played in which bar. Pure: no Web Audio, no DOM. Written for this game, note by note.
//
// It never stops. One tempo and one family of keys (F major, D minor), bars of BAR seconds, eight bars to a section. Every section can
// follow every other. What one hears of it are LAYERS, and the hour, the wet, the mist, the wind and flying only move how loud each
// layer is (levels()), over some seconds: nothing is ever cut. src/sound-music.js plays it, tools/make_sounds.mjs makes the
// instruments, dev/sounds.html lets one hear every state.
//
//   levels(world, out)      world { hours, wet, mist, gust, air: 0 on the ground .. 1 high and fast, inside: 0..1 } -> out[layer] 0..1, out.dull Hz
//   barOf(n, world, put)    put(layer, midi, at beats, long beats, how hard 0..1) for each note of bar n; the same n and part of the day: the same notes
export const BPM = 72, BEAT = 60 / BPM, BAR = 4 * BEAT, SECTION = 8;
export const LAYERS = ['pad', 'keys', 'bass', 'brush', 'tune', 'bars', 'drops', 'high', 'wide'];
/** pad: slow bows; keys: a felt piano; tune: the same, the melody; bars: struck metal; drops: single high notes, after rain; high: glints; wide: only in the air. */
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const midi = (s) => { const m = /^([A-G])([b#]?)(\d)$/.exec(s); return NOTE[m[1]] + (m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0) + (+m[3] + 1) * 12; };
/** 'C5:1 -:.5 D5:.5 | ...' -> per bar [[beat, midi, beats] ...] */
const tune = (s, up = 0) => s.split('|').map((bar) => { let b = 0; const out = []; for (const w of bar.trim().split(/\s+/)) { const [n, l = '1'] = w.split(':'); if (n !== '-' && n) out.push([b, midi(n) + up, +l]); b += +l; } return out; });
const chords = Object.fromEntries(Object.entries({ // the bass, then the hand
  F: 'F2 A3 C4 E4 G4', Am: 'A2 G3 C4 E4 B4', Bb: 'Bb1 A3 C4 D4 F4', C: 'C2 Bb3 D4 F4 G4', Dm: 'D2 A3 C4 E4 F4', Gm: 'G1 Bb3 D4 F4 A4', Eb: 'Eb2 Bb3 D4 F4 G4', FA: 'A1 A3 C4 F4 G4', Dbm: 'Db2 Ab3 C4 F4 Eb4', C6: 'C2 G3 D4 E4 A4', G: 'G1 B3 D4 F4 A4',
}).map(([k, v]) => [k, v.split(' ').map(midi)]));
const S = (when, prog, ...tunes) => ({ when, chords: prog.split(' ').map((c) => chords[c]), tunes });
export const DAYPARTS = ['morning', 'day', 'evening', 'night'];
export const SECTIONS = [
  S('morning', 'F F Bb Bb Dm C6 Gm C', tune('A4:3 C5:1 | G4:4 | F4:1 A4:1 D5:2 | C5:4 | -:1 E5:1 D5:1 A4:1 | G4:3 A4:1 | Bb4:2 D5:2 | C5:4'), tune('C5:2 A4:2 | E5:3 D5:1 | D5:1 C5:1 F4:2 | A4:4 | -:2 F5:1 E5:1 | D5:2 E5:1 A4:1 | Bb4:1 A4:1 F4:2 | G4:4')),
  S('morning', 'Bb C F Dm Gm Am Bb C', tune('D5:2 F5:2 | E5:3 -:1 | C5:2 A4:2 | A4:4 | -:1 Bb4:1 D5:1 F5:1 | E5:3 C5:1 | D5:2 C5:2 | G4:4'), tune('F4:1 A4:1 D5:2 | G4:1 Bb4:1 E5:2 | A4:4 | -:1 E5:1 F5:2 | D5:3 -:1 | C5:2 B4:2 | A4:1 F4:3 | -:4')),
  S('morning', 'F Am Bb FA Gm Dm Eb C', tune('-:2 C5:1 F5:1 | E5:4 | D5:2 A4:2 | C5:4 | -:2 Bb4:1 A4:1 | F4:4 | G4:2 D5:2 | C5:4')),
  S('day', 'F Am Bb C F Dm Gm C', tune('-:1 C5:.5 D5:.5 F5:1.5 E5:.5 | C5:2.5 -:.5 A4:1 | D5:1 F5:.5 D5:.5 C5:2 | G4:1.5 A4:.5 Bb4:2 | -:1 A4:.5 C5:.5 E5:1.5 D5:.5 | F5:1 E5:.5 C5:.5 A4:2 | Bb4:1 D5:1 F5:1 A5:1 | G5:3 -:1'), tune('-:1 C5:.5 D5:.5 F5:1.5 G5:.5 | E5:2.5 -:.5 C5:1 | D5:.5 C5:.5 D5:1 F5:2 | G5:1.5 F5:.5 D5:2 | -:1 C5:.5 E5:.5 G5:1.5 E5:.5 | F5:1 D5:1 A4:2 | Bb4:1 A4:.5 Bb4:.5 D5:2 | C5:3 -:1')),
  S('day', 'Bb Am Gm F Bb Eb Gm C', tune('F5:2 D5:1 C5:1 | E5:3 -:1 | D5:1 Bb4:1 A4:1 Bb4:1 | C5:3 A4:1 | D5:2 F5:1 A5:1 | G5:2 F5:1 D5:1 | Bb4:1.5 D5:.5 F5:2 | G5:3 -:1'), tune('-:.5 A4:.5 D5:1 F5:2 | E5:1 C5:1 G4:2 | -:.5 Bb4:.5 D5:1 A5:1 F5:1 | G5:2 C5:2 | -:1 F5:.5 D5:.5 A4:2 | Bb4:1 D5:1 G5:2 | F5:1.5 D5:.5 Bb4:2 | C5:4')),
  S('day', 'Dm Bb F C6 Dm Gm Bb C', tune('A4:1 D5:1 F5:1.5 E5:.5 | D5:3 -:1 | C5:1 F5:1 A5:1.5 G5:.5 | E5:3 -:1 | F5:1 E5:.5 D5:.5 A4:2 | Bb4:1 D5:1 F5:2 | D5:1 C5:.5 A4:.5 F4:2 | G4:4'), tune('-:4 | -:1 F5:1 D5:2 | -:4 | -:1 E5:1 D5:.5 A4:1.5 | -:4 | -:1 D5:1 Bb4:2 | -:1 A4:1 D5:1 F5:1 | E5:4')),
  S('evening', 'F Bb F Am Bb C F Dm', tune('-:.67 C5:.33 A4:1.67 G4:.33 E4:1 | F4:3 -:1 | -:.67 F4:.33 A4:.67 C5:.33 E5:2 | D5:2.67 C5:.33 G4:1 | A4:3 -:.67 D5:.33 | E5:.67 D5:.33 Bb4:1 G4:2 | A4:1.67 C5:.33 E5:1 C5:1 | A4:3 -:1'), tune('-:.67 C5:.33 E5:1.67 D5:.33 C5:1 | A4:.67 C5:.33 F4:3 | A4:.67 C5:.33 G5:1.67 E5:.33 C5:1 | B4:3 -:1 | A4:.67 D5:.33 F5:2 E5:1 | D5:2.67 Bb4:.33 G4:1 | A4:1 E5:1 C5:2 | F4:3 -:1')),
  S('evening', 'Bb Am Gm F Dbm Eb F C', tune('D5:2 C5:1 A4:1 | B4:1 C5:2 -:1 | Bb4:1 A4:1 F4:2 | G4:3 -:1 | Ab4:1.67 C5:.33 F5:2 | Eb5:1 D5:1 Bb4:2 | C5:3 A4:1 | G4:4'), tune('-:4 | -:.67 E5:.33 C5:3 | -:4 | -:.67 G5:.33 E5:1 C5:2 | -:4 | -:.67 F5:.33 D5:1 Bb4:2 | A4:2 E5:2 | D5:4')),
  S('night', 'Dm Dm Bb Bb F F C6 C6', tune('-:4 | -:1 A4:1 E5:2 | -:2 F5:2 | D5:4 | -:1 C5:1 G5:2 | -:2 E5:1 C5:1 | D5:4 | -:4'), tune('-:2 E5:2 | -:4 | -:1 D5:1 A4:2 | -:4 | -:2 A5:2 | G5:4 | -:1 E5:1 A4:2 | -:4')),
  S('night', 'Dm G Bb Am F C6 Bb Bb', tune('-:1 A5:1 E5:2 | -:2 D5:1 B4:1 | A4:1 D5:3 | -:2 E5:1 B4:1 | C5:4 | -:1 G4:1 D5:2 | -:1 F5:1 E5:1 D5:1 | A4:4')),
  S('night', 'Gm Dm Eb Bb Gm Am Dm Dm', tune('-:2 A4:1 D5:1 | F5:4 | -:2 G4:1 D5:1 | C5:4 | -:1 Bb4:1 F5:2 | E5:2 C5:2 | D5:4 | -:4'), tune('-:4 | -:2 A4:2 | Bb4:4 | -:2 F5:2 | D5:4 | -:2 B4:2 | A4:4 | -:4')),
];
const BY = DAYPARTS.map((d) => SECTIONS.filter((s) => s.when === d));
export function hash(a, b = 0) { let x = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 1, 0xc2b2ae35); x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d); return ((x ^ (x >>> 13)) >>> 0) / 4294967296; }
export const daypart = (h) => (h >= 5 && h < 10 ? 0 : h >= 10 && h < 17 ? 1 : h >= 17 && h < 21.5 ? 2 : 3);
/** Which section stands at place k of the row, and which of its tunes: never the same section twice running. */
export function sectionAt(k, part) { const L = BY[part], n = L.length; if (n < 3) return L[k % n]; let i = 0; for (let j = (k >> 6 << 6) + 1; j <= k; j++) { const was = i; i = (i + 1 + Math.floor(hash(j, 9 + part) * (n - 1))) % n; if ((j & 63) === 63 && i === 0) i = was === 1 ? 2 : 1; } return L[i]; }

const up = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How much of an hour is in from a to b, with u hours of twilight at both ends; round midnight too. */
const during = (h, a, b, u = 0.7) => { const m = ((h - (a + (b < a ? b + 24 : b)) / 2 + 36) % 24) - 12, half = ((b < a ? b + 24 : b) - a) / 2; return 1 - up(half - u, half + u, Math.abs(m)); };
export function levels(w, out) {
  const m = during(w.hours, 5, 10), d = during(w.hours, 10, 17), e = during(w.hours, 17, 21.5), n = during(w.hours, 21.5, 5), wet = w.wet ?? 0, mist = w.mist ?? 0, gust = w.gust ?? 1, air = w.air ?? 0;
  out.pad = (0.55 * m + 0.45 * d + 0.6 * e + 0.85 * n) * (1 + 0.25 * mist) + 0.2 * air;
  out.keys = (0.6 * m + 0.6 * d + 0.45 * e + 0.12 * n) * (1 - 0.35 * wet) * (1 - 0.4 * mist) * (1 - 0.45 * air);
  out.bass = 0.35 * m + 0.6 * d + 0.55 * e + 0.4 * n;
  out.brush = (0.4 * d + 0.32 * e) * (1 - 0.75 * wet) * (1 - 0.7 * mist) * (1 - air);  // a dry street's
  out.tune = (0.75 * m + 0.7 * d + 0.2 * e + 0.6 * n) * (1 - 0.3 * mist);
  out.bars = 0.15 * m + 0.2 * d + 0.7 * e + 0.12 * n + 0.15 * air;
  out.drops = 0.75 * up(0.15, 0.8, wet) * (1 - 0.5 * air);                                       // from the eaves, after the shower
  out.high = (0.4 * m + 0.35 * d + 0.12 * e + 0.2 * n) * (1 - 0.8 * mist) * (0.75 + 0.25 * gust) + 0.45 * air; // glints of a clear day, more in a gust
  out.wide = air;
  out.dull = (w.inside ? 900 : 9500 - 6000 * mist * (1 - air)) ;
  out.gain = (w.inside ? 0.62 : 1) * (1 + 0.9 * (w.air ?? 0)); // (up there the wind is louder too)
  return out;
}
export function barOf(n, w, put) {
  const part = daypart(w.hours), k = Math.floor(n / SECTION), b = n % SECTION, s = sectionAt(k, part), c = s.chords[b], r = (i) => hash(n * 31 + i, 5), air = w.air ?? 0, wet = w.wet ?? 0;
  for (let i = 1; i < 4; i++) put(0, c[i], 0, 4 + 1.3 / BEAT, 0.6);
  // the hand: broken in the morning, in the walking pace of the day, late and full in the evening, one low third at night
  if (part === 0) for (let i = 0; i < 6; i++) put(1, c[[1, 2, 3, 4, 3, 2][i]], i * (4 / 6), 2.2, (i ? 0.34 : 0.5) * (0.9 + 0.2 * r(i)));
  else if (part === 1) for (const [at, v] of b % 2 ? [[0, 0.44], [2.5, 0.32]] : [[0, 0.44], [1.5, 0.28]]) for (let i = 2; i < 5; i++) put(1, c[i], at + (i - 2) * 0.015, 1.6, v);
  else if (part === 2) for (let i = 1; i < 5; i++) put(1, c[i], (i - 1) * 0.05 + (b % 4 === 3 ? 1.67 : 0), 2.6, 0.36);
  else if (b % 2 === 0) { put(1, c[1], 0.5, 3, 0.35); put(1, c[3], 1, 3, 0.3); }
  put(2, c[0] < 34 ? c[0] + 12 : c[0], 0, part === 3 ? 3.8 : 2.3, 0.62); if (part === 1 || part === 2) put(2, (c[0] < 34 ? c[0] + 12 : c[0]) + (b % 2 ? 7 : 12), part === 2 ? 2.67 : 2.5, 1.2, 0.4);
  if ((part === 1 || part === 2) && hash(k, 60) < 0.5) for (const [at, v] of part === 1 ? [[0.5, 0.35], [1, 0.8], [2.5, 0.3], [3, 0.8], [3.57, 0.3]] : [[1, 0.7], [1.67, 0.25], [3, 0.7], [3.67, 0.3]]) if (r(at * 7 + 100) < 0.75) put(3, 60, at, 0.4, v * (0.7 + 0.5 * r(at * 7))); // (in half of the sections, and never the same twice: a brush is a noise)
  // the tune: which of them, on keys or on metal, and now and then a section without
  const pick = hash(k, 21 + part), T = s.tunes[Math.floor(pick * 7.99) % s.tunes.length], rest = hash(k, 40) < 0.25;
  if (!rest) for (const [at, m, l] of T[b]) { if (at > 0 && r(at * 9 + 200) < 0.12) continue; // (now and then a note is left out)
    put(4, m, at, Math.max(2, l + 1), 0.66 + (at === 0 ? 0.08 : 0)); put(5, part === 2 ? m : m - 12, at, 3, part === 2 ? 0.62 : 0.4); }
  if (wet > 0.1) for (let i = 0; i < 4; i++) if (r(50 + i) < 0.72) put(6, c[1 + Math.floor(r(60 + i) * 4)] + 12 + (r(70 + i) < 0.4 ? 12 : 0), i + (r(80 + i) < 0.5 ? 0.5 : 0), 1.6, 0.35 + 0.35 * r(90 + i));
  if (r(11) < 0.55 || air > 0.3) put(7, c[2 + Math.floor(r(12) * 3)] + 24, Math.floor(r(13) * 7) / 2, 3, 0.4 + 0.25 * r(14));
  if (air > 0.03) { put(8, c[2] + 12, 0, 4 + 1.3 / BEAT, 0.6); put(8, c[4] + 12, 0, 4 + 1.3 / BEAT, 0.55); }
}

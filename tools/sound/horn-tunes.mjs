// What a car plays when its horn is pressed twice (owner, 31 December 2026): a few bars of an old tune, on that car's own horn. Pure.
//
//   TUNES[name] = { bpm, text, notes }     notes: 'C4:1 D4:.5 r:1', a pitch and how many beats; r is a rest
//   play(name)  -> [[start s, length s, semitones from the tune's middle, [the two voices under it, in semitones below]], ...]
//
// Only tunes whose composers are long dead or that nobody wrote: all of these are in the public domain. No film music and nothing of the last ninety years.
export const TUNES = {
  hotcross: { key: 'G', bpm: 190, text: 'Hot Cross Buns', notes: 'B4:1 A4:1 G4:2 B4:1 A4:1 G4:2 G4:.5 G4:.5 G4:.5 G4:.5 A4:.5 A4:.5 A4:.5 A4:.5 B4:1 A4:1 G4:2' },
  haircut: { key: 'C', bpm: 200, text: 'Shave and a Haircut', notes: 'C5:1 G4:.5 G4:.5 A4:1 G4:1 r:1 B4:1 C5:1.4' },
  cucaracha: { key: 'F', bpm: 210, text: 'La Cucaracha', notes: 'C4:.5 C4:.5 C4:.5 F4:1.5 A4:1 C4:.5 C4:.5 C4:.5 F4:1.5 A4:2 F4:1 F4:.5 E4:.5 E4:.5 D4:.5 D4:.5 C4:1.6' },
  tell: { key: 'C', bpm: 168, text: 'the William Tell gallop', notes: 'G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 C5:.5 D5:.5 E5:.5 G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 C5:.5 E5:.25 E5:.25 D5:.5 B4:.5 G4:.7' },
  cancan: { key: 'C', bpm: 172, text: 'the Can-Can', notes: 'C4:1 D4:.25 F4:.25 E4:.25 D4:.25 G4:.5 G4:.5 G4:.25 A4:.25 E4:.25 F4:.25 D4:.5 D4:.5 D4:.25 F4:.25 E4:.25 D4:.25 C4:.25 C5:.25 B4:.25 A4:.25 G4:.25 F4:.25 E4:.25 D4:.25 C4:.7' },
  circus: { key: 'C', bpm: 300, text: 'the clowns’ march from the circus', notes: 'C5:1 B4:1 A#4:.5 B4:.5 A#4:.5 A4:.5 G#4:1 G4:1 F#4:1 G4:1 A4:1 G#4:1 G4:.5 G#4:.5 G4:.5 F#4:.5 F4:1 E4:1 D#4:1 E4:1.6' },
  villain: { key: 'Am', bpm: 150, text: 'the villain tiptoeing in', notes: 'A3:.5 C4:.5 E4:.5 A4:.5 F4:1.8 r:.2 E4:.5 D4:.5 C4:.5 B3:.5 A3:1' },
  snake: { key: 'Am', bpm: 170, text: 'the snake charmer', notes: 'A4:.5 B4:.5 C5:1 B4:1 A4:1 A4:.5 B4:.5 C5:.5 E5:.5 B4:.5 C5:.5 A4:1.4' },
  king: { key: 'Bm', bpm: 176, text: 'the Mountain King, sneaking', notes: 'B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:1 F4:.5 C#4:.5 F4:1 E4:.5 C4:.5 E4:1 B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:.5 B4:.5 A4:.5 F#4:.5 D4:.5 F#4:.5 A4:1.2' },
  weasel: { key: 'C', bpm: 250, text: 'Pop Goes the Weasel', notes: 'C4:1 C4:.5 D4:1 D4:.5 E4:.5 G4:.5 E4:.5 C4:1.5 C4:1 C4:.5 D4:1 D4:.5 E4:1.5 C4:1 r:.8 A4:.7 r:.6 D4:1 F4:.5 E4:1.5 C4:1' },
  tarantella: { key: 'Am', bpm: 270, text: 'a tarantella, in a hurry', notes: 'E4:.5 E4:.5 E4:.5 F4:1 E4:.5 F4:1 D4:.5 D4:.5 D4:.5 D4:.5 E4:1 D4:.5 E4:1 C4:.5 C4:.5 C4:.5 C4:.5 D4:1 C4:.5 D4:1 B3:.5 B3:.5 C4:.5 B3:.5 A3:1.4' },
  entertainer: { key: 'C', bpm: 176, text: 'The Entertainer', notes: 'D4:.5 D#4:.5 E4:.5 C5:1 E4:.5 C5:1 E4:.5 C5:2 C5:.5 D5:.5 D#5:.5 E5:.5 C5:.5 D5:.5 E5:1 B4:.5 D5:1 C5:1.4' },
  toreador: { key: 'F', bpm: 150, text: 'the Toreador Song', notes: 'C5:1 D5:.75 C5:.25 A4:1 A4:1 A4:.75 G4:.25 A4:.75 A#4:.25 A4:1.6' },
  funeral: { key: 'Cm', bpm: 132, text: 'a funeral march', notes: 'C4:1 C4:.75 C4:.25 C4:1 D#4:.75 D4:.25 D4:.75 C4:.25 C4:.75 B3:.25 C4:1.6' },
  fate: { key: 'Cm', bpm: 200, text: 'Beethoven’s Fifth', notes: 'r:.05 G4:.5 G4:.5 G4:.5 D#4:2.2 r:.4 F4:.5 F4:.5 F4:.5 D4:2.6' },
  hornpipe: { key: 'G', bpm: 190, text: 'the Sailor’s Hornpipe', notes: 'G4:.25 F#4:.25 G4:.5 G3:.5 G3:.5 G4:.25 F#4:.25 E4:.25 D4:.25 E4:.25 F#4:.25 G4:.5 A4:.5 B4:.5 A4:.25 G4:.25 F#4:.5 A4:.5 G4:.9' },
  ballgame: { key: 'C', bpm: 260, text: 'Take Me Out to the Ball Game', notes: 'C4:2 C5:1 A4:1 G4:1 E4:1 G4:3 D4:3 C4:2 C5:1 A4:1 G4:1 E4:1 G4:3.6' },
  doodah: { key: 'C', bpm: 210, text: 'Camptown Races', notes: 'G4:.5 G4:.5 G4:.5 E4:.5 G4:.5 A4:.5 G4:.5 E4:1 r:.5 E4:.5 D4:2 E4:.5 D4:2' },
  farm: { key: 'G', bpm: 230, text: 'Old MacDonald', notes: 'G4:1 G4:1 G4:1 D4:1 E4:1 E4:1 D4:2 B4:1 B4:1 A4:1 A4:1 G4:1.8' },
  saints: { key: 'C', bpm: 230, text: 'When the Saints Go Marching In', notes: 'C4:1 E4:1 F4:1 G4:3 r:1 C4:1 E4:1 F4:1 G4:2 E4:2 C4:2 E4:2 D4:2.6' },
  bride: { key: 'F', bpm: 140, text: 'Here Comes the Bride', notes: 'C4:1 F4:.75 F4:.25 F4:1.8 r:.2 C4:1 G4:.75 E4:.25 F4:2' },
  races: { key: 'C', bpm: 126, text: 'the call to the post, before a horse race', notes: 'G3:.17 C4:.17 E4:.16 G4:.5 G4:.17 G4:.17 G4:.16 G4:.5 E4:.5 E4:.17 E4:.17 E4:.16 E4:.5 C4:.5 E4:.5 C4:.5 G3:1' },
  frere: { key: 'F', bpm: 200, text: 'Frère Jacques', notes: 'F4:1 G4:1 A4:1 F4:1 F4:1 G4:1 A4:1 F4:1 A4:1 A#4:1 C5:1.8' },
  bridge: { key: 'F', bpm: 180, text: 'London Bridge', notes: 'C5:.75 D5:.25 C5:.5 A#4:.5 A4:.5 A#4:.5 C5:1 G4:.5 A4:.5 A#4:1 A4:.5 A#4:.5 C5:1.4' },
  yankee: { key: 'C', bpm: 220, text: 'Yankee Doodle', notes: 'C5:1 C5:1 D5:1 E5:1 C5:1 E5:1 D5:2 C5:1 C5:1 D5:1 E5:1 C5:2 B4:1.6' },
  joy: { key: 'C', bpm: 200, text: 'the Ode to Joy', notes: 'E4:1 E4:1 F4:1 G4:1 G4:1 F4:1 E4:1 D4:1 C4:1 C4:1 D4:1 E4:1 E4:1.5 D4:.5 D4:2' },
};
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** Two voices under every note, out of the key's own three chords (first, fourth, fifth): a chord stays as long as the melody stays within it. */
function harmony(notes, key) {
  const root = STEP[key[0]], minor = key.endsWith('m'), third = minor ? 3 : 4, C = [[0, third, 7], [5, 5 + third, 12], [7, 11, 14]].map((c) => c.map((v) => (v + root) % 12)); let now = 0;
  return notes.map(([, d, h], i) => {
    const pc = h % 12, fits = [0, 1, 2].filter((k) => C[k].includes(pc)); if (fits.length && !fits.includes(now) && (d > 0.13 || !i)) now = fits.includes(0) ? 0 : fits.at(-1);
    const low = []; for (let v = h - 3; v > h - 14 && low.length < 2; v--) if (C[now].includes(((v % 12) + 12) % 12)) { low.push(h - v); v -= 2; } return low;
  });
}
/** Where its notes lie, in time and in height: half-way between its highest and its lowest is 0, so that no horn has to be bent far. */
export function play(name) {
  const T = TUNES[name], beat = 60 / T.bpm, out = []; let t = 0;
  for (const q of T.notes.split(' ')) { const [p, n] = q.split(':'), d = n * beat; if (p !== 'r') out.push([t, d, 12 * (+p.at(-1)) + STEP[p[0]] + (p[1] === '#' ? 1 : 0)]); t += d; }
  const under = harmony(out, T.key); out.forEach((n, i) => n.push(under[i]));
  const h = out.map((n) => n[2]), mid = Math.round((Math.min(...h) + Math.max(...h)) / 2); for (const n of out) n[2] -= mid;
  return out;
}

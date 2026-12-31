// What a car plays when its horn is pressed twice (owner, 31 December 2026): a few bars of an old tune, on that car's own horn. Pure.
//
//   TUNES[name] = { bpm, text, notes, chords }     notes: 'C4:1 D4:.5 r:1', a pitch and how many beats; r is a rest. chords: 'C:4 Am:2', the song's own
//   play(name, up)  -> [[start s, length s, MIDI note, [the chord's other notes under it]], ...]
//
// Only tunes whose composers are long dead or that nobody wrote: all of these are in the public domain. No film music and nothing of the last ninety years.
export const TUNES = {
  hotcross: { bpm: 190, text: 'Hot Cross Buns', notes: 'B4:1 A4:1 G4:2 B4:1 A4:1 G4:2 G4:.5 G4:.5 G4:.5 G4:.5 A4:.5 A4:.5 A4:.5 A4:.5 B4:1 A4:1 G4:2', chords: 'G:1 D:1 G:3 D:1 G:4 D:2 G:1 D:1 G:2' },
  haircut: { bpm: 200, text: 'Shave and a Haircut', notes: 'C5:1 G4:.5 G4:.5 A4:1 G4:1 r:1 B4:1 C5:1.4', chords: 'C:2 F:1 C:2 G:1 C:1.4' },
  cucaracha: { bpm: 210, text: 'La Cucaracha', notes: 'C4:.5 C4:.5 C4:.5 F4:1.5 A4:1 C4:.5 C4:.5 C4:.5 F4:1.5 A4:2 F4:1 F4:.5 E4:.5 E4:.5 D4:.5 D4:.5 C4:1.6', chords: 'F:10.5 C:3.6' },
  tell: { bpm: 168, text: 'the William Tell gallop', notes: 'G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 C5:.5 D5:.5 E5:.5 G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 C5:.5 E5:.25 E5:.25 D5:.5 B4:.5 G4:.7', chords: 'C:3 G:.5 C:3 G:1.7' },
  cancan: { bpm: 172, text: 'the Can-Can', notes: 'C4:1 D4:.25 F4:.25 E4:.25 D4:.25 G4:.5 G4:.5 G4:.25 A4:.25 E4:.25 F4:.25 D4:.5 D4:.5 D4:.25 F4:.25 E4:.25 D4:.25 C4:.25 C5:.25 B4:.25 A4:.25 G4:.25 F4:.25 E4:.25 D4:.25 C4:.7', chords: 'C:1 G:1 C:2 G:2 C:1 G:1 C:.7' },
  circus: { bpm: 300, text: 'the clowns’ march from the circus', notes: 'C5:1 B4:1 A#4:.5 B4:.5 A#4:.5 A4:.5 G#4:1 G4:1 F#4:1 G4:1 A4:1 G#4:1 G4:.5 G#4:.5 G4:.5 F#4:.5 F4:1 E4:1 D#4:1 E4:1.6', chords: 'C:16.6' },
  villain: { bpm: 150, text: 'the villain tiptoeing in', notes: 'A3:.5 C4:.5 E4:.5 A4:.5 F4:1.8 r:.2 E4:.5 D4:.5 C4:.5 B3:.5 A3:1', chords: 'Am:2 F:2 Am:1.5 E:.5 Am:1' },
  snake: { bpm: 170, text: 'the snake charmer', notes: 'A4:.5 B4:.5 C5:1 B4:1 A4:1 A4:.5 B4:.5 C5:.5 E5:.5 B4:.5 C5:.5 A4:1.4', chords: 'Am:2 E:1 Am:3 E:.5 Am:1.9' },
  king: { bpm: 176, text: 'the Mountain King, sneaking', notes: 'B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:1 F4:.5 C#4:.5 F4:1 E4:.5 C4:.5 E4:1 B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:.5 B4:.5 A4:.5 F#4:.5 D4:.5 F#4:.5 A4:1.2', chords: 'Bm:4 C#:2 C:2 Bm:4 D:3.2' },
  weasel: { bpm: 250, text: 'Pop Goes the Weasel', notes: 'C4:1 C4:.5 D4:1 D4:.5 E4:.5 G4:.5 E4:.5 C4:1.5 C4:1 C4:.5 D4:1 D4:.5 E4:1.5 C4:1 r:.8 A4:.7 r:.6 D4:1 F4:.5 E4:1.5 C4:1', chords: 'C:1.5 G:1.5 C:4.5 G:1.5 C:3.3 F:1.3 G:1.5 C:2.5' },
  peddler: { bpm: 210, text: 'Korobeiniki, an old peddler’s song', notes: 'E5:1 B4:.5 C5:.5 D5:1 C5:.5 B4:.5 A4:1 A4:.5 C5:.5 E5:1 D5:.5 C5:.5 B4:1.5 C5:.5 D5:1 E5:1 C5:1 A4:1 A4:1.6', chords: 'E:4 Am:4 E:4 Am:3.6' },
  entertainer: { bpm: 176, text: 'The Entertainer', notes: 'D4:.5 D#4:.5 E4:.5 C5:1 E4:.5 C5:1 E4:.5 C5:2 C5:.5 D5:.5 D#5:.5 E5:.5 C5:.5 D5:.5 E5:1 B4:.5 D5:1 C5:1.4', chords: 'G:1 C:9.5 G:1.5 C:1.4' },
  toreador: { bpm: 150, text: 'the Toreador Song', notes: 'C5:1 D5:.75 C5:.25 A4:1 A4:1 A4:.75 G4:.25 A4:.75 A#4:.25 A4:1.6', chords: 'F:1 A#:.75 F:3 C:.25 F:.75 C:.25 F:1.6' },
  funeral: { bpm: 132, text: 'a funeral march', notes: 'C4:1 C4:.75 C4:.25 C4:1 D#4:.75 D4:.25 D4:.75 C4:.25 C4:.75 B3:.25 C4:1.6', chords: 'Cm:3.75 G:1 Cm:1 G:.25 Cm:1.6' },
  fate: { bpm: 200, text: 'Beethoven’s Fifth', notes: 'r:.05 G4:.5 G4:.5 G4:.5 D#4:2.2 r:.4 F4:.5 F4:.5 F4:.5 D4:2.6', chords: 'Cm:4.15 G:4.1' },
  susanna: { bpm: 230, text: 'Oh! Susanna', notes: 'C4:.5 D4:.5 E4:1 G4:1 G4:1.5 A4:.5 G4:1 E4:1 C4:1.5 D4:.5 E4:1 E4:1 D4:1 C4:1 D4:2.6', chords: 'C:13 G:2.6' },
  ballgame: { bpm: 260, text: 'Take Me Out to the Ball Game', notes: 'C4:2 C5:1 A4:1 G4:1 E4:1 G4:3 D4:3 C4:2 C5:1 A4:1 G4:1 E4:1 G4:3.6', chords: 'C:6 G:6 C:6 G:3.6' },
  doodah: { bpm: 210, text: 'Camptown Races', notes: 'G4:.5 G4:.5 G4:.5 E4:.5 G4:.5 A4:.5 G4:.5 E4:1 r:.5 E4:.5 D4:2 E4:.5 D4:2', chords: 'C:5.5 G:2 C:.5 G:2' },
  farm: { bpm: 230, text: 'Old MacDonald', notes: 'G4:1 G4:1 G4:1 D4:1 E4:1 E4:1 D4:2 B4:1 B4:1 A4:1 A4:1 G4:1.8', chords: 'G:4 C:2 G:4 D:2 G:1.8' },
  saints: { bpm: 230, text: 'When the Saints Go Marching In', notes: 'C4:1 E4:1 F4:1 G4:3 r:1 C4:1 E4:1 F4:1 G4:2 E4:2 C4:2 E4:2 D4:2.6', chords: 'C:18 G:2.6' },
  bride: { bpm: 140, text: 'Here Comes the Bride', notes: 'C4:1 F4:.75 F4:.25 F4:1.8 r:.2 C4:1 G4:.75 E4:.25 F4:2', chords: 'F:4 C:2 F:2' },
  races: { bpm: 126, text: 'the call to the post, before a horse race', notes: 'G3:.17 C4:.17 E4:.16 G4:.5 G4:.17 G4:.17 G4:.16 G4:.5 E4:.5 E4:.17 E4:.17 E4:.16 E4:.5 C4:.5 E4:.5 C4:.5 G3:1', chords: 'C:6' },
  frere: { bpm: 200, text: 'Frère Jacques', notes: 'F4:1 G4:1 A4:1 F4:1 F4:1 G4:1 A4:1 F4:1 A4:1 A#4:1 C5:1.8', chords: 'F:1 C:1 F:3 C:1 F:3 C:1 F:1.8' },
  bridge: { bpm: 180, text: 'London Bridge', notes: 'C5:.75 D5:.25 C5:.5 A#4:.5 A4:.5 A#4:.5 C5:1 G4:.5 A4:.5 A#4:1 A4:.5 A#4:.5 C5:1.4', chords: 'F:4 C:2 F:2.4' },
  yankee: { bpm: 220, text: 'Yankee Doodle', notes: 'C5:1 C5:1 D5:1 E5:1 C5:1 E5:1 D5:2 C5:1 C5:1 D5:1 E5:1 C5:2 B4:1.6', chords: 'C:2 G:1 C:3 G:2 C:2 G:1 C:3 G:1.6' },
  joy: { bpm: 200, text: 'the Ode to Joy', notes: 'E4:1 E4:1 F4:1 G4:1 G4:1 F4:1 E4:1 D4:1 C4:1 C4:1 D4:1 E4:1 E4:1.5 D4:.5 D4:2', chords: 'C:2 G:1 C:2 G:1 C:1 G:1 C:2 G:1 C:2.5 G:2.5' },
};
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** The chord under every beat, as it goes with that song: [until s, [root, third, fifth] as pitch classes]. */
function chordsOf(T) { let t = 0; return T.chords.split(' ').map((q) => { const [c, n] = q.split(':'), root = (STEP[c[0]] + (c[1] === '#' ? 1 : 0)) % 12; t += (+n * 60) / T.bpm; return [t, [root, (root + (c.endsWith('m') ? 3 : 4)) % 12, (root + 7) % 12]]; }); }
/** The two notes of the chord next below the melody; its root is always among the three. */
function under(m, [root, third, fifth]) {
  const at = (pc) => { let v = m - 3; while (((v % 12) + 12) % 12 !== pc) v--; return v; }, all = [root, third, fifth].map(at).sort((a, b) => b - a), two = all.filter((v) => m - v < 12).slice(0, 2);
  if (m % 12 !== root && !two.includes(at(root))) two[1] = at(root); return two;
}
/** MIDI numbers, in the song's own key; up: octaves. */
export function play(name, up = 0) {
  const T = TUNES[name], beat = 60 / T.bpm, C = chordsOf(T), out = []; let t = 0;
  for (const q of T.notes.split(' ')) { const [p, n] = q.split(':'), d = n * beat; if (p !== 'r') { const m = 12 * (+p.at(-1) + 1 + up) + STEP[p[0]] + (p[1] === '#' ? 1 : 0); out.push([t, d, m, under(m, (C.find(([z]) => z > t + 1e-6) ?? C.at(-1))[1])]); } t += d; }
  if (Math.abs(C.at(-1)[0] - t) > 0.01) throw new Error(`${name}: its chords last ${(C.at(-1)[0] / beat).toFixed(2)} beats, its notes ${(t / beat).toFixed(2)}`); return out;
}

// What a car plays when its horn is pressed twice (owner, 31 December 2026): a few bars of an old tune, on that car's own horn. Pure.
//
//   TUNES[name] = { bpm, text, notes, chords }     notes: 'C4:1 D4:.5 r:1', a pitch and how many beats; r is a rest. chords: 'C:4 Am:2', the song's own
//                                           verses: sung again so many semitones higher; bpm: [from, to] for one that hurries; end: what follows the last verse
//   play(name, up)  -> [[start s, length s, MIDI note, [the chord's other notes under it]], ...]
//
// Only tunes whose composers are long dead or that nobody wrote: all of these are in the public domain. No film music and nothing of the last ninety years.
export const TUNES = {
  hotcross: { bpm: 190, text: 'Hot Cross Buns',
    notes: 'B4:1 A4:1 G4:2 | B4:1 A4:1 G4:2 | G4:.5 G4:.5 G4:.5 G4:.5 A4:.5 A4:.5 A4:.5 A4:.5 | B4:1 A4:1 G4:2 | G4:1 D4:1 G4:2 | G4:1 D4:1 G4:2 | D5:.5 C5:.5 B4:.5 A4:.5 G4:.5 A4:.5 B4:.5 C5:.5 | D5:1 D4:1 G4:2 | B4:.5 B4:.5 B4:.5 B4:.5 B4:1 A4:1 | G4:.5 A4:.5 B4:.5 C5:.5 A4:2 | D5:.5 C5:.5 B4:.5 A4:.5 G4:.5 A4:.5 B4:.5 C5:.5 | D5:1 D4:1 G4:2 | B4:1 A4:1 G4:2 | B4:1 A4:1 G4:2 | G4:.5 G4:.5 G4:.5 G4:.5 A4:.5 A4:.5 A4:.5 A4:.5 | B4:1 A4:1 G4:3',
    chords: 'G:1 D:1 G:2 | G:1 D:1 G:2 | G:2 D:2 | G:1 D:1 G:2 | G:1 D:1 G:2 | G:1 D:1 G:2 | G:4 | D:2 G:2 | G:3 D:1 | G:2 D:2 | G:4 | D:2 G:2 | G:1 D:1 G:2 | G:1 D:1 G:2 | G:2 D:2 | G:1 D:1 G:3' },
  haircut: { bpm: 172, text: 'For He’s a Jolly Good Fellow, and a shave and a haircut', verses: [0, 2],
    notes: 'F4:.5 | A4:1 A4:.5 A4:.5 G4:.5 A4:.5 | Bb4:1.5 A4:1 A4:.5 | G4:1 G4:.5 G4:.5 F4:.5 G4:.5 | A4:1.5 F4:1 F4:.5 | A4:1 A4:.5 A4:.5 G4:.5 A4:.5 | Bb4:1.5 D5:1.5 | C5:1 C5:.5 Bb4:1 G4:.5 | F4:2.5',
    chords: 'F:.5 | F:3 | Bb:1.5 F:1.5 | C:3 | F:3 | F:3 | Bb:3 | F:1.5 C:1.5 | F:2.5',
    end: 'G5:1 D5:.5 D5:.5 Eb5:1 D5:1 | r:1 F#5:1 G5:2', endChords: 'G:2 Cm:1 G:1 | D:2 G:2' },
  cucaracha: { bpm: 212, text: 'La Cucaracha',
    notes: 'C4:.5 C4:.5 C4:.5 | F4:1 A4:.5 C4:.5 C4:.5 C4:.5 | F4:1 A4:2 | F4:.5 F4:.5 E4:.5 E4:.5 D4:.5 D4:.5 | C4:1.5 C4:.5 C4:.5 C4:.5 | E4:1 G4:.5 C4:.5 C4:.5 C4:.5 | E4:1 G4:2 | C5:.5 D5:.5 C5:.5 Bb4:.5 A4:.5 G4:.5 | F4:3 | C4:.5 C4:.5 F4:.5 F4:.5 A4:.5 A4:.5 | C5:1 A4:2 | C5:.5 D5:.5 C5:.5 Bb4:.5 A4:.5 C5:.5 | Bb4:1 G4:2 | C4:.5 C4:.5 E4:.5 E4:.5 G4:.5 G4:.5 | Bb4:1 G4:2 | C5:.5 D5:.5 C5:.5 Bb4:.5 A4:.5 G4:.5 | A4:1 F4:.5 C4:.5 C4:.5 C4:.5 | F4:1 A4:.5 C4:.5 C4:.5 C4:.5 | F4:1 A4:2 | F4:.5 F4:.5 E4:.5 E4:.5 D4:.5 D4:.5 | C4:1.5 C4:.5 C4:.5 C4:.5 | E4:1 G4:.5 C4:.5 C4:.5 C4:.5 | E4:1 G4:2 | C5:.5 D5:.5 C5:.5 Bb4:.5 A4:.5 G4:.5 | F4:3',
    chords: 'F:1.5 | F:3 | F:3 | F:1 C:1 G:1 | C:3 | C:3 | C:3 | C:3 | F:3 | F:3 | F:3 | F:3 | C:3 | C:3 | C:3 | C:3 | F:3 | F:3 | F:3 | F:1 C:1 G:1 | C:3 | C:3 | C:3 | C:3 | F:3' },
  tell: { bpm: 152, text: 'the William Tell gallop', verses: [0, 5, 0],
    notes: 'G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 G4:.5 | G4:.25 G4:.25 C5:.5 D5:.5 E5:.5 | G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 C5:.5 | E5:.25 E5:.25 D5:.5 B4:.5 G4:.5 | G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 G4:.5 | G4:.25 G4:.25 C5:.5 D5:.5 E5:.5 | C5:.25 E5:.25 G5:.75 F5:.25 E5:.25 D5:.25 | C5:.5 E5:.5 C5:1',
    chords: 'C:2 | C:1 G:.5 C:.5 | C:2 | C:.5 G:1.5 | C:2 | C:1 G:.5 C:.5 | C:1.25 G:.75 | C:2' },
  cancan: { bpm: [165, 205], text: 'the Can-Can, faster and higher', verses: [0, 2, 4, 5],
    notes: 'C4:1 D4:.25 F4:.25 E4:.25 D4:.25 | G4:.5 G4:.5 G4:.25 A4:.25 E4:.25 F4:.25 | D4:.5 D4:.5 D4:.25 F4:.25 E4:.25 D4:.25 | C4:.25 C5:.25 B4:.25 A4:.25 G4:.25 F4:.25 E4:.25 D4:.25 | C4:1 D4:.25 F4:.25 E4:.25 D4:.25 | G4:.5 G4:.5 G4:.25 A4:.25 E4:.25 F4:.25 | D4:.5 D4:.5 D4:.25 F4:.25 E4:.25 D4:.25 | C4:.25 G4:.25 D4:.25 E4:.25 C4:1',
    chords: 'C:1 G:1 | C:2 | G:2 | C:1 G:1 | C:1 G:1 | C:2 | G:2 | C:.5 G:.5 C:1' },
  circus: { bpm: 205, text: 'the clowns’ march from the circus',
    notes: 'C5:1 B4:1 A#4:.5 B4:.5 A#4:.5 A4:.5 | G#4:1 G4:1 F#4:1 G4:1 | A4:1 G#4:1 G4:.5 G#4:.5 G4:.5 F#4:.5 | F4:1 E4:1 D#4:1 E4:1 | G4:1 F4:.5 F4:.5 C#4:1 D4:1 | G4:1 F4:.5 F4:.5 C#4:1 D4:1 | B3:.5 C4:.5 C#4:.5 D4:.5 D#4:.5 E4:.5 F4:.5 F#4:.5 | G4:.5 G#4:.5 A4:.5 B4:.5 A4:1 G4:1 | C5:1 B4:1 A#4:.5 B4:.5 A#4:.5 A4:.5 | G#4:1 G4:1 F#4:1 G4:1 | A4:1 G#4:1 G4:.5 G#4:.5 G4:.5 F#4:.5 | F4:1 E4:1 D#4:1 E4:1 | D4:1 D4:.5 D4:.5 A4:1 D4:1 | Eb4:1 Eb4:.5 Eb4:.5 Bb4:2 | B4:.5 D5:.5 C#5:.5 C5:.5 B4:1 A4:1 | G4:3',
    chords: 'C:4 | C:4 | C:4 | C:4 | G:4 | G:4 | G:4 | G:4 | C:4 | C:4 | C:4 | C:4 | D:4 | Eb:4 | G:3 D:1 | G:3' },
  villain: { bpm: 112, text: 'the villain tiptoeing in', verses: [0, 5, 0],
    notes: 'A3:1 C4:1 E4:1 A4:1 | F4:2 E4:.5 D4:.5 C4:.5 B3:.5 | A3:2 r:2',
    chords: 'Am:4 | F:2 E:.5 Dm:.5 Am:.5 E:.5 | Am:4' },
  snake: { bpm: 140, text: 'the snake charmer', verses: [0, 5, 0],
    notes: 'A4:.5 B4:.5 C5:1 | B4:1 A4:1 | A4:.5 B4:.5 C5:.5 E5:.5 | B4:.5 C5:.5 A4:1 | A4:.5 B4:.5 C5:1 | B4:1 A4:1 | A4:.5 B4:.5 C5:.5 E5:.5 | B4:.5 C5:.5 A4:1',
    chords: 'Am:2 | E:1 Am:1 | Am:2 | E:.5 Am:1.5 | Am:2 | E:1 Am:1 | Am:2 | E:.5 Am:1.5' },
  king: { bpm: [122, 190], text: 'the Mountain King, creeping, then running',
    notes: 'B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:1 | F4:.5 C#4:.5 F4:1 E4:.5 C4:.5 E4:1 | B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:.5 B4:.5 | A4:.5 F#4:.5 D4:.5 F#4:.5 A4:2 | F#4:.5 G#4:.5 A#4:.5 B4:.5 C#5:.5 A#4:.5 C#5:1 | D5:.5 A#4:.5 D5:1 C#5:.5 A#4:.5 C#5:1 | F#4:.5 G#4:.5 A#4:.5 B4:.5 C#5:.5 A#4:.5 C#5:1 | D5:.5 A#4:.5 D5:1 C#5:2 | B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:1 | F4:.5 C#4:.5 F4:1 E4:.5 C4:.5 E4:1 | B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:.5 B4:.5 | A4:.5 F#4:.5 D4:.5 F#4:.5 B4:3',
    chords: 'Bm:4 | C#:2 C:2 | Bm:4 | D:4 | F#:4 | Bb:2 F#:2 | F#:4 | Bb:2 F#:2 | Bm:4 | C#:2 C:2 | Bm:4 | D:2 Bm:3' },
  weasel: { bpm: [185, 250], text: 'Pop Goes the Weasel, higher every time', verses: [0, 2, 4],
    notes: 'C4:1 C4:.5 D4:1 D4:.5 | E4:.5 G4:.5 E4:.5 C4:1.5 | C4:1 C4:.5 D4:1 D4:.5 | E4:1.5 C4:1.5 | C4:1 C4:.5 D4:1 D4:.5 | E4:.5 G4:.5 E4:.5 C4:1.5 | A4:1.5 D4:1 F4:.5 | E4:1.5 C4:1.5',
    chords: 'C:1.5 G:1.5 | C:3 | C:1.5 G:1.5 | C:3 | C:1.5 G:1.5 | C:3 | F:1.5 G:1.5 | C:3' },
  peddler: { bpm: [150, 215], text: 'Korobeiniki, an old peddler’s song',
    notes: 'E5:1 B4:.5 C5:.5 D5:1 C5:.5 B4:.5 | A4:1 A4:.5 C5:.5 E5:1 D5:.5 C5:.5 | B4:1.5 C5:.5 D5:1 E5:1 | C5:1 A4:1 A4:2 | E5:1 B4:.5 C5:.5 D5:1 C5:.5 B4:.5 | A4:1 A4:.5 C5:.5 E5:1 D5:.5 C5:.5 | B4:1.5 C5:.5 D5:1 E5:1 | C5:1 A4:1 A4:2 | F5:1.5 G5:.5 A5:1 G5:.5 F5:.5 | E5:1.5 F5:.5 E5:1 D5:.5 C5:.5 | B4:1.5 C5:.5 D5:1 E5:1 | C5:1 A4:1 A4:2 | F5:1.5 G5:.5 A5:1 G5:.5 F5:.5 | E5:1.5 F5:.5 E5:1 D5:.5 C5:.5 | B4:1.5 C5:.5 D5:1 E5:1 | C5:1 A4:1 A4:3',
    chords: 'E:4 | Am:4 | E:4 | Am:4 | E:4 | Am:4 | E:4 | Am:4 | Dm:4 | C:4 | E:4 | Am:4 | Dm:4 | C:4 | E:4 | Am:5' },
  entertainer: { bpm: 200, text: 'The Entertainer',
    notes: 'D4:.5 D#4:.5 | E4:.5 C5:1 E4:.5 C5:1 E4:.5 C5:.5+ | C5:2.5 C5:.5 D5:.5 D#5:.5 | E5:.5 C5:.5 D5:.5 E5:1 B4:.5 D5:1 | C5:3 D4:.5 D#4:.5 | E4:.5 C5:1 E4:.5 C5:1 E4:.5 C5:.5+ | C5:3 A4:.5 G4:.5 | F#4:.5 A4:.5 C5:.5 E5:1 D5:.5 C5:.5 A4:.5 | D5:3 D4:.5 D#4:.5 | E4:.5 C5:1 E4:.5 C5:1 E4:.5 C5:.5+ | C5:2.5 C5:.5 D5:.5 D#5:.5 | E5:.5 C5:.5 D5:.5 E5:1 B4:.5 D5:1 | C5:3 C5:.5 D5:.5 | E5:.5 C5:.5 D5:.5 E5:1 C5:.5 D5:.5 C5:.5 | E5:.5 C5:.5 D5:.5 E5:1 C5:.5 D5:.5 C5:.5 | E5:.5 C5:.5 D5:.5 E5:1 B4:.5 D5:1 | C5:4',
    chords: 'G:1 | C:4 | C:4 | C:2.5 G:1.5 | C:3 G:1 | C:4 | C:4 | D:4 | G:4 | C:4 | C:4 | C:2.5 G:1.5 | C:4 | C:4 | C:2.5 F:1.5 | C:2.5 G:1.5 | C:4' },
  toreador: { bpm: 106, text: 'the Toreador Song',
    notes: 'C5:1 D5:.75 C5:.25 A4:1 A4:1 | A4:.75 G4:.25 A4:.75 Bb4:.25 A4:2 | Bb4:1 G4:.75 C5:.25 A4:2 | F4:1 D4:.75 G4:.25 C4:2 | C5:1 D5:.75 C5:.25 A4:1 A4:1 | A4:.75 G4:.25 A4:.75 Bb4:.25 A4:2 | Bb4:1 G4:.75 C5:.25 A4:2 | G4:1 E4:.75 G4:.25 F4:3',
    chords: 'F:1 Bb:.75 F:2.25 | F:.75 C:.25 F:3 | C:2 F:2 | Dm:1 G:1 C:2 | F:1 Bb:.75 F:2.25 | F:.75 C:.25 F:3 | C:2 F:2 | C:2 F:3' },
  funeral: { bpm: 76, text: 'a funeral march', verses: [0, 3, 0],
    notes: 'C4:1 C4:.75 C4:.25 C4:2 | D#4:.75 D4:.25 D4:.75 C4:.25 C4:.75 B3:.25 C4:1',
    chords: 'Cm:4 | Cm:.75 G:1 Cm:1 G:.25 Cm:1' },
  fate: { bpm: 146, text: 'Beethoven’s Fifth',
    notes: 'r:.5 G4:.5 G4:.5 G4:.5 | Eb4:4 | r:.5 F4:.5 F4:.5 F4:.5 | D4:6 | r:.5 G4:.5 G4:.5 G4:.5 | Eb4:.5 Ab4:.5 Ab4:.5 Ab4:.5 | G4:.5 Eb5:.5 Eb5:.5 Eb5:.5 | C5:4 | r:.5 G4:.5 G4:.5 G4:.5 | D4:.5 Ab4:.5 Ab4:.5 Ab4:.5 | G4:.5 F5:.5 F5:.5 F5:.5 | D5:4 | r:.5 G5:.5 G5:.5 F5:.5 | Eb5:.5 G5:.5 G5:.5 F5:.5 | Eb5:.5 G5:.5 G5:.5 F5:.5 | Eb5:1 C5:1 | B4:1 D5:1 | C5:4',
    chords: 'Cm:2 | Cm:4 | G:2 | G:6 | Cm:2 | Cm:2 | Cm:2 | Cm:4 | G:2 | G:2 | G:2 | G:4 | Cm:2 | Cm:2 | Cm:2 | Cm:2 | G:2 | Cm:4' },
  susanna: { bpm: 206, text: 'Oh! Susanna',
    notes: 'C4:.5 D4:.5 | E4:1 G4:1 G4:1.5 A4:.5 | G4:1 E4:1 C4:1.5 D4:.5 | E4:1 E4:1 D4:1 C4:1 | D4:3 C4:.5 D4:.5 | E4:1 G4:1 G4:1.5 A4:.5 | G4:1 E4:1 C4:1.5 D4:.5 | E4:1 E4:1 D4:1 D4:1 | C4:4 | F4:2 F4:2 | A4:1 A4:2 A4:1 | G4:1 G4:1 E4:1 C4:1 | D4:3 C4:.5 D4:.5 | E4:1 G4:1 G4:1.5 A4:.5 | G4:1 E4:1 C4:1.5 D4:.5 | E4:1 E4:1 D4:1 D4:1 | C4:4',
    chords: 'C:1 | C:4 | C:4 | C:2 G:1 C:1 | G:4 | C:4 | C:4 | C:2 G:2 | C:4 | F:4 | F:4 | C:4 | G:4 | C:4 | C:4 | C:2 G:2 | C:4' },
  ballgame: { bpm: 158, text: 'Take Me Out to the Ball Game',
    notes: 'C4:2 C5:1 | A4:1 G4:1 E4:1 | G4:3 | D4:3 | C4:2 C5:1 | A4:1 G4:1 E4:1 | G4:3 | G4:2 r:1 | A4:1 G#4:1 A4:1 | E4:1 F4:1 G4:1 | A4:2 F4:1 | D4:3 | A4:2 A4:1 | A4:1 B4:1 C5:1 | D5:1 B4:1 A4:1 | G4:3 | C5:4',
    chords: 'C:3 | C:3 | G:3 | G:3 | C:3 | C:3 | G:3 | G:3 | A:3 | A:3 | Dm:3 | Dm:3 | D:3 | D:3 | D:3 | G:3 | C:4' },
  doodah: { bpm: 150, text: 'Camptown Races',
    notes: 'G4:.5 G4:.5 E4:.5 G4:.5 A4:.5 G4:.5 E4:1 | E4:.5 D4:1.5 E4:.5 D4:1.5 | G4:.5 G4:.5 E4:.5 G4:.5 A4:.5 G4:.5 E4:1 | D4:1 E4:.5 D4:.5 C4:2 | G4:.5 G4:.5 E4:.5 G4:.5 A4:.5 G4:.5 E4:1 | E4:.5 D4:1.5 E4:.5 D4:1.5 | G4:.5 G4:.5 E4:.5 G4:.5 A4:.5 G4:.5 E4:1 | D4:1 E4:.5 D4:.5 C4:2 | C4:.75 C4:.25 E4:.5 G4:.5 C5:2 | A4:.75 A4:.25 C5:.5 A4:.5 G4:2 | G4:.5 G4:.5 E4:.5 G4:.25 G4:.25 A4:.5 G4:.5 E4:1 | D4:.5 E4:.25 F4:.25 E4:.5 D4:.25 D4:.25 C4:2',
    chords: 'C:4 | G:4 | C:4 | G:2 C:2 | C:4 | G:4 | C:4 | G:2 C:2 | C:4 | F:2 C:2 | C:4 | G:2 C:2' },
  saints: { bpm: 200, text: 'When the Saints Go Marching In',
    notes: 'r:1 C4:1 E4:1 F4:1 | G4:4 | r:1 C4:1 E4:1 F4:1 | G4:4 | r:1 C4:1 E4:1 F4:1 | G4:2 E4:2 | C4:2 E4:2 | D4:4 | r:1 E4:1 E4:1 D4:1 | C4:4 | E4:2 G4:2 | G4:1 F4:3 | r:2 E4:1 F4:1 | G4:2 E4:2 | C4:2 D4:2 | C4:4',
    chords: 'C:4 | C:4 | C:4 | C:4 | C:4 | C:4 | C:4 | G:4 | C:4 | C:4 | C:4 | C:1 F:3 | F:4 | C:4 | C:2 G:2 | C:4' },
  bride: { bpm: 98, text: 'Here Comes the Bride',
    notes: 'C4:1 F4:.75 F4:.25 F4:2 | C4:1 G4:.75 E4:.25 F4:2 | C4:1 F4:.75 Bb4:.25 Bb4:1 A4:.75 G4:.25 | F4:1 E4:.75 F4:.25 G4:2 | C4:1 F4:.75 F4:.25 F4:2 | C4:1 G4:.75 E4:.25 F4:2 | C4:1 F4:.75 A4:.25 C5:1 A4:.75 F4:.25 | D4:1 G4:.75 A4:.25 F4:3',
    chords: 'F:4 | F:1 C:1 F:2 | F:1.75 Bb:1.25 F:.75 C:.25 | F:1 C:3 | F:4 | F:1 C:1 F:2 | F:4 | Gm:1 C:1 F:3' },
  races: { bpm: 112, text: 'the call to the post, before a horse race', verses: [0, 5, 0],
    notes: 'G4:.166667 C5:.166667 E5:.166666 | G5:.5 G5:.166667 G5:.166667 G5:.166666 G5:.5 | E5:.5 E5:.166667 E5:.166667 E5:.166666 E5:.5 | C5:.5 E5:.5 C5:.5 | G4:.5 r:.5 G4:.166667 C5:.166667 E5:.166666 | G5:.5 G5:.166667 G5:.166667 G5:.166666 G5:.5 | G5:.5 E5:.5 C5:.5 | G4:.5 G4:.166667 G4:.166667 G4:.166666 G4:.5 | C5:1.5',
    chords: 'C:.5 | C:1.5 | C:1.5 | C:1.5 | C:1.5 | C:1.5 | C:1.5 | G:1.5 | C:1.5' },
  frere: { bpm: 124, text: 'Frère Jacques, as a round',
    notes: 'F4:1 G4:1 A4:1 F4:1 | F4:1 G4:1 A4:1 F4:1 | A4:1 Bb4:1 C5:2 | A4:1 Bb4:1 C5:2 | C5:.5 D5:.5 C5:.5 Bb4:.5 A4:1 F4:1 | C5:.5 D5:.5 C5:.5 Bb4:.5 A4:1 F4:1 | F4:1 C4:1 F4:2 | F4:1 C4:1 F4:2',
    chords: 'F:1 C:1 F:2 | F:1 C:1 F:2 | F:1 C:1 F:2 | F:1 C:1 F:2 | F:1 C:1 F:2 | F:1 C:1 F:2 | F:1 C:1 F:2 | F:1 C:1 F:2' },
  bridge: { bpm: 100, text: 'London Bridge', verses: [0, 2],
    notes: 'C5:.75 D5:.25 C5:.5 Bb4:.5 | A4:.5 Bb4:.5 C5:1 | G4:.5 A4:.5 Bb4:1 | A4:.5 Bb4:.5 C5:1 | C5:.75 D5:.25 C5:.5 Bb4:.5 | A4:.5 Bb4:.5 C5:1 | G4:1 C5:1 | A4:.5 F4:1.5',
    chords: 'F:2 | F:2 | C:2 | F:2 | F:2 | F:2 | C:2 | F:2' },
  yankee: { bpm: 204, text: 'Yankee Doodle',
    notes: 'C5:1 C5:1 D5:1 E5:1 | C5:1 E5:1 D5:1 G4:1 | C5:1 C5:1 D5:1 E5:1 | C5:2 B4:2 | C5:1 C5:1 D5:1 E5:1 | F5:1 E5:1 D5:1 C5:1 | B4:1 G4:1 A4:1 B4:1 | C5:2 C5:2 | A4:1.5 B4:.5 A4:1 G4:1 | A4:1 B4:1 C5:2 | G4:1.5 A4:.5 G4:1 F4:1 | E4:2 G4:2 | A4:1.5 B4:.5 A4:1 G4:1 | A4:1 B4:1 C5:1 A4:1 | G4:1 C5:1 B4:1 D5:1 | C5:2 C5:3',
    chords: 'C:2 G:1 C:1 | C:2 G:2 | C:2 G:1 C:1 | C:2 G:2 | C:2 G:1 C:1 | F:1 C:1 G:1 C:1 | G:4 | C:4 | F:4 | F:1 G:1 C:2 | C:4 | C:4 | F:4 | F:1 G:1 F:2 | C:2 G:2 | C:5' },
  joy: { bpm: 196, text: 'the Ode to Joy',
    notes: 'E4:1 E4:1 F4:1 G4:1 | G4:1 F4:1 E4:1 D4:1 | C4:1 C4:1 D4:1 E4:1 | E4:1.5 D4:.5 D4:2 | E4:1 E4:1 F4:1 G4:1 | G4:1 F4:1 E4:1 D4:1 | C4:1 C4:1 D4:1 E4:1 | D4:1.5 C4:.5 C4:2 | D4:1 D4:1 E4:1 C4:1 | D4:1 E4:.5 F4:.5 E4:1 C4:1 | D4:1 E4:.5 F4:.5 E4:1 D4:1 | C4:1 D4:1 G3:1 E4:1+ | E4:1 E4:1 F4:1 G4:1 | G4:1 F4:1 E4:1 D4:1 | C4:1 C4:1 D4:1 E4:1 | D4:1.5 C4:.5 C4:3',
    chords: 'C:2 G:1 C:1 | C:1 G:1 C:1 G:1 | C:2 G:1 C:1 | C:1.5 G:2.5 | C:2 G:1 C:1 | C:1 G:1 C:1 G:1 | C:2 G:1 C:1 | G:1.5 C:2.5 | G:2 C:2 | G:1 C:3 | G:1 C:2 G:1 | C:1 D:1 G:1 C:1 | C:2 G:1 C:1 | C:1 G:1 C:1 G:1 | C:2 G:1 C:1 | G:1.5 C:3.5' },
};
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, step = (p) => STEP[p[0]] + (p[1] === '#' ? 1 : p[1] === 'b' ? -1 : 0);
/** Seconds after so many beats: a tune with two speeds goes evenly from the one to the other. */
function clock(T, beats) { const [a, b] = Array.isArray(T.bpm) ? T.bpm : [T.bpm, T.bpm], k = (b - a) / beats; return (n) => (Math.abs(k) < 1e-6 ? (n * 60) / a : (60 / k) * Math.log(1 + (k * n) / a)); }
/** Notes or chords, bar by bar: both must fill each bar equally, or somebody miscounted. 'C5:.5+' is tied to the next note of the same pitch. */
const bars = (text) => text.split('|').map((b) => b.trim().split(/\s+/).filter(Boolean).map((q) => { const [p, n] = q.split(':'); return [p, parseFloat(n), n.endsWith('+')]; })), sum = (b) => b.reduce((a, q) => a + q[1], 0);
/** The two notes of the chord next below the melody; its root is always among the three. */
function under(m, [root, third, fifth]) {
  const at = (pc) => { let v = m - 3; while (((v % 12) + 12) % 12 !== pc) v--; return v; }, all = [root, third, fifth].map(at).sort((a, b) => b - a), two = all.filter((v) => m - v < 12).slice(0, 2);
  if (m % 12 !== root && !two.includes(at(root))) two[1] = at(root); return two;
}
/** MIDI numbers, in the song's own key; up: octaves. */
export function play(name, up = 0) {
  const T = TUNES[name], N = bars(T.notes), C = bars(T.chords); if (N.length !== C.length) throw new Error(`${name}: ${N.length} bars of notes, ${C.length} of chords`);
  const list = (T.verses ?? [0]).map((st) => [N, C, st]); if (T.end) list.push([bars(T.end), bars(T.endChords), 0]); const out = [], chords = []; let t = 0, tied = null;
  for (const [n, c, st] of list) n.forEach((bar, i) => {
    if (Math.abs(sum(bar) - sum(c[i])) > 0.01) throw new Error(`${name}, bar ${i + 1}: ${sum(bar)} beats of notes, ${sum(c[i])} of chords`); let q = t;
    for (const [p, d] of c[i]) { q += d; const root = (step(p) + st + 24) % 12; chords.push([q, [root, (root + (p.endsWith('m') ? 3 : 4)) % 12, (root + 7) % 12]]); }
    for (const [p, d, tie] of bar) { if (p !== 'r') { const m = 12 * (+p.at(-1) + 1 + up) + step(p) + st; if (tied && tied[2] === m) tied[1] += d; else out.push([t, d, m]); tied = tie ? out.at(-1) : null; } t += d; }
  });
  const at = clock(T, t); return out.map(([a, d, m]) => [at(a), at(a + d) - at(a), m, under(m, chords.find(([z]) => z > a + 1e-6)[1])]);
}

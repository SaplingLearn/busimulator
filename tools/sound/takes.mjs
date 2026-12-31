// Real recordings that the cars' sounds are cut from (owner, 31 December 2026: "grab sounds from online and modify them instead of making them from scratch").
// All but two were given to the public domain by whoever recorded them (Creative Commons Zero); the two organ toccatas are played by Norbert Schenk and free
// for everybody who names them (Creative Commons BY 4.0): the credit stands in docs/sound.md and on the game's page of credits. The cuts lie in tools/sound/takes/.
//
//   take(name)                       -> samples (mono, SR of dsp.mjs)
//   node tools/sound/takes.mjs --cut <dir>      cuts them again out of the whole recordings
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { SR } from './dsp.mjs';
const FS = (id, by, title) => ({ file: `${id}`, by, title, at: `https://freesound.org/s/${id}/` }), WM = (file, title) => ({ file, by: 'Wikimedia Commons', title, at: `https://commons.wikimedia.org/wiki/File:${file}.ogg` });
const BY = (file, title, page) => ({ file, by: 'Norbert Schenk', licence: 'CC BY 4.0', title, at: `https://commons.wikimedia.org/wiki/File:${page}` });
const VC = (file, title) => ({ file, by: 'Versilian Community Sample Library', title, at: 'https://github.com/sgossner/VCSL' });
/** name: [the recording, from, to (s)] */
export const TAKES = {
  // locomotive horns: whole chords of three to five chimes
  k5la: [WM('AirChime_K5LA', 'AirChime K5LA'), 14.55, 21], p5: [WM('Nathan_P5', 'Nathan P5'), 9.05, 13.3], m5: [WM('Nathan_M5', 'Nathan M5'), 0.58, 6.1], s3l: [WM('Leslie_S-3L', 'Leslie S-3L'), 7.98, 12.3],
  s5t: [WM('Leslie_S-5T', 'Leslie S-5T'), 13.0, 17.1], pm920: [WM('Prime_PM-920', 'Prime PM-920'), 11.38, 15.3], e2: [WM('WABCO_E2', 'WABCO E2'), 8.25, 15.4],
  // car horns
  maxima: [FS(331540, 'jmpeeples', 'Nissan Maxima car horn'), 10.86, 13.0], fiesta: [FS(732545, 'Jokerman83', 'Car horn (Ford Fiesta)'), 2.06, 3.1], alfa: [FS(457425, 'boedie', 'Honking car horn'), 1.08, 1.7], ford57: [FS(437991, 'craigsmith', '1957 Ford with horn'), 25.76, 27.2],
  oldpair: [FS(438617, 'craigsmith', 'Assorted car horns'), 0.18, 2.3], air: [FS(174819, 'goose278', 'Air horn close and loud'), 3.13, 4.0], ball: [FS(468441, 'Breviceps', 'Vintage bicycle horn'), 0.58, 1.15],
  ahooga: [FS(480002, 'craigsmith', 'Old car ahooga horn'), 0.42, 2.45], ahooga2: [FS(438614, 'craigsmith', 'Aah-oo-gah'), 4.6, 7.6], ahooga3: [FS(719876, 'Mastersoundboy2005', 'Mini klaxon horn'), 0, 1.3],
  // rubber on asphalt: a car going round in circles, a burnout, handbrake turns
  corner: [FS(71739, 'audible-edge', 'Chrysler LHS tire squeal 04'), 3.1, 14.0, 'highpass=f=260'], burnout: [FS(71740, 'audible-edge', 'Nissan Maxima burnout'), 3.25, 5.6, 'highpass=f=260'],
  slide: [FS(76804, 'audible-edge', 'Volvo 740 GLE handbrake turn 01'), 7.5, 9.5, 'highpass=f=260'], slide2: [FS(76806, 'audible-edge', 'Volvo 740 GLE handbrake turn 03'), 7.4, 9.1, 'highpass=f=260'], slide3: [FS(71741, 'audible-edge', 'Nissan Maxima handbrake turn'), 6.0, 7.1, 'highpass=f=260'],
  // engines, each from idling to pulling hard
  small: [FS(380717, 'semenov_nick', 'Renault Duster exhaust, engine rising'), 0, 8.6, 'highpass=f=40,bass=g=-15:f=170:w=0.6,treble=g=9:f=900:w=0.6'], honda: [FS(487553, 'thepodcastdoctor', 'Honda engine start and rev'), 2.3, 15.6, 'highpass=f=35'],
  open: [FS(861293, 'Mihacappy', 'mm4revvin (a small roadster)'), 1, 14.4, 'highpass=f=30'], boxer: [FS(273334, 'ulose2piranha', 'WRX, exhaust sounds'), 1, 29.4, 'highpass=f=25,bass=g=-8:f=130:w=0.6,treble=g=6:f=900:w=0.6'],
  plain: [FS(433584, 'jackthemurray', 'Car starting and accelerating'), 2.4, 19.8, 'highpass=f=40,bass=g=-15:f=170:w=0.6,treble=g=9:f=900:w=0.6'], six: [FS(840305, 'Robo9418', '2019 Porsche Cayenne slowly revving'), 0, 6.3, 'highpass=f=30'],
  diesel: [FS(448217, 'Evilmikie', 'VW diesel engine'), 15.5, 47.4, 'highpass=f=30'], eight: [FS(651534, 'overmedium', 'V8 engine rev'), 2.4, 7.2, 'highpass=f=30'], coach: [FS(438082, 'craigsmith', 'Old bus, complete sequence'), 17.2, 46, 'highpass=f=30,bandreject=f=60:width_type=h:w=4'],
  // an engine being started
  startcar: [FS(433584, 'jackthemurray', 'Car starting and accelerating'), 1.25, 3.9, 'highpass=f=40,bass=g=-15:f=170:w=0.6,treble=g=9:f=900:w=0.6'], starthonda: [FS(487553, 'thepodcastdoctor', 'Honda engine start and rev'), 1.05, 3.4, 'highpass=f=30'], starttruck: [FS(453630, 'kyles', 'Truck, Mack diesel semi engine, start'), 0.65, 3.4, 'highpass=f=30'],
  saucer: [FS(865652, 'IENBA', 'UFO flying'), 0.3, 13.5], whistle: [VC('ocarina_G5_sustain0', 'Small ocarina, G5 (sounds an octave higher)'), 0, 3],
  // synthesizers: a chromatic run on detuned analog brass, one note of a Moog
  moog: [FS(591493, 'AmaZeuSamples', 'Moog Matriarch heavy bass, single note'), 0, 8.8, 'highpass=f=28'],
  brassD2: [FS(616540, 'Vanyamba', 'Detuned Brass Stereo C1-C5'), 8.04, 10.89, 'highpass=f=35'], brassA2: [FS(616540, 'Vanyamba', 'Detuned Brass Stereo C1-C5'), 40.04, 42.89, 'highpass=f=35'], brassD3: [FS(616540, 'Vanyamba', 'Detuned Brass Stereo C1-C5'), 60.04, 62.89, 'highpass=f=35'], brassF3: [FS(616540, 'Vanyamba', 'Detuned Brass Stereo C1-C5'), 68.04, 70.89, 'highpass=f=35'], brassC4: [FS(616540, 'Vanyamba', 'Detuned Brass Stereo C1-C5'), 100.04, 102.89, 'highpass=f=35'], brassE4: [FS(616540, 'Vanyamba', 'Detuned Brass Stereo C1-C5'), 116.04, 118.89, 'highpass=f=35'],
  // organs: two toccatas as they were played in two churches, and single pipes of a third
  bach: [BY('Schenk_Bach', 'J. S. Bach, Toccata and Fugue in D minor, church of Albshausen', 'Bach,_Toccata_und_Fuge_d-moll_BWV_565,_Norbert_Schenk.mp3'), 0, 23.75, 'highpass=f=28,bass=g=-3:f=75,treble=g=3:f=2500'],
  widoropen: [BY('Schenk_Widor', 'C.-M. Widor, Toccata of the fifth organ symphony, church of Steindorf', 'Widor,_Orgelsinfonie_Nr._5_f-moll,_Toccata,_Norbert_Schenk.mp3'), 0, 3.4, 'highpass=f=28,treble=g=2:f=2500'],
  widor: [BY('Schenk_Widor', 'C.-M. Widor, Toccata of the fifth organ symphony, church of Steindorf', 'Widor,_Orgelsinfonie_Nr._5_f-moll,_Toccata,_Norbert_Schenk.mp3'), 29.95, 47.35, 'highpass=f=28,treble=g=2:f=2500'],
  widorchord: [BY('Schenk_Widor', 'C.-M. Widor, Toccata of the fifth organ symphony, church of Steindorf', 'Widor,_Orgelsinfonie_Nr._5_f-moll,_Toccata,_Norbert_Schenk.mp3'), 286.95, 288.45, 'highpass=f=28,treble=g=2:f=2500'], // (one full chord out of the same playing: B major, held)
  pipePDs1: [VC('Rode_Pedal_Ds1', 'Pipe organ, loud, pedal D#2'), 0, 6.5, 'highpass=f=30'],
  pipePA1: [VC('Rode_Pedal_A1', 'Pipe organ, loud, pedal A2'), 0, 6.5, 'highpass=f=30'],
  pipeDs2: [VC('Rode_Man3Open_Ds2', 'Pipe organ, loud, D#3'), 0, 6.5, 'highpass=f=30'],
  pipeA2: [VC('Rode_Man3Open_A2', 'Pipe organ, loud, A3'), 0, 6.5, 'highpass=f=30'],
  pipeDs3: [VC('Rode_Man3Open_Ds3', 'Pipe organ, loud, D#4'), 0, 6.5, 'highpass=f=30'],
  pipeFs3: [VC('Rode_Man3Open_Fs3', 'Pipe organ, loud, F#4'), 0, 6.5, 'highpass=f=30'],
  pipeA3: [VC('Rode_Man3Open_A3', 'Pipe organ, loud, A4'), 0, 6.5, 'highpass=f=30'],
  pipeDs4: [VC('Rode_Man3Open_Ds4', 'Pipe organ, loud, D#5'), 0, 6.5, 'highpass=f=30'],
  pipeFs4: [VC('Rode_Man3Open_Fs4', 'Pipe organ, loud, F#5'), 0, 6.5, 'highpass=f=30'],
  pipeA4: [VC('Rode_Man3Open_A4', 'Pipe organ, loud, A5'), 0, 6.5, 'highpass=f=30'],
};
const DIR = `${import.meta.dirname}/takes/`, kept = new Map();
export function take(name) {
  if (!kept.has(name)) { const r = spawnSync('ffmpeg', ['-v', 'error', '-i', `${DIR}${name}.ogg`, '-ac', '1', '-ar', `${SR}`, '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }); if (r.status) throw new Error(`${name}: ${r.stderr}`); kept.set(name, new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + r.stdout.length))); }
  return kept.get(name).slice();
}
if (process.argv[1] === import.meta.filename && process.argv.includes('--cut')) {
  const from = process.argv[process.argv.indexOf('--cut') + 1]; mkdirSync(DIR, { recursive: true });
  for (const [name, [src, a, b, how = 'highpass=f=45']] of Object.entries(TAKES)) {
    const f = [`${from}/${src.file}.ogg`, `${from}/${src.file}.mp3`, `${from}/${src.file}.wav`].find((q) => existsSync(q)); if (!f) { console.log('missing', name, src.file); continue; }
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-ss', `${a}`, '-to', `${b}`, '-i', f, '-map_metadata', '-1', '-ac', '1', '-ar', '44100', '-af', how, '-c:a', 'libvorbis', '-q:a', '6', '-fflags', '+bitexact', '-flags:a', '+bitexact', `${DIR}${name}.ogg`]); if (r.status) console.log(name, String(r.stderr));
  }
}

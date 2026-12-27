// Three brass players at the mouth of the alley by the Amory Street stop, where the two walls give the sound back.
import { board, dressed, plain, sign, slide, sousaphone, sway, toward, trombone, trumpet } from './props-more.js';

const PLAYERS = [[-613.1, -144.6, 'trumpet'], [-611.6, -144.9, 'sousaphone'], [-610.1, -144.4, 'trombone']];
const BAND = (seed, over) => plain(seed, { top: { kind: 'vest', color: 0x27344f, under: 0xe7e5e0, accent: 0x27344f }, bottom: { kind: 'trousers', color: 0x222327 }, scarf: 0xc79a37, headphones: null, ...over });
const EARS = [[-614, -141.7, 'clap'], [-612.4, -141.4, 'stand'], [-611.2, -141.2, 'phone'], [-609.4, -141.5, 'cheer'], [-608.3, -142.1, 'arms']];
const pos = (n) => ((n * 7 + ((n * n) % 5)) % 6) / 6; // where the slide is for note n

export default {
  id: 'brass', title: 'Low Brass Expectations', at: { x: -611.5, z: -143, r: 5 },
  open: (hours, day) => day % 2 === 1 ? (hours >= 11.5 && hours < 19) : (hours >= 16 && hours < 20.5),
  way: [[-616, -141], [-640, -143.8]],
  pictures: { name: sign(300, 170, '#26272b', [['LOW BRASS', 0.42, 0.24, '#f0c24a'], ['EXPECTATIONS', 0.7, 0.22, '#f0c24a'], ['WE ALSO DO PARKING DISPUTES', 0.88, 0.085, '#f1ead6']], { border: '#f0c24a' }) },
  props(kit) {
    const at = PLAYERS.map(([x, z]) => ({ x, z, h: Math.PI + (x + 611.6) * 0.12 }));
    trumpet(kit, at[0]); sousaphone(kit, at[1]); trombone(kit, at[2]);
    this.slide = slide(kit, at[2]);
    board(kit, { x: -614.0, z: -144.2, h: Math.PI - 0.35 }, { w: 0.9, h: 0.5, y: 0.5, pic: 'name' });
  },
  people: [
    ...PLAYERS.map(([x, z], i) => ({ x, z, h: Math.PI + (x + 611.6) * 0.12, pose: 'horn', role: 'player', look: BAND(900 + i, i === 1 ? { headwear: { kind: 'beanie', color: 0xc79a37, pompom: true } } : {}) })),
    ...EARS.map(([x, z, pose], i) => ({ x, z, h: toward(x, z, -611.6, -144.8), pose, role: 'listener', look: dressed(930 + i) })),
  ],
  step(s, out) { // the slide: a few positions, each held for a beat
    const x = PLAYERS[2][0], z = PLAYERS[2][1], h = Math.PI + (x + 611.6) * 0.12, b = s * 1.5, k = Math.floor(b), u = Math.min(1, (b - k) * 4), d = 0.4 * (pos(k) + (pos(k + 1) - pos(k)) * u) * 0.9 + 0.01 * sway(s, 0.4);
    out.prop(this.slide, x - Math.sin(h) * d, 0, z - Math.cos(h) * d, h);
  },
  talk: [
    { x: -611.6, z: -142.6, r: 1.9, hint: 'shout over the tuba', who: 'Low Brass Expectations', lines: [
      'WHAT? NO, IT IS A SOUSAPHONE. EVERYBODY SAYS TUBA.',
      'We play for free. We stop for money.',
      'The trolley hums a B flat when it leaves. We tune to that.',
      'The people upstairs asked for something quieter. We offered them the same thing, but slower.'] },
  ],
};

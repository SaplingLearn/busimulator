// A guitar on the wide south sidewalk of Kenmore Square, its back to the wall, a ring of listeners before it.
// The place: 4 m off the walking line, between two lamps (measured on the drawn street).
import { amp, board, dog, dressed, guitar, openCase, plain, sign, toward } from './props-more.js';

const ME = { x: 1067.4, z: 149.9, h: 0.04 };
const RING = [[-62, 2.7, 'arms'], [-40, 3.1, 'stand'], [-17, 2.9, 'phone'], [-4, 3.5, 'clap'], [19, 3, 'wait'], [41, 3.2, 'talk'], [58, 2.8, 'clap']];

export default {
  id: 'busker', title: 'Four chords at Kenmore', at: { x: 1067.4, z: 148, r: 6 },
  open: (hours, day) => day % 2 === 0 ? hours >= 11 && hours < 21 : hours >= 16 && hours < 22,
  way: [[1073.5, 145.9], [1099, 143.6]],
  pictures: { name: sign(200, 260, '#f1ead6', [['THE', 0.24, 0.13], ['DELAYED', 0.43, 0.16, '#a8322d'], ['SIGNALS', 0.61, 0.16, '#a8322d'], ['A BAND OF ONE', 0.77, 0.08], ['THE OTHERS ARE LATE', 0.89, 0.07]], { border: '#26272b' }) },
  props(kit) {
    guitar(kit, ME);
    openCase(kit, { x: 1067.5, z: 148.45, h: 0.1 });
    amp(kit, { x: 1068.6, z: 150.2, h: -0.1 });
    board(kit, { x: 1065.9, z: 150.0, h: 0.25 }, { w: 0.6, h: 0.78, y: 0.45, pic: 'name' });
    dog(kit, { x: 1068.55, z: 149.2, h: 0.5 }, { color: 0x8a6a48, light: 0xd9cbb0, lies: true, s: 0.95 });
  },
  people: [
    { ...ME, pose: 'strum', role: 'player', look: plain(41, { hair: { style: 'curly', color: 0x3d2b1f }, beard: true, headwear: { kind: 'bucket', color: 0x5b6240 }, top: { kind: 'flannel', color: 0xa65a32, accent: 0x8a4a28 }, bottom: { kind: 'jeans', color: 0x2e3c58 } }) },
    ...RING.map(([a, r, pose], i) => { const t = (a * Math.PI) / 180, x = ME.x + Math.sin(t) * r, z = ME.z - Math.cos(t) * r; return { x, z, h: toward(x, z, ME.x, ME.z), pose, role: 'listener', look: dressed(700 + i) }; }),
  ],
  talk: [
    { x: 1067.45, z: 147.6, r: 2, hint: 'listen', who: 'The Delayed Signals', gift: { kind: 'button', id: 'delayed-signals', say: 'You get a button: THE DELAYED SIGNALS.' }, lines: [
      'I know four chords. Kenmore has not noticed yet.',
      'This next one is about waiting for the trolley. It has eleven verses. So does the wait.',
      'A request is a dollar. Not playing it is five.',
      'The dog is the manager. He takes fifteen percent, in sausage.',
      'Somebody left one sock in the case. I am hoping for the other one tomorrow.'] },
  ],
};

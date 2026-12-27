// Late in the evening the alarm goes off in the dormitory towers and everybody stands on the sidewalk with what they saved:
// at the kerb, and across from there between the posts of the builders' covered walkway (src/warren-works.js). The way under it stays free.
import { clipboard, dressed, plain, sign } from './props-more.js';

/** The z at x of the line o metres out from the towers' wall; the walkway's posts stand at 3.7, the kerb is at 5.5. */
const Z = (x, o) => 43.48 + (0.16147 * (x - 206.92 - 0.16147 * o)) / 0.98684 - 0.98684 * o;
const KERB = 5.0, DECK = 3.2;
const S = Math.PI, SLEEPY = [[0x86a8cc, 0x86a8cc], [0xd89aa6, 0xd89aa6], [0xe7e5e0, 0x8fa18a], [0xc79a37, 0x3c3f45], [0x9a8fbd, 0x9a8fbd], [0x6a2430, 0xa7a9ad]];
const pyjama = (seed, k, over = {}) => plain(seed, { top: { kind: 'longsleeve', color: SLEEPY[k % 6][0] }, bottom: { kind: 'joggers', color: SLEEPY[k % 6][1] }, shoes: { color: [0xd89aa6, 0x86a8cc, 0xdcd2bd][k % 3], sole: 0xe3e1dc }, headwear: null, scarf: null, headphones: null, ...over });
const robe = (seed, color, over = {}) => plain(seed, { top: { kind: 'coat', color, accent: 0xe7e5e0 }, bottom: { kind: 'leggings', color: 0xe2b08c }, shoes: { color: 0xe7e5e0, sole: 0xe3e1dc }, headwear: null, scarf: null, headphones: null, ...over });
// [x, metres from the wall, heading, pose, look]
const OUT = [
  [230.1, KERB, S - 0.2, 'hold', robe(601, 0xe7e5e0)],                    // saved the fish
  [238.9, KERB, S + 0.1, 'hold', pyjama(602, 0)],                          // saved the waffle iron
  [239.75, KERB, S + 0.5, 'arms', pyjama(603, 1)],
  [246.1, KERB, S - 0.4, 'phone', pyjama(604, 2)],
  [247.3, KERB, S + 0.9, 'talk', robe(605, 0x34508f)],
  [248.5, KERB, S, 'arms', dressed(606)],                                 // was still out anyway
  [255.2, KERB, S - 0.7, 'hold', pyjama(607, 3)],                         // saved the cactus
  [256.5, KERB, S + 0.9, 'talk', pyjama(608, 4)],
  [230.4, DECK, 0.5, 'hold', plain(609, { height: 1.02, top: { kind: 'vest', color: 0xe2762f, under: 0x3c3f45 }, bottom: { kind: 'joggers', color: 0x222327 } })], // the resident assistant
  [239.6, DECK, 0.2, 'sitStep', null], [242.2, DECK, -0.7, 'call', pyjama(611, 5)], [246.6, DECK, 0.6, 'arms', robe(612, 0x8fa18a)], [248.0, DECK, -0.7, 'talk', pyjama(613, 1)],
  [254.6, DECK, 0.1, 'phone', pyjama(614, 0)], [257.4, DECK, 0, 'wait', dressed(615)],
].filter((o) => o[4]);
const held = (i) => ({ x: OUT[i][0], z: Z(OUT[i][0], OUT[i][1]), h: OUT[i][2] });

export default {
  id: 'firealarm', title: 'It was popcorn', at: { x: 243.5, z: 43.9, r: 15 },
  open: (hours, day) => day % 7 !== 6 && (hours >= 21 && hours < 23.75),
  way: [[226, Z(226, 4.9)], [205, Z(205, 4.9)]],
  pictures: { list: sign(170, 220, '#f4f1e8', [['ALARMS THIS', 0.16, 0.09], ['WEEK', 0.28, 0.09], ['POPCORN 4', 0.47, 0.12, '#a8322d'], ['TOAST 2', 0.63, 0.12, '#a8322d'], ['HAIR 1', 0.79, 0.12, '#a8322d'], ['FIRE 0', 0.94, 0.12, '#2e4a38']], { border: '#26272b' }) },
  props(kit) {
    kit.put(held(0), (p) => { p.tube(0.09, 0.14, 0.1, 10, 0, 1.0, -0.36, 0xbfdcec); p.tube(0.14, 0.1, 0.1, 10, 0, 1.1, -0.36, 0xd8ecf4, { open: true }); p.box(0.02, 0.035, 0.06, 0.03, 1.09, -0.4, 0xe2762f); p.box(0.01, 0.045, 0.03, 0.03, 1.085, -0.36, 0xe2762f); });
    kit.put(held(1), (p) => { p.tube(0.15, 0.15, 0.06, 12, 0, 1.03, -0.36, 0x9ea3a6); p.tube(0.15, 0.15, 0.05, 12, 0, 1.09, -0.36, 0x26272b); p.box(0.04, 0.03, 0.14, 0, 1.08, -0.55, 0x26272b); p.pole([0.1, 1.05, -0.24], [0.16, 0.35, -0.12], 0.006, 0x26272b); });
    kit.put(held(6), (p) => { p.tube(0.07, 0.1, 0.13, 8, 0, 1.0, -0.35, 0xa65a32); p.tube(0.06, 0.055, 0.26, 7, 0, 1.13, -0.35, 0x3f7a4a); p.pole([0.05, 1.22, -0.35], [0.12, 1.24, -0.35], 0.022, 0x3f7a4a); p.pole([0.12, 1.24, -0.35], [0.12, 1.33, -0.35], 0.022, 0x3f7a4a); p.ball(0.025, 0, 1.4, -0.35, 0xd94c5c, {}); });
    clipboard(kit, held(8));
    kit.put({ x: 229.0, z: Z(229.0, 4.7), h: 0.16 * -1, solid: { w: 0.55, d: 0.3 } }, (p) => { p.pole([0, 0, 0], [0, 1.15, 0], 0.02, 0x7f8389); p.box(0.4, 0.03, 0.3, 0, 0, 0, 0x3c3f45); p.box(0.44, 0.57, 0.02, 0, 0.95, -0.02, 0xffffff, { pic: 'list' }); });
    kit.put({ x: 245.0, z: Z(245.0, 4.95), h: 0, solid: { w: 0.55, d: 0.4 } }, (p) => { // a laundry basket, and who was in it
      p.tube(0.22, 0.28, 0.3, 8, 0, 0, 0, 0xe7e5e0, { open: true }); p.tube(0.25, 0.25, 0.02, 8, 0, 0.22, 0, 0x9a8fbd); p.ball(0.12, 0.05, 0.27, 0.02, 0x34508f, { sy: 0.5 }); p.ball(0.1, -0.02, 0.33, -0.08, 0x3c3f45, {}); for (const s of [-1, 1]) { p.box(0.05, 0.07, 0.02, -0.02 + s * 0.06, 0.39, -0.08, 0x3c3f45, { rz: s * -0.3 }); p.box(0.018, 0.012, 0.01, -0.02 + s * 0.035, 0.345, -0.18, 0xf0c24a, { glow: 1 }); }
    });
    // the lamp of the alarm, on the board of the walkway: it jumps in and out of it as it flashes
    kit.put({ x: 243.9, z: Z(243.9, 3.88), h: -0.16 }, (p) => p.box(0.2, 0.28, 0.06, 0, 3.45, 0, 0xa8322d));
    this.flash = kit.put({ x: 243.9, z: Z(243.9, 3.93), h: -0.16, moves: true }, (p) => p.box(0.15, 0.1, 0.05, 0, 0, 0, 0xffffff, { glow: 1 }));
  },
  people: OUT.map(([x, off, h, pose, look]) => ({ x, z: Z(x, off), h, pose, role: 'resident', look })),
  step(s, out) { out.prop(this.flash, 243.9, s % 1.1 < 0.14 ? 3.54 : -9, Z(243.9, 3.93), -0.16); },
  talk: [
    { x: 231.1, z: Z(231.1, 4.5), r: 1.8, hint: 'ask what happened', who: 'The resident assistant', lines: [
      'Popcorn. Fourth time this week. It is only Tuesday in spirit.',
      'The button says two minutes thirty. The button is a liar.',
      'Everybody is out. Everybody was already awake. Nobody was studying.'] },
    { x: 239.3, z: Z(239.3, 4.35), r: 1.6, hint: 'ask about the waffle iron', who: 'Fifth floor', lines: [
      'They said take only what matters.',
      'My roommate is still up there. The waffle iron has a warranty.',
      'I have an exam at eight. This is the most I have slept all week.'] },
    { x: 255.4, z: Z(255.4, 4.3), r: 1.6, hint: 'ask about the cactus', who: 'Ninth floor', lines: [
      'His name is Gerald. He has been through six of these.',
      'He does not like crowds. You can tell by the spikes.'] },
  ],
};

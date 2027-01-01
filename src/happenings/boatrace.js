// The boat race, seen from the landing: people along the wall who clap when a boat goes by, a board, and somebody with a clipboard.
// The boats themselves and when they start: src/regatta.js. Which days: src/year.js (Thursdays; by the calendar in October too).
import { RACE, nearest } from '../regatta.js';
import { FEASTS, feast } from '../year.js';
import { basket, blanket, board, clipboard, dressed, plain, sign } from './props-more.js';

const WALL = [[269.6, 'stand'], [270.9, 'phone'], [273.4, 'talk'], [274.4, 'stand'], [277.0, 'arms'], [279.3, 'wait'], [280.2, 'stand'], [283.1, 'arms']], AT = -160.35, LOUD = ['clap', 'phone', 'cheer', 'clap', 'clap', 'wave', 'cheer', 'clap'];
const HEAR = 88; // m: so near the boats come by there (they keep to the middle of the river)

export default {
  id: 'boatrace', title: 'The boat race', at: { x: 275, z: -157, r: 11 }, seasons: FEASTS.race.seasons,
  open: (hours, day) => hours >= RACE.from && hours < RACE.to && feast('race', day),
  way: [[288, -155], [318, -152.6]],
  keep: [], // (the bank belongs to everybody on all other days)
  pictures: { board: sign(300, 200, '#1f4a52', [['RIVER RACE', 0.52, 0.3, '#fff8ea'], ["FROM TWO O'CLOCK", 0.8, 0.15, '#e0b23a']], { border: '#e0b23a' }) },
  props(kit) {
    board(kit, { x: 269.4, z: -154.6, h: 0.45 }, { w: 1.15, h: 0.76, pic: 'board' });
    clipboard(kit, { x: 271.6, z: -155.2, h: 0.1 });
    blanket(kit, { x: 276.6, z: -153.2, h: 0.1 }); basket(kit, { x: 278.1, z: -152.9, h: 0.6 });
  },
  people: [
    { x: 271.6, z: -155.2, h: 0.1, pose: 'hold', role: 'host', look: plain(1401, { headwear: { kind: 'cap', color: 0xe7e5e0 }, top: { kind: 'vest', color: 0xe0b23a, under: 0x2f6f8f } }) },
    ...WALL.map(([x, pose], i) => ({ x, z: AT + 0.02 * (x - 270), h: i % 3 === 2 ? 0.25 : -0.12, pose, role: 'on the wall', look: dressed(1410 + i) })),
    { x: 276.2, z: -153.1, h: 0.15, pose: 'cross', role: 'on the blanket', look: dressed(1430, { bag: null, hand: null }) },
    { x: 277.0, z: -153.2, h: -0.05, pose: 'cross', role: 'on the blanket', look: dressed(1431, { bag: null, hand: null }) },
  ],
  step(s, out) { // whoever stands at the wall claps when a boat is near, one a little sooner than the other
    const d = nearest(275, -161); for (let i = 0; i < WALL.length; i++) { const p = this.people[1 + i]; out.person(1 + i, p.x, p.z, p.h, d < HEAR + ((i * 5) % 8) ? LOUD[i] : WALL[i][1], 0); }
  },
  talk: [{ x: 271.5, z: -156.5, r: 1.8, hint: 'ask who is winning', who: 'The one with the clipboard', lines: [
    'Eight boats, twelve seconds between them. The clock decides. I only hold the board.',
    'Watch the orange ones. They started next to last, and they have noticed.',
    'If you are out in a boat yourself: they steer round you. They do not enjoy it.'] }],
};

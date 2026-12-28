// A library book that is due, from a bench across the avenue from the three towers to the return box at the big library's front door.
import { letter } from '../happenings/sheet.js';
import { before } from './things.js';

const SEAT = { x: 268.695, z: 8.997, h: -0.167 }, BOX = { x: -36, z: -84.45, h: Math.PI - 0.154 };

export default {
  id: 'book', title: 'Returned, slightly late', blurb: 'Hal has a book that is due and legs that are not willing.', hours: [8, 23],
  carry: 'book',
  ask: { line: 'This book is due today, and I sat down for the first time since Monday. Could you take it back?', yes: 'Take the book back' },
  go: 'The return box is by the front door of the library. Don’t read the end. It is a cookbook, but still.',
  back: 'Then I’ll get up. Not now. But I’ll get up.',
  after: 'I have taken out another one. It is about getting up.',
  places: [
    { id: 'giver', who: 'Hal, on the bench', x: SEAT.x, z: SEAT.z, r: 2, talk: { ...before(SEAT.x, SEAT.z, SEAT.h, 0.95), r: 1.9 }, sign: { x: SEAT.x, z: SEAT.z, y: 1.95 },
      people: [{ ...SEAT, pose: 'sitLegs', as: 'hal', look: { hand: null, bag: null } }],
      props(kit, s) { kit.put({ x: SEAT.x + 0.42, z: SEAT.z + 0.07, h: SEAT.h + 0.3, y: 0.47, small: true, moves: true, on: () => !s.mine() && !s.isDone() }, (p) => { p.box(0.17, 0.03, 0.235, 0, 0, 0, 0x2f5d86); p.box(0.16, 0.012, 0.225, 0.006, 0.009, 0, 0xf1ead8); }); } },
    { id: 'box', who: 'The return box', x: BOX.x, z: BOX.z, r: 2, talk: { ...before(BOX.x, BOX.z, BOX.h, 0.95), r: 1.9 }, sign: { ...BOX, y: 1.95 },
      props(kit) {
        kit.put({ ...BOX, solid: { w: 0.82, d: 0.66 } }, (p) => {
          const C = 0x35607c, D = 0x27485e; p.box(0.76, 0.06, 0.6, 0, 0, 0, 0x2b2e31); p.box(0.8, 1.05, 0.64, 0, 0.06, 0, C); p.box(0.8, 0.24, 0.42, 0, 1.11, 0.11, C); p.box(0.84, 0.035, 0.5, 0, 1.35, 0.1, D);
          p.quad([0.4, 1.11, -0.32], [-0.4, 1.11, -0.32], [-0.4, 1.35, -0.1], [0.4, 1.35, -0.1], D); p.quad([0.31, 1.15, -0.29], [-0.31, 1.15, -0.29], [-0.31, 1.3, -0.153], [0.31, 1.3, -0.153], 0x15191c); // the flap
          for (const s of [-1, 1]) p.tri(s > 0 ? [0.4, 1.11, -0.1] : [-0.4, 1.11, -0.32], s > 0 ? [0.4, 1.11, -0.32] : [-0.4, 1.11, -0.1], [s * 0.4, 1.35, -0.1], C, 0);
          p.box(0.56, 0.3, 0.012, 0, 0.62, -0.325, 0xffffff, { pic: 'box' }); p.box(0.05, 0.05, 0.03, 0.28, 0.4, -0.33, 0xc9ccd0);
        });
      },
      pictures: { box: { w: 224, h: 120, paint(g, w, h) { g.fillStyle = '#f4f6f4'; g.fillRect(0, 0, w, h); letter(g, 'BOOKS', w / 2, 18, 36, '#27485e', { align: 0.5, shaky: 0 }); letter(g, 'IN HERE', w / 2, 72, 26, '#27485e', { align: 0.5, shaky: 0 }); } } },
      idle: { hint: 'Read the label', who: 'The return box', line: 'BOOKS IN HERE. Below, in pencil: not sandwiches. Below that: sorry.' } },
  ],
  steps: [
    { at: 'box', todo: 'Take Hal’s book to the return box at the library', hint: 'Return the book', say: { who: 'The return box', line: 'Clonk. A light goes green. It was due in 2011.' } },
  ],
};

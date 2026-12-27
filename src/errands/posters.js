// Three posters for three boards: one round the corner, one on the mall south of the avenue, one at the square in the east.
import { letter } from '../happenings/sheet.js';
import { before, board } from './things.js';

const SAM = { x: 505, z: 43, h: Math.PI - 0.16 };
const BOARDS = [{ id: 'west', x: 470.4, z: 41.6, h: -0.15 }, { id: 'mall', x: 610, z: 104.4, h: 2.94 }, { id: 'square', x: 923.9, z: 100.6, h: 0.29 }];
const TODO = ['Put up a poster on the board west of the park', 'Put up a poster on the board south of the avenue', 'Put up a poster on the board at the square'];

const paper = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(40,40,40,.35)'; for (let i = 0; i < 4; i++) g.fillRect(x + 8, y + h * 0.42 + i * h * 0.13, (w - 16) * (i % 2 ? 0.7 : 1), 3); g.fillStyle = '#c23b2e'; g.fillRect(x + w / 2 - 4, y + 3, 8, 8); };
const papers = { w: 420, h: 306, paint(g, w, h) {
  g.fillStyle = '#bd8f5b'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(90,60,30,.25)'; for (let i = 0; i < 260; i++) g.fillRect((i * 97) % w, (i * 61) % h, 2, 2);
  paper(g, 14, 20, 92, 118, '#f2efe4'); letter(g, 'ROOM', 60, 38, 17, '#33403a', { align: 0.5 }); paper(g, 22, 160, 84, 108, '#f0d774'); letter(g, 'BIKE', 64, 176, 17, '#33403a', { align: 0.5 });
  paper(g, 316, 16, 88, 104, '#cfe3ea'); letter(g, 'CHESS', 360, 34, 15, '#2b4a63', { align: 0.5 }); paper(g, 310, 150, 96, 126, '#f2efe4'); letter(g, 'LOST', 358, 166, 19, '#a8442f', { align: 0.5 }); letter(g, 'ONE SOCK', 358, 190, 11, '#a8442f', { align: 0.5 });
} };
const poster = { w: 210, h: 280, paint(g, w, h) {
  g.fillStyle = '#e9b93b'; g.fillRect(0, 0, w, h); g.fillStyle = '#23405a'; g.fillRect(0, h - 66, w, 66);
  letter(g, 'THE SPOON', w / 2, 18, 25, '#23405a', { align: 0.5 }); letter(g, 'CHOIR', w / 2, 52, 32, '#a8442f', { align: 0.5 });
  g.fillStyle = '#f7f3e8'; for (let i = 0; i < 5; i++) { const x = 33 + i * 36, y = 112 + (i % 2) * 14; g.beginPath(); g.ellipse(x, y + 12, 11, 16, 0, 0, 7); g.fill(); g.fillRect(x - 3, y + 24, 6, 58); }
  letter(g, 'FRIDAY 8', w / 2, h - 52, 25, '#f7f3e8', { align: 0.5 }); letter(g, 'BRING A SPOON', w / 2, h - 20, 11, '#f7f3e8', { align: 0.5 });
} };

export default {
  id: 'posters', title: 'The Spoon Choir', blurb: 'Three posters, three boards, and most of the avenue between them.', hours: [9, 21],
  carry: 'roll', any: true,
  ask: { line: 'Three posters, three boards, one bad knee. Would you put them up for the Spoon Choir?', yes: 'Take the posters' },
  go: 'One is just down the street, one south of the avenue, one at the square. In any order you like.',
  back: 'Fair enough. We’ll sing loudly instead.',
  after: 'Four people came. That is a third more than last time.',
  places: [
    { id: 'giver', who: 'Sam, of the Spoon Choir', x: SAM.x, z: SAM.z, r: 2.5, talk: { ...before(SAM.x, SAM.z, SAM.h, 1), r: 2.1 }, sign: { ...SAM, y: 2.3 },
      people: [{ ...SAM, pose: 'stand', role: 'host', as: 'sam', look: { top: { kind: 'sweater', color: 0xd9a531 } } }],
      props(kit) { kit.put({ x: SAM.x + 0.6, z: SAM.z - 0.1, h: SAM.h, solid: { r: 0.17 } }, (p) => { p.tube(0.13, 0.15, 0.34, 10, 0, 0, 0, 0x4a5b52); for (const [x, z, t] of [[-0.04, 0.02, 0.06], [0.05, -0.03, -0.08]]) p.tube(0.04, 0.04, 0.7, 7, x, 0.05, z, 0xf4efe2, { rz: t }); }); } },
    ...BOARDS.map((b, k) => ({ id: b.id, who: 'The board', x: b.x, z: b.z, r: 2, talk: { ...before(b.x, b.z, b.h, 0.8), r: 1.9 }, sign: { x: b.x, z: b.z, y: 2.4 }, pictures: { papers, poster },
      props(kit, s) { board(kit, { x: b.x, z: b.z, h: b.h }, 'papers'); const q = before(b.x, b.z, b.h, 0.028); kit.put({ ...q, h: b.h, y: 0.86, moves: true, far: 120, on: () => s.put(k) }, (p) => p.sheet([[0.31, 0, 0], [-0.31, 0, 0], [-0.31, 0.83, 0], [0.31, 0.83, 0]], 0xffffff, { pic: 'poster', one: true })); },
      idle: { hint: 'Read the board', who: 'The board', line: ['A room, a bike, a chess club, and one sock, lost. It is a left one.', 'Somebody has a bike to sell. Somebody else has written: that is my bike.', 'The chess club meets on Thursdays. Under it: we lost.'][k] } })),
  ],
  says: [{ who: 'The board', line: 'It hangs straight. Nearly. Two to go.' }, { who: 'The board', line: 'Somebody stops and reads it to the end. One to go.' }, { who: 'The board', line: 'That was the last. On Friday the Spoon Choir will sing for a full house, or for you.' }],
  steps: BOARDS.map((b, k) => ({ at: b.id, todo: TODO[k], hint: 'Put up a poster' })),
};

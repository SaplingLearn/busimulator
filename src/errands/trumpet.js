// A trumpet that was left behind at the student union, for a rehearsal in the arts building to the west.
import { trumpetCase, before } from './things.js';

const INES = { x: -108.5, z: -58.7, h: Math.PI - 0.16 }, CASE = { x: -109.15, z: -58.75, h: 0.4 }, LENA = { x: -524, z: -121.5, h: Math.PI - 0.16 };

export default {
  id: 'trumpet', title: 'The missing trumpet', blurb: 'A rehearsal in the west has everything but a trumpet. The trumpet is in the east.', hours: [9, 21],
  carry: 'case',
  ask: { line: 'My sister left her trumpet here, and they rehearse in the arts building. I have an exam. Could you?', yes: 'Carry the trumpet' },
  go: 'Down the avenue to the west, before the arts building. You’ll hear them. If you don’t, it’s because of the trumpet.',
  back: 'Then I’ll take it to my exam. It’s a listening test anyway.',
  after: 'She called to say thank you. She held the trumpet to the phone. I passed, by the way.',
  places: [
    { id: 'giver', who: 'Ines, with a case', x: INES.x, z: INES.z, r: 2.5, talk: { ...before(INES.x, INES.z, INES.h, 1), r: 2.1 }, sign: { ...INES, y: 2.3 },
      people: [{ ...INES, pose: 'wait', role: 'host', as: 'ines' }],
      props(kit, s) { kit.put({ ...CASE, moves: true, far: 90, on: () => !s.mine() && !s.isDone() }, (p) => trumpetCase(p, 0.27)); } },
    { id: 'rehearsal', who: 'Lena, second trumpet', x: LENA.x, z: LENA.z, r: 2.5, talk: { ...before(LENA.x, LENA.z, LENA.h, 1), r: 2.1 }, sign: { ...LENA, y: 2.3 },
      people: [{ ...LENA, pose: 'cross', role: 'host', as: 'lena' }],
      props(kit, s) {
        kit.put({ x: LENA.x + 0.95, z: LENA.z + 0.1, h: LENA.h, solid: { r: 0.22 } }, (p) => { // a music stand
          for (let k = 0; k < 3; k++) { const a = k * 2.09; p.pole([0, 0.16, 0], [Math.sin(a) * 0.26, 0.01, Math.cos(a) * 0.26], 0.01, 0x2b2d30); } p.pole([0, 0.14, 0], [0, 1.02, 0], 0.012, 0x2b2d30);
          p.box(0.48, 0.32, 0.015, 0, 1.0, 0, 0x2b2d30, { rx: -0.35 }); p.box(0.4, 0.27, 0.006, 0, 1.03, 0.014, 0xf6f3ea, { rx: -0.35 });
        });
        kit.put({ x: LENA.x - 0.62, z: LENA.z - 0.05, h: 1.1, moves: true, far: 90, on: () => s.isDone() }, (p) => trumpetCase(p, 0.27));
      },
      idle: { when: 'done', hint: 'Talk', who: 'Lena, second trumpet', line: 'We play again on Friday. Come if you like loud things.' } },
  ],
  steps: [
    { at: 'rehearsal', todo: 'Carry the trumpet to the rehearsal at the arts building', hint: 'Hand over the trumpet', say: { who: 'Lena, second trumpet', line: 'There it is! We have rehearsed for an hour without it. It was the best hour so far.' } },
  ],
};

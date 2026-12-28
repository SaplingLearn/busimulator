// Keys that somebody left on a bench by the river, a run to the west of the footbridge.
import { keyRing, before } from './things.js';

const GUS = { x: 80.1, z: -130.4, h: 1.5 }, SEAT = { x: -182.4, z: -223.22, h: 0 };

export default {
  id: 'keys', title: 'Not these', blurb: 'Gus ran along the river. The keys did not run back.', hours: [7, 20],
  carry: [null, 'keys'],
  ask: { line: 'I ran along the river, and my keys did not come back with me. I am too tired to look. Would you?', yes: 'I’ll look for the keys' },
  go: 'Over the footbridge and west along the water. I stretched at a bench. I remember because it hurt.',
  back: 'Never mind. I’ll stay here and be locked out in the sun.',
  after: 'I have tied them to my shoe. Now I sound like a sleigh.',
  places: [
    { id: 'giver', who: 'Gus, out of breath', x: GUS.x, z: GUS.z, r: 2.5, talk: { ...before(GUS.x, GUS.z, GUS.h, 1), r: 2.1 }, sign: { ...GUS, y: 2.3 },
      people: [{ ...GUS, pose: 'knees', role: 'host', as: 'gus', look: { top: { kind: 'tank', color: 0x2f8f6b }, bottom: { kind: 'shorts', color: 0x22262b }, bag: null, hand: null } }] },
    { id: 'bench', who: '', x: SEAT.x, z: SEAT.z, r: 2, talk: { ...before(SEAT.x, SEAT.z, SEAT.h, 0.8), r: 1.9 }, sign: { x: SEAT.x, z: SEAT.z, y: 1.3 }, keep: [{ x: SEAT.x, z: SEAT.z, r: 1.2 }],
      props(kit, s) { kit.put({ ...SEAT, z: SEAT.z + 0.02, y: 0.475, h: 0.6, moves: true, far: 60, on: () => !s.isDone() && s.step() < 1 }, (p) => keyRing(p, 0.012)); },
      idle: { when: 'before', hint: 'Look at the keys', who: 'On the bench', line: 'A bunch of keys. The tag says: NOT THESE.' } },
  ],
  steps: [
    { at: 'bench', todo: 'Look for the keys on a bench by the river', hint: 'Take the keys', say: { who: 'On the tag', line: 'NOT THESE.', note: 'You take the keys.' } },
    { at: 'giver', todo: 'Bring the keys back to Gus, before the footbridge', hint: 'Give back the keys', say: { who: 'Gus', line: 'My keys! The tag is so that thieves lose heart. Works on me every morning.' } },
  ],
};

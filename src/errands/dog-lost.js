// Biscuit, a small brown dog, went over the avenue to where it smells of pizza. His owner is behind the chapel.
import { before } from './things.js';

const OWNER = { x: 101, z: -104, h: 2.7 }, HOME = { x: 101.75, z: -103.45, h: 2.7 }, DOG = { x: 158, z: 36.5, h: 2.97 };
const ONE = { x: 118, z: -60, h: 1.2 }, TWO = { x: 94.2, z: 25.6, h: 0.2 };

export default {
  id: 'dog', title: 'Biscuit comes home', blurb: 'A brown dog with short legs has gone for lunch without telling anybody.', hours: [8, 21],
  along: { who: 'dog', name: 'Biscuit', from: 3, at: 'dog', home: 'giver', wait: 'Biscuit is behind you. Give him a moment' },
  ask: { line: 'Have you seen a dog? Brown, short legs, no sense of direction. His name is Biscuit.', yes: 'I’ll look for him' },
  go: 'Thank you! He ran towards the plaza. He goes where it smells of lunch. Somebody must have seen him.',
  back: 'I’ll wait here. He knows where the biscuits are. That is the reason for the name.',
  after: 'He has been very good since. He is planning something.',
  places: [
    { id: 'giver', who: 'Marta, without a dog', x: OWNER.x, z: OWNER.z, r: 3, talk: { ...before(OWNER.x, OWNER.z, OWNER.h, 1), r: 2.2 }, sign: { ...OWNER, y: 2.3 }, actor: { ...HOME, dog: true },
      people: [{ ...OWNER, pose: 'wait', role: 'host', as: 'marta', look: { top: { kind: 'coat', color: 0x7a5a34 }, headwear: { kind: 'beanie', color: 0xb8402f } } }] },
    { id: 'plaza', who: 'Noor', x: ONE.x, z: ONE.z, r: 2, talk: { ...before(ONE.x, ONE.z, ONE.h, 0.9), r: 2.2 }, sign: { ...ONE, y: 2.3 },
      people: [{ ...ONE, pose: 'phone', role: 'host', as: 'noor' }], idle: { when: 'before', hint: 'Talk', who: 'Noor', line: 'I came out for five minutes of quiet. A dog has just run through them.' } },
    { id: 'street', who: 'Walt', x: TWO.x, z: TWO.z, r: 2, talk: { ...before(TWO.x, TWO.z, TWO.h, 0.9), r: 2.2 }, sign: { ...TWO, y: 2.3 },
      people: [{ ...TWO, pose: 'stand', role: 'host', as: 'walt', look: { bag: null, hand: null } }], idle: { when: 'before', hint: 'Talk', who: 'Walt', line: 'I had a sandwich here. Then I had a dog looking at it. Now I have half a sandwich.' } },
    { id: 'dog', who: 'Biscuit', x: DOG.x, z: DOG.z, r: 2, talk: { x: DOG.x, z: DOG.z, r: 2.1 }, sign: { ...DOG, y: 1.15 }, actor: { ...DOG, dog: true },
      idle: { when: 'before', hint: 'Look at the tag', who: 'On the tag', line: 'BISCUIT. I am not lost. Please tell Marta, behind the chapel.' } },
  ],
  steps: [
    { at: 'plaza', skip: true, todo: 'Ask about Biscuit, the dog, on the plaza', hint: 'Ask about the dog', say: { who: 'Noor', line: 'Short legs, very busy? He went over the avenue at the crossing. He waited for the light. I didn’t.' } },
    { at: 'street', skip: true, todo: 'Ask about Biscuit across the avenue', hint: 'Ask about the dog', say: { who: 'Walt', line: 'He looked at my sandwich for ten minutes. Then the wind turned, and he went up the street, after the pizza.' } },
    { at: 'dog', todo: 'Look for Biscuit in front of the pizza place', hint: 'Take the lead', say: { who: 'Biscuit', line: 'Wuff.', note: 'He had the lead with him the whole time.' } },
    { at: 'giver', todo: 'Walk Biscuit back to Marta, behind the chapel', hint: 'Give back the lead', say: { who: 'Marta', line: 'Biscuit! You smell of pizza. Thank you. He will deny everything.' } },
  ],
};

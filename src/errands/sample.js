// Something in a cool box, from the photonics building to the life science building on the mall. It does not like to be shaken.
import { coolBox, before } from './things.js';

const JO = { x: 68.1, z: 88, h: 1.45 }, MEI = { x: 461.4, z: 166.8, h: Math.PI - 0.15 }, STOOL = { x: 68.35, z: 88.75, h: 1.45 };
const COAT = { top: { kind: 'coat', color: 0xf4f5f3 }, bag: null, hand: null, headwear: null };

export default {
  id: 'sample', title: 'Do not shake', blurb: 'A cool box, two laboratories and no running.', hours: [8, 20],
  carry: 'sample', slow: { who: 'The box', line: 'It fizzes. Walk, please. No running, no bike.' },
  ask: { line: 'This has to go to the life science building, and it must not be shaken. Can you walk slowly?', yes: 'Carry the box, slowly' },
  go: 'Walk, don’t run, and no bike. If it fizzes, slow down. It calms itself. It is more than I can say of the lab.',
  back: 'Thank you for being honest. It senses doubt.',
  after: 'They say it arrived in a very good mood.',
  shaken: { who: 'Mei, in a white coat', line: 'A little fizzy. We’ll write down that it was pleased to see us. Thank you!' },
  places: [
    { id: 'giver', who: 'Jo, in a white coat', x: JO.x, z: JO.z, r: 2.5, talk: { ...before(JO.x, JO.z, JO.h, 1), r: 2.1 }, sign: { ...JO, y: 2.3 },
      people: [{ ...JO, pose: 'stand', role: 'host', as: 'jo', look: { ...COAT, glasses: true } }],
      props(kit, s) {
        kit.put({ ...STOOL, solid: { r: 0.2 } }, (p) => { p.box(0.36, 0.03, 0.3, 0, 0.5, 0, 0xc9ccd0, { under: true }); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.pole([x * 0.16, 0, z * 0.13], [x * 0.14, 0.5, z * 0.11], 0.012, 0x7d8387); });
        kit.put({ ...STOOL, y: 0.63, moves: true, far: 90, on: () => !s.mine() && !s.isDone() }, (p) => coolBox(p));
      } },
    { id: 'lab', who: 'Mei, in a white coat', x: MEI.x, z: MEI.z, r: 2.5, talk: { ...before(MEI.x, MEI.z, MEI.h, 1), r: 2.1 }, sign: { ...MEI, y: 2.3 },
      people: [{ ...MEI, pose: 'wait', role: 'host', as: 'mei', look: COAT }],
      idle: { when: 'done', hint: 'Talk', who: 'Mei, in a white coat', line: 'It is doing well. It has asked for you. That is what we are writing the paper about.' } },
  ],
  steps: [
    { at: 'lab', todo: 'Walk the box to the life science building. No running', hint: 'Hand over the box', say: { who: 'Mei, in a white coat', line: 'Not one bubble. You have very calm hands. Have you thought about a career in soup?' } },
  ],
};

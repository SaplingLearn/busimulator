// Somebody's first day: from the arena to the general studies building, together.
import { before } from './things.js';

const ANA = { x: -796.3, z: -168.7, h: 2.6 }, DOOR = { x: -582.4, z: -134.4 }, STAYS = { x: -578.65, z: -135.05, h: 3.0 };
const LOOK = { top: { kind: 'jacket', color: 0xd9a531 }, bottom: { kind: 'jeans', color: 0x3b5378 }, bag: { kind: 'backpack', color: 0x2f5d86, strap: 0x27485e }, hand: null, headphones: null, headwear: null };

export default {
  id: 'first-day', title: 'A first day', blurb: 'Ana has a map, a timetable and no idea.', hours: [8, 20],
  along: { who: 'person', name: 'Ana', from: 0, at: 'giver', home: 'door', wait: 'Ana is behind you. Wait a moment',
    remarks: [{ after: 35, line: 'So this is the avenue. On my map it is a coffee stain.' }, { after: 95, line: 'Do the trams always look so sad when they brake?' }, { after: 150, line: 'I have counted four people who said hello. One was a parking meter.' }] },
  ask: { line: 'It’s my first day. I need the general studies building, and I think I hold the map upside down.', yes: 'I’ll walk you there' },
  go: 'Really? You are the first person here who isn’t lost. I’ll stay beside you. Along the avenue, I think. That way?',
  back: 'I’ll wait for somebody with a compass. Thank you all the same!',
  places: [
    { id: 'giver', who: 'Ana, with a map', x: ANA.x, z: ANA.z, r: 3, talk: { ...before(ANA.x, ANA.z, ANA.h, 0.9), r: 2.2 }, sign: { ...ANA, y: 2.3 }, actor: { ...ANA, pose: 'phone', as: 'ana', look: LOOK } },
    { id: 'door', who: 'Ana', x: DOOR.x, z: DOOR.z, r: 5, talk: { ...DOOR, r: 3 }, sign: { x: DOOR.x, z: DOOR.z, y: 2.9 }, actor: { ...STAYS, pose: 'wait', as: 'ana', look: LOOK },
      idle: { when: 'done', hint: 'Talk', who: 'Ana', line: 'There is a chair in there that squeaks. I feel at home already.' } },
  ],
  steps: [
    { at: 'door', todo: 'Walk Ana to the general studies building', hint: 'Here we are', say: { who: 'Ana', line: 'This is it? I am forty minutes early. I had planned to be lost for longer. Thank you!' } },
  ],
};

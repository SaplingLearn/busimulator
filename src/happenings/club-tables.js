// Clubs behind folding tables on Marsh Plaza.
import { fit, letter } from './sheet.js';

export default {
  id: 'club-tables', title: 'Club tables', at: { x: 80, z: -32, r: 20 },
  open: (hours, day) => hours >= 10.5 && hours < 15.5 && day % 7 >= 1 && day % 7 <= 5,
  way: [[72, -44], [100, -58]],
  pictures: {
    pigeons: { w: 420, h: 150, paint(g, w, h) { g.fillStyle = '#5b7f95'; g.fillRect(-9, -9, w + 18, h + 18); letter(g, 'PIGEON', w / 2, 70, fit('PIGEON', w - 40, 60), '#fff', { align: 0.5 }); letter(g, 'APPRECIATION SOCIETY', w / 2, 122, fit('APPRECIATION SOCIETY', w - 40, 34), '#f6d532', { align: 0.5 }); } },
  },
  props(kit) { const at = { x: 76, z: -31.6, h: Math.PI + 0.157 }; at.h = Math.PI - 0.157; kit.table(at, { cloth: 0x5b7f95, pic: 'pigeons' }); const [x, z] = kit.from(at, 0.5, 0); kit.sweets({ x, z, h: at.h }); },
  people: [{ x: 75.6, z: -32.5, h: Math.PI - 0.157, pose: 'stand', role: 'host' }, { x: 76.6, z: -32.35, h: Math.PI - 0.157, pose: 'wait', role: 'host' }],
  talk: [{ x: 76.1, z: -30.8, r: 1.6, hint: 'ask about pigeons', who: 'Pigeon Appreciation Society', gift: { kind: 'flyer', id: 'pigeons' }, lines: ['They were here first.'] }],
};

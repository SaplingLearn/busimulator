// The nights before the exams (src/year.js) the library stays open till morning (who sits in it: src/inside-places.js). One learns of it
// before its doors: a board, and somebody who has finished their own exams and pours tea for those who have not.
import { feast } from '../year.js';
import { plain, sign, toward } from './props-more.js';

const T = { x: -49.2, z: -82.75, h: -2.21 }, B = { x: -44.5, z: -82.3, h: -2.7 }; // the table looks at the walk; the board stands between the ways to the two doors
const by = (right, ahead) => ({ x: T.x + Math.cos(T.h) * right - Math.sin(T.h) * ahead, z: T.z - Math.sin(T.h) * right - Math.cos(T.h) * ahead });
const guest = by(-0.38, 0.78), ask = by(0.35, 1.05), PAIR = [{ x: -39.6, z: -84.35 }, { x: -38.85, z: -84.1 }];

export default {
  id: 'longnight', title: 'The library, open all night', at: { x: -44.5, z: -83, r: 8 },
  open: (hours, day) => (hours >= 20 ? feast('exams', day) : hours < 5 && feast('exams', day - 1)),
  way: [[-43.4, -80.8], [-43.6, -77], [-46.5, -60], [-44.5, -49], [-27, -46.2]],
  pictures: {
    open: sign(180, 285, '#28415f', [['OPEN', 0.2, 0.17, '#f0c24a'], ['ALL NIGHT', 0.36, 0.13, '#fff8ea'], ['THE EXAMS', 0.58, 0.09, '#fff8ea'], ['ARE COMING.', 0.68, 0.09, '#fff8ea'], ['SO IS', 0.83, 0.08, '#f0c24a'], ['BREAKFAST.', 0.92, 0.08, '#f0c24a']]),
    tea: sign(240, 80, '#f1ead6', [['TEA IS FREE', 0.45, 0.32, '#2e4a38'], ['SLEEP IS UP TO YOU', 0.82, 0.17, '#a8322d']], { shaky: 0.4 }),
  },
  props(kit) {
    kit.aboard(B, { w: 0.7, h: 1.1, pic: 'open' });
    kit.table(T, { w: 1.22, d: 0.6, cloth: 0x2e4a38, pic: 'tea' });
    kit.put({ ...by(0.32, -0.02), h: T.h, y: 0.746 }, (p) => { // the urn: its tap to the front
      p.tube(0.13, 0.13, 0.34, 12, 0, 0.05, 0, 0xb9bfc2); p.tube(0.145, 0.145, 0.05, 12, 0, 0, 0, 0x26272b); p.tube(0.135, 0.05, 0.05, 12, 0, 0.39, 0, 0x8f9598); p.ball(0.022, 0, 0.455, 0, 0x26272b, { n: 5 });
      p.box(0.03, 0.03, 0.07, 0, 0.11, -0.15, 0x26272b); p.box(0.018, 0.05, 0.018, 0, 0.13, -0.18, 0xa8322d);
      p.box(0.11, 0.02, 0.11, 0.22, 0, 0.06, 0x26272b); p.box(0.09, 0.15, 0.09, 0.22, 0.02, 0.06, 0xffd79a, { glow: 0.95 }); p.tube(0.075, 0.02, 0.04, 4, 0.22, 0.17, 0.06, 0x26272b); // a lantern beside it
    });
    kit.put({ ...by(-0.12, 0.05), h: T.h + 0.2, y: 0.746, small: true }, (p) => { for (let i = 0; i < 7; i++) { const x = (i % 4) * 0.095 - 0.14, z = i < 4 ? 0 : 0.1; p.tube(0.03, 0.038, 0.09, 7, x + (i > 3 ? 0.045 : 0), 0, z, 0xf2efe6, { open: true }); p.tube(0.035, 0.035, 0.003, 7, x + (i > 3 ? 0.045 : 0), 0.07, z, 0x8a4a22); } });
    kit.sweets({ ...by(-0.46, 0.08), h: T.h }, { bowl: 0xa8322d });
  },
  people: [
    { ...by(0.05, -0.62), h: T.h, pose: 'stand', role: 'host', as: 'longnight/host', look: plain(2611, { top: { kind: 'sweater', color: 0xa8322d }, headwear: { kind: 'beanie', color: 0x27344f } }) },
    { ...guest, h: T.h + Math.PI - 0.25, pose: 'wait', role: 'visitor', as: 'longnight/guest', look: { bag: { kind: 'backpack', color: 0x3c3f45 } } },
    { ...PAIR[0], h: toward(PAIR[0].x, PAIR[0].z, PAIR[1].x, PAIR[1].z), pose: 'talk', role: 'reader', as: 'longnight/one' },
    { ...PAIR[1], h: toward(PAIR[1].x, PAIR[1].z, PAIR[0].x, PAIR[0].z), pose: 'arms', role: 'reader', as: 'longnight/two' },
  ],
  talk: [
    { ...ask, r: 1.6, hint: 'ask for tea', who: 'Somebody with a very large teapot', lines: [
      'Tea is free. It is the strong kind. It has opinions.',
      'I finished mine last year and could not get used to the sleep. So I came back with tea.',
      'Go in, it is warm. Find a chair, open a book, be kind to whoever sits beside you.',
      'If somebody is asleep on page forty, leave them. Page forty does that.',
      'Have some water as well. And call home, if it is not four in the morning there.'] },
    { x: B.x - Math.sin(B.h) * 1.1, z: B.z - Math.cos(B.h) * 1.1, r: 1.4, on: () => true, hint: 'read the board', who: 'The board', lines: [
      'Open all night. The exams are coming. So is breakfast.',
      'Under it, by hand: the chairs by the river are the best. The chairs by the river are taken.',
      'Under that, in another hand: not at six in the morning.'] },
  ],
};

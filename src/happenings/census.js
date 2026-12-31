// The Squirrel Census on the lawn south of the avenue: clipboards, a chart, nuts sorted by quality, and a member of staff.
import { board, clipboard, dressed, plain, sign, toward } from './props-more.js';

const TREE = [399, 92];
export default {
  id: 'census', title: 'The Squirrel Census', at: { x: 395, z: 95.8, r: 5 },
  open: (hours, day) => day % 7 !== 0 && day % 7 !== 6 && ((hours >= 8.5 && hours < 13.5) || (hours >= 14.5 && hours < 18)), seasons: ['spring', 'summer', 'autumn'],
  way: [[401, 89.5], [387.5, 72]],
  pictures: {
    chart: sign(230, 200, '#f4f1e8', [['SQUIRRELS', 0.17, 0.12], ['14', 0.5, 0.3, '#a65a32'], ['OR ONE, FOURTEEN TIMES', 0.62, 0.075]], { border: '#5b6240', extra(g, w, h) { g.fillStyle = '#5b6240'; for (let i = 0; i < 7; i++) { const v = 0.035 * ((i * 5) % 6) + 0.02; g.fillRect(w * 0.14 + i * w * 0.105, h * (0.9 - v), w * 0.07, h * v); } } }),
    please: sign(150, 90, '#f1ead6', [['PLEASE FILL IN', 0.42, 0.2], ['THE FORM', 0.72, 0.24, '#a65a32']], { shaky: 0.9 }),
  },
  props(kit) {
    board(kit, { x: 393.0, z: 97.6, h: -0.5 }, { w: 0.92, h: 0.8, y: 0.75, pic: 'chart', frame: 0x5b6240 });
    clipboard(kit, { x: 394.1, z: 95.5, h: toward(394.1, 95.5, ...TREE) });
    kit.put({ x: 396.1, z: 97.35, h: 0.2, solid: { w: 0.8, d: 0.4 } }, (p) => { // nuts on a board, on the stone block that is there
      p.box(0.8, 0.03, 0.4, 0, 0.45, 0, 0xa9743c); for (const x of [-0.35, 0.35]) for (const z of [-0.15, 0.15]) p.pole([x, 0, z], [x, 0.45, z], 0.015, 0x7b5a34); for (let k = 0; k < 3; k++) { p.tube(0.07, 0.09, 0.06, 8, -0.3 + k * 0.2, 0.48, 0, [0x86a8cc, 0xe7e5e0, 0xd89aa6][k]); for (let i = 0; i < 4; i++) p.ball(0.022, -0.325 + k * 0.2 + (i % 2) * 0.05, 0.545, -0.02 + (i >> 1) * 0.045, [0x8a5a34, 0xb9793f, 0xc98f4e][k], { n: 5 }); }
    });
    kit.card({ x: 395.9, z: 97.23, h: 0.2, y: 0.48 }, { w: 0.24, h: 0.15, pic: 'please' });
    // the staff: a squirrel in a very small vest, at the stool's far end
    this.sq = kit.put({ x: 396.4, z: 97.25, h: 0.4, moves: true }, (p) => { const c = 0x8f8a82; p.ball(0.06, 0, 0.09, 0, c, { sy: 1.25, n: 7 }); p.ball(0.064, 0, 0.095, 0, 0xe2762f, { sy: 0.8, n: 7 }); p.ball(0.04, 0, 0.19, -0.03, c, { n: 7 }); for (const s of [-1, 1]) { p.box(0.014, 0.03, 0.01, s * 0.022, 0.22, -0.02, c); p.box(0.008, 0.008, 0.006, s * 0.017, 0.195, -0.068, 0x1b1918); p.box(0.02, 0.05, 0.02, s * 0.03, 0.1, -0.06, c, { rx: -0.7 }); } p.pole([0, 0.03, 0.06], [0, 0.12, 0.12], 0.028, 0x9c978e); p.pole([0, 0.12, 0.12], [0, 0.26, 0.09], 0.035, 0x9c978e); p.ball(0.012, 0, 0.12, -0.085, 0x8a5a34, { n: 5 }); });
  },
  people: [
    { x: 394.1, z: 95.5, h: toward(394.1, 95.5, ...TREE), pose: 'hold', role: 'census', look: plain(1501, { headwear: { kind: 'bucket', color: 0x5b6240 }, top: { kind: 'vest', color: 0xa99567, under: 0xe7e5e0 }, glasses: true }) },
    { x: 395.6, z: 93.9, h: toward(395.6, 93.9, ...TREE), pose: 'point', role: 'census', look: plain(1502, { top: { kind: 'vest', color: 0xa99567, under: 0x2e4a38 } }) },
    { x: 395.0, z: 98.2, h: toward(395, 98.2, 396, 96), pose: 'phone', role: 'host', look: dressed(1503) },
  ],
  step(s, out) { const k = Math.floor(s / 2.3), hop = Math.max(0, 1 - (s - k * 2.3) * 5); out.prop(this.sq, 396.4, 0.48 + 0.05 * Math.sin(Math.PI * hop), 97.25, 0.4 + 0.7 * Math.sin(k * 2.4)); },
  talk: [
    { x: 394.9, z: 96.7, r: 2, hint: 'ask for the numbers', who: 'Squirrel Census', gift: { kind: 'sticker', id: 'squirrel-census', say: 'You get a sticker: I WAS COUNTED.' }, lines: [
      'Fourteen squirrels. Or one, fourteen times. The method is under review.',
      'We asked them to stand still. The response rate was low.',
      'The one in the vest is staff.',
      'Do not feed them. They have a meal plan.'] },
  ],
};

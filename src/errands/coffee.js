// A coffee from a cart before the brick houses on the avenue's south side (an invented one), for somebody on a bench beside the chapel.
import { letter } from '../happenings/sheet.js';
import { before } from './things.js';

const CART = { x: 105.5, z: 29.3, h: -0.157 }, BEHIND = before(CART.x, CART.z, CART.h, -0.8), ASK = before(CART.x, CART.z, CART.h, 1.1);
const SEAT = { x: 72.46, z: -87.01, h: 4.57 };
const RED = 0xa8442f, CREAM = 0xf3ead6, STEEL = 0xb9bfc2;

function cart(kit) {
  kit.put({ ...CART, solid: { w: 1.95, d: 0.8 } }, (p) => {
    p.box(1.9, 0.62, 0.72, 0, 0.3, 0, RED, { pic: 'front', under: true }); p.box(2.0, 0.04, 0.86, 0, 0.92, 0, 0x8a6540, { under: true });
    for (const s of [-1, 1]) { p.tube(0.26, 0.26, 0.05, 12, s * 0.62 + 0.0, 0.26, -0.36, 0x33363a, { rx: Math.PI / 2 }); p.tube(0.045, 0.045, 0.07, 8, s * 0.62, 0.26, -0.35, CREAM, { rx: Math.PI / 2 }); p.box(0.06, 0.3, 0.06, s * 0.85, 0, 0.3, 0x33363a); }
    p.box(0.62, 0.36, 0.38, 0.5, 0.96, 0.1, STEEL); p.box(0.66, 0.05, 0.42, 0.5, 1.32, 0.1, 0x8f9699); p.box(0.5, 0.03, 0.12, 0.5, 1.01, -0.14, 0x3a3d40); // the machine
    for (const x of [0.36, 0.62]) p.tube(0.02, 0.02, 0.09, 6, x, 1.12, -0.13, 0x3a3d40);
    for (const [x, n] of [[0.36, 3], [0.46, 4], [0.58, 2]]) for (let i = 0; i < n; i++) p.tube(0.03, 0.04, 0.06, 8, x, 1.37 + i * 0.045, 0.1, CREAM); // cups to warm
    p.box(0.3, 0.16, 0.24, -0.62, 0.96, -0.08, 0x7a5233); for (let i = 0; i < 4; i++) p.ball(0.055, -0.7 + (i % 2) * 0.13, 1.13, -0.13 + (i >> 1) * 0.12, 0xc98a45, { sy: 0.6 }); // buns
    p.tube(0.05, 0.06, 0.14, 8, -0.2, 0.96, 0.02, 0x2f5a4a); p.tube(0.012, 0.012, 0.1, 5, -0.2, 1.09, 0.02, 0xc9a24a); // a jar for tips
    for (const s of [-1, 1]) p.pole([s * 0.9, 0.95, 0.28], [s * 0.9, 2.2, 0.28], 0.018, 0x33363a);
    for (let k = 0; k < 8; k++) { const a = -1.12 + k * 0.28, col = k % 2 ? CREAM : RED; p.sheet([[a + 0.28, 1.98, -0.72], [a, 1.98, -0.72], [a, 2.28, 0.42], [a + 0.28, 2.28, 0.42]], col); p.sheet([[a + 0.28, 1.84, -0.725], [a, 1.84, -0.725], [a, 1.98, -0.72], [a + 0.28, 1.98, -0.72]], col); }
  });
  const b = before(CART.x, CART.z, CART.h, 0.35); kit.aboard({ x: b.x - 1.6, z: b.z - 0.25, h: CART.h + 0.2 }, { pic: 'board', w: 0.55, h: 0.9 });
}

export default {
  id: 'coffee', title: 'Coffee, still warm', blurb: 'Theo has the cart, Priya has the bench. The coffee needs legs.', hours: [7, 19],
  carry: 'cup',
  ask: { line: 'An oat latte for Priya, and I can’t leave the cart. They are on a bench by the chapel. Would you?', yes: 'Take the coffee along' },
  go: 'You’re kind. It is mostly foam, but Priya likes the foam. The bench on the west side of the chapel.',
  back: 'No harm done. I’ll drink this one and make another.',
  after: 'Priya says it was still warm. Nobody has ever said that before.',
  places: [
    { id: 'giver', who: 'Theo, at the cart', x: CART.x, z: CART.z, r: 3, talk: { ...ASK, r: 1.9 }, sign: { ...BEHIND, y: 2.62 },
      people: [{ ...BEHIND, h: CART.h, pose: 'stand', role: 'host', as: 'theo', look: { top: { kind: 'tshirt', color: 0xf0ede4 }, headwear: { kind: 'cap', color: RED }, bottom: { kind: 'jeans', color: 0x2d3440 } } }],
      props: cart,
      pictures: {
        front: { w: 380, h: 124, paint(g, w, h) { g.fillStyle = '#a8442f'; g.fillRect(0, 0, w, h); g.fillStyle = '#f3ead6'; g.fillRect(16, 14, w - 32, 3); g.fillRect(16, h - 17, w - 32, 3); letter(g, 'SLOW DRIP', w / 2, 40, 44, '#f3ead6', { align: 0.5, shaky: 0.1 }); } },
        board: { w: 165, h: 220, paint(g, w, h) { g.fillStyle = '#2a312d'; g.fillRect(0, 0, w, h); letter(g, 'COFFEE', w / 2, 18, 28, '#f3ead6', { align: 0.5 }); ['BIG 4', 'SMALL 3', 'JUST A', 'CHAT 0'].forEach((t, i) => letter(g, t, w / 2, 66 + i * 35, 21, i > 1 ? '#e8c65a' : '#dfe6da', { align: 0.5 })); } },
      } },
    { id: 'bench', who: 'Priya, on the bench', x: SEAT.x, z: SEAT.z, r: 2, talk: { ...before(SEAT.x, SEAT.z, SEAT.h, 0.95), r: 1.9 }, sign: { x: SEAT.x, z: SEAT.z, y: 1.95 },
      people: [{ ...SEAT, pose: 'sitPhone', as: 'priya', look: { hand: null, bag: null } }],
      idle: { when: 'done', hint: 'Talk', who: 'Priya, on the bench', line: 'I am still holding the cup. It is a very good cup.' } },
  ],
  steps: [
    { at: 'bench', todo: 'Take the coffee to Priya, on a bench west of the chapel', hint: 'Hand over the coffee', say: { who: 'Priya, on the bench', line: 'Still warm! Tell Theo he is forgiven for Tuesday.' } },
  ],
};

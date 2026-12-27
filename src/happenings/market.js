// The plaza before the student union at noon: a food truck with a line that knows what it wants, and on most days two
// stalls from the country, under a name that is right one day in seven.
import { darker } from './kit.js';
import { dressed, plain, sign } from './props-more.js';

const S = Math.PI - 0.159, stalls = (day) => day % 7 !== 0 && day % 7 !== 1;
const A = { x: -71.6, z: -66.7, h: S }, B = { x: -53.6, z: -63.0, h: S }, TRUCK = { x: -37.7, z: -62.7, h: 1.412 };
const from = (at, right, ahead) => [at.x + Math.cos(at.h) * right - Math.sin(at.h) * ahead, at.z - Math.sin(at.h) * right - Math.cos(at.h) * ahead];
// the line, in the truck's own frame: [right, ahead]
const LINE = [[-0.45, 1.75], [-0.55, 2.7], [-1.5, 2.85], [-2.45, 2.75], [-3.4, 2.9], [-4.3, 2.8]];
const who = (at, right, ahead, face, pose, role, look) => { const [x, z] = from(at, right, ahead); return { x, z, h: at.h + face, pose, role, look }; };
const apron = (seed, color) => plain(seed, { top: { kind: 'vest', color, under: 0xe7e5e0 }, headwear: { kind: 'cap', color } });
const crate = (p, x, z, y, color, sy = 1, n = 12) => { p.box(0.42, 0.12, 0.34, x, y, z, 0xa9743c); for (let i = 0; i < n; i++) p.ball(0.052, x - 0.15 + (i % 4) * 0.1, y + 0.125 + (i % 3) * 0.012, z - 0.1 + Math.floor(i / 4) * 0.1, i % 5 ? color : darker(color, 0.85), { n: 5, sy }); };

function truck(p) { // its right (+x) is where the cab is; the hatch is open, so the wall goes round it
  const body = 0x2d6b70, cream = 0xf1ead6, dark = 0x33363b, L = 4.6, X0 = -2.95, X1 = X0 + L, D = 1.05, a = -1.75, b = 0.75, c = X1 + 0.02;
  const wall = (x0, x1, y0, y1, z) => p.box(x1 - x0, y1 - y0, 0.05, (x0 + x1) / 2, y0, z, body);
  wall(X0, X1, 0.42, 1.12, -D); wall(X0, X1, 2.02, 2.75, -D); wall(X0, a, 1.12, 2.02, -D); wall(b, X1, 1.12, 2.02, -D); wall(X0, X1, 0.42, 2.75, D);
  p.box(0.05, 2.33, 2 * D, X0, 0.42, 0, body); p.box(0.05, 2.33, 2 * D, X1, 0.42, 0, body); p.box(L + 0.1, 0.06, 2 * D + 0.1, X0 + L / 2, 2.75, 0, cream);
  for (const [z, d] of [[-D + 0.08, 0.04], [D - 0.08, 0.04]]) p.box(L - 0.1, 0.36, d, X0 + L / 2, 0.07, z, 0x26272b); p.box(0.04, 0.36, 2 * D - 0.2, X0 + 0.06, 0.07, 0, 0x26272b); p.box(0.04, 0.36, 2 * D - 0.2, X1 - 0.06, 0.07, 0, 0x26272b); // a skirt: the feet of who cooks are nobody's business
  p.box(L - 0.2, 2.2, 0.03, X0 + L / 2, 0.46, 0.55, 0xd8dbdc); p.box(L - 0.3, 0.03, 1.4, X0 + L / 2, 2.68, -0.2, 0xfff0c4, { glow: 0.8 }); p.box(0.7, 0.5, 0.35, -1.2, 1.2, 0.35, 0x9ea3a6); p.tube(0.12, 0.14, 0.2, 9, 0.35, 1.2, 0.35, 0xa8322d); // the kitchen
  p.box(b - a + 0.1, 0.05, 0.4, (a + b) / 2, 1.08, -D - 0.16, 0xd8dbdc); for (let i = 0; i < 3; i++) p.tube(0.03, 0.03, 0.16, 6, -1.5 + i * 0.09, 1.13, -D - 0.2, [0xa8322d, 0xc79a37, 0x5b6240][i]);
  p.sheet([[b + 0.05, 2.36, -D - 1], [a - 0.05, 2.36, -D - 1], [a - 0.05, 2.5, -D - 0.03], [b + 0.05, 2.5, -D - 0.03]], 0xe2762f, { back: 0xf0a860 }); for (const x of [a, b]) p.pole([x, 2.02, -D - 0.03], [x, 2.36, -D - 0.95], 0.012, 0xd8dbdc); // the flap is the roof
  p.quad([X1 - 0.3, 0.5, -D - 0.028], [X0 + 0.9, 0.5, -D - 0.028], [X0 + 0.9, 1.06, -D - 0.028], [X1 - 0.3, 1.06, -D - 0.028], 0xffffff, { pic: 'truck' });
  p.quad([X1 - 0.12, 1.25, -D - 0.028], [X1 - 0.76, 1.25, -D - 0.028], [X1 - 0.76, 2.03, -D - 0.028], [X1 - 0.12, 2.03, -D - 0.028], 0xffffff, { pic: 'menu', glow: 0.2 });
  p.box(1.35, 0.75, 1.95, c + 0.68, 0.42, 0, cream); p.box(0.85, 0.75, 1.85, c + 0.43, 1.17, 0, cream); p.quad([c + 1.33, 1.17, 0.85], [c + 1.33, 1.17, -0.85], [c + 0.87, 1.88, -0.8], [c + 0.87, 1.88, 0.8], 0x3b4a58); for (const z of [-1, 1]) p.box(0.6, 0.45, 0.01, c + 0.45, 1.28, z * 0.93, 0x3b4a58); // the cab
  p.box(0.06, 0.16, 1.7, c + 1.38, 0.45, 0, 0x9ea3a6); for (const z of [-0.75, 0.75]) p.tube(0.09, 0.09, 0.03, 8, c + 1.35, 0.8, z, 0xf6efd8, { rz: -Math.PI / 2 });
  for (const x of [X0 + 0.95, c + 0.75]) for (const z of [-1, 1]) { p.tube(0.36, 0.36, 0.2, 12, x, 0.36, z * 0.88, dark, { rx: z * Math.PI / 2 }); p.tube(0.17, 0.17, 0.01, 8, x, 0.36, z * 1.085, 0x9ea3a6, { rx: z * Math.PI / 2 }); }
}

export default {
  id: 'market', title: 'Lunch at the union', at: { x: -53, z: -63.5, r: 22 },
  open: (hours, day) => day % 7 !== 0 && hours >= 10.5 && hours < 15.5,
  way: [[-46.5, -60.5], [-44.5, -49], [-27, -46.2]],
  pictures: {
    truck: sign(420, 84, '#2d6b70', [['THE WRAP SHEET', 0.68, 0.5, '#fff8ea'], ['CHARGES MAY APPLY', 0.93, 0.14, '#f0c24a']], { shaky: 0.3 }),
    menu: sign(180, 220, '#26272b', [['WRAP 8', 0.17, 0.11, '#f4f1e8'], ['BIG WRAP 10', 0.32, 0.1, '#f4f1e8'], ['UNWRAP 9', 0.47, 0.1, '#f4f1e8'], ['SOUP IN A', 0.62, 0.09, '#f4f1e8'], ['WRAP 7', 0.73, 0.09, '#f4f1e8'], ['NO REFUNDS ON SOUP', 0.9, 0.065, '#f0c24a']], { border: '#8a5a34', shaky: 0.8 }),
    market: sign(330, 78, '#f1ead6', [['THURSDAY MARKET', 0.6, 0.42, '#2e4a38'], ['OPEN OTHER DAYS TOO', 0.9, 0.17, '#a8322d']]),
    bread: sign(330, 78, '#f1ead6', [['LOAF OF THE LAW', 0.6, 0.42, '#5e4334'], ['HARD CRUST, FAIR TRIAL', 0.9, 0.17]]),
    apple: sign(120, 80, '#f4f1e8', [['APPLES', 0.44, 0.28], ['CRUNCHY', 0.74, 0.2, '#a8322d'], ['OR FREE', 0.94, 0.16, '#a8322d']], { shaky: 1 }),
  },
  props(kit, day) {
    kit.put({ ...TRUCK, solid: [{ z: -0.98, x: -0.65, w: 4.6, d: 0.3 }, { z: 0.8, x: -0.65, w: 4.6, d: 0.5 }, { x: -2.85, w: 0.2, d: 2.1 }, { x: 2.3, w: 1.6, d: 2.1 }] }, truck);
    if (!stalls(day)) return;
    kit.canopy(A, { color: 0x2e4a38, trim: 0xf2efe6 }); kit.canopy(B, { color: 0xa65a32, trim: 0xf2efe6 });
    for (const [at, pic] of [[A, 'market'], [B, 'bread']]) {
      const [x, z] = from(at, 0, 1.52), [a, b] = from(at, 0, 0.75);
      kit.put({ x, z, h: at.h }, (p) => p.sheet([[1.15, 1.6, 0], [-1.15, 1.6, 0], [-1.15, 2.14, 0], [1.15, 2.14, 0]], 0xf1ead6, { pic }));
      kit.table({ x: a, z: b, h: at.h }, { w: 2.3, d: 0.8, cloth: at === A ? 0x8fa18a : 0xdcd2bd });
    }
    const [ax, az] = from(A, 0, 0.75), [bx, bz] = from(B, 0, 0.75), [cx, cz] = from(A, -0.62, 1.05);
    kit.put({ x: ax, z: az, h: S, y: 0.746 }, (p) => { crate(p, -0.85, 0, 0, 0xa8322d); crate(p, -0.38, 0.02, 0, 0x8fae4a); crate(p, 0.1, 0, 0, 0xe2762f, 1.3); for (let i = 0; i < 5; i++) p.ball(0.085, 0.45 + i * 0.09, 0.07, (i % 2) * 0.14 - 0.05, 0x3f7a4a, { n: 6 }); p.ball(0.15, 0.96, 0.12, 0.05, 0xe2762f, { sy: 0.75, n: 8 }); p.pole([0.96, 0.22, 0.05], [0.99, 0.3, 0.06], 0.014, 0x5b6240); });
    kit.card({ x: cx, z: cz, h: S }, { w: 0.3, h: 0.2, pic: 'apple' });
    kit.put({ x: bx, z: bz, h: S, y: 0.746 }, (p) => { for (let i = 0; i < 9; i++) p.ball(0.09, -0.9 + (i % 5) * 0.21, 0.07 + (i > 4 ? 0.1 : 0), i > 4 ? 0.02 : -0.08 + (i % 2) * 0.14, i % 2 ? 0xb9793f : 0xc98f4e, { sx: 1.35, sy: 0.75, n: 7 }); p.tube(0.14, 0.11, 0.22, 8, 0.4, 0, 0.05, 0xa9743c, { open: true }); for (let i = 0; i < 5; i++) p.pole([0.36 + i * 0.02, 0.05, 0.03 + (i % 2) * 0.04], [0.28 + i * 0.06, 0.55, (i % 3) * 0.05], 0.028, 0xc98f4e); p.box(0.3, 0.05, 0.24, 0.85, 0, 0, 0x5e4334); p.ball(0.06, 0.85, 0.08, 0, 0xe0b878, { n: 6 }); });
    for (const [at, r] of [[A, 1.0], [B, -1.0]]) { const [x, z] = from(at, r, -0.8); kit.carton({ x, z, h: S + 0.3 }); }
  },
  people(day) {
    const l = [who(TRUCK, -0.45, 0.6, 0, 'give', 'host', apron(1101, 0x2d6b70)), who(TRUCK, -1.35, 0.35, 0.9, 'hold', 'cook', apron(1102, 0x2d6b70)),
      ...LINE.map(([r, a], i) => who(TRUCK, r, a, i < 2 ? 0 : -Math.PI / 2, ['talk', 'wait', 'phone', 'stand', 'arms', 'phone'][i], 'line', dressed(1110 + i)))];
    if (stalls(day)) l.push(who(A, 0, -0.15, 0, 'talk', 'host', apron(1121, 0x5b6240)), who(B, 0.2, -0.15, 0, 'give', 'host', apron(1122, 0xa65a32)), who(A, -0.6, 2.0, Math.PI, 'hold', 'shopper', dressed(1123, { hand: null })), who(A, 0.7, 2.1, Math.PI - 0.3, 'stand', 'shopper', dressed(1124)), who(B, 0.5, 2.0, Math.PI, 'talk', 'shopper', dressed(1125)), who(B, -0.75, 2.05, Math.PI + 0.3, 'wait', 'shopper', dressed(1126)));
    return l;
  },
  talk(day) {
    const [tx, tz] = from(TRUCK, 0.5, 1.9), [ax, az] = from(A, 0, 1.7), [bx, bz] = from(B, 0, 1.7);
    const l = [{ x: tx, z: tz, r: 1.5, hint: 'order something', who: 'The Wrap Sheet', lines: ['One wrap? That is what they all say.', 'The soup in a wrap was a dare. It is our best seller. People carry it like a baby.', 'You can have it in four minutes or you can have it good. Today both are eleven.', 'The one behind you has been deciding since Monday.'] }];
    if (stalls(day)) l.push({ x: ax, z: az, r: 1.5, hint: 'ask what day it is', who: 'Thursday Market', gift: { kind: 'sticker', id: 'thursday-apple', say: 'You get an apple. It has a sticker.' }, lines: [day % 7 === 4 ? 'It is Thursday. I have waited all week to say that.' : 'It is the Thursday Market. No, today is not Thursday. We were founded on one.', 'The pumpkin is not for sale. The pumpkin is my colleague.', 'Try an apple. If they hear it across the street, it is a good one.'] },
      { x: bx, z: bz, r: 1.5, hint: 'ask about the bread', who: 'Loaf of the Law', lines: ['This one is a sourdough. It is older than most of the sophomores.', 'The law students buy the hard one. They say it holds up under questioning.'] });
    return l;
  },
};

// Before the game (src/arena/schedule.js says when there is one): a line along the arena's curved front, somebody with scarves at the kerb, and nobody who can say who plays.
import { DOORS, FACE_OFF, gameDay } from '../arena/schedule.js';
import { darker } from './kit.js';
import { dressed, plain, sign, toward } from './props-more.js';

// [x, z] of the wall behind the line, west to east (the drawn front); the line ends at the doors in its middle, x -850.7
const WALL = [[-862, -181.5], [-860, -180.9], [-855, -179.6], [-850, -178.8], [-845, -178.3], [-840, -178.1], [-834, -178.2]];
const wallZ = (x) => { let i = 0; while (i < WALL.length - 2 && x > WALL[i + 1][0]) i++; const [a, b] = [WALL[i], WALL[i + 1]]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); };
const QUEUE = Array.from({ length: 15 }, (_, i) => { const x = -847.9 + i * 1.14 + (i > 9 ? 0.5 : 0) + ((i * 7) % 5) * 0.05; return [x, wallZ(x) + 1.35 + ((i * 3) % 4) * 0.1]; });
const TEAM = [[0xa3202c, 0xf4f1e8], [0xf4f1e8, 0xa3202c]], CART = { x: -839.4, z: -168.85, h: -0.16 };
const POSES = ['stand', 'talk', 'wait', 'phone', 'cheer', 'stand', 'talk', 'arms', 'phone', 'wait', 'hold', 'clap', 'stand', 'talk', 'phone'], DRUM = 10;
const facing = (i) => { const [x, z] = QUEUE[i]; return i === 4 || i === DRUM ? Math.PI : i % 4 === 1 ? toward(x, z, ...QUEUE[i + 1]) : i % 4 === 2 ? toward(x, z, ...QUEUE[i - 1]) : toward(x, z, ...(QUEUE[i - 1] ?? [-850.6, -178.6])) + ((i * 5) % 3 - 1) * 0.35; };

export default {
  id: 'arenaline', title: 'A line for the game', at: { x: -846, z: -174, r: 16 },
  open: (hours, day) => gameDay(day) && hours >= DOORS - 1 && hours < FACE_OFF + 0.3,
  way: [[-849, -174.4], [-815, -169]],
  pictures: {
    scarves: sign(260, 90, '#a3202c', [['SCARVES', 0.62, 0.42, '#fff8ea'], ['HOME ON ONE SIDE, AWAY ON THE OTHER', 0.88, 0.13, '#fff8ea']], { border: '#fff8ea' }),
    team: sign(256, 48, '#fff8ea', [['GO TEAM', 0.82, 0.62, '#a3202c']], { shaky: 0.2 }), hope: sign(150, 200, '#f4f1e8', [['THIS IS', 0.24, 0.13], ['OUR', 0.42, 0.13], ['DECADE', 0.63, 0.17, '#a3202c'], ['PROBABLY', 0.85, 0.12]], { shaky: 1 }),
  },
  props(kit) {
    kit.put({ ...CART, solid: { w: 1.7, d: 0.6 } }, (p) => { // a rail on wheels, scarves over it, a sign on top
      for (const x of [-0.8, 0.8]) { p.pole([x, 0.1, 0], [x, 2.05, 0], 0.02, 0x3c3f45); p.pole([x, 0.1, -0.28], [x, 0.1, 0.28], 0.02, 0x3c3f45); for (const z of [-0.26, 0.26]) p.ball(0.05, x, 0.05, z, 0x26272b, { n: 5 }); }
      for (const y of [1.45, 0.85]) { p.pole([-0.8, y, 0], [0.8, y, 0], 0.016, 0x9ea3a6); for (let i = 0; i < 8; i++) { const x = -0.68 + i * 0.194, [c, d] = TEAM[i % 2]; for (let k = 0; k < 4; k++) p.box(0.15, 0.13, 0.05, x, y - 0.5 + k * 0.13, 0, k % 2 ? c : d); p.box(0.13, 0.04, 0.02, x, y - 0.54, 0, darker(c, 0.8)); } }
      p.box(1.7, 0.58, 0.03, 0, 1.62, 0, 0xa3202c, { pic: 'scarves', on: 'both' });
    });
    kit.put({ x: CART.x + 1.35, z: CART.z + 0.2, h: 0.2, solid: { w: 0.5, d: 0.4 } }, (p) => { p.box(0.5, 0.36, 0.4, 0, 0, 0, 0xb08a5c); for (let i = 0; i < 4; i++) p.box(0.2, 0.05, 0.14, -0.1 + (i % 2) * 0.2, 0.35 + (i > 1 ? 0.05 : 0), 0, TEAM[i % 2][0], { ry: i * 0.3 }); });
    const [fx, fz] = QUEUE[4], [dx, dz] = QUEUE[DRUM], [hx, hz] = QUEUE[1];
    this.hand = kit.put({ x: fx, z: fz, h: Math.PI, moves: true }, (p) => { p.box(0.3, 0.34, 0.09, 0, 0, 0, 0xf4f1e8); p.box(0.1, 0.34, 0.09, 0.08, 0.34, 0, 0xf4f1e8); p.box(0.1, 0.08, 0.1, -0.08, 0.33, 0, 0xe0b040); p.box(0.09, 0.2, 0.09, -0.2, 0.08, 0, 0xf4f1e8, { rz: 0.5 }); }); // the big foam one
    kit.put({ x: dx, z: dz, h: Math.PI }, (p) => { p.tube(0.2, 0.2, 0.24, 12, 0, 0.82, -0.36, 0xa8322d); p.tube(0.205, 0.205, 0.03, 12, 0, 1.05, -0.36, 0xe7e5e0); p.pole([-0.15, 1.08, -0.28], [-0.02, 1.13, -0.5], 0.009, 0xc98f4e); p.pole([0.16, 1.08, -0.28], [0.03, 1.16, -0.46], 0.009, 0xc98f4e); });
    kit.put({ x: hx + 0.5, z: hz + 0.1, h: Math.PI }, (p) => { p.pole([0, 0, 0], [0, 1.9, 0], 0.014, 0xc98f4e); p.box(0.5, 0.66, 0.02, 0, 1.5, 0, 0xf4f1e8, { pic: 'hope', on: 'both' }); });
    kit.put({ x: -855.6, z: -178.3, h: Math.PI + 0.12 }, (p) => { p.pole([-1.6, 1.98, 0], [1.6, 1.98, 0], 0.012, 0x8a5a34); for (const x of [-1.55, 1.55]) p.pole([x, 0, 0], [x, 2.02, 0], 0.016, 0x8a5a34); p.sheet([[1.5, 1.42, -0.01], [-1.5, 1.42, -0.01], [-1.5, 1.97, -0.01], [1.5, 1.97, -0.01]], 0xf4f1e8, { pic: 'team', both: true }); });
  },
  people: [
    ...QUEUE.map(([x, z], i) => ({ x, z, h: facing(i), pose: POSES[i], role: 'line', look: dressed(1300 + i, { ...(i % 3 ? { scarf: TEAM[i % 2][0] } : {}), ...(i === 4 || i === DRUM ? { height: 1, hand: null, bag: null, top: { kind: 'hoodie', color: 0xa3202c } } : {}) }) })),
    { x: CART.x - 0.1, z: CART.z + 0.65, h: CART.h, pose: 'talk', role: 'host', look: plain(1330, { scarf: 0xf4f1e8, headwear: { kind: 'beanie', color: 0xa3202c, pompom: true } }) },
    { x: CART.x + 0.45, z: CART.z - 1.05, h: Math.PI + 0.1, pose: 'hold', role: 'buyer', look: dressed(1331) }, { x: CART.x - 0.5, z: CART.z - 1.15, h: Math.PI - 0.3, pose: 'talk', role: 'buyer', look: dressed(1332) },
  ],
  step(s, out) { const x = QUEUE[4][0], z = QUEUE[4][1]; out.prop(this.hand, x - 0.26, 1.78 + 0.1 * Math.abs(Math.sin(s * 3.14)), z + 0.08, Math.PI, 0, 0.25 * Math.sin(s * 3.14)); },
  talk: [
    { x: CART.x - 1.3, z: CART.z - 0.5, r: 1.8, hint: 'look at the scarves', who: 'Scarves', gift: { kind: 'button', id: 'go-team', say: 'You get a button: TEAM.' }, lines: [
      'Home on one side, away on the other. You turn it when the score changes.',
      'It says TEAM. My cousin printed them. He was not allowed to be more specific.',
      'Ten for one, fifteen for two, and twenty if you want me to be happy about it.'] },
    { x: QUEUE[7][0], z: QUEUE[7][1] + 1.1, r: 2, hint: 'ask who is playing', who: 'Somebody in line', lines: [
      'I do not know. I saw a line, and it had good energy.',
      'I have been here since the first period of the last game.',
      'We are against the ones in blue. We have always been against them.',
      'Doors at half past five, the puck at seven. Go up the stairs in the lobby and you come in at the top.'] },
  ],
};

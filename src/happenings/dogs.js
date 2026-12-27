// Dog Appreciation Hour on the lawn of the Student Village court: two that chase each other, one that would rather not, a
// small one in a coat, and somebody whose lease says no pets, with a plant.
import { board, dog, dressed, lead, plain, sign, tail, toward } from './props-more.js';

const C = { x: -709.6, z: -236.4 }, RUN = 9; // s a round
const OWNERS = [[-713.9, -238.6, 'talk'], [-712.9, -240.3, 'arms'], [-705.2, -236.0, 'hold'], [-706.4, -231.9, 'stand'], [-711.2, -231.4, 'stand'], [-713.6, -233.6, 'wait']];
/** A run round the lawn: an eight that leans over, t in turns. */
export const chase = (t, o) => { const a = t * Math.PI * 2, r = 2.3 + 0.3 * Math.sin(a * 3); o.x = C.x + r * Math.sin(a) * 0.95; o.z = C.z + r * Math.sin(a) * Math.cos(a) * 1.4; return o; };
const p0 = { x: 0, z: 0 }, p1 = { x: 0, z: 0 };

export default {
  id: 'dogs', title: 'Dog Appreciation Hour', at: { x: C.x, z: C.z, r: 7 },
  open: (hours) => (hours >= 7 && hours < 12.5) || (hours >= 15 && hours < 20),
  way: [[-705, -226], [-690, -222.5]],
  pictures: { rules: sign(200, 230, '#f1ead6', [['DOG', 0.2, 0.17, '#a65a32'], ['APPRECIATION', 0.33, 0.1, '#a65a32'], ['HOUR', 0.46, 0.1, '#a65a32'], ['1 ASK THE HUMAN', 0.61, 0.07], ['2 THEN THE DOG', 0.73, 0.07], ['3 THE DOG DECIDES', 0.85, 0.07]], { border: '#a65a32' }) },
  props(kit) {
    this.a = dog(kit, { ...C, moves: true }, { color: 0x5e4334, light: 0xe7dcc6, ears: 'flop', s: 1.1 }); this.b = dog(kit, { ...C, moves: true }, { color: 0xd8c6a0, light: 0xf4ead6, ears: 'up', s: 0.9, shaggy: true });
    this.ta = tail(kit, C, 0x5e4334, 1.1); this.tb = tail(kit, C, 0xd8c6a0, 0.9);
    dog(kit, { x: -705.9, z: -233.6, h: 2.2 }, { color: 0x8f9490, light: 0xd8dbdc, lies: true, s: 1.25, shaggy: true });
    const small = { x: -712.4, z: -231.5, h: 0.3 }; dog(kit, small, { color: 0xb9793f, light: 0xf0e2c8, ears: 'up', s: 0.55, coat: 0xd94c5c });
    lead(kit, [-711.4, 0.86, -231.5], [small.x, 0.3, small.z - 0.1], 0xa8322d);
    const plant = { x: -705.9, z: -237.4, h: 0.4 }; // on its little wheels
    kit.put({ ...plant, solid: { r: 0.22 } }, (p) => { p.box(0.34, 0.03, 0.34, 0, 0.06, 0, 0xa9743c); for (const x of [-0.13, 0.13]) for (const z of [-0.13, 0.13]) p.ball(0.035, x, 0.035, z, 0x26272b, { n: 5 }); p.tube(0.11, 0.16, 0.22, 9, 0, 0.09, 0, 0xa65a32); for (let i = 0; i < 11; i++) { const a = i * 2.4, l = 0.26 + (i % 3) * 0.1, c = Math.cos(a), s = Math.sin(a), y = 0.5 + (i % 4) * 0.1; p.sheet([[0, 0.3, 0], [c * l * 0.6 - s * 0.09, y, s * l * 0.6 + c * 0.09], [c * l, y + 0.02, s * l], [c * l * 0.6 + s * 0.09, y, s * l * 0.6 - c * 0.09]], i % 2 ? 0x3f7a4a : 0x4f8f52); } });
    lead(kit, [-705.45, 1.06, -236.15], [plant.x, 0.26, plant.z + 0.1], 0x34508f);
    board(kit, { x: -715.6, z: -236.6, h: -1.4 }, { w: 0.62, h: 0.72, y: 0.55, pic: 'rules' });
    kit.put({ x: -707.8, z: -230.6, small: true }, (p) => { p.tube(0.12, 0.14, 0.07, 10, 0, 0, 0, 0x9ea3a6); p.tube(0.115, 0.115, 0.005, 10, 0, 0.066, 0, 0x86a8cc); p.ball(0.035, 0.4, 0.035, 0.2, 0xb8d44a, { n: 7 }); p.ball(0.035, -1.2, 0.035, -0.5, 0xb8d44a, { n: 7 }); });
  },
  people: OWNERS.map(([x, z, pose], i) => ({ x, z, h: i < 2 ? toward(x, z, ...OWNERS[1 - i]) : toward(x, z, C.x, C.z), pose, role: i === 0 ? 'host' : 'owner', look: i === 2 ? plain(1202, { glasses: true, top: { kind: 'cardigan', color: 0x5b6240, under: 0xe7e5e0, accent: 0xe7e5e0 } }) : dressed(1200 + i, i === 4 ? { hand: null } : {}) })),
  step(s, out) {
    for (let i = 0; i < 2; i++) {
      const lag = i ? 0.085 + 0.02 * Math.sin(s * 0.7) : 0, k = i ? 0.9 : 1.1;
      chase(s / RUN - lag, p0); chase(s / RUN - lag + 0.006, p1);
      const h = Math.atan2(p0.x - p1.x, p0.z - p1.z), hop = 0.1 * k * Math.abs(Math.sin(s * 9 + i * 3));
      out.prop(i ? this.b : this.a, p0.x, hop, p0.z, h, 0.09 * Math.sin(s * 18 + i * 6), 0);
      out.prop(i ? this.tb : this.ta, p0.x, hop, p0.z, h, 0, 0.3 * Math.sin(s * 15));
    }
  },
  talk: [
    { x: -712.4, z: -238.4, r: 1.7, hint: 'ask whose dog that is', who: 'Somebody with a lead', gift: { kind: 'button', id: 'dog-hour', say: 'You get a button: THE DOG DECIDES.' }, lines: [
      'The fast one is mine. The faster one is chasing him. It has been since August.',
      'He went to obedience school. He graduated last in his class, but he graduated.',
      'You can pet the grey one. You will have to go to him. He does not do outreach.'] },
    { x: -706.6, z: -236.3, r: 1.4, hint: 'ask about the plant', who: 'Somebody with a plant', lines: [
      'My lease says no pets. This is Fernando.',
      'He knows sit. He is very good at sit. We are working on come.',
      'The dogs respect him. One of them respected him twice this morning.'] },
  ],
};

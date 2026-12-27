// A couch on the sidewalk at the west end, free to whoever can carry it. For now three live on it, with a lamp and a rug.
import { board, plain, sign } from './props-more.js';

const C = { x: -1391.9, z: -262.95, h: Math.PI };  // against the wall where it stands back from the street
const seat = (right, pose, seed, over) => ({ x: C.x - right, z: C.z + 0.42, h: Math.PI, pose, role: 'couch', look: plain(seed, over) });

export default {
  id: 'couch', title: 'Free couch', at: { x: -1392, z: -262, r: 5 },
  open: (hours) => hours >= 10 && hours < 23.5,
  way: [[-1396.5, -261.6], [-1420, -257.5]],
  pictures: { free: sign(200, 230, '#b08a5c', [['FREE', 0.36, 0.28], ['COUCH', 0.6, 0.2], ['WE ARE NOT', 0.78, 0.08], ['INCLUDED', 0.89, 0.08]], { shaky: 1 }), box: sign(120, 120, '#d9c7a0', [['PIZZA', 0.5, 0.24, '#a8322d'], ['ROUND, MOSTLY', 0.72, 0.1]], { border: '#a8322d' }) },
  props(kit) {
    kit.put({ ...C, solid: { w: 2.3, d: 0.95 } }, (p) => {
      const c = 0x6b7a4a, d = 0x566339, o = 0x7a8a56;
      p.box(2.2, 0.3, 0.9, 0, 0.08, 0, d); for (const x of [-0.62, 0, 0.62]) { p.box(0.6, 0.1, 0.62, x, 0.34, -0.12, x ? c : o); p.box(0.6, 0.45, 0.17, x, 0.42, 0.27, x ? c : o, { rx: 0.18 }); }
      p.box(2.2, 0.72, 0.16, 0, 0.12, 0.39, d); for (const x of [-1.04, 1.04]) { p.box(0.2, 0.52, 0.9, x, 0.08, 0, d); p.tube(0.115, 0.115, 0.9, 8, x, 0.6, 0.45, c, { rx: -Math.PI / 2 }); } for (const x of [-0.95, 0.95]) for (const z of [-0.36, 0.36]) p.box(0.07, 0.08, 0.07, x, 0, z, 0x3d2b1f);
      p.box(0.22, 0.16, 0.01, 0.55, 0.14, -0.455, 0xe2762f, { rz: 0.2 }); // a patch
    });
    kit.put({ x: C.x, z: C.z + 1.0, h: 0 }, (p) => { p.box(2.7, 0.012, 1.5, 0, 0, 0, 0x7a2230); p.box(2.4, 0.004, 1.2, 0, 0.012, 0, 0xc79a37); p.box(2.25, 0.004, 1.05, 0, 0.016, 0, 0x27344f); for (let i = 0; i < 5; i++) p.box(0.22, 0.003, 0.22, -0.88 + i * 0.44, 0.02, 0, 0xc79a37, { ry: Math.PI / 4 }); });
    kit.put({ x: C.x + 0.1, z: C.z + 1.35, h: Math.PI, solid: { w: 0.8, d: 0.45 } }, (p) => { // a crate for a table; what is left of dinner
      p.box(0.75, 0.3, 0.42, 0, 0, 0, 0xa9743c); for (const y of [0.07, 0.17]) p.box(0.76, 0.03, 0.43, 0, y, 0, 0x7b5a34); p.box(0.36, 0.045, 0.36, -0.12, 0.3, 0, 0xd9c7a0, { pic: 'box', on: 'top', ry: 0.2 }); p.tube(0.03, 0.03, 0.12, 7, 0.24, 0.3, 0.06, 0xa8322d); p.tube(0.03, 0.03, 0.12, 7, 0.3, 0.3, -0.08, 0x86a8cc);
    });
    kit.put({ x: C.x + 1.5, z: C.z - 0.05, h: 0, solid: { r: 0.16 } }, (p) => { p.tube(0.16, 0.14, 0.04, 10, 0, 0, 0, 0x3c3f45); p.pole([0, 0.04, 0], [0, 1.5, 0], 0.013, 0xc79a37); p.tube(0.24, 0.14, 0.27, 10, 0, 1.4, 0, 0xffe2a8, { glow: 1 }); p.pole([0.1, 0.02, 0], [0.9, 0.012, 0.35], 0.006, 0x26272b); }); // (its cable goes to no socket)
    board(kit, { x: C.x - 1.75, z: C.z + 0.35, h: Math.PI - 0.25 }, { w: 0.62, h: 0.72, y: 0.35, pic: 'free', frame: 0x8a6a44 });
    this.cat = kit.put({ x: C.x - 1.04, z: C.z + 0.1, h: Math.PI + 0.3, moves: true }, (p) => { p.ball(0.12, 0, 0.1, 0.06, 0xe2944a, { sz: 1.6, sy: 0.85 }); p.ball(0.08, 0, 0.17, -0.16, 0xe2944a, {}); for (const s of [-1, 1]) p.box(0.04, 0.055, 0.02, s * 0.045, 0.235, -0.16, 0xc97a34, { rz: s * -0.3 }); p.pole([0, 0.06, 0.22], [0.14, 0.02, 0.12], 0.02, 0xc97a34); });
  },
  people: [seat(-0.62, 'sitLegs', 1401, { hair: { style: 'long', color: 0x2c2019 } }), seat(0.0, 'sitPhone', 1402), seat(0.62, 'sit', 1403, { socks: 0xa8322d, bottom: { kind: 'shorts', color: 0x27344f } }),
    { x: C.x - 1.35, z: C.z + 1.65, h: 0.45, pose: 'arms', role: 'interested', look: plain(1404, { top: { kind: 'jacket', color: 0x4c6a92, accent: 0xe7e5e0 } }) }],
  step(s, out) { out.prop(this.cat, C.x - 1.04, 0.69 + 0.004 * Math.sin(s * 1.9), C.z + 0.1, Math.PI + 0.3); }, // it breathes
  talk: [
    { x: C.x + 0.9, z: C.z + 1.9, r: 2, hint: 'ask about the couch', who: 'The couch', lines: [
      'It is free. You only have to get it up four floors and round one corner. We have measured the corner.',
      'We carried it down on Sunday. We sat down to rest. It is quite nice here.',
      'The lamp is not plugged in. We do not ask it about that.',
      'The cat came with the sidewalk.'] },
  ],
};

// A fine afternoon on the lawn behind the chapel: three who throw a disc and the dog that never gets it, a picnic, somebody
// asleep, and a slack line between two of the trees.
import { basket, blanket, dog, dressed, plain, sign, smooth, toward } from './props-more.js';

const THREE_ = [[91.5, -138], [107, -134.8], [99, -130.6]], MID = [99, -134.5], BEAT = 3.6, AIR = 1.7;
const LINE = [[131.92, -135.52], [138.72, -135.28]]; // (trunks of the plan: src/trees-landscape.js)
const TREAD = 0.52, ROOTS = -0.547; // (the lawn's height at the first trunk: the band is level, the lawn is not)
/** The disc and the dog: throw n goes from one of the three to the next. */
const _d = { n: 0, t: 0, u: 0, x: 0, y: 0, z: 0, spin: 0, dogX: 0, dogZ: 0, dogH: 0, runs: false };
export function disc(s, o = _d) {
  const n = Math.floor(s / BEAT), t = s - n * BEAT, a = THREE_[((n % 3) + 3) % 3], b = THREE_[(((n + 1) % 3) + 3) % 3], u = Math.min(1, t / AIR), curve = Math.sin(Math.PI * u) * 1.6 * (n % 2 ? 1 : -1), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
  const r = smooth(0.35, 2.7, t), ax = a[0] + (MID[0] - a[0]) * 0.42, az = a[1] + (MID[1] - a[1]) * 0.42, bx = b[0] + (MID[0] - b[0]) * 0.42, bz = b[1] + (MID[1] - b[1]) * 0.42;
  o.n = ((n % 3) + 3) % 3; o.t = t; o.u = u; o.spin = (s * 22) % (2 * Math.PI);
  o.x = a[0] + (b[0] - a[0]) * u + nx * curve; o.z = a[1] + (b[1] - a[1]) * u + nz * curve; o.y = 1.15 + 1.5 * Math.sin(Math.PI * u) * (0.8 + 0.2 * u);
  o.dogX = ax + (bx - ax) * r; o.dogZ = az + (bz - az) * r; o.dogH = Math.atan2(ax - bx, az - bz); o.runs = r > 0.01 && r < 0.99;
  return o;
}

const PIC = { x: 115.5, z: -133.3, h: 0.3 };
const seat = (right, ahead, pose, seed, face = 0) => { const c = Math.cos(PIC.h), s = Math.sin(PIC.h); return { x: PIC.x + c * right - s * ahead, z: PIC.z - s * right - c * ahead, h: PIC.h + face, pose, role: 'picnic', look: plain(seed) }; };

export default {
  id: 'beach', title: 'An afternoon on the lawn', at: { x: 116, z: -138, r: 25 },
  open: (hours) => hours >= 11 && hours < 18.25, seasons: ['spring', 'summer', 'autumn'],
  way: [[92, -133], [76.5, -128]],
  keep: [{ x: 99, z: -134.5, r: 9 }, { x: 115.5, z: -133.3, r: 3 }, { x: 125.6, z: -138.5, r: 2 }, { x: 135.4, z: -135.4, r: 4.2 }],
  pictures: { wake: sign(150, 110, '#f4f1e8', [['WAKE ME', 0.42, 0.24], ['AT FOUR', 0.74, 0.24, '#a8322d'], ['OR IN MAY', 0.93, 0.1]], { shaky: 1 }) },
  props(kit) {
    this.disc = kit.put({ x: MID[0], z: MID[1], moves: true }, (p) => { p.tube(0.135, 0.12, 0.028, 12, 0, 0, 0, 0xf0c24a); p.tube(0.06, 0.06, 0.003, 8, 0, 0.028, 0, 0xa8322d); });
    this.dog = dog(kit, { x: MID[0], z: MID[1], moves: true }, { color: 0xc98f4e, light: 0xf0e2c8, s: 1.05 });
    blanket(kit, PIC);
    basket(kit, { x: PIC.x + 0.25, z: PIC.z - 0.1, h: 0.9 });
    kit.put({ x: PIC.x - 0.35, z: PIC.z + 0.12, y: 0.022, small: true }, (p) => { // half a melon, cups, a cake with one candle
      p.ball(0.15, 0, 0.02, 0, 0x3f7a4a, { sy: 0.8, n: 8 }); p.tube(0.135, 0.135, 0.012, 10, 0, 0.09, 0, 0xd94c5c); for (let i = 0; i < 6; i++) p.box(0.012, 0.006, 0.02, 0.07 * Math.cos(i * 1.05), 0.102, 0.07 * Math.sin(i * 1.05), 0x1b1918);
      for (const [x, z, c] of [[0.3, 0.2, 0x86a8cc], [0.05, 0.36, 0xe2762f], [-0.25, 0.3, 0x86a8cc]]) p.tube(0.03, 0.04, 0.1, 7, x, 0, z, c);
      p.tube(0.11, 0.11, 0.08, 10, -0.1, 0, -0.38, 0xf6efd8); p.box(0.01, 0.07, 0.01, -0.1, 0.08, -0.38, 0x86a8cc);
    });
    // asleep: a towel, a book over the face, a note
    kit.put({ x: 125.6, z: -138.5, h: 0.15, lies: true }, (p) => { p.box(0.85, 0.018, 2, 0, 0, 0, 0x2d6b70); for (const z of [-0.7, -0.35, 0, 0.35, 0.7]) p.box(0.85, 0.003, 0.09, 0, 0.018, z, 0xe7dcc6); p.box(0.2, 0.03, 0.15, 0, 0.29, 0.74, 0x34508f, { rx: 0.1 }); });
    kit.card({ x: 124.5, z: -137.6, h: 2.9, y: 0, small: false }, { w: 0.36, h: 0.26, pic: 'wake' });
    // the slack line: the band, its ratchet, cloth round the trunks
    kit.put({ x: LINE[0][0], z: LINE[0][1], hangs: true, solid: [0.2, 0.35, 0.5, 0.65, 0.8].map((u) => ({ x: (LINE[1][0] - LINE[0][0]) * u, z: (LINE[1][1] - LINE[0][1]) * u, r: 0.12 })) }, (p) => {
      const d = [LINE[1][0] - LINE[0][0], LINE[1][1] - LINE[0][1]]; p.pole([0, TREAD, 0], [d[0], TREAD, d[1]], 0.018, 0xe2762f);
      for (const [x, z] of [[0, 0], d]) p.tube(0.27, 0.27, 0.16, 9, x, TREAD - 0.09, z, 0x5b6240, { open: true }); p.box(0.22, 0.07, 0.08, 0.75, TREAD - 0.04, 0.03, 0x9ea3a6);
    });
    kit.put({ x: 134.6, z: -133.9, y: 0, small: true }, (p) => { p.box(0.12, 0.07, 0.28, 0, 0, 0, 0xe7e5e0); p.box(0.12, 0.07, 0.28, 0.17, 0, 0.06, 0xe7e5e0, { ry: 0.4 }); p.ball(0.17, 0.6, 0.12, 0.1, 0x27344f, { sy: 0.8 }); });
  },
  people: [
    ...THREE_.map(([x, z], i) => ({ x, z, h: toward(x, z, MID[0], MID[1]), pose: 'stand', role: 'disc', look: plain(201 + i, { bottom: { kind: 'shorts', color: [0x27344f, 0xa99567, 0x3c3f45][i] }, top: { kind: 'tshirt', color: [0x86a8cc, 0xe7e5e0, 0xd89aa6][i] } }) })),
    { x: LINE[0][0] + 1, z: LINE[0][1], y: ROOTS + TREAD, h: -Math.PI / 2, pose: 'cheer', role: 'slack line', moves: true, look: plain(205, { bottom: { kind: 'leggings', color: 0x3c3f45 }, shoes: { color: 0xd29c74, sole: 0xd29c74 }, skin: 0xd29c74 }) },
    { x: 135.2, z: -133.4, h: 0.1, pose: 'talk', role: 'host', look: plain(206) },
    seat(-0.45, -1.05, 'cross', 210, 0), seat(1.2, 0.15, 'stretched', 211, Math.PI / 2), seat(-0.4, 1.1, 'knees', 212, Math.PI),
    { x: 125.6, z: -138.5, h: 0.15, pose: 'lie', role: 'asleep', look: plain(213, { glasses: null, headwear: null, bottom: { kind: 'shorts', color: 0x6f88a8 } }) },
  ],
  step(s, out) {
    const d = disc(s), N = (d.n + 1) % 3;
    out.prop(this.disc, d.x, d.y, d.z, d.spin, 0, 0.18 * Math.sin(Math.PI * d.u));
    const run = d.runs, hop = run ? Math.abs(Math.sin(s * 11)) * 0.09 : 0;
    out.prop(this.dog, d.dogX, hop, d.dogZ, d.dogH, run ? 0.12 * Math.sin(s * 11) : 0, 0);
    for (let i = 0; i < 3; i++) { const x = THREE_[i][0], z = THREE_[i][1], to = i === d.n ? N : i === N ? d.n : d.n, q = THREE_[to]; out.person(i, x, z, Math.atan2(x - q[0], z - q[1]), i === d.n && d.t < 0.7 ? 'point' : i === N && d.t > 1.1 && d.t < 2.9 ? 'hold' : 'stand', 0); }
    // over the band and back, with a pause in the middle to reconsider
    const T = 34, t = ((s % T) + T) % T, there = t < T / 2, v = there ? t / (T / 2) : 2 - t / (T / 2), u = 0.14 + 0.72 * (0.5 * smooth(0.06, 0.42, v) + 0.5 * smooth(0.6, 0.95, v)), dx = LINE[1][0] - LINE[0][0], dz = LINE[1][1] - LINE[0][1];
    const go = (v > 0.08 && v < 0.4) || (v > 0.62 && v < 0.93), h = Math.atan2(-dx, -dz) + (there ? 0 : Math.PI);
    out.person(3, LINE[0][0] + dx * u, LINE[0][1] + dz * u, h, go ? 'walk' : 'cheer', go ? 0.45 : 0);
  },
  talk: [
    { x: 105.6, z: -133.3, r: 2.6, hint: 'ask about the dog', who: 'Second Place\'s human', lines: [
      'He has never caught it. He is an optimist.',
      'We have thrown it four hundred times. He thinks the next one is his.',
      'His name is Second Place.'] },
    { x: 135.3, z: -132.7, r: 1.7, hint: 'ask how it is done', who: 'The coach', lines: [
      'You look at the far tree. You do not look at the near ground. The near ground looks at you.',
      'It is only half a metre up. My pride is higher.',
      'The secret is to fall in the direction you wanted to go.'] },
    { x: 114.4, z: -131.2, r: 1.8, hint: 'say hello', who: 'The picnic', lines: [
      'It is nobody\'s birthday. We had a cake and worked backwards.',
      'The river is right there. We have been going to walk to it for two years.'] },
  ],
};

// The Great Egg Drop on the plaza before the science center: a tower of poles, a pulley, and one egg after another in
// something its owner believes in. A drop every 36 s; which contraption, and how it ends, follows from the clock alone.
import { board, clipboard, dressed, plain, sign, smooth, toward } from './props-more.js';
const WAITS = ['stand', 'wait', 'arms', 'phone', 'stand', 'talk', 'stand'];

const T = { x: 624.5, z: 133.2, h: 0 };           // the target; the tower's arm hangs over it
const HIGH = 5.3, EVERY = 36, UP = 20, LET = 25;  // m; s: hoisted until, let go at
const WAYS = [ // [name, metres a second at most (a parachute), does the egg live?]
  ['box', 99, false], ['chute', 1.9, true], ['balloons', 1.3, true], ['wings', 99, false]];
/** Which one it is, how high it hangs, and how long ago it landed (below zero: not yet). */
const _o = { run: 0, t: 0, k: 0, y: 0, since: 0, lives: false };
export function drop(s, o = _o) {
  const run = Math.floor(s / EVERY), t = s - run * EVERY, k = (((run * 7 + (run >> 2)) % 4) + 4) % 4, fast = WAYS[k][1];
  const u = Math.max(0, t - LET), fall = Math.min(4.9 * u * u, fast * u), y = t < LET ? 0.75 + (HIGH - 0.75) * smooth(6, UP, t) : Math.max(0.02, HIGH - fall);
  const down = LET + (fast > 50 ? Math.sqrt(HIGH / 4.9) : HIGH / fast);
  o.run = run; o.t = t; o.k = k; o.y = y; o.since = t - down; o.lives = WAYS[k][2];
  return o;
}
const CROWD = [[620.6, 131.2], [621.1, 134.9], [622.2, 136.2], [627.9, 135.9], [628.7, 134.2], [628.9, 131.9], [627.6, 130.5]];

export default {
  id: 'eggdrop', title: 'The Great Egg Drop', at: { x: 624.5, z: 133.3, r: 6.5 },
  open: (hours, day) => day % 7 !== 0 && day % 2 === 0 ? hours >= 10.5 && hours < 17.5 : hours >= 13 && hours < 18,
  way: [[619, 129.4], [617.6, 109]],
  pictures: {
    title: sign(360, 200, '#fbf6e6', [['THE GREAT', 0.3, 0.17], ['EGG DROP', 0.58, 0.24, '#34508f'], ['NEWTON WAS HERE. SO WAS LUNCH.', 0.78, 0.09], ['HARD HATS FOR EGGS ONLY', 0.91, 0.075, '#a8322d']], { border: '#34508f' }),
    score: sign(220, 200, '#2e4a38', [['EGGS 3', 0.4, 0.24, '#f4f1e8'], ['GRAVITY 41', 0.74, 0.24, '#f4f1e8'], ['BEST OF 99', 0.92, 0.08, '#c7d6c0']], { border: '#8a5a34', shaky: 0.8 }),
  },
  props(kit) {
    kit.put({ x: T.x, z: T.z, h: T.h, solid: [{ x: -1.3, z: 1.15, r: 0.12 }, { x: 1.3, z: 1.15, r: 0.12 }, { x: 0, z: 2.05, r: 0.12 }] }, (p) => { // three legs, the arm and its pulley
      const top = [0, HIGH + 0.9, 0.75], pale = 0xd8dbdc;
      for (const [x, z] of [[-1.3, 1.15], [1.3, 1.15], [0, 2.05]]) { p.pole([x, 0, z], top, 0.035, pale); p.box(0.3, 0.04, 0.3, x, 0, z, 0x3c3f45); }
      for (const f of [0.28, 0.55, 0.8]) { const q = [[-1.3, 1.15], [1.3, 1.15], [0, 2.05]].map(([x, z]) => [x * (1 - f), top[1] * f, z + (top[2] - z) * f]); for (let i = 0; i < 3; i++) p.pole(q[i], q[(i + 1) % 3], 0.02, 0xe2762f); }
      p.pole(top, [0, HIGH + 0.98, -0.15], 0.035, pale); p.tube(0.09, 0.09, 0.05, 10, 0.025, HIGH + 0.88, 0, 0xc79a37, { rz: Math.PI / 2 });
      p.pole([0.06, HIGH + 0.85, 0], [1.25, 1.0, 1.1], 0.006, 0xe8e6df); // the rope down to the winch
      p.box(0.2, 0.22, 0.2, 1.22, 0.88, 1.1, 0xa8322d);
    });
    kit.put({ x: T.x, z: T.z, h: 0.3 }, (p) => { // the sheet on the ground with its rings, and some history
      p.tube(1.25, 1.25, 0.012, 20, 0, 0, 0, 0xe7e5e0); p.tube(0.85, 0.85, 0.004, 20, 0, 0.012, 0, 0x86a8cc); p.tube(0.45, 0.45, 0.004, 16, 0, 0.016, 0, 0xe7e5e0); p.tube(0.16, 0.16, 0.004, 12, 0, 0.02, 0, 0xa8322d);
      for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.3 + 0.1 * i; p.tube(0.09, 0.07, 0.006, 7, Math.cos(a) * r, 0.018, Math.sin(a) * r, 0xf6efd8); p.ball(0.03, Math.cos(a) * r, 0.026, Math.sin(a) * r, 0xf0a81c, { sy: 0.5, n: 5 }); }
    });
    // the four that take turns: each comes up from below the ground when it is its turn
    const egg = (p, y) => p.ball(0.032, 0, y, 0, 0xf3e3cf, { sy: 1.3, n: 7 }), moves = { x: T.x, z: T.z, moves: true };
    this.ways = [
      kit.put(moves, (p) => { p.box(0.3, 0.26, 0.3, 0, 0, 0, 0xb08a5c); p.box(0.305, 0.264, 0.06, 0, 0, 0, 0xd8dbdc); p.box(0.06, 0.262, 0.306, 0, 0, 0, 0xd8dbdc); egg(p, 0.3); }),
      kit.put(moves, (p) => { p.box(0.16, 0.14, 0.16, 0, 0, 0, 0x34508f); egg(p, 0.17); for (let k = 0; k < 6; k++) { const a = k * 1.0472; p.pole([0.05 * Math.cos(a), 0.14, 0.05 * Math.sin(a)], [0.5 * Math.cos(a), 0.72, 0.5 * Math.sin(a)], 0.005, 0xe8e6df); } p.tube(0.52, 0.3, 0.2, 9, 0, 0.7, 0, 0xe2762f, { open: true }); p.tube(0.3, 0.02, 0.09, 9, 0, 0.9, 0, 0xe7e5e0, { open: true }); }),
      kit.put(moves, (p) => { p.tube(0.1, 0.13, 0.13, 8, 0, 0, 0, 0xa9743c); egg(p, 0.14); [0xd94c5c, 0xf0b81c, 0x3f9a6a, 0x86a8cc, 0x9a6fc0].forEach((c, k) => { const a = k * 1.2566, x = 0.17 * Math.cos(a), z = 0.17 * Math.sin(a), y = 0.62 + (k % 2) * 0.12; p.pole([0, 0.12, 0], [x, y - 0.14, z], 0.004, 0xe8e6df); p.ball(0.14, x, y, z, c, { n: 8, sy: 1.15 }); }); }),
      kit.put(moves, (p) => { p.tube(0.07, 0.07, 0.34, 8, 0, 0.02, 0, 0xe7e5e0); p.tube(0.07, 0.0, 0.12, 8, 0, 0.36, 0, 0xa8322d); egg(p, 0.42); for (const k of [-1, 1]) p.sheet([[0, 0.06, 0.02], [k * 0.42, 0.02, 0.05], [k * 0.3, 0.2, 0], [0, 0.28, 0]], 0xc79a37); }),
    ];
    this.splat = kit.put(moves, (p) => { p.tube(0.24, 0.2, 0.008, 9, 0, 0.02, 0, 0xf6efd8); p.ball(0.06, 0.03, 0.03, 0.01, 0xf0a81c, { sy: 0.5 }); p.box(0.05, 0.02, 0.04, -0.12, 0.03, 0.08, 0xf3e3cf, { ry: 0.6 }); p.box(0.04, 0.02, 0.05, 0.13, 0.03, -0.09, 0xf3e3cf, { ry: 1.6 }); });
    this.rope = kit.put(moves, (p) => p.pole([0, 0, 0], [0, 1, 0], 0.006, 0xe8e6df));
    const desk = { x: 618.7, z: 134.6, h: Math.PI / 2 };
    kit.table({ ...desk }, { cloth: 0x34508f });
    kit.put({ x: 618.75, z: 135.0, y: 0.746, small: true, h: Math.PI / 2 }, (p) => { p.box(0.3, 0.06, 0.3, 0, 0, 0, 0xa7a9ad); for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) if ((i * 5 + j) % 4) p.ball(0.022, -0.11 + i * 0.055, 0.065, -0.11 + j * 0.055, 0xf3e3cf, { sy: 1.3, n: 5 }); });
    kit.put({ x: 618.7, z: 134.2, y: 0.746, small: true, h: 0.2 }, (p) => { p.box(0.12, 0.1, 0.12, 0, 0, 0, 0xc79a37); p.tube(0.045, 0.045, 0.05, 8, 0.25, 0, 0, 0xd8dbdc); p.box(0.2, 0.02, 0.05, 0.05, 0.0, 0.2, 0xa8322d); });
    board(kit, { x: 619.4, z: 131.0, h: 1.1 }, { w: 1.1, h: 0.62, pic: 'title' });
    board(kit, { x: 622.0, z: 129.9, h: 0.2 + Math.PI * 0 }, { w: 0.75, h: 0.68, pic: 'score', frame: 0x8a5a34 });
    clipboard(kit, { x: 627.0, z: 136.6, h: toward(627, 136.6, T.x, T.z) });
  },
  people: [
    { x: 625.75, z: 135.15, h: 0.5, pose: 'hold', role: 'winch', look: plain(301, { headwear: { kind: 'helmet', color: 0xf0c24a }, top: { kind: 'vest', color: 0xe2762f, under: 0xe7e5e0 } }) },
    { x: 617.85, z: 134.6, h: -Math.PI / 2, pose: 'arms', role: 'host', look: dressed(302, { top: { kind: 'coat', color: 0xe7e5e0, accent: 0xd8d6d0 }, glasses: true, bag: null, hand: null }) },
    { x: 627.0, z: 136.6, h: toward(627, 136.6, T.x, T.z), pose: 'hold', role: 'statistics', look: plain(303, { top: { kind: 'coat', color: 0xe7e5e0, accent: 0xd8d6d0 } }) },
    ...CROWD.map(([x, z], i) => ({ x, z, h: toward(x, z, T.x, T.z), pose: WAITS[i], role: 'crowd', look: dressed(310 + i) })),
  ],
  step(s, out) {
    const d = drop(s);
    for (let k = 0; k < this.ways.length; k++) { const w = this.ways[k], on = k === d.k && !(d.since > 0 && !d.lives && d.since > 7); out.prop(w, T.x, on ? d.y : -9, T.z, d.k === 3 && d.t > LET ? d.y * 1.4 : 0.4 + 0.25 * Math.sin(s * 0.9), d.since > 0 && !d.lives ? 1.2 : 0.06 * Math.sin(s * 1.7), 0); }
    const hangs = d.t < LET; // (the rope is as long as it has to be: it goes up into the pulley)
    out.prop(this.rope, T.x, hangs ? d.y + 0.35 : HIGH - 0.1, T.z, 0);
    out.prop(this.splat, T.x + 0.12, d.since > 0 && !d.lives ? 0.01 : -9, T.z - 0.1, d.run);
    for (let i = 0; i < CROWD.length; i++) { // they watch it go up, and have an opinion when it is down
      const x = CROWD[i][0], z = CROWD[i][1], after = d.since > 0.2 + i * 0.12 && d.since < 5.5, pose = after ? (d.lives ? (i % 2 ? 'cheer' : 'clap') : (i % 3 ? 'arms' : 'talk')) : WAITS[i];
      out.person(3 + i, x, z, Math.atan2(x - T.x, z - T.z), pose, 0);
    }
  },
  talk: [
    { x: 619.75, z: 134.6, r: 1.7, hint: 'ask the judge', who: 'The judge', gift: { kind: 'sticker', id: 'egg-drop', say: 'You get a sticker: I SAW IT FALL.' }, lines: [
      'The rules: the egg goes up, the egg comes down. The rest is engineering.',
      'We tried a hard-boiled one. There was an inquiry.',
      'The balloons keep winning. The physics people say it is not in the spirit of falling.',
      'Omelettes at five. Please do not ask questions about the omelettes.'] },
    { x: 627.3, z: 133.2, r: 1.5, hint: 'ask about the odds', who: 'Statistics', lines: [
      'Eggs three, gravity forty-one. The eggs have a good feeling about the next one.',
      'I am writing my thesis on this. It is mostly yolk.'] },
  ],
};

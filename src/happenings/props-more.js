// Things that several events along the avenue use: instruments, dogs, a camera, string lights, blankets. Each is
// a function (kit, at, ...) -> the number of the thing, as kit's own (src/happenings/kit.js). What somebody holds is put where he
// stands and turned as he is: his hands are where the poses of src/character.js have them (for a body of height 1).
import { darker } from './kit.js';
import { fit, letter } from './sheet.js';

const WOOD = 0xb9793f, BRASS = 0xd8a93a, STEEL = 0x9ea3a6, BLACK = 0x26272b;

/** A guitar as it hangs before somebody in the pose 'strum'. */
export const guitar = (kit, at, color = WOOD) => kit.put({ key: `guitar/${color}`, ...at }, (p) => {
  const o = { rx: -Math.PI / 2 }, dark = darker(color, 0.6);
  p.tube(0.195, 0.195, 0.09, 12, 0.16, 1.0, -0.13, dark, o); p.tube(0.15, 0.15, 0.09, 10, -0.06, 1.06, -0.13, dark, o);
  p.tube(0.185, 0.185, 0.006, 12, 0.16, 1.0, -0.218, color, o); p.tube(0.142, 0.142, 0.007, 10, -0.06, 1.06, -0.218, color, o);
  p.tube(0.045, 0.045, 0.004, 8, 0.03, 1.035, -0.226, BLACK, o); p.box(0.14, 0.03, 0.02, 0.2, 0.96, -0.23, BLACK, { rz: 1.3 });
  p.pole([-0.16, 1.09, -0.21], [-0.62, 1.225, -0.21], 0.021, darker(color, 0.75)); p.box(0.16, 0.075, 0.025, -0.69, 1.205, -0.205, dark, { rz: -0.28 });
  p.pole([-0.02, 1.02, -0.235], [-0.62, 1.225, -0.235], 0.004, 0xe8e6df);
});
/** The open case before a player: coins, notes, and what else people leave. */
export const openCase = (kit, at) => kit.put({ solid: { w: 1.15, d: 0.5 }, ...at }, (p) => {
  const red = 0x7a2230;
  p.box(1.1, 0.1, 0.42, 0, 0, 0, BLACK); p.box(1.02, 0.012, 0.35, 0, 0.095, 0, red); p.box(1.1, 0.42, 0.05, 0, 0.09, 0.25, BLACK, { rx: 0.25 }); p.box(1.02, 0.35, 0.01, 0, 0.125, 0.225, red, { rx: 0.25 });
  for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.045 * Math.sqrt(i); p.tube(0.016, 0.016, 0.006, 6, 0.1 + Math.cos(a) * r * 2, 0.107 + (i % 3) * 0.004, Math.sin(a) * r, i % 3 ? 0xc9cdd0 : 0xc98a4a); }
  for (const [x, z, r] of [[-0.18, 0.05, 0.3], [-0.3, -0.06, -0.5], [0.33, 0.08, 1.1]]) p.box(0.15, 0.008, 0.065, x, 0.107, z, 0x9fb89a, { ry: r });
  p.box(0.09, 0.012, 0.2, -0.42, 0.107, 0.02, 0xe2762f, { ry: 0.5 }); // (one sock)
});
/** A small amplifier. */
export const amp = (kit, at) => kit.put({ solid: { w: 0.42, d: 0.26 }, key: 'amp', ...at }, (p) => {
  p.box(0.42, 0.4, 0.24, 0, 0.02, 0, BLACK); p.box(0.37, 0.27, 0.012, 0, 0.05, -0.122, 0x6b5a48); p.box(0.38, 0.05, 0.012, 0, 0.345, -0.122, 0xc9b27a);
  p.box(0.02, 0.02, 0.01, 0.15, 0.36, -0.13, 0xff5a3c, { glow: 1 }); p.box(0.16, 0.025, 0.04, 0, 0.43, 0, 0x3c3f45);
});

/** The mouth of a horn, to the front: r0 at x, y, z, r1 l further on, its inside a darker brass. */
const bell = (p, r0, r1, l, x, y, z) => {
  p.tube(r0, r1, l, 10, x, y, z, BRASS, { open: true, rx: -Math.PI / 2 });
  const at = (k, r, d) => { const a = (k / 10) * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z - d]; };
  for (let k = 0; k < 10; k++) p.quad(at(k + 1, r1, l), at(k, r1, l), at(k, r0 * 0.9, 0.01), at(k + 1, r0 * 0.9, 0.01), darker(BRASS, 0.7));
};
/** In the pose 'horn': a trumpet, a trombone (its slide is slide, a thing of its own that goes to and fro), a sousaphone. */
export const trumpet = (kit, at) => kit.put({ key: 'trumpet', ...at }, (p) => {
  p.pole([0, 1.535, -0.15], [0, 1.5, -0.5], 0.009, BRASS); p.pole([0, 1.43, -0.22], [0, 1.41, -0.44], 0.009, BRASS); bell(p, 0.012, 0.065, 0.13, 0, 1.5, -0.5);
  for (const z of [-0.29, -0.325, -0.36]) p.tube(0.013, 0.013, 0.14, 6, 0, 1.41, z, darker(BRASS, 0.85));
});
export const trombone = (kit, at) => kit.put({ key: 'trombone', ...at }, (p) => {
  p.pole([0.02, 1.535, -0.15], [0.02, 1.5, -0.62], 0.009, BRASS); p.pole([-0.09, 1.55, 0.3], [-0.09, 1.52, -0.45], 0.011, BRASS); p.pole([-0.09, 1.55, 0.3], [0.02, 1.53, -0.16], 0.01, BRASS); bell(p, 0.014, 0.1, 0.24, -0.09, 1.52, -0.42);
});
export const slide = (kit, at) => kit.put({ key: 'slide', moves: true, ...at }, (p) => { p.pole([0.02, 1.505, -0.4], [0.02, 1.47, -0.9], 0.011, 0xe6c56a); p.pole([0.02, 1.44, -0.4], [0.02, 1.41, -0.9], 0.011, 0xe6c56a); p.pole([0.02, 1.48, -0.9], [0.02, 1.4, -0.9], 0.011, 0xe6c56a); });
export const sousaphone = (kit, at) => kit.put({ key: 'sousaphone', ...at }, (p) => {
  const ring = (k) => { const a = (k / 12) * Math.PI * 2; return [0.33 * Math.cos(a) + 0.02, 1.2 + 0.36 * Math.sin(a), -0.05 - 0.14 * Math.cos(a) + 0.12 * Math.sin(a)]; }; // round the body, over the left shoulder
  for (let k = 0; k < 12; k++) p.pole(ring(k), ring(k + 1), 0.035, k % 2 ? BRASS : darker(BRASS, 0.93));
  p.pole([0.02, 1.5, -0.15], [0.12, 1.42, -0.3], 0.012, BRASS); p.pole([0.12, 1.42, -0.3], ring(1), 0.02, BRASS);
  p.pole([-0.14, 1.5, 0.12], [-0.16, 1.98, 0.02], 0.045, BRASS); p.pole([-0.16, 1.98, 0.02], [-0.16, 2.06, -0.12], 0.055, BRASS); bell(p, 0.06, 0.31, 0.26, -0.16, 2.06, -0.1);
});

/** A dog, its head to the front. lies: on the ground. s: size, 1 is knee high. Its tail is a thing of its own when it wags. */
export function dog(kit, at, { color = 0xb9854c, light = 0xe7dcc6, ears = 'flop', lies = false, s = 1, shaggy = false, coat = null } = {}) {
  return kit.put({ key: `dog/${color}/${light}/${ears}/${lies}/${s}/${shaggy}/${coat}`, solid: at.moves ? null : { r: 0.3 * s }, ...at }, (p) => {
    const k = (v) => v * s, y = lies ? 0.13 : 0.4, dark = darker(color, 0.72), f = shaggy ? 1.22 : 1;
    p.ball(k(0.15) * f, 0, k(y), k(0.16), color, { sz: 1.45, sy: 0.95 }); p.ball(k(0.165) * f, 0, k(y + 0.02), k(-0.1), color, { sz: 1.25 }); p.ball(k(0.11), 0, k(y - 0.03), k(-0.25), light, { sz: 0.8 });
    const hy = k(y + (lies ? 0.17 : 0.24)), hz = k(-0.36);
    p.pole([0, k(y + 0.06), k(-0.22)], [0, hy, hz], k(0.07), color); p.ball(k(0.115) * f, 0, hy, hz, color, {}); p.box(k(0.09), k(0.075), k(0.14), 0, hy - k(0.06), hz - k(0.14), light); p.box(k(0.045), k(0.03), k(0.02), 0, hy - k(0.005), hz - k(0.212), 0x1b1918);
    for (const e of [-1, 1]) {
      p.box(k(0.018), k(0.022), k(0.012), e * k(0.048), hy + k(0.02), hz - k(0.108), 0x1b1918);
      if (ears === 'flop') p.box(k(0.03), k(0.13), k(0.08), e * k(0.115), hy - k(0.07), hz + k(0.01), dark, { rz: e * 0.25 }); else p.box(k(0.06), k(0.11), k(0.025), e * k(0.065), hy + k(0.07), hz + k(0.02), dark, { rz: e * -0.2 });
      if (lies) { p.box(k(0.07), k(0.06), k(0.3), e * k(0.1), 0, k(-0.36), light); p.box(k(0.09), k(0.1), k(0.24), e * k(0.15), 0, k(0.22), color); } else for (const z of [-0.17, 0.24]) { p.pole([e * k(0.08), k(y), k(z)], [e * k(0.085), k(0.02), k(z + 0.01)], k(0.032), z < 0 ? light : color); p.box(k(0.07), k(0.035), k(0.1), e * k(0.085), 0, k(z - 0.015), light); }
    }
    p.box(k(0.2), k(0.03), k(0.05), 0, k(y + 0.1), k(-0.265), coat ?? 0xa8322d, { rx: -0.8 });
    if (coat) p.ball(k(0.185) * f, 0, k(y + 0.015), k(0.04), coat, { sz: 1.3, sy: 0.93 });
    if (!at.moves) p.pole([0, k(y + 0.05), k(0.36)], [k(0.03), k(lies ? 0.05 : y + 0.24), k(0.52)], k(0.022), color);
  });
}
export const tail = (kit, at, color, s = 1) => kit.put({ moves: true, small: true, key: `tail/${color}/${s}`, ...at }, (p) => p.pole([0, 0.45 * s, 0.35 * s], [0, 0.66 * s, 0.5 * s], 0.022 * s, color));
/** A lead from a hand to a collar: both as [x, y, z] of the world. */
export const lead = (kit, a, b, color = 0x34508f) => kit.put({ x: a[0], z: a[2], small: true }, (p) => { const m = [(b[0] - a[0]) / 2, (a[1] + b[1]) / 2 - 0.12, (b[2] - a[2]) / 2]; p.pole([0, a[1], 0], m, 0.006, color); p.pole(m, [b[0] - a[0], b[1], b[2] - a[2]], 0.006, color); });

/** A film camera on its tripod: the lens to the front at eye height. */
export const camera = (kit, at) => kit.put({ solid: { r: 0.42 }, key: 'camera', ...at }, (p) => {
  for (let k = 0; k < 3; k++) { const a = k * 2.0944 + Math.PI; p.pole([Math.sin(a) * 0.42, 0.01, Math.cos(a) * 0.42], [Math.sin(a) * 0.05, 1.22, Math.cos(a) * 0.05], 0.015, BLACK); }
  p.tube(0.05, 0.06, 0.12, 8, 0, 1.2, 0, 0x4b4f55); p.box(0.14, 0.19, 0.34, 0, 1.33, 0.02, 0x33363b); p.tube(0.055, 0.07, 0.14, 8, 0, 1.43, -0.15, BLACK, { rx: -Math.PI / 2 }); p.box(0.2, 0.15, 0.09, 0, 1.36, -0.33, BLACK); p.tube(0.05, 0.05, 0.004, 8, 0, 1.43, -0.376, 0x4a6a8c, { rx: -Math.PI / 2 });
  p.box(0.13, 0.09, 0.02, -0.14, 1.5, 0.05, 0x33363b, { ry: Math.PI / 2 - 0.4 }); p.pole([0.05, 1.3, 0.1], [0.12, 1.15, 0.45], 0.01, BLACK); p.box(0.02, 0.02, 0.01, 0.03, 1.49, -0.155, 0xff3b2f, { glow: 1 });
});
/** A lamp on a stand, two metres up, a warm sheet of light to the front. */
export const filmLight = (kit, at) => kit.put({ solid: { r: 0.35 }, key: 'film-light', ...at }, (p) => {
  for (let k = 0; k < 3; k++) { const a = k * 2.0944 + 0.5; p.pole([Math.sin(a) * 0.4, 0.01, Math.cos(a) * 0.4], [0, 0.5, 0], 0.012, BLACK); }
  p.pole([0, 0.3, 0], [0, 2.05, 0], 0.014, STEEL); p.box(0.62, 0.46, 0.07, 0, 1.95, 0, BLACK, { rx: 0.25 }); p.box(0.56, 0.4, 0.02, 0, 1.985, -0.045, 0xfff0cc, { rx: 0.25, glow: 1 });
  p.box(0.62, 0.02, 0.2, 0, 2.42, -0.12, BLACK, { rx: 0.7 });
});
/** A long pole with a furry microphone, from the hands of 'hold' up and forward. */
export const boom = (kit, at) => kit.put({ key: 'boom', ...at }, (p) => { p.pole([0.02, 0.86, 0.12], [0, 2.32, -2.0], 0.013, BLACK); p.ball(0.07, 0, 2.27, -2.08, 0x8d8a84, { sz: 2.1 }); });
export const clipboard = (kit, at) => kit.put({ small: true, key: 'clipboard', ...at }, (p) => { p.box(0.24, 0.012, 0.32, 0, 1.13, -0.38, 0x8a5a34, { rx: 0.5 }); p.box(0.21, 0.004, 0.27, 0, 1.146, -0.38, 0xf4f1e8, { rx: 0.5 }); });

/** Lights on a string between posts (metres of the world): bulbs that glow as it gets dark. */
export const stringLights = (kit, posts, { y = 2.9, sag = 0.45, every = 0.75, color = 0xffd27a } = {}) => {
  const [x0, z0, g0 = 0] = posts[0]; // [x, z, how high the ground is there: only what differs from post to post counts]
  for (const [x, z] of posts) kit.put({ x, z, solid: { r: 0.07 }, key: `post/${y}` }, (p) => { p.pole([0, -0.1, 0], [0, y + 0.05, 0], 0.025, 0x6b4f38); p.box(0.36, 0.12, 0.36, 0, -0.05, 0, 0x7f8389); });
  return kit.put({ x: x0, z: z0 }, (p) => posts.forEach(([x, z, g = 0], i) => {
    const n = posts[i + 1]; if (!n) return;
    const L = Math.hypot(n[0] - x, n[1] - z), k = Math.max(2, Math.round(L / every)), at = (t) => [x - x0 + (n[0] - x) * t, y + g - g0 + ((n[2] ?? 0) - g) * t - sag * 4 * t * (1 - t), z - z0 + (n[1] - z) * t];
    for (let j = 0; j < k; j++) { const a = at(j / k); p.pole(a, at((j + 1) / k), 0.006, 0x2b2c2e); if (j) p.box(0.055, 0.085, 0.055, a[0], a[1] - 0.1, a[2], color, { glow: 1, ry: j }); }
  }));
};
/** A cloth on the grass, in squares of two colours. */
export const blanket = (kit, at, { w = 1.9, d = 1.5, color = 0xa8322d, other = 0xe7dcc6 } = {}) => kit.put({ key: `blanket/${w}/${d}/${color}/${other}`, lies: true, ...at }, (p) => {
  const n = 4, m = 3; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) p.quad([w / 2 - (w * i) / n, 0.022, -d / 2 + (d * j) / m], [w / 2 - (w * (i + 1)) / n, 0.022, -d / 2 + (d * j) / m], [w / 2 - (w * (i + 1)) / n, 0.022, -d / 2 + (d * (j + 1)) / m], [w / 2 - (w * i) / n, 0.022, -d / 2 + (d * (j + 1)) / m], (i + j) % 2 ? color : other);
});
/** A picnic basket, or a box with a lid. */
export const basket = (kit, at) => kit.put({ solid: { r: 0.2 }, key: 'basket', ...at }, (p) => { p.box(0.42, 0.2, 0.28, 0, 0.02, 0, 0xa9743c); p.box(0.44, 0.03, 0.3, 0, 0.22, 0, 0xc08a4c); p.pole([-0.19, 0.2, 0], [-0.12, 0.42, 0], 0.012, 0x8a5a30); p.pole([0.19, 0.2, 0], [0.12, 0.42, 0], 0.012, 0x8a5a30); p.pole([-0.12, 0.42, 0], [0.12, 0.42, 0], 0.012, 0x8a5a30); });

/** An easel or a post with a board on it, its picture to the front. */
export const board = (kit, at, { w = 1, h = 0.7, y = 1.05, pic, frame = 0x6b4f38, glow = 0, feet = true } = {}) => kit.put({ solid: feet ? { w, d: 0.4 } : null, ...at }, (p) => {
  p.box(w + 0.06, h + 0.06, 0.03, 0, y - 0.03, 0.02, frame); p.quad([w / 2, y, 0], [-w / 2, y, 0], [-w / 2, y + h, 0], [w / 2, y + h, 0], 0xffffff, { pic, glow });
  if (feet) for (const s of [-1, 1]) { p.pole([s * w * 0.4, 0, -0.18], [s * w * 0.4, y + 0.1, 0.03], 0.018, frame); p.pole([s * w * 0.4, 0, 0.3], [s * w * 0.4, y + 0.1, 0.04], 0.018, frame); }
});

/** 0..1 and back over `period` seconds, soft at the ends. */
export const sway = (s, period, ph = 0) => 0.5 - 0.5 * Math.cos((s / period + ph) * Math.PI * 2);
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The heading that looks from (x, z) to (tx, tz). */
export const toward = (x, z, tx, tz) => Math.atan2(x - tx, z - tz);

/** A painted sign: lines of [text, foot (0..1 of the height), tallest (share of the height), colour] on one colour, with a border. */
export const sign = (w, h, bg, lines, { border = null, shaky = 0.5, extra = null } = {}) => ({ w, h, paint(g) {
  g.fillStyle = bg; g.fillRect(-8, -8, w + 16, h + 16);
  if (border) { g.strokeStyle = border; g.lineWidth = Math.max(3, h * 0.025); g.strokeRect(h * 0.045, h * 0.045, w - h * 0.09, h - h * 0.09); }
  extra?.(g, w, h);
  for (const [text, y, most, ink = '#26272b'] of lines) letter(g, text, w / 2, y * h, fit(text, w * 0.84, most * h), ink, { align: 0.5, shaky });
} });

/** What somebody wears: a random look (src/happenings/index.js makes it) with some of it settled. */
export const dressed = (seed, over = {}) => ({ seed, ...(over.hair && !over.headwear ? { headwear: null } : null), ...over });
/** The same, 1.76 m tall (as whoever holds a thing has to be), with empty hands and no bag. */
export const plain = (seed, over = {}) => dressed(seed, { height: 1, bag: null, hand: null, ...over });

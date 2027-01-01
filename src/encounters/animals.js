// The animals of the encounters: rounded pieces with smooth normals (src/encounters/body.js) on a skeleton that is worked out here
// each picture: legs with two and three joints whose feet are planted on the ground and stay where they are while the body goes over
// them, a neck of several links, a tail that swings, wings that fold. All pieces are drawn by the batch of src/happenings/.
//   const a = put(kit, KINDS.cat, x, z, on)         in props(); on: () -> is it there?
//   move(out, a, S, mood, dt)                       in step(). S: { x, y, z, h, gone, v, pitch } feet at y above the sea, gone: m walked
//     mood: { look, nod, sit 0..1, wag, wing 0..1, beat, paws 0..1 }
//       head turned and lowered (radians; for birds 0 up .. 1 at the ground), sitting, tail, wings open, their stroke, forepaws held up
//   a.mouth, a.hands                                where the mouth and the forepaws are now (Vector3, in the world)
// A piece is drawn finely up to 8 m from the camera, simply beyond (`simple` in put() of the kit). The front is -z. No allocation in move().
import * as THREE from 'three';
import { PI, blade, clamp, ear, egg, eye, limb, loft, mix, soft } from './body.js';

const FINE = 8, // m; `fine` of a kind that comes in a flock is less
  D = PI / 180;
const V3 = THREE.Vector3, M4 = THREE.Matrix4;

// ---- shapes ------------------------------------------------------------------------------------------------------------
/** The colour of fur or plumage: back above, belly below, a little uneven. */
const coat = (back, belly, from = -0.15, to = -0.7) => (x, y, f, up) => { const n = 0.5 + 0.5 * Math.sin(x * 171 + f * 97) * Math.sin(y * 143 + f * 61); return mix(mix(back, belly, soft(from, to, up)), 0x000000, 0.07 * n); };
/** A link of a neck or tail, hanging down from 0: from radius a to b. open: the last one, which is closed. */
const link = (color, n = 9) => (p, L, a, b, open = false) => loft(p, [[-a, 0, 0, 0, 0], [0, 0, a, a, a], [L, 0, b, b, b], ...(open === true ? [[L + b, 0, 0, 0, 0]] : [])], { n, rings: 2, color, cap: open === true ? 'ab' : 'a', pitch: -PI / 2 });
const paw = (color, l, w, h) => (p) => loft(p, [[-l * 0.36, -h * 0.5, 0, 0, 0], [-l * 0.1, -h * 0.4, w * 0.8, h * 0.55, h * 0.6], [l * 0.35, -h * 0.55, w, h * 0.45, h * 0.45], [l * 0.64, -h * 0.68, 0, 0, 0]], { n: 7, rings: 5, color, flat: -h });

/** A four-legged one. hip, shoulder: [height, forward, to the side]; spine: from the hip joint to the middle and on to the shoulders;
 *  front: [upper, lower], hind: [thigh, shank, foot] lengths; pawH: from the ankle to the ground; sitHip, sitTilt, sitBend: how it sits */
const four = (o) => ({ legs: 4, stride: [0.3, 0.2], most: 0.24, lift: 0.04, hop: false, tailSwing: 1, heel: 0.35, ...o });
/** A bird. The neck goes from `base` to where the head is: poses [forward, up, neck's angle there, head's pitch, body's pitch]. */
const two = (o) => ({ legs: 2, stride: [0.3, 0.2], most: 0.3, lift: 0.04, bob: 0, ...o });

const CAT = 0x2c2d33, BIB = 0xf3efe6, FURR = 0x86694c, GREY = 0x8b8378, COON = 0x7d7871, DARK = 0x29282b;
const web = (color, l, w, toes = 0.1) => (p) => { for (const a of [-0.5, 0, 0.5]) { loft(p, [[-0.1 * l, 0, 0, 0, 0], [0, 0, l * toes, l * toes, l * toes * 0.6], [l * 0.8, -0.001, l * toes * 0.7, l * toes * 0.7, l * toes * 0.5], [l * (a ? 0.95 : 1.06), 0, 0, 0, 0]], { n: 4, rings: 3, color, yaw: -a }); } if (w) loft(p, [[0, 0, 0, 0, 0], [l * 0.25, 0, w * 0.42, 0.004, 0.003], [l * 0.75, -0.001, w, 0.003, 0.003], [l * 0.86, -0.001, w * 0.8, 0.001, 0.001], [l * 0.88, 0, 0, 0, 0]], { n: 5, rings: 4, color: mix(color, 0x000000, 0.12) }); loft(p, [[0, 0, 0, 0, 0], [0.12 * l, 0, l * 0.06, l * 0.06, l * 0.05], [l * 0.32, 0, 0, 0, 0]], { n: 4, rings: 2, color, yaw: PI }); };
/** Feathers in rows, each with a light edge. */
const rows = (dark, edge, long, wide = 0.05, line = 0.24) => (x, y, f) => { const r = f / long, k = Math.floor(r), t = r - k, s = Math.abs((((y / wide + (k & 1) * 0.5) % 1) + 1) % 1 - 0.5); return mix(dark, edge, soft(line + s * 0.3, 0.0, t) * 0.8); };
/** A wing, folded: it lies along the side s; from f0 at the shoulder back to f1. */
const folded = (p, s, f0, f1, y, x, h, color, tip) => { const L = f0 - f1; loft(p, [[f1, 0.05 * L, 0, 0, 0], [f1 + L * 0.12, 0.045 * L, x * 0.09, h * 0.14, h * 0.12], [f1 + L * 0.36, 0.02 * L, x * 0.2, h * 0.5, h * 0.5], [f1 + L * 0.68, 0, x * 0.27, h * 0.62, h * 0.66], [f0 - L * 0.08, 0.01 * L, x * 0.22, h * 0.45, h * 0.5], [f0, 0.01 * L, 0, 0, 0]], { n: 8, rings: 9, at: [s * x * 0.86, y, 0], roll: s * 0.22, color: (a, b, f, up) => { const c = color(a, b + y, f, up); return mix(c, tip, soft(f1 + L * 0.34, f1 + L * 0.2, f)); } }); };
/** The open wing in two pieces, both from the joint outwards (side s): the arm, and the hand with its fingers. c: chord */
const arm = (p, s, L, c, over, under) => loft(p, [[-0.02, 0, 0, 0, 0], [0, 0, c * 0.5, c * 0.1, c * 0.03], [L * 0.5, 0.01, c * 0.5, c * 0.08, c * 0.01], [L, 0, c * 0.47, c * 0.05, c * 0.01], [L + 0.12 * L, -0.003, 0, 0, 0]], { n: 8, rings: 4, yaw: -s * PI / 2, at: [0, 0, -c * 0.28], color: (x, y, f, up) => { const back = x * s / c + 0.5; return up > -0.1 ? mix(over, mix(over, 0x000000, 0.45), soft(0.5, 0.75, back)) : mix(under, mix(under, over, 0.5), soft(0.55, 0.8, back)); } });
const hand = (p, s, L, c, over, tip, fingers = 6, under = over) => {
  loft(p, [[-0.16 * L, -0.002, 0, 0, 0], [-0.02 * L, 0, c * 0.49, c * 0.055, c * 0.012], [L * 0.45, 0, c * 0.36, c * 0.03, c * 0.01], [L * 0.62, 0, 0, 0, 0]], { n: 7, rings: 4, yaw: -s * PI / 2, at: [0, 0, -c * 0.24], color: (x, y, f, up) => (up > -0.1 ? mix(over, tip, soft(L * 0.2, L * 0.6, f)) : mix(under, tip, soft(L * 0.3, L * 0.6, f))) });
  for (let i = 0; i < fingers; i++) { const t = i / (fingers - 1); blade(p, s * L * (0.34 - 0.2 * t), 0.002 - i * 0.0015, 0.05 * c - t * c * 0.62, L * (0.68 - 0.12 * t), c * 0.085, c * 0.008, tip, { yaw: -s * (PI / 2 + 0.05 + t * 0.85), pitch: 0.06 }); }
};
const fan = (p, f, y, L, w, color, { n = 5, spread = 0.6, pitch = 0.1, edge = null, lift = 0 } = {}) => { for (let i = 0; i < n; i++) { const t = n < 2 ? 0 : i / (n - 1) * 2 - 1; blade(p, t * w * 0.3, y - Math.abs(t) * 0.003 * L * 10 * 0.1 + lift * i, f, L * (1 - 0.08 * t * t), w * 0.34, L * 0.018, edge ? (a, b, g) => mix(color, edge, soft(L * 0.72, L * 0.86, g)) : color, { yaw: PI - t * spread, pitch }); } };
const bill = (p, f, y, l, w, h, color, hook = 0) => loft(p, [[-l * 0.25, 0, w, h, h * 0.9], [0, 0, w * 0.96, h * 0.95, h * 0.8], [l * 0.55, -hook * 0.35, w * 0.6, h * 0.55, h * 0.5], [l * 0.9, -hook, w * 0.3, h * 0.25, h * 0.3], [l, -hook * 1.6, 0, 0, 0]], { n: 6, rings: 4, color, at: [0, y, f] });

export const KINDS = {
  cat: four({
    id: 'cat', big: 1.14, hip: [0.217, -0.125, 0.036], shoulder: [0.2, 0.115, 0.034], spine: [0.125, 0.115], front: [0.088, 0.096], hind: [0.1, 0.1, 0.062], pawH: 0.02, sitHip: 0.085, sitTilt: 0.5, sitBend: 0.28, neckAt: [0.03, 0.12], neck: [0.105, 0.85, -0.35], neckR: [0.046, 0.036],
    rear: (p) => loft(p, [[-0.07, -0.005, 0, 0, 0], [-0.05, 0, 0.034, 0.034, 0.036], [0.0, 0.004, 0.053, 0.052, 0.06], [0.07, 0.002, 0.056, 0.053, 0.067], [0.125, 0, 0.056, 0.052, 0.068]], { n: 12, rings: 6, color: coat(CAT, 0x3a3b42) }),
    chest: (p) => loft(p, [[-0.055, 0, 0, 0, 0], [0, 0, 0.056, 0.052, 0.068], [0.06, 0.004, 0.055, 0.053, 0.069], [0.11, 0.012, 0.047, 0.05, 0.056], [0.15, 0.022, 0.033, 0.038, 0.04], [0.172, 0.028, 0, 0, 0]], { n: 14, rings: 5, cap: 'a', color: (x, y, f, up) => mix(coat(CAT, 0x3a3b42)(x, y, f, up), BIB, soft(0.095, 0.125, f) * soft(0.045, 0.028, Math.abs(x)) * soft(0.055, 0.03, y)) }),
    neckPiece: link((x, y, f, up) => mix(CAT, BIB, soft(-0.35, -0.8, up)), 10), collar: 0xc24a36,
    head: (p) => {
      loft(p, [[-0.046, 0.002, 0, 0, 0], [-0.028, 0.004, 0.037, 0.033, 0.032], [0.0, 0.006, 0.046, 0.039, 0.036], [0.02, 0.003, 0.042, 0.033, 0.034], [0.036, -0.005, 0.027, 0.021, 0.024], [0.048, -0.009, 0.017, 0.013, 0.015], [0.056, -0.01, 0, 0, 0]], { n: 14, rings: 11, color: (x, y, f, up) => mix(CAT, BIB, Math.max(soft(0.027, 0.04, f) * soft(0.012, 0.0, y - 0.35 * (0.05 - f)), soft(-0.55, -0.8, up) * soft(-0.01, 0.01, f))) });
      for (const e of [-1, 1]) { eye(p, e * 0.0225, 0.012, 0.033, 0.0122, 0xc9cf3f); ear(p, e * 0.026, 0.03, -0.006, 0.019, 0.042, CAT, 0xc98f86, { lean: 0.1, yaw: -e * 0.4, turn: -e * 0.22 }); egg(p, e * 0.0085, -0.014, 0.046, 0.011, 0.0105, 0.009, BIB, { n: 7, rings: 5 }); }
      egg(p, 0, -0.0035, 0.0545, 0.005, 0.0062, 0.0042, 0xd58a80, { n: 6, rings: 4 });
    }, mouthAt: [-0.015, 0.06], headBack: 0.012,
    tail: { n: 7, L: 0.045, r: [0.0165, 0.0125], at: [0.026, -0.05], stand: [0.6, 0.34], sit: [-0.35, 0.12], color: (i) => (i > 5 ? BIB : CAT), side: 0.42 },
    upper: (p, front) => (front ? limb(p, 0.088, 0.033, 0.019, CAT, { wide: 0.75, belly: 0.006 }) : limb(p, 0.1, 0.052, 0.025, CAT, { wide: 0.62, belly: 0.01, rings: 5, n: 10 })), lower: (p, front) => limb(p, front ? 0.096 : 0.1, front ? 0.0185 : 0.0235, front ? 0.0135 : 0.0145, front ? (x, y, f) => mix(CAT, BIB, soft(0.05, 0.075, f)) : CAT, { cap: front ? 'ab' : 'a' }), foot: (p) => limb(p, 0.062, 0.0145, 0.0135, (x, y, f) => mix(CAT, BIB, soft(0.01, 0.03, f)), { cap: 'ab', n: 7 }),
    paw: paw(BIB, 0.052, 0.018, 0.02),
  }),
  rabbit: four({
    id: 'rabbit', big: 1.12, hop: true, stride: [0.36, 0.2], most: 0.3, lift: 0.05, hip: [0.105, -0.085, 0.045], shoulder: [0.092, 0.095, 0.03], spine: [0.09, 0.09], front: [0.05, 0.055], hind: [0.085, 0.09, 0.075], pawH: 0.014, sitHip: 0.088, sitTilt: 0.5, sitBend: 0.25, crouch: 1, neckAt: [0.034, 0.085], neck: [0.055, 0.95, -0.15], neckR: [0.048, 0.04],
    rear: (p) => loft(p, [[-0.085, -0.014, 0, 0, 0], [-0.062, -0.004, 0.048, 0.046, 0.05], [-0.01, 0.008, 0.072, 0.066, 0.076], [0.05, 0.008, 0.07, 0.062, 0.076], [0.09, 0.004, 0.062, 0.055, 0.068]], { n: 12, rings: 6, color: coat(FURR, 0xd9ccb6) }),
    chest: (p) => loft(p, [[-0.06, 0, 0, 0, 0], [0, 0.004, 0.062, 0.055, 0.068], [0.05, 0.004, 0.053, 0.048, 0.056], [0.092, 0.012, 0.042, 0.04, 0.044], [0.13, 0.02, 0, 0, 0]], { n: 12, rings: 5, cap: 'a', color: coat(FURR, 0xd9ccb6) }),
    neckPiece: link(coat(FURR, 0xcbbba2), 10),
    head: (p) => {
      loft(p, [[-0.05, 0.002, 0, 0, 0], [-0.03, 0.006, 0.032, 0.032, 0.03], [0.0, 0.008, 0.039, 0.037, 0.035], [0.03, 0.001, 0.033, 0.028, 0.03], [0.052, -0.008, 0.023, 0.019, 0.021], [0.07, -0.013, 0, 0, 0]], { n: 12, rings: 9, color: (x, y, f, up) => mix(coat(FURR, 0xe0d5c2, -0.3, -0.8)(x, y, f, up), 0xd9ccb6, soft(0.05, 0.064, f) * 0.7) });
      for (const e of [-1, 1]) { egg(p, e * 0.0325, 0.012, 0.014, 0.014, 0.005, 0.0135, 0xcbb898, { n: 7, rings: 5 }); eye(p, e * 0.0345, 0.012, 0.015, 0.0095, 0x21170f, 0x21170f); ear(p, e * 0.015, 0.03, -0.024, 0.0165, 0.1, mix(FURR, 0x3a2a1c, 0.15), 0xd6a596, { lean: 0.4, yaw: -e * 0.55, round: 0.5, turn: -e * 0.16 }); }
      egg(p, 0, -0.008, 0.0675, 0.004, 0.0065, 0.0045, 0xb9786e, { n: 6, rings: 4 });
    }, mouthAt: [-0.02, 0.07], headBack: 0.01,
    tail: { n: 1, L: 0.018, r: [0.026, 0.028], at: [0.02, -0.075], stand: [0.4, 0], sit: [0.4, 0], color: () => 0xf6f1e8, side: 0.1 },
    upper: (p, front) => (front ? limb(p, 0.05, 0.028, 0.0155, FURR, { wide: 0.7 }) : limb(p, 0.085, 0.056, 0.027, coat(FURR, FURR), { wide: 0.6, belly: 0.012, rings: 5, n: 10 })), lower: (p, front) => limb(p, front ? 0.055 : 0.09, front ? 0.015 : 0.025, front ? 0.011 : 0.0135, FURR, { cap: front ? 'ab' : 'a' }), foot: (p) => limb(p, 0.075, 0.0135, 0.014, mix(FURR, 0xd9ccb6, 0.35), { cap: 'ab', n: 7 }),
    paw: paw(mix(FURR, 0xd9ccb6, 0.5), 0.045, 0.015, 0.014),
  }),
  raccoon: four({
    id: 'raccoon', stride: [0.26, 0.18], most: 0.22, hip: [0.2, -0.13, 0.062], shoulder: [0.17, 0.125, 0.056], spine: [0.13, 0.13], front: [0.085, 0.09], hind: [0.105, 0.1, 0.055], pawH: 0.02, sitHip: 0.105, sitTilt: 0.8, sitBend: 0.3, neckAt: [0.03, 0.12], neck: [0.085, 0.5, -0.75], neckR: [0.075, 0.058],
    rear: (p) => loft(p, [[-0.12, -0.02, 0, 0, 0], [-0.085, -0.005, 0.066, 0.06, 0.06], [-0.01, 0.012, 0.104, 0.092, 0.092], [0.07, 0.012, 0.106, 0.092, 0.098], [0.13, 0.004, 0.098, 0.084, 0.09]], { n: 12, rings: 6, color: coat(COON, 0xa39c92) }),
    chest: (p) => loft(p, [[-0.09, 0, 0, 0, 0], [0, 0.004, 0.098, 0.084, 0.09], [0.07, 0.002, 0.084, 0.072, 0.078], [0.125, 0.012, 0.064, 0.058, 0.06], [0.175, 0.02, 0, 0, 0]], { n: 13, rings: 5, cap: 'a', color: coat(COON, 0xa39c92) }),
    neckPiece: link(coat(COON, 0xa39c92), 11),
    head: (p) => {
      const face = (x, y, f, up) => { const a = Math.abs(x), white = 0xece7dd; let c = coat(0x8b857d, 0xb9b2a6, -0.3, -0.8)(x, y, f, up); const brow = 0.031 - a * 0.12; c = mix(c, white, soft(0.012, 0.028, f) * soft(brow - 0.004, brow + 0.004, y) * soft(brow + 0.022, brow + 0.012, y)); c = mix(c, white, soft(0.03, 0.05, f) * soft(0.002, -0.006, y)); c = mix(c, DARK, soft(0.0, 0.016, f) * soft(brow + 0.003, brow - 0.003, y) * soft(-0.022 - 0.1 * a, -0.012 - 0.1 * a, y) * soft(0.007, 0.012, a) * soft(0.078, 0.07, f)); return mix(c, DARK, soft(0.012, 0.004, a) * soft(0.03, 0.05, f) * soft(0.0, 0.01, y)); };
      loft(p, [[-0.075, 0.004, 0, 0, 0], [-0.05, 0.008, 0.056, 0.048, 0.046], [-0.005, 0.01, 0.08, 0.058, 0.054], [0.025, 0.004, 0.071, 0.049, 0.048], [0.05, -0.006, 0.042, 0.031, 0.033], [0.078, -0.014, 0.024, 0.018, 0.02], [0.1, -0.015, 0, 0, 0]], { n: 18, rings: 13, color: face });
      for (const e of [-1, 1]) { eye(p, e * 0.0345, 0.0165, 0.0445, 0.011, 0x7a5230); ear(p, e * 0.055, 0.042, -0.018, 0.026, 0.044, 0x5b5650, 0xddd6c9, { lean: 0.1, yaw: -e * 0.35, round: 0.55, turn: -e * 0.35 }); }
      egg(p, 0, -0.008, 0.099, 0.009, 0.0115, 0.0085, 0x17140f, { n: 8, rings: 5 });
    }, mouthAt: [-0.03, 0.095], headBack: 0.018,
    tail: { n: 7, L: 0.046, r: [0.036, 0.043], at: [0.0, -0.1], stand: [-0.45, 0.07], sit: [-0.1, 0.05], color: (i) => (i % 2 ? 0x2d2b2d : 0x9a938a), side: 0.25, tip: 0.6 },
    upper: (p, front) => (front ? limb(p, 0.085, 0.046, 0.028, 0x66615b, { wide: 0.75 }) : limb(p, 0.105, 0.068, 0.034, coat(0x716c66, 0x716c66), { wide: 0.62, belly: 0.01, rings: 5, n: 10 })), lower: (p, front) => limb(p, front ? 0.09 : 0.1, front ? 0.027 : 0.032, front ? 0.0175 : 0.02, 0x4a4642, { cap: front ? 'ab' : 'a' }), foot: (p) => limb(p, 0.055, 0.02, 0.018, 0x373437, { cap: 'ab', n: 7 }),
    paw: (p) => { paw(DARK, 0.06, 0.021, 0.02)(p); if (!p.simple) for (const a of [-0.5, -0.17, 0.17, 0.5]) blade(p, a * 0.03, -0.013, 0.022, 0.032, 0.0055, 0.0052, DARK, { yaw: -a * 0.8, pitch: -0.1 }); },
  }),
  squirrel: four({
    id: 'squirrel', fine: 6, big: 1.12, hop: true, stride: [0.24, 0.1], most: 0.16, lift: 0.03, hip: [0.062, -0.062, 0.028], shoulder: [0.055, 0.048, 0.02], spine: [0.055, 0.055], front: [0.032, 0.034], hind: [0.05, 0.052, 0.038], pawH: 0.009, sitHip: 0.05, sitTilt: 0.95, sitBend: 0.35, neckAt: [0.012, 0.046], neck: [0.03, 0.55, -0.4], neckR: [0.024, 0.021], pawsUp: true,
    rear: (p) => loft(p, [[-0.055, -0.006, 0, 0, 0], [-0.036, 0, 0.03, 0.028, 0.029], [0.0, 0.006, 0.042, 0.042, 0.042], [0.035, 0.005, 0.037, 0.038, 0.039], [0.055, 0.002, 0.033, 0.034, 0.035]], { n: 12, rings: 6, color: coat(GREY, 0xe9e4da, -0.35, -0.75) }),
    chest: (p) => loft(p, [[-0.035, 0, 0, 0, 0], [0, 0.002, 0.033, 0.034, 0.035], [0.028, 0.0, 0.027, 0.028, 0.029], [0.05, 0.006, 0.021, 0.022, 0.022], [0.07, 0.01, 0, 0, 0]], { n: 11, rings: 5, cap: 'a', color: coat(GREY, 0xf0ece3, -0.1, -0.5) }),
    neckPiece: link(coat(GREY, 0xf0ece3, -0.1, -0.5), 9),
    head: (p) => {
      loft(p, [[-0.028, 0, 0, 0, 0], [-0.016, 0.003, 0.019, 0.018, 0.017], [0.002, 0.004, 0.0225, 0.021, 0.0195], [0.018, 0.0, 0.018, 0.016, 0.0155], [0.031, -0.005, 0.011, 0.0095, 0.0105], [0.04, -0.008, 0, 0, 0]], { n: 11, rings: 8, color: (x, y, f, up) => mix(coat(mix(GREY, 0x8a6a4a, 0.35), 0xf0ece3, -0.2, -0.6)(x, y, f, up), 0xd8cdbb, soft(0.03, 0.038, f) * 0.6) });
      for (const e of [-1, 1]) { egg(p, e * 0.0182, 0.0065, 0.0085, 0.0085, 0.0035, 0.0078, 0xe0d8c8, { n: 7, rings: 5 }); eye(p, e * 0.0195, 0.0065, 0.009, 0.0062, 0x17110d, 0x17110d); ear(p, e * 0.0125, 0.017, -0.006, 0.0095, 0.022, 0x857a6c, 0xcdb9a4, { lean: 0.1, yaw: -e * 0.5, turn: -e * 0.3 }); }
      egg(p, 0, -0.005, 0.0385, 0.003, 0.0038, 0.0028, 0x3a2a26, { n: 5, rings: 4 });
    }, mouthAt: [-0.012, 0.04], headBack: 0.006,
    tail: { n: 7, L: 0.036, r: [0.018, 0.036], at: [0.004, -0.05], stand: [0.3, 0.27], sit: [0.75, 0.24], curl: true, color: (i) => (x, y, f, up) => mix(0x837a6f, 0xd9d3c9, soft(0.35, 0.95, Math.abs(x) / 0.036) * 0.8), side: 0.12, fat: [0.5, 0.8, 0.98, 1.05, 1.05, 0.95, 0.72], tip: 0.6 },
    upper: (p, front) => (front ? limb(p, 0.032, 0.016, 0.009, GREY, { wide: 0.8 }) : limb(p, 0.05, 0.034, 0.016, coat(GREY, GREY), { wide: 0.6, belly: 0.006, n: 9 })), lower: (p, front) => limb(p, front ? 0.034 : 0.052, front ? 0.009 : 0.015, front ? 0.006 : 0.0075, GREY, { cap: front ? 'ab' : 'a' }), foot: (p) => limb(p, 0.038, 0.0075, 0.0075, 0xb9ac98, { cap: 'ab', n: 7 }),
    paw: (p) => { paw(0xb9ac98, 0.026, 0.0085, 0.009)(p); if (!p.simple) for (const a of [-0.4, 0, 0.4]) blade(p, a * 0.012, -0.0055, 0.01, 0.014, 0.0024, 0.0024, 0xa89a86, { yaw: -a }); },
  }),

  goose: two({
    id: 'goose', fine: 6, stride: [0.24, 0.42], most: 0.3, lift: 0.055, sway: 0.09, hip: [0.265, 0.0, 0.062], leg: [0.105, 0.155], legR: [0.044, 0.011, 0.0095], pawH: 0.012, sitDrop: 0.232, base: [0.175, 0.43, 52], links: 6, neckR: [0.074, 0.05, 0.038, 0.033, 0.031, 0.029, 0.028],
    up: [0.262, 0.745, 88, 0, 0], mid: [0.47, 0.44, 4, -0.08, -0.12], low: [0.42, 0.115, -72, -1.1, -0.28],
    body: (p) => {
      const W = 0xefeade, f0 = rows(0x7c6b59, 0xa8967f, 0.12, 0.1);
      loft(p, [[-0.35, 0.352, 0, 0, 0], [-0.3, 0.35, 0.06, 0.042, 0.05], [-0.2, 0.35, 0.106, 0.084, 0.098], [-0.08, 0.354, 0.128, 0.106, 0.122], [0.04, 0.366, 0.126, 0.11, 0.124], [0.13, 0.39, 0.102, 0.094, 0.11], [0.19, 0.425, 0.068, 0.066, 0.075], [0.235, 0.45, 0, 0, 0]], { n: 15, rings: 14, color: (x, y, f, up) => mix(mix(f0(x, y, f), 0xd9ccb6, soft(0.06, 0.17, f) * soft(0.55, 0.1, up)), W, Math.max(soft(-0.1, -0.18, f) * soft(0.15, -0.35, up), soft(-0.75, -0.95, up) * 0.6)) });
    },
    neckPiece: (p, L, a, b, end, i) => link(i === 0 ? (x, y, f, up) => mix(0xd9ccb6, 0x1c1b1e, soft(0.35, 0.62, f / L)) : 0x1c1b1e, 11)(p, L, a, b, end),
    head: (p) => {
      loft(p, [[-0.03, 0.0, 0, 0, 0], [-0.012, 0.012, 0.027, 0.028, 0.026], [0.018, 0.022, 0.0305, 0.03, 0.028], [0.042, 0.02, 0.027, 0.025, 0.025], [0.066, 0.012, 0.019, 0.0165, 0.018], [0.088, 0.008, 0, 0, 0]], { n: 14, rings: 11, color: (x, y, f, up) => mix(0x1c1b1e, 0xf6f2ea, soft(0.022, 0.014, Math.abs(f - 0.014 - 0.35 * (y - 0.01))) * soft(0.034, 0.024, y) * soft(-0.02, -0.008, y)) });
      bill(p, 0.075, 0.009, 0.052, 0.0145, 0.0125, 0x1a191b, 0.003); for (const e of [-1, 1]) eye(p, e * 0.0255, 0.029, 0.034, 0.0058, 0x2a1c14, 0x2a1c14);
    }, mouthAt: [0.005, 0.12],
    tail: (p) => { fan(p, 0, 0, 0.15, 0.13, 0x242226, { n: 7, spread: 0.34, pitch: 0.02 }); egg(p, 0, 0.012, 0.0, 0.07, 0.062, 0.02, 0xf4f0e7, { n: 8, rings: 6 }); }, tailAt: [0.362, -0.285],
    fold: (p, s) => folded(p, s, 0.13, -0.4, 0.375, 0.118, 0.135, rows(0x6f5e4d, 0xab9a85, 0.13, 0.2, 0.3), 0x2a2628),
    shoulder: [0.43, 0.07, 0.085], arm: [0.36, 0.27], hand: [0.5, 0.25], armPiece: (p, s) => arm(p, s, 0.36, 0.27, 0x77665a, 0xa89c8e), handPiece: (p, s) => hand(p, s, 0.5, 0.25, 0x6b5b4d, 0x2a2628, 6, 0x9c9082),
    foot: web(0x201f22, 0.092, 0.045), legColor: [0xcfc3b0, 0x201f22],
  }),
  duck: two({
    id: 'duck', stride: [0.13, 0.26], most: 0.13, lift: 0.025, sway: 0.13, hip: [0.105, -0.012, 0.034], leg: [0.045, 0.062], legR: [0.024, 0.007, 0.006], pawH: 0.007, sitDrop: 0.0855, base: [0.098, 0.182, 56], links: 3, neckR: [0.04, 0.029, 0.024, 0.023],
    up: [0.128, 0.276, 84, 0, 0], mid: [0.2, 0.2, 10, 0, -0.08], low: [0.2, 0.0745, -60, -0.8, -0.3],
    body: (p) => { const f0 = rows(0x7d6146, 0xa98a66, 0.07, 0.06, 0.3); loft(p, [[-0.185, 0.182, 0, 0, 0], [-0.155, 0.172, 0.034, 0.024, 0.03], [-0.1, 0.16, 0.064, 0.05, 0.056], [-0.03, 0.156, 0.078, 0.062, 0.07], [0.04, 0.16, 0.074, 0.06, 0.072], [0.09, 0.174, 0.056, 0.05, 0.062], [0.13, 0.19, 0, 0, 0]], { n: 13, rings: 12, color: (x, y, f, up) => mix(f0(x, y, f), 0xcdb594, soft(-0.2, -0.8, up) * 0.7) }); },
    neckPiece: link(coat(0x9b8060, 0xb89c78), 10),
    head: (p) => {
      loft(p, [[-0.034, 0.004, 0, 0, 0], [-0.018, 0.012, 0.026, 0.026, 0.026], [0.006, 0.018, 0.031, 0.031, 0.029], [0.03, 0.012, 0.025, 0.022, 0.023], [0.047, 0.004, 0.015, 0.012, 0.014], [0.058, 0.002, 0, 0, 0]], { n: 12, rings: 9, color: (x, y, f, up) => mix(mix(0xb79b77, 0x5c4532, soft(0.3, 0.65, up)), 0x5c4532, soft(0.0055, 0.003, Math.abs(y - 0.02 - 0.1 * (0.03 - f))) * soft(-0.02, 0, f)) });
      loft(p, [[-0.01, 0.002, 0.013, 0.013, 0.01], [0.012, -0.001, 0.013, 0.009, 0.0075], [0.036, -0.006, 0.0155, 0.005, 0.005], [0.052, -0.007, 0.012, 0.003, 0.003], [0.058, -0.007, 0, 0, 0]], { n: 8, rings: 5, at: [0, 0.004, 0.042], color: (x, y, f) => mix(0xd9853a, 0x6b4a2c, soft(0.012, 0.0, f) * 0.5) });
      for (const e of [-1, 1]) eye(p, e * 0.0255, 0.0225, 0.02, 0.0056, 0x1a120d, 0x1a120d);
    }, mouthAt: [0, 0.09],
    tail: (p) => fan(p, 0.01, 0, 0.075, 0.07, 0xcbb797, { n: 5, spread: 0.4, pitch: 0.28 }), tailAt: [0.178, -0.15],
    fold: (p, s) => { folded(p, s, 0.075, -0.19, 0.172, 0.071, 0.08, rows(0x6d543d, 0xa88a66, 0.065, 0.1, 0.3), 0x4a3a2c); egg(p, s * 0.0805, 0.156, -0.075, 0.027, 0.0045, 0.01, (x, y, f) => (Math.abs(f) > 0.018 ? 0xf0ece2 : 0x35589e), { n: 6, rings: 6 }); },
    shoulder: [0.19, 0.04, 0.05], foot: web(0xdb8234, 0.05, 0.026), legColor: [0x8a6f52, 0xdb8234],
  }),
  duckling: two({
    id: 'duckling', fine: 3.5, stride: [0.06, 0.16], most: 0.06, lift: 0.012, sway: 0.18, hip: [0.045, -0.004, 0.015], leg: [0.019, 0.027], legR: [0.011, 0.0034, 0.003], pawH: 0.0035, sitDrop: 0.0356, base: [0.03, 0.078, 58], links: 2, neckR: [0.022, 0.018, 0.017],
    up: [0.042, 0.108, 84, 0, 0], mid: [0.06, 0.08, 20, 0, -0.1], low: [0.07, 0.03, -50, -0.7, -0.3],
    body: (p) => loft(p, [[-0.062, 0.08, 0, 0, 0], [-0.045, 0.072, 0.018, 0.015, 0.017], [-0.015, 0.067, 0.034, 0.029, 0.031], [0.018, 0.07, 0.031, 0.028, 0.031], [0.048, 0.078, 0, 0, 0]], { n: 12, rings: 9, color: (x, y, f, up) => mix(0xefcf62, 0x7d6238, soft(0.45, 0.8, up) * (1 - 0.8 * soft(0.012, 0.004, Math.abs(Math.abs(x) - 0.014)))) }),
    neckPiece: link((x, y, f, up) => mix(0xefcf62, 0x7d6238, soft(0.5, 0.9, up)), 8),
    head: (p) => {
      loft(p, [[-0.021, 0.004, 0, 0, 0], [-0.01, 0.009, 0.018, 0.018, 0.017], [0.005, 0.011, 0.0205, 0.0205, 0.019], [0.018, 0.007, 0.014, 0.013, 0.013], [0.028, 0.003, 0, 0, 0]], { n: 12, rings: 9, color: (x, y, f, up) => mix(0xf2d468, 0x7d6238, Math.max(soft(0.45, 0.8, up), soft(0.0035, 0.0015, Math.abs(y - 0.012)) * soft(-0.002, 0.004, f) * 0.8)) });
      loft(p, [[-0.004, 0, 0.0075, 0.0055, 0.005], [0.01, -0.002, 0.0072, 0.003, 0.003], [0.02, -0.003, 0.0055, 0.0015, 0.0015], [0.023, -0.003, 0, 0, 0]], { n: 8, rings: 5, at: [0, 0.004, 0.02], color: 0xcf8a48 }); for (const e of [-1, 1]) eye(p, e * 0.0155, 0.0135, 0.0125, 0.0038, 0x1a120d, 0x1a120d);
    }, mouthAt: [0, 0.04],
    tail: (p) => egg(p, 0, 0, -0.004, 0.014, 0.009, 0.006, 0xd9b74f, { n: 6, rings: 5, pitch: -0.4 }), tailAt: [0.083, -0.056],
    fold: (p, s) => egg(p, s * 0.031, 0.069, 0.002, 0.02, 0.006, 0.011, 0xdcb950, { n: 7, rings: 6 }), shoulder: [0.08, 0.02, 0.01], foot: web(0xc9803e, 0.024, 0.0125), legColor: [0xe3c258, 0xc9803e],
  }),
  pigeon: two({
    id: 'pigeon', fine: 4.5, stride: [0.13, 0.22], most: 0.13, lift: 0.022, bob: 0.026, hip: [0.092, 0.002, 0.022], leg: [0.042, 0.052], legR: [0.018, 0.0055, 0.0042], pawH: 0.005, sitDrop: 0.067, base: [0.05, 0.142, 50], links: 3, neckR: [0.04, 0.0305, 0.0225, 0.0185],
    up: [0.082, 0.197, 66, 0, 0], mid: [0.112, 0.125, 0, -0.5, -0.3], low: [0.118, 0.052, -52, -1.2, -0.58],
    body: (p) => loft(p, [[-0.122, 0.106, 0, 0, 0], [-0.1, 0.107, 0.024, 0.017, 0.021], [-0.06, 0.109, 0.039, 0.031, 0.037], [0.0, 0.118, 0.05, 0.044, 0.05], [0.038, 0.13, 0.046, 0.043, 0.049], [0.062, 0.145, 0.029, 0.03, 0.034], [0.078, 0.15, 0, 0, 0]], { n: 11, rings: 9, color: (x, y, f, up) => mix(mix(0x9aa0a8, 0x767c88, soft(-0.2, -0.7, up)), 0x5a6271, soft(0.02, 0.06, f)) }),
    neckPiece: (p, L, a, b, end, i) => link((x, y, f, up) => i === 0 ? mix(0x5a6271, 0x4f7f72, soft(0.2, 1, f / L)) : i === 1 ? mix(mix(0x4f7f72, 0x6d4f78, soft(0.3, -0.6, up)), 0x5b6078, soft(0.5, 1, f / L)) : mix(0x5b6078, 0x666d7b, f / L), 9)(p, L, a, b, end),
    head: (p) => {
      loft(p, [[-0.017, 0.001, 0, 0, 0], [-0.006, 0.008, 0.0165, 0.0165, 0.0155], [0.01, 0.013, 0.0168, 0.0165, 0.0152], [0.022, 0.011, 0.0125, 0.0115, 0.012], [0.032, 0.008, 0, 0, 0]], { n: 9, rings: 6, color: 0x666d7b });
      bill(p, 0.029, 0.0085, 0.02, 0.0042, 0.004, 0x37353a, 0.002); egg(p, 0, 0.0125, 0.0295, 0.0045, 0.0046, 0.0028, 0xe9e5de, { n: 6, rings: 4 }); for (const e of [-1, 1]) eye(p, e * 0.0142, 0.0145, 0.0145, 0.0037, 0xe07a30);
    }, mouthAt: [0.006, 0.05],
    tail: (p) => fan(p, 0.005, 0, 0.105, 0.055, 0x868c96, { n: 5, spread: 0.14, pitch: -0.12, edge: 0x3b3e47 }), tailAt: [0.112, -0.098],
    fold: (p, s) => folded(p, s, 0.05, -0.15, 0.121, 0.047, 0.055, (x, y, f) => mix(0xa9aeb5, 0x3d4049, Math.max(soft(0.009, 0.005, Math.abs(f + 0.045 + y * 0.12 - 0.012)), soft(0.009, 0.005, Math.abs(f + 0.075 + y * 0.12 - 0.012)))), 0x5b5f69),
    shoulder: [0.145, 0.028, 0.028], arm: [0.14, 0.11], hand: [0.2, 0.1], armPiece: (p, s) => arm(p, s, 0.14, 0.11, 0xa3a8b0, 0xd5d8db), handPiece: (p, s) => hand(p, s, 0.2, 0.1, 0x9ba1a9, 0x5b5f69, 5, 0xc9ccd0),
    foot: web(0xc55f55, 0.032, 0), legColor: [0x767c88, 0xc55f55],
  }),
  hawk: two({
    id: 'hawk', stride: [0.16, 0.2], most: 0.16, lift: 0.04, hip: [0.165, 0.005, 0.042], leg: [0.09, 0.085], legR: [0.04, 0.013, 0.009], pawH: 0.01, sitDrop: 0.03, base: [0.062, 0.36, 72], links: 1, neckR: [0.06, 0.05], stoop: 0.95,
    up: [0.074, 0.405, 80, 0, 0], mid: [0.12, 0.38, 40, -0.5, 0], low: [0.14, 0.34, 20, -1, -0.2],
    body: (p) => loft(p, [[-0.2, 0, 0, 0, 0], [-0.165, 0, 0.04, 0.035, 0.035], [-0.08, 0, 0.074, 0.066, 0.068], [0.02, 0.004, 0.086, 0.074, 0.08], [0.11, 0.006, 0.076, 0.066, 0.07], [0.165, 0.004, 0.054, 0.05, 0.05], [0.205, 0, 0, 0, 0]], { n: 14, rings: 15, at: [0, 0.245, 0], pitch: 0.95, color: (x, y, f, up) => { const front = soft(-0.05, -0.4, up), cream = 0xeadfca, band = soft(0.045, 0.02, Math.abs(f + 0.015)) * (Math.sin(x * 230 + Math.floor(f * 60) * 1.7) > 0.1 ? 1 : 0); return mix(rows(0x5f432e, 0x7e5d40, 0.08, 0.08)(x, y, f), mix(mix(cream, 0x9c6a42, band * 0.85), 0xb58258, soft(0.1, 0.17, f) * 0.75), front); } }),
    neckPiece: link((x, y, f, up) => mix(0x6d4c33, 0xb58258, soft(-0.2, -0.7, up)), 11),
    head: (p) => {
      loft(p, [[-0.052, -0.004, 0, 0, 0], [-0.03, 0.006, 0.041, 0.038, 0.04], [0.004, 0.014, 0.047, 0.042, 0.043], [0.032, 0.012, 0.036, 0.029, 0.034], [0.05, 0.006, 0.02, 0.017, 0.02], [0.062, 0.004, 0, 0, 0]], { n: 12, rings: 9, color: (x, y, f, up) => mix(mix(0x6b4a32, 0x8d6642, soft(0.0, 0.03, f) * 0.6), 0xd8c4a4, soft(-0.5, -0.8, up)) });
      bill(p, 0.047, 0.006, 0.034, 0.011, 0.0135, (x, y, f) => mix(0xe3b23c, 0x2b2a30, soft(0.004, 0.012, f)), 0.011);
      for (const e of [-1, 1]) { eye(p, e * 0.031, 0.02, 0.028, 0.0088, 0xe8c04a); egg(p, e * 0.031, 0.0305, 0.028, 0.017, 0.0075, 0.0045, 0x523823, { n: 7, rings: 5, pitch: -0.25, yaw: e * 0.35 }); }
    }, mouthAt: [0, 0.08],
    tail: (p) => fan(p, 0.02, 0, 0.2, 0.12, (x, y, f) => mix(0xb4603a, 0x3a2418, soft(0.012, 0.006, Math.abs(f - 0.172))), { n: 7, spread: 0.2, pitch: -0.72 }), tailAt: [0.135, -0.09],
    fold: (p, s) => folded(p, s, 0.15, -0.235, 0.0, 0.08, 0.098, rows(0x5a3f2b, 0x84623f, 0.09, 0.1, 0.3), 0x33251c), foldAt: [0.25, 0, 0.95],
    shoulder: [0.345, 0.045, 0.045], arm: [0.28, 0.24], hand: [0.4, 0.22], armPiece: (p, s) => arm(p, s, 0.28, 0.24, 0x634630, 0xe3d6bf), handPiece: (p, s) => hand(p, s, 0.4, 0.22, 0x5f442f, 0x2f231b, 6, 0xd9ccb5),
    foot: (p) => { web(0xe2b13c, 0.052, 0, 0.12)(p); for (const a of [-0.5, 0, 0.5]) loft(p, [[0, 0, 0, 0, 0], [0.004, 0, 0.0042, 0.0042, 0.0042], [0.012, -0.002, 0.003, 0.003, 0.003], [0.019, -0.008, 0, 0, 0]], { n: 5, rings: 4, color: 0x1f1c1e, yaw: -a, at: [Math.sin(a) * 0.05, 0.002, Math.cos(a) * 0.05] }); }, legColor: [0xd9c4a0, 0xe2b13c],
  }),
  turkey: two({
    id: 'turkey', stride: [0.36, 0.3], most: 0.42, lift: 0.09, bob: 0.045, hip: [0.4, -0.01, 0.075], leg: [0.19, 0.225], legR: [0.075, 0.018, 0.0125], pawH: 0.016, sitDrop: 0.3688, base: [0.2, 0.66, 66], links: 5, neckR: [0.076, 0.05, 0.037, 0.031, 0.029, 0.028],
    up: [0.275, 0.925, 84, 0, 0], mid: [0.42, 0.7, 20, -0.2, -0.1], low: [0.46, 0.2, -62, -1.0, -0.5],
    body: (p) => {
      const f0 = rows(0x4a3223, 0x8a5a34, 0.12, 0.12, 0.3);
      loft(p, [[-0.36, 0.6, 0, 0, 0], [-0.3, 0.59, 0.09, 0.07, 0.08], [-0.18, 0.57, 0.165, 0.14, 0.15], [-0.03, 0.56, 0.2, 0.17, 0.185], [0.1, 0.575, 0.182, 0.158, 0.18], [0.19, 0.61, 0.128, 0.115, 0.135], [0.26, 0.655, 0, 0, 0]], { n: 15, rings: 15, color: (x, y, f, up) => { const c = f0(x, y, f); return mix(mix(c, 0x3f5a44, 0.28 * soft(0.0, 0.7, up)), 0x2d1f18, soft(-0.3, -0.9, up) * 0.55); } });
      loft(p, [[0, 0, 0.012, 0.012, 0.012], [0.08, 0, 0.011, 0.011, 0.011], [0.17, 0, 0, 0, 0]], { n: 6, rings: 5, color: 0x1f1815, at: [0, 0.54, 0.228], pitch: -1.45 }); // the beard
    },
    neckPiece: (p, L, a, b, end, i) => link(i === 0 ? (x, y, f) => mix(0x4a3223, 0xa8463f, soft(0.5, 0.95, f / L)) : i < 3 ? (x, y, f, up) => mix(0xb84a42, 0xd06a5c, 0.5 + 0.5 * Math.sin(f * 260 + x * 200)) : 0x8d8fae, 11)(p, L, a, b, end),
    head: (p) => {
      loft(p, [[-0.034, 0.0, 0, 0, 0], [-0.014, 0.01, 0.028, 0.028, 0.027], [0.016, 0.017, 0.033, 0.031, 0.029], [0.044, 0.012, 0.025, 0.021, 0.024], [0.066, 0.005, 0.014, 0.013, 0.015], [0.078, 0.003, 0, 0, 0]], { n: 11, rings: 8, color: (x, y, f, up) => mix(0x86a3c4, 0xdde3e8, soft(0.4, 0.85, up)) });
      bill(p, 0.066, 0.004, 0.042, 0.012, 0.0115, 0xd9b877, 0.006); for (const e of [-1, 1]) { egg(p, e * 0.0275, 0.021, 0.024, 0.0095, 0.004, 0.009, 0x6f8db5, { n: 7, rings: 5 }); eye(p, e * 0.0295, 0.0215, 0.0245, 0.0062, 0x2b1a12, 0x2b1a12); }
      loft(p, [[0, 0, 0.0075, 0.0075, 0.0075], [0.025, -0.004, 0.0068, 0.0068, 0.0068], [0.066, -0.004, 0.009, 0.009, 0.009], [0.08, 0, 0, 0, 0]], { n: 6, rings: 4, color: 0xc73c36, at: [0.011, 0.012, 0.074], pitch: -1.35, yaw: -0.5 }); // the snood hangs over the bill
      loft(p, [[0, 0, 0.004, 0.016, 0.014], [0.03, 0, 0.0085, 0.022, 0.018], [0.075, 0, 0.0095, 0.018, 0.015], [0.1, 0, 0, 0, 0]], { n: 6, rings: 4, color: 0xc73c36, at: [0, -0.008, 0.028], pitch: -1.6 });
    }, mouthAt: [0, 0.1],
    tail: (p) => {
      const n = p.simple ? 9 : 15, L = 0.4; for (let i = 0; i < n; i++) { const t = (i / (n - 1)) * 2 - 1; blade(p, 0, 0, 0, L * (1 - 0.06 * Math.abs(t)), p.simple ? 0.07 : 0.047, 0.004, (x, y, f) => { const r = f / L; return r > 0.9 ? 0xc98a55 : r > 0.8 ? 0x1f1713 : mix(0x5b3b28, 0x8b5a38, 0.5 + 0.5 * Math.sin(f * 190)); }, { pitch: PI / 2 + 0.22 + 0.03 * (i & 1), roll: 0, at: [Math.sin(t * 1.35) * 0.03, 0.02 * Math.cos(t * 1.35), -0.002 * (i & 1)], turn: -t * 1.35 }); }
      egg(p, 0, 0.03, 0.03, 0.05, 0.11, 0.1, rows(0x4a3223, 0xb07a48, 0.03, 0.03), { n: 12, rings: 8 });
    }, tailAt: [0.64, -0.26],
    fold: (p, s) => folded(p, s, 0.14, -0.35, 0.565, 0.188, 0.2, (x, y, f) => { const low = soft(-0.02, -0.06, y - 0.565 + f * 0.1), bar = Math.sin((f + y * 0.5) * 75) > 0 ? 0xd6cbb8 : 0x40312a; return mix(rows(0x54382a, 0x8f6038, 0.12, 0.12, 0.3)(x, y, f), bar, low * soft(0.1, 0.02, f)); }, 0x6b5a4c),
    shoulder: [0.64, 0.12, 0.09], foot: web(0xb98579, 0.105, 0, 0.09), legColor: [0x4a3223, 0xb98579],
  }),
};

// ---- putting one together ------------------------------------------------------------------------------------------------
/** Where the links of a neck begin, how long each is: at rest, so that a link is about as long as it is made. */
export function put(kit, K, x, z, on, far = 70) {
  const at = { x, z, moves: true, on, far, fine: K.fine ?? FINE }, n = `animal/${K.id}`, piece = (id, make, more) => kit.put({ ...at, key: `${n}/${id}`, ...more }, make);
  const A = { K, open: 0, dt: 0, t: Math.abs(x * 7.3 + z * 3.1) % 10, ph: 0, gone: NaN, on: 0, run: 0, mouth: new V3(), hands: new V3(), under: new Float64Array(12).fill(1e9), darks: Array.from({ length: K.legs === 4 ? 5 : 3 }, () => new Float64Array(8)), prints: Array.from({ length: K.legs === 4 ? 4 : 2 }, () => new V3()), head: piece('head', K.head), legs: [], neck: [], tail: [], wings: null, folds: null };
  if (K.legs === 4) {
    A.rear = piece('rear', K.rear); A.chest = piece('chest', K.chest); A.neck.push(piece('neck', (p) => { K.neckPiece(p, K.neck[0], K.neckR[0], K.neckR[1], true); if (K.collar) loft(p, [[-0.007, 0, K.neckR[0], K.neckR[0], K.neckR[0]], [0.007, 0, K.neckR[0] * 0.97, K.neckR[0] * 0.97, K.neckR[0] * 0.97]], { n: 10, rings: 1, color: K.collar, pitch: -PI / 2, at: [0, -K.neck[0] * 0.55, 0] }); }));
    const T = K.tail; T.long = [T.L]; for (let i = 0; i < T.n; i++) { const r = (k) => (T.fat ? T.r[1] * T.fat[Math.min(T.n - 1, k)] : T.r[0] + (T.r[1] - T.r[0]) * (k / T.n)); A.tail.push(piece(`tail${i}`, (p) => link(T.color(i), T.fat ? 8 : 6)(p, T.L, r(i), i === T.n - 1 && T.tip ? r(i) * T.tip : r(i + 1), i === T.n - 1))); }
    for (let k = 0; k < 4; k++) { const f = k > 1, w = f ? 'f' : 'h'; A.legs.push([piece(`u${w}`, (p) => K.upper(p, f)), piece(`l${w}`, (p) => K.lower(p, f)), f ? -1 : piece('meta', K.foot), piece('paw', K.paw)]); }
  } else {
    A.rear = piece('body', K.body); A.tail.push(piece('tail', K.tail)); const N = K.links, L = neckLong(K) / N; A.link = [L];
    for (let i = 0; i < N; i++) A.neck.push(piece(`neck${i}`, (p) => K.neckPiece(p, L, K.neckR[i], K.neckR[i + 1], i === N - 1, i)));
    for (let k = 0; k < 2; k++) A.legs.push([piece('thigh', (p) => limb(p, K.leg[0], K.legR[0], K.legR[1] * 1.25, K.legColor[0], { wide: 0.75, belly: K.legR[0] * 0.15 })), piece('shin', (p) => limb(p, K.leg[1], K.legR[1], K.legR[2], K.legColor[1], { n: 6, cap: 'ab' })), -1, piece('foot', K.foot)]);
    const shut = () => !(A.open > 0.03 && K.armPiece) && (!on || on()), open = () => A.open > 0.03 && (!on || on());
    A.folds = [-1, 1].map((s) => piece(`fold${s}`, (p) => K.fold(p, s), { on: shut }));
    if (K.armPiece) A.wings = [-1, 1].map((s) => [piece(`arm${s}`, (p) => K.armPiece(p, s), { on: open }), piece(`hand${s}`, (p) => K.handPiece(p, s), { on: open })]);
  }
  return A;
}
export const newMood = () => ({ look: 0, nod: 0, sit: 0, wag: 0, wing: 0, beat: 0, paws: 0 });
export const newBody = () => ({ x: 0, y: 0, z: 0, h: 0, v: 0, gone: 0, pitch: 0 });

// ---- moving it -------------------------------------------------------------------------------------------------------------
const R = new M4(), B = new M4(), C = new M4(), H = new M4(), W = new M4(), L4 = new M4(), O = new M4(), _e = new THREE.Euler(), _q = new THREE.Quaternion();
const a1 = new V3(), a2 = new V3(), a3 = new V3(), a4 = new V3(), a5 = new V3(), ux = new V3(), uy = new V3(), uz = new V3(), bendTo = new V3(), RIGHT = new V3(1, 0, 0);
// Numbers go from function to function in these vectors and in `gait`, not as arguments: a number with a fraction that is handed to a function
// lies on the heap for a moment, and a flock hands over thousands in every picture. (So no by.set(x, y, z) in four4() and two2() either: in functions
// as long as these the calls stay calls. Written one by one, a goose takes a tenth of it.)
const by = new V3(), turn = new V3(), NONE = new V3(), swell = new V3(1, 1, 1), ONE = new V3(1, 1, 1);
/** M = P · (moved by `at` and turned: x pitch, y yaw, z roll). */
function joint(M, P, at, t = NONE, size = ONE) { L4.compose(at, _q.setFromEuler(_e.set(t.x, t.y, t.z, 'YXZ')), size); return M.multiplyMatrices(P, L4); }
let sink = null; // `out` of this step
const draw = (k, M) => sink.bone(k, O.multiplyMatrices(R, M));
/** A piece that hangs down from 0 by its length L = K[i]: from a to b, both in the animal's own frame; it is stretched a little where that is needed, so nothing ever gapes. */
function span(k, a, b, K, i) {
  const L = K[i];
  uy.subVectors(a, b); const d = uy.length() || 1e-6; uy.multiplyScalar(1 / d); ux.copy(RIGHT).addScaledVector(uy, -uy.x).normalize(); uz.crossVectors(ux, uy); uy.multiplyScalar(d / L);
  W.makeBasis(ux, uy, uz).setPosition(a); draw(k, W);
}
/** The joint between a and c for two bones, K[0] and K[1] long; dir 1: it points forward, -1: back. gait.least: how much of them it shows at least. */
function knee(a, c, K, dir, to) {
  let L1 = K[0], L2 = K[1]; const least = gait.least, short = a.distanceTo(c) / (least * (L1 + L2) || 1e-6); if (short < 1) { L1 *= short; L2 *= short; } // (drawn in, it goes under the body, not out of the back)
  uy.subVectors(c, a); const d = Math.min(uy.length(), (L1 + L2) * 0.999), full = uy.length() || 1e-6; uy.multiplyScalar(1 / full);
  const u = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - u * u)); bendTo.set(0, 0, -dir).addScaledVector(uy, dir * uy.z).normalize();
  return to.copy(a).addScaledVector(uy, u * (full / d)).addScaledVector(bendTo, h);
}
const foot = { f: 0.5, up: 0.5, tip: 0.5 }, gait = { ph: 0.5, reach: 0.5, duty: 0.5, lift: 0.5, on: 0.5, least: 0.5 };
/** Where a foot is at phase ph (0..1): on the ground it goes back as fast as the body goes on. reach: how far it goes over the ground. */
function step() {
  const { reach, duty, lift, on } = gait, ph = gait.ph - Math.floor(gait.ph); if (ph < duty) { foot.f = reach * (0.5 - ph / duty) * on; foot.up = 0; foot.tip = 0; return; }
  const t = (ph - duty) / (1 - duty), s = t * t * (3 - 2 * t); foot.f = reach * (s - 0.5) * on; foot.up = lift * Math.sin(PI * t) * on; foot.tip = -0.7 * Math.sin(PI * Math.min(1, t * 1.5)) * on * (t < 0.67 ? 1 : 0);
}
const neckP = [new V3(), new V3(), new V3(), new V3()];
const bez = (i, n, to) => { const t = i / n, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t, p = neckP[0], q = neckP[1], r = neckP[2], s = neckP[3]; return to.set(p.x * a + q.x * b + r.x * c + s.x * d, p.y * a + q.y * b + r.y * c + s.y * d, p.z * a + q.z * b + r.z * c + s.z * d); };
function neckLong(K) { const [f0, y0, w0] = K.base, [f1, y1, w1] = K.up, q = Math.hypot(f1 - f0, y1 - y0) * 0.36; neckP[0].set(0, y0, -f0); neckP[1].set(0, y0 + Math.sin(w0 * D) * q, -f0 - Math.cos(w0 * D) * q); neckP[2].set(0, y1 - Math.sin(w1 * D) * q, -f1 + Math.cos(w1 * D) * q); neckP[3].set(0, y1, -f1); let L = 0; bez(0, 1, a1); for (let i = 1; i <= 12; i++) { bez(i, 12, a2); L += a1.distanceTo(a2); a1.copy(a2); } return L; }

export function move(out, A, S, M, dt = 0) {
  const K = A.K; sink = out; A.open = M.wing; dt = Math.min(dt, 0.1); A.t += dt;
  R.makeRotationY(S.h).setPosition(S.x, S.y, S.z);
  const went = S.gone - A.gone, stride = K.stride[0] + K.stride[1] * S.v; A.gone = S.gone; if (went > 0 && went < 1) A.ph += went / stride; A.ph -= Math.floor(A.ph);
  const ease = Math.min(1, dt * 9); A.on += ((S.v > 0.04 ? 1 : 0) - A.on) * ease; A.run += ((S.v > 2 ? 1 : 0) - A.run) * Math.min(1, dt * 5);
  if (K.legs === 4) four4(A, K, S, M, stride); else two2(A, K, S, M, stride);
  A.mouth.set(0, K.mouthAt[0], -K.mouthAt[1]).applyMatrix4(H).applyMatrix4(R);
  if (out.dark) { darken(A, K, S, M, out); for (let k = 0; k < A.darks.length; k++) out.dark(A.darks[k]); }
}
/** The dark under each foot that is on the ground and under the body between them, into A.darks; less and less while the animal rises. */
function darken(A, K, S, M, out) {
  const four = K.legs === 4, G = A.under, D = A.darks;
  if (A.fly) { G[0] = 1e9; for (let k = 0; k < D.length; k++) D[k][4] = 0; return; }
  if (G[0] === S.x && G[1] === S.z && G[2] === S.y && G[7] === S.h && G[8] === M.sit && A.on < 0.01) return; // as it was
  const L = four ? (K.spine[0] + K.spine[1]) * 0.72 : K.hip[0] * 0.72, W = four ? K.hip[2] * 2.1 : L * 0.72;
  if (Math.abs(S.x - G[9]) + Math.abs(S.z - G[10]) + Math.abs(S.y - G[11]) > 0.08) { // the ground is asked only when it has gone on
    const y = out.ground(S.x, S.z, S.y), e = Math.max(0.05, L * 0.8), xa = out.ground(S.x - e, S.z, S.y), xb = out.ground(S.x + e, S.z, S.y), za = out.ground(S.x, S.z - e, S.y), zb = out.ground(S.x, S.z + e, S.y);
    const even = Math.abs(xa + xb - 2 * y) < 0.03 && Math.abs(za + zb - 2 * y) < 0.03 && Math.abs(xb - xa) < e && Math.abs(zb - za) < e; // (no: a kerb runs under it, and only the feet get theirs)
    G[9] = S.x; G[10] = S.z; G[11] = S.y; G[3] = y; G[4] = even ? 1 : 0; G[5] = even ? (xb - xa) / (2 * e) : 0; G[6] = even ? (zb - za) / (2 * e) : 0;
  }
  G[0] = S.x; G[1] = S.z; G[2] = S.y; G[7] = S.h; G[8] = M.sit;
  for (let k = 0; k < D.length; k++) { const q = D[k]; q[3] = S.h; q[4] = 0; q[6] = G[5]; q[7] = G[6]; } // (a width of 0: none)
  const near = 1 - clamp((S.y - G[3]) / (K.hip[0] * 1.5 + 0.05)); if (near <= 0 || S.pitch > 0.9) return;
  if (G[4]) { const q = D[0]; q[0] = S.x; q[1] = G[3] + (S.x - G[9]) * G[5] + (S.z - G[10]) * G[6]; q[2] = S.z; q[4] = W * near; q[5] = L * near; }
  const l = K.pawH * (four ? 2.4 : 5) + 0.006, ahead = four ? K.pawH : K.pawH * 3, m = R.elements;
  for (let k = 0; k < A.prints.length; k++) { const p = A.prints[k], q = D[k + 1], up = 1 - clamp((p.y - K.pawH) / (K.hip[0] * 0.4)), z = p.z - ahead; if (up * near <= 0.05) continue;
    q[0] = m[0] * p.x + m[8] * z + m[12]; q[2] = m[2] * p.x + m[10] * z + m[14]; q[1] = S.y + (q[0] - S.x) * G[5] + (q[2] - S.z) * G[6]; q[4] = l * 0.8 * up * near; q[5] = l * up * near; }
}


function four4(A, K, S, M, stride) {
  const T = A.t, ph = A.ph, on = A.on, sit = soft(0, 1, M.sit), breath = Math.sin(T * 2.1) * (1 - on), hop = K.hop || A.run > 0.5, g = hop ? 1 : 0;
  const reach = Math.min(K.most, stride * (hop ? 0.34 : 0.62)), duty = reach / stride, w = ph * 2 * PI;
  const bounce = hop ? K.lift * (0.35 + 0.65 * Math.min(1, S.v / 3)) * (0.5 - 0.5 * Math.cos(w * 2 - 1.2)) : K.lift * 0.09 * Math.cos(w * 2), rock = on * (hop ? 0.16 * Math.cos(w - 0.6) : 0.012 * Math.sin(w * 2));
  const hipY = K.hip[0] + (K.sitHip - K.hip[0]) * sit + on * bounce + breath * 0.0012, tilt = K.sitTilt * sit + rock + S.pitch, bend = K.sitBend * sit - rock * 1.5 * g - (K.crouch ? 0.06 * (1 - on) : 0);
  // while it climbs (pitch near upright) the whole animal is turned about its middle
  const climb = S.pitch > 0.9; if (climb) { L4.makeRotationX(S.pitch); L4.setPosition(0, 0.02, 0); R.multiply(L4); }
  by.x = 0; by.y = hipY; by.z = -K.hip[1]; turn.x = climb ? rock : tilt; turn.y = on * 0.05 * Math.sin(w); turn.z = 0; joint(B, ID, by, turn); draw(A.rear, B);
  by.x = 0; by.y = 0; by.z = -K.spine[0]; turn.x = bend; turn.y = M.look * 0.12 * (1 - on) - on * 0.07 * Math.sin(w); turn.z = 0; joint(C, B, by, turn); swell.x = 1 + 0.014 * breath; swell.y = 1 + 0.014 * breath; swell.z = 1; joint(H, C, NONE, NONE, swell); draw(A.chest, H);
  // neck and head: the head keeps level by itself
  const nod = clamp(M.nod), n = K.neck, up = n[1] + (n[2] - n[1]) * nod + tilt * 0.35 * (climb ? 0 : 1), yaw = M.look, base = a1; a1.x = 0; a1.y = K.neckAt[0]; a1.z = -K.neckAt[1]; a1.applyMatrix4(C);
  const q = Math.cos(up) * n[0], hy = base.y + Math.sin(up) * n[0] + on * 0.004 * Math.sin(w * 2 + 1), hx = base.x - Math.sin(yaw * 0.45) * q, hz = base.z - Math.cos(yaw * 0.45) * q;
  by.x = hx; by.y = hy; by.z = hz; turn.x = -M.nod * 0.85 + (climb ? 0 : S.pitch * 0.4) + 0.015 * breath; turn.y = yaw; turn.z = 0.06 * M.look * (1 - on); swell.x = K.big ?? 1; swell.y = K.big ?? 1; swell.z = K.big ?? 1; joint(H, ID, by, turn, swell); draw(A.head, H);
  a2.x = 0; a2.y = -K.neckR[1] * 0.15; a2.z = K.headBack; span(A.neck[0], base, a2.applyMatrix4(H), n, 0);
  // tail: link after link, each a little later in its swing
  const N = K.tail, tl = A.tail.length; let el = N.stand[0] + (N.sit[0] - N.stand[0]) * sit + rock * 0.6, tu = N.stand[1] + (N.sit[1] - N.stand[1]) * sit, yw = 0; a3.x = 0; a3.y = N.at[0]; a3.z = -N.at[1]; a3.applyMatrix4(B);
  for (let i = 0; i < tl; i++) {
    yw += (N.side * M.wag * (i + 1)) / tl * 0.55 + 0.05 * Math.sin(T * 1.3 - i * 0.7) * N.side + sit * N.side * 0.35 * (N.curl ? 0 : 1); const e = N.curl ? el + tu * Math.min(i, 4) - (i > 4 ? (i - 4) * 0.62 : 0) : el + tu * i;
    const r = Math.cos(e) * N.L, floor = N.r[1] * 1.02; a4.x = a3.x + Math.sin(yw) * r; a4.y = a3.y + Math.sin(e) * N.L; a4.z = a3.z + Math.cos(yw) * r; if (!climb && a4.y < floor) a4.y = floor; span(A.tail[i], a3, a4, N.long, 0); a3.copy(a4);
  }
  // legs: 0 left behind, 1 right behind, 2 left in front, 3 right in front
  const paws = K.pawsUp ? Math.max(M.paws, sit) : M.paws; const fast = soft(0.7, 1.5, S.v); let hx2 = 0, hy2 = 0, hz2 = 0;
  for (let k = 0; k < 4; k++) {
    const front = k > 1, s = k & 1 ? 1 : -1, P = A.legs[k], side = front ? K.shoulder[2] : K.hip[2];
    const off = hop ? (front ? 0.52 : 0) + (k & 1 ? 0.07 : 0) : (k & 1) * 0.5 + (front ? 0.25 + 0.25 * fast : 0); gait.ph = ph + off; gait.reach = reach; gait.duty = duty; gait.lift = K.lift * (front ? 0.8 : 1); gait.on = on; gait.least = front ? 0 : 0.62 * on; step();
    if (front) {
      a1.x = s * side * 0.85; a1.y = K.shoulder[0] - K.hip[0]; a1.z = -K.spine[1] * 0.93; a1.applyMatrix4(C);
      const stand = K.shoulder[1] + (-a1.z - K.shoulder[1]) * sit, up1 = Math.max(0, paws);
      a2.x = s * side * (1 - 0.1 * on); a2.y = K.pawH + foot.up; a2.z = -(stand + foot.f); if (up1 > 0) { a5.x = s * side * 0.55; a5.y = a1.y - (K.front[0] + K.front[1]) * 0.42; a5.z = a1.z - (K.front[0] + K.front[1]) * 0.62; a2.lerp(a5, up1); hx2 += a2.x / 2; hy2 += a2.y / 2; hz2 += a2.z / 2; }
      knee(a1, a2, K.front, -1, a3); span(P[0], a1, a3, K.front, 0); span(P[1], a3, a2, K.front, 1);
      turn.x = foot.tip * 1.1 - up1 * 0.7; turn.y = -s * 0.06; turn.z = 0; joint(W, ID, a2, turn); draw(P[3], W); A.prints[k].copy(a2);
    } else {
      a1.x = s * side; a1.y = -0.004; a1.z = 0; a1.applyMatrix4(B); const flat = Math.max(sit, K.crouch ? 1 - on * 0.75 : 0), out1 = 1 + 0.35 * sit;
      const at = K.hip[1] + 0.02 * (1 - sit) * (K.crouch ? 0 : -1) + sit * (K.hind[2] * 0.75 + 0.012) + (K.crouch ? 0.045 * (1 - on) * (1 - sit) : 0);
      a2.x = s * side * out1; a2.y = K.pawH + foot.up; a2.z = -(at + foot.f); const lean = K.heel + (1.42 - K.heel) * flat + (hop ? -0.35 * on * (1 - flat) : 0) - foot.tip * 0.75; // the heel: from upright to flat on the ground
      a4.x = a2.x; a4.y = a2.y + Math.cos(lean) * K.hind[2]; a4.z = a2.z + Math.sin(lean) * K.hind[2]; knee(a1, a4, K.hind, 1, a3);
      span(P[0], a1, a3, K.hind, 0); span(P[1], a3, a4, K.hind, 1); span(P[2], a4, a2, K.hind, 2); turn.x = foot.tip; turn.y = -s * (0.08 + 0.2 * sit); turn.z = 0; joint(W, ID, a2, turn); draw(P[3], W); A.prints[k].copy(a2);
    }
  }
  if (paws > 0) A.hands.set(hx2, hy2, hz2 - 0.01).applyMatrix4(R);
}
const ID = new M4();

const pose = new Float64Array(5);
function two2(A, K, S, M, stride) {
  const T = A.t, w = A.ph * 2 * PI, on = A.on * (1 - soft(0, 0.3, M.wing) * (S.v > 0.05 ? 0 : 1)), air = A.K.armPiece && M.wing > 0.9 && (Math.abs(S.pitch) > 0.05 || A.fly) ? 1 : 0, sit = soft(0, 1, M.sit), breath = Math.sin(T * 2.4) * (1 - on);
  const reach = Math.min(K.most, stride * 0.6), duty = reach / stride, nod = clamp(M.nod, 0, 1.15), sway = (K.sway ?? 0.02) * Math.sin(w) * on;
  // the three poses of the neck, one into the other
  const lo = nod < 0.5 ? K.up : K.mid, hi = nod < 0.5 ? K.mid : K.low, t = nod < 0.5 ? soft(0, 1, nod * 2) : soft(0, 1, Math.min(1, nod * 2 - 1)); for (let i = 0; i < 5; i++) pose[i] = lo[i] + (hi[i] - lo[i]) * t;
  const drop = -K.sitDrop * sit - (nod > 0.5 ? 0.03 * K.hip[0] * t : 0) + on * 0.02 * K.hip[0] * Math.cos(w * 2), pitch = pose[4] + S.pitch - (air && K.stoop ? K.stoop : 0);
  // the body turns about the hips
  by.x = -sway * K.hip[2] * 2; by.y = K.hip[0] + drop + breath * 0.001; by.z = -K.hip[1]; turn.x = pitch; turn.y = sway * 0.7; turn.z = sway; joint(B, ID, by, turn); by.x = 0; by.y = -K.hip[0]; by.z = K.hip[1]; joint(C, B, by); swell.x = 1 + 0.012 * breath; swell.y = 1 + 0.012 * breath; swell.z = 1; joint(W, C, NONE, NONE, swell); draw(A.rear, W);
  by.x = 0; by.y = K.tailAt[0]; by.z = -K.tailAt[1]; turn.x = K.stoop ? sit * -0.5 : 0; turn.y = M.wag; turn.z = 0; joint(W, C, by, turn); draw(A.tail[0], W);
  // the head stays where it is while the body goes on, then it is there at once
  let bob = 0; if (K.bob && !air) { const u = (A.ph * 2) % 1; bob = on * K.bob * (u < 0.62 ? 1 - (2 * u) / 0.62 : -1 + 2 * soft(0.62, 1, u)); }
  a1.x = 0; a1.y = K.base[1]; a1.z = -K.base[0]; a1.applyMatrix4(C); let hf = pose[0] + bob, hy = pose[1] + drop * (nod > 0.5 ? 1 - t : 1) + on * 0.004 * Math.sin(w * 2), hp = pose[3];
  if (nod > 1) { hp -= (nod - 1) * 0.3; } if (air || S.pitch) { a2.x = 0; a2.y = pose[1]; a2.z = -pose[0]; a2.applyMatrix4(C); const e = air ? 1 : 0.6; hf += (-a2.z - hf) * e; hy += (a2.y - hy) * e; hp += S.pitch * 0.3 * e; }
  const aside = M.look, bx = -a1.z, dx = hf - bx, yaw = aside * 0.45; by.x = a1.x - Math.sin(yaw) * dx; by.y = hy; by.z = a1.z - Math.cos(yaw) * dx; turn.x = hp; turn.y = aside; turn.z = 0; joint(H, ID, by, turn); draw(A.head, H);
  const q = Math.hypot(dx, hy - a1.y) * 0.36, w0 = K.base[2] * D + pitch * 0.8, w1 = pose[2] * D + (air ? pitch : 0); neckP[0].copy(a1); neckP[3].setFromMatrixPosition(H);
  neckP[1].x = a1.x - Math.sin(yaw) * 0.3 * Math.cos(w0) * q; neckP[1].y = a1.y + Math.sin(w0) * q; neckP[1].z = a1.z - Math.cos(w0) * q; neckP[2].x = neckP[3].x + Math.sin(yaw) * Math.cos(w1) * q; neckP[2].y = neckP[3].y - Math.sin(w1) * q; neckP[2].z = neckP[3].z + Math.cos(yaw) * Math.cos(w1) * q;
  const N = A.neck.length; a2.copy(a1); for (let i = 0; i < N; i++) { bez(i + 1, N, a3); span(A.neck[i], a2, a3, A.link, 0); a2.copy(a3); }
  for (let k = 0; k < 2; k++) {
    const s = k ? 1 : -1, P = A.legs[k]; a1.x = s * K.hip[2]; a1.y = K.hip[0] + 0.02 * K.hip[0]; a1.z = -K.hip[1]; a1.applyMatrix4(C); gait.ph = A.ph + k * 0.5; gait.reach = reach; gait.duty = duty; gait.lift = K.lift; gait.on = on; step();
    if (air) { a2.x = s * K.hip[2] * 0.8; a2.y = K.hip[0] - K.leg[0] * 0.5; a2.z = -K.hip[1] + K.leg[0] + K.leg[1] * 0.55; a2.applyMatrix4(C); foot.tip = -1.3; } else { a2.x = s * K.hip[2] * (1 - 0.25 * on); a2.y = K.pawH + foot.up; a2.z = -(K.hip[1] + 0.012 + foot.f); } gait.least = 0;
    if (sit > 0 && !K.stoop) { const u = soft(0.35, 1, sit); a5.copy(a1); a5.y += 0.26 * K.hip[0]; a5.z -= 0.1 * K.leg[0]; a2.lerp(a5, u); gait.least = u; } // (who sits has his legs under his feathers)
    knee(a1, a2, K.leg, -1, a3); span(P[0], a1, a3, K.leg, 0); span(P[1], a3, a2, K.leg, 1); turn.x = foot.tip; turn.y = -s * 0.12; turn.z = 0; joint(W, ID, a2, turn); draw(P[3], W); A.prints[k].copy(a2);
  }
  for (let k = 0; k < 2; k++) { const F = K.foldAt; if (F) { by.x = 0; by.y = F[0]; by.z = -F[1]; turn.x = F[2]; turn.y = turn.z = 0; joint(W, C, by, turn); } draw(A.folds[k], F ? W : C); }
  if (A.wings && M.wing > 0.03) {
    const e = soft(0, 1, M.wing), beat = Math.sin(M.beat), late = Math.sin(M.beat - 0.9), un = K.stoop && air ? K.stoop : 0;
    for (let k = 0; k < 2; k++) {
      const s = k ? 1 : -1, W2 = A.wings[k], f = (1 - e); by.x = s * K.shoulder[1]; by.y = K.shoulder[0]; by.z = -K.shoulder[2]; turn.x = (un ? 0 : -0.1) + f * 1.1 + (K.stoop ? K.stoop * (air ? 1 : 0.4) * e : 0); turn.y = -s * 1.35 * f; turn.z = s * (e * (0.62 * beat + 0.16) - (K.stoop ? 0.72 * f : 0)); swell.x = 0.55 + 0.45 * e; swell.y = 0.55 + 0.45 * e; swell.z = 1; joint(H2, C, by, turn, swell); draw(W2[0], H2);
      by.x = s * K.arm[0]; by.y = 0; by.z = 0; turn.x = 0; turn.y = -s * (0.1 * f + 0.12 * (1 - beat) * e); turn.z = s * e * (0.42 * late - 0.06); joint(W, H2, by, turn); draw(W2[1], W);
    }
  }
}
const H2 = new M4();

/** One step of an animal (or anybody) straight to x, z at v m/s, on the ground: true when it is there. */
export function goTo(S, x, z, v, dt, height = null, turn = 9) {
  const dx = x - S.x, dz = z - S.z, d = Math.sqrt(dx * dx + dz * dz), s = Math.min(d, v * dt); if (d < 0.03) { S.v = 0; return true; }
  S.x += (dx / d) * s; S.z += (dz / d) * s; S.gone += s; S.v = dt > 0 ? s / dt : 0; if (height && dt > 0) S.y = height(S.x, S.z, S.y);
  let a = Math.atan2(-dx, -dz) - S.h; a -= Math.round(a / 6.283185) * 6.283185; S.h += a * Math.min(1, dt * turn); return d - s < 0.03;
}

// What the player carries for somebody, in his hand (src/errands/index.js puts it there), and the sign over a head.
// Each of the things: how it is held (HOLDS in src/character.js) and its shape, its origin where the hand is, its front -z.
import { darker } from '../happenings/kit.js';

export const CARRIED = {
  cup: { hold: 'cup', make(p) { p.tube(0.03, 0.041, 0.115, 8, 0, -0.06, 0, 0xf3efe6); p.tube(0.0375, 0.0405, 0.045, 8, 0, -0.025, 0, 0x9a6b43, { open: true }); p.tube(0.044, 0.04, 0.016, 8, 0, 0.055, 0, 0x33302c); } },
  book: { hold: 'arm', make(p) { p.box(0.032, 0.235, 0.165, 0.02, -0.14, 0, 0x2f5d86); p.box(0.026, 0.222, 0.158, 0.02, -0.1335, -0.007, 0xf1ead8); p.box(0.035, 0.03, 0.045, 0.02, 0.02, 0.063, 0xe8c65a); } },
  roll: { hold: 'arm', make(p) { p.tube(0.045, 0.045, 0.72, 8, 0.03, -0.1, 0.3, 0xf4efe2, { rx: -1.35 }); p.tube(0.048, 0.048, 0.03, 8, 0.03, -0.025, -0.035, 0xc2543c, { rx: -1.35 }); } },
  case: { hold: 'down', make: trumpetCase },
  sample: { hold: 'box', make: coolBox },
  keys: { hold: 'cup', make: keyRing },
};
/** Hangs from its handle, 0.55 m long. */
export function trumpetCase(p, y = -0.02) {
  const C = 0x3b2c25;
  p.box(0.15, 0.23, 0.36, 0, y - 0.27, 0.06, C); p.box(0.19, 0.23, 0.2, 0, y - 0.27, -0.21, C); p.box(0.154, 0.012, 0.56, 0, y - 0.155, -0.03, 0xb9975b);
  p.pole([0, y - 0.04, -0.07], [0, y, -0.05], 0.009, 0x211a17); p.pole([0, y, -0.05], [0, y, 0.05], 0.012, 0x211a17); p.pole([0, y, 0.05], [0, y - 0.04, 0.07], 0.009, 0x211a17);
  for (const z of [-0.16, 0.12]) p.box(0.16, 0.045, 0.03, 0, y - 0.175, z, 0xb9975b);
}
/** A white cool box with a green lid, held at its sides. */
export function coolBox(p, y = 0) {
  p.box(0.27, 0.17, 0.2, 0, y - 0.1, -0.02, 0xf2f3f1, { under: true }); p.box(0.285, 0.045, 0.215, 0, y + 0.07, -0.02, 0x2e7d74); p.box(0.1, 0.018, 0.03, 0, y + 0.115, -0.02, 0x22615a);
  p.box(0.12, 0.08, 0.004, 0, y - 0.055, -0.122, 0xf0c33c); p.box(0.016, 0.04, 0.005, 0, y - 0.03, -0.1235, 0x2a2a28); p.box(0.016, 0.012, 0.005, 0, y - 0.047, -0.1235, 0x2a2a28);
}
export function keyRing(p, y = 0) {
  p.tube(0.02, 0.02, 0.005, 8, 0, y - 0.005, 0, 0xb9bcc0); p.box(0.035, 0.006, 0.055, 0.02, y - 0.007, -0.03, 0xd8553d);
  for (const a of [-0.5, 0.15, 0.7]) { p.box(0.018, 0.005, 0.02, Math.sin(a) * 0.03, y - 0.012, Math.cos(a) * 0.03, 0xc9a24a, { ry: a }); p.box(0.007, 0.004, 0.04, Math.sin(a) * 0.056, y - 0.012, Math.cos(a) * 0.056, 0xc9a24a, { ry: a }); }
}

const GREEN = 0x1d6b45, WHITE = 0xffffff;
function disc(p, r0, r1, z, color, n = 20) { // a ring that looks along -z; r0 = 0: a full disc
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI, A = [Math.cos(a) * r1, Math.sin(a) * r1, z], B = [Math.cos(b) * r1, Math.sin(b) * r1, z];
    if (!r0) p.tri([0, 0, z], B, A, color, 0.75); else p.quad([Math.cos(b) * r0, Math.sin(b) * r0, z], B, A, [Math.cos(a) * r0, Math.sin(a) * r0, z], color, { glow: 0.75 });
  }
}
/** What hangs over somebody who needs something: three dots in a green round. Over where one is to go: a white ring in it. */
export function sign(p, goal) {
  disc(p, 0, 0.2, 0, GREEN); disc(p, 0.165, 0.19, -0.004, WHITE);
  if (goal) { disc(p, 0.055, 0.105, -0.004, WHITE); } else for (const x of [-0.078, 0, 0.078]) { const n = 8, r = 0.027; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI; p.tri([x, 0, -0.004], [x + Math.cos(b) * r, Math.sin(b) * r, -0.004], [x + Math.cos(a) * r, Math.sin(a) * r, -0.004], WHITE, 0.75); } }
}
/** A stand with a cork board, 1.9 m high, its face to the front: for posters. papers: a picture of what hangs there already. */
export function board(kit, at, papers) {
  return kit.put({ ...at, solid: { w: 1.5, d: 0.14 } }, (p) => {
    const F = 0x6a4a31; for (const s of [-1, 1]) { p.box(0.07, 1.9, 0.07, s * 0.72, 0, 0, F); p.box(0.09, 0.05, 0.42, s * 0.72, 0, 0, darker(F, 0.8)); }
    p.box(1.4, 1.02, 0.04, 0, 0.78, 0, 0xb98a56, { pic: papers, under: true }); p.box(1.4, 0.05, 0.075, 0, 1.79, 0, F); p.box(1.4, 0.05, 0.075, 0, 0.74, 0, F, { under: true });
    p.box(1.62, 0.04, 0.3, 0, 1.9, 0, darker(F, 0.75), { under: true });
  });
}
/** The point `d` metres before somebody who stands at x, z and looks along h. */
export const before = (x, z, h, d = 1) => ({ x: x - Math.sin(h) * d, z: z - Math.cos(h) * d });

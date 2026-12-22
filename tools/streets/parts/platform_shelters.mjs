// The tram shelters from close by: foot plates and bolts of the posts, the knees' gussets and bolts under the roof, clips and
// putty lines of the screens, the pipe of the lamps along the beam. The shelters are drawn by src/transit.js; the posts stand where it puts them.
import { box, bar, tube, bolt } from '../kit.mjs';
import { tramLine, D } from '../line.mjs';

export const id = 'platform_shelters';
export const order = 82;
export const budget = 2500;
export const materials = {
  platform_shelters_red: { color: 0xc0392b, kind: 'paint', vary: 0.04 }, platform_shelters_white: { color: 0xe9eae6, kind: 'paint', vary: 0.02 },
  platform_shelters_dark: { color: 0x1f2123, kind: 'paint', vary: 0.02 }, platform_shelters_green: { color: 0x3e6b4f, kind: 'paint', vary: 0.03 },
};
const RED = 'platform_shelters_red', WHITE = 'platform_shelters_white', DARK = 'platform_shelters_dark', GREEN = 'platform_shelters_green';

/** A post's foot, w wide: plate, four nuts [58]. */
function base(o, mat, w) { box(o, mat, w, 0.018, w, { bevel: 0 }); for (const x of [-1, 1]) for (const z of [-1, 1]) box(o, 'galvanised', 0.03, 0.028, 0.03, { bevel: 0, at: [x * (w / 2 - 0.035), 0.018, z * (w / 2 - 0.035)], turn: [0, 0.4 * x, 0] }); }

export function claim() {}
export function build(S, out) {
  const T = tramLine(S);
  for (const st of T.L.stops) for (const sh of st.shelters) {
    const back = D.platformEdge + st.width, half = (sh.s1 - sh.s0) / 2, c = (sh.s0 + sh.s1) / 2, top = T.L.platformY(st, c) + 0.002;
    const at = (a, d, y, fn) => T.put(out, c + a, sh.side, d, top + y, fn, { tone: 0 });
    if (sh.kind === 'redgreen') {
      const post = back - 0.5, screen = post + 0.12;
      for (const a of [-half, -half / 3, half / 3, half]) {
        at(a, post, 0, (o) => base(o, RED, 0.3));
        at(a, post, 2.12, (o) => { box(o, RED, 0.18, 0.2, 0.014, { bevel: 0, open: '', at: [0, 0, -0.088] }); for (const y of [0.05, 0.15]) for (const x of [-0.05, 0.05]) bolt(o, 0.013, { mat: RED, kind: 'dome', at: [x, y, -0.095], turn: [-Math.PI / 2, 0, 0] }); });
      }
      // clips that hold the screen's frame to its bars, the dark line of the putty round each light
      for (let k = 0; k <= 9; k++) at(-half + (2 * half * k) / 9, screen, 0, (o) => { for (const y of [0.35, 0.95, 1.42, 2.02]) box(o, 'galvanised', 0.03, 0.04, 0.1, { bevel: 0, open: '', at: [0, y, 0] }); if (k % 3 === 0) box(o, GREEN, 0.09, 0.012, 0.16, { bevel: 0 }); });
      at(0, post - 0.1, 2.84, (o) => tube(o, 'galvanised', [[-half + 0.1, 0, 0], [half - 0.1, 0, 0]].flatMap((p, i) => (i ? [[0, 0, 0], p] : [p])), 0.013, { n: 6 }));
    } else if (sh.kind === 'canopy') {
      for (const a of [-half + 0.4, half - 0.4]) { at(a, back - 0.4, 0, (o) => base(o, RED, 0.28)); at(a, back - 0.4, 2.55, (o) => { o.quad(RED, [0.006, 0, -0.07], [0.006, 0.27, -0.07], [0.006, 0.27, -0.42], [0.006, 0.25, -0.42]); o.quad(RED, [-0.006, 0.25, -0.42], [-0.006, 0.27, -0.42], [-0.006, 0.27, -0.07], [-0.006, 0, -0.07]); }); }
      at(0, back - 0.45, 2.78, (o) => tube(o, 'galvanised', [[-half + 0.4, 0, 0], [half - 0.4, 0, 0]], 0.013, { n: 6 }));
    } else if (sh.kind === 'wavy') {
      const n = Math.max(2, Math.round((2 * half) / 5.7));
      for (let k = 0; k <= n; k++) { const a = -half + 0.3 + ((2 * half - 0.6) * k) / n; at(a, back - 0.4, 0, (o) => base(o, WHITE, 0.32)); at(a, back - 0.4, 2.8, (o) => box(o, WHITE, 0.2, 0.24, 0.2, { bevel: 0.004, open: '+y' })); if (k < n) at(a + (2 * half - 0.6) / n / 2, back - 0.55, 3.05, (o) => { const w = (2 * half - 0.6) / n / 2; tube(o, 'galvanised', [[-w, 0, 0], [w, 0, 0]], 0.014, { n: 6, caps: '' }); }); }
    } else if (sh.kind === 'bus') {
      const bk = back - 0.3; for (const a of [-half, half]) for (const d of [bk, bk - 1.3]) at(a, d, 0, (o) => base(o, DARK, 0.2));
      for (const a of [-half, half]) at(a, bk - 0.45, 0, (o) => { for (const y of [0.14, 1.1, 2.15]) for (const e of [-1, 1]) bar(o, 'stainless', [e * 0.012, y, -0.02], [e * 0.012, y, 0.02], 0.05, 0.01); });
    } else if (sh.kind === 'dome') {
      const bk = back - 0.25, fr = Math.max(D.platformEdge + 0.45, bk - 1.15), len = (2 * half - 1) / 2;
      for (const m of [-half + len / 2, half - len / 2]) for (const a of [m - len / 2 + 0.1, m + len / 2 - 0.1]) for (const d of [bk, fr]) at(a, d, 0, (o) => base(o, DARK, 0.18));
    }
  }
}

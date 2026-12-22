// The letter boxes close up: riveted ends, pull-down door with its handle and the dark slot, service door, bolted feet.
// Sizes, colours and the shapes from afar: src/furniture/letter_boxes.js.
import * as K from '../kit.mjs';
import { materials, PAINT, SIZE, arch, end, skin } from '../../../src/furniture/letter_boxes.js';
export const id = 'letter_boxes', order = 60, budget = 900, replaces = ['postbox'];
export { materials };

const N = 10, RIM = 0.014, up = [Math.PI / 2, 0, 0];
/** An upright patch looking to +z, middle (x, y), four corners a little out of true by `skew`. */
const patch = (o, mat, x, y, w, h, z, skew = 0) => o.quad(mat, [x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2 + skew, z], [x + w / 2 - skew, y + h / 2, z], [x - w / 2, y + h / 2 - skew, z]);

/** A flat end: its face, the edge that stands proud of the curved sheet (rubbed bright where people brush past), rivets, the lap seam. */
function side(o, S, s, [paint, rub, rivet], kind) {
  end(o, S, s, () => {
    const a = arch(S, N), b = K.inset(a, 0.006), n = a.length;
    o.poly(paint, b.map(([x, y]) => [x, y, RIM]));
    for (let i = 1; i < n; i++) {
      const j = (i + 1) % n, A = a[i], B = a[j], fx = (A[0] + B[0]) * -s, y = (A[1] + B[1]) / 2; // fx > 0: the front
      if (fx < -0.05) { o.quad(paint, [...A, 0], [...B, 0], [...b[j], RIM], [...b[i], RIM]); continue; } // the road side: no bevel of its own
      o.quad(paint, [...A, 0], [...B, 0], [...B, RIM - 0.006], [...A, RIM - 0.006]);
      o.quad(fx > 0.05 && y > S.h - S.d / 2 ? rub : paint, [...A, RIM - 0.006], [...B, RIM - 0.006], [...b[j], RIM], [...b[i], RIM]);
    }
    const R = arch(S, 8, 0.024).slice(2), low = [0.2, 0.42, 0.64].map((y) => [S.d / 2 - 0.024, y]);
    for (const [x, y] of [...R, ...low.map(([p, q]) => [-s * p, q])]) patch(o, rivet, x, y, 0.013, 0.013, RIM + 0.003);
    patch(o, 'gap_dark', 0, S.y0 + 0.05, S.d - 0.012, 0.004, RIM + 0.001); // the lap over the floor pan
    patch(o, rub, 0, S.y0 + 0.055, S.d - 0.012, 0.005, RIM + 0.002);
    // one long scrape from a bike or a plough
    if ((kind + (s > 0)) % 2) patch(o, 'letter_boxes_scratch', 0.04 * s, 0.33, 0.13, 0.007, RIM + 0.0015, 0.004);
    if (kind === 2 && s > 0) { patch(o, 'letter_boxes_sticker', -0.03, 0.82, 0.14, 0.1, RIM + 0.003, 0.008); patch(o, 'letter_boxes_sticker_red', 0.07, 0.68, 0.075, 0.075, RIM + 0.003, -0.006); }
  }, RIM);
}
function feet(o, S, paint) {
  for (const x of [-1, 1]) for (const z of [-1, 1]) o.put([x * (S.w / 2 - 0.045), 0, z * (S.d / 2 - 0.045)], null, () => {
    K.box(o, paint, 0.036, S.y0 - 0.008, 0.036, { bevel: 0, open: '-y +y', at: [0, 0.008, 0] });
    K.box(o, paint, 0.085, 0.01, 0.075, { bevel: 0, at: [x * 0.014, 0, 0] });
    if (z > 0) K.lathe(o, 'galvanised', [[0.012, 0.01], [0.01, 0.022]], { n: 4, at: [x * 0.038, 0, 0] });
    o.quad('letter_boxes_dirt', [-0.06, 0.004, 0.05], [0.055, 0.004, 0.06], [0.065, 0.004, -0.05], [-0.05, 0.004, -0.055]);
    if (z > 0) patch(o, 'letter_boxes_scratch', 0, 0.045 + 0.015 * x, 0.03, 0.03, 0.0195, 0.008);
  });
}
/** The door people pull down: a curved leaf from angle a to b above the level, hood over it, handle, dark slot under it. */
function chute(o, S, [paint, rub]) {
  const R = S.d / 2 - S.skin, cy = S.h - S.d / 2, w = 0.42, at = (x, deg, r) => { const a = (deg * Math.PI) / 180; return [x, cy + r * Math.sin(a), r * Math.cos(a)]; };
  const leaf = (mat, w, a, b, n, r, foot) => {
    for (let i = 0; i < n; i++) {
      const p = a + ((b - a) * i) / n, q = a + ((b - a) * (i + 1)) / n, x = w / 2;
      o.quad(mat, at(-x, p, r), at(x, p, r), at(x, q, r), at(-x, q, r));
      if (foot) for (const s of [-1, 1]) K.face(o, mat, at(s * x, p, R - 0.004), at(s * x, p, r), at(s * x, q, r), at(s * x, q, R - 0.004), [s, 0, 0]);
    }
    if (foot) K.face(o, mat, at(-w / 2, a, r), at(w / 2, a, r), at(w / 2, a, R - 0.004), at(-w / 2, a, R - 0.004), [0, -1, 0.1]);
  };
  leaf('gap_dark', w + 0.012, 2, 57, 3, R + 0.003, false);
  leaf(paint, w, 4, 54, 4, R + 0.013, true);
  leaf(paint, w + 0.05, 57, 68, 1, R + 0.022, true); // the hood that keeps the rain out
  o.put([0, cy - 0.022, R + 0.002], null, () => patch(o, 'gap_dark', 0, 0, w + 0.012, 0.052, 0));
  // sill below the slot
  K.box(o, paint, w + 0.04, 0.012, 0.022, { bevel: 0, open: '-z', at: [0, cy - 0.06, R + 0.009] });
  const y = cy + 0.03, z = R + 0.05;
  K.tube(o, rub, [[-0.15, y, z], [0.15, y, z]], 0.0095, { n: 6 });
  for (const s of [-1, 1]) K.bar(o, paint, [s * 0.13, y, z], [s * 0.13, y + 0.012, R + 0.01], 0.016, 0.012, { ends: false });
  patch(o, 'letter_boxes_label', 0, cy - 0.115, 0.2, 0.06, R + 0.0025);
}
function close(o, v, kind) {
  const S = SIZE(v), P = PAINT[v], [paint, rub] = P, R = S.d / 2 - S.skin, relay = v === 1;
  skin(o, paint, S, N, S.w - 2 * RIM + 0.002, S.skin);
  for (const s of [-1, 1]) side(o, S, s, P, kind);
  feet(o, S, paint);
  if (!relay) chute(o, S, P);
  // the service door: hinged on the left, lock plate on the right, its lower edge kicked bright
  const h = relay ? 0.66 : 0.52, y = (relay ? 0.27 : 0.2) + h / 2, w = S.w - 0.12;
  K.panel(o, paint, w, h, { fold: 0.009, bevel: 0.004, gap: 0.005, at: [0, y, R] });
  const z = R + 0.009;
  K.lathe(o, 'stainless', [[0.017, 0], [0.014, 0.006]], { n: 7, at: [w / 2 - 0.05, y + h * 0.18, z], turn: up });
  patch(o, 'gap_dark', w / 2 - 0.05, y + h * 0.18, 0.004, 0.014, z + 0.007);
  for (const k of [-0.36, 0.36]) K.lathe(o, paint, [[0.007, -0.035], [0.007, 0.035]], { n: 4, at: [-w / 2 - 0.004, y + k * h, R + 0.006] });
  patch(o, rub, 0.06, y - h / 2 + 0.018, 0.16, 0.012, z + 0.0012, 0.004);
  patch(o, 'letter_boxes_scratch', -0.09, y - h / 2 + 0.05, 0.05, 0.006, z + 0.0012, 0.003);
  if (relay) { K.tube(o, rub, [[w / 2 - 0.05, y - 0.09, z], [w / 2 - 0.05, y - 0.09, z + 0.03], [w / 2 - 0.05, y + 0.04, z + 0.03], [w / 2 - 0.05, y + 0.04, z]], 0.007, { n: 4, caps: '' }); patch(o, 'letter_boxes_label', -0.05, S.h - S.d / 2 - 0.02, 0.12, 0.05, R + 0.0025); }
  else patch(o, 'letter_boxes_label', -0.06, y + 0.1, 0.13, 0.17, z + 0.003); // the list of hours, blank
  if (kind === 2) { patch(o, 'letter_boxes_sticker', 0.12, y - 0.06, 0.09, 0.06, z + 0.003, 0.006); patch(o, 'letter_boxes_sticker_red', 0.05, y - 0.13, 0.06, 0.06, z + 0.005, -0.005); }
}
const LEAN = [[0, 0], [0, 0], [0, 0], [0.012, 0.024]];
export function build(S, out) {
  for (const it of S.furniture) {
    if (it.t !== 'postbox') continue;
    const kind = it.v === 1 ? 0 : Math.floor(S.rand(id, it.x, it.z, 'kind') * 4), [rx, rz] = LEAN[kind]; // plain, scraped, stickered, leaning
    out.stand(it.x, it.z, it.h, (o) => o.put([0, 0, 0], [rx, 0, rz], () => close(o, it.v, kind)));
  }
}

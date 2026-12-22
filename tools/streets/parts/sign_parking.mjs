// Close-up faces of the recorded signs about parking, the plain plates and the push-button plates.
// No wording: thin blank bars where text would be. A P is the traffic symbol. Which way an arrow points is not in
// the records: it is picked by place. Sizes: docs/streets/poles_signs.md 1.3.
import { eachPlate, plateSheet, rounded, fill, stroke, arc, bar, disc, hoop, arrow, Z } from './sign_stop.mjs';
import { rect, inset } from '../kit.mjs';

export const id = 'sign_parking';
export const order = 65;
export const budget = 1500;

/** The sheet, its border line and the field inside; gives back the half width and half height of the field. */
function board(o, p, face, line) {
  const m = Math.min(p.w, p.h), k = Math.min(1, m / 0.3), r = Math.min(0.038, 0.12 * m), g = 0.004 * k, e = g + 0.009 * Math.max(k, Math.min(2.2, m / 0.45));
  plateSheet(o, face, rounded(rect(p.w, p.h), r));
  fill(o, line, rect(p.w - 2 * g, p.h - 2 * g, r * 0.9, 1), Z[1]);
  const field = rect(p.w - 2 * e, p.h - 2 * e, r * 0.65, 1);
  fill(o, face, field, Z[2]);
  return { W: p.w / 2 - e, H: p.h / 2 - e, field };
}
/** The part of the field above (up) or below height y, in one colour. */
function band(o, mat, { W, field }, y, up) {
  const grown = inset(field, -0.0015), X = W + 0.0015, q = grown.filter((c) => (up ? c[1] > y : c[1] < y)); // the outline starts at its lower right corner
  fill(o, mat, up ? [[X, y], ...q, [-X, y]] : [[-X, y], ...q.filter((c) => c[0] < 0), ...q.filter((c) => c[0] > 0), [X, y]], Z[3]);
}
/** The letter P, h high, middle at (x, y): a stem and a bowl. */
export function letterP(o, mat, x, y, h, z) {
  const t = h * 0.18, r = h * 0.21, w = h * 0.62, cx = x + w / 2 - r - t / 2, cy = y + h / 2 - r - t / 2, x0 = x - w / 2 + t;
  bar(o, mat, x0 - t / 2, y, t, h, z);
  stroke(o, mat, [[x0, cy + r], ...arc(cx, cy, r, r, 90, -90, 6), [x0, cy - r]], t, z);
}
/** The arrow at the foot of a plate: to the left, to the right, or both ways. */
function ways(o, mat, y, len, t, way, x = 0) {
  const z = Z[3], head = t * 3.2, d = head * 0.62;
  if (way < 0.34) return arrow(o, mat, x, y, 180, len, t, z, head);
  if (way < 0.68) return arrow(o, mat, x, y, 0, len, t, z, head);
  bar(o, mat, x, y, len - 2 * d, t, z);
  for (const s of [-1, 1]) fill(o, mat, [[x + s * (len / 2 - d), y - head / 2], [x + s * (len / 2), y], [x + s * (len / 2 - d), y + head / 2]], z);
}
/** Ring and slash, from upper left to lower right. */
function forbidden(o, x, y, R) {
  const r0 = R * 0.8, t = R * 0.1, L = r0 * 0.96, c = Math.SQRT1_2, at = (u, v) => [x + (u - v) * c, y - (u + v) * c];
  hoop(o, 'sign_red', x, y, r0, R, 16, Z[4]);
  fill(o, 'sign_red', [at(-L, -t), at(L, -t), at(L, t), at(-L, t)], Z[4]);
}
const broom = (o, x, y, R) => { // upright, a little aslant
  const f = ([a, b]) => [x + a * R, y + b * R];
  fill(o, 'sign_black', [[-0.04, -0.12], [0.1, -0.12], [0.42, 0.62], [0.28, 0.66]].map(f), Z[3]);
  fill(o, 'sign_black', [[-0.52, -0.52], [0.3, -0.62], [0.2, -0.12], [-0.14, -0.12]].map(f), Z[3]);
};
/** The wheelchair symbol, white, h high, middle at (x, y). */
function wheelchair(o, x, y, h) {
  const z = Z[4], m = 'sign_white', f = ([a, b]) => [x + a * h, y + b * h], t = 0.085 * h;
  disc(o, m, x - 0.09 * h, y + 0.415 * h, 0.08 * h, 8, z);
  stroke(o, m, [[-0.085, 0.3], [-0.06, -0.03], [0.17, -0.03], [0.27, -0.33], [0.36, -0.3]].map(f), t, z);
  bar(o, m, x + 0.065 * h, y + 0.135 * h, 0.2 * h, 0.065 * h, z);
  stroke(o, m, arc(x - 0.05 * h, y - 0.2 * h, 0.235 * h, 0.235 * h, 125, 345, 7), t * 0.85, z);
}
/** A small walking figure of few faces, h high. */
function smallWalker(o, x, y, h) {
  const z = Z[3], m = 'sign_black', f = ([a, b]) => [x + a * h, y + b * h], limb = (t, ...p) => stroke(o, m, p.map(f), t * h, z);
  disc(o, m, x, y + 0.41 * h, 0.09 * h, 6, z);
  fill(o, m, [[-0.1, 0.29], [-0.085, -0.04], [0.085, -0.04], [0.1, 0.29]].map(f), z);
  limb(0.1, [-0.04, -0.04], [-0.12, -0.27], [-0.25, -0.48]); limb(0.1, [0.045, -0.04], [0.12, -0.25], [0.19, -0.48]);
  limb(0.075, [-0.1, 0.24], [-0.21, 0.1], [-0.25, -0.03]); limb(0.075, [0.1, 0.24], [0.2, 0.09], [0.28, 0.02]);
}
/** Blank text lines, `n` of them between y1 (above) and y0, about 2 W wide. */
function lines(o, mat, x, y1, y0, W, n, rand) {
  const pitch = (y1 - y0) / n, t = Math.min(pitch * 0.45, 0.05);
  for (let i = 0; i < n; i++) bar(o, mat, x, y1 - (i + 0.5) * pitch, 2 * W * [0.78, 0.6, 0.7, 0.46][(i + (rand('text') < 0.5 ? 0 : 1)) % 4], t, Z[3]);
}
const low = (p) => p.w > p.h * 1.25; // broader than high: the symbol stands to the left of the lines
const shaft = (B) => Math.min(B.H * 0.085, B.W * 0.13);

const FACES = {
  parking(o, p, rand) {
    const B = board(o, p, 'sign_white', 'sign_green'), { W, H } = B, g = 'sign_green', way = rand('way');
    if (low(p)) { letterP(o, g, -W * 0.6, 0, H * 1.4, Z[3]); lines(o, g, W * 0.3, H * 0.75, 0, W * 0.6, 1, rand); return ways(o, g, -H * 0.4, W, H * 0.16, way, W * 0.3); }
    band(o, g, B, H * 0.28, true);
    letterP(o, 'sign_white', 0, H * 0.64, Math.min(H * 0.6, W * 1.3), Z[4]);
    lines(o, g, 0, H * 0.2, -H * 0.45, W, 2, rand);
    ways(o, g, -H * 0.7, W * 1.45, shaft(B), way);
  },
  'no-parking'(o, p, rand) {
    const B = board(o, p, 'sign_white', 'sign_red'), { W, H } = B, r = 'sign_red', way = rand('way');
    const R = low(p) ? H * 0.8 : Math.min(W * 0.84, H * 0.52), x = low(p) ? -W + H : 0, y = low(p) ? 0 : H * 0.94 - R;
    letterP(o, 'sign_black', x + R * 0.05, y, R * 1.12, Z[3]);
    forbidden(o, x, y, R);
    if (low(p)) return ways(o, r, 0, W * 0.6, H * 0.16, way, W * 0.52);
    lines(o, r, 0, y - R - H * 0.07, -H * 0.5, W, H > W * 1.7 ? 2 : 1, rand);
    ways(o, r, -H * 0.72, W * 1.45, shaft(B), way);
  },
  'no-stopping'(o, p, rand) {
    const B = board(o, p, 'sign_white', 'sign_red'), { W, H } = B, r = 'sign_red';
    band(o, r, B, H * 0.42, true);
    bar(o, 'sign_white', 0, H * 0.79, W * 1.3, H * 0.13, Z[4]); bar(o, 'sign_white', 0, H * 0.58, W * 0.95, H * 0.13, Z[4]);
    lines(o, r, 0, H * 0.34, -H * 0.46, W, low(p) ? 2 : 3, rand);
    ways(o, r, -H * 0.71, W * 1.45, shaft(B), rand('way'));
  },
  cleaning(o, p, rand) {
    const B = board(o, p, 'sign_white', 'sign_red'), { W, H } = B, r = 'sign_red';
    band(o, r, B, -H * 0.56, false);
    ways(o, 'sign_white', -H * 0.78, W * 1.4, shaft(B) * 0.95, rand('way'));
    const R = low(p) ? H * 0.66 : Math.min(W * 0.82, H * 0.5), x = low(p) ? -W * 0.5 : 0, y = H * 0.94 - R;
    broom(o, x, y, R); forbidden(o, x, y, R);
    if (low(p)) lines(o, r, W * 0.42, H * 0.8, -H * 0.4, W * 0.5, 2, rand); else lines(o, r, 0, y - R - H * 0.04, -H * 0.53, W, 2, rand);
  },
  'pay-here'(o, p) {
    const { W, H } = board(o, p, 'sign_blue', 'sign_white'), m = 'sign_white', a = Math.min(H * 0.95, W * 1.5);
    bar(o, m, 0, H * 0.72, W * 1.4, H * 0.12, Z[3]); bar(o, m, 0, H * 0.46, W * 0.95, H * 0.12, Z[3]);
    arrow(o, m, 0, H * 0.24 - a / 2, -90, a, a * 0.26, Z[3], a * 0.72);
  },
  accessible(o, p, rand) {
    const B = board(o, p, 'sign_white', 'sign_blue'), { W, H } = B, b = 'sign_blue', a = low(p) ? H * 1.6 : Math.min(H * 1.12, W * 1.7), x = low(p) ? -W + a / 2 + H * 0.2 : 0, y = low(p) ? 0 : H * 0.92 - a / 2;
    bar(o, b, x, y, a, a, Z[3]);
    wheelchair(o, x - a * 0.02, y, a * 0.86);
    if (low(p)) { const c = (x + a / 2 + W) / 2, w = (W - x - a / 2) / 2; lines(o, b, c, H * 0.8, -H * 0.1, w, 2, rand); return ways(o, b, -H * 0.5, w * 1.5, w * 0.17, rand('way'), c); }
    lines(o, b, 0, y - a / 2 - H * 0.05, -H * 0.56, W, 1, rand);
    ways(o, b, -H * 0.76, W * 1.4, Math.min(shaft(B), H * 0.08), rand('way'));
  },
  plain(o, p, rand) {
    const B = board(o, p, 'sign_white', 'sign_black'), { W, H } = B, k = 'sign_black';
    if (p.w === 0.3 && p.h === 0.46) { // the pay zone plate: dark above, white below
      band(o, k, B, H * 0.38, true);
      bar(o, 'sign_white', 0, H * 0.68, W * 1.25, H * 0.17, Z[4]);
      return void lines(o, k, 0, H * 0.24, -H * 0.88, W, 3, rand);
    }
    const n = Math.max(1, Math.min(p.h > 1 ? 5 : 4, Math.round((2 * H) / Math.max(0.1, p.w * 0.22))));
    lines(o, k, 0, H * 0.84, -H * 0.84, W, n, rand);
  },
  button(o, p, rand) {
    const { W, H } = board(o, p, 'sign_white', 'sign_black'), tall = p.h > p.w * 1.25, s = rand('way') < 0.5 ? -1 : 1, a = tall ? W * 1.5 : H * 1.6;
    if (tall) { smallWalker(o, 0, H * 0.92 - a / 2, a); arrow(o, 'sign_black', 0, H * 0.82 - a - H * 0.12, s < 0 ? 180 : 0, W * 1.3, W * 0.16, Z[3], W * 0.5); }
    else { smallWalker(o, -W * 0.36, 0, a); arrow(o, 'sign_black', W * 0.52, H * 0.42, s < 0 ? 180 : 0, W * 0.7, W * 0.13, Z[3], W * 0.42); }
    const x = tall ? 0 : W * 0.52, r = tall ? Math.min(W * 0.4, H * 0.18) : W * 0.27, y = tall ? -H * 0.92 + r : -H * 0.38;
    disc(o, 'sign_black', x, y, r, 10, Z[3]); disc(o, 'stainless', x, y, r * 0.68, 8, Z[4]);
  },
};
/** Six recorded posts stand metres inside a building of the map and one low broad plate sticks into a wall: left out. */
function hidden(S, s) {
  const c = Math.cos(s.h), n = Math.sin(s.h), w = Math.max(...s.plates.map((p) => (p.y - p.h / 2 < 2.2 ? p.w / 2 : 0)));
  return [0, -w, w].some((x) => S.buildingPoly(s.x + x * c, s.z - x * n));
}
export function build(S, out) { eachPlate({ signs: S.signs.filter((s) => !hidden(S, s)), rand: S.rand }, out, id, FACES); }

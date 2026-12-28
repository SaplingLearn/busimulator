// Close-up faces of the recorded warning diamonds and their plates, speed, bike lane, route, guide and bus stop
// signs. No wording: blank bars where a number or a word would be, blank shields and boards.
import { eachPlate, bordered, plateSheet, rounded, corner, fill, stroke, arc, bar, disc, hoop, arrow, Z } from './sign_stop.mjs';
import { rect, inset } from '../kit.mjs';

export const id = 'sign_warning';
export const order = 64;
export const budget = 1500;

const MAN = [[0.05, 0.325], [-0.06, 0.325], [-0.115, 0.27], [-0.165, 0.1], [-0.3, 0.02], [-0.272, -0.04], [-0.118, 0.045], [-0.075, 0.15],
  [-0.085, -0.04], [-0.15, -0.22], [-0.245, -0.435], [-0.335, -0.455], [-0.335, -0.5], [-0.185, -0.5], [-0.062, -0.215], [0.005, -0.09],
  [0.055, -0.23], [0.16, -0.42], [0.115, -0.475], [0.15, -0.5], [0.28, -0.42], [0.235, -0.395], [0.138, -0.2], [0.09, -0.02], [0.075, 0.14],
  [0.122, 0.07], [0.175, -0.04], [0.228, -0.015], [0.18, 0.1], [0.112, 0.275]];
/** A walking figure, black, H high, middle at (x, y). */
export function walker(o, x, y, H, z) {
  fill(o, 'sign_black', MAN.map(([a, b]) => [x + a * H, y + b * H]), z);
  disc(o, 'sign_black', x - 0.012 * H, y + 0.42 * H, 0.078 * H, 10, z);
}
const REACH = 1.35;                                   // half the diagonal of the game's diamonds, in halves of the plate
const isDiamond = (p) => p.kind === 'walker' || p.kind === 'warning';
const tip = (p) => (Math.min(p.w, p.h) / 2) * REACH + 0.013;
/** The game stacks a diamond as if it were no higher than its record, so its points lie over the plates above and
 *  below. There the diamond goes in front of all their faces; a second diamond in front of the first. */
function liftOf(p, post) {
  const near = post.plates.filter((q) => q !== p && Math.abs(q.y - p.y) < tip(p) + (isDiamond(q) ? tip(q) : q.h / 2 + 0.01));
  if (!near.length) return 0;
  const taken = near.filter((q) => isDiamond(q) && post.plates.indexOf(q) < post.plates.indexOf(p)).map((q) => liftOf(q, post));
  let lift = 0.0115; while (taken.includes(lift)) lift += 0.0115;
  return lift;
}
function diamond(o, p, post, mat) {
  const d = (Math.min(p.w, p.h) / 2) * REACH, sq = [[0, -d], [d, 0], [0, d], [-d, 0]], lift = liftOf(p, post), k = Math.min(1, d / 0.4), z = Z.map((v) => v + lift), r = Math.min(0.03, d * 0.09);
  plateSheet(o, mat, rounded(sq, r), lift);
  fill(o, 'sign_black', rounded(inset(sq, 0.02 * k), r * 0.8, 1), z[1]);
  fill(o, mat, rounded(inset(sq, 0.032 * k), r * 0.6, 1), z[2]);
  return { d, z };
}
function tram(o, k, z, zz, back) {
  const m = 'sign_black';
  fill(o, m, [[-0.2, -0.26], [0.2, -0.26], [0.23, -0.2], [0.23, 0.17], [0.16, 0.27], [-0.16, 0.27], [-0.23, 0.17], [-0.23, -0.2]].map(([x, y]) => [x * k, y * k]), z);
  for (const s of [-1, 1]) { bar(o, back, s * 0.092 * k, 0.08 * k, 0.15 * k, 0.17 * k, zz); bar(o, back, s * 0.14 * k, -0.15 * k, 0.07 * k, 0.05 * k, zz); }
  bar(o, m, 0, -0.33 * k, 0.56 * k, 0.045 * k, z);                                        // the rails' end
  stroke(o, m, [[-0.13 * k, 0.4 * k], [0.13 * k, 0.4 * k]], 0.035 * k, z);                // the bow on its arm
  bar(o, m, 0, 0.326 * k, 0.04 * k, 0.11 * k, z);
}
function bicycle(o, k, z, zz) {
  const m = 'sign_white', a = [-0.3, -0.12], b = [0.3, -0.12], crank = [-0.04, -0.13], seat = [-0.13, 0.13], head = [0.2, 0.15], at = ([x, y]) => [x * k, y * k], t = 0.036 * k;
  for (const c of [a, b]) hoop(o, m, c[0] * k, c[1] * k, 0.155 * k, 0.195 * k, 14, z);
  const line = (...p) => stroke(o, m, p.map(at), t, zz);
  line(a, crank, head, seat, [-0.279, -0.089]);
  line([0.213, 0.108], b);
  for (const l of [[[-0.045, -0.105], [-0.12, 0.09]], [[-0.137, 0.15], [-0.16, 0.21]], [[0.194, 0.172], [0.175, 0.245], [0.26, 0.265]]]) stroke(o, m, l.map(at), t, z);
  bar(o, m, -0.165 * k, 0.225 * k, 0.15 * k, 0.04 * k, zz);
}
const SHIELD = (() => { const half = [[0, -0.46], [0.1, -0.4], [0.27, -0.33], [0.39, -0.2], [0.42, -0.04], [0.38, 0.12], [0.34, 0.24], [0.42, 0.36], [0.33, 0.46], [0.22, 0.41], [0.1, 0.42], [0, 0.46]]; return [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])]; })();

const FACES = {
  walker(o, p, rand, post) { const { d, z } = diamond(o, p, post, 'sign_lime'); walker(o, 0, 0, d * 1.12, z[3]); },
  warning(o, p, rand, post) {
    const { d, z } = diamond(o, p, post, 'sign_yellow'), what = rand('what'), m = 'sign_black', at = ([x, y]) => [x * d, y * d];
    if (what < 0.3) tram(o, d * 1.15, z[3], z[4], 'sign_yellow');
    else if (what < 0.65) { // a bend: up, over to one side and on up
      const s = rand('side') < 0.5 ? -1 : 1, f = ([x, y]) => at([s * x, y]);
      stroke(o, m, [[-0.17, -0.5], [-0.17, -0.22], [-0.1, -0.09], [0.1, 0.05], [0.17, 0.17], [0.17, 0.26]].map(f), 0.135 * d, z[3]);
      fill(o, m, [[-0.02, 0.26], [0.36, 0.26], [0.17, 0.55]].map(f), z[3]);
    } else arrow(o, m, 0, 0, 90, d * 1.05, d * 0.15, z[3], d * 0.44);
  },
  'warning-plate'(o, p, rand, post) {
    bordered(o, p.w, p.h, 'sign_yellow', 'sign_black');
    // the point of a diamond above covers a strip of this plate: keep the arrow clear of it
    const up = post.plates.find((q) => isDiamond(q) && q.y > p.y && q.y - tip(q) < p.y + p.h / 2), lost = up ? Math.min(p.h * 0.4, p.y + p.h / 2 - (up.y - tip(up))) : 0;
    const h = p.h - lost - 0.05, s = rand('side') < 0.5 ? -1 : 1, y = -lost / 2;
    if (post.plates.some((q) => q.kind === 'walker') && p.w > p.h) { const a = 22, len = Math.min(p.w * 0.7, h * 2); arrow(o, 'sign_black', 0, y, s < 0 ? 180 + a : -a, len, h * 0.21, Z[3], h * 0.62); }
    else { const t = Math.min(h * 0.22, p.w * 0.16); arrow(o, 'sign_black', 0, y, s < 0 ? 180 : 0, p.w * 0.7, t, Z[3], t * 2.8); }
  },
  speed(o, p) {
    bordered(o, p.w, p.h, 'sign_white', 'sign_black', { thick: 0.014 });
    const u = Math.min(p.h, p.w * 1.25), y = p.h / 2 - u / 2; // the common upright plate; taller ones have more below
    bar(o, 'sign_black', 0, y + u * 0.34, p.w * 0.6, u * 0.055, Z[3]); bar(o, 'sign_black', 0, y + u * 0.22, p.w * 0.45, u * 0.055, Z[3]);
    for (const s of [-1, 1]) bar(o, 'sign_back', s * p.w * 0.17, y - u * 0.13, p.w * 0.24, u * 0.46, Z[3]);
    if (p.h > u * 1.2) { const g = p.h - u; bar(o, 'sign_black', 0, y - u / 2 + g * 0.02, p.w * 0.8, 0.012, Z[3]); for (const k of [0.3, 0.52, 0.74]) bar(o, 'sign_black', 0, y - u / 2 - g * (k - 0.02), p.w * (k === 0.52 ? 0.42 : 0.6), Math.min(0.045, g * 0.09), Z[3]); }
  },
  bike(o, p) {
    const e = bordered(o, p.w, p.h, 'sign_white', 'sign_black');
    if (p.w / p.h > 1.9) return bar(o, 'sign_black', 0, 0, p.w * 0.6, p.h * 0.16, Z[3]);
    const H = p.h * 0.6, y = p.h / 2 - e - H / 2 + 0.002;
    bar(o, 'sign_black', 0, y, p.w - 2 * e + 0.002, H, Z[3]); // on the white, not in it
    const k = Math.min(p.w * 0.72, H * 1.5);
    o.put([0, y + 0.025 * k, 0], null, () => bicycle(o, k, Z[4], Z[5]));
  },
  route(o, p, rand, post) {
    if (p.w / p.h < 1.45) { // a blank shield on black
      const k = Math.min(p.w, p.h) * 0.94;
      plateSheet(o, 'sign_black', rounded(rect(p.w, p.h), corner(p.w, p.h)));
      return fill(o, 'sign_white', SHIELD.map(([x, y]) => [x * k * Math.min(1.2, p.w / p.h), y * k]), Z[1]);
    }
    // the small plates of the stack: a heading above the shield (blank), an arrow below it
    bordered(o, p.w, p.h, 'sign_white', 'sign_black');
    const i = post.plates.indexOf(p), under = post.plates.slice(0, i).some((q) => q.kind === 'route'), way = rand('way');
    if (under) arrow(o, 'sign_black', 0, 0, way < 0.4 ? 180 : way < 0.7 ? 0 : 90, way < 0.7 ? p.w * 0.6 : p.h * 0.7, p.h * 0.17, Z[3], p.h * 0.46);
    else bar(o, 'sign_black', 0, 0, p.w * 0.55, p.h * 0.13, Z[3]);
  },
  guide(o, p, rand) {
    bordered(o, p.w, p.h, 'sign_green', 'sign_white', p.w > 1 ? { gap: 0.014, thick: 0.02 } : {});
    const m = 'sign_white', wide = p.w / p.h > 1.6, left = rand('way') < 0.5, a = Math.min(p.h * (wide ? 0.6 : 0.42), p.w * 0.45, 0.6), t = Math.min(0.05, p.h * 0.07);
    if (wide) { const s = left ? -1 : 1; arrow(o, m, s * (p.w / 2 - a * 0.75), 0, left ? 180 : 0, a, a * 0.17, Z[3]); for (const y of p.h > 0.4 ? [0.14, -0.14] : [0]) bar(o, m, -s * a * 0.55, y * p.h, (p.w - a) * (y < 0 ? 0.5 : 0.66), t, Z[3]); }
    else { bar(o, m, 0, p.h * 0.27, p.w * 0.66, t, Z[3]); bar(o, m, 0, p.h * 0.1, p.w * 0.46, t, Z[3]); arrow(o, m, 0, -p.h * 0.22, left ? 180 : rand('up') < 0.5 ? 0 : 90, a, a * 0.17, Z[3]); }
  },
  bus(o, p) {
    const out = rounded(rect(p.w, p.h), 0.045, 3), i = inset(out, 0.008), y1 = p.h * 0.25, y0 = -p.h * 0.34, W = i.reduce((a, q) => Math.max(a, q[0]), 0);
    plateSheet(o, 'sign_white', out);
    fill(o, 'sign_yellow', [[W, y1], ...i.filter((q) => q[1] > y1), [-W, y1]], Z[1]);
    const low = i.filter((q) => q[1] < y0); // the outline starts at its lower right corner
    fill(o, 'sign_yellow', [[-W, y0], ...low.filter((q) => q[0] < 0), ...low.filter((q) => q[0] > 0), [W, y0]], Z[1]);
    bar(o, 'sign_red', 0, y0 + p.h * 0.045, 2 * W, p.h * 0.03, Z[1]);
  },
};
export function build(S, out) { eachPlate(S, out, id, FACES); }

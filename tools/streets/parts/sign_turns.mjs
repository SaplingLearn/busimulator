// Close-up faces of the recorded signs about turning: no turn, lane arrow, no turn on red, turning cars yield.
// Which way a turn goes is not in the records: it is picked by place.
import { eachPlate, bordered, fill, stroke, arc, bar, disc, hoop, arrow, Z } from './sign_stop.mjs';
import { rect } from '../kit.mjs';
import { walker } from './sign_warning.mjs';

export const id = 'sign_turns';
export const order = 63;
export const budget = 1500;

/** An arrow that comes up from below and turns off, k high, middle at (cx, cy); dir -1 left, 1 right. */
function turnArrow(o, cx, cy, k, dir, z) {
  const at = (x, y) => [cx - dir * x * k, cy + y * k], t = 0.15, m = 'sign_black';
  stroke(o, m, [[0.2, -0.5], [0.2, 0.02], ...arc(-0.03, 0.02, 0.23, 0.23, 22.5, 90, 3), [-0.1, 0.25]].map(([x, y]) => at(x, y)), t * k, z);
  fill(o, m, [at(-0.1, 0.48), at(-0.42, 0.25), at(-0.1, 0.02)], z);
}
/** ... and one that turns right round (to the left). */
function uArrow(o, k, z) {
  const m = 'sign_black', at = ([x, y]) => [x * k, y * k];
  stroke(o, m, [[0.25, -0.46], ...arc(0.03, 0.2, 0.22, 0.22, 0, 180, 6), [-0.19, -0.02]].map(at), 0.15 * k, z);
  fill(o, m, [[-0.42, -0.02], [-0.19, -0.36], [0.04, -0.02]].map(at), z);
}
const FACES = {
  'no-turn'(o, p, rand) {
    const R = Math.min(p.w, p.h) / 2, r1 = R * 0.86, r0 = R * 0.7, c = Math.SQRT1_2, t = (r1 - r0) / 2, L = r0 * 0.985;
    bordered(o, p.w, p.h, 'sign_white', 'sign_black');
    if (rand('way') < 0.3) uArrow(o, R * 1.05, Z[3]); else turnArrow(o, 0, 0, R * 1.05, -1, Z[3]);
    hoop(o, 'sign_red', 0, 0, r0, r1, 24, Z[4]);
    fill(o, 'sign_red', [[-L * c - t * c, L * c - t * c], [L * c - t * c, -L * c - t * c], [L * c + t * c, -L * c + t * c], [-L * c + t * c, L * c + t * c]], Z[4]); // from upper left
  },
  'lane-arrow'(o, p, rand) {
    bordered(o, p.w, p.h, 'sign_white', 'sign_black');
    const lanes = p.w / p.h > 1.5 && p.w > 1 ? 3 : p.w / p.h > 1.5 ? 2 : 1, pitch = (p.w * 0.88) / lanes, way = rand('way');
    const word = lanes === 1, k = Math.min(pitch * 0.9, p.h * (word ? 0.6 : 0.68)), y = word ? p.h * 0.1 : 0;
    for (let i = 0; i < lanes; i++) {
      const x = (i - (lanes - 1) / 2) * pitch;
      if (lanes > 1 ? i > 0 : way > 0.75) arrow(o, 'sign_black', x, y, 90, k, k * 0.15, Z[3], k * 0.46); else turnArrow(o, x - (lanes > 1 || way < 0.55 ? -1 : 1) * k * 0.09, y, k, lanes > 1 || way < 0.55 ? -1 : 1, Z[3]);
      if (i) bar(o, 'sign_black', x - pitch / 2, 0, 0.012, p.h * 0.7, Z[3]);
    }
    if (word) bar(o, 'sign_black', 0, -p.h * 0.345, p.w * 0.5, p.h * 0.06, Z[3]);
  },
  'no-turn-on-red'(o, p) {
    bordered(o, p.w, p.h, 'sign_white', 'sign_black');
    bar(o, 'sign_black', 0, p.h * 0.31, p.w * 0.62, p.h * 0.06, Z[3]);
    bar(o, 'sign_black', 0, p.h * 0.16, p.w * 0.4, p.h * 0.06, Z[3]);
    disc(o, 'sign_red', 0, -p.h * 0.15, Math.min(p.w, p.h) * 0.2, 20, Z[3]);
  },
  'turn-yield'(o, p, rand) {
    const e = bordered(o, p.w, p.h, 'sign_white', 'sign_black', { inner: null }), W = p.w - 2 * e, H = p.h / 2 - e, r = 0.0186, dir = rand('way') < 0.6 ? -1 : 1;
    // the field inside the border: yellow above, white below, side by side at one depth
    const field = rect(W, 2 * H, r), top = field.filter((q) => q[1] > 0), low = field.filter((q) => q[1] < 0);
    fill(o, 'sign_yellow', [[W / 2, 0], ...top, [-W / 2, 0]], Z[2]);
    fill(o, 'sign_white', [[-W / 2, 0], ...low.filter((q) => q[0] < 0), ...low.filter((q) => q[0] > 0), [W / 2, 0]], Z[2]);
    turnArrow(o, -dir * H * 0.08, H * 0.5, H * 0.84, dir, Z[3]);
    const s = H * 0.3, x = -W * 0.21, y = -H * 0.5;
    fill(o, 'sign_red', [[x - s, y + s * 0.87], [x, y - s * 0.87], [x + s, y + s * 0.87]], Z[3]);
    fill(o, 'sign_white', [[x - s * 0.5, y + s * 0.58], [x, y - s * 0.29], [x + s * 0.5, y + s * 0.58]], Z[4]);
    walker(o, W * 0.2, -H * 0.5, H * 0.8, Z[3]);
  },
};
export function build(S, out) { eachPlate(S, out, id, FACES); }

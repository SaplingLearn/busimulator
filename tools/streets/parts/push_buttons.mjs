// Push buttons for walkers, close up: a round-cornered case with a bezel and a metal button over the far
// shape (src/signal-hardware.js, which stays drawn 3 to 6 mm inside), the straps that hold it, the blank
// white plate above it (a plain arrow along the crossing), on some posts a blank yellow plate.
// Places and sizes: src/signal-shapes.js; docs/streets/poles_signs.md 1.2.
import { lathe, sheet, rect, inset, bar } from '../kit.mjs';
import { signalLayout, BUTTON, MAST, POST } from '../../../src/signal-shapes.js';

export const id = 'push_buttons';
export const order = 71;
export const budget = 2400;
export const materials = {};
export function claim() {} // it only adds to posts that already stand there

const BLACK = 'signal_black', SPIN = Math.PI / 8, FRONT = BUTTON.d + 0.005;
const PLATE = 1.185, YELLOW = 1.565;  // the lower edges of the plates

/** A thin blank plate, back on z = 0: dark edge, coloured field, bare back. */
function blank(o, mat, w, h, r, line) {
  const p = rect(w, h, r, 1);
  o.poly('aluminium', [...p].reverse().map(([x, y]) => [x, y, 0]));
  o.poly(BLACK, p.map(([x, y]) => [x, y, 0.001]));
  o.poly(mat, inset(p, line).map(([x, y]) => [x, y, 0.003]));
}
function button(o, r, tall, off) {
  o.put([0, BUTTON.y, r], null, () => {
    sheet(o, BLACK, rect(BUTTON.w + 0.01, BUTTON.h + 0.01, 0.009, 1), FRONT + 0.014, { bevel: 0.0045, at: [0, 0, -0.014] });
    o.put([0, 0, FRONT], [Math.PI / 2, 0, 0], () => lathe(o, 'stainless', [[0.038, 0], [0.033, 0.005, 'gap_dark'], [0.026, 0.0125, 'stainless']], { n: 8, spin: SPIN }));
  });
  const h = tall ? 0.3 : 0.15;
  o.put([0, PLATE + h / 2, r + off], null, () => {
    blank(o, 'white_paint', 0.15, h, 0.014, 0.008);
    // the arrow points over the crossing, which is always on the left of who looks at the plate
    const y = -h / 2 + 0.05, z = 0.005;
    o.quad(BLACK, [-0.012, y - 0.008, z], [0.048, y - 0.008, z], [0.048, y + 0.008, z], [-0.012, y + 0.008, z]);
    o.tri(BLACK, [-0.05, y, z], [-0.012, y - 0.026, z], [-0.012, y + 0.026, z]);
    if (off > 0.02) bar(o, 'stainless', [0, -h / 2 + 0.075, -0.02], [0, -h / 2 + 0.075, 0], 0.03, 0.018, { ends: false });
  });
}

export function build(S, out) {
  const { posts, buttons, peds, heads } = signalLayout(S.signals), on = new Map();
  for (const b of buttons) { const k = `${b.x},${b.z}`; if (!on.has(k)) on.set(k, []); on.get(k).push(b); }
  for (const list of on.values()) {
    const { x, z, r } = list[0], mast = r > POST.r, off = list.length > 1 ? 0.024 : 0.01;
    for (const b of list) out.stand(x, z, b.h + Math.PI, (o) => button(o, r, S.rand(id, x, z, 'tall') < 0.12, off));
    const low = (l) => l.some((q) => Math.hypot(q.x - x, q.z - z) < 0.5 && q.y < 2.55), yellow = !mast && !low(peds) && !low(heads) && S.rand(id, x, z, 'yellow') < 0.3;
    if (yellow) out.stand(x, z, list[0].h + Math.PI, (o) => o.put([0, YELLOW + 0.175, r + 0.01], null, () => blank(o, 'signal_yellow', 0.25, 0.35, 0.02, 0.006)));
    // straps on the post's own eight faces, once for all that hangs there
    out.stand(x, z, 0, (o) => {
      for (const y of [BUTTON.y + 0.03, PLATE + 0.065, ...(yellow ? [YELLOW + 0.17] : [])]) {
        const R = (mast ? MAST.r0 + ((MAST.r1 - MAST.r0) * y) / MAST.height : r) * 1.025 + 0.003;
        lathe(o, 'stainless', [[R, y], [R, y + 0.019]], { n: 8, spin: SPIN, cap: false });
      }
    });
  }
}

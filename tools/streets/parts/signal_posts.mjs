// Close up, what the far shape of a steel signal post (src/signal-hardware.js) lacks: sunk panels and a
// small door on its tapered base, the rim of the eight-sided collar with four cap nuts, bands, a cap where
// no signal head stands on top. Places and sizes: src/signal-shapes.js; docs/streets/poles_signs.md 1.2.
// Everything lies 3 to 6 mm outside the far shape, which stays drawn. The foot (pad, grout) is not here.
import { lathe } from '../kit.mjs';
import { signalLayout, POST } from '../../../src/signal-shapes.js';

export const id = 'signal_posts';
export const order = 70;
export const budget = 2400;
export const materials = {};
export function claim() {} // it only adds to posts that already stand there

const BLACK = 'signal_black', RUBBED = 'black_paint'; // (edges and slopes, where paint wears lighter: black on black shows no shape)
const SKIN = 0.006;                                       // the frames in front of the base's own faces
const Y1 = POST.baseY, TOP = Y1 + SKIN;                   // the base's top, and the plate on it
const half = (y) => (POST.base + ((POST.baseTop - POST.base) * y) / Y1) / 2;
const LEAN = Math.atan2(half(0) - half(Y1), Y1), OUT = SKIN / Math.cos(LEAN);
const ROUND = 1.025, SPIN = Math.PI / 8;                  // the game's round things: eight corners at 1.025 r, turned like this

/** One face of the base, looking to +z: p(x, y, k) with x from -1 to 1 across the face, k: 1 the frame, 0 the sunk panel. */
function side(o, door) {
  const p = (x, y, k) => [x, y, half(y) + OUT * k + (k ? 0 : 0.0005)];
  const e = (y) => half(y) + OUT, lo = 0.085, hi = 0.485, rail = 0.036, s = 0.014; // (s: how wide the slope into the panel is)
  const q = [[-e(0), 0], [e(0), 0], [e(TOP), TOP], [-e(TOP), TOP]];
  const a = [[-e(lo) + rail, lo], [e(lo) - rail, lo], [e(hi) - rail, hi], [-e(hi) + rail, hi]];
  const b = [[a[0][0] + s, lo + s], [a[1][0] - s, lo + s], [a[2][0] - s, hi - s], [a[3][0] + s, hi - s]];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    o.quad(BLACK, p(...q[i], 1), p(...q[j], 1), p(...a[j], 1), p(...a[i], 1));
    if (i !== 2) o.quad(RUBBED, p(...a[i], 1), p(...a[j], 1), p(...b[j], 0), p(...b[i], 0)); // (the upper one looks down: never seen)
  }
  if (!door) return;
  // a loose leaf in the panel, held by a screw above and below
  const c = [[-0.058, 0.15], [0.058, 0.15], [0.05, 0.42], [-0.05, 0.42]], n = 0.007;
  const d = c.map(([x, y]) => [x - Math.sign(x) * n, y + (y < 0.3 ? n : -n)]);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; o.quad(RUBBED, p(...c[i], 0), p(...c[j], 0), p(...d[j], 0.9), p(...d[i], 0.9)); }
  o.quad(BLACK, ...d.map((v) => p(...v, 0.9)));
  for (const y of [0.175, 0.395]) o.poly('stainless', Array.from({ length: 6 }, (_, i) => { const t = (i / 6) * Math.PI * 2; return p(Math.cos(t) * 0.008, y + Math.sin(t) * 0.008, 1.3); }));
}
/** Paint knocked off a corner of the base: bare metal on both sides of the edge. */
function chip(o, y, h, w) {
  const e = (v) => half(v) + OUT + 0.0015, m = y + h * 0.4;
  o.tri('galvanised', [e(y) - 0, y, e(y)], [e(y + h), y + h, e(y + h)], [e(m) - w, m, e(m)]);
  o.tri('galvanised', [e(y), y, e(y)], [e(m), m, e(m) - w * 0.7], [e(y + h), y + h, e(y + h)]);
}

export function build(S, out) {
  for (const p of signalLayout(S.signals).posts) {
    const chance = S.rand(id, p.x, p.z, 'version');
    out.stand(p.x, p.z, p.h + Math.PI, (o) => {
      for (let k = 0; k < 4; k++) o.put([0, 0, 0], [0, (k * Math.PI) / 2, 0], () => side(o, k === 0));
      const e = half(TOP) + OUT, c = 0.094;
      o.quad(BLACK, [-e, TOP, e], [e, TOP, e], [e, TOP, -e], [-e, TOP, -e]);
      for (const [x, z] of [[c, c], [c, -c], [-c, -c], [-c, c]]) lathe(o, 'cast_iron_worn', [[0.016, 0], [0.01, 0.018]], { n: 5, at: [x, TOP, z] });
      o.put([0, 0, 0], [0, (Math.floor(chance * 4) * Math.PI) / 2, 0], () => { chip(o, 0.055, 0.05, 0.016); chip(o, 0.36, 0.03, 0.009); });
    });
    // the round pieces lie on the post's own eight faces, which are not turned with the base
    out.stand(p.x, p.z, 0, (o) => {
      lathe(o, RUBBED, [[0.117, TOP], [0.1, TOP + 0.018]], { n: 8, spin: SPIN, cap: false });
      const r = POST.r * ROUND, band = (y) => lathe(o, 'stainless', [[r + 0.003, y], [r + 0.003, y + 0.019]], { n: 8, spin: SPIN, cap: false });
      if (p.kind === 'signal') band(chance < 0.5 ? 2.18 : 2.02);
      else lathe(o, BLACK, [[r + 0.006, p.height - 0.035], [r + 0.006, p.height + 0.004], [0, p.height + 0.03]], { n: 8, spin: SPIN });
    });
  }
}

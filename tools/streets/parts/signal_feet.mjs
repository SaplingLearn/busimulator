// What the traffic signals stand on: a concrete pad and a line of mortar under the tapered base of a post, and the
// footing, square flange, anchor bolts and stiffeners of a mast. The posts and masts are the game's own
// (src/signal-hardware.js); the dress of the post's base is signal_posts.mjs, the mast's door mast_arms.mjs.
// Places, turns and sizes come from src/signal-shapes.js, so a pole that moves takes its foot along.
// Looks: docs/streets/poles_signs.md 1.2 (pad 0.51 m: READ). Flange, nuts, stiffeners, footing: ESTIMATE, common ones.
import { signalLayout, MAST, POST } from '../../../src/signal-shapes.js';
import { box, lathe } from '../kit.mjs';

export const id = 'signal_feet';
export const order = 60;
export const budget = 700;
export const materials = {
  signal_feet_dirt: { color: 0x77726a, kind: 'concrete', vary: 0.12 },  // where water and grit gather
  signal_feet_stain: { color: 0x8f7a68, kind: 'concrete', vary: 0.1 },  // rust run down on the concrete
};

const PAD = { w: 0.51, h: 0.025 }, FOOT = { r: 0.4, h: MAST.footingY + 0.012 };
const FLANGE = { a: 0.262, t: 0.03 }, NUT = { at: 0.208, r: 0.021 };   // the flange covers the round plate the game draws, up to 0.11 m
const TOP = MAST.footingY + 0.05 + 0.006;                              // the flange's upper face
const LEVEL = ['sidewalk', 'plaza', 'path', 'base', 'grass', 'parking', 'pitch', 'wood'], SPIN = Math.PI / 8, TAU = Math.PI * 2;

export function claim() {} // it only adds to posts that already stand there

/** Does a round thing of radius r stand wholly on level ground behind the kerb? */
const level = (S, x, z, r) => { for (let i = 0; i < 8; i++) if (!LEVEL.includes(S.surface(x + r * Math.cos((i / 8) * TAU), z + r * Math.sin((i / 8) * TAU)))) return false; return !(S.nearestKerb(x, z, 2)?.d < r + 0.02) && !S.slope(x, z); };

/** A nut on its anchor bolt, the thread standing out [22]. */
function nut(o, mat, r, at, spin) { lathe(o, mat, [[r * 1.12, 0], [r, r * 1.2]], { n: 6, at, spin }); lathe(o, 'galvanised', [[r * 0.5, r * 1.2], [r * 0.45, r * 2.1]], { n: 4, at }); }

function mast(o, m, footing, R) {
  const metal = m.black ? 'signal_black' : 'galvanised', { a, t } = FLANGE;
  if (footing) { // round concrete, cast in a tube: its edge worn, a stain below one bolt
    lathe(o, 'concrete', [[FOOT.r + 0.004, 0], [FOOT.r, FOOT.h - 0.014], [FOOT.r - 0.014, FOOT.h]], { n: 16 });
    const b = Math.PI / 4 + Math.floor(R('stain') * 4) * Math.PI / 2, y = FOOT.h + 0.0015, q = (r, c) => [Math.sin(b + c) * r, y, Math.cos(b + c) * r];
    o.poly('signal_feet_stain', [q(0.28, -0.13), q(0.385, -0.1), q(0.386, 0.03), q(0.28, 0.11)]);
  }
  const y0 = TOP - t;
    if (footing) lathe(o, 'grout', [[(a + 0.022) * Math.SQRT2, FOOT.h], [(a - 0.002) * Math.SQRT2, y0]], { n: 4, spin: Math.PI / 4, cap: false });
    else box(o, 'grout', 2 * a + 0.03, y0, 2 * a + 0.03, { bevel: 0, open: '-y +y' });
    box(o, metal, 2 * a, t, 2 * a, { bevel: 0.004, at: [0, y0, 0] });
    for (let i = 0; i < 4; i++) nut(o, R(`n${i}`) < 0.18 ? 'rust' : 'cast_iron_worn', NUT.r, [(i % 2 ? 1 : -1) * NUT.at, TOP, (i < 2 ? 1 : -1) * NUT.at], R(`s${i}`) * 6);
}
/** On the pole's own flats, which lie with the axes of the map: the weld, and four stiffeners [48]. */
function pole(o, metal) {
  const r = MAST.r0 * 1.025, f = r * Math.cos(SPIN);
  lathe(o, metal, [[r + 0.02, TOP], [r + 0.003, TOP + 0.02]], { n: 8, spin: SPIN, cap: false });
  for (let k = 0; k < 4; k++) o.put([0, 0, 0], [0, (k * Math.PI) / 2, 0], () => {
    const w = 0.006, z0 = f - 0.004, z1 = FLANGE.a - 0.03, h = TOP + 0.16, P = [[TOP, z1], [TOP + 0.03, z1], [h, z0], [TOP, z0]];
    for (const s of [-1, 1]) { const q = P.map(([y, z]) => [s * w, y, z]); o.quad(metal, ...(s < 0 ? q : q.reverse())); }
    o.quad(metal, [-w, P[1][0], P[1][1]], [w, P[1][0], P[1][1]], [w, h, z0], [-w, h, z0]);
    o.quad(metal, [-w, TOP, z1], [w, TOP, z1], [w, P[1][0], z1], [-w, P[1][0], z1]);
  });
}

function post(o, pad, R) {
  const b = POST.base / 2;
  const e = pad ? PAD.h : 0;
  if (pad) {
    box(o, 'concrete', PAD.w, PAD.h, PAD.w, { bevel: 0.007 });
    // one corner broken off and mended, on one in three
    if (R('corner') < 0.34) o.put([0, 0, 0], [0, Math.floor(R('which') * 4) * Math.PI / 2, 0], () => { const c = PAD.w / 2 - 0.006, y = PAD.h + 0.0015, d = 0.07 + 0.05 * R('size'); o.poly('grout', [[c, y, c], [c, y, c - d], [c - d * 0.45, y, c - d * 0.55], [c - d * 1.1, y, c]]); });
  }
  // mortar pressed out under the iron, not the same all round, dirt in the angle
  const n = 8, P = [], Q = [], w = 0.018 + 0.012 * R('w');
  for (let i = 0; i < n; i++) { const [sx, sz] = [[1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]][i], g = w * (0.7 + 0.6 * R(`m${i}`)); P.push([sx * (b + g), e, sz * (b + g)]); Q.push([sx * (b + 0.004), e + 0.016, sz * (b + 0.004)]); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; o.quad(i % 3 === 1 ? 'signal_feet_dirt' : 'grout', P[i], P[j], Q[j], Q[i]); }
}

export function build(S, out) {
  const { masts, posts } = signalLayout(S.signals);
  for (const m of masts) {
    const R = (w) => S.rand(id, m.x, m.z, w), footing = level(S, m.x, m.z, FOOT.r);
    out.stand(m.x, m.z, 0, (o) => { mast(o, m, footing, R); pole(o, m.black ? 'signal_black' : 'galvanised'); }); // square with the pole's own flats
  }
  for (const p of posts) { const v = Math.floor(S.rand(id, p.x, p.z, 'v') * 9), R = (w) => S.rand(id, v, w); out.stand(p.x, p.z, p.h + Math.PI, (o) => post(o, level(S, p.x, p.z, 0.33), R)); }
}

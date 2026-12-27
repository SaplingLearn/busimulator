// What is at the foot of every street lamp, to knee height: the bed it stands on, the base plate and its
// bolts, the seam and screws of the black two-piece wrap, the hand-hole door on the sidewalk side, and the
// wear: paint chips at shoe height, rust low down. The game draws the post; flutes and mouldings are other parts.
// Sizes: docs/streets/poles_signs.md 1.1 and 2; what is not there (doors, wear, plates of the steel posts) is an estimate.
import { box, lathe, circle, sheet, rect } from '../kit.mjs';

export const id = 'lamp_feet';
export const order = 60;
export const budget = 1600;
export const materials = {};

export function claim() {} // it only adds to posts that already stand there

const VERSIONS = 6, TAU = Math.PI * 2, OFF = 0.005; // m: how far what lies on the post stands off it
const hex = (r) => Array.from({ length: 6 }, (_, i) => [r * Math.cos((i / 6) * TAU), r * Math.sin((i / 6) * TAU), 0]);
/** The avenue's foot wears the twelve-sided casting of lamp_avenue.mjs: how far that stands off the post, [y, m].
 *  The other posts are as the game draws them, eight-sided or six. */
const CASTING = [[0, 0.004], [0.31, 0.004], [0.37, 0.011], [0.51, 0.004], [0.535, 0.025], [0.655, 0.005], [0.675, 0.02], [0.722, 0.014]];
const RIBS = { avenue: 0.007, acorn: 0.015 }; // m: how far the ribs of a fluted post stand out
const sidesOf = (lamp) => (lamp.look === 'avenue' ? 12 : Math.min(8, lamp.spec.sides));
/** distance of the middle of a side from the post's centre at height y */
function flat(lamp, S, y) {
  const r = S.lampRadius(lamp, y); if (lamp.look !== 'avenue') return r * Math.cos(Math.PI / sidesOf(lamp));
  let k = 1; while (k < CASTING.length - 1 && CASTING[k][0] < y) k++;
  const [a, b] = [CASTING[k - 1], CASTING[k]]; return r + a[1] + (b[1] - a[1]) * Math.min(1, (y - a[0]) / (b[0] - a[0]));
}
/** draw on the post at turn a (0: the sidewalk side) and height y, +z square to its surface, `off` in front of it */
function on(o, S, lamp, a, y, off, fn) {
  const r = flat(lamp, S, y), s = (flat(lamp, S, y + 0.015) - flat(lamp, S, y - 0.015)) / 0.03;
  o.put([Math.sin(a) * r, y, Math.cos(a) * r], [0, a, 0], () => o.put([0, 0, 0], [Math.atan(s), 0, 0], () => o.put([0, 0, off], null, () => fn(o))));
}
/** a ragged patch about w x h [4]; R: chance */
function patch(o, mat, w, h, R) {
  const p = [0, 1, 2, 3, 4].map((i) => { const a = ((i + 0.5 * R()) / 5) * TAU, k = 0.7 + 0.3 * R(); return [Math.cos(a) * w * 0.5 * k, Math.sin(a) * h * 0.5 * k, 0]; });
  o.poly(mat, p);
}
/** a bed of grout or patching round the foot, half `a` wide, one corner broken away [22] */
function bed(o, mat, a, y, h, R) {
  const broken = Math.floor(R() * 4), at = (i, half) => { const c = Math.floor(i / 2), cut = (c === broken ? 0.55 : 0.2) * half, [sx, sz] = [[1, 1], [1, -1], [-1, -1], [-1, 1]][c], first = (i % 2 === 0) === (sx * sz > 0); return first ? [sx * (half - cut), sz * half] : [sx * half, sz * (half - cut)]; };
  const out = [], top = [];
  for (let i = 0; i < 8; i++) { const [x, z] = at(i, a), k = 1.03 + 0.09 * R(); top.push([x, y + h, z]); out.push([x * k, y + 0.003, z * k]); }
  for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; o.quad(mat, out[i], out[j], top[j], top[i]); }
  o.poly(mat, top);
}
/** a nut on its anchor bolt [sides 4: 10, 6: 16] */
const nut = (o, r, n, mat, spin) => lathe(o, mat, [[r * 1.05, 0], [r, r * 1.3]], { n, spin });
/** the door: dark joint, leaf, two screws; frame: a block let into a round or narrow post first [20 to 30] */
function hatch(o, S, lamp, y, w, h, mat, frame) {
  on(o, S, lamp, 0, y, frame ? OFF + 0.006 : 0.005, () => {
    if (frame) box(o, lamp.spec.material, w + 0.026, h + 0.026, 0.05, { bevel: 0, open: '-z', at: [0, -h / 2 - 0.013, -0.029] });
    o.quad('gap_dark', [-w / 2 - 0.004, -h / 2 - 0.004, 0], [w / 2 + 0.004, -h / 2 - 0.004, 0], [w / 2 + 0.004, h / 2 + 0.004, 0], [-w / 2 - 0.004, h / 2 + 0.004, 0]);
    box(o, mat, w, h, 0.006, { bevel: 0, open: '-z', at: [0, -h / 2, 0.003] });
    for (const s of [-1, 1]) o.put([0, s * (h / 2 - 0.02), 0.01], null, () => o.poly('stainless', hex(0.007)));
  });
}

/** Black cast wraps of the avenue and the platforms. */
function wrap(o, S, lamp, g, R) {
  bed(o, 'grout', 0.245, g, 0.02, R);
  box(o, 'lamp_black', 0.44, 0.025, 0.44, { bevel: 0.004, at: [0, g + 0.02, 0] });
  const gone = Math.floor(R() * 8); // on one post in two one bolt has rusted
  for (let i = 0; i < 4; i++) { const sx = i % 2 ? 1 : -1, sz = i < 2 ? 1 : -1; o.put([sx * 0.188, g + 0.045, sz * 0.188], null, () => nut(o, 0.015, 6, i === gone ? 'rust' : 'cast_iron_worn', R() * 6)); }
  // the seam runs up both sides, across the arm
  const Y = [g + 0.047, ...(lamp.look === 'avenue' ? CASTING : lamp.spec.post).map((p) => p[lamp.look === 'avenue' ? 0 : 1]).filter((y) => y > g + 0.06 && y < 0.735)];
  for (const s of [-1, 1]) {
    for (let i = 0; i + 1 < Y.length; i++) { const [a, b] = [Y[i], Y[i + 1]].map((y) => s * (flat(lamp, S, y) + OFF)), w = 0.0035 * s; o.quad('gap_dark', [a, Y[i], w], [a, Y[i], -w], [b, Y[i + 1], -w], [b, Y[i + 1], w]); }
    for (const y of [0.22, 0.6]) on(o, S, lamp, s * Math.PI / 2, y, OFF, () => o.put([-s * 0.022, 0, 0], null, () => o.poly('cast_iron_worn', hex(0.008))));
  }
  hatch(o, S, lamp, 0.22, 0.125, 0.155, 'black_paint', true);
  // shoes and bags: chips to the grey undercoat, most at the widest place; rust where the wrap meets the plate
  const n = sidesOf(lamp), side = (k) => ((k % n) / n) * TAU, quarter = n / 4, most = n === 12 ? 0.05 : 0.08;
  const spot = (y, m, w, h) => { let k = 1 + Math.floor(R() * (n - 1)), x = (R() - 0.5) * most; if (k % quarter === 0) x = Math.sign(x) * (0.025 + w / 2); on(o, S, lamp, side(k), y, OFF, () => o.put([x, 0, 0], null, () => patch(o, m, w, h, R))); }; // not on the seam
  for (let i = 0; i < 12; i++) spot(i < 9 ? 0.14 + R() * 0.12 : 0.36 + R() * 0.1, i % 3 ? 'cast_iron_worn' : 'rust', 0.03 + R() * 0.03, 0.016 + R() * 0.036);
  for (let i = 0; i < 4; i++) spot(Math.max(0.14, g + 0.062), 'rust', 0.05 + R() * 0.03, 0.028);
}
/** Steel posts: a square plate on grout, four big nuts, a door. */
function steel(o, S, lamp, g, R) {
  const wide = lamp.look === 'octagon' || lamp.look === 'river', half = wide ? 0.285 : 0.2, k = half - (wide ? 0.045 : 0.05);
  const green = lamp.look === 'river', m = green ? 'green_paint' : 'lamp_steel';
  bed(o, 'grout', half + 0.03, g, 0.03, R);
  box(o, green ? m : 'galvanised', half * 2, 0.025, half * 2, { bevel: 0.004, at: [0, g + 0.03, 0] });
  for (let i = 0; i < 4; i++) o.put([(i % 2 ? 1 : -1) * k, g + 0.055, (i < 2 ? 1 : -1) * k], null, () => { nut(o, 0.022, 6, R() < 0.35 ? 'rust' : 'cast_iron_worn', R() * 6); lathe(o, 'galvanised', [[0.012, 0.028], [0.011, 0.05]], { n: 4 }); });
  if (wide) hatch(o, S, lamp, 0.3, 0.11, 0.2, m, false); else hatch(o, S, lamp, 0.5, 0.085, 0.18, m, true);
  const side = (i) => (i / 8) * TAU;
  for (let i = 0; i < 5; i++) on(o, S, lamp, side(1 + Math.floor(R() * 7)), g + 0.08 + R() * 0.02, 0.005, () => patch(o, 'rust', wide ? 0.12 : 0.07, 0.04 + R() * 0.03, R));
  for (let i = 0; i < 4; i++) on(o, S, lamp, side(1 + Math.floor(R() * 7)), 0.24 + i * 0.09 + R() * 0.03, 0.005, () => patch(o, i % 2 ? 'rust' : 'grey_paint', 0.03 + R() * 0.025, 0.03 + R() * 0.05, R));
}
/** Concrete posts go into the ground: patching round them, broken edges, damp. Their small zinc door sits higher up, in lamp_concrete.mjs. */
function stone(o, S, lamp, g, R) {
  bed(o, R() < 0.5 ? 'asphalt_patch' : 'grout', 0.17 + R() * 0.04, g, 0.012, R);
  lathe(o, 'gap_dark', [[0.105, g + 0.016], [0.08, g + 0.016]], { n: 6, spin: Math.PI / 2, cap: false }); // the joint has opened
  for (let i = 0; i < 5; i++) { // edges: the pale inside shows
    const a = ((Math.floor(R() * 6) + 0.5) / 6) * TAU, y = 0.14 + i * 0.115 + R() * 0.06, r = S.lampRadius(lamp, y) + 0.004;
    const h = 0.025 + R() * 0.045, w = 0.012 + R() * 0.012, m = R() < 0.6 ? 'grout' : 'granite_dark';
    o.put([Math.sin(a) * r, y, Math.cos(a) * r], [0, a, 0], () => { for (const s of [-1, 1]) { const q = [[0, -h, 0], [s * w, -h * 0.3, -w * 0.577], [s * w * 0.8, h * 0.5, -w * 0.46], [0, h, 0]]; if (s < 0) q.reverse(); o.quad(m, ...q); } });
  }
  for (let i = 0; i < 6; i++) on(o, S, lamp, (i / 6) * TAU, g + 0.035, 0.005, () => { const w = S.lampRadius(lamp, 0.1) / 2, a = 0.03 + R() * 0.05, b = 0.03 + R() * 0.05; o.quad('granite_dark', [-w, -0.03, 0], [w, -0.03, 0], [w, a - 0.02, 0], [-w, b - 0.02, 0]); }); // damp and dirt from the ground
}
/** Timber poles: the wire that goes to earth under its zinc guard, staples, cracks. */
function pole(o, S, lamp, g, R) {
  bed(o, 'asphalt_patch', 0.22, g, 0.012, R);
  on(o, S, lamp, 0, 0.42, 0.004, () => box(o, 'galvanised', 0.035, 0.64, 0.02, { bevel: 0.004, open: '-y -z', at: [0, -0.32, 0.008] }));
  for (const y of [0.25, 0.65]) on(o, S, lamp, 0, y, 0.024, () => box(o, 'stainless', 0.075, 0.018, 0.006, { bevel: 0, open: '-z', at: [0, 0, 0] }));
  for (let i = 0; i < 6; i++) on(o, S, lamp, ((1 + i) / 8) * TAU, 0.3 + R() * 0.25, 0.005, () => { const h = 0.12 + R() * 0.12, x = (R() - 0.5) * 0.05; o.quad('timber_dark', [x - 0.004, -h, 0], [x + 0.001, -h * 1.2, 0], [x + 0.005, h, 0], [x, h * 1.1, 0]); });
}
/** The short posts of the paths. */
function path(o, S, lamp, g, R) {
  bed(o, 'grout', 0.155, g, 0.014, R);
  box(o, 'lamp_black', 0.29, 0.014, 0.29, { bevel: 0, at: [0, g + 0.014, 0] });
  for (let i = 0; i < 4; i++) o.put([(i % 2 ? 1 : -1) * 0.122, g + 0.028, (i < 2 ? 1 : -1) * 0.122], null, () => o.put([0, 0, 0], [0, R() * 3, 0], () => nut(o, 0.011, 4, R() < 0.3 ? 'rust' : 'cast_iron_worn', 0)));
  on(o, S, lamp, 0, 0.24, 0.005, () => { const q = (m, w, h, z) => o.quad(m, [-w, -h, z], [w, -h, z], [w, h, z], [-w, h, z]); q('cast_iron_worn', 0.035, 0.075, 0); q('black_paint', 0.031, 0.071, 0.004); });
  for (let i = 0; i < 3; i++) on(o, S, lamp, ((1 + Math.floor(R() * 7)) / 8) * TAU, i ? 0.17 + R() * 0.18 : g + 0.05, 0.005, () => patch(o, i === 1 ? 'cast_iron_worn' : 'rust', 0.03 + R() * 0.03, 0.02 + R() * 0.02, R));
}
/** Wound round the shaft at height y: a steel band all round, or a torn strip of old tape on `some` of its 12 sides [4 a side]. */
function wound(o, mat, r, y, h, t, from = 0, some = 12) {
  const a = circle((r + t) / Math.cos(Math.PI / 12), 12), b = circle(r * 0.86, 12), torn = some < 12;
  for (let i = 0; i < some; i++) {
    const j = (from + i) % 12, k = (j + 1) % 12, y0 = y - h / 2 + (torn ? 0.004 * i : 0), y1 = y0 + h, cut = torn && i === some - 1 ? h * 0.45 : 0;
    o.quad(mat, [a[j][0], y0, a[j][1]], [a[k][0], y0 + cut, a[k][1]], [a[k][0], y1, a[k][1]], [a[j][0], y1, a[j][1]]);
    o.quad(mat, [a[j][0], y1, a[j][1]], [a[k][0], y1, a[k][1]], [b[k][0], y1, b[k][1]], [b[j][0], y1, b[j][1]]);
  }
}
/** What years leave on a post at eye and hand height: tape, the band of a sign that is gone, a small blank tag. By version, so half the posts have none. */
function left(o, S, lamp, v, R) {
  const y = 1.25 + 0.45 * R(), r = S.lampRadius(lamp, y) + (RIBS[lamp.look] ?? 0);
  if (v === 0) wound(o, R() < 0.5 ? 'grey_paint' : 'paper', r, y, 0.045, 0.002, Math.floor(R() * 12), 5 + Math.floor(R() * 3));
  if (v === 2) wound(o, 'stainless', r, y + 0.5, 0.019, 0.002);
  if (v === 4) on(o, S, lamp, Math.PI / 2, y + 0.15, 0.004, () => sheet(o, 'aluminium', rect(0.055, 0.085), 0.003, { at: [0, 0, RIBS[lamp.look] ?? 0] }));
}
const walled = (S, p, r) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some(([a, b]) => S.buildingPoly(p.x + a, p.z + b)); // the records put a few against or in a wall
const DRAW = { avenue: wrap, acorn: wrap, octagon: steel, highway: steel, river: steel, concrete: stone, timber: pole, path };

export function build(S, out) {
  const done = [], cell = (l) => `${Math.floor(l.x / 25)},${Math.floor(l.z / 25)}`, crowd = new Map(); // where three stand in one cell they get no extras
  for (const l of S.lamps) crowd.set(cell(l), (crowd.get(cell(l)) ?? 0) + 1);
  for (const lamp of S.lamps) {
    if (lamp.layer || !DRAW[lamp.look] || walled(S, lamp, 0.2)) continue;
    // a version that no lamp within 45 m has
    const taken = new Set(done.filter((d) => d.look === lamp.look && Math.hypot(d.x - lamp.x, d.z - lamp.z) < 45).map((d) => d.v));
    let v = Math.floor(S.rand(id, lamp.x, lamp.z, 'version') * VERSIONS); for (let i = 0; i < VERSIONS && taken.has(v); i++) v = (v + 1) % VERSIONS;
    done.push({ x: lamp.x, z: lamp.z, look: lamp.look, v });
    let k = 0; const R = () => S.rand(id, v, k++, lamp.look), g = S.y(lamp.x, lamp.z) - S.foot(lamp.x, lamp.z); // g: the paving above the post's foot
    out.stand(lamp.x, lamp.z, lamp.h, (o) => { DRAW[lamp.look](o, S, lamp, g, R); if (crowd.get(cell(lamp)) < 3 && lamp.look !== 'timber') left(o, S, lamp, v, R); });
  }
}

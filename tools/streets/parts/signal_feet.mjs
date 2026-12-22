// What the traffic signals stand on: the tapered square base of the walk-signal posts, the footing, flange, anchor
// bolts and hand-hole door of the mast-arm poles, a small plate under the bicycle posts. The game draws the posts
// themselves (src/signal-hardware.js) square with the axes of the map; everything here goes round them.
// Sizes: docs/streets/poles_signs.md, rows "signal post", "its base", "mast arm" [S2 pages 40-45, P20-P27].
import { HARDWARE } from '../../../src/signal-hardware.js';
import { cellOf } from '../builder.mjs';
import { box, lathe, panel, plate, rect } from '../kit.mjs';

export const id = 'signal_feet';
export const order = 60;
export const budget = 1000;
export const materials = {
  signal_feet_sunk: { color: 0x141618, kind: 'paint', vary: 0.03 },  // the shaded bottom of a sunk panel
  signal_feet_worn: { color: 0x54575a, kind: 'paint', vary: 0.1 },   // edges and ledges: dusty, rubbed grey
  signal_feet_chip: { color: 0x96928b, kind: 'iron', vary: 0.12 },   // bare iron where the paint is gone
};

// ---- sizes, metres: whoever changes the posts changes these -------------------------------------------------
const PAD = { w: 0.51, h: 0.03 };                                    // READ; it stands 3 cm proud (ESTIMATE)
const BASE = { foot: 0.38, tall: 0.56, lip: 0.05, neck: 0.27, top: 0.25, sunk: 0.012 }; // foot, tall READ; rest LOOK
const COLLAR = { r: 0.125, h: 0.1 };                                 // eight-sided, 0.10 READ; width ESTIMATE
const NUT = { r: 0.014, out: 0.101 };                                // four cap nuts at the corners of the top
const OLD = { r: 0.22, tall: 0.3, share: 0.24 };                     // low round-shouldered kind LOOK; how many ESTIMATE
const DRAWN = 0.42, DRAWN_H = 0.5, POLE = 0.2;                       // the box and the pole the game draws
const FOOTING = { w: 0.76, h: 0.07 }, FLANGE = { w: 0.58, t: 0.028, grout: 0.022 }; // ESTIMATE, from the drawn box
const ANCHOR = { r: 0.021, at: 0.25 };                               // ESTIMATE
const DOOR = { w: 0.15, h: 0.24, y: 0.33 };                          // hand hole LOOK, size ESTIMATE
const BIKE = { w: 0.22, t: 0.014 };                                  // ESTIMATE
const ROAD = new Set(['carriageway', 'crossing', 'driveway', 'track', 'cycletrack', 'parking']);
// triangles of a walk-signal base in full, plainer and plainest, of an old one, of a pole
const COST = [270, 166, 94], COST_OLD = [216, 176, 74], COST_POLE = [214, 156, 110], FULL = 980;

export function claim() {} // it only adds to posts that already stand there

const cache = new WeakMap();
/** Every foot with its kind, once: { x, z, h, kind: 'post' 'pole' 'bike', road, pad, old, level } */
function plan(S) {
  if (cache.has(S)) return cache.get(S);
  const list = [], g = S.signals, near = (a, r) => list.some((q) => Math.hypot(q.x - a.x, q.z - a.z) < r);
  const onRoad = (p, half) => [[0, 0], [half, half], [half, -half], [-half, half], [-half, -half]].some(([u, v]) => ROAD.has(S.surface(p.x + u * Math.cos(p.h) + v * Math.sin(p.h), p.z - u * Math.sin(p.h) + v * Math.cos(p.h))));
  const lamp = (p, r) => S.lamps.some((l) => Math.hypot(l.x - p.x, l.z - p.z) < r);
  for (const p of g.poles) {
    // the game moves a pole this close to a street lamp onto the lamp: that foot belongs to the lamp
    if (lamp(p, HARDWARE.sharePole) || near(p, 0.7)) continue;
    const h = Math.round(p.h / (Math.PI / 2)) * (Math.PI / 2), q = { x: p.x, z: p.z, h, top: p.height };
    list.push({ ...q, kind: 'pole', road: onRoad(q, FLANGE.w / 2), pad: !onRoad(q, FOOTING.w / 2), level: 0 });
  }
  for (const p of g.posts) {
    if (near(p, 0.6)) continue;
    const q = { x: p.x, z: p.z, h: p.h, top: p.height };
    list.push({ ...q, kind: 'post', road: onRoad(q, BASE.foot / 2) || lamp(p, 0.5), pad: !onRoad(q, PAD.w / 2), old: S.rand(id, p.x, p.z, 'old') < OLD.share, level: 0 });
  }
  for (const p of g.bikePosts) if (!near(p, 0.35) && !lamp(p, 0.4)) list.push({ x: p.x, z: p.z, h: 0, kind: 'bike', road: onRoad({ ...p, h: 0 }, BIKE.w / 2) });
  // a junction with many posts in one cell: make them plainer, one by one, until the cell holds them
  const cells = new Map();
  for (const f of list) for (const k of new Set([[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => cellOf(f.x + i * 0.4, f.z + j * 0.4)))) { if (!cells.has(k)) cells.set(k, []); cells.get(k).push(f); } // one on the line counts in both
  const cost = (f) => (f.road ? 20 : f.kind === 'pole' ? COST_POLE[f.level] : f.kind === 'bike' ? 30 : (f.old ? COST_OLD : COST)[f.level]);
  for (const c of cells.values()) {
    const rich = c.filter((f) => f.kind !== 'bike' && !f.road).sort((a, b) => S.rand(id, a.x, a.z, 'lod') - S.rand(id, b.x, b.z, 'lod'));
    for (let level = 1; level < 3; level++) for (const f of rich) if (c.reduce((s, q) => s + cost(q), 0) > FULL) f.level = level;
  }
  cache.set(S, list);
  return list;
}

const HALF = Math.PI / 2, mix = (a, b, t) => a + (b - a) * t;
const four = (o, fn) => { for (let k = 0; k < 4; k++) o.put([0, 0, 0], [0, k * HALF, 0], () => fn(k)); };
/** Four sloping sides between two squares: half width a at y0, b at y1 [8]. */
const skirt = (o, mat, a, y0, b, y1) => four(o, () => o.quad(mat, [-a, y0, a], [a, y0, a], [b, y1, b], [-b, y1, b]));
/** A cap nut pointing up [4 n]. */
const capNut = (o, mat, r, n, at) => lathe(o, mat, [[r, 0], [r, r * 1.1], [0, r * 2]], { n, spin: 0.4, at });

/** The tapered base with sunk panels. y: top of the pad. v: 0..5, which of the versions. */
function tapered(o, y, level, v) {
  const { foot, tall, lip, neck, top, sunk } = BASE, a = foot / 2, b = a - 0.014, c = neck / 2, y0 = y + lip + 0.012, y1 = y + tall - 0.025;
  const at = (u, t, d) => { const w = mix(b, c, t); return [u * w, mix(y0, y1, t), w - d]; };
  skirt(o, 'black_paint', a, y, a, y + lip);
  skirt(o, 'signal_feet_worn', a, y + lip, b, y0);
  four(o, (k) => {
    const U = 0.7, lo = 0.1, hi = 0.88;
    const A = [at(-1, 0, 0), at(1, 0, 0), at(1, 1, 0), at(-1, 1, 0)], B = [at(-U, lo, 0), at(U, lo, 0), at(U, hi, 0), at(-U, hi, 0)];
    if (level === 0) {
      const C = [at(-U + 0.1, lo + 0.03, sunk), at(U - 0.1, lo + 0.03, sunk), at(U - 0.1, hi - 0.03, sunk), at(-U + 0.1, hi - 0.03, sunk)];
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; o.quad('black_paint', A[i], A[j], B[j], B[i]); o.quad(i === 0 ? 'signal_feet_worn' : 'signal_black', B[i], B[j], C[j], C[i]); }
      const e = sunk + 0.0015; // wider than it shows: it closes the hairline joints round it
      o.quad('signal_feet_sunk', at(-U - 0.04, lo - 0.02, e), at(U + 0.04, lo - 0.02, e), at(U + 0.04, hi + 0.02, e), at(-U - 0.04, hi + 0.02, e));
    } else {
      o.quad('black_paint', ...A);
      o.quad('signal_feet_sunk', at(-U, lo, -0.002), at(U, lo, -0.002), at(U, hi, -0.002), at(-U, hi, -0.002));
      o.quad('signal_feet_worn', at(-U, lo, -0.003), at(U, lo, -0.003), at(U - 0.05, lo + 0.035, -0.003), at(-U + 0.05, lo + 0.035, -0.003)); // the lit lower edge
    }
    // paint knocked off the edges: flakes with three corners, on different sides in each version
    if (level < 2 && (k + v) % 2 === 0) {
      const t = 0.15 + 0.13 * v, s = v % 3 ? 1 : -1, f = [at(s, t, -0.001), at(s * 0.86, t + 0.035, -0.001), at(s, t + 0.11, -0.001)];
      o.tri('signal_feet_chip', ...(s > 0 ? [f[0], f[2], f[1]] : f));
      const x = 0.05 * (v - 2.5), z = a + 0.001;
      o.tri('signal_feet_chip', [x - 0.03, y + lip, z], [x + 0.005, y + lip - 0.018, z], [x + 0.035, y + lip, z]);
    }
    if (k === 0 && v === 4) o.put([0.015, y + 0.3, mix(b, c, 0.5) + 0.004], [-0.11, 0, 0.08], () => o.quad('grey_paint', [-0.045, -0.03, 0], [0.045, -0.03, 0], [0.045, 0.03, 0], [-0.045, 0.03, 0]));
  });
  const yt = y + tall, d = top / 2;
  skirt(o, 'signal_feet_worn', c, y1, d, yt);
  o.quad('black_paint', [-d, yt, d], [d, yt, d], [d, yt, -d], [-d, yt, -d]);
  lathe(o, 'black_paint', [[COLLAR.r, yt], [COLLAR.r - 0.004, yt + COLLAR.h - 0.02, 'signal_feet_worn'], ...(level ? [] : [[COLLAR.r - 0.016, yt + COLLAR.h]]), [0.055, yt + COLLAR.h]], { n: 8, spin: Math.PI / 8, cap: false });
  if (level < 2) [[1, 1], [1, -1], [-1, -1], [-1, 1]].forEach(([i, j], k) => {
    const p = [i * NUT.out, yt, j * NUT.out];
    if (v === 2 && k === 0) lathe(o, 'rust', [[0.006, 0], [0.006, 0.012]], { n: 4, at: p }); // its nut is gone
    else capNut(o, v === 1 ? 'signal_black' : v === 5 && k === 3 ? 'rust' : 'galvanised', NUT.r, level ? 4 : 6, p);
  });
}

/** The older low base with a round shoulder. */
function shouldered(o, y, level, v) {
  const { r, tall } = OLD, n = [12, 10, 8][level];
  const P = [[r, y], [r, y + 0.045, 'signal_feet_worn'], [r - 0.018, y + 0.06], [r - 0.024, y + 0.14], [r - 0.062, y + 0.215], [0.108, y + 0.245, 'signal_feet_worn'], [0.1, y + 0.255], [0.097, y + tall], [0.06, y + tall]];
  lathe(o, 'black_paint', level === 2 ? [P[0], P[1].slice(0, 2), P[3], P[4], P[7]] : P, { n, cap: false, spin: Math.PI / n });
  if (level < 2) for (const a of [0.5 + v, 2.4 + v * 1.7, 4.4 + v]) o.put([0, 0, 0], [0, Math.round((a / (Math.PI * 2)) * n) * ((Math.PI * 2) / n) + (n % 4 ? Math.PI / n : 0), 0], () => { const z = r * Math.cos(Math.PI / n) + 0.0015; o.tri('signal_feet_chip', [-0.03, y + 0.045, z], [0, y + 0.024, z], [0.02, y + 0.045, z]); });
}

function post(o, f, v) {
  const y = f.pad ? PAD.h : 0;
  if (f.pad) box(o, 'concrete', PAD.w, PAD.h, PAD.w, { bevel: f.level ? 0 : 0.008 });
  if (f.old) shouldered(o, y, f.level, v); else tapered(o, y, f.level, v);
}

function pole(o, f, v) {
  const y = f.pad ? FOOTING.h : 0, yg = y + FLANGE.grout, yf = (f.level > 1 ? y : yg) + FLANGE.t, d = DRAWN / 2;
  if (f.pad) box(o, 'concrete', FOOTING.w, FOOTING.h, FOOTING.w, { bevel: f.level > 1 ? 0 : 0.015 });
  if (f.level < 2) skirt(o, 'grout', FLANGE.w / 2 + 0.02, y, FLANGE.w / 2 - 0.004, yg);
  box(o, 'black_paint', FLANGE.w, FLANGE.t, FLANGE.w, { bevel: f.level > 1 ? 0 : 0.004, at: [0, f.level > 1 ? y : yg, 0] });
  for (const [k, [i, j]] of [[1, 1], [1, -1], [-1, -1], [-1, 1]].entries()) capNut(o, v === 1 && k === 2 ? 'rust' : v === 3 ? 'black_paint' : 'galvanised', ANCHOR.r, f.level ? 4 : 6, [i * ANCHOR.at, yf, j * ANCHOR.at]);
  // stiffeners on the three faces without the door
  if (!f.level) four(o, (k) => {
    if (!k) return;
    const t = 0.006, z0 = d + 0.003, z1 = FLANGE.w / 2 - 0.012, h = yf + 0.15, A = [yf, z1], B = [yf + 0.02, z1], C = [h, z0];
    for (const s of [-1, 1]) { const P = [[s * t, yf, z0], [s * t, ...A], [s * t, ...B], [s * t, ...C]]; o.quad('black_paint', ...(s > 0 ? [P[1], [s * t, yf, z0], P[3], P[2]] : P)); }
    o.quad('black_paint', [-t, ...B], [t, ...B], [t, ...C], [-t, ...C]);
  });
  // a skin over the drawn box (so it also stands without it), and in place of its flat top a slope up to the pole
  skirt(o, 'black_paint', d + 0.004, yf, d + 0.004, DRAWN_H + 0.004);
  if (!f.level) skirt(o, 'signal_feet_worn', d + 0.004, DRAWN_H + 0.004, d - 0.008, DRAWN_H + 0.018); // its rubbed edge
  skirt(o, 'signal_black', f.level ? d + 0.004 : d - 0.008, DRAWN_H + (f.level ? 0.004 : 0.018), POLE / 2 + 0.012, DRAWN_H + 0.085);
  // hand hole: blank cover with two screws
  o.put([0, DOOR.y, d + 0.005], null, () => {
    if (f.level > 1) { const g = (mat, w, h, z) => o.poly(mat, rect(w, h).map(([x, q]) => [x, q, z])); g('gap_dark', DOOR.w + 0.012, DOOR.h + 0.012, 0.001); g('signal_black', DOOR.w, DOOR.h, 0.003); return; }
    panel(o, 'signal_black', DOOR.w, DOOR.h, { fold: 0.01, gap: 0.006 });
    for (const s of [-1, 1]) o.put([0, s * (DOOR.h / 2 - 0.025), 0.0105], null, () => o.poly('galvanised', rect(0.018, 0.018).map(([x, q]) => [x, q, 0])));
    if (v === 2) o.put([0.01, 0.01, 0.0115], [0, 0, -0.06], () => o.quad('grey_paint', [-0.045, -0.03, 0], [0.045, -0.03, 0], [0.045, 0.03, 0], [-0.045, 0.03, 0]));
  });
}

export function build(S, out) {
  for (const f of plan(S)) {
    const v = Math.floor(S.rand(id, f.x, f.z, 'version') * (f.kind === 'post' ? 6 : 4));
    out.stand(f.x, f.z, f.h, (o) => {
      if (f.kind === 'pole') { if (f.road) box(o, 'black_paint', 0.5, 0.025, 0.5, { bevel: 0.004 }); else pole(o, f, v); }
      else if (f.kind === 'post') { if (f.road) lathe(o, 'signal_black', [[0.13, 0], [0.12, 0.03], [0.06, 0.05]], { n: 4, spin: Math.PI / 4, cap: false }); else post(o, f, v); }
      else plate(o, 'black_paint', BIKE.w, BIKE.w, { t: BIKE.t, r: 0, turn: [-HALF, 0, 0] });
    });
  }
}

export const solid = (S) => plan(S).filter((f) => !f.road && f.kind !== 'bike').map((f) => {
  const w = f.kind === 'pole' ? DRAWN + 0.02 : f.old ? OLD.r * 1.8 : BASE.foot - 0.02;
  return { x: f.x, z: f.z, h: f.h, w, d: w, top: f.top };
});

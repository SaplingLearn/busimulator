// What stands on the playing fields: goals with nets, tennis nets, hoops, the bases and the mound of a diamond, foul poles, players'
// benches and dugouts, small stands, the outfield wall with its blank board, light masts. Which, where and how big: src/sports-fields.js
// (rule books, OpenStreetMap). The fences round them and the backstops: railings.mjs. The hockey field on the garage: the building models.
// From afar: `bar`, `face` and `pole` of src/street-lines.js; near by the nets, seats and rims come on top of those.
import { box, bar, lathe, tube } from '../kit.mjs';
import { PITCH, onMap, sportsPlan } from '../../../src/sports-fields.js';
import { lay } from '../alleys.mjs';

export const id = 'sports';
export const order = 4;      // the first to choose: a goal cannot step aside
export const budget = 4200;
export const materials = {
  sports_white: { color: 0xe6e6e1, kind: 'paint', vary: 0.03 },
  sports_net: { color: 0xdcdcd6, kind: 'plain', vary: 0.03 },
  sports_dark: { color: 0x33373a, kind: 'plain', vary: 0.05 },
  sports_rim: { color: 0xc9562a, kind: 'paint', vary: 0.04 },
  sports_green: { color: 0x33553f, kind: 'paint', vary: 0.04 },
  sports_yellow: { color: 0xdcc23a, kind: 'paint', vary: 0.03 },
  sports_dirt: { color: 0xa28260, kind: 'soil', vary: 0.03 },
};
const HEX = { white: 0xe6e6e1, steel: 0x9ea3a6, alu: 0xaeb3b6, dark: 0x33373a, green: 0x33553f, yellow: 0xdcc23a, grey: 0x9ba1a6 };
const list = [], walls = [];

export function claim(S) {
  list.length = walls.length = 0;
  const plan = sportsPlan();
  for (const t of plan.things) {
    if (!onMap(t, S.ground.bounds)) continue;
    list.push(t);
    const [w, d, c] = FOOT[t.t]?.(t) ?? [0.3, 0.3, 0]; // (whatever the game itself stands there stays: tools/test_sports.mjs looks after that)
    S.claimRect(id, t.x + Math.sin(t.h) * c, t.z + Math.cos(t.h) * c, t.h, w, d, {}, { over: true });
  }
  for (const f of plan.fences) if (f.kind === 'pad') for (let i = 0; i + 3 < f.pts.length; i += 2) { const s = f.pts.slice(i, i + 4), l = lay(s); if (l.L > 0.3) { walls.push({ ...l, s, top: f.h }); S.claimRect(id, l.x, l.z, l.h, l.L, 0.2, {}, { over: true }); } }
}
/** The ground a thing covers: wide, deep, and how far its middle lies behind its point. */
const FOOT = {
  goal: (t) => [t.w + 0.3, t.d, t.d / 2], net: (t) => [t.w, 0.2, 0], hoop: () => [0.3, 0.3, 0.9], base: (t) => [t.w, t.w, 0], mound: () => [1.8, 1.8, 0], foulpole: () => [0.2, 0.2, 0],
  bench: (t) => [t.w, 0.6, 0.3], dugout: (t) => [t.w, t.d, t.d / 2], stand: (t) => [t.w, t.d, 0], board: (t) => [t.w, 0.5, 0], mast: () => [0.7, 0.7, 0],
};

// ---- nets: cords as thin strips, seen from both sides ------------------------------------------------------------
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], gap = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
function cord(o, mat, a, b, side, t) {
  const L = gap(a, b), k = Math.hypot(...side); if (L < 0.04 || k < 1e-6) return;
  const s = side.map((v) => (v / k) * t), q = [[a[0] - s[0], a[1] - s[1], a[2] - s[2]], [b[0] - s[0], b[1] - s[1], b[2] - s[2]], [b[0] + s[0], b[1] + s[1], b[2] + s[2]], [a[0] + s[0], a[1] + s[1], a[2] + s[2]]];
  o.quad(mat, ...q); o.quad(mat, q[3], q[2], q[1], q[0]);
}
/** Cords every `step` m over the four-cornered piece a b c d (a-b below, d-c above), which may come to a point. */
function mesh(o, mat, a, b, c, d, step, t = 0.003) {
  const nu = Math.max(1, Math.round(Math.max(gap(a, b), gap(d, c)) / step)), nv = Math.max(1, Math.round(Math.max(gap(a, d), gap(b, c)) / step));
  const across = [(b[0] + c[0] - a[0] - d[0]) / 2, (b[1] + c[1] - a[1] - d[1]) / 2, (b[2] + c[2] - a[2] - d[2]) / 2], up = [(d[0] + c[0] - a[0] - b[0]) / 2, (d[1] + c[1] - a[1] - b[1]) / 2, (d[2] + c[2] - a[2] - b[2]) / 2];
  for (let i = 1; i < nu; i++) cord(o, mat, mix(a, b, i / nu), mix(d, c, i / nu), across, t);
  for (let j = 0; j <= nv; j++) cord(o, mat, mix(a, d, j / nv), mix(b, c, j / nv), up, t);
}

const HOOP = { pole: 0.95, board: -1.2, y0: 2.9 }, ringAt = (r, y, n, z) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI * 2; return [Math.cos(a) * r, y, z - Math.sin(a) * r]; });
const ROW = { rise: 0.24, first: 0.42 }, rows = (t) => Math.max(3, Math.min(6, Math.round(t.d / 0.62)));
const BUILD = {
  goal(o, { w, top, d }) {
    const r = 0.055, x = w / 2 + r, y = top + r, back = d * 0.42, m = 'sports_white';
    tube(o, m, [[-x, 0, 0], [-x, y, 0], [x, y, 0], [x, 0, 0]], r, { n: 8, caps: '' });
    for (const s of [-x, x]) tube(o, m, [[s, y, 0.05], [s, y - 0.12, back], [s, 0.03, d]], 0.02, { n: 5, caps: '' });
    tube(o, m, [[-x, 0.03, d], [x, 0.03, d]], 0.022, { n: 5, caps: 'both' });
    const A = [-x, y, 0], B = [x, y, 0], C = [x, y - 0.12, back], D = [-x, y - 0.12, back], E = [-x, 0.03, d], F = [x, 0.03, d], n = 'sports_net', s = 0.24;
    mesh(o, n, A, B, C, D, s); mesh(o, n, E, F, C, D, s);
    for (const q of [-x, x]) { mesh(o, n, [q, 0.03, 0], [q, 0.03, d], [q, y - 0.12, back], [q, y - 0.06, 0], s); }
  },
  net(o, { w }) {
    const l = w / 2, y1 = PITCH.netEnd, y0 = PITCH.net, m = 'sports_dark', t = 0.0022;
    for (const s of [-1, 1]) {
      tube(o, 'sports_green', [[s * l, 0, 0], [s * l, y1 + 0.02, 0]], 0.038, { n: 8, caps: 'end' });
      const a = [s * (l - 0.05), 0, 0], n = Math.round(l / 0.11), top = (x) => y0 + ((y1 - y0) * x) / l;
      for (let i = 1; i < n; i++) { const x = ((l - 0.05) * i) / n; cord(o, m, [s * x, 0.02, 0], [s * x, top(x) - 0.05, 0], [1, 0, 0], t); }
      for (let j = 0; j < 8; j++) cord(o, m, [0, 0.02 + j * 0.11, 0], [a[0], 0.02 + (j * 0.11 * (y1 - 0.07)) / (y0 - 0.07), 0], [0, 1, 0], t);
      const q = [[0, y0 - 0.06, 0], [s * (l - 0.04), y1 - 0.06, 0], [s * (l - 0.04), y1, 0], [0, y0, 0]]; // the white band along the top
      for (const z of [0.012, -0.012]) { const p = q.map(([x, y]) => [x, y, z]); o.quad('sports_white', ...((z > 0) === (s > 0) ? p : p.reverse())); }
    }
    bar(o, 'sports_white', [0, 0, 0], [0, y0, 0], 0.05, 0.03);
  },
  hoop(o, { small }) {
    const { pole, board, y0 } = HOOP, W = small ? 1.37 : 1.83, H = small ? 0.9 : 1.07, front = board - 0.02, y = PITCH.rim, r = 0.229, z = board - 0.15 - r;
    tube(o, 'galvanised', [[0, 2.6, pole], [0, 2.75, pole], [0, 3.35, pole - 0.45], [0, 3.4, board]], 0.06, { n: 8, caps: '' });
    box(o, 'sports_white', W, H, 0.035, { bevel: 0.004, at: [0, y0, board] });
    const fr = (w, y1, y2, x) => box(o, 'sports_rim', w, y2 - y1, 0.004, { bevel: 0, open: '+z', at: [x, y1, front - 0.002] }); // the square over the rim
    fr(0.61, y + 0.03, y + 0.08, 0); fr(0.61, y + 0.43, y + 0.48, 0); for (const s of [-0.28, 0.28]) fr(0.05, y + 0.08, y + 0.43, s);
    tube(o, 'sports_rim', ringAt(r, y, 14, z), 0.009, { n: 5, caps: '' }); box(o, 'sports_rim', 0.14, 0.1, 0.16, { bevel: 0.004, at: [0, y - 0.09, board - 0.09] });
    const up = ringAt(r - 0.01, y - 0.01, 12, z), low = ringAt(0.13, y - 0.42, 12, z); for (let i = 0; i < 12; i++) for (const k of [i + 1, i + 11]) cord(o, 'sports_net', up[i], low[k % 12], [low[k % 12][2] - z, 0, -low[k % 12][0]], 0.003);
  },
  pole(o) { tube(o, 'galvanised', [[0, 0, 0], [0, 2.6, 0]], 0.06, { n: 8, caps: '' }); box(o, 'galvanised', 0.32, 0.02, 0.32, { bevel: 0, open: '-y' }); },
  base: (o, { w }) => box(o, 'sports_white', w, 0.075, w, { bevel: 0.012, edges: 'top' }),
  mound(o, { r }) { lathe(o, 'sports_dirt', [[r * 0.9, 0.004], [r * 0.6, 0.06], [0.8, 0.11], [0, 0.11]]); box(o, 'sports_white', 0.61, 0.025, 0.15, { bevel: 0.004, open: '-y', at: [0, 0.108, 0.46 + 0.075] }); }, // lower than the real ten inches: the ground is flat to whoever walks there
  foulpole: (o, t) => tube(o, 'sports_yellow', [[0, 0, 0], [0, foulTop(t), 0]], 0.045, { n: 8, caps: 'end' }),
  bench(o, { w }) {
    const n = Math.max(2, Math.round(w / 1.8) + 1), m = 'aluminium';
    box(o, m, w, 0.035, 0.26, { bevel: 0.006, at: [0, 0.43, 0.2] }); box(o, m, w, 0.2, 0.03, { bevel: 0.006, at: [0, 0.68, 0.4] });
    for (let i = 0; i < n; i++) { const x = (w - 0.3) * (i / (n - 1) - 0.5); bar(o, 'galvanised', [x, 0, 0.09], [x, 0.43, 0.12], 0.04); bar(o, 'galvanised', [x, 0, 0.42], [x, 0.88, 0.42], 0.04); bar(o, 'galvanised', [x, 0.41, 0.1], [x, 0.41, 0.42], 0.035); }
  },
  dugout(o, { w, d }) {
    const h = 2.35, n = Math.round(w / 2.6);
    box(o, 'sports_green', w + 0.5, 0.12, d + 0.7, { bevel: 0.01, at: [0, h, d / 2 - 0.15] });
    box(o, 'concrete', w, h, 0.14, { bevel: 0, open: '-y +y', at: [0, 0, d - 0.07] }); for (const s of [-1, 1]) box(o, 'concrete', 0.14, h, d - 0.14, { bevel: 0, open: '-y +y +z', at: [s * (w / 2 - 0.07), 0, d / 2 - 0.07] });
    box(o, 'timber', w - 0.5, 0.05, 0.34, { bevel: 0.006, at: [0, 0.42, d - 0.45] }); box(o, 'concrete', w - 0.5, 0.42, 0.1, { bevel: 0, open: '-y +y', at: [0, 0, d - 0.45] });
    for (let i = 1; i < n; i++) tube(o, 'galvanised', [[w * (i / n - 0.5), 0, 0.05], [w * (i / n - 0.5), h, 0.05]], 0.04, { n: 6, caps: '' });
    for (const y of [0.55, 1.05]) tube(o, 'galvanised', [[-w / 2 + 1.5, y, 0.05], [w / 2 - 1.5, y, 0.05]], 0.024, { n: 6, caps: 'both' }); // a rail along the front, open at both ends
  },
  stand(o, { w, d, ...t }) {
    const n = rows({ d }), e = d / n, m = 'aluminium', at = (k) => [ROW.first + k * ROW.rise, -d / 2 + (k + 0.5) * e], f = Math.max(2, Math.round(w / 1.8) + 1);
    for (let k = 0; k < n; k++) { const [y, z] = at(k); box(o, m, w, 0.04, 0.24, { bevel: 0.005, at: [0, y, z] }); if (k) box(o, m, w, 0.03, 0.26, { bevel: 0, at: [0, y - 0.42, z - e * 0.62] }); }
    const [yt, zt] = at(n - 1), g = 'galvanised';
    for (let i = 0; i < f; i++) {
      const x = (w - 0.12) * (i / (f - 1) - 0.5);
      bar(o, g, [x, 0.03, -d / 2 + 0.05], [x, 0.03, d / 2 - 0.05], 0.05); bar(o, g, [x, 0.3, -d / 2 + 0.1], [x, yt - 0.06, zt], 0.05);
      for (let k = 0; k < n; k++) { const [y, z] = at(k); bar(o, g, [x, 0.03, z], [x, y, z], 0.045); }
    }
    const rail = yt + 1.0; for (const y of [rail, yt + 0.55]) { bar(o, g, [-w / 2, y, d / 2 - 0.03], [w / 2, y, d / 2 - 0.03], 0.04); for (const s of [-1, 1]) bar(o, g, [s * w / 2, y - (n - 1.5) * ROW.rise, -d / 2 + e * 1.2], [s * w / 2, y, d / 2 - 0.03], 0.04); }
    for (let i = 0; i < f; i++) bar(o, g, [(w - 0.04) * (i / (f - 1) - 0.5), 0, d / 2 - 0.03], [(w - 0.04) * (i / (f - 1) - 0.5), rail, d / 2 - 0.03], 0.045);
  },
  board(o, { w, tall, y }) {
    for (const s of [-0.36, 0, 0.36]) box(o, 'galvanised', 0.26, y + tall, 0.2, { bevel: 0, open: '-y', at: [s * w, 0, 0.2] });
    box(o, 'sports_dark', w, tall, 0.2, { bevel: 0.02, at: [0, y, 0] }); box(o, 'grey_paint', w + 0.16, 0.12, 0.26, { bevel: 0, at: [0, y - 0.12, 0] }); box(o, 'grey_paint', w + 0.16, 0.12, 0.26, { bevel: 0, at: [0, y + tall, 0] });
  },
  mast(o, { top }) {
    lathe(o, 'galvanised', [[0.3, 0], [0.3, 0.04], [0.19, 0.05], [0.11, top]]); box(o, 'concrete', 0.8, 0.12, 0.8, { bevel: 0.02, edges: 'top' });
    for (const y of [top - 0.7, top]) { box(o, 'galvanised', lamps(top) * 0.75, 0.1, 0.1, { bevel: 0, at: [0, y, -0.12] }); }
  },
};
const small = (t) => t.area === 17 || t.area === 33 || t.area < 0; // courts with less than the full board
const lamps = (top) => (top > 15 ? 4 : 2), foulTop = (t) => (t.area === 2 ? 6 : 3.6);

export function build(S, out) {
  for (const t of list) {
    if (t.t !== 'hoop') { out.stand(t.x, t.z, t.h, (o) => BUILD[t.t](o, t), { tone: 0 }); continue; }
    out.stand(t.x + Math.sin(t.h) * HOOP.pole, t.z + Math.cos(t.h) * HOOP.pole, t.h, BUILD.pole, { tone: 0 }); // the board hangs over the court, 1.2 m in front of the line
    out.stand(t.x, t.z, t.h, (o) => o.put([0, -2.5, 0], null, () => BUILD.hoop(o, { small: small(t) })), { y: 2.5, tone: 0 });
  }
  for (const f of walls) { // the outfield wall: padded boards with a yellow line along the top
    const n = Math.max(1, Math.round(f.L / 2.4)), w = f.L / n;
    out.stand(f.x, f.z, f.h, (o) => { for (let i = 0; i < n; i++) { const x = (i + 0.5) * w - f.L / 2; box(o, 'sports_green', w - 0.015, f.top - 0.1, 0.12, { bevel: 0, open: '-y', at: [x, 0, 0] }); } box(o, 'sports_yellow', f.L, 0.1, 0.14, { bevel: 0, at: [0, f.top - 0.1, 0] }); }, { tone: 0 });
  }
}

/** What the player bumps into. Goals and dugouts are open in front: one can walk in. */
export function solid(S) {
  const o = [];
  for (const t of list) {
    const c = Math.cos(t.h), s = Math.sin(t.h), rect = (a, b, w, d, top) => o.push({ x: t.x + a * c + b * s, z: t.z - a * s + b * c, h: t.h, w, d, top });
    if (t.t === 'goal') { const x = t.w / 2 + 0.055; for (const q of [-x, x]) rect(q, t.d / 2, 0.11, t.d, t.top); rect(0, t.d, t.w + 0.2, 0.1, t.top * 0.6); }
    else if (t.t === 'net') rect(0, 0, t.w + 0.08, 0.08, 1.07);
    else if (t.t === 'hoop') o.push({ x: t.x + HOOP.pole * s, z: t.z + HOOP.pole * c, r: 0.08, top: 3 });
    else if (t.t === 'foulpole') o.push({ x: t.x, z: t.z, r: 0.06, top: foulTop(t) });
    else if (t.t === 'mast') o.push({ x: t.x, z: t.z, r: 0.3, top: t.top });
    else if (t.t === 'bench') rect(0, 0.26, t.w, 0.4, 0.9);
    else if (t.t === 'stand') rect(0, 0, t.w, t.d, 2.2);
    else if (t.t === 'board') for (const q of [-0.36, 0, 0.36]) rect(q * t.w, 0.2, 0.26, 0.2, t.y + t.tall);
    else if (t.t === 'dugout') { rect(0, t.d - 0.07, t.w, 0.14, 2.35); for (const q of [-1, 1]) rect(q * (t.w / 2 - 0.07), t.d / 2, 0.14, t.d, 2.35); rect(0, 0.05, t.w - 3, 0.08, 1.05); rect(0, t.d - 0.45, t.w - 0.5, 0.34, 0.47); }
  }
  for (const f of walls) o.push({ x: f.x, z: f.z, h: f.h, w: f.L, d: 0.14, top: f.top });
  return o;
}

/** The same things from afar, and their big parts near by too (src/street-lines.js). */
export function lines(S) {
  const o = [], r2 = (v) => Math.round(v * 100) / 100;
  for (const t of list) {
    const c = Math.cos(t.h), s = Math.sin(t.h), y0 = S.foot(t.x, t.z), P = ([a, y, b]) => [r2(t.x + a * c + b * s), r2(y0 + y), r2(t.z - a * s + b * c)];
    const beam = (a, b, w, color) => o.push({ kind: 'bar', a: P(a), b: P(b), w, color }), face = (color, ...p) => o.push({ kind: 'face', p: p.map(P), color });
    const upright = (x0, x1, y1, y2, z, color) => face(color, [x0, y1, z], [x1, y1, z], [x1, y2, z], [x0, y2, z]);
    if (t.t === 'goal') { const x = t.w / 2 + 0.055, y = t.top + 0.055, b = t.d * 0.42; beam([-x, 0, 0], [-x, y, 0], 0.085, HEX.white); beam([x, 0, 0], [x, y, 0], 0.085, HEX.white); beam([-x, y, 0], [x, y, 0], 0.085, HEX.white); for (const q of [-x, x]) { beam([q, y - 0.03, 0], [q, y - 0.12, b], 0.03, HEX.white); beam([q, y - 0.12, b], [q, 0.03, t.d], 0.03, HEX.white); } beam([-x, 0.03, t.d], [x, 0.03, t.d], 0.03, HEX.white); }
    else if (t.t === 'net') { const l = t.w / 2; for (const q of [-1, 1]) { beam([q * l, 0, 0], [q * l, PITCH.netEnd, 0], 0.06, HEX.green); upright(0, q * (l - 0.05), 0, 0, 0, HEX.white); const f = o.pop(); f.p = [[0, PITCH.net - 0.058, 0], [q * (l - 0.05), PITCH.netEnd - 0.058, 0], [q * (l - 0.05), PITCH.netEnd - 0.002, 0], [0, PITCH.net - 0.002, 0]].map(P); o.push(f); } }
    else if (t.t === 'hoop') { const k = HOOP, W = small(t) ? 1.36 : 1.82; beam([0, 0, k.pole], [0, 2.9, k.pole], 0.09, HEX.steel); beam([0, 2.85, k.pole], [0, 3.38, k.board + 0.03], 0.08, HEX.steel); upright(-W / 2, W / 2, k.y0 + 0.005, k.y0 + (W > 1.5 ? 1.065 : 0.895), k.board, HEX.white); beam([-0.22, PITCH.rim, k.board - 0.38], [0.22, PITCH.rim, k.board - 0.38], 0.012, 0xc9562a); }
    else if (t.t === 'foulpole') o.push({ kind: 'pole', x: r2(t.x), z: r2(t.z), y: y0, lx: 0, lz: 0, top: foulTop(t) - 0.02, r0: 0.04, r1: 0.04, color: HEX.yellow });
    else if (t.t === 'bench') { beam([-t.w / 2, 0.445, 0.13], [t.w / 2, 0.445, 0.13], 0.03, HEX.alu); beam([-t.w / 2, 0.445, 0.27], [t.w / 2, 0.445, 0.27], 0.03, HEX.alu); upright(-t.w / 2, t.w / 2, 0.69, 0.87, 0.4, HEX.alu); }
    else if (t.t === 'dugout') { const l = t.w / 2, h = 2.35; face(HEX.green, [-l - 0.25, h + 0.11, -0.5], [l + 0.25, h + 0.11, -0.5], [l + 0.25, h + 0.11, t.d + 0.2], [-l - 0.25, h + 0.11, t.d + 0.2]); upright(-l - 0.25, l + 0.25, h + 0.005, h + 0.11, -0.495, HEX.green); upright(-l, l, 0, h, t.d - 0.06, 0xb9b5ab); for (const q of [-l + 0.07, l - 0.07]) face(0xb9b5ab, [q, 0, 0.02], [q, 0, t.d - 0.07], [q, h, t.d - 0.07], [q, h, 0.02]); }
    else if (t.t === 'stand') { const n = rows(t), e = t.d / n, l = t.w / 2; for (let k = 0; k < n; k++) { const y = ROW.first + k * ROW.rise + 0.02, z = -t.d / 2 + (k + 0.5) * e; face(HEX.alu, [-l, y, z - 0.11], [l, y, z - 0.11], [l, y, z + 0.11], [-l, y, z + 0.11]); } const y = ROW.first + (n - 1) * ROW.rise + 1; for (const q of [-l, l]) beam([q, 0, t.d / 2 - 0.03], [q, y, t.d / 2 - 0.03], 0.04, HEX.steel); beam([-l, y, t.d / 2 - 0.03], [l, y, t.d / 2 - 0.03], 0.035, HEX.steel); for (const q of [-l, l]) beam([q, 0.3, -t.d / 2 + 0.1], [q, y - 1.1, t.d / 2 - e / 2], 0.045, HEX.steel); }
    else if (t.t === 'board') { const l = t.w / 2; for (const z of [-0.098, 0.098]) upright(-l, l, t.y + 0.005, t.y + t.tall - 0.005, z, HEX.dark); for (const [x0, x1] of [[-l, -l], [l, l]]) face(HEX.dark, [x0, t.y, -0.098], [x1, t.y, 0.098], [x1, t.y + t.tall, 0.098], [x0, t.y + t.tall, -0.098]); for (const q of [-0.36, 0, 0.36]) beam([q * t.w, 0, 0.2], [q * t.w, t.y + t.tall - 0.02, 0.2], 0.18, HEX.steel); }
    else if (t.t === 'mast') { const n = lamps(t.top), w = n * 0.75; o.push({ kind: 'pole', x: r2(t.x), z: r2(t.z), y: y0, lx: 0, lz: 0, top: t.top, r0: 0.18, r1: 0.1, color: HEX.steel }); for (const y of [t.top - 0.7, t.top]) for (let i = 0; i < n; i++) { const x = (i + 0.5) * 0.75 - w / 2; beam([x, y + 0.32, -0.32], [x, y + 0.24, -0.06], 0.46, HEX.grey); } }
  }
  for (const f of walls) o.push({ kind: 'fence', a: [r2(f.s[0]), r2(f.s[1])], b: [r2(f.s[2]), r2(f.s[3])], y: S.foot(f.x, f.z), h: f.top - 0.01, bay: 2.4, color: HEX.green, solid: 0.1 });
  return o;
}

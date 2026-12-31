// The signposts of the campus: a dark post with three or four arms, each with the name of a place and how many minutes it is on foot.
// They are ours (no such posts stand there), so are their shape and colours. Where they stand, where each arm points and the minutes
// are worked out by tools/make_signposts.mjs with the way finder of the view from above, and kept in fingerposts-data.js.
// Names: only those the view from above uses, without "The". Letters are strokes laid on the boards as faces: no texture and no draw
// call of their own, all of it lies in the one batch of src/street-furniture.js. E at a post: src/map-posts.js.
// ('signpost' is taken: those are the posts of the parking signs.)
import * as K from '../../tools/streets/kit.mjs';
import { LETTERS, textWidth } from '../print-letters.js';
import { POSTS } from './fingerposts-data.js';
export const id = 'fingerposts';
const flat = (color, glow = 0) => ({ color, kind: 'plain', vary: 0, glow });
export const materials = { // glow below 0: after dark the boards give back some of their own colour, as reflecting sheet does
  fingerposts_post: flat(0x2b3034), fingerposts_ring: flat(0x4a5157), fingerposts_board: flat(0x1f4f57, -0.3), fingerposts_edge: flat(0xd9d2c0, -0.2),
  fingerposts_name: flat(0xfbf6e9, -0.55), fingerposts_time: flat(0xffc65c, -0.55),
};
/** m: radius and height of the post; the lowest arm's middle and the step to the next; height, thickness and longest length of a board, its
 *  tip and the gaps in it; height of the letters. */
export const FINGER = { r: 0.055, top: 3.24, low: 2.32, step: 0.235, h: 0.19, t: 0.03, long: 1.62, tip: 0.1, pad: 0.05, gap: 0.12, letter: 0.105, weight: 0.145 };
const F = FINGER;

/** Height of the letters, width of both words and length of the board for one arm [name, minutes, ...]. */
export function layout([name, min]) {
  const time = `${min} MIN`, one = textWidth(name, 1) + textWidth(time, 1), h = Math.min(F.letter, (F.long - F.tip - 2 * F.pad - F.gap - F.r) / one);
  return { h, name, time, a: textWidth(name, h), b: textWidth(time, h), long: Math.max(0.95, F.r + 2 * F.pad + F.gap + F.tip + one * h) };
}
/** Cut a ring of points [x, y] off below y 0 and above y h. */
function between(p, h) {
  for (const [v, s] of [[0, 1], [h, -1]]) {
    const out = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], ia = (a[1] - v) * s >= -1e-9, ib = (b[1] - v) * s >= -1e-9; if (ia) out.push(a); if (ia !== ib) { const t = (v - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, v]); } }
    p = out; if (p.length < 3) return [];
  }
  return p;
}
/** The letters of src/print-letters.js as flat faces on z = 0: h high, from x to the right, their foot at y. */
export function words(o, mat, text, x, y, h, weight = F.weight) {
  const t = weight * h;
  for (const c of text) {
    const [w, ...strokes] = LETTERS[c], W = w * h, put = (u, v) => [t / 2 + u * Math.max(0, W - t), h - t / 2 - v * (h - t)], r = Math.min(W * 0.36, h * 0.2) * 0.75;
    for (const s of strokes) {
      const closed = s[0] === 'o', raw = closed ? s.slice(1) : s, n = raw.length, p = [];
      raw.forEach(([u, v, round], i) => { // a round corner becomes two blunt ones
        const q = put(u, v); if (!round || (!closed && (!i || i === n - 1))) { p.push(q); return; }
        for (const k of [(i + n - 1) % n, (i + 1) % n]) { const e = put(raw[k][0], raw[k][1]), L = Math.hypot(e[0] - q[0], e[1] - q[1]) || 1, d = Math.min(r, L / 2); p.push([q[0] + ((e[0] - q[0]) / L) * d, q[1] + ((e[1] - q[1]) / L) * d]); }
      });
      const m = p.length, last = closed ? m : m - 1, way = (i) => { const a = p[i % m], b = p[(i + 1) % m], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L, L]; };
      /** how far past a point a stretch runs so that the corner is filled */
      const past = (i, j) => { const a = way(i), b = way(j), cos = a[0] * b[0] + a[1] * b[1]; return Math.min(t * 0.5, (t / 2) * Math.sqrt(Math.max(0, (1 - cos) / (1 + cos + 1e-6)))); };
      for (let i = 0; i < last; i++) {
        const [ux, uy, L] = way(i); if (L < 1e-4) continue;
        const e0 = closed || i ? past((i + m - 1) % m, i) : t / 2, e1 = closed || i < last - 1 ? past(i, (i + 1) % m) : t / 2, a = p[i], b = p[(i + 1) % m], ax = a[0] - ux * e0, ay = a[1] - uy * e0, bx = b[0] + ux * e1, by = b[1] + uy * e1, nx = -uy * t / 2, ny = ux * t / 2;
        const q = between([[ax - nx, ay - ny], [bx - nx, by - ny], [bx + nx, by + ny], [ax + nx, ay + ny]], h); if (q.length > 2) o.poly(mat, q.map(([u, v]) => [x + u, y + v, 0]));
      }
    }
    x += W + 0.075 * h;
  }
}
/** Arm k from below, +x the way it points. */
function arm(o, k, a, near) {
  const { h, name, time, a: wa, b: wb, long } = layout(a), H = F.h / 2, T = F.t / 2, y = F.low + k * F.step, in0 = long - F.tip, shape = [[0, -H], [in0, -H], [long, 0], [in0, H], [0, H]];
  o.put([0, y, 0], [0, a[2], 0], () => {
    o.poly('fingerposts_board', shape.map(([x, v]) => [x, v, T])); o.poly('fingerposts_board', [...shape].reverse().map(([x, v]) => [x, v, -T]));
    for (let i = 0; i < 4; i++) { const [p, q] = [shape[i], shape[i + 1]]; o.quad('fingerposts_edge', [p[0], p[1], T], [p[0], p[1], -T], [q[0], q[1], -T], [q[0], q[1], T]); }
    if (!near) return;
    const y0 = -h / 2, x0 = F.r + F.pad, x1 = in0 - F.pad, z = T + 0.002;
    words(at(o, z), 'fingerposts_name', name, x0, y0, h); words(at(o, z), 'fingerposts_time', time, x1 - wb, y0, h); // the arm points right
    o.put([0, 0, 0], [0, Math.PI, 0], () => { words(at(o, z), 'fingerposts_name', name, -x1, y0, h); words(at(o, z), 'fingerposts_time', time, -x0 - wb, y0, h); }); // and, from behind, left
  });
}
/** The pen with everything moved out to z. */
const at = (o, z) => ({ poly: (mat, p) => o.poly(mat, p.map(([x, y]) => [x, y, z])) });
export const armsOf = (it) => POSTS.find((p) => p.id === it.site)?.arms ?? [];

export const types = {
  fingerpost: { size: 0.3, solid: null, each: true, // (what it is to who walks: a post like a lamp's, src/street-solids.js)
    mid(o, v, it) {
      K.lathe(o, 'fingerposts_post', [[0.1, 0], [0.1, 0.03], [F.r, 0.09], [F.r, F.top], [F.r + 0.02, F.top + 0.02], [0.03, F.top + 0.07], [0, F.top + 0.08]], { n: 10 });
      for (const [k, a] of armsOf(it).entries()) { const y = F.low + k * F.step; K.lathe(o, 'fingerposts_ring', [[F.r + 0.014, y - 0.075], [F.r + 0.014, y + 0.075]], { n: 10 }); arm(o, k, a, true); }
    },
    far(o, v, it) {
      K.box(o, 'fingerposts_post', F.r * 1.8, F.top + 0.05, F.r * 1.8, { bevel: 0 });
      for (const [k, a] of armsOf(it).entries()) arm(o, k, a, false);
    } },
};

/** The places are worked out: free, level, out of everybody's way. Whether they still are is what tools/test_walk_times.mjs asks. */
export function place(P) { for (const p of POSTS) P.add('fingerpost', p.x, p.z, 0, 0, { site: p.id }); }

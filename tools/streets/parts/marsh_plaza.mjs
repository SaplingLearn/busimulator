// Marsh Plaza close up (src/marsh-plaza.js has the plan): the seal before the chapel, bronze lying in slate, and the beds beside
// the steps: their stone edge, low planting. The real seal's stone, metal, rings, studs and scrolls; the picture in its middle and
// the words are our own (CLAUDE.md: no arms, no seal, no name of the real university).
import { leaf, tuft } from '../plants.mjs';
import { rand } from '../site.mjs';
import * as K from '../kit.mjs';
import { LETTERS } from '../../../src/print-letters.js';
import { BENCHES, BOOK, HEAD, PLAN, RINGS, SCROLL, SEAL, STUDS, SUN, WORDS, at, rays, uv } from '../../../src/marsh-plaza.js';

export const id = 'marsh_plaza', order = 27, budget = 8000;
export const materials = {
  marsh_plaza_slate: { color: 0x474a52, kind: 'stone', vary: 0 }, marsh_plaza_joint: { color: 0x26262a, kind: 'plain', vary: 0 },
  marsh_plaza_bronze: { color: 0xb0906e, kind: 'metal', vary: 0 },    // rubbed by feet: the big pieces in the middle
  marsh_plaza_page: { color: 0x83694c, kind: 'metal', vary: 0 },
  marsh_plaza_letter: { color: 0xa39a7e, kind: 'metal', vary: 0 },    // rings, scrolls, letters: half green
  marsh_plaza_patina: { color: 0x64897b, kind: 'metal', vary: 0 },    // the edges, where no foot comes
  marsh_plaza_edge: { color: 0xc2b3a8, kind: 'stone', vary: 0.06 },
  marsh_plaza_leaf: { color: 0x55794a, kind: 'leaf', vary: 0.16 }, marsh_plaza_leaf2: { color: 0x7c9a5c, kind: 'leaf', vary: 0.16 }, marsh_plaza_flower: { color: 0xe0b53c, kind: 'leaf', vary: 0.1 },
};
const STONE = 0.004, LOW = 0.009, LINE = 0.0125, HIGH = 0.013, OVER = 0.0165; // m over the paving: slate, sun, lines and letters, book, lines on the page
const [SLATE, JOINT, BRONZE, PAGE, LETTER, PATINA, EDGE] = Object.keys(materials);

// All below is drawn in the plan's own [x, y]: x to the right, y towards the chapel. In the item's frame that is (x, height, -y).
const area = (p) => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return a / 2; };
const ccw = (p) => (area(p) < 0 ? [...p].reverse() : p);
const lie = (p, y) => p.map(([a, b]) => [a, y, -b]);
/** What of the convex outline p lies outside the convex outline q, in convex pieces. */
function without(p, q) {
  const out = [];
  for (let i = 0; i < q.length && p.length; i++) {
    const a = q[i], b = q[(i + 1) % q.length], side = (c) => ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]), inn = [], off = [];
    p.forEach((c, k) => {
      const d = p[(k + 1) % p.length], u = side(c), v = side(d); (u >= 0 ? inn : off).push(c);
      if (u * v < 0) { const m = [c[0] + ((d[0] - c[0]) * u) / (u - v), c[1] + ((d[1] - c[1]) * u) / (u - v)]; inn.push(m); off.push(m); }
    });
    if (off.length > 2 && area(off) > 4e-7) out.push(off);
    p = inn;
  }
  return p.length > 2 && area(p) > 4e-7 ? out : null; // null: they do not meet
}
let laid = []; // the level faces so far, [outline, height, box]: what comes later at the same height leaves out what is there
function flat(o, mat, p, y) {
  p = ccw(p); let rest = [p];
  const box = (r) => [Math.min(...r.map((c) => c[0])), Math.max(...r.map((c) => c[0])), Math.min(...r.map((c) => c[1])), Math.max(...r.map((c) => c[1]))], b = box(p);
  for (const [q, h, c] of laid) if (h === y && b[0] < c[1] && b[1] > c[0] && b[2] < c[3] && b[3] > c[2]) rest = rest.flatMap((r) => without(r, q) ?? [r]);
  laid.push([p, y, b]);
  for (const r of rest) { const l = r.filter((c, i) => { const d = r[(i + 1) % r.length]; return Math.hypot(c[0] - d[0], c[1] - d[1]) > 2e-4; }); if (l.length > 2 && area(l) > 4e-7) o.poly(mat, lie(l, y)); }
}
/** The slope round a convex outline, from its edge at height y down to the stone, b wide. */
function skirt(o, p, y, b) {
  p = ccw(p); const n = p.length;
  const out = p.map((q, i) => {
    const a = p[(i + n - 1) % n], c = p[(i + 1) % n], l1 = Math.hypot(q[0] - a[0], q[1] - a[1]), l2 = Math.hypot(c[0] - q[0], c[1] - q[1]);
    const n1 = [(q[1] - a[1]) / l1, (a[0] - q[0]) / l1], n2 = [(c[1] - q[1]) / l2, (q[0] - c[0]) / l2], k = b / Math.max(0.4, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [q[0] + (n1[0] + n2[0]) * k, q[1] + (n1[1] + n2[1]) * k];
  });
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; o.quad(PATINA, [out[i][0], STONE, -out[i][1]], [out[j][0], STONE, -out[j][1]], [p[j][0], y, -p[j][1]], [p[i][0], y, -p[i][1]]); }
}
const raised = (o, mat, p, y, b = 0.004) => { flat(o, mat, p, y); skirt(o, p, y, b); };
/** A bar of bronze along points, w to each side, mitred, sloping down on both sides. */
function wire(o, pts, w, closed = false, mat = LETTER, y = LINE, b = 0.006) {
  const n = pts.length, m = closed ? n : n - 1, dir = (i) => { const a = pts[i], c = pts[(i + 1) % n], l = Math.hypot(c[0] - a[0], c[1] - a[1]); return [(c[0] - a[0]) / l, (c[1] - a[1]) / l]; };
  const row = pts.map((q, i) => { const e = dir(closed || i < n - 1 ? i : n - 2), d = i || closed ? dir((i + n - 1) % n) : e, k = 1 / Math.max(0.5, 1 + d[0] * e[0] + d[1] * e[1]), s = [-(d[1] + e[1]) * k, (d[0] + e[0]) * k]; return [w + b, w, -w, -w - b].map((t) => [q[0] + s[0] * t, q[1] + s[1] * t]); });
  const P = (q, h) => [q[0], h, -q[1]];
  for (let i = 0; i < m; i++) {
    const a = row[i], c = row[(i + 1) % n];
    o.quad(PATINA, P(a[1], y), P(c[1], y), P(c[0], STONE), P(a[0], STONE));
    flat(o, mat, [a[2], c[2], c[1], a[1]], y);
    o.quad(PATINA, P(a[3], STONE), P(c[3], STONE), P(c[2], y), P(a[2], y));
  }
}
const polar = (r, a) => [r * Math.cos(a), r * Math.sin(a)], arc = (r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => polar(r, a0 + ((a1 - a0) * i) / n));

// ---- the words: the strokes of src/print-letters.js as raised bronze, bent round the seal -----------------------------------------
const WEIGHT = 0.15;
/** Keep what of a convex outline lies between y 0 and h. */
function level(p, h) {
  for (const [s, c] of [[1, 0], [-1, -h]]) { const o = []; p.forEach((q, i) => { const w = p[(i + 1) % p.length], a = s * q[1] - c, b = s * w[1] - c; if (a >= 0) o.push(q); if (a * b < 0) o.push([q[0] + ((w[0] - q[0]) * a) / (a - b), q[1] + ((w[1] - q[1]) * a) / (a - b)]); }); p = o; }
  return p.filter((q, i) => { const w = p[(i + 1) % p.length]; return Math.hypot(q[0] - w[0], q[1] - w[1]) > 1e-4; });
}
/** Outlines of one letter h high, its foot at y = 0, and its width. */
export function letter(c, h) {
  const [share, ...strokes] = LETTERS[c], w = share * h, t = WEIGHT * h, X = (u) => t / 2 + u * Math.max(0, w - t), Y = (v) => h - t / 2 - v * (h - t), out = [];
  for (const s of strokes) {
    const closed = s[0] === 'o', p = (closed ? s.slice(1) : s).map(([u, v, r]) => [X(u), Y(v), r]), n = p.length, line = [], R = Math.min(w * 0.36, h * 0.2);
    p.forEach((q, i) => {
      if (!q[2] || (!closed && (i === 0 || i === n - 1))) { line.push([q[0], q[1]]); return; }
      const a = p[(i + n - 1) % n], b = p[(i + 1) % n], la = Math.hypot(a[0] - q[0], a[1] - q[1]), lb = Math.hypot(b[0] - q[0], b[1] - q[1]), r = Math.min(R, la / 2.05, lb / 2.05);
      const A = [q[0] + ((a[0] - q[0]) * r) / la, q[1] + ((a[1] - q[1]) * r) / la], B = [q[0] + ((b[0] - q[0]) * r) / lb, q[1] + ((b[1] - q[1]) * r) / lb];
      line.push(A, [0.25 * A[0] + 0.5 * q[0] + 0.25 * B[0], 0.25 * A[1] + 0.5 * q[1] + 0.25 * B[1]], B);
    });
    const m = line.length, end = closed ? m : m - 1;
    for (let i = 0; i < end; i++) {
      const a = line[i], b = line[(i + 1) % m], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-4) continue;
      const ux = ((b[0] - a[0]) / l) * (t / 2), uy = ((b[1] - a[1]) / l) * (t / 2), e0 = closed || i ? 0.35 : 1, e1 = closed || i < end - 1 ? 0.35 : 1; // (a square end; at a knee the next piece runs into it)
      out.push(level([[a[0] - ux * e0 + uy, a[1] - uy * e0 - ux], [b[0] + ux * e1 + uy, b[1] + uy * e1 - ux], [b[0] + ux * e1 - uy, b[1] + uy * e1 + ux], [a[0] - ux * e0 - uy, a[1] - uy * e0 + ux]], h));
    }
  }
  return { w, out: out.filter((p) => p.length > 2 && Math.abs(area(p)) > 1e-7) };
}
function words(o, { text, up, h, gap }) {
  const step = [...text].map((c) => (c === '·' ? 0.24 * h : LETTERS[c][0] * h)), long = step.reduce((a, b) => a + b, 0) + gap * (text.length - 1), mid = (SCROLL.r0 + SCROLL.r1) / 2;
  const bend = up ? ([s, y]) => polar(mid - h / 2 + y, Math.PI / 2 + (long / 2 - s) / mid) : ([s, y]) => polar(mid + h / 2 - y, -Math.PI / 2 + (s - long / 2) / mid);
  let s = 0;
  [...text].forEach((c, i) => {
    const shapes = c === '·' ? [[[0, h / 2], [step[i] / 2, h * 0.38], [step[i], h / 2], [step[i] / 2, h * 0.62]]] : c === ' ' ? [] : letter(c, h).out;
    for (const p of shapes) raised(o, LETTER, p.map(([a, b]) => bend([a + s, b])), LINE, 0.003);
    s += step[i] + gap;
  });
}
/** A scroll: its outline, and at each end the piece that is folded back and ends in a swallow's tail. */
function scroll(o, mid, half) {
  const { r0, r1, line } = SCROLL, n = Math.round(half * 20);
  wire(o, [...arc(r0, mid - half, mid + half, n), ...arc(r1, mid + half, mid - half, n)], line, true);
  const dr = -0.1;
  for (const s of [-1, 1]) {
    const a = mid + s * half, p = (r, d) => polar(r, a + s * d);
    wire(o, [p(r0, 0.0), p(r0 + dr, -0.05), p(r0 + dr, 0.17), p((r0 + r1) / 2 + dr, 0.12), p(r1 + dr, 0.17), p(r1 + dr, 0.012)], line * 0.8);
  }
}

function seal(o) {
  laid = [];
  const R = SEAL.r, n = 64, g = 0.003, H = Math.PI / 2;
  flat(o, JOINT, arc(R + 0.008, 0, 2 * Math.PI * (1 - 1 / n), n - 1), 0.001);
  // three stones, as in the real one: one above, two below
  const a = Math.asin(g / R), half = arc(R, a, Math.PI - a, n / 2), q = [[-g, -g], ...arc(R, Math.PI + a, 3 * H - a, n / 4)];
  flat(o, SLATE, half, STONE); flat(o, SLATE, q, STONE); flat(o, SLATE, q.map(([x, y]) => [-x, y]), STONE);
  for (const [r, w] of RINGS) wire(o, arc(r, 0, 2 * Math.PI * (1 - 1 / n), n - 1), w, true);
  for (let k = 0; k < STUDS.n; k++) { const t = H + (k / STUDS.n) * 2 * Math.PI, [x, y] = polar(STUDS.r, t), e = STUDS.half * 0.72; raised(o, LETTER, [polar(STUDS.r + e, t), [x - Math.sin(t) * e, y + Math.cos(t) * e], polar(STUDS.r - e, t), [x + Math.sin(t) * e, y - Math.cos(t) * e]], LINE, 0.003); }
  scroll(o, H, SCROLL.up); scroll(o, -H, SCROLL.down);
  for (const w of WORDS) words(o, w);
  // the sun behind the book
  raised(o, BRONZE, arc(SUN.r, 0, Math.PI, 14).map(([x, y]) => [x, y + SUN.y]), LOW);
  for (const [t, r0, r1] of rays()) { const c = Math.cos(t), d = Math.sin(t), w = SUN.wide / 2; raised(o, BRONZE, [[c * r0 - d * w, SUN.y + d * r0 + c * w], [c * r0 + d * w, SUN.y + d * r0 - c * w], [c * r1, SUN.y + d * r1]], LOW); }
  const pairs = (p) => p.reduce((l, v, i) => (i & 1 ? l[l.length - 1].push(v) : l.push([v]), l), []);
  for (const s of [-1, 1]) {
    const turn = (p) => pairs(p).map(([x, y]) => [x * s, y]);
    for (const p of BOOK.leaf) raised(o, BRONZE, turn(p), HIGH);
    for (const p of BOOK.cover) raised(o, LETTER, turn(p), LINE);
    const [x0, x1, t] = BOOK.line; // lines of writing: they follow the page's bend
    const lift = (x) => (x < 0.2 ? -0.05 * ((0.2 - x) / 0.2) : x > 0.42 ? -0.06 * ((x - 0.42) / 0.28) : 0);
    for (const y of BOOK.lines) for (const [a0, b0] of [[x0, 0.2], [0.2, 0.42], [0.42, x1]]) flat(o, PAGE, [[a0 * s, y + lift(a0)], [b0 * s, y + lift(b0)], [b0 * s, y + lift(b0) - t], [a0 * s, y + lift(a0) - t]], OVER);
  }
}

export function build(S, out) {
  out.at(SEAL.x, SEAL.z, HEAD, seal);
  // the beds' edge: stones 1.2 m long, 10 cm over the paving; the bench on the front stands in its line
  const B = PLAN.bed, W = 0.15, L = 1.2, put = (u, v, fn, turn = 0) => { const [x, z] = at(u, v); out.stand(x, z, HEAD + turn, fn); };
  const benches = BENCHES.map((b) => [...uv(b.x, b.z), b.v ? 0.62 : 1.4]);
  for (const s of [-1, 1]) {
    const stone = (u, v, turn) => { if (!benches.some(([a, b, r]) => Math.abs(a - u) < (turn ? 0.5 : r + L / 2 - 0.05) && Math.abs(b - v) < (turn ? r + L / 2 - 0.05 : 0.5))) put(u, v, (o) => K.box(o, EDGE, L - 0.008, 0.1, W, { bevel: 0.01 }), turn); };
    for (let k = 0; k < 7; k++) stone(s * (B.in + L * (k + 0.5)), B.front + W / 2, 0);
    for (let k = 0; k < 4; k++) stone(s * (B.out - W / 2), B.front + L * (k + 0.5), Math.PI / 2);
    // low planting along the front, and between the bushes; yellow flowers near the steps
    for (let k = 0; k < 90; k++) {
      const u = B.in + 0.3 + 3.2 * rand(id, s, k, 'u'), v = B.front + 0.3 + 1.9 * rand(id, s, k, 'v') ** 1.5, [x, z] = at(s * u, v);
      if (S.trees.some((t) => Math.hypot(t.x - x, t.z - z) < 0.4)) continue;
      const bloom = u < 5.6 && v < B.front + 0.9 && k % 3 === 0;
      put(s * u, v, (o) => {
        tuft(o, ['marsh_plaza_leaf', 'marsh_plaza_leaf2'], k % 5, 0.2, 0.12);
        if (bloom) for (let i = 0; i < 4; i++) leaf(o, 'marsh_plaza_flower', [0.09 * Math.cos(i * 1.7), 0.17 + 0.02 * i, 0.09 * Math.sin(i * 1.7)], [0.3 * Math.cos(i * 2.1), 1, 0.3 * Math.sin(i * 2.1)], 0.07, i, 0.9);
      }, (k % 12) * 0.5236);
    }
  }
}

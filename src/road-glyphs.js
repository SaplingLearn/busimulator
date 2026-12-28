// Arrows, plain words, bicycles and the like as painted on the road, in metres, [x to the right, y forwards],
// y = 0 the end a driver reaches first. Pure. The shapes are those of the federal manual (Standard Highway Signs,
// pavement markings), read off a state's public edition of its sheets on their grid of 4 inches: letters 16 inches wide
// and 8 feet long, so that from a car they look upright; the turning part of an arrow bends; the bicycle has its rider with
// a helmet, as on the city's own sheet (docs/streets/markings_covers.md 1c).
//
//   glyph(name) -> { shapes, polys, w, h }
//     arrow_s arrow_l arrow_r arrow_sl arrow_sr arrow_lr · bike · bike_arrow
//     chevrons (above a bike: a shared lane) · wheelchair · tooth · word:ONLY (capitals of LETTERS)
//     shapes: [{ ring: [x, y, ...], holes: [[...]] }], their union is the paint; polys: the same in triangles
//   glyphSheet(names) -> { n, m, texel, data, cells: { name: { u, v, w, h, x0, y0, flip } } }
//     every glyph once in a sheet (n x m, two bytes each): how far it is to the edge of the paint, and the share of
//     paint. A sign on the road is one rectangle with a piece of it (src/markings.js, PAINT_GLSL in src/street-paint.js).
import earcut from 'three/src/extras/lib/earcut.js';

const cache = new Map();
const U = 0.1016, TAU = Math.PI * 2;
const area = (p) => { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; return a / 2; };
const turned = (p) => { const o = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]); return o; };
const arc = (cx, cy, rx, ry, a0, a1, n = 8, e = 1) => { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n, c = Math.cos(a), s = Math.sin(a); o.push(cx + Math.sign(c) * Math.abs(c) ** e * rx, cy + Math.sign(s) * Math.abs(s) ** e * ry); } return o; };
const ellipse = (cx, cy, rx, ry, n = 20) => arc(cx, cy, rx, ry, 0, TAU * (1 - 1 / n), n - 1);
const shape = (ring, ...holes) => ({ ring, holes });
/** a stroke through the points, w wide, with round ends and knees */
const stroke = (w, ...p) => {
  const o = [];
  for (let i = 0; i + 3 < p.length; i += 2) { const a = Math.atan2(p[i + 3] - p[i + 1], p[i + 2] - p[i]); o.push(shape([...arc(p[i], p[i + 1], w / 2, w / 2, a + Math.PI / 2, a + Math.PI * 1.5, 3), ...arc(p[i + 2], p[i + 3], w / 2, w / 2, a - Math.PI / 2, a + Math.PI / 2, 3)])); }
  return o;
};
const map = (list, f) => list.map(({ ring, holes }) => { const g = (p) => { const o = []; for (let i = 0; i < p.length; i += 2) o.push(...f(p[i], p[i + 1])); return o; }; return shape(g(ring), ...holes.map(g)); });
const mirror = (list) => map(list, (x, y) => [-x, y]);

// ---- letters: 4 units wide, 25 long; uprights 1 unit, level strokes 4: seen from a car both look alike -----------------------
const H = Math.PI / 2;
const LETTERS = {
  B: [shape([0, 0, ...arc(2, 6.6, 2, 6.6, -H, 0, 6), 4, 10.4, 3.1, 12.9, 4, 15.4, ...arc(2, 18.8, 2, 6.2, 0, H, 6), 0, 25], [1, 4, ...arc(1.9, 6.6, 1.1, 2.6, -H, 0, 4), ...arc(1.9, 8.4, 1.1, 2.6, 0, H, 4), 1, 11], [1, 15, ...arc(1.9, 17.2, 1.1, 2.2, -H, 0, 4), ...arc(1.9, 18.8, 1.1, 2.2, 0, H, 4), 1, 21])],
  L: [shape([0, 0, 4, 0, 4, 4, 1, 4, 1, 25, 0, 25])],
  N: [shape([0, 0, 1, 0, 1, 16, 3, 0, 4, 0, 4, 25, 3, 25, 3, 9.1, 1, 25, 0, 25])],
  O: [shape(arc(2, 12.5, 2, 12.5, 0, TAU * 31 / 32, 31, 2 / 2.4), arc(2, 12.5, 1, 8.5, 0, TAU * 23 / 24, 23, 2 / 2.4))],
  P: [shape([0, 0, 1, 0, 1, 9, ...arc(2, 15.2, 2, 6.2, -H, 0, 6), ...arc(2, 18.8, 2, 6.2, 0, H, 6), 0, 25], [1, 13, ...arc(1.9, 15.4, 1.1, 2.4, -H, 0, 4), ...arc(1.9, 18.6, 1.1, 2.4, 0, H, 4), 1, 21])],
  S: [shape([3, 18, 4, 19, ...arc(2, 19, 2, 6, 0.1, Math.PI, 10), 0, 14.5, 0.15, 13.2, 0.6, 11.6, 1.6, 9.7, 2.5, 8.2, 2.9, 7.2, 3, 6.5, ...arc(2, 6.5, 1, 2.5, -0.1, -Math.PI, 7), 1, 7, 0, 6, ...arc(2, 6, 2, 6, -Math.PI, 0, 10), 4, 10.7, 3.85, 11.9, 3.4, 13.3, 2.4, 15.2, 1.5, 16.8, 1.1, 17.8, 1, 18.5, ...arc(2, 18.5, 1, 2.5, Math.PI, 0, 7)])],
  T: [shape([1.5, 0, 2.5, 0, 2.5, 21, 4, 21, 4, 25, 0, 25, 0, 21, 1.5, 21])],
  U: [shape([0, 25, ...arc(2, 8, 2, 8, Math.PI, TAU, 12), 4, 25, 3, 25, ...arc(2, 7.5, 1, 3.5, 0, -Math.PI, 8), 1, 25])],
  Y: [shape([1.5, 0, 2.5, 0, 2.5, 10, 4, 25, 3, 25, 2, 15.2, 1, 25, 0, 25, 1.5, 10])],
};
const LONG = 2.44, GAP = 1; // metres; units between two letters

// ---- arrows ------------------------------------------------------------------------------------------------------
const straight = () => [shape([-0.155, 0, 0.155, 0, 0.155, 1.342, 0.525, 1.098, 0, LONG, -0.525, 1.098, -0.155, 1.342])];
const TURN = [0, 0, 3.1, 0, 3.1, 5.9, 3.7, 8, 5, 10, 6.7, 11.3, 8.9, 12, 12.3, 12, 11.3, 5, 19.5, 16, 10.3, 24, 12.3, 17, 9.7, 17, 7, 16.6, 5, 15.7, 3, 14.2, 1.2, 12, 0, 9.7];
const THROUGH = [0, 0, 3, 0, 3, 6, 3.4, 7.8, 4.5, 9.8, 6.5, 11.4, 8.5, 12, 12, 12, 11, 5, 19, 16, 10, 24, 12, 17, 9.3, 17, 7, 16.7, 4.8, 15.7, 3, 14.5, 3, 26, 6.5, 23, 1.5, 39, -3.5, 23, 0, 26];
const inUnits = (p, dx, kx = 1) => p.map((v, i) => (i % 2 ? v * U : (v - dx) * kx * U));

function build(name) {
  if (name.startsWith('word:')) {
    const t = name.slice(5), W = t.length * 4 + (t.length - 1) * GAP;
    return [...t].flatMap((ch, i) => map(LETTERS[ch], (x, y) => [(x + i * (4 + GAP) - W / 2) * U, (y * LONG) / 25]));
  }
  switch (name) {
    case 'arrow_s': return straight();
    case 'arrow_r': return [shape(inUnits(TURN, 9.75))];
    case 'arrow_sr': return [shape(inUnits(THROUGH, 7.75))];
    case 'arrow_l': case 'arrow_sl': return mirror(build(name.replace('l', 'r')));
    case 'arrow_lr': { const r = inUnits(TURN, 1.55, 0.62); for (let i = 0; i < r.length; i += 2) if (r[i] < 0 || (r[i] === 0 && i)) r[i] = 0; return [shape(r), ...mirror([shape(r)])]; }
    // two wheels, the frame, a rider bent over the bars, a helmet; 1.02 wide, 1.83 long
    case 'bike': {
      const wheel = (x) => shape(ellipse(x, 0.42, 0.24, 0.42, 16), turned(ellipse(x, 0.42, 0.17, 0.335, 16)));
      return [wheel(-0.27), wheel(0.27), ...stroke(0.055, -0.27, 0.42, -0.03, 0.4, 0.17, 0.9, -0.11, 0.87, -0.27, 0.42), ...stroke(0.055, -0.03, 0.4, -0.12, 0.92), ...stroke(0.055, 0.27, 0.42, 0.16, 1.0, 0.27, 1.05),
        ...stroke(0.085, 0.0, 0.42, 0.1, 0.8, -0.11, 1.02), ...stroke(0.15, -0.09, 1.02, 0.07, 1.38), ...stroke(0.07, 0.08, 1.38, 0.19, 1.16, 0.27, 1.06), shape(ellipse(0.17, 1.6, 0.085, 0.12, 10)),
        shape([...arc(0.15, 1.65, 0.145, 0.18, 0, Math.PI, 8), -0.02, 1.62, 0.31, 1.62])];
    }
    case 'bike_arrow': return [shape([-0.066, 0, 0.066, 0, 0.066, 1.128, 0.28, 1.077, 0, 1.83, -0.28, 1.077, -0.066, 1.128])];
    case 'chevrons': return [27.9, 25.6].map((top, i) => { const y = (u) => u * U - 1.95, [a, b, c] = i ? [24.5, 21.1, 20] : [26.7, 23.4, 22.4], x = 3.75 * U; return shape([0, y(a), x, y(c), x, y(b), 0, y(top), -x, y(b), -x, y(c)]); });
    case 'wheelchair': return [shape(ellipse(-0.1, 1.0, 0.09, 0.09, 14)), ...stroke(0.1, -0.09, 0.8, -0.05, 0.5, 0.2, 0.5, 0.32, 0.17, 0.42, 0.21), ...stroke(0.07, -0.07, 0.68, 0.17, 0.68), shape([...arc(0.0, 0.34, 0.33, 0.33, Math.PI * 0.66, Math.PI * 1.94, 20), ...arc(0.0, 0.34, 0.255, 0.255, Math.PI * 1.94, Math.PI * 0.66, 20)])];
    case 'tooth': return [shape([-0.15, 0.46, 0, 0, 0.15, 0.46])];
    default: throw new Error(`no glyph ${name}`);
  }
}

/** every triangle counter-clockwise (x right, y forwards) */
export function glyph(name) {
  let g = cache.get(name);
  if (!g) {
    const shapes = build(name).map(({ ring, holes }) => shape(area(ring) < 0 ? turned(ring) : ring, ...holes.map((p) => (area(p) > 0 ? turned(p) : p)))), polys = [];
    let w = 0, h = 0;
    for (const { ring, holes } of shapes) {
      const all = [ring, ...holes].flat(), starts = []; let n = ring.length / 2; for (const p of holes) { starts.push(n); n += p.length / 2; }
      const t = earcut(all, starts, 2);
      for (let i = 0; i < t.length; i += 3) { const p = [t[i], t[i + 1], t[i + 2]].flatMap((k) => [all[2 * k], all[2 * k + 1]]), a = area(p); if (Math.abs(a) > 1e-7) polys.push(a > 0 ? p : turned(p)); }
      for (let i = 0; i < ring.length; i += 2) { w = Math.max(w, Math.abs(ring[i])); h = Math.max(h, ring[i + 1]); }
    }
    cache.set(name, (g = { shapes, polys, w: w * 2, h }));
  }
  return g;
}

// ---- the sheet ------------------------------------------------------------------------------------------------------
export const SHEET = { n: 512, m: 608, texel: 1 / 64, reach: 0.12, pad: 0.125 }; // texels across and up; metres of a texel; the farthest distance it knows; empty rim round a glyph
const FINE = 4; // the outlines are drawn so many times finer, and measured there
const TWIN = { arrow_l: 'arrow_r', arrow_sl: 'arrow_sr' }; // the same piece of the sheet, the other way round

export function glyphSheet(names) {
  const { n, m, texel, reach, pad } = SHEET, data = new Uint8Array(n * m * 2), cells = {};
  const own = names.filter((k) => !TWIN[k]).map((name) => { const g = glyph(name); return { name, g, tw: Math.ceil((g.w + 2 * pad) / texel), th: Math.ceil((g.h + 2 * pad) / texel) }; }).sort((a, b) => b.th - a.th || b.tw - a.tw);
  let x = 0, y = 0, row = 0;
  for (const { name, g, tw, th } of own) {
    if (x + tw > n) { x = 0; y += row; row = 0; }
    if (y + th > m) throw new Error('road glyphs: the sheet is full');
    const x0 = (-tw * texel) / 2, y0 = -pad, W = tw * FINE, Hh = th * FINE, s = texel / FINE, ink = new Uint8Array(W * Hh);
    for (const { ring, holes } of g.shapes) for (let j = 0; j < Hh; j++) { // even-odd along each line, the shapes laid over each other
      const py = y0 + (j + 0.5) * s, at = [];
      for (const p of [ring, ...holes]) for (let i = 0, k = p.length - 2; i < p.length; k = i, i += 2) if (p[i + 1] > py !== p[k + 1] > py) at.push(p[i] + ((py - p[i + 1]) * (p[k] - p[i])) / (p[k + 1] - p[i + 1]));
      at.sort((a, b) => a - b);
      for (let i = 0; i + 1 < at.length; i += 2) for (let k = Math.max(0, Math.ceil((at[i] - x0) / s - 0.5)), e = Math.min(W - 1, Math.floor((at[i + 1] - x0) / s - 0.5)); k <= e; k++) ink[j * W + k] = 1;
    }
    const out = far(ink, W, Hh, 1), in_ = far(ink, W, Hh, 0);
    for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
      let d = 0, on = 0; for (let b = 0; b < FINE; b++) for (let a = 0; a < FINE; a++) { const k = (j * FINE + b) * W + i * FINE + a; on += ink[k]; d += ink[k] ? in_[k] - 0.5 : 0.5 - out[k]; }
      const o = ((y + j) * n + x + i) * 2;
      data[o] = Math.round(255 * Math.min(1, Math.max(0, 0.5 + (d / FINE ** 2) * s / (2 * reach)))); data[o + 1] = Math.round((255 * on) / FINE ** 2);
    }
    cells[name] = { u: x / n, v: y / m, w: tw / n, h: th / m, x0, y0, flip: false };
    x += tw; row = Math.max(row, th);
  }
  for (const k of names) if (TWIN[k]) cells[k] = { ...cells[TWIN[k]], flip: true };
  return { n, m, texel, data, cells };
}
/** Fine texels from each to the nearest one that is `what` (exact, by parabolas: Felzenszwalb and Huttenlocher). */
function far(ink, W, Hh, what) {
  const INF = 1e12, f = new Float64Array(W * Hh); for (let i = 0; i < f.length; i++) f[i] = ink[i] === what ? 0 : INF;
  const m = Math.max(W, Hh), v = new Int32Array(m), z = new Float64Array(m + 1), d = new Float64Array(m);
  const pass = (o, step, n) => {
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < n; q++) {
      let s; for (;;) { const p = v[k]; s = (f[o + q * step] + q * q - f[o + p * step] - p * p) / (2 * q - 2 * p); if (s > z[k] || k === 0) break; k--; }
      if (s <= z[k]) { v[k] = q; z[k] = -INF; } else { v[++k] = q; z[k] = s; } z[k + 1] = INF;
    }
    k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + f[o + v[k] * step]; }
    for (let q = 0; q < n; q++) f[o + q * step] = d[q];
  };
  for (let x = 0; x < W; x++) pass(x, W, Hh);
  for (let y = 0; y < Hh; y++) pass(y * W, 1, W);
  return f.map(Math.sqrt);
}

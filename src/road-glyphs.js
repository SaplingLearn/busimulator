// Arrows, plain words, bicycles and the like as painted on the road: convex polygons in metres,
// [x to the right, y forwards], y = 0 the end a driver reaches first. Pure; the shapes are drawn from the
// sizes in the city's sheets (docs/streets/markings_covers.md 1c), nothing is traced.
//
//   glyph(name) -> { polys: [[x, y, x, y, ...], ...], w, h }
//     arrow_s arrow_l arrow_r arrow_sl arrow_sr arrow_lr · bike (rider and wheels) · bike_arrow
//     chevrons (above a bike: a shared lane) · wheelchair · tooth · word:ONLY (capitals of LETTERS)
const cache = new Map();
const rect = (x0, y0, x1, y1) => [x0, y0, x1, y0, x1, y1, x0, y1];
/** a stroke from a to b, w wide */
const bar = (ax, ay, bx, by, w) => { const L = Math.hypot(bx - ax, by - ay) || 1, nx = (-(by - ay) / L) * w / 2, ny = ((bx - ax) / L) * w / 2; return [ax - nx, ay - ny, bx - nx, by - ny, bx + nx, by + ny, ax + nx, ay + ny]; };
const ringOf = (cx, cy, rx, ry, w, n = 12, a0 = 0, a1 = Math.PI * 2) => { const o = []; for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n, k = 1 - w / rx, m = 1 - w * 1.2 / ry; o.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * m, cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, cx + Math.cos(b) * rx, cy + Math.sin(b) * ry, cx + Math.cos(b) * rx * k, cy + Math.sin(b) * ry * m]); } return o; };
const disc = (cx, cy, rx, ry, n = 10) => { const o = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; o.push(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry); } return o; };
const mirror = (list) => list.map((p) => { const o = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(-p[i], p[i + 1]); return o; });

const SHAFT = 0.15;
const straight = () => [rect(-SHAFT / 2, 0, SHAFT / 2, 1.6), [-0.31, 1.5, 0.31, 1.5, 0, 2.44]];
/** the turning part: leaves the shaft at `y`, bends to the right */
const turn = (y) => [bar(0, y, 0.12, y + 0.42, SHAFT), bar(0.1, y + 0.36, 0.42, y + 0.62, 0.2), [0.36, y + 0.22, 0.98, y + 0.68, 0.36, y + 1.14]];
const LETTERS = {
  B: [rect(0, 0, 0.12, 1), rect(0.12, 0, 0.42, 0.09), rect(0.12, 0.46, 0.42, 0.55), rect(0.12, 0.91, 0.42, 1), rect(0.36, 0.09, 0.5, 0.46), rect(0.36, 0.55, 0.48, 0.91)],
  L: [rect(0, 0, 0.12, 1), rect(0.12, 0, 0.48, 0.09)],
  N: [rect(0, 0, 0.12, 1), rect(0.38, 0, 0.5, 1), [0.12, 1, 0.12, 0.72, 0.38, 0, 0.38, 0.28]],
  O: [rect(0, 0.07, 0.12, 0.93), rect(0.38, 0.07, 0.5, 0.93), rect(0.06, 0, 0.44, 0.09), rect(0.06, 0.91, 0.44, 1)],
  P: [rect(0, 0, 0.12, 1), rect(0.12, 0.44, 0.44, 0.53), rect(0.12, 0.91, 0.44, 1), rect(0.38, 0.53, 0.5, 0.91)],
  S: [rect(0, 0, 0.44, 0.09), rect(0.38, 0.09, 0.5, 0.46), rect(0.06, 0.46, 0.44, 0.55), rect(0, 0.55, 0.12, 0.91), rect(0.06, 0.91, 0.5, 1)],
  T: [rect(0.19, 0, 0.31, 0.91), rect(0, 0.91, 0.5, 1)],
  U: [rect(0, 0.07, 0.12, 1), rect(0.38, 0.07, 0.5, 1), rect(0.06, 0, 0.44, 0.09)],
  Y: [rect(0.19, 0, 0.31, 0.46), [0.19, 0.46, 0.31, 0.46, 0.12, 1, 0, 1], [0.19, 0.46, 0.31, 0.46, 0.5, 1, 0.38, 1]],
};
const WORD = { h: 2.44, w: 0.42, gap: 0.12 };

function build(name) {
  if (name.startsWith('word:')) {
    const t = name.slice(5), n = t.length, W = n * WORD.w + (n - 1) * WORD.gap, o = [];
    [...t].forEach((ch, i) => { for (const p of LETTERS[ch] ?? []) o.push(p.map((v, k) => (k % 2 ? v * WORD.h : v * 2 * WORD.w + i * (WORD.w + WORD.gap) - W / 2))); });
    return o;
  }
  switch (name) {
    case 'arrow_s': return straight();
    case 'arrow_r': return [rect(-SHAFT / 2, 0, SHAFT / 2, 1.32), ...turn(1.3)];
    case 'arrow_l': return mirror(build('arrow_r'));
    case 'arrow_sr': return [...straight(), ...turn(0.35)];
    case 'arrow_sl': return mirror(build('arrow_sr'));
    case 'arrow_lr': return [rect(-SHAFT / 2, 0, SHAFT / 2, 1.32), ...turn(1.3), ...mirror(turn(1.3))];
    // two wheels side by side, a rider with a helmet over them; 1.02 wide, 1.83 long
    case 'bike': return [...ringOf(-0.27, 0.42, 0.24, 0.42, 0.055), ...ringOf(0.27, 0.42, 0.24, 0.42, 0.055),
      bar(-0.27, 0.42, -0.08, 0.86, 0.05), bar(-0.08, 0.86, 0.2, 0.9, 0.05), bar(0.27, 0.42, 0.18, 0.98, 0.05), bar(-0.02, 0.4, 0.2, 0.88, 0.05), bar(-0.27, 0.42, -0.02, 0.4, 0.05),
      bar(-0.02, 0.36, 0.06, 0.74, 0.075), bar(0.05, 0.72, -0.12, 0.98, 0.085), bar(-0.11, 0.95, 0.05, 1.42, 0.13), bar(0.05, 1.36, 0.21, 1.04, 0.06),
      disc(0.13, 1.62, 0.1, 0.17), [0.0, 1.66, 0.27, 1.66, 0.2, 1.83, 0.06, 1.83]];
    case 'bike_arrow': return [rect(-0.05, 0, 0.05, 1.1), [-0.25, 1.0, 0.25, 1.0, 0, 1.83]];
    case 'chevrons': return [0, 0.45].flatMap((y) => [[0, y + 0.42, 0, y + 0.62, -0.5, y + 0.2, -0.5, y], [0, y + 0.42, 0.5, y, 0.5, y + 0.2, 0, y + 0.62]]);
    case 'wheelchair': return [disc(-0.08, 1.02, 0.085, 0.085), bar(-0.08, 0.92, -0.03, 0.55, 0.1), bar(-0.06, 0.75, 0.2, 0.72, 0.07), bar(-0.04, 0.55, 0.22, 0.53, 0.09), bar(0.2, 0.55, 0.32, 0.18, 0.08), bar(0.3, 0.2, 0.42, 0.24, 0.07), ...ringOf(0, 0.36, 0.33, 0.33, 0.07, 12, Math.PI * 0.72, Math.PI * 2.02)];
    case 'tooth': return [[-0.15, 0.46, 0, 0, 0.15, 0.46]];
    default: throw new Error(`no glyph ${name}`);
  }
}
/** every polygon counter-clockwise (x right, y forwards) */
export function glyph(name) {
  let g = cache.get(name);
  if (!g) {
    const polys = build(name).map((p) => { let a = 0; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; a += p[i] * p[j + 1] - p[j] * p[i + 1]; } if (a >= 0) return p; const o = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]); return o; });
    let w = 0, h = 0; for (const p of polys) for (let i = 0; i < p.length; i += 2) { w = Math.max(w, Math.abs(p[i])); h = Math.max(h, p[i + 1]); }
    cache.set(name, (g = { polys, w: w * 2, h }));
  }
  return g;
}

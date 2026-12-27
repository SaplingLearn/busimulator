// Narrow capitals made of strokes, for what src/street-prints.js paints: no font to wait for, the same on every machine.
// Each letter: its width (share of its height) and strokes; a stroke is points [x, y, round?] in a box 0..1 (y down),
// 'o' first when it is closed. Slanting ones run a little past the line and are cut off level with it.
/** Pixels of its own colour round every print of the sheet. */
export const PAD = 6;

const O = ['o', [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
const LETTERS = {
  A: [0.54, [[-0.04, 1.1], [0.42, 0], [0.58, 0], [1.04, 1.1]], [[0.24, 0.7], [0.76, 0.7]]],
  B: [0.48, ['o', [0, 0], [1, 0, 1], [1, 0.48, 1], [0, 0.48]], ['o', [0, 0.48], [1, 0.48, 1], [1, 1, 1], [0, 1]]],
  C: [0.47, [[1, 0.27], [1, 0, 1], [0, 0, 1], [0, 1, 1], [1, 1, 1], [1, 0.73]]],
  D: [0.48, ['o', [0, 0], [1, 0, 1], [1, 1, 1], [0, 1]]],
  E: [0.42, [[1, 0], [0, 0], [0, 1], [1, 1]], [[0, 0.5], [0.8, 0.5]]],
  F: [0.41, [[1, 0], [0, 0], [0, 1]], [[0, 0.52], [0.8, 0.52]]],
  G: [0.48, [[1, 0.27], [1, 0, 1], [0, 0, 1], [0, 1, 1], [1, 1, 1], [1, 0.55], [0.6, 0.55]]],
  H: [0.49, [[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 0.5], [1, 0.5]]],
  I: [0.16, [[0.5, 0], [0.5, 1]]],
  J: [0.42, [[1, 0], [1, 1, 1], [0, 1, 1], [0, 0.75]]],
  K: [0.5, [[0, 0], [0, 1]], [[1.06, -0.1], [0.12, 0.58]], [[0.36, 0.38], [1.06, 1.1]]],
  L: [0.41, [[0, 0], [0, 1], [1, 1]]],
  M: [0.64, [[0, 1], [0, 0], [0.5, 0.66], [1, 0], [1, 1]]],
  N: [0.51, [[0, 1], [0, 0], [1, 1], [1, 0]]],
  O: [0.48, O],
  P: [0.47, [[0, 1], [0, 0], [1, 0, 1], [1, 0.55, 1], [0, 0.55]]],
  Q: [0.48, O, [[0.6, 0.74], [1, 1.06]]],
  R: [0.49, [[0, 1], [0, 0], [1, 0, 1], [1, 0.52, 1], [0, 0.52]], [[0.5, 0.52], [1.04, 1.1]]],
  S: [0.46, [[1, 0.25], [1, 0, 1], [0, 0, 1], [0, 0.49, 1], [1, 0.49, 1], [1, 1, 1], [0, 1, 1], [0, 0.75]]],
  T: [0.45, [[0, 0], [1, 0]], [[0.5, 0], [0.5, 1]]],
  U: [0.48, [[0, 0], [0, 1, 1], [1, 1, 1], [1, 0]]],
  V: [0.53, [[-0.04, -0.1], [0.42, 1], [0.58, 1], [1.04, -0.1]]],
  W: [0.78, [[-0.03, -0.1], [0.24, 1], [0.5, 0.2], [0.76, 1], [1.03, -0.1]]],
  X: [0.53, [[-0.05, -0.1], [1.05, 1.1]], [[1.05, -0.1], [-0.05, 1.1]]],
  Y: [0.52, [[-0.08, -0.1], [0.5, 0.52], [1.08, -0.1]], [[0.5, 0.52], [0.5, 1]]],
  Z: [0.45, [[0, 0], [1, 0], [0, 1], [1, 1]]],
  ' ': [0.2],
};
const GAP = 0.075;

export function textWidth(text, h, wide = 1) {
  let w = 0;
  for (const c of text) w += (LETTERS[c][0] * wide + GAP) * h;
  return w - GAP * h;
}

/** Paints `text` in g.fillStyle's place with `color`: h high, its foot at y; align 0 left, 0.5 middle, 1 right of x; weight: stroke, share of h. */
export function write(g, text, x, y, h, color, { align = 0, slant = 0, weight = 0.165, wide = 1 } = {}) {
  const t = weight * h;
  g.save();
  g.translate(x - textWidth(text, h, wide) * align, y); g.transform(1, 0, -slant, 1, 0, 0);
  g.strokeStyle = color; g.lineWidth = t; g.lineCap = 'square'; g.lineJoin = 'miter'; g.miterLimit = 2.5;
  g.beginPath(); g.rect(-h, -h, textWidth(text, h, wide) + 2 * h, h); g.clip();
  let at = 0;
  for (const c of text) {
    const [w, ...strokes] = LETTERS[c], W = w * h * wide, X = (u) => at + t / 2 + u * Math.max(0, W - t), Y = (v) => -h + t / 2 + v * (h - t);
    for (const s of strokes) {
      const closed = s[0] === 'o', p = closed ? s.slice(1) : s, n = p.length, r = Math.min(W * 0.36, h * 0.2);
      g.beginPath();
      if (closed) g.moveTo((X(p[0][0]) + X(p[n - 1][0])) / 2, (Y(p[0][1]) + Y(p[n - 1][1])) / 2); else g.moveTo(X(p[0][0]), Y(p[0][1]));
      for (let i = closed ? 0 : 1; i < n; i++) {
        const [u, v, round] = p[i], q = p[(i + 1) % n];
        if (round && (closed || i + 1 < n)) g.arcTo(X(u), Y(v), X(q[0]), Y(q[1]), r); else g.lineTo(X(u), Y(v));
      }
      if (closed) g.closePath();
      g.stroke();
    }
    at += W + GAP * h;
  }
  g.restore();
}

// The outdoors seen from a room shows in one rectangle round all its panes (outRect in src/interiors.js). With one window at the left edge of the picture
// and one at the right that is the whole width, and everything behind the wall between them was drawn for nobody: from a corner of the
// 17th floor 400,000 triangles for two slits. So the widest stretch without a pane is known too, and src/culling.js leaves out what lies all in it.
//
//   const spans = createSpans(); spans.clear(); spans.add(x0, x1)       a pane that shows, left and right in the picture, -1..1
//   widestGap([spans, ...], from, to, out) -> out[0], out[1]            the widest stretch between `from` and `to` that no pane touches; out[1] <= out[0]: none
//   const gap = createGap(); gap.set(camera, x0, x1), gap.off()         the wedge of the world behind it. gap.turn: another number whenever it is another wedge
//   gap.box(list, i), gap.sphere(x, y, z, r) -> does it lie all in there?
const MOST = 48, EDGE = 0.012, LEAST = 0.15; // panes of one house; of the picture's half width: so far from a pane it begins; narrower it is not worth it

export function createSpans() {
  const at = new Float64Array(MOST * 2);
  return { at, n: 0, clear() { this.n = 0; }, add(x0, x1) { if (this.n < MOST) { at[this.n * 2] = x0; at[this.n * 2 + 1] = x1; } this.n++; } };
}

export function widestGap(lists, from, to, out) {
  out[0] = out[1] = 0;
  for (const l of lists) if (l.n > MOST) return out; // (more than it can hold: it is not known)
  for (const l of lists) for (let i = 0; i < l.n; i++) {
    const a = l.at[i * 2 + 1]; if (a < from || a >= to) continue;
    let b = to; // the next pane to the right of this one's right edge, unless one lies over that edge
    for (const m of lists) for (let j = 0; j < m.n; j++) { if (m.at[j * 2 + 1] <= a) continue; b = Math.min(b, m.at[j * 2]); }
    if (b - a > out[1] - out[0]) { out[0] = a; out[1] = b; }
  }
  out[0] += EDGE; out[1] -= EDGE; if (out[1] - out[0] < LEAST) out[0] = out[1] = 0;
  return out;
}

export function createGap() {
  const P = new Float64Array(8); // two planes through the eye: n · p + d > 0 right of the left edge, and left of the right one
  let on = false;
  const gap = {
    turn: 0, get on() { return on; },
    off() { if (on) { on = false; gap.turn++; } },
    /** camera: its matrices, without a part of the picture cut out (setViewOffset). */
    set(camera, x0, x1) {
      if (x1 <= x0) { gap.off(); return; }
      const f = camera.projectionMatrix.elements[0], aside = camera.projectionMatrix.elements[8], M = camera.matrixWorld.elements; let other = !on;
      for (let k = 0; k < 2; k++) {
        const s = k ? -1 : 1, a = s * f, c = s * (aside + (k ? x1 : x0)), l = Math.sqrt(a * a + c * c), o = k * 4;
        const nx = (M[0] * a + M[8] * c) / l, ny = (M[1] * a + M[9] * c) / l, nz = (M[2] * a + M[10] * c) / l, d = -(nx * M[12] + ny * M[13] + nz * M[14]);
        if (P[o] !== nx || P[o + 1] !== ny || P[o + 2] !== nz || P[o + 3] !== d) { other = true; P[o] = nx; P[o + 1] = ny; P[o + 2] = nz; P[o + 3] = d; }
      }
      on = true; if (other) gap.turn++;
    },
    /** b: min x, y, z, max x, y, z from i on. */
    box(b, i) {
      if (!on) return false;
      for (let o = 0; o < 8; o += 4) if (P[o] * (P[o] > 0 ? b[i] : b[i + 3]) + P[o + 1] * (P[o + 1] > 0 ? b[i + 1] : b[i + 4]) + P[o + 2] * (P[o + 2] > 0 ? b[i + 2] : b[i + 5]) + P[o + 3] < 0) return false;
      return true;
    },
    sphere(x, y, z, r) { return on && P[0] * x + P[1] * y + P[2] * z + P[3] > r && P[4] * x + P[5] * y + P[6] * z + P[7] > r; },
  };
  return gap;
}

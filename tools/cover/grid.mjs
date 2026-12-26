// Small tools on a grid of cells { x0, z0, step, w, h }: distances, widening and narrowing, connected pieces, and
// outlines with even curves. For tools/bake_cover.mjs. Cell (i, j) has its middle at x0 + (i + 0.5) step.

const FAR = 1e9;
/** Cells to the nearest cell where mask is set, squared, and which cell that is (-1: none). Exact (Felzenszwalb). */
export function nearest(mask, g) {
  const { w, h } = g, at = new Int32Array(w * h), d2 = new Float32Array(w * h), up = new Int32Array(w * h);
  // the nearest set row in each column: down the rows, then up
  for (let c = 0; c < up.length; c++) up[c] = mask[c] ? Math.floor(c / w) : c < w ? -1 : up[c - w];
  const below = new Int32Array(w).fill(-1);
  for (let j = h - 1; j >= 0; j--) for (let i = 0, c = j * w; i < w; i++, c++) { if (mask[c]) below[i] = j; else { const d = below[i], u = up[c]; if (d >= 0 && (u < 0 || d - j < j - u)) up[c] = d; } }
  const v = new Int32Array(w), z = new Float64Array(w + 1), f = new Float64Array(w);
  for (let j = 0; j < h; j++) {
    const o = j * w; let k = -1;
    for (let i = 0; i < w; i++) f[i] = up[o + i] < 0 ? FAR : (up[o + i] - j) ** 2;
    for (let q = 0; q < w; q++) {
      if (f[q] >= FAR) continue;
      let s = -Infinity;
      while (k >= 0) { s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); if (s <= z[k]) k--; else break; }
      if (k < 0) s = -Infinity;
      v[++k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    if (k < 0) { for (let i = 0; i < w; i++) { d2[o + i] = FAR; at[o + i] = -1; } continue; }
    let t = 0;
    for (let i = 0; i < w; i++) { while (z[t + 1] < i) t++; const q = v[t]; d2[o + i] = (i - q) ** 2 + f[q]; at[o + i] = up[o + q] * w + q; }
  }
  return { d2, at };
}
const map = (n, f) => { const o = new Uint8Array(n); for (let i = 0; i < n; i++) o[i] = f(i) ? 1 : 0; return o; };
/** The mask grown, shrunk (metres), and without what is narrower than 2 r. */
export const grow = (mask, r, g) => { const { d2 } = nearest(mask, g), m = (r / g.step) ** 2; return map(mask.length, (i) => d2[i] <= m); };
export const shrink = (mask, r, g) => { const { d2 } = nearest(map(mask.length, (i) => !mask[i]), g), m = (r / g.step) ** 2; return map(mask.length, (i) => d2[i] > m); };
export const open = (mask, r, g) => { const wide = grow(shrink(mask, r, g), r + g.step * 0.6, g); return map(mask.length, (i) => wide[i] && mask[i]); };

/** Connected pieces (4 neighbours) of equal value over 0: { id: Int32Array (-1 none), list: [{ value, n, x, z, first }] }, n cells, x z their middle. */
export function pieces(value, g) {
  const { w, h } = g, id = new Int32Array(w * h).fill(-1), list = [], todo = new Int32Array(w * h);
  for (let s = 0; s < id.length; s++) {
    if (!value[s] || id[s] >= 0) continue;
    const k = list.length, v = value[s]; let n = 0, sx = 0, sz = 0, top = 0; todo[top++] = s; id[s] = k;
    while (top) {
      const c = todo[--top], i = c % w, j = (c - i) / w; n++; sx += i; sz += j;
      if (i > 0 && id[c - 1] < 0 && value[c - 1] === v) { id[c - 1] = k; todo[top++] = c - 1; }
      if (i < w - 1 && id[c + 1] < 0 && value[c + 1] === v) { id[c + 1] = k; todo[top++] = c + 1; }
      if (j > 0 && id[c - w] < 0 && value[c - w] === v) { id[c - w] = k; todo[top++] = c - w; }
      if (j < h - 1 && id[c + w] < 0 && value[c + w] === v) { id[c + w] = k; todo[top++] = c + w; }
    }
    list.push({ value: v, n, x: g.x0 + (sx / n + 0.5) * g.step, z: g.z0 + (sz / n + 0.5) * g.step, first: s });
  }
  return { id, list };
}

/** Three passes of a box, about a Gaussian of that many metres. */
export function blur(mask, metres, g) {
  const { w, h } = g, r = Math.max(1, Math.round(metres / g.step)), n = 2 * r + 1; let a = Float32Array.from(mask), b = new Float32Array(w * h);
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < h; j++) { const o = j * w; let s = 0; for (let i = -r; i <= r; i++) s += a[o + Math.min(w - 1, Math.max(0, i))]; for (let i = 0; i < w; i++) { b[o + i] = s / n; s += a[o + Math.min(w - 1, i + r + 1)] - a[o + Math.max(0, i - r)]; } }
    for (let i = 0; i < w; i++) { let s = 0; for (let j = -r; j <= r; j++) s += b[Math.min(h - 1, Math.max(0, j)) * w + i]; for (let j = 0; j < h; j++) { a[j * w + i] = s / n; s += b[Math.min(h - 1, j + r + 1) * w + i] - b[Math.max(0, j - r) * w + i]; } }
  }
  return a;
}

/** The lines along which field = level, closed, as [x, z, ...] in metres: what is over it lies on their right (z down). */
export function outlines(field, level, g) {
  const { w, h } = g, next = new Map(), val = (i, j) => (i < 0 || j < 0 || i >= w || j >= h ? 0 : field[j * w + i]);
  // corners of a square are cell middles (i, j), (i+1, j), (i+1, j+1), (i, j+1); an edge is named by its corner and way
  const W = w + 2, name = (i, j, down) => ((j + 1) * W + (i + 1)) * 2 + down, put = (a, b) => next.set(a, b);
  for (let j = -1; j < h; j++) for (let i = -1; i < w; i++) {
    const a = val(i, j) > level, b = val(i + 1, j) > level, c = val(i + 1, j + 1) > level, d = val(i, j + 1) > level, k = a | (b << 1) | (c << 2) | (d << 3);
    if (k === 0 || k === 15) continue;
    const N = name(i, j, 0), E = name(i + 1, j, 1), S = name(i, j + 1, 0), O = name(i, j, 1);
    if (k === 1) put(N, O); else if (k === 2) put(E, N); else if (k === 3) put(E, O); else if (k === 4) put(S, E); else if (k === 5) { put(N, E); put(S, O); } // (a saddle: joined)
    else if (k === 6) put(S, N); else if (k === 7) put(S, O); else if (k === 8) put(O, S); else if (k === 9) put(N, S); else if (k === 10) { put(E, S); put(O, N); }
    else if (k === 11) put(E, S); else if (k === 12) put(O, E); else if (k === 13) put(N, E); else put(O, N);
  }
  const out = [], where = (e) => {
    const down = e & 1, q = e >> 1, i = (q % W) - 1, j = Math.floor(q / W) - 1, p = val(i, j), r = down ? val(i, j + 1) : val(i + 1, j), t = (level - p) / (r - p || 1);
    return [g.x0 + (i + 0.5 + (down ? 0 : t)) * g.step, g.z0 + (j + 0.5 + (down ? t : 0)) * g.step];
  };
  for (const s of next.keys()) { const ring = []; let e = s; do { const n = next.get(e); next.delete(e); ring.push(...where(e)); e = n; } while (e !== s && next.has(e)); if (ring.length >= 8) out.push(ring); }
  return out;
}
export const areaOf = (r) => { let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1]; return a / 2; };
export const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
/** Fewer points: none is left out that lies more than allow(x, z) metres off the line that stays. */
export function simplify(ring, allow) {
  const n = ring.length / 2; if (n < 5) return ring;
  let far = 0, fd = -1; for (let i = 1; i < n; i++) { const d = Math.hypot(ring[i * 2] - ring[0], ring[i * 2 + 1] - ring[1]); if (d > fd) { fd = d; far = i; } }
  const keep = new Uint8Array(n + 1); keep[0] = keep[far] = keep[n] = 1; const X = (i) => ring[(i % n) * 2], Z = (i) => ring[(i % n) * 2 + 1], todo = [[0, far], [far, n]];
  while (todo.length) {
    const [a, b] = todo.pop(), ex = X(b) - X(a), ez = Z(b) - Z(a), L2 = ex * ex + ez * ez; let worst = 1, at = -1;
    for (let i = a + 1; i < b; i++) { const t = L2 ? Math.max(0, Math.min(1, ((X(i) - X(a)) * ex + (Z(i) - Z(a)) * ez) / L2)) : 0, d = Math.hypot(X(i) - X(a) - ex * t, Z(i) - Z(a) - ez * t), q = d / allow(X(i), Z(i)); if (q > worst) { worst = q; at = i; } }
    if (at >= 0) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  const out = []; for (let i = 0; i < n; i++) if (keep[i]) out.push(X(i), Z(i)); return out;
}

// The head of src/character.js: skull and face, ears, and every way to wear hair. Only shapes; eyes, brows, lips, the edge of the
// hair on the skin and the strands are painted by src/character-paint.js, whose hairline follows the lines below.
//
// `kit` is what src/character.js makes shapes with: { tube, gridTris, pathTube, ellipsoid, PART, PART2, SLOT, BONE, REGION }.
// Hair is made with aCenter = [across the strands (m), along them (0 root .. 1 tip), how curly]: the shader combs it with that.

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (v, a, b) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const bell = (a, w) => Math.exp(-(a * a) / (w * w));

export const HEAD_C = [0, 1.648, -0.002], HEAD_R = [0.0785, 0.1185, 0.1005];
const around = (th) => Math.abs(Math.atan2(Math.sin(th), Math.cos(th)));
/** A point on the head (s = 1) or on a shell around it (s > 1). phi from the crown, theta 0 = face. No features: hats and hair sit on this. */
export function headPoint(phi, th, s, out = [0, 0, 0], bump = 0) {
  const jaw = smoothstep(phi, 1.55, 2.75), c = Math.cos(th), back = smoothstep(-c, 0.15, 1) * (1 - jaw);
  const rx = HEAD_R[0] * (1 - 0.27 * jaw) * (1 + 0.05 * back), rz = HEAD_R[2] * (1 - 0.13 * jaw) * (1 + 0.06 * back);
  const k = s + bump, sn = phi < 1.5708 ? Math.sin(phi) ** 0.84 : Math.sin(phi) ** 0.92; // (flatter on top than an egg)
  const sz = phi < 1.5708 ? sn : Math.sin(phi) ** lerp(1, 0.64, smoothstep(c, -0.1, 0.7)); // the lower face comes down straight to the chin
  out[0] = HEAD_C[0] + rx * k * sn * Math.sin(th);
  out[1] = HEAD_C[1] + HEAD_R[1] * k * Math.cos(phi) + (s - 1) * 0.02;
  out[2] = HEAD_C[2] - rz * k * sz * c - 0.015 * jaw * smoothstep(c, 0, 1);
  return out;
}
/** The same with a face: brow, sockets, nose, cheekbones, lips, chin, the corner of the jaw. For points with s = 1. */
export function facePoint(phi, th, out = [0, 0, 0], under = 0) {
  headPoint(phi, th, 1, out, under);
  const x = Math.abs(out[0]), y = out[1] - 1.645, t = around(th), front = smoothstep(Math.cos(th), 0.25, 0.6);
  // the corner of the jaw, and the flat side of the cheek below the cheekbone
  const corner = 0.007 * bell(y + 0.070, 0.024) * bell(t - 1.45, 0.5); out[0] += Math.sign(out[0]) * corner;
  if (front <= 0) return out;
  const nose = smoothstep(-y, -0.012, 0.036), tip = bell(y + 0.0365, 0.0085);
  let d = 0.0032 * bell(y - 0.0190, 0.0105) * bell(x - 0.022, 0.028) - 0.0035 * smoothstep(y, 0.035, 0.085)                                        // brow
    - 0.0098 * bell(y - 0.0005, 0.0135) * bell(x - 0.0295, 0.0155) + 0.0050 * bell(y, 0.0085) * bell(x - 0.031, 0.0105) // socket, eyeball
    + 0.0048 * bell(y + 0.023, 0.013) * bell(x - 0.047, 0.015) - 0.0026 * bell(y + 0.055, 0.016) * bell(x - 0.044, 0.012) // cheekbone, hollow
    + 0.0048 * bell(y + 0.0665, 0.019) * bell(x, 0.024)                                                    // the mouth stands on the teeth
    + 0.0034 * bell(y + 0.0640, 0.0032) * bell(x, 0.017) - 0.0026 * bell(y + 0.0687, 0.0021) * bell(x, 0.021) + 0.0040 * bell(y + 0.0738, 0.0036) * bell(x, 0.015)
    - 0.0042 * bell(y + 0.0845, 0.0055) * bell(x, 0.018) + 0.0082 * bell(y + 0.0975, 0.0125) * bell(x, 0.0200);   // under the lip, chin
  if (y > -0.0475 && y < 0.014) d += (0.0040 + 0.0098 * nose + 0.0042 * tip) * bell(x, lerp(0.0066, 0.0102, nose)) + 0.0066 * bell(y + 0.0395, 0.0058) * bell(x - 0.0128, 0.0052);
  else if (y <= -0.0475) d += 0.0035 * bell(x, 0.008) * smoothstep(y, -0.056, -0.0475);
  out[2] -= d * front;
  return out;
}

// ---- where hair ends on the skin: the angle from the crown by the angle from the face (pHairline in src/character-paint.js) ----
export const hairline = (...line) => (th) => {
  const t = around(th);
  for (let i = 0; i < line.length - 1; i++) if (t <= line[i + 1][0]) return lerp(line[i][1], line[i + 1][1], (t - line[i][0]) / (line[i + 1][0] - line[i][0]));
  return line[line.length - 1][1];
};
const LINE_SHORT = hairline([0, 0.93], [0.6, 0.99], [0.92, 1.16], [1.28, 1.80], [1.56, 1.45], [1.74, 1.45], [2.05, 1.95], [2.7, 2.2], [3.15, 2.22]);
const LINE_BACK = hairline([0, 0.93], [0.6, 0.99], [0.92, 1.16], [1.28, 1.60], [1.56, 1.45], [1.74, 1.45], [2.05, 1.92], [2.7, 2.14], [3.15, 2.12]);
const LINE_LONG = hairline([0, 0.84], [0.3, 0.93], [0.6, 1.12], [0.85, 1.42], [1.1, 1.78], [1.4, 2.0], [1.66, 2.05], [3.15, 2.15]);
const LINE_BOB = hairline([0, 1.12], [0.42, 1.14], [0.62, 1.30], [0.9, 1.95], [1.3, 2.14], [3.15, 2.22]);

/** Columns round the head: close together over the face, where the outline of the hair is seen. */
const HAIR_AT = [0, 0.2, 0.4, 0.62, 0.82, 1.02, 1.24, 1.42, 1.6, 1.8, 2.05, 2.35, 2.7].flatMap((t) => (t ? [t, -t] : [t])).concat(Math.PI).sort((a, b) => a - b);
const HAIR_MID = [0, 0.55, 1.0, 1.4, 1.9, 2.5].flatMap((t) => (t ? [t, -t] : [t])).concat(Math.PI).sort((a, b) => a - b);
// uneven, but the same on every start
const rough = (a, b = 0) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v) - 0.5; };

export function buildHead(B, kit, level) {
  const { tube, gridTris, pathTube, ellipsoid, PART, PART2, SLOT: T, BONE, REGION } = kit, near = level === 0, H = [BONE.head];
  // ---- skull and face ----
  B.begin({ region: REGION.none });
  {
    const ys = near ? [1.7575, 1.744, 1.724, 1.704, 1.686, 1.673, 1.6635, 1.656, 1.650, 1.645, 1.640, 1.633, 1.625, 1.617, 1.6105, 1.605, 1.6005, 1.596, 1.589, 1.5835, 1.5805, 1.5765, 1.5725, 1.569, 1.5605, 1.552, 1.544, 1.5365]
      : [1.738, 1.700, 1.663, 1.645, 1.611, 1.5975, 1.572, 1.548];
    const half = near ? [0.09, 0.18, 0.27, 0.365, 0.46, 0.58, 0.73, 0.93, 1.18, 1.45, 1.75, 2.15, 2.65] : [0.24, 0.52, 0.95, 1.45, 2.1];
    const at = [0, ...half, Math.PI, ...half.slice().reverse().map((t) => TAU - t)], rows = [];
    const row = (phi, one) => (one ? [0] : at).map((th) => {
      const hid = 1 - smoothstep(Math.cos(th), -0.1, 0.45) * smoothstep(phi, 0.8, 1.1), p = facePoint(phi, th, [0, 0, 0], near ? -0.022 * hid * (1 - smoothstep(phi, 1.9, 2.3)) : 0);
      return B.v(p[0], p[1], p[2], H, T.skin);
    });
    rows.push(row(0, true)); for (const y of ys) rows.push(row(Math.acos((y - HEAD_C[1]) / HEAD_R[1]))); rows.push(row(Math.PI, true));
    gridTris(B, rows, at.length, HEAD_C);
  }
  B.end();
  // ---- ears: a rim, the hollow in it, the lobe ----
  for (const side of [-1, 1]) {
    B.begin({ region: REGION.none, part: -PART2.ears });
    const n = near ? 9 : 5, O = [side * 0.0745, 1.6385, 0.004], rim = [], inn = [], root = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a), w = c > 0 ? 0.0165 : 0.0115 + 0.003 * c, y = O[1] + 0.031 * c * (c < 0 ? 0.95 : 1), z = O[2] + w * s + 0.006 * c;
      rim.push(B.v(O[0] + side * (0.0095 + 0.004 * s), y, z, H, T.skin));
      root.push(B.v(O[0] - side * 0.010, O[1] + 0.024 * c, O[2] - 0.003 + w * 0.75 * s, H, T.skin));
      if (near) inn.push(B.v(O[0] + side * (0.0055 + 0.003 * s), O[1] + 0.022 * c, O[2] + 0.001 + w * 0.66 * s + 0.004 * c, H, T.skin));
    }
    const mid = B.v(O[0] + side * (near ? 0.001 : 0.006), O[1] - 0.002, O[2] - 0.004, H, near ? T.shade : T.skin), I = [O[0] - side * 0.05, O[1], O[2]];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      B.tri(root[i], root[j], rim[i], ...O); B.tri(root[j], rim[j], rim[i], ...O);
      if (near) { B.tri(rim[i], rim[j], inn[i], ...I); B.tri(inn[i], rim[j], inn[j], ...I); B.tri(inn[i], inn[j], mid, ...I); } else B.tri(rim[i], rim[j], mid, ...I);
    }
    B.end();
  }

  // ---- hair ----
  const cols = near ? HAIR_AT : HAIR_MID;
  /** A cap of hair: from the crown (or `from`) to its line, `full(phi, th, u)` metres off the head, the last ring back on the skin. */
  const cap = (part, line, full, { rings = near ? 7 : 3, curl = 0, tip = 0.004, from = 0, edge = 0, loose = 0 } = {}) => {
    B.begin({ region: REGION.none, part });
    const verts = [], p = [0, 0, 0];
    for (let i = 0; i <= rings; i++) {
      const u = (i / rings) ** 0.85, row = [], pole = i === 0 && from === 0;
      for (let k = 0; k < (pole ? 1 : cols.length); k++) {
        const th = cols[k], ph = lerp(from, line(th) + edge, u), h = i === rings ? tip : full(ph, th, u) + (near ? (0.0050 * rough(k, i) * (0.4 + u) + 0.0065 * rough(k, 77) * smoothstep(u, 0.1, 0.5) + (k & 1 ? 0.0018 : -0.0012) * u) * (Math.cos(th) > 0.2 ? 1 - u ** 6 : 1) : 0);
        headPoint(ph, th, 1 + h / 0.09, p);
        row.push(B.v(p[0], p[1], p[2], H, k & 1 ? T.lock : T.hair, th * 0.082 + (pole ? 0 : 0.02 * Math.cos(ph)), u * (loose || 0.68), curl));
      }
      verts.push(row);
    }
    gridTris(B, verts, cols.length, HEAD_C);
    B.end();
  };
  const top = (ph) => 1 - smoothstep(ph, 0.75, 1.5);
  // short: off a parting on one side, full on top and in front, close at the sides and the nape
  const shortFull = (ph, th, u) => { const f = Math.max(0, Math.cos(th - 0.3)); return (0.0080 + 0.0095 * top(ph) + 0.0070 * f * f * smoothstep(u, 0.25, 0.75) * top(ph) - 0.0095 * bell(around(th + 0.78), 0.22) * bell(ph - 0.72, 0.42) + 0.003 * bell(around(th) - Math.PI, 0.7) * bell(ph - 1.3, 0.5)) * (1 - 0.7 * smoothstep(ph, 1.05, 1.6) * smoothstep(Math.cos(th), -0.6, -0.1)); };
  if (near) {
    cap(PART.hairShort, LINE_SHORT, shortFull);
    cap(PART.hairLong, LINE_LONG, (ph, th, u) => 0.0095 + 0.0115 * smoothstep(Math.abs(Math.sin((th - 0.22) / 2)), 0.03, 0.30) * smoothstep(ph, 0.05, 0.6) + 0.004 * bell(ph - 1.0, 0.5) * smoothstep(-Math.cos(th), -0.2, 0.6), { tip: 0.009, rings: 8 });
    cap(PART.hairBun | PART.hairPony, LINE_BACK, (ph, th, u) => 0.0095 + 0.0085 * top(ph) - 0.0050 * bell(around(th - 0.35), 0.10) * smoothstep(ph, 0.15, 0.4) * top(ph) - 0.004 * u, { tip: 0.0015 });
    cap(PART.hairCurly, LINE_SHORT, (ph, th, u) => 0.020 + 0.012 * top(ph) + 0.013 * rough(th * 7, ph * 9) * smoothstep(ph, 0.1, 0.5) - 0.010 * smoothstep(ph, 1.25, 2.1), { rings: 8, curl: 1 });
    cap(-PART2.bob, LINE_BOB, (ph, th, u) => 0.0110 + 0.0075 * smoothstep(Math.abs(Math.sin((th - 0.3) / 2)), 0.03, 0.3) * smoothstep(ph, 0.1, 0.8) + 0.012 * smoothstep(u, 0.55, 0.95), { tip: 0.017, loose: 0.86 });
    cap(-PART2.afro, LINE_SHORT, (ph, th, u) => 0.036 + 0.022 * Math.sin(Math.PI * Math.min(1, 0.25 + u)) + 0.007 * rough(th * 5, ph * 11) * smoothstep(ph, 0.1, 0.5) - 0.022 * smoothstep(u, 0.7, 1), { rings: 8, curl: 1, tip: 0.012 });
  } else {
    cap(PART.hairShort | PART.hairBun | PART.hairPony, LINE_SHORT, shortFull);
    cap(PART.hairLong, LINE_LONG, () => 0.018, { tip: 0.010 });
    cap(PART.hairCurly, LINE_SHORT, (ph) => 0.024 + 0.010 * top(ph) - 0.008 * smoothstep(ph, 1.25, 2.1), { curl: 1 });
    cap(-PART2.bob, LINE_BOB, (ph, th, u) => 0.011 + 0.010 * smoothstep(u, 0.5, 0.95), { tip: 0.016 });
    cap(-PART2.afro, LINE_SHORT, (ph, th, u) => 0.040 + 0.018 * Math.sin(Math.PI * Math.min(1, 0.25 + u)) - 0.022 * smoothstep(u, 0.7, 1), { curl: 1, tip: 0.012 });
  }
  // locks that lie loose on the cap: they break its outline, hang over the hairline and end in points
  if (near) {
    /** From [phi, theta] to [phi, theta] over the head, `up` metres off it at the root, in the middle and at the tip. */
    const lock = (part, from, to, up, w, seed) => {
      B.begin({ region: REGION.none, part });
      const pts = [], p = [0, 0, 0], N = 4;
      for (let i = 0; i <= N; i++) {
        const u = i / N, h = u < 0.5 ? lerp(up[0], up[1], u * 2) : lerp(up[1], up[2], u * 2 - 1);
        headPoint(lerp(from[0], to[0], u), lerp(from[1], to[1], u ** 1.3), 1 + h / 0.09, p); pts.push([p[0], p[1], p[2]]);
      }
      const first = B.center.length;
      pathTube(B, pts, { w, t: w * 0.42, widths: [0.7, 1, 0.95, 0.65, 0.12], slot: seed & 1 ? T.lock : T.hair, bindFn: () => H, segs: 3, caps: false, upFn: (q) => [q.x - HEAD_C[0], q.y - HEAD_C[1], q.z - HEAD_C[2]] });
      for (let k = first, i = 0; k < B.center.length; k += 3, i++) { B.center[k] = seed * 0.031 + (i % 3) * 0.007; B.center[k + 1] = 0.1 + 0.13 * Math.floor(i / 3); B.center[k + 2] = 0; }
      B.end();
    };
    // short: swept over the forehead to one side, rough on the crown, ragged at the nape
    [[-0.62, 0.010], [-0.46, 0.075], [-0.27, 0.13], [-0.05, 0.155], [0.18, 0.15], [0.42, 0.12], [0.66, 0.07]].forEach(([th, over], k) => lock(PART.hairShort, [0.42 + 0.06 * (k & 1), th - 0.30], [0.90 + over + 0.10 * rough(k, 5), th + 0.16], [0.013, 0.027, 0.009 + 0.006 * (k & 1)], 0.0145, k));
    [[0.5, 1.2], [0.6, 2.2], [0.45, 3.1], [0.6, -2.3], [0.5, -1.3], [0.85, 1.75], [0.85, -1.8]].forEach(([ph, th], k) => lock(PART.hairShort, [ph, th], [ph + 0.50, th + 0.26 * (k & 1 ? 1 : -1)], [0.010, 0.021, 0.015], 0.0145, k + 9));
    [[2.35, 0.03], [2.75, -0.04], [3.14, 0.05], [-2.75, 0.02], [-2.35, -0.03]].forEach(([th, d], k) => lock(PART.hairShort, [1.55, th], [2.22 + d * 2, th + d], [0.008, 0.013, 0.006], 0.0150, k + 20));
    // tied back: a few that came loose at the temples and the nape
    for (const m of [-1, 1]) { lock(PART.hairBun | PART.hairPony, [0.95, m * 0.62], [1.95, m * (1.02 + 0.06 * m)], [0.006, 0.013, 0.009], 0.0052, 30 + m); lock(PART.hairBun | PART.hairPony, [1.7, Math.PI - m * 0.5], [2.35, Math.PI - m * 0.42], [0.004, 0.008, 0.006], 0.006, 33 + m); }
    // long: from the parting down beside the face, in front of the shoulders
    for (const m of [-1, 1]) for (let k = 0; k < 3; k++) {
      B.begin({ region: REGION.none, part: PART.hairLong });
      const th = m * (0.92 + 0.26 * k), a = headPoint(0.50 + 0.1 * k, m * 0.50 + 0.12, 1.12), b = headPoint(1.12, th * 0.93, 1.20), e = headPoint(1.72, th, 1.15), low = 1.40 + 0.035 * k + 0.03 * rough(k, m + 3), first = B.center.length;
      const pts = [a, b, e, [e[0] * 0.98, 1.555, e[2] + 0.010], [e[0] * 1.03 + m * 0.004, 1.485, e[2] * 0.95 - 0.004 + 0.006 * k], [e[0] * 0.93, low, e[2] * 0.9 - 0.018 + 0.010 * k]];
      pathTube(B, pts, { w: 0.0115 + 0.003 * k, t: 0.007, widths: [0.3, 1, 1.15, 1.05, 0.8, 0.1], slot: k & 1 ? T.lock : T.hair, bindFn: (q) => (q.y > 1.6 ? H : [BONE.head, BONE.chest, 0.7 * smoothstep(q.y, 1.56, 1.42)]), segs: 3, caps: false, upFn: (q) => [q.x, 0, q.z] });
      for (let c = first, i = 0; c < B.center.length; c += 3, i++) { B.center[c] = (k + 4 * m) * 0.03 + (i % 3) * 0.008; B.center[c + 1] = 0.1 + 0.115 * Math.floor(i / 3); B.center[c + 2] = 0; }
      B.end();
    }
  }
  // long hair: from behind the ears down the back, in locks of uneven length; both faces drawn
  {
    B.begin({ region: REGION.none, part: PART.hairLong });
    const segs = near ? 21 : 7, st = near ? [1.675, 1.63, 1.58, 1.53, 1.48, 1.43, 1.38, 1.335, 1.30] : [1.66, 1.53, 1.42, 1.31], a0 = 1.02, a1 = TAU - a0;
    for (const flip of near ? [false, true] : [false]) {
      const verts = [];
      st.forEach((y0, i) => {
        const u = i / (st.length - 1), row = [];
        for (let k = 0; k <= segs; k++) {
          const s = k / segs, th = lerp(a0, a1, s), edgeward = Math.abs(2 * s - 1), lock = near ? Math.sin(k * 2.4 + 0.7 * Math.sin(k * 1.3)) : 0;
          const y = y0 + (0.055 * edgeward ** 2 + 0.050 * rough(k >> 1, 3)) * u * u, wave = near ? 0.0085 * Math.sin(u * 8 + k * 0.55) * u : 0;
          const rx = lerp(0.0935, 0.101, smoothstep(u, 0, 0.5)) - 0.030 * smoothstep(u, 0.5, 1), rz = lerp(0.112, 0.074, smoothstep(u, 0, 0.7)), cz = lerp(0.002, 0.074, smoothstep(u, 0.05, 0.62));
          const f = (flip ? 0.93 : 1) + (0.060 * lock * (0.35 + u)), w = smoothstep(y, 1.54, 1.38) * 0.85;
          row.push(B.v(rx * f * Math.sin(th) + wave, y, cz - rz * f * Math.cos(th), [BONE.head, BONE.chest, w], k & 1 ? T.lock : T.hair, th * 0.1, 0.12 + 0.88 * u, 0));
        }
        verts.push(row);
      });
      gridTris(B, verts, segs + 1, [0, 1.5, 0.03], flip, false);
    }
    B.end();
  }
  // a bun; a tail held by a band
  B.begin({ region: REGION.none, part: PART.hairBun });
  {
    const C = [0, 1.722, 0.108], segs = near ? 10 : 5, rings = near ? 6 : 3, verts = [];
    for (let i = 0; i <= rings; i++) {
      const ph = (i / rings) * Math.PI, row = [];
      for (let k = 0; k < (i % rings ? segs : 1); k++) { const th = (k / segs) * TAU, r = 1 + (near ? 0.07 * Math.sin(th * 3 + ph * 4) : 0); row.push(B.v(C[0] + 0.037 * r * Math.sin(ph) * Math.sin(th), C[1] + 0.037 * r * Math.sin(ph) * Math.cos(th), C[2] - 0.027 * r * Math.cos(ph), H, k & 1 ? T.lock : T.hair, th * 0.03 + ph * 0.02, 0.35 + 0.05 * i / rings, 0)); }
      verts.push(row);
    }
    gridTris(B, verts, segs, C);
  }
  B.end();
  B.begin({ region: REGION.none, part: PART.hairPony });
  {
    const P = near ? [[1.715, 0.098, 0.30], [1.722, 0.122, 0.62], [1.700, 0.146, 1.0], [1.650, 0.156, 1.12], [1.590, 0.152, 1.08], [1.530, 0.142, 0.95], [1.475, 0.134, 0.75], [1.430, 0.130, 0.42]] : [[1.715, 0.10, 0.4], [1.69, 0.148, 1.1], [1.55, 0.148, 1], [1.43, 0.13, 0.35]], segs = near ? 8 : 4, verts = [];
    P.forEach(([y, z, r], i) => {
      const u = i / (P.length - 1), n = P[Math.min(i + 1, P.length - 1)], m = P[Math.max(i - 1, 0)], dy = n[0] - m[0], dz = n[1] - m[1], l = Math.hypot(dy, dz), row = [];
      for (let k = 0; k < segs; k++) { const a = (k / segs) * TAU, q = r * (1 + (near ? 0.13 * Math.sin(k * 2.6 + u * 3) : 0)), x = 0.027 * q * Math.sin(a), v = 0.022 * q * Math.cos(a); row.push(B.v(x, y - v * dz / l, z + v * dy / l * -1 * -1, y > 1.58 ? H : [BONE.head, BONE.chest, 0.5 * smoothstep(y, 1.58, 1.46)], k & 1 ? T.lock : T.hair, a * 0.026, 0.12 + 0.88 * u, 0)); }
      verts.push(row);
    });
    for (let i = 0; i < verts.length - 1; i++) { const m = [0, (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2]; for (let k = 0; k < segs; k++) { const k1 = (k + 1) % segs, [a, b, c, d] = [verts[i][k], verts[i][k1], verts[i + 1][k], verts[i + 1][k1]]; B.tri(b, c, a, ...m); B.tri(d, c, b, ...m); } }
  }
  B.end();
  if (near) { B.begin({ region: REGION.none, part: PART.hairPony }); pathTube(B, [[0, 1.7205, 0.113], [0, 1.7215, 0.124]], { w: 0.0165, t: 0.0165, slot: T.dark, segs: 8, bindFn: () => H, caps: false }); B.end(); }
  // a full beard stands a little off the jaw (its colour runs on over the skin around it)
  if (near) {
    B.begin({ region: REGION.none, part: PART.beard });
    const n = 14, verts = [];
    for (let i = 0; i <= 5; i++) {
      const row = [];
      for (let k = 0; k <= n; k++) {
        const th = lerp(-1.35, 1.35, k / n), t = Math.abs(th), from = 2.40 - 0.27 * smoothstep(t, 0.20, 0.42) - 0.36 * smoothstep(t, 0.45, 1.2), u = i / 5, ph = lerp(from, 2.86 - 0.16 * t, u), p = facePoint(ph, th), k2 = 0.0048 * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.95)) * (1 - 0.97 * smoothstep(t, 0.7, 1.30)) + (0.0012 * rough(k, i) + 0.0016) * (1 - 0.8 * smoothstep(t, 0.9, 1.3));
        const l = Math.hypot(p[0], p[2] + 0.02) || 1; row.push(B.v(p[0] + (p[0] / l) * k2, p[1] - k2 * 0.5 * u, p[2] + ((p[2] + 0.02) / l) * k2, H, k & 1 ? T.lock : T.hair, th * 0.08, 0.2 + 0.45 * u, 1));
      }
      verts.push(row);
    }
    gridTris(B, verts, n + 1, HEAD_C, false, false);
    B.end();
  }
}

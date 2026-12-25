// Grows one tree from a kind's rule (src/trees/kinds/) and a seed: a tapering trunk with a flare,
// limbs, branches and twigs as tubes, and the crown as leaf cards (a spray of leaves drawn in code,
// src/trees/leaves.js). Pure arithmetic: runs under node too.
//
// How a crown gets its shape: the kind gives an outline (`env`: half width against height in the
// crown) and a clump pattern. Points are scattered inside it, limbs are drawn to the outline, and
// every point hangs on the nearest branch, by a twig where that is far. So the outline is the
// kind's, and there are holes where the clumps leave them.
//
// One buffer for all levels of detail. Index order: [bark, fine] [bark, coarse] [cards] [picture quad].
// Cards and bark pieces are sorted by `rank`: how many are drawn is only a count (src/trees/shade.js).
//
// Vertex layout: position; aOff = position minus the piece's centre or axis (the shader scales it);
// normal; uv; aK = (rank, style, sway, shade); color = bark colour, or a card's tint.

export const STYLE = { smooth: 0, ridged: 1, plates: 2, flaky: 3, banded: 4, plain: 5, patchy: 6, leaf: 16, picture: 32 };

export function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const V = (x, y, z) => [x, y, z];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Piecewise linear curve through [[x, y], ...]. */
export function curve(pts, x) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]));
  return pts[pts.length - 1][1];
}

class Mesh {
  constructor() { this.pos = []; this.off = []; this.nor = []; this.uv = []; this.k = []; this.col = []; this.n = 0; }
  vert(p, o, n, u, v, rank, style, sway, shade, c) {
    this.pos.push(p[0], p[1], p[2]); this.off.push(o[0], o[1], o[2]); this.nor.push(n[0], n[1], n[2]);
    this.uv.push(u, v); this.k.push(rank, style, sway, shade); this.col.push(c[0], c[1], c[2]);
    return this.n++;
  }
}

/**
 * @param kind  a rule from src/trees/kinds/ (see docs/streets/reports/trees.md for the fields)
 * @param size  one of kind.sizes: { h, w, dbh, clear, cards } (metres; trunk width at 1.37 m)
 * @param seed  any integer
 * @param opt   { leaf: share of the cards, cardScale, tile, bare, uneven: colour spread between sprays }  from the season
 */
export function growTree(kind, size, seed, opt = {}) {
  const R = rng(seed), rnd = (a, b) => a + (b - a) * R(), M = new Mesh();
  const f = { ...kind.form, ...size.form };
  const { h, w, dbh } = size, clear = size.clear ?? h * 0.3, half = w / 2, crownH = h - clear * (f.skirt ?? 0.9), y0 = h - crownH;
  const bark = kind.bark, barkCol = kind.bark.rgb, style = STYLE[bark.style] ?? 0;
  const barkVar = 1 + (R() - 0.5) * 0.16;

  // ---- outline: half width at a height and a direction, with clumps ----------------------------
  const lobes = Array.from({ length: 5 }, () => ({ a: rnd(0, TAU), y: rnd(0.1, 0.95), s: rnd(0.55, 1) }));
  const lean = [rnd(-1, 1) * (f.lean ?? 0.03) * h, rnd(-1, 1) * (f.lean ?? 0.03) * h];
  const envAt = (t, az) => {
    let r = curve(f.env, t);
    let b = 0;
    for (const l of lobes) b += l.s * Math.exp(-(((t - l.y) / 0.22) ** 2)) * Math.max(0, Math.cos(az - l.a)) ** 2;
    return half * r * (1 + (f.lumpy ?? 0.22) * (b - 0.45));
  };
  const axisAt = (y) => { const k = (y / h) ** 1.4; return [lean[0] * k, y, lean[1] * k]; };

  // ---- skeleton ---------------------------------------------------------------------------------
  // a branch: points, radii, order, rank
  const branches = [];
  const leaderTop = h * (f.leader ?? 0.55);          // the trunk goes on to here
  const r0 = dbh / 2;
  const trunkR = (y) => {
    const t = clamp((y - 1.37) / Math.max(0.5, h - 1.37), -0.2, 1);
    const body = f.split && y > clear ? 0.86 * (1 - (y - clear) / (h - clear)) ** 0.9 : (1 - t * 0.98) ** (f.taper ?? 0.8);
    return Math.max(0.012, r0 * body);
  };
  {
    const pts = [], rad = [], top = leaderTop, n = 9, crook = (f.crook ?? 0.012) * h;
    const ph = rnd(0, TAU), ph2 = rnd(0, TAU);
    for (const y of [-0.35, 0, 0.12, 0.3, 0.6]) if (y < top) { pts.push(axisAt(Math.max(0, y)).with(1, y)); rad.push(trunkR(y)); }
    for (let i = 1; i <= n; i++) {
      const y = 0.6 + ((top - 0.6) * i) / n, k = Math.min(1, y / (0.5 * h)) ** 1.6;
      const p = axisAt(y);
      p[0] += Math.sin(y * 5 / h + ph) * crook * k; p[2] += Math.sin(y * 6.3 / h + ph2) * crook * k;
      pts.push(p); rad.push(i === n && !f.split ? trunkR(y) * 0.6 : trunkR(y));
    }
    branches.push({ pts, rad, order: 0, rank: 0, trunk: true });
  }
  const trunk = branches[0];
  const onTrunk = (y) => { const p = trunk.pts; let i = 1; while (i < p.length - 1 && p[i][1] < y) i++; return mix(p[i - 1], p[i], clamp((y - p[i - 1][1]) / (p[i][1] - p[i - 1][1]), 0, 1)); };
  const bez = (a, c, b, t) => mix(mix(a, c, t), mix(c, b, t), t);
  const samples = []; // where twigs can start: [point, direction, radius]
  function limb(S, C, E, ra, rb, order, segs, rank, wob = 0.03) {
    const pts = [], rad = [], L = len(sub(E, S));
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, p = bez(S, C, E, t);
      if (i > 0 && i < segs) { p[0] += rnd(-1, 1) * wob * L; p[1] += rnd(-1, 1) * wob * L * 0.7; p[2] += rnd(-1, 1) * wob * L; }
      pts.push(p); rad.push(lerp(ra, rb, t ** 0.8));
    }
    const b = { pts, rad, order, rank };
    branches.push(b);
    for (let i = 1; i <= segs; i++) {
      const d = norm(sub(pts[i], pts[i - 1]));
      samples.push([mix(pts[i - 1], pts[i], 0.5), d, (rad[i - 1] + rad[i]) / 2], [pts[i], d, rad[i]]);
    }
    return b;
  }
  const nl = Math.round((f.limbs ?? 8) * (size.limbs ?? 1));
  const az0 = rnd(0, TAU), limbs = [];
  for (let i = 0; i < nl; i++) {
    const q = nl > 1 ? i / (nl - 1) : 0.5;                       // 0 the lowest, 1 the highest
    const az = az0 + i * (f.split ? TAU / Math.max(3, Math.min(nl, 6)) : 2.39996) + rnd(-0.35, 0.35);
    const hs = lerp(clear, Math.max(clear, leaderTop * (f.last ?? 0.92)), (f.split ? q * 0.55 : q) * (f.spread ?? 1)) + rnd(-0.2, 0.2) * (f.split ? 0.5 : 1);
    const S = onTrunk(Math.max(0.5, hs));
    const te = clamp(lerp(f.ends[0], f.ends[1], q) + rnd(-0.06, 0.06), 0.02, 0.99);
    const r = envAt(te, az) * rnd(0.78, 0.96), ye = y0 + te * crownH;
    const c0 = axisAt(ye), E = [c0[0] + Math.sin(az) * r, ye, c0[2] + Math.cos(az) * r];
    const a = lerp(f.angle[0], f.angle[1], q) * (1 + rnd(-0.12, 0.12)) * Math.PI / 180;
    const L = len(sub(E, S)), D = [Math.sin(az) * Math.sin(a), Math.cos(a), Math.cos(az) * Math.sin(a)];
    const ra = Math.min(trunkR(hs) * (f.split ? 0.74 : 0.55), r0 * (f.limbR ?? 0.42)) * rnd(0.85, 1.05);
    limbs.push([limb(S, add(S, D, L * (f.arch ?? 0.5)), E, Math.max(0.011, ra), Math.max(0.006, ra * 0.22), 1, 5, 0.02 + 0.1 * (i / nl)), az, L, ra]);
  }
  const inside = (p) => {
    const t = (p[1] - y0) / crownH; if (t < 0 || t > 1) return false;
    const c = axisAt(p[1]), dx = p[0] - c[0], dz = p[2] - c[2];
    return Math.hypot(dx, dz) < envAt(t, Math.atan2(dx, dz));
  };
  const second = f.second ?? 6;
  for (const [b, , L, ra] of limbs) {
    const n = Math.max(2, Math.round(second * clamp(L / (half * 1.1), 0.5, 1.5)));
    for (let j = 0; j < n; j++) {
      const u = lerp(0.28, 0.97, (j + rnd(0.2, 0.8)) / n), x = u * 5, i = Math.min(4, Math.floor(x));
      const P = mix(b.pts[i], b.pts[i + 1], x - i), T = norm(sub(b.pts[i + 1], b.pts[i]));
      const side = norm(cross(T, V(0, 1, 0))), up = cross(side, T), roll = (j % 2 ? 1 : -1) * rnd(0.6, 1.2) + (f.flat ? 0 : rnd(-0.6, 0.6));
      const D = norm(add(add(add(V(0, 0, 0), T, 0.75), side, Math.sin(roll)), up, Math.cos(roll) * (f.flat ? 0.15 : 0.55)));
      let l = L * (f.secondL ?? 0.42) * (1.15 - u * 0.6) * rnd(0.8, 1.2), E;
      for (let k = 0; k < 6; k++) { E = add(P, D, l); E[1] += (f.droop ?? 0) * l; if (inside(E)) break; l *= 0.78; }
      const rb = Math.max(0.006, Math.min(ra * lerp(0.5, 0.25, u), ra * 0.5));
      limb(P, add(P, D, l * 0.5), E, rb, 0.004, 2, 3, 0.15 + 0.4 * ((j + R()) / n), 0.04);
    }
  }
  // the leader itself carries twigs
  for (let y = Math.max(clear, h * 0.3); y < leaderTop; y += 0.5) samples.push([onTrunk(y), V(0, 1, 0), trunkR(y)]);

  // ---- leaf points: scattered in the outline, more of them near its skin -----------------------
  const cw = (size.card ?? kind.card)[0] * (opt.cardScale ?? 1), ch = (size.card ?? kind.card)[1] * (opt.cardScale ?? 1);
  const nCards = Math.max(24, Math.round(size.cards * 1.25 * (opt.leaf ?? 1)));
  const clumps = Array.from({ length: f.clumps ?? 26 }, () => { // directions where foliage gathers
    const t = Math.sqrt(R()) * 0.98, az = rnd(0, TAU), k = Math.cbrt(rnd(0.25, 1));
    return [t, az, k];
  }).map(([t, az, k]) => { const r = envAt(t, az) * k * 0.92, c = axisAt(y0 + t * crownH); return [c[0] + Math.sin(az) * r, c[1], c[2] + Math.cos(az) * r]; });
  const layers = f.layers ?? 0, gather = f.gather ?? 0.35, shell = f.shell ?? 0.55;
  const cards = [], twigs = [];
  const NS = samples.length, SP = new Float32Array(NS * 3), NC = clumps.length, CP = new Float32Array(NC * 3);
  samples.forEach((q, i) => SP.set(q[0], i * 3)); clumps.forEach((q, i) => CP.set(q, i * 3));
  const nearest = (A, n, p, ky) => { let b = 0, bd = 1e9; for (let i = 0, o = 0; i < n; i++, o += 3) { const x = A[o] - p[0], y = (A[o + 1] - p[1]) * ky, z = A[o + 2] - p[2], d = x * x + y * y + z * z; if (d < bd) { bd = d; b = i; } } nearD = Math.sqrt(bd); return b; };
  let nearD = 0;
  const mid = axisAt(y0 + crownH * 0.45);
  for (let i = 0, tries = 0; i < nCards && tries < nCards * 8; tries++) {
    let t = R(); const az = rnd(0, TAU);
    const rt = envAt(t, az);
    if (R() > (rt / (half * 1.15)) ** 1.6 + 0.05) continue;     // even in volume
    // one spray in nine stands out of the outline: no crown is a smooth ball
    const k = i % 9 === 4 ? rnd(1.02, 1.2) : R() < shell ? rnd(0.75, 1) : Math.sqrt(R());
    const c = axisAt(y0 + t * crownH);
    let p = [c[0] + Math.sin(az) * rt * k, c[1], c[2] + Math.cos(az) * rt * k];
    // toward the nearest clump
    const best = clumps[nearest(CP, NC, p, 1.14)];
    p = mix(p, best, gather * R() * 1.4);
    if (layers) { const g = crownH / layers, yy = p[1] + 0.3 * Math.sin(az * 2 + seed) * g; p[1] = lerp(p[1], (Math.round(yy / g - 0.5) + 0.5) * g, 0.62); }
    // the branch it hangs on
    const s = samples[nearest(SP, NS, p, 1)], bd = nearD;
    if (bd > ch * 3.4 && R() < 0.8) continue;                      // nothing to hang on
    const out = norm(sub(p, s[0])), rad = norm(sub(p, mid));
    let D = norm(add(add(add(add(V(0, 0, 0), out, 0.7), s[1], 0.35), rad, 0.5), V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)), f.wild ?? 0.4));
    if (f.hang) D = norm(add(V(rnd(-0.2, 0.2), -1, rnd(-0.2, 0.2)), rad, 0.25 * (1 - f.hang)));
    if (layers) D = norm([D[0], D[1] * 0.35 + rnd(-0.12, 0.12), D[2]]);
    const s_ = rnd(0.78, 1.2), H = ch * s_, W = cw * s_;
    const base = add(p, D, -H * 0.5);
    let face = norm(add(add(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)), rad, 0.8), V(0, 1, 0), layers ? 2.2 : f.tilt ?? 0.7));
    let X = norm(cross(D, face)); const N = cross(X, D);
    cards.push({ p, D, X, N, W, H, rad, s, base, bd });
    i++;
  }
  // cards in an order whose every beginning is spread over the crown
  const order = [], left = cards.slice(), few = Math.min(cards.length, Math.ceil(cards.length * 0.4));
  while (order.length < few) {
    let b = -1, bs = -1;
    for (let k = 0; k < 7; k++) {
      const j = Math.floor(R() * left.length), p = left[j].p; let d = 1e9;
      for (let o = 0; o < order.length; o++) { const q = order[o].p, e = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2; if (e < d) d = e; }
      if (d > bs) { bs = d; b = j; }
    }
    order.push(left[b]); left[b] = left[left.length - 1]; left.pop();
  }
  order.push(...left);

  // twigs from the branch to the foot of its card
  order.forEach((c, i) => {
    const d = sub(c.base, c.s[0]), l = len(d);
    if (l > 0.3 && l < ch * 3.5) twigs.push({ pts: [c.s[0], c.base], rad: [Math.min(0.012, Math.max(0.004, c.s[2] * 0.6)), 0.003], order: 3, rank: 0.6 + 0.4 * (i / order.length) });
  });

  // ---- tubes -----------------------------------------------------------------------------------
  const flare = f.flare ?? 0.55, buttress = Array.from({ length: 5 }, (_, i) => [(i / 5) * TAU + rnd(-0.35, 0.35), rnd(0.5, 1)]);
  const ribs = Math.max(4, Math.round((TAU * r0) / (bark.step ?? 0.07)));
  function tube(b, sides, fine) {
    const { pts, rad } = b, n = pts.length, idx = [], cap = sides >= 9;
    let X = null, v = 0;
    const keep = fine ? pts.map((_, i) => i) : b.trunk ? [1, 3, 5, Math.floor((n + 4) / 2), n - 1] : n > 3 ? [0, Math.floor(n / 2), n - 1] : [0, n - 1];
    const rings = [];
    keep.forEach((i, ri) => {
      const p = pts[i], T = norm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]));
      if (ri) v += len(sub(p, pts[keep[ri - 1]]));
      X = X ? norm(sub(X, T.map((c) => c * dot(X, T)))) : norm(cross(T, Math.abs(T[1]) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)));
      const Z = cross(X, T), first = M.n;
      for (let s = 0; s <= sides; s++) {
        const a = (s / sides) * TAU, d = [X[0] * Math.cos(a) + Z[0] * Math.sin(a), X[1] * Math.cos(a) + Z[1] * Math.sin(a), X[2] * Math.cos(a) + Z[2] * Math.sin(a)];
        let r = rad[i];
        if (b.trunk) {
          const g = Math.exp(-Math.max(0, p[1]) / (0.14 + r0 * 0.7));
          let k = 0; for (const [ba, bs] of buttress) k += bs * Math.max(0, Math.cos((a - ba) * 0.5)) ** 18;
          r *= 1 + g * flare * (0.55 + 0.75 * k);
          if (sides > 6) r *= 1 + 0.02 * Math.sin(a * 3 + p[1] * 2.1);
        }
        const o = d.map((c) => c * r);
        const shade = b.trunk ? 0.8 + 0.2 * clamp(p[1] / 0.35, 0, 1) - 0.12 * clamp((p[1] - clear) / (crownH * 0.4), 0, 1) : 0.82;
        M.vert(add(p, o), o, d, (s / sides) * (b.trunk ? ribs : Math.max(3, Math.round(ribs * rad[0] / r0))), v, b.rank, style, sway(p), shade, barkCol.map((c) => c * barkVar));
      }
      rings.push(first);
    });
    for (let i = 0; i + 1 < rings.length; i++) for (let s = 0; s < sides; s++) {
      const a = rings[i] + s, c = rings[i + 1] + s;
      idx.push(a, c + 1, c, a, a + 1, c + 1);
    }
    if (cap) { const t = rings[rings.length - 1]; for (let s = 1; s + 1 < sides; s++) idx.push(t, t + s, t + s + 1); }
    return idx;
  }
  const sway = (p) => clamp(p[1] / h, 0, 1) ** 1.6 * (0.3 + 0.7 * clamp(Math.hypot(p[0], p[2]) / half, 0, 1)) * h * 0.05;

  // three timber stakes and a tie (new trees); rank 0 like the trunk, or the pruning over a walk (shade.js) lifts their feet
  const extras = [];
  if (size.stakes) {
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + 0.5, x = Math.sin(a) * 0.46, z = Math.cos(a) * 0.46, s = 0.038, idx = [];
      const c = [0.47, 0.32, 0.16];
      const box = (cx, y0_, cz, hx, y1, hz, yaw, colr) => {
        const ca = Math.cos(yaw), sa = Math.sin(yaw), P = (u, y, v) => { const o = [u * ca + v * sa, 0, -u * sa + v * ca]; return [[cx + o[0], y, cz + o[2]], o]; };
        for (const [u, v] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
          const n = P(u, 0, v)[1], q = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([e, y]) => { const [p, o] = P(u * hx + e * v * hx, y ? y1 : y0_, v * hz - e * u * hz); return M.vert(p, [0, 0, 0], n, e, y, 0, STYLE.plain, 0, 1, colr); });
          idx.push(q[0], q[1], q[2], q[0], q[2], q[3]);
        }
        const q = [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([u, v]) => M.vert(P(u * hx, y1, v * hz)[0], [0, 0, 0], [0, 1, 0], u, v, 0, STYLE.plain, 0, 1.1, colr));
        idx.push(q[0], q[1], q[2], q[0], q[2], q[3]);
      };
      box(x, 0, z, s, 2.13, s, a, c);
      box(x / 2, 1.78, z / 2, 0.012, 1.84, 0.23, a, [0.03, 0.03, 0.03]); // the tie to the trunk
      extras.push({ idx, rank: 0.05 });
    }
  }

  const index = [];
  const bark0 = [...branches, ...twigs].sort((a, b) => a.rank - b.rank);
  const ranks = []; // [rank, index count so far] of the fine bark
  for (const b of bark0) {
    const s = b.trunk ? (r0 > 0.12 ? 14 : 9) : b.order === 1 ? (b.rad[0] > 0.07 ? 6 : 5) : 3;
    index.push(...tube(b, s, true)); ranks.push([b.rank, index.length]);
    if (b.trunk) for (const e of extras) index.push(...e.idx);
  }
  const fine = index.length;
  for (const b of branches) if (b.order < 2) index.push(...tube(b, b.trunk ? 6 : 3, false));
  for (const e of extras) index.push(...e.idx);
  const coarse = index.length;

  // ---- cards ----------------------------------------------------------------------------------
  const tiles = opt.tile ?? kind.tiles, N = order.length;
  order.forEach((c, i) => {
    const t = clamp((c.p[1] - y0) / crownH, 0, 1), ax = axisAt(c.p[1]);
    const e = envAt(t, Math.atan2(c.p[0] - ax[0], c.p[2] - ax[2])) || 1, deep = clamp(1 - Math.hypot(c.p[0] - ax[0], c.p[2] - ax[2]) / e, 0, 1) * (1 - t ** 3);
    const shade = lerp(1, f.dark ?? 0.5, clamp(deep * 1.2, 0, 1)) * lerp(0.78, 1.04, t);
    const nn = norm(add(c.N.map((v) => v * Math.sign(dot(c.N, c.rad) || 1)), c.rad, 1.5));
    const tint = 1 + (R() - 0.5) * (opt.uneven ? 0.4 : 0.22), warm = (R() - 0.5) * (opt.uneven ?? f.warm ?? 0.16), tl = tiles[Math.floor(R() * tiles.length)], flip = R() < 0.5 ? 1 : 0;
    const col = [tint * (1 + warm), tint, tint * (1 - warm)];
    const tx = tl % 4, ty = Math.floor(tl / 4), q = [];
    for (const [u, v] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { // v = 1: the foot of the spray
      const o = add(c.X.map((k) => k * u * c.W / 2), c.D, -v * c.H / 2);
      q.push(M.vert(add(c.p, o), o, nn, (tx + 0.5 + 0.49 * (flip ? -u : u)) / 4, (ty + 0.5 + 0.49 * v) / 4, i / N, STYLE.leaf, sway(c.p) + 0.02, shade, col));
    }
    index.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  });

  // ---- the picture quad: a square round the whole tree -----------------------------------------
  let top = 0, wide = 0;
  for (let i = 0; i < M.pos.length; i += 3) { top = Math.max(top, M.pos[i + 1]); wide = Math.max(wide, Math.hypot(M.pos[i], M.pos[i + 2])); }
  const cy = top / 2;
  let S = 0; for (let i = 0; i < M.pos.length; i += 3) S = Math.max(S, Math.hypot(M.pos[i], Math.max(0, M.pos[i + 1]) - cy, M.pos[i + 2]));
  S *= 1.02;
  const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => M.vert([0, cy, 0], [u, v, S], [0, 1, 0], u, v, 0, STYLE.picture, 0, 1, barkCol));
  index.push(q[0], q[1], q[2], q[0], q[2], q[3]);

  return {
    pos: Float32Array.from(M.pos), off: Float32Array.from(M.off), nor: Float32Array.from(M.nor), uv: Float32Array.from(M.uv),
    k: Float32Array.from(M.k), col: Float32Array.from(M.col), index: Uint32Array.from(index), count: M.n,
    fine, coarse, cards: N, ranks, S, cy, top, wide,
  };
}

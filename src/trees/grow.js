// Grows one tree from a kind's rule (src/trees/kinds/) and a seed: a tapering trunk with a flare,
// limbs, branches and twigs as tubes, and the crown as leaf cards (a spray of leaves drawn in code,
// src/trees/leaves.js). Pure arithmetic: runs under node too.
//
// How a crown gets its shape: the kind gives an outline (`env`: half width against height in the
// crown) and a clump pattern. Points are scattered inside it, and the wood grows toward them by space
// colonization (src/trees/colony.js; `colony` in the kind's form says how), as thick as what it carries.
// Conifers, pines and shrubs keep a rule of their own: limbs drawn to the outline. Every spray of leaves sits on
// the nearest wood. So the outline is the kind's, and there are holes where the clumps leave them.
//
// One buffer for all levels of detail. Index order: [bark, fine] [bark, coarse] [cards] [picture quad].
// Cards and bark pieces are sorted by `rank`: how many are drawn is only a count (src/trees/shade.js).
//
// Vertex layout: position; aOff = position minus the piece's centre or axis (the shader scales it);
// normal; uv; aK = (rank, style, sway, shade); color = bark colour, or a card's tint.

import { branchesOf, colonize, keep } from './colony.js';

export const STYLE = { smooth: 0, ridged: 1, plates: 2, flaky: 3, banded: 4, plain: 5, patchy: 6, leaf: 16, bloom: 17, picture: 32 }; // bloom: a spray with a second colour (leaves.js)

export function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const FIELDS = [['pos', 3], ['off', 3], ['nor', 3], ['uv', 2], ['k', 4], ['col', 3]]; // of a vertex
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const V = (x, y, z) => [x, y, z];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); // (Math.hypot is ten times slower)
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
  constructor(room = 6000) { this.n = 0; this.room = room; for (const [f, k] of FIELDS) this[f] = new Float32Array(room * k); }
  vert(p, o, n, u, v, rank, style, sway, shade, c) {
    if (this.n === this.room) { this.room *= 2; for (const [f, k] of FIELDS) { const a = new Float32Array(this.room * k); a.set(this[f]); this[f] = a; } }
    const i = this.n * 3, j = this.n * 2, k = this.n * 4, { pos, off, nor, uv, k: K, col } = this;
    pos[i] = p[0]; pos[i + 1] = p[1]; pos[i + 2] = p[2]; off[i] = o[0]; off[i + 1] = o[1]; off[i + 2] = o[2]; nor[i] = n[0]; nor[i + 1] = n[1]; nor[i + 2] = n[2];
    uv[j] = u; uv[j + 1] = v; K[k] = rank; K[k + 1] = style; K[k + 2] = sway; K[k + 3] = shade; col[i] = c[0]; col[i + 1] = c[1]; col[i + 2] = c[2];
    return this.n++;
  }
}

/**
 * @param kind  a rule from src/trees/kinds/ (see docs/streets/reports/trees.md for the fields)
 * @param size  one of kind.sizes: { h, w, dbh, clear, cards } (metres; trunk width at 1.37 m)
 * @param seed  any integer
 * @param opt   { leaf: share of the cards, spend: share the season may cost (what the cards leave of it goes into wood), cardScale,
 *                along: sprays sit on the wood itself, tile, flower: { tile, second: [r, g, b], share }, uneven: colour spread between sprays }  from the season
 */
export function growTree(kind, size, seed, opt = {}) {
  const R = rng(seed), rnd = (a, b) => a + (b - a) * R(), M = new Mesh();
  const f = { ...kind.form, ...size.form };
  const { h, w, dbh } = size, clear = size.clear ?? h * 0.3, half = w / 2, crownH = h - clear * (f.skirt ?? 0.9), y0 = h - crownH;
  const bark = kind.bark, barkCol = kind.bark.rgb, style = STYLE[bark.style] ?? 0;
  const barkVar = 1 + (R() - 0.5) * 0.16;

  // ---- outline: half width at a height and a direction, with clumps ----------------------------
  const lobes = Array.from({ length: 5 }, () => ({ a: rnd(0, TAU), y: rnd(0.1, 0.95), s: rnd(0.55, 1) }));
  const boughs = Array.from({ length: 11 }, () => ({ a: rnd(0, TAU), y: rnd(0.05, 1), s: rnd(-0.6, 1) })); // smaller ones: a crown is no ball
  const lean = [rnd(-1, 1) * (f.lean ?? 0.03) * h, rnd(-1, 1) * (f.lean ?? 0.03) * h];
  const envAt = (t, az) => {
    let r = curve(f.env, t);
    let b = 0;
    for (const l of lobes) b += l.s * Math.exp(-(((t - l.y) / 0.22) ** 2)) * Math.max(0, Math.cos(az - l.a)) ** 2;
    let c = 0;
    for (const l of boughs) { const d = (t - l.y) / 0.11; if (d * d < 6) c += l.s * Math.exp(-d * d) * Math.max(0, Math.cos(az - l.a)) ** 7; }
    return half * r * (1 + (f.lumpy ?? 0.22) * (b - 0.45 + 1.15 * (c - 0.12) * Math.min(1, t * 4)));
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
  let strings = Infinity; // strings: how many twigs hang from the wood to the foot of a spray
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
  const nl = Math.round((f.limbs ?? 8) * (size.limbs ?? 1)), colony = f.colony ?? null, begun = [];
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
    if (colony) { begun.push([S, add(S, D, L * (f.arch ?? 0.5)), E, L]); continue; }
    const ra = Math.min(trunkR(hs) * (f.split ? 0.74 : 0.55), r0 * (f.limbR ?? 0.42)) * rnd(0.85, 1.05);
    limbs.push([limb(S, add(S, D, L * (f.arch ?? 0.5)), E, Math.max(0.011, ra), Math.max(0.006, ra * 0.22), 1, 5, 0.02 + 0.1 * (i / nl)), az, L, ra]);
  }
  const inside = (p) => {
    const t = (p[1] - y0) / crownH; if (t < 0 || t > 1) return false;
    const c = axisAt(p[1]), dx = p[0] - c[0], dz = p[2] - c[2];
    return Math.sqrt(dx * dx + dz * dz) < envAt(t, Math.atan2(dx, dz));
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
  for (let y = Math.max(clear, h * 0.3); y < leaderTop && !colony; y += 0.5) samples.push([onTrunk(y), V(0, 1, 0), trunkR(y)]);

  const cw = (size.card ?? kind.card)[0] * (opt.cardScale ?? 1), ch = (size.card ?? kind.card)[1] * (opt.cardScale ?? 1);
  const nCards = Math.max(24, Math.round(size.cards * 1.25 * (opt.leaf ?? 1)));
  const clumps = Array.from({ length: f.clumps ?? 26 }, () => { // directions where foliage gathers
    const t = Math.sqrt(R()) * 0.98, az = rnd(0, TAU), k = Math.cbrt(rnd(0.25, 1));
    return [t, az, k];
  }).map(([t, az, k]) => { const r = envAt(t, az) * k * 0.92, c = axisAt(y0 + t * crownH); return [c[0] + Math.sin(az) * r, c[1], c[2] + Math.cos(az) * r]; });
  const layers = f.layers ?? 0, gather = f.gather ?? 0.35, shell = f.shell ?? 0.55;
  const NC = clumps.length, CP = new Float32Array(NC * 3); clumps.forEach((q, i) => CP.set(q, i * 3));
  const nearest = (A, n, p, ky) => { let b = 0, bd = 1e9; for (let i = 0, o = 0; i < n; i++, o += 3) { const x = A[o] - p[0], y = (A[o + 1] - p[1]) * ky, z = A[o + 2] - p[2], d = x * x + y * y + z * z; if (d < bd) { bd = d; b = i; } } nearD = Math.sqrt(bd); return b; };
  let nearD = 0;
  /** A place for leaves: scattered in the outline, more of them near its skin and toward the clumps. out: beyond the outline. */
  function scatter(out) {
    for (;;) {
      const t = R(), az = rnd(0, TAU), rt = envAt(t, az);
      if (R() > (rt / (half * 1.15)) ** 1.6 + 0.05) continue;     // even in volume
      const k = out ? rnd(1.02, 1.2) : R() < shell ? rnd(0.75, 1) : Math.sqrt(R());
      const c = axisAt(y0 + t * crownH), p = [c[0] + Math.sin(az) * rt * k, c[1], c[2] + Math.cos(az) * rt * k];
      const q = mix(p, clumps[nearest(CP, NC, p, 1.14)], gather * R() * 1.4);
      if (layers) { const g = crownH / layers, yy = q[1] + 0.3 * Math.sin(az * 2 + seed) * g; q[1] = lerp(q[1], (Math.round(yy / g - 0.5) + 0.5) * g, 0.62); }
      return q;
    }
  }

  // ---- the wood of the crown: by space colonization (colony.js), or by the kind's own rule (above) -
  if (colony) branches.push(...crownWood());
  function crownWood() {
    const U = Math.cbrt(crownH * w * w), step = U * (colony.step ?? 0.034), kill = step * (colony.kill ?? 1.9), nAir = colony.air ?? 1050, air = new Float32Array(nAir * 3 + begun.length * 3);
    const reachOf = 0.9; // the sprays reach on from the last wood to the outline
    let n = 0;
    for (let i = 0; i < nAir; i++) {
      const p = scatter(i % 9 === 4), c = axisAt(p[1]);
      p[0] = c[0] + (p[0] - c[0]) * reachOf; p[2] = c[2] + (p[2] - c[2]) * reachOf; if (p[1] > y0 + crownH * 0.5) p[1] = y0 + crownH * 0.5 + (p[1] - y0 - crownH * 0.5) * (reachOf + 0.03);
      if (p[1] < leaderTop && (p[0] - c[0]) ** 2 + (p[2] - c[2]) ** 2 < kill * kill * 0.5) continue; // the trunk is there
      air.set(p, n); n += 3;
    }
    const starts = begun.map(([A, C, E, L]) => { // the kind's own angle where a limb leaves the trunk
      air.set(E, n); n += 3;
      const m = Math.max(2, Math.round(L * (colony.start ?? 0.4) / step)), l = [A];
      for (let i = 1; i <= m; i++) l.push(bez(A, C, E, (i / m) * (colony.start ?? 0.4)));
      return l;
    });
    if (leaderTop < h * 0.95) starts.push([onTrunk(leaderTop), add(onTrunk(leaderTop), norm(sub(onTrunk(leaderTop), onTrunk(leaderTop - 0.5))), step)]); // the trunk itself goes on and forks
    const T = colonize({ air: air.subarray(0, n), limbs: starts, step, reach: step * (colony.reach ?? 7), kill, stiff: colony.stiff, light: colony.light, droop: colony.droop, push: colony.push, wild: colony.wild, heart: axisAt(clear + crownH * 0.12), most: 1600, R });
    // ---- pipes: as thick as all that hangs above
    const power = 1 / (colony.pipe ?? 2.2), sum = starts.map(() => 0); let all = 0;
    for (let j = 0; j < T.n; j++) if (T.parent[j] < 0) { sum[-1 - T.parent[j]] += T.pipes[j]; all += T.pipes[j]; }
    const pipe = trunkR(clear) * 0.96 / all ** power, thick = (k) => pipe * k ** power, node = (j) => [T.X[j], T.Y[j], T.Z[j]];
    trunk.pts.forEach((p, i) => { if (p[1] <= clear) return; let k = 0; starts.forEach((l, q) => { if (l[0][1] >= p[1] - 0.05) k += sum[q]; }); trunk.rad[i] = Math.max(0.012, Math.min(trunk.rad[i], thick(k) * 1.04)); });
    for (let j = 0; j < T.n; j++) {
      const p = T.parent[j], q = p < 0 ? starts[-1 - p][0] : node(p), here = node(j);
      if (T.pipes[j] < all * 0.045 || T.main[j] < 0) samples.push([here, norm(sub(here, q)), thick(T.pipes[j]), T.main[j] < 0]);
    }
    // ---- branches as tubes, within the triangles this size may spend
    const list = branchesOf(T), [a, b, c, afar] = size.wood, spend = opt.spend ?? opt.leaf ?? 1, more = Math.max(0, spend - (opt.leaf ?? 1)) * size.cards * 2.5;
    const budget = [a * 0.94 + more * 0.7, b * 0.95 + more, b * 0.95 + (c - b) * spend * (f.hang ? 0.3 : 0.92) + more], coarse = Math.max(6, Math.floor((afar + more * 0.27) / 6));
    const made = list.map(({ nodes, from, pipes }, i) => {
      const foot = from < 0 ? starts[-1 - from][0] : node(from), pts = [foot, ...nodes.map(node)], r = thick(pipes), rad = [Math.min(r * 1.06, from < 0 ? trunkR(foot[1]) * 0.8 : thick(T.pipes[from]) * 0.95), ...nodes.map((j) => thick(T.pipes[j]))];
      rad[rad.length - 1] *= 0.5;
      return { pts, rad, order: from < 0 ? 1 : 2, len: nodes.length, sides: r > 0.07 ? 6 : r > 0.035 ? 5 : r > 0.018 ? 4 : 3, i };
    });
    const share = (part, tris) => { // how many pieces each branch gets: so many steps to a piece, as few as fit
      let lo = colony.smooth ?? 1.2, hi = 40; const cost = (k) => part.reduce((s, t) => s + 2 * t.sides * Math.max(1, Math.min(t.len, Math.round(t.len / k))), 0);
      if (cost(lo) > tris) { for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (cost(m) > tris) lo = m; else hi = m; } } else hi = lo;
      for (const t of part) t.segs = Math.max(1, Math.min(t.len, Math.round(t.len / hi)));
    };
    const lead = Math.min(made.length, Math.max(3, Math.round(budget[0] / 36)));
    for (const t of made.slice(0, lead)) t.sides = Math.min(t.sides, 5);
    share(made.slice(0, lead), budget[0]); share(made.slice(lead), budget[2] - budget[0]);
    // the rank at which a branch goes is where its triangles stand on that curve
    let used = 0; const out = [];
    for (const t of made) {
      used += 2 * t.sides * t.segs; if (used > budget[2]) break;
      const at = used <= budget[0] ? 0.02 + 0.1 * used / budget[0] : used <= budget[1] ? 0.15 + 0.4 * (used - budget[0]) / (budget[1] - budget[0]) : 0.6 + 0.4 * (used - budget[1]) / (budget[2] - budget[1]);
      const ix = keep(t.pts, t.segs + 1); out.push({ pts: ix.map((i) => t.pts[i]), rad: ix.map((i) => t.rad[i]), order: t.order, rank: at, sides: t.sides });
    }
    // the few of them that are drawn from afar
    let k = coarse, m = 0; while (m < out.length && k > 0 && m < coarse * 0.62) { out[m].far = 1; k--; m++; }
    for (let i = 0; i < m && k > 0; i++) if (out[i].pts.length > 2) { out[i].far = 2; k--; }
    strings = f.hang ? Math.floor((c - b) * spend * 0.6 / 6) : 0;
    return out;
  }

  // ---- sprays: each hangs on the nearest wood ------------------------------------------------------
  const cards = [], twigs = [], NS = samples.length, SP = new Float32Array(NS * 3); samples.forEach((q, i) => SP.set(q[0], i * 3));
  const mid = axisAt(y0 + crownH * 0.45), along = colony && opt.along && !f.hang; // along: bare twigs and blossom go on where the wood ends, and sit along it
  if (along) {
    const ends = samples.filter((s) => s[3]), rest = samples.filter((s) => !s[3]);
    for (const l of [ends, rest]) for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)), t = l[i]; l[i] = l[j]; l[j] = t; }
    for (let i = 0; i < nCards; i++) {
      const tip = i < ends.length, s = tip ? ends[i] : rest[(i - ends.length) % rest.length], rad = norm(sub(s[0], mid)), T = s[1], turn = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1));
      let D = tip ? norm(add(add(T, turn, 0.25), rad, 0.25)) : norm(add(add(add(V(0, 0, 0), T, 0.55), norm(add(turn, T, -dot(turn, T))), 0.75), rad, 0.45));
      if (layers) D = norm([D[0], D[1] * 0.4, D[2]]);
      let s_ = rnd(0.78, 1.2) * (tip ? 1 : 0.88);
      const e = add(s[0], D, ch * s_), t = clamp((e[1] - y0) / crownH, 0, 1), c = axisAt(e[1]), over = Math.max(Math.hypot(e[0] - c[0], e[2] - c[2]) / (envAt(t, Math.atan2(e[0] - c[0], e[2] - c[2])) * 1.08 + 0.1), e[1] / h);
      if (over > 1) s_ *= Math.max(0.55, 1 - (over - 1) * 4);        // shorter where it would stand out of the outline
      const H = ch * s_, W = cw * s_, p = add(s[0], D, H * 0.47), face = norm(add(add(turn, rad, 0.5), V(0, 1, 0), layers ? 1.4 : 0.3)), X = norm(cross(D, face));
      cards.push({ p, D, X, N: cross(X, D), W, H, rad, s, base: s[0], bd: 0 });
    }
  } else for (let i = 0, tries = 0; i < nCards && tries < nCards * 8; tries++) {
    // one spray in nine stands out of the outline: no crown is a smooth ball
    let p = scatter(i % 9 === 4);
    const s = samples[nearest(SP, NS, p, colony && layers ? 1.8 : 1)], bd = nearD;
    if (bd > ch * 3.4 && R() < 0.8) continue;                      // nothing to hang on
    const out = norm(sub(p, s[0])), rad = norm(sub(p, mid));
    let D = norm(add(add(add(add(V(0, 0, 0), out, 0.7), s[1], 0.35), rad, 0.5), V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)), f.wild ?? 0.4));
    // a curtain hangs straight down at the sides; on top of the dome the sprays lie over it like thatch before they hang
    let lie = 0;
    if (f.hang) {
      const t = clamp(((p[1] - y0) / crownH - 0.5) / 0.35, 0, 1), c = axisAt(p[1]), x = p[0] - c[0], z = p[2] - c[2], a = Math.hypot(x, z) > 0.5 ? Math.atan2(z, x) + rnd(-0.4, 0.4) : rnd(0, Math.PI * 2);
      lie = t * t * (3 - 2 * t); D = norm(V(rnd(-0.2, 0.2) + 1.5 * lie * Math.cos(a), -1 + 0.45 * lie, rnd(-0.2, 0.2) + 1.5 * lie * Math.sin(a)));
    }
    if (layers) D = norm([D[0], D[1] * 0.35 + rnd(-0.12, 0.12), D[2]]);
    const s_ = rnd(0.78, 1.2), H = ch * s_, W = cw * s_;
    if (colony && !f.hang) { const y = p[1]; p = add(s[0], D, H * 0.47); if (layers) p[1] = lerp(p[1], y, 0.8); } // its foot on the wood
    if (f.hang) for (let k = 0; k < 14; k++) { // a curtain hangs from the crown: nothing of it stands up out of the outline
      const e = add(p, D, -H * 0.5), t = (e[1] - y0) / crownH, c = axisAt(e[1]), x = e[0] - c[0], z = e[2] - c[2], over = Math.hypot(x, z) / (envAt(clamp(t, 0, 1), Math.atan2(x, z)) * 1.04);
      if (t < 0.97 && over <= 1) break;
      if (t > 0.6) p[1] -= H * 0.12; else { p[0] -= x * (1 - 1 / over); p[2] -= z * (1 - 1 / over); }
    }
    const base = add(p, D, -H * 0.5);
    let face = norm(add(add(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)), rad, 0.8 + 1.5 * lie), V(0, 1, 0), layers ? 2.2 : (f.tilt ?? 0.7) + 1.5 * lie));
    let X = norm(cross(D, face)); const N = cross(X, D);
    cards.push({ p, D, X, N, W, H, rad, s, base, bd });
    i++;
  }
  // cards in an order whose every beginning is spread over the crown
  const order = [], left = cards.slice(), few = Math.min(cards.length, Math.ceil(cards.length * 0.4)), CH = new Float32Array(few * 3);
  while (order.length < few) {
    let b = -1, bs = -1;
    for (let k = 0; k < 7; k++) {
      const j = Math.floor(R() * left.length), p = left[j].p, x = p[0], y = p[1], z = p[2]; let d = 1e9;
      for (let o = 0, e = order.length * 3; o < e; o += 3) { const u = CH[o] - x, v = CH[o + 1] - y, w = CH[o + 2] - z, q = u * u + v * v + w * w; if (q < d) { d = q; if (d <= bs) break; } }
      if (d > bs) { bs = d; b = j; }
    }
    CH.set(left[b].p, order.length * 3); order.push(left[b]); left[b] = left[left.length - 1]; left.pop();
  }
  order.push(...left);

  // twigs from the branch to the foot of its card
  if (strings) order.forEach((c, i) => {
    const d = sub(c.base, c.s[0]), l = len(d);
    if (l > 0.3 && l < ch * 3.5 && twigs.length < strings) twigs.push({ pts: [c.s[0], c.base], rad: [Math.min(0.012, Math.max(0.004, c.s[2] * 0.6)), 0.003], order: 3, rank: 0.6 + 0.4 * (strings < Infinity ? twigs.length / strings : i / order.length) });
  });

  // ---- tubes -----------------------------------------------------------------------------------
  const nTrunk = trunk.pts.length; // so many points without the end below, which only the near tree has
  { // the trunk runs out between its uppermost limbs, or it ends in a flat cut
    const P = trunk.pts[nTrunk - 1], d = norm(sub(P, trunk.pts[nTrunk - 2])), R = trunk.rad[nTrunk - 1];
    if (R > 0.02) for (const [k, q] of [[1, 0.7], [2.2, 0.08]]) { trunk.pts.push(add(P, d, R * k)); trunk.rad.push(R * q); }
  }
  /** 1 at the trunk's bark, 0 a trunk's width out: there a limb takes the trunk's light and roundness, or its foot is a stub laid on it. */
  const joins = (q, y = clamp(q[1], 0, leaderTop), c = onTrunk(y), x = q[0] - c[0], z = q[2] - c[2], l = Math.hypot(x, z)) => [clamp(2 - l / trunkR(y), 0, 1) * clamp((leaderTop - q[1]) * 2, 0, 1), l > 1e-4 ? V(x / l, 0, z / l) : V(1, 0, 0)];
  const flare = f.flare ?? 0.55, buttress = Array.from({ length: 5 }, (_, i) => [(i / 5) * TAU + rnd(-0.35, 0.35), rnd(0.5, 1)]);
  const ribs = Math.max(4, Math.round((TAU * r0) / (bark.step ?? 0.07)));
  function tube(b, sides, fine) {
    const { pts, rad } = b, n = pts.length, idx = [], cap = sides >= 9;
    let X = null, v = 0;
    const at = fine ? pts.map((_, i) => i) : b.trunk ? [1, 3, 5, Math.floor((nTrunk + 4) / 2), nTrunk - 1] : (b.far ? b.far > 1 : n > 3) ? [0, Math.floor(n / 2), n - 1] : [0, n - 1], rank = b.far && !fine ? Math.min(b.rank, 0.08) : b.rank;
    const rings = [];
    at.forEach((i, ri) => {
      const p = pts[i], T = norm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]));
      if (ri) v += len(sub(p, pts[at[ri - 1]]));
      X = X ? norm(sub(X, T.map((c) => c * dot(X, T)))) : norm(cross(T, Math.abs(T[1]) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)));
      const Z = cross(X, T), first = M.n;
      for (let s = 0; s <= sides; s++) {
        const a = (s / sides) * TAU, d = [X[0] * Math.cos(a) + Z[0] * Math.sin(a), X[1] * Math.cos(a) + Z[1] * Math.sin(a), X[2] * Math.cos(a) + Z[2] * Math.sin(a)];
        let r = rad[i];
        if (b.trunk) {
          const g = Math.exp(-Math.max(0, p[1]) / (0.14 + r0 * 0.7));
          let k = 0; for (const [ba, bs] of buttress) k += bs * Math.cos((a - ba) * 0.5) ** 18; // (the same at 0 and a full turn, where the bark closes)
          r *= 1 + g * flare * (0.55 + 0.75 * k);
          if (sides > 6) r *= 1 + 0.02 * Math.sin(a * 3 + p[1] * 2.1);
        }
        const o = d.map((c) => c * r);
        let shade = 0.8 + 0.2 * clamp(p[1] / 0.35, 0, 1) - 0.12 * clamp((p[1] - clear) / (crownH * 0.4), 0, 1), n = d;
        if (!b.trunk) { const [k, out] = b.order === 1 ? joins(add(p, o)) : [0]; if (k) n = norm(mix(d, out, k)); shade = lerp(0.82, shade, k); }
        M.vert(add(p, o), o, n, (s / sides) * (b.trunk ? ribs : Math.max(3, Math.round(ribs * rad[0] / r0))), v, rank, style, sway(p), shade, barkCol.map((c) => c * barkVar));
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
  const sway = (p) => clamp(p[1] / h, 0, 1) ** 1.6 * (0.3 + 0.7 * clamp(Math.sqrt(p[0] * p[0] + p[2] * p[2]) / half, 0, 1)) * h * 0.05;

  // three timber stakes and a tie (new trees); rank 0 like the trunk, or the pruning over a walk (shade.js) lifts their feet
  const extras = [];
  if (size.stakes) {
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + 0.5, x = Math.sin(a) * 0.46, z = Math.cos(a) * 0.46, s = 0.024, idx = [];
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
      box(x, 0, z, s, 1.72, s, a, c);
      box(x / 2, 1.46, z / 2, 0.009, 1.5, 0.23, a, [0.03, 0.03, 0.03]); // the tie to the trunk
      extras.push({ idx, rank: 0.05 });
    }
  }

  const index = [];
  const bark0 = [...branches, ...twigs].sort((a, b) => a.rank - b.rank);
  const ranks = []; // [rank, index count so far] of the fine bark
  for (const b of bark0) {
    const s = b.trunk ? (r0 > 0.12 ? 14 : 9) : b.sides ?? (b.order === 1 ? (b.rad[0] > 0.07 ? 6 : 5) : 3);
    index.push(...tube(b, s, true)); ranks.push([b.rank, index.length]);
    if (b.trunk) for (const e of extras) index.push(...e.idx);
  }
  const fine = index.length;
  for (const b of branches) if (colony ? b.trunk || b.far : b.order < 2) index.push(...tube(b, b.trunk ? 6 : 3, false));
  for (const e of extras) index.push(...e.idx);
  const coarse = index.length;

  // ---- cards ----------------------------------------------------------------------------------
  const tiles = opt.tile ?? kind.tiles, N = order.length, F = opt.flower; // flower: { tile, second colour, share: of the sprays, those on the sunny side }
  const inFlower = F?.share ? F.share * (0.5 + R()) : 1;
  order.forEach((c, i) => {
    const t = clamp((c.p[1] - y0) / crownH, 0, 1), ax = axisAt(c.p[1]);
    const e = envAt(t, Math.atan2(c.p[0] - ax[0], c.p[2] - ax[2])) || 1, deep = clamp(1 - Math.hypot(c.p[0] - ax[0], c.p[2] - ax[2]) / e, 0, 1) * (1 - t ** 3);
    const shade = lerp(1, f.dark ?? 0.5, clamp(deep * 1.2, 0, 1)) * lerp(0.78, 1.04, t);
    const nn = norm(add(c.N.map((v) => v * Math.sign(dot(c.N, c.rad) || 1)), c.rad, 1.5));
    const tint = 1 + (R() - 0.5) * (opt.uneven ? 0.4 : 0.22), warm = (R() - 0.5) * (opt.uneven ?? f.warm ?? 0.16), flip = R() < 0.5 ? 1 : 0;
    const bloom = F && (inFlower >= 1 || (R() < inFlower * 2 && t > 0.35 && deep < 0.45 && c.D[1] > -0.3)), tl = bloom ? F.tile : tiles[Math.floor(R() * tiles.length)];
    const col = bloom ? F.second : [tint * (1 + warm), tint, tint * (1 - warm)], bright = bloom ? (F.share ? shade : Math.sqrt(shade)) * tint : shade; // (white throws the light about inside the crown)
    const tx = tl % 4, ty = Math.floor(tl / 4), q = [], bend = (R() < 0.5 ? -1 : 1) * lerp(0.07, 0.17, R()) * (f.hang ? 0.4 : 1) * c.W;
    for (const [u, v] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { // v = 1: the foot of the spray
      // folded along its diagonal, and its light turned outward toward each corner: no spray is a flat card
      // (o: from where it hangs or from its middle, the point it grows from in the distance)
      const o = add(add(c.X.map((k) => k * u * c.W / 2), c.D, ((f.hang ? 1 : 0) - v) * c.H / 2), c.N, u * v * bend), n = norm(add(add(nn, c.X, u * 0.45), c.D, -v * 0.4));
      q.push(M.vert(add(f.hang ? c.base : c.p, o), o, n, (tx + 0.5 + 0.49 * (flip ? -u : u)) / 4, (ty + 0.5 + 0.49 * v) / 4, i / N, bloom ? STYLE.bloom : STYLE.leaf, sway(c.p) + 0.02, bright, col));
    }
    index.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  });

  // ---- the picture quad: a square round the whole tree -----------------------------------------
  let top = 0, wide = 0, S = 0; const P = M.pos, PE = M.n * 3;
  for (let i = 0; i < PE; i += 3) { top = Math.max(top, P[i + 1]); wide = Math.max(wide, P[i] * P[i] + P[i + 2] * P[i + 2]); }
  const cy = top / 2; wide = Math.sqrt(wide);
  for (let i = 0; i < PE; i += 3) { const y = Math.max(0, P[i + 1]) - cy; S = Math.max(S, P[i] * P[i] + y * y + P[i + 2] * P[i + 2]); }
  S = Math.sqrt(S);
  S *= 1.02;
  const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => M.vert([0, cy, 0], [u, v, S], [0, 1, 0], u, v, 0, STYLE.picture, 0, 1, barkCol));
  index.push(q[0], q[1], q[2], q[0], q[2], q[3]);

  return {
    pos: M.pos.subarray(0, M.n * 3), off: M.off.subarray(0, M.n * 3), nor: M.nor.subarray(0, M.n * 3), uv: M.uv.subarray(0, M.n * 2),
    k: M.k.subarray(0, M.n * 4), col: M.col.subarray(0, M.n * 3), index: Uint32Array.from(index), count: M.n,
    fine, coarse, cards: N, ranks, S, cy, top, wide,
  };
}

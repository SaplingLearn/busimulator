// The room of a trolley as the one sees it who is in it (src/tram-inside.js shows it): shapes with soft edges, and a material of its own.
//
//   drawRoom(S, rgb) -> RoomBuilder      section S of src/tram-car.js: floor, lining, windows, seats, poles, lamps, ends
//   drawLeaf(type, w, rgb)               the side of a door's leaf, w m wide, that looks into the car (x 0 to w, its outside at z 0, the car at -z)
//   roomMaterial(uniforms, sheet)        what all of it is drawn with. uniforms: uNight of the trains; sheet: src/trolley-ads.js, for the cards over the windows
//
// THE LIGHT is the car's own, worked out in every pixel from where it is in the car: two rows of lamps under the ceiling, the windows on both
// sides by day, what floor and lining throw back, and sun that falls in through the windows. None of the street's lights and no shadow map: the train
// throws a shadow over its own inside there, and only its outside can be wet, dusty or lacquered. Corners and what is under the seats are
// shaded by the vertex (soften()): worked out once, when the room is made.
//
// SURFACES are drawn at real size from the place in the car, no texture: every pattern fades into its mean before it is finer than the pixels,
// so nothing shimmers. KIND says which; the numbers are in the shader below.
//
// Frame of a section: x along, y up from the top of the rails, z across. Sources: refs/survey/trolley-inside.md.
import * as THREE from 'three';
import { BENCHES, CAR, SECTIONS, dToX } from './tram-car.js';
import { NOSE } from './trolley-body.js';
import { SKY_GLSL, skyUniforms } from './look.js';
import { SHORTS, uvOf } from './trolley-ads.js';

const KIND = { panel: 0, speckle: 1, ribs: 2, vinyl: 3, steel: 4, lamp: 5, wood: 6, card: 7, glow: 8, pleats: 9 };
export const POSTER = { w: 0.55, h: 0.3, gap: 0.14 };
const F = CAR.floor, C = CAR.ceiling, Z = CAR.wall, HALF = CAR.half;
const COVE = [2.57, 0.95];            // the cove: from the wall at that height up to the ceiling, so far from the middle
const PANE = [1.475, 2.515], RUBBER = 0.022; // m: a window's opening from .. to; how wide the rubber round a pane is
const ROWS_AT = 0.52;                 // m from the middle: the two rows of lamps
/** Of a bench, m from its middle towards where one looks: the seat's front edge. Who sits has his place there (src/tram-car.js). */
const SEAT = { front: 0.25, back: -0.19, high: 0.45, lean: 0.2, w: 0.19 };

// ---- colours: [kind, colour, gloss 0..1] ---------------------------------------------------------------------------------------
const BOTH = {
  lining: [KIND.panel, 0xd9dad6, 0.25], ceiling: [KIND.panel, 0xe3e3df, 0.12], trim: [KIND.panel, 0xaab0b2, 0.35], duct: [KIND.ribs, 0x8b9193, 0.3], housing: [KIND.panel, 0xc3c7c7, 0.3],
  rubber: [KIND.panel, 0x24272a, 0.3], shell: [KIND.panel, 0xa6abac, 0.4], seat: [KIND.vinyl, 0x4b6690, 0.3], steel: [KIND.steel, 0xd4d6d6, 1], strap: [KIND.panel, 0x2b2f33, 0.35],
  tape: [KIND.panel, 0xcfae45, 0.25], sign: [KIND.panel, 0x121517, 0.6], amber: [KIND.glow, 0xf0a844, 0], lamp: [KIND.lamp, 0xfff6e8, 0], frame: [KIND.panel, 0x9ba1a3, 0.35], pleats: [KIND.pleats, 0x595d60, 0.1], plate: [KIND.ribs, 0x84898b, 0.5],
};
const LOW = { ...BOTH, floor: [KIND.speckle, 0x6a6f72, 0.35], tread: [KIND.ribs, 0x4a4e51, 0.35], lower: [KIND.panel, 0xc4c9c7, 0.3], bulkhead: [KIND.panel, 0xcdd1cf, 0.3], edge: [KIND.ribs, 0xc9a640, 0.3], leaf: [KIND.panel, 0xcfd2d0, 0.3], side: [KIND.panel, 0xcfd2d0, 0.3] };
/** The high car: a red-brown ribbed floor, dark wood at the doors and behind the driver (photographs, refs/survey/trolley-inside.md). */
const HIGH = { ...BOTH, floor: [KIND.speckle, 0x7d574b, 0.35], tread: [KIND.ribs, 0x6b4438, 0.35], lower: [KIND.panel, 0xc9c8c1, 0.3], bulkhead: [KIND.wood, 0x6f4a37, 0.35], edge: [KIND.ribs, 0xc9a640, 0.3], leaf: [KIND.panel, 0xcfd0cc, 0.3], side: [KIND.wood, 0x6f4a37, 0.35] };
const palettes = new Map();
const palette = (rgb, car) => { if (!palettes.has(car)) palettes.set(car, Object.fromEntries(Object.entries(car ? HIGH : LOW).map(([k, [kind, hex, gloss]]) => [k, { kind, c: rgb(hex), gloss }]))); return palettes.get(car); };

// ---- shapes ----------------------------------------------------------------------------------------------------------------------
const norm = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), soft = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Triangles with a normal for every corner; they turn their front where the normals point. */
class RoomBuilder {
  constructor(shade = () => 1) { this.pos = []; this.nor = []; this.col = []; this.surf = []; this.m = null; this.shade = shade; this.at = null; }
  /** In a frame of its own from here on: origin, which way x looks (1, -1), turned by `a` about z. null: the section's. */
  place(at) { this.at = at && { ...at, c: Math.cos(at.a ?? 0), s: Math.sin(at.a ?? 0) }; return this; }
  out(p, n) { const A = this.at; return A ? [[A.x + A.t * (p[0] * A.c - p[1] * A.s), A.y + p[0] * A.s + p[1] * A.c, A.z + p[2]], [A.t * (n[0] * A.c - n[1] * A.s), n[0] * A.s + n[1] * A.c, n[2]]] : [p, n]; }
  /** p, n: corners and their normals. uv: of a card, in place of the gloss and the shade. */
  tri(p, n, uv = null) {
    const P = [], N = []; for (let i = 0; i < 3; i++) { const [a, b] = this.out(p[i], n[i]); P.push(a); N.push(b); }
    const [a, b, c] = P, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], g = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (Math.hypot(...g) < 1e-9) return;
    const q = g[0] * (N[0][0] + N[1][0] + N[2][0]) + g[1] * (N[0][1] + N[1][1] + N[2][1]) + g[2] * (N[0][2] + N[1][2] + N[2][2]);
    for (const i of q < 0 ? [0, 2, 1] : [0, 1, 2]) { this.pos.push(...P[i]); this.nor.push(...N[i]); this.col.push(...this.m.c); this.surf.push(this.m.kind, uv ? uv[i][0] : this.m.gloss, uv ? uv[i][1] : this.shade(P[i], N[i])); }
  }
  /** a b c d round it; n: one normal, or four. */
  quad(a, b, c, d, n, uv = null) { const N = typeof n[0] === 'number' ? [n, n, n, n] : n; this.tri([a, b, c], [N[0], N[1], N[2]], uv && [uv[0], uv[1], uv[2]]); this.tri([a, c, d], [N[0], N[2], N[3]], uv && [uv[0], uv[2], uv[3]]); }
  /** A surface f(i, j) -> [p, n], i 0..I, j 0..J. */
  sheet(f, I, J) { let was = Array.from({ length: J + 1 }, (_, j) => f(0, j)); for (let i = 1; i <= I; i++) { const now = Array.from({ length: J + 1 }, (_, j) => f(i, j)); for (let j = 0; j < J; j++) this.quad(was[j][0], now[j][0], now[j + 1][0], was[j + 1][0], [was[j][1], now[j][1], now[j + 1][1], was[j + 1][1]]); was = now; } }
  /**
   * A box with soft edges: middle, half sizes, radius (one, or along x, y, z). An edge is one strip whose normals go over from the one side to the other,
   * so it looks round; round: two strips, for what is upholstered. skip: sides nobody sees, 'x-', 'y-' ..., their edges go with them.
   */
  box([x, y, z], h, r, { skip = '', round = false } = {}) {
    const R = (typeof r === 'number' ? [r, r, r] : r).map((v, i) => Math.min(v, h[i] * 0.999)), O = [x, y, z], off = (ax, s) => skip.includes('xyz'[ax] + (s < 0 ? '-' : '+'));
    if (round) { // every side with its half of the edges
      for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
        if (off(ax, s)) continue; const u = (ax + 1) % 3, v = (ax + 2) % 3, E = [[-1, 1], [-1, 0], [1, 0], [1, 1]];
        this.sheet((i, j) => { const n = [0, 0, 0]; n[ax] = s; n[u] = E[i][0] * E[i][1]; n[v] = E[j][0] * E[j][1]; const m = norm(n), p = [...O]; p[ax] += s * (h[ax] - R[ax]) + m[ax] * R[ax]; p[u] += E[i][0] * (h[u] - R[u]) + m[u] * R[u]; p[v] += E[j][0] * (h[v] - R[v]) + m[v] * R[v]; return [p, m]; }, 3, 3);
      }
      return;
    }
    const at = (ax, s, o) => { const p = [...O]; for (let k = 0; k < 3; k++) p[k] += k === ax ? s * h[k] : o[k] * (h[k] - R[k]); return p; }, dir = (ax, s) => { const n = [0, 0, 0]; n[ax] = s; return n; };
    for (let ax = 0; ax < 3; ax++) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3, pt = (i, j) => { const o = [0, 0, 0]; o[u] = i; o[v] = j; return o; };
      for (const s of [-1, 1]) if (!off(ax, s)) this.quad(at(ax, s, pt(-1, -1)), at(ax, s, pt(1, -1)), at(ax, s, pt(1, 1)), at(ax, s, pt(-1, 1)), dir(ax, s));
      for (const i of [-1, 1]) for (const j of [-1, 1]) { // the edge along ax between the sides u = i and v = j
        if (off(u, i) || off(v, j)) continue; const o = pt(i, j), e = (q, w) => { const c = [...o]; c[ax] = q; return at(w ? v : u, w ? j : i, c); }; this.quad(e(-1, 0), e(1, 0), e(1, 1), e(-1, 1), [dir(u, i), dir(u, i), dir(v, j), dir(v, j)]);
      }
    }
    for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) if (!off(0, i) && !off(1, j) && !off(2, k)) this.tri([at(0, i, [i, j, k]), at(1, j, [i, j, k]), at(2, k, [i, j, k])], [dir(0, i), dir(1, j), dir(2, k)]);
  }
  /**
   * A slab with a round outline, hu x hv, corners of radius rad, lying across the way d: put(u, v, d) -> point or normal. rings from the one face to the other:
   * [how far in from the outline, d, how much the normal looks along d: -1..1]; the last one is closed.
   */
  slab(put, hu, hv, rad, rings) {
    const edge = []; for (let q = 0; q < 4; q++) for (let i = 0; i < 3; i++) { const w = (q + i / 2) * (Math.PI / 2), c = Math.cos(w), e = Math.sin(w); edge.push([(q === 0 || q === 3 ? 1 : -1) * (hu - rad), (q < 2 ? 1 : -1) * (hv - rad), c, e]); }
    const pt = (i, j) => { const [cu, cv, c, e] = edge[j % 12], [inn, d, n] = rings[i], a = rad - inn, sx = 1 - Math.max(0, -a) / Math.max(hu - rad, 1e-3), sy = 1 - Math.max(0, -a) / Math.max(hv - rad, 1e-3), m = Math.sqrt(1 - n * n), k = Math.max(a, 0); return [put(cu * sx + c * k, cv * sy + e * k, d), norm(put(c * m, e * m, n, true))]; };
    this.sheet(pt, rings.length - 1, 12); const top = Array.from({ length: 12 }, (_, j) => pt(rings.length - 1, j)); for (let j = 1; j < 11; j++) this.tri([top[0][0], top[j][0], top[j + 1][0]], [top[0][1], top[j][1], top[j + 1][1]]);
    return this;
  }
  /** A round bar along points; its bends are smooth, its ends open. */
  bar(pts, r, n = 8) {
    const dirs = pts.map((p, i) => norm([0, 1, 2].map((k) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], q = norm([p[0] - a[0], p[1] - a[1], p[2] - a[2]]), w = norm([b[0] - p[0], b[1] - p[1], b[2] - p[2]]); return (i ? q[k] : 0) + (i < pts.length - 1 ? w[k] : 0); })));
    let side = Math.abs(dirs[0][1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; const rings = pts.map((p, i) => { const d = dirs[i], dot = side[0] * d[0] + side[1] * d[1] + side[2] * d[2]; side = norm([side[0] - d[0] * dot, side[1] - d[1] * dot, side[2] - d[2] * dot]); const s = side, t = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]]; return { p, s, t }; });
    this.sheet((i, j) => { const { p, s, t } = rings[i], a = (j / n) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), m = [s[0] * c + t[0] * q, s[1] * c + t[1] * q, s[2] * c + t[2] * q]; return [[p[0] + m[0] * r, p[1] + m[1] * r, p[2] + m[2] * r], m]; }, pts.length - 1, n); return this;
  }
  /** An upright pole, and the round plates it is screwed on with. */
  pole(x, z, y0 = F, y1 = C) { this.bar([[x, y0, z], [x, y1, z]], 0.0175); for (const [a, b] of [[y0, y0 + 0.02], [y1, y1 - 0.02]]) { const s = Math.sign(b - a), R = [[a, 0.05, 0], [b, 0.017, 1]]; this.sheet((i, j) => { const w = (j / 10) * Math.PI * 2, c = Math.cos(w), q = Math.sin(w); return [[x + c * R[i][1], R[i][0], z + q * R[i][1]], norm([c * (1 - R[i][2]), s * (0.4 + R[i][2]), q * (1 - R[i][2])])]; }, 1, 10); } }
  /**
   * A flat panel with a hole with round corners in it, and the rubber round its pane. at(u, v, in) -> a point: u along, v up, `in` m towards the glass.
   * n: the normal of the panel; to(u, v) -> the direction that is for the plane's two ways. hole: null: none. open: the hole goes down through the foot (a passage).
   */
  pane(u0, u1, v0, v1, hole, at, n, to, { rubber = null, deep = 0.05, r = 0.085, open = false, band = RUBBER } = {}) {
    if (!hole) { this.quad(at(u0, v0, 0), at(u1, v0, 0), at(u1, v1, 0), at(u0, v1, 0), n); return; }
    const [a, b, c, d] = hole, N = 4, loop = []; // from the lower left corner on, round it: [u, v, the corner of the panel it belongs to, which way out of the hole]
    for (const [cu, cv, from, pu, pv, rr] of [[a + r, c + r, Math.PI, u0, v0, 1], [b - r, c + r, Math.PI * 1.5, u1, v0, 1], [b - r, d - r, 0, u1, v1, 0], [a + r, d - r, Math.PI / 2, u0, v1, 0]]) {
      if (open && rr) { loop.push([pu === u0 ? a : b, v0, pu, v0, pu === u0 ? -1 : 1, 0]); continue; }
      for (let i = 0; i <= N; i++) { const w = from + (i / N) * (Math.PI / 2), x = Math.cos(w), y = Math.sin(w); loop.push([cu + x * r, cv + y * r, pu, pv, x, y]); }
    }
    for (let i = 0; i < loop.length; i++) { const p = loop[i], q = loop[(i + 1) % loop.length]; if (open && p[1] === v0 && q[1] === v0) continue; this.quad(at(p[2], p[3], 0), at(q[2], q[3], 0), at(q[0], q[1], 0), at(p[0], p[1], 0), n); }
    const was = this.m; if (rubber) this.m = rubber;
    // (the rubber: a flat ring a little proud of the panel, then back to the glass)
    const ring = [[0, 0, -0.6, 1], [0.25, -0.006, 0, 1], [1, 0, 0.9, 0.6], [1, deep, 1, 0]];
    for (let i = 0; i < loop.length; i++) {
      const p = loop[i], q = loop[(i + 1) % loop.length]; if (open && p[1] === v0 && q[1] === v0) continue;
      const pt = (l, k) => at(l[0] - l[4] * ring[k][0] * band, l[1] - l[5] * ring[k][0] * band, ring[k][1]), nn = (l, k) => { const o = to(-l[4], -l[5]), w = ring[k][2]; return norm([n[0] * ring[k][3] + o[0] * w, n[1] * ring[k][3] + o[1] * w, n[2] * ring[k][3] + o[2] * w]); };
      for (let k = 0; k < 3; k++) this.quad(pt(p, k), pt(q, k), pt(q, k + 1), pt(p, k + 1), [nn(p, k), nn(q, k), nn(q, k + 1), nn(p, k + 1)]);
    }
    this.m = was;
  }
  get triangles() { return this.pos.length / 9; }
  geometry() {
    const g = new THREE.BufferGeometry(), set = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
    set('position', this.pos, 3); set('normal', this.nor, 3); set('color', this.col, 3); set('aSurf', this.surf, 3); return g;
  }
}

// ---- soft shade ------------------------------------------------------------------------------------------------------------------
/** How much light reaches a place in section S, 0..1: corners, and the dark under the seats. */
function soften(S) {
  const k = SECTIONS.indexOf(S), seats = BENCHES.filter((b) => b.k === k).map((b) => [dToX(S, b.d) + 0.02, Math.sign(b.side * S.facing)]);
  const near = (d, far, most) => 1 - most * Math.exp(-Math.max(0, d) / far);
  return (p, n) => {
    const [x, y, z] = p, az = Math.abs(z), up = n[1]; let a = 1;
    if (up < 0.9) a *= near(y - F, 0.11, 0.42 * (1 - Math.max(0, up))); else if (y < F + 0.05) a *= near(Z - az, 0.1, 0.4);
    if (up > -0.9 && y > C - 0.4) a *= near(C - y, 0.05, 0.16); if (up < -0.5 && y < C - 0.3) a *= 0.72;
    if (y < F + 0.43) for (const [sx, side] of seats) { // under a seat
      if (z * side < 0.2) continue; const dx = Math.max(0, Math.abs(x - sx) - 0.2), dz = Math.max(0, 0.5 - az), d = Math.hypot(dx, dz), low = soft(F + 0.45, F + 0.3, y); a *= 1 - 0.62 * low * (1 - soft(0, 0.3, d));
    }
    return Math.max(0.12, a);
  };
}

const span = (S, a, b) => { const p = dToX(S, a), r = dToX(S, b); return p < r ? [p, r] : [r, p]; };
const across = (S, w) => w * S.facing;
/** The stretches of the side between ends and doors as src/transit.js cuts them, each with its panes [from, to]; so the lining has its openings where the body has. */
function windowsOf(S) {
  const [xa, xb] = span(S, ...S.room), low = S.car === 0, h = S.len / 2, door = span(S, S.door - S.width / 2, S.door + S.width / 2), end = S.cab ? h - NOSE[low ? 't8' : 't7'].from : h - 0.12;
  return [[-h + 0.12, door[0] - 0.08, xa, door[0]], [door[1] + 0.08, end, door[1], xb]].map(([a, b, from, to]) => {
    const n = Math.max(1, Math.round((b - a) / 1.45)), panes = [];
    if (b - a >= 0.2) for (let i = 0; i < n; i++) { const wide = (q) => (q === 0 || q === n ? 0.12 : low ? 0.075 : 0.05), p = Math.max(from + 0.05, a + ((b - a) * i) / n + wide(i)), q = Math.min(to - 0.05, a + ((b - a) * (i + 1)) / n - wide(i + 1)); if (q - p > 0.3) panes.push([p, q]); }
    return { from, to, panes };
  });
}
/** Where the cards hang in a section: { x, side (-1, 1 in z) }. */
export function cardsOf(S) {
  const out = [];
  for (const [a, b] of [[S.room[0] + 0.25, S.door - S.width / 2 - 0.3], [S.door + S.width / 2 + 0.3, S.room[1] - 0.2]]) {
    const [p, r] = span(S, a, b), n = Math.floor((r - p + POSTER.gap) / (POSTER.w + POSTER.gap)), from = (p + r) / 2 - (n * (POSTER.w + POSTER.gap)) / 2 + (POSTER.w + POSTER.gap) / 2;
    for (let i = 0; i < n; i++) for (const side of [-1, 1]) out.push({ x: from + i * (POSTER.w + POSTER.gap), side });
  }
  return out;
}
const SLOPE = Math.hypot(C - COVE[0], Z - COVE[1]), UY = (C - COVE[0]) / SLOPE, UZ = (Z - COVE[1]) / SLOPE;
/** A point of the cove: dx from the card's middle to the right as one looks at it, v up the slope, `off` m before it. */
const onCove = (x, side, dx, v, off) => [x - dx * side, COVE[0] + UY * v - UZ * off, side * (Z - UZ * v - UY * off)];
/** The four corners of a card: foot left, foot right, head right, head left as one looks at it. */
export function cardAt({ x, side }, off, w = POSTER.w / 2, h = POSTER.h) { const mid = (SLOPE - h) / 2; return [[-w, mid], [w, mid], [w, mid + h], [-w, mid + h]].map(([dx, v]) => onCove(x, side, dx, v, off)); }

// ---- the room --------------------------------------------------------------------------------------------------------------------
export function drawRoom(S, rgb) {
  const M = palette(rgb, S.car), k = SECTIONS.indexOf(S), B = new RoomBuilder(soften(S)), [xa, xb] = span(S, ...S.room), door = span(S, S.door - S.width / 2, S.door + S.width / 2), runs = windowsOf(S), mid = (xa + xb) / 2, half = (xb - xa) / 2;
  const use = (name) => { B.m = M[name]; return B; };

  // ---- floor: fine enough for the shade under the seats; ribs across the doorway, and the yellow edge
  const mat = 0.62, nx = Math.ceil((xb - xa) / 0.21), zs = [-Z, -1.2, -1.05, -0.85, -0.65, -0.52, -0.42, -0.3, 0, 0.3, 0.42, 0.52, 0.65, 0.85, 1.05, 1.2, Z];
  const xs = [...new Set([...Array.from({ length: nx + 1 }, (_, i) => xa + ((xb - xa) * i) / nx), door[0], door[1]])].sort((a, b) => a - b);
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
    const c = (xs[i] + xs[i + 1]) / 2, inDoor = c > door[0] && c < door[1] && Math.abs(zs[j] + zs[j + 1]) / 2 > mat;
    use(inDoor ? 'tread' : 'floor').quad([xs[i], F, zs[j]], [xs[i + 1], F, zs[j]], [xs[i + 1], F, zs[j + 1]], [xs[i], F, zs[j + 1]], [0, 1, 0]);
  }
  for (const s of [-1, 1]) use('edge').box([(door[0] + door[1]) / 2, F + 0.001, s * (Z + 0.005)], [S.width / 2, 0.006, 0.045], 0.005, { skip: 'y-x-x+' });

  // ---- ceiling, the lamps in their frames, the coves with their round feet
  use('ceiling'); const zl = [0, ROWS_AT - 0.1, ROWS_AT + 0.1, COVE[1]];
  for (const s of [-1, 1]) {
    B.quad([xa, C, 0], [xb, C, 0], [xb, C, s * zl[1]], [xa, C, s * zl[1]], [0, -1, 0]);
    use('trim').box([mid, C - 0.004, s * ROWS_AT], [half, 0.014, 0.115], 0.012, { skip: 'y+x-x+' });
    use('lamp').sheet((i, j) => { const u = j / 4 - 0.5, n = norm([0, -1, u * s]); return [[xa + 0.12 + i * (xb - xa - 0.24), C - 0.019 - 0.016 * (1 - 4 * u * u), s * (ROWS_AT + u * 0.17)], n]; }, 1, 4);
    use('ceiling'); const r = 0.07, n0 = [0, -1, 0], n1 = norm([0, -UZ, -s * UY]), n2 = [0, 0, -s]; // ceiling, cove, wall: one into the other
    const prof = [[C, zl[2], n0], [C, COVE[1] - r, n0], [C - r * UY * 0.25, COVE[1] - r * 0.25 + 0.01, norm([0, n0[1] + n1[1], n1[2]])], [C - r * UY, COVE[1] + r * UZ, n1], [COVE[0] + r * UY, Z - r * UZ, n1], [COVE[0] - 0.01, Z - 0.008, norm([0, n1[1], n1[2] + n2[2]])], [COVE[0] - 0.05, Z, n2]];
    B.sheet((i, j) => [[i ? xb : xa, prof[j][0], s * prof[j][1]], prof[j][2]], 1, prof.length - 1);
  }
  // the cards over the windows, each in a thin frame
  const shorts = SHORTS.map(uvOf);
  cardsOf(S).forEach((card, i) => {
    const p = (w, h, o) => cardAt(card, o, w, h), N = norm([0, -UZ, -card.side * UY]), a = p(POSTER.w / 2 + 0.014, POSTER.h + 0.028, 0.002), b = p(POSTER.w / 2 + 0.01, POSTER.h + 0.02, 0.01);
    use('frame'); for (let q = 0; q < 4; q++) { const e = (q + 1) % 4, o = norm([a[q][0] + a[e][0] - a[0][0] - a[2][0], a[q][1] + a[e][1] - a[0][1] - a[2][1], a[q][2] + a[e][2] - a[0][2] - a[2][2]]); B.quad(a[q], a[e], b[e], b[q], norm([N[0] + o[0], N[1] + o[1], N[2] + o[2]])); }
    B.quad(...b, N);
    const pick = ((i >> 1) * 2 + (i & 1) * 3 + k * 2) % 5, c = p(POSTER.w / 2, POSTER.h, 0.0125);
    if (pick > 3) { use('lining').quad(...c, N); return; } // (an empty one)
    const [u0, v0, u1, v1] = shorts[pick % shorts.length]; B.m = { kind: KIND.card, c: [1, 1, 1], gloss: 0 }; B.quad(...c, N, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
  });

  // ---- the sides: lining with its windows, a sill, the duct along the floor, the tape one presses to be let out
  const high = COVE[0] - 0.05;
  for (const s of [-1, 1]) {
    const n = [0, 0, -s], at = (u, v, i) => [u, v, s * (Z + i)], to = (u, v) => [u, v, 0];
    for (const { from, to: till, panes } of runs) {
      if (till - from < 0.08) continue; let last = from;
      panes.forEach(([p, q], i) => { const end = i + 1 < panes.length ? (q + panes[i + 1][0]) / 2 : till; use('lining').pane(last, end, 1.435, high, [p, q, ...PANE], at, n, to, { rubber: M.rubber, deep: HALF - Z - 0.004 }); last = end; });
      if (!panes.length) use('lining').pane(from, till, 1.435, high, null, at, n, to);
      // below the sill the lining is cut finer: the shade of the seats lies on it
      const lower = use('lower'), m = Math.max(1, Math.ceil((till - from) / 0.22)), ys = [F, F + 0.1, F + 0.25, F + 0.45, F + 0.7, 1.44]; lower.sheet((i, j) => [[from + ((till - from) * i) / m, ys[j], s * Z], n], m, ys.length - 1);
      use('trim').box([(from + till) / 2, 1.442, s * (Z - 0.006)], [(till - from) / 2, 0.016, 0.022], 0.013, { skip: 'x-x+' });
      if (till - from > 0.25) use('duct').box([(from + till) / 2, F + 0.075, s * (Z - 0.03)], [(till - from) / 2 - 0.02, 0.075, 0.034], 0.022, { skip: `y-z${s > 0 ? '+' : '-'}` });
      for (let i = 0; i + 1 < panes.length; i++) use('tape').box([(panes[i][1] + panes[i + 1][0]) / 2, 1.97, s * (Z - 0.002)], [0.014, 0.4, 0.006], 0.005, { skip: `z${s > 0 ? '+' : '-'}` });
    }
    // where the sign for the street hangs in the window there is the back of its box
    if (S.cab) { const x = door[0] - 0.72; use('housing').box([x, 2.4, s * (Z + 0.012)], [0.56, 0.14, 0.05], 0.03, { skip: `z${s > 0 ? '+' : '-'}` }); }

    // ---- the door: posts, the case of its motor with a small lamp, a bar on either side
    for (const [x, o] of [[door[0], -1], [door[1], 1]]) {
      use('side').box([x + o * 0.045, (F + 2.46) / 2, s * (Z + 0.005)], [0.05, (2.46 - F) / 2, 0.055], 0.018, { skip: 'y-y+' });
      const z = s * (Z - 0.12), px = x + o * 0.03; use('steel').bar([[px, F + 0.42, s * (Z - 0.04)], [px, F + 0.44, z + s * 0.02], [px, F + 0.48, z], [px, F + 1.62, z], [px, F + 1.66, z + s * 0.02], [px, F + 1.68, s * (Z - 0.04)]], 0.015);
    }
    const c = (door[0] + door[1]) / 2; use('housing').box([c, 2.545, s * (Z - 0.02)], [S.width / 2 + 0.1, 0.1, 0.085], 0.03, { skip: `z${s > 0 ? '+' : '-'}` });
    use('lamp').quad([c - 0.11, 2.53, s * (Z - 0.1065)], [c + 0.11, 2.53, s * (Z - 0.1065)], [c + 0.11, 2.56, s * (Z - 0.1065)], [c - 0.11, 2.56, s * (Z - 0.1065)], n);
  }

  // ---- seats: a shell on one leg and an arm from the wall, two cushions, two backs, a handle on the corner at the aisle
  for (const b of BENCHES) {
    if (b.k !== k) continue;
    const x = dToX(S, b.d), t = b.turn * S.facing, s = Math.sign(across(S, b.side)), H = SEAT.high, pan = (SEAT.front + SEAT.back) / 2, deep = (SEAT.front - SEAT.back) / 2;
    const seat = { x, y: F, z: 0, t }, lean = { x: x + t * (SEAT.back + 0.035), y: F + H - 0.03, z: 0, t, a: SEAT.lean }; // (the back's own frame: y up along it, x out of it)
    B.place(seat); use('steel').bar([[0.03, 0, s * 0.63], [0.03, H - 0.12, s * 0.63]], 0.022); use('steel').box([0.03, 0.009, s * 0.63], [0.11, 0.009, 0.055], 0.008, { skip: 'y-' });
    use('frame').box([pan, H - 0.1, s * 0.9], [deep - 0.05, 0.026, 0.37], 0.012);
    for (const w of [0.67, 1.055]) {
      const z = s * w, flat = (u, v, d, n) => (n ? [u, d, v] : [pan + u, d, z + v]), up = (u, v, d, n) => (n ? [d, v, u] : [d, 0.285 + v, z + u]);
      B.place(seat); use('shell').slab(flat, deep, SEAT.w, 0.075, [[0.03, H - 0.096, -0.9], [0, H - 0.066, 0], [0.01, H - 0.043, 0.8]]);
      use('seat').slab(flat, deep - 0.008, SEAT.w - 0.01, 0.07, [[0.004, H - 0.05, 0], [0.01, H - 0.014, 0.45], [0.06, H, 1]]);
      B.place(lean); use('shell').slab(up, SEAT.w, 0.315, 0.08, [[0.04, -0.014, 1], [0.005, -0.018, 0.6], [0.003, -0.044, -0.5], [0.03, -0.056, -1]]);
      use('seat').slab(up, SEAT.w - 0.02, 0.272, 0.07, [[0, -0.016, 0], [0.004, 0.008, 0.4], [0.05, 0.028, 1]]);
    }
    const z = s * 0.5; B.place(lean); use('steel').bar([[-0.04, 0.5, z], [-0.074, 0.515, z], [-0.074, 0.63, z], [-0.074, 0.66, z + s * 0.03], [-0.074, 0.66, z + s * 0.21], [-0.074, 0.63, z + s * 0.24], [-0.074, 0.535, z + s * 0.24], [-0.04, 0.52, z + s * 0.24]], 0.012, 6); B.place(null);
  }

  // ---- what one holds on to: poles at the ends of the rows, a low screen beside them, two rails with straps
  for (const s of [-1, 1]) {
    for (const r of S.rows) for (const e of span(S, r.from, r.to)) if (e > xa + 0.3 && e < xb - 0.3) { use('steel').pole(e, s * 0.46); use('lower').box([e, F + 0.64, s * 0.875], [0.011, 0.31, 0.375], [0.009, 0.05, 0.05]); }
    use('steel').bar([[xa + 0.06, 2.42, s * 0.42], [xb - 0.06, 2.42, s * 0.42]], 0.016);
    for (let x = xa + 0.9; x < xb - 0.6; x += 1.24) B.bar([[x, 2.42, s * 0.42], [x, C - 0.01, s * 0.42]], 0.011, 6);
    for (let x = xa + 0.45; x < xb - 0.3; x += 0.74) {
      const z = s * 0.42, loop = Array.from({ length: 8 }, (_, i) => { const w = (i / 7) * Math.PI * 2 + Math.PI / 2, q = Math.sin(w); return [x + 0.062 * Math.cos(w) * (q > 0 ? 1 - 0.45 * q * q : 1), 2.145 + 0.062 * q, z]; });
      use('strap').bar([[x, 2.21, z], [x, 2.4, z]], 0.009, 4).bar([[x - 0.02, 2.42, z], [x + 0.02, 2.42, z]], 0.022, 6).bar(loop, 0.0085, 4);
    }
  }

  // ---- the ends: the wall behind the driver with his door, and the board for the next stop over it; or the way through the bellows
  for (const x of [xa, xb]) {
    const o = x === xa ? 1 : -1, cab = S.cab && Math.abs(x - dToX(S, S.room[S.facing > 0 ? 0 : 1])) < 0.01, n = [o, 0, 0], at = (u, v, i) => [x + o * (0.016 - i), v, u], to = (u, v) => [0, v, u], top = COVE[0] + 0.03;
    const above = (c) => { use(c).quad([x + o * 0.016, top, -Z], [x + o * 0.016, top, Z], [x + o * 0.016, C, COVE[1]], [x + o * 0.016, C, -COVE[1]], n); };
    if (cab) {
      use('bulkhead'); for (const s of [-1, 1]) B.quad([x + o * 0.016, F, s * 0.44], [x + o * 0.016, F, s * Z], [x + o * 0.016, top, s * Z], [x + o * 0.016, top, s * 0.44], n);
      B.pane(-0.435, 0.435, F + 0.02, 2.36, [-0.3, 0.3, 1.37, 2.28], (u, v, i) => { const p = at(u, v, i); p[0] += o * 0.01; return p; }, n, to, { rubber: M.rubber, deep: 0.03 });
      B.quad([x + o * 0.016, 2.36, -0.44], [x + o * 0.016, 2.36, 0.44], [x + o * 0.016, top, 0.44], [x + o * 0.016, top, -0.44], n); above('bulkhead');
      use('trim').box([x + o * 0.03, F + 0.05, 0], [0.008, 0.05, 0.43], 0.006); use('steel').bar([[x + o * 0.03, F + 0.96, 0.33], [x + o * 0.075, F + 0.96, 0.33], [x + o * 0.085, F + 0.96, 0.32], [x + o * 0.085, F + 0.96, 0.22]], 0.01, 7);
      use('housing').box([x + o * 0.06, 2.63, 0], [0.065, 0.125, 0.5], 0.03); const xs = x + o * 0.127, face = (y0, y1, z0, z1, d) => B.quad([xs + o * d, y0, z0], [xs + o * d, y0, z1], [xs + o * d, y1, z1], [xs + o * d, y1, z0], n); use('sign'); face(2.545, 2.715, -0.45, 0.45, 0);
      use('amber'); for (let i = 0; i < 9; i++) if (i !== 4) face(2.595, 2.665, -0.36 + i * 0.085, -0.31 + i * 0.085, 0.002); // blank blocks for letters
    } else {
      use('lining').pane(-Z, Z, F, top, [-CAR.gangway - 0.02, CAR.gangway + 0.02, F, 2.52], at, n, to, { rubber: M.trim, deep: 0.05, r: 0.16, open: true, band: 0.04 }); above('ceiling');
      for (const s of [-1, 1]) { const a = CAR.gangway + 0.1; use('lower').box([x + o * 0.02, (F + 1.41) / 2, (s * (a + Z)) / 2], [0.01, (1.41 - F) / 2, (Z - a) / 2 - 0.012], 0.008); use('trim').box([x + o * 0.03, 1.425, (s * (a + Z)) / 2], [0.022, 0.014, (Z - a) / 2], 0.01); }
      // the bellows: folds of cloth on both sides and overhead, and half of the plate that turns
      const g = CAR.gangway + 0.05, hi = 2.57, r = 0.2, far = 0.06 + 0.3, out = [[-g, F], [-g, hi - r]]; for (let i = 1; i < 6; i++) { const w = Math.PI - (i / 5) * (Math.PI / 2); out.push([-g + r + r * Math.cos(w), hi - r + r * Math.sin(w)]); } const all = [...out, ...out.map(([z, y]) => [-z, y]).reverse()];
      use('pleats').sheet((i, j) => { const [z, y] = all[j], e = [all[Math.max(0, j - 1)], all[Math.min(all.length - 1, j + 1)]], tz = e[1][0] - e[0][0], ty = e[1][1] - e[0][1], l = Math.hypot(tz, ty), nz = ty / l, ny = -tz / l, w = (i / 15) * far, wave = Math.cos((i / 15) * Math.PI * 7.5), slope = Math.sin((i / 15) * Math.PI * 7.5); return [[x - o * w, y - ny * 0.03 * (wave * 0.5 + 0.5), z - nz * 0.03 * (wave * 0.5 + 0.5)], norm([-o * slope * 1.1, ny, nz])]; }, 15, all.length - 1);
      use('plate').quad([x + o * 0.05, F + 0.006, -g], [x - o * far, F + 0.006, -g], [x - o * far, F + 0.006, g], [x + o * 0.05, F + 0.006, g], [0, 1, 0]);
      for (const s of [-1, 1]) use('steel').bar([[x + o * 0.02, F + 0.5, s * 0.86], [x + o * 0.07, F + 0.52, s * 0.86], [x + o * 0.08, F + 0.56, s * 0.86], [x + o * 0.08, F + 1.36, s * 0.86], [x + o * 0.07, F + 1.4, s * 0.86], [x + o * 0.02, F + 1.42, s * 0.86]], 0.014);
    }
  }
  return B;
}

/** The inside of a door's leaf: a panel with its window or two, rubber where the leaves meet. Made at its real width: what is round stays round. */
export function drawLeaf(type, w, rgb) {
  const low = type === 't8', M = palette(rgb, low ? 0 : 1), B = new RoomBuilder((p) => 1 - 0.3 * Math.exp(-(p[1] - 0.47) / 0.12)), z = -0.03, y0 = 0.475, y1 = 2.47, at = (u, v, i) => [u, v, z + i], n = [0, 0, -1], to = (u, v) => [u, v, 0];
  B.m = M.leaf;
  const holes = low ? [[0, 0.5, 0.16, 0.42], [0.5, 1, 0.58, 0.84]] : [[0, 1, 0.3, 0.7]], [v0, v1] = low ? [0.76, 2.24] : [0.8, 2.32];
  for (const [a, b, p, q] of holes) B.pane(a * w, b * w, y0 + 0.18, y1, [p * w - 0.012, q * w + 0.012, v0 - 0.012, v1 + 0.012], at, n, to, { rubber: M.rubber, deep: 0.028, r: Math.min(0.06, (q - p) * w * 0.45), band: 0.018 });
  B.m = M.duct; B.quad([0, y0, z], [w, y0, z], [w, y0 + 0.18, z], [0, y0 + 0.18, z], n); // (a plate against shoes)
  B.m = M.rubber; for (const x of [0, w]) { const s = x ? 1 : -1; B.quad([x, y0, z - 0.001], [x - s * 0.014, y0, z - 0.001], [x - s * 0.014, y1, z - 0.001], [x, y1, z - 0.001], n); B.quad([x, y0, z], [x, y0, 0], [x, y1, 0], [x, y1, z], [s, 0, 0]); }
  B.quad([0, y1, z], [w, y1, z], [w, y1, 0], [0, y1, 0], [0, 1, 0]);
  return B;
}

// ---- how it is drawn -------------------------------------------------------------------------------------------------------------
const f = (v) => v.toFixed(4);
const VERT_PARS = /* glsl */`
attribute vec3 aSurf;              // kind, gloss, shade (of a card: kind, u, v)
varying vec3 vP, vN, vE, vSurf;    // in the car's own frame: where, normal, from the eye to here
flat varying vec3 vSunC; flat varying float vTone;`;
const VERT = /* glsl */`
{
  mat4 car = modelMatrix * batchingMatrix; vec4 p = vec4(transformed, 1.0); mat3 turn = mat3(car);
  vP = transformed; vN = normal;
#ifdef USE_BATCHING_COLOR
  vec4 T = getBatchingColor(getIndirectIndex(gl_DrawID)); vTone = T.r;
  if (T.a < 0.5) vP.z += ${f(HALF)}; // the leaf of a door has a frame of its own, with the car on its -z side: lit as one on the right
#endif
  vE = (car * p).xyz - cameraPosition; vE = vE * turn; vSunC = skySun * turn; vSurf = aSurf;
}`;
const FRAG_PARS = /* glsl */`
varying vec3 vP, vN, vE, vSurf; flat varying vec3 vSunC; flat varying float vTone;
uniform float uNight, uLens; uniform sampler2D uPrintSheet;
${SKY_GLSL}
float h21(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13 + p.y); }
/** How much of a pattern of this size (m) can still be told apart: 0 where it is finer than the pixels. */
float finer(float size, float px) { return clamp(1.5 - 2.5 * px / size, 0.0, 1.0); }
/** Light at p on a face that looks along n: x of the lamps, y of the day through the windows. */
vec2 light(vec3 p, vec3 n) {
  vec2 e = vec2(0.30 - 0.05 * n.y, 0.2);
  for (float s = -1.0; s < 1.5; s += 2.0) {
    vec2 r = vec2(${f(C + 0.03)} - p.y, s * ${f(ROWS_AT)} - p.z); float l = inversesqrt(dot(r, r) + 0.06);
    e.x += (max(dot(n.yz, r) * l + 0.12, 0.0) * 0.56 + 0.13 * abs(n.x)) * min(l, 1.6);
    vec2 w = vec2(2.05 - p.y, s * ${f(HALF)} - p.z); float m = inversesqrt(dot(w, w) + 0.3); // the middle of the windows of this side
    e.y += (max(dot(n.yz, w) * m + 0.2, 0.0) * 0.42 + 0.12 * abs(n.x)) * min(m, 1.3);
  }
  return e;
}
/** What steel and polish mirror: the floor, the lining, the windows, the lamps as two long lines. */
vec3 room(vec3 p, vec3 r, float rough, vec3 lamp, vec3 day) {
  float side = smoothstep(0.3, 0.75, abs(r.z)), band = smoothstep(-0.45, -0.1, r.y) * smoothstep(0.62, 0.25, r.y);
  vec3 c = mix(0.13, 0.62, smoothstep(-0.55, 0.35, r.y)) * (lamp + 0.6 * day) + day * (0.85 * band * side);
  float z = abs(p.z + r.z * (${f(C)} - p.y) / max(r.y, 0.05)) - ${f(ROWS_AT)}, w = 0.1 + rough + 0.7 * min(fwidth(z), 1.0); c += lamp * (1.5 * 0.1 / w) * exp(-z * z / (w * w)) * smoothstep(0.02, 0.3, r.y);
  return c;
}`;
const FRAG = /* glsl */`
if (uLens > 0.5 && abs(vP.z) < 1.15 && vP.y < ${f(C - 0.1)} && vP.y > ${f(F + 0.03)}) { // a pole, a strap, a seat's back right before the lens
  vec3 q = vE; if (vP.y > 2.0 && vSurf.x < 0.5) q.y = 0.0; float l = dot(q, q); if (l < 0.62 && l < 0.5 + 0.12 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;
}
vec3 N = normalize(vN), V = normalize(vE); vec3 base = diffuseColor.rgb; vec2 st = abs(N.y) > 0.7 ? vP.xz : abs(N.x) > 0.7 ? vP.zy : vP.xy;
int kind = int(vSurf.x + 0.5); float gloss = kind == ${KIND.card} ? 0.08 : vSurf.y, shade = kind == ${KIND.card} ? 1.0 : vSurf.z, px = max(length(dFdx(st)), length(dFdy(st))), shine = 1.0;
if (kind == ${KIND.speckle}) {                                     // rubber with flecks, in two sizes and two tones
  for (float k = 0.0; k < 1.5; k += 1.0) { float size = k < 0.5 ? 0.011 : 0.019; vec2 q = st / size + k * 17.3, i = floor(q); float a = h21(i), b = h21(i + 71.7); vec2 c = 0.3 + 0.4 * vec2(a, fract(b * 7.7)); float d = length(q - i - c);
    base *= 1.0 + finer(size, px) * (step(0.68, b) * smoothstep(0.26, 0.16, d) * (a > 0.45 ? 0.42 : -0.34)); }
  base *= 1.02;
} else if (kind == ${KIND.ribs}) {                                 // fine ribs along the way, lit on their backs
  float w = abs(N.y) > 0.7 ? st.y : st.y, q = finer(0.018, px) * cos(w * ${f((2 * Math.PI) / 0.022)}); base *= 1.0 + 0.2 * q; shine = 1.0 + 0.5 * q;
} else if (kind == ${KIND.vinyl}) {                                // upholstery: a close weave, softer light at its edges
  vec2 w = st * 900.0; base *= 1.0 + 0.1 * finer(0.0085, px) * sin(w.x) * sin(w.y); float e = 1.0 - abs(dot(N, V)); base *= 1.0 + 0.5 * e * e;
} else if (kind == ${KIND.wood}) {                                 // a laminate with a quiet grain that stands upright
  float g = sin(st.x * 46.0 + 2.2 * sin(st.y * 1.3 + st.x * 7.0)) * 0.5 + sin(st.x * 171.0 + 1.4 * sin(st.y * 2.1)) * 0.3; base *= 1.0 + 0.1 * g * finer(0.03, px);
} else if (kind == ${KIND.card}) base = texture2D(uPrintSheet, vSurf.yz).rgb * 0.9;
float cut = smoothstep(0.7, 0.42, vTone), on = max(uNight, cut), sky = (1.0 - cut) * (vTone / 1.0);
vec3 lamp = mix(vec3(0.62, 0.6, 0.56), vec3(0.89, 0.82, 0.715), on), day = mix(skyHorizon, skyZenith, 0.25) * (0.8 * sky);
day = mix(vec3(dot(day, vec3(0.3, 0.6, 0.1))), day, 0.4); // (the panes take the blue out of it)
vec2 E = light(vP, N); vec3 lit = (lamp * E.x + day * E.y) * shade;
// the sun through the windows of its side: back along its ray to the plane of the glass
float s = vSunC.z > 0.0 ? 1.0 : -1.0, az = abs(vSunC.z);
if (az > 0.08 && skySunVis > 0.02) {
  float t = (s * ${f(HALF)} - vP.z) * s / az, y = vP.y + vSunC.y * t, x = vP.x + vSunC.x * t, soft_ = 0.02 + 0.03 * t;
  float in_ = smoothstep(${f(PANE[0])} - soft_, ${f(PANE[0])} + soft_, y) * smoothstep(${f(PANE[1])} + soft_, ${f(PANE[1])} - soft_, y), bay = abs(fract(x / 1.4) - 0.5) * 1.4; in_ *= smoothstep(0.66 + soft_, 0.66 - soft_, bay);
  lit += skySunC * (0.85 * skySunVis * smoothstep(0.72, 0.96, vTone) * in_ * max(dot(N, vSunC), 0.0) * smoothstep(0.08, 0.2, az) * shade);
}
vec3 R = reflect(V, N); float f5 = 1.0 - abs(dot(N, V)); f5 *= f5; f5 *= f5;
vec3 outC;
if (kind == ${KIND.steel}) outC = base * room(vP, R, 0.06, lamp, day) * mix(shade, 1.0, 0.3);
else if (kind == ${KIND.lamp}) { float w = abs(abs(vP.z) - ${f(ROWS_AT)}) / 0.085; outC = base * mix(1.0, 1.22, on) * (vP.y > 2.7 ? 1.0 - 0.22 * min(w * w, 1.0) : 0.9); }
else if (kind == ${KIND.glow}) outC = base * 1.05;
else outC = base * lit + room(vP, R, 0.3, lamp, day) * (gloss * shine * shade * (0.025 + 0.3 * f5));
diffuseColor = vec4(outC, 1.0);`;

/** One for all rooms. Nothing of the scene's light is asked for, so no number of lamps makes it anew. */
export function roomMaterial(uniforms, sheet) {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true }); m.name = 'tram-room'; m.fog = false; m.userData.lens = { value: 0 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = uniforms.uNight; sh.uniforms.uLens = m.userData.lens; sh.uniforms.uPrintSheet = { value: sheet }; Object.assign(sh.uniforms, skyUniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform vec3 skySun;${VERT_PARS}`).replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = color.rgb;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG_PARS}`).replace('#include <alphatest_fragment>', `${FRAG}\n#include <alphatest_fragment>`)
      // the occlusion of the finished picture takes its share here too (src/ambient-occlusion.js): half, the corners are shaded already
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\ngl_FragColor.a = kind == ${KIND.lamp} || kind == ${KIND.glow} || N.y < -0.6 ? 1.0 : min(0.5 * dot(outC, vec3(0.2126, 0.7152, 0.0722)), 0.55);`);
  };
  m.customProgramCacheKey = () => 'tram-room-1';
  return m;
}

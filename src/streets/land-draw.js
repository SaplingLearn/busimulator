// What stands where the low ground of src/land.js meets the ground at the avenue's level: the steps from Buick Street
// up to the court with the main door (treads, landing, side walls, rails), the wall under the lawn, the car park's
// walls and fences; and the long stone wall between the campus and the parkway. Goes into the batch of structures of src/streets/river-bridges.js, so it costs no draw call.
// The walls of buildings go down by themselves (tools/closeup/land.py).

import { FIN } from './mesh-kit.js';
import { LEDGE, OUTLINE, RIVER_EDGE, STAIR, landY } from '../land.js';

const STONE = 0xc9bda8, CAP = 0xd6ccb8, TREAD = 0xbdb7a8, NOSE = 0xd3cdbf, JOINT = 0x8f8470, STEEL = 0x9b9ea0, BRICK = 0xa86a54, CONCRETE = 0xaaa79d, CONCRETE_CAP = 0xbab7ad, IRON = 0x2f3235, WIRE = 0x9aa09f, POST = 0x7d8483, SOIL = 0x6f5443, BAND = 0xa09b8f, SHRUB = [0x5c7a42, 0x44602f, 0x6b8b4b], IVY = [0x4f6b38, 0x5f7d43, 0x46603a];
const hash = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };

export function drawLand(K, decks = null) {
  const set = (tier, fin, col) => { K.tier = tier; K.fin = fin; K.col = col; };
  /** How much longer a wall's low face is at its end e (-1 the first), so that it meets the face of the wall beside it. */
  const mitre = (i, e, side, out) => {
    const n = OUTLINE.length, k = (i + e + n) % n, wall = (q) => (q === 'street' ? 'bank' : q);
    if (i < 0 || wall(OUTLINE[k][2]) !== wall(OUTLINE[i][2])) return 0;
    const way = (j) => { const [p, q] = [OUTLINE[j], OUTLINE[(j + 1) % n]]; return Math.atan2(q[1] - p[1], q[0] - p[0]); }, first = e < 0 ? k : i, next = e < 0 ? i : k;
    const turn = Math.atan2(Math.sin(way(next) - way(first)), Math.cos(way(next) - way(first)));
    return -side * out * Math.tan(turn / 2); // (away from the low ground the wall's face grows longer)
  };
  /** A wall's low face along a-b, `out` metres off the line towards the low ground, from top down to the ground. i: the
   *  number of the outline's stretch: its ends are mitred against the walls beside it, or a slit stays open there. */
  const down = (a, b, side, out, top, i = -1, step = 6) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ex = (b[0] - a[0]) / L, ez = (b[1] - a[1]) / L, nx = -ez * side, nz = ex * side, n = Math.max(1, Math.ceil(L / step));
    const at = (s, y) => [a[0] + ex * s + nx * out, y, a[1] + ez * s + nz * out], foot = (s) => Math.min(top, landY(a[0] + ex * s + nx * 0.3, a[1] + ez * s + nz * 0.3)) - 0.25;
    const m0 = mitre(i, -1, side, out), m1 = mitre(i, 1, side, out);
    for (let k = 0; k < n; k++) {
      const s = L * k / n, t = L * (k + 1) / n, s1 = k ? s : -m0, t1 = k < n - 1 ? t : L + m1, p = at(s1, foot(Math.max(0.05, s))), q = at(t1, foot(Math.min(L - 0.05, t))), r = at(t1, top), o = at(s1, top);
      if (side < 0) K.quad(q, p, o, r); else K.quad(p, q, r, o); // (faces the low ground)
    }
  };
  const along = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return { L, u: [(b[0] - a[0]) / L, (b[1] - a[1]) / L], m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; };
  /** Chain link on posts, foot at y0. */
  const fence = (a, b, y0, h, rail = true) => {
    const { L, u } = along(a, b), n = Math.max(1, Math.round(L / 3)), p = (k, y) => [a[0] + u[0] * L * k / n, y, a[1] + u[1] * L * k / n];
    set('mid', FIN.mesh, WIRE); K.sheet(p(0, y0), p(n, y0), p(n, y0 + h), p(0, y0 + h));
    set('mid', FIN.steel, POST); for (let k = 0; k <= n; k++) K.beam(p(k, y0), p(k, y0 + h + 0.05), 0.06, 0.06);
    if (rail) K.beam(p(0, y0 + h), p(n, y0 + h), 0.045, 0.045);
  };
  /** What grows on a wall's low face (ivy, creeper), hanging from the height `top`, in some places climbing from the foot; the higher `least`, the fewer its stretches. */
  const grow = (a, u, L, side, top, least) => {
    // a dark curtain with a ragged edge, column by column, and small leafy tufts all over it, none in line with the next
    const D = 0.6, high = (q) => { const x = a[0] + u[0] * q, z = a[1] + u[1] * q; return Math.sin(x * 0.21 + z * 0.13) + Math.sin(x * 0.083 - z * 0.31); };
    const on = (h, v, o) => [a[0] + u[0] * h - u[1] * side * (0.13 + o), v, a[1] + u[1] * h + u[0] * side * (0.13 + o)], tri = (p, q, r) => (side < 0 ? K.tri(p, r, q) : K.tri(p, q, r));
    // how far down it hangs and how high it climbs at a line between two columns: both end there at the same height, so its edge is one ragged line and no row of teeth
    const edge = (q) => {
      const h0 = hash(q + a[0], a[1]), h1 = hash(a[1], q + a[0]), wave = high(q), p = on(q, 0, 0.4), room = top - landY(p[0], p[2]);
      if (wave < least || room < 0.3) return [0.12, 0];
      const reach = Math.min(room, (0.5 + wave) * (1.5 + 0.5 * h0) + 0.5 * h1); return [reach, wave > 0.9 ? Math.min(room - reach, (wave - 0.8) * (2.2 + h1)) : 0];
    };
    for (let s = 0.1; s + D < L; s += D) {
      const h1 = hash(a[1], s + a[0]), m = s + D / 2, mid = on(m, 0, 0.4), foot = landY(mid[0], mid[2]);
      if (foot > -1.2 || high(m) < least) continue; // (it grows in stretches)
      const [r0, c0] = edge(s), [r1, c1] = edge(s + D), low = top - foot;
      for (const [y0, l0, l1] of [[top, -Math.min(r0, low), -Math.min(r1, low)], ...(c0 + c1 > 0.6 ? [[foot - 0.05, c0 + 0.05, c1 + 0.05]] : [])]) {
        const way = Math.sign(l0 + l1), len = Math.abs(l0 + l1) / 2;
        set('mid', FIN.grass, IVY[2]);
        const A = on(s, y0, 0), B = on(s + D, y0, 0), C = on(s + D, y0 + l1, 0.01), E = on(s, y0 + l0, 0.01);
        if (way < 0) { tri(E, C, B); tri(E, B, A); } else { tri(A, B, C); tri(A, C, E); }
        for (let q = 0, y = 0.15 * h1; y < len; q++, y += 0.44 + 0.2 * hash(q + s, a[0])) {
          const e = hash(q * 7 + s, a[1]), f = hash(s, q * 3 + a[0]), r = (0.2 + 0.15 * f) * (1 - 0.35 * y / len), cx = s + D * (0.1 + 0.8 * e), cy = y0 + way * y, d = 0.05 + 0.07 * f;
          if (cy - r < foot) continue;
          set('mid', FIN.grass, IVY[Math.floor(e * 97) % 3]);
          const ring = [0, 1, 2, 3, 4].map((k) => { const w = k * 1.257 + f * 6, g = r * (0.65 + 0.6 * hash(k + q, s)); return on(cx + Math.cos(w) * g, cy + Math.sin(w) * g, 0.015); }), c = on(cx, cy + 0.04, d);
          for (let k = 0; k < 5; k++) tri(c, ring[k], ring[(k + 1) % 5]);
        }
      }
    }
  };
  const pickets = (a, ya, b, yb, h) => {
    const p = ([x, z], y) => [x, y, z], { L, u } = along(a, b), n = Math.max(1, Math.round(L / 2)), at = (k) => [a[0] + u[0] * L * k / n, a[1] + u[1] * L * k / n], y = (k) => ya + (yb - ya) * k / n;
    set('mid', FIN.bars, IRON); K.sheet(p(a, ya + 0.08), p(b, yb + 0.08), p(b, yb + h), p(a, ya + h));
    set('mid', FIN.plain, IRON); K.beam(p(a, ya + h), p(b, yb + h), 0.05, 0.04, true); K.beam(p(a, ya + 0.1), p(b, yb + 0.1), 0.03, 0.03);
    for (let k = 0; k <= n; k++) K.beam(p(at(k), y(k)), p(at(k), y(k) + h), 0.045, 0.045);
  };
  const shrub = (x, y, z, r, h, col) => { set('mid', FIN.grass, col); K.lathe(x, y - 0.05, z, [[r * 0.6, 0], [r, h * 0.45], [r * 0.7, h * 0.85], [0, h]], 7); };

  // ---- along the outline ------------------------------------------------------------------------------------------
  OUTLINE.forEach(([x, z, kind], i) => {
    const b = OUTLINE[(i + 1) % OUTLINE.length], a = [x, z], { L, u, m } = along(a, b); if (L < 0.05) return;
    // which side is the low one: the outline runs one way round
    const side = LOW_SIDE, lo = landY(m[0] - u[1] * side * 0.4, m[1] + u[0] * side * 0.4);
    if (kind === 'parapet') { set('main', FIN.stone, STONE); down(a, b, side, 0.175, 0, i); } // the parapet on it: tools/closeup/stuvi_grounds.py
    else if (kind === 'bed') { // the court's edge beside the recreation center: stands up a hand's breadth, a rail on it (ESTIMATE)
      const s0 = Math.max(0, L - 0.36), e = [a[0] + u[0] * s0, a[1] + u[1] * s0], w = 0.32, o = side * w / 2, c = [(a[0] + e[0]) / 2 + u[1] * o, (a[1] + e[1]) / 2 - u[0] * o], k = (p) => [p[0] + u[1] * o, p[1] - u[0] * o];
      set('main', FIN.stone, STONE); down(a, b, side, 0.0, 0.36, -1, 1.1); K.box([c[0], 0.13, c[1]], [s0 / 2, 0.23, w / 2 - 0.002], u, 'tb');
      set('main', FIN.plain, CAP); K.box([c[0], 0.4, c[1]], [s0 / 2 + 0.02, 0.05, w / 2 + 0.04], u, 'b'); pickets(k([a[0] + u[0] * 0.1, a[1] + u[1] * 0.1]), 0.45, k(e), 0.45, 0.7);
      const at = (s, y) => [a[0] + u[0] * s - u[1] * side * 0.005, y, a[1] + u[1] * s + u[0] * side * 0.005], line = (y, h) => { const q = [at(0.02, y), at(L - 0.02, y), at(L - 0.02, y + h), at(0.02, y + h)]; if (side < 0) K.quad(q[1], q[0], q[3], q[2]); else K.quad(...q); };
      set('close', FIN.plain, JOINT); line(-1.92, 0.03);
    }
    else if (kind === 'ledge') { set('main', FIN.stone, STONE); down(a, b, side, 0.0, LEDGE.y + 0.3); set('mid', FIN.plain, CAP); K.box([m[0], LEDGE.y + 0.33, m[1]], [L / 2, 0.05, 0.2], u); }
    else if (kind === 'bank' || kind === 'street') {
      if (lo > -0.25 && landY(a[0] - u[1] * side * 0.4, a[1] + u[0] * side * 0.4) > -0.25 && landY(b[0] - u[1] * side * 0.4, b[1] + u[0] * side * 0.4) > -0.25) { fence(a, b, Math.max(0, lo), 1.8); return; }
      set('main', FIN.concrete, CONCRETE); down(a, b, side, 0.12, 0.12, i);
      set('main', FIN.concrete, CONCRETE_CAP); K.box([m[0], 0.16, m[1]], [L / 2 + 0.1, 0.09, 0.22], u, 'b'); // coping
      fence(a, b, 0.25, kind === 'bank' ? 1.2 : 1.8);
      if (kind !== 'street') return;
      // what grows over the tall wall behind the street: hangs down from the fence, climbs from the foot (by eye)
      grow(a, u, L, side, 0.2, -0.35);
    }
  });

  // ---- the wall beside the parkway: big rough grey blocks, a smooth concrete band above, which is a parapet
  // of 0.9 m for the lane behind it, and an iron fence (docs/streets/river.md 3, baystate.md 8) -------------------------------
  RIVER_EDGE.forEach(([x, z, kind], i) => {
    const last = [1, 2].some((k) => RIVER_EDGE[(i + k) % RIVER_EDGE.length][2] !== 'wall');
    if (kind !== 'wall' || (x < 0 && !last)) return; // (the other one is the freight track's bank: bridges.js; but its last two stretches, round the abutment)
    const a = [x, z], b = RIVER_EDGE[(i + 1) % RIVER_EDGE.length], { L, u } = along(a, b); if (L < 0.05) return;
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], side = landY(m[0] - u[1] * 0.3, m[1] + u[0] * 0.3) < landY(m[0] + u[1] * 0.3, m[1] - u[0] * 0.3) ? 1 : -1, at = (s) => [a[0] + u[0] * s, a[1] + u[1] * s];
    set('main', FIN.stone, x < 0 ? 0xa59d8c : 0x8f8d86); down(a, b, side, 0, x < 0 ? 0 : 0.1, -1, x < 0 ? 1.5 : 8); if (x < 0) return;
    grow(a, u, L, side, 0.5, 0.95);
    // the band and the fence stop where a footbridge passes over
    const inner = [i + 1, i - 1 + RIVER_EDGE.length].every((k) => RIVER_EDGE[k % RIVER_EDGE.length][2] === 'wall'); // between two more of its stretches: no end to be seen
    const n = Math.max(1, Math.round(L / 0.4)), free = (k) => { const [px, pz] = at((k + 0.5) * L / n), q = {}; return !decks?.legs.some((l) => { if (l.closed) return false; decks.on(l, px, pz, 0.15, q); return q.hit; }); };
    for (let k = 0; k < n;) {
      if (!free(k)) { k++; continue; } let e = k; while (e < n && free(e)) e++;
      const p = at(k * L / n), q = at(e * L / n), o = along(p, q), c = o.m, w = -side * 0.14; // the wall is 0.6 m thick, most of it behind its face
      set('main', FIN.concrete, BAND); for (const [s, way, y0] of [[side * 0.44, side, -0.1], [-side * 0.03, -side, 0.06]]) { const P = ([X, Z], y) => [X + o.u[1] * s, y, Z - o.u[0] * s]; if (way > 0) K.quad(P(q, y0), P(p, y0), P(p, 0.86), P(q, 0.86)); else K.quad(P(p, y0), P(q, y0), P(q, 0.86), P(p, 0.86)); }
      K.fin = FIN.concrete; K.col = 0xb1ada2; K.box([c[0] - o.u[1] * w, 0.92, c[1] + o.u[0] * w], [o.L / 2 + 0.03, 0.08, 0.34], o.u, e < n || k || !inner ? '' : 'fkb');
      const f = (P) => [P[0] - o.u[1] * w, P[1] + o.u[0] * w]; pickets(f(p), 1.0, f(q), 1.0, 0.95);
      k = e;
    }
  });

  // ---- the steps ----------------------------------------------------------------------------------------------------
  const T = STAIR, [ux, uz] = T.u, H = T.half, P = (s, y, t) => [T.head[0] + ux * s - uz * t, y, T.head[1] + uz * s + ux * t];
  const N = 13, flat = (s0, s1, y, t0, t1) => K.quad(P(s0, y, t1), P(s1, y, t1), P(s1, y, t0), P(s0, y, t0));
  /** The same tread (and its riser r) beyond the end of the south side wall: straight to the wall's outer line, then round its end in a quarter. */
  const Q = T.turn, turn = (s0, s1, y, r) => {
    if (s1 <= Q.s + 0.01) return;
    const a = Math.max(s0, Q.s), r0 = a - Q.s, r1 = s1 - Q.s, n = 6, A = (q, k, h) => P(Q.s + q * Math.cos(Q.to * k / n), h, Q.t + q * Math.sin(Q.to * k / n));
    flat(a, s1, y, H, Q.t); if (r) K.quad(P(s1, y - r, Q.t), P(s1, y - r, H), P(s1, y, H), P(s1, y, Q.t));
    for (let k = 0; k < n; k++) {
      if (r0 > 0.01) K.quad(A(r0, k + 1, y), A(r1, k + 1, y), A(r1, k, y), A(r0, k, y)); else K.tri(A(0, 0, y), A(r1, k + 1, y), A(r1, k, y));
      if (r) K.quad(A(r1, k + 1, y - r), A(r1, k, y - r), A(r1, k, y), A(r1, k + 1, y));
    }
  };
  for (const [s0, s1, y0, y1] of T.flights) {
    const d = (s1 - s0) / N, r = (y0 - y1) / N; let from = s0;
    for (let k = 0; k < N; k++) { // the middle of every tread at the height the feet are told there
      const s = s0 + (k + 0.5) * d, y = y0 - k * r;
      set('main', FIN.concrete, TREAD); flat(from, s, y, -H, H); K.quad(P(s, y - r, H), P(s, y - r, -H), P(s, y, -H), P(s, y, H)); turn(from, s, y, r);
      set('close', FIN.plain, NOSE); flat(s - 0.05, s, y + 0.004, -H, H); turn(s - 0.05, s, y + 0.004, 0);
      from = s;
    }
    set('main', FIN.concrete, TREAD); flat(from, s1, y1, -H, H); turn(from, s1, y1, 0);
  }
  flat(T.flights[0][1], T.flights[1][0], T.flights[0][3] + 0.001, -H, H);
  { const s = T.end + 0.05, y = T.flights[1][3]; flat(T.end - 0.01, s, y, -H, H); K.quad(P(s, y - 0.5, H), P(s, y - 0.5, -H), P(s, y, -H), P(s, y, H)); } // its foot, down into the brick
  // the side walls, level on top; they stand 4.4 m over the sidewalk at the street's end
  const TOP = 0.25;
  for (const e of [-1, 1]) {
    const END = e > 0 ? Q.s : T.end + 0.05, low = e > 0 ? -3.6 : 0; // (the south one ends at the court's edge, over the steps)
    const inner = e * H, outer = e * (H + T.wall), foot = (s, t) => landY(...(([x, , z]) => [x, z])(P(s, 0, t))) - 0.3;
    const face = (t, way) => { const cut = [-0.3, 0, ...T.flights.flat().filter((_, i) => i % 4 < 2), END]; const S = [...new Set(cut)].filter((s) => s <= END).sort((a, b) => a - b);
      for (let i = 0; i + 1 < S.length; i++) { const a = S[i], b = S[i + 1], y = way * e < 0 ? [foot(a, inner - e * 0.1), foot(Math.min(b, T.end - 0.02), inner - e * 0.1)] : (low ? [low, low] : [foot(END + 0.3, t + e * 0.1), foot(END + 0.3, t + e * 0.1)]); if (way > 0) K.quad(P(a, y[0], t), P(b, y[1], t), P(b, TOP, t), P(a, TOP, t)); else K.quad(P(b, y[1], t), P(a, y[0], t), P(a, TOP, t), P(b, TOP, t)); } };
    set('main', FIN.stone, STONE); face(inner, -e); face(outer, e);
    const [t0, t1] = [Math.min(inner, outer), Math.max(inner, outer)], fy = low || foot(END + 0.3, inner);
    K.quad(P(END, fy, t1), P(END, fy, t0), P(END, TOP, t0), P(END, TOP, t1)); K.quad(P(-0.3, -0.2, t0), P(-0.3, -0.2, t1), P(-0.3, TOP, t1), P(-0.3, TOP, t0));
    set('main', FIN.plain, CAP); const c = P((END - 0.3) / 2, TOP + 0.04, (t0 + t1) / 2); K.box(c, [(END + 0.3) / 2 + 0.05, 0.05, T.wall / 2 + 0.05], T.u, 'b');
    // pickets on the walls, a handrail along the steps
    const top = TOP + 0.09, mt = (t0 + t1) / 2, A = P(-0.1, 0, mt), B = P(END - 0.12, 0, mt); pickets([A[0], A[2]], top, [B[0], B[2]], top, 0.85);
    const t = e * (H - 0.09), line = [[-0.35, 0], [0, 0], [T.flights[0][1], T.flights[0][3]], [T.flights[1][0], T.flights[1][2]], [T.flights[1][1], T.flights[1][3]], [T.flights[1][1] + 0.35, T.flights[1][3]]];
    if (e > 0) line.splice(4, 2, [Q.s - 0.05, T.flights[1][2] - (Q.s - 0.05 - T.flights[1][0]) * 2.07 / 3.8]);
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, ya] = line[i], [b, yb] = line[i + 1]; set('mid', FIN.plain, STEEL); K.tube(P(a, ya + 0.95, t), P(b, yb + 0.95, t), 0.022, 6);
      const n = Math.max(1, Math.round((b - a) / 1.3)); if (b - a > 1) for (let k = 0; k <= n; k++) { const s = a + (b - a) * k / n, y = ya + (yb - ya) * k / n; K.tube(P(s, y - 0.1, t), P(s, y + 0.95, t), 0.018, 5); }
    }
  }
  { // the rail on the court's edge wall, down with the steps that turn there: steel tube on brackets
    const y0 = T.flights[1][2] - (Q.s - T.flights[1][0]) * 2.07 / 3.8, y1 = -4.1, c = Math.cos(Q.to), sn = Math.sin(Q.to), at = (r, y, o) => P(Q.s + r * c + o * sn, y, Q.t + r * sn - o * c);
    set('mid', FIN.plain, STEEL); K.tube(at(0.12, y0 + 0.9, 0.09), at(Q.r, y1 + 0.95, 0.09), 0.022, 6); K.tube(at(Q.r, y1 + 0.95, 0.09), at(Q.r + 0.35, y1 + 0.95, 0.09), 0.022, 6);
    for (const r of [0.3, Q.r - 0.1]) { const y = y0 + 0.9 + (y1 + 0.05 - y0) * (r - 0.12) / (Q.r - 0.12); K.tube(at(r, y - 0.07, 0), at(r, y - 0.02, 0.09), 0.012, 5); }
  }
  // the planted ledge between the steps and the tower: soil, shrubs, the court's wall behind it with a rail
  const g = LEDGE.ring, y = LEDGE.y; set('main', FIN.grass, SOIL); for (let k = 1; k + 1 < g.length; k++) K.tri([g[0][0], y + 0.25, g[0][1]], [g[k + 1][0], y + 0.25, g[k + 1][1]], [g[k][0], y + 0.25, g[k][1]], [0, 1, 0]);
  set('main', FIN.stone, STONE); const [w0, w1] = LEDGE.back; K.sheet([w0[0], y, w0[1]], [w1[0], y, w1[1]], [w1[0], 0.05, w1[1]], [w0[0], 0.05, w0[1]]);
  pickets(w0, 0.02, w1, 0.02, 1.05);
  for (let k = 0; k < 6; k++) { const t = (k + 0.6) / 6.4; shrub(-687 + 7.2 * t, y + 0.2, -223.35 + 1.1 * t, 0.55 + 0.15 * hash(k, 1), 0.7 + 0.4 * hash(k, 2), SHRUB[k % 3]); }
}

/** +1 or -1: on which side of its edges, walked in order, the outline's ground lies. */
const LOW_SIDE = (() => { let a = 0; OUTLINE.forEach(([x, z], i) => { const [p, q] = OUTLINE[(i + 1) % OUTLINE.length]; a += x * q - p * z; }); return a > 0 ? 1 : -1; })();

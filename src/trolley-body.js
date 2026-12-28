// What the two kinds of trolley look like from outside, after photographs (refs/survey/trolley-look.md): colours, the rows
// of the side, both fronts, what stands on the roofs, skirts and door leaves. src/transit.js builds its far and near sections with
// it, src/tram-inside.js the leaves that move, so that all of them agree. Nothing here knows of the timetable, and the doors,
// lengths and floor are src/tram-car.js's.
//
//   t8  the low car: charcoal mask with one large screen, a sloping teal nose, round lamps, corners cut at an angle, grey sides
//   t7  the high car: green below the sill, white above, silver roof, a hood with the sign over a screen of two panes
//
// Frame of a section: x along (its cab at x1), y up from the rails, z across. B: TrainsBuilder of src/transit.js.
import * as THREE from 'three';

export const HW = 1.325; // half the body's width
const col = new THREE.Color(), rgb = (hex) => { col.setHex(hex); return [col.r, col.g, col.b]; };
const all = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, rgb(v)]));
export const PAINT = {
  t8: all({ lower: 0x1f957d, body: 0x7e8088, roof: 0x6e7179, belt: 0xa9abb1, door: 0x83868d, doorFold: 0x83868d, pillar: 0x7e8088 }),
  t7: all({ lower: 0x268a49, body: 0xd9dbda, roof: 0x9299a0, belt: 0xd9dbda, door: 0xc3c6c6, doorFold: 0xafb3b4, pillar: 0x3a3632, doorLow: 0x268a49, doorLowFold: 0x217c41 }),
};
const C = all({
  mask: 0x504f57, maskEdge: 0x3a3a41, nose: 0x25ae95, noseEdge: 0x1c8f7a, slat: 0x23403b, slatLine: 0x3f6d63, bumper: 0x2b2d30, bumperLine: 0x56595c, under: 0x222426, frame: 0x1d1f21, steel: 0x9b9e9f,
  bezel: 0xb9b5a6, bezelDark: 0x7e8084, white: 0xf4f1e6, whiteOff: 0xb4b5b0, redOn: 0xff3322, redOff: 0x5c1714, palered: 0xb98074, amberOff: 0xc7a274, greenOn: 0x35e58a, greenOff: 0x86b5a6,
  sign: 0x111315, signOff: 0x2c2e30, roofBox: 0x9a9c9e, roofBoxDark: 0x6d7073, grille: 0x26282a, coupler: 0x3a3632, box: 0x141518, blue: 0x1f56b8, print: 0xe8e8e4, ball: 0xecece6, vent: 0x17602f,
});
/** Below the sill to the ridge: [share of the half width, y] twice, colour, is it glass. */
export const ROWS = {
  t8: [[1, 0.45, 1, 0.74, 'lower'], [1, 0.74, 1, 1.45, 'body'], [1, 1.45, 1, 2.55, 'body', 1], [1, 2.55, 1, 3.07, 'body'], [1, 3.07, 0.86, 3.25, 'roof'], [0.86, 3.25, 0, 3.25, 'roof']],
  t7: [[1, 0.45, 1, 1.45, 'lower'], [1, 1.45, 1, 2.55, 'body', 1], [1, 2.55, 1, 2.74, 'body'], [1, 2.74, 0.965, 2.97, 'roof'], [0.965, 2.97, 0.84, 3.15, 'roof'], [0.84, 3.15, 0.5, 3.25, 'roof'], [0.5, 3.25, 0, 3.25, 'roof']],
};
/** from: where the nose begins, m behind the front; plan: [m behind the front, half width, share of the screen's lean] from there on; bow: how far the middle of the front stands out. */
export const NOSE = {
  t8: { from: 1.3, nw: 1.02, rake: 0.05, bow: 0, plan: [[1.3, HW, 0], [0, 1.02, 1]], open: [[0.1, 0.84]], drop: 0.2, screen: [1.62, 2.66], board: { from: 0.12, w: 0.8, h: 0.437, y: 0.985 } },
  t7: { from: 1.55, nw: 1.0, rake: 0.05, bow: 0.07, plan: [[1.55, HW, 0], [0.2, 1.14, 0.9], [0.07, 1.0, 1]], open: [[0.1, 0.24], [0.32, 0.94]], drop: 0, screen: [1.5, 2.58], board: { from: 0.08, w: 1.2, h: 0.655, y: 1.04 } },
};
/** The boards on the straight sides: x their middle, y, size; code: src/trolley-look.js (3 the long or middle one, 10, 12, 14 the short ones). */
export const BOARDS = {
  t8a: [[2.22, 1.05, 1.7, 0.578, 3], [0.68, 1.05, 1.05, 0.574, 12], [-2.9, 1.05, 1.05, 0.574, 14]],
  t8b: [[2.22, 1.05, 1.7, 0.578, 3], [0.68, 1.05, 1.05, 0.574, 12], [-2.9, 1.05, 1.05, 0.574, 14]],
  t7a: [[-0.05, 1.035, 3.4, 0.706, 3], [-2.66, 1.035, 1.29, 0.706, 12], [-4.2, 1.035, 1.29, 0.706, 14]],
  t7b: [[-0.05, 1.035, 3.4, 0.706, 3], [-2.66, 1.035, 1.29, 0.706, 12], [-4.2, 1.035, 1.29, 0.706, 14]],
};

const box = (B, xa, xb, ya, yb, za, zb, c, under = true) => {
  B.quad([xa, ya, za], [xb, ya, za], [xb, yb, za], [xa, yb, za], c); B.quad([xa, ya, zb], [xb, ya, zb], [xb, yb, zb], [xa, yb, zb], c);
  B.quad([xa, yb, za], [xb, yb, za], [xb, yb, zb], [xa, yb, zb], c); if (under) B.quad([xa, ya, za], [xb, ya, za], [xb, ya, zb], [xa, ya, zb], c);
  B.quad([xb, ya, za], [xb, ya, zb], [xb, yb, zb], [xb, yb, za], c); if (under) B.quad([xa, ya, za], [xa, ya, zb], [xa, yb, zb], [xa, yb, za], c);
};
/** A box on the roof with leaning sides: half widths za at the foot, zb at the head. */
export function hump(B, xa, xb, y0, y1, za, zb, c = C.roofBox, slope = 0.12) {
  const e = Math.min(slope, (xb - xa) / 3);
  for (const s of [-1, 1]) B.quad([xa, y0, s * za], [xb, y0, s * za], [xb - e, y1, s * zb], [xa + e, y1, s * zb], c);
  B.quad([xa + e, y1, -zb], [xb - e, y1, -zb], [xb - e, y1, zb], [xa + e, y1, zb], c);
  B.quad([xb, y0, -za], [xb, y0, za], [xb - e, y1, zb], [xb - e, y1, -zb], c); B.quad([xa, y0, -za], [xa, y0, za], [xa + e, y1, zb], [xa + e, y1, -zb], c);
}
/** A flat face across the car: pts [z, y] round it, x of each from its height. */
const face = (B, x, pts, c) => { for (let i = 1; i + 1 < pts.length; i++) B.tri([x(pts[0][1]), pts[0][1], pts[0][0]], [x(pts[i][1]), pts[i][1], pts[i][0]], [x(pts[i + 1][1]), pts[i + 1][1], pts[i + 1][0]], c); };
const octagon = (w, y0, y1, e) => [[-w + e, y0], [w - e, y0], [w, y0 + e], [w, y1 - e], [w - e, y1], [-w + e, y1], [-w, y1 - e], [-w, y0 + e]];

/**
 * One leaf of a door from xa to xb: quad(a, b, y0, y1, colour) draws a solid piece, pane(a, b, y0, y1) a glass. odd: every other leaf
 * of the folding ones, a shade darker. The low car's leaves have two narrow panes, the high car's one, and are green below the sill.
 */
export function doorLeaf(type, xa, xb, odd, quad, pane) {
  const P = PAINT[type], w = xb - xa, y0 = 0.47, y1 = 2.5;
  if (type === 't8') {
    const p = 0.76, q = 2.24, x = [0, 0.16, 0.42, 0.58, 0.84, 1].map((t) => xa + w * t);
    quad(xa, xb, y0, p, P.door); quad(xa, xb, q, y1, P.door);
    for (const i of [0, 2, 4]) quad(x[i], x[i + 1], p, q, P.door);
    for (const i of [1, 3]) pane(x[i], x[i + 1], p, q);
    return;
  }
  const p = 0.8, q = 2.32, s = 1.45, a = xa + w * 0.3, b = xb - w * 0.3, up = odd ? P.doorFold : P.door, low = odd ? P.doorLowFold : P.doorLow;
  quad(xa, xb, y0, p, low); quad(xa, xb, q, y1, up);
  for (const [m, n] of [[xa, a], [b, xb]]) { quad(m, n, p, s, low); quad(m, n, s, q, up); }
  pane(a, b, p, q);
}

/** The panels under the side that hang lower than the body, between the trucks. runs: [from, to] in x; a cab's goes round into the nose. */
export function drawSkirts(B, type, x1, cab, runs) {
  const P = PAINT[type], N = NOSE[type], y = 0.2, z = HW - 0.006;
  for (const s of [-1, 1]) for (const [a, b] of runs) B.quad([a, y, s * z], [b, y, s * z], [b, 0.46, s * z], [a, 0.46, s * z], P.lower);
  if (!cab) return;
  const [d0, h0] = N.plan[0], [d1, h1] = N.plan[1], t = 0.7, x = x1 - d0 + (d0 - d1) * t, h = h0 + (h1 - h0) * t;
  for (const s of [-1, 1]) {
    B.quad([x1 - d0, y, s * z], [x - 0.12, y, s * (h - 0.004)], [x, 0.46, s * (h - 0.004)], [x1 - d0, 0.46, s * z], P.lower);
    B.quad([x - 0.12, y, s * (h - 0.004)], [x - 0.12, y, s * (h - 0.3)], [x, 0.46, s * (h - 0.3)], [x, 0.46, s * (h - 0.004)], C.under);
  }
}

/** The front with the cut or bent corners behind it. role: 'head', 'tail' (lit), 'coupled'. codes: TRAINS_LAMP. pane(B.panes) only near. */
export function drawNose(B, { type, x1, role, near, windows, glass, facing }, codes) {
  const N = NOSE[type], P = PAINT[type], t8 = type === 't8', { nw, bow } = N, outer = role !== 'coupled';
  const lean = (y) => (y > 1.45 ? (y - 1.45) * N.rake : 0), belt = (t) => 1.45 - N.drop * t;
  // ---- the sides: along the plan from the straight body to the front
  const plan = near || t8 ? N.plan : [N.plan[0], N.plan[2]];
  for (const s of [-1, 1]) for (let k = 0; k + 1 < plan.length; k++) {
    const [d0, h0, l0] = plan[k], [d1, h1, l1] = plan[k + 1];
    const at = (t, y, z = 1, o = 0) => [x1 - d0 + (d0 - d1) * t - lean(y) * (l0 + (l1 - l0) * t), y, s * (z * (h0 + (h1 - h0) * t) + o)], Y = (y, t) => (y === 1.45 && !k ? belt(t) : y);
    const strip = (t0, t1, z0, y0, z1, y1, c) => B.quad(at(t0, Y(y0, t0), z0), at(t1, Y(y0, t1), z0), at(t1, Y(y1, t1), z1), at(t0, Y(y1, t0), z1), c);
    for (const [z0, y0, z1, y1, name, glazed] of ROWS[type]) {
      if (!z1) { if (s > 0) B.quad(at(0, y0, z0), at(1, y0, z0), at(1, y0, z0).with(2, -at(1, y0, z0)[2]), at(0, y0, z0).with(2, -at(0, y0, z0)[2]), P[name]); continue; } // (the ridge: flat, in one piece)
      const c = P[name], cuts = near && t8 && y0 < 3.2 ? [[0, 0.9, c], [0.9, 1, C.mask]] : [[0, 1, c]];
      if (!glazed || k) { B.code = k ? 0 : 1; for (const [a, b, paint] of cuts) strip(a, b, z0, y0, z1, y1, paint); B.code = 0; continue; }
      let from = 0;
      for (const [a, b] of near ? N.open : [[0, N.open.at(-1)[1]]]) {
        if (a > from) strip(from, a, 1, y0, 1, y1, c); from = b;
        if (!near) { B.lamp = codes.cab; strip(a, b, 1, y0, 1, y1, windows); B.lamp = 0; continue; }
        const q = [at(a, belt(a)), at(b, belt(b)), at(b, 2.55), at(a, 2.55)]; if (s > 0) B.panes.quad(...q, glass); else B.panes.quad(q[3], q[2], q[1], q[0], glass);
        const e = 0.045 / (d0 - d1), f = 0.045, o = 0.012, r = (t0, t1, y0a, y0b, y1a, y1b) => B.quad(at(t0, y0a, 1, o), at(t1, y0b, 1, o), at(t1, y1b, 1, o), at(t0, y1a, 1, o), C.frame);
        r(a - e, b + e, belt(a) - 0.01, belt(b) - 0.01, belt(a) + f, belt(b) + f); r(a - e, b + e, 2.55 - f, 2.55 - f, 2.56, 2.56); r(a - e, a + e, belt(a), belt(a), 2.55, 2.55); r(b - e, b + e, belt(b), belt(b), 2.55, 2.55);
        if (b - a > 0.4) { // the one the driver opens
          const m = (a + b) / 2; if (t8) { r(a, b, 1.72, 1.66, 1.755, 1.695); r(a, b, 2.28, 2.28, 2.315, 2.315); } r(m - e * 0.5, m + e * 0.5, t8 ? 1.7 : 1.45, t8 ? 1.7 : 1.45, t8 ? 2.3 : 2.55, t8 ? 2.3 : 2.55);
        }
      }
      if (near && t8) { strip(from, 0.9, 1, y0, 1, y1, c); strip(0.9, 1, 1, y0, 1, y1, C.mask); } else strip(from, 1, 1, y0, 1, y1, c);
    }
    if (k) continue;
    if (near && t8) { const b = (t, y, o) => at(t, y, 1, o); B.quad(b(0, 1.38, 0.022), b(0.9, 1.2, 0.022), b(0.9, 1.26, 0.022), b(0, 1.445, 0.022), P.belt); B.quad(b(0, 1.445, 0), b(0.9, 1.26, 0), b(0.9, 1.26, 0.022), b(0, 1.445, 0.022), P.belt); }
    // the board beside the driver
    const b = N.board, L = d0 - d1, right = facing * s > 0 ? 0 : 1, put = (code, e, o, c) => {
      const t0 = b.from - e / L, t1 = b.from + (b.w + e) / L, y0 = b.y - b.h / 2 - e, y1 = b.y + b.h / 2 + e, [p, q] = s > 0 ? [t0, t1] : [t1, t0]; B.print(code + right, at(p, y0, 1, o), at(q, y0, 1, o), at(q, y1, 1, o), at(p, y1, 1, o), c);
    };
    if (near) put(5, 0.035, 0.013, P.belt); put(10, 0, 0.022, P.lower);
  }
  // ---- the front
  const X = (z, y, d = 0) => x1 - lean(y) - (bow * Math.min(1, Math.abs(z) / nw)) + d, at = (z, y, d) => [X(z, y, d), y, z];
  const part = (za, zb, ya, yb, d, c, z1a = za, z1b = zb) => { // (over the bend in the middle in two pieces)
    if (bow && za * zb < 0) { part(za, 0, ya, yb, d, c, z1a, 0); part(0, zb, ya, yb, d, c, 0, z1b); return; }
    B.quad(at(za, ya, d), at(zb, ya, d), at(z1b, yb, d), at(z1a, yb, d), c);
  };
  B.quad([x1 - N.from, 0.45, -HW], at(-nw, 0.45), at(nw, 0.45), [x1 - N.from, 0.45, HW], C.under);
  const [sa, sb] = N.screen, post = 0.09, low = t8 ? C.mask : P.lower, head = t8 ? C.mask : P.body, sill = t8 ? sa : 1.45;
  if (t8) { part(-nw, nw, 0.45, 0.6, 0, C.under); part(-nw, nw, 0.6, sa, 0, low); } else { part(-nw, nw, 0.45, sill, 0, low); part(-nw, nw, sill, sa, 0, head); }
  for (const s of [-1, 1]) part(s * (nw - post), s * nw, sa, sb, 0, head);
  part(-nw, nw, sb, t8 ? 3.07 : 2.74, 0, head);
  for (const [z0, y0, z1, y1, name] of ROWS[type]) if (y0 > 2.7 && y1 > y0) part(-z0 * nw, z0 * nw, y0, y1, 0, t8 ? C.mask : P[name], -z1 * nw, z1 * nw);
  for (const [za, zb] of t8 ? [[-nw + post, nw - post]] : [[-nw + post, -0.04], [0.04, nw - post]]) {
    if (!near) { B.lamp = codes.cab; part(za, zb, sa, sb, 0, windows); B.lamp = 0; continue; }
    B.panes.quad(at(zb, sa), at(za, sa), at(za, sb), at(zb, sb), glass);
    if (t8) { for (const s of [-1, 1]) part(s * (nw - post - 0.03), s * (nw - post + 0.015), sa, sb, 0.006, C.frame); part(za, zb, sa - 0.015, sa + 0.03, 0.006, C.frame); part(za, zb, sb - 0.03, sb + 0.015, 0.006, C.frame); } else for (const [z, o] of [[za, 1], [zb, -1]]) for (const [y, u] of [[sa, 1], [sb, -1]]) { const e = Math.abs(z) < 0.1 ? 0.05 : 0.13; B.tri(at(z, y, 0.004), at(z + o * e, y, 0.004), at(z, y + u * e, 0.004), P.body); }
  }
  if (!t8) part(-0.04, 0.04, sa, sb, 0.004, P.body);

  /** A round lamp in its ring; on: the lamp code it burns with. */
  const lamp = (z, y, r, c, on = 0, ring = C.bezel, d = 0) => {
    if (!near) { if (r < 0.1 && !on) return; B.lamp = on; part(z - r * 0.88, z + r * 0.88, y - r * 0.88, y + r * 0.88, d + 0.012, c); B.lamp = 0; return; }
    const n = r > 0.09 ? 9 : 6, p = (i, k, o) => { const a = (i / n) * Math.PI * 2 + Math.PI / n; return at(z + Math.cos(a) * r * k, y + Math.sin(a) * r * k, d + o); }, flat = r < 0.05;
    if (!flat) for (let i = 0; i < n; i++) B.quad(p(i, 1, 0), p(i + 1, 1, 0), p(i + 1, 0.76, 0.035), p(i, 0.76, 0.035), ring);
    B.lamp = on; for (let i = 1; i + 1 < n; i++) B.tri(p(0, flat ? 1 : 0.76, 0.03), p(i, flat ? 1 : 0.76, 0.03), p(i + 1, flat ? 1 : 0.76, 0.03), c); B.lamp = 0;
  };
  const front = role === 'head', tail = role === 'tail', white = front ? C.white : C.whiteOff, W = front ? codes.lamp : 0, R = tail ? codes.tail : 0;
  const number = (za, zb, ya, yb, d, c, code = 8, da = d) => B.print(code, at(za, ya, da), at(zb, ya, da), at(zb, yb, d), at(za, yb, d), c);
  const sign = (w, h, y, d) => { B.lamp = outer ? codes.sign : 0; B.print(outer ? 7 : 0, [x1 + d, y - h / 2, w / 2], [x1 + d, y - h / 2, -w / 2], [x1 + d, y + h / 2, -w / 2], [x1 + d, y + h / 2, w / 2], C.signOff); B.lamp = 0; };
  if (t8) {
    // the sloping nose: out at its foot, narrower at its head
    const [zt, zf] = [0.35, 0.87], [yt, yf, yb] = [1.51, 0.95, 0.82], a = (s) => at(s * zt, yt, 0.025), b = (s) => at(s * zf, yf, 0.14), c = (s) => at(s * zf, yb, 0.14);
    B.quad(b(-1), b(1), a(1), a(-1), C.nose); B.quad(c(-1), c(1), b(1), b(-1), C.nose);
    for (const s of [-1, 1]) { const e = at(s * (zt + 0.03), yt, 0), f = at(s * (zf + 0.03), yb, 0); B.quad(e, f, b(s), a(s), C.noseEdge); B.tri(f, c(s), b(s), C.noseEdge); }
    if (near) { B.quad(at(-zt - 0.03, yt + 0.02, 0), at(zt + 0.03, yt + 0.02, 0), a(1), a(-1), C.nose); B.quad(c(-1), c(1), at(zf, yb, 0), at(-zf, yb, 0), C.noseEdge); }
    const nd = (y) => 0.025 + ((yt - y) / (yt - yf)) * 0.115 + 0.006; number(0.19, -0.19, 1.33, 1.48, nd(1.48), C.nose, 8, nd(1.33));
    for (const s of [-1, 1]) {
      lamp(s * 0.83, 1.38, 0.115, white, W); lamp(s * 0.58, 1.4, 0.078, tail ? C.redOn : C.palered, R); lamp(s * 0.87, 1.13, 0.078, front ? C.amberOff : C.palered);
      lamp(s * 0.66, 3.02, 0.075, tail ? C.redOn : C.palered, R, C.bezelDark); lamp(s * 0.83, 2.87, 0.075, front ? C.greenOn : C.greenOff, W, C.bezelDark);
    }
    if (near) face(B, (y) => X(0, y, 0.008), octagon(0.53, 2.76, 3.1, 0.06), C.sign); else part(-0.53, 0.53, 2.76, 3.1, 0.008, C.sign);
    sign(0.94, 0.154, 2.93, -lean(2.93) + 0.03);
    // the ribbed bumper
    part(-0.97, 0.97, 0.6, 0.8, 0.1, C.slat);
    if (near) { B.quad(at(-0.97, 0.8, 0), at(0.97, 0.8, 0), at(0.97, 0.8, 0.1), at(-0.97, 0.8, 0.1), C.slat); for (const y of [0.63, 0.7, 0.77]) part(-0.97, 0.97, y - 0.012, y + 0.012, 0.104, C.slatLine); for (const s of [-1, 1]) B.quad(at(s * 0.97, 0.6, 0), at(s * 0.97, 0.6, 0.1), at(s * 0.97, 0.8, 0.1), at(s * 0.97, 0.8, 0), C.slat); B.quad(at(-0.97, 0.6, 0), at(0.97, 0.6, 0), at(0.97, 0.6, 0.1), at(-0.97, 0.6, 0.1), C.slat); }
  } else {
    // the hood over the screen: silver on top, white below, the sign behind dark glass
    const xf = x1 + 0.03, xb = x1 - 0.5, O = octagon(0.97, 2.66, 3.27, 0.13);
    if (near) {
      O.forEach(([z, y], i) => { const [z2, y2] = O[(i + 1) % 8]; B.quad([xb, y, z], [xf, y, z], [xf, y2, z2], [xb, y2, z2], (y + y2) / 2 > 2.9 ? P.roof : P.body); }); face(B, () => xf, O, P.body);
      face(B, () => xf + 0.008, octagon(0.85, 2.745, 3.17, 0.11), C.sign);
    } else { for (const s of [-1, 1]) B.quad([xb, 2.66, s * 0.97], [xf, 2.66, s * 0.97], [xf, 3.27, s * 0.9], [xb, 3.27, s * 0.9], P.roof); B.quad([xb, 3.27, -0.9], [xf, 3.27, -0.9], [xf, 3.27, 0.9], [xb, 3.27, 0.9], P.roof); B.quad([xf, 2.66, -0.97], [xf, 2.66, 0.97], [xf, 3.27, 0.9], [xf, 3.27, -0.9], P.body); B.quad([xf + 0.01, 2.75, -0.85], [xf + 0.01, 2.75, 0.85], [xf + 0.01, 3.17, 0.82], [xf + 0.01, 3.17, -0.82], C.sign); }
    sign(1.16, 0.19, 2.95, 0.05);
    for (const s of [-1, 1]) {
      lamp(s * 0.76, 1.27, 0.105, tail ? C.redOn : C.redOff, R); lamp(s * 0.76, 1.01, 0.105, white, W);
      const hood = xf - X(s * 0.72, 2.9); lamp(s * 0.72, 3.05, 0.035, tail ? C.redOn : C.redOff, R, C.bezel, hood + lean(3.05) - lean(2.9)); lamp(s * 0.72, 2.85, 0.035, front ? C.greenOn : C.greenOff, W, C.bezel, hood + lean(2.85) - lean(2.9));
    }
    number(0.62, 0.3, 1.26, 1.39, 0.012, P.lower);
    if (near) { number(-0.16, -0.52, 1.6, 1.75, 0.014, C.sign, 16); part(0.46, 0.63, 0.95, 1.15, 0.01, C.blue); part(0.555, 0.575, 1.03, 1.12, 0.013, C.print); part(0.5, 0.575, 1.01, 1.03, 0.013, C.print); part(0.49, 0.51, 0.975, 1.03, 0.013, C.print); }
    if (near) box(B, x1 - 0.05, x1 + 0.13, 1.06, 1.4, 0.02, 0.26, C.box, false); else part(0.02, 0.26, 1.06, 1.4, 0.05, C.box);
    for (const s of [-1, 1]) { const p = (z, y, d) => at(s * z, y, d); B.quad(p(0, 0.47, 0.1), p(nw + 0.02, 0.47, 0.1), p(nw + 0.02, 0.64, 0.1), p(0, 0.64, 0.1), C.bumper); if (!near) continue; B.quad(p(0, 0.64, 0), p(nw + 0.02, 0.64, 0), p(nw + 0.02, 0.64, 0.1), p(0, 0.64, 0.1), C.bumper); B.quad(p(nw + 0.02, 0.47, -0.08), p(nw + 0.02, 0.47, 0.1), p(nw + 0.02, 0.64, 0.1), p(nw + 0.02, 0.64, -0.08), C.bumper); for (const y of [0.52, 0.59]) B.quad(p(0, y - 0.01, 0.104), p(nw, y - 0.01, 0.104), p(nw, y + 0.01, 0.104), p(0, y + 0.01, 0.104), C.bumperLine); }
  }
  if (!near) { box(B, x1, x1 + 0.34, 0.2, 0.46, -0.32, 0.32, C.coupler, false); return; }
  for (const [za, ya, zb, yb] of t8 ? [[0.04, 2.7, 0.62, 1.9]] : [[0.42, 2.66, 0.76, 2.16], [-0.34, 2.66, -0.7, 2.16]]) B.beam(at(za, ya, 0.035), at(zb, yb, 0.025), 0.035, 0.02, C.frame, false);
}

/** The coupler, wide and blocky: reach: how far it stands out. */
export function drawCoupler(B, x1, reach) {
  box(B, x1 - 0.3, x1 + reach - 0.2, 0.27, 0.41, -0.09, 0.09, C.coupler);
  box(B, x1 + reach - 0.2, x1 + reach, 0.2, 0.46, -0.17, 0.17, C.coupler, false);
  for (const s of [-1, 1]) box(B, x1 + reach - 0.26, x1 + reach - 0.03, 0.18, 0.44, s * 0.19, s * 0.37, C.under, false);
}

/** What stands on the roof of a cab section, besides the pantograph at x1 - 3.2. */
export function drawRoof(B, { type, x0, x1, pantograph, near }) {
  const y = 3.24;
  if (type === 't8') {
    // right behind the sign: a high grey hood, open to the front, coolers behind its bars
    const xa = x1 - 0.42, xm = xa - 1.0, xe = xa - 2.1, zf = 1.0, zt = 0.72, h = 3.68, back = 0.14;
    for (const s of [-1, 1]) { B.quad([xm, y, s * zf], [xa, y, s * zf], [xa - back, h, s * zt], [xm, h, s * zt], C.roofBox); B.quad([xe, y, s * zf], [xm, y, s * zf], [xm, h, s * zt], [xe + 0.1, 3.5, s * zt], C.roofBox); }
    B.quad([xm, h, -zt], [xa - back, h, -zt], [xa - back, h, zt], [xm, h, zt], C.roofBox); B.quad([xe + 0.1, 3.5, -zt], [xm, h, -zt], [xm, h, zt], [xe + 0.1, 3.5, zt], C.roofBox); if (near) B.quad([xe, y, -zf], [xe, y, zf], [xe + 0.1, 3.5, zt], [xe + 0.1, 3.5, -zt], C.roofBox);
    const p = (z, u, d = 0) => [xa - (back * (u - y)) / (h - y) - d, u, z], w = (u) => zf + ((zt - zf) * (u - y)) / (h - y), q = (za, zb, u0, u1, c, d = 0) => B.quad(p(za * w(u0), u0, d), p(zb * w(u0), u0, d), p(zb * w(u1), u1, d), p(za * w(u1), u1, d), c);
    q(-1, 1, 3.61, h, C.roofBox); for (const s of [-1, 1]) q(s * 0.88, s, y, 3.61, C.roofBox); q(-0.88, 0.88, y, 3.61, C.grille, near ? 0.3 : 0);
    if (near) { for (const z of [-0.32, 0.32]) q(z - 0.035, z + 0.035, y, 3.61, C.steel, 0.02); q(-0.88, 0.88, 3.4, 3.44, C.steel, 0.05); q(-0.88, 0.88, 3.53, 3.56, C.roofBoxDark, 0.1); for (const s of [-1, 1]) B.quad(p(s * 0.88 * w(y), y), p(s * 0.88 * w(y), y, 0.3), p(s * 0.88 * w(3.61), 3.61, 0.3), p(s * 0.88 * w(3.61), 3.61), C.roofBoxDark); }
  } else {
    hump(B, x1 - 2.2, x1 - 0.95, y, 3.52, 0.72, 0.5);
    if (near) { // two lamps' boxes on a light frame at the front
      for (const s of [-1, 1]) { box(B, x1 - 0.72, x1 - 0.5, 3.44, 3.58, s * 0.5, s * 0.76, C.box); B.beam([x1 - 0.6, y, s * 0.62], [x1 - 0.6, 3.46, s * 0.62], 0.04, 0.04, C.steel, false); B.beam([x1 - 0.62, 3.46, s * 0.5], [x1 - 0.62, y + 0.02, s * 0.1], 0.03, 0.03, C.steel, false); }
      B.beam([x1 - 0.62, 3.47, -0.5], [x1 - 0.62, 3.47, 0.5], 0.035, 0.035, C.steel, false);
      if (pantograph) { const x = x0 + 0.5, n = 6, p = (i, r, u) => [x + Math.cos((i / n) * Math.PI * 2) * r, u, Math.sin((i / n) * Math.PI * 2) * r]; for (let i = 0; i < n; i++) { B.quad(p(i, 0.1, 3.25), p(i + 1, 0.1, 3.25), p(i + 1, 0.16, 3.36), p(i, 0.16, 3.36), C.ball); B.quad(p(i, 0.16, 3.36), p(i + 1, 0.16, 3.36), p(i + 1, 0.09, 3.48), p(i, 0.09, 3.48), C.ball); B.tri(p(i, 0.09, 3.48), p(i + 1, 0.09, 3.48), [x, 3.51, 0], C.ball); } }
    }
  }
  // the coolers over the saloon
  const a = x0 + 1.2, b = a + Math.min(4.4, (x1 - x0) * 0.42), m = (a + b) / 2;
  if (!near) { hump(B, a, b, y, 3.53, 0.9, 0.62); return; } // (one from afar)
  hump(B, a, m - 0.1, y, 3.55, 0.9, 0.62); hump(B, m + 0.1, b, y, 3.5, 0.9, 0.62);
  for (const [u, h] of [[(a + m) / 2 - 0.05, 3.555], [(m + b) / 2 + 0.05, 3.505]]) B.quad([u - 0.6, h, -0.45], [u + 0.6, h, -0.45], [u + 0.6, h, 0.45], [u - 0.6, h, 0.45], C.roofBoxDark);
}
/** The louvre in the green beside the high car's door. */
export function drawVent(B, xa, xb) {
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const y = 0.82 + i * 0.13; B.quad([xa, y, s * (HW + 0.006)], [xb, y, s * (HW + 0.006)], [xb, y + 0.075, s * (HW + 0.006)], [xa, y + 0.075, s * (HW + 0.006)], C.vent); }
}

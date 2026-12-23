// Close-up detail of two black lamps, laid on the shapes of src/lamp-models.js (measures: src/lamp-looks.js):
// 'acorn', the globe with a pointed cap on a fluted post (platforms, Lansdowne Street), and 'path', the short
// post with a flared shade. The globe and the lens are the game's own and stay free. Nothing below y 0.12:
// the foot belongs to lamp_feet. Sizes: docs/streets/poles_signs.md 1.1; ornament ESTIMATE from its photos.
import { lathe, face } from '../kit.mjs';

export const id = 'lamp_acorn';
export const order = 62;
export const budget = 2000;
export const materials = {};

const M = 'lamp_black', EDGE = 'black_paint', TAU = Math.PI * 2;
// EDGE: what hands and rain have polished, a shade lighter; without it nobody sees the relief of a black post
const SPIN = Math.PI / 8;                                   // the game's eight-sided shapes have their corners here
const polar = (r, a, y) => [r * Math.sin(a), y, r * Math.cos(a)];

/** A moulding round something eight-sided: from radius a at y0 out to r and back to b at y1 [32]. */
const ring = (o, a, y0, r, y, b, y1, n = 8) => lathe(o, M, [[a, y0], [r, y, EDGE], [b, y1]], { n, cap: false, spin: n === 8 ? SPIN : 0 });

/** A raised rib with a sharp back along points [[r, y], ...] at angle a: half width w, height t [4 a stretch]. */
function rib(o, pts, a, w, t) {
  const rows = pts.map(([r, y, k = 1]) => [polar(r - 0.004, a - (w * k) / r, y), polar(r + t * k, a, y), polar(r - 0.004, a + (w * k) / r, y)]);
  for (let i = 0; i + 1 < rows.length; i++) for (const s of [0, 1]) {
    const m = a + (s ? 0.8 : -0.8), p = rows[i], q = rows[i + 1];
    face(o, M, p[s], p[s + 1], q[s + 1], q[s], [Math.sin(m), 0.05, Math.cos(m)]);
  }
}

function acorn(S, o, lamp) {
  const { lantern: T, lens: G } = lamp.spec, R = (y) => S.lampRadius(lamp, y);
  // the shaft: a fluted sleeve round it, twelve flutes with a flat fillet between them [72]
  const y0 = 0.775, y1 = T.y0 - 0.16;
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU, f = 0.075, half = TAU / 24;
    const c = (y) => { const r = R(y); return [polar(r + 0.014, a - f, y), polar(r + 0.014, a + f, y), polar(r + 0.0045, a + half, y), polar(r + 0.014, a + 2 * half - f, y)]; }, p = c(y0), q = c(y1);
    for (let i = 0; i < 3; i++) o.quad(i ? M : EDGE, p[i], p[i + 1], q[i + 1], q[i]);
  }
  // base casting: mouldings where the bell starts, and at its neck; ribs down the bell on the corners
  ring(o, 0.205, 0.275, 0.228, 0.3, 0.2, 0.33);
  ring(o, 0.135, 0.5, 0.158, 0.525, 0.13, 0.55);
  ring(o, 0.112, 0.7, 0.14, 0.735, 0.09, 0.785);
  for (let k = 0; k < 8; k++) rib(o, [[0.196, 0.33], [0.143, 0.515]], SPIN + (k / 8) * TAU, 0.013, 0.012);
  // capital under the cup
  ring(o, 0.082, T.y0 - 0.175, 0.106, T.y0 - 0.15, 0.09, T.y0 - 0.115);
  // a bowl that closes the gap between the game's cup and its globe [16]
  lathe(o, M, [[0.172, T.y0 + 0.076], [0.153, T.y0 + 0.175]], { n: 8, cap: false, spin: SPIN });
  // the leafy cup: eight leaves that lean out from the cup and round the foot of the globe [8 each]
  for (let k = 0; k < 8; k++) {
    const a = SPIN + (k / 8) * TAU, w = 0.35;
    const L = [[0.09, T.y0 - 0.115, 0.2], [0.167, T.y0 - 0.022, w], [0.178, T.y0 + 0.085, w * 0.85], [0.176, T.y0 + 0.25, 0]];
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
      const [r, y, h] = L[i], [q, v, g] = L[i + 1], to = polar(1, a + s * 0.5, 0.1), A = polar(r + 0.006, a, y), B = polar(r, a + s * h, y), C = polar(q, a + s * g, v), D = polar(q + (g ? 0.006 : 0), a, v);
      const m = s > 0 ? EDGE : M; // one half of each leaf a shade lighter: its fold
      if (g) face(o, m, A, B, C, D, to); else if (s > 0) o.tri(m, A, B, D); else o.tri(m, B, A, D);
    }
  }
  // thin ribs over the globe, from leaf to cap [6 each]
  const at = (y) => G.r * Math.sqrt(Math.max(0, 1 - ((y - G.y) / G.h) ** 2)) + 0.006;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU, Y = [G.y - G.h * 0.81, G.y - G.h * 0.31, G.y + G.h * 0.31, T.y1 - 0.265], d = 0.005;
    for (let i = 0; i < 3; i++) { const p = at(Y[i]), q = at(Y[i + 1]); o.quad(M, polar(p, a - d / p, Y[i]), polar(p, a + d / p, Y[i]), polar(q, a + d / q, Y[i + 1]), polar(q, a - d / q, Y[i + 1])); }
  }
  // the cap: a rolled rim, a knob on the point
  ring(o, 0.178, T.y1 - 0.285, 0.206, T.y1 - 0.268, 0.184, T.y1 - 0.24);
  ring(o, 0.03, T.y1 - 0.088, 0.044, T.y1 - 0.068, 0.018, T.y1 - 0.04, 6);
}

function path(S, o, lamp) {
  const { lantern: T } = lamp.spec, R = (y) => S.lampRadius(lamp, y), n = 8;
  // collars: on the foot's shoulder, and under the lamp
  ring(o, R(0.4) - 0.004, 0.385, R(0.4) + 0.012, 0.405, R(0.42) + 0.003, 0.45);
  ring(o, 0.038, T.y0 - 0.2, 0.062, T.y0 - 0.17, 0.042, T.y0 - 0.11);
  // the shade: its rolled rim, and the underside between the rim and the lens
  lathe(o, M, [[T.r + 0.006, T.y0 + 0.004], [T.r + 0.006, T.y0 + 0.03]], { n, cap: false, spin: SPIN });
  for (let k = 0; k < n; k++) {
    const a = SPIN + (k / n) * TAU, b = a + TAU / n, i = 0.24, r = T.r + 0.006, y = T.y0 + 0.03;
    o.quad(M, polar(i, b, y), polar(r, b, T.y0 + 0.004), polar(r, a, T.y0 + 0.004), polar(i, a, y));
    rib(o, [[T.r - 0.004, T.y0 + 0.028], [0.056, T.y1 - 0.004]], a, 0.008, 0.01); // seams of the shade
  }
  // cap: a collar where the shade meets the point
  ring(o, 0.052, T.y1 - 0.012, 0.068, T.y1 + 0.012, 0.036, T.y1 + 0.055, 6);
}

export function claim() {} // it only adds to posts that already stand there

export function build(S, out) {
  for (const lamp of S.lamps) { // (three acorns of the game stand inside a building: nobody sees them)
    const draw = { acorn, path }[lamp.look];
    if (draw && !S.buildingPoly(lamp.x, lamp.z)) out.stand(lamp.x, lamp.z, lamp.h, (o) => draw(S, o, lamp));
  }
}

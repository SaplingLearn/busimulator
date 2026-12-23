// Recorded sign posts (public/data/street-records.json signs): how the plates of one post are stacked, and
// their middle and far shapes. The game draws these (src/street-furniture.js puts them in its batch); the
// close-up parts tools/streets/parts/sign_*.mjs draw rims, symbols, straps and holes on the very same
// plates, which they find in S.signs. Kinds, sizes and places are records; no wording is ever drawn.
import * as THREE from 'three';

/** Colours of sign sheeting and bare metal. */
export const SIGN_COLORS = { red: 0xb3202c, white: 0xefefea, black: 0x1a1c1e, green: 0x0e7a5c, blue: 0x2a56a6, yellow: 0xf0b81c, lime: 0xc8e31f, back: 0x8f9598, galv: 0xa3a8aa };
export const SIGN_POST = { half: 0.0255, front: 0.045, strapped: 0.13, low: 2.1, gap: 0.03 }; // m: half the 51 mm square tube; plate face in front of the post's centre, on its own post and strapped to a pole; lowest edge; between plates

// ---- recorded sign posts: one flat plate per recorded sign, stacked, shapes and colours only ------------
/** a flat polygon [[x, y], ...] (counter-clockwise seen from +z) at depth z, facing +z or -z */
function flatPoly(pts, z, back = false) {
  const pos = [], nz = back ? -1 : 1, nrm = [];
  for (let i = 1; i + 1 < pts.length; i++) {
    const t = back ? [pts[0], pts[i + 1], pts[i]] : [pts[0], pts[i], pts[i + 1]];
    for (const p of t) { pos.push(p[0], p[1], z); nrm.push(0, 0, nz); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  return g;
}
const rectPts = (cx, cy, w, h) => [[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]];
const ringPts = (cx, cy, r, n, a0) => Array.from({ length: n }, (_, k) => [cx + r * Math.cos(a0 + (k / n) * 2 * Math.PI), cy + r * Math.sin(a0 + (k / n) * 2 * Math.PI)]);
/** the painted pieces of one plate w x h centred at height y: [points, colour] from back to front */
export function signFace(S, kind, y, w, h) {
  const R = Math.min(w, h) / 2, box = (c) => [rectPts(0, y, w, h), c], inner = (k, c) => [rectPts(0, y, w * k, h * k), c];
  const band = (at, share, c) => [rectPts(0, y + h * at, w * 0.92, h * share), c], disc = (r, c, n = 10) => [ringPts(0, y, R * r, n, 0), c];
  const arrow = (s, c, len = w * 0.7, t = h * 0.22) => [[rectPts(-s * len * 0.12, y, len * 0.7, t), c], [s > 0 ? [[len * 0.2, y - t * 1.2], [len * 0.5, y], [len * 0.2, y + t * 1.2]] : [[-len * 0.2, y + t * 1.2], [-len * 0.5, y], [-len * 0.2, y - t * 1.2]], c]];
  switch (kind) {
    case 'stop': return [[ringPts(0, y, R * 1.08, 8, Math.PI / 8), S.white], [ringPts(0, y, R * 0.99, 8, Math.PI / 8), S.red]];
    case 'yield': return [[[[-w / 2, y + h / 2], [0, y - h / 2], [w / 2, y + h / 2]], S.red], [[[-w * 0.26, y + h * 0.32], [0, y - h * 0.17], [w * 0.26, y + h * 0.32]], S.white]];
    case 'all-way': return [box(S.red)];
    case 'no-entry': return [box(S.white), disc(0.92, S.red, 12), [rectPts(0, y, R * 1.35, R * 0.3), S.white]];
    case 'one-way-left': return [box(S.black), ...arrow(-1, S.white, w * 0.85, h * 0.3)];
    case 'one-way-right': return [box(S.black), ...arrow(1, S.white, w * 0.85, h * 0.3)];
    case 'no-turn': return [box(S.white), disc(0.9, S.red, 12), disc(0.7, S.white, 12), [rectPts(0, y, R * 0.24, R * 0.9), S.black], [[[-R * 0.62, y + R * 0.5], [-R * 0.5, y + R * 0.62], [R * 0.62, y - R * 0.5], [R * 0.5, y - R * 0.62]].reverse(), S.red]];
    case 'no-turn-on-red': return [box(S.white), disc(0.3, S.red, 8), [rectPts(0, y + h * 0.33, w * 0.6, h * 0.08), S.black], [rectPts(0, y - h * 0.33, w * 0.6, h * 0.08), S.black]];
    case 'lane-arrow': return [box(S.white), [rectPts(0, y - h * 0.08, w * 0.1, h * 0.5), S.black], [[[-w * 0.18, y + h * 0.15], [w * 0.18, y + h * 0.15], [0, y + h * 0.4]], S.black]];
    case 'turn-yield': return [box(S.white), [rectPts(0, y + h * 0.25, w * 0.96, h * 0.46), S.yellow]];
    case 'walker': case 'warning': { const c = kind === 'walker' ? S.lime : S.yellow, d = R * 1.35; return [[[[0, y - d], [d, y], [0, y + d], [-d, y]], c], [rectPts(0, y, R * 0.26, R * 0.95), S.black]]; }
    case 'warning-plate': return [box(S.yellow), ...arrow(-1, S.black, w * 0.6, h * 0.16)];
    case 'speed': return [box(S.black), inner(0.93, S.white), [rectPts(-w * 0.17, y - h * 0.12, w * 0.2, h * 0.36), S.black], [rectPts(w * 0.17, y - h * 0.12, w * 0.2, h * 0.36), S.black]];
    case 'route': return [box(S.black), inner(0.8, S.white)];
    case 'street-name': case 'guide': return [box(S.white), [rectPts(0, y, w - 0.04, h - 0.04), S.green]];
    case 'bike': return [box(S.white), band(0.2, 0.5, S.black)];
    case 'bus': return [box(S.white), band(0.36, 0.22, S.yellow), band(-0.4, 0.14, S.yellow)];
    case 'no-stopping': return [box(S.white), band(0.33, 0.24, S.red)];
    case 'no-parking': return [box(S.white), disc(0.7, S.red, 10), disc(0.48, S.white, 10)];
    case 'cleaning': return [box(S.white), band(-0.36, 0.2, S.red)];
    case 'parking': return [box(S.white), band(0.3, 0.3, S.green)];
    case 'pay-here': return [box(S.blue), [[[-w * 0.2, y], [0, y - h * 0.28], [w * 0.2, y]], S.white]];
    case 'accessible': return [box(S.white), band(0.22, 0.44, S.blue)];
    case 'button': return [box(S.white)];
    default: return w < 0.35 && h > w ? [box(S.white), band(0.33, 0.3, S.black)] : [box(S.black), inner(0.9, S.white)];
  }
}
const SIGN_HIGH = ['street-name', 'stop', 'all-way', 'no-entry', 'yield', 'one-way-left', 'one-way-right'];
const LAYER = 0.002;        // m between the painted pieces of a plate: thin from the side, and still apart at 65 m
const SIGN_SHINE = -0.42;   // glow < 0: reflective sheet, after dark it shows this share of its own colour
const SIGN_FAR = new Set(['stop', 'no-entry', 'yield', 'walker', 'warning', 'pay-here', 'street-name', 'guide', 'route', 'no-turn', 'one-way-left', 'one-way-right']);

/**
 * Where each plate of a post hangs, top to bottom: { plates: [{ kind, w, h, y, z }], top }. y: the plate's
 * middle; x: how far that is beside the post (street names only); z: its face in front of the post's centre (+z is the way the plates look); top: the post's end.
 */
export function signLayout(plates, strapped) {
  const order = plates.map((p, i) => ({ ...p, i, k: (SIGN_HIGH.indexOf(p.kind) + 1 || 99) })).sort((a, b) => a.k - b.k || b.w - a.w || a.i - b.i);
  const low = order.filter((p) => p.kind === 'button'), high = order.filter((p) => p.kind !== 'button').slice(0, 5);
  const z = strapped ? SIGN_POST.strapped : SIGN_POST.front, out = [];
  // a diamond stands on its point: taller than its side
  const tall = (p) => (p.kind === 'walker' || p.kind === 'warning' ? Math.min(p.w, p.h) * 1.35 : p.h);
  let y = SIGN_POST.low + high.reduce((s, p) => s + tall(p) + SIGN_POST.gap, 0);
  y = Math.max(y, high.length ? 2.75 : 1.3);
  const top = y + 0.04;
  for (const p of high) {
    const o = { kind: p.kind, w: p.w, h: p.h, y: y - tall(p) / 2, z }; y -= tall(p) + SIGN_POST.gap;
    if (strapped && p.kind === 'street-name' && p.w > 0.5) o.x = (p.i % 2 ? -1 : 1) * (p.w / 2 - 0.05); // held by one end, the blade stands out from the pole
    out.push(o);
  }
  if (low.length) out.push({ kind: low[0].kind, w: low[0].w, h: low[0].h, y: 1.15, z });
  return { plates: out, top };
}
/** [near, far] lists of [geometry, colour, glow] for one post; far is null where nothing big hangs on it */
export function signpostParts(plates, strapped) {
  const S = SIGN_COLORS, near = [], far = [], L = signLayout(plates, strapped);
  for (const p of L.plates) {
    const f = signFace(S, p.kind, p.y, p.w, p.h).map(([pts, c]) => [p.x ? pts.map(([x, y]) => [x + p.x, y]) : pts, c]), outline = f[0][0];
    f.forEach(([pts, c], k) => near.push([flatPoly(pts, p.z + k * LAYER), c, SIGN_SHINE]));
    near.push([flatPoly(outline, p.z - 0.001, true), S.back]);
    if (p.w > 0.5 || SIGN_FAR.has(p.kind)) { const c = f[f.length > 1 && ['stop', 'street-name', 'guide', 'no-entry'].includes(p.kind) ? 1 : 0][1]; far.push([flatPoly(outline, p.z), c, SIGN_SHINE], [flatPoly(outline, p.z - 0.001, true), S.back]); }
  }
  if (!strapped) near.unshift([new THREE.CylinderGeometry(SIGN_POST.half * Math.SQRT2, SIGN_POST.half * Math.SQRT2, L.top, 4, 1, true).rotateY(Math.PI / 4).translate(0, L.top / 2, 0), S.galv]);
  return [near, far.length ? far : null];
}

/** Pay places (poles_signs.md 1.4), middle shapes: v 0 the slim pole meter, 1 the slant-top kiosk. +z is the
 *  sidewalk side with screen and keys, -z the road side with the blue disc. Sizes ESTIMATE. The blue plate
 *  over each is a recorded sign of its own. */
export const PAY = {
  meter: { pole: 0.03, w: 0.17, d: 0.12, y0: 0.75, y1: 1.5, screen: [0.1, 0.09, 1.34], color: 0x1b1c1e },
  kiosk: { w: 0.35, d: 0.3, y1: 1.5, slope: 0.16, screen: [0.2, 0.13, 1.18], color: 0x1e2022 },
  disc: 0x2b62b8, screen: 0x39424a,
};
export function payParts(v) {
  const box = (w, h, d, y, z = 0) => new THREE.BoxGeometry(w, h, d).translate(0, y + h / 2, z);
  if (v === 1) {
    const K = PAY.kiosk, g = box(K.w, K.y1, K.d, 0), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 1 && p.getZ(i) > 0) p.setY(i, K.y1 - K.slope); // the top slants to the front
    g.computeVertexNormals();
    return [[g, K.color], [box(K.screen[0], K.screen[1], 0.012, K.screen[2] - K.screen[1] / 2, K.d / 2 + 0.006), PAY.screen, 1], [flatPoly(ringPts(0, 1.12, 0.1, 10, 0), -K.d / 2 - 0.004, true), PAY.disc]];
  }
  const M = PAY.meter;
  return [[new THREE.CylinderGeometry(M.pole, M.pole, M.y0, 6, 1, true).translate(0, M.y0 / 2, 0), M.color], [box(M.w, M.y1 - M.y0, M.d, M.y0), M.color],
    [box(M.screen[0], M.screen[1], 0.012, M.screen[2] - M.screen[1] / 2, M.d / 2 + 0.006), PAY.screen, 1], [flatPoly(ringPts(0, 1.36, 0.06, 10, 0), -M.d / 2 - 0.004, true), PAY.disc]];
}

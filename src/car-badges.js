// What a car says about itself at its ends: the model's name and its maker's in small letters, the maker's emblem, the plate, a sticker.
//
//   badge(built, name, L)     a body of src/vehicle-bodies.js or src/vehicle-big.js with all that on it; finds the free places by itself
//   badgeSheet()              the letters, figures, emblems and stickers: one grey texture, painted once at the start (no canvas: a blank one)
//   BADGE_VERT, BADGE_GLSL    how src/vehicle-paint.js draws them: surface class 16, aCol.rg the place on the badge, b which (CODE)
//
// They are faces of the bodies (close and middle ones): no draw call of their own. Everything is invented: makers, emblems, plates, lines.
import * as THREE from 'three';
import { MODELS, MAKERS, PLATE, STICKERS, modelNamed } from './car-models.js';
import { textWidth, write } from './print-letters.js';
import { MATS } from './vehicle-bodies.js';

export const BADGE = 16;
/** aCol.b x 255: plate, sticker, emblem + maker, a lit sign, word + number of the cell. */
export const CODE = { plate: 0, sticker: 1, emblem: 2, sign: 7, word: 8 };
const W = 1024, HT = 512, CELL = [256, 48], CAP = 38, GLYPH = [32, 48], ROW = 384, LOW = 432, ROUND = 80, STICK = [130, 80];
const NAMES = Object.keys(MODELS), WORDS = [...NAMES.map((n) => MODELS[n].name.toUpperCase()), ...MAKERS.map((m) => m.toUpperCase()), 'HOT SOUP'];
const MAKER0 = NAMES.length, SOUP = WORDS.length - 1, GLYPHS = [...new Set(`0123456789${PLATE.first}${PLATE.second}`)];
/** Two lines each. Harmless, and ours. */
export const LINES = [['I BRAKE', 'FOR GEESE'], ['HONK IF', 'IT RUNS'], ['LOST?', 'SO AM I'], ['POWERED', 'BY SOUP'], ['MY OTHER CAR', 'IS A TRAM'], ['SLOW IS', 'A SPEED TOO']];
if (LINES.length !== STICKERS || WORDS.length > 32 || GLYPHS.length > 32) throw new Error('car badges: the sheet is full');
/** How wide a word's letters are drawn, and how much of its cell it fills (px). */
const wideOf = (t) => Math.min(1.3, (0.8 * (CELL[0] - 12)) / (textWidth(t, CAP) * 0.8)), fill = (t) => textWidth(t, CAP, wideOf(t)) + 8;
export const words = () => WORDS.map((t) => ({ text: t, px: fill(t) }));

// ---- the sheet -------------------------------------------------------------------------------------------------------------------
/** The makers' marks, in a circle of radius 1 (y down): a hoop that runs on legs of its own; a moustache; a frog that looks over the edge. */
const EMBLEMS = [
  (g) => { g.lineWidth = 0.16; g.beginPath(); g.arc(0, -0.24, 0.38, 0, 7); g.stroke(); g.lineJoin = 'round'; for (const L of [[-0.14, 0.12, -0.3, 0.38, -0.62, 0.36], [0.14, 0.12, 0.2, 0.64, 0.46, 0.64]]) { g.beginPath(); g.moveTo(L[0], L[1]); g.lineTo(L[2], L[3]); g.lineTo(L[4], L[5]); g.stroke(); } },
  (g) => { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, -0.12); g.bezierCurveTo(s * 0.2, -0.42, s * 0.5, -0.1, s * 0.76, -0.34); g.bezierCurveTo(s * 0.74, 0.2, s * 0.3, 0.42, 0, 0.12); g.fill(); } },
  (g) => { for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 0.34, -0.3, 0.24, 0, 7); g.fill(); } g.beginPath(); g.ellipse(0, 0.12, 0.64, 0.42, 0, 0, 7); g.fill(); g.fillStyle = g.strokeStyle = '#000'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 0.34, -0.32, 0.1, 0, 7); g.fill(); } g.lineWidth = 0.09; g.beginPath(); g.arc(0, -0.12, 0.44, 0.5, Math.PI - 0.5); g.stroke(); },
];
/** One number a pixel: 0 the ground, 1 the letter. */
export function badgeSheet() {
  let data = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas'); c.width = W; c.height = HT; const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000'; g.fillRect(0, 0, W, HT);
    WORDS.forEach((t, i) => write(g, t, (i % 4) * CELL[0] + 4, Math.floor(i / 4) * CELL[1] + 43, CAP, '#fff', { wide: wideOf(t), weight: 0.2 }));
    GLYPHS.forEach((t, i) => { const wide = Math.min(1.5, 25 / textWidth(t, 42)); write(g, t, (i + 0.5) * GLYPH[0], ROW + 45, 42, '#fff', { align: 0.5, wide, weight: 0.17 }); });
    EMBLEMS.forEach((paint, i) => { g.save(); g.translate((i + 0.5) * ROUND, LOW + ROUND / 2); g.scale(ROUND / 2 - 2, ROUND / 2 - 2); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = 'round'; paint(g); g.restore(); });
    LINES.forEach((two, i) => two.forEach((t, k) => { const h = Math.min(27, (27 * 116) / textWidth(t, 27)); write(g, t, 3 * ROUND + (i + 0.5) * STICK[0], LOW + (k ? 57 : 24) + h / 2, h, '#fff', { align: 0.5, weight: 0.19 }); }));
    const px = g.getImageData(0, 0, W, HT).data; data = new Uint8Array(W * HT); for (let i = 0; i < data.length; i++) data[i] = px[i * 4];
  }
  const t = data ? new THREE.DataTexture(data, W, HT, THREE.RedFormat) : new THREE.DataTexture(new Uint8Array(4), 2, 2, THREE.RedFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.name = 'car-badges'; t.needsUpdate = true;
  return t;
}

// ---- where they go --------------------------------------------------------------------------------------------------------------------
const mat = (under, code) => ({ c: [0.6, 0.6, 0.6], cls: BADGE, paint: under?.paint ?? 1, panel: under?.panel ?? 0, lamp: 0, var: 0, ao: 1, patch: true, kind: code / 255 });
/** Looks at one end (s: 1 the back, -1 the front): at(x, y) = { z, n, m } of what one sees there, or null. */
function looker(faces, s) {
  let end = -1e9; for (const f of faces) if (f.m.plate) for (const v of f.v) if (v[5] * s > 0.5) end = Math.max(end, v[2] * s); if (end < -1e8) return null; // (no plate: no end of a car)
  const C = 0.1, cells = new Map();
  for (const f of faces) {
    let z = -1e9, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; if (f.v[0][5] * s < 0.35) continue;
    for (const v of f.v) { z = Math.max(z, v[2] * s); x0 = Math.min(x0, v[0]); x1 = Math.max(x1, v[0]); y0 = Math.min(y0, v[1]); y1 = Math.max(y1, v[1]); }
    if (z < end - 0.4) continue;
    for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(y0 / C); j <= Math.floor(y1 / C); j++) { const k = i * 1000 + j; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(f); }
  }
  const at = (x, y) => {
    let best = null;
    for (const f of cells.get(Math.floor(x / C) * 1000 + Math.floor(y / C)) ?? []) for (let i = 1; i + 1 < f.v.length; i++) {
      const [a, b, c] = [f.v[0], f.v[i], f.v[i + 1]], d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(d) < 1e-10) continue;
      const p = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / d, q = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / d; if (p < -1e-6 || q < -1e-6 || p + q > 1 + 1e-6) continue;
      const mix = (k) => a[k] + (b[k] - a[k]) * p + (c[k] - a[k]) * q, z = mix(2); if (!best || z * s > best.z * s) best = { z, n: [mix(3), mix(4), mix(5)], m: f.m };
    }
    return best;
  };
  return { at, end };
}
const PAINTED = (m) => m.cls === 1, PLAIN = (m) => m.cls <= 1, FRONT = (m) => m.cls <= 1 || m.cls === 3 || m.cls === 7 || m.cls === 14;
/** Is the skin there all of one kind, smooth and upright enough? */
function clear(at, x0, x1, y0, y1, ok, s, nx = 7) {
  let paint = -1;
  for (let j = 0; j < 4; j++) { let was = null; for (let i = 0; i < nx; i++) {
    const p = at(x0 + ((x1 - x0) * i) / (nx - 1), y0 + ((y1 - y0) * j) / 3); if (!p || !ok(p.m) || p.n[2] * s < 0.72) return false;
    if (ok === PAINTED) { if (paint < 0) paint = p.m.paint; else if (paint !== p.m.paint) return false; } if (was !== null && Math.abs(p.z - was) > 0.03) return false; was = p.z;
  } }
  return true;
}
/** A badge x0..x1, y0..y1 laid onto the skin in `n` columns; u runs to the reader's right. */
function lay(at, x0, x1, y0, y1, code, s, n, lift, uMax = 1) {
  const out = [], low = [], high = [], mid = at((x0 + x1) / 2, (y0 + y1) / 2); let last = mid;
  for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, u = ((s > 0 ? i : n - i) / n) * uMax; for (const [y, v, to] of [[y0, 1, low], [y1, 0, high]]) { const p = at(x, y) ?? last; last = p; to.push([x + p.n[0] * lift, y + p.n[1] * lift, p.z + p.n[2] * lift, ...p.n, 9, 9, u, v]); } }
  // (the skin bulges between the two edges: each column comes out by as much as it does, and as its neighbours do)
  const swell = low.map((a, i) => { const b = high[i]; let d = 0; for (const h of i < n ? [0, 0.5] : [0]) for (let k = 0; k <= 6; k++) { const t = k / 6, c = h ? low[i + 1] : a, e = h ? high[i + 1] : b, x = a[0] + (c[0] - a[0]) * h, y = y0 + (y1 - y0) * t, p = at(x, y); if (p) d = Math.max(d, p.z * s - ((a[2] + (c[2] - a[2]) * h) * (1 - t) + (b[2] + (e[2] - b[2]) * h) * t) * s + lift * 0.7); } return d; });
  for (let i = 0; i <= n; i++) { const d = Math.max(swell[i], i ? swell[i - 1] : 0); low[i][2] += d * s; high[i][2] += d * s; }
  const m = mat(mid?.m, code);
  for (let i = 0; i < n; i++) { const q = [low[i], low[i + 1], high[i + 1], high[i]]; out.push({ v: s > 0 ? q : q.reverse(), m }); }
  return out;
}
/** The emblem: a small disc, flat, tilted as the skin is. */
function disc(at, x, y, r, code, s, n, lift) {
  const p = at(x, y); let z = -1e9; for (let k = 0; k < 8; k++) { const q = at(x + r * Math.cos(k * 0.785), y + r * Math.sin(k * 0.785)); if (q) z = Math.max(z, q.z * s + ((r * Math.sin(k * 0.785)) * q.n[1]) / Math.max(0.5, q.n[2] * s)); }
  const N = [0, p.n[1], Math.max(0.3, p.n[2] * s) * s], L = Math.hypot(...N), v = []; z = Math.max(z, p.z * s);
  for (let k = 0; k < n; k++) { const a = (k / n) * 2 * Math.PI, dx = r * Math.cos(a), dy = r * Math.sin(a); v.push([x + dx * s, y + dy, (z + lift) * s - (dy * N[1]) / N[2], N[0] / L, N[1] / L, N[2] / L, 9, 9, 0.5 + 0.5 * Math.cos(a), 0.5 - 0.5 * Math.sin(a)]); }
  return [{ v, m: mat(p.m, code) }];
}
const found = new Map(); // body -> its places, from the close model: the middle one has them where that has them
/** For the test and the workshop page: where each body has what. */
export const placesOf = (name) => found.get(name);

export function badge(built, name, L) {
  const M = modelNamed(name); if (L > 1 || !M) return built;
  const faces = built.faces.map((f) => (f.m === MATS.plate && Math.abs(f.v[0][5]) > 0.9 ? { v: f.v, m: { ...f.m, plate: true } } : f)), S = built.S, hw = (S.wid ?? 1.8) / 2, add = [];
  for (const f of faces) if (f.m.plate) { // the plate's own field gets its place in it
    const xs = f.v.map((v) => v[0]), ys = f.v.map((v) => v[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), s = Math.sign(f.v[0][5]);
    f.v = f.v.map((v) => { const u = (v[0] - x0) / (x1 - x0); return [...v.slice(0, 8), s > 0 ? u : 1 - u, (y1 - v[1]) / (y1 - y0)]; }); f.m = { ...mat(null, CODE.plate), plate: true, at: [(y0 + y1) / 2] };
  }
  const rear = looker(faces, 1), front = looker(faces, -1), plateY = (s) => faces.find((f) => f.m.at && f.v[0][5] * s > 0)?.m.at[0] ?? 0.6;
  let P = found.get(name); if (!P) { P = find(M, rear, front, hw, S, plateY); found.set(name, P); }
  const n = L ? 2 : 5, lift = L ? 0.006 : 0.003, cell = (k) => fill(WORDS[k]) / CELL[0];
  if (rear) {
    for (const k of ['name', 'maker']) if (P[k]) { const q = P[k], c = k === 'name' ? M.no : MAKER0 + M.maker; add.push(...lay(rear.at, q[0], q[1], q[2], q[3], CODE.word + c, 1, n, lift, cell(c))); }
    if (P.sticker) add.push(...lay(rear.at, ...P.sticker, CODE.sticker, 1, L ? 1 : 3, lift));
    if (P.rear) add.push(...disc(rear.at, ...P.rear, CODE.emblem + M.maker, 1, L ? 8 : 16, 0.006));
  }
  if (front && P.front) add.push(...disc(front.at, ...P.front, CODE.emblem + M.maker, -1, L ? 8 : 16, 0.008));
  for (const f of faces) if (f.m.plate) { const { plate, at, ...m } = f.m; void plate; void at; f.m = m; }
  return { ...built, faces: [...faces, ...add] };
}
function find(M, rear, front, hw, S, plateY) {
  const P = {}, h = M.word ?? 0.052, tall = (h * CELL[1]) / CAP, size = (k, q = 1) => (fill(WORDS[k]) / CELL[1]) * tall * q, top = (S.hei ?? 2) - 0.1;
  if (rear) {
    const y0 = plateY(1), w = size(M.no), wm = size(MAKER0 + M.maker, 0.84), hm = tall * 0.84, big = h > 0.09, want = y0 + (big ? 0.38 : 0.2); let best = 1e9;
    for (let y = 0.5; y < Math.min(top, 2.4); y += 0.01) {
      if (Math.abs(y - y0) < 0.1 + tall / 2) { if (big) continue; }
      for (let x = big ? 0 : 0.94 * hw; big ? x < 0.85 * hw - w / 2 : x > Math.max(w, wm) + 0.07; x += big ? 0.03 : -0.02) { // (a large name in the middle, or on the left door where bars stand in the way)
        const a = big ? [-w / 2 - x, w / 2 - x] : [-x, -x + w], cost = Math.abs(y - want) * 3 + (big ? x && 0.3 + Math.abs(x - 0.45 * hw) : 0.94 * hw - x); if (cost >= best) continue;
        if (!clear(rear.at, a[0] - 0.012, a[1] + 0.012, y - tall / 2, y + tall / 2, PAINTED, 1, big ? 41 : 7)) continue;
        if (!big && !clear(rear.at, x - wm - 0.012, x + 0.012, y - tall / 2, y + tall / 2, PAINTED, 1)) continue;
        best = cost; P.name = [...a, y - tall / 2, y + tall / 2]; if (!big) P.maker = [x - wm, x, y - hm / 2, y + hm / 2];
      }
    }
    if (!P.name) for (let y = 0.5; y < Math.min(top, 2.4); y += 0.01) for (let x = 0.94 * hw; x > w - 0.3 * hw; x -= 0.02) { // the name alone
      const cost = Math.abs(y - want) * 3 + 0.94 * hw - x; if (cost < best && clear(rear.at, -x - 0.01, -x + w + 0.01, y - tall / 2, y + tall / 2, PAINTED, 1)) { best = cost; P.name = [-x, -x + w, y - tall / 2, y + tall / 2]; }
    }
    const row = P.name ? (P.name[2] + P.name[3]) / 2 : want, hit = (x, y, r) => [P.name, P.maker].some((q) => q && x + r > q[0] && x - r < q[1] && y + r > q[2] && y - r < q[3]); best = 1e9;
    const r = big ? 0.075 : 0.048; // in the middle, on paint alone if there is any; else before the name, or on a door
    for (const [x, ok, more] of [[0, PAINTED, 0], [(P.name?.[0] ?? 0) - r - 0.07, PAINTED, 0.1], [-0.5 * hw, PAINTED, 0.12], [0, FRONT, 0.4]]) for (let y = 0.5; y < Math.min(top, 2.4); y += 0.01) { const cost = more + Math.abs(y - row - (big && !x ? 0.17 : big ? 0 : 0.02)); if (cost < best && !hit(x, y, r) && (Math.abs(y - y0) > 0.09 + r || Math.abs(x) > 0.2 + r) && clear(rear.at, x - r, x + r, y - r, y + r, ok, 1, 9)) { best = cost; P.rear = [x, y, r]; } }
    best = 1e9; for (let y = 0.4; y < 1.3; y += 0.02) for (const s of [1, -1]) for (let x = 0.2; x < hw - 0.15; x += 0.03) { // the sticker: low, beside the plate
      const X = s > 0 ? [x, x + 0.18] : [-x - 0.18, -x], cost = Math.abs(y - y0 + 0.12) * 2 + Math.abs(x - 0.32) + (s < 0 ? 0.05 : 0); if (cost >= best || (Math.abs(y - y0) < 0.16 && x < 0.19) || hit((X[0] + X[1]) / 2, y, 0.1)) continue;
      if (P.rear && Math.hypot((X[0] + X[1]) / 2 - P.rear[0], y - P.rear[1]) < 0.12 + P.rear[2]) continue;
      if (clear(rear.at, X[0] - 0.01, X[1] + 0.01, y - 0.065, y + 0.065, PLAIN, 1)) { best = cost; P.sticker = [...X, y - 0.055, y + 0.055]; }
    }
  }
  if (front) {
    const y0 = plateY(-1), l = S.lampF ? (S.lampF[0][1] + S.lampF[3][1]) / 2 : y0 + 0.4, r = hw > 1 ? 0.085 : 0.055; let best = 1e9;
    for (let y = y0 + 0.12; y < Math.min(top, 1.6); y += 0.01) { const cost = Math.abs(y - l - 0.01); if (cost < best && clear(front.at, -r, r, y - r, y + r, FRONT, -1, 4)) { best = cost; P.front = [0, y, r]; } }
  }
  return P;
}

// ---- how they are drawn --------------------------------------------------------------------------------------------------------------
/** Vertex: a sticker only where there is one. (kind: the class; vWho.w: the bits over VAR; bits 7..9 of them are the sticker) */
export const BADGE_VERT = /* glsl */`
  if (kind == 16 && int(aCol.b * 255.0 + 0.5) == 1 && ((vehBits >> 15) & 7) == 0) vehPos = vec3(0.0, 0.3, 0.0);`;
export const BADGE_PARS = /* glsl */`
uniform sampler2D uBadge;
float badgeAt(vec2 px, vec2 dx, vec2 dy) { return textureGrad(uBadge, px / vec2(${W}.0, ${HT}.0), dx / vec2(${W}.0, ${HT}.0), dy / vec2(${W}.0, ${HT}.0)).r; }
const int PLATE1[${PLATE.first.length}] = ${glyphs(PLATE.first)}, PLATE2[${PLATE.second.length}] = ${glyphs(PLATE.second)};
/** Which glyph stands at place i of plate n: three figures, two letters. */
float plateGlyph(int n, int i) {
  int l = n / 1000, d = n % 1000;
  if (i < 3) return float(i == 0 ? d / 100 : i == 1 ? (d / 10) % 10 : d % 10);
  return float(i == 3 ? PLATE1[l % ${PLATE.first.length}] : PLATE2[l / ${PLATE.first.length}]);
}`;
function glyphs(s) { return `int[${s.length}](${[...s].map((c) => GLYPHS.indexOf(c)).join(', ')})`; }
/** Fragment: colour and gloss; where a badge is only the lacquer round its letters the pixel goes on as lacquer (cls 1). */
export const BADGE_FRAG = /* glsl */`
#ifdef VEH_DENTS
  float badgeLit = 0.0; bool chromed = false;
  if (cls == 16) {
    int code = int(vCol.b * 255.0 + 0.5); vec2 q = vCol.rg, qx = dFdx(q), qy = dFdy(q); vec3 paintC = vLack.rgb;
    if (code == 0) { // the plate: a layout and colours of our own
      vec2 p = q * vec2(0.304, 0.152), px = vec2(fwidth(p.x), fwidth(p.y)); float far = smoothstep(9.0, 20.0, vDist);
      vec2 e = min(p, vec2(0.304, 0.152) - p); float edge = 1.0 - min(vAa(0.0045, e.x, px.x), vAa(0.0045, e.y, px.y)); edge *= 1.0 - vAa(0.0075, -min(e.x, e.y) + 0.0075, max(px.x, px.y));
      float at = (p.x - 0.02) / 0.048; int slot = at < 3.0 ? int(floor(at)) : at < 3.5 ? -1 : 3 + int(floor(at - 3.5)); float f = at < 3.0 ? fract(at) : fract(at - 3.5), ink = 0.0;
      float v = (p.y - 0.03) / 0.092;
      if (at > 0.0 && slot >= 0 && slot < 5 && v > 0.0 && v < 1.0) ink = badgeAt(vec2((plateGlyph(int(vWho.z + 0.5), slot) + clamp(f, 0.03, 0.97)) * ${GLYPH[0]}.0, ${ROW}.0 + clamp(v, 0.02, 0.98) * ${GLYPH[1]}.0), vec2(qx.x * ${((0.304 / 0.048) * GLYPH[0]).toFixed(1)}, qx.y * ${((0.152 / 0.092) * GLYPH[1]).toFixed(1)}), vec2(qy.x * ${((0.304 / 0.048) * GLYPH[0]).toFixed(1)}, qy.y * ${((0.152 / 0.092) * GLYPH[1]).toFixed(1)}));
      ink = max(ink, smoothstep(0.009 + px.x, 0.009, length(p - vec2(0.176, 0.076)))); // a dot between figures and letters
      ink = max(ink, smoothstep(0.0025 + px.y, 0.0025, abs(p.y - 0.136 - 0.0022 * sin(p.x * 160.0))) * step(0.02, e.x) * 0.7); // the river under them
      diffuseColor.rgb = mix(vec3(0.62, 0.56, 0.72), vec3(0.085, 0.018, 0.075), mix(max(ink, edge), 0.27, far));
      vGloss = 0.25; vBlur = 0.6; badgeLit = 0.35;
    } else if (code == 1) { // a sticker
      int k = ((int(vWho.w + 0.5) >> 7) & 7) - 1; vec3 ground = k == 0 ? vec3(0.75, 0.72, 0.62) : k == 1 ? vec3(0.72, 0.5, 0.06) : k == 2 ? vec3(0.08, 0.2, 0.36) : k == 3 ? vec3(0.6, 0.12, 0.05) : k == 4 ? vec3(0.03, 0.2, 0.12) : vec3(0.7, 0.7, 0.68);
      vec2 S = vec2(${STICK[0]}.0, ${STICK[1]}.0); float ink = badgeAt(vec2(${3 * ROUND}.0 + (float(k) + q.x) * S.x, ${LOW}.0 + q.y * S.y), qx * S, qy * S);
      diffuseColor.rgb = mix(ground, dot(ground, vec3(0.333)) > 0.3 ? vec3(0.03) : vec3(0.8), ink) * (0.8 + 0.2 * vn(q * 9.0 + vSeed.xy * 20.0)); vGloss = 0.3; vBlur = 0.6;
    } else if (code < ${CODE.sign}) { // an emblem: enamel in a bright rim
      float r = length(q - 0.5) * 2.0, px = max(fwidth(r), 1e-3), R = ${ROUND}.0; vec3 ground = code == 2 ? vec3(0.42, 0.17, 0.01) : code == 3 ? vec3(0.2, 0.015, 0.02) : vec3(0.03, 0.2, 0.05);
      float ink = max(badgeAt(vec2((float(code - 2) + q.x) * R, ${LOW}.0 + q.y * R), qx * R, qy * R), vAa(0.84, r, px)); ink = mix(ink, 0.45, smoothstep(10.0, 20.0, vDist));
      diffuseColor.rgb = mix(ground, vec3(0.62, 0.63, 0.65), ink); vGloss = 0.8; vF0 = mix(0.05, 0.55, ink); vBlur = 0.25;
    } else { // a word: bright on dark lacquer, black on pale; round the letters it is the lacquer
      int k = code - ${CODE.word}; bool lit = code == ${CODE.sign}; if (lit) k = ${SOUP};
      vec2 C = vec2(${CELL[0]}.0, ${CELL[1]}.0), o = vec2(k % 4, k / 4) * C, at = o + clamp(q, vec2(0.004), vec2(0.996, 0.98)) * C; float ink = badgeAt(at, qx * C, qy * C);
      if (lit) { diffuseColor.rgb = mix(vec3(0.75, 0.62, 0.34), vec3(0.45, 0.02, 0.015), ink); vGloss = 0.3; vBlur = 0.6; badgeLit = 1.0; }
      else {
        float px = max(fwidth(q.y) * C.y, 1e-3), shade = max(badgeAt(at - vec2(1.2, 2.6), qx * C, qy * C) - ink, 0.0) * smoothstep(3.0, 1.0, px), rim = max(ink - badgeAt(at - vec2(0.0, 2.0), qx * C, qy * C), 0.0); ink *= 1.0 - smoothstep(16.0, 26.0, vDist);
        bool pale = dot(paintC, vec3(0.3, 0.6, 0.1)) > 0.26; if (vKind.y < 0.5) paintC = vec3(0.79); // (the white box of a truck)
        diffuseColor.rgb = mix(paintC * (1.0 - 0.6 * shade), pale || vKind.y < 0.5 ? vec3(0.022 + 0.1 * rim) : vec3(0.6 + 0.3 * rim), ink); vGloss = 1.0; if (ink > 0.5 && !pale) vF0 = 0.35, vBlur = 0.35; chromed = ink > 0.3; cls = 1;
      }
    }
  }
#endif`;

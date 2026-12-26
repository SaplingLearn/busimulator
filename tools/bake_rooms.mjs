// Paint the sheet of things that furnish the rooms behind ground-floor windows: public/models/rooms.png.
//
//   npm run rooms            (after a change here or of the list in src/room-sheet.js; a few seconds)
//
// Everything is flat shapes in flat colours, four by four samples a pixel. Units are metres, x to the right and y UP from the
// foot of the thing. No photographs, no lettering, no brands: boards, packets and screens carry blocks of colour.
// A thing that is lit from inside (boards, screens, fridges) is only brighter paint; src/room-kits.js says what glows.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { PLACES, SHEET, THINGS } from '../src/room-sheet.js';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', SHEET.url);
const SS = 4;

// ---- colours -----------------------------------------------------------------------------------------
const hex = (c) => (typeof c === 'number' ? [c >> 16 & 255, c >> 8 & 255, c & 255] : c);
const sh = (c, f) => hex(c).map((v) => Math.min(255, Math.max(0, v * f)));
const mix = (a, b, t) => { const A = hex(a), B = hex(b); return A.map((v, i) => v + (B[i] - v) * t); };
function rng(seed) { let s = 2166136261; for (const c of String(seed)) s = Math.imul(s ^ c.charCodeAt(0), 16777619); return () => { s = Math.imul(s ^ (s >>> 15), 2246822507); s = Math.imul(s ^ (s >>> 13), 3266489909); s ^= s >>> 16; return (s >>> 0) / 4294967296; }; }
const pick = (r, a) => a[Math.floor(r() * a.length)];

// ---- one thing's picture -------------------------------------------------------------------------------
class Art {
  constructor(name, version, width, height) {
    Object.assign(this, { name, version, w: width, h: height, k: SHEET.scale * SS });
    this.W = Math.round(width * SHEET.scale) * SS; this.H = Math.round(height * SHEET.scale) * SS;
    this.px = new Uint8Array(this.W * this.H * 4);
    this.r = rng(name + version);
  }
  /** Every sample of the box for which in0(x, y) holds; c: a colour, or a function of x and y. */
  shape(x0, y0, x1, y1, c, in0 = null) {
    const { W, H, k, px } = this, f = typeof c === 'function' ? c : null, q = f ? null : hex(c);
    const X0 = Math.max(0, Math.round(x0 * k)), X1 = Math.min(W, Math.round(x1 * k)), Y0 = Math.max(0, Math.round((this.h - y1) * k)), Y1 = Math.min(H, Math.round((this.h - y0) * k));
    for (let Y = Y0; Y < Y1; Y++) {
      const y = this.h - (Y + 0.5) / k;
      for (let X = X0; X < X1; X++) {
        const x = (X + 0.5) / k;
        if (in0 && !in0(x, y)) continue;
        const o = (Y * W + X) * 4, a = f ? hex(f(x, y)) : q;
        px[o] = a[0]; px[o + 1] = a[1]; px[o + 2] = a[2]; px[o + 3] = 255;
      }
    }
    return this;
  }
  rect(x0, y0, x1, y1, c) { return this.shape(x0, y0, x1, y1, c); }
  /** Rounded corners. */
  soft(x0, y0, x1, y1, r, c) {
    return this.shape(x0, y0, x1, y1, c, (x, y) => { const a = Math.max(x0 + r - x, x - x1 + r, 0), b = Math.max(y0 + r - y, y - y1 + r, 0); return a * a + b * b <= r * r; });
  }
  oval(cx, cy, rx, ry, c) { return this.shape(cx - rx, cy - ry, cx + rx, cy + ry, c, (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1); }
  ring(cx, cy, r, w, c) { return this.shape(cx - r, cy - r, cx + r, cy + r, c, (x, y) => { const d = Math.hypot(x - cx, y - cy); return d <= r && d >= r - w; }); }
  poly(pts, c) {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    return this.shape(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), c, (x, y) => {
      let inn = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) if ((pts[i][1] > y) !== (pts[j][1] > y) && x < ((pts[j][0] - pts[i][0]) * (y - pts[i][1])) / (pts[j][1] - pts[i][1]) + pts[i][0]) inn = !inn;
      return inn;
    });
  }
  /** A bar with round ends, w0 thick at the first end and w1 at the other. */
  bar(x0, y0, x1, y1, w0, c, w1 = w0) {
    const m = Math.max(w0, w1) / 2, dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1;
    return this.shape(Math.min(x0, x1) - m, Math.min(y0, y1) - m, Math.max(x0, x1) + m, Math.max(y0, y1) + m, c, (x, y) => {
      const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / L));
      return Math.hypot(x - x0 - t * dx, y - y0 - t * dy) <= (w0 + (w1 - w0) * t) / 2;
    });
  }
  /** Averaged down to the sheet's pixels; the clear ones take the colour of the nearest paint, so that no edge gets a rim. */
  finish() {
    const w = this.W / SS, h = this.H / SS, out = new Uint8Array(w * h * 4);
    for (let Y = 0; Y < h; Y++) for (let X = 0; X < w; X++) {
      let r = 0, g = 0, b = 0, n = 0;
      for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) { const o = ((Y * SS + j) * this.W + X * SS + i) * 4; if (this.px[o + 3]) { r += this.px[o]; g += this.px[o + 1]; b += this.px[o + 2]; n++; } }
      const o = (Y * w + X) * 4;
      if (n) { out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = Math.round((n / SS / SS) * 255); }
    }
    return { w, h, px: out };
  }
}

// ---- things used over and over ---------------------------------------------------------------------------
const WOOD = 0x9a7048, DARKWOOD = 0x5d3f29, STEEL = 0xb4b8ba, IRON = 0x2c2d30, WHITE = 0xe9e6de, CREAM = 0xd9cfba;
const BRIGHT = [0xb8443a, 0xd08a2e, 0xd9b544, 0x5f8f4c, 0x3d7d86, 0x3f5f96, 0x7d4f86, 0xc46a78, 0xe0d8c4, 0x8a5a3a, 0x4a4f58, 0xc9c4b6];
/** A row of packets, jars and bottles on a board from x0 to x1, at most h tall; runs of the same thing. */
function row(a, x0, x1, y, h, tones = BRIGHT, { jar = 0.3, gap = 0.012 } = {}) {
  let x = x0 + 0.01;
  while (x < x1 - 0.05) {
    const wide = 0.055 + a.r() * 0.1, tall = h * (0.55 + 0.42 * a.r()), n = 2 + Math.floor(a.r() * 4), c = pick(a.r, tones), band = pick(a.r, tones), round = a.r() < jar;
    for (let i = 0; i < n && x + wide < x1; i++, x += wide + gap) {
      const f = 0.92 + 0.14 * a.r();
      if (round) { a.soft(x, y, x + wide, y + tall * 0.8, 0.018, sh(c, f)); a.rect(x + wide * 0.28, y + tall * 0.78, x + wide * 0.72, y + tall, sh(band, 0.8)); }
      else a.rect(x, y, x + wide, y + tall, sh(c, f));
      a.rect(x + (round ? 0 : 0.006), y + tall * 0.3, x + wide - (round ? 0 : 0.006), y + tall * 0.52, sh(mix(band, WHITE, 0.35), f));
      a.rect(x + wide * 0.86, y, x + wide, y + tall * (round ? 0.76 : 1), sh(c, f * 0.72));
    }
    x += a.r() < 0.18 ? 0.07 : 0.012;
  }
}
/** Shelves over the whole picture: `boards` heights, the last one is the top. fill(y, clear height) puts the goods on them. */
function shelves(a, boards, fill, { back = 0x6d655a, board = 0xd2ccc0, foot = 0x4a4640, post = null, y0 = 0.12, shade = 0.62 } = {}) {
  a.rect(0, 0, a.w, a.h, back);
  a.rect(0, 0, a.w, y0, foot);
  boards.forEach((y, i) => {
    const top = boards[i + 1] ?? a.h;
    if (i < boards.length - 1) { a.rect(0, top - 0.1, a.w, top, sh(back, shade)); fill(y + 0.03, top - y - 0.09, i); }
    a.rect(0, y, a.w, y + 0.03, board); a.rect(0, y - 0.018, a.w, y, sh(board, 0.6));
  });
  if (post) for (let x = 0; x < a.w - 0.01; x += a.w / 2) a.rect(x, 0, x + 0.035, a.h, post);
}
/** One garment on a hanger, seen from its front (wide) or its side (narrow). */
function garment(a, x, top, wide, long, c) {
  const d = sh(c, 0.7), l = sh(c, 1.1);
  if (wide < 0.12) { a.poly([[x, top - 0.05], [x + wide * 0.5, top], [x + wide, top - 0.05], [x + wide * 1.02, top - long], [x - wide * 0.02, top - long]], c); a.rect(x + wide * 0.7, top - long, x + wide, top - 0.06, d); a.rect(x, top - long, x + wide * 0.16, top - 0.06, l); return; }
  a.poly([[x + wide * 0.36, top], [x + wide * 0.64, top], [x + wide * 0.94, top - 0.07], [x + wide, top - long * 0.42], [x + wide * 0.84, top - long * 0.44], [x + wide * 0.85, top - long], [x + wide * 0.15, top - long], [x + wide * 0.16, top - long * 0.44], [x, top - long * 0.42], [x + wide * 0.06, top - 0.07]], c);
  a.rect(x + wide * 0.68, top - long, x + wide * 0.85, top - long * 0.3, d); a.oval(x + wide / 2, top, wide * 0.13, 0.03, sh(c, 0.5));
}
const CLOTHES = [0x2f3a4e, 0x7a2f33, 0xc9bfa8, 0x4d5b43, 0x9c6a3a, 0x232428, 0x8d95a0, 0xb8873f, 0x5a4a6a, 0xd8d2c6, 0x3f6d78, 0xa4524a];
function rail(a, x0, x1, y, long, { side = 0.6, bar = 0x8d9092 } = {}) {
  let x = x0 + 0.03;
  while (x < x1 - 0.06) {
    const c = pick(a.r, CLOTHES), n = 2 + Math.floor(a.r() * 5), L = long * (0.72 + 0.28 * a.r());
    if (a.r() < side || x + 0.44 > x1) for (let i = 0; i < n && x < x1 - 0.06; i++, x += 0.052) garment(a, x, y - 0.03, 0.06, L * (0.96 + 0.05 * a.r()), sh(c, 0.88 + 0.2 * a.r()));
    else { garment(a, x, y - 0.03, 0.4, L, c); x += 0.42; }
    x += 0.012;
  }
  a.rect(x0, y - 0.012, x1, y + 0.012, bar);
}
function folded(a, x0, x1, y, h, tones = CLOTHES) {
  for (let x = x0 + 0.02; x < x1 - 0.2; x += 0.27) { if (a.r() < 0.1) continue; const n = 2 + Math.floor(a.r() * 4), t = Math.min(0.045, h / 5.2), c = pick(a.r, tones); for (let i = 0; i < n; i++) { const q = a.r() < 0.35 ? pick(a.r, tones) : sh(c, 0.85 + 0.3 * a.r()); a.soft(x + 0.008 * a.r(), y + i * t, x + 0.235, y + (i + 1) * t - 0.005, 0.014, q); a.rect(x + 0.2, y + i * t + 0.004, x + 0.232, y + (i + 1) * t - 0.009, sh(q, 0.75)); } }
}
function books(a, x0, x1, y, h) {
  let x = x0;
  while (x < x1 - 0.02) {
    if (a.r() < 0.07) { const c = pick(a.r, BRIGHT); a.rect(x + 0.02, y, x + 0.19, y + h * 0.86, c); a.rect(x + 0.045, y + h * 0.42, x + 0.165, y + h * 0.68, mix(c, WHITE, 0.6)); x += 0.21; continue; } // one with its face to the front
    const run = 3 + Math.floor(a.r() * 9), base = pick(a.r, [0x7a2f2a, 0x2f4a66, 0x3f5b3f, 0xb79a5a, 0xc8bca2, 0x4a3a52, 0x8a5a34, 0x33363c, 0xa8683c, 0x5f7f88]), tall = 0.66 + 0.26 * a.r();
    for (let i = 0; i < run && x < x1 - 0.02; i++) { const w = 0.018 + 0.026 * a.r(), t = h * Math.min(0.97, tall + 0.1 * (a.r() - 0.5)), c = sh(a.r() < 0.4 ? pick(a.r, BRIGHT) : base, 0.8 + 0.35 * a.r()); a.rect(x, y, Math.min(x1, x + w), y + t, c); a.rect(x, y + t * 0.72, Math.min(x1, x + w), y + t * 0.79, mix(c, 0xe8d9a8, 0.5)); a.rect(x + w - 0.004, y, x + w, y + t, sh(c, 0.5)); x += w; }
    if (a.r() < 0.16) x += 0.05;
  }
}
/** A cup, a jug, a stack of either. */
function cup(a, x, y, s, c) { a.poly([[x, y + s], [x + s, y + s], [x + s * 0.84, y], [x + s * 0.16, y]], c); a.rect(x + s * 0.7, y + s * 0.05, x + s * 0.88, y + s, sh(c, 0.75)); }
function bottle(a, x, y, h, c) { a.soft(x, y, x + h * 0.27, y + h * 0.66, 0.012, c); a.rect(x + h * 0.09, y + h * 0.6, x + h * 0.18, y + h, sh(c, 0.85)); a.rect(x + h * 0.01, y + h * 0.18, x + h * 0.26, y + h * 0.42, mix(c, WHITE, 0.65)); a.rect(x + h * 0.21, y + 0.01, x + h * 0.26, y + h * 0.62, sh(c, 0.6)); }
/** A dark board with coloured blocks for what is on offer: never anything that reads as writing. */
function menu(a, x0, y0, x1, y1, kind) {
  a.rect(x0, y0, x1, y1, 0x8a6a45); a.rect(x0 + 0.02, y0 + 0.02, x1 - 0.02, y1 - 0.02, 0x23282a);
  const w = x1 - x0, h = y1 - y0;
  if (kind) { const cx = x0 + w * 0.3, cy = y0 + h * 0.52, r = h * 0.3; a.oval(cx, cy, r * 1.25, r, 0xe6dcc6); a.oval(cx, cy, r, r * 0.76, pick(a.r, [0xb5532d, 0xd08a2e, 0x6d8f45])); a.oval(cx - r * 0.25, cy + r * 0.15, r * 0.4, r * 0.3, pick(a.r, [0xd9b544, 0x5f8f4c, 0xa03a2c])); }
  const left = kind ? x0 + w * 0.6 : x0 + w * 0.12;
  for (let y = y1 - 0.12; y > y0 + 0.07; y -= 0.085) { a.rect(left, y, left + (x1 - left) * (0.4 + 0.25 * a.r()), y + 0.024, 0xb9b3a2); a.rect(x1 - 0.13, y, x1 - 0.07, y + 0.024, 0xd0a24a); }
}
function framed(a, x0, y0, x1, y1, look, frame = 0x3a2a1e) {
  a.rect(x0, y0, x1, y1, frame); a.rect(x0 + 0.03, y0 + 0.03, x1 - 0.03, y1 - 0.03, 0xe8e2d4);
  const X0 = x0 + 0.07, Y0 = y0 + 0.07, X1 = x1 - 0.07, Y1 = y1 - 0.07, w = X1 - X0, h = Y1 - Y0;
  if (look === 0) { a.rect(X0, Y0, X1, Y1, 0xaec4cc); a.poly([[X0, Y0], [X1, Y0], [X1, Y0 + h * 0.42], [X0 + w * 0.6, Y0 + h * 0.62], [X0 + w * 0.3, Y0 + h * 0.35], [X0, Y0 + h * 0.5]], 0x5a7550); a.rect(X0, Y0, X1, Y0 + h * 0.18, 0x3d6272); a.oval(X0 + w * 0.76, Y0 + h * 0.78, h * 0.09, h * 0.09, 0xe9c46a); }
  else if (look === 1) { a.rect(X0, Y0, X1, Y1, 0xe0d3b4); a.oval(X0 + w * 0.36, Y0 + h * 0.56, w * 0.22, w * 0.22, 0xb5532d); a.rect(X0 + w * 0.46, Y0 + h * 0.14, X0 + w * 0.88, Y0 + h * 0.56, 0x2f4a66); a.rect(X0 + w * 0.12, Y0 + h * 0.1, X0 + w * 0.42, Y0 + h * 0.2, 0xd9a441); }
  else if (look === 2) { a.rect(X0, Y0, X1, Y1, 0x2f3b48); for (let i = 0; i < 5; i++) a.poly([[X0 + (w * i) / 5, Y0], [X0 + (w * (i + 1)) / 5, Y0], [X0 + (w * (i + 0.6)) / 5, Y0 + h * (0.35 + 0.55 * a.r())]], pick(a.r, [0xc9853f, 0x6f8f8a, 0xd8cfb8, 0x8a3f38])); }
  else { a.rect(X0, Y0, X1, Y1, 0xd8dcd6); for (let i = 0; i < 4; i++) a.rect(X0, Y0 + (h * i) / 4, X1, Y0 + (h * (i + 0.72)) / 4, [0x7d9aa0, 0xc7a27a, 0x50626e, 0xb8574a][i]); }
}
/** A leaf: a pointed oval from its stalk (x, y) to its tip. */
function leaf(a, x, y, tx, ty, wide, c) {
  const L = Math.hypot(tx - x, ty - y), ux = (tx - x) / L, uy = (ty - y) / L;
  a.shape(Math.min(x, tx) - wide, Math.min(y, ty) - wide, Math.max(x, tx) + wide, Math.max(y, ty) + wide, (px, py) => ((px - x) * -uy + (py - y) * ux > 0 ? c : sh(c, 0.72)), (px, py) => { const t = ((px - x) * ux + (py - y) * uy) / L; return t > 0 && t < 1 && Math.abs((px - x) * -uy + (py - y) * ux) < wide * Math.sin(Math.PI * t ** 0.8); });
}

// ---- people: calm figures with blank faces, as in the street but standing still ------------------------------
const SKIN = [0xf0c9a4, 0xc68e63, 0x8a5a3c, 0xe3b48c, 0x5f3d2a, 0xd9a67a], HAIR = [0x2a1d16, 0x6d4526, 0x18161a, 0xb98a4e, 0x3a2a22, 0x7f7a76];
function head(a, x, y, skin, hair, style) { // y: the chin
  if (style === 1) a.soft(x - 0.115, y - 0.13, x + 0.115, y + 0.2, 0.09, sh(hair, 0.85));
  a.rect(x - 0.045, y - 0.07, x + 0.045, y + 0.04, sh(skin, 0.78));
  a.oval(x, y + 0.115, 0.082, 0.118, skin); a.shape(x + 0.02, y, x + 0.085, y + 0.235, sh(skin, 0.86), (px, py) => ((px - x) / 0.082) ** 2 + ((py - y - 0.115) / 0.118) ** 2 <= 1 && px > x + 0.034);
  a.shape(x - 0.1, y + 0.1, x + 0.1, y + 0.26, (px) => (px > x + 0.03 ? sh(hair, 0.8) : hair), (px, py) => ((px - x) / 0.094) ** 2 + ((py - y - 0.14) / 0.112) ** 2 <= 1 && (py > y + 0.165 || Math.abs(px - x) > 0.07));
  if (style === 2) a.oval(x, y + 0.27, 0.05, 0.045, hair);
  if (style === 3) { a.rect(x - 0.095, y + 0.185, x + 0.095, y + 0.205, sh(0x2f4a66, 0.7)); a.shape(x - 0.095, y + 0.19, x + 0.095, y + 0.27, 0x2f4a66, (px, py) => ((px - x) / 0.093) ** 2 + ((py - y - 0.19) / 0.07) ** 2 <= 1); }
}
function figure(a, v, { apron = 0, bag = false } = {}) {
  const x = a.w / 2, skin = SKIN[(v * 5 + apron) % 6], hair = HAIR[(v * 7 + 2 * apron) % 6], top = [0xb9604a, 0x3f5f7a, 0xd8cdb4, 0x55704e, 0x7a5a86, 0xc99a3f][v % 6], legs = [0x2c3442, 0x4a4540, 0x20242c, 0x5d6b7c, 0x3b3a36, 0x6a5a48][(v * 5 + 1) % 6];
  for (const s of [-1, 1]) { a.bar(x + s * 0.075, 0.84, x + s * 0.095, 0.1, 0.165, s > 0 ? sh(legs, 0.8) : legs, 0.115); a.soft(x + s * 0.1 - 0.065, 0, x + s * 0.1 + 0.075, 0.09, 0.035, v % 2 ? 0x2a2522 : 0xd6d0c4); }
  const arm = v % 3;
  for (const s of [-1, 1]) { // arms: hanging, one hand up, or both before the body
    const c = s > 0 ? sh(top, 0.76) : sh(top, 0.94), ex = x + s * 0.265, ey = 1.12;
    a.bar(x + s * 0.19, 1.4, ex, ey, 0.115, c, 0.09);
    const up = arm === 2 || (arm === 1 && s > 0), hx = up ? x + s * 0.12 : x + s * 0.27, hy = up ? 1.2 : 0.86;
    if (!up) { a.bar(ex, ey, hx, hy, 0.088, c, 0.07); a.oval(hx, hy - 0.04, 0.042, 0.055, skin); }
  }
  a.poly([[x - 0.225, 1.42], [x - 0.1, 1.5], [x + 0.1, 1.5], [x + 0.225, 1.42], [x + 0.185, 1.1], [x + 0.18, 0.8], [x - 0.18, 0.8], [x - 0.185, 1.1]], (px) => (px > x + 0.07 ? sh(top, 0.8) : top));
  if (apron) { const c = [0x33383a, 0x7a2f2a, 0x2f4a3c, 0xe2dccb][v % 4]; a.poly([[x - 0.1, 1.36], [x + 0.1, 1.36], [x + 0.19, 1.05], [x + 0.2, 0.6], [x - 0.2, 0.6], [x - 0.19, 1.05]], (px) => (px > x + 0.08 ? sh(c, 0.8) : c)); a.rect(x - 0.19, 1.03, x + 0.19, 1.055, sh(c, 0.6)); a.bar(x - 0.09, 1.36, x - 0.06, 1.48, 0.025, c); a.bar(x + 0.09, 1.36, x + 0.06, 1.48, 0.025, sh(c, 0.8)); }
  for (const s of [-1, 1]) if (arm === 2 || (arm === 1 && s > 0)) { a.bar(x + s * 0.265, 1.12, x + s * 0.09, 1.2, 0.085, s > 0 ? sh(top, 0.72) : sh(top, 0.9), 0.07); a.oval(x + s * 0.06, 1.21, 0.045, 0.045, skin); }
  if (arm === 2 && !apron) { a.rect(x - 0.045, 1.17, x + 0.045, 1.3, 0x23252a); }                                    // reading something in the hand
  if (arm === 1 && apron) { cup(a, x + 0.03, 1.22, 0.09, WHITE); }
  if (bag) { a.bar(x - 0.16, 1.44, x + 0.17, 0.98, 0.03, 0x3a2a1e); a.soft(x + 0.1, 0.74, x + 0.33, 1.0, 0.03, [0x8a5a34, 0x2f3a4e, 0x7a2f33][v % 3]); }
  head(a, x, 1.54, skin, hair, v % 4);
}
function sitting(a, v) {
  const x = a.w / 2, skin = SKIN[(v * 5 + 1) % 6], hair = HAIR[(v * 3 + 1) % 6], top = [0x4f7480, 0xc07a4a, 0x6b4a6d, 0x8f9a86][v % 4], legs = [0x2c3442, 0x5d5348, 0x23262c, 0x56657a][v % 4], seat = [0x7a5535, 0x33363a][v % 2];
  a.rect(x - 0.23, 0.44, x + 0.23, 0.92, sh(seat, 0.8)); a.rect(x - 0.19, 0.5, x + 0.19, 0.88, seat);
  for (const s of [-1, 1]) a.rect(x + s * 0.21 - 0.018, 0, x + s * 0.21 + 0.018, 0.46, sh(seat, 0.6));
  a.poly([[x - 0.215, 0.95], [x - 0.1, 1.03], [x + 0.1, 1.03], [x + 0.215, 0.95], [x + 0.185, 0.46], [x - 0.185, 0.46]], (px) => (px > x + 0.07 ? sh(top, 0.8) : top));
  for (const s of [-1, 1]) { a.bar(x + s * 0.1, 0.5, x + s * 0.12, 0.44, 0.17, s > 0 ? sh(legs, 0.85) : legs); a.bar(x + s * 0.12, 0.42, x + s * 0.12, 0.1, 0.135, s > 0 ? sh(legs, 0.66) : sh(legs, 0.8), 0.1); a.soft(x + s * 0.12 - 0.06, 0, x + s * 0.12 + 0.06, 0.09, 0.03, 0x2a2522); a.bar(x + s * 0.2, 0.93, x + s * 0.25, 0.7, 0.1, s > 0 ? sh(top, 0.75) : sh(top, 0.92), 0.085); a.bar(x + s * 0.25, 0.7, x + s * 0.08, 0.66, 0.08, s > 0 ? sh(top, 0.7) : sh(top, 0.88), 0.065); a.oval(x + s * 0.05, 0.665, 0.042, 0.04, skin); }
  if (v % 2) a.poly([[x - 0.15, 0.62], [x + 0.15, 0.62], [x + 0.13, 0.82], [x - 0.13, 0.82]], v === 1 ? 0xe4dfd2 : 0x3a3f46);
  head(a, x, 1.07, skin, hair, v % 4);
}

// ---- the things ---------------------------------------------------------------------------------------------
const chairFront = (a, x, c, metal = IRON) => { a.soft(x - 0.2, 0.5, x + 0.2, 0.9, 0.05, c); a.soft(x - 0.15, 0.56, x + 0.15, 0.84, 0.04, sh(c, 0.8)); a.soft(x - 0.21, 0.43, x + 0.21, 0.49, 0.02, sh(c, 1.1)); for (const s of [-1, 1]) a.bar(x + s * 0.17, 0.43, x + s * 0.2, 0.01, 0.03, metal); };
const chairSide = (a, x, s, c, metal = IRON) => { a.bar(x - s * 0.19, 0.46, x - s * 0.25, 0.9, 0.045, c); a.bar(x - s * 0.2, 0.46, x + s * 0.19, 0.46, 0.05, sh(c, 1.1)); a.bar(x - s * 0.18, 0.44, x - s * 0.23, 0.01, 0.03, metal); a.bar(x + s * 0.16, 0.44, x + s * 0.2, 0.01, 0.03, metal); };
const PAINT = {
  goods(a, v) { shelves(a, [0.12, 0.5, 0.86, 1.22, 1.56, 1.9, 2.07], (y, h) => row(a, 0, a.w, y, h, v ? [0xb8443a, 0xe0d8c4, 0xd9b544, 0x8a5a3a, 0xc46a3a, 0x5f8f4c, 0x3f5f96] : BRIGHT), { back: v ? 0x7c6a54 : 0x6b6a66, board: v ? 0xb89468 : 0xd8d5cc, post: v ? 0x8a6640 : 0xc2bfb6 }); },
  fridge(a) {
    a.rect(0, 0, a.w, a.h, 0xbfc4c6); a.rect(0, 1.96, a.w, 2.1, 0x8a9296); a.rect(0, 0, a.w, 0.16, 0x50565a);
    for (let i = 0; i < 3; i++) { const x = i * 0.8; a.rect(x + 0.04, 0.2, x + 0.76, 1.93, 0x2a3034); a.rect(x + 0.07, 0.23, x + 0.73, 1.9, 0xdfe9ec); for (let k = 0; k < 5; k++) { const y = 0.25 + k * 0.335; row(a, x + 0.08, x + 0.73, y + 0.02, 0.27, [0xb8443a, 0x5f8f4c, 0x3f7fa8, 0xd9b544, 0xf0ece0, 0xd9772e, 0x7fb0c4, 0x4a3a30], { jar: 0.75, gap: 0.006 }); a.rect(x + 0.07, y, x + 0.73, y + 0.02, 0x9aa4a8); } a.rect(x + 0.69, 0.75, x + 0.715, 1.4, 0x6c7478); a.poly([[x + 0.12, 0.23], [x + 0.2, 0.23], [x + 0.46, 1.9], [x + 0.38, 1.9]], (px, py) => mix([200, 214, 218], [223, 233, 236], 0.5)); for (let k = 0; k < 5; k++) row(a, x + 0.09, x + 0.68, 0.27 + k * 0.335, 0.25, [0xb8443a, 0x5f8f4c, 0x3f7fa8, 0xd9b544, 0xf0ece0, 0xd9772e, 0x7fb0c4, 0x4a3a30], { jar: 0.75, gap: 0.006 }); }
  },
  books(a, v) { const c = v ? 0x5d4230 : 0xa88256; shelves(a, [0.1, 0.44, 0.77, 1.1, 1.43, 1.76, 2.07], (y, h) => books(a, 0.04, a.w, y, h), { back: sh(c, 0.42), board: c, foot: sh(c, 0.7) }); for (const x of [0, 0.8, 1.6]) { a.rect(x, 0, x + 0.04, a.h, c); a.rect(x + 0.034, 0, x + 0.04, a.h, sh(c, 0.6)); } },
  packets(a) { shelves(a, [0.3, 0.62, 0.94, 1.24, 1.54, 1.82, 2.07], (y, h, i) => row(a, 0, a.w, y, h, [0xf0eee6, 0xdfe8ea, 0x7fb0b4, 0xe9e2d2, 0x5f92b0, 0xd8a0a4, 0x8fb58a, 0xf0eee6, 0xe0b45a], { jar: 0.4 }), { back: 0xc6cbca, board: 0xf0f0ea, foot: 0xdedfd8, y0: 0.3, shade: 0.84 }); for (let x = 0; x < a.w - 0.01; x += 0.6) { a.rect(x + 0.02, 0.03, x + 0.58, 0.27, 0xf0efe8); a.rect(x + 0.24, 0.21, x + 0.36, 0.225, 0x8a8f90); } },
  wear(a, v) {
    a.rect(0, 0, a.w, a.h, v ? 0xcfc6b4 : 0xb9b4a8); a.rect(0, 0, a.w, 0.1, v ? 0x8d7a5c : 0x5a5650);
    for (const [y, l] of v ? [[1.98, 0.78], [1.02, 0.84]] : [[1.62, 1.2]]) { a.rect(0, y - l - 0.02, a.w, y + 0.06, sh(v ? 0xcfc6b4 : 0xb9b4a8, 0.62)); rail(a, 0, a.w, y, l, { side: v ? 0.5 : 0.7 }); }
    if (!v) { a.rect(0, 1.76, a.w, 1.79, 0xa88256); a.rect(0, 1.73, a.w, 1.76, sh(0xa88256, 0.6)); folded(a, 0, a.w, 1.79, 0.26); a.rect(0, 0.3, a.w, 0.33, 0xa88256); folded(a, 0, a.w, 0.33, 0.1); }
  },
  shoes(a) { shelves(a, [0.12, 0.46, 0.8, 1.14, 1.48, 1.8, 2.07], (y) => { for (let x = 0.03; x < a.w - 0.2; x += 0.2) { if (a.r() < 0.1) continue; const c = pick(a.r, [0xe8e4da, 0x2a2c30, 0xa4524a, 0x3f5f7a, 0x9c6a3a, 0xc9b070, 0x6b7f6a]); a.poly([[x, y + 0.02], [x + 0.17, y + 0.02], [x + 0.17, y + 0.055], [x + 0.1, y + 0.08], [x + 0.065, y + 0.13], [x, y + 0.12]], c); a.rect(x, y, x + 0.172, y + 0.022, a.r() < 0.6 ? WHITE : 0x3a3028); a.bar(x + 0.07, y + 0.085, x + 0.12, y + 0.055, 0.012, sh(c, a.r() < 0.5 ? 1.35 : 0.6)); } }, { back: 0xd3cdc0, board: 0xf0ede4, foot: 0x8a8478, shade: 0.8 }); },
  homeware(a) {
    shelves(a, [0.12, 0.6, 1.08, 1.52, 1.9, 2.07], (y, h, i) => {
      for (let x = 0.05; x < a.w - 0.25;) {
        const k = a.r(), c = pick(a.r, [0xd8cdb8, 0xa4623f, 0x5f7a72, 0xc9a24a, 0x3f4f5f, 0xe8e2d4, 0x8d6a4a]);
        if (h < 0.1) break;
        if (k < 0.28) { const s = Math.min(h * 0.9, 0.36); a.oval(x + s * 0.3, y + s * 0.36, s * 0.3, s * 0.36, c); a.rect(x + s * 0.2, y + s * 0.6, x + s * 0.4, y + s, sh(c, 0.9)); a.oval(x + s * 0.44, y + s * 0.36, s * 0.13, s * 0.28, sh(c, 0.78)); x += s * 0.72; }
        else if (k < 0.5) { a.soft(x, y, x + 0.34, y + Math.min(h, 0.3), 0.06, c); a.soft(x + 0.05, y + 0.05, x + 0.29, y + Math.min(h, 0.3) - 0.05, 0.05, sh(c, 1.12)); x += 0.38; }
        else if (k < 0.72) { const n = 3 + Math.floor(a.r() * 4); for (let j = 0; j < n; j++) { a.oval(x + 0.13, y + 0.025 + j * 0.03, 0.13, 0.022, j % 2 ? c : sh(c, 0.85)); } x += 0.3; }
        else { a.soft(x, y, x + 0.3, y + Math.min(h, 0.24), 0.02, 0xb08a58); for (let j = 0; j < 4; j++) a.rect(x + 0.01, y + 0.03 + j * 0.05, x + 0.29, y + 0.042 + j * 0.05, 0x8a6840); x += 0.34; }
      }
    }, { back: 0xa7a08f, board: 0xb08a5c, foot: 0x7a5f40 });
  },
  workshop(a) { // a wall of tools, wheels and helmets
    a.rect(0, 0, a.w, a.h, 0x9aa09c); a.rect(0, 0, a.w, 0.95, 0x4e5a5c); a.rect(0, 0.92, a.w, 0.98, 0xb08a5c);
    for (let x = 0; x < a.w - 0.01; x += 0.6) { a.rect(x + 0.02, 0.06, x + 0.58, 0.88, 0x5d6b6d); for (const y of [0.3, 0.55]) a.rect(x + 0.02, y, x + 0.58, y + 0.012, 0x3f4a4c); a.rect(x + 0.22, 0.74, x + 0.38, 0.76, STEEL); }
    for (const x of [0.4, 1.24]) { a.ring(x, 1.56, 0.36, 0.035, 0x23252a); a.ring(x, 1.56, 0.325, 0.02, 0xb4b8ba); for (let i = 0; i < 12; i++) a.bar(x, 1.56, x + 0.31 * Math.cos(i * 0.5236), 1.56 + 0.31 * Math.sin(i * 0.5236), 0.008, 0xc9cccc); a.oval(x, 1.56, 0.035, 0.035, 0x6c7274); }
    for (let i = 0; i < 6; i++) { const x = 1.76 + (i % 3) * 0.21, y = i < 3 ? 1.72 : 1.36, c = pick(a.r, [0xb8443a, 0x3f5f96, 0xe0d8c4, 0x2a2c30, 0xd9b544]); a.shape(x - 0.09, y, x + 0.09, y + 0.13, (px) => (Math.floor(px * 28) % 2 ? sh(c, 0.72) : c), (px, py) => ((px - x) / 0.09) ** 2 + ((py - y) / 0.13) ** 2 <= 1); }
    for (let i = 0; i < 7; i++) a.bar(1.7 + i * 0.095, 1.02, 1.7 + i * 0.095, 1.17 + 0.08 * a.r(), 0.018, pick(a.r, [0xb8443a, STEEL, 0xd9b544, 0x3a3d40]));
  },
  cafewall(a) {
    a.rect(0, 0, a.w, a.h, 0x6d4f38); a.rect(0, 0.95, a.w, 1.98, 0xd9d6cc);
    for (let y = 0.95; y < 1.98; y += 0.1) { a.rect(0, y, a.w, y + 0.008, 0xb3afa3); const s = Math.round(y * 10) % 2 ? 0.1 : 0; for (let x = s; x < a.w; x += 0.2) a.rect(x, y, x + 0.008, y + 0.1, 0xb3afa3); }
    a.rect(0, 0, a.w, 0.9, 0x3b4a48); a.rect(0, 0.88, a.w, 0.95, 0xb89468); for (let x = 0; x < a.w - 0.01; x += 0.6) { a.rect(x + 0.02, 0.1, x + 0.58, 0.84, 0x475957); a.bar(x + 0.24, 0.76, x + 0.36, 0.76, 0.016, 0xc9a24a); }
    for (const y of [1.36, 1.68]) { a.rect(0, y - 0.03, a.w, y, 0x9a7048); a.rect(0, y - 0.05, a.w, y - 0.03, 0x9b978a); }
    for (let x = 0.05; x < a.w - 0.12; x += 0.115) { const c = pick(a.r, [WHITE, 0xc7b79a, 0x3f5f6a, 0xb5623f]); cup(a, x, 1.36, 0.085, c); if (a.r() < 0.6) cup(a, x + 0.003, 1.42, 0.08, sh(c, 0.94)); }
    for (let x = 0.05; x < a.w - 0.2;) { if (a.r() < 0.5) { bottle(a, x, 1.68, 0.25, pick(a.r, [0x8a4a2a, 0xc9a24a, 0x3f5b3f, 0xd8cdb4])); x += 0.1; } else { a.soft(x, 1.68, x + 0.15, 1.87, 0.02, pick(a.r, [0x8a5a3a, 0x2f3a3c, 0xd8cdb4])); a.rect(x + 0.03, 1.73, x + 0.12, 1.8, WHITE); x += 0.18; } }
    a.soft(0.3, 0.95, 0.62, 1.28, 0.03, 0x3a3d40); a.rect(0.34, 1.0, 0.58, 1.1, 0x9aa0a2); a.soft(1.5, 0.95, 1.74, 1.24, 0.03, STEEL); bottle(a, 1.9, 0.95, 0.27, 0x8a4a2a); bottle(a, 2.0, 0.95, 0.25, 0x3f5b3f);
    for (let i = 0; i < 3; i++) menu(a, 0.03 + i * 0.8, 2.12, 0.77 + i * 0.8, 2.72, i === 1);
  },
  ovenwall(a) {
    a.rect(0, 0, a.w, a.h, 0x9a4a35); a.rect(0, 0, a.w, 2.0, 0xd6cfc0); for (let y = 0.9; y < 2.0; y += 0.15) a.rect(0, y, a.w, y + 0.008, 0xb7b0a0); for (let x = 0; x < a.w; x += 0.15) a.rect(x, 0.9, x + 0.008, 2.0, 0xb7b0a0);
    a.rect(0, 0, a.w, 0.86, 0x8d9294); a.rect(0, 0.84, a.w, 0.9, 0xc6cacb); for (const x of [0.6, 1.2, 1.8]) a.rect(x, 0.05, x + 0.01, 0.82, 0x6a7072);
    a.rect(0.1, 0.9, 1.15, 1.86, 0xa9aeb0); for (const y of [0.98, 1.44]) { a.rect(0.18, y, 0.92, y + 0.34, 0x2a2624); a.rect(0.22, y + 0.03, 0.88, y + 0.31, (px, py) => mix(0xe08a34, 0x6a2c16, Math.min(1, Math.abs(py - y - 0.1) * 5))); a.oval(0.55, y + 0.1, 0.2, 0.035, 0xe6b45a); for (let i = 0; i < 3; i++) a.oval(1.03, y + 0.06 + i * 0.1, 0.022, 0.022, 0x33363a); }
    a.rect(1.3, 1.5, 2.34, 1.53, 0x8d9294); for (let i = 0; i < 6; i++) a.bar(1.4 + i * 0.17, 1.5, 1.4 + i * 0.17, 1.28, 0.014, STEEL); for (let i = 0; i < 6; i++) a.oval(1.4 + i * 0.17, 1.24, 0.055, 0.05, i % 2 ? 0x55585a : 0xb87a48); for (let i = 0; i < 5; i++) { a.soft(1.34 + i * 0.2, 1.53, 1.5 + i * 0.2, 1.72, 0.015, pick(a.r, [0xd9d6cc, 0xb8443a, 0xc9a24a, STEEL])); }
    for (let i = 0; i < 4; i++) a.rect(1.42, 0.92 + i * 0.05, 1.86, 0.955 + i * 0.05, i % 2 ? 0xd8c39a : 0xc9b083);
    for (let i = 0; i < 3; i++) menu(a, 0.03 + i * 0.8, 2.12, 0.77 + i * 0.8, 2.74, i !== 1);
  },
  bottles(a) {
    a.rect(0, 0, a.w, a.h, 0x3a2a22); a.rect(0, 0, a.w, 0.95, 0x2c1f19); for (let x = 0; x < a.w - 0.01; x += 0.6) { a.rect(x + 0.03, 0.08, x + 0.57, 0.86, 0x4b352a); a.rect(x + 0.08, 0.13, x + 0.52, 0.81, 0x3d2b22); } a.rect(0, 0.92, a.w, 0.97, 0x8d6a45);
    a.rect(0.06, 1.0, 2.34, 2.35, 0x6f7f80); a.poly([[0.3, 1.0], [0.8, 1.0], [1.4, 2.35], [0.9, 2.35]], 0x81908f);
    for (const y of [1.0, 1.42, 1.84]) { a.rect(0.06, y - 0.03, 2.34, y, 0xb08a5c); for (let x = 0.1; x < 2.24; x += 0.095) if (a.r() > 0.07) bottle(a, x, y, 0.27 + 0.08 * a.r(), pick(a.r, [0x8a4a22, 0x3f5b3f, 0xc9943a, 0x2a3a44, 0xb8c4b8, 0x7a2f2a, 0xd8b060])); }
    a.rect(0, 2.35, a.w, 2.46, 0x8d6a45); for (let x = 0.1; x < a.w; x += 0.3) { a.poly([[x, 2.5], [x + 0.11, 2.5], [x + 0.08, 2.66], [x + 0.03, 2.66]], 0xc4d0d0); a.rect(x + 0.048, 2.66, x + 0.062, 2.78, 0xc4d0d0); a.rect(x + 0.01, 2.78, x + 0.1, 2.79, 0xc4d0d0); }
  },
  dining(a, v) {
    const low = v ? 0x3d5450 : 0x6b472f, high = v ? 0xcfc3a6 : 0xb98a5a; a.rect(0, 0, a.w, a.h, high); a.rect(0, 0, a.w, 1.05, low);
    for (let x = 0; x < a.w - 0.01; x += 0.4) { a.rect(x + 0.04, 0.16, x + 0.36, 0.92, sh(low, 1.16)); a.rect(x + 0.07, 0.19, x + 0.36, 0.89, sh(low, 0.86)); a.rect(x + 0.08, 0.2, x + 0.33, 0.88, low); } a.rect(0, 1.02, a.w, 1.08, sh(low, 1.3)); a.rect(0, 0, a.w, 0.12, sh(low, 0.7));
    framed(a, 0.18, 1.32, 0.98, 1.92, v ? 1 : 0); framed(a, 1.42, 1.28, 1.92, 1.98, v ? 3 : 2); 
    a.bar(2.16, 1.6, 2.16, 1.74, 0.02, 0xc9a24a); a.poly([[2.06, 1.72], [2.26, 1.72], [2.22, 1.92], [2.1, 1.92]], 0xf3d9a4);
  },
  slats(a) { a.rect(0, 0, a.w, a.h, 0x4a3322); for (let x = 0; x < a.w - 0.01; x += 0.08) { const f = 0.88 + 0.24 * a.r(); a.rect(x + 0.014, 0.1, x + 0.08, a.h, sh(0xa8794c, f)); a.rect(x + 0.066, 0.1, x + 0.08, a.h, sh(0xa8794c, f * 0.7)); } a.rect(0, 0, a.w, 0.1, 0x33302c); },
  mirrors(a) { a.rect(0, 0, a.w, a.h, 0xb9b8b2); a.rect(0, 0, a.w, 0.22, 0x55585a); for (const x of [0, 1.2]) { a.rect(x + 0.02, 0.26, x + 1.18, 2.2, 0x8f9a9c); a.poly([[x + 0.1, 0.26], [x + 0.4, 0.26], [x + 0.95, 2.2], [x + 0.65, 2.2]], 0xa6b0b0); a.poly([[x + 0.55, 0.26], [x + 0.62, 0.26], [x + 1.16, 2.1], [x + 1.16, 2.2], [x + 1.1, 2.2]], 0xa6b0b0); a.rect(x + 0.02, 0.26, x + 1.18, 0.62, (px, py) => mix(0x5f6668, 0x8f9a9c, (py - 0.26) / 0.36)); } a.bar(0, 1.02, a.w, 1.02, 0.045, WOOD); for (const x of [0.3, 1.5]) a.bar(x, 1.0, x, 0.9, 0.025, IRON); },
  stations(a) { a.rect(0, 0, a.w, a.h, 0xc9c1b2); a.rect(0, 0, a.w, 0.1, 0x7a7266); a.rect(0.3, 0.98, 1.3, 2.08, 0x2f2a28); a.rect(0.34, 1.02, 1.26, 2.04, 0x9fabad); a.poly([[0.42, 1.02], [0.66, 1.02], [1.12, 2.04], [0.88, 2.04]], 0xb7c1c1); for (let i = 0; i < 5; i++) { a.oval(0.32, 1.14 + i * 0.2, 0.035, 0.035, 0xfbf0d4); a.oval(1.28, 1.14 + i * 0.2, 0.035, 0.035, 0xfbf0d4); } a.rect(0.16, 0.8, 1.44, 0.86, 0x8d6a45); a.rect(0.2, 0.55, 0.62, 0.8, 0xe4dfd2); a.rect(0.36, 0.67, 0.46, 0.685, 0x8a8f90); for (let x = 0.68; x < 1.36; x += 0.1) a.r() < 0.8 && bottle(a, x, 0.86, 0.15 + 0.08 * a.r(), pick(a.r, [0xd8a0a4, 0xe9e2d2, 0x5f7a72, 0x33363a, 0xc9a24a])); a.bar(0.24, 0.9, 0.34, 1.0, 0.05, 0x33363a); },
  binders(a) { shelves(a, [0.7, 1.05, 1.4, 1.75, 2.07], (y, h) => { for (let x = 0.03; x < a.w - 0.06;) { if (a.r() < 0.14) { a.soft(x, y, x + 0.24, y + 0.2, 0.01, 0xb8a888); x += 0.27; continue; } const c = pick(a.r, [0x3f5f7a, 0x7a2f33, 0x33363a, 0x5f7a5f, 0xd8d2c6]); for (let i = 0, n = 2 + Math.floor(a.r() * 5); i < n && x < a.w - 0.06; i++, x += 0.062) { a.rect(x, y, x + 0.057, y + h * 0.92, sh(c, 0.92 + 0.14 * a.r())); a.rect(x + 0.012, y + h * 0.5, x + 0.045, y + h * 0.76, 0xe8e4da); } x += a.r() < 0.3 ? 0.12 : 0.01; } }, { back: 0x8f8c84, board: 0xd8d5cc, foot: 0xc9c6bd, y0: 0.7 }); for (let x = 0; x < a.w - 0.01; x += 0.8) for (const y of [0.05, 0.37]) { a.rect(x + 0.02, y, x + 0.78, y + 0.3, 0xb3b1a8); a.rect(x + 0.33, y + 0.22, x + 0.47, y + 0.24, 0x5a5d5e); } },
  counter(a, v) {
    const top = [0xe2ddd0, 0x4a3728, 0xc9b48f, 0xf0eee6][v]; const body = [0xa8794c, 0x33403f, 0xd8d2c4, 0x7d8a8c][v]; a.rect(0, 0, a.w, a.h, body);
    if (v === 0) for (let x = 0; x < a.w - 0.01; x += 0.12) { a.rect(x, 0.1, x + 0.01, 0.98, sh(body, 0.55)); a.rect(x + 0.01, 0.1, x + 0.12, 0.98, sh(body, 0.94 + 0.12 * a.r())); }
    if (v === 1) for (let x = 0; x < a.w - 0.01; x += 0.8) { a.rect(x + 0.05, 0.18, x + 0.75, 0.9, sh(body, 1.35)); a.rect(x + 0.08, 0.21, x + 0.72, 0.87, body); }
    if (v === 2) for (let y = 0.1; y < 0.95; y += 0.1) for (let x = Math.round(y * 10) % 2 ? -0.1 : 0; x < a.w; x += 0.2) a.rect(Math.max(0, x + 0.006), y + 0.006, Math.min(a.w, x + 0.2), y + 0.1, sh(0x7fa39a, 0.88 + 0.2 * a.r()));
    if (v === 3) for (let x = 0; x < a.w - 0.01; x += 1.2) a.rect(x, 0.1, x + 0.012, 0.98, sh(body, 0.6));
    a.rect(0, 0, a.w, 0.1, 0x2c2a28); a.rect(0, 0.985, a.w, a.h, top); a.rect(0, 0.96, a.w, 0.985, sh(top, 0.55));
  },
  settle(a) { const c = 0x7a3a32; a.rect(0, 0, a.w, a.h, 0x4a3122); for (let x = 0; x < a.w - 0.01; x += 0.4) { a.soft(x + 0.008, 0.5, x + 0.392, 1.04, 0.05, (px, py) => sh(c, 0.82 + 0.35 * (py - 0.5))); a.oval(x + 0.2, 0.8, 0.016, 0.016, sh(c, 0.5)); } a.rect(0, 0.36, a.w, 0.5, sh(c, 1.2)); a.rect(0, 0.33, a.w, 0.37, sh(c, 0.6)); a.rect(0, 0, a.w, 0.1, 0x2a1c14); },
  gondola(a, v) { shelves(a, [0.12, 0.44, 0.76, 1.06, 1.37], (y, h) => row(a, 0.03, a.w - 0.02, y, h, v ? [0xf0eee6, 0x7fb0b4, 0x5f92b0, 0xd8a0a4, 0x8fb58a, 0xe0b45a] : BRIGHT), { back: v ? 0xb8bcba : 0x6b6a66, board: 0xe0ddd2, foot: 0x50504c }); a.rect(0, 0, 0.03, a.h, 0xc9c6bd); a.rect(a.w - 0.03, 0, a.w, a.h, 0xa9a69d); },
  teller(a) { a.rect(0, 0, a.w, a.h, 0x8d6a48); a.rect(0, 0, a.w, 1.05, 0x5f4a38); for (const x of [0.06, 0.95]) { a.rect(x, 0.14, x + 0.79, 0.94, 0x6f5743); } a.rect(0, 1.02, a.w, 1.1, 0xd9d2c2); a.rect(0.05, 1.12, 1.75, 2.1, 0xb9c6c6); a.poly([[0.2, 1.12], [0.42, 1.12], [0.95, 2.1], [0.73, 2.1]], 0xcdd6d5); a.rect(0.05, 2.1, 1.75, 2.3, 0x3f5560); a.rect(0.88, 1.1, 0.92, 2.1, 0x9aa0a2); a.rect(0.62, 1.1, 0.86, 1.38, 0x2a2e33); a.rect(1.28, 1.1, 1.52, 1.36, 0x2a2e33); a.rect(0.3, 1.1, 0.5, 1.16, 0x6a7072); },
  lifts(a) { a.rect(0, 0, a.w, a.h, 0xb7ad9b); for (const y of [0.85, 1.7]) a.rect(0, y, a.w, y + 0.008, 0x968c7a); a.rect(1.6, 0, 1.608, a.h, 0x968c7a); a.rect(0, 0, a.w, 0.1, 0x5a5448); for (const x of [0.35, 1.85]) { a.rect(x - 0.08, 0, x + 1.18, 2.24, 0x6c6a66); a.rect(x, 0, x + 1.1, 2.14, 0xa9adae); a.rect(x + 0.545, 0, x + 0.555, 2.14, 0x4e5254); a.rect(x, 0, x + 0.1, 2.14, 0x979b9d); a.poly([[x + 0.15, 0], [x + 0.28, 0], [x + 0.5, 2.14], [x + 0.37, 2.14]], 0xb8bcbd); a.poly([[x + 0.7, 0], [x + 0.83, 0], [x + 1.05, 2.14], [x + 0.92, 2.14]], 0xb8bcbd); a.soft(x + 0.42, 2.28, x + 0.68, 2.38, 0.02, 0x2a2624); a.oval(x + 0.5, 2.33, 0.02, 0.02, 0xe08a34); } a.soft(1.63, 1.02, 1.73, 1.32, 0.015, 0xc6cacb); a.oval(1.68, 1.22, 0.024, 0.024, 0xf0d9a0); a.oval(1.68, 1.12, 0.024, 0.024, 0x8a8f90); },
  mail(a) { a.rect(0, 0, a.w, a.h, 0x5a5f62); for (let y = 0; y < 8; y++) for (let x = 0; x < 9; x++) { const X = 0.03 + x * 0.172, Y = 0.03 + y * 0.181; a.rect(X, Y, X + 0.164, Y + 0.172, sh(0xb0a68c, 0.94 + 0.1 * a.r())); a.rect(X + 0.02, Y + 0.12, X + 0.144, Y + 0.135, 0x4a4438); a.oval(X + 0.13, Y + 0.06, 0.011, 0.011, 0x4a4438); a.rect(X, Y, X + 0.164, Y + 0.008, 0x7f775f); } },
  art(a, v) { framed(a, 0, 0, a.w, a.h, v, v % 2 ? 0x23252a : 0x8a6a45); },
  board(a, v) { a.rect(0, 0, a.w, a.h, v ? 0x8a6a45 : 0xc6cacb); a.rect(0.03, 0.03, a.w - 0.03, a.h - 0.03, v ? 0xb8946a : 0xf0f0ec); if (v) for (let i = 0; i < 13; i++) { const x = 0.08 + (i % 5) * 0.37 + 0.05 * a.r(), y = 0.08 + Math.floor(i / 5) * 0.36 + 0.04 * a.r(); a.rect(x, y, x + 0.2 + 0.08 * a.r(), y + 0.24 + 0.06 * a.r(), pick(a.r, [0xf0eee6, 0xe0c46a, 0x9fc0c4, 0xd8a0a4, 0xf0eee6])); } else { for (let i = 0; i < 4; i++) a.soft(0.16 + i * 0.44, 0.62, 0.46 + i * 0.44, 0.86, 0.02, [0x9fc0c4, 0xe0b45a, 0x9fc0c4, 0xd8a0a4][i]); for (let i = 0; i < 3; i++) a.bar(0.47 + i * 0.44, 0.74, 0.59 + i * 0.44, 0.74, 0.014, 0x3f5f96); a.bar(0.2, 0.2, 0.7, 0.42, 0.016, 0xb8443a); a.bar(0.7, 0.42, 1.2, 0.3, 0.016, 0xb8443a); a.bar(0.18, 0.18, 1.3, 0.18, 0.012, 0x33363a); } },
  door(a, v) { a.rect(0, 0, a.w, a.h, v ? 0xcfc8b8 : 0x4a4038); a.rect(0.07, 0, a.w - 0.07, a.h - 0.07, v ? 0x7a5535 : 0x9aa5a6); if (v) { for (const [y0, y1] of [[0.18, 0.95], [1.1, 1.92]]) { a.rect(0.2, y0, 0.8, y1, 0x64452b); a.rect(0.22, y0 + 0.02, 0.78, y1 - 0.02, 0x7f5a39); } } else { a.rect(0.14, 0.24, 0.86, 1.98, 0x56676a); a.poly([[0.2, 0.24], [0.4, 0.24], [0.8, 1.98], [0.6, 1.98]], 0x6f8184); } a.bar(0.8, 1.0, 0.88, 1.0, 0.03, STEEL); },
  produce(a) { for (let k = 0; k < 3; k++) { const y = 0.12 + k * 0.3; a.rect(0.02, y - 0.02, a.w - 0.02, y + 0.13, k % 2 ? 0x9a7048 : 0xa87c52); for (let i = 0; i < 4; i++) { const x0 = 0.05 + i * 0.385, c = [0xb8322a, 0xd98a2a, 0x6f9a3c, 0xd9c04a, 0x4f7a34, 0x8a3a5a, 0xc9582e, 0xc9b070, 0x7faf4a, 0xb8443a, 0xe0a83a, 0x5f8f4c][(k * 4 + i * 5) % 12]; a.rect(x0 - 0.015, y - 0.02, x0, y + 0.15, 0x6a4a2e); for (let r = 0; r < 3; r++) for (let q = 0; q < 6; q++) a.oval(x0 + 0.03 + q * 0.062 + (r % 2) * 0.02, y + 0.12 + r * 0.035, 0.036, 0.034, sh(c, 0.84 + 0.28 * a.r())); } a.rect(0.02, y - 0.02, a.w - 0.02, y + 0.09, k % 2 ? 0x9a7048 : 0xa87c52); a.rect(0.02, y - 0.03, a.w - 0.02, y - 0.02, 0x5a3f28); } for (const x of [0.06, a.w - 0.12]) a.rect(x, 0, x + 0.06, 0.12, 0x5a3f28); },
  till(a, v) { if (v) { a.soft(0.05, 0.16, 0.45, 0.48, 0.02, 0x2a2e33); a.rect(0.08, 0.2, 0.42, 0.45, 0x6fa0b0); a.rect(0.1, 0.34, 0.24, 0.43, 0xe0d8c4); a.rect(0.27, 0.23, 0.4, 0.43, 0x4f7f90); a.rect(0.21, 0.04, 0.29, 0.18, 0x3a3e43); a.soft(0.12, 0, 0.38, 0.05, 0.02, 0x3a3e43); } else { a.poly([[0.03, 0], [0.5, 0], [0.5, 0.16], [0.44, 0.24], [0.09, 0.24], [0.03, 0.16]], 0x4a4e52); a.rect(0.05, 0.03, 0.48, 0.12, 0x6a7074); a.soft(0.12, 0.26, 0.42, 0.46, 0.02, 0x2a2e33); a.rect(0.15, 0.29, 0.39, 0.43, 0x7fb0a4); a.rect(0.25, 0.22, 0.29, 0.28, 0x3a3e43); } },
  machine(a) { a.soft(0.02, 0.05, 0.93, 0.44, 0.04, 0xa9aeb0); a.rect(0.05, 0.3, 0.9, 0.42, 0xc6cacb); a.rect(0.05, 0.08, 0.9, 0.12, 0x55585a); a.rect(0.05, 0.12, 0.9, 0.27, 0x5f6466); for (const x of [0.22, 0.48, 0.74]) { a.soft(x - 0.05, 0.22, x + 0.05, 0.29, 0.01, 0x33363a); a.bar(x, 0.22, x + 0.07, 0.19, 0.025, 0x4a2f20); cup(a, x - 0.03, 0.12, 0.06, WHITE); a.oval(x, 0.36, 0.022, 0.022, 0xb8443a); } for (let x = 0.08; x < 0.86; x += 0.09) cup(a, x, 0.45, 0.075, pick(a.r, [WHITE, WHITE, 0xc7b79a])); for (let x = 0.1; x < 0.84; x += 0.09) if (a.r() < 0.7) cup(a, x, 0.515, 0.07, 0xdad5c8); for (const x of [0.08, 0.83]) a.rect(x, 0, x + 0.05, 0.06, 0x33363a); },
  cakes(a) { a.rect(0, 0, a.w, a.h, 0xc3cdcc); a.rect(0, 0, a.w, 0.04, 0x55585a); a.rect(0, 0.4, a.w, 0.42, 0x8a9092); for (const y of [0.05, 0.23]) { a.rect(0.02, y - 0.012, a.w - 0.02, y, 0x9aa4a6); for (let x = 0.05; x < a.w - 0.12;) { const k = a.r(), c = pick(a.r, [0xb5763a, 0x6a3f26, 0xd9a55a, 0xd8a0a4, 0xe8dcc4]); if (k < 0.45) { for (let i = 0; i < 3 && x < a.w - 0.1; i++, x += 0.085) { a.soft(x, y, x + 0.075, y + 0.05, 0.02, sh(c, 0.8)); a.oval(x + 0.037, y + 0.058, 0.04, 0.034, c); } } else if (k < 0.75) { a.rect(x, y, x + 0.19, y + 0.1, c); a.rect(x, y + 0.06, x + 0.19, y + 0.075, 0xf0e6d2); a.rect(x, y + 0.1, x + 0.19, y + 0.115, sh(c, 0.7)); x += 0.21; } else { a.oval(x + 0.09, y + 0.03, 0.09, 0.034, 0xc98a44); a.oval(x + 0.07, y + 0.07, 0.08, 0.03, 0xd9a55a); x += 0.19; } x += 0.03; } } a.poly([[0.2, 0.04], [0.26, 0.04], [0.42, 0.4], [0.36, 0.4]], 0xdce4e2); },
  pots(a, v) { for (let x = 0.04; x < a.w - 0.2; x += 0.23) { const c = v ? pick(a.r, [0xb8323c, 0xe0b03a, 0xc4688a, 0xf0ece0, 0x6a4a8a, 0xd9772e]) : 0x4f7a3f, h = 0.18 + 0.05 * a.r(); a.poly([[x, h], [x + 0.2, h], [x + 0.17, 0], [x + 0.03, 0]], v ? 0x7f8a8c : 0xa85a38); a.rect(x + 0.14, 0.01, x + 0.175, h, v ? 0x5f6a6c : 0x86452a); for (let i = 0; i < 9; i++) { const tx = x + 0.1 + (a.r() - 0.5) * 0.26, ty = h + 0.12 + 0.26 * a.r(); leaf(a, x + 0.1, h - 0.01, tx, ty, 0.03, sh(0x4f7a3f, 0.7 + 0.5 * a.r())); } if (v) for (let i = 0; i < 9; i++) a.oval(x + 0.1 + (a.r() - 0.5) * 0.22, h + 0.16 + 0.24 * a.r(), 0.036, 0.034, sh(c, 0.82 + 0.3 * a.r())); } },
  set(a, v) { const c = v ? 0x3f5f5a : 0x9a6a40; chairSide(a, 0.3, 1, c); chairSide(a, a.w - 0.3, -1, sh(c, 0.85)); a.rect(0.45, 0.72, 1.25, 0.76, v ? 0xe2ddd0 : 0x7a5535); a.rect(0.45, 0.705, 1.25, 0.72, v ? 0xa9a496 : 0x553a24); a.bar(0.85, 0.7, 0.85, 0.05, 0.06, IRON); a.bar(0.62, 0.025, 1.08, 0.025, 0.045, IRON); }, // (what stands on it is on its top: a cup here would be cut off by that)
  chairs(a, v) { const c = v ? 0x3f4f52 : 0x7a5535; for (const x of [0.45, 1.25]) chairFront(a, x, c, v ? IRON : 0x4a3322); },
  stool(a, v) { const x = 0.21, c = v ? 0x9a4a35 : 0x8a5f3a; a.soft(0.03, 0.7, 0.39, 0.77, 0.03, c); a.rect(0.05, 0.68, 0.37, 0.71, sh(c, 0.6)); for (const s of [-1, 1]) a.bar(x + s * 0.11, 0.69, x + s * 0.17, 0.01, 0.026, IRON); a.bar(x - 0.14, 0.24, x + 0.14, 0.24, 0.02, IRON); },
  sofa(a, v) { const c = [0x5f7378, 0xa8683f, 0x7d8265][v]; for (const x of [0.12, 1.74]) a.rect(x, 0, x + 0.04, 0.12, DARKWOOD); a.soft(0.1, 0.12, 1.8, 0.8, 0.08, sh(c, 0.86)); for (const x of [0.22, 0.97]) { a.soft(x, 0.4, x + 0.72, 0.78, 0.07, c); a.soft(x, 0.32, x + 0.72, 0.47, 0.05, sh(c, 1.14)); } a.rect(0.2, 0.12, 1.7, 0.33, sh(c, 0.78)); for (const x of [0, 1.64]) { a.soft(x, 0.1, x + 0.26, 0.6, 0.09, sh(c, x ? 0.8 : 1.05)); } a.soft(0.3, 0.45, 0.62, 0.74, 0.06, [0xc9a24a, 0xd8cdb4, 0xb5623f][v]); a.soft(1.32, 0.45, 1.62, 0.73, 0.06, [0xd8cdb4, 0x3f5f6a, 0xe0d8c4][v]); },
  armchair(a, v) { const c = v ? 0xb5763a : 0x3f5f6a; for (const x of [0.12, 0.69]) a.bar(x, 0.16, x, 0.02, 0.035, DARKWOOD); a.soft(0.08, 0.14, 0.77, 0.82, 0.12, sh(c, 0.88)); a.soft(0.18, 0.34, 0.67, 0.76, 0.09, c); a.soft(0.17, 0.28, 0.68, 0.42, 0.05, sh(c, 1.16)); a.soft(0, 0.12, 0.2, 0.56, 0.08, sh(c, 1.04)); a.soft(0.65, 0.12, 0.85, 0.56, 0.08, sh(c, 0.76)); },
  plant(a, v) {
    const x = 0.5, pot = [0xd8d2c4, 0x4a4e50, 0xa85a38][v]; const g = [0x4a7a42, 0x3f6d3f, 0x5f8a4c][v];
    if (v === 0) { a.bar(x, 0.4, x + 0.02, 1.0, 0.03, 0x6a4f34); for (let i = 0; i < 26; i++) { const t = (i % 13) / 13, y0 = 0.6 + 0.75 * a.r(), an = (i / 26) * 6.283, L = 0.24 + 0.16 * a.r(); leaf(a, x, y0, x + Math.cos(an) * L * 1.05, y0 + 0.16 + Math.sin(an) * L * 0.6, 0.085, sh(g, 0.7 + 0.5 * a.r())); } }
    else if (v === 1) for (let i = 0; i < 17; i++) { const s = (i - 8) / 8; leaf(a, x + s * 0.08, 0.38, x + s * 0.4 + 0.05 * (a.r() - 0.5), 1.72 - Math.abs(s) * 0.55 - 0.2 * a.r(), 0.05, sh(g, 0.7 + 0.55 * a.r())); }
    else { for (const s of [-1, 1, 0]) a.bar(x, 0.4, x + s * 0.12, 1.15, 0.022, 0x6a4f34); for (let i = 0; i < 60; i++) { const an = a.r() * 6.283, q = Math.sqrt(a.r()); a.oval(x + Math.cos(an) * q * 0.4, 1.28 + Math.sin(an) * q * 0.42, 0.062, 0.05, sh(g, 0.66 + 0.6 * a.r())); } }
    a.poly([[x - 0.2, 0.42], [x + 0.2, 0.42], [x + 0.15, 0], [x - 0.15, 0]], pot); a.poly([[x + 0.07, 0.42], [x + 0.2, 0.42], [x + 0.15, 0], [x + 0.05, 0]], sh(pot, 0.74)); a.rect(x - 0.21, 0.38, x + 0.21, 0.43, sh(pot, 1.1));
  },
  rail(a, v) { for (const x of [0.06, 1.54]) { a.bar(x, 0.05, x, 1.5, 0.028, 0x8d9092); a.bar(x - 0.05, 0.025, x + 0.05, 0.025, 0.04, 0x55585a); } a.bar(0.06, 0.14, 1.54, 0.14, 0.022, 0x8d9092); rail(a, 0.1, 1.5, 1.48, 0.95 + 0.08 * v, { side: [0.75, 0.55, 0.9][v] }); a.rect(0.05, 1.468, 1.55, 1.5, 0xa9adae); },
  mannequin(a, v) {
    const x = 0.36, skin = 0xd8d2c6, top = [0x7a2f33, 0x2f3a4e, 0xc9943a, 0x4d5b43][v], low = [0x2a2c33, 0xc9bfa8, 0x3f5f7a, 0x33302c][v]; a.oval(x, 0.02, 0.2, 0.02, 0x8d9092); a.bar(x, 0.02, x, 0.5, 0.02, 0x8d9092);
    if (v % 2) a.poly([[x - 0.13, 1.0], [x + 0.13, 1.0], [x + 0.25, 0.5], [x - 0.25, 0.5]], (px) => (Math.sin(px * 60) > 0.2 ? low : sh(low, 0.82))); for (const s of [-1, 1]) { a.bar(x + s * 0.07, v % 2 ? 0.52 : 0.9, x + s * 0.075, 0.07, v % 2 ? 0.08 : 0.15, v % 2 ? skin : s > 0 ? sh(low, 0.78) : low, 0.075); a.soft(x + s * 0.08 - 0.045, 0.03, x + s * 0.08 + 0.06, 0.09, 0.02, 0x2a2522); }
    for (const s of [-1, 1]) { a.bar(x + s * 0.17, 1.42, x + s * 0.24, 1.1, 0.1, s > 0 ? sh(top, 0.74) : sh(top, 0.95), 0.075); a.bar(x + s * 0.24, 1.1, x + s * (v < 2 ? 0.16 : 0.25), 0.86, 0.075, s > 0 ? sh(top, 0.7) : sh(top, 0.9), 0.055); a.oval(x + s * (v < 2 ? 0.15 : 0.25), 0.82, 0.03, 0.045, skin); }
    a.poly([[x - 0.2, 1.43], [x - 0.08, 1.5], [x + 0.08, 1.5], [x + 0.2, 1.43], [x + 0.14, 1.12], [x + 0.18, 0.86], [x - 0.18, 0.86], [x - 0.14, 1.12]], (px) => (px > x + 0.05 ? sh(top, 0.78) : top)); if (v === 0 || v === 3) { a.poly([[x - 0.05, 1.5], [x + 0.05, 1.5], [x, 1.2]], WHITE); a.rect(x - 0.006, 0.86, x + 0.006, 1.22, sh(top, 0.6)); } if (v === 2) a.rect(x - 0.16, 1.12, x + 0.15, 1.18, 0xe0d8c4);
    a.rect(x - 0.035, 1.48, x + 0.035, 1.58, sh(skin, 0.85)); a.oval(x, 1.69, 0.075, 0.115, (px) => (px > x + 0.02 ? sh(skin, 0.84) : skin));
  },
  piles(a, v) { const c = v ? 0xd8d2c4 : 0x9a7048; for (const x of [0.06, 1.38]) a.rect(x, 0, x + 0.06, 0.74, sh(c, 0.7)); a.rect(0.06, 0.2, 1.44, 0.24, sh(c, 0.85)); folded(a, 0.12, 1.4, 0.24, 0.26); a.rect(0.02, 0.72, 1.48, 0.78, c); a.rect(0.02, 0.7, 1.48, 0.72, sh(c, 0.6)); folded(a, 0.05, 1.46, 0.78, 0.19); },
  pendant(a, v) { const x = 0.25; a.rect(x - 0.006, 0.3, x + 0.006, a.h, 0x1c1c1e); if (v === 0) { a.poly([[x - 0.2, 0.08], [x + 0.2, 0.08], [x + 0.06, 0.32], [x - 0.06, 0.32]], (px) => (px > x + 0.04 ? 0x1f2224 : 0x34383a)); a.oval(x, 0.08, 0.2, 0.03, 0xffe9bd); a.oval(x, 0.06, 0.055, 0.05, 0xfff6e0); } else if (v === 1) { a.oval(x, 0.17, 0.16, 0.16, 0xffe6b4); a.oval(x - 0.03, 0.18, 0.1, 0.1, 0xfff4d8); a.rect(x - 0.03, 0.31, x + 0.03, 0.36, 0xb08a48); } else { a.shape(x - 0.22, 0.05, x + 0.22, 0.3, (px, py) => (Math.floor(py * 60) % 3 ? 0xe0b878 : 0xb08a50), (px, py) => ((px - x) / 0.22) ** 2 + ((py - 0.05) / 0.25) ** 2 <= 1); a.oval(x, 0.055, 0.21, 0.03, 0xffeac0); } },
  lamp(a) { a.oval(0.25, 0.025, 0.14, 0.025, 0x3a3432); a.bar(0.25, 0.03, 0.25, 1.24, 0.02, 0x3a3432); a.poly([[0.03, 1.2], [0.47, 1.2], [0.37, 1.56], [0.13, 1.56]], (px, py) => mix(0xffedc4, 0xe8c48a, Math.min(1, Math.abs(px - 0.25) * 4))); },
  person(a, v) { figure(a, v, { bag: v % 3 === 0 }); },
  keeper(a, v) { figure(a, v, { apron: 1 }); },
  seated(a, v) { sitting(a, v); },
  treadmill(a) { a.poly([[0.1, 0.16], [0.85, 0.16], [0.95, 0.02], [0, 0.02]], 0x33363a); a.poly([[0.18, 0.15], [0.77, 0.15], [0.84, 0.05], [0.11, 0.05]], 0x1c1d20); for (const x of [0.1, 0.8]) { a.rect(x, 0.12, x + 0.05, 1.12, 0x8d9294); a.bar(x + 0.025, 1.08, x + 0.025, 0.92, 0.06, 0x2a2c30); } a.rect(0.1, 1.05, 0.85, 1.12, 0x4a4e52); a.soft(0.2, 1.1, 0.75, 1.48, 0.04, 0x2f3236); a.rect(0.26, 1.2, 0.69, 1.43, 0x5f9aa8); a.rect(0.3, 1.24, 0.46, 1.34, 0xd9c04a); a.bar(0.5, 1.26, 0.65, 1.38, 0.014, 0xe8f0f0); },
  weights(a) { for (const x of [0.04, 1.7]) a.poly([[x, 0], [x + 0.06, 0], [x + 0.06, 1.12], [x, 1.12]], 0x33363a); for (const y of [0.22, 0.62, 1.0]) { a.rect(0.04, y - 0.05, 1.76, y, 0x55585c); for (let x = 0.12; x < 1.62; x += 0.25) { const s = 0.075 - 0.02 * (y - 0.22); for (const q of [0, 0.15]) { a.soft(x + q, y, x + q + 0.07, y + s * 1.9, 0.02, 0x202226); a.rect(x + q + 0.052, y + 0.015, x + q + 0.066, y + s * 1.8, 0x3a3d42); } a.rect(x + 0.06, y + s * 0.75, x + 0.16, y + s * 1.1, STEEL); } } },
  runner(a, v) { // seen from the back, on the belt
    PAINT.treadmill(a); const x = 0.475, skin = SKIN[v ? 2 : 0], top = v ? 0x3f7f8a : 0xc4583c, y = 0.18; a.bar(x - 0.07, y + 0.82, x - 0.1, y + 0.45, 0.16, 0x23262c, 0.12); a.bar(x - 0.1, y + 0.45, x - 0.08, y + 0.02, 0.11, skin, 0.08); a.bar(x + 0.07, y + 0.82, x + 0.1, y + 0.5, 0.16, 0x1b1e23, 0.12); a.bar(x + 0.1, y + 0.5, x + 0.07, y + 0.24, 0.12, sh(skin, 0.82), 0.09); a.soft(x - 0.13, y - 0.02, x - 0.02, y + 0.06, 0.025, 0xe8e4da); a.soft(x + 0.01, y + 0.17, x + 0.13, y + 0.27, 0.03, 0xe8e4da);
    a.poly([[x - 0.21, y + 1.38], [x - 0.08, y + 1.45], [x + 0.08, y + 1.45], [x + 0.21, y + 1.38], [x + 0.16, y + 0.78], [x - 0.16, y + 0.78]], (px) => (px > x + 0.05 ? sh(top, 0.8) : top)); for (const s of [-1, 1]) { a.bar(x + s * 0.2, y + 1.35, x + s * 0.27, y + 1.06, 0.095, s > 0 ? sh(top, 0.78) : top, 0.08); a.bar(x + s * 0.27, y + 1.06, x + s * 0.2, y + 1.2, 0.07, skin); } head(a, x, y + 1.49, skin, HAIR[v ? 2 : 1], 2); a.oval(x, y + 1.61, 0.084, 0.11, HAIR[v ? 2 : 1]);
  },
  salon(a, v) { const c = v ? 0x7a2f33 : 0x2a2c30, x = 0.4; a.oval(x, 0.035, 0.24, 0.035, STEEL); a.bar(x, 0.05, x, 0.42, 0.07, 0x9aa0a2); a.rect(x - 0.2, 0.2, x + 0.2, 0.235, STEEL); a.soft(x - 0.25, 0.42, x + 0.25, 0.56, 0.05, sh(c, 1.35)); a.soft(x - 0.22, 0.55, x + 0.22, 0.98, 0.07, sh(c, 1.15)); a.soft(x - 0.17, 0.6, x + 0.17, 0.93, 0.05, c); a.soft(x - 0.12, 0.99, x + 0.12, 1.13, 0.04, sh(c, 1.25)); for (const s of [-1, 1]) { a.soft(x + s * 0.3 - 0.045, 0.68, x + s * 0.3 + 0.045, 0.74, 0.02, sh(c, 1.4)); a.bar(x + s * 0.3, 0.68, x + s * 0.28, 0.48, 0.025, STEEL); } },
  bike(a, v) { const c = [0xb8443a, 0x3f6d78, 0x2f3236][v]; for (const x of [0.36, 1.39]) { a.ring(x, 0.36, 0.35, 0.035, 0x1f2124); a.ring(x, 0.36, 0.317, 0.014, 0xa9adae); for (let i = 0; i < 14; i++) a.bar(x, 0.36, x + 0.31 * Math.cos(i * 0.4488), 0.36 + 0.31 * Math.sin(i * 0.4488), 0.006, 0xb4b8ba); a.oval(x, 0.36, 0.03, 0.03, 0x55585a); } const L = (p, q, w = 0.036, k = c) => a.bar(...p, ...q, w, k), B = [0.8, 0.33], S = [0.68, 0.82], H = [1.24, 0.84], R = [0.36, 0.36], F = [1.39, 0.36]; L(B, S); L(S, H); L(B, [1.26, 0.74]); L(R, B, 0.022); L(R, S, 0.022); L(H, F, 0.03, sh(c, 0.75)); L(S, [0.65, 0.94], 0.026, STEEL); a.soft(0.52, 0.93, 0.8, 0.98, 0.025, 0x23252a); L(H, [1.22, 0.96], 0.028, STEEL); L([1.2, 0.97], [1.36, 1.0], 0.03, 0x23252a); a.ring(0.8, 0.33, 0.09, 0.02, 0x6a7072); L([0.8, 0.33], [0.9, 0.2], 0.022, STEEL); },
  desk(a, v) { a.rect(0.02, 0.7, 1.58, 0.75, v ? 0xe2ddd0 : 0xa87c52); a.rect(0.02, 0.68, 1.58, 0.7, sh(v ? 0xe2ddd0 : 0xa87c52, 0.6)); for (const x of [0.06, 1.5]) a.rect(x, 0, x + 0.045, 0.7, 0x6a6e70); a.rect(0.12, 0.3, 1.48, 0.66, v ? 0xb9b6ac : 0x86623f); if (v) { a.soft(0.3, 0.86, 0.78, 1.18, 0.015, 0x23262a); a.rect(0.32, 0.88, 0.76, 1.16, 0x7fa6b4); a.rect(0.35, 1.02, 0.54, 1.13, 0xe8e4da); a.rect(0.57, 0.91, 0.73, 1.13, 0x5f8494); a.rect(0.5, 0.75, 0.58, 0.88, 0x3a3e43); a.soft(0.88, 0.86, 1.36, 1.18, 0.015, 0x23262a); a.rect(0.9, 0.88, 1.34, 1.16, 0x8fb0a4); a.rect(1.08, 0.75, 1.16, 0.88, 0x3a3e43); } else { a.soft(0.54, 0.86, 1.06, 1.2, 0.015, 0x2f3338); a.rect(0.76, 0.75, 0.84, 0.9, 0x3a3e43); a.rect(0.15, 0.75, 0.42, 0.84, 0xe8e4da); a.rect(0.16, 0.84, 0.4, 0.88, 0x7a2f33); cup(a, 1.2, 0.75, 0.09, 0xb5623f); a.bar(1.38, 0.76, 1.42, 1.1, 0.018, 0x33363a); a.bar(1.42, 1.1, 1.24, 1.16, 0.018, 0x33363a); a.poly([[1.14, 1.08], [1.3, 1.08], [1.27, 1.2], [1.2, 1.2]], 0x33363a); } },
  parcel(a, v) { if (v) { a.poly([[0.04, 0.6], [0.66, 0.6], [0.58, 0.02], [0.12, 0.02]], 0xb08a58); for (let y = 0.08; y < 0.56; y += 0.08) a.rect(0.1, y, 0.6, y + 0.014, 0x86663e); for (let i = 0; i < 6; i++) a.oval(0.14 + i * 0.085, 0.62 + 0.03 * a.r(), 0.055, 0.05, pick(a.r, [0xd9a55a, 0xb5763a, 0xe0c08a])); } else { a.rect(0.02, 0, 0.68, 0.42, 0xb08a5c); a.rect(0.5, 0, 0.68, 0.42, 0x92704a); a.rect(0.02, 0.18, 0.68, 0.23, 0xcdb48a); a.rect(0.1, 0.42, 0.56, 0.72, 0xbd9668); a.rect(0.44, 0.42, 0.56, 0.72, 0x9a7850); a.rect(0.1, 0.55, 0.56, 0.59, 0xd6bf96); } },
  /** From behind (even versions) or from the front, in an open parking level. */
  car(a, v) {
    const c = [0xb9bcbf, 0x35507a, 0x8e2f2a, 0x4a4f56][v], back = v % 2 === 0, m = 0.93;
    a.soft(0.12, 0, 0.36, 0.5, 0.04, 0x1c1d20); a.soft(1.5, 0, 1.74, 0.5, 0.04, 0x1c1d20); a.rect(0.2, 0.18, 1.66, 0.4, 0x222428);
    a.poly([[0.28, 0.86], [1.58, 0.86], [1.38, 1.4], [0.48, 1.4]], c); a.soft(0.46, 1.36, 1.4, 1.46, 0.04, sh(c, 1.1));
    a.poly([[0.36, 0.9], [1.5, 0.9], [1.33, 1.34], [0.53, 1.34]], 0x2a3138); a.poly([[0.5, 0.94], [0.74, 0.94], [0.88, 1.3], [0.66, 1.3]], 0x4b5862);
    a.soft(0.04, 0.26, 1.82, 0.94, 0.12, c); a.rect(0.08, 0.76, 1.78, 0.79, sh(c, 1.18)); a.soft(0.04, 0.22, 1.82, 0.42, 0.06, sh(c, 0.62));
    for (const s of [-1, 1]) { const x = m + s * 0.68; a.soft(x - 0.18, 0.56, x + 0.18, 0.72, 0.04, back ? 0xb3312a : 0xe9e6da); if (back) a.rect(x - 0.05, 0.6, x + 0.05, 0.65, 0xe8c9a8); a.soft(m + s * 0.93 - 0.06, 0.92, m + s * 0.93 + 0.06, 1.02, 0.03, sh(c, 0.8)); }
    if (back) a.soft(m - 0.2, 0.48, m + 0.2, 0.6, 0.015, 0xe9e6de); else { a.soft(m - 0.42, 0.46, m + 0.42, 0.64, 0.04, 0x25282c); for (const y of [0.51, 0.57]) a.rect(m - 0.38, y, m + 0.38, y + 0.015, 0x5b6066); a.soft(m - 0.18, 0.28, m + 0.18, 0.39, 0.015, 0xe9e6de); }
  },
  column(a) { a.rect(0, 0, 0.6, 2.4, 0xb7b3a7); a.rect(0.44, 0, 0.6, 2.4, 0x98958b); a.rect(0, 0, 0.6, 0.98, 0xe0b230); a.rect(0.44, 0, 0.6, 0.98, 0xb98f24); a.rect(0, 0.42, 0.6, 0.58, 0x2a2a2c); },
  tabletop(a, v) { a.oval(0.4, 0.4, 0.395, 0.395, v ? 0xe2ddd0 : 0x9a6a40); a.oval(0.4, 0.4, 0.37, 0.37, v ? 0xece8dc : 0xa87850); a.oval(0.26, 0.5, 0.075, 0.075, WHITE); a.oval(0.26, 0.5, 0.042, 0.042, 0x5a3520); a.oval(0.55, 0.3, 0.12, 0.12, v ? 0xcfc8b8 : WHITE); a.oval(0.55, 0.3, 0.07, 0.06, 0xb5763a); },
  tablelong(a) { a.soft(0, 0, 1.6, 0.8, 0.04, 0xd9d2c2); a.soft(0.02, 0.02, 1.58, 0.78, 0.04, 0xe8e3d6); for (const [x, y] of [[0.4, 0.2], [1.2, 0.2], [0.4, 0.6], [1.2, 0.6]]) { a.oval(x, y, 0.13, 0.13, 0xc6c1b4); a.oval(x, y, 0.115, 0.115, 0xf6f3ea); a.rect(x - 0.19, y - 0.09, x - 0.175, y + 0.09, 0x9aa0a2); a.rect(x + 0.175, y - 0.09, x + 0.19, y + 0.09, 0x9aa0a2); a.oval(x + 0.17, y + 0.14 * (y < 0.4 ? 1 : -1), 0.035, 0.035, 0xb9c6c6); } a.oval(0.8, 0.4, 0.06, 0.06, 0x4f7a3f); a.oval(0.8, 0.4, 0.03, 0.03, 0xe0b03a); },
  rug(a, v) { const c = v ? 0x3f5560 : 0x8a3f34; a.rect(0, 0, a.w, a.h, c); a.rect(0.08, 0.08, a.w - 0.08, a.h - 0.08, 0xd2c19a); a.rect(0.13, 0.13, a.w - 0.13, a.h - 0.13, sh(c, 1.15)); for (let i = 0; i < 5; i++) { const x = 0.4 + i * 0.4; a.poly([[x - 0.16, 0.8], [x, 1.15], [x + 0.16, 0.8], [x, 0.45]], 0xd2c19a); a.poly([[x - 0.1, 0.8], [x, 1.02], [x + 0.1, 0.8], [x, 0.58]], v ? 0xb5763a : 0x2f4250); } },
};

// ---- the sheet, and a PNG of it ----------------------------------------------------------------------------------
function paintSheet() {
  const { w: W, h: H, pad } = SHEET;
  if (PLACES.used > H) throw new Error(`rooms sheet: ${PLACES.used} rows needed, ${H} there`);
  const px = new Uint8Array(W * H * 4);
  for (const [name, width, height, n] of THINGS) {
    for (let v = 0; v < n; v++) {
      const a = new Art(name, v, width, height);
      PAINT[name](a, v);
      const { w, h, px: art } = bleed(a.finish()), p = PLACES[name], x0 = p.u + v * p.step, y0 = p.v;
      // into the sheet, its rim repeated so that nothing of the neighbour shows
      for (let y = -pad; y < h + pad; y++) for (let x = -pad; x < w + pad; x++) {
        const s = (Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4, o = ((y0 + y) * W + x0 + x) * 4;
        for (let k = 0; k < 4; k++) px[o + k] = art[s + k];
      }
    }
  }
  return px;
}
/** Give clear pixels the colour of the paint nearest to them. */
function bleed(a) {
  const { w, h, px } = a;
  let todo = [];
  const has = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (px[i * 4 + 3]) { has[i] = 1; todo.push(i); }
  while (todo.length) {
    const next = [];
    for (const i of todo) {
      const x = i % w, y = (i - x) / w;
      for (const [q, r] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        const j = r * w + q;
        if (q < 0 || r < 0 || q >= w || r >= h || has[j]) continue;
        has[j] = 1; next.push(j);
        for (let k = 0; k < 3; k++) px[j * 4 + k] = px[i * 4 + k];
      }
    }
    todo = next;
  }
  return a;
}
function png(px, w, h) {
  const table = Int32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = (b) => { let c = -1; for (const v of b) c = table[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const part = (name, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(name, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
  // every row by the filter that leaves the smallest numbers
  const raw = Buffer.alloc((w * 4 + 1) * h), n = w * 4;
  for (let y = 0; y < h; y++) {
    let best = Infinity, line = null, kind = 0;
    for (const f of [0, 1, 2, 4]) {
      const out = Buffer.alloc(n); let sum = 0;
      for (let i = 0; i < n; i++) {
        const v = px[y * n + i], l = i >= 4 ? px[y * n + i - 4] : 0, u = y ? px[(y - 1) * n + i] : 0, c = i >= 4 && y ? px[(y - 1) * n + i - 4] : 0;
        let g = 0;
        if (f === 1) g = l; else if (f === 2) g = u; else if (f === 4) { const p = l + u - c, a = Math.abs(p - l), b = Math.abs(p - u), d = Math.abs(p - c); g = a <= b && a <= d ? l : b <= d ? u : c; }
        out[i] = v - g; sum += out[i] < 128 ? out[i] : 256 - out[i];
      }
      if (sum < best) { best = sum; line = out; kind = f; }
    }
    raw[y * (n + 1)] = kind; line.copy(raw, y * (n + 1) + 1);
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', zlib.deflateSync(raw, { level: 9 })), part('IEND', Buffer.alloc(0))]);
}

const file = png(paintSheet(), SHEET.w, SHEET.h);
fs.writeFileSync(OUT, file);
console.log(`rooms.png: ${THINGS.length} things, ${THINGS.reduce((s, t) => s + t[3], 0)} pictures, ${PLACES.used} of ${SHEET.h} rows, ${(file.length / 1024).toFixed(0)} kB`);

// The printed sheet of the trolleys and their stops: advertisements, the line's diagram, destination signs, minutes and
// car numbers, painted by our own code at the start like src/street-prints.js (which has no room left for them).
//
// Every advertisement is invented: a trade everybody knows and a plain or joking name. No real business, no transport
// agency, no university, no politics, religion or tragedy (tools/test_trolley_look.mjs reads every word). The letters are the
// strokes of src/print-letters.js, so every machine paints the same.
//
//   SHEET            { w, h } pixels
//   KINGS, QUEENS    fields [x, y, w, h]: panels on the flanks, 144 x 30 and 88 x 30 inches
//   WRAPS            fields: a whole side of a car, from the skirt to the gutter, front of the picture on the reader's left
//   SHORTS           fields: the short boards beside them, 51 x 28 inches
//   POSTERS, MAP     fields: the cases at the stops, and the diagram of the line
//   DEST, MINUTES, NUMBERS   { x, y, w, h, n, dx, dy }: rows of small ones
//   uvOf(field)      [u0, v0, u1, v1], v up
//   trolleySheet()   the texture, made once; null where there is no document
// (No commas: print-letters.js cuts them off at the line.)
//   paintSheet(g)    paints everything; said(): every word that was painted
import * as THREE from 'three';
import { atOnce, eachOf } from './baked.js';
import { PAD, textWidth, write } from './print-letters.js';
import { sparing } from './memory.js';

export const SHEET = { w: 2048, h: 1810 };
const row = (x, y, w, h, n, dx, dy = h + 2 * PAD) => Array.from({ length: n }, (_, i) => [x + PAD + (i % dx) * (w + 2 * PAD), y + PAD + Math.floor(i / dx) * dy, w, h]);
export const WRAPS = row(0, 0, 2036, 242, 2, 1);
export const KINGS = row(0, 508, 1012, 210, 4, 2);
export const POSTERS = row(0, 952, 300, 435, 4, 4);
export const MAP = [1254, 958, 300, 340];
export const QUEENS = [...row(1566, 952, 470, 160, 2, 1), [6, 1405, 470, 160]];
export const DEST = { x: 494, y: 1405, w: 368, h: 60, n: 2, dx: 380, dy: 0 };
export const SHORTS = row(0, 1600, 360, 196, 3, 3);
export const MINUTES = { x: 494, y: 1483, w: 116, h: 44, n: 11, dx: 128, dy: 0 };
export const NUMBERS = { x: 494, y: 1545, w: 84, h: 34, n: 16, dx: 96, dy: 0 };
export const WHO = { x: 1266, y: 1405, w: 368, h: 44, n: 2, dx: 380, dy: 0 }; // where to, on the arrivals screens
export const uvOf = ([x, y, w, h]) => [x / SHEET.w, 1 - (y + h) / SHEET.h, (x + w) / SHEET.w, 1 - y / SHEET.h];
export const cell = (r, i) => [r.x + r.dx * i, r.y + r.dy * i, r.w, r.h];

const WORDS = new Set();
export const said = () => [...WORDS];
/** Writes, never wider than `max`: it gets narrower first, then smaller. */
function say(g, text, x, y, h, color, { max = Infinity, ...o } = {}) {
  WORDS.add(text);
  let wide = o.wide ?? 1; const slim = wide * 0.8;
  while (wide > slim && textWidth(text, h, wide) > max) wide -= 0.04;
  const w = textWidth(text, h, wide); if (w > max) h *= max / w;
  write(g, text, x, y, h, color, { ...o, wide });
}

// ---- shapes, y down
const INK = '#20242c', WHITE = '#f7f5ef', SKIN = ['#e6b893', '#8a5638', '#c78d62'];
const fill = (g, c) => { g.fillStyle = c; g.fill(); };
const box = (g, c, x, y, w, h, r = 0) => { g.beginPath(); if (r) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); fill(g, c); };
const disc = (g, c, x, y, r, ry = r, turn = 0) => { g.beginPath(); g.ellipse(x, y, r, ry, turn, 0, Math.PI * 2); fill(g, c); };
const poly = (g, c, ...p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); fill(g, c); };
const limb = (g, c, w, ...p) => { g.beginPath(); g.moveTo(...p[0]); if (p.length === 3) g.quadraticCurveTo(...p[1], ...p[2]); else for (const q of p.slice(1)) g.lineTo(...q); g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
const bubble = (g, c, x, y, w, h, tail = 1) => { box(g, c, x, y, w, h, h * 0.35); poly(g, c, [x + w * 0.5 - 14 * tail, y + h - 4], [x + w * 0.5 + 16 * tail, y + h - 4], [x + w * 0.5 - 22 * tail, y + h + h * 0.3]); };
/** Somebody from the chest up; x, y the chin, s the head's height. */
function person(g, x, y, s, { skin = SKIN[0], hair = '#33231c', shirt = '#3b6ea5', long = false, coat = null } = {}) {
  if (long) { g.beginPath(); g.ellipse(x, y - s * 0.42, s * 0.52, s * 0.8, 0, 0, Math.PI * 2); fill(g, hair); }
  g.beginPath(); g.moveTo(x - s * 1.05, y + s * 1.8); g.quadraticCurveTo(x - s * 1.05, y + s * 0.3, x - s * 0.3, y + s * 0.22); g.lineTo(x + s * 0.3, y + s * 0.22); g.quadraticCurveTo(x + s * 1.05, y + s * 0.3, x + s * 1.05, y + s * 1.8); g.closePath(); fill(g, coat ?? shirt);
  if (coat) poly(g, shirt, [x - s * 0.24, y + s * 0.22], [x + s * 0.24, y + s * 0.22], [x, y + s * 1.2]);
  limb(g, skin, s * 0.36, [x, y - s * 0.1], [x, y + s * 0.26]);
  disc(g, skin, x, y - s * 0.48, s * 0.4, s * 0.52);
  g.beginPath(); g.ellipse(x, y - s * 0.6, s * 0.43, s * 0.5, 0, Math.PI, Math.PI * 2); g.quadraticCurveTo(x + s * 0.1, y - s * 0.86, x - s * 0.43, y - s * 0.6); g.closePath(); fill(g, hair);
  for (const k of [-1, 1]) disc(g, INK, x + k * s * 0.15, y - s * 0.46, s * 0.045);
  g.beginPath(); g.arc(x, y - s * 0.3, s * 0.17, 0.1, Math.PI - 0.1); g.closePath(); fill(g, '#ffffff');
}
const fish = (g, c, x, y, s, k = 1, eye = WHITE) => { disc(g, c, x, y, s, s * 0.55); poly(g, c, [x - k * s * 0.8, y], [x - k * s * 1.6, y - s * 0.55], [x - k * s * 1.6, y + s * 0.55]); disc(g, eye, x + k * s * 0.5, y - s * 0.12, s * 0.13); disc(g, INK, x + k * s * 0.53, y - s * 0.12, s * 0.07); };

// ---- whole cars: 22.3 x 2.6 m, 91 px to the metre; the windows lie between y 47 and 149, and the first
// and last metre is the cab's, which stays in the line's colours
const WRAP = [
  function aquarium(g, W, H) {
    const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#1fa3c4'); s.addColorStop(1, '#0a3560'); g.fillStyle = s; g.fillRect(-9, -9, W + 18, H + 18);
    for (let i = 0; i < 9; i++) poly(g, 'rgba(190,240,250,0.13)', [90 + i * 250, -9], [150 + i * 250, -9], [60 + i * 250, H + 9], [-60 + i * 250, H + 9]);
    for (let i = 0; i < 34; i++) { const x = (i * 193) % W; limb(g, i % 2 ? '#1c7d5e' : '#e2705a', 9, [x, H + 8], [x + (i % 3 - 1) * 26, H - 26], [x + 8, H - 34 - (i * 17) % 34]); }
    // the whale
    g.beginPath(); g.moveTo(1010, 120); g.quadraticCurveTo(1080, 10, 1330, 22); g.quadraticCurveTo(1610, 34, 1760, 118); g.quadraticCurveTo(1590, 214, 1330, 212); g.quadraticCurveTo(1070, 212, 1010, 120); fill(g, '#26406e');
    g.beginPath(); g.moveTo(1016, 134); g.quadraticCurveTo(1090, 214, 1330, 212); g.quadraticCurveTo(1470, 210, 1560, 186); g.quadraticCurveTo(1300, 180, 1016, 134); fill(g, '#cfe4ea');
    poly(g, '#26406e', [1730, 110], [1880, 26], [1842, 116], [1890, 206]); poly(g, '#1b3058', [1270, 176], [1400, 236], [1370, 168]);
    disc(g, WHITE, 1120, 112, 13); disc(g, INK, 1116, 114, 7); limb(g, '#cfe4ea', 4, [1030, 142], [1090, 164], [1150, 148]);
    for (const [x, y, r, c, k] of [[700, 40, 22, '#f6b23c', 1], [780, 196, 27, '#f0653f', 1], [860, 60, 17, '#f6b23c', 1], [930, 176, 20, '#ffd76a', 1], [1950, 70, 24, '#f0653f', -1], [1960, 186, 18, '#f6b23c', -1]]) fish(g, c, x, y, r, k);
    for (let i = 0; i < 22; i++) disc(g, 'rgba(255,255,255,0.5)', (i * 277) % W, 18 + (i * 71) % 190, 3 + (i % 4) * 2);
    say(g, 'COME AND BE STARED AT', 112, 108, 58, WHITE, { max: 560, weight: 0.18 });
    say(g, 'THE BIG WET AQUARIUM', 112, 186, 46, '#ffd76a', { max: 560, weight: 0.17 });
  },
  function phones(g, W, H) {
    g.fillStyle = '#5b2bb0'; g.fillRect(-9, -9, W + 18, H + 18);
    poly(g, '#f2652a', [1180, -9], [W + 9, -9], [W + 9, H + 9], [1060, H + 9]); poly(g, '#f9b52c', [1160, -9], [1184, -9], [1064, H + 9], [1040, H + 9]);
    bubble(g, WHITE, 112, 20, 360, 128); say(g, 'HELLO?', 292, 116, 66, '#5b2bb0', { align: 0.5, weight: 0.21 });
    bubble(g, '#f9b52c', 500, 44, 520, 128, -1); say(g, 'YES! HELLO!', 760, 136, 60, '#3a1780', { align: 0.5, weight: 0.21, max: 460 });
    person(g, 1290, 128, 92, { shirt: '#2a8f8a', skin: SKIN[1], hair: '#19120f', long: true }); limb(g, SKIN[1], 24, [1370, 262], [1408, 200], [1352, 110]); box(g, INK, 1336, 66, 20, 60, 5);
    person(g, 1846, 132, 88, { shirt: '#f3efe2', skin: SKIN[0], hair: '#7a4526' }); limb(g, SKIN[0], 22, [1766, 262], [1732, 200], [1788, 112]); box(g, INK, 1784, 68, 19, 58, 5);
    for (const [r, c] of [[52, WHITE], [36, WHITE], [20, WHITE]]) { g.beginPath(); g.arc(1570, 78, r, -2.5, -0.64); g.strokeStyle = c; g.lineWidth = 8; g.stroke(); } disc(g, WHITE, 1570, 74, 8);
    say(g, 'YAPPER MOBILE', 1570, 150, 46, WHITE, { align: 0.5, max: 310, weight: 0.2 });
    say(g, 'UNLIMITED SMALL TALK', 1570, 206, 28, '#ffe9b0', { align: 0.5, max: 310 });
    say(g, 'TWO LINES. NO SILENCE.', 112, 226, 34, '#ffd76a', { max: 760 });
  },
];
// ---- 144 x 30 inches
const KING = [
  function hospital(g, W, H) {
    back(g, '#eef6f8', W, H); poly(g, '#1677a3', [650, -9], [W + 9, -9], [W + 9, H + 9], [590, H + 9]);
    person(g, 760, 92, 74, { coat: '#ffffff', shirt: '#8fd0c8', skin: SKIN[2], hair: '#2a1b16', long: true }); limb(g, INK, 5, [728, 112], [752, 172], [784, 112]); disc(g, '#b9c4ca', 753, 146, 8);
    person(g, 905, 104, 70, { shirt: '#f0b43c', skin: SKIN[0], hair: '#b9b4ac' }); limb(g, WHITE, 15, [850, 172], [905, 196], [962, 172]);
    say(g, 'WE FIX PEOPLE.', 30, 82, 56, '#0f4d6e', { max: 560, weight: 0.2 }); say(g, 'YOU ARE PEOPLE.', 30, 140, 40, '#1677a3', { max: 560 });
    box(g, '#d8402f', 30, 164, 26, 26, 4); box(g, WHITE, 40, 168, 6, 18); box(g, WHITE, 34, 174, 18, 6); say(g, 'GOOD AS NEW HOSPITAL', 66, 189, 24, '#0f4d6e', { max: 520 });
  },
  function lawyers(g, W, H) {
    back(g, '#14213d', W, H); box(g, '#f4b41a', -9, 160, W + 18, 60);
    person(g, 130, 88, 76, { coat: '#3b3f4a', shirt: WHITE, skin: SKIN[0], hair: '#8d8a86' }); poly(g, '#b3202c', [124, 108], [136, 108], [140, 158], [130, 168], [120, 158]);
    person(g, 882, 88, 76, { coat: '#5a2430', shirt: WHITE, skin: SKIN[1], hair: '#17110f', long: true });
    box(g, '#f4b41a', -9, 160, W + 18, 60);
    say(g, 'BUMPED? BRUISED?', W / 2, 74, 56, WHITE, { align: 0.5, max: 560, weight: 0.21 }); say(g, 'MILDLY ANNOYED?', W / 2, 136, 46, '#f4b41a', { align: 0.5, max: 560, weight: 0.2 });
    say(g, 'LOUD AND LOUDER   LAWYERS', W / 2, 201, 32, '#14213d', { align: 0.5, max: 930, weight: 0.2 });
  },
  function bank(g, W, H) {
    back(g, '#0f6b4f', W, H); disc(g, '#15805f', 840, 120, 190); disc(g, '#1b9670', 840, 120, 140);
    disc(g, '#f4a6b5', 840, 118, 92, 64); for (const x of [780, 820, 868, 902]) box(g, '#e58da0', x, 158, 22, 34, 5); disc(g, '#f4a6b5', 920, 100, 40, 38); disc(g, '#e58da0', 954, 106, 15, 19); disc(g, INK, 951, 101, 3); disc(g, INK, 951, 111, 3); disc(g, INK, 924, 88, 5); poly(g, '#e58da0', [892, 72], [908, 44], [922, 68]); limb(g, '#e58da0', 6, [750, 110], [728, 92], [738, 122]); box(g, INK, 820, 56, 46, 7, 3);
    disc(g, '#f6cf4a', 842, 28, 22); disc(g, '#e2b52c', 842, 28, 15);
    say(g, 'MONEY LIKES COMPANY.', 34, 84, 54, WHITE, { max: 620, weight: 0.19 }); say(g, 'FREE CHECKING. WE CHECKED.', 34, 134, 30, '#c9f0dd', { max: 600 }); say(g, 'THE THIRD PIGGY BANK', 34, 188, 34, '#f6cf4a', { max: 600, weight: 0.2 });
  },
  function jobs(g, W, H) {
    back(g, '#f3ede0', W, H); box(g, '#e4572e', -9, -9, 400, H + 18); poly(g, '#e4572e', [385, -9], [450, -9], [390, H + 9], [385, H + 9]);
    say(g, 'JOB', 34, 98, 82, WHITE, { weight: 0.19, wide: 1.6 }); say(g, 'FAIR', 34, 192, 82, '#ffe08a', { weight: 0.19, wide: 1.6 });
    say(g, 'BRING A PEN.', 470, 74, 50, INK, { max: 420, weight: 0.2 }); say(g, 'WEAR SHOES.', 470, 132, 50, '#e4572e', { max: 420, weight: 0.2 }); say(g, 'SATURDAY 10 TO 4   200 TABLES', 470, 184, 26, INK, { max: 400 });
    box(g, '#7a4a2a', 890, 82, 108, 84, 10); limb(g, '#7a4a2a', 9, [922, 82], [924, 62], [964, 62], [966, 82]); box(g, '#5e3820', 890, 114, 108, 8); box(g, '#f6cf4a', 936, 108, 16, 20, 3);
  },
];
// ---- 88 x 30 inches
const QUEEN = [
  function languages(g, W, H) {
    back(g, '#ffd23f', W, H);
    for (const [t, x, y, w, c, k] of [['HOLA', 292, 8, 92, '#d7263d', 1], ['CIAO', 382, 46, 82, '#1b998b', -1], ['HEJ', 300, 86, 74, '#2e4eb8', 1]]) { bubble(g, c, x, y, w, 40, k * 0.5); say(g, t, x + w / 2, y + 30, 21, WHITE, { align: 0.5, max: w - 14, weight: 0.2 }); }
    say(g, 'SAY IT', 16, 48, 36, INK, { weight: 0.21 }); say(g, 'DIFFERENTLY', 16, 92, 36, '#d7263d', { max: 262, weight: 0.21 }); say(g, 'NEW TONGUE LANGUAGE SCHOOL', 16, 140, 20, INK, { max: 440, weight: 0.18 });
  },
  function soup(g, W, H) {
    back(g, '#c8322b', W, H); disc(g, '#e9594b', 372, 90, 100);
    g.beginPath(); g.ellipse(372, 84, 78, 60, 0, 0, Math.PI); g.closePath(); fill(g, WHITE); disc(g, '#f0a63a', 372, 84, 78, 16); for (const [x, y] of [[340, 82], [374, 88], [404, 80]]) disc(g, '#3f8f4a', x, y, 7, 4); for (const x of [346, 372, 398]) limb(g, '#ffe3d6', 5, [x, 58], [x - 12, 42], [x + 4, 24]);
    for (const x of [340, 404]) { disc(g, INK, x, 146, 13); disc(g, '#b9b9b9', x, 146, 5); }
    say(g, 'SOUP. AT YOUR', 16, 50, 33, WHITE, { max: 262, weight: 0.2 }); say(g, 'DOOR. SOON.', 16, 94, 33, '#ffe08a', { max: 262, weight: 0.2 }); say(g, 'WHEELY HOT DELIVERY', 16, 140, 19, WHITE, { max: 270 });
  },
  function college(g, W, H) { // evening classes
    back(g, '#24305e', W, H); disc(g, '#f7e8b0', 410, 40, 26); disc(g, '#24305e', 400, 34, 23); for (const [x, y] of [[300, 26], [340, 60], [360, 18], [446, 84]]) disc(g, WHITE, x, y, 2.5);
    box(g, '#f28f3b', 318, 104, 118, 16, 3); box(g, '#5fb49c', 328, 120, 104, 16, 3); box(g, '#e85d75', 310, 136, 126, 16, 3); limb(g, WHITE, 3, [330, 112], [420, 112]);
    say(g, 'LEARN TO WELD', 16, 50, 34, WHITE, { max: 280, weight: 0.2 }); say(g, 'AFTER DINNER', 16, 94, 34, '#f28f3b', { max: 280, weight: 0.2 }); say(g, 'OWL HOUR EVENING CLASSES', 16, 140, 19, '#cfd8f2', { max: 280 });
  },
];
// ---- 51 x 28 inches
const SHORT = [
  function garden(g, W, H) { // up on a roof, in summer
    const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#f6a04a'); s.addColorStop(1, '#f7c9b8'); g.fillStyle = s; g.fillRect(-9, -9, W + 18, H + 18); disc(g, '#fbe3a2', 306, 58, 30);
    for (const [x, w, h] of [[-9, 40, 52], [34, 26, 80], [64, 44, 44], [112, 22, 96], [138, 50, 60], [192, 30, 84], [226, 46, 50], [276, 28, 70], [308, 62, 46]]) box(g, '#8a7f9c', x, 158 - h, w, h + 50);
    person(g, 238, 118, 40, { shirt: '#e0527a', hair: '#3a2417', long: true }); person(g, 300, 122, 38, { shirt: '#fff3dc', skin: SKIN[1], hair: '#17110f' });
    for (let i = 0; i < 15; i++) { const x = 6 + i * 25, y = 182 - (i % 3) * 8; for (let k = 0; k < 5; k++) disc(g, ['#ef6fa6', '#f7f0ff', '#f59a2f'][i % 3], x + 8 * Math.cos(k * 1.257), y + 8 * Math.sin(k * 1.257), 6); disc(g, '#f6cf4a', x, y, 5); }
    say(g, 'SUMMER LIVES', 14, 44, 30, WHITE, { max: 240, weight: 0.21 }); say(g, 'UPSTAIRS.', 14, 82, 30, WHITE, { max: 200, weight: 0.21 }); say(g, 'TOP STEP ROOF GARDEN', 14, 110, 15, '#5a2b52', { max: 200, weight: 0.2 });
  },
  function pizza(g, W, H) {
    back(g, '#1e7f6d', W, H); disc(g, '#25957f', 278, 104, 104); poly(g, '#d99a45', [196, 44], [356, 60], [346, 80], [194, 64]); poly(g, '#f7d264', [198, 62], [344, 78], [250, 190]);
    for (const [x, y, r] of [[230, 82, 13], [282, 92, 14], [250, 124, 12], [318, 84, 8]]) disc(g, '#c8322b', x, y, r); limb(g, '#f7d264', 7, [226, 128], [224, 146]); limb(g, '#f7d264', 7, [290, 132], [292, 152]);
    say(g, 'A SLICE', 14, 56, 38, WHITE, { max: 176, weight: 0.21 }); say(g, 'IS A PLAN.', 14, 102, 32, '#f7d264', { max: 176, weight: 0.21 }); say(g, 'LOPSIDED PIZZA', 14, 146, 20, WHITE, { max: 200 }); say(g, 'OPEN LATE', 14, 176, 16, '#bfe6da', { max: 170 });
  },
  function bicycles(g, W, H) {
    back(g, '#f2e6c8', W, H); box(g, '#d5472f', -9, 150, W + 18, 60);
    for (const x of [218, 314]) { g.beginPath(); g.arc(x, 108, 34, 0, Math.PI * 2); g.strokeStyle = INK; g.lineWidth = 6; g.stroke(); disc(g, INK, x, 108, 5); }
    limb(g, '#1b6fa8', 7, [218, 108], [244, 62], [298, 60]); limb(g, '#1b6fa8', 7, [298, 60], [262, 108], [218, 108]); limb(g, '#1b6fa8', 7, [240, 56], [262, 108]); limb(g, '#1b6fa8', 7, [314, 108], [294, 44]); limb(g, INK, 7, [226, 54], [254, 54]); limb(g, INK, 6, [294, 44], [316, 38]);
    say(g, 'NO TRAFFIC', 14, 50, 26, INK, { max: 180, weight: 0.2 }); say(g, 'IN HERE. OR', 14, 86, 26, INK, { max: 180, weight: 0.2 }); say(g, 'TRY TWO', 14, 122, 26, '#d5472f', { max: 170, weight: 0.21 }); say(g, 'TRUSTY SPOKE BICYCLES', W / 2, 182, 21, WHITE, { align: 0.5, max: 330, weight: 0.2 });
  },
];
// ---- 47 x 68 inches
const POSTER = [
  function play(g, W, H) {
    back(g, '#1d1024', W, H); poly(g, 'rgba(255,226,150,0.35)', [130, -9], [170, -9], [262, 330], [38, 330]); disc(g, 'rgba(255,226,150,0.5)', 150, 330, 112, 22);
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) poly(g, i % 2 ? '#8e1526' : '#b81e33', [150 + k * (160 - i * 17), -9], [150 + k * (143 - i * 17), -9], [150 + k * (150 - i * 9), 345], [150 + k * (162 - i * 9), 345]);
    limb(g, INK, 22, [138, 250], [136, 322]); limb(g, INK, 22, [164, 250], [168, 322]); person(g, 150, 170, 52, { coat: '#26262e', shirt: WHITE, hair: '#19120f' }); poly(g, '#b81e33', [136, 182], [136, 196], [150, 189], [164, 196], [164, 182], [150, 189]); limb(g, '#26262e', 14, [196, 212], [226, 200], [222, 168]); disc(g, '#c9ced2', 222, 160, 36, 7); disc(g, '#8f979c', 222, 152, 22, 13);
    say(g, 'THE BUTLER', 150, 54, 32, WHITE, { align: 0.5, max: 250, weight: 0.2 }); say(g, 'DID WHAT?', 150, 98, 34, '#f6cf4a', { align: 0.5, max: 250, weight: 0.21 });
    box(g, '#f6cf4a', -9, 356, W + 18, 90); say(g, 'A LOUD PLAY IN TWO ACTS', 150, 388, 20, INK, { align: 0.5, max: 270 }); say(g, 'CREAKY FLOOR THEATER', 150, 420, 20, '#8e1526', { align: 0.5, max: 270, weight: 0.2 });
  },
  function museum(g, W, H) {
    back(g, '#e8dcc0', W, H); box(g, '#c4623a', -9, 300, W + 18, 146);
    const B = '#fbf8ee', bone = (w, ...p) => { limb(g, '#4a3a2c', w + 5, ...p); limb(g, B, w, ...p); };
    bone(9, [40, 236], [110, 150], [178, 158]); bone(10, [178, 158], [214, 150], [226, 92]); for (let i = 0; i < 6; i++) bone(5, [112 + i * 12, 158], [106 + i * 12, 190], [118 + i * 12, 208]);
    bone(10, [122, 168], [146, 224], [128, 292]); bone(10, [150, 172], [176, 226], [164, 292]); bone(8, [128, 292], [152, 294]); bone(8, [164, 292], [190, 294]); bone(5, [192, 162], [212, 182], [204, 198]);
    poly(g, '#4a3a2c', [198, 58], [262, 62], [286, 84], [282, 98], [214, 104], [196, 90]); poly(g, B, [202, 63], [260, 67], [280, 86], [278, 92], [216, 98], [201, 88]); disc(g, '#4a3a2c', 226, 76, 7); for (let i = 0; i < 6; i++) poly(g, B, [226 + i * 9, 98 - i], [233 + i * 9, 97 - i], [229 + i * 9, 108 - i]);
    say(g, 'STILL DEAD.', 20, 42, 28, '#4a3a2c', { max: 170, weight: 0.21 }); say(g, 'STILL GREAT.', 150, 344, 34, WHITE, { align: 0.5, max: 264, weight: 0.2 });
    say(g, 'MUSEUM OF VERY OLD THINGS', 150, 384, 20, '#ffe3b8', { align: 0.5, max: 270 }); say(g, 'CLOSED MONDAYS', 150, 414, 15, WHITE, { align: 0.5 });
  },
  function coffee(g, W, H) {
    back(g, '#f0c9a0', W, H); disc(g, '#f7e2c8', 150, 210, 130);
    for (const x of [120, 150, 180]) limb(g, '#ffffff', 9, [x, 130], [x - 22, 100], [x + 6, 66]);
    poly(g, '#ffffff', [84, 150], [216, 150], [198, 310], [102, 310]); poly(g, '#7a3f22', [91, 196], [209, 196], [202, 262], [98, 262]); box(g, '#3b2016', 76, 136, 148, 20, 7); disc(g, '#f0c9a0', 150, 229, 20, 26, 0.5); limb(g, '#7a3f22', 4, [140, 212], [154, 228], [160, 246]);
    say(g, 'FIRST COFFEE.', 150, 46, 32, '#3b2016', { align: 0.5, max: 262, weight: 0.2 }); box(g, '#3b2016', -9, 330, W + 18, 120);
    say(g, 'THEN WORDS.', 150, 374, 32, '#f7e2c8', { align: 0.5, max: 262, weight: 0.2 }); say(g, 'WIDE AWAKE COFFEE ROOM', 150, 414, 18, '#f0a63a', { align: 0.5, max: 262 });
  },
  function gym(g, W, H) {
    back(g, '#12b5a5', W, H); poly(g, '#0b8f86', [-9, 260], [W + 9, 180], [W + 9, H + 9], [-9, H + 9]);
    limb(g, '#e8b48e', 26, [104, 210], [62, 170], [82, 112]); limb(g, '#e8b48e', 26, [196, 210], [238, 170], [218, 112]); person(g, 150, 186, 66, { shirt: '#f25f5c', hair: '#5b3420' });
    limb(g, '#3c4148', 9, [20, 104], [280, 104]); for (const x of [26, 42, 258, 274]) box(g, x === 42 || x === 258 ? '#565d66' : INK, x - 7, 104 - (x === 42 || x === 258 ? 42 : 30), 14, x === 42 || x === 258 ? 84 : 60, 4);
    box(g, '#0a5e59', -9, 292, W + 18, 160); say(g, 'YOU WALKED HERE.', 150, 44, 30, WHITE, { align: 0.5, max: 270, weight: 0.2 });
    say(g, 'THAT COUNTS.', 150, 344, 36, '#ffe08a', { align: 0.5, max: 264, weight: 0.21 }); say(g, 'NO HURRY GYM', 150, 388, 28, WHITE, { align: 0.5, max: 264 }); say(g, 'FIRST WEEK FREE', 150, 418, 16, '#bff0ea', { align: 0.5 });
  },
];
const back = (g, c, W, H) => { g.fillStyle = c; g.fillRect(-9, -9, W + 18, H + 18); };

/** The line in stops, as the frame beside a shelter shows it: the stops of this map, named as their boards name them. */
function lineMap(g, W, H) {
  back(g, '#f4f4ee', W, H); box(g, '#1f4d36', -9, -9, W + 18, 45); say(g, 'STOPS ON THIS LINE', W / 2, 26, 16, WHITE, { align: 0.5, max: 270 });
  limb(g, '#2e8b57', 9, [44, 66], [44, 312]);
  ["PACKARD'S CORNER", 'BABCOCK STREET', 'AMORY STREET', 'BU CENTRAL', 'BU EAST', 'BLANDFORD STREET', 'KENMORE'].forEach((t, i) => { const y = 66 + i * 41; disc(g, INK, 44, y, 9); disc(g, WHITE, 44, y, 6); say(g, t, 66, y + 7, 14, INK, { max: 212 }); });
}
export const PICTURES = { WRAP, KING, QUEEN, SHORT, POSTER };
/** The cars' numbers: invented, four digits; the first eight for the low car, the others for the high one. */
export const CAR_NUMBERS = [8, 7].flatMap((k) => Array.from({ length: 8 }, (_, i) => `${k}${(i * 37 + k * 13) % 90 + 10}${(i * 7) % 10}`));

export const paintSheet = (g) => atOnce(paintSteps(g));
function* paintSteps(g) {
  const put = (f, draw) => { const [x, y, w, h] = f; g.save(); g.beginPath(); g.rect(x - PAD, y - PAD, w + 2 * PAD, h + 2 * PAD); g.clip(); g.translate(x, y); draw(g, w, h); g.restore(); };
  g.fillStyle = '#101214'; g.fillRect(0, 0, SHEET.w, SHEET.h);
  for (const [fields, art] of [[WRAPS, WRAP], [KINGS, KING], [QUEENS, QUEEN], [SHORTS, SHORT], [POSTERS, POSTER], [[MAP], [lineMap]]]) yield* eachOf(art, 1, (draw, i) => put(fields[i], draw));
  const LED = '#ffb43a', dark = (r, i, text, h, color = LED, w = 0.15) => put(cell(r, i), (c, W, H) => { back(c, '#0b0c0d', W, H); say(c, text, W / 2, (H + h) / 2, h, color, { align: 0.5, max: W - 16, weight: w }); });
  ["PACKARD'S CORNER", 'KENMORE'].forEach((t, i) => { dark(DEST, i, t, 40); dark(WHO, i, t, 32); });
  yield;
  for (let i = 0; i < MINUTES.n; i++) dark(MINUTES, i, i ? `${i} MIN` : 'NOW', 34);
  yield;
  CAR_NUMBERS.forEach((t, i) => put(cell(NUMBERS, i), (c, W, H) => { back(c, '#000000', W, H); say(c, t, W / 2, H - 4, H - 8, '#ffffff', { align: 0.5, weight: 0.18, wide: 1.1 }); }));
}

let sheet;
export const trolleySheet = () => atOnce(adSteps());
/** The same, for inSteps() (src/baked.js): painted ahead, so that nobody waits for it later. */
export function* adSteps() {
  if (sheet !== undefined) return sheet;
  if (typeof document === 'undefined' || !document.createElement) return (sheet = null);
  const canvas = document.createElement('canvas'); canvas.width = SHEET.w; canvas.height = SHEET.h;
  const g = canvas.getContext?.('2d'); if (!g?.arcTo) return (sheet = null);
  yield* paintSteps(g); if (sheet !== undefined) return sheet;
  sheet = sparing(canvas); sheet.name = 'trolley-ads'; sheet.colorSpace = THREE.SRGBColorSpace; sheet.anisotropy = 8;
  return sheet;
}

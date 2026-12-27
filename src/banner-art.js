// The banners on the lamp posts of the avenue: what is printed on them and which post gets which.
//
// The real ones (refs/survey/lamp-banners.md) hang in pairs, one cloth either side of the post, and the pair is one
// picture. Two families hang among each other: bright ones with a person among drawings on the left cloth and slanted white
// words on the right one (turquoise, orange, violet, pink), and red ones with a word repeated in colours on the left and
// a field of study between two white rules on the right. Ours keep the colours and that arrangement; the drawings and the words
// are our own, and no name stands on any of them.
//
//   CLOTH            { w, h } metres of one cloth
//   HANG             where it hangs on the post
//   BANNERS          per design: { left, right } the two cloths as fields [x, y, w, h] of the sheet (src/street-prints.js),
//                    as seen from either side of the post: the back is printed like the front, never mirrored
//   chooseBanners(posts)   which design hangs where
//   paintBanners(g)  paints them all into the sheet
import { PAD, write } from './print-letters.js';

export const CLOTH = { w: 0.79, h: 1.52 }; // 31 x 60 inches: the city's rule for banners, two to a post
export const HANG = { y: 4.3, gap: 0.1, belly: 0.035, rows: 4 }; // m: lower hem, post's middle to the cloth, how far the wind pushes it; rows of the near shape (src/lamp-models.js)
const PX = { w: 196, h: 377 }, STEP = [PX.w + 2 * PAD, PX.h + 2 * PAD], COLUMNS = 7;
const field = (k) => [(k % COLUMNS) * STEP[0] + PAD, Math.floor(k / COLUMNS) * STEP[1] + PAD, PX.w, PX.h];

// ---- drawing: units of 1/100 of a cloth's width; a pair is 200 wide (the post stands at 100) and 192 high, y down ----
const U = PX.w / 100, H = PX.h / U;
const INK = '#26252b', WHITE = '#f4f1ea', YELLOW = '#f6d532', RED = '#c9212e', TEAL = '#35b0bd', ORANGE = '#e2762f', VIOLET = '#574c97', PINK = '#d94c8d', GREEN = '#2a9a80', SKY = '#4bb3df';
const LINE = 1.5; // width of the drawings' outlines

const shape = (g, fill, points, line = INK) => { g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); done(g, fill, line); };
const done = (g, fill, line) => { if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = LINE; g.lineJoin = 'round'; g.stroke(); } };
const disc = (g, fill, x, y, r, line = INK, ry = r, turn = 0) => { g.beginPath(); g.ellipse(x, y, r, ry, turn, 0, Math.PI * 2); done(g, fill, line); };
const box = (g, fill, x, y, w, h, line = INK, r = 0) => { g.beginPath(); if (r) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); done(g, fill, line); };
/** a line through points, w wide, round at the ends; curved: through the middles of its pieces */
const limb = (g, color, w, ...p) => { g.beginPath(); g.moveTo(...p[0]); if (p.length === 3) g.quadraticCurveTo(...p[1], ...p[2]); else for (const q of p.slice(1)) g.lineTo(...q); g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); };
const star = (g, fill, x, y, r, n = 8, inner = 0.5, line = INK, turn = 0) => shape(g, fill, Array.from({ length: n * 2 }, (_, i) => { const a = turn + (i / n) * Math.PI, q = i % 2 ? r * inner : r; return [x + q * Math.sin(a), y - q * Math.cos(a)]; }), line);
const spark = (g, x, y, r = 5, fill = YELLOW) => shape(g, fill, [[x, y - r], [x + r * 0.55, y], [x, y + r], [x - r * 0.55, y]], null);
const rays = (g, x, y, r0, r1, from, to, n, color = WHITE) => { for (let i = 0; i < n; i++) { const a = from + ((to - from) * i) / (n - 1); limb(g, color, 1.6, [x + r0 * Math.cos(a), y - r0 * Math.sin(a)], [x + r1 * Math.cos(a), y - r1 * Math.sin(a)]); } };
const cloud = (g, x, y, s) => { g.save(); g.translate(x, y); g.scale(s, s); g.beginPath(); g.moveTo(-15, 5); g.arc(-10, 0, 6.5, 2.4, 4.6); g.arc(-1, -4, 9, 3.4, 5.9); g.arc(10, 0, 6.5, 4.8, 7.2); g.closePath(); done(g, WHITE, INK); g.restore(); };
const flower = (g, x, y, r, petals, heart = YELLOW, n = 6) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.3; disc(g, petals, x + r * 0.62 * Math.cos(a), y + r * 0.62 * Math.sin(a), r * 0.42); } disc(g, heart, x, y, r * 0.4); };
const bush = (g, fill, x, y, r) => { g.beginPath(); for (let i = 0; i < 5; i++) { const a = Math.PI + (i / 4) * Math.PI; g.arc(x + r * 0.7 * Math.cos(a), y + r * 0.5 * Math.sin(a), r * 0.5, a - 1.2, a + 1.2); } g.closePath(); done(g, fill, INK); };

/** Head and hair; x, y the middle of the face, r its half width. */
function head(g, x, y, r, skin, hair, cut) {
  if (cut === 'long') { g.beginPath(); g.moveTo(x - r * 1.25, y + r * 2.5); g.quadraticCurveTo(x - r * 1.7, y - r * 1.9, x, y - r * 1.65); g.quadraticCurveTo(x + r * 1.7, y - r * 1.9, x + r * 1.25, y + r * 2.5); g.closePath(); done(g, hair, null); limb(g, skin, r * 0.8, [x, y + r], [x, y + r * 2]); }
  if (cut === 'curls') for (let i = 0; i < 9; i++) { const a = -0.35 + (i / 8) * (Math.PI + 0.7); disc(g, hair, x + r * 0.95 * Math.cos(a), y - r * 0.35 - r * 0.95 * Math.sin(a), r * 0.55, null); }
  disc(g, skin, x, y, r, null, r * 1.22);
  if (cut !== 'curls') { g.beginPath(); g.ellipse(x, y - r * 0.12, r * 1.1, r * 1.28, 0, Math.PI * 1.02, Math.PI * 1.98); g.quadraticCurveTo(x, y - r * 0.95, x - r * 1.05, y - r * 0.2); g.closePath(); done(g, hair, null); } else disc(g, hair, x, y - r * 1.05, r * 0.85, null, r * 0.45);
  disc(g, INK, x - r * 0.4, y - r * 0.02, r * 0.11, null); disc(g, INK, x + r * 0.4, y - r * 0.02, r * 0.11, null);
  g.beginPath(); g.arc(x, y + r * 0.28, r * 0.46, 0.15, Math.PI - 0.15); g.closePath(); done(g, '#ffffff', null);
}
/** Shoulders to hips, y0 to y1, half widths a and b, with a neck. */
const trunk = (g, x, y0, y1, a, b, shirt, skin) => { limb(g, skin, a * 0.62, [x, y0 - a * 0.45], [x, y0 + 1]); g.beginPath(); g.moveTo(x - a, y0 + a * 0.45); g.quadraticCurveTo(x - a, y0, x - a * 0.4, y0); g.lineTo(x + a * 0.4, y0); g.quadraticCurveTo(x + a, y0, x + a, y0 + a * 0.45); g.lineTo(x + b, y1); g.lineTo(x - b, y1); g.closePath(); done(g, shirt, null); };

/** The words of the right cloth: a small yellow line and up to four white ones, stepping to and fro. */
function words(g, y, lines, size = 23) {
  write(g, 'ALL', 111, y, 11, YELLOW, { slant: 0.2, weight: 0.13 });
  write(g, 'FOR', 131, y, 14.5, YELLOW, { slant: 0.2, weight: 0.19 });
  lines.forEach(([text, x], i) => write(g, text, x, y + 7 + (i + 1) * (size + 4.5) - 4, size, WHITE, { slant: 0.2, weight: 0.2 }));
}

const back = (g, color) => { g.fillStyle = color; g.fillRect(-10, -10, 220, H + 20); };
const PAIRS = [
  function ideas(g) { // a laboratory
    back(g, TEAL);
    for (let i = 0; i < 9; i++) { const a = i * 0.7; limb(g, i % 2 ? PINK : YELLOW, 2, [72 + 13 * Math.sin(a), 8 + i * 13], [72 - 13 * Math.sin(a), 8 + i * 13]); }
    for (const k of [1, -1]) { g.beginPath(); for (let i = 0; i <= 40; i++) g.lineTo(72 + k * 14 * Math.sin(i * 0.163), i * 3); g.strokeStyle = WHITE; g.lineWidth = 3; g.stroke(); }
    star(g, '#e8242f', 40, 44, 42, 10, 0.55); star(g, YELLOW, 40, 44, 22, 9, 0.6);
    rays(g, 100, 34, 14, 40, -0.2, 0.5, 4, YELLOW);
    // the person, holding a flask up
    trunk(g, 66, 96, 200, 22, 20, '#8a8f55', '#7b4a30');
    limb(g, '#7b4a30', 9, [48, 104], [22, 96], [38, 62]); limb(g, '#7b4a30', 9, [84, 106], [86, 84], [50, 64]);
    head(g, 68, 78, 11, '#7b4a30', '#1d1716', 'curls');
    shape(g, '#7fe0d0', [[37, 34], [45, 34], [45, 45], [53, 60], [29, 60], [37, 45]]); box(g, WHITE, 35.5, 30, 11, 5);
    // microscope and atom
    star(g, YELLOW, 22, 150, 34, 9, 0.6);
    limb(g, INK, 13, [16, 118], [26, 146]); limb(g, '#6f7480', 10, [16, 118], [26, 146]); limb(g, INK, 8, [30, 134], [44, 152], [26, 176]); limb(g, '#a9adb8', 5, [30, 134], [44, 152], [26, 176]); box(g, INK, 6, 174, 38, 8, null, 2); box(g, '#6f7480', 8, 156, 26, 5);
    for (const a of [0, 1.05, 2.1]) disc(g, null, 76, 160, 21, WHITE, 8, a); disc(g, PINK, 76, 160, 5);
    // circuit board
    shape(g, '#eaa0c4', [[96, 176], [124, 176], [130, 181], [210, 181], [210, 200], [96, 200]], null);
    for (const x of [134, 146, 158, 184]) { limb(g, VIOLET, 1.4, [x, 200], [x, 186], [x + 8, 186]); disc(g, WHITE, x + 9, 186, 1.8, VIOLET); }
    disc(g, null, 140, 16, 9, WHITE, 4, -0.3); disc(g, '#eaa0c4', 158, 22, 5, INK, 2.6, 0.5);
    g.save(); g.translate(178, 20); g.rotate(0.3); box(g, '#b9efe6', -4, -14, 8, 28, INK, 4); box(g, GREEN, -4, 0, 8, 14, INK, 4); g.restore();
    words(g, 82, [['BIG', 112], ['IDEAS', 120]], 27);
    spark(g, 116, 156); spark(g, 186, 160, 4); spark(g, 184, 54, 4);
  },
  function outside(g) { // a lawn by the river
    back(g, ORANGE);
    box(g, '#3f9fd8', -10, 34, 112, 40, null); for (const [x, y] of [[8, 44], [40, 52], [66, 42], [24, 62]]) limb(g, WHITE, 1.4, [x, y], [x + 6, y - 2.5], [x + 12, y]);
    box(g, GREEN, -10, 68, 112, 140, null);
    limb(g, '#8a5a34', 7, [-6, 26], [22, 16], [44, 4]); limb(g, '#8a5a34', 4, [20, 17], [32, 22]);
    bush(g, '#1f7d68', 6, 12, 20); bush(g, '#1f7d68', 38, 6, 16);
    for (const [x, c] of [[62, RED], [84, '#e53b3f']]) { shape(g, c, [[x, 58], [x + 13, 54], [x + 16, 76], [x + 2, 80]]); limb(g, INK, 1.6, [x + 2, 80], [x - 1, 92]); limb(g, INK, 1.6, [x + 16, 76], [x + 18, 90]); }
    // blanket and three people on it
    shape(g, WHITE, [[2, 158], [78, 150], [104, 182], [-4, 196]]); for (let i = 0; i < 6; i++) shape(g, '#e0303c', [[2 + i * 13, 157.5 - i * 1.3], [8.5 + i * 13, 156.8 - i * 1.3], [6 + i * 17.5, 193 - i * 2.2], [-2 + i * 17.5, 194 - i * 2.2]], null);
    trunk(g, 18, 104, 150, 14, 13, '#9aa583', '#c98d62'); limb(g, '#2f3a4a', 12, [12, 152], [24, 128], [34, 156]); head(g, 18, 91, 8.5, '#d9a27c', '#54382a', 'short');
    trunk(g, 80, 104, 150, 14, 13, '#6c7480', '#d9a27c'); limb(g, '#23262e', 12, [86, 152], [72, 128], [64, 158]); head(g, 80, 91, 8.5, '#dcab88', '#33231d', 'curls');
    trunk(g, 49, 106, 156, 15, 14, INK, '#e2b18d'); limb(g, '#1f2026', 14, [40, 160], [66, 132], [78, 166]); limb(g, '#e2b18d', 6, [36, 114], [30, 136], [44, 150]); head(g, 49, 91, 9.5, '#e8bb98', '#6b3d26', 'long');
    limb(g, '#3aa0dd', 9, [47, 166], [47, 178]); box(g, WHITE, 42, 162, 10, 3); limb(g, WHITE, 1.4, [48, 162], [50, 152]);
    flower(g, 16, 172, 15, YELLOW, '#f0a52c');
    // the right cloth: a flying disc, leaves, a squirrel-brown heap of leaves
    cloud(g, 184, 20, 0.95); g.save(); g.translate(150, 16); g.rotate(-0.4); disc(g, YELLOW, 0, 0, 13, INK, 6.5); disc(g, null, 0, -1, 8, INK, 3.4); g.restore();
    limb(g, WHITE, 1.5, [104, 26], [116, 8], [134, 22]);
    for (const [x, c, r] of [[106, GREEN, 15], [128, '#1f7d68', 12], [152, GREEN, 15], [180, '#1f7d68', 19]]) bush(g, c, x, 192, r);
    flower(g, 142, 180, 9, '#eaa0c4'); flower(g, 194, 172, 8, WHITE);
    words(g, 72, [['SUNNY', 110], ['DAYS', 128], ['OUTSIDE', 104]], 23);
    spark(g, 114, 46, 4); spark(g, 188, 60);
  },
  function world(g) { // on a bicycle past gabled houses
    back(g, VIOLET);
    disc(g, YELLOW, 16, 18, 15); rays(g, 16, 18, 19, 28, -2.6, 0.5, 8, YELLOW);
    cloud(g, 62, 18, 1.1); cloud(g, 128, 16, 1.25); cloud(g, 182, 28, 0.8);
    const house = (x, w, y, c, roof) => { box(g, c, x, y, w, 130); shape(g, roof, [[x - 2, y], [x + w / 2, y - w * 0.62], [x + w + 2, y]]); for (let r = 0; r < 3; r++) for (const k of [0.2, 0.6]) box(g, SKY, x + w * k, y + 8 + r * 20, w * 0.22, 11); };
    house(-6, 32, 76, '#e53b3f', '#8f2030'); house(26, 32, 66, YELLOW, ORANGE); house(58, 44, 80, '#eaa0c4', PINK);
    box(g, GREEN, -10, 160, 116, 40, null);
    // bicycle, then its rider
    for (const x of [24, 78]) { disc(g, null, x, 158, 19, INK); disc(g, null, x, 158, 17.6, INK); for (let i = 0; i < 4; i++) limb(g, INK, 0.7, [x + 17 * Math.cos(i * 0.785), 158 + 17 * Math.sin(i * 0.785)], [x - 17 * Math.cos(i * 0.785), 158 - 17 * Math.sin(i * 0.785)]); }
    limb(g, INK, 3.4, [24, 158], [38, 130], [70, 130], [50, 158], [24, 158]); limb(g, INK, 3.4, [38, 130], [50, 158]); limb(g, INK, 3.4, [78, 158], [68, 118], [76, 114]);
    limb(g, '#22242c', 12, [38, 122], [62, 128], [52, 160]); trunk(g, 45, 74, 126, 14, 12, '#e9c9d4', '#c98d62'); limb(g, '#e9c9d4', 8, [50, 82], [64, 100], [76, 112]);
    box(g, '#ee7a4b', 18, 74, 20, 36, INK, 7); box(g, SKY, 21, 90, 12, 13, INK, 2); limb(g, '#ee7a4b', 4, [36, 78], [46, 86], [40, 104]);
    head(g, 48, 58, 10, '#d9a27c', '#2a1e1a', 'short');
    // the right cloth: suitcases, a globe, a paper plane
    box(g, '#b0643a', 104, 160, 40, 40, INK, 4); limb(g, INK, 3, [116, 160], [117, 152], [131, 152], [132, 160]); disc(g, '#e53b3f', 116, 176, 7); shape(g, YELLOW, [[128, 170], [140, 172], [138, 182], [127, 180]]);
    disc(g, SKY, 176, 172, 20); shape(g, GREEN, [[166, 158], [178, 156], [182, 166], [172, 174], [164, 168]], null); shape(g, GREEN, [[180, 174], [192, 170], [194, 180], [184, 190]], null); disc(g, null, 176, 172, 20);
    limb(g, WHITE, 1.4, [138, 46], [150, 38], [162, 48]); shape(g, WHITE, [[164, 52], [188, 40], [174, 60]]); shape(g, '#cfd6ea', [[171, 55], [188, 40], [174, 60]]);
    words(g, 62, [['SEEING', 107], ['THE', 124], ['WORLD', 113]], 23.5);
    spark(g, 156, 164); spark(g, 108, 146, 4); spark(g, 96, 44, 4); spark(g, 190, 142, 4);
  },
  function team(g) { // in the stands
    back(g, PINK);
    shape(g, GREEN, [[-10, -10], [58, -10], [44, 22], [-10, 34]]); for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) disc(g, WHITE, 6 + i * 12, 6 + r * 11, 4);
    rays(g, 52, 40, 12, 34, 0.1, 1.5, 6, YELLOW);
    for (let i = 0; i < 4; i++) { box(g, '#e0242f', -8 + i * 28, 112, 24, 40, INK, 6); box(g, '#b3202c', -8 + i * 28, 150, 24, 50, INK, 4); }
    // two people cheering
    limb(g, '#e6e2da', 10, [20, 108], [4, 88], [12, 58]); trunk(g, 32, 98, 200, 18, 17, '#efeae0', '#d9a27c'); head(g, 32, 82, 10, '#dcab88', '#4a2f22', 'short');
    limb(g, '#e2b18d', 8, [86, 108], [100, 90], [92, 64]); trunk(g, 70, 102, 200, 17, 16, '#24232b', '#e2b18d'); head(g, 70, 86, 9.5, '#e8bb98', '#33201a', 'long');
    limb(g, '#e6e2da', 9, [46, 112], [58, 122], [70, 110]);
    // a foam hand, popcorn
    g.save(); g.translate(12, 48); g.rotate(-0.12); box(g, SKY, -10, -10, 21, 24, INK, 5); box(g, SKY, -5, -32, 8, 26, INK, 4); limb(g, INK, 1.2, [-9, -2], [10, -2]); g.restore();
    shape(g, WHITE, [[40, 132], [66, 132], [62, 168], [44, 168]]); for (const x of [42.5, 50.5, 58.5]) shape(g, '#e0242f', [[x, 132], [x + 4.4, 132], [x + 3.6, 168], [x + 1, 168]], null);
    for (const [x, y] of [[41, 130], [48, 125], [55, 128], [62, 129], [52, 120], [60, 122], [44, 121], [28, 62], [52, 62], [58, 48], [84, 44], [92, 30]]) { disc(g, '#fff3c4', x, y, 4.2); }
    shape(g, '#b0643a', [[4, 200], [10, 166], [24, 162], [30, 176], [26, 200]]); // (a peanut sack)
    // the right cloth: a pennant on a stick, popcorn, a ball
    limb(g, '#e2b18d', 4, [196, 60], [178, 14]); shape(g, GREEN, [[180, 14], [116, 22], [186, 42]]); write(g, 'GO', 158, 31.5, 9.5, WHITE, { slant: 0.1 });
    for (const [x, y, r] of [[108, 180, 8], [120, 187, 9], [134, 182, 7], [146, 190, 8], [114, 168, 5]]) { disc(g, '#fff3c4', x, y, r); disc(g, '#fff3c4', x + r * 0.7, y - r * 0.5, r * 0.6); }
    disc(g, ORANGE, 180, 178, 17); limb(g, INK, 1.5, [163, 178], [197, 178]); limb(g, INK, 1.5, [180, 161], [180, 195]); limb(g, INK, 1.5, [168, 166], [178, 178], [168, 190]); limb(g, INK, 1.5, [192, 166], [182, 178], [192, 190]);
    words(g, 68, [['THE', 110], ['HOME', 122], ['TEAM', 114]], 25);
    spark(g, 110, 48); spark(g, 190, 72, 4); spark(g, 158, 172);
  },
  function stage(g) { // before the curtain
    back(g, VIOLET);
    shape(g, '#d8232f', [[-10, -10], [132, -10], [118, 40], [106, 90], [100, 160], [-10, 160]], INK);
    for (const [a, b] of [[10, 4], [28, 22], [46, 42], [88, 82], [106, 92], [120, 97]]) limb(g, '#8f1a28', 1.8, [a, -8], [b + 2, 80], [b, 158]);
    shape(g, 'rgba(255,190,120,0.42)', [[52, -10], [70, -10], [92, 162], [16, 162]], null);
    box(g, '#f0c23a', -10, 158, 220, 60, null); for (let i = 0; i < 28; i++) limb(g, YELLOW, 2, [-4 + i * 4, 154], [-4 + i * 4, 160]);
    // the player, in black
    limb(g, '#1a1a20', 11, [50, 112], [46, 134], [44, 166]); limb(g, '#1a1a20', 11, [58, 112], [70, 138], [66, 166]); limb(g, INK, 6, [44, 168], [36, 171]); limb(g, INK, 6, [66, 168], [76, 171]);
    trunk(g, 54, 60, 118, 14, 11, '#1a1a20', '#e2b18d'); limb(g, '#e2b18d', 7, [42, 66], [28, 84], [48, 80]); limb(g, '#e2b18d', 7, [66, 66], [82, 50], [80, 28]); head(g, 54, 44, 10, '#e8bb98', '#3a231b', 'long');
    // flowers thrown, people watching
    limb(g, GREEN, 2.5, [82, 128], [84, 170]); flower(g, 82, 118, 17, YELLOW, SKY); limb(g, GREEN, 2.5, [20, 134], [22, 170]); flower(g, 19, 126, 13, '#8f7fd0', YELLOW, 5);
    for (const [x, r] of [[4, 9], [26, 10], [50, 9], [76, 10], [98, 9], [122, 10]]) { disc(g, '#17171c', x, 184, r, null); disc(g, '#17171c', x, 200, r * 1.5, null); }
    limb(g, '#17171c', 5, [110, 196], [106, 168]); limb(g, '#17171c', 5, [134, 196], [140, 166]);
    flower(g, 160, 178, 17, '#eaa0c4'); flower(g, 188, 164, 14, '#e53b3f'); flower(g, 190, 188, 13, SKY, WHITE);
    limb(g, GREEN, 2.4, [156, 14], [172, 22], [190, 40]); flower(g, 154, 15, 10, '#e53b3f', '#8f1a28', 5); rays(g, 126, 28, 6, 22, -0.4, 0.8, 4, WHITE);
    words(g, 80, [['CENTER', 107], ['STAGE', 122]], 25);
    spark(g, 116, 58, 4); spark(g, 188, 66); spark(g, 90, 24, 4); spark(g, 14, 40);
  },
];

const FLAG = '#d4212f'; // the red of the plain ones
/** The left cloth of the red pairs: two words over and over, each row in another colour. */
function rows(g) {
  back(g, FLAG);
  const colors = [WHITE, '#f08a35', WHITE, '#7a58a8', '#f3b0cb', WHITE];
  for (let i = 0; i < 6; i++) { const y = 4 + i * 38; write(g, 'CAMPUS', 5, y + 10, 19, colors[i], { weight: 0.21, wide: 1.32 }); write(g, 'AVENUE', 5, y + 27, 13.5, colors[i], { weight: 0.2, wide: 1.93 }); }
}
/** The right cloth: a field of study between two white rules. */
const study = (line, size) => (g) => {
  back(g, FLAG);
  box(g, WHITE, 106, 73, 88, 2.6, null); box(g, WHITE, 106, 118, 88, 2.6, null);
  write(g, 'SCHOOL OF', 107, 93, 13, WHITE, { weight: 0.19 }); write(g, line, 107, 112, size, WHITE, { weight: 0.2 });
};
const STUDIES = [study('THE ARTS', 14.5), study('IDEAS', 15), study('SCIENCE', 15)];

export const BANNERS = [
  ...PAIRS.map((_, i) => ({ left: field(i * 2), right: field(i * 2 + 1) })),
  ...STUDIES.map((_, i) => ({ left: field(PAIRS.length * 2), right: field(PAIRS.length * 2 + 1 + i) })),
];

export function paintBanners(g) {
  const cloth = (k, side, draw) => {
    const [x, y] = field(k);
    g.save();
    g.beginPath(); g.rect(x - PAD, y - PAD, STEP[0], STEP[1]); g.clip(); // what goes on beyond the hem fills the margin
    g.translate(x - side * PX.w, y); g.scale(U, U);
    draw(g);
    g.restore();
  };
  PAIRS.forEach((draw, i) => { cloth(i * 2, 0, draw); cloth(i * 2 + 1, 1, draw); });
  cloth(PAIRS.length * 2, 0, rows);
  STUDIES.forEach((draw, i) => cloth(PAIRS.length * 2 + 1 + i, 1, draw));
}

const RED_EVERY = 3, RED_FROM = [-Infinity, -330, 250]; // (x: the arts in the west, the sciences in the east)
/**
 * Which design hangs where: along each sidewalk every third post is a red one and the bright ones follow each other, so
 * that no two neighbours are alike.
 * @param posts [{ s, x, side }]: metres along the street, east (m), which sidewalk (sign)
 * @returns index into BANNERS per post
 */
export function chooseBanners(posts) {
  const out = new Uint8Array(posts.length), n = PAIRS.length;
  for (const side of [-1, 1]) {
    const row = posts.map((_, i) => i).filter((i) => (posts[i].side < 0) === (side < 0)).sort((a, b) => posts[a].s - posts[b].s);
    let bright = side < 0 ? 0 : 3;
    row.forEach((i, k) => { out[i] = (k + (side < 0 ? 0 : 1)) % RED_EVERY === 0 ? n + RED_FROM.findLastIndex((x) => posts[i].x > x) : bright++ % n; });
  }
  return out;
}

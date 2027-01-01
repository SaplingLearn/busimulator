// The one printed sheet of the street: a texture, painted by our own code at the start, with whatever printed cloth or
// board needs pictures or words too fine for triangles. The banners on the lamp posts take the two upper rows
// (src/banner-art.js draws them); the rest is free for other signs, see FREE.
//
// No photographs, no real names, no fonts: the capitals are strokes (src/print-letters.js), so every machine paints the same.
//
//   SHEET                 { w, h } pixels
//   FREE                  { bottom, strip }: fields [x, y, w, h] nobody uses yet. Who takes one adds a painter to PAINTERS and
//                         keeps PAD pixels of its own colour round every print, so that far away nothing leaks in.
//   PLAIN                 [u, v] of a white spot: for everything in the same mesh that is one colour (vertex colours)
//   uvOf([x, y, w, h])    -> [u0, v0, u1, v1], left, bottom, right, top (0..1, v up like three.js)
//   write(), textWidth()  capitals to paint with: src/print-letters.js
//   streetPrints()        the texture, made once and shared; null where there is no document (tests, tools): then all is plain
import * as THREE from 'three';
import { paintBanners } from './banner-art.js';
import { sparing } from './memory.js';

export const SHEET = { w: 1536, h: 1024 };
export { PAD } from './print-letters.js';
export const FREE = { bottom: [0, 780, 1536, 244], strip: [1456, 80, 80, 700] };
const WHITE = [1464, 8, 64, 64];
export const PLAIN = [(WHITE[0] + 32) / SHEET.w, 1 - (WHITE[1] + 32) / SHEET.h];
export const uvOf = ([x, y, w, h]) => [x / SHEET.w, 1 - (y + h) / SHEET.h, (x + w) / SHEET.w, 1 - y / SHEET.h];

const PAINTERS = [paintBanners];
let sheet;
export function streetPrints() {
  if (sheet !== undefined) return sheet;
  if (typeof document === 'undefined' || !document.createElement) return (sheet = null);
  const canvas = document.createElement('canvas'), g = canvas.getContext?.('2d');
  if (!g?.arcTo) return (sheet = null);
  canvas.width = SHEET.w; canvas.height = SHEET.h;
  g.fillStyle = '#fff'; g.fillRect(0, 0, SHEET.w, SHEET.h);
  for (const paint of PAINTERS) { g.save(); paint(g); g.restore(); }
  sheet = sparing(canvas);
  sheet.name = 'street-prints';
  sheet.colorSpace = THREE.SRGBColorSpace;
  sheet.anisotropy = 8; // a banner is mostly seen from the side
  return sheet;
}

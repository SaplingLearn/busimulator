// The painted sheet of what goes on on the campus: every paper sign, poster, flyer and banner of src/happenings/ in one
// texture, painted by our own code at the start. No photographs, no fonts (capitals of strokes: src/print-letters.js),
// no real names.
//
// An event says what it needs: pictures: { key: { w, h, paint(g, w, h) } }, w and h in pixels, y down, 0, 0 the upper left
// corner. A thing shows it with { pic: 'key' } (src/happenings/kit.js). Where in the sheet it lies is worked out here. A picture two events have (the very same
// object: the clubs' on the plaza and at the fair) lies there once.
//
//   layPictures(events) -> { w, h, plain: [u, v], uv(eventId, key) -> [u0, v0, u1, v1] }   pure
//   sheetSteps(lay)     for inSteps() (src/baked.js) -> the texture, or null where nothing can be painted (tests, tools)
//   letter(g, text, x, y, h, color, opts)   capitals as if by hand: each a little askew. opts as write(), and shaky (0..1)
import * as THREE from 'three';
import { sparing } from '../memory.js';
import { textWidth, write } from '../print-letters.js';

const WIDE = 2048, PAD = 6, PLAIN = 48;

export function layPictures(events) {
  const all = [], first = new Map(), more = [];
  for (const ev of events) for (const [key, p] of Object.entries(ev.pictures ?? {})) { const id = `${ev.id}/${key}`; if (first.has(p)) more.push([id, first.get(p)]); else { first.set(p, id); all.push({ id, p }); } }
  all.sort((a, b) => b.p.h - a.p.h || (a.id < b.id ? -1 : 1));
  const at = new Map();
  let x = PLAIN, y = 0, row = PLAIN; // in rows, the tall ones first
  for (const { id, p } of all) {
    const w = p.w + 2 * PAD, h = p.h + 2 * PAD;
    if (x + w > WIDE) { x = 0; y += row; row = 0; }
    at.set(id, { x: x + PAD, y: y + PAD, p }); x += w; row = Math.max(row, h);
  }
  let h = 512; while (h < y + row) h *= 2;
  for (const [id, same] of more) at.set(id, at.get(same));
  return {
    w: WIDE, h, at, plain: [PLAIN / 2 / WIDE, 1 - PLAIN / 2 / h],
    uv(ev, key) {
      const c = at.get(`${ev}/${key}`); if (!c) throw new Error(`happenings: ${ev} has no picture '${key}'`);
      return [c.x / WIDE, 1 - (c.y + c.p.h) / h, (c.x + c.p.w) / WIDE, 1 - c.y / h];
    },
  };
}

export function* sheetSteps(lay) {
  if (typeof document === 'undefined' || !document.createElement) return null;
  const canvas = document.createElement('canvas'), g = canvas.getContext?.('2d');
  if (!g?.arcTo) return null;
  canvas.width = lay.w; canvas.height = lay.h;
  g.fillStyle = '#fff'; g.fillRect(0, 0, lay.w, lay.h);
  for (const { x, y, p } of new Set(lay.at.values())) {
    yield;
    g.save();
    g.beginPath(); g.rect(x - PAD, y - PAD, p.w + 2 * PAD, p.h + 2 * PAD); g.clip(); // (what is painted past the edge keeps the neighbour's colour out)
    g.translate(x, y); p.paint(g, p.w, p.h);
    g.restore();
  }
  const t = sparing(canvas);
  t.name = 'happenings-sheet'; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export { textWidth, write };
/** Lines of capitals by hand. align: 0 left, 0.5 middle, 1 right of x. */
export function letter(g, text, x, y, h, color, { align = 0, shaky = 0.5, weight = 0.17, wide = 1.1, ...more } = {}) {
  let at = x - textWidth(text, h, wide) * align, k = text.length * 7 + (h | 0);
  for (const c of text) {
    k = (k * 73 + c.charCodeAt(0)) % 997;
    const a = (k / 997 - 0.5) * 0.16 * shaky, up = ((k * 31) % 97 / 97 - 0.5) * 0.1 * h * shaky;
    g.save(); g.translate(at, y + up); g.rotate(a); write(g, c, 0, 0, h, color, { weight, wide, ...more }); g.restore();
    at += textWidth(c, h, wide) + 0.075 * h;
  }
}
/** The largest height, up to `most`, at which `text` is no wider than w. */
export const fit = (text, w, most, wide = 1.1) => Math.min(most, w / textWidth(text, 1, wide));

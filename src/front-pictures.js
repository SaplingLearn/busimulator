// A picture of every real room behind the glass of a ground floor, taken from the street with its front wall left out. The walls'
// shader and the lit windows look into it wherever the built room itself is not drawn (src/glass-inside.js draws that from close by,
// out of the same rooms and with the same light): so what one sees through a pane from across the street is the room one walks into.
//
// WHAT IS KEPT of a room, for every pixel: its colour, how far behind the glass it lies, and which of the three lights of the insides
// (day, evening, always: src/interiors-light.js) it has its light from. With the distance a ray is followed INTO the picture, so chairs
// move against the wall behind them as one walks past; with the three shares the clock, the sky's colour and the lamps make of it
// what they make of the room itself. Nothing is invented: what stands in the picture is what src/interiors-building.js draws.
//
// tools/bake_front_pictures.mjs takes them (dev/fronts.html, in a browser without a window) and writes public/models/fronts.webp, one sheet with
// all pictures, and public/data/front-pictures.json, where each is and how it was taken. Which pane belongs to which picture is in the grid of
// src/front-looks.js: numbers over MOST_LOOKS are pictures.
//
// A picture. The glass is a plane, z = 0 at the room's side of the wall, x along it (to the right, seen from the street), y up. The eye stood D before it
// at (mx, ey); a point (x, y) at z in the room lies in the picture at mid + ((x, y) - mid) w with w = D / (D + z), which is 1 on the glass
// and 0 far away. Along any ray that is a straight line, in even steps of w: that is all the shader has to know.
// The sheet: rgb the colour; alpha three pictures over one another: the lower half w, then the share of the day, then that of the lamps that always burn.
import * as THREE from 'three';
import { bare, memory } from './memory.js';

export const SHEET = 4096, PAD = 2;          // pixels; round each picture
export const SHEET_URL = 'models/fronts.webp', HALF_URL = 'models/fronts-half.webp', LIST_URL = 'data/front-pictures.json';
export const TEXELS = 6;                      // of glassTable, a picture
export const FULL = { day: 1.9, eve: 2.4, alw: 2.4, top: 1.6 }; // the three lights while the pictures were taken; the brightest thing that is kept
export const LEAST = 0.25;                     // alpha is never less: a browser may multiply the colours with it on the way
const WIDE = 8, DEEP = [3.2, 7.5];              // m: no picture shows more of a front; the eye stood so far before it
const ASIDE = 0.36;                           // of that distance: so much more than the panes is in it on both sides, for who looks in aslant
const OVER = 0.8;                             // m over and under the eye, at least
const EYE = 1.6;                              // m over the floor
export const LOW = 4.6;                       // m over the house's own ground: what has its middle higher is upstairs
const HIGH = 14, LARGE = 7;                   // m, m2: upstairs only large sheets of glass have one, and not higher than that
const AWAY = 0.45, WALL = 0.75;               // m: how thick a wall without an opening is taken to be; panes of one front are no farther apart than this

/** A round front is many short walls: as many of them together as one picture may show of it, taken square to their middle. */
function bent(rows) {
  const end = (r) => { const tx = -r.nz, tz = r.nx; let a = Infinity, b = -Infinity; for (const p of r.panes) { const t = (p.x - r.x) * tx + (p.z - r.z) * tz; a = Math.min(a, t - p.r); b = Math.max(b, t + p.r); } return { r, long: b - a, a: [r.x + tx * a, r.z + tz * a], b: [r.x + tx * b, r.z + tz * b], y0: Math.min(...r.panes.map((p) => p.y0)), y1: Math.max(...r.panes.map((p) => p.y1)) }; };
  const open = rows.map(end), short = open.filter((e) => e.long < 4), out = open.filter((e) => e.long >= 4).map((e) => e.r), used = new Set();
  const next = (e, back) => short.find((f) => !used.has(f) && f !== e && f.r.nx * e.r.nx + f.r.nz * e.r.nz > 0.93 && f.y0 < e.y1 && e.y0 < f.y1 && (back ? Math.hypot(f.b[0] - e.a[0], f.b[1] - e.a[1]) : Math.hypot(f.a[0] - e.b[0], f.a[1] - e.b[1])) < 1.2);
  for (let s; (s = short.find((q) => !used.has(q)));) {
    for (const seen = new Set([s]); ;) { const f = next(s, true); if (!f || seen.has(f)) break; seen.add(f); s = f; } // to its left end
    const run = [s]; let long = s.long; used.add(s);
    for (let f; (f = next(run.at(-1), false)) && long + f.long < WIDE && f.r.nx * s.r.nx + f.r.nz * s.r.nz > 0.89;) { used.add(f); run.push(f); long += f.long; }
    if (run.length === 1) { out.push(run[0].r); continue; }
    const nx = run.reduce((t, q) => t + q.r.nx * q.long, 0), nz = run.reduce((t, q) => t + q.r.nz * q.long, 0), l = Math.hypot(nx, nz), m = run[run.length >> 1].r;
    out.push({ nx: nx / l, nz: nz / l, x: m.x, z: m.z, panes: run.flatMap((q) => q.r.panes) });
  }
  return out;
}
/**
 * Which pictures a house needs. rooms: [{ room, panes, kit }] of tools/bake_fronts.mjs; down: the house's own ground; toWorld(x, z).
 * Each: { room, x, z (the plane's origin), tx, tz, d, ey, y (floor), x0, y0, w, h (what is in it, metres), c0, c1 (the panes that are its own), first, last, panes, area }.
 */
export function plan(b, rooms, toWorld) {
  const out = [], cos = Math.cos(b.yaw), sin = Math.sin(b.yaw);
  for (const r of rooms) {
    let rows = [];
    for (const p of r.panes) {
      if (p.y - b.down > HIGH || p.blank && p.room < 0) continue;
      const l = Math.hypot(p.nx, p.nz) || 1, nx = -p.nx / l, nz = -p.nz / l; // into the room
      // (everything from the first pane of its row: a hair of a turn about the middle of the campus is metres out here)
      let row = rows.find((q) => q.nx * nx + q.nz * nz > 0.995 && Math.abs((p.x - q.x) * q.nx + (p.z - q.z) * q.nz) < WALL);
      if (!row) rows.push((row = { nx, nz, x: p.x, z: p.z, panes: [] }));
      row.panes.push(p);
    }
    rows = bent(rows);
    for (const row of rows) { // the room's side of its innermost opening
      row.in = -Infinity;
      for (const p of row.panes) if (!p.blank) for (const [u, v] of p.o.pa) { const [x, z] = toWorld(u, v); row.in = Math.max(row.in, (x - row.x) * row.nx + (z - row.z) * row.nz); }
    }
    for (const row of rows) {
      const { nx, nz } = row, tx = -nz, tz = nx, at = Number.isFinite(row.in) ? row.in + 0.01 : Math.max(...row.panes.map((p) => (p.x - row.x) * nx + (p.z - row.z) * nz)) + AWAY;
      const spans = row.panes.map((p) => { const t = (p.x - row.x) * tx + (p.z - row.z) * tz, open = p.o; return { p, a: t - (open ? open.w / 2 : p.r), b: t + (open ? open.w / 2 : p.r), y0: open ? open.y0 : p.y0, y1: open ? open.y1 : p.y1 }; }).sort((m, n) => m.a - n.a);
      // parts no wider than WIDE, parted between two panes where there is a gap near by
      const parts = []; let run = null;
      for (const s of spans) { if (run && s.b - run.a <= WIDE && s.a - run.b < 3) { run.b = Math.max(run.b, s.b); run.list.push(s); } else parts.push((run = { a: s.a, b: s.b, list: [s] })); }
      const all = parts.flatMap((q) => { const n = Math.max(1, Math.ceil((q.b - q.a) / (WIDE * 1.25))), w = (q.b - q.a) / n; return Array.from({ length: n }, (_, i) => ({ a: q.a + w * i, b: q.a + w * (i + 1), list: q.list })); });
      for (const q of all) {
        const area = q.list.reduce((s, p) => s + Math.max(0, Math.min(p.b, q.b) - Math.max(p.a, q.a)) * (p.y1 - p.y0), 0), up = Math.min(...q.list.map((s) => s.p.y)) - b.down > LOW;
        if (up && area < LARGE) continue;
        const y = r.room.y, d = Math.min(DEEP[1], Math.max(DEEP[0], (q.b - q.a) * 0.95)), more = d * ASIDE;
        const y0 = Math.min(...q.list.map((s) => s.y0)), y1 = Math.max(...q.list.map((s) => s.y1)), ey = Math.min(Math.max(y + EYE, y0 - 0.5), y1 + 0.5);
        const low_ = Math.max(Math.min(y0, ey - OVER), Math.min(y0, y)), top = Math.max(y1, ey + OVER), mid = (q.a + q.b) / 2;
        out.push({ room: r.room.i, kit: r.kit, x: row.x + nx * at + tx * mid, z: row.z + nz * at + tz * mid, tx, tz, d, y: low_, ey: ey - low_, x0: q.a - mid - more, w: q.b - q.a + more * 2, h: top - low_,
          c0: -1e6, c1: 1e6, half: (q.b - q.a) / 2, top: Math.max(y1, y + 1), panes: q.list.map((s) => s.p), area, up });
      }
    }
  }
  // those of one wall stand side by side in the list, whatever room they are of, and each knows where the next begins: a cell of the grid may be another's
  let walls = [];
  const beside = (q, p) => q.tx * p.tx + q.tz * p.tz > 0.95 && Math.abs((p.x - q.x) * q.tz - (p.z - q.z) * q.tx) < 1.5 && Math.abs((p.x - q.x) * q.tx + (p.z - q.z) * q.tz) < 14 && q.up === p.up && Math.min(p.top, q.top) - Math.max(p.y, q.y) > (q.up ? 0.5 * Math.min(p.top - p.y, q.top - q.y) : 0);
  for (const p of out) {
    const own = walls.filter((w) => w[0].tx * p.tx + w[0].tz * p.tz > 0.7 && w.some((q) => beside(q, p))); // (a round front too)
    walls = walls.filter((w) => !own.includes(w)); walls.push([...own.flat(), p]);
  }
  for (const w of walls) {
    const [o] = w, t = (p) => (p.x - o.x) * o.tx + (p.z - o.z) * o.tz;
    w.sort((p, q) => t(p) - t(q));
    for (let i = 1; i < w.length; i++) { const p = w[i - 1], q = w[i], cut = (t(p) + p.half + t(q) - q.half) / 2; p.c1 = cut - t(p); q.c0 = cut - t(q); }
  }
  return walls.flat();
}
/** Two fields that the file keeps in hundredths, and back. */
const KEYS = ['x', 'z', 'tx', 'tz', 'd', 'y', 'ey', 'x0', 'w', 'h', 'c0', 'c1', 'room'], SCALE = { x: 100, z: 100, tx: 10000, tz: 10000, d: 100, y: 100, ey: 100, x0: 100, w: 100, h: 100, c0: 100, c1: 100, room: 1 }, N = KEYS.length;
export const pack = (p, look) => [...KEYS.map((k) => (Math.abs(p[k]) > 1e5 ? null : Math.round(p[k] * SCALE[k]))), p.at[0], p.at[1], p.size[0], p.size[1], 0, 0, 0, 0, look]; // the last five: tools/bake_fronts.mjs
export const unpack = (r) => ({ ...Object.fromEntries(KEYS.map((k, i) => [k, r[i] === null ? (k === 'c0' ? -1e6 : 1e6) : r[i] / SCALE[k]])), at: [r[N], r[N + 1]], size: [r[N + 2], r[N + 3]], other: r.slice(N + 4, N + 8), look: r[N + 8] });
/** What the shader is told of a picture: TEXELS times [r, g, b, a]. side: of the sheet, as the list has it. */
export const texels = (p, side) => [[p.x, p.z, p.y, p.look], [p.tx, p.tz, p.d, p.ey], [p.x0, 0, p.w, p.h], [p.at[0] / side, p.at[1] / side, p.size[0] / side, p.size[1] / side], [p.c0, p.c1, p.w / p.size[0], 0], p.other]; // other: where a cell of the grid is for several. 1 + the picture round the corner at its left, at its right end, over it, under it; 0 none

// ---- in the game -------------------------------------------------------------------------------------------------------
const nothing = new THREE.DataTexture(new Uint8Array(4), 1, 1); nothing.needsUpdate = true;
export const pictureUniforms = {
  frontSheet: { value: nothing },
  frontDay: { value: new THREE.Vector4(0, 0, 0, 0) },  // (a new Vector4 has a 1 in w) the light of the insides as it is now, against that of the pictures; w: how far they are there, 0 .. 1
  frontEve: { value: new THREE.Color() }, frontAlw: { value: new THREE.Color() },
};
for (const k of ['frontDay', 'frontEve', 'frontAlw']) pictureUniforms[k].value.clone = function clone() { return this; }; // shared by all materials
const BASE = import.meta.env?.BASE_URL ?? '/', STRIPS = 8;
const lists = new Map();
/**
 * Is there a picture of what is behind this pane of house ref? room: its number; x, y, z: the pane's middle. True as long as the list is not there.
 * Where there is none, upstairs, a window shows a room that is made up, lit or dark as it happens: it keeps that from close by too, or it would light up because somebody walks past.
 */
export function pictured(ref, room, x, y, z) {
  const list = lists.get(ref);
  if (!list) return lists.size === 0;
  return list.some((p) => { const s = (x - p.x) * p.tx + (z - p.z) * p.tz; return p.room === room && y > p.y - 0.3 && y < p.y + p.h + 0.3 && s > Math.max(p.c0, p.x0) && s < Math.min(p.c1, p.x0 + p.w) && Math.abs((x - p.x) * p.tz - (z - p.z) * p.tx) < 2.2; });
}
/** The list of pictures into the table: write(texel, [r, g, b, a]). most: for how many there is room. */
export function readPictures(file, most, write) {
  let n = 0;
  for (const [ref, , list] of file.houses) lists.set(ref, list.map(unpack));
  for (const [, , list] of file.houses) for (const r of list) { if (n < most) texels(unpack(r), file.side).forEach((t, i) => write(n * TEXELS + i, t)); n++; }
  return n;
}
let image = null, strip = 0, sheet = null;    // the sheet on its way to the card
/** Fetch the sheet; decoded off the main thread. A device with little memory takes the one half as wide. */
export async function loadPictures() {
  if (bare()) return; // (the start after the browser ended the page for want of memory has to succeed: the made-up rooms do)
  const res = await fetch(`${BASE}${memory.room === 'full' ? SHEET_URL : HALF_URL}`, { priority: 'low' }); // (what the game cannot start without comes first)
  if (!res.ok) return;
  image = await createImageBitmap(await res.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}
/** Once a picture: a part of the sheet to the card, and when all of it is there the rooms come up. now: for a camera that holds still.
 * wait: the world is still being put together; the sheet is sent while the first pictures are drawn behind the loading screen (settle() in src/main.js), so that who comes in finds it there. */
export function feedPictures(renderer, dt, now = false, wait = false) {
  if (wait && !now) return;
  const D = pictureUniforms.frontDay.value;
  while (image) {
    const { width: w, height: h } = image, high = h / STRIPS;
    if (!sheet) {
      sheet = new THREE.DataTexture(null, w, h);
      sheet.colorSpace = THREE.SRGBColorSpace; sheet.minFilter = THREE.LinearMipmapLinearFilter; sheet.magFilter = THREE.LinearFilter; sheet.generateMipmaps = true; sheet.needsUpdate = true;
      renderer.initTexture(sheet);
      sheet.source.data = { width: w, height: h, data: null };
    } else if (strip < STRIPS) {
      const part = new THREE.Texture(image);
      part.colorSpace = THREE.SRGBColorSpace; part.flipY = false; part.generateMipmaps = false;
      sheet.generateMipmaps = strip === STRIPS - 1;
      renderer.copyTextureToTexture(part, sheet, box.set(from.set(0, strip * high), to.set(w, (strip + 1) * high)), from);
      strip++;
    } else { image.close(); image = null; pictureUniforms.frontSheet.value = sheet; }
    if (!now) return;
  }
  if (sheet && D.w < 1) D.w = now ? 1 : Math.min(1, D.w + dt / 0.8);
}
const box = new THREE.Box2(), from = new THREE.Vector2(), to = new THREE.Vector2();
/** The light of the insides, as seen from the street: uDay, uEve, uAlw of src/interiors.js. */
export function lightPictures(day, eve, alw) {
  const k = FULL.top, D = pictureUniforms.frontDay.value;
  D.x = day.r * k / FULL.day; D.y = day.g * k / FULL.day; D.z = day.b * k / FULL.day;
  pictureUniforms.frontEve.value.copy(eve).multiplyScalar(k / FULL.eve); pictureUniforms.frontAlw.value.copy(alw).multiplyScalar(k / FULL.alw);
}

/**
 * GLSL. first: the row of glassTable where the pictures begin, across: its texels in a row.
 * frontPicture(): the light that comes out of picture n (0 the first) at a pane. at: a point of the wall, V: from the eye to it (length 1), along: the way along the
 * wall, over: metres from there to the pane's middle, along it and up, px: metres of a pixel there, eye: metres to it. a: how much of it is there.
 */
export const picturesGlsl = (first, across) => /* glsl */ `
uniform sampler2D frontSheet;
uniform vec4 frontDay;
uniform vec3 frontEve, frontAlw;
vec4 frontRow(int n, int k) { int i = n * ${TEXELS} + k; return texelFetch(glassTable, ivec2(i % ${across}, ${first} + i / ${across}), 0); }
float frontAlpha(vec2 q, vec4 part, float lod) { return (textureLod(frontSheet, part.xy + q * part.zw, lod).a - ${LEAST}) * ${(1 / (1 - LEAST)).toFixed(6)}; }
float frontFar(vec2 q, vec4 part, float lod) { return frontAlpha(vec2(q.x, clamp(q.y, 0.01, 0.99) * 0.5), part, lod); }
vec4 frontPicture(int n, vec3 at, vec3 V, vec2 along, vec2 over, float px, float eye) {
  vec4 O = frontRow(n, 0), W = frontRow(n, 1), to = frontRow(n, 5);
  float s = dot(at.xz + along * over.x - O.xy, W.xy), high = at.y + over.y - O.z, top = frontRow(n, 2).w, m = float(n + 1);
  if (dot(V.xz, vec2(W.y, -W.x)) < 0.02 || abs(dot(along, W.xy)) < 0.95) m = s < 0.0 ? to.x : to.y; // another wall's: round the corner
  else if (high < 0.0 || high > top) { float o = high < 0.0 ? to.w : to.z; m = o > 0.0 ? o : high < -1.0 || high > top + 1.0 ? 0.0 : m; } // or of the floor over this one: a raised ground floor and its basement
  if (m < 0.5) return vec4(0.0);
  n = int(m) - 1;
  O = frontRow(n, 0);
  s = dot(at.xz + along * over.x - O.xy, frontRow(n, 1).xy);
  // the pane is the next picture's: a cell of the grid is as wide as two panes
  vec4 C = frontRow(n, 4);
  n += s < C.x ? -1 : s > C.y ? 1 : 0;
  O = frontRow(n, 0); W = frontRow(n, 1);
  vec4 R = frontRow(n, 2), part = frontRow(n, 3);
  vec2 in_ = vec2(W.y, -W.x);
  if (dot(V.xz, in_) < 0.02 || abs(dot(along, W.xy)) < 0.95) return vec4(0.0);
  vec3 p = vec3(dot(at.xz - O.xy, W.xy), at.y - O.z, dot(at.xz - O.xy, in_)), d = vec3(dot(V.xz, W.xy), V.y, dot(V.xz, in_));
  d.xy /= d.z;
  p.xy -= d.xy * p.z;                                   // where the ray comes through the plane of the glass
  vec2 a = (p.xy - R.xy) / R.zw, e = (vec2(0.0, W.w) + d.xy * W.z - R.xy) / R.zw; // there, and where it would end: as parts of the picture
  float fine = log2(max(px / C.z, 1e-3)), lod = clamp(fine, 0.0, 5.0);
  int many = int(clamp(length((a - e) * R.zw) * 7.0, 4.0, 15.0));
  float by = 0.9 / float(many), w = 1.0, lo = 1.0, hi = 1.0, g = -0.01, one = 0.0, rise = by;
  bool behind = false;
  for (int i = 0, half_ = 0; i < 24; i++) { // along it until something is nearer than the ray
    float m = half_ > 0 ? (lo + hi) * 0.5 : w - by;
    if (m < 0.095) break;
    float f = frontFar(mix(e, a, m), part, lod) - m;
    if (half_ > 0) { // where between two steps? If there is a gap even there, the ray goes behind the edge of a thing, which the picture shows and the ray
      if (f > 0.0) { hi = m; one = f; } else { lo = m; g = f; } // does not meet: on behind it, until it is out again
      if (--half_ == 0) { behind = one > rise * 0.35; if (!behind) { lo = mix(lo, hi, g / min(g - one, -1e-4)); break; } }
    } else {
      w = m;
      if (f <= 0.0) { behind = false; rise = max(f - g, by); g = f; lo = w; }
      else if (!behind) { hi = w; one = f; half_ = 4; }
    }
  }
  w = lo; // (never out again: what was to be seen just beside the thing)
  vec2 off = mix(e, a, w), q = clamp(off, 0.004, 0.996); // past the picture's side: what is at its edge, out of focus
  float grow = clamp(fine + log2(w * (1.0 + W.z * (1.0 / max(w, 0.05) - 1.0) / max(eye, 0.3))) + min(length(off - q) * R.z * 2.0, 3.0), 0.0, 5.0);
  vec3 c = textureLod(frontSheet, part.xy + q * part.zw, grow).rgb;
  float y = clamp(q.y, 0.03, 0.97) * 0.25, day = frontAlpha(vec2(q.x, 0.5 + y), part, min(grow, 3.0)), alw = frontAlpha(vec2(q.x, 0.75 + y), part, min(grow, 3.0));
  return vec4(c * (frontDay.rgb * day + frontAlw * alw + frontEve * max(1.0 - day - alw, 0.0)), 1.0);
}
`;

// What the made-up room behind a ground-floor window has to look like where the house has a real inside (src/glass-inside.js shows
// that one from close by): the same kind of room, with the same wall and floor colour. So nobody who walks up to a shop sees a
// salon turn into a bicycle shop.
//
// tools/bake_fronts.mjs reads the insides (public/interiors) and writes public/data/fronts.json: a list of looks (kind of room of
// src/room-kits.js, colour of walls and floor) and, on a grid of CELL metres just inside the fronts, which look is where. The game
// makes a small texture of the grid; the walls' shader and the lit windows ask it at the middle of each pane, STEP metres in.
import * as THREE from 'three';
import { inRing } from './interiors-data.js';
import { KIT_NAMES } from './room-kits.js';
import { LIST_URL } from './front-pictures.js';

export const CELL = 2, STEP = 1.2;       // m
export const MOST_LOOKS = 255;
const MOST_KIND = 24;                     // and of one kind, so that every kind gets some: later ones take the nearest colours
export const FRONTS_URL = 'data/fronts.json';
/** m: the heights that part the storeys, by the middle of a pane; the grid has a layer for each. */
export const STOREYS = [4.6, 8.4, 12.2];
export const layerOf = (y) => STOREYS.filter((h) => y > h).length;

/** Which kit stands for a room, by its name or its use; the first that fits. What is not here keeps the room it has: homes, stores, workshops, stairs. */
const KINDS = [
  [/bicycle|bikes?\b|gear and repair|tyres/, 'bikes'], [/bake|bakery/, 'bakery'], [/noodle|pizza|taqueria|takeaway|take-out|sandwich|burger|counter service/, 'takeaway'],
  [/restaurant|dining|canteen|commons|oyster|grill\b/, 'dining'], [/\bbar\b|pub|bistro|tavern/, 'bistro'], [/cafe|coffee|tea\b/, 'cafe'], [/grocer|pantry shop|market|corner store/, 'grocer'],
  [/barber|salon|nails|hair/, 'salon'], [/cloth|boutique|optician|eyewear|shoes/, 'clothes'], [/books?\b|records?\b|artshop|instruments|guitars/, 'books'],
  [/plants|flower/, 'plants'], [/furniture|showroom|movers|gallery/, 'furnishing'], [/phones|copy|print|parcel|post\b/, 'packets'], [/gym|exercise|movement|training/, 'training'],
  [/bank|teller/, 'tellers'], [/reception|check-in|waiting/, 'reception'], [/library|reading|study/, 'reading'], [/lobby|lounge|atrium|hall\b|foyer/, 'lounge'],
  [/classroom|class\b|seminar|meeting|multipurpose|assembly|lecture/, 'meeting'], [/office|studio|computer|\bpc\b/, 'desks'], [/parking|garage/, 'parking'],
];
const NEVER = /laundry|cellar|bed ?room|triple|double|single|kitchen|(?<!corner )store\b|bath|washroom|closet|boiler|workshop/;
const QUIET = [[/living|common room|parlour|drawing room|music room|games room|garden room/, 'parlour'], [/vestibule|stair|passage|corridor|entrance hall|entry|concourse/, 'entry']]; // before the shops: a stair hall is no hall
/** The kit's name for a room { use, name }, or null. sold: what src/inside-places.js makes of its furniture (kindOf), for a name nobody thought of here. */
const SOLD = { cafe: 'cafe', shop: 'boutique', lobby: 'reception' };
export function kitFor(room, sold = null) {
  const words = `${room.use ?? ''} ${room.name ?? ''}`.toLowerCase();
  if (NEVER.test(words)) return null;
  for (const [is, kit] of QUIET) if (is.test(words)) return kit;
  for (const [is, kit] of KINDS) if (is.test(words)) return kit;
  return SOLD[sold] ?? null;
}

const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), srgb = (v) => Math.round(255 * Math.min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
/** The colours of a room's walls and of its floor, by area: [r, g, b] linear each, or null. b: decodeBuilding(). */
export function coloursOf(b, room) {
  const q = b.quads, sum = [[0, 0, 0, 0], [0, 0, 0, 0]];
  const at = room.like === room.i || !b.rooms[room.like] ? room : b.rooms[room.like]; // (one that is another over again has no quads of its own)
  for (const [first, count, a, other] of b.runs) {
    if (a !== at.i && other !== at.i) continue;
    for (let i = first; i < first + count; i++) {
      const p = q.pos, o = i * 12, hex = b.mats[q.mat[i]]?.[0]; if (typeof hex !== 'string' || (a !== other && other >= 0 && a !== at.i)) continue;
      const ux = p[o + 3] - p[o], uy = p[o + 4] - p[o + 1], uz = p[o + 5] - p[o + 2], vx = p[o + 6] - p[o], vy = p[o + 7] - p[o + 1], vz = p[o + 8] - p[o + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, area = Math.hypot(nx, ny, nz); if (area < 0.02) continue;
      const low = Math.min(p[o + 1], p[o + 4], p[o + 7]), flat = Math.abs(ny) > area * 0.9, k = flat ? (low < at.y + 0.15 ? 1 : -1) : Math.abs(ny) < area * 0.1 && low < at.y + 2.4 ? 0 : -1;
      if (k < 0) continue;
      const v = parseInt(hex.slice(1), 16), s = sum[k];
      s[0] += area * linear((v >> 16) / 255); s[1] += area * linear((v >> 8 & 255) / 255); s[2] += area * linear((v & 255) / 255); s[3] += area;
    }
  }
  return sum.map((s) => (s[3] > 0 ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : null));
}

/**
 * Glass of a front that the inside has no opening behind: a wall stands there, so its real room cannot be shown. It gets the look of the
 * room that lies behind it all the same. windows: [x0, y0, x1, y1, low, high] of tools/interiors/facades.json (y to the north); panes: panesOf().
 * Each: a pane as put() takes it, and room: the room's number, or -1 where there is none within DEPTH.
 */
const DEPTH = [1, 2, 3.2, 4.6, 6.5];
/** The parts of the windows' width that no opening of the inside stands behind: glass on both sides of a door is two parts. */
function closed(windows, panes) {
  const out = [];
  for (const [ax, ay, bx, by, low, high] of windows) {
    const l = Math.hypot(bx - ax, by - ay), tx = (bx - ax) / l, tz = -(by - ay) / l, y = (low + high) / 2, open = [];
    for (const p of panes) {
      const dx = p.x - ax, dz = p.z + ay, at = dx * tx + dz * tz;
      if (y > p.y0 - 0.2 && y < p.y1 + 0.2 && Math.abs(dx * tz - dz * tx) < 1.2 && Math.abs(p.nx * tx + p.nz * tz) < 0.5) open.push([at - p.r - 0.1, at + p.r + 0.1]);
    }
    open.sort((a, b) => a[0] - b[0]);
    let from = 0;
    for (const [a, b] of [...open, [l, l]]) {
      const to = Math.min(l, a);
      if (to - from > (open.length ? 0.6 : 0)) out.push([ax + tx * from, ay - tz * from, ax + tx * to, ay - tz * to, low, high]);
      from = Math.max(from, b);
    }
  }
  return out;
}
export function blanksOf(b, windows, panes) {
  const cos = Math.cos(b.yaw), sin = Math.sin(b.yaw), top = Math.max(...b.rooms.map((r) => r.y)) + 2.5, out = [];
  const none = b.floors.flatMap((f, i, F) => (F[i + 1]?.k > f.k + 1 ? [[f.y + 2.5, F[i + 1].y]] : [])); // storeys left out between two that are there (the computing tower: 2, then 17) count like those over the top
  for (const [ax, ay, bx, by, low, high] of closed(windows, panes)) {
    const l = Math.hypot(bx - ax, by - ay), y = (low + high) / 2, x = (ax + bx) / 2, z = -(ay + by) / 2, tx = (bx - ax) / l, tz = -(by - ay) / l;
    if (l * (high - low) < 1.2 || low > top || y < b.down + 0.3 || none.some(([from, to]) => low > from && high < to)) continue;
    let room = -1, nx = tz, nz = -tx;
    search: for (const d of DEPTH) for (const s of [1, -1]) {
      const dx = x - s * tz * d - b.x, dz = z + s * tx * d - b.z, u = dx * cos - dz * sin, v = dx * sin + dz * cos;
      const r = b.rooms.find((q) => y > q.y - 0.3 && y < q.y + Math.max(q.h, 3) && inRing(q.ring, u, v));
      if (r) { room = r.i; nx = s * tz; nz = -s * tx; break search; }
    }
    out.push({ x0: ax, z0: -ay, x1: bx, z1: -by, x, z, y, y0: low, y1: high, r: l / 2, nx, nz, room, blank: true });
  }
  return out;
}

/** Where a look belongs, collected: put(kit, wall, floor, ways) for the panes of a room; done() -> what the file holds. */
export function collectLooks() {
  const looks = [], of = new Map(), cells = new Map(), many = new Map(); // many: how many looks a kind has already
  const hex = (c) => c.map((v) => (srgb(v) >> 5 << 5 | 16).toString(16).padStart(2, '0')).join('');
  function numberOf(kit, wall, floor) {
    const key = `${kit} ${hex(wall)} ${hex(floor)}`; // (8 steps a colour: rooms that are alike share a look)
    let n = of.get(key);
    if (!n && looks.length < MOST_LOOKS && (many.get(kit) ?? 0) < MOST_KIND) { many.set(kit, (many.get(kit) ?? 0) + 1); looks.push([kit, hex(wall), hex(floor)]); of.set(key, (n = looks.length)); }
    if (!n) { // no number left: the one of its kind that is nearest
      const far = (a, h) => a.reduce((d, v, i) => d + Math.abs(srgb(v) - parseInt(h.slice(i * 2, i * 2 + 2), 16)), 0); let best = Infinity;
      looks.forEach(([k, w, f], i) => { const d = far(wall, w) + far(floor, f); if (k === kit && d < best) { best = d; n = i + 1; } });
    }
    return n ?? 0;
  }
  /** rank: a picture's own panes take a cell from a look, and a pane that lies in it for certain from one that only might. */
  function mark(n, panes, rank) {
    for (const p of panes) {
      const l = p.r * 2, m = Math.max(1, Math.ceil(l / (CELL / 2)));
      for (let i = 0; i <= m; i++) for (const deep of [STEP - CELL / 2, STEP, STEP + CELL / 2]) {
        const x = p.x0 + ((p.x1 - p.x0) * i) / m - p.nx * deep, z = p.z0 + ((p.z1 - p.z0) * i) / m - p.nz * deep, sure = deep === STEP && i > 0 && i < m && !p.blank;
        for (const by of [0, -0.6, 0.6]) { // one near the line between two storeys goes into both
          const c = `${Math.floor(x / CELL)},${Math.floor(z / CELL)},${layerOf(p.y + by)}`, had = cells.get(c), s = rank + (by ? 0 : sure ? 2 : 0.9);
          if (!had || s > had[1]) cells.set(c, [n, s]);
        }
      }
    }
  }
  return {
    put(kit, wall, floor, all) {
      const panes = kit === 'entry' || kit === 'parlour' ? all.filter((p) => p.y < STOREYS[0]) : all; // (homes upstairs keep their curtains)
      if (!panes.length) return true;
      const n = numberOf(kit, wall, floor);
      if (!n) return false;
      mark(n, panes, 1);
      return true;
    },
    /** The panes of picture n (0 the first; src/front-pictures.js): they have that, and no look. up: upstairs; the ground floor comes first. */
    picture(n, panes, up) { mark(MOST_LOOKS + 1 + n, panes, up ? 2.8 : 4); },
    /** What the shader finds for a pane whose middle is there: a number, or 0. */
    found: (x, y, z, nx, nz) => cells.get(`${Math.floor((x - nx * STEP) / CELL)},${Math.floor((z - nz * STEP) / CELL)},${layerOf(y)}`)?.[0] ?? 0,
    /** Which look stands for a room while its picture is not there. 0: none. */
    lookOf(kit, wall, floor) { return numberOf(kit, wall, floor); },
    done() {
      const all = [...cells].map(([c, [n]]) => [...c.split(',').map(Number), n]).sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]), rows = [];
      let last = null;
      for (const [x, z, l, n] of all) if (last && last[1] === z && last[3] === n && last[4] === l && last[0] + last[2] === x) last[2]++; else rows.push((last = [x, z, 1, n, l])); // runs: x, z, how many, which look, which storey
      return { cell: CELL, looks, runs: rows };
    },
  };
}

// ---- in the game -------------------------------------------------------------------------------------------------------
function grid(data, w, h) { // four storeys a cell, whole numbers
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAIntegerFormat, THREE.UnsignedShortType); t.internalFormat = 'RGBA16UI'; t.unpackAlignment = 2; t.needsUpdate = true;
  return t;
}
const nothing = grid(new Uint16Array(4), 1, 1);
export const frontUniforms = { glassFronts: { value: nothing }, glassFrontsAt: { value: new THREE.Vector2(1e6, 1e6) } }; // the grid; the cell its corner is
frontUniforms.glassFrontsAt.value.clone = function clone() { return this; }; // shared by all materials
const hexes = (h) => [0, 2, 4].map((i) => linear(parseInt(h.slice(i, i + 2), 16) / 255));

/** The grid as a texture, and the looks as rows of glassTable: write(row, texel, [r, g, b, a]). Returns how many looks there are. */
export function useFronts(file, write) {
  if (file?.cell !== CELL || !file.runs.length) return 0;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z, n] of file.runs) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + n); z0 = Math.min(z0, z); z1 = Math.max(z1, z + 1); }
  const w = x1 - x0, h = z1 - z0, D = new Uint16Array(w * h * 4);
  for (const [x, z, n, k, l] of file.runs) for (let i = 0; i < n; i++) D[((z - z0) * w + x - x0 + i) * 4 + l] = k;
  const t = grid(D, w, h);
  file.looks.forEach(([kit, wall, floor], i) => { write(i, 0, [Math.max(0, KIT_NAMES.indexOf(kit)), ...hexes(wall)]); write(i, 1, [...hexes(floor), 0]); });
  frontUniforms.glassFronts.value = t; frontUniforms.glassFrontsAt.value.set(x0, z0);
  return file.looks.length;
}
/** write: see useFronts(); pictures(file): told of the list of pictures, before the grid names any. */
export async function loadFronts(write, pictures = null) {
  const get = async (url) => { const res = await fetch(`${import.meta.env?.BASE_URL ?? '/'}${url}`).catch(() => null), type = res?.headers.get('content-type') ?? ''; return res?.ok && type.includes('json') ? res.json() : null; };
  const [file, list] = await Promise.all([get(FRONTS_URL), pictures ? get(LIST_URL) : null]); // without the first every front keeps the room it had, without the second it has one of its kind
  if (list) pictures(list);
  return file ? useFronts(file, write) : 0;
}

export const FRONTS_GLSL = /* glsl */ `
uniform highp usampler2D glassFronts;
uniform vec2 glassFrontsAt;
/** The number of the look the room behind a pane has to have, 0: any, over ${MOST_LOOKS}: the picture of its real room (src/front-pictures.js). at: a point on the glass, V: from the eye to it (length 1), T: along the wall, over: from there to the pane's middle (along the wall, up). */
int frontLook(vec3 at, vec3 V, vec2 T, vec2 over) {
  float y = at.y + over.y;
  int storey = int(y > ${STOREYS[0].toFixed(1)}) + int(y > ${STOREYS[1].toFixed(1)}) + int(y > ${STOREYS[2].toFixed(1)});
  vec2 into = V.xz - T * dot(V.xz, T);
  into /= max(length(into), 1e-4);
  ivec2 c = ivec2(floor((at.xz + T * over.x + into * ${STEP.toFixed(2)}) / ${CELL.toFixed(1)}) - glassFrontsAt), size = textureSize(glassFronts, 0);
  if (c.x < 0 || c.y < 0 || c.x >= size.x || c.y >= size.y) return 0;
  return int(texelFetch(glassFronts, c, 0)[storey]);
}
`;

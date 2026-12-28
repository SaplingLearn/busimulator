// What the made-up room behind a ground-floor window has to look like where the house has a real inside (src/glass-inside.js shows
// that one from close by): the same kind of room, with the same wall and floor colour. So nobody who walks up to a shop sees a
// salon turn into a bicycle shop.
//
// tools/bake_fronts.mjs reads the insides (public/interiors) and writes public/data/fronts.json: a list of looks (kind of room of
// src/room-kits.js, colour of walls and floor) and, on a grid of CELL metres just inside the fronts, which look is where. The game
// makes a small texture of the grid; the walls' shader and the lit windows ask it at the middle of each pane, STEP metres in.
import * as THREE from 'three';
import { KIT_NAMES } from './room-kits.js';

export const CELL = 2, STEP = 1.2;       // m
export const MOST_LOOKS = 255;
export const FRONTS_URL = 'data/fronts.json';
const HIGH = 4.6;                        // m above the sea, so to say: the middle of a pane higher than that is no ground floor

/** Which kit stands for a room, by its name or its use; the first that fits. What is not here keeps the room it has: homes, stores, workshops, stairs. */
const KINDS = [
  [/bicycle|bikes?\b|gear and repair|tyres/, 'bikes'], [/bake|bakery/, 'bakery'], [/noodle|pizza|taqueria|takeaway|take-out|sandwich|burger|counter service/, 'takeaway'],
  [/restaurant|dining|canteen|commons|oyster|grill\b/, 'dining'], [/\bbar\b|pub|bistro|tavern/, 'bistro'], [/cafe|coffee|tea\b/, 'cafe'], [/grocer|pantry shop|market|corner store/, 'grocer'],
  [/barber|salon|nails|hair/, 'salon'], [/cloth|boutique|optician|eyewear|shoes/, 'clothes'], [/books?\b|records?\b|artshop|instruments|guitars/, 'books'],
  [/plants|flower/, 'plants'], [/furniture|showroom|movers|gallery/, 'furnishing'], [/phones|copy|print|parcel|post\b/, 'packets'], [/gym|exercise|movement|training/, 'training'],
  [/bank|teller/, 'tellers'], [/reception|check-in|waiting/, 'reception'], [/library|reading|study/, 'reading'], [/lobby|lounge|atrium|hall\b|foyer/, 'lounge'],
  [/classroom|class\b|seminar|meeting|assembly|lecture/, 'meeting'], [/office|studio|computer|\bpc\b/, 'desks'], [/parking|garage/, 'parking'],
];
const NEVER = /laundry|cellar|bed ?room|triple|double|single|kitchen|living|stair|(?<!corner )store\b|vestibule|bath|washroom|passage|corridor|closet|boiler|workshop|entrance hall/;
/** The kit's name for a room { use, name }, or null. sold: what src/inside-places.js makes of its furniture (kindOf), for a name nobody thought of here. */
const SOLD = { cafe: 'cafe', shop: 'boutique', lobby: 'reception' };
export function kitFor(room, sold = null) {
  const words = `${room.use ?? ''} ${room.name ?? ''}`.toLowerCase();
  if (NEVER.test(words)) return null;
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

/** Where a look belongs, collected: put(kit, wall, floor, ways) for the panes of a room; done() -> what the file holds. */
export function collectLooks() {
  const looks = [], of = new Map(), cells = new Map();
  return {
    put(kit, wall, floor, panes) {
      const hex = (c) => c.map((v) => (srgb(v) >> 5 << 5 | 16).toString(16).padStart(2, '0')).join(''), key = `${kit} ${hex(wall)} ${hex(floor)}`; // (8 steps a colour: rooms that are alike share a look)
      let n = of.get(key);
      if (!n && looks.length < MOST_LOOKS) { looks.push([kit, hex(wall), hex(floor)]); of.set(key, (n = looks.length)); }
      if (!n) { // no number left: the one of its kind that is nearest
        const far = (a, h) => a.reduce((d, v, i) => d + Math.abs(srgb(v) - parseInt(h.slice(i * 2, i * 2 + 2), 16)), 0); let best = Infinity;
        looks.forEach(([k, w, f], i) => { const d = far(wall, w) + far(floor, f); if (k === kit && d < best) { best = d; n = i + 1; } });
        if (!n) return false;
      }
      for (const p of panes) {
        const l = p.r * 2, m = Math.max(1, Math.ceil(l / (CELL / 2)));
        for (let i = 0; i <= m; i++) for (const deep of [STEP - CELL / 2, STEP, STEP + CELL / 2]) {
          const x = p.x0 + ((p.x1 - p.x0) * i) / m - p.nx * deep, z = p.z0 + ((p.z1 - p.z0) * i) / m - p.nz * deep, c = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`, sure = deep === STEP && i > 0 && i < m;
          const had = cells.get(c); if (!had || (sure && !had[1])) cells.set(c, [n, sure]);
        }
      }
      return true;
    },
    done() {
      const all = [...cells].map(([c, [n]]) => [...c.split(',').map(Number), n]).sort((a, b) => a[1] - b[1] || a[0] - b[0]), rows = [];
      let last = null;
      for (const [x, z, n] of all) if (last && last[1] === z && last[3] === n && last[0] + last[2] === x) last[2]++; else rows.push((last = [x, z, 1, n])); // runs: x, z, how many, which look
      return { cell: CELL, looks, runs: rows };
    },
  };
}

// ---- in the game -------------------------------------------------------------------------------------------------------
const nothing = new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat); nothing.needsUpdate = true;
export const frontUniforms = { glassFronts: { value: nothing }, glassFrontsAt: { value: new THREE.Vector2(1e6, 1e6) } }; // the grid; the cell its corner is
frontUniforms.glassFrontsAt.value.clone = function clone() { return this; }; // shared by all materials
const hexes = (h) => [0, 2, 4].map((i) => linear(parseInt(h.slice(i, i + 2), 16) / 255));

/** The grid as a texture, and the looks as rows of glassTable: write(row, texel, [r, g, b, a]). Returns how many looks there are. */
export function useFronts(file, write) {
  if (file?.cell !== CELL || !file.runs.length) return 0;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z, n] of file.runs) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + n); z0 = Math.min(z0, z); z1 = Math.max(z1, z + 1); }
  const w = x1 - x0, h = z1 - z0, D = new Uint8Array(w * h);
  for (const [x, z, n, k] of file.runs) D.fill(k, (z - z0) * w + x - x0, (z - z0) * w + x - x0 + n);
  const t = new THREE.DataTexture(D, w, h, THREE.RedFormat); t.unpackAlignment = 1; t.needsUpdate = true;
  file.looks.forEach(([kit, wall, floor], i) => { write(i, 0, [Math.max(0, KIT_NAMES.indexOf(kit)), ...hexes(wall)]); write(i, 1, [...hexes(floor), 0]); });
  frontUniforms.glassFronts.value = t; frontUniforms.glassFrontsAt.value.set(x0, z0);
  return file.looks.length;
}
export async function loadFronts(write) {
  const res = await fetch(`${import.meta.env?.BASE_URL ?? '/'}${FRONTS_URL}`).catch(() => null), type = res?.headers.get('content-type') ?? '';
  return res?.ok && type.includes('json') ? useFronts(await res.json(), write) : 0; // without the file every front keeps the room it had
}

export const FRONTS_GLSL = /* glsl */ `
uniform highp sampler2D glassFronts;
uniform vec2 glassFrontsAt;
/** The number of the look the room behind a pane has to have, 0: any. at: a point on the glass, V: from the eye to it (length 1), T: along the wall, over: from there to the pane's middle (along the wall, up). */
int frontLook(vec3 at, vec3 V, vec2 T, vec2 over) {
  if (at.y + over.y > ${HIGH.toFixed(1)}) return 0;
  vec2 into = V.xz - T * dot(V.xz, T);
  into /= max(length(into), 1e-4);
  ivec2 c = ivec2(floor((at.xz + T * over.x + into * ${STEP.toFixed(2)}) / ${CELL.toFixed(1)}) - glassFrontsAt), size = textureSize(glassFronts, 0);
  if (c.x < 0 || c.y < 0 || c.x >= size.x || c.y >= size.y) return 0;
  return int(texelFetch(glassFronts, c, 0).r * 255.0 + 0.5);
}
`;

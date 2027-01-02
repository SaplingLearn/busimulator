// Maps of the campus, worked out once at the start from what the game knows (no file, no download):
//
//   lookField   CELL m a pixel: r metres to the kerb line, below 0 on the carriageway (from surface.segs);
//               g metres to a building. Slab joints, gutters, the fading of lanes inside a junction and the shade beside walls
//               come from it, so they lie where the kerbs and walls lie. A straight kerb is exact at any pixel size: the
//               distance is a straight slope across it, which is what the sampler draws between pixels.
//   lookLamps   LAMP_CELL m a pixel: the light of every lamp on the ground, square root of a share of LAMP_MAX; a: the
//               clock.night at which the lamps that light this spot come on.
import { breathe } from './baked.js';
import * as THREE from 'three';
import { free, memory } from './memory.js';
import { baked } from './baked.js';
import { LAND_BOXES, landY } from './land.js';
import { DECK_CELL, DECK_LOW, DECK_MAX, LAMP_MAX, lookUniforms } from './look.js';
import { toWorld } from './frame.js';

const CELL = 1.5, LAMP_CELL = DECK_CELL;
/** Colour of the light, strength on the ground right under the lamp, how far it reaches (m). */
export const LAMP_LIGHT = {
  street: { color: 0xfff0dc, top: 2.3, far: 28 },
  path: { color: 0xffd3a0, top: 1.9, far: 15 },
  platform: { color: 0xf2f2ea, top: 1.3, far: 11 },
};
export const FIELD_KERB = 9, FIELD_WALL = 7;   // m: how far the two reach

/** once: nobody reads the numbers again (the field and the deck are asked by src/drift.js, src/shower.js, src/open-sky.js). */
function texture(name, data, width, height, format, type, once = false) {
  const t = lookUniforms[name].value;
  t.image = { data, width, height };
  t.format = format; t.type = type;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  if (once && memory.room !== 'full') t.onUpdate = () => { t.onUpdate = null; t.image = { data: null, width, height }; free(data); }; // (the graphics card has it)
}

/** footprints: public/data/building-footprints.json. */
export async function bakeFields({ bounds, surface, footprints }) {
  const { minX, maxX, minZ, maxZ } = bounds, w = Math.ceil((maxX - minX) / CELL), h = Math.ceil((maxZ - minZ) / CELL), N = w * h;
  const kerb = new Float32Array(N).fill(FIELD_KERB * FIELD_KERB), side = new Int8Array(N), wall = new Float32Array(N).fill(FIELD_WALL * FIELD_WALL);
  const seg = (dist, sides, ax, az, bx, bz, reach, nx, nz) => { // squares of distances, in metres
    const dx = bx - ax, dz = bz - az, q = 1 / (dx * dx + dz * dz || 1e-9);
    const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - reach - minX) / CELL)), x1 = Math.min(w - 1, Math.ceil((Math.max(ax, bx) + reach - minX) / CELL));
    const z0 = Math.max(0, Math.floor((Math.min(az, bz) - reach - minZ) / CELL)), z1 = Math.min(h - 1, Math.ceil((Math.max(az, bz) + reach - minZ) / CELL));
    for (let r = z0; r <= z1; r++) {
      const pz = (r + 0.5) * CELL + minZ - az;
      for (let c = x0, i = r * w + x0; c <= x1; c++, i++) {
        const px = (c + 0.5) * CELL + minX - ax;
        let t = (px * dx + pz * dz) * q, end = 1; if (t < 0) { t = 0; end = 2; } else if (t > 1) { t = 1; end = 2; }
        const qx = px - t * dx, qz = pz - t * dz, d = qx * qx + qz * qz;
        if (d < dist[i]) { dist[i] = d; if (sides) sides[i] = px * nx + pz * nz >= 0 ? end : -end; }
      }
    }
  };
  // straight neighbours are taken together: a third of the work
  const S = surface?.segs ?? [], done = new Uint8Array(S.length);
  for (let i = 0; i < S.length; i++) {
    if (done[i]) continue;
    await breathe();
    const s = S[i]; let e = s; done[i] = 1;
    for (let n = s.next, g = 0; g < 40 && n >= 0 && !done[n] && s.nx * S[n].nx + s.nz * S[n].nz > 0.99995; g++) { e = S[n]; done[n] = 1; n = e.next; }
    seg(kerb, side, s.ax, s.az, e.bx, e.bz, FIELD_KERB, s.nx, s.nz);
  }
  for (const f of footprints ?? []) for (const ring of f.rings) {
    await breathe();
    let [ax, az] = toWorld(ring[ring.length - 1][0], ring[ring.length - 1][1]);
    for (const p of ring) { const [bx, bz] = toWorld(p[0], p[1]); seg(wall, null, ax, az, bx, bz, FIELD_WALL, 0, 0); ax = bx; az = bz; }
  }
  const px = new Uint16Array(N * 2), half = THREE.DataUtils.toHalfFloat, far = half(FIELD_KERB), inRoad = half(-FIELD_KERB), open = half(FIELD_WALL);
  for (let r = 0, i = 0; r < h; r++) {
    await breathe();
    let sign = 1; // farther than FIELD_KERB from every kerb it is as it was a pixel to the west: nothing was crossed
    for (let c = 0; c < w; c++, i++) {
      if (side[i]) {
        sign = side[i] < 0 ? -1 : 1;
        // nearest to the end of a piece, at a corner, the piece's own side can be the wrong one
        if (side[i] * sign === 2) sign = surface.isRoad((c + 0.5) * CELL + minX, (r + 0.5) * CELL + minZ) ? -1 : 1;
      }
      px[i * 2] = side[i] ? half(sign * Math.sqrt(kerb[i])) : sign < 0 ? inRoad : far;
      px[i * 2 + 1] = wall[i] < FIELD_WALL * FIELD_WALL ? half(Math.sqrt(wall[i])) : open;
    }
  }
  free(kerb); free(wall); free(side);
  texture('lookField', px, w, h, THREE.RGFormat, THREE.HalfFloatType);
  lookUniforms.lookBox.value.set(minX, minZ, 1 / (w * CELL), 1 / (h * CELL));
}

/** How high the bridge decks stand (src/streets/decks.js) and how low the ground lies (src/land.js), on the grid of the lamps. */
export function bakeDecks(bounds, decks) {
  const { data, w, h } = baked('look-deck', () => deckHeights(bounds, decks));
  texture('lookDeck', data, w, h, THREE.RGFormat, THREE.UnsignedByteType);
  lookUniforms.lookDeck.value.unpackAlignment = 1;
}
function deckHeights({ minX, maxX, minZ, maxZ }, decks) {
  const S = LAMP_CELL, w = Math.ceil((maxX - minX) / S), h = Math.ceil((maxZ - minZ) / S), px = new Uint8Array(w * h), seen = new Uint8Array(w * h);
  for (const l of decks?.legs ?? []) for (const p of l.st) {
    const R = Math.max(p.l, p.r) + 6, c0 = Math.max(0, Math.floor((p.x - R - minX) / S)), c1 = Math.min(w - 1, Math.floor((p.x + R - minX) / S)), r0 = Math.max(0, Math.floor((p.z - R - minZ) / S)), r1 = Math.min(h - 1, Math.floor((p.z + R - minZ) / S));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const i = r * w + c; if (seen[i]) continue; seen[i] = 1;
      const x = (c + 0.5) * S + minX, z = (r + 0.5) * S + minZ, up = l.pike || l.slip ? decks.laneY(x, z, 1) : decks.standY(x, z, 0); // (the turnpike's own lamps stand up there, none below)
      px[i] = Math.min(255, Math.max(0, Math.round(up / DECK_MAX * 255)));
    }
  }
  const both = new Uint8Array(w * h * 2);
  for (let i = 0; i < w * h; i++) both[i * 2] = px[i];
  for (const [x0, z0, x1, z1] of LAND_BOXES) for (let r = Math.max(0, Math.floor((z0 - minZ) / S)); r < h && r * S + minZ < z1; r++) for (let c = Math.max(0, Math.floor((x0 - minX) / S)); c < w && c * S + minX < x1; c++) {
    both[(r * w + c) * 2 + 1] = Math.min(255, Math.max(0, Math.round(-landY((c + 0.5) * S + minX, (r + 0.5) * S + minZ) / DECK_LOW * 255)));
  }
  return { data: both, w, h };
}

const LAMP_MOST = 2;  // where many lamps stand close together the light nears this and no more
/** heads: [{ x, y, z, light, thr }], light one of LAMP_LIGHT (or own: the same numbers; facing [x, z]: a wall that shines that way), thr the clock.night at which it comes on. */
export async function bakeLamps({ minX, maxX, minZ, maxZ }, heads) {
  const S = LAMP_CELL, w = Math.ceil((maxX - minX) / S), h = Math.ceil((maxZ - minZ) / S), sum = new Float32Array(w * h * 5), c = new THREE.Color();
  for (const L of heads) {
    await breathe();
    const { color, top, far, facing } = L.own ?? LAMP_LIGHT[L.light], y = Math.max(2.2, L.y - landY(L.x, L.z)), y2 = y * y, f2 = far * far;
    c.setHex(color);
    const x0 = Math.max(0, Math.floor((L.x - far - minX) / S)), x1 = Math.min(w - 1, Math.ceil((L.x + far - minX) / S));
    const z0 = Math.max(0, Math.floor((L.z - far - minZ) / S)), z1 = Math.min(h - 1, Math.ceil((L.z + far - minZ) / S));
    for (let r = z0; r <= z1; r++) for (let q = x0; q <= x1; q++) {
      const dx = (q + 0.5) * S + minX - L.x, dz = (r + 0.5) * S + minZ - L.z, d2 = dx * dx + dz * dz;
      if (d2 > f2) continue;
      const k = y2 / (y2 + d2), i = (r * w + q) * 5;
      let e = top * k * Math.sqrt(k) * (1 - d2 / f2);
      if (facing) e *= Math.max(0, (dx * facing[0] + dz * facing[1]) / Math.sqrt(d2 || 1)); // a lit wall: full straight before it, nothing beside and behind
      sum[i] += c.r * e; sum[i + 1] += c.g * e; sum[i + 2] += c.b * e; sum[i + 3] += e; sum[i + 4] += e * L.thr;
    }
  }
  const px = new Uint8Array(w * h * 4);
  for (let i = 0, a = 0, b = 0; i < w * h; i++, a += 4, b += 5) {
    if (!(i & 4095)) await breathe();
    const e = sum[b + 3], soft = e > 0 ? LAMP_MOST * (1 - Math.exp(-e / LAMP_MOST)) / e : 0;
    const q = i % w; if (!q || q === w - 1 || i < w || i >= w * (h - 1)) { px[a + 3] = 128; continue; } // no light on the rim: everything beyond the map reads it (src/beyond.js)
    for (let k = 0; k < 3; k++) px[a + k] = Math.min(255, Math.round(255 * Math.sqrt(sum[b + k] * soft / LAMP_MAX)));
    px[a + 3] = e > 0 ? Math.round(255 * sum[b + 4] / e) : 128;
  }
  free(sum);
  texture('lookLamps', px, w, h, THREE.RGBAFormat, THREE.UnsignedByteType, true);
}

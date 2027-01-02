// Which of the lit windows (src/citylights-windows.js) have to be drawn. They stand on all sides of every house, up to 1.3 km
// away, and from one place most of them are behind the camera, on a side turned away or behind other houses. They are put in
// order by square of the map and by the way they look, and each such group is drawn or left out as a whole. Pure: the
// test asks it too (tools/test_light_cells.mjs).
import { atOnce } from './baked.js';

export const SQUARE = 32;        // m
const SIDES = 16;                // directions a group is told apart by
const HALF = Math.PI / SIDES + 0.002, COS = Math.cos(HALF), SIN = Math.sin(HALF);

/** Which group quad i of pos (four corners of three numbers each) belongs to: its square, then its side (SIDES: none, it looks up, down or aslant). */
function groupOf(pos, i) {
  const o = i * 12, ux = pos[o + 3] - pos[o], uy = pos[o + 4] - pos[o + 1], uz = pos[o + 5] - pos[o + 2], vx = pos[o + 9] - pos[o], vy = pos[o + 10] - pos[o + 1], vz = pos[o + 11] - pos[o + 2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, flat = Math.hypot(nx, nz), upright = flat > 0 && Math.abs(ny) < flat * 1e-3;
  const side = upright ? ((Math.round((Math.atan2(nz, nx) / (2 * Math.PI)) * SIDES) % SIDES) + SIDES) % SIDES : SIDES;
  const x = Math.floor((pos[o] + pos[o + 6]) / 2 / SQUARE) + 2048, z = Math.floor((pos[o + 2] + pos[o + 8]) / 2 / SQUARE) + 2048;
  return (x * 4096 + z) * (SIDES + 1) + side;
}

/** The order to put n quads in: order[k] is the number of the quad that comes k-th. */
export const orderOf = (pos, n) => atOnce(orderSteps(pos, n));
/** The same, for inSteps() (src/baked.js). */
export function* orderSteps(pos, n) {
  // by group, in a group as they came: both in one number (a group is under 2^29), which sorts without a function to call
  const key = new Float64Array(n), order = new Uint32Array(n), MANY = 2 ** 24;
  for (let i = 0; i < n; i++) { key[i] = groupOf(pos, i) * MANY + i; if ((i & 1023) === 1023) yield; }
  key.sort(); yield;
  for (let i = 0; i < n; i++) order[i] = key[i] % MANY;
  return order;
}

/** The groups of quads that stand in that order: { count, first, size (in quads), ball: x, y, z, r of each, box: least and greatest x, y, z of each, side: x, z the way each looks (0, 0: any) }. */
export const groupsOf = (pos, n) => atOnce(groupSteps(pos, n));
/** The same, for inSteps() (src/baked.js). */
export function* groupSteps(pos, n) {
  const at = []; let last = NaN;
  for (let i = 0; i < n; i++) { const g = groupOf(pos, i); if (g !== last) { at.push(i); last = g; } if ((i & 1023) === 1023) yield; }
  const count = at.length, first = Uint32Array.from(at), size = first.map((f, k) => (k + 1 < count ? at[k + 1] : n) - f);
  const box = new Float32Array(count * 6), ball = new Float32Array(count * 4), side = new Float32Array(count * 2);
  for (let k = 0; k < count; k++) {
    if ((k & 255) === 255) yield;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let c = first[k] * 12, e = (first[k] + size[k]) * 12; c < e; c += 3) {
      x0 = Math.min(x0, pos[c]); x1 = Math.max(x1, pos[c]); y0 = Math.min(y0, pos[c + 1]); y1 = Math.max(y1, pos[c + 1]); z0 = Math.min(z0, pos[c + 2]); z1 = Math.max(z1, pos[c + 2]);
    }
    box.set([x0, y0, z0, x1, y1, z1], k * 6);
    ball.set([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + 0.05], k * 4);
    const s = groupOf(pos, first[k]) % (SIDES + 1), a = (s / SIDES) * 2 * Math.PI;
    if (s < SIDES) side.set([Math.cos(a), Math.sin(a)], k * 2);
  }
  return { count, first, size, box, ball, side };
}

/** May any quad of group k show its front to an eye at x, z? */
export function facesEye(G, k, x, z) {
  const nx = G.side[k * 2], nz = G.side[k * 2 + 1], o = k * 6, B = G.box;
  if (nx === 0 && nz === 0) return true;
  for (let c = 0; c < 4; c++) { // from one corner of its box at least the eye has to lie before a wall that looks that way, or up to HALF beside it
    const dx = x - B[o + (c & 1 ? 3 : 0)], dz = z - B[o + (c & 2 ? 5 : 2)], to = dx * nx + dz * nz;
    if (to > 0 || to * COS + Math.abs(dx * nz - dz * nx) * SIN > -0.01) return true;
  }
  return false;
}

/**
 * The runs of quads to draw, from where the eye is: into starts and counts (in quads); returns how many runs. planes: Float64Array of
 * six planes (x, y, z, w: inside is positive); reach: m; hidden(x, y, z, r) or null; gap: runs with no more quads than that between
 * them are drawn as one (what lies between is out of sight, or turned away and dropped by the graphics card).
 */
export function listCells(G, x, z, planes, reach, hidden, gap, starts, counts) {
  let n = 0, end = -1;
  for (let k = 0; k < G.count; k++) {
    const b = k * 4, bx = G.ball[b], by = G.ball[b + 1], bz = G.ball[b + 2], r = G.ball[b + 3];
    if (Math.abs(bx - x) > reach + r || Math.abs(bz - z) > reach + r || !facesEye(G, k, x, z)) continue;
    let p = 0;
    while (p < 24 && planes[p] * bx + planes[p + 1] * by + planes[p + 2] * bz + planes[p + 3] > -r) p += 4;
    if (p < 24 || (hidden && hidden(bx, by, bz, r))) continue;
    const f = G.first[k];
    if (end >= 0 && f - end <= gap) counts[n - 1] = f + G.size[k] - starts[n - 1]; else { starts[n] = f; counts[n++] = G.size[k]; }
    end = f + G.size[k];
  }
  return n;
}

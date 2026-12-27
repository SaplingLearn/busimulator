// The raised parking deck, the forecourt and the lower garage of the former hotel at 575 Commonwealth Avenue, for
// whoever walks there. Pure: no three.js, no DOM. The numbers are in src/hojo-data.js, worked out by
// tools/hojo_levels.mjs; the lower ground itself (alley, garage floor, ramps) is a part of src/land.js; it is drawn by
// tools/closeup/hojo.py from the same file.
//
//   hojoTop(x, z)             height of the deck, its drives and its steps there; NaN beside them
//   hojoY(x, z, y, low)       where somebody at height y stands: on the deck or on the ground `low` under it. y undefined: the deck
//   hojoFeet(x, y, z)         the height src/collision.js is asked with for somebody on the deck; -1: not on it
//   hojoWalls()               walls, columns, blocks and cars for src/collision.js
//   hojoBoom(focus, dir, want, feet)   how far the camera may go: it stays on the player's side of the deck
//   HOJO_CARS                 [x, z, heading, level] of the parked cars (1 on the deck, 0 below): src/traffic.js draws them
//   onHojo(x, z, pad)         over the plan of the deck, its drives and the ramps, grown by pad: nothing of the street stands or parks there
//
// HEIGHTS IN THE COLLISION WORLD count from the ground a thing stands on (src/land.js), so the garage would share them with
// the street. The deck is kept apart from both: everybody and everything on it is UP metres higher there than it is.

import { HOJO } from './hojo-data.js';
import { landY } from './land.js';

const [X0, Z0, X1, Z1] = HOJO.box, UP = 1.5, ON = 0.5;
const PIECES = HOJO.upper.map(([name, q, [a, b, c]]) => ({ name, q: q.flat(), a, b, c }));
const within = (q, x, z) => { let c = false; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) if ((q[i + 1] > z) !== (q[j + 1] > z) && x < ((q[j] - q[i]) * (z - q[i + 1])) / (q[j + 1] - q[i + 1]) + q[i]) c = !c; return c; };
const boxed = (x, z) => x > X0 && x < X1 && z > Z0 && z < Z1;

export function hojoTop(x, z) {
  if (!boxed(x, z)) return NaN;
  for (let i = 0; i < PIECES.length; i++) { const p = PIECES[i]; if (within(p.q, x, z)) return p.a * x + p.b * z + p.c; }
  return NaN;
}
export function hojoY(x, z, y, low) {
  const top = hojoTop(x, z);
  return top !== top || y === undefined || landY(x, z) > -0.05 || Math.abs(y - top) < Math.abs(y - low) ? top : low; // (no room under it where the ground does not lie lower)
}
export function hojoFeet(x, y, z) { if (y < ON || y > 1.5 || !boxed(x, z)) return -1; const t = hojoTop(x, z); return t === t && Math.abs(y - t) < 0.4 ? y + UP : -1; }

export const HOJO_CARS = HOJO.cars;
const DECK_RING = HOJO.upper[0][1].flat(), RAMPS = Object.values(HOJO.ramps).map((r) => [...r.flatMap((s) => [s[0], s[1]]), ...[...r].reverse().flatMap((s) => [s[2], s[3]])]);
export function onHojo(x, z, pad = 0) {
  if (!boxed(x, z)) return false;
  if (within(DECK_RING, x, z) || hojoTop(x, z) === hojoTop(x, z) || RAMPS.some((q) => within(q, x, z))) return true;
  if (pad) for (let k = 0; k < 8; k++) if (within(DECK_RING, x + Math.cos(k * Math.PI / 4) * pad, z + Math.sin(k * Math.PI / 4) * pad)) return true;
  return false;
}

export function hojoBoom(focus, dir, want, feet) {
  if (!(focus.x > X0 - 45 && focus.x < X1 + 45 && focus.z > Z0 - 45 && focus.z < Z1 + 45)) return want;
  const up = hojoFeet(focus.x, feet, focus.z) >= 0 || feet > ON;
  for (let s = 0.3; s <= want; s += 0.3) {
    const x = focus.x + dir.x * s, y = focus.y + dir.y * s, z = focus.z + dir.z * s, t = hojoTop(x, z);
    if (t !== t) continue;
    if (up ? y < t + 0.3 : y > t - 0.55 && y < t + 0.9) return Math.max(0, s - 0.35);
  }
  return want;
}

export function hojoWalls() {
  const out = [], put = (a, b, base, top, name, pad) => { if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.03 && top > base) out.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], base, top, name: `hotel ${name}`, ...(pad ? { pad } : {}) }); };
  /** One piece of a wall with its foot y0 and top y1: level 1 seen from the deck and from the street beside it, 0 and 2 from the ground it stands on. */
  const piece = (a, b, y0, y1, level, name, pad) => {
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
    let deck = false, street = Infinity;
    for (const s of [-0.5, 0.5]) {
      const x = m[0] + nx * s, z = m[1] + nz * s, t = hojoTop(x, z), over = t === t;
      if (over && t > 0.35 && level === 1) deck = true;
      if (level === 0 ? landY(x, z) < -0.05 || !over : !over || t < 0.65) street = Math.min(street, landY(x, z));
    }
    if (deck) put(a, b, y0 + UP, y1 + UP, name, pad);
    if (street < Infinity) put(a, b, y0 - street, Math.min(y1, level ? 99 : HOJO.soffit) - street, name, pad);
  };
  for (const { k, l, p, y, t } of HOJO.walls) for (let i = 0; i + 1 < p.length; i++) {
    const n = Math.max(1, Math.ceil(Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]) / 3)), at = (f) => [p[i][0] + (p[i + 1][0] - p[i][0]) * f, p[i][1] + (p[i + 1][1] - p[i][1]) * f], h = (f, q) => y[i][q] + (y[i + 1][q] - y[i][q]) * f;
    for (let j = 0; j < n; j++) piece(at(j / n), at((j + 1) / n), Math.min(h(j / n, 0), h((j + 1) / n, 0)), Math.max(h(j / n, 1), h((j + 1) / n, 1)), l, k, t);
  }
  const ring = (q, base, top, name) => q.forEach((a, i) => put(a, q[(i + 1) % q.length], base, top, name));
  const square = (x, z, h) => { const u = [0.9879 * h, 0.1551 * h], v = [-0.1551 * h, 0.9879 * h]; return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => [x + u[0] * s + v[0] * t, z + u[1] * s + v[1] * t]); };
  for (const [x, z, h, foot, top] of HOJO.columns) { if (foot < 0) ring(square(x, z, h), -0.2, HOJO.soffit + UP, 'column'); if (top > 1) ring(square(x, z, h), HOJO.deck + UP, top + UP, 'column'); }
  for (const [name, q] of Object.entries(HOJO.blocks)) { ring(q, -0.2, HOJO.soffit + UP, name); ring(q, HOJO.deck + UP - 0.1, 4.3 + UP, name); }
  for (const q of [HOJO.lobby, ...HOJO.posts]) ring(q, HOJO.deck + UP - 0.1, 4.3 + UP, 'lobby');
  for (const [x, z, h, l] of HOJO.cars) {
    const f = [-Math.sin(h), -Math.cos(h)], s = [-f[1], f[0]], q = [[2.35, 0.93], [2.35, -0.93], [-2.35, -0.93], [-2.35, 0.93]].map(([a, b]) => [x + f[0] * a + s[0] * b, z + f[1] * a + s[1] * b]), y = l ? hojoTop(x, z) + UP : 0;
    ring(q, y, y + 1.4, 'car');
  }
  return out;
}

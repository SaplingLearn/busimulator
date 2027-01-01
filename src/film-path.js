// Where the lens goes in film mode (src/film.js), and how fast: slowly and evenly. Pure but for the ground's shape (src/land.js): tools/test_film.mjs flies every shot under node.
//
//   SHOTS[id] = { name, say, points: [[x, eye, z], ...], look: [[x, y, z], ...], hours: [from, to], ... }
//     points   metres, x to the east, z to the SOUTH; eye: metres over the ground there (the ground is asked at these points only, so that no kerb shakes the picture)
//     look     what the lens looks at meanwhile, y over the height of the avenue; hours: what the clock says at the first and the last picture
//     day      0 a Sunday; 3 unless it says something else. train: { dir, s, at }: a tram is at chainage s (src/transit-data.js) that many seconds after the start
//     fov      degrees from top to foot, where it is not FILM.fov
//     rain     how much falls (null: what the hour brings). In winter the hour always decides: then it snows
//   layShot(shot, groundAt) -> { long, pose(u, out), hoursAt(u) }     u 0..1; out: { x, y, z, lx, ly, lz }
//   spotShot(spot, { ground, free }) -> a shot from a link to a spot: a few steps ahead as far as there is room, else a slow look round
//
// Before a place gets a shot: never through a wall, nor nearer than CLEAR to one; over no road; no turn that makes one dizzy; the seal in the plaza's paving
// is not in the picture (the lens looks over it: these pictures are for sharing); and THE SIGN OVER KENMORE
// STANDS IN NONE of them (the owner has not said yet whether it may). The test knows all of that.
import { footing } from './land.js';

export const FILM = { width: 1080, height: 1920, fps: 30, seconds: 10, fov: 74, ease: 0.8 }; // fov: from top to foot; upright that is 46 degrees from side to side
export const CLEAR = 0.6;           // m to the nearest wall, post or tree at the height of the lens
export const STEPS = { most: 7, least: 2.5, eye: 1.7, round: 34 }; // a spot: m ahead at most, and at least or it looks round instead (degrees)

export const SHOTS = {
  lights:  { name: 'The lights come on', say: 'The chapel, from the afternoon into the night', hours: [15.5, 21], rain: 0, points: [[80.7, 2.1, -34.2], [81.35, 2.1, -38.3]], look: [[84.77, 14.6, -59.94], [84.77, 11.8, -59.94]] },
  plaza:   { name: 'The plaza', say: 'Past the sculpture before the chapel, at noon', hours: [12.6, 12.9], fov: 66, points: [[66, 1.9, -34.4], [79, 1.9, -33]], look: [[84.1, 15, -56]] },
  bend:    { name: 'The bend', say: 'A tram leans into the bend', hours: [9.2, 9.4], fov: 56, train: { dir: 1, s: 2190, at: 5 }, points: [[-1400, 1.7, -224], [-1407, 1.7, -219.5]], look: [[-1390.6, 4.6, -237.9], [-1401.6, 4.6, -238.4], [-1412.5, 4.6, -237.9], [-1422.8, 4.6, -234.5], [-1431.2, 4.6, -227.7]] },
  books:   { name: 'The stack of books', say: 'The tower in the low sun', hours: [17, 18.1], rain: 0, points: [[259, 2.7, 45.7], [270, 2.7, 47.3]], look: [[376, 34, 0]] },
  landing: { name: 'Sunset on the river', say: 'From the path at the river', hours: [17.6, 18.9], rain: 0, points: [[702, 2, -147.6], [690, 2, -153]], look: [[590, 2, -181]] },
  shower:  { name: 'After the shower', say: 'Rain in the low sun, and a rainbow', hours: [18.3, 18.55], rain: 1, points: [[140, 2.1, -15.1], [150.5, 2.1, -13.4]], look: [[340, 62, 6]] },
};

const curve = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
/** The point at t (0..1) of a curve through all of them. */
function along(list, t, out) {
  const n = list.length - 1; if (!n) { out[0] = list[0][0]; out[1] = list[0][1]; out[2] = list[0][2]; return out; }
  const i = Math.min(n - 1, Math.floor(t * n)), k = t * n - i, b = list[i], c = list[i + 1];
  for (let j = 0; j < 3; j++) { const a = i ? list[i - 1][j] : 2 * b[j] - c[j], d = i + 2 <= n ? list[i + 2][j] : 2 * c[j] - b[j]; out[j] = curve(a, b[j], c[j], d, k); }
  return out;
}
/** The way made by the share u of the time: the speed grows for `r` of it, holds, and dies away again. */
export const eased = (u, r) => { const v = 1 / (1 - r); return u <= 0 ? 0 : u >= 1 ? 1 : u < r ? (v * u * u) / (2 * r) : u > 1 - r ? 1 - (v * (1 - u) * (1 - u)) / (2 * r) : v * (u - r / 2); };
const soft = (t) => t * t * (3 - 2 * t);

export function layShot(shot, groundAt = () => 0) {
  const P = shot.points.map(([x, eye, z]) => [x, groundAt(x, z) + eye, z]), L = shot.look, N = 64 * Math.max(1, P.length - 1), far = new Float64Array(N + 1), a = [0, 0, 0], b = [0, 0, 0];
  along(P, 0, a); for (let i = 1; i <= N; i++) { along(P, i / N, b); far[i] = far[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); a[0] = b[0]; a[1] = b[1]; a[2] = b[2]; }
  const long = far[N], r = FILM.ease / (shot.seconds ?? FILM.seconds), [from, to] = shot.hours;
  /** Which t of the curve is so many metres along it: even steps, however the points lie. */
  const at = (m) => { if (!long) return 0; let lo = 0, hi = N; while (hi - lo > 1) { const k = (lo + hi) >> 1; if (far[k] <= m) lo = k; else hi = k; } return (lo + (far[hi] > far[lo] ? (m - far[lo]) / (far[hi] - far[lo]) : 0)) / N; };
  return {
    long, hoursAt: (u) => from + (to - from) * soft(Math.min(1, Math.max(0, u))),
    pose(u, out = {}) { const e = eased(u, r); along(P, at(e * long), a); along(L, e, b); out.x = a[0]; out.y = a[1]; out.z = a[2]; out.lx = b[0]; out.ly = b[1]; out.lz = b[2]; return out; },
  };
}

/** May the lens of a clip from a spot go there, y the ground's height: room for it, and neither road nor rails. */
export const roomy = (solid, places, x, y, z) => { const f = footing(x, y, z); return solid.isFree(x, z, CLEAR, f + 0.3, f + STEPS.eye + 0.3) && places.roadClear(x, z) > 0.4 && places.railSlack(x, z) > 0.4; };

/**
 * A shot from the place a link to a spot leads to (src/here.js): the lens goes a few steps the way one looks there, as far as there is room and no
 * road; where there is none it stays and looks slowly round. ground(x, z, from): the height; free(x, y, z): may the lens be there, y the ground's?
 */
export function spotShot({ x, y, z, yaw }, { ground, free, hours }) {
  const dx = -Math.sin(yaw), dz = -Math.cos(yaw), eye = STEPS.eye, far = 30, up = y + eye + far * 0.13; let long = 0, h = y; // (upright a level look would be half paving)
  for (let s = 0.2; s <= STEPS.most + 1e-9; s += 0.2) { const g = ground(x + dx * s, z + dz * s, h); if (Math.abs(g - h) > 0.25 || !free(x + dx * s, g, z + dz * s)) break; h = g; long = s; }
  const to = (turn, d = far) => [x - Math.sin(yaw + turn) * d, up, z - Math.cos(yaw + turn) * d], half = (STEPS.round / 2) * (Math.PI / 180);
  const same = { name: 'Your spot', say: 'The place your link leads to', hours, from: y };
  return long >= STEPS.least ? { ...same, points: [[x, eye, z], [x + dx * long, eye, z + dz * long]], look: [to(0, far + long)] } : { ...same, points: [[x, eye, z]], look: [to(half), to(0), to(-half)] };
}

// The arithmetic of the photo mode (src/photo-mode.js): how large a picture is, what of the window it shows, and where the
// lens may go. Pure: no three.js, no DOM (tools/test_photo.mjs).
//
//   SHAPES                               the shapes a picture can have: { id, name, ratio (width over height) }
//   shotSize(preset, shape, most)        { width, height } in pixels: as many as the preset's picture has, in the shape's ratio, no side over `most`
//   smaller(preset)                      the next smaller preset, null under the smallest
//   frameOf(width, height, ratio)        { x, y, width, height }: the part of a window that gets into the picture, always its middle
//   shotFov(fov, window, ratio)          the upright angle (degrees) of a picture that shows exactly that part. window: width over height
//   asideAngle(k, fov, ratio)            by how much the lens looks past the player so that they stand k (-1 to 1) beside the middle
//   keepLens(want, last, world, out)     where the lens really goes when the hand would have it at `want`

/** Pixels of the picture by quality preset: about 180 MB on the graphics card for the largest of the usual ones, while it is taken. */
export const SIZES = { low: [1600, 900], medium: [1920, 1080], high: [2560, 1440], ultra: [3840, 2160] };
const ORDER = ['low', 'medium', 'high', 'ultra'];
export const SHAPES = [
  { id: 'wide', name: 'Wide', ratio: 16 / 9 },
  { id: 'square', name: 'Square', ratio: 1 },
  { id: 'tall', name: 'Tall', ratio: 4 / 5 },
  { id: 'story', name: 'Phone', ratio: 9 / 16 },
];
export const LENS = {
  near: 1.2, far: 12,         // m from the player: how close and how far the boom goes, and how far the lens may be moved away
  low: 0.35, high: 12,        // m over the ground there; upwards also over the player's, who may stand on a bridge
  fov: [24, 70],              // degrees upright in the window
  aside: 0.72,                // of half the picture's width: how far beside the middle the player can stand
  step: 0.2,                  // m between two looks along the lens' way
  deck: 1.1, gap: 0.3,        // m: how thick a bridge's deck is at most, and what is kept from it
};
const RAD = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const smaller = (preset) => ORDER[ORDER.indexOf(preset) - 1] ?? null;

export function shotSize(preset, shape, most = 4096) {
  const [w, h] = SIZES[preset] ?? SIZES.medium, ratio = (SHAPES.find((s) => s.id === shape) ?? SHAPES[0]).ratio;
  let width = Math.sqrt(w * h * ratio), height = width / ratio;
  const k = Math.min(1, most / Math.max(width, height)); width *= k; height *= k;
  return { width: Math.max(2, 2 * Math.floor(width / 2 + 1e-6)), height: Math.max(2, 2 * Math.floor(height / 2 + 1e-6)) }; // even: the half-size passes take exactly half
}

export function frameOf(width, height, ratio) {
  const w = Math.min(width, height * ratio), h = w / ratio;
  return { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h };
}
/** A picture narrower than the window has its whole height; a wider one has its whole width, and less of the height. */
export const shotFov = (fov, window, ratio) => (ratio <= window ? fov : (2 * Math.atan((Math.tan((fov * RAD) / 2) * window) / ratio)) / RAD);

export const asideAngle = (k, fov, ratio) => Math.atan(clamp(k, -1, 1) * LENS.aside * Math.tan((fov * RAD) / 2) * ratio);

const at = { x: 0, y: 0, z: 0 };
/**
 * want, last: { x, y, z }, where the hand would have the lens, and where it was in the last picture (a good place). world:
 *   player { x, y, z, feet }  where the lens turns round: it stays within LENS.far of it; the height the player stands at
 *   ground(x, z, from)        height of the ground there; where there is more than one (a bridge), the one nearest to `from`
 *   inside(x, z)              inside the border of the player's world?
 *   solid(x, y, z)            in a building?
 * It goes there if the straight way is free, else as far along one side as it can, else it stays. out: takes the place.
 */
export function keepLens(want, last, world, out = { x: 0, y: 0, z: 0 }) {
  const c = world.player;
  let dx = want.x - c.x, dy = want.y - c.y, dz = want.z - c.z; const d = Math.hypot(dx, dy, dz), k = d > LENS.far ? LENS.far / d : 1; dx *= k; dy *= k; dz *= k;
  const x = c.x + dx, y = c.y + dy, z = c.z + dz;
  if (goes(last, x, y, z, world, out) || goes(last, x, y, last.z, world, out) || goes(last, last.x, y, z, world, out) || goes(last, last.x, y, last.z, world, out) || goes(last, x, last.y, z, world, out)) return out;
  out.x = last.x; out.y = last.y; out.z = last.z; return out;
}
/** Is there a free way from `a` to that place? Then it is in `out`, as high over the ground as the lens has to be. */
function goes(a, x, y, z, w, out) {
  const n = Math.max(1, Math.ceil(Math.hypot(x - a.x, y - a.y, z - a.z) / LENS.step)), c = w.player; let from = a.y;
  for (let i = 1; i <= n; i++) {
    const t = i / n; at.x = a.x + (x - a.x) * t; at.z = a.z + (z - a.z) * t;
    if (!w.inside(at.x, at.z)) return false;
    let g = w.ground(at.x, at.z, from); if (g > from) g = w.ground(at.x, at.z, from - 4); // (a deck over the lens is no ground under it)
    if (g > from) return false;
    at.y = clamp(a.y + (y - a.y) * t, g + LENS.low, Math.max(g, c.feet ?? g) + LENS.high);
    const over = w.ground(at.x, at.z, at.y + 3); if (over > g + 0.6 && at.y > over - LENS.deck - LENS.gap && at.y < over + LENS.gap) return false; // in a deck
    if (w.solid(at.x, at.y, at.z)) return false;
    from = at.y;
  }
  if (Math.hypot(at.x - c.x, at.y - c.y, at.z - c.z) > LENS.far + 1e-6) return false; // (a slope has lifted it)
  out.x = at.x; out.y = at.y; out.z = at.z; return true;
}

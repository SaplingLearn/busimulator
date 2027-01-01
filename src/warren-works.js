// Where people walk past Warren Towers while it is a building site: tools/bake_roadnet.mjs lays the mapped footways so.
//
// The works themselves are drawn by tools/closeup/warren_works.py (sources: refs/survey/warren-today.md). A covered
// walkway stands on the avenue's pavement, its outer posts 3.7 m from the wall; scaffold stands before both ends of the house.
// The map's footways run through those posts, so here they are led between posts and wall, and round the scaffold's legs.
// When the site is cleared (FRONT = 'new' over there), set WALKWAY to false and run `npm run roadnet`.
export const WALKWAY = true;

// The house's frame: u metres from its west corner along the avenue, o metres out from the wall toward the avenue.
const A = [206.92, 43.48], EU = [0.98684, 0.16147], N = [EU[1], -EU[0]];
const LENGTH = 166, BACK = -35;
const to = ([x, z]) => [(x - A[0]) * EU[0] + (z - A[1]) * EU[1], (x - A[0]) * N[0] + (z - A[1]) * N[1]];
const from = (u, o) => [A[0] + EU[0] * u + N[0] * o, A[1] + EU[1] * u + N[1] * o];

// For each side: the axis it runs along (0: u, 1: o), the strip in which the map has its footway, and the line to walk instead.
const SIDES = [
  { along: 0, strip: [2.6, 4.3], line: [[1.5, 2.2], [156, 2.2], [160, 3.05], [165.4, 3.05]] }, // the avenue, under the deck
  { along: 1, strip: [-2.2, 0.2], line: [[-37.4, -1.2], [-36.6, -1.2], [-18, -1.28], [1.2, -1.42]] }, // Cummington Mall West: between scaffold and kerb
  { along: 1, strip: [LENGTH + 0.6, LENGTH + 2.6], line: [[-34, LENGTH + 2.2], [1.2, LENGTH + 2.2]] }, // Hinsdale Mall
];
// where the footways of two sides meet before a corner, clear of the walkway's last post: [u, o], within 1.4 m
const CORNERS = [[-1.7, 3.2], [LENGTH + 2.4, 3.6]];

/** A footway of the map ([[x, z], ...]) as it runs while the works stand. */
export function pastWarren(pts) {
  if (!WALKWAY) return pts;
  let q = pts.map(to), moved = false;
  if (!q.some(([u, o]) => u > -4 && u < LENGTH + 4 && o > BACK - 30 && o < 8)) return pts;
  q = q.map((p) => {
    const c = CORNERS.find((k) => Math.hypot(k[0] - p[0], k[1] - p[1]) < 1.6);
    if (c) moved = true;
    return c ?? p;
  });
  for (const { along: a, strip, line } of SIDES) {
    const c = 1 - a, l0 = line[0][0], l1 = line.at(-1)[0];
    const inside = (p) => p[c] >= strip[0] && p[c] <= strip[1];
    const across = (s) => { let k = 1; while (k < line.length - 1 && line[k][0] < s) k++; const [s0, v0] = line[k - 1], [s1, v1] = line[k]; return v0 + ((v1 - v0) * (s - s0)) / (s1 - s0); };
    const next = [], point = (s, v) => (a ? [v, s] : [s, v]);
    q.forEach((p, i) => {
      const r = q[i + 1], along = (e) => e && inside(e) && Math.abs(e[a] - p[a]) > 10 && Math.min(e[a], p[a]) < l1 && Math.max(e[a], p[a]) > l0;
      const mine = inside(p) && (along(r) || along(q[i - 1]));
      next.push(mine && p[a] > l0 && p[a] < l1 ? point(p[a], across(p[a])) : p);
      if (!mine || !along(r)) return;
      moved = true;
      const lo = Math.min(p[a], r[a]) + 0.3, hi = Math.max(p[a], r[a]) - 0.3, mid = line.filter(([s]) => s > lo && s < hi);
      for (const [s, v] of p[a] < r[a] ? mid : mid.reverse()) next.push(point(s, v));
    });
    // a short link that ends on the moved line (the way to a crossing) follows it
    q = a ? next : next.map((p) => (next.length === 2 && inside(p) && p[a] > l0 && p[a] < l1 ? point(p[a], across(p[a])) : p));
    if (!a && next.length === 2 && q.some((p, i) => p !== next[i])) moved = true;
  }
  return moved ? q.map((p) => from(...p)) : pts;
}

/** What hangs under the covered walkway's deck (braces, beams and lamps from 2.62 m up) is too thin to stop the camera and too much to see past: for
 *  the camera (src/world-start.js) a ceiling below it, two triangles that look down. SHED in tools/closeup/warren_works.py: 3.7 m deep. Nothing is
 *  drawn there, so it does not count as the room round the lens (`bare` in src/camera-way.js): the picture would begin so close to it that a post
 *  of the walkway beside the camera, 7 cm wide, stood before a third of the view. */
export function shedRoof() {
  if (!WALKWAY) return new Float32Array(0);
  const y = 2.6, [a, b, c, d] = [[0, 0], [LENGTH, 0], [LENGTH, 3.9], [0, 3.9]].map(([u, o]) => { const [x, z] = from(u, o); return [x, y, z]; });
  return Float32Array.from([a, c, b, a, d, c].flat());
}

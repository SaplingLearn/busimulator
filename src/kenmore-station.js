// Kenmore station above ground, the part that is not in the building model (that is
// tools/closeup/kenmore_station.py, with the sources in refs/survey/kenmore-station.md):
//
//   stationGlass(G, rgb)   the clear glass: canopy, railings round the stair pits, the elevator's shaft. It goes
//                          into the see-through mesh of src/transit.js, so it costs no draw call
//   OPENINGS               the three stair pits as quads at y = 0: src/transit.js opens the ground over them, like
//                          over its own cut. The model has their steps and walls; gates keep the player out
//   LAMPS                  the pendants under the canopy, for src/citylights.js
//   stationShut(ax, az, bx, bz)   does this walking line end in a closed stair or run through the vent box?
//   onStationWalk(x, z)   where a corner of the map's line along the platform belongs, for src/roadnet.js
//
// Pure, no three.js. World metres (x east, z south). nf, crest, onGlass and the pits repeat the generator's: change both.

const E0 = 950.3, PITCH = 4.88, RIB0 = 949.3, RIBS = 9, GLASS_E = [948, 991.7], ROWS = 9;
const nf = (e) => -127.8 + (0.2 * (e - E0)) / PITCH;
const crest = (e) => { const t = (e - E0) / PITCH; return [-121.75 + 0.867 * t, 4.55 + 0.33 * t]; };
/** World point on the canopy's glass at angle a (0 at its foot), `off` along the outward normal. */
function onGlass(e, a, off = 0) {
  const [n1, y1] = crest(e), w = n1 - nf(e) + 0.7, h = y1 - 0.8, dn = -h * Math.cos(a), dy = w * Math.sin(a), k = off / Math.hypot(dn, dy);
  return [e, 0.8 + h * Math.sin(a) + dy * k, -(n1 + 0.7 - w * Math.cos(a) + dn * k)];
}
const tip = (e) => Math.acos(0.7 / (crest(e)[0] - nf(e) + 0.7));
const low = (e) => Math.asin((1.2 + (0.7 * (e - 948)) / 43.7 - 0.8) / (crest(e)[1] - 0.8));

// mouth, far end, south, north (E, E, N, N)
const ESCALATOR = [966.4, 975.6, -125.9, -124.5], STAIR = [984.6, 977.6, -125.4, -124.0];
/** A quad from its middle top step (e, n), the way down (de, dn), half its width and its length. */
const run = (e, n, de, dn, half, L) => {
  const at = (u, v) => [e + de * u - dn * v, -(n + dn * u + de * v)];
  return [at(0, -half), at(L, -half), at(L, half), at(0, half)];
};
const well = ([a, b, s, n]) => [[a, -s], [b, -s], [b, -n], [a, -n]];
export const OPENINGS = [well(ESCALATOR), well(STAIR), run(968.55, -110.25, -0.987, -0.162, 1, 4.2), run(982.35, -79.4, -0.937, -0.348, 1.05, 2.74)];

export const LAMPS = Array.from({ length: RIBS }, (_, i) => { const e = RIB0 + PITCH * i, [n, y] = crest(e); return { x: e, y: y - 0.76, z: -(n - 0.55) }; });

export function stationGlass(G, rgb) {
  const pane = rgb(0xa9cbc7, 0.38), under = rgb(0x5a9689, 0.5), edge = rgb(0x6fa598, 0.66), rail = rgb(0xb4d2cd, 0.26), shaft = rgb(0xa9c4c2, 0.3);
  const quad = (a, b, c, d, col) => G.quad(a, b, c, d, col);
  // the canopy: sheets from rib to rib in nine rows, each lapping over the one below it, a slim green fin under every joint.
  // (the sheets have to show against the sky, more than their joints: else the roof is a row of loose bands)
  const es = [GLASS_E[0]]; for (let i = 0; i < RIBS; i++) es.push(RIB0 + PITCH * i); es.push(GLASS_E[1]);
  const at = (e, r, off) => onGlass(e, low(e) + ((tip(e) - low(e)) * r) / ROWS, off);
  for (let i = 0; i + 1 < es.length; i++) {
    const a = es[i] + 0.012, b = es[i + 1] - 0.012;
    for (let r = 0; r < ROWS; r++) {
      quad(at(a, r - 0.06, 0.05), at(b, r - 0.06, 0.05), at(b, r + 1, 0), at(a, r + 1, 0), pane);
      quad(at(a, r - 0.06, 0.055), at(b, r - 0.06, 0.055), at(b, r - 0.02, 0.055), at(a, r - 0.02, 0.055), edge); // the sheet's own green edge
    }
    for (let r = 0; r <= ROWS; r++) { const q = Math.min(r, ROWS - 0.04); quad(at(a, q, -0.02), at(b, q, -0.02), at(b, q, -0.12), at(a, q, -0.12), under); }
    if (i) for (let r = 0; r < ROWS; r++) quad(at(a - 0.035, r, 0.03), at(a + 0.011, r, 0.03), at(a + 0.011, r + 1, 0.03), at(a - 0.035, r + 1, 0.03), edge); // where two sheets meet over a rib
  }
  // glass standing on the low black walls: behind the platform and round the pits
  const wall = (p, q, y0, y1, col) => { // p, q: [E, N]; cut into sheets of about 1.5 m
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / 1.5)), g = 0.012 / L;
    const P = (t, y) => [p[0] + (q[0] - p[0]) * t, y, -(p[1] + (q[1] - p[1]) * t)];
    for (let k = 0; k < n; k++) quad(P(k / n + g, y0), P((k + 1) / n - g, y0), P((k + 1) / n - g, y1), P(k / n + g, y1), col);
  };
  const e0 = GLASS_E[0] + 0.3, e1 = GLASS_E[1] - 0.9;
  wall([e0, nf(e0) + 0.85], [e1, nf(e1) + 0.85], 0.45, 1.1, rail);
  wall([991, -126.2], [996, -126.2], 0.45, 1.1, rail);
  for (const [m, f, s, n] of [ESCALATOR, STAIR]) { const d = Math.sign(f - m); wall([m, n + 0.1], [f + d * 0.12, n + 0.1], 0.45, 1.1, rail); wall([f + d * 0.12, n + 0.1], [f + d * 0.12, s - 0.02], 0.45, 1.1, rail); }
  // the elevator house's shaft: five rows of panes, open where the door stands
  const [g0, g1, gs, gn] = [996.4, 999.8, -124.0, -122.9], H = 5.7 / 5;
  for (let r = 0; r < 5; r++) {
    const y0 = Math.max(0.1, r * H + 0.012), y1 = (r + 1) * H - 0.012, P = (e, n, y) => [e, y, -n];
    for (const e of [g0, g1]) quad(P(e, gs, y0), P(e, gn, y0), P(e, gn, y1), P(e, gs, y1), shaft);
    for (const [a, b] of [[g0, g0 + 0.85], [g0 + 0.87, g1 - 0.87], [g1 - 0.85, g1]]) if (r > 2 || a === g0 || b === g1) quad(P(a, gn, y0), P(b, gn, y0), P(b, gn, y1), P(a, gn, y1), shaft);
  }
  quad([g0, 5.7, -gs], [g1, 5.7, -gs], [g1, 5.7, -gn], [g0, 5.7, -gn], shaft);
}

// where a walking line of the map would lead into something that is closed here (x0, z0, x1, z1)
const box = (e0, e1, n0, n1) => [e0, -n1, e1, -n0];
const SHUT = [
  box(966.1, 976, -126.6, -123.95), box(977.3, 984.9, -126.1, -123.55), // the two pits under the canopy
  box(996.2, 1000, -126.2, -122.7),                                      // the elevator house
  box(963.6, 969.1, -112.4, -109),                                       // the stair on the lawn
  box(976.5, 982.8, -82.5, -78.2),                                       // the stair on Beacon Street
  box(978.4, 981.8, -152.1, -148.3), box(982.6, 986.4, -156, -151.8),    // the elevator and the way in at the hotel
  box(994.6, 999.8, -113.4, -109.1),                                     // the vent box
];
export function stationShut(ax, az, bx, bz) {
  if (Math.min(ax, bx) > 1002 || Math.max(ax, bx) < 960) return false;
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.3));
  for (let k = 0; k <= n; k++) { const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n; if (SHUT.some((b) => x > b[0] && z > b[1] && x < b[2] && z < b[3])) return true; }
  return false;
}

// The map's walking line along the platform (x, z), and the same corners half a metre behind the kerb: the busway is
// drawn 1.4 m wider than it is, so the line as mapped runs on its roadway, and people walked among the buses. The first
// corner is the end of the way over from the west: it goes onto the island's tip, past the planter.
const WALK = [
  [931.7, 126.3, 934, 128.5], [949, 122.7, 949, 124.75], [966.4, 122.3, 966.4, 123.65], [978.6, 122.1, 978.6, 123.15],
  [997.9, 121.7, 997.9, 122.15],
];
export function onStationWalk(x, z) {
  for (const w of WALK) if (Math.abs(x - w[0]) < 0.05 && Math.abs(z - w[1]) < 0.05) return [w[2], w[3]];
  return null;
}

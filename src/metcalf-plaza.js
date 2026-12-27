// The brick plaza before 580 to 596 Commonwealth Avenue, in front of the science center: two long raised beds with big trees by
// the avenue, four stepped lawns in pale concrete walls with seats let into their long sides, two small beds and a grid of
// trees in pale slabs at the east side, the sculpture on its block in the very middle, lamps, bins and bikes.
// Here is what does not stand up: the plan, the paving (drawn by src/markings.js), trees (src/trees-landscape.js), seats
// (src/people-places.js). Walls, seats and soil are built from the same PLAN in tools/closeup/metcalf_plaza.py, joints, slats
// and tufts of grass in tools/streets/parts/metcalf_plaza.mjs. World metres, x east, z south; pure.
// Sources, the build sheet and what is not known: refs/survey/metcalf-plaza.md.

/** The plan in its own frame: u along the plaza to the east, v away from the avenue, from the point `o`. Strict JSON inside: read by
 *  tools/closeup/metcalf_plaza.py too. Heights in metres over the paving.
 *  stepped   three boxes each 2 x half, set off by `step` from one to the next; [middle u, v, way of the steps in v]
 *  beds      [u0, u1, v0, v1]; mound: height of the soil in the middle */
export const PLAN = {
  "o": [590, 119.3], "turn": 9.0,
  "stepped": { "at": [[-9.1, 0.8, -1], [16.05, 0.93, 1], [-9.1, 16.67, 1], [16.05, 16.77, -1]], "half": [2.9, 2.48], "step": [4.9, 1.2],
    "wall": 0.8, "top": 0.71, "seat": 0.45, "deep": 0.45, "corner": 0.75, "mound": [0.73, 0.71, 0.92, 0.74] },
  "beds": [
    { "id": "west", "box": [-19.75, 1.2, -13.15, -6.6], "wall": 0.36, "top": 0.5, "mound": 0.6 },
    { "id": "east", "box": [6.0, 22.85, -12.95, -6.5], "wall": 0.36, "top": 0.48, "mound": 0.67 },
    { "id": "small", "box": [31.0, 35.3, -12.8, -9.7], "wall": 0.3, "top": 0.46, "mound": 0.45 }
  ],
  "corner": { "ring": [40.98, -12.98, 47.5, -12.71, 44.85, -10.26, 41.09, -10.37], "wall": 0.3, "top": 0.34, "mound": 0.33 },
  "slats": [7.6, 22.1]
};
const C = Math.cos((PLAN.turn * Math.PI) / 180), S = Math.sin((PLAN.turn * Math.PI) / 180);
/** [x, z] of the point (u, v) of the plan. */
export const at = (u, v) => [PLAN.o[0] + u * C - v * S, PLAN.o[1] + u * S + v * C];
export const ALONG = [C, S];
const boxRing = ([u0, u1, v0, v1]) => [...at(u0, v0), ...at(u1, v0), ...at(u1, v1), ...at(u0, v1)];

/** The twelve corners [u, v] of a stepped lawn's wall, grown by d. */
export function steppedOutline([cu, cv, way], d = 0) {
  const { half: [hu, hv], step: [su, sv] } = PLAN.stepped, B = [-1, 0, 1].map((k) => [cu + k * su - hu - d, cu + k * su + hu + d, cv + k * way * sv - hv - d, cv + k * way * sv + hv + d]);
  // north side from west to east, south side back: a step lies at the edge of the box that reaches farther out there
  const out = [], N = (i, j) => (B[j][2] < B[i][2] ? B[j][0] : B[i][1]), Z = (i, j) => (B[j][3] > B[i][3] ? B[j][0] : B[i][1]);
  out.push([B[0][0], B[0][2]], [N(0, 1), B[0][2]], [N(0, 1), B[1][2]], [N(1, 2), B[1][2]], [N(1, 2), B[2][2]], [B[2][1], B[2][2]]);
  out.push([B[2][1], B[2][3]], [Z(1, 2), B[2][3]], [Z(1, 2), B[1][3]], [Z(0, 1), B[1][3]], [Z(0, 1), B[0][3]], [B[0][0], B[0][3]]);
  return out;
}
/** The seats let into the long sides: { a, b: its ends on the outside of the wall [u, v], out: -1 to the avenue, 1 away from it }. A block of the
 *  wall stays at every outer corner; the inner end runs up to the step. */
export function steppedSeats(p) {
  const o = steppedOutline(p), k = PLAN.stepped.corner, seats = [];
  for (const [i, out] of [[0, -1], [2, -1], [4, -1], [6, 1], [8, 1], [10, 1]]) {
    const [a, b] = [o[i], o[i + 1]].sort((p, q) => p[0] - q[0]), j = (n) => o[(n + 12) % 12];
    // the end is an outer corner where the outline goes on away from the seat's side
    const outer = (e, n) => (n[1] - e[1]) * out < 0, [pa, pb] = o[i][0] < o[i + 1][0] ? [j(i - 1), j(i + 2)] : [j(i + 2), j(i - 1)];
    seats.push({ a: [a[0] + (outer(a, pa) ? k : 0), a[1]], b: [b[0] - (outer(b, pb) ? k : 0), b[1]], out });
  }
  return seats;
}
const flat = (r) => r.flatMap(([u, v]) => at(u, v));
/** Everything raised, as src/raised-beds.js wants it: [height of the soil, outline x, z, ...]. */
export const METCALF_BEDS = [
  ...PLAN.stepped.at.map((p, i) => [PLAN.stepped.mound[i], ...flat(steppedOutline(p))]),
  ...PLAN.beds.map((b) => [b.mound, ...boxRing(b.box)]),
  [PLAN.corner.mound, ...at(...PLAN.corner.ring.slice(0, 2)), ...at(...PLAN.corner.ring.slice(2, 4)), ...at(...PLAN.corner.ring.slice(4, 6)), ...at(...PLAN.corner.ring.slice(6))],
];
const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };

/** The paved ground from the sidewalk to the walls (it runs on under the buildings and over the side street's kerb, neither is seen). It
 *  begins behind the avenue's sidewalk, whose brick is the business of src/questrom-walks.js: the same colour, laid the same way. */
const PLAZA = [...at(-22, -16.4), ...at(47.8, -16.4), 641, 119.2, 634.6, 143.9, 638.6, 144.5, 636.7, 152, 562.4, 140.1, 568, 103.4];
export const metcalfZone = (x, z) => x > 560 && x < 642 && z > 98 && z < 153 && inRing(PLAZA, x, z);

/** Pale slabs among the brick at the east side, [u0, u1, v0, v1], and the open squares the trees there stand in. */
const SLABS = [[34.7, 36.7, -9.6, -2.1], [38.7, 47, -9.6, 4.6], [30.7, 38.7, -2.1, 4.6], [34.7, 36.7, 4.6, 15], [38.7, 40.7, 4.6, 24.4], [30.3, 36.7, 15, 21.5], [34.7, 36.7, 21.5, 24.4]];
const GRID = { u: [31.9, 35.9, 39.9], v: [-1.2, 3.65, 14.1, 20.45], half: 0.92 };
const GRID_TREES = [[7.6, 5.2], [7.3, 4.4], [6.3, 4], [8, 5.6], [6.8, 4.4], [6.4, 3.8], [8.7, 5], [7.9, 4.4], [6.4, 3.4], [7.6, 4.6], [6, 2.8], [6.8, 3.2]];

const AVENUE = [0.98725, 0.1592]; // the way the sidewalk's courses lie

/** @param paint  { rect } of src/markings.js; P paving, L lines on it */
export function metcalfPlaza(P, L, { rect }, col) {
  P.frame = AVENUE; P.polygon([PLAZA], P.y, col.metcalfBrick); P.frame = null;
  const box = (B, [u0, u1, v0, v1], c) => { const [x, z] = at(0, 0); rect(B, x, z, C, S, u0, u1, -v1, -v0, c); };
  for (const r of SLABS) box(L, r, col.metcalfSlab);
  for (const u of GRID.u) for (const v of GRID.v) box(L, [u - GRID.half, u + GRID.half, v - GRID.half, v + GRID.half], col.metcalfSoil);
  box(L, [35.3, 41, -10.65, -10.3], col.metcalfStep); // one low step in truth, between the two small beds: level here
}

/** Trees, { x, z, h, w, latin }: places, heights and crowns from the federal lidar of 2021 (heights over their own soil). The four big ones and the two in
 *  the small beds stand IN the beds. Kinds are NOT RESOLVED: spreading for the big four, slender for the grid. */
const T = (x, z, h, w, latin) => ({ x, z, h, w, latin });
export const METCALF_TREES = [
  T(574.9, 106.6, 16.4, 11, 'Gleditsia triacanthos'), T(584.3, 108.4, 15.9, 11, 'Gleditsia triacanthos'), T(599.8, 110.6, 16.6, 10.5, 'Gleditsia triacanthos'), T(608.4, 112, 15.5, 10.5, 'Gleditsia triacanthos'),
  T(624.4, 112.6, 4.9, 4.6, 'Pyrus calleryana'), T(634.2, 114.4, 3.6, 2.8, 'Pyrus calleryana'),
  ...GRID.v.flatMap((v, j) => GRID.u.map((u, i) => T(...at(u, v), ...GRID_TREES[j * 3 + i], 'Pyrus calleryana'))),
];
/** One of them for src/trees-landscape.js, from its treeAt(). */
export function metcalfTree(treeAt, { x, z, h, w, latin }) {
  const t = treeAt(x, z, 'plaza', { kind: 0, dbh: h > 12 ? 52 : 2 * h, room: 9.9 }, [{ latin }]);
  t.h = h; t.w = w; return t;
}

/** Seats for the people of the simulation: { x, z, y: the seat's height, h: heading } at the seat's front edge. */
export const METCALF_SEATS = [
  ...PLAN.stepped.at.flatMap((p) => steppedSeats(p).flatMap(({ a, b, out }) => {
    const L = b[0] - a[0], n = Math.max(1, Math.floor(L / 1.5)), far = [];
    for (let k = 0; k < n; k++) { const [x, z] = at(a[0] + ((k + 0.5) * L) / n, a[1] + out * 0.03); far.push({ x, z, y: PLAN.stepped.seat, h: out < 0 ? -(PLAN.turn * Math.PI) / 180 : Math.PI - (PLAN.turn * Math.PI) / 180 }); }
    return far;
  })),
  ...[8.6, 10.4, 12.7, 14.9, 16.6, 19.2, 21].map((u) => { const [x, z] = at(u, PLAN.beds[1].box[3] + 0.06); return { x, z, y: PLAN.beds[1].top + 0.05, h: Math.PI - (PLAN.turn * Math.PI) / 180 }; }),
];

/** The two bouquets of globes at the west side (src/lamp-looks.js `cluster`): the city's list has them as ordinary lamps. */
const CLUSTERS = [[571.6, 118.2], [570, 131.3]], NEAR = (list, x, z, r) => list.some((p) => Math.hypot(p[0] - x, p[1] - z) < r);
export const metcalfLamp = (l) => (NEAR(CLUSTERS, l.x, l.z, 1) ? { ...l, type: 1, look: 'cluster' } : l);
/** Pairs of bins, seen in every air photo and measured by the lidar (1.3 x 0.7 x 1.3 m); the third is in the map as well. Two of type 0
 *  at one place are a pair (src/furniture/compactors.js). */
const PAIRS = [[574.6, 110.3], [589.6, 119], [596.6, 135.5]];
export const metcalfBins = (bins) => [...bins.filter((b) => !metcalfZone(b.x, b.z)), ...PAIRS.flatMap(([x, z]) => [{ x, z, type: 0, src: 2 }, { x, z, type: 0, src: 2 }])];
/** The map's two benches there are the long seat on the east bed's wall and the one the west bed has lost since: neither is a bench of the street. */
export const metcalfBench = (b) => !metcalfZone(b.x, b.z);
/** The row of bike docks: along the west bed, bikes away from it. [docks, x, z, heading] */
export const METCALF_DOCKS = [20, ...at(-7.2, -6.3), -(PLAN.turn * Math.PI) / 180];

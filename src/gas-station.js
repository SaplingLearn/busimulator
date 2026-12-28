// The service station at 850 Commonwealth Avenue (way/985664753), the ground before and beside the shop: concrete round the pumps,
// asphalt, lids, joints (drawn by src/markings.js), the ways in from the two streets (tools/patch_ground.mjs), where cars stand
// (src/traffic.js), who stands by one of them (src/people-places.js), the light under the canopy (src/citylights.js).
// What stands up, shop, canopy, pumps, pole, beds: tools/closeup/gas_station.py; the outlines agree with that file.
// Sources, what is an estimate and what is NOT RESOLVED: refs/survey/gas-station.md. Everything lies at 0.
//
// Places are in the station's own metres: u east along the shop's front from its north-west corner, v north from there.

const O = [-504.9, -59.7], E = [0.98825, 0.1529];
export const gasAt = (u, v) => [O[0] + u * E[0] + v * E[1], O[1] + u * E[1] - v * E[0]];
const uvOf = (x, z) => { const dx = x - O[0], dz = z - O[1]; return [dx * E[0] + dz * E[1], dx * E[1] - dz * E[0]]; };
const flat = (r) => { const o = []; for (let i = 0; i < r.length; i += 2) o.push(...gasAt(r[i], r[i + 1])); return o; };

/** The whole yard as far as the sidewalks, u, v; the shop stands on it. */
const YARD = [-7.6, -9.9, -7.6, 8.3, -7.1, 9.5, -6.1, 10.6, -4.6, 11.5, -2.8, 12, 21.2, 12, 21.4, 9.4, 23.1, 8.8, 23, -9.8];
/** Concrete: round the island, before the service doors, the paler strip between canopy and sidewalk, the walk before the shop. */
const PADS = { island: [-2, 1.6, 10, 1.6, 10, 9, -2, 9], bays: [10, 0.9, 21.6, 0.9, 21.6, 3, 18.5, 3, 18.5, 11, 10, 11], strip: [-1.8, 9, 10, 9, 10, 9.45, -1.8, 9.45] };
/** Joints cut into it: u0, v0, u1, v1. */
const JOINTS = [
  ...[1, 4, 7].map((u) => [u, 1.6, u, 9]), ...[4, 6.6].map((v) => [-2, v, 10, v]), [10, 0.9, 10, 11], [-2, 9, 10, 9],
  ...[13, 16].map((u) => [u, 0.9, u, 11]), [10, 3, 18.5, 3], [18.5, 0.9, 18.5, 3], [10, 5.7, 18.5, 5.7], [10, 8.4, 18.5, 8.4],
];
/** Dark round lids over the tanks and drains, with a pale ring: u, v, radius. */
const LIDS = [[15.3, 4.2, 0.3], [10.8, 6, 0.3], [-5.2, 5, 0.42], [-4.3, 6.9, 0.42], [12.4, 9.5, 0.2]];
/** Where cars have dripped and turned for years. */
const STAINS = [[2, 3.6, 0.5], [6.6, 7.9, 0.55], [11.4, 1.9, 0.5], [15.6, 2, 0.6], [19.8, 1.9, 0.5]];

/** No rule puts lawn, bays, trees, gratings or lamps here. */
export function gasZone(x, z) {
  if (x < -516 || x > -478 || z < -76 || z > -44) return false;
  const [u, v] = uvOf(x, z); let c = false;
  for (let i = 0, j = YARD.length - 2; i < YARD.length; j = i, i += 2) if (YARD[i + 1] > v !== YARD[j + 1] > v && u < ((YARD[j] - YARD[i]) * (v - YARD[i + 1])) / (YARD[j + 1] - YARD[i + 1]) + YARD[i]) c = !c;
  return c;
}

/** The map draws one narrow loop through the yard, along the island's foot. The kerb is open over 11.5 m on the avenue and on both sides
 *  of the bed on Amory Street: `moved` replaces mapped ways (found by their first and last point), `added` are new ones, 5.2 or 4.4 m wide. */
const WAYS = {
  moved: [
    { from: [9.4, 3.4], to: [13.6, 25.4], w: 5.2, pts: [9.4, 3.4, 12.2, 3.4, 12.2, 8.9, 12.2, 25.4] },
    { from: [9.6, 8.9], to: [12.9, 8.8], w: 3, pts: [9.6, 8.9, 12.2, 8.9] },
  ],
  added: [{ w: 5.2, pts: [12.2, 8.9, 18.2, 8.9, 18.2, 25.4] }, { w: 4.4, pts: [-3.7, 9.2, -6, 9.8, -14.9, 9.9] }],
};
/** For tools/patch_ground.mjs, on roads whose first values are back: the ways in as they are. The map's own values stay in gasW and
 *  gasPts (w0 and pts0 are those of the widened carriageways, which keep their edge at the reservation). */
export const gasBack = (r) => { if (r.gasPts) { r.w = r.gasW; r.pts = r.gasPts; delete r.gasW; delete r.gasPts; } return r; };
export function gasWays(roads) {
  const near = (a, x, z) => { const [p, q] = gasAt(...a); return Math.hypot(p - x, q - z) < 0.6; }, r1 = (v) => Math.round(v * 10) / 10, round = (p) => flat(p).map(r1);
  let n = 0;
  for (const r of roads) if (r.k === 'service') for (const m of WAYS.moved) if (near(m.from, r.pts[0], r.pts[1]) && near(m.to, r.pts.at(-2), r.pts.at(-1))) { r.gasW = r.w; r.gasPts = r.pts; r.w = m.w; r.pts = round(m.pts); n++; }
  if (n === WAYS.moved.length) for (const a of WAYS.added) roads.push({ k: 'service', w: a.w, pts: round(a.pts), gas: 1 });
  return n;
}
/** Is this mapped way (points [x, z]) one of the station's? No traffic runs through it: tools/bake_roadnet.mjs. */
export const gasWay = (pts) => { let n = 0, on = 0; for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k <= 8; k++) { const t = k / 8; n++; if (gasZone(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t)) on++; } return on > n * 0.35; };

const EAST = Math.atan2(E[0], E[1]), NORTH = Math.atan2(E[1], -E[0]);
/** Cars that stand here: [x, z, heading, kind (TRAFFIC.parking.types), paint 0..1]: two at the pumps, one by the neighbour's wall, two in the west. */
export const GAS_CARS = [[6.7, 8.05, EAST, 0, 0.12], [2, 3.5, EAST + Math.PI, 1, 0.55], [21.9, 6, NORTH, 0, 0.8], [-5.1, 3.4, NORTH, 1, 0.3], [-3.4, -5.6, NORTH + Math.PI, 0, 0.62]].map(([u, v, h, t, c]) => [...gasAt(u, v), h, t, c]);
/** Who fills up: beside the first car, looking at the pump. */
export const GAS_STAND = (() => { const [x, z] = gasAt(5.3, 6.78); return { x, z, dx: -E[1], dz: E[0] }; })();
/** The lamps under the canopy. */
export const GAS_LAMPS = [[2.4, 2.4], [7.9, 2.4], [2.4, 8.1], [7.9, 8.1]].map(([u, v]) => { const [x, z] = gasAt(u, v); return { x, y: 4.02, z }; });

/** @param rect  that of src/markings.js; P paving, L lines on it */
export function gasGround(P, L, { rect }, col) {
  const poly = (r, c) => P.polygon([flat(r)], P.y, c), half = 0.02;
  poly(YARD, col.gasAsphalt);
  poly(PADS.island, col.gasPad); poly(PADS.bays, col.gasConcrete); poly(PADS.strip, col.gasStrip);
  for (const [u, v, r] of STAINS) { const [x, z] = gasAt(u, v); L.disc(x, z, r, L.y, col.gasStain, 10); }
  for (const [u0, v0, u1, v1] of JOINTS) { const [ax, az] = gasAt(u0, v0), [bx, bz] = gasAt(u1, v1), l = Math.hypot(bx - ax, bz - az); rect(L, ax, az, (bx - ax) / l, (bz - az) / l, 0, l, -half, half, col.gasJoint); }
  for (const [u, v, r] of LIDS) { const [x, z] = gasAt(u, v); L.disc(x, z, r + 0.13, L.y, col.gasStrip, 14); L.disc(x, z, r, L.y, col.gasLid, 14); }
}

// The open ground between Student Village I, the recreation center and the arena: the south court with the main door,
// the lawns and brick walks west of it as far as the arena's alley, the round north court, Buick Street's west sidewalk.
// Here is what does not belong to a building: paving, lawns and the soil of the beds (drawn by src/markings.js), trees
// (src/trees-landscape.js), benches (src/people-places.js), the terrace's tables
// (src/furniture/cafe_tables.js). Shrubs and grasses: tools/streets/parts/stuvi_grounds.mjs. Walls, railing, seat edge
// and the stone, the alley's free wall: tools/closeup/stuvi_grounds.py. World metres, x east, z south. The ground is flat here and falls
// 8 m in truth. Sources, and what is not known: refs/survey/stuvi-grounds.md.

import { stuviLot } from './stuvi-lot.js';

/** Outlines, flat x, z lists: read off the state's air photos of 2021 and 2025. */
export const AREA = {
  // everything south of the car park's wall that is not paved is lawn or bed; runs on under the buildings
  green: [-794, -276.8, -782, -274.8, -766, -272, -750, -269.6, -733.6, -267, -728.2, -262.3, -724.5, -262, -724.5, -253, -707, -250, -686, -247, -684, -226, -677.5, -225, -675.3, -209, -749, -221, -745, -245, -778, -250, -782, -262],
  square: [-794, -277, -770.3, -273, -770.6, -265, -773, -262.2, -785.5, -261, -792, -260],
  terrace: [-716, -261, -684, -255.5, -686, -246.6, -698.4, -247, -702, -247.6, -706.5, -246.8, -716.8, -243.1, -717.5, -245.2, -713, -248.5, -711, -250.5, -712.6, -252.4, -716, -255],
  // brick from the foot of the steps' bed to the recreation center's wall, and the paved corner the south-west walk ends in
  landing: [-705.8, -222.6, -689, -223, -676, -220, -675, -209, -705.8, -214],
  corner: [-745, -225.8, -737, -224.6, -736.2, -220.8, -745, -222.2],
  steps: [-689.6, -222.9, -688.6, -218.4, -673.2, -216.2, -673.8, -220.6],
};
/** A walk's line with its corners rounded (each cut twice at a quarter of its sides); the ends stay. */
function round([half, ...p]) {
  for (let n = 0; n < 2; n++) {
    const q = p.slice(0, 2), last = p.length - 4;
    for (let i = 0; i <= last; i += 2) for (const t of i === 0 ? [0.75] : i === last ? [0.25] : [0.25, 0.75]) q.push(p[i] + (p[i + 2] - p[i]) * t, p[i + 1] + (p[i + 3] - p[i + 1]) * t);
    p = [...q, ...p.slice(-2)];
  }
  return [half, ...p];
}
/** The walks: [half width, x, z, ...] along the mapped footways. */
export const WALKS = {
  main: round([2.2, -773, -264, -769.5, -261.6, -763.7, -258.8, -757.7, -258.5, -749.5, -260, -746.6, -260, -743.7, -259.3, -741, -257.7, -736.4, -253.6, -733.9, -246.4, -728.3, -237.7, -721, -230.9, -707.6, -225.1, -688.9, -221.7]),
  door: round([1.6, -723.5, -235, -718, -242, -712, -247, -705, -250.5]),
  east: [1.8, -695.5, -248, -693.2, -224],
  south: round([1.3, -734, -244.5, -737.5, -239, -740, -230.5, -740.3, -224]),
};
/** The outline of the planted strip between two radii of the north court, from north round to east. */
function arc(r0, r1) {
  const p = [], at = (r, a) => p.push(-695 + r * Math.cos(a), -282.5 - r * Math.sin(a));
  for (let k = 0; k <= 14; k++) at(r1, 0.24 + 0.128 * k);
  for (let k = 14; k >= 0; k--) at(r0, 0.24 + 0.128 * k);
  return p;
}
/** Planted beds; what grows in them: tools/streets/parts/stuvi_grounds.mjs. */
export const BEDS = {
  clump: [-706.4, -246.2, -705, -243, -702.5, -240.3, -699.2, -241, -697.2, -244, -697.6, -247.4, -702, -248.1, -706.4, -247.2],
  ring: [-733.6, -266.6, -731, -264.4, -731, -258, -730.5, -250, -727.5, -246.4, -722, -245, -717.5, -245.2, -716.6, -244.2, -722, -237.8, -723.5, -235.3, -725.8, -237.2, -730.4, -243.4, -732.8, -248.8, -735.1, -254.5, -738.7, -259.1],
  sunken: [-731, -264.4, -731, -258, -730.5, -250, -727.5, -246.4, -722, -245, -717.5, -245.2, -713, -248.5, -711, -250.5, -712.5, -252.4, -715.5, -255, -724.5, -256, -724.5, -262, -728.2, -262.3],
  gym: [-775, -254, -742, -248.8, -741, -241, -737.3, -242.6, -735.4, -246.6, -737.6, -252.9, -741.9, -256.6, -746, -258.5, -757.6, -257, -764.2, -257.6, -770.4, -260.3, -774, -262.2, -776, -262],
  lot: [-735.5, -274.8, -729.5, -273.8, -728.2, -268, -729, -262.9, -733.6, -267, -735.4, -267.3], // below the lawn's wall, at the car park's corner
  east: [-691.8, -247, -686, -246.6, -688.9, -224.6, -691.4, -224.6],
  wall: [-741, -223.8, -741, -221, -704, -214.8, -704.5, -218.2],   // the foot of the gym's north wall
  landing: [-702.6, -219.2, -693.8, -217.7, -693.8, -214, -702.6, -215.4],
  // the north court: between its paving and the raised edge, and along the wall south of the way out
  arc: arc(7.7, 9.25),
  court: [-687.4, -279.2, -673.4, -276.9, -673.4, -274, -691.8, -273, -691.8, -276],
  bank: [-706, -300.3, -698, -298.9, -690, -293.9, -682, -288.4, -673.2, -284, -673.2, -282.3, -685.8, -284.8, -686.6, -287.5, -690.2, -291.2, -695, -292.3, -699.6, -291.4, -706, -294.5],
};
/** The raised bed beside the steps' place and the upright stone (both built in tools/closeup/stuvi_grounds.py). */
export const STEPS_BED = [-689.2, -218.6, -681.5, -217.4, -681.5, -212.2, -689.2, -213.3];
export const STUVI_STONE = [-703.9, -243.9];
/** The round north court: middle, the pale rings' radii, the raised edge's. */
export const COURT = { c: [-695, -282.5], r: 7.5, rings: [2.2, 4, 6, 7.35], way: [1.6, -707.5, -284.4, -660.5, -276.5] };

/** Alley: fourteen squares framed in pale stone, six of them grass with a small tree and a broader rim (the same six in the air
 *  photos of 2021, 2023 and 2025); bike hoops stand in the southern ones (src/arena-plaza.js). The middle of number k. */
const PIT = { n: 14, x: -788.3, z: -272.2, dx: -1.02, dz: 6.02, half: 1.8, rim: 0.24, broad: 0.42, planted: [1, 2, 4, 5, 7, 8] };
const pit = (k) => [PIT.x + PIT.dx * k, PIT.z + PIT.dz * k];

/** @param paint  { rect, ring, inside, hit } of src/markings.js; P paving, L lines on it */
export function stuviGrounds(P, L, paint, col, data, surface) {
  const { rect, ring } = paint, poly = (B, r, c) => B.polygon([r], B.y, c), way = ([h, ...pts], c) => P.ribbon(pts, h, h, P.y, c, null, 8);
  stuviLot(P, L, paint, col, data, surface);
  poly(P, AREA.green, col.stuviLawn);
  for (const k in BEDS) if (k !== 'bank' && k !== 'landing') poly(P, BEDS[k], col.stuviMulch); // (the bank's soil is built)
  const brick = col.arenaBrick;
  poly(P, AREA.square, brick);
  for (const w of Object.values(WALKS)) way(w, brick);
  poly(P, AREA.terrace, brick); poly(P, AREA.steps, brick);
  poly(P, AREA.landing, brick); poly(P, AREA.corner, brick); poly(P, BEDS.landing, col.stuviMulch);
  for (const r of buick(surface)) poly(P, r, brick);
  // head and foot of the real steps to Buick Street, which fall 4.2 m: here two pale bands in level ground
  for (const [x, z] of [[-689.1, -220.6], [-673.9, -218.3]]) rect(L, x, z, 0.151, 0.9885, -2.05, 2.05, -0.2, 0.2, col.arenaBand);
  // the round court
  const [cx, cz] = COURT.c;
  P.disc(cx, cz, COURT.r, P.y, col.stuviCourt, 40);
  way(COURT.way, col.stuviCourt);
  for (const r of COURT.rings) ring(L, cx, cz, r - 0.13, r + 0.13, 40, col.stuviRing);
  // the alley's squares
  const ux = 0.9859, uz = 0.167;
  for (let k = 0; k < PIT.n; k++) {
    const [x, z] = pit(k), h = PIT.half, green = PIT.planted.includes(k), m = h - (green ? PIT.broad : PIT.rim);
    if (green) rect(P, x, z, ux, uz, -m, m, -m, m, col.stuviLawn);
    for (const [a0, a1, r0, r1] of [[-h, h, -h, -m], [-h, h, m, h], [-h, -m, -m, m], [m, h, -m, m]]) rect(L, x, z, ux, uz, a0, a1, r0, r1, col.arenaBand);
  }
}

/** Buick Street's west sidewalk in brick, wall to kerb, as strips that end where the kerb stone, a ramp or an apron begins. */
function buick(surface) {
  const back = [[-686, -154], [-681, -188], [-677, -211.5], [-676, -219], [-678.8, -224], [-677.8, -227.4], [-673.6, -228], [-668.6, -270], [-671.2, -274.5], [-673, -275.8], [-672.8, -284.4]], out = [];
  const at = (z) => { let i = 1; while (i < back.length - 1 && back[i][1] > z) i++; const [a, b] = [back[i - 1], back[i]], t = (z - a[1]) / (b[1] - a[1]); return a[0] + (b[0] - a[0]) * t; };
  const kerb = (z) => { let x = at(z); while (x < -640 && !(surface.kerbDist(x, z) < 0.17 || surface.surfaceY(x, z) < -0.002)) x += 0.05; return x; };
  let last = null;
  for (let z = -155; z >= -284; z -= 1.5) { const row = [at(z), kerb(z), z]; if (last && row[1] < -650 && last[1] < -650) out.push([last[0], last[2], last[1], last[2], row[1], row[2], row[0], row[2]]); last = row; }
  return out;
}

/** Trees, [x, z, height]: places and heights from the federal lidar of 2021, a few moved off a walk or off the public
 *  sidewalk. Kinds are NOT RESOLVED: the small ones are drawn as small many-stemmed trees (photograph), the rest as
 *  what the game plants in squares. */
export const STUVI_TREES = [
  [-774.1, -259.6, 6], [-766.8, -265.9, 6.5], [-773.5, -255.8, 5.4], [-743.2, -251.6, 4.8], [-739.6, -246.5, 4.3], [-740.4, -241.8, 4.3], [-738.2, -227.8, 4.7],
  [-735.3, -233.6, 5.1], [-731.9, -236.7, 5.2], [-734.2, -225.6, 7], [-731.1, -222.8, 5], [-724.4, -221.9, 5.7], [-718.4, -221.4, 5], [-713.5, -220.3, 5.8],
  [-732.8, -253.5, 5.5], [-728.8, -251.3, 9], [-726.3, -243.5, 6.2], [-725.4, -240.2, 5.7], [-723.4, -248.9, 8.6], [-721.5, -243.6, 7.7], [-713.4, -252.6, 5],
  [-684.4, -215.9, 8.6], [-697.6, -217, 6.4], [-689.9, -243, 6],
  [-698.5, -297.2, 8.8], [-694.2, -294.6, 7.8], [-689.6, -292.2, 8.2], [-684.4, -288.4, 7.4], [-679.6, -285, 8.2], [-675.4, -283.7, 7.5], [-669.4, -280.6, 7.7, 1],
  [-665, -239.9, 10, 1], [-663.9, -247.1, 11, 1], [-661.3, -265.2, 9, 1],
  ...PIT.planted.map((k) => [...pit(k), 7]),
];
/** A tree of the list above for src/trees-landscape.js, from its treeAt(). */
export function stuviTree(treeAt, [x, z, h]) {
  const small = h < 6.6, t = treeAt(x, z, 'plaza', { kind: small ? 0 : -1, dbh: 2.4 * h - 4, room: 9.9 }, [{ latin: 'Cornus' }]);
  t.w = Math.min(t.w * (h / t.h), h * (small ? 0.85 : 0.75)); t.h = h; return t;
}

/** Black benches on the terrace's east side (seen; places ESTIMATE). h: heading, PI / 2 faces west. */
export const STUVI_BENCHES = [{ x: -688.6, z: -251.2, h: Math.PI / 2 - 0.16 }, { x: -688.9, z: -248.7, h: Math.PI / 2 - 0.16 },
  // one north of each planted square, one at the lawn's end, two at the wall: long dark things in the air photos of all three
  // years, read as benches; which way they face: ESTIMATE
  ...PIT.planted.map((k) => { const [x, z] = pit(k); return { x: x + 0.41, z: z - 2.42, h: -0.167 }; }),
  { x: -771.1, z: -268.4, h: Math.PI / 2 - 0.16 }, { x: -777.6, z: -273.1, h: Math.PI - 0.167 }, { x: -773.2, z: -272.3, h: Math.PI - 0.167 }];
/** The terrace's round tables (seen; places ESTIMATE): x, z, how many, round. */
export const STUVI_TABLES = [[-704.6, -253.2, 1, true], [-708.4, -253.6, 1, true], [-691.9, -252.4, 1, true]];

/** The alley's lamps, along the recreation center's wall: none is in the public record, so places and number are an ESTIMATE. */
export const STUVI_LAMPS = [[-787.1, -255], [-790.1, -237], [-793, -219], [-795.6, -203]];
/** East of the alley no lamp is made up: every one is in the public record (public/data/street-records.json). */
export const stuviZone = (x, z) => x > -779 && x < -672 && z > -301 && z < -214 && !(x < -728 && z < -276);

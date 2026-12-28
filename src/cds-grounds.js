// The ground round the computing building (way/277434241, 665 Commonwealth Avenue): the planted beds along the avenue's and
// Granby Street's kerbs, the grove at the corner of Bay State Road with its five long stone planters, the plaza of pavers
// before the lobby, the court behind the podium and the passage with the roofed bicycle stand. There is no lawn: what the land
// cover survey of 2016 calls grass here was the car park that stood there before the building (tools/bake_cover.mjs leaves it out here).
// Here is what lies flat (drawn by src/markings.js), the trees (src/street-records.js, src/trees-landscape.js), where people sit
// (src/people-places.js) and what no rule may cover. Beds, plants and benches: tools/streets/parts/cds_grounds.mjs; planters, bicycle
// stand, bollards: tools/closeup/cds_grounds.py, which reads PLAN here. World metres, x east, z south, read off the state's air
// photos of 2023 and 2025 (to about 0.5 m). Sources, and what is NOT RESOLVED: refs/survey/cds-grounds.md. Pure.

/** Strict JSON inside: read by tools/closeup/cds_grounds.py too. Rings x, z; the first side of a bed looks away from the houses' walk
 *  or along it, see `benches`: [x, z of the bench's middle at the edge people sit on, way they look x, z, length, height of the seat]. */
export const PLAN = {
  "planters": [
    [346.8, -57.3, 348.9, -57.0, 348.2, -51.7, 346.0, -52.0],
    [349.8, -47.8, 351.8, -47.3, 350.8, -41.3, 348.8, -41.6],
    [344.1, -39.5, 346.1, -39.2, 345.2, -33.0, 343.1, -33.3],
    [339.4, -37.3, 341.4, -37.0, 340.5, -31.9, 338.5, -32.2],
    [347.7, -36.6, 349.7, -36.3, 348.9, -31.2, 346.9, -31.5],
    [353.6, -52.5, 356.7, -52.0, 354.3, -33.6, 351.2, -34.0],
    [337.5, -24.2, 338.75, -24.0, 337.95, -19.1, 336.7, -19.3],
    [397.0, -15.7, 418.4, -12.1, 418.1, -10.6, 396.8, -14.3]
  ],
  "planter": { "top": 0.48, "rim": 0.16, "soil": 0.42 },
  "slab": [394.2, 24.7, 401.6, 25.9, 0.7, 0.45],
  "bollards": [328.5, 14.6, 328.9, 19.1, 329.9, 21.0, 334.9, 22.6, 336.7, 22.9, 418, 35, 420, 35.3, 422, 35.6, 424, 36, 426, 36.3, 428, 36.6],
  "shelter": { "from": [429.9, 0.4], "to": [426.7, 23.4], "width": 3.0, "side": 2.3, "top": 3.8, "bays": 11 }
};
/** The low beds along the two kerbs, each [x, z, ...] from its corner at the kerb or the walk: a rim of granite, soil, plants. */
export const BEDS = [
  // the avenue, from Granby Street to the passage
  [338.9, 21.2, 347.3, 22.6, 346.9, 24.95, 338.5, 23.6], [353.4, 23.4, 374.2, 27.0, 374.0, 29.0, 353.2, 25.5],
  [377.5, 27.4, 395.0, 30.2, 394.7, 32.2, 377.2, 29.4], [400.3, 31.0, 416.4, 33.5, 416.0, 35.1, 400.2, 33.2],
  // Granby Street, from Bay State Road to the avenue
  [338.26, -54.5, 339.9, -54.23, 338.5, -46.73, 337.04, -47], [336.24, -42, 338, -41.73, 336.4, -31.93, 334.75, -32.2],
  [333.6, -24.6, 335.1, -24.33, 333.5, -14.93, 331.92, -15.2], [331.12, -10.3, 332.8, -10.03, 331.2, -0.43, 329.58, -0.7],
  [328.76, 4.2, 330.35, 4.47, 328.8, 13.27, 327.24, 13],
  // the rain garden beside the bicycle stand
  [427.1, 0.4, 428.15, 0.55, 424.95, 23.55, 423.9, 23.4],
];
export const RIM = 0.2, RIM_H = 0.26, SOIL = 0.2;
const N = [0.158, -0.9874], G = [0.988, 0.156]; // away from the avenue; away from Granby Street
export const BENCHES = [
  ...[343.3, 359.7, 367.9, 382.4, 390.2, 404.4, 410.9].map((x) => { const b = BEDS.find((r) => r[0] < x && r[2] > x); return [x, b[1] + ((b[3] - b[1]) * (x - b[0])) / (b[2] - b[0]), ...N, 3.6, 0.45]; }),
  ...[-50.4, -36.6, -20.4, -5.4, 8.8].map((z) => { const b = BEDS.find((r) => r[0] < 340 && r[1] < z && r[5] > z); return [b[2] + ((b[4] - b[2]) * (z - b[3])) / (b[5] - b[3]), z, ...G, 3.6, 0.45]; }),
  // on the rims of the grove's planters, by the architect's plan
  ...[[0, -1], [1, -1], [1, 1], [2, -1], [2, 1], [3, 1], [4, -1]].map(([k, s]) => { const p = PLAN.planters[k], i = s < 0 ? [6, 0] : [4, 2], t = s < 0 ? 0.42 : 0.6; return [p[i[0]] + (p[i[1]] - p[i[0]]) * t, p[i[0] + 1] + (p[i[1] + 1] - p[i[0] + 1]) * t, G[0] * s, G[1] * s, 2.4, 0.53]; }),
];

const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const ZONE = [340, -62, 346, -61.6, 357.6, -59.6, 354.4, -29.6, 382, -24.6, 382.6, -19.2, 426.5, -11.6, 433, -4.5, 428.2, 27.2, 431, 27.6, 429.4, 40, 338, 25, 331, 24, 326.4, 20, 325.6, 14, 338, -58];
/** What this file draws whole: no lawn, lot or tree of the survey, no lamp, bench or yard thing by rule. */
export const cdsZone = (x, z) => x > 325 && x < 434 && z > -62.5 && z < 40.5 && inRing(ZONE, x, z);
const ALL = [...BEDS, ...PLAN.planters];
export const inCdsBed = (x, z) => x > 326 && x < 430 && z > -58 && z < 36 && ALL.some((r) => inRing(r, x, z));
/** The soil in them for src/raised-beds.js: [height, x, z, ...]. */
export const CDS_SOIL = [...BEDS.map((r) => [SOIL, ...r]), ...PLAN.planters.map((r) => [PLAN.planter.soil, ...r])];
/** Discs that keep furniture placed by rule or from the records out of all of it: [x, z, r]. */
export const CDS_KEEP = [
  ...ALL.flatMap((r) => { // along the middle, from one short side to the other
    const long = Math.hypot(r[2] - r[0], r[3] - r[1]) > Math.hypot(r[4] - r[2], r[5] - r[3]), q = long ? r : [...r.slice(2), ...r.slice(0, 2)];
    const a = [(q[0] + q[6]) / 2, (q[1] + q[7]) / 2], b = [(q[2] + q[4]) / 2, (q[3] + q[5]) / 2], w = Math.hypot(q[6] - q[0], q[7] - q[1]) / 2, L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil((L - 2 * w) / w));
    return Array.from({ length: n + 1 }, (_, i) => { const t = (w + ((L - 2 * w) * i) / n) / L; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, w + 0.1]; });
  }),
  [395.5, 24.9, 0.6], [396.9, 25.15, 0.6], [398.3, 25.4, 0.6], [399.7, 25.6, 0.6], [401, 25.8, 0.6],
];

/** Flat ground, in the order it is painted. */
const PAVED = {
  walk: [328.4, 14.2, 330.5, 13.6, 333.6, 11.6, 419.4, 25.4, 428, 26.7, 427.6, 33, 427.2, 36.9, 416, 35.2, 338.2, 22.7, 332, 21.7, 330.6, 20.9, 329.2, 19.2, 328.6, 17],
  plaza: [330.4, 13.6, 332.5, 0, 336.6, -24.6, 343.9, -24.2, 339.9, 4, 339, 13, 333.6, 12],
  grove: [342.3, -58.5, 352.5, -57.2, 357.3, -56.5, 354.4, -33.4, 351, -31, 345, -31.5, 337.6, -32.2, 339.9, -46, 341.4, -55],
  court: [381.9, -18.1, 394.5, -16.1, 426.2, -10.8, 427.8, -3.2, 432.4, -3.6, 431.9, 0, 428.2, 26.8, 419, 25.3, 422.4, 3.6, 379.2, -3.2],
};
/** Brick between Granby Street's kerb and the walk. */
const STRIP = [[339, -57.4, 340.6, -57.1, 338.1, -42, 336.5, -32.1, 334.6, -32.4, 336.2, -42, 337.04, -47], [333.5, -24.5, 335.3, -24.2, 333.6, -14.9, 331.3, -0.4, 328.9, 13.3, 327.2, 13, 328.75, 4.2, 330.27, -5, 331.9, -15.2]];

export function cdsGrounds(P, L, col) {
  P.frame = [0.9874, 0.158];
  P.polygon([PAVED.walk], P.y, col.cdsSlab);
  for (const k of ['plaza', 'grove', 'court']) P.polygon([PAVED[k]], P.y, col.cdsPaver);
  for (const r of STRIP) P.polygon([r], P.y, col.cdsBrick);
  P.frame = null;
  for (const r of ALL) L.polygon([r], L.y, col.cdsBed);
}

/** The footway along Granby Street, between beds and planters; the way through court and passage, clear of planters and trees. */
export const GRANBY_WALK = [342.8, -62.8, 341.1, -60.2, 341.2, -54, 339.95, -45.5, 338.3, -37.5, 337.5, -31.8, 336.35, -25, 335.45, -19, 334.5, -11, 332.9, 0, 330.8, 12.4, 328.5, 16.3];
export const COURT_WALK = [395.1, -19.2, 394.4, -13.2, 418.9, -9, 418.6, -5.6, 425.2, -1.6, 421.5, 23.6, 421.2, 32];

/** The city's young street trees along the avenue stand up to 1 m beside the beds in its list: [there, here], in the beds. */
const MOVED = [[340.3, 21.6, 340.6, 22.6], [346.3, 21.6, 345.9, 23.5], [354.9, 23.1, 355.2, 24.7], [362.9, 24, 363.4, 26.1], [371.3, 25.7, 371.6, 27.5], [378.9, 27.2, 379.2, 28.7], [385.9, 28, 386.3, 29.8],
  [393.1, 29.1, 393.2, 30.9], [401.6, 31, 401.8, 32.4], [407.5, 31.1, 407.8, 33.3], [413.7, 33.2, 414, 34.1]];
/** The city's list with those in their beds, without the trees of the park and the car park that went with the building's site. */
export const cdsStreetTrees = (list) => list.flatMap((t) => {
  if (!cdsZone(t.x, t.z)) return [t];
  const m = MOVED.find(([x, z]) => Math.hypot(t.x - x, t.z - z) < 0.6); return m ? [{ ...t, x: m[2], z: m[3] }] : [];
});
/** The other trees, all planted in 2022 and 2023: [x, z, height, crown, kind]. Places: seen from the air in 2023 and 2025, along Granby Street
 *  by the architect's plan and one photo of 2025; heights are an ESTIMATE from photos, kinds are NOT RESOLVED. */
export const CDS_TREES = [
  ...[[338.35, -49.5], [336.2, -37.6], [335.7, -33.6], [333.95, -22.6], [333.1, -17.4], [331.65, -8], [330.8, -2.9], [329.1, 6.4], [328.35, 11]].map(([x, z], i) => [x, z, 7 + 0.5 * (i % 3), 4.6 + 0.3 * (i % 2), 'Zelkova serrata']),
  ...[[343.9, -56.2], [350.6, -55.3], [354.4, -55.2], [344.7, -50.4], [350.2, -49.7], [342.1, -46.3], [347.2, -43.4], [343.2, -42], [342, -38.6], [341.9, -33.4]].map(([x, z], i) => [x, z, 5.6 + 0.4 * (i % 4), 3 + 0.3 * (i % 3), 'Carpinus betulus']),
  ...[[390.7, -4.7], [396, -3.9], [401, -3], [406, -2.2], [411.5, -1.3], [416.6, -0.5], [391.5, -9.4], [397, -8.6], [401.7, -7.9], [407, -7], [411.8, -6.2], [416.4, -5.4]].map(([x, z], i) => [x, z, 6 + 0.4 * (i % 3), i < 6 ? 2.8 : 3.6, 'Gleditsia triacanthos']),
];
export function cdsTree(treeAt, [x, z, h, w, latin]) {
  const t = treeAt(x, z, 'plaza', { kind: 0, dbh: 1.8 * h, room: 9.9 }, [{ latin }]);
  t.h = h; t.w = w; return t;
}
/** The street lamp that the plan has in the bed south of the bicycle hoops, at its kerb side: the records' place is on the stone rim, so half a
 *  metre in, on the soil. */
export const cdsLamp = (l) => (Math.hypot(l.x - 336, l.z + 39.8) < 0.4 ? { ...l, x: 336.45, z: -39.75 } : l);
/** Seats for the people of the simulation: { x, z, y: the seat's height, h: heading } at the seat's front edge, two or three to a bench. */
export const CDS_SEATS = BENCHES.flatMap(([x, z, dx, dz, l, y]) => (l > 3 ? [-1.1, 0.1, 1.2] : [-0.55, 0.6]).map((a) => ({ x: x - dz * a + dx * 0.03, z: z + dx * a + dz * 0.03, y, h: Math.atan2(-dx, -dz) })));
/** Old benches of the park, and the compactors' and hoops' places that lie in a bed now, are for the rules: see CDS_KEEP. */
export const cdsBench = (b) => !cdsZone(b.x, b.z);

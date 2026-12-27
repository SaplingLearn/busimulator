// The levels round the former hotel at 575 Commonwealth Avenue (way/316156067), worked out once and written to
// src/hojo-data.js: which ground lies lower than the avenue (the alley behind, the lower garage, its two curved
// ramps), where the raised deck lies over it, and every wall, column and parked car on both. The drawing
// (tools/closeup/hojo.py), the feet (src/hojo-grounds.js, src/land.js) and the tests read that one file.
//
//   node tools/hojo_levels.mjs        then npm run buildings, npm run collision
//
// World metres, x east, z south, y up; 0 is the avenue's sidewalk. What is measured, read and estimated:
// refs/survey/hojo-decks-and-garage.md.
import fs from 'node:fs';
import { ShapeUtils, Vector2 } from 'three';

const DECK = 0.92, SOFFIT = 0.64, FOOT = -1.36, ALLEY = -1.5;   // the deck's top and underside, the ramps' foot, the alley
const r2 = (v) => Math.round(v * 1000) / 1000;
const plane = (p, q, r) => { // y = a x + b z + c through three points [x, z, y]
  const ux = q[0] - p[0], uz = q[1] - p[1], uy = q[2] - p[2], vx = r[0] - p[0], vz = r[1] - p[1], vy = r[2] - p[2], d = ux * vz - uz * vx;
  const a = (uy * vz - uz * vy) / d, b = (ux * vy - uy * vx) / d; return [a, b, p[2] - a * p[0] - b * p[1]].map((v) => Number(v.toPrecision(9)));
};
const tris = (ring, holes = []) => { const V = (l) => l.map((p) => new Vector2(p[0], p[1])), all = [ring, ...holes].flat(); return ShapeUtils.triangulateShape(V(ring), holes.map(V)).map((t) => t.map((i) => all[i])); };

// ---- outlines -----------------------------------------------------------------------------------------
/** The slab's street face, extended: z at x. The neighbour's garden wall and the slab's own ends give the rest. */
export const face = (x) => 59.5 + ((x - 687.85) * (69.8 - 59.5)) / (753.45 - 687.85);
const north = (x) => 30.5 + ((x - 689.9) * (40.2 - 30.5)) / (758.1 - 689.9);       // the deck's edge over the alley
// the ramps: [outer x, z, inner x, z], from the drive down to the doorway in the slab's face
const RAMPS = {
  west: [[692.5, 73.7, 697, 73.6], [690.9, 72.1, 696.9, 68.3], [689, 70, 695, 68.6], [687.5, 67.2, 692, 67.3], [686.5, 64.4, 690.4, 64.3], [686.2, 61.8, 690.1, 61.9], [685.3, 59.1, 690.1, 59.853]],
  east: [[741.4, 81.1, 741.2, 76.4], [745.2, 80.6, 743.6, 76.8], [748.5, 79.6, 745.8, 76.8], [751.1, 77.2, 748, 75.6], [752.6, 73.8, 749.5, 72.9], [752.95, 69.721, 749.4, 69.164]],
};
const GARAGE = { // round the lower level, west side first, on the way south
  w: [[689.75, 31.3], [687.2, 47.6], [686.4, 52.6], [685.6, 57.3]], e: [[753.2, 69.6], [756, 52.2], [758.1, 40.2]],
};
const low = [], add = (kind, p) => { const [a, b, c] = plane(...p); low.push([kind, ...p.flatMap((q) => [r2(q[0]), r2(q[1])]), a, b, c]); };

// ---- the ramps -------------------------------------------------------------------------------------------
const ramps = {};
for (const [k, st] of Object.entries(RAMPS)) {
  const mid = st.map((s) => [(s[0] + s[2]) / 2, (s[1] + s[3]) / 2]), cum = [0]; for (let i = 1; i < mid.length; i++) cum.push(cum[i - 1] + Math.hypot(mid[i][0] - mid[i - 1][0], mid[i][1] - mid[i - 1][1]));
  const L = cum.at(-1); // eased at both ends over e metres, so that no car touches down
  const e = 2, at = (s) => (s < e ? (s * s) / (2 * e) : s > L - e ? L - e - ((L - s) * (L - s)) / (2 * e) : s - e / 2) / (L - e);
  ramps[k] = st.map((s, i) => [...s, r2(FOOT * at(cum[i])), r2(cum[i])]);
  for (let i = 0; i + 1 < st.length; i++) { const a = ramps[k][i], b = ramps[k][i + 1]; add(1, [[a[0], a[1], a[4]], [a[2], a[3], a[4]], [b[0], b[1], b[4]]]); add(1, [[a[2], a[3], a[4]], [b[2], b[3], b[4]], [b[0], b[1], b[4]]]); }
}
// ---- the lower level: one plane, a little lower towards the alley -------------------------------------
const W = RAMPS.west.at(-1), E = RAMPS.east.at(-1);
const garage = [...GARAGE.w, [W[0], W[1]], [W[2], W[3]], [E[2], E[3]], [E[0], E[1]], ...GARAGE.e, [754.6, r2(north(754.6))]];
const FLOOR = plane([690, face(690), FOOT], [750, face(750), FOOT], [724, north(724), ALLEY]);
// ---- the alley: columns of ground from the garage's edge to where the yards begin: [south, middle, north, how low] ----
const quest = (x) => 16.6 + (x - 597.9) * 0.16157 - 0.1, mid = (x) => 11 + (x - 578.7) * 0.14366 - 1.9;
const COL = [[655, 19.4, 0], [661, 19, 0.07], [668, 18.4, 0.28], [676, 17.2, 0.6], [683, 15.8, 0.88], [689.75, 14.6, 1], [689.9, 14.5, 1], [706, 14, 1], [722, 14.2, 1], [730, 14.8, 0.9], [738, 15.8, 0.62], [746, 17, 0.27], [751, 18.4, 0.07], [754.6, 20, 0]]
  .map(([x, zn, p]) => ({ s: [x, r2(x < 689.8 ? quest(x) : north(x)), r2(ALLEY * p)], m: [x, r2(mid(x)), r2(ALLEY * p)], n: [x === 689.9 ? 690.4 : x, zn, 0] }));
for (let i = 0; i + 1 < COL.length; i++) for (const [u, v] of [['s', 'm'], ['m', 'n']]) {
  const a = COL[i], b = COL[i + 1];
  for (const t of [[a[u], b[u], b[v]], [a[u], b[v], a[v]]]) if (Math.abs((t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0])) > 0.02) add(0, t);
}
garage.push(...COL.filter((c) => c.s[0] > 689.8 && c.s[0] < 754).map((c) => [c.s[0], c.s[1]]).reverse());
for (const t of tris(garage)) low.push([1, ...t.flatMap((p) => [r2(p[0]), r2(p[1])]), ...FLOOR]);
// ---- what lies round all that on the level -------------------------------------------------------------------
const out = [...COL.map((c) => c.n), COL.at(-1).m, COL.at(-1).s, [...GARAGE.e].reverse(), [...ramps.east].reverse().map((s) => [s[0], s[1]]), ramps.east.map((s) => [s[2], s[3]]), [...ramps.west].reverse().map((s) => [s[2], s[3]]), ramps.west.map((s) => [s[0], s[1]]), [...GARAGE.w].reverse()]
  .flatMap((p) => (Array.isArray(p[0]) ? p : [p])).map((p) => [r2(p[0]), r2(p[1])]).concat(COL.filter((c) => c.s[0] < 689.7).map((c) => [c.s[0], c.s[1]]).reverse(), [[COL[0].m[0], COL[0].m[1]]])
  .filter((p, i, l) => !i || Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) > 0.02);
const box = [650, 10, 764, 86], level = tris([[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]]], [out]).map((t) => t.flatMap((p) => [r2(p[0]), r2(p[1])]));

// ---- the raised level: pieces [name, outline, a, b, c] ------------------------------------------------------------
const I = (k) => ramps[k].map((s) => [s[2], s[3]]), [wi, ei] = [I('west'), I('east')];
const DRIVE = { west: [[697.1, 67.9], [702.4, 68.7], [702, 76], [697, 75.2]], east: [[734.35, 66.95], [741.35, 68.05], [741.2, 76.4], [733.95, 76.9]] };   // top, top, foot, foot
const STEPS = [[703.4, 72.52], [706.6, 73], [706.35, 74.65], [703.15, 74.17]];
const deck = [[689.9, 30.5], [758.1, 40.2], [756, 52.2], [753.2, 69.6], [752.95, 69.721], ...[...ei].reverse().slice(0, -1), [741.2, 76.4], DRIVE.east[1], DRIVE.east[0], DRIVE.east[3], [727.05, 75.8], [726.65, 78.05], [707.65, 75.05], [707.95, 73.2], [702.15, 72.33], DRIVE.west[1], DRIVE.west[0], ...wi.slice(2), [685.3, 59.1], [685.6, 57.3], [686.4, 52.6], [687.2, 47.6], [689.75, 31.3]];
const upper = [['deck', deck, [0, 0, DECK]]];
const slope = (name, q) => { const h = q.map((p, i) => [...p, i < 2 ? DECK : 0]); upper.push([name, [q[0], q[1], q[2]], plane(h[0], h[1], h[2])], [name, [q[0], q[2], q[3]], plane(h[0], h[2], h[3])]); };
slope('drive west', DRIVE.west); slope('drive east', DRIVE.east); slope('steps', STEPS);

// ---- walls: { k: kind, l: level (1 deck, 0 below), p: line, y: [foot, top] or one pair a point, t: half thickness } --------
const walls = [], wall = (k, l, p, y, t = 0.12) => walls.push({ k, l, p: p.map((q) => q.map(r2)), y: (Array.isArray(y[0]) ? y : p.map(() => y)).map((q) => q.map(r2)), t });
const GUARD = DECK + 0.72, lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
wall('guard', 1, [[690.1, 30.68], [757.95, 40.33]], [SOFFIT - 0.14, GUARD]);                    // over the alley
const wY = (k) => ramps[k].map((s) => s[4]);
wall('ramp', 1, wi.slice(1), wY('west').slice(1).map((y) => [y - 0.3, GUARD]));                     // the islands inside the curves
wall('ramp', 1, ei, wY('east').map((y, i) => [y - 0.3, i ? GUARD : DECK + 0.35]));
wall('ramp', 2, ramps.west.map((s) => [s[0], s[1]]), wY('west').map((y, i) => [y - 0.3, i ? 0.8 : 0.45]));   // their outer walls
wall('ramp', 2, ramps.east.map((s) => [s[0], s[1]]), wY('east').map((y, i) => [y - 0.3, i ? 0.8 : 0.45]));
wall('ramp', 1, [[697, 75.0], [697, 73.6], [696.95, 70.8], wi[1]], [[-0.2, 0.5], [-0.2, 0.75], [-0.6, 1.1], [wY('west')[1] - 0.3, GUARD]]);     // between the drive and the ramp
wall('front', 1, [lerp(DRIVE.west[1], DRIVE.west[2], 0.2), [702.15, 72.33], [702, 76]], [[0.3, GUARD], [-0.2, GUARD], [-0.2, 0.45]]);
wall('front', 1, [[702.15, 72.33], STEPS[0]], [-0.2, GUARD]); wall('front', 1, [STEPS[1], [707.95, 73.2]], [-0.2, GUARD]);
wall('front', 1, [STEPS[0], STEPS[3]], [[-0.2, GUARD], [-0.2, 0.5]]); wall('front', 1, [STEPS[1], STEPS[2]], [[-0.2, GUARD], [-0.2, 0.5]]);
wall('front', 1, [[707.95, 73.2], [707.65, 75.05], [726.65, 78.05], [727.05, 75.8], DRIVE.east[3]], [-0.2, GUARD]);
wall('front', 1, [DRIVE.east[3], lerp(DRIVE.east[3], DRIVE.east[0], 0.78)], [[-0.2, GUARD], [0.5, GUARD]]);
for (const e of [wi.at(-1), ei.at(-1)]) wall('portal', 1, [e, ...(e === wi.at(-1) ? [[685.3, 59.1]] : [[752.95, 69.721]])], [SOFFIT, GUARD]);   // the deck's edge over the ramps' doorways
wall('front', 1, [[741.2, 76.4], lerp(DRIVE.east[2], DRIVE.east[1], 0.78)], [[-0.2, DECK + 0.35], [0.4, DECK + 0.3]]);
// below: the earth behind the street face, the neighbours' foundations, the openings towards the alley
wall('earth', 0, [wi.at(-1), ei.at(-1)], [FOOT - 0.3, DECK], 0.1);
wall('earth', 0, [[W[0], W[1]], ...[...GARAGE.w].reverse()], [ALLEY - 0.2, DECK], 0.1);
wall('earth', 0, [[E[0], E[1]], ...GARAGE.e], [ALLEY - 0.2, DECK], 0.1);
// ---- columns: [x, z, half, foot, top] on lines across the building, every second post of the slab's sixteen bays -------
const columns = [], u = [0.9879, 0.1551], v = [-0.1551, 0.9879], P = (s, t) => [690.9 + u[0] * s + v[0] * t, 41.9 + u[1] * s + v[1] * t], bay = 66.4 / 8;
const floorY = (x, z) => FLOOR[0] * x + FLOOR[1] * z + FLOOR[2];
const gaps = [2, 5]; // the bays of the alley side without a low wall: a way out on foot (which ones: NOT RESOLVED)
for (let i = 0; i <= 8; i++) for (const [t, high] of [[-10.6, 0], [0.45, 1], [9.2, 1], [17.0, 1]]) {
  const s = Math.min(Math.max(bay * i, 0.45), 65.9), [x, z] = P(s, t);
  if (t === 9.2 && (i === 0 || i === 3 || i === 4)) continue;             // the stairs and lifts stand there
  if (t === 17 && i === 0) continue;                                      // the west ramp comes in there
  columns.push([r2(x), r2(z), 0.3, r2(floorY(x, z) - 0.2), high ? 4.3 : SOFFIT]);
}
// under the front block, on the deck: along its street front and along the covered drive behind it
for (const [a, b] of [[[708.15, 74.55], [726.35, 77.45]], [[709.15, 68.3], [727.75, 71.2]]]) for (const f of [0, 1 / 3, 2 / 3, 1]) { const q = lerp(a, b, f); columns.push([r2(q[0]), r2(q[1]), 0.3, DECK, 4.15]); }
const N = columns.filter((c) => c[4] === SOFFIT), alleyY = (x) => { for (let i = 0; i + 1 < COL.length; i++) if (x <= COL[i + 1].s[0]) { const a = COL[i].s, b = COL[i + 1].s; return a[2] + ((b[2] - a[2]) * (x - a[0])) / (b[0] - a[0] || 1); } return 0; };
for (let i = 0; i + 1 < N.length; i++) if (!gaps.includes(i)) { const y = Math.max(ALLEY + 0.85, Math.max(alleyY(N[i][0]), alleyY(N[i + 1][0])) + 0.45); wall('sill', 0, [[N[i][0] + 0.3, N[i][1]], [N[i + 1][0] - 0.3, N[i + 1][1]]], [ALLEY - 0.2, y > SOFFIT - 0.7 ? SOFFIT : y], 0.1); }
wall('sill', 0, [[689.9, 30.7], [N[0][0] - 0.2, N[0][1]]], [ALLEY - 0.2, SOFFIT], 0.1); wall('sill', 0, [N[8].slice(0, 2), [758, 40.45]], [ALLEY - 0.2, SOFFIT], 0.1);
// ---- closed blocks: [outline, foot, top]: the stair in the link to the neighbour, the lifts in the middle; the lobby on the deck ----
const box4 = (s0, s1, t0, t1) => [P(s0, t0), P(s1, t0), P(s1, t1), P(s0, t1)].map((p) => p.map(r2));
const blocks = { link: [[686.5, 52.9], [689.2, 53.3], [690, 47.7], [687.3, 47.3]], lifts: box4(23, 34.5, 5.5, 10.6) };
const lobby = box4(16.9, 41.2, 8, 17.35), posts = [-3.55, 3].map((s) => box4(29.05 + s, 29.6 + s, 17.3, 18.3)); // posts: the frame round its doors

// ---- parked cars: [x, z, heading of the nose (0: north, positive turns left), level] ---------------------------------
const cars = [], H = -Math.atan2(u[1], u[0]), car = (s, t, turn, l) => { const [x, z] = P(s, t); cars.push([r2(x), r2(z), r2(H + turn), l]); };
const slot = (i, n) => ((i * 7919 + n * 104729) % 97) / 97;                                                         // which bays are taken is ours
for (let i = 0; i < 24; i++) if (slot(i, 1) < 0.8) car(1.9 + i * 2.72, -8.0, -0.5, 1);                             // slanted, noses to the alley (seen from the air)
for (let i = 0; i < 23; i++) { const s = 2 + i * 2.72; if (s > 46 && s < 60 && slot(i, 2) < 0.7) car(s, 11.4, Math.PI, 1); if (s > 44.6 && slot(i, 3) < 0.66) car(s, 5.6, 0, 1); }
for (let i = 0; i < 24; i++) { const s = 1.9 + i * 2.72; if (slot(i, 4) < 0.62 && !gaps.some((g) => s > g * bay && s < (g + 1) * bay)) car(s, -7.6, 0, 0); if (s > 9 && s < 58 && slot(i, 5) < 0.6) car(s, 13.9, Math.PI, 0); }
for (const [s, t] of [[23, 27.3], [25.8, 27.3], [31.4, 27.3], [34.2, 27.3]]) car(s, t, Math.PI, 1);                      // under the front block
const near = (x, z, d) => columns.some((c) => Math.hypot(c[0] - x, c[1] - z) < d);

const data = { box, level, cells: low, upper: upper.map(([n, q, p]) => [n, q.map((s) => s.map(r2)), p]), deck: DECK, soffit: SOFFIT, floor: FLOOR, outline: out, garage: garage.map((p) => p.map(r2)), ramps, drives: DRIVE, steps: STEPS, walls, columns, blocks, lobby, posts, cars: cars.filter((c) => !near(c[0], c[1], 1.2)) };
const text = Object.entries(data).map(([k, val]) => `"${k}":${Array.isArray(val) && Array.isArray(val[0]) ? `[${val.map((q) => JSON.stringify(q)).join(',\n')}]` : JSON.stringify(val)}`).join(',\n');
fs.writeFileSync(new URL('../src/hojo-data.js', import.meta.url), `// Written by tools/hojo_levels.mjs: the levels, walls, columns and cars of the former hotel's decks and garage.\n// Read by src/land.js, src/hojo-grounds.js, tools/closeup/land.py and tools/closeup/hojo.py. The numbers are explained there.\nexport const HOJO = {\n${text}\n};\n`);
const area = (t, o = 0) => Math.abs((t[o + 2] - t[o]) * (t[o + 5] - t[o + 1]) - (t[o + 3] - t[o + 1]) * (t[o + 4] - t[o])) / 2, sum = (l, o) => l.reduce((a, t) => a + area(t, o), 0);
console.log(`${low.length} low triangles (${sum(low, 1).toFixed(1)} m2), ${level.length} level (${sum(level, 0).toFixed(1)}), box ${(box[2] - box[0]) * (box[3] - box[1])}; ${walls.length} walls, ${columns.length} columns, ${data.cars.length} cars`);
console.log('ramps', Object.values(ramps).map((r) => r.map((s) => `${s[5]}:${s[4]}`).join(' ')).join(' | '));

#!/usr/bin/env node
// The ground that lies lower than the avenue (src/land.js): one height everywhere, no slope but on the steps, a wall
// along every edge one could fall over, and the way from the court with the main door down to Buick Street, the north
// court and the car park and back.    node tools/test_land.mjs
import fs from 'node:fs';
import { buildCollision, decodeGlbSegments } from '../src/collision.js';
import { applyStreetRecords } from '../src/street-records.js';
import { buildRoadnet } from '../src/roadnet.js';
import { createSurface } from '../src/surface.js';
import { buildTransitLayout } from '../src/transit-data.js';
import { markDecks, planRiverBridges } from '../src/streets/river-bridges.js';
import { CELLS, KIND, LAND_BOX, LEDGE, OUTLINE, STAIR, aboveLand, landPieces, landSlope, landY, isLow, sinkFlat } from '../src/land.js';
import { drawLand } from '../src/streets/land-draw.js';
import { stuviBays } from '../src/stuvi-lot.js';
import { streetFurnitureWalls } from '../src/street-furniture-place.js';

const J = (f) => JSON.parse(fs.readFileSync(new URL(`../public/data/${f}`, import.meta.url)));
let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`${ok ? '  ok  ' : '  FAIL'} ${what}${more ? ` (${more})` : ''}`); };
const data = applyStreetRecords(J('ground.json'), J('street-records.json')), river = J('river.json'), net = buildRoadnet(J('roadnet.json'));
markDecks(data);
const col = buildCollision({ models: J('building-models.json'), footprints: J('building-footprints.json'), glbSegments: decodeGlbSegments(fs.readFileSync(new URL('../public/data/collision-glb-segments.bin', import.meta.url))).segments });
const surface = createSurface({ ground: data, net, layout: buildTransitLayout(data), collision: col });
const plan = planRiverBridges({ data, river, surface, collision: col, net }), { decks } = plan;
col.addWalls(plan.walls, 'river');
const H = (x, z, y) => decks.groundY(x, z, y, surface.surfaceY(x, z)), [X0, Z0, X1, Z1] = LAND_BOX;

// ---- the heights ----
{
  let twice = 0, steep = 0; const o = {}, at = [];
  for (let i = 0; i < 40000; i++) {
    const x = X0 + (X1 - X0) * ((i * 0.754877666) % 1), z = Z0 + (Z1 - Z0) * ((i * 0.569840291) % 1);
    const hits = CELLS.filter((c) => c.x0 <= x && c.x1 >= x && c.z0 <= z && c.z1 >= z && [0, 2, 4].every((k) => { const j = (k + 2) % 6; return (c.t[j] - c.t[k]) * (z - c.t[k + 1]) - (c.t[j + 1] - c.t[k + 1]) * (x - c.t[k]) >= -1e-9; })), h = hits.map((c) => c.a * x + c.b * z + c.c);
    if (h.length > 1 && Math.max(...h) - Math.min(...h) > 0.02) twice++;
    if (hits[0]?.kind === KIND.ground && Math.hypot(landSlope(x, z, o).a, o.b) > 0.19) { steep++; if (at.length < 5) at.push(`${x.toFixed(0)},${z.toFixed(0)} ${(Math.hypot(o.a, o.b) * 100).toFixed(0)} %`); }
  }
  check(twice === 0, 'one height at every place', `${twice}`); check(steep < 120, 'the ground is nowhere steeper than 19 %, but in a few corners', `${steep} of 40,000: ${at.join(' ')}`);
  const [hx, hz] = STAIR.head, [ux, uz] = STAIR.u, P = (s) => landY(hx + ux * s, hz + uz * s);
  check(Math.abs(P(0.05)) < 0.05 && Math.abs(P(5) + 2.12) < 0.02 && Math.abs(P(STAIR.end + 0.1) + 4.19) < 0.06, 'the steps lead from the court to the street', [0.05, 5, STAIR.end + 0.1].map((s) => P(s).toFixed(2)).join(' '));
  for (const [n, x, z] of [['the avenue', -700, -140], ['the lawn', -750, -262], ['the court', -699, -240], ['the alley', -790, -240], ['the western car park', -815, -349]]) check(landY(x, z) === 0, `${n} stays level with the avenue`);
}

// ---- the ground's triangles: nothing lost, nothing twice ----
{
  const b = { pos: [], col: [], ext: [], idx: [] }, low = { pos: [], col: [], ext: [], idx: [] };
  const put = (x, z) => { b.pos.push(x, 0, z); b.col.push(1, 1, 1); b.ext.push(0, 0, 0, 0); return b.pos.length / 3 - 1; };
  for (let x = X0 - 40; x < X1 + 40; x += 37) for (let z = Z0 - 40; z < Z1 + 40; z += 41) { const q = [put(x, z), put(x + 37, z), put(x + 37, z + 41), put(x, z + 41)]; b.idx.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
  const area = (B) => { let a = 0; for (let i = 0; i < B.idx.length; i += 3) { const [p, q, r] = [0, 1, 2].map((k) => B.idx[i + k] * 3), P = B.pos; a += Math.abs((P[q] - P[p]) * (P[r + 2] - P[p + 2]) - (P[q + 2] - P[p + 2]) * (P[r] - P[p])) / 2; } return a; };
  const cells = (k) => CELLS.filter((c) => c.x1 <= LAND_BOX[2] && (c.kind === KIND.ground) === k).reduce((s, { t }) => s + Math.abs((t[2] - t[0]) * (t[5] - t[1]) - (t[3] - t[1]) * (t[4] - t[0])) / 2, 0);
  const before = area(b); sinkFlat(b, low);
  check(Math.abs(before - area(b) - area(low) - cells(false)) < 1 && Math.abs(area(low) - cells(true)) < 1, 'what is cut out of the level is laid lower, whole', `${before.toFixed(0)} = ${area(b).toFixed(0)} + ${area(low).toFixed(0)} + ${cells(false).toFixed(0)} m2`);
  let off = 0; for (let i = 0; i < low.pos.length; i += 3) if (Math.abs(low.pos[i + 1] - landY(low.pos[i], low.pos[i + 2])) > 0.03 && isLow(low.pos[i], low.pos[i + 2])) off++;
  check(off < low.pos.length / 3 * 0.02, 'on the heights one walks at', `${off} of ${low.pos.length / 3} corners off (they lie on an edge)`);
  check(landPieces([-740, -300, -735, -300, -735, -295, -740, -295]).length > 0, 'openings are cut the same way');
  const [w] = aboveLand([{ pos: Float32Array.of(-740, -5.4, -300, -741, -5.4, -300, -740, -3, -300), idx: null }]).slice(-1); check(Math.abs(w.pos[1]) < 0.3 && w.pos[7] > 2, 'heights for the collision count from the ground there');
}

// ---- no edge without a wall ----
{
  const open = [];
  const edges = [...OUTLINE.map((p, i) => [p, OUTLINE[(i + 1) % OUTLINE.length], p[2]]), ...LEDGE.ring.map((p, i) => [p, LEDGE.ring[(i + 1) % 4], 'ledge'])];
  for (const [[ax, az], [bx, bz], kind] of edges) {
    const L = Math.hypot(bx - ax, bz - az), ex = (bx - ax) / L, ez = (bz - az) / L;
    for (let s = 0.2; s < L; s += 0.4) {
      const x = ax + ex * s, z = az + ez * s, p = [x - ez * 0.4, z + ex * 0.4], q = [x + ez * 0.4, z - ex * 0.4], drop = Math.abs(landY(...p) - landY(...q));
      if (drop < 0.35 || col.between(...p, ...q) || col.solidAt(...p) || col.solidAt(...q)) continue;
      if (!open.some((o) => Math.hypot(o[0] - x, o[1] - z) < 2)) open.push([x, z, kind, drop]);
    }
  }
  check(!open.length, 'a wall stands along every drop', open.slice(0, 12).map(([x, z, k, d]) => `${k} ${x.toFixed(1)},${z.toFixed(1)}: ${d.toFixed(1)} m`).join('; '));
}

// ---- the walls' faces meet at the corners ----
{
  const quads = [], K = new Proxy({}, { get: (o, k) => (k === 'quad' ? (...v) => quads.push(v) : k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } }), wall = (k) => (k === 'street' ? 'bank' : k), apart = [];
  drawLand(K);
  OUTLINE.forEach(([x, z, k], i) => {
    if (wall(k) !== wall(OUTLINE.at(i - 1)[2]) || !['bank', 'parapet'].includes(wall(k))) return;
    const at = new Set(quads.flat().filter((v) => Math.hypot(v[0] - x, v[2] - z) < 0.4 && Math.abs(v[1]) < 0.13).map((v) => `${v[0].toFixed(2)},${v[2].toFixed(2)}`)); if (at.size > 1) apart.push(`${x},${z}`);
  });
  check(!apart.length, 'no slit between two walls at a corner', apart.join('; '));
}

// ---- where one gets to on foot from the main door ----
{
  const S = 0.3, R = 0.35, B = [-870, -425, -600, -140], W = Math.ceil((B[2] - B[0]) / S), seen = new Float32Array(W * Math.ceil((B[3] - B[1]) / S)).fill(NaN), q = [];
  const free = (x, z) => col.isFree(x, z, R - 0.03, 0, 1.75), put = (i, j, y) => { seen[j * W + i] = y; q.push(i, j); };
  put(Math.round((-699 - B[0]) / S), Math.round((-240 - B[1]) / S), 0); const jumps = [];
  for (let h = 0; h < q.length; h += 2) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const i = q[h] + a, j = q[h + 1] + b, x = B[0] + i * S, z = B[1] + j * S; if (i < 0 || i >= W || z < B[1] || z >= B[3] - S || seen[j * W + i] === seen[j * W + i]) continue;
    if (!free(x, z)) continue;
    const y0 = seen[q[h + 1] * W + q[h]], y = H(x, z, y0); if (Math.abs(y - y0) > 0.35) { if (jumps.length < 12) jumps.push(`${x.toFixed(1)},${z.toFixed(1)}: ${(y - y0).toFixed(1)}`); continue; }
    put(i, j, y);
  }
  const at = (x, z) => { for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { const y = seen[(Math.round((z - B[1]) / S) + b) * W + Math.round((x - B[0]) / S) + a]; if (y === y) return y; } return NaN; };
  check(!jumps.length, 'nobody can step up or down more than a kerb', jumps.join('; '));
  for (const [n, x, z, y] of [['the landing of the steps', -684, -220, -2.12], ['the foot of the steps', -676, -218.8, -4.25], ['Buick Street', -664, -200, -3.2], ['the avenue', -700, -145, 0], ['the north court', -695, -282.5, -4.6], ['the car park', -745, -300, -5.4], ['the foot of the lawn\'s wall', -758, -274, -5.7], ['the yard', -790, -330, -2.6], ['the street behind', -740, -343, -5], ['the western car park', -815, -349, 0], ['the lawn', -750, -262, 0], ['the gym\'s door side', -770, -160, 0], ['the alley', -790, -240, 0], ['the arena\'s own doors', -816, -184, 0]]) { const g = at(x, z); check(Math.abs(g - y) < 0.6, `one can walk from the main door to ${n}`, `${g.toFixed(2)}`); }
}

// ---- cars in the car park ----
{ const x = -757.8, z = -341.2, w = streetFurnitureWalls([{ t: 'hydrant', x, z, h: 0, y: landY(x, z) }]); check(landY(x, z) < -4 && w.length === 4 && w.every((e) => Math.abs(e.base) < 0.01 && e.top > 0.4), 'a hydrant down there stops one', `${w.length}`); }
{ const b = stuviBays(); check(b.length > 80 && b.every(([x, z]) => x > -831 && x < -721 && !col.solidAt(x, z)), 'the bays lie in the open', `${b.length}`); }
// ---- lanes and walks ----
{
  const o = {}, j = []; for (const l of net.lanes) { let y = NaN; for (let s = 0; s <= l.length; s += 0.5) { net.sampleLane(l, s, o); if (o.x < X0 - 5 || o.x > X1 + 5 || o.z < Z0 - 5 || o.z > Z1 + 5) { y = NaN; continue; } const h = decks.laneY(o.x, o.z, l.layer, surface.surfaceY(o.x, o.z)); if (Math.abs(h - y) > 0.3) j.push(`lane ${l.id} ${o.x.toFixed(0)},${o.z.toFixed(0)} ${(h - y).toFixed(1)}`); y = h; } }
  check(!j.length, 'no car jumps', j.slice(0, 8).join('; '));
  const w = []; for (const e of net.walk.edges) { const a = net.walk.nodes[e.a], b = net.walk.nodes[e.b]; if (Math.max(a.x, b.x) < X0 || Math.min(a.x, b.x) > X1 || Math.max(a.z, b.z) < Z0 || Math.min(a.z, b.z) > Z1) continue; const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.25); let y = H(a.x, a.z); for (let k = 1; k <= n; k++) { const x = a.x + (b.x - a.x) * k / n, z = a.z + (b.z - a.z) * k / n, h = H(x, z, y); if (Math.abs(h - y) > 0.36 && !col.solidAt(x, z)) { w.push(`edge ${e.id} ${x.toFixed(0)},${z.toFixed(0)} ${(h - y).toFixed(1)}`); break; } y = h; } }
  check(!w.length, 'nobody walks over an edge', w.slice(0, 10).join('; '));
}
console.log(bad ? `${bad} failed` : 'all ok'); process.exit(bad ? 1 : 0);

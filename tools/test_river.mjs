// The raised ways, the water and the parkway: does everybody stand where the eye sees a floor, can the
// player get everywhere and nowhere wrong, and does nothing trap anybody?   node tools/test_river.mjs
import fs from 'node:fs';
import { buildCollision, decodeGlbSegments } from '../src/collision.js';
import { buildRoadnet } from '../src/roadnet.js';
import { buildTransitLayout } from '../src/transit-data.js';
import { createSurface } from '../src/surface.js';
import { markDecks } from '../src/streets/decks.js';
import { way } from '../src/streets/ways.js';
import { planRiverBridges } from '../src/streets/river-bridges.js';
import { waterEdges } from '../src/street-solids.js';

const J = (f) => JSON.parse(fs.readFileSync(new URL(`../public/data/${f}`, import.meta.url)));
let bad = 0;
const check = (ok, name, note = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${note ? `  (${note})` : ''}`); if (!ok) bad++; };
const data = J('ground.json'), river = J('river.json'), net = buildRoadnet(J('roadnet.json'));
const buf = fs.readFileSync(new URL('../public/data/collision-glb-segments.bin', import.meta.url));
const collision = buildCollision({ models: J('building-models.json'), footprints: J('building-footprints.json'), river, glbSegments: decodeGlbSegments(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)).segments ?? decodeGlbSegments(buf) });
collision.setBounds(data.bounds);
check(markDecks(data), 'the map ways the decks rest on are where they were');
const layout = buildTransitLayout(data), surface = createSurface({ ground: data, layout, net, collision });
const plan = planRiverBridges({ data, river, surface, collision, net }), { decks, water, K } = plan;
collision.addWalls(plan.walls, 'river'); collision.addWalls(waterEdges(data), 'street-solid');

// ---- budget and soundness of the mesh ----
const t = K.stats(); let nan = 0; const cells = [];
for (const c of K.cells.values()) { for (const v of c.pos) if (v !== v) nan++; if (c.tier === 'close') cells.push(c.pos.length / 9); }
check(nan === 0, 'no broken vertices'); check(t.main < 60000, 'far tier under 60,000 triangles', `${t.main}`); check(Math.max(...cells) < 4000, 'close cells under 4,000 triangles', `${Math.max(...cells)}`);

// ---- heights ----
const H = (x, z, y) => decks.groundY(x, z, y, surface.surfaceY(x, z));
let steps = [];
for (const e of net.walk.edges) {
  const ax = net.walk.nodeX[e.a], az = net.walk.nodeZ[e.a], bx = net.walk.nodeX[e.b], bz = net.walk.nodeZ[e.b], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.25);
  let y = H(ax, az); for (let k = 1; k <= n; k++) { const h = H(ax + (bx - ax) * k / n, az + (bz - az) * k / n, y); if (Math.abs(h - y) > 0.36) { steps.push(`edge ${e.id} [${ax.toFixed(0)},${az.toFixed(0)} ${bx.toFixed(0)},${bz.toFixed(0)}] ${(ax + (bx - ax) * k / n).toFixed(1)},${(az + (bz - az) * k / n).toFixed(1)}: ${y.toFixed(1)} to ${h.toFixed(1)}`); } y = h; }
}
check(steps.length === 0, 'no walking line jumps up or down', steps.slice(0, 12).join('; '));
steps = [];
const o = {};
for (const l of net.lanes) { let y = NaN; for (let s = 0; s <= l.length; s += 0.5) { net.sampleLane(l, s, o); const h = decks.laneY(o.x, o.z, l.layer, surface.surfaceY(o.x, o.z)); if (Math.abs(h - y) > 0.3) steps.push(`lane ${l.id} layer ${l.layer} ${o.x.toFixed(0)},${o.z.toFixed(0)}: ${y.toFixed(1)} to ${h.toFixed(1)}`); y = h; } }
check(steps.length === 0, 'no lane jumps', `${steps.length}: ${steps.slice(0, 14).join('; ')}`);

// ---- where can the player get to? flood from the river path at walking steps, on every level ----
const S = 0.6, R = 0.35, box = { x0: -430, x1: 640, z0: -430, z1: -60 }, seen = new Map();
const key = (i, j, y) => (i * 4096 + j) * 2 + (y > 1.8 ? 1 : 0);
const free = (x, z, y) => { const f = y > 1.5 ? y : 0; return collision.isFree(x, z, R - 0.03, f, f + 1.75); };
const flood = (sx, sz, sy) => {
  const q = [[Math.round((sx - box.x0) / S), Math.round((sz - box.z0) / S), sy]]; seen.set(key(...q[0]), sy);
  for (let h = 0; h < q.length; h++) { const [i, j, y] = q[h]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = box.x0 + (i + a) * S, z = box.z0 + (j + b) * S; if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) continue;
    const m = H(x - a * S / 2, z - b * S / 2, y), n = H(x, z, m), k = key(i + a, j + b, n); if (seen.has(k)) continue;
    if (Math.abs(n - y) > 0.7 || !free(x, z, n) || !free(x - a * S / 2, z - b * S / 2, m)) continue;
    seen.set(k, n); q.push([i + a, j + b, n]);
  } }
  return q.length;
};
flood(300, -154.5, 0);
const at = (x, z, y) => { for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const v = seen.get(key(Math.round((x - box.x0) / S) + a, Math.round((z - box.z0) / S) + b, y)); if (v !== undefined && Math.abs(v - y) < 0.8) return true; } return false; };
for (const [n, x, z, y] of [['the bridge, east walk', -249.8, -290, 6.6], ['the bridge, west walk', -264.6, -290, 6.6], ['the Cambridge end', -240, -395, 0], ['under the bridge', -268, -197.6, 0], ['the boardwalk', -280, -247.3, 0], ['the river path at the boathouse', -225, -216.4, 0], ['the chapel footbridge', 80.4, -163, 4.2], ['the footbridge at Silber Way', 561.8, -106, 4.2], ['its ramp', 570, -118.5, 3.3], ['the top of the west iron stair', -279.4, -181, 4.9], ['the avenue side', -276, -92, 0], ['the alley behind Bay State Road', 470, -92, 0]]) check(at(x, z, y), `one can walk to ${n}`);
const wetAt = [], lowAt = []; let inWater = 0, under = 0; for (const [k, y] of seen) { const c = Math.floor(k / 2), i = Math.floor(c / 4096), j = c % 4096, x = box.x0 + i * S, z = box.z0 + j * S; if (y < 1 && water.wet(x, z) && !water.covered(x, z)) { const p = way(data, 'p734').pts; let d = 9; for (let q = 0; q + 3 < p.length; q += 2) { const ex = p[q + 2] - p[q], ez = p[q + 3] - p[q + 1], u = Math.max(0, Math.min(1, ((x - p[q]) * ex + (z - p[q + 1]) * ez) / (ex * ex + ez * ez))); d = Math.min(d, Math.hypot(p[q] + ex * u - x, p[q + 1] + ez * u - z)); } if (d > 2.1) { inWater++; if (inWater % 40 === 1) wetAt.push(`${x.toFixed(0)},${z.toFixed(0)}`); } } if (y < 0.5 && decks.over(x, z) < 1.6 && H(x, z, 0) < 0.2 && decks.over(x, z) > 0.2) { under++; if (under % 40 === 1) lowAt.push(`${x.toFixed(1)},${z.toFixed(1)}:${decks.over(x, z).toFixed(1)}`); } }
check(inWater === 0, 'nobody walks on the water', `${inWater} cells ${wetAt.join(' ')}`); check(under === 0, 'nowhere under a deck too low to stand', `${under} cells ${lowAt.join(' ')}`);
const cut = []; for (let n = 0; n < net.walk.nodes.length; n++) { const x = net.walk.nodeX[n], z = net.walk.nodeZ[n]; if (x > box.x0 + 5 && x < box.x1 - 5 && z > box.z0 + 5 && z < box.z1 - 5 && !at(x, z, H(x, z)) && !at(x, z, 0)) cut.push(`${x.toFixed(0)},${z.toFixed(0)}`); }
check(cut.length < 4, 'the walking network is not cut off', `${cut.length}: ${cut.slice(0, 10).join(' ')}`);

console.log(bad ? `${bad} check(s) FAILED` : 'all river checks passed'); process.exit(bad ? 1 : 0);

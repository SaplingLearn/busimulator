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
import { deckLamps } from '../src/streets/deck-lamps.js';
import { placeCityLamps } from '../src/citylights.js';
import { footing, landY } from '../src/land.js';
import { applyStreetRecords } from '../src/street-records.js';

const J = (f) => JSON.parse(fs.readFileSync(new URL(`../public/data/${f}`, import.meta.url)));
let bad = 0;
const check = (ok, name, note = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${note ? `  (${note})` : ''}`); if (!ok) bad++; };
const data = applyStreetRecords(J('ground.json'), J('street-records.json')), river = J('river.json'), net = buildRoadnet(J('roadnet.json'));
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

// ---- nothing of the cuttings comes up through the road over them (a black line across the street, black boxes in it) ----
{
  const road = (x, z) => [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].every(([a, b]) => surface.isRoad(x + a, z + b)) && !decks.cut.open(x, z) && ![-3, 0, 3].some((a) => water.wet(x + a, z) || water.covered(x + a, z)), up = []; // (the stone bridges have a floor of their own)
  for (const { pos: p } of K.cells.values()) for (let i = 0; i < p.length; i += 9) {
    const y = [p[i + 1], p[i + 4], p[i + 7]], hi = Math.max(...y); if (Math.min(...y) > -0.4 || hi < -0.145 || hi > 0.3) continue;
    let x = 0, z = 0, n = 0; y.forEach((v, k) => { if (v > hi - 0.02) { x += p[i + k * 3]; z += p[i + k * 3 + 2]; n++; } }); x /= n; z /= n;
    if (road(x, z) && !up.some((q) => Math.hypot(q[0] - x, q[1] - z) < 3)) up.push([x, z]);
  }
  check(up.length < 5, 'nothing from under the streets stands out of them', `${up.length}: ${up.slice(0, 8).map((q) => q.map((v) => v.toFixed(1)).join()).join(' ')}`);
}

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

// ---- the bridge's lanes, riders, paint and lamps ----
{
  const B = decks.legs.find((l) => l.kind === 'bridge'), q = {}, mid = (l) => { net.sampleLane(l, l.length / 2, o); return decks.on(B, o.x, o.z, 0, q).hit && q.top > 1 ? { u: q.u, s: q.s, north: Math.cos(o.heading) > 0 } : null; };
  const cars = net.lanes.filter((l) => l.kind === 'lane' && l.layer === 3).map((l) => ({ l, at: mid(l) })).filter((e) => e.at), n = cars.filter((e) => e.at.north).length;
  check(n === 2 && cars.length === 3, 'the bridge has three lanes, two of them northbound', `${n} and ${cars.length - n}`);
  const rides = net.bikeways.filter((b) => b.kind === 'lane' && b.surface === 'green').map((b) => ({ b, at: mid(b) })).filter((e) => e.at && e.b.length > 100);
  check(rides.length === 2 && rides[0].at.north !== rides[1].at.north && rides.every((e) => (e.at.u > 0) === e.at.north), 'riders have a green lane each way, on their own side');
  const strips = [...cars.map((e) => [e.at.u, e.l.width]), ...rides.map((e) => [e.at.u, 1.5])].sort((x, y) => x[0] - y[0]), p = decks.station(B, B.length / 2);
  check(strips.every(([u, w], i) => u - w / 2 > -p.rl - 0.06 && u + w / 2 < p.rr + 0.06 && (!i || u - w / 2 > strips[i - 1][0] + strips[i - 1][1] / 2 - 0.06)), 'lanes and green fill the road from kerb to kerb without overlap', strips.map(([u, w]) => `${u.toFixed(1)}/${w}`).join(' '));
  const led = new Set(), go = (i) => { if (led.has(i)) return; led.add(i); for (const j of net.bikeways[i].next) go(j); }; for (const e of rides) go(e.b.id);
  check(rides.every((e) => e.b.next.length && net.bikeways.some((x) => x.next.includes(e.b.id))) && led.size > 12, 'the green lanes lead on at both ends', `${led.size} bikeways reached`);
  const jumps = []; for (const i of led) { const b = net.bikeways[i]; let y; for (let s = 0; s <= b.length; s += 0.4) { net.sampleLane(b, s, o); const h = H(o.x, o.z, y); if (y !== undefined && Math.abs(h - y) > 0.3) jumps.push(`${o.x.toFixed(0)},${o.z.toFixed(0)}: ${y.toFixed(1)} to ${h.toFixed(1)}`); y = h; } }
  check(!jumps.length, 'no rider jumps up or down', jumps.slice(0, 6).join('; '));
  const high = plan.paint.high, low = plan.paint.low, on = (x, z) => decks.on(B, x, z, 0, q).hit && q.road && q.top > 0.1;
  check(high.lines.length > 5 && high.lines.every(([, l]) => l.every((v, i) => i % 2 || on(v, l[i + 1]) || decks.on(B, v, l[i + 1], 1.7, q).hit)) && !low.lines.some(([, l]) => l.some((v, i) => i % 2 === 0 && i > 1 && i < l.length - 2 && on(v, l[i + 1]))), 'paint of the bridge is on its deck, none of it below', `${high.lines.length} lines, ${high.glyphs.length} signs`);
  const { placed } = placeCityLamps(data, J('building-footprints.json'), net, surface); deckLamps(decks, placed, { data, extra: plan.lamps });
  const own = placed.filter((L) => L.y !== undefined && decks.on(B, L.x, L.z, 0, q).hit), posts = own.filter((L) => L.look === 'river'), off = posts.filter((L) => { decks.on(B, L.x, L.z, 0, q); return q.road || Math.abs(q.top - L.y) > 0.05; });
  check(posts.length === 20 && !off.length, 'ten pairs of lamps stand on the walks of the bridge, at its height', `${posts.length}, ${own.length - posts.length} on the arches`);
  const under = placed.filter((L) => L.y === undefined && decks.over(L.x, L.z) < (L.kind === 1 ? 4.5 : 9.5)); check(!under.length, 'no lamp stands up through a deck', under.map((L) => `${L.x.toFixed(0)},${L.z.toFixed(0)}`).join(' '));
}

// ---- where can the player get to? flood from the river path at walking steps, on every level ----
const S = 0.6, R = 0.35, box = { x0: -430, x1: 640, z0: -430, z1: -60 }, seen = new Map();
const key = (i, j, y) => (i * 4096 + j) * 2 + (y - landY(box.x0 + i * S, box.z0 + j * S) > 1.8 ? 1 : 0);
const free = (x, z, y) => { const f = footing(x, y, z); return collision.isFree(x, z, R - 0.03, f, f + 1.75); };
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
flood(300, -154.5, landY(300, -154.5));
const at = (x, z, y) => { for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const v = seen.get(key(Math.round((x - box.x0) / S) + a, Math.round((z - box.z0) / S) + b, y)); if (v !== undefined && Math.abs(v - y) < 0.8) return true; } return false; };
for (const [n, x, z, y] of [['the bridge, east walk', -249.8, -290, 6.6], ['the bridge, west walk', -264.6, -290, 6.6], ['the Cambridge end', -240, -395, 0], ['under the bridge', -268, -197.6], ['the boardwalk', -280, -247.3], ['the river path at the boathouse', -225, -216.4], ['the chapel footbridge', 80.4, -163, 1.5], ['the footbridge at Silber Way', 561.8, -106, 0.9], ['its ramp', 570, -118.5, 0.3], ['the top of the west iron stair', -279.4, -181, 4.9], ['the avenue side', -276, -92, 0], ['the alley behind Bay State Road', 470, -92, 0]]) check(at(x, z, y ?? landY(x, z)), `one can walk to ${n}`);
const wetAt = [], lowAt = []; let inWater = 0, under = 0; for (const [k, y] of seen) { const c = Math.floor(k / 2), i = Math.floor(c / 4096), j = c % 4096, x = box.x0 + i * S, z = box.z0 + j * S; if (y < 1 && water.wet(x, z) && !water.covered(x, z)) { const p = way(data, 'p734').pts; let d = 9; for (let q = 0; q + 3 < p.length; q += 2) { const ex = p[q + 2] - p[q], ez = p[q + 3] - p[q + 1], u = Math.max(0, Math.min(1, ((x - p[q]) * ex + (z - p[q + 1]) * ez) / (ex * ex + ez * ez))); d = Math.min(d, Math.hypot(p[q] + ex * u - x, p[q + 1] + ez * u - z)); } if (d > 2.1) { inWater++; if (inWater % 40 === 1) wetAt.push(`${x.toFixed(0)},${z.toFixed(0)}`); } } if (y - landY(x, z) < 0.5 && decks.over(x, z) < 1.6 && H(x, z, landY(x, z)) - landY(x, z) < 0.2 && decks.over(x, z) > 0.2) { under++; if (under % 40 === 1) lowAt.push(`${x.toFixed(1)},${z.toFixed(1)}:${decks.over(x, z).toFixed(1)}`); } }
check(inWater === 0, 'nobody walks on the water', `${inWater} cells ${wetAt.join(' ')}`); check(under === 0, 'nowhere under a deck too low to stand', `${under} cells ${lowAt.join(' ')}`);
const cut = []; for (let n = 0; n < net.walk.nodes.length; n++) { const x = net.walk.nodeX[n], z = net.walk.nodeZ[n]; if (x > box.x0 + 5 && x < box.x1 - 5 && z > box.z0 + 5 && z < box.z1 - 5 && !at(x, z, H(x, z)) && !at(x, z, landY(x, z))) cut.push(`${x.toFixed(0)},${z.toFixed(0)}`); }
check(cut.length < 4, 'the walking network is not cut off', `${cut.length}: ${cut.slice(0, 10).join(' ')}`);

// ---- the footbridges, from the campus to the river path and back, as a player goes ----
for (const [n, line] of [['the chapel footbridge', [[77, -141], [78.6, -152.8], [82.1, -173.4], [82.65, -176.65], [82.7, -177.7], [81.6, -177.8], [76.3, -178.4]]],
  ['the footbridge at Silber Way', [[586.6, -90.8], [571.6, -92.1], [560.9, -93], [562.9, -119.4], [563.8, -119.3], [577.4, -117.7], [578.4, -118], [578.4, -120.1], [577.4, -120.15], [556.4, -122.6]]]]) for (const back of [false, true]) {
  const L = back ? [...line].reverse() : line; let y = landY(...L[0]), stop = '', top = -9;
  for (let k = 0; k + 1 < L.length && !stop; k++) { const [ax, az] = L[k], [bx, bz] = L[k + 1], m = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.1);
    for (let i = 1; i <= m && !stop; i++) { const x = ax + (bx - ax) * i / m, z = az + (bz - az) * i / m, h = H(x, z, y); if (Math.abs(h - y) > 0.25 || !free(x, z, h)) stop = `${x.toFixed(1)}, ${z.toFixed(1)}: ${y.toFixed(2)} to ${h.toFixed(2)}`; y = h; top = Math.max(top, y); } }
  check(!stop && top > 0.8 && Math.abs(y - landY(...L[L.length - 1])) < 0.1, `${n} leads ${back ? 'from the river to the campus' : 'from the campus to the river'}`, stop);
}

// ---- nobody steps off the edge of a deck, on any of them ----
const falls = []; let stood = 0;
for (const l of decks.legs) for (let s = 0; s <= l.length; s += 0.3) {
  const p = decks.station(l, s); if (p.y - landY(p.x, p.z) < 1.8) continue;
  for (let u = -p.l + 0.15; u < p.r; u += 0.3) {
    const x = p.x + p.nx * u, z = p.z + p.nz * u, y = H(x, z, p.y); if (Math.abs(y - p.y) > 0.5 || !free(x, z, y)) continue;
    stood++;
    for (const [a, b] of [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) { const n = H(x + a, z + b, y); if (n < y - 1 && free(x + a, z + b, y)) { if (!falls.some((f) => Math.hypot(f[0] - x, f[1] - z) < 3)) falls.push([x, z, l.id, y - n]); } }
  }
}
check(stood > 5000 && !falls.length, 'nobody steps off the edge of a deck', `${stood} places; ${falls.slice(0, 12).map(([x, z, id, d]) => `${id} ${x.toFixed(1)},${z.toFixed(1)}: ${d.toFixed(1)} m`).join('; ')}`);

// ---- where two raised roads part there is no slit to fall through (5 m down to the street, once) ----
const slits = [];
for (const [X, Z, Y] of [[1243.5, -3.7, 5.2], [1243.59, -2.21, 5.2], [1233.66, -9.89, 5.16], [1133.08, -90.27, 1.89]]) for (let i = -30; i <= 30; i++) for (let j = -30; j <= 30; j++) {
  const x = X + i * 0.02, z = Z + j * 0.02; if (free(x, z, Y) && H(x, z, Y) < Y - 0.8 && slits.length < 9) slits.push(`${x.toFixed(2)},${z.toFixed(2)}: ${H(x, z, Y).toFixed(1)}`);
}
check(!slits.length, 'no slit between raised roads that part', slits.join('; '));

// ---- the footways the map leads over the water have a floor and railings: to the far end, and not into the water ----
for (const [n, sx, sz, tx, tz] of [['the loop at the Cambridge-bound bridge', 1448.9, -231.2, 1445.2, -264.1], ['the footbridge over the Muddy River', 1246.5, -19.6, 1224.1, -11.6]]) {
  const T = 0.3, got = new Set(['0,0']), q = [[0, 0]]; let there = false, wet = 0;
  for (let h = 0; h < q.length; h++) { const [i, j] = q[h], x = sx + i * T, z = sz + j * T;
    if (Math.hypot(x - tx, z - tz) < 0.5) there = true;
    if (water.wet(x, z) && !water.covered(x, z)) wet++;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${i + a},${j + b}`, X = x + a * T, Z = z + b * T; if (got.has(k) || Math.abs(X - sx) > 45 || Math.abs(Z - sz) > 45 || !collision.isFree(X, Z, R - 0.03, 0, 1.75)) continue; got.add(k); q.push([i + a, j + b]); } }
  check(there && !wet, `one can walk over ${n}, dry`, `${there ? '' : 'the far end is not reached; '}${wet} places in the water`);
}

console.log(bad ? `${bad} check(s) FAILED` : 'all river checks passed'); process.exit(bad ? 1 : 0);

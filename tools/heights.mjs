// What is really drawn above and below a place: for tools/test_tree_heights.mjs. Every still surface of the game one
// could stand on (ground, low ground, decks, banks, steps, platforms, roofs, awnings, water) cut by upright lines.
// Nothing is asked of standY() or any other rule for heights, so it can judge them.
//
//   await drawnAt(points, w)   points: [{ x, z }]; w: loadWorld() of tools/robot/world.mjs
//     each gets .hits: [{ y, of }], the lowest first; of: 'ground' 'low' 'deck' 'station' 'water' 'building' 'detail' 'beyond'
import fs from 'node:fs';
import zlib from 'node:zlib';
import { decodeDetail } from '../src/buildings.js';
import { readGlbTriangles } from '../src/collision.js';
import { townSteps } from '../src/beyond-town.js';
import { atOnce } from '../src/baked.js';
import { PALETTE } from '../src/ground.js';
import { decodePack } from '../src/pack.js';

const C = 4, LEVEL = 0.5; // m of a square of the grid; how level (the normal's y) a face must be to carry something
const file = (name) => { const b = fs.readFileSync(new URL(`../public/${name}`, import.meta.url)); return b[0] === 0x1f ? zlib.gunzipSync(b) : b; };

/** The town outside the map as src/beyond.js gets it: { meta, arrays, town }. */
export function readBeyond() {
  const b = file('data/beyond.bin'), { meta, arrays } = decodePack(new Uint8Array(b.buffer, b.byteOffset, b.byteLength));
  return { meta, arrays, town: atOnce(townSteps(arrays, meta, { road: PALETTE.road, sidewalk: PALETTE.sidewalk })) };
}

export function drawnAt(points, w) {
  const cells = new Map(), key = (i, j) => i * 100003 + j;
  for (const p of points) { p.hits = []; const k = key(Math.floor(p.x / C), Math.floor(p.z / C)), l = cells.get(k); if (l) l.push(p); else cells.set(k, [p]); }
  const tri = (of, P, a, b, c) => {
    const ax = P[a], az = P[a + 2], bx = P[b], bz = P[b + 2], cx = P[c], cz = P[c + 2], den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(den) < 1e-6) return;
    const x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), z0 = Math.min(az, bz, cz), z1 = Math.max(az, bz, cz); let level = -1;
    for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) for (const p of cells.get(key(i, j)) ?? []) {
      if (p.x < x0 || p.x > x1 || p.z < z0 || p.z > z1) continue;
      const u = ((bz - cz) * (p.x - cx) + (cx - bx) * (p.z - cz)) / den, v = ((cz - az) * (p.x - cx) + (ax - cx) * (p.z - cz)) / den; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      if (level < 0) { const ay = P[a + 1] - P[c + 1], by = P[b + 1] - P[c + 1], nx = ay * (bz - cz) - (az - cz) * by, nz = (ax - cx) * by - ay * (bx - cx); level = Math.abs(den) / Math.hypot(nx, den, nz); }
      if (level < LEVEL) return;
      const y = u * P[a + 1] + v * P[b + 1] + (1 - u - v) * P[c + 1]; if (!p.hits.some((h) => h.of === of && Math.abs(h.y - y) < 0.01)) p.hits.push({ y: Math.round(y * 1000) / 1000, of });
    }
  };
  const mesh = (of, P, idx, from = 0, count = Infinity) => { const n = Math.min(count, (idx ? idx.length : P.length / 3) - from); for (let i = from; i < from + n; i += 3) if (idx) tri(of, P, idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3); else tri(of, P, i * 3, i * 3 + 3, i * 3 + 6); };
  const whole = (of, o) => mesh(of, o.geometry.attributes.position.array, o.geometry.index?.array ?? null);
  const parts = (of, o, kinds) => { const P = o.geometry.attributes.position.array, idx = o.geometry.index?.array ?? null; for (let i = 0; i < o.chunks.count; i++) if (!(o.chunks.near[i] > 0) && kinds.test(o.chunks.kind[i])) { const r = o.getGeometryRangeAt(i); mesh(of, P, idx, r.start, r.count); } };
  w.still.ground.traverse((o) => { if (!o.isMesh || /skirt|depth/.test(o.name)) return; const of = /low/.test(o.name) ? 'low' : 'ground'; if (o.chunks) parts(of, o, /./); else whole(of, o); });
  w.still.transit.traverse((o) => { if (o.name === 'transit-static') parts('station', o, /station|shelter|bed/); });
  w.still.scene.traverse((o) => { if (o.name === 'river-structures') parts('deck', o, /main/); if (o.name === 'river-water') whole('water', o); });
  for (const m of readGlbTriangles(file('models/buildings-charles-river.glb'))) mesh('building', m.pos, m.idx);
  for (const m of decodeDetail(new Uint8Array(file('models/buildings-charles-river-detail.bin')), null).children) whole('detail', m);
  for (const p of points) p.hits.sort((a, b) => a.y - b.y);
  return { mesh, sort: () => { for (const p of points) p.hits.sort((a, b) => a.y - b.y); } };
}

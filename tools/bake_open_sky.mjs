#!/usr/bin/env node
// Bake public/data/open-sky.bin: the highest roof over every square metre of the campus (src/open-sky.js reads it).
//
//   npm run open-sky        some seconds; after `buildings`, or when shelters, the canopy at Kenmore or a bridge change
//
// Seen from above, every face the game draws there that is level enough to keep the weather off: roofs, eaves, awnings,
// balconies (both building files), the shelters and canopies at the stops, and the bridges' decks. Cells of half a metre are filled
// first; a square metre then has the second highest of its four, so a pipe or a sill is no roof. In half metres above the
// street's level; 0 where nothing is higher than LEAST. tools/test_open_sky.mjs makes it once more and says when the file is old.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { installShims, read, ROOT } from './world-shims.mjs';
import { decodeDetail } from '../src/buildings.js';
import { loadCollision, readGlbTriangles } from '../src/collision.js';
import { fetchGround } from '../src/ground.js';
import { LEAST, OPEN_SKY_PATH, STEP } from '../src/open-sky.js';
import { encodePack } from '../src/pack.js';
import { loadRoadnet } from '../src/roadnet.js';
import { createRiverBridges, markDecks } from '../src/streets/river-bridges.js';
import { createSurface } from '../src/surface.js';
import { buildTransit } from '../src/transit.js';

const LEVEL = 0.3;  // the normal's y from which on a face keeps something off: a steep roof does, a wall does not
const FINE = 0.5;   // m

/** Every face of what stands over somebody's head: fn(positions, a, b, c), the corners' places in the list. */
async function faces(fn) {
  const each = (P, idx, from = 0, count = Infinity) => { const n = Math.min(count, (idx ? idx.length : P.length / 3) - from); for (let i = from; i < from + n; i += 3) if (idx) fn(P, idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3); else fn(P, i * 3, i * 3 + 3, i * 3 + 6); };
  const file = (f) => { const b = read(f); return b[0] === 0x1f ? zlib.gunzipSync(b) : b; };
  for (const m of readGlbTriangles(file('models/buildings-charles-river.glb'))) each(m.pos, m.idx);
  for (const m of decodeDetail(new Uint8Array(file('models/buildings-charles-river-detail.bin')), null).children) each(m.geometry.attributes.position.array, m.geometry.index.array);
  // the stops and the bridges are made by the game's own code (as in tools/robot/world.mjs)
  const base = await fetchGround(), collision = await loadCollision(), scene = new THREE.Scene();
  markDecks(base.data);
  const transit = buildTransit(base.data);
  collision.setBounds(base.data.bounds); collision.addWalls(transit.walls, 'transit');
  const net = await loadRoadnet({ THREE, scene, params: new URLSearchParams() }), surface = createSurface({ ground: base.data, layout: transit.layout, net, collision });
  transit.finish?.({ surface, net, collision });
  createRiverBridges({ scene, data: base.data, river: base.river, collision, surface, net });
  scene.add(transit.group);
  scene.traverse((o) => {
    if (!o.geometry || !['transit-static', 'transit-glass', 'river-structures'].includes(o.name)) return;
    const P = o.geometry.attributes.position.array, idx = o.geometry.index?.array ?? null;
    if (o.chunks) for (let i = 0; i < o.chunks.count; i++) { const r = o.getGeometryRangeAt(i); each(P, idx, r.start, r.count); } else each(P, idx);
  });
  return base.data.bounds;
}

/** { meta, top } as the game's files are now. */
export async function bakeOpenSky() {
  const { minX, maxX, minZ, maxZ } = JSON.parse(read('data/ground.json')).bounds, w = Math.ceil(maxX - minX), h = Math.ceil(maxZ - minZ), W = w / FINE, H = h / FINE;
  const fine = new Uint8Array(W * H);
  await faces((P, a, b, c) => {
    const ay = P[a + 1], by = P[b + 1], cy = P[c + 1];
    if (ay < LEAST && by < LEAST && cy < LEAST) return;
    const ax = P[a], az = P[a + 2], bx = P[b], bz = P[b + 2], cx = P[c], cz = P[c + 2], den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(den) < 1e-6) return;
    const nx = (ay - cy) * (bz - cz) - (az - cz) * (by - cy), nz = (ax - cx) * (by - cy) - (ay - cy) * (bx - cx);
    if (Math.abs(den) / Math.hypot(nx, den, nz) < LEVEL) return;
    const c0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - minX) / FINE - 0.5)), c1 = Math.min(W - 1, Math.floor((Math.max(ax, bx, cx) - minX) / FINE - 0.5));
    const r0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) - minZ) / FINE - 0.5)), r1 = Math.min(H - 1, Math.floor((Math.max(az, bz, cz) - minZ) / FINE - 0.5));
    for (let r = r0; r <= r1; r++) for (let q = c0; q <= c1; q++) {
      const x = (q + 0.5) * FINE + minX, z = (r + 0.5) * FINE + minZ, u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / den, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / den;
      if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      const y = u * ay + v * by + (1 - u - v) * cy; if (y < LEAST) continue;
      const k = Math.min(255, Math.round(y / STEP)), i = r * W + q; if (k > fine[i]) fine[i] = k;
    }
  });
  const top = new Uint8Array(w * h);
  for (let r = 0, i = 0; r < h; r++) for (let c = 0; c < w; c++, i++) {
    const j = r * 2 * W + c * 2, a = fine[j], b = fine[j + 1], d = fine[j + W], e = fine[j + W + 1], x = Math.max(a, b), y = Math.max(d, e);
    top[i] = Math.max(Math.min(x, y), x >= y ? Math.min(a, b) : Math.min(d, e));
  }
  return { meta: { minX, minZ, w, h, cell: 1 }, top };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  installShims(); const info = console.info; console.info = () => {};
  const t0 = performance.now(), { meta, top } = await bakeOpenSky(); console.info = info;
  const bytes = zlib.gzipSync(encodePack(meta, [{ name: 'top', array: top, how: 'raw' }]), { level: 9 });
  fs.writeFileSync(path.join(ROOT, 'public', OPEN_SKY_PATH), bytes);
  let n = 0, most = 0; for (const v of top) { if (v) n++; if (v > most) most = v; }
  console.log(`public/${OPEN_SKY_PATH}: ${meta.w} x ${meta.h} m, ${(n / 1e4).toFixed(1)} ha under a roof, the highest ${most * STEP} m, ${(bytes.length / 1024).toFixed(0)} KB, in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
}

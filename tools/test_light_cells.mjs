// Lit windows (src/light-cells.js): nothing that can be seen is left out, and most of the rest is.
//   node tools/test_light_cells.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { corners, decodeLitWindows } from '../src/citylights-windows.js';
import { groupsOf, listCells, orderOf } from '../src/light-cells.js';

const file = fs.readFileSync(new URL('../public/data/lit-windows.bin', import.meta.url));
const d = await decodeLitWindows(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)), n = d.n;
const raw = new Float32Array(n * 12), pos = new Float32Array(n * 12);
for (let i = 0; i < n; i++) corners(d, i, raw, i * 12);
const order = orderOf(raw, n);
assert.equal(new Set(order).size, n, 'a window is lost or there twice');
order.forEach((i, k) => pos.set(raw.subarray(i * 12, i * 12 + 12), k * 12));
const G = groupsOf(pos, n);
assert.equal(G.size.reduce((a, b) => a + b, 0), n);

const REACH = 1300, starts = new Int32Array(G.count), counts = new Int32Array(G.count), on = new Uint8Array(n);
let seed = 7; const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 4000), m = new THREE.Matrix4(), f = new THREE.Frustum(), p = new THREE.Vector3(), planes = new Float64Array(24);
let must = 0, drawn = 0, runs = 0, few = 0, views = 0;
for (let v = 0; v < 160; v++) {
  const o = Math.floor(rnd() * n) * 12; // somewhere before some window
  cam.position.set(pos[o] + (rnd() - 0.5) * 60, v % 8 ? 1.7 : 5 + rnd() * 60, pos[o + 2] + (rnd() - 0.5) * 60);
  cam.rotation.set((rnd() - 0.5) * 0.5, rnd() * 2 * Math.PI, 0, 'YXZ'); cam.updateMatrixWorld();
  f.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  f.planes.forEach((q, k) => planes.set([q.normal.x, q.normal.y, q.normal.z, q.constant], k * 4));
  const { x, y, z } = cam.position, r = listCells(G, x, z, planes, REACH, null, 0, starts, counts);
  on.fill(0); for (let k = 0; k < r; k++) { on.fill(1, starts[k], starts[k] + counts[k]); drawn += counts[k]; }
  runs += r; views++;
  few += listCells(G, x, z, planes, REACH, null, 500, starts, counts);
  for (let i = 0; i < n; i++) {
    if (on[i]) continue;
    const c = i * 12, ux = pos[c + 3] - pos[c], uy = pos[c + 4] - pos[c + 1], uz = pos[c + 5] - pos[c + 2], vx = pos[c + 9] - pos[c], vy = pos[c + 10] - pos[c + 1], vz = pos[c + 11] - pos[c + 2];
    if ((x - pos[c]) * (uy * vz - uz * vy) + (y - pos[c + 1]) * (uz * vx - ux * vz) + (z - pos[c + 2]) * (ux * vy - uy * vx) <= 1e-4) continue; // turned away
    if (Math.max(Math.abs(pos[c] - x), Math.abs(pos[c + 2] - z)) > REACH) continue;
    for (let k = 0; k < 12; k += 3) assert.ok(!f.containsPoint(p.set(pos[c + k], pos[c + k + 1], pos[c + k + 2])), `view ${v}: window at ${pos[c]}, ${pos[c + 1]}, ${pos[c + 2]} is in sight of ${x}, ${y}, ${z} and left out`);
    must++;
  }
}
const share = drawn / views / n;
assert.ok(share < 0.3, `${(share * 100).toFixed(0)} % of all windows are drawn on average`);
assert.ok(few / views < 40, `${(few / views).toFixed(0)} runs where a run is a draw call`);
console.log(`light cells: ${n} windows in ${G.count} groups; ${views} views: ${(share * 100).toFixed(1)} % drawn, ${(runs / views).toFixed(0)} runs (${(few / views).toFixed(0)} without multi-draw), nothing in sight left out`);

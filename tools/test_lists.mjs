// What is drawn of the fixed world is worked out only where something can have changed (src/chunks.js, src/culling.js,
// src/facing.js). It must be the same as when everything is worked out anew for every picture:   node tools/test_lists.mjs
// A camera walks, turns, jumps and flies through made-up houses and streets, and the sun moves. Two sets of the same
// parts are asked: one that remembers, and one that is made to forget before every picture.
import * as THREE from 'three';
import fs from 'node:fs';
import { ChunkedBatch } from '../src/chunks.js';
import { buildCollision, decodeGlbSegments } from '../src/collision.js';
import { createCulling } from '../src/culling.js';
import { drawsAreDear } from '../src/multi-draw.js';
import { BAKED_PATH } from './bake_collision.mjs';

let seed = 11, bad = 0;
const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
const J = (f) => JSON.parse(fs.readFileSync(new URL(`../public/data/${f}`, import.meta.url)));
const models = J('building-models.json'), segments = decodeGlbSegments(fs.readFileSync(new URL(`../${BAKED_PATH}`, import.meta.url))).segments;
const collision = buildCollision({ models, footprints: J('building-footprints.json'), glbSegments: segments });

const LIMITS = [[0, 60], [0, 150], [0, 700], [0, Infinity], [90, 400]];
const plan = Array.from({ length: 4000 }, () => ({ x: rnd(-900, 1100), z: rnd(-160, 160), size: [rnd(1, 50), rnd(0.1, 25), rnd(1, 50)], turn: rnd(0, 6), limits: LIMITS[Math.floor(rnd(0, 5))], flat: rnd() < 0.2, casts: rnd() < 0.05 }));
async function world() {
  const parts = plan.map((p) => {
    const g = new THREE.BoxGeometry(...p.size, 2, 2, 2).rotateY(p.turn).translate(p.x, p.size[1] / 2, p.z); g.deleteAttribute('uv');
    return { geometry: g, kind: 'made-up', near: p.limits[0], far: p.limits[1], cell: [Math.floor(p.x / 200), Math.floor(p.z / 200)], noShadow: p.flat, onlyShadow: p.casts && !p.flat };
  });
  const material = new THREE.MeshLambertMaterial(), group = new THREE.Group(), half = parts.length / 2;
  const batches = [new ChunkedBatch(parts.slice(0, half), material, 'a', { facing: true }), new ChunkedBatch(parts.slice(half), material, 'b', { facing: true })];
  batches[1].painter = true; group.add(...batches);
  const camera = new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 6000), ctx = { camera, frustum: new THREE.Frustum(), scene: { fog: new THREE.Fog(0, 500, 2600) }, buildings: { group }, collision, models };
  return { ctx, camera, batches, material, culling: await createCulling(ctx) };
}
const kept = await world(), anew = await world(), sun = new THREE.OrthographicCamera(-120, 120, 120, -120, 0.5, 900), M = new THREE.Matrix4();
const listOf = (b) => { const out = []; for (let k = 0; k < b._multiDrawCount; k++) out.push(b._multiDrawStarts[k], b._multiDrawCounts[k]); return out.join(); };
function forget({ batches, culling }) { culling.api.manage(...[]); for (const b of batches) { b._kept = [null, null]; b._liveOf = -1; } }

const at = new THREE.Vector3(0, 1.7, 40), look = new THREE.Euler(0, 1, 0, 'YXZ'); let pieces = 0, views = 0, msKept = 0, msAnew = 0;
for (let step = 0; step < 6000; step++) {
  const way = Math.floor(step / 500) % 4; // walks, runs, flies, stands
  if (step % 700 === 699) at.set(rnd(-800, 1000), 1.7, rnd(-300, 300));
  look.y += way === 3 ? 0 : rnd(-0.03, 0.032); at.y = way === 2 ? Math.min(60, at.y + 0.2) : 1.7;
  const go = [0.03, 0.12, 0.6, 0][way]; at.x -= Math.sin(look.y) * go; at.z -= Math.cos(look.y) * go;
  drawsAreDear.value = Math.floor(step / 250) % 2 === 1;
  const h = 0.6 + step * 1e-4; sun.position.set(at.x + Math.cos(h) * 400, 300, at.z + Math.sin(h) * 400); sun.lookAt(at.x, 0, at.z); sun.updateMatrixWorld(true); sun.matrixWorldInverse.copy(sun.matrixWorld).invert();
  const lists = [kept, anew].map((w) => {
    w.camera.position.copy(at); w.camera.quaternion.setFromEuler(look); w.camera.updateMatrixWorld(true); w.camera.matrixWorldInverse.copy(w.camera.matrixWorld).invert();
    w.ctx.frustum.setFromProjectionMatrix(M.multiplyMatrices(w.camera.projectionMatrix, w.camera.matrixWorldInverse));
    if (w === anew) forget(w);
    const t0 = performance.now(), out = [];
    w.culling.update(1 / 60);
    for (const b of w.batches) { b.onBeforeRender(null, null, w.camera, b.geometry, w.material); out.push(listOf(b)); b.onBeforeShadow(null, b, w.camera, sun, b.geometry, w.material); out.push(listOf(b)); }
    if (w === kept) msKept += performance.now() - t0; else msAnew += performance.now() - t0;
    pieces += w.batches[0]._multiDrawCount; views++;
    return out;
  });
  lists[0].forEach((l, k) => { if (l !== lists[1][k] && bad++ < 5) console.log(`  WRONG: picture ${step}, list ${k} (house, its shadow, street, its shadow) is another one`); });
}
{ // from a room high up what has highIn is drawn no farther than from the street (the footpaths of the whole town would be too much there); and src/main.js says so where it is read
  const part = (kind, x) => ({ geometry: new THREE.BoxGeometry(4, 1, 4).translate(x, 0, 0), kind, cell: [Math.floor(x / 200), 0], far: 100 }), b = new ChunkedBatch([10, 1200].map((x) => part('ground-paths', x)), new THREE.MeshBasicMaterial(), 'paths'), group = new THREE.Group(); group.add(b);
  const camera = new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 6000), ctx = { camera, frustum: new THREE.Frustum(), scene: { fog: new THREE.Fog(0, 500, 9000) }, buildings: { group }, collision, models, params: new URLSearchParams('occlusion=0') }, c = await createCulling(ctx), far = () => { c.update(1 / 60); return [0, 1].map((i) => c.api.farOf(b, i)); };
  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'); camera.position.set(0, 76, 0); camera.updateMatrixWorld(true); const out = far(); c.api.indoors = true; const inside = far(); c.api.indoors = false; const again = far();
  if (!(out[1] > 3000 && inside[1] < 1000 && again[1] === out[1])) { bad++; console.log(`  WRONG: from a room footpaths are drawn to ${inside[1]} m, from the air to ${out[1]}, and then ${again[1]}`); }
  if (!/culling\.api\.indoors = systems\.interiors\?\.mode === 'inside'/.test(main)) { bad++; console.log('  WRONG: src/main.js does not tell the culling that he is in a room'); }
}
if (pieces / views < 20) { bad++; console.log('  WRONG: next to nothing was drawn, this proves nothing'); }
console.log(`${views / 2} pictures, ${(pieces / views).toFixed(0)} pieces in the first list; ${(msKept / views * 2).toFixed(3)} ms a picture remembering, ${(msAnew / views * 2).toFixed(3)} anew`);
console.log(bad ? `${bad} wrong` : 'all lists the same');
process.exit(bad ? 1 : 0);

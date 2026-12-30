// What src/occlusion.js hides may never be in sight:   node tools/test_occlusion.mjs [places]
// From places in the streets, at eye height and higher, it fills the depth buffer and follows sight lines through its
// pixels to the drawn triangles. Whatever the buffer says ("beyond so many metres everything is hidden"), a drawn face or
// the ground must stand in the way by then. And it has to hide a good deal, or the test would prove nothing.
import fs from 'node:fs';
import * as THREE from 'three';
import { buildCollision, decodeGlbSegments, readGlbTriangles } from '../src/collision.js';
import { createOccluders, OCC } from '../src/occlusion.js';
import { BAKED_PATH, GLB_PATH } from './bake_collision.mjs';

const J = (f) => JSON.parse(fs.readFileSync(new URL(`../public/data/${f}`, import.meta.url)));
const places = Number(process.argv[2] ?? 3000), RAYS = 400, SLACK = 1, CELL = 8;
const models = J('building-models.json'), baked = decodeGlbSegments(fs.readFileSync(new URL(`../${BAKED_PATH}`, import.meta.url))).segments;
const collision = buildCollision({ models, footprints: J('building-footprints.json'), glbSegments: baked }), occ = await createOccluders({ collision, camera: {}, models });

// the drawn triangles, filed by where they stand
const T = [];
for (const { pos, idx } of readGlbTriangles(fs.readFileSync(new URL(`../${GLB_PATH}`, import.meta.url)))) for (let i = 0; i + 2 < idx.length; i += 3) for (const k of [0, 1, 2]) { const v = idx[i + k] * 3; T.push(pos[v], pos[v + 1], pos[v + 2]); }
const F = Float64Array.from(T), cells = new Map(), key = (x, z) => (x + 5000) * 10000 + z + 5000;
for (let t = 0; t < F.length; t += 9) for (let x = Math.floor(Math.min(F[t], F[t + 3], F[t + 6]) / CELL); x <= Math.floor(Math.max(F[t], F[t + 3], F[t + 6]) / CELL); x++) for (let z = Math.floor(Math.min(F[t + 2], F[t + 5], F[t + 8]) / CELL); z <= Math.floor(Math.max(F[t + 2], F[t + 5], F[t + 8]) / CELL); z++) { const k = key(x, z), l = cells.get(k); if (l) l.push(t); else cells.set(k, [t]); }
/** Does a face that looks at the eye cross the sight line within `far`? d: direction, metres of depth. */
function blocked(o, d, far) {
  const flat = Math.hypot(d[0], d[2]), step = CELL / 2 / flat; let lx = NaN, lz = NaN;
  for (let s = 0; ; s += step) {
    const at = Math.min(s, far), cx = Math.floor((o[0] + d[0] * at) / CELL), cz = Math.floor((o[2] + d[2] * at) / CELL);
    if (cx !== lx || cz !== lz) {
      for (const [ex, ez] of Number.isNaN(lx) || cx === lx || cz === lz ? [[cx, cz]] : [[cx, cz], [lx, cz], [cx, lz]]) for (const t of cells.get(key(ex, ez)) ?? []) {
        const ux = F[t + 3] - F[t], uy = F[t + 4] - F[t + 1], uz = F[t + 5] - F[t + 2], vx = F[t + 6] - F[t], vy = F[t + 7] - F[t + 1], vz = F[t + 8] - F[t + 2];
        const hx = d[1] * vz - d[2] * vy, hy = d[2] * vx - d[0] * vz, hz = d[0] * vy - d[1] * vx, det = ux * hx + uy * hy + uz * hz;
        if (det < 1e-9) continue;
        const sx = o[0] - F[t], sy = o[1] - F[t + 1], sz = o[2] - F[t + 2], u = (sx * hx + sy * hy + sz * hz) / det;
        if (u < -1e-3 || u > 1.001) continue;
        const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, w = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
        if (w < -1e-3 || u + w > 1.002) continue;
        const h = (vx * qx + vy * qy + vz * qz) / det;
        if (h > 0 && h < far) return true;
      }
      lx = cx; lz = cz;
    }
    if (s >= far) return false;
  }
}

let seed = 11; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
const free = (x, z) => !collision.solids.some((s) => (s.kind === 'volume' || s.kind === 'footprint') && x > s.minX - 2 && x < s.maxX + 2 && z > s.minZ - 2 && z < s.maxZ + 2);
const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 6000), frustum = new THREE.Frustum(), v = new THREE.Vector3();
let lines = 0, covered = 0, wrong = 0; const bad = new Map();
for (let p = 0; p < places; p++) {
  let x, z; do { x = rnd(-1450, 1550); z = rnd(-640, 600); } while (!free(x, z));
  camera.position.set(x, [1.7, 1.7, 1.7, 4, 9, 25][p % 6], z); camera.rotation.set(rnd(-0.15, 0.2), rnd(0, 2 * Math.PI), 0, 'YXZ'); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  occ.update(camera, frustum);
  // (the buffer is kept while the eye moves OCC.still metres: the line is followed from a place so far away)
  const { w, h, d, wide } = occ.buffer(), o = camera.position.toArray(), way = rnd(0, 6.283), o2 = [o[0] + Math.cos(way) * OCC.still, o[1], o[2] + Math.sin(way) * OCC.still];
  for (let q = 0; q < RAYS; q++) {
    const cx = Math.floor(rnd(0, w)), cy = Math.floor(rnd(0, h)), near = d[cy * w + cx]; lines++;
    if (!(near > 0)) continue;
    covered++;
    // a point of the pixel, as a direction one metre deep
    v.set(((cx + rnd()) / w * 2 - 1) * wide / camera.projectionMatrix.elements[0], (1 - (cy + rnd()) / h * 2) * wide / camera.projectionMatrix.elements[5], -1).transformDirection(camera.matrixWorld);
    const depth = -v.clone().transformDirection(camera.matrixWorldInverse).z, dir = [v.x / depth, v.y / depth, v.z / depth], far = 1 / near + SLACK;
    if (dir[1] < 0 && -o[1] / dir[1] < far) continue; // the ground comes first
    const dir2 = [0, 1, 2].map((k) => o[k] + dir[k] * far - o2[k]);
    if (blocked(o, dir, far) && blocked(o2, dir2, 1)) continue;
    wrong++;
    const at = [0, 2].map((k) => Math.round((o[k] + dir[k] / near) / 10) * 10).join(','); const e = bad.get(at) ?? { n: 0, from: o.map((c) => +c.toFixed(1)), y: +(o[1] + dir[1] / near).toFixed(1) }; e.n++; bad.set(at, e);
  }
}
console.log(`${places} places, ${lines} sight lines, ${covered} (${(covered / lines * 100).toFixed(0)} %) end at something that hides; ${occ.solidCount} buildings, ${occ.sheetCount} sheets`);
for (const [at, e] of [...bad].sort((a, b) => b[1].n - a[1].n).slice(0, 25)) console.log(`  nothing drawn at ${at}, ${e.y} m up, seen from ${e.from} (${e.n})`);
console.log(wrong ? `${wrong} sight lines go through` : 'nothing that is hidden can be seen');
// (hairline cracks between two walls: 1.6 in 10,000; 14.7 when walls that are not drawn still counted)
process.exit(wrong > covered * 3 / 10000 || covered < lines / 10 ? 1 : 0);

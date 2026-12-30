// The sun's shadow map gets only those faces of a building's inside that can throw a shadow into a room in view (src/sun-cells.js).
// Rays from random places in a few rooms toward the sun have to end the same with them as with all of it. Plain node:
//   node tools/test_sun_cells.mjs [way/... ...]
import fs from 'node:fs';
import * as THREE from 'three';
import { decodeBuilding, decodeKit } from '../src/interiors-data.js';
import { makeInside } from '../src/interiors-make.js';
import { SunCells } from '../src/sun-cells.js';

const read = (f) => { const b = fs.readFileSync(new URL(`../public/interiors/${f}`, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
let seed = 7; const random = () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x6d2b79f5 | 0) >>> 0) / 4294967296;
const PAD = 1.2, kit = await decodeKit(read('kit.bin'));
let bad = 0;
for (const ref of process.argv.length > 2 ? process.argv.slice(2) : ['way/256604722', 'way/277434241', 'relation/9685888']) {
  const b = await decodeBuilding(read(`${ref.replace('/', '-')}.bin`)); let made;
  for (const r of makeInside(b, kit, { empty: true })) if (r?.made) made = r.made;
  const sorted = (k) => ({ index: made[k], at: made[`${k}At`], box: made[`${k}Box`] });
  const parts = [[new SunCells(new THREE.BufferGeometry(), sorted('castA')), made.pos], [new SunCells(new THREE.BufferGeometry(), sorted('castB')), made.dp]];
  const whole = parts.reduce((s, [c]) => s + c.body / 3, 0), a = new THREE.Vector3(), q = new THREE.Vector3(), c = new THREE.Vector3(), at = new THREE.Vector3(), ray = new THREE.Ray();
  /** Is there anything toward the sun, among the first n corners of each list? */
  const shaded = (list) => list.some(([index, n, pos]) => {
    for (let i = 0; i < n; i += 3) { const [u, v, w] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3]; if (ray.intersectTriangle(a.fromArray(pos, u), q.fromArray(pos, v), c.fromArray(pos, w), false, at)) return true; }
    return false;
  });
  let most = 0, sum = 0, wrong = 0, sunny = 0, rays = 0; const ROUNDS = 25;
  for (let k = 0; k < ROUNDS; k++) {
    const up = 0.1 + random() * 1.0, round = random() * 6.283, sun = new THREE.Vector3(Math.cos(round) * Math.cos(up), Math.sin(up), Math.sin(round) * Math.cos(up)), rooms = new Float32Array(3 * 6), seen = [];
    for (let i = 0; i < 3; i++) { const r = b.rooms[Math.floor(random() * b.rooms.length)]; seen.push(r); rooms.set([r.box.x0 - PAD, r.y - PAD, r.box.z0 - PAD, r.box.x1 + PAD, r.y + r.h + PAD, r.box.z1 + PAD], i * 6); }
    for (const [cells] of parts) cells.pick(rooms, 3, -sun.x, -sun.y, -sun.z);
    const n = parts.reduce((s, [p]) => s + p.n / 3, 0); most = Math.max(most, n); sum += n;
    for (let j = 0; j < 12; j++) {
      // a ray that goes out through one of the room's openings: any other meets the room's own wall
      const r = seen[j % 3], ways = r.ports.filter((o) => o.n && (o.n[0] * sun.x + o.n[1] * sun.z) * (o.a === r.i ? -1 : 1) > 0.05); if (!ways.length) continue;
      const o = ways[Math.floor(random() * ways.length)], u = 0.1 + random() * 0.8, y = o.y0 + (0.1 + random() * 0.8) * (o.y1 - o.y0), back = 0.3 + random() * 2, [p, w] = o.a === r.i ? o.pa : o.pb;
      ray.direction.copy(sun); ray.origin.set(p[0] + (w[0] - p[0]) * u, y, p[1] + (w[1] - p[1]) * u).addScaledVector(sun, -back);
      if (ray.origin.y < r.y + 0.02 || ray.origin.y > r.y + r.h - 0.02 || ray.origin.x < r.box.x0 || ray.origin.x > r.box.x1 || ray.origin.z < r.box.z0 || ray.origin.z > r.box.z1) continue; rays++;
      const full = shaded(parts.map(([p, pos]) => [p.all, p.body, pos])), some = shaded(parts.map(([p, pos]) => [p.attribute.array, p.n, pos]));
      if (!full) sunny++; if (full !== some) wrong++;
    }
  }
  console.log(`${wrong ? 'FAIL' : 'ok  '} ${ref}: ${rays} rays, ${sunny} reach the sun, ${wrong} end otherwise; ${Math.round(sum / ROUNDS).toLocaleString('en')} triangles of ${whole.toLocaleString('en')} on average, ${most.toLocaleString('en')} at most; ${parts.map(([p]) => p.on.length).join(' + ')} boxes`);
  bad += wrong;
}
process.exit(bad ? 1 : 0);

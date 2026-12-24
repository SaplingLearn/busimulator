// Leaving out what faces away (src/facing.js, src/faced-batch.js) may never lose a triangle that shows its front:
//   node tools/test_facing.mjs
// Cars as they are drawn, turned, leaning and on slopes, and made-up parts of the world, looked at from many
// places and from the sun. Each view is compared with the exact answer, triangle by triangle.
import * as THREE from 'three';
import { FacedBatch, orderByFacing } from '../src/faced-batch.js';
import { groupsOf, orderTriangles, packFacing } from '../src/facing.js';
import { vehicleShapes } from '../src/vehicles.js';

let seed = 7, bad = 0;
const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
const check = (ok, what) => { if (!ok) { bad++; console.log(`  WRONG: ${what}`); } };

/** Draws the batch for one camera and compares. side: which side the material draws. */
function look(batch, camera, side, name, sum) {
  camera.updateMatrixWorld();
  batch._updateDrawParameters(camera, batch.geometry, { side, wireframe: false });
  const pos = batch.geometry.attributes.position.array, index = batch.geometry.index?.array ?? null, ids = batch._indirectTexture.image.data, unit = index ? index.BYTES_PER_ELEMENT : 1;
  const drawn = new Map();
  for (let k = 0; k < batch._multiDrawCount; k++) {
    const set = drawn.get(ids[k]) ?? new Set(); drawn.set(ids[k], set);
    for (let t = batch._multiDrawStarts[k] / unit / 3, e = t + batch._multiDrawCounts[k] / 3; t < e; t++) { check(!set.has(t), `${name}: a triangle is drawn twice`); set.add(t); sum.drawn++; }
  }
  sum.pieces += batch._multiDrawCount; sum.views++;
  const E = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld), away = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 2), m = new THREE.Matrix4();
  const P = [0, 1, 2].map(() => new THREE.Vector3()), u = new THREE.Vector3(), v = new THREE.Vector3(), sign = side === THREE.BackSide ? -1 : 1;
  batch._instanceInfo.forEach((inst, id) => {
    if (!inst.visible) return;
    const g = batch._geometryInfo[inst.geometryIndex], set = drawn.get(id); batch.getMatrixAt(id, m);
    for (let t = g.start / 3, e = t + g.count / 3; t < e; t++) {
      for (let k = 0; k < 3; k++) P[k].fromArray(pos, 3 * (index ? index[t * 3 + k] : t * 3 + k)).applyMatrix4(m);
      u.subVectors(P[1], P[0]); v.subVectors(P[2], P[0]); u.cross(v);
      const d = camera.isOrthographicCamera ? u.dot(away) : u.dot(v.subVectors(E, P[0]));
      sum.all++;
      if (u.length() < 4e-9) continue; // under 0.002 square millimetres: reaches no pixel, and faces nowhere in particular
      if (d * sign > 0) { sum.front++; if (!set?.has(t)) check(false, `${name}: a triangle that shows is missing`); }
    }
  });
}
const report = (name, s) => console.log(`${name}: ${s.views} views, of ${s.all} triangles ${s.front} show, ${s.drawn} drawn in ${(s.pieces / s.views).toFixed(1)} pieces a view`);
const sum = () => ({ all: 0, front: 0, drawn: 0, pieces: 0, views: 0 });

// ---- cars and wheels, every body, with the matrices src/vehicles.js makes
{
  const made = vehicleShapes(), n = made.geos.length, s = sum();
  const batch = new FacedBatch(n, made.geos.reduce((a, g) => a + g.attributes.position.array.length / 3, 0), made.geos.reduce((a, g) => a + g.index.length, 0), new THREE.MeshBasicMaterial());
  batch.useFacing(made.facing, true); batch.perObjectFrustumCulled = batch.sortObjects = false;
  made.geos.forEach((g) => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(g.attributes.position.array, 3)); b.setIndex(new THREE.BufferAttribute(g.index, 1)); b.boundingSphere = new THREE.Sphere(); b.boundingBox = new THREE.Box3(); batch.addInstance(batch.addGeometry(b)); });
  const cam = new THREE.PerspectiveCamera(), m = new THREE.Matrix4(), l = new THREE.Matrix4();
  for (let view = 0; view < 40; view++) {
    for (let i = 0; i < n; i++) {
      const h = rnd(0, 6.3), c = Math.cos(h), q = Math.sin(h);
      m.set(c, 0, q, rnd(-25, 25), 0, 1, rnd(-0.1, 0.1), 0, -q, 0, c, rnd(-25, 25), 0, 0, 0, 1);
      l.set(1, rnd(-0.05, 0.05), 0, 0, rnd(-0.05, 0.05), 1, 0.02, 0, 0, -0.02, 1, 0, 0, 0, 0, 1);
      batch.setMatrixAt(i, m.multiply(l));
    }
    cam.position.set(rnd(-15, 15), rnd(0.3, 12), rnd(-15, 15));
    look(batch, cam, THREE.FrontSide, 'cars', s);
  }
  report('cars', s);
  check(s.drawn < s.all * 0.85, 'cars: hardly anything is left out');
}

// ---- parts of the world: boxes, slopes and loose triangles, indexed and not, from the street and from the sun
for (const indexed of [true, false]) {
  const s = sum(), sun = sum(), parts = [], tables = [];
  for (let p = 0; p < 12; p++) {
    const pos = [], x0 = rnd(-200, 200), z0 = rnd(-200, 200), turn = rnd(0, 1.6);
    const tri = (...v) => pos.push(...v.flat());
    for (let b = 0; b < 60; b++) {
      const w = rnd(0.2, 8), h = rnd(0.2, 15), d = rnd(0.2, 8), cx = x0 + rnd(-25, 25), cz = z0 + rnd(-25, 25), a = turn + (b % 5 ? 0 : rnd(0, 3)), lean = b % 7 ? 0 : 0.3;
      const at = (x, y, z) => [cx + (x * w + y * lean) * Math.cos(a) - z * d * Math.sin(a), y * h, cz + (x * w + y * lean) * Math.sin(a) + z * d * Math.cos(a)];
      const f = [[[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]], [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]];
      for (const q of f) { const v = q.map((c) => at(...c)); tri(v[0], v[1], v[2]); tri(v[0], v[2], v[3]); }
    }
    for (let k = 0; k < 40; k++) tri(...[0, 1, 2].map(() => [x0 + rnd(-3, 3), rnd(0, 3), z0 + rnd(-3, 3)]));
    tri([x0, 0, z0], [x0, 0, z0], [x0, 1, z0]); // no area
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    if (indexed) g.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: pos.length / 3 }, (_, i) => i), 1));
    // the groups alone bring the first order back
    const was = Array.from(indexed ? g.index.array : g.attributes.position.array), f = orderByFacing(g), now = (indexed ? g.index.array : g.attributes.position.array).slice();
    orderTriangles(now, 0, indexed ? 3 : 9, f.group, 0, f.group.length, true);
    check(was.every((v, i) => v === now[i]), 'the first order does not come back');
    if (!indexed) { const again = groupsOf(g.attributes.position.array, null).group; let up = true; for (let t = 1; t < again.length; t++) if (again[t] < again[t - 1]) up = false; check(up, 'the groups do not stand in order'); }
    parts.push(g); tables.push(f);
  }
  const verts = parts.reduce((a, g) => a + g.attributes.position.count, 0), batch = new FacedBatch(parts.length, verts, indexed ? verts : 1, new THREE.MeshBasicMaterial());
  batch.useFacing(packFacing(tables)); batch.perObjectFrustumCulled = batch.sortObjects = false;
  for (const g of parts) batch.addInstance(batch.addGeometry(g));
  const eye = new THREE.PerspectiveCamera(), light = new THREE.OrthographicCamera();
  for (let view = 0; view < 60; view++) {
    eye.position.set(rnd(-230, 230), rnd(0.5, view % 6 ? 4 : 200), rnd(-230, 230)); look(batch, eye, THREE.FrontSide, 'world', s);
    light.position.set(rnd(-1, 1), rnd(0.05, 1), rnd(-1, 1)).multiplyScalar(900); light.lookAt(0, 0, 0); look(batch, light, view % 3 ? THREE.BackSide : THREE.FrontSide, 'sun', sun);
  }
  report(`world, ${indexed ? 'indexed' : 'plain'}`, s); report('  from the sun', sun);
  batch._updateDrawParameters(eye, batch.geometry, { side: THREE.DoubleSide, wireframe: false });
  check(batch._multiDrawCount === parts.length, 'a two-sided material must be drawn whole');
}
console.log(bad ? `${bad} WRONG` : 'ok');
process.exit(bad ? 1 : 0);

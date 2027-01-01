#!/usr/bin/env node
// The camera behind the player (src/camera-way.js) is in nothing, and calm:  node --expose-gc tools/test_camera.mjs
//   1. the faces it keeps clear of are baked from what is there now
//   2. standing beside walls, under decks, on the low ground, at every turn and zoom: no corner of its picture is in a house, behind a face or in the ground
//   3. walking along the sidewalks, with the keys: the same, and it seldom jolts; the same way at 20, 60 and 144 pictures a second
//   4. what it costs; nothing is made new in a picture
import { loadWorld } from './robot/world.mjs';
import { FACES_PATH, madeFrom, readFaces } from './bake_camera.mjs';
import { createCameraWay } from '../src/camera-way.js';
import * as THREE from 'three';

let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); return ok; };
const rng = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, R = rng(11);
console.log('the faces');
{ const a = madeFrom(), b = readFaces().header.made, old = Object.keys(a).filter((k) => a[k] !== b[k]); check(!old.length, `${FACES_PATH} is fresh`, old.length ? `changed: ${old.join(', ')}; npm run collision` : ''); }

const w = await loadWorld({ bodies: false }), { player, camera, collision: C, net, edge, ctx } = w, W = player.cameraWay, ASPECT = 2.4, P = player.position; camera.aspect = ASPECT; camera.updateProjectionMatrix();
check(W.faces.length >= 2, 'the world gives the camera its faces', `${W.faces.length} lists, ${W.faces.reduce((n, F) => n + F.n, 0)} faces`);
const e = new THREE.Vector3(), c = new THREE.Vector3(), v = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
/** What is wrong with the picture as the camera stands: '' or a word. */
function wrong() {
  camera.updateMatrixWorld(); const h = Math.tan(camera.fov * Math.PI / 360) * camera.near; c.copy(camera.position);
  if (C.pointInSolid(c.x, c.y, c.z)) return 'lens in a house';
  for (let k = 0; k < 9; k++) {
    e.set((k % 3 - 1) * h * ASPECT, (Math.floor(k / 3) - 1) * h, -camera.near).applyQuaternion(camera.quaternion).add(c);
    if (C.pointInSolid(e.x, e.y, e.z)) return 'corner in a house';
    if (e.y < (W.river(e.x, e.z) || player.groundAt(e.x, e.z, Math.min(P.y, e.y))) - 0.01) return 'corner in the ground';
    v.copy(e).sub(c); const l = v.length(); v.multiplyScalar(1 / l); for (const F of W.faces) if (F.cross(c.x, c.y, c.z, v.x, v.y, v.z, l)) return 'corner behind a face';
  }
  return '';
}
/** One count of pictures and of what was wrong in them. */
const tally = () => ({ n: 0, bad: 0, by: {}, at: [] }), see = (T) => { if (W.walls(P.x, P.y + 1.45, P.z, 0.25) < 0.15) return; const q = wrong(); // (he himself is pushed through something by this test)
  T.n++; if (q) { T.bad++; T.by[q] = (T.by[q] ?? 0) + 1; if (T.at.length < 4) T.at.push(`${q} at ${P.x.toFixed(1)}, ${P.y.toFixed(1)}, ${P.z.toFixed(1)} yaw ${camera.rotation.y.toFixed(2)} pitch ${player.view.pitch.toFixed(2)} zoom ${player.view.distance.toFixed(0)}` + (process.env.WHY ? `\n     boom ${boom.toFixed(2)} near ${camera.near} room ${W.room(c.x, c.y, c.z, 0.8).toFixed(2)} walls ${W.walls(c.x, c.y, c.z, 0.8).toFixed(2)} solid ${C.roomAt(c.x, c.y, c.z, 0.8).toFixed(2)} lens ${c.toArray().map((q) => q.toFixed(2))} corner ${e.toArray().map((q) => q.toFixed(2))} ground ${player.groundAt(e.x, e.z, Math.min(P.y, e.y)).toFixed(2)} under ${W.ground(c.x, c.z, P.y).toFixed(2)}` : '')); } };
const told = (T) => `${T.n} pictures, ${T.bad} wrong${T.bad ? `: ${JSON.stringify(T.by)}; ${T.at.join('; ')}` : ''}`;

let boom = NaN;
console.log('standing');
const spots = { 'beside walls': [], 'on low or raised ground': [], 'on the sidewalks': [] };
for (const E of net.walk.edges) for (let s = 1; s < E.length; s += 3) {
  const a = net.walk.nodes[E.a], b = net.walk.nodes[E.b], t = s / E.length, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; if (!edge.inside(x, z)) continue;
  for (const [ox, oz] of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]]) { const px = x + ox, pz = z + oz; if (!C.isFree(px, pz, 0.35, 0, 1.8)) continue; const y = player.groundAt(px, pz, 0); spots[Math.abs(y) > 0.5 ? 'on low or raised ground' : C.roomAt(px, 1.4, pz, 2) < 1.6 ? 'beside walls' : 'on the sidewalks'].push([px, pz]); }
}
for (const [what, list] of Object.entries(spots)) {
  const T = tally(); let short = 0; for (let n = 0; n < 1600; n++) {
    const [x, z] = list[Math.floor(R() * list.length)], yaw = R() * 6.28; player.pose(null, yaw, { pitch: -0.4 + R() * 1.5, distance: [2.5, 5, 5, 12, 30][n % 5] }); player.teleport(x, z, yaw + 3 * R()); see(T); if (player.view.distance > 2 && Math.hypot(camera.position.x - P.x, camera.position.y - P.y - 1.45, camera.position.z - P.z) < 0.7) short++;
  }
  check(T.bad <= T.n * 0.001 && short < T.n * (what === 'on the sidewalks' ? 0.02 : 0.2), what, `${told(T)}; ${short} closer than 0.7 m`);
}
{ const shed = []; for (let x = 205; x < 370; x += 2) for (let z = 45; z < 75; z += 0.5) if (W.faces.some((F) => { const r = F.cross(x, 1.5, z, 0, 1, 0, 1.3); return r > 0 && Math.abs(1.5 + F.at[0] - 2.6) < 0.02; }) && C.isFree(x, z, 0.35, 0, 1.8)) shed.push([x, z]);
  const T = tally(); let over = 0; for (let n = 0; n < 300 && shed.length; n++) { const [x, z] = shed[Math.floor(R() * shed.length)], yaw = R() * 6.28; player.pose(null, yaw, { pitch: 0.3, distance: 5 }); player.teleport(x, z, yaw); see(T); if (camera.position.y > 2.6 && Math.hypot(camera.position.x - x, camera.position.z - z) < 1.5) over++; } check(shed.length > 50 && !T.bad && !over, 'under the covered walkway before the towers', `${told(T)}, ${over} over its roof`); }

console.log('walking');
const ways = net.walk.edges.filter((E) => E.kind !== 'crossing' && E.length > 14 && edge.inside(net.walk.nodes[E.a].x, net.walk.nodes[E.a].z) && edge.inside(net.walk.nodes[E.b].x, net.walk.nodes[E.b].z));
{ const f = W.follow; W.follow = (...a) => (boom = f(...a)); }
/** Along E at 3 m/s, the view turned by `look` and swinging by `swing`: each(seconds). */
function along(E, hz, look, swing, zoom, each, secs = 6) {
  const a = net.walk.nodes[E.a], b = net.walk.nodes[E.b], yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z)), most = Math.min(secs, E.length / 3); player.pose(null, yaw + look, { pitch: 0.3, distance: zoom }); player.teleport(a.x, a.z, yaw);
  for (let n = 1, was = 0; n <= most * hz; n++) { const t = n / hz, k = t * 3 / E.length, s = swing * Math.sin(t * 1.5); w.mouse(-(s - was) / 0.0024, 0); was = s; ctx.clock.seconds += 1 / hz; P.x = a.x + (b.x - a.x) * k; P.z = a.z + (b.z - a.z) * k; player.update(1 / hz); each(t); }
}
for (const [what, look, swing, zoom, most] of [['the view behind him', 0, 0, 5, 3], ['the view behind him, far off', 0, 0, 12, 4], ['he looks round', 0.7, 0.8, 5, 12]]) {
  const T = tally(); let jolts = 0, s = 0; for (let n = 0; n < 90; n++) { let was = NaN, pace = 0; along(ways[Math.floor(R() * ways.length)], 30, look, swing, zoom, (t) => { see(T); const p = boom - was; if (t > 0.5 && Math.abs(p - pace) > 0.5) jolts++; if (p === p) pace = p; was = boom; s += 1 / 30; }); }
  check(T.bad <= T.n * 0.002 && jolts / s * 60 < most, what, `${told(T)}; ${(jolts / s * 60).toFixed(1)} jolts a minute`);
}
{ const off = []; for (let n = 0; n < 40; n++) { const E = ways[Math.floor(R() * ways.length)], got = [20, 60, 144].map((hz) => { const l = []; along(E, hz, 0.7, 0.5, 5, (t) => l.push([t, boom])); return (t) => { let i = l.findIndex((q) => q[0] >= t - 1e-6); return i < 0 ? NaN : l[i][1]; }; }); for (let t = 0.5; t < 6; t += 0.5) { const q = got.map((g) => g(t)); if (q.every((a) => a === a)) off.push(Math.max(...q) - Math.min(...q)); } }
  off.sort((a, b) => a - b); const p = (k) => off[Math.floor(off.length * k)]; check(p(0.5) < 0.05 && p(0.9) < 0.35, 'the same at 20, 60 and 144 pictures a second', `how far apart: half ${p(0.5).toFixed(2)} m, nine of ten ${p(0.9).toFixed(2)} m, most ${off.at(-1).toFixed(2)} m`); }

console.log('what it costs');
{ const own = createCameraWay({ collision: C }); own.faces.push(...W.faces); own.ground = W.ground; const f = new THREE.Vector3(), d = new THREE.Vector3(), all = [...spots['beside walls'], ...spots['on low or raised ground']], N = 20000, at = Array.from({ length: N }, () => all[Math.floor(R() * all.length)]), yaws = Float64Array.from({ length: N }, () => R() * 6.28); let b = 5; const ms = [];
  const one = (i) => { const [x, z] = at[i], y = 0; f.set(x, y + 1.45, z); d.set(Math.sin(yaws[i]) * 0.955, 0.296, Math.cos(yaws[i]) * 0.955); let soon = 5; for (let k = 0; k < 2; k++) soon = Math.min(soon, own.soon(f, d, 5, y, NaN, b)); b = own.follow(0.016, b, own.reach(f, d, 5, y), soon, 5); own.near(own.room(f.x + d.x * b, f.y + d.y * b, f.z + d.z * b, 0.8), 60, ASPECT, 0.016); };
  for (let i = 0; i < N; i++) one(i); globalThis.gc?.(); const m0 = process.memoryUsage().heapUsed; const t0 = performance.now(); for (let i = 0; i < N; i++) one(i); const t = performance.now() - t0, made = (process.memoryUsage().heapUsed - m0) / N;
  for (let i = 0; i < 4000; i++) { const q = performance.now(); one(i); ms.push(performance.now() - q); } ms.sort((a, c2) => a - c2);
  check(t / N < 0.15 && ms[3960] < 0.5, 'a picture, all in all', `${(1000 * t / N).toFixed(0)} us on average, 99 of 100 under ${(1000 * ms[3960]).toFixed(0)}`); if (globalThis.gc) check(made < 1000, 'nothing made new but the numbers V8 puts into boxes', `${made.toFixed(0)} bytes a picture`); }
console.log(bad ? `camera: ${bad} FAILED` : 'camera: all good'); process.exit(bad ? 1 : 0);

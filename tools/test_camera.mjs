#!/usr/bin/env node
// The camera behind the player (src/camera-way.js) is in nothing, and calm:  node --expose-gc tools/test_camera.mjs
//   1. the faces it keeps clear of are baked from what is there now
//   2. standing beside walls, under decks, on the low ground, at every turn and zoom: no corner of its picture is in a house, behind a face or in the ground
//   3. walking along the sidewalks, with the keys: the same, and it seldom jolts; the same way at 20, 60 and 144 pictures a second
//   4. thin things (the arches of the river bridge, struts, parapets) neither hold it on his neck nor throw it there; flying, held up against a roof,
//      over the river with the bank behind him, it is in nothing either, and he does not fly into a bay
//   5. what it costs; nothing is made new in a picture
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
const tally = () => ({ n: 0, bad: 0, by: {}, at: [] }), pushed = () => C.roomAt(P.x, P.y + 1.45, P.z, 0.25) < 0.15 || W.faces.some((F) => !F.slim && F.room(P.x, P.y + 1.45, P.z, 0.25) < 0.15), see = (T) => { if (pushed()) return; const q = wrong(); // (he himself is pushed through a wall by this test; through a beam he may go)
  T.n++; if (q) { T.bad++; T.by[q] = (T.by[q] ?? 0) + 1; if (T.at.length < 4) T.at.push(`${q} at ${P.x.toFixed(1)}, ${P.y.toFixed(1)}, ${P.z.toFixed(1)} yaw ${camera.rotation.y.toFixed(2)} pitch ${player.view.pitch.toFixed(2)} zoom ${player.view.distance.toFixed(0)}` + (process.env.WHY ? `\n     boom ${boom.toFixed(2)} near ${camera.near} room ${W.room(c.x, c.y, c.z, 0.8).toFixed(2)} walls ${W.walls(c.x, c.y, c.z, 0.8).toFixed(2)} solid ${C.roomAt(c.x, c.y, c.z, 0.8).toFixed(2)} lens ${c.toArray().map((q) => q.toFixed(2))} corner ${e.toArray().map((q) => q.toFixed(2))} ground ${player.groundAt(e.x, e.z, Math.min(P.y, e.y)).toFixed(2)} under ${W.ground(c.x, c.z, P.y).toFixed(2)}` : '')); } };
const told = (T) => `${T.n} pictures, ${T.bad} wrong${T.bad ? `: ${JSON.stringify(T.by)}; ${T.at.join('; ')}` : ''}`;

let boom = NaN, asked = null; { const f = W.reach; W.reach = (...a) => { const hard = f(...a); asked = { hard }; return hard; }; }
/** How far he is seen from, past what is thin, when the camera is closer than that: m. */
const free = () => (asked && !W.covered(asked.hard) ? asked.hard : 0);
console.log('standing');
const spots = { 'beside walls': [], 'on low or raised ground': [], 'on the sidewalks': [] };
for (const E of net.walk.edges) for (let s = 1; s < E.length; s += 3) {
  const a = net.walk.nodes[E.a], b = net.walk.nodes[E.b], t = s / E.length, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; if (!edge.inside(x, z)) continue;
  for (const [ox, oz] of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]]) { const px = x + ox, pz = z + oz; if (!C.isFree(px, pz, 0.35, 0, 1.8)) continue; const y = player.groundAt(px, pz, 0); spots[Math.abs(y) > 0.5 ? 'on low or raised ground' : C.roomAt(px, 1.4, pz, 2) < 1.6 ? 'beside walls' : 'on the sidewalks'].push([px, pz]); }
}
for (const [what, list] of Object.entries(spots)) {
  const T = tally(); let short = 0, neck = 0; for (let n = 0; n < 1600; n++) {
    const [x, z] = list[Math.floor(R() * list.length)], yaw = R() * 6.28; player.pose(null, yaw, { pitch: -0.4 + R() * 1.5, distance: [2.5, 5, 5, 12, 30][n % 5] }); player.teleport(x, z, yaw + 3 * R()); see(T); if (player.view.distance > 2 && Math.hypot(camera.position.x - P.x, camera.position.y - P.y - 1.45, camera.position.z - P.z) < 0.7) { short++; if (free() > 2) neck++; }
  }
  check(T.bad <= T.n * 0.001 && short < T.n * ({ 'on the sidewalks': 0.02, 'beside walls': 0.2 }[what] ?? 0.05) && neck <= 3, what, `${told(T)}; ${short} closer than 0.7 m, ${neck} of them though he is seen from farther off`);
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

console.log('thin things, and the air');
/** He stands and the view goes round, or he walks with the keys: each picture. */
const frame = (hz) => { ctx.clock.seconds += 1 / hz; player.update(1 / hz); };
{ let least = 9, held = 0, n = 0; for (const [x, z, y0] of [[-264.9, -282.5, 1.6], [-252.7, -277.6, 5.4], [-276.6, -189.5, 2.6], [-706, -222.1, 5.5]]) for (let k = 0; k < 12; k++) { const yaw = y0 + k * Math.PI / 6; player.pose(null, yaw, { pitch: 0.3, distance: 5 }); player.teleport(x, z, yaw); for (let i = 0; i < 120; i++) { if (i < 60) w.mouse(-(1.6 / 0.0024) / 60, 0); frame(30); } n++; least = Math.min(least, boom); if (boom < 1 && free() > 2) held++; }
  check(!held, 'a strut beside his head does not keep it on his neck', `${n} turns, ${held} kept, nearest ${least.toFixed(1)} m`); }
{ const over = net.walk.edges.filter((E) => { const a = net.walk.nodes[E.a]; return E.length > 8 && a.x > -300 && a.x < -225 && a.z < -175 && player.groundAt(a.x, a.z, 6) > 4; });
  for (const [swing, leaps, near] of [[0.3, 3, 0.3], [0.9, 5, 1.2]]) { const T = tally(); let s = 0, leapt = 0, close = 0; for (let n = 0; n < 24; n++) { const E = over[n % over.length], [a, b] = (n % 2 ? [E.b, E.a] : [E.a, E.b]).map((k) => net.walk.nodes[k]), yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z)); player.pose(null, yaw, { pitch: 0.3, distance: 5 }); player.place(a.x, player.groundAt(a.x, a.z, 6), a.z, yaw); w.press('KeyW'); let was = NaN, turned = 0; for (let i = 1; i < 360; i++) { const q = swing * Math.sin(i / 60 * 1.5 + n); if (i > 1) w.mouse(-(q - turned) / 0.0024, 0); turned = q; frame(60); see(T); s += 1 / 60; if (was - boom > 1) leapt++; if (boom < 0.65) close++; was = boom; } w.release('KeyW'); }
    check(over.length > 5 && T.bad <= T.n * 0.002 && leapt / s * 60 < leaps && close < s * 60 * near / 100, `over the river bridge with the keys, the view swinging by ${swing}`, `${told(T)}; ${(leapt / s * 60).toFixed(1)} leaps over 1 m a minute, ${(close / s / 0.6).toFixed(2)} % of the time on his neck`); } }
{ const car = { on: true, eye: 1.5, share: 0, aloft: false, below: 0, turn: 0, leave() {} }; let n = 0, inn = 0, lids = 0; player.setCar(() => car);
  for (const [x, y, z] of [[341.78, 2.5, -20.06], [341.54, 18, -28.01], [-887.85, 2, -206], [715.17, 2, 73.32], [112.94, 0.5, 78.02], [375.91, 27, -14.72]]) { let lid = y; while (lid < y + 8 && !C.pointInSolid(x, lid, z)) lid += 0.02; if (lid < y + 7.9) lids++; for (let k = 0; k < 12; k++) for (const pitch of [-0.2, 0.3]) { player.pose(null, k / 2, { pitch, distance: 7.2 }); player.place(x, lid - 1.42, z, 0); n++; if (C.pointInSolid(camera.position.x, camera.position.y, camera.position.z)) inn++; } }
  player.setCar(() => null); check(lids === 6 && !inn, 'a flying car held up against a roof', `${n} views under ${lids} roofs, ${inn} from inside of it`); }
{ const f = new THREE.Vector3(), d = new THREE.Vector3(); let n = 0, deep = 0, worst = 0; for (let x = -460; x < 1050; x += 7) { let z = -150; while (!(W.river(x, z) === W.river(x, z)) && z > -330) z -= 1; if (z <= -330) continue; const y = W.river(x, z - 3); for (let k = 0; k < 12; k++) for (const pitch of [-0.2, 0, 0.2]) { f.set(x, y + 2.3, z - 3); d.set(Math.sin(k / 1.91) * Math.cos(pitch), Math.sin(pitch), Math.cos(k / 1.91) * Math.cos(pitch)); if (W.walls(f.x, f.y, f.z, 0.3) < 0.3) continue; const b = W.reach(f, d, 30, y + 0.9, y), q = W.ground(x + d.x * b, z - 3 + d.z * b, -9) - f.y - d.y * b; n++; if (q > 0.02 && !(W.river(x + d.x * b, z - 3 + d.z * b) === W.river(x + d.x * b, z - 3 + d.z * b))) { deep++; worst = Math.max(worst, q); } } }
  check(n > 1000 && !deep, 'flying low over the river with the bank behind', `${n} views, ${deep} from under the ground, deepest ${worst.toFixed(2)} m`); }
{ let n = 0, into = 0, flown = 0; player.canFly = true; for (const [x, y, z] of [[481.98, 2.9, -60.93], [474.93, 1.53, -61.68], [862.77, 6.64, 7.26], [460.41, 1.55, -62.83], [383.57, 1.2, -71.96], [538.38, 9.02, -26.93]]) for (let k = 0; k < 8; k++) { const h = k * Math.PI / 4, px = x + Math.sin(h) * 4, pz = z + Math.cos(h) * 4; if (!C.isFree(px, pz, 0.5, y, y + 1.8) || W.between({ x: px, y: y + 1, z: pz }, px, y + 9, pz)) continue; player.pose(null, h, { pitch: 0.3, distance: 5 }); player.teleport(px, pz, h); for (let t = 0; t < 2; t++) { w.press('Space'); frame(20); w.release('Space'); frame(20); } if (!player.flying) continue; P.set(px, y, pz); flown++; w.press('KeyW'); let ax = P.x, ay = P.y, az = P.z; for (let i = 0; i < 40; i++) { frame(30); n++; if (W.enters(ax, ay + 0.95, az, P.x, P.y + 0.95, P.z)) into++; ax = P.x; ay = P.y; az = P.z; } w.release('KeyW'); player.canFly = false; player.canFly = true; frame(30); }
  player.canFly = false; check(flown > 15 && !into, 'flying at bays and roofs: he does not get into them', `${flown} flights, ${n} pictures, ${into} times through a face`); }

console.log('what it costs');
{ const own = createCameraWay({ collision: C }); own.faces.push(...W.faces); own.ground = W.ground; const f = new THREE.Vector3(), d = new THREE.Vector3(), all = [...spots['beside walls'], ...spots['on low or raised ground']], N = 20000, at = Array.from({ length: N }, () => all[Math.floor(R() * all.length)]), yaws = Float64Array.from({ length: N }, () => R() * 6.28); let b = 5; const ms = [];
  const one = (i) => { const [x, z] = at[i], y = 0; f.set(x, y + 1.45, z); d.set(Math.sin(yaws[i]) * 0.955, 0.296, Math.cos(yaws[i]) * 0.955); let soon = 5; for (let k = 0; k < 2; k++) soon = Math.min(soon, own.soon(f, d, 5, y, NaN, b)); b = own.follow(0.016, b, own.reach(f, d, 5, y), soon, 5); own.near(own.room(f.x + d.x * b, f.y + d.y * b, f.z + d.z * b, 0.8), 60, ASPECT, 0.016); };
  for (let i = 0; i < N; i++) one(i); globalThis.gc?.(); const m0 = process.memoryUsage().heapUsed; const t0 = performance.now(); for (let i = 0; i < N; i++) one(i); const t = performance.now() - t0, made = (process.memoryUsage().heapUsed - m0) / N;
  for (let i = 0; i < 4000; i++) { const q = performance.now(); one(i); ms.push(performance.now() - q); } ms.sort((a, c2) => a - c2);
  check(t / N < 0.15 && ms[3960] < 0.5, 'a picture, all in all', `${(1000 * t / N).toFixed(0)} us on average, 99 of 100 under ${(1000 * ms[3960]).toFixed(0)}`); if (globalThis.gc) check(made < 1800, 'nothing made new but the numbers V8 puts into boxes', `${made.toFixed(0)} bytes a picture`); }
console.log(bad ? `camera: ${bad} FAILED` : 'camera: all good'); process.exit(bad ? 1 : 0);

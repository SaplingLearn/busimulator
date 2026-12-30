#!/usr/bin/env node
// The trail behind the player (src/trail.js), without a picture:  node --expose-gc tools/test_trail.mjs
//   only for who wears it, only in the air and fast on two wheels, never indoors; gone when it is over; no leap across the town;
//   one draw call of few triangles; nothing allocated from picture to picture.
import { TRAIL, createTrailRibbon } from '../src/trail.js';

let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); };
const P = { position: { x: 0, y: 0, z: 0 }, flying: false, riding: false, indoors: false }, W = { trail: true }, T = createTrailRibbon({ player: P }, W), dt = 1 / 60;
const go = (v, s, more = {}) => { Object.assign(P, more); for (let i = 0; i < s * 60; i++) { P.position.x += v * dt; T.update(dt); } };
go(5, 3); check(!T.on, 'none on foot, however fast'); go(5, 3, { riding: true }); check(!T.on, 'none at 18 km/h'); go(11, 2); check(T.on && T.strength > 0.8, 'there at 40 km/h', `${T.points} points`);
check(T.object.geometry.drawRange.count / 3 <= (TRAIL.points - 1) * 2 && !T.object.castShadow && !T.object.material.depthWrite, 'one mesh, no shadow', `${T.object.geometry.drawRange.count / 3} triangles`);
{ const a = T.object.geometry.attributes, b = a.aBorn; let ok = true; for (let i = 1; i < T.points; i++) ok &&= b.getX(i * 2) <= b.getX(i * 2 - 1) && a.position.getX(i * 2) <= a.position.getX(i * 2 - 2); check(ok, 'from him backwards, older and older'); check(Math.abs(a.position.getX(0) - P.position.x) < 1e-3, 'it begins at him'); }
go(3, 4); check(!T.on, 'gone when he slows down'); go(11, 2); go(0, 4); check(!T.on, 'and when he stops'); go(20, 2, { riding: false, flying: true }); check(T.on, 'there in the air');
P.position.x += 800; T.update(dt); check(!T.on, 'put somewhere else: none across the town'); go(20, 1); check(T.on, 'and again from there'); P.indoors = true; go(20, 3); check(!T.on, 'none indoors'); P.indoors = false; W.trail = false; go(20, 3); check(!T.on, 'none for who has not got it'); W.trail = true;
go(20, 1); for (const s of [0, 0.4, 0.001]) T.update(s); check(T.points <= TRAIL.points && [...T.object.geometry.attributes.position.data.array].every(Number.isFinite), 'a late picture or an empty one breaks nothing');
go(20, 5); globalThis.gc?.(); const m0 = process.memoryUsage().heapUsed; go(20, 120); globalThis.gc?.(); const more = process.memoryUsage().heapUsed - m0; check(!globalThis.gc || more < 60000, 'nothing piles up in two minutes', `${(more / 1024).toFixed(0)} KB`);
const t0 = performance.now(); go(20, 200); check((performance.now() - t0) / 12000 < 0.02, 'costs next to nothing', `${((performance.now() - t0) / 12).toFixed(2)} us a picture`);
console.log(bad ? `\n${bad} FAILED` : '\nall good'); process.exit(bad ? 1 : 0);

// The marks of the player's tyres: none while one drives as one should, four lines when he brakes hard, two with the hand brake, on the ground, as wide
// as the tyres, without a gap; they fade, and the oldest give way.   node tools/test_tire_marks.mjs
import * as THREE from 'three';
import { MARKS, createTireMarks } from '../src/tire-marks.js';
import { BODIES, BODY, createVehicles } from '../src/vehicles.js';
createVehicles(); let bad = 0; const check = (ok, what, more = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more !== '' ? `: ${more}` : ''}`); if (!ok) bad++; };
const mine = { x: 0, y: -0.15, z: 0, h: 0, v: 0, slope: 0 }, car = { model: {}, runs: true, mine, bodyNo: BODY.sedanA, turn: 0, gas: 0, brake: 0, hand: false, hard: false, get h() { return mine.h; } }, ctx = { scene: new THREE.Scene(), player: { car }, weather: { wet: 0 } };
let T = createTireMarks(ctx); const DT = 1 / 60;
const roll = (s, a = 0, turn = 0) => { for (let i = 0; i < s * 60; i++) { mine.v = Math.max(0, mine.v + a * DT); mine.h += turn * DT; car.turn = turn; mine.x -= Math.sin(mine.h) * mine.v * DT; mine.z -= Math.cos(mine.h) * mine.v * DT; T.update(DT); } }, anew = (v, o = {}) => { T = createTireMarks(ctx); Object.assign(mine, { x: 0, z: 0, h: 0, v }); Object.assign(car, { gas: 0, brake: 0, hand: false, hard: false }, o); };
const wide = (i) => Math.hypot(T.pos[i * 12] - T.pos[i * 12 + 3], T.pos[i * 12 + 2] - T.pos[i * 12 + 5]), lines = () => new Set(Array.from({ length: T.count }, (_, i) => Math.round((T.pos[i * 12] + T.pos[i * 12 + 3]) * 5))).size;
anew(12); roll(3); check(T.count === 0 && !T.mesh.visible, 'none while it rolls, and nothing is drawn');
anew(4, { brake: 1 }); roll(1, -8); check(T.count === 0, 'none when it stops gently from a walk');
anew(16, { brake: 1 }); const z0 = mine.z; roll(2.2, -8); const long = z0 - mine.z, n = T.count; check(n > 100 && T.mesh.visible, 'hard brakes leave them', `${n} pieces in ${long.toFixed(0)} m`); { const B = BODIES[BODY.sedanA].wheels[0]; check(Math.abs(wide(8) - B.w * MARKS.wide) < 0.01 && Math.abs(T.pos[1] + 0.12) < 1e-6, 'as wide as the tyre, on the ground', wide(8).toFixed(2)); }
{ let gap = 0; const by = new Map(); for (let i = 0; i < n; i++) { const p = T.pos, k = Math.sign(p[i * 12]), key = `${k}`; const l = by.get(key) ?? []; l.push([p[i * 12 + 2], p[i * 12 + 8]]); by.set(key, l); } for (const l of by.values()) { l.sort((a, b) => b[0] - a[0]); for (let i = 1; i < l.length; i++) gap = Math.max(gap, l[i - 1][1] - l[i][0]); } check(gap < 0.01, 'without a gap', gap.toFixed(3)); }
const dry = Math.max(...Array.from({ length: n * 4 }, (_, i) => T.look[i * 4 + 1])); anew(16, { brake: 1 }); ctx.weather.wet = 1; roll(1, -8); check(Math.max(...Array.from({ length: T.count * 4 }, (_, i) => T.look[i * 4 + 1])) < dry * 0.6, 'fainter on a wet road'); ctx.weather.wet = 0;
anew(10, { hand: true }); mine.x = 5; roll(1.2, -7); { let front = 0; const u = BODIES[BODY.sedanA].wheels[1].u; for (let i = 0; i < T.count; i++) if (T.pos[i * 12 + 2] < mine.z - u - 0.3) front++; check(T.count > 20 && !front, 'the hand brake holds the rear wheels only', `${T.count}`); }
anew(13); roll(1.5, 0, 0.6); check(T.count > 40, 'a corner taken too fast'); anew(0.2, { gas: 1, hard: true }); roll(1.5, 5); check(T.count > 4 && lines() <= 2, 'and wheels that spin at the start', T.count);
anew(16, { brake: 1 }); roll(1, -8); car.runs = false; const had = T.count; roll(MARKS.stay); const still = T.count; roll(MARKS.fade + 1); check(still === had && T.count === 0 && !T.mesh.visible, 'they are gone after a while'); car.runs = true;
anew(16, { brake: 1 }); for (let k = 0; k < 12; k++) { mine.v = 18; roll(2, -5); } check(T.count === MARKS.most, 'never more than there is room for', T.count);
car.air = 1; anew(16, { brake: 1 }); roll(1, -8); check(T.count === 0, 'none in the air');
console.log(bad ? `tire marks: ${bad} FAILED` : 'tire marks: all good'); process.exit(bad ? 1 : 0);

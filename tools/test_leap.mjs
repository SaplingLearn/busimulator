#!/usr/bin/env node
// The small jump and the vault (src/leap.js, docs/leap.md), with the game's own keys:  node tools/test_leap.mjs [-v]
//   1. a hop: as high and as long as it should be, standing, walking and running; it costs no speed and opens no way
//   2. over benches, hedges, railings, racks all over the campus: he arrives behind it, on free ground as high as before, his feet over it all the way,
//      never faster than he may be; and the same way back again
//   3. never over what keeps him out (tracks, river, parkway, banks), nor into a bed he could not walk out of
//   4. not from a seat, not twice at once; Space twice still flies for whoever can
import { BONE, RIG } from '../src/character.js';
import { HOP, VAULT } from '../src/leap.js';
import { loadWorld } from './robot/world.mjs';

let bad = 0; const verbose = process.argv.includes('-v'), check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); };
const w = await loadWorld({}), P = w.player, C = w.collision, L = P.leap, pos = P.position, HZ = 60, dt = 1 / HZ;
const tap = (code) => { w.press(code); w.release(code); }, put = (x, z, a) => { w.releaseAll(); P.place(x, P.groundAt(x, z), z, a); for (let i = 0; i < 20; i++) P.update(dt); };
const wrist = (V, d) => { const mid = (V.near + V.far) / 2; if (V.top < VAULT.hand || Math.abs(mid - d) > 0.2) return 0; RIG.pose(P.character.pose); const H = RIG.at[BONE.handL], h = P.character.height / 1.75; return Math.hypot(L.y + H.y * h - V.top - 0.09, -H.z * h - (mid - d)); }; // how far his hand is from where it should rest
const foot = () => { RIG.pose(P.character.pose); return L.y + (Math.min(RIG.at[BONE.footL].y, RIG.at[BONE.footR].y) - 0.09) * P.character.height / 1.75; };

console.log('a hop');
const s0 = C.spawn;
for (const [name, keys, v] of [['standing', [], 0], ['walking', ['KeyW'], 3], ['running', ['KeyW', 'ShiftLeft'], 6]]) {
  put(s0.x, s0.z, s0.yaw); for (const k of keys) w.press(k); for (let i = 0; i < 40; i++) P.update(dt);
  const y0 = pos.y; let top = 0, n = 0, least = 99, ground = 0; tap('Space'); const on = L.on && !L.vaults; w.press('Space');
  while (L.on && n < 200) { P.update(dt); n++; top = Math.max(top, L.y); least = Math.min(least, P.speed); ground = Math.max(ground, Math.abs(pos.y - y0)); }
  for (let i = 0; i < 30; i++) P.update(dt);
  check(on && Math.abs(top - HOP.v ** 2 / 2 / HOP.g) < 0.04 && n < 40 && least > v * 0.95 - 0.01 && ground < 0.2 && !L.on && L.y === 0, name, `${(top * 100).toFixed(0)} cm, ${(n / HZ).toFixed(2)} s, never slower than ${least.toFixed(1)} m/s`);
}

console.log('over something low');
const spots = new Map(); for (const s of w.ctx.collision.solids) if (s.top > 0.3 && s.top < 1.15 && s.base < 0.6) { const x = (s.minX + s.maxX) / 2, z = (s.minZ + s.maxZ) / 2; spots.set(`${Math.round(x)},${Math.round(z)}`, [x, z, s]); }
const kept = (s) => s.kind === 'transit' || (s.kind === 'river' && !/^(bench|post)$/.test(s.name)) || /bank|com_plaza/.test(s.name ?? '');
let over = 0, back = 0, tried = 0, wrong = 0, low = 9, fast = 0, long = 0, slow = 0, fell = 0, crossed = 0, miss = 0, i = 0; const kinds = new Map(), first = [];
for (const [x, z, s] of spots.values()) {
  if (i++ % 7) continue;
  for (let a = 0; a < 4; a++) {
    const A = a * Math.PI / 2 + 0.2, px = x + Math.sin(A) * 1.15, pz = z + Math.cos(A) * 1.15; if (!C.isFree(px, pz, P.radius, 0, P.height)) continue;
    put(px, pz, A); const run = tried % 3; if (run) w.press('KeyW'); if (run === 2) w.press('ShiftLeft'); tried++; const t0 = performance.now(); tap('Space'); slow = Math.max(slow, performance.now() - t0);
    if (!L.vaults) { w.releaseAll(); while (L.on) P.update(dt); continue; }
    const V = { ...L.V }, y0 = pos.y; let n = 0; w.releaseAll(); over++;
    while (L.vaults && n < 120) { const lx = pos.x, lz = pos.z; P.update(dt); n++; fast = Math.max(fast, Math.hypot(pos.x - lx, pos.z - lz) * HZ); const d = (pos.x - V.x) * V.dx + (pos.z - V.z) * V.dz; miss = Math.max(miss, wrist(V, d)); if (d > V.near && d < V.far) { const f = foot() - V.top; if (f < low) { low = f; first[0] = `${V.top.toFixed(2)} high, ${(V.far - V.near).toFixed(2)} deep at ${x.toFixed(0)},${z.toFixed(0)}`; } } }
    long = Math.max(long, n / HZ); for (let k = 0; k < 20; k++) P.update(dt);
    const d = (pos.x - V.x) * V.dx + (pos.z - V.z) * V.dz, good = d > V.far && C.isFree(pos.x, pos.z, P.radius - 0.02, 0, P.height) && Math.abs(pos.y - y0) < VAULT.down + 0.1 && Number.isFinite(pos.x + pos.y + pos.z);
    if (!good) { wrong++; if (verbose) console.log('    wrong', s.kind, s.name, x.toFixed(1), z.toFixed(1), d.toFixed(2), V); }
    if (kept(s) && !/^(bench|post)$/.test(s.name)) { crossed++; if (verbose) console.log('    crossed?', s.kind, s.name, x.toFixed(1), z.toFixed(1)); }
    const k = `${s.name ?? s.kind}`; kinds.set(k, (kinds.get(k) ?? 0) + 1);
    P.place(pos.x, pos.y, pos.z, Math.atan2(V.dx, V.dz)); if (L.over(Math.atan2(V.dx, V.dz), 3)) back++;
  }
}
check(over > 250 && !wrong, 'he arrives behind it, on free ground', `${over} times at ${tried} places looked at, ${wrong} wrong: ${[...kinds].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => `${k} ${n}`).join(', ')}`);
check(low > -0.02, 'his feet are over it all the way', `${(low * 100).toFixed(0)} cm at the least; ${first[0]}`);
check(miss < 0.1, 'his hand rests on it', `${(miss * 100).toFixed(0)} cm off at most`);
check(fast < 7 && long < 1.05, 'it is no leap', `${fast.toFixed(1)} m/s at most, ${long.toFixed(2)} s at most`);
check(back > over * 0.9, 'and back again the same way', `${back} of ${over}`);
check(!crossed, 'never over what keeps him out', `${crossed}`);
check(slow < 12, 'looking costs little', `${slow.toFixed(1)} ms at most`);

{ // with a run-up, Space somewhere on the last two metres: over it at full speed, and on
  let mid = 9, went = 0, hops = 0, slower = 9, quick = 0, j = 0; const V0 = new Map(); for (const [x, z, s] of spots.values()) if (/bench|hedges|front_gardens|rack|low_walls/.test(s.name ?? '') && !(j++ % 6)) V0.set(s, [x, z]);
  for (const [, [x, z]] of V0) for (let a = 0; a < 4; a++) {
    const A = a * Math.PI / 2, far = 4.5; let free = true; for (let d = 1.1; d <= far; d += 0.4) free &&= C.isFree(x + Math.sin(A) * d, z + Math.cos(A) * d, P.radius, 0, P.height); if (!free) continue;
    put(x + Math.sin(A) * far, z + Math.cos(A) * far, A); w.press('KeyW'); w.press('ShiftLeft'); const at = 1.1 + (went + hops) % 4 * 0.15; let n = 0; while (Math.hypot(pos.x - x, pos.z - z) > at && n++ < 90) P.update(dt);
    if (P.speed < 5.5) { w.releaseAll(); continue; } // (something else has stopped him)
    tap('Space'); if (!L.vaults) { hops++; w.releaseAll(); while (L.on) P.update(dt); continue; } went++; while (L.vaults) { const lx = pos.x, lz = pos.z; P.update(dt); const m = Math.hypot(pos.x - lx, pos.z - lz) * HZ; quick = Math.max(quick, m); if (L.vaults) mid = Math.min(mid, m); } slower = Math.min(slower, P.speed);
  }
  w.releaseAll(); check(went > 20 && quick < 7.5 && slower > 5.5 && mid > 3, 'with a run-up', `${went} times over, ${hops} times no way; ${slower.toFixed(1)} m/s behind it at the least, ${quick.toFixed(1)} at most on the way, ${mid.toFixed(1)} at the least`);
}
console.log('not now');
put(s0.x, s0.z, s0.yaw); P.settled = true; tap('Space'); check(!L.on, 'not out of a seat'); P.settled = false;
tap('Space'); P.update(dt); const y1 = L.y; tap('Space'); P.update(dt); check(L.on && L.y > y1, 'not a second one in the air'); while (L.on) P.update(dt);
P.canFly = true; put(s0.x, s0.z, s0.yaw); for (let k = 0; k < 40; k++) P.update(dt); tap('Space'); for (let k = 0; k < 6; k++) P.update(dt); const h = pos.y + L.y; tap('Space'); P.update(dt); check(P.flying && !L.on && pos.y >= h - 0.02, 'Space twice flies, from where he is');
console.log(bad ? `\n${bad} FAILED` : '\nleap: all good'); process.exit(bad ? 1 : 0);

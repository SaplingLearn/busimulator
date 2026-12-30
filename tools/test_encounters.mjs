#!/usr/bin/env node
// The encounters (src/encounters/), in the world of the robot player:  node --expose-gc tools/test_encounters.mjs [id ...]
//   1. words: short, no real names; how many triangles each has
//   2. places: from starts all along the campus, where each is put: free, level ground, off roads, rails, walks and doors
//   3. each from start to end by a player who walks with the game's own keys and asks with E; nobody of it on a walk, in a wall
//      or under a car, nobody leaps; it is in the book once, and it goes away afterwards
//   4. chance: one at a time, none again at once, two or three in a quarter of an hour, none in a car; broken notes; memory
import { Session } from 'node:inspector';
import { loadWorld, readJson } from './robot/world.mjs';
import { ENCOUNTERS } from '../src/encounters/all.js';
import { createEncounters, CHANCE, KEY } from '../src/encounters/index.js';
import { SPOT } from '../src/encounters/spots.js';
import { createErrands } from '../src/errands/index.js';
import { createHappenings, planOf } from '../src/happenings/index.js';
import { EVENTS } from '../src/happenings/all.js';
import { createContact } from '../src/happenings/contact.js';
import { createKit, Parts } from '../src/happenings/kit.js';
import { KINDS, move, newBody, newMood, put as putAnimal } from '../src/encounters/animals.js';
import * as THREE from 'three';
import { KIND } from '../src/obstacles.js';
import { POSE } from '../src/poses.js';
import { readdirSync, readFileSync } from 'node:fs';
import { WORDS } from '../src/sound-rules.js';
import { BANK } from '../src/sound-bank.js';
import { createTramRide } from '../src/tram-ride.js';

const only = process.argv.slice(2).filter((a) => !a.startsWith('--')), list = ENCOUNTERS.filter((e) => !only.length || only.includes(e.id));
let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); return ok; };
const some = (l) => `${l.length}: ${[...new Set(l)].slice(0, 5).join('; ')}`, name = (x, z) => `${x.toFixed(1)}, ${z.toFixed(1)}`, wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
// ---- the animals themselves: standing on the ground, feet that stay where they are put -----------------------------------------------------
const LAY = { plain: [0, 0], uv: () => [0, 0, 1, 1] };
if (!only.length || only.includes('animals')) {
  const POSES = { stands: {}, walks: { v: 0.6 }, runs: { v: 3.6 }, sits: { sit: 1 }, 'lowers its head': { nod: 1 }, looks: { look: 0.8 }, 'spreads its wings': { wing: 1, beat: 0.6 }, 'folds them': { wing: 0.15, beat: 0.6 } }, off = [], slide = [], big = [], v3 = new THREE.Vector3();
  for (const K of Object.values(KINDS)) {
    const kit = createKit(3), A = putAnimal(kit, K, 0, 0, null), bones = [], out = { bone: (k, m) => { (bones[k] ??= new THREE.Matrix4()).copy(m); } }, shapes = [0, 1].map((far) => kit.things.map((t) => { const q = new Parts(LAY, 'x'); q.simple = !!far; t.make(q); return q; })), n = shapes.map((l) => l.reduce((a, q) => a + q.triangles, 0));
    if (n[0] > 2800 || n[1] > 950) big.push(`${K.id} ${n}`);
    for (const [name, P] of Object.entries(POSES)) {
      const S = newBody(), M = Object.assign(newMood(), { sit: P.sit ?? 0, nod: P.nod ?? 0, look: P.look ?? 0, wing: P.wing ?? 0, beat: P.beat ?? 0 }), dt = 1 / 60; S.v = P.v ?? 0; let least = 9, low = 0, slid = 0, stood = 0; const feet = A.legs.map(() => null);
      for (let i = 0; i < 150; i++) { S.z -= S.v * dt; S.gone += S.v * dt; move(out, A, S, M, dt); if (i < 90) continue;
        A.legs.forEach((P2, k) => { const e = bones[P2[3]].elements, was = feet[k]; if (was && S.v && Math.abs(e[13] - was[1]) < 1e-6 && Math.abs(e[13] - K.pawH) < 1e-6) { stood++; slid = Math.max(slid, Math.abs(e[14] - was[2]) / (S.v * dt)); } feet[k] = [e[12], e[13], e[14]]; });
        if (i % 6 === 0) { let y0 = 9; kit.things.forEach((t, k) => { if (!bones[k] || (t.on && !t.on())) return; const q = shapes[0][k].pos; for (let j = 0; j < q.length; j += 3) y0 = Math.min(y0, v3.set(q[j], q[j + 1], q[j + 2]).applyMatrix4(bones[k]).y); }); least = Math.min(least, y0); low = Math.max(low, y0); } }
      if (!(least > -0.012) || !(low < (S.v > 2 ? 0.16 : 0.012))) off.push(`${K.id} ${name} ${least.toFixed(3)}..${low.toFixed(3)}`); if (S.v && S.v < 2 && (!stood || slid > 0.12)) slide.push(`${K.id} ${name} ${slid.toFixed(2)} (${stood})`);
    }
  }
  const dim = []; { const mesh = { add() {} }, C = createContact(mesh), at = new THREE.Vector3(), run = (K, ground, y, fly = false) => { const kit = createKit(3), A = putAnimal(kit, K, 0, 0, null), S = newBody(), o = { bone() {}, dark: C.dark, ground }; S.y = y; A.fly = fly; C.begin(at); move(o, A, S, newMood(), 1 / 60); C.end(); return C.mesh; };
    for (const K of Object.values(KINDS)) { const legs = K.legs === 4 ? 4 : 2, n = (...a) => run(K, ...a).count, slope = run(K, (x) => 0.1 * x, 0).instanceMatrix.array, tilt = slope[1] / slope[0];
      if (n(() => 0, 0) !== legs + 1) dim.push(`${K.id} stands: ${n(() => 0, 0)}`); if (n((x) => (x > -0.01 ? 0 : -0.15), 0) !== legs) dim.push(`${K.id} at a kerb`); if (n(() => 0, 3)) dim.push(`${K.id} in the air`); if (n(() => 0, 0, true)) dim.push(`${K.id} flies`); if (Math.abs(tilt - 0.1) > 1e-6) dim.push(`${K.id} on a slope ${tilt}`); } }
  check(!dim.length, 'dark under every foot and the body, along the slope, only under the feet at a kerb, none in the air', some(dim));
  check(!big.length, 'no animal over 2,800 triangles near by or 950 farther off', some(big)); check(!off.length, 'each stands on the ground, in every pose', some(off)); check(!slide.length, 'a foot that stands does not slide', some(slide)); if (only.length === 1 && only[0] === 'animals') process.exit(bad ? 1 : 0);
}
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

const began = performance.now(), w = await loadWorld({ bodies: true }), { ctx, people, places } = w, free = w.collision, player = w.player, W = w.net.walk;
let book = [], indoors = false, fake = {}; ctx.passport = { add: (k, id) => { if (book.includes(`${k}/${id}`)) return false; book.push(`${k}/${id}`); return true; }, has: () => false, met() {}, count: () => 0, on() {}, list: () => [] };
const offers = []; player.setInteract({ get hint() { return best()?.hint ?? ''; }, get distance() { return best()?.distance ?? 0; }, act: () => best()?.act() ?? false });
const best = () => offers.filter((o) => o.hint && (o.distance ?? 0) < 90).sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0))[0];
ctx.player = new Proxy(player, { get: (t, k) => (k === 'setInteract' ? (o) => { offers.push(o); } : k in fake ? fake[k] : k === 'indoors' ? indoors || t.indoors : typeof t[k] === 'function' ? t[k].bind(t) : t[k]) });
let hidden = true; ctx.culling = { sphereVisible: (x, y, z) => !hidden || Math.hypot(x - player.position.x, z - player.position.z) < 9, manage() {}, tunables: { bands: {} } };
ctx.cityLights = { lamps: w.lamps }; ctx.clock.day = 3; ctx.clock.hours = 13; ctx.weather = { wet: 0 };
const store = new Map(), storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
const heard = []; globalThis.document = { getElementById: (id) => (id === 'say' ? { querySelectorAll: () => parts, set hidden(v) { if (!v) heard.push(parts.map((p) => (p.hidden ? '' : p.textContent))); } } : null) }; const parts = [{}, {}, {}], sounds = new Set(); ctx.sound = { play: (n) => sounds.add(n) };
const doors = Object.values(readJson('public/interiors/index.json').buildings).flatMap((b) => b[2] ?? []).map((d) => ({ x: d[0], z: d[2] }));
const errands = createErrands(ctx, { people, storage: null }), enc = createEncounters(ctx, { people, errands, storage, random: rnd }), happenings = createHappenings(ctx, { people, events: [...EVENTS, ...errands.events, ...enc.events] }); enc.attach(happenings); enc.meet({ doors });
const ob = ctx.obstacles, push = { x: 0, z: 0, hit: -1 }, HZ = 20; let live = false, ride = null;
function frame(dt = 1 / HZ) {
  ctx.clock.seconds += dt; if (ride) ride.carry(dt); player.update(dt); ob.pushOut(player.position.x, player.position.z, player.radius, push, KIND.player, player.position.y);
  if (push.hit >= 0 && !ride?.on) player.displace(push.x - player.position.x, push.z - player.position.z, dt, 0);
  ctx.focus.copy(player.position); ctx.camera.updateMatrixWorld(); ob.swap(); ob.addCircle(player.position.x, player.position.z, 0.35, 0, 0, KIND.player, player.position.y);
  if (ride) ride.update(dt); if (live) { ctx.signals.update(ctx.clock.seconds); w.traffic.update(dt, ctx); }
  errands.update(dt, ctx); enc.update(dt, ctx); happenings.update(dt, ctx); if (live) people.update(dt, ctx);
}
const put = (x, z) => { const f = free.findFree(x, z, 0.4, places.groundY(x, z), places.groundY(x, z) + 1.75); player.teleport(f.x, f.z, 0); frame(); frame(); };
const pressE = () => { w.press('KeyE'); w.release('KeyE'); frame(); };

/** A way on a grid of half metres, or null. */
function way(ax, az, bx, bz, stop = 0.5) {
  const G = 0.5, pad = 45, x0 = Math.min(ax, bx) - pad, z0 = Math.min(az, bz) - pad, n = Math.ceil((Math.abs(ax - bx) + 2 * pad) / G), m = Math.ceil((Math.abs(az - bz) + 2 * pad) / G), at = (x, z) => Math.round((x - x0) / G) + Math.round((z - z0) / G) * n;
  const s = at(ax, az), came = new Int32Array(n * m).fill(-2), q = [s], Y = new Map([[s, player.position.y]]); came[s] = -1; let end = -1;
  for (let h = 0; h < q.length && end < 0; h++) { const i = q[h], ix = i % n, iz = (i / n) | 0, y = Y.get(i); if (Math.hypot(x0 + ix * G - bx, z0 + iz * G - bz) <= stop) { end = i; break; }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = ix + dx, Z = iz + dz, j = X + Z * n; if (X < 0 || Z < 0 || X >= n || Z >= m || came[j] !== -2) continue; const x = x0 + X * G, z = z0 + Z * G, g = places.groundY(x, z, y); if (Math.abs(g - y) > 0.35 || !free.isFree(x, z, 0.4, g + 0.28, g + 1.7)) { came[j] = -3; continue; } came[j] = i; Y.set(j, g); q.push(j); } }
  if (end < 0) return null; const l = []; for (let i = end; i >= 0 && i !== s; i = came[i]) l.push([x0 + (i % n) * G, z0 + ((i / n) | 0) * G]); return l.reverse();
}
const face = (yaw) => { let d = wrap(yaw - player.cameraYaw); d = Math.max(-0.3, Math.min(0.3, d)); w.mouse(-d / 0.0024); };

// ---- 1 ------------------------------------------------------------------------------------------------------------------------
console.log(`${ENCOUNTERS.length} encounters (the world took ${((performance.now() - began) / 1000).toFixed(0)} s)`);
check(new Set(ENCOUNTERS.map((e) => e.id)).size === ENCOUNTERS.length && ENCOUNTERS.every((e) => e.id && e.title && e.blurb && e.begin && e.step && e.act && (e.at || e.spot)), 'each with a name, a title, a line for the book, a place');
{ const wrong = ENCOUNTERS.filter((e) => /\bBU\b|terrier|boston university|starbucks|dunkin|bluebike|MBTA/i.test(e.title + e.blurb + e.act + e.step)).map((e) => e.id); check(!wrong.length, 'no real names', some(wrong)); }

{ const dir = new URL('../src/encounters/', import.meta.url), names = readdirSync(dir).flatMap((f) => [...readFileSync(new URL(f, dir), 'utf8').matchAll(/sound(?:\(|: )'([a-z-]+)'/g)].map((q) => q[1])), dumb = names.filter((n) => !WORDS[n] && !BANK[n]); check(names.length > 40 && !dumb.length, 'every sound asked for is known (src/sound-rules.js)', some(dumb)); }

// ---- 2 ------------------------------------------------------------------------------------------------------------------------
const SPECIAL = new Set(['laptop', 'commuter', 'gazers', 'onlookers', 'circles', 'racer']); // (played further down)
const starts = []; { const inside = (x, z) => w.edge.distance(x, z) > 6; for (let n = 0; n < W.nodeX.length; n++) { const x = W.nodeX[n], z = W.nodeZ[n]; if (W.adjStart[n + 1] > W.adjStart[n] && inside(x, z) && places.roadClear(x, z) > 0.5 && free.isFree(x, z, 0.4, places.groundY(x, z) + 0.28, places.groundY(x, z) + 1.7) && starts.every((s) => Math.hypot(s[0] - x, s[1] - z) > 95)) starts.push([x, z]); } }
/** Asked of the road network itself: a lane of the parkway, the turnpike or a bridge, on this level. */
const fastLane = (x, z, y) => w.net.lanes.some((l) => (/^motorway/.test(l.cls) || l.layer !== 0) && Math.abs(w.decks.laneY(x, z, l.layer) - y) < 2 && l.pts.some((_, k) => { if (k % 2 || k + 3 >= l.pts.length) return false; const [ax, az, bx, bz] = l.pts.slice(k, k + 4), dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z) < l.width / 2 + 0.3; }));
const HOUR = (e) => (e.hours ? (e.hours[0] < e.hours[1] ? (e.hours[0] + e.hours[1]) / 2 : (e.hours[0] + 1) % 24) : 13), found = new Map();
const settle = (e) => { ctx.clock.hours = HOUR(e); ctx.weather.wet = e.id === 'snail' ? 0.9 : 0; };
{
  const wrong = [], tris = {}; hidden = false; ctx.culling.sphereVisible = () => false;
  for (const e of list) { if (SPECIAL.has(e.id)) continue; settle(e); found.set(e.id, []);
    for (const [x, z] of starts) { player.teleport(x, z, rnd() * 6.28); player.update(0.01); if (e.id === 'witness') { fake.flying = true; enc.update(0.05); delete fake.flying; } enc.update(0.05); if (!enc.start(e.id)) continue;
      const m = enc.state, ev = enc.events[ENCOUNTERS.indexOf(e)], P = planOf(ev, 3), tag = `${e.id} ${name(m.x, m.z)}`; found.get(e.id).push([x, z]);
      const y = places.groundY(m.x, m.z, m.y); if (Math.abs(y - m.y) > 0.3 || !free.isFree(m.x, m.z, 0.3, y + 0.28, y + 1.6)) wrong.push(`${tag} not free`); if (e.at?.on !== 'crossing' && e.id !== 'sleeper' && places.kerbClear(m.x, m.z) < 0.6) wrong.push(`${tag} road`); if (fastLane(m.x, m.z, m.y)) wrong.push(`${tag} on the parkway or a bridge's lane`);
      if (e.at?.on === 'pave' || e.at?.on === 'grass') { if (enc.spots.offWalk(m.x, m.z) < SPOT.offWalk) wrong.push(`${tag} walk`); if (doors.some((d) => Math.hypot(d.x - m.x, d.z - m.z) < 2.6)) wrong.push(`${tag} door`); } if (w.edge.distance(m.x, m.z) < 1) wrong.push(`${tag} border`);
      if (!tris[e.id]) tris[e.id] = [0, 1].map((far) => P.things.reduce((s, t) => { const q = new Parts(happenings.lay, ev.id); q.simple = !!far; t.make(q); return s + q.triangles; }, 0)); for (const q of P.people) if (q.pose && POSE[q.pose] === undefined) wrong.push(`${e.id} pose ${q.pose}`); enc.stop(); }
    if (!found.get(e.id).length) wrong.push(`${e.id} nowhere`);
  }
  check(!wrong.length, `from ${starts.length} starts: every place free, level, off roads, walks and doors`, some(wrong)); console.log('       places found from:', [...found].map(([id, l]) => `${id} ${l.length}`).join(', ')); console.log('       triangles:', Object.entries(tris).map(([k, v]) => `${k} ${v}`).join(', '));
  check(Object.values(tris).every(([near, far]) => near <= 17000 && far <= 6500), 'a whole flock at one\'s feet is under 17,000 triangles, from 8 m on under 6,500');
}
ctx.culling.sphereVisible = (x, y, z) => Math.hypot(x - player.position.x, z - player.position.z) < 9;

// ---- 3 ------------------------------------------------------------------------------------------------------------------------
const seen = { wall: [], walk: [], leap: [], car: [] }, was = new Map();
function watch(e) {
  const a = happenings.active.find((q) => q.ev.id === `encounter/${e.id}`); if (!a) { was.clear(); return; } const m = enc.state;
  a.folk.forEach((f, i) => { if (f.p.on && !f.p.on()) return; const y = f.y ?? places.groundY(f.x, f.z), o = was.get(i); if (!free.isFree(f.x, f.z, 0.18, y + 0.3, y + 1.5)) seen.wall.push(`${i} ${name(f.x, f.z)}`); if (o && Math.hypot(o[0] - f.x, o[1] - f.z) > (e.id === 'again' ? 1e9 : 0.5)) seen.leap.push(`${i} ${name(f.x, f.z)}`); if (!f.p.soft && enc.spots.offWalk(f.x, f.z) < 0.6) seen.walk.push(`${i} ${name(f.x, f.z)}`); was.set(i, [f.x, f.z]); });
  if (e.id === 'turkey') { const S = m.a.S; for (let i = 0; i < ob.count; i++) if ((ob.kind[i] === KIND.car || ob.kind[i] === KIND.bus) && Math.hypot(ob.vx[i], ob.vz[i]) > 0.3) { const s = Math.sin(ob.heading[i]), c = Math.cos(ob.heading[i]), dx = S.x - ob.x[i], dz = S.z - ob.z[i]; if (Math.abs(dx * s + dz * c) < ob.hl[i] && Math.abs(dx * c - dz * s) < ob.hw[i]) seen.car.push(name(S.x, S.z)); } }
}
/** What the player does while this one is on: a point to walk to, or null: stand. */
function wants(e, m) {
  const p = player.position, away = (d) => { if (!m.goal || m.goalOf !== m.phase || Math.hypot(m.goal[0] - p.x, m.goal[1] - p.z) < 2.4) { m.goal = null; for (let k = 0; k < 60 && !m.goal; k++) { const a = rnd() * 6.28, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (enc.spots.ok(x, z, places.groundY(x, z, p.y), 0.4) && way(p.x, p.z, x, z)) m.goal = [x, z]; } m.goalOf = m.phase; } return m.goal; };
  if (e.id === 'rabbit' && m.phase !== 'eats') return null; if (['geese', 'cat', 'companion'].includes(e.id) && /follow|walks/.test(m.phase)) return away(22); if (e.id === 'photo' && m.phase === 'shoots' && m.d < 4.5) return away(6); if (e.id === 'bagel' && /has|comes|back|climbs/.test(m.phase)) return null;
  if (e.id === 'queue' && m.n[0] > 1 && !m.a.front) return [m.a.l[0].x - Math.sin(m.a.h) * 0.9, m.a.l[0].z - Math.cos(m.a.h) * 0.9]; if (e.id === 'again' && !m.hint) return away(22);
  return m.hint ? [m.tx, m.tz] : [m.x, m.z];
}
function play(e, sec = 200) {
  const m = enc.state; let path = null, goal = null, eAt = 0, stuck = 0, mx = 0, mz = 0; m.goal = null;
  for (let k = 0; k < sec * HZ; k++) {
    if (m.over || enc.now !== e.id) break; const p = player.position, g = wants(e, m), near = g && m.hint && m.tx === g[0] && Math.hypot(g[0] - p.x, g[1] - p.z) < Math.min(m.tr - 0.1, 6);
    if (!g || near) { w.releaseAll(); path = null; if (near && k - eAt > HZ * 1.3) { eAt = k; pressE(); watch(e); continue; } }
    else {
      if (!path?.length || Math.hypot(goal[0] - g[0], goal[1] - g[1]) > 1 || stuck > HZ * 2) { goal = [...g]; path = way(p.x, p.z, g[0], g[1], m.hint && m.tx === g[0] ? Math.max(0.5, Math.min(1.4, m.tr - 0.9)) : 1.3); stuck = 0; if (!path) return 'no way there'; }
      while (path.length > 1 && Math.hypot(path[0][0] - p.x, path[0][1] - p.z) < 0.5) path.shift(); if (path.length === 1 && Math.hypot(path[0][0] - p.x, path[0][1] - p.z) < 0.4) path = [];
      if (path.length) { w.press('KeyW'); face(Math.atan2(p.x - path[0][0], p.z - path[0][1])); if (Math.hypot(p.x - mx, p.z - mz) < 0.01) stuck++; mx = p.x; mz = p.z; } else w.releaseAll();
    }
    frame(); watch(e);
  } w.releaseAll(); return m.over && book.includes(`encounter/${e.id}`) ? '' : `phase ${m.phase}, over ${m.over}, ${m.t.toFixed(0)} s, hint '${m.hint}', ${m.d.toFixed(1)} m, the screen says '${best()?.hint}'`;
}
for (const e of list) {
  if (SPECIAL.has(e.id)) continue; console.log(`\n${e.id}: ${e.title}`); settle(e); live = e.id === 'turkey'; for (const k of Object.keys(seen)) seen[k] = []; const l = found.get(e.id); let done = 0, tried = 0, lost = 0, why = [], t = 0; heard.length = 0; const s0 = new Set(sounds);
  for (let k = 0; k < 24 && done < 3 && tried < 5; k++) {
    const [x, z] = l[Math.floor(((k * 0.381966 + 0.13) % 1) * l.length)]; book = []; was.clear(); put(x, z); if (live) for (let i = 0; i < HZ * 4; i++) frame(); if (e.id === 'witness') { fake.flying = true; frame(); delete fake.flying; frame(); } if (!enc.start(e.id)) continue;
    tried++; for (let i = 0; i < 4; i++) frame(); const t0 = ctx.clock.seconds, err = play(e); t += ctx.clock.seconds - t0; if (err === 'no way there') { tried--; if (++lost > 9) break; enc.stop(); frame(); continue; } if (err) { why.push(`${err} from ${name(x, z)}`); enc.stop(); frame(); continue; } done++;
    if (done === 1) { for (let i = 0; i < HZ * 6; i++) { frame(); watch(e); } const n = book.filter((b) => b === `encounter/${e.id}`).length; { const p = player.position, q = starts.reduce((a, b) => (Math.hypot(b[0] - p.x, b[1] - p.z) > Math.hypot(a[0] - p.x, a[1] - p.z) ? b : a)); player.teleport(...q, 0); } for (let i = 0; i < 40; i++) frame(); check(n === 1 && enc.now === null && !happenings.active.some((a) => a.ev.encounter), 'one mark in the book, and afterwards it is gone'); } else enc.stop(); frame();
  }
  check(done >= Math.min(3, l.length) || (done >= 2 && tried <= 5), 'played from start to end with the keys', `${done} of ${tried}, ${(t / Math.max(1, tried)).toFixed(0)} s each, ${lost} out of reach${why.length ? `; ${why.join(' | ')}` : ''}`);
  check(!seen.wall.length && !seen.walk.length && !seen.leap.length && !seen.car.length, 'nobody in a wall, in the way, under a car, or leaping', `walls ${some(seen.wall)}, walks ${some(seen.walk)}, leaps ${some(seen.leap)}, cars ${some(seen.car)}`);
  const long = heard.filter((h) => h[1].length > 125 || h[2].length > 100); check(heard.length > 0 && !long.length, 'what is said is short', long.map((h) => h[1]).join('; ')); console.log(`       sounds: ${[...sounds].filter((s) => !s0.has(s)).join(', ')}`);
}
live = false; ctx.clock.hours = 13;
const trial = (id, go) => { if (!ENCOUNTERS.some((e) => e.id === id) || (only.length && !only.includes(id))) return; console.log(`\n${id}`); let ok = false, why = 'no place'; seen.wall = []; for (let k = 0; k < 12 && !ok; k++) { enc.stop(); enc.again(); book = []; was.clear(); put(...starts[(k * 5 + 2) % starts.length]); { const p = player.position, q = {}; if (id !== 'racer' && enc.spots.find({ on: 'pave', room: 2.6, d: [4, 90], seen: true }, p, 0, rnd, q)) put(q.x, q.z); } { const said = go(ENCOUNTERS.find((e) => e.id === id)); if (said) why = `${why === 'no place' ? '' : `${why} | `}${said}`.slice(-500); } ok = book.includes(`encounter/${id}`); } check(ok && !seen.wall.length, 'played from start to end', !ok ? why : seen.wall.length ? `in a wall: ${some(seen.wall)}` : ''); fake = {}; enc.stop(); };
const until = (f, s, each = () => {}) => { for (let i = 0; i < s * HZ; i++) { if (f()) return true; each(i); frame(); watch(ENCOUNTERS.find((e) => e.id === enc.now) ?? { id: '' }); } return f(); }, goE = () => { const m = enc.state, p = player.position, l = way(p.x, p.z, m.tx, m.tz, Math.min(1.3, m.tr - 0.5)); if (!l) return false; for (const [x, z] of l) until(() => Math.hypot(x - p.x, z - p.z) < 0.4, 3, () => { w.press('KeyW'); face(Math.atan2(p.x - x, p.z - z)); }); w.releaseAll(); for (let i = 0; i < 6; i++) frame(); pressE(); return true; };
trial('gazers', () => { fake.flying = true; frame(); if (!enc.start('gazers')) return; until(() => false, 3); fake.flying = false; frame(); if (!until(() => enc.state.hint, 2)) return 'no hint'; goE(); return `at the end ${enc.state.phase} ${enc.state.d.toFixed(1)}`; });
trial('onlookers', () => { let went = false; until(() => enc.now === 'onlookers', 3); const real = player.position.x; void real; for (let i = 0; i < 40 * HZ && !went; i++) { frame(); went = enc.now === 'onlookers'; if (enc.now && !went) enc.stop(); } if (!went) return `nobody came, ${JSON.stringify(enc.how)}`; until(() => enc.state.hint, 25); frame(); frame(); pressE(); return `hint ${enc.state.hint}, ${enc.state.phase}, ${enc.state.d.toFixed(1)} m`; });
trial('circles', () => { const p = player.position; let a = 0, went = false; for (let i = 0; i < 40 * HZ && !went; i++) { w.press('KeyW'); w.press('ShiftLeft'); a += (2.2 / HZ); face(wrap(a)); frame(); went = enc.now === 'circles'; if (enc.now && !went) enc.stop(); } if (!went) { w.releaseAll(); return `no follower at ${name(p.x, p.z)}, ${JSON.stringify(enc.how)}`; } until(() => false, 5, () => { a += 2.2 / HZ; face(wrap(a)); }); w.releaseAll(); until(() => enc.state.hint && enc.state.near(enc.state.tx, enc.state.tz) < 2.5, 8); frame(); frame(); pressE(); return `hint ${enc.state.hint}`; });
trial('racer', () => { const p = player.position; for (let k = 0; k < 16; k++) { const h = k * 0.39; fake = { rideState: 3, speed: 4.5, velocity: { x: -Math.sin(h) * 4.5, y: -Math.cos(h) * 4.5 } }; enc.update(0.01); if (!enc.start('racer')) continue; until(() => enc.state.over, 14, () => { const x = p.x - Math.sin(h) * 4.5 / HZ, z = p.z - Math.cos(h) * 4.5 / HZ; player.place(x, places.groundY(x, z), z, h); }); return `phase ${enc.state.phase}`; } });
if (!only.length || only.includes('laptop')) { // in a room: one who sits and types
  console.log('\nlaptop: One minute, please'); ctx.clock.hours = 13; put(...starts[3]); indoors = true; const p = player.position, place = { on: true, slot: 1, seat: true, table: true, wx: p.x + 2, wz: p.z, y0: p.y }; enc.meet({ doors, houses: new Map([['x', { inside: { places: [place] } }]]) }); book = []; frame();
  const ok = enc.start('laptop'); for (let i = 0; i < 10; i++) frame(); pressE(); const g = enc.state.phase; for (let i = 0; i < 30 * HZ; i++) frame(); check(ok && g === 'guards' && book.includes('encounter/laptop'), 'E, and half a minute beside it', `${ok} ${g} ${book}`); enc.stop();
  book = []; enc.start('laptop'); for (let i = 0; i < 10; i++) frame(); pressE(); place.wx += 0; player.place(p.x + 14, p.y, p.z, 0); frame(); frame(); check(!book.length && enc.state.over, 'who walks off gets no mark'); enc.stop(); indoors = false; enc.meet({ doors });
}
if (!only.length || only.includes('commuter')) {
  console.log('\ncommuter: The regular'); ride = ctx.ride = createTramRide(ctx, { people }); book = []; let on = false; const board = () => { on = false; for (let n = 0; n < 400 && !on; n++) { frame(0.5); if (ride.enter(1, n)) on = true; } }; board();
  let ok = false, tries = 0, stops = new Set(); for (let i = 0; on && i < 240 * HZ && !ok; i++) { frame(); if (!ride.on) board(); stops.add(ride.at.stop); if (ride.at.stop >= 0 && ride.at.u < 8 && ride.at.u > 1) { tries++; ok = enc.start('commuter'); } } for (let i = 0; i < 12 * HZ; i++) frame(); const a = ride.mate; for (let i = 0; i < 60 * HZ && !(enc.state.hint && ride.at.stop < 0); i++) frame(); const h = best()?.hint; pressE();
  check(on && ok && a > 0 && book.includes('encounter/commuter'), 'it gets on, and nods back', `on ${on}, begun ${ok} after ${tries} tries at ${[...stops]}, now ${enc.now} ${JSON.stringify(enc.how)}, aboard ${a}, '${h}', ${book}`); enc.stop();
}
// ---- 4 ------------------------------------------------------------------------------------------------------------------------
if (!only.length || only.includes('rest')) {
  console.log('\nchance'); { heard.length = 0; const p = player.position, q = {}; let far = 0; for (const s of starts) { put(...s); if (enc.spots.find({ on: 'pave', room: 3, d: [4, 90], seen: true }, p, 0, rnd, q)) { put(q.x, q.z); break; } } enc.stop(); ctx.clock.seconds += 700; for (let i = 0; i < 30 * HZ; i++) { if (i % 60 === 59) { for (let k = 0; k < 8; k++) face(player.cameraYaw + 0.8); } w.press('KeyS'); frame(); far = Math.max(far, enc.how.back); ob.addCircle(p.x + 1.5, p.z, 0.25, 0, 0, KIND.person, p.y); } w.releaseAll(); check(heard.some((h) => h[0] === 'A passer-by'), 'who walks backwards hears about it', `${heard.map((h) => h[1]).join(' | ')}; ${enc.now}, ${far.toFixed(1)} s backwards`); } ride = ctx.ride = null; player.setIndoors?.(null); ctx.clock.hours = 14; enc.stop(); const had = []; put(...starts[5]); let last = null, km = 0; ctx.weather.wet = 0.1;
  const MIN = 60, dt = 0.1; let at = 5; for (let i = 0; i < (MIN * 60) / dt; i++) { const g = starts[at % starts.length], p = player.position, d = Math.hypot(g[0] - p.x, g[1] - p.z); if (d < 2) at++; const s = Math.min(1.6 * dt, d); km += s; const x = p.x + ((g[0] - p.x) / (d || 1)) * s, z = p.z + ((g[1] - p.z) / (d || 1)) * s; player.place(x, places.groundY(x, z), z, Math.atan2(p.x - x, p.z - z)); fake.speed = 1.6; ctx.clock.seconds += dt; ctx.focus.copy(player.position); ob.swap(); enc.update(dt); happenings.update(dt); if (enc.now !== last) { last = enc.now; if (last) had.push(last); } } delete fake.speed;
  const twice = had.some((id, i) => had.slice(Math.max(0, i - 2), i).includes(id)), rate = had.length / (MIN / 15); check(rate >= 2 && rate <= 5, `an hour on foot, straight on, ${(km / 1000).toFixed(1)} km: two to five in a quarter of an hour`, `${rate.toFixed(1)}: ${had.join(', ')}`); check(!twice, 'none again at once');
  enc.stop(); fake.car = {}; let n = 0; for (let i = 0; i < 4000; i++) { ctx.clock.seconds += 0.1; enc.update(0.1); if (enc.now) n++; } delete fake.car; check(!n, 'none at the wheel');
  for (const t of ['{broken', '{"v":1,"had":{"nobody":3,"cat":"x"},"last":["nobody",4]}', '[]', '{"v":9}']) { store.set(KEY, t); let ok = true; try { const q = createEncounters(ctx, { people, storage }); ok = q.memory.last.length === 0; } catch { ok = false; } if (!ok) check(false, 'broken notes', t); } check(true, 'broken notes start empty');
  for (const id of ['geese', 'hawk', 'cat']) { settle(ENCOUNTERS.find((e) => e.id === id)); let ok = false; for (const [x, z] of found.get(id) ?? []) { put(x, z); if ((ok = enc.start(id))) break; } if (!ok) continue; if (id !== 'hawk') { put(enc.state.x + 1, enc.state.z + 1); } for (let i = 0; i < 600; i++) frame(); // memory
    const run = () => { for (let i = 0; i < 3000; i++) { ctx.clock.seconds += 0.016; enc.state.t = 1; ob.swap(); enc.update(0.016); happenings.update(0.016); } }; run(); run(); // (first until it is compiled for good)
    const probe = new Session(); probe.connect(); probe.post('HeapProfiler.startSampling', { samplingInterval: 1024, includeObjectsCollectedByMinorGC: true, includeObjectsCollectedByMajorGC: true }); const t0 = performance.now(); run(); const ms = (performance.now() - t0) / 3000;
    let own = 0; probe.post('HeapProfiler.stopSampling', (e, r) => { const add = (q) => { if (q.callFrame.url.includes('/src/encounters/')) own += q.selfSize; q.children.forEach(add); }; if (!e) add(r.profile.head); }); probe.disconnect(); check(own / 3000 < 3000, `${id}: next to no memory from picture to picture`, `${(own / 3000).toFixed(0)} bytes; ${ms.toFixed(3)} ms with all happenings`); enc.stop(); }
}
console.log(`\nsounds: ${[...sounds].sort().join(', ')}`); void CHANCE;
console.log(bad ? `\nencounters: ${bad} FAILED` : `\nencounters: all good (${((performance.now() - began) / 1000).toFixed(0)} s)`); process.exit(bad ? 1 : 0);

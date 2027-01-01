#!/usr/bin/env node
// The errands (src/errands/), in the world of the robot player:  node --expose-gc tools/test_errands.mjs [id ...] [--quiet-streets]
//   1. every giver, goal, board and thing stands on free, level ground, off the roads and the walks, clear of what else goes on
//      there (src/happenings/), and there is a way to it from the start square
//   2. words: short, no real names; signs can be painted
//   3. each errand from start to end by a player who walks with the game's own keys and asks with E, with cars and people about;
//      in the middle the page is loaded again; at the end there is a stamp, and only one
//   4. who goes along is never in a wall, never under a car, never leaps, and comes after him also when he rides off, goes through a house, or is put somewhere else
//   5. given back, broken notes, one at a time; what is under way costs no memory from picture to picture
import { Session } from 'node:inspector';
import { loadWorld } from './robot/world.mjs';
import { ERRANDS } from '../src/errands/all.js';
import { createErrands, ERRAND, KEY } from '../src/errands/index.js';
import { createFollower, FOLLOW } from '../src/errands/follower.js';
import { createHappenings, keepOf, planOf } from '../src/happenings/index.js';
import { EVENTS } from '../src/happenings/all.js';
import { Parts, postsOf } from '../src/happenings/kit.js';
import { layPictures } from '../src/happenings/sheet.js';
import { KIND } from '../src/obstacles.js';
import { POSE } from '../src/poses.js';

const args = process.argv.slice(2), only = args.filter((a) => !a.startsWith('--')), LIVE = !args.includes('--quiet-streets'), list = ERRANDS.filter((e) => !only.length || only.includes(e.id));
let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); return ok; };
const some = (l) => `${l.length}: ${l.slice(0, 5).join('; ')}`, name = (x, z) => `${x.toFixed(1)}, ${z.toFixed(1)}`, wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

const began = performance.now(), w = await loadWorld({ bodies: true }), { ctx, people, places, net } = w, free = w.collision, player = w.player, W = net.walk, N = W.nodeX.length;
const store = new Map(), storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
let stamps = []; ctx.passport = { add: (kind, id) => { if (stamps.includes(id)) return false; stamps.push(id); return true; }, has: (kind, id) => stamps.includes(id), met() {}, count: () => stamps.length, on() {} };
let offer = null, visible = () => true, errands = null, happenings = null, said = null;
player.setInteract({ get hint() { return offer?.hint ?? ''; }, get distance() { return offer?.distance ?? 0; }, act: () => offer?.act() ?? false });
ctx.player = new Proxy(player, { get: (t, k) => (k === 'setInteract' ? (o) => { offer = o; } : t[k]) });
ctx.culling = { sphereVisible: (...a) => visible(...a), manage() {}, tunables: { bands: {} } };
ctx.clock.day = 3; ctx.clock.hours = 13;
/** The page as it is after loading: nothing left but the store. */
function load() {
  errands = createErrands(ctx, { people, storage }); happenings = createHappenings(ctx, { people, events: [...EVENTS, ...errands.events] }); errands.setVoice(happenings.say);
  const act = offer.act; void act;
}
const heard = { hidden: true, parts: [{}, {}, {}] };
globalThis.document = { getElementById: (id) => (id === 'say' ? { querySelectorAll: () => heard.parts, set hidden(v) { heard.hidden = v; if (!v) said = heard.parts.map((p) => (p.hidden ? '' : p.textContent)); } } : null) };
load();

// ---- one picture, in the order of src/main.js -----------------------------------------------------------------------------
const push = { x: 0, z: 0, hit: -1 }, ob = ctx.obstacles; let live = false;
const HZ = 20; // pictures a second, as on a slow machine
function frame(dt = 1 / HZ) {
  ctx.clock.seconds += dt; player.update(dt);
  ob.pushOut(player.position.x, player.position.z, player.radius, push, KIND.player, player.position.y);
  if (push.hit >= 0) player.displace(push.x - player.position.x, push.z - player.position.z, dt, Math.hypot(ob.vx[push.hit], ob.vz[push.hit]));
  ctx.focus.copy(player.position); ctx.camera.updateMatrixWorld(); ob.swap(); ob.addCircle(player.position.x, player.position.z, 0.35, 0, 0, KIND.player, player.position.y);
  if (live) { ctx.signals.update(ctx.clock.seconds); w.traffic.update(dt, ctx); }
  errands.update(dt, ctx); happenings.update(dt, ctx);
  if (live) people.update(dt, ctx);
}

// ---- finding the way -----------------------------------------------------------------------------------------------------------
const seg = (x, z, e) => { const ax = W.nodeX[e.a], az = W.nodeZ[e.a], dx = W.nodeX[e.b] - ax, dz = W.nodeZ[e.b] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z); };
const edges = W.edges.filter((e) => !places.banned[e.id]), offWalk = (x, z) => { let d = 99; for (const e of edges) d = Math.min(d, seg(x, z, e)); return d; };
// what the events have put up at this hour, and who stands there: the player walks round it, as anybody would who sees it
const stands = [...EVENTS.filter((e) => e.open(13, 3)), ...errands.events].flatMap((e) => { const P = planOf(e, 3); return [...P.things.flatMap((t) => postsOf(t)), ...P.people.filter((q) => !q.moves).map((q) => [q.x, q.z, 0.3])]; });
const roomAt = (x, z) => !stands.some((q) => Math.abs(q[0] - x) < q[2] + 0.42 && Math.abs(q[1] - z) < q[2] + 0.42 && Math.hypot(q[0] - x, q[1] - z) < q[2] + 0.42) && free.isFree(x, z, 0.4, places.groundY(x, z) + 0.28, places.groundY(x, z) + 1.7);
/** On a grid of half metres, for the last bit and across lawns and squares. Roads cost more. */
function grid(ax, az, bx, bz, most = 70) {
  const G = 0.5, pad = 25, x0 = Math.min(ax, bx) - pad, z0 = Math.min(az, bz) - pad, n = Math.ceil((Math.abs(ax - bx) + 2 * pad) / G) + 1, m = Math.ceil((Math.abs(az - bz) + 2 * pad) / G) + 1; if (Math.hypot(ax - bx, az - bz) > most) return null;
  const at = (x, z) => Math.round((x - x0) / G) + Math.round((z - z0) / G) * n, s = at(ax, az), t = at(bx, bz), cost = new Float32Array(n * m).fill(1e9), came = new Int32Array(n * m).fill(-1), ok = new Int8Array(n * m), q = [[0, s]]; cost[s] = 0;
  const step = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], add = (c, i) => { let k = q.push([c, i]) - 1; while (k) { const p = (k - 1) >> 1; if (q[p][0] <= q[k][0]) break; [q[p], q[k]] = [q[k], q[p]]; k = p; } };
  const pop = () => { const top = q[0], l = q.pop(); if (q.length) { q[0] = l; let i = 0; for (;;) { let k = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < q.length && q[c][0] < q[k][0]) k = c; if (k === i) break; [q[k], q[i]] = [q[i], q[k]]; i = k; } } return top; };
  while (q.length) {
    const [, i] = pop(); if (i === t) break; const ix = i % n, iz = (i / n) | 0; if (ok[i] === 2) continue; ok[i] = 2;
    for (const [dx, dz] of step) { const X = ix + dx, Z = iz + dz; if (X < 0 || Z < 0 || X >= n || Z >= m) continue; const j = X + Z * n; if (ok[j] === 2 || ok[j] === -1) continue; const x = x0 + X * G, z = z0 + Z * G; if (!ok[j]) ok[j] = j === t || roomAt(x, z) ? 1 : -1; if (ok[j] < 0) continue; const c = cost[i] + Math.hypot(dx, dz) * (places.roadClear(x, z) < 0.3 ? 3 : 1); if (c < cost[j]) { cost[j] = c; came[j] = i; add(c + Math.hypot(x - bx, z - bz), j); } }
  }
  if (came[t] < 0 && s !== t) return null;
  const out = [[bx, bz]]; for (let i = came[t]; i >= 0 && i !== s; i = came[i]) out.push([x0 + (i % n) * G, z0 + ((i / n) | 0) * G]); return out.reverse();
}
const byNode = (x, z) => [...Array(N).keys()].filter((n) => W.adjStart[n + 1] > W.adjStart[n]).sort((a, b) => Math.hypot(W.nodeX[a] - x, W.nodeZ[a] - z) - Math.hypot(W.nodeX[b] - x, W.nodeZ[b] - z)).slice(0, 6);
/** From a to b: the squares and lawns on the grid, the long way along the walking map. */
function way(ax, az, bx, bz) {
  const near = grid(ax, az, bx, bz); if (near) return near;
  let a, b, start, end;
  for (const n of byNode(ax, az)) if ((start = grid(ax, az, W.nodeX[n], W.nodeZ[n]))) { a = n; break; } for (const n of byNode(bx, bz)) if ((end = grid(W.nodeX[n], W.nodeZ[n], bx, bz))) { b = n; break; }
  if (a === undefined || b === undefined) return null;
  const cost = new Float64Array(N).fill(1e9), came = new Int32Array(N).fill(-1), open = new Set([a]); cost[a] = 0;
  while (open.size) { let u = -1; for (const n of open) if (u < 0 || cost[n] < cost[u]) u = n; open.delete(u); if (u === b) break; for (let k = W.adjStart[u]; k < W.adjStart[u + 1]; k++) { const e = W.edges[W.adjEdge[k]]; if (places.banned[e.id]) continue; const v = e.a === u ? e.b : e.a, c = cost[u] + e.length; if (c < cost[v]) { cost[v] = c; came[v] = u; open.add(v); } } }
  if (cost[b] > 1e8) return null; const mid = []; for (let n = b; n >= 0; n = came[n]) mid.push([W.nodeX[n], W.nodeZ[n]]); const all = [...start, ...mid.reverse(), ...end], out = [all[0]];
  for (let i = 1; i < all.length; i++) { const [px, pz] = all[i - 1], [qx, qz] = all[i], n = Math.max(1, Math.ceil(Math.hypot(qx - px, qz - pz) / 1.5)); for (let k = 1; k <= n; k++) out.push([px + ((qx - px) * k) / n, pz + ((qz - pz) * k) / n]); } return out;
}

// ---- 1, 2: where they stand and what they say -----------------------------------------------------------------------------------
console.log(`${ERRANDS.length} errands (the world took ${((performance.now() - began) / 1000).toFixed(0)} s)`);
check(new Set(ERRANDS.map((e) => e.id)).size === ERRANDS.length && ERRANDS.every((e) => e.id && e.title && e.blurb), 'each with a name, a title and a line for the book');
{
  const keep = EVENTS.flatMap((e) => keepOf(e).map((k) => [...k, e.id])), wrong = { ground: [], walk: [], other: [], words: [], way: [] }, all = new Map(), lay = layPictures(errands.events); let tris = 0;
  for (const e of ERRANDS) for (const p of e.places) {
    const ev = errands.events.find((q) => q.id === `errand/${e.id}/${p.id}`), P = planOf(ev, 3), tag = `${e.id}/${p.id}`;
    for (const t of P.things) {
      const q = new Parts(lay, ev.id); t.make(q); tris += q.triangles;
      for (const [x, z, r] of postsOf(t)) { all.set(`${tag} ${name(x, z)}`, [x, z, r]); if (!free.isFree(x, z, r, places.groundY(x, z) + 0.05, 1.8 + places.groundY(x, z)) || places.kerbClear(x, z) < r + 0.2) wrong.ground.push(`${tag} thing ${name(x, z)}`); if (offWalk(x, z) < r + 0.6) wrong.walk.push(`${tag} thing ${name(x, z)}`); if (Math.abs(places.groundY(x, z) - places.groundY(t.x, t.z)) > 0.06) wrong.ground.push(`${tag} slope ${name(x, z)}`); }
    }
    for (const q of [...P.people, ...(p.actor ? [p.actor] : [])]) {
      const sits = /^sit/.test(q.pose ?? ''), y = places.groundY(q.x, q.z); if (q.pose && POSE[q.pose] === undefined) wrong.words.push(`${tag} pose ${q.pose}`);
      if (!sits && !free.isFree(q.x, q.z, 0.22, y + 0.05, y + 1.7)) wrong.ground.push(`${tag} person ${name(q.x, q.z)}`);
      if (places.kerbClear(q.x, q.z) < 0.4) wrong.ground.push(`${tag} on the road ${name(q.x, q.z)}`); if (!sits && offWalk(q.x, q.z) < 0.6) wrong.walk.push(`${tag} person ${name(q.x, q.z)}`);
      const k = keep.find((k) => Math.hypot(k[0] - q.x, k[1] - q.z) < k[2] + 0.3); if (k) wrong.other.push(`${tag} ${k[3]}`);
      if (sits) { let d = 9; for (let o = 0; o < w.spots.length; o += 7) d = Math.min(d, Math.hypot(w.spots[o] - q.x, w.spots[o + 1] - q.z)); if (d > 0.1) wrong.ground.push(`${tag} no seat there (${d.toFixed(2)} m)`); }
    }
    const T = p.talk; if (!free.isFree(T.x, T.z, 0.4, places.groundY(T.x, T.z) + 0.28, places.groundY(T.x, T.z) + 1.7)) wrong.ground.push(`${tag} talk ${name(T.x, T.z)}`); if (!way(w.collision.spawn.x, w.collision.spawn.z, T.x, T.z)) wrong.way.push(tag);
    for (const l of [e.ask.line, e.go, e.back, e.after, p.idle?.line, ...(e.says ?? []).map((s) => s.line), ...e.steps.flatMap((s) => [s.say?.line, s.todo]), ...(e.along?.remarks ?? []).map((r) => r.line)]) if (l && (l.length > 125 || /\bBU\b|terrier|rhett|starbucks|dunkin|mugar|saxby/.test(l.replace(/[A-Z](?=[a-z])/g, (c) => c.toLowerCase())))) wrong.words.push(`${tag}: ${l}`);
    for (const [k, pic] of Object.entries(p.pictures ?? {})) { const g = new Proxy({}, { get: (_, q) => (q === 'measureText' ? () => ({ width: 1 }) : () => {}), set: () => true }); try { pic.paint(g, pic.w, pic.h); } catch (err) { wrong.words.push(`${tag} picture ${k}: ${err.message}`); } }
  }
  check(!wrong.ground.length, 'everybody and everything on free, level ground', some(wrong.ground)); check(!wrong.walk.length, 'and off the walks', some(wrong.walk)); check(!wrong.other.length, 'not where something else goes on', some(wrong.other));
  check(!wrong.way.length, 'there is a way to each from the start square', some(wrong.way)); check(!wrong.words.length, 'poses, words and pictures are in order', some(wrong.words)); console.log(`       ${tris} triangles in all, where at most a few places are near at a time`);
}

// ---- 3, 4: the player does them ----------------------------------------------------------------------------------------------------
const face = (yaw) => { let d = wrap(yaw - player.cameraYaw); d = Math.max(-0.3, Math.min(0.3, d)); w.mouse(-d / 0.0024); };
const seen = { wall: [], leap: [], car: [], far: 0, met: 0, waited: 0 }; let was = null, wild = false;
function watch(dt) {
  const who = errands.with; if (!who) { was = null; return; } const F = errands.followers[who]; if (was !== null && was.F === F && !was.cut) { const d = Math.hypot(F.x - was.x, F.z - was.z), most = (wild ? 11.5 : FOLLOW[who].run + 0.6) * dt + 0.02; if (d > most) seen.leap.push(`${d.toFixed(2)} m at ${name(F.x, F.z)}`); }
  if (!free.isFree(F.x, F.z, 0.18, F.y + 0.28, F.y + 1.5)) seen.wall.push(name(F.x, F.z)); seen.far = Math.max(seen.far, F.dist);
  let near = false; if (F.waiting) seen.waited += dt;
  for (let i = 0; i < ob.count; i++) if ((ob.kind[i] === KIND.car || ob.kind[i] === KIND.bus || ob.kind[i] === KIND.train) && Math.abs(ob.y[i] - F.y) < 2.5) { const s = Math.sin(ob.heading[i]), c = Math.cos(ob.heading[i]), dx = F.x - ob.x[i], dz = F.z - ob.z[i]; if (dx * dx + dz * dz < 64 && Math.hypot(ob.vx[i], ob.vz[i]) > 1) near = true; if (Math.abs(dx * s + dz * c) < ob.hl[i] - 0.1 && Math.abs(dx * c - dz * s) < ob.hw[i] - 0.1) seen.car.push(`${name(F.x, F.z)} at ${ctx.clock.seconds.toFixed(1)}, car ${Math.hypot(ob.vx[i], ob.vz[i]).toFixed(1)} m/s`); }
  if (near) seen.met += dt; was = { F, x: F.x, z: F.z, cut: false };
}
const tick = (dt = 1 / HZ) => { frame(dt); watch(dt); };
/** Walks (or runs) to x, z with the keys. mid(share of the way) is called on the way. */
function walkTo(x, z, { run = false, mid = null, stop = 0.35, most = 12 } = {}) {
  const p = player.position; let path = way(p.x, p.z, x, z), i = 0, stuck = 0, mx = p.x, mz = p.z, tries = 0; if (!path) return 'no way'; const n = path.length;
  w.press('KeyW'); if (run) w.press('ShiftLeft');
  for (let k = 0; k < HZ * 900; k++) {
    while (i < path.length - 1 && (Math.hypot(path[i][0] - p.x, path[i][1] - p.z) < 0.7)) i++;
    const [tx, tz] = path[i]; if (i === path.length - 1 && Math.hypot(tx - p.x, tz - p.z) < stop) { w.releaseAll(); return ''; }
    face(Math.atan2(p.x - tx, p.z - tz)); tick(); mid?.(i / n);
    if (k % HZ === HZ - 1) { if (Math.hypot(p.x - mx, p.z - mz) < 0.4) stuck++; else stuck = 0; mx = p.x; mz = p.z; if (stuck > 2) { stuck = 0; if (++tries > most) break; w.releaseAll(); for (let q = 0; q < 20; q++) { if (q === 0) w.press(tries % 2 ? 'KeyA' : 'KeyD'); tick(); } w.releaseAll(); let j = i; while (j < path.length - 1 && (Math.hypot(path[j][0] - p.x, path[j][1] - p.z) < 5 + tries * 2 || !roomAt(...path[j]))) j++; // round what is in the way, on to where the way is free again
      const g = grid(p.x, p.z, ...path[j]); path = g ? [...g, ...path.slice(j + 1)] : way(p.x, p.z, x, z) ?? path; i = 0; w.press('KeyW'); if (run) w.press('ShiftLeft'); } }
  }
  w.releaseAll(); return `stuck at ${name(p.x, p.z)}`;
}
/** Straight over, whatever comes; round what stands there. */
const cross = ([x, z]) => { const p = player.position, g = grid(p.x, p.z, x, z); if (!g) return 'no way over'; return walkTo(x, z, { most: 2 }); };
const E = () => { said = null; w.press('KeyE'); w.release('KeyE'); tick(); return said; }, rest = (s) => { for (let i = 0; i < s * HZ; i++) tick(); };
const placeOf = (e, id) => e.places.find((p) => p.id === id), talkAt = (p) => [p.talk.x, p.talk.z];
const put = (x, z) => { const f = free.findFree(x, z, 0.4, places.groundY(x, z), places.groundY(x, z) + 1.75); player.teleport(f.x, f.z, 0); was = null; tick(); tick(); was = null; };
/** Somewhere on the way to a place, about d metres before it. */
function toNear(p, d = 14) { const [x, z] = talkAt(p), l = way(w.collision.spawn.x, w.collision.spawn.z, x, z); let k = l.length - 1, s = 0; while (k > 0 && s < d) { s += Math.hypot(l[k][0] - l[k - 1][0], l[k][1] - l[k - 1][1]); k--; } put(...l[k]); }
for (const e of list) {
  live = LIVE && !!e.along; // (cars and people take most of the time; they matter where somebody goes along)
  console.log(`\n${e.id}: ${e.title}`); const t0 = performance.now(); stamps = stamps.filter((s) => s !== e.id); Object.assign(seen, { wall: [], leap: [], car: [], far: 0, met: 0, waited: 0 });
  const g = placeOf(e, 'giver'), from = ctx.clock.seconds; toNear(g); rest(1.5);
  const ev = () => happenings.active.find((a) => a.ev.id === `errand/${e.id}/giver`), signs = () => happenings.active.filter((a) => a.ev.errand).flatMap((a) => a.things.filter((o) => o.t.faces && o.shown).map(() => a.ev.id));
  check(ev() && signs().includes(`errand/${e.id}/giver`), 'the giver is there, with a sign over the head');
  let err = walkTo(...talkAt(g)); if (!check(!err, 'one walks up to the giver', err)) continue;
  rest(0.3); const need = E(), hint = offer.hint, yes = E();
  check(need?.[1] === e.ask.line && hint === `E · ${e.ask.yes}` && yes?.[1] === e.go && errands.state?.id === e.id, 'E: what is needed; E: the errand is his', `${need?.[1]} / ${hint} / ${errands.state?.id}`);
  E(); check(errands.state?.id === e.id, 'E once more by mistake does not give it back');
  const todo = e.any ? [...e.steps.keys()] : e.steps.map((_, k) => k); let reloaded = false, last = null, ok = true;
  for (const k of todo) {
    const s = e.steps[k], p = placeOf(e, s.at), big = todo.length === 1 || k === todo[Math.floor(todo.length / 2)] || (e.along && k === e.along.from);
    const again = (share) => { if (reloaded || !big || share < 0.4) return; reloaded = true; const a = JSON.stringify(errands.state); w.releaseAll(); load(); was = null; check(JSON.stringify(errands.state) === a, 'loaded again in the middle: the same errand, the same step', a); tick(); was = null; w.press('KeyW'); };
    err = walkTo(...talkAt(p), { mid: again, run: !e.slow && k % 2 === 1 }); if (!check(!err, `the way to '${s.at}'`, err || `${errands.carrying ?? errands.with ?? 'empty hands'}`)) { ok = false; break; }
    rest(e.along ? 2 : 0.3); if (errands.with) check(errands.followers[errands.with].dist < 3.5, 'who goes along is there too', `${errands.followers[errands.with].dist.toFixed(1)} m; never more than ${seen.far.toFixed(0)} m`);
    if (k < e.steps.length) check(signs().includes(`errand/${e.id}/${s.at}`), 'a sign shows the place'); last = E(); if (!last) { check(false, `E at '${s.at}' is answered`, offer.hint); ok = false; break; }
  }
  if (!ok) { errands.drop(); continue; }
  check(errands.state === null && stamps.filter((s) => s === e.id).length === 1 && /Done/.test(last?.[2] ?? ''), 'done: thanks, and one stamp for the book', last?.join(' | ')); check(reloaded, 'it was loaded again on the way');
  rest(4); if (e.along) { const h = placeOf(e, e.along.home).actor; check(happenings.active.some((a) => a.ev.id.startsWith(`errand/${e.id}`)), 'who came along stays there', name(h.x, h.z)); }
  check(!seen.wall.length && !seen.leap.length && !seen.car.length, 'who goes along: in no wall, under no car, no leap', `walls ${some(seen.wall)}, leaps ${some(seen.leap)}, cars ${some(seen.car)}${e.along ? `; ${seen.met.toFixed(0)} s with something driving within 8 m, ${seen.waited.toFixed(1)} s waited for it` : ''}`);
  err = walkTo(...talkAt(g).map((v, i) => (e.along?.at === 'giver' || e.steps.at(-1).at !== 'giver' ? [player.position.x, player.position.z][i] : v)));
  console.log(`       ${(ctx.clock.seconds - from).toFixed(0)} s in the game, ${((performance.now() - t0) / 1000).toFixed(0)} s here`);
}

// ---- 4 again: whoever goes along, when the player makes it hard ---------------------------------------------------------------------
if (!only.length || only.includes('follower')) {
  console.log(`\nwho goes along, when it is made hard (after ${((performance.now() - began) / 1000).toFixed(0)} s)`);
  live = false; for (let i = 0; i < 3; i++) frame();
  for (const who of ['dog', 'person']) {
    const e = ERRANDS.find((q) => q.along?.who === who); stamps = stamps.filter((s) => s !== e.id); errands.drop(); store.set(KEY, JSON.stringify({ v: 1, now: { id: e.id, step: e.along.from, bits: 0, shaken: 0 }, done: [] })); load(); const F = errands.followers[who];
    put(79.9, -32.6); rest(0.5); Object.assign(seen, { wall: [], leap: [], car: [], far: 0, met: 0, waited: 0 }); was = null; check(F.dist < 2, `${who}: beside him after loading`, `${F.dist.toFixed(2)} m`);
    const p = player.position; let err = walkTo(157, 33, { run: true }); rest(8); check(!err && F.dist < 3, 'he runs over the avenue and up the street', `${err} ${F.dist.toFixed(1)} m, at most ${seen.far.toFixed(0)} m`);
    { // as fast as a bike, along the walks, the camera somewhere else
      const path = way(p.x, p.z, 460, 41); let i = 0; wild = true; visible = () => false; for (let k = 0; k < 6000 && i < path.length; k++) { const [x, z] = path[i], d = Math.hypot(x - p.x, z - p.z), s = Math.min(d, 9 / HZ); if (d < 0.4) { i++; continue; } player.place(p.x + ((x - p.x) / d) * s, places.groundY(p.x, p.z, p.y), p.z + ((z - p.z) / d) * s, 0); tick(); }
      rest(30); check(F.dist < 3, 'he rides 300 m, it comes after him', `${F.dist.toFixed(1)} m, at most ${seen.far.toFixed(0)} m`); visible = () => true; rest(1); wild = false; was = null;
    }
    { // into a house and out of another door, 60 m on (on the walk before the computing building; at 400, 33 lies a bed of src/cds-grounds.js)
      const q = way(p.x, p.z, 400, 27.6), [x, z] = q[q.length - 1]; void x; void z; let indoors = true; const real = ctx.player; ctx.player = new Proxy(player, { get: (t, k) => (k === 'indoors' ? indoors : k === 'setInteract' ? () => {} : t[k]) });
      for (let k = 0; k < 60; k++) tick(); player.place(400, places.groundY(400, 27.6), 27.6, 0); tick(); indoors = false; ctx.player = real; let t = 0; for (; t < 60 && F.dist > 2.5 || t < 1; t += 1 / HZ) tick(); check(F.dist < 3, 'he comes out of another door: it finds the way', `${t.toFixed(0)} s, ${F.dist.toFixed(1)} m`);
    }
    const SIDE = [-17, -18, -19, -20, -21, -22].map((z) => [66, z]).find(([x, z]) => places.roadClear(x, z) > 1 && roomAt(x, z));
    { // to and fro over the avenue in the evening traffic, whatever the light says
      ctx.clock.hours = 17.5; live = true; put(...SIDE); rest(3); /* (not in the lane: the first cars come from nowhere) */ Object.assign(seen, { car: [], met: 0, waited: 0 }); let over = 0;
      const times = who === 'dog' ? 10 : 4; for (let k = 0; k < 3 * times && over <= times / 2 || k < times; k++) { if (!cross(k % 2 ? [66, -15] : [60, 11])) over++; rest(4); } // (now and then a car that waits stands in his way: then back from there)
      check(over > times / 2 && !seen.car.length && F.dist < 6, `${who === 'dog' ? 'ten' : 'four'} times into the avenue and back whatever the light says: never under a car`, `${over} times all the way; ${some(seen.car)}; ${seen.met.toFixed(0)} s with something driving within 8 m, ${seen.waited.toFixed(1)} s waited, ${F.dist.toFixed(1)} m at the end`); live = false; ctx.clock.hours = 13;
    }
    check(!seen.wall.length && !seen.leap.length, 'all that in no wall and without a leap', `walls ${some(seen.wall)}, leaps ${some(seen.leap)}`);
  }
}

// ---- 5 -------------------------------------------------------------------------------------------------------------------------------
if (!only.length || only.includes('rest')) {
  console.log(`\nthe rest (after ${((performance.now() - began) / 1000).toFixed(0)} s)`); live = false; errands.drop(); stamps = []; store.delete(KEY); load();
  const a = ERRANDS[0], g = placeOf(a, 'giver'), b = ERRANDS[2]; toNear(g, 6); walkTo(...talkAt(g)); E(); E(); rest(ERRAND.own + 0.5); const back = E(); check(back?.[1] === a.back && errands.state === null && !stamps.length, 'E at the giver again gives it back', back?.[1]);
  E(); E(); check(errands.state?.id === a.id, 'and it can be taken once more'); toNear(placeOf(b, 'giver'), 6); walkTo(...talkAt(placeOf(b, 'giver'))); const busy = E(); check(errands.state?.id === a.id && /One errand/.test(busy?.[2] ?? ''), 'one errand at a time', busy?.[1]);
  for (const [t, what] of [['{broken', 'broken'], ['{"v":1,"now":{"id":"nobody","step":3}}', 'of an errand that is not there'], ['{"v":1,"now":{"id":"coffee","step":99}}', 'with a step too many'], ['{"v":99,"now":{"id":"coffee"}}', 'of another version'], ['[]', 'of another kind']]) { store.set(KEY, t); let ok = true; try { load(); frame(); ok = errands.state === null || errands.state.step < a.steps.length; } catch (err) { ok = err.message; } check(ok === true, `a note ${what} does no harm`, ok === true ? '' : ok); }
  { const s = createErrands(ctx, { people, storage: { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } } }); s.take('coffee'); check(s.state?.id === 'coffee', 'a forbidden store neither'); }
  { const p = ctx.params; ctx.params = new URLSearchParams('view=street'); store.set(KEY, '{"v":1,"now":{"id":"coffee","step":0}}'); const s = createErrands(ctx, { people, storage }); check(s.state === null && s.events.every((ev) => planOf(ev, 3).things.every((t) => !t.faces || !t.on())), 'a fixed camera shows no sign and no line'); ctx.params = p; }
  for (const id of ['coffee', 'dog', 'first-day']) { // memory
    store.set(KEY, JSON.stringify({ v: 1, now: { id, step: ERRANDS.find((e) => e.id === id).along?.from ?? 0, bits: 0, shaken: 0 }, done: [] })); load(); put(20, -36); let k = 0;
    const go = () => { const c = 20 + 25 * Math.sin(k++ / 200), pp = player.position; player.place(c, 0, -36 + 0.15 * (c - 20), pp.yaw); frame(); }; for (let i = 0; i < 3000; i++) go();
    // what src/errands/ itself puts on the heap (V8 boxes a number now and then; whether it does so in the collision code is not this test's business)
    const probe = new Session(); probe.connect(); probe.post('HeapProfiler.startSampling', { samplingInterval: 1024, includeObjectsCollectedByMinorGC: true, includeObjectsCollectedByMajorGC: true });
    for (let i = 0; i < 6000; i++) go();
    let own = 0; probe.post('HeapProfiler.stopSampling', (e, r) => { const add = (n) => { if (n.callFrame.url.includes('/src/errands/')) own += n.selfSize; n.children.forEach(add); }; if (!e) add(r.profile.head); else own = NaN; }); probe.disconnect();
    check(own / 6000 < 4500, `${id} under way: next to no memory from picture to picture`, `${(own / 6000).toFixed(0)} bytes, numbers that V8 puts on the heap`);
  }
}
void createFollower;
console.log(bad ? `\nerrands: ${bad} FAILED` : '\nerrands: all good'); process.exit(bad ? 1 : 0);

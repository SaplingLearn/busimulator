#!/usr/bin/env node
// Hits (src/impact.js, src/loose.js, docs/driving.md "Hits"), and that nobody gets through anything:  node --expose-gc tools/test_impact.mjs [-v] [--only=walls,parked,light,traffic,fast,foot,drives]
//   1. made-up bodies: momentum is kept, energy never grows, car against bus, off the middle it turns the right way, a row at rest stays, twice the same
//   2. the driven car in the real world: a wall at five angles, parked cars of every weight, a row of them, the same drive twice, home again
//      bins and what else is light: they fly, roll, lie, and stand in their place again when nobody looks
//   3. the traffic: into it from all sides, and it into him; hazard lights, then on; nobody vanishes, nobody stands for good
//   4. at 70 mph, in the flying car, on foot, by bike, flying: pictures of 1/60, 1/20 and 1/5 s, at walls, railings, posts and cars; between two cars
//   5. a hundred drives anywhere at 5 to 60 pictures a second; where the cars stand that were pushed; memory
import { Session } from 'node:inspector';
import { IMPACT, WEIGHT, bounce, contact, createBodies, inertia, meet, meetRound, stepsFor } from '../src/impact.js';
import { KIND, createObstacles } from '../src/obstacles.js';
import { createTumbler } from '../src/tumble.js';

let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); return ok; }, verbose = process.argv.includes('-v'), say = (...a) => { if (verbose) console.log('      ', ...a); };
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(','), part = (n, words) => { if (only && !only.includes(n)) return false; console.log(words); return true; };
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, f = (v) => v.toFixed(2), wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

// ---- 1: made-up bodies ---------------------------------------------------------------------------------------------------------
console.log('bodies');
{
  const M = contact(), N = contact(); let wrong = 0, grew = 0, lost = 0, apart = 0, off = 0, hits = 0;
  for (let n = 0; n < 40000; n++) {
    const a = [rnd() * 6 - 3, rnd() * 6 - 3, rnd() * 6.28, 1 + rnd() * 3, 0.5 + rnd()], b = [0, 0, rnd() * 6.28, 1 + rnd() * 3, 0.5 + rnd()], d = meet(...a, ...b, M); if (!d) continue; hits++;
    const B = createBodies(2); for (const q of [a, b]) { const i = B.put(...q, 1000 + rnd() * 9000); B.vx[i] = rnd() * 20 - 10; B.vz[i] = rnd() * 20 - 10; B.w[i] = rnd() * 4 - 2; }
    if (meet(a[0] + M.nx * (d + 1e-6), a[1] + M.nz * (d + 1e-6), a[2], a[3], a[4], ...b, N) > 1e-5) apart++;
    const inside = (x, z, [X, Z, h, hl, hw]) => Math.max(Math.abs((x - X) * Math.sin(h) + (z - Z) * Math.cos(h)) - hl, Math.abs((x - X) * Math.cos(h) - (z - Z) * Math.sin(h)) - hw); if (d < 0.15) off = Math.max(off, inside(M.px, M.pz, a), inside(M.px, M.pz, b));
    const sum = () => { const o = [0, 0, 0, B.energy(0) + B.energy(1)]; for (const i of [0, 1]) { const m = 1 / B.im[i]; o[0] += m * B.vx[i]; o[1] += m * B.vz[i]; o[2] += B.w[i] / B.ii[i] + m * (B.z[i] * B.vx[i] - B.x[i] * B.vz[i]); } return o; }, before = sum();
    const met = B.hit(0, 1, M), after = sum(); if (after[3] > before[3] * (1 + 1e-9)) grew++; for (let k = 0; k < 3; k++) if (Math.abs(after[k] - before[k]) > 1e-3) lost++; if (met > 1 && !(after[3] < before[3])) wrong++;
  }
  check(hits > 15000 && !lost, 'momentum is kept, along and round', `${hits} hits, ${lost} wrong`); check(!grew && !wrong, 'energy never grows'); check(!apart && off < 0.03, 'the way out parts them, and they touch where they touch', `${(off * 1000).toFixed(0)} mm off`);
  const meets = (kg, v) => { const B = createBodies(2); B.put(0, 4.7, 0, 2.35, 0.9, WEIGHT.sedan); B.put(0, 0, 0, 2.35, 0.9, kg); B.vz[0] = -v; B.blow(0, 1, 0, 2.35, 0, 1); return [-B.vz[0], -B.vz[1]]; };
  const car = meets(WEIGHT.sedan, 12), bus = meets(WEIGHT.bus, 12); check(Math.abs((12 - bus[0]) / bus[1] - WEIGHT.bus / WEIGHT.sedan) < 1e-6 && bus[0] < 0.5 && bus[1] < 1.5 && car[1] > 6 && car[0] > 4, 'car against car shares it, before a bus it stands and the bus hardly moves', `${f(car[0])} and ${f(car[1])} m/s; ${f(bus[0])} and ${f(bus[1])}`);
  check([1, 4, 12, 30].every((v, i, a) => !i || bounce(v) < bounce(a[i - 1]) || v < 3) && bounce(30) < 0.07 && bounce(2) > 0.2 && bounce(0.4) === 0, 'the harder, the less comes back');
  { const B = createBodies(2), hit = (dx) => { B.put(dx, 4.69, 0, 2.35, 0.9, 1500, undefined, undefined, 0); B.put(0, 0, 0, 2.35, 0.9, 1500, undefined, undefined, 1); B.vz[0] = -10; const d = meet(B.x[0], B.z[0], 0, 2.35, 0.9, 0, 0, 0, 2.35, 0.9, M); B.hit(0, 1, M); return d > 0 ? [B.w[0], B.w[1]] : null; }, r = hit(1), l = hit(-1), m = hit(0);
    check(r[0] > 0.3 && r[1] > 0.3 && l[0] < -0.3 && l[1] < -0.3 && Math.abs(m[0]) < 0.25, 'hit on the right of its tail it turns to the left, and the other way round', `${f(r[1])}, ${f(l[1])} rad/s`); }
  { const B = createBodies(8); for (let i = 0; i < 6; i++) B.put(0, i * 4.7, 0, 2.35, 0.9, 1500); let moved = false; for (let t = 0; t < 1200; t++) for (let i = 0; i < 6; i++) if (B.hold(i, IMPACT.step)) moved = true; check(!moved && B.x.every((v) => v === 0), 'a row at rest stays at rest');
    B.vz[0] = 8; B.w[0] = 2; let t = 0, e = B.energy(0), up = false; while (B.hold(0, IMPACT.step) && t < 9) { t += IMPACT.step; const q = B.energy(0); if (q > e) up = true; e = q; } check(t > 1 && t < 4 && !up, 'locked tyres bring it to rest', `from 8 m/s in ${f(t)} s`); }
  check(stepsFor(1 / 5, 31) >= 24 && stepsFor(1 / 60, 0) === 2 && inertia(2.35, 0.9) > 1.5, 'the steps are small, however long the picture');
  check(meetRound(0, 0, 0, 2.35, 0.9, 1, 0, 0.3, M) > 0.19 && M.nx < -0.99 && meetRound(0, 0, 0, 2.35, 0.9, 1.3, 0, 0.3, M) === 0, 'a post is round');

  { // one light thing: flies, lies still, gains nothing, stays before a wall
    const world = { out: { nx: 0, nz: 0, d: 0 }, ground: () => 0, wall: (x, z, r, lo, hi, o) => { if (x + r <= 6) return false; o.nx = -1; o.nz = 0; o.d = x + r - 6; return true; } }, T = createTumbler(2, world); let long = 0, grew = 0, over = -9, float = 0, same = true; const ends = [];
    for (const q of [0, 1]) for (const [hx, hy, hz, kg] of [[0.29, 0.55, 0.29, 38], [0.29, 0.54, 0.36, 24], [0.52, 0.5, 0.17, 20], [0.3, 0.46, 0.3, 45], [0.45, 0.35, 0.13, 6]]) for (const v of [1, 3, 8, 16]) {
      T.put(0, 0, 0, 0, 0.3, hx, hy, hz, kg); T.shove(0, -hx, 0.45, 0.1, v * kg, v * kg * 0.16, 0); let t = 0, e = T.energy(0); const e0 = e; while (T.step(0, 1 / 120) && t < 20) { t += 1 / 120; const n = T.energy(0); grew = Math.max(grew, (n - e) / e0); e = n; over = Math.max(over, T.x[0]); }
      long = Math.max(long, t); float = Math.max(float, Math.abs(T.y[0] - T.low(0))); if (q) { if (T.x[0] !== ends.shift() || T.y[0] !== ends.shift()) same = false; } else ends.push(T.x[0], T.y[0]); }
    check(long < 6 && float < 0.02 && grew < 0.01 && over < 6 && same, 'a bin flies, rolls and lies, on the ground and before the wall, twice the same', `at rest after ${f(long)} s at most`);
  }

  // through a car in one picture: 14 m/s on a bike at ten pictures a second, from every side
  const ob = createObstacles(), out = { x: 0, z: 0, hit: -1 }; let through = 0, old = 0, n = 0;
  for (let a = 0; a < 6.28; a += 0.05) for (let o = -1.5; o <= 1.5; o += 0.25) {
    ob.addBox(0, 0, 0.4, 2.35, 0.9, 0, 0, KIND.car, 0); ob.swap(); const s = Math.sin(a), c = Math.cos(a); let x = s * 4.2 + c * o, z = c * 4.2 - s * o, X = x, Z = z; const side = (x1, z1) => Math.sign(x1 * s + z1 * c); n++;
    const inside = (x1, z1) => Math.abs(x1 * Math.sin(0.4) + z1 * Math.cos(0.4)) < 2.34 && Math.abs(x1 * Math.cos(0.4) - z1 * Math.sin(0.4)) < 0.89;
    for (let k = 0; k < 3; k++) { ob.sweep(x, z, x - s * 1.4, z - c * 1.4, 0.35, out, -1, 0); for (let q = 0; q <= 8; q++) if (inside(x + (out.x - x) * q / 8, z + (out.z - z) * q / 8) && side(x, z) > 0 && side(out.x, out.z) < 0) { through++; break; } x = out.x; z = out.z; ob.pushOut(X - s * 1.4, Z - c * 1.4, 0.35, out, -1, 0); if (Math.abs(o) < 0.3 && side(X, Z) > 0 && side(out.x, out.z) < 0) old++; X = out.x; Z = out.z; }
    ob.swap();
  }
  check(through === 0 && old > 10, 'nobody is on the other side of a car after one long picture', `${n} ways, ${through} through; looked at only once a picture: ${old}`);
}
if (process.argv.includes('--bodies')) process.exit(bad ? 1 : 0);

// ---- the world -------------------------------------------------------------------------------------------------------------------
const { loadWorld } = await import('./robot/world.mjs'), { createDriving } = await import('../src/driving.js'), { footing } = await import('../src/land.js'), { listen } = await import('../src/sound-cue.js'), { weightOf } = await import('../src/loose.js'), { REASON } = await import('../src/traffic-sim.js'), { BODIES } = await import('../src/vehicles.js');
const t0 = performance.now(), w = await loadWorld({ bodies: true }), { ctx, player, traffic, people, net } = w, ob = ctx.obstacles, col = w.collision, sim = traffic.sim, P = player.position; let seen = () => true;
ctx.culling = { sphereVisible: (...a) => seen(...a), manage() {}, tunables: { bands: {} } }; const falls = ctx.falls; ctx.falls = null;
const drv = createDriving(ctx, { traffic, people }), { car, loose } = drv, { mine, park } = traffic.driven, B = loose.B, cues = []; listen((...a) => cues.push(a)); const at = {}, M = contact();
console.log(`the world took ${((performance.now() - t0) / 1000).toFixed(0)} s`);
const grid = new Map(); for (let k = 0; k < park.n; k++) { const q = `${Math.floor(park.x[k] / 60)},${Math.floor(park.z[k] / 60)}`; if (!grid.has(q)) grid.set(q, []); grid.get(q).push(k); }
let HZ = 60, LIVE = false; const push = { x: 0, z: 0, hit: -1 }, extra = [], strays = new Set();
/** The parked cars round him, when the traffic stands still: src/life-core.js would list them. */
function fill() { const cx = Math.floor(P.x / 60), cz = Math.floor(P.z / 60), put = (k) => { if (Math.abs(park.x[k] - P.x) < 60 && Math.abs(park.z[k] - P.z) < 60) ob.addBox(park.x[k], park.z[k], park.h[k], park.hl[k], park.hw[k], 0, 0, KIND.car, w.groundY(park.x[k], park.z[k]), 0, k + 1); };
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const k of grid.get(`${cx + a},${cz + b}`) ?? []) if (!strays.has(k)) put(k); for (const k of strays) put(k); for (const c of extra) { const v = c.v ?? 0, vx = -Math.sin(c.h) * v, vz = -Math.cos(c.h) * v; c.x += vx / HZ; c.z += vz / HZ; ob.addBox(c.x, c.z, c.h, c.hl, c.hw, vx, vz, c.kind ?? KIND.car, w.groundY(c.x, c.z)); } }
function frame(dt = 1 / HZ) { // in the order of src/main.js
  dt = Math.min(0.1, dt); ctx.clock.seconds += dt; player.update(dt);
  if (!player.car) { ob.sweep(player.cameFrom.x, player.cameFrom.z, P.x, P.z, 0.35, push, KIND.player, P.y, player.flying); if (push.hit >= 0) player.displace(push.x - P.x, push.z - P.z, dt, Math.hypot(ob.vx[push.hit], ob.vz[push.hit]), ob.kind[push.hit] >= KIND.car); }
  ctx.focus.copy(P); ctx.camera.updateMatrixWorld(); drv.frame(dt); ob.swap(); if (player.car) player.car.body(ob); else ob.addCircle(P.x, P.z, 0.35, 0, 0, KIND.player, P.y);
  ctx.light.update(dt); if (LIVE) { ctx.signals.update(ctx.clock.seconds); traffic.update(dt, ctx); people.update(dt, ctx); } else { traffic.driven.over?.(sim); for (let k = 0; k < park.n; k++) if (loose.knocked[k]) strays.add(k); fill(); }
}
const run = (s, keys = [], each = null) => { keys.forEach(w.press); let n = 0; for (; n < s * HZ; n++) { frame(); if (each?.(n) === true) break; } keys.forEach(w.release); return n / HZ; };
const sit = (k) => { const s = Math.sin(park.h[k]), c = Math.cos(park.h[k]); player.teleport(park.x[k] + c * (park.hw[k] + 0.5), park.z[k] - s * (park.hw[k] + 0.5), 0); for (let i = 0; i < 4; i++) frame(); w.press('KeyF'); w.release('KeyF'); run(20, [], () => car.on && !car.stage); return car.on; };
/** The car he sits in, put there, at v m/s. */
const put = (x, z, h, v = 0) => { mine.x = x; mine.z = z; mine.h = h; mine.y = w.groundY(x, z); P.set(x, mine.y, z); if (!LIVE) for (let i = 0; i < 2; i++) { ob.swap(); fill(); } mine.v = v; };
const deep = () => { const g = footing(mine.x, mine.y, mine.z); return col.boxDepth(mine.x, mine.z, mine.h, mine.hl, mine.hw, g + 0.2, g + 1.5); };
const clear = (x, z, h, but = -1) => { const g = footing(x, 0, z); if (col.boxDepth(x, z, h, mine.hl, mine.hw, g + 0.2, g + 1.5) > 0 || w.edge.distance(x, z) < 8 || Math.abs(w.groundY(x, z) - w.groundY(x + 1, z + 1)) > 0.1) return false; const on = (i) => i !== but && Math.abs(park.x[i] - x) < 9 && Math.abs(park.z[i] - z) < 9 && meet(x, z, h, mine.hl, mine.hw, park.x[i], park.z[i], park.h[i], park.hl[i], park.hw[i], M) > 0; for (let a = Math.floor((x - 9) / 60); a <= (x + 9) / 60; a++) for (let b = Math.floor((z - 9) / 60); b <= (z + 9) / 60; b++) if (grid.get(`${a},${b}`)?.some(on)) return false; for (const i of strays) if (on(i)) return false; return true; };
const back = (k, x, z, h) => { park.x[k] = x; park.z[k] = z; park.h[k] = h; loose.home(k); }, sedans = [...Array(park.n).keys()].filter((i) => park.type[i] === 0 && !traffic.driven.fixed(i));
check(sedans.sort((a, b) => Math.hypot(park.x[a] + 640, park.z[a] + 70) - Math.hypot(park.x[b] + 640, park.z[b] + 70)).slice(0, 20).some(sit), 'he sits in a car', `${weightOf(park.body[mine.k])} kg`); const own = mine.k;

// ---- 2: walls and parked cars ----------------------------------------------------------------------------------------------------
if (part('walls', 'walls')) {
  const walls = []; for (const s of w.base.solids) { if (s.extra || s.open || s.top < 3 || s.base > 0.2) continue; for (const r of s.rings) for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, ex = r[j] - r[i], ez = r[j + 1] - r[i + 1], L = Math.hypot(ex, ez); if (L > 24) for (const q of [1, -1]) walls.push([(r[i] + r[j]) / 2, (r[i + 1] + r[j + 1]) / 2, (-ez / L) * q, (ex / L) * q]); } }
  const roomy = ([x, z, nx, nz]) => { for (let d = 3.2; d < 14; d += 1.2) for (let e = -12; e <= 12; e += 3) if (!clear(x + nx * d - nz * e, z + nz * d + nx * e, Math.atan2(nx, nz))) return false; return true; }, good = walls.filter((_, i) => i % 3 === 0).filter(roomy).slice(0, 4); check(good.length > 2, 'walls with room before them', `${good.length}`);
  let in_ = 0, bounced = 0, head = 0, turned = 0, wrong = 0, flat = 0, slid = 0, stuck = 0, runs = 0;
  for (const [x, z, nx, nz] of good) for (const deg of [0, 25, 50, 65, 80]) for (const v of [5, 14, 26]) for (const sd of [1, -1]) {
    const a = Math.atan2(nx, nz) + deg * sd * Math.PI / 180, D = (mine.hl * Math.cos(deg * Math.PI / 180) + mine.hw * Math.sin(deg * Math.PI / 180) + 0.6) / Math.max(0.17, Math.cos(deg * Math.PI / 180)); HZ = [60, 20, 10][runs++ % 3]; put(x + Math.sin(a) * D, z + Math.cos(a) * D, a, v); if (deep() > 0) { continue; }
    let least = v; run(1.5, [], () => { in_ = Math.max(in_, deep()); least = Math.min(least, mine.v); }); const h = wrap(mine.h - a) * sd;
    if (!deg) { head++; if (least < -0.4 && least > -3) bounced++; } else if (deg > 40) { flat++; if (h > 0.02) turned++; if (h < -0.35) wrong++; if (deg > 60 && Math.hypot(mine.x - x - Math.sin(a) * D, mine.z - z - Math.cos(a) * D) > D + 1) slid++; }
    const x1 = mine.x, z1 = mine.z; run(2.5, ['KeyS']); if (Math.hypot(mine.x - x1, mine.z - z1) < 0.8) { stuck++; say('reverse does nothing', f(mine.x), f(mine.z), deg, v, drv.stoppedBy); }
  }
  check(in_ < 0.03, 'never in one', `${(in_ * 1000).toFixed(0)} mm`); check(bounced === head && head > 8, 'straight on it comes back a little', `${bounced} of ${head}`); check(turned > flat * 0.6 && !wrong, 'aslant the nose turns along the wall', `${turned} of ${flat}`); check(slid > 8, 'flat it scrapes along', `${slid}`); check(!stuck, 'reverse gets it away again');
}
HZ = 60;
/** Free ground to come from: [x, z, h], `far` m before car i, his way a against its heading, off m to the right of its middle. */
const way = (i, rel, off, far = 8) => { const h = park.h[i] + rel, c = Math.cos(h), s = Math.sin(h), x = park.x[i] + c * off, z = park.z[i] - s * off, L = (Math.abs(Math.cos(rel)) * park.hl[i] + Math.abs(Math.sin(rel)) * park.hw[i]) + mine.hl; for (let d = L + 0.3; d < L + far + 1; d += 1.2) if (!clear(x + s * d, z + c * d, h)) return null; return [x + s * (L + far), z + c * (L + far), h]; };
const beyond = (i, rel, far) => { const h = park.h[i] + rel; for (let d = 2; d < far; d += 1.5) if (!clear(park.x[i] - Math.sin(h) * d, park.z[i] - Math.cos(h) * d, park.h[i], i)) return false; return true; }; // (nothing behind it)
const shove = (i, rel, off, v) => { const s = way(i, rel, off); if (!s) return null; const x = park.x[i], z = park.z[i], h = park.h[i]; put(...s, v); let wall = 0, both = 0, v1 = null, most = 0; const t = run(7, [], (n) => { wall = Math.max(wall, deep()); both = Math.max(both, meet(mine.x, mine.z, mine.h, mine.hl, mine.hw, park.x[i], park.z[i], park.h[i], park.hl[i], park.hw[i], M)); if (loose.n && v1 === null) v1 = mine.v; most = Math.max(most, loose.n); return n > 30 && !loose.n && Math.abs(mine.v) < 0.01; }); const r = { went: Math.hypot(park.x[i] - x, park.z[i] - z), turned: wrap(park.h[i] - h), wall, both, v1, t, most, rest: !loose.n, x: park.x[i], z: park.z[i], h: park.h[i] }; back(i, x, z, h); run(0.1); return r; };
if (part('parked', 'parked cars')) {
  const all = [...Array(park.n).keys()].filter((i) => i !== own && !traffic.driven.fixed(i) && w.edge.distance(park.x[i], park.z[i]) > 25), heavy = [], light = []; let n = 0, wall = 0, both = 0, late = 0, wrong = 0, off = 0;
  for (const i of all) { const kg = weightOf(park.body[i]), to = kg > 5000 ? heavy : light; if (to.length >= (kg > 5000 ? 3 : 8) || !way(i, 0, 0) || !beyond(i, 0, 9)) continue; const slow = shove(i, 0, 0, 8), fast = shove(i, 0, 0, 16); if (!slow || !fast) continue; to.push([kg, slow.went, fast.went]); for (const r of [slow, fast]) { n++; wall = Math.max(wall, r.wall); both = Math.max(both, r.both); if (!r.rest) late++; }
    for (const sd of [0.8, -0.8]) { const r = shove(i, 0, sd, 10); if (!r || kg > 5000) continue; off++; if (r.turned * sd < 0.02) wrong++; } }
  say(JSON.stringify(light.map((r) => r.map((v) => +v.toFixed(2)))), JSON.stringify(heavy.map((r) => r.map((v) => +v.toFixed(2)))));
  check(light.length > 4 && light.every(([, a, b]) => a > 0.3 && b > 1.5 && b > a), 'it is shoved ahead, farther the faster he comes', `${light.length} cars, ${f(Math.min(...light.map((r) => r[2])))} to ${f(Math.max(...light.map((r) => r[2])))} m at 16 m/s`);
  check(!heavy.length || heavy.every(([, , b]) => b < 1.3), 'a truck or a bus hardly moves', heavy.map((r) => `${r[0]} kg ${f(r[2])} m`).join(', ') || 'none with room round it'); check(off > 6 && wrong <= off * 0.2, 'off its middle it turns, the right way', `${off - wrong} of ${off}`);
  check(!late && wall < 0.03 && both < 0.03, 'it comes to rest, and stands in nothing', `${n} hits`);
  // a row: the second and third of it move, though he never touches them
  let rows = 0, passed = 0; for (const i of all) { if (rows > 5) break; const s = Math.sin(park.h[i]), c = Math.cos(park.h[i]), next = all.find((j) => j !== i && Math.hypot(park.x[j] - park.x[i] + s * (park.hl[i] + park.hl[j] + 0.7), park.z[j] - park.z[i] + c * (park.hl[i] + park.hl[j] + 0.7)) < 0.9 && Math.abs(wrap(park.h[j] - park.h[i])) < 0.2); if (next === undefined || !way(i, 0, 0)) continue; const x = park.x[next], z = park.z[next], h = park.h[next], r = shove(i, 0, 0, 17); if (!r) continue; rows++; if (Math.hypot(park.x[next] - x, park.z[next] - z) > 0.2 && r.most > 1) passed++; back(next, x, z, h); }
  check(rows > 2 && passed >= rows - 1, 'one pushes the next in the row', `${passed} of ${rows} rows`);
  const i = all.find((k) => weightOf(park.body[k]) < 2000 && way(k, 0.5, 0.4)), a = shove(i, 0.5, 0.4, 19), b = shove(i, 0.5, 0.4, 19); check(a && a.x === b.x && a.z === b.z && a.h === b.h && a.went > 1, 'the same drive twice, the same end', `${f(a?.went ?? 0)} m`);
  // a bus that does not stop wins: it shoves him along, and is never in him
  { let n = 0, most = 0, went = 0, kept = 0; for (const q of all) { if (n >= 9) break; const s = way(q, 0, 0, 24); if (!s) continue; let roomy = true; for (let d = 2; d < 22 && roomy; d += 2) for (const e of [-2.6, 2.6]) if (!clear(s[0] - Math.sin(s[2]) * d + Math.cos(s[2]) * e, s[1] - Math.cos(s[2]) * d - Math.sin(s[2]) * e, s[2])) roomy = false; if (!roomy) continue; const v = [3, 6, 11][n % 3]; HZ = [60, 20, 10][Math.floor(n / 3)]; n++; const [x, z, h] = s, hl = 6, fx = -Math.sin(h), fz = -Math.cos(h); put(x + fx * 9, z + fz * 9, h + [0, 0.5, -0.3][n % 3], 0); const x0 = mine.x, z0 = mine.z;
      extra.push({ x: x - fx * (hl + 1), z: z - fz * (hl + 1), h, hl, hw: 1.3, kind: KIND.bus, v }); const b = extra[0]; let worst = 0, at = 0; run(9 / v + 0.5, [], (q) => { const d = meet(mine.x, mine.z, mine.h, mine.hl, mine.hw, b.x, b.z, b.h, b.hl, b.hw, M); if (d > worst) { worst = d; at = q; } return false; }); most = Math.max(most, worst); say('bus', v, 'm/s, 1/' + HZ, f(worst), 'm at picture', at, 'his', f(mine.v), f(drv.slip), loose.n, drv.stoppedBy, f(Math.hypot(mine.x - x0, mine.z - z0))); if (Math.hypot(mine.x - x0, mine.z - z0) > 1) went++; if (deep() < 0.03) kept++; extra.length = 0; run(0.1); }
    HZ = 60; check(n > 5 && went === n && kept === n && most < 0.6, 'a bus that drives on shoves him along', `${went} of ${n}, ${f(most)} m in him at most`); }
  // leaning on it with the engine: aside it goes, slowly
  { const k = all.find((q) => weightOf(park.body[q]) < 2000 && way(q, 0, 0) && beyond(q, 0, 7)), s = way(k, 0, 0), x = park.x[k], z = park.z[k], h = park.h[k]; put(...s); mine.x = park.x[k] + Math.sin(h) * (park.hl[k] + mine.hl + 0.05); mine.z = park.z[k] + Math.cos(h) * (park.hl[k] + mine.hl + 0.05); run(5, ['KeyW']); const d = Math.hypot(park.x[k] - x, park.z[k] - z); check(d > 1, 'from standing he can push one aside', `${f(d)} m in 5 s`); run(3); back(k, x, z, h); }
  // it is home again when nobody looks; the simulation has heard of it
  { const k = all.find((q) => weightOf(park.body[q]) < 2000 && way(q, 0, 0) && beyond(q, 0, 7) && Math.hypot(park.x[q] - 0, park.z[q]) < 900), x = park.x[k], z = park.z[k], s = way(k, 0, 0); put(...s, 15); run(5); const d = Math.hypot(park.x[k] - x, park.z[k] - z), told = park.left?.includes(k); put(x > 0 ? x - 500 : x + 500, -40, 0); seen = () => false; drv.tidy(); seen = () => true; check(d > 1 && told && Math.hypot(park.x[k] - x, park.z[k] - z) < 0.01, 'far away and unseen it is back in its bay', `it was ${f(d)} m off`); }
}

if (part('light', 'light things')) {
  const L = ctx.light, T = L.T, kinds = {}; let n = 0, slowed = 0, flew = 0, wall = 0, late = 0, shut = 0, air = 0; const went = [];
  const all = w.items.filter((i) => L.is(i.t) && !(i.t === 'streetbox' && i.v) && !(i.t === 'alleybin' && i.v < 2)), at = (it) => L.at.findIndex((a) => a?.it === it);
  for (const it of all) {
    if (n >= 40) break; if ((kinds[it.t] ?? 0) >= 14) continue; let from = null; for (let a = 0; a < 6.28 && !from; a += 0.4) { let ok = true; for (let d = 3.4; d < 9 && ok; d += 1.1) ok = clear(it.x + Math.sin(a) * d, it.z + Math.cos(a) * d, a); if (ok) from = a; } if (from === null) continue;
    for (let i = 0; i < L.at.length; i++) if (L.at[i]) L.home(i); const v = [3, 9, 16, 26][n % 4]; HZ = [60, 20, 10][n % 3]; put(it.x + Math.sin(from) * 7.5, it.z + Math.cos(from) * 7.5, from, v); let v0 = v, v1 = null, top = 0, k = -1;
    run(3.5, ['KeyW'], () => { if (k < 0) { k = at(it); if (k < 0) v0 = mine.v; else v1 = mine.v; } else top = Math.max(top, T.y[k] - T.low(k) - w.groundY(T.x[k], T.z[k])); wall = Math.max(wall, deep()); }); if (k < 0) { say(it.t, it.v, f(it.x), f(it.z), 'was not hit', drv.stoppedBy); continue; } n++; kinds[it.t] = (kinds[it.t] ?? 0) + 1; if (v1 < v0 * 0.9 - 0.4 && drv.stoppedBy === it.t && it.t !== 'alleybin') { // (not a lamp behind it, nor the skip beside the cart)
      slowed++; say('slowed', it.t, f(v0), f(v1), drv.stoppedBy); }
    w.releaseAll(); mine.v = 0; put(it.x + Math.sin(from) * 40, it.z + Math.cos(from) * 40, from); const t = run(9, [], () => !T.awake[k]); if (t > 8.9) { late++; say('late', it.t, f(T.x[k]), f(T.z[k]), T.vy[k]); } const d = Math.hypot(T.x[k] - it.x, T.z[k] - it.z); went.push(d); if (d > 1) flew++; if (top > 0.15) air++;
    const y = T.y[k], g = footing(T.x[k], y, T.z[k]); if (!col.isFree(T.x[k], T.z[k], 0.1, g - 0.1, g + 0.1)) { shut++; say('in something', it.t, f(T.x[k]), f(T.z[k])); } if (Math.abs(y - T.low(k) - w.groundY(T.x[k], T.z[k])) > 0.06) { shut++; say('not on the ground', it.t, f(y - T.low(k) - w.groundY(T.x[k], T.z[k]))); }
  }
  check(n > 25, 'bins, carts, boxes, scooters', JSON.stringify(kinds)); check(slowed === 0, 'they hardly slow a car down'); check(flew > n * 0.8 && air > n * 0.25, 'they fly and roll', `${f(went.reduce((a, b) => a + b, 0) / n)} m on average, ${f(Math.max(...went))} at most`); check(!late && !shut && wall < 0.03, 'they come to rest, on the ground, in nothing');
  const k = L.at.findIndex((a) => a), a = L.at[k], tops = a.walls.length, g = w.groundY(a.x, a.z), q = footing(a.x, g, a.z); check(tops === 4 && col.isFree(a.x, a.z, 0.3, q + 0.1, q + 0.8) && L.mesh.visible, 'where it stood there is nothing now'); put(a.x + 100, a.z, 0); ctx.focus.copy(P); seen = () => true; for (let i = 0; i < 90; i++) L.update(1 / 60); const stays = L.n; seen = () => false; put(a.x + 100, a.z, 0); ctx.focus.copy(P); for (let i = 0; i < 90; i++) L.update(1 / 60); seen = () => true;
  check(stays > 0 && L.n === 0 && !L.mesh.visible && a.walls.every((s) => s.top > s.base) && !col.isFree(a.x, a.z, 0.3, q + 0.1, q + 0.8), 'far away and unseen it stands in its place again', `${stays} lay about`);
  const some = all.filter((i) => Math.hypot(i.x - P.x, i.z - P.z) < 300).slice(0, 12).map((i) => L.take(i)); check(some.filter((i) => i >= 0).length === 8, 'eight at once at most', `${some.length} asked`); for (let i = 0; i < 8; i++) L.home(i);
}

// ---- 3: the traffic ------------------------------------------------------------------------------------------------------------------
HZ = 30; LIVE = true;
if (part('traffic', 'traffic')) {
  put(-640, -40, 0); run(3);
  const pick = () => { for (let q = 0; q < sim.count; q++) { const i = sim.act[q], l = net.lanes[sim.lane[i]]; if (sim.type[i] >= 6 || sim.speed[i] < 5 || sim.held[i] || l.kind !== 'lane' || l.layer !== 0 || sim.s[i] > l.length - 40 || sim.s[i] < 15 || w.edge.distance(sim.x[i], sim.z[i]) < 40 || Math.hypot(sim.x[i] - mine.x, sim.z[i] - mine.z) > 70) continue; return i; } return -1; };
  const ways = [['he stands right before it', (x, z, h, L) => [x - Math.sin(h) * (L + 5), z - Math.cos(h) * (L + 5), h, 0]], ['into its side', (x, z, h, L, v) => { const a = h + Math.PI / 2, d = 10.4; return [x - Math.sin(h) * v * 0.6 + Math.sin(a) * d, z - Math.cos(h) * v * 0.6 + Math.cos(a) * d, a, 12]; }], ['head on', (x, z, h) => [x - Math.sin(h) * 16, z - Math.cos(h) * 16, h + Math.PI, 10]], ['into its tail', (x, z, h) => [x + Math.sin(h) * 9, z + Math.cos(h) * 9, h, 20]]];
  let hits = 0, goes = 0, late = 0, lost = 0, over = 0, leap = 0, hazard = 0, tries = 0; const kinds = new Set();
  for (let round = 0; round < 16 && hits < 12; round++) {
    let i = -1; for (let q = 0; q < 300 && i < 0; q++) { i = pick(); if (i < 0) frame(); } if (i < 0) { put(-640 + round * 60, -40, 0); run(2); continue; }
    const id = sim.serial[i], [name, where] = ways[round % 4], [x, z, h, v] = where(sim.x[i], sim.z[i], sim.heading[i], sim.len[i] / 2, sim.speed[i]); tries++; put(x, z, h, v); let hit = -1, free = -1, px = sim.x[i], pz = sim.z[i], left = false, gone = false; const is = () => { for (let q = 0; q < sim.count; q++) if (sim.act[q] === i) return sim.serial[i] === id; return false; };
    run(75, [], (n) => {
      if (!is()) { gone = true; return true; } const was = over; over = Math.max(over, n > 3 ? meet(mine.x, mine.z, mine.h, mine.hl, mine.hw, sim.x[i], sim.z[i], sim.heading[i], sim.len[i] / 2, sim.wid[i] / 2, M) : 0); if (over > was + 0.02) say('over', name, n, f(over), 'he', f(mine.v), f(drv.slip), 'it', f(sim.speed[i]), loose.rides(i), 'hit', hit, 'free', free); if (n) leap = Math.max(leap, Math.hypot(sim.x[i] - px, sim.z[i] - pz) * HZ); px = sim.x[i]; pz = sim.z[i];
      if (hit < 0 && loose.rides(i)) { hit = n / HZ; } if (hit >= 0 && free < 0 && sim.reason[i] === REASON.struck && sim.brake[i] === 2) hazard++; if (hit >= 0 && !left && n / HZ > hit + 5) { put(mine.x + 34, mine.z + 40, 0); left = true; }
      if (hit >= 0 && free < 0 && !loose.rides(i)) free = n / HZ; return (hit < 0 && n > 5 * HZ) || (free >= 0 && left && n / HZ > free + 4);
    });
    if (hit < 0) { put(mine.x + 34, mine.z + 40, 0); run(1); continue; } hits++; kinds.add(name); if (gone && free < 0) lost++; if (free < 0) late++; else goes++; say(name, 'slot', i, 'hit', f(hit), 'goes on', f(free), gone ? 'GONE' : ''); run(1);
  }
  check(hits > 5 && kinds.size > 2, 'he and the traffic run into each other', `${hits} hits of ${tries}: ${[...kinds].join(', ')}`); check(over < 0.3, 'nobody drives through him', `${f(over)} m at most`); check(hazard > hits * 30, 'who was hit stands with the hazard lights on'); check(!lost && goes === hits && !late, 'and then goes on', `${goes} of ${hits}, ${lost} vanished in sight`); check(leap < 26, 'no leap', `${f(leap)} m/s at most`);
  run(30); check(sim.holds === 0 && loose.n === 0, 'nobody is held for good');
  // the worst: turned round, far beside its lane, between cars; and he stays before it and looks. Or he looks elsewhere
  const TIMES = Number(process.env.TIMES) || 8; for (const looks of [true, false]) {
    let n = 0, worst = 0, longest = 0, leapt = 0, through = 0, road = 0; const hist = []; for (let q = 0; q < TIMES * 8 && n < TIMES; q++) {
      let i = -1; for (let m = 0; m < 300 && i < 0; m++) { i = pick(); if (i < 0) frame(); } if (i < 0) { put(-640 + (q % 12) * 60, -40, 0); run(2); continue; }
      const id = sim.serial[i], h0 = sim.heading[i], x0 = sim.x[i], z0 = sim.z[i]; put(x0 + Math.sin(h0) * 9, z0 + Math.cos(h0) * 9, h0, 20); let hit = false; run(3, [], () => (hit = loose.rides(i))); if (!hit) { put(mine.x + 34, mine.z + 40, 0); run(1); continue; } n++; run(1);
      let b = -1; for (let k = 1; k < B.n; k++) if (B.on[k] && loose.state(k).what === 2 && loose.state(k).ref === i) b = k; if (b < 0) { n--; continue; } const side = n % 2 ? 5 : -5; // nobody asks whether it has room there: in a tree, in a house, in a parked car
      B.x[b] += Math.cos(h0) * side; B.z[b] -= Math.sin(h0) * side; B.h[b] = h0 + Math.PI - 0.3 * n; B.vx[b] = B.vz[b] = B.w[b] = 0; put(B.x[b] + Math.sin(h0) * (looks ? 9 : 20), B.z[b] + Math.cos(h0) * (looks ? 9 : 20), h0, 0); seen = () => looks;
      let t = 0, px = B.x[b], pz = B.z[b]; const is = () => { for (let m = 0; m < sim.count; m++) if (sim.act[m] === i) return sim.serial[i] === id; return false; }; t = run(120, [], (m) => { if (!loose.rides(i)) return true; if (m > 30) leapt = Math.max(leapt, Math.hypot(B.x[b] - px, B.z[b] - pz)); /* (before that it may have been put into somebody who drives) */ px = B.x[b]; pz = B.z[b]; through = Math.max(through, meet(mine.x, mine.z, mine.h, mine.hl, mine.hw, px, pz, B.h[b], B.hl[b], B.hw[b], M)); return false; });
      if (t > 60) say('stays', JSON.stringify(loose.state(b)), 'plen', sim.plen[i], sim.P, [...sim.path.slice(i * sim.P, i * sim.P + 4)].join(), sim.lane[i], f(B.x[b]), f(B.z[b]), f(B.h[b]), 'in', f(loose.all(b, B.x[b], B.z[b], B.h[b], loose.C)), loose.C.j, loose.C.o, loose.C.o >= 0 ? ob.kind[loose.C.o] : '');
      seen = () => true; if (is()) road++; worst = Math.max(worst, t); hist.push(f(t)); put(mine.x + 34, mine.z + 40, 0); run(1);
    }
    say(looks ? 'he looks' : 'he looks elsewhere', hist.join(' ')); check(n > 5 && worst < (looks ? 60 : 20) && leapt < 0.4 && through < 0.05 && (!looks || road === n), looks ? 'turned round beside its lane, and he stays and looks: back on its way' : '... and he looks elsewhere: out of the way', `${n} times, after ${f(worst)} s at most, ${road} drive on, ${f(leapt)} m in a picture at most`);
  }
}
const kinds = { railing: [], post: [], wall: [], house: [], car: [] }; for (const s of w.base.solids) { if (!(s.top > 0.5 && s.base < 0.5) || s.walkOnly || s.name === 'water') continue; const r = s.rings[0]; if (!r || r.length < 4) continue; const i = 2 * Math.floor(rnd() * (r.length / 2 - 1)), t = 0.15 + rnd() * 0.7; kinds[s.extra ? (s.open && r.length === 4 && Math.hypot(r[0] - r[2], r[1] - r[3]) < 0.4 ? 'post' : 'railing') : s.open ? 'wall' : 'house'].push([r[i] + (r[i + 2] - r[i]) * t, r[i + 1] + (r[i + 3] - r[i + 1]) * t, s.name, -1, s.top]); } for (let k = 0; k < park.n; k++) if (park.x[k] < 1e6) kinds.car.push([park.x[k], park.z[k], 'car', k]);
const cells = new Map(); for (const s of w.base.solids) { if (s.base > 1.2 || s.walkOnly || s.maxX - s.minX > 400) continue; for (let a = Math.floor(s.minX / 20); a <= s.maxX / 20; a++) for (let b = Math.floor(s.minZ / 20); b <= s.maxZ / 20; b++) { const k = `${a},${b}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(s); } }
/** How long the longest piece of wall is that he has crossed: round a post one may go within a picture. */
const crossed = (x0, z0, x1, z1, lo, hi) => { let L = 0; for (const s of cells.get(`${Math.floor(x1 / 20)},${Math.floor(z1 / 20)}`) ?? []) { if (s.top <= lo || s.base >= hi || (player.flying && s.name === 'water')) continue; for (const r of s.rings) for (let i = 0; i + (s.open ? 2 : 0) < r.length; i += 2) { const j = (i + 2) % r.length, ex = r[j] - r[i], ez = r[j + 1] - r[i + 1], dx = x1 - x0, dz = z1 - z0, d = dx * ez - dz * ex; if (!d) continue; const px = r[i] - x0, pz = r[i + 1] - z0, t = (px * ez - pz * ex) / d, u = (px * dz - pz * dx) / d; if (t >= 0 && t <= 1 && u >= 0 && u <= 1) L = Math.max(L, Math.hypot(s.maxX - s.minX, s.maxZ - s.minZ)); } } return L; };

// at 70 mph, and in the car that flies (42 m/s), at what is thin
LIVE = false; put(-640, -40, 0); run(1);
if (part('fast', 'fast cars')) {
  const aims = (list, far, ok) => { for (let n = 0; n < 400; n++) { const t = list[Math.floor(rnd() * list.length)]; if (t[2] && ctx.light.is(t[2])) continue; const a = rnd() * 6.283, x = t[0] + Math.sin(a) * far, z = t[1] + Math.cos(a) * far; if (w.edge.distance(x, z) < 8 || w.edge.distance(t[0], t[1]) < 8 || Math.abs(w.groundY(x, z) - w.groundY(t[0], t[1])) > 0.25) continue; let good = true; for (let d = far; d > 3.4 && good; d -= 1.3) good = ok(t[0] + Math.sin(a) * d, t[1] + Math.cos(a) * d, a); if (good) return [...t.slice(0, 4), a, x, z, t[4] ?? 9]; } return null; };
  const sweep = (name, far, ok, go) => { let n = 0, past = 0, in_ = 0; const wrong = []; for (const [kind, list] of Object.entries(kinds)) for (let r = 0; r < 24; r++) { const t = aims(list, far, ok); if (!t) continue; const [tx, tz, what, k, a, x, z, top] = t; HZ = [60, 20, 10][r % 3]; n++; const px = kind === 'car' ? [park.x[k], park.z[k], park.h[k]] : null; let over = false, deepest = 0;
    go(x, z, a, () => { const d = (mine.x - tx) * Math.sin(a) + (mine.z - tz) * Math.cos(a), e = (mine.x - tx) * Math.cos(a) - (mine.z - tz) * Math.sin(a); if (kind !== 'car' && d < -0.3 && d > -4 && Math.abs(e) < mine.hw * 0.9 && footing(mine.x, mine.y, mine.z) + 0.25 < top) over = true; deepest = Math.max(deepest, mine.y - w.groundY(mine.x, mine.z) < 1.2 ? deep() : 0, kind === 'car' && mine.y < w.groundY(mine.x, mine.z) + 1 ? meet(mine.x, mine.z, mine.h, mine.hl, mine.hw, park.x[k], park.z[k], park.h[k], park.hl[k], park.hw[k], M) : 0); return over; });
    if (over) past++; if (deepest > 0.1) in_++; if (over || deepest > 0.1) wrong.push(`${over ? 'past' : 'in'} ${what} ${f(tx)}, ${f(tz)} ${f(deepest)} 1/${HZ}`); if (px) back(k, ...px); } say(wrong.slice(0, 8).join('; ')); check(n > 80 && !past && !in_, name, `${n} ways, ${past} past it, ${in_} in it`); };
  sweep('the car at 70 mph: through no wall, railing, post or car', 11, (x, z, a) => clear(x, z, a), (x, z, a, look) => { put(x, z, a, 31.3); run(1, ['KeyW'], look); });
  car.leave(); loose.me(null); HZ = 60; run(0.2); const y = [...Array(park.n).keys()].find((k) => BODIES[park.body[k]].name === 'hatchF' && sit(k)); check(y !== undefined && car.flies, 'he sits in the one that flies');
  const fly = drv.flight, air = (x, z, h) => col.boxDepth(x, z, h, mine.hl + 0.1, mine.hw + 0.1, 0.25, 2, true) === 0 && clear(x, z, h); if (car.flies) sweep('the one that flies, at 42 m/s: the same', 14, air, (x, z, a, look) => {
    mine.x = x; mine.z = z; mine.h = a; mine.y = w.groundY(x, z) + 0.5; P.set(x, mine.y, z); if (!fly.on) { mine.v = 0; for (let i = 0; i < 2; i++) { w.press('Space'); frame(); w.release('Space'); frame(); } mine.x = x; mine.z = z; mine.h = a; } mine.y = w.groundY(x, z) + 0.5; P.set(x, mine.y, z); for (let i = 0; i < 2; i++) { ob.swap(); fill(); } fly.velocity.x = -Math.sin(a) * 42; fly.velocity.z = -Math.cos(a) * 42; fly.velocity.y = 0; run(0.8, ['KeyW'], look); });
  if (fly.on) { fly.stop?.(); } HZ = 60;
}
LIVE = false; put(-640, -40, 0); run(1); car.leave(); loose.me(null); player.teleport(-640, -60, 0); HZ = 60; run(0.5);

// ---- 4: on foot, by bike, in the air ------------------------------------------------------------------------------------------------------
if (part('foot', 'through nothing')) {
  const free = (x, z, r = 0.36) => { const g = w.groundY(x, z), q = footing(x, g, z); return col.isFree(x, z, r, q, q + 1.75) && w.edge.distance(x, z) > 2 && ob.blocked(x, z, r, KIND.player, g) < 0; }, inCar = (x, z, k) => Math.min(park.hl[k] - Math.abs((x - park.x[k]) * Math.sin(park.h[k]) + (z - park.z[k]) * Math.cos(park.h[k])), park.hw[k] - Math.abs((x - park.x[k]) * Math.cos(park.h[k]) - (z - park.z[k]) * Math.sin(park.h[k])));
  const look = (h) => { const to = () => wrap(player.view.yaw - h); for (let i = 0; i < 40 && Math.abs(to()) > 0.002; i++) w.mouse(Math.max(-150, Math.min(150, to() / 0.0024))); if (Math.abs(to()) > 0.01) askew++; }; let askew = 0; // (150 points of the mouse at a time: src/player.js)
  const onBike = () => { const L = player.bikes.list; for (let k = 0; k < L.length && !player.riding; k += 7) { const b = L[k]; if (!b) continue; const s = Math.sin(b.h), c = Math.cos(b.h); for (const [a, u] of [[-0.7, 0], [0.7, 0], [0, 1.2]]) { const x = b.x + c * a - s * u, z = b.z - s * a - c * u; if (!free(x, z)) continue; player.teleport(x, z, 0); run(0.2); player.toggleBike(); run(5, [], () => player.riding); if (player.riding) break; } } return player.riding; };
  for (const [mode, far, most, T, N, name] of [['run', 3.2, 6, 2, 60, 'running'], ['bike', 20, 14, 6, 24, 'by bike'], ['fly', 3.2, 14, 1.6, 60, 'flying, 14 m/s'], ['fast', 12, 45, 1.2, 60, 'flying, 45 m/s']]) {
    if (mode === 'bike') { if (!check(onBike(), 'he rides a bike')) continue; } let runs = 0, there = 0, through = 0, inside = 0, leaps = 0, top = 0; const wrong = [];
    for (const [kind, list] of Object.entries(kinds)) for (let n = 0, r = 0; n < 3000 && r < N; n++) {
      const t = list[Math.floor(rnd() * list.length)], a = rnd() * 6.283, off = (rnd() - 0.5) * 0.5, tx = t[0] + Math.cos(a) * off, tz = t[1] - Math.sin(a) * off, x = tx + Math.sin(a) * far, z = tz + Math.cos(a) * far, g = w.groundY(x, z); if (w.edge.distance(x, z) < 3 || Math.abs(g - w.groundY(t[0], t[1])) > 0.25) continue;
      player.teleport(x, z, a); for (let i = 0; i < 2; i++) { ob.swap(); fill(); } const q = footing(x, g, z); if (!free(x, z) || col.between(x, z, x + (tx - x) * (1 - 1 / far), z + (tz - z) * (1 - 1 / far), q + 0.1, q + 1.7) || (mode !== 'run' && !free((x + tx) / 2, (z + tz) / 2))) continue;
      const dt = [1 / 60, 1 / 20, 1 / 5][r++ % 3], air = mode[0] === 'f'; runs++; look(a); if (air) { player.canFly = true; player.takeOff(); player.update(1 / 60); P.y = g + 0.25; } if (mode === 'bike') player.bikeAim = a;
      if (mode === 'fly') { w.press('Space'); w.release('Space'); } /* (W twice would be fast) */ w.press('KeyW'); if (!air) w.press('ShiftLeft'); if (mode === 'fast') { w.release('KeyW'); w.press('KeyW'); w.release('KeyW'); w.press('KeyW'); } let why = '', px = P.x, pz = P.z, near = 99;
      for (let m = 0, d1 = Math.min(0.1, dt); m < T / d1 && !why; m++) {
        frame(dt); if (air && !player.flying) break; const y = P.y, F = footing(P.x, y, P.z), d = Math.hypot(P.x - px, P.z - pz); near = Math.min(near, Math.hypot(P.x - t[0], P.z - t[1])); top = Math.max(top, d / d1); if (y - g > 1) break;
        if (d > 0.02 && crossed(px, pz, P.x, P.z, F + 0.3, F + 1.2) > (d > 0.5 ? 1.6 : 0.5)) why = 'through'; else if (player.flying ? col.glide(P.x, P.z, 0.15, F + 0.3, F + 1.2).hit : !col.isFree(P.x, P.z, 0.15, F + 0.3, F + 1.2)) why = 'inside'; else if (kind === 'car' && inCar(P.x, P.z, t[3]) > 0.12) why = 'inside'; else if (kind === 'car' && inCar((P.x + px) / 2, (P.z + pz) / 2, t[3]) > 0.5) why = 'through'; else if (d > most * 1.2 * d1 + 0.15) why = 'leap';
        px = P.x; pz = P.z;
      }
      if (near < (kind === 'car' ? 2.9 : 1)) there++; else say('not there', mode, kind, t[2], f(near)); if (why) { if (why === 'through') through++; else if (why === 'leap') leaps++; else inside++; wrong.push(`${why} ${t[2]} 1/${Math.round(1 / dt)} ${f(P.x)}, ${f(P.z)}`); } w.releaseAll(); player.bikeAim = null; player.canFly = false;
    }
    say(wrong.slice(0, 8).join('; ')); check(runs > N * 4 && there > runs * 0.6 && !through && !leaps && inside <= runs * 0.01, `${name}: through no wall, railing, post or car`, `${runs} ways, ${there} came up to it, ${through} through, ${inside} in it for a moment, ${leaps} leaps; ${top.toFixed(0)} m/s`); if (mode === 'bike') player.leaveBike();
  }
  // into the corner between two cars, and out again
  let out = 0, leaps = 0, in_ = 0, n = 0; const PLACES = Number(process.env.PLACES) || 3, where = () => { for (let q = 0; q < 4000; q++) { const x = -1000 + rnd() * 2000, z = -250 + rnd() * 300; let ok = true; for (let a = -6; a <= 6 && ok; a += 2) for (let b = -6; b <= 6 && ok; b += 2) ok = free(x + a, z + b, 1) && Math.abs(w.groundY(x + a, z + b) - w.groundY(x, z)) < 0.05; if (ok && !park.x.some((v, k) => Math.hypot(v - x, park.z[k] - z) < 11)) return [x, z]; } return [NaN, NaN]; };
  for (let place = 0; place < PLACES; place++) { const [X, Z] = where(), o0 = out, l0 = leaps, i0 = in_, n0 = n; let first = '';
  for (let open = 0.2; open < 3; open += 0.35) for (const gap of [0, 0.5, 0.69]) for (const dt of [1 / 60, 1 / 20, 1 / 5]) for (const aim of [-0.5, 0, 0.5]) {
    extra.length = 0; for (const s of [-1, 1]) { const h = s * open / 2; extra.push({ x: X + s * (gap / 2 + 0.9 * Math.cos(h)) + Math.sin(h) * 2.35, z: Z + Math.cos(h) * 2.35 - s * Math.sin(h) * 0.9, h, hl: 2.35, hw: 0.9 }); }
    player.teleport(X, Z + 5.2, 0); for (let i = 0; i < 2; i++) { ob.swap(); fill(); } if (!free(X, Z + 5.2, 0.3)) continue; n++; look(aim * open * 0.4); let px = P.x, pz = P.z; const d1 = Math.min(0.1, dt), go = (s) => { for (let m = 0; m < s / d1; m++) { frame(dt); const d = Math.hypot(P.x - px, P.z - pz); if (d > 6.6 * d1 + 3 * d1 + 0.05) leaps++; px = P.x; pz = P.z; if (ob.blocked(P.x, P.z, 0.2, KIND.player, P.y) >= 0) in_++; } };
    w.press('KeyW'); w.press('ShiftLeft'); go(2); w.releaseAll(); const x1 = P.x, z1 = P.z; look(Math.PI); w.press('KeyW'); go(1.5); w.releaseAll(); if (Math.hypot(P.x - x1, P.z - z1) > 1.5) out++; else first ||= `open ${f(open)} gap ${gap} 1/${Math.round(1 / dt)} aim ${aim}: from ${f(x1 - X)}, ${f(z1 - Z)} to ${f(P.x - X)}, ${f(P.z - Z)} y ${f(P.y)}`;
  } say('place', f(X), f(Z), 'ways', n - n0, 'out', out - o0, 'leaps', leaps - l0, 'in', in_ - i0, first); }
  extra.length = 0; check(!askew, 'he looked where he was told to', `${askew} times not`); check(n > 50 && out >= n && !leaps && !in_, 'pushing into the corner between two cars: no catapult, no trap', `${n} corners, ${out} out again, ${leaps} leaps, ${in_} pictures in one`);
}

// ---- 5: anywhere -------------------------------------------------------------------------------------------------------------------------
ctx.falls = falls;
if (part('drives', 'a hundred drives')) {
  check(sedans.some((k) => !loose.knocked[k] && Math.hypot(park.x[k], park.z[k]) < 900 && sit(k)), 'he sits in a car again'); LIVE = true; let n = 0, stuck = 0, wall = 0, pushed = 0, hit = 0, top = 0, pictures = 0, nan = 0; const where = [], slack = (k, x, z, h) => { const s = Math.sin(h) * park.hl[k], c = Math.cos(h) * park.hl[k]; return Math.min(people.places.railSlack(x, z), people.places.railSlack(x - s, z - c), people.places.railSlack(x + s, z + c)); }, homeOf = new Map(); for (let k = 0; k < park.n; k++) homeOf.set(k, [park.x[k], park.z[k], park.h[k]]);
  for (let q = 0; q < 400 && n < 100; q++) {
    const L = net.nearestLane(-1300 + rnd() * 2500, -260 + rnd() * 330, {}, (l) => l.length > 20 && !(l.layer < 0)); if (!L) continue; net.sampleLane(L.lane, L.s, at); if (w.edge.distance(at.x, at.z) < 12) continue; put(at.x, at.z, at.heading + (rnd() - 0.5) * 1.6, 0); HZ = [5, 10, 20, 30, 60][n % 5] === 5 ? 10 : [5, 10, 20, 30, 60][n % 5]; frame(); if (drv.depth(mine.x, mine.z, mine.h) > 0) continue; n++; mine.v = 4 + rnd() * 24; cues.length = 0;
    const each = () => { pictures++; top = Math.max(top, Math.abs(mine.v)); wall = Math.max(wall, deep()); if (!Number.isFinite(mine.x + mine.z + mine.h + mine.v + drv.slip + drv.spin)) nan++; }; for (let k = 0; k < 4; k++) run(1.5, ['KeyW', ...(rnd() < 0.4 ? ['KeyA'] : rnd() < 0.5 ? ['KeyD'] : []), ...(rnd() < 0.3 ? ['ShiftLeft'] : [])], each); if (cues.some((c) => c[0] === 'bump')) hit++;
    let out = false; for (let k = 0; k < 6 && !out; k++) { const x = mine.x, z = mine.z; run(2.2, [k % 2 ? 'KeyW' : 'KeyS', ...(k > 1 ? [k % 4 > 1 ? 'KeyA' : 'KeyD'] : [])], each); out = Math.hypot(mine.x - x, mine.z - z) > 1; } if (!out) { const x = mine.x, z = mine.z; w.press('KeyF'); run(1.5); w.release('KeyF'); run(0.1); if (Math.hypot(mine.x - x, mine.z - z) < 1) stuck++; where.push(`${f(x)}, ${f(z)} ${drv.stoppedBy}`); }
  }
  run(8); const wrong = { wall: 0, rails: 0, river: 0, other: 0, him: 0 }; for (let k = 0; k < park.n; k++) { if (!loose.knocked[k]) continue; pushed++; const [x, z, h] = homeOf.get(k), g = footing(park.x[k], park.y[k] ?? 0, park.z[k]), d = col.boxDepth(park.x[k], park.z[k], park.h[k], park.hl[k], park.hw[k], g + 0.2, g + 1.5), d0 = col.boxDepth(x, z, h, park.hl[k], park.hw[k], g + 0.2, g + 1.5); if (d > 0.02 && d > d0 + 0.01) { wrong.wall++; say('in', col.boxOut.name, f(d), f(d0)); }
    if (slack(k, park.x[k], park.z[k], park.h[k]) < Math.min(park.hw[k] * 0.85, slack(k, x, z, h) - 0.01)) wrong.rails++; if (w.groundY(park.x[k], park.z[k]) < w.groundY(x, z) - 1.2) wrong.river++; if (mine.k !== k && meet(mine.x, mine.z, mine.h, mine.hl, mine.hw, park.x[k], park.z[k], park.h[k], park.hl[k], park.hw[k], M) > 0.03) wrong.him++;
    for (let j = 0; j < park.n; j++) if (j !== k && Math.abs(park.x[j] - park.x[k]) < 9 && Math.abs(park.z[j] - park.z[k]) < 9) { const o = meet(park.x[k], park.z[k], park.h[k], park.hl[k], park.hw[k], park.x[j], park.z[j], park.h[j], park.hl[j], park.hw[j], M); if (o > 0.03) { const a = homeOf.get(j), o0 = meet(x, z, h, park.hl[k], park.hw[k], ...a, park.hl[j], park.hw[j], M); if (o > o0 + 0.03) wrong.other++; } } }
  say(where.join('; ')); check(n === 100 && hit > 40 && !nan, 'a hundred drives', `${pictures} pictures, ${hit} with a hit, ${pushed} parked cars pushed, ${(top * 3.6).toFixed(0)} km/h`); check(!stuck && where.length < 15, 'never stuck for good', `${where.length} times F had to be held`); check(wall < 0.05, 'he is in nothing that is built', `${(wall * 1000).toFixed(0)} mm`);
  check(pushed > 5 && !wrong.wall && !wrong.rails && !wrong.river && !wrong.other && !wrong.him, 'no pushed car ends in a wall, on the rails, in the river or in another one', JSON.stringify(wrong)); run(20); check(loose.n === 0 && sim.holds === 0, 'in the end everything stands or drives', `${loose.n} loose, ${sim.holds} held`);
  // asleep it costs nothing; awake it leaves nothing behind
  LIVE = false; put(-640, -40, 0); run(1); HZ = 60; const t1 = performance.now(); for (let i = 0; i < 20000; i++) loose.frame(1 / 60); const idle = (performance.now() - t1) / 20000;
  if (globalThis.gc) {
    const k = sedans.find((q) => q !== mine.k && !loose.knocked[q] && way(q, 0, 0) && beyond(q, 0, 8)), s = way(k, 0, 0), x = park.x[k], z = park.z[k], h = park.h[k]; let ms = 0, pics = 0; const go = (n) => { for (let i = 0; i < n; i++) { back(k, x, z, h); put(...s, 14); for (let q = 0; q < 100; q++) { const a = performance.now(); player.update(1 / 60); ms += performance.now() - a; pics++; } } };
    go(8); ms = pics = 0; const S = new Session(); S.connect(); const post = (m, p) => { let r; S.post(m, p, (e, v) => { r = v; }); return r; }; globalThis.gc(); post('HeapProfiler.startSampling', { samplingInterval: 512, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true }); go(12); const { profile } = post('HeapProfiler.stopSampling'); let bytes = 0; (function add(n) { if (/(loose|impact|driving)\.js/.test(n.callFrame.url)) bytes += n.selfSize; n.children.forEach(add); })(profile.head);
    check(bytes / pics < 6000, 'next to no memory from picture to picture', `${(bytes / pics).toFixed(0)} bytes`); check(idle < 0.01, 'asleep it costs nothing', `${(idle * 1000).toFixed(1)} us; with one sliding ${(ms / pics).toFixed(2)} ms a picture for all of the player`);
  }
}
console.log(bad ? `impact: ${bad} FAILED` : 'impact: all good'); process.exit(bad ? 1 : 0);

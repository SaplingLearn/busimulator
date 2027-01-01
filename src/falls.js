// Who runs into whom, and what comes of it (docs/falls.md). Slapstick: nobody is hurt, everybody gets up again.
//
//   ctx.falls = createFalls(ctx, { people, say })     say: happenings.say
//   falls.update(dt)       right after player.update(): what the player runs, rides, flies or drives into, and what runs into him
//   falls.bowls(i)         src/driving.js: does the car go on through body i of ctx.obstacles, because it falls over instead?
//   falls.vacant(x, z)     is he who has his place there lying somewhere else just now?
//   falls.rooms = systems.interiors    the people indoors too
//   falls.fell, falls.bowled           how often the player fell, and how often somebody did because of him
//
// The falling itself is src/fall-body.js. Here: WHEN (the speeds in HIT), whose body it is, and that everybody finds back to what he
// was doing. A walker of the streets lies in the simulation too (people.fell(): in the worker he stops, is in the way, goes on from
// where he gets up). Everybody else (happenings, errands, encounters, rooms, cyclists) keeps his place in what he belongs to, which
// notices nothing: he is only drawn elsewhere, and walks back to it. So nobody can lose his part.
import * as THREE from 'three';
import { Pose, poseStand } from './character.js';
import { LIVE, setLive } from './crowd.js';
import { FALLS, LIES, REELS, RISES, SHAKES, createFallBody } from './fall-body.js';
import { DRIVEN, KIND, STOREY } from './obstacles.js';
import { POSE, seated, swims } from './poses.js';
import { footing } from './land.js';
import { cue } from './sound-cue.js';

/** m/s, unless it says otherwise. Closing: how fast the two come together. */
export const HIT = {
  run: 3.4,                  // slower than this over the ground he only brushes past: half a step aside
  stumble: 3, fall: 4.5,     // running, closing: the other staggers; falls
  self: 6.8, again: 1.5,     // the player falls himself: closing; or the second one within so many s
  indoors: 0.7,              // times all of these: one runs slower there
  bikeStumble: 2.5, bike: 4.5, // on the bike, closing: the other staggers and the bike slows; both go down
  wall: 4.6,                 // the bike against something that stands
  car: 2.5, bold: 4,         // the car: whoever it still touches at this speed goes over; with W held it does not brake for people from `bold` on
  carEase: 16,               // m/s^2 at most that it brakes by itself
  slows: 0.88, costs: 0.8,   // what is left of its speed for each, and m/s off that
  vehicle: 3.5,              // a car, bus or trolley against the player, by its own speed
  land: 13,                  // the ground, after letting go in the air
  fly: 6,                    // the player in the air, low
  rest: 1.4,                 // s before the same one can be hit again
};
const LYING = 9, OUT = 0.25, WALK_BACK = 1.35; // s that the simulation holds somebody unless told otherwise; s into the usual figure; m/s
const PLAYERS = { longest: 0.95, within: 2, lie: 0.1, up: 0.75, after: 0, off: 0 }, STAGGER = 0.55; // he has his legs back after some 2 s at most
const TOP = [], NOSE = []; TOP[KIND.car] = 1.45; NOSE[KIND.car] = 0.95; TOP[KIND.bus] = NOSE[KIND.bus] = 3; TOP[KIND.train] = NOSE[KIND.train] = 3.4; // m
const FELL = ['I’m fine!', 'Every time.', 'I meant to do that.', 'Was that a bus?', 'Ten out of ten.', 'Nobody saw that.', 'And I had just sat down for once.', 'My coffee!', 'The ground is nice here.', 'Good morning to you too.', 'This is still better than the exam.', 'Do that again, slower.', 'I will be telling this for weeks.'];
const SAW = ['Is this a class?', 'Seven. The landing was weak.', 'Did you see that?', 'Again!', 'I thought that only happened to me.', 'Somebody should put up a sign.'], OWN = ['Nothing happened here.', 'I was looking at the map.', 'That was on purpose.', 'The ground came up quickly.'];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI, hyp = (a, b) => Math.sqrt(a * a + b * b), toward = (dx, dz) => Math.atan2(-dx, -dz);
const NONE = 0, TUMBLES = 1, BACK = 2, FADES = 3; // what somebody who was hit is at

export function createFalls(ctx, { people, say = null, random = Math.random }) {
  const player = ctx.player, col = { ...ctx.collision, ...(ctx.collision.forPlayer ?? {}) }, { places } = people, street = people.crowd, N = people.sim.N, NB = people.sim.NB, FOLK = people.guests.first + people.guests.most;
  const rails = places.trainSlack ? (x, z) => places.trainSlack(x, z) : () => 99;
  const how = {}, pose = new Pose(), T = new Float64Array(12), [NOW, LINE, FELT, LAST, LAUGH, SINCE, OWNLINE] = T.keys(); T.fill(-1e9); T[NOW] = 0;

  // ---- where they fall: out of doors, and in a room ---------------------------------------------------------------------------
  const boxes = () => ({ n: 0, x: new Float64Array(10), y: new Float64Array(10), z: new Float64Array(10), h: new Float64Array(10), hl: new Float64Array(10), hw: new Float64Array(10), top: new Float64Array(10), nose: new Float64Array(10), vx: new Float64Array(10), vz: new Float64Array(10) });
  const ground = (x, z, y) => (player.groundAt ? player.groundAt(x, z, y) : 0);
  const open = { boxes: boxes(), ground, rails, free(x, z, r, y) { if (ground(x, z, y) - y > 0.42) return false; const f = footing(x, y, z); return col.isFree(x, z, r, f + 0.12, f + 1.2); } }; // (no way up a platform or a flight of steps)
  const room = { I: null, boxes: null, rails: () => 99, ground(x, z, y) { const I = this.I, X = x - I.data.x, Z = z - I.data.z; return I.world.ground(X * I.cos - Z * I.sin, X * I.sin + Z * I.cos, y + 0.1) ?? y; },
    free(x, z, r, y) { const I = this.I, X = x - I.data.x, Z = z - I.data.z, a = X * I.cos - Z * I.sin, c = X * I.sin + Z * I.cos; return I.world.ground(a, c, y + 0.1) !== null && !I.world.resolve(a, c, y, a, c, r).hit; } };
  /** The cars and trams within reach of (x, z), the one the player drives where it is now. */
  function vehicles(x, z, y) {
    const o = ctx.obstacles, B = open.boxes; B.n = 0;
    for (let i = 0; i < o.count && B.n < 10; i++) {
      const k = o.kind[i]; if (k < KIND.car || k > KIND.train || o.open[i] === DRIVEN) continue; const dx = o.x[i] - x, dz = o.z[i] - z, R = 5 + o.r[i]; if (dx * dx + dz * dz > R * R || Math.abs(o.y[i] - y) > STOREY) continue;
      const n = B.n++; B.x[n] = o.x[i]; B.y[n] = ground(o.x[i], o.z[i], y); B.z[n] = o.z[i]; B.h[n] = o.heading[i]; B.hl[n] = o.hl[i]; B.hw[n] = o.hw[i]; B.top[n] = TOP[k]; B.nose[n] = NOSE[k]; B.vx[n] = o.vx[i]; B.vz[n] = o.vz[i];
    }
    const c = player.car; if (!c || B.n > 9) return; const p = player.position; if (hyp(p.x - x, p.z - z) > 9) return;
    const n = B.n++; B.x[n] = p.x; B.y[n] = p.y; B.z[n] = p.z; B.h[n] = c.h; B.hl[n] = c.hl; B.hw[n] = c.hw; B.top[n] = TOP[KIND.car]; B.nose[n] = NOSE[KIND.car]; B.vx[n] = -Math.sin(c.h) * c.speed; B.vz[n] = -Math.cos(c.h) * c.speed;
  }
  const worldOf = (I, b) => { if (I) { room.I = I; return room; } vehicles(b.x, b.z, b.y); return open; };

  // ---- everybody who is down ---------------------------------------------------------------------------------------------------
  const down = Array.from({ length: LIVE }, (_, live) => ({ live, body: createFallBody(), at: NONE, crowd: null, slot: -1, look: -1, p: null, I: null, x: 0, z: 0, y: 0, h: 0, bx: 0, by: 0, bz: 0, bh: 0, mx: NaN, mz: NaN, told: new Float64Array(6), t: 0, sent: 0, side: 1, was: 0, spoken: false, v: 0 })); // b: where he belongs; m: where he was put last; told: the last three places the simulation was told, x and z
  const inUse = () => { let n = 0; for (const a of down) if (a.at) n++; return n; };
  const find = (crowd, i) => { for (const a of down) if (a.at && a.slot === i && a.crowd === crowd) return a; return null; };
  /** Person a stands, or walks; what he does by himself (a.own) comes back when he is where he belongs. */
  function act(a, p) { a.crowd.setPose(a.slot, p); a.set = a.crowd.poseNow(a.slot); }
  function release(a) {
    if (!a.at) return; a.at = NONE; if (a.own !== undefined && (a.crowd !== street || a.slot >= N) && a.crowd.poseNow(a.slot) === a.set) a.crowd.setPose(a.slot, a.own); a.crowd.setFelled(a.slot, -1, 0);
    if (a.crowd === street && a.slot < N + NB) { people.felled[a.slot] = 0; if (a.slot >= N) { people.cyclists.bikes.setLean(a.slot - N, 0, 0); people.cyclists.bikes.setAuto(a.slot - N, 1); people.fell(a.slot, 0, 0, 0, 0); } }
    if (a.p && a.p.slot === a.slot) a.p.folk.on = a.p.on && !a.p.soft && a.p.folk.r > 0;
    a.crowd = a.p = a.I = null; a.slot = -1;
  }
  /** Person i of a crowd is hit, as `how` says. stagger: only some steps. false: nobody could be spared for that. */
  function knock(crowd, i, stagger, I = null, p = null) {
    let a = find(crowd, i); const again = !!a;
    if (!a) { let oldest = null; for (const q of down) { if (!q.at) { a = q; break; } if (!oldest || q.body.time > oldest.body.time) oldest = q; } if (inUse() > LIVE - 3 && oldest) { oldest.body.hurry(); oldest.body.hurry(); } if (!a) return null; }
    else if (stagger || (a.at === TUMBLES && a.body.phase === FALLS)) return null;
    const c = crowd; let x = c.x[i], y = c.y[i], z = c.z[i], h = c.h[i];
    if (again) { x = a.at === TUMBLES ? a.body.x : a.x; z = a.at === TUMBLES ? a.body.z : a.z; y = a.body.y; h = a.at === TUMBLES ? a.body.h : a.h; }
    else { a.bx = x; a.by = y; a.bz = z; a.bh = h; a.crowd = c; a.slot = i; a.own = a.set = c.poseNow(i); a.p = p; a.I = I; a.mx = a.mz = NaN; a.look = crowd === street && i < N ? people.sim.look[i] : -1; a.side = random() < 0.5 ? -1 : 1; }
    if (again && a.at === TUMBLES) pose.copy(a.body.pose); else if (!c.readPose(i, pose)) poseStand(pose, 0);
    const v = again ? 0 : c.speed[i]; how.vx = -Math.sin(h) * v; how.vz = -Math.cos(h) * v; how.seed = random(); how.longest = 2.2; how.within = 99; how.lie = 0.4 + random() * 0.6; how.up = 1.35; how.after = random() < 0.8 ? 1 : 0;
    a.at = TUMBLES; a.t = 0; a.sent = 0; a.was = 0; a.spoken = false; a.v = 0; a.x = x; a.y = y; a.z = z; a.h = h;
    if (stagger) a.body.reel(pose, x, y, z, h, c.height(i) / 1.75, how.px, how.pz, STAGGER + 0.15 * random(), how.seed);
    else { a.body.start(pose, x, y, z, h, c.height(i) / 1.75, how, worldOf(I, a)); if (!again && !I) spill(c.hands?.(i) ?? 0, x, y, z, h, how, i); }
    if (crowd === street && i < N + NB) { people.felled[i] = 1; for (let n = 0; n < 6; n += 2) { a.told[n] = x; a.told[n + 1] = z; } people.fell(i, x, z, h, stagger ? 1.5 : LYING); if (i >= N) people.cyclists.bikes.setAuto(i - N, 0); } if (p) p.folk.on = false;
    return a;
  }
  /** One of them, a picture later. */
  function go(a, dt) {
    const c = a.crowd, i = a.slot, b = a.body, walker = c === street && i < N;
    if (!c.visible[i] || (a.p && a.p.slot !== i) || (walker && (people.sim.look[i] !== a.look || !people.sim.state[i]))) { release(a); return; } // (he is not there any more, or it is somebody else)
    if (c.x[i] !== a.mx || c.z[i] !== a.mz) { a.bx = c.x[i]; a.by = c.y[i]; a.bz = c.z[i]; a.bh = c.h[i]; } // where he belongs may move meanwhile
    if (c.poseNow(i) !== a.set) a.own = a.set = c.poseNow(i); // and so may what he does there
    a.t += dt;
    if (a.at === TUMBLES) {
      const on = b.step(dt, worldOf(a.I, b)); setLive(a.live, b.pose); c.setFelled(i, a.live, 1); c.setSpeed(i, 0); act(a, POSE.stand); put(a, b.x, b.y, b.z, b.h); a.x = b.x; a.y = b.y; a.z = b.z; a.h = b.h;
      if (walker && b.phase === FALLS && a.t - a.sent > 0.3) { a.sent = a.t; tell(a, b.x, b.z); people.fell(i, b.x, b.z, b.h, LYING); }
      if (b.phase !== a.was) {
        if (walker && (b.phase === LIES || (b.phase === REELS && a.was === RISES))) { const on = b.phase === LIES, tx = on ? b.upX : b.endX, tz = on ? b.upZ : b.endZ; tell(a, tx, tz); people.fell(i, tx, tz, b.h, LYING); } // (between the rails: trains see him there until he steps off them)
        if (b.phase === SHAKES || (b.phase === RISES && random() < 0.3)) speak(a, FELL, 0.5, 9);
        a.was = b.phase;
      }
      if (!on) { a.t = 0; for (let n = 0; n < MOST; n++) if (D.of[n] === i && c === street) D.f[n * 9 + 8] = Math.min(D.f[n * 9 + 8], 0.4); /* what fell down is in his hands again */ if (walker) { people.fell(i, b.x, b.z, b.h, 0); a.at = FADES; } else { a.at = BACK; act(a, POSE.walk); } }
    } else if (a.at === BACK) { // to where he belongs, round what stands in between
      const dx = a.bx - a.x, dz = a.bz - a.z, d = hyp(dx, dz), v = Math.min(5, WALK_BACK + Math.max(0, d - 3) * 0.6), W = worldOf(a.I, a); a.v += (v - a.v) * Math.min(1, dt * 5); let to = toward(dx, dz);
      if (d > 0.5 && a.t < 9) for (const k of ROUND) { const q = to + k; if (W.free(a.x - Math.sin(q) * 0.45, a.z - Math.cos(q) * 0.45, 0.2, a.y) || k === ROUND[ROUND.length - 1]) { to = q; break; } }
      const px = player.position.x - a.x, pz = player.position.z - a.z, pd = hyp(px, pz), stops = pd < 0.85 && d > 0.05 && Math.abs(player.position.y - a.y) < 1.5 && !player.flying && (hyp(player.position.x - a.bx, player.position.z - a.bz) < 0.7 || px * dx + pz * dz > 0.75 * pd * d); // the player stands there, or before him: he waits
      if (stops) { a.v = 0; a.t = Math.min(a.t, 5); }
      const s = Math.min(d, a.v * dt); a.h = wrap(a.h + clamp(wrap(to - a.h), -7 * dt, 7 * dt)); if (d > 1e-4) { a.x -= Math.sin(d < 0.5 ? toward(dx, dz) : to) * s; a.z -= Math.cos(d < 0.5 ? toward(dx, dz) : to) * s; } a.y = W.ground(a.x, a.z, a.y);
      const w = 1 - a.t / OUT; if (w > 0) c.setFelled(i, a.live, w); else c.setFelled(i, -1, 0);
      if (i >= N && i < N + NB && c === street) people.fell(i, 0, 0, 0, 1);
      put(a, a.x, a.y, a.z, a.h); act(a, stops ? POSE.stand : POSE.walk); c.setSpeed(i, a.v);
      if (d < 0.05 && w <= 0) { if (c.readPose(i, b.pose)) setLive(a.live, b.pose); a.at = FADES; a.t = 0; a.v = 0; if (c !== street || i >= N) { act(a, a.own); c.setSpeed(i, 0); } }
    } else { // into what he does here
      const w = 1 - a.t / OUT; if (w <= 0) { release(a); return; } c.setFelled(i, a.live, w); if (walker) put(a, a.bx + (a.x - a.bx) * w, a.by + (a.y - a.by) * w, a.bz + (a.z - a.bz) * w, a.bh + wrap(a.h - a.bh) * w); else { a.h += wrap(a.bh - a.h) * Math.min(1, dt * 9); put(a, a.bx, a.by, a.bz, a.h); } // (the simulation hears of the place he got up at a moment later)
    }
    if (i >= N && i < N + NB && c === street) { const e = a.at === FADES ? 1 - Math.min(1, a.t / OUT) : a.at === BACK ? 1 : Math.min(1, a.t / 0.4); people.cyclists.bikes.setLean(i - N, a.side * 1.38 * e * e, 0); } // his bike lies there
    else if (!walker && c === street && a.at !== FADES) ctx.obstacles.addCircle(a.x, a.z, 0.4, 0, 0, KIND.person, a.y);
  }
  const ROUND = [0, 0.6, -0.6, 1.2, -1.2, 1.7, -1.7, 0];
  function put(a, x, y, z, h) { a.crowd.setTransform(a.slot, x, y, z, h); a.mx = a.crowd.x[a.slot]; a.mz = a.crowd.z[a.slot]; }

  // ---- those who saw it ----------------------------------------------------------------------------------------------------------
  const watch = Array.from({ length: 6 }, () => ({ i: -1, look: 0, t: 0, long: 0, x: 0, z: 0, x1: 0, z1: 0, h: 0, h1: 0, pose: 0, late: 0 })), LOOKS_ON = [POSE.stand, POSE.point, POSE.stand, POSE.clap, POSE.wait, POSE.point];
  /** Walkers near (x, z) stop, take a step back if it is close, and look. Nobody on a road. */
  function seen(x, z, y, but) {
    let n = 0; const S = people.sim, B = S.shown ?? S;
    for (let i = 0; i < S.used && n < 3; i++) {
      if (!S.state[i] || people.felled[i] || i === but || seated(B.pose[i]) || Math.abs(B.y[i] - y) > 1.5 || T[SINCE] + 0.2 > T[NOW]) continue; const dx = B.x[i] - x, dz = B.z[i] - z, d = hyp(dx, dz); if (d > 6 || d < 0.4 || random() < 0.35) continue;
      if ((ctx.surface?.surfaceY(B.x[i], B.z[i]) ?? 0) < -0.05 || rails(B.x[i], B.z[i]) < 0.6) continue; let w = null; for (const q of watch) if (q.i === i) { w = null; break; } else if (q.i < 0) w ??= q; if (!w) continue;
      const step = d < 2 ? 0.45 : 0, x1 = B.x[i] + dx / d * step, z1 = B.z[i] + dz / d * step, far = step && open.free(x1, z1, 0.3, B.y[i]) && rails(x1, z1) > 0.3 && (ctx.surface?.surfaceY(x1, z1) ?? 0) > -0.05;
      w.i = i; w.look = S.look[i]; w.t = 0; w.long = 1.8 + random() * 1.6; w.x = B.x[i]; w.z = B.z[i]; w.x1 = far ? x1 : w.x; w.z1 = far ? z1 : w.z; w.h = B.hd[i]; w.h1 = toward(-dx, -dz); w.pose = LOOKS_ON[Math.floor(random() * LOOKS_ON.length)]; w.late = 0.15 + random() * 0.3; n++;
      people.fell(i, w.x1, w.z1, w.h1, w.long);
    }
    T[SINCE] = T[NOW];
  }
  function watching(w, dt) {
    const S = people.sim, B = S.shown ?? S; if (S.look[w.i] !== w.look || !S.state[w.i] || people.felled[w.i] || (w.t += dt) > w.long) { w.i = -1; return; }
    const u = clamp((w.t - w.late) / 0.5, 0, 1), e = u * u * (3 - 2 * u); w.h = wrap(w.h + wrap(w.h1 - w.h) * Math.min(1, dt * 7));
    street.setTransform(w.i, w.x + (w.x1 - w.x) * e, B.y[w.i], w.z + (w.z1 - w.z) * e, w.h); street.setSpeed(w.i, 0); street.setPose(w.i, w.t > w.late + 0.4 ? w.pose : POSE.stand);
  }

  // ---- what is said and heard -----------------------------------------------------------------------------------------------------
  function speak(a, lines, often, pause) {
    if (a.spoken) return; a.spoken = true; if (!say || T[NOW] - T[LINE] < pause || random() > often || hyp(a.x - player.position.x, a.z - player.position.z) > 14) return;
    T[LINE] = T[NOW]; if (random() < 0.18) say({ who: 'Somebody who saw it', line: SAW[Math.floor(random() * SAW.length)] }, a.x, a.z, 12); else say({ who: 'Somebody on the ground', line: lines[Math.floor(random() * lines.length)] }, a.x, a.z, 12);
  }
  /** A thud, and now and then somebody laughs. force: 0..1. */
  function thud(x, z, force, me) {
    if (T[NOW] - T[FELT] > 0.12) { T[FELT] = T[NOW]; cue('fall', x, z, clamp(force, 0.1, 1), me ? 'me' : 'other'); }
    if (T[NOW] - T[LAUGH] > 7 && random() < 0.5) { T[LAUGH] = T[NOW]; cue('laughs', x + 2, z + 2, 1); }
  }

  // ---- what they had in their hands ------------------------------------------------------------------------------------------------
  const MOST = 14, D = { n: 0, k: new Uint8Array(MOST), of: new Int16Array(MOST), f: new Float64Array(MOST * 9), next: 0 }, things = []; // x, y, z, vx, vy, vz, turn, spin, s left
  { const mat = new THREE.MeshLambertMaterial({ color: 0xf1ece1 }), cup = new THREE.CylinderGeometry(0.042, 0.03, 0.12, 8), paper = new THREE.BoxGeometry(0.21, 0.004, 0.29);
    for (const g of [cup, paper]) { const m = new THREE.InstancedMesh(g, mat, MOST); m.count = 0; m.visible = false; m.frustumCulled = false; m.name = 'dropped'; ctx.scene?.add(m); things.push(m); } }
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), p4 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), size = new THREE.Vector3();
  function spill(what, x, y, z, h, w, whose) {
    const put1 = (k) => { const n = D.next = (D.next + 1) % MOST, o = n * 9, f = D.f; D.k[n] = k; D.of[n] = whose; f[o] = x - Math.sin(h) * 0.25; f[o + 1] = y + 1.05; f[o + 2] = z - Math.cos(h) * 0.25; f[o + 3] = w.px * 0.4 + (random() - 0.5) * 2; f[o + 4] = 1.4 + random() * 1.8; f[o + 5] = w.pz * 0.4 + (random() - 0.5) * 2; f[o + 6] = random() * 6; f[o + 7] = 6 + random() * 9; f[o + 8] = 14; };
    if (what & 1) put1(0); if (what & 2) for (let k = 0; k < 4; k++) put1(1);
  }
  function dropped(dt) {
    let n0 = 0, n1 = 0; const f = D.f;
    for (let n = 0; n < MOST; n++) {
      const o = n * 9; if (f[o + 8] <= 0) continue; f[o + 8] -= dt; const paper = D.k[n] === 1, g = ground(f[o], f[o + 2], f[o + 1]) + (paper ? 0.006 : 0.036), air = f[o + 1] > g + 1e-3;
      if (air) { if (paper) { f[o + 3] *= 1 - 1.6 * dt; f[o + 5] *= 1 - 1.6 * dt; f[o + 4] = Math.max(-0.9, f[o + 4] - 9.8 * dt); f[o + 7] *= 1 - 0.8 * dt; } else f[o + 4] -= 9.8 * dt; } else { f[o + 4] = f[o + 4] < -1.5 ? -f[o + 4] * 0.3 : 0; const k = Math.max(0, 1 - (paper ? 9 : 1.8) * dt); f[o + 3] *= k; f[o + 5] *= k; f[o + 7] = paper ? 0 : hyp(f[o + 3], f[o + 5]) * 25; }
      f[o] += f[o + 3] * dt; f[o + 2] += f[o + 5] * dt; f[o + 1] = Math.max(g, f[o + 1] + f[o + 4] * dt); f[o + 6] += f[o + 7] * dt;
      const flat = f[o + 1] < g + 0.05; e4.set(paper ? (flat ? 0 : Math.sin(f[o + 6]) * 0.9) : flat ? 1.44 : f[o + 6], paper ? n * 1.7 : 0, paper ? 0 : flat ? n * 1.3 : 0, 'ZXY'); if (!paper && flat) e4.set(Math.PI / 2, 0, n * 1.3 + 0, 'YXZ');
      m4.compose(p4.set(f[o], f[o + 1], f[o + 2]), q4.setFromEuler(e4), f[o + 8] > 0.4 ? one : size.setScalar(Math.max(0.01, f[o + 8] * 2.5))); things[paper ? 1 : 0].setMatrixAt(paper ? n1++ : n0++, m4);
    }
    for (let k = 0; k < 2; k++) { const n = k ? n1 : n0; things[k].count = n; things[k].visible = n > 0; if (n) things[k].instanceMatrix.needsUpdate = true; }
  }

  // ---- who is near the player --------------------------------------------------------------------------------------------------------
  const NEAR = 512, near = { n: 0, i: new Int16Array(NEAR), x: new Float64Array(NEAR), y: new Float64Array(NEAR), z: new Float64Array(NEAR), vx: new Float64Array(NEAR), vz: new Float64Array(NEAR) }, quiet = new Float64Array(FOLK), hush = new Float64Array(256);
  const add = (i, x, y, z, h, v) => { const n = near.n; if (n >= NEAR) return; near.i[n] = i; near.x[n] = x; near.y[n] = y; near.z[n] = z; near.vx[n] = -Math.sin(h) * v; near.vz[n] = -Math.cos(h) * v; near.n = n + 1; };
  function gather(x, z, R) {
    near.n = 0; const S = people.sim, B = S.shown ?? S, c = street, R2 = R * R;
    for (let i = 0; i < S.used; i++) if (S.state[i]) { const f = people.felled[i], a = f ? c.x[i] : B.x[i], b = f ? c.z[i] : B.z[i]; if ((a - x) ** 2 + (b - z) ** 2 < R2 && !seated(B.pose[i])) add(i, a, B.y[i], b, B.hd[i], f ? 0 : B.speed[i]); }
    for (let k = 0; k < S.usedB; k++) if (S.bAlive[k]) { const i = N + k, f = people.felled[i], a = f ? c.x[i] : S.bx[k], b = f ? c.z[i] : S.bz[k]; if ((a - x) ** 2 + (b - z) ** 2 < R2) add(i, a, people.bikeY[k], b, S.bh[k], f ? 0 : S.bv[k]); }
    for (let i = people.guests.first; i < FOLK; i++) if (c.visible[i] && (c.x[i] - x) ** 2 + (c.z[i] - z) ** 2 < R2) { const p = c.poseNow(i); if (!seated(p) && !swims(p) && p !== POSE.ride) add(i, c.x[i], c.y[i], c.z[i], c.h[i], c.speed[i]); }
  }

  const tell = (a, x, z) => { a.told.copyWithin(2, 0, 4); a.told[0] = x; a.told[1] = z; };
  /** The simulation (in its worker) puts who tumbles where he was some pictures ago: that body is not there any more, and the car that hit him is. */
  function onHisWay(x, z) { for (const a of down) if (a.at && a.at !== FADES && a.crowd === street) for (let n = 0; n < 6; n += 2) if ((a.told[n] - x) ** 2 + (a.told[n + 1] - z) ** 2 < 0.4) return true; return false; }

  // ---- the player himself --------------------------------------------------------------------------------------------------------------
  let P = null, crash = 0; const mine = createFallBody(), me = { on: false, I: null, ride: false };
  /** He goes down (as `how` says), or staggers. */
  function trip(stagger) {
    if (!P || me.on || !P.character) return; const { pos, vel } = P, I = api.rooms?.inside ?? null, s = P.character.height / 1.75, h = P.yaw, rides = P.riding; pose.copy(P.character.pose);
    const x = pos.x, y = pos.y, z = pos.z; if (rides) { P.dropBike(how.side ?? 1); pos.x = x; pos.z = z; } me.I = I;
    if (stagger) mine.reel(pose, x, y, z, h, s, how.px, how.pz, STAGGER, random()); else { Object.assign(how, PLAYERS); how.seed = random(); mine.x = x; mine.y = y; mine.z = z; mine.start(pose, x, y, z, h, s, how, worldOf(I, mine)); api.fell++; }
    me.vx = vel.x; me.vz = vel.y; me.stagger = stagger; me.on = true; P.motion.felled = mine.pose; P.motion.felledBy = 1; vel.set(0, 0); me.said = false;
  }
  const self = {
    get on() { return me.on; },
    step(dt) {
      const { pos, vel, motion } = P, b = mine, x0 = pos.x, z0 = pos.z, on = b.step(dt, worldOf(me.I, b)); pos.set(b.x, b.y, b.z); P.yaw = b.h; if (P.indoors) P.indoors.resolve(b.x, b.z, x0, z0); motion.felled = b.pose; motion.felledBy = 1;
      if (!me.said && b.phase === RISES) { me.said = true; if (say && T[NOW] - T[OWNLINE] > 25 && random() < 0.35) { T[OWNLINE] = T[LINE] = T[NOW]; say({ who: 'You', line: OWN[Math.floor(random() * OWN.length)] }, b.x, b.z, 8); } }
      if (on) return; me.on = false; if (me.stagger) vel.set(me.vx * 0.5, me.vz * 0.5);
    },
    /** Into the usual figure again. */
    fade(dt) { const m = P?.motion; if (m && !me.on && m.felledBy > 0) { m.felledBy = Math.max(0, m.felledBy - dt / OUT); if (!m.felledBy) m.felled = null; } },
    key() { if (!me.stagger) mine.hurry(); },
    stop() { me.on = false; mine.stop(); if (P) { P.motion.felled = null; P.motion.felledBy = 0; } },
    /** The bike has run into something that does not move, at v m/s. */ wall(v) { crash = Math.max(crash, v); },
    /** Down on the ground at v m/s, vx and vz to the side. */ land(v, vx, vz) { if (v < HIT.land) return; const k = clamp(v / 30, 0.4, 1); set(vx * 0.35 + (random() - 0.5), vz * 0.35 + (random() - 0.5), 1 + k * 1.4, 0, 0, 0, 0.3, (random() - 0.5) * 3); trip(false); thud(P.pos.x, P.pos.z, 1, true); },
  };
  player?.setFall?.((inner) => { P = inner; return self; });
  /** what: m/s the push gives (px, pz, up), and what he had already (vx, vz); low: 1 it takes the legs. */
  function set(px, pz, py = 0, vx = 0, vz = 0, side = 0, low = 0, spin = 0) { how.px = px; how.pz = pz; how.py = py; how.vx = vx; how.vz = vz; how.side = side < 0 ? -1 : 1; how.low = low; how.spin = spin; }

  function felled(i, x, z, y, force) { api.bowled++; T[LAST] = T[NOW]; thud(x, z, force, false); seen(x, z, y, i); }
  /** On foot, on the bike or in the air he meets the people of a crowd. L: `near` or the rooms' list. */
  function meets(crowd, L, rest, I, slots) {
    const { pos, vel } = P, bike = P.riding, air = player.flying, vx = air ? P.flyVel.x : vel.x, vz = air ? P.flyVel.z : vel.y, v = hyp(vx, vz); if (v < 0.9) return; const k = I ? HIT.indoors : 1;
    if (air && (v < HIT.fly || pos.y - ground(pos.x, pos.z, pos.y) > 2.2)) return; const ax = pos.x + (bike ? vx / v * 0.45 : 0), az = pos.z + (bike ? vz / v * 0.45 : 0), reach = bike ? 0.85 : air ? 1 : 0.74;
    for (let n = 0; n < L.n; n++) {
      const dx = L.x[n] - ax, dz = L.z[n] - az, d = hyp(dx, dz); if (d > reach || Math.abs(L.y[n] - pos.y) > (air ? 2 : 1.2)) continue; const i = L.i[n]; if (rest[i] > T[NOW]) continue;
      const nx = d > 1e-3 ? dx / d : vx / v, nz = d > 1e-3 ? dz / d : vz / v, own = vx * nx + vz * nz; if (own < 0.35 * v) continue; const close = own - L.vx[n] * nx - L.vz[n] * nz, p = slots?.[i] ?? null, cyclist = !I && i >= N && i < N + NB;
      const ux = nx * 0.6 + vx / v * 0.4, uz = nz * 0.6 + vz / v * 0.4, x = L.x[n], z = L.z[n], busy = find(crowd, i);
      if (air) { set(ux * (2 + v * 0.3), uz * (2 + v * 0.3), 1.2); if (knock(crowd, i, false, I, p)) { rest[i] = T[NOW] + HIT.rest; felled(i, x, z, pos.y, 0.8); } continue; }
      if (bike) {
        if (close < HIT.bikeStumble || busy) continue; const both = close >= HIT.bike;
        if (both || !cyclist) { if (both) set(ux * (1.2 + 0.5 * close), uz * (1.2 + 0.5 * close), 0.8, 0, 0, 0, 0.3); else set(nx * 0.8 + -nz * 0.4, nz * 0.8 + nx * 0.4); if (!knock(crowd, i, !both, I, p)) continue; }
        rest[i] = T[NOW] + HIT.rest; if (!both) { P.slow(0.45); thud(x, z, 0.25, false); continue; } felled(i, x, z, pos.y, 0.9);
        set(vx / v * 1.6, vz / v * 1.6, 1.3, vx * 0.75, vz * 0.75, nx * vz - nz * vx); trip(false); return;
      }
      if (v < HIT.run * k) { // half a step aside; never for a cyclist, and nobody who is at something with him
        if (close < 1.2 * k || cyclist || busy || d > 0.68) continue; const side = -nz * vx + nx * vz > 0 ? 1 : -1; set((nz * side * 0.8 + nx * 0.4) * 0.42, (-nx * side * 0.8 + nz * 0.4) * 0.42); if (knock(crowd, i, true, I, p)) rest[i] = T[NOW] + 3.5; continue;
      }
      if (close < HIT.stumble * k || (busy && busy.body.phase !== 0 && busy.at === TUMBLES)) continue; const falls = close >= HIT.fall * k, second = T[NOW] - T[LAST] < HIT.again;
      if (falls) set(ux * (1.3 + 0.42 * close / k), uz * (1.3 + 0.42 * close / k), 0.3, 0, 0, 0, 0, (random() - 0.5) * 2); else set(ux * 0.9, uz * 0.9);
      if (cyclist && !falls) continue; if (!knock(crowd, i, !falls, I, p)) continue; rest[i] = T[NOW] + HIT.rest; if (falls) felled(i, x, z, pos.y, 0.6); else thud(x, z, 0.25, false);
      if (close >= HIT.self * k || (falls && second)) { set(-nx * 2.2 + (random() - 0.5), -nz * 2.2 + (random() - 0.5), 0.5, vx * 0.25, vz * 0.25); trip(false); thud(pos.x, pos.z, 0.6, true); } else if (falls) { set(vx / v * 0.75 + nz * 0.25, vz / v * 0.75 - nx * 0.25); trip(true); }
      return;
    }
  }
  /** A car, bus or trolley runs into him; or he rides into one. */
  function runOver() {
    const o = ctx.obstacles, { pos, vel } = P, bike = P.riding, v = vel.length(), ax = pos.x + (bike && v > 1 ? vel.x / v * 0.5 : 0), az = pos.z + (bike && v > 1 ? vel.y / v * 0.5 : 0);
    for (let i = 0; i < o.count; i++) {
      const kind = o.kind[i]; if (kind < KIND.car || kind > KIND.train || o.open[i] === DRIVEN || Math.abs(o.y[i] - pos.y) > STOREY) continue; const dx = ax - o.x[i], dz = az - o.z[i], R = o.r[i] + 0.6; if (dx * dx + dz * dz > R * R) continue;
      const s = Math.sin(o.heading[i]), c = Math.cos(o.heading[i]), f = -dx * s - dz * c, q = dx * c - dz * s, ef = o.hl[i] + 0.42 - Math.abs(f), eq = o.hw[i] + 0.42 - Math.abs(q); if (ef <= 0 || eq <= 0) continue;
      const front = ef < eq + 0.25, nx = front ? -Math.sign(f) * s : Math.sign(q) * c, nz = front ? -Math.sign(f) * c : -Math.sign(q) * s, own = o.vx[i] * nx + o.vz[i] * nz, close = own - vel.x * nx - vel.y * nz; // n: from it to him
      const V = hyp(o.vx[i], o.vz[i]);
      if (own >= HIT.vehicle) { const w = Math.min(own, 11), side = (q < 0 ? -1 : 1) * (1.5 + w * 0.2); set(nx * w * 0.8 + c * side, nz * w * 0.8 - s * side, 1.8 + w * 0.22, vel.x * 0.4, vel.y * 0.4, q, 0.9, (random() - 0.5) * 4); trip(false); thud(pos.x, pos.z, 1, true); return; }
      if (bike && close >= HIT.wall && V < 30) { set(vel.x * 0.2, vel.y * 0.2, 2.1, vel.x * 0.55, vel.y * 0.55, q); trip(false); thud(pos.x, pos.z, 0.9, true); return; }
    }
  }
  /** The car he drives and whoever is before it. */
  function drives(car, dt) {
    const v = car.speed, a = Math.abs(v); if (a < HIT.car) return; const { x, y, z } = player.position, h = car.h, s = Math.sin(h), c = Math.cos(h), dir = v < 0 ? -1 : 1, t = h - (car.drift || 0), ws = Math.sin(t), wc = Math.cos(t); // (t: where it goes, which is not where it points in a drift)
    for (let n = 0; n < near.n; n++) {
      const dx = near.x[n] - x, dz = near.z[n] - z, f = (-dx * s - dz * c) * dir, r = dx * c - dz * s; if (f < -car.hl || f > car.hl + 0.25 + a * dt || Math.abs(r) > car.hw + 0.25 || Math.abs(near.y[n] - y) > 1.5) continue; const i = near.i[n]; if (quiet[i] > T[NOW]) continue;
      const w = Math.min(a, 14), k = r / car.hw, side = (Math.abs(k) < 0.15 ? (random() < 0.5 ? -1 : 1) : Math.sign(k)) * (0.8 + Math.abs(k) * 1.8 + Math.max(0, a - 9) * 0.22), on = (1 + w * 0.68) * dir;
      set(-ws * on + c * Math.min(side, 6), -wc * on - s * Math.min(side, 6), Math.min(5.4, 1.6 + a * 0.2), 0, 0, 0, 1, (random() - 0.5) * 6); if (!knock(street, i, false)) continue;
      quiet[i] = T[NOW] + 0.9; car.lose(HIT.slows, HIT.costs); felled(i, near.x[n], near.z[n], y, clamp(a / 12, 0.4, 1));
    }
  }

  /** A car that slides because his has run into it (src/loose.js), or his own, sideways: whoever it comes to goes over, or staggers. How many. */
  function swept(x, y, z, h, hl, hw, vx, vz, dt) {
    const a = hyp(vx, vz), s = Math.sin(h), c = Math.cos(h); let many = 0; gather(x, z, hl + 1.5 + a * dt);
    for (let n = 0; n < near.n; n++) {
      const dx = near.x[n] - x - vx * dt, dz = near.z[n] - z - vz * dt, i = near.i[n]; if (Math.abs(dx * s + dz * c) > hl + 0.25 || Math.abs(dx * c - dz * s) > hw + 0.25 || Math.abs(near.y[n] - y) > 1.5 || quiet[i] > T[NOW]) continue;
      const falls = a >= HIT.car, d = hyp(dx, dz) || 1, w = Math.min(a, 12) * 0.68; if (!falls && i >= N && i < N + NB) continue; if (falls) set(vx / a * (1 + w) + dx / d, vz / a * (1 + w) + dz / d, Math.min(4, 1.2 + a * 0.2), 0, 0, 0, 1, (random() - 0.5) * 4); else set(vx / a * 0.8 + dx / d * 0.5, vz / a * 0.8 + dz / d * 0.5);
      if (!knock(street, i, !falls)) continue; quiet[i] = T[NOW] + 0.9; many++; if (falls) felled(i, near.x[n], near.z[n], y, clamp(a / 12, 0.4, 1));
    }
    return many;
  }

  const inRoom = { n: 0, i: new Int16Array(112), x: new Float64Array(112), y: new Float64Array(112), z: new Float64Array(112), vx: new Float64Array(112), vz: new Float64Array(112) };
  function update(dt) {
    if (!(dt > 0)) return; T[NOW] += dt; if (!P || ctx.ride?.on) { crash = 0; return; } const car = player.car, pos = player.position, I = api.rooms?.inside ?? null;
    if (me.on) { crash = 0; near.n = 0; return; }
    if (I) {
      crash = 0; near.n = 0; const R = api.rooms.insiders; if (!R) return; R.overlay ??= api.indoors; const c = R.crowd, L = inRoom; L.n = 0;
      for (let s = 0; s < R.slots.length; s++) { const p = R.slots[s]; if (!p || p.seat || p.path || p.pace !== undefined || p.in !== I || seated(p.act) || swims(p.act) || p.act === POSE.lie || Math.abs(p.y0 - pos.y) > 1) continue; const n = L.n++; L.i[n] = s; L.x[n] = c.x[s]; L.y[n] = c.y[s]; L.z[n] = c.z[s]; L.vx[n] = L.vz[n] = 0; }
      meets(c, L, hush, I, R.slots); return;
    }
    gather(pos.x, pos.z, car ? 12 + Math.abs(car.speed) * 3.4 : 5);
    if (car) { crash = 0; drives(car, dt); return; }
    if (player.rideState !== 0 && !P.riding) { crash = 0; return; } // (getting on or off)
    if (!player.flying) runOver(); if (!me.on) meets(street, near, quiet, null, null);
    if (crash >= HIT.wall && P.riding && !me.on) { const h = P.yaw, s = Math.sin(h), c = Math.cos(h); set(s * 0.6, c * 0.6, 1.2, -s * crash * 0.35, -c * crash * 0.35, random() - 0.5); trip(false); thud(pos.x, pos.z, 0.9, true); } crash = 0;
  }

  const tick = { t: 0, n: 0 };
  people.overlay = (dt) => { const t0 = performance.now(); let n = 0; for (const a of down) if (a.at && a.crowd === street) { go(a, dt); n++; } for (const w of watch) if (w.i >= 0) watching(w, dt); dropped(dt); if (n) { tick.t += (performance.now() - t0) / n; tick.n++; } };
  const api = {
    update, swept, rooms: null, fell: 0, bowled: 0, down, body: mine, HIT,
    /** src/interiors-people.js: before its crowd is drawn. */ indoors(dt) { for (const a of down) if (a.at && a.p) go(a, dt); },
    bowls(j) {
      const o = ctx.obstacles, x = o.x[j], z = o.z[j], kind = o.kind[j]; if (kind !== KIND.person && kind !== KIND.bike) return false; if (inUse() >= LIVE) return false; if (api.vacant(x, z) || onHisWay(x, z)) return true;
      for (let n = 0; n < near.n; n++) if ((near.x[n] - x) ** 2 + (near.z[n] - z) ** 2 < 0.5) return true; return false;
    },
    vacant(x, z) { for (const a of down) if (a.at && a.at !== FADES && a.crowd === street && (a.bx - x) ** 2 + (a.bz - z) ** 2 < 0.3) return true; return false; },
    /** For tests: person i of the street's crowd is hit so. */ hit(i, h, stagger = false) { Object.assign(how, { px: 0, pz: 0, py: 0, vx: 0, vz: 0, low: 0, spin: 0 }, h); return knock(street, i, stagger); }, trip(h, stagger = false) { Object.assign(how, { px: 0, pz: 0, py: 0, vx: 0, vz: 0, low: 0, spin: 0 }, h); trip(stagger); },
    get ms() { return tick.n ? tick.t / tick.n : 0; }, stats: () => `falls ${api.bowled} bowled over, ${api.fell} own, ${inUse()} down now, ${(tick.n ? tick.t / tick.n : 0).toFixed(3)} ms each`,
  };
  return api;
}

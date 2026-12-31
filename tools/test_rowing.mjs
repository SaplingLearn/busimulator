// The rowing boat of the player on the real river: it stays on the water, nobody gets stuck, one gets back to a landing from everywhere,
// and the 400 metres are the same both ways.   node --expose-gc tools/test_rowing.mjs
import fs from 'node:fs';
import { buildCollision, decodeGlbSegments } from '../src/collision.js';
import { buildRoadnet } from '../src/roadnet.js';
import { buildTransitLayout } from '../src/transit-data.js';
import { createSurface } from '../src/surface.js';
import { markDecks } from '../src/streets/decks.js';
import { planRiverBridges } from '../src/streets/river-bridges.js';
import { footing } from '../src/land.js';
import { applyStreetRecords } from '../src/street-records.js';
import { edge } from '../src/world-edge.js';
import { Pose, RIG, poseRow, rowAt } from '../src/character.js';
import { createRowBoat } from '../src/row-boat.js';
import { BOAT, COURSE, DOCKS, LANDINGS, MOORED, ROW, TIED, buoysAt, createCourse, createRowing, depthAt, nearestLanding, sweepAt, toFloat } from '../src/rowing.js';

const J = (f) => JSON.parse(fs.readFileSync(new URL(`../public/data/${f}`, import.meta.url)));
let bad = 0;
const check = (ok, name, note = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${note ? `  (${note})` : ''}`); if (!ok) bad++; };
let seed = 7; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const data = applyStreetRecords(J('ground.json'), J('street-records.json')), river = J('river.json'), net = buildRoadnet(J('roadnet.json'));
const buf = fs.readFileSync(new URL('../public/data/collision-glb-segments.bin', import.meta.url));
const collision = buildCollision({ models: J('building-models.json'), footprints: J('building-footprints.json'), river, glbSegments: decodeGlbSegments(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)).segments });
collision.setBounds(data.bounds); markDecks(data);
const layout = buildTransitLayout(data), surface = createSurface({ ground: data, layout, net, collision }), plan = planRiverBridges({ data, river, surface, collision, net }), { water, decks } = plan;
collision.addWalls(plan.walls, 'river');
const R = createRowing({ water, edge }), DT = 1 / 60, hyp = Math.hypot;

// ---- where one gets in and out ----
for (const [i, l] of LANDINGS.entries()) {
  const [x, z] = l.stand, y = decks.groundY(x, z, -3, surface.surfaceY(x, z)), f = footing(x, y, z), spot = collision.findFree?.(x, z, 0.4, 6, f, f + 1.75);
  check(!water.wet(x, z) && collision.isFree(x, z, 0.4, f, f + 1.75), `${l.id}: one is set down on dry, free ground`, `${x}, ${z}${spot ? '' : ''}`);
  let near = Infinity; for (const e of net.walk.edges) { const ax = net.walk.nodeX[e.a], az = net.walk.nodeZ[e.a], dx = net.walk.nodeX[e.b] - ax, dz = net.walk.nodeZ[e.b] - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); near = Math.min(near, hyp(ax + dx * t - x, az + dz * t - z)); }
  check(near < 12, `${l.id}: a path passes`, `${near.toFixed(1)} m`);
  check(collision.isFree(l.board[0], l.board[1], 0.1, f, f + 1.75) && hyp(l.board[0] - x, l.board[1] - z) > 1.2 && hyp(l.board[0] - x, l.board[1] - z) < 6, `${l.id}: the board stands on the bank beside it`);
  check(R.fits(...l.out, 3), `${l.id}: there is room round the boat where one starts`, `${toFloat(i, l.out[0], l.out[1]).toFixed(0)} m off the float`);
  check([BOAT.bow, 0, BOAT.stern].every((u) => { const X = l.berth[0] + Math.cos(l.berth[2]) * u, Z = l.berth[1] + Math.sin(l.berth[2]) * u; return water.wet(X, Z) && water.nearBank(X, Z) > 0.7 && toFloat(i, X, Z) > 0.5 && TIED.every(([a, b]) => hyp(a - X, b - Z) > 2.3); }), `${l.id}: the empty boat lies on the water, clear of the float and of the others`);
  check(nearestLanding(l.stand[0], l.stand[1]) === i, `${l.id}: is its own nearest landing`);
}

// ---- how it goes ----
const go = (want, s, from = [230, -221, Math.PI]) => { if (from) R.start(...from); let sum = 0, n = 0, lo = 99, hi = 0; for (let t = 0; t < s; t += DT) { R.step(DT, want); if (t > s / 2) { sum += R.v; n++; lo = Math.min(lo, R.v); hi = Math.max(hi, R.v); } } return { v: sum / n, lo, hi }; };
{
  const a = go({ pull: 1 }, 40), n = R.strokes, b = go({ pull: 1, hard: true }, 30), c = go({ pull: -1 }, 10), d = go({ pull: 0.4 }, 30);
  check(a.v > 3 && a.v < 3.7 && a.lo > 2.4 && a.hi < 4.2, 'rowing: a good three metres a second, in surges', `${a.v.toFixed(2)}, ${a.lo.toFixed(2)} to ${a.hi.toFixed(2)}`); check(b.v > 4 && b.v < 5, 'with all one has: more', b.v.toFixed(2)); check(c.v < -0.7 && c.v > -1.3, 'backwards: slowly', c.v.toFixed(2)); check(d.v > 1 && d.v < 2.6, 'a thumb that hardly pushes: gently', d.v.toFixed(2)); check(Math.abs(n - 40 / ROW.time) < 2, 'a stroke every two seconds', `${n} in 40 s`);
  R.start(230, -221, Math.PI); let t = 0; for (; t < 5 && R.v < 0.5; t += DT) R.step(DT, { pull: 1 }); check(t < 0.75, 'it answers at once', `half a metre a second after ${t.toFixed(2)} s`);
  go({ pull: 1 }, 12); const x = R.x; for (t = 0; t < 60 && R.v > 0.3; t += DT) R.step(DT, {}); check(x - R.x > 12 && x - R.x < 45 && R.amp < 0.01, 'left alone it glides on and comes to rest, the oars at rest', `${(x - R.x).toFixed(0)} m in ${t.toFixed(0)} s`);
  go({ turn: 1 }, 5); const w = (R.a - Math.PI) * 57.3; go({ turn: -1 }, 5); check(w > 45 && w < 110 && Math.abs((R.a - Math.PI) * 57.3 + w) < 1, 'it turns on the spot, both ways alike', `${w.toFixed(0)} degrees in 5 s`);
  // the oars: in the water only while they pull, and the outer one goes ahead when it turns on the spot
  R.start(230, -221, Math.PI); let wet = 0, dry = 0, wrong = 0; for (t = 0; t < 20; t += DT) { const s = R.oars.left.sweep; R.step(DT, { pull: 1 }); if (t < 3) continue; const o = R.oars.left; if (o.y < -0.05) { wet++; if (o.sweep > s + 0.004) wrong++; } else if (o.y > 0.1) dry++; } check(wet > 100 && dry > 250 && wrong === 0, 'the blade is in the water in the pull and only then', `${wet} pictures in it, ${dry} over it, ${wrong} the wrong way`);
  let odd = 0; for (t = 0; t < 10; t += DT) { const l = R.oars.left.sweep, r = R.oars.right.sweep; R.step(DT, { turn: 1 }); if (t > 2 && Math.abs(R.oars.left.sweep - l) > 0.004 && Math.sign(R.oars.left.sweep - l) === Math.sign(R.oars.right.sweep - r)) odd++; } check(odd === 0, 'turning on the spot one oar pulls and the other pushes', `${odd} pictures`);
  check(sweepAt(0) === 0 && sweepAt(ROW.drive) === 1 && depthAt(ROW.drive / 2) === 1 && depthAt(0.7) === 0, 'a stroke has its catch and its finish');
}

// ---- nobody leaves the water, nobody gets stuck ----
const obstacles = [...DOCKS.map(([x, z, l, w, a]) => [x, z, a, l / 2, w / 2]), ...TIED.map(([x, z, a, k]) => [x, z, a, k === 'launch' ? 3 : 2.1, k === 'launch' ? 1.05 : 0.75]), ...MOORED.map(([x, z, a]) => [x, z, a, 3.4, 1.1])];
/** What is wrong with the boat as it lies: 0 nothing. */
function wrongAt() {
  const c = Math.cos(R.a), s = Math.sin(R.a);
  for (const u of [BOAT.stern, -1.4, 0, 1.4, BOAT.bow]) for (const v of [-BOAT.half, BOAT.half]) {
    const n = u === BOAT.bow || u === BOAT.stern ? 0.2 : 1, x = R.x + c * u - s * v * n, z = R.z + s * u + c * v * n;
    if (!water.wet(x, z) || !(water.nearBank(x, z) > 0.6)) return 'bank'; if (water.covered(x, z)) return 'under a deck'; if (edge.distance(x, z) < 0.5) return 'border';
    for (const [ox, oz, a, l, w] of obstacles) { const dx = x - ox, dz = z - oz; if (Math.abs(dx * Math.cos(a) + dz * Math.sin(a)) < l && Math.abs(dz * Math.cos(a) - dx * Math.sin(a)) < w) return 'a float or a boat'; }
  }
  return 0;
}
{
  let wrong = 0, what = '', stuck = 0, longest = 0, far = [Infinity, -Infinity], jump = 0, spin = 0;
  for (let ride = 0; ride < Number(process.env.RIDES ?? 150); ride++) {
    let x, z, a; if (ride < 60) [x, z, a] = LANDINGS[ride % 3].out; else do { x = -195 + rnd() * 1300; z = -140 - rnd() * 180; a = rnd() * 6.283; } while (!R.fits(x, z, a));
    R.start(x, z, a); let want = { pull: 1, turn: 0, hard: false }, next = 0, still = 0; const dt = ride % 3 ? DT : 1 / 20;
    for (let t = 0; t < 120; t += dt) {
      if (t >= next) { next = t + 1 + rnd() * 9; want = { pull: rnd() < 0.75 ? 1 : rnd() < 0.5 ? -1 : 0, turn: rnd() < 0.5 ? 0 : rnd() < 0.5 ? -1 : 1, hard: rnd() < 0.4 }; }
      const x0 = R.x, z0 = R.z, a0 = R.a; R.step(dt, want); const moved = hyp(R.x - x0, R.z - z0); jump = Math.max(jump, moved / dt); spin = Math.max(spin, Math.abs(R.a - a0) / dt);
      const w = wrongAt(); if (w) { wrong++; what ||= `${w} at ${R.x.toFixed(0)}, ${R.z.toFixed(0)}`; } far[0] = Math.min(far[0], R.x); far[1] = Math.max(far[1], R.x);
      still = want.pull || want.turn ? (moved / dt < 0.05 && Math.abs(R.a - a0) / dt < 0.03 ? still + dt : 0) : 0; longest = Math.max(longest, still);
    }
    // and out of wherever it is now: with W held, then W and a turn, it has to come away
    const from = [R.x, R.z]; let best = 0; for (let t = 0; t < 25; t += DT) { R.step(DT, { pull: 1, turn: t > 8 && t < 14 ? 1 : 0 }); best = Math.max(best, hyp(R.x - from[0], R.z - from[1])); if (wrongAt()) wrong++; } if (best < 12) { stuck++; what ||= `stuck at ${from.map((v) => v.toFixed(0))}`; }
  }
  check(wrong === 0, 'five hours of random rowing: always on open water, never in a float, a boat, the bank, under the bridge or past the border', `${wrong} ${what}; from x ${far[0].toFixed(0)} to ${far[1].toFixed(0)}`);
  check(stuck === 0 && longest < 3, 'and always under way: W alone gets one out of every corner', `${stuck} stuck, still for ${longest.toFixed(1)} s at most`); check(jump < 9 && spin < 2.6, 'without a jerk', `${jump.toFixed(1)} m/s and ${spin.toFixed(1)} rad/s at most`);
}
{ // W held against the bank, from everywhere: it goes along it
  let slow = 0, n = 0, where = ''; for (let x = -190; x < 1090; x += 40) for (const a of [Math.PI / 2, -Math.PI / 2, 1.2, -1.2, 2, -2]) { let z = null; for (let q = -145; q > -330; q -= 3) if (R.fits(x, q, a, 8)) { z = q; break; } if (z === null) continue; R.start(x, z, a); for (let t = 0; t < 25; t += DT) R.step(DT, { pull: 1 }); const x0 = R.x, z0 = R.z; for (let t = 0; t < 10; t += DT) R.step(DT, { pull: 1 }); n++; if (hyp(R.x - x0, R.z - z0) < 6) { slow++; where ||= `${x}, ${a}`; } }
  check(slow === 0, 'with W held it turns along the bank by itself and goes on', `${slow} of ${n} came to a stop ${where}`);
}

// ---- the 400 metres ----
{
  const C = COURSE, end = [C.x + C.dx * C.long, C.z + C.dz * C.long]; let tight = Infinity, all = true;
  for (let s = -40; s <= C.long + 40; s += 4) for (const q of [-4, 0, 4]) { const x = C.x + C.dx * s - C.dz * q, z = C.z + C.dz * s + C.dx * q; if (s < 0 || s > C.long) { if (R.room(x, z) < 0.5) all = false; } else tight = Math.min(tight, R.room(x, z)); }
  check(tight > 2.5, 'the lane is free water from one end to the other', `${tight.toFixed(1)} m at least`); check(all, 'and so is the way in at both ends');
  check(C.marks.flatMap(buoysAt).every(([x, z]) => water.wet(x, z) && water.nearBank(x, z) > 3 && edge.distance(x, z) > 2), 'every buoy lies on the water');
  const time = (from, a, hard) => { const T = createCourse(); R.start(from[0], from[1], a); const said = []; for (let t = 0; t < 260 && !said.includes('done'); t += DT) { const dx = C.x + C.dx * 200 - R.x, dz = C.z + C.dz * 200 - R.z; const off = dz * C.dx - dx * C.dz, turn = Math.max(-1, Math.min(1, (-0) + (Math.cos(a) * C.dx > 0 ? off : -off) * 0.05 - (R.a - a) * 2)); R.step(DT, { pull: 1, turn, hard }); const e = T.see(R.x, R.z, DT); if (e) said.push(e); } return { said: said.join(' '), last: T.last }; };
  const aw = Math.atan2(C.dz, C.dx), ae = Math.atan2(-C.dz, -C.dx), A = time([C.x - C.dx * 25, C.z - C.dz * 25], aw, false), B = time([end[0] + C.dx * 25, end[1] + C.dz * 25], ae, false), H = time([C.x - C.dx * 25, C.z - C.dz * 25], aw, true);
  check(A.said === 'go done' && B.said === 'go done', 'the clock starts between the first two buoys and stops between the last', `${A.said}; ${B.said}`);
  check(A.last > 105 && A.last < 140 && Math.abs(A.last - B.last) / A.last < 0.1, 'as long one way as the other', `${A.last.toFixed(1)} s and ${B.last.toFixed(1)} s`); check(H.last > 80 && H.last < A.last * 0.85, 'and quicker for who gives all they have', `${H.last.toFixed(1)} s`);
  for (const a of [0, 1]) { const l = LANDINGS[a].out, s = (l[0] - C.x) * C.dx + (l[1] - C.z) * C.dz, q = (l[1] - C.z) * C.dx - (l[0] - C.x) * C.dz, way = Math.cos(l[2]) * C.dx + Math.sin(l[2]) * C.dz; check(Math.abs(q) < 8 && (s < 0 ? way > 0.9 : way < -0.9), `who takes a boat at "${LANDINGS[a].id}" has the lane before the bow`, `${(s < 0 ? -s : s - C.long).toFixed(0)} m to the first buoys, ${q.toFixed(1)} m aside`); }
  const T = createCourse(), P = (s, q = 0) => [C.x + C.dx * s - C.dz * q, C.z + C.dz * s + C.dx * q]; const walk = (list) => { T.stop(); const o = []; for (const [s, q] of list) { const e = T.see(...P(s, q), 0.5); if (e) o.push(e); } return o.join(' '); }; const steps = (a, b, q = 0) => { const l = []; for (let s = a; a < b ? s <= b : s >= b; s += a < b ? 2 : -2) l.push([s, q]); return l; };
  check(walk(steps(-6, 20, 30)) === '' && T.on === 0, 'past the buoys on the outside: no start'); check(walk([...steps(-6, 390), ...steps(391, 420, 20)]) === 'go missed', 'past the last ones on the outside: no time'); check(walk([...steps(-6, 30), ...steps(29, -10)]) === 'go left', 'back out at the start: over'); check(walk([...steps(-6, 100), ...steps(100, 110, 60)]) === 'go left' || T.on === 0, 'off across the river: over');
  check(walk([[-2, 0], [2, 0], [300, 0], [402, 0]]) === 'go' && T.on === 0, 'whoever is put somewhere else has no time');
}

// ---- the player in it, with a stand-in for him ----
{
  let offer = null; const P = { position: { x: 262, y: -2.9, z: -158.6 }, rideState: 0, flying: false, fallen: false, car: null, indoors: null, firstPerson: false, cameraYaw: 0, lookIdle: 9, lookSpeed: 1, view: { distance: 5 }, wants: { x: 0, y: 0, quick: false }, character: { height: 1.75 }, pose: 'auto',
    setInteract(o) { offer = o; }, setIndoors(w) { P.indoors = w; }, setPose(n) { P.pose = n; }, zoomBy(k) { P.view.distance *= k; }, place(x, y, z, yaw) { Object.assign(P.position, { x, y, z }); P.cameraYaw = yaw; }, teleport(x, z, yaw) { P.position.x = x; P.position.z = z; P.cameraYaw = yaw; }, carry(x, z, turn) { P.position.x = x; P.position.z = z; P.cameraYaw += turn; } };
  const taken = []; let rings = 0; const ctx = { player: P, collision, clock: { seconds: 0 }, records: { best: () => 0, take: (id, v) => taken.push([id, v]) } }, boat = createRowBoat(ctx, { water }), run = (s) => { for (let t = 0; t < s; t += DT) boat.update(DT); }, wrap = (a) => a - Math.round(a / 6.2831853) * 6.2831853, ahead = () => Math.abs(wrap(P.cameraYaw - Math.atan2(-Math.cos(boat.a), -Math.sin(boat.a))));
  boat.drops = () => rings++;
  { // the mesh: the hull stays as it is, each oar goes out over its own side and ends where the blade should be
    const A = boat.mesh.geometry.attributes.position, was = A.array.slice(); boat.out(1); P.wants.y = 1; run(0.7); let still = true, far = [0, 0], low = 9; const n = 192; for (let i = 0; i < (A.count - 2 * n) * 3; i++) still &&= was[i] === A.array[i];
    for (let k = 0; k < 2; k++) for (let i = A.count - (2 - k) * n; i < A.count - (1 - k) * n; i++) { const v = A.array[i * 3 + 2] * (k ? 1 : -1); far[k] = Math.max(far[k], v); low = Math.min(low, A.array[i * 3 + 1]); } check(still && far.every((v) => v > 2.2 && v < 2.75) && low > -0.35 && low < 0, 'the hull lies still in its frame, the oars go out over both sides', `${far.map((v) => v.toFixed(2)).join(' and ')} m, down to ${low.toFixed(2)}, ${still}`); P.wants.y = 0; boat.off(); P.rideState = 0;
  }
  for (const [i, l] of LANDINGS.entries()) {
    Object.assign(P.position, { x: l.stand[0] + 40, z: l.stand[1] }); check(offer.hint === '' && !offer.act(), `${l.id}: 40 m off E is not taken`); Object.assign(P.position, { x: l.stand[0], z: l.stand[1] }); check(offer.hint === 'E · take a boat out' && offer.act(), `${l.id}: E takes a boat`); check(!boat.on, 'not before it is dark'); run(0.5);
    check(boat.on && P.pose === 'row' && P.indoors?.state === 6 && ahead() < 0.01 && Math.abs(P.position.x - l.out[0]) < 1 && P.ashore, 'then he sits in it, and looks where the bow points');
    run(1.5); P.wants.y = 1; run(12); check(boat.v > 2 && P.position.x === boat.x && rings > 5 * (i + 1), 'and rows, with rings where the blades go in', `${boat.v.toFixed(1)} m/s`); P.wants.x = 1; run(4); P.wants.x = 0; run(9); check(ahead() < 0.12, 'the view goes with the boat', `${ahead().toFixed(2)} rad off`); P.wants.y = 0;
    check(/^E · (go ashore|back to the landing)$/.test(offer.hint.split(' · ').slice(-2).join(' · ')) && offer.distance < 0, 'E is always offered', offer.hint); offer.act(); run(2); const n = LANDINGS.findIndex((q) => q.stand[0] === P.position.x && q.stand[1] === P.position.z);
    check(!boat.on && n >= 0 && P.pose === 'auto' && P.indoors === null && P.ashore === null && Math.abs(P.view.distance - 5) < 1e-6, 'and brings him back on to the bank, everything as it was', LANDINGS[n]?.id);
  }
  boat.out(1); P.wants.y = 1; run(5); P.position.x = 100; P.position.z = 40; run(0.1); check(!boat.on && P.indoors === null && P.position.x === 100, 'put somewhere else by the map: he is out of it, and stays there'); P.wants.y = 0;
  boat.out(1); run(1); ctx.photo = { isOpen: true }; P.wants.y = 1; const x = boat.x; run(3); check(boat.x === x, 'for a picture the boat holds still'); ctx.photo.isOpen = false; run(100); P.wants.y = 0; run(1); boat.off();
  boat.out(1); P.wants.y = 1; for (let t = 0; t < 260 && !taken.length; t += DT) { const l = (boat.x - COURSE.x) * -COURSE.dz + (boat.z - COURSE.z) * COURSE.dx, a = wrap(boat.a - Math.atan2(COURSE.dz, COURSE.dx)); P.wants.x = Math.max(-1, Math.min(1, -l * 0.05 - a * 2)); boat.update(DT); } P.wants.x = P.wants.y = 0; check(taken.length === 1 && taken[0][0] === 'course' && taken[0][1] > 100 && /^400 metres in \d:\d\d · it is in your book · E · /.test(offer.hint), 'straight down the lane: a time for the book', offer.hint);
  // the hands hold the oars, whoever rows
  const pose = new Pose(), J = RIG.at; let off = 0, leg = 9; for (const h of [0.9, 1, 1.1]) for (const eyes of [false, true]) { P.character.height = 1.75 * h; P.firstPerson = eyes; P.wants.y = 1; for (let t = 0; t < 6; t += DT) { P.wants.x = t > 3 ? 1 : 0; boat.update(DT); if (t < 1) continue; poseRow(pose); RIG.pose(pose); for (const s of [-1, 1]) { const H = s < 0 ? rowAt.left : rowAt.right, u = s < 0 ? 5 : 8, w = J[u], k = 0.075 / 0.973; off = Math.max(off, hyp(w.x - H[0] - 0.12 * s * k, w.y - H[1] - 0.35 * k - 0.022, w.z - H[2] - 0.9 * k)); leg = Math.min(leg, H[1] - J[s < 0 ? 10 : 13].y); } } }
  check(off < 0.05, 'both hands hold their oars, tall and short, all through the stroke', `${(off * 100).toFixed(1)} cm off at most`); check(leg > 0.12, 'over the knees', `${(leg * 100).toFixed(0)} cm`);
}

// ---- it costs little and leaves nothing behind ----
{
  R.start(...LANDINGS[1].out); const want = { pull: 1, turn: 0.2, hard: false }; for (let i = 0; i < 20000; i++) R.step(DT, want);
  let t = performance.now(); for (let i = 0; i < 20000; i++) R.step(DT, want); t = (performance.now() - t) / 20000; check(t < 0.05, 'a step takes no time to speak of', `${(t * 1000).toFixed(1)} µs`);
  if (globalThis.gc) { gc(); const m = process.memoryUsage().heapUsed; for (let i = 0; i < 20000; i++) R.step(DT, want); const n = process.memoryUsage().heapUsed - m; check(n < 1.6e7, 'and next to no memory', `${(n / 20000).toFixed(0)} bytes a step`); }
}

console.log(bad ? `${bad} check(s) FAILED` : 'all rowing checks passed'); process.exit(bad ? 1 : 0);

// The people in the rooms: who of src/inside-places.js is there now, drawn with the figures of the streets (src/crowd.js).
//
//   createInsiders({ inner, uniforms, player, clock, say }) -> {
//     settle(I, most)                    a building is ready: everybody who is in it at this hour takes his place (so many a call)
//     update(dt, shown, beside, mode, eye, panes)   after the camera has been aimed: the drawn ones, the changes, who looks up;
//                                         panes: the buildings whose rooms show through the glass of their front (src/glass-inside.js)
//     object, info, stats() }
//
// ONE CROWD OF ITS OWN in the scene of the inside, so that they stand in the depth of the rooms: the detailed body near by, the
// middle one and the distant one, up to three draw calls. They are paid for outdoors: while the camera is in a room the street's crowd
// shows its distant body only (setGlass in src/people.js), and a few more small things there throw no shadow (NO_SHADOW, src/interiors.js). Each person is lit by the light of his place
// (createLight().at), as the furniture is, and the sun through the windows falls on him like on the floor.
//
// NOBODY COMES OR GOES IN SIGHT. The hours turn and with them who should be there; a place changes only while its room is not
// drawn or it lies outside the picture, and never close to the player. (When the clock is set by hand everything changes at once.)
//
// Laptops belong to their people: pieces of furniture of the building (Inside.items with `off`), so they cost no draw call.
//
// Hardly anything is allocated from picture to picture: a number with a fraction that is kept in an object or handed to a function may
// get a box of its own, so those of every picture lie in typed arrays: I.spots (where to look for a place), HERE (who is drawn), N.
import * as THREE from 'three';
import { createCrowd } from './crowd.js';
import { POSE, swims } from './poses.js';
import { compileLook, randomLook } from './character.js';
import { STAY, filled, hash } from './inside-places.js';
import { talkOf } from './inside-lines.js';
import { createGames } from './inside-games.js';

export const INSIDERS = {
  most: 112,                 // drawn at once
  near: 4.5, close: 5, few: 2, // m: the detailed body up to here; no more of these than about so many, in a wide view full of people (`many`) still fewer
  middle: 16, crowded: 22, many: 55,   // m: the middle body up to here, the distant one beyond; nearer by, down to `least`, when more than so many have it
  least: 7,
  far: 48,                   // m: nobody is drawn beyond
  meet: 2.3, forget: 3.4,    // m: looks up at somebody who comes so near; does so again after he has been so far away
  glance: 3.2,               // s: for so long
  hear: 2.0,                 // m: can be talked to
  panes: 17, glass: 5000,    // behind the glass of a front, seen from the street: so many people and triangles at most, the nearest
  behind: 30, sides: 5,      // m: and no farther than this; m: one so much nearer takes the place of another
  bow: 0.85, ahead: 2.4, apart: 0.62, // m: who runs past the player leaves him so much room, from so far on; never nearer than `apart`: before that he waits
  hold: 0.7,                 // s a place must be out of sight before it changes
};
const H = INSIDERS, LOOKS = 192;
const NOBODIES = [];
const NOBODY = { near: 0, far: 0, distant: 0, trianglesNear: 0, trianglesFar: 0, trianglesDistant: 0 };
const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

/** Dressed for indoors: no hats against the cold, no helmets, no packs on the back. */
function lookFor(k, staff, sport = 0) { // sport: 1 dressed to exercise, 2 in the water
  const l = randomLook(k * 6151 + 29, { season: 0.3 });
  if (l.headwear && l.headwear.kind !== 'hijab' && (staff || l.headwear.kind !== 'cap')) delete l.headwear;
  if (l.glasses === 'shades') l.glasses = true;
  if (l.top.kind === 'puffer' || l.top.kind === 'coat') l.top = { kind: 'sweater', color: l.top.color, accent: l.top.color };
  delete l.scarf; delete l.bag; delete l.hand; delete l.headphones;
  if (staff) { l.top = { kind: 'polo', color: 0x3c3f45, accent: 0x2d3035 }; if (l.bottom.kind === 'dress' || l.bottom.kind === 'shorts') l.bottom = { kind: 'chinos', color: 0x222327 }; }
  if (sport) {
    const c = [0x2f3b57, 0x8f2f36, 0x3c3f45, 0xdedbd2, 0x3f6f8c, 0x55705c][k % 6];
    l.top = { kind: k % 5 === 0 ? 'longsleeve' : k % 5 === 1 ? 'tank' : 'tshirt', color: c, accent: c };
    l.bottom = { kind: k % 3 ? 'shorts' : 'leggings', color: k % 2 ? 0x26282d : 0x2c3550 };
    l.shoes = { color: [0xe7e5e0, 0x3c3f45, 0x3f6f8c, 0xb9bcc0][k % 4], sole: 0xeeeeea }; l.socks = 0xe7e5e0;
    delete l.glasses; delete l.headwear;
    if (l.hair.style === 'long' || l.hair.style === 'bob') l.hair.style = 'ponytail';
    if (sport === 2) { l.top = { kind: 'tank', color: [0x24365e, 0x26282d, 0x7a2730][k % 3], accent: 0x26282d }; l.headwear = { kind: 'beanie', color: [0xa8322c, 0x24365e, 0xe4e2da, 0x26282d][k % 4], pompom: false }; if (l.hair.style !== 'none') l.hair.style = 'short'; l.bottom = { kind: 'shorts', color: l.top.color }; l.shoes = { color: l.skin, sole: l.skin }; l.socks = l.skin; }
  }
  return compileLook(l);
}

export function createInsiders({ inner, uniforms, player, clock, say }) {
  const crowd = createCrowd({ capacity: H.most, lodDistance: H.near, farDistance: H.middle, maxDistance: H.far, castShadow: false, receiveShadow: true, blobShadows: false, room: { uDay: uniforms.uDay, uEve: uniforms.uEve, uAlw: uniforms.uAlw } });
  crowd.setCount(H.most);
  for (let i = 0; i < H.most; i++) crowd.setVisible(i, false);
  inner.add(crowd.object);
  const slots = new Array(H.most).fill(null), looks = new Array(LOOKS * 4).fill(null);
  const frustum = new THREE.Frustum(), m4 = new THREE.Matrix4(), ball = new THREE.Sphere(), view = { camera: null, frustum };
  const HERE = new Float64Array(H.most * 6), N = new Float64Array(9); // of a slot: x, z, floor, heading, still looks up (s), out of sight (s); N below
  const TALK_D = 0, SHARE = 1, MIDDLE = 2, MS = 3, LAST = 4, DT = 5, CLOSE = 6, STEP = 7, SECONDS = 8; N[CLOSE] = 10; N[TALK_D] = Infinity; N[SHARE] = 1; N[MIDDLE] = H.middle; N[LAST] = NaN;
  const up = [0, 0, 0], down = [0, 0, 0], light = new Float32Array(6);
  let glass = false; // rooms behind panes count too
  const shows = (I, r) => I.seen[r].on || glass && I.paned?.[r] === 1;
  const turnTo = (p, h) => { p.h = h; if (p.slot >= 0) { HERE[p.slot * 6 + 3] = h; crowd.setHeading(p.slot, h + p.heading); } }; // (who plays looks after the ball)
  let free = H.most, drawn = 0, talker = null, now = crowd.info; // now: what was drawn last

  const look = (p) => {
    const staff = p.role === 'staff', k = Math.floor(hash(p.of.seed, p.key, p.slotOf, p.other ? 34 : 31) * LOOKS) + (staff ? LOOKS : p.sport ? LOOKS * (1 + p.sport) : 0);
    return looks[k] ??= lookFor(k, staff, staff ? 0 : p.sport);
  };
  /** What he does while he is here: by the place and the time he came. */
  function choose(I, p) {
    p.slotOf = p.role === 'staff' || p.role === 'teacher' ? clock.day : Math.floor((clock.hours + p.off) / STAY) + clock.day * 40;
    const w = p.does[Math.floor(hash(p.of.seed, p.key, p.slotOf, 32) * p.does.length)];
    const lap = p.prop && (w === 'sitLaptop' || w === 'sitLap');
    p.act = w === 'sitLaptop' ? POSE.sitType : POSE[w] ?? POSE.stand;
    if (p.item) p.item.off = !lap;
  }
  function change(I, p, on) {
    p.on = on; p.folk.on = on && !p.soft && p.folk.r > 0; p.met = false; p.heading = 0;
    if (on) choose(I, p); else if (p.item) p.item.off = true;
    if (p.slot >= 0) drop(p);
  }
  function drop(p) { crowd.setVisible(p.slot, false); slots[p.slot] = null; p.slot = -1; free++; }
  function take(I, p, i) {
    if (!free) return;
    if (p.path) { p.wx = I.spots[i * 3]; p.wz = I.spots[i * 3 + 2]; p.h = p.way[p.path.length * 5 + 8]; }
    let s = 0; while (slots[s]) s++;
    slots[s] = p; p.slot = s; free--;
    if (!p.path) p.h = p.turn + Math.PI + I.data.yaw;
    const o = s * 6; HERE[o] = p.wx; HERE[o + 1] = p.wz; HERE[o + 2] = p.y0; HERE[o + 3] = p.h; HERE[o + 4] = HERE[o + 5] = 0;
    crowd.setLook(s, look(p));
    crowd.setTransform(s, p.wx, p.y, p.wz, p.h + p.heading); crowd.setSpeed(s, p.pace ?? 0); // (on a machine he runs or rides on the spot)
    crowd.setPose(s, p.act, true); crowd.setIdleTime(s, hash(p.key, 33) * 24 + clock.seconds % 960);
    I.light.at(p.room, p.x, p.y + 1.1, p.z, 0, 1, 0, up); I.light.at(p.room, p.x, p.y + 1.1, p.z, 0, -1, 0, down);
    for (let k = 0; k < 3; k++) { light[k] = up[k]; light[k + 3] = down[k] * 0.65 + up[k] * 0.35; }
    crowd.setLight(s, light);
    crowd.setVisible(s, true);
  }
  /** Whoever goes round and round (p.path: laps of the track, lengths of the pool): where he is by the clock. */
  function way(I, p) {
    const n = p.path.length, W = p.way = new Float64Array((n + 1) * 5 + 4); // behind them: how far he is behind the clock (m), how far beside his way (m), on which side of the player, his heading // (each) x, z, metres from the start, heading, room
    for (let k = 0, s = 0; k <= n; k++) {
      const a = p.path[k % n], b = p.path[(k + 1) % n], q = I.toWorld(a[0], a[1]), t = I.toWorld(b[0], b[1]);
      W[k * 5] = q[0]; W[k * 5 + 1] = q[1]; W[k * 5 + 2] = s; W[k * 5 + 3] = Math.atan2(t[0] - q[0], t[1] - q[1]) + Math.PI; W[k * 5 + 4] = a[2] ?? p.room;
      s += Math.hypot(t[0] - q[0], t[1] - q[1]);
    }
    p.leg = 0;
    if (p.path[0][3]) p.acts = p.path.map((a) => POSE[a[3]]); // (a swimmer turns at the wall)
  }
  function move(I, p, i) {
    const W = p.way, n = p.path.length, T = (n + 1) * 5, L = W[n * 5 + 2], S = I.spots;
    let at = (clock.seconds * p.pace + p.start * L - W[T]) % L; if (at < 0) at += L;
    while (W[p.leg * 5 + 2] > at) p.leg--;
    while (W[p.leg * 5 + 7] < at) p.leg++;
    const k = p.leg * 5, len = W[k + 7] - W[k + 2] || 1, t = (at - W[k + 2]) / len;
    let h = W[k + 3], x = W[k] + (W[k + 5] - W[k]) * t, z = W[k + 1] + (W[k + 6] - W[k + 1]) * t, speed = p.pace;
    { // round a corner, not on the spot
      const b = Math.min(0.5, len / 2), from = t * len, to = len - from;
      if (from < b) h -= wrap(h - W[(p.leg + n - 1) % n * 5 + 3]) * 0.5 * (1 - from / b); else if (to < b) h += wrap(W[(p.leg + 1) % n * 5 + 3] - h) * 0.5 * (1 - to / b);
    }
    if (p.folk.r > 0) { // round the player he makes a bow; where he cannot, he waits
      const P = player.position, was = W[T + 1], rx = Math.cos(h), rz = -Math.sin(h), dx = x - P.x, dz = z - P.z, along = -dx * Math.sin(h) - dz * Math.cos(h), beside = dx * rx + dz * rz, level = Math.abs(P.y - p.y0) < 1.2;
      let want = 0;
      if (level && Math.abs(along) < H.ahead && Math.abs(beside) < H.bow * 1.5) {
        if (W[T + 2] === 0) W[T + 2] = passes(I, p, beside < 0 ? -1 : 1, rx, rz);
        const q = 1 - (along / H.ahead) ** 2; want = W[T + 2] * Math.max(0, H.bow * q * q - W[T + 2] * beside);
      } else if (Math.abs(was) < 0.02) W[T + 2] = 0;
      const step = Math.max(-2.5 * N[STEP], Math.min(2.5 * N[STEP], want - was)), off = was + step, ox = S[i * 3], oz = S[i * 3 + 2];
      x += rx * off; z += rz * off;
      if (level) {
        const near = (ox - P.x) ** 2 + (oz - P.z) ** 2, late = H.apart * H.apart;
        const next = (x - P.x) ** 2 + (z - P.z) ** 2;
        if (next < late && next < near) { // not on: aside on the spot, or not at all
          W[T] += p.pace * N[STEP]; x = ox + rx * step; z = oz + rz * step; speed = Math.abs(step) > 1e-4 ? 1 : 0;
          const aside = (x - P.x) ** 2 + (z - P.z) ** 2;
          if (aside < late && aside < near) { x = ox; z = oz; speed = 0; } else W[T + 1] = off;
        } else W[T + 1] = off;
      } else W[T + 1] = off;
      if (N[STEP] > 0 && speed === p.pace) h -= 0.8 * Math.atan2(step / N[STEP], p.pace);
      const X = x - I.data.x, Z = z - I.data.z; p.folk.x = X * I.cos - Z * I.sin; p.folk.z = X * I.sin + Z * I.cos;
    }
    S[i * 3] = x; S[i * 3 + 2] = z; W[T + 3] = h; p.room = W[k + 4];
    if (p.acts) p.act = p.acts[p.leg];
    if (p.slot >= 0) { const o = p.slot * 6; HERE[o] = x; HERE[o + 1] = z; HERE[o + 3] = h; crowd.setTransform(p.slot, x, p.y, z, h); crowd.setSpeed(p.slot, speed); }
  }
  /** On which side of the player he goes by: s, unless a wall is there and none on the other side. Asked once each time they meet. */
  function passes(I, p, s, rx, rz) {
    const P = player.position, free = (k) => { const [x, z] = I.toLocal(P.x + rx * k * H.bow, P.z + rz * k * H.bow); return !I.world.resolve(x, z, p.y0, x, z, 0.25).hit && I.world.ground(x, z, p.y0 + 0.1) !== null; };
    return free(s) || !free(-s) ? s : -s;
  }
  const inSight = (I, i) => {
    if (!shows(I, I.places[i].room)) return false;
    const c = ball.center, S = I.spots; c.x = S[i * 3]; c.y = S[i * 3 + 1]; c.z = S[i * 3 + 2]; ball.radius = 1.15;
    return frustum.intersectsSphere(ball);
  };

  /** most: so many now; true once all have. */
  function settle(I, most = Infinity) {
    const from = I.settled ?? 0, to = Math.min(I.places.length, from + most), S = I.setting ??= new Float64Array(I.places.length * 3); let k = from * 3;
    for (let i = from; i < to; i++) { const p = I.places[i]; p.slot = -1; p.due = 0; [p.wx, p.wz] = I.toWorld(p.x, p.z); S[k++] = p.wx; S[k++] = swims(p.act ?? POSE[p.does[0]]) ? p.y : p.y + 0.9; S[k++] = p.wz; change(I, p, filled(p, clock.day, clock.hours)); if (p.path) way(I, p); }
    I.settled = to; if (to < I.places.length) return false;
    I.settled = 0; I.spots = S; I.setting = null; I.turn = 0;
    return true;
  }

  /** The pose of somebody who is drawn: his work, a word with his neighbour, a look at the player. */
  function live(p) {
    const P = player.position, dt = N[DT], o = p.slot * 6, dx = P.x - HERE[o], dz = P.z - HERE[o + 1], d = Math.sqrt(dx * dx + dz * dz), level = Math.abs(P.y - HERE[o + 2]) < 1.2;
    if (d > H.forget || !level) p.met = false;
    else if (d < H.meet && !p.met) { p.met = true; HERE[o + 4] = p.of.kind !== 'church' ? H.glance : 0; }
    if (HERE[o + 4] > 0) HERE[o + 4] -= dt;
    let pose = p.act, to = 0;
    if (p.pace !== undefined) { if (p.posed !== p.slot || pose !== p.pose) { crowd.setPose(p.slot, pose, p.posed !== p.slot); p.pose = pose; p.posed = p.slot; } return; } // busy
    const talking = pose === POSE.sitTalk || pose === POSE.talk, mate = p.mate?.on ? p.mate : null;
    if (talking && !mate) pose = p.seat ? (p.table ? POSE.sitTable : POSE.sit) : POSE.stand;
    else if (mate && (talking || mate.act === POSE.sitTalk && mate.mate === p && (p.act === POSE.sit || p.act === POSE.sitTable || p.act === POSE.sitDrink))) {
      // one speaks, the other listens, and after a while the other way round
      const first = p.key < mate.key || p.key === mate.key && talking, speaks = (Math.floor((clock.seconds + p.off * 90) / 9) % 2 === 0) === first;
      if (p.seat) { const a = wrap(Math.atan2(mate.x - p.x, mate.z - p.z) - p.turn); pose = speaks && talking ? POSE.sitTalk : headed(a, p.table); } else pose = speaks ? POSE.talk : POSE.stand;
    }
    if (HERE[o + 4] > 0 || talker === p) {
      const a = wrap(Math.atan2(-dx, -dz) - HERE[o + 3]);
      if (p.seat) { if (Math.abs(a) < 1.9) pose = headed(a, p.table); } else {
        to = Math.max(-1.1, Math.min(1.1, a));
        if (pose === POSE.work || pose === POSE.phone) pose = POSE.stand;
      }
    }
    if (!p.seat && Math.abs(to - p.heading) > 1e-3) { p.heading += (to - p.heading) * Math.min(1, dt * 4); crowd.setHeading(p.slot, p.h + p.heading); }
    if (pose !== p.pose || p.posed !== p.slot) { crowd.setPose(p.slot, pose, p.posed !== p.slot); p.pose = pose; p.posed = p.slot; }
    if (level && d < H.hear && d < N[TALK_D] && p.talk) { N[TALK_D] = d; talker = p; }
  }
  const headed = (a, table) => (table ? (a > 0.35 ? POSE.sitLookL : a < -0.35 ? POSE.sitLookR : POSE.sitLook) : a > 0.35 ? POSE.sitRestL : a < -0.35 ? POSE.sitRestR : POSE.sitRest);

  /** The drawn one farthest from (x, z), if he is `sides` farther than d. */
  function farthest(x, z, d) {
    let best = null, most = (d + H.sides) ** 2;
    for (let s = 0; s < H.most; s++) if (slots[s]) { const e = (HERE[s * 6] - x) ** 2 + (HERE[s * 6 + 1] - z) ** 2; if (e > most) { most = e; best = slots[s]; } }
    return best;
  }
  function update(dt, shown, beside, mode, eye, panes = NOBODIES) {
    const t0 = performance.now(), street = mode !== 'inside', only = mode === 'none', few = street ? H.panes : H.most;
    glass = street && panes.length > 0;
    let come = street ? 2 : H.most; // (each asks for the light of his place, which takes a moment)
    if (only && !glass) { if (free < H.most) for (let s = 0; s < H.most; s++) if (slots[s]) drop(slots[s]); crowd.object.visible = false; now = NOBODY; drawn = 0; talker = null; N[TALK_D] = Infinity; N[LAST] = clock.hours; return; }
    crowd.object.visible = true;
    frustum.setFromProjectionMatrix(m4.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
    const gone = Math.abs(clock.hours - N[LAST]), jumped = gone > 0.3 && gone < 23.7; N[LAST] = clock.hours; N[DT] = dt; N[STEP] = Math.min(0.1, Math.max(0, clock.seconds - N[SECONDS])); N[SECONDS] = clock.seconds;
    const P = player.position, spoke = talker;
    talker = null; N[TALK_D] = Infinity;
    for (let s = 0; s < H.most; s++) { const p = slots[s]; if (p && !(p.in === shown || beside.includes(p.in) || glass && panes.includes(p.in))) drop(p); }
    const cx = eye.matrixWorld.elements[12], cz = eye.matrixWorld.elements[14];
    const more = glass ? panes.length : 0, all = beside.length;
    for (let k = -1; k < all + more; k++) {
      const I = k < 0 ? shown : k < all ? beside[k] : panes[k - all];
      if (!I || k >= all && (I === shown || beside.includes(I))) continue;
      const L = I.places, S = I.spots, reach = street ? H.behind * H.behind : H.far * H.far;
      if (!L?.length || !S) continue; // (or not settled yet)
      if (jumped) { for (let i = 0; i < L.length; i++) { const on = filled(L[i], clock.day, clock.hours); if (on !== L[i].on) change(I, L[i], on); } }
      for (let i = 0; i < L.length; i++) {
        const p = L[i];
        if (p.path && p.on) move(I, p, i);
        if (!p.on || !shows(I, p.room)) { if (p.slot >= 0) drop(p); continue; }
        const ex = S[i * 3] - cx, ez = S[i * 3 + 2] - cz, sees = ex * ex + ez * ez < reach && inSight(I, i);
        if (p.slot >= 0) { const o = p.slot * 6 + 5; if (sees) HERE[o] = 0; else if ((HERE[o] += dt) > 1) { drop(p); continue; } } else if (sees && come > 0) {
          come--;
          if (H.most - free >= few) { const q = farthest(cx, cz, Math.sqrt(ex * ex + ez * ez)); if (!q) continue; drop(q); }
          p.in = I; take(I, p, i); p.posed = -1;
        }
        if (p.slot >= 0) live(p);
      }
      if (I.games === undefined) I.games = createGames(I); // the balls on the courts
      if (I.games) for (const g of I.games) if (shows(I, g.room)) g.play(clock.seconds, N[STEP], turnTo);
      // the hour goes on: a few places at a time, where nobody sees it
      for (let n = Math.min(12, L.length); n > 0; n--) {
        const i = I.turn = (I.turn + 1) % L.length, p = L[i], on = filled(p, clock.day, clock.hours);
        if (on === p.on || p.slot >= 0) { p.due = 0; continue; }
        if (inSight(I, i) || (S[i * 3] - P.x) ** 2 + (S[i * 3 + 2] - P.z) ** 2 < 4 && Math.abs(P.y - p.y0) < 2) { p.due = 0; continue; }
        if (!p.due) p.due = clock.seconds; else if (clock.seconds - p.due > H.hold) { change(I, p, on); p.due = 0; }
      }
    }
    if (only) { talker = null; N[TALK_D] = Infinity; } // nobody hears one through the glass
    if (spoke !== talker && talker) HERE[talker.slot * 6 + 4] = Math.max(HERE[talker.slot * 6 + 4], 0.6);
    const most = drawn > H.many ? H.few : H.close;
    if (now.near > most) N[SHARE] = Math.max(0.3, N[SHARE] - dt * 0.5); else if (now.near < most - 2 || now.near === 0) N[SHARE] = Math.min(1, N[SHARE] + dt * 0.25);
    crowd.setCloseUp(street ? 0 : N[SHARE]); // from the street: two levels of detail at most
    if (now.far * now.trianglesFar + now.distant * now.trianglesDistant > H.glass) N[CLOSE] = Math.max(3, N[CLOSE] - dt * 8); else if (now.far * now.trianglesFar + now.distant * now.trianglesDistant < H.glass * 0.75) N[CLOSE] = Math.min(10, N[CLOSE] + dt * 2);
    if (now.far > H.crowded) N[MIDDLE] = Math.max(H.least, N[MIDDLE] - dt * 8); else if (now.far < H.crowded - 8) N[MIDDLE] = Math.min(H.middle, N[MIDDLE] + dt * 2);
    crowd.setMiddle(street ? N[CLOSE] : N[MIDDLE]);
    view.camera = eye;
    api.overlay?.(dt); // who has been run into (src/falls.js)
    crowd.update(dt, view);
    now = crowd.info; drawn = now.near + now.far + now.distant;
    N[MS] += (performance.now() - t0 - N[MS]) * 0.05;
  }

  player.setInteract?.({
    get hint() { return talker ? talkOf(talker)?.hint ?? '' : ''; },
    get distance() { return N[TALK_D]; },
    act() {
      const t = talker && talkOf(talker); if (!t) return false;
      HERE[talker.slot * 6 + 4] = 6;
      say()?.({ who: t.who, line: t.lines[t.at++ % t.lines.length] }, talker.wx, talker.wz, H.hear);
      return true;
    },
  });

  const api = {
    settle, update, object: crowd.object, crowd, slots, overlay: null,
    get talker() { return talker; },
    get info() { const c = now; return { drawn, near: c.near, far: c.far, distant: c.distant, ms: N[MS], tris: c.near * c.trianglesNear + c.far * c.trianglesFar + c.distant * c.trianglesDistant }; },
    stats: () => `${drawn} people in the rooms (${now.near} near, ${now.far} middle), ${N[MS].toFixed(2)} ms`,
  };
  return api;
}

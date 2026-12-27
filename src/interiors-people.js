// The people in the rooms: who of src/inside-places.js is there now, drawn with the figures of the streets (src/crowd.js).
//
//   createInsiders({ inner, uniforms, player, clock, say }) -> {
//     settle(I)                          a building is ready: everybody who is in it at this hour takes his place
//     update(dt, shown, beside, mode, eye)     after the camera has been aimed: the drawn ones, the changes, who looks up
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
// Nothing is allocated from picture to picture.
import * as THREE from 'three';
import { createCrowd } from './crowd.js';
import { POSE } from './poses.js';
import { compileLook, randomLook } from './character.js';
import { STAY, filled, hash } from './inside-places.js';
import { talkOf } from './inside-lines.js';

export const INSIDERS = {
  most: 112,                 // drawn at once
  near: 4.5, close: 5, few: 2, // m: the detailed body up to here; no more of these than about so many, in a wide view full of people (`many`) still fewer
  middle: 16, crowded: 22, many: 55,   // m: the middle body up to here, the distant one beyond; nearer by, down to `least`, when more than so many have it
  least: 7,
  far: 48,                   // m: nobody is drawn beyond
  meet: 2.3, forget: 3.4,    // m: looks up at somebody who comes so near; does so again after he has been so far away
  glance: 3.2,               // s: for so long
  hear: 2.0,                 // m: can be talked to
  hold: 0.7,                 // s a place must be out of sight before it changes
};
const H = INSIDERS, LOOKS = 192;
const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

/** Dressed for indoors: no hats against the cold, no helmets, no packs on the back. */
function lookFor(k, staff) {
  const l = randomLook(k * 6151 + 29, { season: 0.3 });
  if (l.headwear && l.headwear.kind !== 'hijab' && (staff || l.headwear.kind !== 'cap')) delete l.headwear;
  if (l.glasses === 'shades') l.glasses = true;
  if (l.top.kind === 'puffer' || l.top.kind === 'coat') l.top = { kind: 'sweater', color: l.top.color, accent: l.top.color };
  delete l.scarf; delete l.bag; delete l.hand; delete l.headphones;
  if (staff) { l.top = { kind: 'polo', color: 0x3c3f45, accent: 0x2d3035 }; if (l.bottom.kind === 'dress' || l.bottom.kind === 'shorts') l.bottom = { kind: 'chinos', color: 0x222327 }; }
  return compileLook(l);
}

export function createInsiders({ inner, uniforms, player, clock, say }) {
  const crowd = createCrowd({ capacity: H.most, lodDistance: H.near, farDistance: H.middle, maxDistance: H.far, castShadow: false, receiveShadow: true, blobShadows: false, room: { uDay: uniforms.uDay, uEve: uniforms.uEve, uAlw: uniforms.uAlw } });
  crowd.setCount(H.most);
  for (let i = 0; i < H.most; i++) crowd.setVisible(i, false);
  inner.add(crowd.object);
  const slots = new Array(H.most).fill(null), looks = new Array(LOOKS * 2).fill(null);
  const frustum = new THREE.Frustum(), m4 = new THREE.Matrix4(), ball = new THREE.Sphere(), view = { camera: null, frustum };
  const up = [0, 0, 0], down = [0, 0, 0], light = new Float32Array(6);
  let free = H.most, turn = 0, last = NaN, share = 1, drawn = 0, talker = null, talkD = Infinity, ms = 0, middle = H.middle;

  const look = (p) => {
    const staff = p.role === 'staff', k = Math.floor(hash(p.of.seed, p.key, p.slotOf, 31) * LOOKS) + (staff ? LOOKS : 0);
    return looks[k] ??= lookFor(k, staff);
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
    p.on = on; p.folk.on = on && !p.soft; p.looks = 0; p.met = false; p.heading = 0;
    if (on) choose(I, p); else if (p.item) p.item.off = true;
    if (p.slot >= 0) drop(p);
  }
  function drop(p) { crowd.setVisible(p.slot, false); slots[p.slot] = null; p.slot = -1; free++; }
  function take(I, p) {
    if (!free) return;
    let s = 0; while (slots[s]) s++;
    slots[s] = p; p.slot = s; free--;
    const [x, z] = I.toWorld(p.x, p.z);
    p.wx = x; p.wz = z; p.h = p.turn + Math.PI + I.data.yaw;
    crowd.setLook(s, look(p));
    crowd.setTransform(s, x, p.y, z, p.h + p.heading); crowd.setSpeed(s, 0);
    crowd.setPose(s, p.act, true); crowd.setIdleTime(s, hash(p.key, 33) * 24 + clock.seconds % 960);
    I.light.at(p.room, p.x, p.y + 1.1, p.z, 0, 1, 0, up); I.light.at(p.room, p.x, p.y + 1.1, p.z, 0, -1, 0, down);
    for (let k = 0; k < 3; k++) { light[k] = up[k]; light[k + 3] = down[k] * 0.65 + up[k] * 0.35; }
    crowd.setLight(s, light);
    crowd.setVisible(s, true);
  }
  const inSight = (I, p) => {
    if (!I.seen[p.room].on) return false;
    if (p.slot < 0) { const w = I.toWorld(p.x, p.z); p.wx = w[0]; p.wz = w[1]; }
    ball.center.set(p.wx, p.y + 0.9, p.wz); ball.radius = 1.15;
    return frustum.intersectsSphere(ball);
  };

  function settle(I) {
    for (const p of I.places) { p.slot = -1; p.wx = p.wz = p.away = 0; change(I, p, filled(p, clock.day, clock.hours)); }
    I.turn = 0;
  }

  /** The pose of somebody who is drawn: his work, a word with his neighbour, a look at the player. */
  function live(I, p, dt, px, py, pz) {
    const dx = px - p.wx, dz = pz - p.wz, d = Math.hypot(dx, dz), level = Math.abs(py - p.y0) < 1.2;
    if (d > H.forget || !level) p.met = false;
    else if (d < H.meet && !p.met) { p.met = true; p.looks = p.of.kind !== 'church' ? H.glance : 0; }
    if (p.looks > 0) p.looks -= dt;
    let pose = p.act, to = 0;
    const talking = pose === POSE.sitTalk || pose === POSE.talk, mate = p.mate?.on ? p.mate : null;
    if (talking && !mate) pose = p.seat ? (p.table ? POSE.sitTable : POSE.sit) : POSE.stand;
    else if (mate && (talking || mate.act === POSE.sitTalk && mate.mate === p && (p.act === POSE.sit || p.act === POSE.sitTable || p.act === POSE.sitDrink))) {
      // one speaks, the other listens, and after a while the other way round
      const first = p.key < mate.key || p.key === mate.key && talking, speaks = (Math.floor((clock.seconds + p.off * 90) / 9) % 2 === 0) === first;
      if (p.seat) { const a = wrap(Math.atan2(mate.x - p.x, mate.z - p.z) - p.turn); pose = speaks && talking ? POSE.sitTalk : headed(a, p.table); } else pose = speaks ? POSE.talk : POSE.stand;
    }
    if (p.looks > 0 || talker === p) {
      const a = wrap(Math.atan2(-dx, -dz) - p.h);
      if (p.seat) { if (Math.abs(a) < 1.9) pose = headed(a, p.table); } else {
        to = Math.max(-1.1, Math.min(1.1, a));
        if (pose === POSE.work || pose === POSE.phone) pose = POSE.stand;
      }
    }
    if (!p.seat && Math.abs(to - p.heading) > 1e-3) { p.heading += (to - p.heading) * Math.min(1, dt * 4); crowd.setHeading(p.slot, p.h + p.heading); }
    if (pose !== p.pose || p.posed !== p.slot) { crowd.setPose(p.slot, pose, p.posed !== p.slot); p.pose = pose; p.posed = p.slot; }
    if (level && d < H.hear && d < talkD && p.talk && !p.soft) { talkD = d; talker = p; }
  }
  const headed = (a, table) => (table ? (a > 0.35 ? POSE.sitLookL : a < -0.35 ? POSE.sitLookR : POSE.sitLook) : a > 0.35 ? POSE.sitRestL : a < -0.35 ? POSE.sitRestR : POSE.sitRest);

  function update(dt, shown, beside, mode, eye) {
    const t0 = performance.now();
    if (mode === 'none') { if (free < H.most) for (let s = 0; s < H.most; s++) if (slots[s]) drop(slots[s]); crowd.object.visible = false; talker = null; talkD = Infinity; last = clock.hours; return; }
    crowd.object.visible = true;
    frustum.setFromProjectionMatrix(m4.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
    const jumped = Math.abs(clock.hours - last) > 0.3 && Math.abs(clock.hours - last) < 23.7; last = clock.hours;
    const P = player.position, spoke = talker;
    talker = null; talkD = Infinity;
    for (let s = 0; s < H.most; s++) { const p = slots[s]; if (p && !(p.in === shown || beside.includes(p.in))) drop(p); }
    const cx = eye.matrixWorld.elements[12], cz = eye.matrixWorld.elements[14];
    for (let k = -1; k < beside.length; k++) {
      const I = k < 0 ? shown : beside[k], L = I.places;
      if (!L?.length) continue;
      if (jumped) { for (let i = 0; i < L.length; i++) { const on = filled(L[i], clock.day, clock.hours); if (on !== L[i].on) change(I, L[i], on); } }
      for (let i = 0; i < L.length; i++) {
        const p = L[i];
        if (!p.on || !I.seen[p.room].on) { if (p.slot >= 0) drop(p); continue; }
        const sees = inSight(I, p) && Math.hypot(p.wx - cx, p.wz - cz) < H.far;
        if (sees) p.away = 0; else if ((p.away += dt) > 1 && p.slot >= 0) { drop(p); continue; }
        if (sees && p.slot < 0) { p.in = I; take(I, p); p.posed = -1; }
        if (p.slot >= 0) live(I, p, dt, P.x, P.y, P.z);
      }
      // the hour goes on: a few places at a time, where nobody sees it
      for (let n = Math.min(12, L.length); n > 0; n--) {
        const p = L[I.turn = (I.turn + 1) % L.length], on = filled(p, clock.day, clock.hours);
        if (on === p.on || p.slot >= 0) { p.due = 0; continue; }
        if (inSight(I, p) || Math.hypot(p.wx - P.x, p.wz - P.z) < 2 && Math.abs(P.y - p.y0) < 2) { p.due = 0; continue; }
        if (!p.due) p.due = clock.seconds; else if (clock.seconds - p.due > H.hold) { change(I, p, on); p.due = 0; }
      }
    }
    if (spoke !== talker && talker) talker.looks = Math.max(talker.looks, 0.6);
    const most = drawn > H.many ? H.few : H.close;
    if (crowd.info.near > most) share = Math.max(0.3, share - dt * 0.5); else if (crowd.info.near < most - 2 || crowd.info.near === 0) share = Math.min(1, share + dt * 0.25);
    const door = mode === 'door'; // through an open door from the street: one level of detail, one draw call
    crowd.setCloseUp(door ? 0 : share);
    if (crowd.info.far > H.crowded) middle = Math.max(H.least, middle - dt * 8); else if (crowd.info.far < H.crowded - 8) middle = Math.min(H.middle, middle + dt * 2);
    crowd.setMiddle(door ? Infinity : middle);
    view.camera = eye;
    crowd.update(dt, view);
    const c = crowd.info; drawn = c.near + c.far + c.distant;
    ms += (performance.now() - t0 - ms) * 0.05;
  }

  player.setInteract?.({
    get hint() { return talker ? talkOf(talker)?.hint ?? '' : ''; },
    get distance() { return talkD; },
    act() {
      const t = talker && talkOf(talker); if (!t) return false;
      talker.looks = 6;
      say()?.({ who: t.who, line: t.lines[t.at++ % t.lines.length] }, talker.wx, talker.wz, H.hear);
      return true;
    },
  });

  return {
    settle, update, object: crowd.object, crowd,
    get talker() { return talker; },
    get info() { const c = crowd.info; return { drawn, near: c.near, far: c.far, distant: c.distant, ms, tris: c.near * c.trianglesNear + c.far * c.trianglesFar + c.distant * c.trianglesDistant }; },
    stats: () => `${drawn} people in the rooms (${crowd.info.near} near, ${crowd.info.far} middle), ${ms.toFixed(2)} ms`,
  };
}

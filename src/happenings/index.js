// Things going on around the campus: club tables, small concerts, whatever src/happenings/all.js lists. How to write one:
// docs/happenings.md. This file runs them: it knows which are open (clock.hours, clock.day), sets up those near the player,
// draws their things (all in one batch) and their people (with everybody else's, in the crowd of src/people.js), keeps
// others out of their way, and lets the player talk to them (E).
//
//   createHappenings(ctx, { people, events? }) -> { update(dt, ctx), stats(), list() }
//     before people.update() in the frame (src/main.js), after createPeople() and before addStreetSolids() (src/world-start.js)
//   list() -> [{ id, title, x, z, open, here }]      here: set up now
//
// Far from everything nothing runs but one look at the clock for each event. An event is set up when the player comes
// within NEAR m of it; where he cannot see it, at once. In sight its people walk in by the event's `way`, its things are put up
// one by one, and at the end the same backwards. While ?t= holds the clock everything is simply there.
// Walkers go round what stands (people.setStanding) and who moves (people.setMovers); the player is stopped by all of it
// (ctx.obstacles). Nothing is allocated from picture to picture.
import { cue } from '../sound-cue.js';
import * as THREE from 'three';
import { atOnce, eachOf } from '../baked.js';
import { EVENTS } from './all.js';
import { nowInYear } from '../season-choice.js';
import { createKit, Parts, postsOf, solidsOf } from './kit.js';
import { layPictures, sheetSteps } from './sheet.js';
import { createPocket } from './pocket.js';
import { createContact } from './contact.js';
import { meltBeforeLens } from '../lens-way.js';
import { KIND } from '../obstacles.js';
import { PEOPLE } from '../people-sim.js';
import { POSE } from '../poses.js';
import { compileLook, randomLook } from '../character.js';

export const HAPPENINGS = {
  making: 3,                     // ms a picture for the shapes of what is set up, one shape at least
  near: 190, leave: 220,         // m from the event's circle: set up, taken away
  thingFar: 210, smallFar: 45,   // m: things are drawn up to here, small ones up to there
  meet: 6.5, talkAt: 3.2,        // m: a host waves at who comes so near; turns and talks to who stands so near
  waves: 2.4,                    // s
  walk: 1.35,                    // m/s, coming and going
  putUp: 0.5, apart: 0.22,       // s: a thing takes to be put up; between one and the next
  instances: 640, vertices: 90_000, // of the batch at the start; it grows when that is too little
  body: 0.25,                    // m
};
const HERE = 1, COMING = 2, GOING = 3; // what somebody of an event is doing
const hyp = (x, z) => Math.sqrt(x * x + z * z);
const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const of = (v, day) => (typeof v === 'function' ? v(day) : v) ?? [];

/** Everything an event is on one day, without drawing it. y: (x, z) -> the height of the ground. Pure; the tests ask it too. */
export function planOf(ev, day) {
  const kit = createKit(day);
  ev.props?.(kit, day);
  return { things: kit.things, people: of(ev.people, day), talk: of(ev.talk, day) };
}
/** Discs where nobody else stands about: the event's own word, else round all it has in a week. */
export function keepOf(ev) {
  if (ev.keep) return ev.keep.map((k) => [k.x, k.z, k.r]);
  const seen = new Map(), put = (x, z, r) => seen.set(`${x.toFixed(1)},${z.toFixed(1)}`, [x, z, r]);
  for (let day = 0; day < 7; day++) {
    if (!openOn(ev, day)) continue;
    const p = planOf(ev, day);
    for (const t of p.things) for (const [x, z, r] of postsOf(t)) put(x, z, r + 0.3);
    for (const q of p.people) put(q.x, q.z, 0.5);
  }
  return [...seen.values()];
}
export const openOn = (ev, day) => { for (let h = 0; h < 24; h += 0.25) if (ev.open(h, day)) return true; return false; };

const COLD = nowInYear().cold > 1, WARM = { tshirt: 'hoodie', tee: 'hoodie', tank: 'hoodie', polo: 'sweater', raglan: 'sweater', longsleeve: 'hoodie', shorts: 'joggers', skirt: 'leggings' };
/** The same clothes with sleeves and legs, in the same colours. */
const inWinter = (look) => { if (!COLD || !look) return look; const l = { ...look }; for (const k of ['top', 'bottom']) if (WARM[l[k]?.kind]) l[k] = { ...l[k], kind: WARM[l[k].kind] }; return l; };

export const createHappenings = (ctx, o) => atOnce(happeningSteps(ctx, o));
/** The same, for inSteps() (src/baked.js). */
export function* happeningSteps(ctx, { people, events = EVENTS } = {}) {
  const H = HAPPENINGS, { crowd, places, guests } = people;
  const lay = layPictures(events);
  const all = events.map((ev) => ({ ev, y: places.groundY(ev.at.x, ev.at.z), on: false, day: -1, things: [], folk: [], talk: [], dist: Infinity, since: 0, closing: false, asked: null, heard: false, times: 0 }));

  // ---- the batch -----------------------------------------------------------------------------------------------
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, map: yield* sheetSteps(lay) });
  yield;
  const uNight = { value: 0 };
  material.onBeforeCompile = (sh) => { // a colour's fourth number: 1 plain, less: how much of it shines by itself after dark
    sh.uniforms.uNight = uNight; meltBeforeLens(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += (1.0 - clamp(vColor.a, 0.0, 1.0)) * uNight * 1.6 * diffuseColor.rgb;');
  };
  let room = H.vertices, used = 0, inUse = 0, spoilt = 0;
  const batch = new THREE.BatchedMesh(H.instances, room, 0, material);
  batch.userData.grows = true; // (src/let-go.js)
  batch.name = 'happenings'; batch.sortObjects = false; batch.frustumCulled = false; batch.perObjectFrustumCulled = true;
  batch.castShadow = batch.receiveShadow = true; batch.userData.shadowSeen = true;
  ctx.scene.add(batch);
  const contact = createContact(ctx.scene);
  const shapes = new Map(); // key -> { id, n, uses }
  function shapeOf(ev, t, simple = false) {
    const key = t.key ? `${ev.id}/${t.key}${simple ? '/simple' : ''}` : null, had = key ? shapes.get(key) : null;
    if (had) { had.uses++; return had; }
    const p = new Parts(lay, ev.id); p.simple = simple; t.make(p);
    const n = p.pos.length / 3, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(p.nor, (v) => Math.round(v * 127)), 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(Uint16Array.from(p.col, (v) => Math.round(v * 65535)), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(p.uv), 2));
    if (used + n > room && spoilt) { batch.optimize(); used -= spoilt; spoilt = 0; }
    if (used + n > room) { while (used + n > room) room = Math.ceil(room * 1.5); batch.setGeometrySize(room, 0); }
    const s = { id: batch.addGeometry(g), n, uses: 1, key };
    used += n; g.dispose();
    if (key) shapes.set(key, s);
    return s;
  }
  shapeOf({ id: '' }, { key: 'none', make: (p) => p.tri([0, 0, 0], [0.01, 0, 0], [0, 0, 0.01], 0, 0) }); // (so that its shader can be made while the game loads)
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E3 = new THREE.Euler(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3();
  function place(o) {
    if (o.bone) { batch.setMatrixAt(o.inst, o.up < 1 ? M.copy(o.bone).scale(S3.setScalar(Math.max(0.001, o.up))) : o.bone); return; }
    E3.set(o.rx, o.h, o.rz, 'YXZ'); const s = Math.max(0.001, o.up);
    batch.setMatrixAt(o.inst, M.compose(P3.set(o.x, o.y, o.z), Q.setFromEuler(E3), S3.set(0.3 + 0.7 * s, s, (0.3 + 0.7 * s) * o.long)));
  }

  /** A cloth on a sloping lawn lies as the ground does. */
  function layOut(o) {
    const s = Math.sin(o.h) * 0.5, c = Math.cos(o.h) * 0.5;
    o.rx = -Math.atan(groundY(o.x + s, o.z + c) - groundY(o.x - s, o.z - c)); o.rz = Math.atan(groundY(o.x + c, o.z - s) - groundY(o.x - c, o.z + s));
  }

  // ---- slots of the crowd ------------------------------------------------------------------------------------------
  const freeSlots = []; for (let i = guests.most - 1; i >= 0; i--) freeSlots.push(guests.first + i);
  const groundY = (x, z) => places.groundY(x, z);
  /** The ground under a thing or a person, asked for again only when it has moved: the question is dear (src/streets/decks.js). */
  const under = (o) => { const dx = o.x - o.gx, dz = o.z - o.gz; if (!(dx * dx + dz * dz < 0.0144)) { o.gx = o.x; o.gz = o.z; o.gy = groundY(o.x, o.z); } return o.gy; };
  const lookOf = (ev, day, i, p) => { const l = randomLook(hash(p.as ?? `${ev.id}/${day}/${i}`) + (p.look?.seed ?? 0)); return compileLook({ ...l, ...(p.role === 'host' ? { bag: null, hand: null, headphones: null } : null), ...inWinter(p.look) }); }; // (who looks after a table has put his things down)
  /** His place is x, z now: who is moved by step() comes to where that has him, and leaves from there. */
  function leadTo(f, x, z) { const w = f.way; w.pts[0][0] = x; w.pts[0][1] = z; if (w.pts.length < 2) return; const more = hyp(w.pts[1][0] - x, w.pts[1][1] - z) - w.sum[1]; for (let k = 1; k < w.sum.length; k++) w.sum[k] += more; w.long += more; f.gone += more; }
  /** The way in for somebody: from the end of the event's `way` to his place; lengths added up. */
  function wayOf(ev, p) { const pts = [[p.x, p.z], ...(p.way ?? ev.way ?? [])], sum = [0]; for (let i = 1; i < pts.length; i++) sum.push(sum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, sum, long: sum[sum.length - 1] }; }

  // ---- setting up and taking down ----------------------------------------------------------------------------------
  const seen = (x, y, z, r) => (ctx.culling?.sphereVisible ? ctx.culling.sphereVisible(x, y + 0.9, z, r, 150) : false);
  const inSight = (e) => e.dist < 130 && seen(e.ev.at.x, 0.6 + e.y, e.ev.at.z, e.ev.at.r + 2);
  /** The shapes of an event's things, some every picture until `end`: making them all takes too long for one. True: all are there. */
  function makeShapes(e, end) {
    const day = ctx.clock.day ?? 3;
    if (e.next && e.next.day !== day) forgetShapes(e);
    const n = e.next ??= { day, plan: planOf(e.ev, day), shapes: [], quick: false };
    while (n.shapes.length < n.plan.things.length) { const t = n.plan.things[n.shapes.length], s = shapeOf(e.ev, t); n.shapes.push(s); if (t.fine && !s.simple) s.simple = shapeOf(e.ev, t, true); // (kept as long as the fine one)
      if (performance.now() > end) break; }
    return n.shapes.length === n.plan.things.length;
  }
  function letGo(shape) { if (--shape.uses === 0) { if (shape.simple) { letGo(shape.simple); shape.simple = null; } batch.deleteGeometry(shape.id); spoilt += shape.n; if (shape.key) shapes.delete(shape.key); } }
  function forgetShapes(e) { for (const s of e.next.shapes) letGo(s); e.next = null; }
  function setUp(e, atOnce) {
    const { day, plan, shapes: made } = e.next; e.next = null;
    e.on = true; e.closing = false; e.day = day; e.since = 0; e.talk = plan.talk; e.asked = new Float64Array(Math.max(1, plan.talk.length)).fill(-1e9); e.told = new Int32Array(Math.max(1, plan.talk.length));
    e.things = plan.things.map((t, i) => {
      const shape = made[i], y0 = t.y + groundY(t.x, t.z);
      if (inUse >= batch.maxInstanceCount) batch.setInstanceCount(Math.ceil(inUse * 1.5));
      const o = { t, shape, inst: batch.addInstance(shape.id), x: t.x, y: y0, z: t.z, gx: NaN, gz: NaN, gy: 0.5, h: t.h, rx: 0, rz: 0, long: 1, up: atOnce ? 1 : 0, wait: i * H.apart, far: t.far ?? (t.small ? H.smallFar : H.thingFar), shown: true, bone: null, fine: true, solids: t.moves ? [] : solidsOf(t) };
      if (t.lies) layOut(o);
      inUse++; place(o); return o;
    });
    e.folk = plan.people.map((p, i) => {
      const slot = freeSlots.pop(); if (slot === undefined) return null;
      crowd.setLook(slot, lookOf(e.ev, day, i, p));
      const way = wayOf(e.ev, p), y = p.y ?? null;
      return { p, slot, way, x: p.x, z: p.z, gx: NaN, gz: NaN, gy: 0.5, y, h: p.h, pose: POSE[p.pose] ?? POSE.stand, speed: 0, is: atOnce || way.long === 0 ? HERE : COMING, gone: atOnce ? 0 : way.long + i * 1.1, host: p.role === 'host', met: -1, far: false, shown: false, vx: 0, vz: 0, turned: p.h };
    }).filter(Boolean);
    if (!atOnce) { let first = Infinity; for (const g of e.folk) if (!g.p.moves) first = Math.min(first, g.gone / H.walk); if (first < Infinity) for (const o of e.things) o.wait += first; } // nothing is put up before somebody is there to do it
    e.alone = !atOnce && e.folk.length > 0 && e.folk.every((f) => f.p.moves); // (where all of them move, nobody knows beforehand when the first is there)
    stand();
  }
  function takeDown(e) {
    for (const o of e.things) { batch.deleteInstance(o.inst); inUse--; letGo(o.shape); }
    for (const f of e.folk) { crowd.setVisible(f.slot, false); f.shown = false; freeSlots.push(f.slot); } // (who still answers a greeting sees by it that they are gone: src/wave-back.js)
    e.things = []; e.folk = []; e.talk = []; e.on = e.closing = false;
    stand();
  }
  /** Tell the simulation what stands in the way. Only when something is set up or taken away. */
  function stand() {
    const out = [];
    for (const e of all) if (e.on) {
      for (const o of e.things) if (!o.t.moves) for (const [x, z, r] of postsOf(o.t)) out.push(x, z, r, groundY(x, z));
      for (const f of e.folk) if (!f.p.moves) out.push(f.p.x, f.p.z, H.body, groundY(f.p.x, f.p.z));
    }
    people.setStanding(Float32Array.from(out));
  }
  const movers = new Float64Array(1 + PEOPLE.movers * 4);
  const addMover = (x, z, vx, vz) => { if (movers[0] >= PEOPLE.movers) return; const o = 1 + movers[0]++ * 4; movers[o] = x; movers[o + 1] = z; movers[o + 2] = vx; movers[o + 3] = vz; };
  people.setMovers(movers);
  const keep = []; yield* eachOf(all, 4, (e) => { keep.push(...keepOf(e.ev)); });
  people.setKeep(Float32Array.from(keep.flat()));

  // ---- what an event's step() writes to ------------------------------------------------------------------------------
  let cur = null, stepDt = 0;
  const out = {
    /** Thing k (the number the kit gave) is at x, z, y above the ground, turned by h, tipped by pitch and roll. */
    prop(k, x, y, z, h = 0, pitch = 0, roll = 0) { const o = cur.things[k]; if (!o) return; o.x = x; o.z = z; o.y = y + under(o); o.h = h; o.rx = pitch; o.rz = roll; if (o.shown) place(o); },
    /** The same with y above sea level, so to say: for what is carried, also over a bridge. `long`: so many times as long, front to back. */
    lift(k, x, y, z, h = 0, pitch = 0, roll = 0, long = 1) { const o = cur.things[k]; if (!o) return; o.x = x; o.z = z; o.y = y; o.h = h; o.rx = pitch; o.rz = roll; o.long = long; if (o.shown) place(o); },
    /** A piece of a body on a skeleton: where it is, how it is turned and stretched, as a matrix (src/encounters/animals.js). */
    bone(k, m) { const o = cur.things[k]; if (!o) return; (o.bone ??= new THREE.Matrix4()).copy(m); const e = m.elements; o.x = e[12]; o.y = e[13]; o.z = e[14]; if (o.shown) place(o); },
    /** The dark under a foot or a body (./contact.js), and how high the ground is there. */
    dark: contact.dark, ground: (x, z, y) => places.groundY(x, z, y),
    /** Something without a body of the crowd (a dog) goes here: walkers and cars take care of it. */
    mover(x, z, vx, vz) { addMover(x, z, vx, vz); },
    /** Person i of `people` is at x, z, faces h, does `pose` (a name or a number of POSE) at `speed` m/s; y: the height of his feet, where it is not the ground's. */
    person(i, x, z, h, pose = 'stand', speed = 0, y = undefined) {
      const f = cur.folk[i]; if (!f) return;
      if (f.is !== HERE) { if (f.is === COMING && f.p.moves) leadTo(f, x, z); return; }
      if (stepDt > 0) { f.vx = (x - f.x) / stepDt; f.vz = (z - f.z) / stepDt; if (f.vx * f.vx + f.vz * f.vz > 25) f.vx = f.vz = 0; }
      if (y !== undefined) f.y = y;
      f.x = x; f.z = z; f.h = f.turned = h; f.pose = typeof pose === 'number' ? pose : POSE[pose] ?? 0; f.speed = speed;
    },
  };
  const now = { day: 0, hours: 0, player: null, asked: null };

  // ---- the player ------------------------------------------------------------------------------------------------------
  const pocket = createPocket(ctx.passport), card = createCard();
  let talkTo = null, talkK = -1, talkD = 0, speaker = -1;
  const talkOf = () => (talkTo ? talkTo.talk[talkK] : null);
  ctx.player?.setInteract?.({
    get hint() { const t = talkOf(); return t ? `E · ${t.hint}` : ''; },
    get distance() { return talkD; },
    act() {
      const t = talkOf(); if (!t) return false;
      const e = talkTo, k = e.told[talkK]++; e.asked[talkK] = ctx.clock.seconds;
      if (t.say) { const s = t.say(); if (s) card.say(s.who ?? t.who ?? '', s.line, s.note ?? '', t); return true; }
      let note = '';
      if (t.gift && pocket.take(t.gift)) note = `${t.gift.say ?? `You take a ${t.gift.kind}.`} ${pocket.line()}`;
      card.say(t.who ?? '', t.lines[k % t.lines.length], note, t);
      return true;
    },
  });
  /** Somebody of the event has arrived and is near the spot. */
  function answers(e, t) { for (let i = 0; i < e.folk.length; i++) { const f = e.folk[i]; if (f.is === HERE && hyp(f.x - t.x, f.z - t.z) < 4) return true; } return false; }
  function findTalk(px, pz) {
    talkTo = null; talkK = -1; talkD = Infinity;
    if (ctx.player?.car) return; // (nobody talks through the window)
    for (const e of all) if (e.on && !e.closing && e.dist < 20) for (let k = 0; k < e.talk.length; k++) {
      const t = e.talk[k], d = hyp(t.x - px, t.z - pz);
      if (t.on && !t.on()) continue;
      if (d < t.r && d < talkD && (t.on || answers(e, t))) { talkTo = e; talkK = k; talkD = d; } // (a board or a dog speaks for itself: its own `on` says when)
    }
  }

  /** What the player hears for stepping somewhere: once, and again only after they have been `away` m off. */
  function remark(e, px, pz, hours, day) {
    const r = e.ev.remark, d = hyp(px - e.ev.at.x, pz - e.ev.at.z);
    if (d < r.r) { if (!e.heard && !talkTo && e.ev.open(hours, day)) { e.heard = true; card.say(r.who ?? '', r.lines[e.times++ % r.lines.length], '', { x: e.ev.at.x, z: e.ev.at.z, r: 6 }); } } else if (d > r.away && d < 1e8) e.heard = false;
  }

  let solid = 12; // m round the player that people and things of an event are in his way; farther when he drives (src/driving.js)
  // ---- every picture -----------------------------------------------------------------------------------------------------
  let lastT = NaN, lastX = 0, lastZ = 0, lastHours = 0, ms = 0, drawn = 0, tris = 0;
  function folkOf(e, dt, still, px, pz, ob) {
    const T = ctx.clock.seconds;
    for (let i = 0; i < e.folk.length; i++) {
      const f = e.folk[i];
      if (f.p.on && !f.p.on()) { if (f.shown) { crowd.setVisible(f.slot, false); f.shown = false; } continue; }
      let pose = f.pose, speed = f.speed, h = f.h, up = true;
      if (f.is !== HERE) { // on the way: `gone` m from his place (more than there is of it: not there yet)
        const w = f.way; f.gone += (f.is === COMING ? -1 : 1) * H.walk * dt;
        if (f.is === COMING && (f.gone <= 0 || (f.gone < w.long && !f.shown && f.far && !seen(f.p.x, e.y, f.p.z, 1)))) { f.is = HERE; f.x = f.way.pts[0][0]; f.z = f.way.pts[0][1]; f.vx = f.vz = 0; f.turned = f.p.h; }
        else if (f.gone >= w.long || (f.is === GOING && !f.shown && f.gone > 0.5)) { up = false; f.vx = f.vz = 0; if (f.is === GOING) f.gone = 1e9; }
        else {
          const g = Math.max(0, f.gone); let k = 1; while (k < w.sum.length - 1 && w.sum[k] < g) k++;
          const [ax, az] = w.pts[k - 1], [bx, bz] = w.pts[k], L = w.sum[k] - w.sum[k - 1] || 1, t = (g - w.sum[k - 1]) / L, to = f.is === GOING ? 1 : -1;
          const dx = ((bx - ax) / L) * to, dz = ((bz - az) / L) * to, moving = f.gone > 0;
          f.x = ax + (bx - ax) * t; f.z = az + (bz - az) * t; f.vx = moving ? dx * H.walk : 0; f.vz = moving ? dz * H.walk : 0;
          if (moving) f.turned += wrap(Math.atan2(-dx, -dz) - f.turned) * Math.min(1, dt * 6);
          h = f.turned; pose = POSE.walk; speed = moving ? H.walk : 0;
        }
      } else if (f.host && !f.p.moves) { // someone who looks after visitors
        const dx = px - f.x, dz = pz - f.z, d = hyp(dx, dz);
        const meet = d < H.meet && !still;
        if (meet && f.met < 0) f.met = T + (i % 3) * 0.35; else if (d > H.meet + 4) f.met = -1;
        const to = d < H.meet ? f.p.h + Math.max(-1.25, Math.min(1.25, wrap(Math.atan2(-dx, -dz) - f.p.h))) : f.p.h;
        f.turned += wrap(to - f.turned) * (still ? 1 : Math.min(1, dt * 5)); h = f.turned;
        if (meet) {
          const mine = talkTo === e && hyp(e.talk[talkK].x - f.x, e.talk[talkK].z - f.z) < 3, since = mine ? T - e.asked[talkK] : 1e9;
          if (since < 2.2 && speaker === f.slot) pose = e.talk[talkK].gift ? POSE.give : POSE.talk; else if (since < 7 && speaker === f.slot) pose = POSE.talk;
          else if (f.met >= 0 && T >= f.met && T < f.met + H.waves) pose = POSE.wave; else if (d < H.talkAt && speaker === f.slot) pose = POSE.talk; else pose = POSE.stand;
        }
      }
      const y = f.y !== null && f.is === HERE ? f.y : under(f);
      f.far = hyp(f.x - camera.x, f.z - camera.z) > 12;
      const vis = up && seen(f.x, y, f.z, 1);
      if (vis !== f.shown) { crowd.setVisible(f.slot, vis); f.shown = vis; }
      if (vis) { crowd.setTransform(f.slot, f.x, y, f.z, h); crowd.setSpeed(f.slot, speed); crowd.setPose(f.slot, pose); drawn++; }
      if (!up) continue;
      if (!f.p.soft && !ctx.falls?.vacant(f.x, f.z) && Math.abs(f.x - px) + Math.abs(f.z - pz) < solid) ob.addCircle(f.x, f.z, H.body, f.vx, f.vz, KIND.person, y);
      if (f.p.moves || f.is !== HERE) addMover(f.x, f.z, f.vx, f.vz);
    }
  }
  /** Who of the hosts answers: the nearest to the player. */
  function whoSpeaks(px, pz) { speaker = -1; let best = 4; if (talkTo) for (const f of talkTo.folk) if (f.host && f.is === HERE) { const d = hyp(f.x - px, f.z - pz); if (d < best) { best = d; speaker = f.slot; } } }
  const camera = new THREE.Vector3();

  function update(dt, c = ctx) {
    const t0 = performance.now(), T = c.clock.seconds, fx = c.focus.x, fz = c.focus.z, hours = c.clock.hours, day = c.clock.day ?? 3;
    const still = T === lastT, jumped = !(Math.abs(T - lastT) < 5) || Math.abs(fx - lastX) + Math.abs(fz - lastZ) > 40 || Math.abs(wrap(((hours - lastHours) * Math.PI) / 12)) > 0.05;
    const held = !!c.params?.has('t');
    stepDt = still ? 0 : Math.min(0.1, Math.max(0, T - lastT)) || 0;
    lastT = T; lastX = fx; lastZ = fz; lastHours = hours;
    c.camera.getWorldPosition(camera);
    uNight.value = c.clock.night ?? 0;
    contact.begin(camera); movers[0] = 0; drawn = tris = 0; let shown = 0;
    const p = c.player?.position ?? null, away = !p || !!c.player.indoors || !!c.player.flying || !!c.player.car?.aloft, px = away ? 1e9 : p.x, pz = away ? 1e9 : p.z;
    let any = false;
    solid = c.player?.car ? 28 : 12;
    for (const e of all) {
      const at = e.ev.at; e.dist = Math.max(0, hyp(at.x - fx, at.z - fz) - at.r);
      const want = e.dist < (e.on ? H.leave : H.near) && !!e.ev.open(hours, day) && (!e.on || e.day === day || !!e.ev.everyDay || (e.day === day - 1 && hours < 6 && e.ev.open(0, day))), quick = held || jumped || !!e.ev.atOnce || e.dist > H.near || !inSight(e);
      // (another day: other clubs; only what runs past midnight stays as it was)
      if (want && e.closing) takeDown(e);
      if (want && !e.on) { if (c.pictures < 4) continue; const all = makeShapes(e, held ? Infinity : t0 + H.making); if (quick) e.next.quick = true; if (all) setUp(e, e.next.quick); } else if (e.next) forgetShapes(e);
      else if (!want && e.on && !e.closing) { if (quick) takeDown(e); else { e.closing = true; e.since = 0; e.folk.forEach((f, i) => { if (f.p.moves && f.is === HERE) leadTo(f, f.x, f.z); f.is = GOING; f.gone = f.way.long ? -i * 1.3 : 1e9; }); } }
      if (e.on && (e.things.length || e.folk.length || e.ev.encounter)) any = true;
    }
    for (const e of all) if (e.ev.remark) remark(e, px, pz, hours, day);
    if (any) {
      findTalk(px, pz); whoSpeaks(px, pz);
      for (const e of all) if (e.on) {
        cur = e; e.since += stepDt; if (e.alone) { for (let i = 0; i < e.folk.length; i++) if (e.folk[i].is === HERE) e.alone = false; if (e.alone) e.since = 0; }
        if (e.ev.step) { now.day = e.day; now.hours = hours; now.player = away ? null : p; now.asked = e.asked; e.ev.step(T, out, now); }
        folkOf(e, stepDt, still, px, pz, c.obstacles);
        let left = 0;
        for (let i = 0; i < e.things.length; i++) {
          const o = e.things[i];
          if (o.up < 1 || e.closing) { // put up one by one; at the end the other way round, while its people leave
            const late = e.closing ? e.since - 2 - (e.things.length - 1 - i) * H.apart : e.since - o.wait, u = Math.min(1, Math.max(0, late / H.putUp)), k = u * u * (3 - 2 * u);
            o.up = e.closing ? 1 - k : k; if (o.shown) place(o);
          }
          left += o.up > 0 ? 1 : 0;
          const d = hyp(o.x - camera.x, o.z - camera.z), vis = o.up > 0 && d < o.far + (o.shown ? 3 : 0) && (!o.t.on || o.t.on());
          if (vis !== o.shown) { batch.setVisibleAt(o.inst, vis); o.shown = vis; if (vis) place(o); }
          if (vis && o.shape.simple && (d < o.t.fine + (o.fine ? 0.5 : 0)) !== o.fine) { o.fine = !o.fine; batch.setGeometryIdAt(o.inst, o.fine ? o.shape.id : o.shape.simple.id); }
          if (vis) { tris += (o.fine ? o.shape : o.shape.simple).n / 3; shown++; }
          if (vis && o.t.faces) { o.h = Math.atan2(o.x - camera.x, o.z - camera.z); place(o); }
          if (d < 60 && o.up > 0.5) for (const q of o.solids) if (Math.abs(q[0] - px) + Math.abs(q[1] - pz) < solid) { if (q.length === 3) c.obstacles.addCircle(q[0], q[1], q[2], 0, 0, KIND.other, o.y); else c.obstacles.addBox(q[0], q[1], q[2], q[3], q[4], 0, 0, KIND.other, o.y); }
        }
        if (e.closing && left === 0 && e.folk.every((f) => f.gone >= f.way.long)) takeDown(e);
      }
    } else talkTo = null;
    contact.end(); batch.visible = shown > 0; // (an empty list is a draw call all the same)
    if (p) card.update(dt, p.x, p.z); // (the true place: people inside the buildings speak through it too)
    ms += (performance.now() - t0 - ms) * 0.05;
  }

  return {
    update, batch, contact: contact.mesh, pocket, lay, /** Discs where something goes on at some time of the week: [x, z, r]. */ keep,
    /** Something is said without having been asked: { who, line, note? } as long as the player stays within r of x, z. */
    say(s, x, z, r = 6) { card.say(s.who ?? '', s.line, s.note ?? '', { x, z, r }); },
    list: () => all.map(({ ev, on }) => ({ id: ev.id, title: ev.title, x: ev.at.x, z: ev.at.z, open: !!ev.open(ctx.clock.hours, ctx.clock.day ?? 3), here: on })),
    /** For tests and the console: what is set up now. */
    get active() { return all.filter((e) => e.on); },
    stats() { const on = all.filter((e) => e.on); return `happenings ${on.length} of ${all.length}${on.length ? ` (${on.map((e) => e.ev.id).join(', ')})` : ''}: ${inUse} things, ${tris.toLocaleString()} tris near, ${drawn} people, ${ms.toFixed(2)} ms`; },
  };
}

/** The card with what somebody says: #say in play.html. It goes by itself, or when the player walks off. */
function createCard() {
  const el = typeof document === 'undefined' ? null : document.getElementById?.('say'), parts = el?.querySelectorAll ? [...el.querySelectorAll('b, p, small')] : null;
  let left = 0, x = 0, z = 0, r = 0;
  return {
    say(who, line, note, at) {
      left = 3.2 + line.length * 0.055 + (note ? 1.5 : 0); x = at.x; z = at.z; r = at.r + 2.5;
      if (who) cue('say', x, z, line, who);
      if (!parts?.length) return;
      [who, line, note].forEach((text, i) => { parts[i].textContent = text; parts[i].hidden = !text; });
      el.hidden = false;
    },
    update(dt, px, pz) { if (left > 0 && ((left -= dt) <= 0 || hyp(px - x, pz - z) > r)) { left = 0; if (el) el.hidden = true; } },
  };
}

// What happens TO the player: a squirrel wants his bagel, geese hold up the river path, somebody waves at whoever stands behind
// him. One at a time, by chance, near where he is, and with a memory: what he had lately does not come again. docs/encounters.md.
//
//   const encounters = createEncounters(ctx, { people })      before createHappenings(), which gets encounters.events
//   encounters.attach(happenings)                             after it (who speaks; where not to stand)
//   encounters.meet(interiors)                                when the insides are there: doors, and people in rooms
//   encounters.update(dt, ctx)                                every picture, after errands.update(), before happenings.update()
//   encounters.start(id), encounters.stop()                   for tests and the console; .now -> its id or null; .state -> m
//
// Each is a file src/encounters/<id>.js, listed in all.js, and an event of src/happenings/ whose place is wherever it was put this
// time: people, things and the card with what is said are that engine's, so none costs a draw call or a shader of its own.
// Remembered in the browser: how often each was had, and the last ones. Done ones go into the passport (kind 'encounter').
// Fixed cameras (?view=, ?t=, the bench) have none, unless ?encounter=<id> asks for one.
import { Vector3 } from 'three';
import { KIND } from '../obstacles.js';
import { ENCOUNTERS } from './all.js';
import { createAsides } from './asides.js';
import { createSpots } from './spots.js';

export const KEY = 'busimulator.encounters', VERSION = 1;
export const CHANCE = {
  first: [50, 100], gap: [130, 230], // s until the first, and from the end of one to the next
  lately: 5,                          // so many others have to come before one comes again
  waits: 150, lost: 170,              // s it waits for him; m from which it is given up
  after: 40, linger: 75,              // m, s: when it is over it goes, out of sight
};
const hyp = (x, z) => Math.sqrt(x * x + z * z), wrap = (a) => a - Math.round(a / 6.283185307) * 6.283185307;
const within = (h, r) => !r || (r[0] < r[1] ? h >= r[0] && h < r[1] : h >= r[0] || h < r[1]);

function read(store) {
  const o = { had: {}, last: [] };
  try { const v = JSON.parse(store?.getItem(KEY) ?? 'null'); if (v?.v === VERSION) { for (const [id, n] of Object.entries(v.had ?? {})) if (ENCOUNTERS.some((e) => e.id === id) && n > 0) o.had[id] = Math.min(999, n | 0); if (Array.isArray(v.last)) o.last = v.last.filter((id) => ENCOUNTERS.some((e) => e.id === id)).slice(-CHANCE.lately); } } catch { /* starts empty */ }
  return o;
}

export function createEncounters(ctx, { people, errands = null, storage, random = Math.random } = {}) {
  let store = null; try { store = storage === undefined ? globalThis.localStorage ?? null : storage; } catch { /* forbidden */ }
  const { places } = people, params = ctx.params, asked = params?.get?.('encounter') ?? null;
  const fixed = !!(params?.has('view') || params?.has('t') || params?.has('bench') || params?.has('debug')) || params?.get?.('encounters') === '0';
  const spots = createSpots(ctx, places), memory = read(store);
  let now = null, engine = null, inner = null, wait = asked ? 1 : CHANCE.first[0] + (CHANCE.first[1] - CHANCE.first[0]) * random(), moved = false, tryIn = 0, wish = asked, lastT = NaN, busyFor = 0, known = 0, shut = null;
  const save = () => { try { store?.setItem(KEY, JSON.stringify({ v: VERSION, ...memory })); } catch { /* full or forbidden */ } };

  // ---- what an encounter works with ---------------------------------------------------------------------------------------
  const hand = new Vector3(), pl = { x: 0, y: 0, z: 0, h: 0, v: 0 };
  /** The state of the one that is on. x, y, z, h: its place; t, pt: s since it began, since the phase did; d: m from the player to (x, z). */
  const m = {
    id: '', x: 0, y: 0, z: 0, h: 0, t: 0, pt: 0, dt: 0, d: 99, phase: '', spot: null, n: new Float64Array(24), p: pl, a: {}, people,
    tx: 0, tz: 0, tr: 2.2, hint: '', holding: null, over: false, met: false, away: false, flying: false, spots, places, ctx, random,
    get hour() { return ctx.clock.hours; }, get interiors() { return inner; },
    go(phase) { m.phase = phase; m.pt = 0; }, talk(x, z, hint, r = 2.2) { m.tx = x; m.tz = z; m.hint = hint; m.tr = r; },
    /** Somebody says something without having been asked. */
    say(who, line, note = '', r = 12) { meet(); engine?.say({ who, line, note }, pl.x, pl.z, r); },
    sound(name, x = m.x, y = m.y + 1, z = m.z) { ctx.sound?.play?.(name, x, y, z); },
    /** It has come to its end: a mark in the book. */
    finish() { if (m.over) return; meet(); m.over = true; m.hint = ''; m.t = 0; ctx.passport?.add?.('encounter', m.id); },
    /** It comes to nothing this time (he went away, it was frightened): no mark. */
    drop() { m.over = true; m.hint = ''; m.t = 0; },
    /** What the player does: one of CHARACTER_POSES, for so many seconds or until he walks. */
    gesture(name, s = 1.6) { const c = ctx.player?.character; if (!c?.setPose || ctx.player.rideState !== 0) return; c.setPose(name); pose = s; },
    /** Where his hand is while he holds something (m.holding: a way to hold it, HOLDS in src/character.js), or null. */
    hand() { const P = ctx.player, c = P?.character; if (!m.holding || !c || !(c.holding > 0.4) || P.rideState !== 0 || P.visual?.visible === false) return null; const o = c.object; o.updateWorldMatrix(true, false); return o.localToWorld(hand.copy(c.handAt)); },
    toPlayer: (x, z) => Math.atan2(x - pl.x, z - pl.z), near: (x, z) => hyp(x - pl.x, z - pl.z), height: (x, z, y) => places.groundY(x, z, y),
    turn(S, h, rate = 5) { S.h += wrap(h - S.h) * Math.min(1, m.dt * rate); }, wrap,
    /** For cars and walkers: somebody is here. */
    body(x, z, y, vx = 0, vz = 0, r = 0.25) { if (!ctx.falls?.vacant(x, z)) ctx.obstacles?.addCircle(x, z, r, vx, vz, KIND.person, y); },
    seen: (x, y, z) => spots.seen(x, y, z),
  };
  let pose = 0;
  function meet() { if (m.met) return; m.met = true; memory.had[m.id] = (memory.had[m.id] ?? 0) + 1; memory.last = [...memory.last.filter((i) => i !== m.id), m.id].slice(-CHANCE.lately); save(); }

  // ---- as events ---------------------------------------------------------------------------------------------------------------
  const tell = { get who() { return ''; }, get x() { return m.tx; }, get z() { return m.tz; }, get r() { return m.tr; }, lines: ['.'], get hint() { return m.hint; }, on: () => !!m.hint, say: () => { meet(); return now.act(m) ?? null; } };
  const events = ENCOUNTERS.map((E) => ({
    id: `encounter/${E.id}`, title: E.title, everyDay: true, atOnce: true, keep: [], encounter: true, pictures: E.pictures, at: { x: 0, z: 0, r: 4 },
    open: () => { if (shut === E) { shut = null; return false; } return now === E; }, // (once more at once: what was there is taken down first)
    props: (kit) => { if (now === E) E.props?.(kit, m); }, people: () => (now === E ? (E.people?.(m) ?? []).map((q) => ({ x: m.x, z: m.z, h: m.h, moves: true, ...q })) : []), talk: () => [tell],
    step: (T, out) => { if (now === E) { m.out = out; E.step(m, out); } },
  }));
  const eventOf = new Map(ENCOUNTERS.map((E, i) => [E, events[i]]));
  // in a room, in a tram and in the air the events have no player: then it speaks for itself
  ctx.player?.setInteract?.({ get hint() { return now && m.away && m.hint ? `E · ${m.hint}` : ''; }, get distance() { const d = now && m.away && m.hint ? m.near(m.tx, m.tz) : Infinity; return !(d < m.tr) ? Infinity : how.mode === 'tram' ? (ctx.ride?.at?.stop >= 0 ? Infinity : -2) : d; },
    act() { if (!(this.distance < Infinity)) return false; meet(); const s = now.act(m); if (s) engine?.say(s, pl.x, pl.z, 6); return true; } });

  // ---- chance -----------------------------------------------------------------------------------------------------------------------
  const out = { x: 0, y: 0, z: 0, h: 0, bx: 0, bz: 0, tree: null }, how = { hours: 0, day: 0, wet: 0, flown: Infinity, mode: '', canFly: false, speed: 0, low: 0, still: 0, turns: 0, back: 0, run: 0, bumps: 0 };
  let flownAt = -1e9, reactIn = 20, hAt = 0, ringAt = 0, ringX = 0, ringZ = 0, bumpAt = -1e9, touching = false; const asides = createAsides(random), reacted = new Map(), begun = [];
  function begin(E) {
    Object.assign(m, { id: E.id, x: out.x, y: out.y, z: out.z, h: out.h, t: 0, pt: 0, dt: 0, d: 99, phase: '', hint: '', tr: 2.2, holding: null, over: false, met: false, a: {}, spot: { ...out } }); m.n.fill(0); m.tx = m.x; m.tz = m.z;
    now = E; if (E.begin(m) === false) { now = null; return false; }
    const at = eventOf.get(E).at; at.x = m.x; at.z = m.z; wish = null; busyFor = 0; begun.push(E.id); if (begun.length > CHANCE.lately) begun.shift(); return true;
  }
  const can = (E) => within(how.hours, E.hours) && (E.mode ?? 'foot') === how.mode && (!E.when || E.when(how, m)) && !(E.alone && errands?.with);
  /** What he has been doing: for those who react to it (`react: true`, src/encounters/asides.js). */
  function habits(P, T, dt) {
    const v = pl.v, vel = P.velocity, h = Math.atan2(-vel.x, -vel.y); how.speed = v; const foot = how.mode === 'foot';
    how.still = foot && v < 0.1 ? how.still + dt : 0; how.run = foot && v > 3.6 ? how.run + dt : Math.max(0, how.run - dt * 4); how.low = m.flying && pl.y - places.groundY(pl.x, pl.z) < 15 ? how.low + dt : 0;
    how.back = foot && v > 0.8 && Math.cos(h - P.cameraYaw) < -0.7 ? how.back + dt : Math.max(0, how.back - dt * 3);
    if (hyp(pl.x - ringX, pl.z - ringZ) > 9 || T - ringAt > 45) { ringX = pl.x; ringZ = pl.z; ringAt = T; how.turns = 0; } else if (foot && v > 1) how.turns += Math.abs(wrap(h - hAt)) < 1 ? wrap(h - hAt) / 6.283185 : 0; hAt = h; // whole turns, one way round
    let hit = false; const ob = ctx.obstacles; if (foot && v > 0.5 && ob) for (let i = 0; i < ob.count && !hit; i++) if (ob.kind[i] === KIND.person) { const dx = ob.x[i] - pl.x, dz = ob.z[i] - pl.z; if (dx * dx + dz * dz < 0.44 && dx * vel.x + dz * vel.y > 0) hit = true; }
    if (hit && !touching && T - bumpAt > 0.8) { how.bumps = T - bumpAt < 40 ? how.bumps + 1 : 1; bumpAt = T; } else if (T - bumpAt > 40) how.bumps = 0; touching = hit;
  }
  /** Whatever he does, somebody may have something to say to it. */
  function react(T, dt, P) {
    const s = asides.update(m, how, dt); if (s) { engine.say(s, pl.x, pl.z, 9); how.bumps = 0; } if (now || (reactIn -= dt) > 0) return; reactIn = 0.7;
    for (const E of ENCOUNTERS) if (E.react && (reacted.get(E) ?? -1e9) < T - 600 && within(how.hours, E.hours) && (E.mode ?? 'foot') === how.mode && E.when({ ...how, turns: Math.abs(how.turns) }, m) && !errands?.with && (E.spot ? E.spot(m, how, out) : spots.find(E.at, P.position, P.yaw, random, out)) && begin(E)) { reacted.set(E, T); return; }
  }
  function choose(P) {
    if (inner?.doors && inner.doors.length !== known) { known = inner.doors.length; spots.setDoors(inner.doors.map((d) => [d.x, d.z])); }
    let list = ENCOUNTERS.filter((E) => (wish ? E.id === wish && (E.react || can(E)) : !E.react && !memory.last.includes(E.id) && !begun.includes(E.id) && can(E))); const h = P.speed > 0.4 ? Math.atan2(-P.velocity.x, -P.velocity.y) : P.yaw;
    for (let k = 0; k < 3 && list.length; k++) { // what he had least comes first, by and large
      let sum = 0; for (const E of list) sum += (E.weight ?? 1) / (1 + (memory.had[E.id] ?? 0)); let r = random() * sum, E = list[list.length - 1]; for (const q of list) if ((r -= (q.weight ?? 1) / (1 + (memory.had[q.id] ?? 0))) <= 0) { E = q; break; }
      if (E.spot ? E.spot(m, how, out) : spots.find(E.at, P.position, h, random, out)) if (begin(E)) return true;
      list = list.filter((q) => q !== E);
    } return false;
  }
  function stop() { if (pose > 0) { ctx.player?.character?.setPose?.('auto'); pose = 0; } if (m.holding) ctx.player?.character?.setHold?.(null); now?.end?.(m); m.hint = ''; m.holding = null; reactIn = 30; shut = now; wait = (now?.react ? Math.max(wait, 40) : 0) || CHANCE.gap[0] + (CHANCE.gap[1] - CHANCE.gap[0]) * random(); now = null; }

  function update(dt, c = ctx) {
    const P = c.player; if (!P || (fixed && !asked) || !engine) return;
    const T = c.clock.seconds, p = P.position; m.dt = T > lastT ? Math.min(0.1, T - lastT) : 0; const leapt = Math.abs(T - lastT) > 5; lastT = T;
    const jumped = hyp(p.x - pl.x, p.z - pl.z) > 30; pl.x = p.x; pl.y = p.y; pl.z = p.z; pl.h = P.yaw; pl.v = P.speed;
    const on = !!c.ride?.on; m.flying = !!P.flying; m.away = !!P.indoors || m.flying;
    if (m.flying) flownAt = T; if (pl.v > 0.5) moved = true;
    how.hours = c.clock.hours; how.day = c.clock.day ?? 3; how.wet = c.weather?.wet ?? 0; how.flown = T - flownAt; how.canFly = !!P.canFly;
    how.mode = P.car ? 'car' : on ? 'tram' : P.indoors ? 'inside' : m.flying ? 'air' : P.rideState !== 0 ? 'bike' : 'foot';
    if (moved && !fixed) habits(P, T, m.dt);
    if (pose > 0) { pose -= dt; if (pose <= 0 || pl.v > 0.4) { pose = 0; P.character?.setPose?.('auto'); } }
    if (now) {
      m.t += m.dt; m.pt += m.dt; m.d = hyp(m.x - pl.x, m.z - pl.z); const at = eventOf.get(now).at; at.x = m.x; at.z = m.z;
      if (m.holding) P.character?.setHold?.(m.away ? null : m.holding);
      busyFor = how.mode === (now.mode ?? 'foot') || now.anyMode ? 0 : busyFor + dt; // he has got into a car, a house: then it is put off
      const hidden = m.d > 25 && !spots.seen(m.x, m.y, m.z);
      if ((jumped && !on && m.d > 60) || (leapt && !m.met) || busyFor > 20 || m.d > CHANCE.lost || (!m.met && !m.over && m.t > CHANCE.waits && (hidden || m.d > 90)) || (m.over && ((m.d > CHANCE.after && hidden) || m.d > 110 || (m.t > CHANCE.linger && (hidden || now.short))))) stop();
      return;
    }
    if (!moved && !wish) return; if (!fixed) { react(T, dt, P); if (now) return; }
    if ((wait -= dt) > 0 || (tryIn -= dt) > 0) return; tryIn = 0.7; choose(P);
  }
  return {
    events, update, spots, memory, how,
    attach(h) { engine = h; spots.setKeep(h.keep ?? []); }, meet(i) { inner = i; known = -1; },
    get now() { return now?.id ?? null; }, get state() { return m; }, stop,
    /** Everybody may react again (the test). */
    again() { reacted.clear(); },
    /** The next one is this, as soon as there is a place for it; true if at once. */
    start(id) { if (now) stop(); wish = id; wait = 0; tryIn = 0; const P = ctx.player; how.mode ||= 'foot'; for (let k = 0; k < 40; k++) if (choose(P)) return true; return false; },
    stats: () => (now ? `encounter ${now.id}, ${m.phase || 'waits'}${m.over ? ', over' : ''}, ${m.d.toFixed(0)} m` : `no encounter, next in ${Math.max(0, wait).toFixed(0)} s`),
  };
}

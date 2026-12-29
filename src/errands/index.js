// Small jobs for people on the campus: take a coffee to somebody, find a dog, return a book. What there is to do is in
// src/errands/<id>.js, one file each, listed in src/errands/all.js; how to write one: docs/happenings.md. This file keeps the one
// that is under way, says on the screen what to do next, puts the thing into the player's hand and lets the dog or the
// lost student go with him. The people, the things and the talking are the event engine's (src/happenings/index.js): every
// place of an errand is an event of its own, and one more, `along`, goes with the player.
//
//   const errands = createErrands(ctx, { people })     before createHappenings(), which gets errands.events (src/world-start.js)
//   errands.update(dt, ctx)                            every picture, before happenings.update()
//   errands.state -> { id, step, bits, shaken } or null; errands.target -> { x, z } of what comes next, or null
//   errands.take(id), errands.drop()                   for tests and the console
//
// One at a time; nothing has a clock, nothing gets lost: the state is one entry in localStorage. Done ones go into the passport
// (ctx.passport.add('errand', id)). Fixed cameras (?view=, ?t=, the bench) show no sign and no line.
import * as THREE from 'three';
import { ERRANDS } from './all.js';
import { createFollower, FOLLOW } from './follower.js';
import { moveDog, moveLead, putDog, putLead } from './dog.js';
import { CARRIED, sign } from './things.js';

export const KEY = 'busimulator.errand', VERSION = 1;
export const ERRAND = { signFar: 44, own: 6, slow: 3.6, near: 5 }; // m a sign is seen from; s after a yes in which E does not give it back; m/s that shake; m: "here"
const hyp = (x, z) => Math.sqrt(x * x + z * z);
const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

function read(store) {
  const none = { now: null, done: new Set() };
  try {
    const v = JSON.parse(store?.getItem(KEY) ?? 'null');
    if (!v || v.v !== VERSION) return none;
    if (Array.isArray(v.done)) for (const id of v.done) if (ERRANDS.some((e) => e.id === id)) none.done.add(id);
    const e = ERRANDS.find((q) => q.id === v.now?.id), whole = (n) => (Number.isInteger(n) && n >= 0 ? n : 0);
    if (e) none.now = { id: e.id, step: Math.min(whole(v.now.step), e.steps.length - 1), bits: e.any ? whole(v.now.bits) & ((1 << e.steps.length) - 2) : 0, shaken: whole(v.now.shaken) };
    if (none.now && e.any && none.now.bits === (1 << e.steps.length) - 2) none.now.bits = 0;
  } catch { /* starts empty */ }
  return none;
}

export function createErrands(ctx, { people, storage } = {}) {
  let store = null; try { store = storage === undefined ? globalThis.localStorage ?? null : storage; } catch { /* forbidden */ }
  const { places } = people, params = ctx.params, fixed = !!(params?.has('view') || params?.has('t') || params?.has('bench') || params?.has('debug'));
  const held = read(store), done = held.done;
  let now = fixed ? null : held.now, def = now ? ERRANDS.find((e) => e.id === now.id) : null, asked = null, taken = -1e9, joined = false, told = 0, fizz = 0, quietFor = 0;
  const save = (over = false) => { if (fixed) return; if (!over) for (const id of read(store).done) done.add(id); try { store?.setItem(KEY, JSON.stringify({ v: VERSION, now, done: [...done] })); } catch { /* full or forbidden: it lasts as long as the page */ } };
  const isDone = (e) => (ctx.passport ? ctx.passport.has('errand', e.id) : done.has(e.id));
  const clock = () => ctx.clock.seconds;

  // ---- who and what goes along ------------------------------------------------------------------------------------------
  const collision = ctx.collision.forPlayer ?? ctx.collision;
  const world = {
    free: (x, z, r, y) => collision.isFree(x, z, r, y + 0.28, y + 1.6), height: (x, z, from) => places.groundY(x, z, from),
    road: (x, z) => Math.min(places.roadClear(x, z), places.railSlack?.(x, z) ?? 99),
    get obstacles() { return ctx.obstacles; }, seen: (x, y, z) => (ctx.culling?.sphereVisible ? ctx.culling.sphereVisible(x, y + 0.6, z, 0.8, 150) : false), net: ctx.roadnet, banned: places.banned,
  };
  const followers = { dog: createFollower(world, FOLLOW.dog), person: createFollower(world, FOLLOW.person) };
  /** 'dog', 'person' or null: who goes with the player now. What he carries: a name in CARRIED, or null. */
  const withHim = () => (now && def.along && now.step >= def.along.from ? def.along.who : null);
  const carried = () => { if (!now || !def.carry) return null; return typeof def.carry === 'string' ? def.carry : def.carry[now.step] ?? null; };
  const settle = new Map(); // who has just stopped going along walks to his place: 'errand/place' -> where he is

  // ---- the state ---------------------------------------------------------------------------------------------------------
  const open = (e, k) => (e.any ? !(now.bits & (2 << k)) : false); // (bit 0 is not used: bits 1.. are the steps)
  /** The step that E at this place does now, or -1. Steps that only help (`skip`) may be left out. */
  function stepAt(e, id) {
    if (now?.id !== e.id) return -1;
    if (e.any) { for (let k = 0; k < e.steps.length; k++) if (e.steps[k].at === id && open(e, k)) return k; return -1; }
    for (let k = now.step; k < e.steps.length; k++) { if (e.steps[k].at === id) return k; if (!e.steps[k].skip) return -1; }
    return -1;
  }
  const placeOf = (e, id) => e.places.find((p) => p.id === id);
  function take(e) { now = { id: e.id, step: 0, bits: 0, shaken: 0 }; def = e; asked = null; taken = clock(); told = 0; if (e.along?.from === 0) setOff(e); save(); }
  /** The dog or the person leaves its place and goes with the player. */
  function setOff(e) { const a = e.along, p = placeOf(e, a.at), F = followers[a.who], y = places.groundY(p.actor.x, p.actor.z), s = settle.get(p); F.start(s?.x ?? p.actor.x, s?.y ?? y, s?.z ?? p.actor.z, s?.h ?? p.actor.h); F.gone = 0; settle.delete(p); joined = true; }
  /** And stops doing so: at place `id` it walks on to where it belongs. */
  function stay(e, id) { const F = followers[e.along.who], p = placeOf(e, id); settle.set(p, { x: F.x, y: F.y, z: F.z, h: F.h, v: 0, gone: F.gone }); }
  function drop() { if (!now) return; const e = def; if (withHim() && joined) { const F = followers[e.along.who], a = placeOf(e, e.along.at).actor; if (hyp(F.x - a.x, F.z - a.z) < 12) stay(e, e.along.at); } now = def = null; save(); }
  function finish(e) { if (e.along) stay(e, e.along.home); now = def = null; done.add(e.id); ctx.passport?.add('errand', e.id); save(); }

  function did(e, k) { // step k is done
    const s = e.steps[k]; let said = s.say;
    if (e.any) {
      now.bits |= 2 << k; let left = 0; for (let i = 0; i < e.steps.length; i++) if (open(e, i)) left++;
      said = e.says[e.steps.length - 1 - left]; if (left) { save(); return said; }
    } else if (k < e.steps.length - 1) {
      now.step = k + 1; if (e.along?.from === now.step) setOff(e);
      save(); return said;
    }
    if (now.shaken && e.shaken) said = e.shaken;
    finish(e); return { ...said, note: `${said.note ? `${said.note} ` : ''}Done: ${e.title}.` };
  }
  /** Is there something to hear at a place that is not the giver's? idle.when: 'done' only after the errand, 'before' until then; else always. */
  const idles = (e, p) => !!p.idle && (!p.idle.when || (p.idle.when === 'done') === isDone(e));
  /** What E at this place would be: the words of the hint, or '' for nothing. */
  function hintAt(e, p) {
    const k = stepAt(e, p.id); if (k >= 0) return e.steps[k].hint;
    if (p.id !== 'giver') return idles(e, p) ? p.idle.hint : '';
    if (e.along?.at === 'giver' && isDone(e)) return ''; // (who asked has gone along, and stayed there)
    if (now?.id === e.id) return clock() - taken < ERRAND.own ? 'Where to, again?' : e.back ? 'Give it back' : 'Talk';
    if (isDone(e) || now) return 'Talk';
    return asked === e ? e.ask.yes : 'Talk';
  }
  function sayAt(e, p) {
    const k = stepAt(e, p.id); if (k >= 0) return did(e, k);
    if (p.id !== 'giver') return idles(e, p) ? p.idle : null;
    const who = p.who;
    if (now?.id === e.id) { if (clock() - taken < ERRAND.own || !e.back) return { who, line: e.go }; drop(); return { who, line: e.back }; }
    if (isDone(e)) return { who, line: e.after };
    if (now) return { who, line: 'You are busy with something already. This one can wait.', note: 'One errand at a time.' };
    if (asked !== e) { asked = e; ctx.passport?.met?.('errand', e.id); return { who, line: e.ask.line }; }
    take(e); return { who, line: e.go };
  }

  // ---- the places, as events -------------------------------------------------------------------------------------------------
  const inHours = (e, h) => !e.hours || (h >= e.hours[0] && h < e.hours[1]);
  const signOn = (e, p) => {
    if (fixed) return false;
    if (now) return now.id === e.id && (e.any ? stepAt(e, p.id) >= 0 : e.steps[now.step].at === p.id);
    return p.id === 'giver' && !isDone(e) && inHours(e, ctx.clock.hours);
  };
  /** Is whoever goes along still, or again, at this place? */
  const isHome = (e, p) => { if (now?.id === e.id && e.along && now.step >= e.along.from) return false; return isDone(e) ? e.along.home === p.id : e.along.at === p.id; };
  const mood = { sit: 0, wag: 0, look: 0, sniff: 0 };
  /** One step of somebody who goes to his place, x, z, h: straight there, it is near. */
  function goHome(s, a, dt, v) {
    const dx = a.x - s.x, dz = a.z - s.z, d = hyp(dx, dz), go = Math.min(d, v * dt);
    if (d > 0.04) { s.x += (dx / d) * go; s.z += (dz / d) * go; s.y = places.groundY(s.x, s.z, s.y); s.h += wrap(Math.atan2(-dx, -dz) - s.h) * Math.min(1, dt * 6); s.v = dt > 0 ? go / dt : 0; s.gone += go; } else { s.v = 0; s.h += wrap(a.h - s.h) * Math.min(1, dt * 4); }
    return s;
  }
  function eventOf(e, p) {
    const id = `errand/${e.id}/${p.id}`, stand = { x: 0, y: NaN, z: 0, h: 0, v: 0, gone: 0 }, dog = p.actor?.dog;
    const V = new Float64Array([-1e9, 0, NaN, 1, 0]), AT = 0, HOUR = 1, LAST = 2, SAT = 3, PH = 4; // (numbers of its own: in a plain variable each new one would be a new thing in memory)
    let ids = null, was = false, posed = false;
    /** Nobody comes or goes while one looks: only while nobody sees the place, or when the time was set or the player has just come here. */
    const isOpen = (h) => {
      const want = now?.id === e.id || inHours(e, h), T = clock(), fresh = !begun || T - V[AT] > 1 || T < V[AT] || Math.abs(h - V[HOUR]) > 0.3; if (!begun) return want;
      V[AT] = T; V[HOUR] = h; if (want !== was && (fresh || !ctx.culling?.sphereVisible?.(p.x, 1 + places.groundY(p.x, p.z), p.z, 3, 120))) was = want; return was;
    };
    const tell = { who: p.who, x: p.talk.x, z: p.talk.z, r: p.talk.r ?? 2, lines: ['.'], get hint() { return hintAt(e, p); }, on: () => !fixed && hintAt(e, p) !== '', say: () => sayAt(e, p) };
    return {
      id, title: e.title, everyDay: true, errand: e.id, pictures: p.pictures, keep: p.keep,
      at: { x: p.x, z: p.z, r: p.r ?? 3 }, open: isOpen, atOnce: true,
      props(kit) {
        posed = false; p.props?.(kit, { mine: () => now?.id === e.id, isDone: () => isDone(e), step: () => (now?.id === e.id ? now.step : -1), put: (k) => (now?.id === e.id ? !open(e, k) : isDone(e)), carried });
        const s = p.sign; kit.put({ x: s.x, z: s.z, y: s.y, moves: true, faces: true, far: ERRAND.signFar, on: () => signOn(e, p), key: 'sign' }, (q) => sign(q, p.id !== 'giver'));
        if (dog) ids = putDog(kit, p.actor.x, p.actor.z, () => isHome(e, p));
      },
      people: () => (p.people ?? []).concat(p.actor && !dog ? [{ ...p.actor, moves: true, on: () => isHome(e, p) }] : []),
      talk: () => [tell],
      step: !p.actor ? undefined : (T, out, m) => {
        const dt = T > V[LAST] ? Math.min(0.1, T - V[LAST]) : 0; V[LAST] = T;
        const a = p.actor, s = settle.get(p) ?? stand; if (s === stand) { if (stand.y !== stand.y) { stand.x = a.x; stand.z = a.z; stand.h = a.h; stand.y = places.groundY(a.x, a.z); } else if (dog || !m.player || hyp(m.player.x - a.x, m.player.z - a.z) > 4) stand.h += wrap(a.h - stand.h) * Math.min(1, dt * 3); } else if (s.v > 0.1 || !m.player || dog || hyp(m.player.x - s.x, m.player.z - s.z) > 4 || hyp(s.x - a.x, s.z - a.z) > 0.05) goHome(s, a, dt, dog ? 2 : 1.3);
        if (!isHome(e, p)) return;
        if (!dog) {
          const q = m.player, near = s.v < 0.1 && q && hyp(q.x - s.x, q.z - s.z) < 3.4; if (near) s.h += wrap(Math.atan2(s.x - q.x, s.z - q.z) - s.h) * Math.min(1, dt * 5);
          out.person((p.people ?? []).length, s.x, s.z, s.h, s.v > 0.1 ? 'walk' : near ? 'talk' : a.pose ?? 'stand', s.v, s.y); return;
        }
        const cam = ctx.camera.position; if (posed && hyp(cam.x - s.x, cam.z - s.z) > 95) return; posed = true; // (nobody sees it)
        const at = m.player, d = at ? hyp(at.x - s.x, at.z - s.z) : 99, want = s.v > 0.1 ? 0 : 1; V[SAT] += Math.max(-dt * 3, Math.min(dt * 2.2, want - V[SAT])); V[PH] += dt; const ph = V[PH];
        mood.sit = V[SAT]; mood.sniff = Math.max(0, Math.sin(ph * 0.5) * 2 - 1.2) * (d > 8 ? 1 : 0); mood.wag = d < 6 ? 1 : isDone(e) ? 0.5 : 0; mood.look = d < 8 ? Math.max(-1, Math.min(1, wrap(Math.atan2(s.x - at.x, s.z - at.z) - s.h))) : 0.5 * Math.sin(ph * 0.7);
        moveDog(out, ids, s, T, mood);
      },
    };
  }

  // ---- what goes with the player: one event round him ---------------------------------------------------------------------
  const at = { x: 0, z: 0, r: 3 }, pl = { x: 0, y: 0, z: 0, vx: 0, vz: 0 }, hand = new THREE.Vector3();
  let inHand = false, thing = {}, dogIds = null, lead = null, sat = 0, dtNow = 0, shownHand = false;
  const mates = ERRANDS.filter((e) => e.along?.who === 'person'), dogOn = () => withHim() === 'dog' && joined;
  const along = {
    id: 'errand/along', title: '', at, everyDay: true, atOnce: true, keep: [],
    open: () => !!now && (!!withHim() || !!carried()),
    props(kit) {
      for (const k of Object.keys(CARRIED)) thing[k] = kit.put({ x: at.x, z: at.z, moves: true, far: 60, key: k, on: () => shownHand && carried() === k }, CARRIED[k].make);
      dogIds = putDog(kit, at.x, at.z, dogOn); lead = putLead(kit, at.x, at.z, () => dogOn() && shownHand && followers.dog.dist < 7 && Math.abs(followers.dog.y - pl.y) < 2);
    },
    people: () => mates.map((e) => ({ ...placeOf(e, e.along.at).actor, x: at.x, z: at.z, pose: 'stand', moves: true, soft: true, on: () => now?.id === e.id && joined && !!withHim() })),
    step(T, out) {
      const c = carried(); if (c && shownHand) out.lift(thing[c], hand.x, hand.y, hand.z, ctx.player.object.rotation.y);
      const who = withHim(); if (!who || !joined) return;
      const F = followers[who];
      if (who === 'person') { const v = F.v > 0.12 ? F.v : 0; out.person(mates.indexOf(def), F.x, F.z, F.h, v ? 'walk' : 'stand', v, F.y); return; }
      const rest = F.v < 0.1; sat = Math.max(0, Math.min(1, sat + (rest ? (still > 2.5 ? 2 : 0) : -4) * dtNow));
      mood.sit = sat; mood.sniff = rest || F.v > 2 ? 0 : Math.max(0, Math.sin(F.gone * 0.35) * 3 - 2.2); mood.wag = 0.35 + 0.65 * (F.dist < 1.8 ? 1 : 0); mood.look = rest ? Math.max(-1, Math.min(1, wrap(Math.atan2(F.x - pl.x, F.z - pl.z) - F.h))) : 0.12 * Math.sin(T * 1.7);
      moveDog(out, dogIds, F, T, mood); out.mover(F.x, F.z, F.vx, F.vz);
      if (shownHand) moveLead(out, lead, hand.x, hand.y, hand.z, dogIds.cx, dogIds.cy, dogIds.cz);
    },
  };
  let still = 0, voice = null, begun = fixed, rode = false;
  const events = [...ERRANDS.flatMap((e) => e.places.map((p) => eventOf(e, p))), along];

  // ---- the line on the screen --------------------------------------------------------------------------------------------
  const line = createLine(fixed), target = { x: 0, z: 0 };
  /** Where to now; the text of the line. */
  function aim(px, pz) {
    if (!now) return '';
    if (withHim() && joined) { const F = followers[def.along.who]; if (F.dist > 16) { target.x = F.x; target.z = F.z; return def.along.wait; } }
    let best = now.step;
    if (def.any) { let d = Infinity; best = -1; for (let k = 0; k < def.steps.length; k++) if (open(def, k)) { const p = placeOf(def, def.steps[k].at), q = hyp(p.talk.x - px, p.talk.z - pz); if (q < d) { d = q; best = k; } } if (best < 0) return ''; }
    const s = def.steps[best], p = placeOf(def, s.at); target.x = s.x ?? p.talk.x; target.z = s.z ?? p.talk.z; return s.todo;
  }

  function hold(c) { ctx.player?.character?.setHold?.(c); }
  function update(dt, c = ctx) {
    const P = c.player; if (!P || fixed) return;
    begun = true; const p = P.position, driving = !!P.car, away = !!P.indoors || !!P.flying || driving; dtNow = dt;
    // who is near gets in, and out again with him; who is not waits
    if (driving !== rode) { rode = driving; if (driving) { if (joined && withHim() && followers[withHim()].dist < 14) joined = false; } }
    if (hyp(p.x - pl.x, p.z - pl.z) > 8 || P.speed > 0.2) still = 0; else still += dt;
    pl.x = p.x; pl.y = p.y; pl.z = p.z; pl.vx = P.velocity.x; pl.vz = P.velocity.y;
    at.x = p.x; at.z = p.z;
    if (asked) { const g = placeOf(asked, 'giver').talk; if (hyp(g.x - p.x, g.z - p.z) > 9) asked = null; }
    const who = withHim(), what = who === 'dog' ? 'lead' : carried() ? CARRIED[carried()].hold : null;
    hold(what); shownHand = false;
    if (what && P.character && P.character.holding > 0.4 && P.rideState === 0 && !away && P.visual?.visible) { const o = P.character.object; o.updateWorldMatrix(true, false); o.localToWorld(hand.copy(P.character.handAt)); shownHand = true; }
    if (who) {
      const F = followers[who];
      if (!joined && !away) { F.join(pl, P.yaw); F.gone = told ? F.gone : 0; joined = true; } // (after a reload)
      const aboard = joined && !!c.ride?.escort(F, dt), heard = joined ? c.ride?.word() : null; // in a trolley he gets on too, or waits, and says so
      if (joined && !aboard) F.step(dt, pl, away);
      if (heard && who === 'person') voice?.({ who: def.along.name, line: heard === 'on' ? 'Is this ours? Then I am coming too.' : 'Go ahead. I will wait here for you.' }, p.x, p.z, 9);
      else if (heard) voice?.({ who: def.along.name, line: heard === 'on' ? 'He hops in after you. He has done this before.' : 'He sits down on the platform. He will wait.' }, p.x, p.z, 9);
      const r = def.along.remarks; if (r && joined && !away && told < r.length && F.gone > r[told].after && F.dist < 5) { voice?.({ who: def.along.name, line: r[told].line }, p.x, p.z, 9); told++; }
    } else joined = false;
    if (now && def.slow && !away) { // what must not be shaken
      quietFor -= dt; fizz = P.speed > ERRAND.slow ? fizz + dt : Math.max(0, fizz - dt * 2);
      if (fizz > 0.7 && quietFor <= 0) { quietFor = 9; now.shaken++; save(); voice?.(def.slow, p.x, p.z, 40); }
    }
    line.show(aim(p.x, p.z), target.x - p.x, target.z - p.z, P.cameraYaw);
  }
  ctx.passport?.on?.((w) => { if (w === null) { drop(); done.clear(); save(true); } });

  return {
    events, update, followers,
    /** Who speaks without having been asked: say() of createHappenings(). */
    setVoice(fn) { voice = fn; },
    save, isDone: (id) => isDone(ERRANDS.find((e) => e.id === id)),
    get state() { return now; }, /** Is somebody walking along right now? */ get along() { return joined; }, get target() { return now ? target : null; }, get carrying() { return carried(); }, get with() { return withHim(); },
    take(id) { const e = ERRANDS.find((q) => q.id === id); if (!e || now) return false; take(e); return true; }, drop,
    stats: () => (now ? `errand ${now.id}, step ${now.step + 1} of ${def.steps.length}` : 'no errand'),
  };
}

/** #errand in play.html: an arrow that turns with the view, what to do, how far. Written only when something has changed. */
function createLine(fixed) {
  const el = typeof document === 'undefined' ? null : document.getElementById?.('errand');
  if (fixed) el?.remove?.();
  const arrow = el?.querySelector?.('i'), text = el?.querySelector?.('span'), far = el?.querySelector?.('b');
  let was = '', wasFar = -1, wasTurn = 99;
  return {
    show(todo, dx, dz, yaw) {
      if (!far || fixed) return;
      if (todo !== was) { was = todo; el.hidden = !todo; if (todo) text.textContent = todo; }
      if (!todo) return;
      const d = hyp(dx, dz), m = d < ERRAND.near ? 0 : d < 20 ? Math.round(d) : Math.round(d / 10) * 10, turn = Math.round((-wrap(Math.atan2(-dx, -dz) - yaw) * 180) / Math.PI / 3) * 3;
      if (m !== wasFar) { wasFar = m; far.textContent = m ? `${m} m` : 'here'; }
      if (turn !== wasTurn) { wasTurn = turn; arrow.style.transform = `rotate(${turn}deg)`; }
    },
  };
}

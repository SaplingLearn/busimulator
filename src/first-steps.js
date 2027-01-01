// The first half minute: whoever is new is told on the picture, one line at a time, how to walk, look around, run and take the bike
// that stands close by (src/start-bikes.js), and then where something near is to be done. A line goes by being done, and what has been
// done before its line would come needs none. Who comes back sees one line, "Three new things today", once a day, and nothing else.
//
//   createSteps({ store, now, known }) -> steps     pure: which line, when, and for how long. known: they have played before there was this
//     steps.see            what the game knows now; one object, filled in by the caller before each step()
//     steps.step(dt)       -> one of LINES, or null; `steps.did`: it has just been done, and goes
//     steps.live           false: everything is said, nothing is left to ask
//     steps.on, .set(on)   the switch in the settings: off for good, or all of it once more
//   nearThing({ ... }) -> something to do near them  pure
//   createFirstSteps({ ctx, systems, today, touch, shut }).update(dt)     what the page shows of it, in #steps (src/first-steps.css)
//
// The lines stand where the hint for E stands, above it when there is one, and wait while somebody speaks or something lies over the
// game. With fingers they speak of thumbs. Nothing runs any more once `live` is false. tools/test_first_steps.mjs; docs/ui.md.
import './first-steps.css';
import { within } from './passport.js';
import { ERRANDS } from './errands/all.js';

export const KEY = 'busimulator.first-steps', VERSION = 1;
export const STEP = {
  begin: 1.3, gap: 0.6, did: 0.5, up: 2, // s before the first line (the view goes behind them first), between two, that a line stays once it is done, that they take to get on a bike
  walked: 3, turned: 0.5, ran: 2,      // m, rad, m: then they can do it
  runAfter: 10,                        // m on foot without having run, before they are told
  long: 40, run: 8, today: 7,          // s that a line stays at most; the last two
  most: 180, nearer: 3,                // s for one that leads somewhere, as long as they come nearer by so many m every `long`
  bike: 40, lost: 60,                  // m: how near a bike is offered; when they have left it behind
  thing: 300, place: 600,              // m: how near something to do is; and a place they have no stamp of, where there is nothing else (Packard's Corner in the morning)
  there: 12,                           // m from it: they have found it
  over: 300, chance: 60,               // s of play after which nobody needs a word; and after which "today" is not said any more
  goesOn: 3600e3,                      // ms: who was in the middle of it and is back so soon goes on with it
};
/** Every line there is: words, a key in { }, `aim`: with an arrow and how far. The text of 'next' is said by what it leads to. */
export const LINES = {
  walk: { id: 'walk', text: '{W}{A}{S}{D} to walk' }, walkThumb: { id: 'walk', text: 'Push with your left thumb to walk' },
  click: { id: 'look', text: 'Click the picture, then move the mouse to look around' }, look: { id: 'look', text: 'Move the mouse to look around' }, lookThumb: { id: 'look', text: 'Drag with the other thumb to look around' },
  run: { id: 'run', text: 'Hold {Shift} to run' }, runThumb: { id: 'run', text: 'Push past the ring to run' },
  bike: { id: 'bike', text: 'A bike to ride', aim: true },
  next: { id: 'next', text: '', aim: true },
  today: { id: 'today', text: 'Three new things today {B}' }, todayThumb: { id: 'today', text: 'Three new things today: Menu, Progress' },
};
/** The same for who holds a gamepad (src/gamepad.js), by the line's id. */
export const PAD_LINES = { walk: 'Left stick to walk', look: 'Right stick to look around', run: 'Push the left stick in to run', today: 'Three new things today: Menu, Progress' };
export const HAND = 'Somebody there could use a hand';

// ---- which line ------------------------------------------------------------------------------------------------------------------
const PLAN = [ // is: done; ready: can it be said now; quiet: it waits, unseen; idle: nobody is there yet, its time stands still; gone: there is no more sense in it
  { id: 'walk', most: STEP.long, is: (s) => s.walked >= STEP.walked || s.ride > 0, ready: () => true, idle: (s) => !s.walked && s.turned < 0.1, line: (s) => (s.fingers ? LINES.walkThumb : LINES.walk) },
  { id: 'look', most: STEP.long, is: (s) => s.turned >= STEP.turned, ready: () => true, line: (s) => (s.fingers ? LINES.lookThumb : s.locked ? LINES.look : LINES.click) },
  { id: 'run', most: STEP.run, is: (s) => s.ran >= STEP.ran, ready: (s) => s.walked >= STEP.runAfter && !s.ride && !s.away, gone: (s) => s.ride > 0, line: (s) => (s.fingers ? LINES.runThumb : LINES.run) },
  { id: 'bike', most: STEP.long, is: (s) => s.ride > 0, ready: (s) => s.walked >= STEP.walked && !s.away && s.bikeFar < STEP.bike, gone: (s) => s.bikeFar > STEP.lost, quiet: (s) => s.away || s.offered, far: (s) => s.bikeFar, line: () => LINES.bike },
  { id: 'next', most: STEP.long, is: (s) => s.thingFar < STEP.there, ready: (s) => s.walked >= STEP.walked && !s.away && s.thingFar < Infinity, gone: (s) => s.thingFar === Infinity, quiet: (s) => s.away, far: (s) => s.thingFar, line: () => LINES.next },
];

export function createSteps({ store = null, now = Date.now, known = false } = {}) {
  /** walked, ran (m on foot), turned (rad, by themself) since they came in; locked: the mouse is caught; ride: player.rideState; offered: E would take a bike;
   *  busy: somebody speaks, something lies over the game, or they row (the boat has a line of its own); away: indoors, in a car, a trolley or the air; errand: one is under way; goals: how many of the three of today are still
   *  open, day: of which day */
  const see = { walked: 0, turned: 0, ran: 0, locked: true, fingers: false, ride: 0, offered: false, busy: false, away: false, errand: false, bikeFar: Infinity, thingFar: Infinity, goals: 0, day: NaN };
  const done = {}; let off = false, day = NaN, back = false, live = true;
  let cur = null, shown = null, t = 0, whole = 0, near = Infinity, gap = STEP.begin, did = 0, clock = 0;
  const save = () => { try { store?.setItem(KEY, JSON.stringify({ v: VERSION, done: PLAN.filter((p) => done[p.id]).map((p) => p.id), day: Number.isFinite(day) ? day : null, at: now(), off })); } catch { /* full or forbidden: then they are new again next time */ } };
  { // what they were told before
    let v = null; try { v = JSON.parse(store?.getItem(KEY) ?? 'null'); } catch { /* forbidden, or no words of ours */ }
    if (v?.v === VERSION && Array.isArray(v.done)) {
      for (const p of PLAN) if (v.done.includes(p.id)) done[p.id] = true;
      if (Number.isFinite(v.day)) day = v.day; off = v.off === true;
      back = !!done.walk && (!!done.next || !(Math.abs(now() - v.at) < STEP.goesOn)); // (in the middle of it a moment ago: it goes on)
    } else back = known;
    live = !off;
  }
  function over() { for (const p of PLAN) done[p.id] = true; cur = shown = null; did = 0; live = false; if (Number.isFinite(see.day)) day = see.day; save(); }
  function learn(p) { done[p.id] = true; if (p === cur) { if (shown) did = STEP.did; else cur = null; } if (p.id === 'bike' && see.ride) gap = Math.max(gap, STEP.up); save(); }
  /** Who comes back: one line, once a day, while all three are still open. */
  function again(dt) {
    if (cur) { if ((t += dt) >= STEP.today || (see.busy && t > 1)) { over(); return null; } return (shown = see.busy ? null : see.fingers ? LINES.todayThumb : LINES.today); }
    if (see.goals && (see.goals < 3 || see.day === day) || see.errand || clock > STEP.chance) { over(); return null; }
    if (see.busy || see.goals < 3 || (gap -= dt) > 0) return null;
    cur = PLAN[0]; t = 0; day = see.day; save(); return (shown = see.fingers ? LINES.todayThumb : LINES.today);
  }
  return {
    see, get live() { return live; }, get did() { return did > 0; }, get on() { return !off; },
    /** Is this one done, or told? Which one is it now? */
    has: (id) => !!done[id], get at() { return cur?.id ?? null; },
    set(on) {
      off = !on; cur = shown = null; did = 0; live = on;
      if (on) { for (const p of PLAN) done[p.id] = false; back = false; clock = 0; gap = STEP.gap; see.walked = see.turned = see.ran = 0; }
      save();
    },
    step(dt) {
      if (!live) return null; if (!see.busy && (back || done.walk && see.walked)) clock += dt;
      if (back) return again(dt);
      if (see.errand || clock > STEP.over) { over(); return null; } // (an errand is something to do, and has a line of its own)
      for (let i = 0; i < PLAN.length; i++) if (!done[PLAN[i].id] && (PLAN[i].id !== 'next' || cur === PLAN[i]) && PLAN[i].is(see)) learn(PLAN[i]);
      if (see.busy) { shown = null; gap = Math.max(gap, STEP.gap); if (did) { did = 0; cur = null; } if (done.next) over(); return null; }
      if (did > 0) { if ((did -= dt) > 0) return shown; did = 0; cur = shown = null; gap = Math.max(gap, STEP.gap); }
      if (done.next) { over(); return null; }
      if (cur) {
        const far = cur.far?.(see) ?? 0, hidden = !!cur.quiet?.(see);
        if (far < near - STEP.nearer) { near = far; t = 0; } if (!hidden && !cur.idle?.(see)) { t += dt; whole += dt; }
        if (cur.gone?.(see) && cur.id === 'run') { cur = shown = null; return null; } // (they have a bike under them: another time)
        if (t >= cur.most || whole >= STEP.most || cur.gone?.(see)) { const p = cur; cur = shown = null; gap = STEP.gap; learn(p); if (done.next) over(); return null; }
        return (shown = hidden ? null : cur.line(see));
      }
      if ((gap -= dt) > 0) return null;
      for (let i = 0; i < PLAN.length; i++) { const p = PLAN[i]; if (done[p.id] || !p.ready(see)) continue; cur = p; t = whole = 0; near = p.far?.(see) ?? 0; if (p === PLAN[0]) save(); return (shown = p.quiet?.(see) ? null : p.line(see)); }
      return null;
    },
  };
}

/** What is to be done near (x, z), now: somebody who has an errand, one of the goals of today that has a place, or a place without a stamp. only: nothing but this one, while it is still to be had. -> { x, z, far, text, what } or null. */
export function nearThing({ x, z, hours, day = 0, errands = ERRANDS, isDone = () => false, goals = [], places = [], has = () => false, only = null }) {
  let best = null, least = Infinity;
  const look = (px, pz, text, what, k, most = STEP.thing, from = STEP.there) => { if (only && what !== only) return; const far = Math.hypot(px - x, pz - z); if (far <= most && far >= from && far * k < least) { least = far * k; best = { x: px, z: pz, far, text, what }; } };
  for (const e of errands) if (!isDone(e.id) && within(hours, e.hours)) { const p = e.places.find((q) => q.id === 'giver'); if (p) look(p.talk?.x ?? p.x, p.talk?.z ?? p.z, HAND, e.id, 0.7); } // (people first)
  for (const g of goals) if (!g.done && Number.isFinite(g.x) && (g.kind === 'event' ? g.what?.open?.(hours, day) !== false : within(hours, g.what?.hours))) look(g.x, g.z, g.text, g.id, 1);
  for (const p of places) if (!p.inside && !p.y && !has(p.id) && within(hours, p.hours)) look(p.x, p.z, `Go and see: ${p.name.replace(/^The /, 'the ')}`, `place/${p.id}`, 1.5, STEP.place, p.r + 5);
  return best;
}

// ---- on the picture ----------------------------------------------------------------------------------------------------------------
const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI, SEEK = 1; // s between two looks round
/** touch: src/touch.js, or null; shut(): does something lie over the game? */
export function createFirstSteps({ ctx, systems = {}, today = null, touch = null, shut = () => false, doc = document, storage, now }) {
  let store = null; try { store = storage === undefined ? globalThis.localStorage ?? null : storage; } catch { /* forbidden */ }
  const steps = createSteps({ store, now, known: (ctx.passport?.marks() ?? 0) > 0 }), see = steps.see, $ = (id) => doc.getElementById(id), say = $('say'), changing = $('changing');
  let el = null, plate, words, far, arrow, line = null, text = '', up = false, did = false, metres = -1, turn = 999, seek = 0, yaw = NaN, hint = null, bike = null, thing = null;

  function build() {
    const make = (tag, into) => { const e = doc.createElement(tag); into.append(e); return e; };
    el = make('div', doc.body); el.id = 'steps'; el.hidden = true; plate = make('p', el); arrow = make('i', plate); words = make('span', plate); far = make('b', plate); words.setAttribute('role', 'status');
  }
  function draw(to, p) {
    if (to !== line) { line = to; if (to) { if (!el) build(); el.dataset.step = to.id; arrow.hidden = far.hidden = !to.aim; metres = -1; turn = 999; text = ''; } if (el) el.hidden = !to; }
    if (!to) return;
    const said = to === LINES.next ? thing?.text ?? '' : (doc.body?.classList?.contains?.('pad') && PAD_LINES[to.id]) || to.text; if (said !== text) { text = said; words.replaceChildren(...said.split(/\{(\w+)\}/).map((s, i) => { if (!(i % 2)) return s; const k = doc.createElement('kbd'); k.textContent = s; return k; }).filter(Boolean)); }
    if (did !== steps.did) { did = steps.did; el.classList.toggle('did', did); }
    if (up !== !!hint) { up = !!hint; el.classList.toggle('up', up); }
    if (!to.aim) return; const at = to === LINES.next ? thing : bike; if (!at) return;
    const dx = at.x - p.position.x, dz = at.z - p.position.z, d = Math.sqrt(dx * dx + dz * dz), m = d < 20 ? Math.round(d) : Math.round(d / 10) * 10, a = Math.round((-wrap(Math.atan2(-dx, -dz) - p.cameraYaw) * 180) / Math.PI / 3) * 3;
    if (m !== metres) { metres = m; far.textContent = `${m} m`; }
    if (a !== turn) { turn = a; arrow.style.transform = `rotate(${a}deg)`; }
  }
  /** Once a second: the nearest bike, and something to do, which stays the same once they have been told of it. */
  function look(p) {
    const { x, y, z } = p.position; let least = Infinity; bike = null;
    if (!steps.has('bike')) for (const b of p.bikes?.list ?? []) { const d = (b.x - x) ** 2 + (b.z - z) ** 2; if (d < least && !(Math.abs(b.y - y) > 3)) { least = d; bike = b; } }
    const goals = today?.goals ?? [], isDone = (id) => !!ctx.passport?.has('errand', id);
    thing = systems.walks?.now ? null : nearThing({ x, z, hours: ctx.clock.hours, day: ctx.clock.day, isDone, goals, places: ctx.passport?.places, has: (id) => ctx.passport.has('place', id), only: steps.at === 'next' ? thing?.what : null });
    see.goals = 0; for (const g of goals) if (!g.done) see.goals++; see.day = today?.day ?? NaN;
  }
  const flat = (q, p) => (q ? Math.hypot(q.x - p.position.x, q.z - p.position.z) : Infinity);

  const box = $('menu-steps'), button = box?.querySelector('button');
  const tell = () => { if (!button) return; button.setAttribute('aria-checked', String(steps.on)); button.querySelector('[data-state]').textContent = steps.on ? 'on' : 'off'; };
  if (button) { box.hidden = false; tell(); button.onclick = () => { steps.set(!steps.on); seek = 0; draw(null); tell(); }; }

  return {
    steps, get thing() { return thing; },
    update(dt) {
      if (!steps.live) { if (line) draw(null); return; }
      const p = ctx.player, foot = !p.rideState && !p.flying && !ctx.ride?.on, turned = Math.abs(wrap(p.cameraYaw - yaw)); yaw = p.cameraYaw;
      if (foot && p.pushing) { see.walked += p.speed * dt; if (p.speed > 3.6) see.ran += p.speed * dt; }
      if (p.lookIdle < 0.25 && turned < 1) see.turned += turned;
      see.fingers = !!touch?.on; see.locked = !!doc.pointerLockElement; const rows = p.rideState === 6; see.ride = rows ? 0 : p.rideState; see.away = p.indoors || p.flying || !!p.car || !!ctx.ride?.on;
      see.busy = shut() || rows || say?.hidden === false || changing?.hidden === false; see.errand = !!systems.errands?.state;
      if (p.hint !== hint) { hint = p.hint; see.offered = hint.includes('get on the'); }
      if ((seek -= dt) <= 0) { seek = SEEK; look(p); }
      see.bikeFar = flat(bike, p); see.thingFar = flat(thing, p);
      draw(steps.step(dt), p);
    },
  };
}

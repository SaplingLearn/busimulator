// What the player can do with their hands: keys 1 to 6 wave, clap, cheer, point, look at the phone or sit down; G, and with
// fingers a small button, shows the six in a row (src/gesture-row.js). Any step ends it. Who stands about near by waves back (src/wave-back.js).
// Sitting is on the bench, the low wall or the steps beside the player, else on the ground (src/sit.js: also E, where there is a seat).
//
//   GESTURES                 the list; its order is that of the keys. Photo mode poses with it, and a number may go over a line: only add at the end
//   createGestures(ctx, { systems, ready, up, row }) -> { update(dt), start(id) -> did it begin?, stop(), now, can }
//     ready(): is the game played, with nothing lying over it? up(): is the player wanted on their feet? row: createGestureRow(), or null
//     now: 0, or the number of the gesture under way, from 1 on; sits(): lays the player down to sit where they stand, '' or why not; owns(pose)
//     chair: what they sit on, null: nothing, or the ground (it cannot be turned round on: photo mode)
//     update(dt): in every picture before player.update(): the gesture ends before the first step, so no foot slides
//
// Only on foot and standing. Nothing runs while there is no gesture. docs/ui.md, "Gestures"; test: node --expose-gc tools/test_gestures.mjs
import { footing } from './land.js';
import { SIT, createSit } from './sit.js';
import { createWaveBack } from './wave-back.js';

/** pose: one of CHARACTER_POSES (src/character.js); s: how long it lasts; talks: others answer it. */
export const GESTURES = [
  { id: 'wave', word: 'Wave', pose: 'wave', s: 2.4, talks: true },
  { id: 'clap', word: 'Clap', pose: 'clap', s: 3, talks: true },
  { id: 'cheer', word: 'Cheer', pose: 'cheer', s: 2.4, talks: true },
  { id: 'point', word: 'Point', pose: 'point', s: 3 },
  { id: 'phone', word: 'Phone', pose: 'phone', s: Infinity },
  { id: 'sit', word: 'Sit', pose: 'cross', s: Infinity },
];
export const GESTURE = {
  still: 0.4, moved: 0.3,     // m/s, m: faster, or pushed so far aside, and it is over
  turn: 7,                    // 1/s: how soon the player faces whoever is greeted
  view: 2.2, mid: 0.6,        // rad: the view farther round than this looks at the player's face; what lies in the middle of the picture
  arm: 0.52,                  // rad the body turns left of what is pointed at: the arm goes 0.73 to the right (posePoint), and a little of it is to be seen past the head
  seat: 0.2, reach: 0.35, legs: 0.7, // m: the middle of who sits is so far behind the feet; as far to each side the ground is looked at, and so far ahead and behind
  back: 0.25, body: 0.3,      // m: there must be so much room behind
  slope: 0.14, bump: 0.035,   // it may rise so much (8 degrees), and be so uneven, m
  say: 60,                    // s between two that say something
};
/** What the first who answers says now and then, by the gesture. Short, dry, kind; no names (docs/encounters.md). */
export const LINES = {
  wave: ['Hi! Do we know each other? We do now.', 'Hello! I have been standing here for this.', 'Hi there! My other hand says hello too.', 'Hello to you! That was a wave with some thought in it.', 'Hey! I was about to do that.'],
  clap: ['Thank you, thank you. I only stood here.', 'What are we clapping for? I am in.', 'Finally somebody noticed.'],
  cheer: ['Yes! I do not know what, but yes!', 'Did we win? It feels like we won.', 'That is the spirit. Whatever it is.'],
};
const LEVEL = { pitch: 0, roll: 0 };
const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

/**
 * May somebody sit down on the ground at (x, z), feet at y, facing h? ground(x, z, y) -> its height, or none.
 * -> null, or how it lies there: { pitch, roll }, rising ahead and to the right, rad. Pure.
 */
export function seatAt(ground, x, y, z, h, G = GESTURE) {
  const s = Math.sin(h), c = Math.cos(h), at = (ahead, right) => { const v = ground(x - s * ahead + c * right, z - c * ahead - s * right, y); return typeof v === 'number' ? v : NaN; };
  const m = -G.seat, r = G.reach, a = at(m + r, 0), b = at(m - r, 0), l = at(m, -r), q = at(m, r), mid = at(m, 0), up = (a - b) / (2 * r), side = (q - l) / (2 * r);
  if (!(Math.hypot(up, side) <= G.slope)) return null; // (not a number neither)
  const fore = at(m + G.legs, 0), aft = at(m - G.legs, 0); if (!Number.isFinite(mid + fore + aft)) return null;
  if (Math.abs(fore - mid - up * G.legs) > G.bump * 2 || Math.abs(aft - mid + up * G.legs) > G.bump * 2) return null;
  if (Math.abs(a + b - l - q) / 2 > G.bump || Math.abs((a + b + l + q) / 4 - mid) > G.bump || Math.abs(mid + up * G.seat - y) > G.bump * 2) return null; // a kerb, a step, the rim of a bed
  return { pitch: Math.atan(up), roll: Math.atan(side) };
}

const typing = (el) => !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName ?? ''));

export function createGestures(ctx, { systems = {}, ready = () => true, up = () => false, row = null, random = Math.random, win = globalThis, doc = globalThis.document } = {}) {
  let now = 0, left = 0, x0 = 0, z0 = 0, face = NaN, beat = 0, spoke = -1e9, turnOf = 0, back = null;
  let going = null, went = 0, chair = null; // the seat they are on the way to, s it takes so far; the last one they sat on
  const P = () => ctx.player, said = {};

  /** On foot, and with nothing under them that goes? */
  const can = () => { const p = P(); return p.rideState === 0 && !p.flying && !p.car && !p.fallen && !ctx.ride?.on; };
  function stop() { if (!now) return; const p = P(), g = GESTURES[now - 1]; now = 0; face = NaN; if (going) { going = null; p.lead(null); } if (g.id === 'sit') p.settled = false; if (p.character?.poseName === g.pose) p.setPose('auto'); row?.show(0); } // (somebody else's by now: they end it)

  // ---- others ------------------------------------------------------------------------------------------------------
  /** The first of them has turned round: a "hey", and once a minute a word. */
  function answered(a) {
    const T = ctx.clock.seconds, id = GESTURES[turnOf].id, say = doc?.getElementById?.('say');
    if (T - spoke > GESTURE.say && systems.happenings && say?.hidden !== false) { // (nobody is talking to the player already)
      const lines = LINES[id], k = said[id] ??= Math.floor(random() * lines.length); said[id]++; spoke = T;
      systems.happenings.say({ who: 'Somebody', line: lines[k % lines.length] }, a.x, a.z, 12);
    } else ctx.sound?.play?.('hey', a.x, a.y + 1.5, a.z);
  }
  /** Greets whoever is before the player, else in the middle of the picture, and turns to the nearest of them. */
  function greet(g, p) {
    if (p.indoors || !systems.people) return;
    if (!back) { back = createWaveBack(ctx, { people: systems.people, happenings: () => systems.happenings, random }); back.onAnswer = answered; }
    if (back.busy) return;
    const { x, y, z } = p.position, round = Math.abs(wrap(p.cameraYaw - p.yaw));
    turnOf = GESTURES.indexOf(g);
    if (back.ask(g.id, x, y, z, p.yaw) || (round < GESTURE.view && back.ask(g.id, x, y, z, p.cameraYaw, GESTURE.mid))) face = Math.atan2(x - back.first.x, z - back.first.z);
  }

  // ---- the ground --------------------------------------------------------------------------------------------------
  function floor(x, z, y) { const I = systems.interiors?.inside; if (!I) return NaN; const q = I.toLocal(x, z); return I.world.ground(q[0], q[1], y); }
  /** Is there a wall, a tree, a bench where the back would be? */
  function room(x, y, z, h) {
    const bx = x + Math.sin(h) * GESTURE.back, bz = z + Math.cos(h) * GESTURE.back, I = systems.interiors?.inside; if (I) return !I.world.resolve(...I.toLocal(bx, bz), y, ...I.toLocal(x, z)).hit;
    const f = footing(x, y, z); return ctx.collision?.isFree?.(bx, bz, GESTURE.body, f, f + 1) !== false;
  }
  const SITS = GESTURES.findIndex((g) => g.id === 'sit') + 1;
  const sit = createSit(ctx, { systems, ready, win, sits: () => now === SITS && !going, idle: () => !now && can(), begin: (asks) => (asks ? !why(P()) : start('sit')), up: stop });
  /** Still before the seat they sat on? (they never leave the place before it: src/sit.js) */
  const there = (p) => !!chair && !p.indoors && Math.abs(p.position.x - chair.x) + Math.abs(p.position.z - chair.z) < 0.15;
  /** On to that seat, or on to the ground. */
  function settle(p, on, lies = LEVEL) { chair = on; p.character.sitOn(on); Object.assign(p.character.tilt, lies); }
  function seat(p) { if (there(p)) { settle(p, chair); p.yaw = chair.h; return ''; } const no = why(p); if (!no) settle(p, null, lay); return no; }
  let lay = LEVEL; // how the ground lay where why() has just looked
  /** Can they sit down on the ground here? '', or why not. */
  function why(p) {
    const { x, y, z } = p.position, places = systems.people?.places, inside = p.indoors, lies = inside ? seatAt(floor, x, y, z, p.yaw) : p.groundAt ? seatAt(p.groundAt, x, y, z, p.yaw) : { pitch: 0, roll: 0 };
    if (!inside && places && (places.roadClear(x, z) < 0.3 || places.railSlack?.(x, z) < 0.3)) return 'Not here, in the way of the traffic';
    if (!lies || !room(x, y, z, p.yaw)) return lies ? 'No room to sit down here' : 'No level ground to sit on here';
    if (!inside && sit.snowed && sit.lawn(x, z)) return 'Too much snow to sit down here';
    lay = lies; return '';
  }

  function start(id) {
    const k = GESTURES.findIndex((g) => g.id === id), g = GESTURES[k], p = P();
    if (!g || !p?.character || !can() || p.pushing || p.speed > GESTURE.still) return false;
    if (now === k + 1 && g.s === Infinity) { stop(); return true; } // (once more: the phone goes away, up again)
    if (going) stop();
    if (g.id === 'sit') {
      const to = sit.near(); if (to) { if (now) stop(); now = k + 1; went = 0; going = to; row?.show(now); return true; } // a seat beside them: update() takes them there
      chair = null; const no = seat(p); if (no) { p.note(no, 3); return false; }
      p.settled = true; ctx.sound?.play?.('sit', p.position.x, p.position.y, p.position.z);
    } else p.settled = false;
    now = k + 1; left = g.s; x0 = p.position.x; z0 = p.position.z; face = NaN; beat = 0;
    p.setPose(g.pose); row?.show(now);
    if (g.talks) greet(g, p);
    else if (g.id === 'point' && Math.abs(wrap(p.cameraYaw - p.yaw)) < GESTURE.view) face = p.cameraYaw + GESTURE.arm; // at what one looks at
    if (g.id === 'cheer') ctx.sound?.play?.('hey', x0, p.position.y + 1.5, z0);
    return true;
  }

  // ---- keys --------------------------------------------------------------------------------------------------------
  function onKey(e) {
    const c = e.code; if (c !== 'KeyG' && !(c?.length === 6 && c.startsWith('Digit'))) return;
    const n = c === 'KeyG' ? 0 : c.charCodeAt(5) - 48; if (!(n >= 0 && n <= (row?.keys ?? GESTURES.length)) || (n === 0 && c !== 'KeyG')) return;
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e.target) || !ready()) return;
    if (n) { if (!row?.speak?.(n - 1)) start(GESTURES[n - 1].id); } else if (can() || row?.more) row?.toggle(); // (row.more: what one says to a friend, also on a bike)
  }
  win.addEventListener?.('keydown', onKey);

  const api = {
    get now() { return now; }, get can() { return can(); }, get walks() { return P().pushing; }, get back() { return back; }, sit, row,
    get chair() { const p = P(); return chair && p.character?.poseName === 'cross' && there(p) ? chair : null; },
    start: (id) => ready() && start(id), stop, sits: () => seat(P()), owns: (pose) => GESTURES.some((g) => g.pose === pose),
    /** Along the row, and the one marked there begins (src/gamepad.js). */
    mark(by) { if (ready() && (can() || row?.more)) row?.mark(by); }, take: () => ready() && !!row?.take(),
    update(dt) {
      row?.update(dt, api); sit.update(dt);
      if (!now) return;
      const p = P(), g = GESTURES[now - 1], { x, z } = p.position; left -= dt;
      if (going) {
        if (up() || p.pushing || !can() || (went += dt) > SIT.most || p.character?.poseName !== 'auto') { stop(); return; } // (a step, or something in the way)
        if (!sit.walk(p, going, dt)) return;
        const to = going; going = null; p.lead(null); settle(p, to); x0 = x; z0 = z; left = Infinity; face = to.h; p.settled = true; p.setPose(g.pose); ctx.sound?.play?.('sit', x, p.position.y, z); return;
      }
      if (left <= 0 || up() || p.pushing || p.speed > GESTURE.still || !can() || Math.abs(x - x0) + Math.abs(z - z0) > GESTURE.moved || p.character?.poseName !== g.pose) { stop(); return; }
      if (face === face) { const d = wrap(face - p.yaw); if (Math.abs(d) < 0.02) { p.yaw = face; face = NaN; } else p.yaw += d * (1 - Math.exp(-GESTURE.turn * dt)); }
      if (g.id === 'clap') { const b = Math.floor((p.character.idleTime - 0.375) / 0.5); if (b !== beat) { if (beat) ctx.sound?.play?.('applause-one', x, p.position.y + 1.2, z); beat = b; } } // (each time the hands meet: poseClap)
    },
  };
  row?.bind?.(api);
  return api;
}

// A gamepad in the hands. Nothing is asked before the browser says that one is there (it does so when a button of it is pressed), then once a picture.
//
//   createGamepad({ player, touch, where, gestures, above }) -> { update(dt), on, connected }      src/main.js, one line
//     gestures(): src/gestures.js, for mark() and take()
//     where(): '' in the game, else what lies over it: 'page' (the menu, the progress), 'map' (the view from above), 'photo' (photo mode); above: src/overview.js
//   read(pad, was, out) -> out     pure: what is pushed, pulled and pressed; `hit` and `gone`: the buttons that have just gone down, come up (bits)
//   padHint(text, names)           pure: "E · sit down" -> "A · sit down"
//
// It says nothing of its own to the game: the sticks go the way a thumb goes (player.steer and turn, as in src/touch.js), a button is the key that does the same
// (KEYS). So what offers itself with E works, now and later. Over a page the pad is the arrow keys and Enter; what a browser does by itself for a real key, and not for
// one made here (press a button, move a slider, choose the next word), is done here (`native`).
//
// Only pads the browser knows the buttons of (mapping "standard"). Whoever takes the keyboard or the mouse has them; the next press on the pad takes over again.
// Test, with made-up pads: node tools/test_gamepad.mjs
import './gamepad.css';
import { TOUCH } from './touch.js';

export const PAD = {
  dead: 0.18,                      // of a stick's way: nothing yet
  turn: 2.6, tilt: 1.6,            // rad/s the view turns with the right stick all the way (it goes with the square: gently at first)
  swingWait: 0.7,                  // s after somebody has looked round: from then on the view swings after them, as with a thumb
  pull: 0.12,                      // of a trigger's way: from here on it counts
  push: 0.55,                      // of a stick's way: from here on it is an arrow key
  first: 0.4, again: 0.12,         // s until an arrow that is held goes on to the next thing, and to each after that
  zoom: 1.15,                      // each press of a shoulder button
  near: 80,                        // px round the middle of the map in which A finds something
};
export const B = { a: 0, b: 1, x: 2, y: 3, l1: 4, r1: 5, l2: 6, r2: 7, view: 8, menu: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15 };
/** The key a button is, in the game: on foot, on a bike, at the wheel, in the air. Not here: triggers, shoulders, left and right of the cross. */
const KEYS = { a: 'KeyE', b: 'KeyF', x: 'KeyR', y: 'KeyM', view: 'KeyB', menu: 'Tab', r3: 'KeyV', up: 'ArrowUp', down: 'ArrowDown' }, WHEEL = { ...KEYS, x: 'Space' };
/** ... and over a page: one press, not held. A is Enter (native()). */
const OVER = { b: 'Escape', menu: 'Tab' }, ON_MAP = { b: 'Escape', y: 'KeyM' }, ON_PHOTO = { b: 'Escape', x: 'KeyH', l1: 'Minus', r1: 'Equal' };
const CROSS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
/** What is written on them, by the maker's number in the pad's name; the first for all others. Places, not letters, count: `a` is the lowest. */
const NAMES = [
  { is: /^$/, a: 'A', b: 'B', x: 'X', y: 'Y', l1: 'LB', r1: 'RB', l2: 'LT', r2: 'RT' },
  { is: /054c/i, a: '✕', b: '○', x: '□', y: '△', l1: 'L1', r1: 'R1', l2: 'L2', r2: 'R2' },
  { is: /057e/i, a: 'B', b: 'A', x: 'Y', y: 'X', l1: 'L', r1: 'R', l2: 'ZL', r2: 'ZR' },
];
export const namesOf = (id = '') => NAMES.find((n) => n.is.test(id)) ?? NAMES[0];

/** A stick: nothing in the middle, then from 0 on, at most 1 whichever way. */
function stick(out, x, y, X, Y) { const d = Math.hypot(x, y), k = d > PAD.dead ? Math.min(1, (d - PAD.dead) / (1 - PAD.dead - 0.04)) / d : 0; out[X] = x * k + 0; out[Y] = y * k + 0; }
export const nothing = () => ({ x: 0, y: 0, u: 0, v: 0, gas: 0, brake: 0, down: 0, hit: 0, gone: 0 });
/** x, y: the left stick, right and ahead; u, v: the right one, right and down; gas, brake: the triggers. `was`: what came out the last time; it may be `out`. */
export function read(pad, was, out = nothing()) {
  const A = pad?.axes ?? [], L = pad?.buttons ?? [], before = was?.down ?? 0; let down = 0;
  stick(out, A[0] || 0, -(A[1] || 0), 'x', 'y'); stick(out, A[2] || 0, A[3] || 0, 'u', 'v');
  for (let i = 0; i < 16 && i < L.length; i++) if (i === B.l2 || i === B.r2 ? L[i].value > PAD.pull || L[i].pressed : L[i].pressed) down |= 1 << i;
  out.gas = down & (1 << B.r2) ? Math.max(L[B.r2].value, PAD.pull) : 0; out.brake = down & (1 << B.l2) ? Math.max(L[B.l2].value, PAD.pull) : 0;
  out.hit = down & ~before; out.gone = before & ~down; out.down = down;
  return out;
}

const WORDS = { E: 'a', F: 'b', R: 'x', Space: 'x', M: 'y' };
/** The line at the foot of the screen in the words of the pad. Only a key that stands by itself is one. */
export function padHint(text, n = NAMES[0]) {
  if (!text) return text;
  return text.replace(/^↑ ↓ /, 'Up, down · ').replace(/^W · row · A D · turn · Shift ·/, `Left stick · row and turn · ${n.r2} ·`).replace(/, or Space twice/, '').replace(/ · W twice: fast/, '').replace(/\bW: where/, 'Left stick: where').replace(/\bSpace(?=(?: ·)? up\b)/, n.r2).replace(/\bShift(?=(?: ·)? down\b|$)/, n.l2)
    .replace(/(^|· |hold |: )(E|F|R|M|Space)(?= ·|:| |,|$)/g, (_, before, key) => before + n[WORDS[key]]);
}

export function createGamepad({ player, touch = null, where = () => '', gestures = () => null, above = null, doc = document, win = window }) {
  const now = nothing(), held = new Map(), steer = { x: 0, y: 0, run: false, two: true }; // held: button, or side of a stick -> what lets go of it
  let index = -1, on = false, fresh = true, place = '', walks = false, runs = false, looked = 99, side = '', wait = 0, names = NAMES[0];
  const bit = (b) => 1 << B[b], pressed = (b) => (now.hit & bit(b)) !== 0, $ = (id) => doc.getElementById(id);

  // ---- which one -----------------------------------------------------------------------------------------------------------------------
  const good = (p) => !!p && p.connected !== false && p.mapping === 'standard';
  const pads = () => win.navigator.getGamepads?.() ?? [];
  function take(p) { index = p.index; fresh = true; names = namesOf(p.id); for (const k of doc.querySelectorAll?.('[data-pad]') ?? []) k.textContent = names[k.dataset.pad]; doc.body.classList.add('has-pad'); }
  win.addEventListener('gamepadconnected', (e) => { if (good(e.gamepad) && index < 0) take(e.gamepad); });
  win.addEventListener('gamepaddisconnected', (e) => { if (e.gamepad.index !== index) return; leave(); index = -1; for (const p of pads()) if (good(p)) { take(p); return; } doc.body.classList.remove('has-pad'); });

  // ---- in hand or not --------------------------------------------------------------------------------------------------------------------
  function enter() { if (on) return; on = true; touch?.leave(); doc.body.classList.add('pad'); player.hintWords?.((t) => padHint(t, names)); }
  function leave() { letGo(); if (!on) return; on = false; doc.body.classList.remove('pad'); player.hintWords?.(null); }
  function letGo() { for (const up of held.values()) up(); held.clear(); if (walks) player.steer(null); walks = runs = false; side = ''; }
  win.addEventListener('keydown', (e) => { if (on && e.isTrusted) leave(); }, true); win.addEventListener('pointerdown', (e) => { if (on && e.isTrusted) leave(); }, true);
  const gone = () => { fresh = true; letGo(); };
  win.addEventListener('blur', gone); doc.addEventListener('visibilitychange', () => { if (doc.hidden) gone(); });

  // ---- keys ------------------------------------------------------------------------------------------------------------------------------
  /** Says a key; was it meant for somebody (did they take it from the browser)? */
  function key(type, code, more) { const e = new win.KeyboardEvent(type, { code, key: code.replace(/^Key/, '').replace(/^Space$/, ' '), bubbles: true, cancelable: true, ...more }), at = doc.activeElement; (at?.dispatchEvent ? at : doc.body).dispatchEvent(e); return e.defaultPrevented; }
  const tap = (code, more) => { const taken = key('keydown', code, more); key('keyup', code, more); return taken; };
  const hold = (id, code) => { if (held.has(id)) return; key('keydown', code); held.set(id, () => key('keyup', code)); };
  const free = (id) => { const up = held.get(id); if (up) { held.delete(id); up(); } };
  const keep = (id, code, want) => { if (want) hold(id, code); else free(id); };
  const own = (id, code, want) => { if (want && !held.has(id)) { player.hold(code, true); held.set(id, () => player.hold(code, false)); } else if (!want) free(id); };

  /** What the browser does for a real Enter or arrow that nobody has taken. */
  function native(code, repeat = false) {
    if (tap(code, { repeat })) return;
    const at = doc.activeElement, way = code === 'ArrowRight' ? 1 : code === 'ArrowLeft' ? -1 : 0; if (!at || at === doc.body) return;
    if (code === 'Enter') { if (!repeat && /^(BUTTON|A|INPUT|SUMMARY)$/.test(at.tagName) && at.type !== 'range') at.click(); return; }
    if (!way) return;
    if (at.type === 'range') { const s = Number(at.step) || (at.max - at.min) / 20; at.value = Number(at.value) + way * s; for (const t of ['input', 'change']) at.dispatchEvent(new win.Event(t, { bubbles: true })); }
    else if (at.type === 'radio') { const l = [...doc.getElementsByName(at.name)].filter((r) => !r.disabled), to = l[(l.indexOf(at) + way + l.length) % l.length]; if (to && to !== at) { to.focus(); to.click(); } }
  }
  /** The way the cross, or the left stick, is pushed: '' or an arrow key. */
  function arrow() {
    for (const b in CROSS) if (now.down & bit(b)) return CROSS[b];
    const { x, y } = now; return Math.hypot(x, y) < PAD.push ? '' : Math.abs(x) > Math.abs(y) ? (x > 0 ? 'ArrowRight' : 'ArrowLeft') : y > 0 ? 'ArrowUp' : 'ArrowDown';
  }
  /** That key, once, and again and again as long as it is held. */
  function arrows(dt, say) { const a = arrow(); if (a !== side) { side = a; wait = PAD.first; if (a) say(a, false); } else if (a && (wait -= dt) <= 0) { wait += PAD.again; say(a, true); } }

  // ---- in the game --------------------------------------------------------------------------------------------------------------------------
  function play(dt) {
    const wheel = !!player.car, air = player.flying || !!player.car?.aloft, codes = wheel && !air ? WHEEL : KEYS, G = gestures();
    for (const b in codes) if (pressed(b)) { if (b === 'a' && G?.take?.()) continue; hold(b, b === 'x' && (/\bSpace\b/.test(player.hint) || (!wheel && !player.rideState && !/(^|· )R · /.test(player.hint))) ? 'Space' : codes[b]); } else if (now.gone & bit(b)) free(b); // (the line at the foot says Space: on the ice; on foot it jumps, unless R is offered)
    if (pressed('left')) G?.mark?.(-1); else if (pressed('right')) G?.mark?.(1);
    if (pressed('l1')) player.zoomBy(PAD.zoom); else if (pressed('r1')) player.zoomBy(1 / PAD.zoom);
    own('climbs', 'Space', air && now.gas > 0); own('sinks', 'ShiftLeft', air && now.brake > 0);

    const rides = player.rideState > 0, pulls = !air && (wheel || rides) ? now.gas - now.brake : 0;
    steer.x = now.x; steer.y = wheel && !air ? pulls : pulls || now.y;
    if (pressed('l3')) runs = !runs; if (!now.x && !now.y) runs = false; steer.run = runs || (!air && now.gas > (wheel || rides ? 0.95 : 0)); // (on foot the trigger runs; else all the way is Shift)
    if (steer.x || steer.y) { walks = true; player.steer(steer); } else if (walks) { walks = false; player.steer(null); }

    looked = now.u || now.v ? 0 : looked + dt;
    if (!looked) player.turn(-now.u * Math.abs(now.u) * PAD.turn * dt, -now.v * Math.abs(now.v) * PAD.tilt * dt);
    else if (now.x && now.y > -0.5 && looked > PAD.swingWait && !wheel) player.turn(-now.x * Math.abs(now.x) * TOUCH.swing * dt, 0, true);
  }

  // ---- over a page --------------------------------------------------------------------------------------------------------------------------
  function page(dt) { for (const b in OVER) if (pressed(b)) tap(OVER[b]); if (pressed('a')) native('Enter'); arrows(dt, native); }
  /** The view from above: the sticks and the cross move the picture; A takes what lies in its middle (a ring marks it), then goes along the card. */
  function map(dt) {
    const card = now.down ? $('overview')?.querySelector('.card:not([hidden])') : null, l = card ? [...card.querySelectorAll('button')] : [], at = l.indexOf(doc.activeElement);
    for (const b in ON_MAP) if (pressed(b)) { if (b === 'b' && card) card.querySelector('.shut')?.click(); else tap(ON_MAP[b]); }
    if (pressed('l1')) tap('Minus'); else if (pressed('r1')) tap('Equal');
    if (pressed('a')) { if (at >= 0) l[at].click(); else middle(); }
    if (l.length && now.down & (bit('up') | bit('down') | bit('left') | bit('right'))) { pan(now.x, now.y); arrows(dt, (a) => l[at < 0 ? 0 : (at + (/Right|Down/.test(a) ? 1 : -1) + l.length) % l.length].focus({ preventScroll: true, focusVisible: true })); } else {
      side = ''; const c = (b) => (now.down & bit(b) ? 1 : 0); pan(now.x + c('right') - c('left'), now.y + c('up') - c('down'));
    }
  }
  const pan = (x, y) => { keep('west', 'ArrowLeft', x < -PAD.push); keep('east', 'ArrowRight', x > PAD.push); keep('north', 'ArrowUp', y > PAD.push); keep('south', 'ArrowDown', y < -PAD.push); };
  function middle() {
    const x0 = win.innerWidth / 2, y0 = win.innerHeight / 2; let found = false; // (the nearest: a road lies in the middle more often than a house)
    for (let r = 0; r <= PAD.near && !found; r += PAD.near / 5) for (let k = 0; k < (r ? 12 : 1) && !found; k++) { const x = x0 + r * Math.cos(k * Math.PI / 6), y = y0 + r * Math.sin(k * Math.PI / 6), sign = doc.elementFromPoint?.(x, y)?.closest('button'); if (sign) sign.click(); found = !!sign || !!above?.pick?.(x, y); }
    $('overview')?.querySelector('.card:not([hidden]) .do button')?.focus({ preventScroll: true, focusVisible: true });
  }
  /** Photo mode: the left stick moves the lens, the right one turns it, the cross goes through what can be chosen, A takes the picture (or presses what was chosen). */
  function photo(dt) {
    const root = $('photo'); for (const b in ON_PHOTO) if (pressed(b)) tap(ON_PHOTO[b]); if (pressed('a')) native('Enter');
    const { x, y, u, v } = now, P = PAD.push; if ((Math.abs(u) > P || Math.abs(v) > P) && doc.activeElement !== root && root?.contains(doc.activeElement) && !root.classList.contains('shown')) root.focus({ preventScroll: true });
    keep('west', 'KeyA', x < -P); keep('east', 'KeyD', x > P); keep('north', 'KeyW', y > P); keep('south', 'KeyS', y < -P);
    keep('lookL', 'ArrowLeft', u < -P); keep('lookR', 'ArrowRight', u > P); keep('lookU', 'ArrowUp', v < -P); keep('lookD', 'ArrowDown', v > P);
    if (now.x || now.y) side = ''; else arrows(dt, choose);
  }
  function choose(code, again) { const root = $('photo'); if (doc.activeElement === root || !root?.contains(doc.activeElement)) tap('Tab', { shiftKey: true }); else native(code, again); }

  // ---- every picture --------------------------------------------------------------------------------------------------------------------------
  function update(dt) {
    if (index < 0) return;
    const p = pads()[index]; if (!good(p)) return;
    if (fresh) { fresh = false; read(p, null, now); now.hit = now.gone = 0; return; } // (what is held already was pressed for somebody else)
    read(p, now, now);
    if (!on) { if (!now.hit && !now.x && !now.y && !now.u && !now.v) return; enter(); }
    const at = where(); if (at !== place) { place = at; letGo(); now.hit = 0; }
    if (!place) play(dt); else if (place === 'map') map(dt); else if (place === 'photo') photo(dt); else page(dt);
  }
  return { update, leave, get on() { return on; }, get connected() { return index >= 0; } };
}

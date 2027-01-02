// The game played with fingers. It is there from the start where fingers are all there is, elsewhere from the first touch on, and goes
// when a key is pressed or a mouse moves. Whatever is shown lies in #touch (src/touch.css); it costs no draw call.
//
// The left thumb walks: a stick appears where it lands (its ring waits at the bottom left). A little way is a stroll, further a
// walk, past the rim a run. On a bike sideways steers and back brakes, in a car it is gas, brake and steering at once (src/driving.js).
// Any other finger on the picture looks around, two of them zoom. While nobody looks, the view swings after him by itself,
// so that one thumb is enough.
//
// The line at the foot of the screen ("E · get on the bike") becomes the button that does it: readHint() takes it apart and
// the button presses the same key. So everything that offers itself with E, now or later, works here without another word.
//
// What the player is told: player.steer(), turn(), zoomBy(), hold() (src/player.js).

import './touch.css';

export const TOUCH = {
  left: 0.45,       // of the width of the picture: a thumb that lands in here walks
  radius: 52,       // px from the middle of the stick to its rim: the full walk
  dead: 0.16,       // of that: nothing yet
  run: 1.4,         // of that: from here on he runs
  look: 0.0062,     // rad a px of the finger that looks (times the look speed of the settings)
  lookUp: 0.0046,   // up and down
  swing: 1.25,      // rad/s the view turns after a stick held right to the side
  swingWait: 0.7,   // s after somebody has looked around himself
  mouse: 600,       // ms after a finger in which a mouse that moves is that finger
};

/** From where the thumb landed to where it is, in px (down is positive): x right, y ahead, together at most 1, and whether he runs. */
export function stickOf(dx, dy, out = {}, T = TOUCH) {
  const d = Math.hypot(dx, dy) / T.radius, k = Math.min(1, Math.max(0, (d - T.dead) / (1 - T.dead)));
  out.x = k ? (dx / (d * T.radius)) * k : 0; out.y = k ? (-dy / (d * T.radius)) * k : 0; out.run = d >= T.run;
  return out;
}

const KEY = { E: 'KeyE', R: 'KeyR', F: 'KeyF', Space: 'Space' };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** Hints that speak of keys no finger has, in other words: from the line to { say, acts }. */
const OWN = [
  [/^Flying /, { say: '', acts: [] }], // (up, down and land stand there anyway)
  [/^Space · up/, { say: '', acts: [] }], [/^Land first/, { say: 'Land first: hold Down', acts: [] }], // (the car that flies)
  [/^You can fly now/, { say: 'You can fly now: outdoors, on foot, tap Fly', acts: [] }],
  [/^W · row · A D/, { say: 'Push ahead to row, aside to turn', acts: [{ code: 'KeyE', label: 'Back to the landing', hold: false }] }],
  [/^↑ ↓ choose a floor/, { say: 'Tap a floor', acts: [] }], // (the list in the lift: src/lift-panel.js)
];
/**
 * A line for the keyboard taken apart: { say: what is only read, acts: [{ code, label, hold }] }.
 * "E · get off · R · ring" -> two buttons; "No room · hold E: back" -> words, and a button to hold; "↑ ↓ choose a floor" -> words.
 */
export function readHint(text) {
  if (!text) return { say: '', acts: [] };
  for (const [is, what] of OWN) if (is.test(text)) return what;
  const acts = [], say = [], parts = text.replace(' · Space twice · fly', '').split(' · '); // (that is a button of its own)
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i], held = /^hold ([ERF]|Space): (.+)$/.exec(p), one = /^([ERF])(?::)? (.+)$/.exec(p);
    if (KEY[p] && i + 1 < parts.length) acts.push({ code: KEY[p], label: cap(parts[++i]), hold: false });
    else if (held) acts.push({ code: KEY[held[1]], label: `Hold: ${held[2]}`, hold: true });
    else if (one) acts.push({ code: KEY[one[1]], label: cap(one[2]), hold: false });
    else say.push(cap(p.replace(/^[↑↓←→ ]+/, '')));
  }
  return { say: say.join(' · '), acts };
}

const ICON = {
  up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 15l7-7 7 7"/></svg>', down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg>',
};

/** shut(): is something else over the game (the menu, the view from above, the progress)? */
export function createTouch({ player, canvas, shut = () => false, doc = document, win = window }) {
  const el = (tag, cls, text) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const root = el('div'), ring = el('div', 'ring'), knob = el('div', 'knob'); // (who is new is told by src/first-steps.js)
  const side = el('div', 'side'), acts = el('div', 'acts'), more = el('div', 'more'), line = el('p', 'line');
  root.id = 'touch'; root.hidden = true; ring.append(knob); side.append(more, acts); root.append(ring, line, side);
  doc.getElementById('corner')?.before(root); if (!root.parentNode) doc.body.append(root);

  let on = false, walk = null, lookAt = 99, touched = -1e9; // walk: the thumb on the stick { id, x, y }
  const looks = new Map(), stick = { x: 0, y: 0, run: false }, down = new Set(); // the fingers that look; the buttons that are held

  // ---- there or not --------------------------------------------------------------------------
  const enter = () => { if (on) return; on = true; doc.body.classList.add('touch'); };
  const leave = () => { if (!on) return; on = false; letGo(); root.hidden = true; doc.body.classList.remove('touch'); };
  function letGo() {
    walk = null; looks.clear(); stick.x = stick.y = 0; stick.run = false; player.steer(null); place();
    for (const b of [...down]) b.release();
  }

  // ---- the stick and the view ----------------------------------------------------------------
  /** Where ring and knob are drawn: under the thumb, else at rest in their corner. */
  function place(x = 0, y = 0) {
    ring.classList.toggle('on', !!walk); ring.classList.toggle('run', stick.run);
    if (walk) { ring.style.left = `${walk.x}px`; ring.style.top = `${walk.y}px`; } else ring.style.left = ring.style.top = '';
    const d = Math.hypot(x, y), k = d > TOUCH.radius * TOUCH.run ? (TOUCH.radius * TOUCH.run) / d : 1;
    knob.style.transform = `translate(${x * k}px, ${y * k}px)`;
  }
  const finger = (e) => e.pointerType === 'touch' || e.pointerType === 'pen';
  function start(e) {
    if (!finger(e)) return;
    touched = win.performance.now(); enter();
    if (shut()) return;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* gone already */ }
    if (!walk && e.clientX < win.innerWidth * TOUCH.left) { walk = { id: e.pointerId, x: e.clientX, y: e.clientY }; place(); return; }
    looks.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  /** How far apart the two fingers that look are. */
  const apart = () => { const [a, b] = looks.values(); return Math.hypot(a.x - b.x, a.y - b.y); };
  function move(e) {
    if (!finger(e)) return;
    touched = win.performance.now();
    if (walk?.id === e.pointerId) {
      const dx = e.clientX - walk.x, dy = e.clientY - walk.y;
      stickOf(dx, dy, stick); player.steer(stick); place(dx, dy);
      return;
    }
    const f = looks.get(e.pointerId);
    if (!f) return;
    const two = looks.size === 2, was = two ? apart() : 0, dx = e.clientX - f.x, dy = e.clientY - f.y;
    f.x = e.clientX; f.y = e.clientY;
    if (two) { const now = apart(); if (was > 20 && now > 20) player.zoomBy(was / now); lookAt = 0; return; }
    if (looks.size > 2) return;
    player.turn(-dx * TOUCH.look, dy * TOUCH.lookUp); lookAt = 0;
  }
  function end(e) {
    if (!finger(e)) return;
    touched = win.performance.now();
    if (walk?.id === e.pointerId) { walk = null; stick.x = stick.y = 0; stick.run = false; player.steer(null); place(); }
    looks.delete(e.pointerId);
  }
  canvas.addEventListener('pointerdown', start); canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); canvas.addEventListener('lostpointercapture', end);
  // (or the browser sends a mouse after the finger, which would catch the pointer; and it would zoom and scroll the page)
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  for (const what of ['gesturestart', 'dblclick']) doc.addEventListener(what, (e) => { if (on) e.preventDefault(); }, { passive: false });
  win.addEventListener('blur', () => { if (on) letGo(); });
  doc.addEventListener('visibilitychange', () => { if (on && doc.hidden) letGo(); });
  win.addEventListener('pointerdown', (e) => { if (finger(e)) { touched = win.performance.now(); enter(); } }, true);
  win.addEventListener('pointermove', (e) => { if (on && e.pointerType === 'mouse' && win.performance.now() - touched > TOUCH.mouse) leave(); }, true);
  win.addEventListener('keydown', (e) => { if (on && e.isTrusted) leave(); }, true);

  // ---- the buttons ---------------------------------------------------------------------------
  const key = (type, code) => doc.body.dispatchEvent(new win.KeyboardEvent(type, { code, key: code.replace('Key', '').toLowerCase(), bubbles: true, cancelable: true }));
  /** A button that is a key: down while the finger is on it. own: said to the player alone, with no word to anybody else (up and down in the air). */
  function button(cls, code, label, { icon = '', own = false, aims = false, does = null } = {}) {
    const b = el('button', cls); b.type = 'button'; b.setAttribute('aria-label', label);
    if (icon) b.innerHTML = icon; else b.textContent = label;
    let held = false, by = null; // the finger it belongs to, as long as the browser has not lost hold of it
    b.press = () => { if (held) return; held = true; down.add(b); b.classList.add('held'); if (does) does(); else if (own) player.hold(code, true); else key('keydown', code); };
    b.release = () => { by = null; if (!held) return; held = false; down.delete(b); b.classList.remove('held'); if (does) return; if (own) player.hold(code, false); else key('keyup', code); };
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (by !== null && b.hasPointerCapture?.(by) !== false) return; by = e.pointerId; try { b.setPointerCapture(e.pointerId); } catch { /* gone already */ } b.press(); });
    if (aims) { let x = 0, y = 0; b.addEventListener('pointerdown', (e) => { if (e.pointerId === by) { x = e.clientX; y = e.clientY; } }); b.addEventListener('pointermove', (e) => { if (!held || e.pointerId !== by) return; player.turn(-(e.clientX - x) * TOUCH.look, (e.clientY - y) * TOUCH.lookUp); x = e.clientX; y = e.clientY; }); } // (the thumb that holds it looks around too: the other one walks)
    for (const what of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(what, (e) => { if (by === null || e.pointerId === by) b.release(); }); // (another finger that comes and goes says nothing)
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('click', (e) => { if (e.detail === 0) { b.press(); b.release(); } }); // (a screen reader, a switch)
    return b;
  }
  /** Other buttons, unless they are these already. One that is held and goes is let go of. */
  function put(where, list) { for (const b of where.children) b.release(); where.replaceChildren(...list); }

  let shownHint = null, shownMode = -1, shownActs = '';
  const ELSE = -2, ON_FOOT = 0, IN_CAR = 1, IN_AIR = 2, CAN_FLY = 3, CAR_FLIES = 4, CAR_AIR = 5; // (the last two: the car that flies, src/flying-car.js)
  function buttons() {
    const mode = player.flying ? IN_AIR : player.car ? (player.car.aloft ? CAR_AIR : player.car.flies ? CAR_FLIES : IN_CAR) : player.canFly && player.rideState === 0 && !player.indoors && !/(^|· )F · /.test(player.hint) ? CAN_FLY : player.rideState || /\bSpace\b/.test(player.hint) ? ELSE : ON_FOOT;
    if (mode !== shownMode) {
      shownMode = mode; shownHint = null; shownActs = '';
      put(more, mode === IN_AIR || mode === CAR_AIR ? [button('round', 'Space', 'Up', { icon: ICON.up, own: true }), button('round', 'ShiftLeft', 'Down', { icon: ICON.down, own: true }), ...(mode === IN_AIR ? [button('', 'KeyF', 'Land')] : [])]
        : mode === CAN_FLY ? [button('', 'Space', 'Jump'), button('', 'KeyF', 'Fly')] : mode === ON_FOOT ? [button('', 'Space', 'Jump')] : mode === CAR_FLIES ? [button('', '', 'Fly', { does: () => player.car?.rise?.(true) })] : []);
    }
    const hint = player.hint;
    if (hint === shownHint) return;
    if ([...acts.children].some((b) => down.has(b)) && hint === '') return; // (held: it stays under the finger)
    shownHint = hint;
    const h = readHint(hint); line.textContent = h.say; line.hidden = !h.say;
    // (a clock in the line changes it every second: the buttons stay who they are, for a finger that holds one and for a screen reader)
    const same = h.acts.map((a) => `${a.code} ${a.label} ${a.hold}`).join(); if (same && same === shownActs) return; shownActs = same;
    const list = h.acts.map((a, i) => button(i ? '' : 'first', a.code, a.label, { aims: a.hold && a.code === 'Space' }));
    if ((mode === IN_CAR || mode === CAR_FLIES) && !list.length) list.push(button('', 'KeyF', 'Get out'), button('', 'KeyE', 'Horn')); // (it brakes first)
    put(acts, list);
  }

  // ---- every picture ---------------------------------------------------------------------------
  function update(dt) {
    if (!on) return;
    const away = shut();
    if (root.hidden !== away) { root.hidden = away; if (away) letGo(); }
    if (away) return;
    lookAt = looks.size ? 0 : lookAt + dt;
    if (walk && stick.x && stick.y > -0.5 && lookAt > TOUCH.swingWait && !player.car) player.turn(-stick.x * Math.abs(stick.x) * TOUCH.swing * dt, 0, true);
    buttons();
  }
  if (win.matchMedia?.('(hover: none) and (pointer: coarse)').matches) enter();
  return { update, enter, leave, side, get on() { return on; }, get stick() { return stick; } };
}

// The six gestures (src/gestures.js) in a row at the foot of the picture, for a few seconds: G opens it, with fingers a small button with a hand,
// which stands above the button of the hint (src/touch.js). It never comes by itself. It goes when one is chosen with a finger, with the first
// step, or after its time. Six words in one line, in the look of docs/ui.md; it costs no draw call, and nothing runs while it is shut but the
// question, four times a second and only where fingers play, whether the hand is of any use.
//
//   createGestureRow({ list, side, fingers }) -> { bind(gestures), toggle(), show(n), update(dt, gestures), open }
//     list: GESTURES; side: the buttons of src/touch.js, or null; fingers(): do they play just now?
//     show(n): the number of the gesture under way, 0 for none: it is lit
//     mark(by): opens it, then goes along it; take(): starts the one that is marked, false: none is (a gamepad: src/gamepad.js)
//     second(words, say)   a second page, as long as somebody is there to hear it (src/together/start.js): words, say(k) -> was it said? null: it goes. G, or the last button, turns from one to
//                          the other. It can be used while one walks or rides. keys: how many number keys it takes now; speak(k): says the k-th, false: the other page shows
import './gesture-row.css';

const STAYS = 4, STAYS_FINGERS = 6, STAYS_WORDS = 8, SAID = 1.2, LOOK = 0.25; // s
const HAND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.2 12.5V6.2M11.4 11.5V4M14.6 11.5V4.8M17.7 12.5V7.4"/><path d="M8.2 12v3.4L5 12.2M8.2 13c0 5 1.6 7.6 5 7.6s4.5-2.7 4.5-6.6V12"/></svg>';

export function createGestureRow({ list, side = null, fingers = () => false, doc = document }) {
  const el = (tag, cls) => { const e = doc.createElement(tag); if (cls) e.className = cls; return e; };
  const root = el('div'), hand = side && el('button', 'round hand'); let left = 0, wait = 0, G = null, at = -1, more = null, said = 0; // more: the second page, { buttons, say, on: does it show? }
  root.id = 'gestures'; root.hidden = true; root.setAttribute('role', 'group'); root.setAttribute('aria-label', 'Gestures');
  const buttons = list.map((g, i) => {
    const b = el('button'), k = el('kbd'), w = el('span'); b.type = 'button'; k.textContent = String(i + 1); w.textContent = g.word; b.append(k, w);
    b.addEventListener('click', () => { b.blur?.(); if (G?.start(g.id) && fingers()) shut(); }); // (or Space would press it once more)
    return b;
  });
  root.append(...buttons); doc.body.append(root);
  const shown = () => (more ? [...(more.on ? more.buttons : buttons), more.turn] : buttons);
  function turn(on) { more.on = on; at = -1; point(); more.turn.lastElementChild.textContent = on ? 'Gestures' : 'Say'; root.classList.toggle('says', on); root.setAttribute('aria-label', on ? 'Say' : 'Gestures'); root.replaceChildren(...shown()); }
  function speak(k) { const b = more.buttons[k]; if (!b || !more.say(k)) return; for (const x of more.buttons) x.classList.toggle('on', x === b); said = SAID; left = fingers() ? SAID : STAYS_WORDS; }
  if (hand) {
    hand.type = 'button'; hand.hidden = true; hand.innerHTML = HAND; hand.setAttribute('aria-label', 'Gestures'); hand.setAttribute('aria-expanded', 'false');
    hand.addEventListener('click', () => { hand.blur?.(); if (left > 0) shut(); else row.toggle(); }); hand.addEventListener('contextmenu', (e) => e.preventDefault()); side.append(hand);
  }
  const lay = (open) => { root.hidden = !open; hand?.setAttribute('aria-expanded', String(open)); };
  function shut() { if (left <= 0) return; left = 0; at = -1; point(); lay(false); }
  const point = () => { const l = shown(); for (let i = 0; i < l.length; i++) l[i].classList.toggle('at', i === at); };

  const row = {
    bind(gestures) { G = gestures; },
    get open() { return left > 0; },
    toggle() { if (left > 0 && !more) { shut(); return; } if (more) turn(left > 0 ? !more.on : !G?.can); left = more?.on ? STAYS_WORDS : fingers() ? STAYS_FINGERS : STAYS; lay(true); },
    mark(by) { const open = left > 0; if (!open) row.toggle(); const n = shown().length; at = open ? (Math.max(at, by < 0 ? 0 : -1) + by + n) % n : by < 0 ? n - 1 : 0; left = more?.on ? STAYS_WORDS : STAYS; point(); },
    take() { if (left <= 0 || at < 0) return false; if (at >= (more?.on ? more.buttons : buttons).length) { row.toggle(); at = 0; point(); } else if (more?.on) speak(at); else G?.start(list[at].id); return true; },
    get more() { return !!more; }, get keys() { return left > 0 && more?.on ? more.buttons.length : buttons.length; },
    speak(k) { if (left <= 0 || !more?.on) return false; speak(k); return true; },
    second(words, say) {
      if (more) { more.on = false; root.replaceChildren(...buttons); root.classList.remove('says'); more = null; shut(); } if (!words) return;
      const button = (key, text, act) => { const b = el('button'), k = el('kbd'), w = el('span'); b.type = 'button'; k.textContent = key; w.textContent = text; b.append(k, w); b.addEventListener('click', () => { b.blur?.(); act(); }); return b; };
      more = { on: false, say, buttons: words.map((w, k) => button(String(k + 1), w, () => speak(k))), turn: button('G', 'Say', () => row.toggle()) }; more.turn.className = 'turn'; root.replaceChildren(...shown());
    },
    show(n) { for (let i = 0; i < buttons.length; i++) { buttons[i].classList.toggle('on', i === n - 1); buttons[i].setAttribute('aria-pressed', String(i === n - 1)); } if (n && left > 0) left = STAYS; },
    update(dt, gestures) {
      if (said > 0 && (said -= dt) <= 0 && more) for (const b of more.buttons) b.classList.remove('on');
      if (left > 0 && ((left -= dt) <= 0 || (gestures.walks && !more?.on))) { left = 1; shut(); }
      if (!hand || !fingers() || (wait -= dt) > 0) return;
      wait = LOOK; const none = !gestures.can && !more; if (hand.hidden !== none) { hand.hidden = none; if (none) shut(); }
    },
  };
  return row;
}

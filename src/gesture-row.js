// The six gestures (src/gestures.js) in a row at the foot of the picture, for a few seconds: G opens it, with fingers a small button with a hand,
// which stands above the button of the hint (src/touch.js). It never comes by itself. It goes when one is chosen with a finger, with the first
// step, or after its time. Six words in one line, in the look of docs/ui.md; it costs no draw call, and nothing runs while it is shut but the
// question, four times a second and only where fingers play, whether the hand is of any use.
//
//   createGestureRow({ list, side, fingers }) -> { bind(gestures), toggle(), show(n), update(dt, gestures), open }
//     list: GESTURES; side: the buttons of src/touch.js, or null; fingers(): do they play just now?
//     show(n): the number of the gesture under way, 0 for none: it is lit
//     mark(by): opens it, then goes along it; take(): starts the one that is marked, false: none is (a gamepad: src/gamepad.js)
import './gesture-row.css';

const STAYS = 4, STAYS_FINGERS = 6, LOOK = 0.25; // s
const HAND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.2 12.5V6.2M11.4 11.5V4M14.6 11.5V4.8M17.7 12.5V7.4"/><path d="M8.2 12v3.4L5 12.2M8.2 13c0 5 1.6 7.6 5 7.6s4.5-2.7 4.5-6.6V12"/></svg>';

export function createGestureRow({ list, side = null, fingers = () => false, doc = document }) {
  const el = (tag, cls) => { const e = doc.createElement(tag); if (cls) e.className = cls; return e; };
  const root = el('div'), hand = side && el('button', 'round hand'); let left = 0, wait = 0, G = null, at = -1;
  root.id = 'gestures'; root.hidden = true; root.setAttribute('role', 'group'); root.setAttribute('aria-label', 'Gestures');
  const buttons = list.map((g, i) => {
    const b = el('button'), k = el('kbd'), w = el('span'); b.type = 'button'; k.textContent = String(i + 1); w.textContent = g.word; b.append(k, w);
    b.addEventListener('click', () => { b.blur?.(); if (G?.start(g.id) && fingers()) shut(); }); // (or Space would press it once more)
    return b;
  });
  root.append(...buttons); doc.body.append(root);
  if (hand) {
    hand.type = 'button'; hand.hidden = true; hand.innerHTML = HAND; hand.setAttribute('aria-label', 'Gestures'); hand.setAttribute('aria-expanded', 'false');
    hand.addEventListener('click', () => { hand.blur?.(); row.toggle(); }); hand.addEventListener('contextmenu', (e) => e.preventDefault()); side.append(hand);
  }
  const lay = (open) => { root.hidden = !open; hand?.setAttribute('aria-expanded', String(open)); };
  function shut() { if (left <= 0) return; left = 0; at = -1; point(); lay(false); }
  const point = () => { for (let i = 0; i < buttons.length; i++) buttons[i].classList.toggle('at', i === at); };

  const row = {
    bind(gestures) { G = gestures; },
    get open() { return left > 0; },
    toggle() { if (left > 0) { shut(); return; } left = fingers() ? STAYS_FINGERS : STAYS; lay(true); },
    mark(by) { if (left <= 0) { row.toggle(); at = by < 0 ? buttons.length - 1 : 0; } else at = (Math.max(at, by < 0 ? 0 : -1) + by + buttons.length) % buttons.length; left = STAYS; point(); },
    take() { if (left <= 0 || at < 0) return false; G?.start(list[at].id); return true; },
    show(n) { for (let i = 0; i < buttons.length; i++) { buttons[i].classList.toggle('on', i === n - 1); buttons[i].setAttribute('aria-pressed', String(i === n - 1)); } if (n && left > 0) left = STAYS; },
    update(dt, gestures) {
      if (left > 0 && ((left -= dt) <= 0 || gestures.walks)) { left = 1; shut(); }
      if (!hand || !fingers() || (wait -= dt) > 0) return;
      wait = LOOK; const none = !gestures.can; if (hand.hidden !== none) { hand.hidden = none; if (none) shut(); }
    },
  };
  return row;
}

// The panel in a lift: every floor it stops at, the lowest at the foot. Arrow up and down choose one, Home and End the lowest and
// the highest, Enter or E goes there; a click on a floor does both. src/interiors.js shows it while the player stands in the car, and moves the car.
//
//   const panel = createLiftPanel({ go });  panel.show(lift, floors, at)  panel.hide()  panel.ride(k, up)  panel.choice
//   floors: [{ label, what }], from the lowest to the highest; at: which one the car stands at; what: what everybody can use there
//
// choose() and floorsOf() are plain sums, for tools/test_lift_panel.mjs; without a document (a test) the panel only keeps the choice.

import './lift-panel.css';
import { choose, keyed } from './lift-floors.js';

export function createLiftPanel({ go, busy = () => false, doc = globalThis.document, win = globalThis }) {
  let lift = null, floors = [], at = 0, pick = 0, riding = false, rows = [];
  const el = (tag, name, parent) => { const e = doc.createElement(tag); if (name) e.className = name; parent?.append(e); return e; };
  const root = el('div');
  root.id = 'lift'; root.hidden = true; root.setAttribute('role', 'group'); root.setAttribute('aria-label', 'Lift');
  const head = el('div', 'head', root), arrow = el('i', '', head), now = el('b', '', head);
  const sight = el('div', 'sight', root), list = el('ol', '', sight);
  const voice = el('p', '', root); voice.setAttribute('role', 'status');
  doc.body.append(root);

  function build() {
    list.replaceChildren();
    rows = floors.map((f, i) => {
      const li = el('li', '', list), b = el('button', '', li);
      b.type = 'button'; b.tabIndex = -1;
      el('b', '', b).textContent = f.label;
      el('span', '', b).textContent = f.what;
      li.style.setProperty('--i', floors.length - 1 - i);
      b.addEventListener('mousedown', (e) => e.stopPropagation()); // (not a turn of the view)
      b.addEventListener('click', () => { b.blur(); if (riding || busy()) return; pick = i; draw(); go(i); });
      return li;
    });
    root.style.setProperty('--n', floors.length);
  }
  function draw() {
    // as many floors as fit are shown; the chosen one stays in the middle, but the list never leaves a gap at an end
    root.style.setProperty('--top', floors.length - 1 - pick);
    const seen = Math.min(floors.length, 9), first = Math.min(Math.max(floors.length - 0.5 - pick - seen / 2, 0), floors.length - seen);
    sight.classList.toggle('up', first > 0.1); sight.classList.toggle('down', first < floors.length - seen - 0.1);
    rows.forEach((li, i) => { li.classList.toggle('pick', i === pick); li.classList.toggle('here', i === at); });
    now.textContent = floors[at]?.label ?? '';
    root.classList.toggle('riding', riding);
    if (doc.body.classList.contains('touch')) rows[pick]?.scrollIntoView({ block: 'center' }); // (there a finger pushes the list: src/touch.css)
  }
  /** The keys: before the player's own, which turn the view with the same arrows. */
  function onKey(e) {
    if (!lift || root.hidden || busy() || e.ctrlKey || e.metaKey || e.altKey) return;
    const to = keyed(e.code, pick, floors.length, e.repeat), enter = e.code === 'Enter' || e.code === 'NumpadEnter';
    if (to === null && !enter) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (riding) return;
    if (enter) { if (!e.repeat) go(pick); return; }
    if (to === pick) return;
    pick = to; draw();
    voice.textContent = `Floor ${floors[pick].label}${floors[pick].what ? `, ${floors[pick].what}` : ''}`;
  }
  win.addEventListener('keydown', onKey, true);

  return {
    root,
    get choice() { return pick; },
    get shown() { return !!lift && !root.hidden; },
    show(l, f, i) {
      if (l !== lift) { lift = l; floors = f; at = i; pick = choose(i, 1, f.length); riding = false; build(); draw(); }
      if (root.hidden && !busy()) { root.hidden = false; draw(); } else root.hidden = busy();
    },
    /** On the way: the car passes floor k; up: 1 or -1. */
    ride(k, up) { if (riding && k === at) return; riding = true; at = k; root.classList.toggle('down', up < 0); draw(); },
    arrive(k) { riding = false; at = k; pick = k; draw(); },
    hide() { if (!lift) return; lift = null; root.hidden = true; voice.textContent = ''; },
  };
}

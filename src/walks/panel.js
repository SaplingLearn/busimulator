// The walks in the view from above (src/overview.js): the button "Walks" at the foot of it, the list, and one walk with its whole line on the ground, its
// places numbered, and the button that begins it. The words stand in the card of the view from above (src/overview.css); only what is
// its own is in walks.css. Nothing of it is there before that view is opened for the first time.
//
//   const panel = createWalksPanel({ walks, ctx, systems, root, before, changed, see, goTo, leave, focus, company })
//   panel.marks()   the numbered signs: of the walk one looks at, else of what is left of the one under way
//   panel.shown     the walk whose line is seen; panel.line.update(height)     panel.open(), .close(byKey), .isOpen, .show(walk)
import { createWayLine } from '../overview-way.js';
import { minutes, onFoot } from '../walk-times.js';
import { low } from './index.js';

const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const WIDE = 1.2; // so much wider than the walk is what one sees of the ground

export function createWalksPanel({ walks, ctx, systems, root, before, changed, see, goTo, leave, focus, company }) {
  const button = el('button', 'walks-button', 'Walks'), card = el('section', 'card walks'), line = createWayLine(ctx, systems.people.places), signs = new Map();
  let shown = null, open = false; card.hidden = true; button.type = 'button'; button.setAttribute('aria-expanded', 'false'); card.setAttribute('aria-labelledby', 'walks-name');
  button.onclick = () => { if (open) close(true); else list(); }; root.insertBefore(button, before); root.insertBefore(card, before);

  const marksOf = (w) => { if (!signs.has(w)) signs.set(w, w.stations.map((s, i) => ({ id: `walk/${w.id}/${i}`, kind: 'walk', no: i + 1, name: s.name, x: s.at[0], y: (s.y ?? 0) + 2, z: s.at[1], rank: 1, upTo: Infinity, of: s.of }))); return signs.get(w); };
  const times = (w) => `${onFoot(walks.routeOf(w).long)}, ${w.stations.length} places`;
  const does = (words, act, cls = '') => { const b = el('button', cls, words); b.type = 'button'; b.onclick = act; return b; };
  /** What stands in the card; the first button takes the focus. */
  function fill(title, ...rest) {
    const shut = does('\u00d7', () => close(true), 'shut'), h = el('h2', '', title); shut.setAttribute('aria-label', 'Close'); h.id = 'walks-name';
    card.replaceChildren(h, ...rest.filter(Boolean), shut); card.hidden = false; open = true; button.setAttribute('aria-expanded', 'true'); card.scrollTop = 0; changed(); (card.querySelector('.go') ?? card.querySelector('button')).focus({ preventScroll: true });
  }
  function list() {
    unline(); const ul = el('ul');
    for (const w of walks.list) {
      const li = el('li'), b = does('', () => show(w)), on = walks.now?.walk === w; b.append(el('b', '', w.title), el('span', '', on ? `You are on it: ${walks.now.step + 1} of ${w.stations.length}` : times(w)), el('span', 'line', w.line)); if (on) b.classList.add('on'); li.append(b); ul.append(li);
    }
    fill('Walks', ul);
  }
  /** One walk: all of its line, its places, and how to begin. */
  function show(w) {
    const r = walks.routeOf(w), on = walks.now?.walk === w, act = el('div', 'do'), all = does('All walks', list), said = company(), errand = systems.errands?.state; shown = w; line.show(r.points, 'walks', true);
    const far = on ? 0 : walks.toBegin(w), name = low(w.stations[0].name), here = far < 60;
    const where = on ? `You are on it: ${walks.now.step + 1} of ${w.stations.length}.` : here ? 'It begins where you are.' : `It begins at ${name}, ${minutes(far)} minute${minutes(far) === 1 ? '' : 's'} from here.`;
    if (on) act.append(does('Go on', () => { walks.first(); leave(); }, 'go'), does('End the walk', () => { walks.stop(); show(w); }), all);
    else if (here) act.append(does('Start', () => begin(w), 'go'), all);
    else act.append(does('Go there and start', () => begin(w, true), 'go'), does('Start from here', () => begin(w)), all);
    fill(w.title, el('p', 'far', times(w)), el('p', '', w.line), el('p', '', where), errand && el('p', 'with', 'Your errand comes first. The walk waits for you.'), !here && !on && said && el('p', 'with', said), act); frame(r.points);
  }
  function begin(w, there = false) {
    const s = w.stations[0]; walks.start(w.id);
    if (there) { const y = systems.people.places.groundY(s.at[0], s.at[1], s.y ?? 0), to = s.look ?? s.at; goTo({ x: s.at[0], y, z: s.at[1], yaw: Math.atan2(s.at[0] - to[0], s.at[1] - to[1]) }); } else leave();
  }
  /** All of it into the picture, beside the card or above it. */
  function frame(points) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const [x, z] of points) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const W = globalThis.innerWidth, H = globalThis.innerHeight, r = card.getBoundingClientRect(), beside = r.width < W * 0.6, tan = Math.tan((ctx.camera.fov * Math.PI) / 360), w = beside ? (W - r.width) / W : 1, h = beside ? 1 : Math.max(0.3, (H - r.height) / H);
    const d = Math.max(((x1 - x0) * WIDE) / (2 * tan * (W / H) * w), ((z1 - z0) * WIDE) / (2 * tan * h));
    see((x0 + x1) / 2 + (beside ? (1 - w) * tan * (W / H) * d : 0), (z0 + z1) / 2 + (beside ? 0 : (1 - h) * tan * d), d);
  }
  function unline() { shown = null; line.clear(); }
  function close(byKey = false) { if (!open) return; open = false; unline(); card.hidden = true; button.setAttribute('aria-expanded', 'false'); changed(); if (byKey) button.focus({ preventScroll: true }); else focus(); }

  return {
    button, card, line, open: list, close, show, get isOpen() { return open; }, get shown() { return shown; },
    marks: () => { const n = walks.now; return shown ? marksOf(shown) : n ? marksOf(n.walk).slice(n.step) : []; },
  };
}

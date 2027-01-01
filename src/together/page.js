// The page "Walk with a friend" in the menu over the game (#menu-together in play.html, docs/ui.md): before, what the others will see, and the button that makes the link; then who is here, where
// they are, and how to hide one or to leave. What it says is drawn anew only when something has changed, so the focus stays where it is.
//
//   createPage({ doc, door }) -> { update(dt), draw() }       door: ./start.js { walk, invite(), goTo(friend), leave(), across(friend) }
import { MODES } from './wire.js';
import { whereIs } from './tags.js';

export const SAYS = {
  before: 'Send somebody the link, and you walk here together: the same place, the same hour. Up to eight of you.',
  sees: 'Whoever has the link sees where you walk, what you wear and what you say with the keys. Nothing is stored.',
  calls: 'Connecting.', alone: 'Nobody is here yet. Whoever opens your link comes to you; you can go on walking meanwhile.',
  hours: 'The hour and the day are the same for all of you. Whoever turns them turns them for all.',
  lost: 'The connection is gone. It is being tried again.', over: 'The connection is gone. You walk alone.', full: 'There are eight of them already. You walk alone.',
  old: 'One of you has an older version of the game. Load the page again, both of you, then it works.', shut: 'Walking together is switched off just now.', rests: 'You have been away for a while. One moment.',
};
const GOES = new Set(['foot', 'bike']);

export function createPage({ doc = document, door }) {
  const screen = doc.getElementById('loading'), page = doc.getElementById('menu-together'), body = page.querySelector('.body'), el = (tag, cls, text, up) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; up?.append(e); return e; };
  const button = (text, cls, act, up) => { const b = el('button', cls, '', up); b.type = 'button'; if (typeof text === 'string') b.textContent = text; else for (const [k, t] of Object.entries(text)) { const s = el('span', '', t, b); s.dataset[k] = ''; } b.addEventListener('click', act); return b; };
  let was = '', wait = 0; const rows = new Map();
  const open = () => !screen.hidden && screen.dataset.at === 'together', COPY = { mouse: 'Copy the link', fingers: 'Share the link' };
  const names = (l) => l.map((f) => `${f.n}${f.name}${f.hidden}`).join();

  function draw() {
    const w = door.walk, state = w?.state ?? 'none', friends = w?.friends ?? [], now = `${state}|${w?.me.name}|${names(friends)}`; if (now === was) return; was = now;
    const on = doc.activeElement, mine = body.contains(on) || on?.id === 'menu-back', kept = on?.dataset?.key; rows.clear(); body.replaceChildren();
    const top = el('div', 'group', '', body), here = state === 'here', again = ['over', 'full', 'old', 'shut'].includes(state);
    if (here) { const p = el('p', '', 'You are called ', top); el('b', '', w.me.name, p); p.append('.'); } else el('p', '', SAYS[state] ?? SAYS.before, top);
    if (here && !friends.length) el('p', 'note', SAYS.alone, top);
    if (friends.length) {
      const list = el('ul', 'who', '', el('div', 'group', '', body));
      for (const f of friends) {
        const li = el('li', f.hidden ? 'off' : '', '', list), name = el('b', '', f.name, li), at = el('span', '', '', li), box = el('div', '', '', li); void name;
        const go = button('Go there', '', () => door.goTo(f), box), hide = button(f.hidden ? 'Show' : 'Hide', '', () => w.hide(f.n, !f.hidden), box); go.dataset.key = `go${f.n}`; hide.dataset.key = `hide${f.n}`; go.setAttribute('aria-label', `Go to ${f.name}`); hide.setAttribute('aria-label', `${f.hidden ? 'Show' : 'Hide'} ${f.name}`);
        rows.set(f, { at, go });
      }
    }
    const foot = el('div', 'group', '', body); if (!again || state === 'over') { const b = button(COPY, 'go', () => door.invite(), foot); b.dataset.key = 'copy'; }
    el('p', 'note', SAYS.sees, foot); if (here && friends.length) el('p', 'note', SAYS.hours, foot);
    if (w && !again) { const b = button('Leave', '', () => door.leave(), el('div', 'foot', '', foot)); b.dataset.key = 'leave'; }
    where(); if (open() && mine) { const l = [...body.querySelectorAll('button')].filter((b) => !b.hidden); (l.find((b) => b.dataset.key === kept) ?? l[0] ?? doc.getElementById('menu-back'))?.focus({ preventScroll: true, focusVisible: true }); }
  }
  function where() { for (const [f, r] of rows) { const t = whereIs(f, door.across(f)); if (r.at.textContent !== t) r.at.textContent = t; const no = !(f.far > 4) || !GOES.has(MODES[f.mode]) || !door.canGo; if (r.go.hidden !== no) r.go.hidden = no; } }
  draw();
  return { draw, get open() { return open(); }, update(dt) { if (!open() || (wait -= dt) > 0) return; wait = 0.5; draw(); where(); } };
}

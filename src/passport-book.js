// The progress as one sees it: five pages over the running game (B, or "Progress" in the menu), and the notice at the edge of the picture when
// something is new. What is collected: src/passport.js; what stands on the pages: src/passport-pages.js; pictures: src/passport-stamps.js,
// src/passport-found.js, src/passport-gifts.js; the look: src/passport-book.css with the names of src/ui.css (docs/ui.md).
//
//   const book = createPassportBook({ passport, wardrobe, records, today, secrets, player, clock, errands, encounters, firsts, ready: () => playing })
//   book.open(page?), book.close(), book.isOpen, book.page
//   book.update(dt, camera)     every picture: while clothes are tried on, the lens goes round to the player's front
//   book.through                it was left with Tab: straight into the game, past the menu it was opened from
//
// Keys: 1 to 5 the pages, arrows from one thing to the next, B or Esc back, Tab into the game. While it is open no key reaches the game and the mouse
// is free. A page is made when it is turned to; while the book is shut nothing of it runs.
import './passport-book.css';
import { markSvg } from './passport-found.js';
import { giftsOf, paintGift } from './passport-gifts.js';
import { GROUPS, PAGES, createPages } from './passport-pages.js';
import { STRETCHES } from './passport-places.js';
import { stampSvg } from './passport-stamps.js';
import { TITLES } from './passport.js';
import { WEEK } from './clock.js';

const NOTE = 7, SHORT = 2.5; // s that the notice stays; at least, when the next one waits
const AGAIN = 1;             // s between two looks whether "Today" has changed
const LENS = { yaw: 0.42, pitch: 0.05, distance: 4.3, swing: 0.16, turn: 30, there: 0.7 }; // as in src/menu.js: rad from his front, m, s for once to and fro; s until the lens is there
const ASIDE = { you: 0.2, places: 0.24, found: 0.24, today: 0.22, wear: 0.16 }, DOWN = 0.22; // share of the picture by which it moves over, so that he stands beside the words; in a high window, where he tries things on, under them

const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const TICK = '<svg class="mark" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="24" class="a"/><path d="M21 33l8 8 15-17" class="l hl" stroke-width="5.5"/></svg>';
const stampDay = (w) => (w && (w.day || w.hours) ? `${WEEK[((w.day % 7) + 7) % 7].slice(0, 3)} ${Math.floor(w.hours) % 24}:${String(Math.floor((w.hours % 1) * 60)).padStart(2, '0')}`.toUpperCase() : '');
const css = (c) => `#${c.toString(16).padStart(6, '0')}`;

export function createPassportBook({ passport, wardrobe, records = null, today = null, secrets = [], player, clock, errands = [], encounters = [], firsts = [], ready = () => true }) {
  const gifts = giftsOf(passport.events), pages = createPages({ passport, wardrobe, records, today, secrets, encounters, firsts, errands, player, clock });
  const fresh = new Set();  // what has come since it was last open: '<kind>/<id>'
  let root = null, page = 0, group = GROUPS[0].id, open = false, locked = false, before = null, through = false, last = null, asked = false;
  const still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

  // ---- the notice at the edge of the picture ----------------------------------------------------------------------------------
  const note = el('div'), queue = []; note.id = 'found'; note.hidden = true; note.setAttribute('role', 'status'); document.body.append(note);
  let gone = 0, since = 0;
  /** [picture, name, line] of what is new; null: nothing is said of it. */
  function words({ kind, id, goal }) {
    const of = (l) => l.find((q) => q.id === id), n = (k) => `${passport.counted(k)} of ${passport.total(k)}`;
    if (kind === 'place') { const p = of(passport.places); return p && [stampSvg(p.id), p.name, passport.count('place') === 1 ? 'Your first stamp.' : p.note]; }
    if (kind === 'gift') { const g = gifts.find((q) => q.key === id); return g && [paintGift(g, 150), g.name, 'It is yours now.']; }
    if (kind === 'stop') return [TICK, TITLES[+id][1], wardrobe.gives('stop', id) || 'That is what they call you now.'];
    if (kind === 'district') return [TICK, `${STRETCHES.find((s) => s.id === id)?.name}: every stamp`, wardrobe.gives('district', id) || 'You have been everywhere here.'];
    if (kind === 'encounter') { const e = of(encounters); return e && [markSvg(id) || TICK, e.title, `Met ${n('encounter')}`]; }
    if (kind === 'first') { const e = of(firsts); return e && [TICK, e.name, e.note]; }
    if (kind === 'secret') { const e = of(secrets); return e && [TICK, e.name, e.note]; }
    if (kind === 'event') { const e = of(passport.events); return e && [TICK, e.title, 'You were there.']; }
    if (kind === 'errand') { const e = of(errands); return e && [TICK, e.title, 'Done.']; }
    if (kind === 'day') return [TICK, `${WEEK[passport.when('day', id)?.day % 7] ?? 'Today'}'s ticket`, 'All three things of the day.'];
    if (kind === 'goal') return [TICK, goal.goal.text, goal.left ? `${goal.left} more for today.` : 'All three of today.'];
    return null;
  }
  function show() {
    clearTimeout(gone); let w = null; while (queue.length && !w && !open) w = words(queue.shift());
    if (!w || open) { note.hidden = true; queue.length = 0; return; }
    const pic = el('div', 'pic'), say = el('div', 'say'); if (typeof w[0] === 'string') pic.innerHTML = w[0]; else pic.append(w[0]);
    say.append(el('b', '', w[1]), el('span', '', w[2])); note.replaceChildren(pic, say, el('kbd', '', 'B')); note.hidden = false;
    note.classList.remove('in'); void note.offsetWidth; note.classList.add('in');
    since = performance.now(); gone = setTimeout(show, (queue.length ? SHORT : NOTE) * 1000);
  }
  const next = () => { if (note.hidden) show(); else { clearTimeout(gone); gone = setTimeout(show, Math.max(0, SHORT * 1000 - (performance.now() - since))); } };
  passport.on((what) => {
    if (!what) { fresh.clear(); queue.length = 0; last = null; if (open) fill(); return; }
    if (what.kind !== 'stop' && what.kind !== 'district') { fresh.add(`${what.kind}/${what.id}`); last = what; }
    if (open) fill(); else { queue.push(what); next(); }
  });
  today?.on?.((w) => { if (open) { if (PAGES[page].id === 'today') fill(); } else if (w.left || passport.when('day', today.ticket)?.day !== clock?.day) { // (the ticket itself is told by the passport, the first time)
    queue.push({ kind: 'goal', id: w.goal.id, goal: w }); next(); } });

  // ---- the pages --------------------------------------------------------------------------------------------------------------
  let title = null, tabs = [], body = null, tell = null, foot = null;
  function build() {
    root = el('div'); root.id = 'passport'; root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Your progress');
    const words = el('div', 'words'), nav = el('div', 'tabs'); title = el('h2'); nav.setAttribute('role', 'tablist'); nav.setAttribute('aria-label', 'Pages');
    tabs = PAGES.map((q, i) => { const b = el('button'); b.type = 'button'; b.dataset.key = `tab/${q.id}`; b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', 'passport-page'); b.append(el('span', '', q.name), el('kbd', '', String(i + 1))); b.onclick = () => turnTo(i, b.dataset.key); nav.append(b); return b; });
    body = el('div', 'body'); body.id = 'passport-page'; body.setAttribute('role', 'tabpanel'); foot = el('div', 'foot');
    words.append(title, nav, body, foot); root.append(el('div', 'dark'), words); document.body.append(root);
  }
  const button = (key, cls, does, ...inside) => { const b = el('button', cls); b.type = 'button'; b.dataset.key = key; b.append(...inside); b.onclick = () => { b.focus({ preventScroll: true }); does?.(b); }; return b; };
  const isNew = (b, kind, id) => { if (fresh.has(`${kind}/${id}`)) b.classList.add('new'); return b; };
  const heading = (t, more = '') => { const h = el('h3', '', t); if (more) h.append(el('span', '', more)); return h; };

  /** Beside the things: the one that is looked at, large. */
  function describe(item, pic) {
    tell.className = `tell${item.have ? '' : ' gap'}${pic ? '' : ' plain'}`; const p = el('div', 'pic'); if (typeof pic === 'string') p.innerHTML = pic; else if (pic) p.append(pic);
    tell.replaceChildren(...(pic ? [p] : []), el('b', '', item.have || item.name !== 'Not yet' ? item.name : 'Not yet'), el('p', '', item.text)); if (item.when) tell.append(el('small', '', item.when));
  }
  const newest = (items, kind) => { const l = items.filter((i) => fresh.has(`${kind}/${i.id}`)); return l.at(-1) ?? items.find((i) => !i.have) ?? items[0]; };
  /** Things in rows, and the one that has the focus described beside them. */
  function shelf(kind, item, small, large) {
    const b = button(`${kind}/${item.id}`, `thing${item.have ? '' : ' gap'}`, null); b.setAttribute('aria-label', `${item.have ? item.name : `Not yet. ${item.text}`}`);
    if (typeof small === 'string') b.innerHTML = small; else b.append(small);
    const look = () => { for (const o of body.querySelectorAll('.at')) o.classList.remove('at'); b.classList.add('at'); describe(item, large()); }; b.onfocus = look; b.onmouseenter = look;
    return isNew(b, kind, item.id);
  }

  const draw = {
    you() {
      const v = pages.you(); title.textContent = v.title; const way = el('div', 'way'), bar = el('i'); bar.style.width = `${(v.share * 100).toFixed(1)}%`;
      way.append(el('p', '', v.line)); if (v.next) { const p = el('p', 'next', `${v.next.more} `); p.append(el('b', '', v.next.what)); const line = el('div', 'bar'); line.append(bar); way.append(p, line); }
      const l = el('section'), r = el('section'); l.append(heading('Collected'));
      for (const c of v.counts) l.append(button(`count/${c.name}`, 'row', () => { if (c.group) group = c.group; turnTo(PAGES.findIndex((q) => q.id === c.page), null); }, el('span', '', c.name), el('b', '', `${c.n} of ${c.of}`)));
      if (v.records.length) { r.append(heading('Against yourself')); for (const q of v.records) { const d = el('div', `row${q.value ? '' : ' gap'}`); d.append(el('span', '', q.name), el('b', '', q.value || 'not yet')); r.append(d); } }
      const two = el('div', 'two'); two.append(l, r); body.append(way, two);
    },
    places() {
      const v = pages.places(), box = el('div', 'beside'), l = el('div', 'shelves'); title.textContent = v.title; tell = el('div', 'tell'); tell.setAttribute('aria-live', 'polite'); let first = null;
      for (const s of v.rows) {
        const row = el('div', 'shelf'); l.append(heading(s.name, `${s.n} of ${s.of}. ${s.prize}.`), row);
        for (const i of s.items) row.append(shelf('place', i, stampSvg(i.id), () => stampSvg(i.id, { when: stampDay(i.at) })));
      }
      first = newest(v.rows.flatMap((s) => s.items), 'place'); box.append(l, tell); body.append(box); return `place/${first.id}`;
    },
    found() {
      const v = pages.found(group), box = el('div', 'beside'), l = el('div', 'shelves'), row = el('div', 'groups'); title.textContent = v.title; tell = el('div', 'tell'); tell.setAttribute('aria-live', 'polite');
      for (const g of v.groups) { const b = button(`group/${g.id}`, 'word', () => { if (group === g.id) return; group = g.id; fill(`group/${g.id}`); }, el('span', '', g.name)); b.setAttribute('aria-pressed', String(g.id === v.group.id)); row.append(b); }
      const at = v.groups.find((g) => g.id === v.group.id), things = el('div', v.group.pic ? 'shelf' : v.items.length > 12 ? 'lines many' : 'lines'); l.append(row, heading(v.group.say, `${at.n} of ${at.of}`), things);
      const pic = (i, size) => (i.gift ? paintGift(i.gift, size) : i.svg);
      for (const i of v.items) things.append(v.group.pic ? shelf(v.group.id, i, pic(i, 80), () => pic(i, 300)) : shelf(v.group.id, i, el('span', '', i.line), () => null));
      const first = newest(v.items, v.group.id); box.append(l, tell); body.append(box); if (first) describe(first, pic(first, 300) || null); return first ? `${v.group.id}/${first.id}` : `group/${v.group.id}`;
    },
    today() {
      const v = pages.today(), two = el('div', 'two'), l = el('section'), r = el('section'); title.textContent = v.title; title.append(el('span', '', v.time));
      l.append(heading('Three things')); for (const g of v.goals) { const d = el('div', `goal${g.done ? ' done' : ''}`), p = el('p'); d.tabIndex = -1; p.append(el('b', '', g.text), el('span', '', g.done ? 'Done.' : g.part ? `${Math.floor(g.part * 100)}% of it` : g.hint)); d.append(el('i'), p); l.append(d); }
      const week = el('div', 'week'); for (const d of v.week) { const s = el('span', `${d.have ? 'on' : ''}${d.today ? ' now' : ''}`, d.short); s.title = d.have ? `${d.name}: yours` : d.name; week.append(s); } l.append(heading('Tickets of the week', v.ticket), week);
      const rows = (t, list) => { if (!list.length) return; r.append(heading(t)); for (const e of list) { const d = el('div', `row${e.seen ? ' seen' : ''}`); d.append(el('span', '', e.title), el('b', '', e.when)); r.append(d); } };
      rows('Going on now', v.board.filter((e) => e.now)); rows('Later today', v.board.filter((e) => !e.now)); if (!v.board.length) r.append(heading('Going on now'), el('p', 'none', 'Nothing more today. Listen to the trees.'));
      two.append(l, r); body.append(two); return 'tab/today';
    },
    wear() {
      const v = pages.wear(), l = el('div', 'rack'); title.textContent = v.title; let first = null;
      for (const q of v.rows) {
        const row = el('div', `choice${q.locked ? ' gap' : ''}${q.of ? ' under' : ''}`); if (q.locked) { row.append(el('span', '', q.name), el('b', '', q.locked)); l.append(row); continue; }
        row.dataset.row = q.id; row.dataset.key = `wear/${q.id}`; row.tabIndex = 0; row.setAttribute('role', 'spinbutton'); row.setAttribute('aria-label', q.of ? `${q.of}, colour` : q.name); row.setAttribute('aria-valuetext', q.value); first ??= row.dataset.key;
        const turn = (by) => { const b = el('button', by < 0 ? 'less' : 'more'); b.type = 'button'; b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); b.onclick = () => { row.focus({ preventScroll: true }); choose(q.id, by); }; return b; };
        row.append(el('span', '', q.name)); const what = el('div', 'what'); what.append(el('b', '', q.value), turn(-1), turn(1)); row.append(what);
        if (q.swatches) { const dots = el('div', 'dots'); for (const s of q.swatches) { const d = el('button', `dot${s.on ? ' on' : ''}${s.color === null ? ' none' : ''}`); d.type = 'button'; d.tabIndex = -1; d.title = s.name; d.setAttribute('aria-hidden', 'true'); if (s.color !== null) d.style.background = css(s.color); d.onclick = () => { row.focus({ preventScroll: true }); choose(q.id, 0, s.color); }; dots.append(d); } row.append(dots); }
        l.append(row);
      }
      body.append(l); return first;
    },
  };
  function choose(id, by, to) { if (!pages.step(id, by, to)) return; const f = () => { if (open && PAGES[page].id === 'wear') fill(`wear/${id}`); }; f(); if (id === 'who') { let n = 0; const was = player.characterName, t = setInterval(() => { if (player.characterName !== was || ++n > 40) { clearInterval(t); f(); } }, 50); } }

  /** Makes the page; `key`: what has the focus then (undefined: what had it, null: what the page begins with). */
  function fill(key) {
    const q = PAGES[page], had = key === undefined ? document.activeElement?.dataset?.key : key, y = body.scrollTop, same = body.dataset.page === q.id; body.replaceChildren(); tell = null; root.dataset.page = body.dataset.page = q.id;
    const first = draw[q.id]() ?? null; tabs.forEach((b, i) => { b.setAttribute('aria-selected', String(i === page)); b.tabIndex = i === page ? 0 : -1; });
    foot.replaceChildren(button('back', '', () => close(), el('span', '', 'Back'), el('kbd', '', 'Esc'))); if (q.id === 'you' && passport.marks()) foot.append(...startOver());
    if (same) body.scrollTop = y; else body.scrollTop = 0; const find = (k) => k && root.querySelector(`[data-key="${CSS.escape(k)}"]`); if (first && tell && !tell.childNodes.length) { find(first)?.onfocus?.(); }
    stand(find(had) ?? find(first) ?? tabs[page], !same);
  }
  function startOver() {
    if (!asked) return [button('over', 'quiet', () => { asked = true; fill('keep'); }, el('span', '', 'Start over'))];
    return [el('span', 'ask', 'Throw everything away?'), button('keep', '', () => { asked = false; fill('over'); }, el('span', '', 'Keep it')), button('sure', '', () => { asked = false; passport.clear(); fill('back'); }, el('span', '', 'Throw it away'))];
  }
  const stand = (b, top = false) => { if (!b) return; b.focus({ preventScroll: true, focusVisible: true }); if (!top) b.scrollIntoView({ block: 'nearest' }); };
  function turnTo(i, key = null) { i = Math.max(0, Math.min(PAGES.length - 1, i)); asked = false; if (i !== page && PAGES[page].id === 'wear') lensBack(); page = i; if (open) fill(key); }

  // ---- the lens while clothes are tried on -------------------------------------------------------------------------------------------
  let lens = null, eye = null, far = 0, t = 0, again = 0, sign = '';
  /** The lens is shifted, not turned: walls stay upright (as in src/menu.js). */
  const aside = (v) => { if (!(v > 1e-3)) { eye.clearViewOffset(); eye = null; far = 0; return; } const a = eye.aspect, tall = a < 1; eye.setViewOffset(a, 1, tall ? 0 : -v * a, tall ? -v * (DOWN / ASIDE.wear) : 0, a, 1); };
  function lensBack() { if (!lens) return; player.pose(null, lens.was); lens = null; }
  function update(dt, camera) {
    if (open && PAGES[page].id === 'wear') {
      if (!lens) { lens = { was: player.cameraYaw, front: player.yaw + Math.PI + LENS.yaw }; t = 0; } if (!still?.matches) t += dt;
      player.pose({ yaw: lens.front + LENS.swing * Math.sin((t * 2 * Math.PI) / LENS.turn), pitch: LENS.pitch, distance: LENS.distance });
    }
    if (open) eye = camera; if (eye) { const to = !open || (eye.aspect < 1 && PAGES[page].id !== 'wear') ? 0 : ASIDE[PAGES[page].id]; far += (to - far) * (still?.matches ? 1 : Math.min(1, (dt * 4) / LENS.there)); aside(far); }
    if (open && PAGES[page].id === 'today' && (again += dt) > AGAIN) { again = 0; const s = JSON.stringify(pages.today()); if (s !== sign) { sign = s; fill(); } }
  }

  // ---- open, shut -------------------------------------------------------------------------------------------------------------
  const pageOf = ({ kind }) => (kind === 'place' ? 1 : kind === 'day' ? 3 : 2);
  function openIt(to) {
    if (open || !ready()) return; if (!root) build();
    open = true; through = false; locked = !!document.pointerLockElement; before = document.activeElement; note.hidden = true; clearTimeout(gone); queue.length = 0;
    player.release?.(); document.exitPointerLock?.(); page = to ?? (last ? pageOf(last) : page); if (last && to === undefined && GROUPS.some((g) => g.id === last.kind)) group = last.kind; last = null; asked = false;
    root.hidden = false; fill(null);
  }
  function close(straight = false) {
    if (!open) return; open = false; through = straight; root.hidden = true; lensBack(); fresh.clear(); asked = false; body.replaceChildren(); delete body.dataset.page;
    if (before?.isConnected && before !== document.body) before.focus?.({ preventScroll: true }); else document.activeElement?.blur?.();
    if (locked) try { player.lock?.(); } catch { /* refused: a click takes the mouse again */ }
  }

  // ---- keys -------------------------------------------------------------------------------------------------------------------
  /** All one can stand on, in the order of the page. */
  const spots = () => [...root.querySelectorAll('[data-key]')].filter((b) => b.tabIndex >= 0 && b.offsetParent);
  /** The nearest in that direction, by where things are: along the row first. */
  function towards(dx, dy) {
    const on = document.activeElement, all = [...root.querySelectorAll('[data-key]')].filter((b) => b.offsetParent && b !== on); if (!root.contains(on)) return all[0];
    const a = on.getBoundingClientRect(), ax = a.left + (dy ? Math.min(a.width / 2, 20) : a.width / 2), ay = a.top + a.height / 2; let best = null, least = Infinity;
    for (const b of all) {
      if (dy && b.closest('.tabs') && b.getAttribute('aria-selected') !== 'true') continue; if (dy && b.closest('.groups') && b.getAttribute('aria-pressed') !== 'true') continue; // (up into a row of words: to the chosen one)
      const r = b.getBoundingClientRect(), bx = r.left + (dy ? Math.min(r.width / 2, 20) : r.width / 2), by = r.top + r.height / 2, on1 = dx ? (bx - ax) * dx : (by - ay) * dy, off = Math.abs(dx ? by - ay : bx - ax);
      if (on1 < (dx ? 4 : Math.min(a.height, r.height) / 2) || (dx && off > Math.max(a.height, r.height) / 2)) continue; const words = b.closest('.tabs, .groups, .foot'), d = on1 + (dy && words ? 0 : off * 2.2); if (d < least) { least = d; best = b; }
    }
    return best;
  }
  // The listener takes them before the game does (capture); Enter and Space go on to the button that has the focus.
  globalThis.addEventListener('keydown', (e) => {
    const plain = !e.ctrlKey && !e.metaKey && !e.altKey, typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '');
    if (!open) { if (e.code === 'KeyB' && plain && !e.repeat && !typing && ready()) { e.preventDefault(); e.stopImmediatePropagation(); openIt(); } return; }
    if (!plain || e.code === 'KeyX') return; // (X: sound off, on, as everywhere)
    e.stopImmediatePropagation(); const on = document.activeElement, step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code], digit = /^(?:Digit|Numpad)([1-5])$/.exec(e.code);
    if ((e.code === 'KeyB' && !e.repeat) || e.code === 'Escape') { e.preventDefault(); if (!e.repeat) close(); return; }
    if (e.code === 'Tab') { e.preventDefault(); if (e.shiftKey) { const l = spots(); stand(l[(l.indexOf(on) - 1 + l.length) % l.length]); } else if (!e.repeat) close(true); return; }
    if (digit) { e.preventDefault(); if (!e.repeat) turnTo(digit[1] - 1); return; }
    const row = on?.dataset?.row;
    if (row && (step?.[0] || /^(Enter|NumpadEnter|Space)$/.test(e.code))) { e.preventDefault(); choose(row, step?.[0] || 1); return; }
    if (e.repeat && /^(Enter|NumpadEnter|Space)$/.test(e.code)) { e.preventDefault(); return; }
    if (!step) return; e.preventDefault();
    const tab = tabs.indexOf(on); if (tab >= 0 && step[0]) { const i = tab + step[0]; if (tabs[i]) turnTo(i, tabs[i].dataset.key); return; }
    const to = towards(...step); if (to) { stand(to); if (to.closest('.groups') && step[0]) to.click(); } else if (step[1]) body.scrollTop += step[1] * 80;
  }, { capture: true });

  return { open: openIt, close, turnTo, update, get isOpen() { return open; }, get page() { return PAGES[page].id; }, get through() { return through; }, get mark() { return note; } };
}

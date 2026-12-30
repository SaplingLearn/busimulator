// The campus passport as one sees it: the book (B), and the small stamped mark at the edge of the screen when something is
// new. What is in it: src/passport.js; the pictures: src/passport-stamps.js; the look: src/passport-book.css.
//
//   const book = createPassportBook({ passport, player, clock, errands, ready: () => playing })
//   book.open(page?), book.close(), book.isOpen, book.page
//
// Seven openings, the stops of a line over the book: the bearer with the map, one for each stretch of the avenue, things, and
// events with errands. While it is open no key reaches the game (the player stands still) and the mouse is free. The page is made
// when it is first opened, and an opening each time it is turned to: nothing runs while the book is shut.
import './passport-book.css';
import { STRETCHES } from './passport-places.js';
import { INKS, stampSvg } from './passport-stamps.js';
import { giftsOf, paintGift } from './passport-gifts.js';
import { portrait } from './passport-portrait.js';
import { TITLES } from './passport.js';
import { toWorld } from './frame.js';
import { STOPS, KENMORE_LNGLAT } from './transit-data.js';
import { WEEK } from './clock.js';

const NOTE = 7, SHORT = 2.5; // s that the mark stays; at least, when the next one waits
const TURN = 380;          // ms to turn a leaf
const PAGES = [{ id: 'bearer', name: 'You' }, ...STRETCHES.map((s) => ({ id: s.id, name: s.name })), { id: 'things', name: 'Things' }, { id: 'days', name: 'Events, errands' }];
const LAND = { land: '#dde4da', water: '#a5c6d9', house: '#c39483', near: '#b4705c', bed: '#ffffff', line: '#1d6b45' };

const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const hash = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; };
/** How far a hand was off: degrees, always the same for the same thing. */
const crooked = (id, most = 7) => { const v = (hash(id) % 1000) / 1000 * 2 - 1; return (v < 0 ? -1 : 1) * (1.5 + Math.abs(v) * (most - 1.5)); };
const clockOf = (hours) => { const m = Math.floor(hours * 60) % 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
const known = (when) => when && (when.day || when.hours);
const dateOf = (when) => (known(when) ? `${WEEK[((when.day % 7) + 7) % 7].slice(0, 3)} ${clockOf(when.hours)}` : '');

/** When something goes on, in words: 'Monday to Friday, from 10:30'. */
export function whenOpen(ev) {
  const days = [], starts = new Set();
  for (let d = 0; d < 7; d++) { let was = ev.open(23.75, d + 6), any = false; for (let q = 0; q < 96; q++) { const is = !!ev.open(q / 4, d + 7); if (is && !was) { starts.add(q / 4); any = true; } was = is; } if (any) days.push(d); }
  if (!days.length) return 'All day, every day';
  const from = Math.min(...starts), row = days.every((d, i) => !i || d === days[i - 1] + 1);
  const name = days.length === 7 ? 'Every day' : days.length > 2 && row ? `${WEEK[days[0]]} to ${WEEK[days.at(-1)]}` : days.length > 3 ? 'Most days' : days.map((d) => WEEK[d]).join(' and ');
  return `${name}, ${starts.size > 1 ? 'at different times' : `from ${clockOf(from)}`}`;
}

export function createPassportBook({ passport, player, clock, errands = [], encounters = [], firsts = [], gives = () => '', ready = () => true }) {
  const gifts = giftsOf(passport.events), still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const fresh = new Set();  // what has come since the book was last open: '<kind>/<id>'
  let root = null, page = 0, open = false, locked = false, before = null, asked = false, turning = 0;
  const total = Object.fromEntries(['place', 'gift', 'event', 'errand', 'encounter', 'first'].map((k) => [k, passport.total(k)]));
  const countOf = (kind) => passport.counted(kind);
  const pageOf = ({ kind, id }) => (kind === 'place' ? PAGES.findIndex((q) => q.id === passport.places.find((p) => p.id === id)?.stretch) : PAGES.findIndex((q) => q.id === (kind === 'gift' ? 'things' : 'days')));

  // ---- the mark at the edge of the screen --------------------------------------------------------------------------------
  const note = el('div'), queue = []; note.id = 'found'; note.hidden = true; note.setAttribute('role', 'status'); document.body.append(note);
  let gone = 0, since = 0;
  function show() {
    const what = queue.shift(); clearTimeout(gone);
    if (!what || open) { note.hidden = true; queue.length = 0; return; }
    const pic = el('div', 'pic'), say = el('div', 'say'), name = el('b'), more = el('span');
    if (what.kind === 'place') { const p = passport.places.find((q) => q.id === what.id); pic.innerHTML = stampSvg(p.id, { turn: crooked(p.id) }); name.textContent = p.name; more.textContent = passport.count('place') === 1 ? 'Your first stamp.' : p.note; }
    else if (what.kind === 'gift') { const g = gifts.find((q) => q.key === what.id); if (!g) return show(); pic.append(paintGift(g, 150)); name.textContent = g.name; more.textContent = 'It is in your passport.'; }
    else if (what.kind === 'stop') { pic.innerHTML = tick('NEW', INKS.river, crooked(what.id, 6)); name.textContent = TITLES[+what.id][1]; more.textContent = what.gives || 'So the book calls you now.'; }
    else if (what.kind === 'district') { pic.innerHTML = tick('ALL', INKS.brick, crooked(what.id, 6)); name.textContent = `${STRETCHES.find((s) => s.id === what.id)?.name}: every stamp`; more.textContent = what.gives || 'You have been everywhere here.'; }
    else if (what.kind === 'encounter' || what.kind === 'first') { const e = (what.kind === 'first' ? firsts : encounters).find((q) => q.id === what.id); if (!e) return show(); pic.innerHTML = tick(what.kind === 'first' ? 'FIRST' : 'MET', what.kind === 'first' ? INKS.brick : INKS.river, crooked(e.id, 6)); name.textContent = e.name ?? e.title; more.textContent = e.note ?? e.blurb; }
    else { const list = what.kind === 'event' ? passport.events : errands, e = list.find((q) => q.id === what.id); if (!e) return show(); pic.innerHTML = tick(what.kind === 'event' ? 'SEEN' : 'DONE', what.kind === 'event' ? INKS.river : INKS.brick, crooked(e.id, 12)); name.textContent = e.title; more.textContent = what.kind === 'event' ? 'You were there.' : 'Done, and thank you.'; }
    say.append(name, more, el('small', '', 'B opens your passport'));
    note.replaceChildren(pic, say); note.hidden = false;
    note.classList.remove('in'); void note.offsetWidth; note.classList.add('in');
    since = performance.now(); gone = setTimeout(show, (queue.length ? SHORT : NOTE) * 1000);
    return undefined;
  }
  passport.on((what) => {
    if (!what) { fresh.clear(); queue.length = 0; last = null; if (open) turnTo(page, false); return; }
    if (what.kind === 'secret' || what.kind === 'day') return; // (nothing of them yet)
    if (what.kind === 'stop' || what.kind === 'district' || what.kind === 'encounter' || what.kind === 'first') { if (open) turnTo(page, false); else { queue.push({ ...what, gives: gives(what.kind, what.id) }); next(); } return; } // (no page of their own yet: the first one counts them)
    fresh.add(`${what.kind}/${what.id}`); if (what.kind === 'gift' && !gifts.some((g) => g.key === what.id)) return;
    last = what;
    if (open) { turnTo(page, false); return; }
    queue.push(what); next();
  });
  const next = () => { if (note.hidden) show(); else { clearTimeout(gone); gone = setTimeout(show, Math.max(0, SHORT * 1000 - (performance.now() - since))); } };
  let last = null;
  const tick = (word, c, turn) => `<svg class="stamp" viewBox="0 0 120 64" aria-hidden="true" style="rotate:${turn.toFixed(1)}deg"><rect x="4" y="6" width="112" height="52" rx="8" fill="none" stroke="${c}" stroke-width="6"/><rect x="11" y="13" width="98" height="38" rx="3" fill="none" stroke="${c}" stroke-width="2"/><text x="60" y="43" text-anchor="middle" font-family="Overpass, sans-serif" font-weight="800" font-size="27" letter-spacing="2" fill="${c}">${word}</text></svg>`;

  // ---- the book -------------------------------------------------------------------------------------------------------------
  let tabs = [], body = null, leaf = null, closeButton = null;
  function build() {
    root = el('div'); root.id = 'passport'; root.hidden = true;
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Campus passport');
    root.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="worn" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="7" result="wide"/><feDisplacementMap in="SourceGraphic" in2="wide" scale="1.6" xChannelSelector="R" yChannelSelector="G" result="rough"/>
      <feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="1" seed="3" result="fine"/><feColorMatrix in="fine" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -6 0 0 0 5.1" result="specks"/>
      <feColorMatrix in="wide" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 -1.9 0 0 2.02" result="patches"/>
      <feComposite in="rough" in2="specks" operator="in" result="dry"/><feComposite in="dry" in2="patches" operator="in"/></filter></svg>`;
    const nav = el('div', 'line'); nav.setAttribute('role', 'tablist'); nav.setAttribute('aria-label', 'Pages');
    tabs = PAGES.map((q, i) => {
      const b = el('button', 'stop'); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', 'passport-page');
      b.append(el('i'), el('span', '', q.name)); b.onclick = () => turnTo(i); nav.append(b); return b;
    });
    closeButton = el('button', 'shut', 'Close'); closeButton.type = 'button'; closeButton.append(el('kbd', '', 'B')); closeButton.onclick = () => close();
    const cover = el('div', 'cover'); body = el('div', 'spread'); body.id = 'passport-page'; body.setAttribute('role', 'tabpanel'); body.tabIndex = -1; leaf = el('div', 'leaf'); leaf.hidden = true;
    cover.append(body, leaf); root.append(nav, closeButton, cover);
    root.addEventListener('mousedown', (e) => { if (e.target === root) close(); });
    document.body.append(root);
  }
  const halves = (cls = '') => { const l = el('section', `half left ${cls}`), r = el('section', `half right ${cls}`); return [l, r]; };
  const press = (e, kind, id, n) => { if (fresh.has(`${kind}/${id}`)) { e.classList.add('fresh'); e.style.setProperty('--n', Math.min(n, 4)); } };

  /** The bearer: who, how much, and the map. */
  function bearer() {
    const [l, r] = halves('data'), next = passport.next, who = el('div', 'who'), photo = el('div', 'photo');
    photo.innerHTML = portrait(player.look ?? player.characterName);
    who.append(el('h2', '', 'Campus passport'), el('p', 'title', passport.title), el('p', 'next', next ? `${next.more} more ${next.more === 1 ? 'mark' : 'marks'} to the next title` : 'No title left. Walk anyway.'));
    who.append(startOver()); l.append(photo, who);
    const all = passport.marks(), of = passport.total(), table = el('dl', 'much');
    for (const [kind, name] of [['place', 'Stamps'], ['gift', 'Things'], ['event', 'Events'], ['errand', 'Errands'], ['encounter', 'Met'], ['first', 'Firsts']]) {
      const n = countOf(kind), dd = el('dd'), pips = el('span', 'pips'); pips.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < total[kind]; i++) pips.append(el('i', i < n ? 'on' : ''));
      dd.append(pips, el('span', 'n', total[kind] ? `${n} of ${total[kind]}` : 'none yet')); table.append(el('dt', '', name), dd);
    }
    r.append(table, el('p', 'all', all === 0 ? 'An empty book. The plaza is a good place to start.' : all === of ? 'Everything. All of it. Sit down for a minute.' : `${Math.floor((all / of) * 100)}% of the campus knows you by now.`));
    body.append(l, r, map());
  }
  function startOver() {
    const row = el('div', 'again'), ask = el('button', 'plain', 'Start over'); ask.type = 'button';
    if (!asked) { ask.onclick = () => { asked = true; row.replaceWith(startOver()); body.querySelector('.again button:last-child')?.focus(); }; row.append(ask); return row; }
    const yes = el('button', 'sure', 'Throw it all away'), no = el('button', 'plain', 'Keep it'); yes.type = no.type = 'button';
    yes.onclick = () => { asked = false; passport.clear(); tabs[page].focus(); };
    no.onclick = () => { asked = false; const n = startOver(); row.replaceWith(n); n.querySelector('button').focus(); };
    row.append(el('span', '', 'Every stamp, every sticker?'), yes, no); return row;
  }

  // the map lies as in the start menu: the avenue level, a metres along it from the west end, b beside it
  const [x0, z0] = toWorld(...STOPS[STOPS.length - 1].lnglat), [x1, z1] = toWorld(...KENMORE_LNGLAT), long = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / long, uz = (z1 - z0) / long;
  const turned = (x, z) => [(x - x0) * ux + (z - z0) * uz, (z - z0) * ux - (x - x0) * uz];
  let drawnMap = null;
  const base = import.meta.env?.BASE_URL ?? '/', read = (name) => fetch(`${base}data/${name}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const land = () => (drawnMap ??= Promise.all([read('building-footprints.json'), read('river.json')]).then(([h, w]) => ({
    houses: (h ?? []).map((b) => b.rings.map((r) => r.map(([lng, lat]) => turned(...toWorld(lng, lat))))), water: (w?.polygons ?? []).map((p) => p.polygon.map(([lng, lat]) => turned(...toWorld(lng, lat)))),
  })));
  const A0 = -70, A1 = long + 250, MIDDLE = 0.6; // m of the avenue from one edge of the map to the other; how far down it lies
  function map() {
    const box = el('div', 'map'), canvas = el('canvas'), say = el('p', 'where'), spots = el('div', 'spots'), hint = countOf('place') < total.place ? 'A ring is a stamp you do not have yet.' : 'Every stop has been stamped.';
    say.textContent = hint; say.setAttribute('aria-live', 'polite'); canvas.setAttribute('aria-hidden', 'true');
    const wide = A1 - A0;
    for (const p of passport.places) {
      const [a, b] = turned(p.x, p.z), have = passport.has('place', p.id), dot = el('button', have ? 'on' : ''); dot.type = 'button'; dot.tabIndex = -1;
      dot.style.left = `${((a - A0) / wide) * 100}%`; dot.style.setProperty('--b', b / wide);
      dot.setAttribute('aria-label', have ? p.name : `Missing: ${p.hint}`);
      const tell = () => { say.textContent = have ? `${p.name}. ${p.note}` : p.hint; say.className = have ? 'where' : 'where open'; };
      dot.onmouseenter = dot.onfocus = tell; dot.onmouseleave = dot.onblur = () => { say.textContent = hint; say.className = 'where'; };
      dot.onclick = () => turnTo(PAGES.findIndex((q) => q.id === p.stretch), true, p.id);
      spots.append(dot);
    }
    if (spots.firstChild) spots.firstChild.tabIndex = 0;
    box.append(canvas, spots, say);
    const draw = (d) => {
      const w = box.clientWidth, h = canvas.clientHeight, ratio = Math.min(2, devicePixelRatio || 1); if (!w || !h) return;
      canvas.width = w * ratio; canvas.height = h * ratio;
      const g = canvas.getContext('2d'), k = w / wide, X = (a) => (a - A0) * k, Y = (b) => h * MIDDLE + b * k;
      g.setTransform(ratio, 0, 0, ratio, 0, 0); g.fillStyle = LAND.land; g.fillRect(0, 0, w, h);
      const fill = (rings) => { g.beginPath(); for (const r of rings) { r.forEach(([a, b], i) => (i ? g.lineTo(X(a), Y(b)) : g.moveTo(X(a), Y(b)))); g.closePath(); } g.fill('evenodd'); };
      g.fillStyle = LAND.water; for (const r of d.water) fill([r]);
      g.fillStyle = LAND.house; for (const r of d.houses) fill(r);
      const line = [...STOPS].reverse().map((s) => turned(...toWorld(...s.lnglat))).concat([turned(x1, z1)]);
      g.lineJoin = g.lineCap = 'round';
      for (const [c, t] of [[LAND.bed, 6], [LAND.line, 2.5]]) { g.strokeStyle = c; g.lineWidth = t; g.beginPath(); line.forEach(([a, b], i) => (i ? g.lineTo(X(a), Y(b)) : g.moveTo(X(a), Y(b)))); g.stroke(); }
    };
    land().then((d) => { if (box.isConnected) draw(d); });
    return box;
  }

  /** One stretch: its stamps, four to a page. */
  function stretch(id) {
    const [l, r] = halves('stamps'), here = passport.places.filter((p) => p.stretch === id), split = Math.ceil(here.length / 2); let n = 0;
    here.forEach((p, i) => {
      const when = passport.when('place', p.id), cell = el('figure', when ? 'got' : 'gap'); cell.dataset.id = p.id;
      if (when) { const pic = el('div', 'pic'), words = el('figcaption'); pic.innerHTML = stampSvg(p.id, { when: dateOf(when).toUpperCase(), turn: crooked(p.id) }); words.append(el('b', '', p.name), el('span', '', p.note)); cell.append(pic, words); if (fresh.has(`place/${p.id}`)) press(cell, 'place', p.id, n++); }
      else { const pic = el('div', 'pic'); pic.innerHTML = stampSvg(p.id, { turn: crooked(p.id) }); cell.append(pic, el('figcaption', '', p.hint)); } // (its shape only: src/passport-book.css)
      (i < split ? l : r).append(cell);
    });
    body.append(l, r);
  }
  /** Flyers, stickers, buttons: stuck in as they came. */
  function things() {
    const [l, r] = halves('things'), split = Math.ceil(gifts.length / 2); let n = 0;
    for (const h of [l, r]) { h.style.setProperty('--cols', split > 9 ? 4 : 3); h.classList.toggle('dense', split > 6); }
    gifts.forEach((g, i) => {
      const got = passport.has('gift', g.key), cell = el('figure', got ? 'got' : 'gap'), pic = el('div', 'pic');
      pic.style.rotate = `${crooked(g.key, 9).toFixed(1)}deg`; pic.append(paintGift(g, 240)); const words = el('figcaption', '', !got ? `A ${g.kind}` : g.who ? '' : g.name); if (got && g.who) words.append(el('b', '', g.name.split(',')[0]), el('span', '', g.who)); cell.append(pic, words); if (got && fresh.has(`gift/${g.key}`)) press(cell, 'gift', g.key, n++);
      (i < split ? l : r).append(cell);
    });
    if (!gifts.length) l.append(el('p', 'none', 'Nobody has given you anything yet.'));
    body.append(l, r);
  }
  /** What was going on, and what was done for others. */
  function days() {
    const [l, r] = halves('lists'), a = el('ol'), b = el('ol');
    for (const e of passport.events) {
      const when = passport.when('event', e.id), li = el('li', when ? 'got' : 'gap');
      if (when) { const pic = el('div', 'pic'); pic.innerHTML = tick('SEEN', INKS.river, crooked(e.id, 6)); li.append(el('b', '', e.title), el('span', '', dateOf(when)), pic); press(li, 'event', e.id, 0); } else li.append(el('span', '', whenOpen(e)));
      a.append(li);
    }
    for (const e of errands) {
      const when = passport.when('errand', e.id), met = !when && passport.isMet('errand', e.id), li = el('li', when ? 'got' : met ? 'met' : 'gap');
      if (when) { const pic = el('div', 'pic'); pic.innerHTML = tick('DONE', INKS.brick, crooked(e.id, 6)); li.append(el('b', '', e.title), el('span', '', dateOf(when)), pic); press(li, 'errand', e.id, 0); } else if (met) li.append(el('b', '', e.title), el('span', '', e.blurb ?? '')); else li.append(el('span', 'heard', 'Not met yet'));
      b.append(li);
    }
    l.append(el('h3', '', 'You were there'), a); r.append(el('h3', '', 'You helped'), errands.length ? b : el('p', 'none', 'Nobody has asked. Yet.'));
    for (const [h, n] of [[a, passport.events.length], [b, errands.length]]) { h.classList.toggle('dense', n > 9); h.style.setProperty('--n', n); } // (as many lines as there are fit on the page)
    body.append(l, r);
  }

  function fill() {
    const q = PAGES[page]; body.replaceChildren(); body.dataset.page = q.id; asked = false;
    if (q.id === 'bearer') bearer(); else if (q.id === 'things') things(); else if (q.id === 'days') days(); else stretch(q.id);
    tabs.forEach((b, i) => { const on = i === page; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; b.classList.toggle('past', i <= page); });
  }
  /** To page i; at: the id of a stamp to point out. */
  function turnTo(i, leafed = true, at = '') {
    i = Math.max(0, Math.min(PAGES.length - 1, i));
    const from = page, held = tabs.includes(document.activeElement); page = i;
    const done = () => { fill(); if (held) tabs[page].focus(); if (at) body.querySelector(`[data-id="${at}"]`)?.classList.add('here'); };
    clearTimeout(turning); leaf.hidden = true; leaf.className = 'leaf';
    if (!leafed || i === from || still?.matches) { done(); return; }
    leaf.hidden = false; leaf.style.setProperty('--turn', `${TURN}ms`); void leaf.offsetWidth; leaf.classList.add(i > from ? 'on' : 'back');
    turning = setTimeout(() => { done(); turning = setTimeout(() => { leaf.hidden = true; }, TURN / 2); }, TURN / 2);
  }

  function show_(to) {
    if (open || !ready()) return;
    if (!root) build();
    open = true; locked = !!document.pointerLockElement; before = document.activeElement;
    note.hidden = true; clearTimeout(gone); queue.length = 0;
    player.release?.(); document.exitPointerLock?.();
    page = to ?? (last ? Math.max(0, pageOf(last)) : page); last = null;
    root.hidden = false; fill(); body.focus({ preventScroll: true });
  }
  function close() {
    if (!open) return;
    open = false; root.hidden = true; clearTimeout(turning); leaf.hidden = true; fresh.clear(); asked = false;
    if (before?.isConnected && before !== document.body) before.focus?.({ preventScroll: true }); else document.activeElement?.blur?.();
    if (locked) try { player.lock?.(); } catch { /* refused: a click takes the mouse again */ }
  }

  // ---- keys -------------------------------------------------------------------------------------------------------------------
  // The listener takes them before the game does (capture); what the page itself needs (Tab, Enter, Space) goes on to it.
  globalThis.addEventListener('keydown', (e) => {
    const plain = !e.ctrlKey && !e.metaKey && !e.altKey, typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '');
    if (!open) { if (e.code === 'KeyB' && plain && !e.repeat && !typing && ready()) { e.preventDefault(); e.stopImmediatePropagation(); show_(); } return; }
    if (!plain) return;
    e.stopImmediatePropagation();
    if ((e.code === 'KeyB' && !e.repeat) || e.code === 'Escape') { e.preventDefault(); close(); return; }
    const spots = [...body.querySelectorAll('.spots button')], k = spots.indexOf(document.activeElement), step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[e.code];
    if (step && k >= 0) { e.preventDefault(); const t = spots[(k + step + spots.length) % spots.length]; spots[k].tabIndex = -1; t.tabIndex = 0; t.focus(); return; }
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { e.preventDefault(); turnTo(page + step); return; }
    if (e.code === 'Tab') { // stays in the book
      const all = [...root.querySelectorAll('button')].filter((b) => b.tabIndex === 0 && b.offsetParent), i = all.indexOf(document.activeElement);
      e.preventDefault(); all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
    }
  }, { capture: true });

  return { open: show_, close, turnTo, get isOpen() { return open; }, get page() { return PAGES[page].id; }, get mark() { return note; } };
}

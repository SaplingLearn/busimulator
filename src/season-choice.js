// The season of the campus is chosen in Settings: by the calendar, or one of the four. It is kept in the browser and holds for a whole
// page, for the trees are grown for it while the game loads: another season loads the campus again, where one stands and at the same hour.
//
//   seasonNow(params)                       src/trees/season.js: what everything that depends on it asks
//   nowInYear()                             { cold, lawns, seats }: how people dress and sit (src/character.js, src/people-sim.js)
//   pickSeason({ params, choice, date })    pure: ?season= first, then what is chosen
//   seasonRow({ params, now }).show()       the row in Settings (src/menu.js); now() says where the player is and what is chosen in the menu
//
// Summer in any case: pictures and measurements (?view=, ?t=, ?bench=, ?debug=) without ?season=, and wherever there is no page (node, workers).
// Nothing here touches the page before seasonRow(). Test: tools/test_season.mjs.
import { comeBack } from './let-go.js';

export const SEASONS = ['summer', 'autumn', 'winter', 'spring'];
export const CHOICES = ['calendar', 'summer', 'autumn', 'winter', 'spring'];
/** What holds until somebody chooses. The one line to change for a campus that goes with the calendar from the start. */
export const DEFAULT_CHOICE = 'summer';
const KEY = 'campus-season', PLAIN = ['view', 't', 'bench', 'debug'];
/** What else changes with it. cold: how many of the people wear something warm, a share, and over 1 it is freezing: coats (randomLook in src/character.js); lawns: how many of those who would sit on the grass do; seats: the same for benches. Summer is what it always was. */
export const TIMES_OF_YEAR = { spring: { cold: 0.5, lawns: 1, seats: 1 }, summer: { cold: 0.45, lawns: 1, seats: 1 }, autumn: { cold: 0.7, lawns: 0.3, seats: 1 }, winter: { cold: 2, lawns: 0, seats: 0.35 } };
/** From which day on it is what, in Boston, as month * 100 + day: when it looks like that, not the astronomers' dates. Before the first of them: winter. */
const FROM = [[321, 'spring'], [521, 'summer'], [926, 'autumn'], [1201, 'winter']];

/** The season on a day, by the clock of who plays. */
export function seasonOf(date = new Date()) {
  const day = (date.getMonth() + 1) * 100 + date.getDate(); let s = 'winter';
  for (const [from, name] of FROM) if (day >= from) s = name;
  return s;
}
export function readChoice(store) { try { const c = (store ?? localStorage).getItem(KEY); return CHOICES.includes(c) ? c : DEFAULT_CHOICE; } catch { return DEFAULT_CHOICE; } } // (private window)
export function keepChoice(choice, store) { try { (store ?? localStorage).setItem(KEY, choice); return true; } catch { return false; } }

/** ?season= of the address, or null. */
export const givenSeason = (params) => { const s = params?.get('season'); return SEASONS.includes(s) ? s : null; };
export function pickSeason({ params, choice = DEFAULT_CHOICE, date } = {}) {
  return givenSeason(params) ?? (PLAIN.some((k) => params?.has(k)) ? 'summer' : choice === 'calendar' ? seasonOf(date) : SEASONS.includes(choice) ? choice : 'summer');
}
let chosen = null; // for this page: neither midnight nor a new choice changes it
export function seasonNow(params) {
  const p = params ?? new URLSearchParams(globalThis.location?.search ?? '');
  if (typeof window === 'undefined' || !window.document) return pickSeason({ params: p, choice: 'summer' });
  return pickSeason({ params: p, choice: chosen ??= pickSeason({ choice: readChoice() }) });
}

let year = null;
/** The line of TIMES_OF_YEAR for this page. */
export const nowInYear = () => (year ??= TIMES_OF_YEAR[seasonNow()]);

/**
 * The address to load the campus with once more: without a season in it, for that would win; before one plays also with the stop and the time of day, where the menu says another than at first.
 * Where the browser keeps nothing it has to say more: the season, and while one plays a link to the spot (src/here.js).
 */
export function addressFor(href, { playing = true, stop = null, time = null } = {}, first = {}, { season = null, link = null } = {}) {
  const url = new URL(href), q = url.searchParams; q.delete('season'); if (season) q.set('season', season);
  if (playing) { if (link) { for (const k of ['from', 'at', 'hour']) q.delete(k); for (const [k, v] of new URL(link).searchParams) q.set(k, v); } return url.href; }
  if (stop && stop !== first.stop) { q.delete('spot'); q.set('from', stop); } // (the first one is what the address says already, or its link to a spot)
  if (time && time !== first.time) { q.delete('when'); q.delete('hour'); q.set('at', time); }
  return url.href;
}

const NAMES = { calendar: 'By the calendar', summer: 'Summer', autumn: 'Autumn', winter: 'Winter', spring: 'Spring' };
const SAY = { summer: 'Everything green, people on the lawns.', autumn: 'Leaves in every colour, scarves and jackets.', winter: 'Bare trees, coats, snow on lawns and roofs.', spring: 'Small fresh leaves, pear trees in white bloom.' };

/** Where one is when the campus has loaded again (comeBack() in src/let-go.js keeps the spot on the ground, not the room, nor the bike). */
export const comesBack = ({ playing, player }) => (!playing ? '' : player?.indoors ? '; you come back outside' : player?.car || player?.rideState ? '; you come back on foot' : '; you stay where you are');

/**
 * One more group in Settings, after the graphics. A choice is kept at once; the campus is loaded again only by the button that comes with it,
 * for with the arrow keys one goes through all five on the way to the last.
 * now() -> { playing, player, clock, stop, time, link }        link(): the address of the spot where one stands
 */
export function seasonRow({ params, now, date = new Date() }) {
  const make = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e; };
  const has = seasonNow(params), pick = make('div', { className: 'pick' }), note = make('p', { className: 'note', ariaLive: 'polite' }), go = make('button', { type: 'button', className: 'go', hidden: true });
  const start = givenSeason(params) ?? readChoice(), first = now(); let choice = start;
  function show() {
    const s = choice === 'calendar' ? seasonOf(date) : choice, other = s !== has;
    note.textContent = `${choice === 'calendar' ? `It is ${s} now. ` : ''}${SAY[s]}${other ? ` The campus has to load again for it${comesBack(now())}.` : ''}`;
    go.hidden = !other; go.textContent = `Load ${s}`;
  }
  for (const c of CHOICES) {
    const input = make('input', { type: 'radio', name: 'season', value: c, checked: c === start });
    input.onchange = () => { choice = c; keepChoice(c); show(); if (!go.hidden) go.scrollIntoView?.({ block: 'nearest' }); }; // (in a low window it would come below what one sees)
    pick.append(make('label', {}, input, make('span', { textContent: NAMES[c] })));
  }
  go.onclick = () => {
    const at = now(), more = { season: keepChoice(choice) ? null : choice === 'calendar' ? seasonOf(date) : choice }; go.disabled = true;
    const says = () => { try { history.replaceState(history.state, '', addressFor(location.href, at, first, more)); } catch { /* the address stays */ } };
    says(); if (at.playing && comeBack(at.player, true, { hours: at.clock?.hours })) return;
    if (at.playing && at.link) { more.link = at.link(); says(); } // (where one stood could not be kept)
    location.reload();
  };
  show();
  document.getElementById('menu-season').append(pick, note, go);
  return { show };
}

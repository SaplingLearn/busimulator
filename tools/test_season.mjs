// The season of the campus: by the calendar, by choice, by the address (src/season-choice.js), and where one stands after the campus was
// loaded again for it (src/let-go.js). Plain node:  node tools/test_season.mjs
import { readFileSync } from 'node:fs';
import { CHOICES, DEFAULT_CHOICE, SEASONS, addressFor, comesBack, givenSeason, keepChoice, pickSeason, readChoice, seasonNow, seasonOf, seasonRow } from '../src/season-choice.js';
import { cameBack, comeBack } from '../src/let-go.js';
import * as grown from '../src/trees/season.js';
let failures = 0; const check = (ok, label) => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}`); if (!ok) failures++; };
const P = (q = '') => new URLSearchParams(q);

console.log('by the calendar');
for (const year of [2025, 2028]) {
  const days = []; for (const d = new Date(year, 0, 1, 12); d.getFullYear() === year; d.setDate(d.getDate() + 1)) days.push([d.getMonth() + 1, d.getDate(), seasonOf(d)]);
  const n = Object.fromEntries(SEASONS.map((s) => [s, days.filter((d) => d[2] === s).length])), turns = days.filter((d, i) => i && d[2] !== days[i - 1][2]).map((d) => `${d[0]}/${d[1]} ${d[2]}`).join(', ');
  check(days.every((d) => SEASONS.includes(d[2])) && Object.values(n).every((k) => k > 50), `${year}: ${days.length} days, each has one: ${JSON.stringify(n)}`);
  check(turns === '3/21 spring, 5/21 summer, 9/26 autumn, 12/1 winter', `${year}: it turns on ${turns}`);
}
check(seasonOf(new Date(2026, 11, 31, 23, 59)) === 'winter' && seasonOf(new Date(2027, 0, 1, 0, 0)) === 'winter', 'New Year is in the middle of winter');

console.log('by choice and by the address');
check(CHOICES.length === 5 && CHOICES[0] === 'calendar' && SEASONS.every((s) => CHOICES.includes(s)), 'five choices: the calendar and the four');
check(CHOICES.includes(DEFAULT_CHOICE), `until somebody chooses: ${DEFAULT_CHOICE}`);
const winter = new Date(2027, 0, 15), july = new Date(2027, 6, 15);
for (const s of SEASONS) check(pickSeason({ params: P(), choice: s, date: winter }) === s && pickSeason({ params: P(`season=${s}`), choice: 'calendar', date: july }) === s, `${s}: chosen it holds, in the address it wins`);
check(pickSeason({ params: P(), choice: 'calendar', date: winter }) === 'winter' && pickSeason({ params: P(), choice: 'calendar', date: july }) === 'summer', 'the calendar goes by the date');
check(pickSeason({ params: P('season=monsoon'), choice: 'autumn' }) === 'autumn' && givenSeason(P('season=monsoon')) === null, 'a season there is not says nothing');
check(pickSeason({ params: P(), choice: 'monsoon' }) === 'summer', 'nor does such a choice');
for (const k of ['view=0,0,2,0,0', 't=100', 'bench=1', 'debug=1']) check(pickSeason({ params: P(k), choice: 'winter', date: winter }) === 'summer' && pickSeason({ params: P(`${k}&season=winter`) }) === 'winter', `a picture (?${k.split('=')[0]}=) is of summer, whoever takes it, unless it says so`);
check(grown.seasonNow === seasonNow, 'the trees ask the same');

console.log('kept in the browser');
const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, m }; }, broken = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } };
{ const s = store(); check(readChoice(s) === DEFAULT_CHOICE, 'nothing kept yet: the default'); check(keepChoice('winter', s) && readChoice(s) === 'winter', 'kept and read'); s.setItem('campus-season', '<b>'); check(readChoice(s) === DEFAULT_CHOICE, 'nonsense: the default'); }
check(readChoice(broken) === DEFAULT_CHOICE && keepChoice('winter', broken) === false, 'a window that keeps nothing does no harm');
check(seasonNow(P()) === 'summer' && seasonNow(P('season=winter')) === 'winter', 'without a page: summer, unless the parameters say so');
{ // a page: what holds when it is loaded holds until the next one
  const s = store(); s.setItem('campus-season', 'winter');
  Object.defineProperty(globalThis, 'localStorage', { value: s, configurable: true, writable: true }); globalThis.window = { document: {} };
  check(seasonNow(P()) === 'winter', 'on a page: what was chosen');
  s.setItem('campus-season', 'autumn'); check(seasonNow(P()) === 'winter' && seasonNow(P('season=spring')) === 'spring' && seasonNow(P('view=1')) === 'summer', 'another choice changes nothing before the next page; the address does');
  delete globalThis.window;
}

console.log('loading it again');
const A = 'http://localhost/play?quality=low&season=winter&spot=1,2&when=17:45';
check(addressFor(A) === 'http://localhost/play?quality=low&spot=1%2C2&when=17%3A45', 'the season leaves the address, or it would win; the rest stays');
check(addressFor('http://localhost/play') === 'http://localhost/play', 'an address without anything stays as it is');
const menu = { playing: false, stop: 'kenmore', time: 'evening' }, first = { playing: false, stop: 'kenmore', time: 'evening' };
check(addressFor(A, menu, first) === addressFor(A), 'before one plays: nothing chosen, nothing added');
check(addressFor(A, { ...menu, stop: 'amory', time: 'night' }, first) === 'http://localhost/play?quality=low&from=amory&at=night', 'before one plays: the stop and the time that were chosen go along');
{
  const s = store(); let loads = 0; globalThis.sessionStorage = s; globalThis.location = { reload() { loads++; } };
  const player = { position: { x: 12.5, y: 0, z: -40 }, cameraYaw: 1.25 };
  check(comeBack(player, true, { hours: 17.8 }) && loads === 1, 'the page is loaded again');
  const b = cameBack(); check(b?.x === 12.5 && b.z === -40 && b.yaw === 1.25 && b.hours === 17.8, `he stands where he stood, at the same hour: ${JSON.stringify(b)}`);
  check(cameBack() === null, 'once');
  comeBack(player, true); const c = cameBack(); check(c?.x === 12.5 && c.hours === undefined, 'without an hour as before');
  check(comeBack(player, true, { x: 0, z: 0, hours: 3 }) && cameBack().x === 12.5, 'where he stands is not to be said from outside');
}
{ // the row itself, on a page that is only as much of one as it needs; where the browser keeps nothing, the address says all of it
  class Thing { constructor(tag) { this.tag = tag; this.children = []; } append(...l) { this.children.push(...l); } }
  const load = ({ keeps, href, state, then = {} }) => {
    const s = keeps ? store() : broken, box = new Thing('div'), at = { href, loads: 0, reload() { this.loads++; } }; let now = state;
    Object.defineProperty(globalThis, 'localStorage', { value: s, configurable: true, writable: true }); globalThis.sessionStorage = s; globalThis.location = at; globalThis.history = { state: null, replaceState(_, __, to) { at.href = String(to); } };
    globalThis.document = { createElement: (t) => new Thing(t), getElementById: () => box };
    seasonRow({ params: new URL(href).searchParams, now: () => now, date: july }); now = { ...state, ...then };
    const [pick, , go] = box.children, i = pick.children.map((l) => l.children[0]).find((e) => e.value === 'winter'); i.onchange(); go.onclick(); delete globalThis.document;
    return { q: new URL(at.href).searchParams, loads: at.loads, choice: readChoice(s), back: keeps ? cameBack() : null };
  };
  const player = { position: { x: 12.5, y: 0, z: -40 }, cameraYaw: 1.25 }, link = () => 'http://localhost/chapel?spot=42.350000,-71.100000,72&when=17:48&day=3', on = { playing: true, player, clock: { hours: 17.8 }, link };
  const a = load({ keeps: true, href: 'http://localhost/play?quality=low&at=evening', state: on }); check(a.loads === 1 && a.choice === 'winter' && a.back?.x === 12.5 && !a.q.has('season') && !a.q.has('spot'), 'a browser that keeps things: the choice and the place are kept, not in the address');
  const b = load({ keeps: false, href: 'http://localhost/kenmore?quality=low&at=evening&hour=9', state: on }); check(b.loads === 1 && b.q.get('season') === 'winter' && b.q.get('spot') === '42.350000,-71.100000,72' && b.q.get('when') === '17:48' && b.q.get('quality') === 'low' && !b.q.has('at') && !b.q.has('hour'), `one that keeps nothing: the address has the season, the spot and the hour (${b.q})`);
  const c = load({ keeps: false, href: 'http://localhost/play?at=evening', state: { playing: false, stop: 'chapel', time: 'evening' }, then: { time: 'morning' } }); check(c.loads === 1 && c.q.get('season') === 'winter' && c.q.get('at') === 'morning', `before one plays too (${c.q})`);
  const text = readFileSync(new URL('../src/menu.js', import.meta.url), 'utf8'); check(text.indexOf('seasonRow({') > text.indexOf("early.add('time')"), 'the row begins with the time of day that the address says');
}
{ // the promise under the button is what happens: the page starts anew out of doors and on foot
  const at = (more) => comesBack({ playing: true, player: { indoors: null, car: null, rideState: 0, ...more } }); check(comesBack({ playing: false }) === '' && /stay where you are/.test(at({})), 'on foot in the street one stays'); check(/outside/.test(at({ indoors: {} })) && /on foot/.test(at({ rideState: 3 })) && /on foot/.test(at({ car: {} })), 'from a room one comes back outside, from a bike or a car on foot');
}
console.log(failures ? `${failures} failed` : 'season: all good'); process.exit(failures ? 1 : 0);

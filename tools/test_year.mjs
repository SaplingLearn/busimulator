// The big days of the year (src/year.js): the weekdays, the weeks by the date, when a date counts, when nothing is on.
// Plain node:  node tools/test_year.mjs
import { readFileSync } from 'node:fs';
import { FEASTS, dateOf, feast, feastOn, givenDate } from '../src/year.js';
import { SEASONS } from '../src/season-choice.js';
let failures = 0; const check = (ok, label, more = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${more ? `: ${more}` : ''}`); if (!ok) failures++; };
const P = (q = '') => new URLSearchParams(q), WEEK = [0, 1, 2, 3, 4, 5, 6], IDS = Object.keys(FEASTS), NAMES = 'Sun Mon Tue Wed Thu Fri Sat'.split(' ');
const days = (id, how) => WEEK.filter((d) => feastOn(id, d, how)).map((d) => NAMES[d]).join(' ');

console.log('by the weekdays of the game');
check(IDS.join() === 'fair,race,exams', 'the three', IDS.join(' '));
check(days('fair') === 'Tue' && days('race') === 'Thu' && days('exams') === 'Wed', 'the fair on Tuesdays, the race on Thursdays, the long night on Wednesdays');
check([0, 1, 7, 400, 73000].every((w) => WEEK.every((d) => IDS.every((id) => feastOn(id, w * 7 + d) === feastOn(id, d)))) && feastOn('exams', -4), 'every week is the same, also the day before the first one');
check(!feastOn('ball', 2), 'a day there is not is never');

console.log('by the date');
const year = []; for (const d = new Date(2028, 0, 1, 12); d.getFullYear() === 2028; d.setDate(d.getDate() + 1)) year.push(dateOf({ params: P(), choice: 'calendar', date: d }));
const spans = (id, day) => { const out = []; let on = false; for (const [i, date] of year.entries()) { const is = feastOn(id, day, { date }); if (is && !on) out.push([date]); if (!is && on) out.at(-1).push(year[i - 1]); on = is; } if (on) out.at(-1).push(year.at(-1)); return out.map((s) => s.join('-')).join(' '); };
check(year.length === 366 && year[0] === 101 && year[59] === 229 && year.at(-1) === 1231, 'the 366 days of 2028 as numbers', `${year[0]} ... ${year.at(-1)}`);
check(spans('fair', 1) === '901-920' && spans('fair', 5) === '901-920' && spans('fair', 0) === '' && spans('fair', 6) === '', 'the fair from 1 to 20 September, not at the weekend', spans('fair', 1));
check(spans('race', 0) === '1010-1031' && spans('race', 6) === '1010-1031', 'the race from 10 to 31 October, every day', spans('race', 0));
check(spans('exams', 5) === '428-510 1208-1220', 'the long nights twice a year', spans('exams', 5));
check(IDS.every((id) => spans(id, FEASTS[id].weekday) === '101-1231'), 'and each on its weekday all year');
check(IDS.every((id) => [1231, 101].every((date) => WEEK.every((d) => feastOn(id, d, { date }) === (d === FEASTS[id].weekday)))), 'at the turn of the year the weekdays alone');

console.log('by the season');
check(days('fair', { season: 'winter' }) === '' && days('fair', { season: 'winter', date: 905 }) === '', 'no fair in the snow');
check(IDS.every((id) => !FEASTS[id].seasons || FEASTS[id].seasons.every((s) => SEASONS.includes(s))) && ['spring', 'summer', 'autumn'].every((season) => days('fair', { season }) === 'Tue') && SEASONS.every((season) => days('exams', { season }) === 'Wed'), 'everything else as ever');

console.log('which date counts');
const at = new Date(2026, 8, 5, 12);
check(dateOf({ params: P(), choice: 'calendar', date: at }) === 905, 'by the calendar: today');
check(['summer', 'autumn', 'winter', 'spring', null, undefined].every((choice) => dateOf({ params: P(), choice, date: at }) === null), 'any other choice: none, the computer is not asked');
check(dateOf({ params: P('date=10-12'), choice: 'summer', date: at }) === 1012 && dateOf({ params: P('date=10-12'), choice: 'calendar', date: at }) === 1012 && givenDate(P('date=2-29')) === 229, 'a date in the address wins');
const wrong = ['', 'x', '13-01', '00-10', '02-30', '04-31', '10-0', '2026-10-12', '-1-5', '10/12', '1e1-01'].filter((d) => givenDate(P(`date=${d}`)) !== null || dateOf({ params: P(`date=${d}`), choice: 'calendar', date: at }) !== 905 || dateOf({ params: P(`date=${d}`), choice: 'summer', date: at }) !== null);
check(!wrong.length, 'a broken one says nothing', wrong.join(' '));

console.log('on a page');
check(feast('fair', 2) && !feast('fair', 1), 'without a page the weekdays');
let n = 0;
/** src/year.js as a page with this address and this choice has it. */
async function page(query, choice, broken = false) {
  globalThis.window = { document: {} }; globalThis.location = { search: query };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { if (broken) throw new Error('no'); return { getItem: () => choice }; } });
  const Y = await import(`../src/year.js?page=${n++}`), out = Object.fromEntries(IDS.map((id) => [id, WEEK.filter((d) => Y.feast(id, d)).map((d) => NAMES[d]).join(' ')]));
  delete globalThis.window; delete globalThis.location; delete globalThis.localStorage; return out;
}
const plain = JSON.stringify({ fair: 'Tue', race: 'Thu', exams: 'Wed' }), none = JSON.stringify({ fair: '', race: '', exams: '' });
check(JSON.stringify(await page('', null)) === plain && JSON.stringify(await page('?day=2&hour=13', 'autumn')) === plain, 'who has chosen nothing, or a season, has the weekdays');
check(JSON.stringify(await page('', null, true)) === plain, 'so has a window that keeps nothing');
for (const q of ['t=40', 'view=street', 'seed=3', 'bench=1', 'bench']) check(JSON.stringify(await page(`?${q}&date=10-12`, 'calendar')) === none, `nothing is on with ?${q}`);
check((await page('?date=10-12', 'summer')).race.split(' ').length === 7 && (await page('?date=09-05', null)).fair === 'Mon Tue Wed Thu Fri', 'with ?date= its weeks');
{ const today = dateOf({ params: P(), choice: 'calendar' }), got = await page('?season=summer', 'calendar'); check(IDS.every((id) => got[id] === days(id, { date: today })), `by the calendar the day it is (${today})`, JSON.stringify(got)); }
const src = readFileSync(new URL('../src/year.js', import.meta.url), 'utf8'); check(!/fetch|setItem|postMessage|sendBeacon|XMLHttp/.test(src), 'nothing is sent and nothing kept');
console.log(failures ? `\n${failures} FAILED` : '\nthe year goes round'); process.exit(failures ? 1 : 0);

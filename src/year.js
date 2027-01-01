// The big days of the year: the club fair on the field, the boat race on the river, the nights the library stays open.
//
//   feast(id, day) -> bool          is it that day? id: 'fair', 'race', 'exams'; day: clock.day. The hours belong to who asks.
//                                   A night belongs to the day it begins on: after midnight ask for the day before.
//   feastOn(id, day, { date, season })   the same, pure: date as month * 100 + day (905: 5 September) or null, season or null
//   dateOf({ params, choice, date })     pure: which date counts, or null: the weekdays alone
//
// Each has a weekday of the game (clock.day % 7) on which it comes round all year: so everybody can see it, whatever they chose.
// Who has chosen "By the calendar" in Settings (src/season-choice.js) has it besides on every day of its own weeks, by the date of
// their computer. That date is read once a page, goes nowhere and is not kept. ?date=09-05 says another one, whatever is chosen;
// a date there is not says nothing.
// Never while a picture or a measurement is made (?t=, ?view=, ?seed=, ?bench): those stay as they are. Without a page (tests, workers): the weekdays.
//
// seasons: what is left out goes on all year. No fair on a field full of snow, no race between white banks.
import { readChoice, seasonNow } from './season-choice.js';

export const FEASTS = {
  fair: { weekday: 2, weeks: [[901, 920]], days: [1, 2, 3, 4, 5], seasons: ['spring', 'summer', 'autumn'] }, // Tuesdays
  race: { weekday: 4, weeks: [[1010, 1031]], seasons: ['spring', 'summer', 'autumn'] },                       // Thursdays
  exams: { weekday: 3, weeks: [[428, 510], [1208, 1220]] },                                                  // the nights from Wednesday to Thursday
};
const PLAIN = ['t', 'view', 'seed', 'bench'], LONG = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function feastOn(id, day, { date = null, season = null } = {}) {
  const f = FEASTS[id], d = ((day % 7) + 7) % 7;
  if (!f || (season && f.seasons && !f.seasons.includes(season))) return false;
  return d === f.weekday || (date !== null && f.weeks.some(([from, to]) => date >= from && date <= to) && (!f.days || f.days.includes(d)));
}

/** ?date=MM-DD as month * 100 + day, or null. */
export function givenDate(params) {
  const m = /^(\d{1,2})-(\d{1,2})$/.exec(params?.get('date') ?? ''), month = Number(m?.[1]), day = Number(m?.[2]);
  return m && day >= 1 && day <= LONG[month - 1] ? month * 100 + day : null;
}
export function dateOf({ params, choice, date = new Date() } = {}) {
  return givenDate(params) ?? (choice === 'calendar' ? (date.getMonth() + 1) * 100 + date.getDate() : null);
}

let now = null; // for this page: neither midnight nor a new choice changes it, as with the season
export function feast(id, day) {
  if (!now) {
    const page = typeof window !== 'undefined' && !!window.document, params = new URLSearchParams(page ? globalThis.location?.search ?? '' : '');
    now = { off: PLAIN.some((k) => params.has(k)), date: dateOf({ params, choice: page ? readChoice() : null }), season: seasonNow(params) };
  }
  return !now.off && feastOn(id, day, now);
}

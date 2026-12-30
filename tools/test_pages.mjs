#!/usr/bin/env node
// What stands on the five pages of the progress (src/passport-pages.js), without a page:  node tools/test_pages.mjs
//   with nothing, with something and with everything collected: every page has its words, every count is right, nothing that is missing is told,
//   and everything open can be put on and taken off again with left and right alone.
import { ENCOUNTERS } from '../src/encounters/all.js';
import { ERRANDS } from '../src/errands/all.js';
import { EVENTS } from '../src/happenings/all.js';
import { giftsOf } from '../src/passport-gifts.js';
import { FIRSTS } from '../src/passport-firsts.js';
import { GROUPS, PAGES, colorName, createPages } from '../src/passport-pages.js';
import { createRecords } from '../src/passport-records.js';
import { SECRETS } from '../src/passport-secrets.js';
import { DAYS, createToday } from '../src/passport-today.js';
import { TITLES, createPassport } from '../src/passport.js';
import { SLOTS, THINGS, createWardrobe } from '../src/wardrobe.js';
let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); };
const known = { gift: giftsOf(EVENTS).map((g) => g.key), errand: ERRANDS.map((e) => e.id), encounter: ENCOUNTERS.map((e) => e.id), first: FIRSTS.map((f) => f.id), secret: SECRETS.map((s) => s.id), day: DAYS.map((d) => d.id) };
const NAMES = ['hoodie', 'coat', 'runner'], clock = { day: 3, hours: 11.2 }, player = { characterName: 'hoodie', position: { x: 95, y: 0, z: 0 }, cameraYaw: 0, nextCharacter(by) { this.characterName = NAMES[(NAMES.indexOf(this.characterName) + by + 3) % 3]; } };
const make = () => { const passport = createPassport({ storage: null, clock, events: EVENTS, known }), wardrobe = createWardrobe({ passport, storage: null }), today = createToday({ passport, clock, systems: {}, storage: null }), records = createRecords({ clock, storage: null }); today.update(1, { player, clock, weather: { wet: 0 } }); return { passport, wardrobe, today, P: createPages({ passport, wardrobe, records, today, secrets: SECRETS, encounters: ENCOUNTERS, firsts: FIRSTS, errands: ERRANDS, player, clock }) }; };
const all = (W) => { for (const p of W.passport.places) W.passport.add('place', p.id); for (const e of EVENTS) W.passport.add('event', e.id); for (const [k, l] of Object.entries(known)) for (const id of l) W.passport.add(k, id); };
const whole = (v) => { const l = []; const go = (o, at) => { if (o === undefined || (typeof o === 'number' && !Number.isFinite(o)) || (typeof o === 'string' && /undefined|NaN|\[object/.test(o))) l.push(at); else if (o && typeof o === 'object') for (const [k, q] of Object.entries(o)) if (k !== 'gift') go(q, `${at}.${k}`); }; go(v, ''); return l; };
const views = (P) => [P.you(), P.places(), ...GROUPS.map((g) => P.found(g.id)), P.today(), P.wear()];

console.log('nothing yet'); {
  const { P } = make(), v = views(P), y = P.you(); check(PAGES.length === 5 && !v.flatMap(whole).length, 'every page is whole', v.flatMap(whole).slice(0, 4).join(' ')); check(y.title === TITLES[0][1] && y.left === 3 && /scarf/i.test(y.next.what) && y.share === 0 && y.counts.every((c) => c.n === 0 && c.of > 0), 'the first page', `${y.line} ${y.next.more} ${y.next.what}`);
  check(P.places().rows.length === 4 && P.places().rows.every((r) => r.items.length === 8 && /^All of them: an? /.test(r.prize)), 'four shelves of eight', P.places().rows.map((r) => r.prize).join(' | ')); const f = GROUPS.map((g) => P.found(g.id)); check(f.reduce((n, q) => n + q.items.length, 0) + 32 + 7 === y.counts.reduce((n, c) => n + c.of, 0), 'everything that counts has its place', y.counts.map((c) => `${c.name} ${c.of}`).join(', '));
  check(f.every((q) => q.items.every((i) => i.text && i.line && (!q.group.pic || i.svg || i.gift))), 'each with a hint, and a picture where there are any'); const notes = new Map([...ENCOUNTERS.map((e) => [e.title, e.blurb]), ...SECRETS.map((s) => [s.name, s.note])]), told = f.flatMap((q) => q.items).filter((i) => notes.has(i.name) || [...notes.values()].includes(i.text)); check(!told.length, 'no name and no end of what is missing is told', told.map((i) => i.id).join(' '));
  const t = P.today(); check(t.title === 'Wednesday' && t.goals.length === 3 && t.board.some((b) => b.now) && t.board.some((b) => !b.now) && t.week[0].id === 'monday' && t.week[6].id === 'sunday' && t.week.filter((d) => d.today).length === 1, 'today', `${t.time}: ${t.ticket}; ${t.board.filter((b) => b.now).length} now, ${t.board.filter((b) => !b.now).length} later`);
  const w = P.wear(); check(w.rows.length === 1 + SLOTS.length && SLOTS.every((s) => w.rows.some((r) => r.id === s)) && w.rows.slice(1).every((r) => r.locked), 'nothing to wear but the characters', w.rows.map((r) => `${r.name}: ${r.locked ?? r.value}`).join(', ')); P.step('who', -1); const was = player.characterName; P.step('who', 1); check(was === 'runner' && player.characterName === 'hoodie', 'and back again among those'); check(!P.step('neck', 1) && !P.step('back/color', 1), 'what is not open cannot be put on');
}
console.log('everything'); {
  const W = make(); all(W); const { P, wardrobe, passport } = W, v = views(P), y = P.you(); check(!v.flatMap(whole).length, 'every page is whole', v.flatMap(whole).slice(0, 4).join(' ')); check(y.next === null && y.left === 0 && y.share === 1 && y.counts.every((c) => c.n === c.of) && passport.marks() === passport.total(), 'nothing is left', `${passport.marks()} marks`);
  check(P.places().rows.every((r) => /is yours$/.test(r.prize)) && GROUPS.every((g) => P.found(g.id).items.every((i) => i.have && i.name !== 'Not yet' && i.text)), 'every name is told', P.places().rows.map((r) => r.prize).join(' | ')); check(P.wear().rows.every((r) => !r.locked), 'everything can be worn');
  const seen = new Set(), rows = () => P.wear().rows, tries = (id, n) => { for (let i = 0; i < n; i++) { P.step(id, 1); for (const s of SLOTS) { const q = wardrobe.worn(s); if (q) seen.add(`${q.id}/${q.color}`); } } }; for (const s of SLOTS) { const n = THINGS.filter((t) => t.slot === s).length; for (let k = 0; k < (n > 1 ? n + 1 : 1); k++) { tries(s, n > 1 ? 1 : 14); if (rows().some((r) => r.id === `${s}/color`)) tries(`${s}/color`, 12); } }
  const want = THINGS.flatMap((t) => (t.colors ?? [null]).map((c) => `${t.id}/${c}`)), miss = want.filter((q) => !seen.has(q)); check(!miss.length, 'every thing in every colour can be reached with one key', `${want.length}${miss.length ? `, not: ${miss.slice(0, 5)}` : ''}`);
  for (const s of SLOTS) { for (let i = 0; i < 20 && wardrobe.worn(s); i++) P.step(s, -1); } check(SLOTS.every((s) => !wardrobe.worn(s)), 'and taken off with the other'); check(P.step('neck', 0, THINGS[0].colors[3]) && wardrobe.worn('neck').color === THINGS[0].colors[3] && P.step('neck', 0, null) && !wardrobe.worn('neck'), 'or with a click on a colour'); check(THINGS.every((t) => (t.colors ?? []).every((c) => colorName(c))), 'every colour has a name');
  P.step('back', 1); P.step('back/color', 1); const c = wardrobe.worn('back').color; P.step('back', 1); check(wardrobe.worn('back').color === c, 'another bag keeps the colour');
}
console.log(bad ? `\n${bad} FAILED` : '\nall good'); process.exit(bad ? 1 : 0);

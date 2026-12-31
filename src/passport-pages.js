// What stands on the five pages of the progress (src/passport-book.js draws them): which things, in which order, in which words.
//
//   const pages = createPages({ passport, wardrobe, records, today, secrets, encounters, firsts, errands, player, clock })
//   pages.you(), .places(), .found(group), .today(), .wear()      plain objects, made anew each time
//   pages.step(row, by)                                           on the page "Wear": the next thing or colour of a row; it is worn at once
//
// Plain data and words: no page, no three.js. Test: tools/test_pages.mjs.
import { foundList } from './passport-found.js';
import { giftsOf } from './passport-gifts.js';
import { STRETCHES } from './passport-places.js';
import { DAYS, clockOf } from './passport-today.js';
import { TITLES } from './passport.js';
import { WEEK } from './clock.js';
import { SEASONS } from './season-choice.js';

export const PAGES = [{ id: 'you', name: 'You' }, { id: 'places', name: 'Places' }, { id: 'found', name: 'Found' }, { id: 'today', name: 'Today' }, { id: 'wear', name: 'Wear' }];
/** What a hint says about keys is left out where fingers play (src/touch.js). */
const inHand = (hint) => (globalThis.document?.body?.classList.contains('touch') ? hint.replace(/ (?:Arrow keys, then )?E\.$/, '').replace('Shift helps.', 'Push the stick all the way.') : hint);
/** The groups of "Found": the kind of mark, and what it is called. pic: they have pictures, the others are lines. */
export const GROUPS = [
  { id: 'encounter', name: 'Met', say: 'Met on the way', pic: true }, { id: 'gift', name: 'Given', say: 'Given to you', pic: true }, { id: 'event', name: 'Seen', say: 'You were there' },
  { id: 'errand', name: 'Helped', say: 'You helped' }, { id: 'first', name: 'Firsts', say: 'For the first time' }, { id: 'secret', name: 'Secrets', say: 'Secrets' },
];
const NUMBERS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const COLORS = { 0xa8322d: 'red', 0xc79a37: 'mustard', 0xe7e1d2: 'cream', 0x27344f: 'navy', 0x2e4a38: 'dark green', 0x7f8389: 'grey', 0x86a8cc: 'light blue', 0x6a2430: 'wine', 0x222327: 'black', 0x7b5a3c: 'brown', 0xc2ad8a: 'sand', 0xe7e5e0: 'white', 0x2d6b70: 'teal',
  0xeeeeea: 'white', 0x2f3d57: 'navy', 0x3f7fa8: 'blue', 0x2e5a44: 'green', 0xc46a8a: 'pink', 0x8a8f96: 'grey', 0x9cc4b2: 'mint', 0x1f2226: 'black', 0x2a3b5c: 'navy', 0x8c2a2a: 'dark red', 0xd8d6cf: 'cream', 0x6b6f75: 'grey', 0xc9a23a: 'yellow', 0x5e3a6e: 'purple', 0xb85c2c: 'rust', 0x14161a: 'matt black' };
export const colorName = (c) => COLORS[c] ?? '';
/** The rows of "Wear", by the slots of src/wardrobe.js. */
const ROWS = { head: 'Hat', eyes: 'Sunglasses', ears: 'Headphones', neck: 'Scarf', back: 'Bag', feet: 'Shoes', bike: 'Bicycle', bell: 'Bicycle bell', trail: 'Trail' };
const NONE = { back: 'Own', feet: 'Own', head: 'Own', bike: 'As it comes' }; // (what the character has anyway)
const lower = (t) => t[0].toLowerCase() + t.slice(1), upper = (t) => t[0].toUpperCase() + t.slice(1), dateOf = (w) => (w && (w.day || w.hours) ? `${WEEK[((w.day % 7) + 7) % 7]}, ${clockOf(w.hours)}` : '');

/** When something goes on, in words: 'Monday to Friday, from 10:30'. */
export function whenOpen(ev) {
  const days = [], starts = new Set();
  for (let d = 0; d < 7; d++) { let was = ev.open(23.75, d + 6), any = false; for (let q = 0; q < 96; q++) { const is = !!ev.open(q / 4, d + 7); if (is && !was) { starts.add(q / 4); any = true; } was = is; } if (any) days.push(d); }
  if (!days.length) return 'All day, every day';
  const from = Math.min(...starts), row = days.every((d, i) => !i || d === days[i - 1] + 1);
  const name = days.length === 7 ? 'Every day' : days.length > 2 && row ? `${WEEK[days[0]]} to ${WEEK[days.at(-1)]}` : days.length > 3 ? 'Most days' : days.map((d) => WEEK[d]).join(' and ');
  return `${name}, ${starts.size > 1 ? 'at different times' : `from ${clockOf(from)}`}`;
}

/** 'Not in winter.', for what needs a lawn without snow on it. */
const notIn = (e) => { const shut = e.seasons ? SEASONS.filter((s) => !e.seasons.includes(s)) : []; return shut.length ? ` Not in ${shut.join(' and ')}.` : ''; };

export function createPages({ passport, wardrobe, records = null, today = null, secrets = [], encounters = [], firsts = [], errands = [], player = null, clock = null }) {
  const gifts = giftsOf(passport.events), met = foundList(encounters), has = passport.has;
  const lists = {
    encounter: met.map((e) => ({ id: e.id, name: e.name, hint: e.hint, note: e.note, svg: e.svg })),
    gift: gifts.map((g) => ({ id: g.key, name: g.who ? upper(g.who) : g.name, hint: `A ${g.kind} that somebody gives away.`, note: `A ${g.kind}. It is yours now.`, gift: g })),
    event: passport.events.map((e) => ({ id: e.id, name: e.title, hint: `${whenOpen(e.usual ? { open: e.usual } : e)}.${notIn(e)}`, note: e.blurb ?? 'You were there.', secretly: true })),
    errand: errands.map((e) => ({ id: e.id, name: e.title, hint: passport.isMet('errand', e.id) ? e.blurb : 'Somebody on the campus needs a hand.', note: e.blurb, secretly: true })),
    first: firsts, secret: secrets.map((s) => ({ ...s, secretly: true })),
  };
  const count = (kind) => ({ n: passport.counted(kind), of: passport.total(kind) });
  const prize = (stretch) => { const t = wardrobe.things.find((q) => q.district === stretch); return t ? `${/^[aeiou]/i.test(t.name) ? 'an' : 'a'} ${t.name.toLowerCase()}` : ''; };

  /** What a thing asks for while it is not open. */
  const asks = (t) => { if (t.district) return `for ${STRETCHES.find((s) => s.id === t.district).name.toLowerCase()}`; return `at ${TITLES[t.stop][0]} marks`; };
  /** Every row of "Wear": what may be chosen in it, null for nothing. A slot with more than one thing has a second row for the colour. */
  function rows() {
    const out = [];
    if (player) out.push({ id: 'who', name: 'Character', value: upper(player.characterName ?? ''), any: true });
    for (const slot of Object.keys(ROWS)) {
      const all = wardrobe.things.filter((t) => t.slot === slot), open = all.filter((t) => wardrobe.open(t.id)), w = wardrobe.worn(slot), name = ROWS[slot];
      if (!open.length) { out.push({ id: slot, name, locked: all.length > 1 && all[0].district ? 'for each finished district' : asks(all[0]) }); continue; }
      const one = open.length === 1 && all.length === 1 ? open[0] : null, none = NONE[slot] ?? 'Off';
      const colors = (t) => t.colors.map((c) => ({ color: c, name: upper(colorName(c)), on: w?.id === t.id && w.color === c }));
      if (one) { out.push(one.colors ? { id: slot, name, value: w ? upper(colorName(w.color)) : none, swatches: [{ color: null, name: none, on: !w }, ...colors(one)] } : { id: slot, name, value: w ? 'On' : 'Off', any: true }); continue; }
      const t = w && open.find((q) => q.id === w.id); out.push({ id: slot, name, value: t ? t.name : none, any: true, ...(open.length < all.length && { more: `${open.length} of ${all.length}` }) });
      if (t?.colors) out.push({ id: `${slot}/color`, name: '', of: name, value: upper(colorName(w.color)), swatches: colors(t) });
    }
    return out;
  }

  return {
    count,
    you() {
      const n = passport.marks(), of = passport.total(), next = passport.next, i = passport.stop, from = TITLES[i][0], to = TITLES[i + 1]?.[0] ?? of;
      return {
        title: passport.title, line: n ? `${n} of ${of} marks.` : 'No marks yet. The first one is a few steps away.', left: passport.next ? next.more : of - n,
        next: next ? { more: `${next.more} more ${next.more === 1 ? 'mark' : 'marks'}, and`, what: lower(wardrobe.gives('stop', String(i + 1)).replace(/\.$/, '') || next.name) } : n < of ? { more: `${of - n} more, and`, what: 'that was all of it' } : null, share: Math.max(0, Math.min(1, (n - from) / Math.max(1, to - from))),
        counts: [{ name: 'Places', page: 'places', ...count('place') }, ...GROUPS.map((g) => ({ name: g.name, page: 'found', group: g.id, ...count(g.id) })), { name: 'Day tickets', page: 'today', ...count('day') }],
        records: records?.list() ?? [], flying: wardrobe.flying,
      };
    },
    places() {
      return { title: 'Places', ...count('place'), rows: STRETCHES.map((s) => {
        const l = passport.places.filter((p) => p.stretch === s.id), n = l.filter((p) => has('place', p.id)).length;
        return { id: s.id, name: s.name, n, of: l.length, prize: n < l.length ? `All of them: ${prize(s.id)}` : `${upper(prize(s.id))} is yours`, items: l.map((p) => ({ id: p.id, name: p.name, have: has('place', p.id), text: has('place', p.id) ? p.note : p.hint, when: dateOf(passport.when('place', p.id)), at: passport.when('place', p.id) })) };
      }) };
    },
    found(group = 'encounter') {
      const g = GROUPS.find((q) => q.id === group) ?? GROUPS[0];
      return { title: 'Found', group: g, groups: GROUPS.map((q) => ({ id: q.id, name: q.name, ...count(q.id) })), items: lists[g.id].map((e) => {
        const have = has(g.id, e.id), open = g.id === 'errand' && !have && passport.isMet('errand', e.id); // (asked for, and not done yet)
        return { id: e.id, have, open, name: have || open || !e.secretly && g.id !== 'encounter' && g.id !== 'gift' ? e.name : 'Not yet', text: have ? e.note : open ? passport.isMet('errand', e.id) && errands.find((q) => q.id === e.id)?.blurb || inHand(e.hint) : inHand(e.hint), when: have ? dateOf(passport.when(g.id, e.id)) : '', line: have || open ? e.name : g.id === 'first' ? e.name : inHand(e.hint), svg: e.svg ?? '', gift: e.gift ?? null };
      }) };
    },
    today() {
      const day = (((today?.day ?? clock?.day ?? 0) % 7) + 7) % 7, goals = today?.goals ?? [], left = goals.filter((g) => !g.done).length;
      return {
        title: DAYS[day].name, time: clockOf(clock?.hours ?? 0), goals: goals.map((g) => ({ id: g.id, text: g.text, hint: g.hint && inHand(g.hint), done: !!g.done, part: g.done ? 1 : g.part ?? 0 })),
        ticket: !goals.length ? '' : left ? `${upper(NUMBERS[left])} more for today's ticket` : DAYS[day].note, whole: !!goals.length && !left,
        week: DAYS.map((d, i) => ({ id: d.id, name: d.name, short: d.name.slice(0, 2), have: has('day', d.id), today: i === day })).sort((a, b) => (DAYS.findIndex((d) => d.id === a.id) + 6) % 7 - (DAYS.findIndex((d) => d.id === b.id) + 6) % 7), // (a week begins on Monday)
        board: (today?.board() ?? []).filter((r) => r.state !== 'over').map((r) => ({ id: r.id, title: r.title, now: r.state === 'now', when: r.always ? 'all day' : r.state === 'now' ? `until ${clockOf(r.to)}` : `from ${clockOf(r.from)}`, seen: has('event', r.id) })),
      };
    },
    wear: () => ({ title: 'Wear', rows: rows() }),
    /** One further (by: 1 or -1) in a row of "Wear", or to the colour `to` of it. True when something has changed. */
    step(id, by, to) {
      if (id === 'who') { player?.nextCharacter?.(by); return true; }
      const [slot, part] = id.split('/'), all = wardrobe.things.filter((t) => t.slot === slot && wardrobe.open(t.id)), w = wardrobe.worn(slot); if (!all.length) return false;
      const single = all.length === 1 && wardrobe.things.filter((t) => t.slot === slot).length === 1;
      if (part || (single && all[0].colors)) { // colours
        const t = part ? all.find((q) => q.id === w?.id) : all[0]; if (!t?.colors) return false;
        const l = part ? t.colors : [null, ...t.colors], i = l.indexOf(w ? w.color : null), c = to !== undefined ? to : l[(Math.max(0, i) + by + l.length) % l.length];
        return c === null ? wardrobe.leave(slot) : l.includes(c) && wardrobe.wear(t.id, c);
      }
      const l = [null, ...all], i = l.findIndex((t) => (t?.id ?? null) === (w?.id ?? null)), t = l[(Math.max(0, i) + by + l.length) % l.length];
      return t ? wardrobe.wear(t.id, w?.color ?? undefined) : wardrobe.leave(slot);
    },
  };
}

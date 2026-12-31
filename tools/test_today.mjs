#!/usr/bin/env node
// Today in the campus passport (src/passport-today.js):  node tools/test_today.mjs (a second)
//   the board against the events' own hours; the three things of 2,000 days: always three, all different, and all of them can be done in
//   what is left of the day; doing them, half of them, the same day after a reload, the next day; a ticket for each weekday; broken stores
import { ENCOUNTERS } from '../src/encounters/all.js';
import { EVENTS } from '../src/happenings/all.js';
import { PLACES } from '../src/passport-places.js';
import { createPassport } from '../src/passport.js';
import { DAYS, KEY, board, createToday, goalOf, goalsFor, spans } from '../src/passport-today.js';

let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); };
const some = (l) => `${l.length}: ${l.slice(0, 4).join('; ')}`, START = { x: 107, z: -44 };

console.log('the board');
{
  const wrong = []; let rows = 0;
  for (let day = 0; day < 14; day++) for (let h = 0.1; h < 24; h += 0.45) {
    const l = board(EVENTS, h, day), on = EVENTS.filter((e) => e.open(h, day)).map((e) => e.id).sort().join(), said = l.filter((r) => r.state === 'now').map((r) => r.id).sort().join(); rows += l.length;
    if (on !== said) wrong.push(`day ${day} ${h.toFixed(2)}: ${said} for ${on}`);
    for (const r of l) if (r.state === 'later' && !(r.from > h) || r.state === 'over' && !(r.to <= h)) wrong.push(`${r.id} ${r.state}`);
    const order = l.map((r) => ['now', 'later', 'over'].indexOf(r.state)); if (order.some((q, i) => i && q < order[i - 1])) wrong.push('order');
  }
  check(!wrong.length, 'says what is on, what comes and what is over, at every hour of two weeks', wrong.length ? some(wrong) : `${rows} lines`);
  const l = board(EVENTS, 10, 3).filter((r) => r.state !== 'over'); check(l.length > 5 && l.every((r) => r.title && Number.isFinite(r.x)), 'Wednesday at ten', l.map((r) => `${r.id} ${r.from}-${r.to}`).join(', '));
}

console.log('three things');
{
  const wrong = [], seen = new Map(), kinds = {};
  for (let day = 0; day < 2000; day++) for (const hours of day % 4 ? [10] : [0, 8, 15, 20, 22.5, 23.7]) {
    const x = START.x + ((day * 37) % 1200) - 700, z = START.z, ids = goalsFor({ day, hours, wet: hours > 19 || hours < 6 ? 0.8 : 0, x, z, events: EVENTS, places: PLACES, has: (k, i) => (day * i.length) % 3 === 0 });
    if (ids.length !== 3 || new Set(ids).size !== 3) wrong.push(`day ${day} at ${hours}: ${ids}`);
    for (const id of ids) {
      const g = goalOf(id, { events: EVENTS, places: PLACES, day }); seen.set(id, (seen.get(id) ?? 0) + 1); if (!g?.text || !g.hint || g.text.length > 60 || g.hint.length > 90) wrong.push(`${id}: ${g?.text} / ${g?.hint}`); kinds[g?.kind] = (kinds[g?.kind] ?? 0) + 1;
      if (g.kind === 'way') continue; const d = Math.hypot(g.x - x, g.z - z), come = hours + d / 120; // a slow run, in hours of the game
      if (g.kind === 'event' && !spans(EVENTS.find((e) => id === `event/${e.id}`), day).some(([a, b]) => b - Math.max(a, come) > 0.9)) wrong.push(`day ${day} at ${hours}: ${id} is over before he is there`);
      if (g.kind === 'place' && come > 23.9) wrong.push(`day ${day} at ${hours}: ${id} is ${d.toFixed(0)} m away`);
    }
    if (JSON.stringify(ids) !== JSON.stringify(goalsFor({ day, hours, wet: hours > 19 || hours < 6 ? 0.8 : 0, x, z, events: EVENTS, places: PLACES, has: (k, i) => (day * i.length) % 3 === 0 }))) wrong.push('not the same twice');
  }
  check(!wrong.length, 'three, all different, in words, and to be done before midnight', wrong.length ? some(wrong) : `${seen.size} different ones, ${JSON.stringify(kinds)}`);
  const never = [...EVENTS.filter((e) => e.id !== 'gameboard' && e.id !== 'seal').map((e) => `event/${e.id}`), ...PLACES.map((p) => `place/${p.id}`)].filter((i) => !seen.has(i)); check(!never.length, 'everything has its turn', never.join(', '));
  let last = [], again = 0; const week = Array.from({ length: 28 }, (_, d) => { const l = goalsFor({ day: d + 1, hours: 10, ...START, events: EVENTS, places: PLACES, last }); again += l.filter((i) => last.includes(i)).length; last = l; return l.join(' '); }); check(!again && new Set(week).size === 28, 'nothing twice on two days running, and no two days of four weeks alike'); if (process.argv.includes('-v')) console.log(week.join('\n'));
}

console.log('a day');
{
  const data = new Map(), storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
  const clock = { day: 3, hours: 10 }, P = { position: { x: START.x, y: 0, z: START.z }, cameraYaw: 0, cameraPitch: 0, rideState: 0, riding: false, flying: false }, ctx = { player: P, clock, weather: { wet: 0 } }, systems = { ride: { on: false, place: { stop: -1 } }, interiors: { inside: null, room: null } };
  const pass = () => createPassport({ storage, clock, events: EVENTS, known: { day: DAYS.map((d) => d.id), encounter: ENCOUNTERS.map((e) => e.id) } });
  let passport = pass(), told = [], today = createToday({ passport, clock, systems, storage }); today.on((w) => told.push(w.left));
  const tick = (n = 1) => { for (let i = 0; i < n; i++) today.update(0.25, ctx); }, to = (x, z, y = 0) => { Object.assign(P.position, { x, y, z }); tick(2); };
  /** Does what a goal asks for, as the game would show it. */
  function carryOut(g) {
    if (g.kind === 'event') { const e = EVENTS.find((q) => g.id === `event/${q.id}`), [a] = spans(e, clock.day).at(-1); clock.hours = Math.max(clock.hours, a + 0.1); if (e.inside) { systems.interiors.inside = { ref: e.inside, data: {} }; systems.interiors.room = { name: '', floor: 0, y: 0 }; tick(2); systems.interiors.inside = null; } else to(e.at.x, e.at.z); }
    else if (g.kind === 'place') { const p = PLACES.find((q) => g.id === `place/${q.id}`); if (p.hours) clock.hours = Math.max(clock.hours, p.hours[0] + 0.1); if (p.look) { const dx = p.look[0] - p.x, dz = p.look[2] - p.z; P.cameraYaw = Math.atan2(-dx, -dz); P.cameraPitch = -Math.atan2(p.look[1] - 1.7, Math.hypot(dx, dz)); } if (p.inside) { systems.interiors.inside = { ref: p.inside, data: {} }; systems.interiors.room = { name: p.rooms?.[0] ?? '', floor: 0, y: 0 }; tick(2); systems.interiors.inside = null; } else to(p.x, p.z, p.y ? (p.y[0] + p.y[1]) / 2 : 0); }
    else if (g.id === 'walk' || g.id === 'lamps') { ctx.weather.wet = 0.8; for (let i = 0; i < 520; i++) { P.position.x += i % 200 < 100 ? 1.2 : -1.2; tick(); } ctx.weather.wet = 0; }
    else if (g.id === 'bike') { P.riding = true; P.rideState = 3; for (let i = 0; i < 420; i++) { P.position.x += i % 200 < 100 ? 2 : -2; tick(); } P.riding = false; P.rideState = 0; }
    else if (g.id === 'tram') { systems.ride.on = true; for (const s of [2, -1, 3, -1, 4]) { systems.ride.place.stop = s; tick(2); } systems.ride.on = false; }
    else if (g.id === 'high') { systems.interiors.inside = { ref: 'way/1', data: { floors: [{ k: -1 }, { k: 0 }, { k: 1 }, { k: 4 }] } }; systems.interiors.room = { name: '', floor: 2, y: 3 }; tick(2); check(!g.done, 'the first floor is not the fourth'); systems.interiors.room.floor = 3; systems.interiors.room.y = 14; tick(2); systems.interiors.inside = null; }
    else if (g.id === 'bridge') { for (let z = -150; z > -330; z -= 2) { Object.assign(P.position, { x: -262, y: 6, z }); tick(); } }
    tick(2);
  }
  tick(8); check(today.goals.length === 3 && !today.whole && today.goals.every((g) => !g.done), 'three to begin with', today.goals.map((g) => g.text).join(' | '));
  const first = today.goals.map((g) => g.id).join(); carryOut(today.goals[0]); check(today.goals[0].done && told.length && told.at(-1) < 3, 'one is done', today.goals[0].text);
  const n = today.goals.filter((g) => g.done).length; passport = pass(); today = createToday({ passport, clock, systems, storage }); today.on((w) => told.push(w.left)); tick(2); check(today.goals.map((g) => g.id).join() === first && today.goals.filter((g) => g.done).length === n, 'the same three after a reload, with what was done');
  check(!passport.count('day'), 'no ticket yet'); clock.day++; clock.hours = 0; tick(2); check(today.goals.map((g) => g.id).join() !== first && today.goals.every((g) => !g.done) && !passport.count('day'), 'the next day has others, and nothing is held against him');
  const missed = [], done = []; for (let d = 10; d < 24; d++) { clock.day = d; clock.hours = 9.5; to(START.x, START.z); ctx.weather.wet = 0; tick(2); for (const g of [...today.goals].sort((a, b) => (a.kind === 'way') - (b.kind === 'way'))) { if (!g.done) carryOut(g); if (!g.done) missed.push(`${d}: ${g.id}`); } if (today.whole) done.push(today.ticket); }
  check(!missed.length && done.length === 14, 'all three on every day of two weeks', missed.join(', ')); check(passport.counted('day') === 7 && DAYS.every((x) => passport.has('day', x.id)), 'seven tickets, one a weekday, and no more');
  passport.clear(); check(!today.goals.length && !data.has(KEY), 'cleared with the passport'); tick(3); check(today.goals.length === 3, 'and three again');
  // nothing by accident
  P.flying = true; const g0 = today.goals.filter((g) => g.done).length; for (const p of PLACES) to(p.x, p.z, 3); for (const e of EVENTS) to(e.at.x, e.at.z); check(today.goals.filter((g) => g.done).length === g0, 'flying past counts for nothing'); P.flying = false;
  { // late in the day two of the three are ways to get about: each has a count of its own (31 December: a metre on foot was "a fourth floor")
    data.set(KEY, JSON.stringify({ v: 1, day: 3, ids: ['walk', 'high', 'tram'], done: [false, false, false] })); clock.day = 3; systems.interiors.inside = null; Object.assign(P.position, { x: 0, y: 0, z: 0 });
    const t = createToday({ passport: createPassport({ storage: null, clock, events: EVENTS }), clock, systems, storage }); for (let i = 0; i < 40; i++) { P.position.x += 1; t.update(0.25, ctx); }
    check(t.goals.map((g) => g.id).join() === 'walk,high,tram' && t.goals[0].part > 0 && !t.goals.some((g) => g.done) && !t.goals[1].part && !t.goals[2].part, 'a walk counts for the walk alone', t.goals.map((g) => g.part.toFixed(2)).join(' '));
  }
  const broken = ['{', 'null', '[]', '{"v":1}', '{"v":1,"day":3,"ids":["a","b","c"],"done":7}', '{"v":1,"day":3,"ids":["walk","walk"],"done":[]}', '{"v":9,"day":3,"ids":["walk","bike","tram"]}', '{"v":1,"day":"3","ids":["walk","bike","tram"]}']; let fine = true;
  for (const b of broken) { data.set(KEY, b); try { const t = createToday({ passport, clock, systems, storage }); t.update(1, ctx); fine &&= t.goals.length === 3; } catch (e) { fine = false; console.log(b, e.message); } } check(fine, 'a broken store starts the day anew');
  const none = createToday({ passport: createPassport({ storage: null, clock, events: EVENTS }), clock, systems, storage: { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } } }); none.update(1, ctx); check(none.goals.length === 3, 'and a forbidden one is no reason to stop');
}
console.log(bad ? `\n${bad} FAILED` : '\nall good'); process.exit(bad ? 1 : 0);

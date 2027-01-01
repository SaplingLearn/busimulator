#!/usr/bin/env node
// Walking together (docs/together.md), what of it needs no browser and no server: the messages, the names, the room, how smoothly a friend walks, and that his clothes arrive.
//   node --expose-gc tools/test_together.mjs      (half a minute)
import { registerHooks } from 'node:module';
import { LINES, onBike, onFoot, rng, watch } from './together_walks.mjs';
import { freeName, nameOf, NAMES, PHRASES } from '../src/together/names.js';
import { createRooms, ROOM } from '../src/together/room.js';
import { createKnots, createSmooth, KNOTS, SMOOTH } from '../src/together/smooth.js';
import { isCode, KIND, LONGEST, MODES, newCode, NO, POSES, RATES, read, WRAP, write } from '../src/together/wire.js';

registerHooks({ load: (url, ctx, next) => (url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, ctx)) });
let bad = 0;
const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); };
const near = (a, b, d) => Math.abs(a - b) <= d, cm = (v) => `${v.toFixed(1)} cm`;
const LOOK = { who: 3, on: Array.from({ length: 9 }, (_, i) => [i, i]), bike: [4, 0xc9a23a] }, HELLO = { code: 'bcdfg23456', self: 0xdeadbeef, version: 4711, look: LOOK, day: 3, hours: 13.5, rate: 0 };
const STATE = { t: 100, x: -1466.53, y: 12.34, z: 451.17, h: 4.2, vx: -5.99, vz: 0.07, mode: 1, pose: 6, cut: false, away: true };

console.log('the messages');
{
  const h = read(write.hello(HELLO)), s = read(write.state(STATE)), l = read(write.look(LOOK)), c = read(write.hour({ day: 12, hours: 23.999, rate: 2 }));
  check(h?.kind === KIND.hello && h.code === HELLO.code && h.self === HELLO.self && h.version === 4711 && h.day === 3 && near(h.hours, 13.5, 0.001) && JSON.stringify(h.look) === JSON.stringify(LOOK), 'the first word there and back', `${write.hello(HELLO).length} bytes`);
  check(s && near(s.x, STATE.x, 0.0051) && near(s.y, STATE.y, 0.0051) && near(s.z, STATE.z, 0.0051) && near(s.h, 4.2, 1e-4) && near(s.vx, -5.99, 0.0051) && near(s.vz, 0.07, 0.0051) && near(s.t, 100, 0.0021) && s.mode === 1 && s.pose === 6 && !s.cut && s.away, 'a state there and back, to the centimetre', `${write.state(STATE).length} bytes`);
  check(JSON.stringify(l.look) === JSON.stringify(LOOK) && c.day === 12 && near(c.hours, 23.999, 0.001) && c.rate === 2 && read(write.say(7)).phrase === 7, 'clothes, hour and phrase');
  const look = write.look(LOOK).slice(1), from = [write.you(7, 3071, HELLO), write.come(2, 5, true, look), write.gone(1), write.moves(4, write.state(STATE)), write.moves(4, write.state(STATE), true), write.says(3, 0), write.wears(6, look), write.clock(0, HELLO), write.no(NO.full)];
  const back = from.map(read); check(back.every(Boolean) && back[0].name === 3071 && back[1].fresh && JSON.stringify(back[1].look) === JSON.stringify(LOOK) && near(back[3].x, STATE.x, 0.0051) && back[3].n === 4 && back[4].kind === KIND.was && back[7].n === 0, 'all that the room says', `at most ${Math.max(...from.map((b) => b.length))} bytes`);
  let wrong = 0, seen = 0; const r = rng(99); // anything at all, and real ones with something broken
  for (let i = 0; i < 60000; i++) {
    let b; if (i % 3) { b = Uint8Array.from({ length: Math.floor(r() * 80) }, () => Math.floor(r() * 256)); if (i % 3 === 1 && b.length) b[0] = Math.floor(r() * 20); } else { b = Uint8Array.from([write.hello(HELLO), write.state(STATE), ...from][Math.floor(r() * 11)]); b[Math.floor(r() * b.length)] = Math.floor(r() * 256); if (r() < 0.2) b = b.slice(0, Math.floor(r() * b.length)); }
    try { const m = read(b); if (m) { seen++; if (m.mode >= MODES.length || Math.abs(m.x) > 4000 || m.phrase > 31 || m.n > 7 || (m.code && !isCode(m.code)) || m.hours >= 24.01 || b.length > LONGEST) wrong++; } } catch { wrong++; }
  }
  for (const b of [null, undefined, 'hello', '', 7, {}, [], new ArrayBuffer(0), new Uint8Array(0)]) if (read(b) !== null) wrong++;
  check(!wrong && seen > 1000, '60,000 broken messages: nothing, or something allowed, and never an error', `${seen} could be read`);
  const codes = new Set(Array.from({ length: 10000 }, () => newCode())); check(codes.size === 10000 && [...codes].every(isCode) && ![...codes].some((c) => /[aeiou]/.test(c)) && !isCode('abc') && !isCode('bcdfg2345\n') && !isCode(null), '10,000 codes: no two alike, all of the right form, no vowels', [...codes][0]);
}

console.log('the names');
{
  const all = Array.from({ length: NAMES }, (_, i) => nameOf(i)), rude = /(?<!comp)ass|fuck|shit|cunt|dick|cock|tit|sex|nazi|slut|whore|piss|bitch|nig|fag|rape|terrier|rhett|boston|scarlet/i;
  check(new Set(all).size === 3072 && all.every((n) => /^[A-Z][a-z]+ [A-Z][a-z]+$/.test(n)) && !all.some((n) => rude.test(n) || rude.test(n.replace(' ', ''))), `${NAMES} names, none twice, none rude`, all[1234]);
  const r = rng(4); let same = 0; for (let k = 0; k < 400; k++) { const taken = []; for (let i = 0; i < 8; i++) taken.push(freeName(taken, r)); const words = taken.flatMap((n) => nameOf(n).split(' ')); if (new Set(words).size !== 16) same++; }
  check(!same, 'in a group no word of a name is there twice'); check(PHRASES.length === 8 && PHRASES.every((p) => p.length < 16), 'eight phrases'); check(nameOf(5000) === 'A friend' && nameOf(NaN) === 'A friend', 'a number that is no name');
}

console.log('the room');
{
  let T = 1e6; const box = new Map(), shut = []; const make = () => createRooms({ now: () => T, random: rng(3), send: (k, b) => { if (!box.has(k)) box.set(k, []); box.get(k).push(read(b)); }, close: (k) => shut.push(k) });
  let rooms = make(); const hello = (self, more = {}) => write.hello({ ...HELLO, self, ...more }), take = (k) => { const l = box.get(k) ?? []; box.set(k, []); return l; }, state = (o) => write.state({ ...STATE, x: 0, z: 0, away: false, ...o });
  check(!rooms.message('x', state({})) && !rooms.message('x', write.you(1, 1, HELLO)) && !rooms.message('x', new Uint8Array(3)) && !rooms.people, 'nobody is let in who does not say hello first');
  rooms.message('a', hello(1)); rooms.message('a', state({ x: 5 })); T += 60000; rooms.message('a', state({ x: 5 })); rooms.message('b', hello(2, { hours: 3, day: 1 }));
  const b = take('b'), a = take('a');
  check(b[0].kind === KIND.you && b[0].n === 1 && b[0].day === 3 && near(b[0].hours, 14.5, 0.002) && b[1].kind === KIND.come && b[1].n === 0 && !b[1].fresh && b[2].kind === KIND.was && b[2].x === 5, 'who comes later is told who is there, where, and what time it is in the group');
  check(a[0].kind === KIND.you && a[0].n === 0 && a[1].kind === KIND.come && a[1].n === 1 && a[1].fresh && a[1].name === b[0].name && a[1].name !== a[0].name, 'and the others are told of him');
  rooms.message('b', write.say(2)); rooms.message('b', write.say(3)); T += 1300; rooms.message('b', write.say(4)); check(take('a').map((m) => m.phrase).join() === '2,4' && !take('b').length, 'a phrase goes to the others, one in 1.2 s');
  rooms.message('a', write.look({ ...LOOK, who: 5 })); check(take('b')[0].look.who === 5, 'and so do other clothes');
  rooms.message('a', write.hour({ day: 4, hours: 20, rate: 1 })); rooms.message('b', write.hour({ day: 4, hours: 6, rate: 2 })); const ca = take('a'), cb = take('b'); check(ca.length === 2 && cb.length === 2 && ca[1].hours === cb[1].hours && ca[1].rate === 2 && near(ca[1].hours, 6, 0.001), 'two turn the clock at once: both hear the same, and last of all the same hour');
  T += 5000; for (let i = 0; i < 60; i++) rooms.message('a', state({ x: i / 10 })); const flood = take('b').length; T += 1000; for (let i = 0; i < 60; i++) rooms.message('a', state({ x: 6 + i / 10 })); check(flood === ROOM.reserve && take('b').length === ROOM.each, 'nobody can say more than eight things a second, sixteen after a pause');
  T += 5000; take('b'); take('a'); let heard = 0; for (let i = 0; i < 80; i++) { T += 250; rooms.message('b', state({ x: 300 + i * 0.7 })); heard += take('a').length; } check(heard >= 9 && heard <= 11, 'two 300 m apart hear of each other every 2 s', `${heard} in 20 s`);
  T += 250; rooms.message('b', state({ x: 400, mode: 2 })); check(take('a').length === 1, '... but at once when one goes into a building');
  for (let i = 3; i <= 8; i++) { rooms.message(`k${i}`, hello(i)); } take('a'); rooms.message('ninth', hello(9)); check(rooms.people === 8 && take('ninth')[0].why === NO.full && shut.includes('ninth') && !take('a').length, 'the ninth is told that the group is full');
  rooms.message('old', hello(9, { version: 1 })); check(take('old')[0].why === NO.old && !rooms.has('old'), 'who has another version of the page is told so'); const p = hello(9, { code: 'zzzzzzzzzz' }); p[1] = 77; rooms.message('older', p); check(take('older')[0].why === NO.old, '... and who speaks another protocol');
  // a line breaks and the page comes back over another one before the room has noticed
  take('a'); take('b'); const named = b[0].name; rooms.message('b2', hello(2)); const you = take('b2')[0]; check(you.n === 1 && you.name === named && rooms.people === 8 && shut.includes('b') && !rooms.leave('b') && !take('a').some((m) => m.kind === KIND.come || m.kind === KIND.gone), 'who comes back over a new line has his place and his name again, and nobody sees him twice');
  // the caller sleeps and forgets everything but what was kept
  const kept = ['a', 'b2', 'k3', 'k4', 'k5', 'k6', 'k7', 'k8'].map((k) => [k, structuredClone(rooms.keep(k))]); rooms = make(); for (const [k, v] of kept.reverse()) rooms.restore(k, v); T += 12000; for (const k of box.keys()) take(k);
  rooms.message('ninth', hello(9)); const full = take('ninth')[0].why === NO.full; rooms.leave('k8'); rooms.message('ninth', hello(9)); const n = take('ninth'); check(full && n[0].n === 7 && near(n[0].hours, 6, 0.002) && n.filter((m) => m.kind === KIND.come).map((m) => m.n).join() === '0,1,2,3,4,5,6' && JSON.stringify(kept[0][1]).length < 2000, 'after a sleep the group is as it was, in the same order', `${JSON.stringify(kept[0][1]).length} bytes kept of each`);
  take('a'); rooms.leave('ninth'); check(take('a')[0].kind === KIND.gone, 'who leaves is gone for all');
  for (let i = 0; i < 12; i++) { T += 5000; rooms.message('a', state({})); } check(rooms.people === 1 && take('a').filter((m) => m.kind === KIND.gone).length === 6, 'whose line has died without a word is gone after a while, who stands still is not');
  rooms.leave('a'); check(rooms.people === 0 && rooms.groups === 0, 'the last one out: nothing is left');
  box.clear(); rooms.message('a', hello(1, { name: 1234 })); rooms.message('b', hello(2, { name: 1234 })); rooms.message('k3', hello(3, { name: 5000 })); const [wa, wb] = ['a', 'b'].map((k) => take(k)[0].name); check(wa === 1234 && wb !== 1234 && !take('k3').length, 'another server has forgotten him: he is called as before, if nobody else is'); rooms.leave('a'); rooms.leave('b'); // (a name is a number, like all else)
  let many = 0; for (let i = 0; i < 2000; i++) if (!rooms.message('a', i ? write.say(1) : hello(1))) many++; check(many > 1000, 'who floods the room is told off in the end');
}

console.log('how a friend walks (off the truth in the middle and in 99 % of the moments, the farthest leap beyond his speed)');
{
  let worst = 0, leap = 0, rate = 0;
  for (const [what, top, walk] of [['walks', 3, () => onFoot(3, 3)], ['runs', 6, () => onFoot(7, 6)], ['rides', 8, () => onBike(4, 8)]]) for (const line of ['good', 'loses', 'socket', 'bursts']) {
    const m = watch({ walk: walk(), top, secs: 600, line: LINES[line]() }); rate = Math.max(rate, m.rate);
    const may = line === 'good' ? 8 : line === 'loses' ? 12 : 16; worst = Math.max(worst, m.most99 - may); leap = Math.max(leap, line === 'bursts' ? 0 : m.leap);
    check(m.most99 <= may && m.leap <= (line === 'bursts' ? 8 : 5), `${what}, a line that ${{ good: 'is good', loses: 'loses 5 % and mixes up the rest', socket: 'is a socket and stops now and then', bursts: 'holds its breath every 8 s' }[line]}`, `${cm(m.middle)}, ${cm(m.most99)}, ${cm(m.leap)}; ${m.rate.toFixed(1)} a second, ${m.late.toFixed(2)} s ago, a guess in ${(100 * m.guesses).toFixed(1)} %`);
  }
  check(rate < 4.3, 'about four messages a second', rate.toFixed(2));
  for (const fps of [8, 15, 30, 144]) { const m = watch({ walk: onFoot(9, 6), top: 6, secs: 200, fps, seen: fps === 144 ? 60 : fps, line: LINES.good() }); check(m.most99 <= 8 && m.leap <= 5, `${fps} pictures a second`, `${cm(m.most99)}, ${cm(m.leap)}`); }
}

console.log('time, silence and waking up');
{
  const see = (secs, each) => { const smooth = createSmooth(1), knots = createKnots(), out = {}, log = []; for (let T = 0; T < secs; T += 1 / 60) { const s = each(T, smooth); if (s) { const m = knots.step(T + 5000, s); if (m) smooth.push(0, read(write.state(m)), T + 0.05); } if (smooth.sample(0, T, out)) log.push([T, out.x, out.fresh]); } return log; };
  const at = { y: 0, z: 0, h: 0, mode: 0, pose: 0, cut: false, away: false };
  { const log = see(WRAP * 2.3, (T) => ({ ...at, x: T * 3 })); let off = 0; for (const [T, x] of log) if (T > 3) off = Math.max(off, Math.abs(T - 0.43 - x / 3)); check(off < 0.1, 'his clock comes round every 262 s, and nobody notices', `${(off * 1000).toFixed(0)} ms off at most`); }
  { const log = see(420, (T) => (T < 10 ? { ...at, x: T * 3 } : T < 320 ? null : { ...at, x: 30 + (T - 320) * 3 })); const on = log.filter(([T]) => T > 325); check(log.filter(([T, , f]) => T > 2 && f).length === 0 && on.every(([T, x]) => Math.abs(x - 30 - (T - 320 - 0.43) * 3) < 0.6) && log.filter(([T]) => T > 11 && T < 319).every(([, x]) => Math.abs(x - 30) < 1.3), 'five minutes without a word: he stands there, and goes on as if nothing had been'); }
  { // the window of the one who looks is hidden: messages come, no pictures
    const walk = onFoot(5, 3), smooth = createSmooth(1), knots = createKnots(), out = {}; let leaps = 0, lx = 0, lz = 0, fresh = 0, first = true; const truth = new Map();
    for (let k = 0; k < 60 * 100; k++) { const T = k / 60, s = walk(T, 1 / 60); truth.set(k, [s.x, s.z]); const m = knots.step(T, s); if (m) smooth.push(0, read(write.state(m)), T + 0.05); if (T > 20 && T < 80) continue; smooth.sample(0, T, out); if (T >= 80) { if (first) { first = false; const [x, z] = truth.get(k - 26); check(Math.hypot(out.x - x, out.z - z) < 0.6, 'a window that wakes up shows him where he is now, not what it has missed'); } else if (Math.hypot(out.x - lx, out.z - lz) > 0.1) leaps++; } lx = out.x; lz = out.z; if (out.fresh) fresh++; }
    check(!leaps, '... and no rush after that');
  }
  { let sent = 0; const knots = createKnots(); for (let T = 0; T < 600; T += 1 / 60) if (knots.step(T, { ...at, x: 3 })) sent++; check(sent > 600 / KNOTS.still - 2 && sent < 600 / KNOTS.still + 4, 'who stands says so every 5 s', `${sent} in ten minutes`); }
  { const knots = createKnots(), log = []; for (let T = 0; T < 12; T += 1 / 60) { const m = knots.step(T, { ...at, x: T > 6 ? 200 : 3, pose: T > 2 && T < 4 ? 1 : 0, mode: T > 8 ? 2 : 0 }); if (m) log.push([+T.toFixed(2), m.pose, m.mode, m.cut]); } check(log.some(([T, p]) => near(T, 2.02, 0.02) && p === 1) && log.some(([T, p]) => near(T, 4, 0.02) && p === 0) && log.some(([T, , , c]) => near(T, 6.02, 0.02) && c) && log.some(([T, , m]) => near(T, 8.02, 0.02) && m === 2), 'a wave, a door and a jump are said in the same picture'); }
  { const smooth = createSmooth(1), out = {}; const say = (t, x, cut) => smooth.push(0, { ...at, t, x, vx: 0, vz: 0, cut }, t + 0.05); say(0, 0, true); say(5, 300, true); let between = 0, fresh = 0; for (let T = 0.05; T < 9; T += 1 / 60) { smooth.sample(0, T, out); if (out.x > 0.01 && out.x < 299.99) between++; if (T > 0.06 && out.fresh) fresh++; } check(!between && fresh === 1 && out.x === 300, 'who is put somewhere else is not seen on the way there'); }
  { const knots = createKnots(); let busy = 0, after = null; for (let T = 0; T < 10; T += 1 / 60) { const m = knots.step(T, { ...at, x: T * 3 }, T > 4 && T < 6); if (m && T > 4 && T < 6) busy++; if (m && T >= 6 && !after) after = T; } check(!busy && after < 6.05, 'while the line is stuck nothing is piled up, and then comes the newest'); }
  { // the room's own measure is never reached, however wildly somebody turns
    const knots = createKnots(), r = rng(8); let left = ROOM.reserve, last = 0, over = 0, h = 0, x = 0, z = 0, sent = 0; for (let T = 0; T < 300; T += 1 / 60) { if (r() < 0.1) h += (r() - 0.5) * 6; x -= Math.sin(h) * 0.1; z -= Math.cos(h) * 0.1; const m = knots.step(T, { ...at, x, z, h, pose: r() < 0.01 ? 1 : 0 }); if (m) { sent++; left = Math.min(ROOM.reserve, left + (T - last) * ROOM.each); last = T; if (left < 1) over++; else left--; } } check(!over, 'who runs in circles and waves says no more than the room lets through', `${(sent / 300).toFixed(1)} a second`); }
  if (globalThis.gc) { const smooth = createSmooth(7), knots = createKnots(), out = {}, me = { ...at, x: 0 }; const turn = (n, from) => { for (let k = 0; k < n; k++) { const T = from + k / 60; me.x = T * 3; knots.step(T, me); for (let i = 0; i < 7; i++) smooth.sample(i, T, out); } }; for (let i = 0; i < 7; i++) for (let t = 0; t < 8; t++) smooth.push(i, { ...at, x: t, t, vx: 1, vz: 0 }, t); turn(20000, 0); gc(); const was = process.memoryUsage().heapUsed; turn(60000, 400); gc(); const more = process.memoryUsage().heapUsed - was; check(more < 20000, 'nothing is left behind by 60,000 pictures', `${more} bytes`); } else console.log('  (without --expose-gc the memory is not looked at)');
}

console.log('the clothes');
{
  const { compileLook, LOOKS } = await import('../src/character.js'), { createWardrobe, KEY, SLOTS, THINGS } = await import('../src/wardrobe.js'), { lookOf, numbersOf, VERSION } = await import('../src/together/looks.js'), { POSE } = await import('../src/poses.js'), { DEFAULT_RATE } = await import('../src/clock.js');
  const own = (on) => createWardrobe({ passport: { stop: 99, whole: () => true, on() {}, districts: () => [], places: [] }, storage: { getItem: (k) => (k === KEY ? JSON.stringify({ v: 1, on }) : null), setItem() {} } }), over = (l, w) => { const m = read(write.look(numbersOf(l.name, w.worn))); return m && lookOf(m.look); }, same = (a, b) => JSON.stringify(compileLook(a)) === JSON.stringify(compileLook(b));
  let n = 0, wrong = 0; for (const l of LOOKS) { if (!same(over(l, own({})), l)) wrong++; for (const t of THINGS) for (const c of t.colors ?? [null]) { const w = own({ [t.slot]: [t.id, c] }); n++; if (!same(over(l, w), w.dress(l))) wrong++; } }
  const r = rng(6), any = (l) => l[Math.floor(r() * l.length)]; for (let i = 0; i < 1500; i++) { const on = {}; for (const s of SLOTS) if (r() < 0.6) { const t = any(THINGS.filter((q) => q.slot === s)); on[s] = [t.id, t.colors ? any(t.colors) : null]; } const l = any(LOOKS), w = own(on); n++; if (!same(over(l, w), w.dress(l))) wrong++; }
  check(!wrong, `${LOOKS.length} characters in all their things arrive as they are`, `${n} tried`);
  let odd = 0; for (let i = 0; i < 20000; i++) { const l = { who: Math.floor(r() * 64), on: Array.from({ length: Math.floor(r() * 12) }, () => [Math.floor(r() * 64), Math.floor(r() * 64)]), bike: [Math.floor(r() * 64), 0] }; try { const q = lookOf(l); if (q) compileLook(q); } catch { odd++; } } check(!odd, 'numbers that no list has make nothing, and no error');
  check(VERSION > 0 && VERSION < 65536 && RATES[0] === DEFAULT_RATE, 'the version, and the pace of the day', String(VERSION)); check(POSES.every((p) => POSE[p] !== undefined || p === 'row'), 'every pose of the list is one the crowd has (or will have)');
}
void SMOOTH;
if (bad) { console.log(`${bad} wrong`); process.exit(1); } console.log('all well');

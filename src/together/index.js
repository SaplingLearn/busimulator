// Walking with a friend (docs/together.md): what the player does goes out, what the friends do comes in. Fetched only when somebody asks for it (src/main.js), and everything of it goes again
// with leave().
//
//   createTogether(ctx, { code, open, name, player, systems, gestures, wardrobe, shut }) -> {
//     update(dt, now)          once a picture, after the camera is set and before people.update(); now: ms, the time of the picture
//     state                    'calls' (no line yet), 'here' (in the group), 'lost' (the line is gone, it tries again), 'rests' (the window was hidden for long), 'full', 'old', 'shut', 'over' (gave up, or left)
//     me: { n, name, number }, friends: [{ n, name, x, y, z, mode, pose, far, away, hidden, here, drawn, phrase }], the one who has been there longest first
//     say(phrase), hide(n, on), leave(), on(fn): after every change of who is there, or of the state; fn(what, friend): 'state', 'come', 'there' (he was before me), 'gone', 'says', 'hidden'
//   }
//     open({ hello, got, up, down }) -> line    ./line.js, ./tabs.js or ./echo.js     shut(): does something lie over the game that keeps the clock (photo mode)?
//     name                                      the number of the name he had before the page was loaded again, or NONE
//     waits() -> bool                           is he still being put somewhere (beside his friend: ./start.js)? Then nobody is told where he is
//
// A line that breaks and is back within a few seconds is not noticed: the friends stand still meanwhile, and go on.
//
// What is sent: where he is and how fast, what he does with his hands, what he wears, the phrase he chooses, the hour when he turns it. What is kept: nothing.
// Hour and weekday are the group's: whoever turns them turns them for all. The room puts them in order, so all end at the same one; nobody sends on what he has been told.
import { createOthers } from './others.js';
import { lookOf, numbersOf, PLAIN, VERSION } from './looks.js';
import { nameOf, PHRASES } from './names.js';
import { createKnots, createSmooth } from './smooth.js';
import { KIND, MODES, NO, NONE, POSES, RATES, read, write } from './wire.js';

export const TOGETHER = {
  gone: 20, goneAway: 120,     // s without a word: he is not shown any more, whatever the room says; whose window is hidden (a phone lets it sleep)
  rests: 300,                  // s the window may be hidden before the line is given up until somebody looks again
  beat: 5,                     // s between two "here I am" of a hidden window
  turned: 0.05, each: 2, waits: 3, // h: so far the clock has leapt in one picture: somebody turned it; s between two such messages; s one's own has time to come back
  drift: 0.004,                // h: so far one's own clock may be off the group's before it is set right
  says: 1.2,                   // s between two phrases (the room's measure: ./room.js)
  breaks: 6,                   // s the friends are still there after the line has broken, or after another server has not (yet) told of them
};
const MODE = Object.fromEntries(MODES.map((m, i) => [m, i])), SEAT = { ground: 'cross', bench: 'sit', steps: 'sitStep' };
const wrap12 = (h) => h - Math.round(h / 24) * 24;
const rateOf = (r) => RATES.reduce((a, b, i) => (Math.abs(b - r) < Math.abs(RATES[a] - r) ? i : a), 0);

export function createTogether(ctx, { code, open, player = ctx.player, systems = {}, gestures = () => systems.gestures, wardrobe = ctx.wardrobe, shut = () => false, waits = () => false, name = NONE, doc = globalThis.document, clockNow = () => performance.now(), most = systems.people?.others?.most ?? 7, drawn = true }) {
  const P = TOGETHER, clock = ctx.clock, knots = createKnots(), smooth = createSmooth(8), others = drawn ? createOthers(ctx, { people: systems.people, most }) : null, heard = new Set();
  const hidden = new Set(), friends = [], byNumber = new Array(8).fill(null), places = Array.from({ length: most }, (_, i) => i).reverse(), s = {}, me = { n: -1, name: '', number: NONE }, self = globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
  let line = null, state = 'calls', over = false, bike = PLAIN, wears = '', hiddenAt = 0, timer = null, said = -1e9, broke = 0; // name: the number of one's own, asked for again over another line; broke: since when the line is broken, s
  const changed = (what, f = null) => { for (const fn of [...heard]) try { fn(what, f); } catch (e) { console.error('together:', e); } };
  const become = (to) => { if (state !== to) { state = to; changed('state'); } };

  // ---- what goes out -----------------------------------------------------------------------------------------------------------------------------
  const was = wardrobe?.bike; if (wardrobe) { wardrobe.bike = (crowd, k) => { was(crowd, k); bike = { kind: crowd.getKind(k), color: crowd.getColor(k) }; }; player.setBikeTaken?.(wardrobe.bike); }
  const numbers = () => numbersOf(player.characterName, wardrobe?.worn ?? (() => null), bike);
  const hour = () => ({ day: clock.day, hours: clock.hours, rate: rateOf(clock.rate) });
  const hello = () => { const look = numbers(); wears = JSON.stringify(look); knots.again(); return write.hello({ code, self, version: VERSION, name, look, ...hour() }); };
  const mine = { x: 0, y: 0, z: 0, h: 0, mode: 0, pose: 0, cut: false, away: false }; let satOn = false;
  /** Where he is and what he does, as the others are to see it. */
  function look() {
    const p = player, pose = p.character?.poseName, G = gestures(), chair = pose === 'cross' ? G?.chair ?? null : null, sits = pose === 'cross' && !p.riding && !p.car, h = chair ? chair.h : p.yaw, s_ = Math.sin(h), c = Math.cos(h);
    mine.mode = p.car ? MODE.car : p.rideState === 6 ? MODE.boat : p.indoors ? MODE.inside : ctx.ride?.on ? MODE.tram : p.flying ? MODE.air : p.rideState >= 2 && p.rideState <= 4 ? MODE.bike : MODE.foot;
    mine.x = p.position.x; mine.y = p.position.y; mine.z = p.position.z; mine.h = h; mine.cut = sits !== satOn; satOn = sits;
    if (sits) { // the place on the seat, as the crowd sits (src/poses.js): on a bench, on steps, or a little behind his feet
      if (chair) { mine.x = chair.sx; mine.z = chair.sz; mine.y = p.position.y + chair.high - (chair.out ? 0.26 : 0.45); } else { mine.x += s_ * 0.24; mine.z += c * 0.24; }
      mine.pose = POSES.indexOf(chair ? (chair.out ? SEAT.steps : SEAT.bench) : SEAT.ground); return mine;
    }
    const k = POSES.indexOf(pose); mine.pose = k > 0 && mine.mode === MODE.foot ? k : 0;
    if (p.seesOut && mine.mode === MODE.foot && p.speed > 0.4) { const way = Math.atan2(-p.velocity.x, -p.velocity.y), off = way - p.yaw - Math.round((way - p.yaw) / (2 * Math.PI)) * 2 * Math.PI; mine.h = Math.abs(off) > 1.9 ? way + Math.PI : way; } // (through his own eyes he goes sideways: nobody else does)
    return mine;
  }
  function send(T, away = false) { if (state !== 'here' || broke || waits()) return; const a = look(); a.away = away; const k = knots.step(T, a, line.busy); if (k) line.send(write.state(k)); }
  function sendLook() { if (state !== 'here' || line.busy) return; const l = numbers(), t = JSON.stringify(l); if (t === wears) return; wears = t; line.send(write.look(l)); }

  // ---- the hour -----------------------------------------------------------------------------------------------------------------------------------
  let group = null, lastHours = NaN, lastDay = 0, lastRate = 0, dirty = false, sentAt = -1e9, mineOut = 0; // group: { day, hours, rate, T } as the room last said it; mineOut: until when one's own is on its way
  const groupNow = (T) => { const h = group.hours + RATES[group.rate] * (T - group.T); return { day: group.day + Math.floor(h / 24), hours: ((h % 24) + 24) % 24 }; };
  function setClock(T) {
    const g = groupNow(T), off = Math.abs(wrap12(g.hours - clock.hours)) > P.drift; clock.rate = RATES[group.rate];
    if (off) clock.setHours(g.hours); if (clock.day !== g.day && (off || Math.abs(clock.hours - 12) < 11.9)) clock.day = g.day; // (at midnight one of the two is a moment ahead)
  }
  function hours(dt, T) {
    if (shut()) { lastHours = NaN; return; } // (photo mode has an hour of its own and gives the old one back)
    const leap = Math.abs(wrap12(clock.hours - lastHours - clock.rate * dt)), skips = ctx.ride?.on && Math.abs(leap - 1) > 0.002; // (down the stairs at Kenmore the wait for the trolley is skipped: src/tram-ride.js. That is nobody's wish for all)
    const leapt = lastHours === lastHours && ((leap > P.turned && !skips) || clock.day - lastDay > 1 || clock.day < lastDay || rateOf(clock.rate) !== lastRate);
    if (leapt || (mineOut && T >= mineOut)) { dirty = true; mineOut = 0; } // (or one's own has never come back)
    if (dirty && T - sentAt >= P.each && !line.busy) { dirty = false; sentAt = T; mineOut = T + P.waits; group = { ...hour(), T }; line.send(write.hour(hour())); } else if (!dirty && !mineOut && group) setClock(T);
    lastHours = clock.hours; lastDay = clock.day; lastRate = rateOf(clock.rate);
  }
  /** What the room says; whose: number of who turned it. While one's own is on its way or waits to be sent, others' count for nothing: the room will say once more which was the last. */
  function told(c, whose, T) { group = { day: c.day, hours: c.hours, rate: c.rate, T }; if (whose === me.n) mineOut = 0; }

  // ---- what comes in -----------------------------------------------------------------------------------------------------------------------------
  function come(m) {
    const f = { n: m.n, i: places.pop() ?? -1, name: nameOf(m.name), x: NaN, y: 0, z: NaN, mode: 0, pose: 0, far: NaN, away: false, hidden: hidden.has(m.name), called: m.name, here: false, drawn: false, phrase: '', until: 0, stale: 0, again: -1e9 };
    byNumber[m.n] = f; friends.push(f); dress(f, m.look); return f;
  }
  const dress = (f, l) => { const look = lookOf(l); if (look && others && f.i >= 0) others.look(f.i, look, l.bike); };
  function go(f) { byNumber[f.n] = null; friends.splice(friends.indexOf(f), 1); if (f.i >= 0) { others?.hide(f.i); places.push(f.i); } smooth.clear(f.n); }
  function got(bytes) {
    const m = read(bytes), T = clockNow() / 1000; if (!m || over) return;
    const f = m.n !== undefined ? byNumber[m.n] : null;
    if (m.kind === KIND.you) { me.n = m.n; me.name = nameOf(name = me.number = m.name); broke = 0; for (const q of friends) q.stale = T; told(m, m.n, T); dirty = false; lastHours = NaN; become('here'); }
    else if (m.kind === KIND.come) {
      const q = friends.find((k) => k.stale && k.called === m.name); // the same as before the line broke: he only goes on
      if (q) { q.stale = 0; if (q.n !== m.n) { if (f) go(f); byNumber[q.n] = null; smooth.clear(q.n); q.n = m.n; byNumber[q.n] = q; q.again = T; } dress(q, m.look); } else { if (f) go(f); changed(m.fresh ? 'come' : 'there', come(m)); }
    } else if (m.kind === KIND.gone) { if (f) { go(f); changed('gone', f); } } else if (m.kind === KIND.no) { over = true; stop(); become(m.why === NO.full || m.why === NO.many ? 'full' : m.why === NO.old ? 'old' : 'shut'); } else if (m.kind === KIND.clock) told(m, m.n, T);
    else if (!f) return; else if (m.kind === KIND.moves || m.kind === KIND.was) { smooth.push(f.n, m, T, m.kind === KIND.was); } else if (m.kind === KIND.says) { if (!f.hidden && PHRASES[m.phrase]) { f.phrase = PHRASES[m.phrase]; f.until = T + 4; changed('says', f); } } else if (m.kind === KIND.wears) dress(f, m.look);
  }

  // ---- the window nobody looks at: it gets no pictures, and says "here I am" by a slow clock that runs only then ---------------------------------
  function onHidden() {
    const T = clockNow() / 1000;
    if (doc.hidden) { hiddenAt = T; send(T, true); timer ??= setInterval(() => { const now = clockNow() / 1000; if (now - hiddenAt > P.rests) { clearInterval(timer); timer = null; line?.rest(); broke = 0; forget(); become('rests'); } else send(now, true); }, P.beat * 1000); } else { clearInterval(timer); timer = null; lastHours = NaN; if (state === 'rests') become('calls'); line?.wake(); }
  }
  const forget = () => { for (const f of [...friends]) go(f); };
  doc?.addEventListener?.('visibilitychange', onHidden);

  function stop() { clearInterval(timer); timer = null; doc?.removeEventListener?.('visibilitychange', onHidden); line?.close(); line = null; forget(); others?.begin(); if (wardrobe && wardrobe.bike !== was) { wardrobe.bike = was; player.setBikeTaken?.(was); } }
  line = open({
    hello, got,
    up() { if (!over && state !== 'here') become('calls'); },
    /** final: it does not try again. */
    down(final) { if (over) return; if (final) { over = true; stop(); become('over'); } else if (state === 'here') broke ||= clockNow() / 1000; },
  });

  const api = {
    me, friends, others, smooth, get state() { return state; }, get code() { return code; }, get group() { return group; },
    update(dt, now) {
      if (over) return;
      const T = now / 1000, p = player.position;
      if (broke && T - broke > P.breaks) { broke = 0; me.n = -1; forget(); become('lost'); }
      if (state === 'here' && !broke) { send(T); if ((lookIn -= dt) <= 0) { lookIn = 1; sendLook(); } hours(dt, T); }
      others?.begin(); for (let k = friends.length - 1; k >= 0; k--) {
        const f = friends[k]; if (f.stale && !broke && T - f.stale > P.breaks) { go(f); changed('gone', f); continue; }
        f.here = smooth.quiet(f.n, T) < (f.away ? P.goneAway : P.gone) && smooth.sample(f.n, T, s);
        if (!f.here && T - f.again < 2) { f.here = true; continue; } // (known again under another number: he stands there until he says where he is)
        if (!f.here) { if (f.drawn) { others?.hide(f.i); f.drawn = false; } f.far = NaN; continue; }
        f.x = s.x; f.y = s.y; f.z = s.z; f.mode = s.mode; f.pose = s.pose; f.away = s.away; f.far = Math.hypot(s.x - p.x, s.z - p.z); f.v = s.v; f.h = s.h;
        if (f.until && T > f.until) { f.until = 0; f.phrase = ''; }
        if (f.hidden) { if (f.drawn) { others?.hide(f.i); f.drawn = false; } } else if (others && f.i >= 0) f.drawn = others.show(f.i, s, dt);
      }
    },
    say(k) { const T = clockNow() / 1000; if (state !== 'here' || broke || !PHRASES[k] || T - said < P.says) return false; said = T; line.send(write.say(k)); return true; },
    hide(n, on = true) { const f = byNumber[n]; if (!f) return; f.hidden = on; if (on) hidden.add(f.called); else hidden.delete(f.called); if (on) { f.phrase = ''; f.until = 0; if (f.i >= 0) others?.hide(f.i); f.drawn = false; } changed('hidden', f); },
    leave() { if (over) return; over = true; stop(); become('over'); },
    on(fn) { heard.add(fn); return () => heard.delete(fn); },
    stats: () => `together ${state}: ${friends.length} friends`,
  };
  let lookIn = 1;
  return api;
}

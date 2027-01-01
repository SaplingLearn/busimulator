// When is the game frozen, and what may be said about it? Pure: src/crash-watch-worker.js asks with the real clock, tools/test_crash_watch.mjs with its own.
//
// The game's thread says once a second that it lives (hear()); this looks twice a second (look()), from a thread of its own.
//   freeze     the game's thread says nothing any more: a long piece of work, or a call that waits for the graphics driver
//   pictures   the thread lives, but the browser draws no pictures, though the page is in sight and somebody plays
//   stall      this thread stood as well: the whole browser, or the computer. One that slept is told by the other clock
// One trouble is told once: longer, and over, go out under the same id, and so does what follows within a few seconds, whatever it looks like then.
export const RULES = {
  look: 500, stop: 3000, loading: 6000,    // ms: between two looks; without a sign until it counts, and while the world is being loaded
  again: [10_000, 30_000, 120_000],        // ms: it still stands, said once more
  calm: 5000,                              // ms: it goes on for so long, or what comes next belongs to the same trouble
  late: 2000,                              // ms this thread itself may be late; then the game gets as long to speak before it is blamed
  stood: 4000, slept: 90_000,              // ms the clock on the wall may run ahead of the other one, and a gap in both: more was the lid (on Windows both go on while it sleeps)
  most: 12,                                // troubles of one visit; the later news of one do not count
};
const RECENT = 5000; // ms: a step so long ago may have to do with it

/** Alike troubles get alike words, for the server counts by them: the step just before if there was one, else what he was doing. Before he plays, how far the loading was. */
export function whatOf(s, ago) {
  if (!s.playing) return s.stage ? `while loading, after ${s.stage}` : 'while loading';
  if (s.last && ago >= 0 && ago < RECENT) return `after: ${s.last}`;
  return [s.mode || 'while playing', s.place].filter(Boolean).join(', ');
}

/** Did the computer sleep through this gap? gap: ms by performance.now(), days: by Date.now(). */
export const slept = (gap, days, rules = RULES) => days - gap > rules.stood || gap > rules.slept;

/**
 * send(report): { id, kind, what, ms, over, ...what the game said before it }. over: it has gone on since (at least for a moment). newId(): a name by chance.
 * A sign: { awake: in sight, stood: ms since the sign before by the page's own clock, ago: ms since the last step, say: what goes into a report,
 *   none: ms without a picture, still: the same, but only while there should be some }. A sign between two beats (a step) has no none and still.
 */
export function createJudge({ send, newId, rules = RULES }) {
  let said = null, last = 0, looked = null, wall = 0; // the last sign and when; the last look by both clocks
  let lag = 0, hold = 0, rested = false;              // since the last sign: how late this thread was; until when nobody is blamed; the computer slept
  let stop = null, ended = null, count = 0;           // the trouble under way, the last one that is over
  const limit = (m) => (m.say.playing ? rules.stop : rules.loading);
  const tell = (ms, over) => { stop.told = ms; stop.over = over; if (!stop.mute) send({ ...stop.say, id: stop.id, kind: stop.kind, what: stop.what, ms: Math.round(ms), over }); };
  function begin(kind, m, ago, from) {
    if (ended && from - ended.end < rules.calm) stop = ended;
    else stop = { id: newId(), kind, what: whatOf(m.say, ago), say: m.say, from, end: 0, told: 0, step: 0, over: false, mute: count++ >= rules.most };
    ended = null; stop.pictures = kind === 'pictures';
  }
  function grow(now) { // it stands, and has for a while
    const ms = now - stop.from; if (stop.told && !(ms > rules.again[stop.step])) return;
    while (ms > rules.again[stop.step]) stop.step++;
    tell(ms, false);
  }
  function end(now) { // (one that comes and goes for minutes is not told at every turn: only when it was said to stand, or has grown by half)
    if (!stop) return;
    const ms = now - stop.from; if (!stop.over || ms > 1.5 * stop.told) tell(ms, true);
    stop.end = now; ended = stop; stop = null;
  }
  function clocks(now, date) {
    if (looked !== null) {
      const gap = now - looked;
      if (slept(gap, date - wall, rules)) { last = now; lag = hold = 0; rested = true; if (stop) stop.from += gap; } // (the night does not count, what stood before it still does)
      else if (gap > rules.late) { lag = Math.max(lag, gap); hold = now + rules.late; }
    }
    looked = now; wall = date;
  }
  return {
    hear(m, now, date) {
      clocks(now, date);
      const was = said, stood = was?.awake && !rested ? m.stood : 0, by = lag * 2 > stood ? 'stall' : 'freeze'; said = m; last = now; lag = hold = 0; rested = false;
      if (stop && !stop.pictures) { stop.from = Math.min(stop.from, now - stood); end(now); } // (this thread may have begun in the middle of it)
      else if (stood && stood > limit(was)) { begin(by, was, was.ago, now - stood); end(now); } // over before anybody looked, or nobody could look
      if (!m.awake) end(now);
      else if (m.none !== undefined) { if (stop ? m.none > limit(m) : m.still > limit(m)) { if (!stop) begin('pictures', m, m.ago - m.none, now - m.none); grow(now); } else end(now); }
    },
    look(now, date) {
      clocks(now, date);
      if (!said?.awake || now < hold || now - last <= limit(said)) return;
      if (!stop) begin('freeze', said, said.ago, last);
      stop.pictures = false; grow(now);
    },
    get standing() { return stop?.kind ?? null; },
  };
}

/**
 * Nothing private leaves the page: what stands behind ? or # in an address (an invitation, a place), also in one without its site, mail addresses, the reader's own
 * folders, and the text a broken note is quoted with. Word by word, so that a long one costs no more than its length. Line and column of a file stay.
 */
export const clean = (s, n = 300) => String(s ?? '').slice(0, 4 * n).replace(/"[^\n]*"(?=(\.\.\.)? is not valid JSON)/g, '"..."').replace(/\S+/g, (w) => {
  if (/file:\/|[a-z]:\\|^[('"]*\/(home|Users)\//i.test(w)) return 'file';
  const i = w.search(/[?#]/); if (i > 0 && w.slice(0, i).includes('/')) w = w.slice(0, i) + (/(:\d{1,7}){1,2}\)?$/.exec(w)?.[0] ?? '');
  return w.replace(/[\w.+-]{1,64}@[\w-]{1,64}\.[\w.]{1,64}/g, '(mail)');
}).slice(0, n);
/** Where it happened: the lines of a stack without the site's own address (cleaned first: without it an address is hard to tell). */
export const trace = (stack, home = '') => clean(String(stack ?? '').slice(0, 7000).split('\n').slice(0, 12).map((l) => l.trim()).join('\n'), 2600).replaceAll(home || '\0', '').slice(0, 1800);

/** A fault in words, whatever was thrown: the same in every browser (one puts "Uncaught" before it, one leaves out the kind). Of an object that is no error only the names of its parts. */
export function wordsOf(e, message = '') {
  const plain = String(message).replace(/^Uncaught (\(in promise\) ?)?/, '');
  try {
    if (e === undefined || e === null) return plain || `nothing was said (${e})`;
    if (typeof e !== 'object' && typeof e !== 'function') return String(e) || 'an empty text';
    if (typeof e.message === 'string' && (e.message || e.name)) { const name = typeof e.name === 'string' ? e.name : ''; return !name || e.message.startsWith(`${name}:`) ? e.message : e.message ? `${name}: ${e.message}` : name; }
    return `an object with ${Object.keys(e).slice(0, 6).join(', ') || 'nothing in it'}`;
  } catch { return plain || 'something that cannot be read'; }
}
/** An extension of the browser did it, or a script of another site that says nothing: not ours. */
export const foreign = (file, stack, message, home) => /-extension:\/\/|webkit-masked-url:|user-?script/i.test(`${file}\n${stack}`) || (file ? !(file.startsWith(`${home}/`) || file.startsWith(`blob:${home}/`)) : !stack && /^Script error\.?$/i.test(message));

/** The browser and the system in two words each, not the whole line it gives (that would tell one player from another). */
export function named(agent = '') {
  const v = (re) => re.exec(agent)?.[1], b = [['Edge', /Edg\w*\/(\d+)/], ['Opera', /OPR\/(\d+)/], ['Samsung', /SamsungBrowser\/(\d+)/], ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/], ['Chrome', /(?:Chrome|CriOS)\/(\d+)/], ['Safari', /Version\/(\d+).*Safari/]].find(([, re]) => re.test(agent));
  const system = /iPhone|iPod/.test(agent) ? 'iPhone' : /iPad/.test(agent) ? 'iPad' : /Android/.test(agent) ? 'Android' : /Windows/.test(agent) ? 'Windows' : /CrOS/.test(agent) ? 'ChromeOS' : /Mac OS X|Macintosh/.test(agent) ? 'Mac' : /Linux|X11/.test(agent) ? 'Linux' : 'other';
  return { browser: b ? `${b[0]} ${v(b[1])}` : 'other', system };
}

/**
 * Notes of visits that never ended: { dead: the notes nobody holds any more, the oldest first, old: keys to take away }. held: names of the visits that are open now.
 * A page out of sight may be ended by the browser: that is no crash.
 */
export function unfinished(notes, held, now, keep = 7 * 86_400_000) {
  const dead = [], old = [];
  for (const [key, n] of notes) { if (held.has(key)) continue; old.push(key); if (n?.awake && n.visit && n.at <= now && now - n.at < keep) dead.push(n); }
  return { dead: dead.sort((a, b) => a.at - b.at), old };
}

/** A name by chance. Not every page has randomUUID (one that came without https has not). */
export function newId(crypto = globalThis.crypto) {
  try { return crypto.randomUUID(); } catch { return `${Math.random().toString(36).slice(2, 12)}-${Math.random().toString(36).slice(2, 12)}-0000`; }
}
/** The only place where something is sent, from the page (by: its window) and from the worker. Nobody waits for an answer, and it never throws. */
export function post(to, report, by = globalThis) { // (answers with the status, 0 when it did not get through)
  try { return by.fetch(to, { method: 'POST', body: JSON.stringify(report), keepalive: true, credentials: 'omit', referrerPolicy: 'origin' }).then((a) => a.status, () => 0); } catch { return Promise.resolve(0); }
}

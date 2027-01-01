// When is the game frozen? Pure: src/crash-watch-worker.js asks with the real clock, tools/test_crash_watch.mjs with its own.
//
// The game's thread says once a second that it lives (hear()); this looks twice a second (look()), from a thread of its own.
//   freeze     the game's thread says nothing any more: a long piece of work, or a call that waits for the graphics driver
//   pictures   the thread lives, but the browser draws no pictures, though the page is in sight and has the keyboard
//   stall      this thread stood as well: the whole browser, or the computer. One that slept is told by the other clock
export const RULES = {
  look: 500, stop: 3000, loading: 6000,    // ms: between two looks; without a sign until it counts, and while the world is being loaded
  again: [10_000, 30_000, 120_000],        // ms: it still stands, said once more
  stood: 4000, slept: 90_000,              // ms this thread itself may be late; more than the second was the lid
  most: 12,                                // reports of one visit
};

/** send(report): { id, kind, ms, over, ...what the game last said }. newId(): a name by chance. */
export function createJudge({ send, newId, rules = RULES }) {
  let said = null, last = 0, looked = null, wall = 0, now_ = null, sent = 0; // the last sign and when; the last look by both clocks; the stop under way
  const tell = (ms, over) => { if (!over && !now_.told && sent++ >= rules.most) { now_.mute = true; } now_.told = true; if (!now_.mute) send({ ...said, id: now_.id, kind: now_.kind, what: now_.what, ms: Math.round(ms), over }); };
  const end = (now) => { if (now_) tell(now - now_.from, true); now_ = null; };
  const limit = () => (said.playing ? rules.stop : rules.loading);
  function going(kind, from, now) {
    if (now_ && now_.kind !== kind) end(now);
    const ms = now - from;
    if (!now_) { now_ = { id: newId(), kind, from, step: 0, told: false, mute: false, what: said.last ? `after: ${said.last}` : said.playing ? 'while playing' : 'while loading' }; tell(ms, false); } else if (ms > rules.again[now_.step]) { now_.step++; tell(ms, false); }
  }
  return {
    /** m: { awake: in sight, still: ms without a picture though there should be some, playing, last: the last thing that happened, ... } */
    hear(m, now) {
      said = m; last = now;
      if (!m.awake) { now_ = null; return; }
      if (m.still > limit()) going('pictures', now - m.still, now); else end(now);
    },
    look(now, date) {
      const gap = looked === null ? 0 : now - looked, days = looked === null ? 0 : date - wall; looked = now; wall = date;
      if (!said?.awake) return;
      if (gap > rules.stood || days > rules.stood) { // nobody was awake to see it
        const asleep = days - gap > rules.stood || gap > rules.slept;
        if (!asleep && !now_ && sent++ < rules.most) send({ ...said, id: newId(), kind: 'stall', what: said.last ? `after: ${said.last}` : 'the whole browser stood', ms: Math.round(gap), over: true });
        if (asleep) now_ = null;
        last = Math.max(last, now - 1000); return;
      }
      if (now_?.kind === 'pictures' && now - last < limit()) return; // (the next sign says more)
      if (now - last > limit()) going('freeze', now_?.kind === 'freeze' ? now_.from : last, now);
    },
    get standing() { return now_?.kind ?? null; },
  };
}

/** Nothing private leaves the page: what stands behind ? or # in an address (an invitation, a place), and the reader's own folders. */
export const clean = (s, n = 300) => String(s ?? '').replace(/(https?:\/\/[^\s?#)'"]*)[?#][^\s)'":]*/g, '$1').replace(/\bfile:\/\/\S+/g, 'file').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '(mail)').slice(0, n);
/** Where it happened: the lines of a stack without the site's own address. */
export const trace = (stack, home = '') => clean(String(stack ?? '').split('\n').slice(0, 12).map((l) => l.trim()).join('\n').replaceAll(home || '\0', ''), 1800);

/** The browser and the system in two words each, not the whole line it gives (that would tell one player from another). */
export function named(agent = '') {
  const v = (re) => re.exec(agent)?.[1], b = [['Edge', /Edg\w*\/(\d+)/], ['Opera', /OPR\/(\d+)/], ['Samsung', /SamsungBrowser\/(\d+)/], ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/], ['Chrome', /(?:Chrome|CriOS)\/(\d+)/], ['Safari', /Version\/(\d+).*Safari/]].find(([, re]) => re.test(agent));
  const system = /iPhone|iPod/.test(agent) ? 'iPhone' : /iPad/.test(agent) ? 'iPad' : /Android/.test(agent) ? 'Android' : /Windows/.test(agent) ? 'Windows' : /CrOS/.test(agent) ? 'ChromeOS' : /Mac OS X|Macintosh/.test(agent) ? 'Mac' : /Linux|X11/.test(agent) ? 'Linux' : 'other';
  return { browser: b ? `${b[0]} ${v(b[1])}` : 'other', system };
}

/** Notes of visits that never ended: { dead: the notes nobody holds any more, old: keys to take away }. held: names of the visits that are open now. A page out of sight may be ended by the browser: that is no crash. */
export function unfinished(notes, held, now, keep = 7 * 86_400_000) {
  const dead = [], old = [];
  for (const [key, n] of notes) { if (held.has(key)) continue; old.push(key); if (n?.awake && n.at <= now && now - n.at < keep) dead.push(n); }
  return { dead, old };
}

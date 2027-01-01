// Notices when the game breaks, freezes or is ended, and says so to our own server (docs/crash-reports.md, server/reports/), by itself.
//
//   const crash = createCrashWatch({ on })   first of all in src/main.js. on: false where nobody plays (?view, ?bench ...)
//   crash.know({ gpu, chip, ... })           what stays as it is
//   crash.ask(fn)                            fn(): where he is and what he does now; asked once a second, may throw
//   crash.step('the graphics are ready')     something happened: the last 20 go along. Say it before the work it names: if that freezes, it is known by it
//   crash.stage('streets')                   so far is the loading
//
//   error      a fault nobody caught                          sent at once, the same one once a visit (and once more when it came a hundred times)
//   graphics   the browser took the graphics away             sent at once
//   freeze, pictures, stall                                   src/crash-rules.js, sent by the worker while it still stands. Where there is no worker
//              the page says it itself, afterwards
//   crash      the page before this one never ended: a note in localStorage was left open, and no page holds its lock.
//              Who kills a page that hangs looks the same, and so does a computer that is switched off
//   start      it never began (play.html, before any script is there)
//
// Nothing of it says who plays: no name, no number that lasts longer than the visit, nothing typed, no address behind its question mark.
// Settings, "Reports" switches it off: then nothing is sent and nothing noted, in every page that is open.
// Nothing in here may harm the game: whatever throws is caught here, and where a browser lacks something that part is left out.
import { clean, createJudge, foreign, named, newId, post, RULES, slept, trace, unfinished, whatOf, wordsOf } from './crash-rules.js';

const KEY = 'busimulator.reports', NOTE = 'busimulator.visit.', BEAT = 1000, NOTED = 5000, SURE = 2000; // ms: between two signs, between two notes when nothing happens, until a note left behind is believed
const STEPS = 20, ERRORS = 6, LOST = 3, MOST = 30, OFTEN = 100, QUICK = 50, IDLE = 60_000;               // most of each in a visit; steps told at once between two beats; ms after which nobody seems to play
const WATCHED = { mode: '', place: '', quality: 'quality ', night: '' }; // a change of these is a step by itself
const NONE = { async tell() { return 0; }, step() {}, ask() {}, know() {}, stage() {}, graphics() {}, on: false, visit: '' };
/** Where reports go: from the real site only. A copy on a computer sends when it is asked to (?reports=1), to its own server. */
export const reportsTo = (at) => (at.hostname === 'campus.proto.boston' || (/^(localhost|127\.0\.0\.1)$/.test(at.hostname) && new URLSearchParams(at.search).get('reports') === '1') ? new URL('/report', at.origin).href : null);
const safe = (f) => (...a) => { try { return f(...a); } catch { return undefined; } };
/** Only what can be sent: one object or function among it would stop every message to the worker. */
const plain = (o) => { const r = {}; for (const k in o) { const v = o[k], t = typeof v; if (t === 'string') r[k] = v.slice(0, 160); else if (t === 'number' || t === 'boolean') r[k] = v; } return r; };

export const createCrashWatch = (o) => { try { return create(o); } catch { return NONE; } };

function create({ on = true, win = window, doc = document, make = () => new Worker(new URL('./crash-watch-worker.js', import.meta.url), { type: 'module' }) } = {}) {
  const to = on ? reportsTo(win.location) : null, nav = win.navigator ?? {}, now = () => win.performance.now(), date = () => win.Date.now();
  let store = null; try { store = win.localStorage; } catch { /* blocked */ }
  const chosen = () => { try { return store?.getItem(KEY) !== '0'; } catch { return true; } };
  let wanted = chosen();
  const visit = newId(win.crypto), key = NOTE + visit, began = now();
  const fixed = { visit, version: doc.querySelector('meta[name="build"]')?.content || 'dev', ...named(nav.userAgent), cores: nav.hardwareConcurrency, memory: nav.deviceMemory, bot: nav.webdriver === true };
  const steps = [], seen = new Map(), was = {};
  let ask = null, is = {}, stage = '', last = '', lastAt = -Infinity, playing = false, sent = 0, lost = 0;
  let worker = null, judge = null, clock = 0;

  // ---- what is known now
  const visible = () => doc.visibilityState !== 'hidden', focused = safe(() => doc.hasFocus() === true);
  function add(text) { last = clean(text, 80); lastAt = now(); steps.push([Math.round((lastAt - began) / 100) / 10, last]); if (steps.length > STEPS) steps.shift(); }
  let asking = false;
  function look() { // asks the game
    if (asking) return; // (its answer said crash.step())
    asking = true; try { is = plain(ask?.()); } catch { /* it is not all there yet: what was known stays */ } asking = false;
    for (const k in WATCHED) if (is[k] !== undefined && is[k] !== was[k]) { if (k in was && is[k]) add(WATCHED[k] + is[k]); was[k] = is[k]; }
    if (is.playing && !playing) { playing = true; woke = now(); } // (now less is allowed: what the loading took does not count)
  }
  const round = (v) => Math.round(v / 100) * 100; // (to the pixel a window may be the only one of its kind)
  const say = () => ({
    ...is, ...fixed, playing, stage, percent: playing ? undefined : doc.getElementById('loading-percent')?.textContent?.slice(0, 6), steps: steps.slice(), last,
    screen: `${round(win.innerWidth)}x${round(win.innerHeight)} @${Math.round(win.devicePixelRatio * 10) / 10}`,
  });
  function send(r) { if (to && wanted && sent++ < MOST) post(to, { id: newId(win.crypto), ...r }, win); }

  // ---- faults
  let same = seen, sameText = ''; // (nothing thrown is that)
  const stackOf = (e) => { try { return String(e?.stack ?? ''); } catch { return ''; } };
  function fault(e, message, stack) { // (may come in every picture: then it costs a comparison)
    if (!wanted) return;
    const raw = message || e, text = raw === same ? sameText : clean(wordsOf(e, message)), alike = text.replace(/\d+/g, '#'); same = raw; sameText = text;
    let f = seen.get(alike);
    if (!f) {
      if (seen.size >= ERRORS) return;
      seen.set(alike, f = { n: 0, report: null }); safe(look)();
      f.report = { ...say(), id: newId(win.crypto), kind: 'error', what: text, stack: trace(stack, win.location.origin) }; send(f.report); add(`error: ${text}`);
    }
    if (++f.n === OFTEN) send({ ...f.report, times: f.n });
  }
  const onError = safe((e) => { const stack = stackOf(e.error); if ((e.message || e.error) && !foreign(e.filename, stack, e.message, win.location.origin)) fault(e.error, e.message, stack || (e.filename ? `${e.filename}:${e.lineno}:${e.colno}` : '')); });
  const onReject = safe((e) => { const stack = stackOf(e.reason); if (!foreign('', stack, '', '')) fault(e.reason, '', stack); });

  // ---- the note of a visit that is open. Only with a lock: without one nobody could tell a page that is open from one that died
  let held = false, free = null, noted = -Infinity, told = 0;
  const hold = safe(() => {
    if (store) nav.locks?.request(key, () => { if (!clock) return undefined; held = true; note(); return new Promise((ok) => { free = ok; }); })?.catch?.(() => {});
  });
  function note() {
    if (!held || !clock || !wanted) return;
    try { store.setItem(key, JSON.stringify({ ...say(), awake: visible(), ago: now() - lastAt, at: date() })); } catch { /* full, or blocked */ }
    noted = now(); told = lastAt;
  }
  function erase() { held = false; try { store?.removeItem(key); } catch { /* blocked */ } free?.(); free = null; } // (first the note, then the lock)
  const notes = () => { const r = []; for (let i = 0; i < store.length; i++) { const k = store.key(i); if (k?.startsWith(NOTE)) r.push([k, store.getItem(k)]); } return r; };
  const wipe = safe(() => { for (const [k] of notes()) store.removeItem(k); });
  const before = safe(() => { // what visits before this one left open
    if (!store || !nav.locks) return;
    const first = new Map(notes()); if (!first.size) return;
    win.setTimeout(() => later(first).catch(() => {}), SURE); // (two pages that begin, or a reload: for a moment there is a note and no lock)
  });
  async function later(first) {
    const q = await nav.locks.query(), open = new Set((q.held ?? []).map((l) => l.name)).add(key); // (a page writes its note when it has the lock, not before)
    if (!wanted) return;
    const left = notes().filter(([k, v]) => first.get(k) === v).map(([k, v]) => { let n = null; try { n = JSON.parse(v); } catch { /* broken */ } return [k, n]; });
    const { dead, old } = unfinished(left, open, date());
    for (const k of old) store.removeItem(k);
    for (const { awake, ago, at, ...n } of dead.slice(-3)) send({ ...n, id: `c-${n.visit}`.slice(0, 40), kind: 'crash', what: whatOf(n, ago ?? Infinity), lastMs: date() - at }); // (two pages that find the same note send the same report)
  }

  // ---- the sign of life
  let beaten = 0, wall = 0, ticked = 0, quick = 0;                    // the last sign by both clocks; the last beat; steps told since
  let turns = 0, turned = 0, picture = 0, woke = 0, unsure = 0;       // pictures so far, and at the last beat; since when none came; since when they could; since when they should
  let hand = false, touched = 0, drawing = false, asked = false;
  function sign(beat) {
    const t = now(), d = date(), gap = t - beaten, m = { awake: visible(), stood: slept(gap, d - wall) ? 0 : gap, ago: t - lastAt, say: say() }; beaten = t; wall = d;
    if (beat) { m.none = t - Math.max(picture, woke); m.still = t - Math.max(picture, woke, unsure); }
    if (worker) try { worker.postMessage({ to, sign: m }); return; } catch { dismiss(); }
    judge ??= createJudge({ send: (r) => send(r), newId: () => newId(win.crypto), rules: { ...RULES, late: Infinity } }); // (here the one who looks is the one who stood)
    judge.hear(m, t, d);
  }
  const beat = safe(() => {
    const t = now();
    if (t - ticked > 2 * BEAT) woke = t; // (this thread stood, or slept: no picture could come meanwhile)
    ticked = t; quick = 0;
    if (hand) { hand = false; touched = t; }
    if (turns !== turned) { turned = turns; picture = t; }
    if (!focused() || picture - touched > IDLE) unsure = t; // (a window behind others, or a screen that went dark because nobody is there, gets no pictures either)
    look(); sign(true);
    if (lastAt > told || t - noted > NOTED) note();
  });
  function happened(text) { // at once: what comes next may be what freezes it
    add(text); if (!clock || asking || ++quick > QUICK) return;
    sign(false); if (now() - noted > BEAT) note();
  }
  // A picture costs one number: no clock, nothing new in memory
  const draw = () => { asked = false; turns++; if (drawing) next(); };
  const next = () => { if (!asked) { asked = true; win.requestAnimationFrame(draw); } };
  const touch = () => { hand = true; };

  function dismiss() { const w = worker; worker = null; try { w?.terminate(); } catch { /* gone already */ } }
  function hire() { try { const w = worker = make(); w.onerror = (e) => { e?.preventDefault?.(); if (worker === w) dismiss(); }; } catch { worker = null; } }
  function start() {
    if (!to || !wanted || clock) return;
    beaten = ticked = picture = woke = unsure = touched = now(); wall = date(); judge = null; hire();
    drawing = true; safe(next)();
    clock = win.setInterval(beat, BEAT); hold(); beat();
  }
  function stop() { win.clearInterval(clock); clock = 0; drawing = false; dismiss(); erase(); }
  if (to) {
    win.addEventListener('error', onError); win.addEventListener('unhandledrejection', onReject);
    for (const k of ['pointermove', 'pointerdown', 'keydown']) win.addEventListener(k, touch, { passive: true, capture: true }); // (that something was touched, not what)
    win.addEventListener('pagehide', safe(stop)); win.addEventListener('pageshow', safe((e) => { if (e.persisted) turn(chosen()); })); // (kept by the browser and shown again: a new lock, a new note)
    win.addEventListener('storage', safe((e) => { if (e.key === KEY || e.key === null) turn(chosen()); })); // the switch in another page
    doc.addEventListener('visibilitychange', safe(() => { if (!clock) return; woke = now(); add(visible() ? 'the page is in sight' : 'the page is out of sight'); beat(); }));
    if (wanted) before(); else wipe();
    safe(start)();
  }

  // ---- the switch in the settings
  const button = doc.getElementById('menu-reports')?.querySelector('button');
  const show = safe(() => { button.setAttribute('aria-checked', String(wanted)); button.querySelector('[data-state]').textContent = wanted ? 'on' : 'off'; });
  function turn(yes) { wanted = yes; show(); if (yes) start(); else { stop(); wipe(); } }
  if (button) button.onclick = safe(() => { try { store?.setItem(KEY, wanted ? '0' : '1'); } catch { /* for this visit only */ } turn(!wanted); });
  show();

  return win.__crash = {
    step: safe(happened), ask(fn) { ask = fn; }, know: safe((o) => { Object.assign(fixed, plain(o)); }), stage: safe((name) => { stage = clean(name, 40); happened(`loaded ${stage}`); }),
    /** The browser took the graphics away. From a page out of sight phones do that as a matter of course. */
    graphics: safe(() => { if (lost++ < LOST) { look(); send({ ...say(), kind: 'graphics', what: visible() ? whatOf(say(), now() - lastAt) : 'out of sight' }); } happened('graphics lost'); }),
    /** Something else for the same server (src/count-me.js, src/bug-form.js): whole: with all that is known now. Answers with the status, 0 when it did not get through. */
    tell(r, whole = false) {
      const at = reportsTo(win.location); if (!at) return Promise.resolve(0);
      if (whole) safe(look)(); const { version, browser, system, chip, bot } = fixed;
      return post(at, { ...(whole ? { ...say(), last: undefined } : { version, browser, system, chip, bot }), ...r }, win);
    },
    get on() { return wanted && !!to; }, get visit() { return visit; },
  };
}

// Notices when the game breaks, freezes or is ended, and says so to our own server (docs/crash-reports.md, server/reports/), by itself.
//
//   const crash = createCrashWatch({ on })   first of all in src/main.js. on: false where nobody plays (?view, ?bench ...)
//   crash.know({ gpu, chip, ... })           what stays as it is
//   crash.ask(fn)                            fn(): where he is and what he does now; asked once a second, may throw
//   crash.step('dusk')                       something happened: the last 20 go along
//
//   error      a fault nobody caught                          sent at once, the same one once a visit
//   graphics   the browser took the graphics away             sent at once
//   freeze, pictures, stall                                   src/crash-rules.js, sent by the worker while it still stands
//   crash      the page before this one never ended: a note in localStorage was left open, and no page holds its lock.
//              Who kills a page that hangs looks the same
//   start      it never began (play.html, before any script is there)
//
// Nothing of it says who plays: no name, no number that lasts longer than the visit, nothing typed, no address behind its question mark.
// Settings, "Crash reports" switches it off; then nothing is sent and nothing noted.
import { clean, named, trace, unfinished } from './crash-rules.js';

const KEY = 'busimulator.reports', NOTE = 'busimulator.visit.', BEAT = 1000, NOTED = 2000, STEPS = 20, ERRORS = 6; // ms between two signs, and two notes
const WATCHED = { mode: '', place: 'at ', quality: 'quality ', night: '' }; // a change of these is a step by itself
/** Where reports go: from the real site only. A copy on a computer sends when it is asked to (?reports=1), to its own server. */
export const reportsTo = (at) => (at.hostname === 'campus.proto.boston' || (/^(localhost|127\.0\.0\.1)$/.test(at.hostname) && new URLSearchParams(at.search).get('reports') === '1') ? new URL('/report', at.origin).href : null);

export function createCrashWatch({ on = true, win = window, doc = document, make = () => new Worker(new URL('./crash-watch-worker.js', import.meta.url), { type: 'module' }) } = {}) {
  const to = on ? reportsTo(win.location) : null, nav = win.navigator ?? {};
  let store = null; try { store = win.localStorage; } catch { /* blocked */ }
  let wanted = true; try { wanted = store?.getItem(KEY) !== '0'; } catch { /* the same */ }
  const visit = win.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`, key = NOTE + visit, began = win.performance.now();
  const fixed = { visit, version: doc.querySelector('meta[name="build"]')?.content ?? 'dev', ...named(nav.userAgent), cores: nav.hardwareConcurrency, memory: nav.deviceMemory, bot: nav.webdriver === true };
  const steps = [], seen = new Map(), was = {};
  let ask = null, stage = '', last = '', worker = null, clock = 0, picture = win.performance.now(), noted = 0, drawing = false, playing = false;
  const now = () => win.performance.now(), visible = () => doc.visibilityState !== 'hidden';

  function step(text) { last = clean(text, 80); steps.push([Math.round((now() - began) / 100) / 10, last]); if (steps.length > STEPS) steps.shift(); }
  function look() {
    let is = null; try { is = ask?.(); } catch { /* it is not all there yet */ }
    if (is) for (const k in WATCHED) { if (is[k] !== undefined && is[k] !== was[k]) { if (k in was && is[k]) step(WATCHED[k] + is[k]); was[k] = is[k]; } }
    if (is?.playing) playing = true;
    return {
      ...fixed, ...is, playing, stage, percent: playing ? undefined : doc.getElementById('loading-percent')?.textContent, screen: `${win.innerWidth}x${win.innerHeight} @${win.devicePixelRatio}`,
      steps: steps.slice(), last, awake: visible(), still: visible() && doc.hasFocus?.() ? now() - Math.max(picture, woke) : 0,
    };
  }
  function send(r) {
    if (!to || !wanted) return;
    try { win.fetch(to, { method: 'POST', body: JSON.stringify({ ...r, id: win.crypto?.randomUUID?.() ?? `${visit.slice(0, 8)}-${Math.random().toString(36).slice(2, 12)}` }), keepalive: true, credentials: 'omit', referrerPolicy: 'origin' }).catch(() => {}); } catch { /* not even that */ }
  }

  // ---- faults
  function fault(what, stack, kind = 'error') {
    const text = clean(what) || 'unknown', n = (seen.get(text) ?? 0) + 1; seen.set(text, n);
    if (n > 1 || seen.size > ERRORS) return; // (one in every picture is still one)
    send({ ...look(), kind, what: text, stack: trace(stack, win.location.origin) }); step(`${kind}: ${text}`);
  }
  const home = (file) => !file || file.startsWith(win.location.origin); // (what an extension of the browser does is not ours)
  const onError = (e) => { if (e.message && home(e.filename)) fault(e.message, e.error?.stack ?? `${e.filename}:${e.lineno}:${e.colno}`); };
  const onReject = (e) => { const r = e.reason; if (!/-extension:\/\//.test(r?.stack ?? '')) fault(r?.message ?? r, r?.stack); };

  // ---- the note of a visit that is open
  function note(open = true) {
    try { if (open && wanted) store.setItem(key, JSON.stringify({ ...look(), at: Date.now() })); else store.removeItem(key); } catch { /* full, or blocked */ }
    noted = now();
  }
  async function before() { // what visits before this one left open
    if (!store || !nav.locks) return;
    const notes = []; for (let i = 0; i < store.length; i++) { const k = store.key(i); if (k.startsWith(NOTE)) { let n = null; try { n = JSON.parse(store.getItem(k)); } catch { /* broken */ } notes.push([k, n]); } }
    if (!notes.length) return;
    const held = new Set((await nav.locks.query()).held.map((l) => l.name)); held.add(key);
    const { dead, old } = unfinished(notes, held, Date.now());
    for (const k of old) store.removeItem(k);
    for (const n of dead.slice(-3)) send({ ...n, kind: 'crash', what: n.last ? `after: ${n.last}` : n.playing ? 'while playing' : 'while loading', lastMs: Date.now() - n.at });
  }

  // ---- the sign of life
  let woke = now(), beaten = now();
  function beat() {
    if (now() - beaten > 2 * BEAT) woke = now(); // (this thread stood, or slept: no picture could come meanwhile, and the worker has told the one or the other)
    beaten = now();
    if (now() - noted > NOTED) note();
    try { worker?.postMessage({ to, now: look() }); } catch { worker = null; }
  }
  const draw = () => { picture = now(); if (drawing) win.requestAnimationFrame(draw); };
  const turned = () => { woke = now(); step(visible() ? 'the page is in sight' : 'the page is out of sight'); note(); beat(); };
  const leave = () => { note(false); stop(); }, back = (e) => { if (e.persisted) start(); };
  function stop() { clearInterval(clock); clock = 0; drawing = false; worker?.terminate(); worker = null; }
  function start() {
    if (!to || !wanted || clock) return;
    try { worker = make(); worker.onerror = (e) => { e.preventDefault?.(); worker = null; }; } catch { worker = null; } // (without it a freeze is only seen when he comes back)
    woke = picture = now(); drawing = true; win.requestAnimationFrame(draw);
    note(); clock = win.setInterval(beat, BEAT); beat();
  }
  if (to) {
    win.addEventListener('error', onError); win.addEventListener('unhandledrejection', onReject);
    win.addEventListener('pagehide', leave); win.addEventListener('pageshow', back); doc.addEventListener('visibilitychange', () => { if (clock) turned(); });
    nav.locks?.request(key, () => new Promise(() => {})).catch(() => {}); // held as long as this page lives
    if (wanted) before().catch(() => {});
    start();
  }

  // ---- the switch in the settings
  const box = doc.getElementById('menu-reports'), button = box?.querySelector('button');
  const show = () => { if (!button) return; button.setAttribute('aria-checked', String(wanted)); button.querySelector('[data-state]').textContent = wanted ? 'on' : 'off'; };
  if (button) button.onclick = () => { wanted = !wanted; try { store?.setItem(KEY, wanted ? '1' : '0'); } catch { /* for this visit only */ } show(); if (wanted) start(); else { stop(); note(false); } };
  show();

  return win.__crash = {
    step, ask(fn) { ask = fn; }, know(o) { Object.assign(fixed, o); }, stage(name) { stage = name; step(`loaded ${name}`); },
    /** The browser took the graphics away. */
    graphics() { send({ ...look(), kind: 'graphics', what: last ? `after: ${last}` : 'graphics lost' }); step('graphics lost'); },
    get on() { return wanted && !!to; }, get visit() { return visit; },
  };
}

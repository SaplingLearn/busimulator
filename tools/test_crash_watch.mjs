// When the game says that it broke, froze or was ended, and when it must not (src/crash-rules.js, src/crash-watch.js, src/crash-watch-worker.js): node tools/test_crash_watch.mjs
//
// A browser of our own with a clock of our own: pages with a thread each, their workers (the real file), storage, locks, sleep. No waiting: it takes a second.
import { readFileSync } from 'node:fs';
import { performance as real } from 'node:perf_hooks';
import { clean, createJudge, foreign, named, newId, post, RULES, trace, unfinished, whatOf, wordsOf } from '../src/crash-rules.js';
import { createCrashWatch, reportsTo } from '../src/crash-watch.js';
import { taken } from '../server/reports/worker.js';

let bad = 0; const check = (ok, what, more) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || more === undefined ? '' : `\n       ${JSON.stringify(more)}`}`); };
const began = real.now(), HOME = 'https://campus.proto.boston', NOTE = 'busimulator.visit.', KEY = 'busimulator.reports';
const WORKER = readFileSync(new URL('../src/crash-watch-worker.js', import.meta.url), 'utf8').replace(/^import .*$/m, '');

/** how: { sleepCounts: performance.now() goes on in sleep (Windows), lacks: what this browser has not got, workerAfter: ms until a worker's script is there, mend(win): breaks more } */
function browser(how = {}) {
  const B = { t: 0, nap: 0, tasks: [], sent: [], box: new Map(), held: new Map(), waiting: [], pages: [], n: 0 }, lacks = new Set(how.lacks ?? []);
  const perf = () => 1000 + B.t - (how.sleepCounts ? 0 : B.nap), date = () => 1.8e12 + B.t, quick = async () => { for (let i = 0; i < 6; i++) await null; };
  const task = (thread, ms, fn) => { const k = { at: B.t + ms, thread, fn, n: B.n++ }; B.tasks.push(k); return k; };
  const every = (thread, ms, fn) => { const o = { off: false }, go = () => { if (o.off) return; o.k = task(thread, Math.max(ms, thread.slow ?? 0), go); fn(); }; o.k = task(thread, ms, go); return o; };
  const system = { free: 0 };
  B.run = async (ms) => { // until so much time has gone by
    const until = B.t + ms;
    for (;;) {
      let k = null, when = Infinity; for (const c of B.tasks) { if (c.thread.dead) continue; const at = Math.max(c.at, c.thread.free); if (at < when || (at === when && c.n < k.n)) { k = c; when = at; } }
      if (!k || when > until) break;
      B.tasks.splice(B.tasks.indexOf(k), 1); B.t = Math.max(B.t, when); k.fn(); await quick();
    }
    B.t = until; B.tasks = B.tasks.filter((c) => !c.thread.dead);
  };
  B.sleep = async (ms) => { for (const p of B.pages) for (const th of [p.main, p.side]) if (th) th.free = Math.max(th.free, B.t) + ms; B.nap += ms; B.t += ms; await B.run(0); };
  const grant = (name) => { if (B.held.has(name)) return; const i = B.waiting.findIndex((w) => w.name === name); if (i < 0) return; const w = B.waiting.splice(i, 1)[0]; if (w.page.main.dead) { grant(name); return; } B.held.set(name, w.page); Promise.resolve(w.fn()).then(() => { if (B.held.get(name) === w.page) { B.held.delete(name); grant(name); } }); };
  B.open = ({ reports, hidden = false, focus = true, pictures = true, percent = '40%', parts = {} } = {}) => {
    const P = { main: { free: B.t }, side: null, focus, pictures, shown: !hidden, on: {}, docOn: {}, state: { playing: true, mode: 'on foot', place: 'outdoors', quality: 'high', fps: 60, x: 1, z: 2, hour: 12, night: 'day', drawn: '1x1' } }; B.pages.push(P);
    if (reports !== undefined) B.box.set(KEY, reports);
    const listen = (o) => (k, f) => { (o[k] ??= []).push(f); }, label = { textContent: '' };
    P.button = { setAttribute(k, v) { P.checked = v; }, querySelector: () => (lacks.has('label') ? null : label) }; P.label = label;
    const no = () => { throw new DOMException('no', 'SecurityError'); };
    const storage = { getItem: (k) => B.box.get(k) ?? null, setItem(k, v) { P.writes = (P.writes ?? 0) + 1; B.box.set(k, String(v)); tell(k); }, removeItem(k) { if (B.box.delete(k)) tell(k); }, key: (i) => [...B.box.keys()][i] ?? null, get length() { return B.box.size; } };
    const tell = (key) => { for (const q of B.pages) if (q !== P && !q.main.dead) task(q.main, 1, () => q.fire('storage', { key })); };
    const fetch = (url, init) => { B.sent.push({ ...JSON.parse(init.body), t: B.t, url }); return Promise.resolve(); };
    const win = P.win = {
      location: new URL(how.at ?? `${HOME}/play?from=kenmore&invite=SECRET#SECRET`), innerWidth: 1283, innerHeight: 717, devicePixelRatio: 1.100000023841858, Date: { now: date }, performance: { now: perf },
      navigator: { userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', hardwareConcurrency: 8, deviceMemory: 8, webdriver: false,
        locks: lacks.has('locks') ? undefined : { request(name, fn) { if (lacks.has('lock')) return Promise.reject(new Error('no')); return new Promise(() => { task(system, how.lockAfter ?? 1, () => { B.waiting.push({ name, page: P, fn }); grant(name); }); }); }, query() { const q = { held: [...B.held.keys()].map((name) => ({ name })), pending: B.waiting.map(({ name }) => ({ name })) }; return new Promise((ok) => { task(system, how.queryAfter ?? 1, () => ok(q)); }); } } },
      crypto: lacks.has('uuid') ? {} : globalThis.crypto, fetch: lacks.has('fetch') ? undefined : fetch, addEventListener: listen(P.on),
      setInterval: (f, ms) => every(P.main, ms, f), clearInterval: (o) => { if (o) o.off = true; }, setTimeout: (f, ms) => task(P.main, ms, f),
      requestAnimationFrame(f) { P.asked = (P.asked ?? 0) + 1; const go = () => { if (P.pictures && P.shown) { P.drawn = (P.drawn ?? 0) + 1; f(perf()); } else task(P.main, 100, go); }; task(P.main, 100, go); },
    };
    Object.defineProperty(win, 'localStorage', { get: lacks.has('storage') ? no : () => (lacks.has('store') ? { getItem: no, setItem: no, removeItem: no, key: no, length: 1 } : storage) });
    const doc = P.doc = { get visibilityState() { return P.shown ? 'visible' : 'hidden'; }, querySelector: () => ({ content: 'abc1234' }), addEventListener: listen(P.docOn), getElementById: (id) => (id === 'menu-reports' ? { querySelector: () => P.button } : id === 'loading-percent' ? { textContent: percent } : null), ...(lacks.has('focus') ? {} : { hasFocus: () => P.focus }), ...parts };
    how.mend?.(win, doc);
    const make = () => {
      if (lacks.has('Worker')) throw new Error('no workers here');
      const side = P.side = { free: B.t + (how.workerAfter ?? 20), slow: 0 }, w = { terminate() { side.dead = true; }, postMessage(m) { const data = structuredClone(m); P.posts = (P.posts ?? 0) + 1; task(side, 0, () => hear?.({ data })); } };
      if (lacks.has('script')) { side.dead = true; task(P.main, 50, () => w.onerror({ preventDefault() {} })); return w; }
      const hear = new Function('createJudge', 'newId', 'post', 'RULES', 'performance', 'Date', 'setInterval', 'onmessage', `${WORKER}\nreturn onmessage;`)(createJudge, newId, (to, r) => post(to, r, { fetch }), RULES, { now: perf }, { now: date }, (f, ms) => every(side, ms, f));
      return w;
    };
    P.fire = (k, e = {}) => { for (const f of P.on[k] ?? []) f(e); };
    P.busy = (ms) => { P.main.free = Math.max(P.main.free, B.t) + ms; }; P.both = (ms) => { P.busy(ms); P.side.free = Math.max(P.side.free, B.t) + ms; };
    P.show = (yes) => { task(P.main, 0, () => { P.shown = yes; for (const f of P.docOn.visibilitychange ?? []) f({}); }); return B.run(0); };
    P.leave = (persisted = false) => { P.fire('pagehide', { persisted }); if (!persisted) P.die(); };
    P.die = () => { P.main.dead = true; if (P.side) P.side.dead = true; for (const [k, q] of [...B.held]) if (q === P) { B.held.delete(k); grant(k); } B.waiting = B.waiting.filter((w) => w.page !== P); };
    P.error = (e, filename = `${HOME}/assets/play-abcdefgh.js`, message = e instanceof Error ? `Uncaught ${e}` : `Uncaught ${e}`) => P.fire('error', { error: e, message, filename, lineno: 3, colno: 14 });
    P.crash = createCrashWatch({ win, doc, make }); P.crash.ask(() => P.state); P.crash.know({ gpu: 'a chip', chip: 'nvidia' });
    return P;
  };
  B.notes = () => [...B.box.keys()].filter((k) => k.startsWith(NOTE));
  B.kinds = () => B.sent.map((r) => `${r.kind}${r.over === undefined ? '' : r.over ? '.' : '…'}`).join(' ');
  return B;
}
const one = (list) => new Set(list.map((r) => r.id)).size === 1;
/** A quiet page for so long, then what(B, P), then so long again: what was sent. */
async function with_(how, what, { before = 20_000, after = 20_000, ...page } = {}) { const B = browser(how), P = B.open(page); await B.run(before); await what(B, P); await B.run(after); return Object.assign(B, { P }); }

// ---- freezes, told once
{ const B = await with_({}, () => {}, { after: 600_000 }); check(!B.sent.length && B.notes().length === 1, 'ten quiet minutes: nothing is said, one note is open', B.kinds()); }
{ const B = await with_({}, (b, p) => p.busy(2000)); check(!B.sent.length, 'two seconds are no freeze', B.kinds()); }
{ const B = await with_({}, async (b, p) => { p.crash.step('the lights go on'); p.busy(5000); }), [a, b] = B.sent; check(B.kinds() === 'freeze… freeze.' && one(B.sent) && a.what === 'after: the lights go on' && a.t < 20_000 + 4200 && Math.abs(b.ms - 5000) < 1100, 'five seconds: told while it stands, and when it is over, as one, with the step before it', B.sent); }
{ const B = await with_({}, (b, p) => p.busy(200_000), { after: 210_000 }); check(B.kinds() === 'freeze… freeze… freeze… freeze… freeze.' && one(B.sent) && B.sent[3].ms > 120_000 && Math.abs(B.sent[4].ms - 200_000) < 1100, 'three minutes: again at 10, 30 and 120 s and at the end, all one', B.kinds()); }
{ const B = await with_({}, async (b, p) => { p.busy(5000); await b.run(5100); p.busy(4000); await b.run(4100); p.busy(8000); }); check(one(B.sent) && B.sent.at(-1).over && B.sent.at(-1).ms > 17_000, 'three freezes with a breath between them are one', B.sent.map((r) => [r.id.slice(0, 4), r.ms, r.over])); }
{ const B = await with_({}, async (b, p) => { for (let i = 0; i < 100; i++) { p.busy(4000); await b.run(5000); } }); check(one(B.sent) && B.sent.length < 16, `a game that stands four seconds of five for eight minutes: one, ${B.sent.length} letters`, B.kinds()); }
{ const B = await with_({}, async (b, p) => { for (let i = 0; i < 20; i++) { p.busy(4000); await b.run(20_000); } }); check(new Set(B.sent.map((r) => r.id)).size === RULES.most && B.sent.length === 2 * RULES.most && B.sent.at(-1).over, 'twenty apart: twelve are told, the twelfth to its end, then it is silent', B.kinds()); }
{ const B = await with_({}, async (b, p) => { p.busy(5000); await b.run(4000); p.pictures = false; await b.run(12_000); p.pictures = true; }); check(one(B.sent) && B.sent.every((r) => r.kind === 'freeze') && B.sent.at(-1).over && B.sent.at(-1).ms > 14_000, 'a freeze, and no pictures after it: still one freeze', B.sent.map((r) => [r.kind, r.ms, r.over])); }
{ const B = await with_({}, async (b, p) => { p.pictures = false; await b.run(6000); p.busy(9000); await b.run(9100); p.pictures = true; }); check(one(B.sent) && B.sent[0].kind === 'pictures' && B.sent.at(-1).over, 'no pictures, and then the thread stands too: one', B.sent.map((r) => [r.kind, r.ms, r.over])); }
{ const B = await with_({}, async (b, p) => { p.pictures = false; await b.run(15_000); p.pictures = true; }); check(B.kinds() === 'pictures… pictures… pictures.' && one(B.sent) && Math.abs(B.sent[2].ms - 15_000) < 2100, 'fifteen seconds without a picture', B.sent.map((r) => [r.kind, r.ms, r.over])); }
{ const B = await with_({}, async (b, p) => { p.pictures = false; await b.run(5000); p.crash.step('a step'); await b.run(1000); p.pictures = true; }); check(B.kinds() === 'pictures… pictures.' && one(B.sent), 'a step while no pictures come does not end it', B.kinds()); }
{ const B = await with_({}, async (b, p) => { p.pictures = false; await b.run(6000); p.focus = false; await b.run(8000); p.focus = true; await b.run(3000); p.pictures = true; }); check(one(B.sent) && B.sent.at(-1).ms > 14_000, 'he looks elsewhere while none come, and back: one', B.sent.map((r) => [r.kind, r.ms, r.over])); }
{ const B = await with_({}, (b, p) => p.both(20_000)); check(B.kinds() === 'stall.' && Math.abs(B.sent[0].ms - 20_000) < 1100, 'the whole browser stood for twenty seconds: one stall, and no freeze', B.sent.map((r) => [r.kind, r.ms, r.over])); }
{ const B = await with_({}, (b, p) => { p.both(8000); p.busy(6000); }); check(one(B.sent) && B.sent[0].kind === 'freeze' && B.sent.at(-1).over && B.sent.at(-1).ms > 13_000, 'the browser stood, and the game longer: one freeze from the beginning', B.sent.map((r) => [r.kind, r.ms, r.over])); }
{ const B = await with_({}, (b, p) => { p.side.free = b.t + 9000; }); check(!B.sent.length, 'only the watcher stood: nobody noticed, nothing is said', B.kinds()); }
{ const B = await with_({}, async (b, p) => { p.busy(8000); await b.run(4000); p.show(false); }); check(B.kinds() === 'freeze… freeze.' && B.sent[1].ms > 6900, 'he turns away while it stands: it is still told how long', B.sent.map((r) => [r.kind, r.ms, r.over])); }
for (const sleepCounts of [false, true]) { const B = await with_({ sleepCounts }, async (b, p) => { p.busy(30_000); await b.run(6000); await b.sleep(3_600_000); }, { after: 40_000 }); check(one(B.sent) && B.sent.at(-1).over && B.sent.at(-1).ms > 29_000 && B.sent.at(-1).ms < 40_000, `the lid is shut on a freeze, the clock ${sleepCounts ? 'goes on' : 'stands'}: the same one goes on, without the night`, B.sent.map((r) => [r.kind, r.ms, r.over])); }
{ const B = await with_({}, (b, p) => { p.busy(400); for (let i = 0; i < 5; i++) p.crash.step(`part ${i}`); p.busy(4000); }); check(B.sent[0].what === 'after: part 4' && B.sent[0].steps.at(-1)[1] === 'part 4', 'what was said just before a freeze is known while it stands', B.sent[0]?.what); }

// ---- while the worker is not there
{ const B = browser({ workerAfter: 9000 }), P = B.open(); P.busy(12_000); await B.run(30_000); check(one(B.sent) && B.sent[0].kind === 'freeze' && B.sent.at(-1).ms > 11_900, 'it stands before the worker has begun: told from its beginning', B.sent.map((r) => [r.kind, r.ms, r.over])); }
{ const B = browser({ workerAfter: 15_000 }), P = B.open(); P.busy(8000); await B.run(30_000); check(B.kinds() === 'freeze.' && B.sent[0].ms > 7900, 'it stood and went on before the worker began: told afterwards', B.sent.map((r) => [r.kind, r.ms, r.over])); }
for (const lacks of ['Worker', 'script']) { const B = await with_({ lacks: [lacks] }, (b, p) => p.busy(7000)); check(B.kinds() === 'freeze.' && B.sent[0].ms > 6900, `${lacks === 'Worker' ? 'no workers' : 'its script did not arrive'}: the page says it itself when it goes on`, B.kinds()); }
{ const B = await with_({ lacks: ['Worker'] }, async (b) => { await b.sleep(60_000); await b.run(5000); await b.sleep(7_200_000); }); check(!B.sent.length, 'and a sleep is none there either', B.kinds()); }

// ---- what is no freeze
for (const sleepCounts of [false, true]) for (const ms of [120_000, 9 * 3_600_000]) { const B = await with_({ sleepCounts }, (b) => b.sleep(ms)); check(!B.sent.length, `the lid is shut for ${ms / 60_000} minutes, the clock ${sleepCounts ? 'goes on' : 'stands'} meanwhile: nothing`, B.kinds()); }
for (const sleepCounts of [false, true]) { const B = await with_({ sleepCounts }, async (b, p) => { p.pictures = false; await b.sleep(3_600_000); p.busy(2500); await b.run(4000); p.pictures = true; }); check(!B.sent.length, 'a slow awakening, pictures later still: nothing', B.kinds()); }
{ const out = [], J = createJudge({ send: (r) => out.push(r), newId: () => 'x' }), m = { awake: true, stood: 1000, ago: 0, none: 0, still: 0, say: { playing: true } }; J.hear(m, 0, 0); J.look(90_100, 90_100); J.hear({ ...m, stood: 89_900 }, 90_200, 90_200); check(!out.length, 'the two threads do not agree whether it slept: it did', out); }
{ const B = await with_({ sleepCounts: true }, (b) => b.sleep(40_000)); check(B.kinds() === 'stall.', '(known: a sleep under 90 s on a clock that goes on looks like a browser that stood, and is told as one stall)', B.kinds()); }
{ const B = browser(), P = B.open(); P.state.playing = false; await B.run(10_000); P.pictures = false; await B.run(4500); P.state.playing = true; await B.run(1500); P.pictures = true; await B.run(9000); check(!B.sent.length, 'no pictures at the end of the loading, and then he plays: nothing', B.kinds()); }
{ const B = await with_({}, async (b, p) => { await p.show(false); p.main.slow = 60_000; await b.run(600_000); p.main.slow = 0; await p.show(true); }); check(!B.sent.length, 'ten minutes behind another tab, its timers once a minute: nothing', B.kinds()); }
{ const B = await with_({}, async (b, p) => { await p.show(false); p.busy(300_000); await b.run(300_000); await p.show(true); }); check(!B.sent.length, 'frozen by the browser while out of sight: nothing', B.kinds()); }
{ const B = await with_({}, async (b, p) => { for (let i = 0; i < 30; i++) { await p.show(false); await b.run(300); await p.show(true); await b.run(700); } }); check(!B.sent.length, 'shown and hidden thirty times: nothing', B.kinds()); }
{ const B = await with_({}, async (b, p) => { p.focus = false; p.pictures = false; await b.run(120_000); p.focus = true; await b.run(1500); p.pictures = true; }); check(!B.sent.length, 'behind another window without pictures, then in front again: nothing', B.kinds()); }
{ const B = await with_({}, async (b, p) => { await b.run(300_000); p.pictures = false; await b.run(600_000); p.fire('pointermove'); await b.run(1500); p.pictures = true; }); check(!B.sent.length, 'the screen goes dark because nobody is there, and on again: nothing', B.kinds()); }
{ const B = browser(), P = B.open(); P.state.playing = false; await B.run(2000); for (let i = 0; i < 8; i++) { P.busy(5000); await B.run(6000); } check(!B.sent.length, 'loading in pieces of five seconds: nothing', B.kinds()); P.state.playing = true; await B.run(20_000); check(!B.sent.length, 'nor when he is let in right after', B.kinds());
  P.state.playing = false; }
{ const B = browser(), P = B.open(); P.state.playing = false; await B.run(2000); const long = () => { P.busy(4000); if (P.n = (P.n ?? 0) + 1, P.n < 8) { const go = () => { P.crash.stage(`part ${P.n}`); long(); }; P.win.setTimeout(go, 0); } }; long(); await B.run(60_000); check(!B.sent.length, 'loading for half a minute that says how far it is every four seconds: nothing', B.sent.map((r) => [r.kind, r.ms, r.what])); }
{ const B = browser(), P = B.open(); P.state.playing = false; await B.run(3000); P.crash.stage('streets'); await B.run(8000); P.busy(9000); await B.run(20_000); check(B.sent[0]?.what === 'while loading, after streets' && B.sent[0].percent === '40%' && B.sent[0].stage === 'streets' && !B.sent[0].playing, 'nine seconds in the loading: a freeze, with how far it was', B.sent[0]); }

// ---- visits that never ended
{ const B = browser(), P = B.open(); await B.run(20_000); P.crash.step('in at the door'); await B.run(1500); P.die(); await B.run(60_000); B.open(); await B.run(10_000); const r = B.sent[0];
  check(B.kinds() === 'crash' && r.what === 'after: in at the door' && r.steps.at(-1)[1] === 'in at the door' && r.visit === P.crash.visit && r.lastMs > 55_000 && r.mode === 'on foot' && B.notes().length === 1, 'the browser died: the next page says so, with what he did last', r);
  B.open(); await B.run(10_000); check(B.sent.length === 1, 'and the one after it does not say it again'); }
{ const B = browser(), P = B.open(); await B.run(20_000); await P.show(false); P.die(); B.open(); await B.run(10_000); check(!B.sent.length && B.notes().length === 1, 'ended while it was out of sight: no crash, and its note is gone', B.kinds()); }
{ const B = browser(), P = B.open(); await B.run(20_000); P.crash.step('a big building'); P.busy(60_000); await B.run(8000); P.die(); await B.run(500); B.open(); await B.run(10_000); const [f, c] = [B.sent[0], B.sent.at(-1)]; check(f.kind === 'freeze' && !B.sent.some((r) => r.kind === 'freeze' && r.over) && c.kind === 'crash' && c.what === 'after: a big building' && c.visit === f.visit, 'he kills a page that hangs: the freeze without an end, and the crash of the same visit after the same step', B.sent.map((r) => [r.kind, r.what, r.ms, r.over])); }
{ const B = browser(), P = B.open(); await B.run(20_000); P.leave(); check(!B.notes().length, 'a page that is left leaves no note'); B.open(); await B.run(10_000); check(!B.sent.length, 'nor does a reload say anything', B.kinds()); }
{ const B = browser({ lockAfter: 400 }); B.open(); B.open(); await B.run(300); B.open(); await B.run(60_000); check(!B.sent.length && B.notes().length === 3, 'three pages that begin at once, with slow locks: nothing, three notes', [B.kinds(), B.notes().length]); B.pages[0].leave(); B.pages[1].die(); await B.run(100); B.open(); await B.run(10_000); check(B.kinds() === 'crash' && B.sent[0].visit === B.pages[1].crash.visit && B.notes().length === 2, 'one left, one died, one goes on: one crash', B.kinds()); }
{ const B = browser({ queryAfter: 50 }), P = B.open(); await B.run(20_000); P.die(); B.open(); await B.run(2010); B.open(); await B.run(10_000); check(B.sent.length === 1 && B.notes().length === 2, 'a page that begins while another asks who is there: it is not taken for dead', [B.kinds(), B.notes().length]); }
{ const B = browser(), P = B.open(); await B.run(20_000); P.die(); B.open(); B.open(); await B.run(10_000); check(B.sent.length >= 1 && one(B.sent), 'two pages find the same note: whatever they send is one report', B.sent.map((r) => r.id)); }
{ const B = browser(), P = B.open(); await B.run(20_000); const note = B.box.get(B.notes()[0]); P.leave(true); await B.run(1000); check(!B.notes().length && !B.held.size, 'kept by the browser for the way back: no note, no lock'); B.open().leave(); await B.run(600_000); P.fire('pageshow', { persisted: true }); await B.run(10_000); check(!B.sent.length && B.notes().length === 1 && B.held.size === 1 && note, 'he comes back to it: note and lock are there again, and nothing is said', [B.kinds(), B.notes().length, B.held.size]); P.busy(5000); await B.run(10_000); check(B.kinds() === 'freeze… freeze.', 'and it watches', B.kinds()); P.die(); B.sent.length = 0; B.open(); await B.run(5000); check(B.kinds() === 'crash', 'and its end is noticed', B.kinds()); }
{ const B = browser(); B.box.set(`${NOTE}broken`, '{no'); B.box.set(`${NOTE}old`, JSON.stringify({ visit: 'x', awake: true, at: 1.7e12 })); B.box.set('other', 'x'); for (let i = 0; i < 5; i++) { B.open(); await B.run(6000 + i); } for (const p of B.pages) p.die(); await B.run(10); B.open(); await B.run(6000); check(B.sent.length === 3 && B.notes().length === 1 && B.box.has('other'), 'five died, a broken note and an old one: the last three are told, all are cleared away', [B.kinds(), B.notes()]); }
{ const day = 86_400_000, n = (visit, at, awake = true) => [`v.${visit}`, { visit, at, awake }], { dead, old } = unfinished([n('b', 90 * day), n('a', 89 * day), n('c', 99 * day), n('d', 90 * day, false), ['v.e', null], n('f', 10 * day)], new Set(), 91 * day); check(dead.map((d) => d.visit).join('') === 'ab' && old.length === 6, 'the oldest first; none from tomorrow, out of sight, broken or of last month', dead); }

// ---- faults
{ const B = await with_({}, async (b, p) => { const e = new TypeError('x is not a function'); e.stack = `TypeError: x is not a function\n    at draw (${HOME}/assets/play-abcdefgh.js?v=SECRET:12:34)\n    at ${HOME}/play?invite=SECRET:5:6`; for (let i = 0; i < 300; i++) { p.error(e); await b.run(16); } }), [a, b] = B.sent;
  check(B.sent.length === 2 && one(B.sent) && a.kind === 'error' && a.what === 'TypeError: x is not a function' && b.times === 100, 'a fault in each of 300 pictures: once, and once more that it goes on', B.sent.map((r) => [r.what, r.times])); check(!/SECRET/.test(JSON.stringify(B.sent)) && /draw \(\/assets\/play-abcdefgh\.js:12:34\)\nat \/play:5:6/.test(a.stack), 'its lines without the site and without what stands behind the question mark', a.stack); }
{ const B = await with_({}, async (b, p) => { for (let i = 0; i < 500; i++) p.error(new Error(`no row ${i}`)); }); check(B.sent.length === 2 && one(B.sent), 'the same with another number each time: still one', B.sent.length); }
{ const B = await with_({}, async (b, p) => { for (let i = 0; i < 500; i++) p.error(new Error(`fault ${String.fromCharCode(97 + i % 26, 97 + i % 25)}`)); }); check(new Set(B.sent.map((r) => r.id)).size === 6 && B.sent.length <= 12, 'five hundred different ones: six', B.sent.length); }
{ const odd = { get message() { throw new Error('no'); } }, whats = []; for (const r of [undefined, null, 'just words', 42, {}, { code: 7, url: 'https://a.b/c?SECRET' }, new DOMException('It was stopped.', 'AbortError'), new Error(''), Object.create(null), odd, Symbol('s'), new Error('load https://a.b/c?invite=SECRET#SECRET, sorry')]) { const B = await with_({}, (b, p) => p.fire('unhandledrejection', { reason: r }), { before: 3000, after: 100 }); whats.push(B.sent[0]?.what); }
  check(whats.every((w) => typeof w === 'string' && w) && !/SECRET/.test(whats.join()), 'a promise broken with nothing, null, a text, a number, objects, a DOMException, things that cannot be read: each gets words', whats); check(whats[5] === 'an object with code, url' && whats[6] === 'AbortError: It was stopped.', 'an object by the names of its parts, a DOMException by its kind', whats); }
{ const B = await with_({}, (b, p) => { p.error(null, '', 'Script error.'); p.error(new Error('a'), 'chrome-extension://abc/x.js'); const e = new Error('b'); e.stack = 'Error: b\n at moz-extension://abc/x.js:1:2'; p.error(e); p.fire('unhandledrejection', { reason: e }); p.error(null, 'webkit-masked-url://hidden/', 'Uncaught c'); p.error(null, `${HOME}.evil.com/x.js`, 'Uncaught d'); p.fire('error', {}); }); check(!B.sent.length, 'what extensions and scripts of others do is not ours', B.sent.map((r) => r.what)); }
{ const B = await with_({}, (b, p) => p.error(null, `${HOME}/play?invite=SECRET`, 'Uncaught null')); check(B.sent[0]?.what === 'null' && B.sent[0].stack === '/play:3:14', 'null, thrown', B.sent[0]); }
check(wordsOf(new TypeError('y'), 'Uncaught TypeError: y') === wordsOf(new TypeError('y')) && wordsOf(null, 'Uncaught (in promise) Error: z') === 'Error: z', 'a fault has the same words however it comes');
{ const B = await with_({}, async (b, p) => { for (let i = 0; i < 9; i++) { p.crash.graphics(); await b.run(3000); } }); check(B.kinds() === 'graphics graphics graphics' && B.sent[0].what === 'on foot, outdoors', 'graphics lost, nine times: three are told', B.sent.map((r) => r.what)); }
{ const B = await with_({}, async (b, p) => { await p.show(false); p.crash.graphics(); }); check(B.sent[0].what === 'out of sight', 'lost out of sight: said so'); }

// ---- what is said, and what is not
{ const B = await with_({}, async (b, p) => { p.state.place = 'inside way/29936567'; await b.run(1100); p.busy(4000); await b.run(20_000); p.busy(4000); await b.run(20_000); p.state.mode = 'in a car'; }), whats = [...new Set(B.sent.filter((r) => r.kind === 'freeze').map((r) => taken(r, 1).alike))]; check(whats.length === 2 && whats[0] === 'freeze: after: inside way/#' && whats[1] === 'freeze: on foot, inside way/#', 'a freeze going into a building, and one long after: two groups, whatever the building', whats); }
{ const B = await with_({}, (b, p) => p.busy(5000)), r = B.sent[1], t = taken(r, 5), m = JSON.parse(t.more); check(t && t.what === r.what && t.visit === r.visit && t.version === 'abc1234' && t.browser === 'Chrome 131' && t.system === 'Linux' && t.gpu === 'a chip' && t.playing === 1 && t.over === 1 && t.x === 1 && m.chip === 'nvidia' && m.screen === '1300x700 @1.1' && m.cores === 8, 'the server takes all of it', [t, r]); const all = JSON.stringify([B.sent, [...B.box.values()]]); check(!/SECRET|Mozilla|AppleWebKit|1283/.test(all), 'no address behind its question mark, no whole line of the browser, no window to the pixel', all.slice(0, 300)); check(Object.keys(r).every((k) => !['awake', 'none', 'still', 'stood'].includes(k)), 'nor what only the watcher needs'); }
check(clean('see https://a.b/c?x=(SECRET):y#z and /play?q=SECRET. mail me@home.org file:///home/SECRET/a.js C:\\Users\\SECRET /home/SECRET/x "SECRET {" is not valid JSON') === 'see https://a.b/c and /play mail (mail) file file file "..." is not valid JSON', 'addresses, mail, folders and quoted texts', clean('see https://a.b/c?x=(SECRET):y#z and /play?q=SECRET. mail me@home.org file:///home/SECRET/a.js C:\\Users\\SECRET /home/SECRET/x "SECRET {" is not valid JSON'));
check(clean('a ? b : c, this.#x of undefined') === 'a ? b : c, this.#x of undefined', 'code stays as it is'); check(trace(`draw@${HOME}/assets/a.js?x=SECRET:1:22\n@${HOME}/play?y:3:4`, HOME) === 'draw@/assets/a.js:1:22\n@/play:3:4', 'lines of Firefox', trace(`draw@${HOME}/assets/a.js?x=SECRET:1:22\n@${HOME}/play?y:3:4`, HOME));
{ const t = real.now(); clean('a'.repeat(1e6)); clean('/?@"'.repeat(1e6)); trace('/'.repeat(1e6)); check(real.now() - t < 200, `a text of a million signs costs nothing (${Math.round(real.now() - t)} ms)`); }
check(named('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15').browser === 'Safari 18' && named('').browser === 'other' && named(undefined).system === 'other', 'browser and system in two words');
check(whatOf({ playing: true }, 1) === 'while playing' && whatOf({ playing: false }, 1) === 'while loading' && whatOf({ playing: true, last: 'x', mode: 'on foot' }, 6000) === 'on foot' && whatOf({ playing: true, last: 'x', mode: 'on foot' }, -5) === 'on foot', 'a step long ago, or after it, is not blamed');
check(!foreign('', '', 'x', HOME) && !foreign(`${HOME}/a.js`, '', 'x', HOME), 'ours is ours');

// ---- the switch
{ const B = await with_({}, async (b, p) => { const q = b.open(); await b.run(3000); p.button.onclick(); await b.run(100); check(p.label.textContent === 'off' && p.checked === 'false' && q.label.textContent === 'off' && b.box.get(KEY) === '0' && !b.notes().length && !b.held.size, 'switched off: the other page too, no note, no lock', [b.notes(), p.label, q.label]); for (const r of [p, q]) { r.busy(20_000); r.error(new Error('a')); r.crash.graphics(); r.crash.step('x'); r.crash.stage('y'); } await b.run(40_000); await p.show(false); await p.show(true); check(!b.sent.length && !b.notes().length && !p.crash.on, 'nothing is sent, nothing noted', b.kinds()); q.die(); p.button.onclick(); await b.run(5000); const asked = p.asked; await b.run(1000); check(p.asked - asked <= 11, 'on again: one chain of pictures', p.asked - asked); p.busy(5000); await b.run(8000); p.error(new Error('a')); });
  check(B.kinds() === 'freeze… freeze. error' && B.notes().length === 1 && B.P.label.textContent === 'on', 'and it works again', B.kinds()); }
{ const B = await with_({}, async (b, p) => { for (let i = 0; i < 7; i++) p.button.onclick(); for (let i = 0; i < 7; i++) p.button.onclick(); await b.run(3000); const a = p.asked; await b.run(1000); check(p.asked - a <= 11 && b.notes().length === 1 && b.held.size === 1, 'on and off as fast as he can: one chain, one note, one lock', [p.asked - a, b.notes().length, b.held.size]); }); check(!B.sent.length, 'and nothing said'); }
{ const B = browser(); B.box.set(KEY, '0'); B.box.set(`${NOTE}x`, '{"awake":true}'); const P = B.open(); await B.run(20_000); P.busy(9000); await B.run(20_000); check(!B.sent.length && !B.notes().length && !P.posts && !P.asked && P.label.textContent === 'off', 'off from the start: nothing runs, what was noted is gone', [B.kinds(), B.notes()]); }
for (const at of ['https://example.org/play', 'http://localhost:5173/play']) { const B = await with_({ at }, (b, p) => { p.busy(9000); p.error(new Error('a'), ''); p.button.onclick(); }); check(!B.sent.length && !B.notes().length && !B.P.crash.on && B.P.label.textContent === 'off', `${at}: nothing, but the switch turns`, B.kinds()); }
check(reportsTo(new URL('http://localhost:5173/play?reports=1')) === 'http://localhost:5173/report' && reportsTo(new URL(`${HOME}/play`)) === `${HOME}/report`, 'where reports go');

// ---- whatever is missing
for (const lacks of ['storage', 'store', 'locks', 'lock', 'uuid', 'focus', 'label', 'Worker', 'script']) {
  const B = await with_({ lacks: [lacks] }, async (b, p) => { p.crash.step('x'); p.error(new Error('a')); p.button.onclick(); p.button.onclick(); await b.run(1000); p.busy(5000); await b.run(9000); p.leave(true); p.fire('pageshow', { persisted: true }); await p.show(false); await p.show(true); });
  check(new Set(B.sent.map((r) => r.id)).size === 2 && B.sent.every((r) => taken(r, 1)) && (B.notes().length === 1) === !/stor|lock/.test(lacks), `without ${lacks}: a fault and a freeze are still told`, [B.kinds(), B.notes().length]); }
{ const B = await with_({ lacks: ['fetch'] }, (b, p) => { p.error(new Error('a')); p.crash.graphics(); }); check(!B.sent.length, 'without fetch: silence'); }
{ let out = null; try { out = createCrashWatch({ win: {}, doc: {} }); out.step('x'); out.ask(() => {}); out.know({}); out.stage('y'); out.graphics(); } catch { out = null; } check(out && out.on === false, 'without anything: a watch that does nothing'); }
{ const B = await with_({}, async (b, p) => { p.crash.ask(() => { throw new Error('not yet'); }); await b.run(5000); p.crash.ask(() => ({ playing: true, mode: 'on foot', f() {}, o: p.win, n: NaN, big: 10n, place: 'outdoors' })); p.crash.know({ f() {} }); p.crash.know(null); await b.run(5000); p.crash.ask(() => { p.crash.step('from inside'); return null; }); await b.run(3000); p.crash.step(undefined); p.crash.step({}); p.busy(5000); }); check(B.kinds() === 'freeze… freeze.', 'a game that answers with a fault, with functions, with a step: it goes on watching', B.kinds()); }

// ---- what it costs
{ const B = await with_({}, async (b, p) => { p.writes = p.posts = p.drawn = 0; await b.run(60_000); check(p.writes <= 13 && p.posts === 60, `a quiet minute: ${p.writes} notes, ${p.posts} signs`, [p.writes, p.posts]); for (let i = 0; i < 1000; i++) p.crash.step(`step ${i}`); check(p.posts <= 111 && p.writes < 16, 'a thousand steps at once: fifty signs', [p.posts, p.writes]); }), note = B.box.get(B.notes()[0]); check(note.length < 1800, `a note with twenty steps: ${note.length} signs`);
  let t = real.now(); const n = 2000, m = JSON.parse(note); for (let i = 0; i < n; i++) { structuredClone(m); JSON.stringify(m); } t = (real.now() - t) / n; check(t < 1, `a sign and a note: ${Math.round(t * 1000)} µs to pack`); }
console.log(bad ? `${bad} FAILED` : `all fine (${((real.now() - began) / 1000).toFixed(1)} s)`); process.exit(bad ? 1 : 0);

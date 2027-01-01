#!/usr/bin/env node
// The little server of walking together (server/together/, docs/together.md) and the line to it (src/together/line.js), under node: node tools/test_together_server.mjs      (seconds)
//   door    only the game's own pages, one address, and the switch; no code in any address
//   room    joining, passing on, leaving; after a sleep everything as it was; floods, rubbish and too many are refused without an error
//   files   no timer, no log, nothing stored; the game's own wrangler.jsonc knows nothing of it
//   line    the tries come at the right times and end; a dead line is noticed; resting and waking
//   wire    the same over real WebSockets of this computer (tools/together_serve.mjs)
import fs from 'node:fs';
import { createCloud } from './together_cloud.mjs';
import { serve } from './together_serve.mjs';
import { CAMPUS } from '../server/together/campus.js';
import { LINE, openLine } from '../src/together/line.js';
import { KIND, LONGEST, NO, read, write } from '../src/together/wire.js';

let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); };
const LOOK = { who: 3, on: Array.from({ length: 9 }, () => [0, 0]), bike: [4, 0] }, hello = (self, more = {}) => write.hello({ code: 'bcdfg23456', self, version: 7, look: LOOK, day: 3, hours: 13, rate: 0, ...more }), at = (x, more = {}) => write.state({ t: 1, x, y: 0, z: 0, h: 0, vx: 0, vz: 0, mode: 0, pose: 0, ...more });
const PAGE = 'https://campus.proto.boston', request = (o = {}) => ({ url: `https://x.example${o.path ?? '/v1/join'}`, method: o.method ?? 'GET', headers: new Headers({ Origin: PAGE, Upgrade: 'websocket', ...o.headers }) });
const settings = (file) => JSON.parse(fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').replace(/("(?:\\.|[^"\\])*")|\/\/.*$/gm, '$1').replace(/,(\s*[}\]])/g, '$1'));
const own = settings('server/together/wrangler.jsonc'), root = settings('wrangler.jsonc');
/** Somebody on a line: what he has heard, read. */
async function guest(cloud, o) { const a = await cloud.fetch(request(o)), g = { status: a.status, heard: [], shut: 0, end: a.webSocket, say: (b) => a.webSocket.send(b), take: () => g.heard.splice(0) }; a.webSocket?.on('message', (d) => g.heard.push(typeof d === 'string' ? d : read(new Uint8Array(d)))); a.webSocket?.on('close', (code) => { g.shut = code; }); return g; }

console.log('the door');
{
  const cloud = createCloud({ env: own.vars }), status = async (o) => (await cloud.fetch(request(o))).status;
  check(await status({}) === 101, 'the game\'s own page comes in'); check(await status({ headers: { Origin: 'https://elsewhere.example' } }) === 403 && await status({ headers: { Origin: '' } }) === 403, 'no other page does');
  check(await status({ path: '/' }) === 404 && await status({ path: '/v1/join/' }) === 404 && await status({ method: 'POST' }) === 404 && await status({ path: '/v1/join?c=bcdfg23456' }) === 404, 'there is one address, and none with a code in it'); check(await status({ headers: { Upgrade: '' } }) === 426, 'and it wants a WebSocket');
  check((await createCloud({ env: { ...own.vars, OPEN: '0' } }).fetch(request())).status === 503, 'the switch shuts it'); check(cloud.hints.every(([id, m]) => id === 'campus-1' && m.locationHint === 'enam'), 'everybody goes to the one object');
}

console.log('the room');
{
  const cloud = createCloud({ env: own.vars }), a = await guest(cloud), b = await guest(cloud), c = await guest(cloud);
  a.say(hello(1)); a.say(at(5)); b.say(hello(2)); c.say(hello(3, { code: 'zzzzzzzzzz' })); const first = b.take(); check(first[0].kind === KIND.you && first[1].kind === KIND.come && first[2].kind === KIND.was && first[2].x === 5, 'who comes hears who is there and where'); check(a.take().filter((m) => m.kind === KIND.come).length === 1 && c.take().length === 1, 'only those of the same group');
  b.say(at(7)); b.say(write.say(2)); check(a.take().map((m) => m.kind).join() === `${KIND.moves},${KIND.says}`, 'places and phrases are passed on'); b.say(write.hour({ day: 5, hours: 21, rate: 0 })); check(a.take()[0].day === 5 && b.take()[0].day === 5, 'the hour goes to all');
  cloud.sleep(); check(cloud.object.rooms.people === 3 && cloud.object.rooms.groups === 2, 'it sleeps and wakes: all are still in their groups'); a.say(at(6)); const heard = b.take(); check(heard.length === 1 && heard[0].x === 6 && heard[0].n === 0, '... and hear each other');
  const d = await guest(cloud); d.say(hello(4)); const told = d.take(); check(told[0].day === 5 && Math.abs(told[0].hours - 21) < 0.01 && told.filter((m) => m.kind === KIND.come).length === 2 && told.filter((m) => m.kind === KIND.was).map((m) => m.x).join() === '6,7', '... and who comes now hears all that was');
  a.take(); b.end.close(1000); check(a.take().filter((m) => m.kind === KIND.gone).length === 1, 'who shuts the window is gone'); cloud.sleep(); check(cloud.object.rooms.people === 3, 'also after the next sleep');
  const e = await guest(cloud); e.say(hello(1)); check(a.shut > 0 && e.take()[0].n === 0, 'the same page over another line takes its own place'); check(cloud.stored === 0, 'nothing has been stored');
}
{
  const cloud = createCloud({ env: own.vars }), a = await guest(cloud), b = await guest(cloud); a.say(hello(1)); b.say(hello(2)); a.take(); b.take();
  const say = async (...l) => { const g = await guest(cloud); for (const m of l) if (!g.shut) g.say(m); return g; };
  check((await say('hello')).shut === 1008, 'words instead of numbers: shut'); check((await say(new Uint8Array(LONGEST + 1))).shut === 1008, 'a long message: shut'); check((await say(at(1), at(1), at(1))).shut === 1008 && !(await say(at(1), at(1))).shut, 'no hello within three messages: shut');
  const old = await say(hello(5, { version: 8 })); check(old.take()[0].why === NO.old && old.shut === 1000, 'another version of the page is told so, and shut');
  let n = 0; while (!b.shut && n < 500) { b.say(new Uint8Array([9, 9])); n++; } check(n === CAMPUS.wrong && a.take().at(-1).kind === KIND.gone, 'forty wrong ones from somebody inside: shut, and the others are told', `${n}`); let m = 0; while (!a.shut && m < 5000) { a.say(write.say(1)); m++; } check(a.shut === 1008 && m < 500, 'a flood: shut', `after ${m}`);
  const c = await guest(cloud); c.say('ping'); check(c.take()[0] === 'pong' && !c.shut, 'a ping is answered');
  const many = []; for (let i = 0; i < CAMPUS.lines + 5; i++) many.push(await guest(cloud)); check(many.filter((g) => g.status === 503).length >= 5 && cloud.sockets.size === CAMPUS.lines, `no more than ${CAMPUS.lines} at once`);
  const was = Date.now; Date.now = () => was() + 60000; const late = await guest(cloud); Date.now = was; check(late.status === 101, 'who never said a word makes room');
  { // one each in as many groups: nobody of theirs ever says a word that would have them looked at
    const held = createCloud({ env: own.vars }), code = (i) => 'bcdfg' + [...String(10000 + i)].map((c) => 'bcdfghjkmn'[c]).join(''); let there = 0; for (let i = 0; i < CAMPUS.lines; i++) { const g = await guest(held); g.say(hello(i, { code: code(i) })); if (g.take()[0]?.kind === KIND.you) there++; }
    const before = (await guest(held)).status, was = Date.now; Date.now = () => was() + 200000; const after = (await guest(held)).status; Date.now = was; check(there === CAMPUS.lines && before === 503 && after === 101, 'who has gone silent makes room, whatever group he was in', `${there}, ${before}, ${after}`);
  }
  const nine = createCloud({ env: own.vars }); const l = []; for (let i = 0; i < 9; i++) { const g = await guest(nine); g.say(hello(i)); l.push(g); } check(l[8].take()[0].why === NO.full && l[8].shut && !l[7].shut, 'the ninth of a group: full');
}

console.log('the files');
{
  const text = ['campus.js', 'worker.js'].map((f) => fs.readFileSync(new URL(`../server/together/${f}`, import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '')).join('\n');
  check(!/setTimeout|setInterval|setAlarm|console\.|\.storage|cloudflare:|fetch\(['"`]/.test(text), 'no timer, no log, nothing stored, nobody else asked'); check(!/serializeAttachment\([^)]*code/.test(text), 'what hangs on a line is what the room keeps');
  check(own.main === 'worker.js' && own.observability.enabled === false && own.durable_objects.bindings[0].class_name === 'Campus' && own.migrations[0].new_sqlite_classes[0] === 'Campus' && own.compatibility_date === root.compatibility_date && own.name !== root.name, 'its settings'); check(!root.main && !root.durable_objects && root.assets.directory === './dist', 'and the game\'s own still are of files only');
  const where = fs.readFileSync(new URL('../src/together/where.js', import.meta.url), 'utf8'); check(/export const WHERE = null;/.test(where), 'and it is switched off');
}

console.log('the line');
{
  /** A browser's WebSocket and its clock, made up. how(n): what the n-th socket does. */
  const play = async (how, secs, act = {}) => {
    let T = 0, n = 0; const due = new Map(), log = [], made = []; let id = 0;
    class Socket { constructor() { this.readyState = 0; this.bufferedAmount = 0; this.sent = []; made.push(this); this.at = T; const k = n++, h = how(k); if (h === 'throws') throw new Error('no'); if (h.open !== undefined) later(() => { if (this.readyState) return; this.readyState = 1; this.onopen?.(); }, h.open * 1000); if (h.close !== undefined) later(() => { this.readyState = 3; this.onclose?.(); }, h.close * 1000); this.answers = h.answers; } send(b) { this.sent.push([T, b]); if (b === 'ping' && this.answers !== false) later(() => this.onmessage?.({ data: 'pong' }), 50); } close() { this.readyState = 3; } }
    const later = (fn, ms) => { due.set(++id, [T + ms / 1000, fn]); return id; }, never = (i) => due.delete(i);
    const line = openLine('ws://x', { Socket, later, never, now: () => T })({ hello: () => 'hello', got() {}, up: () => log.push(['up', T]), down: (f) => log.push([f ? 'over' : 'down', T]) });
    for (; T < secs; T = Math.round((T + 0.05) * 100) / 100) { for (const [i, [t, fn]] of [...due]) if (t <= T) { due.delete(i); fn(); } act[T]?.(line, made); }
    return { log, made, line, left: due.size };
  };
  const times = (r) => r.made.map((s) => s.at);
  { const r = await play(() => ({ close: 0.1 }), 200); check(times(r).length === 5 && times(r).every((t, i) => Math.abs(t - [0, 2, 7, 22, 82][i]) <= 0.15 * i) && r.log.at(-1)[0] === 'over' && r.log.filter(([w]) => w === 'over').length === 1 && !r.left, 'a server that is not there: tried after 2, 5, 15 and 60 s, then one word that it is over', times(r).map((t) => t.toFixed(1)).join()); }
  { const r = await play(() => 'throws', 200); check(r.log.at(-1)[0] === 'over' && !r.left, 'a browser that does not even let it begin'); } { const r = await play(() => ({}), 400); check(r.made.length === 5 && r.log.at(-1)[0] === 'over' && !r.left, 'a line that never opens'); }
  { const r = await play((n) => (n === 0 ? { open: 0.1, close: 100 } : { open: 0.1 }), 400); check(r.log.map(([w]) => w).join() === 'up,down,up' && Math.abs(r.made[1].at - 102) < 0.2, 'one that breaks after a while is there again 2 s later'); check(r.made.every((s) => s.sent[0][1] === 'hello'), 'and the first word over each is hello'); const pings = r.made[1].sent.filter(([, b]) => b === 'ping'); check(pings.length >= 11 && pings.length <= 12, 'a ping every 25 s', `${pings.length} in ${Math.round(400 - r.made[1].at)} s`); }
  { const r = await play((n) => ({ open: 0.1, answers: n > 0 }), 200); check(r.log[1]?.[0] === 'down' && r.log[1][1] > 60 && r.log[1][1] < 110 && r.log[2]?.[0] === 'up', 'one that has died without a word is noticed', `after ${r.log[1]?.[1].toFixed(0)} s`); }
  { const r = await play(() => ({ open: 0.1 }), 200, { 50: (l) => l.rest(), 120: (l) => l.wake() }); check(times(r).length === 2 && Math.abs(times(r)[1] - 120) < 0.1 && r.log.map(([w]) => w).join() === 'up,up', 'it rests, and wakes when it is told'); }
  { const r = await play((n) => (n ? { open: 0.1 } : { close: 0.1 }), 60, { 1: (l) => l.wake() }); check(Math.abs(times(r)[1] - 1) < 0.1, 'who looks again does not wait for the next try'); }
  { const r = await play(() => ({ open: 0.1 }), 300, { 20: (l) => l.close() }); check(!r.left && r.made.length === 1, 'shut: no timer is left'); } { const r = await play(() => ({ open: 0.1 }), 20, { 5: (l, m) => { m[0].bufferedAmount = 1000; l.was = l.busy; }, 6: (l, m) => { m[0].bufferedAmount = 0; } }); check(r.line.was === true && !r.line.busy, 'and it says when it is stuck'); } check(LINE.again.length === 4, 'four tries');
}

console.log('real sockets, on this computer');
{
  const s = await serve({ port: 0 }), wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), url = `ws://127.0.0.1:${s.port}`; let origin = 'http://localhost:4851'; class Socket extends WebSocket { constructor(u) { super(u, { headers: { origin } }); } }
  const join = (self) => { const g = { heard: [], ups: 0, downs: [] }; g.line = openLine(url, { Socket })({ hello: () => hello(self), got: (b) => g.heard.push(read(b)), up: () => g.ups++, down: (f) => g.downs.push(f) }); return g; }, a = join(1), b = join(2); await wait(300);
  check(a.heard[0]?.kind === KIND.you && b.heard[0]?.kind === KIND.you && s.lines === 2, 'two are in'); for (let i = 0; i < 10; i++) { a.line.send(at(i)); await wait(20); } await wait(100); const got = b.heard.filter((m) => m.kind === KIND.moves); check(got.length === 10 && got[9].x === 9, 'what one says the other hears, in order'); b.line.close(); await wait(100); check(a.heard.at(-1).kind === KIND.gone && s.lines === 1, 'who goes is gone');
  origin = 'https://elsewhere.example'; const c = join(3); await wait(200); check(c.downs.length === 1 && !c.ups, 'another page is not let in'); c.line.close(); const text = new Socket(url.replace('elsewhere', '') + '/v1/join'); text.onerror = () => {}; await wait(100);
  origin = 'http://localhost:4851'; const raw = new Socket(`${url}/v1/join`); let code = 0; raw.onclose = (e) => { code = e.code; }; await new Promise((ok) => { raw.onopen = ok; }); raw.send('x'.repeat(3000)); await wait(150); check(code === 1008, 'text is answered by shutting the line', String(code));
  await s.stop(); await wait(100); check(a.downs.length === 1 && a.downs[0] === false, 'the server stops: the line says so and tries again'); const again = await serve({ port: s.port }); await wait(2300); check(a.ups === 2 && again.lines === 1, 'it starts again: the line is back'); a.line.close(); await wait(50); await again.stop();
}
if (bad) { console.log(`${bad} wrong`); process.exit(1); } console.log('all well'); process.exit(0);

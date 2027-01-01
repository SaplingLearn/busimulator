#!/usr/bin/env node
// The little server that takes in crash reports (server/reports/, docs/crash-reports.md) and its reader (tools/reports.mjs):  node tools/test_reports_server.mjs      (12 s)
//   words    what is cut out of a report before it is kept; whom the count is for; the switch; a database that is away (pure, under node)
//   server   the real Worker in Cloudflare's own runtime (wrangler dev --local) with a real database, both in a temporary folder: what is kept, every refusal,
//            the second word about the same stop, the caps, the cleaning, hostile input, and that nothing of who sends is in the database or the log
//   reader   groups, the single report, the local database through wrangler, a stack of a minified script back to its source
//   stamp    which commit the pages say
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { transformWithEsbuild } from 'vite';
import worker, { KINDS, alike, counted, decent, taken } from '../server/reports/worker.js';
import { grouped, groupText, listSql, long, mapsIn, oneSql, oneText, options, picked, plain, quoted, resolved, wranglerArgs } from './reports.mjs';
import stamp, { commitOf } from './vite-stamp.mjs';

let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more !== '' ? ` (${more})` : ''}`); };
const throws = (fn) => { try { fn(); return false; } catch { return true; } }, wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), HOME = path.join(ROOT, 'server/reports'), CONFIG = path.join(HOME, 'wrangler.jsonc'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'reports-test-')), DAY = 86_400_000;
const PAGE = 'https://game.example', VISIT = '0b9d6c1e-1111-4222-8333-444455556666', GOOD = { id: 'aaaaaaaa-1111-4222-8333-444455556666', visit: VISIT, kind: 'freeze', what: 'after: loaded dusk', ms: 3000, over: false, version: '778fe9de0', browser: 'Firefox 146', system: 'Linux', gpu: 'Mesa (Intel)', chip: 'intel', quality: 'low', fps: 31.5, playing: true, stage: 'dusk', mode: 'walk', place: 'Marsh Plaza', x: 95.4, z: -12.6, hour: 18.25, bot: false, steps: [[1.5, 'loaded dusk'], [2, 'dusk']], stack: 'a\nb', screen: '1280x720 @1', cores: 8, memory: 16 };

console.log('words');
{
  const t = (what) => taken({ ...GOOD, what }, 1).what;
  check(t('at /play?code=secret#k=1:10:5 end') === 'at /play:10:5 end' && t('https://campus.proto.boston/play#c=secret') === 'https://campus.proto.boston/play' && t('is it so? #3') === 'is it so? #3', 'nothing of an address behind ? or #, with or without its site; line and column stay');
  check(t('me@mail.example.org at 203.0.113.9:80') === '(mail) at (address):80' && t('file:///home/me/x.js /home/me/y C:\\Users\\me') === 'file file file' && t('f@/assets/a-b.js:1:2') === 'f@/assets/a-b.js:1:2' && t('on Mozilla/5.0 (X11; Linux) Gecko') === 'on (browser)', 'no mail, no address, no folder, no whole browser line; a Firefox stack is no mail');
  check(t('a\x1b[31m\u202eb\0c\nd') === 'a [31m b c d' && decent('a\nb\x07', true) === 'a\nb ' && t('x'.repeat(299) + '😀') === 'x'.repeat(299) + '\ufffd', 'no signs that steer a terminal, no half letters');
  const began = performance.now(); for (const w of ['/', 'a', '1.', ':1', 'a@', '?/', '(', ' ', '-', '1']) decent(w.repeat(4000)); const ms = performance.now() - began; check(ms < 200, 'the worst of lines cost little', `${ms.toFixed(0)} ms for ten`);
  check(alike('error', 'load /assets/play-BeltCBAO.js 404') === alike('error', 'load /assets/play-DNhIc4Pf.js 500') && alike('error', 'at 0x1f, 2.5 m') === 'error: at #, # m', 'the same fault in another version, with other numbers, is alike');
  const no = [null, 1, 'x', [], {}, { kind: 'freeze' }, { ...GOOD, kind: ['freeze'] }, { ...GOOD, id: 12345678 }, { ...GOOD, id: ['abcdefgh'] }, { ...GOOD, id: 'short' }, { ...GOOD, id: 'x'.repeat(41) }, { ...GOOD, id: "a' OR 1=1 --" }, { ...GOOD, kind: 'constructor' }]; check(no.every((r) => taken(r, 1) === null), 'what is no report is none', no.length);
  const odd = taken({ ...GOOD, visit: ['abcdefgh'], what: {}, ms: '5', over: 1, browser: 'Mozilla/5.0 (X11)', system: { a: 1 }, version: '<b>', fps: Infinity, x: 1e99, hour: -3, steps: [1, null, 'ab', [{}, {}], ['x', 'y'], [1e99, 'z']], stack: 5, cores: NaN }, 7);
  check(odd.visit === null && odd.what === '' && odd.ms === null && odd.over === null && odd.browser === null && odd.system === null && odd.version === null && odd.fps === null && odd.x === 1e5 && odd.hour === 0 && odd.more === '{"steps":[[null,"y"],[1000000,"z"]],"chip":"intel","screen":"1280x720 @1","memory":16}', 'of the wrong kind: left out; too much: cut', odd.more);
  check(counted('203.0.113.9') === '203.0.113.9' && counted('2001:db8:1:2:3:4:5:6') === '2001:db8:1:2' && counted('2001:0DB8:1:2::9') === '2001:db8:1:2' && counted('2001:db8::1') === '2001:db8:0:0' && counted('::1') === '0:0:0:0' && counted(null) === 'nobody', 'a household counts as one, whatever address it takes');
  const ask = (env) => worker.fetch(new Request('https://x.example/report', { method: 'POST', headers: { Origin: PAGE }, body: JSON.stringify(GOOD) }), { OPEN: '1', ORIGINS: `https://a.example, ${PAGE}`, ...env });
  check((await ask({ OPEN: '0' })).status === 503 && (await ask({ ORIGINS: '' })).status === 403, 'the switch shuts it; without a page in the settings nobody may send'); check((await ask({ DB: { prepare() { throw new Error('full'); } } })).status === 503, 'a database that is away: a plain 503');
  let asked = 0; const long = (headers, body) => worker.fetch(new Request('https://x.example/report', { method: 'POST', headers: { Origin: PAGE, ...headers }, body, duplex: 'half' }), { OPEN: '1', ORIGINS: PAGE }), endless = () => new ReadableStream({ pull(s) { asked++; s.enqueue(new Uint8Array(4000).fill(32)); } }, { highWaterMark: 0 });
  check((await long({}, endless())).status === 413 && asked === 5, 'a body without an end is read no further than allowed', `${asked} pieces of 4000`); asked = 0; check((await long({ 'Content-Length': '99999999' }, endless())).status === 413 && asked === 0, 'one that says it is too long not at all');
}

// ---- the real one
const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_LOG_PATH: path.join(TMP, 'log'), NO_COLOR: '1' }, BIN = ['--no-install', 'wrangler'], LEFT = path.join(HOME, '.wrangler'), had = fs.existsSync(LEFT); // (npx: the repository's own wrangler, or the computer's)
for (const k of Object.keys(env)) if (/^(CLOUDFLARE|CF)_/.test(k)) delete env[k]; // nothing here may speak for an account
let dev = null, log = ''; const stop = () => { if (!dev) return; try { process.kill(-dev.pid, 'SIGTERM'); } catch { /* gone */ } dev = null; };
const tidy = () => { stop(); fs.rmSync(TMP, { recursive: true, force: true }); if (!had) fs.rmSync(LEFT, { recursive: true, force: true }); }; process.on('exit', tidy); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));
const freePort = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });
/** wrangler dev, until it answers. An older wrangler than the settings' date names its own newest: then with that one. */
async function start(port, ...more) {
  log = ''; const own = dev = spawn('npx', [...BIN, 'dev', '-c', CONFIG, '--local', '--ip', '127.0.0.1', '--port', port, '--persist-to', TMP, '--test-scheduled', '--show-interactive-dev-session=false', '--var', `ORIGINS:${PAGE}`, ...more], { cwd: ROOT, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let over = false; own.on('close', () => { over = true; }); for (const s of [own.stdout, own.stderr]) s.on('data', (d) => { log += d; });
  for (let i = 0, last = false; i < 200 && !last; i++) {
    last = over; const old = /newest date supported by this server binary is "([\d-]+)"/.exec(log)?.[1]; if (old && !more.length) { stop(); await wait(300); console.log(`  (this wrangler is older than the settings: run with the runtime of ${old})`); return start(port, '--compatibility-date', old); }
    if (/Ready on/.test(log)) return true; await wait(100);
  }
  return false;
}
console.log('the server');
server: {
  const sql = spawnSync('npx', [...BIN, 'd1', 'execute', 'busimulator-reports', '--local', '--persist-to', TMP, '-c', CONFIG, '--file', path.join(HOME, 'schema.sql')], { cwd: ROOT, env, encoding: 'utf8' }); check(sql.status === 0, 'the schema goes into an empty database', sql.status ? `${(sql.stderr || sql.stdout).slice(-400)}; is wrangler installed? npm install` : ''); if (sql.status) break server;
  const port = await freePort(), up = await start(port); check(up, 'it runs'); if (!up) { console.log(log.slice(-1500)); break server; }
  const url = `http://127.0.0.1:${port}/report`, dir = path.join(TMP, 'v3/d1/miniflare-D1DatabaseObject'), db = new DatabaseSync(path.join(dir, fs.readdirSync(dir).find((f) => f.endsWith('.sqlite') && f !== 'metadata.sqlite'))); db.exec('PRAGMA busy_timeout = 3000');
  const row = (id) => db.prepare('SELECT * FROM reports WHERE id = ?').get(id), rows = () => db.prepare('SELECT count(*) AS n FROM reports').get().n, today = () => new Date().toISOString().slice(0, 10), counts = () => db.prepare('SELECT n FROM days WHERE day = ?').get(today())?.n ?? 0;
  let who = 1; const ip = () => `198.51.100.${who}`, AGENT = 'Mozilla/5.0 (Secret; agent) Nobody/1';
  const send = async (body, { headers = {}, method = 'POST', to = url, ...o } = {}) => { const r = await fetch(to, { method, headers: { Origin: PAGE, 'User-Agent': AGENT, 'CF-Connecting-IP': ip(), ...headers }, body: typeof body === 'string' || body instanceof Uint8Array || body instanceof ReadableStream || body === undefined ? body : JSON.stringify(body), ...o }); const text = await r.text(); return { status: r.status, text, headers: r.headers }; };
  const from = Date.now(), first = await send(GOOD), a = row(GOOD.id);
  check(first.status === 204 && first.text === '' && first.headers.get('Cache-Control') === 'no-store', 'a good report: 204'); check(a.at >= from - 5 && a.at <= Date.now() + 5 && a.visit === VISIT && a.kind === 'freeze' && a.ms === 3000 && a.over === 0 && a.x === 95 && a.z === -13 && a.fps === 31.5 && a.playing === 1 && a.bot === 0 && a.alike === 'freeze: after: loaded dusk' && JSON.parse(a.more).steps.length === 2, 'and it is in the database, with the server\'s time');
  await wait(20); await send({ ...GOOD, ms: 12000, what: 'something else', at: 5, steps: [[9, 'later']] }); const b = row(GOOD.id); check(rows() === 1 && b.ms === 12000 && b.over === 0 && b.at === a.at && b.what === a.what && b.alike === a.alike && JSON.parse(b.more).steps[0][1] === 'later', 'the same one again: longer; when and what stay');
  await send({ ...GOOD, ms: 15000, over: true }); await send({ ...GOOD, ms: 4000, over: false }); const c = row(GOOD.id); check(c.ms === 15000 && c.over === 1, 'over stays over, and the longest counts, in whatever order they come'); await send({ ...GOOD, kind: 'error', ms: 99000 }); await send({ ...GOOD, visit: 'another-visit', ms: 99000 }); check(row(GOOD.id).ms === 15000 && rows() === 1, 'another kind, or another visit, changes nothing of it');
  for (const [i, kind] of KINDS.entries()) await send({ id: `kind-${i}-xxxxxxxx`, kind }); check(rows() === 1 + KINDS.length, 'every kind, with nothing but an id'); check(row('kind-0-xxxxxxxx').ms === null && row('kind-0-xxxxxxxx').visit === null, 'what is not known stays open');

  who = 2; const was = rows(), n = counts(), status = async (...l) => (await send(...l)).status;
  check(await status(GOOD, { to: url.replace('/report', '/') }) === 404 && await status(GOOD, { to: `${url}/` }) === 404 && await status(GOOD, { to: `${url}?a=1` }) === 404, 'another address: 404'); check(await status(undefined, { method: 'GET' }) === 405 && await status(GOOD, { method: 'PUT' }) === 405 && await status(undefined, { method: 'OPTIONS' }) === 405, 'another way of asking: 405');
  check(await status(GOOD, { headers: { Origin: 'https://campus.proto.boston' } }) === 403 && await status(GOOD, { headers: { Origin: '' } }) === 403 && await status(GOOD, { headers: { Origin: 'null' } }) === 403 && await status(GOOD, { headers: { Origin: `${PAGE}.evil.example` } }) === 403, 'another page, or none: 403 (the real site too, here: the settings decide)');
  check(await status('x'.repeat(16_001)) === 413 && await status('é'.repeat(8001)) === 413, 'too long: 413, counted in bytes');
  check((await Promise.all(['', 'x', '{', 'null', '[]', '"a"', '7', '[['.repeat(7000), '{"kind":"freeze"}', new Uint8Array([255, 254, 0, 1])].map((v) => status(v)))).every((v) => v === 400), 'no JSON, or no report: 400'); check(rows() === was && counts() === n, 'and nothing of all that is written down, or counted against the day');

  who = 3; const evil = { id: 'evil-evil-evil', visit: 'evil-visit', kind: 'error', what: `'); DROP TABLE reports; -- " \\ \0 \ud800 😀 /play?code=SECRET1 a@secret2.example ${ip()} ${AGENT}`, stack: `at f (https://campus.proto.boston/play?code=SECRET1#SECRET1:10:5)\nat g (/assets/play-AbCd1234.js?SECRET1:1:2)`, place: '<script>alert(1)</script>', stage: '__proto__', browser: AGENT, system: AGENT, version: AGENT.slice(0, 30), steps: [[1, 'joined /play#SECRET1']], __proto__: { a: 1 }, ip: ip(), agent: AGENT, extra: 'SECRET1' };
  check(await status(evil) === 204, 'a hostile one is kept as words'); const e = row(evil.id); check(rows() === was + 1 && e.what.startsWith("'); DROP TABLE reports; -- \" \\") && JSON.parse(e.more).stack === 'at f (https://campus.proto.boston/play:10:5)\nat g (/assets/play-AbCd1234.js:1:2)', 'nothing of it is carried out', JSON.stringify(e.what));
  check(await status({ ...GOOD, id: 'long-long-long', what: 'w'.repeat(3000), stack: 's'.repeat(5000), gpu: 'g'.repeat(900), place: 'p'.repeat(900), steps: Array.from({ length: 200 }, (_, i) => [i, 't'.repeat(10)]) }) === 204, 'a long one'); const l = row('long-long-long'); check(l.what.length === 300 && l.gpu.length === 120 && l.place.length === 60 && l.alike.length === 200 && JSON.parse(l.more).stack.length === 2000 && JSON.parse(l.more).steps.length === 25 && JSON.parse(l.more).steps[24][0] === 199, 'is cut, and the last steps stay');
  const all = JSON.stringify(['reports', 'days'].map((t) => db.prepare(`SELECT * FROM ${t}`).all())); check(!/SECRET1|secret2|198\.51\.100|Mozilla|Nobody/.test(all), 'nothing of who sent is in the database'); check(!/SECRET1|secret2|198\.51\.100|Mozilla|Nobody/.test(log), 'or in the log');

  who = 4; let at = 0; for (let i = 1; i <= 62 && !at; i++) if (await status('x') === 429) at = i; check(at >= 31 && at <= 61, 'from one address 30 in a minute, then 429', `the first at ${at}`); who = 5; check(await status('x') === 400, 'another address still may');
  who = 6; const m = rows(); db.prepare('INSERT INTO days VALUES (?, 2998) ON CONFLICT (day) DO UPDATE SET n = 2998').run(today()); const day = [1, 2, 3, 4].map((i) => ({ ...GOOD, id: `of-today-${i}` })), got = []; for (const r of day) got.push(await status(r)); check(got.join() === '204,204,429,429' && rows() === m + 2 && counts() === 3000, 'the day is full after 3000, and nothing is written any more', got.join());

  const old = db.prepare('INSERT INTO reports (id, at, kind, alike) VALUES (?, ?, ?, ?)'), now = Date.now(); old.run('ninety-one-days', now - 91 * DAY, 'error', 'x'); old.run('eighty-nine-days', now - 89 * DAY, 'error', 'x'); db.prepare('INSERT INTO days VALUES (?, 1), (?, 1)').run(new Date(now - 92 * DAY).toISOString().slice(0, 10), new Date(now - 80 * DAY).toISOString().slice(0, 10)); const k = rows();
  const clean = async () => { const r = await fetch(`http://127.0.0.1:${port}/cdn-cgi/handler/scheduled`); await r.text(); return r.status; }; check(await clean() === 200 && !row('ninety-one-days') && row('eighty-nine-days') && rows() === k - 1 && db.prepare('SELECT count(*) AS n FROM days').get().n === 2, 'the daily cleaning takes what is over 90 days old, and only that');
  db.exec(`WITH RECURSIVE c(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM c WHERE i < 30000) INSERT INTO reports (id, at, kind, alike, bot) SELECT 'filler-' || i, ${now - 30 * DAY} + i, 'stall', 'filler', 1 FROM c`); await clean(); check(rows() === 30_000 && !row('eighty-nine-days') && !row('filler-1') && row('filler-30000') && row(GOOD.id), 'and never more than 30,000 are kept, the newest'); db.exec("DELETE FROM reports WHERE alike = 'filler'");
  check(!/uncaught|exception|\b500\b/i.test(log), 'no fault of its own in all that');
  // (last: what is broken off here makes wrangler's own door complain in the log)
  who = 7; const pieces = (size) => { let n = 0; return new ReadableStream({ pull(s) { if (n++ * 4000 >= size) s.close(); else s.enqueue(new Uint8Array(4000).fill(32)); } }); }, before = rows(); check(await status(pieces(8000), { duplex: 'half' }) === 400 && await status(pieces(2e6), { duplex: 'half' }).catch(() => 0) !== 204, 'a body in pieces, without a length: read, and refused when it is long');
  const raw = (length, body) => new Promise((ok) => { let got = ''; const s = net.connect(port, '127.0.0.1', () => s.write(`POST /report HTTP/1.1\r\nHost: x\r\nOrigin: ${PAGE}\r\nCF-Connecting-IP: ${ip()}\r\nContent-Length: ${length}\r\nConnection: close\r\n\r\n${body}`)); s.on('data', (d) => { got += d; }); s.on('error', () => ok(got)); s.on('close', () => ok(got)); setTimeout(() => s.destroy(), 800); });
  const lies = JSON.stringify({ ...GOOD, id: 'lies-about-its-length' }); check(/^HTTP\/1.1 400/.test(await raw(10, lies)) && !/ 204/.test(await raw(lies.length + 500, lies)) && !/ 204/.test(await raw(99_999_999, lies)) && !row('lies-about-its-length') && rows() === before, 'a length that is a lie gets nothing in');
  check(await status('x') === 400, 'and it goes on as if nothing had been'); stop(); await wait(500); db.close();

  console.log('the reader, through wrangler'); // (its own process, as it is used)
  const read = (...l) => { const r = spawnSync(process.execPath, [path.join(ROOT, 'tools/reports.mjs'), '--local', TMP, ...l], { env, encoding: 'utf8' }); return { code: r.status, out: r.stdout, err: r.stderr }; };
  const list = read('--json'), g = JSON.parse(list.out || '[]'); check(list.code === 0 && g[0]?.alike === 'freeze: after: loaded dusk' && g[0].times === 3 && g[0].worst === 15000, 'the list', list.err || `${g.length} groups`); const one = read(GOOD.id.slice(0, 8)); check(one.code === 0 && /15000 \(15\.0 s\)/.test(one.out) && /loaded dusk/.test(one.out), 'one report by the first letters of its id', one.err); check(read('not-there-at-all').code === 1, 'one that is not there');
  const none = spawnSync(process.execPath, [path.join(ROOT, 'tools/reports.mjs')], { env, encoding: 'utf8' }); check(none.status === 1 && /^CLOUDFLARE_ACCOUNT_ID is not set: .*\n$/.test(none.stderr), 'without an account it says in one line what to set');
}

console.log('the reader');
{
  const now = Date.UTC(2027, 0, 5), r = (id, o) => ({ id, at: now - 3_600_000, visit: 'v1', kind: 'error', what: 'x 1', alike: 'error: x #', ms: null, version: 'aaaaaaa', chip: null, gpu: 'G', system: 'Linux', browser: 'Chrome 140', ...o }), freeze = { kind: 'freeze', what: 'f', alike: 'freeze: f' };
  const rows = [r('1'), r('2', { what: 'x 2', version: 'bbbbbbb' }), r('3', { at: now - 5 * DAY }), r('4', { ...freeze, ms: 5000, visit: 'v2', at: now - 2 * DAY }), r('5', { ...freeze, ms: 130_000, visit: 'v3', at: now - 3 * DAY, chip: 'intel' })], g = grouped(rows);
  check(g.length === 2 && g[0].kind === 'freeze' && g[0].visits === 2 && g[0].worst === 130_000 && g[1].times === 3 && g[1].visits === 1, 'what met more visits comes before what came more often in one'); check(grouped(rows, { newest: true })[0].kind === 'error', 'or the newest first'); check(grouped([]).length === 0, 'none');
  const t = groupText(g[1], 2, now); check(t.includes('2  error: x 1') && t.includes('3 times, 1 visit, last 60 min ago') === false && /3 times, 1 visit, last 1 h ago/.test(t) && /versions: aaaaaaa \(2\), bbbbbbb/.test(t) && /chips: G \(3\)/.test(t), 'a group in words', t.split('\n')[1].trim()); check(picked(g, '2')[0] === g[1] && picked(g, 'FREEZE')[0] === g[0] && !picked(g, '9').length && !picked(g, 'nothing').length, 'picked by number or words'); check(long(900) === '900 ms' && long(4200) === '4.2 s' && long(600_000) === '10 min', 'lengths');
  check(!/[\x1b\x07\u202e]/.test(oneText({ ...r('1'), what: 'a\x1b[2J\u202e', more: JSON.stringify({ steps: [[1, '\x07b']], stack: 'c\x1b' }) })) && oneText({ ...r('1'), more: 'broken' }).includes('error: x 1') && plain('a\nb') === 'a\nb', 'nothing steers the terminal, and a broken one is shown');
  check(quoted("a'b\0") === "'a''b'" && throws(() => oneSql("x' OR '1'='1")) && throws(() => oneSql('abc')) && oneSql('abcdefgh').includes("= 'abcdefgh'") && !/bot/.test(listSql({ days: 1, bots: true }, now).split('WHERE')[1]) && listSql({ days: 1 }, now).includes(`at >= ${now - DAY} AND coalesce(bot, 0) = 0`), 'what goes into SQL'); check(wranglerArgs('S').includes('--remote') && !wranglerArgs('S', '/x').includes('--remote') && wranglerArgs('S').at(-1) === 'S', 'remote, or local');
  check(throws(() => options(['--days', "1; DROP"])) && throws(() => options(['--what'])) && throws(() => options(['--group'])) && throws(() => options(['--dist', 'x'])) && options(['--group', '--new']).group === '--new' && options(['abcd', '--json']).id === 'abcd', 'its words');
}
{ // a real script, minified with a map as the build does, broken on purpose
  const source = `const words = { deep: null };\nexport function outer(n) {\n  const twice = n * 2;\n  return inner(twice);\n}\nfunction inner(much) {\n  if (much > 3) return words.deep.broken;\n  return much;\n}\n`, dist = path.join(TMP, 'dist'), name = 'thing-AbCd_123.js'; fs.mkdirSync(path.join(dist, 'assets'), { recursive: true });
  const { code, map } = await transformWithEsbuild(source, '../../src/thing.js', { minify: true, sourcemap: true, sourcefile: '../../src/thing.js' }); fs.writeFileSync(path.join(dist, 'assets', name), code); fs.writeFileSync(path.join(dist, 'assets', `${name}.map`), JSON.stringify({ ...map, sources: ['../../src/thing.js'] })); fs.writeFileSync(path.join(dist, 'package.json'), '{"type":"module"}');
  let stack = ''; try { (await import(pathToFileURL(path.join(dist, 'assets', name)))).outer(5); } catch (e) { stack = e.stack.split('\n').slice(0, 3).join('\n').replaceAll(pathToFileURL(dist).href, ''); }
  const mapOf = mapsIn(dist), lines = resolved(stack, mapOf); check(lines.length === 3 && /src\/thing\.js:7:\d+/.test(lines[1]) && lines[1].includes('return words.deep.broken') && /src\/thing\.js:4:/.test(lines[2]) && lines[2].includes('return inner(twice)'), 'a stack of Chrome becomes lines of the source', lines[1].replace(/\s+/g, ' '));
  const [, line, column] = /:(\d+):(\d+)\)?$/.exec(stack.split('\n')[1]), fox = resolved(`o@/assets/${name}:${line}:${column}\n@/assets/other-12345678.js:1:5\no@/play:3:4`, mapOf); check(/^o@src\/thing\.js:7:/.test(fox[0]) && fox[1] === '@/assets/other-12345678.js:1:5' && fox[2] === 'o@/play:3:4', 'one of Firefox too; what no map knows stays as it is'); check(mapOf('../../../package.json') === null, 'and no name leads out of the folder');
}

console.log('the stamp');
{
  check(commitOf(ROOT, { WORKERS_CI_COMMIT_SHA: '778FE9DE00112233445566778899aabbccddeeff' }) === '778fe9de0' && commitOf(TMP, { WORKERS_CI_COMMIT_SHA: '"><script>' }) === 'unknown' && commitOf(TMP, {}) === 'unknown' && /^([\da-f]{9}|unknown)$/.test(commitOf(ROOT, {})), 'Cloudflare\'s word, else git\'s, else "unknown"');
  const s = stamp(), says = () => s.transformIndexHtml()[0].attrs; s.configResolved({ command: 'serve', root: ROOT }); const d = says().content; s.configResolved({ command: 'build', root: ROOT }); check(d === 'dev' && says().content !== 'dev' && says().name === 'build', '"dev" while it is being made');
}
console.log(bad ? `${bad} wrong` : 'all well'); process.exit(bad ? 1 : 0);

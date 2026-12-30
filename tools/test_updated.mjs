// Part of tools/test_loading.mjs: the site is updated under a page (src/updated.js, `anew` in play.html). A small server plays the site: play.html as it is, a
// few lines for the game, and 404 for what an update took away. In a Chromium without a window; nothing asks for the graphics.
// The 404 says "keep me for a day", as the live site's did on 30 December 2026: a page that asks in the usual way never sees the file.
//   before the player is in   the main script, a file it imports, a worker: the page is fetched anew and arrives; a download is asked for again; what never comes: a message, in the end
//   while playing             a late file: nobody is thrown out; the line with "Reload" comes only when the site really has another version
// node tools/test_updated.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const PAGE = fs.readFileSync('play.html', 'utf8'), MAIN = '<script type="module" src="/src/main.js"></script>';
const GAME = `import './chunk.js'; import '/src/file-names.js'; import { gone, playingNow } from '/src/updated.js';
await new Promise((ok, no) => { performance.clearResourceTimings(); performance.setResourceTimingBufferSize(0); const w = new Worker('/assets/worker.js', { type: 'module' }); w.onmessage = ok; w.onerror = (e) => { if (!(!e.message && gone('worker'))) no(new Error('worker: ' + e.message)); }; });
const r = await fetch('/data/file.bin'); if (!r.ok) throw new Error('file.bin');
window.G = { reloads: 0, late: () => import('/assets/late.js').catch(() => gone('late.js')) };
playingNow(() => { G.reloads++; }); __trouble.over = true; __trouble.hide();`;
const FILES = { '/src/ui.css': fs.readFileSync('src/ui.css', 'utf8'), '/assets/chunk.js': '', '/assets/worker.js': 'postMessage(1)', '/data/file.bin': 'x', '/assets/late.js': '', '/src/file-names.js': fs.readFileSync('src/file-names.js', 'utf8'), '/src/updated.js': fs.readFileSync('src/updated.js', 'utf8') };

export default async function updated() {
  const bin = fs.globSync(`${os.homedir()}/.cache/ms-playwright/chromium-*/chrome-linux*/chrome`).at(-1);
  if (!bin) { console.log('updated: left out, there is no Chromium'); return false; }
  const S = { version: 'a', missing: () => false, pages: 0 };
  const server = http.createServer((q, a) => {
    const p = new URL(q.url, 'http://x').pathname, say = (code, type, text) => { a.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); a.end(text); };
    if (p === '/play.html') { if (q.headers['sec-fetch-mode'] === 'navigate') S.pages++; return say(200, 'text/html', PAGE.replace(MAIN, `<script>globalThis.__FILE_NAMES__ = {};</script><script type="module" src="/assets/play-${S.version}.js"></script>`)); }
    if (S.missing(p)) { a.writeHead(404, { 'content-type': 'text/plain', 'cache-control': 'public, max-age=86400' }); return a.end('gone'); }
    if (p === `/assets/play-${S.version}.js`) return say(200, 'text/javascript', GAME);
    return p in FILES ? say(200, p.endsWith('.css') ? 'text/css' : 'text/javascript', FILES[p]) : say(404, 'text/plain', 'none');
  });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'updated-')), b = spawn(bin, ['--headless=new', `--user-data-dir=${home}`, '--remote-debugging-port=0', '--no-first-run', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });
  try {
    let page = null;
    for (let i = 0; i < 80 && !page; i++) { await wait(150); try { const port = fs.readFileSync(`${home}/DevToolsActivePort`, 'utf8').split('\n')[0]; page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch { /* not yet */ } }
    assert.ok(page, 'the browser did not start');
    const ws = new WebSocket(page.webSocketDebuggerUrl), asked = new Map(); let n = 0;
    await new Promise((r) => { ws.onopen = r; });
    ws.onmessage = (m) => { const d = JSON.parse(m.data); asked.get(d.id)?.(d.result); };
    const c = (method, params = {}) => new Promise((r) => { asked.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
    const ev = async (expression) => (await c('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }))?.result?.value;
    const until = async (what, seconds) => { for (let i = 0; i < seconds * 10; i++) { if (await ev(what)) return true; await wait(100); } return false; };
    const open = async (missing) => { S.pages = 0; S.missing = missing; await c('Page.navigate', { url: 'about:blank' }); await c('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/play.html?hour=13` }); };
    await c('Page.enable'); await c('Network.enable');

    for (const [name, file, times, pages] of [['main script', '/assets/play-a.js', 1, 2], ['main script, for a while', '/assets/play-a.js', 3, 2], ['imported file', '/assets/chunk.js', 1, 2], ['worker', '/assets/worker.js', 1, 2], ['download', '/data/file.bin', 2, 1]]) {
      await c('Network.clearBrowserCache'); let left = times;
      await open((p) => p === file && left-- > 0);
      assert.ok(await until('!!window.G', 15), `${name} gone: the page never recovered`);
      assert.equal(S.pages, pages, `${name} gone: fetched anew ${S.pages - 1} times`);
      assert.match(await ev('location.search'), /hour=13/, 'what the address asked for is lost');
    }
    const said = (what) => `!document.getElementById("loading-trouble").hidden && /${what}/.test(document.getElementById("loading-trouble").textContent)`;
    await open((p) => p === '/assets/play-a.js');
    assert.ok(await until(said('did not arrive'), 40), 'a script that never comes: no message');
    assert.equal(S.pages, 1, 'a script that never comes: this page with its message is left for one that is no better');
    await c('Network.clearBrowserCache'); await open((p) => p === '/assets/worker.js');
    assert.ok(await until(said('could not start: worker'), 40), 'a worker that never comes: no end');
    assert.equal(S.pages, 4, `a worker that never comes: ${S.pages} pages`); await wait(1500); assert.equal(S.pages, 4, 'it goes on for ever');
    await c('Network.clearBrowserCache');

    const seen = '!document.getElementById("updated").hidden';
    await open((p) => p === '/assets/late.js');
    assert.ok(await until('!!window.G', 10)); await ev('G.late()');
    assert.equal(await until(seen, 6), false, 'a late file is missing, but the site is the same: no word of an update');
    await open((p) => p === '/assets/late.js');
    assert.ok(await until('!!window.G', 10)); S.version = 'b'; await ev('G.late()');
    assert.ok(await until(seen, 8), 'a late file is gone after an update: nothing said');
    assert.equal(S.pages, 1, 'thrown out while playing');
    assert.equal(await ev('document.querySelector("#updated [data-do=reload]").click(), G.reloads'), 1);
    console.log('updated: a page recovers from files that an update took away, three times at most; while playing it only says so');
    ws.close();
    return true;
  } finally { b.kill(); await new Promise((r) => { b.exitCode === null && b.signalCode === null ? b.once('exit', r) : r(); }); server.close(); server.closeAllConnections(); fs.rmSync(home, { recursive: true, force: true, maxRetries: 5 }); }
}
if (process.argv[1]?.endsWith('test_updated.mjs')) await updated();

// Part of tools/test_loading.mjs: the menu of play.html and src/menu.js in a Chromium without a window, by its keys alone. The game itself is not
// loaded: src/main.js is replaced by a few lines with a player, a clock and a map that only count, so nothing asks for the graphics.
// Held: Tab opens and closes it in one press, Esc and Resume close it, the mouse is caught again only where it was before, no key reaches the game
// while it is open, the focus stays inside and comes back to where one was, stops only change with "Go there", and at every size nothing is cut off.
// node tools/menu_keys.mjs [folder]: also writes a picture of each page at each size there.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createServer } from 'vite';

const SIZES = [[1707, 900], [1707, 1067], [1512, 860], [360, 640], [768, 1024], [1024, 600], [1280, 720], [1366, 768], [1440, 900], [1920, 1080], [2560, 1600], [3440, 1440], [800, 400], [640, 360], [683, 384]]; // (the last two: 1280 x 720 and 1366 x 768 at 200 %)
const GAME = `
import { createMenu } from '/src/menu.js';
const G = window.G = { heard: [], locks: 0, went: 0, map: false, book: false };
const canvas = document.body.appendChild(document.createElement('canvas'));
const player = { yaw: 0, cameraYaw: 0, position: { x: 0, z: 0 }, radius: 0.3, characterName: 'student', release() {}, lock() { G.locks++; }, pose() {}, teleport() { G.went++; }, nextCharacter() {}, characterReady: true };
const spot = { x: 0, z: 0, yaw: 0 }, thing = (name) => { const el = document.getElementById(name) ?? document.body.appendChild(Object.assign(document.createElement('div'), { id: name, hidden: true })); return () => { G[name] = true; el.hidden = false; return { get isOpen() { return G[name]; } }; }; };
G.shut = (name) => { G[name] = false; document.getElementById(name).hidden = true; };
const menu = createMenu(new URLSearchParams());
menu.open({ player, collision: { spawn: spot, forPlayer: { findFree: (x, z) => ({ x, z }) } }, bodies: { count: 0 }, clock: { hours: 13, setHours(h) { this.hours = h; } }, quality: { name: 'high' }, setQuality(n) { G.quality = n; }, camera: { clearViewOffset() {} } });
G.play = () => { document.getElementById('loading').hidden = true; menu.leave(); menu.play({ openProgress: thing('passport'), openMap: thing('overview') }); };
addEventListener('keydown', (e) => { if (!e.defaultPrevented) G.heard.push(e.code); });`;
const LAID = `(() => { const at = (s) => document.querySelector(s).getBoundingClientRect(), s = at('#sign'), k = at('#credit > span'), W = innerWidth, H = innerHeight, bad = [];
  for (const [n, r] of [['sign', s], ['credits', k]]) if (r.left < 0 || r.top < 0 || r.right > W + 0.5 || r.bottom > H + 0.5) bad.push(n + ' cut off');
  if (k.left < s.right - 0.5 && k.right > s.left + 0.5 && k.top < s.bottom - 0.5 && k.bottom > s.top + 0.5) bad.push('credits over the sign');
  for (const e of document.querySelectorAll('#sign *')) if (e.getClientRects().length && !e.closest('svg, .heard, #loading-bar') && getComputedStyle(e).display !== 'inline' && e.scrollWidth > e.clientWidth + 1) bad.push('too wide: ' + (e.id || e.className || e.tagName));
  return { bad, w: s.width / W, h: s.height / H }; })()`;

export default async function menuKeys(folder = '') {
  const bin = fs.globSync(`${os.homedir()}/.cache/ms-playwright/chromium-*/chrome-linux*/chrome`).at(-1);
  if (!bin) { console.log('menu keys: left out, there is no Chromium'); return false; }
  const server = await createServer({ logLevel: 'error', server: { port: 5790, hmr: false }, plugins: [{ name: 'no-game', enforce: 'pre', load(id) { return /\/src\/main\.js/.test(id) ? GAME : null; } }] });
  await server.listen();
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'menu-keys-')), b = spawn(bin, ['--headless=new', `--user-data-dir=${home}`, '--remote-debugging-port=0', '--no-first-run', '--disable-gpu', '--disable-software-rasterizer', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
  const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
  try {
    let page = null;
    for (let i = 0; i < 80 && !page; i++) { await wait(150); try { const port = fs.readFileSync(`${home}/DevToolsActivePort`, 'utf8').split('\n')[0]; page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch { /* not there yet */ } }
    const ws = new WebSocket(page.webSocketDebuggerUrl), asked = new Map(), errors = []; let n = 0;
    await new Promise((r) => { ws.onopen = r; });
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description); asked.get(d.id)?.(d.result); };
    const c = (method, params = {}) => new Promise((r) => { asked.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
    const ev = async (expression) => { const r = await c('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
    const KEYS = { Tab: 9, Enter: 13, Escape: 27, ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39, KeyW: 87 };
    const press = async (code, modifiers = 0) => { const k = { code, key: code === 'KeyW' ? 'w' : code, windowsVirtualKeyCode: KEYS[code], modifiers, ...(code === 'Enter' ? { text: '\r' } : {}) }; await c('Input.dispatchKeyEvent', { type: 'keyDown', ...k }); await c('Input.dispatchKeyEvent', { type: 'keyUp', ...k }); };
    const on = () => ev('document.activeElement.dataset?.do || document.activeElement.dataset?.go || document.activeElement.value || document.activeElement.id || document.activeElement.tagName');
    const open = () => ev('!document.getElementById("loading").hidden'), at = () => ev('document.getElementById("loading").dataset.at');
    const sizes = async (name) => { for (const [width, height] of SIZES) {
      await c('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); await wait(40);
      const r = await ev(LAID); assert.deepEqual(r.bad, [], `${name} at ${width} x ${height}`);
      if (name === 'game' && width / height > 1.4 && width >= 1024) assert.ok(r.w <= 0.4 && r.h < 0.6, `in the game it takes ${r.w} x ${r.h} of ${width} x ${height}`);
      if (folder) fs.writeFileSync(path.join(folder, `${name}-${width}x${height}.jpg`), Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 85 })).data, 'base64'));
    } await c('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false }); };
    await c('Runtime.enable'); await c('Page.enable'); await c('Page.navigate', { url: `http://localhost:${server.httpServer.address().port}/play.html` });
    for (let i = 0; i < 100 && !(await ev('!!window.G?.play')); i++) await wait(100);
    await ev('document.fonts.ready.then(() => 1)');

    // before the game: the arrows go along the line, down to the times and Play; the pages by Enter and back by Esc, to the button one came from
    await sizes('start');
    await press('ArrowDown'); assert.equal(await on(), 'bu-east'); assert.ok(await ev('G.went') > 0, 'before playing the campus behind goes along');
    for (let i = 0; i < 3; i++) await press('ArrowDown');
    assert.equal(await on(), 'midday', 'below the last stop come the times');
    await press('ArrowDown'); assert.equal(await on(), 'load'); await press('ArrowDown'); assert.equal(await on(), 'settings');
    await press('Enter'); assert.equal(await at(), 'settings'); assert.equal(await on(), 'high'); await sizes('settings');
    await press('Escape'); assert.deepEqual([await at(), await on()], ['main', 'settings']);
    await press('ArrowDown'); await press('Enter'); assert.equal(await at(), 'controls'); await sizes('controls'); await press('Escape'); assert.equal(await on(), 'controls');
    await press('KeyW'); assert.equal(await at(), 'load'); await sizes('load'); await press('Escape');

    // in the game
    await ev('G.play(); G.heard.length = 0'); assert.equal(await open(), false);
    assert.ok(await ev('document.getElementById("menu-open").textContent.includes("Tab") && document.getElementById("menu-open").getClientRects().length > 0'));
    await press('Tab'); assert.equal(await open(), true); assert.equal(await on(), 'load', 'on Resume'); await sizes('game'); await ev('G.heard.length = 0');
    await press('KeyW'); await press('Tab', 8); assert.equal(await on(), 'controls', 'Shift and Tab go round inside');
    await press('Tab'); assert.equal(await open(), false); assert.deepEqual(await ev('G.heard'), [], 'no key gets through'); assert.equal(await ev('G.locks'), 0, 'who never had the mouse caught does not get it caught');
    await ev(`Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => document.querySelector('canvas') })`);
    await press('Tab'); await ev('delete document.pointerLockElement'); await press('Escape'); assert.deepEqual([await open(), await ev('G.locks')], [false, 1]);
    await press('Escape'); assert.equal(await open(), true, 'Esc opens it too'); await press('Enter'); assert.deepEqual([await open(), await ev('G.locks')], [false, 2]);
    // somewhere else: a wish until Enter; Esc leaves him where he is
    const went = await ev('G.went');
    await press('Tab'); for (let i = 0; i < 3; i++) await press('ArrowDown'); assert.equal(await on(), 'start'); await press('Enter'); assert.equal(await at(), 'start'); await sizes('goto');
    await press('ArrowDown'); await press('Escape'); assert.deepEqual([await at(), await on(), await ev('G.went')], ['main', 'start', went]);
    await press('Enter'); await press('ArrowUp'); await press('Enter'); assert.deepEqual([await open(), await ev('G.went')], [false, went + 1]);
    // the passport comes back to the menu, the map to the game; Tab does not open it over them
    await press('Tab'); await press('ArrowDown'); await press('Enter'); assert.deepEqual([await open(), await ev('G.passport')], [false, true]); await press('Tab'); assert.equal(await open(), false);
    await ev('G.shut("passport")'); await wait(250); assert.equal(await open(), true); await press('Escape');
    await press('Tab'); await press('ArrowDown'); await press('ArrowDown'); await press('Enter'); assert.equal(await ev('G.overview'), true); const locks = await ev('G.locks');
    await ev('G.shut("overview")'); await wait(250); assert.deepEqual([await open(), await ev('G.locks')], [false, locks + 1]);
    assert.deepEqual(errors, []);
    return true;
  } finally { const gone = new Promise((r) => { b.once('exit', r); }); b.kill('SIGKILL'); await gone; await server.close(); try { fs.rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* the system clears it */ } }
}
if (import.meta.filename === process.argv[1]) { const dir = process.argv[2] ?? ''; if (dir) fs.mkdirSync(dir, { recursive: true }); if (await menuKeys(dir)) console.log('menu keys: ok'); process.exit(0); }

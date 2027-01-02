// Part of tools/test_loading.mjs: the menu of play.html and src/menu.js in a Chromium without a window, by its keys alone. The game itself is not
// loaded: src/main.js is replaced by a few lines with a player, a clock and a map that only count, so nothing asks for the graphics.
// Held: Tab opens and closes it in one press, Esc and Resume close it, the mouse is caught again only where it was before, no key reaches the game
// while it is open, the focus stays inside and comes back to where one was, stops only change with "Go there", at every size nothing is cut off or lies over
// something else, every word has 4.5 : 1 over a white wall, and every switch for the sound, X and what the browser keeps say the same.
// node tools/menu_keys.mjs [folder]: also writes a picture of each page at each size there.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createServer } from 'vite';

const SIZES = [[1707, 900], [1707, 1067], [1512, 860], [360, 640], [768, 1024], [1024, 600], [1280, 720], [1280, 640], [1366, 768], [1440, 900], [1920, 1080], [2560, 1080], [2560, 1600], [3440, 1440], [800, 400], [640, 360], [683, 384]]; // (the last two: 1280 x 720 and 1366 x 768 at 200 %)
const GAME = `
import { createMenu } from '/src/menu.js';
import { createSoundSettings } from '/src/sound-settings.js';
createSoundSettings(); window.__trouble.mine = window.__trouble.over = true;
const G = window.G = { heard: [], locks: 0, went: 0, map: false, book: false };
const canvas = document.body.appendChild(document.createElement('canvas'));
const player = { yaw: 0, cameraYaw: 0, position: { x: 0, z: 0 }, radius: 0.3, characterName: 'student', release() {}, lock() { G.locks++; }, pose() {}, teleport() { G.went++; }, nextCharacter() {}, characterReady: true, firstPerson: false }; G.player = player;
const spot = { x: 0, z: 0, yaw: 0 }, thing = (name) => { const el = document.getElementById(name) ?? document.body.appendChild(Object.assign(document.createElement('div'), { id: name, hidden: true })); return () => { G[name] = true; el.hidden = false; return { get isOpen() { return G[name]; } }; }; };
G.shut = (name) => { G[name] = false; document.getElementById(name).hidden = true; };
const menu = createMenu(new URLSearchParams());
menu.open({ player, collision: { spawn: spot, forPlayer: { findFree: (x, z) => ({ x, z }) } }, bodies: { count: 0 }, clock: { hours: 13, setHours(h) { this.hours = h; } }, quality: { name: 'high' }, setQuality(n) { G.quality = n; }, camera: { clearViewOffset() {} } });
G.play = () => { document.getElementById('loading').hidden = true; menu.leave(); menu.play({ openProgress: thing('passport'), openMap: thing('overview'), openPhoto: thing('photo') }); };
addEventListener('keydown', (e) => { if (!e.defaultPrevented) G.heard.push(e.code); });`;
const LAID = `(() => { const W = innerWidth, H = innerHeight, bad = [], seen = (e) => e.getClientRects().length > 0, name = (e) => e.id || e.className || e.tagName;
  const parts = [...document.querySelectorAll('#sign h1, #sign h2, #sign .page:not(#menu-load) > .body, #menu-play, #menu-load, #menu-back, #credit > span, #no-keys')].filter(seen).map((e) => [name(e), e.getBoundingClientRect()]);
  for (const [n, r] of parts) if (r.left < 0 || r.top < 0 || r.right > W + 0.5 || r.bottom > H + 0.5) bad.push(n + ' cut off');
  for (const [n, r] of parts) for (const [m, q] of parts) if (n < m && q.left < r.right - 0.5 && q.right > r.left + 0.5 && q.top < r.bottom - 0.5 && q.bottom > r.top + 0.5) bad.push(n + ' over ' + m);
  for (const e of document.querySelectorAll('#sign *')) if (seen(e) && !e.matches('.page, #sign') && !e.closest('svg, .heard, #loading-bar') && getComputedStyle(e).display !== 'inline' && e.scrollWidth > e.clientWidth + 1) bad.push('too wide: ' + name(e));
  const words = [...document.querySelectorAll('#sign .page:not([hidden]) > .body > *')].filter(seen).map((e) => e.getBoundingClientRect()), b = [...document.querySelectorAll('#sign .page > .body')].find(seen);
  return { bad, scrolls: b ? b.scrollHeight - b.clientHeight : 0, w: Math.max(0, ...words.map((r) => r.right)) / W, h: words.length ? (Math.max(...words.map((r) => r.bottom)) - Math.min(...words.map((r) => r.top))) / H : 0 }; })()`;
/** The least contrast of the words as they lie over white: the page is drawn without its words, and under each the lightest pixel counts. */
const WORDS = (shot) => `(async () => { const img = new Image(); img.src = 'data:image/png;base64,${shot}'; await img.decode(); const k = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }), g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const lin = (v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4, lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); let least = [99, ''];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n; (n = walk.nextNode());) { const e = n.parentElement; if (!n.data.trim() || !e.closest('#sign, #credit') || e.closest('.heard, .off label') || !e.getClientRects().length) continue;
    const box = e.closest('.body')?.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(n); const c = e.dataset.was.match(/[0-9.]+/g).map(Number), a = c[3] ?? 1;
    for (const r of range.getClientRects()) { const x = Math.max(0, Math.floor(r.left)), y = Math.floor(r.top), w = Math.min(Math.ceil(r.width), k.width - x), h = Math.ceil(r.height); if (w < 1 || h < 1 || y < 0 || y + h > k.height || (box && (r.top < box.top || r.bottom > box.bottom))) continue;
      const d = g.getImageData(x, y, w, h).data; for (let i = 0; i < d.length; i += 4) { const A = lum(d[i], d[i + 1], d[i + 2]), B = lum(...[0, 1, 2].map((q) => c[q] * a + d[i + q] * (1 - a))), v = (Math.max(A, B) + 0.05) / (Math.min(A, B) + 0.05); if (v < least[0]) least = [v, n.data.trim().slice(0, 40)]; } } }
  return least; })()`;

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
    const KEYS = { Tab: 9, Enter: 13, Escape: 27, ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39, KeyW: 87, KeyX: 88, Space: 32 };
    const press = async (code, modifiers = 0) => { const k = { code, key: code === 'Space' ? ' ' : code.replace(/^Key(.)$/, (_, l) => l.toLowerCase()), windowsVirtualKeyCode: KEYS[code], modifiers, ...(code === 'Enter' ? { text: '\r' } : code === 'Space' ? { text: ' ' } : {}) }; await c('Input.dispatchKeyEvent', { type: 'keyDown', ...k }); await c('Input.dispatchKeyEvent', { type: 'keyUp', ...k }); };
    const on = () => ev('document.activeElement.dataset?.do || document.activeElement.dataset?.go || document.activeElement.value || document.activeElement.id || document.activeElement.tagName');
    const open = () => ev('!document.getElementById("loading").hidden'), at = () => ev('document.getElementById("loading").dataset.at');
    let worst = [99]; const faults = []; const sizes = async (name) => { for (const [width, height] of SIZES) {
      await c('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); await wait(40);
      const r = await ev(LAID); for (const b of r.bad) faults.push(`${name} at ${width} x ${height}: ${b}`); if (folder && r.scrolls > 1) console.log(`  ${name} scrolls by ${r.scrolls} at ${width} x ${height}`);
      if (folder) fs.writeFileSync(path.join(folder, `${name}-${width}x${height}.jpg`), Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 85 })).data, 'base64'));
      await ev(`document.body.append(Object.assign(document.createElement('style'), { id: 'still', textContent: '*, *::before, *::after { transition: none !important; }' })); for (const e of document.querySelectorAll('#sign *, #credit, #credit *')) e.dataset.was = getComputedStyle(e).color; document.body.append(Object.assign(document.createElement('style'), { id: 'bare', textContent: '*, *::before, *::after { transition: none !important; outline: none !important; } #loading *, #credit, #credit * { color: transparent !important; } #menu-picture { filter: brightness(0) invert(1); animation: none !important; } body { background: #fff !important; }' })); new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))`);
      const bare = (await c('Page.captureScreenshot', { format: 'png' })).data; await ev('document.getElementById("bare").remove(); document.body.offsetWidth; document.getElementById("still").remove()');
      const least = await ev(WORDS(bare)); if (least[0] < worst[0]) worst = [...least, name, width, height]; if (least[0] < 4.5) faults.push(`  ${least[0].toFixed(2)} : 1  "${least[1]}"  ${name} at ${width} x ${height}`);
      if (name === 'game' && width / height > 1.4 && width >= 1024) assert.ok(r.w <= 0.4 && r.h < 0.6, `in the game it takes ${r.w} x ${r.h} of ${width} x ${height}`);
    } await c('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false }); };
    await c('Runtime.enable'); await c('Page.enable'); await c('Page.navigate', { url: `http://localhost:${server.httpServer.address().port}/play.html` });
    for (let i = 0; i < 100 && !(await ev('!!window.G?.play')); i++) await wait(100);
    await ev('document.fonts.ready.then(() => 1)');

    // before the game: the arrows go along the line, down to the times and Play; the pages by Enter and back by Esc, to the button one came from
    await sizes('start');
    await press('ArrowDown'); assert.equal(await on(), 'bu-east'); assert.ok(await ev('G.went') > 0, 'before playing the campus behind goes along');
    for (let i = 0; i < 3; i++) await press('ArrowDown');
    assert.equal(await on(), 'midday', 'below the last stop come the times');
    const sound = async () => { const l = await ev(`[...document.querySelectorAll('[data-sound]')].flatMap((b) => [b.getAttribute('role') + ' ' + b.getAttribute('aria-checked'), b.querySelector('[data-state]').textContent]).concat(String(JSON.parse(localStorage.getItem('busimulator.sound') ?? '{}').mute ?? false))`), off = l.at(-1) === 'true'; assert.deepEqual(l, [...Array(3).fill([`switch ${!off}`, off ? 'off' : 'on']).flat(), String(off)], 'all of them say the same'); return !off; };
    await press('ArrowDown'); assert.equal(await on(), 'settings'); await press('ArrowRight'); assert.equal(await on(), 'controls'); await press('ArrowRight'); assert.equal(await ev('"sound" in document.activeElement.dataset'), true);
    assert.equal(await sound(), true); await press('Space'); assert.equal(await sound(), false, 'Space turns it off'); await press('Enter'); assert.equal(await sound(), true, 'Enter turns it on'); assert.equal(await at(), 'main'); await press('KeyX'); assert.equal(await sound(), false);
    assert.ok(await ev('document.activeElement.getBoundingClientRect().height >= 2.39 * parseFloat(getComputedStyle(document.activeElement).fontSize)'), 'high enough to click');
    await press('ArrowDown'); assert.equal(await on(), 'load', 'Play after the choices'); await press('ArrowUp'); await press('ArrowLeft'); await press('ArrowLeft'); assert.equal(await on(), 'settings');
    await press('Enter'); assert.equal(await at(), 'settings'); assert.equal(await on(), 'high'); await sizes('settings');
    // the season: summer until somebody chooses; another one is kept at once and offers to load the campus again, the one that is there does not
    const season = () => ev(`[document.querySelector('#menu-season input:checked').value, localStorage.getItem('campus-season'), document.querySelector('#menu-season .go').getClientRects().length > 0, document.activeElement.name]`);
    await press('ArrowDown'); assert.deepEqual(await season(), ['summer', null, false, 'season'], 'below the graphics'); await press('ArrowRight'); await press('ArrowRight'); assert.deepEqual(await season(), ['winter', 'winter', true, 'season']);
    assert.ok(await ev(`document.querySelector('#menu-season .go').textContent === 'Load winter' && document.querySelector('#menu-season .go').getBoundingClientRect().height >= 2.39 * parseFloat(getComputedStyle(document.querySelector('#menu-season .go')).fontSize)`), 'high enough to click'); await sizes('season');
    await press('ArrowDown'); assert.equal(await ev('document.activeElement.className'), 'go', 'the button is the next below'); await press('ArrowUp'); await press('ArrowLeft'); await press('ArrowLeft'); assert.deepEqual(await season(), ['summer', 'summer', false, 'season']);
    await press('Escape'); assert.deepEqual([await at(), await on()], ['main', 'settings']);
    await press('ArrowDown'); await press('Enter'); assert.equal(await at(), 'controls'); for (const k of ['foot', 'car', 'air', 'bike', 'more']) { assert.equal(await on(), k, 'the arrows go along the chips'); assert.deepEqual(await ev(`[...document.querySelectorAll('#menu-keys dl')].filter((e) => e.getClientRects().length).map((e) => e.dataset.keys)`), [k], 'only its keys show'); await sizes(`controls, ${k}`); if (k !== 'more') await press('ArrowRight'); } await press('Escape'); assert.equal(await on(), 'controls');
    await press('KeyW'); assert.equal(await at(), 'load'); await sizes('load'); await press('Escape'); assert.equal(await on(), 'controls', 'back where one was');
    await press('ArrowUp'); await press('ArrowUp'); assert.equal(await on(), 'midday'); await press('Enter'); assert.equal(await at(), 'load', 'Enter plays from anywhere, and the same press does not go back'); await press('Escape');

    // in the game
    await ev('G.play(); G.heard.length = 0'); assert.equal(await open(), false);
    assert.ok(await ev('document.getElementById("menu-open").textContent.includes("Tab") && document.getElementById("menu-open").getClientRects().length > 0'));
    await press('Tab'); assert.equal(await open(), true); assert.equal(await on(), 'load', 'on Resume'); await sizes('game'); await ev('G.heard.length = 0');
    await press('KeyW'); await press('Tab', 8); assert.equal(await ev('"sound" in document.activeElement.dataset'), true, 'Shift and Tab go round inside'); assert.equal(await sound(), false, 'as it was left'); await press('KeyX'); assert.equal(await sound(), true, 'X in the menu'); await ev('G.heard.length = 0');
    await press('Tab'); assert.equal(await open(), false); assert.deepEqual(await ev('G.heard'), [], 'no key gets through'); assert.equal(await ev('G.locks'), 0, 'who never had the mouse caught does not get it caught');
    await ev(`Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => document.querySelector('canvas') })`);
    await press('Tab'); await ev('delete document.pointerLockElement'); await press('Escape'); assert.deepEqual([await open(), await ev('G.locks')], [false, 1]);
    await press('Escape'); assert.equal(await open(), true, 'Esc opens it too'); await press('Enter'); assert.deepEqual([await open(), await ev('G.locks')], [false, 2]);
    await press('KeyX'); assert.deepEqual(await ev(`[document.getElementById('notice').textContent, document.getElementById('notice').classList.contains('on')]`), ['Sound off', true], 'X in the game says so'); await press('KeyX'); assert.equal(await sound(), true);
    // first person: the switch says what is so, and is what V is for who has no keys
    const eyes = () => ev(`[G.player.firstPerson, document.getElementById('menu-eyes').getAttribute('aria-checked'), document.querySelector('#menu-eyes [data-state]').textContent]`);
    await press('Tab'); assert.deepEqual(await eyes(), [false, 'false', 'off']); await ev(`document.getElementById('menu-eyes').click()`); assert.deepEqual([await eyes(), await open()], [[true, 'true', 'on'], true], 'and the menu stays'); await press('Tab');
    await ev('G.player.firstPerson = false'); await press('Tab'); assert.deepEqual(await eyes(), [false, 'false', 'off'], 'changed by V meanwhile'); await press('Tab');
    // a bug: who writes has the keys to himself, and comes on and out by Tab, the arrows at the ends, and Esc
    const id = () => ev('document.activeElement.id'), noise = await sound();
    await press('Tab'); await ev(`document.querySelector('#menu-game [data-go="bug"]').focus()`); await press('Enter'); assert.deepEqual([await at(), await id()], ['bug', 'bug-what']); await sizes('bug'); await ev('G.heard.length = 0');
    for (const k of ['KeyW', 'KeyX', 'KeyM', 'Space']) await press(k); await c('Input.insertText', { text: 'wax' }); assert.deepEqual([await open(), await at(), await id(), await sound()], [true, 'bug', 'bug-what', noise], 'letters are letters'); assert.match(await ev(`document.getElementById('bug-what').value`), /wax$/);
    await press('ArrowDown'); assert.equal(await id(), 'bug-reach'); await press('Tab'); assert.equal(await id(), 'bug-send'); await press('ArrowUp'); assert.equal(await id(), 'bug-reach'); await press('Tab', 8); assert.equal(await id(), 'bug-what'); await press('Escape'); assert.deepEqual([await at(), await on()], ['main', 'bug']);
    assert.deepEqual(await ev('G.heard'), [], 'the game hears nothing of it'); await press('Tab'); assert.equal(await open(), false);
    // walking with a friend (src/together/page.js): not in the menu where there is no server for it; else before, alone and with seven others, by keys alone, and the focus stays while the list changes
    assert.ok(await ev(`document.querySelector('[data-go="together"]').hidden`), 'without a server the menu does not speak of it');
    await ev(`(async () => { await import('/src/together/together.css'); const { createPage } = await import('/src/together/page.js'), { nameOf } = await import('/src/together/names.js'); const did = G.did = []; G.door = { walk: null, canGo: true, across: () => true, invite: () => did.push('link'), leave: () => did.push('leave'), goTo: (f) => did.push('to ' + f.n) };
      G.friends = (n) => { G.door.walk = { state: 'here', me: { name: nameOf(1100) }, friends: Array.from({ length: n }, (_, i) => ({ n: i + 1, name: nameOf(i * 437), far: [24, 340, 1800, NaN, 90, 60, 2400][i], mode: [0, 0, 2, 0, 4, 1, 3][i], hidden: i === 1, here: true })), hide: (k) => did.push('hide ' + k) }; G.page.draw(); };
      document.querySelector('[data-go="together"]').hidden = false; G.page = createPage({ door: G.door }); })()`);
    const key = () => ev('document.activeElement.dataset.key ?? document.activeElement.id'), did = () => ev('G.did.join()');
    await press('Tab'); for (let i = 0; i < 6; i++) await press('ArrowDown'); assert.equal(await on(), 'together'); await sizes('game-friend'); await press('Enter'); assert.deepEqual([await at(), await key()], ['together', 'copy'], 'on the button for the link'); await sizes('friend-before'); await press('Enter'); assert.equal(await did(), 'link');
    await ev('G.friends(0)'); assert.equal(await key(), 'copy'); await sizes('friend-alone'); await ev('G.friends(7)'); assert.equal(await key(), 'copy', 'the focus stays'); await sizes('friends'); await press('ArrowDown'); assert.equal(await key(), 'leave'); await press('ArrowDown'); assert.equal(await key(), 'menu-back');
    for (let i = 0; i < 3; i++) await press('ArrowUp'); assert.match(await key(), /^(go|hide)7$/); await ev('G.friends(6)'); assert.ok(await ev('document.activeElement.closest("#menu-together") !== null'), 'somebody left: still inside'); await ev('G.door.walk = null; G.page.draw()'); assert.equal(await key(), 'copy'); await press('Escape'); assert.deepEqual([await at(), await on()], ['main', 'together']); await press('Escape'); await ev(`document.querySelector('[data-go="together"]').hidden = true`);
    // somewhere else: a wish until Enter; Esc leaves him where he is
    const went = await ev('G.went');
    await press('Tab'); for (let i = 0; i < 4; i++) await press('ArrowDown'); assert.equal(await on(), 'start'); await press('Enter'); assert.equal(await at(), 'start'); await sizes('goto');
    await press('ArrowDown'); await press('Escape'); assert.deepEqual([await at(), await on(), await ev('G.went')], ['main', 'start', went]);
    await press('Enter'); await press('ArrowUp'); await press('Enter'); assert.deepEqual([await open(), await ev('G.went')], [false, went + 1]);
    // the passport comes back to the menu, the map and the photo mode to the game; Tab does not open it over them
    await press('Tab'); await press('ArrowDown'); await press('Enter'); assert.deepEqual([await open(), await ev('G.passport')], [false, true]); await press('Tab'); assert.equal(await open(), false);
    await ev('G.shut("passport")'); await wait(250); assert.equal(await open(), true); await press('Escape');
    await press('Tab'); await press('ArrowDown'); await press('ArrowDown'); await press('Enter'); assert.equal(await ev('G.overview'), true); const locks = await ev('G.locks');
    await ev('G.shut("overview")'); await wait(250); assert.deepEqual([await open(), await ev('G.locks')], [false, locks + 1]);
    await press('Tab'); for (let i = 0; i < 3; i++) await press('ArrowDown'); await press('Enter'); assert.equal(await ev('G.photo'), true); await press('Tab'); assert.equal(await open(), false); await ev('G.shut("photo")'); await wait(250); assert.deepEqual([await open(), await ev('G.locks')], [false, locks + 2]);
    await press('KeyX'); await ev('window.G = null'); await c('Page.reload'); for (let i = 0; i < 100 && !(await ev('!!window.G?.play').catch(() => false)); i++) await wait(100); assert.equal(await sound(), false, 'off after a reload'); await press('KeyX');
    if (folder) console.log(`  the least contrast over white: ${worst[0].toFixed(2)} : 1 ("${worst[1]}", ${worst.slice(2).join(' ')})`);
    assert.deepEqual(faults, []); assert.deepEqual(errors, []);
    return true;
  } finally { const gone = new Promise((r) => { b.once('exit', r); }); b.kill('SIGKILL'); await gone; await server.close(); try { fs.rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* the system clears it */ } }
}
if (import.meta.filename === process.argv[1]) { const dir = process.argv[2] ?? ''; if (dir) fs.mkdirSync(dir, { recursive: true }); if (await menuKeys(dir)) console.log('menu keys: ok'); process.exit(0); }

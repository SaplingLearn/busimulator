// How much memory the game takes on which device, and the lighter start after a browser has ended the page (src/memory.js): node tools/test_memory.mjs
import { chosen, free, lastTime, memory, reached, roomOf, sparing, startLow, watch } from '../src/memory.js';
import { sweep } from '../src/sweep.js';

let bad = 0; const check = (ok, what) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1', mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const pixel = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36', windows = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
check(roomOf({ system: iphone, touches: 5 }) === 'least' && roomOf({ system: mac, touches: 5 }) === 'least', 'an iPhone, and an iPad that calls itself a Mac: least');
check(roomOf({ system: pixel, touches: 5, memory: 8 }) === 'short' && roomOf({ system: pixel, memory: 4 }) === 'least' && roomOf({ system: pixel }) === 'least', 'a phone with Android: short, with little memory or where nothing is said: least');
check(roomOf({ system: mac, touches: 0 }) === 'full' && roomOf({ system: windows, touches: 10, memory: 8 }) === 'full' && roomOf({ system: windows, memory: 4 }) === 'short' && roomOf({}) === 'full', 'a computer, with a touch screen or not: full, a small one: short');
check(roomOf({ system: windows, memory: 8, died: 9 }) === 'full' && !startLow({ system: windows, memory: 8, died: 9 }), 'a computer stays as it is, whatever the note says');
check(roomOf({ system: iphone, died: 1 }) === 'bare' && roomOf({ system: iphone, died: 9 }) === 'bare' && roomOf({ system: windows, memory: 8, died: 9 }) === 'full', 'after an end an iPhone starts with the barest world: Safari tries only once more');
check(!startLow({ system: iphone }) && startLow({ system: iphone, died: 1 }), 'an iPhone begins on its usual preset, after an end on the lowest');
check(roomOf({ system: pixel, memory: 8, died: 1 }) === 'least' && !startLow({ system: pixel, memory: 8, died: 1 }) && startLow({ system: pixel, memory: 8, died: 2 }), 'a large phone goes down a step at a time');

/** One browser: what it stores, and a page in it. */
const box = new Map(), store = { get: (k) => box.get(k) ?? null, set: (v, k) => box.set(k, v) };
function open(now) {
  const on = {}, hear = { addEventListener: (k, f) => { (on[k] ??= []).push(f); } }, page = { ...hear, visibilityState: 'visible' }, r = lastTime(store, now); watch(store, page, hear);
  return { ...r, hide() { page.visibilityState = 'hidden'; on.visibilitychange.forEach((f) => f()); }, show() { page.visibilityState = 'visible'; on.visibilitychange.forEach((f) => f()); }, leave() { on.pagehide.forEach((f) => f()); } };
}
const day = 86_400_000; let t = 1.8e12;
let p = open(t); check(p.died === 0 && !p.again, 'the first time: nothing'); p.leave();
p = open(t += 1000); check(p.died === 0, 'left and come back'); p.hide();
p = open(t += 1000); check(p.died === 0, 'ended while it was out of sight, as phones do with what is not used: no matter'); p.hide(); p.show();
p = open(t += 1000); check(p.died === 1 && p.again, 'ended in sight: once');
p = open(t += 1000); check(p.died === 2 && p.again, 'and again: twice'); p.leave();
p = open(t += day); check(p.died === 2 && !p.again, 'the next day it still starts light, and says nothing'); p.leave();
p = open(t += 31 * day); check(p.died === 0, 'after a month it is forgotten'); p.leave();
p = open(t += 1000); p = open(t += 1000); check(p.died === 1, 'ended once more'); chosen(store, t); p.leave(); p = open(t += 1000); check(p.died === 0 && !p.again, 'who chooses a preset himself gets it at the next start');
chosen(store, t); p = open(t += 1000); check(p.died === 1 && p.again, 'unless the page was ended with it'); p.leave();
{ const q = open(t += 1000); reached(store, 'forest'); const r = open(t += 1000); check(r.again && r.step === 'forest', 'and the next start knows how far it had come'); r.leave(); }
box.set('busimulator.open', '{broken'); p = open(t); check(p.died === 0 && !p.again, 'a note that cannot be read');
{ const none = { get: () => null, set: () => {} }, r = lastTime(none); check(r.died === 0 && !r.again, 'a browser that stores nothing'); }

{ const a = new Float32Array(100), b = new Float32Array(100), part = b.subarray(10, 20); free(a); free(part); free(null); check(a.length === 0 && b.length === 100, 'an array given back is empty, a view of a part is left alone'); }

{ // Safari is asked to look for what nobody uses: only it, and not all the time
  const real = WebAssembly.Memory; let made = 0; WebAssembly.Memory = class { constructor({ initial }) { made += initial; } };
  check(!sweep(0, 1000, windows) && !sweep(0, 1000, pixel) && made === 0, 'no other browser is swept');
  check(sweep(1000, 5000, iphone) && made === 6 && !sweep(1000, 5500, iphone) && sweep(1000, 6000, iphone) && made === 12, 'an iPhone is, with pauses');
  WebAssembly.Memory = class { constructor() { throw new RangeError('none'); } }; check(sweep(0, 9000, iphone), 'and nothing happens where there is no such memory to be had'); WebAssembly.Memory = real;
}

// ---- painted sheets
const canvas = (width, height) => ({ width, height, ownerDocument: { createElement: () => canvas(300, 150) }, getContext: () => ({ drawImage(c, x, y, w, h) { this.drawn = [c.width, c.height, w, h]; } }) });
{ const c = canvas(2048, 1810), s = sparing(c); check(s.image === c && !s.onUpdate && s.isCanvasTexture, 'full: a sheet as it is'); }
memory.room = 'short'; { const c = canvas(2048, 1810), s = sparing(c); s.onUpdate(); check(c.width === 0 && s.image.width === 2048 && s.image.height === 1810 && !s.onUpdate, 'short: the canvas goes once the card has it, its size stays known'); }
memory.room = 'least'; { const c = canvas(2048, 1810), s = sparing(c); check(s.image.width === 1024 && s.image.height === 905 && c.width === 0, 'least: half as wide'); const r = canvas(1024, 960); check(sparing(r, { whole: true }).image === r, 'but what is read'); }
console.log(bad ? `${bad} FAILED` : 'all fine'); process.exit(bad ? 1 : 0);

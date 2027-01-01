// How much memory the game may take. A phone's browser ends a page that takes too much and starts it anew, once; then it says that a
// problem occurred again and again. It tells nobody beforehand how much it is: an iPhone ends a page at some 1.5 GB, the graphics
// counted in, and the whole campus with everything near in its finest shape takes 2.
//
//   full    a computer: everything stays
//   short   what is only seen close by is on the graphics card only close by (src/stow.js)
//   least   the same, without the finest parts (src/close-later.js: 110 MB, and 14 MB less to fetch), pictures half as wide
//   bare    only after the browser has ended the page: no window frames and doors, no town round the map, no insides, the lowest preset.
//           Safari starts a page that it has ended anew once, and the second time it gives up: that one start has to succeed
//
// memory.room is set once, in src/main.js, before anything is made; whoever can do with less asks it. Pure but for sparing(): tools/test_memory.mjs.
//
// Nothing tells a page that it was ended either. So on phones a note is kept while the page is in sight (watch()); a page that is left, hidden or
// closed takes it away again. Who finds it at the start knows that the page before was ended in the middle of something: each time, the start is lighter.
import * as THREE from 'three';

export const ROOMS = ['full', 'short', 'least', 'bare'];
export const memory = { room: 'full' };
export const bare = () => memory.room === 'bare';
export const least = () => memory.room === 'least' || bare();

/** What this device has room for. An iPad calls itself a Mac, but Macs have no touch. memory: GB as the browser says, 8 at most; Safari and Firefox say nothing. */
export function roomOf({ system = '', touches = 0, memory: gb, died = 0 }) {
  const apple = /iPhone|iPod|iPad/.test(system) || (/Macintosh/.test(system) && touches > 1), phone = apple || /Android|Mobi/i.test(system);
  const at = apple || (phone && !(gb > 4)) ? 2 : phone || gb <= 4 ? 1 : 0;
  return ROOMS[Math.min(3, at + (at ? died : 0))];
}
/** Does it start with the lowest preset, whatever was chosen before? Only where `least` was not enough. */
export const startLow = (device) => roomOf(device) === 'bare';

const KEY = 'busimulator.open', KEEP = 30 * 86_400_000, READ = { died: 0, at: 0, open: false, step: '' };
/**
 * The note: { died: how often the page was ended, at: when last, open: it is in sight, step: how far it had come }. Returns { died, again, step }: how often, this time counted in; whether it was this time; where.
 * store: { get(key), set(value, key) }; now: ms. What is a month old is forgotten.
 */
export function lastTime(store, now = Date.now()) {
  let was = READ; try { was = { ...READ, ...JSON.parse(store.get(KEY)) }; } catch { /* nothing, or not ours */ }
  const old = now - was.at > KEEP, died = Math.min(9, (old ? 0 : was.died) + (was.open && !old ? 1 : 0));
  store.set(JSON.stringify({ died, at: died ? (was.open ? now : was.at) : now, open: false }), KEY);
  return { died, again: was.open && !old, step: String(was.step || '') };
}
/** He has chosen a preset himself: the next start takes it, unless the page is ended with it. */
export const chosen = (store, now = Date.now()) => { if (store.get(KEY)) store.set(JSON.stringify({ ...READ, at: now, open: true }), KEY); };
/** How far the start has come: the next one can say where this one was ended. */
export const reached = (store, step) => { try { const was = JSON.parse(store.get(KEY)); if (was) store.set(JSON.stringify({ ...was, step }), KEY); } catch { /* blocked storage */ } };
/** From now on the note says whether the page is in sight. */
export function watch(store, page = document, win = window) {
  const write = (open) => { try { store.set(JSON.stringify({ ...READ, ...JSON.parse(store.get(KEY)), open }), KEY); } catch { /* blocked storage */ } };
  const look = () => write(page.visibilityState !== 'hidden');
  page.addEventListener('visibilitychange', look); win.addEventListener('pagehide', () => write(false)); win.addEventListener('pageshow', look); look();
}

/**
 * Gives the memory of an array back now. Without this it goes when the browser next looks for what nobody uses, and while the world is put together that
 * was 150 MB late. Only for who has made the array and knows that nobody else reads it: it is empty afterwards. A view of a part of a buffer is left alone.
 */
export const free = (array) => { const b = array?.buffer; if (b instanceof ArrayBuffer && b.transfer && array.byteLength === b.byteLength) b.transfer(0); };
/** All arrays of a geometry. */
export const freeAll = (g) => { for (const a of Object.values(g.attributes)) free(a.array); free(g.index?.array); };

/**
 * The picture of a painted canvas. Where memory is short the canvas is let go once the graphics card has it, and where it is shortest it is half
 * as wide (whole: it stays as sharp as it is, for what is read).
 */
export function sparing(canvas, { whole = false } = {}) {
  let c = canvas;
  if (least() && !whole) { c = canvas.ownerDocument.createElement('canvas'); c.width = canvas.width >> 1; c.height = canvas.height >> 1; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(canvas, 0, 0, c.width, c.height); canvas.width = canvas.height = 0; }
  const t = new THREE.CanvasTexture(c);
  if (memory.room !== 'full') t.onUpdate = () => { t.onUpdate = null; t.image = { width: c.width, height: c.height }; c.width = c.height = 0; }; // (sent once: nobody paints on it later)
  return t;
}

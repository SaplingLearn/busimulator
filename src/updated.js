/* global __FILE_NAMES__ */
// The site is updated while a page is open or on its way: the files of the old version are gone at once, and whatever this page
// still asks for answers 404. In the built game every such name was there when it was built, so a 404 means just that.
//
//   if (gone('world/first.bin')) return;   a file or a worker's script answered 404. true: the page is about to be fetched anew
//                                          (before the player is in; play.html counts how often), so wait and do nothing more
//   playingNow(reload)                     the player is in: from now on nobody is thrown out. When the site really has another
//                                          version, a line says so and offers to reload; reload() keeps the place
const BUILT = typeof __FILE_NAMES__ !== 'undefined', PAUSE = 4000, AGAIN = 30_000; // ms: before one looks, and before one looks once more
const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
let reload = null, looking = false;
// The scripts of the workers: the browser may have kept that one was not there, and does not reliably list it among what failed. play.html asks for them past its store.
const workers = [];
if (BUILT && typeof document !== 'undefined' && typeof Worker !== 'undefined') globalThis.Worker = class extends Worker { constructor(url, how) { super(url, how); workers.push(String(url)); } };

export function gone(what) {
  if (!BUILT || typeof document === 'undefined') return false;
  if (!reload) return Boolean(window.__trouble?.anew(what, workers));
  look(what);
  return false;
}
export function playingNow(fn) { reload = fn; }

/** Has the site another version than this page? Its page names another script then. */
async function another() {
  const own = document.querySelector('script[type="module"][src]')?.src.split('/').pop();
  try { const r = await fetch(location.pathname, { cache: 'no-store' }); return Boolean(own && r.ok && !(await r.text()).includes(own)); } catch { return false; } // (no line: something else)
}
async function look(what) {
  if (looking) return;
  looking = true;
  await wait(PAUSE); // (in the middle of an update one may still get the old page)
  if (!(await another())) { await wait(AGAIN); looking = false; return; }
  console.warn(`[updated] ${what} is of an older version`);
  const box = document.getElementById('updated');
  box.hidden = false;
  box.querySelector('[data-do="reload"]').onclick = () => reload();
  box.querySelector('[data-do="later"]').onclick = () => { box.hidden = true; };
}

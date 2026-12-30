// A word typed while playing: `protoboston` lets the player fly, on the built page as well (src/player.js, FLYING), and takes
// off at once where he stands outdoors. Its letters are keys of the game too, so from the second right letter on they are kept
// from it; a P that turned out to be the first one is taken back by a P the other way round (Shift), which puts the puddles back as they were.
// Has to listen before src/passport-book.js does (both take the keys on their way down): src/main.js makes it first.
import { cue } from './sound-cue.js';
export const WORD = 'protoboston';
const PAUSE = 2000; // ms between two letters

export function createCheat({ player, target = globalThis, now = () => performance.now(), again = (e) => target.dispatchEvent(new KeyboardEvent('keydown', { code: e.code, key: e.key, shiftKey: !e.shiftKey, bubbles: true, cancelable: true })) }) {
  let n = 0, at = 0, first = null, own = false;
  target.addEventListener('keydown', (e) => {
    if (own || e.repeat && n < 2) return;
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '') && e.target.type !== 'radio') { n = 0; return; }
    const letter = e.key?.length === 1 ? e.key.toLowerCase() : '', t = now();
    if (e.repeat) { if (letter === WORD[n - 1]) e.stopImmediatePropagation(); return; } // (the last letter, held)
    if (n && t - at > PAUSE) n = 0;
    if (!letter) { if (!/^Shift/.test(e.code)) n = 0; return; }
    if (letter !== WORD[n]) { n = letter === WORD[0] ? 1 : 0; at = t; first = n ? e : null; return; }
    n++; at = t;
    if (n === 1) { first = e; return; }
    e.preventDefault(); e.stopImmediatePropagation();
    if (n === 2 && first?.code === 'KeyP') { own = true; try { again(first); } finally { own = false; } }
    if (n === WORD.length) { n = 0; player.canFly = true; cue('cheat'); player.takeOff(); }
  }, true);
}

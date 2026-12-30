// Keeps the pictures coming evenly. What makes walking people and passing cars look as if they lagged is not a low
// number of pictures but an uneven one: a picture that takes a little longer than the screen waits is shown a whole
// turn of the screen late, the next one is in time again, and everything that moves jerks. So a little less is drawn
// as soon as pictures come late, and more again when there has been time to spare for a while. Pure: tools/test_steady.mjs.
//
//   const steady = createSteady({ most: 60, halve: () => true });
//   steady.turn(now)            at every turn of the screen (requestAnimationFrame); true: draw a picture now
//   steady.drawn(workMs)        after it: how long the processor worked on it
//   steady.share, steady.ease   0.4 .. 1: how many of the preset's pixels to draw; 1, 0.8, 0.6: how far off the details reach
//   steady.changed              true after either changed, until the caller sets it back
//   steady.spent                true: nothing is left to take away, and pictures still come late
//   steady.found                [pixels, reach, turns] it has come to, to keep for the next start: createSteady({ from }); null while it tries something
//   steady.reset()              another preset, another window: begin at the top again
//
// A picture is drawn at every k-th turn of the screen and never in between: 60, 75, 90 a second on such screens, 60 on one
// of 120, 72 on 144, 55 on 165. Only when the least of everything is still too much, k goes up: 30 even ones look calmer
// than 40 uneven ones.
export const SHARES = [1, 0.82, 0.66, 0.53, 0.42], EASES = [1, 0.8, 0.6];
const WINDOW = 45, TRIAL = 12; // pictures judged together; so few are enough to see that trying more was wrong
const LONG = 2000, PAUSE = 400; // ms: pictures that take long are judged after this time, however few; a longer wait is a pause
const SETTLE = 20, START = 120; // pictures after a change, and after a new beginning, that say nothing
const LATE = 0.12, BAD = 0.5, FINE = 0.03; // share of late ones: too many; far too many; good
const CALM = 7, FIRST = 20_000, LONGEST = 320_000; // good windows before more is tried; ms before what failed is tried again, twice as long each time
const SLOWEST = 34;       // ms between pictures at the most
const USUAL = 1000 / 60;  // a screen is taken to turn 60 times a second until it shows that it turns faster
export function createSteady({ most = 60, halve = () => true, from = null } = {}) {
  let period = USUAL, known = false, k = 1, base = 1, last = -Infinity, before = -Infinity, seen = [], pixel = 0, near = 0, skip = START, good = 0, bad = 0, n = 0, late = 0, work = 0, time = 0, pauses = 0, trial = false, now = 0, gap = 0, times = new Map();
  const S = {
    changed: false, late: 0, spent: false,
    get found() { return trial ? null : [pixel, near, Math.max(1, Math.round(k / base))]; },
    get share() { return SHARES[pixel]; }, get ease() { return EASES[near]; }, get every() { return k; }, get period() { return period; },
    turn(t) {
      if (before > -Infinity) { const d = t - before; if (d > 2 && d < 50) learn(d); }
      before = now = t;
      if (known ? t - last < (k - 0.5) * period : t - last < 1000 / most - 2) return false;
      gap = t - last; last = t; return true;
    },
    drawn(ms) {
      if (gap < PAUSE) pauses = 0; else if (++pauses < 3) return; // the page was hidden, or something was loaded; several on end: a slow computer
      if (skip > 0) { skip -= Math.max(1, gap / USUAL); return; } // (so long in time, however few pictures that is)
      n++; work += ms; time += gap; if (gap > (k + 0.5) * period) late++;
      if (n >= WINDOW || time > LONG && n >= 3 || trial && n >= TRIAL && late > n * BAD) { S.late = late / n; judge(late / n, work / n); n = late = work = time = 0; }
    },
    reset() { pixel = near = good = bad = n = late = work = time = pauses = 0; trial = false; k = base; skip = START; S.spent = false; times.clear(); S.changed = true; },
  };
  /** How often the screen turns: the usual short gap. (One picture that takes long hides turns: only the shortest quarter counts.) */
  function learn(d) {
    seen.push(d); if (seen.length < 60) return;
    seen.sort((a, b) => a - b); const p = seen[Math.floor(seen.length * 0.2)]; seen = [];
    if (known && Math.abs(p - period) < period * 0.06) { period += (p - period) * 0.2; return; }
    if (known && p > period) return; // pictures that take long, no other screen
    known = true; period = Math.min(p, USUAL * 1.02); const more = k / base; base = Math.max(1, Math.floor(1000 / most / period + 0.34)); k = Math.max(base, Math.round(more * base));
  }
  const again = (what) => { const f = times.get(what); return !f || now - f.at > f.wait; };
  function failed(what) { const f = times.get(what); times.set(what, { at: now, wait: f ? Math.min(LONGEST, f.wait * 2) : FIRST }); }
  function judge(share, ms) {
    const tried = trial; trial = false;
    if (share > LATE) {
      good = 0; if (++bad < 2 && share < BAD) { trial = tried; return; }
      bad = 0; skip = SETTLE;
      if (tried) { const f = tried(); failed(f); return; } // back to what was good, no further
      const busy = ms > 0.6 * k * period; // it is the processor that is slow: fewer pixels would not help
      if (!busy && pixel < SHARES.length - 1) { failed(`p${pixel}`); pixel = Math.min(SHARES.length - 1, pixel + (share > BAD ? 2 : 1)); S.changed = true; }
      else if (near < EASES.length - 1) { failed(`n${near}`); near++; S.changed = true; }
      else if (halve() && (k + 1) * period <= SLOWEST + 1) { failed(`k${k}`); k++; }
      else if (busy && pixel < SHARES.length - 1) { failed(`p${pixel}`); pixel++; S.changed = true; }
      else S.spent = true;
      return;
    }
    bad = 0; if (share > FINE) { good = 0; return; }
    if (++good < CALM) return;
    if (k > base && again(`k${k - 1}`)) { k--; trial = () => `k${k++}`; }
    else if (near && again(`n${near - 1}`)) { near--; S.changed = true; trial = () => { S.changed = true; return `n${near++}`; }; }
    else if (pixel && again(`p${pixel - 1}`)) { pixel--; S.changed = true; trial = () => { S.changed = true; return `p${pixel++}`; }; }
    else return;
    good = 0; skip = SETTLE; S.spent = false;
  }
  if (Array.isArray(from) && from.length === 3 && from.every(Number.isInteger)) { // where it ended last time; what is spare is tried for as usual
    pixel = Math.min(SHARES.length - 1, Math.max(0, from[0])); near = Math.min(EASES.length - 1, Math.max(0, from[1])); if (halve() && from[2] > 1) k = 2;
    S.changed = pixel > 0 || near > 0;
  }
  return S;
}

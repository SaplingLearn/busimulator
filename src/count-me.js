// Counts that somebody plays, and never who (docs/crash-reports.md, "Counting"): "here" to our own server at the start, and every two minutes while the page is in sight.
// Whether he was counted before, today, this month or ever, only his own browser knows: it keeps the last day, and says yes or no. Nothing leads from one visit to the next,
// and the number of a visit here is not the one the crash reports carry. The switch of the crash reports in the settings is this one's too.
const KEY = 'busimulator.counted', EVERY = 120_000, AWAY = 600_000; // ms; who was away for longer, or plays past midnight, begins a new visit: the time between is not playing

const BOSTON = { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' };
/** The day in Boston, 2027-01-31: there the campus is, and there a day of the dashboard begins. */
export const dayOf = (t) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', BOSTON).formatToParts(t).map((x) => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}`; };
/** What is said of a visit, from the day that was kept (or null). Pure. */
export const firstOf = (kept, today) => { const was = /^\d{4}-\d\d-\d\d$/.test(kept ?? '') ? kept : null; return { day: was !== today, month: was?.slice(0, 7) !== today.slice(0, 7), ever: !was }; };

/** crash: createCrashWatch(); what(): { playing, chip, quality }. Never throws: nothing of this may harm the game. */
export function countMe({ crash, what, win = window, doc = document, now = Date.now, newId = () => win.crypto.randomUUID() }) {
  let visit = '', day = '', first = null, last = -Infinity, played = false, store = null;
  try { store = win.localStorage; } catch { /* blocked */ }
  const look = () => { try {
    if (!crash.on || doc.visibilityState === 'hidden') return;
    const t = now(), is = what(), begun = is.playing && !played; // (that he came further than the menu is said at once)
    if (t - last < EVERY - 1000 && t >= last && !begun) return;
    const today = dayOf(t);
    if (!visit || today !== day || t - last > AWAY || t < last) {
      let kept = null, keeps = false; try { kept = store.getItem(KEY); store.setItem(KEY, today); keeps = store.getItem(KEY) === today; } catch { /* a private window, perhaps */ }
      first = keeps ? firstOf(kept, today) : { day: false, month: false, ever: false }; // (a browser that keeps nothing would be new each time: it is counted as a visit only)
      visit = newId(); day = today;
    }
    last = t; played = !!is.playing;
    crash.tell({ kind: 'here', visit, first, ...is });
  } catch { /* then he is not counted */ } };
  win.setInterval(look, 15_000); doc.addEventListener('visibilitychange', look); look();
  return { look };
}

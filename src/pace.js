// Draws no more often than `most` pictures a second, however fast the screen is. Pure: tools/test_loading.mjs.
//
//   const due = createPace(60);  function tick(now) { if (!due(now)) { requestAnimationFrame(tick); return; } ... }
//
// A screen's moments are not exact, so one that comes up to EARLY ms before its time counts as in time; otherwise a 60 Hz
// screen would lose a picture now and then. On screens that are no multiple (75, 144 Hz) the average is kept.
const EARLY = 2, PULL = 0.1; // ms; how much of a difference below EARLY is taken over each time: a 60.05 Hz screen never runs ahead
export function createPace(most) {
  if (!(most > 0)) return () => true;
  const step = 1000 / most;
  let next = -Infinity;
  return (now) => {
    if (now < next - EARLY) return false;
    const late = now - next;
    next = late > step ? now + step : next + step + (Math.abs(late) < EARLY ? late * PULL : 0);
    return true;
  };
}

// Finds the quality this computer can hold, while nobody has chosen one. Pure: no DOM, no three.js, so that
// tools/test_auto_quality.mjs can play computers of every speed against it. src/main.js does what it says.
//
// Two handles: the preset (what is drawn) and, inside it, the number of pixels (STEPS, shares of the preset's cap).
// Fewer pixels come first, since hardly anybody misses a quarter of them; the next preset comes when that was not enough, or at once
// when it is far too slow. When all has been well for a while it tries a step more pixels; each time
// that fails it waits five times as long before the next try. It never goes up a preset (that shows, and people come and go).
//
//   const auto = createAutoQuality({ presets: ['low', 'medium', 'high', 'ultra'], start: 'high' });
//   auto.window({ ms, best, busy }) -> null, or { preset, scale, why }     every half second
//      ms    average time of a frame in that half second
//      best  the shortest one
//      busy  the world is still being made: single long frames say nothing then, only `best` counts
export const AUTO = {
  steps: [1, 0.72],       // share of the preset's pixels
  slow: 19.5,             // ms: over this it does not hold 60 pictures a second (a screen at 60 Hz: 16.7)
  bad: 45,                // ms: over this a preset goes at once
  patience: 3,            // windows in a row over `slow` before something is done; over `bad` two
  settle: 2,              // windows that do not count after a change, or after the start
  good: 17.6,             // ms: under this all is well ...
  again: 40,              // ... and after so many windows in a row it tries more pixels
};

export function createAutoQuality({ presets, start }) {
  let preset = presets.indexOf(start), step = 0, slow = 0, bad = 0, good = 0, settle = AUTO.settle, wait = AUTO.again, tried = false, off = false, first = 0;
  const now = (why) => { slow = bad = good = 0; settle = AUTO.settle; return { preset: presets[preset], scale: AUTO.steps[step], why }; };
  const regular30 = (ms, best) => Math.abs(ms - 33.35) < 1 && best > 31;
  return {
    get state() { return { preset: presets[preset], scale: AUTO.steps[step], off }; },
    window({ ms, best, busy = false }) {
      if (off) return null;
      if (settle > 0) { settle--; return null; }
      const t = busy ? best : ms;
      slow = t > AUTO.slow ? slow + 1 : 0; bad = t > AUTO.bad ? bad + 1 : 0;
      good = !busy && ms < AUTO.good ? good + 1 : 0;
      if (bad >= 2 && preset > 0) { first ||= t; tried = false; preset--; step = 0; wait = AUTO.again; return now(`${t.toFixed(0)} ms a frame`); }
      if (slow >= AUTO.patience) {
        first ||= t;
        if (tried) { tried = false; wait *= 5; } // the step up was too much
        if (step < AUTO.steps.length - 1) { step++; return now(`${t.toFixed(0)} ms a frame`); }
        if (preset > 0) { preset--; step = 0; wait = AUTO.again; return now(`${t.toFixed(0)} ms a frame`); }
        // Nothing left to take away and still exactly 30 a second, as at the beginning: the browser holds it there
        // (saving the battery). Then all of it was for nothing: back to the start, and leave it.
        off = true;
        if (regular30(t, best) && regular30(first, first)) { preset = presets.indexOf(start); step = 0; return now('the browser keeps to 30 frames a second'); }
        return null;
      }
      if (good >= wait) {
        good = 0; tried = false;
        if (step > 0) { step--; tried = true; return now('there is room'); }
      }
      return null;
    },
  };
}

/** Graphics built into the processor, by the name the browser gives: these start one preset lower. Apple's own chips are quick enough. */
export const weakGraphics = (name) => /Intel(?!.*\bArc\b)|UHD|\bIris\b|HD Graphics|Radeon(\(TM\))? (Graphics|Vega \d+ Graphics|R\d Graphics)|Mali|Adreno|PowerVR/i.test(name) && !/NVIDIA|GeForce|Radeon(\(TM\))? (RX|Pro)/i.test(name);

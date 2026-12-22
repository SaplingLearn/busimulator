# Crew network: state when the crews were held (2026-12-22, about 22:00 UTC)

Second round: block A (signals' look) and block L (markings) of `JOBS.md`, plus the city's signals and
stops. The code is at a40fe3a on `realism/network`; the first round is in `network.md`. All eight suites passed on this
state (run side by side), `check_streets.mjs` says all good for the eight parts, the build passes.

## Done

- **Signals.** `src/signal-shapes.js` says where every pole, arm, head, plate and button is, taken from the
  baked data; `src/signal-hardware.js` (far) and the parts (close) both read it. Parts: `mast_arms`,
  `signal_blades`, `signal_posts`, `push_buttons`, `vehicle_heads`, `ped_heads`, `control_cabinets`: 278,000
  triangles in all, fullest cell 3,922 with the covers. Live countdown: `signals.crossingLeft`.
- **Markings.** `src/road-paint.js` (lines), `src/road-marks.js` (arrows, words, bicycles, green, stalls, bus boxes,
  accessible bays, yield teeth, old paint), `src/road-glyphs.js` (shapes), `tools/street-marks.mjs` (what the
  records say, by place). Crosswalk styles come from the map: ladder, two lines or none.
- **Bake.** Street widths come from `ground.json`, not from tags, so core's true widths carry through; parked
  cars on one or both kerbs as the width and the map allow; the bicycle lane against traffic on Bay State Road;
  48 signals where the city lists them, all-way stops at Silber and Deerfield; every approach has a head.
- `tools/streets/site.mjs`: `S.signals` comes from the same layout (it left out six posts).

## Half done

- **No verdict yet.** Two fresh judges (signals, markings) were stopped before they reported. No part has a
  score. The builders and I looked at stills only: flicker in motion is untested.
- **Not merged with `realism/streets-next`** (3dc7bac), which holds this branch at 77dff46. Everything after that
  is new to it. Expect conflicts in `src/markings.js`, `tools/bake_roadnet.mjs` and `tools/test_roadnet.mjs`. Keep from there:
  `drawnSurface()`, core's builders `Lr`, `Pr`, `Sr`, no pads of mine, `TREES_IN_ROAD` and `LAMPS_IN_ROAD` 0
  (29 lamps here only because the records are not in). In `markings.js` the new loops over `net.marks` need the road-level
  builders too; bicycles and green on a raised track need the sidewalk's level.

## Not done

- Turn boxes, hatched buffers and gores, dotted bicycle lines at bus stops (`bikeDots` is defined, not used),
  hydrant boxes, green on Beacon, Carlton and Mountfort (`south.md`), "bars only" crossings.
- Paint has an age by place (its tint), but nothing for the ground shader to read yet: no edges, no age attribute.
- Westbound buses stop in the second lane, not at the kerb (an old fault of the route in the bake; the painted
  box is at the kerb).
- Known weak spots, from the builders: black on black hides seams and hinges; panels and plates vanish at night;
  the pole and arm have eight sides; `look_street.mjs` does not draw real signals, use `--game`.

## Next

1. Merge `realism/streets-next`, rebake (`npm run ground:patch`, `npm run roadnet`), run the tests.
2. After core's true widths: look at Bay State Road, Beacon and Cummington from above; parked cars should be on both sides.
3. Have both blocks judged fresh, 0.5 to 50 m, 13:00 and 21:00, and mend what scores 0.

## How to test

`npm run build`, `npm test`, `npm run streets && npm run streets:check`. Section 11 of `tools/test_roadnet.mjs`
covers poles, crossings, paint, marks and parked cars. To look: `npm run dev`.

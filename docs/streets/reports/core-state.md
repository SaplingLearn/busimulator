# Crew core: state when the crews were held (2026-12-22, about 22:00 UTC)

Branch `realism/streets-core`. It holds `realism/network` (b5c7e90) and `realism/streets` as of 489c0a6 (kit and studies).
What was built and its limits: `core.md`. Its cost table is from before the merges; this note is newer.

## Done

- Lowered roads, kerbs, ramps, aprons, the lowered tram line. Kerbs are drawn by `src/kerbs.js` (it was `src/streets.js`; that
  name now belongs to the kit's close tier).
- Network's crosswalks, ramps and lane paint on the lowered roads. 554 of 589 crossings have no kerb in the way;
  `node tools/test_surface.mjs -v` lists the other 35 with the reason (two have none: crossings 117 and 640).
- Cycle tracks run on to every side street: 27 ends meet a kerb, 19 have their own ramp; 8 have none, mostly beside a walkers' ramp.
- Kit: `npm run streets` and `streets:check` pass; all 1,232 lids lie at road height. There are no posts in it yet to check.
- Ground: about 26,000 triangles fewer. At 18:00: Kenmore 463,000 and 60 calls, bridge 446,000 and 58, Comm Ave 414,000 and 62.
- Warning panels in the city's yellow; overhead poles dark green.

## Half done

Nothing lies half done in the code. Three helpers were stopped early; two (tram fences, track bed) had changed no file. The third,
the independent review, had only taken pictures: **there are still no scores**, and no before and after sheet.

## Next, in the orchestrator's order

1. **True street widths** (asked for, not started). Most streets with parking are drawn too narrow: Bay State Road 5.3 m for
   11.0, Beacon east of Kenmore 8.6 for 14.6; Cummington, Hinsdale, Blandford and the river end of Granby are `service` ribbons
   but real streets of 10 to 12 m. Tables: section 1 of `kenmore.md`, `baystate.md`, `south.md`, `service.md`, and `west.md`, `central.md`; lines on
   `realism/city-records` (`R.kerbs`, `R.sidewalks`, `R.ramps`). Where to start: widths and classes go into `public/data/ground.json`
   through `tools/patch_ground.mjs`. `isLowered` in `src/surface.js` goes by class, so a street changed from `service` gets kerbs by itself.
   The sidewalk's width is one number (`GROUND_OPTIONS.sidewalkWidth`) and the kerb's height another (`ROAD_Y`): both would have to become per street.
   Bay State's bike lane belongs on the south side, eastbound.
2. The independent review of the kerbs, then the before and after sheet.
3. Blocks M and F (tram line, stops) were given to another crew. Facts not yet in the model: the reservation's five different edges, a fence
   between the tracks, longer platforms at BU East and BU Central (`central.md` section 3); timber crossarm poles at BU East, side not known.

## How to test

    npm run build
    npm test                          about 3 minutes; the parts can run side by side
    npm run streets && npm run streets:check

After a change of `src/surface.js` or `ground.json`: `npm run roadnet` first, then `npm run streets`, then the tests.
All of `npm test` passed on facace8. After it came only the ground's triangles, the panel colour and the pole colour; surface,
transit and road network passed after the first, transit after the last. Collision, people and traffic were not run again.
`streets:check` was not run again either.

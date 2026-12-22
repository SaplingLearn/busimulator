# Crew `furniture`: state when the crews were held (22 December)

Stopped half way at the orchestrator's word. Branch `realism/furniture`; it holds `realism/city-records` and
`realism/streets-tier` merged. Not final: no part has been judged, there is no contact sheet, no scores.

**How it works:** one file a thing in `src/furniture/` (shape from afar, sizes, colours, places) and one close-up in
`tools/streets/parts/`; read `docs/streets/FURNITURE-PARTS.md`. Where a close-up is in place the game folds up the far shape
(`replaces`, `connect()` in `src/street-furniture.js`). Furniture now throws a shadow (one draw call more) and takes lamp light at
night (`src/lamp-light.js`).

| Job | State |
|---|---|
| 23 hydrants | built, seen in the game; close 610 to 690 triangles, over the 420 wanted |
| 24 compactors, 25 litter baskets | built; baskets fill their budget (900 of 900), basket and barrel forms are guesses |
| 30, 31 benches | built; all 334 records placed, 8 more from the study at estimated spots |
| 32, 33 racks, and bollards | built; all 120 records placed. A big rack is cut to 10 hoops or 6 rings |
| 34 bike-share docks | builder stopped mid-work; checks pass, but nobody has confirmed the look or how far each of the 22 stations stands from its record |
| 26 letter boxes | builder stopped mid-work; checks pass, look not confirmed |
| 28 street cabinets, 27 alley bins, 37 cafe tables, 36 scooters | stubs that draw nothing |
| 35 parked bikes | only moved to `src/parked-bikes.js` with the old bike shapes; ten kinds, locks and lamp light not begun. Taking a bike with E not tried since the move |
| 29 clean-out | paper boxes gone, bins and racks by rule gone |

**Checked on this state:** `npm run build`, `node tools/check_streets.mjs` (10 parts, fullest cell 3,950), `node tools/test_street_records.mjs`:
pass. **Not run:** the rest of `npm test` (collision, transit, roadnet, people, traffic), and the draw calls and triangles of the standard views.

**Next:** look at 34 and 26; build 28, 27, 37, 36, 35; then a judge who built none of it on the eight points; all of `npm test`; measure
the busy views; contact sheet and scores.

**To look:** `node tools/look_street.mjs <part> [--at x,z] [--wide] [--game]`; `npm run streets && npm run dev` to walk.

**For other crews**
- The merge of records and tier left `placeCityLamps` asking for a `ctx` it did not have; it now takes the road network. `tools/streets/site.mjs` now reads the records.
- Lamp pools lie at 0.12 m (`poolY`, `src/citylights.js`) and hide the lowest centimetres of everything after dark.
- The buildings file already has 29 grey bollards at Marsh Plaza; ours stand round them. Better taken out of `make_building_models.py`.
- Changed outside our files: `people.js`, `people-places.js` (docks, racks, benches, parked bikes moved out), `streets.js`, `main.js`, `citylights.js`, and the tools `bake`, `builder`, `site`, `look`, `check_streets`, `look_street`, `shoot`, `test_people`.

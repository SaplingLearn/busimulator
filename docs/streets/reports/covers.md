# Covers and feet (block G, `lamp_feet`, `signal_feet`): state when the work was held

Stopped on 22 December 2026 at the owner's wish, before the parts had been judged. All of it is on `realism/streets-tier`.

## Done: built, checked, pushed (`tools/streets/parts/`)

`node tools/check_streets.mjs`: 9 parts, 1,127,312 triangles, fullest cell 2,350 of 12,000, 287 solids, all good.
Scores are the **builders' own**, in the order shape, size and place, surface, wear, ground, night, no repeats, speed.

| Part | Placed | Fullest cell | Own scores | What still gives it away |
|---|---|---|---|---|
| `manholes` | 1,734 | 384 of 400 | 2 2 1 1 2 2 2 2 | lids are plain until the shader draws diamonds and weave |
| `catch_basins` | 1,461 drains, 416 plaques | 344 of 400 | 2 2 1 1 1 2 1 2 | no depth, no dip in the gutter, few leaves |
| `valve_boxes` | 1,793 | 202 of 250 | 2 2 1 1 2 2 2 2 | concrete collars look tan on the road |
| `hand_holes` | 833 | 172 of 200 | 2 2 1 1 2 0 1 2 | the lamp pools wash them out at night |
| `vault_grates` | 174 | 184 of 250 | 2 1 1 1 2 1 2 2 | bars wider than real; most sizes ESTIMATE |
| `steel_plates` | 11 | 144 of 150 | 2 2 1 1 2 2 2 2 | ramp and steel close in tone |
| `survey_marks` | 16 paint clusters, 26 tags, 34 pins | 98 of 120 | 1 2 1 1 1 1 2 2 | sprayed paint has hard, angular outlines: the weakest part |
| `lamp_feet` | 2,035 | 1,158 of 1,200 | 1 2 1 2 2 1 2 2 | flutes hardly show on black; the post's step at 1 m |
| `signal_feet` | 494 | 974 of 1,000 | 2 1 1 1 2 2 1 2 | posts not turned with the kerb; mast feet black, the study says most are grey |

By these scores only `manholes`, `valve_boxes` and `steel_plates` meet the rule of `TEAM.md` (no 0, at most two 1s).
Positions follow rules, not records: no public list of covers was found.

## Half done

- **No independent scores.** Two helpers were judging the parts when the work stopped; neither had reported.
- **`catch_basins`, kerb inlet mouth:** drawn only when `S.lowered` is true (441 drains). Never seen in a picture.
- **`hand_holes`, Blandford platform:** not made.
- **`lamp_feet`:** the feet were first lifted 8 cm and floated. Mended, and looked at in the game at two lamps only.
- `npm test` was last run before these parts. Since then `src/` changed only in the table `src/street-materials.js`.
- The contact sheet that was asked for is not made.

## Next

1. Judge the nine parts with somebody who did not build them, then mend. Begin with `survey_marks`.
2. After crew `look`'s shader: patterns for the kinds `lid`, `weave`, `tread`, `pebble` (`src/street-materials.js`), and lamps that light
   flat pieces in place of the additive pools.
3. After the roads are lowered: bake again, look at drains, inlets and paint at the kerb. The soft dark halo round flat pieces by
   day should go then: today they lie 8 cm above the plate that the ambient occlusion sees (my reading, not tested).
4. `vault_grates` finds doors in the building models: bake the streets again after `npm run buildings`.

Added to the kit on the way (in `KIT.md`): `S.inLanes`, `S.parked`, `S.near`, `S.nearestKerb`, `S.claimRect`, patterned
top materials, signal poles where the game really puts them. Still wished for: an uneven asphalt lip (`manholes.mjs` has one),
a soft-edged paint material, a patch that hugs a round post, `S.doors`.

## How to test

    npm ci && npm run streets && npm run streets:check
    node tools/look_street.mjs survey_marks --item 101 --game     # sheets go to tools/cache/look/
    npm run build && npm test

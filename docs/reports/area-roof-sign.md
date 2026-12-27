# area-roof-sign: the CITGO sign over Kenmore Square

Finished on 27 December 2026. campus-round-six (7955774) is merged in.

## What was done

- `src/roof-sign.js`: the two lit faces, back to back, with their sequence. Flat shapes drawn by hand, no photo and no logo file. One mesh, one draw call,
  884 triangles, no allocation per picture. Driven by `clock.seconds` and `clock.hours`, so `&t=` and `&hour=` hold it.
- `tools/closeup/roof_sign.py`: steel, black trays, work platforms, the back of the name plate; about 1,600 triangles in the buildings' main mesh.
- `src/world-start.js`, `src/main.js`: one system more. In the merge both sides were kept; `far-land.js` no longer exists in campus-round-six
  (`beyond.js` stands in its place), so its import went.
- In the cloud: the letters' night blue is deeper (it washed out seen head-on); `tools/test_roof_sign.mjs`, new and part of `npm test`.
- The rule in `CLAUDE.md` and the notes in `refs/survey` name the owner's exception. Sources: `refs/survey/roof-sign.md`.

## Certain and estimated

Published: the place (120 ft east, 30 ft up), 60 by 60 ft, 9 ft 4 in between the faces, the colours by name, the number of rows of light, the order of the
sequence and its 28 s, dusk to midnight. Fitted from five photographs, within about 1 m: the middle (949.8, 70.3), lower edge 44.6 m, upper edge 62.9 m.
Estimated: how the 28 s are shared out, how far the triangle stands out, the thinned-out steel, exact paint shades. NOT RESOLVED: the list at the end of the
survey note (above all the timing, and whether it is really dark after midnight today).

## Looked at

At 13:00 and 20:00, and at 00:30 from the square and the air:
- the square, both faces from close by, the air (150 m up): recognised at once, the name reads properly on both faces.
- Commonwealth Avenue: from 230 m east in the westbound lanes whole and clear; from 290 m east (the overpass) and 260 m west seen past trees and the
  house next door, from the mall or the middle strip hidden by the crowns. From the avenue's southern side in the west the crowns cover nearly all of it.
- Beacon Street: from 315 m and 520 m west whole; from 360 m east above the overpass. Brookline Avenue by the ballpark: whole.
- The sequence at 0, 5, 8.4, 18 and 25.8 s: each step as described in the note.

The sceptic's review was made against the survey note, not against the photographs: this computer may not reach Wikimedia Commons. Somebody should
hold one night photograph beside `?view=street&lng=..&hour=20&t=0`, for the shades above all.

## Budget (high, both versions freshly baked, `&t=0&steady=0`, headless)

| View | before | after |
|---|---|---|
| East of the station, looking west, 18:00, settled (most of 12 pictures) | 70 calls, 422,453 | 71 calls, 424,083 |
| The square, looking at the sign, 20:00, settled (most of 12) | 67 calls, 465,075 | 68 calls, 468,020 |
| East of the square, 18:00, first 10 pictures | 63 calls, 359,652 | 64 calls, 348,676 |
| West of the square, 18:00, first 10 pictures | 59 calls, 270,112 | 60 calls, 268,681 |

One draw call more. The triangles the sign adds (at most about 2,500, and the steel once more in the shadow map) are partly taken back by the trees.
The square at 20:00 is over 450,000 WITHOUT the sign too, and the calls there are over 62; the sign adds about 3,000 to it. That is not solved here.

## Tests

Every part of `npm test` was run by itself, several at a time, on fresh `buildings`, `collision` and `streets`.
- Exit 0: roof_sign, world, cover, sports, loading, steady, facing, surface, land, rooms, river, levels, water, collision, edge, occlusion, transit,
  roadnet, people (2 min), traffic 5, life 10, meet, street_records, clear_lanes --check, flow; `robot --near 950,70,60`; `npm run build`.
- Exit 1, and the same on campus-round-six without the sign, baked the same way:
  - `test_doors`: 21 of 510 front doors cannot be reached (identical output).
  - `robot --check`: "thrown" at -755.1, -291.6 on open ground (same place and kind, 343 open and explained places against 344).
  - `test_interiors`: 2 checks here, 3 there.

So `npm test` as one command stops at `test_doors` until campus-round-six is put right.

## For the merge

- Run `npm run buildings`, `npm run collision`, `npm run streets`. Without the first the faces hang in the air without steel. No generated file is committed;
  `public/` is campus-round-six's.
- `npm run interiors` is not needed for the sign: no row of its block changes in `tools/interiors/facades.json`. But campus-round-six's own
  `facades.json` is out of date (21 other buildings differ after `npm run buildings`), and with the new one `npm run interiors` stops with errors at
  way/29591283 (nothing in it can be reached, no entry) and way/1189678818 (a wash room outside the building). It was stopped there after some
  ten minutes, so there may be more; `python tools/make_interiors.py --jobs 4` is quicker.
- `package.json`: one name more in `test`.

## Not done

- No plate under the west face (not known what is there); no lamps shown as failed.
- Not seen on a real graphics card.

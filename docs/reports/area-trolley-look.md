# area-trolley-look: how the trolleys and the stops look, with advertisements

**Read this first: no photograph could be looked at.** The session's network settings refused every photo host and also the pages behind the
search results. The cars were corrected from texts and from the earlier street survey, not held against photos as the job asked. Somebody
with photos should still compare: the fronts, the height of the green, the doors' colour, and whether the platforms have poster cases.
`refs/survey/trolley-look.md` says for each thing where it comes from.

## What was done

- **Cars.** Green from the sill down (the high car to its skirt, the low one over a light strip) instead of a narrow stripe in the middle; the
  low car's screen and sign are one dark face; lit amber destination signs in front and over the windows (PACKARD'S CORNER, KENMORE); invented
  four-digit numbers; dirt low down; no two cars quite the same tone. Near and far shapes agree.
- **Advertisements.** Thirteen invented ones: 2 wraps (aquarium, phone company), 4 long panels (hospital, lawyers, bank, job fair), 3 short
  ones (language school, soup delivery, evening classes), 4 posters (play, museum, coffee, gym). One sheet of 2048 x 1600, painted by code
  at the start, strokes and flat shapes only. The free fields of `src/street-prints.js` were too small for it.
- **Which car carries what** follows from the train's number in the timetable: the same train looks the same all its way and on every machine.
  Wraps go over the windows as a film; after dark the inside shows through.
- **Stops.** Poster cases printed on both sides, softly lit at night: one a platform at BU East and BU Central, two at Amory and Babcock Street
  (one of them a screen), one closing the end of a shelter at Blandford Street. A line diagram on the information panels. The hung screens at
  Amory and Babcock Street count the minutes to the next train by the real timetable. Packard's Corner got nothing: sources say it has nothing.
- **New files**: `src/trolley-ads.js`, `src/trolley-look.js`, `tools/test_trolley_look.mjs` (added to `npm test`), `dev/trolley.html` with
  `tools/shoot_trolley.cjs` (line, stops and trains alone; pictures within seconds). Hooks in `src/transit.js`, a line in CLAUDE.md.

## Known and estimated

Known from texts: the pairs (low car with high car), sizes, the "light green and steel" scheme, "lower body green" for the high car, that cars carry
panels and wraps, panel sizes of the trade, screens and clocks at the two stops of 2021, fares paid on the cars and not on the platforms.

Estimated: 12 % of the cars wrapped and 45 % with panels (one constant, `SHARE`), panels' place, dark front, amber signs, number places, dirt, and
**all poster cases** (number and place; `ads` and `endCase` in `STATIONS_STOPS`, easy to take out).

NOT RESOLVED: doors' colour and number (texts contradict each other: 4 or 6 a car; left as built, the riding job depends on them), exact belt
height, the red at the ends, boards on the roof's edge (none built).

## Counts

High preset, headless, same place and second, before and after:

| View | Draw calls | Triangles |
|---|---|---|
| BU Central, along the platform, once the detail had settled | 70 -> 71 | 417,051 -> 417,319 |
| Amory Street, on the platform, 30 pictures later | 72 -> 73 | 478,031 -> 466,538 |
| Blandford Street, on the platform, 30 pictures later | 71 -> 72 | 433,654 -> 433,784 |
| BU Central from the street, first pictures | 68 -> 69 | 275,895 -> 278,356 |
| BU East from the street, first pictures | 60 -> 61 | 223,642 -> 229,810 |

One draw call (`transit-prints`) within 260 m of a stop, none elsewhere, none on the trains. A far train has 884 triangles (900 before), a near
one 8,888 (8,816). All furniture at the stops 10,052 (9,596). **These views were over the guide of 62 draw calls before** (up to 73 now at Amory
Street). Amory Street on
its platform is over 450,000 triangles with and without this job (the detail was still settling, so its two numbers cannot be compared closely); the
first pictures at Blandford Street are too (485,000) and settle under it. Nothing is allocated per frame; a train's looks are made once when it appears.

## Tests

| Command | Exit |
|---|---|
| `node tools/test_trolley_look.mjs` (letters, forbidden words, sizes, shares, minutes against the timetable) | 0 |
| `node tools/test_transit.mjs` | 0 |
| `node tools/test_world.mjs` | 0 |
| `node tools/test_banners.mjs` | 0 |
| `node tools/test_collision.mjs` | **1**: "baked sheets to hide behind = those the raw glb gives". The untouched start branch fails the same check: its bakes are older than its sources |
| `node tools/robot.mjs --near x,z,r --jobs 2` at BU East, BU Central, Amory, Babcock, Blandford Street | 0 each, "nothing of the worst kind" |

## For the merge

- Bakes: none needed for this job. (`npm run collision` would mend the failure above.)
- `area-trolley-ride` also works in `src/transit.js`. A trains' instance colour now means (light, what it carries, number and direction), no longer grey:
  whoever sets it must keep green and blue. Whoever draws a new outside part in the near section sets `B.code = 1` if a wrap covers it.
- The poster cases stop the player (`transit.walls`).

## Not done

Comparison with photographs; measurement on a real graphics card; the blank poster cases of the bus shelters on the sidewalks (`src/bus-stops.js`, not a
trolley stop; the sheet's posters would fit).

## Pictures

`docs/reports/trolley-look/`: `1-bu-central-front.jpg`, `2-bu-central-wrap.jpg`, `3-amory-night.jpg`, `4-bu-east-night.jpg`, `5-blandford-panel.jpg`, `6-sheet.jpg`

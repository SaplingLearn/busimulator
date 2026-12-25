# CDS as built (665 Commonwealth Ave, way/277434241)

Written 25 December 2026 for the rebuild of `landmark_cds()` and `tools/closeup/cds.py`. It replaces the shape in
`facades.json` row 138, `landmark-corrections.md` (CDS), `b5/09` rows 9 to 15 and, where they differ, `realism/cds.md`.
Tags: READ stated by a source, DRAWN scaled from the architect's published drawings, LOOK seen in photos of the finished
building, ESTIMATE ours. Photos and drawings were for looking and proportions; nothing of them is in the game, and nothing
was measured in Google's views. u = metres east along Comm Ave from the south-west corner, v = metres north.

## Sources

- AD: archdaily.com/1005192 (KPMB; eleven photos of the building, plans of floors 1, 2, 5, 12, 17, section, both elevations)
- BUA: bu.edu/cds-faculty, "CCDS Raised View From Afar" (finished, from the west-south-west)
- SAH: sah-archipedia.org/buildings/MA-01-025-0002 (corner, underside, plaza)
- TGE: greenengineer.com/case-study/bu-computing-data-sciences-center ("diagonal louver facades and sawtooth blade facades"; night)
- ARC: the panel maker's project report, arconic.com ("Brite Mirror", "Russet Pearl"; photos from the north-east)
- CPO: BU's construction updates, bu.edu/cpo, 2022 and 2023; TP: BU's terrace protocol of 2023 (which floors have terrace doors)
- MET metalocus.es, ID interiordesign.net, LEM lemessurier.com, MCHAP mchap.co (heights, storeys, 23 ft shift, clockwise)
- OSM building:part ways 1323777972 to 1323777981, in tools/osm-snapshot (outlines and heights)

## What is built, and on what

| fact | built | basis |
|---|---|---|
| order of the blocks, bottom up | NW 5-6, NE 7-9, SE 10-11, SW 12-14, NW 15-16, NE 17-19: clockwise | OSM, AD plans, every photo; high |
| heights | OSM's breaks 21.2, 30.1, 43.7, 52.6, 65.9, 74.7, 88.1; storeys of a block alike | OSM; +-0.3 m against AD |
| the top | a closed box of three storeys (the upper two are plant floors) with a small plant room to 93 m | AD, BUA; high |
| court in the top block's north-east corner | bare glass on the east wall north of v 32, pale steel diagonals behind it; louvres run on across the north wall | AD, ARC; high |
| two skins | louvres on the two sides a block is pushed toward, mirror sawtooth on the other two; podium louvres S and W, sawtooth N and E | TGE READ, AD LOOK; high |
| dark intake panels on the top block | south: two side by side on floor 18; west: second window from the north on floor 19, eighth on 18 and 19 | LOOK (AD frontal photo; Commons photo from the BU Bridge, June 2025); high |
| louvres from afar | painted, and the glass shader adds what 0.44 m deep blades hide from a slanting eye beyond 90 m (`louvres` in src/building-glass.js): greyish head-on, rust aslant | LOOK |
| louvre lean | "/" on S and E, "\" on W and N, one module a storey | LOOK; high (NE corner medium) |
| louvre spacing | two a module; one a module on the podium east of u 36 and on the top block's north wall | LOOK, DRAWN; high on S |
| louvres' lower edge on the podium | floor 3 on the west; south: level to u 14.6, then down to the underside at u 48 | DRAWN, LOOK |
| module | 21 to a 36 m wall, 1.72 m | counted in AD; high |
| sawtooth | mirror faces turned to the south-west, rust returns to the north-east, so silver from one side and rust from the other | LOOK; the east walls' returns ESTIMATE; depth 0.6 m ESTIMATE |
| storeys behind terraces | L5 south clear glass; L7 W, L10 N, L12 E, L15 S, L17 W rust returns only | LOOK, medium |
| undersides of the blocks | mirror metal | ARC, SAH; high |
| underside of the podium | timber slats at 5.1 m, boards with pairs of small lamps, the timber lit warm after dark (`WINDOWS.washes.under` in src/citylights.js; strength ESTIMATE); from u 16.3 it slopes to the ground at about u 48, under the sit-steps | DRAWN, SAH, AD; high |
| lobby | step out to the street front at u 41 (OSM: 28.3), rounded glass corners | AD plan of floor 1 |
| doors | S recess two pairs in a bright portal, E recess two pairs, NW recess one, court one; service and loading doors on the lane | AD plan and elevations; leaves of all but the first ESTIMATE |
| after dark | warm light from inside on nearly every storey, the top block thinner, lobby and floor 2 brightest; no floodlights | TGE and AD photos; shares ESTIMATE |
| terraces | sedum, boards at the wall, glass guards; pale davits | CPO, LOOK; where the boards are is ESTIMATE but for L5, L12, L17 |

## Where the two researchers differed

- **Louvre edge on the podium's south wall** (level to u 14.6 or to u 26; reaching the floor-2 line at u 48 or 45): the south
  elevation gives 15 and 49 and the frontal photo, read with its own scale, about 17 to 22 and 46. The elevation is used.
- **Soffit slope from u 16, to u 48 or 45-50**: the same drawing, 48.
- **The step in the lobby wall** (OSM u 28, plan about 40-42): the plan cuts a wall that leans with the slope; u 41 is used, which
  leaves no low wedge a player could walk into. A stone platform (on the plan) stands under the last of it.
- **Storey height** 4.27 m by eye against 4.4 m drawn: OSM's block heights win, they agree with the drawing to 0.3 m.
- **"Counterclockwise"** in one engineer's article, and the "open-air pavilion" on top, which the old model followed: photos and
  plans show neither. The pavilion is the glass-screened court above.

The older dossier's louvres leaning one way everywhere, panels 1.2 m apart and a glass podium are overruled by the photos.

## Left out on purpose

The large letters over the south-west underside and the number at the door (no lettering of real organisations).

## NOT RESOLVED

- Real depth of blades and panels; the colour of the east walls' returns; whether the court is roofed.
- Which places make up the "eight" terraces: the six step-backs and the court are placed.
- The lane behind lies about 1.2 m lower at the loading door, with a retaining wall, ramp and stair: the game's ground is level.
- Not built, no dimensions seen: the glass-roofed bicycle shelter towards Sargent (about u 91.7-96.2, v 1.7-27.5, 3.8 m high, off
  the site plan), the planters and trees of the court and of the corner park, the stone kerb seats outside the south front.
- The clear glass on the east side of floor 5 beside the pavilion is a reading of one photo.

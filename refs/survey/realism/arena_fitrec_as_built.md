# Agganis Arena, FitRec and the brick plaza as built (way/102384832, way/102385045)

Written 25 December 2026 for `tools/closeup/arena_fitrec.py` (both buildings, beds, piers, poles, statue) and
`src/arena-plaza.js` (paving, trees, hoops, benches). Where they differ it replaces `realism/arena_fitrec.md`: that note's shop
glazing with awnings, 2.4 x 3.2 m windows, five flags, middle pavilion, seven 6.4 m FitRec windows, doors in the drum,
brick drum base, standing-seam roof, statue place and "no gap" between the buildings are all wrong. The alley is 9 to 11 m wide.
Tags: READ stated by a source, LOOK seen in a photo, LIDAR measured in public state or federal data, ESTIMATE ours.
Photos were for looking only; nothing of them is in the game, and nothing was measured in Google's views.
World metres, x east, z south; heights above the plaza at the arena's front. The game's ground is level there; the real
sidewalk falls from -0.3 m at the arena to -3.5 m at Buick Street, and granite steps lead up to the plaza.

## Sources

- A: Commons, "Boston University, Agganis Arena, 925 Commonwealth Avenue.jpg" (1 March 2022)
- B: Commons, "Boston University, Fitness and Recreation Center, 915 Commonwealth Avenue.jpg" (same day)
- C: en.wikipedia, File:Agganis_Arena_Exterior.jpg (older)
- D: halvorsondesign.com/boston-university-student-village-arena (the landscape architect's photos, undated)
- E: stadiumjourney.com/stadiums/agganis-arena-s1213 (dusk, the south-west entrance and the statue)
- F: bu.edu/articles/2023/14-major-bu-construction-projects (270,000 sq ft, 56.8 ft at the highest point, new roof)
- G: bu.edu/bridge/archive/2004/05-13/agganis.html (the statue, "life-size")
- H: MassGIS orthophotos 2023 and 2025; USGS 3DEP lidar MA_CentralEastern_1_2021 (positions +-1 m, heights +-0.2 m)
- K: OSM outlines; L: BU Bridge, 1 April 2005, and the arena promoter's guide, summer 2026 (entrances, docks)

Not used: the hero photo on Atelier Ten's page (its glass does not match this drum).

## What is built, and on what

| fact | built | basis |
|---|---|---|
| arena front | brick bow, nine flat facets of 6.1 m, seven tall windows, plain brick at both ends; precast base with nine wide windows, doors in the middle bay under a small flat roof | A, H; high (bay width medium) |
| arena corners | two glazed pavilions (SE main entrance, SW beside the statue): glass to 4.9, band to 8.2, metal to 10.8; canopies at 5.15. OSM's outline there is the canopy's edge | A, C, E, H, L; high |
| arena heights | bow 14.9, wings 14.9, low sides 11.0, north curve 13.7, crown 19.75 | LIDAR; high (north medium) |
| arena roof | white membrane, arched across its short axis, round-cornered plan; eight pale air units round the ends | H; high |
| three ducts over the low east side | plain pale boxes | H; medium |
| arena poles | eight, one a pier, 17 degrees out; colours west to east green, dark red, white, three dark, orange-red, blue | A; high for the count |
| the name | the one the game always had, moved to the bow's east end; unlit, as every sign in the game | A; owner's rule |
| docks | two dock doors and a drive-in at the NE end of the north curve | L READ for the side; places and sill ESTIMATE |
| FitRec's avenue front | twelve bays of 6.1 m, W W B W W B W W B W W W (W window, B blank); twelve poles | B, H; high |
| FitRec's drum | glass radius 17.9 round (-771.85, -183.54); ground glass set back behind round columns; one glass band 5.6 to 13.0; metal to 15.1; flared ring to 17.9 with six fans | B, H; high (columns' number and the flare medium) |
| FitRec's doors | two pairs in the south front of the low glazed lobby box west of the drum | B, D; high |
| FitRec behind | white gym barrel 18.1, court block 17.4 with three fans, tower 20.4, pool wing with a half-round metal skylight 11.4, gallery with cross-braced trusses along the alley | H; high (trusses medium) |
| plaza | red brick, pale granite bands; tan beds 0.9 m high; two precast piers 3.3 m with plain lanterns and one open iron leaf each; two silver poles; long planter with the statue; bed and alley trees | D, E, H; places +-1 m |
| statue | bronze passer, right arm raised, ball in the left hand, granite block 1.1 m and a bronze step; no face, no text | E, G; pose high, height ESTIMATE |
| evening | lobbies, ground windows and pier lamps warm, upper glass dim blue-grey, brick dark | E; high for the arena |

Checked again on 25 December 2026 against the full-size photos of D and the 2023 air photo: brick runs along the whole of
FitRec's front, along the arena's west side up to its wall, and up the alley only as far as the parking lot; no gardens or
lawns stand against either building (`tools/streets/frontage.mjs` leaves them out); the two small beds before the arena are
tan stone with flowers, one with a tree; the canopies are a light taupe; the north face of the arena's north-west wing has
plain metal panels, without louvres, over two wide windows.

The mapped footway into the alley ran through a bed and a pier; `tools/patch_ground.mjs` leads it between the beds.

Checked again on 26 December 2026 (photo set D, air photos 2021 to 2025): FitRec's pool wing is brick down to the ground at the lawn;
seven bare poles and tall brick recesses on the arena's low alley side; hoops in the alley's southern squares. See `refs/survey/stuvi-grounds.md`.

## ESTIMATE

Spacing of the pale bands (6.1 m), also along FitRec and Harry Agganis Way; size and turn of the blank sign wall in the west bed; upright joints in the plain walls; FitRec's walls on Buick Street, to the north and along
the alley (plain brick over the banded base, no windows drawn); FitRec by night (even, about 4000 K); height of the silver
poles (11 m); drum bed drawn a little smaller so that one can walk round it under the canopy; planting.

## Left out on purpose

FitRec's name and symbol, the arena sign's second line and its second copy at the west end, the lettering of the sign wall in the west bed (a blank slab
stands there), the red totem, the crest on the gate, the plaques of the statue, the steps and their railings (level ground). The climbing wall:
by day the drum's glass is a blue-green mirror, and the game's glass is opaque.

## NOT RESOLVED

- FitRec: Buick Street, north and most of the alley; its night look; which windows are BU's "seven large south-facing
  windows" (photo B shows nine on the avenue; perhaps the gym only); any change to the front since 2022.
- Arena: the north curve; windows of most of the west and east walls; the narrow strip behind the low west parapet (not drawn).
- Exact counts of window bars; poles and flags to better than 1 m; flag colours change over the years.
- The garage mouth (not drawn); exact dock doors and sill. The real NE court is 5.4 m lower.
- Height of the statue and of the silver poles; pattern of the plaza's bands; the iron gate; date of photo set D; kinds of the trees.

## For the owner

1. May the arena's name stand at both ends of the bow, as in reality?
2. Should the plaza be raised, with its real steps? That touches `src/surface.js`, collision and people.

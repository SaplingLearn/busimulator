# Crew signs: paint on the true widths, lamps, signs, signals judged

2026-12-22, branch `realism/paint-signs`, with `realism/streets-next` (509b068) merged in. Studies: `markings_covers.md`,
`poles_signs.md`, `south.md`, `baystate.md`, `west.md`.

## Built

**Cross-sections** (`tools/bake_roadnet.mjs`, "laid out from both kerbs"). The wider streets had their old lanes in the middle and bare
asphalt beside them. 253 street pieces (15.5 km) are now laid out from both kerbs inwards: bicycle lane, hatched buffer, parked cars,
travel lanes, as the map's own tags say (`cycleway:*`, `cycleway:*:buffer`, `parking:*`). What is left over becomes a yellow hatched middle
(more than one lane each way), a hatched strip on the left (one way), or a wider lane. Where the map says nothing of parked cars on a street that is not residential, none stand. Commonwealth Avenue keeps its own layout.

| Street | Now |
|---|---|
| Bay State Road | one lane west, contraflow lane on the south side behind the double dashed yellow, cars on both kerbs, T marks, boxed hydrants, green at the junctions, hatched corner at Raleigh |
| Beacon Street | bicycle lane at the kerb, buffer, parked cars, two lanes; double yellow or hatched middle; green at both sides of each junction |
| Audubon Circle | green blocks through the junction, two boxes for turning left in two steps |
| Cummington | nobody parks; one free width; yellow hatched strip along the south kerb |
| Hinsdale | double yellow, nobody parks |
| Mountfort, St Mary's to Park Drive | double yellow, bicycle lanes on both sides, buffer on the south one |
| Park Drive | two lanes each way, hatched yellow middle; bicycle lanes north of Buswell |

**Markings** (`src/road-paint.js`, `src/road-marks.js`, places in `tools/street-marks.mjs`): bicycle lanes dotted along bus stops and past
alleys; yellow bars beside the reservation at two places in the west; a turn box at St Paul Street too (none fits at Agganis Way).
Stop lines keep a metre from a crosswalk that lies askew (50 moved).

The road's paint has lost chips close up and is duller in places from afar (`wornPaint` in `src/markings.js`, shader only).

**Buses** stop at the kerb. The route could not get back to the kerb lane after a turn-off lane; it now changes lanes where there are 60 m for
it (`tools/bake_roadnet.mjs` 8, `src/traffic-sim.js` `considerLaneChange`). Seven of eight westbound stops are on the kerb lane; the last, at
the west end, has a 24 m lane and stays on the second.

**Signs**: 3 mm edges instead of 23 mm; tube holes every 25 mm on all four faces, drawn by the shader (new kind `perforated`); street names on
poles are held by one end in every shape; bands follow the pole; plates give back 0.42 of their colour at night (was 0.3).
**Signals and lamps**: round poles are shaded round, with the same number of sides, so the close-up parts still fit.
**Shapes missing at 22 to 42 m**: after a jump of the camera neither the near nor the far shape was drawn (`src/culling.js`; this hit every
pair, not only lamps, and every picture taken by jumping). Mended. Lamps keep their near shape to 50 m, past the close tier's 40 m.

## Scores

By me, who also built it, so not the independent score TEAM.md asks for. 0 to 2; looked at from 0.5 to 50 m at 13:00 and 21:00.

| | shape | size, place | surface | wear | ground | night | repeats | speed |
|---|---|---|---|---|---|---|---|---|
| Lane paint | 2 | 2 | 2 | 1 | 2 | 1 | 2 | 2 |
| Green, boxes, hatching | 2 | 2 | 2 | 1 | 2 | 1 | 2 | 2 |
| Signs | 2 | 1 | 2 | 1 | 2 | 2 | 2 | 2 |
| Signals | 2 | 2 | 1 | 1 | 2 | 1 | 1 | 2 |
| Lamps | 2 | 2 | 1 | 1 | 2 | 2 | 1 | 2 |

No 0 left. What costs the points: the wear of the paint lies by chance, not in the wheel paths; black signal housings hide their seams; yellow
fades under lamps at night; signs all stand upright. Signals (four 1s) and lamps (three) have more than the two 1s TEAM.md allows.

## Cost

High preset, headless, `t=40`, base is `realism/streets-next` 509b068. The base misses the lamp and tree shapes that `src/culling.js` now draws
after a jump, so part of the rise is that repair.

| View | base: calls, triangles | now |
|---|---|---|
| Kenmore, west, 18:00 | 60, 569,948 | 60, 573,458 |
| Bridge, 17:30 | 58, 493,731 | 56, 489,525 |
| Packard's Corner, 17:30 | 55, 454,059 | 57, 470,064 |
| Blandford, 18:00 | 55, 399,639 | 55, 407,358 |
| Beacon at Arundel, 13:00 | 43, 129,351 | 45, 140,036 |
| Audubon Circle, 17:30 | 48, 227,201 | 50, 232,579 |

The close tier has 2,326,000 triangles (2,365,000 before), the network file
1.8 MB (1.6). Kenmore, the bridge and Packard's Corner were over 450,000 before and still are.

`npm test` passes on the final state (all eight suites, the robot check included), `npm run streets:check` is all good for 21 parts, the build passes.
Rows of cars I had first guessed on streets the map says nothing of were taken out: on Ipswich Street one stood so close to a sign post that a
running player was thrown between the two.

## Not done

- "Bars only" crossings: the style exists, but the few such crossings in the map data are the small ones over the cycle track (already painted
  as three bars) or lie outside the map. The study's 28 in Cambridge have no coordinates in the repository.
- The hatched buffer on the avenue at s 309 to 440 N: no room beside 2.9 m lanes. The white posts at s 869 to 1046: the model has a raised track there.
- Carlton Street has its green lane at the kerb, as the map says; a 2022 photo shows it left of the right-turn lane.
- No worn wheel paths in the paint; flicker in motion was not looked at; no driving test of a player beside a changing bus.

## For whoever joins it

- Generated: take `roadnet.json` and `street-records.json` from either side, then bake roadnet, records, roadnet, streets.
- `src/street-materials.js` has a new last kind, `perforated`, and `src/streets.js` draws it. Whoever replaces `streetMaterial()` keeps it, and
  `sheeting` at 0.42.
- `laneOffsets()` answers from `a.sec` where it is set; parked cars can stand off the kerb (`offset` in `parking`). Do not assume they touch it.
- `lanes[].strips` (raw `hx`) and `bikeways[].green` (raw `g`) are new in the network.
- `tools/test_traffic.mjs` no longer counts a car under a deck and one on it as a collision; `tools/test_roadnet.mjs` allows a bus route to go on
  in the lane beside.

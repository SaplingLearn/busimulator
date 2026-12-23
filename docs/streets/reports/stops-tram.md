# Crew stops: bus stops and the tram line (blocks F and M)

Branch `realism/stops-tram`, on `realism/streets-next` 509b068. Facts: `central.md` section 3, `west.md`, `kenmore.md`, `furniture.md` 1.3.

## What was built

| Job | Where | What |
|---|---|---|
| 91 ballast | `src/transit-surface.js`, `parts/ballast.mjs` | stones, oil between the rails, rust beside them in the shader; a few loose stones as shapes. The bed now rises to the grass or runs on as ballast to the road's kerb (`VERGE` in `src/transit.js`) |
| 92 ties, rails | shader, `parts/ties_rails.mjs` | grain, splits, a tone for each tie; worn and shining rail heads; joint bars, bolts, bond wires every 39 ft |
| 93 crossings | `transit.js`, `parts/track_crossings.mjs` | foot crossings: asphalt deck, rubber panels, yellow strips at the two by Blandford St only; roads stay paved. Screws, end angles |
| 94 poles | `parts/wire_poles.mjs` | hand hole, earth wire, blank tag, straps, chipped paint |
| 96 fences | `EDGE_STRETCHES`, `FENCES` in `transit-data.js`; `parts/track_fences.mjs` | five edges: rust-brown bars with guard rail and grass; dark picket; grey picket with grass; black on the south only; open ballast west of the bridge. Between the tracks: chain link at Blandford, grey bars at BU Central, 1.83 m black pickets west of the bridge. Rose bushes behind Blandford's platforms, a low wall under BU Central's fence |
| 38, 39 bus stops | `src/bus-stops.js`, `parts/bus_shelters.mjs`, `parts/bus_stops.mjs` | 47 posts, 17 glass shelters with seat and blank poster case (lit at night) |
| 40, 41, 42 platforms | `transit.js`, `parts/platform_*.mjs` | domed plates or worn paint, pavers, concrete or cracked asphalt, drains, cover, shelter feet; Blandford's arched black shelters, blank board and wheelchair lift. BU East is 79.5 m long, BU Central 74.1 m |
| 43 bus station | `parts/busway.mjs` | yellow kerb strip, stop posts, blank boards, lean rails, bollards |

Pickets and chain link are ONE strip each on the see-through mesh, drawn by the shader: two triangles for any length and no shimmer.

A stop's post stands at the front door of the bus stop in `roadnet.json` (`net.places`). The public list says which stops have a shelter (a listed stop
within 70 m on the same side is the same stop) and adds the side streets' stops. A shelter keeps off cycle tracks, walking lines, trees, lamps and signs.

Found on the way: the code that cuts the fence into runs lost the last run of a stretch, so there was no fence for 150 m east of Packard's Corner. Mended.

## For whoever joins it

- **`transit.finish({ surface, net, collision })` must be called once after `createSurface()`** (`src/main.js`, `tools/robot/world.mjs`). It makes the
  static batch; without it the line is not drawn.
- `barriers[].kind` is now `fence` or `jersey` (it was `chain`), with `style`; new lists `edges` and `middle`. `BARRIER_STRETCHES` is gone.
- In `transit.js` the colour decides the surface: `is('ballast', ...)` ties a colour to a kind in `TRACK`.
- Longer platforms moved two stopping points: `B_BRANCH_LINE`, and `roadnet.json` has to be baked with this `transit-data.js`.
- `tools/check_streets.mjs` lets parts stand under the bus station's canopy, which the map calls a building (`OPEN_ROOF`).
- `tools/test_transit.mjs`: the checks for chain link on both sides and a barrier on one side only described the old picture. They now check the five edges, the fences
  between the tracks and their distance from the trains; new are the checks of the bus stops.
- `ctx.transit.busStops` has the places; `src/street-solids.js` makes them solid, also without the close tier's file.
- `CLAUDE.md` was not changed. Two lines there are out of date: "the fence type west of the bridge" is settled now, and the table of files lacks
  `src/bus-stops.js`, `src/transit-surface.js` and `tools/streets/line.mjs`.

## Cost: calls and triangles, high preset, 18:00, `t=40`, headless

| View | before (509b068) | after |
|---|---|---|
| Kenmore busway, west | 58, 499,562 | 58, 495,712 |
| Kenmore end of the line, looking west from the ramp | 53, 347,850 | 54, 345,675 |
| Avenue at Blandford St, east | 57, 431,698 | 57, 452,296 |
| the same, west | 59, 489,897 | 59, 499,436 |
| Avenue at BU Central, east | 63, 537,641 | 61, 535,081 |
| on BU Central's platform | 61, 564,172 | 63, 589,646 |
| Bridge, east | 58, 535,939 | 58, 545,905 |
| Avenue east of Babcock St, west | 51, 219,864 | 53, 225,179 |
| Packard's Corner, west | 50, 127,661 | 50, 140,412 |

The cameras are my own (`merge.md` names its views but I found no coordinates for them); before and after are the same camera. So the line is up to 25,000 triangles dearer on a
platform and about even elsewhere; several of these views were over the budget of 450,000 before. Paid back in part: the flat track no longer goes into the shadow map
(`noShadow` in `src/chunks.js`), fine parts end at 320 m and ties at 420 m. Close tier: 440,000 triangles more in the file, 1 MB zipped more, fullest cell of the campus 9,394.

## Looked at

About 45 pictures at 0.6 to 60 m, by day and at 21:00. Mended after looking: ballast like crazy paving, a stub of fence in the way of the
Blandford crossing, a visible line where the stones faded out, pale rings on the poles, pickets washed out by the lamps' light at night.

## Not done, and known faults

- Job 95, wires: nothing new; the wires, hangers and insulators are the earlier ones. No tension weights, no timber poles at BU East (side not known).
- No scores by a second pair of eyes.
- Two listed shelters found no room between kerb, walking line and wall and are left out: (818, 194) and (1035, 356).
- West of the bridge the edge is open, as in the photos: a player can step onto the tracks there. The robot counts that edge as about 440 more steps of 0.24 m
  (a player gets up them, `STEP_UP` is 0.25). Trains still pass through the player.
- The rose hedge and the ballast slope are drawn up to 0.2 m above the height the player walks on.
- Station names on the platform boards ("BU East", "BU Central") were there before and are unchanged; whether they fit the rule on lettering is for the owner.
- ESTIMATE: floors at Amory and Babcock, rubber panels at the other foot crossings, all fittings, the bus station's boards and rails.
- `central.md` has a chain-link gate end at s 674: left out.

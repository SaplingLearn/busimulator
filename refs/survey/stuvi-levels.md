# Ground that lies lower than the avenue: Student Village I

The game's ground is level with Commonwealth Avenue. Round Student Village I (10 Buick Street) it is not in truth, and
since 26 December 2026 not here either. Code: `src/land.js` (heights, cutting, walls), `src/land-data.js` (the numbers,
written by `tools/fit_land.py`), `src/streets/land-draw.js` (steps, walls, fences), `tools/closeup/land.py` (the buildings'
feet), `tools/test_land.mjs`.

## Source
Heights: the bare-earth model from the federal lidar of 2021 (USGS 3DEP, 1 m, NAVD88, public domain), fetched from
elevation.nationalmap.gov. Under buildings and their shadow it is interpolated and counts for nothing. Outlines: OpenStreetMap
and the state's air photos of 2021 and 2025. No height is taken from any picture or from Google's 3D view.
Fit: a 9 m grid of heights, 0.15 m off the model on average, 0.62 m at the 95th percentile.

y = 0 of the game is 10.6 m NAVD88 here (the south court). Read there, and drawn so:

| Place | NAVD88 | y |
|---|---|---|
| South court with the main door, lawns, alley, arena plaza | 10.7 to 13.1 | 0 (their own rise of 2.5 m is left out) |
| Foot of the steps | 6.4 | -4.19 |
| Buick Street at z -178, -204, -222 | 7.4, 6.5, 6.2 | joins the avenue at 0 near z -152, -4.3 at z -222 |
| North court | 6.0 | -4.5 |
| Street behind | 5.2 to 7.0, 10 at its west end | -5.4 at x -713, 0 at x -863 |
| Car park: way in, middle, foot of the lawn's wall | 6.1, 5.2, 4.8 | -4.4, -5.4, -5.7 |
| Delivery yard, up to the arena's docks | 7.0 to 7.7 | -3.6 to -2.6 |
| Western car park | 10.2 | 0 |

## The steps (high: position, height, slope, landing; the rest as marked)
Head at (-689.0, -220.7), down along (0.989, 0.147): 4.05 m, a landing of 1.9 m at -2.12, 3.8 m to -4.19. 3.4 m clear between side
walls 0.65 m thick whose tops are level, so they stand 4.4 m over the sidewalk at the street. The lower flight turns: the south side wall ends
at the court's edge (s 8.04) and the treads go round it in a quarter of 1.71 m, down along the edge wall too (`TURN` in `tools/fit_land.py`; `gym-back.md`). ESTIMATE: 13 risers in each
flight, pale stone, handrails (one is read in a photograph, its form is not), pickets on the side walls, the shrubs on the ledge
north of the steps. Nobody's feet follow the treads: like the bridges' stairs they walk on the slope through the treads' middles.

## What else follows the low ground
The camera behind the player (never in the earth behind a wall, `shut()` in `src/player.js`), the dirty foot of walls
(`landTexture()` in `src/building-surface.js`), the haze under lamps (green of `lookDeck`, `src/look-fields.js`). The landscape
architect's photographs show the arena's steps in grey granite; none shows the steps to Buick Street.

## Estimates
Buick Street's blend up to the avenue; walls of the car parks (concrete, chain link, ivy); the lawn's wall in cut stone; how many cars
stand in the car park (62 % of the bays that are clear); windows and courses of the storey under the court's level.

## Not as it is
1. North of the street behind, the railway and the turnpike's ground lie at y 0 as before; in truth they are lower than the street,
   behind a fence and a drop of 0.9 m. So a wall of up to 5.5 m stands along the street's north and outer side that is not there. It can
   go when the river side gets its own level.
2. way/29888004 (east of Buick Street) stands with its feet run down to the street; in truth the whole building probably stands about
   4 m lower. Its yard stays at 0.
3. The lawns' slope, the alley's rise, the sunken bed at the west tower and the avenue's own hill west of here (up to 9.6 m).
4. No way leads from the car park up to the lawn: none is mapped or seen. One goes round by the street and Buick Street.

## NOT RESOLVED
1. Steps: number of risers, lights, a rail in the middle (treads and handrail: `gym-back.md`). 2. The step-free way from Buick Street to the south court, and whether a
lift leads up from the north doors. 3. Which windows and doors the storey on Buick Street, the north court and the car park has.
4. Height and material of the parapet on the lawn's wall; a fence on it. 5. Sill heights of the arena's docks. 6. The ground
way/29888004's and way/29822911's heights are counted from. 7. (settled: the raised landing at FitRec's north-east corner is a terrace
before one of its doors, `gym-back.md`.) 8. Pay booths and gates at
the car park's way in: seen from the air only, so not drawn.

# The plaza before the science center (580 to 596 Commonwealth Avenue)

World metres, x east, z south. Code: `src/metcalf-plaza.js` (the plan, paving, trees, seats, bins, docks), `tools/closeup/metcalf_plaza.py`
(walls, seats, soil), `tools/streets/parts/metcalf_plaza.mjs` (joints, slats, grass), `src/props-art.js` (the sculpture).

## Sources
- AIR: the state's air photos of spring 2019, 2021, 2023 and 2025, 15 cm (MassGIS, tiles 19TCG255905 and 19TCG270905, from the state's
  open download store): looked at only.
- LIDAR: federal lidar of 2021 (`MA_CentralEastern_1_2021`, public domain, about 11 points a square metre) and of 2015 for the sculpture:
  outlines, heights, tree places and crowns.
- MAP: OpenStreetMap (walks, lawns, two benches, a bin, bike parking); CITY: the city's lists of lamps, trees, bike stations.
- NOTES: `realism/photonics_metcalf.md` (what an earlier study saw in the university's photographs: brick, raised lawns in pale concrete
  seat walls, the sculpture's form and material).
- Not reachable from here: Wikimedia Commons, the university's pages, the state's tile service. So no picture at eye level was seen for this
  note. Nothing from Google.
- Air photo and lidar lie 0.4 to 1.2 m south of the map's buildings here (their datum); everything was moved 0.7 m north to agree with the map.

## Build sheet
Frame: from (590, 119.3), u to the east along a line turned 9.0 degrees to the south, v away from the avenue.

| Thing | Measured | Source | Confidence |
|---|---|---|---|
| Four stepped lawns, each of three boxes 5.8 x 4.96 set off by 4.9 along and 1.2 across | middles (-9.1, 0.8), (16.05, 0.93), (-9.1, 16.67), (16.05, 16.77); mirrored round the sculpture | LIDAR fit, AIR | high, 0.15 m |
| their walls | 0.8 wide, pale concrete, top 0.71 over the paving | LIDAR, AIR | high; colour ESTIMATE |
| seats let into both long sides of every box, a full-height block at each outer corner | seat 0.45 high, 0.45 deep, block 0.75 | LIDAR (a lower strip on every long side, none on the ends); AIR shows the shadow line on the two northern ones | high for their being there, 0.1 m for the sizes |
| their lawns | clipped grass, 0.71 to 0.74 high, 0.92 in the south-west one | LIDAR, AIR | high |
| West bed | u -19.75..1.2, v -13.15..-6.6; pale wall 0.36, 0.5 high; grass rising to 0.6; two trees | LIDAR, AIR | high |
| East bed | u 6.0..22.85, v -12.95..-6.5; wall 0.48; grass to 0.67; two trees | LIDAR, AIR | high |
| Long dark seat on the east bed's south wall | u 7.6..22.1, about 0.5 wide | AIR 2019, 2021, 2025, MAP (bench) | place high; that it is slats of wood: ESTIMATE |
| The same on the west bed | there in 2019, 2021 and 2023, gone in 2025 (a dotted line on the wall is left) | AIR | high; built as in 2025, without |
| Small bed | u 31.0..35.3, v -12.8..-9.7; 0.46 high; brown soil, one tree | LIDAR, AIR | high |
| Corner bed at 580 | four-sided, 0.34 high, one small tree | LIDAR, AIR | high; its slanting side 0.3 m |
| Brick | red, from the avenue's kerb to the walls and down the side street beside the building | AIR, `questrom-walks.md` | high |
| Pale slabs | two strips 2 m wide and cross fields round twelve open squares of 1.85 m, a pale field before 580 | AIR 2021, 2025 | high in the sun, medium in the shade (v over 5) |
| Twelve trees in the squares | u 31.9, 35.9, 39.9; v -1.2, 3.65, 14.1, 20.45 (the first of the third row about 1 m nearer the avenue); 6.6 to 9.4 m | LIDAR, AIR | high |
| Four big trees in the long beds | (574.9, 106.6), (584.3, 108.4), (599.8, 110.6), (608.4, 112.0); 15.5 to 16.6 m, crowns 10 to 11 m | LIDAR, AIR | high |
| The sculpture | middle (592.0, 128.6); block 2.2 x 3.6, 1.75 high; bars lean to the avenue, narrow at about 3.5 m, top at 7.6 m | LIDAR 2021 and 2015, AIR shadows | high for block and height; bars by NOTES, number ESTIMATE |
| Two bunches of globes | (571.6, 118.2), (570.0, 131.3); 5.0 m, a ring of white globes about 1.2 m across | CITY, LIDAR, AIR | place and height high; six and one in the middle: ESTIMATE |
| Lamps on the four stepped lawns | (583.4, 118.4), (603.5, 121.6), (580.7, 135.2), (600.5, 138.5); the first about 5 m over the plaza | CITY, LIDAR (one), AIR shadows | place high; form NOT RESOLVED, the campus lantern |
| Pairs of bins | (574.6, 110.3), (589.6, 119), (596.6, 135.5); 1.3 x 0.7 x 1.3 m | LIDAR, AIR, MAP (the third) | high; kind by size |
| Pillar, 3.5 m | (615.5, 110.3) | LIDAR, AIR | high; built by `src/furniture/campus_maps.js` |
| Bike station, 20 docks | near (577.6, 111.2) | CITY, MAP | in none of the four spring photos, so its line is an ESTIMATE: along the west bed's south wall |
| Bike parking for 20 | (567.9, 131.3), bikes there in 2019 and 2025 | MAP, AIR | high |

## Left level
The plaza rises 0.5 m from the avenue to the building and 0.2 m more to 580; between the small bed and the corner bed there is one low step,
here a flush pale line. The game's ground is level. The step down to the yard east of the building (2.5 m, x over 645) is not the plaza's.

## NOT RESOLVED
1. Kinds of all trees: spreading for the big four, slender for the twelve, chosen by crown. 2. What grows in the two small beds (brown soil in
every photo). 3. The form of the lamps on the stepped lawns and whether more than one hangs on a post. 4. Whether the west bed gets its long
seat back. 5. The number of globes and of the sculpture's bars. 6. The pattern of the brick, any band in it: none is seen from the air.

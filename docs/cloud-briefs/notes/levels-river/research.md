# levels-river research (started 26 Dec)
World metres x east, z SOUTH. LIDAR = USGS 3DEP bare-earth 1 m DEM (2021 lidar), public domain, m NAVD88.
## Method (done)
- elevation.nationalmap.gov 3DEPElevation/ImageServer/exportImage works. MUST ask in EPSG:3857 with the exact aspect (in 4326 it silently grows the box and the heights land in the wrong place). `get_dem.py` here fetches the whole map; `dem.npz` = int16 cm, D[floor(z+800), floor(x+1470)].
- Check against the earlier StuVi lidar readings: alley 13.18 (13.1), terrace 9.5 (10.7: building smear), Buick 6.21 (6.2), north court 6.00 (6.0), car park 5.19 (4.7-5.3). Good. Far better than the 20 m contour grid.
## KEY FINDING: the avenue itself is not level (LIDAR, high)
Avenue surface m NAVD by x: -1400 12.0 | -1000 13.5 | -900 13.6 | -850 12.8 | -800 11.5 | -750 10.3 | -700 8.8 (Buick corner 9.1) | -650 7.4 | -600 6.0 | -550 5.2 | -450 6.0 | -400 7.8 | -350 8.3 (bridge crest over the Pike) | -250 7.0 | -200 6.0 | -150 4.8 | -100..+350 4.5..4.2 | 400..700 4.2..4.0 | 900 3.6 | 1000..1300 3.0.
So "the avenue = 0 everywhere" hides a 9.6 m hill west of St Paul Street. East of x -150 the avenue is level within 0.5 m (1.5 m to Charlesgate): there the river slope relative to the avenue is consistent. At StuVi it is NOT: the south court/alley (10.7/13.1) is level with the avenue there, but the river road is not 4 but 10 m below it.
Bay State Rd 3.3 (x 330..590), 3.2-3.0 (x 620..1000); Back St 2.8; Buick St 9.1 at avenue -> 8.3 z -162 -> 7.4 z -178 -> 6.5 z -204 -> 6.2 z -222 -> 5.5 z -275; Pratt/north street 5.2-5.6, up to 7.0 at (-772,-364) and 10 at (-863,-410).
## Lidar sections, m NAVD (high, except under buildings, where the DEM is interpolated); scripts xs.py, along.py
| x | avenue | next street / yard | Back St or last campus ground | parkway | path | bank edge z |
|---|---|---|---|---|---|---|
| -850 | 13.3 | 12.8 z -240 | 9.7 z -416 then WALL to 4.7 (railway) | 3.1 | 2.8 | ~-520 |
| -760 | 11.2 | alley/lawn 13.4 z -259 | WALL z -271: car park 5.0; street 6.5 z -355; Pike ground 4.5 | 3.0 (z -430) | 3.1 | -455 |
| -697 | 9.4 | south court 10.6, north court 6.0 | street 5.3; Pike ground 4.2 | 2.7 | 2.6 | -405 |
| -560 | 5.6 | 6.6 z -153 | 2.8 z -193..-257 (yards N of avenue, rail) | 2.1 | 2.0 | -302 |
| -440 | 5.9 | 5.8 | cut 2.0..1.5 | 1.6 | 1.6 | -243 |
| -230 | 7.1 (bridge head) | 7.5 z -100 | 6.1 z -132, 2.7 z -164 | 1.9 | 1.9 | -234 |
| -130 | 4.6 | 4.4 z -83 | 4.0 z -107, 3.0 z -155 | 2.8 | 2.6 | -233 |
| -60 (union) | 4.4 | 4.7 z -94 | dock 1.3 z -110..-142 | 2.5 | 2.3 | -227 |
| 0 (law, chapel) | 4.6 | 3.4 z -68 | 2.9 z -140 | 1.8 | 1.7 | -207 |
| 60 (BU Beach) | 4.7, terrace 4.8 z -57 | lawn 3.3 z -73, 3.6 z -120 | bank ~3.6 | 0.9-1.4 | 1.4 | -188 |
| 150 | 4.5 | lawn 3.1 z -59..-100, 2.7 z -115 | bank 3.5 z -131 | 0.9 | 1.3 | -179 |
| 260 | 4.4 | 3.2 | 2.8 z -97, bank 3.1 | 0.9 | 1.2 | -167 |
| 340 | 4.1 | 3.3 (Bay State) | 2.8 z -108, wall | 0.9 | 1.4 | -162 |
| 446 | 4.2 | 3.3 | 2.8 z -99, wall | 1.0 | 1.6 | -178 |
| 640 | 4.0 | 3.2 | 2.7 z -81, wall | 1.0 | 1.8 | -176 |
| 900 | 3.7 | 3.2 | 2.6 z -58, wall | 1.0 | 1.5 | -120 |
| 1000 | 3.3 | 3.0 | 2.4 z -46 | 1.5 | 1.4 | -132 |
Parkway: 2.4 (x -890) .. 3.3 (-800) .. 2.0 (-530) .. 1.2 (-340) .. 2.9 (-130) .. 1.8 (0) .. 0.9 (100..950) .. 1.9 (1100) .. underpass at the east bridge -1.4 (1440) .. 2.9 (1564). River path 1.2..1.8 east of 0, 2.0-2.7 at x -30..-150, 1.5 at -400, up to 3.2 at -770.
Water: lidar's flattened surface reads 0.01 m NAVD; normal pool ~0.3 m (ESTIMATE, from memory of the basin's datum; web search found no NAVD figure: NOT RESOLVED). Used here: 0.2 +-0.3.
The corridor team (work/levels/research.md, 26 Dec 15:46) uses the same DEM plus the raw point cloud (class 17 = bridge decks); it corrects the brief: land grid h is DECIMETRES, not feet.
## Working decisions (draft, reasons below in the final part)
- One water level is unavoidable, so ONE river datum: y = lidar - 4.0 for everything north of the campus edge (parkway -3.1, path -2.6, water -3.8). Bay State Rd, Back St, the lawn and all buildings stay at 0: they are -0.7..-1.4 there in truth; loss hidden between the avenue and the edge.
- StuVi: court, alley, lawns 0 (true 10.7..13.1); low side = lidar - 10.6, limited to about -4.3 (steps 4.2 true, storey true; the car park's wall 4.4 of 8.4).
- Bank of the BU Beach: lidar 3.0-3.6 against lawn 3.1-3.3: only about 0.4 above the lawn (code: 1.5), but 2.7 above the parkway.
## Code facts (main checkout, uncommitted tree of 26 Dec)
- src/player.js:317 footing() = pos.y > 1.5 ? pos.y : 0: below 0 the collision still tests feet at 0 -> walls that end under 0 (top <= 0) do not stop, all others do. :318-319 stepOk STEP_UP 0.25 (up only; DOWN is free: one can walk off any wall). :70/:646 CAM_MIN_Y 0.35 absolute: camera cannot follow below 0. :269, :722 same 1.5 rule.
- src/collision.js:408-442 baked segments store base/top as UNSIGNED mm: nothing under 0; :681, :955 Math.max(0, base).
- src/occlusion.js:347: eye below 0.3 m = occlusion OFF; :36,:71 occluder walls reach 20 m below 0 (wrong once low ground is seen under/over them).
- src/people-places.js:473-486 groundY and src/world-start.js:77 = the one height question (surface -> decks). traffic.js:96 heightAt uses surface+laneY, NOT bankY. birds.js:939, street-furniture.js:147 (standY), world-start.js:104 trees, :110 drift.
- ground.js:760-783: masks/plates flat at 0 and ROAD_Y; river.js:92-108 mask order -8.75 writes 0 or ROAD_Y.
- parkway.js: helper low(x,z)=surface.surfaceY drives rails, fences, jersey; but benches, bins, fountain, posts, lamps, warnings, yellow line, gantries, picnic use literal 0.
- look-fields.js:84 deck map is 0..20 m unsigned; street-surface.js:322 gutter shade reads world y absolute.
- stuvi.py:249 BASE1 4.5: storey 1 is drawn AT the south court; in truth storey 1 stands on Buick Street/north court and the court is storey 2 (lidar 10.7 against 6.0).
## ADDED BY THE OWNER (26 Dec): (3) the stair from Buick Street up to the plaza with StuVi 1's main door, must-have of its own; (4) the parking lot behind StuVi 1 lies below the plaza, must-have. To be designed separately.
## Stair to the plaza: lidar 2021 at 0.5 m (high)
Axis (-689.6,-220.75) -> (-673.5,-218.35). s = m from the head. Court 10.62. Upper flight s 0.6-4.6 (x -689.0..-685.1): 10.62 -> 8.50 = 2.12 m. Landing s 4.6-6.5 (x -685.1..-683.2) at 8.46. Lower flight s 6.5-10.3 (x -683.2..-679.4): 8.46 -> 6.43 = 2.03 m. Rise 4.19 m in all, slope 0.53. Then flat brick 6.43 -> 6.29 to the back of the sidewalk x -672.5, kerb 6.15.
So the foot is at x -679.4, NOT at the pale band x -673.9 of today; the map's line runs on to -674.
Clear width 3.4 m (t -1.75..+1.6). Side walls 0.6-0.7 m thick, LEVEL tops 10.8-10.9 (0.2-0.3 over the court) the whole length, so 4.4 m high at the street end. South: planter at court level 10.65-10.7, t 2.3-7, up to the gym's wall. North: narrow lower ledge 8.84 then StuVi 1's east slab.
DECISION: StuVi lidar datum 10.6 = game 0 (roofs agree). Western car park (-815,-349) is at 10.2: NOT low (-0.4). The low one is the lot at (-760,-300): 4.9-6.2.
## Parking lot behind StuVi 1: lidar ground points 2021 (high), m NAVD (game = minus 10.6)
- MAIN LOT (mapped (-760,-300)): 4.8 along the foot of the lawn's wall (z -275), 5.2-5.4 in the middle (z -300), 5.6-5.8 (z -325), 6.0-6.2 at the way in (-750,-342). It falls about 1.3 m in 65 m TOWARDS the wall (2 %), sideways under 0.5 m. Against: south court -5.8..-4.4; lawn/alley (13.1-13.5) -8.3; north court (6.0) -1.2..0; Buick St at the stair (6.2) -1.4..0; Pratt side street beside it (6.4 at the way in, 5.2 at (-718,-326)) level; Soldiers Field Rd (2.7) +2.1..+3.5; water (0.22) +4.6.
- WESTERN LOT (-815,-349): flat at 10.1-10.3: 0.4 under the court, 3 m ABOVE the yard, 5 m above the main lot. NOT the low one.
- DELIVERY YARD between them (service road 615): 7.0 at the street -> 6.8 (z -353) -> 7.7 at the arena's docks (z -305..-330). 0.4-2.4 above the main lot: banks/islands between them (grass islands of stuvi-lot.js carry the difference). Wall between the western lot and the yard x about -793 (z -373..-335): 10.2 -> 7.3 = 2.9 m.
- Lawn's wall: ground 13.1-13.5 above, 4.8-5.2 below, vertical within 1 m; top 13.8-13.9 (parapet 0.4-0.8 over the lawn). West end returns to the arena (x -791), east end to StuVi 1's west slab.
- Pratt-side street (road 854/70): 8.5 (-816,-391), 7.8 (-795,-378), 7.0 (-772,-364), 6.1 (-747,-347), 5.6 (-734,-337), 5.1 (-713,-323): 3.5 % falling east. On to 10.1 at Harry Agganis Way.
- Way in: road 463 leaves it at 6.4 and falls to 5.6 in 25 m: 3 % (max about 5 %). No ramp needed.
- StuVi 1's slab stands with its foot at 5.2-5.5 on the lot side, 6.0-6.6 at the north court, 13.1 at the lawn's corner (west), 10.6 at the south court.
- No stair or ramp between lot and lawn/alley/court in lidar or map. Lot to north court: on foot along the street (paths 499, 498, 851), level.
- Step-free way from the avenue to the main door: arena plaza 12.6-12.9 (z -150..-165), alley 13.1 level, lawn walk 13.4, then down to the junction 11.8 and court 10.6: steepest 6 % for 10 m near (-731,-242), else 3-4 %. No step in it (lidar, high for grades; that BU signs it as THE accessible route: NOT RESOLVED). Buick sidewalk itself is 7-8 % at z -160..-180.
More lidar: Silber footbridge deck 4.9 over parkway 0.9; chapel footbridge about 5.5 (rails 6.6 hit; ESTIMATE) over 0.9; storrow-over 7.3-7.6 over 1.5-2; Charlesgate main 9.6-10.4; east bridge (x 1436) deck about 9 (ESTIMATE), parkway under it down to -1.4.
Correction: Buick Street's steepest part is 5-6 % (z -162..-190), not 7-8 %.
Air photo 2021 (mine, looked at): main lot, western lot, yard and concrete dock apron as described; blue accessible bays along the wall's foot; pay booths in the way in; lamps in the rows. The stair lies in the gym's shadow in the 2021 photo: material not readable.

# FINAL DESIGN
Heights h = m NAVD, y = game metres.

## 0. Heights chosen
| zone | rule | y |
|---|---|---|
| avenue, Bay State Rd, Back St, BU Beach lawn, alley, StuVi lawns, south court, western lot, all present building feet | unchanged | 0 |
| StuVi low side (A) | y = h - 10.6 | stair foot -4.2, Buick kerb -4.4, north court -4.6, corner -5.0, side street -5.4 (x -713) .. -3.6 (x -772) .. -2.1 (x -816) .. 0 (x -863), main lot -4.4 (way in), -5.3 (middle), -5.8 (foot of wall), yard -3.6 .. -2.9 (docks) |
| Buick Street between avenue and stair | ESTIMATE blend: 0 at z -142, straight to -4.3 at z -222, ends rounded 8 m | 5.4 %, at most 6.5 % (true: starts at -1.5, 5-6 % at the steepest) |
| river strip (B) x -450..1000 | y = h - 4.0 | parkway -3.1 (x 100..950), -2.2 (0), -1.2 (-100), -2.8 (-340); path -2.2..-2.8, -1.3 (x -90) |
| river strip west of -450 | ESTIMATE | parkway -2.8 -> -3.2, path -3.0 |
| east of x 1000 | ESTIMATE blend back to 0 by x 1150 (before the Charlesgate decks) | |
| water, one level everywhere | h 0.22 | -3.8 (now -1.05) |

WHY NOT TRUE EVERYWHERE: the avenue climbs 9 m from x -560 to -900 and the game has it flat. StuVi's datum is 10.6, the river's 4.0; one water level cannot serve both. Consequence, to be told to the owner: beside StuVi the parkway (-3.2) is about 2 m HIGHER than the side street (-5.4), in truth 2.6 m lower. Between them run railway and viaduct (corridor team), so it is seen only from under the viaduct and when flying. Milder variant with one constant: compress A below the stair foot, y = -4.2 - 0.4 (6.4 - h): lot -4.3..-4.8, side street -4.7; the stair stays true. I recommend true values for A.

## 1. Cross-sections, relative to the avenue's sidewalk at that x (true) -> game
| x | avenue h | campus side | StuVi/edge | parkway | path | water |
|---|---|---|---|---|---|---|
| -760 | 11.2 | lawn +2.2 -> 0 | lot -6.2 -> -5.7; side street -4.7 -> -3.9; ground under viaduct -6.7 | -8.2 -> -3.2 | -8.1 -> -3.0 | -11.0 -> -3.8 |
| -697 | 9.4 | court +1.2 -> 0 | north court -3.4 -> -4.6; street -4.1 -> -5.3 | -6.7 -> -3.2 | -6.8 -> -3.0 | -9.2 -> -3.8 |
| -440 | 5.9 | -0.1 | cut (corridor) | -4.3 -> -2.8 | -4.3 -> -2.6 | -5.7 -> -3.8 |
| -230 | 7.1 | +0.4 | yard -4.0 -> -1.0 | -5.2 -> -2.1 | -5.0 -> -2.1 | -6.9 -> -3.8 |
| -60 | 4.4 | +0.3; dock -3.1 (not built) | -1.5 -> 0 | -1.9 -> -1.5 | -2.1 -> -1.7 | -4.2 -> -3.8 |
| 60 | 4.7 | lawn -1.2 -> 0 | bank -1.1 -> +0.4 | -3.8 -> -3.1 | -3.3 -> -2.6 | -4.5 -> -3.8 |
| 260 | 4.4 | -1.2 -> 0 | -1.3 -> 0 | -3.5 -> -3.1 | -3.2 -> -2.8 | -4.2 -> -3.8 |
| 446 | 4.2 | Bay State -0.9 -> 0 | Back St -1.4 -> 0 | -3.2 -> -3.0 | -2.6 -> -2.4 | -4.0 -> -3.8 |
| 640 | 4.0 | -0.8 -> 0 | -1.3 -> 0 | -3.0 -> -3.0 | -2.2 -> -2.2 | -3.8 -> -3.8 |
| 900 | 3.7 | -0.5 -> 0 | -1.1 -> 0 | -2.7 -> -3.0 | -2.2 -> -2.5 | -3.5 -> -3.8 |
Source: USGS lidar 2021. Confidence: high in the open, medium within 3 m of walls and under buildings.

## 2. MUST-HAVE: the stair to the plaza (step A)
IS IT THE STAIR PEOPLE USE? The map has one flight of steps on this court (path 1558, handrail tagged), on the line Buick crosswalk (z about -214) - steps - east walk - main door (-699.3,-257.5). Lidar shows a 3.4 m wide stair there and no other from the street. High. Whether residents mostly use a north door from Buick/north court instead: not known.
OTHER WAYS TO THE COURT: (a) step-free from the avenue: arena plaza (h 12.6-12.9), alley 13.1, lawn walk 13.4, down to the junction 11.8, court 10.6; worst 6 % for about 10 m; (b) indoors, by lift from the north court door (level 6.0) - INFERRED, NOT RESOLVED; (c) short steps from the raised landing at the gym's NE corner (h 13.1, x -704..-695, z -219..-216, down along z -221), use unknown. No outdoor ramp from Buick Street in lidar, air photo or map: high that there is none.
SHAPE (s from the head (-689.0,-220.7), direction (0.989,0.147)):
| piece | s | y | |
|---|---|---|---|
| court | <0 | 0 | brick |
| upper flight | 0-4.05 | 0 -> -2.12 | 13 risers of 163 mm, treads about 0.33 (count ESTIMATE from rise; slope measured) |
| landing | 4.05-5.95 | -2.13 | 1.9 m |
| lower flight | 5.95-9.75 | -2.13 -> -4.19 | 13 risers of 158 mm |
| forecourt | 9.75-16.6 | -4.19 -> -4.35 | brick to the walk; the foot moves from x -673.9 to -679.4 |
Clear width 3.4 m. Side walls 0.65 m thick, level top y +0.25 for the whole length, ends square at the street: 4.4 m tall there (measured). South of it the planter (STEPS_BED) at y 0..+0.1, 4 m wide to the gym, its east end a 4.4 m wall at x -681. North: ledge at y -1.8, 1 m wide, then the slab.
Handrails: one each side on the walls, 0.95 m, turned down at both ends (handrail READ, form ESTIMATE); a middle one NOT RESOLVED, none drawn. On the level side-wall tops: a dark picket rail 0.85 m so nobody steps off (ESTIMATE; existing RAIL style). Material: pale stone or concrete treads and wall caps, brick forecourt: ESTIMATE (the photo is in shadow). Lamps: recorded one at (-694.6,-245.4) and the mapped one (-699,-225) stay on the court; two small wall lights at the landing would be invention: leave out.
REFERENCE LEVEL: the court stays y = 0, Buick Street goes down. Proof: the model's roofs over y 0 (59.4 / 30 / 48.3) equal lidar roofs over the COURT (58.8 / 29.5 / 48.6). Raising the court by 4.2 instead would need StuVi 1, FitRec's court side, lawns, alley, arena plaza and the avenue's west part raised as well, or a 4 m step in the lawn walk to the gym: rejected.
What it means for neighbours: StuVi 1 gets a foot storey under 0 on Buick, north and lot sides; FitRec's Buick face (x -686..-676, z -153..-225) a plain skirt 0 -> -4.3; opposite, way/29822911 (z -180..-143) skirt 0..-2.2; way/29888004 (z -245..-190) stands on the low walk: move whole building down 4.0 (manifest `lift: -4`), its top falls with it (check: is its height counted from the street? ESTIMATE). Its yard goes down with it to a retaining edge at x about -600, z about -188 (ESTIMATE; the corridor's ground begins there).
MEETING AT DIFFERENT HEIGHTS: court, lawns, walks to gym and arena stay level with 0 (true rise of 2.5 m to the alley left out). Buick's west walk follows Buick. FitRec's Buick wall holds the difference. At z -225..-229 the east slab does.
MOVING: walk height = the SLOPE line of each flight (as decks.js stairs do, linear()), not treads, so feet do not stutter and STEP_UP 0.25 never triggers. Walk, run: fine. Bike: rolls up and down the slope like today's bridge stairs; landing 1.9 m and both ends open, so it cannot be caught; the bike left standing on a flight must be re-mountable: robot case. People: roadnet walk edge from path 1558 exists on both ends; its end must be the new foot; y comes from groundY.
CAN IT COME FIRST? Yes. It needs Buick Street lowered, and Buick runs into the north corner, side street, north court and lot; none of it needs the river. It needs the corridor's ground under the viaduct to exist at its south edge (z about -300 at x -675 to -372 at x -780): true ground there h 4.3 = y -6.3; if the corridor chooses another level the difference is a low wall/fence at the street's north edge (true: 0.9 m drop behind a fence).

## 3. MUST-HAVE: the drop and the parking lot (same step A)
Which lot: the MAIN one at (-760,-300) (pay lot with booths). The western one (-815,-349) is only 0.4 m under the court and stays at 0.
Edges, clockwise:
- South: lawn's wall, line PARAPET (stuvi_grounds.py:26). Face from y -5.9 to 0 plus the parapet it has now (measured only 0.4-0.8 above the lawn; keep 1.1 for safety: ESTIMATE). Plain pale stone/concrete (NOT RESOLVED). BEDS.lot patch goes down to -5.4.
- West: the arena's east wall (x -791, z -295..-277), blank, extended to -5.9; then the yard's bank: grass islands slope from yard (-2.9..-3.6) to lot (-4.8..-5.3), 1:3 or less; at x -793, z -335..-373 a retaining wall 2.9 m between western lot (0) and yard with fence 1.2 m on top (survey item 11: fence and low wall seen).
- North: street, open. Way in at (-752,-345): y -4.2 -> -5.0 in 25 m, 3 %; yard mouth -3.6, up 1 % to the docks at -2.9. Street itself 3.5 %. No ramps to build.
- East: StuVi 1's west slab, wall to -5.4; north court beyond at -4.6, on foot by the street only.
- No stair or ramp from the lot to lawn, alley or south court exists: build none. People walk round by Buick Street and the stair, or up the street to Harry Agganis Way.
Building feet to run down: StuVi 1 west slab -5.5, north faces -4.6..-5.4, Buick face -4.4: foot storey 4.5 m with gridded windows as base1() has it (north doors at (-707.5,-284.4) and (-696.4,-275.6) move down 4.6; which windows are real: NOT RESOLVED); the court side unchanged. Arena: NE docks -2.9: dock doors and sills down 2.9 (arena_fitrec.py:381-386), wall from there down; east wall blank -5.9. StuVi 2: its court side stands on the western lot at 0, nothing; north end on the street slope at 0..-1: skirt 1.5 m. FitRec: lawn side nothing, Buick side skirt.
Safety: parapet, retaining fence and stair walls are collision walls from -8 to their top, so they stop from both sides; the lot is open to the street on 40 m, so nobody is trapped.

## 4. The river slope (step B)
Region: strip from the campus edge line (-450,-212) (-340,-199) (-221,-186) (-165,-160) (-6,-160) (100,-143) (236,-128) (338,-112) (446,-103) (640,-86) (780,-73) (900,-62) (1000,-56) to the water, x -880..1150.
- Edge: x 337..985: the stone wall of parkway.js:95 (seen 2-3 m from the road, docs/streets/river.md) becomes the retaining wall, top at 0 with its iron fence. Lidar's drop is 1.5-1.9, the game's 3.0: difference is the unbuilt slope of Bay State Road. x -6..337: grass slope 1:2.5 from the bank's crest; BANK.y 1.5 -> 0.4 (lidar), width as now. x -165..-6: slope 1:4 (real drop there only 1-1.5). x -450..-165: ramps of roads 34/844/305 fall 0 -> -1.1..-2.0 at about 4 %, yard slope.
- Parkway on a flat bed 21 m wide with its median; strip and path 0.4-0.8 above it; bank from path (-2.6) to water: quay wall or riprap 1.2 m as river.js already draws.
- BU Bridge: profile (decks.js:44) to lidar rise over the avenue: 0, +1.3 (z -140), +2.5 (-180), +3.0 (-200), +4.0 (-240), +4.3 (-260), +4.2 (-280), +3.1 (-320), +0.3 (-380). Clear over the parkway 3.0 + 2.1 - 1.05 = 4.1 m at z -205 (limit 3.05 m). Arch and piers hang from the deck; stairs' feet -> land. North end: Cambridge stays 0 (h 8.5, true +0.3).
- Freight bridge (decks.js:84, y 3.5): belongs to the corridor team's line; needs deck - 3.0 = about +1.3 under the arch.
- Footbridges: Silber deck 4.9 -> y +0.9 (4.0 over the parkway); chapel the same +0.9..1.5 (ESTIMATE). Campus flights get short (5-9 risers), river flights longer: feet to land(x,z).
- Charlesgate and storrow-over decks: untouched, because the ground is back at 0 by x 1150.
- Cambridge side: ground 0 to the quay; water 3.8 below (true about 2.5-3.8): higher wall/riprap; lowering the path there is a later step.
- Muddy River: water -3.8 under level bridges (true -2.8): higher banks only.

## 5. Mechanism
LOCAL LEVELS, single-valued: `land(x,z)` (0 outside the low regions) from a small set of flat facets (triangles cut along kerbs, walls, path edges), pure, shared by worker, tests, bakes. surfaceY = land + today's value. The map keeps y = 0 for everything else. A general height field is NOT needed for the three must-haves nor for the river strip. It would be needed only for the avenue's 9 m hill; that touches every building foot, tram, roads, some 90 literal zeros: weeks and high risk; not recommended.
If the corridor branch brings its own function (likely in src/surface-levels.js/surface.js), add these facets there; do not make a second one.
Drawing: today's opening pattern (ground.js header, transit.js:1977): open the plate at y 0 over the low polygon in `ground-depth` (-11); draw the low facets' depth (-10.95), then low paint cut to the same facets (extend clipPoly/chunkFlat, ground.js:348-470, to cut by facet) with depth test and polygon offset, -10.9; kerb step by adding land() to the lowered road, kerb and marking vertices; river mask joins at -8.45..-8.75 with `aOpen` at land height (river.js:92-108). Walls, stair, skirts: ordinary geometry in the river-bridges Kit or the building glb.

| file:line | change |
|---|---|
| src/surface-levels.js (new consts), src/surface.js:169 createSurface, :861 surfaceY, :874 slopeAt | add land() |
| src/ground.js:477 buildFlat, :366 chunkFlat, :760 assembleGround | low region: opening, facet cut, second plate at land - 0.15 |
| src/markings.js:53/:306, src/street-kerbs.js, src/street-surface.js:322 (gutter shade uses absolute y) | y + land |
| src/stuvi-grounds.js:21 AREA.steps/landing, :84-99 bands out, stair in; src/stuvi-lot.js (yard, lot, bays follow) | |
| src/streets/decks.js:44-84 SPECS, :257 groundY, :344 walls() base 0 -> land - 4; piers | stair as SPECS leg `stair`+`landing`, or in land() (I prefer land(): nothing passes under it) |
| src/streets/bank.js:5, parkway.js:52 low(), and every literal y in bench/bin/fountain/bollard/post/warn/gantry/heightBar/picnic/lamps | low(x,z) |
| src/streets/river.js:22 WATER_Y, :159-174 bank profiles, FOOTWAYS, floats | -3.8; bank foot |
| src/player.js:317 footing, :269, :722, :646 | `pos.y > 1.5 || pos.y < -0.3 ? pos.y : 0`; camera floor relative to the ground |
| src/collision.js:532,:536 | solids with base 0 reach down (-20), otherwise one walks under a building from the low side; :467 same for baked segments with base <= 0.4 (the file's format stays); :681, :955 no Math.max(0) |
| src/people-sim.js, people-places.js isFree/clearance calls (24) | default feet 0: low posts (top < 0) are not seen by people; pass groundY as feet, or give low posts top + 6 in the people's copy |
| src/occlusion.js:36,:347 | eye limit relative to land; occluder walls must stop at land there (below: 20 would hide the lot behind StuVi 1 correctly, but not what lies in front) - test with ?occlusion=0 |
| src/look-fields.js:84, look.js:69 | deck map unsigned 0..20: add an offset 8 m |
| src/traffic.js:96, birds.js:939, street-furniture.js:147, world-start.js:77/:104/:110, citylights lamp y, street-solids.js posts' base, trees | take surfaceY, mostly automatic; lamps, trees, posts need y set |
| tools/closeup/stuvi.py:249 (foot storey), :403, :576 (north doors), stuvi_grounds.py:26-60 (walls down, stair walls, bed), arena_fitrec.py:381-386, :593; make_building_models.py manifest `lift` for way/29888004 | |
| tools/streets/site.mjs:107 S.y/S.foot, parts stuvi_grounds.mjs, bay_lines, drifts; frontage.mjs | follow land |
| tools/patch_ground.mjs | path 1558's foot to (-679.4,-219.2) |
Bakes after A: ground:patch, buildings, collision, roadnet, records, streets. After B: roadnet, records, streets.

## 6. Order of small steps (each leaves the game working)
A = stair + plaza + drop + lot, ONE piece for the player (Buick Street, the corner, the side street, north court, yard and lot are one connected surface):
 A0 land() returning 0 everywhere; collision base, footing, camera, occlusion made ready for below 0. No visible change. All tests as before.
 A1 building feet: StuVi 1 foot storey, FitRec and arena skirts, neighbours: hidden under the ground, still no visible change.
 A2 lower the region, with walls, parapet and the stair together (cannot be split: without the stair the court is cut off from Buick Street).
 A3 dressing: dock doors, islands, railings, lamps, shrubs, parked cars; robot pass.
B = river: B1 water to -3.8 with taller banks only; B2 strip lowered from x -165 to 1150 with stone wall, bank, footbridges; B3 bridge, its stairs, strip west of -165; B4 fade at Charlesgate and Cambridge bank.
A does not need B. B needs the corridor (freight track, viaduct columns).

## 7. Tests
test_surface.mjs:52 (outline points at 0: allow land) and :92 (slopes); new checks: land single-valued, no step over 0.25 but at walls, stair slope; test_river.mjs:40-85 (heights, clearance over the parkway >= 3.05, water); test_collision (from below you cannot enter a building; stale bake), test_world, test_traffic (pitch), test_people, test_meet (bodies' heights), test_life, robot: --near -684,-220,40 (stair up, down, run, bike), --near -760,-310,60, --near -690,-280,40, --near 80,-165,60; fall tests along the parapet and the stair walls. Unseen: draw calls in the four views, ?occlusion=0 comparison.

## 8. Risk and size
A: about 900-1,200 lines, medium-high risk (collision under 0, occlusion, paint on slopes); the mechanism is half of it and is shared with the corridor: if theirs fits, 500-700. B: 700-900 lines, medium; mostly literals in parkway.js and deck profiles.
Cost (ESTIMATE, not measured): A: land facets + cut paint 2,500 triangles, walls and stair 600, foot storey 1,500 (detail tier 1,000 more); B: about 6,000 on the whole strip, 2,000-2,500 in a view. +3 to +4 draw calls where a low region is in view (depth, paint, road, markings), 0-1 if they share the corridor's batches. Busiest views (Kenmore, union) do not see A; the union's river side sees B. Removing occlusion below eye 0.3 without the fix would cost far more than the geometry: do A0 first.

## 9. Where it touches the corridor
- Side street's north edge from (-863,-410) to (-656,-274): railway ground h 4.1-4.6 (y -6.3 in A's datum) under the viaduct (deck h 13.3-15.2 = +2.7..+4.6). The corridor's datum here must be 10.6, or a wall takes the difference. In its s: about 1230-1580.
- x -560..-450, z -215..-300: railway to parkway, the freight track t0 climbs to the river bridge; datum changes from 10.6 to 4.0: ESTIMATE, theirs.
- Yard behind way/29888004 and CGS (h 2.6-4).
- One land() function, one low mask, one set of plates.

## 10. NOT RESOLVED
1 stair material, lights, middle rail, exact riser count. 2 whether BU names the alley way as the accessible route; lift from the north door. 3 windows and doors of StuVi 1's foot storey on Buick, north and lot sides. 4 parapet's real height and material, any fence on it. 5 arena dock sills. 6 height reference of way/29888004 and foot of way/29822911. 7 chapel footbridge deck, east bridge deck. 8 normal basin level (0.22 is one flight day). 9 the raised landing at the gym's NE corner. 10 true wall at Back Street: height by lidar 1.5-1.9 at the ground, 2-3 m by eye from the road (part stands free above the ground). 11 union's service dock (h 1.3, 3 m under the plaza): not in this design.
(Last look at work/levels/research.md, 15:53: measurements only, no design or height mechanism yet, no branch area-levels visible. Section 5 and 9 must be checked against it before building.)

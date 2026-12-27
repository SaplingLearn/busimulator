# The ground round Student Village 1, and the ways to the gym and the arena

World metres, x east, z south. Code: `src/stuvi-grounds.js` (paving, lawns, beds, trees, benches, tables),
`tools/closeup/stuvi_grounds.py` (walls, railing, court bank, stone), `tools/streets/parts/stuvi_grounds.mjs` (what grows).

## Sources
- State air photos, spring 2021, 2023 and 2025, federal ones of 2019 (tiles.arcgis.com, services `orthos2021`, `orthos2023`,
  `Massachusetts_Aerial_Imagery_2025`, `USGS_Orthos_2019`): looked at only.
- Federal lidar of 2021 (`MA_CentralEastern_1_2021`): levels, tree places and heights.
- The landscape architect's page (wileen-kao-nd12.squarespace.com/boston-university-student-village-arena, 8 undated photos)
  and one photo of the housing page of 10 Buick Street (uploaded August 2025): looked at only.
- OpenStreetMap: footways, steps, doors, two benches. The lamps are the ones already in `street-records.json`.
- Nothing from Google.

## What is there (confidence)
- Red brick walks through clipped lawns, beds and small trees, not concrete (high). The lawn before the main door is a rounded
  triangle between three walks, not an oval (high).
- North court: paving rings round (-695, -282.5), a raised edge at r 9.5 with a planted bank half a metre up, a wall to the street (high).
- North court, from the 2025 photo brightened (it lies in shade; medium): planted strips between the paving and the raised edge
  and along the wall south of the way out. The way out looks reddish there, the map says concrete: drawn like the court.
- Brick from the steps to the recreation center's wall; the raised terrace at x -706 to -694 is built with the gym (`gym-back.md`).
  The south-west walk ends in a paved corner at that wall (medium).
- Car parks (`src/stuvi-lot.js`; 2021 and 2025, high): one sheet of asphalt with two grass islands, a concrete apron before the
  arena's docks, double and single rows of bays about 2.7 m wide in worn yellow, five hatched places. To about 1 m.
- A brick square joins the alley, x -794 to -770, then a long lawn, with a wall and no way through towards the car park (high).
- Alley: fourteen squares about 3.6 m wide framed in pale stone. Six are grass with a small tree and a broader rim: the second, third,
  fifth, sixth, eighth and ninth from the north, the same in 2021, 2023 and 2025 (high). A long dark thing lies north of each, one at the
  lawn's west end and two at the wall: read as benches (medium; which way they face: ESTIMATE).
- A free-standing stone wall about 3.9 m long and waist-high crosses the middle of the alley south of the last planted square (all
  three years; its south face in one of the architect's photos; high; height by eye).
- Bike hoops: rows in the southern squares, with bikes in 2025 (high for the place, the rows move; 16 hoops drawn, number ESTIMATE).
- The arena's low alley side: seven bare poles lean out over the alley, 6 m apart (2023, 2025; high), with tall brick recesses between
  them over the pale base (one of the architect's photos, small and partly hidden; medium; size by eye). The mapped walk ran through
  the hoops and the wall's end; `tools/patch_ground.mjs` leads it along the arena's wall.
- Planted patch at the car park's corner under the west tower (2021, 2025; high).
- One upright rough pale stone on a low block in tall grass and orange lilies. Here a plain tapered shaft; its hollows are left out.
- Buick Street's west sidewalk is brick from wall to kerb (high).
- FitRec's wall to the lawn (the pool wing, x -776 to -742) is plain brick down to the ground, without the pale base it had here before,
  and tall dense shrubs stand before it (one photo, high). Its east side to the south-west walk is drawn alike (same corner, medium).
- The grass round the stone is a full, arching clump; lilies also line the east walk (one photo, high).

## The levels
The court, the lawns and the alley are level with the avenue; Buick Street, the north court, the car park and the yard lie at their
real heights, 3 to 6 m lower, with the steps between: `refs/survey/stuvi-levels.md`. Still left out: the sunken bed at the west tower
(its railing stands on level ground) and the slope of the lawns.

## Estimates
All colours; the stone's height (2.3 m); the wall's look; the places of the three tables and the two benches on the terrace; the
size of the shrubs. Outlines, walls and beds were laid over the 2021 air photo and lie within about 1 m of it. A few trees were moved off a walk or behind the bank's wall.
One recorded lamp, (-694.6, -245.4), stands in the brick of the east walk; the walk or the record is about 1 m out.

The alley's four lamps are not in the public record: number and places are estimates.

## NOT RESOLVED
1. The stone's artist, title and true height. 2. Kinds of trees and shrubs. 3. Number and places of tables and benches on the terrace.
4. Bike racks in the two courts: none seen, none drawn. 5. (Settled in `gym-back.md`: the south-west walk ends under a deep roof at the gym's
wall, the raised landing before a door.) 6. Whether the edge at r 9.5 is a seat; what furniture the north court has (in shadow).
7. The step-free way from Buick Street to the south court. 8. The parapet's material, any fence on it. 9. A row of pale
stripes along the wall at x -785 to -777, z -274 in 2025 only (loose tables or seats?): not drawn. 10. FitRec's wall along the alley (that to the south court: `gym-back.md`), and the two higher ends of the arena's alley wall, at eye level: no windows invented. A ledge with a row of white dots runs along FitRec's alley side: unknown. 11. Left out at the car parks: the
pay booths and gates at the way in (x -767 to -757, z -340 to -329), the signs of the accessible bays under the wall, the fence and
low wall between the western car park and the yard, parked cars, the framed opening by the north court's wall (x -690 to -684,
z -277 to -272), use unknown.

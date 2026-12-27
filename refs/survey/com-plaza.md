# The lawn and plaza before 640 Commonwealth Avenue

World metres, x east, z south, surveyed 27 December 2026. Tags: P seen in an air photo, L measured in the lidar, S stated in
a published text, I inferred, E estimate. Pictures were looked at only; nothing of them ships.

The brief had the ends the wrong way round: Hinsdale Mall is the street on the WEST (x 367 to 381), a paved court with the
tall laboratory building lies on the EAST (x 450 to 462), Cummington Mall behind the building.

## Sources
- State air photos of spring 2019, 2021, 2023 and 2025, 15 cm (MassGIS, tile 19TCG255905 from the state's open S3 store). They lie up to
  0.8 m apart; 2021 agrees with the lidar and is the measure here.
- Federal lidar of 2021, `MA_CentralEastern_1_2021` (USGS, open S3 store), about 19 points a square metre.
- City records of trees, lamps, basins (already in `street-records.json`).
- Texts, read as search extracts only: the college's student life page (a green space with Adirondack chairs and party lights); BU Today
  2024, best summer study spots (colourful Adirondack chairs, picnic tables, benches); BU Today 2018, COM Lawn (the granite
  fountain, a waterfall of sculptured granite, Edward Monti, 1976); BU Today 2008 (concrete walks, new trees, shrubs and sod, the iron
  fences taken out); the university's list of public art (Armillary Sphere, Carl Berkowitz, outside the college).
- NOT reached: the network of this session let no photo site, no university page, no Commons, no OpenStreetMap through. So nothing
  here was seen at eye level. What only such a photo settles is listed at the end.

## Ground
| what | where | how known |
|---|---|---|
| Two concrete walks that cross at (404.7, 94.8), 2.6 to 2.9 m wide | from the corner (388, 73.5) to (411.5, 106); from (434.5, 80.5) to (388, 102) | P all years, high |
| Concrete walk along the lawn's south edge, 3.5 to 4 m | (382, 103) to (450, 113) | P, high |
| Way over to the entrance, level, 4.5 m between two hedges | x 410.6 to 415.4, z 107 to 117 | P, L, high |
| East court, concrete | x 450 to 462, z 80 to 115 | P, high |
| Grass, four fields; mulch beds in the walks' corners, at the crossing and round the fountain's north side | see `src/com-plaza.js` | P, high; edges to 0.5 m |
| Banks: grass falls from the south walk to the building's basement, 2.1 to 2.4 m deep over 4 to 5 m, level at the foot | x 381 to 408 and x 418 to 438, up to the wall | L, high |
| Everything else is level to 0.4 m | | L |

## The fountain (Edward Monti, 1976; S, P, L, high)
A square platform 9.1 by 8.7 m, turned 9.6 degrees, with a pale edge, its north-west corner at (431, 89.4); on it rough granite blocks and
slabs: a tower 3.6 m, a wall 1.6 m, blocks and long slabs 0.3 to 1.0 m; at its west side a shallow basin 2.7 by 6.7 m of pink granite with
a broad rim. Every block with its place and height: `FOUNTAIN` in `src/com-plaza.js`; plan from the photos of 2019 and 2025, heights from
the lidar. Three granite benches stand round it. The water is off in all four photos (spring); that it runs is S. Where it falls: E.

## Armillary sphere (medium)
A round mulch bed, 1.7 m in radius, with one pale round thing in the middle at (429.6, 102.1), all four years. Nothing else on the lawn fits.
It stood at (431, 96) in the game, which is inside the fountain.

## Trees (L for place, height, width; kinds NOT RESOLVED)
See `COM_TREES`. The dense one at (393.5, 92.5) is green in the spring photos: an evergreen (P, medium). The two at (387, 92) and
(435.3, 104.5) flower or leaf out red or purple in April (P, medium).

## Furniture
- Backless granite benches: two east of the fountain, one south of it, three along the south walk (P all years, high).
- Low pale walls: north-east (442, 84.5) to (450.6, 90.7), 0.55 m high; south-east (453, 99) to (449, 110) (P, L, high).
- Two flat pale boulders at (396.2, 97) and (384.4, 89.8), the second 0.6 m high (P, L; what they are: I).
- Red round tables with six fixed seats, 2 m across: ten in 2019, ten in 2021, one or two in 2023 and 2025. The text of 2024 names picnic tables. Four
  are drawn (E between the years), at places of 2021.
- Adirondack chairs: about 25 in 2021, mostly white and cream, in rings of four to six; 14 to 18 in 2025, white, red, light blue, yellow-green,
  singly or in twos and threes, the most between the walks north of the crossing and west of the fountain (P, high for number and way of standing;
  the colours medium). They are moved about, so their places are those of one day.
- Lamps 6.2 m high at (413.6, 105.9), (446, 88.7), (450.4, 104), (448, 109.8) (L, high); two of them are in the city's records.
- A square red pillar 3.4 m high at (401.4, 76.9) beside the avenue's walk (P all years, L): the campus sign kind of `campus-maps`.

## What the model adds to that (E)
The rail along the upper edge of the banks: one was seen before the west end in the photographs of `com-cummington-as-built.md`; the rest goes by it.
Basement windows stand under those of the ground floor; number and size are ours. Two trunks were moved up to 2.8 m off the walks they would have stood
on: the lidar gives the middle of a crown, not a trunk. Tree forms are what comes nearest to the crown seen from above. The benches lie 0.3 to
0.6 m nearer the lawn than in the photos, off the mapped walk. All colours, and the chairs' and tables' sizes, are ours.

## NOT RESOLVED
1. The party lights: from where to where they hang, and whether they still do. Not drawn. 2. The kinds of all trees, shrubs and hedges. 3. What the
fountain looks like at eye level: finish, letters, where the water falls. 4. Whether a rail runs along the top of the banks. 5. Bike racks and bins: none can be told in
the photos, none drawn beyond the records. 6. The colours of the chairs beyond what 15 cm show. 7. The banner on the lawn. 8. The two boulders.

# 860-872 and 996 Commonwealth Avenue (south side, Brookline)

Built in `tools/closeup/west_small.py`. READ = in a text source, PHOTO = seen in a dated picture, LIDAR = public
survey points, ESTIMATE = chosen here. Pictures were for looking only. All signs are blank boards.

## Sources

| Key | Source | Date |
|---|---|---|
| S1 | bu.edu/articles/2011/a-trip-down-automobile-row | 2011 |
| S2 | grossmanco.com/portfolio/860-872-commonwealth-ave (front, corner, rear, oblique) | about 2013; oblique 2016-18 |
| S3 | photos of the reglazed east half; page of origin not recorded | August 2016 |
| S4 | Wikimedia Commons, pictures at Amory Street station | December 2021 to June 2025 |
| S5 | MassGIS orthophotos | spring 2023, spring 2025 |
| S6 | USGS 3DEP lidar, MA_CentralEastern_1_2021 | 2021 |
| S7 | OpenStreetMap | 2026 |
| S8 | Brookline permit papers for 996 (DocumentCenter 47050, 47051): the site refused access, known from search quotes only | 2022-24 |
| S9 | arrowstreet.com/portfolio/target-packards-corner (the reglazing) | 2016 |

## 860-872 (`way/212272917`)

- Two joined fronts of painted grey-taupe brick with dark grey piers and off-white ornament (PHOTO): a temple front
  with a pediment and white arched entrance (860), and a west half with two entrance bays under curved parapets
  (870, 872) round a centre with a scrolled parapet. The photo of 2011 shows only the west half.
- LIDAR: roof 7.0 m, parapet 8.6, pediment 9.8, curved parapets 9.3, centre 9.8 with the ornament to 10.4; the wings
  behind 5.5 (6.0 with their edge); the step down lies 23.5 m behind the front. The game had 5.5 m throughout.
- Glass: the east half was reglazed to its full height in 2016 (S3, S9); the west shop had a taller, dark-framed
  window under a black band by December 2021 (S4). Masonry the same up to 2025 (S4).
- Amory Street: dark pilasters, three groups of three blind arches, each with a tall window under it, a white block under
  the window and a white key up to the architrave; all nine windows are lit at dusk (PHOTO, two of S3). At the corner a
  strip of pale brick stands between the two dark piers.
- Behind the arches the east wing is ribbed silver-grey metal down to the ground on Amory Street, with black wall lamps
  high up about every 8 m and a door behind a raised landing with a rail (PHOTO, S3, at a sharp angle: +-3 m).
- Dummer Street end of the west wing: ochre square panels over a brown brick plinth, two glazed sectional doors, a
  gridded entrance under a white canopy on rods, a gridded window (PHOTO about 2013; outline still there in 2025).
- The ribbed silver metal wall with small windows is the EAST side of the west wing, on the yard between the wings
  (seen on the right of the rear photo of S2), not its west side.
- Night (PHOTO 2016, 2022): east half warm white over its full height, amber at 870's door, west shop cool white, centre
  shop dim, no floodlights. Lights: `WINDOWS.looks` in `src/citylights.js`.
- The white building with urns to the west is 874-880, a separate one.

NOT RESOLVED:
1. Windows and doors today of the two shops between 870's door and the west shop (last seen 2021-22, partly hidden).
   Built: a wide window, and a window with a white glazed door beside it.
2. The Dummer Street end of the east wing and the yard walls other than the silver one: plain paint (the whole wing may
   be clad in the metal of its Amory Street side).
3. Whether the ochre front still has its colour.
4. Depth of steps, ramp, terrace and beds before the front. Built: about 2.2 m (ESTIMATE), so that the pavement's
   walking strip stays free. The pavement falls 0.5 m to the east; the game is flat there.
5. Whether the wing on Amory Street has more doors than the one seen, and the size of its landing (built 2.0 x 1.2 m, ESTIMATE).

## 996 (`way/29580235`)

- A white cottage of one storey, gable to the avenue: ridge 4.85 m, eaves 3.0 m (LIDAR), a car rental office (S7).
- "Triangular" in the older note most likely means the street gable: the lot is a slightly tapering quadrilateral.
  The side street is Crowninshield Road (S7). It is not at the corner of Babcock Street; 1010 stands between.
- The aerial of 2025 shows an extension of the same width behind it, about 7 m long (+-0.5), that of 2023 does not;
  the town approved one in June 2022 and a permit is dated 8 September 2023 (S8). OpenStreetMap lacks it:
  `west_small.longer()` lengthens the outline, so that collision and hiding know it.
- Hedge along the pavement and asphalt lot (S5, +-1.5 m). The lot is in `tools/patch_ground.mjs` (`LOTS`).
- Windows, door and trim of the gable after the photo of 2011 (S1).

NOT RESOLVED:
1. Height, roof form, doors and windows of the extension: seen from above only. Built: 3.5 m, flat dark roof with a
   white edge (ESTIMATE), plain walls without openings.
2. Whether the cottage was repainted or its windows changed with that work.
3. The west side and the original south wall: plain.
4. The leaf of the street door (hidden by a car in 2011), and whether the tall sign, posts and chain of 2011 remain: left out.
5. Items 1 and 2: the town's drawings, ZBA case 2021-000088, or one photo from the pavement.

## Neighbour, not touched

874-880 (`way/1189678818`) stands 9.7 m high in the game; lidar gives a parapet of about 7.5 m (urns higher). It should
be lower than 860-872.

# Result of the research: campus-maps

The campus map signs are not upright boards. A sign place is a pair: a square red pillar about 3.3 m tall with no map on it, and 1.5-2 m beside it a waist-high red table with a tilted map on top. The map is only on the table. Some places have just one of the two, and a third kind, a slim red direction post, has no map.

I found 11 places: 9 with a map table and 2 with only a pillar. Six come from OpenStreetMap map points, four of them confirmed in dated photos. The other five come from photos alone, with positions I calculated from the photos (errors 1.5 to 6 m). The two OpenStreetMap points without a photo (M4 and M11) are assumed to be tables. No measured drawing was found, so all sizes are by eye.

They can be drawn with no new draw call and no texture or atlas space: one more file in src/furniture plus a close-up part in tools/streets/parts. The player's collision comes from that file's `solid` entry. The map picture is flat triangles made from the game's own OpenStreetMap data.

I ran no game, bake or test, and changed nothing in the repo except the notes. Distances to walls, kerbs, paths and drives come from the campus-round-six data; wall and kerb distances are the same on campus-round-five. Notes and full build sheet: docs/cloud-briefs/notes/campus-maps/research.md

## Wrong in the game
- No campus map table or red pillar stands anywhere in the game. The FitRec notes (refs/survey/realism/arena_fitrec_as_built.md, line 66) list 'the red totem' as left out on purpose.
- docs/streets/central.md line 276 lists 'a red post on a black base at s 693 N22 (blank)'. The city record photo of 2023-10-31 shows a red street fire-alarm box at about (69, -23), not a campus sign. Do not build a pillar there.
- docs/streets/furniture.md section 1.3 calls it a 'tall campus map post, 0.5 wide, 2.6 tall'. That is the pillar: about 0.6 square and 3.3 tall, with no map. The map is on the separate table, which that row leaves out.
- docs/streets/central.md, west.md and south.md list the six OpenStreetMap map points as 'map boards', but nothing in the code places them. Only the two river-path boards are built (src/streets/parkway.js). Those belong to the parks agency, are upright and two-sided, and are blank.

## Build sheet
World metres, x east, z south. h = rotation.y; local +z is the reader's side, toward the road. LOOK = seen in a photo, MAP = OpenStreetMap point.

PLACES
M1 pair, north side, west end of the arts college block: table (435.6, 31.0) h -0.16; pillar (437.7, 31.3). MAP 14461625652 at (437.4, 31.4) + LOOK 2023 and 2026-11. Error 3 m (the 2026 photo puts the pillar nearer x 434.5).
M2 pair, east edge of the chapel plaza, in the granite planter before the college's west end: table (107.0, -24.5) h -0.17; pillar (105.3, -25.8). LOOK 2025-12, position inferred. Error 5 m.
M3 pillar alone, brick plaza east of the library: (-46, -74) h -0.16. LOOK 2021-07, position inferred. Error 4 m.
M4 table in the green west of the plaza, by the union: (-96.3, -56.0) h -0.10. MAP 12943228402; kind inferred. Error 3 m.
M5 pair by the drive east of the fine arts building: table (-469.6, -116.9) h -0.16; pillar (-470.3, -118.7). MAP 14204843913 + LOOK 2023, two photos. Error 3 m.
M6 pair in front of 881: table (-641.9, -144.9) h -0.16; pillar (-639.9, -145.3). MAP 14204914902 + LOOK 2022. Error 2 m.
M7 pair, flower bed at the sports centre's corner: table (-889.9, -185.2) h -0.18; pillar (-891.7, -186.0). LOOK 2023, one zoomed photo, position inferred. Error 6 m.
M8 pair, south side, Blandford lawn, east end of the low wall: table (613.5, 110.2) h 2.99; pillar (615.5, 110.0). LOOK 2025-07 and 2026-03; the two photos agree. Error 1.5 m.
M9 pillar alone, west walk of the street north of Kenmore Square: (836.5, 94.5) h 1.92. LOOK 2024-05 and 2025. Error 2 m.
M10 table alone, west side of the drive south of Mountfort, mulch bed: (133.3, 223.9) h 1.93. MAP 14027369881 + LOOK 2024-05. Error 1 m.
M11 table, east side of St Mary's St by Euston: (32.3, 309.3) h -1.71. MAP 14023422684; kind inferred. Error 3 m.
Clearances (from campus-round-six data): tightest are M11 (1.8 m from the kerb, 0.6 m from a path line) and the M6 pillar (2.1 m from the wall). The M5 pillar was moved off a drive after that check, so check it again.
Optional slim direction posts (no map), error 5 m: (-684, -151) and (-677, -98).

PILLAR (sizes by eye, +-10 %)
- 0.60 x 0.60, 3.30 tall. Granite foot 0.64 square x 0.20, #8A807A.
- Five rows of panels, each 0.60 high, red #B5202A. Bands and corner strips 0.03, aluminium #AEB3B6. Flat cap 0.64 x 0.06, #7C7F82.
- One side carries a picture in rows 2-5: flat patches of our own (plum #7A2F73, slate #3E4668, coral #C9483E). The other sides are red with 2-3 pale bars #E9DADA, 0.02 high. No words.

TABLE
- Box 0.75 wide x 0.45 deep, red #B5202A, with one upright joint line 0.008 #7E1820. Rough granite foot 0.79 x 0.49 x 0.08, #98908A.
- Top: slab 1.35 wide, 0.86 along the slope, 0.05 thick, about 25 degrees. Front edge y 0.74 at z +0.40, back edge y 1.10 at z -0.38. Rim and underside red.
- One face only, no posts, no lamp or glass seen. Build it unlit.
- Face, inset 0.04, ground #D9DEDB. Far half = map: streets #F4F4F0, avenue 1.6x wider #F1E3B0, buildings #B8323A, parks #C4DDB4, river #A9D3E6. Near half = index: one dark bar 0.03 high #4A5560 over three columns of thin grey bars #A3ABAE.
- 'You are here' dot #F2B600, radius 0.018, ring #2B2F33. No words needed.

SLIM POST (optional): 0.40 x 0.12 x 2.2, same red, foot 0.44 x 0.16 x 0.10.

MAP PICTURE
- Vertex-coloured triangles: no texture, no atlas.
- New tools/make_campus_map.mjs reads public/data/ground.json and building-footprints.json and writes src/furniture/campus-map-data.js in the avenue's own frame (the same turn as src/menu.js).
- Window x -1350..950: 2300 m on 1.25 m of table (1:1840), 770 m on 0.42 m.
- The 75 buildings over 1200 m2 as oriented rectangles (150 triangles), river 8, parks 12, streets 40, index 40, dot 20: under 300 in the close part.
- Mid shape: ground, river, avenue, the 12 largest buildings, two grey index blocks and the dot; under 90 triangles with the box.
- Dot = the item's x, z through the same turn, so the type is `each: true`. Layers 2 mm apart close up, 4 mm in mid.

FILES
1. src/furniture/campus_maps.js (new): id, materials, SIZE, SITES, and types
   - campusmap: each true, size 0.7, solid [0.68, 0.40, 1.10], mid, far
   - campuspillar: size 0.42, solid [0.32, 0.32, 3.3], mid, far
   - campuspost: optional
   place(P): P.room(..., { walkOk: true, apart: 0.2 }), else P.settle (it moves a thing at most 2.2 m); then P.tally and P.addBox. Type names go from 18 to at most 21; the limit is 31.
2. src/furniture/index.js: import it and put it first in FURNITURE, so known places take ground before the rules do.
3. tools/streets/parts/campus_maps.mjs (new): close part, replaces = Object.keys(types), budget about 900; panel joints, rim, full map.
4. Collision comes from `solid` through streetFurnitureWalls; nothing to add in src/street-solids.js. Table and pillar leave about 0.9 m between them, by calculation; let the robot confirm it.
5. No change to src/street-signs.js, tools/closeup/signs.py, src/room-sheet.js or the atlas. It joins the existing furniture batch: 0 new draw calls.
6. Correct docs/streets/central.md line 276 and the 'Tall campus map post' row of docs/streets/furniture.md.
7. Then: npm run streets, npm run streets:check, npm run world, npm test, and node tools/robot.mjs --near at M1, M2, M5, M6, M8, M11. Furniture placed after these may shift a little.

## Not resolved
- Real sizes: no drawing or permit found. Heights and widths are by eye from people and the horizon in photos, about +-10 %.
- Exact places of M2, M3 and M7, each worked out from a single photo (errors 5, 4 and 6 m).
- M4 and M11: OpenStreetMap only says 'map'. That they are map tables, and whether a pillar stands beside them, was not seen.
- Whether anything is lit at night: no night photo found. Build unlit.
- Which side of each pillar carries the picture, and what is on it at each place.
- Whether the map is printed turned round on the south-side table (M8). Use the same print everywhere until known.
- Slim direction posts: one right of the 871 entrance and one on the south side seen from (474, 82) exist, but their places are not settled.
- Whether more signs stand west of the sports centre, on Bay State Road or at the residences. A colour search of about 2,700 city sign photos found none there, which is weak evidence because most of those photos show only a sign plate.

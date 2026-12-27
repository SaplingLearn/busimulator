# Campus map signs: research notes (working file; the build sheet is at the end)
World metres, x east, z south (src/frame.js). LOOK = seen in a photo, MAP = OpenStreetMap tag, READ = stated.

## Log
- OSM (Overpass, 2026-12-27) information=map: (437.4, 31.4) 14461625652; (-96.3, -56.0) 12943228402; (-470.2, -117.0) 14204843913; (-641.9, -144.9) 14204914902; (32.3, 309.3) 14023422684; (133.3, 223.9) 14027369881. No operator, no direction. River path ones are the parks agency's (543.5,-131.5 dir 135;315) (-149.1,-214.9 dir 100;280).
- P28 (city sign photo 66549c0f..., 2026-03) at about (610,105): THE KIND: a tall red pillar AND beside it a low slanted map table with a red body. P33 (Commons, 881 Comm Ave, 2022-03-01) shows the same pair, plus a lone red slab at the corner.
- BU Today 2009-09-02: "new signage on campus" put up in Aug 2009 by a sign firm (dates the system).
- Crop of P28: pillar is a four-sided box (not a thin sign): granite foot, silver frame strips, red panels in 5-6 rows, one side a colourful picture, name on top panel. Beside it, on the low concrete wall/ground edge, the MAP TABLE: red box pedestal, wide thin tilted top with a full colour map (white/cream ground, light blue river, red buildings) in two halves. P33 at 881: the same pair (pillar + table on the ground); at that corner a slim red directional post, no map.
- City sign photos (data.boston.gov Signs Cartegraph attachments, 1133 near the avenue searched for red pillars by colour): PAIR pillar + table at FitRec front, photo stands (-895,-180) 2023; at CFA/CGS (-494,-116) 2023 (OSM -470,-117); at the Blandford lawn 25_43.jpg (613,105) 2025. Pillar ALONE (table hidden or none) near Kenmore (839,87) 20240502_124043.jpg. Table ALONE Beacon St "Task 51231.jpg" (135,221) 2024-07 = OSM (133.3,223.9).
- (437,31): pillar + table confirmed, city photo at (433,37) 2023 (230927 "1121") and 2026-11-18 at (452,41): table WEST of the pillar, table face to the avenue (S), on the planted strip in front of the building; red box, white map.
- CFA pair confirmed again from (-462,-111). Slim red direction slabs (no map): (-684,-151) corner of 881; south side at St Paul St near (-677,-98); south side seen from (474,82).
- Size by eye: pillar height : side = 5.0-5.6; height from horizon in 20240502_124043.jpg 3.3-3.4, from people in the 2026-11 photo about 3.0. Take 3.2 x 0.6 x 0.6. Table about 1.35 wide, front edge 0.75, back edge 1.1, box 0.75 x 0.45.
- Commons, camera (69,-9) 2025-12-01, 92 mm: PAIR at the CAS/Marsh side, "central" text on it, by granite steps, in front of a pale stone wall with teal windows: table about 1.05 tall at the back beside a 1.65 m walker, pillar about 3.3. = docs/streets/central.md "red post on a black base at s 693 N22".
- Commons 2021-07-06 Mugar from the avenue, camera (-41,-51): pillar about 24 m away on the brick plaza before Mugar's blank concrete wall; no table seen in that view.
- Commons 2022 CGS 871 front: slim red slab (kind C) right of the entrance. CFA front 2022: none but wall plates.
- Table face from close (Beacon, 2024-05): upper half map (pale grey ground, white streets, crimson buildings, pale green parks), lower half index in columns under a dark bar; red rim 0.05; box with joint lines on a rough granite foot.
- Commons Dec 2025 photo: person 834 px at 21100 px focal = the pair is some 42 m from the camera, north side, looking east or west; docs' s 693 record photo 230927_5c_5cc40429 shows a red post there too. Working place St Mary's/Marsh east corner; see below.
- Code: free road for this = one more file in src/furniture (types mid/far/solid; Pen, vertex colours, ONE batch, no texture) + a close part tools/streets/parts/<id>.mjs. FURNITURE_TYPES has 18 of at most 31 names. place(P) puts items; solid -> streetFurnitureWalls.
- CORRECTION: the "red post on a black base s 693 N22" (69,-23) is a red street fire-alarm box on a pedestal (record photo of 2023-10-31), NOT a campus sign. The central pair stands about 40 m east of the Commons camera: about (107,-21) +-4, in the granite planter before the arts college's west end (pinhole estimate from a person's height, 92 mm).
- Pinhole fixes (my own arithmetic on the city's phone photos, 26 mm eq., pillar 3.3 m): Blandford pillar (615,110) from P28 and (615,110) from 25_43.jpg: agree within 1 m; table 1.6-2 m west of it behind the low wall's east end. Kenmore pillar (836.5,94.5) from 20240502_124043.jpg, no table in two photos. Library plaza pillar (-62,-62) from Commons July 2021, table not seen; OSM map (-96,-56). (437): pillar x about 434.5 from the 2026-11 photo against OSM table 437.4.
- Faces: the low edge of every table seen is on the avenue's side (reader stands on the walk with his back to the road, looking away from it).
- 1615 more city photos of the side streets, Bay State, Beacon (x -1250..950) searched by colour: no further pillar or table found. Weak evidence of absence (most look at a plate, not at the walk).
- Library plaza pillar corrected after looking at the whole photo: camera (-41,-51) sees the library's SE corner; the pillar is 24 m off almost due north: about (-46,-74), NOT (-62,-62).

# BUILD SHEET

## Brief corrected
The signs are not upright boards with a map. A campus sign place is a PAIR: a tall square red PILLAR (no map) and, 1.5-2 m beside it, a waist-high red MAP TABLE with a tilted map on top. The map is only on the table. Some places have only one of the two. A third kind, a slim red direction post, carries no map.

## Places (x east, z south; h = rotation.y, local +z = the reader's side, toward the road)
| id | what | table x, z, h | pillar x, z | how known | error |
|---|---|---|---|---|---|
| M1 | pair, north side, W end of the arts college block | 435.6, 31.0, -0.16 | 437.7, 31.3 | MAP 14461625652 (437.4,31.4) + LOOK 2023, 2026-11 (photo puts the pillar at x 434.5) | 3 m |
| M2 | pair, E edge of the chapel plaza, in the granite planter before the college's W end | 107.0, -24.5, -0.17 | 105.3, -25.8 | LOOK 2025-12, position INFERRED | 5 m |
| M3 | pillar alone, brick plaza E of the library | - | -46, -74 (h -0.16) | LOOK 2021-07, position INFERRED | 4 m |
| M4 | table (pillar not seen) in the green W of the plaza, union | -96.3, -56.0, -0.10 | - | MAP 12943228402, kind INFERRED | 3 m |
| M5 | pair by the drive between fine arts and the block E of it | -469.6, -116.9, -0.16 | -470.3, -118.7 | MAP 14204843913 + LOOK 2023 twice | 3 m |
| M6 | pair, front of 881, on the planted edge | -641.9, -144.9, -0.16 | -639.9, -145.3 | MAP 14204914902 + LOOK 2022 | 2 m |
| M7 | pair, flower bed at the sports centre's corner | -889.9, -185.2, -0.18 | -891.7, -186.0 | LOOK 2023; position INFERRED from one zoomed photo | 6 m |
| M8 | pair, south side, Blandford lawn, E end of the low wall | 613.5, 110.2, 2.99 | 615.5, 110.0 | LOOK 2025-07, 2026-03; two sightings agree | 1.5 m |
| M9 | pillar alone, W walk of the street N of Kenmore Sq | - | 836.5, 94.5 (h 1.92) | LOOK 2024-05, 2025 | 2 m |
| M10 | table alone, W side of the drive S of Mountfort, mulch bed | 133.3, 223.9, 1.93 | - | MAP 14027369881 + LOOK 2024-05 | 1 m |
| M11 | table, E side of St Mary's St by Euston | 32.3, 309.3, -1.71 | - | MAP 14023422684; kind INFERRED | 3 m |
Nearest wall, kerb, drive computed from round six data: all clear (closest: M11 1.8 m from the kerb, 0.6 m from a path line; M6 pillar 2.1 m from the wall). Round five gives the same distances.
Optional slim direction posts (no map), +-5 m: (-684,-151), (-677,-98). One more stands right of the 871 entrance and one on the south side seen from (474,82): places NOT RESOLVED.

## Sizes (ESTIMATE by eye, +-10 %) and flat colours
Pillar: 0.60 x 0.60, 3.30 tall. Granite foot 0.64 sq x 0.20 #8A807A. Five rows of panels, each 0.60 high, red #B5202A; bands between them and the four corner strips 0.03, aluminium #AEB3B6. Flat cap 0.64 x 0.06 #7C7F82. On the avenue-facing or approach face rows 2-5 are a picture: flat patches only (plum #7A2F73, slate #3E4668, coral #C9483E), our own pattern; other faces plain red, with 2-3 pale bars #E9DADA 0.02 high as unreadable direction lines. NO words.
Table: box 0.75 wide x 0.45 deep, red #B5202A, from 0.08 to the underside of the top, one upright joint line 0.008 #7E1820; rough granite foot 0.79 x 0.49 x 0.08 #98908A. Top: slab 1.35 wide, 0.86 on the slope, 0.05 thick, front edge y 0.74 at z +0.40, back edge y 1.10 at z -0.38 (25 degrees); rim and underside red. One face only. No posts, no glass seen, no light seen.
Face, inset 0.04: ground #D9DEDB. Far (upper) half the map: streets #F4F4F0, avenue 1.6x wider #F1E3B0, buildings #B8323A, parks #C4DDB4, river #A9D3E6. Near (lower) half: one dark bar 0.03 high #4A5560, below it three columns of thin grey bars #A3ABAE (index, unreadable). Dot: #F2B600 radius 0.018 with a dark ring #2B2F33. If a word is wanted: only "YOU ARE HERE" or nothing; none is simplest.
Slim post: 0.40 x 0.12 x 2.2, same red, foot 0.44 x 0.16 x 0.10.

## The map picture (ours)
Triangles in vertex colours, no texture, no atlas. New tools/make_campus_map.mjs (offline) reads public/data/ground.json and building-footprints.json (both OpenStreetMap, credit already on the page) and writes src/furniture/campus-map-data.js: numbers in metres in the avenue's own frame (same turn as src/menu.js: Packard's to Kenmore level). Window x -1350..950: 2300 m on 1.25 m (1:1840), 770 m on 0.42 m. Buildings over 1200 m2 as their oriented rectangle: 75 (150 triangles); river 8; parks 12; about 20 street strips 40; index about 40; dot 20: near 300. The mid shape keeps ground, river, avenue, the 12 largest buildings, two grey index blocks and the dot: under 90 with the box. The dot = it.x, it.z through the same turn, so the type is `each: true`.
Layers 2 mm apart in the close part, 4 mm in mid (z-fighting at 65 m). Same print on all tables (north up = away from the reader on the north side).

## Files
1. src/furniture/campus_maps.js: id, materials, SIZE, SITES (the table above), types campusmap (table, each: true, size 0.7, solid [0.68, 0.40, 1.10], mid, far: one red box + pale slab), campuspillar (size 0.42, solid [0.32, 0.32, 3.3], mid, far: red box), campuspost (optional). place(P): for each site try P.room(x, z, h, w, d, { walkOk: true, apart: 0.2 }), else P.settle within 2.2 m, P.tally('campusmap', p), P.addBox. It needs no raise in the 31-name limit (18 -> 21).
2. src/furniture/index.js: import it and put it FIRST in FURNITURE (known places take ground before rules).
3. tools/streets/parts/campus_maps.mjs: close part, `replaces = Object.keys(types)`, order 60, budget about 900; loop S.furniture; panel joints, rim, full map, flower-bed specks.
4. Collision comes by itself from `solid` (streetFurnitureWalls); nothing to add in src/street-solids.js. Table and pillar are 0.9 m apart edge to edge: the player passes.
5. No change in src/street-signs.js, signs.py, atlas, room sheet. Same single furniture batch: 0 new draw calls; about 11 x 100 triangles in mid.
6. After: npm run streets, npm run streets:check, npm run world, node tools/robot.mjs --near for M1, M2, M5, M6, M8, M11; npm test (furniture placed later may move a little).
7. Correct docs/streets/central.md line 276: "red post on a black base s 693" is a fire-alarm box. docs/streets/furniture.md 1.3 row "Tall campus map post 0.5 x 2.6": is the pillar, 0.6 x 3.3, and has no map.

## NOT RESOLVED
Real heights in metres (no drawing found); exact places of M2, M3, M7; whether M4 and M11 have a pillar or what kind they are; whether anything is lit at night (no night photo; build unlit); which pillar faces carry the picture at each place; whether the map is turned on south-side tables; any signs W of the sports centre, on Bay State Rd and in the residences (none found, not proof).

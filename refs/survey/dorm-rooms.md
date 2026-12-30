# Student rooms: how many, of which kind, on which floor (read 29 December 2026)

For `docs/plan-dorm-rooms.md`. Counts, kinds and order only: no image is kept here, no room or flat number, nobody's name.
Floor by floor: `dorm-rooms.csv` (one line for each drawing).

## Sources

- READ: the university's housing pages, bu.edu/housing/residence/ and the page of each residence below it, with a floor plan for each floor or typical floor.
  188 pages, 799 drawings. They are marked "© Boston University", "not drawn to scale" and "subject to change". Looked at only.
- READ: the drawing of Warren's first tower as rebuilt in 2026, on the same pages. The only one with furniture.
- READ: BU, "accommodates 960 residents" for 33 Harry Agganis Way, bu.edu/housing/residence/student-village/33-harry-agganis-way
- READ: BU admissions, about 1,800 students in Warren Towers, bu.edu/admissions/bu-basics/where-we-live
- READ, second hand: Wikipedia, "Boston University Housing System", more than 730 in Myles Standish Hall and its annex together.
- The game's own buildings: `facades.json` through `tools/interiors/_facade.py`.

## What the marks mean

Squares: green one person, blue two, magenta three, red four. Triangles: green bath, blue kitchen, magenta living room or lounge, red laundry, orange powder room, purple shower room.
- In halls and dormitory houses there is one square for each **room** (`marks` = `room`). The two Student Villages count so too: each bedroom has its own.
- In apartment houses there is one square for each **flat** (`marks` = `flat`), for all who live in it. How many bedrooms it has must be read from the walls.
- Undergraduate and graduate pages show different flats of the same floor, the rest grey or empty. They are added, not counted twice (seen on 856 and 860 Beacon).
- 580 Commonwealth has no squares: 10 studios on the 1st floor, 21 on each of floors 2 to 11, counted by eye (`unmarked_studio`).

## How it was counted, and how sure it is

A program looked for the marks by colour and shape. Then:
- By eye, all right: eight house drawings drawn by lot, and Claflin's typical floor.
- 33 Harry Agganis Way: 960 beds counted, 960 published.
- 610 Beacon: 730 counted; "more than 730" published, there with the annex.
- 10 Buick: 810 counted; its 185 flats for four and 31 for two make 802, and there are a few studios.
- Warren: 602 in the third tower and 616 in the first (ESTIMATE: 14 floors like the drawing). Three such towers make about 1,800, as published.
- NOT SURE: crowded drawings, above all Kilachand, gave up to 4 marks more or less in two readings. Count again before using one.
- 14 Buswell: counted again by eye, 16 flats on each of floors 2 to 6 and no laundry mark on the 3rd (the program had 14 to 17 and one).
- 10 Buick Street: doors counted by eye on every drawing: 5 flats on the 1st floor, 16 on the 2nd, 17 on 3 to 9, 12 on 10, 12 and 14, 14 on 11, 13 and 15, 6 on the 16th, 7 on the 17th.
- The drawing of The Towers is about 1.5 times as wide as the game's building allows, beside its depth: squeezed when laid over it.
- The plain word "typical" on a drawing was put on the floors its caption names.

## Sizes (ESTIMATE)

Each drawing was stretched to the outline of the game's building. 442 of 615 agree in proportion within 15 %; only near ones were used. Area in m2, middle value and the range of the middle 80 %.

| | one | two | three | four |
|---|---|---|---|---|
| large halls | 9.7 (8.5 to 20) | 17.4 (12 to 24) | 27.8 (11 to 38) | |
| Student Villages, bedrooms | 6.4 (6.2 to 6.6) | 18.8 (16 to 20) | | |
| dormitory houses | 11.1 (8 to 24) | 17.2 (13 to 21) | 26.2 (18 to 33) | 32.1 (11 to 39) |

The Villages' singles come out too small: `stuvi-inside.md` has bedrooms of about 100 sq ft, 9 m2. The outline there is not a plain rectangle, so take 9.
Singles run from closet size to the old parlour: area does not tell for how many a room is.

## How a room is used (READ from the drawing of 2026)

- Double: the two halves are mirror images. A wardrobe on each side of the door, then the beds along the side walls, then a desk at the window end facing the side wall; something low between the desks under the window.
- Corner triple: two beds in line on the outer wall, the third across; two desks with a wardrobe between them on the corridor wall, the third desk apart.
- Lounge: small kitchen, corner sofa, counter with four stools.
- The housing pages give each student a bed, a desk, a chair and a chest or wardrobe; flats have a stove, a refrigerator, a dining table and seats besides.

## Which drawing for which floors

| Hall | Drawings |
|---|---|
| Warren, third tower | 5; 6 to 18 |
| Warren, first tower | one typical, 2026 |
| Claflin | 2; 3, 6, 9, 12; 4, 5, 7, 8, 10, 11, 13 |
| Sleeper | 2; 3, 5, 7, 10, 12; 4, 6, 8, 9, 11; 13 |
| Rich | 2; 3 to 13 |
| The Towers | 2; 3 to 9 |
| 575 Commonwealth | 2; 3 to 6; 7 (the game has five floors of rooms: NOT RESOLVED) |
| 610 Beacon (Myles Standish) | 1 to 9, each its own |
| Kilachand | 2 to 8, each its own |
| 1019 Commonwealth | 2 to 4; 5 and 6 (does not agree with the game's windows: NOT RESOLVED) |
| 10 Buick | 1; 2; 3 to 9; 10, 12, 14; 11, 13, 15; 16; 17 |
| 33 Harry Agganis | 3 to 19; 20; 21, 23, 25; 22, 24 |
| 580 Commonwealth | 1; 2 to 10; 11 |
| 14 Buswell | 1 to 6, each its own |

## No drawing: 27 residences of the game's list

11 Bay State Road, 59 Bay State Road, 61 Bay State Road, 65 Bay State Road, 68 Bay State Road, 69 Bay State Road, 70 Bay State Road, 71 Bay State Road, 72 Bay State Road (by its place), 73 Bay State Road, 75 Bay State Road, 77 Bay State Road, 96 Bay State Road, 113 Bay State Road, 124 Bay State Road, 131 Bay State Road, 155 Bay State Road, 174 Bay State Road, 189 Bay State Road, 191 Bay State Road, 193 Bay State Road, 858 Beacon Street, 19 Euston Street, 80 Ivy Street, 82 Ivy Street, 2 Raleigh Street, 53 Worthington Road.

With a drawing but not among the game's residences (their lines in the csv have no building): 24 pages, among them five Fenway houses, Danielsen Hall and the medical campus.

## Every residence with a drawing

Type: letters as in the plan. "One" to "four" count rooms, or flats in type F; "one" includes the studios without a mark. Floors that share a drawing are multiplied.
Claflin is entered under its own outline; `residences.json` has it under Sleeper's.

| Residence | Building | Type | Drawings | One | Two | Three | Four | Beds | Baths | Kitchens |
|---|---|---|---|---|---|---|---|---|---|---|
| 10 buick street | way/29927783 | D | 7 | 810 | 0 | 0 | 0 | 810 | 416 | 224 |
| 100 mountfort street, 96 mountfort street, 98 mountfort street | way/29786702 | F | 9 | 13 | 18 | 0 | 0 | 49 | 16 | 16 |
| 1019 commonwealth avenue | way/300840086 | C | 2 | 5 | 135 | 0 | 0 | 275 | 50 | 0 |
| 11 buswell street | relation/9685949 | E | 5 | 5 | 7 | 1 | 0 | 22 | 4 | 1 |
| 110 bay state road | way/1237917174 way/29650727 | F | 5 | 2 | 5 | 0 | 0 | 12 | 7 | 7 |
| 115 bay state road | relation/9685866 | F | 5 | 2 | 7 | 0 | 0 | 16 | 9 | 9 |
| 126 bay state road | relation/9685886 | E | 4 | 5 | 3 | 2 | 1 | 21 | 7 | 1 |
| 13 buswell street | relation/9685950 | E | 5 | 3 | 6 | 3 | 0 | 24 | 9 | 1 |
| 133 bay state road | relation/9685873 | F | 4 | 3 | 5 | 0 | 0 | 13 | 7 | 7 |
| 135 bay state road | relation/9685874 | E | 5 | 1 | 0 | 0 | 8 | 33 | 9 | 0 |
| 139 bay state road | relation/9685876 | F | 2 | 1 | 2 | 0 | 0 | 5 | 3 | 3 |
| 14 buswell street | way/1189270380 | D | 6 | 88 | 0 | 0 | 0 | 88 | 0 | 0 |
| 15 buswell street | relation/9685951 | F | 5 | 1 | 9 | 0 | 0 | 19 | 10 | 10 |
| 153 bay state road | relation/9685966 | E | 5 | 4 | 5 | 3 | 0 | 23 | 7 | 2 |
| 159 bay state road | relation/9685969 | E | 5 | 4 | 5 | 3 | 0 | 23 | 9 | 1 |
| 161 bay state road | relation/9685970 | E | 5 | 4 | 5 | 3 | 0 | 23 | 9 | 1 |
| 162 164 bay state road | relation/9686001 relation/9686002 | E | 5 | 12 | 9 | 3 | 0 | 39 | 9 | 2 |
| 163 bay state road | relation/9685971 | E | 5 | 4 | 4 | 3 | 0 | 21 | 9 | 2 |
| 167 169 bay state road | relation/9685973 relation/9685974 | E | 5 | 11 | 8 | 8 | 0 | 51 | 9 | 2 |
| 17 buswell street | relation/9685952 | F | 5 | 1 | 9 | 0 | 0 | 19 | 10 | 10 |
| 171 bay state road | relation/9685975 | F | 3 | 1 | 5 | 0 | 0 | 11 | 6 | 6 |
| 172 bay state road | relation/9686005 | E | 4 | 3 | 4 | 1 | 0 | 14 | 4 | 1 |
| 173 bay state road | relation/9685976 | F | 4 | 1 | 7 | 0 | 0 | 15 | 8 | 8 |
| 175 bay state road | relation/9685977 | E | 5 | 4 | 4 | 1 | 2 | 23 | 5 | 1 |
| 176 bay state road | relation/9686007 | E | 4 | 3 | 7 | 0 | 0 | 17 | 5 | 0 |
| 177 bay state road | relation/9685978 | E | 5 | 4 | 4 | 2 | 2 | 26 | 6 | 1 |
| 178 bay state road | relation/9686008 | E | 4 | 3 | 5 | 1 | 0 | 16 | 4 | 1 |
| 179 bay state road | relation/9685979 | E | 5 | 7 | 5 | 3 | 0 | 26 | 6 | 1 |
| 180 bay state road | relation/9686009 | E | 4 | 1 | 3 | 3 | 0 | 16 | 5 | 1 |
| 181 bay state road | relation/9685980 | E | 5 | 5 | 1 | 6 | 0 | 25 | 7 | 1 |
| 182 bay state road | relation/9686010 | E | 4 | 3 | 3 | 2 | 0 | 15 | 3 | 1 |
| 183 bay state road | relation/9685981 | E | 4 | 12 | 0 | 0 | 0 | 12 | 8 | 4 |
| 184 186 bay state road | relation/9686011 relation/9686012 | E | 4 | 6 | 8 | 2 | 0 | 28 | 6 | 1 |
| 188 190 bay state road | relation/9686013 relation/9686014 | E | 4 | 5 | 7 | 4 | 0 | 31 | 7 | 2 |
| 192 bay state road | relation/9686015 | E | 4 | 3 | 4 | 1 | 0 | 14 | 4 | 1 |
| 194 bay state road | relation/9686016 | E | 4 | 4 | 5 | 0 | 0 | 14 | 3 | 0 |
| 195 197 bay state road | relation/9685987 relation/9685988 | E | 5 | 11 | 19 | 0 | 0 | 49 | 13 | 1 |
| 196 bay state road | relation/9686017 | E | 3 | 3 | 6 | 0 | 0 | 15 | 3 | 1 |
| 198 bay state road | relation/9686018 | F | 4 | 2 | 6 | 0 | 0 | 14 | 8 | 8 |
| 199 bay state road | relation/9685989 | E | 5 | 5 | 6 | 2 | 0 | 23 | 6 | 1 |
| 1a buswell street | relation/9685943 relation/9685944 | F | 5 | 19 | 2 | 0 | 0 | 23 | 17 | 17 |
| 2 buswell street | way/1189270382 | F | 4 | 0 | 8 | 0 | 0 | 16 | 8 | 8 |
| 201 bay state road | relation/9685990 | E | 4 | 3 | 2 | 4 | 1 | 23 | 6 | 1 |
| 202 bay state road | relation/9686020 | E | 4 | 6 | 7 | 0 | 0 | 20 | 4 | 1 |
| 203 bay state road | relation/9685991 | E | 5 | 3 | 6 | 3 | 0 | 24 | 9 | 2 |
| 204 bay state road | relation/9686021 | E | 5 | 4 | 6 | 1 | 0 | 19 | 5 | 1 |
| 206 bay state road | relation/9686022 | E | 5 | 4 | 4 | 3 | 0 | 21 | 5 | 1 |
| 207 bay state road | relation/9685993 | E | 4 | 9 | 4 | 2 | 0 | 23 | 5 | 1 |
| 208 bay state road | relation/9686023 | E | 5 | 3 | 6 | 3 | 0 | 24 | 5 | 0 |
| 209 bay state road | relation/9685994 | E | 5 | 7 | 6 | 2 | 0 | 25 | 6 | 1 |
| 210 212 bay state road | relation/9686024 relation/9686025 | E | 5 | 15 | 15 | 0 | 0 | 45 | 11 | 1 |
| 214 bay state road | relation/9686026 | F | 5 | 1 | 7 | 0 | 0 | 15 | 8 | 8 |
| 22 buswell street, 24 buswell street | relation/65258 | F | 8 | 11 | 37 | 0 | 0 | 85 | 48 | 48 |
| 25 aberdeen street | way/29588011 | F | 4 | 8 | 0 | 0 | 0 | 8 | 8 | 8 |
| 29 buswell street | relation/9685955 | E | 3 | 4 | 5 | 0 | 0 | 14 | 3 | 1 |
| 3 buswell street | relation/9685945 | F | 5 | 4 | 4 | 1 | 0 | 15 | 9 | 9 |
| 31 buswell street | relation/9685956 | E | 4 | 1 | 4 | 2 | 0 | 15 | 4 | 1 |
| 33 buswell street | relation/9685957 | E | 4 | 3 | 6 | 1 | 0 | 18 | 4 | 1 |
| 33 harry agganis way | way/155291470 | D | 4 | 688 | 136 | 0 | 0 | 960 | 265 | 129 |
| 34 buswell street | way/1189420778 way/1189420781 | F | 6 | 2 | 27 | 0 | 0 | 56 | 29 | 29 |
| 35 buswell street | relation/9685958 | F | 4 | 2 | 6 | 0 | 0 | 14 | 8 | 8 |
| 37 buswell street | relation/9685959 | E | 4 | 7 | 5 | 0 | 0 | 17 | 6 | 1 |
| 38 buswell street | way/1189420779 | F | 5 | 8 | 9 | 0 | 0 | 26 | 9 | 9 |
| 39 buswell street | relation/9685960 | F | 4 | 3 | 5 | 0 | 0 | 13 | 8 | 8 |
| 40 buswell street | way/1189420780 | E | 5 | 1 | 4 | 4 | 4 | 37 | 9 | 1 |
| 41 buswell street | relation/9685961 | F | 4 | 4 | 5 | 0 | 0 | 14 | 8 | 8 |
| 43 buswell street | relation/9685962 | E | 3 | 4 | 5 | 1 | 0 | 17 | 3 | 0 |
| 44 buswell street | way/29680872 | E | 5 | 37 | 9 | 0 | 0 | 55 | 10 | 1 |
| 45 buswell street | relation/9685963 | E | 4 | 4 | 8 | 0 | 0 | 20 | 5 | 0 |
| 46 mountfort street | way/1189270383 | F | 5 | 21 | 26 | 2 | 0 | 79 | 25 | 25 |
| 47 buswell street | relation/9685964 | E | 4 | 4 | 8 | 0 | 0 | 20 | 6 | 0 |
| 48 buswell street | way/1189420782 | E | 5 | 23 | 14 | 3 | 0 | 60 | 9 | 0 |
| 481 483 commonwealth avenue | relation/9712512 relation/9712513 | E | 6 | 14 | 9 | 7 | 3 | 65 | 16 | 1 |
| 5 buswell street | relation/9685946 | F | 4 | 1 | 7 | 0 | 0 | 15 | 7 | 7 |
| 500 park drive, 504 park drive | way/29904193 | F | 6 | 26 | 0 | 0 | 0 | 26 | 8 | 8 |
| 509 park drive | relation/9685953 | F | 6 | 13 | 30 | 0 | 0 | 73 | 34 | 34 |
| 514 park drive, 516 park drive, 518 park drive, 520 park drive, 522 park drive | way/29680834 | E | 14 | 28 | 45 | 0 | 0 | 118 | 26 | 1 |
| 515 park drive | way/29829063 | F | 4 | 5 | 9 | 0 | 0 | 23 | 12 | 11 |
| 52 buswell street | way/1189420783 | F | 4 | 11 | 8 | 0 | 0 | 27 | 12 | 12 |
| 55 buswell street | relation/9685965 | F | 4 | 15 | 7 | 0 | 0 | 29 | 8 | 8 |
| 56 bay state road | relation/9679558 | F | 5 | 10 | 0 | 0 | 0 | 10 | 10 | 10 |
| 575 commonwealth avenue | way/316156067 | B | 3 | 27 | 21 | 129 | 0 | 456 | 179 | 0 |
| 58 bay state road | relation/9679559 | F | 5 | 6 | 0 | 0 | 0 | 6 | 6 | 6 |
| 580 commonwealth avenue | way/29952155 | D | 3 | 220 | 0 | 0 | 0 | 220 | 0 | 0 |
| 6 buswell street | way/1189270381 | F | 4 | 24 | 23 | 0 | 0 | 70 | 24 | 24 |
| 60 bay state road | relation/9679560 | F | 5 | 10 | 0 | 0 | 0 | 10 | 10 | 10 |
| 610 beacon street | way/29557600 | C | 9 | 336 | 197 | 0 | 0 | 730 | 205 | 0 |
| 62 bay state road | relation/9679561 | F | 5 | 10 | 0 | 0 | 0 | 10 | 10 | 10 |
| 625 commonwealth avenue | relation/9686031 | E | 5 | 4 | 5 | 3 | 0 | 23 | 9 | 2 |
| 7 buswell street | relation/9685947 | E | 5 | 3 | 5 | 2 | 0 | 19 | 5 | 1 |
| 7 euston street | relation/9685930 | F | 3 | 12 | 0 | 0 | 0 | 12 | 12 | 12 |
| 708 commonwealth avenue | way/1189253165 | F | 2 | 3 | 1 | 0 | 0 | 5 | 2 | 2 |
| 710 commonwealth avenue | way/1189253164 | F | 2 | 2 | 0 | 0 | 0 | 2 | 2 | 2 |
| 714 commonwealth avenue | way/1189253162 | F | 2 | 2 | 1 | 0 | 0 | 4 | 2 | 2 |
| 722 commonwealth avenue, 726 commonwealth avenue | way/1189253160 | F | 11 | 14 | 76 | 0 | 0 | 166 | 71 | 71 |
| 728 commonwealth avenue | way/1189253159 | F | 5 | 7 | 37 | 0 | 0 | 81 | 30 | 30 |
| 74 bay state road | relation/9679567 | F | 5 | 10 | 0 | 0 | 0 | 10 | 10 | 10 |
| 76 bay state road | relation/9679568 | F | 5 | 10 | 0 | 0 | 0 | 10 | 10 | 10 |
| 78 bay state road | relation/9679569 | F | 5 | 10 | 0 | 0 | 0 | 10 | 10 | 10 |
| 79 bay state road | relation/9679554 | E | 6 | 12 | 7 | 0 | 0 | 26 | 12 | 3 |
| 80 bay state road | relation/9679570 | F | 5 | 10 | 0 | 0 | 0 | 10 | 10 | 10 |
| 81 83 bay state road | relation/9679555 relation/9679556 | E | 10 | 16 | 16 | 0 | 0 | 48 | 15 | 2 |
| 82 bay state road | relation/9679571 | F | 5 | 10 | 0 | 0 | 0 | 10 | 10 | 10 |
| 822 beacon street | relation/9685897 relation/9685898 | F | 2 | 4 | 0 | 0 | 0 | 4 | 4 | 4 |
| 824 beacon street | relation/9685896 | F | 4 | 3 | 4 | 0 | 0 | 11 | 7 | 7 |
| 826 beacon street | relation/9685895 | F | 4 | 2 | 5 | 0 | 0 | 12 | 7 | 7 |
| 828 beacon street | relation/9685894 | F | 5 | 2 | 7 | 0 | 0 | 16 | 9 | 9 |
| 830 beacon street | relation/9685893 | F | 5 | 0 | 8 | 0 | 0 | 16 | 8 | 8 |
| 832 beacon street | relation/9685892 | F | 6 | 7 | 1 | 0 | 0 | 9 | 8 | 8 |
| 834 beacon street | relation/9685891 | F | 4 | 3 | 5 | 0 | 0 | 13 | 8 | 8 |
| 836 beacon street | relation/9685891 relation/9685890 | F | 4 | 5 | 3 | 0 | 0 | 11 | 8 | 8 |
| 84 bay state road | relation/9679572 | F | 5 | 10 | 0 | 0 | 0 | 10 | 10 | 10 |
| 844 beacon street | relation/9685899 | F | 6 | 6 | 32 | 0 | 0 | 70 | 27 | 27 |
| 845 beacon street | way/1258740896 | F | 4 | 7 | 0 | 0 | 0 | 7 | 7 | 7 |
| 848 beacon street | relation/9685900 | F | 5 | 3 | 6 | 1 | 0 | 18 | 10 | 9 |
| 850 beacon street | relation/9685901 | E | 5 | 16 | 0 | 0 | 0 | 16 | 6 | 4 |
| 852 beacon street | relation/9685902 | F | 6 | 6 | 4 | 0 | 0 | 14 | 10 | 10 |
| 853 beacon street | way/1258740892 | F | 5 | 10 | 0 | 0 | 0 | 10 | 10 | 10 |
| 856 beacon street | relation/9685904 | F | 7 | 6 | 4 | 0 | 0 | 14 | 10 | 10 |
| 86 bay state road | relation/9679573 | F | 5 | 10 | 0 | 0 | 0 | 10 | 10 | 10 |
| 860 beacon street | relation/9685906 | F | 13 | 19 | 12 | 3 | 0 | 52 | 32 | 33 |
| 862 beacon street | relation/9685907 | F | 6 | 5 | 3 | 0 | 0 | 11 | 8 | 8 |
| 864 beacon street | relation/9685908 | F | 5 | 3 | 7 | 0 | 0 | 17 | 10 | 10 |
| 866 beacon street | relation/9685909 | F | 4 | 2 | 6 | 0 | 0 | 14 | 5 | 4 |
| 867 beacon street | way/1258740887 | F | 2 | 2 | 0 | 0 | 0 | 2 | 2 | 2 |
| 870 beacon street | relation/9685911 | F | 5 | 1 | 9 | 0 | 0 | 19 | 10 | 10 |
| 872 beacon street | relation/9685912 | F | 5 | 4 | 5 | 0 | 0 | 14 | 9 | 9 |
| 88 bay state road | relation/9679574 | F | 5 | 9 | 0 | 0 | 0 | 9 | 9 | 9 |
| 90 92 bay state road | relation/9679575 relation/9679576 | E | 5 | 10 | 12 | 0 | 0 | 34 | 9 | 5 |
| 90 st marys street | way/1189420784 | E | 4 | 55 | 0 | 0 | 0 | 55 | 9 | 10 |
| 906 beacon street | relation/9685915 | F | 4 | 4 | 0 | 0 | 0 | 4 | 4 | 4 |
| 908 beacon street | relation/9685916 | F | 4 | 4 | 0 | 0 | 0 | 4 | 4 | 4 |
| 94 bay state road | way/316156070 | F | 5 | 2 | 6 | 0 | 0 | 14 | 8 | 8 |
| claflin hall | way/29889456 | A | 3 | 42 | 239 | 25 | 4 | 611 | 25 | 0 |
| college of general studies house | relation/9686003 relation/9686004 | E | 5 | 4 | 7 | 7 | 0 | 39 | 12 | 2 |
| common ground house | relation/9685999 relation/9686000 | E | 4 | 12 | 9 | 1 | 0 | 33 | 7 | 1 |
| core curriculum house | way/29635363 | E | 3 | 12 | 6 | 0 | 0 | 24 | 8 | 1 |
| engineering house | relation/9685943 | E | 4 | 5 | 10 | 0 | 0 | 25 | 15 | 1 |
| kilachand hall | way/29863053 | C | 7 | 8 | 130 | 31 | 0 | 361 | 108 | 0 |
| kilachand honors college house | relation/9685867 | E | 5 | 1 | 7 | 4 | 0 | 27 | 9 | 1 |
| lavender house | way/697017309 | E | 4 | 8 | 6 | 0 | 0 | 20 | 8 | 1 |
| limited parietal house | relation/9685968 | E | 4 | 4 | 5 | 4 | 0 | 26 | 7 | 1 |
| rich hall | way/29680668 | A | 2 | 46 | 266 | 22 | 0 | 644 | 25 | 0 |
| sargent college house | relation/9685992 | E | 5 | 1 | 1 | 6 | 0 | 21 | 5 | 1 |
| sleeper hall | way/813732836 | A | 4 | 45 | 244 | 30 | 0 | 623 | 24 | 0 |
| the towers | way/242272535 | A | 2 | 16 | 253 | 0 | 0 | 522 | 16 | 0 |
| trustee scholars house | relation/9686019 | E | 4 | 8 | 7 | 0 | 0 | 22 | 3 | 0 |
| warren towers, warren towers a fairfield | relation/20512578 | A | 3 | 84 | 457 | 56 | 13 | 1218 | 114 | 0 |

# Everything that is not a street: malls, alleys, service roads, car parks, docks, courtyards, campus paths and steps

Study for the street builders. Source tree read, not changed: `` at commit 9932cb1.
Nothing was built, run or rendered; what is said about the present picture comes from the code and `public/data/*.json`.

**Marks.** READ = a document says so. CITY = the city's open point and line lists (kerbs, contours, lamps, hydrants, trees, signs). MAP =
OpenStreetMap, the repo's snapshot. LOOK = seen in an openly published photo, for looking only. ESTIMATE = my judgement. NOT RESOLVED = no
source; never to be filled by a guess. `[S..]`, `[K..]`, `[B..]` are the links in section 14.

**Coordinates.** World metres as in `src/frame.js` (x east, z south), then [lng, lat]. All lettering on signs, skips, boards and vans is
**blank**. Hex colours are ESTIMATES by eye, never sampled.

**Not repeated here.** Common parts are in `surfaces.md`, `markings_covers.md`, `poles_signs.md`, `furniture.md`, `planting.md`. Marsh Plaza and
the library forecourt are in `central.md` (block E), the river side, BU Beach and the footbridges in `river.md`, Kenmore in `kenmore.md`.

**The rest of the data** is in `(working data, not kept)`: every service road, step,
wall, fence, gate, dock, lot, rack, bin, lamp, hydrant and tree of this study, with x, z, lng, lat and source.

## 0. The short version

1. **Four of these "service roads" are real streets.** Cummington Mall, Hinsdale Mall, Blandford Mall and the river end of Granby Street have granite
   kerbs, two walks, trees, lamps and hydrants. The city's kerb lines give **10.2 to 10.4 m** kerb to kerb (Granby end 12.1 m, Cummington's north
   leg 9.2 m). The model draws bare ribbons of 4, 5.6 and 5 m with no walk, no kerb, no tree and no lamp. Changing their class and width in the
   data repairs most of it at once.
2. **Alleys are the opposite: narrower than people think and never flat grey.** Wall to wall 5 to 9 m, driven strip 2.5 to 3.6 m, no walk, no kerb. Old
   patched asphalt, a drain line, bins, black iron fire escapes overhead, gas meters, wires.
3. **Yellow is the colour of these places.** Hatched no-stopping boxes on the Malls, bay lines in the car parks, round bollards at docks and booths,
   pipe rails at garage mouths, height bars, painted kerb ends. The model has none of it.
4. **Ground is not level.** Back Street stands 1.5 to 1.8 m above the parkway behind a wall; the alley under the data-science building dips 1.5 m; lot
   H falls 2.7 m; the lane beside the turnpike dips 1.2 m (CITY contours, in feet). Everything is drawn flat.
5. **Surfaces are thrown away.** The map knows brick, setts, gravel, concrete, timber and steel for these ways. `tools/fetch_ground.mjs` drops the tag, so all
   368 roads are one pale blue-grey and all 1,289 footpaths one cream.
6. **No service road crosses a walk properly.** 247 mouths are painted straight over the pavement: no apron, no lip, no dropped kerb.
7. **The 70 car parks (10.8 ha) are empty sheets.** No bay lines, no islands, no wheel stops, no lamps, 2 trees in all.
8. **71 flights of steps are flat stripes.** No riser, no rail.
9. **The west part of Cummington Mall is a building site until August 2028** (READ). Fence, barriers, skips, crane. The owner should choose: site or street.

## 1. What the city measured, against what is drawn

Kerb to kerb from the city's kerb lines (CITY [D1], median, range in brackets). Building distances from MAP.

| Place | Real width | Drawn | Walks each side | Place |
|---|---|---|---|---|
| Cummington Mall, north leg | **9.2 m** (9.1-9.4) | 4 | W 1.9-2.0 to the wall, E 3.5 | (200, 42) [-71.105066, 42.349622] |
| Cummington Mall, west part | **10.2** (10.2-10.3) | 4 | S 3.2-4.7, N 2.9-7.7 with planted strips | (296, 125) [-71.103898, 42.348876] |
| Cummington Mall, east part | **10.4** (10.1-10.6) | 4 | S 3.1-3.6, N 2.4-2.6 at the walls, wide where there are lawns | (470, 164) [-71.101781, 42.348525] |
| Hinsdale Mall | **10.2** (10.1-10.4) | 5.6 | W 2.0-2.9, E 2.5 | (379, 68) [-71.102888, 42.349388] |
| Blandford Mall | **10.4** (10.2-10.6) | 5.6 | E 2.2-3.0, W 2.9-6.0 | (558, 142) [-71.100710, 42.348723] |
| Granby Street, river end | **12.1** (12.0-12.2) | 5 | W 3.05, E 2.74, both **brick** (CITY walk survey 2011) | (335, -78) [-71.103423, 42.350701] |
| Bay State Road, private loop, west | 3.7 (3.4-5.7) | 4 | none, granite edge | (-98, -154) [-71.108693, 42.351385] |
| the same, middle | 3.6 (3.5-6.7) | 4 | none | (57, -140) [-71.106806, 42.351259] |
| the same, east | **7.0** (4.7-15.1) | 4 | none; bays and lay-bys | (161, -116) [-71.105541, 42.351043] |
| Public Alley 905 | 2.5 (2.4-3.2) | 2.7 | none | (1495, 40) [-71.089308, 42.349640] |
| Babbitt Street | no kerb; 9.0-9.4 wall to wall, paving 6.1 (MAP) | 4 | flush | (123, 72) [-71.106003, 42.349352] |

- The MAP width tag on the Malls (15.2 to 15.9 m) is building line to building line. It must not be used as the road width.
- `tools/fetch_ground.mjs:88` gives every driveway 3 m, alley 3.6 m, aisle 5.5 m. Good enough for alleys and aisles; wrong for all rows in bold.
- City walk survey also gives the Granby kerb: vertical granite, **0.15 to 0.18 m** high; University Road side 0.10 m.

## 2. Parts that belong to these places

| Part | Size | Colour | Where | Source |
|---|---|---|---|---|
| Mall and lane asphalt | mesh cracks 0.1-0.4 m, square cut patches 1.5-3 m with a dark sealed edge, long trench strips 0.5-1 m | mid grey `#77766F`, patches `#4A4B4D` | Malls, alleys, lots | LOOK [B1] [B2] |
| **Yellow hatched box** | lies along the kerb, about 2.2 m wide; one long line 0.12-0.15 m on the road side; slanted bars about 60 degrees, one every 2-2.5 m; bars stop short of the kerb | fresh `#F2C318`, worn `#D9B84A` with stones showing through | both sides of the Malls, in runs of 15-60 m | LOOK [B1] [B2]; sizes ESTIMATE |
| **Small campus plate** | **0.15 x 0.30 m** (READ [B2], slide 6: "6x12") ; black over dark red, a round struck-out mark | `#1B1B1D`, `#A6192E` | on light grey posts about 2.2 m, on trees, on walls; every 15-25 m | READ [B2]; LOOK [S65] [S93] |
| Light sign post | square or U-shaped steel, 50 mm, many lean 3-8 degrees | galvanised | Malls, lots | LOOK [S117] [S116] |
| Concrete lamp of the Malls | round tapered post about 9 m, long curved metal arm, flat head | tan-grey `#B9B0A0` | Malls | LOOK [B1] [B2]; height ESTIMATE |
| Concrete lamp of the river loop | **square, 0.25 m,** exposed stones | pale `#CFC8BA` | Bay State loop | LOOK [S51] [S52] |
| Lamp of the Back Bay alleys | four-sided lantern on a fluted black post | black | alley mouths 905, 908 | LOOK [S182] [S198] |
| **Round bollard** | 0.15-0.17 m across, about 1.1 m | yellow `#F0C419`, scraped | lot booths, dock corners, garage mouths | LOOK [S13] [S178] |
| Pipe rail at docks | 0.05-0.06 m pipe, 1.1 m, two rails | yellow | Hinsdale dock, garages | LOOK [K23] |
| Bay lines | 0.10 m; **yellow** in the lots seen, white in the large pay lots only where noted | `#E0B62E` | lot B, lane lot | LOOK [S6] [S179] |
| Booth | about 2 x 2.5 m, 2.5-3 m high, on a rounded concrete island 0.15 m high | white | lots B, R, Beacon | LOOK [S13] [S49] [S110] |
| Chain-link | 2-3 m, posts every 2.4-3 m, often on a concrete kerb or barrier | rusty galvanised, or black | lots, turnpike, Back Street wall | MAP; LOOK [S9] [S27] [S119] |
| Bar fence | 1-1.2 m and 1.8-2 m | black | courts, alleys | MAP; LOOK [S10] [S151] |
| **Skip** | small 1.8 x 1.4 x 1.3 m on four wheels, black lid (two flaps); large open 6 x 2.4 x 1.4-1.8 m | black, dark blue, blue lid | see section 8 | LOOK [S185] [B2] |
| Wheeled cart | 0.6 x 0.7 x 1.1 m | blue, black, grey | alleys, Cummington, Audubon lanes | LOOK [K21] [S56] |
| Fire escape | landings 0.9-1.2 m deep, first one 3-4 m up, drop ladder | black, rusted feet | behind all old rows; college back front on Cummington | LOOK [B1] [S82] [S195] |
| Electric box on a lawn | 1.5 x 1.5 x 1.5 m, on a concrete pad | olive green | Cummington north lawns | LOOK [B2] |
| Knee posts with chain | 0.45 m posts every 2 m, one slack chain | black | corner lawns of the Malls | LOOK [B1] [B2] |
| Post-and-ring rack | ring 0.45 m on a 0.9 m post | galvanised | Cummington south walk, 3 to 6 m apart | LOOK [B2] |
| Stump in setts | square pit about 1.2 m, frame of one or two courses of grey setts 0.1 x 0.2 m, cut stump 0.4-0.5 m, soil | setts `#8E9091` | south side of Cummington; nine dead or cut trees in 2023 | LOOK and READ [B2] |

**Aprons.** City standard, already in `surfaces.md` 1e: residential opening 3.0-4.3 m, apron 0.91 m deep; commercial 3.7-7.3 m, 1.17 m deep; lip 25 mm;
the walk carries on across at its own level. What is really there (LOOK): three types.
(a) concrete apron with an expansion joint each side: garages and docks [K23] [S189]. (b) **asphalt laid across the walk** with a broken edge and small granite
pieces: Alley 920 [S83], lane at [S185]. (c) brick or setts carried through, flush: Alley 905 (MAP), Alley 902 [S152].

## 3. The Malls

*What makes them different: former city streets, bought in 2012 (READ [B1]). They still look like streets, but nobody repaints or repairs them on the city's
timetable: yellow boxes, dark red plates, vans, skips.*

**Building site, now (READ [B3] to [B9]).** The renovation of the residence towers at 700 Commonwealth uses the street behind them.

- The fenced zone is on the **west part, north side**, along the low building no. 111, about x 205 to 365 (READ for the building [B2] [B7]; its place MAP; ends of the fence ESTIMATE).
- Fence line with jersey barriers; pulled back in August 2025 so that cars can pass; a change that touches westbound cars past Hinsdale was announced for winter 2025-26.
- Two-car outside hoist, debris skips, daily deliveries inside the fence, steel bridge beams over no. 111. Crane in the street at the west end through 2026; again 21-22 Dec 2026 and 8-10 Jan 2027.
- The lane between the towers and no. 111, (200, 80) [-71.105066, 42.349281] to (367, 106) [-71.103034, 42.349047] (169 m of concrete, MAP), has overhead protection and scaffolding (READ [B3] [B4]); part closed under crane lifts (READ [B7]).
- The Hinsdale dock is closed for concrete repair from 19 Dec 2026 to early February 2027; a skip stands in the street meanwhile (READ [B7]).
- **Hinsdale's walks and asphalt were replaced in summer 2025,** after storm-water tanks were set under the street (READ [B3] [B4]). Older photos show the old surface.
- Tower B until August 2027, tower C December 2027 to August 2028 (READ [B9]).
- Exact fence line and length of closed walk: NOT RESOLVED. Build the street first; make the site a separate, removable piece.

### 3.1 Cummington Mall, north leg, (195, 48) [-71.105127, 42.349568] to (205, 102) [-71.105005, 42.349083] (69 m)

- **Mouth on the avenue.** Granite kerb, rusty iron grate against a granite mouth stone. Strip of 3 or 4 bricks behind the kerb, then concrete with a worn white patch
  (LOOK 2025-09-13 [S69]). Marked ladder (201, 39) [-71.105054, 42.349649] (MAP), bars worn [S69].
- West side: brick forecourt with weathered pale timber benches and clipped round box shrubs [S69]. Walk only 1.9-2.0 m to the wall further in.
- Furniture at the corner: fluted black lamp base, olive relay box, blue letter box, black signals with bell base (LOOK 2023 [S67] [S68] [S70]).
- Trees (CITY): red oak 0.58 m trunk (187, 90) [-71.105224, 42.349191] and (186, 102) [-71.105237, 42.349083]; Callery pear 0.43-0.53 m (190, 72) [-71.105188, 42.349352], (192, 64) [-71.105164, 42.349424], (192, 56) [-71.105164, 42.349496], (198, 86) [-71.105091, 42.349227]; young pear (203, 60) [-71.105030, 42.349460].
- Lamps (CITY): (195, 48) [-71.105127, 42.349568], (199, 81) [-71.105078, 42.349272], (186, 100) [-71.105237, 42.349101]. Hydrant (CITY): (201.9, 98.1) [-71.105043, 42.349118].
- Small plates (186, 101) [-71.105237, 42.349092], (201, 97) [-71.105054, 42.349128], (198, 93) [-71.105091, 42.349164] (LOOK 2023 [S65] [S78] [S66]).
- **Brick court of no. 110-112** (LOOK 2023 [B2], slide 4; the slide names it, the address is MAP, so the place is near (188, 118) [-71.105212, 42.348939], ESTIMATE within 15 m): running-bond brick with darker units, one tree in an oval
  mulch bed about 4 x 2.5 m with a brick edge, a round cover 0.9 m, a 1 m square plate with a round lid in it, two benches with black iron ends and pale slats, bark beds, tan block wall about 2 m against the
  turnpike. A concrete strip runs in at (190, 106) [-71.105188, 42.349047] (MAP).

### 3.2 Cummington Mall, west part, (205, 102) [-71.105005, 42.349083] to (360, 139) [-71.103119, 42.348750] (159 m, level within 0.3 m)

**South side** (nos. 100 to 48: brick, then low concrete-framed fronts, white with blue-grey panels)
- Walk 3.2-4.7 m. **Brick in running bond at the west corner**, white salt bloom, by no. 100, about x 200-215 (LOOK 2023 [B2]; place ESTIMATE). Then concrete slabs, joints about 1.5 m, dark asphalt patches 0.3-1 m, gum, spray marks.
- Granite kerb about 0.15-0.2 m wide at the top, worn round, open joints. Iron grate at the kerb (LOOK [B2]).
- Post-and-ring racks 3-6 m apart, loose bikes leaning on them (LOOK [B2]). Yellow box along the kerb in runs.
- **Darker asphalt strip about 1.5-2 m wide along this kerb,** older pale asphalt beside it; tall blue two-wheeled cart (LOOK 2018-07-05 [K21]).
- Large open black skip, about 6 m, and white containers at the kerb near no. 48-44 (LOOK 2023 [B2]).
- Trees (CITY): red maple 0.23-0.38 m (267, 124) [-71.104251, 42.348885], (293, 130) [-71.103935, 42.348831], (306, 132) [-71.103776, 42.348813], (316, 134) [-71.103655, 42.348795], (325, 138) [-71.103545, 42.348759], (339, 140) [-71.103375, 42.348741]. **Nine dead or cut trees on this side of the street in 2023** (READ [B2]): cut stumps in frames of grey setts (LOOK [B2]). Which nine: NOT RESOLVED.
- Lamps (CITY): (200, 109) [-71.105066, 42.349020], (283, 128) [-71.104056, 42.348849], (354, 144) [-71.103192, 42.348705].
- Red and black one-way arrow board (283, 127) [-71.104056, 42.348858] (LOOK 2023 [S80]).

**North side** (no. 111: two storeys, cream and pale green panels)
- Walk 2.9 m and more, concrete, low shrubs and big trees against the front; galvanised open steel stair at the Hinsdale corner (LOOK 2018 [K21], 2023 [B2]).
- Trees (CITY): Callery pear 0.41-0.66 m (210, 100) [-71.104945, 42.349101], (224, 102) [-71.104774, 42.349083], (252, 108) [-71.104433, 42.349029], (264, 110) [-71.104287, 42.349011], (280, 115) [-71.104093, 42.348966], (295, 120) [-71.103910, 42.348921]. Empty pit (238, 106) [-71.104604, 42.349047]. Whether they stand inside the site fence today: NOT RESOLVED.
- Lamps (CITY): (242, 107) [-71.104555, 42.349038], (320, 125) [-71.103606, 42.348876]. Hydrant (CITY): (291.9, 119) [-71.103948, 42.348930].

**Junction with Hinsdale, (365, 138) [-71.103058, 42.348759].** No marked crossing (READ [B2], slide 7). Two round covers side by side, a long trench strip along the south kerb, spray marks, white salt in winter
(LOOK [B2]). Hydrant (378.4, 137.3) [-71.102895, 42.348765] (CITY). Courier drop box and folding board at the north-west corner by the steel stair, full racks beside them (LOOK 2023 [B2] [S106]).

### 3.3 Cummington Mall, east part, (370, 141) [-71.102998, 42.348732] to (549, 181) [-71.100819, 42.348372] (189 m)

**South side** (nos. 44 to 2)
- Walk 3.1-3.6 m, concrete with patches; **brick in running bond before the glass-fronted science building no. 24**, x 442 to 505 (LOOK 2024-04 [B1], 2023 [B2]; the ends ESTIMATE).
- Yellow boxes, fresh in 2023 west of no. 24, worn elsewhere. Cars, vans and pick-ups stand on them all the same [B1].
- Rust-brown round cover with a grid lid 2-3 m from the kerb near (430, 157) [-71.102267, 42.348588] (LOOK [B1]; place ESTIMATE).
- Trees (CITY) are **small**: honeylocust 0.10-0.18 m (454, 164) [-71.101975, 42.348525], (472, 169) [-71.101756, 42.348480], (483, 171) [-71.101622, 42.348462], (498, 174) [-71.101440, 42.348435], (511, 178) [-71.101282, 42.348399]; green ash 0.20-0.30 m (519, 179) [-71.101184, 42.348390], (526, 181) [-71.101099, 42.348372], (534, 184) [-71.101002, 42.348345], (540, 185) [-71.100929, 42.348336].
- Lamp (CITY): (424, 160) [-71.102340, 42.348561]: this is the concrete post with the long curved arm in [B1]. Delivery plate (425, 159) [-71.102328, 42.348570] (LOOK 2023 [S107]).
- Trailer, blue cart and small plates at (538, 185) [-71.100953, 42.348336] (LOOK 2023 [S108]).

**Crossing at no. 24, (470, 163) [-71.101781, 42.348534]: a worn white ladder,** two edge lines about 0.3 m, **slanted bars**, a round cover inside it (LOOK 2024-04 [B1]). MAP says only that people cross here. The model draws nothing.

**North side** (college at no. 640, then physics)
- Corner lawns with **knee posts and a slack black chain,** yellow pipe hoop round a utility, air units, forsythia (yellow in April), one large many-stemmed tree (LOOK 2024-04 [B1]).
- Lawn strip, evergreen ground cover about 0.4 m high, rough granite blocks as seats beside a gravel path of about 2 m, laurel shrubs, olive electric box, black iron stair and fire escapes (LOOK 2023 [B2]).
- Walk about 2.4-2.6 m, concrete, yellow box in front of it (LOOK [B2]).
- Science courtyard: concrete (379, 106) [-71.102888, 42.349047] to (437, 79) [-71.102182, 42.349290] and (387, 69) [-71.102791, 42.349379] to (412, 117) [-71.102486, 42.348948]; **loose concrete plates** (385, 103) [-71.102815, 42.349074] to (460, 83) [-71.101902, 42.349254]; concrete link (471, 157) [-71.101769, 42.348588] to (454, 113) [-71.101975, 42.348984]; fountain (435, 93) [-71.102207, 42.349164] (MAP).
- Lamps (CITY): (390, 141) [-71.102754, 42.348732], (462, 157) [-71.101878, 42.348588], (489, 163) [-71.101549, 42.348534], (540, 175) [-71.100929, 42.348426]. Hydrants (CITY): (465.2, 157.7) [-71.101839, 42.348582], (540.6, 174.7) [-71.100922, 42.348429].

### 3.4 Hinsdale Mall, (367, 138) [-71.103034, 42.348759] to (380, 62) [-71.102876, 42.349442] (82 m, falls 0.3 m to the avenue)

- **Surface: new asphalt and new concrete walks, summer 2025** (READ [B4]). So: dark even asphalt `#3A3B3E`, pale clean slabs, straight joints, no cracks. In 2018 it was old asphalt with a worn double yellow
  line in the half near the avenue (LOOK [K23]). Whether the yellow line was painted again: NOT RESOLVED.
- Ladder at the avenue (379, 68) [-71.102888, 42.349388] (MAP). No other marking known today.
- **West side:** garage and dock mouth about 6 m wide in the tan brick wall of the towers, dark roller housing above, **yellow pipe rails** with an X brace, low concrete walls, concrete carried across the walk (LOOK 2018-07-05 [K23]); two garage
  ways in and out (READ [B5]). Small plates (364, 129) [-71.103071, 42.348840], (365, 123) [-71.103058, 42.348894] (LOOK 2023 [S92] [S93]).
- **East side:** pale metal-screened college front, thin white leaning post [K23]. Lamp (CITY): (383, 81) [-71.102839, 42.349272].
- Trees (CITY): Callery pear 0.51-0.53 m (366, 114) [-71.103046, 42.348975], (375, 130) [-71.102937, 42.348831]; empty pit (367, 108) [-71.103034, 42.349029]. In 2018 both sides had big trees that lean over the road and meet above it [K23]. Whether they outlived 2025: NOT RESOLVED.

### 3.5 Blandford Mall, (566, 92) [-71.100612, 42.349173] to (549, 205) [-71.100819, 42.348156] (119 m)

- Mouth: ladder (566, 98) [-71.100612, 42.349119]; second ladder at mid-length (556, 158) [-71.100734, 42.348579]; unmarked (548, 208) [-71.100832, 42.348129] (MAP). Leaning red and navy board on white posts (558, 106) [-71.100710, 42.349047] (LOOK 2023 [S117]).
- West side: walk 2.9-6.0 m. Zelkova **0.64 m** (555, 118) [-71.100746, 42.348939], honeylocust 0.13 m (555, 126) [-71.100746, 42.348867] and (558, 108) [-71.100710, 42.349029] (CITY). Hydrant (559.2, 106) [-71.100695, 42.349047], lamp (559, 105) [-71.100698, 42.349056] (CITY). Concrete steps, 15 risers, rail, (544, 98) [-71.100880, 42.349119] to (543, 105) [-71.100892, 42.349056] (MAP).
- **Brick drive to a dock,** (548, 140) [-71.100832, 42.348741] to (558, 142) [-71.100710, 42.348723], 11 m; grey roller door 4 m wide and 6 m high (MAP).
- East side: Castillo plaza of paving stones round (593, 122) [-71.100284, 42.348903], metal art (592, 128) [-71.100296, 42.348849], 20 black hoop places (568, 131) [-71.100588, 42.348822], tall lamp (571, 118) [-71.100552, 42.348939] (MAP), more lamps (570, 132) [-71.100564, 42.348813] and (572, 119) [-71.100539, 42.348930] (CITY).
- South end: yellow hatching on the **east** side, along the brick science building no. 590; no. 2 on the west is painted pink; old cracked asphalt, heap of bark mulch, two small skips (one blue lid), wheel loaders; the teal steel road bridge closes the view (LOOK 2023 [B2]). In late 2023 a dig with an earth
  heap at (546, 189) [-71.100856, 42.348300] [S116]. Lamp (553, 215) [-71.100771, 42.348066] (CITY).
- **Steps up to the bridge road,** (566, 219) [-71.100612, 42.348030] to (558, 217) [-71.100710, 42.348048]: 16 risers, 2 m wide, concrete (MAP), **3 m up** (CITY contours). Broken noses, patched treads in three greys, brick-red kerb on one side; black bar fence about 2 m on
  the house side, chain-link 2.5 m with a pipe rail on the turnpike side (LOOK 2023 [B2]; MAP height). Best single piece of "real" on the Malls.

### 3.6 Babbitt Street, (194, 84) [-71.105139, 42.349245] to (66, 63) [-71.106697, 42.349433] (130 m)

- **Paving stones wall to wall in feel:** 6.1 m paved, 9.0-9.4 m between walls, no kerb (MAP). For walkers and deliveries only (READ, the plate in [B2]). Paver size, colour and bond: NOT RESOLVED.
- Red-brick walls both sides. Green street blade and blank pale-blue plate on the wall at the east mouth (LOOK 2023 [B2]); small plates (166, 83) [-71.105480, 42.349254], (172, 84) [-71.105407, 42.349245], (178, 85) [-71.105334, 42.349236] (LOOK 2023 [S58] [S59] [S60]).
- 14 hoop places (75, 58) [-71.106587, 42.349478] (MAP). Lamp (171, 75) [-71.105419, 42.349326] (CITY). Trees: none in any list.
- Next to it: concrete campus walk (200, 80) [-71.105066, 42.349281] to (367, 106) [-71.103034, 42.349047], 169 m, the lane between the towers and no. 111 (MAP; closed in part, see the site above).

## 4. The river end of Granby Street and the private loop of Bay State Road

**Granby end, (334, -73) [-71.103436, 42.350657] to (338, -98) [-71.103387, 42.350881]**
- **All brick** walks, W 3.05 m, E 2.74 m; granite kerb 0.15-0.18 m (CITY 2011; LOOK 2026-11 [S87] [S89]). The survey says brick; in the photo at (330, -86) [-71.103484, 42.350773] the west walk reads as concrete with a brick strip and pits [S87]: keep a brick strip and concrete there.
- Trees (CITY): red maple 0.13 m (330, -87) [-71.103484, 42.350782] and (332, -104) [-71.103460, 42.350935]; zelkova 0.20-0.23 m (343, -86) [-71.103326, 42.350773], (344, -94) [-71.103314, 42.350845]. Lamp (331, -91) [-71.103472, 42.350818] with a flared eight-sided foot on a cabinet [S88].
- Ladder (335, -78) [-71.103423, 42.350701] (MAP). Stone garden wall on the west; dark granite planter wall on the east.
- **Mouth of Back Street (347, -104) [-71.103277, 42.350935]:** cracked, patched asphalt, round cover, low concrete wall about 1 m with rusty chain-link and red ivy, brick house corner, granite kerb on a curve (LOOK 2026-11-12 [S119]).

**The loop, (-150, -167) [-71.109325, 42.351502] to (39, -143) [-71.107025, 42.351286], then (174, -114) [-71.105383, 42.351025] and (254, -104) [-71.104409, 42.350935]**
- One asphalt lane, 3.6-3.7 m, granite kerb, brick edge, bark mulch and pines both sides (LOOK 2023 [S51] [S53]). Falls and rises about 0.6 m.
- **Lamps** every 15-17 m on the north side (MAP): (-72, -163) [-71.108376, 42.351466], (-56, -162) [-71.108181, 42.351457], (-41, -159) [-71.107999, 42.351430], (-27, -157) [-71.107829, 42.351412], (-10, -155) [-71.107622, 42.351394], (17, -150) [-71.107293, 42.351349], (33, -148) [-71.107098, 42.351331], (49, -145) [-71.106904, 42.351304]; east part (CITY): (93, -125) [-71.106368, 42.351124], (120, -116) [-71.106040, 42.351043], (149, -120) [-71.105687, 42.351079], (178, -111) [-71.105334, 42.350998], (208, -117) [-71.104969, 42.351052], (236, -105) [-71.104628, 42.350944].
- Low-clearance board, red and orange, at the west gate (-147, -172) [-71.109289, 42.351547] [S46]; height bar 3.66 m (-146, -171) [-71.109277, 42.351538] (MAP). Yield plates (-77, -167) [-71.108437, 42.351502] and (-75, -173) [-71.108413, 42.351556] on green posts, dark green picket fence behind [S47] [S48]. Do-not-enter plates (65, -134) [-71.106709, 42.351205], (66, -142) [-71.106697, 42.351277] [S51] [S52].
- **Service court of the union, (-63, -162) [-71.108267, 42.351457] to (-63, -128) [-71.108267, 42.351151]:** the drive falls 0.9 m to the dock and rises again (CITY contours); dock (-64, -130) [-71.108279, 42.351169]; drain cover (-58, -155) [-71.108206, 42.351394] (MAP).
- Hydrants (CITY): (-28.4, -152.4) [-71.107846, 42.351371], (25.8, -144.5) [-71.107186, 42.351300], (86.5, -113.7) [-71.106447, 42.351023], (149.4, -108.2) [-71.105682, 42.350973], (228.9, -103.2) [-71.104715, 42.350928].
- Four fixed bollards where walkers cross: (67, -105) [-71.106685, 42.350944], (67, -107) [-71.106685, 42.350962], (68, -115) [-71.106673, 42.351034], (69, -117) [-71.106660, 42.351052] (MAP).
- Round brick and mulch terrace with **dark granite block seats** round the trees and a long bench, (280, -98) [-71.104093, 42.350881], 842 m2 of paving stones (MAP; LOOK [S62]). Clear acorn lantern on a round concrete post (256, -99) [-71.104385, 42.350890] [S61].
- Raised crossing of paving stones (254, -104) [-71.104409, 42.350935] (MAP).

## 5. Back Street

*What makes it different: a country-lane-wide strip between garden walls and a parkway wall. One side is all backs, the other is a wall with ivy.*

- 4.9 m asphalt, one lane, (339, -108) [-71.103375, 42.350971] to (1190, -56) [-71.093019, 42.350504]; then 6.1 m from (1318, -103) [-71.091462, 42.350926] to (1457, -148) [-71.089770, 42.351331] (MAP). About level.
- **It stands on a wall.** Ground steps down to the parkway by 1.8 m at x 446, 1.5 m at x 640, 780 and 900 (CITY contours). The kerb line on that side is 2.8-3.1 m from the middle for x 340-450, and 8.7-9.5 m further east, where a verge of grass with big trees lies between (CITY).
- **Wall build-up** seen from the parkway: rough dark stone about 1 m, smooth concrete about 1 m above, chain-link on top, ivy and creeper in patches (LOOK 2018-10-16 [K41] [K46] [K51] [K58]). From the lane you see 0.3-1 m of concrete and the fence (LOOK [S120] [S170] [S171]).
- Lamps (CITY), on the house side unless noted: (348, -104) [-71.103265, 42.350935], (395, -101) [-71.102693, 42.350908], (443, -96) [-71.102109, 42.350863], (491, -91) [-71.101525, 42.350818], (648, -77) [-71.099615, 42.350692], (707, -72) [-71.098897, 42.350648], (751, -68) [-71.098361, 42.350612], (861, -54) [-71.097023, 42.350486], (911, -50) [-71.096414, 42.350450], (958, -46) [-71.095842, 42.350414], (1011, -41) [-71.095197, 42.350369]: about every 45-50 m. The model has none.
- House side: brick garden walls about 2.4 m with a stone cap, iron gates, garage doors, parking pads of asphalt, brick or concrete; black hydrant with yellow bonnet in an asphalt patch, cracked concrete walk stub (LOOK 2024-08 to 2025-08 [S172]). Details of each house are in the Bay State study.
- Silber footbridge ramp lands (586, -89) [-71.100369, 42.350800]: cream three-rail railing, teal edge beam, exposed-aggregate walk, cars parked beside it (LOOK 2018-12-05 [K43]). Unmarked place to cross (586, -88) [-71.100369, 42.350791] (MAP).
- East end: ivy-wrapped pole, painted-over boxes (1338, -112) [-71.091218, 42.351007] [S191]; height bar 3.66 m (1337, -115) [-71.091230, 42.351034] (MAP); **yellow and black striped plate** and loose concrete kerbs (1456, -141) [-71.089782, 42.351268] (LOOK 2025-11-21 [S192]); yellow asphalt bumps (1482, -161) [-71.089466, 42.351448], (1546, -184) [-71.088687, 42.351655]; yellow hydrant (1447, -143) [-71.089892, 42.351286] (MAP). Unmarked crossing (1450, -147) [-71.089855, 42.351322].
- A worn **dirt track** 2 m wide runs on the river side of the wall, (349, -151) [-71.103253, 42.351358] to (768, -113) [-71.098154, 42.351016] (MAP, "bad").

## 6. The alleys

| Alley | Course | Wall to wall | Surface and what to see | Source |
|---|---|---|---|---|
| **911, west** | (327, -30) [-71.103521, 42.350270] to (579, 11) [-71.100454, 42.349901] | 6.8 m at the west end, open to 18-20 m behind the new tower | asphalt; first 43 m lie **under the tower's overhang**; ground drops 1.5 m within 68 m, stays low to x 485, climbs back by x 580. Paved court with 14 steps (425, -11) [-71.102328, 42.350099]; steel walkway (506, -1) [-71.101343, 42.350009] to (511, -39) [-71.101282, 42.350351]; racks (422, -19) [-71.102365, 42.350171] (8), (429, -3) [-71.102280, 42.350027] (14) | MAP; CITY; LOOK [S100] |
| **911, east** | (580, 13) [-71.100442, 42.349883] to (836, 41) [-71.097327, 42.349631] | 5.2 m at the mouth, then 14-15 m of parking pads on the south side | square pale concrete patch about 2 x 1 m in the asphalt at Silber Way [K44]; brick garden wall with iron rail (574, -3) [-71.100515, 42.350027] (2026-11-10 [S101]); yellow bump (591, 13) [-71.100308, 42.349883]; new trees (571, 14) [-71.100552, 42.349874] (0.05 m), (585, 17) [-71.100381, 42.349847] (0.23 m) | LOOK; MAP; CITY |
| **902** | (917, 106) [-71.096341, 42.349047] round to (1006, 90) [-71.095258, 42.349191] | 7.3-10 m | a U behind the hotel row: red brick strip with pale edge, asphalt track, granite kerb, black mulch pit (2024-05 [S152]); black bar fence (910, 106) [-71.096426, 42.349047]; walls 4 to 5 m from the middle both sides | LOOK; MAP |
| **905** | (1464, 4) [-71.089685, 42.349964] to (1534, 37) [-71.088833, 42.349667] | mouth 4.3-4.6 m; kerbs 2.4-3.2 m | brick carried across the mouth (1466, 17) [-71.089661, 42.349847]; lantern posts (1468, 16) [-71.089636, 42.349856], (1469, 21) [-71.089624, 42.349811], (1470, 34) [-71.089612, 42.349694], (1492, 43) [-71.089344, 42.349613], (1518, 37) [-71.089028, 42.349667]; red-brick bow fronts | LOOK 2026-11-04 [S198] [S199]; CITY |
| **908** | (1355, 24) [-71.091011, 42.349784] to (1489, -46) [-71.089381, 42.350414] | mouth 5.3 m | lantern on fluted post and brick walk at the mouth [S182]; timber and steel poles, cartons, parked cars, small yellow plate (1450, -35) [-71.089855, 42.350315] [S183]; lamps (1359, -4) [-71.090963, 42.350036], (1402, -18) [-71.090439, 42.350162], (1450, -34) [-71.089855, 42.350306] | LOOK; CITY |
| **901** | (1470, 392) [-71.089612, 42.346475] to (1447, 586) [-71.089892, 42.344730] | mouth 4.7 m | narrow dark patched lane between limestone and pale painted brick, stacked fire escapes, concrete apron, black bollards and one orange-white post (2026-11 and 12 [S193] [S195]). **12 lamps** in 200 m (CITY) | LOOK; CITY |
| **920** | (318, 264) [-71.103630, 42.347626] to (43, 368) [-71.106977, 42.346690], 4.3 blocks | 6-9 m one side open | asphalt apron over the walk, crumbled edge, granite bits, cover in the apron, slabs each side (2025-05 [S83]); mulch pit 1.2 x 1.5 m, fire escapes (306, 266) [-71.103776, 42.347608] (2026-05-08 [S82]); brick piers, iron fence, picnic table at the lanes near (27, 280) [-71.107171, 42.347482] [S42] [S43] [S54]; hydrant (41.8, 270.9) [-71.106991, 42.347564] (CITY) | LOOK; CITY |
| **924** | (333, 266) [-71.103448, 42.347608] to (387, 246) [-71.102791, 42.347788] | open to the turnpike side | lamps (333, 266) [-71.103448, 42.347608], (380, 247) [-71.102876, 42.347779] | CITY |
| **937, 938** | (986, 473) [-71.095502, 42.345746] to (977, 526) [-71.095611, 42.345269] and beyond | behind the ballpark hotels | lamps (989, 475) [-71.095465, 42.345728], (995, 480) [-71.095392, 42.345683]; brick back walls, plates | CITY; LOOK [S175] [S159] |
| **939** | (858, 216) [-71.097059, 42.348057] to (1144, 282) [-71.093579, 42.347464] | 4.5-5.6 m; 8 m of it is roofed | turnpike edge: chain-link on a concrete barrier, orange drums, lamp on a big cabinet foot (2026-11-18 [S146] [S148] [S149]) | LOOK; MAP |
| **lane 762** | (1030, 188) [-71.094966, 42.348309] to (1157, 216) [-71.093421, 42.348057] | 4.8 m at the west mouth, then open | **dips 1.2 m** in the middle, climbs back by x 1140 and rises 1.2 m more up the arm to z 216 (CITY); bow front on a stone base, yellow round bollard at the corner (2026-10-06 [S178]); lot with yellow lines and a timber stub post [S179]; painted wall with chain-link (2026-11-17 [S180]) | LOOK; CITY |
| **lane at Newbury Street, west** | (1360, 220) [-71.090950, 42.348021] to (1360, 206) [-71.090950, 42.348147] | 5 m mouth | patched mouth with covers, granite edge round low box hedges, **eight-sided concrete pole painted dark at the foot**, blue skip on wheels with black lid (2026-10-08 [S185] [S187]) | LOOK |
| **lanes of Audubon Circle** | (216, 206) [-71.104872, 42.348147], (171, 440) [-71.105419, 42.346043], (110, 462) [-71.106161, 42.345845] | 4-6 m | timber poles, dark stop post, blue carts and old furniture at the kerb (105, 536) [-71.106222, 42.345179] [S56]; narrow lane, cracked walk (195, 490) [-71.105127, 42.345593] (2026-06-02 [S64]) | LOOK |

**How an alley is built up, from the wall to the middle (ESTIMATE from the photos above):** 0.2-0.4 m of dirt, weeds and leaves at the wall foot; downpipe with splash stain every 6-8 m;
gas meters in groups at knee height; cellar door or window grille; 0.6-1.2 m strip where bins stand, stained; driven strip 2.5-3 m, smoother, with a shallow dip in the middle toward
square iron grates; cut patches every 5-15 m. Overhead: fire escapes from 3 m, wires at 5-7 m, a door lamp every second house. Drain places in the alleys: NOT RESOLVED.

## 7. Car parks

*70 lots, 108,211 m2 in the model, all one flat `#C6C5C8`. The full list with size and capacity is table A2.*

**What a lot of this campus looks like (LOOK, several lots):** old grey asphalt with cut patches and sealed cracks, darker oil spots in every bay, a concrete or granite edge 0.12-0.15 m high, a strip of river stones, mulch or
weeds 0.5-1.5 m behind it, chain-link or a black bar fence, one or two booths, a few tall lamps, small plates on leaning posts, leaves and grit in the corners. Bays 2.4-2.6 x 5-5.5 m, aisles 5.5-6.5 m (ESTIMATE; no lot plan was found).

| Lot | Place, size | What to build | Source |
|---|---|---|---|
| **B, Babcock** | round (-1290, -405) [-71.123198, 42.353642]; aisles (-1323, -376) [-71.123599, 42.353381] to (-1276, -434) [-71.123027, 42.353903] | white booth about 2 x 2.5 m with a flat roof on a rounded concrete island (-1237, -349) [-71.122553, 42.353139]; groups of 2-3 yellow bollards; dark ticket post; navy board with red top 1.1 x 1.2 m on two steel posts; black fluted lamp; **yellow bay lines**; tan concrete kerb; river-stone strip about 1.5 m; chain-link with dark mesh, 331 m round the west part; hedge **3 m** (-1361, -372) [-71.124062, 42.353345] to (-1388, -465) [-71.124390, 42.354182]; lamps (-1328, -410) [-71.123660, 42.353687], (-1323, -437) [-71.123599, 42.353930], (-1286, -431) [-71.123149, 42.353876], (-1295, -376) [-71.123259, 42.353381], (-1291, -403) [-71.123210, 42.353624], (-1332, -381) [-71.123709, 42.353426] | LOOK 2023 [S13] [S6]; 2026-11 [S9] [S10]; MAP; CITY |
| **H, University Road** | (-246, -107) [-71.110494, 42.350962], 2,432 m2 | **falls 2.7 m** from west to east (about 1 in 19); tree-lined entry drive (-209, -83) [-71.110043, 42.350746] to (-170, -74) [-71.109569, 42.350665]; bins (-209, -86) [-71.110043, 42.350773]; barrier arm (-209, -83) [-71.110043, 42.350746]; hydrants (-248, -80) [-71.110518, 42.350719], (-157, -61) [-71.109410, 42.350549]; black fluted post (-267, -89) [-71.110749, 42.350800]; lamp (-209, -77) [-71.110043, 42.350692] | CITY; LOOK 2023 [S40] [S39]; MAP |
| **R, behind the avenue, south side** | (-94, 10) [-71.108644, 42.349910], 2,388 m2, 106 cars | **white timber booth** with small-paned windows, a hipped dark metal roof and square pale posts (-117, -13) [-71.108924, 42.350117]; navy and red board, dark ticket box; barrier arms (-111, -5) [-71.108851, 42.350045], (-105, -4) [-71.108778, 42.350036]; white-clad garage behind; three lamps (-123, -9) [-71.108997, 42.350081], (-98, -5) [-71.108693, 42.350045], (-73, -1) [-71.108388, 42.350009]; hydrant (-115.7, -9.8) [-71.108908, 42.350088]; about level, a drop of 0.6 m at x -67 | LOOK 2023 [S49]; MAP; CITY |
| **F, south of the avenue, by the theatre at no. 820** | (-455, -2) [-71.113037, 42.350018], 3,459 m2 | level; plate and lamp at the drive (-481, -66) [-71.113353, 42.350594]; interior: NOT RESOLVED | MAP; CITY |
| **lots under the viaduct** | (-763, -308) [-71.116785, 42.352770] 3,467 m2; (-814, -352) [-71.117405, 42.353166] 1,527 m2 | shade of the deck, dark steel above, round concrete piers; black chain-link about 2 m round them; 13 lamps in two rows (table A5); barrier arm (-765, -335) [-71.116809, 42.353013]; hydrant (-759.3, -340.8) [-71.116740, 42.353065]; boards on fences (-748, -353) [-71.116602, 42.353175], (-772, -370) [-71.116894, 42.353327], (-710, -326) [-71.116140, 42.352932] | LOOK 2023 [S26] [S25] [S27]; CITY; MAP |
| **behind the social work school** | (218, -78) [-71.104847, 42.350701], 4,323 m2 | barrier arms (259, -89) [-71.104348, 42.350800], (261, -79) [-71.104324, 42.350710], (267, -84) [-71.104251, 42.350755]; raised paving crossing (254, -104) [-71.104409, 42.350935]; ramps of **timber** down from the avenue side (155, -56) [-71.105614, 42.350504] to (127, -61) [-71.105955, 42.350549] to (109, -59) [-71.106174, 42.350531] | MAP |
| **large pay lot, Beacon Street** | (462, 350) [-71.101878, 42.346852], 5,598 m2, 249 cars | booth, black fluted lamp, chain-link; snow banks about 0.5 m along the edge in winter; tar and stone walk outside; round covers, yellow pad and paver strip (523, 330) [-71.101136, 42.347032] | LOOK 2026-02-13 [S110], 2026-05 [S109], 2026-04 [S113]; MAP |
| **large pay lot, Brookline Avenue** | (588, 336) [-71.100345, 42.346978], 6,753 m2, 194 cars | steel railing 113 m on the east edge (659, 394) [-71.099481, 42.346457] to (639, 316) [-71.099724, 42.347158] | MAP |
| **strip of small lots by the turnpike** | (832, 220) [-71.097376, 42.348021], (854, 191) [-71.097108, 42.348282], (913, 201) [-71.096390, 42.348192], (1076, 196) [-71.094406, 42.348237], (1093, 199) [-71.094200, 42.348210] | yellow lines, timber stub posts, chain-link on concrete barrier; lamp on a large cabinet foot | LOOK [S146] [S179]; MAP |
| **private lots off Newbury Street** | (1469, 189) [-71.089624, 42.348300], 1,982 m2, 90 cars, and (1390, 198) [-71.090585, 42.348219] (six decks) | see garages | MAP |
| **Magazine Beach** | (-400, -474) [-71.112368, 42.354263], 1,256 m2 | lines **zebra** (-376, -529) [-71.112075, 42.354757]; timber rail fences 1 m; black steel bollards 7 m row (-421, -445) [-71.112623, 42.354002] | MAP |
| **big lots on the Cambridge side** | (-134, -513) [-71.109131, 42.354613] 11,827 m2; (403, -616) [-71.102596, 42.355540] 9,509 m2; (280, -523) [-71.104093, 42.354703] 3,322 m2 | brick wall 1.5 m, 133 m long, (437, -488) [-71.102182, 42.354389] to (524, -528) [-71.101124, 42.354748]; hedges; straight-post lamps every 13-16 m on (306, -508) [-71.103776, 42.354568] to (394, -519) [-71.102706, 42.354667] | MAP |

- **Do not use the capacity tag for counting bays.** Lot F has 262 cars on 3,459 m2 (13 m2 a car) and lot H 144 on 2,432 m2 (17 m2): too little room for one level. Lot R and the Beacon lot, at 22.5 m2, fit. Fill the area
  by rule: one bay per 25 m2 (ESTIMATE).
- Model aisles run over the lots as a slightly darker ribbon, so each lot looks like a pale sheet with grey stripes.

## 8. Docks, garages, skips, small sheds

**Garage mouths and docks**

| Place | What | Source |
|---|---|---|
| (1418, 209) [-71.090245, 42.348120] | raw ribbed concrete deck over a pale-blue painted ground floor; **two openings with a yellow height bar and yellow posts**; blank awning; **kerb return painted yellow**; mouth 10.4 m wide, 1.83 m clear; worn concrete walk | LOOK 2026-10-08 [S189]; MAP |
| (742, 68) [-71.098471, 42.349388], (751, 69) [-71.098361, 42.349379], (677, 68) [-71.099262, 42.349388], (680, 68) [-71.099225, 42.349388], (687, 59) [-71.099140, 42.349469], (696, 60) [-71.099031, 42.349460] | hotel porch and ring drive of paving stones, x 676 to 751, z 59 to 96; pink granite piers, planted beds with low black hoops, curved granite bench, brick walk with granite bands | LOOK 2026-11-19 [S133] [S136]; MAP |
| (741, 171) [-71.098483, 42.348462] to (738, 117) [-71.098519, 42.348948] | **drive-through**: concrete, falls 1.2 m to the north over 33 m; chain across (735, 155) [-71.098556, 42.348606] | MAP; CITY |
| (837, 287) [-71.097315, 42.347419], (818, 308) [-71.097546, 42.347230] | Lansdowne deck garage, ways in from two sides; 1.5 m gate (803, 304) [-71.097728, 42.347266] | MAP |
| (886, 304) [-71.096718, 42.347266] | 2.54 m clear | MAP |
| (994, 210) [-71.095404, 42.348111] | concrete drive, one bollard (994, 212) [-71.095404, 42.348093] | MAP |
| (462, 526) [-71.101878, 42.345269], (468, 530) [-71.101805, 42.345233] | large deck garage at Park Drive; round flared white columns, lower 1.2 m yellow, yellow rails and kerbs, black and white arm, pale-blue ramp rails, strip lights; **spiral ramp (453, 456) [-71.101988, 42.345899]** | LOOK 2018 to 2022 [K32] [K34] [K31] |
| (-1239, -396) [-71.122577, 42.353561] | Babcock garage drive: yellow bollards and yellow pads at the walk, timber pole | LOOK 2026-06-11 [S12] |
| (-1239, -342) [-71.122577, 42.353076] to (-1251, -368) [-71.122723, 42.353309] | the same garage from the north | MAP |
| (183, -498) [-71.105273, 42.354478] | row of three mouths, 1.93 m clear | MAP |
| (-64, -130) [-71.108279, 42.351169] | union dock, sunk 0.9 m, see section 4 | CITY |
| (548, 140) [-71.100832, 42.348741] | grey roller door 4 x 6 m, brick drive | MAP |
| (-40, -356) [-71.107987, 42.353202] to (-4, -354) [-71.107549, 42.353184] | six dock doors in a row, red, 3 m wide, 4 m high, 6-9 m apart | MAP |
| (-809, -306) [-71.117345, 42.352752], (50, -495) [-71.106892, 42.354452] | docks, nothing more known | MAP |

**Skips.** MAP gives four: (-1238, -145) [-71.122565, 42.351304], (28, -476) [-71.107159, 42.354281], (49, -491) [-71.106904, 42.354416], (314, -480) [-71.103679, 42.354317]. LOOK gives: blue on wheels (1360, 215) [-71.090950, 42.348066] [S185]; two small ones at the foot of Blandford Mall about (553, 205) [-71.100771, 42.348156], large open one at the kerb on Cummington, no. 44-48 [B2]; one on
Hinsdale this winter (READ [B7]). In the alleys: one per three or four houses (ESTIMATE); real places NOT RESOLVED.

**Booths and arms.** Booths (-1237, -349) [-71.122553, 42.353139], (-117, -13) [-71.108924, 42.350117], (478, 310) [-71.101683, 42.347212] (LOOK). Barrier arms as shapes only: table A6.

## 9. Service roads by district: what differs

**West campus and Babcock, x -1500 to -560.** Wide concrete drives and long blank backs. Private lane (-1411, -136) [-71.124670, 42.351223] to (-1532, -36) [-71.126143, 42.350324]; **unpaved lane** (-1380, -162) [-71.124293, 42.351457] to (-1409, -132) [-71.124646, 42.351187], 42 m; asphalt lane 6.1 m wide (-1318, -153) [-71.123538, 42.351376]. Narrow
walk with leaves against chain-link and a timber pole (-1425, -399) [-71.124841, 42.353588] (2026-11-23 [S2]); concrete walk and hedge on a low stone wall (-1424, -474) [-71.124828, 42.354263] (2026-04 [S3]). Brick and concrete gate piers with caps (-923, -254) [-71.118732, 42.352284] [S21]. Forecourt lots with clipped hedges
(-955, -152) [-71.119121, 42.351367] [S19]. Lane beside the parkway: teal guard rail on a concrete edge, viaduct above [K6] [K8].

**South of the avenue in Brookline, x -560 to 200.** Short asphalt drives of 3 m between houses, brick piers, iron fences, picket gates, dropped kerbs of concrete. Gravel lane 4.6 m wide, 91 m, (-243, 239) [-71.110457, 42.347851] to (-153, 252) [-71.109362, 42.347734]; gravel drive (-993, 274) [-71.119584, 42.347536];
unpaved (-679, 543) [-71.115763, 42.345116] (MAP). Every drive cuts the walk; an apron is needed at each (rule in section 2).

**Audubon Circle and the Fenway side, x 200 to 1000, z 250 to 600.** Big pay lots, back drives of flats, ballpark fringe. Rows of **green concrete bollards** 1 m high (739, 318) [-71.098507, 42.347140] to (795, 318) [-71.097826, 42.347140] (56 m) and (885, 317) [-71.096731, 42.347149] to (936, 317) [-71.096110, 42.347149] (51 m), Lansdowne
Street (MAP). Concrete walls 5 m high round (533, 296) [-71.101014, 42.347338], stairs of 30 steps, 4 m wide, (532, 297) [-71.101026, 42.347329] to (546, 308) [-71.100856, 42.347230]. Old drive (415, 475) [-71.102450, 42.345728]: patched asphalt, drums, cones, timber fence (2022-11-12 [K25]). Tan brick wall with a blank white plate
(302, 387) [-71.103825, 42.346520] [S85]; arched timber door, concrete pole (294, 393) [-71.103922, 42.346466] (2024-11-04 [S84]).

**Back Bay side, x 1000 to 1560.** Clean mapped alleys (section 6); black bar rails 1 m high along the Mall and gardens; black steel bollards (1009, 117) [-71.095222, 42.348948], (1487, 172) [-71.089405, 42.348453].

**Cambridge side, z under -330.** Paving-stone and concrete drives of the institute, 1.5 m brick walls, straight-post lamps, loading courts with red doors; barrier arms (184, -493) [-71.105261, 42.354434], (189, -496) [-71.105200, 42.354460], (272, -527) [-71.104190, 42.354739]; fire-red hydrant (207, -493) [-71.104981, 42.354434] and a below-ground one (278, -457) [-71.104117, 42.354110] (MAP). Photos
are few: treat as distance.

## 10. Campus paths, courtyards and steps

**Paths by surface (MAP).** The model draws all of them `#EFE8D8`.

| Where | Surface | Length | Course |
|---|---|---|---|
| West campus, upper walk along the field | paving stones | 207 m | (-1111, -315) [-71.121020, 42.352833] to (-974, -277) [-71.119352, 42.352491] |
| the same, down to the towers | concrete | 62 + 42 m | (-966, -264) [-71.119255, 42.352374] to (-918, -298) [-71.118671, 42.352680]; (-925, -257) [-71.118756, 42.352311] |
| Walk behind the fitness centre and student village | **paving stones** | 232 m | (-808, -168) [-71.117332, 42.351511] to (-689, -222) [-71.115884, 42.351996] |
| Avenue walks, x -1120 to -920 | concrete, two parallel lines each side of a planted strip | 206 m each | (-919, -158) [-71.118683, 42.351421], (-917, -167) [-71.118659, 42.351502] |
| Side court of the college at no. 871-881, x about -603 | concrete 26 m, **gravel**, rough **cobbles** 9 m, asphalt | 90 m | (-601, -187) [-71.114813, 42.351682] to (-605, -137) [-71.114862, 42.351232], stone wall 9 m, retaining wall 29 m |
| House court south of the avenue, x -920 | concrete 1.3 m | 5 pieces | (-926, 254) [-71.118768, 42.347716] to (-918, 184) [-71.118671, 42.348345] |
| Library to river | paving stones | 85, 84, 22 m | (106, -64) [-71.106210, 42.350576] to (174, -110) [-71.105383, 42.350989]; (31, -71) [-71.107123, 42.350639] to (72, -116) [-71.106624, 42.351043]; (-20, -79) [-71.107743, 42.350710] to (-17, -101) [-71.107707, 42.350908] |
| Timber ramps by the law tower | **wood** | 29 + 22 m | (155, -56) [-71.105614, 42.350504] to (127, -61) [-71.105955, 42.350549] to (109, -59) [-71.106174, 42.350531] |
| Avenue terraces at the union and chapel | brick 1,131 m2 (under the building), paving stones 735 and 523 m2 | | (-62, -69) [-71.108254, 42.350621]; (-4, -80) [-71.107549, 42.350719]; (-78, -106) [-71.108449, 42.350953] |
| Court of the new tower | paving stones | 80 m | (395, -19) [-71.102693, 42.350171] to (421, 32) [-71.102377, 42.349712], 14 steps (425, -11) [-71.102328, 42.350099] |
| Steel walkway | **metal** | 39 m | (506, -1) [-71.101343, 42.350009] to (511, -39) [-71.101282, 42.350351] , ground steps up 0.9 m near its north end (CITY) |
| Sargent and Castillo corner | paving stones | 6 pieces | round (593, 122) [-71.100284, 42.348903] |
| Avenue walks south side, x 212 to 306 | paving stones, two lines | 93 m each | (212, 26) [-71.104920, 42.349766]; (306, 32) [-71.103776, 42.349712] |
| Lanes to Audubon Circle | paving stones | 92 m | (268, 507) [-71.104239, 42.345440] to (196, 563) [-71.105115, 42.344937] |
| Hall's Pond | fine gravel 1.2 m, **boardwalk 1.2 m**, 145 + 34 + 16 m, setts 26 m at the gate | | (-391, 493) [-71.112258, 42.345566] to (-301, 454) [-71.111163, 42.345917]; (-301, 454) [-71.111163, 42.345917] to (-369, 370) [-71.111990, 42.346672]; (-414, 344) [-71.112538, 42.346906] |
| Amory park | asphalt, edges trodden | 97, 181, 188 m | (-394, 481) [-71.112294, 42.345674]; (-467, 349) [-71.113183, 42.346861]; (-524, 351) [-71.113876, 42.346843] |

- Paver sizes and colours for the campus walks: NOT RESOLVED. Use a buff-grey concrete unit 0.1 x 0.2 m only where the map says paving stones, and say so in the part's note.
- **Edges.** Lawn paths have a trodden rim of 0.2-0.6 m, soil 20-40 mm below the slab, leaves and grit; courts end in a granite or concrete edging of 0.1-0.15 m (ESTIMATE, from the photos of 3.2 and `river.md` 8).
- **Seats and racks** near these paths are in the data file (195 benches, 27 rack places). The big ones: 56 hoop places (-74, -76) [-71.108400, 42.350683], 14 (-50, -70) [-71.108108, 42.350630], 10 (-94, -49) [-71.108644, 42.350441], 20 (666, 66) [-71.099396, 42.349406] (roofed).
- Lamps of the union court: (-118, -60) [-71.108936, 42.350540], (-113, -54) [-71.108875, 42.350486], (-89, -55) [-71.108583, 42.350495], (-88, -47) [-71.108571, 42.350423], (-68, -45) [-71.108327, 42.350405], (-39, -47) [-71.107975, 42.350423] (MAP).

**Steps.** 71 flights in the model, about half with a riser count in the map (table A3). The ones a walker meets on campus:

| Steps | Risers | Real rise | Note | Source |
|---|---|---|---|---|
| Chapel side down to the lawn, (65, -66) [-71.106709, 42.350594] to (66, -73) [-71.106697, 42.350657] and (105, -61) [-71.106222, 42.350549] to (106, -64) [-71.106210, 42.350576] | 11 each | 1.2-1.8 m | paving stones; stone; rails | MAP; CITY contours |
| Library terrace (-112, -63) [-71.108863, 42.350567] to (-106, -62) [-71.108790, 42.350558] | 20 | about 3.3 m (0.165 each, ESTIMATE) | concrete, rail | MAP |
| Union side (-159, -68) [-71.109435, 42.350612] | 4 | 0.6 m | paving stones, rail | MAP |
| Tower court (425, -11) [-71.102328, 42.350099] to (424, -4) [-71.102340, 42.350036] | 14 | about 2.3 m by count (ESTIMATE); the alley floor lies 1.5 m under its west end (CITY) | paving stones, rail | MAP; CITY |
| Blandford steps (566, 219) [-71.100612, 42.348030] | 16 | **3.0 m** (0.19 each) | worst wear on campus, see 3.5 | CITY; MAP; LOOK [B2] |
| Auditorium side (544, 98) [-71.100880, 42.349119] | 15 | not measured | concrete, rail | MAP |
| Student village walk (-689, -222) [-71.115884, 42.351996] to (-674, -219) [-71.115702, 42.351969] | not counted, 15 m long | not measured | paving stones, rail, broad and shallow | MAP |
| Arena front (-885, -187) [-71.118269, 42.351682] | 5 | 0.8 m | concrete, rail | MAP |
| West campus (-1097, -353) [-71.120849, 42.353175] | 9 | 1.8 m in 7 m of ground (CITY) | concrete, rail, ramp beside it | MAP; CITY |
| College side court (-599, -174) [-71.114789, 42.351565] | 8 | not measured | concrete, **no rail**; more flights of gravel and concrete (-604, -151) [-71.114850, 42.351358], (-603, -162) [-71.114838, 42.351457] | MAP |
| Bridge stairs to the river path (-277, -198) [-71.110871, 42.351781], (-257, -194) [-71.110627, 42.351745] | **43** each | about 7 m | steel, 2 m wide (see `river.md`) | MAP |

- The count times 0.165-0.19 m gives the rise, so real steps fit the city's heights. That is the simplest way to place them once `src/surface.js` can carry levels.
- Rail of a campus stair: grey pipe 42 mm, two lines, 0.9 m; posts every 1.2-1.5 m; ends turned down (LOOK [S53]; sizes ESTIMATE).

## 11. How it should look, and how to make it

| Distance | Alley | Mall | Car park | Steps |
|---|---|---|---|---|
| **0.5 m** | patch edge with a black seal line, grit and one weed in the crack, grate with leaves, rust below the bin wheel | paint with stones showing through, granite with tool marks, a sett frame round a stump | oil spot, faded yellow, tyre rub on the wheel stop | worn nose, two greys of patch, rail foot with rust ring |
| **2 m** | cart lids, meter pipes, brick wall foot stained dark for 0.3 m | leaning plate, chain, cover with a sunk collar, bikes on rings | bay line ends, kerb with a black scrape | shadow line under each nose |
| **10 m** | fire escape shadows on the ground, wires, the dip in the middle | the yellow boxes as a rhythm along both kerbs, trees over the walk | rows of cars, booth, board | the flight reads as light and dark bands |
| **50 m** | a dark slot with a bright end | a real street with a skip and a van, bridge or towers closing it | fence line and tall lamps | a break in the wall |

**Order I would use**

1. **Data, half a day.** In `tools/fetch_ground.mjs` keep `surface`, `step_count`, `handrail`, `width` on ways, and `barrier` lines with type, height and colour. Take the four Malls and the Bay State east part out of the class `service`
   and give them the CITY widths. This alone brings walks, kerbs (`tools/streets/site.mjs:13` leaves service roads out), lamps, hydrants, crossings and furniture, because every rule asks for the class. Check traffic afterwards: these must stay slow, narrow and mostly parked.
2. **Colours by surface** in `src/ground.js` or its shader: asphalt old, asphalt new (Hinsdale), concrete, brick, paving stone, gravel, soil, wood, steel.
3. **Yellow** as one part: hatched box, bay line, kerb end, height bar, bollard, pipe rail. Cheap, and the strongest sign of place.
4. **Aprons** at the 247 mouths, three types by district.
5. **Car parks** as one shared rule: bays, islands, wheel stops, lamps from the CITY list, edges, cars.
6. **Alley kit**: carts, skips, meters, grates, wall-foot dirt, fire-escape shadow, bollard at the corner.
7. **Back Street wall** with its real height step. 8. **Steps and rails** by count. 9. **The site** on Cummington as one removable piece.

Jobs in `docs/streets/JOBS.md` that use this study: 27, 44-49, 74-77, 89, 97-102, 113, and 14 for the lamps.

## 12. What the model draws, and what is wrong

| # | Where | Now | Should be |
|---|---|---|---|
| 1 | `public/data/ground.json` roads, index of ways 8651112, 8647745, 8646512, 48917524, 325811153, 832255504 | Cummington Mall `k:service`, w 4 | street class, w 10.2-10.4, north leg 9.2 |
| 2 | the same, ways 8649944 and 325811288 | Hinsdale and Blandford w 5.6 | 10.2 and 10.4 |
| 3 | the same, way 242252161 | Granby end w 5 | 12.1, brick walks |
| 4 | the same, way 1384767094 | Bay State loop east w 4 | 7.0, up to 15 at the lay-bys |
| 5 | `tools/fetch_ground.mjs:88`, `:400-402` | width by class; a tag above 1.4 x the class is cut, so 15.2 m on the Malls becomes 5.6 | CITY kerb lines for named ways |
| 6 | `src/ground.js:102` | service roads get no walk ribbon | walks on the Malls and Granby end |
| 7 | `tools/streets/site.mjs:13` (`NO_KERB`) | the new street kit has no kerb line for a service road, so no part can stand at one | kerbs on the same five |
| 8 | `src/ground.js:60`, `:516` | every service road `#B1B5BD` | asphalt, brick, concrete, gravel, soil, paving by the map: 15 ways concrete, 3 paving stones, 1 brick, 3 gravel, 2 unpaved |
| 9 | `src/ground.js:469` | paths: cream or, for steps, tan; surface ignored | section 10 |
| 10 | `src/ground.js:464` | lots: one flat polygon | section 7 |
| 11 | `src/ground.js:516-520` | service ribbon drawn over the walk at 247 mouths | apron, lip, walk carried on |
| 12 | `src/markings.js:223` skips crossings marked `minor` in `public/data/roadnet.json` | five mapped ladders are not painted: (201, 39) [-71.105054, 42.349649], (335, -78) [-71.103423, 42.350701], (379, 68) [-71.102888, 42.349388], (556, 158) [-71.100734, 42.348579], (566, 98) [-71.100612, 42.349119]; also (1062, 490) [-71.094577, 42.345593] and the ladder of [B1] (470, 163) [-71.101781, 42.348534]. Ladders (-664, -190) [-71.115580, 42.351709], (436, 458) [-71.102194, 42.345881] and the zebra (-376, -529) [-71.112075, 42.354757] are not in the bake at all | paint them; length by the real width. The bake gives 2.5 m at (201, 39) [-71.105054, 42.349649] (real 9.2) and 5.5 at (335, -78) [-71.103423, 42.350701] (real 12.1) |
| 13 | `src/street-furniture-place.js:184` (`isStreet`) | nothing stands on a service road: no plate, hydrant, bin, bollard. City has 20 hydrants there | table A4 |
| 14 | `src/citylights.js:76`, `src/citylights-place.js:178` | no lamp on any service road or lot | 159 CITY lamps stand on or beside them (table A5) |
| 15 | `public/data/ground.json` trees | **0** trees within 9 m of the Malls, Granby end and Babbitt Street; 2 inside all lots | 39 trees and 2 empty pits in the city list for these ways (table A4) |
| 16 | ribbons inside buildings | Alley 911, its first 43 m from (327, -30) [-71.103521, 42.350270] to about x 370; Lansdowne garage (810, 287) [-71.097643, 42.347419] to (837, 287) [-71.097315, 42.347419] 28 m and (810, 313) [-71.097643, 42.347185] to (810, 287) [-71.097643, 42.347419] 16 m; hotel porch (728, 70) [-71.098641, 42.349370] to (709, 68) [-71.098872, 42.349388] 19 m; (105, 576) [-71.106222, 42.344820] to (108, 584) [-71.106186, 42.344748] 9 m; Alley 939 (982, 189) [-71.095550, 42.348300] 8 m | covered passages with a floor and a ceiling, or cut the ribbon |
| 17 | heights | all at one level | Back Street wall 1.5-1.8 m; Alley 911 -1.5 m; lot H 2.7 m; lane 762 -1.2 m; union dock -0.9 m; drive-through 1.2 m; Blandford steps 3 m |
| 18 | steps | 71 flat stripes, counts dropped by the bake | risers and rails |
| 19 | nowhere | fences, walls, hedges, bollard rows of the map (170 lines in the study's area) | the ones of sections 5, 7, 9 first |
| 20 | `src/markings.js:288` | union plaza lines 1.0 m apart called running bond | brick courses are 0.1 m; belongs to `central.md` |
| 21 | MAP data | crossing at (470, 163) [-71.101781, 42.348534] has no pattern; Malls `width` 15.2-15.9 is not the roadway; lots F and H have impossible capacities; bus-station and hotel drives named only by class | do not copy blindly |

## 13. NOT RESOLVED

1. Fence line, closed walks and parked site trailers on Cummington today, and what the street will look like after 2028.
2. Which nine trees on Cummington were cut, and what stands on Hinsdale since the 2025 repaving; whether yellow lines were repainted there.
3. Paver type, colour and bond of Babbitt Street, of the west-campus walks and of the courts at the new tower.
4. Bay layout, bay counts and paint colour of each lot; only lot B and the lane lot (1102, 191) [-71.094090, 42.348282] were seen to be yellow.
5. Drains and covers in the alleys: no list; seen in single photos only.
6. Number and place of skips and carts per alley.
7. Interior of lot F, of the lots under the viaduct and of the west-campus courts: no usable open photo.
8. Year of the city's contours; year of the kerb lines. Both fit the other sources where I could check them.
9. Rail types and tread materials of most steps; counts for 40 flights.
10. Lamp type at most CITY points: the list gives a place, no height or kind.
11. Whether the Granby west walk is brick across (city survey, 2011) or concrete with a brick strip (photo of 2026-11).
12. Cambridge service roads: map only.

## 14. Sources

**Read (and looked at where photos are named)**
- [B1] University news, 18 April 2024: street bought in 2012, use, photos https://www.bu.edu/articles/2024/reimagining-cummington-mall ; two photos looked at: https://www.bu.edu/files/2024/04/crop-24-1178-CUMMINGTON_01-1.jpg (looks east from about x 430) and https://www.bu.edu/files/2024/04/crop-24-1178-CUMMINGTON_02-1.jpg (looks west at no. 24)
- [B2] Student slides on Cummington Mall, uploaded June 2023, photos of a cold day and of a day in leaf, so spring 2023 (ESTIMATE): https://www.bu.edu/igs/files/2023/06/Transforming_Cummington_Mall_Slides.pdf
- [B3] Works notice 24 July 2025: https://www.bu.edu/cpo/2025/07/24/warren-towers-renovation-construction-update-7-25-2025/
- [B4] Works notice 14 August 2025 (Hinsdale walks and asphalt replaced): https://www.bu.edu/cpo/2025/08/14/warren-towers-renovation-construction-update-8-15-2025/
- [B5] Works notice 26 November 2025: https://www.bu.edu/cpo/2025/11/26/warren-towers-renovation-construction-update-11-26-2025/
- [B6] Works notice 5 June 2026: https://www.bu.edu/cpo/2026/06/05/warren-towers-construction-update-6-5-26/
- [B7] Works notice 16 December 2026: https://www.bu.edu/cpo/2026/12/16/warren-towers-renovation-construction-update-intersession/
- [B8] Campus works, 7 October 2026 (no path or lot work named): https://www.bu.edu/articles/2026/campus-construction-projects-you-should-know-about/ ; photo https://www.bu.edu/files/2026/10/crop-26-1441-WARREN-143.jpg shows the avenue side: covered walk with white panels, dark netting, one tower wrapped in white
- [B9] Schedule by tower: https://www.bu.edu/articles/2025/what-to-know-about-warren-towers-renovation/
- The notices were read through a page reader that gives a summary; dates with obvious slips in the 16 December notice were read as winter 2026-27.

**City lists (CITY)**
- [D1] Kerb lines (layer 6), walk survey of 2011 (layer 0), walk and crossing centre lines (layer 5): https://gisportal.boston.gov/arcgis/rest/services/Infrastructure/OpenData/MapServer
- [D2] "One Foot Contours", heights in US feet over NAVD 1988 (the service says so): https://gisportal.boston.gov/arcgis/rest/services/EnvironmentEnergy/Contours/MapServer . Check: 16 risers of the Blandford steps against 10 ft, 0.19 m each.
- [D3] Street lamps: https://data.boston.gov/dataset/streetlight-locations ; hydrants: https://data.boston.gov/dataset/fire-hydrants ; trees: https://data.boston.gov/dataset/bprd-trees ; signs: https://data.boston.gov/dataset/signs-cartegraph
- MAP: OpenStreetMap contributors, ODbL, https://www.openstreetmap.org/copyright

**Looked at: field photos in the city's open sign list.** All start with https://cartegraphattachments.blob.core.windows.net/signattachments/ . "Record 2023-10-31" pictures have file names of 27 September 2023 and may be from spring 2023 (see `central.md`). "Uploaded" is a
day or more after the picture; where the file name holds a date I quote that date in the text.

- [S2] (-1425, -399) [-71.124841, 42.353588], uploaded 2026-11-24: image_1795439585178.jpg
- [S3] (-1424, -474) [-71.124828, 42.354263], uploaded 2026-04-15: 9bc12b7a-2614-46de-831c-28d46095845f.jpg
- [S6] (-1341, -368) [-71.123818, 42.353309], record 2023-10-31: 230927_2b_2b7e4397-c2a5-4ad9-a31c-47563f97030e.jpg
- [S9] (-1270, -393) [-71.122954, 42.353534], uploaded 2026-11-24: image_1795446462392.jpg
- [S10] (-1271, -449) [-71.122967, 42.354038], uploaded 2026-11-21: image_1795196683192.jpg
- [S12] (-1248, -445) [-71.122687, 42.354002], uploaded 2026-06-12: JPEG_20260611_082325_4862953026693535699.jpg
- [S13] (-1237, -349) [-71.122553, 42.353139], record 2023-10-31: 230927_bf_bfddb10d-e8b7-4dad-939d-c28c7f50d18e.jpg
- [S19] (-955, -152) [-71.119121, 42.351367], record 2023-10-31: 230927_52_52af4eab-9e05-48ca-bc7c-195a61bbeb0a.jpg
- [S21] (-923, -254) [-71.118732, 42.352284], record 2023-10-31: 230927_4e_4e4c9fcf-7cd9-48b9-a98e-45b06fc08c98.jpg
- [S25] (-772, -370) [-71.116894, 42.353327], record 2023-10-31: 230927_eb_eb7dbfda-3ca0-4d77-879b-7ab62c6d072b.jpg
- [S26] (-748, -353) [-71.116602, 42.353175], record 2023-10-31: 230927_83_83efd591-88fa-44d6-af95-bb404482225d.jpg
- [S27] (-710, -326) [-71.116140, 42.352932], record 2023-10-31: 230927_18_184d33d6-10ac-42b2-8a20-95749ebbc024.jpg
- [S39] (-267, -89) [-71.110749, 42.350800], record 2023-10-31: 230927_aa_aa799b93-5cd8-43f9-851b-c637a00a8469.jpg
- [S40] (-170, -74) [-71.109569, 42.350665], record 2023-10-31: 230927_ff_ffe15f39-2137-46b4-88a1-6a5fcac14c44.jpg
- [S42] (25, 288) [-71.107196, 42.347410], record 2023-10-31: 230927_04_048dc24e-43ab-4243-8b70-5a961430f3fc.jpg
- [S43] (35, 284) [-71.107074, 42.347446], record 2023-10-31: 230927_03_031547c3-64ae-490c-8aa0-22d299e658e7.jpg
- [S46] (-147, -172) [-71.109289, 42.351547], record 2023-10-31: 230927_67_67ae3690-2bbf-473e-9a3b-3da43b95842c.jpg
- [S47] (-77, -167) [-71.108437, 42.351502], record 2023-10-31: 230927_2f_2f2723c7-1096-4375-b6de-7933a088a7be.jpg
- [S48] (-75, -173) [-71.108413, 42.351556], record 2023-10-31: 230927_35_3573b017-bc0f-497f-9bc0-ca0764499a2a.jpg
- [S49] (-117, -13) [-71.108924, 42.350117], record 2023-10-31: 230927_e3_e3a5d222-70f1-4d8d-8e66-ba9b42df01e9.jpg
- [S51] (65, -134) [-71.106709, 42.351205], record 2023-10-31: 230927_66_669228e0-8eba-4214-ab46-f77a231e1189.jpg
- [S52] (66, -142) [-71.106697, 42.351277], record 2023-10-31: 230927_6f_6fd266f4-8f9c-4b91-b56a-d24e4364763f.jpg
- [S53] (75, -143) [-71.106587, 42.351286], record 2023-10-31: 230927_83_835d3a1a-e6d4-443b-af09-f0ec4053e266.jpg
- [S54] (27, 277) [-71.107171, 42.347509], record 2023-10-31: 230927_8e_8ef40b14-0571-4a84-8e22-5b16057fea65.jpg
- [S56] (105, 536) [-71.106222, 42.345179], record 2023-10-31: 230927_6f_6f45da3e-7dba-43c8-8bd9-2df3cd773f1f.jpg
- [S58] (166, 83) [-71.105480, 42.349254], record 2023-10-31: 230927_60_60407851-3417-4a32-8a55-08b83c96179c.jpg
- [S59] (172, 84) [-71.105407, 42.349245], record 2023-10-31: 230927_2e_2efd7843-374b-4714-af39-7e3f454dc84c.jpg
- [S60] (178, 85) [-71.105334, 42.349236], record 2023-10-31: 230927_07_0751ef32-a969-4ba8-9bd9-0fe18e09ece0.jpg
- [S61] (256, -99) [-71.104385, 42.350890], record 2023-10-31: 230927_15_15355da4-b948-4e60-91a9-a601116b46c4.jpg
- [S62] (278, -98) [-71.104117, 42.350881], record 2023-10-31: 230927_db_db662239-7135-45da-83cb-320cf4b3bc29.jpg
- [S64] (195, 490) [-71.105127, 42.345593], uploaded 2026-06-03: IMG_0654_20260602_140619_035.jpeg
- [S65] (186, 101) [-71.105237, 42.349092], record 2023-10-31: 230927_60_60fe9cea-ab4f-4685-ba36-92f1d926a224.jpg
- [S66] (198, 93) [-71.105091, 42.349164], record 2023-10-31: 230927_1a_1a1ffc64-007d-43af-a67f-a7aff6e9f1e1.jpg
- [S67] (194, 47) [-71.105139, 42.349577], record 2023-10-31: 230927_c7_c73939b4-fc73-462e-9fed-10263d1939db.jpg
- [S68] (205, 48) [-71.105005, 42.349568], record 2023-10-31: 230927_4f_4fd8c276-3864-4e3d-ab37-b173033d4589.jpg
- [S69] (194, 36) [-71.105139, 42.349676], uploaded 2025-09-13: 7f5ae8f1-8ca1-4b2c-bbc2-82a261daa3b8.jpg
- [S70] (209, 39) [-71.104957, 42.349649], record 2023-10-31: 230927_ce_ce4c741c-86c6-4fbd-9a6f-bceb3ff740d6.jpg
- [S78] (201, 97) [-71.105054, 42.349128], record 2023-10-31: 230927_bb_bbfd0857-be43-4fe7-9f4a-2e271cbd572c.jpg
- [S80] (283, 127) [-71.104056, 42.348858], record 2023-10-31: 230927_89_89dfeb16-47b8-4915-be5d-1eb5be4ffe4b.jpg
- [S82] (306, 266) [-71.103776, 42.347608], uploaded 2026-05-09: IMG_0494_20260508_122232_114.jpeg
- [S83] (318, 264) [-71.103630, 42.347626], uploaded 2025-08-08: 20250521_091830.jpg
- [S84] (294, 393) [-71.103922, 42.346466], uploaded 2025-08-08: 20241104_084257.jpg
- [S85] (302, 387) [-71.103825, 42.346520], record 2023-10-31: 230927_3d_3debc64d-e4a5-4a49-8eeb-e7dacf2b4f98.jpg
- [S87] (330, -86) [-71.103484, 42.350773], uploaded 2026-11-17: image_1794923431005.jpg
- [S88] (331, -93) [-71.103472, 42.350836], uploaded 2026-11-13: image_1794500382760.jpg
- [S89] (345, -96) [-71.103302, 42.350863], uploaded 2026-11-17: image_1794923408599.jpg
- [S92] (364, 129) [-71.103071, 42.348840], record 2023-10-31: 230927_02_02916f35-1b23-4b01-b5f6-33b5d3d33eb8.jpg
- [S93] (365, 123) [-71.103058, 42.348894], record 2023-10-31: 230927_1f_1f8b6611-87a5-4937-9772-82312028c613.jpg
- [S100] (335, -39) [-71.103423, 42.350351], record 2023-10-31: 230927_19_195c2b17-ecc8-4aa2-8307-f2c093409ad8.jpg
- [S101] (574, -3) [-71.100515, 42.350027], uploaded 2026-11-11: image_1794327930755.jpg
- [S106] (377, 137) [-71.102912, 42.348768], record 2023-10-31: 230927_9a_9a48b6e9-c060-4ec5-abd2-7bd57d9bcf57.jpg
- [S107] (425, 159) [-71.102328, 42.348570], record 2023-10-31: 230927_2f_2f7ef60b-b398-4007-a25c-8bf76e65a859.jpg
- [S108] (538, 185) [-71.100953, 42.348336], record 2023-10-31: 230927_ab_abc9ca60-a06e-4d31-a30d-7efce7f1a6f0.jpg
- [S109] (450, 292) [-71.102024, 42.347374], uploaded 2026-05-19: d239a002-ebda-4b70-89cf-b011dff149fb.jpg
- [S110] (478, 310) [-71.101683, 42.347212], uploaded 2026-02-14: 20260213_103423.jpg
- [S113] (523, 330) [-71.101136, 42.347032], uploaded 2026-04-10: 7ecfa93a-1c8b-45e7-a27c-d08c3dd075dc.jpg
- [S116] (546, 189) [-71.100856, 42.348300], record 2023-10-31: 230927_af_af3e9479-7c6f-4b62-8f41-6689feac2a94.jpg
- [S117] (558, 106) [-71.100710, 42.349047], record 2023-10-31: 230927_15_15c8353e-f59d-421c-8eab-b323a93d3ced.jpg
- [S119] (347, -104) [-71.103277, 42.350935], uploaded 2026-11-13: image_1794499706975.jpg
- [S120] (446, -96) [-71.102073, 42.350863], record 2023-10-31: 230927_01_01377a82-00c4-406d-a898-aee8d74d3231.jpg
- [S133] (701, 82) [-71.098970, 42.349263], uploaded 2026-11-20: image_1795096657577.jpg
- [S136] (731, 87) [-71.098605, 42.349218], uploaded 2026-11-20: image_1795095891643.jpg
- [S146] (858, 216) [-71.097059, 42.348057], uploaded 2026-11-19: image_1795014579392.jpg
- [S148] (875, 224) [-71.096852, 42.347985], uploaded 2026-11-19: image_1795013728791.jpg
- [S149] (886, 224) [-71.096718, 42.347985], uploaded 2026-11-19: image_1795013676919.jpg
- [S151] (910, 106) [-71.096426, 42.349047], record 2023-10-31: 230927_3c_3c8ff85c-20c8-4957-8791-1d6db0d88f26.jpg
- [S152] (924, 103) [-71.096256, 42.349074], uploaded 2025-08-11: 20240515_121001.jpg
- [S159] (977, 526) [-71.095611, 42.345269], record 2023-10-31: 230927_71_713f296b-d4a2-453d-aa94-c31190be2d17.jpg
- [S170] (781, -66) [-71.097996, 42.350594], record 2023-10-31: 230927_62_62c2ac77-a3a7-4ee2-8ba9-228ea7c4dd3b.jpg
- [S171] (787, -65) [-71.097923, 42.350585], record 2023-10-31: 230927_73_73e633ff-f854-43ba-b8a3-58c67d5a0dd0.jpg
- [S172] (1001, -42) [-71.095319, 42.350378], uploaded 2025-08-11: 20240823_081237.jpg
- [S175] (986, 473) [-71.095502, 42.345746], record 2023-10-31: 230927_dc_dcb05764-1839-4843-bd94-8d1b5a27ca44.jpg
- [S178] (1036, 195) [-71.094893, 42.348246], uploaded 2026-10-07: IMG_1589_20261006_103106_266.jpg
- [S179] (1102, 191) [-71.094090, 42.348282], record 2023-10-31: 230927_90_90a070fa-5f93-48fa-9a1d-e072017b1853.jpg
- [S180] (1160, 220) [-71.093384, 42.348021], uploaded 2026-11-18: image_1794934828278.jpg
- [S182] (1359, 21) [-71.090963, 42.349811], uploaded 2026-11-11: image_1794324073859.jpg
- [S183] (1450, -35) [-71.089855, 42.350315], record 2023-10-31: 230927_f2_f22bdd35-6c7a-4572-ba85-878161d3c0b9.jpg
- [S185] (1351, 211) [-71.091060, 42.348102], uploaded 2026-10-09: image_1791474249238.jpg
- [S187] (1363, 210) [-71.090914, 42.348111], uploaded 2026-10-09: IMG_2301.jpg
- [S189] (1418, 209) [-71.090245, 42.348120], uploaded 2026-10-09: image_1791472587205.jpg
- [S191] (1338, -112) [-71.091218, 42.351007], record 2023-10-31: 230927_ca_caf66895-6959-4b4a-a25e-14a353e96722.jpg
- [S192] (1456, -141) [-71.089782, 42.351268], uploaded 2025-11-21: 98c1c72b-3df1-480a-8bc3-d2882dbe5d9b.jpg
- [S193] (1455, 587) [-71.089794, 42.344721], uploaded 2026-12-12: IMG_2093_20261211_122503_068.jpg
- [S195] (1470, 584) [-71.089612, 42.344748], uploaded 2026-11-10: IMG_2766.jpg
- [S198] (1464, 4) [-71.089685, 42.349964], uploaded 2026-11-05: image_1793815498837.jpg
- [S199] (1468, 15) [-71.089636, 42.349865], uploaded 2026-11-05: image_1793815189862.jpg

**Looked at: open street-level photos (KartaView, CC BY-SA)**

- [K6] (-601, -292) [-71.114813, 42.352626], taken 2018-07-24: https://storage8.openstreetcam.org/files/photo/2018/7/24/proc/1270583_71df2_2599.jpg
- [K8] (-538, -248) [-71.114047, 42.352230], taken 2018-07-24: https://storage8.openstreetcam.org/files/photo/2018/7/24/proc/1270583_71df2_2603.jpg
- [K21] (369, 134) [-71.103010, 42.348795], taken 2018-07-05: https://storage8.openstreetcam.org/files/photo/2018/7/6/proc/1261583_2_121ba_47.jpg
- [K23] (377, 87) [-71.102912, 42.349218], taken 2018-07-05: https://storage8.openstreetcam.org/files/photo/2018/7/6/proc/1261583_2_121ba_42.jpg
- [K25] (415, 475) [-71.102450, 42.345728], taken 2022-11-12: https://storage13.openstreetcam.org/files/photo/2024/2/5/proc/8536633_03061922d4f7dc8355fd50c7860634c6.jpg
- [K31] (441, 451) [-71.102134, 42.345944], taken 2018-11-08: https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305183_9a6e1_2099.jpg
- [K32] (442, 420) [-71.102121, 42.346223], taken 2018-07-02: https://storage8.openstreetcam.org/files/photo/2018/7/2/proc/1259671_f3ebd_10.jpg
- [K34] (453, 456) [-71.101988, 42.345899], taken 2018-08-07: https://storage9.openstreetcam.org/files/photo/2018/8/8/proc/1275353_d5bb8_2806.jpg
- [K41] (542, -101) [-71.100905, 42.350908], taken 2018-10-16: https://storage9.openstreetcam.org/files/photo/2018/10/16/proc/1299261_0c7c3_1767.jpg
- [K43] (573, -87) [-71.100527, 42.350782], taken 2018-12-05: https://storage9.openstreetcam.org/files/photo/2018/12/5/proc/1311601_dd9b8_5c07d9a3a93df.jpg
- [K44] (580, 13) [-71.100442, 42.349883], taken 2018-12-05: https://storage9.openstreetcam.org/files/photo/2018/12/5/proc/1311601_d8b6e_5c07d9c033dcb.jpg
- [K46] (615, -94) [-71.100016, 42.350845], taken 2018-10-16: https://storage9.openstreetcam.org/files/photo/2018/10/16/proc/1299261_0c7c3_1774.jpg
- [K51] (678, -88) [-71.099250, 42.350791], taken 2018-10-16: https://storage9.openstreetcam.org/files/photo/2018/10/16/proc/1299261_0c7c3_1779.jpg
- [K58] (747, -82) [-71.098410, 42.350737], taken 2018-10-16: https://storage9.openstreetcam.org/files/photo/2018/10/16/proc/1299261_0c7c3_1784.jpg

**Method.** Scripts in `(working data, not kept)` (read-only on the source tree). 203 sign photos, 74 street-level photos, 2 news photos and the slide photos were seen; none is copied into the game. No measurement comes from Google's 3D view.
Picture places on Cummington are matched by house number and city lamp points, so they are good to about 10 m. No build, server, browser, bake or test was run.

# Tables

## A1. Service roads, without the aisles inside car parks (MAP; drawn width from `ground.json`)

360 map ways, drawn as 368 pieces, 23.5 km. Surface tags: asphalt 261, none 73, concrete 15, paving stones 3, unpaved 2, gravel 2, paved 2, fine gravel 1, brick 1. Start > end in (x, z); [lng, lat] is the point half way between the two ends. `real` is kerb to kerb (CITY). The aisles are in `service_placed.json` (`service_roads`); their lots are in A2. 22 ways run over the edge of the map and are drawn only in part.


**West campus and Babcock** (65 ways, 4.0 km)

| Way | Kind | Start > end | Middle | m | Surface, tags | Drawn w |
|---|---|---|---|---|---|---|
| 1077519608 | drive | (-1463, -419) > (-1523, -428) | [-71.12567, 42.35381] | 61 | asphalt | cut at the edge |
| 763306308 | drive | (-1411, -136) > (-1532, -36) | [-71.12540, 42.35077] | 158 | surface not given | cut at the edge |
| 763306309 | drive | (-1462, -88) > (-1445, -66) | [-71.12519, 42.35069] | 28 | surface not given | 3 |
| 734749751 | drive | (-1463, -419) > (-1427, -413) | [-71.12508, 42.35374] | 37 | concrete | 3 |
| 1152803479 | drive | (-1414, -22) > (-1442, -28) | [-71.12488, 42.35022] | 29 | surface not given | 3 |
| 1152803478 | drive | (-1425, -15) > (-1415, -13) | [-71.12478, 42.35013] | 10 | surface not given | 3 |
| 444833100 | drive | (-1417, -476) > (-1397, -560) | [-71.12462, 42.35466] | 87 | surface not given | 3 |
| 326292563 | lane | (-1380, -162) > (-1409, -132) | [-71.12447, 42.35132] | 42 | unpaved | 4 |
| 8640996 | drive | (-1317, -164) > (-1380, -162) | [-71.12391, 42.35146] | 67 | surface not given | 3 |
| 1051737237 | drive | (-1358, -171) > (-1366, -115) | [-71.12407, 42.35128] | 57 | surface not given | 3 |
| 85465450 | drive | (-1341, -375) > (-1344, -359) | [-71.12384, 42.35330] | 16 | surface not given | 3 |
| 85465462 | drive | (-1276, -434) > (-1341, -375) | [-71.12342, 42.35364] | 122 | asphalt | 3 |
| 8814802 | drive | (-1318, -153) > (-1261, -151) | [-71.12320, 42.35137] | 64 | asphalt, width 6.1 | 4 |
| 1051737236 | drive | (-1276, -158) > (-1317, -164) | [-71.12328, 42.35145] | 41 | asphalt | 3 |
| 566870172 | drive | (-1259, -433) > (-1276, -434) | [-71.12292, 42.35390] | 18 | concrete | 3 |
| 755771332 | drive | (-1258, -345) > (-1251, -368) | [-71.12276, 42.35321] | 25 | surface not given | 3 |
| 755771335 | drive | (-1251, -368) > (-1251, -344) | [-71.12272, 42.35320] | 25 | asphalt | 3 |
| 755771334 | drive | (-1240, -431) > (-1241, -449) | [-71.12259, 42.35396] | 18 | surface not given | 3 |
| 1026274043 | drive | (-1246, -397) > (-1239, -396) | [-71.12262, 42.35357] | 7 | surface not given | 3 |
| 1235166009 | drive | (-1245, -306) > (-1239, -342) | [-71.12261, 42.35292] | 36 | asphalt | 3 |
| 1026274044 | drive | (-1243, -414) > (-1236, -413) | [-71.12258, 42.35372] | 7 | surface not given | 3 |
| 755771333 | drive | (-1251, -368) > (-1235, -448) | [-71.12262, 42.35367] | 81 | surface not given | 3 |
| 8650836 | drive | (-1261, -151) > (-1231, -146) | [-71.12267, 42.35134] | 30 | asphalt | 3 |
| 929681509 | drive | (-1191, -46) > (-1177, -137) | [-71.12191, 42.35082] | 92 | asphalt | 3 |
| 8814709 | drive | (-1231, -146) > (-1144, -131) | [-71.12195, 42.35124] | 89 | asphalt, width 4.6 | 3 |
| 8647693 | drive | (-1173, -438) > (-1161, -512) | [-71.12170, 42.35427] | 75 | asphalt | 3 |
| 1161276176 | drive | (-1146, -122) > (-1104, -123) | [-71.12119, 42.35110] | 45 | asphalt | 3 |
| 887461856 | drive | (-1151, -46) > (-1111, -99) | [-71.12126, 42.35066] | 91 | asphalt | 3 |
| 887461857 | drive | (-1109, -51) > (-1105, -29) | [-71.12097, 42.35036] | 23 | asphalt | 3 |
| 566869228 | drive | (-1079, -170) > (-1081, -157) | [-71.12064, 42.35147] | 93 | asphalt | 3 |
| 1161276177 | drive | (-1062, -100) > (-1096, -105) | [-71.12063, 42.35092] | 35 | asphalt | 3 |
| 1577269790 | drive | (-1058, -123) > (-1072, -131) | [-71.12046, 42.35114] | 17 | asphalt | 3 |
| 824810344 | drive | (-1009, -165) > (-1053, -152) | [-71.12005, 42.35143] | 60 | asphalt | 3 |
| 824810345 | alley | (-1058, -123) > (-891, -95) | [-71.11936, 42.35098] | 169 | surface not given | 3.6 |
| 773711747 | drive | (-962, -157) > (-936, -134) | [-71.11905, 42.35131] | 46 | asphalt | 3 |
| 765886511 | drive | (-889, -125) > (-934, -152) | [-71.11859, 42.35124] | 66 | asphalt | 3 |
| 1291795691 | drive | (-905, -253) > (-925, -257) | [-71.11863, 42.35229] | 21 | surface not given | 3 |
| 468829405 | lane | (-835, -403) > (-816, -376) | [-71.11755, 42.35351] | 38 | asphalt | 4 |
| 697025325 | drive | (-760, 126) > (-849, 112) | [-71.11729, 42.34893] | 90 | surface not given | 3 |
| 8815178 | drive | (-810, -76) > (-800, -133) | [-71.11730, 42.35094] | 58 | asphalt | 3 |
| 832255483 | drive | (-809, -306) > (-772, -364) | [-71.11712, 42.35301] | 70 | asphalt | 3 |
| 697025326 | drive | (-854, 144) > (-766, 159) | [-71.11735, 42.34864] | 182 | surface not given | 3 |
| 832255476 | drive | (-712, -308) > (-711, -322) | [-71.11616, 42.35283] | 14 | surface not given | 3 |
| 8815199 | alley | (-691, 171) > (-677, 84) | [-71.11583, 42.34886] | 88 | asphalt | 3.6 |
| 588041258 | drive | (-616, -182) > (-670, -191) | [-71.11532, 42.35168] | 56 | surface not given | 3 |
| 896612637 | drive | (-660, -3) > (-665, 27) | [-71.11556, 42.34989] | 30 | asphalt | 3 |
| 8815202 | drive | (-609, -102) > (-625, 2) | [-71.11501, 42.35045] | 106 | asphalt | 3 |
| 8814260 | alley | (-601, 183) > (-588, 98) | [-71.11474, 42.34873] | 86 | asphalt, width 6.1 | 4 |
| 945014865 | drive | (-616, -182) > (-567, -214) | [-71.11470, 42.35178] | 90 | surface not given | 3 |
| 945014867 | drive | (-596, -204) > (-565, -199) | [-71.11456, 42.35181] | 32 | surface not given | 3 |
| 945014866 | drive | (-593, -218) > (-567, -214) | [-71.11456, 42.35194] | 27 | surface not given | 3 |

**Middle: river loop, malls, union** (66 ways, 4.0 km)

| Way | Kind | Start > end | Middle | m | Surface, tags | Drawn w |
|---|---|---|---|---|---|---|
| 8649986 | lane | (-366, -175) > (-833, -466) | [-71.11480, 42.35288] | 559 | surface not given | 4 |
| 1022772372 | drive | (-520, -57) > (-504, -63) | [-71.11374, 42.35054] | 24 | concrete | 3 |
| 1022772371 | drive | (-508, -64) > (-503, -69) | [-71.11365, 42.35060] | 9 | concrete | 3 |
| 1022772373 | drive | (-504, -63) > (-495, -62) | [-71.11358, 42.35056] | 10 | concrete, covered yes | 3 |
| 1022772369 | drive | (-503, -69) > (-494, -67) | [-71.11357, 42.35061] | 10 | concrete, covered yes | 3 |
| 1022772370 | drive | (-494, -67) > (-491, -66) | [-71.11349, 42.35060] | 3 | concrete | 3 |
| 566874647 | drive | (-495, -62) > (-488, -83) | [-71.11348, 42.35065] | 25 | asphalt | 3 |
| 1464529307 | drive | (-486, -105) > (-474, -153) | [-71.11334, 42.35116] | 51 | asphalt | 3 |
| 8647284 | emergency way | (-366, -175) > (-395, -158) | [-71.11213, 42.35150] | 45 | paved | 4 |
| 8647180 | emergency way | (-332, -116) > (-366, -175) | [-71.11175, 42.35131] | 69 | gravel | 4 |
| 1510802385 | drive | (-285, 29) > (-302, 27) | [-71.11107, 42.34975] | 17 | surface not given | 3 |
| 1510802384 | drive | (-262, 37) > (-275, 12) | [-71.11077, 42.34978] | 44 | surface not given | 3 |
| 776898611 | drive | (-246, -122) > (-258, -100) | [-71.11056, 42.35099] | 37 | asphalt | 3 |
| 1510802386 | drive | (-255, 29) > (-262, 37) | [-71.11065, 42.34970] | 10 | surface not given | 3 |
| 1510802387 | drive | (-262, 37) > (-247, 43) | [-71.11060, 42.34964] | 16 | surface not given | 3 |
| 776898616 | drive | (-258, -100) > (-248, -92) | [-71.11058, 42.35086] | 13 | asphalt | 3 |
| 801047829 | drive | (-229, -174) > (-229, -174) | [-71.11029, 42.35157] | 53 | asphalt | 3 |
| 1323726960 | drive | (-233, 169) > (-226, 126) | [-71.11029, 42.34867] | 60 | surface not given | 3 |
| 776898615 | drive | (-232, -119) > (-246, -122) | [-71.11041, 42.35108] | 13 | asphalt | 3 |
| 776898610 | drive | (-176, -76) > (-248, -92) | [-71.11008, 42.35075] | 73 | asphalt | 3 |
| 776898613 | drive | (-215, -84) > (-232, -119) | [-71.11022, 42.35091] | 53 | asphalt | 3 |
| 242377201 | drive | (-229, -174) > (-165, -164) | [-71.10990, 42.35152] | 65 | asphalt | 3 |
| 8643743 | Bay State Road | (-151, -168) > (40, -143) | [-71.10818, 42.35140] | 195 | asphalt, **real 3.7** | 4 |
| 827762329 | drive | (-63, -159) > (-63, -130) | [-71.10827, 42.35130] | 29 | asphalt, incline down | 3 |
| 1384767095 | Bay State Road | (40, -143) > (75, -137) | [-71.10680, 42.35126] | 36 | asphalt, **real 3.6** | 4 |
| 8648171 | Babbitt Street | (194, 84) > (66, 63) | [-71.10592, 42.34934] | 130 | paving_stones, width 6.1 | 4 |
| 1384767094 | Bay State Road | (75, -137) > (265, -98) | [-71.10543, 42.35106] | 198 | asphalt, **real 7.0** | 4 |
| 8646512 | Cummington Mall | (191, 99) > (194, 84) | [-71.10516, 42.34918] | 16 | asphalt, width 15.2 | 4 |
| 48917524 | Cummington Mall | (194, 84) > (200, 39) | [-71.10510, 42.34945] | 45 | asphalt, width 15.2, **real 9.2** | 4 |
| 832255504 | Cummington Mall | (200, 39) > (201, 31) | [-71.10506, 42.34969] | 8 | asphalt, width 15.2 | 4 |
| 325811153 | Cummington Mall | (201, 31) > (205, 8) | [-71.10503, 42.34983] | 23 | asphalt, width 15.2 | 4 |
| 942877194 | drive | (262, -88) > (259, -70) | [-71.10433, 42.35071] | 18 | asphalt | 3 |
| 328043233 | drive | (259, -70) > (265, -69) | [-71.10431, 42.35062] | 6 | asphalt | 3 |
| 328025419 | drive | (263, -94) > (262, -88) | [-71.10430, 42.35082] | 6 | asphalt | 3 |
| 942877193 | drive | (265, -69) > (268, -87) | [-71.10426, 42.35070] | 19 | asphalt | 3 |
| 8651112 | Cummington Mall | (367, 141) > (191, 99) | [-71.10411, 42.34892] | 181 | asphalt, **real 10.2** | 4 |
| 242252161 | Granby Street | (333, -68) > (340, -108) | [-71.10340, 42.35079] | 40 | asphalt, width 18.3, **real 12.1** | 5 |
| 8649944 | Hinsdale Mall | (367, 141) > (381, 60) | [-71.10295, 42.34910] | 82 | asphalt, width 15.2, **real 10.2** | 5.6 |
| 8647763 | Private Alley 911 | (327, -30) > (579, 11) | [-71.10199, 42.35009] | 255 | asphalt | 3.6 |
| 836247400 | drive | (548, 140) > (558, 142) | [-71.10077, 42.34873] | 11 | brick, incline 0% | 3 |
| 325811288 | Blandford Mall | (566, 90) > (548, 208) | [-71.10072, 42.34866] | 119 | asphalt, width 15.9, **real 10.4** | 5.6 |
| 8652526 | Back Street | (340, -108) > (594, -86) | [-71.10182, 42.35087] | 255 | asphalt, width 4.9 | 4.9 |

**Brookline side** (65 ways, 5.5 km)

| Way | Kind | Start > end | Middle | m | Surface, tags | Drawn w |
|---|---|---|---|---|---|---|
| 321062170 | drive | (-1378, 674) > (-1422, 642) | [-71.12454, 42.34408] | 182 | asphalt | cut at the edge |
| 757208751 | drive | (-1372, 225) > (-1307, 256) | [-71.12380, 42.34783] | 72 | asphalt | 3 |
| 895418809 | drive | (-1203, 594) > (-1238, 560) | [-71.12235, 42.34481] | 60 | asphalt | 3 |
| 895418808 | drive | (-1196, 569) > (-1249, 557) | [-71.12238, 42.34493] | 54 | asphalt | 3 |
| 8815196 | drive | (-1270, 595) > (-1213, 616) | [-71.12261, 42.34456] | 61 | asphalt | cut at the edge |
| 733609952 | drive | (-1194, 555) > (-1184, 511) | [-71.12197, 42.34521] | 192 | asphalt | 3 |
| 8814346 | drive | (-1116, 229) > (-1064, 272) | [-71.12076, 42.34775] | 104 | concrete, width 9.1 | 4.2 |
| 1531444110 | drive | (-1031, 272) > (-1037, 206) | [-71.12008, 42.34785] | 66 | surface not given | 3 |
| 822454883 | drive | (-1016, 272) > (-1017, 301) | [-71.11987, 42.34742] | 28 | asphalt | 3 |
| 1535087152 | drive | (-993, 274) > (-983, 227) | [-71.11952, 42.34775] | 50 | gravel | 3 |
| 8814024 | drive | (-893, 632) > (-885, 583) | [-71.11832, 42.34454] | 49 | asphalt, width 6.1 | cut at the edge |
| 325848515 | drive | (-875, 584) > (-869, 532) | [-71.11811, 42.34498] | 53 | surface not given, width 6.1 | 4 |
| 325848512 | drive | (-891, 642) > (-823, 591) | [-71.11793, 42.34446] | 122 | asphalt, width 6.1 | cut at the edge |
| 670751091 | drive | (-892, 327) > (-802, 342) | [-71.11781, 42.34699] | 90 | surface not given | 3 |
| 714493712 | drive | (-818, 292) > (-816, 278) | [-71.11744, 42.34744] | 14 | asphalt | 3 |
| 714493713 | drive | (-816, 278) > (-816, 278) | [-71.11743, 42.34750] | 91 | asphalt | 3 |
| 670751092 | drive | (-892, 339) > (-804, 351) | [-71.11782, 42.34690] | 89 | surface not given | 3 |
| 1022522777 | drive | (-735, 218) > (-738, 235) | [-71.11647, 42.34796] | 45 | asphalt | 3 |
| 8814676 | alley | (-735, 653) > (-724, 545) | [-71.11638, 42.34461] | 109 | asphalt, width 6.1 | cut at the edge |
| 800891507 | drive | (-727, 393) > (-713, 395) | [-71.11626, 42.34645] | 14 | surface not given | 3 |
| 800891506 | drive | (-712, 387) > (-752, 409) | [-71.11641, 42.34642] | 66 | surface not given | 3 |
| 8814258 | alley | (-724, 545) > (-679, 543) | [-71.11603, 42.34511] | 45 | surface not given, width 6.1 | 4 |
| 800891508 | drive | (-699, 440) > (-664, 421) | [-71.11580, 42.34613] | 53 | surface not given | 3 |
| 8814891 | alley | (-679, 543) > (-661, 576) | [-71.11565, 42.34497] | 42 | unpaved, width 6.1 | 4 |
| 8814078 | alley | (-785, 670) > (-585, 601) | [-71.11584, 42.34428] | 212 | asphalt, width 7.6 | cut at the edge |
| 1188388976 | drive | (-585, 601) > (-545, 588) | [-71.11438, 42.34465] | 42 | asphalt, width 6.1 | 4 |
| 8815287 | lane | (-583, 329) > (-467, 349) | [-71.11389, 42.34695] | 118 | asphalt | 4 |
| 1311349828 | drive | (-542, 587) > (-503, 571) | [-71.11386, 42.34479] | 42 | asphalt, width 6.1 | 4 |
| 8814273 | drive | (-389, 582) > (-385, 529) | [-71.11220, 42.34501] | 54 | asphalt, width 9.1 | 4.2 |
| 8815197 | drive | (-334, 349) > (-340, 271) | [-71.11160, 42.34721] | 87 | asphalt | 3 |
| 8814778 | alley | (-243, 239) > (-153, 252) | [-71.10991, 42.34779] | 91 | fine_gravel, width 4.6 | 4.6 |
| 8814362 | alley | (-503, 571) > (-153, 444) | [-71.11149, 42.34543] | 373 | asphalt, width 6.1 | 4 |
| 695762656 | alley | (-149, 566) > (-133, 617) | [-71.10922, 42.34468] | 54 | asphalt | cut at the edge |
| 497073485 | alley | (-153, 444) > (-115, 433) | [-71.10913, 42.34605] | 40 | asphalt | 3.6 |
| 8814511 | alley | (-153, 252) > (30, 284) | [-71.10825, 42.34759] | 186 | asphalt, width 4.6 | 4.6 |
| 8814465 | alley | (-230, 152) > (44, 197) | [-71.10863, 42.34843] | 278 | asphalt, width 6.1 | 4 |
| 8815285 | alley | (-261, 616) > (82, 484) | [-71.10859, 42.34506] | 369 | asphalt | cut at the edge |
| 497072369 | drive | (-87, 390) > (-81, 407) | [-71.10852, 42.34642] | 18 | asphalt | 3 |
| 1511491130 | drive | (-76, 386) > (-65, 387) | [-71.10836, 42.34652] | 11 | asphalt, width 4.6 | 3 |
| 497072370 | drive | (-111, 419) > (-65, 387) | [-71.10857, 42.34638] | 60 | asphalt | 3 |
| 8814506 | Saint Mary's Court | (-65, 387) > (36, 360) | [-71.10768, 42.34664] | 106 | asphalt, width 4.6 | 4.6 |
| 901446205 | lane | (-44, 139) > (-22, 156) | [-71.10791, 42.34867] | 37 | asphalt | 4 |
| 901446204 | lane | (-20, 143) > (-21, 171) | [-71.10775, 42.34859] | 28 | asphalt | 4 |
| 719689944 | alley | (45, 551) > (59, 590) | [-71.10687, 42.34487] | 41 | surface not given | 3.6 |
| 8815386 | alley | (32, 275) > (146, 234) | [-71.10642, 42.34771] | 121 | asphalt | 3.6 |
| 8641570 | Private Alley 920 | (40, 370) > (171, 319) | [-71.10622, 42.34690] | 141 | asphalt | 3.6 |
| 1006562658 | drive | (102, 542) > (105, 576) | [-71.10625, 42.34497] | 35 | asphalt, width 6.1 | 4 |
| 1006562659 | drive | (105, 576) > (108, 584) | [-71.10621, 42.34478] | 9 | asphalt, width 6.1, covered yes | 4 |
| 1457039310 | drive | (108, 584) > (125, 605) | [-71.10608, 42.34465] | 32 | asphalt, width 6.1 | 4 |
| 8649426 | drive | (128, 520) > (105, 459) | [-71.10608, 42.34560] | 65 | asphalt | 3 |
| 8647183 | drive | (111, 567) > (188, 497) | [-71.10568, 42.34521] | 134 | asphalt | 3 |
| 8649584 | drive | (193, 495) > (172, 439) | [-71.10528, 42.34580] | 60 | asphalt | 3 |

**Audubon Circle and Fenway** (70 ways, 4.8 km)

| Way | Kind | Start > end | Middle | m | Surface, tags | Drawn w |
|---|---|---|---|---|---|---|
| 8650277 | alley | (146, 234) > (218, 200) | [-71.10529, 42.34805] | 83 | asphalt | 3.6 |
| 240750649 | drive | (194, 606) > (263, 595) | [-71.10472, 42.34460] | 73 | asphalt | 3 |
| 8648052 | alley | (219, 416) > (296, 387) | [-71.10437, 42.34639] | 82 | asphalt | 3.6 |
| 1381577376 | drive | (263, 595) > (276, 597) | [-71.10422, 42.34464] | 13 | asphalt | 3 |
| 8646176 | alley | (292, 477) > (264, 398) | [-71.10411, 42.34606] | 84 | asphalt | 3.6 |
| 1381577375 | drive | (276, 597) > (294, 602) | [-71.10403, 42.34461] | 19 | asphalt | 3 |
| 1486230124 | drive | (291, 631) > (321, 599) | [-71.10377, 42.34447] | 44 | surface not given | cut at the edge |
| 8640933 | Private Alley 920 | (182, 318) > (323, 265) | [-71.10443, 42.34738] | 151 | asphalt | 3.6 |
| 8646123 | alley | (298, 391) > (360, 368) | [-71.10350, 42.34659] | 67 | asphalt | 3.6 |
| 816310896 | drive | (295, 552) > (328, 671) | [-71.10371, 42.34450] | 142 | surface not given | cut at the edge |
| 1486230121 | drive | (444, 497) > (272, 530) | [-71.10314, 42.34538] | 218 | asphalt | 3 |
| 1347229550 | drive | (378, 414) > (371, 420) | [-71.10295, 42.34625] | 10 | surface not given | 3 |
| 8649121 | Private Alley 924 | (325, 271) > (389, 238) | [-71.10316, 42.34771] | 76 | asphalt | 3.6 |
| 1571757022 | drive | (455, 484) > (444, 497) | [-71.10203, 42.34559] | 17 | asphalt, width 12.8 | 3 |
| 1069825958 | drive | (467, 481) > (455, 484) | [-71.10189, 42.34566] | 14 | surface not given | 3 |
| 1347229547 | drive | (470, 517) > (462, 526) | [-71.10183, 42.34531] | 12 | paved | 3 |
| 1368519182 | drive | (478, 501) > (455, 484) | [-71.10183, 42.34557] | 29 | asphalt, width 12.8 | 3 |
| 8647745 | Cummington Mall | (552, 182) > (367, 141) | [-71.10191, 42.34855] | 189 | asphalt, **real 10.4** | 4 |
| 1571757021 | drive | (467, 515) > (478, 501) | [-71.10175, 42.34543] | 17 | asphalt, width 12.8 | 3 |
| 836240131 | drive | (470, 323) > (487, 317) | [-71.10168, 42.34712] | 18 | surface not given | 3 |
| 1069825957 | drive | (478, 501) > (467, 481) | [-71.10175, 42.34558] | 32 | surface not given | 3 |
| 1347229549 | drive | (478, 501) > (486, 506) | [-71.10164, 42.34547] | 9 | asphalt | 3 |
| 1333656317 | drive | (536, 324) > (531, 319) | [-71.10101, 42.34711] | 7 | surface not given | 3 |
| 1333656316 | drive | (517, 340) > (536, 324) | [-71.10110, 42.34701] | 28 | asphalt | 3 |
| 814020187 | drive | (631, 321) > (643, 309) | [-71.09974, 42.34717] | 17 | asphalt | 3 |
| 90757437 | drive | (713, 286) > (630, 298) | [-71.09933, 42.34737] | 90 | asphalt | 3 |
| 822774152 | drive | (673, 367) > (685, 375) | [-71.09924, 42.34666] | 15 | asphalt | 3 |
| 485225282 | Arthur's Way | (631, 445) > (726, 415) | [-71.09925, 42.34613] | 137 | asphalt | 3.6 |
| 1166103884 | drive | (906, 563) > (890, 519) | [-71.09657, 42.34513] | 47 | surface not given | 3 |
| 618227763 | alley | (899, 566) > (918, 616) | [-71.09644, 42.34469] | 54 | asphalt | cut at the edge |
| 618227766 | Private Alley 937 | (811, 648) > (973, 539) | [-71.09665, 42.34466] | 244 | asphalt | cut at the edge |
| 618227767 | drive | (986, 572) > (1000, 529) | [-71.09542, 42.34505] | 67 | surface not given | 3 |
| 8647905 | Public Alley 901 | (1463, 586) > (1499, 405) | [-71.08948, 42.34554] | 255 | asphalt, width 5.5 | 3.6 |

**Kenmore and Back Bay** (43 ways, 3.8 km)

| Way | Kind | Start > end | Middle | m | Surface, tags | Drawn w |
|---|---|---|---|---|---|---|
| 832255509 | lane | (676, 86) > (678, 73) | [-71.09926, 42.34929] | 12 | paving_stones | 4 |
| 1470458955 | lane | (677, 68) > (678, 73) | [-71.09925, 42.34937] | 6 | paving_stones | 4 |
| 1470458956 | lane | (678, 73) > (680, 68) | [-71.09924, 42.34936] | 6 | surface not given | 4 |
| 1436918690 | lane | (697, 72) > (687, 59) | [-71.09908, 42.34941] | 19 | surface not given | 4 |
| 1436918694 | lane | (702, 69) > (696, 60) | [-71.09899, 42.34942] | 11 | surface not given | 4 |
| 1436918691 | lane | (709, 68) > (692, 88) | [-71.09898, 42.34930] | 30 | surface not given | 4 |
| 1436918692 | lane | (728, 70) > (709, 68) | [-71.09876, 42.34938] | 19 | surface not given, covered yes | 4 |
| 831595599 | drive-through | (741, 171) > (738, 117) | [-71.09850, 42.34871] | 57 | concrete, incline down | 3 |
| 1436918688 | lane | (738, 96) > (728, 70) | [-71.09858, 42.34925] | 31 | surface not given | 4 |
| 1436918693 | lane | (742, 68) > (734, 73) | [-71.09852, 42.34937] | 10 | surface not given | 4 |
| 1436918689 | lane | (751, 69) > (737, 79) | [-71.09844, 42.34933] | 19 | surface not given | 4 |
| 8638253 | Private Alley 911 | (579, 11) > (829, 45) | [-71.09893, 42.34975] | 254 | asphalt | 3.6 |
| 831408740 | alley | (805, 313) > (804, 279) | [-71.09771, 42.34734] | 34 | asphalt, incline down | 3.6 |
| 822899129 | drive | (810, 313) > (810, 287) | [-71.09764, 42.34730] | 25 | surface not given, incline up | 3 |
| 468821781 | lane | (791, 74) > (818, 108) | [-71.09771, 42.34918] | 60 | surface not given | 4 |
| 822618777 | Private Alley 939 | (876, 218) > (982, 189) | [-71.09620, 42.34817] | 131 | asphalt | 3.6 |
| 813954296 | drive | (885, 313) > (886, 304) | [-71.09673, 42.34723] | 8 | concrete, maxheight 8'4", covered yes | 3 |
| 8650225 | Public Alley 902 | (918, 108) > (1003, 79) | [-71.09581, 42.34916] | 189 | asphalt | 3.6 |
| 93458628 | Private Alley 939 | (922, 218) > (921, 191) | [-71.09628, 42.34816] | 28 | asphalt | 3.6 |
| 825276171 | Private Alley 939 | (982, 189) > (990, 189) | [-71.09550, 42.34830] | 8 | asphalt, covered yes | 3.6 |
| 822618769 | drive | (994, 218) > (994, 210) | [-71.09540, 42.34808] | 8 | concrete, incline 0% | 3 |
| 831408742 | alley | (997, 312) > (998, 277) | [-71.09536, 42.34735] | 35 | asphalt, incline 0% | 3.6 |
| 825276183 | Private Alley 939 | (990, 189) > (1030, 188) | [-71.09521, 42.34831] | 41 | asphalt | 3.6 |
| 48917529 | Back Street | (594, -86) > (1193, -56) | [-71.09663, 42.35064] | 603 | asphalt, width 4.9 | 4.9 |
| 822618763 | alley | (1086, 217) > (1085, 186) | [-71.09429, 42.34819] | 30 | asphalt, width 3, incline down | 3 |
| 813683167 | Private Alley 938 | (981, 481) > (1150, 276) | [-71.09453, 42.34660] | 279 | asphalt | 3.6 |
| 822618762 | alley | (1030, 188) > (1157, 215) | [-71.09419, 42.34819] | 155 | asphalt, incline down | 3.6 |
| 8648352 | Public Alley 908 | (1355, 28) > (1497, -50) | [-71.09015, 42.35010] | 183 | asphalt, width 2.7, maxheight none, incline 0% | 2.7 |
| 832871806 | alley | (1360, 215) > (1416, 178) | [-71.09061, 42.34823] | 93 | asphalt | 3.6 |
| 799419418 | drive | (1410, 213) > (1410, 206) | [-71.09034, 42.34811] | 7 | concrete, width 10.4, maxheight 6'0", covered yes, incline 0% | 4.2 |
| 8646365 | Back Street | (1318, -105) > (1460, -150) | [-71.09060, 42.35115] | 150 | asphalt, width 6.1 | 4 |
| 802335281 | drive | (1478, 289) > (1505, 276) | [-71.08935, 42.34746] | 30 | asphalt | 3 |
| 117737178 | Public Alley 905 | (1463, 11) > (1527, 31) | [-71.08931, 42.34981] | 83 | asphalt, width 2.7, maxheight none, incline 0%, **real 2.5** | 2.7 |
| 1410948864 | Back Street | (1460, -150) > (2134, -399) | [-71.08563, 42.35247] | 719 | asphalt, width 6.1, incline 0% | cut at the edge |

**Cambridge** (51 ways, 3.1 km)

| Way | Kind | Start > end | Middle | m | Surface, tags | Drawn w |
|---|---|---|---|---|---|---|
| 835882238 | drive | (-639, -645) > (-623, -645) | [-71.11518, 42.35580] | 16 | concrete, width 5, incline 0% | 3.3 |
| 835902876 | drive | (-416, -448) > (-360, -418) | [-71.11222, 42.35390] | 65 | asphalt | 3 |
| 262605759 | lane | (-362, -395) > (-409, -444) | [-71.11219, 42.35377] | 71 | asphalt | 4 |
| 263548800 | lane | (-360, -418) > (-369, -399) | [-71.11194, 42.35367] | 21 | asphalt | 4 |
| 8615547 | drive | (-163, -540) > (-158, -555) | [-71.10945, 42.35492] | 16 | asphalt | 3 |
| 570158442 | drive | (-74, -520) > (-70, -536) | [-71.10838, 42.35475] | 16 | asphalt | 3 |
| 734488487 | drive | (111, -430) > (91, -500) | [-71.10627, 42.35418] | 75 | asphalt | 3 |
| 488053808 | drive | (183, -498) > (186, -490) | [-71.10526, 42.35444] | 9 | asphalt | 3 |
| 262742077 | drive | (205, -467) > (205, -467) | [-71.10500, 42.35420] | 83 | asphalt | 3 |
| 1396656781 | lane | (187, -501) > (190, -492) | [-71.10521, 42.35447] | 9 | asphalt | 4 |
| 488053807 | drive | (194, -493) > (192, -505) | [-71.10515, 42.35449] | 12 | asphalt | 3 |
| 8615753 | drive | (200, -533) > (202, -572) | [-71.10506, 42.35497] | 44 | asphalt | 3 |
| 262742080 | drive | (219, -488) > (204, -485) | [-71.10493, 42.35438] | 15 | asphalt | 3 |
| 971462015 | drive | (208, -474) > (221, -481) | [-71.10489, 42.35429] | 15 | asphalt | 3 |
| 1492971102 | drive | (214, -503) > (230, -510) | [-71.10480, 42.35456] | 18 | asphalt | 3 |
| 1492971101 | drive | (222, -507) > (226, -462) | [-71.10477, 42.35436] | 55 | asphalt | 3 |
| 1370882654 | drive | (256, -555) > (268, -559) | [-71.10431, 42.35501] | 13 | concrete | 3 |
| 957465382 | drive | (292, -491) > (279, -529) | [-71.10402, 42.35459] | 74 | asphalt | 3 |
| 566638803 | drive | (381, -583) > (379, -586) | [-71.10287, 42.35526] | 38 | asphalt | 3 |
| 657090470 | lane | (424, -544) > (433, -525) | [-71.10228, 42.35480] | 21 | asphalt | 4 |
| 980619110 | drive | (603, -626) > (612, -605) | [-71.10011, 42.35553] | 23 | surface not given | 3 |
| 1314398844 | drive | (712, -660) > (691, -651) | [-71.09897, 42.35590] | 23 | surface not given | cut at the edge |

## A2. Car parks of 400 m2 and more (MAP)

Lamps = CITY points inside the outline. Trees = trees the model draws inside it.

| Middle | m2 | Cars (tag) | Kind, surface | Lamps | Trees |
|---|---|---|---|---|---|
| (-1500, -319) [-71.125753, 42.352869] | 2573 | - | surface, not given | 0 | 0 |
| (-1481, -427) [-71.125522, 42.353840] | 3123 | - | surface, not given | 1 | 0 |
| (-1191, -370) [-71.121993, 42.353327] | 9881 | 350 | multi-storey, not given | 0 | 0 |
| (-1165, 338) [-71.121677, 42.346960] | 1132 | - | surface, not given | 0 | 0 |
| (-845, 427) [-71.117783, 42.346160] | 1260 | - | surface, not given | 0 | 0 |
| (-814, -349) [-71.117405, 42.353139] | 1527 | - | surface, not given | 3 | 0 |
| (-789, -56) [-71.117101, 42.350504] | 1258 | - | multi-storey, not given | 0 | 0 |
| (-760, -307) [-71.116748, 42.352761] | 3466 | - | surface, not given | 6 | 0 |
| (-623, 592) [-71.115081, 42.344676] | 957 | - | surface, not given | 0 | 0 |
| (-542, 286) [-71.114095, 42.347428] | 998 | - | surface, asphalt | 0 | 0 |
| (-501, 345) [-71.113597, 42.346897] | 960 | - | surface, asphalt | 0 | 0 |
| (-460, -9) [-71.113098, 42.350081] | 3458 | 262 | surface, not given | 0 | 0 |
| (-399, -475) [-71.112355, 42.354272] | 1255 | - | surface, not given | 0 | 0 |
| (-288, 471) [-71.111005, 42.345764] | 420 | - | surface, not given | 0 | 0 |
| (-287, 123) [-71.110992, 42.348894] | 978 | - | surface, not given | 0 | 0 |
| (-244, -105) [-71.110469, 42.350944] | 2432 | 144 | surface, not given | 0 | 0 |
| (-238, -159) [-71.110396, 42.351430] | 917 | - | surface, not given | 0 | 0 |
| (-179, 142) [-71.109678, 42.348723] | 641 | - | surface, asphalt | 0 | 0 |
| (-131, -511) [-71.109094, 42.354595] | 11826 | - | surface, not given | 0 | 0 |
| (-111, -570) [-71.108851, 42.355126] | 1712 | - | surface, not given | 0 | 0 |
| (-101, 12) [-71.108729, 42.349892] | 2387 | 106 | surface, not given | 2 | 0 |
| (-29, -419) [-71.107853, 42.353768] | 2819 | - | surface, not given | 0 | 0 |
| (1, 41) [-71.107488, 42.349631] | 2483 | - | multi-storey, not given | 0 | 0 |
| (20, -482) [-71.107257, 42.354335] | 779 | - | surface, not given | 0 | 0 |
| (74, -412) [-71.106600, 42.353705] | 983 | - | surface, not given | 0 | 0 |
| (75, -466) [-71.106587, 42.354191] | 1156 | - | surface, not given | 0 | 2 |
| (164, -508) [-71.105504, 42.354568] | 3341 | - | multi-storey, not given | 0 | 0 |
| (184, -594) [-71.105261, 42.355342] | 612 | - | surface, not given | 0 | 0 |
| (217, -680) [-71.104859, 42.356115] | 3140 | - | surface, not given | 0 | 0 |
| (221, -78) [-71.104811, 42.350701] | 4323 | - | surface, not given | 0 | 0 |
| (281, -519) [-71.104081, 42.354667] | 3322 | - | surface, not given | 0 | 0 |
| (402, -611) [-71.102608, 42.355495] | 9509 | - | surface, not given | 0 | 0 |
| (460, 350) [-71.101902, 42.346852] | 5597 | 249 | surface, asphalt | 1 | 0 |
| (591, 336) [-71.100308, 42.346978] | 6753 | 194 | surface, asphalt | 3 | 0 |
| (660, 304) [-71.099469, 42.347266] | 434 | - | surface, asphalt | 0 | 0 |
| (674, 507) [-71.099298, 42.345440] | 2330 | 35 | surface, asphalt | 0 | 0 |
| (707, 299) [-71.098897, 42.347311] | 449 | 13 | surface, asphalt | 0 | 0 |
| (714, 55) [-71.098811, 42.349505] | 2075 | - | multi-storey, paved | 0 | 0 |
| (731, 560) [-71.098605, 42.344964] | 2591 | - | surface, asphalt | 3 | 0 |
| (752, 581) [-71.098349, 42.344775] | 1734 | - | surface, asphalt | 2 | 0 |
| (816, 72) [-71.097570, 42.349352] | 1565 | - | surface, asphalt | 0 | 0 |
| (829, 539) [-71.097412, 42.345152] | 1012 | - | surface, asphalt | 0 | 0 |
| (835, 219) [-71.097339, 42.348030] | 512 | - | surface, asphalt | 0 | 0 |
| (847, 291) [-71.097193, 42.347383] | 2653 | - | multi-storey, concrete | 0 | 0 |
| (857, 525) [-71.097071, 42.345278] | 1444 | - | surface, asphalt | 0 | 0 |
| (888, 36) [-71.096694, 42.349676] | 1705 | - | surface, asphalt | 0 | 0 |
| (919, 490) [-71.096317, 42.345593] | 2914 | - | surface, asphalt | 1 | 0 |
| (1026, 490) [-71.095015, 42.345593] | 1775 | - | surface, not given | 2 | 0 |
| (1086, 354) [-71.094285, 42.346816] | 2718 | - | multi-storey, concrete | 0 | 0 |
| (1116, 316) [-71.093920, 42.347158] | 682 | 30 | surface, asphalt | 0 | 0 |
| (1371, -102) [-71.090817, 42.350917] | 3531 | - | surface, asphalt | 0 | 0 |
| (1396, 196) [-71.090512, 42.348237] | 1526 | - | multi-storey, concrete | 0 | 0 |
| (1414, 307) [-71.090293, 42.347239] | 2009 | - | surface, asphalt | 0 | 0 |
| (1474, 190) [-71.089563, 42.348291] | 1982 | 90 | surface, asphalt | 1 | 0 |

## A3. Every flight of steps (MAP)

| Bottom or top > other end | Middle | Risers | Length m | Surface | Rail | Width |
|---|---|---|---|---|---|---|
| (-1272, 553) > (-1271, 544) | [-71.122978, 42.345066] | - | 9.1 | - | yes | - |
| (-1097, -353) > (-1095, -352) | [-71.120837, 42.353170] | 9 | 2.9 | concrete | yes | - |
| (-885, -187) > (-885, -189) | [-71.118267, 42.351692] | 5 | 2.3 | concrete | yes | - |
| (-689, -222) > (-674, -219) | [-71.115790, 42.351983] | - | 15.4 | paving stones | yes | - |
| (-604, -151) > (-605, -150) | [-71.114857, 42.351354] | - | 1.9 | gravel | no | - |
| (-603, -162) > (-603, -160) | [-71.114834, 42.351449] | - | 1.6 | concrete | no | - |
| (-599, -174) > (-600, -171) | [-71.114793, 42.351549] | 8 | 2.7 | concrete | no | - |
| (-530, 523) > (-513, 512) | [-71.113845, 42.345347] | - | 21.1 | concrete | yes | - |
| (-277, -198) > (-279, -183) | [-71.110885, 42.351714] | 43 | 15.7 | metal | yes | 2 |
| (-273, 456) > (-270, 451) | [-71.110801, 42.345918] | - | 6.0 | - | no | - |
| (-257, -194) > (-258, -181) | [-71.110631, 42.351688] | 43 | 13.7 | metal | yes | 2 |
| (-169, -396) > (-191, -374) | [-71.109686, 42.353462] | - | 31.6 | concrete | yes | 2 |
| (-159, -68) > (-159, -70) | [-71.109431, 42.350623] | 4 | 1.6 | paving stones | yes | - |
| (-115, -145) > (-116, -142) | [-71.108908, 42.351289] | - | 3.1 | concrete | yes | - |
| (-112, -63) > (-106, -62) | [-71.108825, 42.350564] | 20 | 6.7 | concrete | yes | - |
| (-78, -118) > (-78, -122) | [-71.108450, 42.351079] | - | 4.5 | - | yes | - |
| (-77, -126) > (-86, -127) | [-71.108493, 42.351138] | - | 9.7 | - | yes | - |
| (-42, -375) > (-45, -375) | [-71.108028, 42.353371] | - | 2.9 | - | yes | - |
| (-37, -374) > (-34, -374) | [-71.107932, 42.353365] | 4 | 2.7 | concrete | yes | 2 |
| (9, -375) > (6, -362) | [-71.107409, 42.353313] | 15 | 13.6 | gravel | yes | 3 |
| (65, -66) > (66, -73) | [-71.106702, 42.350628] | 11 | 7.0 | paving stones | yes | 2 |
| (77, -178) > (82, -173) | [-71.106530, 42.351582] | 24 | 9.7 | concrete | yes | 2 |
| (79, -153) > (77, -143) | [-71.106553, 42.351329] | 18 | 10.3 | concrete | yes | 2 |
| (105, -434) > (103, -432) | [-71.106233, 42.353894] | 3 | 3.0 | paved | no | - |
| (105, -61) > (106, -64) | [-71.106220, 42.350562] | 11 | 3.8 | stones | yes | - |
| (185, -414) > (181, -418) | [-71.105270, 42.353742] | 16 | 5.5 | paving stones | yes | - |
| (269, 523) > (269, 520) | [-71.104228, 42.345313] | 24 | 12.4 | metal | yes | - |
| (396, 428) > (393, 424) | [-71.102702, 42.346166] | 6 | 4.9 | concrete | yes | - |
| (425, -11) > (424, -4) | [-71.102334, 42.350069] | 14 | 7.5 | paving stones | yes | - |
| (532, 297) > (546, 308) | [-71.100939, 42.347280] | 30 | 17.6 | concrete | yes | 4 |
| (544, 98) > (543, 105) | [-71.100885, 42.349084] | 15 | 6.7 | concrete | yes | - |
| (553, 261) > (560, 262) | [-71.100726, 42.347645] | - | 6.7 | concrete | yes | - |
| (558, 271) > (547, 269) | [-71.100776, 42.347570] | - | 11.8 | concrete | yes | - |
| (560, 262) > (563, 263) | [-71.100664, 42.347638] | - | 3.5 | concrete | yes | - |
| (566, 219) > (558, 217) | [-71.100656, 42.348040] | 16 | 8.5 | concrete | yes | 2 |
| (582, 32) > (586, 32) | [-71.100394, 42.349713] | 3 | 3.1 | concrete | no | - |
| (629, 282) > (628, 285) | [-71.099852, 42.347447] | 7 | 2.9 | concrete | yes | - |
| (633, 280) > (640, 280) | [-71.099752, 42.347478] | - | 7.5 | concrete | yes | - |
| (637, 269) > (627, 269) | [-71.099806, 42.347578] | - | 9.8 | concrete | yes | - |
| (639, -627) > (640, -624) | [-71.099718, 42.355625] | 8 | 3.3 | concrete | yes | - |
| (655, 269) > (668, 269) | [-71.099450, 42.347582] | - | 13.7 | concrete | yes | - |
| (660, 281) > (654, 281) | [-71.099503, 42.347472] | - | 5.5 | concrete | yes | - |
| (662, 281) > (667, 281) | [-71.099417, 42.347474] | - | 5.3 | concrete | yes | - |
| (668, 269) > (669, 269) | [-71.099360, 42.347583] | - | 1.1 | concrete | yes | - |
| (679, 279) > (684, 278) | [-71.099207, 42.347496] | - | 4.9 | - | yes | - |
| (693, 275) > (701, 275) | [-71.099016, 42.347526] | - | 8.4 | - | - | - |
| (702, 267) > (693, 268) | [-71.099018, 42.347594] | - | 9.0 | - | - | - |
| (763, 481) > (765, 485) | [-71.098202, 42.345658] | - | 4.6 | concrete | - | - |
| (765, 485) > (790, 482) | [-71.098039, 42.345650] | - | 25.7 | concrete | yes | - |
| (767, 497) > (785, 491) | [-71.098057, 42.345557] | 51 | 19.1 | concrete | yes | - |
| (776, 333) > (778, 325) | [-71.098046, 42.347044] | - | 11.0 | - | yes | - |
| (790, 489) > (763, 481) | [-71.098048, 42.345640] | - | 36.2 | concrete | yes | - |
| (792, 321) > (784, 322) | [-71.097913, 42.347108] | - | 7.6 | - | yes | - |
| (812, 304) > (812, 291) | [-71.097617, 42.347326] | - | 13.4 | - | yes | - |
| (815, 305) > (830, 305) | [-71.097494, 42.347256] | - | 14.8 | - | yes | - |
| (828, 475) > (846, 468) | [-71.097317, 42.345760] | - | 19.2 | - | - | - |
| (883, 451) > (873, 455) | [-71.096816, 42.345928] | - | 11.4 | - | - | - |
| (886, 450) > (884, 444) | [-71.096734, 42.345983] | - | 6.4 | wood | yes | - |
| (929, 427) > (933, 432) | [-71.096169, 42.346137] | - | 6.4 | wood | yes | - |
| (949, 423) > (948, 419) | [-71.095958, 42.346216] | - | 15.1 | - | yes | - |
| (950, 386) > (965, 380) | [-71.095845, 42.346556] | - | 15.8 | - | yes | - |
| (964, 111) > (969, 110) | [-71.095739, 42.349005] | 12 | 5.0 | concrete | yes | 2 |
| (965, 380) > (964, 377) | [-71.095762, 42.346596] | - | 18.6 | - | yes | - |
| (966, 124) > (971, 124) | [-71.095712, 42.348884] | 12 | 4.7 | concrete | yes | 3 |
| (974, 124) > (979, 124) | [-71.095621, 42.348885] | 12 | 4.9 | concrete | yes | 3 |
| (982, 79) > (980, 80) | [-71.095563, 42.349282] | - | 2.8 | - | - | - |
| (1116, 303) > (1120, 306) | [-71.093898, 42.347262] | - | 5.8 | - | - | - |
| (1176, 329) > (1162, 318) | [-71.093276, 42.347093] | 15 | 17.7 | concrete | yes | 2 |
| (1296, 189) > (1295, 187) | [-71.091732, 42.348307] | 3 | 2.3 | - | no | - |
| (1299, 200) > (1297, 199) | [-71.091702, 42.348208] | 6 | 2.2 | - | no | - |
| (1300, 211) > (1300, 210) | [-71.091683, 42.348105] | 3 | 1.3 | concrete | yes | - |
| (1312, 391) > (1308, 401) | [-71.091559, 42.346437] | 41 | 10.8 | paving stones | yes | - |
| (1374, 340) > (1384, 336) | [-71.090724, 42.346963] | - | 10.6 | - | yes | - |
| (1488, -117) > (1486, -116) | [-71.089406, 42.351047] | 3 | 2.0 | concrete | no | - |
| (1490, 167) > (1495, 167) | [-71.089334, 42.348499] | 4 | 5.2 | concrete | yes | - |

## A4. Trees and hydrants on these ways (CITY)

Trunk in metres at breast height, from the city list (inches there). None of the trees is in the model within 9 m of the Malls.

| Way | Kind | Trunk m | Place |
|---|---|---|---|
| Back Street | Zelkova, Japanese | 0.20 | (345.6, -100.7) [-71.103294, 42.350906] |
| Blandford Mall | Maple, Red | 0.05 | (544.3, 190.6) [-71.100877, 42.348286] |
| Blandford Mall | Honeylocust | 0.13 | (554.7, 126.1) [-71.100750, 42.348866] |
| Blandford Mall | Zelkova, Japanese | 0.64 | (555, 118.5) [-71.100746, 42.348934] |
| Blandford Mall | Honeylocust | 0.13 | (557.5, 107.5) [-71.100716, 42.349033] |
| Cummington Mall | Oak, Northern Red | 0.58 | (185.7, 101.5) [-71.105240, 42.349087] |
| Cummington Mall | Oak, Northern Red | 0.58 | (187.4, 89.6) [-71.105220, 42.349194] |
| Cummington Mall | Pear, Callery | 0.53 | (189.8, 72.3) [-71.105190, 42.349350] |
| Cummington Mall | Pear, Callery | 0.48 | (191.5, 63.8) [-71.105170, 42.349426] |
| Cummington Mall | Pear, Callery | 0.43 | (192.3, 56.2) [-71.105160, 42.349495] |
| Cummington Mall | Pear, Callery | 0.46 | (197.6, 86.3) [-71.105095, 42.349224] |
| Cummington Mall | Pear, Callery | 0.58 | (199.7, 98.2) [-71.105070, 42.349117] |
| Cummington Mall | Pear, Callery | 0.15 | (202.6, 60) [-71.105035, 42.349460] |
| Cummington Mall | Pear, Callery | 0.58 | (210.4, 100.1) [-71.104940, 42.349100] |
| Cummington Mall | Pear, Callery | 0.43 | (224.3, 102) [-71.104771, 42.349083] |
| Cummington Mall | **empty pit** | - | (238.3, 105.6) [-71.104600, 42.349050] |
| Cummington Mall | Pear, Callery | 0.41 | (252.3, 107.9) [-71.104430, 42.349030] |
| Cummington Mall | Pear, Callery | 0.51 | (263.8, 110.4) [-71.104290, 42.349007] |
| Cummington Mall | Maple, Red | 0.23 | (266.6, 124) [-71.104256, 42.348885] |
| Cummington Mall | Pear, Callery | 0.66 | (279.8, 115.1) [-71.104095, 42.348965] |
| Cummington Mall | Maple, Red | 0.38 | (292.6, 130.1) [-71.103939, 42.348830] |
| Cummington Mall | Pear, Callery | 0.66 | (295, 119.8) [-71.103910, 42.348923] |
| Cummington Mall | Maple, Red | 0.25 | (306.1, 132.3) [-71.103775, 42.348810] |
| Cummington Mall | Maple, Red | 0.38 | (316.4, 134.2) [-71.103650, 42.348793] |
| Cummington Mall | Maple, Red | 0.25 | (325.4, 137.5) [-71.103540, 42.348763] |
| Cummington Mall | Maple, Red | 0.25 | (339.4, 140.1) [-71.103370, 42.348740] |
| Cummington Mall | Honeylocust | 0.13 | (454.1, 163.9) [-71.101974, 42.348526] |
| Cummington Mall | Honeylocust | 0.10 | (472.5, 168.6) [-71.101750, 42.348484] |
| Cummington Mall | Honeylocust | 0.13 | (483.2, 170.7) [-71.101620, 42.348465] |
| Cummington Mall | Honeylocust | 0.13 | (498, 173.5) [-71.101440, 42.348440] |
| Cummington Mall | Honeylocust | 0.18 | (511.1, 177.5) [-71.101281, 42.348404] |
| Cummington Mall | Ash, Green | 0.23 | (519.4, 178.8) [-71.101180, 42.348392] |
| Cummington Mall | Ash, Green | 0.30 | (525.9, 181.2) [-71.101100, 42.348370] |
| Cummington Mall | Ash, Green | 0.20 | (533.7, 183.5) [-71.101006, 42.348350] |
| Cummington Mall | Ash, Green | 0.25 | (539.9, 184.6) [-71.100930, 42.348340] |
| Granby Street | Maple, Red | 0.13 | (329.9, -87.2) [-71.103486, 42.350784] |
| Granby Street | Maple, Red | 0.13 | (332.4, -104.2) [-71.103455, 42.350937] |
| Granby Street | Zelkova, Japanese | 0.23 | (343.1, -86.4) [-71.103325, 42.350777] |
| Granby Street | Zelkova, Japanese | 0.20 | (344.3, -94) [-71.103310, 42.350845] |
| Hinsdale Mall | Pear, Callery | 0.51 | (366.5, 114.5) [-71.103040, 42.348970] |
| Hinsdale Mall | **empty pit** | - | (366.9, 108.3) [-71.103035, 42.349026] |
| Hinsdale Mall | Pear, Callery | 0.53 | (374.7, 130.1) [-71.102940, 42.348830] |
| Private Alley 911 | Zelkova, Japanese Green Vase | 0.05 | (570.7, 14.5) [-71.100555, 42.349870] |
| Private Alley 911 | Maple, Red | 0.23 | (585.1, 16.7) [-71.100380, 42.349850] |
| Public Alley 902 | Planetree, London | 0.20 | (1005, 68.5) [-71.095270, 42.349384] |
| Public Alley 905 | Honeylocust | 0.28 | (1517, 36.2) [-71.089040, 42.349674] |
| Public Alley 908 | Honeylocust | 0.10 | (1484.9, -50.7) [-71.089431, 42.350456] |
| aisle | Zelkova, Japanese | 0.08 | (-1014.9, -198.4) [-71.119850, 42.351784] |

**Hydrants beside service ways (CITY):** (-759.3, -340.8) [-71.116740, 42.353065], aisle; (-115.7, -9.8) [-71.108908, 42.350088], aisle; (-28.4, -152.4) [-71.107846, 42.351371], Bay State Road; (25.8, -144.5) [-71.107186, 42.351300], Bay State Road; (41.8, 270.9) [-71.106991, 42.347564], alley; (86.5, -113.7) [-71.106447, 42.351023], Bay State Road; (149.4, -108.2) [-71.105682, 42.350973], Bay State Road; (201.9, 98.1) [-71.105043, 42.349118], Cummington Mall; (228.9, -103.2) [-71.104715, 42.350928], Bay State Road; (257.5, 597) [-71.104367, 42.344631], drive; (291.9, 119) [-71.103948, 42.348930], Cummington Mall; (378.4, 137.3) [-71.102895, 42.348765], Cummington Mall; (430.4, 483.2) [-71.102263, 42.345654], drive; (442.4, 298.8) [-71.102117, 42.347313], aisle; (465.2, 157.7) [-71.101839, 42.348582], Cummington Mall; (540.6, 174.7) [-71.100922, 42.348429], Cummington Mall; (559.2, 106) [-71.100695, 42.349047], Blandford Mall; (1081.5, 461.4) [-71.094339, 42.345850], aisle; (1139.4, 389.5) [-71.093635, 42.346497], aisle; (1447, -141.7) [-71.089892, 42.351274], Back Street.

## A5. City lamps that stand on or beside a service road (CITY)

159 points; no height or kind given. Rule used: within 12 m of a service road and nearer to it than to any street. The model places lamps only along street classes, so none of these comes from its rule.

- **Back Street:** (347.9, -104.1) [-71.103266, 42.350936]; (395.1, -100.6) [-71.102692, 42.350905]; (395.3, -94.8) [-71.102690, 42.350853]; (442.7, -96.3) [-71.102113, 42.350866]; (466.9, -87.9) [-71.101818, 42.350791]; (490.7, -91.4) [-71.101529, 42.350822]; (501.3, -84) [-71.101400, 42.350755]; (531.9, -80.6) [-71.101027, 42.350725]; (552.6, -78.2) [-71.100776, 42.350703]; (648, -77.1) [-71.099615, 42.350693]; (707.4, -72.2) [-71.098892, 42.350649]; (750.7, -68.1) [-71.098365, 42.350612]; (861.4, -54.4) [-71.097018, 42.350489]; (910.6, -50) [-71.096419, 42.350450]; (958.3, -45.7) [-71.095839, 42.350411]; (1011, -40.9) [-71.095197, 42.350368]
- **Cummington Mall:** (186.3, 99.8) [-71.105233, 42.349102]; (194.6, 47.5) [-71.105132, 42.349573]; (199.4, 80.7) [-71.105074, 42.349274]; (200.1, 109.4) [-71.105065, 42.349016]; (241.9, 107) [-71.104556, 42.349038]; (282.6, 128.1) [-71.104061, 42.348848]; (319.8, 125) [-71.103608, 42.348876]; (353.5, 144.1) [-71.103198, 42.348704]; (390.4, 141.1) [-71.102749, 42.348731]; (424.1, 159.9) [-71.102339, 42.348562]; (461.9, 157.1) [-71.101879, 42.348587]; (488.8, 162.9) [-71.101552, 42.348535]; (539.5, 174.6) [-71.100935, 42.348430]
- **Public Alley 901:** (1427.7, 582.3) [-71.090127, 42.344763]; (1429.8, 563) [-71.090101, 42.344937]; (1434.1, 544) [-71.090049, 42.345107]; (1438.9, 521.2) [-71.089990, 42.345313]; (1443.8, 498.2) [-71.089931, 42.345519]; (1446.9, 586.3) [-71.089893, 42.344727]; (1452, 480.9) [-71.089831, 42.345675]; (1455, 443.1) [-71.089794, 42.346015]; (1455.7, 462.2) [-71.089786, 42.345843]; (1459.6, 419.9) [-71.089738, 42.346224]; (1465.8, 396.7) [-71.089663, 42.346432]; (1487.3, 401.2) [-71.089401, 42.346392]
- **way ?:** (75.1, 489) [-71.106586, 42.345602]; (306.8, 548.6) [-71.103767, 42.345066]; (313.9, 590.9) [-71.103680, 42.344686]; (328.5, 611.9) [-71.103503, 42.344497]; (901.3, 577) [-71.096532, 42.344811]; (913.7, 594.4) [-71.096381, 42.344654]; (1509.5, 385.6) [-71.089131, 42.346532]; (1531.9, 381.6) [-71.088859, 42.346568]; (1536, 31.2) [-71.088809, 42.349719]; (1549.2, 319) [-71.088648, 42.347131]; (1551.7, 373.7) [-71.088618, 42.346639]
- **Bay State Road:** (-143.4, -154.9) [-71.109245, 42.351393]; (-110.6, -142.4) [-71.108846, 42.351281]; (93, -125) [-71.106368, 42.351124]; (119.5, -116) [-71.106046, 42.351043]; (149, -119.8) [-71.105687, 42.351077]; (177.9, -110.9) [-71.105335, 42.350997]; (208, -116.6) [-71.104969, 42.351049]; (235.9, -105) [-71.104629, 42.350944]
- **aisle 571644477:** (-781.1, -272.8) [-71.117005, 42.352453]; (-769.7, -273) [-71.116866, 42.352455]; (-762.6, -290.9) [-71.116780, 42.352616]; (-762, -326.9) [-71.116773, 42.352940]; (-748.1, -269.7) [-71.116603, 42.352425]; (-743.9, -287.9) [-71.116552, 42.352589]; (-725.7, -319.7) [-71.116331, 42.352875]
- **aisle 468829406:** (-828.6, -354.4) [-71.117583, 42.353187]; (-826.3, -368.9) [-71.117555, 42.353318]; (-813.8, -321.9) [-71.117403, 42.352895]; (-811.5, -343.7) [-71.117375, 42.353091]; (-808, -365.2) [-71.117332, 42.353284]; (-789.1, -359.7) [-71.117102, 42.353235]
- **drive 1486230121:** (281.9, 526.7) [-71.104070, 42.345263]; (384.6, 448.5) [-71.102820, 42.345966]; (395.9, 450.6) [-71.102682, 42.345948]; (429.8, 491.3) [-71.102270, 42.345581]; (442.3, 486.9) [-71.102118, 42.345621]
- **Public Alley 905:** (1467.5, 16.2) [-71.089642, 42.349854]; (1468.8, 21.1) [-71.089627, 42.349810]; (1469.7, 33.9) [-71.089616, 42.349695]; (1492.2, 42.7) [-71.089342, 42.349616]; (1517.5, 36.8) [-71.089034, 42.349669]
- **Blandford Mall:** (552.9, 214.9) [-71.100772, 42.348067]; (559.3, 104.8) [-71.100694, 42.349057]; (570, 132.3) [-71.100564, 42.348810]; (571.7, 119.2) [-71.100543, 42.348928]
- **aisle 812764511:** (745.4, 611.9) [-71.098429, 42.344497]; (745.8, 609.3) [-71.098425, 42.344520]; (772, 566.4) [-71.098106, 42.344906]; (778.5, 575.9) [-71.098027, 42.344821]
- **aisle 29078290:** (1081.1, 462.4) [-71.094344, 42.345841]; (1109.4, 427.2) [-71.094000, 42.346158]; (1137.4, 393) [-71.093659, 42.346466]; (1158.9, 373.2) [-71.093398, 42.346644]
- **drive 85465462:** (-1327.7, -409.5) [-71.123656, 42.353683]; (-1323.2, -437.4) [-71.123602, 42.353934]; (-1286.1, -431.3) [-71.123150, 42.353879]
- **aisle 468824577:** (-122.9, -9.2) [-71.108996, 42.350083]; (-97.9, -5) [-71.108691, 42.350045]; (-73.1, -0.8) [-71.108390, 42.350007]
- **aisle 566649592:** (735, 529.5) [-71.098556, 42.345238]; (761.9, 557.8) [-71.098229, 42.344983]; (768.6, 549) [-71.098147, 42.345063]
- **Public Alley 908:** (1359.2, -4.4) [-71.090960, 42.350040]; (1402.5, -18) [-71.090433, 42.350162]; (1449.7, -34.2) [-71.089859, 42.350308]
- **lane 8649986:** (-747.5, -406.2) [-71.116596, 42.353653]; (-709.2, -378) [-71.116130, 42.353399]
- **lane 468829405:** (-838.9, -391.6) [-71.117708, 42.353522]; (-835, -381.8) [-71.117661, 42.353434]
- **drive 242377201:** (-213.7, -175.8) [-71.110100, 42.351581]; (-187.9, -171.7) [-71.109787, 42.351544]
- **Granby Street:** (331.3, -90.9) [-71.103468, 42.350817]; (331.3, -90.9) [-71.103468, 42.350817]
- **Private Alley 911:** (410.4, -8.6) [-71.102506, 42.350077]; (791.9, 51.4) [-71.097864, 42.349538]
- **Private Alley 924:** (333.4, 266.2) [-71.103443, 42.347606]; (380.2, 247.2) [-71.102873, 42.347777]
- **drive 8649426:** (110.3, 461.7) [-71.106158, 42.345848]; (124.9, 504.3) [-71.105980, 42.345465]
- **drive 8649584:** (170.8, 439.5) [-71.105422, 42.346047]; (183.3, 482.5) [-71.105269, 42.345661]
- **Private Alley 938:** (988.7, 475.2) [-71.095469, 42.345726]; (994.8, 480.5) [-71.095395, 42.345679]
- **aisle 695763076:** (1360.5, 283) [-71.090944, 42.347455]; (1452.3, 283) [-71.089827, 42.347455]
- **drive 734749751:** (-1451.2, -422.2) [-71.125159, 42.353797]
- **aisle 719639682:** (-1469.4, -443.1) [-71.125381, 42.353985]
- **aisle 8650181:** (-1016, -197.2) [-71.119863, 42.351773]
- **aisle 85465446:** (-1295.1, -375.5) [-71.123260, 42.353377]
- **aisle 85465455:** (-1290.8, -403.4) [-71.123207, 42.353628]
- **aisle 85465443:** (-1332.3, -381.3) [-71.123712, 42.353429]
- **drive 832255483:** (-792, -343.5) [-71.117138, 42.353089]
- **aisle 571644475:** (-746.9, -306.3) [-71.116589, 42.352755]
- **drive 801047829:** (-240.9, -184.4) [-71.110431, 42.351658]
- **drive 776898610:** (-209.2, -76.7) [-71.110046, 42.350690]
- **drive 566874647:** (-481.3, -65.7) [-71.113357, 42.350591]
- **drive 8815202:** (-615, -83.3) [-71.114984, 42.350749]
- **Public Alley 902:** (910, 73) [-71.096426, 42.349343]
- **Hinsdale Mall:** (383, 81.3) [-71.102839, 42.349269]
- **aisle 566649610:** (455.8, 329.2) [-71.101953, 42.347039]
- **aisle 327668382:** (547.6, 331.6) [-71.100836, 42.347018]
- **Babbitt Street:** (171.1, 74.8) [-71.105418, 42.349327]
- **alley 8815386:** (101.2, 252.6) [-71.106269, 42.347728]
- **aisle 327664916:** (367.9, 371.3) [-71.103023, 42.346661]
- **aisle 816366941:** (443.6, 465.8) [-71.102102, 42.345811]
- **drive 1368519182:** (462.6, 483.8) [-71.101871, 42.345649]
- **drive 1069825957:** (478.9, 496.7) [-71.101672, 42.345533]
- **alley 8646176:** (294.4, 477.6) [-71.103918, 42.345705]
- **aisle 566649588:** (843.6, 563.1) [-71.097234, 42.344936]
- **aisle 822899091:** (610, 484.3) [-71.100077, 42.345644]
- **drive 618227767:** (1016.1, 542.3) [-71.095135, 42.345123]
- **aisle 566649584:** (963, 468.5) [-71.095781, 42.345787]
- **aisle 814020178:** (1054.5, 495.6) [-71.094668, 42.345543]
- **aisle 1030307330:** (1031.3, 466.6) [-71.094950, 42.345804]
- **drive 822618769:** (994.1, 211.8) [-71.095403, 42.348095]
- **aisle 566654460:** (1483.4, 178.7) [-71.089449, 42.348393]
- **alley 8648052:** (259.2, 402.7) [-71.104346, 42.346378]

## A6. Single things near service roads and campus paths (MAP)

- **Docks:** (-11, -350) [-71.107634, 42.353148] red; (-18, -351) [-71.107719, 42.353157] red; (-27, -351) [-71.107829, 42.353157] red; (-34, -352) [-71.107914, 42.353166] red; (-4, -354) [-71.107549, 42.353184] red; (-40, -356) [-71.107987, 42.353202] red; (-64, -130) [-71.108279, 42.351169]; (-809, -306) [-71.117345, 42.352752]; (50, -495) [-71.106892, 42.354452]; (548, 140) [-71.100832, 42.348741] grey
- **Garage mouths:** (-1239, -396) [-71.122577, 42.353561]; (1410, 206) [-71.090342, 42.348147]; (1500, -161) [-71.089247, 42.351448]; (183, -498) [-71.105273, 42.354478] 6'4"; (187, -501) [-71.105224, 42.354505] 6'4"; (192, -505) [-71.105164, 42.354541] 6'4"; (256, -555) [-71.104385, 42.354991] 7'0"; (295, 552) [-71.103910, 42.345036] 8'2"; (444, 442) [-71.102097, 42.346025]; (447, 444) [-71.102061, 42.346007]; (448, 432) [-71.102048, 42.346115]; (451, 447) [-71.102012, 42.345980]; (452, 448) [-71.102000, 42.345971]; (456, 421) [-71.101951, 42.346214]; (462, 526) [-71.101878, 42.345269] 6'4"; (468, 530) [-71.101805, 42.345233]; (483, 473) [-71.101622, 42.345746]; (486, 506) [-71.101586, 42.345449]; (531, 319) [-71.101038, 42.347131] 8'2"; (669, 308) [-71.099359, 42.347230]; (677, 68) [-71.099262, 42.349388]; (680, 68) [-71.099225, 42.349388]; (687, 59) [-71.099140, 42.349469]; (696, 60) [-71.099031, 42.349460]; (742, 68) [-71.098471, 42.349388]; (751, 69) [-71.098361, 42.349379]; (837, 287) [-71.097315, 42.347419]; (886, 304) [-71.096718, 42.347266]; (994, 210) [-71.095404, 42.348111]
- **Height bars:** (-146, -171) [-71.109277, 42.351538] 12'0"; (1265, -30) [-71.092106, 42.350270] 10'6"; (1337, -115) [-71.091230, 42.351034] 12'0"
- **Yellow bumps:** (1482, -161) [-71.089466, 42.351448] yellow; (1546, -184) [-71.088687, 42.351655] yellow; (591, 13) [-71.100308, 42.349883] yellow
- **Skips:** (-1238, -145) [-71.122565, 42.351304]; (28, -476) [-71.107159, 42.354281]; (314, -480) [-71.103679, 42.354317]; (48, -491) [-71.106916, 42.354416]
- **Barrier arms (shape only):** (-105, -4) [-71.108778, 42.350036]; (-111, -5) [-71.108851, 42.350045]; (-135, -160) [-71.109143, 42.351439]; (-209, -83) [-71.110043, 42.350746]; (-660, -189) [-71.115531, 42.351700]; (-765, -335) [-71.116809, 42.353013]; (184, -493) [-71.105261, 42.354434]; (189, -496) [-71.105200, 42.354460]; (259, -89) [-71.104348, 42.350800]; (261, -79) [-71.104324, 42.350710]; (267, -84) [-71.104251, 42.350755]; (272, -527) [-71.104190, 42.354739]; (820, 93) [-71.097522, 42.349164]
- **Swing gate:** (-1310, -152) [-71.123441, 42.351367]
- **Chains:** (389, -542) [-71.102766, 42.354874]; (735, 155) [-71.098556, 42.348606]
- **Bollards:** (-393, 485) [-71.112282, 42.345638]; (67, -105) [-71.106685, 42.350944]; (67, -107) [-71.106685, 42.350962]; (68, -115) [-71.106673, 42.351034]; (69, -117) [-71.106660, 42.351052]; (994, 212) [-71.095404, 42.348093]
- **Cabinets:** (-819, 486) [-71.117466, 42.345629]; (1344, 412) [-71.091145, 42.346295]
- **Masts:** (775, 342) [-71.098069, 42.346924]; (817, 461) [-71.097558, 42.345854]; (878, 450) [-71.096816, 42.345953]; (940, 391) [-71.096061, 42.346484]
- **Cover:** (-58, -155) [-71.108206, 42.351394]
- **Hydrants:** (-1157, 442) [-71.121579, 42.346025]; (-1213, 596) [-71.122261, 42.344640]; (-157, -61) [-71.109410, 42.350549]; (-248, -80) [-71.110518, 42.350719]; (1447, -143) [-71.089892, 42.351286] yellow; (207, -493) [-71.104981, 42.354434] red; (278, -457) [-71.104117, 42.354110]; (736, 88) [-71.098544, 42.349209]
- **Racks (places):** (-1014, -197) [-71.119839, 42.351772] 8; (-424, -445) [-71.112660, 42.354002] 4 silver; (-50, -70) [-71.108108, 42.350630] 14; (-60, -436) [-71.108230, 42.353921] 28; (-604, -145) [-71.114850, 42.351304] 7; (-65, -45) [-71.108291, 42.350405] 6; (-74, -76) [-71.108400, 42.350683] 56; (-80, -48) [-71.108474, 42.350432] 6; (-94, -49) [-71.108644, 42.350441] 10; (210, -534) [-71.104945, 42.354802] 3; (361, -648) [-71.103107, 42.355827] 10; (422, -19) [-71.102365, 42.350171] 8; (429, -3) [-71.102280, 42.350027] 14; (502, 598) [-71.101391, 42.344622] 2 black; (504, -550) [-71.101367, 42.354946] 40; (506, 594) [-71.101343, 42.344658] 2 black; (509, 590) [-71.101306, 42.344694] 2 black; (556, 269) [-71.100734, 42.347581] 14; (568, 131) [-71.100588, 42.348822] 20 black; (581, -599) [-71.100430, 42.355387] 16; (646, -599) [-71.099639, 42.355387] 12; (666, 66) [-71.099396, 42.349406] 20; (75, 58) [-71.106587, 42.349478] 14; (760, 90) [-71.098252, 42.349191] 6; (89, -475) [-71.106417, 42.354272] 8; (901, -635) [-71.096536, 42.355710] 2; (908, -638) [-71.096451, 42.355737] 2
- **Bins:** (-1108, 255) [-71.120983, 42.347707] black metal; (-1158, 448) [-71.121591, 42.345971]; (-126, -65) [-71.109033, 42.350585]; (-1311, 484) [-71.123453, 42.345647]; (-137, -216) [-71.109167, 42.351943]; (-161, -78) [-71.109459, 42.350701]; (-17, 453) [-71.107707, 42.345926]; (-209, -86) [-71.110043, 42.350773]; (-444, -449) [-71.112903, 42.354038]; (-578, 201) [-71.114534, 42.348192]; (-584, 268) [-71.114607, 42.347590]; (-726, 241) [-71.116335, 42.347833]; (-74, -75) [-71.108400, 42.350674]; (-758, 394) [-71.116724, 42.346457]; (-790, 472) [-71.117113, 42.345755]; (-791, 474) [-71.117126, 42.345737]; (-80, -78) [-71.108474, 42.350701]; (-804, 399) [-71.117284, 42.346412]; (-804, 399) [-71.117284, 42.346412]; (1332, 476) [-71.091291, 42.345719] black metal; (134, 231) [-71.105869, 42.347923]; (1347, 419) [-71.091109, 42.346232]; (1455, -232) [-71.089794, 42.352086]; (246, 536) [-71.104506, 42.345179]; (420, -4) [-71.102389, 42.350036]; (526, -586) [-71.101099, 42.355270]; (596, 136) [-71.100247, 42.348777]; (734, 87) [-71.098568, 42.349218]; (813, 98) [-71.097607, 42.349119]; (865, -610) [-71.096974, 42.355486]
- **Recycling bins:** (-125, -65) [-71.109021, 42.350585]; (-2, -373) [-71.107524, 42.353354] black metal; (-421, -442) [-71.112623, 42.353975] black metal; (-576, 200) [-71.114509, 42.348201]; (-724, 240) [-71.116310, 42.347842]; (-758, 393) [-71.116724, 42.346466]; (-80, -78) [-71.108474, 42.350701]; (135, 232) [-71.105857, 42.347914]; (420, -4) [-71.102389, 42.350036]; (526, -586) [-71.101099, 42.355270]; (646, 73) [-71.099639, 42.349343]; (654, 74) [-71.099542, 42.349334]; (733, 87) [-71.098580, 42.349218]; (773, 92) [-71.098094, 42.349173]; (815, 99) [-71.097582, 42.349110]
- **Fountains:** (-92, -140) [-71.108620, 42.351259]; (435, 93) [-71.102207, 42.349164]
- **Art:** (-82, -102) [-71.108498, 42.350917]; (-891, -188) [-71.118342, 42.351691] bronze; (113, -129) [-71.106125, 42.351160] steel; (1352, 414) [-71.091048, 42.346277] bronze; (253, -118) [-71.104421, 42.351061] bronze; (394, -531) [-71.102706, 42.354775]; (592, 128) [-71.100296, 42.348849] metal; (942, 439) [-71.096037, 42.346052] bronze; (970, 428) [-71.095696, 42.346151] bronze
- **Benches, gates, taps, lamps of the map and all 170 walls and fences** with their lines are in `service_placed.json` (`nodes`, `barriers`).

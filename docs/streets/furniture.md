# Street furniture and small street life, over the whole map

Study only; nothing in the game was changed, built or run. Written 2026-12-22.

**Marks.** READ = a document or an open data table says so. LOOK = seen in a photo, date given. MAP = OpenStreetMap, extract of
2026-12-22. ESTIMATE = my judgement. NOT RESOLVED = not settled, do not guess. Links are in section 5, as [B1], [P1] and so on.
World frame of the game: x east, z south, metres. "Kerb distance" = from the kerb face to the CENTRE of the piece unless said.
All colours are daylight values chosen by eye from photos (ESTIMATE) unless marked. No lettering, badge or maker's name on
anything: where the real piece carries some, build it "blank". New pay meters, signs, lamps and control cabinets are in
`poles_signs.md` (its sections 1.3 and 1.4); this file only counts them.

## 0. The eight things that matter most

1. **Hydrants are black with a yellow top, not yellow.** Every Boston hydrant I could see in seven places is a black barrel with
   a yellow bonnet and yellow flange ring (LOOK 2022 to 2026 [P1]-[P7]; at 910 Comm Ave snow hides the foot). The game paints the whole thing yellow. The old survey line
   ("yellow fire hydrant") and the map tag (`colour=yellow`) both describe the top.
2. **Real positions exist and are free to use.** 203 hydrants [D1], 46 compactor bins [D2], 1,425 metered bays [D3] and 22 bike-share stations
   [D4] [D5] come from public tables; 351 benches, 125 bike racks, 74 bins, 45 bus stops and 19 letter boxes from OpenStreetMap. The game scatters
   its hydrants, bins, racks and letter boxes by chance: the middle distance from a real hydrant to the nearest one of ours is 38 m.
3. **Benches: the game has 4, the map has 351,** 130 of them on Commonwealth Avenue.
4. **The bin of the avenue is a pair of big dark solar compactors, side by side,** 1.27 m wide and 1.26 m tall together, about every 40-75 m on the campus north
   side. The game draws 362 small square bins and 207 bright blue ones.
5. **No bus stop has a shelter, bench or bin.** 13 stops on the avenue have a shelter (MAP). Our own rule keeps everything 13 m away from stops.
6. **The low black rail round the planted tree beds** (posts with ball tops) lines the north kerb at every bed I saw from x 137 to x 507, and again west of the bridge. We have none.
7. **Bike racks: two kinds.** City pavements have a black post with a ring; BU frontages have black hoops. We draw hoops only, in two shapes, one of them grey.
8. **Only 2 of 22 bike-share stations are built, and neither stands at a real one.**

## 1. Table of parts

### 1.1 Fixed small pieces at the kerb

| Part | Size (m) | Colour | Number or spacing | Place | Source |
|---|---|---|---|---|---|
| **Hydrant, Boston** | about 0.85 to the top nut; barrel 0.20 across; bonnet flange 0.30 across at 0.62; ground flange 0.32 across at 0.12-0.15 with 8 bolts; two hose caps 0.12 across at the sides and one larger cap 0.17 across facing the street, centres at 0.47 | barrel, caps, chains black `#212025`; bonnet and its flange yellow `#D99F06`, sun-faded `#E6D24A`; top nut or weather cap grey `#8E9296`; bolts rust `#7A4A2C` | 203 in the map: Comm Ave 46, Beacon 18, Bay State 15, Boylston 9, St Mary's 7, Park Drive 7. On Comm Ave one per about 90-110 m on EACH side, the two sides staggered | centre 0.6-0.9 from the kerb face in the photos; larger cap toward the road; positions in section 4 | colour LOOK [P1]-[P7]; positions READ [D1]; 3 outlets MAP; sizes ESTIMATE |
| Hydrant, Brookline | same body | **all black** `#1E2022` | not in the city table | St Mary's St (46, 403), Beacon (157, 373) | MAP, two tags only; the rest of Brookline NOT RESOLVED |
| Hydrant, Cambridge | same body | silver `#B9BDC0` with blue bonnet `#2A5CA8` at (178, -548); red `#B3282D` at (207, -494) | few in view | north bank | MAP |
| **Compactor pair** (rubbish + recycling) | each unit 0.635 wide, 0.68 deep, 1.264 tall; pair 1.27 wide; handle at 1.09; rounded front and back top edges, dark solar panel let into the top; pull-down hopper at the top, pale foot pedal bar at the bottom, small square lock plate mid-left | body warm dark grey `#48454A`; edges and frame black `#1B1C1E`; recycling hopper plate blue `#1F4694`, rubbish hopper plate black; handle and pedal pale grey `#C9CCCE`; side panel a plain poster face (blank, use two or three flat colours) | city list of 2016 has 46 in the map; MAP has about 20 pairs on Comm Ave, one per about 40-75 m from x -65 to x 860 | on the brick strip behind the lamp line, back to the kerb zone, front to the walkers; centre 1.5-2.4 from the kerb; next to a lamp or a crossing | size READ [B1] [B2]; look LOOK 2026-11-12 (137, -12) [P8], 2026-11-17 (463, 43) [P9], 2024-03-15 (351, 24) [P10]; positions MAP, READ [D2] |
| Compactor, single or pair with poster sides, west end | same | all black-grey `#2A2C30` | one about every 80-100 m | (-981, -190), (-1040, -201), (-1200, -193) on the brick strip | LOOK 2025-09, 2025-04, 2025-12 [P11] [P12] [P13] |
| Older decorated bin | about 0.65 x 0.65 x 1.15 | dark rim, bright painted sides (use flat teal `#3FA0A8`) | one seen | near Carlton stop, south side | LOOK 2023-09 [P14]; ESTIMATE |
| Brookline litter bin | NOT RESOLVED | NOT RESOLVED | (-1325, -212), (-1202, -188), (-1188, -187), (-1119, -177) | south side | MAP |
| **Letter box** | about 0.53 wide, 0.52 deep, 1.25 tall; barrel-rounded top; four short feet; pull handle under the curve | deep blue `#1F3A73`, rubbed edges lighter; feet same blue; no emblem | 19 in the map, 4 on Comm Ave | beside a corner, about 1.2 from the kerb; list in section 4; also seen at (52, 14) and at x about 560 north side | LOOK 2026-11-17 [P15], 2023-09 [P16] [P17]; positions MAP; size ESTIMATE |
| Relay box beside it | same form, slightly larger, no slot | olive green-brown `#5B5C48` | one seen beside a blue box | corner opposite Granby, x about 196, z about 40 | LOOK 2023-09 [P17] |
| Paper boxes | about 0.45 x 0.40 x 1.15 on a post or pedestal | plain colours | MAP has none in the whole map; none seen in about 300 city photos of 2023-2026 | **leave out**, or at most one group. East of Charlesgate they are banned (READ, court record 2004 [B3]) | MAP, LOOK |
| Bollard, city standard | 0.10 thick, about 0.9-1.0 tall; 0.9 clear between two, never more than 1.2 | black `#1A1B1D` | rare on this campus | path mouths | READ [B4] ; height ESTIMATE |
| Bollard, granite, Marsh Plaza | 0.30-0.35 square, tapering, pyramid top, 0.8-0.9 tall | grey-pink granite `#B7ABA0` | about 30, one per 2-2.5 | south edge of Marsh Plaza | LOOK 2023-09 [P18]; survey |
| Bollard, fluted with ball top | 0.20 thick, ball 0.23, ring at the neck and foot, 1.05 tall | very dark green `#1F2E2B` | row of 6 or more, about 1.6 apart | Lansdowne at Ipswich (1054, 316); green kind also at (1024, 368) | LOOK 2025-12 [P19], 2025-11 [P20]; sizes ESTIMATE |
| Bollard, clock garden | 0.24 thick, stepped top like a hydrant bonnet, about 1.0 tall, joined by a hanging chain | dark green `#1D4A3C` with gold rings and cap `#B9893A`; chain black | 4 round the street clock | (243, 5) north side | LOOK 2026-11-12 [P21] |
| Post and chain | posts 0.07 thick, 0.95 tall, 2-2.5 apart, chain sagging 0.15 | black | seen along a tree strip | Jersey St (737, 432) | LOOK 2025-11 [P22] |
| **Post-and-ring bike rack** (city pavements) | post 0.060 thick, 0.84-0.91 tall; ring 0.42 across outside, tube 0.038, centre at about 0.62; ring in line with the kerb | black powder coat `#17181A`, scuffed on the ring | 2 bikes each; groups of 3-4; 2.4 between posts (1.9 least) in line with the kerb | 0.61 from the kerb face (0.46 least); 1.5-1.8 from hydrants and ramps; 1.2-1.5 from bus stops; 0.9-1.2 from lamps, bins, pits | READ [B5] [B6] [B7]; ring size READ from a seller's sheet [B8]; LOOK Van Ness 2026-12-09 [P23] |
| **Hoop bike rack** (BU frontages, planted kerb beds) | 0.40-0.45 wide, 0.90 tall, tube 0.06, round top, straight legs; no plates, set in the brick | black `#17181A` | groups of 2-4, about 1.0-1.2 apart when side by side; MAP: one group per 30-60 m on the north side from x -64 to 790 | in the brick bay between two tree beds, across the kerb line rather than along it | LOOK 2024-03 (351, 24) [P10], 2026-11-19 (790, 96) [P24], 2025-09 (-981, -190) [P11]; positions MAP |
| Long rack runs | hoops as above | black | 24-56 places at the big halls; 32 at (-560, -152); 15 at (188, -2) | plazas | MAP, survey |

### 1.2 Seats, planting guards and railings

| Part | Size (m) | Colour | Number or spacing | Place | Source |
|---|---|---|---|---|---|
| **Avenue bench A, slats on scrolled iron ends** | 1.8-2.4 long; seat 0.445 high, whole 0.83 high, 0.61 deep; about 5 slats in the seat and 5 in the back, each 60-70 mm with 12 mm gaps; scroll arm at each end; long ones have a third frame in the middle and a rod under the seat | iron black `#1B1C1E`; slats weathered `#6E6258` to grey `#8B8580`, reddish when newer `#7B5548` | MAP 130 benches on Comm Ave; north kerb x -47 to 269 one per 15-20 m | in a small brick bay cut into the tree bed, back to the road (campus); or on the brick strip, back to the kerb (west of the bridge) | size READ [B4]; LOOK 2026-11-12 (180, -6) [P1], 2025-12 (-1200, -193) [P13], 2025-09 [P11] |
| Bench B, all grey | same form, slats and ends one colour | dark blue-grey `#4B5054` | pairs back to back round a tree pit | (705, 119), south side Kenmore end | LOOK 2026-03 [P25] |
| Bench C, garden bench | 1.5-1.8 long, square timber legs, flat arms, vertical back slats | bleached teak `#BDB1A0` | groups of 3-5 round a small court | (194, 36), corner opposite Granby; also x 180-200 | LOOK 2025-09 [P26], 2023-09 [P27] |
| Bench D, backless on iron legs | 1.5 long, 0.45 high | slats `#6E6258`, iron black | rows | Blandford lawn, south side about x 610; GSU plaza | LOOK 2026-03 [P28]; survey |
| Bench E, backless slats on stone blocks | 2.4 long, 0.45 high, blocks 0.35 wide; a short back section on part of it | slats `#5B4B40`, blocks grey `#A9A8A4` | three in a row | 890 Comm Ave front, about x -800 south side | LOOK 2022-03-01 [P29] |
| Bench F, granite slab | slab 0.45-0.5 wide, 0.30 thick, round nosed end, on granite kerb of the bed | speckled `#B9B6B0` | at the bed ends | north side x 640-665 | LOOK 2026-11-19 (662, 75), 2025-09 (643, 72) [P30] [P31] |
| **Tree-bed rail** | posts 0.04 square, 0.45-0.50 tall above the granite edge, ball 0.06 on each, one top rail 0.03 thick (a second low rail in the older ones), posts about 1.0 apart | black `#15161A` | on the road side of most planted beds, sometimes the ends too | north side, seen at x 137, 180, 243, 271, 463 and 507; also 881 and 910 Comm Ave west of the bridge | LOOK 2026-11 [P8] [P1] [P21] [P32] [P9] [P44]; 2022-03-01 [P4] [P33]; sizes ESTIMATE. Which beds have none: NOT RESOLVED |
| Granite edge of the bed | 0.15-0.20 wide, 0.12-0.18 high, rounded corners | light grey `#B5B7B6` | round each planted bed | same | LOOK, same photos (see also the ground study) |
| Back Bay tree guard | four corner posts with ball tops and thin pickets, about 0.75 tall, 1.0 x 1.2 | black | one round a lamp or tree | Marlborough (1374, 31) | LOOK 2026-11-10 [P34] |
| Area railings, Back Bay fronts | pickets 0.02 at 0.12, 0.9-1.1 tall, on a stone kerb | black | nearly unbroken | east of x 1100, Bay State row | survey |
| Shop ramp and stair rails | tube 0.04, two rails, 0.9 tall | black `#1C1D1F` | at 830-845 Comm Ave | south side | LOOK 2022-03-01 [P35] |
| Planters by shop doors | rusted steel box 0.6 wide, 0.8 tall, 1.5-2.5 long; zinc tub 0.45 wide; low brick planter walls at GSU 0.46 high | rust `#5A3427`, zinc `#9A9D9C`, green `#48603A` | some shops | Van Ness (605, 573); south side about x 150 (white wooden crates and pots) | LOOK 2026-12-09 [P23], 2023-09 [P36] |
| Pavement sign (A-board) | 0.6 wide, 1.0 tall | white, black or red frame, **blank** | about one per three shops | shop side of the walkway, not at the kerb | LOOK [P23] [P11]; share ESTIMATE |

### 1.3 Bus stops, bike share, city panels

| Part | Size (m) | Colour | Number or spacing | Place | Source |
|---|---|---|---|---|---|
| **Bus shelter, standard** | 1.52 wide (READ); about 4.0 long and 2.6 high (ESTIMATE); round posts 0.09, clear glass panes held by round clamps, thin flat roof with a dark edge 0.20 deep overhanging about 0.25; one end is a poster case 1.3 wide, 2.0 tall; two-place seat 0.45 high | posts pale silver `#B9BBBB`; roof and edge black `#15171A`; poster case black frame, plain lit face (blank); seat dark red `#8E3A3E` | 13 stops on Comm Ave, list in section 4 | on a boarding island the long side runs along the kerb, about 1.5 from it; at a normal stop near the front of the stop | width READ [B4]; look LOOK 2018-12-29 [P37], 2023-09 [P16] [P14]; Lansdowne (1054, 316) 2025-12 [P19] |
| Bus shelter, narrow | 1.22 wide, one oval | same | not seen here | narrow walks | READ [B4]; use here NOT RESOLVED |
| Shelter with green frame | as standard | green | one, glass roof | (973, 120) | MAP |
| At a stop | bench at the back of the pavement facing the road; bin near the front of the stop, 0.9 from the bench; landing space 1.5 along the kerb by 2.4 deep kept empty; 3.0 from a hydrant | | 23 of 45 mapped stops have a bench, 15 a bin | | READ [B4]; MAP |
| **Bike-share station** | plates 3.05 long by 0.91 wide, four docks to a plate, so **0.76 from dock to dock**; docks 0.8 tall; with bikes 1.8 deep; pay post 2.0 tall, 3.4 with its solar panel; map and poster panel about 1.8-2.0 tall, 0.8-1.0 wide; 19 docks in one row = 15.9 long, two-sided = 7.9 long | docks grey `#85878A`, plate `#6C7073`; **bikes blue** `#1F8ED2` with white, blue and orange plates; as built and looked at: `refs/survey/bike-share.md` | 22 stations, 11 to 53 docks; list in section 4 | 0.61 from the kerb beside parked cars, else at the kerb; bikes point to the walkers | READ [B7] [B9] [B10] [D4]; LOOK 2026-10-06 Boylston (858, 592) [P38]; bike colour MAP says blue, shade ESTIMATE |
| City panel, free standing | about 1.35 wide, 2.7 tall, 0.25 thick, on a narrower foot | black frame, pale lit face (blank) | seen at 890 Comm Ave and (-1351, -217); green kind (dark green `#123B33`) at the second | brick strip, face across the walk | LOOK 2022-03-01 [P29], 2026-11-20 [P39]; sizes ESTIMATE |
| Campus pillar (no map on it) | about 0.6 square, 3.3 tall, granite foot | red `#B5202A` panels, five rows, silver strips; one side a picture; **no real name** | 8 places, `src/furniture/campus_maps.js` | beside the map table | LOOK [P28] [P33]; sizes ESTIMATE; refs/survey/campus-maps.md |
| Campus map table | slab 1.35 x 0.86 tilted 25 deg, 0.74 to 1.10 high, on a box 0.75 x 0.45 | red `#B5202A`, our own map | 9 places, same file | reader looks away from the road | LOOK [P28] [P33]; sizes ESTIMATE |

### 1.4 Vehicles and small wheels at the kerb

| Part | Size (m) | Colour | Number or spacing | Place | Source |
|---|---|---|---|---|---|
| Marked bay | meters stand 5.9 / 6.4 / **7.6 middle** / 9.0 apart | | 1,425 metered bays: Comm Ave 426, Beacon 200, Bay State 175, Newbury extension 128, Boylston 58, Brookline Ave 54, Van Ness 50, Ipswich 41, Gardner 40, Ashford 36, Silber 31, Granby 30, Deerfield 28, Malvern 25 | both kerbs, all main side streets | READ [D3] |
| Pay machines | see `poles_signs.md` 1.4 | black | city total 500-700 for about 4,600 bays, so about one per 7-8 bays, about 55-75 m of kerb | beside the kerb, about 0.45-0.6 from the face | READ [B11] [B12]; spacing ESTIMATE from those numbers |
| Parked cars | as in `traffic-sim.js` TYPES | mostly black, white, grey, silver; a dark blue or red one in six | nearly every bay full by day | 0.15-0.30 from the kerb, wheels turned a little, 0.6-1.5 between bumpers | LOOK, several dozen city photos 2023-2026; gaps and shares ESTIMATE |
| Work vans | 5.6 x 2.0 x 2.5, roof rack with ladders on some; small van 4.7 x 1.7 x 1.85 | white, a few silver; **no lettering** | about 1 parked vehicle in 10-12 in weekday photos; pickups about 1 in 8 | anywhere | LOOK 2026-11 (243, 5), (271, 11), (-1138, -321) [P21] [P32] [P40]; shares ESTIMATE |
| Small towed compressor or trailer | 3.0 x 1.5 x 1.5 | yellow and grey | one seen | (-960, -186) | LOOK 2025-09 [P41] |
| Private e-scooter | 1.1 long, 0.5 wide bar, 1.15 tall | black | 1 or 2 at every busy rack on campus | at hoops with the bikes | LOOK 2026-11-12 (243, 5) [P21] |
| E-bike with rack | as a bike, thicker down tube, mudguards | off-white, black | 1 bike in 8 | posts and racks | LOOK 2026-11-17 [P15]; share ESTIMATE |
| Delivery moped | 1.8 x 0.7 x 1.1 plus a 0.45 cube box | black or red, box plain | 1-4 outside busy food shops, evening | corner clear zones | that couriers use them: READ [B13]; number and place ESTIMATE |
| Shared e-scooters | none | | | **leave out** | no city scheme found; NOT RESOLVED as READ |
| Bikes left on posts and rails | | | 1 post in 10 on campus | sign posts, stair rails | LOOK [P15] [P42]; share ESTIMATE |

### 1.5 Bins in alleys, café places, works

| Part | Size (m) | Colour | Number or spacing | Place | Source |
|---|---|---|---|---|---|
| **Two-yard skip** | 1.60 long, 0.91 wide, 1.27 high: the largest allowed on a public way or alley; sloped front lip, black plastic or steel lid, four small wheels, side pockets for the lift forks | blue `#123F6E` with rust and dents, also green `#2F4F3A`, **blank** | about one per 3-5 buildings in the alleys (ESTIMATE); MAP has one, at (-1238, -145) | alleys behind Bay State, Beacon, Newbury, Buswell; against the back wall, long side to the wall | size READ [B14]; LOOK 2026-10-08 (1363, 210) [P43] |
| **Wheeled cart** | 0.24 m3 kind: 0.60 wide, 0.75 deep, 1.10 tall, two wheels at the back, hinged lid | recycling blue `#2E62A8`; rubbish dark grey `#3A3D40` or green `#2F4A38` | barrels must hold 35-96 gallons; two or three per rear door (ESTIMATE) | alleys; at the kerb on collection morning; three blue ones at (690, 118) | rule READ [B15]; LOOK 2026-03 [P25]; size ESTIMATE |
| Table and chairs | table 0.60-0.75 square, 0.74 high; chair seat 0.45 | black or dark metal | 21 seating places in the map | (333, -2) Granby; (82, -40) GSU; (-1256, -251); Van Ness (568-598, 555-565), (910, 439); Lansdowne (732-784, 322-357); (1327, 176); (1430, 167); (1558, 201) | MAP; sizes ESTIMATE |
| Dining platform in the parking lane | up to 9.75 long, about 2 wide (ESTIMATE); barrier blocks at least 1.22 long, 0.81-0.91 high, 0.46 deep on three sides, 1.2 gap between two platforms; reflecting strips; never black | concrete `#B9B6AE` or white plastic, wood boards or planters on top; umbrellas green `#2F5E45` | **May 1 to Nov 15 only**: none in winter | south side Kenmore to Charlesgate W (survey, 2026-09) | READ [B16] [B17]; survey LOOK |
| Pavement café fence | light posts and rails or planters, lowest bar under 0.69, not fixed into the paving; at least 1.5 m of free walk | black | round the tables | 3.0 from hydrants, 0.9 from trees and lamps | READ [B16] |
| Traffic cone | 0.71 tall, 0.36 square black base, white bands 0.15 and 0.10 | orange-red `#E8432A`, white `#E9E6E0`, dirty | groups of 3-5 where work goes on | (-981, -190) on the lane island | LOOK 2025-09 [P11]; sizes ESTIMATE |
| **Works drum** | at least 0.91 tall and 0.46 wide, stripes 0.10-0.15, top stripe orange, at least two orange and two white; black rubber ring foot 0.70 wide | orange `#E4501E`, white `#E6E6E2` | every 3-6 at a works edge | works only | READ [B18]; LOOK 2018-12-29 [P37] |
| Slim channel post | 0.10 thick, 1.07 tall, eight-sided rubber foot 0.40, loop on top, two white bands near the top | orange-red `#D9502E` | in twos and threes | Jersey (737, 432); Beacon crossing (335, 322); (1319, 211) | LOOK 2025-11, 2025-08, 2026-10 [P22] |
| Works fence panel | 1.83 or 2.44 tall, 3.05 or 3.66 long, mesh on a tube frame 0.04, flat feet 0.40 x 0.90 with sandbags, green or black cloth on many | tube `#A6ABAE`, cloth `#1F3A2E` | only at real works | Charlesgate / Bowker overpass works (photos of Dec 2025 to Dec 2026 exist in Commons, not viewed) | panel READ from hirers' sheets [B19]; place READ from photo titles only |
| Concrete barrier | 0.81 high, 0.60 wide at the foot, 0.15 at the top, 3.0 long | `#B7B3AA`, stained foot | at works and dining places | Warren Towers: one on the avenue (`tools/closeup/warren_works.py`) | height READ [B16]; rest ESTIMATE |

Rule of the project (owner, 27 December 2026): Warren Towers is shown as the building site it is today, with scaffold, net, fence,
covered walkway and works pieces (`tools/closeup/warren_works.py`, `refs/survey/warren-today.md`). Everything else is shown finished:
works pieces at two or three places only: Charlesgate overpass, one short trench on a side street, a few cones by the west lane islands.

### 1.6 Where a piece stands (use these numbers for placing)

- Nothing in the furniture strip closer than **0.46 from the kerb FACE to the piece's near side** [B4]. So centre = 0.46 + half its depth:
  hydrant 0.62, hoop or ring post 0.61, single bin 0.80, letter box 0.75, bench 0.80.
- Strip 1.2-1.8 deep; walkers' way at least 1.5 clear, 2.4 on busy blocks [B4].
- Clear space: hydrant 1.5 to seats, bins and racks, 3.0 to café places and shelters; bench 0.9 each side; bin 0.46 all round, 0.3 from
  covers and pits, 0.9 from other pieces; bike-share 1.5 from hydrants, 1.2 from ramps, 0.9 from drives [B4] [B7] [B16].
- Measured kerb distance of the mapped points (middle value, map error a couple of metres): hydrants 1.6, letter boxes 1.25, bins 1.6-2.4,
  recycling 1.8, benches 2.4-2.6, racks 2.1-2.7, bus stop posts 1.4 (MAP).
- Order from kerb to wall on the campus north side: granite kerb 0.15, brick strip about 1.2 with meter, sign posts and lamp; granite edge; planted
  bed about 2 with rail on the road side, or a brick bay with bins, hoops or a bench; granite strip; concrete walk; lawn or wall (LOOK [P1] [P8] [P9] [P32]).

## 2. How each should look at 0.5, 2, 10 and 50 m

| Part | 0.5 m (looking down at it) | 2 m | 10 m | 50 m |
|---|---|---|---|---|
| Hydrant | 8 bolts with rust, chain links of 25 mm hanging in two loops, five-sided nut on each cap, chips of old red or grey through the black, a ring of dirt or patch of asphalt at the foot | yellow bonnet with its flange, three caps, the larger to the road, one chain loop each side | black post with a yellow hat and two ears | black stub with a yellow dot |
| Compactor pair | grain of the panel, 4 mm gap between units, lock plate, scratches, bright worn edge on the pedal, sticker shapes with no words | rounded top, blue plate on one and black on the other, curved handles, pale pedals, poster side | two dark blocks with one blue patch, black outline | one dark block, wider than tall |
| Single letter box | rivet line, slot shadow under the handle, scratched feet | rounded top, handle, small plain label patches | blue arch shape | blue block |
| Hoop / ring rack | scuffed paint, grey metal at the bend, dark ring where the leg meets the brick, a lost lock | round tube with a highlight; leg spacing clear | thin black arch; for the ring type a lollipop | vanish into bikes: draw one flat dark quad, never nothing while a bike still stands |
| Bench | separate slats with 12 mm gaps, screw heads, silver-grey grain, leaves under it | scroll arm, slats, middle frame, shadow lines through the seat | dark frame, brown bars, gap under the seat | low brown bar with two dark ends |
| Tree-bed rail | ball on each post, paint chips, foot plate on the granite | thin posts and rail, ball tops | row of dots and one line | one thin dark line, fade by 60 m |
| Shelter | round glass clamps, drip dirt at the foot of the glass, joint in the seat | four posts, faint green glass edges, poster frame | flat black roof on pale posts, bright panel | dark line over a pale rectangle; lit panel at night |
| Bike share | slot, small lamp, bolts in the plate, brown dirt on the plate | row of grey boxes on a dark plate, each bike with basket and guards | blue bikes at even 0.76 spacing, tall pay post | blue comb and one mast |
| Bollard | cast rings and flutes, rubbed ball | ring shapes | post with ball or taper | dots in a row |
| Skip and carts | dents, rust runs, lid lip, wet stain below | fork pockets, wheels, lid slightly open | coloured box with black lid | coloured block |
| Café set | slat table top, chair feet | open chair backs | clutter of thin legs; umbrella first | umbrella dots |
| Drum, cone | dirt on the bands, rubber foot | bands, handle | orange with two white bands | orange dot |
| Parked car | tyre wall, wheel nuts, brake dust, gap to the kerb with leaves in it | mirrors, lamps, plate blank | wheels as separate dark discs, glass tint | colour and roof line |
| Paint wear for all | lower 0.15 m of every piece darker by salt and splash | same | off | off |

Where the player looks most is within 6 m. The 0.5 m column can be a third, very near version shown only within about 12 m (chains, bolts,
pedals, slats), so the city-wide triangle count does not rise. Guide sizes (ESTIMATE): very near hydrant 420 triangles, compactor pair 320, bench 300,
shelter 400, hoop 100, ring rack 160, dock 40, rail 12 per post; middle version a third of that; far 12-24.

## 3. What the code draws now, and what is missing or wrong

The placement code was run once under node on the map data (2.3 s): hydrant 274, bin 362, recycle 207, pay 32, sign 376, rack 111 (+19 near doors), paper box 14, letter
box 3, cabinet 22, bollard 18; benches 4, planter 1, dock rows 2 (35 docks), parked bikes 51.

| Where | Now | Real | Fix |
|---|---|---|---|
| `src/street-furniture.js:42`, `:102-112` | hydrant all yellow `#E2B81C`, darker cap, 0.78 tall, no chain, no flange bolts; same in three towns | black barrel, yellow top; black in Brookline; silver-blue or red in Cambridge | recolour; add ground flange, chains; town variants; far version two boxes, black and yellow |
| `src/street-furniture-place.js:62-67` | hydrants by chance (corner 45 / 30 %, every 115-125 m). Only 9 of 274 lie within 5 m of a real one | 203 known points | read points from a small data file, snap to the kerb strip |
| `src/street-furniture.js:113-122` | bin 0.52 square, 1.0 tall, open slot; recycling the same box in bright blue `#2D5C9C` | dark grey compactor, 0.635 x 0.68 x 1.264, blue only on the hopper plate | new pair template; drop the bright blue body |
| `src/street-furniture-place.js:62-67` (bin, pair), `:60` | 362 + 207 pieces, many on side streets | about 115 mapped bins and recycling points, 46 listed compactors | use points; side streets nearly empty of bins |
| `src/people-places.js:664-668` | 5 benches wanted, 4 placed, all at GSU | 351 | data points with type A-F and facing |
| `src/people.js:259-268` | bench seat one slab 0.05 thick, two plain frames | slats, scroll arms, middle frame, iron black | instanced slatted bench |
| `src/street-furniture-place.js:76`, `:240` | nothing within 13 m of a bus stop | shelter, seat, bin, panel stand there | give stops their own builder; keep the landing space 1.5 x 2.4 clear instead |
| no file | no kerbside bus shelter (`transit.js` has only tram ones) | 13 stops | new part |
| `src/people-places.js:65`, `:725-726` | rows at x 246, z 43 (18) and x 135, z -12 (17) | live list: 11 docks at 725 Comm Ave stand at **(-64, -45)**, about 200 m west of ours; nearest to the first row is (302, 16), 16 docks, on the other side of the avenue | use the 22 points. The old survey note of a row outside Warren Towers disagrees with the live list |
| `src/people-places.js:706`, `:719`; `src/people.js:277-279` | dock pitch 1.0, dock post dark `#30353B` | 0.76, silver-grey | change; an 18 row shrinks from 18 to 13.7 m |
| docked bikes | one dark colour | blue | recolour, blank |
| `src/street-furniture.js:168-172` | hoop 0.66 wide, 0.88 tall, 0.05 bar, flat square section | hoop 0.42 wide, 0.90 tall, round 0.06 tube | reshape |
| `src/bicycle.js:494` | second hoop shape in grey `#8E9398`, used near doors | black | one colour, one shape |
| `src/bicycle.js:482-486` | post-and-ring exists as `style: 'post'` but nothing uses it; post 0.10 thick | post 0.060, ring 0.42 across | thin it and use it on all city pavements |
| `src/street-furniture-place.js:316-327` | rack spacing 1.25 in line with the kerb | 2.4 in line (1.9 least) | change; hoops across the kerb line in bays may keep 1.0-1.2 |
| `src/street-furniture-place.js:453-486`, `:69` | pay machines only on Comm Ave strips (32) | 1,000 or so of the 1,425 bays are on other streets | place from meter points, one per 7-8 bays |
| `src/street-furniture.js:133-140` | bollard 0.21-0.22 thick with a pale band, 18 at path mouths, 1.5 apart | city type 0.10 thick, plain black; granite at Marsh; fluted at Lansdowne | three types, real places. The pale band was not seen anywhere |
| `src/street-furniture-place.js:304-315` | 14 paper boxes in 5 groups | none mapped or seen | remove, or keep one group at most |
| `src/street-furniture-place.js:63`, `:60` | 3 letter boxes at (-290, 581), (600, -39), (-671, -153) | 19 known points, none of them there | use points |
| `src/street-furniture-place.js:54` | hydrant centre 0.45, bin 0.5, letter box 0.5, pay 0.45 from the kerb | near side at 0.46, so centres 0.62-0.80 | raise; at present a bin's side is 0.24 from the kerb |
| `src/street-furniture.js:287` | furniture throws no shadow | sun shadow or a soft dark patch under each | a flat contact patch in the same batch costs 2 triangles per piece |
| `src/street-furniture.js:224-227` | racks, signs and name blades vanish at 65 m | bikes on them stay to 110 m (`people.js:42`), so bikes hang free between 65 and 110 m | far version, one quad |
| `src/trees-landscape.js:40-69` | tree beds without rail or guard | rail on many | add the rail to the open-bed type on the listed stretch |
| `src/traffic.js:44` | parked slots 6.4 apart, 95 % full | 7.6 middle value between meters | 6.4 to 7.6 mixed; about 15 % fewer cars, real gaps |
| `src/traffic.js:50` | apart from Comm Ave's baked strips, cars only on `residential` side streets, and for a two-way street on one kerb only (`:151`, `l.dir > 0`) | the map classes Beacon, Boylston and Brookline Ave as primary, the east half of Bay State and Silber as tertiary, Van Ness, Overland, Jersey and most of Ipswich as unclassified: some 500 metered bays stand empty in our game | take parked rows from the meter points [D3], both kerbs |
| `src/traffic.js:51` | van 4 %, pickup 4 %; heading jitter 0.015 rad only | about 8-10 % vans, 12 % pickups on weekdays; cars sit 0.15-0.30 off the kerb at small angles | raise shares, vary kerb gap by 0.15 |
| no file | no A-boards, planters at shops, café tables, dining platforms, works drums and cones, alley skips and carts, e-scooters, mopeds, city panels, clock-garden bollards | all seen or read | new small parts, few of each |
| `tools/osm-snapshot/` | holds no point objects at all | 1,000 or so useful points | add a new small file, for example `public/data/street-points.json`: kind, x, z, heading, variant. City tables are public domain; OpenStreetMap points need the credit line the page already shows |

Suggested order: hydrant colour and points; compactor pairs; benches; tree-bed rail; shelters; racks; bike share; contact patches; then the rest.

## 4. Positions (x, z)

Rounded to 1 m. City points can be a few metres off, map points a couple: snap each to the strip of 1.6. Full table with tags:
`(working data, not kept)` (keys k, x, z, kd = kerb distance, st = street, t = tags).

**Hydrants, Comm Ave, city table** (46): (-1267, -238) (-1168, -222) (-1085, -175) (-1073, -207) (-1025, -164) (-983, -193) (-919, -148) (-893, -177) (-838, -135) (-798, -162) (-758, -123) (-694, -146) (-662, -106) (-616, -131) (-593, -94) (-529, -118) (-500, -78) (-442, -104) (-245, -78) (-158, -58) (-116, -10) (-85, -43) (-52, -7) (5, -28) (23, 7) (132, 27) (170, -4) (223, 41) (321, 57) (430, 38) (497, 86) (557, 60) (661, 113) (680, 79) (733, 86) (769, 131) (895, 148) (954, 143) (1018, 142) (1118, 87) (1119, 140) (1350, 81) (1393, 122) (1435, 78) (1482, 122) (1521, 76)

**Hydrants, other streets, city table** (157): Beacon Street (70, 402) (156, 370) (254, 341) (313, 341) (395, 310) (442, 299) (603, 213) (692, 177) (711, 193) (746, 157) (818, 155) (941, 93) (1047, 74) (1095, 38) (1314, -42) (1366, -60) (1457, -93) (1538, -124); Bay State Road (-28, -152) (26, -144) (86, -114) (149, -108) (229, -103) (318, -62) (453, -60) (519, -52) (653, -35) (723, -28) (832, -16) (922, -9) (992, -2) (1086, 1) (1167, -3); Boylston Street (801, 591) (873, 565) (946, 538) (1007, 518) (1082, 461) (1139, 390) (1216, 335) (1442, 381) (1528, 348); Saint Mary's Street (31, 337) (42, 271) (42, 170) (51, 181) (72, 54) (86, 481) (118, 570); Park Drive (157, 247) (226, 396) (236, 451) (239, 515) (258, 597) (280, 562) (317, 560); Ipswich Street (980, 422) (1037, 352) (1094, 284) (1333, 282) (1424, 283) (1492, 299); Ashford Street (-1409, -480) (-1349, -470) (-1266, -456) (-1184, -444) (-1102, -433); Harry Agganis Way (-904, -234) (-892, -310) (-865, -377) (-759, -341) (-675, -287); Cummington Mall (202, 98) (292, 119) (378, 137) (465, 158) (541, 175); Back Street (485, -119) (642, -106) (800, -92) (969, -77) (1447, -142); Brookline Avenue (532, 586) (586, 490) (639, 422) (689, 359) (741, 292); Mountfort Street (118, 168) (191, 188) (295, 213) (375, 230); Newbury Street Extension (871, 213) (958, 216) (1045, 225) (1133, 223); Gardner Street (-1325, -349) (-1263, -340) (-1177, -327); Babcock Street (-1128, -270) (-1115, -348) (-1094, -490); Lansdowne Street (826, 309) (925, 308) (1010, 308); Charlesgate East (1315, 145) (1316, 187) (1355, 334); Malvern Street (-1455, -273) (-1440, -363); Buswell Street (101, 290) (207, 250); Keswick Street (120, 428) (130, 450); Aberdeen Street (310, 410) (327, 458); Miner Street (366, 400) (430, 483); Burlington Avenue (457, 406) (519, 443); Jersey Street (729, 442) (758, 521); Deerfield Street (807, -53) (855, 92); Charlesgate West (1198, 74) (1200, 155); Marlborough Street (1324, 37) (1412, 16); Fenway (1387, 582) (1414, 480); Newbury Street (1404, 210) (1497, 207); Hemenway Street (1473, 580) (1504, 426); Norway Street (1488, 504) (1555, 520); Wadsworth Street (-1466, -547); Commonwealth Avenue Frontage Road Eastbound (-1419, -181); Sawyer Terrace (-1412, -540); Brighton Avenue (-1357, -253); Naples Road (-1325, -205); Winslow Road (-1230, -196); Buick Street (-660, -212); University Road (-173, -127); Medfield Street (143, 509); Arundel Street (348, 306); Munson Street (424, 327); Fullerton Street (534, 557); Blandford Mall (559, 106); Overland Street (566, 391); Van Ness Street (587, 586); Silber Way (591, -22); David Ortiz Drive (613, 292); Kenmore Street (1026, 148); Raleigh Street (1034, 60); Massachusetts Avenue (1506, 10); Burbank Street (1529, 607); Whipple Street (1532, 582)

**Bike-share stations, docks** (22): 27 at (-1342, -251) 19 at (-1339, -212) 19 at (-1299, -357) 15 at (-1162, 457) 15 at (-1131, -172) 15 at (-948, -188) 19 at (-181, -635) 11 at (-64, -45) 15 at (18, 423) 15 at (181, 307) 53 at (292, -623) 16 at (302, 16) 15 at (559, 474) 19 at (569, 56) 20 at (578, 111) 52 at (602, 295) 15 at (836, 595) 43 at (840, 84) 27 at (862, 144) 15 at (966, 87) 15 at (987, 466) 19 at (1454, -92)

**Bus shelters, map points** (23): (-1455, -196) (-1160, -221) (-1099, -175) (-855, -135) (-708, -148) (-414, 344) (-21, 455) (29, 448) (220, 542) (248, 534) (261, 512) (279, -386) (409, -552) (538, 550) (550, -494) (596, 78) (605, 91) (618, 82) (628, 94) (644, 111) (730, -555) (952, -654) (970, 121)

**Bus stops with shelter=yes** (20): (-1345, -252) (-1160, -221) (-1099, -175) (-708, -148) (-208, -74) (-127, -53) (-100, -8) (173, 340) (247, 539) (259, 513) (294, 16) (329, 56) (365, 67) (541, 551) (542, 53) (646, 115) (819, 195) (820, 208) (973, 120) (1037, 358)

**Other bus stops** (25): (-889, -179) (-855, -135) (-668, -100) (-499, -79) (-360, -654) (-272, -586) (-190, -614) (-171, 98) (-56, 131) (47, -27) (102, 21) (189, 320) (226, -438) (290, -623) (556, 550) (689, 363) (691, 376) (821, 584) (982, 467) (986, 512) (1075, 328) (1483, 323) (1496, -80) (1501, 327) (1509, 16)

**Benches, Comm Ave, n = no back** (130): (-1249, -238) (-1225, -234) (-1221, -234) (-1214, -234) (-1212, -233) (-1198, -190) (-1197, -231) (-1001, -195) (-973, -192) (-133, -17)n (-132, -63) (-132, -65) (-130, -16)n (-129, -62) (-129, -65) (-119, -62) (-103, -59) (-87, -49) (-85, -62)n (-83, -9) (-83, -67)n (-82, -70)n (-82, -80)n (-82, -81)n (-82, -76)n (-79, -57) (-79, -58) (-78, -55) (-78, -56) (-77, -59) (-76, -57) (-76, -56) (-71, -7) (-70, -56) (-70, -56) (-69, -54) (-68, -57) (-68, -54) (-68, -58) (-67, -7) (-67, -56) (-66, -56) (-60, -55) (-59, -53) (-59, -53) (-59, -56) (-58, -56) (-58, -54) (-57, -54) (-52, -53) (-51, -53) (-50, -54) (-49, -55) (-49, -53) (-47, -53) (-47, -42) (-33, -40) (-17, -38) (-2, -36) (4, -32) (11, -41) (16, -31) (22, -40) (32, -30) (45, 13) (95, 22) (96, 21) (104, -17)n (110, -17)n (113, 31)n (120, 33)n (129, -14) (133, 29) (144, -10)n (158, -9) (162, 33) (172, -6) (189, -6) (206, -1) (225, 2) (257, 8) (268, 47) (269, 9) (405, 31) (409, 31) (443, 38) (456, 40) (464, 36) (469, 37) (470, 43) (485, 44) (500, 48) (515, 50) (530, 107)n (601, 64)n (607, 115) (618, 67)n (637, 70)n (663, 77)n (710, 83) (725, 83) (752, 90) (771, 80) (776, 80) (777, 76) (782, 76) (785, 94) (875, 107)n (882, 107)n (888, 106)n (891, 106)n (897, 105)n (903, 105)n (926, 100)n (931, 99)n (936, 97)n (938, 97)n (1056, 116) (1062, 108) (1069, 116) (1075, 108) (1080, 115) (1128, 110) (1146, 104) (1147, 116) (1170, 116) (1174, 103) (1326, 101) (1326, 116) (1328, 101)

**Bins, Comm Ave** (32): (-1325, -212) (-1202, -188) (-1188, -187) (-1119, -177) (-209, -86) (-126, -65) (-92, -10) (-80, -78) (-74, -75) (-39, -39) (42, -28) (103, 22) (136, 29) (136, -13) (219, 38) (221, 2) (311, 53) (350, 23) (396, 28) (462, 41) (523, 50) (535, 92) (588, 63) (644, 74) (653, 114) (655, 75) (734, 87) (774, 92) (813, 98) (859, 103) (939, 96) (1049, 121)

**Recycling, Comm Ave** (22): (-1188, -188) (-125, -65) (-80, -78) (-39, -39) (136, -11) (137, 29) (219, 38) (220, 2) (305, 10) (312, 54) (350, 23) (396, 28) (462, 41) (523, 50) (537, 92) (587, 63) (646, 73) (654, 74) (733, 87) (773, 92) (815, 99) (860, 104)

**Compactors, city list 2016, whole map** (46): (-1320, -210) (-908, -146) (-668, -102) (-527, -77) (-90, -9) (529, 582) (542, 551) (542, 565) (576, 591) (686, 360) (701, 368) (720, 341) (725, 409) (732, 498) (734, 327) (737, 320) (740, 299) (748, 524) (752, 302) (764, 491) (795, 604) (818, 311) (826, 202) (850, 169) (854, 168) (856, 492) (858, 103) (880, 314) (961, 458) (970, 316) (973, 311) (980, 523) (981, 422) (982, 418) (992, 77) (997, 496) (1027, 322) (1054, 329) (1071, 339) (1072, 309) (1485, -92) (1500, 354) (1508, 3) (1515, 7) (1528, 356) (1539, 94)

**Bike racks, Comm Ave, places for bikes** (63): (-1310, -252)x6 (-1300, -246)x2 (-1297, -206)x2 (-1286, -204)x2 (-1282, -203)x2 (-1278, -203)x2 (-1262, -199)x2 (-1258, -198)x2 (-1252, -198)x2 (-1243, -238)x4 (-1240, -195)x2 (-1239, -237)x4 (-1236, -195)x2 (-1209, -191)x4 (-1203, -190)x2 (-1202, -231)x4 (-1185, -187)x2 (-1052, -205)x4 (-1014, -197)x8 (-998, -195)x4 (-977, -192)x4 (-604, -145)x7 (-560, -152)x32 (-510, -120)x4 (-94, -49)x10 (-80, -48)x6 (-78, -8)x3 (-74, -76)x56 (-64, -45)x6 (-51, -4)x3 (-50, -70)x14 (10, -31)x6 (15, -31)x6 (21, -31)x6 (37, 14)x2 (101, 21)x4 (116, 42) (123, -15)x6 (151, -10)x6 (170, 33)x2 (181, -6)x6 (188, -2)x15 (232, 4)x6 (250, 7)x4 (276, 10)x6 (353, 23)x6 (399, 29)x6 (448, 39)x6 (483, 83)x8 (506, 48)x6 (514, 88)x8 (631, 61)x20 (665, 114)x4 (666, 66)x20 (717, 83)x6 (760, 90)x6 (790, 95)x6 (879, 106)x4 (885, 107)x4 (893, 106)x4 (899, 105)x4 (928, 99)x4 (933, 98)x4

**Letter boxes** (19): (-1152, -182) (-1067, 262) (-888, 333) (-266, 575) (-192, -614) (-151, 318) (31, 250) (52, 13) (117, -13) (193, 332) (196, 36) (222, -462) (229, 489) (326, -58) (556, 55) (679, -655) (1368, -63) (1476, -78) (1525, 1)

**Outdoor seating** (21): (-1256, -251) (-401, -521) (51, -422) (54, -125) (82, -40) (333, -2) (553, -79) (568, 564) (579, 565) (579, -77) (598, 555) (732, 357) (747, 322) (764, 341) (784, 330) (910, 439) (1327, 176) (1430, 167) (1534, 254) (1553, 254) (1558, 201)

**Picnic tables** (22): (-1292, 512) (-1287, 512) (-420, 368) (-415, 364) (-411, 369) (-405, -516) (-403, -520) (-401, -523) (-399, -519) (-397, -524) (-84, -564) (-84, -102) (-72, -110) (-69, -98) (-67, -68) (-67, -104) (-58, -67) (121, -126) (379, -492) (661, -615) (709, -125) (998, -116)


## 5. Sources

Documents and tables (READ)

- [B1] Compactor sheet: https://www.procurement.iastate.edu/sites/default/files/Documents/Bigbelly%20Station%20Data%20Sheets%201901%20-%20HC5%20and%20SC55%20(1).pdf (figures taken from a search summary of the sheet, not read page by page)
- [B2] Newer sheet, same outside size: https://bigbelly.com/wp-content/uploads/2023/06/Smart-Max-Product-Sheet-2301.pdf (same remark)
- [B3] Paper box ban in the Back Bay district, court record of 2004: https://www.leagle.com/decision/2004369334fsupp2d351364 (whether it still holds: NOT RESOLVED)
- [B4] Boston Complete Streets 2013, chapter 2: https://www.boston.gov/sites/default/files/file/2020/09/02%20CHAPTER%202%20-%20SIDEWALKS.pdf
- [B5] City bike rack programme: https://www.boston.gov/departments/boston-bikes/bike-rack-program
- [B6] Rack siting guide: https://www.boston.gov/sites/default/files/file/document_files/2016/08/rack_installation_guidelines.pdf
- [B7] Bike Parking Guidelines 2.1, drawings on pages 19-23: https://www.boston.gov/sites/default/files/file/2022/02/Bike%20Parking%20Guidelines_v2.1_0.pdf
- [B8] Post-and-ring rack of the same pipe sizes: https://discountplaygroundsupply.com/bike-hitch/ (search summary)
- [B9] New York street manual, same plate system: https://nycstreetdesign.info/node/142
- [B10] Toronto station guide 2025: https://bikesharetoronto.com/wp-content/uploads/2025/09/BST-Station-Reference-Guide.pdf (another city; shape and size assumed alike)
- [B11] Meter replacement: https://www.boston.gov/meter-upgrades
- [B12] Number of new machines: https://www.wgbh.org/news/local/2024-04-17/boston-plans-sweeping-replacement-of-city-parking-meters
- [B13] Delivery rules: https://www.boston.gov/departments/transportation/road-safety-and-accountability-delivery-providers-ordinance
- [B14] Dumpster rules: https://www.cityofboston.gov/Images_Documents/DumpsterRegulations_tcm3-21188.pdf (old, undated; the text prints 36 and 50 with foot marks, plainly inches)
- [B15] Barrel sizes: https://www.boston.gov/trash-and-recycling/landlords-and-property-managers (search summary)
- [B16] Outdoor dining rules 2025: https://www.boston.gov/sites/default/files/file/2025/02/00_2025OutdoorDiningGuidelines.pdf
- [B17] Season 2026: https://www.boston.gov/economic-opportunity-and-inclusion/outdoor-dining-program (search summary)
- [B18] Drum figure: https://mutcd.fhwa.dot.gov/HTM/2009/part6/fig6f_07_longdesc.htm (search summary; the page would not open from here)
- [B19] Fence panels: https://unitedsiteservices.com/wp-content/uploads/2018/06/Chain-Link-Panel-Temporary-Fence.pdf (search summary)
- [D1] Hydrants: https://data.boston.gov/dataset/fire-hydrants (content last updated 2019)
- [D2] Compactors: https://data.boston.gov/dataset/big-belly-locations (2016)
- [D3] Meters: https://data.boston.gov/dataset/parking-meters
- [D4] Live station list: https://gbfs.bluebikes.com/gbfs/en/station_information.json
- [D5] Stations: https://data.boston.gov/dataset/blue-bike-stations
- MAP: OpenStreetMap contributors, https://www.openstreetmap.org (extract 2026-12-22T17:49Z)

Photos (LOOK only, nothing copied). City sign photos start with https://cartegraphattachments.blob.core.windows.net/signattachments/ ; names
beginning 230927_ were taken 27 Sep 2023; "up." = only the upload date is known. Commons pages start with https://commons.wikimedia.org/wiki/File:

| | file | place, date |
|---|---|---|
| P1 | image_1794502751936.jpg | north side (180, -6), 2026-11-12 |
| P2 | 20240823_081237.jpg | Raleigh (1001, -42), 2024-08-23 |
| P3 | image_1794322715368.jpg | Bay State (599, -75), 2026-11-10 |
| P4 | Commons: Boston_University,_910_Commonwealth_Avenue.jpg | 910 Comm Ave, 2022-03-01 |
| P5 | image_1787755845501.jpg | Beacon (1377, -67), 2026-08-26 |
| P6 | image_1791304735189.jpg | Brookline Ave (529, 589), 2026-10-06 |
| P7 | image_1796218888702.jpg | Bay State (848, -16), 2026-12-02 |
| P8 | image_1794503261375.jpg ; 6_66.jpg | (137, -12), 2026-11-12 ; up. 2025-10-07 |
| P9 | image_1794931642092.jpg | (463, 43), 2026-11-17 |
| P10 | JPEG_20240315_103850_5225866382904140453.jpg | (351, 24), 2024-03-15 |
| P11 | 6e0487f1-a600-409d-a78a-b69bb09c77d3.jpg | (-981, -190), up. 2025-09-13 |
| P12 | 20250423_084229.jpg | (-1040, -201), 2025-04-23 |
| P13 | d1acf3d3-d202-489f-8ddb-34e23a26208c.jpg | (-1200, -193), up. 2025-12-03 |
| P14 | 230927_59_59637d07-701e-427a-b860-f420180c4d92.jpg | Carlton stop, south side |
| P15 | image_1794925741276.jpg | (52, 14), 2026-11-17 |
| P16 | 230927_70_709d00b8-9a12-4055-b315-cb9d0888299e.jpg | Blandford stop, north side |
| P17 | 230927_c7_c73939b4-fc73-462e-9fed-10263d1939db.jpg | corner opposite Granby |
| P18 | 230927_5a_5aba86c1-8aeb-4e61-8182-507b91f2a59e.jpg | Marsh Plaza edge |
| P19 | IMG_0027_11.jpeg | Lansdowne (1054, 316), up. 2025-12-16 |
| P20 | IMG_0422_10.jpeg | Ipswich (1024, 368), up. 2025-11-05 |
| P21 | image_1794501750955.jpg ; image_1794501724300.jpg | (243, 5), 2026-11-12 |
| P22 | IMG_0432_7.jpeg | Jersey (737, 432), up. 2025-11-07 |
| P23 | image_1796834582266.jpg | Van Ness (605, 573), 2026-12-09 |
| P24 | image_1795094550504.jpg | (790, 96), 2026-11-19 |
| P25 | 9d6ab323-ba99-4fe8-85f7-6fd6fdac5bd4.jpg | (705, 119), up. 2026-03-28 |
| P26 | 7f5ae8f1-8ca1-4b2c-bbc2-82a261daa3b8.jpg | (194, 36), up. 2025-09-13 |
| P27 | 230927_d7_d763e608-8f2c-41e1-8e30-c496de07145c.jpg | s543 south side |
| P28 | 66549c0f-f663-4430-90b8-486fcd696716.jpg | south side, about (610, 105), up. 2026-03-28 |
| P29 | Commons: Boston_University,_WBUR_City_Space,_890_Commonwealth_Avenue.jpg | 2022-03-01 |
| P30 | image_1795099888121.jpg | (662, 75), 2026-11-19 |
| P31 | a49c7b2f-c6e1-4454-a15b-6750d97b9833.jpg | (643, 72), up. 2025-09-13 |
| P32 | image_1794501677768.jpg | (271, 11), 2026-11-12 |
| P33 | Commons: Boston_University,_881_Commonwealth_Avenue.jpg | 2022-03-01 |
| P34 | image_1794323902681.jpg | Marlborough (1374, 31), 2026-11-10 |
| P35 | Commons: 830-845_Commonwealth_Avenue,_Boston.jpg | 2022-03-01 |
| P36 | 230927_f3_f3a43a31-8024-43b1-9cea-c24cf61a56a2.jpg | s607 south side |
| P37 | Commons: Bus_boarding_island_at_St_Paul_Street,_December_2018.JPG | 2018-12-29 (works of that year) |
| P38 | image_1791292594136.jpg | Boylston (858, 592), 2026-10-06 |
| P39 | image_1795191060960.jpg | (-1351, -217), 2026-11-20 |
| P40 | image_1795443742532.jpg | Babcock (-1138, -321), 2026-11-23 |
| P41 | ec2d54f5-eae5-44b9-bfe9-6686ff607804.jpg | (-960, -186), up. 2025-09-06 |
| P42 | 2_77.jpg | Bay State (595, -48), up. 2025-10 |
| P43 | IMG_2301.jpg | (1363, 210), 2026-10-08 |
| P44 | image_1794929805008.jpg | (507, 50), 2026-11-17 |

## 6. Not resolved

- Brookline: hydrant colour beyond two map tags, bin type, whether its racks are hoops or ring posts.
- Length, height and pane layout of the bus shelter from a drawing; only its width is in a document. Which stops have the narrow kind.
- Exact hydrant model sizes: no drawing found; all sizes are by eye against known things.
- Letter box size from an official sheet.
- Exact dock type and size here: pitch and heights come from two other cities with the same plate system.
- Whether a bike-share row really stands outside Warren Towers (old survey note) while the live list has none there.
- Which tree beds have the low rail and which do not; seen for certain at the points named in the table only.
- Which way each mapped bench faces; OpenStreetMap gives a direction for few.
- How many old single meters still stand (end of 2026 change-over).
- Number and place of skips and carts per alley; number of delivery mopeds.
- Dining platforms of 2027: rules and places not published yet.
- The works fences at the Charlesgate overpass: photos exist but could not be opened.

## 7. Not from the real street: the signposts

Eight dark posts with three or four arms each, a place's name and the minutes on foot on every arm: at the plaza before the chapel, at six
stops and at the square under the sign. No such posts stand there; shape and colours are ours. Names are those of the view from above.

- Shape and letters: `src/furniture/fingerposts.js`. A letter is flat faces, so a post costs 1,700 triangles within 65 m, 66 farther off,
  and no draw call. It is solid for who walks (`src/street-solids.js`).
- Places, arms, minutes: `src/furniture/fingerposts-data.js`, written by `node tools/make_signposts.mjs` (50 s, offline). `SITES` there says
  where a post is wished and where its arms lead; `room()` what it keeps away from. An arm points at the farthest of the next 25 m of its way
  that one could walk to in a straight line, so along the walk or over the crossing.
- Minutes: 80 m a minute, whole ones (`src/walk-times.js`), the same on the arms and on the cards of the view from above. The way is the one
  "Show the way" draws (`src/overview-way.js`). The map's walks end at the edge of a square; `hopsOf()` there joins them straight across.
- E within 1.8 m of a post or of a campus map table opens the view from above (`src/map-posts.js`); a door, a person, a trolley or a bike that
  is nearer comes first.
- After a change of walks, buildings or furniture near a post: `node tools/test_walk_times.mjs`; if it fails, make the file anew.

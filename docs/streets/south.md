# The south side: Cummington Mall, Hinsdale, Blandford, Babbitt, St Mary's, Carlton, Mountfort, Ivy, Euston, Beacon, Park Drive, Buswell and their short side streets

Study for the street builders. World x -400..670, z -60..730. Written 2026-12-22. The worktree (branch realism/streets, 9932cb1) was read, not changed. Nothing was built, served or run except small scripts that read the data.

**Marks.** READ = a document says so (link in section 13). CITY = City of Boston open data (a READ source: kerb lines, walk survey of 2011 checked 2014, ramps 2008-09, lamps list of December 2016, signals, hydrants, trees, sign list with photos). BRK = Town of Brookline open data (READ). LOOK = seen in a photo; [Lnn] with its date, list in section 13. MAP = OpenStreetMap, read 2026-12-22. ESTIMATE = my judgement. NOT RESOLVED = not settled, do not guess. A year alone after "list" means the state road inventory (READ).
**Places.** `x, z = lng, lat`; x east, z south, world metres of `src/frame.js`. In the block lists the pairs are `lng,lat`. `s 45 E` = 45 m from the block's named start, east side. Everything placed (174 city lamps, 24 mapped lamps, 24 banner lamp poles, 419 trees and pits, 44 hydrants, 127 crossings, 201 kerb points, 99 ramps of the old list, 529 sign posts with plate codes and sizes, 230 Brookline parking places, 67 pieces of furniture, 7 bus stops, and the centre line of every block) is in `studies/south_placed.json` beside this file, in both frames.
**Colours** are ESTIMATES by eye off photos in unknown light, unless a mark says more.
**Lettering.** Every plate, box, banner, bin and shelter panel seen with a name on it is **blank** on what we build. Plain traffic words are for the orchestrator to decide.
Parts (lamp shapes, signal bases, hydrants, kerb stones, asphalt colours) are drawn in `poles_signs.md`, `furniture.md`, `surfaces.md`, `markings_covers.md`, `planting.md`. This file says which part stands where on this side, and what is particular here.

## 0. Read this first

1. **There are four kinds of street on this side.** (a) The mall streets behind the avenue: wide old industrial streets with painted block walls, black-and-red plates and a yellow hatched kerb zone. (b) The Boston grid (Buswell, Arundel, Park Drive, Medfield, Keswick, Miner, Aberdeen, Beacon east of St Mary's): concrete walks about 2.4 m, granite kerb, octagonal concrete or black posts, resident parking on both sides. (c) Brookline (St Mary's west kerb, Carlton, Euston, Ivy, Beacon west of St Mary's): narrower streets of 7.3 to 9.1 m, planted strips, big trees, street plates black on white, no city lamp list. (d) The turnpike edge (Mountfort, the St Mary's and Carlton bridges): bare, wide, fenced, no trees.
2. **Almost every carriageway in the model is too narrow; the few narrow streets (St Mary's, Keswick, Aberdeen, Carlton south) are a little too wide** (section 1). ground.json counts lanes and forgets the parked cars. Worst: Cummington 4.0 m against 10.4; Park Drive bridge 8.1 against 18.3; Mountfort 8.1 against 15.0; Beacon at the circle 8.6 against 14.9; Ivy 5.3 against 7.3.
3. **Cummington, Hinsdale, the south of Blandford, Park Drive and Mountfort west have no pavement at all in the model**, because `service` and `trunk` are not in `SIDEWALK_CLASSES` (`src/ground.js:102-105`). In reality each has walks of 1.8 to 6 m on both sides. The same class lists switch off their lamps (`src/citylights.js:38`) and furniture (`src/street-furniture-place.js:78-79`).
4. **Green paint is real here** and `src/markings.js:23` forbids it. Beacon has green in the kerbside bike lane at drives and corners, green boxes and green dashes over Audubon Circle; Carlton at the avenue has a solid green lane; Mountfort has green at both ends.
5. **Centre lines are double yellow** (Mountfort, Carlton, Hinsdale, Park Drive north, Beacon with hatching between). The model draws one (`src/markings.js:194-195`). Several streets have **no centre line**: Mountfort from Park Drive to Arundel, Arundel, Buswell, Ivy.
6. **Not every crossing is a ladder.** St Mary's at Mountfort and Mountfort at Carlton are two plain lines with no bars; over Euston and Ivy nothing is painted at all; Beacon at Carlton, Monmouth and Beacon at Hawes have plain lines. The model paints a ladder at all of them.
7. **Pads (the bumpy plates) are yellow at most corners, brick-red at one seen** (St Mary's at Beacon SE), and stand at many crossings without signals. The model puts brick-red pads only where there is a signal.
8. **The Beacon Street signals at Mountfort, at Hawes, at the St Mary's platform and Carlton at Monmouth do not exist in the model.**
9. **The kerb is a stone with height.** 0.10 to 0.20 m of granite shows along every Boston block; the exact number per block is in section 1. The model's walk lies 5 mm below its road.
10. **419 real street trees and pits on this side; the model has 7 of them** (all on Ivy, first block).
11. Do not build the building site at Cummington and Hinsdale (fence, hoists, crane, 2025 to 2028: READ [D3]) nor the one at Beacon and Maitland (LOOK [L01]). Build the finished street.

## 1. Widths, kerb to kerb

Real = cuts square to the street through the City kerb lines (CITY), middle value; where it says "list" the value is from the state road inventory (READ, less exact). Model = `w` in ground.json. The model gives every walk 2.4 m or none (`src/ground.js:90`). The `width` tag in the map (12.2, 15.2, 21.3 and so on) is the width of the whole street plot between the house fronts, **not** the carriageway. Do not use it.

| Block | From and to, length | Real carriageway | Model | Walks (each side) | Survey surface | Kerb above road |
|---|---|---|---|---|---|---|
| CUM-1 | Cummington, avenue to the bend, 92 m | **9.2** | 4.0 | 2.4 list | concrete, brick at the south end | not listed; 0.12 ESTIMATE |
| CUM-2 | bend to Hinsdale, 181 m | **10.2** | 4.0 | 2.4 list | concrete and brick | same |
| CUM-3 | Hinsdale to Blandford, 189 m | **10.4** | 4.0 | 2.4 list | concrete and brick | same |
| HIN | Hinsdale, avenue to Cummington, 82 m | **10.2** | 5.6 | 2.4 list | concrete | same |
| BLA | Blandford, avenue to the south end, 141 m | **10.4** | 8.6 for 22 m, then 5.6 | 2.4 list | W concrete then brick; E brick near s 28 | same |
| BAB | Babbitt, 130 m | 4.9 list, no kerb line | 4.0 | none | none | none |
| STM-1 | St Mary's, avenue to Babbitt, 77 m | **8.1**; 12.0 at the avenue mouth | 8.6, then 5.3 | E 2.2, W 1.7 | concrete | 4 in = 0.10 |
| STM-2 | bridge over the turnpike, 95 m | **8.2** | 5.3 | E 1.4 to 1.6, W 1.9 | concrete | E 0.10, W 0.13 |
| STM-3 | Mountfort to Euston, 83 m | **8.0** | 8.6 | E 2.0, W 2.1 | concrete | E 0.10, W 0.13 |
| STM-4 | Euston to Ivy, 87 m | **8.1** | 8.6 | E 1.9, W 2.1 | concrete | E 0.10, W 0.13 |
| STM-5 | Ivy to Beacon, 99 m | **8.1** | 8.6 | E 2.1 then 1.8, W 2.0 to 2.2 | concrete; "GB" (granite block?) from s 41 W and s 61 E | 0.10; from there **sloped** granite, 0.13 |
| STM-6 | Beacon to Medfield, 96 m | **8.0** | 8.6 | E 2.1, W 2.0 | concrete | 7 in = 0.18 |
| STM-7 | Medfield to Monmouth, 79 m | 8.2 list | 5.3 | 1.5 to 1.8 | concrete | 0.11 |
| CAR-1 | Carlton, avenue over the turnpike to Mountfort, 154 m | **16.9** at the avenue (three cuts) | 14.7, then pieces of 4.8 | W corner 3.5 to 5.6 | concrete | 0.10 |
| CAR-2, 3, 4 | Mountfort to Euston, to Ivy, to Beacon; 91, 88, 193 m | 9.1 list | 8.6 | 2.4 list | no town survey | none in the data |
| CAR-5 | Beacon to Monmouth, 229 m | 7.3 list | 8.6 | 1.5 and 1.8 list | no town survey | none |
| MOU-1 | Mountfort, Essex to Carlton, 229 m | 11.6 list at the west end, then two carriageways 6.1 and 13.4 list | 8.1 plus links of 4.8 | 1.8 to 2.4 list | concrete | 0.10 at the west corner |
| MOU-2 | Carlton to St Mary's, 183 m | 6.1 list to x -78, then 12.8 list | 8.1 | N 2.4 | concrete | 0.13 |
| MOU-3 | St Mary's to Park Drive, 69 m | **15.0** (14.4 to 15.7) | 8.1 | N 2.4, S 2.5 | concrete | 0.17 and 0.18 |
| MOU-4 | Park Drive to Arundel, 192 m | **10.2** | 5.3 | 2.5 each | N concrete; S "other" | N 0.10, S 0.14 |
| MOU-5 | Arundel to Beacon, 170 m | **10.2** | 8.6 | N 2.6, S 3.1 | concrete | N 0.11, S 0.13 |
| EUS-1, 2 | Euston, west end to Carlton, to St Mary's; 98, 180 m | 8.5 list | 8.6 | N 1.5 (0 at the far west), S 1.8 list | no survey | list says none |
| IVY-1, 2 | Ivy, west end to the Hawes side, to Carlton; 107, 189 m | 7.3 list | 5.3 | 1.5 list | no survey | none in the data |
| IVY-3 | Carlton to St Mary's, 182 m | 7.9 list; one cut 9.8 near St Mary's | 5.3 | 1.8 list | no survey | none in the data |
| BUS-1 | Buswell, St Mary's to Park Drive, 144 m | **10.2** | 8.6 | 2.5 each | concrete | N 0.13, S 0.17 |
| BUS-2 | Park Drive to Arundel, 153 m | **10.2** | 8.6 | 2.6 each | concrete | N 0.15, S 0.19 |
| ARU | Arundel, Mountfort to Beacon, 104 m | **10.2** | 8.6 | 2.2 each | concrete | E 0.10, W 0.15 |
| PAR-1 | Park Drive, Mountfort to Buswell, 110 m | **10.3**; 16.2 at Mountfort | 8.1 | E 2.4, W 2.5 | concrete | 0.11 and 0.14 |
| PAR-2 | Buswell to the circle, 92 m | **20.6**, 18.2 near the circle | 8.1 twice | E 6.1, W 5.8 | concrete | 0.13 to 0.14 |
| PAR-3 | circle to Medfield, 84 m | **18.2** | 8.1 and 11.4 | E 3.2 to 6.2, W 3.1 to 5.6 | concrete | 0.11 to 0.17 |
| PAR-4 | bridge over the tracks and south, 151 m | **18.3** | 8.1 twice | E 3.0, W 2.9 | concrete | 0.11 to 0.13 |
| BEA-1 | Beacon, Maitland to Mountfort, 190 m | **24.3** (18.6 to 26.7) | 8.6 twice | S 3.0, N 3.1 to 4.5 | concrete | S 0.18 to 0.20, N 0.15 |
| BEA-2 | Mountfort to Miner, 129 m | **21.7** | 15.2 | S 3.1 then 5.1, N 2.1 then 4.2 | concrete | S 0.15, N 0.13 |
| BEA-3 | Miner to Aberdeen, 69 m | **21.2** | 5.3 twice for 34 m, then 15.2 | S 4.8, N 4.7 | concrete | 0.15 to 0.17 |
| BEA-4 | Aberdeen to the circle, 83 m | **21.5** | 15.2, then 8.6 and 11.9 | S 4.8, N 4.7 | concrete | 0.14 to 0.15 |
| BEA-5 | circle to St Mary's, 114 m | N side **14.9**, S side **12.1**; between them the tram portal, **12.2 to 12.5** wide | 8.6 twice | N 4.7, S 3.4 then 2.9; 0.5 m along each portal wall | concrete, paver band N (LOOK) | 0.10 to 0.19 |
| BEA-6 | St Mary's to Carlton, 206 m | N 16.1 and S 11.9 only at the corner flare; then 6.7 each list; median 16.0, later 18.3 | 8.6 twice | 4.3 list | no survey west of s 60 | 0.10 at the corner |
| BEA-7, 8 | Carlton to Chilton, on to the map edge; 161, 110 m | 6.7 each list, median 18.3 list | 8.6 and 11.9 | S 4.3, N 1.8 to 4.3 list | none | none in the data |
| KES | Keswick, 101 m | **7.6** | 8.6 | E 2.4, W 2.1 | concrete | 0.13 |
| MED | Medfield, 151 m | **7.9** | 5.3 | S 2.1, N 2.0 | concrete | 0.11 to 0.18 |
| ABE | Aberdeen, 127 m | **7.8** | 8.6 | E 1.9, W 1.5 | concrete | E 0.15, W 0.10 |
| MIN | Miner, 206 m | **10.2**; 7.0 at the bend | 8.6 | NE 2.3, SW 2.4 (1.7 from s 133 to 201) | concrete | 0.11 to 0.18 |
| MUN | Munson, 58 m | **7.8** | 8.6 | E 1.9, W 2.0 | concrete | E 0.20, W 0.15 |

Note: BEA-6 to 8 in the list have 6.7 m per direction with parking bays let into the kerb. The town's own parking points (BRK, data file) stand at 48 N and 25 S on BEA-6, so the built width with bays is more than 6.7; the true line is NOT RESOLVED.

**Cross-sections to paint.** Totals are CITY, the lanes and their order MAP and LOOK, the split ESTIMATE.
- **Cummington:** one way, west then north (MAP). South kerb: yellow hatched band 2.0, then one free width of about 8.2 with no centre line.
- **Hinsdale:** two way, double yellow line, no parking.
- **St Mary's, avenue to Mountfort:** one way south, one lane 5.9, parked cars 2.2 on the west kerb as far as Babbitt; none on the bridge (MAP).
- **St Mary's, Mountfort to Beacon:** two way, parked cars 2.2 on the west kerb (BRK points), two lanes of 2.95, shared-lane bike symbols, no bike lane.
- **St Mary's south of Beacon:** two way, parking west only; south of Medfield one lane.
- **Carlton at the avenue:** north-going left, left, through and right lanes, a green bike lane between through and right; one lane coming back (MAP lanes, LOOK paint).
- **Mountfort, St Mary's to Park Drive (15.0):** two lanes 3.4 each, double yellow, a bike lane 1.5 on both sides, the one on the south with a painted buffer (MAP), no parking.
- **Mountfort, Park Drive to Arundel (10.2):** one way west, one lane; parked cars 2.2 on both kerbs; no lines.
- **Mountfort, Arundel to Beacon, Buswell, Arundel, Miner (10.2):** two way, parked cars 2.2 on both kerbs, 5.8 between them, no centre line except near junctions.
- **Park Drive, Mountfort to Buswell (10.3):** two lanes 3.2, double yellow, bike lane 1.5 on the west side with white line and symbols, the east side the same (MAP).
- **Park Drive, Buswell to the circle (20.6):** two lanes each way 3.2, a yellow hatched median about 1.8 between double yellow lines, 2.2 left at each kerb. Cars were parked there in 2018 (LOOK), the map says no parking: NOT RESOLVED.
- **Beacon, Maitland to Mountfort (24.3):** south side from the kerb: bike lane 1.5, hatched buffer 0.9, parked cars 2.2, two lanes 3.2; north side: parked cars 2.2 at the kerb, painted bike lane 1.5 outside them, two lanes 3.2; double yellow and a hatched wedge in the middle.
- **Beacon, Mountfort to the circle (21.2 to 21.7), kerb inwards, both sides alike:** bike lane 1.5, white hatched buffer 0.9, parked cars 2.2, lanes 3.2 and 3.0. Double yellow or a hatched yellow strip in the middle.
- **Beacon beside the portal, north side (14.9):** paver band on the walk, kerb, bike lane 1.5, buffer 0.9, parked cars 2.2, two lanes 3.3; three lanes near the circle; the rest is a hatched strip along the portal wall. South side (12.1): bike lane or shared edge 1.5, parked cars 2.2, two lanes 3.3.

## 2. The mall streets: Cummington, Hinsdale, Blandford, Babbitt

In common: the university bought Cummington and parts of Hinsdale and Blandford from the city in 2012; cars still use them (READ [D2]). Asphalt grey and patched, no crosswalks painted at the inner junctions (LOOK [D1] May 2023). Small plates on grey square posts 0.05 wide: top half black, lower half red, 0.30 x 0.61 (CITY sizes 12 x 24 in), blank. City lamps are mostly a grey-brown speckled concrete post with a cobra head or a newer flat head on a grey pole (LOOK [D1], [L02]).

### CUM-1 Cummington, avenue to the bend, s 0 at the avenue (92 m, runs south)
**Different from the rest:** the only part with a brick strip along the kerb, the only signals, a letter box and benches; the way out to the avenue.

| Thing | What | Where | Mark |
|---|---|---|---|
| Walk W, corner | brick patio with about five grey teak slatted benches facing the street | s 25 to 35 W, one bench mapped at (190.8, 40 = -71.10518, 42.34964) | LOOK [L03]; MAP bench |
| Walk W, street edge | plain concrete with a **red brick strip about 0.35** along the granite kerb | s 25 to 40 W | LOOK [L03], [L04] |
| Walk W, south end | paving stones for the last 16 m before the bend, asphalt between | s 45 to 92 W | MAP side tags; the ramp at s 92 is brick (CITY) |
| Crossing | ladder, white worn thin, over Cummington's mouth; signal with buttons | (201, 31 = -71.10505, 42.34972) and the one on the avenue side | LOOK [L03], [L05]; MAP |
| Pads | yellow | both ends of the avenue crossing | LOOK [L04] 2018 |
| Signals | long silver mast arm on a galvanised pole; grey steel pole E; black pedestrian posts with flared square pyramid bases | s 23 to 35, both sides | LOOK [L05], [L04] |
| Lamp | big black fluted avenue lamp with ringed base at the corner; grey-brown concrete posts further in | W corner; list below | LOOK [L06]; CITY |
| Drain | square slotted cast-iron grate set against the kerb | s 29 W, beside the crossing | LOOK [L03] |
| Signs | two lane plates 0.76 square on galvanised round posts, facing north-going cars | s 40, both sides | LOOK [L07], [L06]; CITY |
| Furniture | blue letter box W; dark green-grey signal box on the walk | (196.6, 35.6 = -71.10511, 42.34968) (letter box) | MAP; LOOK [L06] |
| Barrier | red and white striped lift arm with an orange foot across Babbitt's mouth; street plate on dark brick, old bricks spalled white | s 71 W | LOOK [L08], [L09] |

- **Lamps, CITY list of 2016 (5):** **E** -71.10507,42.34927. **W** -71.10505,42.34998; -71.10516,42.34968; -71.10513,42.34957; -71.10523,42.34910
- **Trees, CITY (9):** **E** Callery pear 6 in -71.10503,42.34946; Callery pear 18 in -71.10510,42.34922. **W** red oak 7 in -71.10500,42.35000; red oak 7 in -71.10521,42.34970; Callery pear 17 in -71.10516,42.34949; Callery pear 19 in -71.10517,42.34943; Callery pear 21 in -71.10519,42.34935; red oak 23 in -71.10522,42.34919; red oak 23 in -71.10524,42.34909
- **Crossings, MAP (2):** -71.10492,42.34971 ladder, signal, pads; -71.10506,42.34965 ladder, signal, no pads
- **Ramps with a pad, MAP (5):** **E** -71.10490,42.34988; -71.10491,42.34984 (flush); -71.10492,42.34977 (flush); -71.10492,42.34974; -71.10491,42.34966
- **Kerb points without a pad, MAP (2):** **E** -71.10500,42.34964 lowered. **W** -71.10511,42.34966 lowered
- **Signal heads, MAP (2):** **E** -71.10507,42.34963. **W** -71.10516,42.34974
- **Furniture, MAP (2):** **W** letter box -71.10511,42.34968; bench -71.10518,42.34964
- **Sign posts, CITY:** E 10, W 7; every post with its plate codes and sizes is in the data file. Traffic and name plates: **E** -71.10484,42.34987 (R3-4, R5-1, R6-1R); -71.10495,42.34965 (D3-1); -71.10500,42.34961 (R10-22, R5-1, R6-1L, T-23(R)); -71.10501,42.34956 (R3-7R). **W** -71.10513,42.34963 (R5-1); -71.10513,42.34958 (R3-7L)

**Model:** road 4.0 wide as `service`, no walk on either side, 1 lamp of 5, no trees of 9, no letter box, no brick strip, no benches. Ladder crossing drawn; real bars are worn.

### CUM-2 Cummington, bend to Hinsdale, s 0 at the bend (181 m, runs east)
**Different:** the long view down a painted street; big pears on the north side only at first, six young red maples on the south from s 79; yellow hatching all along the south.

| Thing | What | Where | Mark |
|---|---|---|---|
| **Yellow hatched band** | solid yellow line about 0.12 wide, 2.0 from the kerb, with slanted yellow bars about 0.12 to 0.15 wide every 1.5 to 2 m between line and kerb; worn, the asphalt inside a darker strip | along the south kerb, seen near the west part and at Hinsdale | LOOK [D1] p. 2, 2023-05; the full length ESTIMATE |
| Walk S | grey concrete in two rows of slabs, one long joint down the middle, newer pinkish slab by the tree pit; granite kerb about 0.15 wide, pale | south | LOOK [D1] p. 2 |
| **Tree pit with setts** | hole about 0.6 x 1.2 in the walk behind the kerb, framed by one course of pale blue-grey granite setts laid across; **a cut stump** in it, dirt, weeds | south side; "nine barren trunks on the left side of the street" (READ [D1] p. 4) | LOOK [D1]; which nine: NOT RESOLVED |
| Trees N | large old pears, crowns meeting over the walk, low clipped hedge and black rail behind, wooden steps and white rails | s 8 to 106 N | LOOK [D1]; CITY list |
| Empty pit | one | s 47 N | CITY |
| Road | round iron cover near the middle; a white tar-edged trench line running along the street | about s 20 to 60 | LOOK [D1] p. 2 |
| Building edges | north: cream and green painted concrete frame, flat; south: white and cream painted frames, blue-grey panels, painted block walls in cream over white with a hard line at 1.2 | both | LOOK [L10], [L11], [L12] |
| One-way plate | black over red, white arrow, banded to the concrete lamp post | s 95 S | LOOK [L02] |
| Loose things | dark blue-black open rubbish container about 6 m long at the kerb | s 31 S (2023) | LOOK [L10] |

- **Lamps, CITY list of 2016 (5):** **N** -71.10456,42.34904; -71.10361,42.34888. **S** -71.10507,42.34902; -71.10406,42.34885; -71.10320,42.34870
- **Hydrants, CITY (2):** **N** -71.10504,42.34912; -71.10395,42.34893
- **Trees, CITY (14):** **N** Callery pear 23 in -71.10507,42.34912; Callery pear 23 in -71.10494,42.34910; Callery pear 17 in -71.10477,42.34908; EMPTY PIT -71.10460,42.34905; Callery pear 16 in -71.10443,42.34903; Callery pear 20 in -71.10429,42.34901; Callery pear 26 in -71.10410,42.34897; Callery pear 26 in -71.10391,42.34892. **S** red maple 9 in -71.10426,42.34889; red maple 15 in -71.10394,42.34883; red maple 10 in -71.10377,42.34881; red maple 15 in -71.10365,42.34879; red maple 10 in -71.10354,42.34876; red maple 10 in -71.10337,42.34874
- **Sign posts, CITY:** N 5, S 5; every post with its plate codes and sizes is in the data file. Traffic and name plates: **S** -71.10406,42.34886 (R6-1R)

**Model:** 4.0 m wide, no walks, no trees of 13, 8 small path lamps against 5 street lamps, no hatching, no hydrants.

### CUM-3 Cummington, Hinsdale to Blandford, s 0 at Hinsdale (189 m, runs east)
**Different:** brick walk and brick buildings at the east half, honeylocusts and ashes on the south, three hydrants on the north, the loading end.

| Thing | What | Where | Mark |
|---|---|---|---|
| **Brick walk** | red brick, long side across the walk, running bond, with white salt bloom; granite kerb; the yellow hatching at this kerb too | by the brick building; CITY ramps marked brick at s 106 S and at Blandford | LOOK [D1] p. 2; which side the photo shows is NOT RESOLVED (the hydrant in it points to the north side, near s 99) |
| Hydrant | **black with a yellow bonnet**, right at the kerb | in the same photo; three city hydrants, all north | LOOK [D1]; CITY |
| Lamp | tall grey post with a long bracket and flat head | same photo | LOOK [D1] |
| Hinsdale corner | large pear with 10 or more bikes on black hoops round it, white courier box 1.2 high, leaflet frame, red finger plate, black steel fire stair | the list says s 9 N, the 2023 slide shows it at the north-west corner of the junction: NOT RESOLVED | LOOK [L13], [D1] p. 2 |
| Junction with Hinsdale | two round iron covers side by side about 0.65 each in rings of darker patch, a sealed trench crossing slantwise, pink and white survey paint; **no crosswalk** | (367, 140 = -71.10303, 42.34874) | LOOK [D1] p. 2; covers' exact spot NOT RESOLVED |
| Walls | N: warm precast panels with stained sills; S: blue-grey painted block, grey panels, cream | s 60 to 142 | LOOK [L14], [L15], [L16], [L17] |
| East end S | ash trunk leaning, red banner-like plate on a grey post, blue bin, white shipping container on the road edge (2023) | s 176 S | LOOK [L18] |

- **Lamps, CITY list of 2016 (5):** **N** -71.10275,42.34873; -71.10188,42.34859; -71.10155,42.34853; -71.10093,42.34843. **S** -71.10234,42.34856
- **Hydrants, CITY (3):** **N** -71.10290,42.34877; -71.10184,42.34858; -71.10092,42.34843
- **Trees, CITY (9):** **S** honeylocust 5 in -71.10197,42.34853; honeylocust 4 in -71.10175,42.34848; honeylocust 5 in -71.10162,42.34846; honeylocust 5 in -71.10144,42.34844; honeylocust 7 in -71.10128,42.34840; green ash 9 in -71.10118,42.34839; green ash 12 in -71.10110,42.34837; green ash 8 in -71.10101,42.34835; green ash 10 in -71.10093,42.34834
- **Crossings, MAP (2):** -71.10178,42.34853 painted, form not said; -71.10086,42.34837 unpainted, no pads
- **Sign posts, CITY:** N 3, S 7; every post with its plate codes and sizes is in the data file.

**Model:** as CUM-2: no walks, no trees of 9, no hydrants, 6 small path lamps against 5 street lamps.

### HIN Hinsdale, avenue to Cummington, s 0 at the avenue (82 m, runs south)
**Different:** short, wide, two way, with a yellow centre line; looks north at a glass tower and south at a brick building's glazed door.

| Thing | What | Where | Mark |
|---|---|---|---|
| Centre line | double yellow, faded; a white word painted near the avenue (word slot, blank) | s 5 to 30 | LOOK [L19], [L20] 2018; the street was repaved in 2025 (READ [D3], search excerpt), new marking NOT RESOLVED |
| Trees | two old pears that **lean strongly over the road**, trunks 0.4 to 0.5, bark black when wet | s 56 W and s 70 E; empty pit s 50 W | LOOK [L21], [L22]; CITY |
| Post | brown-black steel pole with bands of tape-like straps next to a square grey post | s 65 W | LOOK [L22] |
| Corner E | post-and-chain round a small lawn, east side of Hinsdale where it meets Cummington | about (374, 134 = -71.10295, 42.34879) | LOOK [D1] p. 2 |
| Avenue end | lamp with a double red banner (blank) | NE corner | LOOK [L19] |

- **Lamps, CITY list of 2016 (4):** **E** -71.10275,42.34939; -71.10275,42.34939; -71.10284,42.34927. **W** -71.10302,42.34942
- **Trees, CITY (4):** **E** red maple 5 in -71.10269,42.34938; Callery pear 21 in -71.10294,42.34883. **W** EMPTY PIT -71.10304,42.34903; Callery pear 20 in -71.10304,42.34897
- **Crossings, MAP (1):** -71.10288,42.34939 ladder, signal, no pads
- **Kerb points without a pad, MAP (2):** **E** -71.10282,42.34938 form not said. **W** -71.10295,42.34940 form not said
- **Bus stops, MAP:** **W** -71.10306,42.34940 shelter yes, bench yes
- **Sign posts, CITY:** E 4, W 3; every post with its plate codes and sizes is in the data file. Traffic and name plates: **E** -71.10283,42.34950 (R3-2, R6-1R); -71.10276,42.34940 (D3-1a)

**Model:** 5.6 wide `service`, no walks, no centre line, no trees, 2 path lamps against 4.

### BLA Blandford, avenue to the south end, s 0 at the avenue (141 m, runs south)
**Different:** crosses the tram tracks at grade beside the stop; south end is a dead end at a brick wall and stairs under a bridge.

| Thing | What | Where | Mark |
|---|---|---|---|
| Crossings | the ladder over the mouth at s 29; track crossing with **gold-yellow strips**; yellow pads on both kerbs | s 5 to 30 | LOOK [L23], [L24], [L25] |
| Signal post | very large black fluted post, ringed bell base on a black ribbed square plinth, carries the mast arm | s 28 E | LOOK [L26], [L27] 2026-03-28 |
| Smaller posts | black pedestrian posts with pyramid bases and buttons; dark green round steel poles | s 5 to 30 both | LOOK [L23] |
| Walk E | brick at the avenue end, concrete ramps set in it | s 28 to 30 E | CITY ramps |
| Low wall W | concrete, black round-topped bollards along it; a leaning white square post with a red plate | s 39 W | LOOK [L28] |
| Hydrant | one | s 39 W | CITY |
| South end | asphalt court under a **blue-painted girder bridge**, public steps up to the bridge, high brick wall, galvanised post | s 120 to 141 | LOOK [L29], [D1]; MAP steps |

- **Lamps, CITY list of 2016 (6):** **E** -71.10052,42.34911; -71.10054,42.34893; -71.10056,42.34881; -71.10077,42.34807. **W** -71.10081,42.34915; -71.10069,42.34906
- **Lamps, MAP (1):** **E** -71.10055,42.34894
- **Hydrants, CITY (1):** **W** -71.10070,42.34905
- **Trees, CITY (6):** **E** Callery pear 8 in -71.10081,42.34806. **W** red maple 5 in -71.10078,42.34915; honeylocust 5 in -71.10072,42.34903; japanese zelkova 25 in -71.10075,42.34893; honeylocust 5 in -71.10075,42.34887; red maple 2 in -71.10088,42.34829
- **Crossings, MAP (7):** -71.10072,42.34940 ladder, signal, no pads; -71.10044,42.34937 ladder, signal, no pads; -71.10044,42.34917 ladder, signal, pads; -71.10074,42.34920 ladder, signal, pads; -71.10062,42.34912 ladder, signal, no pads; -71.10078,42.34873 unpainted; -71.10074,42.34858 ladder
- **Ramps with a pad, MAP (5):** **E** -71.10045,42.34934; -71.10044,42.34920; -71.10046,42.34913. **W** -71.10073,42.34924; -71.10075,42.34916
- **Kerb points without a pad, MAP (12):** **E** -71.10045,42.34930 form not said; -71.10044,42.34924 form not said; -71.10055,42.34911 form not said; -71.10067,42.34857 lowered. **W** -71.10072,42.34937 form not said; -71.10071,42.34934 form not said; -71.10073,42.34926 form not said; -71.10068,42.34912 form not said; -71.10078,42.34875 flush; -71.10079,42.34871 flush; -71.10079,42.34858 lowered; -71.10091,42.34814 raised
- **Signal heads, MAP (3):** **E** -71.10039,42.34936; -71.10063,42.34909. **W** -71.10080,42.34921
- **Furniture, MAP (2):** **E** bike-share dock (for 20) -71.10047,42.34898; cycle rack (rack, for 20) -71.10059,42.34882
- **Sign posts, CITY:** E 9, W 9; every post with its plate codes and sizes is in the data file. Traffic and name plates: **E** -71.10040,42.34932 (R3-2, R6-1R). **W** -71.10074,42.34926 (R3-2, R5-1); -71.10074,42.34926 (R6-1R); -71.10077,42.34925 (R3-2, R5-1, R6-1R)

**Model:** 8.6 m wide for the first 22 m, then 5.6 `service` without walks; two crossings missing (-71.10083,42.34813 and -71.10078,42.34873); 4 lamps against 6, no trees of 6.

### BAB Babbitt, s 0 at St Mary's (130 m, runs east to Cummington)
**Different:** an alley with no kerb and no walk: brick walls straight out of the ground.

| Thing | What | Where | Mark |
|---|---|---|---|
| Floor | "paving stones", 4.9 wide in the list, 6.1 as state plot width | whole length | MAP; no photo shows the floor well, so the stone type is NOT RESOLVED |
| Walls | dark patched common brick, courses changing colour by patches, old white paint ghost; tan ribbed concrete base; steel tube rails on a concrete ramp | N s 78 to 110; S s 96 to 108 | LOOK [L30], [L31], [L32] |
| Plates | black-and-red parking plates fixed to the walls at 1.8 to 2.2 high | seven, both sides | CITY; LOOK [L33] |
| East end | striped lift arm at the mouth (see CUM-1) | s 121 N | LOOK [L08] |
| West end | leaning black square post | at St Mary's | LOOK, 2023 set |

- **Lamps, CITY list of 2016 (1):** **N** -71.10542,42.34933
- **Crossings, MAP (1):** -71.10664,42.34943 unpainted, no pads
- **Furniture, MAP (1):** **N** cycle rack (rack, for 14) -71.10659,42.34948
- **Sign posts, CITY:** N 5, S 4; every post with its plate codes and sizes is in the data file. Traffic and name plates: **N** -71.10523,42.34931 (D3-1)

**Model:** asphalt grey 4.0 wide, no lamp against 1.

## 3. St Mary's Street

One line of road, six characters. The east kerb is Boston, the west kerb is Brookline from Mountfort south to Beacon. Street plates change at Mountfort: green with white on the Boston side, white with black on the Brookline side (LOOK [L34]).

### STM-1 avenue to Babbitt, s 0 at the avenue (77 m, runs south)
**Different:** tram stop crossing, tall banner lamps, brick crossing at the avenue.

| Thing | What | Where | Mark |
|---|---|---|---|
| Avenue crossing | **red brick** surface with a yellow pad at the kerb; gold-yellow strips at the tracks | (76, -3 = -71.10658, 42.35003) and the far side | LOOK [L35] 2018, [L36] 2023; MAP "by surface" |
| Road | one way south, one lane, cars parked on the west kerb | s 20 to 70 | MAP; BRK points |
| Signals | silver mast arm; black pedestrian posts on pyramid bases | s 5 to 32 | LOOK [L35], [L36] |
| Lamps | black avenue lamp with a pair of red banners (blank) | corner | LOOK [L35] |
| Covers | several small square and round lids in the walk by the signal | s 32 W | LOOK [L36] |
| Racks | two of 2 at (67.5, 29.7 = -71.10668, 42.34973) and (65.1, 42.6 = -71.10671, 42.34962), one long row for 14 at (75.2, 57.9 = -71.10658, 42.34948) | E and W | MAP |
| Boxes | grey signal cabinets on the walk | s 8 W | LOOK [L37] |

- **Lamps, CITY list of 2016 (3):** **E** -71.10643,42.34983. **W** -71.10670,42.34986; -71.10674,42.34950
- **Hydrants, CITY (1):** **E** -71.10662,42.34952
- **Crossings, MAP (5):** -71.10668,42.35013 two lines, signal, pads; -71.10644,42.35010 two lines, signal, pads; -71.10674,42.34993 two lines, signal, pads; -71.10646,42.34989 by surface, signal, pads; -71.10661,42.34984 ladder, signal, no pads
- **Ramps with a pad, MAP (12):** **E** -71.10644,42.35004; -71.10640,42.35002; -71.10645,42.34996; -71.10645,42.34993; -71.10646,42.34985; -71.10657,42.34983. **W** -71.10670,42.35010; -71.10674,42.35006 (flush); -71.10675,42.34999 (flush); -71.10673,42.34996; -71.10675,42.34988; -71.10667,42.34985
- **Signal heads, MAP (1):** **E** -71.10636,42.35009
- **Furniture, MAP (2):** **W** cycle rack (stands, for 2) -71.10668,42.34973; cycle rack (stands, for 2) -71.10671,42.34962
- **Sign posts, CITY:** E 6, W 9; every post with its plate codes and sizes is in the data file. Traffic and name plates: **E** -71.10644,42.34985 (D3-1a). **W** -71.10677,42.34997 (R3-4, R5-1, R6-1R)
- **Parking places, BRK:** W 6; points in the data file.

**Model:** 8.6 then 5.3 wide (steps inward where the class changes); the crossing is brick (right in kind); 3 lamps, no racks here; pads brick-red, real yellow.

### STM-2 bridge over the turnpike, s 0 at Babbitt (95 m, runs south)
**Different:** high caged bridge, narrow walks, no trees, wind; view over eight lanes and the railway.

| Thing | What | Where | Mark |
|---|---|---|---|
| Deck | concrete road surface (MAP), one lane, no parking, walks 1.4 to 1.6 E and 1.9 W with granite kerb | s 32 to 85 | CITY, MAP |
| Rail and fence | concrete base about 0.5, then a grey-buff tubular rail with vertical bars, then **tall chain-link curved inward at the top** on steel pipes, about 2.5 to 3 in all | both sides | LOOK [L38], [L39], [L40]; heights ESTIMATE |
| Posts | black perforated square posts with small plates | s 28 to 71 W | same |
| Under it | dark green girders with rust along the lower flange, blank name plate, dark rock-faced stone abutments | seen from the turnpike | LOOK [L41] 2024, [L42] 2022, [L43] 2018 |
| South end | do-not-enter plates 0.76 on both sides, street plate | s 83 W | LOOK [L44]; CITY |

- **Lamps, CITY list of 2016 (2):** **W** -71.10680,42.34922; -71.10688,42.34895
- **Lamps, MAP (1):** **W** -71.10699,42.34902
- **Crossings, MAP (1):** -71.10687,42.34869 two lines, signal, no pads
- **Kerb points without a pad, MAP (3):** **E** -71.10681,42.34868 raised. **W** -71.10692,42.34870 raised; -71.10697,42.34869 raised
- **Signal heads, MAP (1):** **E** -71.10686,42.34872
- **Sign posts, CITY:** E 3, W 11; every post with its plate codes and sizes is in the data file. Traffic and name plates: **E** -71.10669,42.34910 (D3-1). **W** -71.10676,42.34944 (R6-1L); -71.10695,42.34870 (D3-1); -71.10694,42.34870 (NA, R5-1, R7-201aP); -71.10694,42.34870 (R6-1L)
- **Parking places, BRK:** W 4; points in the data file.

**Model:** road 5.3; a bridge gets no lane line, no stop line and no furniture because of its `layer` (`src/markings.js:179`, `:212`; `src/street-furniture-place.js:184`); fence shape not checked here.

### STM-3 Mountfort to Euston, s 0 at Mountfort (83 m, runs south)
**Different:** four-way signal with plain-line crossings; garden walls begin on the south-east.

| Thing | What | Where | Mark |
|---|---|---|---|
| **Crossings** | all four are **two plain white lines, no bars**; faded | (52.2, 145.4 = -71.10686, 42.34869), (58.6, 160.2 = -71.10679, 42.34856), (42.6, 154 = -71.10698, 42.34862), (48.3, 171.4 = -71.10691, 42.34846) (middles, worked out from the kerb points) | MAP; LOOK [L45] 2022 |
| Kerbs | full height at most corners, no pads (points below); lowered at two without a pad | corners | MAP |
| Signals | double-arm truss mast on a dark pole; span wire; black signal post SW | corners | LOOK [L45], [L46], [L47] |
| Corner SE | concrete with a **rounded** granite kerb, planter with stone edge, black posts with chain | s 8 E | LOOK [L48] |
| Red street box | on a black post | (54.9, 170.7 = -71.10683, 42.34846) | MAP; LOOK [L48] |
| Letter box | blue | corner | LOOK [L48] |
| Walk E | concrete, low stone wall, shrubs over it; speckled concrete pole with plates | s 53 E | LOOK [L49], [L50] |

- **Lamps, CITY list of 2016 (2):** **E** -71.10693,42.34810. **W** -71.10699,42.34851
- **Hydrants, CITY (2):** **E** -71.10688,42.34837. **W** -71.10698,42.34847
- **Crossings, MAP (1):** -71.10691,42.34846 two lines, signal, no pads
- **Kerb points without a pad, MAP (3):** **E** -71.10686,42.34845 lowered. **W** -71.10696,42.34846 raised; -71.10709,42.34793 form not said
- **Signal heads, MAP (1):** **E** -71.10692,42.34843
- **Furniture, MAP (1):** **E** red street box -71.10683,42.34846
- **Sign posts, CITY:** E 2, W 2; every post with its plate codes and sizes is in the data file. Traffic and name plates: **W** -71.10698,42.34852 (D3-1)
- **Parking places, BRK:** W 7; points in the data file.

**Model:** ladders on all four arms, pads at all ends, 6 lamps by rule on 2 real ones; shared-lane symbols missing.

### STM-4 Euston to Ivy, s 0 at Euston (87 m, runs south)
**Different:** lawns behind board fences and brick piers east; Brookline houses west.

| Thing | What | Where | Mark |
|---|---|---|---|
| West | low chain-link, leaning round post, letter box, cars along the kerb | s 1 to 60 W; letter box (30.9, 249.5 = -71.10712, 42.34776) | LOOK [L51]; MAP |
| East | brown board fence, brick piers, metal gate, lawn, timber pole with wires, leaf litter at the kerb | s 45 E | LOOK [L52] |
| Map board | one | (32.3, 309.3 = -71.10711, 42.34722) | MAP |
| Ivy corner | concrete poles with green plates, stop sign | s 74 to 83 | LOOK [L53] |
| Euston, Ivy crossings | mapped, unpainted, lowered kerbs without pads | list | MAP |

- **Lamps, CITY list of 2016 (2):** **E** -71.10708,42.34743. **W** -71.10712,42.34774
- **Hydrants, CITY (1):** **E** -71.10699,42.34756
- **Crossings, MAP (1):** -71.10705,42.34754 unpainted, no pads
- **Kerb points without a pad, MAP (3):** **E** -71.10705,42.34758 lowered; -71.10706,42.34751 lowered. **W** -71.10713,42.34779 form not said
- **Furniture, MAP (1):** **W** letter box -71.10712,42.34776
- **Sign posts, CITY:** E 2, W 2; every post with its plate codes and sizes is in the data file.
- **Parking places, BRK:** W 9; points in the data file.

**Model:** ladder drawn at Ivy and Euston where nothing is painted; 5 lamps against 2 listed.

### STM-5 Ivy to Beacon, s 0 at Ivy (99 m, runs south)
**Different:** the smart end: black acorn lantern, ivy-clad elm, ornate black name sign, tram stop beyond.

| Thing | What | Where | Mark |
|---|---|---|---|
| Kerb | sloped granite 0.13 from s 41 W and s 61 E | near Beacon | CITY |
| NW corner | black post with an **acorn lantern on a scrolled arm**, fluted flared base; big elm covered in ivy in a mulch bed with a low black fence; ornate black name sign | s 88 W | LOOK [L54], [L55] |
| Marks | bike symbols on the road; "right lane bike only" plate | s 80 to 95 | LOOK [L55]; CITY |
| E | speckled concrete pole, overhead wires, iron fence | s 83 E | LOOK [L53] |
| Hydrant | **all black** (Brookline) | (45.6, 402.6 = -71.10695, 42.34638) | MAP |
| Bike-share | 15 docks | (39.6, 419.1 = -71.10702, 42.34623), round the corner on Beacon | MAP |
| Crossing at Beacon | pads both ends, ladder with narrow bars (2021) | s 95 | MAP; LOOK [L56] |

- **Lamps, CITY list of 2016 (3):** **E** -71.10701,42.34676; -71.10679,42.34635. **W** -71.10699,42.34647
- **Lamps, MAP (2):** **E** -71.10679,42.34636. **W** -71.10697,42.34628
- **Banner lamp poles, BRK (1):** **W** -71.10696,42.34629
- **Hydrants, CITY (1):** **E** -71.10712,42.34697
- **Hydrants, MAP (1):** **W** -71.10694,42.34638
- **Trees, CITY (1):** **E** red maple 5 in -71.10675,42.34637
- **Crossings, MAP (3):** -71.10697,42.34668 unpainted, no pads; -71.10686,42.34635 ladder, pads; -71.10683,42.34630 painted, form not said, no pads
- **Ramps with a pad, MAP (2):** **E** -71.10682,42.34636. **W** -71.10691,42.34634
- **Kerb points without a pad, MAP (2):** **E** -71.10699,42.34673 flush; -71.10696,42.34666 flush
- **Stop and give-way points, MAP (1):** **E** -71.10687,42.34638
- **Sign posts, CITY:** E 5, W 8; every post with its plate codes and sizes is in the data file. Traffic and name plates: **E** -71.10681,42.34639 (D3-1); -71.10681,42.34639 (D3-1); -71.10678,42.34636 (D3-1); -71.10676,42.34635 (R5-1, R6-1L). **W** -71.10718,42.34677 (D3-1, NA); -71.10698,42.34629 (D3-1)
- **Parking places, BRK:** W 8; points in the data file.

**Model:** 8 lamps against 3; no pads at the unsignalised crossing; real sloped kerb missing.

### STM-6 Beacon to Medfield, s 0 at Beacon (96 m, runs south)
**Different:** brick-red pads, thick 0.18 kerb, shops on the west corner.

| Thing | What | Where | Mark |
|---|---|---|---|
| SE corner | smooth pale concrete, spalled and cracked; granite kerb on the curve 0.15 to 0.2 wide, pale worn top; **brick-red pad**; hedge with a low granite edging | s 6 E | LOOK [L57] 2025-12 |
| Cover | square lid about 0.5 broken into the concrete, orange survey paint round it | s 6 E | same |
| W corner | red shopfront close on the walk | s 10 W | LOOK [L58] |
| Medfield end | brown timber pole with green plates; crossing with pads | s 90 E | LOOK [L59]; MAP |
| Parking | west kerb only | s 15 to 85 W | MAP; BRK |

- **Lamps, CITY list of 2016 (2):** **E** -71.10660,42.34600. **W** -71.10659,42.34560
- **Lamps, MAP (1):** **E** -71.10658,42.34601
- **Hydrants, CITY (1):** **E** -71.10646,42.34567
- **Trees, CITY and BRK (12):** **E** ginkgo 2 in -71.10657,42.34587; norway maple 25 in -71.10656,42.34586; norway maple 3 in -71.10652,42.34577; Norway maple 7 in -71.10650,42.34576; american basswood 9 in -71.10643,42.34561; silver linden green mountain 2 in -71.10644,42.34559. **W** unknown 6 in -71.10667,42.34558; shagbark hickory 36 in -71.10658,42.34555; flowering dogwood 9 in -71.10647,42.34531; crabapple 4 in -71.10651,42.34527; crabapple 5 in -71.10646,42.34528; crabapple 4 in -71.10653,42.34525
- **Crossings, MAP (2):** -71.10667,42.34597 painted, form not said, signal, pads set wrong; -71.10634,42.34528 ladder, pads
- **Ramps with a pad, MAP (2):** **E** -71.10663,42.34598; -71.10628,42.34529
- **Kerb points without a pad, MAP (2):** **W** -71.10674,42.34596 lowered; -71.10641,42.34526 form not said
- **Signal heads, MAP (1):** **E** -71.10666,42.34595
- **Sign posts, CITY:** E 5, W 7; every post with its plate codes and sizes is in the data file. Traffic and name plates: **E** -71.10660,42.34601 (D3-1); -71.10660,42.34600 (D3-1, NA); -71.10627,42.34529 (D3-1). **W** -71.10673,42.34604 (D3-1); -71.10677,42.34595 (R5-1); -71.10677,42.34595 (R6-1L); -71.10643,42.34529 (D3-1)
- **Parking places, BRK:** W 8; points in the data file.

**Model:** 8.6 against 8.0 wide; no trees of 12; no pads at Medfield.

### STM-7 Medfield to Monmouth, s 0 at Medfield (79 m, runs south)
**Different:** one lane, worst road surface on this side ("deficient", MAP), garden beds edged with rough stone.

| Thing | What | Where | Mark |
|---|---|---|---|
| Corner W | timber pole, bed edged with rough blocks | s 5 W | LOOK [L60] |
| Corner E | stop sign on a galvanised post, black fence | s 7 E | LOOK [L61] |
| Middle and south | no photo | | NOT RESOLVED |

- **Hydrants, CITY (1):** **E** -71.10607,42.34487
- **Crossings, MAP (2):** -71.10639,42.34520 ladder, pads; -71.10629,42.34518 two lines
- **Kerb points without a pad, MAP (3):** **E** -71.10623,42.34520 form not said. **W** -71.10637,42.34517 form not said; -71.10635,42.34517 form not said
- **Sign posts, CITY:** E 1, W 1; every post with its plate codes and sizes is in the data file. Traffic and name plates: **W** -71.10639,42.34515 (D3-1, R7-1)

**Model:** 5.3 wide against 8.2; 4 lamps by rule, city lists none.

## 4. Carlton Street

### CAR-1 avenue, bridge, to Mountfort, s 0 at the avenue (154 m, runs south)
**Different:** the widest side street and the one with the most paint.

| Thing | What | Where | Mark |
|---|---|---|---|
| Lanes | north-going: two left-turn lanes, one through, one right; white arrows; one lane south; double yellow line | s 0 to 80 | MAP; LOOK [L62], [L63] 2022 |
| **Green lane** | solid green about 1.5 wide with white edge lines and white bike symbol, **between the through and the right-turn lanes**; at the junction it fans on as green with white dashes | s 0 to 45 | LOOK [L62], [L64] |
| Bridge | concrete base, grey rail with two horizontal pipes and vertical bars, tall black chain-link curved inward; blue and orange painted fascia below, green girders | s 33 to 97 | LOOK (extent MAP) [L65], [L66], [L67] |
| Signals | black mast arms, black gooseneck lamps with bell heads | s 0 to 10 | LOOK [L64] |
| Way sign | tall grey-blue plate with a red top (blank) | s 45 E | LOOK [L68] |
| Striped markers | yellow and black object plates on the nose of the divider | s 50, s 72 W | LOOK [L69], [L70] |
| Crossing | ladder with side lines at the avenue | s 5 | LOOK [L62] |

- **Lamps, CITY list of 2016 (2):** **E** -71.10927,42.35005. **W** -71.10950,42.35008
- **Crossings, MAP (3):** -71.10940,42.35014 ladder, signal, pads; -71.10906,42.34904 two lines, signal, no pads; -71.10911,42.34902 two lines, signal, no pads
- **Ramps with a pad, MAP (2):** **E** -71.10927,42.35013. **W** -71.10954,42.35015
- **Kerb points without a pad, MAP (2):** **E** -71.10902,42.34906 lowered. **W** -71.10916,42.34900 none
- **Signal heads, MAP (1):** **E** -71.10939,42.35011
- **Sign posts, CITY:** E 11, W 8; every post with its plate codes and sizes is in the data file. Traffic and name plates: **E** -71.10928,42.35029 (D3-1); -71.10929,42.35028 (D3-1); -71.10927,42.35010 (R10-15R, R6-1R); -71.10923,42.34987 (D3-1). **W** -71.10960,42.35018 (R5-1, R6-1L); -71.10945,42.34965 (D3-1)

**Model:** 14.7 wide near the avenue (two metres short), then two threads of 4.8; no green, no arrows, no lines on the bridge.

### CAR-2 Mountfort to Euston, s 0 at Mountfort (91 m, runs south)
**Different:** goes one way north with a bike lane on its east side (MAP), old asphalt, timber fence.

| Thing | What | Where | Mark |
|---|---|---|---|
| Road | old pale grey asphalt with wide net-like cracks; double yellow line starting on the curve | s 0 to 30 | LOOK [L71] 2018 |
| Edges | grey board fence about 1.2, lawn with leaves, shingled grey house; in places no kerb to be seen | W and S corner | same |
| Mountfort crossing | plain lines, not a ladder | s 3 | MAP |

- **Trees, BRK (7):** **E** norway maple 14 in -71.10902,42.34867; norway maple 4 in -71.10904,42.34856; norway maple 5 in -71.10908,42.34837; norway maple 7 in -71.10910,42.34826. **W** norway maple 11 in -71.10914,42.34872; norway maple 12 in -71.10917,42.34855; norway maple 20 in -71.10923,42.34825
- **Crossings, MAP (1):** -71.10919,42.34819 ladder, pads
- **Ramps with a pad, MAP (4):** **E** -71.10895,42.34878; -71.10912,42.34817. **W** -71.10910,42.34882; -71.10924,42.34820
- **Signal heads, MAP (1):** **E** -71.10906,42.34878

### CAR-3 Euston to Ivy, s 0 at Euston (88 m, runs south)
**Different:** full canopy of maples (BRK). No photo found; a request to the town in April 2023 speaks of many cracks and uneven slabs in the walk on Carlton (READ, search excerpt [D9]).

- **Trees, BRK (11):** **E** norway maple 5 in -71.10918,42.34788; norway maple 5 in -71.10920,42.34781; norway maple 4 in -71.10923,42.34765; european hornbeam 3 in -71.10926,42.34755; norway maple 8 in -71.10928,42.34745. **W** norway maple 3 in -71.10928,42.34801; silver linden 2 in -71.10930,42.34794; norway maple 5 in -71.10932,42.34780; norway maple 16 in -71.10936,42.34766; norway maple 18 in -71.10937,42.34758; norway maple 11 in -71.10941,42.34743
- **Crossings, MAP (1):** -71.10936,42.34739 ladder, pads
- **Kerb points without a pad, MAP (2):** **E** -71.10929,42.34738 form not said. **W** -71.10941,42.34740 form not said
- **Parking places, BRK:** E 1; points in the data file.

### CAR-4 Ivy to Beacon, s 0 at Ivy (193 m, runs south)
**Different:** longest leafy block; at the Ivy corner an iron fence with granite piers and a granite kerb edge to the garden (READ, search excerpt [D10]); letter box E at (-151.1, 318.3 = -71.10934, 42.34714) (MAP).

- **Banner lamp poles, BRK (1):** **NE** -71.10916,42.34573
- **Trees, BRK (15):** **E** norway maple 11 in -71.10932,42.34714; norway maple 13 in -71.10933,42.34704; norway maple 6 in -71.10932,42.34689; norway maple 7 in -71.10931,42.34658; silver maple 39 in -71.10931,42.34643; norway maple 9 in -71.10930,42.34626. **W** siberian elm 20 in -71.10945,42.34723; american elm 21 in -71.10945,42.34710; honeylocust 14 in -71.10945,42.34692; american elm 13 in -71.10944,42.34686; red maple armstrong 3 in -71.10944,42.34680; silver linden 7 in -71.10944,42.34670; green ash 21 in -71.10955,42.34640; norway maple 7 in -71.10943,42.34616; norway maple 7 in -71.10942,42.34606
- **Crossings, MAP (5):** -71.10938,42.34726 unpainted, pads; -71.10946,42.34637 unpainted; -71.10927,42.34601 unpainted, no pads; -71.10943,42.34600 unpainted, no pads; -71.10922,42.34569 two lines, signal, pads
- **Ramps with a pad, MAP (2):** **NE** -71.10915,42.34571. **SW** -71.10927,42.34568
- **Kerb points without a pad, MAP (2):** **W** -71.10946,42.34643 form not said; -71.10946,42.34628 form not said
- **Signal heads, MAP (1):** **E** -71.10924,42.34572
- **Furniture, MAP (1):** **E** letter box -71.10934,42.34714
- **Parking places, BRK:** E 4; points in the data file.

### CAR-5 Beacon to Monmouth, s 0 at Beacon (229 m, runs south)
**Different:** starts at the tram crossing, ends at a signal of its own at Monmouth ((-97.0, 595.2 = -71.10868, 42.34465)); narrowest part, 7.3.

- **Trees, BRK (7):** **E** sawtooth oak 14 in -71.10892,42.34536; london planetree 2 in -71.10892,42.34526; american elm 30 in -71.10887,42.34513; washington hawthorn 2 in -71.10879,42.34497; sycamore 13 in -71.10869,42.34476. **W** shadblow serviceberry 5 in -71.10884,42.34487; shadblow serviceberry 3 in -71.10874,42.34466
- **Crossings, MAP (5):** -71.10901,42.34531 two lines, signal; -71.10868,42.34465 two lines, signal; -71.10876,42.34456 two lines, signal, pads; -71.10858,42.34460 two lines, signal, pads; -71.10862,42.34453 two lines, signal, pads
- **Ramps with a pad, MAP (6):** **E** -71.10864,42.34466; -71.10860,42.34464. **W** -71.10905,42.34530; -71.10872,42.34464; -71.10877,42.34458; -71.10875,42.34453
- **Kerb points without a pad, MAP (4):** **E** -71.10897,42.34533 form not said; -71.10857,42.34457 lowered; -71.10858,42.34454 lowered. **W** -71.10866,42.34452 lowered
- **Signal heads, MAP (4):** **E** -71.10900,42.34528; -71.10869,42.34467; -71.10854,42.34461; -71.10861,42.34451

**Model for CAR-2 to 5:** one width 8.6 everywhere (real 9.1, then 7.3); 0 of the 40 listed trees; shared-lane symbols missing on CAR-3 to 5; no signal at Monmouth; crossing missing at -71.10862,42.34453; the crossings at Euston and Ivy have pads in the map and none in the model; two crossings at Beacon doubled near -71.10881,42.34504.

## 5. Mountfort Street

### MOU-1 Essex to Carlton, s 0 at Essex (229 m, runs south-east)
**Different:** reads as a motorway ramp: two carriageways, noise wall, green guide signs.

| Thing | What | Where | Mark |
|---|---|---|---|
| Median | raised, concrete, about 1.5 wide, granite kerb both sides, single yellow edge line beside it | s 60 to 200 | LOOK [L72], [L73] 2018 |
| Wall S | brown-grey timber or panel noise wall about 3 high | s 80 to 220 S | LOOK [L74], [L72] |
| Verge N | grass strip, white block building behind | N | LOOK [L75] |
| Marks | bike symbol with double chevron near the median; **green with white edges** at the west end | s 5 to 30; s 100 on | LOOK [L76], [L73] |
| Signs | green guide plates on a grey post; yellow-green diamonds; yellow and black striped marker | s 13 to 33 | LOOK [L77], [L78], [L79] |
| Hydrant | dark blue-black with a silver-white bonnet | W end | LOOK, earlier look at [L80] |
| Lamps | galvanised cobra heads | along | LOOK [L74] |
| Bus stop | post only, no bench | (-171.2, 98.4 = -71.10958, 42.34912) S | MAP |

- **Crossings, MAP (8):** -71.11102,42.35033 ladder, signal, pads; -71.11112,42.35000 painted, form not said, pads; -71.11094,42.35000 painted, form not said, no pads; -71.11086,42.35003 painted, form not said, no pads; -71.11103,42.34992 unpainted, pads; -71.10934,42.34894 unpainted; -71.10917,42.34895 two lines, signal, no pads; -71.10917,42.34892 two lines, signal, no pads
- **Ramps with a pad, MAP (6):** **SW** -71.11109,42.35000; -71.11104,42.34995; -71.11102,42.34989; -71.10935,42.34890; -71.10917,42.34888. **W** -71.11115,42.35001 (flush)
- **Kerb points without a pad, MAP (3):** **NE** -71.10918,42.34899 none. **SW** -71.11098,42.34998 lowered; -71.10934,42.34896 lowered
- **Signal heads, MAP (2):** **E** -71.11092,42.35030. **NE** -71.10930,42.34901
- **Bus stops, MAP:** **SW** -71.10958,42.34911 shelter no, bench no
- **Sign posts, CITY:** E 1, NE 1, SW 2, W 7; every post with its plate codes and sizes is in the data file. Traffic and name plates: **E** -71.11097,42.35023 (R4-7c). **NE** -71.11089,42.35000 (W11-15). **SW** -71.11100,42.34999 (W11-1, W16-7PL); -71.11110,42.34993 (R2-9C, R6-1L). **W** -71.11108,42.35003 (W11-2, W16-7PR)

**Model:** road class trunk 8.1: no walks, 2 lamps; traffic drives 5 to 8 m off the drawn road at Carlton (-71.10852,42.34888); mast pole stands in the crossing at -71.10860,42.34896; crossing missing at -71.10909,42.34903.

### MOU-2 Carlton to St Mary's, s 0 at Carlton (183 m, runs east, climbing)
**Different:** climbs to the bridge head; open to the turnpike on the north; fresh dark asphalt with sealed cracks.

| Thing | What | Where | Mark |
|---|---|---|---|
| Road | dark, straight and web cracks sealed in black, **double yellow line**, no parking | whole | LOOK [L81], [L82] 2022 |
| Walks | concrete, granite kerb both sides | both | same |
| N | chain-link fence and self-sown trees over the turnpike | s 20 to 170 N | LOOK [L83] |
| S | lawns, red shrubs, brick flats, grey board fence about 2 high | S | LOOK [L84], [L85] |
| Poles | timber and concrete, dark hydrant, leaning speed plate | S | LOOK [L86] |
| Bus stop | post, no bench, not lit | (-56.3, 130.9 = -71.10819, 42.34882) N | MAP |
| St Mary's end | span wire and mast signals, lines of the crossing half gone | s 170 | LOOK [L87] |

- **Trees, BRK (3):** **N** american linden 20 in -71.10817,42.34883; american linden 26 in -71.10798,42.34881; american linden 20 in -71.10781,42.34880
- **Crossings, MAP (2):** -71.10805,42.34868 unpainted, no pads; -71.10698,42.34861 two lines, signal, no pads
- **Kerb points without a pad, MAP (1):** **S** -71.10700,42.34854 raised
- **Signal heads, MAP (3):** **N** -71.10892,42.34886; -71.10889,42.34893; -71.10701,42.34862
- **Bus stops, MAP:** **N** -71.10819,42.34882 shelter no, bench no
- **Sign posts, CITY:** N 4; every post with its plate codes and sizes is in the data file.

**Model:** trunk 8.1, no walks (N 2.4 is surveyed); single yellow; ladder at both ends.

### MOU-3 St Mary's to Park Drive, s 0 at St Mary's (69 m, runs east)
**Different:** widest kerb to kerb, both-side bike lanes, highest kerbs (0.17 to 0.18).

| Thing | What | Where | Mark |
|---|---|---|---|
| N | timber poles, dark chain-link with a top rail, vines | N | LOOK [L88], [L89] |
| S | concrete walk, low stone wall with a hedge on it, route plates | S | LOOK [L90], [L91] |
| Marks | double yellow; white bike-lane line S | whole | LOOK [L92] |
| Park Drive end | ladder with worn bars; round cover in the junction | s 62 | LOOK [L89] |

- **Crossings, MAP (1):** -71.10679,42.34857 two lines, signal, no pads
- **Kerb points without a pad, MAP (2):** **N** -71.10678,42.34863 raised. **S** -71.10679,42.34848 lowered
- **Signal heads, MAP (1):** **N** -71.10675,42.34856
- **Sign posts, CITY:** N 1, S 4; every post with its plate codes and sizes is in the data file.

**Model:** 8.1 wide: half; no walks; buffer missing.

### MOU-4 Park Drive to Arundel, s 0 at Park Drive (192 m, runs east; cars go west)
**Different:** quiet, parked nose to tail both sides, **no centre line**, timber poles with wires.

| Thing | What | Where | Mark |
|---|---|---|---|
| Road | dark worn asphalt with square patches and leaves in the gutter | whole | LOOK [L93], [L94] 2022 |
| N | **tall chain-link with brown slats** and vines, big trees behind | s 20 to 190 N | LOOK [L95], [L96] |
| S | clipped hedges, brick flats; dark timber poles with cobra heads, many wires | S | LOOK [L97], [L98] |
| W end | shared green patch, bike symbol and arrow; stop sign on a black perforated post; speckled concrete pole; yellow shrubs | s 5 to 26 | LOOK [L99], [L100], [L101] |
| Private Alley 920 | asphalt mouth over the walk, S side | (161, 176 = -71.10554, 42.34842) and east | MAP; audit item B25 |

- **Hydrants, CITY (2):** **N** -71.10517,42.34831; -71.10391,42.34808
- **Crossings, MAP (2):** -71.10587,42.34838 yes;ladder, pads; -71.10487,42.34815 unpainted, pads
- **Ramps with a pad, MAP (2):** **S** -71.10493,42.34816 (flush); -71.10481,42.34813 (flush)
- **Kerb points without a pad, MAP (1):** **S** -71.10417,42.34801 raised
- **Sign posts, CITY:** N 6, S 9; every post with its plate codes and sizes is in the data file. Traffic and name plates: **N** -71.10581,42.34844 (R5-1); -71.10581,42.34844 (R-1, R6-1L). **S** -71.10582,42.34833 (D3-1); -71.10581,42.34833 (R-1, R5-1, R6-1R)

**Model:** 5.3 wide, so parked cars stand on the walk (audit A4); 6 lamps by rule (the city lists three near the street); no wires or timber poles.

### MOU-5 Arundel to Beacon, s 0 at Arundel (170 m, runs east)
**Different:** dips and rises; ivy fence, then an open view of the turnpike; ends at a big signal the model lacks.

| Thing | What | Where | Mark |
|---|---|---|---|
| N | ivy-covered fence to about s 60, then bare chain-link on a concrete kerb wall | N | LOOK [L102], [L103] |
| S | timber pole at Arundel wrapped in a red paper band; brick houses, steps | s 14 S | LOOK [L104], [L105] |
| Beacon end | speckled concrete pole; black signal mast; black pedestrian post with pyramid base; grey cabinet on a plinth; **yellow** pad; rust-stained concrete wall | s 135 to 151 | LOOK [L106], [L107], [L108] |

- **Lamps, CITY list of 2016 (5):** **N** -71.10241,42.34784. **S** -71.10361,42.34791; -71.10324,42.34785; -71.10291,42.34782; -71.10287,42.34778
- **Hydrants, CITY (1):** **N** -71.10294,42.34793
- **Trees, CITY (5):** **S** accolade elm 2 in -71.10355,42.34791; northern hackberry 2 in -71.10347,42.34789; accolade elm 2 in -71.10340,42.34788; northern hackberry 2 in -71.10332,42.34787; thornless honeylocust 2 in -71.10319,42.34785
- **Crossings, MAP (2):** -71.10280,42.34778 unpainted, no pads; -71.10200,42.34764 ladder, signal, no pads
- **Ramps with a pad, MAP (2):** **NE** -71.10193,42.34767. **SW** -71.10207,42.34761
- **Kerb points without a pad, MAP (3):** **S** -71.10362,42.34791 lowered; -71.10286,42.34778 raised; -71.10271,42.34778 raised
- **Signal heads, MAP (1):** **NE** -71.10203,42.34767
- **Sign posts, CITY:** N 4, NE 2, S 10, SW 1; every post with its plate codes and sizes is in the data file. Traffic and name plates: **S** -71.10361,42.34791 (D3-1); -71.10360,42.34792 (D3-1)

**Model:** no signal and no pads at Beacon; crossing missing at -71.10278,42.34778.

## 6. Ivy and Euston (Brookline)

No open photo of either street was found except at the St Mary's ends, so surfaces between are MAP or ESTIMATE. All walks are tagged concrete; one short piece on the north side of Ivy near x -335 is asphalt (MAP). Kerbs: the state list says none on Euston; the map has "lowered" and "raised" points at the corners. Kerb stone NOT RESOLVED.

### EUS-1 Euston, west end to Carlton, s 0 at the west end (98 m, runs east)
**Different:** no walk on the north at the far west (list).

- **Trees, BRK (6):** **N** american elm 19 in -71.11030,42.34835; norway maple 11 in -71.10977,42.34822. **S** red oak 38 in -71.11045,42.34818; ginkgo 11 in -71.11007,42.34816; norway maple 13 in -71.10971,42.34812; norway maple 7 in -71.10948,42.34809
- **Crossings, MAP (2):** -71.11031,42.34823 unpainted, no pads; -71.10930,42.34811 unpainted, pads
- **Ramps with a pad, MAP (1):** **N** -71.10930,42.34816
- **Kerb points without a pad, MAP (3):** **N** -71.11030,42.34829 lowered. **S** -71.11032,42.34817 lowered; -71.10931,42.34807 form not said

### EUS-2 Euston, Carlton to St Mary's, s 0 at Carlton (180 m, runs east)
**Different:** a double row of 20 littleleaf lindens and one oak, the most regular planting on this side (BRK).

| Thing | What | Where | Mark |
|---|---|---|---|
| St Mary's corner S | Boston plate on a speckled concrete pole | s 171 S | LOOK [L109] |

- **Trees, BRK (21):** **N** chestnut oak 2 in -71.10859,42.34808; littleleaf linden 22 in -71.10833,42.34804; littleleaf linden 15 in -71.10814,42.34802; littleleaf linden 20 in -71.10799,42.34800; littleleaf linden 16 in -71.10781,42.34799; littleleaf linden 11 in -71.10768,42.34797; littleleaf linden 12 in -71.10755,42.34795; littleleaf linden 13 in -71.10742,42.34794; littleleaf linden 14 in -71.10725,42.34792. **S** littleleaf linden 8 in -71.10897,42.34804; littleleaf linden 15 in -71.10885,42.34802; littleleaf linden 15 in -71.10871,42.34800; littleleaf linden 11 in -71.10853,42.34798; littleleaf linden 16 in -71.10842,42.34797; littleleaf linden 37 in -71.10824,42.34794; littleleaf linden 18 in -71.10808,42.34792; littleleaf linden 18 in -71.10793,42.34791; littleleaf linden 20 in -71.10776,42.34789; littleleaf linden 16 in -71.10753,42.34786; littleleaf linden 13 in -71.10736,42.34785; littleleaf linden 12 in -71.10723,42.34782
- **Crossings, MAP (2):** -71.10908,42.34808 unpainted, pads; -71.10711,42.34786 unpainted, no pads
- **Kerb points without a pad, MAP (2):** **N** -71.10907,42.34813 form not said. **S** -71.10908,42.34805 form not said
- **Sign posts, CITY:** S 1; every post with its plate codes and sizes is in the data file. Traffic and name plates: **S** -71.10716,42.34780 (D3-1)
- **Parking places, BRK:** S 1; points in the data file.

### IVY-1 Ivy, west end to the Hawes side, s 0 at the west end (107 m, runs east)
**Different:** a small green square on the north with eight red oaks (BRK).

- **Hydrants, MAP (1):** **N** -71.11166,42.34766
- **Trees, BRK (14):** **N** red oak 31 in -71.11278,42.34779; red oak 25 in -71.11262,42.34778; red oak 29 in -71.11249,42.34775; red oak 31 in -71.11234,42.34772; red oak 30 in -71.11221,42.34772; red oak 2 in -71.11205,42.34770; red oak 2 in -71.11190,42.34768; red oak 22 in -71.11175,42.34766. **S** american linden 13 in -71.11290,42.34768; norway maple 9 in -71.11255,42.34764; norway maple 18 in -71.11235,42.34761; red maple 5 in -71.11209,42.34758; norway maple 4 in -71.11181,42.34755; sargent cherry 2 in -71.11173,42.34755
- **Trees, MAP (8):** **N** -71.11277,42.34778; -71.11268,42.34784; -71.11263,42.34776; -71.11248,42.34774; -71.11233,42.34772; -71.11218,42.34770; -71.11189,42.34767; -71.11176,42.34767
- **Crossings, MAP (2):** -71.11170,42.34757 unpainted, no pads; -71.11163,42.34762 unpainted, no pads
- **Parking places, BRK:** S 1; points in the data file.

### IVY-2 Ivy, on to Carlton, s 0 where IVY-1 ends (189 m, runs east)
**Different:** one way east with **a bike lane against the traffic on the north side**; parked cars on the south (MAP).

- **Trees, BRK (19):** **N** norway maple 18 in -71.11139,42.34759; norway maple 13 in -71.11123,42.34757; norway maple 13 in -71.11107,42.34755; norway maple 11 in -71.11090,42.34753; norway maple 6 in -71.11071,42.34751; norway maple 9 in -71.11037,42.34747; norway maple 13 in -71.11021,42.34746; norway maple 12 in -71.11008,42.34744; norway maple 15 in -71.10997,42.34743; norway maple 18 in -71.10981,42.34741; norway maple 4 in -71.10959,42.34738. **S** red maple 5 in -71.11150,42.34753; sweetgum 4 in -71.11133,42.34751; red maple 3 in -71.11097,42.34746; norway maple 19 in -71.11082,42.34745; silver linden 6 in -71.11069,42.34743; ginkgo 6 in -71.11038,42.34740; green ash 22 in -71.11011,42.34729; chinese elm 2 in -71.10967,42.34731
- **Crossings, MAP (5):** -71.11165,42.34753 unpainted, no pads; -71.11159,42.34756 unpainted, no pads; -71.11053,42.34750 unpainted, no pads; -71.11015,42.34734 unpainted, no pads; -71.10948,42.34733 unpainted, pads
- **Kerb points without a pad, MAP (4):** **N** -71.11157,42.34762 lowered; -71.10947,42.34736 form not said. **S** -71.10949,42.34729 form not said; -71.10946,42.34727 form not said
- **Stop and give-way points, MAP (1):** **N** -71.10949,42.34733

### IVY-3 Ivy, Carlton to St Mary's, s 0 at Carlton (182 m, runs east)
**Different:** oaks (14 of the 17 trees, BRK); the same one-way street and against-traffic bike lane, shared symbols east-going (MAP); do-not-enter and "except bikes" plates at St Mary's (LOOK [L110], [L111]).

- **Lamps, CITY list of 2016 (1):** **N** -71.10726,42.34711
- **Trees, BRK (17):** **N** red oak 4 in -71.10854,42.34725; red oak 15 in -71.10832,42.34723; red oak 7 in -71.10804,42.34720; red oak 7 in -71.10788,42.34717; red oak 12 in -71.10775,42.34716; red oak 11 in -71.10738,42.34712. **S** red oak 10 in -71.10923,42.34726; norway maple 16 in -71.10908,42.34724; pin oak 12 in -71.10888,42.34721; red oak 8 in -71.10868,42.34719; white ash 10 in -71.10858,42.34716; red oak 5 in -71.10848,42.34716; red oak 9 in -71.10819,42.34713; pin oak 6 in -71.10796,42.34710; red oak 6 in -71.10769,42.34707; red oak 4 in -71.10759,42.34706; american elm 2 in -71.10733,42.34703
- **Crossings, MAP (2):** -71.10926,42.34730 unpainted, pads; -71.10727,42.34707 unpainted, no pads
- **Ramps with a pad, MAP (2):** **N** -71.10727,42.34710. **S** -71.10726,42.34701
- **Kerb points without a pad, MAP (3):** **N** -71.10925,42.34734 form not said. **S** -71.10930,42.34726 form not said; -71.10927,42.34727 form not said
- **Stop and give-way points, MAP (1):** **N** -71.10730,42.34707
- **Sign posts, CITY:** N 2, S 3; every post with its plate codes and sizes is in the data file. Traffic and name plates: **N** -71.10727,42.34711 (R6-1R); -71.10726,42.34712 (R3-7bP, R5-1). **S** -71.10732,42.34702 (D3-1); -71.10732,42.34703 (R3-7bP, R5-1, R6-1L); -71.10732,42.34702 (D3-1)

**Model for all five:** Ivy 5.3 wide against 7.3 to 7.9; Euston right within 0.1; trees 7 of 77; against-traffic bike lane drawn as an ordinary two-line lane or not at all; ladder painted at St Mary's where the map says unpainted; crossing missing at -71.11169,42.34762; lamps by rule (26 in all), town lamp places not published.

## 7. Buswell and Arundel

Both are the plain Boston grid street: 10.2 kerb to kerb, walks 2.2 to 2.6, granite, resident parking both sides, street-cleaning plates, no centre line.

### BUS-1 St Mary's to Park Drive, s 0 at St Mary's (144 m, runs north-east)
| Thing | What | Where | Mark |
|---|---|---|---|
| Lamps | **speckled octagonal concrete posts, both sides in facing pairs about every 27 m**, parking plates strapped to them | whole | CITY; LOOK [L112], [L113], [L114] |
| Edges | lawns, mulch beds, clipped hedges, brownstone steps; near Park Drive low posts with chain | both | LOOK [L115], [L116], [L117] |
| Seats | four benches in a small garden | (136.5, 295.1 = -71.10584, 42.34735), (138.6, 297.1 = -71.10581, 42.34733), (141.5, 296.3 = -71.10578, 42.34734), (141.4, 293.5 = -71.10578, 42.34736) | MAP |

- **Lamps, CITY list of 2016 (10):** **N** -71.10705,42.34716; -71.10673,42.34725; -71.10642,42.34734; -71.10612,42.34742; -71.10580,42.34755. **S** -71.10700,42.34707; -71.10668,42.34716; -71.10638,42.34724; -71.10606,42.34733; -71.10573,42.34742
- **Hydrants, CITY (1):** **N** -71.10627,42.34739
- **Trees, CITY (10):** **N** northern hackberry 2 in -71.10693,42.34721; northern hackberry 2 in -71.10683,42.34724; Norway maple 12 in -71.10661,42.34730; red maple 3 in -71.10649,42.34732; pin oak 2 in -71.10633,42.34737. **S** thornless honeylocust 2 in -71.10694,42.34710; thornless honeylocust 2 in -71.10682,42.34713; japanese zelkova 2 in -71.10665,42.34718; chinese elm 2 in -71.10652,42.34721; thornless honeylocust 2 in -71.10610,42.34732
- **Crossings, MAP (1):** -71.10567,42.34750 ladder, no pads
- **Stop and give-way points, MAP (1):** **N** -71.10578,42.34747
- **Furniture, MAP (4):** **S** bench -71.10584,42.34735; bench -71.10581,42.34733; bench -71.10578,42.34734; bench -71.10578,42.34736
- **Sign posts, CITY:** N 11, S 7; every post with its plate codes and sizes is in the data file. Traffic and name plates: **N** -71.10705,42.34718 (D3-1); -71.10704,42.34717 (D3-1)

### BUS-2 Park Drive to Arundel, s 0 at Park Drive (153 m, runs north-east)
**Different:** newest lamp heads; full bike racks at the east end; higher kerb (0.15 to 0.19).

| Thing | What | Where | Mark |
|---|---|---|---|
| New pole | pale grey steel, flared pyramid base, replaces a concrete one | s 67 S | LOOK, 2023 set |
| New head | flat grey head on a short bracket | s 120 N | LOOK [L118] 2026-05-09 |
| Racks | black, full of bikes | s 120 N | LOOK [L119] |
| Edges | hedges, brownstone and brick steps, iron rails | both | LOOK [L120], [L121], [L122] |

- **Lamps, CITY list of 2016 (12):** **N** -71.10539,42.34767; -71.10509,42.34770; -71.10480,42.34778; -71.10453,42.34786; -71.10423,42.34794. **S** -71.10533,42.34753; -71.10505,42.34761; -71.10475,42.34769; -71.10475,42.34769; -71.10447,42.34776; -71.10415,42.34785; -71.10387,42.34793
- **Hydrants, CITY (1):** **N** -71.10498,42.34775
- **Trees, CITY (4):** **N** littleleaf linden 2 in -71.10470,42.34783. **S** japanese zelkova 2 in -71.10480,42.34769; pin oak 2 in -71.10471,42.34771; shingle oak 2 in -71.10436,42.34780
- **Crossings, MAP (2):** -71.10539,42.34758 ladder, no pads; -71.10398,42.34797 unpainted, no pads
- **Kerb points without a pad, MAP (2):** **S** -71.10537,42.34751 lowered; -71.10386,42.34794 raised
- **Stop and give-way points, MAP (1):** **N** -71.10531,42.34760
- **Furniture, MAP (2):** **N** recycling bin -71.10539,42.34768; bin -71.10539,42.34767
- **Sign posts, CITY:** N 10, S 9; every post with its plate codes and sizes is in the data file. Traffic and name plates: **S** -71.10386,42.34794 (D3-1)

### ARU Arundel, Mountfort to Beacon, s 0 at Mountfort (104 m, runs south)
**Different:** the best close view of an old Boston walk (use it as the pattern for this grid).

| Thing | What | Where | Mark |
|---|---|---|---|
| Walk | concrete panels about 1.5 long, **two across**, dark cracks, patched joints, tan-grey | E s 12 | LOOK [L123] 2025-11 |
| Kerb | old granite about 0.2 wide, pale flaking top | E | same |
| Pit | flush earth about 1.2 x 2.4, touching the kerb, no edging | E s 12 | same |
| House foot | rough stone plinth with vents, right behind the walk | both | same |
| Cars | tight to the kerb, both sides | both | same; CITY plates |
| Beacon end | crossing with pads, no signal | s 98 | MAP |

- **Lamps, CITY list of 2016 (4):** **E** -71.10344,42.34761; -71.10342,42.34746. **W** -71.10383,42.34794; -71.10374,42.34780
- **Lamps, MAP (1):** **E** -71.10344,42.34735
- **Trees, CITY (7):** **E** red maple 3 in -71.10359,42.34779; japanese flowering cherry 9 in -71.10352,42.34767. **W** scheduled planting site - fall 2026 0 in -71.10377,42.34787; scheduled planting site - fall 2026 0 in -71.10374,42.34779; red 'october glory' maple 2 in -71.10370,42.34772; accolade elm 7 in -71.10367,42.34764; littleleaf linden 3 in -71.10349,42.34731
- **Crossings, MAP (3):** -71.10372,42.34793 unpainted, no pads; -71.10364,42.34760 unpainted, no pads; -71.10338,42.34724 ladder, pads
- **Ramps with a pad, MAP (1):** **E** -71.10331,42.34725
- **Kerb points without a pad, MAP (3):** **W** -71.10379,42.34793 lowered; -71.10365,42.34761 lowered; -71.10363,42.34757 lowered
- **Stop and give-way points, MAP (1):** **E** -71.10339,42.34727
- **Furniture, MAP (1):** **E** red street box -71.10335,42.34727
- **Sign posts, CITY:** E 4, W 9; every post with its plate codes and sizes is in the data file.

**Model for the three:** 8.6 against 10.2 wide, so parked cars overhang (audit A4); lamps 4, 5 and 3 against 10, 12 and 4; trees 0 of 21; no pads at Arundel and Beacon; doubled crossings near -71.10601,42.34628.

## 8. Park Drive

### PAR-1 Mountfort to Buswell, s 0 at Mountfort (110 m, runs south-east)
**Different:** a small green with memorial, benches and many racks; the narrow start of the drive.

| Thing | What | Where | Mark |
|---|---|---|---|
| Marks | double yellow; white bike-lane line with symbol and arrow on the west side; ladder at Buswell; an in-street yield plate on the centre line | s 5 to 105 | LOOK [L124], [L125], [L126] 2018 |
| W | one-storey brick shop with a rack; map board (133.3, 223.9 = -71.10588, 42.34799); benches in the paved garden | W | LOOK [L124]; MAP |
| E | hedges and lawns; bus flag s 27; route plates s 37 | E | LOOK [L127], [L128] |
| Memorial | **black ornate name sign, two teak benches, a red sloped panel (blank)**, concrete pole beside | s 91 to 96 E | LOOK [L129], [L130] |
| Racks | 12 at (112.7, 218.2 = -71.10613, 42.34804), 31 at (163, 248.4 = -71.10552, 42.34777) | W, E | MAP |
| Warning plates | yellow-green diamonds with walker and bicycle | s 51 to 86 | CITY; LOOK [L126] |
| Hydrant | dark with a pale cap | s 84 E | CITY; LOOK [L126] |

- **Lamps, CITY list of 2016 (2):** **E** -71.10552,42.34772. **S** -71.10608,42.34834
- **Hydrants, CITY (2):** **E** -71.10559,42.34778. **N** -71.10606,42.34849
- **Crossings, MAP (3):** -71.10580,42.34788 unpainted, no pads; -71.10566,42.34792 unpainted, no pads; -71.10561,42.34766 ladder, no pads
- **Kerb points without a pad, MAP (2):** **E** -71.10543,42.34768 lowered. **W** -71.10574,42.34765 lowered
- **Furniture, MAP (15):** **E** bench -71.10566,42.34800; bench -71.10565,42.34798; bench -71.10565,42.34796; bench -71.10555,42.34779; bench -71.10553,42.34779; bench -71.10552,42.34778; cycle rack (rack, for 31) -71.10552,42.34777. **W** bench -71.10606,42.34815; bench -71.10601,42.34807; cycle rack (stands, for 12) -71.10613,42.34804; bench -71.10599,42.34803; bench -71.10587,42.34794; bin -71.10587,42.34792; recycling bin -71.10586,42.34792; bench -71.10585,42.34791
- **Sign posts, CITY:** E 6, N 1, W 7; every post with its plate codes and sizes is in the data file. Traffic and name plates: **E** -71.10546,42.34770 (D3-1). **W** -71.10573,42.34772 (W-6, W16-7PL)

**Model:** 8.1 `trunk` against 10.3, no walks, no lamps, single yellow, 0 of 11 benches.

### PAR-2 Buswell to the circle, s 0 at Buswell (92 m, runs south-east)
**Different:** opens to twice the width; 6 m walks with planters, honeylocusts, shelter, bike-share: the only block here that is a small square in itself.

| Thing | What | Where | Mark |
|---|---|---|---|
| Median | yellow hatching about 1.8 wide between double yellow lines | s 10 to 70 | LOOK [L131], [L132] 2018 |
| Walk | pale concrete 5.8 to 6.1 wide; at the circle corner a **paver band along the kerb**, yellow pad, pale new granite | both | CITY; LOOK [L132] |
| Shelter W | glass, dark frame, flat roof, poster panel at one end (blank), bench inside | bus stop (173, 339.7 = -71.10539, 42.34694) | LOOK [L133]; MAP |
| Stop E | flag plate on a galvanised post, no shelter, no bench | (189.1, 320.3 = -71.10520, 42.34712) | MAP; LOOK [L134] |
| Bike-share | 15 docks with a solar mast | (182.7, 304.6 = -71.10528, 42.34726) E | LOOK [L135]; MAP |
| Letter box | blue, rounded top | (192.7, 332.2 = -71.10516, 42.34701) E | LOOK [L134]; MAP |
| Planters | W: long low planter wall of pale stone behind the shelter, honeylocusts, round iron-hooped bed; E: lawn, brown-stone steps with iron rail, blue wheeled bins by the wall | s 40 to 70 | LOOK [L134], [L133] |
| Boxes | grey signal cabinet beside a black post | s 48 W | LOOK [L133] |
| Lamps | black, bell head on a gooseneck | s 20 to 86 | CITY; LOOK [L133] |

- **Lamps, CITY list of 2016 (7):** **E** -71.10532,42.34732; -71.10519,42.34707. **W** -71.10558,42.34727; -71.10542,42.34702; -71.10522,42.34685; -71.10542,42.34679; -71.10531,42.34674
- **Lamps, MAP (2):** **E** -71.10507,42.34685. **W** -71.10531,42.34680
- **Trees, CITY (6):** **E** pin oak 33 in -71.10522,42.34713; honeylocust 3 in -71.10517,42.34705; honeylocust 3 in -71.10514,42.34697. **W** honeylocust 4 in -71.10545,42.34705; honeylocust 4 in -71.10541,42.34698; honeylocust 3 in -71.10535,42.34688
- **Crossings, MAP (5):** -71.10551,42.34747 ladder, no pads; -71.10551,42.34711 unpainted, pads; -71.10520,42.34717 unpainted, pads; -71.10512,42.34682 ladder, signal, pads; -71.10524,42.34678 ladder, signal, pads
- **Ramps with a pad, MAP (7):** **E** -71.10520,42.34718; -71.10519,42.34716; -71.10507,42.34683. **W** -71.10553,42.34714; -71.10550,42.34710; -71.10529,42.34677; -71.10533,42.34670
- **Kerb points without a pad, MAP (3):** **E** -71.10517,42.34680 flush. **W** -71.10563,42.34743 lowered; -71.10519,42.34680 flush
- **Signal heads, MAP (1):** **W** -71.10525,42.34681
- **Bus stops, MAP:** **E** -71.10520,42.34712 shelter no, bench no. **W** -71.10539,42.34694 shelter yes, bench yes
- **Furniture, MAP (7):** **E** bike-share dock (for 15) -71.10528,42.34726; letter box -71.10515,42.34701; cycle rack (bollard, for 6) -71.10512,42.34693. **W** bench (metal) -71.10539,42.34684; bench (metal) -71.10545,42.34679; bench (backless) -71.10534,42.34679; bench (backless) -71.10541,42.34671
- **Sign posts, CITY:** E 13, W 9; every post with its plate codes and sizes is in the data file. Traffic and name plates: **E** -71.10538,42.34749 (W-6, W16-7PL); -71.10536,42.34741 (T-23(L), W-6, W16-7PL); -71.10512,42.34680 (D3-1); -71.10516,42.34677 (R4-7). **W** -71.10529,42.34667 (D3-1a)

**Model:** two threads of 8.1, 16.2 of 20.6 in all, no walks, no hatching, no trees of 6, 2 lamps of 7, no shelter.

### The circle: Beacon at Park Drive, centre about (197, 374 = -71.10510, 42.34664)
Rebuilt in 2018 (READ [D4]). Before that a design of 2011 (READ [D5]); where the two differ the photos win.

| Thing | What | Where | Mark |
|---|---|---|---|
| Crossings | four ladders with buttons; lengths by the design 18.9 N, 24.7 E, 25.9 S, 32.6 W; bars about 0.3 between side lines | N, E, S, W arms | READ [D5]; LOOK [L136], [L137] |
| Islands | **concrete about 2 m wide with granite kerbs**, D-shaped nose of kerb blocks 0.15 high and 0.2 wide with open joints; the way through is a **gap at road level without pads** | cuts at (203.9, 393.5 = -71.10502, 42.34646), (202.1, 394.1 = -71.10504, 42.34646), (191.5, 355.5 = -71.10517, 42.34680), (189.8, 356.2 = -71.10519, 42.34680), (211.4, 368.7 = -71.10493, 42.34668), (212.1, 370.5 = -71.10492, 42.34667) | MAP flush, no pads; LOOK [L137], [L138] 2026-06, [L139] |
| Pads | **yellow**, all four corners | corner ramps | LOOK [L132], [L140]; MAP |
| Green | bike lane goes over the junction as **green dashes with white edges**; green boxes with bicycle in front of the stop line | Beacon both ways | LOOK [L140] 2021, [L139] 2025 |
| Benches | metal, silver, two seats, with back: nine | (173.1, 351.5 = -71.10539, 42.34684), (206.8, 341.9 = -71.10498, 42.34693), (168.8, 357 = -71.10545, 42.34679), (211.8, 343.7 = -71.10492, 42.34691), (165.8, 363.6 = -71.10548, 42.34673), (183.8, 406.8 = -71.10526, 42.34634), (224.8, 394.2 = -71.10476, 42.34645), (191.1, 408.8 = -71.10517, 42.34632), (258.4, 354.2 = -71.10436, 42.34681) | MAP |
| Backless benches | on rounded granite-block planter edges | (177.4, 357.1 = -71.10534, 42.34679), (203.1, 349.3 = -71.10503, 42.34686), (171.9, 365.4 = -71.10541, 42.34671), (223, 381.1 = -71.10479, 42.34657), (219.1, 390.5 = -71.10483, 42.34649) | MAP; LOOK [L141] |
| Corner lamps | black fluted, lower than the street ones | (180.1, 356.3 = -71.10531, 42.34680), (199.3, 350.6 = -71.10507, 42.34685), (167.7, 370.5 = -71.10546, 42.34667), (217, 353.3 = -71.10486, 42.34682), (215.8, 368.1 = -71.10487, 42.34669), (179.4, 382.2 = -71.10532, 42.34656), (229.4, 375.1 = -71.10471, 42.34663), (177.3, 403.6 = -71.10534, 42.34637), (216.8, 393.2 = -71.10486, 42.34646), (196.7, 404.1 = -71.10511, 42.34637) | MAP; LOOK [L140] |
| Racks | bollard type: 6, 4, 4 | (196, 341.2 = -71.10511, 42.34693), (220.3, 402.6 = -71.10482, 42.34638), (173.1, 406.9 = -71.10539, 42.34634) | MAP |
| Bins | dark twin bins; one black solar type 1.3 high | (212.1, 354.6 = -71.10492, 42.34681), (211.7, 354.8 = -71.10492, 42.34681), (215.3, 354 = -71.10488, 42.34682), (219.2, 400.6 = -71.10483, 42.34640), (219.4, 401 = -71.10483, 42.34639) (solar), (198.1, 411 = -71.10509, 42.34630), (198.5, 411.7 = -71.10508, 42.34630), (158.8, 371.9 = -71.10557, 42.34666) | MAP; LOOK [L142] |
| Red street box | on a black post | (202.9, 356.2 = -71.10503, 42.34680) | MAP; LOOK [L140] |
| Info board | one | (185.2, 379.2 = -71.10525, 42.34659) | MAP |
| Covers | round and oval lids in the corners and the road | N and W corners | LOOK [L142]; places NOT RESOLVED |
| Corner gardens | curved planters, one garden per corner: display, rain, sloped, seating with neighbours' plants; pavers between | four corners | READ [D5]; plants and paver type as built NOT RESOLVED |

**Model:** the south arm crosses its island in six bits with twelve pads (audit A8, B12; `src/markings.js:222-242`) at -71.10529,42.34660; 0 of 14 benches; pads brick-red; no green; no islands as solid stone; doubled crossing at -71.10528,42.34659.

### PAR-3 circle to Medfield, s 0 at the circle (84 m, runs south-east)
**Different:** divided by a long raised island; three lanes in, two out.

| Thing | What | Where | Mark |
|---|---|---|---|
| Median | raised concrete, granite kerb, yellow edge line, sign posts (one bent over) | s 6 to 60 | LOOK [L139], [L143] |
| Walks | concrete 3 to 6 wide, lawns and brick flats behind | both | CITY; LOOK [L144] |
| Posts | galvanised perforated square posts next to round ones, three plates high | s 55 to 80 | LOOK [L144] |
| Hydrant | in the wide E corner | s 38 E | CITY |

- **Lamps, CITY list of 2016 (9):** **E** -71.10489,42.34650; -71.10472,42.34647; -71.10482,42.34632. **W** -71.10529,42.34659; -71.10525,42.34655; -71.10521,42.34644; -71.10503,42.34649; -71.10513,42.34642; -71.10508,42.34629
- **Lamps, MAP (3):** **E** -71.10486,42.34646. **W** -71.10532,42.34656; -71.10511,42.34637
- **Hydrants, CITY (1):** **E** -71.10475,42.34643
- **Crossings, MAP (5):** -71.10530,42.34664 ladder, signal, pads; -71.10523,42.34651 ladder, signal, pads; -71.10508,42.34645 ladder, signal, pads; -71.10495,42.34648 ladder, signal, pads; -71.10475,42.34629 unpainted, no pads
- **Ramps with a pad, MAP (4):** **E** -71.10488,42.34649. **W** -71.10529,42.34661; -71.10525,42.34655; -71.10518,42.34641
- **Kerb points without a pad, MAP (2):** **W** -71.10502,42.34646 flush; -71.10504,42.34646 flush
- **Signal heads, MAP (2):** **E** -71.10492,42.34643. **W** -71.10527,42.34650
- **Furniture, MAP (9):** **E** bench (backless) -71.10483,42.34649; bench (metal) -71.10476,42.34645; bin -71.10483,42.34640; recycling bin (metal) -71.10483,42.34639; cycle rack (bollard, for 4) -71.10482,42.34638. **W** bench (metal) -71.10526,42.34634; bench (metal) -71.10517,42.34632; bin -71.10509,42.34630; recycling bin -71.10508,42.34630
- **Sign posts, CITY:** E 8, W 15; every post with its plate codes and sizes is in the data file. Traffic and name plates: **E** -71.10489,42.34659 (D3-1a). **W** -71.10523,42.34659 (R4-7); -71.10503,42.34647 (R4-7); -71.10502,42.34644 (R10-15R, R10-3, R3-7L); -71.10512,42.34641 (D3-1); -71.10489,42.34622 (R3-7L, R4-7c)

**Model:** 8.1 and 11.4; no walks; 3 lamps of 9.

### PAR-4 bridge over the tram line and south, s 0 north of Medfield (151 m, runs south-east)
**Different:** the bridge with timber rail and chain-link; a tram station at road level; parkway lamps at the south.

| Thing | What | Where | Mark |
|---|---|---|---|
| Median | raised, granite kerb, whole length | s 0 to 150 | LOOK [L145], [L146] 2018 |
| Road | wide net cracks and square patches | s 40 to 90 | LOOK [L147] |
| Bridge | timber rail about 1.0 with chain-link above | s 57 to 88 | LOOK [L148], [L149]; extent MAP |
| Crossing | in the block, with buttons, pads, yellow-green diamonds | s 48 | MAP; LOOK [L148] |
| Stops | shelter with black frame E; benches both | (258.8, 512.9 = -71.10435, 42.34539) E, lit; (246.8, 539.2 = -71.10450, 42.34515) W | MAP; LOOK [L145] |
| Lamps | galvanised cobra on the bridge, black bell lamps on the parkway | list | LOOK [L147], [L146] |
| Station | low house with grey shingle roof, W | s 60 W | LOOK [L147] |
| Letter box | blue | (228.6, 489.3 = -71.10472, 42.34560) | MAP |

- **Lamps, CITY list of 2016 (9):** **NE** -71.10419,42.34507; -71.10404,42.34484. **SW** -71.10434,42.34490; -71.10406,42.34456. **W** -71.10470,42.34559; -71.10448,42.34539; -71.10456,42.34530; -71.10470,42.34519; -71.10460,42.34511
- **Hydrants, CITY (3):** **NE** -71.10410,42.34495. **SW** -71.10437,42.34463. **W** -71.10459,42.34537
- **Crossings, MAP (3):** -71.10444,42.34546 ladder, pads; -71.10456,42.34543 ladder, pads; -71.10430,42.34465 not said
- **Ramps with a pad, MAP (6):** **E** -71.10448,42.34545 (flush); -71.10440,42.34547; -71.10424,42.34543 (flush); -71.10419,42.34539 (flush). **W** -71.10452,42.34544 (flush); -71.10461,42.34542
- **Bus stops, MAP:** **E** -71.10435,42.34539 shelter yes, bench yes. **W** -71.10450,42.34515 shelter yes, bench yes
- **Furniture, MAP (3):** **W** letter box -71.10472,42.34560; ticket machine -71.10448,42.34520; bin -71.10451,42.34518
- **Sign posts, CITY:** E 8, NE 1, SW 3, W 6; every post with its plate codes and sizes is in the data file. Traffic and name plates: **E** -71.10451,42.34546 (W11-2, W12-1); -71.10451,42.34546 (R10-3, W11-2, W12-1); -71.10435,42.34547 (W11-2, W16-7PL). **W** -71.10471,42.34560 (D3-1); -71.10470,42.34560 (D3-1, T-1); -71.10463,42.34539 (R10-3, W11-2)

**Model:** two threads of 8.1; no walks; no marks on the bridge (layer).

## 9. Beacon Street

### BEA-1 Maitland to Mountfort, s 0 at Maitland (190 m, runs west)
**Different:** on the turnpike bridge; two sides built in different decades: smooth new concrete south (2025-26), stony tan concrete north.

| Thing | What | Where | Mark |
|---|---|---|---|
| Walk N | **tan concrete with the stones showing**, grey rectangular patches 0.6 x 1.2 and larger, cracks, red and green survey marks; brick band 1 m deep before the brick building; two post stumps | s 41 to 173 N | LOOK [L150], [L151], [L152] 2026-05 and 06 |
| **Yellow kerb** | kerb top and face painted yellow, worn, over at least 15 m | s 54 to 70 N | LOOK [L151], [L153] |
| Bridge edge N | concrete base about 0.4, **grey metal rail of close vertical bars about 1.1 high, above it chain-link on round pipes that bend inward** to about 3 m | s 70 to 180 N | LOOK [L152], [L154], [L155]; heights ESTIMATE |
| Poles N | **speckled (exposed-stone) concrete poles** standing 0.5 from the kerb, flat LED heads on long brackets | s 70, 139, 173 N | LOOK [L153], [L154]; CITY |
| Kerb zone N | cars parked tight to the kerb; the bike lane runs outside them, painted, no buffer | N | LOOK [L151]; MAP |
| Walk S, new | **smooth pale grey concrete**, pale granite kerb 0.15 with a sharp edge, rectangular lids about 0.4 x 0.6 with rounded corners in a thin metal frame | s 24 to 110 S | LOOK [L156], [L157], [L158] |
| **Paver square S** | dark grey pavers in a fan of courses, bands of pale blue-grey stone 0.6 wide crossing it, a long steel slot joint across walk and road | s 110 to 140 S | LOOK [L157] 2026-05 |
| Bike lane S | at the kerb, about 1.5, white bicycle and arrow, white hatched buffer 0.9, then the parked cars; **slotted grate about 0.9 x 0.45** in it against the kerb | s 60 to 170 S | LOOK [L156], [L158] |
| Walk S, west part | older grey concrete, one long crack, border of blue-grey stone slabs 0.3 along the building; road beside it old, cracked and patched | s 158 to 171 S | LOOK [L159], [L160] |
| Green box S | light green field with white bicycle in the lane before Mountfort | s 171 S | LOOK [L160] |
| Lamps S | black fluted, big ringed bell base about 0.6 across, 0.9 high | s 68, 110 S | LOOK [L157], [L156] |
| **Meters** | black single post with bell foot, dark head with slanted top, about 1.5 high, one per two bays; a plain blue plate 0.3 x 0.46 on a perforated square grey post above | s 54, 110, 173 N; s 68, 110, 158 S | LOOK [L156], [L159], [L155]; CITY |
| Mountfort end | green bike crossing of short bars over the junction, yellow pad N, black mast arm, black posts | s 173 to 190 | LOOK [L155] |
| Building site | concrete barriers and fence at s 0 to 40 S: do not build | S | LOOK [L01], [L156] |

- **Lamps, CITY list of 2016 (14):** **N** -71.10008,42.34813; -71.10053,42.34801; -71.10094,42.34793; -71.10135,42.34782; -71.10143,42.34795; -71.10175,42.34770. **S** -71.09996,42.34790; -71.10001,42.34781; -71.10042,42.34778; -71.10081,42.34767; -71.10124,42.34758; -71.10164,42.34746; -71.10165,42.34739; -71.10175,42.34736
- **Hydrants, CITY (1):** **N** -71.10016,42.34808
- **Trees, CITY (4):** **N** serviceberry 4 in -71.09975,42.34825; serviceberry 5 in -71.09981,42.34824; serviceberry 2 in -71.09995,42.34820. **S** chinese elm 3 in -71.10163,42.34737
- **Trees, MAP (3):** **N** -71.09974,42.34823; -71.09980,42.34821; -71.09993,42.34817
- **Crossings, MAP (3):** -71.10172,42.34754 ladder, signal, pads; -71.10176,42.34760 ladder, signal, pads; -71.10174,42.34744 ladder, signal, pads
- **Ramps with a pad, MAP (3):** **N** -71.10180,42.34767. **S** -71.10166,42.34746; -71.10179,42.34742
- **Signal heads, MAP (2):** **N** -71.10172,42.34761. **S** -71.10172,42.34741
- **Furniture, MAP (1):** **S** cycle rack (stands, for 14) -71.10073,42.34758
- **Sign posts, CITY:** N 12, S 18; every post with its plate codes and sizes is in the data file. Traffic and name plates: **N** -71.10054,42.34803 (D3-1, MP-6B); -71.10139,42.34782 (D3-1). **S** -71.10164,42.34744 (D3-1, R10-3); -71.10167,42.34750 (D3-1); -71.10167,42.34750 (D3-1)

**Model:** 17.2 of 24.3 m; bike lane on one side only; 4 crossings, none signalised; no bridge rail check made here; 0 meters.

### BEA-2 Mountfort to Miner, s 0 at Mountfort (129 m, runs west)
**Different:** kerbside bike lanes on both sides with green at each junction and drive; sunken car park south, a long low brick building north.

| Thing | What | Where | Mark |
|---|---|---|---|
| Junction | **signals on black mast arms**, ladders, buttons, pads | (475.3, 274.1 = -71.10172, 42.34753), (471.9, 267.1 = -71.10176, 42.34760), (473.6, 285 = -71.10174, 42.34744), (452.3, 261.9 = -71.10200, 42.34764), (451.4, 278.7 = -71.10201, 42.34749) | MAP; LOOK [L161] |
| Walk S | **stony tan-grey concrete**, two slabs across with a grass-grown joint, weeds along the kerb; a sawn-off rusty post with the cut hole filled | s 20 to 50 S | LOOK [L162] 2026-05, [L163] 2025-09 |
| Hydrant S | **black with a yellow bonnet**, 0.5 from the kerb | s 29 S | LOOK [L162], [L163]; CITY |
| Fence S | black chain-link about 1.2 above a low verge; cars parked lower down behind it | s 20 to 50 S | LOOK [L162] |
| Bike lane S | dark grey, white line each side, chevron buffer closing toward the junction, **green panel with bicycle and arrow** from s 20 to the junction; kerb strip of older asphalt with cracks | S | LOOK [L162], [L164] |
| Walk S, middle | smoother tan concrete, grey cabinet, flats set back; from s 90 a 5 m wide walk of three slabs across, speckled concrete pole at the kerb, tree in a square earth pit | s 47 to 110 S | LOOK [L164], [L165] |
| Munson post | dark brown round steel pole with a green plate | s 54 S | LOOK [L166] 2025-09 |
| Walk N | 2.1 wide grey concrete; **steel pipe rail with two bars on a low concrete kerb**, behind it a red brick building in a sunken strip with a cream stone coping; square lid about 0.3, round lids in line | s 27 to 70 N | LOOK [L167], [L168] |
| Bike lane N | brown-grey new asphalt, green panel about 3 long, white hatched buffer 0.9 | s 14 to 30 N | LOOK [L167] |
| Walk N, west | tan concrete in two slabs, trees in mulch touching the kerb, short granite kerb stones with a joint every 1 to 2 m, square cast lid about 0.35 | s 70 to 111 N | LOOK [L169], [L170] |
| Miner corner N | green lane with white bicycle and arrow, then **white and green dashes over the side street**; black-green storage box with a round top on short legs, 0.6 x 0.5 x 1.3; round lid with a lattice pattern about 0.6 | s 111 to 125 N | LOOK [L171] |
| Meters | as BEA-1 | s 33, 104 N; s 47, 102 S; a black-green pay kiosk by the wall at s 102 S | LOOK [L168], [L172] |
| **Refuge at Miner and Arundel** | 1.8 deep (six feet), long tapered concrete island and a separate D nose, flush gap | cuts (333.7, 323.9 = -71.10344, 42.34709), (332.9, 321.9 = -71.10345, 42.34711) | READ [D4] [D5]; MAP |
| Lamp at Arundel | four-way, 7 m | (334, 294.4 = -71.10344, 42.34735) | MAP |
| Red box | on the walk | (341.1, 303.8 = -71.10335, 42.34727) | MAP |

- **Lamps, CITY list of 2016 (5):** **N** -71.10210,42.34761; -71.10305,42.34730. **S** -71.10226,42.34742; -71.10270,42.34729; -71.10296,42.34712
- **Hydrants, CITY (3):** **N** -71.10327,42.34725. **S** -71.10212,42.34731; -71.10270,42.34721
- **Trees, CITY (7):** **N** littleleaf linden 8 in -71.10283,42.34739; yoshino flowering cherry 3 in -71.10291,42.34737; littleleaf linden 3 in -71.10300,42.34734; littleleaf linden 2 in -71.10313,42.34729. **S** japanese zelkova 4 in -71.10278,42.34718; accolade elm 2 in -71.10291,42.34714; silver linden 2 in -71.10309,42.34710
- **Crossings, MAP (1):** -71.10201,42.34749 ladder, signal, pads
- **Ramps with a pad, MAP (2):** **N** -71.10209,42.34758. **S** -71.10192,42.34740
- **Signal heads, MAP (1):** **S** -71.10204,42.34748
- **Sign posts, CITY:** N 14, S 14; every post with its plate codes and sizes is in the data file. Traffic and name plates: **N** -71.10206,42.34757 (D3-1); -71.10206,42.34757 (D3-1). **S** -71.10241,42.34727 (D3-1); -71.10241,42.34726 (D3-1)

**Model:** 15.2 against 21.7; no bike lanes at all; 5 crossings, no signal at Mountfort.

### BEA-3 Miner to Aberdeen, s 0 at Miner (69 m, runs west)
**Different:** the narrow middle with the best ladder crossing and tree pits edged in granite.

| Thing | What | Where | Mark |
|---|---|---|---|
| Crossing | bars about 0.3 wide, about 1 apart, between two side lines of 0.3; **yellow pad** set in new concrete | s 8, corner recorded on the south side | LOOK [L173] 2024-10 |
| Pits | square, **edged with granite** at the corner (under repair in 2024); mulched square openings along the kerb | corner s 8; s 40 to 60 N | LOOK [L173], [L174] |
| Kerb | granite, some short stones; new pale lengths | corner s 8 | LOOK [L173] |
| Lamp | black round post, bell head on a gooseneck, about 6 high, with the street plate and a yellow-green diamond on it | same corner | same |
| Bike lane | kerbside, hatched buffer with **white bendable posts**, T marks at the parking bays | both | LOOK [L175] 2018-08 |
| Pay unit | dark grey kiosk 0.35 x 0.3 x 1.6, slanted top; round slotted lid in the walk beside it | s 57 N | LOOK [L174] |

- **Lamps, CITY list of 2016 (3):** **N** -71.10351,42.34718; -71.10386,42.34708. **S** -71.10377,42.34689
- **Hydrants, CITY (1):** **S** -71.10369,42.34693
- **Trees, CITY (10):** **N** red maple 2 in -71.10357,42.34718; accolade elm 7 in -71.10383,42.34711; accolade elm 6 in -71.10394,42.34708; accolade elm 7 in -71.10406,42.34705. **NW** accolade elm 6 in -71.10370,42.34714. **S** red maple 4 in -71.10349,42.34697; accolade elm 8 in -71.10375,42.34691; accolade elm 9 in -71.10385,42.34688; red maple 4 in -71.10395,42.34685. **SE** accolade elm 8 in -71.10362,42.34694
- **Crossings, MAP (2):** -71.10343,42.34707 ladder, pads; -71.10346,42.34713 ladder, pads
- **Ramps with a pad, MAP (3):** **N** -71.10345,42.34722; -71.10348,42.34718. **S** -71.10341,42.34702
- **Kerb points without a pad, MAP (2):** **S** -71.10344,42.34709 flush; -71.10345,42.34710 flush
- **Sign posts, CITY:** N 6, NW 1, S 8, SE 2; every post with its plate codes and sizes is in the data file. Traffic and name plates: **N** -71.10352,42.34718 (D3-1); -71.10353,42.34718 (D3-1); -71.10353,42.34718 (W11-2, W16-7PL). **S** -71.10343,42.34699 (D3-1); -71.10344,42.34700 (W-6, W16-7PL)

**Model:** splits in two threads of 5.3 for the first 34 m, so 10.6 m of road is drawn where 21.2 is real; no bike lanes, no posts.

### BEA-4 Aberdeen to the circle, s 0 at Aberdeen (83 m, runs west)
**Different:** lawns edged in rounded red sandstone, iron fences, honey-coloured flats.

| Thing | What | Where | Mark |
|---|---|---|---|
| Edges | lawn edged with rounded orange-red sandstone kerbs, stone steps, low iron fence, hedges | both | LOOK [L176], [L177] |
| Storage box | dark grey-green steel, round top, 0.6 x 0.5 x 1.3 | N s 7 | LOOK [L176] |
| Lamps | black fluted, gooseneck | list | LOOK [L178] |
| Marks | bendable posts and hatching to about s 60, then green box and turn lane | both | LOOK [L179], [L141] |
| Island nose | see the circle | s 76 | LOOK [L138] |

- **Lamps, CITY list of 2016 (9):** **N** -71.10429,42.34697; -71.10466,42.34686; -71.10501,42.34691; -71.10501,42.34678. **S** -71.10419,42.34678; -71.10450,42.34680; -71.10458,42.34667; -71.10484,42.34658; -71.10491,42.34668
- **Lamps, MAP (3):** **N** -71.10486,42.34682. **S** -71.10471,42.34663; -71.10487,42.34669
- **Hydrants, CITY (1):** **N** -71.10440,42.34694
- **Trees, CITY (11):** **N** accolade elm 5 in -71.10417,42.34701; accolade elm 6 in -71.10428,42.34698; accolade elm 5 in -71.10438,42.34696; accolade elm 5 in -71.10448,42.34693; accolade elm 5 in -71.10459,42.34689; accolade elm 5 in -71.10468,42.34687. **S** red maple 4 in -71.10421,42.34678; american elm 5 in -71.10429,42.34675; american elm 8 in -71.10439,42.34671; american elm 4 in -71.10449,42.34669; american elm 5 in -71.10459,42.34666
- **Crossings, MAP (2):** -71.10495,42.34674 ladder, signal, pads; -71.10490,42.34663 ladder, signal, pads
- **Ramps with a pad, MAP (2):** **N** -71.10496,42.34679. **S** -71.10487,42.34659
- **Kerb points without a pad, MAP (2):** **S** -71.10492,42.34667 flush; -71.10493,42.34668 flush
- **Signal heads, MAP (1):** **S** -71.10488,42.34676
- **Furniture, MAP (10):** **N** bench (metal) -71.10492,42.34691; bin -71.10488,42.34682; bin -71.10492,42.34681; bench (metal) -71.10498,42.34693; recycling bin -71.10492,42.34681; bench (backless) -71.10503,42.34686; red street box -71.10503,42.34680. **S** bench (metal) -71.10436,42.34681; bench -71.10470,42.34656; bench (backless) -71.10479,42.34657
- **Sign posts, CITY:** N 9, S 9; every post with its plate codes and sizes is in the data file. Traffic and name plates: **N** -71.10485,42.34682 (D3-1). **S** -71.10415,42.34679 (D3-1); -71.10487,42.34669 (R3-7L); -71.10495,42.34667 (R3-2, R4-7)

**Model:** no trees of 11; bike lane one side.

### BEA-5 circle to St Mary's, beside the tram portal, s 0 at the circle (114 m, runs west)
**Different:** the tram comes up out of the ground between the two halves.

| Thing | What | Where | Mark |
|---|---|---|---|
| Walk N | at the kerb a band about **2.5 wide of grey-brown concrete pavers in running bond, courses along the street**; plain concrete on the house side | N | LOOK [L180], [L181] 2025-12, [L182] 2026-09 |
| Kerb N | pale straight granite about 0.15 | N | same |
| Trees N | red maples with pale grey bark, trunks 0.15 to 0.25, in mulched square openings about 1.5 of the paver band; a second row by the house fences | N | same; CITY |
| Pay unit | black-green kiosk about 0.35 x 0.3 x 1.5, slanted top, on a small concrete pad; plate beside it on a grey perforated post | s 26, 47, 65 N | LOOK [L183], [L180]; CITY |
| Bike lane N | at the kerb, white line, hatched buffer, bendable posts | N | LOOK [L184] 2021 |
| Road | round lids about 0.5 on the concrete side of the walk, leaves in the kerb line | N | LOOK [L180] |
| **Portal wall** | weathered concrete parapet with sunk panels and a coping, chips; **the south wall is thick with ivy** near Keswick; strip of pavers about 0.5 wide with a granite kerb at its foot | both sides of the pit, 12.2 to 12.5 apart | LOOK [L185], [L186]; CITY |
| Walk S | 3.4 then 2.9; accolade elms in the lawn strip; black fence | S | CITY; LOOK [L187] (granite gate posts, iron rail, hedges) |
| Hydrants | black with yellow bonnet at Keswick; the map gives an all-black one N | (156.7, 373 = -71.10559, 42.34665) | LOOK, 2023 set; MAP |

- **Lamps, CITY list of 2016 (9):** **N** -71.10567,42.34664; -71.10562,42.34651; -71.10597,42.34641; -71.10609,42.34653. **S** -71.10545,42.34651; -71.10549,42.34630; -71.10557,42.34643; -71.10587,42.34633; -71.10582,42.34621
- **Lamps, MAP (5):** **N** -71.10571,42.34650; -71.10609,42.34651; -71.10634,42.34632. **NW** -71.10663,42.34637. **S** -71.10627,42.34624
- **Hydrants, CITY (2):** **N** -71.10560,42.34667. **NW** -71.10665,42.34638
- **Hydrants, MAP (1):** **N** -71.10559,42.34665
- **Trees, CITY (21):** **N** red maple 2 in -71.10562,42.34664; red maple 5 in -71.10570,42.34664; red maple 9 in -71.10583,42.34661; red maple 5 in -71.10589,42.34656; red maple 11 in -71.10596,42.34658; red maple 5 in -71.10603,42.34652; red maple 6 in -71.10614,42.34653; red maple 5 in -71.10621,42.34648; red maple 3 in -71.10631,42.34648; red maple 3 in -71.10638,42.34643; red maple 5 in -71.10648,42.34643; red maple 5 in -71.10656,42.34639. **NW** red maple 5 in -71.10666,42.34639. **S** accolade elm 6 in -71.10542,42.34633; accolade elm 6 in -71.10555,42.34629; accolade elm 6 in -71.10568,42.34626; japanese flowering cherry 9 in -71.10610,42.34615; accolade elm 12 in -71.10621,42.34611; accolade elm 12 in -71.10631,42.34609; accolade elm 12 in -71.10639,42.34606. **SE** accolade elm 12 in -71.10648,42.34605
- **Stop and give-way points, MAP (1):** **N** -71.10543,42.34657 give way
- **Furniture, MAP (2):** **N** bin -71.10557,42.34666. **S** cycle rack (bollard, for 4) -71.10539,42.34634
- **Sign posts, CITY:** N 7, NW 1, S 5, SE 2; every post with its plate codes and sizes is in the data file. Traffic and name plates: **S** -71.10603,42.34631 (R3-2, R6-1R). **SE** -71.10672,42.34610 (R3-2, R6-1R)

**Model:** 8.6 against 14.9 and 12.1; pavers absent; bike lane one side; 124 m of Beacon's lane lies over the kerb at -71.10649,42.34628 (audit B13).

### BEA-6 St Mary's to Carlton (Brookline), s 0 at St Mary's (206 m, runs west)
**Different:** wide tram median with platforms, big elms and oaks, black overhead-wire poles; angled parking begins further west.

| Thing | What | Where | Mark |
|---|---|---|---|
| Platforms | concrete walks, black picket fence about 1.1, shelter with black frame, glass and a **grey ribbed barrel roof**, station plate green and white (blank), twin dark grey bins | s 5 to 65, middle | LOOK [L188], [L189] |
| Wire poles | black, flared square bases | along the median | LOOK [L189], [L190] |
| Lamps | black fluted posts with acorn lantern; banner poles by the town's list | N and S walks | LOOK [L189]; BRK |
| Platform crossing | **signal**, pads | (0.4, 437.7 = -71.10750, 42.34606), pads (1.7, 441.1 = -71.10748, 42.34603), (-2, 431.3 = -71.10752, 42.34612) | MAP |
| Plates | "stop here on red" for riders of the platform crossing (word slot, blank) | s 56 N | LOOK [L191] |
| Beds | mulch, low black tree fences about 0.4 with scroll tops, twin dark grey bins by them | N s 56 | LOOK [L189] |
| Name signs | black plate with an ornate top on a black post (blank), clipped yew hedges, yellow maple | S s 14 | LOOK [L192] |
| Shop side | red striped awnings, picket fence round a terrace | N s 56 | LOOK [L189] |

- **Lamps, MAP (2):** **N** -71.10729,42.34622; -71.10738,42.34606
- **Banner lamp poles, BRK (17):** **N** -71.10727,42.34621; -71.10737,42.34605; -71.10760,42.34612; -71.10786,42.34605; -71.10814,42.34597; -71.10845,42.34589; -71.10869,42.34582; -71.10901,42.34572; -71.10907,42.34557. **S** -71.10690,42.34602; -71.10691,42.34592; -71.10718,42.34585; -71.10760,42.34573; -71.10792,42.34564; -71.10821,42.34556; -71.10856,42.34546; -71.10886,42.34538
- **Trees, BRK (49):** **N** american elm 20 in -71.10701,42.34628; american elm 18 in -71.10721,42.34624; american elm 4 in -71.10730,42.34606; american elm 24 in -71.10737,42.34619; american elm 4 in -71.10741,42.34604; american elm 4 in -71.10748,42.34616; american elm 4 in -71.10754,42.34599; american elm 4 in -71.10765,42.34611; american elm 4 in -71.10768,42.34596; american elm 24 in -71.10782,42.34607; american elm 16 in -71.10798,42.34602; american elm 4 in -71.10809,42.34599; american elm 20 in -71.10820,42.34597; american elm 16 in -71.10838,42.34591; london planetree 10 in -71.10849,42.34588; london planetree 10 in -71.10864,42.34584; american elm 4 in -71.10875,42.34582; american elm 12 in -71.10886,42.34578; london planetree 4 in -71.10897,42.34576. **S** american elm 4 in -71.10692,42.34603; american elm 4 in -71.10698,42.34601; american elm 24 in -71.10696,42.34590; american elm 4 in -71.10705,42.34599; american elm 7 in -71.10714,42.34586; pin oak 5 in -71.10722,42.34584; sycamore 14 in -71.10737,42.34579; american elm 4 in -71.10751,42.34575; red oak 16 in -71.10765,42.34571; american elm 4 in -71.10774,42.34569; american elm 18 in -71.10784,42.34566; american elm 30 in -71.10794,42.34574; red oak 3 in -71.10800,42.34562; sawtooth oak 12 in -71.10809,42.34578; pin oak 3 in -71.10814,42.34568; sawtooth oak 12 in -71.10823,42.34574; red oak 3 in -71.10815,42.34558; pin oak 9 in -71.10832,42.34563; red oak 18 in -71.10828,42.34554; red oak 24 in -71.10844,42.34568; red oak 3 in -71.10845,42.34549; pin oak 3 in -71.10855,42.34557; red oak 20 in -71.10862,42.34563; pin oak 10 in -71.10867,42.34555; red oak 6 in -71.10865,42.34544; london planetree 8 in -71.10874,42.34560; red oak 16 in -71.10887,42.34556; sawtooth oak 12 in -71.10886,42.34550; red oak 12 in -71.10882,42.34539; pin oak 4 in -71.10898,42.34553
- **Crossings, MAP (4):** -71.10684,42.34600 not said, signal, pads; -71.10750,42.34606 two lines, signal, pads; -71.10891,42.34543 two lines, signal; -71.10904,42.34564 two lines, signal
- **Ramps with a pad, MAP (7):** **N** -71.10748,42.34603; -71.10752,42.34612; -71.10907,42.34570; -71.10903,42.34562. **S** -71.10893,42.34546; -71.10900,42.34546; -71.10902,42.34551
- **Kerb points without a pad, MAP (3):** **S** -71.10681,42.34596 lowered; -71.10686,42.34603 lowered; -71.10889,42.34538 form not said
- **Signal heads, MAP (3):** **N** -71.10746,42.34607; -71.10900,42.34565. **S** -71.10688,42.34599
- **Furniture, MAP (2):** **N** bike-share dock (for 15) -71.10702,42.34623; bin -71.10770,42.34593
- **Sign posts, CITY:** N 13, S 9; every post with its plate codes and sizes is in the data file. Traffic and name plates: **N** -71.10682,42.34619 (R3-2, R6-1R); -71.10698,42.34629 (D3-1); -71.10709,42.34611 (D3-1). **S** -71.10675,42.34607 (D3-1); -71.10684,42.34593 (D3-1); -71.10684,42.34593 (D3-1); -71.10690,42.34602 (R6-1R); -71.10690,42.34602 (R5-1); -71.10709,42.34597 (D3-1)
- **Parking places, BRK:** N 48, S 25; points in the data file.

**Model:** no bike track; tram bed is a painted strip (audit B14, `src/ground.js:520-526`); 0 of 49 trees, which stand in five rows: N walk 22.4 from the middle of the median, S walk 19.5, median edges 7 to 9, and seven down its middle; crossings missing at -71.10705,42.34607 and -71.10901,42.34549.

### BEA-7 Carlton to Chilton, s 0 at Carlton (161 m, runs west)
**Different:** cars parked at an angle against the median on the west-going side, straight at the outer kerb (MAP); lilacs among the oaks (BRK). No photo: surfaces and lamp type NOT RESOLVED. Letter box S (-265.6, 575.4 = -71.11073, 42.34483) (MAP).

- **Banner lamp poles, BRK (5):** **N** -71.10936,42.34563; -71.10966,42.34556; -71.10995,42.34548. **S** -71.10921,42.34529; -71.10949,42.34521
- **Trees, BRK (52):** **N** japanese tree lilac 3 in -71.10924,42.34549; japanese tree lilac 3 in -71.10928,42.34550; london planetree 12 in -71.10943,42.34563; red oak 9 in -71.10956,42.34558; london planetree 30 in -71.10976,42.34554; red oak 9 in -71.11005,42.34546; red oak 16 in -71.11021,42.34541; red oak 18 in -71.11037,42.34536; sawtooth oak 4 in -71.11052,42.34533; japanese tree lilac 3 in -71.11063,42.34512; japanese tree lilac 3 in -71.11069,42.34510; american elm 30 in -71.11082,42.34525; london planetree 30 in -71.11073,42.34505; sawtooth oak 14 in -71.11095,42.34521. **NW** japanese tree lilac 3 in -71.11051,42.34515; japanese tree lilac 3 in -71.11057,42.34513; london planetree 24 in -71.11066,42.34528. **S** american elm valley forge ? in -71.10914,42.34531; red oak 12 in -71.10920,42.34539; red oak 18 in -71.10931,42.34537; pin oak 3 in -71.10936,42.34542; red oak 4 in -71.10929,42.34526; honeylocust 8 in -71.10943,42.34541; red oak 14 in -71.10941,42.34523; sawtooth oak 4 in -71.10950,42.34531; pin oak 36 in -71.10955,42.34538; red oak 3 in -71.10955,42.34519; pin oak 24 in -71.10965,42.34534; sawtooth oak 4 in -71.10961,42.34528; callery pear aristocrat 6 in -71.10975,42.34532; pin oak 14 in -71.10978,42.34523; red oak 12 in -71.10979,42.34513; red oak 24 in -71.10987,42.34529; sawtooth oak 4 in -71.10999,42.34525; pin oak 16 in -71.10998,42.34519; red oak 40 in -71.10996,42.34508; sawtooth oak 3 in -71.11009,42.34523; pin oak 12 in -71.11013,42.34514; red oak 3 in -71.11011,42.34504; red oak 30 in -71.11020,42.34519; red oak 30 in -71.11032,42.34515; american elm 40 in -71.11029,42.34500; red oak 24 in -71.11045,42.34512; sawtooth oak 3 in -71.11058,42.34508; american elm 3 in -71.11053,42.34493; sawtooth oak 4 in -71.11063,42.34500; american elm 3 in -71.11061,42.34491; sawtooth oak 8 in -71.11074,42.34497; american elm 3 in -71.11073,42.34487; american hornbeam 2 in -71.11077,42.34475. **SE** pin oak 36 in -71.11048,42.34505; pin oak 16 in -71.11045,42.34495
- **Crossings, MAP (3):** -71.10929,42.34558 two lines, signal, pads; -71.11083,42.34515 two lines, signal; -71.11096,42.34502 two lines, signal
- **Ramps with a pad, MAP (3):** **N** -71.10927,42.34555; -71.10932,42.34562. **S** -71.11081,42.34482
- **Kerb points without a pad, MAP (3):** **N** -71.11077,42.34510 form not said; -71.11088,42.34521 form not said; -71.11086,42.34505 form not said
- **Signal heads, MAP (2):** **N** -71.11079,42.34516. **S** -71.10915,42.34536
- **Furniture, MAP (1):** **S** letter box -71.11073,42.34483
- **Parking places, BRK:** N 45, NW 1, S 18, SE 1; points in the data file.

### BEA-8 Chilton to the map edge, s 0 at Chilton (110 m, runs west)
**Different:** signals at Hawes: (-273.3, 538.8 = -71.11083, 42.34515), (-283.9, 553.5 = -71.11095, 42.34502), (-275.7, 576.7 = -71.11085, 42.34481) (MAP). No photo.

- **Trees, BRK (29):** **N** red oak 16 in -71.11113,42.34515; pin oak 3 in -71.11109,42.34498; japanese tree lilac 3 in -71.11113,42.34501; japanese tree lilac 3 in -71.11116,42.34501; japanese tree lilac 3 in -71.11120,42.34499; sawtooth oak 18 in -71.11129,42.34511; japanese tree lilac 3 in -71.11123,42.34499; japanese tree lilac 3 in -71.11126,42.34498; japanese tree lilac 3 in -71.11130,42.34496; japanese tree lilac 3 in -71.11134,42.34495; pin oak 4 in -71.11137,42.34492; sycamore 30 in -71.11149,42.34506; sawtooth oak 18 in -71.11162,42.34502; sawtooth oak 14 in -71.11176,42.34498; sawtooth oak 10 in -71.11191,42.34494; red oak 18 in -71.11192,42.34472; sawtooth oak 18 in -71.11205,42.34490; red oak 3 in -71.11218,42.34487. **S** red oak 8 in -71.11119,42.34474; red oak 10 in -71.11132,42.34470; red oak 10 in -71.11139,42.34469; red oak 12 in -71.11147,42.34466; sawtooth oak 10 in -71.11158,42.34464; red oak 18 in -71.11183,42.34456; pin oak 3 in -71.11191,42.34465; red oak 12 in -71.11192,42.34454; pin oak 3 in -71.11208,42.34460; red maple columnare 10 in -71.11210,42.34467; red oak 3 in -71.11221,42.34464
- **Crossings, MAP (2):** -71.11086,42.34481 two lines, signal, pads; -71.11102,42.34482 two lines, signal
- **Ramps with a pad, MAP (1):** **S** -71.11090,42.34480
- **Kerb points without a pad, MAP (5):** **N** -71.11104,42.34500 form not said. **S** -71.11100,42.34480 form not said; -71.11107,42.34488 form not said; -71.11109,42.34493 form not said; -71.11106,42.34487 form not said
- **Signal heads, MAP (2):** **S** -71.11084,42.34479; -71.11106,42.34481
- **Parking places, BRK:** N 35, S 8; points in the data file.

**Model for both:** 16 and 13 lamps by rule; 0 of 81 trees; no signal at Hawes; crossings missing at -71.11108,42.34490 and -71.11183,42.34470.

## 10. Side streets south of Beacon

### KES Keswick, s 0 at Beacon (101 m, runs south; cars go north)
**Different:** cherries and young oaks; parked cars on the east only.

| Thing | What | Where | Mark |
|---|---|---|---|
| Poles | speckled concrete both sides, plates strapped on | list | LOOK [L193], [L194] |
| Beacon corner | dark storage box with a round top, stop sign on a galvanised post, hydrant with yellow bonnet; crossing with pads; the ivy wall of the portal closes the view | s 15 | LOOK [L186], 2023 set; MAP |

- **Lamps, CITY list of 2016 (7):** **E** -71.10589,42.34615; -71.10575,42.34587; -71.10557,42.34551. **W** -71.10599,42.34612; -71.10594,42.34602; -71.10575,42.34564; -71.10567,42.34548
- **Lamps, MAP (3):** **E** -71.10589,42.34621; -71.10589,42.34616. **W** -71.10600,42.34614
- **Hydrants, CITY (2):** **W** -71.10603,42.34615; -71.10591,42.34596
- **Hydrants, MAP (1):** **W** -71.10605,42.34618
- **Trees, CITY (12):** **E** japanese flowering cherry 4 in -71.10584,42.34621; Callery pear 16 in -71.10584,42.34605; swamp white oak 3 in -71.10577,42.34593; Callery pear 15 in -71.10571,42.34581; red oak 29 in -71.10566,42.34572; red oak 38 in -71.10563,42.34567; red oak 26 in -71.10559,42.34560. **W** japanese flowering cherry 16 in -71.10593,42.34601; red maple 3 in -71.10586,42.34587; japanese flowering cherry 11 in -71.10583,42.34581; japanese flowering cherry 9 in -71.10577,42.34571; japanese flowering cherry 8 in -71.10573,42.34561
- **Crossings, MAP (2):** -71.10595,42.34616 painted, form not said; -71.10561,42.34547 unpainted, pads
- **Ramps with a pad, MAP (2):** **E** -71.10591,42.34617. **W** -71.10600,42.34615
- **Stop and give-way points, MAP (1):** **E** -71.10594,42.34613
- **Sign posts, CITY:** E 6, W 7; every post with its plate codes and sizes is in the data file. Traffic and name plates: **E** -71.10589,42.34622 (R3-7R); -71.10589,42.34616 (R5-1); -71.10589,42.34616 (R6-1L). **W** -71.10599,42.34613 (D3-1, R5-1, R6-1R); -71.10567,42.34549 (D3-1)

### MED Medfield, s 0 at Park Drive (151 m, runs west; one way west)
**Different:** narrow walk between a stone wall with wisteria and parked cars.

| Thing | What | Where | Mark |
|---|---|---|---|
| Walk N | narrow, cracked concrete; pale granite kerb; **black iron rail on a low stone wall, wisteria over it** | s 45 N | LOOK [L195] 2026-06 |
| Road | long straight patches | s 45 | same |
| Parking | south only | S | MAP; CITY |
| Ends | pads at Park Drive and St Mary's | s 5, s 145 | MAP |

- **Lamps, CITY list of 2016 (6):** **N** -71.10527,42.34566; -71.10533,42.34553; -71.10598,42.34546; -71.10618,42.34530. **S** -71.10487,42.34557; -71.10572,42.34534
- **Hydrants, CITY (1):** **N** -71.10575,42.34542
- **Trees, CITY (4):** **S** chinese elm 2 in -71.10525,42.34547; green ash 18 in -71.10541,42.34544; apple/crabapple 6 in -71.10555,42.34538; common sweetgum 4 in -71.10584,42.34530
- **Crossings, MAP (4):** -71.10478,42.34565 ladder, pads; -71.10518,42.34559 unpainted; -71.10520,42.34548 unpainted, no pads; -71.10597,42.34537 not said
- **Ramps with a pad, MAP (2):** **N** -71.10480,42.34569. **S** -71.10477,42.34562
- **Sign posts, CITY:** N 7, S 9; every post with its plate codes and sizes is in the data file. Traffic and name plates: **N** -71.10513,42.34559 (R6-1L, T-1); -71.10513,42.34559 (R5-1); -71.10626,42.34529 (D3-1); -71.10627,42.34528 (R5-1). **S** -71.10592,42.34529 (R3-2, R6-1R); -71.10621,42.34521 (R-1, R5-1, R6-1R)

### ABE Aberdeen, s 0 at Beacon (127 m, runs south)
**Different:** the oldest walk: slabs about 1.5, two across, tan; kerb stones as wide as 0.25; **a lamp post standing in the middle of the walk** (1.5 wide); orange survey paint; a grey painted house foot right on the walk (LOOK [L196], [L197] 2024-11).

- **Lamps, CITY list of 2016 (4):** **E** -71.10395,42.34674; -71.10368,42.34619. **W** -71.10393,42.34645; -71.10364,42.34588
- **Hydrants, CITY (2):** **E** -71.10373,42.34632; -71.10352,42.34588
- **Trees, CITY (4):** **E** silver linden 2 in -71.10374,42.34631; american hornbeam 2 in -71.10358,42.34600. **W** japanese zelkova 4 in -71.10375,42.34611; japanese zelkova 5 in -71.10372,42.34604
- **Crossings, MAP (3):** -71.10404,42.34680 ladder, pads; -71.10396,42.34651 unpainted, no pads; -71.10383,42.34650 unpainted, no pads
- **Ramps with a pad, MAP (2):** **E** -71.10399,42.34682. **W** -71.10409,42.34679
- **Sign posts, CITY:** E 5, W 4; every post with its plate codes and sizes is in the data file.

### MIN Miner, s 0 at Beacon (206 m, runs south, bends east at s 115 to 135)
**Different:** three-way stop at the bend, narrowing to 7.0; brick flats with railed steps; timber board fence.

| Thing | What | Where | Mark |
|---|---|---|---|
| Bend | stop signs with "all way" plates on galvanised posts, crossing with pads | s 123 to 133 | LOOK [L198], [L199]; MAP |
| Walks | concrete 2.3; SW only 1.7 from s 133 | | CITY |
| Fence | timber boards | S of the bend | LOOK [L200] |

- **Lamps, CITY list of 2016 (16):** **E** -71.10320,42.34701; -71.10302,42.34666; -71.10292,42.34644. **NE** -71.10249,42.34602; -71.10210,42.34581; -71.10187,42.34565. **SW** -71.10274,42.34603; -71.10268,42.34595; -71.10256,42.34588; -71.10243,42.34579; -71.10231,42.34573; -71.10222,42.34568; -71.10212,42.34562. **W** -71.10335,42.34700; -71.10325,42.34681; -71.10311,42.34652
- **Hydrants, CITY (2):** **SW** -71.10226,42.34565. **W** -71.10305,42.34640
- **Trees, CITY (9):** **E** accolade elm 2 in -71.10298,42.34659; accolade elm 2 in -71.10291,42.34646; accolade elm 2 in -71.10287,42.34637. **SW** apple/crabapple 9 in -71.10265,42.34599. **W** accolade elm 5 in -71.10313,42.34656; common sweetgum 4 in -71.10309,42.34650; common sweetgum 4 in -71.10306,42.34645; sweetgum 'happidaze' 2 in -71.10303,42.34638; accolade elm 6 in -71.10300,42.34631
- **Crossings, MAP (7):** -71.10327,42.34702 ladder, pads; -71.10296,42.34624 unpainted; -71.10270,42.34610 ladder, pads; -71.10224,42.34589 painted, form not said, no pads; -71.10212,42.34587 painted, form not said, no pads; -71.10201,42.34568 two lines, no pads; -71.10205,42.34557 painted, form not said, pads
- **Ramps with a pad, MAP (7):** **E** -71.10321,42.34704. **NE** -71.10266,42.34611. **SW** -71.10299,42.34626 (flush); -71.10274,42.34609; -71.10207,42.34564; -71.10209,42.34559. **W** -71.10333,42.34700
- **Kerb points without a pad, MAP (3):** **NE** -71.10232,42.34591 lowered; -71.10208,42.34586 lowered; -71.10196,42.34571 lowered
- **Stop and give-way points, MAP (4):** **E** -71.10326,42.34698. **NE** -71.10263,42.34613; -71.10192,42.34568. **SW** -71.10277,42.34608
- **Sign posts, CITY:** E 4, NE 5, SW 4, W 6; every post with its plate codes and sizes is in the data file. Traffic and name plates: **NE** -71.10261,42.34611 (D3-1, R5-3)

### MUN Munson, s 0 at Beacon (58 m, runs south)
**Different:** a private stub to the car park; dark brown pole at the mouth.
- **Hydrants, CITY (1):** **E** -71.10234,42.34706
- **Crossings, MAP (1):** -71.10250,42.34722 ladder
- **Kerb points without a pad, MAP (2):** **E** -71.10245,42.34723 lowered. **W** -71.10255,42.34721 lowered
- **Stop and give-way points, MAP (1):** **E** -71.10249,42.34720
- **Sign posts, CITY:** E 3; every post with its plate codes and sizes is in the data file.

**Model for the five:** Keswick and Aberdeen too wide (8.6 for 7.6 and 7.8), Medfield too narrow (5.3 for 7.9), Miner too narrow (8.6 for 10.2) and too wide at the bend; trees 0 of 29; pads missing at all their crossings (`src/markings.js:243`); crossings missing at -71.10220,42.34588 and -71.10296,42.34624.

## 11. What the model draws, and what is wrong

### 11.1 Counts per block, real against model
Lamps real = city list; m = more seen only in the map; b = Brookline banner poles; "?" = no list exists. Lamps model = where `src/citylights-place.js` puts them (counted with the lamp file made for `poles_signs.md`). Trees real = listed, pits included. Crossings = in the map / in roadnet.json.

| Block | Lamps real | Lamps model | Trees real | Trees model | Hydrants real | Crossings map / model |
|---|---|---|---|---|---|---|
| CUM-1 | 5 | 1 | 9 | 0 | 0 | 2 / 8 |
| CUM-2 | 5 | 8 | 14 | 0 | 2 | 0 / 1 |
| CUM-3 | 5 | 6 | 9 | 0 | 3 | 2 / 2 |
| HIN | 4 | 2 | 4 | 0 | 0 | 1 / 1 |
| BLA | 6 + 1m | 4 | 6 | 0 | 1 | 7 / 6 |
| BAB | 1 | 0 | 0 | 0 | 0 | 0 / 3 |
| STM-1 | 3 | 3 | 0 | 0 | 1 | 2 / 3 |
| STM-2 | 2 + 1m | 2 | 0 | 0 | 0 | 2 / 3 |
| STM-3 | 2 | 6 | 0 | 0 | 2 | 3 / 4 |
| STM-4 | 2 | 5 | 0 | 0 | 1 | 2 / 4 |
| STM-5 | 3 + 2m + 1b | 8 | 1 | 0 | 1 | 3 / 3 |
| STM-6 | 2 + 1m | 3 | 12 | 0 | 1 | 4 / 6 |
| STM-7 | ? | 4 | 0 | 0 | 1 | 1 / 8 |
| CAR-1 | 2 | 4 | 0 | 0 | 0 | 3 / 4 |
| CAR-2 | ? | 7 | 7 | 0 | 0 | 4 / 7 |
| CAR-3 | ? | 6 | 11 | 0 | 0 | 3 / 6 |
| CAR-4 | 1b + ? | 16 | 15 | 0 | 0 | 6 / 6 |
| CAR-5 | ? | 9 | 7 | 0 | 0 | 5 / 7 |
| MOU-1 | 0 | 2 | 0 | 0 | 0 | 3 / 7 |
| MOU-2 | 0 | 0 | 3 | 0 | 0 | 2 / 5 |
| MOU-3 | 0 | 1 | 0 | 0 | 0 | 1 / 1 |
| MOU-4 | 0 | 6 | 0 | 0 | 2 | 3 / 3 |
| MOU-5 | 5 | 5 | 5 | 0 | 1 | 3 / 2 |
| EUS-1 | ? | 4 | 6 | 0 | 0 | 2 / 2 |
| EUS-2 | ? | 5 | 21 | 0 | 0 | 3 / 3 |
| IVY-1 | ? | 3 | 14 | 7 | 1 | 2 / 3 |
| IVY-2 | ? | 9 | 19 | 0 | 0 | 5 / 8 |
| IVY-3 | 1 + ? | 5 | 17 | 0 | 0 | 4 / 4 |
| BUS-1 | 10 | 4 | 10 | 0 | 1 | 1 / 3 |
| BUS-2 | 12 | 5 | 4 | 0 | 1 | 3 / 4 |
| ARU | 4 + 1m | 3 | 7 | 0 | 0 | 4 / 4 |
| PAR-1 | 2 | 0 | 0 | 0 | 2 | 4 / 7 |
| PAR-2 | 7 + 2m | 2 | 6 | 0 | 0 | 6 / 10 |
| PAR-3 | 9 + 3m | 3 | 0 | 0 | 1 | 5 / 10 |
| PAR-4 | 9 | 2 | 0 | 0 | 3 | 3 / 3 |
| BEA-1 | 14 | 19 | 4 | 0 | 1 | 2 / 4 |
| BEA-2 | 5 | 9 | 7 | 0 | 3 | 5 / 5 |
| BEA-3 | 3 | 5 | 10 | 0 | 1 | 4 / 4 |
| BEA-4 | 9 + 3m | 6 | 11 | 0 | 1 | 3 / 3 |
| BEA-5 | 9 + 5m | 12 | 21 | 0 | 2 | 0 / 3 |
| BEA-6 | 2m + 17b + ? | 21 | 49 | 0 | 0 | 6 / 4 |
| BEA-7 | 5b + ? | 16 | 52 | 0 | 0 | 3 / 3 |
| BEA-8 | ? | 13 | 29 | 0 | 0 | 4 / 2 |
| KES | 7 + 3m | 4 | 12 | 0 | 2 | 2 / 7 |
| MED | 6 | 5 | 4 | 0 | 1 | 3 / 9 |
| ABE | 4 | 4 | 4 | 0 | 2 | 1 / 3 |
| MIN | 16 | 7 | 9 | 0 | 2 | 5 / 6 |
| MUN | 0 | 2 | 0 | 0 | 1 | 1 / 1 |

A zero on Mountfort means none in the city list within 16 m of the centre line: photos show cobra heads on timber and galvanised poles there ([MOU-1], [MOU-4] above). Tree counts include two empty pits.

### 11.2 Faults in code
1. **No walks beside `service` and `trunk` streets.** `src/ground.js:102-105`. Hits Cummington, Hinsdale, Blandford south, Park Drive, Mountfort west of Park Drive. The same omission: lamps `src/citylights.js:38`; furniture `src/street-furniture-place.js:78-79`.
2. **One fixed walk width 2.4** (`src/ground.js:90`), real 1.4 to 6.2; and the walk layer 0.04 lies below the road 0.045 (`:70`), so no kerb shows.
3. **`w` counts lanes only** (ground.json): the table in section 1. The width jumps where the map changes class: St Mary's 8.6 to 5.3 at (66, 63 = -71.10670, 42.34943), Mountfort 5.3 to 8.6 at (303, 221 = -71.10381, 42.34801), Blandford 8.6 to 5.6 at (566, 90 = -71.10061, 42.34919), Beacon 15.2 to twice 5.3 at (310, 331 = -71.10373, 42.34702).
4. **No green, no buffer, no hatching, no arrows** (`src/markings.js:23`, `:158`). Real places: Beacon from Maitland to St Mary's both ways, the circle, Carlton at the avenue, Mountfort at both ends; yellow hatching on Cummington south, Park Drive median, Beacon before the circle.
5. **Centre line single, real double**, and only for classes in `BIG_ROADS` (`src/markings.js:102`, `:194-195`): so Hinsdale gets none.
6. **Every crossing a ladder** with bars 0.6 and gaps 0.6 (`src/markings.js:99`, `:226-240`). Real bars 0.3 with about 1 m gaps. Plain lines at St Mary's and Mountfort, Mountfort and Carlton, Carlton and Beacon, Hawes, Monmouth; nothing painted over Euston and Ivy themselves at Carlton and St Mary's, while the crossings over Carlton at those corners are ladders with pads.
7. **Pads only at signals, one colour, always at both ends** (`src/markings.js:243-246`, colour `:65`). Real: yellow nearly everywhere; present without signals at Beacon and Arundel, Miner, Aberdeen, Keswick, St Mary's; absent at the signals of St Mary's and Mountfort.
8. **Bridges get no lane line, stop line, sign or furniture** (`src/markings.js:179`, `:212`; `src/street-furniture-place.js:184`): St Mary's, Carlton, Park Drive.
9. **Meters only on Commonwealth Avenue** (`src/street-furniture-place.js:69`, from `net.parking`): Beacon has 40 or more plates for paid parking and black meter posts.
10. **Lamps by rule**, so on Beacon west of the circle more than twice as many as the town's poles, on Buswell and Miner less than half, on the Park Drive bridge two of nine.
11. **No street trees**: 412 of 419 missing.

### 11.3 Faults in the map data
- **No signal** in roadnet.json at Beacon and Mountfort (460, 272 = -71.10190, 42.34755), Beacon and Hawes (-280, 553 = -71.11091, 42.34503), Carlton and Monmouth (-97, 595 = -71.10868, 42.34465), the St Mary's platform crossing (0.4, 437.7 = -71.10750, 42.34606). The 43 signals it holds have the others.
- **Bike lanes** missing on Beacon from Mountfort to St Mary's except one side of two pieces; on Beacon west of St Mary's (track west-going); shared-lane symbols on St Mary's, Carlton, Mountfort east.
- **Crossings missing:** -71.10083,42.34813; -71.10078,42.34873 (Blandford); -71.10862,42.34453 (Monmouth); -71.10909,42.34903 (Mountfort at Carlton); -71.10278,42.34778 (Mountfort); -71.11169,42.34762 (Ivy); -71.10705,42.34607 and -71.10901,42.34549 (Beacon platforms); -71.11108,42.34490 and -71.11183,42.34470 (Beacon west); -71.10220,42.34588 and -71.10296,42.34624 (Miner).
- **Crossings too many or doubled:** -71.10528,42.34659 and -71.10530,42.34663 (circle west); -71.10881,42.34504 (Carlton); -71.10631,42.34522 (Medfield); -71.10936,42.34774 (Euston); -71.10601,42.34628 (Keswick); -71.10089,42.34794 and -71.10134,42.34782 (Beacon at Maitland: driveways); -71.10852,42.34888 (Mountfort); three at the Cummington bend -71.10518,42.34910.
- **OpenStreetMap itself:** all walks here are tagged concrete although brick is seen on Cummington and pavers on Beacon and the circle; Park Drive "no parking" against cars parked in 2018; hydrant at St Mary's and Beacon black in the map while the Boston ones have a yellow bonnet.
- **City list:** two walk rows cover several streets at once (rows 24478 and 24505 run from the avenue down St Mary's), so their single width is an average; use the cuts.

### 11.4 Known audit items on this side (docs/streets/AUDIT.md), still true by reading
A4 parked cars on the walk (`src/traffic.js:162`) at -71.10980,42.34735 and on Buswell: cured once widths are right. A5 signal poles in the road (`tools/bake_roadnet.mjs:2547`). A6 cyclist signal -71.10647,42.34983. A8 and B12 the circle's island crossing -71.10529,42.34660. B3 traffic off the drawn road -71.10852,42.34888. B13 lane over the kerb -71.10649,42.34628. B14 tram bed painted flat (`src/ground.js:520-526`). B18 splinter island -71.11098,42.35025. B25 Private Alley 920 -71.10569,42.34706. B26 mast pole in a crossing -71.10860,42.34896. B33 crowded corner -71.10678,42.34634.

## 12. Not resolved

1. Cummington, Hinsdale, Blandford: kerb height; how far the brick walks and the yellow hatching run, and which side the brick photo shows; where the nine stumps stand; what the finished street looks like after the building work ends in 2028.
2. Babbitt: what the floor is made of ("paving stones" in the map).
3. Ivy, Euston, Carlton south of its first 30 m, St Mary's south of Medfield, Beacon west of x -10: no open photo found. Kerb stone, planted strip, walk pattern and lamp type there are unknown.
4. Brookline lamps: no public list. The 24 banner poles are real places; the rest are not known.
5. Beacon west of St Mary's: true kerb lines with the parking bays (list 6.7 m, plainly without bays).
6. Audubon Circle gardens: paver kind, plants, engraved stones. A city page with these facts could not be opened; a search excerpt speaks of 49 street trees in structural soil, 12 magnolias, rain gardens and permeable paving (READ, search excerpt only).
7. Whether the paver band of Beacon north (BEA-5) goes on along BEA-3, BEA-4 and Park Drive. Seen for certain only on BEA-5 and at the PAR-2 corner.
8. Mountfort markings today: the photos are of 2018 and 2022. Same for Park Drive between Buswell and the circle, and its parking.
9. Lids and drains: no public list of places. Only those seen in photos are given.
10. Pad colour at each Brookline ramp (one brick-red pad seen, at St Mary's and Beacon south-east).
11. What "GB" means as walk material on St Mary's near Beacon (granite block is a guess), and "other" on Mountfort south.
12. Carlton and Mountfort at the west: exact lane widths; the kerb file has only three usable cuts there.

## 13. Sources

**Documents**
- [D1] Student slides on Cummington Mall with photos, 2023-05-20: https://www.bu.edu/igs/files/2023/06/Transforming_Cummington_Mall_Slides.pdf
- [D2] Article on the mall and its purchase in 2012: https://www.bu.edu/articles/2024/reimagining-cummington-mall
- [D3] Building work next to Cummington and Hinsdale, update of 2026-09-25: https://www.bu.edu/cpo/2026/09/25/warren-towers-renovation-construction-update-9-25-2026/ (repaving of Hinsdale and end date from a search excerpt)
- [D4] City page on the Audubon Circle rebuild: https://boston.gov/departments/transportation/fenway-longwood-kenmore-design-projects
- [D5] Design plan of 2011-09-20: https://www.cityofboston.gov/images_documents/acna%20092011_complete%20(3)%20%5BRead-Only%5D_tcm3-27998.pdf
- [D6] City kerb lines, walk survey and ramps: https://gisportal.boston.gov/arcgis/rest/services/Infrastructure/OpenData/MapServer (layers 6, 0, 3); lamps, signals, hydrants, trees, meters: https://data.boston.gov
- [D7] Town data (parking places, banner poles, trees): Town of Brookline open data portal
- [D8] Water commission plan naming tree trenches, rain gardens and porous paving for the circle: https://www.bwsc.org/sites/default/files/2019-01/phase_i_bmp_implementation_plan.pdf p. 2-8
- [D9] Town service request on Carlton walks, April 2023 (search excerpt): https://spot.brooklinema.gov/reports/37770
- [D10] Walking tour naming the fence at Carlton and Ivy (search excerpt): https://brooklinehistoricalsociety.org/tours/CottageFarm/tourEast.asp

**Photos cited** (for looking only). Dates of 2023-10-31 are the record date of the city's 2023 sign survey; the leaves say early summer. All 326 sign photos looked at, with block, side, distance and date, are in `south_placed.json` under `photos`.

- [L01] (644, 215) 2026-05-19 https://cartegraphattachments.blob.core.windows.net/signattachments/90f25f3b-2276-4dd5-ad7c-0f99019087e6.jpg
- [L02] (282, 126) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_89_89dfeb16-47b8-4915-be5d-1eb5be4ffe4b.jpg
- [L03] (194, 36) 2025-09-13 https://cartegraphattachments.blob.core.windows.net/signattachments/7f5ae8f1-8ca1-4b2c-bbc2-82a261daa3b8.jpg
- [L04] (197, 28) 2018-07-05 https://storage8.openstreetcam.org/files/photo/2018/7/6/proc/1261583_2_121ba_29.jpg
- [L05] (210, 39) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_d7_d763e608-8f2c-41e1-8e30-c496de07145c.jpg
- [L06] (194, 47) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_c7_c73939b4-fc73-462e-9fed-10263d1939db.jpg
- [L07] (204, 48) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_4f_4fd8c276-3864-4e3d-ab37-b173033d4589.jpg
- [L08] (186, 77) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_4f_4f768473-8af4-4999-87c5-37081db9ed67.jpg
- [L09] (197, 93) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_1a_1a1ffc64-007d-43af-a67f-a7aff6e9f1e1.jpg
- [L10] (219, 112) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_3f_3ff45531-99dd-41d5-bc83-e42ed3f63e80.jpg
- [L11] (332, 126) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_f7_f7bd2b72-f2a7-4f11-b08f-0042bb393ee3.jpg
- [L12] (206, 98) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_21_2106c38e-b01d-430e-bdc3-841dcf2484c6.jpg
- [L13] (377, 137) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_9a_9a48b6e9-c060-4ec5-abd2-7bd57d9bcf57.jpg
- [L14] (425, 159) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_2f_2f7ef60b-b398-4007-a25c-8bf76e65a859.jpg
- [L15] (480, 160) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_9f_9f9225ce-f2e2-441a-bcac-8c3c9a45f23f.jpg
- [L16] (495, 163) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_29_29b5228a-d593-45c2-8947-36a258d50d18.jpg
- [L17] (504, 177) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_d4_d4af1660-9527-4ac5-b3d2-e80a12b02ce5.jpg
- [L18] (537, 184) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_ab_abc9ca60-a06e-4d31-a30d-7efce7f1a6f0.jpg
- [L19] (370, 124) 2018-07-05 https://storage8.openstreetcam.org/files/photo/2018/7/6/proc/1261583_2_121ba_45.jpg
- [L20] (378, 76) 2018-07-05 https://storage8.openstreetcam.org/files/photo/2018/7/6/proc/1261583_2_121ba_41.jpg
- [L21] (375, 126) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_17_1781e73b-da9d-407a-9b61-75dd389d4669.jpg
- [L22] (364, 123) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_1f_1f8b6611-87a5-4937-9772-82312028c613.jpg
- [L23] (556, 96) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_a3_a334e68a-0a37-482a-a4a8-09fc642393ad.jpg
- [L24] (575, 99) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_43_4335d95b-d6aa-4f25-8000-35cd4ed8bc0a.jpg
- [L25] (578, 85) 2018-12-05 https://storage9.openstreetcam.org/files/photo/2018/12/5/proc/1311601_20c74_5c07d9d56819b.jpg
- [L26] (574, 98) 2026-03-28 https://cartegraphattachments.blob.core.windows.net/signattachments/16bd7cd7-f58e-40c4-8449-a33f1d25a2f1.jpg
- [L27] (574, 98) 2026-03-28 https://cartegraphattachments.blob.core.windows.net/signattachments/9e7c9379-ac69-4d28-bde2-997062506e95.jpg
- [L28] (558, 106) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_15_15c8353e-f59d-421c-8eab-b323a93d3ced.jpg
- [L29] (559, 175) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_2e_2e252795-5b74-41da-8fb5-31ae32bb4297.jpg
- [L30] (144, 68) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_9a_9a5a7671-ed73-4790-b40c-52e840ceaa7c.jpg
- [L31] (159, 81) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_12_12046af6-8329-4a4e-9bc9-1a40bee5d5b4.jpg
- [L32] (141, 70) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_bb_bb81a7db-705e-4773-9925-f05ac90c2503.jpg
- [L33] (166, 82) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_60_60407851-3417-4a32-8a55-08b83c96179c.jpg
- [L34] (41, 240) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_71_71167971-191d-456f-a1e9-b04e5f4f8756.jpg
- [L35] (75, 9) 2018-07-05 https://storage8.openstreetcam.org/files/photo/2018/7/6/proc/1261583_2_121ba_19.jpg
- [L36] (66, 17) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_e5_e5b0073a-c44f-4c30-be44-5f8f4ecc00ea.jpg
- [L37] (67, -6) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_8d_8d58333e-f7cc-4985-bbb9-94a356dd85cc.jpg
- [L38] (56, 90) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_71_711d9b6f-fede-4088-ae96-52062d8db4f0.jpg
- [L39] (50, 116) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_13_1382dbe8-08bc-4fdb-ba6f-74734d71d4de.jpg
- [L40] (49, 132) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_8a_8a06654d-011e-4f6a-a767-a5dc8147f845.jpg
- [L41] (58, 124) 2024-02-19 https://storage13.openstreetcam.org/files/photo/2024/3/19/proc/8568425_cc8fb21962d9f28ac44cc92deff2ece8.jpg
- [L42] (50, 123) 2022-06-05 https://storage13.openstreetcam.org/files/photo/2022/6/8/proc/5317993_da9b4596163927f136c027ba578cb07b.jpg
- [L43] (63, 105) 2018-07-21 https://storage8.openstreetcam.org/files/photo/2018/7/22/proc/1269393_98a09_272.jpg
- [L44] (46, 144) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_81_8199f84d-aa85-4c62-b422-e5bd212284dd.jpg
- [L45] (47, 155) 2022-11-12 https://storage13.openstreetcam.org/files/photo/2024/2/5/proc/8536633_9de26b4cdefa39a8061ab8fdd8e45cdf.jpg
- [L46] (48, 170) 2018-11-08 https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305171_f2bff_182.jpg
- [L47] (42, 164) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_74_742be75f-454a-4b4e-8603-d21303bd8907.jpg
- [L48] (54, 168) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_78_78777141-f5f7-4886-9e8a-a0c8b5402c8c.jpg
- [L49] (46, 210) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_7f_7f1674b7-8b19-4912-9fd7-2446c912bde5.jpg
- [L50] (46, 210) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_3e_3e380c63-1fdb-4a88-9c2a-1a99404bd349.jpg
- [L51] (26, 277) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_8e_8ef40b14-0571-4a84-8e22-5b16057fea65.jpg
- [L52] (34, 284) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_03_031547c3-64ae-490c-8aa0-22d299e658e7.jpg
- [L53] (56, 401) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_23_23a644b9-ded5-483c-8289-0c874b124db3.jpg
- [L54] (43, 412) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_03_03de07c7-f4d2-475d-a762-b4f3ae224451.jpg
- [L55] (44, 413) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_06_0693b685-1a53-4baf-8ac8-0fff3b2f2a07.jpg
- [L56] (69, 392) 2021-07-27 https://storage13.openstreetcam.org/files/photo/2021/7/27/proc/3746217_df1349b5004c8b0bd5d22e6a97a1a117.jpg
- [L57] (73, 444) 2025-12-12 https://cartegraphattachments.blob.core.windows.net/signattachments/20251211_100217.jpg
- [L58] (64, 452) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_16_16e272c0-eb31-4f21-944f-ab2e379b389d.jpg
- [L59] (100, 523) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_9c_9c827e3c-9c38-45af-99ce-adb444a410fe.jpg
- [L60] (91, 539) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_86_86c1a783-0c67-4cf5-8ff6-19371d8d14b2.jpg
- [L61] (105, 536) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_6f_6f45da3e-7dba-43c8-8bd9-2df3cd773f1f.jpg
- [L62] (-154, -10) 2022-11-12 https://storage13.openstreetcam.org/files/photo/2024/2/5/proc/8536633_11ee849ce1f209d83ab5bd255a3f2f86.jpg
- [L63] (-151, 20) 2022-11-12 https://storage13.openstreetcam.org/files/photo/2024/2/5/proc/8536633_f0319ad7cd2f49c8f347d7c23fc7498b.jpg
- [L64] (-157, -11) 2018-11-08 https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305171_b4d73_223.jpg
- [L65] (-148, 68) 2018-11-08 https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305171_f2bff_209.jpg
- [L66] (-153, 28) 2018-11-08 https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305171_b4d73_214.jpg
- [L67] (-163, 31) 2024-02-19 https://storage13.openstreetcam.org/files/photo/2024/3/19/proc/8568425_236371939398ac17ec0b53dbb5431c88.jpg
- [L68] (-142, 14) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_65_6595476f-a5b9-450b-b597-522953e1bb56.jpg
- [L69] (-159, 21) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_bb_bbfa8ef2-29db-4d47-af93-17b8158e7d11.jpg
- [L70] (-158, 43) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_ee_ee8583d1-db3b-4f4d-b8bd-209505982268.jpg
- [L71] (-125, 118) 2018-11-08 https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305183_889cb_1878.jpg
- [L72] (-173, 86) 2018-11-08 https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305183_889cb_1860.jpg
- [L73] (-206, 62) 2018-11-08 https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305183_889cb_1853.jpg
- [L74] (-237, 39) 2018-11-08 https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305183_889cb_1849.jpg
- [L75] (-269, 16) 2018-11-08 https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305183_889cb_1845.jpg
- [L76] (-285, -13) 2018-11-08 https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305183_889cb_1841.jpg
- [L77] (-292, -10) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_9a_9a829e98-cb5d-4c24-a933-15940946a085.jpg
- [L78] (-294, -3) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_6c_6cdbdbd9-9469-4a54-b3b3-236b2b2f76b6.jpg
- [L79] (-298, -15) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_13_13a9bf69-0943-4386-8a7e-1a7b2f4eb730.jpg
- [L80] (-298, -25) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_27_27ceb17e-d57f-4a06-9dbb-6c3ef89d2730.jpg
- [L81] (-67, 132) 2022-11-12 https://storage13.openstreetcam.org/files/photo/2024/2/5/proc/8536633_94cf2304fa9cb6ec143a0c7d7fd6b8c5.jpg
- [L82] (-5, 143) 2022-11-12 https://storage13.openstreetcam.org/files/photo/2024/2/5/proc/8536633_1b5fa43ee72e47f572119cd9bf71f2d6.jpg
- [L83] (-41, 143) 2018-11-08 https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305183_889cb_1886.jpg
- [L84] (-47, 136) 2022-11-12 https://storage13.openstreetcam.org/files/photo/2024/2/5/proc/8536633_0ef2fbc7a7d332b12ba5438a6004acd7.jpg
- [L85] (-7, 149) 2018-11-08 https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305183_9bd26_1889.jpg
- [L86] (-74, 136) 2018-11-08 https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305183_889cb_1883.jpg
- [L87] (33, 151) 2022-11-12 https://storage13.openstreetcam.org/files/photo/2024/2/5/proc/8536633_d564985f43fc5c180a337fcb590e9142.jpg
- [L88] (80, 157) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_5e_5ebc497f-514c-45e3-96c7-6ae5610bda55.jpg
- [L89] (84, 165) 2022-11-12 https://storage13.openstreetcam.org/files/photo/2024/2/5/proc/8536633_eb846583d531047c02284d5898fd0404.jpg
- [L90] (86, 176) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_40_406404fd-892c-47b6-a589-c986980f0231.jpg
- [L91] (90, 176) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_02_02600a53-6bfe-460b-8a9d-2fb426f7afad.jpg
- [L92] (83, 168) 2018-11-08 https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305183_9bd26_1901.jpg
- [L93] (174, 188) 2022-11-12 https://storage13.openstreetcam.org/files/photo/2024/2/5/proc/8536633_fe75618d5bdf23c8cf08e1821a6ea173.jpg
- [L94] (254, 209) 2022-11-12 https://storage13.openstreetcam.org/files/photo/2024/2/5/proc/8536633_7cdbbcc4b592498fccc5003e12e82c6c.jpg
- [L95] (165, 180) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_13_13f935dd-8942-4799-8b9c-ba37f44170fd.jpg
- [L96] (135, 179) 2022-11-12 https://storage13.openstreetcam.org/files/photo/2024/2/5/proc/8536633_0e90d059ba1ff221728f64a7188b98ea.jpg
- [L97] (188, 198) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_bd_bdc157c4-87e8-47af-a45a-832259df5b0f.jpg
- [L98] (214, 199) 2022-11-12 https://storage13.openstreetcam.org/files/photo/2024/2/5/proc/8536633_bc856ba91b758991073089a254fbe0d1.jpg
- [L99] (138, 173) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_27_2741b7d7-17fa-460d-8ff3-a5fb39aad62b.jpg
- [L100] (138, 185) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_bc_bcdaa00c-4520-415e-b57e-2feb13a20c58.jpg
- [L101] (138, 185) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_ac_ac205f1f-952a-40f8-9d49-8209a59aaff9.jpg
- [L102] (359, 228) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_4c_4cca725b-67b3-4285-8576-f99ecbaf232e.jpg
- [L103] (418, 240) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_6a_6ac73872-e109-419e-98d1-3af0417044f4.jpg
- [L104] (319, 231) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_5c_5cf9f14b-132d-4d5b-9fcd-5029fc9ae17f.jpg
- [L105] (318, 228) 2025-08-08 https://cartegraphattachments.blob.core.windows.net/signattachments/20241104_085921.jpg
- [L106] (437, 256) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_7e_7eed9927-3874-4e0f-b7a5-ba8cdfd026e2.jpg
- [L107] (456, 256) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_1b_1bb776e7-f51c-4468-a570-747ec6c7a0e6.jpg
- [L108] (443, 259) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_d2_d2dc7dda-b363-4161-ab06-f8e4eeea651a.jpg
- [L109] (28, 244) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_96_960cdaf9-73f8-44c8-b99c-569bb4c10c41.jpg
- [L110] (19, 320) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_af_afb51644-cff0-4887-9a11-c10a1ec9df8d.jpg
- [L111] (14, 330) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_1b_1bfbd77b-404e-402a-9f23-e8ae18b107c3.jpg
- [L112] (67, 315) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_89_898c6952-da03-4eaf-916d-6a720cf790b9.jpg
- [L113] (88, 295) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_52_52d67c66-5187-4b25-807f-96b8e3ce8780.jpg
- [L114] (113, 286) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_14_140a3d08-f85f-49dc-80f9-5407b8ac34f0.jpg
- [L115] (41, 324) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_54_54d42d35-a275-42b1-8449-3330fb87c950.jpg
- [L116] (40, 313) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_0e_0effab92-ce68-4179-aeea-31fd6d401134.jpg
- [L117] (144, 286) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_be_be555261-8350-450e-84fe-a4f8c74043e6.jpg
- [L118] (271, 226) 2026-05-09 https://cartegraphattachments.blob.core.windows.net/signattachments/IMG_0495_20260508_132859_727.jpeg
- [L119] (271, 226) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_74_74978e4c-f4f4-4357-99be-dac6642a97a9.jpg
- [L120] (173, 258) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_9d_9dc0e1f4-e2af-4dc1-8257-537df96c2367.jpg
- [L121] (222, 245) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_27_27806c6c-eec0-45d3-af77-56186c58e03f.jpg
- [L122] (268, 228) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_f0_f011d2cf-270a-464f-b792-f71dcc41a136.jpg
- [L123] (305, 234) 2025-11-08 https://cartegraphattachments.blob.core.windows.net/signattachments/IMG_0436_10.jpeg
- [L124] (129, 190) 2018-11-08 https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305183_9bd26_1907.jpg
- [L125] (142, 220) 2018-11-08 https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305183_9bd26_1911.jpg
- [L126] (157, 258) 2018-11-08 https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305183_9bd26_1916.jpg
- [L127] (137, 194) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_7b_7b72cc12-337f-40a5-acb1-a42f6a93c906.jpg
- [L128] (141, 203) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_03_03fbc5f1-a6e0-4c6d-9c56-fc5809c5ac81.jpg
- [L129] (162, 252) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_f0_f0828bab-69e9-42c4-b295-4ca310b29dc9.jpg
- [L130] (167, 256) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_15_152fc547-630d-4269-b406-e88757a86401.jpg
- [L131] (172, 300) 2018-11-08 https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305183_9bd26_1921.jpg
- [L132] (188, 347) 2018-11-08 https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305183_9bd26_1928.jpg
- [L133] (171, 330) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_12_121db93c-717e-4ca6-ae90-ea3c208c820f.jpg
- [L134] (195, 339) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_3a_3aa7fb9d-ee0e-4bd4-a7b4-74a8673c93c8.jpg
- [L135] (183, 308) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_0d_0d94f446-16b2-4023-a746-a6288097c3ba.jpg
- [L136] (207, 372) 2018-08-07 https://storage9.openstreetcam.org/files/photo/2018/8/8/proc/1275353_d5bb8_2492.jpg
- [L137] (209, 370) 2026-06-03 https://cartegraphattachments.blob.core.windows.net/signattachments/IMG_0653_20260602_120850_699.jpeg
- [L138] (209, 370) 2026-06-03 https://cartegraphattachments.blob.core.windows.net/signattachments/IMG_0653_20260602_120913_043.jpeg
- [L139] (202, 392) 2025-08-08 https://cartegraphattachments.blob.core.windows.net/signattachments/20250331_102041.jpg
- [L140] (220, 355) 2021-07-27 https://storage13.openstreetcam.org/files/photo/2021/7/27/proc/3746225_7b4fc0ea36f23b810adcc38e2559295c.jpg
- [L141] (263, 362) 2021-07-27 https://storage13.openstreetcam.org/files/photo/2021/7/27/proc/3746225_19d82e488325db5911c6bbc4770869d2.jpg
- [L142] (205, 386) 2018-11-08 https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305183_722d0_1936.jpg
- [L143] (218, 424) 2018-11-08 https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305183_722d0_1940.jpg
- [L144] (209, 435) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_37_37dea841-0a23-43f3-b7c8-6f222de9d9c0.jpg
- [L145] (252, 518) 2018-11-08 https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305183_722d0_1948.jpg
- [L146] (278, 588) 2018-11-08 https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305183_722d0_1955.jpg
- [L147] (263, 548) 2018-11-08 https://storage9.openstreetcam.org/files/photo/2018/11/8/proc/1305183_722d0_1951.jpg
- [L148] (258, 503) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_37_3746f334-afbc-432b-a1b8-a61a7321fa0c.jpg
- [L149] (235, 512) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_82_8271de3f-916e-41d9-a3f9-05f9776ed9ab.jpg
- [L150] (599, 209) 2026-06-10 https://cartegraphattachments.blob.core.windows.net/signattachments/7e0262b1-bcde-49d6-aa18-4fbdc74b3e71.jpg
- [L151] (586, 214) 2026-05-19 https://cartegraphattachments.blob.core.windows.net/signattachments/ca61cbea-9a46-4995-a744-a8d723fe2fc8.jpg
- [L152] (533, 234) 2026-05-19 https://cartegraphattachments.blob.core.windows.net/signattachments/098d6bee-8089-43f2-8e37-ec34013de1d0.jpg
- [L153] (572, 219) 2026-06-10 https://cartegraphattachments.blob.core.windows.net/signattachments/e69ae008-abda-4c9b-a0fd-34669fd8597e.jpg
- [L154] (506, 241) 2026-06-11 https://cartegraphattachments.blob.core.windows.net/signattachments/80aa1be1-b021-427a-a450-4c4bc138d988.jpg
- [L155] (475, 256) 2026-05-19 https://cartegraphattachments.blob.core.windows.net/signattachments/ed8ed587-22d6-4b8f-bca3-47964036afcb.jpg
- [L156] (582, 242) 2026-05-19 https://cartegraphattachments.blob.core.windows.net/signattachments/1fc228be-8726-4989-a0eb-c6eb619f53f1.jpg
- [L157] (543, 258) 2026-05-19 https://cartegraphattachments.blob.core.windows.net/signattachments/06e4a7b0-9280-4a24-824e-3cc995110116.jpg
- [L158] (543, 258) 2026-05-19 https://cartegraphattachments.blob.core.windows.net/signattachments/88fe3d8b-fd5c-4d6c-81f4-e755fc9ef5cb.jpg
- [L159] (498, 274) 2026-05-19 https://cartegraphattachments.blob.core.windows.net/signattachments/1df3fe92-8f7a-4ac0-917e-2c76d1f00a77.jpg
- [L160] (486, 279) 2026-05-19 https://cartegraphattachments.blob.core.windows.net/signattachments/22d5520c-b355-41ae-9d92-eab9cb80cd30.jpg
- [L161] (445, 266) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_6b_6bf3909b-1840-42c8-89b8-02499c23edc4.jpg
- [L162] (439, 296) 2026-05-19 https://cartegraphattachments.blob.core.windows.net/signattachments/0c12bff0-973c-45e6-9890-b0d1eb6e9e70.jpg
- [L163] (439, 296) 2025-09-26 https://cartegraphattachments.blob.core.windows.net/signattachments/34_28.jpg
- [L164] (423, 302) 2026-05-19 https://cartegraphattachments.blob.core.windows.net/signattachments/466fca56-af2f-489e-94bb-1659166c9a45.jpg
- [L165] (371, 320) 2026-05-19 https://cartegraphattachments.blob.core.windows.net/signattachments/af6677c5-3055-46ce-8114-4c9f0c0b1400.jpg
- [L166] (417, 304) 2025-09-26 https://cartegraphattachments.blob.core.windows.net/signattachments/39_20.jpg
- [L167] (434, 273) 2026-05-19 https://cartegraphattachments.blob.core.windows.net/signattachments/bd514e85-985b-4f73-a6ab-7e00d17ebea8.jpg
- [L168] (428, 275) 2026-05-19 https://cartegraphattachments.blob.core.windows.net/signattachments/c9bf610a-4602-483f-a4e6-bdda7e888967.jpg
- [L169] (394, 287) 2026-06-10 https://cartegraphattachments.blob.core.windows.net/signattachments/977eaaa7-ea1d-48c1-bfb5-d1878542b952.jpg
- [L170] (362, 299) 2026-05-19 https://cartegraphattachments.blob.core.windows.net/signattachments/5d7f92b6-8edd-4fbd-b78d-0d07d8eab878.jpg
- [L171] (356, 302) 2026-06-11 https://cartegraphattachments.blob.core.windows.net/signattachments/da703eb9-60ce-4f49-8309-699bb7d94860.jpg
- [L172] (371, 320) 2026-06-11 https://cartegraphattachments.blob.core.windows.net/signattachments/6898c9ac-eb75-4860-bc23-3c6d43e008eb.jpg
- [L173] (335, 321) 2025-08-11 https://cartegraphattachments.blob.core.windows.net/signattachments/20241008_085016.jpg
- [L174] (286, 326) 2025-08-08 https://cartegraphattachments.blob.core.windows.net/signattachments/a3c9a702-06e8-4cfe-a9af-492df083f772.jpg
- [L175] (311, 323) 2018-08-07 https://storage9.openstreetcam.org/files/photo/2018/8/8/proc/1275353_d5bb8_2450.jpg
- [L176] (268, 334) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_9d_9de44ac0-f31d-40fe-969d-160d024e9375.jpg
- [L177] (267, 359) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_d1_d1c780e7-7107-470e-b962-956b3a1d8c55.jpg
- [L178] (261, 337) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_3e_3e1f9429-332e-4db0-b448-32d01e409bdc.jpg
- [L179] (258, 342) 2018-08-07 https://storage9.openstreetcam.org/files/photo/2018/8/8/proc/1275353_d5bb8_2457.jpg
- [L180] (136, 379) 2025-12-12 https://cartegraphattachments.blob.core.windows.net/signattachments/209c865f-3856-4872-b04b-4494ece74a07.jpg
- [L181] (136, 379) 2025-12-12 https://cartegraphattachments.blob.core.windows.net/signattachments/2da63de5-867e-43cb-b6d2-61b0b6003c80.jpg
- [L182] (99, 394) 2026-09-04 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1788447537147.jpg
- [L183] (136, 379) 2025-12-12 https://cartegraphattachments.blob.core.windows.net/signattachments/2cd92260-3af1-4e3c-8b9b-2db2b45fc796.jpg
- [L184] (147, 376) 2021-07-27 https://storage13.openstreetcam.org/files/photo/2021/7/27/proc/3746221_0b924e3312066e186c2f77b8127b538c.jpg
- [L185] (137, 420) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_06_063b95c3-0284-4d77-9c18-97b52416f3d2.jpg
- [L186] (132, 427) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_67_67dc82d3-192c-45bd-89cd-18f29ff77b65.jpg
- [L187] (86, 439) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_26_26f846c5-f738-495e-a37e-88ca7b52b6bf.jpg
- [L188] (33, 458) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_39_39017662-8530-4720-ae47-b266f6affcfd.jpg
- [L189] (1, 429) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_9d_9d54e04c-87e9-4ec5-a177-e60926c62da5.jpg
- [L190] (-4, 429) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_1d_1dfced2c-7f27-4d1a-985b-5a8b1989e0e2.jpg
- [L191] (5, 440) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_bd_bd7bb830-b92f-4482-9a5e-46a90b889182.jpg
- [L192] (54, 452) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_b0_b077c616-9312-456e-8d27-4dd04154631e.jpg
- [L193] (128, 441) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_6b_6ba903d1-6c1e-4417-8a31-af175ecece3c.jpg
- [L194] (143, 458) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_14_1423abbc-970c-4211-9ed3-ec9481f7b460.jpg
- [L195] (194, 489) 2026-06-03 https://cartegraphattachments.blob.core.windows.net/signattachments/IMG_0654_20260602_140619_035.jpeg
- [L196] (293, 393) 2025-08-08 https://cartegraphattachments.blob.core.windows.net/signattachments/20241104_084257.jpg
- [L197] (294, 396) 2025-08-08 https://cartegraphattachments.blob.core.windows.net/signattachments/20241104_084303_1.jpg
- [L198] (388, 433) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_15_15761953-71fc-4f85-98ad-e560ad3a0e7f.jpg
- [L199] (401, 435) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_33_33857d5a-a50b-402e-b87c-4ad25f07f8ab.jpg
- [L200] (395, 451) 2022-11-12 https://storage13.openstreetcam.org/files/photo/2024/2/5/proc/8536633_928b080525416934363338558a39144b.jpg

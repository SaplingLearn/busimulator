# West Campus streets: Commonwealth Avenue from the BU Bridge to Packard's Corner, and its side streets

Study for the street builders. Source tree read: `` (commit ca0d48c), not changed. Nothing was built, run or rendered. What is said about the present picture comes from reading the code and the map data.

**Marks.** READ = a document or public data set says so. LOOK = seen in an openly published photo, for looking only, with its date. MAP = OpenStreetMap, fetched 22 Dec 2026. PLAN = READ from the city's own design drawing of Nov 2016 (what was meant to be built; where a later photo shows the piece, LOOK is added). ESTIMATE = my judgement. NOT RESOLVED = not known. [n] = the source list in section 11. Lettering on signs, shops, vehicles and machines is "blank" for us.

**Place.** `s` = metres along the trolley line, counted west from the tunnel portal. `v` = metres sideways from the middle of the two tracks: **plus is north, minus is south**. Every table also gives lng, lat. The plan was fitted to the map at five junctions and agrees with it to about 1 m, so plan positions are good to about 1 m along and 0.3 m across. City tree and sign positions are good to about 1-2 m.

**Shared parts** (lamp, hydrant, brick, granite, pads, signs) are described once in `surfaces.md`, `markings_covers.md`, `poles_signs.md`, `furniture.md`, `planting.md`. This file says what stands where, and what differs from block to block.

## 0. The short version

1. **This is one rebuilt street (2017-2019), not a plain road.** From kerb to kerb there are, on each side: reservation kerb, two lanes, parking, a raised brick strip between two granite kerbs, an asphalt bike track, a third granite kerb, a brick band, a concrete walk. We draw a road, a pale strip and a 2.4 m walk.
2. **The buffer is red herringbone brick with charcoal bricks mixed in**, 0.6-0.9 m wide, between two pale granite kerbs about 0.15-0.2 m wide. It is seen on both sides, in every block, in photos of 2019 to 2026. `src/markings.js:168` paints it pale concrete.
3. **There is green paint.** 28 patches (turn boxes included), at every side street and nearly every driveway, with white squares on both edges. `src/markings.js:23` says there is none.
4. **The strip is not a line but a chain of islands.** It stops at every driveway, holds grasses inside a granite rim at nine places (0.6 to 2.8 m wide), and becomes a concrete bus island at five.
5. **138 street trees** are listed by the city on this stretch; the model has one.
6. **Seven accessible parking bays** each have a hatched aisle, a white bar crossing over the track and a yellow pad. They are the best small landmark to tell one block from the next.
7. **The rebuild ends at Alcorn St / Naples Rd.** West of that the street is old: no strip, a painted lane or nothing, worn granite straight against parked cars, tree pits edged with loose brick, cracked asphalt, a concrete barrier along the tracks.
8. **Gardner, Ashford, Alcorn and Malvern do not look alike.** Gardner has fluted black lamps, a brick band and columnar trees; Ashford and Malvern have timber poles and wires; Alcorn has old speckled concrete posts and no brick.

## 1. The cross-section from the bridge to Alcorn St / Naples Rd

From the middle outwards, one side. Typical block with parking.

| Part | Size | Colour and surface | Source |
|---|---|---|---|
| Half of the track reservation | 3.9-4.3 m from each track centre to the kerb | grey ballast, timber ties; black iron picket fence 1.83 m between the tracks | READ [2]; LOOK 2021-2025 [9] |
| Reservation kerb | granite 0.15 m, about 0.15 m high; at junctions a concrete island with a granite rim | pale grey; a **solid yellow line** 0.10-0.15 m wide beside it on the road | PLAN; LOOK 2020 [4], 2026-10 [C10] |
| Shoulder | 0.3 m | asphalt, paler gutter | READ [2] |
| Two lanes | 3.2 m each | mid grey asphalt, white dashes between | READ [2] |
| Parking | 2.4 m | same asphalt, a solid white line 0.10-0.15 m wide on the lane side; crazed on close view | READ [2]; LOOK 2026-06 [C4] |
| Outer strip kerb | granite 0.15-0.2 m, 0.10-0.15 m high | pale grey, sawn top | LOOK [C4] [C8] [C10] |
| Strip | 0.6-0.7 m of brick (0.91 m with kerbs) | red pavers in 45 degree herringbone, about one in eight charcoal, one straight border course | LOOK 2019 [6], 2026 [C4] [C10]; share ESTIMATE |
| Inner strip kerb | as outer | whiter and cleaner than the outer one | LOOK 2025-09 [C8] |
| Bike track | N 1.52-1.6 m, S 1.93-2.1 m; wider at bends | asphalt, a little darker and finer than the road, a few square cut patches; track level is about 0.05-0.10 m below the brick | MAP; PLAN; LOOK [C5] [C8]; level ESTIMATE |
| Walk kerb | granite 0.15-0.18 m, 0.10-0.15 m high | rough quarry face to the track, stained yellow-brown by leaves; some stones carry worn yellow paint | LOOK 2025-12 [C5] [C12] |
| Brick band | N 1.4-1.7 m between the pits; S 0.5-0.8 m | N herringbone or running bond, S running bond of three to five bricks across | PLAN; LOOK [C5] [C8] [C12] |
| Walk | N 7.6 m to the building line, S 4.3-4.6 m; 3.8 m beside turn lanes | broom concrete, slabs about 1.5 x 1.5 m, some bright new squares, small rust covers | READ [2]; LOOK [C5] [C13]; slab size ESTIMATE |

What stands where across the section (LOOK, all blocks):
- **In the strip:** only sign posts (square galvanised steel tube with holes on all faces, 50 mm, 2.1-3 m tall, in a rough grey concrete collar) and, where the strip is 2.8 m wide, bike hoops. [C4] [C8] [C9]
- **In the brick band:** trees in pits, lamps, black slatted benches with their back to the shops, black hoops, square black litter and recycling pairs, pay machines.
- **On the track:** a bicycle and an arrow after each junction, drains at the walk kerb: rust-brown iron grate about 0.6 x 0.9 m with 3 x 8 slots. [C8] [C12]
- Leaves collect against the walk kerb and in the drains, not in the middle. [C5] [C12]
- In snow the strip becomes a grey bank 0.3-0.5 m high; the track is ploughed bare. [C2] [C3]

**Lamps.** Black fluted post, bell lantern on one straight arm to the road, both sides, opposite each other, about every 27-32 m. Many carry two banners (`refs/survey/lamp-banners.md`). After the rebuild the posts stand at v +19.3 to +19.5 (N, Buick to Babcock), +21.8 to +22.2 (N, bridge to Amory), -17.5 to -19.6 (S). READ (sign positions) with LOOK (the sign is on a lamp post); table 7.3.

**Signal poles.** Round **galvanised** mast poles with a long grey arm over the road, two or three black heads with a **yellow rim** to the backplate, green street-name blade; beside them short **black** posts with a bell-shaped base for walk and bike heads. LOOK Oct 2026 [C7] [C10], Jun 2026 [C6].

**Sign posts.** The city lists this many plates today (READ [S]); posts are worked out from plates standing within 1.2 m of each other:

| block | N | N: a post every | S | S: a post every |
|---|---|---|---|---|
| bridge to Amory | 51 plates on 19 posts | 13 m | 40 plates on 20 posts | 12 m |
| Amory to Buick / St Paul | 24 plates on 14 posts | 12 m | 44 plates on 19 posts | 9 m |
| Buick / St Paul to Agganis Way / Pleasant | 52 plates on 28 posts | 8 m | 41 plates on 22 posts | 10 m |
| Agganis Way / Pleasant to Babcock | 40 plates on 21 posts | 11 m | 31 plates on 23 posts | 10 m |
| Babcock to Alcorn / Naples | 32 plates on 17 posts | 10 m | 36 plates on 19 posts | 9 m |
| Alcorn / Naples to Packard's | 35 plates on 20 posts | 8 m | 26 plates on 14 posts | 11 m |

So a post every 8-13 m on each side. No other single thing repeats as often. Kinds along the strip: red and white parking plates 0.30 x 0.46 m, often two or three on one post; blue "pay here" plate; green and white time-limit plate. LOOK [C4] [C7] [C9] [C12].

## 2. The avenue, block by block

### 2.1 BU Bridge to Amory St (s 1048-1286)

*What makes it different: the road narrows from the bridge fan, there is no shopping on the north, and the walk stands further back.*

- **Lanes.** Eastbound opens to four lanes for the bridge (two ahead, two right) from s 1131. Westbound is three lanes to s 1131, then two. MAP. Two right-turn arrows are signed on a lamp post at s 1130 S. LOOK 2026-07-17 [C1].
- **North.** The first 60 m run on the bridge approach: concrete wall with 3.05 m chain-link fence and a 1.07 m metal rail (PLAN). Strip from s 1147 at v +18.0..18.7 (PLAN). Walk 7.6 m wide with a brick band at the kerb. From s 1180 to 1209 a planted yard 13 m deep lies behind the walk (PLAN); a low pale picket fence, dark steel rail and big shrubs stand at its edge (LOOK [C2] [C3]). Lamps stand at v +22, 3 m further from the road than elsewhere. Black benches face the track at s ~1205 (LOOK [C3]). Trees: thin ginkgos only from s 1213.
- **South.** Strip s 1151-1182 and 1191-1204, then a **concrete bus island** s 1205-1243, v -14.8..-17.2, with the track behind it (PLAN). Granite walk kerb with rough face, brick band about 0.7 m, then concrete. Accolade elms every 9 m to s 1180, pin oaks to s 1227: the only long unbroken row on the south side. Shop fronts are full glass between pale stone piers (LOOK [C1] [C11]).
- **Green:** at the kerb s 1128-1151 S before the bridge turn; driveways s 1241 N and 1243 S; Amory mouth.
- **Accessible bay:** S s 1185.
- **Two driveways** cross both walks at s 1241-1261. PLAN.

### 2.2 Amory St to Buick St / St Paul St (s 1286-1449)

*What makes it different: the long planted bed on the north, and the terrace fronts on the south.*

- **Lanes.** Westbound three (left pocket for St Paul), eastbound two. MAP.
- **North.** The strip runs unbroken for 120 m, s 1287-1408, the longest on the avenue. At s 1290-1350 the walk side holds a **raised bed** with a big rounded granite rim (about 0.3 m wide, 0.35-0.45 m high), thick shrubs, a knee-high black rail and thirteen pin oaks in loose groups (not in a row). At s ~1350-1360 the strip and track swing 1.5-2 m towards the walk round the end of the parking. LOOK 2019-05-08 [6], 2026-06 [C4]. Then ginkgos and red oaks in the band.
- **At s 1414** the accessible bay: blue square with white wheelchair on the asphalt, hatched aisle (white 0.10-0.15 m lines, slanted), four white bars across the track, yellow pad about 0.6 x 1.2 m set in the concrete. Straight after it the planted island s 1420-1433: granite rim with a second low granite step, **black picket rail 0.5-0.6 m high**, tall buff grasses. LOOK 2026-10-24 [C7].
- **South.** Shop terrace with steps, low walls, hedge boxes and iron handrails between the walk and the doors. Walk: brick band of four bricks, then concrete with bright new squares. **Trees stand in round-pattern iron grates**, square frame about 1.2 m, rust brown. Black hoop beside each second tree; bench; black pay machine about 1.5-1.7 m tall beside the lamp. Red maples to s 1366, then sweetgums, all young. LOOK 2025-12 [C5]. The strip is brick at s 1286-1321 (hoops), 1329-1368, 1381-1405 (hoops), with a driveway (green) at s 1370-1380.
- **Accessible bay:** S s 1426. **At s 1432 S** a galvanised mast pole and a black lamp stand 1.5 m apart on the brick nose. LOOK 2026-06-10 [C6].

### 2.3 Buick St / St Paul St to Harry Agganis Way / Pleasant St (s 1449-1670)

*What makes it different: the only block with a full brick walk, and the only one with old trees.*

- **Lanes.** Two each way. Yellow hatching beside the reservation westbound s 1462-1530. PLAN.
- **North, the arena front.** A sheet of red brick 200 m long: s 1466-1675, v +22.9..27, reaching back to the doors, 934 m2 (PLAN; LOOK 2023-09-27 [C14]). Between it and the track: brick strip and long tree openings v +18.7..21.5. **Twelve mature honeylocusts, 0.18-0.28 m trunks**, 9-10 m apart, with three empty pits. Wide flights of steps, low pale walls, pink flower beds, black benches at s ~1621. Lamps at s 1514, 1538, 1567, 1594, 1621, each checked in a photo; they are within 0.9 m of the city's older lamp list. Pay machines in the strip at s 1542, 1583, 1622.
  - **Bus island** s 1463-1494, v +16.3..20: concrete, shelter and bench, track behind it at v +20.5..22.
  - **Hoop island** s 1619-1644, v +13.7..16.5: strip widened to 2.8 m with bike hoops.
  - Planted island s 1650-1666, v +14.7..17.5.
- **South.** Planted island s 1463-1485, driveways (green) at s 1491, 1516, 1563; strips between them; accessible bay s 1594; **bus island** s 1599-1640, v -15.0..-17.8, with black shelter and a black railing between platform and track (LOOK 2020 [4]; the map says no shelter). Elms, oaks and sweetgums, all 0.05-0.10 m trunks.
- **At Agganis Way / Pleasant St** the two side streets are 24 m apart, so there are two crossings of the tracks and an extra island block between them. Both side-street crossings are **raised tables**. MAP.

### 2.4 Harry Agganis Way / Pleasant St to Babcock St (s 1670-1907)

*What makes it different: the most driveways on the south, and a clean row of small zelkovas and shop fronts on the north.*

- **Lanes.** Westbound two, then **three from s 1835** (left pocket at Babcock). Eastbound two, then **three from s 1742 to 1677** (left pocket at Agganis Way). **No parking eastbound between s 1907 and 1742.** MAP. Yellow hatching beside the station taper s 1770-1840. PLAN.
- **North.** Strips s 1713-1730, 1734-1759, 1763-1774, 1782-1791 (v +15.8..16.5) and 1815-1825, 1830-1852, 1856-1880 (v +18.1..18.9; the third lane pushes parking and strip outwards). Kerb stones here have a deep rough face, 0.12-0.15 m. Order along the band, repeated every 9 m: **zelkova, black bench, two hoops, litter pair, lamp**. LOOK 2025-09 [C8]. From s 1817 red maples; at the noses of the strips the two granite kerbs close in a neat half circle about 0.45 m in radius. LOOK 2025-04-23 [C9]. Accessible bay s 1778. Wide driveway (green) s 1794-1814.
  - Shop fronts: dark steel and glass, folding boards on the walk, planters (names blank).
- **South.** Planted island just west of the junction (s ~1695-1711) with two London planes in tall grasses. LOOK 2020 [4]. Driveways (green) at s 1697, 1726, 1771, 1800, 1843, and Crowninshield Rd at 1816. Trees only at s 1741-1768; **s 1770-1885 is bare of trees**. Bus island s 1853-1889, v -14.7..-17.5, with a glass and dark steel shelter, flat roof edge about 0.3 m deep, lamp behind it. LOOK 2023-09-27 [C14].
- **At Babcock** green paint on both sides across the mouth; a black litter bin at the south-east corner, two mail boxes at the south-west; walk and bike heads on black posts.

### 2.5 Babcock St to Alcorn St / Naples Rd (s 1907-2076)

*What makes it different: old elms. This is the only place on this stretch with a high crown over the street.*

- **Lanes.** Two each way, both parking lanes.
- **North.** Bus island s 1922-1966, v +16..19, shelter and bench. Strips s 1972-2002 and 2014-2028. Pin oaks with 0.30-0.48 m trunks and one pagoda tree at s 1975-2031. Accessible bay s 2011: hatched aisle and white bars over the track. LOOK winter 2025 [C15]. The track then slides out over a **50 m long green weave**, s 2028-2078, and becomes a painted lane from s 2036.
- **South.** Four big American elms, trunks 0.56-0.89 m: s 1949, 2011, 2038, 2073. They stand **right at the walk kerb** in mulch openings of 1.5-2 m. Pin oaks between them. Strip s 1924-1959, 1971-1985, 2006-2038, 2042-2071. Before the Babcock stop line the strip is cracked and patched, with bricks missing round a removed post. LOOK 2026-10-02 [C10]. White triangles point at the rider before each crossing of the track. LOOK 2025-12 [C12]. Accessible bay s 1962. Single hoops at s 1957-2071.
  - The shop terrace gives way at s ~2030 to pale brick and stone apartment houses with bay fronts; the walk there is plain concrete, stained, with a black asphalt patch and a round cover. LOOK 2025-01-09 [C13].
- The green patch at Winslow Rd (s 1991-2004) runs between two strip noses.

### 2.6 Alcorn St / Naples Rd to Packard's Corner (s 2076-2230)

*What makes it different: the rebuild stops. No brick strip, no track.*

- **Lanes.** The carriageways split at s 2099: through lanes to Brighton Ave, left lanes over the tracks. Painted bike lane westbound from s 2036, eastbound until s 2084. MAP.
- **Reservation.** **A concrete barrier about 0.8 m high** runs along both sides of the tracks, s 2078-2148 (PLAN), still there on 2026-11-20, tan and stained (LOOK [C16]).
- **North.** Worn granite kerb against parked cars, walk slabs with black gum spots, no brick band. Slim black pole meter about 1.5 m tall. LOOK 2026-11-20 [C16]. Speckled concrete lamp posts stood here in Sept 2023 (LOOK [C14] at s 2102). Iron fence 2.4 m with brick posts on the frontage at s 2095-2150 (PLAN). Bus stop and shelter at s ~2110-2140, 26-dock bike share row.
- **South.** Red-brown brick apartment houses with green cornices and white stone basements. Old oak in a pit edged with a **ring of loose red brick** level with the walk; asphalt patches at the kerb; walk 4-4.5 m. LOOK 2026-11-20 [C17]. New black lamps at s 2093 and 2139 (LOOK [C17] [C18]).
- **Packard's Corner.** Bar crossings over Malvern, Brighton Ave (both roadways) and the avenue; a triangle island on the south; two thin concrete median islands; red signals on black posts with pyramid bases. READ (May 2020 drawing, existing state in grey) [7]; LOOK Jun 2026 [C19]. **The map says "no pad" at all of these crossings.** In the reservation: tall tan concrete-coloured posts with **two curved arms and flat grey heads**, one long, one short. LOOK 2026-06 [C19].
- **Trees.** One old American elm N s 2163 (0.81 m). Red oaks and elms round the frontage road; it has a **lawn island** with a rough granite kerb and worn grass at its nose. LOOK 2026-10-24 [C20].

## 3. Brighton Avenue's end

- Two roadways with a planted median west of Malvern St, about 11 trees, a hatched taper at its east end. READ [7].
- **Bus lane painted dull dark red, full lane width**, between travel lane and parking, with white word marks and bike chevrons (word marks blank). Eastbound since summer 2019, westbound since autumn 2019. READ and LOOK [8].
- Bike box before the eastbound stop line; green lane through the junction to the east. READ [7].
- North walk 7.0 m in the first block, then 2.7-3.0 m. READ (2010-11 survey) [D3].
- Ten street trees in the city list; table 7.2.
- Two-storey brick blocks with patterned brick bands and awnings on the north (names blank). LOOK 2026-07-21 [C21], 2025-10-07 [C22].
- Platform side at s ~2256: tan concrete barrier with black picket rail on top, black glass shelter with pale curved roof; asphalt in front badly cracked and sealed. LOOK 2026-07-21 [C21].

## 4. Side streets, north

Kerb-to-kerb widths: MAP/READ (state road layer) unless said. Mouth widths at the avenue: PLAN. Walk widths: READ 2010-11 survey [D3].

| Street | Width | Mouth | What it looks like |
|---|---|---|---|
| **Harry Agganis Way** (s 1680) | 19.5 m | 12.9 m | **Raised crossing** at the mouth, -71.118517, 42.351650. Metered parking. West walk wide concrete (3.8-7.6 m) with **old gnarled trees in bare mulch pits** about 1.2 x 2 m and pale tan brick building walls; east side the arena. Black fluted lamp with a yellow crossing sign on it. LOOK 2026-11-20 [C23] |
| **Buick St** (s 1449) | 10.4 m | 9.5 m | Brick walks 3.0 m both sides, granite reveal 0.15 m; no city trees listed; private planting and flower beds. READ [D3]; LOOK 2023-09-27 [C14] |
| **Babcock St** north (s 1907) | 15.9 m | 12.1 m | Sharrows to Gardner St; north of it an exclusive bike lane on one side, sharrow on the other, parking on the right. East walk by the tower: about 4.5 m of clean pale concrete, **brick band of five bricks**, bluish granite kerb, young red maples in bark pits with a flat iron edge. South of Gardner the west walk is cracked with asphalt patches and **yellow-painted kerb**. LOOK 2026-11-20 [C24], 2024-02-15 [C25] |
| **Gardner St** (v +127) | 11.0 m | | One way east from Malvern to Alcorn, two-way to Babcock. North walk by the field: **brick band 0.6 m, concrete 1.8 m, bark strip 2.5-3 m with columnar trees every 5-6 m, then a brick wall 0.6 m with black iron fence and brick piers**. Black fluted lamps with bell lanterns. West of Alcorn: timber poles, thick evergreen hedge about 3 m behind a chain-link fence, plain narrow walk. LOOK 2026-11-23 [C26] [C27]; fence MAP |
| **Ashford St** (v +222) | 11.0 m | | Two-way, 36 m of one-way at Malvern. Walk 2.0-2.6 m. North side from Babcock to about s 2013: brick band 0.45 m and clean concrete, low ground cover, short grey bollard lamps. West part: **timber poles 9-11 m with three to six wires, flat lamp on a 2 m arm**, black iron fence, mulch strip and oaks behind the walk. Red utility paint on the asphalt. LOOK 2026-11-20/23 [C28] [C29] [C30] |
| **Alcorn St** (s 2068) | 11.0 m | 7.8 m | Two-way, no parking for the first 116 m. **Speckled concrete posts**, narrow concrete walk (2.0-2.3 m) with weeds in the joints, low worn granite; oaks and black iron fence on the east. Ladder crossing at the mouth, no signal, stop sign. LOOK 2026-07-17 [C31], 2026-11-23 [C32] |
| **Malvern St** (s 2190) | 11.0 m | | Timber poles, heavy bundles of wire, patched asphalt, chain-link fence with ivy on the west, new corner ramps with **bright yellow pads** at Gardner St. LOOK 2026-10-15 [C33], 2026-11-23 [C34] |
| **Braves Field Way** | service lane | | No markings, no walk. MAP |

Hydrants on side streets are in table 7.5. City trees on side streets: table 7.2.

## 5. Side streets, south (Brookline)

| Street | Width | Mouth | Marks and signs |
|---|---|---|---|
| **Amory St** (s 1286) | 18.3 m near the avenue | 10.8 m | double yellow; signal; the crossing is raised according to the map |
| **St Paul St** (s 1449) | 15.2 m | 8.9 m | bike lane right, sharrow left, parking right |
| **Pleasant St** (s 1656) | 12.2 m | 8.4 m | **raised crossing**, -71.118307, 42.351223; parking right |
| **Crowninshield Rd** (s 1821) | 15.2 m | 8.1 m | one-way towards the avenue; stop sign -71.120300, 42.351447; ladder with pads |
| **Babcock St** south (s 1907) | 16.8 m | 11.2 m | bike lane one side, sharrow the other |
| **Winslow Rd** (s 1997) | 12.2 m | 7.4 m | parking both sides; ladder with pads; speed plate on post at the brick side wall (LOOK 2023-09-27 [C14]) |
| **Naples Rd** (s 2084) | 15.2 m | 10.1 m | bike lane right, sharrow left; **stop sign, no signal**: -71.123448, 42.351836; two dark sign posts at a clipped hedge, wires overhead (LOOK 2023-09-27 [C14]) |
| **Fuller St** (s ~2215) | 14.0 m | | part of the Packard's signal |

At each mouth the walk crossing is set back 5-6 m behind the green bike crossing; between them stand a stop bar and white triangles (PLAN). Double yellow centre lines on Amory, St Paul, Buick, Pleasant, Agganis Way and Babcock (PLAN).

## 6. Wear, by age of surface

| Where | What is seen | Source |
|---|---|---|
| Rebuilt road, 7 years old | even mid grey, few cracks, one lengthwise joint per lane; oil spots in parking bays | LOOK 2026 [C4] [C7] [C10] |
| White lines | thick paint, **fine crazed net** on hatching and edge lines, edges still sharp | LOOK 2026-10 [C7] [C10] |
| Green | near the bridge thin and crazed in April 2026; at Buick, Babcock and Crowninshield still clean and bright | LOOK [5] [C7] [C10] |
| Brick strip | sound; loose bricks and grey mortar rings only round replaced sign posts; weeds at the inner kerb; sand and leaves at the noses | LOOK 2026 [C4] [C10] |
| Track | darker, fine; square trench patches at s ~1352 S; pink and white utility paint | LOOK 2025-12 [C5] |
| Old road at Packard's | long open cracks, block cracking, sealed joints, sunken gutter | LOOK 2026-07 [C21], 2026-10 [C20] |
| Alcorn, Malvern, Ashford | dark patchwork, faint old lines, weeds at kerb joints | LOOK 2026 [C30]-[C34] |

## 7. Position tables

### 7.1 Trees on the avenue (READ [D1], 2026-12-21)

| side | s | v | lng, lat | kind | trunk, inches |
|---|---|---|---|---|---|
| N | 1213 | 22.2 | -71.112910, 42.350970 | Ginkgo | 2.0 |
| N | 1219 | 22.4 | -71.112976, 42.350980 | Ginkgo | 2.0 |
| N | 1230 | 22.2 | -71.113110, 42.350994 | Ginkgo | 3.0 |
| N | 1235 | 22.0 | -71.113174, 42.351000 | Ginkgo | 3.0 |
| N | 1272 | 21.5 | -71.113610, 42.351048 | Sweetgum, Common | 3.0 |
| N | 1277 | 21.9 | -71.113680, 42.351060 | Sweetgum, Common | 3.0 |
| N | 1298 | 21.4 | -71.113930, 42.351086 | Oak, Pin | 3.0 |
| N | 1301 | 20.9 | -71.113970, 42.351086 | Oak, Pin | 3.0 |
| N | 1306 | 21.0 | -71.114020, 42.351093 | Oak, Pin | 3.0 |
| N | 1308 | 21.9 | -71.114050, 42.351105 | Oak, Pin | 3.0 |
| N | 1312 | 22.2 | -71.114090, 42.351112 | Oak, Pin | 3.0 |
| N | 1314 | 20.1 | -71.114120, 42.351097 | Oak, Pin | 3.0 |
| N | 1319 | 19.6 | -71.114180, 42.351100 | Oak, Pin | 3.0 |
| N | 1322 | 21.9 | -71.114210, 42.351124 | Oak, Pin | 3.0 |
| N | 1325 | 21.4 | -71.114250, 42.351124 | Oak, Pin | 3.0 |
| N | 1328 | 20.4 | -71.114290, 42.351120 | Oak, Pin | 3.0 |
| N | 1339 | 19.8 | -71.114420, 42.351130 | Oak, Pin | 3.0 |
| N | 1342 | 21.5 | -71.114456, 42.351150 | Oak, Pin | 3.0 |
| N | 1346 | 22.0 | -71.114500, 42.351160 | Oak, Pin | 3.0 |
| N | 1349 | 22.1 | -71.114540, 42.351166 | Ginkgo | 2.0 |
| N | 1359 | 21.8 | -71.114655, 42.351177 | Ginkgo | 2.0 |
| N | 1366 | 22.0 | -71.114746, 42.351190 | Ginkgo | 2.0 |
| N | 1374 | 21.4 | -71.114845, 42.351196 | Oak, Northern Red | 3.0 |
| N | 1388 | 22.1 | -71.115010, 42.351223 | Ginkgo | 2.0 |
| N | 1397 | 22.5 | -71.115120, 42.351240 | Ginkgo | 3.0 |
| N | 1401 | 22.2 | -71.115166, 42.351242 | Ginkgo | 3.0 |
| N | 1412 | 22.4 | -71.115295, 42.351260 | Oak, Northern Red | 3.0 |
| N | 1420 | 21.7 | -71.115390, 42.351265 | Oak, Northern Red | 2.0 |
| N | 1428 | 23.1 | -71.115490, 42.351290 | Oak, Northern Red | 2.0 |
| N | 1503 | 20.6 | -71.116390, 42.351376 | Empty Pit/Planting Site | pit empty |
| N | 1508 | 20.2 | -71.116455, 42.351380 | Honeylocust | 9.0 |
| N | 1519 | 20.6 | -71.116590, 42.351400 | Honeylocust | 8.0 |
| N | 1527 | 20.1 | -71.116680, 42.351406 | Empty Pit/Planting Site | pit empty |
| N | 1534 | 20.2 | -71.116770, 42.351418 | Honeylocust | 11.0 |
| N | 1545 | 20.6 | -71.116900, 42.351437 | Honeylocust | 10.0 |
| N | 1554 | 20.0 | -71.117000, 42.351444 | Honeylocust | 8.0 |
| N | 1563 | 20.3 | -71.117110, 42.351460 | Honeylocust | 8.0 |
| N | 1574 | 20.9 | -71.117250, 42.351482 | Honeylocust | 8.0 |
| N | 1584 | 20.6 | -71.117370, 42.351494 | Honeylocust | 8.0 |
| N | 1599 | 20.4 | -71.117546, 42.351513 | Honeylocust | 9.0 |
| N | 1608 | 20.1 | -71.117660, 42.351524 | Honeylocust | 9.0 |
| N | 1617 | 20.5 | -71.117760, 42.351540 | Honeylocust | 7.0 |
| N | 1637 | 20.7 | -71.118000, 42.351570 | Honeylocust | 9.0 |
| N | 1642 | 20.7 | -71.118065, 42.351578 | Empty Pit/Planting Site | pit empty |
| N | 1705 | 19.5 | -71.118820, 42.351658 | Tulip Tree | 3.0 |
| N | 1718 | 19.5 | -71.118980, 42.351677 | Zelkova, Japanese | 3.0 |
| N | 1730 | 19.7 | -71.119125, 42.351696 | Zelkova, Japanese | 3.0 |
| N | 1738 | 19.3 | -71.119220, 42.351704 | Zelkova, Japanese | 3.0 |
| N | 1746 | 19.3 | -71.119310, 42.351715 | Zelkova, Japanese | 3.0 |
| N | 1757 | 19.6 | -71.119446, 42.351734 | Zelkova, Japanese | 3.0 |
| N | 1763 | 19.3 | -71.119520, 42.351740 | Zelkova, Japanese | 3.0 |
| N | 1770 | 19.3 | -71.119600, 42.351750 | Zelkova, Japanese | 3.0 |
| N | 1783 | 19.6 | -71.119760, 42.351772 | Zelkova, Japanese | 3.0 |
| N | 1791 | 19.7 | -71.119850, 42.351784 | Zelkova, Japanese | 3.0 |
| N | 1806 | 20.7 | -71.120030, 42.351814 | Oak, Hybrid English | 2.0 |
| N | 1817 | 21.5 | -71.120160, 42.351837 | Maple, Red | 3.0 |
| N | 1825 | 21.8 | -71.120260, 42.351852 | Maple, Red | 3.0 |
| N | 1837 | 21.9 | -71.120400, 42.351870 | Maple, Red | 3.0 |
| N | 1841 | 21.9 | -71.120445, 42.351875 | Maple, Red | 3.0 |
| N | 1851 | 21.9 | -71.120570, 42.351890 | Maple, Red | 3.0 |
| N | 1854 | 22.4 | -71.120610, 42.351900 | Maple, Red | 3.0 |
| N | 1869 | 22.4 | -71.120780, 42.351920 | Maple, Red | 3.0 |
| N | 1874 | 22.0 | -71.120850, 42.351925 | Maple, Red | 3.0 |
| N | 1880 | 22.7 | -71.120911, 42.351939 | Elm, Chinese | 2.0 |
| N | 1953 | 20.4 | -71.121796, 42.352024 | Tupelo, Black | 2.0 |
| N | 1962 | 19.5 | -71.121910, 42.352030 | Lilac, Japanese Tree | 3.0 |
| N | 1975 | 19.7 | -71.122060, 42.352050 | Pagoda Tree, Japanese | 9.0 |
| N | 1988 | 20.3 | -71.122215, 42.352074 | Oak, Pin | 12.0 |
| N | 2005 | 20.1 | -71.122420, 42.352097 | Oak, Pin | 13.0 |
| N | 2018 | 19.5 | -71.122574, 42.352110 | Oak, Pin | 12.0 |
| N | 2031 | 20.1 | -71.122734, 42.352135 | Oak, Pin | 19.0 |
| N | 2050 | 19.7 | -71.122960, 42.352158 | Oak, Swamp White | 3.0 |
| N | 2163 | 21.0 | -71.124350, 42.352325 | Elm, American | 32.0 |
| N | 2173 | 19.9 | -71.124466, 42.352320 | Elm, Accolade | 5.0 |
| N | 2180 | 17.6 | -71.124565, 42.352303 | Oak, Northern Red | 3.0 |
| N | 2190 | 15.7 | -71.124710, 42.352283 | Elm, Accolade | 7.0 |
| N | 2195 | 17.3 | -71.124810, 42.352283 | Oak, Northern Red | 3.0 |
| N | 2199 | 20.9 | -71.124910, 42.352287 | Elm, Accolade | 6.0 |
| N | 2203 | 26.0 | -71.125015, 42.352295 | Oak, Northern Red | 3.0 |
| N | 2238 | 16.1 | -71.125275, 42.351982 | Honeylocust | 2.0 |
| N | 2243 | 14.3 | -71.125305, 42.351936 | Maple, Norway | 12.0 |
| S | 1072 | -21.8 | -71.111300, 42.350376 | Elm, Accolade | 6.0 |
| S | 1081 | -21.0 | -71.111400, 42.350395 | Elm, Accolade | 3.0 |
| S | 1089 | -20.6 | -71.111496, 42.350410 | Elm, Accolade | 4.0 |
| S | 1097 | -20.9 | -71.111600, 42.350420 | Elm, Accolade | 3.0 |
| S | 1107 | -20.5 | -71.111720, 42.350437 | Elm, Accolade | 5.0 |
| S | 1116 | -20.2 | -71.111820, 42.350452 | Elm, Accolade | 3.0 |
| S | 1125 | -20.3 | -71.111930, 42.350464 | Elm, Accolade | 6.0 |
| S | 1155 | -19.3 | -71.112290, 42.350517 | Elm, Accolade | 3.0 |
| S | 1164 | -18.7 | -71.112400, 42.350536 | Elm, Accolade | 4.0 |
| S | 1171 | -18.4 | -71.112480, 42.350548 | Elm, Accolade | 3.0 |
| S | 1180 | -18.2 | -71.112590, 42.350563 | Elm, Accolade | 4.0 |
| S | 1190 | -17.9 | -71.112710, 42.350580 | Oak, Pin | 3.0 |
| S | 1203 | -18.2 | -71.112870, 42.350597 | Oak, Pin | 3.0 |
| S | 1211 | -19.1 | -71.112960, 42.350600 | Oak, Pin | 3.0 |
| S | 1217 | -18.6 | -71.113030, 42.350613 | Oak, Pin | 3.0 |
| S | 1227 | -19.1 | -71.113160, 42.350624 | Oak, Pin | 3.0 |
| S | 1311 | -19.6 | -71.114160, 42.350740 | Maple, Red | 2.0 |
| S | 1320 | -20.1 | -71.114280, 42.350750 | Maple, Red | 2.0 |
| S | 1329 | -19.8 | -71.114380, 42.350765 | Maple, Red | 2.0 |
| S | 1338 | -19.6 | -71.114494, 42.350780 | Maple, Red | 2.0 |
| S | 1347 | -19.3 | -71.114600, 42.350796 | Maple, Red | 2.0 |
| S | 1356 | -19.5 | -71.114710, 42.350807 | Maple, Red | 2.0 |
| S | 1366 | -19.5 | -71.114830, 42.350822 | Maple, Red | 2.0 |
| S | 1386 | -19.5 | -71.115060, 42.350850 | Oak, Swamp White | 2.0 |
| S | 1394 | -19.7 | -71.115160, 42.350860 | Sweetgum, Common | 2.0 |
| S | 1402 | -19.7 | -71.115260, 42.350872 | Sweetgum, Common | 3.0 |
| S | 1411 | -19.2 | -71.115370, 42.350890 | Sweetgum, Common | 3.0 |
| S | 1419 | -18.9 | -71.115460, 42.350903 | Sweetgum, Common | 3.0 |
| S | 1478 | -19.5 | -71.116165, 42.350983 | Elm, Accolade | 4.0 |
| S | 1486 | -19.2 | -71.116264, 42.350998 | Elm, Accolade | 3.0 |
| S | 1501 | -20.0 | -71.116450, 42.351013 | Oak, Pin | 3.0 |
| S | 1511 | -19.5 | -71.116570, 42.351032 | Oak, Swamp White | 3.0 |
| S | 1527 | -18.9 | -71.116760, 42.351060 | Elm, Accolade | 3.0 |
| S | 1542 | -19.7 | -71.116936, 42.351074 | Elm, Accolade | 4.0 |
| S | 1550 | -18.9 | -71.117030, 42.351093 | Elm, Accolade | 4.0 |
| S | 1557 | -19.3 | -71.117120, 42.351100 | Elm, Accolade | 3.0 |
| S | 1582 | -19.5 | -71.117420, 42.351135 | Sweetgum, Common | 3.0 |
| S | 1590 | -19.9 | -71.117520, 42.351143 | Sweetgum, Common | 3.0 |
| S | 1600 | -19.5 | -71.117630, 42.351160 | Hornbeam, European | 2.0 |
| S | 1694 | -17.3 | -71.118760, 42.351315 | Planetree, London | 3.0 |
| S | 1711 | -17.3 | -71.118965, 42.351340 | Planetree, London | 3.0 |
| S | 1741 | -19.9 | -71.119330, 42.351360 | Elm, Accolade | 4.0 |
| S | 1751 | -20.4 | -71.119446, 42.351370 | Elm, Accolade | 5.0 |
| S | 1760 | -20.0 | -71.119560, 42.351387 | Elm, Accolade | 4.0 |
| S | 1768 | -19.5 | -71.119650, 42.351402 | Elm, Accolade | 5.0 |
| S | 1888 | -19.3 | -71.121090, 42.351578 | Honeylocust, Thornless | 2.0 |
| S | 1949 | -18.6 | -71.121826, 42.351673 | Elm, American | 32.0 |
| S | 1961 | -19.1 | -71.121970, 42.351685 | Elm, Accolade | 4.0 |
| S | 1970 | -19.4 | -71.122080, 42.351696 | Elm, Accolade | 4.0 |
| S | 1979 | -19.6 | -71.122190, 42.351707 | Elm, Accolade | 5.0 |
| S | 2011 | -18.3 | -71.122570, 42.351765 | Elm, American | 33.0 |
| S | 2020 | -18.5 | -71.122680, 42.351776 | Oak, Pin | 3.0 |
| S | 2030 | -18.6 | -71.122800, 42.351790 | Oak, Pin | 3.0 |
| S | 2038 | -18.5 | -71.122900, 42.351803 | Elm, American | 22.0 |
| S | 2050 | -18.5 | -71.123040, 42.351820 | Oak, Pin | 3.0 |
| S | 2060 | -17.9 | -71.123160, 42.351840 | Oak, Pin | 3.0 |
| S | 2073 | -15.5 | -71.123310, 42.351880 | Elm, American | 35.0 |
| S | 2123 | -17.4 | -71.123910, 42.351933 | Oak, Swamp White | 7.0 |
| S | 2223 | -25.6 | -71.124780, 42.351820 | Empty Pit/Planting Site | pit empty |
| S | 2231 | -25.4 | -71.124855, 42.351765 | Empty Pit/Planting Site | pit empty |
| S | 2239 | -25.9 | -71.124920, 42.351710 | Empty Pit/Planting Site | pit empty |
| S | 2249 | -25.6 | -71.125010, 42.351646 | Oak, Northern Red | 16.0 |
| S | 2264 | -26.7 | -71.125180, 42.351513 | Elm, Accolade | 2.0 |

### 7.2 City trees on the side streets and Brighton Ave (READ [D1])

| street | lng, lat | kind | trunk, inches |
|---|---|---|---|
| Ashford Street | -71.125900, 42.354510 | Scheduled Planting Site - Fall 2026 | 0E-8 |
| Ashford Street | -71.124825, 42.354320 | Honeylocust | 7.00 |
| Ashford Street | -71.124535, 42.354313 | Honeylocust | 9.00 |
| Ashford Street | -71.124380, 42.354286 | Honeylocust | 8.00 |
| Ashford Street | -71.124084, 42.354260 | Honeylocust | 13.0 |
| Ashford Street | -71.123980, 42.354248 | Honeylocust | 10.0 |
| Ashford Street | -71.123886, 42.354237 | Honeylocust | 9.00 |
| Ashford Street | -71.123795, 42.354225 | Honeylocust | 9.00 |
| Ashford Street | -71.123700, 42.354218 | Honeylocust | 8.00 |
| Ashford Street | -71.123604, 42.354206 | Honeylocust | 9.00 |
| Ashford Street | -71.123505, 42.354190 | Honeylocust | 10.0 |
| Ashford Street | -71.123410, 42.354183 | Honeylocust | 10.0 |
| Ashford Street | -71.122360, 42.354053 | Zelkova, Japanese | 12.0 |
| Ashford Street | -71.122120, 42.354023 | Empty Pit/Planting Site | 0E-8 |
| Babcock Street | -71.121070, 42.353207 | Maple, Red | 5.00 |
| Babcock Street | -71.121050, 42.353302 | Maple, Red | 5.00 |
| Babcock Street | -71.121010, 42.353420 | Maple, Red | 5.00 |
| Babcock Street | -71.121000, 42.353500 | Maple, Red | 5.00 |
| Babcock Street | -71.120970, 42.353596 | Maple, Red | 5.00 |
| Babcock Street | -71.120960, 42.353695 | Maple, Red | 5.00 |
| Babcock Street | -71.120926, 42.353090 | Maple, Red | 3.00 |
| Babcock Street | -71.120910, 42.353188 | Maple, Red | 3.00 |
| Babcock Street | -71.120890, 42.353287 | Maple, Red | 3.00 |
| Babcock Street | -71.120860, 42.353394 | Maple, Red | 3.00 |
| Babcock Street | -71.120840, 42.353477 | Maple, Red | 3.00 |
| Babcock Street | -71.120830, 42.353570 | Maple, Red | 3.00 |
| Brighton Avenue | -71.126170, 42.352196 | Honeylocust | 8.00 |
| Brighton Avenue | -71.126140, 42.352417 | Honeylocust | 10.0 |
| Brighton Avenue | -71.126076, 42.352190 | Honeylocust | 8.00 |
| Brighton Avenue | -71.126020, 42.352406 | Honeylocust | 9.00 |
| Brighton Avenue | -71.125854, 42.352158 | Honeylocust | 10.0 |
| Brighton Avenue | -71.125850, 42.352390 | Honeylocust | 9.00 |
| Brighton Avenue | -71.125465, 42.352110 | Honeylocust | 11.0 |
| Commonwealth Ave | -71.118600, 42.351734 | Honeylocust | 14.0 |
| Commonwealth Ave | -71.118580, 42.351837 | Honeylocust | 15.0 |
| Commonwealth Ave | -71.118560, 42.351974 | Honeylocust | 18.0 |
| Commonwealth Ave | -71.118540, 42.352050 | Honeylocust | 14.0 |
| Commonwealth Avenue | -71.126180, 42.351330 | Oak, Shingle | 2.00 |
| Commonwealth Avenue | -71.126140, 42.350925 | Elm | 2.00 |
| Commonwealth Avenue | -71.126114, 42.350800 | Oak, Northern Red | 26.0 |
| Commonwealth Avenue | -71.126050, 42.350975 | Honeylocust | 3.00 |
| Commonwealth Avenue | -71.126030, 42.351410 | Oak, Northern Red | 16.0 |
| Commonwealth Avenue | -71.125960, 42.350883 | Oak, Northern Red | 27.0 |
| Commonwealth Avenue | -71.125950, 42.351020 | Oak, Northern Red | 2.00 |
| Commonwealth Avenue | -71.125852, 42.351089 | Oak, Shingle | 2.00 |
| Commonwealth Avenue | -71.125790, 42.350986 | Oak, Northern Red | 38.0 |
| Commonwealth Avenue | -71.125772, 42.351136 | Oak, Shingle | 2.00 |
| Commonwealth Avenue | -71.125670, 42.351048 | Planetree, London | 7.00 |
| Commonwealth Avenue | -71.125640, 42.351210 | Oak, Northern Red | 14.0 |
| Commonwealth Avenue | -71.125514, 42.351286 | Elm, Accolade | 2.00 |
| Commonwealth Avenue | -71.125480, 42.351162 | Oak, Black | 26.0 |
| Commonwealth Avenue | -71.125428, 42.351346 | Elm, Valley Forge | 2.00 |
| Commonwealth Avenue | -71.125360, 42.351250 | Oak, Northern Red | 37.0 |
| Commonwealth Avenue | -71.125284, 42.351458 | Oak, Northern Red | 15.0 |
| Commonwealth Avenue | -71.125210, 42.351337 | Elm, Accolade | 2.00 |
| Commonwealth Avenue | -71.125084, 42.351425 | Oak, Northern Red | 31.0 |
| Commonwealth Avenue | -71.124560, 42.351826 | Oak, Northern Red | 25.0 |
| Commonwealth Avenue | -71.124430, 42.351887 | Elm | 18.0 |
| Commonwealth Avenue | -71.122500, 42.351532 | Maple, Norway | 9.00 |
| Commonwealth Avenue | -71.122390, 42.351510 | Maple, Norway | 9.00 |
| Commonwealth Avenue | -71.122380, 42.351640 | Maple, Norway | 10.0 |
| Commonwealth Avenue | -71.118416, 42.351803 | Honeylocust | 9.00 |
| Commonwealth Avenue | -71.118400, 42.351860 | Empty Pit/Planting Site | 0E-8 |
| Commonwealth Avenue | -71.118390, 42.351910 | Honeylocust | 8.00 |
| Commonwealth Avenue | -71.118300, 42.352290 | Linden, Littleleaf | 6.00 |
| Commonwealth Avenue | -71.118300, 42.352350 | Linden, Littleleaf | 7.00 |
| Commonwealth Avenue | -71.118270, 42.352460 | Empty Pit/Planting Site | 0E-8 |
| Gardner Street | -71.125630, 42.353485 | Linden, Littleleaf | 2.00 |
| Gardner Street | -71.125530, 42.353470 | Maple, Norway | 16.0 |
| Gardner Street | -71.125380, 42.353455 | Maple, Norway | 15.0 |
| Gardner Street | -71.121086, 42.353107 | Maple, Red | 5.00 |

### 7.3 Lamp posts seen after the rebuild (READ position of a sign, LOOK that it hangs on a lamp)

The arena block and Naples to Packard's keep the older places; elsewhere posts moved by 2-10 m. "2023" = photo of 27 Sept 2023 [C14].

| side | s | v | lng, lat of the sign on the post | photo | distance to the nearest lamp of the 2016 list |
|---|---|---|---|---|---|
| N | 1174 | 21.7 | -71.112443, 42.350909 | 2023 | 2.6 m |
| N | 1205 | 22.2 | -71.112815, 42.350959 | 2023 | 3.4 m |
| N | 1514 | 19.3 | -71.116526, 42.351380 | 2023 | 0.9 m |
| N | 1538 | 19.3 | -71.116818, 42.351416 | 2023 | 0.8 m |
| N | 1567 | 19.3 | -71.117164, 42.351458 | 2023 | 0.7 m |
| N | 1594 | 19.4 | -71.117482, 42.351496 | 2023 | 0.9 m |
| N | 1621 | 19.5 | -71.117817, 42.351537 | 2023 | 0.8 m |
| N | 1720 | 19.3 | -71.119001, 42.351678 | 2023 | 6.0 m |
| N | 1752 | 19.5 | -71.119379, 42.351725 | 2023 | 2.9 m |
| S | 1220 | -18.0 | -71.113070, 42.350623 | 2023 | 2.4 m |
| S | 1239 | -15.1 | -71.113289, 42.350675 | 2026-12-17 | 2.4 m |
| S | 1352 | -19.4 | -71.114659, 42.350802 | 2025-12 | 5.0 m |
| S | 1407 | -19.4 | -71.115318, 42.350881 | 2023 | 4.7 m |
| S | 1431 | -16.0 | -71.115597, 42.350946 | 2026-06 | 2.9 m |
| S | 1587 | -18.7 | -71.117474, 42.351148 | 2023 | 7.5 m |
| S | 1863 | -19.6 | -71.120800, 42.351540 | 2023 | 5.1 m |
| S | 2046 | -17.5 | -71.122992, 42.351823 | 2023, 2025-12 | 2.2 m |
| S | 2063 | -17.5 | -71.123189, 42.351847 | 2023, 2026-06 | 10.2 m |
| S | 2093 | -16.2 | -71.123547, 42.351902 | 2026-06 | 10.0 m |
| S | 2139 | -16.7 | -71.124102, 42.351960 | 2026-11-20 | 3.7 m |

### 7.3b The city's lamp list of Dec 2016 (READ [D2], before the rebuild)

Use only for the rhythm and for blocks without a row in 7.3; put the post at v +19.3 (N) or -18.7 (S) (ESTIMATE from 7.3).

| side | s | v | lng, lat |
|---|---|---|---|
| N | 1177 | 22.0 | -71.112474, 42.350915 |
| N | 1189 | 20.7 | -71.112624, 42.350921 |
| N | 1204 | 19.3 | -71.112799, 42.350930 |
| N | 1235 | 18.6 | -71.113171, 42.350969 |
| N | 1273 | 18.6 | -71.113629, 42.351024 |
| N | 1296 | 18.4 | -71.113911, 42.351056 |
| N | 1324 | 18.8 | -71.114250, 42.351100 |
| N | 1354 | 18.4 | -71.114609, 42.351141 |
| N | 1435 | 19.0 | -71.115576, 42.351263 |
| N | 1461 | 18.6 | -71.115888, 42.351297 |
| N | 1489 | 18.6 | -71.116233, 42.351338 |
| N | 1514 | 18.5 | -71.116525, 42.351373 |
| N | 1538 | 18.5 | -71.116818, 42.351409 |
| N | 1567 | 18.6 | -71.117164, 42.351451 |
| N | 1593 | 18.6 | -71.117481, 42.351489 |
| N | 1621 | 18.7 | -71.117815, 42.351530 |
| N | 1647 | 18.7 | -71.118122, 42.351567 |
| N | 1665 | 18.7 | -71.118336, 42.351593 |
| N | 1693 | 18.5 | -71.118680, 42.351631 |
| N | 1726 | 18.4 | -71.119074, 42.351678 |
| N | 1754 | 18.3 | -71.119413, 42.351718 |
| N | 1792 | 18.4 | -71.119864, 42.351773 |
| N | 1830 | 18.4 | -71.120320, 42.351828 |
| N | 1859 | 18.2 | -71.120674, 42.351870 |
| N | 1894 | 18.3 | -71.121087, 42.351920 |
| N | 1921 | 18.9 | -71.121411, 42.351964 |
| N | 1954 | 18.2 | -71.121819, 42.352007 |
| N | 1986 | 18.4 | -71.122201, 42.352055 |
| N | 2017 | 18.3 | -71.122575, 42.352099 |
| N | 2044 | 18.4 | -71.122890, 42.352138 |
| N | 2078 | 18.4 | -71.123308, 42.352188 |
| N | 2102 | 18.4 | -71.123593, 42.352223 |
| N | 2134 | 18.8 | -71.123978, 42.352269 |
| N | 2171 | 17.8 | -71.124441, 42.352300 |
| N | 2198 | 18.0 | -71.124869, 42.352273 |
| N | 2248 | 15.0 | -71.125349, 42.351913 |
| S | 1072 | -20.8 | -71.111293, 42.350384 |
| S | 1103 | -20.7 | -71.111664, 42.350429 |
| S | 1129 | -20.6 | -71.111984, 42.350468 |
| S | 1150 | -17.1 | -71.112228, 42.350529 |
| S | 1173 | -17.0 | -71.112503, 42.350563 |
| S | 1197 | -17.0 | -71.112791, 42.350598 |
| S | 1218 | -17.0 | -71.113041, 42.350628 |
| S | 1240 | -17.1 | -71.113309, 42.350660 |
| S | 1260 | -17.0 | -71.113548, 42.350690 |
| S | 1297 | -16.9 | -71.113997, 42.350745 |
| S | 1326 | -17.0 | -71.114344, 42.350786 |
| S | 1357 | -17.0 | -71.114707, 42.350830 |
| S | 1389 | -17.0 | -71.115100, 42.350877 |
| S | 1392 | -23.9 | -71.115142, 42.350819 |
| S | 1408 | -23.9 | -71.115342, 42.350843 |
| S | 1434 | -17.1 | -71.115632, 42.350941 |
| S | 1464 | -17.2 | -71.116002, 42.350985 |
| S | 1496 | -17.1 | -71.116387, 42.351032 |
| S | 1528 | -16.9 | -71.116767, 42.351079 |
| S | 1560 | -16.9 | -71.117147, 42.351125 |
| S | 1594 | -17.0 | -71.117558, 42.351174 |
| S | 1639 | -17.1 | -71.118099, 42.351238 |
| S | 1665 | -17.0 | -71.118416, 42.351276 |
| S | 1689 | -17.0 | -71.118697, 42.351311 |
| S | 1725 | -16.8 | -71.119134, 42.351365 |
| S | 1753 | -16.8 | -71.119470, 42.351405 |
| S | 1791 | -16.9 | -71.119927, 42.351459 |
| S | 1829 | -16.8 | -71.120382, 42.351515 |
| S | 1859 | -17.0 | -71.120743, 42.351556 |
| S | 1892 | -16.9 | -71.121143, 42.351606 |
| S | 1925 | -17.1 | -71.121536, 42.351651 |
| S | 1954 | -16.9 | -71.121887, 42.351695 |
| S | 1984 | -17.1 | -71.122243, 42.351737 |
| S | 2017 | -16.8 | -71.122639, 42.351787 |
| S | 2044 | -16.8 | -71.122965, 42.351826 |
| S | 2073 | -17.4 | -71.123311, 42.351863 |
| S | 2103 | -17.0 | -71.123669, 42.351909 |
| S | 2135 | -17.0 | -71.124058, 42.351953 |
| S | 2170 | -20.5 | -71.124464, 42.351957 |
| S | 2257 | -14.2 | -71.125172, 42.351671 |

### 7.4 Pay machines (READ [S]; the plate "pay here" marks the place)

Not one every 85 m but these places: 18 on the avenue. By the strip where v is about 16; by the walk where v is about 19.

| side | s | v | lng, lat | record date |
|---|---|---|---|---|
| N | 1114 | 22.7 | -71.111718, 42.350830 | 2023-10-31 |
| N | 1166 | 23.1 | -71.112340, 42.350909 | 2025-08-08 |
| N | 1203 | 18.9 | -71.112793, 42.350925 | 2023-10-31 |
| N | 1355 | 18.9 | -71.114624, 42.351147 | 2023-10-31 |
| N | 1407 | 19.0 | -71.115243, 42.351222 | 2023-10-31 |
| N | 1542 | 16.3 | -71.116870, 42.351395 | 2023-10-31 |
| N | 1583 | 16.4 | -71.117360, 42.351454 | 2023-10-31 |
| N | 1622 | 16.2 | -71.117828, 42.351509 | 2023-10-31 |
| N | 1756 | 16.5 | -71.119441, 42.351705 | 2025-09-13 |
| N | 2001 | 16.2 | -71.122380, 42.352057 | 2025-08-08 |
| N | 2098 | 19.4 | -71.123541, 42.352226 | 2026-11-21 |
| N | 2195 | 20.4 | -71.124826, 42.352309 |  |
| S | 1172 | -14.8 | -71.112492, 42.350582 | 2023-10-31 |
| S | 1352 | -19.0 | -71.114658, 42.350806 | 2025-12-03 |
| S | 1404 | -15.8 | -71.115275, 42.350909 | 2023-10-31 |
| S | 1973 | -15.3 | -71.122103, 42.351736 | 2025-12-03 |
| S | 2048 | -14.4 | -71.123010, 42.351853 | 2025-12-03 |
| S | 2125 | -15.9 | -71.123934, 42.351949 | 2026-11-21 |
| side street | 1688 | 38.9 | -71.118574, 42.351805 | 2026-11-21 |
| side street | 1902 | 177.2 | -71.120876, 42.353343 | 2026-11-21 |
| side street | 1926 | 225.8 | -71.121068, 42.353809 | 2026-11-24 |
| side street | 1932 | 121.1 | -71.121349, 42.352889 | 2026-11-24 |
| side street | 1951 | 132.5 | -71.121555, 42.353017 | 2026-11-24 |
| side street | 2003 | 121.3 | -71.122197, 42.352992 | 2026-11-24 |
| side street | 2006 | 132.9 | -71.122213, 42.353100 | 2026-11-24 |
| side street | 2013 | 225.7 | -71.122116, 42.353934 | 2026-11-24 |
| side street | 2074 | 171.2 | -71.122957, 42.353538 | 2026-11-24 |
| side street | 2084 | 226.0 | -71.122967, 42.354039 | 2026-11-21 |
| side street | 2144 | 225.7 | -71.123731, 42.354123 | 2026-11-21 |
| side street | 2174 | 229.4 | -71.124362, 42.354203 | 2026-11-21 |
| side street | 2180 | 136.8 | -71.124513, 42.353374 | 2026-11-24 |
| side street | 2186 | 222.3 | -71.124718, 42.354143 | 2026-11-24 |
| side street | 2190 | 150.6 | -71.124860, 42.353491 | 2026-11-24 |
| side street | 2197 | 62.7 | -71.125072, 42.352646 |  |
| side street | 2234 | -40.7 | -71.124750, 42.351648 | 2026-11-21 |

### 7.5 Hydrants (READ [D4]). Black body, yellow bonnet and caps dark green or black (LOOK 2020 [4]; yellow bonnets also in [C14])

- Avenue N, about every 90 m, v about +20: -71.112875, 42.350939; -71.113942, 42.351060; -71.114994, 42.351178; -71.115946, 42.351311; -71.117210, 42.351459; -71.118372, 42.351594; -71.119467, 42.351733; -71.120562, 42.351861; -71.121713, 42.352000; -71.122920, 42.352143; -71.124016, 42.352271.
- Avenue S: -71.113579, 42.350706; -71.114713, 42.350846; -71.115557, 42.350957; -71.116718, 42.351105; -71.117693, 42.351218; -71.118678, 42.351326; -71.119977, 42.351473; -71.120708, 42.351573; -71.122469, 42.351764; -71.123622, 42.351844.
- Babcock: -71.121220, 42.352430; -71.121071, 42.353125; -71.120907, 42.353890; -71.120809, 42.354410. Gardner: -71.121821, 42.352937; -71.122873, 42.353062; -71.123620, 42.353142; -71.125028, 42.353267. Ashford: -71.121914, 42.353990; -71.122909, 42.354104; -71.123920, 42.354222; -71.124648, 42.354316. Buick: -71.115535, 42.351902; -71.115709, 42.352579. Agganis Way: -71.118501, 42.352109; -71.118352, 42.352791; -71.118028, 42.353388.

### 7.6 Green paint (PLAN; seen in photos at Amory, Buick, Pleasant, Crowninshield, Babcock, Alcorn side and s 1373)

Bright green with 0.3-0.45 m white squares along both edges (size ESTIMATE).

| side | s from-to | v from..to | east end lng, lat | west end lng, lat | where |
|---|---|---|---|---|---|
| S | 1128-1150 | -19.4..-15.7 | -71.111966, 42.350494 | -71.112233, 42.350526 | south kerb before the bridge right turns |
| N | 1241-1261 | 18.9..21.0 | -71.113248, 42.350990 | -71.113489, 42.351019 | driveway |
| S | 1243-1253 | -18.9..-17.0 | -71.113349, 42.350657 | -71.113466, 42.350672 | driveway |
| S | 1275-1286 | -19.0..-17.0 | -71.113730, 42.350703 | -71.113856, 42.350718 | Amory St mouth |
| S | 1370-1380 | -18.3..-16.6 | -71.114865, 42.350845 | -71.114986, 42.350859 | driveway |
| S | 1443-1454 | -19.5..-17.5 | -71.115748, 42.350942 | -71.115876, 42.350958 | St Paul St mouth |
| S | 1443-1447 | -16.1..-13.8 | -71.115745, 42.350974 | -71.115789, 42.350979 | turn box at St Paul |
| N | 1444-1454 | 18.0..22.4 | -71.115688, 42.351287 | -71.115808, 42.351302 | Buick St mouth |
| S | 1491-1496 | -18.0..-16.1 | -71.116317, 42.351024 | -71.116384, 42.351032 | driveway |
| S | 1516-1524 | -18.0..-16.1 | -71.116618, 42.351060 | -71.116714, 42.351072 | driveway |
| S | 1563-1577 | -18.0..-16.1 | -71.117191, 42.351130 | -71.117351, 42.351149 | driveway |
| S | 1650-1662 | -19.9..-15.2 | -71.118229, 42.351249 | -71.118373, 42.351267 | Pleasant St mouth and turn box |
| N | 1672-1687 | 18.6..20.5 | -71.118420, 42.351610 | -71.118605, 42.351632 | Harry Agganis Way mouth |
| N | 1682-1685 | 14.3..16.6 | -71.118549, 42.351588 | -71.118593, 42.351594 | turn box at Agganis Way |
| S | 1697-1707 | -19.6..-17.6 | -71.118795, 42.351308 | -71.118915, 42.351322 | driveway |
| N | 1706-1712 | 16.6..18.5 | -71.118833, 42.351641 | -71.118910, 42.351651 | driveway |
| S | 1726-1737 | -18.3..-16.4 | -71.119141, 42.351360 | -71.119273, 42.351376 | driveway |
| S | 1771-1783 | -18.3..-16.4 | -71.119682, 42.351425 | -71.119830, 42.351443 | driveway |
| N | 1794-1814 | 17.0..20.4 | -71.119885, 42.351779 | -71.120129, 42.351808 | driveway, wide |
| S | 1800-1810 | -18.3..-16.4 | -71.120034, 42.351468 | -71.120160, 42.351483 | driveway |
| S | 1816-1824 | -18.3..-16.3 | -71.120230, 42.351492 | -71.120327, 42.351504 | Crowninshield Rd mouth |
| S | 1843-1853 | -19.1..-17.6 | -71.120548, 42.351521 | -71.120674, 42.351536 | driveway |
| S | 1898-1914 | -18.0..-13.7 | -71.121213, 42.351624 | -71.121400, 42.351647 | Babcock St mouth, south |
| N | 1900-1913 | 18.1..22.5 | -71.121165, 42.351948 | -71.121322, 42.351967 | Babcock St mouth, north |
| S | 1990-2004 | -17.6..-14.5 | -71.122319, 42.351755 | -71.122476, 42.351774 | Winslow Rd mouth |
| N | 2028-2078 | 14.3..18.5 | -71.122702, 42.352097 | -71.123301, 42.352169 | long weave from track to painted lane, across Alcorn St |
| S | 2074-2090 | -16.3..-13.9 | -71.123322, 42.351885 | -71.123508, 42.351907 | Naples Rd mouth |
| N | 2134-2140 | 15.1..16.8 | -71.123981, 42.352244 | -71.124057, 42.352252 | end of the bus stop |

### 7.7 Planted islands in the strip (PLAN; seen: s 1420 N, s 1695-1711 S)

| side | s from-to | v from..to | m2 in the plan | east end | west end |
|---|---|---|---|---|---|
| S | 1257-1272 | -16.1..-14.4 | 15.7 | -71.113512, 42.350701 | -71.113684, 42.350722 |
| S | 1297-1307 | -15.8..-14.5 | 10.5 | -71.113985, 42.350759 | -71.114103, 42.350773 |
| N | 1420-1433 | 17.5..19.1 | 8.7 | -71.115404, 42.351236 | -71.115559, 42.351254 |
| S | 1463-1485 | -16.4..-14.0 | 28.7 | -71.115985, 42.351000 | -71.116242, 42.351031 |
| N | 1650-1666 | 14.7..17.5 | 28.3 | -71.118168, 42.351548 | -71.118355, 42.351571 |
| N | 1696-1703 | 14.9..16.0 | 6.0 | -71.118724, 42.351609 | -71.118808, 42.351619 |
| S | 1835-1842 | -16.7..-15.8 | 4.1 | -71.120448, 42.351528 | -71.120530, 42.351538 |
| N | 1886-1891 | 17.2..19.8 | 9.7 | -71.120994, 42.351910 | -71.121061, 42.351918 |
| S | 2007-2020 | -13.9..-13.3 | 5.1 | -71.122515, 42.351801 | -71.122662, 42.351819 |

One more, seen in 2020 but not in the plan as planted: S s ~1695-1711, -71.118770, 42.351329 to -71.118962, 42.351352, with the two London planes of table 7.1.

### 7.8 Brick strips between granite kerbs (PLAN)

Gaps are driveways, bus islands, planted islands and aisles of the accessible bays.

| side | s from-to | v from..to | east end | west end |
|---|---|---|---|---|
| N | 1147-1180 | 18.1..18.7 | -71.112123, 42.350841 | -71.112519, 42.350888 |
| N | 1181-1242 | 18.0..18.7 | -71.112531, 42.350889 | -71.113258, 42.350977 |
| N | 1261-1284 | 16.5..19.3 | -71.113494, 42.351001 | -71.113771, 42.351034 |
| N | 1288-1408 | 16.5..19.3 | -71.113809, 42.351039 | -71.115256, 42.351214 |
| N | 1512-1536 | 15.7..16.5 | -71.116509, 42.351349 | -71.116803, 42.351384 |
| N | 1541-1577 | 15.7..16.5 | -71.116859, 42.351391 | -71.117294, 42.351444 |
| N | 1582-1615 | 15.7..16.5 | -71.117352, 42.351451 | -71.117742, 42.351497 |
| N | 1619-1644 | 13.7..16.5 | -71.117799, 42.351495 | -71.118099, 42.351531 |
| N | 1649-1670 | 13.9..18.4 | -71.118159, 42.351548 | -71.118401, 42.351577 |
| N | 1687-1690 | 14.9..18.5 | -71.118605, 42.351606 | -71.118650, 42.351612 |
| N | 1695-1704 | 14.1..16.8 | -71.118712, 42.351608 | -71.118821, 42.351621 |
| N | 1713-1730 | 15.8..16.5 | -71.118920, 42.351639 | -71.119130, 42.351665 |
| N | 1734-1759 | 15.8..16.5 | -71.119170, 42.351669 | -71.119477, 42.351706 |
| N | 1762-1774 | 15.8..16.5 | -71.119518, 42.351711 | -71.119650, 42.351727 |
| N | 1782-1791 | 15.8..16.5 | -71.119746, 42.351739 | -71.119865, 42.351753 |
| N | 1815-1825 | 17.6..18.9 | -71.120140, 42.351805 | -71.120262, 42.351820 |
| N | 1830-1852 | 18.1..18.9 | -71.120325, 42.351830 | -71.120587, 42.351861 |
| N | 1856-1880 | 18.1..18.9 | -71.120635, 42.351867 | -71.120920, 42.351901 |
| N | 1972-2002 | 16.0..16.6 | -71.122032, 42.352015 | -71.122396, 42.352059 |
| N | 2014-2028 | 16.0..16.7 | -71.122540, 42.352077 | -71.122701, 42.352096 |
| S | 1150-1182 | -15.4..-14.8 | -71.112229, 42.350548 | -71.112606, 42.350593 |
| S | 1191-1204 | -16.1..-14.8 | -71.112711, 42.350603 | -71.112868, 42.350622 |
| S | 1256-1274 | -16.8..-13.8 | -71.113502, 42.350700 | -71.113710, 42.350725 |
| S | 1286-1321 | -17.1..-13.8 | -71.113862, 42.350742 | -71.114273, 42.350792 |
| S | 1329-1337 | -16.4..-15.7 | -71.114374, 42.350798 | -71.114473, 42.350810 |
| S | 1338-1368 | -16.4..-15.7 | -71.114484, 42.350811 | -71.114845, 42.350855 |
| S | 1380-1405 | -16.4..-13.8 | -71.114991, 42.350881 | -71.115284, 42.350917 |
| S | 1411-1422 | -15.9..-15.3 | -71.115354, 42.350920 | -71.115497, 42.350938 |
| S | 1430-1433 | -17.3..-15.3 | -71.115591, 42.350943 | -71.115620, 42.350946 |
| S | 1438-1441 | -17.1..-14.7 | -71.115684, 42.350958 | -71.115724, 42.350963 |
| S | 1454-1457 | -17.3..-13.7 | -71.115876, 42.350985 | -71.115914, 42.350989 |
| S | 1462-1490 | -17.2..-13.5 | -71.115977, 42.350998 | -71.116303, 42.351037 |
| S | 1497-1516 | -15.9..-15.2 | -71.116387, 42.351046 | -71.116615, 42.351073 |
| S | 1525-1564 | -15.9..-15.2 | -71.116728, 42.351087 | -71.117198, 42.351144 |
| S | 1576-1591 | -15.9..-15.2 | -71.117340, 42.351161 | -71.117518, 42.351182 |
| S | 1644-1650 | -17.5..-14.7 | -71.118158, 42.351254 | -71.118223, 42.351262 |
| S | 1667-1687 | -17.5..-15.9 | -71.118434, 42.351282 | -71.118672, 42.351310 |
| S | 1692-1696 | -17.5..-15.9 | -71.118734, 42.351318 | -71.118787, 42.351324 |
| S | 1707-1715 | -17.5..-15.9 | -71.118913, 42.351339 | -71.119014, 42.351351 |
| S | 1738-1769 | -16.3..-15.9 | -71.119285, 42.351389 | -71.119663, 42.351435 |
| S | 1784-1798 | -16.4..-14.5 | -71.119840, 42.351462 | -71.120012, 42.351482 |
| S | 1812-1815 | -16.3..-14.9 | -71.120170, 42.351500 | -71.120210, 42.351505 |
| S | 1825-1842 | -17.5..-14.9 | -71.120329, 42.351514 | -71.120542, 42.351540 |
| S | 1922-1945 | -15.9..-15.8 | -71.121495, 42.351658 | -71.121774, 42.351691 |
| S | 1924-1945 | -13.4..-12.9 | -71.121517, 42.351685 | -71.121771, 42.351716 |
| S | 1948-1959 | -15.7..-12.9 | -71.121803, 42.351709 | -71.121935, 42.351725 |
| S | 1970-1979 | -15.4..-14.9 | -71.122077, 42.351734 | -71.122174, 42.351746 |
| S | 1979-1985 | -15.4..-14.9 | -71.122182, 42.351747 | -71.122256, 42.351756 |
| S | 2006-2038 | -14.8..-12.6 | -71.122503, 42.351799 | -71.122889, 42.351845 |
| S | 2011-2018 | -14.8..-14.4 | -71.122561, 42.351798 | -71.122645, 42.351808 |
| S | 2042-2071 | -14.8..-14.2 | -71.122929, 42.351843 | -71.123287, 42.351886 |

### 7.9 Other brick (PLAN): band pieces between tree pits, arena walk

| side | s from-to | v from..to | m2 | east end | west end |
|---|---|---|---|---|---|
| N | 1190-1208 | 21.0..21.3 | 4.7 | -71.112627, 42.350926 | -71.112854, 42.350954 |
| N | 1222-1225 | 21.1..23.0 | 2.5 | -71.113012, 42.350981 | -71.113051, 42.350986 |
| N | 1238-1247 | 21.0..23.0 | 10.2 | -71.113212, 42.351005 | -71.113313, 42.351017 |
| N | 1261-1268 | 21.0..22.5 | 6.6 | -71.113487, 42.351036 | -71.113563, 42.351045 |
| N | 1273-1275 | 21.0..22.4 | 2.9 | -71.113628, 42.351052 | -71.113655, 42.351056 |
| N | 1328-1337 | 21.3..22.4 | 4.4 | -71.114294, 42.351134 | -71.114395, 42.351146 |
| N | 1351-1355 | 20.4..22.5 | 4.7 | -71.114566, 42.351163 | -71.114609, 42.351168 |
| N | 1376-1385 | 20.8..22.5 | 10.5 | -71.114861, 42.351201 | -71.114973, 42.351214 |
| N | 1405-1409 | 20.9..22.5 | 4.0 | -71.115212, 42.351244 | -71.115258, 42.351249 |
| N | 1419-1434 | 16.6..20.1 | 8.2 | -71.115392, 42.351235 | -71.115573, 42.351257 |
| N | 1440-1443 | 17.2..20.1 | 2.5 | -71.115633, 42.351267 | -71.115674, 42.351272 |
| N | 1466-1675 | 22.9..39.4 | 933.9 | -71.115926, 42.351416 | -71.118435, 42.351718 |
| N | 1508-1514 | 18.7..21.7 | 14.6 | -71.116449, 42.351379 | -71.116524, 42.351388 |
| N | 1518-1526 | 18.7..21.9 | 7.9 | -71.116568, 42.351395 | -71.116665, 42.351406 |
| N | 1531-1538 | 18.7..21.5 | 15.1 | -71.116731, 42.351413 | -71.116813, 42.351422 |
| N | 1543-1548 | 18.7..21.8 | 6.5 | -71.116873, 42.351431 | -71.116933, 42.351438 |
| N | 1554-1557 | 18.7..21.4 | 4.2 | -71.117003, 42.351445 | -71.117043, 42.351450 |
| N | 1562-1569 | 18.7..21.4 | 13.7 | -71.117102, 42.351457 | -71.117182, 42.351467 |
| N | 1574-1579 | 18.7..21.5 | 11.4 | -71.117246, 42.351475 | -71.117309, 42.351482 |
| N | 1584-1593 | 18.7..21.5 | 20.0 | -71.117370, 42.351490 | -71.117475, 42.351502 |
| N | 1598-1602 | 18.7..21.8 | 4.3 | -71.117538, 42.351511 | -71.117584, 42.351516 |
| N | 1608-1611 | 18.7..21.4 | 4.4 | -71.117654, 42.351523 | -71.117695, 42.351528 |
| N | 1617-1631 | 18.6..21.4 | 33.9 | -71.117758, 42.351535 | -71.117929, 42.351556 |
| N | 1636-1645 | 18.6..21.8 | 13.2 | -71.117993, 42.351565 | -71.118104, 42.351578 |
| N | 1695-1701 | 18.9..20.8 | 7.8 | -71.118694, 42.351646 | -71.118767, 42.351654 |
| N | 1720-1726 | 18.7..20.4 | 7.1 | -71.119005, 42.351681 | -71.119076, 42.351689 |
| N | 1732-1734 | 18.7..20.4 | 2.6 | -71.119142, 42.351697 | -71.119168, 42.351700 |
| N | 1739-1741 | 18.7..20.4 | 2.4 | -71.119233, 42.351708 | -71.119256, 42.351711 |
| N | 1747-1752 | 18.7..20.4 | 7.3 | -71.119323, 42.351719 | -71.119390, 42.351727 |
| N | 1758-1760 | 18.7..20.4 | 3.4 | -71.119455, 42.351735 | -71.119482, 42.351738 |
| N | 1765-1768 | 18.7..20.4 | 2.3 | -71.119546, 42.351746 | -71.119574, 42.351749 |
| N | 1773-1778 | 18.7..20.4 | 5.4 | -71.119639, 42.351757 | -71.119691, 42.351763 |
| N | 1785-1787 | 18.7..20.4 | 2.8 | -71.119783, 42.351774 | -71.119809, 42.351778 |
| N | 1801-1803 | 19.5..21.3 | 2.2 | -71.119970, 42.351804 | -71.119992, 42.351807 |
| N | 1819-1822 | 20.9..22.8 | 4.3 | -71.120183, 42.351843 | -71.120223, 42.351848 |
| N | 1828-1832 | 21.0..22.8 | 6.2 | -71.120290, 42.351857 | -71.120344, 42.351863 |
| N | 1845-1847 | 21.0..22.3 | 3.0 | -71.120494, 42.351879 | -71.120524, 42.351883 |
| N | 1860-1862 | 21.0..22.8 | 2.2 | -71.120671, 42.351903 | -71.120699, 42.351906 |
| N | 1874-1876 | 21.0..22.8 | 2.7 | -71.120845, 42.351924 | -71.120869, 42.351926 |
| N | 1881-1892 | 21.0..23.3 | 3.7 | -71.120931, 42.351936 | -71.121066, 42.351953 |
| N | 1885-1893 | 16.3..20.4 | 5.9 | -71.120985, 42.351908 | -71.121076, 42.351919 |
| N | 1897-1900 | 17.0..20.4 | 6.1 | -71.121132, 42.351929 | -71.121170, 42.351933 |
| N | 1913-1916 | 17.7..20.4 | 6.0 | -71.121318, 42.351955 | -71.121361, 42.351960 |
| N | 1923-1930 | 21.4..22.0 | 2.1 | -71.121433, 42.351993 | -71.121517, 42.352003 |
| N | 1933-1949 | 20.6..21.7 | 4.3 | -71.121557, 42.352002 | -71.121751, 42.352026 |
| N | 1954-1960 | 18.9..21.4 | 7.9 | -71.121813, 42.352024 | -71.121879, 42.352032 |
| N | 1964-1966 | 18.9..21.3 | 5.5 | -71.121926, 42.352037 | -71.121959, 42.352041 |
| N | 1970-1973 | 18.9..21.3 | 6.9 | -71.121999, 42.352046 | -71.122042, 42.352051 |
| N | 1977-1980 | 18.9..21.3 | 5.9 | -71.122086, 42.352056 | -71.122122, 42.352061 |
| N | 1983-1987 | 19.0..21.3 | 6.1 | -71.122163, 42.352066 | -71.122206, 42.352071 |
| N | 1992-1995 | 18.5..21.3 | 5.3 | -71.122262, 42.352076 | -71.122308, 42.352081 |
| N | 1999-2002 | 18.5..21.3 | 3.6 | -71.122349, 42.352086 | -71.122381, 42.352090 |
| N | 2013-2016 | 19.0..21.4 | 4.3 | -71.122522, 42.352110 | -71.122552, 42.352114 |
| N | 2020-2027 | 19.0..21.4 | 11.6 | -71.122598, 42.352119 | -71.122684, 42.352130 |
| N | 2053-2060 | 18.6..20.5 | 8.9 | -71.123000, 42.352162 | -71.123090, 42.352173 |
| S | 1192-1224 | -19.4..-17.7 | 8.3 | -71.112733, 42.350577 | -71.113117, 42.350624 |
| S | 1227-1243 | -19.5..-19.1 | 4.1 | -71.113157, 42.350622 | -71.113348, 42.350645 |
| S | 1254-1273 | -19.5..-19.1 | 6.9 | -71.113484, 42.350661 | -71.113707, 42.350688 |
| S | 1424-1433 | -19.9..-18.9 | 2.3 | -71.115516, 42.350906 | -71.115626, 42.350919 |
| S | 1463-1474 | -19.9..-18.3 | 3.1 | -71.115990, 42.350966 | -71.116119, 42.350981 |
| S | 1601-1626 | -19.7..-18.3 | 8.6 | -71.117647, 42.351166 | -71.117951, 42.351202 |
| S | 1630-1641 | -19.7..-19.4 | 4.3 | -71.117990, 42.351202 | -71.118128, 42.351219 |
| S | 1662-1666 | -17.8..-16.2 | 2.6 | -71.118379, 42.351272 | -71.118418, 42.351277 |
| S | 1667-1677 | -20.1..-19.9 | 2.3 | -71.118445, 42.351253 | -71.118558, 42.351266 |
| S | 1784-1799 | -18.9..-18.6 | 3.6 | -71.119846, 42.351433 | -71.120019, 42.351454 |
| S | 1829-1842 | -19.7..-18.3 | 4.7 | -71.120382, 42.351495 | -71.120546, 42.351514 |
| S | 1853-1873 | -19.9..-19.2 | 7.1 | -71.120678, 42.351526 | -71.120918, 42.351555 |
| S | 1876-1884 | -19.6..-18.5 | 2.4 | -71.120955, 42.351564 | -71.121043, 42.351574 |
| S | 1981-1990 | -18.2..-17.8 | 2.8 | -71.122213, 42.351725 | -71.122311, 42.351736 |
| S | 2062-2070 | -17.0..-16.6 | 2.9 | -71.123179, 42.351852 | -71.123272, 42.351864 |

### 7.10 Bus islands (PLAN) and stops (MAP)

| Stop | Island s, v | East end | West end | Pole in the map | On it |
|---|---|---|---|---|---|
| Eastbound at Amory | 1205-1243, -14.8..-17.2 | -71.112885, 42.350619 | -71.113341, 42.350674 | -71.113577, 42.350714 | the map puts the pole 20 m further west: NOT RESOLVED |
| Eastbound at St Paul | none drawn | | | -71.115631, 42.350895 | bench, bin (MAP) |
| Westbound at Buick | 1463-1494, +16.3..20 | -71.115916, 42.351297 | -71.116289, 42.351342 | -71.116114, 42.351329 | shelter, bench (MAP) |
| Eastbound at Pleasant | 1599-1640, -15.0..-17.8 | -71.117617, 42.351186 | -71.118110, 42.351245 | -71.117905, 42.351216 | black shelter, black rail (LOOK 2020 [4]), bin |
| Westbound at Agganis Way | none drawn | | | -71.118316, 42.351610 | nothing (MAP) |
| Eastbound at Babcock | 1853-1889, -14.7..-17.5 | -71.120668, 42.351556 | -71.121100, 42.351608 | -71.120871, 42.351574 | shelter, bench, bin; shelter LOOK 2023 |
| Westbound at Babcock | 1922-1966, +16..19 | -71.121431, 42.351954 | -71.121959, 42.352018 | -71.121612, 42.351988 | shelter, bench, bin |
| Westbound at Packard's | kerb stop | | | -71.123866, 42.352263 | shelter, bench |

### 7.11 Accessible bays (PLAN; s 1414 N, 1962 S and 2011 N seen in photos)

N: s 1414 (-71.115333, 42.351202), 1778 (-71.119707, 42.351720), 2011 (-71.122505, 42.352057). S: s 1185 (-71.112640, 42.350611), 1426 (-71.115535, 42.350959), 1594 (-71.117552, 42.351202), 1962 (-71.121970, 42.351743). Each: blue square with a white wheelchair in the bay, hatched aisle 1.5-2 m wide between bay and track, 3-4 white bars about 0.3 x 1.4 m over the track, yellow pad 0.6 x 1.2 m, a double plate on a post. Sizes ESTIMATE from [C7].

### 7.12 Small things (MAP unless said)

- **Bike-share rows** (blue bikes, blank): -71.119010, 42.351701 (15 docks); -71.121248, 42.351484 (15); -71.123753, 42.352260 (26); -71.123891, 42.351956 (18).
- **Hoops,** black: N -71.113706, 42.351075 (4); -71.119385, 42.351731; -71.119640, 42.351752; -71.119835, 42.351771 (8); -71.120304, 42.351847; -71.122125, 42.352076; -71.122578, 42.352131; -71.122626, 42.352138; -71.123324, 42.352212; -71.123440, 42.352263 (6). S single hoops from -71.121923, 42.351681 to -71.123285, 42.351852.
- **Benches** N: -71.119342, 42.351729; -71.119686, 42.351753; -71.122061, 42.352075; -71.122244, 42.352098; -71.122279, 42.352102; -71.122363, 42.352104; -71.122404, 42.352109; -71.122698, 42.352138. S: -71.122072, 42.351708. Black iron ends, brown-grey slats, about 1.8 m (LOOK [C8] [C12]).
- **Bins:** -71.121117, 42.351592; -71.121952, 42.351686 (pair); -71.122123, 42.351695; -71.123620, 42.351907; -71.125363, 42.352089; -71.125341, 42.351922. Near s 1750 N a square black pair about 1.3 m tall (LOOK [C8]).
- **Dark blue mail boxes,** two together at the south-west corner of Babcock (LOOK 2026-10-02 [C10]): -71.121515, 42.351636.
- **White memorial bikes:** -71.115197, 42.351216; -71.116242, 42.351040; -71.122125, 42.352058. Ask the owner before building these.
- **Map boards:** -71.113222, 42.351053; -71.115311, 42.351303. **Bronze statue:** -71.118339, 42.351693. **Billboard frame:** -71.125447, 42.352020 (blank).

### 7.13 Signals and stop signs (READ [D5]; MAP)

Signals: Amory; Buick / St Paul -71.115753, 42.351219; Agganis Way / Pleasant -71.118526, 42.351547; Babcock -71.121319, 42.351682; Packard's Corner -71.124731, 42.352069. **None at Naples Rd, Alcorn St, Winslow Rd or Crowninshield Rd.**

### 7.14 Crossings in the map (MAP): 87 points within 30 m of the tracks

| s | v | lng, lat | kind | marks | pad |
|---|---|---|---|---|---|
| 1049 | -23.0 | -71.111018, 42.350333 | traffic_signals | ladder | yes |
| 1049 | -16.6 | -71.111009, 42.350390 | not said | not said | not said |
| 1065 | -8.0 | -71.111191, 42.350490 | traffic_signals | ladder | yes |
| 1066 | 12.8 | -71.111156, 42.350674 | traffic_signals | ladder | yes |
| 1066 | -18.1 | -71.111215, 42.350400 | traffic_signals | ladder | not said |
| 1066 | 17.6 | -71.111149, 42.350717 | traffic_signals | ladder | not said |
| 1252 | -17.6 | -71.113453, 42.350673 | marked | yes | not said |
| 1252 | -20.9 | -71.113461, 42.350643 | unmarked | no | no |
| 1253 | 20.4 | -71.113392, 42.351012 | not said | not said | not said |
| 1280 | -20.8 | -71.113795, 42.350685 | traffic_signals | ladder | yes |
| 1280 | -17.7 | -71.113789, 42.350713 | traffic_signals | dashes | not said |
| 1286 | 2.0 | -71.113819, 42.350895 | traffic_signals | not said | yes |
| 1286 | 12.3 | -71.113800, 42.350987 | traffic_signals | ladder | yes |
| 1286 | -1.8 | -71.113827, 42.350862 | traffic_signals | not said | yes |
| 1286 | 20.6 | -71.113785, 42.351061 | uncontrolled | zebra | not said |
| 1287 | -10.2 | -71.113860, 42.350790 | traffic_signals | ladder | not said |
| 1292 | -17.6 | -71.113929, 42.350730 | traffic_signals | not said | not said |
| 1374 | -21.0 | -71.114927, 42.350820 | unmarked | no | no |
| 1374 | -17.0 | -71.114919, 42.350855 | not said | no | not said |
| 1435 | -18.4 | -71.115657, 42.350932 | traffic_signals | zebra | not said |
| 1436 | -9.7 | -71.115651, 42.351010 | traffic_signals | ladder | yes |
| 1437 | 12.2 | -71.115615, 42.351206 | traffic_signals | ladder | not said |
| 1437 | 21.7 | -71.115599, 42.351290 | traffic_signals | zebra | not said |
| 1449 | -21.1 | -71.115826, 42.350927 | traffic_signals | ladder | yes |
| 1449 | -18.5 | -71.115821, 42.350951 | traffic_signals | dashes | not said |
| 1450 | 21.8 | -71.115748, 42.351309 | traffic_signals | dashes | not said |
| 1450 | 24.8 | -71.115742, 42.351336 | traffic_signals | ladder | yes |
| 1460 | -18.5 | -71.115952, 42.350967 | traffic_signals | zebra | not said |
| 1460 | 11.9 | -71.115893, 42.351236 | traffic_signals | ladder | not said |
| 1460 | -9.9 | -71.115936, 42.351043 | traffic_signals | ladder | yes |
| 1460 | 21.6 | -71.115875, 42.351323 | traffic_signals | zebra | not said |
| 1475 | 21.0 | -71.116052, 42.351338 | uncontrolled | zebra | yes |
| 1569 | -20.5 | -71.117263, 42.351107 | unmarked | no | no |
| 1569 | -17.2 | -71.117257, 42.351136 | uncontrolled | dashes | not said |
| 1642 | -19.0 | -71.118143, 42.351226 | traffic_signals | zebra | not said |
| 1645 | -9.8 | -71.118151, 42.351311 | traffic_signals | ladder | yes |
| 1647 | 9.6 | -71.118143, 42.351486 | traffic_signals | ladder | yes |
| 1647 | 17.7 | -71.118128, 42.351558 | traffic_signals | zebra | not said |
| 1656 | -21.4 | -71.118307, 42.351223 | traffic_signals | ladder | yes |
| 1656 | -18.8 | -71.118304, 42.351247 | traffic_signals | dashes | not said |
| 1680 | 19.9 | -71.118521, 42.351626 | traffic_signals | dashes | not said |
| 1680 | 22.6 | -71.118517, 42.351650 | traffic_signals | ladder | yes |
| 1690 | -18.8 | -71.118710, 42.351295 | traffic_signals | zebra | not said |
| 1690 | -12.8 | -71.118699, 42.351349 | traffic_signals | ladder | not said |
| 1693 | 18.2 | -71.118685, 42.351629 | traffic_signals | zebra | not said |
| 1703 | -21.1 | -71.118874, 42.351295 | unmarked | no | no |
| 1703 | -18.8 | -71.118870, 42.351314 | uncontrolled | dashes | not said |
| 1731 | -20.2 | -71.119213, 42.351343 | unmarked | no | no |
| 1731 | -17.5 | -71.119209, 42.351367 | not said | not said | not said |
| 1779 | -17.3 | -71.119786, 42.351438 | uncontrolled | dashes | not said |
| 1779 | -20.2 | -71.119792, 42.351413 | unmarked | no | no |
| 1798 | 18.0 | -71.119937, 42.351779 | uncontrolled | dashes | not said |
| 1798 | 22.4 | -71.119929, 42.351818 | unmarked | no | not said |
| 1821 | -20.2 | -71.120295, 42.351473 | uncontrolled | ladder | yes |
| 1821 | -17.2 | -71.120289, 42.351500 | uncontrolled | dashes | not said |
| 1850 | -20.2 | -71.120634, 42.351515 | unmarked | no | yes |
| 1850 | -18.7 | -71.120632, 42.351528 | not said | yes | not said |
| 1874 | -18.6 | -71.120927, 42.351564 | not said | not said | not said |
| 1895 | 21.5 | -71.121096, 42.351950 | traffic_signals | zebra | not said |
| 1895 | 12.0 | -71.121116, 42.351866 | traffic_signals | ladder | yes |
| 1895 | -9.7 | -71.121163, 42.351674 | traffic_signals | yes | yes |
| 1895 | -15.8 | -71.121176, 42.351620 | traffic_signals | ladder | not said |
| 1907 | 24.5 | -71.121235, 42.351994 | traffic_signals | ladder | yes |
| 1907 | 21.6 | -71.121240, 42.351968 | traffic_signals | dashes | not said |
| 1907 | -15.4 | -71.121315, 42.351640 | traffic_signals | dashes | not said |
| 1907 | -20.0 | -71.121325, 42.351599 | traffic_signals | ladder | yes |
| 1917 | -9.8 | -71.121427, 42.351705 | traffic_signals | ladder | yes |
| 1918 | 11.5 | -71.121393, 42.351895 | traffic_signals | ladder | not said |
| 1919 | -14.6 | -71.121454, 42.351664 | traffic_signals | ladder | yes |
| 1920 | 21.0 | -71.121397, 42.351982 | traffic_signals | zebra | not said |
| 1997 | -20.2 | -71.122401, 42.351727 | uncontrolled | ladder | yes |
| 1997 | -16.5 | -71.122394, 42.351760 | cycleway | dashes | not said |
| 2036 | 16.0 | -71.122798, 42.352105 | not said | no | no |
| 2036 | 22.6 | -71.122787, 42.352164 | unmarked | no | yes |
| 2068 | 21.8 | -71.123180, 42.352204 | uncontrolled | ladder | yes |
| 2084 | -19.1 | -71.123443, 42.351863 | uncontrolled | ladder | yes |
| 2174 | -26.5 | -71.124511, 42.351904 | traffic_signals | ladder | not said |
| 2175 | -26.0 | -71.124523, 42.351909 | traffic_signals | ladder | no |
| 2208 | 25.9 | -71.125115, 42.352233 | traffic_signals | ladder | no |
| 2209 | -17.8 | -71.124733, 42.351959 | traffic_signals | ladder | not said |
| 2209 | -16.9 | -71.124745, 42.351962 | traffic_signals | ladder | no |
| 2212 | -1.8 | -71.124903, 42.352035 | not said | not said | not said |
| 2213 | -9.1 | -71.124845, 42.351985 | traffic_signals | ladder | no |
| 2214 | 1.8 | -71.124951, 42.352045 | not said | not said | not said |
| 2218 | 17.9 | -71.125122, 42.352122 | traffic_signals | ladder | no |
| 2222 | 8.5 | -71.125078, 42.352034 | traffic_signals | ladder | no |
| 2229 | 17.7 | -71.125215, 42.352047 | uncontrolled | ladder | no |

### 7.15 Kerb nodes with a height in the map: 89 (of them with a pad 89)

| s | v | lng, lat | kerb | pad |
|---|---|---|---|---|
| 1059 | 26.8 | -71.111044, 42.350789 | lowered | yes |
| 1065 | -4.3 | -71.111183, 42.350522 | flush | yes |
| 1065 | -3.3 | -71.111181, 42.350531 | flush | yes |
| 1065 | 4.2 | -71.111170, 42.350598 | flush | yes |
| 1066 | 5.1 | -71.111168, 42.350606 | flush | yes |
| 1066 | 18.8 | -71.111147, 42.350729 | flush | yes |
| 1275 | -20.8 | -71.113736, 42.350678 | flush | yes |
| 1286 | 8.2 | -71.113805, 42.350950 | flush | yes |
| 1286 | -6.2 | -71.113834, 42.350823 | flush | yes |
| 1286 | 3.7 | -71.113815, 42.350911 | flush | yes |
| 1286 | -3.7 | -71.113832, 42.350845 | flush | yes |
| 1286 | 19.4 | -71.113787, 42.351051 | flush | yes |
| 1286 | 21.5 | -71.113783, 42.351069 | lowered | yes |
| 1286 | 16.8 | -71.113793, 42.351027 | flush | yes |
| 1287 | -20.9 | -71.113878, 42.350694 | flush | yes |
| 1289 | -14.2 | -71.113886, 42.350756 | flush | yes |
| 1292 | -16.5 | -71.113927, 42.350740 | flush | yes |
| 1292 | -19.2 | -71.113933, 42.350716 | lowered | yes |
| 1435 | -19.5 | -71.115659, 42.350922 | flush | yes |
| 1436 | -17.3 | -71.115656, 42.350941 | flush | yes |
| 1436 | -14.8 | -71.115652, 42.350964 | lowered | yes |
| 1437 | -3.1 | -71.115643, 42.351069 | flush | yes |
| 1437 | 6.1 | -71.115626, 42.351152 | lowered | yes |
| 1437 | -5.7 | -71.115650, 42.351047 | lowered | yes |
| 1437 | 3.7 | -71.115632, 42.351130 | flush | yes |
| 1437 | 17.1 | -71.115607, 42.351249 | flush | yes |
| 1437 | 20.5 | -71.115601, 42.351279 | flush | yes |
| 1437 | 22.4 | -71.115598, 42.351297 | lowered | yes |
| 1444 | -21.1 | -71.115762, 42.350920 | lowered | yes |
| 1445 | 24.8 | -71.115685, 42.351329 | lowered | yes |
| 1453 | -21.2 | -71.115878, 42.350933 | lowered | yes |
| 1454 | 24.8 | -71.115798, 42.351343 | lowered | yes |
| 1460 | -13.5 | -71.115941, 42.351011 | flush | yes |
| 1460 | -17.3 | -71.115949, 42.350977 | flush | yes |
| 1460 | 6.3 | -71.115904, 42.351186 | flush | yes |
| 1460 | -19.3 | -71.115954, 42.350959 | flush | yes |
| 1460 | 18.0 | -71.115881, 42.351290 | flush | yes |
| 1460 | 3.6 | -71.115910, 42.351162 | flush | yes |
| 1460 | 22.6 | -71.115873, 42.351332 | flush | yes |
| 1460 | -3.4 | -71.115924, 42.351101 | flush | yes |
| 1460 | 20.9 | -71.115877, 42.351317 | flush | yes |
| 1460 | -5.9 | -71.115930, 42.351078 | flush | yes |
| 1475 | 20.4 | -71.116052, 42.351333 | flush | yes |
| 1475 | 22.0 | -71.116050, 42.351348 | flush | yes |
| 1642 | -19.8 | -71.118143, 42.351219 | flush | yes |
| 1642 | -18.0 | -71.118142, 42.351235 | flush | yes |
| 1643 | -14.6 | -71.118139, 42.351266 | lowered | yes |
| 1646 | -5.9 | -71.118162, 42.351347 | flush | yes |
| 1647 | -3.5 | -71.118167, 42.351370 | flush | yes |
| 1647 | 3.7 | -71.118153, 42.351433 | flush | yes |
| 1647 | 6.3 | -71.118149, 42.351457 | flush | yes |
| 1647 | 13.9 | -71.118135, 42.351525 | flush | yes |
| 1647 | 16.7 | -71.118130, 42.351549 | flush | yes |
| 1647 | 18.7 | -71.118126, 42.351568 | lowered | yes |
| 1651 | -21.7 | -71.118254, 42.351214 | lowered | yes |
| 1659 | -21.2 | -71.118353, 42.351230 | lowered | yes |
| 1673 | 22.5 | -71.118426, 42.351638 | lowered | yes |
| 1687 | 22.7 | -71.118597, 42.351660 | flush | yes |
| 1690 | -19.7 | -71.118712, 42.351288 | lowered | yes |
| 1690 | -17.6 | -71.118708, 42.351306 | flush | yes |
| 1690 | -3.6 | -71.118681, 42.351431 | flush | yes |
| 1690 | 3.7 | -71.118667, 42.351495 | flush | yes |
| 1690 | -15.8 | -71.118705, 42.351322 | flush | yes |
| 1690 | 6.3 | -71.118662, 42.351518 | lowered | yes |
| 1690 | -5.7 | -71.118686, 42.351412 | lowered | yes |
| 1693 | 14.9 | -71.118686, 42.351599 | flush | yes |
| 1693 | 16.9 | -71.118686, 42.351618 | flush | yes |
| 1694 | 19.2 | -71.118684, 42.351638 | lowered | yes |
| 1817 | -20.3 | -71.120242, 42.351467 | lowered | yes |
| 1825 | -20.2 | -71.120345, 42.351480 | lowered | yes |
| 1895 | 20.5 | -71.121098, 42.351942 | flush | yes |
| 1895 | 22.7 | -71.121094, 42.351960 | lowered | yes |
| 1895 | 17.6 | -71.121104, 42.351915 | flush | yes |
| 1895 | 5.8 | -71.121131, 42.351811 | lowered | yes |
| 1895 | 3.6 | -71.121136, 42.351792 | flush | yes |
| 1895 | -5.7 | -71.121155, 42.351709 | lowered | yes |
| 1895 | -3.5 | -71.121150, 42.351729 | flush | yes |
| 1895 | -16.8 | -71.121178, 42.351611 | lowered | yes |
| 1901 | 24.6 | -71.121162, 42.351986 | lowered | yes |
| 1902 | -20.1 | -71.121267, 42.351591 | lowered | yes |
| 1913 | 24.5 | -71.121308, 42.352003 | lowered | yes |
| 1914 | -19.8 | -71.121403, 42.351610 | lowered | yes |
| 1919 | -15.5 | -71.121459, 42.351656 | lowered | yes |
| 1920 | 19.8 | -71.121398, 42.351971 | flush | yes |
| 1920 | 22.1 | -71.121397, 42.351991 | flush | yes |
| 1993 | -20.2 | -71.122358, 42.351722 | lowered | yes |
| 2000 | -20.3 | -71.122443, 42.351732 | lowered | yes |
| 2064 | 21.8 | -71.123124, 42.352197 | lowered | yes |
| 2073 | 21.9 | -71.123231, 42.352210 | lowered | yes |

## 8. What the model draws, and what is wrong or missing

Read in the code and data, not on a picture. Roads and strips by index are in `public/data/roadnet.json`.

| # | Fault | File, line or place |
|---|---|---|
| 1 | One street tree on the avenue against 138 | `public/data/ground.json`, only -71.122561, 42.351754 |
| 2 | Strip is pale concrete. Real: red herringbone brick | `src/markings.js:168`, colour `buffer` |
| 3 | The third granite kerb (road side of the strip) is missing; two are drawn, none has height | `src/markings.js:169-170` |
| 4 | No green paint anywhere, by a wrong survey note | `src/markings.js:23` |
| 5 | Strip and track are one constant offset, 1.7 m; real strip bends, stops at driveways, and moves out beside turn lanes and stations. Track in the model at v +16.0 for s 1693-1790 (real 17.5-18.5), +15.2 for s 1978-2032 (17.7), -20.6 for s 1682-1740 (-17.5..-18.8), -14.4..-15.6 for s 1144-1240 (-16..-17) | `tools/patch_ground.mjs:52` |
| 6 | Track ends for both sides at s 2068. Real: north at 2036, south at 2084 | `tools/patch_ground.mjs:52-53` |
| 7 | South track is 1.93-2.1 m, not 1.52 | `src/markings.js:93` |
| 8 | No bus islands, no planted islands, no hoop islands | nowhere |
| 9 | Westbound left pocket at Babcock missing: one road 8.9 m wide for s 1677-1907, real three lanes from s 1835 | road 642 |
| 10 | A signal at Naples Rd that does not exist (s 2084, v -9.1); Alcorn and Naples crossings treated as signalled | roadnet signals 16 and 12 |
| 11 | Crossings with a signal drawn as without: Amory westbound (s 1286, v +12), Pleasant St mouth (s 1655, v -20), Agganis Way west crossing eastbound (s 1690, v -10.8) | roadnet crossings, `s: -1` |
| 12 | Pads follow the signal: drawn at Packard's Corner where the map says none, missing at Crowninshield, Winslow and at the seven bays. Pads are brick red; on this stretch every pad seen is yellow | `src/markings.js:245-246`, colour `:65` |
| 13 | Raised crossings at Pleasant St and Agganis Way, bars over the track, triangles, turn boxes, hatched aisles, yellow lines by the reservation: all missing | nowhere |
| 14 | Cars parked where there is no parking: eastbound s 1893-1825, 1817-1782, 1776-1750 and 1118-1094; parking runs over the bus islands at s 1463-1494 N and 1922-1966 N | parking of lanes 823, 825, 827, 1014, 1048, 1333 |
| 15 | Walk 2.4 m. Real 7.6 N, 4.3-4.6 S; full brick at the arena, on Buick St | `tools/patch_ground.mjs:60` |
| 16 | Lamps by chance and only on both sides of wide roads; real pairs every 27-32 m | `src/citylights-place.js:1`, `:204-209` |
| 17 | Hydrants at random corners; real ones every 90 m at mid block on both sides | `src/street-furniture-place.js:446` |
| 18 | Pay machines every 85 m; the real places are in 7.4 | `src/street-furniture-place.js:69`, `:465-471` |
| 19 | Nothing is placed within 13 m of a stop, so no stop has a shelter, bench or bin | `src/street-furniture-place.js:76`, `:240` |
| 20 | "Brookline south side": the south kerb of the avenue has Boston's lamps, signs, trees and hydrants; the town begins behind the walk | `src/street-furniture-place.js:32` |
| 21 | Side streets all alike: no timber poles and wires (Ashford, Gardner west, Malvern), no speckled concrete posts (Alcorn), no brick band (Gardner, Babcock, Ashford east), no fences with bark strip | nowhere |
| 22 | Brighton Ave: no red bus lane, no median trees, no islands at Packard's Corner; no concrete barrier along the tracks s 2078-2148 | nowhere |

## 9. Suggested order

1. Strip as a chain of pieces from table 7.8: two granite kerbs with height, brick between, half-round noses. Third kerb at the walk. This changes the whole look at eye height.
2. Walk widths, brick band, arena brick.
3. Trees 7.1 at true trunk sizes. The honeylocusts and the four elms carry the blocks 2.3 and 2.5.
4. Green, white squares, bays, triangles, yellow lines.
5. Bus islands with shelters; planted islands with grasses.
6. Lamps and sign posts at the listed places, then benches, hoops, bins in the order lamp - tree - bench - hoops.
7. Lanes, signals and parking faults 9-11 and 14: these also steer the traffic.
8. Side streets: one kit per street as in section 4.

## 10. NOT RESOLVED

- Which planned pieces were built just as drawn. Seen in photos: strips on both sides, bay s 1414 / 1962 / 2011, islands s 1420 N and 1695-1711 S, bus islands at Pleasant and Babcock south. The rest rests on the plan.
- Lamp places after the rebuild in the gaps of table 7.3, above all N s 1230-1460 and 1790-2080, S s 1430-1580 and 1890-2040.
- The eastbound stop at Amory: island at s 1205-1243 in the plan, pole at s ~1262 in the map.
- Lamps N of the road at s 2102-2170: speckled concrete in 2023; changed since? The same for S s 2103.
- Pads at Packard's Corner today. The map says none; a rebuild west of here is being planned.
- Whether the planned bus kerbs on Brighton Ave were built.
- Kerb height and ramps on the side streets today; the city's survey is of 2008-2014.
- Exact height of the track below the brick (0.05-0.10 m is an estimate).
- Reservation fence and wire-post change-over points: see the trolley study.
- The day of photo [4] (page of April 2021; the leaves and dress say early autumn 2020).
- Tree pits on the north side: iron grate or open mulch per tree. Grates are seen on the south at s 1352.
- How many old single meters are still standing beside the new machines.

## 11. Sources

**Documents**
1. City roll plan, Nov 2016 (PLAN): https://www.boston.gov/sites/default/files/document-file-12-2016/commonwealth_ave_roll_plan_24_x_72.pdf
2. City deck with cross-sections, Nov 2015: https://www.boston.gov/sites/default/files/file/document_files/2016/12/issued_move_together.pdf
3. Quantities and dates: https://www.bu.edu/articles/2019/comm-ave-makeover-nears-completion ; granite kerbs: https://www.bu.edu/today/2017/protected-bike-lanes-commonwealth-ave
4. Designer's page and photo at s ~1705 S (page Apr 2021, photo about autumn 2020): https://www.beta-inc.com/project/commonwealth-avenue-improvements-cap-2a/ ; https://www.beta-inc.com/wp-content/uploads/2021/04/I5A0641_web.jpg
5. Photos of the bridge junction 2026-04-16 and of Crowninshield Rd 2026-02-06: https://mass.streetsblog.org (article of June 2026)
6. Photo N side s ~1290-1345, 2019-05-08: https://mass.streetsblog.org/2019/05/09/eyes-on-the-street-commonwealth-avenue-cycletrack-takes-shape
7. Packard's Corner drawing, May 2020: https://www.boston.gov/sites/default/files/file/2020/09/Brighton%20Ave%20Curb%20Extensions%2025%25%20%E2%80%93%C2%A0Pavement%20Marking%20%26%20Signage.pdf ; page: https://www.boston.gov/departments/transportation/brighton-avenue-curb-extensions
8. Bus lane: https://www.mapc.org/wp-content/uploads/2021/06/Case-Study-Brighton-Ave.pdf
9. Commons photos of the reservation, Dec 2021 to Jun 2025, for example https://commons.wikimedia.org/wiki/File:Inbound_train_at_Babcock_Street_station,_September_2024.jpg

**Public data (READ)**: [D1] trees https://data.boston.gov/dataset/bprd-trees ; [D2] lamps https://data.boston.gov/dataset/streetlight-locations (2016-12-11) ; [D3] walks https://data.boston.gov/dataset/sidewalk-inventory (2010-11) ; [D4] hydrants https://data.boston.gov/dataset/fire-hydrants ; [D5] signals https://data.boston.gov/dataset/traffic-signals ; [S] signs with photos https://data.boston.gov/dataset/signs-cartegraph

**City sign photos looked at** (prefix https://cartegraphattachments.blob.core.windows.net/signattachments/). The date is printed in the picture or in the file name; where neither is there, the date of the city's record is given with "record".

- [C1] s 1130, v -20, 2026-07-17: PIC_20260717_084305.jpg
- [C2] s 1166, v +23, record 2025-08, snow: b1964eaf-859a-4c02-9cf0-354c5fba3fbb.jpg
- [C3] s 1203, v +19, record 2025-08, snow: 1007_COM.jpeg
- [C4] s 1360, v +19, record 2026-06-11: 3bb02289-a7ed-45dc-8630-7a3213f07c11.jpg
- [C5] s 1352, v -19, record 2025-12-03: f3d642ce-5392-4dee-96a3-9242e99b9e56.jpg
- [C6] s 1427, v -5, record 2026-06-10: 4091ad8f-b728-4193-849d-cd3aa2e86695.jpg
- [C7] s 1407, v +19, record 2026-10-24: IMG_0235.jpg
- [C8] s 1756, v +16, record 2025-09-13: 6e0487f1-a600-409d-a78a-b69bb09c77d3.jpg
- [C8b] s 1735, v +16, record 2025-09-06: ec2d54f5-eae5-44b9-bfe9-6686ff607804.jpg
- [C9] s 1816, v +18, 2025-04-23: 20250423_084229.jpg
- [C10] s 1934, v -13, 2026-10-02: IMG_0109_20261002_115711_627.jpg
- [C11] s 1239, v -15, 2026-12-17: IMG_1426_20261217_103553_979.jpg
- [C12] s 1973, v -15, record 2025-12-03: d1acf3d3-d202-489f-8ddb-34e23a26208c.jpg
- [C12b] s 2048, v -14, record 2025-12-03: 79674f02-3459-46d3-98a9-d276be7f6612.jpg
- [C13] s 2044, v -15, 2025-01-09: 20250109_093020.jpg
- [C15] s 2001, v +16, record 2025-08, snow: IMG_7314.jpeg
- [C16] s 2098, v +19, 2026-11-20: image_1795191637585.jpg
- [C17] s 2125, v -16, 2026-11-20: image_1795191060960.jpg
- [C17b] s 2139, v -17, 2026-11-20: image_1795190956791.jpg
- [C18] s 2093, v -16, record 2026-06-24: 016940ec-7f95-4e26-95f0-1433f6949a27.jpg
- [C19] s 2219, v -13, record 2026-06-05: 3d59d440-522d-4ecb-9ead-6f149779f8be.jpg
- [C20] s 2264, v -28, record 2026-10-24: IMG_0236.jpg
- [C21] s 2256, v -14, 2026-07-21: PIC_20260721_081240.jpg
- [C22] s 2244, v +13, 2025-10-07: JPEG_20251007_083457_7065611473650790545.jpg
- [C23] s 1688, v +39, 2026-11-20: image_1795188888638.jpg
- [C23b] s 1688, v +48, 2026-11-20: image_1795188997747.jpg
- [C24] s 1902, v +177, 2026-11-20: image_1795192636115.jpg
- [C25] s 1916, v +99, 2024-02-15: 20240215_094623.jpg
- [C26] s 1951, v +133, 2026-11-23: image_1795443578147.jpg
- [C26b] s 2009, v +133, 2026-11-23: image_1795446043410.jpg
- [C27] s 2180, v +137, 2026-11-23: image_1795449138296.jpg
- [C28] s 2013, v +226, 2026-11-23: image_1795441415520.jpg
- [C29] s 1926, v +226, 2026-11-23: image_1795441951848.jpg
- [C30] s 2084, v +226, 2026-11-20: image_1795196683192.jpg
- [C31] s 2064, v +91, 2026-07-17: PIC_20260717_095120_20260717_232143_869.jpg
- [C32] s 2074, v +180, 2026-11-23: image_1795447146436.jpg
- [C32b] s 2074, v +171, 2026-11-23: image_1795446462392.jpg
- [C33] s 2190, v +147, record 2026-10-16: IMG_0202_20261015_110341_407.jpg
- [C34] s 2190, v +151, 2026-11-23: image_1795439527396.jpg
- [C14] s 1514, v +19, 2023-09-27: 230927_57_5792b19c-0ef6-42c5-808a-267374516c5c.jpg
- [C14] s 1567, v +19, 2023-09-27: 230927_ec_ece44402-f37f-44f9-9edf-c61d43929780.jpg
- [C14] s 1621, v +19, 2023-09-27: 230927_10_10dea93e-39e7-4f28-93ad-430a2cd65281.jpg
- [C14] s 2102, v +19, 2023-09-27: 230927_8c_8c2ab324-71d9-4ace-9490-a4b75a95f513.jpg
- [C14] s 1863, v -20, 2023-09-27: 230927_60_60cac2a0-03fc-4041-9e01-0659ad4bfdfa.jpg
- [C14] s 2063, v -17, 2023-09-27: 230927_6d_6d3b683b-d7aa-4252-b700-066c92c0c881.jpg
- [C14] s 2088, v -57, 2023-09-27: 230927_c7_c7af7b82-d5ba-4a39-9803-78e5a415a7fb.jpg
- [C14] s 2001, v -29, 2023-09-27: 230927_09_098513f0-9c56-4cad-ae85-365a32358ffe.jpg
- [C14] s 1443, v +34, 2023-09-27: 230927_b6_b68bbe53-7b8a-4173-89cd-50e1aa353ef4.jpg


# Kenmore Square, the Mall block to Charlesgate, Beacon, Brookline Ave, Lansdowne, Deerfield

Study for the street builders. One stretch: world x 735..1330, z -70..330. Written 2026-12-22. The worktree was read, not changed.

**Marks.** READ = a document or a public data file says so. LOOK = seen in a photo (list at the end; [Lnn] with the photo's date). MAP = OpenStreetMap, read 2026-12-22.
CITY = City of Boston open data (a READ source; public domain dedication, PDDL). ESTIMATE = my judgement from a photo or a neighbour. NOT RESOLVED = not settled, do not guess.
**Places.** `(x, z = lng, lat)`; x east, z south, world metres of `src/frame.js`. All placed objects (283 lamps, 194 trees and pits, 35 hydrants, 51 pay kiosks, 80 kerb lines, 84 sidewalk polygons, 543 map nodes) are in `studies/kenmore_placed.json` beside this file, in both frames.
**Colours** are ESTIMATES read by eye off photos in unknown light. Where a hex is given, it is for the game's flat colours, not a measurement.
All shop, bank, hotel, transit and pay-by-phone lettering seen on site is **blank** on anything we build.

## 0. Read this first

1. **True kerb lines exist.** `code_drawing.md` line 22 says no kerb line exists in the data. The City publishes one for the whole city: https://gisportal.boston.gov/arcgis/rest/services/Infrastructure/OpenData/MapServer/6 ("Curbs", polylines). Its neighbour `/0` is the Sidewalk Inventory: polygons with surveyed width, material, kerb type and kerb height per block side. `/3` is the ramp inventory. All were read for this stretch (CITY). Catalogue: https://data.boston.gov/dataset/sidewalk-inventory
   Limits: the sidewalk survey is of July and August 2011, the ramps of 2008 and 2009, the kerb file carries no date. It holds **no kerbs for the islands of the square**, and the north kerb of the square is older than the cycle track (section 2.1).
2. **Kerb stone everywhere is vertical granite**, 0.10 to 0.22 m high, mostly 0.13 to 0.18 (CITY). No other type is recorded on this stretch.
3. **The model's carriageways are far too narrow wherever cars park** (table in section 1): Beacon 8.6 m against 14.6, Bay State 5.3 against 11.0, Lansdowne 5.3 against 8.5, Deerfield 8.6 against 12.1. The widths in ground.json count lanes only.
4. **The Mall block has not been rebuilt yet.** `planting.md` says rebuilding ran from December 2025 to autumn 2026. The City's page, updated 2 December 2026, says construction is to start in March 2027 and last about 12 months (READ https://www.boston.gov/departments/parks-and-recreation/project/commonwealth-avenue-kenmore-block-improvements ). Build the old layout, section 3.2.
5. **The junction pavers are pale grey-tan, not red-brown**, and there are two paved junctions, not one.

## 1. Widths, kerb to kerb

Real = perpendicular cut through the City kerb lines (CITY). Model = `w` in ground.json at the same place. Walk widths = `swk_width` of the inventory. The model gives every walk 2.4 m (`src/ground.js:90`).

| Street and block | Real carriageway | Model | Walks (survey 2011) | Surface in survey | Kerb height |
|---|---|---|---|---|---|
| Comm Ave westbound, Kenmore St to Charlesgate West | **10.4 to 10.7** | 10.4 | N 5.5 (walk itself 4.7) | not given; concrete LOOK | 7 in = 0.18 |
| The Mall block | **24.4** (80 ft, READ plan of the 1970s; kerb file 24.3 to 24.6) | 26.0 | see 3.2 | | |
| Comm Ave eastbound, same block | **15.3 to 15.5** | 13.7 | S 4.6 | not given; concrete LOOK | 4.5 in = 0.11 |
| Comm Ave westbound, Charlesgate bridge | **12.2** | 13.7 | N 3.0 brick | BR | 6.5 in = 0.17 |
| Comm Ave eastbound, Charlesgate bridge | **15.7 to 15.9** | 17.0 | S 6.1 concrete; median edges 2.7 brick each | CC, BR | 5.5 in |
| Beacon, Raleigh to Charlesgate West | **14.6 to 14.7** | 8.6 | 2.7 each side in the list, 3.4 N and 2.8 S cut | CC (N with a brick strip, LOOK) | 6 in = 0.15 |
| Beacon, Charlesgate bridge | **14.1 to 14.2** | 11.9 | 3.0 each | N concrete, S brick | 6 to 8.5 in |
| Beacon, east of Charlesgate East | **14.7** | 8.6 | N 3.4, S 2.9 | CC | 4 in = 0.10 |
| Deerfield, Comm Ave to Bay State | **12.1 to 12.6** | 8.6 | W 2.4, E 2.9 | W CC, E concrete with brick | 6 in |
| Deerfield, Bay State to Back St | **about 11.2** | 8.6 | W 2.3, E 2.4 | CC | 5.5 to 6 in |
| Raleigh, Beacon to Bay State | **8.0** | 5.3 | 2.0 each | W BR, E CC | 5 in |
| Raleigh, Bay State to Back St | **7.9** | 5.3 | 2.0 each | CC | 6 in |
| Kenmore St | **7.7** | 8.6 | 2.0 each | CC | W 5.5, E 4 in |
| Bay State, x 850 to 1110 | **10.9 to 11.2** | 5.3 | 3.5 each | CC | N 3 to 6, S 5 to 6 in |
| Newbury St Ext, Brookline Ave to Charlesgate West | **8.8 to 8.9** | 8.6 west of Kenmore St, 5.3 east of it | N 2.3; S **1.2 to 2.1 listed; cut shows only 0.4 m of walk before the parapet x 880 to 1000**, 1.4 to 2.9 further east | CC | 4 to 5 in |
| Brookline Ave, square to Newbury | **about 12.8** at x 830, flaring to 18 at the mouth | 11.9 | NE side 2.9 **brick**; SW side is one wide corner | BR | 7 in |
| Brookline Ave, bridge over the turnpike | **10.4** | 8.6 | NW 4.7, SE 2.7 | CC | 7 to 8 in |
| Lansdowne | **8.5 to 8.8**; 7.7 at the ballpark wall x 850 | 5.3 | N 3.0 (5 m at x 900 to 960), S 4.6 in the list | N CC, S not given | 4.5 to 5.5 in |
| Charlesgate West | **10.6 to 11.4** | 8.6 | W 2.3 to 3.7, E 2.7 to 3.0 | mixed | 2.5 to 8.5 in |
| Charlesgate East, north of Comm Ave | **8.2** | 8.6 | W 2.1 to 2.7, E 3.0 to 4.6 | W brick, E concrete | 4 to 6 in |
| Charlesgate East, south | **9.7** | 5.3 | 1.8 and 2.9 | CC | 6 to 8.5 in |

The square itself, outer kerb to outer kerb (north walk to south walk): 36.4 m at x 870, 39.6 at x 900, 45.2 at x 930, 54.7 at x 960, 61 at x 985 (CITY).
The south kerb of the square is a straight line from (875, 144.8 = -71.096852, 42.348698) to (1000, 141.5 = -71.095331, 42.348727).

**Cross-sections to paint.** Lane counts are MAP, the split inside the real width is ESTIMATE.
- Beacon east of Raleigh: north to south, parking 2.2, two travel lanes 3.3 each, bicycle lane 1.6 with a buffer 0.6, parking 2.2, gutters. A solid white line runs along the parked cars (LOOK [L18]).
- Bay State Rd: a contraflow bicycle lane behind a **double yellow line**, one travel lane with shared-lane marks, T marks at the parking stalls, green at the Charlesgate mouth (LOOK [L365]).
- Comm Ave westbound: parking 2.2, bicycle lane 1.6, two lanes of 3.3. Eastbound: three lanes (four from x 1175), bicycle lane, parking.

## 2. Kenmore Square

### 2.1 North side (Beacon St and Comm Ave westbound, x 777 to 1020)

| Thing | What | Where | Mark |
|---|---|---|---|
| Walk, x 858 to 970 | from the building out: red brick band about 1.5 m, pale grey concrete walk about 2 m, red brick band about 1.5 m with tree pits and benches, bricks with the long side across the street line, its edge to the concrete curving at the openings, grey granite kerb | north side | LOOK [L152] 2024-05, [L358] 2023; CITY says brick, 4.6 m |
| **Cycle track** | smooth mid-grey asphalt 1.52 m wide (5 ft 0 in). House side: a grey granite kerb that stands only about 0.06 m above it (ESTIMATE), dropping to nothing at the openings. Road side: **flush** with the brick of the separator, no kerb between | from (1003.3, 79.5 = -71.095291, 42.349285) by (969.5, 87.2 = -71.095702, 42.349216) and (926.2, 101.5 = -71.096229, 42.349087) to (866.7, 112.8 = -71.096953, 42.348986), one way west | MAP (way 1389671759), LOOK [L152] |
| **Separator** | brick band of two and a half bricks, about 0.5 m, plus a granite kerb about 0.15 m on the road side. Bricks lie with the long side **across** the band, half-brick shift from row to row; one narrow row closes the end. Mixed reds with singles in tan and grey-brown: `#B4614C`, `#A5735A`, `#857564`. Galvanised square-tube sign posts stand in it, set in a mortar patch | between track and Beacon St | LOOK [L152]; width ESTIMATE |
| Tree pits here | square cut, flush, dark mulch, no grate; about 1.2 x 2.4 m | 6 street trees, below | LOOK [L152] |
| Benches | backless, black and steel, slatted, about 1.8 m; 12 of them | (875.2, 106.9 = -71.096850, 42.349039) (881.7, 106.8 = -71.096771, 42.349040) (888, 106.5 = -71.096694, 42.349042) (891.2, 106 = -71.096655, 42.349047) (896.6, 105.1 = -71.096589, 42.349055) (902.6, 104.8 = -71.096516, 42.349057) (925.8, 100.4 = -71.096234, 42.349097) (931, 98.9 = -71.096171, 42.349111) (936.2, 97 = -71.096108, 42.349128) (938.3, 96.7 = -71.096082, 42.349130) (950.9, 92.6 = -71.095929, 42.349167) (954.5, 91.2 = -71.095885, 42.349180) | MAP; LOOK [L359] |
| Cycle hoops | sets of 4 | (878.8, 106.2 = -71.096806, 42.349045) (885, 106.7 = -71.096731, 42.349040) (893.4, 105.6 = -71.096628, 42.349050) (898.7, 105.1 = -71.096564, 42.349055) (928.5, 99.2 = -71.096201, 42.349108) (933.1, 98.2 = -71.096145, 42.349117) (956.8, 90.4 = -71.095857, 42.349187) | MAP |
| Bins | twin dark grey enclosed bins with rounded tops, 1.3 m high, side by side | (938.9, 95.9 = -71.096075, 42.349138) (859.4, 103.3 = -71.097042, 42.349071) (813.3, 98.2 = -71.097603, 42.349117) | MAP; LOOK [L359] [L22] |
| Bike-share dock | 15 docks, dark plates on the ground | (961.8, 88.5 = -71.095796, 42.349204) | MAP |
| West of Deerfield, x 777 to 830 | narrow brick walk; planter with **rounded grey granite edge** 0.2 m high, hedge; **herringbone** brick bay for cycles with a pale granite border, black hoops; concrete where the walk crosses the drive | (790, 96 = -71.097887, 42.349137) | LOOK [L24] 2026-11-19, [L22] 2026-11-19 |
| Trees | -71.096855, 42.349042 elm 3 in; -71.096653, 42.349057 elm 3 in; -71.096448, 42.349077 elm 3 in; -71.096232, 42.349112 sweetgum 4 in; -71.096041, 42.349151 sweetgum 4 in; -71.095851, 42.349208 sweetgum 4 in | | CITY |
| Hydrants | (941.1, 93.4 = -71.096048, 42.349160) (854.8, 92 = -71.097098, 42.349173) | | CITY |
| Post boxes and big relay boxes | a row of dark green relay boxes, a blue letter box, a yellow steel post beside a drive | about (1005, 72 = -71.095270, 42.349352), in front of the dark shopfront | LOOK [L219] 2023, [L351] 2023 |

### 2.2 South side (Comm Ave eastbound, x 862 to 1026)

Wall to wall **wire-cut red brick**, courses running across the walk, weathered to `#8A4F42` with purple-brown singles. 5.9 m in the list, 6.0 to 11.5 m in the cuts. At the building line a pale stone strip with a dark border (LOOK [L44] [L47] 2026-11-18; READ "wire-cut brick" https://www.landscapearchitect.com/landscape-articles/kenmore-square-from-toad-to-prince-of-the-city ).
- Granite kerb about 0.15 m wide on top, pale grey, reveal 6 in = 0.15 m (LOOK, CITY).
- **Tree grates**, not open pits: square cast iron with concentric rings, rust-black, about 1.2 to 1.5 m, at (907, 144 = -71.096463, 42.348705); a round one flush in brick at (967, 143 = -71.095733, 42.348714) (LOOK [L44] [L47]; sizes ESTIMATE).
- Trees: -71.096825, 42.348686 oak 4 in; -71.096730, 42.348686 zelkova 2 in; -71.096590, 42.348692 linden 2 in; -71.096516, 42.348695 oak 3 in; -71.096420, 42.348694 planetree 9 in; -71.096270, 42.348698 zelkova 5 in; -71.096146, 42.348700 zelkova 5 in; -71.096020, 42.348705 oak 2 in; -71.095920, 42.348700 zelkova 5 in; -71.095800, 42.348700 zelkova 5 in; -71.095680, 42.348710 maple 6 in; -71.095560, 42.348710 maple 6 in; -71.095436, 42.348705 maple 6 in; -71.095310, 42.348710 maple 6 in; -71.095170, 42.348717 zelkova 5 in (CITY). Seven species in one row, so crowns differ from tree to tree.
- Lamps: black cast post with a **six-sided clear glass lantern**, ball finial, scrolled neck, ringed base, about 5 m high (height MAP on the next block). One every 16 to 25 m: -71.096910, 42.348682; -71.096666, 42.348685; -71.096458, 42.348689; -71.096183, 42.348698; -71.095959, 42.348702; -71.095739, 42.348705; -71.095499, 42.348710; -71.095117, 42.348718 (CITY).
- Pay kiosks: slim black upright unit on a post, 1.5 m, under a blue plate: (907, 144 = -71.096463, 42.348705) and (967, 143 = -71.095733, 42.348714) (CITY MS-7; LOOK).
- Bike-share dock along the kerb with a blank panel, about 12 m long, (890.7, 147.1 = -71.096661, 42.348677) (MAP, LOOK).
- Station stair (984.5, 153.5 = -71.095520, 42.348620); glazed octagonal lift pavilion, bronze-brown frame, shallow dome, granite base (980.1, 150.1 = -71.095573, 42.348650) (MAP; LOOK [L47]).
- Hydrants (895.1, 148.4 = -71.096608, 42.348665) (954.1, 143 = -71.095890, 42.348714) (1018.1, 142.4 = -71.095111, 42.348719) (1026.3, 148.4 = -71.095011, 42.348665) (CITY). Grey signal cabinet, head high, near (1026, 146 = -71.095015, 42.348687) (LOOK [L230] 2023).
- Corner to Brookline Ave: brick to the kerb, flush **dark grey** tactile pads, manhole in brick (LOOK [L246] 2023).

### 2.3 South-west corner (Beacon St eastbound, x 740 to 838)

**Concrete, not brick.** Panels about 1.5 m, two across and a half, tan-grey, cracked, with a wide granite kerb. A strip of rough asphalt gutter about 0.6 m, then a **solid green bicycle lane** about 1.5 m with a white edge line (LOOK [L125] 2026-05-19, [L123] 2026-06-11).
In the walk near the corner: a square ribbed utility cover about 0.9 m, a rust-brown pull-box cover 0.6 x 0.3, a cast grate at the kerb, a small dark drain grate 0.3 x 0.2, a hydrant dark with a yellow bonnet (818.1, 154.9 = -71.097545, 42.348607), a short black post. Walk 4.6 m, kerb 7 in = 0.18 m (CITY).

### 2.4 The two paved junctions

| Item | Fact | Mark |
|---|---|---|
| Material | concrete pavers ("Hanover Prest Brick"), 1 x 2 units about 0.10 x 0.20 m, **herringbone**, tight joints | READ (article above); LOOK deck page 18; size ESTIMATE |
| Colour | **pale warm grey to tan**, three close tones mixed with pinkish singles: `#C2B6A8`, `#ADA398`, `#968D84`. In the wet or in shade `#7B7670` | LOOK [L1] 2026-12-11, [L25] 2026-11-19, [L125] 2026-05-19, deck page 18 |
| West junction | Beacon, Brookline Ave, Comm Ave: from the crosswalk at x 808..830 to the one at x 866 | LOOK [L153] order drawing of 2024-04-26 |
| **East junction** | Kenmore St, Comm Ave, Beacon, Raleigh: x about 1020..1036, z about 60..142 | LOOK [L1] [L25] [L226], deck pages 18 and 22 |
| Wear | asphalt patches with straight sawn edges, round iron covers with an asphalt collar, tyre-dark lanes, sunken joints | LOOK [L1] [L125] |

**Crossings here, two kinds** (LOOK [L265] [L312] [L153]; MAP says markings "lines"):
- *Long ones over the big roads:* a plain asphalt strip through the pavers, with one solid white line about 0.3 m on each side. Often a second white line outside it is the stop line.
- *Short ones* over the slip at (787, 136 = -71.097923, 42.348777), Deerfield's mouth (849, 101 = -71.097169, 42.349092), Brookline Ave's mouth (849, 153 = -71.097169, 42.348624), Raleigh's mouth (1026, 62 = -71.095015, 42.349442): between the two white lines run **two red paver bands with a dark grey asphalt band between them**, each about 0.9 m, parted by thin pale strips. The bands run along the walking line, never across it.

Pads: gold-yellow at (858, 101 = -71.097059, 42.349092), (1034, 60 = -71.094917, 42.349460), (1038, 87 = -71.094869, 42.349218); dark grey iron or slate at (836, 104 = -71.097327, 42.349065), (860, 152 = -71.097035, 42.348633), (1018, 104 = -71.095112, 42.349065), (1035, 124 = -71.094905, 42.348885) (LOOK [L358] [L356] [L25]; [L265] [L246] [L220] [L226]). Both kinds stand in the same square.

### 2.5 The islands and the bus station

- **West triangle** x 785..832, z 108..142: brick at both ends, a concrete landing at the slip, planted middle with 6 large trees, granite posts, black fence (LOOK [L153] [L357]; MAP trees). Foot links in pavers: (811, 124 = -71.097631, 42.348885)-(829,113) and (791, 134 = -71.097874, 42.348795)-(804,134) (MAP).
- **Beacon median** x 740..815: narrow, granite kerb, rough grass, double yellow line both sides, black signal posts (LOOK [L261] [L153]).
- **Bus island** x 866..1003, z 102..131: lawn; **black steel picket fence about 1.0 to 1.3 m** with **rough-split grey granite posts about 1.2 m high and 0.25 m square**, only at corners and ends of runs, not every bay (LOOK [L245] [L246] [L409] 2023; MAP height 1.0 and 1.3). Guard rail 0.8 m grey, 65 m, x 936..1000, z 126..128 (MAP).
- **Busway**: asphalt, one way, two lanes, entered (903, 127 = -71.096512, 42.348858)-(931,126), out by (1006, 96 = -71.095258, 42.349137). Under the canopy the walk is brick (MAP). Three black steel backless benches, 8 seats each, (976.3, 122.2 = -71.095620, 42.348901) (968.2, 122.3 = -71.095718, 42.348900) (961.6, 122.6 = -71.095799, 42.348897). Stairs (978.6, 123.9 = -71.095592, 42.348886) and (966.4, 124.1 = -71.095740, 42.348884), lift (997.9, 124.8 = -71.095357, 42.348878), stop flag (972.9, 120.3 = -71.095661, 42.348918) (MAP).
- **Canopy**: nine stainless half arches, 16 ft apart, 26 x 130 ft, glass shingles with visible fixing bolts and tie rods; from outside it looks blue-green by day and milky from inside (READ https://www.sgh.com/project/mbta-kenmore-square-bus-station-canopy/ ; LOOK [L237] [L405]). No name on the glass: blank.
- **East tip** x 1003..1025, z 103..123: brick walk round an oval lawn with a **low smooth concrete seat wall about 0.45 m** and a shrub mound; black bollards 1 m in a 9 m row (1009, 109 = -71.095222, 42.349020)-(1012,117) (MAP; LOOK [L226] [L221]). Two kerbside digital panels, black, about 2.6 m: blank. A grey signal mast on a concrete foot, a grey cabinet on a plinth (LOOK [L221]).
- Island lamps are **black fluted posts with one or two bent arms and bell pendants**, flared ringed base: (1013.5, 102.9 = -71.095167, 42.349075) (992.5, 103.5 = -71.095422, 42.349069) (964.7, 106 = -71.095761, 42.349047) (938.5, 114.3 = -71.096080, 42.348972) (883.2, 124.8 = -71.096753, 42.348878) (911.4, 121.1 = -71.096409, 42.348911) (two arms) (927.7, 128.5 = -71.096211, 42.348844) (1034.2, 117.7 = -71.094915, 42.348941) (1022.9, 118.4 = -71.095053, 42.348935) (MAP). 24 ft 10 in posts, 5 ft 1 in arm (READ, article above).

## 3. Commonwealth Avenue, Kenmore St to Charlesgate West

### 3.1 The two house sides

| | North side | South side |
|---|---|---|
| Walk | concrete, panels about 1.5 m, three across; many replaced panels paler; granite kerb 0.18 m | concrete with dark crack-seal seams, kerb only 0.11 m |
| Pits | open earth, no edging, about 1 x 2 m, set in the kerb line | mulched, young trees |
| Trees | only 5: -71.094213, 42.349216 elm 3 in; -71.094054, 42.349218 oak 2 in; -71.093859, 42.349223 serviceberry 2 in; -71.093653, 42.349223 elm 4 in; -71.093103, 42.349239 oak 4 in | 8: -71.094469, 42.348730 honeylocust 3 in; -71.094344, 42.348736 honeylocust 3 in; -71.094160, 42.348740 oak 4 in; -71.093865, 42.348752 oak 4 in; -71.093477, 42.348753 honeylocust 3 in; -71.093230, 42.348762 honeylocust 6 in; -71.093105, 42.348765 honeylocust 3 in; -71.093008, 42.348765 honeylocust 4 in |
| Lamps | six-sided lantern post, about 5 m, every 13 to 20 m: -71.094769, 42.349188; -71.094573, 42.349192; -71.094369, 42.349196; -71.094155, 42.349200; -71.093979, 42.349205; -71.093785, 42.349209; -71.093545, 42.349213; -71.093372, 42.349215; -71.093159, 42.349219; -71.093014, 42.349221 | same, facing pairs: -71.094820, 42.348723; -71.094589, 42.348727; -71.094395, 42.348730; -71.094208, 42.348736; -71.093953, 42.348740; -71.093769, 42.348744; -71.093587, 42.348746; -71.093370, 42.348751; -71.093177, 42.348754; -71.092966, 42.348760 |
| Pay kiosks | -71.094434, 42.349204; -71.093757, 42.349217; -71.093054, 42.349229 | -71.094608, 42.348740; -71.094565, 42.348748; -71.094018, 42.348749; -71.093373, 42.348762 |
| Hydrant | (1118.4, 87.2 = -71.093890, 42.349216) black, yellow bonnet | (1118.7, 139.7 = -71.093887, 42.348744) |
| House edge | black iron fences about 1 m on low stone, hedges, brownstone steps; front gardens | areaway rails, low hedges, dining terraces, iron rail and stone posts |
| Sign posts | square perforated galvanised tube or on the lamp post | same |
| At the Kenmore corner | round concrete corner, pull-box cover, catch basin with leaves, a kerbside panel (blank), yellow pads | black signal post, grey cabinet, dark hydrant |
| Marks | LOOK [L25] [L26] [L54] [L56] [L8] 2026-11/12; CITY; MAP lamp height 5 | LOOK [L33] [L48] to [L53] 2026-11, [L390] [L450] 2023; CITY |

Difference from the square: no brick, no pendants, no grates, no benches on the walk.

### 3.2 The Mall block, as it stands (1970s layout)

Kerb loop x 1032.7..1199.5, z 96.3..125.2 (CITY). Plan with figures: READ, 1970s drawing on page 15 of https://www.boston.gov/sites/default/files/file/2022/11/20221115_Community%20Meeting%20%231%20-%20sm.pdf . "Site is 8 ft shorter than drawn" is written on it. Photos on pages 18 to 21, 26, 28 (LOOK, deck of 2022-11-15). Page 22 is an aerial view that looks like Google's: used only to see what lies where; nothing was measured on it.

From west (Kenmore St) to east, feet as drawn, metres rounded:
| Piece | Along | Notes |
|---|---|---|
| End walk | 10 ft = 3.05 m | **concrete**, scored 5 ft = 1.52 m square, expansion joints every 20 ft. It turns the corners and runs 50 ft along both sides |
| Yew bed | 20 ft = 6.1 m | lawn with clumped yews about 1 m high behind the fence, two arcs; no path through the middle |
| Cross walk | 20 ft = 6.1 m, corners cut at 45 degrees | **red brick**; the way in is at the two corners, between granite posts |
| Brick garden | 137 ft = 41.8 m | brick field **30 ft = 9.1 m wide** down the middle, lawn 22 ft 6 in = 6.9 m each side with trees every 22 ft, 5 benches at the brick edge |
| Second cross walk | 15 ft = 4.6 m | brick, kerb to kerb, granite posts at both kerbs; no crosswalk and no ramp there (LOOK page 19) |
| Portal lawn | about 100 ft = 30 m | low mound round the old **subway portal**: pale weathered stone or concrete **segmental arch**, black iron railing in the opening, box about 9 x 5 m at x 1100..1105, z 107..116 (MAP way 835548616). Grown shrubs in the plan are gone |
| Third cross walk | 15 ft | brick |
| Long lawn | 171 ft = 52 m | centre lawn 24 ft = 7.3 m, a brick walk 8 ft = 2.4 m on each side of it, outer lawns 18 ft 6 in = 5.6 m, trees every 38 to 40 ft, 6 benches. Outermost 2 ft 5 in = 0.74 m is granite kerb and a brick strip under the fence |
| East end | 47 ft = 14.3 m | same yew bed and concrete walk, mirrored |

(The widths of the east half add up to 81 ft 10 in, so one figure is misread or was changed. Fit it to 80 ft.)
- **Fence**: black steel pickets about 1 m high, flat rails, posts every 1.5 to 2 m; outside edge both sides (MAP height 1; LOOK page 18).
- **Granite posts**: grey, square, rough, about 1.2 m, a pair at each opening (LOOK pages 18, 19, 26).
- **Brick**: running bond, `#B0654F` in sun, heaved, joints with moss and soil. "Brick is in poor condition; pathways exceed allowable slope" (READ page 19).
- **Trees**: 24 (READ page 22). The City plan of 2025 names zelkova and honeylocust among them; the full species list is NOT RESOLVED. The map and the model have 22. Sizes vary: the widest crown stands on the south side near the east end, four are newly planted (READ page 23, assessment of 2019).
- **Benches**: wooden slats, iron arms, inconsistent, some broken or missing (READ page 20): (1080.3, 115.4 = -71.094354, 42.348962) (1055.6, 115.9 = -71.094655, 42.348958) (1068.6, 115.7 = -71.094496, 42.348959) (1061.8, 108.4 = -71.094579, 42.349025) (1075.4, 108 = -71.094414, 42.349029) (1147, 116 = -71.093542, 42.348957) (1169.9, 116 = -71.093264, 42.348957) (1173.9, 103.3 = -71.093215, 42.349071) (1145.9, 104 = -71.093556, 42.349065); stone memorial bench (1127.5, 110.4 = -71.093780, 42.349007) (MAP).
- **Ornate lamp**: one very dark bronze-green cast lamp: one globe on top and a ring of globes on scrolled arms below it, figures round the foot, on a square pale stone plinth about 1 m high; 4.8 m in all; (1089, 111.7 = -71.094248, 42.348995) (height and place MAP; LOOK pages 19, 26).
- **Other lamps**: tall black fluted post, ringed base, clear round globe with a small cap: (1055.5, 108.2 = -71.094656, 42.349027) (1076, 115.9 = -71.094406, 42.348958) (1048, 123.7 = -71.094747, 42.348888) (1070.8, 123.3 = -71.094470, 42.348891) (1068.8, 100.7 = -71.094494, 42.349094) (1039.7, 101.7 = -71.094848, 42.349085) (1088.6, 100.7 = -71.094253, 42.349094) (1089, 122.6 = -71.094248, 42.348897) (1198.6, 109.8 = -71.092915, 42.349013) (MAP; LOOK [L254] and page 19).
- **Iron hatches** of the transit line lie in the lawn and brick near the portal (READ page 20); count and size NOT RESOLVED.
- Signs: black and white one-way plates, no-entry discs, hospital sign: blank.

### 3.3 Charlesgate West to Charlesgate East

- Works: Charlesgate West south of Comm Ave and its new paths are mapped as under construction, opening August 2027; the overpass site lists 2030 (MAP, checked 2025-10 to 2026-10). Orange barrels and temporary signs on site (LOOK [L63] 2026-11-13). Whether to show the works is the owner's choice.
- Walks: brick on the north side and both median edges, **bright orange-red running-bond brick** `#C98672` in sun, granite kerb, concrete S side (CITY; LOOK [L444] 2023).
- Bridge rail over the river: **pale sandstone balusters with square piers**, about 1.1 m, x 1271..1300, z 78..79, z 100, z 116 and z 141 (MAP "fence, railing, stone, 1.5"; LOOK [L216] [L444]).
- Green lane at the kerb in both directions between the two Charlesgates, plus the last 25 m westbound before Charlesgate West (LOOK deck page 22, before 2022-11; today's wear NOT RESOLVED).
- North of the crossing the east walk of Charlesgate West is brick with a black iron rail and stone edge (LOOK [L367] 2023).
- Corner north-east, (1316, 82 = -71.091486, 42.349263): slate-blue pad, concrete walk, low dark granite wall 0.3 m with a clipped hedge 0.9 m; the lantern post stands in a square of old brick about 1.2 m in the concrete at (1335, 81 = -71.091255, 42.349272) (LOOK [L63] [L121]).
- Light masts at the crossings here: wood-brown or exposed-aggregate poles with cobra heads (LOOK [L319], deck pages 21 and 28).

## 4. Beacon Street, Raleigh to Charlesgate West

| | North side | South side |
|---|---|---|
| Walk | concrete about 2.6 m, joints 1.5 m, then a **red brick strip about 0.7 m at the kerb** along the whole block, dark with grit | concrete only, about 2.8 m; pits against the kerb |
| Pits | brick-edged openings in the strip, filled level | open earth or mulch, 1 x 2 m, leaves |
| Trees | 10 red maples 3 to 4 in, one every 12 to 15 m: -71.094795, 42.349506 maple 3 in; -71.094620, 42.349550 maple 3 in; -71.094444, 42.349594 maple 3 in; -71.094130, 42.349680 maple 3 in; -71.093990, 42.349720 maple 4 in; -71.093840, 42.349760 maple 4 in; -71.093730, 42.349790 maple 3 in; -71.093630, 42.349823 maple 3 in; -71.093520, 42.349850 maple 4 in; -71.093420, 42.349876 maple 3 in | mixed, two old ones: -71.094790, 42.349346 ginkgo 2 in; -71.094380, 42.349450 oak 5 in; -71.094086, 42.349533 linden 15 in; -71.093950, 42.349575 maple 2 in; -71.093605, 42.349670 maple 2 in; -71.093470, 42.349705 oak 2 in; -71.093390, 42.349720 elm 2 in; -71.093290, 42.349743 honeylocust 2 in; -71.093220, 42.349760 maple 2 in; -71.093160, 42.349780 hornbeam 3 in; -71.093100, 42.349800 maple 14 in |
| Lamps | black fluted post, bell pendant on a scrolled arm, ringed base; one large square black cabinet base at (1166, 28 = -71.093311, 42.349748) | same |
| Building edge | flush stone and black shopfront, no garden | stoops, area rails, brick piers, terracotta walls |
| Kiosks | -71.094517, 42.349574; -71.094021, 42.349705; -71.093472, 42.349855 | -71.094179, 42.349512; -71.093314, 42.349746 |
| Hydrant | (1033.7, 59.9 = -71.094921, 42.349461) (1095.2, 37.6 = -71.094173, 42.349662) | (1046.6, 74 = -71.094764, 42.349334) (1197.5, 74.5 = -71.092928, 42.349330) |
| Marks | LOOK [L18] [L19] [L20] [L29] [L30] 2026-11-19/20, [L154] 2025; CITY | LOOK [L2] to [L5] 2026-12, [L16] [L21] [L27] [L28] 2026-11; CITY |

- Kerb gutter: 0.3 m darker, leaves; the brick strip carries most litter.
- East end x 1162 to 1250: parking stops on the south side, bicycle lane becomes a **buffered lane with white flexible posts**, three lanes with a left-turn lane (MAP).
- South-east corner building is under scaffold and white sheeting (LOOK [L10] [L17] 2026-11/12): do not build.
- North-east end: a small plaza with curved concrete seats and planting where Bay State meets Beacon, (1170, 10 = -71.093263, 42.349910) (LOOK [L334] 2023).

## 5. Deerfield, Bay State, Raleigh, Kenmore St

- **Deerfield, Comm Ave to Bay State.** East side: head-in angle parking against the kerb (MAP), concrete walk with brick-filled strip and pits, 2.9 m. West side 2.4 m, honeylocusts 6 to 9 in, open mulch, black hoop fence 0.4 m round beds. **Lamp posts are speckled aggregate concrete**, tapered, not black (LOOK [L69] 2026-11-05 at (841, 56 = -71.097266, 42.349496); pit with a brick edge and gravel fill, [L68] same day). Trees and lamps in the data file.
- **Deerfield, Bay State to Back St.** Two 2.3 m concrete walks, 6 ginkgos 6 to 10 in, concrete poles, black iron fence on a low granite wall with ivy (LOOK [L74] 2026-11-05, [L11] 2026-12-02, [L298] 2023).
- **Bay State junctions**: ladder crossings on all arms, four-way stop signs, concrete corners with yellow pads (MAP, LOOK [L406]).
- **Bay State, Raleigh to Charlesgate**: brick strip about 0.5 m at the kerb, concrete 3 m, aggregate concrete posts (LOOK [L91] [L86] 2026-11-05).
- **Raleigh**: 2.0 m walks, **no trees**, one lamp (1021.2, 45.4 = -71.095073, 42.349592), brick strip about 0.4 m at the east kerb then concrete, a large square cast grate in the gutter at the east kerb, double yellow line. The 2011 survey calls the west walk brick; [L134] shows it pale: NOT RESOLVED. Pale stone and stucco fronts stand straight on the walk (CITY; LOOK [L134] 2026-04).
- **Kenmore St**: 2.0 m concrete, no trees, west side poorest in the survey (score 38 of 100), east 98; speckled granite kerb; pavers end at the crossing line z about 142 (CITY; LOOK [L65] [L114] 2026-10/11).

## 6. Brookline Avenue

- Square to Newbury: east side brick 2.9 m, kerb 0.18 m; west side concrete, very wide at the rounded stone corner building; no bicycle lane line beyond the corner sign (CITY, LOOK [L252] [L259]).
- Bus stops (819.9, 208.5 = -71.097523, 42.348125) and (819.4, 195 = -71.097529, 42.348246), the latter with bench and bin: slim sign with a round yellow head, blank (MAP; LOOK [L264] 2023).
- Bridge over the turnpike: concrete walks NW 4.7 m, SE 2.7 m; chain-link fence 3 m on a concrete parapet, posts bent inward at the top; cut-back trees at the abutment (CITY, MAP, LOOK [L417] 2023).
- One heavy fluted black lamp post at the Newbury corner (836, 204 = -71.097327, 42.348165) (LOOK [L415] 2023, [L34] 2026-11-18).
- Ramps in the City list of 2008, all concrete: (833, 202 = -71.097363, 42.348183) slope 9.1%, (839, 163 = -71.097290, 42.348534) 9.1% (rated poor), (840, 192 = -71.097278, 42.348273) 4.2%, (859, 165 = -71.097047, 42.348516) 6.2% (CITY). The brick corner photographed in 2023 is newer than that list.

## 7. Lansdowne Street

| | North side (z 301..310) | South side (z 317..323, the ballpark) |
|---|---|---|
| Walk | concrete 3.0 m, 5 m at x 900..960; terraces fenced with black rail 1 m take the inner half; patterned dark concrete inside them | concrete, 2.1 m under the wall x 735..905, 5 m from x 930 east |
| Trees | 9 ginkgos 3 in at x 762..875, 4 maples 8 to 10 in at x 1014..1050, 2 empty pits | **none; 7 empty pits** in the City list |
| Lamps | **sage green** (`#7FA595`) fluted posts, flared leafed base, round globe of clear yellowed glass with a small finial, paint chipped to white and rust; one every 18 to 29 m, 16 of them: z 308.7 | same rule, 15 of them, z 320.3 |
| Edge | shutters, brick, awnings, strings of bulbs | brick between green painted steel columns, blind green doors; two large light masts in the walk (861.1, 320.4 = -71.097021, 42.347118) (814, 321 = -71.097595, 42.347113) |
| Bollards | dark green cast posts about 1 m with ball tops round the corner to Ipswich | green, concrete core, 1 m: row x 739..795 and x 885..936 |
| Kerb | 5.5 in = 0.14 m | 4.5 in = 0.11 m |
| Signs | parking plates on the lamp posts | plates taped or screwed to the green columns |
| Marks | CITY; MAP; LOOK [L139] [L140] uploaded 2025-12-16, [L141] 2025-12-10, [L519] [L528] 2023 | CITY; MAP; LOOK [L505] to [L515] [L520] [L526] 2023 |

- One way, one lane, 8.5 m of asphalt grey-white with dried salt in December (LOOK [L140]). On game days it is a crowd street: steel crowd barriers stand along the wall (LOOK [L520]).
- Ipswich corner: three worn ladder crossings, **ribbed yellow-tan pads**, tooled curved concrete corner with fresh pale repairs, glass bus shelter opposite (1075, 327.7 = -71.094419, 42.347053) (MAP; LOOK [L140]).
- Hydrants N side (825.8, 309.1 = -71.097451, 42.347220) (924.9, 307.6 = -71.096245, 42.347234) (1009.7, 308.5 = -71.095213, 42.347226).
- Inlets on this side street and grates in the wall line: NOT RESOLVED.

## 8. Newbury Street Extension

North: concrete 2.3 m, 7 swamp white oaks 4 in at x 933..1006, backs of buildings, garage mouths. South: a **grey concrete parapet about 0.8 to 1 m covered in paint tags under a leaning 3 m chain-link fence**, and hardly any walk in front of it (0.4 m at x 880..1000, up to 2.9 m near x 1120). One tall pale steel pole with a box base (875, 224 = -71.096852, 42.347985), one wooden pole (CITY; MAP; LOOK [L14] [L38] [L40] [L58] [L62] 2026-11, [L223] 2023). Paint tags: make shapes, no words. Pay kiosks on the parapet side: -71.097063, 42.348054; -71.096714, 42.347987; -71.095802, 42.347994; -71.095026, 42.347994; -71.094532, 42.348002; -71.093971, 42.348014; -71.093387, 42.348025.

## 9. Covers, drains and wear seen

| Thing | Look | Where |
|---|---|---|
| Round manhole | dark iron, about 0.6 to 0.75 m, asphalt collar in pavers | many in both junctions [L1] |
| Pull-box cover | rust-brown rectangle about 0.6 x 0.3 and 0.9 x 0.45 m, checkered, flush in concrete | Beacon S (1040, 74 = -71.094844, 42.349334) [L2], Comm N (1046, 89 = -71.094771, 42.349200) [L25] |
| Name plate slot | long thin brown plate, 0.6 x 0.1 m, near the kerb | Mall end walk (deck page 18), (857, 99 = -71.097071, 42.349110) [L358] |
| Catch basin | square cast grate about 0.6 m against the granite; a slot in the kerb face at the bus island | [L2] [L25] [L220] |
| Crack seal | shiny black lines 3 to 5 cm | Comm S walk [L48] |
| Utility paint | red, orange, yellow, blue arrows and circles, weeks old | Comm N [L25], brick by (777, 94 = -71.098045, 42.349155) [L22] |
| Leaves | drift in the gutter and pits, Nov and Dec | [L18] [L25] [L56] |
| Lane lines | worn to half at wheel tracks, crisp in the bicycle lane | [L1] [L18] |

Exact positions of covers: **no open data layer has them**; place by rule near ramps, corners and signal posts.

## 10. Crossings, from the map (2026-12-22)

| middle x, z | from lng, lat | to lng, lat | m | markings | surface | control | tactile |
|---|---|---|---|---|---|---|---|
| 787, 136 | -71.097974, 42.348770 | -71.097867, 42.348788 | 9.1 | lines | asphalt | uncontrolled | yes |
| 798, 42 | -71.097789, 42.349588 | -71.097779, 42.349647 | 6.6 | yes | asphalt | marked | - |
| 802, -22 | -71.097895, 42.350209 | -71.097585, 42.350183 | 25.6 | ladder | asphalt | marked | - |
| 807, 138 | -71.097717, 42.348779 | -71.097646, 42.348733 | 7.7 | lines | asphalt | signal | yes |
| 808, 129 | -71.097627, 42.348879 | -71.097708, 42.348802 | 10.8 | lines | asphalt | signal | yes |
| 812, -4 | -71.097741, 42.350052 | -71.097495, 42.350028 | 20.4 | ladder | asphalt | marked | - |
| 817, 147 | -71.097606, 42.348709 | -71.097507, 42.348649 | 10.6 | lines | asphalt | signal | yes |
| 821, -11 | -71.097495, 42.350028 | -71.097536, 42.350171 | 16.2 | ladder | asphalt | marked | - |
| 830, 109 | -71.097390, 42.349069 | -71.097410, 42.348977 | 10.4 | lines | asphalt | signal | - |
| 836, 197 | -71.097380, 42.348188 | -71.097286, 42.348277 | 12.5 | ladder | asphalt | uncontrolled | yes |
| 849, 101 | -71.097077, 42.349081 | -71.097265, 42.349097 | 15.6 | lines | asphalt | signal | yes |
| 849, 153 | -71.097282, 42.348624 | -71.097062, 42.348622 | 18.1 | lines | paving_stones | signal | - |
| 867, 116 | -71.096955, 42.348878 | -71.096953, 42.349029 | 16.7 | lines | asphalt | signal | yes |
| 867, 138 | -71.096955, 42.348821 | -71.096955, 42.348693 | 14.3 | lines | asphalt | signal | yes |
| 875, 213 | -71.096818, 42.348082 | -71.096889, 42.348094 | 6.1 | no | concrete | unmarked | - |
| 917, 127 | -71.096511, 42.348852 | -71.096162, 42.348864 | 28.7 | no | asphalt | unmarked | - |
| 999, 5 | -71.095374, 42.350022 | -71.095324, 42.349888 | 15.4 | ladder | - | uncontrolled | - |
| 1002, -3 | -71.095247, 42.350025 | -71.095374, 42.350022 | 10.5 | ladder | - | uncontrolled | - |
| 1010, 16 | -71.095138, 42.349846 | -71.095289, 42.349862 | 12.5 | ladder | - | uncontrolled | - |
| 1016, 7 | -71.095091, 42.349866 | -71.095179, 42.350015 | 18.1 | ladder | - | uncontrolled | - |
| 1018, 75 | -71.095106, 42.349267 | -71.095118, 42.349387 | 13.3 | lines | asphalt | signal | - |
| 1019, 96 | -71.095097, 42.349191 | -71.095094, 42.349077 | 12.8 | lines | asphalt | signal | - |
| 1020, 133 | -71.095089, 42.348734 | -71.095093, 42.348879 | 16.2 | lines | asphalt | signal | - |
| 1026, 62 | -71.095065, 42.349430 | -71.094962, 42.349460 | 9.1 | lines | asphalt | signal | - |
| 1027, 104 | -71.094931, 42.349070 | -71.095076, 42.349067 | 11.9 | lines | asphalt | signal | - |
| 1030, 145 | -71.094920, 42.348699 | -71.095013, 42.348697 | 7.6 | lines | asphalt | signal | - |
| 1032, 211 | -71.094991, 42.348102 | -71.094900, 42.348104 | 7.5 | ladder | asphalt | uncontrolled | - |
| 1036, 68 | -71.094891, 42.349322 | -71.094897, 42.349462 | 15.6 | lines | asphalt | signal | - |
| 1036, 94 | -71.094889, 42.349210 | -71.094885, 42.349090 | 13.3 | lines | asphalt | signal | - |
| 1037, 133 | -71.094873, 42.348734 | -71.094878, 42.348875 | 15.7 | lines | asphalt | signal | - |
| 1063, 335 | -71.094659, 42.347045 | -71.094475, 42.346935 | 19.4 | ladder | asphalt | uncontrolled | yes |
| 1065, 316 | -71.094637, 42.347073 | -71.094442, 42.347243 | 24.8 | ladder | asphalt | uncontrolled | yes |
| 1083, 310 | -71.094414, 42.347268 | -71.094231, 42.347154 | 19.7 | ladder | asphalt | uncontrolled | yes |
| 1175, 4 | -71.093265, 42.349940 | -71.093150, 42.349987 | 10.8 | ladder | asphalt | uncontrolled | - |
| 1192, 10 | -71.092988, 42.349839 | -71.093000, 42.349976 | 15.2 | ladder | asphalt | signal | - |
| 1196, 91 | -71.092943, 42.349131 | -71.092954, 42.349225 | 10.5 | lines | asphalt | signal | - |
| 1196, 129 | -71.092938, 42.348915 | -71.092950, 42.348771 | 16.1 | lines | asphalt | signal | - |
| 1201, -5 | -71.092949, 42.350034 | -71.092813, 42.350053 | 11.4 | ladder | asphalt | signal | - |
| 1202, 19 | -71.092936, 42.349812 | -71.092802, 42.349837 | 11.4 | ladder | asphalt | signal | - |
| 1204, 82 | -71.092912, 42.349255 | -71.092785, 42.349264 | 10.5 | ladder | asphalt | signal | - |
| 1204, 140 | -71.092933, 42.348741 | -71.092765, 42.348743 | 13.8 | - | asphalt | signal | - |
| 1205, 117 | -71.092934, 42.348942 | -71.092734, 42.348944 | 16.4 | - | - | signal | - |
| 1205, 169 | -71.092812, 42.348454 | -71.092873, 42.348506 | 7.6 | ladder | asphalt | uncontrolled | - |
| 1214, 2 | -71.092719, 42.349916 | -71.092729, 42.350047 | 14.5 | ladder | asphalt | signal | - |
| 1231, 334 | -71.092584, 42.347156 | -71.092451, 42.346843 | 36.5 | ladder | asphalt | signal | yes |
| 1269, -28 | -71.092115, 42.350231 | -71.092004, 42.350264 | 9.8 | no | asphalt | unmarked | - |
| 1289, -15 | -71.091745, 42.350148 | -71.091883, 42.350116 | 11.9 | ladder | asphalt | signal | - |
| 1300, 140 | -71.091627, 42.348720 | -71.091729, 42.348761 | 9.7 | no | asphalt | signal | - |
| 1303, -41 | -71.091704, 42.350351 | -71.091583, 42.350389 | 10.8 | ladder | asphalt | signal | - |
| 1303, -19 | -71.091582, 42.350189 | -71.091706, 42.350158 | 10.8 | ladder | asphalt | signal | - |
| 1305, 138 | -71.091526, 42.348753 | -71.091704, 42.348762 | 14.7 | ladder | asphalt | signal | yes |
| 1307, 79 | -71.091646, 42.349285 | -71.091544, 42.349288 | 8.4 | lines | asphalt | signal | yes |
| 1310, 141 | -71.091605, 42.348714 | -71.091502, 42.348753 | 9.5 | no | asphalt | signal | - |
| 1310, 211 | -71.091476, 42.348101 | -71.091650, 42.348099 | 14.3 | no | - | unmarked | - |
| 1312, 283 | -71.091632, 42.347454 | -71.091437, 42.347454 | 16.1 | yes | - | marked | - |
| 1313, -34 | -71.091529, 42.350372 | -71.091525, 42.350233 | 15.4 | ladder | asphalt | signal | - |
| 1313, 31 | -71.091517, 42.349769 | -71.091516, 42.349674 | 10.6 | ladder | asphalt | uncontrolled | - |
| 1317, 129 | -71.091488, 42.348787 | -71.091463, 42.348897 | 12.4 | lines | asphalt | signal | yes |
| 1318, 82 | -71.091458, 42.349274 | -71.091454, 42.349253 | 2.3 | lines | asphalt | signal | yes |
| 1318, 89 | -71.091454, 42.349253 | -71.091474, 42.349153 | 11.2 | lines | asphalt | signal | yes |

"lines" = two solid white lines. City standard: lines 0.305 m, 2.44 m clear between them (READ, sheet A309, see `markings_covers.md` section 1b). Whether each crossing here keeps to it is NOT RESOLVED.

## 11. What the model has wrong or lacks here

Compared with ground.json, `studies/model_lamps`, `parts/furniture-work/data/built.json`, `studies/_plan.json` and the code as it stands today (commit a74f2e1).

| # | Fault | Where | Right |
|---|---|---|---|
| 1 | Carriageways too narrow, so the model's walk lies in the real parking lane | ground.json roads: Beacon (1162,22)-(1027,70) w 8.6; Bay State (1125,5)-(1002,4) w 5.3; Lansdowne (732,313)-(1072,322) w 5.3; Deerfield (829,44)-(846,111) w 8.6; Raleigh (1027,70)-(1006,4) w 5.3; Charlesgate East S (1309,216)-(1308,128) w 5.3 | table in section 1 |
| 2 | Newbury Ext changes from 8.6 to 5.3 at Kenmore St | ground.json (1211,159)-(1031,217) w 5.3 | 8.8 all along |
| 3 | Bridge carriageways too wide | Comm Ave at x 1204..1277, w 13.7 and 17 | 12.2 and 15.8 |
| 4 | Every walk 2.4 m | `src/ground.js:90` | 0.4 to 6 m, section 1 |
| 5 | Junction pavers red-brown, one tone | `src/markings.js:75` 0x8c5646, `:637-644` | pale grey-tan herringbone, 3 tones |
| 6 | East junction not paved at all | `src/markings.js:126` `box` stops at x 865 | second box x 1020..1036, z 60..142 |
| 7 | Crossings in the square drawn as buff bands across the walking line | `src/markings.js:646-651` | asphalt between two white lines; four short ones with two red bands along |
| 8 | Whole zone brick, also the concrete south-west corner; stops at x 805 though brick goes on west | `src/markings.js:125` | concrete at x 805..838, z 145..168; brick from x 777 on the north side; north walk is brick, concrete, brick |
| 9 | Soldier course drawn at every kerb | `src/markings.js:127` | not seen on the south side [L44] |
| 10 | Pads brick-red | `src/markings.js:65` | gold-yellow or slate-grey, by corner; no red one seen on this stretch |
| 11 | Pads only at signalised crossings | `src/markings.js:243` | map has them at Lansdowne, Brookline Ave, and the slip as well |
| 12 | Every main-street lamp east of x 800 is a 7.57 m arm post | `src/citylights.js:54` | 5 m six-sided lantern on both sides of Comm Ave and the square's south walk; round clear globes on tall black posts on the Mall; aggregate concrete poles on Deerfield and Bay State; sage-green posts with globes on Lansdowne |
| 13 | Lamps by rule: 198 in the box against 266. Comm N 5 against 10, Comm S 4 against 10, Lansdowne 9 against 26. Middle distance from a real lamp to the nearest drawn one 7 to 12 m | `src/citylights-place.js` | use the City list |
| 14 | **No street trees**: 0 drawn on the walks of Comm Ave, the square, Beacon, Lansdowne, Deerfield, Raleigh | ground.json trees come from the map only | City list: 7 + 15 in the square, 5 + 8 on Comm Ave, 21 on Beacon, 13 on Lansdowne with 9 empty pits, 20 on Deerfield |
| 15 | Mall grass drawn over the whole park, x 1033..1564, z 80..125 (map relation outline 820334088), also under the brick | ground.json areas.grass | brick field, cross walks and concrete ends as in 3.2; paths there are 2.4 m strips of pale path colour |
| 16 | A plaza lies in the Charlesgate West junction | ground.json areas.plaza x 1194..1216, z 118..141 (map way 832609222, a named corner, not a surface) | leave it out |
| 17 | Cycle track pale beige, no separator, north walk not moved | `src/ground.js:57, 469` | grey asphalt 1.52 m, flush brick band 0.5 m, granite kerb |
| 18 | Granite piers every 2.6 m along the bus island fence | `src/props-data.js` `FENCE_DIMS.pierEvery` | posts at corners and ends of runs; plain pickets between (spacing NOT RESOLVED) |
| 19 | Hydrants by chance: 26 against 32; distance to a real one 2 to 66 m, middle about 25 m | `src/street-furniture-place.js` | City list |
| 20 | Benches: none of the 12 + 3 + 10 mapped ones is drawn here | same | map list |
| 21 | Pay stations: 8 against 46 kiosks in the same box; none on Beacon, Bay State, Deerfield, Newbury | same | City MS-7 list |
| 22 | No green lane, no flexible posts, no double yellow on Bay State | `src/markings.js` | sections 2.3, 1, 4 |

Right already: Comm Ave westbound width (10.4), the lawns of the bus island, the 22 mapped Mall trees.

## 12. Not resolved

1. Exact kerb lines of the islands in the square and of the cycle track's separator: not in the City file. Use the map's lines; the fence and lawn outlines are there.
2. The widths of the red bands and grey middle on the short crossings, and whether the long ones keep the City's standard width.
3. Positions of manholes, pull boxes and catch basins.
4. Which corners have yellow and which grey pads, beyond those named.
5. Paver bond at the west junction close up (herringbone is seen at the east one).
6. Whether the single-space meters in the City's list still stand. Every photo of November 2026 shows kiosks; one of October 2023 still shows single meters.
7. State of the green paint at Charlesgate today.
8. How far the works at Charlesgate West have changed kerbs since 2025.
9. Walk width on the ballpark side: list 4.6 m, cut 2.1 m under the wall.
10. Spacing of the granite posts of the bus island fence.

## Photos looked at

All from the City's public sign inventory (https://data.boston.gov , sign photos); looked at only, nothing copied. The date in this list is the City file's record date; the stamp on the picture itself, used in the text above, is mostly the day before. Files named 230927 carry 27 September 2023 in the name.
- [L1] (1034, 78) 2026-12-12 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1797007994208.jpg
- [L2] (1040, 74) 2026-12-12 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1797008891261.jpg
- [L3] (1047, 72) 2026-12-11 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1796918532013.jpg
- [L4] (1073, 63) 2026-12-11 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1796918149451.jpg
- [L5] (1095, 54) 2026-12-11 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1796917628993.jpg
- [L8] (1127, 87) 2026-12-04 https://cartegraphattachments.blob.core.windows.net/signattachments/IMG_3262.jpg
- [L10] (1192, 19) 2026-12-04 https://cartegraphattachments.blob.core.windows.net/signattachments/81799788507__A4709F48-C901-46F7-BDA3-7F0DB39A5013.jpg
- [L11] (792, -40) 2026-12-03 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1796219649974.jpg
- [L14] (1021, 224) 2026-11-21 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795187395311.jpg
- [L16] (1131, 41) 2026-11-21 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795186465818.jpg
- [L17] (1192, 19) 2026-11-21 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795186566763.jpg
- [L18] (1067, 47) 2026-11-21 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795186343860.jpg
- [L19] (1128, 25) 2026-11-21 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795186285342.jpg
- [L20] (1145, 19) 2026-11-21 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795186263543.jpg
- [L21] (1166, 28) 2026-11-20 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795106822560.jpg
- [L22] (777, 94) 2026-11-20 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795094895760.jpg
- [L24] (790, 96) 2026-11-20 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795094550504.jpg
- [L25] (1046, 89) 2026-11-20 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795093044778.jpg
- [L26] (1074, 88) 2026-11-20 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795092893952.jpg
- [L27] (1095, 54) 2026-11-20 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795107625406.jpg
- [L28] (1166, 28) 2026-11-20 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795106868308.jpg
- [L29] (1067, 47) 2026-11-20 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795105866850.jpg
- [L30] (1108, 33) 2026-11-20 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795104764549.jpg
- [L33] (1063, 139) 2026-11-19 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795021508762.jpg
- [L34] (836, 204) 2026-11-19 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795014875999.jpg
- [L38] (1048, 222) 2026-11-19 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795011127370.jpg
- [L40] (886, 224) 2026-11-19 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795013676919.jpg
- [L44] (907, 144) 2026-11-19 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795016725453.jpg
- [L47] (967, 143) 2026-11-19 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795018224654.jpg
- [L48] (1092, 140) 2026-11-19 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795019939753.jpg
- [L49] (1108, 139) 2026-11-19 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795021540033.jpg
- [L50] (1143, 138) 2026-11-19 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795020951070.jpg
- [L51] (1161, 138) 2026-11-19 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795021700553.jpg
- [L52] (1161, 138) 2026-11-19 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795021681390.jpg
- [L53] (1180, 137) 2026-11-19 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795022004407.jpg
- [L54] (1111, 87) 2026-11-19 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795025028323.jpg
- [L56] (1178, 86) 2026-11-19 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795024319253.jpg
- [L58] (858, 216) 2026-11-19 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795014579392.jpg
- [L62] (1025, 223) 2026-11-18 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794936367454.jpg
- [L63] (1316, 82) 2026-11-14 https://cartegraphattachments.blob.core.windows.net/signattachments/IMG_1881_20261113_122356_234.jpg
- [L65] (1036, 204) 2026-11-14 https://cartegraphattachments.blob.core.windows.net/signattachments/IMG_1884_20261113_112029_116.jpg
- [L68] (845, 68) 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793898521277.jpg
- [L69] (841, 56) 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793898615130.jpg
- [L74] (792, -40) 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793889464004.jpg
- [L86] (1076, 14) 2026-11-05 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793809856065.jpg
- [L91] (1042, 14) 2026-11-05 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793810230004.jpg
- [L114] (1036, 195) 2026-10-07 https://cartegraphattachments.blob.core.windows.net/signattachments/IMG_1589_20261006_103106_266.jpg
- [L121] (1335, 81) 2026-08-26 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1787673336879.jpg
- [L123] (785, 166) 2026-06-11 https://cartegraphattachments.blob.core.windows.net/signattachments/IMG_4338_20260610_110448_045.jpeg
- [L125] (809, 157) 2026-05-19 https://cartegraphattachments.blob.core.windows.net/signattachments/258ef6a7-0243-4346-a31b-06b41d673c9e.jpg
- [L134] (1026, 48) 2026-04-11 https://cartegraphattachments.blob.core.windows.net/signattachments/87c170a3-a88a-4a50-91e2-bafa692f2554.jpg
- [L139] (1054, 316) 2025-12-16 https://cartegraphattachments.blob.core.windows.net/signattachments/IMG_0026_19.jpeg
- [L140] (1054, 316) 2025-12-16 https://cartegraphattachments.blob.core.windows.net/signattachments/IMG_0027_11.jpeg
- [L141] (1079, 302) 2025-12-11 https://cartegraphattachments.blob.core.windows.net/signattachments/JPEG_20251210_104012_759857562283834676.jpg
- [L152] (924, 103) 2025-08-11 https://cartegraphattachments.blob.core.windows.net/signattachments/20240515_121001.jpg
- [L153] (806, 134) 2025-08-11 https://cartegraphattachments.blob.core.windows.net/signattachments/5044266%20Beacon%20&%20Commonwealth%20Ave_Fenway.jpg
- [L154] (1093, 38) 2025-08-08 https://cartegraphattachments.blob.core.windows.net/signattachments/20240124_105413.jpg
- [L216] (1315, 96) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_e6_e6df4eb9-e946-4c46-9902-07a9354a568f.jpg
- [L219] (1035, 84) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_cd_cda86e01-03d9-416d-823d-c62952d02049.jpg
- [L220] (1018, 104) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_4b_4b1a1547-f6b1-43d3-ab99-5ce2f2c58f59.jpg
- [L221] (1022, 88) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_8b_8bee4e59-5e90-4fea-a0cd-4e66e7904396.jpg
- [L223] (1178, 219) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_e3_e32873dc-7d51-4917-8789-5b53f6b6338e.jpg
- [L226] (1035, 124) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_52_52828c68-e85a-4844-b750-e0dfdffd35de.jpg
- [L230] (1024, 143) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_5a_5aa2f09c-388b-4717-8d73-967ad051e009.jpg
- [L237] (964, 106) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_c1_c1faa1c8-767b-4b30-9ace-a4a7a4afb708.jpg
- [L245] (856, 130) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_d4_d417df33-333b-4f09-a70b-b059985b5806.jpg
- [L246] (860, 152) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_65_657719e1-f1bd-4ac4-b76e-a8fb4fc667eb.jpg
- [L252] (838, 165) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_77_7770d3e7-2f7b-40b7-a013-92fd464843d4.jpg
- [L254] (1040, 102) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_88_8855ec32-df9c-482f-be0d-22fc4a3acf75.jpg
- [L259] (834, 174) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_65_65f71a13-4869-40a3-bc51-aade29daa1f5.jpg
- [L261] (785, 152) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_c8_c8c8c165-2b5c-46f4-a8c9-f02c043ac051.jpg
- [L264] (821, 191) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_5d_5dbe74ba-3faf-4280-bac5-190664475cb7.jpg
- [L265] (834, 103) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_7f_7f5d398e-55dd-42fa-9f1e-ab934a2ac473.jpg
- [L298] (787, -65) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_73_73e633ff-f854-43ba-b8a3-58c67d5a0dd0.jpg
- [L312] (865, 128) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_16_162b8213-441c-4f7d-a771-738b015341a0.jpg
- [L319] (1199, 109) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_10_10d5df90-c964-4fd9-a6ee-fa96a6773b71.jpg
- [L334] (1170, 10) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_b2_b213e212-c3af-47c3-966b-4054cc9d8ee5.jpg
- [L351] (1012, 68) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_5e_5e92ed4a-3e8e-44ba-9fc9-3b3cfd00c7cf.jpg
- [L356] (1034, 59) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_06_06a90ce2-2d9f-4d4c-9065-c64bb5ed5524.jpg
- [L357] (827, 114) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_c7_c7462f83-a0df-41bb-967b-d7ab9ddaabc3.jpg
- [L358] (857, 99) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_b5_b563132e-77cc-41a3-a957-d0b808bd22d8.jpg
- [L359] (869, 105) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_bd_bd6492ff-bb40-4916-a54b-cb54be189b27.jpg
- [L365] (1190, 1) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_8b_8b09aa52-854c-4f53-bb61-b84a2fd0d762.jpg
- [L367] (1217, 9) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_87_8794b4ab-1262-4185-ba67-beda4e3a875a.jpg
- [L390] (1113, 139) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_de_de35fa69-559a-4e87-8472-5144740cab3f.jpg
- [L405] (972, 128) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_32_32a5cf68-7af0-485a-8e70-a58bbaa40887.jpg
- [L406] (830, -5) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_f3_f343177a-8599-40bb-beb9-483a40ce659c.jpg
- [L409] (928, 129) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_06_06406bf3-428b-4043-9335-41ce0f7ae6f6.jpg
- [L415] (836, 204) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_18_1873bbde-d991-47de-9679-dc1787a6fb88.jpg
- [L417] (816, 223) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_5c_5c59d6dc-0e1a-45fe-8c3f-c89e3f2767dc.jpg
- [L444] (1281, 119) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_62_6297628d-6b05-4107-81bc-ccc019119896.jpg
- [L450] (1143, 138) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_75_75850387-e68b-408d-b3e6-fbc60da34914.jpg
- [L505] (841, 321) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_3c_3c8376dd-dc71-4548-b91f-33113d0481c3.jpg
- [L506] (841, 321) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_0e_0eea219f-4163-4395-93f1-7a83029068ee.jpg
- [L507] (823, 321) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_e3_e3ef1420-ad99-441c-a1f5-1f631cd11e4c.jpg
- [L508] (823, 321) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_8e_8e81f3c5-22ad-4175-824d-eb56d1c54524.jpg
- [L509] (1305, 285) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_c4_c4438b4a-2b98-4fa1-95ba-7e4e923a9f91.jpg
- [L510] (811, 321) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_73_7332062e-38a1-41ff-8b6b-f1318a475d6a.jpg
- [L511] (811, 321) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_e1_e1952d14-a314-4f54-ab97-a5fa2fd47c10.jpg
- [L512] (1305, 285) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_e7_e75dba31-fc2e-4461-8408-50d12b890d6e.jpg
- [L513] (798, 321) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_b5_b5a47c78-0c4c-4cc4-be7a-761c06fd7bb0.jpg
- [L514] (792, 308) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_28_28a4a6e6-44e7-4034-9fd5-32d4aa970757.jpg
- [L515] (798, 321) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_9f_9fa58a6b-7428-4878-bace-90f4476ac555.jpg
- [L519] (1034, 308) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_67_673713f6-6f9d-421a-a47d-baeba9a3be09.jpg
- [L520] (1028, 316) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_cf_cf19a29f-5a15-4606-9e6c-4d8ec0859d55.jpg
- [L526] (901, 319) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_99_9950e4ba-1146-440b-9f19-0740417dbbd2.jpg
- [L528] (856, 308) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_79_796fec8d-6dee-4ad5-a1c5-bd76f193116c.jpg
Deck = City slides of 2022-11-15 (link in 3.2). Final plan of the future Mall: https://www.boston.gov/sites/default/files/file/2025/07/Kenmore%20Block_Brfng%202-Present_2025-07-10.pdf (READ; not to be built now).

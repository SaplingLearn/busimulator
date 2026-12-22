# Painted and set-in things: road markings, covers, drains, boxes, pads, tree pits

Study for the street builders. One kind of part over the whole map. Source tree read: `` at commit 9fd0854, not changed. Nothing was built, run or rendered: what is said about the present picture comes from reading code and data.

**Marks.** READ = a document says so (link in section 7). LOOK = seen in an openly published photo, for looking only, with its date. MAP = OpenStreetMap, live tiles fetched 22 Dec 2026 (lng -71.1262 to -71.0893, lat 42.3445 to 42.3560). CITY = City of Boston open data. CODE = read in the repo. ESTIMATE = my judgement. NOT RESOLVED = not known.

**Coordinates.** World metres as in `src/frame.js`: x east, z south. **Lettering.** Covers, tags and plaques really carry agency or maker letters: every one is "blank" here. Plain traffic words painted on the road (the word before a stop line, the word in a bus bay) are listed as "word slot, blank"; whether a plain traffic word may be drawn is for the orchestrator to decide.

**Colours.** Hex values are ESTIMATES for sunlit surfaces. Where a photo is named, pixels were sampled from a downscaled copy only to check the family of the colour; they are not calibrated.

## 0. The short version

1. **Nothing is set in the ground.** No manhole, drain, valve box, hand hole or tree grate is drawn anywhere. By the counts of the avenue's own rebuild there should be one manhole about every 21 m and one drain about every 60 m along each kerb. This is the largest gap for a player who looks at their feet.
2. **The ladder crossing is drawn too heavy.** Bars are 0.60 m wide with 0.60 m gaps. The city's sheet, and a 2025 photo at Granby St, show 0.305 m bars every 1.22 m between two 0.305 m rails.
3. **580 crossings are drawn as ladders, and at least 142 of them are wrong.** The map says 43 are two plain lines, 29 are bars without rails, 7 are bicycle crossings and 63 have no paint. For another 128 the map shows no crossing within 3 m (17 of those lie at the east edge, outside the tiles I read). Only 241 are confirmed ladders. Around Kenmore nearly all are two lines.
4. **There is green paint.** The code says "No green anywhere". Photos show it at University Rd (2019), Granby St (2025), the St Mary's box (2025), Packard's Corner (2017) and Beacon St at Park Drive (2022).
5. **The left edge line along the reservation is solid yellow**, on both sides of the BU Bridge, not dashed and not only in the west.
6. **No arrows, sharrows, stall marks, yield teeth, bus bays, hatching or wear exist.** The map gives turn lanes for 88 road pieces, so the arrows can be placed from data.

## 1. Line work and symbols

Colour of all white marks: fresh thermoplastic `#E8E8E4`, two years old `#D2D2CE`, worn `#B5B4B2` with asphalt showing through. Yellow: fresh `#E3B23A`, worn `#C9A860`. Thickness about 3 mm (ESTIMATE); no relief is needed, only a crisp edge.

### 1a. Lines

| Part | True size | Where and how often | Source |
|---|---|---|---|
| Lane line, dashed | 0.10 m wide, 3.05 m long, 6.10 m gap (period 9.15 m) | between lanes of one direction | READ A311; width 4 in general READ A302, A311; LOOK 4 (2025) shows long dashes |
| Lane line, solid part | same width, no gaps, last 15 to 30 m before a signal stop line | every signal approach with two or more lanes | READ A311; LOOK 7, 8 |
| Double yellow centre line | two 0.10 m lines, about 0.10 m apart | two-way streets that have lane marks | READ A311; LOOK 12 (Brookline Ave side, 2026). Gap ESTIMATE |
| Double yellow, short dashes | pairs about 0.6 m long, period about 1.5 m, lines about 0.25 m apart | Bay State Rd east of Granby St | LOOK 10 (2021); sizes ESTIMATE from the photo |
| Yellow edge line | 0.10 to 0.15 m, **solid** with a few short breaks, 0.3 to 0.5 m from the reservation kerb | Comm Ave, both carriageways: near Silber Way (2025), near Babcock St (2025), Amory to Babcock (2024) | LOOK 2, 4, 6. The repo survey says "dashed"; the photos do not |
| White edge or parking line | 0.10 m; the wider ones seen are about 0.15 | outer edge of the parking lane | READ A302; LOOK 2 |
| Bicycle lane lines | 0.15 m solid, each side of the lane; 1.52 m lane, parking lane 2.13 m or more | painted lanes, 9.1 km in the model | READ A701, A702; LOOK 11 |
| Dotted line through a mouth or bus stop | 0.15 m wide, 0.61 m long, 1.22 m gap | bicycle lane past side streets and bus stops | READ A707, A709; LOOK 8 (2019) |
| Stop line | 0.305 m deep at least, across the lanes of one approach, front edge **1.52 m or more** before the crosswalk | every signal and stop sign approach that has one | READ A306 to A309 |
| Parking stall, meter street | 0.10 m lines; stall 5.18 m long, 2.44 m deep; corner L with 0.91 m leg; T with 0.61 m arms; 3.05 m clear each side of a hydrant | metered kerbs | READ A302, A303 |
| Parking stall, as seen | thin full-depth cross lines from the kerb to the bicycle lane line | Comm Ave south side near Silber Way | LOOK 2 (2025) |
| Angle and 90 degree stalls | 2.74 m wide, 4.88 m deep, 0.61 m off the kerb | Deerfield St 70 m and Beacon St 348 m are "diagonal" | READ A304; MAP |
| Gore and buffer hatching | 0.20 m lines at 45 degrees, every 6.1 m in a bicycle buffer, every 3.05 m in a no-parking corner 6.1 m long | tapers, corners, island noses | READ A703, A714; LOOK 7 (island nose) |

### 1b. Crossings

| Part | True size | Where | Source |
|---|---|---|---|
| Ladder | two rails 0.305 m; 2.44 m clear between, so 3.05 m overall; bars 0.305 m every 1.22 m, bars parallel to the traffic | most of the avenue outside Kenmore: 236 in the map | READ A308; LOOK 5 (Granby St, 2025), 13 (Beacon St, 2022); MAP |
| Two lines | two 0.305 m lines, 2.44 m clear, nothing between | **nearly all of Kenmore and east of it** (x 830 to 1318; ladders only at (1204, 82) and (1305, 138)), St Mary's St, part of the southern side streets: 63 in the map | READ A309; MAP |
| Bars only | 0.305 m bars, 3.05 m long, 0.76 m gaps; or 0.61 m bars, 1.52 m gaps | 41 in the map: 28 on the Cambridge side, 13 on the Boston side, which are the small crossings of the cycle track | READ A306, A307; MAP |
| Crossing of the cycle track | about 2 m long, 3 white bars about 0.35 x 1.2 m, a row of 3 yield teeth before it, yellow pad at each side | at bus islands and corners west of x -110, for example (-120, -54), (-693, -116), (-919, -181) | LOOK 7 (2018); MAP; bar size ESTIMATE |
| Paver crossing | red pavers in running bond, `#9A5A4E` with some `#7C6A66`, a thin grey edge | St Mary's St (68, -16) and (87, -11) | MAP (paving stones, "lines"); LOOK 1 (2025, place matched by me) |
| Bicycle crossing | green blocks 0.61 m long, 1.22 m gaps, 1.52 m wide, white dotted edges 0.305 m | across side streets of the west end, for example (-1136, -183), (-687, -106), (-522, -80); Beacon at Park Drive | READ A711; LOOK 13; MAP ("dashes") |
| Track crossings of the reservation | paved surface, no bars | (-918, -163), (-692, -126), (88, 2), (212, 22), (305, 37), (557, 78) | MAP ("surface") |
| No paint | nothing | 93 in the map | MAP |

Raised crossings (3.05 m flat top at kerb height, ramps 2.3 m, ladder on top, white chevrons on the ramps: READ A723): MAP has them at (-905, -183), (-903, -180), (-888, -136), (-518, -76), and near the Carlton and Mountfort corner at (-306, 49), (-308, 60), (-313, 54).

### 1c. Symbols

| Part | True size | Where and how often | Source |
|---|---|---|---|
| Turn arrow | 2.44 m long; first one 7.6 m behind the stop line; then 9.75 m gap, then a word slot 2.44 m tall (blank), or a second arrow | one per lane with a turn. Painted area: straight 1.10 m2, left or right 1.47 m2, combined 2.61 m2 | READ A314, PWD 2026 |
| Arrow places on the avenue | | see list below | MAP |
| Left arrow between trolley rails | 1.22 m long, shaft 0.305 m, head 0.91 m, turned 60 degrees, fits 1.28 m between rails | where a turn lane lies on track | READ A310; whether one exists here NOT RESOLVED |
| Bicycle symbol, new | rider with helmet, wheels side by side across the lane, 1.83 m long, arrow 1.83 m long placed 1.83 m ahead; painted area of both 1.30 m2 | every 45.7 m, and 3 m past each side street | READ A710, PWD 2026; federal figure text (2009) for the three 1.83 m; LOOK 8, 11, 13 |
| Bicycle symbol, old | plain bicycle outline, no rider | St Mary's box | LOOK 1 |
| Shared lane mark | bicycle plus two chevrons; about 2.8 x 1.0 m (size ESTIMATE); painted area 1.02 m2; centre 3.96 m from the kerb beside parking, 1.22 m without | Bay State Rd 859 m, Babcock 918, Beacon 612, Naples Rd 838, St Paul 609, Ipswich 534, Carlton 234, Comm Ave 290 | READ A721, A722, PWD 2026; LOOK 12 (plain bicycle, 2026); MAP |
| Green lane | full lane width, 12.2 m long at each side of a junction, or continuous through a conflict area; newer `#5C9A48`, older bluish `#5E8C80` | University Rd continuous with dotted white edges (2019); Granby St (2025); Packard's (2017, old green) | READ A710; LOOK 5, 8, 9 |
| Bicycle box | 3.66 m deep across the lanes, 0.305 m lines, green field, one symbol per lane | St Mary's St westbound: worn bluish green | READ A712; LOOK 1 |
| Two-stage turn box | 3.05 x 1.98 m, green, bicycle plus turn arrow, white edge lines | Beacon St at Park Drive | READ A713; LOOK 13 (looks longer than wide) |
| Yield teeth, road | triangles 0.61 m wide, 0.91 m long, 0.305 m gaps, point at the driver, 6 to 15 m before a mid-block crossing | mid-block and unsignalised | READ A717, A719 |
| Yield teeth, cycle track | 0.305 m wide, 0.46 m long, 0.15 m gaps | before each walk crossing of the track | READ A718; LOOK 7 |
| Bus stop box | outline 0.305 m, parking lane wide, 27 m (near side), 21 to 27 m (far side), 30 to 37 m (mid-block); word slot 2.44 m from each end | painted ones only; the island bay at University Rd has a word slot in the lane and no outline | READ A707, A709; LOOK 7 |
| Speed hump | 3.66 m long, 0.076 m high, stops 0.305 m from each kerb, white V marks | not on bus routes, 45 to 75 m apart. MAP bumps: (591, 13), (1482, -161), (1546, -184) | READ A724, policy 2023; MAP |

**Turn arrows on and beside the avenue** (middle of the mapped road piece, lanes from left to right; arrows stand at its downstream end; MAP):

| x, z | lanes |
|---|---|
| -1392, -245 | (none), left |
| -924, -151 | left, none, none |
| -607, -124 | left, through, through + right |
| -348, -62 and -303, -54 | through, through, right, right |
| -268, -69 and -202, -57 | through x3, right, right |
| -276, -50 to -149, -48 (4 pieces) | through, through, right |
| 89, -11 | left, through, through |
| 1215, 92 | left, none, none |
| 1271, 129 to 1302, 129 | left, left, none, none |
| BU Bridge -275, -119 | through, right, right (toward the avenue) |
| Carlton St -156, -16 and -151, 28 | left, left, through + right |
| Essex St -285, -58 | left + through, through |
| Mountfort St -20, 143 | through, right |
| Beacon St 1214, 3 to 1289, -24 | left, none, none |

## 2. Things set in the ground

Iron colours: worn by wheels `#7B7A78` on the high points, `#4A4745` in the hollows; little used `#5E4B44`; fresh rust `#6E4A38`. Real covers sit in a dark ring gap 5 to 8 mm wide. All lettering blank.

| Part | True size | Look | Place | Source |
|---|---|---|---|---|
| Sewer or drain manhole, street | cover **0.651 m** round, frame ring 25 mm visible | raised diamonds 38 x 19 mm in rows, two smooth bars 0.47 x 0.09 m (blank), one pick hole in the centre | in the driving lanes, seldom in a wheel path; also under paint lines, which are cut by it | READ F1-D04, F1-D01; LOOK 2, 11 |
| Larger manhole | 0.756 m round | same diamonds | deep or large pipes | READ F1-D07 |
| Signal manhole | 0.699 m round | diamonds, smooth centre bar (blank), vent holes | near signalised corners | READ A40.2 |
| Round manhole, walk | 0.648 m | basket weave in 83 mm squares, ridges 11 mm | concrete and brick walks | READ F1-D05 |
| Square manhole, walk | 0.699 m square | basket weave in 116 mm squares | walks | READ F1-D10 |
| Collar round a cover | concrete or asphalt rectangle, about 1.2 to 1.5 m wide, longer than wide | pale `#A8A29E` against `#6F7074`, straight sawn edges, slightly rough | seen on the avenue near Silber Way | LOOK 2 (2025); size ESTIMATE |
| Rectangular vault cover | about 0.6 x 1.2 m, two leaves | fine tread, `#6D7075` | in the parking lane 0.4 m off the kerb, Kenmore south side | LOOK 11 (2016); size and owner ESTIMATE |
| **Drain grate** | grate **0.699 m square**, frame 0.778 m; 3 rows of 9 slots, each about 32 x 190 mm | slots run **square to the kerb**; black below, leaves and grit caught on top | frame tight against the granite kerb, in the gutter; about 1 per 60 m of kerb; one just uphill of each crossing (last part ESTIMATE) | READ F1-D09, F1-D08, B-01a |
| Drain plaque | 0.20 x 0.36 m | flat plate, blank | in the walk behind the drain | READ F1-D23 |
| Kerb inlet mouth | 0.61 x 0.076 m opening in a 1.83 m stone | black slot | at drains with an inlet stone | READ, see `surfaces.md` |
| Large gate cover | 0.400 x 0.451 m | diamond field with a smooth raised cross (blank), two half-round pick holes | street, large water gates | READ F1-D19 |
| Street valve box | **0.184 m round** in a 0.216 m tube | plain lid, often a little low, asphalt lip round it | one between each hydrant and the main; two to four in a loose group at each junction | READ F2-10, A-07a; group ESTIMATE |
| Service box, street | 0.149 m round | plain lid | opposite buildings | READ F2-09 |
| Kerb box, walk | **0.100 m round** | plain lid with a small slot | in the walk near the kerb, about one per building | READ F2-08; count ESTIMATE |
| Gas valve box | about 0.13 to 0.18 m, round | plain lid | streets and walks | ESTIMATE. The owner's drawing was not found |
| Hand hole, iron | 0.305 x 0.61 m | square tread or diamonds, blank | walk beside signals and lamps, long side along the kerb | READ A8.1 |
| Hand hole, polymer | 0.445 x 0.775 m, frame 0.502 x 0.832 m | concrete grey `#A9A8A2`, fine pebble tread, two bolts, two lift slots, rounded corners | walk at signal corners, one per corner | READ A8.2; one per corner ESTIMATE |
| Platform hand hole | about 0.45 m square | rust brown, ladder-shaped centre | asphalt platform at Blandford St | LOOK 3 (2024) |
| Old iron cover in the ballast | round, brick-shaped raised blocks, vent holes, tall flanged frame standing proud | `#5C5048`, rusty rim, faded pink paint | reservation near Babcock St | LOOK 14 (2021), blank |
| Hydrant | centre 0.46 m behind the kerb face | see `poles_signs.md` | 203 on the city list inside the map | READ A-07a; CITY |
| Detector loop | saw cuts 16 mm wide filled with black sealer, loops 1.5 m long, 3 m apart, corners cut at 45 degrees, a lead line to the hand hole | `#26272A` thin lines | before signal stop lines | READ A12.4, A11.1; which junctions still have them NOT RESOLVED |
| Utility patch | rectangle with sawn edges, 0.30 m wider than the trench each side | newer dark `#3E3F41`, older pale | everywhere; see `surfaces.md` | READ A37.3 |
| Patch tag | small coloured plastic disc in the patch, about 40 to 60 mm | mostly green, blank | temporary patches only | READ city road repair page; size ESTIMATE |
| Locate paint | sprayed line 40 to 60 mm wide with soft edges, short dashes and arrows | orange `#CF9F4A`, blue `#6F93B0` seen; yellow, red, green, white, pink also used | across the kerb, brick band and walk; a few places at a time, never everywhere | LOOK 7 (2018): orange across kerb and walk, blue on concrete; orange = communications READ; the other meanings are general knowledge, not checked |
| Survey pin | nail with a washer, about 40 mm, or a drill hole with a cross cut in a kerb stone | steel `#9A9C9E`, pink or orange paint ring | rare, one per junction at most | ESTIMATE, none seen |

### Tactile pads

| Part | True size | Colour | Source |
|---|---|---|---|
| Pad | 0.61 m deep, full ramp width (1.83 m usual, 1.22 m least), concrete border up to 50 mm | **yellow** `#F2B01E` outside historic districts, weathered `#CFAE69`; brick red `#BA481B` only inside them | READ PWD 2026, R.5 |
| Domes | 23 mm wide, 5 mm high, 41 to 61 mm apart, square grid | lit side lighter, foot darker | READ R.5 |
| Seen | yellow at University Rd track crossing (2018), Granby St (2025, about 3 m wide), Beacon at Park Drive (2022). Red east of Kenmore (repo survey, 2026) | | LOOK 5, 7, 13; repo survey |
| Where | kerbs with a pad in the map: lowered 353, flush 86; without: lowered 95, flush 27 | also at crossings without a signal | MAP |

### Tree pits and grates

| Part | True size | Place | Source |
|---|---|---|---|
| Open pit | 1.22 x 1.83 m, long side along the kerb, against the granite; 75 mm bark mulch `#5A4738`; 1.52 m walk left clear. A second city sheet (S.6) is for 0.91 x 2.44 m; I know its title only | street trees, every 8 to 9 m in the brick band | READ PWD S.5; survey |
| Iron grate, square with rings | about 1.2 m square frame, slots in circles round the trunk | Kenmore, south side brick band | LOOK 11 (2016); size ESTIMATE |
| Iron grate, straight slots | about 1.2 m wide, rust brown `#5F4538`, flush with the concrete | north walk at University Rd | LOOK 7 (2018); size ESTIMATE |

## 3. How many, and a rule for placing them

The only hard count is for the rebuilt avenue west of the bridge: **70 drains, 50 manholes, 929 m2 of markings in 1,042 m** (READ, BU Today 2019, in the repo survey). That is one manhole per 21 m of avenue, and one drain per 15 m of avenue, which over its four kerb lines is one per 60 m of kerb.

| Part | Avenue | Side streets | Whole map, about | Source |
|---|---|---|---|---|
| Manholes | 1 per 21 m | 1 per 30 m | 1,400 to 1,900 | avenue READ; rest ESTIMATE |
| Drains | 1 per 60 m per kerb | same, in pairs | 1,300 | same |
| Valve boxes, street | 3 per junction + 1 per hydrant | same | 1,500 | ESTIMATE |
| Kerb boxes | 1 per building front | same | 1,000 or more | ESTIMATE |
| Hand holes | 1 per signal corner, 1 per 2 lamps | 1 per 3 lamps | 600 | ESTIMATE |

Base: 39.7 km of ground-level streets without motorway, trunk and service roads (computed from `ground.json`).

Rules (ESTIMATE unless marked): place by a fixed seed along each street, never by random call at run time. Manholes 0.3 to 1.0 m off the lane middle, two services on two lines. Keep every cover out of the ladder's rails, or let the paint be cut by the cover, as in LOOK 11. A drain's back edge touches the kerb (READ). Turn the whole casting with the street, except round ones, whose diamonds can lie at any angle. Every casting goes 0 to 10 mm below the asphalt with a darker lip 30 to 80 mm wide.

## 4. How it should look at four distances

| Part | 0.5 m (looking down) | 2 m | 10 m | 50 m |
|---|---|---|---|---|
| White or yellow line | hard edge, 2 to 3 mm of thickness as a thin shadow line, pits and tiny black chips, cracks of the asphalt run through it | edge slightly ragged, tyre grey on the wheel path | clean line, tone uneven along its length | one thin pale line; dashes still separate |
| Ladder bar | grey tyre bands, chips lost at the corners, missing pieces where wheels cross | the two wheel bands read clearly | a row of even bars, rails visible | a pale band with a light flicker of bars; must not shimmer |
| Arrow, bicycle, sharrow | edges as lines; joints between pieces of thermoplastic | full shape seen, stretched along the road | reads as the right sign because it is foreshortened to normal | a pale smudge; drop at 80 to 100 m |
| Green field | asphalt grain shows through, scrapes to grey | patches of two greens | flat green with worn wheel paths | a green patch |
| Manhole | every diamond has a lit and a dark side, black ring gap, pick hole, grit in the ring | pattern reads as rows; ring gap still dark | a plain grey-brown oval with a dark rim | a darker dot; drop at about 60 m |
| Drain | black depth behind iron bars, leaf litter, wet grit | slots clear and square to the kerb | dark square at the kerb | gone, or a dark tick; drop at 60 m |
| Valve box, kerb box | small lid in a sunk ring | small dark disc | a dot | not drawn; drop at 20 m |
| Hand hole | bolts, lift slots, seam to the concrete | a grey rectangle with a dark joint | faint rectangle | not drawn |
| Tactile pad | round domes with highlights and dirt between | dome grid readable | flat yellow with a fine texture | a yellow bar, still visible |
| Tree pit, grate | mulch bits or iron slots, trunk flare | edge and slots clear | brown rectangle | faint |
| Locate paint, patch tag | soft spray dots, small disc | line, dot | faint | not drawn |

**Wear.** The city's paint must keep 90% of its area after one year, 80% after two, 60% after three (READ, PWD 2026). So: most marks 80 to 90% whole, some at 60%, and a few new ones; the loss lies in the two wheel paths and at ends, not evenly. LOOK 2 shows a bright line and a grey worn one side by side.

**How to build it** (advice, ESTIMATE; the budget itself is in `code_drawing.md`): keep lines, bars and symbols as flat triangles in the present batch; put wear, chips and tyre grey in the ground shader. A cover needs a disc or square of 2 to 16 triangles with the pattern drawn in the shader from its own local position, faded out before it shimmers; no relief geometry. Domes likewise.

## 5. What the present code draws, and what is wrong

All paths under ``.

| Thing | Where | Now | Should be |
|---|---|---|---|
| Ladder bars | `src/markings.js:99`, `:236` to `:240` | bars 0.60, gaps 0.60 | bars 0.305, gaps 0.915 (period 1.22) |
| Crossing style | `src/markings.js:223` to `:241` | one style for all but St Mary's (5) and the Kenmore box (24) | five styles: ladder, two lines, bars only, bicycle blocks, none |
| Style is lost in the data | `tools/fetch_ground.mjs:578`, `tools/bake_roadnet.mjs:1384` | a crossing keeps kind and width only | carry `crossing:markings`, `surface`, `tactile_paving`, `traffic_calming` |
| Crossings with no basis | `tools/bake_roadnet.mjs:2055` to `:2058` make crossings where a walk meets a lane | of 580 ladders, 128 have no mapped crossing within 3 m (17 of them outside my tiles), 63 are tagged unpainted, for example (-889, 50), (-163, -153), (310, 231), (1267, -27) | leave unpainted unless the map says otherwise |
| Crossing width | default 3 m, `tools/bake_roadnet.mjs:1384`; 109 are 2.5 m wide | | 3.05 m |
| Paver crossing | `src/markings.js:229` to `:235` | 0.5 m stripes in two reds | running bond pavers |
| Stop line depth | `src/markings.js:98` | 0.45 m | 0.305 m; 0.45 is allowed but not the drawn standard |
| Stop line setback | `tools/bake_roadnet.mjs:2284` keeps 1.0 m; drawn 0.1 m further on at `src/markings.js:214` | of 350 stop lines with a crossing ahead the middle gap is 1.1 m; 21 are under 0.3 m or lie on the crossing (computed along the lane's direction), for example (-148, -14), (-151, -13), (1216, -1), (1068, 508), (1306, -20) | 1.52 m or more |
| Lane dash | `src/markings.js:96`, `:189` | 3 m line, 9 m gap, to the stop line | 3.05 and 6.10 m; solid for the last 15 to 30 m |
| Centre line | `src/markings.js:195` | one yellow line | two |
| Yellow edge line | `src/markings.js:97`, `:208` | dashed 3 and 6 m, west of the bridge only | solid, both sides of the bridge |
| Line widths | `src/markings.js:89` | 0.12 m for all | 0.10 lanes, 0.15 bicycle lanes |
| Bicycle symbol | `src/markings.js:91`, `:161`, `:451` | plain bicycle 1.1 x 1.6 m, no arrow, every 40 m | rider and arrow, 1.83 + 1.83 + 1.83 m, every 45.7 m and after each side street |
| Green | `src/markings.js:23` "No green anywhere" | none | see 1c |
| Tactile pad | `src/markings.js:65`, `:101`, `:243` to `:247` | flat brick red, 1.2 m wide, signalised crossings only | yellow by default, full ramp width, domes, at every ramp the map marks |
| Tree pit | `src/markings.js:118`, `:348` | 1.2 x 1.2 m, one block only (chainage 780 to 872) | 1.22 x 1.83 m, all street trees in paving |
| Hydrant valve | `src/street-furniture-place.js:54`, `:67` | hydrants alone | a valve box in the road straight out from each |
| Grade crossing | `src/transit.js:104` to `:108` | no tactile strip | see section 6, item 6 |
| Missing altogether | no match in `src` or `tools` | manholes, drains, valve boxes, hand holes, grates, plaques, loops, tags, locate paint, arrows, sharrows, stall marks, bus boxes, yield teeth, hatching, bicycle boxes, hump and raised-crossing marks, wear | sections 1 and 2 |

Turn lanes are already read in the bake (`tools/bake_roadnet.mjs:1766`) but not written out, so the renderer cannot place arrows.

## 6. NOT RESOLVED

1. Where each real manhole, drain and valve box stands. No open list was found (the city portal has none; the map has one manhole in the area).
2. Tactile colour at each BU corner. Yellow is seen at four places; red comes from the survey east of Kenmore.
3. White edge lines on the St Mary's paver crossing: map and survey say yes, the 2025 photo shows only a thin grey edge.
4. Which sharrows, boxes and green areas were repainted or removed since the photo dates; Packard's green is from 2017, University Rd from 2019.
5. Extent of the short-dash double yellow on Bay State Rd, and whether it is still there (photo 2021).
6. Tactile strips at the reservation crossings: the repo survey reads "none", the map says yes at (-1142, -199), (-692, -126), (-669, -122), (-152, -38), (88, 2), (557, 78), (580, 82).
7. Gas, electric and telephone cover designs and sizes.
8. The Brookline side (south of the avenue west of St Mary's St) and the Cambridge side have their own castings and paint rules; not studied.
9. Exact outline of the federal bicycle and shared lane symbols: the federal site refused the connection. Build from the city sheets.
10. Which junctions still have loop cuts in the asphalt.
11. How many crossings tagged only "yes" (66) are ladders.

## 7. Sources

**City sheets (READ).** Index: https://www.boston.gov/departments/transportation/traffic-engineering-design-guidelines-and-standards . Sheets A302, A303, A304, A306 to A311, A314, A701 to A724, A8.1, A8.2, A11.1, A12.4, A37.3, A40.2. Example: https://www.boston.gov/sites/default/files/file/document_files/2017/03/a308_special_emphasis_crosswalks.pdf . All addresses: `(working data, not kept)`.
**PWD 2026 (READ).** https://www.boston.gov/sites/default/files/file/2026/12/2026-12-7-PWD%20Special%20Provisions.pdf . R.5: https://www.boston.gov/sites/default/files/file/2026/11/R.5%20-%20PEDESTRIAN%20RAMP%20-%20DETECTABLE%20WARNING%20PANEL.pdf . S.5 tree pit: https://www.boston.gov/sites/default/files/embed/s/s.5_-_sidewalk_-_tree_pit_4x6.pdf
**Road repair tags (READ).** https://www.boston.gov/departments/public-works/accountability-and-road-repair
**Water and sewer castings (READ).** Index: https://www.bwsc.org/builders-contractors/bwsc-regulations-requirements/engineering-standard-details (F1-D01 to F1-D23, F2-08 to F2-10, B-01a, A-07a).
**Bicycle symbol text (READ through a search summary only).** https://mutcd.fhwa.dot.gov/htm/2009r1r2/part9/fig9c_03_longdesc.htm . Orange for communications: https://outreach.ngridsafety.com/wp-content/uploads/2024/08/14870_ngrid_dp_email_0724.pdf
**CITY.** Hydrants: https://data.boston.gov/dataset/fire-hydrants . **MAP.** https://www.openstreetmap.org

**Photos (LOOK), all on commons.wikimedia.org/wiki/File:**

| No. | File | Date |
|---|---|---|
| 1 | Boston_University_shuttle_on_Commonwealth_Avenue_December_2025.jpg | 2025-12-01 |
| 2 | Boston_University_Shuttle_on_Commonwealth_Avenue_June_2025.jpg | 2025-06-21 |
| 3 | Outbound_train_at_Blandford_Street_station,_September_2024.JPG | 2024-09 |
| 4 | MBTA_Green_Line_Pride_train_near_Babcock_Street_June_2025.jpg | 2025-06-21 |
| 5 | Boston_University_Center_for_Computing_and_Data_Sciences_June_2025_2.jpg | 2025-06-21 |
| 6 | Outbound_Green_Line_B_train_between_Amory_Street_and_Babcock_Street_2.jpg | 2024-08-30 |
| 7 | Bus_boarding_island_at_University_Road,_December_2018.JPG | 2018-12-29 |
| 8 | MBTA_route_CT2_bus_approaching_University_Road,_July_2019.JPG | 2019-07-24 |
| 9 | MBTA_route_57_bus_at_Packard%27s_Corner,_April_2017.JPG | 2017-04-02 |
| 10 | Bay_State_Road_east_of_Granby_Street,_July_2021.jpg | 2021-07-06 |
| 11 | Kenmore_Square_(26110575383).jpg and Kenmore_Square_(26688050696).jpg | 2016-04-18 |
| 12 | MBTA_route_8_bus_and_new_Citgo_sign_frame_September_2026.jpg | 2026-09-07 |
| 13 | Beacon_Street_and_Park.jpg | 2022-10-27 |
| 14 | BERy_manhole_cover_at_Babcock_Street_station,_December_2021.JPG | 2021-12-26 |

Working files: `(working data, not kept)` (`map2.py`, `map3.py`, `map4.py`, `X.json` with every mapped crossing in world metres and its tags, `hydrants_xz.json`).

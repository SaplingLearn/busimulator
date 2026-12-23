# Bay State Road, Back Street, the alleys, Granby, Silber Way, Deerfield, Raleigh

Study for the street builders. One stretch: world x -165..1200, z -175..120, from the private west part of Bay State Road to Charlesgate. Written 2026-12-22. The worktree was read, not changed.

**Marks.** READ = a document or public data says so. CITY = City of Boston open data (a READ source, public domain dedication). LOOK = seen in a photo (code in brackets, list with date and link at the end). MAP = OpenStreetMap, read 2026-12-22. ESTIMATE = my judgement. NOT RESOLVED = not settled, do not guess.
**Places.** `(x, z) [lng, lat]`; x east, z south, world metres of `src/frame.js`.
**All placed objects** are in `studies/baystate_placed.json` beside this file, in both frames: 116 lamps, 21 hydrants, 170 trees and pits, 41 pay kiosks, 30 ramps, 221 sign posts with plate codes and sizes, 34 kerb lines, 28 sidewalk polygons, 40 crossing lines, 289 old meter posts, 209 map points. The lamps, kiosks, ramps and trees are also printed in the appendix.
**Colours** are ESTIMATES by eye, for flat game colours. **Lettering:** pay-by-phone plates, banners, plaques, kiosks and wall paint are **blank** on anything we build.
Neighbours: Comm Ave mouths of Granby and Silber Way are in `central.md`; Deerfield, Raleigh and the Beacon end in `kenmore.md`; the parkway side of the Back Street wall and the footbridge in `river.md`. The old name of Silber Way is Sherborn Street: it is one street, not two (MAP `old_name`, and the CITY tables still use the old name).

## 0. Read this first

1. **Every street here except Back Street is 1.2 to 2.4 times as wide as the model draws it.** Bay State Road is 11.0 m kerb to kerb, the model has 5.3. The missing width is two rows of parked cars. The model's walk, lamps, bins and hydrants stand where cars park.
2. **Bay State Road has a bicycle lane against the traffic, on the SOUTH side, behind a double yellow line of short paired dashes.** Cars run west in one lane. The model has the bicycle lane on the north side, running west. The yellow dashes were still there on 2026-11-04 (LOOK [BS807]); this answers open item 5 of `markings_covers.md`.
3. **There is no traffic signal at Bay State Road and Silber Way.** It is an all-way STOP. So is Bay State Road and Deerfield. The model has a signal with 3 vehicle heads and 8 walker heads at the first, and free-running Bay State traffic at the second.
4. **It is the leafiest street in the game and the model gives it 5 trees.** The City lists 107 and one empty pit on Bay State Road alone, sweetgums up to 31 inches thick, touching over the road.
5. **The map centre line is not the middle of the road.** The true middle lies 3 m north of it west of Granby, 0.9 m north just east of Granby, on it at x 700 to 740, 0.9 m south at x 980, 2 m south at x 1060 to 1080 (CITY kerbs). Widening the ribbon alone will put one kerb wrong; draw from the kerb lines in the data file.
6. **The kerb is granite everywhere,** upright, 0.08 to 0.18 m high (CITY). The walks are concrete on Bay State Road, brick on Silber Way north of it and in part south of it, brick on the east side of upper Granby.

## 1. Widths, kerb to kerb

Real = perpendicular cuts through the CITY kerb lines. Walk = CITY inventory of August 2011 and cuts through its polygons. Reveal = height of the kerb face. Score = CITY walk condition out of 100 in 2011. Model = `w` in `public/data/ground.json` (road number); every model walk is 2.4 m (`src/ground.js:90`).

| Street and block | Real | Model | Walks | Surface | Reveal, score |
|---|---|---|---|---|---|
| Bay State, loop west of Granby, x 287 to 323 | **13.3 to 13.6** | 8.6 (352) | N 2.5, S 5.7 to 7.4 | paving stones both sides (MAP) | 0.14 to 0.18 |
| at the Granby junction, x 343 | 12.9 | | | | |
| Bay State, Granby to Silber, x 362 to 561 | **10.8 to 11.0** | 5.3 (75) | 3.5 listed both sides; N opens to 5.6 at stoops and front beds | concrete | 0.13 N, 0.13 S; 96 |
| Bay State, Silber to Deerfield, x 600 to 740 | **10.8 to 11.1** | 5.3 (584) | N 3.5, S 3.4 | concrete | 0.10 N, 0.13 S; 96 |
| same, x 760 to 799 | **11.5 to 11.8** | 5.3 | S 2.5, with a 0.45 m band between kerb and walk | concrete | |
| Bay State, Deerfield to Raleigh, x 839 to 979 | **10.9 to 11.1** | 5.3 | N 3.6 to 3.8, S 3.5 to 3.9 | concrete | 0.15 both; 97 |
| Bay State, Raleigh to Charlesgate, x 1038 to 1118 | **11.0 to 11.2** | 5.3 (700, 695) | N 3.5 to 3.9, S 3.4 to 3.8 | N concrete; S concrete with a brick strip | **0.08 N**, 0.13 S; 96, 93 |
| Back Street | **4.9** (MAP); parapet about 2.9 m north of the map line at x 355 to 444 | 4.9 (137, 250) | none, except S side x 819 to 1001: 0.9 m concrete, kerb 3.3 to 3.8 m from the map line | asphalt | 0.15 |
| Granby, Bay State to Back St | **11.9 to 12.7** | 5.0, drawn as an alley (304) | E 3.0 to 3.6, W 2.7 to 3.0 | E brick; W brick strip then concrete (LOOK) | 0.15 E, 0.18 W |
| Granby, Comm Ave to Bay State | **12.0 to 12.9** | 8.6 (73) | E 3.0 to 3.2, W 2.9 to 3.4 | concrete | 0.15; 92 E, 99 W |
| Silber, Bay State to Back St | **12.0 to 12.1** | 8.6 (68) | 3.0 both | **brick both** | 0.15; E 93, **W 72.5** |
| Silber, Comm Ave to Bay State | **12.0 to 12.2** | 8.6 (129) | W 2.9; E 2.9 to 3.4 | W concrete; E concrete z -29 to 9, brick z 15 to 58 | 0.14 to 0.15; W 97, **E 84.8** |
| Deerfield, Bay State to Back St | **10.5 to 11.2** | 8.6 (907) | W 2.3, E 2.4 | concrete | 0.14 to 0.15 |
| Deerfield, Comm Ave to Bay State | **12.1 to 12.6** | 8.6 (798, 799) | W 2.4, E 2.9 | W concrete, E concrete with brick | 0.15 |
| Raleigh, Bay State to Back St | **7.8 to 8.1** | 5.3 (289) | 2.0 both | concrete | 0.15; 90 |
| Raleigh, Beacon to Bay State | **7.9 to 8.1** | 5.3 (114) | 2.0 both | see section 7 | 0.13; **E 70** |
| Alley 911, Alley 902 | 3.6 (map default, no survey) | 3.6 (87, 111) | none | asphalt (MAP) | NOT RESOLVED |
| Private west part of Bay State, x -151 to 75 | **3.0 to 4.0** between kerbs | 4.0 (47, 770) | N 2, S 2 (ESTIMATE from MAP) | N brick, S paving stones (MAP) | low granite |
| same, x 80 to 230 | **4.4 to 4.8**, opening to 7.4 with a parking shoulder on the N side from x 180 | 4.0 (769) | S | paving stones, then concrete from x 110 (MAP) | |

MAP `width` tags of 16.5 m (Silber, Bay State) and 18.3 m (Granby) are house line to house line, not the road.

**What to paint across Bay State Road** (Granby to Charlesgate; total from CITY, the split is ESTIMATE from the proportions in [W1] and [BS807]):

| From the north kerb | Width |
|---|---|
| parked cars facing west | 2.2 |
| westbound car lane, shared-lane bicycle marks in it | 4.4 |
| double yellow, short dashes: two lines 0.10 wide, 0.25 apart, dash 0.6 m, repeat 1.5 m | 0.35 |
| **eastbound bicycle lane,** black asphalt, plain white bicycle | 1.9 |
| solid white line, 0.10 | 0.1 |
| parked cars, also facing west | 2.1 |

Stalls: the old meter posts stood **6.1 m apart on the south kerb and 6.8 m on the north** (CITY, 72 and 109 posts, middle values). Use that spacing for the T marks and the parked cars.
Next to a hydrant the clear space is boxed with white lines, a cross-line and one diagonal, bars about 0.15 to 0.3 m wide, at (1088, 0) [-71.094260, 42.350000] (LOOK [BS821] 2026-11-04). T marks elsewhere are worn but present: white scraps near (459, -57) [-71.101914, 42.350513] and (508, -50) [-71.101319, 42.350450] (LOOK [BS186] [BS236]).
**Contraflow lane is fully green** only near the junctions: Deerfield ([DE71] 2025-10-02), Raleigh ([BS761] [RA64] 2026-04-10), the Granby end by (350, -66) [-71.103245, 42.350594] ([BS71] 2024-03-15), Charlesgate (2023, `kenmore.md`). Green is cut by white-edged gaps where cars cross.

## 2. What is the same all along Bay State Road

- **Rule of the street** (READ, district standards [D1]): in public walks "granite and brick are preferable"; private paths of scored concrete or brick, never asphalt; iron fences kept, wood and closed fences not allowed; cast metal, stone and plain wood for bins and benches. So: iron, granite, brick on the street front; no plastic, no timber fence there.
- **Walk section, kerb to house** (LOOK, all blocks): granite kerb 0.15 to 0.18 wide, pale grey, some stones brown; an open dark gap 10 to 20 mm behind it with weeds in places; concrete panels about 1.5 m square, **two panels across** with one long joint in the middle; then a **low granite edge stone 0.15 m high and 0.15 to 0.2 m wide** round each front bed; ivy, mulch or lawn; the stoop.
- The front beds are 2 to 4 m deep and sit in the public view, not behind a wall. The edging breaks at every stoop path. This broken line of low stones is the thing that tells you which street you are on (LOOK [BS126] [BS224] [BS297] [BS484]).
- **Panels are a patchwork:** old ones grey-buff with stones showing `#A79F91`, stained brown by leaves and roots `#9A7B57`, and single new ones almost white `#D8D6CF`, 1.5 to 3 m long, most often round pits, lamps and kerb stones (LOOK [BS126] [BS222] [BS236] [BS578] [BS821]).
- **Paint for buried pipes:** pink, red and orange arrows and figures 0.2 to 0.6 m long on the walk every 10 to 30 m, all blocks, November 2026 (LOOK [BS84] [BS236] [BS484] [BS714]). A few yellow and white ones by the kerb.
- **Covers in the walk** (LOOK; places from the photo, about 3 m sure): round manhole cover with a cross-hatched face at (925, -7) [-71.096244, 42.350062]; a **round open grate** at (984, -1) [-71.095526, 42.350009] with a small round cap beside it; three small round caps in a row by the kerb at (518, -40) [-71.101197, 42.350360]; small round cap at (459, -58) [-71.101914, 42.350522]; square slotted plate at (495, -53) [-71.101476, 42.350477]; round cover and a flat steel plate at (909, -8) [-71.096439, 42.350071]; big rounded-corner hand-hole lid, a small square valve hole and two caps at (1035, 1) [-71.094905, 42.349991]; round cap in a broken square at (1016, 0) [-71.095136, 42.350000].
- **Covers in the road:** oblong brick-red cast cover with a rough black patch in the bicycle lane, near (425, -52) [-71.102328, 42.350468] ([W1] 2021); round rust-brown manhole cover in the car lane near (650, -27) [-71.099590, 42.350243] ([W2] 2021); rusty oblong cast lid about 0.6 x 0.4 m at (814, -14) [-71.097594, 42.350126] with orange paint ([BS547] 2026-03-13); open grates in the south gutter near (699, -17) [-71.098994, 42.350153] ([BS427]) and (1051, 12) [-71.094711, 42.349892] ([BS780]).
- **Road surface:** old, grey `#77766F`, long black crack seals, one lengthwise seam, darker patches in the bicycle lane; brown leaf litter fills the outer 0.5 to 1 m of both gutters in November (LOOK [W1] [BS509] [BS677] [BS714]).
- **Tree pits:** open, dark mulch, flush or mounded 0.1 to 0.2 m round the trunk, 1.2 to 1.5 m along the kerb by 0.9 to 1.5 m, no edging, no railing; big sweetgum roots fill the pit and lift the panels (LOOK [BS297] [BS158] [BS638]). A new tree carries a green water bag about 0.7 m high at (786, -8) [-71.097941, 42.350072] ([BS515] 2026-11-05).
- **Parking posts.** Square galvanised steel tube with a hole every 25 mm, 0.05 m, up to 3 m tall. On it: blue pay plate, or green-and-white time plate 0.30 x 0.46 m over a black-and-white plate 0.30 x 0.46 m (blank). Every 25 to 45 m on each side, turned to face along the street (CITY, LOOK). A few resident plates hang on older round dark pipe posts ([BS645]). Beside each blue plate stands a **pay kiosk:** black, 1.5 to 1.6 m tall, head 0.2 x 0.25 x 0.5 m with a sloped top on a 0.1 m tube, a small white triangle on the shoulder (LOOK [BS84] [BS297]; sizes ESTIMATE). 26 on this street, see A2.
- **Sawn-off meters:** a few grey tube stubs stand where the old single meters were: (753, -24) [-71.098338, 42.350216], (1071, 2) [-71.094467, 42.349982] (LOOK [BS484] [BS800]). Grey twin-head meters are seen in the 2021 pictures at (780, -21) in September 2025 and on the west walk of Raleigh in April 2026 ([BS509] [RA99]). The November 2026 pictures show kiosks in their place. Do not build them.
- **Lamps: 26, alternating sides,** 35 to 45 m apart, each about 0.6 m behind the kerb (CITY). Three kinds of post, mixed along the street: AGG = round or many-sided tapered post of speckled aggregate concrete `#8F867A`, 0.3 m at the foot, no base; STEEL-BOX = pale grey eight-sided steel `#C9CCD0`, 0.2 m, on a flared collar on a **louvred square steel box 0.55 x 0.55 x 1.0 to 1.1 m**; STEEL-FOOT = same post on a flared eight-sided foot. All have one thin curved arm of about 2 m and a small flat head over the road (LOOK [BS143] [BS222] [BS391] [BS434] [BS509] [BS638] [BS720] [RA35]). Height about 8 m ESTIMATE.
- **Hydrants: 10,** nine on the north kerb. Black barrel, yellow bonnet, 0.8 to 0.9 m (LOOK [BS186] [BS655] [SI10]): (317.5, -61.8) S [-71.103636, 42.350556]; N: (453.4, -60.5) [-71.101983, 42.350544]; (518.9, -52.0) [-71.101186, 42.350468]; (653.1, -34.7) [-71.099553, 42.350312]; (723.2, -27.6) [-71.098700, 42.350248]; (832.0, -15.9) [-71.097376, 42.350143]; (922.0, -8.6) [-71.096280, 42.350077]; (991.8, -2.1) [-71.095431, 42.350019]; (1085.9, 0.6) [-71.094286, 42.349995]; (1167.4, -2.7) [-71.093294, 42.350024] (CITY).
- **No bus stop, no transit pole, no overhead wire** on any street of this study (MAP; none seen).

## 3. Bay State Road, block by block

### 3.1 The loop west of Granby, x 279 to 333

What makes it different: no cars parked, no paint, paved walks, a circle for turning. A quiet end, half campus.

- Two-way, no lane marks, no parking on either side (MAP 2026-07-30). One-way turning loop, 43 m around and about 14 m across, at (279, -92) [-71.104107, 42.350827]. Old maple alley on the south.
- **South:** 5.7 to 7.4 m wide, paving stones (MAP), five old Norway maples 15 to 17 inches at 5.3 m from the map line: (282.3, -82.3), (287.3, -78.7), (293.4, -74.5), (303.6, -68.9), (313.1, -65.6). Bicycle racks for 4 at (276, -86) [-71.104137, 42.350772], 7 at (290, -77) [-71.103973, 42.350695], 6 at (319, -64) [-71.103615, 42.350574] (MAP). Hydrant (317.5, -61.8). Bin (322, -59) [-71.103585, 42.350531]; letter box (326, -58) [-71.103538, 42.350519] (MAP).
- **North:** 2.5 m paving stones (MAP) under the Castle's stone retaining wall with a **stone balustrade,** red maple at (313.9, -76.2). Wall about 1.5 m to the rail ([W3] 2013, height ESTIMATE). Plaque at (325, -81) [-71.103543, 42.350725], blank.
- No-stopping plates 0.30 x 0.46 m at (278, -98), (290, -88), (321, -74) (CITY).
- STOP 30 inches wide at (320, -65) [-71.103603, 42.350584] facing the loop (CITY).

### 3.2 Granby junction

- Four ladder crossings (MAP), all with kerbs dropped: west arm (324, -69) [-71.103560, 42.350617]; east arm (344, -68) [-71.103316, 42.350611]; north arm (335, -78) [-71.103420, 42.350704]; south arm (332, -61) [-71.103458, 42.350546].
- **The ladder is open:** two rails 0.3 m, bars about 0.3 m wide with 0.9 m of road between, bars parallel to the wheels (LOOK [BS71] 2024-03-15). Not the dense zebra of the model.
- **North-east corner** (344, -75) [-71.103316, 42.350676]: wide fan of concrete slabs with joints running to the curve, granite kerb bent round, yellow pad about 0.6 x 1.2 m with domes, set back 0.3 m, galvanised square post with STOP, one-way, no-entry and bicycle plates; a white stop line lies about 1.2 m before the ladder on the east arm (LOOK [BS71] [BS84] 2026-11-10). MAP says no pads at the dropped kerbs here but "yes" on the crossings; the photos show one at the north-east corner and one at the north-west ([GR23] 2026-11-17). The two south corners: NOT RESOLVED; build pads there too (MAP crossing tag).
- STOP plates: 24 inches on the east arm (344, -75), 30 inches at (338, -57) [-71.103387, 42.350513], 30 inches at (320, -65) (CITY).
- Dark grey granite planter wall 0.5 to 0.7 m high turns the corner, brick inlay at the house door (LOOK [BS84]).

### 3.3 Granby to Silber Way, x 345 to 577: the row-house block

What makes it different: closed brownstone and brick fronts with stoops on both sides, front beds with granite edges, twin rows of sweetgums. No side opening on the north for 230 m.

| | North | South |
|---|---|---|
| Walk | 3.6 to 5.6 m, concrete | 3.5 to 3.8 m, concrete; new white panels round x 397 and 495 |
| House edge | stoops of 4 to 10 brown stone steps with black iron rails; **black iron fence about 1.2 m with tall cast gate posts** at x 432 to 465 ([BS158] [BS186]); low granite edges elsewhere | low granite edges; **open plaza of pale slabs, low dark granite planter walls and young trees** at x 345 to 365, black stair rail at (374, -56) ([BS97] 2026-11-12); **red brick bay with two timber benches** at (515, -37) [-71.101233, 42.350333] ([BS247] 2026-11-10) |
| Trees | 16: zelkova at x 351 and 362, lindens to x 410, then sweetgums 16 to 25 inches | 15: sweetgums 12 to 24 inches, a new swamp white oak at (347.2, -61.2), one **empty pit** at (486.1, -43.4) [-71.101584, 42.350391] |
| Lamps | (413.9, -64.7), (492.7, -54.2) STEEL-BOX; (533.4, -48.7) | (368.4, -59.1) AGG; (448.3, -48.1); (574.5, -31.1) |
| Hydrants | (453.4, -60.5), (518.9, -52.0) | none |
| Pay kiosks | x 357, 430, 471, 508, 572 | x 350, 397, 451, 495, 567 |

Between kerb and tree the strip is only the pit's width: no grass verge anywhere. Bicycles lean on the plate posts and trees ([BS158] 2026-11-12). Dark blue letter box with a round top (blank) beside the lamp at (415, -65) [-71.102449, 42.350585] ([BS143]).
Alley 911 runs behind the south row; Back Street behind the north row.

### 3.4 Silber Way junction

- **All-way STOP.** Plates 24 inches (30 at the south-west), each with a small red strip plate above or below it, and no-entry or one-way plates on the same post: SW (575, -32) [-71.100502, 42.350285]; SE (596, -29) [-71.100247, 42.350258]; NE (597, -41) [-71.100235, 42.350366]; NW (581, -47) [-71.100430, 42.350420]; and (591, -26) [-71.100308, 42.350231] facing north on the south arm (CITY, MAP `stop=all`; LOOK [BS326] 2023, still up [BS327] [BS332] 2026-11-05).
- Ring of four marked crossings, 14 to 15 m long (MAP "yes", CITY lines): west (578, -37) [-71.100464, 42.350336]; east (593, -35) [-71.100280, 42.350318]; north (587, -43) [-71.100353, 42.350390]; south (585, -30) [-71.100378, 42.350266]. Whether bars or two lines: not tagged; ladder is likely (ESTIMATE).
- Corners are mixed: SW and NW concrete ramps, 7.2% steep; SE concrete with brick; NE a full brick ramp, 7.1% (CITY 2008).
- The lawn at the south-east corner has black posts with a hanging chain ([BS326] 2023).

### 3.5 Silber Way to Deerfield, x 597 to 800

What makes it different: the south side opens. Lawn, high towers set back, low hedges, benches. The north side stays a row of houses but looser, with taller stone fronts.

| | North | South |
|---|---|---|
| Walk | 3.5 m, concrete, much cracked near x 610 to 640 | 3.4 m to x 740, then 2.5 m plus a kerb band; kerb stones patched with mortar at x 696 ([BS427]) |
| Edge | **green iron fence 1.5 m on a granite base** at x 598 to 630, turning into Silber Way ([BS346] [SI37]); granite edges round the beds, stoops, a **pale granite terrace with two stone benches** three low steps above the walk near (700, -36) [-71.098982, 42.350324] ([W6] 2023); **black iron fence 1.1 m with tall cone-shaped evergreens behind** at x 765 to 790 ([BS509] 2025, [DE23]) | lawn flush with the walk, x 600 to 625, with a **rust-brown steel abstract sculpture about 2 m** near (600, -10) [-71.100198, 42.350088] ([BS339] [SI77]); low **black posts about 0.9 m, 2.5 m apart, with one hanging chain** round the lawn x 665 to 700 ([W4] 2021); a pale standing stone about 2 m high in front of the clipped hedge near (653, -11) [-71.099554, 42.350099] ([W4]) |
| Furniture | none on the walk | **pair of blue-black compactor bins, 0.7 m wide and 1.3 m high each, about (643, -21) [-71.099676, 42.350189], in front of a red brick bay with benches** ([W2] 2021; today NOT RESOLVED); steel sculpture at (710, -34) N [-71.098859, 42.350310] (MAP) |
| Trees | 10: lindens 7 to 18 inches, a Norway maple, one basswood **38 inches** at (741.2, -26.1) [-71.098480, 42.350235] right on the kerb | 11: horsechestnuts at x 604 and 618, then young oaks, hackberries, red maple, elm, hophornbeam of 2 to 9 inches |
| Lamps | (617.1, -37.9) STEEL-BOX; (704.7, -28.6) AGG; (780.0, -20.5) STEEL-FOOT | (594.4, -28.5); (661.0, -21.2) STEEL-BOX; (741.5, -12.7) AGG |
| Hydrants | (653.1, -34.7), (723.2, -27.6) | none |
| Pay kiosks | x 598, 663, 712, 779 | x 602, 652, 712, 783 |

### 3.6 Deerfield junction

All-way STOP: (790, -26) [-71.097889, 42.350233]; (816, -18) [-71.097573, 42.350162]; (825, -4) [-71.097464, 42.350036]; (821, 0) [-71.097512, 42.350000] (CITY). MAP tags the south arm "minor", an error: the red strip plate is in the photos ([DE71] 2025-10-02).
Ladders: east (820, -11) [-71.097516, 42.350103]; north (808, -21) [-71.097670, 42.350190]; south (813, -4) [-71.097601, 42.350039]. **None on the west arm.** Green bicycle blocks through the junction ([DE71]). Dark green letter box with a round top on the north walk near (826, -17) [-71.097449, 42.350153], about 5 m sure ([DE71] 2026-11-05, [BS578] 2026-12-02).
South-east corner (822, 1) [-71.097500, 42.349991]: brick panel about 1.2 x 1 m let into the concrete, blue-grey checker-plate lid 0.7 x 0.5 m beside it, black fluted lamp post on a **tall square black cabinet 1.4 m** ([DE71]); behind it a flower bed with a round-cornered granite edge and low black iron posts, and a brick strip 0.6 m starts along the Deerfield kerb ([DE75] 2026-11-05).

### 3.7 Deerfield to Raleigh, x 822 to 996: the tunnel

What makes it different: the biggest trees. Sweetgums of 24 to 31 inches meet over the road; walks are lifted, dark and brown; in November the gutter is a carpet of yellow and red leaves a metre wide.

| | North | South |
|---|---|---|
| Walk | 3.6 to 3.8 m; panels tilted at each trunk, rust-brown stains; clean new strips at x 848 and 930 ([BS578] [BS655]) | 3.5 to 3.9 m; exposed small stones ([BS645]) |
| Edge | mansion fronts; brown rounded stone or granite edges; **low black iron fence 0.6 to 1.0 m on a granite kerb 0.2 to 0.3 m** at x 935 to 960 and 975 to 995 ([BS677] [BS714] [BS720]) | **round-topped mossy stone roll 0.25 m high** along the beds at x 905 to 925 ([BS645]); stoops with brown side walls |
| Parking | pay parking | **residents only,** plates 0.46 m wide at x 830, 914, 944, 987 (CITY); **no kiosks on this side** |
| Trees | 11, nine sweetgums; largest 31 inches at (927.5, -9.1) | 11, sweetgums 16 to 30 inches and lindens |
| Lamps | (821.9, -16.5) STEEL-BOX; (907.0, -8.5) AGG; (990.0, -0.7) STEEL-BOX | (870.7, -0.1); (944.0, 7.1) |
| Hydrants | (832.0, -15.9), (922.0, -8.6), (991.8, -2.1) | none |
| Pay kiosks | x 841, 924, 983 | none |

A dark box, probably a letter box, stands between kerb and tree by the kiosk at (988, -2) [-71.095477, 42.350018], seen only in part ([BS720] 2026-11-04).

### 3.8 Raleigh junction

- Bay State does not stop. Raleigh from the south stops: 30 inch STOP at (1016, 21) [-71.095136, 42.349811] (CITY). North of the junction Raleigh leads away, one way.
- Ladders on all four arms, no signals: west (998, 4) [-71.095353, 42.349965]; east (1016, 5) [-71.095141, 42.349952]; north (1002, -3) [-71.095302, 42.350024]; south (1010, 16) [-71.095204, 42.349852] (MAP 2026-06-26).
- **The most painted spot of the street** (LOOK [RA64] [BS761] 2026-04-10): green lane full width with white edges on both sides of the junction; a white-hatched space 1.5 to 2 m wide between the lane and the south-east kerb, bars 0.3 m every 2.5 m; the east ladder's bars lie at a slant because the crossing is oblique.
- South-east corner: wide concrete sweep, **brick strip 0.45 m (two brick lengths) right behind the kerb,** yellow pad 0.6 x 1.0 m, iron **radial tree grate, rust brown, 1.4 m square** at (1025, 14) [-71.095031, 42.349874]. The kerb bulges out into the parking lane from the corner to about x 1030, then turns back in a tight bend of dark grey stone ([BS761] [BS754]): the CITY kerb line is from before this and does not show it. Size of the bulge about 2 m, ESTIMATE.
- Yellow-green walker plate 0.6 m with arrow plate at (1012, 0) [-71.095184, 42.350000] ([BS743]). No-entry and "except bicycles" pairs: north (1012, 0) and south (1016, 14) [-71.095141, 42.349874]; those at (1018, 0) and the bicycle plate at (1019, 27) had been taken down by April 2026 (CITY status, [RA77]).
- North-west ramp is the old kind with return stones (CITY 2008): the kerb turns in on both sides.

### 3.9 Raleigh to Charlesgate, x 1018 to 1185

What makes it different: the south side is one long stone-faced hotel-like front standing straight on the walk; north side houses with oaks and hedges.

| | North | South |
|---|---|---|
| Walk | 3.5 to 3.9 m, concrete; kerb only 0.08 m high; patches of asphalt and broken concrete at (1016, 0), new white panels at x 1089 ([BS748] [BS821]) | 3.4 to 3.8 m: **brick strip 0.5 m at the kerb, then clean pale concrete, two panels wide** ([BS774] [BS807] 2026-11-04) |
| Edge | brown stone rolls and low granite edges, box hedges, black iron fence 0.7 m | smooth pale stone wall with a grey granite base 1 m; black flat canopy over the walk at about x 1070 to 1076; black iron fence just west of it ([BS807]) |
| Trees | 9 shingle oaks 16 to 22 inches, linden, zelkova | 16: zelkovas 5 to 6 inches, Accolade elms 6 to 10, red maples and a hornbeam at the tip, in **cast grates** ([BS754] [BS780] [BS876]) |
| Lamps | (1031.8, 2.4) STEEL-BOX; (1068.5, 3.3) AGG; (1136.5, 0.5); (1158.1, -0.6) | (1110.5, 13.5) and (1129.1, 14.3), **black fluted posts with a hanging lantern** |
| Hydrants | (1085.9, 0.6), (1167.4, -2.7) | none |
| Pay kiosks | x 1030, 1089 | x 1042, 1117, 1153 |

Ramps for a crossing that MAP does not show: (1124, 0) [-71.093818, 42.350004] and (1125, 13) [-71.093807, 42.349885]; the CITY draws a marked crossing between them. Seen today? NOT RESOLVED.
**East tip** x 1130 to 1185: small plaza. Brick strip at the kerb, concrete, then pale blocks; **curved seats of light granite 0.45 m high in long arcs** near (1157, 14) [-71.093421, 42.349874] ([BS884] 2026-11-19); two round manhole covers in the walk at x 1145 ([BS876]); black lantern lamps. Cars park and a kiosk stands on the south kerb here in November 2026 although MAP says "no parking" from x 1127 on: follow the photos. Crossing of the mouth (1174, 4) [-71.093214, 42.349961], ladder with yellow pads (MAP). Signal equipment only at Charlesgate, see `kenmore.md`.
The house at the north-east corner was under scaffolding on 2026-11-20 ([BS919]): do not build that.

## 4. Granby Street

What makes it different: the only street here with a separate bicycle track, and with no cars parked in its south block.

- **South block, z -55 to 16.** Two lanes. MAP (edited 2026-07-30): no parking on either side; a southbound track on the west side, a separate northbound track on the east side. The City's list still holds 20 old meter posts there but **no pay kiosk stands south of Bay State** (CITY), which agrees with "no parking". Widths of the tracks and what parts them from the cars: NOT RESOLVED. Green paint at the mouth was seen in 2025 (`markings_covers.md`).
  - *East:* concrete 3.0 to 3.2 m; **eight young hybrid elms, 5 inches, planted autumn 2022**, every 6 to 8 m from (336.8, -52.6) to (326.9, 9.9). Benches with backs at (343, -56) [-71.103330, 42.350504], (338, -55) [-71.103384, 42.350494], (341, -46) [-71.103349, 42.350409], (337, -46) [-71.103402, 42.350411], (336, -38) [-71.103416, 42.350345]. Bin and recycling (337, -52) [-71.103404, 42.350469]. Racks: 3 at (337, -54) [-71.103401, 42.350483], 2 at (332, -19) [-71.103454, 42.350175], 4 at (329, 6) [-71.103499, 42.349946]. Outdoor seats (333, -2) [-71.103443, 42.350014] (MAP). Lamp (336.1, -38.8).
  - *West:* concrete 2.9 to 3.4 m, **big old lindens and a honeylocust of 19 to 22 inches**; lamps (315.5, -16.9), (316.7, -1.2); bench (319, -36) [-71.103618, 42.350328].
- **North block, z -106 to -76.** Two-way, 12 m wide, cars both sides, dead end at Back Street. The model draws a 5 m alley.
  - *East:* **dark red brick, running bond, bricks laid across the walk,** worn dark joints; concrete-free up to the granite kerb; dark grey granite planter 0.6 m; three zelkovas, 8 to 9 inches, in small square pits, the last close to Back Street ([GR11] 2026-11-17; [BACK7] 2026-11-12). Pale steel hand-hole lid flush in the brick at (346, -104) [-71.103290, 42.350935].
  - *West:* **brick strip 0.6 m with dark bands at the kerb, then concrete** ([GR16] 2025-10, [GR23] 2026-11-17; the 2011 list says all brick: rebuilt since). The Castle's garden wall, sandstone, 2 m, with balustrade and shrubs hanging over. STEEL-BOX lamp (331.3, -90.9). Kiosks (345, -96) and (330, -86).

## 5. Silber Way

What makes it different: brick underfoot, and an east-west split south of Bay State.

- **North block, z -83 to -44.** 12 m, two-way, cars both sides, no paint seen. Brick both sides, running bond, bricks laid across the walk, sunk and waved round the pits; west side the poorer (72.5 of 100).
  - *East:* **pale green iron fence 1.5 m, colour of old copper `#8FBF95`, on a pale stone base,** then a **garden wall of grey stone about 3 m with a ball on the pier and a sea-green steel door** toward Back Street ([SI37] [SI10] 2026-11-10). New elm and sugar maple; Norway maple 20 inches at (597.0, -53.7). Hydrant at the Back Street corner about (598, -80) [-71.100223, 42.350717] ([SI10]; not in the CITY list).
  - *West:* red brick house straight on the walk, granite base 0.6 m, barred cellar windows; AGG lamp (584.5, -67.0); a grey stub post with yellow tape near the kerb on both sides ([SI19] [SI37]).
  - Kerb pale, almost white, 0.2 to 0.3 m wide at the north-east end ([SI10]).
- **South block, z -29 to 58.**
  - *West:* concrete, 2.9 m, two panels wide, square mulch pits with thin young trees ([SI78] [SI85] 2026-11-10); red brick house with a brownstone base straight on the walk ([SI78]); then a **brick wall 1.3 m on a granite foot with spear-topped black bars 0.7 m above it**, z -5 to 5 ([SI85]); white T stall marks beside the parked cars ([SI85]); crossing of Alley 911 at (571, 10) [-71.100555, 42.349912], kerbs flush, painted (MAP). Then **19 bike-share docks standing in the parking lane** at (568, 42) [-71.100589, 42.349623] behind short white posts, and red maples 8 to 10 inches; pale square slab let into the walk. AGG lamp (568.6, 31.3).
  - *East, z -29 to 9:* concrete against an open lawn, teak benches on a brick terrace ([SI65]); AGG lamp (588.2, -7.5); hydrant (591.3, -22.0) [-71.100305, 42.350198]. Orange-yellow bicycle plate with a double arrow on the lamp ([SI77]).
  - *Drive at (586, 12)* [-71.100374, 42.349892]: 6 m wide, flush, yellow speed hump at (591, 13) [-71.100307, 42.349885] (MAP).
  - *East, z 15 to 58:* **strip of pinkish-grey speckled slabs 0.9 m along the kerb, then red brick in running bond 2.5 m,** pale slab bands across it, trees in rust-brown cast grates, then three long granite steps and a curved terrace wall with round granite drums ([SI122] [SI134] 2026-11-10). **Three black posts with a cluster of five white globes** at (585.7, 29.5) [-71.100373, 42.349735], (584.7, 36.5) [-71.100385, 42.349672], (583.1, 47.0) [-71.100404, 42.349577]. Red maples 7 to 11 inches; two pits on the planting list at (569.5, 21.8) and (583.9, 26.0), "Fall 2026".
  - Rack for 40 bicycles (560, 48) [-71.100686, 42.349569] (MAP).

## 6. Deerfield Street

Main text in `kenmore.md` section 5. Added here:

- **North block:** plain two-way street with cars along both kerbs; wide pale kerb; six ginkgos in open pits set tight on the kerb; **west: black iron fence 1.1 m on a pale granite kerb wall 0.3 m, cone-shaped evergreens behind**; east: brick house walls and an open light well with rail ([DE16] [DE23] [DE32]). AGG lamp (792.2, -38.5); a second lamp (806.9, -38.7). Hydrant (807.2, -53.0) [-71.097677, 42.350477]. Manhole covers in the road at the Back Street end, two close together near (799, -58) [-71.097780, 42.350522] ([DE16] 2026-11-05).
- **At the end the Back Street wall faces you:** grey concrete 1.1 m, worn yellow letters 0.3 m high (blank smudges on ours), white and grey scrawl, chain-link above, yellow hatched no-parking patch on the road at the corner ([DE16]).
- **South block:** head-in cars on the east side z 45 to 112, none on the west (MAP); east walk with brick strip 0.6 m, brick-edged pit with pale gravel at (845, 68) [-71.097225, 42.349388] ([DE75] [DE142]); bike-share dock on the west at (832, 81) [-71.097380, 42.349276]; hydrant (854.8, 92.0) [-71.097098, 42.349173].

## 7. Raleigh Street

What makes it different: narrow (8 m), house walls straight on 2 m walks, no trees at all. A stone canyon.

- **North block:** one way, north (MAP); cars both sides; W: red brick wall, granite base, walk of exposed stones in slabs, dark asphalt patches ([RA23] [RA35] 2026-11-04). E: old aggregate slabs with asphalt fills, **black iron fence 1.2 m with spear tops on a low stone kerb** ([RA22] [RA33]). AGG lamp (999.2, -21.7) [-71.095341, 42.350195]. Kiosks (1008, -23) and (998, -11). Round rust-brown cover in the east walk near (1008, -18) [-71.095234, 42.350162] ([RA33]).
- **Back Street corner** (1001, -42) [-71.095318, 42.350378]: brick garden wall 2 m with a pale stone cap that sweeps up at the gate, hydrant black and yellow at (1000, -43) (in no list), broken slabs and an asphalt fill with a no-entry post ([BACK664] 2024-08-23).
- **South block:** two lanes, solid double yellow at the Beacon end, cars on the west side only. E: **brick strip 0.4 to 0.5 m then concrete 1.5 m** ([RA77] [RA80] [RA90] 2026-04-10). **Square cast gutter grate, about 0.9 m, slots, asphalt collar** at (1025, 47) [-71.095031, 42.349577] ([RA99]). W: pale stucco front; walk is **concrete with black asphalt fills in 2026** ([RA91] 2026-11-04), though the 2011 list says brick. AGG lamp on the west walk (1015.0, 44.2) [-71.095149, 42.349602]; `kenmore.md` puts it at (1021, 45), 6 m off: use this one, the plates of [RA91] hang on it.
- Road: many patches, long cracks, a dark lengthwise joint.

## 8. Back Street

What makes it different: the back of everything. One rough lane between a low wall and the brick rears, wall-to-wall parked cars on private ground.

- **Lane:** asphalt 4.9 m, one lane used both ways, no paint, no parking on the lane (MAP). Cracked, patched, many covers near the street ends ([BACK7] [DE16]).
- **North edge, the whole length x 340 to 1193: a continuous concrete parapet,** grey-brown, stained, 0.9 to 1.1 m high on this side, top about 0.3 m wide, **chain-link 1 m on rusty tubes above it,** ivy and red creeper in long stretches ([BACK7] 2026-11-12, [SI10] 2026-11-10, [RA35] 2026-11-04; heights ESTIMATE). On the parkway side it is a wall of big rough blocks with a smooth concrete band on top, 2 to 3 m, much scrawled on ([W5] 2021, [BACK292] 2023; `river.md` section 3): the lane lies about 2 m above the parkway. Line from the CITY kerb file only x 339 to 444, about 2.9 m north of the map line; further east ESTIMATE the same.
- Yellow stencilled letters 0.3 m high on the parapet, facing Raleigh and Deerfield: draw as worn yellow smudges, no words.
- **Lay-by** on the parkway side at x 600 to 624: the wall steps, kerb at 4.9 m (CITY).
- **South edge:** no walk and no kerb x 340 to 815. Asphalt or concrete bays run straight to the houses; cars nose-in; between them **brick piers 2 m high, one with a stone ball, one with a pale slab cap,** and black iron fence at (678, -75) [-71.099249, 42.350674] ([BACK340]), grey upright boards at (630, -73) [-71.099834, 42.350656] ([BACK292]), iron bars and blank brick house walls, heaps of white bags on collection days near (612, -81) [-71.100053, 42.350728] ([BACK273]; all three 2023). Small towing plates 0.30 x 0.46 m on the walls every 5 to 60 m: (572, -85), (578, -84), (582, -84), (605, -82), (612, -81), (616, -81), (621, -80), (678, -75), (770, -67), (781, -66), (787, -65) (CITY).
- x 819 to 1001: concrete walk 0.9 m, granite kerb 0.15 m (CITY, MAP).
- **Lamps on the south side about every 50 m** (CITY, 16; A1). Seen: pale grey eight-sided post, 0.25 m, with a grey steel box high up, at (347.9, -104.1) ([BACK7]); a slender pale post with a small flat head near the Raleigh end. Other posts NOT RESOLVED. The 19 lamps on the north side belong to the parkway.
- Silber end: the footbridge ramp comes down at (586, -89) [-71.100369, 42.350800], grey-green girder with cream-white rails 1.1 m high ([BACK233] 2023, [W5]); unmarked crossing (586, -86) [-71.100368, 42.350776], raised kerb on the city side (MAP).
- East end: no entry from Charlesgate; plates 0.76 m at (1194, -60) [-71.092970, 42.350540] (CITY). Loop of the ramp above: see `kenmore.md`.
- READ [D1]: rears keep iron rails and fire balconies; trees in back yards are encouraged, almost none are there.

## 9. The alleys

- **Private Alley 911,** (327, -30) [-71.103516, 42.350272] to (579, 11) [-71.100451, 42.349901], asphalt, 255 m, no kerbs in the CITY file. Behind the south row of 3.3. Crossing of concrete pavers 9 m at (426, -14) [-71.102322, 42.350128] with **14 steps and rails** on its south side; racks for 8 at (422, -19) [-71.102359, 42.350174]; lamp (410.4, -8.6) [-71.102506, 42.350077]; painted crossing at the Silber mouth (571, 10) (MAP, CITY). Walk crosses the Granby mouth unpainted (331, -30) [-71.103467, 42.350268].
- **Public Alley 902,** (918, 108) [-71.096331, 42.349028] to (1003, 79) [-71.095297, 42.349289], asphalt, 189 m, house walls 3 to 5 m from the middle on both sides (MAP). Mouth on Comm Ave: dark asphalt drive cutting a red brick walk, rounded granite corners, brick, concrete band and brick again beyond, galvanised post ([A902] 2024-05-15).
- No photo of the inside of either alley was found. Bins, drains, wires, back doors: NOT RESOLVED.

## 10. The private west part of Bay State Road, x -151 to 265

A campus service drive, not a street. Details of the river side in `river.md` section 7.

- One way eastbound to (75, -137), then both ways with a parking shoulder on the north side (MAP). Asphalt, dark; low granite kerb; red-brown bark bank on the river side ([BSW221] 2023).
- Gate: height bar of 12 ft 0 in at (-146, -171) [-71.109275, 42.351538], long red-and-yellow warning board on it (blank), lift gate (-135, -160) [-71.109145, 42.351443] (MAP, CITY).
- **North walk brick,** x -67 to 77; **south walk paving stones** (MAP). Benches with backs at (-132, -153), (-130, -153), (-120, -149), (-120, -147). Drain (-58, -155) [-71.108205, 42.351392]. Give way (-51, -167) [-71.108125, 42.351504]. Between x 180 and 240 **four timber benches stand on half-round bays of grey setts with a granite edge,** on the south side by the bay-fronted house ([W7] 2015).
- Crossings: painted (75, -137) [-71.106586, 42.351231]; **raised paving-stone crossing** (254, -104) [-71.104409, 42.350933] with flush kerbs; (263, -94) and (271, -88) painted (MAP).
- **Lamps:** square pale concrete posts about 0.35 m with a small side head along the drive ([BSW221]); at (256, -99) a **ribbed clear glass acorn on a pale concrete post with a black collar** ([BSW421] 2023). CITY lists 21 posts, 12 north and 9 south (A1); which stand by the drive and which by the river walk shows from the coordinates.
- Hydrants (-28.4, -152.4), (25.8, -144.5), (86.5, -113.7), (149.4, -108.2), (228.9, -103.2) (CITY). Chapel footbridge stair, 18 concrete steps 2 m wide, at (78, -148) (MAP).
- Sculptures: steel (113, -129) [-71.106131, 42.351162]; bronze (253, -118) [-71.104417, 42.351058] (MAP). Lift gates of the car park (259, -88), (267, -84), (261, -79).

## 11. Crossings, stop signs and paint in one list

Ladder to paint (City standard as in `markings_covers.md`, and as seen at Granby, Deerfield and Raleigh): 3.05 m overall, two rails 0.3 m, bars 0.3 m every 1.22 m, bars along the traffic. White `#E4E2DA`, worn to 60 to 80% at wheel tracks.

| Place | Points |
|---|---|
| Granby, 4 ladders | (324, -69), (344, -68), (335, -78), (332, -61); lng/lat in 3.2 |
| Silber, 4 marked, pattern not tagged | (578, -37), (593, -35), (587, -43), (585, -30); 3.4 |
| Deerfield, 3 ladders | (820, -11), (808, -21), (813, -4); 3.6 |
| Raleigh, 4 ladders | (998, 4), (1016, 5), (1002, -3), (1010, 16); 3.8 |
| Charlesgate mouth | (1174, 4) [-71.093214, 42.349961]; signalled (1192, 12) [-71.092993, 42.349895] |
| Alley 911 mouth | (571, 10) painted; pavers (426, -14) |
| Private part | painted (75, -137), (263, -94), (271, -88); paving-stone table (254, -104) |
| Back Street | (586, -86) kerb gap, no paint |

Control of cars: **STOP on all arms** at Silber and Deerfield; at Granby STOP on the loop, the east arm and the south arm (no plate is listed on the north arm); **STOP on the south arm only** at Raleigh (1016, 21); signals only on Comm Ave, Beacon Street and Charlesgate. Full plate list with sizes: `sign_posts` in the data file. Yellow plates 0.61 m: two-way traffic with bicycle (575, -32), (779, -22), (991, 10), (1153, 9); bicycle with double arrow (588, -8) and (822, 1) (CITY, LOOK).

## 12. What the model draws here, and what is wrong

Model paths are from the root of the worktree. "gj" = `public/data/ground.json`, road index.

| # | Model | Real | Where |
|---|---|---|---|
| 1 | Bay State 5.3 m, Granby and Silber and Deerfield 8.6, upper Granby 5.0, Raleigh 5.3 | 11.0; 12 to 12.9; 12.3; 8.0 | gj 75, 584, 700, 695; 73, 68, 129, 907, 798, 799; 304; 114, 289. Cause: `tools/fetch_ground.mjs:391` adds 2 m for all parking, and `width` tags are ignored when `lanes` is there |
| 2 | Road centred on the map line | off by up to 3 m, and changing sides | CITY kerb lines in the data file |
| 3 | Every walk 2.4 m plain concrete, no kerb; upper Granby has **no walk at all** (class service) | 2.0 to 3.9 m; brick on Silber and Granby; brick strips; granite kerb 0.08 to 0.18 m | `src/ground.js:80-82, 90, 102-103`; gj 304 |
| 4 | Traffic signal at Bay State and Silber: group at (586, -36), 3 vehicle heads, 8 walker heads, a signal cabinet | all-way STOP | `tools/bake_roadnet.mjs:2156` (two tertiary streets make a signal), `src/street-furniture-place.js:414-416` |
| 5 | Bay State traffic runs free through Deerfield and past Granby; only the side street stops | all-way STOP at Deerfield; STOP on the Bay State arm at Granby | `tools/bake_roadnet.mjs:2361` (all-way only when all four roads have the same low rank) |
| 6 | Bicycle lane **westbound, north side**, 1.9 m from the middle | **eastbound, south side,** between double yellow and parked cars | `tools/bake_roadnet.mjs:2581` and `:2605` (left lane of a one-way street is laid with the traffic; `cycleway:left:oneway=-1` is not read) |
| 7 | No double yellow on Bay State, because the street is one-way for cars | short-dash double yellow Granby to Charlesgate | `src/markings.js:195` |
| 8 | "No green anywhere" | green at Granby, Deerfield, Raleigh, Charlesgate | `src/markings.js:22-23` |
| 9 | Zebra bars 0.6 m with 0.6 m gaps | bars 0.3 m, gaps 0.9 m | `src/markings.js:99` |
| 10 | No stall marks, no hydrant boxes, no shared-lane marks, no hatched bump-out at Raleigh | present | `src/markings.js` |
| 11 | 36 lamps on Bay State, nearly all on one side, one kind; Back Street 1; Silber 8 invented | 26 alternating, three kinds; Back Street 16; Silber 7, three of them five-globe clusters | `src/citylights-place.js:204-218`, `src/citylights.js:43-44` |
| 12 | 5 trees on Bay State, none on Granby, Silber, Deerfield; no pits | 107 trees and one empty pit; 18, 18 and 22 places there | gj `trees`; comment in `src/trees-landscape.js:29-31` says no source exists: it does |
| 13 | Hydrants by chance at (364, -62), (419, -62), (478, -47), (533, -47), (597, -39), (669, -31), (711, -20), (794, -18), (835, -7), (918, -7), (994, 0), (1083, 9), (323, -35), (1031, 64) | none stands there; real ones in sections 2 to 7 | `src/street-furniture-place.js:67, 446` |
| 14 | Bins every 60 m, racks at eight places, newspaper boxes on Raleigh and Silber, all invented | real walks are nearly empty of bins and racks; no newspaper boxes seen | `src/street-furniture-place.js:67` |
| 15 | No pay kiosks | 41 | `src/street-furniture-place.js:69` (Comm Ave only) |
| 16 | Mapped benches, racks, bike-share docks and speed hump missing | sections 4 and 5 | not read from the map |
| 17 | Back Street has two lanes, no wall, no lamps, no piers | one lane; parapet with chain-link the whole north edge | roadnet lanes 318, 319, 547 to 550; nothing in `src` draws it |
| 18 | Granby: only the east cycle track | tracks on both sides, no parking | gj path 1113, roadnet bikeway 426 |
| 19 | Crossings at Raleigh/Beacon and Deerfield/Comm Ave carry no signal | signalled | roadnet crossings 540, 541, 358 |
| 20 | No covers, grates, hand holes, patches or locate paint | everywhere at your feet | |

**Faults in the map itself:** south arm at Deerfield tagged `stop=minor` at (815, 1) [-71.097582, 42.349993], but the plate below says all arms; tactile pads "no" on dropped kerbs at Granby where photos show pads; no parking on the south side x 1127 to 1182 where cars park; trees, hydrants, lamps and parking posts are almost all missing.

## 13. Order of work

1. Widths and centre from the CITY kerb lines; granite kerb; walks at true width; upper Granby as a street.
2. Move the bicycle lane, add double yellow short dashes, white edge line, T marks, parked cars both sides at 6.1 and 6.8 m.
3. STOP instead of signal at Silber; STOP on all arms at Deerfield.
4. Trees and pits (170), then lamps (116), hydrants, kiosks and plate posts from the data file; delete the invented ones.
5. Low granite edges, stoops' paths and iron fences: they define the row-house street.
6. Back Street parapet, chain-link and lamps.
7. Brick walks on Silber and Granby, brick strips at Raleigh and Deerfield, bump-out and green.
8. Ground detail: covers, new and stained panels, crack seal, gutter leaves, locate paint.

## 14. NOT RESOLVED

1. Exact split of the 11 m of Bay State Road; only the total is measured.
2. Granby south block: track widths and separators, and whether the last meters are gone.
3. Crossing pattern at Silber Way; whether the ramp pairs at x 1125 and on Deerfield at (828, 38) have painted crossings today.
4. Lamp kind at (286.7), (324.8), (448.3), (533.4), (574.5), (594.4), (870.7), (944.0), (1129.1), (1136.5), (1158.1) (x on Bay State), at most Back Street posts, and all lamp heights.
5. Back Street parapet: true height, exact line east of x 444, and where chain-link gives way to other fences.
6. Tactile pads at the two south corners of Granby and at Silber.
7. Covers and basins in the roads beyond those listed; no list is open.
8. Alleys 911 and 902 inside: no photo.
9. Private west part today: pictures are from 2015 and 2023.
10. Compactor bins near x 643: seen 2021 only.
11. Raleigh west walk: 2011 list says brick, 2026 photos show concrete and asphalt fills; build concrete.
12. Hydrants seen but in no list: (598, -80) and (1000, -43), places good to about 3 m.

## 15. Sources

- Curbs, sidewalk inventory, ramps, crossing lines (CITY): https://gisportal.boston.gov/arcgis/rest/services/Infrastructure/OpenData/MapServer , layers 6, 0, 3, 5; catalogue https://data.boston.gov/dataset/sidewalk-inventory . Walks August 2011, ramps January 2008.
- Lamps, hydrants, street trees, meters, sign posts (CITY): layers on https://data.boston.gov , read for this survey: https://data.boston.gov/dataset/streetlight-locations , https://data.boston.gov/dataset/fire-hydrants , https://data.boston.gov/dataset/bprd-trees , https://data.boston.gov/dataset/parking-meters , https://data.boston.gov/dataset/signs-cartegraph .
- Map: https://www.openstreetmap.org , read 2026-12-22, ODbL.
- [D1] Bay State Road and Back Bay West district standards: https://boston.gov/sites/default/files/file/2025/01/Bay%20State%20Road-Back%20Bay%20West%20UPDATED%20Standards%20and%20Criteria_tcm3-13474_2.pdf
- Openly published photos, looked at only: [W1] 2021-07-06 https://commons.wikimedia.org/wiki/File:Bay_State_Road_east_of_Granby_Street,_July_2021.jpg ; [W2] 2021-07-06 https://commons.wikimedia.org/wiki/File:BU_Towers_(1),_July_2021.jpg ; [W3] 2013-04-04 https://commons.wikimedia.org/wiki/File:BU_Castle_April_2013.JPG ; [W4] 2021-07-06 https://commons.wikimedia.org/wiki/File:BU_Towers_(2),_July_2021.jpg ; [W5] 2021-03-20 https://commons.wikimedia.org/wiki/File:John_Hancock_Tower_from_Storrow_Drive,_March_2021.jpg ; [W6] 2023-04-10 https://commons.wikimedia.org/wiki/File:BU_Pardee.jpg ; [W7] May 2015 https://commons.wikimedia.org/wiki/File:BU_School_of_Social_Work,_May_2015.JPG
- City sign photos, looked at only. The code is street plus metres along it. The date is the City's upload date, usually the day after the picture; the 2023-10-31 set was taken in September 2023, and [BS71] in March 2024, [BACK664] in August 2024, [A902] in May 2024.

- [A902] (924, 103) 2025-08-11 https://cartegraphattachments.blob.core.windows.net/signattachments/20240515_121001.jpg
- [BACK7] (347, -104) 2026-11-13 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794499706975.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_f8_f8dddda9-3385-4127-9911-8fc76dcb558a.jpg
- [BACK233] (572, -85) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_3f_3ff9074b-8680-46a5-b58c-ee684186e369.jpg
- [BACK273] (612, -81) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_c4_c4b3e7ad-85fd-4f21-92f4-b1a009519f27.jpg
- [BACK292] (630, -73) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_c7_c72afba4-c77f-406d-b1aa-1931653952b2.jpg
- [BACK340] (678, -75) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_9b_9b68886b-300c-49df-a38e-0b61829a61a8.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_1f_1f2709e2-4446-489e-bf5f-51baa2293a20.jpg
- [BACK664] (1001, -42) 2025-08-11 https://cartegraphattachments.blob.core.windows.net/signattachments/20240823_081237.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_78_78b677f2-fd3f-4aa0-bb05-88202c1293c1.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_56_56da44d8-3e30-41e0-a850-2964dcaae3a5.jpg
- [BS71] (344, -75) 2025-08-11 https://cartegraphattachments.blob.core.windows.net/signattachments/Screenshot_20240315_102408_Photos.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_e1_e143fae7-755d-4feb-b7ae-2b5b6cf644b6.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_c0_c0015066-8b6f-462b-a6f2-ad676e124327.jpg
- [BS84] (358, -73) 2026-11-11 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794316583031.jpg
- [BS97] (368, -60) 2026-11-13 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794498713994.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_f7_f7a2ca79-71b0-4a1e-ae05-0b159b6bb9d4.jpg
- [BS126] (397, -56) 2026-11-13 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794496668481.jpg
- [BS143] (416, -66) 2026-11-13 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794496356975.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_3d_3dc49f60-ade7-4c1d-b263-5301af43a00a.jpg
- [BS158] (430, -63) 2026-11-13 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794495141848.jpg
- [BS186] (459, -60) 2026-11-13 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794493805828.jpg ; 2026-11-13 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794493824073.jpg
- [BS222] (494, -55) 2026-11-13 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794493104046.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_18_188d83bc-52b9-41a2-814f-0383227b63f4.jpg
- [BS224] (495, -43) 2026-11-13 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794493033496.jpg
- [BS236] (508, -53) 2026-11-11 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794331850634.jpg
- [BS247] (518, -40) 2026-11-11 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794331551310.jpg
- [BS297] (567, -33) 2026-11-11 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794324609981.jpg
- [BS326] (596, -29) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_c9_c9d8934f-2703-497d-8909-f5825709bca3.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_f3_f3301a45-bd5e-44fa-9348-e7e2d97c2636.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_6d_6dcf06d9-977d-4f10-aa1d-fe9d8535684f.jpg
- [BS327] (598, -41) 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793895244969.jpg
- [BS332] (602, -29) 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793895329420.jpg
- [BS339] (608, -28) 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793895520318.jpg ; 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793895509811.jpg
- [BS346] (617, -39) 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793895076664.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_49_49021432-82e1-4458-a8b7-026dc0aa7e43.jpg
- [BS391] (661, -22) 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793893831487.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_af_af7b1257-5dcb-405e-a3f7-386b9a2119a7.jpg
- [BS427] (696, -19) 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793893473034.jpg ; 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793893459423.jpg
- [BS434] (705, -30) 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793893272479.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_73_732c175b-0731-442a-950a-bb0a09fc5f2c.jpg
- [BS484] (754, -24) 2026-12-03 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1796220040076.jpg ; 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793892737238.jpg
- [BS509] (779, -22) 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793892320073.jpg ; 2025-10-01 https://cartegraphattachments.blob.core.windows.net/signattachments/24_40.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_6f_6f92997d-8817-4bbe-8e4d-21d0ecebc63c.jpg
- [BS515] (783, -9) 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793891979440.jpg
- [BS547] (816, -18) 2026-03-14 https://cartegraphattachments.blob.core.windows.net/signattachments/IMG_0110_20260313_093702_232.jpeg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_87_8737a159-a310-48eb-8040-b316d0da00cd.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_aa_aaaa95c3-8064-44ca-a0e0-cf94a3230b45.jpg
- [BS578] (848, -16) 2026-12-03 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1796218888702.jpg ; 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793888634779.jpg
- [BS638] (907, -9) 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793888109808.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_34_349b06a5-d335-4c21-b84f-b8933fffa851.jpg
- [BS645] (914, 3) 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/IMG_0317.jpg
- [BS655] (924, -8) 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793888094550.jpg
- [BS677] (946, -6) 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793888049446.jpg ; 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793888060437.jpg
- [BS714] (983, -2) 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793888008882.jpg
- [BS720] (989, -3) 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793887912293.jpg ; 2026-11-05 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793815205579.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_07_07f39d90-9219-47cd-910c-b9c76d112618.jpg
- [BS743] (1012, 0) 2026-10-07 https://cartegraphattachments.blob.core.windows.net/signattachments/IMG_1587_20261006_094220_806.jpg ; 2026-10-07 https://cartegraphattachments.blob.core.windows.net/signattachments/IMG_1586_20261006_094155_670.jpg ; 2026-04-11 https://cartegraphattachments.blob.core.windows.net/signattachments/IMG_8042_20260410_100352_463.jpeg
- [BS748] (1017, 1) 2026-04-11 https://cartegraphattachments.blob.core.windows.net/signattachments/IMG_8045_20260410_104151_466.jpeg
- [BS754] (1022, 13) 2026-04-11 https://cartegraphattachments.blob.core.windows.net/signattachments/f50f54cc-fc1a-49bc-af98-f2046cc539fd.jpg ; 2026-04-11 https://cartegraphattachments.blob.core.windows.net/signattachments/1cd07281-9ebe-4e2f-bf8e-a648100f3113.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_93_939d390f-5020-4391-a00a-8e4407f1df32.jpg
- [BS761] (1029, 14) 2026-04-11 https://cartegraphattachments.blob.core.windows.net/signattachments/25dacb86-71a4-4e8a-863f-84905d45c84d.jpg
- [BS774] (1042, 14) 2026-11-05 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793810230004.jpg
- [BS780] (1049, 14) 2026-11-05 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793810121190.jpg
- [BS800] (1069, 2) 2026-11-05 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793809805924.jpg ; 2026-11-05 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793809787929.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_7f_7f393a8a-8128-4d81-8405-9feaa6f47004.jpg
- [BS807] (1076, 14) 2026-11-05 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793809841476.jpg
- [BS821] (1089, 2) 2026-11-05 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793807998093.jpg
- [BS876] (1145, 19) 2026-11-21 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795186263543.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_65_6528653a-bcdb-4858-9ac5-5e0d97062df2.jpg
- [BS884] (1153, 16) 2026-11-20 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795103472228.jpg
- [BS919] (1192, 19) 2026-12-04 https://cartegraphattachments.blob.core.windows.net/signattachments/81799788507__A4709F48-C901-46F7-BDA3-7F0DB39A5013.jpg ; 2026-11-21 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1795186566763.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_ec_ece1a3ca-80ed-4cad-86f6-7ed8f54184f1.jpg
- [BSW221] (66, -142) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_6f_6fd266f4-8f9c-4b91-b56a-d24e4364763f.jpg
- [BSW421] (256, -99) 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_15_15355da4-b948-4e60-91a9-a601116b46c4.jpg
- [DE16] (805, -49) 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793889051955.jpg
- [DE23] (792, -40) 2026-12-03 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1796219649974.jpg ; 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793889464004.jpg ; 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793889451309.jpg
- [DE32] (808, -36) 2026-12-03 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1796219050119.jpg ; 2025-10-01 https://cartegraphattachments.blob.core.windows.net/signattachments/20_54.jpg
- [DE71] (822, 1) 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793899808640.jpg ; 2025-10-03 https://cartegraphattachments.blob.core.windows.net/signattachments/9_78.jpg ; 2025-10-02 https://cartegraphattachments.blob.core.windows.net/signattachments/9_55.jpg
- [DE75] (823, 5) 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793899255492.jpg ; 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793899232673.jpg
- [DE142] (845, 68) 2026-11-06 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793898521277.jpg
- [GR11] (345, -96) 2026-11-17 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794923408599.jpg
- [GR16] (331, -93) 2026-11-13 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794500382760.jpg ; 2026-11-13 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794500395053.jpg ; 2025-10-07 https://cartegraphattachments.blob.core.windows.net/signattachments/26_44.jpg
- [GR23] (330, -86) 2026-11-17 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794923431005.jpg
- [RA22] (1008, -23) 2026-11-05 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793813643533.jpg
- [RA23] (999, -23) 2026-11-05 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793813918693.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_87_87cad2cd-dbb4-4bb7-b5df-2f2970a9e74e.jpg
- [RA33] (1007, -12) 2026-11-05 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793813777725.jpg ; 2026-11-05 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793813801255.jpg
- [RA35] (998, -11) 2026-11-05 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793813596769.jpg
- [RA64] (1016, 14) 2026-04-11 https://cartegraphattachments.blob.core.windows.net/signattachments/IMG_8041.jpeg ; 2026-04-11 https://cartegraphattachments.blob.core.windows.net/signattachments/IMG_8041_20260410_092254_579.jpeg ; 2026-04-11 https://cartegraphattachments.blob.core.windows.net/signattachments/IMG_8041_20260410_092310_958.jpeg
- [RA77] (1019, 27) 2026-04-11 https://cartegraphattachments.blob.core.windows.net/signattachments/a7002529-f07c-4a32-a35e-82cc99e6d121.jpg ; 2026-04-11 https://cartegraphattachments.blob.core.windows.net/signattachments/70114905-3793-48ce-a310-3c97e64ae9a9.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_ad_adc10534-902c-484d-a701-aeab6325dbb8.jpg
- [RA80] (1019, 30) 2026-04-11 https://cartegraphattachments.blob.core.windows.net/signattachments/9177a89c-51f8-413f-8392-15cadde7b50c.jpg
- [RA90] (1023, 39) 2026-04-11 https://cartegraphattachments.blob.core.windows.net/signattachments/ef8a5ad9-68c3-47f9-92ce-c9d104049d39.jpg
- [RA91] (1015, 43) 2026-11-05 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793812958440.jpg ; 2026-11-05 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793812974325.jpg ; 2026-11-05 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1793812933198.jpg
- [RA99] (1026, 48) 2026-04-11 https://cartegraphattachments.blob.core.windows.net/signattachments/87c170a3-a88a-4a50-91e2-bafa692f2554.jpg
- [SI10] (599, -75) 2026-11-11 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794322715368.jpg
- [SI19] (585, -68) 2026-11-11 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794322573006.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_1a_1a9c6ab0-6d5e-4d11-b122-0cc93a0b1800.jpg
- [SI37] (595, -48) 2026-11-11 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794322953841.jpg ; 2026-11-11 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794322972165.jpg ; 2025-10-06 https://cartegraphattachments.blob.core.windows.net/signattachments/2_77.jpg
- [SI65] (590, -20) 2026-11-11 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794324736119.jpg
- [SI77] (588, -8) 2026-11-11 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794324966545.jpg ; 2026-11-11 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794324986624.jpg ; 2023-10-31 https://cartegraphattachments.blob.core.windows.net/signattachments/230927_1b_1bfe9be1-ac98-4d99-97ef-e4a429ae7fa9.jpg
- [SI78] (575, -10) 2026-11-11 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794328052813.jpg
- [SI85] (574, -3) 2026-11-11 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794327930755.jpg ; 2026-11-11 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794327948291.jpg
- [SI122] (581, 36) 2026-11-11 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794325904161.jpg ; 2026-11-11 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794325946827.jpg ; 2026-11-11 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794325929963.jpg
- [SI134] (579, 48) 2026-11-11 https://cartegraphattachments.blob.core.windows.net/signattachments/image_1794325604232.jpg

## Appendix: placed lists

Codes: AGG, STEEL-BOX, STEEL-FOOT, BLACK, GLOBES as in section 2 and 5; no code = kind not seen.

### A1. Lamps (CITY)

- **Bay State Rd, N** (15): (324.8, -78.2) [-71.103548, 42.350703]; (413.9, -64.7) [-71.102463, 42.350582] = STEEL-BOX; (492.7, -54.2) [-71.101504, 42.350487] = STEEL-BOX; (533.4, -48.7) [-71.101009, 42.350438]; (617.1, -37.9) [-71.099991, 42.350341] = STEEL-BOX; (704.7, -28.6) [-71.098925, 42.350257] = AGG; (780.0, -20.5) [-71.098008, 42.350184] = STEEL-FOOT; (821.9, -16.5) [-71.097498, 42.350148] = STEEL-BOX; (907.0, -8.5) [-71.096463, 42.350076] = AGG; (990.0, -0.7) [-71.095453, 42.350006] = STEEL-BOX; (1031.8, 2.4) [-71.094944, 42.349978] = STEEL-BOX; (1068.5, 3.3) [-71.094498, 42.349970] = AGG; (1136.5, 0.5) [-71.093670, 42.349996]; (1158.1, -0.6) [-71.093407, 42.350005]; (1191.7, 19.7) [-71.092998, 42.349823] = BLACK
- **Bay State Rd, S** (11): (286.7, -79.5) [-71.104011, 42.350715]; (368.4, -59.1) [-71.103017, 42.350531] = AGG; (448.3, -48.1) [-71.102045, 42.350433]; (574.5, -31.1) [-71.100509, 42.350280]; (594.4, -28.5) [-71.100267, 42.350256]; (661.0, -21.2) [-71.099456, 42.350191] = STEEL-BOX; (741.5, -12.7) [-71.098477, 42.350114] = AGG; (870.7, -0.1) [-71.096905, 42.350001]; (944.0, 7.1) [-71.096013, 42.349936]; (1110.5, 13.5) [-71.093987, 42.349879] = BLACK; (1129.1, 14.3) [-71.093760, 42.349871]
- **Back St, N** (19): (319.7, -117.4) [-71.103610, 42.351056]; (352.6, -114.2) [-71.103209, 42.351027]; (401.1, -109.9) [-71.102619, 42.350988]; (448.1, -105.8) [-71.102047, 42.350951]; (552.4, -96.0) [-71.100778, 42.350863]; (608.6, -91.1) [-71.100094, 42.350819]; (658.3, -86.5) [-71.099489, 42.350778]; (705.8, -81.1) [-71.098911, 42.350729]; (754.0, -77.7) [-71.098325, 42.350699]; (797.6, -73.7) [-71.097794, 42.350663]; (851.1, -68.8) [-71.097143, 42.350619]; (901.0, -64.2) [-71.096536, 42.350577]; (950.7, -59.6) [-71.095931, 42.350536]; (991.7, -55.6) [-71.095432, 42.350500]; (1034.6, -51.9) [-71.094910, 42.350467]; (1093.3, -52.9) [-71.094196, 42.350476]; (1131.3, -61.8) [-71.093733, 42.350556]; (1167.1, -67.1) [-71.093298, 42.350603]; (1192.4, -62.0) [-71.092990, 42.350558]
- **Back St, S** (16): (347.9, -104.1) [-71.103266, 42.350936]; (395.1, -100.6) [-71.102692, 42.350905]; (395.3, -94.8) [-71.102690, 42.350853]; (442.7, -96.3) [-71.102113, 42.350866]; (466.9, -87.9) [-71.101818, 42.350791]; (490.7, -91.4) [-71.101529, 42.350822]; (501.3, -84.0) [-71.101400, 42.350755]; (531.9, -80.6) [-71.101027, 42.350725]; (552.6, -78.2) [-71.100776, 42.350703]; (648.0, -77.1) [-71.099615, 42.350693]; (707.4, -72.2) [-71.098892, 42.350649]; (750.7, -68.1) [-71.098365, 42.350612]; (861.4, -54.4) [-71.097018, 42.350489]; (910.6, -50.0) [-71.096419, 42.350450]; (958.3, -45.7) [-71.095839, 42.350411]; (1011.0, -40.9) [-71.095197, 42.350368]
- **Granby, E** (2): (336.1, -38.8) [-71.103410, 42.350349]; (328.0, 23.7) [-71.103509, 42.349787]
- **Granby, W** (3): (331.3, -90.9) [-71.103468, 42.350817] = STEEL-BOX; (315.5, -16.9) [-71.103661, 42.350152]; (316.7, -1.2) [-71.103646, 42.350011]
- **Silber Way, E** (5): (588.2, -7.5) [-71.100342, 42.350067] = AGG; (585.7, 29.5) [-71.100373, 42.349735] = GLOBES; (584.7, 36.5) [-71.100385, 42.349672] = GLOBES; (583.1, 47.0) [-71.100404, 42.349577] = GLOBES; (583.1, 63.3) [-71.100404, 42.349431]
- **Silber Way, W** (2): (584.5, -67.0) [-71.100387, 42.350603] = AGG; (568.6, 31.3) [-71.100581, 42.349719] = AGG
- **Deerfield, E** (7): (806.8, -53.9) [-71.097682, 42.350485]; (806.9, -38.7) [-71.097681, 42.350348]; (822.6, 3.2) [-71.097490, 42.349971] = black fluted post on a tall square black cabinet; (827.8, 19.9) [-71.097427, 42.349821]; (835.4, 38.4) [-71.097334, 42.349655]; (844.9, 65.5) [-71.097219, 42.349411]; (855.3, 95.6) [-71.097092, 42.349140]
- **Deerfield, W** (9): (794.5, -56.0) [-71.097832, 42.350504]; (792.2, -38.5) [-71.097860, 42.350346] = AGG; (811.8, 3.4) [-71.097621, 42.349969]; (818.8, 22.0) [-71.097536, 42.349802]; (824.9, 51.3) [-71.097462, 42.349539]; (831.8, 72.1) [-71.097378, 42.349352]; (840.5, 99.0) [-71.097272, 42.349110]; (838.9, 121.6) [-71.097292, 42.348906]; (838.6, 116.6) [-71.097295, 42.348951]
- **Raleigh, W** (2): (999.2, -21.7) [-71.095341, 42.350195] = AGG; (1015.0, 44.2) [-71.095149, 42.349602] = AGG
- **private west part, N** (12): (-136.0, -177.8) [-71.109155, 42.351599]; (-75.2, -172.6) [-71.108415, 42.351552]; (-42.6, -163.2) [-71.108018, 42.351468]; (-9.7, -160.1) [-71.107618, 42.351440]; (23.6, -157.4) [-71.107213, 42.351416]; (57.6, -152.5) [-71.106799, 42.351371]; (90.9, -148.7) [-71.106394, 42.351337]; (93.0, -125.0) [-71.106368, 42.351124]; (149.0, -119.8) [-71.105687, 42.351077]; (208.0, -116.6) [-71.104969, 42.351049]; (225.3, -129.5) [-71.104758, 42.351165]; (269.4, -117.2) [-71.104222, 42.351054]
- **private west part, S** (9): (-160.5, -165.4) [-71.109453, 42.351487]; (-157.7, -150.1) [-71.109419, 42.351350]; (-143.4, -154.9) [-71.109245, 42.351393]; (-110.6, -142.4) [-71.108846, 42.351281]; (93.3, -106.3) [-71.106365, 42.350956]; (119.5, -116.0) [-71.106046, 42.351043]; (177.9, -110.9) [-71.105335, 42.350997]; (235.9, -105.0) [-71.104629, 42.350944]; (262.3, -96.4) [-71.104308, 42.350867]
- **Alley 911, S** (1): (410.4, -8.6) [-71.102506, 42.350077]
- **Alley 902, E** (1): (908.1, 103.6) [-71.096450, 42.349068]
- **Alley 902, W** (2): (910.0, 73.0) [-71.096426, 42.349343]; (995.4, 76.6) [-71.095387, 42.349311]

### A2. Pay kiosks (CITY, code MS-7)

- **Bay State Rd** (26): S (350.5, -60.8) [-71.103235, 42.350547]; N (357.8, -73.1) [-71.103146, 42.350657]; S (397.3, -56.0) [-71.102665, 42.350504]; N (430.4, -63.4) [-71.102263, 42.350570]; S (450.7, -48.6) [-71.102016, 42.350437]; N (470.7, -58.2) [-71.101772, 42.350523]; S (494.8, -42.9) [-71.101479, 42.350386]; N (508.1, -53.1) [-71.101317, 42.350478]; S (567.2, -33.1) [-71.100598, 42.350298]; N (571.5, -44.5) [-71.100546, 42.350400]; N (598.4, -41.1) [-71.100218, 42.350370]; S (601.7, -28.8) [-71.100178, 42.350259]; S (651.5, -23.5) [-71.099572, 42.350211]; N (663.2, -34.1) [-71.099430, 42.350307]; N (711.9, -28.8) [-71.098837, 42.350259]; S (712.0, -16.7) [-71.098836, 42.350150]; N (779.3, -21.8) [-71.098017, 42.350196]; S (783.4, -8.9) [-71.097967, 42.350080]; N (841.3, -16.1) [-71.097262, 42.350145]; N (923.8, -8.0) [-71.096258, 42.350072]; N (982.9, -2.5) [-71.095539, 42.350022]; N (1030.5, 1.0) [-71.094960, 42.349991]; S (1042.5, 14.4) [-71.094814, 42.349870]; N (1089.0, 1.7) [-71.094248, 42.349985]; S (1117.0, 12.7) [-71.093907, 42.349886]; S (1152.8, 16.1) [-71.093472, 42.349855]
- **Granby** (2): E (345.2, -95.9) [-71.103299, 42.350862]; W (329.8, -85.9) [-71.103487, 42.350773]
- **Silber Way** (6): E (598.9, -74.8) [-71.100212, 42.350673]; W (582.1, -53.2) [-71.100417, 42.350478]; E (589.9, -20.3) [-71.100322, 42.350183]; W (575.0, -9.7) [-71.100503, 42.350087]; W (568.6, 29.3) [-71.100581, 42.349736]; E (578.9, 48.1) [-71.100455, 42.349567]
- **Deerfield** (4): E (805.2, -49.3) [-71.097702, 42.350443]; W (792.2, -39.7) [-71.097860, 42.350357]; E (821.7, 0.9) [-71.097501, 42.349992]; E (845.4, 67.8) [-71.097213, 42.349390]
- **Raleigh** (3): E (1007.8, -23.1) [-71.095236, 42.350208]; W (998.0, -11.0) [-71.095356, 42.350099]; W (1015.0, 43.2) [-71.095149, 42.349611]

### A3. Kerb ramps (CITY, layer 3, January 2008; slope of the ramp in per cent; surface CC concrete, CB concrete with brick, BR brick)

- **Bay State Rd** (10): (326.5, -63.6) [-71.103527, 42.350572] CC 4.7%; (341.0, -61.0) [-71.103350, 42.350549] CC 1.4%; (789.8, -24.0) [-71.097889, 42.350216] CB 3.6%; (804.3, -5.8) [-71.097712, 42.350052] CB 5.7%; (821.1, -17.6) [-71.097509, 42.350159] CB 3.3%; (994.0, -1.8) [-71.095404, 42.350016] CC 7.4%; (1008.6, -0.6) [-71.095227, 42.350006] CC 5.5%; (1124.3, -0.4) [-71.093818, 42.350004] CC 6.7%; (1125.3, 12.8) [-71.093807, 42.349885] CC 3.8%; (1194.8, 18.9) [-71.092961, 42.349830] CC 4.6%
- **Granby** (5): (343.3, -76.2) [-71.103323, 42.350685] CB 4.1%; (327.8, -78.8) [-71.103511, 42.350709] CC 2.9%; (313.3, 13.8) [-71.103688, 42.349876] CC 3.4%; (327.7, 16.5) [-71.103512, 42.349851] CC 2.7%; (308.1, 19.1) [-71.103751, 42.349828] CC 4.2%
- **Silber Way** (7): (580.8, -45.5) [-71.100432, 42.350409] CC 7.2%; (594.7, -43.4) [-71.100263, 42.350391] BR 7.1%; (577.8, -29.6) [-71.100469, 42.350266] CC 7.2%; (591.7, -26.8) [-71.100300, 42.350241] CB 5.9%; (578.1, 57.2) [-71.100466, 42.349486] BR 5.1%; (563.9, 55.5) [-71.100638, 42.349501] CC 4.5%; (582.5, 62.1) [-71.100412, 42.349441] BR 4.6%
- **Deerfield** (4): (817.4, -20.2) [-71.097553, 42.350182] CB 2.9%; (822.9, -2.9) [-71.097487, 42.350026] CB 3.6%; (839.7, 100.8) [-71.097281, 42.349094] CC 4.5%; (858.1, 101.4) [-71.097058, 42.349088] CC 5.4%
- **Raleigh** (4): (1001.6, 11.2) [-71.095312, 42.349899] CC 6.3%; (1019.7, 19.7) [-71.095092, 42.349823] CC 6.1%; (1021.5, 62.1) [-71.095070, 42.349441] CC 6.4%; (1036.5, 58.8) [-71.094887, 42.349471] CC 5.1%

### A4. Trees (CITY; trunk in inches at breast height)

- **Bay State Rd, N** (49): (313.9, -76.2) [-71.103680, 42.350685] Maple, Red 7; (350.9, -74.9) [-71.103230, 42.350674] Zelkova, Japanese 7; (361.9, -73.4) [-71.103096, 42.350660] Zelkova, Japanese 10; (373.1, -72.3) [-71.102960, 42.350650] Linden littleleaf 14; (384.6, -70.1) [-71.102820, 42.350630] Linden littleleaf 16; (392.8, -69.4) [-71.102720, 42.350624] Linden littleleaf 12; (401.8, -67.3) [-71.102610, 42.350605] Sweetgum 16; (410.1, -66.4) [-71.102510, 42.350597] Linden littleleaf 12; (418.3, -66.0) [-71.102410, 42.350594] Sweetgum 18; (432.3, -63.8) [-71.102240, 42.350574] Sweetgum 18; (449.0, -62.3) [-71.102036, 42.350560] Sweetgum 16; (464.7, -59.3) [-71.101845, 42.350533] Sweetgum 18; (478.3, -57.5) [-71.101680, 42.350517] Sweetgum 19; (498.8, -54.9) [-71.101430, 42.350494] Sweetgum 19; (526.8, -51.1) [-71.101090, 42.350460] Sweetgum 22; (544.0, -48.9) [-71.100880, 42.350440] Sweetgum 25; (558.8, -46.5) [-71.100700, 42.350418] Sweetgum 24; (608.1, -41.4) [-71.100100, 42.350372] Linden littleleaf 17; (627.8, -37.8) [-71.099860, 42.350340] Linden littleleaf 18; (640.2, -37.6) [-71.099710, 42.350338] Cherry, Sargent 2; (658.2, -34.5) [-71.099490, 42.350310] Linden littleleaf 16; (667.3, -33.8) [-71.099380, 42.350304] Maple, Norway 17; (676.6, -32.5) [-71.099266, 42.350292] Linden littleleaf 16; (693.6, -31.7) [-71.099060, 42.350285] Linden littleleaf 'Greenspire' 8; (713.6, -28.9) [-71.098816, 42.350260] Linden littleleaf 'Greenspire' 7; (729.3, -27.0) [-71.098625, 42.350243] Linden, Silver 9; (741.2, -26.1) [-71.098480, 42.350235] Basswood, American 38; (826.7, -18.5) [-71.097440, 42.350166] Maple, Norway 17; (844.0, -16.3) [-71.097230, 42.350147] Sweetgum 24; (877.7, -12.6) [-71.096820, 42.350113] Sweetgum 30; (894.1, -11.7) [-71.096620, 42.350105] Sweetgum 26; (902.3, -10.9) [-71.096520, 42.350098] Linden littleleaf 15; (916.3, -11.7) [-71.096350, 42.350105] Sweetgum 15; (927.5, -9.1) [-71.096214, 42.350082] Sweetgum 31; (940.1, -6.7) [-71.096060, 42.350060] Sweetgum 15; (953.8, -6.2) [-71.095894, 42.350056] Sweetgum 28; (968.1, -4.4) [-71.095720, 42.350040] Sweetgum 29; (986.1, -3.3) [-71.095500, 42.350030] Sweetgum 22; (1021.5, -1.6) [-71.095070, 42.350014] Oak, Shingle 22; (1047.8, 1.1) [-71.094750, 42.349990] Oak, Shingle 19; (1061.7, 1.4) [-71.094580, 42.349987] Oak, Shingle 16; (1077.3, -0.0) [-71.094390, 42.350000] Oak, Shingle 19; (1095.4, 0.6) [-71.094170, 42.349995] Oak, Shingle 18; (1112.7, 0.6) [-71.093960, 42.349995] Oak, Shingle 17; (1120.9, -0.7) [-71.093860, 42.350006] Oak, Shingle 18; (1128.7, -0.7) [-71.093765, 42.350006] Oak, Shingle 18; (1142.3, -0.7) [-71.093600, 42.350006] Oak, Shingle 22; (1162.8, -2.2) [-71.093350, 42.350020] Linden littleleaf 19; (1173.5, -3.3) [-71.093220, 42.350030] Zelkova, Japanese 12
- **Bay State Rd, S** (59): (282.3, -82.3) [-71.104065, 42.350740] Maple, Norway 17; (287.3, -78.7) [-71.104004, 42.350708] Maple, Norway 16; (293.4, -74.5) [-71.103930, 42.350670] Maple, Norway 17; (303.6, -68.9) [-71.103806, 42.350620] Maple, Norway 15; (313.1, -65.6) [-71.103690, 42.350590] Maple, Norway 17; (347.2, -61.2) [-71.103275, 42.350550] Oak, Swamp White 2; (360.8, -60.0) [-71.103110, 42.350540] Sweetgum 16; (378.0, -57.5) [-71.102900, 42.350517] Sweetgum 20; (388.2, -55.8) [-71.102776, 42.350502] Sweetgum 18; (403.5, -53.7) [-71.102590, 42.350483] Sweetgum 20; (415.0, -52.0) [-71.102450, 42.350468] Sweetgum 16; (432.7, -50.7) [-71.102234, 42.350456] Sweetgum 18; (445.4, -48.6) [-71.102080, 42.350437] Sweetgum 18; (462.2, -46.0) [-71.101875, 42.350414] Sweetgum 24; (475.8, -43.9) [-71.101710, 42.350395] Linden littleleaf 16; (486.1, -43.4) [-71.101585, 42.350390] Empty Pit/Planting Site 0; (499.6, -41.4) [-71.101420, 42.350372] Sweetgum 16; (524.3, -37.8) [-71.101120, 42.350340] Sweetgum 12; (540.7, -35.9) [-71.100920, 42.350323] Sweetgum 18; (550.6, -34.1) [-71.100800, 42.350307] Sweetgum 16; (562.9, -32.9) [-71.100650, 42.350296] Sweetgum 18; (604.0, -27.4) [-71.100150, 42.350246] Horsechestnut 9; (618.3, -25.2) [-71.099976, 42.350227] Horsechestnut 18; (666.5, -21.1) [-71.099390, 42.350190] Hackberry, Northern 3; (683.7, -18.9) [-71.099180, 42.350170] Hackberry, Northern 2; (705.5, -17.8) [-71.098915, 42.350160] Maple, Red 3; (718.6, -15.1) [-71.098755, 42.350136] Oak, Pin 5; (750.3, -12.2) [-71.098370, 42.350110] Oak, Swamp White 7; (765.1, -10.9) [-71.098190, 42.350098] Oak, Northern Red 9; (775.8, -9.1) [-71.098060, 42.350082] Hophornbeam, Eastern 2; (786.4, -8.3) [-71.097930, 42.350075] Elm 2; (797.1, -6.7) [-71.097800, 42.350060] Oak, Northern Red 6; (837.8, -3.3) [-71.097305, 42.350030] Linden littleleaf 21; (852.2, -1.6) [-71.097130, 42.350014] Linden littleleaf 19; (864.1, -2.0) [-71.096985, 42.350018] Sweetgum 20; (880.1, 1.4) [-71.096790, 42.349987] Sweetgum 25; (894.9, 2.2) [-71.096610, 42.349980] Sweetgum 27; (906.7, 3.3) [-71.096466, 42.349970] Sweetgum 16; (924.9, 5.2) [-71.096245, 42.349953] Sweetgum 30; (941.8, 6.1) [-71.096040, 42.349945] Sweetgum 25; (953.8, 7.0) [-71.095894, 42.349937] Sweetgum 25; (968.9, 8.9) [-71.095710, 42.349920] Linden littleleaf 15; (987.8, 10.8) [-71.095480, 42.349903] Sweetgum 25; (1025.2, 14.1) [-71.095024, 42.349873] Elm, Accolade 6; (1042.8, 14.5) [-71.094810, 42.349870] Zelkova, Japanese 5; (1059.3, 14.5) [-71.094610, 42.349870] Zelkova, Japanese 6; (1098.7, 13.8) [-71.094130, 42.349876] Zelkova, Japanese 6; (1111.0, 12.5) [-71.093980, 42.349888] Zelkova, Japanese 6; (1120.6, 12.5) [-71.093864, 42.349888] Zelkova, Japanese 6; (1130.8, 10.0) [-71.093740, 42.349910] Elm, Accolade 10; (1139.8, 19.7) [-71.093630, 42.349823] Maple, Red 3; (1139.3, 10.0) [-71.093636, 42.349910] Elm, Accolade 10; (1148.8, 16.7) [-71.093520, 42.349850] Maple, Red 4; (1148.8, 10.0) [-71.093520, 42.349910] Elm, Accolade 10; (1157.1, 13.8) [-71.093420, 42.349876] Maple, Red 3; (1157.1, 8.2) [-71.093420, 42.349926] Elm, Accolade 10; (1173.5, 26.7) [-71.093220, 42.349760] Maple, Red 2; (1183.4, 22.2) [-71.093100, 42.349800] Maple, Red 14; (1178.4, 24.5) [-71.093160, 42.349780] Hornbeam, American 3
- **Granby, E** (11): (345.6, -100.7) [-71.103294, 42.350906] Zelkova, Japanese 8; (344.3, -94.0) [-71.103310, 42.350845] Zelkova, Japanese 8; (343.1, -86.4) [-71.103325, 42.350777] Zelkova, Japanese 9; (336.8, -52.6) [-71.103402, 42.350473] Elm, Hybrid 5; (335.9, -43.5) [-71.103412, 42.350391] Elm, Hybrid 5; (334.4, -36.6) [-71.103431, 42.350329] Elm, Hybrid 5; (331.2, -18.3) [-71.103470, 42.350164] Elm, Hybrid 5; (330.5, -10.3) [-71.103478, 42.350093] Elm, Hybrid 5; (329.1, -4.2) [-71.103496, 42.350038] Elm, Hybrid 5; (327.9, 3.5) [-71.103510, 42.349968] Elm, Hybrid 5; (326.9, 9.9) [-71.103522, 42.349911] Elm, Hybrid 5
- **Granby, W** (7): (332.4, -104.2) [-71.103455, 42.350937] Maple, Red 5; (329.9, -87.2) [-71.103485, 42.350784] Maple, Red 5; (323.8, -50.0) [-71.103560, 42.350450] Linden littleleaf 21; (321.8, -42.7) [-71.103584, 42.350384] Honeylocust 22; (318.8, -25.6) [-71.103620, 42.350230] Linden littleleaf 19; (318.0, -15.6) [-71.103630, 42.350140] Linden littleleaf 19; (313.9, 3.6) [-71.103680, 42.349968] Linden littleleaf 8
- **Silber Way, E** (8): (599.6, -77.4) [-71.100203, 42.350696] Elm, Accolade 2; (598.3, -68.2) [-71.100220, 42.350613] Maple, Sugar 9; (597.0, -53.7) [-71.100235, 42.350483] Maple, Norway 20; (585.1, 16.7) [-71.100380, 42.349850] Maple, Red 9; (583.9, 26.0) [-71.100395, 42.349766] Scheduled Planting Site - Fall 2026 0; (581.8, 39.6) [-71.100420, 42.349644] Maple, Red 10; (581.0, 45.1) [-71.100430, 42.349594] Maple, Red 7; (579.4, 51.5) [-71.100450, 42.349537] Maple, Red 11
- **Silber Way, W** (10): (583.9, -72.3) [-71.100395, 42.350650] Maple, Norway 10; (581.8, -55.6) [-71.100420, 42.350500] Oak, Willow 3; (576.9, -24.9) [-71.100480, 42.350224] Zelkova, Japanese 25; (575.2, -15.1) [-71.100500, 42.350136] Elm 2; (573.6, -6.7) [-71.100520, 42.350060] Linden, Silver 2; (572.8, 1.1) [-71.100530, 42.349990] Elm 2; (569.5, 21.8) [-71.100570, 42.349804] Scheduled Planting Site - Fall 2026 0; (567.0, 33.7) [-71.100600, 42.349697] Maple, Red 8; (566.2, 40.0) [-71.100610, 42.349640] Maple, Red 8; (565.1, 46.7) [-71.100624, 42.349580] Maple, Red 10
- **Deerfield, E** (10): (804.5, -51.1) [-71.097710, 42.350460] Ginkgo 7; (804.5, -46.5) [-71.097710, 42.350418] Ginkgo 6; (807.0, -38.9) [-71.097680, 42.350350] Ginkgo 6; (808.3, -34.1) [-71.097664, 42.350307] Ginkgo 6; (824.6, 12.2) [-71.097466, 42.349890] Maple, Red 2; (829.2, 21.1) [-71.097410, 42.349810] Maple, Red 3; (837.4, 44.7) [-71.097310, 42.349598] Zelkova, Japanese 2; (844.0, 63.8) [-71.097230, 42.349426] Sweetgum 9; (845.8, 74.9) [-71.097207, 42.349326] Honeylocust, Thornless 3; (853.5, 95.0) [-71.097113, 42.349146] Honeylocust, Thornless 3
- **Deerfield, W** (12): (793.8, -58.4) [-71.097840, 42.350525] Ginkgo 10; (793.8, -53.4) [-71.097840, 42.350480] Ginkgo 7; (805.3, -1.1) [-71.097700, 42.350010] Honeylocust 7; (809.4, 7.0) [-71.097650, 42.349937] Honeylocust 7; (811.9, 15.6) [-71.097620, 42.349860] Honeylocust 6; (815.2, 23.9) [-71.097580, 42.349785] Honeylocust 7; (818.5, 32.2) [-71.097540, 42.349710] Honeylocust 9; (824.2, 51.9) [-71.097470, 42.349533] Honeylocust 8; (827.1, 60.4) [-71.097435, 42.349457] Honeylocust 8; (830.8, 68.9) [-71.097390, 42.349380] Honeylocust 8; (833.3, 78.2) [-71.097360, 42.349297] Honeylocust 8; (839.0, 91.8) [-71.097290, 42.349174] Honeylocust 8
- **Alley 911, S** (2): (332.6, -25.0) [-71.103453, 42.350225] Elm, Hybrid 5; (570.7, 14.5) [-71.100555, 42.349870] Zelkova, Japanese Green Vase 2
- **Alley 902, E** (2): (908.2, 102.7) [-71.096448, 42.349077] Elm, Princeton 3; (1005.0, 68.5) [-71.095270, 42.349384] Planetree, London 8

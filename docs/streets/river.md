# BU Bridge, University Road, Storrow Drive, the footbridges, the river path, BU Beach

Study for the street rebuild. Read on 2026-12-22 against branch realism/streets. Nothing in the source was changed, built,
served or tested.

How each fact is known: READ (a document says so), LOOK (seen in an openly published photo, with its date), MAP
(OpenStreetMap, live tiles), CITY (Boston's open lists of lamps, signs, hydrants), CODE (read or run from the branch),
ESTIMATE. What could not be settled is in section 10. Sizes and colours read off a photo are always ESTIMATE, even where the
thing itself is LOOK. Letters in square brackets, such as [K7], are the photos in section 11.

A second pass on the same day checked the first draft against more photos, two of them from autumn 2025 on this very path, and
against the branch again. It corrected the outer edge of the bridge along the arches, the number of bridge lamps, the river fence,
the median, the path's centre line and colour, the chapel stair, and the tree counts. What is written here now is the corrected state.

Since 27 December 2026 the parkway, the path and the water lie 1 to 4 m under the campus in the game: heights and what is open are in
`refs/survey/river-slope.md`.

Places are world metres (x east, z south) followed by lng, lat. Sister studies give the common parts and are not repeated:
`surfaces.md` (asphalt, concrete, kerb, pad), `markings_covers.md`, `poles_signs.md`, `planting.md`, `furniture.md`,
`central.md` (block F holds the avenue side of the bridge junction). All lettering on signs, plates, boulders and banners is
"blank" here.

## 0. The short version

1. **The bridge is the biggest gap.** In the model it is a flat grey stripe 11.4 m wide with two pale stripes beside it. In
   life it is 12.4 m between two low rails, with green bike lanes at both edges, a walk of about 3 m each side behind a low
   concrete kerb wall and metal rail, and a 1.5 m stone-coloured parapet that gives way to an **open steel lattice railing** along
   the arches. It has ten pairs of tall green lamps, and lamps hung on the arches. We draw none of it.
2. **The model has the wrong lanes on the bridge:** one each way. MAP and photos show three: one toward the avenue, two toward
   Cambridge, opening to three toward the avenue at the junction. No paint at all is drawn on any deck (`src/markings.js:179`, `:212`).
3. **Storrow Drive is walled in on both sides.** Green steel **picket fence** on the river side, **two** green guard rails, one for
   each carriageway, on a narrow raised median full of weeds, and a tall rough stone wall on the city side from about x 337 to
   x 700. The model has bare asphalt meeting grass.
4. **Everything metal here is dark teal-green,** not black: fence, guard rail, lamp posts, bridge railing. That one colour
   tells you that you are on the river side.
5. **Lamps: 131 real positions in this belt** (CITY). The model puts 75 there by rule; 13 of those are within 5 m of a real one.
   They are 3.2 m black path lamps, where most real ones are tall green posts with a long bent arm.
6. **The two footbridges are flat paint.** The chapel one has 24 steps up and 18 down and no ramp; the Silber Way one has long
   ramps, cream rails and a green girder. Both cross 4 m or more above the cars.
7. **BU Beach is worn lawn with big trees,** coloured deck chairs, a boulder, pale concrete lamp posts and brick paths. We draw even green.
8. **The river path is mid-grey asphalt with a yellow dashed centre line** and white SLOW and LOOK signs painted on it since
   October 2025. We draw a plain cream ribbon.

## 1. BU Bridge

*What makes it different: the only place where you stand high above everything, with steel arches over the road and wind-worn
concrete at your hand.*

### 1.1 Across the bridge, west to east

Worked out from the mapped lines at eight points from z -170 to z -380; they agree within 0.4 m (MAP). READ in the repo survey:
"about 40 ft wide", which is 12.2 m, and the rail lines give 12.4 m.

| Offset from the road line | Thing | Size | Look | Source |
|---|---|---|---|---|
| -9.5 | West parapet | 1.5 m high (tag); concrete | tan-grey `#C9BFA6`, pitted, flat coping about 0.1 m proud, taller block every 15 to 20 m; black streaks under the coping. **Not along the arches: see below** | MAP; LOOK [K1] [K3] 2018, 2022 |
| -9.5 to -6.6 | West walk | 2.9 m | concrete, two panels wide, `#C9BBA0`, one panel in many newer and paler; weeds in the joints and at the kerb wall | MAP; LOOK [S1] [S2] |
| -6.6 | Kerb wall and rail | wall about 0.45 m high, 0.3 m wide; rail top about 0.8 m | tan concrete with a sloped face, chipped, tar-black foot; one flattened grey tube about 0.12 m deep on dark splayed posts about 2.5 m apart | LOOK [S2] [K1] [K3]; sizes ESTIMATE |
| to about -5.0 | Bike lane, toward the avenue | about 1.5 m | green, white line 0.15 m on the road side, bike symbol and arrow | LOOK; width ESTIMATE |
| middle | three lanes | about 3.1 m each | black-grey, dull; double yellow line between one lane going south and two going north; white dashes between the two | LOOK [K1] [K3] 2018, 2022; MAP `lanes=3` |
| to 5.8 | Bike lane, toward Cambridge | about 1.5 m | same green | LOOK [S1] |
| 5.8 | Kerb wall and rail | as west | as west | MAP; LOOK |
| 5.8 to 9.3 | East walk | 3.5 m, 3.1 m at the north end | as west | MAP |
| 9.3 | East parapet | 1.5 m | as west; also not along the arches | MAP; LOOK |

**Lane widths, checked in a photo.** Scaling [K1] by the known 12.4 m from rail to rail gives, west to east: bike lane 1.5 to 1.7, one
lane 2.6 to 2.8, two lanes 3.2 each, bike lane 1.5 to 1.75 m (ESTIMATE, plus or minus 0.3). The bridge project's own words are "two
5-foot bike" lanes, 1.52 m (READ [R2]), in a bridge "40-foot-wide" (READ [R3]): five feet and three times ten feet and five
feet make 40. **Build 1.55, 3.1, 3.1, 3.1, 1.55.** That puts the double yellow line at about -2.0. One document says otherwise about the
lanes: "one lane entering the bridge in each direction, transitioning on the bridge to two lanes exiting" (READ [R2], as of
December 2011). Photos of 2018, 2022 and 2023 at both ends and in the middle show two lanes toward Cambridge and one toward the
avenue along the whole span, so follow the photos.

**The outer edge along the arches (z -244 to -300).** No stone parapet here. An open grey steel railing about 1.2 to 1.4 m high: round top
tube about 80 mm, square posts with a ball cap about every 2 m, a panel of crossed flat bars (lattice) between a rail near the top
and two rails at the foot. On the road side, wide flat steel hangers about 0.5 m broad, riveted at the edges, come down from the arch
every 2.5 m or so and stand **on top of the kerb wall**; the grey tube rail runs in front of them without a break (LOOK [K1] frame
1797, 8 Nov 2018; sizes ESTIMATE). MAP draws one 1.5 m wall straight through and is wrong on this point.

**Lines to build along (MAP):** east parapet (-261.5, -155.5), out to (-258.6, -155.2), (-256.1, -180.7); then from (-258.9, -180.9)
straight to (-238.8, -386.3). West parapet (-280.2, -157.5), out to (-283.2, -157.7), (-280.9, -183); then from (-277.6, -182.7) to
(-257.3, -387.4). The two jogs of about 3 m at z -181 and -183 are the mouths of the stairs. East kerb wall (-265.1, -154.9), (-260.2,
-203.7), (-241.9, -386.5). West kerb wall (-254.2, -387.3), (-277.6, -153.8), then the curve (-281.4, -145.5), (-285.3, -136.6),
(-286.8, -129.5), (-289.3, -100.1).

Rail to rail 12.4 m. Parapet to parapet 18.8 m. Deck from (-271.9, -144.7) [-71.110809, 42.351301] to (-247.6, -386.9) [-71.110513, 42.353479], 243 m (MAP).

**Paint**
- Green coat: 2023 `#4F8F4E` going olive `#6E7A4C` toward the kerb, where dirt lies in the last 0.3 m; crazed and cracked in
  places [S1]. The new coat at the avenue end is much brighter, about `#8CC25C` in sun [S2], June 2025.
- The white line at the bike lane is 0.15 m, cracked across every few centimetres when old, with bites missing [S1].
- Two yellow lines about 0.1 m each with a 0.1 m gap. White dashes about 3 m long, 9 m apart (LOOK; sizes ESTIMATE).
- A dark band of newer asphalt right across the road at joints, about 1.5 m wide, near z -210 [K3]. Iron drains in the green
  lane against the kerb wall, near z -210 and z -290, with silt round them [K3] (LOOK 2022).

**Lamps.** Ten pairs of green posts, behind the rail on both walks, opposite each other, about 26 m apart, arms over the road (MAP,
all tagged as bent masts; the arches fill the one long gap, z -230 to -308). Post about 9 m, square flared foot about 0.45 m wide and
0.8 m high, sitting on a round concrete pad [S1]; pointed cap; paint chips and stickers up to 3 m [K3]. The heads were bells in Nov 2018
[K1] and are **flat LED heads** in Nov 2022 [K3] and Oct 2023 [S1]. Draw flat heads. **More lamps hang on the arches,** on a short curved
arm at the knee where the cross frame meets the arch, seen on both sides (LOOK [K1] 2018, bell heads then); CITY has two of them
on the east side, (-253.9, -258.7) [-71.110590, 42.352327] and (-252.4, -273.9) [-71.110571, 42.352463]. Positions in section 7.

**Arches.** Two steel arch trusses, riveted, pale grey `#9BA19C` with a green cast, rise between road and walk; flat criss-cross frames
join them overhead [K1] [K3]. **They stand between about z -244 and z -300,** feet at (-262, -244) [-71.110688, 42.352194] and (-256.3, -300) [-71.110619, 42.352698]
on the road line: worked out from [K3] frames 121 and 126 with the mapped lamps as a scale (ESTIMATE, plus or minus 4 m), and it fits
the lamp gap and the river bank at z -240 (MAP). At each of the four feet, behind the walk, stands a carved pale concrete pylon about
5 m long, 5 m above the walk, with an arched niche facing the road and a dark metal shield in it (leave the shield blank): south pair
about z -242 to -247, north pair about z -300 to -305. They are building-size objects, not street parts, but the bridge is not
the bridge without them.

**Under the deck.** The single rail track crosses beneath at a slant, (-287, -239), (-234, -287), (-178, -340), on its own low girder bridge
(MAP), its whole side covered in red and white scrawl (LOOK [E3] 2025; draw blots, no words). River piers of grey concrete, 3.3 m high (MAP).

### 1.2 The south approach, z -145 to z -90

| | West side | East side |
|---|---|---|
| Edge | kerb wall and rail go on, curving round the corner at the avenue; the rail ends in a downward bend [S2] | the kerb wall stops near (-265, -154) [-71.110725, 42.351385] with a sloped end; from there south only a granite kerb about 0.18 m high [K3] |
| Behind the walk | green picket railing over the bank, then a black fence at the turnpike [S2] | green picket railing over the bank [S1] [K3] |
| Walk | about 2.5 m; concrete, weeds 0.2 to 0.3 m tall at the rail foot [S2] | about 3 m, two panels, iron cover about 0.6 m and a small square one near (-268, -140) [-71.110761, 42.351259] [K3] |
| Bike | **at the kerb, bright green, swinging right with the curve** [S2] | at the kerb, green, symbol and arrow [K3] |

- **Green picket railing:** about 1.1 m high; round top rail about 60 mm; round posts about 100 mm with a low cap, every
  2.4 m or so; square bars about 0.12 m apart; stands in a bare soil strip behind a thin concrete edge [S1] [S4] (LOOK; sizes ESTIMATE).
- **Lanes at the avenue (June 2025, [S2]):** next to the double yellow, one lane straight on; then two right-turn lanes, each with
  arrow, the word ONLY and a second arrow; solid white lines for the last 20 m or so, short fat dashes (about 0.3 x 0.6 m) before
  that; the green bike lane is **right of both turn lanes**. Before 2025 it ran between the lanes; the repo survey's "pocket lane"
  and the photo [S1] far left show that older state. Do not build it.
- Green crossing band with white short dashes takes riders over the avenue [S2] [S3].
- Bike signals: three round lamps with a lit bicycle, on black posts with a black cast foot; one high on the near post, one
  across the road [S3]. Riders go while the two right-turn lanes wait (READ [S-text]).
- Yellow speed plate on a lamp post at (-289.4, -107.6) [-71.111022, 42.350968]; big green guide sign 3.2 x 2.0 m, seen from behind as pale ribs, at
  (-281.5, -151.7) [-71.110926, 42.351364]; lane sign 0.76 m square at (-278.4, -151.4) [-71.110888, 42.351362] (CITY sizes and places; LOOK).

**Crossings at the junction (all MAP: ladder, push button, sound, pads unless said)**

| Where | Length | Kerb nodes |
|---|---|---|
| Bridge mouth, west half (-284, -87.7) [-71.110956, 42.350789] | 13 m | lowered, pad (-291.3, -87.7) [-71.111045, 42.350789] |
| Bridge mouth, east half (-273, -88.9) [-71.110822, 42.350799] | 8 m | lowered, pad (-269.4, -89.5) [-71.110778, 42.350805] |
| Slip by the east corner (-265.7, -81.3) [-71.110733, 42.350731] | 4 m | lowered, pad (-265.5, -83.7) [-71.110731, 42.350753] |
| Avenue, west side (-300.4, -74) [-71.111156, 42.350665] | 13 m | flush, pad (-299.7, -81) [-71.111147, 42.350728] |
| Avenue, east side (-267.5, -70.3) [-71.110755, 42.350632] | 17 m | flush, pads (-269, -62.1) [-71.110773, 42.350558] and (-269.1, -61.2) [-71.110775, 42.350550] |

### 1.3 Stairs down to the river

- West stair: top at the walk near (-279, -182) [-71.110895, 42.351637], foot near (-277, -198) [-71.110871, 42.351781]. East stair: top (-257, -180) [-71.110627, 42.351619], foot (-256, -194) [-71.110615, 42.351745].
  Each 43 metal steps, 2 m wide, handrail (MAP). Both run **alongside the bridge just outside the parapet,** heading north, and
  are entered through the 3 m jogs in the parapet at z -181 (east) and z -183 (west) (MAP). 43 steps of 0.17 m make the deck about **7.3 m** above the ground there (ESTIMATE).
- Look: chequered steel plates, rusty edges; solid green steel side screens; the great tan flank of the bridge beside you, stained
  and patched [B1] (LOOK, older photo, about 2001). A university article of 2009 calls the stairs rusted over (READ [R1]).
- At the foot an asphalt walk 2 m wide runs under the arch and out to University Road, (-173, -158) [-71.109605, 42.351421] (MAP). A short brick walk
  1 m wide goes from (-248, -180) [-71.110518, 42.351619] to the east foot (MAP). There is **no** mapped way across the road from the stair foot to the
  river path; people run across (READ, older page [B-text]). Do not paint a crossing.

### 1.4 North end, Cambridge

- One green lane at each kerb splits off into the circle; hatched white wedge and a green box with arrow at (-241, -414) [-71.110433, 42.353723] [K3].
- Crossings with ladder, pads and buttons at (-255.7, -407.9) [-71.110612, 42.353668], (-241.3, -408.4) [-71.110436, 42.353673], (-227, -414.7) [-71.110262, 42.353729] (MAP). Pads there are **yellow** and
  fan along the kerb; white bars edge a green bike stripe [S5] (June 2025).
- The path east of the bridge was widened to about 14 ft, 4.3 m (READ [S-text]); new black asphalt, pale concrete slab at each
  crossing, the same green picket railing, signals with yellow-rimmed back plates on pale posts [S4].
- Brick overpass on brick piers with pale stone caps, dark netting hung on its face [K3].

## 2. University Road, avenue to the ramps

From (-172, -52) [-71.109593, 42.350468] to (-163, -153) [-71.109484, 42.351376], 103 m, one lane each way, asphalt (MAP). *What makes it different: a short, tree-shaded chute
from the avenue down to the parkway, with a steel frame hanging over its end.*

| | West side | East side |
|---|---|---|
| Walk | concrete, from (-183, -69) [-71.109727, 42.350621] to (-169, -154) [-71.109557, 42.351385] (MAP) | concrete, from (-170, -66) [-71.109569, 42.350594] to (-147, -166) [-71.109289, 42.351493] (MAP) |
| Kerb | lowered with pad at (-182.3, -69.1) [-71.109718, 42.350621] | lowered with pad at (-171.8, -66.9) [-71.109591, 42.350602]; raised, no pad, at (-157.4, -152.8) [-71.109415, 42.351374] (MAP) |
| Lamps (CITY) | (-174.6, -114.3) [-71.109625, 42.351028], (-172.2, -154.8) [-71.109595, 42.351392] | (-169.7, -72.8) [-71.109565, 42.350655], (-168.6, -61.2) [-71.109552, 42.350550] |
| Furniture | bike rack for 7 at (-174.8, -139.6) [-71.109627, 42.351255]; benches (-170.5, -150.5) [-71.109575, 42.351353] and (-170, -152.3) [-71.109569, 42.351370] (MAP) | waste bin (-160.8, -78.3) [-71.109457, 42.350704] (MAP) |
| Hydrant | (-173, -126.9) [-71.109605, 42.351141] (CITY) | none listed |
| Signs | speed plate 0.61 x 1.22 m at (-174.8, -115.5) [-71.109627, 42.351039]; no-parking plates (-170.4, -142.8) [-71.109574, 42.351284], (-170.1, -73.7) [-71.109570, 42.350663] (CITY) | |
| Trees | 8 ginkgo on the road, trunk about 0.43 m, about 15 m tall (`planting.md`) | |

- Crossing at the avenue end (-177.7, -68.1) [-71.109662, 42.350612]: ladder, signals, button, pads (MAP). Right turn only out of the road (MAP).
- The three walks across the top are **unmarked**: (-163, -153) [-71.109484, 42.351376], (-172.8, -165.5) [-71.109603, 42.351488], (-181.9, -76.8) [-71.109714, 42.350691] (MAP `crossing:markings=no`).
- **Height frame** at (-147, -172) [-71.109289, 42.351547]: grey-white steel posts and beam over the lane, wide low board 3.0 x 1.4 m, warning diamond,
  striped hanging bar, amber lamps (LOOK [C66], CITY sizes; MAP: 12 ft 0 in at (-145.9, -171.1) [-71.109275, 42.351539]).
- Lot barrier arm (-208.7, -82.7) [-71.110040, 42.350744]; bus stop (-208.1, -73.7) [-71.110032, 42.350663] with bench and light, no bin (MAP). Shelter: flat roof on dark posts,
  glass sides, on the wide concrete walk; brick strip about 0.6 m along the kerb; green dashed bike lane beside it with dark
  drains at the kerb; white wooden booth with a hipped roof behind [K1] [K3] (LOOK 2018, 2022).

## 3. Storrow Drive and Soldiers Field Road

Two one-way roads, two lanes each, centre lines 10.0 to 10.4 m apart all the way from x -300 to x 700 (MAP). 40 mph, lit.

### 3.1 Across the road, river to city

| Thing | Size | Look | Source |
|---|---|---|---|
| **River fence** | 1.1 to 1.3 m high | dark teal-green steel **pickets,** flat, about 40 to 50 mm wide with gaps about as wide; they stand 0.15 m above the top rail; a second rail 0.25 m below the first; square posts with flat caps every 2.4 m or so. You see the cars through it when you face it; **at a slant, and from a car, it closes to a solid green wall** | LOOK [E1] [E3] autumn 2025; [C65] [K4] [K7n]; sizes ESTIMATE |
| Verge | 1 to 2 m | bare dirt, leaves, thin grass | LOOK [K7n] |
| Kerb | about 0.15 to 0.2 m high | low, tan-grey, worn, leaning in places | LOOK [C65] [K4] |
| Right edge line | 0.1 to 0.15 m, about 0.3 m from the kerb | white, solid, chipped | LOOK [K4] [K7] |
| Lanes | two, about 3.4 m each | smooth, a polished track in each wheel path and a darker strip between, long sealed cracks; **pale warm grey `#B5AFA5` in sun** [E3], blue-black at dusk and in the wet [K7] | LOOK; ESTIMATE |
| Lane line | dash about 4.4 m, gap about 7.8 m (the dash is 0.36 of the repeat in [K4], against 0.25 on the bridge) | white | LOOK; sizes ESTIMATE, from a 12.2 m repeat |
| Left edge line | 0.1 to 0.15 m, right against the median kerb | **yellow, solid** | LOOK [K7] |
| **Median** | about 3 m kerb to kerb | raised 0.15 to 0.2 m; pale worn concrete slab at the edges, gravel, dirt and weeds to 0.4 m in the middle, kerbs both sides, black foot | LOOK [K7] [E3]; ESTIMATE |
| **Median rails: two** | tops about 0.75 m, 2.5 to 3 m apart | one dark green W-shaped steel beam for **each** carriageway, facing it, on short green posts with a block behind the beam, about 1.9 m apart, about 0.3 m behind the kerb; amber reflector on every second or third post; plates stand between the two | LOOK [E3] 2025, [K7] 2022, [K4], [C74] |
| City-side kerb | as river side | grass or bark mulch behind it | LOOK [K4] |

**The road is narrower than ours.** The lines of the two roads lie 10.2 m apart (MAP). Two photos from two places, each scaled on its own,
give a roadway of 7.0 to 7.4 m and a median of about 3 m ([E3] from the chapel stair, [K4] frames 1702 and 1736); the map's rough tag
says 6.7 m. The model has 8.1 m, which leaves only 2 m. **Use 7.2 m and a 3.0 m median** (ESTIMATE, plus or minus 0.4). Inside the 7.2:
0.15 m, yellow line, 3.4, dashes, 3.4, white line, about 0.4 m of grit and leaves to the kerb.

### 3.2 Block by block

| Stretch | City side | River side | Things |
|---|---|---|---|
| **West of the rail bridge,** x -420 to -310 | guard rail, green, then a wild bank | guard rail; path behind trees | rail bridge (-304.8, -218.1) [-71.111209, 42.351961]: grey-green riveted girder, rust, painted scrawl, round pier with yellow and black chevrons in the median, yellow board 3.5 x 0.6 m, 11 ft 0 in [K4] [K7] [C25] |
| **Under the BU Bridge,** x -290 to -245 | grass bank, asphalt walk under the arch | grass, boathouse: cream boards, white trim, grey shingle hipped roof (LOOK [E1] 2025; the roof was green in [B2]) | wide concrete arch, pale ring of stones, brown rubbed face [C64] [B3] |
| **Bridge to the ramp,** x -245 to -150 | grass with trees, no rail; car park behind; walk 2 m | green picket fence | off-ramp leaves at (-221, -198) [-71.110189, 42.351781], one lane, 5.5 m (MAP); blue sign 1.4 x 0.9 m on a timber post (-218.6, -185) [-71.110160, 42.351664]; do-not-enter plate (-180.1, -185.2) [-71.109692, 42.351666] |
| **On-ramp to the chapel,** x -150 to 70 | on-ramp joins at (-5, -167) [-71.107561, 42.351502]; dark tree belt, brown leaf litter to the kerb, no grass | green fence; line of big trees | give way (-51.3, -167.2) [-71.108124, 42.351504] (MAP), yield plates (-77.3, -166.6) [-71.108441, 42.351498], (-75.3, -173.4) [-71.108416, 42.351559] (CITY) |
| **BU Beach,** x 70 to 330 | **grass bank rises from the kerb** with bark mulch and big trees, white arch sculpture at the top [K4] | green fence, path close behind | chapel footbridge at x 79; lamp posts on tall square concrete feet [K4] |
| **The stone wall,** x 337 to 560 | grass strip 3 to 4 m, then **rough stone wall** 2 to 3 m: big grey blocks about 0.5 m high, smooth concrete band above, black iron fence on top, ivy; brick house backs over it [K4] | green fence, wide park | hexagon plate (490, -112.8) [-71.101537, 42.351014] leaning about 15 degrees [C116] |
| **Silber Way to x 720** | wall goes on, painted scrawl on it; **a broken lay-by** at (603, -90) [-71.100162, 42.350809]: crazed asphalt, loose stones, kerb set back 3 m [K4] [K7] | green fence; hydrant (642.3, -105.6) [-71.099684, 42.350950] | overhead green signs 3.7 x 1.7 m (696.6, -85.6) [-71.099023, 42.350770] and 3.0 x 1.7 m (696.9, -90.6) [-71.099020, 42.350815] |

**More plates (CITY, size and place; lettering blank).** Low-bridge diamonds 0.76 m at (-228.4, -204.5) [-71.110279, 42.351839], (-227.1, -213.5) [-71.110264, 42.351920],
(183.9, -155.6) [-71.105262, 42.351399], (492.1, -102.3) [-71.101512, 42.350920], (680.4, -95.3) [-71.099220, 42.350857], (680.8, -104.6) [-71.099215, 42.350941]. Tall hexagons 0.61 x 1.07 m at (20.8, -169.7) [-71.107247, 42.351526], (182.5, -146.6) [-71.105279, 42.351318].
Speed plates 0.61 x 0.76 m on lamp posts (-403.7, -233.4) [-71.112413, 42.352099], (351.9, -135.7) [-71.103218, 42.351220]. Emergency-parking plates 0.61 x 0.46 m (262, -145.8) [-71.104312, 42.351311],
(510.8, -121.1) [-71.101284, 42.351089], (686.3, -105) [-71.099149, 42.350944]. Green guide sign 2.4 x 0.9 m (-399.7, -211.3) [-71.112364, 42.351900]. Weight plate 0.76 x 0.91 m (658.4, -87.6) [-71.099488, 42.350788].

**No parking, no walk, no crossing at road level** on either side anywhere in this stretch (MAP, LOOK).

**Lamps.** Tall green round tapering posts on a square green foot, long bent arm, flat head (LOOK [K4] [K7] [C97]). MAP gives 7 m
high; by the cars in the photos they look nearer 8 to 9 m, so NOT RESOLVED. Older orange light in 2011 [W2]; white light in 2022 [K7n].

## 4. The chapel footbridge

*Stairs only. Steep, narrow, brown.* Deck (82, -173) [-71.106502, 42.351556] to (78, -152) [-71.106551, 42.351367], 20 m, 2 m wide, concrete; the road passes under with 14 ft 0 in,
4.27 m (MAP).

| Part | What | Source |
|---|---|---|
| Deck edge | concrete beam about 0.8 m deep, brown-grey, streaked, on square concrete piers, one in the median | LOOK [C99] to [C103]; size ESTIMATE |
| Railing | about 1.1 m; grey-green steel, upright bars, square posts, flat top band | LOOK |
| Path-side stair | 24 steps in an L: from the deck (82.1, -173.4) north to a landing (82.7, -177.7), then **west** down to (77.3, -178.3) [-71.106563, 42.351601]. Solid pale grey concrete steps, speckled with small stones where the skin has worn off; 2 m wide. Railing both sides: brown-grey steel, flat top band about 80 mm, square posts, thin upright bars, a bottom rail following the steps | MAP; LOOK [E3] 2025, [B4] older |
| Path-side foot | **two short timber guard rails** 0.5 m high, 2 and 3 m long, one squared beam on two fat square posts, silver-grey and split, either side of the first step, (75, -177) [-71.106587, 42.351592] and (76, -179) [-71.106575, 42.351610]. White LOOK sign on the asphalt between their ends, about (73.5, -178.8) [-71.106606, 42.351608] (place from the map picture [E5] and the drawn preview beside [E3]) | MAP; LOOK [E3] 2025, [B4] |
| Beside it | low pale concrete edge with a weathered timber rail on concrete posts, half buried in shrubs, along the water side west of the stair; bare trodden earth in front of it | LOOK [E3]; sizes NOT RESOLVED |
| Lamp and tree | a dark, slightly leaning lamp post with a long arm and a small white plate at eye height, 5 m west of the stair by the fence; big rough trunk beside it | LOOK [E3] |
| Campus stair | 18 steps, (78, -152) [-71.106551, 42.351367] down to (77, -142) [-71.106563, 42.351277]; grey pipe rail with bars | MAP; LOOK |
| Campus foot | brick-red paver walk, bark mulch both sides; marked crossing 9 m over the campus road at (74.5, -138) [-71.106593, 42.351241], no pads | MAP; LOOK |
| Plates | white 0.91 x 0.30 m on both faces, (79.1, -154) [-71.106537, 42.351385] and (81.5, -167.7) [-71.106508, 42.351508]: blank | CITY |

24 steps up and 18 down means the campus side is about 1 m higher than the path side (ESTIMATE, 0.17 m a step). Deck top about
4.3 to 5 m above the road.

## 5. The Silber Way footbridge

Deck (562, -119) [-71.100661, 42.351070] to (560, -93) [-71.100685, 42.350836], 26 m; ramps down to (557, -122) [-71.100722, 42.351097] and round to (586, -89) [-71.100369, 42.350800] (MAP: 3 m wide, concrete, ramps at both
ends, bikes allowed).

- Girder about 0.8 m deep, grey-green paint peeling to rust; round concrete pier in the median; yellow boards 3.5 x 0.6 m
  (560.4, -104.6) [-71.100681, 42.350941] (11 ft 0 in) and 3.7 x 0.6 m (563.8, -111.3) [-71.100639, 42.351001] (11 ft 6 in), scraped and dented (LOOK [C113] to [C119], CITY sizes).
- **Railing: cream-white, four level tubes,** posts about 1.8 m apart (LOOK [C116], [W3] 2011). MAP gives 1 m high, white steel.
- Deck and ramps: pale gravelly concrete `#C9BC9F`, stains at the rail feet; the ramps swing out in wide angular loops (LOOK [W3]).

## 6. The river path and the park

### 6.1 Surface

- Main path 4 m wide, lit, two-way (MAP); 3.7 m in [E3]. **Mid-grey asphalt with fine pale stones,** `#8D8A84` in shade to `#B8B2A8` in sun, long
  wavering cracks along the old paving seam, brown leaves at the edges (LOOK [E1] [E3] 2025; colours ESTIMATE). From (-247, -237) [-71.110506, 42.352131] past
  (-250.6, -225.6), (-236, -218), (-213.6, -215.9), (-182.6, -220.4) to (-145, -216) [-71.109264, 42.351943], then along the park to the east.
- **Yellow dashed centre line, one line, today:** seen at the boathouse and at the chapel stair, autumn 2025 [E1] [E3]. Dash 0.9 m, gap 2.75 m,
  0.1 m wide: scaling [E3] gives a repeat of 3.7 m, which is the common 3 ft and 9 ft pattern (ESTIMATE). It was white in 2001 [B2] and 2011 [W2].
- **White SLOW and LOOK signs painted in October 2025** (READ [E-text], drawing [E4], LOOK [E1] [E2] [E3]). 1.52 m wide. SLOW: triangle on its
  tip, rounded corners, the word along the top, an exclamation mark below; the tip points at the reader. LOOK: rounded box 1.52 x 0.7 m,
  the word with two eyes for the O's, arrows left, right and two up. Plain words, so allowed. Places: SLOW beside the boathouse,
  about (-211, -217) [-71.110068, 42.351950], read by people coming from the bridge, north of the centre line [E1]; SLOW a second time some 35 m further west, near the
  end of the wooden deck (map picture [E5], plus or minus 10 m); LOOK at the chapel stair; LOOK at the foot of the Silber Way ramp by
  about (556, -123) [-71.100734, 42.351106] ([E5], plus or minus 10 m).
- Edges are soft: grass, then 0.3 to 0.6 m of trodden dirt, roots lifting the asphalt near trunks. No kerb.
- Side paths: 2 m asphalt nearer the water, about 1 m at (62, -177) [-71.106746, 42.351592] to (99, -173) [-71.106295, 42.351556] (MAP). Worn dirt lines cut the corners (LOOK [B5]).
- **Under the bridge the path is a wooden deck,** (-307, -240) [-71.111236, 42.352158] to (-247, -237) [-71.110506, 42.352131], 69 m, 4 m wide (MAP). Boards run across it, about
  0.15 to 0.2 m, grey `#8F8576`, dark gaps; timber railing 1.5 m both sides with thick square posts and three or four planks,
  bending in short straight pieces (MAP; LOOK [B6] [B7]). Slippery when wet (READ [B-text]).
- The path squeezes round the boathouse with a sharp blind bend; white arrows on the ground there (LOOK [B2], READ [B-text]).
- Paved apron and slipway at (-210.6, -235.3) [-71.110063, 42.352116]; timber fishing pier (-228, -237) [-71.110274, 42.352131], 5 m wide (MAP).
- **The fence on the city side is the green picket fence of section 3.1** (LOOK [E1] [E3] 2025). The dark picket fence in the 2011 night photo
  [W2] fits the same thing under orange light.
- By the outdoor exercise place: green timber picnic tables and benches in the grass, a big black closed bin like a cupboard (leave blank),
  and thin **dark square lamp posts about 6 m high with one small flat head** (LOOK [E2] Oct 2025; exact spot NOT RESOLVED, ESTIMATE x 590 to 650).

### 6.2 Furniture

| Thing | Places |
|---|---|
| **Green timber benches, backs, facing the river** (MAP) | (-182.4, -223.1) [-71.109720, 42.352006], (-118.4, -226.3) [-71.108941, 42.352035], (-105.4, -221.3) [-71.108783, 42.351990], (-90.3, -220.5) [-71.108599, 42.351983], (-77.2, -219) [-71.108439, 42.351969], (-55, -212.4) [-71.108169, 42.351910], (256, -157.3) [-71.104385, 42.351415], (461.6, -170.2) [-71.101883, 42.351531], (481.1, -165.9) [-71.101646, 42.351492], (511.6, -176.4) [-71.101274, 42.351586], (523.6, -178.2) [-71.101128, 42.351603], (537.6, -175.3) [-71.100958, 42.351576], (544.6, -129) [-71.100873, 42.351160], (549.6, -141.5) [-71.100812, 42.351273], (552.9, -156) [-71.100772, 42.351403], (553.6, -177.6) [-71.100763, 42.351597], (564.1, -128.6) [-71.100636, 42.351157], (578.7, -181.5) [-71.100458, 42.351632], (607.4, -169.2) [-71.100109, 42.351522], (627.3, -161.6) [-71.099867, 42.351453], (645.4, -151) [-71.099646, 42.351358], (686.7, -143.4) [-71.099144, 42.351290], (702, -128.5) [-71.098958, 42.351156]; two more just past the end of this stretch, (720.5, -124.5) [-71.098732, 42.351120] and (751.2, -116.5) [-71.098359, 42.351048] |
| **Drinking fountain, green** (MAP) | (598, -132.7) [-71.100223, 42.351193], beside the exercise place |
| Manhole (MAP; the only one mapped in the whole belt) | (-57.9, -154.8) [-71.108205, 42.351392], on the campus side |
| Waste bin (MAP) | (-136.6, -216.4) [-71.109162, 42.351946] |
| Map boards, two-sided, blank (MAP) | (-149.1, -214.9) [-71.109314, 42.351933], (543.5, -131.5) [-71.100886, 42.351183] |
| Exercise stations (MAP) | (613.5, -134.5) [-71.100034, 42.351210], (634.3, -139) [-71.099781, 42.351250], (637.2, -137.9) [-71.099746, 42.351240], (640, -137.2) [-71.099712, 42.351234], (646.9, -141.9) [-71.099628, 42.351276] |
| Picnic table (MAP) | (708.9, -125.1) [-71.098874, 42.351125] |
| Painted wall piece (MAP, artwork) | (212.9, -156.8) [-71.104909, 42.351410] |
| Hydrant, black with orange-yellow top (CITY, LOOK [C122]) | (642.3, -105.6) [-71.099684, 42.350950]; another (485.4, -119) [-71.101593, 42.351070] |

Trees: planes, oaks, lindens and a few pines in one long line between path and road, trunks 0.4 to 0.8 m, crowns meeting over
the path (LOOK [W2] [K7]; kinds in `planting.md`).

## 7. Lamp positions

CITY gives a point for each lamp, no height or type. MAP gives a second set for some. Where both have the lamp they agree within
1 to 3 m on the bridge. **CITY is not complete there:** it misses the west side north of z -205 (five), the west one at z -145 and the last two
on the east side, eight of the twenty, so take the bridge lamps from the MAP list below. The full lists (131 CITY, 96 MAP), with the 126 signs and other nodes, are in
`(working data, not kept)`.

**BU Bridge (MAP; same lamps in CITY)**

- West side (10): (-289.5, -107.4) [-71.111023, 42.350966]; (-287.4, -129.3) [-71.110997, 42.351163]; (-282.2, -145) [-71.110934, 42.351304]; (-275.6, -177.1) [-71.110854, 42.351593]; (-273.1, -203) [-71.110823, 42.351826]; (-270.3, -229.7) [-71.110789, 42.352066]; (-262.5, -308.6) [-71.110694, 42.352775]; (-260, -334.1) [-71.110664, 42.353005]; (-257.5, -359.5) [-71.110633, 42.353233]; (-254.9, -385.1) [-71.110602, 42.353463]
- East side (10): (-269.9, -99.2) [-71.110784, 42.350892]; (-267, -128.1) [-71.110749, 42.351152]; (-265.3, -147.5) [-71.110728, 42.351326]; (-262.4, -175.7) [-71.110693, 42.351580]; (-260.2, -203.7) [-71.110666, 42.351832]; (-257, -228.5) [-71.110627, 42.352055]; (-250.1, -307.9) [-71.110543, 42.352769]; (-246.6, -333) [-71.110501, 42.352995]; (-244.1, -358.2) [-71.110470, 42.353221]; (-241.4, -383.8) [-71.110438, 42.353452]

- On the arches, east side (CITY): (-253.9, -258.7) [-71.110590, 42.352327]; (-252.4, -273.9) [-71.110571, 42.352463]. West side: seen in [K1], not listed.
- **Not on the bridge,** though close to it on a map: (-246.8, -216) [-71.110503, 42.351943], a 7 m parkway lamp, and (-250.4, -237.2) [-71.110547, 42.352133], a green 5 m path
  lamp. Both stand on the ground, 12 to 18 m from the road line (MAP tags).

**BU Beach paths and lawn (CITY): pale concrete posts, acorn globe**

- 11 lamps: (93, -125) [-71.106368, 42.351124]; (93.3, -106.3) [-71.106365, 42.350956]; (119.5, -116) [-71.106046, 42.351043]; (149, -119.8) [-71.105687, 42.351077]; (177.9, -110.9) [-71.105335, 42.350997]; (181.6, -135.6) [-71.105290, 42.351219]; (208, -116.6) [-71.104969, 42.351049]; (225.3, -129.5) [-71.104758, 42.351165]; (235.9, -105) [-71.104629, 42.350944]; (269.4, -117.2) [-71.104222, 42.351054]; (273.5, -122.3) [-71.104172, 42.351100]

**Main path near the bridge (MAP)**

- 16 lamps: (-211.9, -212.9) [-71.110079, 42.351915]; (-188.1, -216.5) [-71.109789, 42.351947]; (-179, -209.2) [-71.109678, 42.351881]; (-148.1, -203.7) [-71.109302, 42.351832]; (-143.3, -212.7) [-71.109244, 42.351913]; (-121, -200.4) [-71.108972, 42.351802]; (-103.8, -199.5) [-71.108763, 42.351794]; (-98.8, -220.3) [-71.108702, 42.351981]; (-85.5, -201.1) [-71.108540, 42.351809]; (-84, -195.1) [-71.108522, 42.351755]; (-79.4, -195.8) [-71.108466, 42.351761]; (-57.5, -213.6) [-71.108200, 42.351921]; (-21.5, -195.9) [-71.107762, 42.351762]; (4.7, -176.5) [-71.107443, 42.351587]; (19.5, -182.4) [-71.107263, 42.351640]; (28.3, -179.7) [-71.107156, 42.351616]

## 8. BU Beach and the campus road behind it

*What makes it different: the only big lawn, tilted toward the river, busy on a warm day and dark at night.*

- **Lawn:** thin, trodden, olive to brown `#6B7050` with bare `#8A7A5E` patches under trees, round mulch beds, fallen twigs; early
  April light [W1] (LOOK 3 Apr 2023; colours ESTIMATE). Model grass is one flat `#B4D99A`.
- **Bank along the parkway:** built in 1974 as a noise bank (READ, repo survey); in [K4] its grass starts at the kerb and climbs well above a
  car roof. Height 1.5 to 2.4 m in the survey (ESTIMATE).
- **Walks:** pale concrete slab walk about 1.8 m wide with joints every 1.5 m or so along the east side; red-brown brick paths
  about 2 m wide with a flared junction behind the chapel (LOOK [W1] [W4]). MAP: concrete (110, -116) [-71.106161, 42.351043] to (169, -110) [-71.105443, 42.350989]; brick (76, -139) [-71.106575, 42.351250] to
  (-66, -162) [-71.108303, 42.351457]; paving stones (72, -134) [-71.106624, 42.351205] to (-157, -152) [-71.109410, 42.351367].
- **Lamps:** smooth pale concrete post about 3.5 m, round flared foot, clear acorn globe with a metal cap (LOOK [W1] [W4]; height
  ESTIMATE). Not black, not cone-shaded.
- **Things on the lawn:** about 10 wooden deck chairs in red, yellow, white, black and teal, in loose groups; a pale boulder about
  1.2 m with a small blank plate in a mulch bed; blue barrel bin on the slab walk; grey timber bench with back by the chapel wall
  (LOOK [W1] [W4]). Chairs move, so places are free.
- **Art:** white steel arch (112.5, -129.2) [-71.106131, 42.351162] (MAP steel; LOOK [K4]); bronze dog bench (253.4, -117.6) [-71.104416, 42.351058], 2019 (MAP). Picnic table (121.1, -125.7) [-71.106026, 42.351130].
- **Trees:** large maples and planes, bare to 3 m; white pines with drooping plates of needles, at least one near the lawn's west
  edge (LOOK [W1] [W4]). MAP marks 7 evergreens round (45, -133) [-71.106952, 42.351196]. The model has the mapped trees here (18 of 19 in the same box).
- **Campus road:** 4 m, asphalt, one way from (-150, -167) [-71.109325, 42.351502] to (39, -143) [-71.107025, 42.351286]; low granite kerb (MAP, LOOK). Lift gate (-135.2, -160.4) [-71.109145, 42.351443].
  Raised paving-stone crossings with flush kerbs at (254, -103.7) [-71.104409, 42.350933], (263, -93.8) [-71.104300, 42.350844], (271, -87.7) [-71.104202, 42.350789] (MAP). Dark granite planter blocks and a
  bench wall at the bend (278, -98) [-71.104117, 42.350881] (LOOK). Square pale concrete lamp post (65, -134) [-71.106709, 42.351205] (LOOK [C91]). Hydrant (149.4, -108.2) [-71.105682, 42.350973], (228.9, -103.2) [-71.104715, 42.350928] (CITY).
- **Back Street** (339, -108) [-71.103375, 42.350971] to (593, -85) [-71.100284, 42.350764]: 4.9 m, one lane, asphalt, then on to the east (MAP). A dirt track 2 m wide in bad
  condition runs between it and the parkway wall, (348, -151) [-71.103265, 42.351358] to (767, -112) [-71.098167, 42.351007] (MAP).

## 9. What the model draws, and what is wrong

Numbers from `public/data/ground.json`, `public/data/roadnet.json`, and `placeLamps()` run on its own with the shipped settings.

| # | Where | Now | Should be |
|---|---|---|---|
| 1 | `src/markings.js:179`, `:212` skip every lane with a layer | no line, arrow, symbol or stop line on any deck | double yellow, dashes, white bike line, green lanes, arrows, ONLY, stop bars |
| 2 | `public/data/roadnet.json`, bridge lanes 639 and 640 | one lane each way for 225 m | one south, two north (MAP `lanes=3`; [K1] [K3]) |
| 3 | `public/data/roadnet.json`, bikeways | none on the bridge; they stop at (-255, -391) [-71.110603, 42.353516] and (-249, -75) [-71.110530, 42.350674] | a bike lane at each edge for 243 m; riders use it |
| 4 | `ground.json`, bridge road w 11.4, walks w 2.4 | total about 18 m but split wrongly | 12.4 between rails (1.55, 3.1, 3.1, 3.1, 1.55), walks 2.9 and 3.5 |
| 5 | `src/markings.js:23` "No green anywhere" | none | green on the bridge and its corners; comment to be changed |
| 6 | `src/ground.js:102` list lacks trunk; `:534-539` | the walks of the bridge approach and University Road are bare 2.4 m path stripes; no walk ribbon, no kerb, open base colour between stripe and road | walks and kerbs as in sections 1 and 2 |
| 7 | nowhere | no parapet, kerb wall, rail, lattice railing, picket railing, arch, hanger or pylon | section 1 |
| 8 | `public/data/roadnet.json`, crossings at the bridge mouth | the west half (id 764) has signal -1, so no pads; the **east half is missing** although `ground.json` has it at (-273.5, -89.5) [-71.110828, 42.350805]; the corner slip (-266, -81.5) [-71.110737, 42.350733] is missing too | all three, with pads and signals |
| 9 | `roadnet.json` crossing at (-163, -153) [-71.109484, 42.351376] | painted as a white ladder | unmarked asphalt (MAP) |
| 10 | `src/citylights.js:38`, `:62-73`; `src/citylights-place.js:197` | trunk and motorway get no street lamps. Bridge 3 path lamps for 20 on posts and at least 2 on the arches; University Road 1 for 7; Storrow belt 36 for 102 | on the bridge place from the MAP list (CITY misses 8 of 20), elsewhere from CITY |
| 11 | `src/citylights.js:70`, `:78` | short 3.2 m black lamp with cone shade | tall green bent-arm posts on roads and path; pale concrete acorn posts on BU Beach |
| 12 | `src/citylights.js:72` keeps a third of the lamps "BU Beach is dark" | 9 lamps in the box | CITY lists 14 in the same box. Keep the light weak, but stand the posts where they are |
| 13 | `src/markings.js:200` edge lines only on `primary` | Storrow has white dashes and nothing else | yellow line at the median, white line at the kerb, both ways |
| 14 | nowhere | no picket fence, raised median, twin guard rails or stone wall along 1.1 km of Storrow | section 3 |
| 15 | `ground.json` paths k `s` and `b` | both footbridges, and all four stairs, are flat stripes painted over the road | real decks, steps, rails; see below |
| 16 | `src/traffic.js:206-216`; lanes 703, 704, 892, 893 | cars vanish for 21 to 24 m under the BU Bridge, and again at the footbridges only if a deck covers them | once the deck has height, cars must show beneath it |
| 17 | `src/street-furniture-place.js:78-79`, `:184` | trunk, motorway and layers above 0 are not "streets": no sign or hydrant on the bridge or University Road | CITY positions: 126 signs, 10 hydrants |
| 18 | `ground.json` cycle path w 4.0; `src/ground.js:57` | width right; one cream colour `#E3D9C2`; no yellow centre line, no SLOW or LOOK, no wooden deck, no soft edge | section 6; grey asphalt |
| 19 | `src/people-places.js:660-668` benches only at the student union | none of the 23 river benches, nor the fountain | place from section 6 |
| 20 | `ground.json` trees | **the park trees are right:** bridge and approach 22 of 22 mapped, bridge to chapel 69 of 69, chapel to Silber 81 of 81, Silber to x 720 32 of 33. University Road has 1 of the City's 8 | add the 7 on University Road (`planting.md`) |
| 21 | `ground.json` motorway w 8.1 (Storrow, both roads) | leaves a 2 m median | 7.2 and 3.0, section 3.1 |
| 22 | `ground.json` paths `s` of the chapel stair | the L is in the data, (77.3, -178.3), (82.7, -177.7), (82.1, -173.4), but flat | 24 steps, landing, railings, timber rails |
| 23 | `public/data/roadnet.json` lanes 688 to 692 | right already: three toward the avenue, two away, on the approach z -132 to -92 | keep; the fault is only on the span |

**The height question, for the planner.** The world is flat, and TEAM.md S2 allows one ground height per point. The bridge deck is
about 7.3 m above the path and the parkway that run under it, so one height per point cannot hold both. Three ways out:
(a) keep the deck at street level and sink the parkway and path 7 m, which moves the river bank; (b) let `surfaceY` take the
walker's present height and choose between two floors, only for the bridge and the two footbridges; (c) keep it flat and build only
what stands on the deck. (c) can start now and nothing in it is wasted if (b) follows. This is a decision, not a finding.

**Build order I would use.** 1 bridge paint, lanes and green (rows 1 to 5, 8). 2 kerb wall, rail, parapet, picket railing, lattice railing:
one extruded part in several profiles. 3 CITY lamps with the green post. 4 Storrow picket fence, the two median rails and edge lines: straight runs, cheap,
seen from the whole river path. 5 stone wall. 6 path surface, wooden deck, benches. 7 BU Beach lawn wear, chairs, lamps. 8 footbridges
and stairs once the height question is settled.

**From how far away it matters.** At 0.5 m: chips in the kerb wall, weeds, crazed green paint, board gaps, rust at bolts. At 2 m: panel
joints, rail posts, reflectors. At 10 m: the pickets of the green fence and the cars behind them, step noses, edge lines. Beyond 25 m the fence may be a solid green strip. At 50 m: the green line of fence, the arches, the
row of bent-arm lamps, the stone wall.

## 10. NOT RESOLVED

1. True height of the parkway and bridge lamps (MAP 7 m; photos look like 8 to 9 m).
2. Exact lane widths on the bridge. Section 1.1 gives photo and document values that agree within 0.3 m; no plan was found.
3. Where the bright 2025 green ends and the older green begins, and whether the rest of the deck has been painted since. One proposal in
   2024 asked for plastic posts along the bridge bike lanes; I found nothing that says they were built, and photos show none.
4. Kerb type on Storrow (granite or concrete), and its median to better than 0.4 m.
5. Whether the yellow centre line runs the whole path or only parts of it. Seen at two places 280 m apart in autumn 2025.
6. Whether the river fence has a third rail at its foot, and its exact picket width.
7. Height of the BU Beach bank, and the fall of the lawn.
8. Manholes and drains on Storrow and the path: one mapped manhole, no other record found, photos too coarse. On the bridge, two drains only.
9. Ends of the arches and pylons to better than 4 m, and the number of lamps hung on the arches.
10. Ramp slope and length of steps on the Silber Way bridge ramps.
11. The state agency's own pages and plan sheets for this corridor refuse automatic reading (error 403), so they were not used.
13. Type of the lamps along the path east of the chapel: MAP tags green bent posts, [E2] and [E3] show dark posts.
12. Colour and type of the tactile pads at the Boston corners of the bridge. Yellow is seen only on the Cambridge side.

One oddity in the map itself: the west bridge stair (way 827757455) is tagged as going down from (-277, -198) [-71.110871, 42.351781] to (-279, -182) [-71.110895, 42.351637], but its
(-279, -182) [-71.110895, 42.351637] end joins the bridge walk and its other end joins the path under the bridge, so the tag looks reversed.

## 11. Sources

**Photos (LOOK)**
- [S1] Bridge bike lane, east side, uploaded Oct 2023. https://mass.streetsblog.org/wp-content/uploads/sites/16/2023/10/BUBridgeBikeLane.jpeg
- [S2] Avenue end of the bridge, June 2025. https://mass.streetsblog.org/wp-content/uploads/sites/16/2025/06/BU-Bridge-bike-lane-approaching-Commonwealth-before-and-after-inset.png (the small inset is the older state and was not used)
- [S3] Bike signals, June 2025. https://mass.streetsblog.org/wp-content/uploads/sites/16/2025/06/Separated-bike-signals-on-Comm-Ave-and-BU-Bridge-edited.png
- [S4] Path at the Cambridge end, June 2025. https://mass.streetsblog.org/wp-content/uploads/sites/16/2025/06/Approaching-BU-Bridge-from-Camb-e1749172046336.png
- [S5] Cambridge crossing, June 2025. https://mass.streetsblog.org/wp-content/uploads/sites/16/2025/06/Rotary-crosswalk-at-Mem-Dr-and-BU-Bridge.png
- [K1] Bridge both ways and the bus stop, 8 Nov 2018. KartaView sequences 1305171, 1305183. https://kartaview.org/details/1305171
- [K3] Bridge northbound and the bus stop, 12 Nov 2022. KartaView sequence 8536633. https://kartaview.org/details/8536633
- [K4] Storrow eastbound, 16 Oct 2018. KartaView sequence 1299261. https://kartaview.org/details/1299261
- [K7] Storrow eastbound at dusk, [K7n] westbound at night, 26 Oct 2022. KartaView sequence 8536297. https://kartaview.org/details/8536297
- [E1] River path and fence beside the boathouse, looking to the bridge, Oct 2025. https://esplanade.org/wp-content/uploads/2025/10/IMG_3280-773x1030.jpg
- [E2] Path by the outdoor exercise place, Oct 2025. https://esplanade.org/wp-content/uploads/2025/10/IMG_3277-773x1030.jpg
- [E3] From the chapel footbridge's river stair, looking west over path, fence, median and river, 2025. https://esplanade.org/wp-content/uploads/2025/10/39.png (39-1.png beside it is a drawn preview of the LOOK sign, not a photo of it)
- [E4] Drawing of the two painted signs with their width. https://esplanade.org/wp-content/uploads/2025/10/slowlooksymbolsmeasured.png
- [E5] Map picture of the 41 signs. https://esplanade.org/wp-content/uploads/2025/10/ezgif.com-animated-gif-maker-3-1.gif
- [B1] to [B7] older photos: [B1] stair, [B2] boathouse bend, [B3] under the arch, [B6] [B7] wooden deck, https://bikexprt.com/massfacil/boston/butorvst.htm ; [B4] a footbridge stair with timber rails, [B5] worn lines in the grass, https://bikexprt.com/massfacil/boston/esplanade.htm (1978 to about 2006; the page does not date each one)
- [W1] BU Beach, 3 Apr 2023. https://commons.wikimedia.org/wiki/File:BU_Beach.jpg
- [W2] River path at night, 19 Aug 2011. https://commons.wikimedia.org/wiki/File:Dr_Paul_Dudley_White_Bike_Path_-_panoramio.jpg
- [W3] From the Silber Way footbridge, 23 Mar 2011. https://commons.wikimedia.org/wiki/File:Storrow_Drive_Panorama.JPG
- [W4] Behind the chapel, date not given. https://commons.wikimedia.org/wiki/File:Marsh_Chapel_Back.jpg
- [C..] City sign photos, number = row in `work-river/look/signs/idx.json`, which holds each address. File names begin 230927; the photos carry no date of their own, so 27 Sep 2023 is the likely date, not a certain one.

**Documents (READ)**
- [S-text] https://mass.streetsblog.org/2025/06/05/eyes-on-the-street-a-little-better-on-the-b-u-bridge (5 June 2025)
- [B-text] https://bikexprt.com/massfacil/boston/butorvst.htm
- [E-text] https://esplanade.org/pathways (signs painted October 2025, refreshed June 2026)
- [R2] https://en.wikipedia.org/wiki/Boston_University_Bridge (quotes the state's project page, which refuses automatic reading)
- [R3] https://mass.streetsblog.org/2024/11/20/more-safety-improvements-in-the-works-for-b-u-bridge-area
- [R1] https://www.bu.edu/articles/2009/icons-among-us-the-bu-bridge/ (read as a search extract only)
- Repo survey, `refs/survey/`.

**Data**
- OpenStreetMap, https://www.openstreetmap.org (ODbL), live tiles held in `streets/mk/osm`.
- Street lamps https://data.boston.gov/dataset/streetlight-locations ; signs https://data.boston.gov/dataset/signs-cartegraph ; hydrants https://data.boston.gov/dataset/fire-hydrants

# Commonwealth Avenue, Blandford Street to the BU Bridge, block by block

Study only. Nothing in the game was changed, built or run. Written 2026-12-22. Model read at `wt/streets` commit 10b00a6.

**Marks.** READ = a document or an open city table says so. LOOK = seen in an openly published photo; the key in square brackets, like
[L226N], is in section 9 with link and date. MAP = OpenStreetMap, extract of 2026-12-22. ESTIMATE = my judgement from a photo.
NOT RESOLVED = not settled; do not guess. Colours are daylight values by eye (ESTIMATE). All lettering, badges and logos are "blank".

**Where things are.** `s` = metres along the tracks, west from the tunnel mouth. `N` or `S` plus a number = metres north or south of the
middle of the two tracks. This is the model's own chainage (`src/transit-data.js`, `L.project`), so a builder can use it directly.
Pairs are [lng, lat]. Fixed points on the middle line:

| s | [lng, lat] | s | [lng, lat] |
|---|---|---|---|
| 150 | [-71.100182, 42.349237] | 650 | [-71.106188, 42.349955] |
| 250 | [-71.101383, 42.349381] | 750 | [-71.107388, 42.350104] |
| 350 | [-71.102585, 42.349525] | 850 | [-71.108589, 42.350253] |
| 450 | [-71.103786, 42.349668] | 950 | [-71.109789, 42.350399] |
| 550 | [-71.104987, 42.349815] | 1050 | [-71.110991, 42.350539] |

Cross streets: Silber Way / Blandford 184, Hinsdale (S only) 372, Granby (N) 440, Cummington (S) 553, St Mary's 682, Carlton (S) 920,
University Road (N) 936-943, bridge / Essex 1044-1048.

Sizes of single parts are in the sister studies and are not repeated: `surfaces.md` (kerb, asphalt, brick, ramps), `poles_signs.md`
(lamps, signals, signs, meters), `planting.md` (trees, beds), `markings_covers.md` (paint, covers, drains), and `docs/streets/furniture.md` in the source tree (hydrants, bins, benches). This file says what stands WHERE,
how the blocks differ, and settles four of the open points in `surfaces.md` (section 7).

## 0. The ten things that matter most

1. **There is no raised cycle track anywhere between Blandford Street and the bridge.** The bike lane lies in the road, white lines on
   asphalt, everywhere (LOOK 2018-2026, MAP). The red brick beside it is the sidewalk. The model's brick track at s 810-872 N and its kerbed
   track at s 872-1048 on both sides do not exist. The city still lists separated lanes here as a plan with no date (READ [R1], page
   updated 2026-06-16). The raised asphalt or concrete tracks begin WEST of the bridge.
2. **The sidewalk is made of strips, not one pale slab.** From the road: granite kerb, red brick strip, (north) planted beds with a low
   black rail, then concrete panels. Full-width brick is found only at four places: s 90-176 on both sides, the St Mary's corners, in front of
   Marsh Plaza, and the library / union plaza.
3. **Tactile pads are yellow,** not rust red, at every corner seen, and yellow strips also cross the foot path on both sides of the tracks.
4. **Green paint exists,** in patches: a full-width bike box at s 671 N, a lane start at s 197-215 S, a kerb-side stretch near s 407 N, and most
   of the way from Carlton Street to the bridge.
5. **The south kerb goes in and out by 2.3 m:** parking bays cut into the walk, with rounded bump-outs at each corner. The model has a straight kerb.
6. **No parking** at s 372-554 S, s 682-1046 N and from s 886 S to the bridge. The model parks cars on both sides everywhere.
7. **Floating bus stop** at s 874-897 N: a long thin island with the bike lane passing behind it. Missing.
8. **The reservation has five different edges,** not one chain-link fence (section 3).
9. **Marsh Plaza: the brick lies on the street side of the bollards, the pink granite on the chapel side.** The model has it the other way round.
10. **Real positions exist** for 122 lamp posts, 138 trees and pits, 16 hydrants, 86 benches, 28 bike racks, 65 ramps, 32 crossings and about 220
    sign points (section 8). The model places all of these by rule.

## 1. Widths, kerb to kerb

READ, city kerb lines [D1], measured with a small script; the model's own numbers from `ground.json`. Metres from the middle of the tracks.

| Stretch | North road | wide | South road | wide | Model N | Model S |
|---|---|---|---|---|---|---|
| s 90-175 | 7.5 to 18.7 | 11.2 | 6.8 to 17.8, 15.7-16.2 from s 160 | 11.0 / 9.2 | 6.7-8.2 to 17.0-18.5, 10.3 wide | 5.9-7.1 to 16.2-17.4, about 10.3 wide, straight |
| s 192-416 | 7.0-8.0 to 18.6-19.0 | 11.3 | bays 18.2, bump-outs 15.7-16.1 | 11.4 / 9.2 | same | same |
| s 418-431 | to 17.0-17.5 (bump-out) | 9.7 | 16.4 | 9.6 | no bump-out | |
| s 450-525 | to 17.5 rising to 19.1 | 10-11 | to 15.3-15.9 | 8.9 | | about 1 m too wide |
| s 527-561 | to 17.5-18.0 (bump-out) | 9.7 | to 15.3-15.7 | 9 | no bump-out | |
| s 563-675 | 8.0 falling to 6.0, to 19.3-19.9 | 11.6 growing to 13.6 (third lane) | bay 587-649 to 18.1; bump-outs 15.7 | 11.2 / 8.9 | third lane too narrow | |
| s 690-860 | 8.4 to 18.4-19.1 | 10.4 | bay 706-804 to 18.2; bump-out 807-849 to 16; bay 852-900 to 18.4 | 11.2 / 9 | close | no bays |
| s 880-940 | 6.5 to 19.4-21.3 | 13-14 | 7.2 to 18.5, then 20.5 | 11-13 | **3.7-5.9 to 14.5-15.9: about 3 m too far south** | 5.4-7.0 to 15.8-17.4 |
| s 950-1040 | 4.6-4.8 to 23-27.6 | 18-23 | 4.6 to 19.7 | 15 | | |

**Kerb corner points for the south bump-outs** (READ [D1]; outer kerb face, start to end):

| Piece | s | distance | from | to |
|---|---|---|---|---|
| bump-out | 160-175 | 15.7-16.2 | end of the bay curve at s 145-155 [L155S] | Blandford mouth |
| bump-out | 193-202 | 16.0 | [-71.100722, 42.349153] | [-71.100838, 42.349169] |
| bay | 205-239 | 18.2 | | |
| bump-out | 249-262 | 16.0 | [-71.101403, 42.349238] | [-71.101559, 42.349255] |
| bay | 265-327 | 18.2 | [-71.101599, 42.349241] | [-71.102344, 42.349332] |
| bump-out | 331-363 | 15.7-16.1 | [-71.102387, 42.349358] | [-71.102772, 42.349401] |
| straight, no parking | 381-545 | 16.4 to 15.3 | [-71.102988, 42.349428] | [-71.104957, 42.349666] |
| bump-out | 560-583 | 15.7 | [-71.105137, 42.349689] | [-71.105414, 42.349721] |
| bay | 587-649 | 18.4-17.8 | [-71.105467, 42.349704] | [-71.106211, 42.349796] |
| bump-out | 652-675 | 15.8-15.5 | [-71.106243, 42.349818] | [-71.106525, 42.349855] |
| bump-out | 689-702 | 15.7 | [-71.106688, 42.349875] | [-71.106844, 42.349894] |
| bay | 706-804 | 18.0-18.4 | [-71.106897, 42.349880] | [-71.108073, 42.350022] |
| bump-out | 807-849 | 15.8-16.6 | [-71.108105, 42.350046] | [-71.108610, 42.350104] |
| bay | 852-900 | 18.7 to 16.9 | | [-71.109187, 42.350173] |
| highway side | 931-956 | 20.5-19.7 | [-71.109599, 42.350190] | [-71.109898, 42.350232] |

**North kerb points:** [-71.099426, 42.349318] to [-71.100460, 42.349440] (s 90-175); to [-71.103335, 42.349782] (s 416); bump-out
[-71.103362, 42.349774] to [-71.103519, 42.349790]; [-71.103752, 42.349823] to [-71.104650, 42.349948]; bump-out [-71.104676, 42.349941] to
[-71.105084, 42.349990]; s 933 [-71.109548, 42.350551]; s 950-982 [-71.109747, 42.350603] to [-71.110127, 42.350665].

**Sidewalk width and kerb reveal** (READ, city sidewalk survey of 2011 [D1]; all kerbs "vertical granite"):

| Side | s | width m | kerb above road mm | cross slope |
|---|---|---|---|---|
| N | 79-178 | 7.5 | 140 | |
| N | 191-339 | 7.6 | 150 | |
| N | 445-682 | 6.6 | 150 | 4.1 % |
| N | 681-937 | 7.5 | 150 | 1.5 % |
| N | 947-1027 | 3.4 | 180 | |
| S | 247-366 | 4.1 | 140 | |
| S | 378-547 | 6.6 | 125 | |
| S | 559-677 | 3.4 | 190 | |
| S | 821-857 | 4.3 | 140 | |

The model's sidewalk is 2.4 m wide and one plain colour (`src/ground.js:90`, colour at line 55).

## 2. The two standard walks

### 2.1 North, s 205-660 and again s 700-800 (from the road inward)

LOOK [L226N] [L249N] [L293N] [L305N] [L488N] [L517N] [L580N] [L624N] November 2026. Widths ESTIMATE unless marked.

| Strip | Width m | What it is | Colour |
|---|---|---|---|
| 1 kerb | 0.15 top (READ in surfaces.md) | granite, sawn top, split face, joints about every 1.8-2.4 m | `#B9B6AF` |
| 2 brick strip | 1.0-1.2 | wire-cut brick, long courses ALONG the kerb, 1 in 8 to 1 in 10 bricks charcoal; lamps, meters and signs stand in it | red `#8E4A3C`, charcoal `#3E3A3A` |
| 3 flush granite band | 0.3 | pale granite slabs level with the brick | `#BDBAB3` |
| 4 planted bed OR opening | 2-2.5 | bed: raised rounded granite edge 0.3 wide and 0.2-0.3 high; on its ROAD side a black steel rail 0.45 high with ball tops; shrubs, grasses, bark. Opening: herringbone brick, for bins, racks, hydrants | bark `#4A3428` |
| 5 flush granite band | 0.3 | as 3 | |
| 6 main walk | about 3 | CONCRETE panels scored about 1.5 m, tan-grey, gum spots | `#B5AEA1` |
| 7 back edge | | lawn kerb, wall or shop front; at s 580 granite-edged brick pockets with a bench facing the walk | |

The brick strip and the concrete walk are both real, so the city code "brick" (2011) and the map tag "paving stones" for s 544-660 describe
only part of the width.

### 2.2 South, s 205-890

LOOK [L297S] [L560S] [L607S] [L615S] [L704S] [L712S] [L760S] [L778S] [L786S].

Kerb, then a **narrow brick strip 0.45-0.6 m** that follows every bump-out curve, then **concrete panels 1.2-1.5 m** to the building or lawn.
Trees stand in the line between: flush square iron grates about 1.5 m, or open pits of bare soil and leaves. No beds, no rail. Lamps and signs
stand in the brick or just behind it. The brick strip is patched with poured concrete in places [L560S].

## 3. The reservation, east to west

The kerb is granite on both road sides, about 0.15 m high, with a sandy gutter. A **solid yellow line** runs in the road along it (LOOK
[W2] 2025-06 at s 270, [L1035S] 2025-09).

| s | Edge at the road | Between the tracks | Floor | Source |
|---|---|---|---|---|
| 107-173 Blandford platforms | rose shrubs, brown edging, bark, no fence; arched black shelters (how many: NOT RESOLVED, photos and model differ); green station board on two black posts (blank) | **chain link** 1.1-1.2 m on round galvanised posts every 2.5 m | black asphalt platform, **0.6 m yellow painted edge** | LOOK [W11] 2024-09, [L175S] [L200S] 2026-03 |
| 171, 195 foot crossings | concrete noses with granite kerb, rounded | none | asphalt deck, dark rubbery panels between the rails, yellow strips across both sides | LOOK [L175S] [L200S] |
| 200-425 siding (switches at 207, 335, 360, 419) | **rust-brown bar fence** 1.2-1.5 m, with a weathered steel guard rail in front, 1-1.5 m of grass, upright trees | nothing; pale ballast, timber ties | ballast | LOOK [W2], [C323N], [C421N], [L432S]; switches MAP |
| 455-540 BU East | **black bar fence** 1.1-1.2 m | | platform; red shelter frames | LOOK [C447N] [C455S] |
| 560-668 | thin dark or galvanised picket fence, then a chain-link gate end at s 674 | | ballast, narrow verge | LOOK [C541N] [C649N] [C674S] |
| 699-773 BU Central | **black bar fence** 1.1 m on a **concrete wall** 0.3-0.45 m | grey bar fence | grey concrete pavers, running bond; **0.6 m yellow domed edge**; round iron cover | LOOK [W9] 2019-07, [W10] 2018-12 |
| 773-920 | **grass verge 1.5-2 m with a row of trees** both sides, then grey picket fence | | ballast; timber and metal ramp at s 773 S | LOOK [C773S] [C810N]; tree positions READ A2 |
| 924-1048 | black bar fence on the south; at the bridge raised concrete islands with granite noses 0.3 m, yellow lines round them | | paved concrete track near the bridge | LOOK [C931S] [L1035S] |

**Platform lengths:** Blandford 66.4 / 63.5 m, BU East 79.5 m, BU Central 74.1 m (READ, earlier survey `refs/survey/b6-quick-checks.md`; MAP
agrees). The model has 62.5, 62 and 62 (`src/transit-data.js:67,74,80`). In chainage: BU East 456-535, BU Central 699-773.

**Trolley poles** are dark green round steel, bolted at the foot, with the paint chipped [L175S] [L200S]. One **wheelchair lift** (bare aluminium
box on small wheels, about 1.0 m high) stands by the green pole at the west end of the north platform, about s 168 (ESTIMATE) [L175S] [L200S].

**Pedestrian signals** stand on black posts with black flared square bases about 0.45 m across and 0.6-0.7 m high, chipped to grey, on a small
concrete block: at s 168 S6, 176 N5, 192 N5 and S5, 428 S4, 430 N6, 447 N5, 541 N6, 674 S3, 691 N5, 692 S4, 1035 N4, 1034 S3, 1058-1064 (READ
positions [D2], LOOK).

## 4. Block by block

### Block A. s 90-176, the Blandford stop block

*What makes it different: brick right across both walks, thick rounded granite seats, one very old elm, the station in the middle.*

**North (595 Comm Ave)**
- Walk 7.5 m (READ). Kerb, then a strip of **granite slabs 0.45 m wide, some cracked**, then a red brick strip, then beds edged with raised
  granite and **thick rounded polished granite benches**, ornamental grasses; the main walk is **red brick in a fine herringbone**, with pale
  granite cross bands at the entrance [L92N] [L134N] [L111N] (LOOK 2025-09, 2026-11).
- Trees: honeylocust at s 97, 113, 132, 149; an **American elm 1.0 m thick** at s 158, [-71.100240, 42.349438] (READ [D5]); dark, deep bark, first
  branches at about 3 m [L175S].
- Lamps every 20 m: s 92, 115, 135, 152, 172; second row at the building s 136, 154 (READ [D3]).
- Parking lane with a white line, then the bike lane (MAP). Black pay meter with a blue plate at s 134 [L134N].
- Bins at s 167 N19.5 [-71.100341, 42.349433] (MAP), rounded tops [L92N]. Bike dock 19 places [-71.100576, 42.349495] (READ, feed), round the corner.
- No yellow pad at the north-east corner: s 173 N18.7 and s 178 N22.3 are lowered but tagged without one (MAP).

**South (580-596)**
- Brick running bond right across, one brick in 7 to 10 charcoal; granite kerb; **rusty cast-iron grates 1.5 m square**, some pits without one;
  benches without backs, black scroll legs and timber slats; a **board-marked concrete wall 0.45 m high** holding a raised lawn [L121S] [L128S] [L155S].
- Bay marks: white solid line plus T marks [L128S]. The kerb curves out at s 145-155 with an iron catch-basin grate in the corner [L155S].
- Trees: honeylocust, pagoda tree, ginkgo at s 92-165 (A2). Lamps s 95, 113, 135, 155, 175; second row 113 and 122 S28.
- The lamp at s 175 stands on a **black louvred steel cabinet** about 0.6 m square and 0.9 m high, four sides with rows of small vents [L175S].
  Others on such cabinets: s 97 S, 203 N, 334 N, about 600 N, 558 S, 830 N, 900 S, 931 N (LOOK).
- Round the corner at Silber Way s 178 N33: concrete strip, dark grates, brick walk in running bond, a lamp with a cluster of globes, a pay meter [L178N].
- Pay meters: s 128 S [L128S]. An old grey single meter still stood at s 121 in March 2026 [L121S].

**Crossings at Silber / Blandford (s 170-196)**
- Ladder: white bars 0.30 m wide every 1.2 m (city sheet, see `markings_covers.md` 0), drawn **slanting** to the walk, between two long side lines; cracked like dry mud and worn
  through at the wheel tracks. Round ribbed iron covers about 0.75 m lie in the middle of the south legs [L175S] [L200S] (LOOK 2026-03).
- The asphalt inside the junction is a light, coarse, worn patch with darker new strips round it; meet lines are sealed and cracked [L200S].
- Pads: yellow, about 0.6 x 1.5 m, on the concrete noses; none tagged at the Blandford mouth, s 177 and 189 S19 (MAP).
- Water stands at the nose of the south-west island [L200S].

### Block B. s 190-434, the lawn and the new building

*What makes it different: the longest block; new small oaks on stakes in the north; a big lawn with red tables in the south.*

**North (605-665)**
- Standard walk 2.1. Rail, beds and bark at s 226-323 [L226N] [L305N]. At s 226 a tree stands in a rust-brown square grate flush with the concrete.
- **s 330-416, the new building's front:** wide pale concrete and paver field, round granite stubs and granite block seats, timber benches on
  granite, raised granite planters [L334N] [L407N]. **Thirteen swamp white oaks** planted 2022, trunks 8 cm, on stakes, s 326-418 (READ [D5]).
- Trees before that: empty pit at s 210, pagoda tree 221, honeylocust 230-275, small Chinese elm 282-321.
- Benches s 241-353 (ten, A3). Racks s 250, 309, 359, 405: **black hoops 0.9 m high**, three hoops each. Bins s 233, 294, 362, 408: dark double units.
- Hydrants [-71.100720, 42.349458] s 198 and [-71.102273, 42.349655] s 327 (READ [D4]). Letter box [-71.100739, 42.349502] (MAP).
- Bus stop s 201 N, shelter at s 213 N21.7 (READ, MAP). Pay meters s 232 and 293 [L293N].
- Road: lane plus parking to s 309; from 309 to 440 the bike lane has a **white hatched buffer** as well (MAP). **Bright green paint against the
  kerb near s 407** (LOOK [L407N]; bare trees, the file name says 2024-03-15).

**South (610-640, then 700)**
- Standard walk 2.2, 4.1 m in all (READ). Ten red maples in flush iron grates s 197-356 [L297S]. Behind: lawn, a concrete path, **round red picnic
  tables**, a sandstone fountain, granite blocks, s 294-364 (LOOK [W12] 2023-11).
- Bays s 205-239 and 265-327; hydrants s 189 and 253. A large pay kiosk at s 297 [L297S].
- Steps at s 204 (15 risers, MAP). Racks s 236 and 267, eight places each. Two or three bins at s 212-214.
- **Green lane start at s 197-215 S:** about 1.5 m wide, dark sea green `#3E8F78` worn to asphalt in the wheel tracks, white bike symbol, short white
  dashes both sides; it begins right at the crossing line [L200S] (LOOK 2026-03).
- Hinsdale mouth s 366-378: ladder; no pad and no button tagged at either kerb (MAP).

**Granby (s 418-450)**
- Ladders on both carriageways and across Granby (N24); pads at all kerbs (MAP). The yellow strips by the tracks are about 0.6 m wide and run the
  whole width of the foot crossing [C428S] [C447N].
- North kerb bump-out s 418-431. Galvanised mast arm. Granby has a bike lane against the car traffic on its east side (MAP).

### Block C. s 446-546, towers and the old college front

*What makes it different: a street clock and chain posts in the north; 100 m without parking under a very long glass and brick front in the south.*

**North (675-685)**
- Standard walk 2.1 with large old street trees: Chinese elm 485-509, red oak 531-554, two pagoda trees 460-471 (READ).
- **Dark green street clock with four dials**, about 4 m high, beside the lamp at s 517 N19.9 [-71.104549, 42.349943], inside a small ring of short round posts, dark green
  with gold bands and a gold top, joined by **heavy black chain** [C517N] (LOOK 2023); posts and chain still there [L517N] 2026-11. The clock is within a few metres of that lamp;
  its exact point is NOT RESOLVED. Stone steps and a granite wall behind at s 523 [L488N].
- Second row of lamps at the building s 460-544, N26-29 (READ).
- Bus shelter s 464 N18.3; bike dock [-71.103825, 42.349856], 16 places. Racks 483, 509, 527. Bins 453, 539. Benches 490, 503, 535.
- Pay meter s 517 [L517N]. Parking all along (MAP).

**South (700)**
- 6.6 m walk (READ), **no parking**, kerb at 15.3-16.4 m. Callery pears s 392-530 in a straight row (READ). Bike lane tight against the kerb, bike plates
  (blank) on lamps at s 471 and 516 (READ [D2]).
- Bus stop [-71.103055, 42.349397] with shelter s 386 S20.4. Benches 485, 563. Bins 440-442, 535. Hydrants 431 and 531.
- November 2026: this front was wrapped in white sheet and scaffold (LOOK [L517N], looking across). Build it finished.

**Cummington (s 541-558):** signal, ladders on both sides of the reservation, pads at the kerbs, none at the mouth. **Cars do cross the
reservation at s 553** (MAP; READ signal [-71.105059, 42.349731]).

### Block D. s 558-676, shops and the approach to St Mary's

*What makes it different: a third lane squeezes in on the north; small shops with garden benches on the south; the green bike box.*

**North (705-725)**
- Standard walk 2.1, benches in granite-edged brick pockets s 554-658 (seven, A3) [L580N]. Chinese elm s 567-636, then **no trees from 640 to 726** (READ).
- From s 612 three lanes plus bike lane plus parking (MAP); the reservation kerb gives way from 8.0 to 6.0 m.
- Big rack for 15 bikes at s 572 N18.8; others 580, 609, 638. Hydrant s 590, black with a yellow cap. Letter box s 644. Pay meter s 624.
- **Bike box s 671:** full width of the lanes, dark teal green `#2E6B5C`, white bike symbols, just east of the brick crossing, with a green
  approach lane at the kerb between dashed white lines, [-71.106414, 42.350101] (MAP; LOOK [W1] 2025-12-01).

**South (704-728)**
- Bump-out s 560-583 with a **slot inlet under a granite throat stone, and a square iron grate in the road in front of it** [L560S]. Behind it a small three-sided brick
  forecourt in herringbone with three or four pale timber garden benches (LOOK 2025-09).
- Bay s 587-649. Walk 3.4 m (READ). Brick strip only two to four bricks wide, round and square dark covers, pink utility paint, tree
  litter in the gutter [L607S]. Long iron grates in the walk at s 631 [L631S]. Ivy bed and front gardens s 620-650 [L631S].
- Red oaks 566-578; mixed 590-642, empty pit at 603; honeylocust 660 (READ). Benches 592, 621, 659, 660. Bins 617-619, 652.
- Letter box [-71.105112, 42.349679]. Hydrant s 623. Bus stop at about s 653 without shelter (READ, MAP).

**St Mary's crossings (s 670-694).** **Red brick set in the road**, running bond, with thin white lines at both edges and an iron cover beside it
(LOOK [W1]). MAP says pavers with lines on both north legs. South legs: MAP says asphalt with lines, but [L704S] (2026-11) shows the south leg
at s 694 in dark plum-red brick between two white lines. Every corner has a yellow pad (MAP). Grey control cabinet about 1.2 x 0.7 x 1.5 m on a
concrete plinth at s 676 N23 [C676N].

### Block E. s 690-915, Marsh Plaza, the library and the union

*What makes it different: the plaza edges. No parking at all on the north side; big brick fields; the floating bus stop.*

**North, Marsh Plaza (735), s 690-750**
- **From the kerb to the bollards: full-width red brick, running bond, with charcoal bricks,** and one border course (LOOK [W4] 2024-04, [W1] 2025-12,
  [C693N]).
- **One row of square pink granite bollards,** 0.35-0.4 m wide, 0.8-0.9 m high, slightly tapered with a low pyramid top, gaps 1.5-2 m, on a granite
  edge course where the brick ends [W4]. About 30 in all (earlier survey); real count NOT RESOLVED.
- **Behind them: speckled pink-buff granite slabs about 0.6 x 1.2 m,** with dark grey granite bands and diamonds [W4] [W5].
- Terracotta pots; a red street fire-alarm box on a black base at s 693 N22 (city photo 2023-10-31; not a campus sign). No trees s 640-726 (READ), then Chinese elm 728-799.
- St Mary's north-east corner: raised granite planter kerb 0.4 m, low granite wall, lamp posts **worn to brown-red primer** [W1].
- Bus stop s 699 N [-71.10663, 42.350162], no shelter; the bike lane line is dashed past it [W7] 2024-06.
- Benches 730-781 (seven), racks 741, 748, 752. Hydrant s 757. Second row of lamps 728, 776, 781.

**North, library and union (755-775), s 795-872**
- Brick field, running bond with charcoal bricks, crossed by a **grid of flush grey granite bands 0.3 m wide at about 3-4 m** (LOOK [W6] 2021-07). Large trees
  in open pits, benches in rows (about 30 at s 813-845, N28-33, round [-71.10823, 42.35049], MAP), **wave-shaped black bike racks**, bike dock
  [-71.108279, 42.350406] with 11 places. Map board s 861 N26.3. Steps s 872-885 N31, 20 risers (MAP).
- Trees: honeylocust and pagoda tree 806-862; December 2026: bare, brown seed heads still on [L795N].
- Road: bike lane at the kerb, no parking, two lanes; from about s 795 the right lane is for buses and right turns: plates at s 810, 900, 912
  (READ [D2]; LOOK [L795N] 2026-12-17), a white word and a right arrow on the road [W3]. Keep the arrow, leave the word blank.
- Whether the walk just behind the kerb at s 700-800 and 845-872 is brick or concrete across its full width: NOT RESOLVED.

**North, the floating stop, s 874-897** (LOOK [W3] 2018-12-29; positions MAP and READ)
- Island about 23 m long, rounded granite nose about 0.6 m wide, granite kerb on both sides, brick floor with charcoal bricks, concrete pad under a shelter
  with white posts and a black curved roof on rust-brown feet. Stop post [-71.109043, 42.350473].
- Behind it the bike lane: dark asphalt 1.5-1.8 m between two kerbs. It rises to a **raised crossing at s 884 [-71.108954, 42.350484]** with three or four white
  bars, a yellow pad each side, shark-tooth triangles, an arrow and a bike symbol.
- Before it: white hatched buffer, white bendy posts (MAP says from s 869). Large guide sign on a grey post at s 878 N18 (blank).
- Walk side: kerb, brick strip 1.2 m laid in **stack bond**, lamp in it, then concrete panels; trees in square grates; knee-high black hoop fence at the lawn.

**South (730-766, then the car park), s 690-915**
- Standard walk 2.2. s 704-712: brick strip follows the bump-out curve, black iron bench with arms and timber slats, blue letter box
  [-71.106871, 42.349880], pay meter, bare pagoda trees [L704S] [L712S]. The bump-out face reads clearly in photos: kerb about 0.2 m wide on the curve.
- Bay s 706-804: cars, leaves in the gutter, pits of bare soil s 760-797; one grate at s 760; round iron cover 0.75 m in the walk [L760S] [L778S] [L786S].
- Trees: pagoda tree 706-725, honeylocust 730-797, red maple 827, 842 (READ). Hydrants 733, 809, 873.
- Car park s 821-889 with two driveways at s 861 and 867 across the walk (MAP). Shelter s 857-890 S21; bus stop [-71.108712, 42.350075].
- Parking ends at s 886; green lane from about s 895 at Carlton (LOOK 2023 [C895S] [C900S]).

### Block F. s 920-1048, Carlton Street to the bridge

*What makes it different: it is a road junction and a bridge over a motorway, not a campus street. Wide, bare, fenced, windy.*

**North (785-795)**
- Walk 3.4 m concrete, no beds (READ, MAP). Concrete wall and clipped hedge at s 953 [C953N]. Road widens from 13 to 23 m, 3 to 5 lanes (MAP).
- **Bright green bike lane `#6FBF4A`** beyond University Road (LOOK [W3] 2018-12, [C953N] 2023), white bendy posts in a hatched buffer from s 869 to 1046 (MAP).
- Hydrants s 922, 1011. Lamps 912, 933, 957, then 977, 1000, 1019 at N25. Benches s 925-929. No parking.

**South**
- Concrete walk with a brick strip of about 0.5 m at the kerb; black fence, part bars and part mesh, on a concrete wall above the motorway; double-arm
  motorway lamps behind it (LOOK 2023 [C931S] [C1030S]).
- Bike lane with hatched buffer and white bendy posts every 2-3 m from s 920 to 1032 (MAP, LOOK).
- A sign 1.5 m square at s 945 S (READ size, blank).

**At the bridge (s 1030-1064)**
- Ladders at s 1032 S and 1033 N (MAP). Yellow pads and yellow strips by the tracks; concrete track slab; green crossing lanes with short white dashes on both sides
  [L1035S] [L1058N] (LOOK 2025).
- Black round mast arms with black back plates; small bike signals on the arm on the north side and on a post on the south (READ codes R10-10b at s 1035 S and
  1042 N; LOOK 2023).
- Lamps on the bridge corner are black with a scrolled bracket, not the straight arm of the avenue (LOOK 2023, sheet).

## 5. Things that repeat, and how they wear

| Thing | What to draw | Source |
|---|---|---|
| Lane line | white dashes about 3 m | LOOK [W2] |
| Parking line | solid white, with a cross tick or T every 6-7 m (ESTIMATE); city standard: white, 0.10 m wide | LOOK [L128S] [W2]; READ [D6] |
| Bike lane | white lines both sides, bike symbol; dashed at bus stops and turns | LOOK [W7] |
| Crossing width | 3.05 m unless the city says otherwise, bars 0.30 m | READ [D6] |
| Iron covers in the road | round, 0.75 m, ribbed; often in a rectangular paler patch | LOOK [W2] [L200S] |
| Catch basins | square iron grate against the kerb, at the low corner of a bay (s 155 S, 200 S, 560 S) | LOOK |
| Lamp foot | fluted, wide round base, bolts; paint chipped to orange-brown on shafts by the crossing | LOOK [L175S] [L200S] |
| Pay meters | **tall, black, flat head on a black post, under a blue 0.30 x 0.46 m plate; one for several cars.** Seen at s 128 S, 134 N, 178 N33, 232 N, 293 N, 297 S, 517 N, 615 S, 624 N, 704 S, 778 S | LOOK 2026-11 |
| Signs | strapped to lamp posts with two steel bands, up to three plates one above the other | LOOK [L712S] [L631S] |
| Dirt | gum on concrete, leaves in gutters in autumn, utility paint in yellow, orange and pink, tape and stickers on posts, a black bin bag by the kerb | LOOK |
| Road surface | many ages: pale coarse old asphalt inside junctions, darker smooth lanes, straight sealed joints, crack nets along the bays | LOOK [L200S] |

**For the eye at 1.65 m:** the player will see, looking down, kerb + brick strip + granite band + concrete joint within 3 m. Those four edges do more for the
street than any single object. Looking along, the bump-outs, the low rail with ball tops and the row of fluted lamps every 20 m carry the depth.

## 6. The model against the street

File and line are in `wt/streets`.

| # | Where | What the model has | What is there | Mark |
|---|---|---|---|---|
| 1 | `tools/patch_ground.mjs:47`; `src/markings.js:58,167,171` | brick cycle track with charcoal symbols, s 810-872 N | lane in the road; the brick is sidewalk. `refs/survey/b6-quick-checks.md` section 3 already says so; the code was never changed | LOOK, MAP |
| 2 | `tools/patch_ground.mjs:49` | kerb-separated track s 872-1048, both sides | road-level lane, hatched buffer, white bendy posts from s 869 N and 920 S; buffer at s 309-440 N missing | MAP, LOOK |
| 3 | `src/markings.js:23` | "No green anywhere" | green at the places in section 0, point 4 | LOOK, MAP |
| 4 | `tools/patch_ground.mjs:57` | parking strip both sides | none s 682-1046 N, 372-554 S, 886-1048 S; bays cut into the south walk | MAP, READ |
| 5 | `public/data/ground.json` roads[101], s 880-940 N, about [-71.1090, 42.3504] to [-71.1097, 42.3505] | kerbs at 3.7-5.9 and 14.5-15.9 | 6.5 and 19.4-21.3: 3 m too far south, 3 m too narrow | READ [D1] |
| 6 | `src/ground.js:55,90` | plain pale sidewalk, 2.4 m | 3.4-7.6 m, in strips (section 2) | READ, LOOK |
| 7 | `src/markings.js:118` | brick strip only at s 780-872 N | both sides, nearly the whole stretch | LOOK |
| 8 | `src/ground.js:70-80` | sidewalk 0.04, road 0.045: flat | kerbs 125-190 mm high, ramps, inlets, covers, joints | READ, LOOK |
| 9 | `src/markings.js:101,245-246` | rust-red pads 1.2 x 0.6 at every signalised kerb | yellow; wider; none at s 173 N, 178 N, 548 and 558 S; yellow strips by the tracks missing | LOOK, MAP |
| 10 | `src/markings.js:110` | brick just INSIDE the bollards | brick OUTSIDE them up to the kerb; pink granite inside | LOOK |
| 11 | `src/markings.js:278-294` | union plaza: a course line every 1.0 m | brick with a 0.3 m granite grid at 3-4 m | LOOK |
| 12 | `src/markings.js:229-234` | brick crossing as 0.5 m bands in two colours, 0.3 m white side stripes | running-bond brick, thin white lines | LOOK |
| 13 | `src/transit-data.js:114` | chain link both sides, whole way | five edges (section 3); chain link only at Blandford, between the tracks | LOOK |
| 14 | `src/transit-data.js:67,74,80` | platforms 62.5 / 62 / 62 m | 66.4 and 63.5 / 79.5 / 74.1 m | READ (survey), MAP |
| 15 | `src/citylights-place.js:1` | "there is no lamp data", placed by rule | 122 posts with positions (A1) | READ |
| 16 | `src/street-furniture-place.js:45,65-71,501` | hydrants, bins, racks, pay stations by seeded spacing | real positions (A3, A6) | READ, MAP |
| 17 | `ground.json` trees | none s 290-726 N and s 280-780 S | about 45 trees N and 45 S (A2) | READ |
| 18 | `tools/bake_roadnet.mjs:84,965` | Cummington, s 553: reservation closed to vehicles | cars cross there under a signal | MAP, READ |
| 19 | nowhere | no floating stop, no raised crossing, no bike box | s 874-897 N, s 884, s 671 | LOOK, MAP |
| 20 | `src/markings.js:208` | yellow edge line only west of the bridge | also east, along the reservation kerb | LOOK |
| 21 | nowhere | no bus / right-turn lane arrows | s 795-936 N | READ, LOOK |

**Suggested order** (ESTIMATE of worth to the eye): kerb line and height with the south bays (4, 5, 8); strips of the walk (6, 7, 10, 11); remove the two false tracks and add green
and pads (1, 2, 3, 9); fences (13, 14); real lamps, trees, furniture (15, 16, 17); floating stop (19).
Moving the kerbs and closing the tracks also changes `roadnet.json`, so traffic and cyclists must be baked again and tested. Not done here.

## 7. Open points of the other studies that this one settles

- **Pad colour at BU corners:** yellow, `#E9B93A`, worn to `#C9A23C` (LOOK 2023-2026).
- **Bond of the brick strip:** long courses along the kerb; stack bond at the floating stop; herringbone in the openings; running bond in plazas.
- **North main walk:** concrete from s 205 to about 660.
- **Green paint east of the bridge:** exists, in patches (section 0, point 4).

## 7b. NOT RESOLVED

1. Exact start and end of each green patch, and its true colour. The earlier survey also reports green in front of the union (773); my dated photos show it only beyond University Road.
2. Brick or concrete for the main walk N at s 700-800 and 845-872.
3. True width of the brick strips. No drawing found; all from photos.
4. Whether the floating stop still looks as in December 2018, and the bendy posts as in 2023. MAP (edited autumn 2026) agrees with both.
5. How many new pay meters there are, and whether every old grey one has gone. The city's meter table is from 2017.
6. The exact points where one fence changes to the next, and the fence at s 540-560 and 668-699.
7. Number and spacing of the Marsh Plaza bollards.
8. Spacing of the parking ticks; which bays have crosses and which have T marks.
9. The finished paving in front of 700 (s 446-546 S) after the works of 2026.
10. Drains and covers: only those seen in photos are listed; no public list was found.
11. The street clock's exact spot.
12. The city's own road-marking layer asks for a login. I left it alone, and did not try two neighbouring layers that are not on the city's public list. If someone has a proper login,
    it would settle points 1 and 8.

## 8. Tables of positions

Made by script from the files in `streets/work-central/data`. World metres: `toWorld(lng, lat)` in `src/frame.js`.

### A1. Street lamps (READ, city lamp list [D3])

Form: s side d [lng, lat]. "double" = the list holds two records at one point (two lamp heads).

**North, kerb row (41)**

92 N18.0 [-71.099455, 42.349316] ; 115 N18.0 [-71.099731, 42.349349] ; 135 N18.1 [-71.099963, 42.349376] ;
152 N18.3 [-71.100170, 42.349402] ; 172 N18.3 [-71.100404, 42.349431] ; 205 N18.4 [-71.100804, 42.349478] double ;
226 N18.4 [-71.101054, 42.349509] ; 249 N18.3 [-71.101333, 42.349542] ; 270 N18.3 [-71.101591, 42.349573] ;
293 N18.3 [-71.101867, 42.349606] ; 315 N18.4 [-71.102133, 42.349638] ; 337 N18.3 [-71.102396, 42.349669] ;
359 N18.3 [-71.102662, 42.349701] ; 381 N18.3 [-71.102926, 42.349733] ; 407 N18.6 [-71.103233, 42.349770] ;
430 N16.8 [-71.103508, 42.349786] ; 455 N16.6 [-71.103815, 42.349823] ; 475 N18.7 [-71.104050, 42.349871] ;
497 N18.7 [-71.104313, 42.349903] ; 517 N19.9 [-71.104549, 42.349943] ; 539 N17.1 [-71.104820, 42.349950] ;
558 N17.3 [-71.105053, 42.349980] ; 581 N20.2 [-71.105320, 42.350037] ; 601 N20.3 [-71.105564, 42.350068] ;
624 N20.5 [-71.105833, 42.350100] ; 646 N19.0 [-71.106100, 42.350118] ; 666 N19.2 [-71.106340, 42.350148] ;
699 N18.8 [-71.106735, 42.350195] ; 719 N18.7 [-71.106980, 42.350224] ; 740 N18.3 [-71.107237, 42.350252] ;
759 N18.2 [-71.107461, 42.350279] ; 780 N18.0 [-71.107711, 42.350308] ; 795 N18.1 [-71.107889, 42.350332] ;
810 N18.1 [-71.108071, 42.350354] ; 831 N18.0 [-71.108325, 42.350384] ; 851 N17.9 [-71.108560, 42.350413] ;
877 N20.9 [-71.108871, 42.350479] ; 893 N21.0 [-71.109062, 42.350503] ; 912 N19.3 [-71.109292, 42.350516] ;
933 N19.7 [-71.109551, 42.350551] ; 957 N22.9 [-71.109825, 42.350611]

**North, on the platforms and reservation (4)**

480 N4.2 [-71.104134, 42.349749] ; 529 N4.0 [-71.104724, 42.349819] ; 722 N4.3 [-71.107039, 42.350100] ;
771 N4.0 [-71.107634, 42.350171]

**North, second row, building side (22)**

136 N26.1 [-71.099962, 42.349449] ; 154 N26.0 [-71.100183, 42.349473] ; 460 N26.7 [-71.103849, 42.349919] ;
478 N26.8 [-71.104072, 42.349947] ; 513 N28.9 [-71.104483, 42.350017] ; 526 N28.9 [-71.104643, 42.350036] ;
544 N26.6 [-71.104864, 42.350042] ; 593 N26.9 [-71.105458, 42.350115] ; 633 N26.9 [-71.105929, 42.350170] ;
728 N26.8 [-71.107070, 42.350309] ; 776 N27.9 [-71.107644, 42.350391] ; 781 N27.9 [-71.107699, 42.350397] ;
803 N26.4 [-71.107966, 42.350417] ; 854 N26.2 [-71.108580, 42.350491] ; 883 N26.0 [-71.108936, 42.350534] ;
895 N25.6 [-71.109080, 42.350548] ; 933 N26.5 [-71.109530, 42.350610] ; 936 N31.0 [-71.109565, 42.350655] ;
976 N28.8 [-71.110045, 42.350690] ; 977 N24.3 [-71.110068, 42.350653] ; 1000 N25.6 [-71.110337, 42.350696] ;
1019 N27.2 [-71.110573, 42.350737]

**South, kerb row (41)**

95 S18.9 [-71.099558, 42.348992] ; 113 S19.1 [-71.099773, 42.349015] ; 135 S19.3 [-71.100037, 42.349044] ;
155 S17.5 [-71.100273, 42.349088] ; 175 S18.2 [-71.100516, 42.349111] ; 200 S17.2 [-71.100813, 42.349154] ;
223 S19.8 [-71.101101, 42.349166] ; 250 S17.3 [-71.101415, 42.349228] ; 272 S19.8 [-71.101692, 42.349238] ;
297 S19.8 [-71.101987, 42.349273] ; 317 S19.7 [-71.102231, 42.349303] ; 341 S17.2 [-71.102514, 42.349360] ;
361 S17.1 [-71.102754, 42.349389] double ; 383 S17.1 [-71.103018, 42.349421] ; 403 S16.7 [-71.103258, 42.349451] ;
423 S16.9 [-71.103496, 42.349477] ; 446 S16.8 [-71.103769, 42.349513] ; 470 S17.1 [-71.104059, 42.349546] ;
494 S16.8 [-71.104346, 42.349584] ; 516 S17.2 [-71.104610, 42.349612] ; 536 S17.2 [-71.104853, 42.349642] ;
562 S17.1 [-71.105162, 42.349679] ; 581 S17.1 [-71.105388, 42.349706] ; 606 S20.2 [-71.105704, 42.349715] ;
631 S20.1 [-71.106001, 42.349751] ; 654 S17.1 [-71.106264, 42.349809] ; 667 S16.9 [-71.106428, 42.349830] ;
690 S17.0 [-71.106701, 42.349865] ; 712 S19.8 [-71.106972, 42.349872] ; 735 S19.8 [-71.107243, 42.349906] ;
760 S19.9 [-71.107548, 42.349943] ; 785 S20.0 [-71.107852, 42.349979] ; 809 S17.4 [-71.108137, 42.350039] ;
832 S17.5 [-71.108408, 42.350071] ; 855 S20.2 [-71.108687, 42.350082] ; 875 S20.2 [-71.108925, 42.350110] ;
892 S18.4 [-71.109134, 42.350153] ; 934 S21.6 [-71.109634, 42.350184] ; 956 S23.7 [-71.109901, 42.350196] ;
992 S23.6 [-71.110334, 42.350248] ; 1030 S23.7 [-71.110796, 42.350300]

**South, on the platforms and reservation (4)**

462 S5.8 [-71.103936, 42.349634] ; 511 S6.1 [-71.104535, 42.349705] ; 704 S6.0 [-71.106854, 42.349984] ;
755 S6.4 [-71.107462, 42.350055]

**South, second row, building side (10)**

113 S28.0 [-71.099796, 42.348937] ; 122 S28.1 [-71.099897, 42.348948] ; 189 S26.3 [-71.100694, 42.349057] ;
366 S31.5 [-71.102839, 42.349269] ; 558 S28.4 [-71.105132, 42.349573] ; 829 S24.3 [-71.108390, 42.350007] ;
854 S24.2 [-71.108691, 42.350045] ; 880 S24.3 [-71.108996, 42.350083] ; 901 S31.0 [-71.109268, 42.350055] ;
921 S31.7 [-71.109496, 42.350076]

### A2. Trees and empty pits (READ, city tree list [D5]; dbh = trunk width at chest height, inches)


**North**

97 20.1 [-71.099510, 42.349342] Honeylocust 13 ;
113 20.2 [-71.099700, 42.349365] Honeylocust 7 ;
132 21.9 [-71.099930, 42.349407] Honeylocust 14 ;
149 20.7 [-71.100136, 42.349420] Honeylocust 14 ;
158 21.4 [-71.100240, 42.349438] Elm, American 40 ;
177 29.4 [-71.100450, 42.349537] Maple, Red 11 ;
192 32.0 [-71.100624, 42.349580] Maple, Red 10 ;
210 21.2 [-71.100860, 42.349510] Empty Pit/Planting Site ;
221 20.1 [-71.101000, 42.349518] Pagoda Tree, Japanese 7 ;
230 20.8 [-71.101105, 42.349537] Honeylocust 3 ;
237 20.5 [-71.101190, 42.349545] Honeylocust 5 ;
245 20.6 [-71.101280, 42.349556] Honeylocust 6 ;
252 20.6 [-71.101370, 42.349567] Honeylocust 5 ;
261 20.7 [-71.101470, 42.349580] Honeylocust 4 ;
268 20.6 [-71.101560, 42.349590] Honeylocust 7 ;
275 20.7 [-71.101640, 42.349600] Honeylocust 5 ;
282 20.9 [-71.101730, 42.349613] Elm, Chinese 5 ;
290 20.5 [-71.101820, 42.349620] Elm, Chinese 4 ;
297 21.1 [-71.101910, 42.349636] Elm, Chinese 7 ;
305 20.8 [-71.102000, 42.349644] Elm, Chinese 8 ;
313 21.1 [-71.102104, 42.349660] Elm, Chinese 5 ;
321 20.7 [-71.102200, 42.349667] Elm, Chinese 6 ;
326 21.2 [-71.102251, 42.349678] Oak, Swamp White 3 ;
343 21.0 [-71.102466, 42.349702] Oak, Swamp White 3 ;
350 22.0 [-71.102541, 42.349720] Oak, Swamp White 3 ;
356 21.2 [-71.102613, 42.349721] Oak, Swamp White 3 ;
364 21.7 [-71.102716, 42.349738] Oak, Swamp White 3 ;
372 21.6 [-71.102804, 42.349748] Oak, Swamp White 3 ;
379 21.3 [-71.102889, 42.349755] Oak, Swamp White 3 ;
386 21.6 [-71.102982, 42.349769] Oak, Swamp White 3 ;
395 22.0 [-71.103084, 42.349784] Oak, Swamp White 3 ;
403 21.7 [-71.103182, 42.349793] Oak, Swamp White 3 ;
412 21.9 [-71.103286, 42.349806] Oak, Swamp White 3 ;
418 20.9 [-71.103359, 42.349806] Oak, Swamp White 3 ;
434 30.2 [-71.103522, 42.349911] Elm, Hybrid 5 ;
460 19.2 [-71.103870, 42.349854] Pagoda Tree, Japanese 4 ;
471 21.2 [-71.104000, 42.349888] Pagoda Tree, Japanese 6 ;
479 20.7 [-71.104095, 42.349895] Honeylocust 3 ;
485 20.6 [-71.104170, 42.349903] Elm, Chinese 5 ;
493 20.7 [-71.104260, 42.349915] Elm, Chinese 5 ;
501 21.5 [-71.104360, 42.349934] Elm, Chinese 4 ;
509 20.9 [-71.104454, 42.349940] Elm, Chinese 4 ;
531 19.9 [-71.104720, 42.349964] Oak, Northern Red 6 ;
537 19.6 [-71.104790, 42.349970] Oak, Northern Red 8 ;
554 20.5 [-71.104996, 42.350002] Oak, Northern Red 7 ;
567 21.5 [-71.105156, 42.350030] Elm, Chinese 7 ;
575 21.4 [-71.105250, 42.350040] Elm, Chinese 6 ;
583 21.1 [-71.105340, 42.350048] Elm, Chinese 6 ;
591 21.1 [-71.105440, 42.350060] Elm, Chinese 6 ;
598 22.3 [-71.105520, 42.350080] Elm, Chinese 5 ;
603 22.2 [-71.105580, 42.350086] Elm, Chinese 6 ;
614 21.8 [-71.105710, 42.350098] Elm, Chinese 7 ;
621 22.0 [-71.105800, 42.350110] Elm, Chinese 7 ;
629 21.9 [-71.105890, 42.350120] Elm, Chinese 6 ;
636 22.1 [-71.105980, 42.350132] Elm, Chinese 6 ;
728 20.6 [-71.107080, 42.350254] Elm, Chinese 6 ;
737 20.4 [-71.107190, 42.350266] Elm, Chinese 8 ;
750 21.1 [-71.107346, 42.350292] Honeylocust 2 ;
762 20.5 [-71.107490, 42.350304] Elm, Chinese 8 ;
769 20.5 [-71.107580, 42.350315] Elm, Chinese 6 ;
777 20.6 [-71.107670, 42.350327] Elm, Chinese 8 ;
784 20.6 [-71.107760, 42.350338] Elm, Chinese 6 ;
792 20.7 [-71.107850, 42.350350] Elm, Chinese 6 ;
799 20.2 [-71.107940, 42.350357] Elm, Chinese 6 ;
806 20.5 [-71.108025, 42.350370] Honeylocust 2 ;
814 20.7 [-71.108120, 42.350384] Pagoda Tree, Japanese 10 ;
828 19.7 [-71.108284, 42.350395] Honeylocust 3 ;
836 19.3 [-71.108376, 42.350403] Honeylocust 2 ;
847 20.8 [-71.108510, 42.350433] Pagoda Tree, Japanese 4 ;
856 20.1 [-71.108620, 42.350440] Pagoda Tree, Japanese 8 ;
862 20.3 [-71.108696, 42.350452] Honeylocust 2 ;
873 22.5 [-71.108820, 42.350487] Pagoda Tree, Japanese 7 ;
882 23.6 [-71.108925, 42.350510] Pagoda Tree, Japanese 9 ;
899 23.3 [-71.109130, 42.350533] Pagoda Tree, Japanese 10 ;
908 20.9 [-71.109240, 42.350525] Honeylocust 2 ;

**South**

92 18.1 [-71.099520, 42.348995] Honeylocust 8 ;
101 17.8 [-71.099625, 42.349010] Honeylocust 3 ;
112 18.1 [-71.099754, 42.349022] Pagoda Tree, Japanese 9 ;
118 18.2 [-71.099830, 42.349030] Ginkgo 2 ;
124 18.1 [-71.099910, 42.349040] Pagoda Tree, Japanese 7 ;
132 18.3 [-71.100006, 42.349050] Pagoda Tree, Japanese 8 ;
140 18.4 [-71.100100, 42.349060] Pagoda Tree, Japanese 5 ;
146 18.2 [-71.100174, 42.349070] Pagoda Tree, Japanese 5 ;
157 17.6 [-71.100300, 42.349090] Pagoda Tree, Japanese 6 ;
165 17.6 [-71.100400, 42.349102] Pagoda Tree, Japanese 5 ;
190 29.2 [-71.100716, 42.349033] Honeylocust 5 ;
197 17.2 [-71.100784, 42.349150] Maple, Red 5 ;
217 18.0 [-71.101030, 42.349174] Maple, Red 5 ;
233 17.6 [-71.101210, 42.349200] Maple, Red 6 ;
240 18.2 [-71.101300, 42.349205] Maple, Red 6 ;
247 18.4 [-71.101380, 42.349213] Maple, Red 6 ;
254 18.4 [-71.101470, 42.349224] Maple, Red 6 ;
261 18.8 [-71.101555, 42.349230] Maple, Red 6 ;
272 18.7 [-71.101685, 42.349247] Maple, Red 6 ;
280 18.3 [-71.101780, 42.349262] Maple, Red 6 ;
291 19.7 [-71.101920, 42.349266] Maple, Red 5 ;
302 19.2 [-71.102040, 42.349285] Maple, Red 6 ;
312 19.2 [-71.102165, 42.349300] Maple, Red 6 ;
322 19.7 [-71.102290, 42.349310] Maple, Red 5 ;
334 17.1 [-71.102425, 42.349350] Maple, Red 6 ;
347 16.6 [-71.102580, 42.349373] Maple, Red 5 ;
356 16.9 [-71.102690, 42.349384] Maple, Red 5 ;
392 18.2 [-71.103120, 42.349422] Pear, Callery 4 ;
406 16.5 [-71.103294, 42.349457] Pear, Callery 8 ;
414 16.2 [-71.103386, 42.349470] Pear, Callery 6 ;
435 17.6 [-71.103645, 42.349490] Pear, Callery 8 ;
441 18.1 [-71.103720, 42.349495] Pear, Callery 6 ;
455 18.2 [-71.103880, 42.349514] Pear, Callery 6 ;
466 17.8 [-71.104010, 42.349533] Pear, Callery 7 ;
481 18.2 [-71.104190, 42.349552] Pear, Callery 6 ;
488 17.7 [-71.104280, 42.349567] Pear, Callery 5 ;
503 17.5 [-71.104454, 42.349590] Pear, Callery 5 ;
513 16.9 [-71.104570, 42.349610] Pear, Callery 5 ;
521 17.2 [-71.104675, 42.349620] Pear, Callery 4 ;
530 16.8 [-71.104774, 42.349636] Pear, Callery 8 ;
566 15.8 [-71.105210, 42.349697] Oak, Northern Red 7 ;
572 16.7 [-71.105280, 42.349697] Oak, Northern Red 4 ;
578 16.2 [-71.105350, 42.349710] Oak, Northern Red 6 ;
590 20.1 [-71.105510, 42.349693] Pagoda Tree, Japanese 6 ;
596 20.2 [-71.105580, 42.349700] Pagoda Tree, Japanese 9 ;
603 20.2 [-71.105660, 42.349710] Empty Pit/Planting Site ;
612 19.6 [-71.105770, 42.349728] Oak, Northern Red 2 ;
619 20.5 [-71.105860, 42.349730] Pagoda Tree, Japanese 7 ;
628 20.4 [-71.105960, 42.349743] Scheduled Planting Site - Fall 2026 5 ;
636 19.7 [-71.106057, 42.349761] Hornbeam, American 2 ;
642 19.6 [-71.106130, 42.349770] Pagoda Tree, Japanese 5 ;
660 17.4 [-71.106346, 42.349815] Honeylocust 6 ;
706 18.7 [-71.106895, 42.349873] Pagoda Tree, Japanese 6 ;
715 18.5 [-71.107000, 42.349888] Pagoda Tree, Japanese 9 ;
725 18.5 [-71.107124, 42.349903] Pagoda Tree, Japanese 8 ;
730 19.0 [-71.107190, 42.349907] Honeylocust 8 ;
755 18.9 [-71.107490, 42.349945] Honeylocust 5 ;
765 19.9 [-71.107605, 42.349950] Honeylocust 5 ;
781 20.3 [-71.107800, 42.349970] Honeylocust 6 ;
789 20.5 [-71.107895, 42.349980] Honeylocust 5 ;
797 19.4 [-71.107990, 42.350002] Honeylocust 7 ;
827 17.9 [-71.108345, 42.350060] Maple, Red 8 ;
842 17.1 [-71.108530, 42.350090] Maple, Red 4 ;

### A3. Furniture (MAP, OpenStreetMap; the date is the last edit)


**Benches (86)**

165 S29.1 [-71.100421, 42.349000] back ; 217 S33.4 [-71.101057, 42.349037] no back ; 241 N20.9 [-71.101230, 42.349553] back ;
256 N20.1 [-71.101411, 42.349567] back ; 271 N21.2 [-71.101600, 42.349600] back ; 286 N19.9 [-71.101780, 42.349610] back ;
289 N26.4 [-71.101795, 42.349671] back ; 293 N26.4 [-71.101849, 42.349678] back ; 301 N21.1 [-71.101954, 42.349642] back ;
314 N21.0 [-71.102112, 42.349660] back ; 349 N22.0 [-71.102526, 42.349719] back ; 353 N22.0 [-71.102572, 42.349724] back ;
485 S16.3 [-71.104242, 42.349575] back ; 490 N21.4 [-71.104226, 42.349917] back ; 503 N21.0 [-71.104378, 42.349932] back ;
535 N21.3 [-71.104759, 42.349982] back ; 554 N21.0 [-71.104995, 42.350007] back ; 563 S21.5 [-71.105178, 42.349642] back ;
572 N23.4 [-71.105202, 42.350053] back ; 588 N21.0 [-71.105405, 42.350055] back ; 592 S19.3 [-71.105525, 42.349702] back ;
602 N21.2 [-71.105576, 42.350077] back ; 617 N20.9 [-71.105750, 42.350094] no back ; 621 S19.7 [-71.105877, 42.349740] back ;
632 N22.2 [-71.105925, 42.350126] back ; 633 S25.5 [-71.106034, 42.349705] no back ; 641 S25.2 [-71.106130, 42.349719] no back ;
652 N21.8 [-71.106166, 42.350151] no back ; 658 N20.6 [-71.106241, 42.350150] no back ; 659 S17.9 [-71.106326, 42.349809] back ;
660 S19.0 [-71.106345, 42.349801] back ; 711 S18.8 [-71.106956, 42.349880] back ; 730 N21.5 [-71.107111, 42.350266] back ;
742 N29.8 [-71.107228, 42.350356] back ; 746 N20.3 [-71.107300, 42.350279] back ; 753 N29.7 [-71.107362, 42.350372] back ;
759 N19.7 [-71.107455, 42.350293] back ; 766 N21.8 [-71.107531, 42.350321] back ; 781 N21.6 [-71.107712, 42.350342] back ;
796 N21.4 [-71.107898, 42.350363] back ; 810 N20.3 [-71.108068, 42.350374] back ; 813 N31.2 [-71.108076, 42.350474] back ;
814 N31.0 [-71.108094, 42.350474] back ; 815 N33.1 [-71.108097, 42.350494] back ; 815 N32.1 [-71.108108, 42.350487] back ;
816 N30.9 [-71.108119, 42.350477] back ; 817 N30.8 [-71.108127, 42.350477] back ; 822 N30.9 [-71.108190, 42.350485] back ;
823 N31.0 [-71.108199, 42.350488] back ; 824 N29.3 [-71.108215, 42.350474] back ; 824 N32.7 [-71.108208, 42.350504] back ;
824 N29.5 [-71.108217, 42.350476] back ; 824 N32.2 [-71.108213, 42.350501] back ; 825 S17.5 [-71.108320, 42.350061] back ;
825 N30.9 [-71.108232, 42.350491] back ; 828 S17.6 [-71.108362, 42.350065] back ; 831 N30.9 [-71.108304, 42.350499] back ;
832 N30.9 [-71.108316, 42.350501] back ; 833 N28.8 [-71.108330, 42.350484] back ; 833 N32.6 [-71.108325, 42.350518] back ;
834 N29.3 [-71.108335, 42.350489] back ; 834 N32.1 [-71.108330, 42.350514] back ; 835 N30.6 [-71.108348, 42.350503] back ;
835 N30.7 [-71.108349, 42.350504] back ; 841 S17.8 [-71.108512, 42.350081] back ; 841 N30.0 [-71.108422, 42.350507] back ;
842 N30.9 [-71.108426, 42.350515] back ; 843 N29.3 [-71.108445, 42.350503] back ; 843 N28.3 [-71.108448, 42.350494] back ;
843 N32.1 [-71.108440, 42.350528] back ; 844 N30.7 [-71.108459, 42.350518] back ; 845 N30.1 [-71.108464, 42.350513] back ;
851 N33.9 [-71.108532, 42.350555] no back ; 851 N21.4 [-71.108559, 42.350445] back ; 869 N27.9 [-71.108756, 42.350528] back ;
884 N28.3 [-71.108945, 42.350555] back ; 888 S19.0 [-71.109081, 42.350141] no back ; 891 S18.2 [-71.109116, 42.350153] no back ;
895 N27.2 [-71.109072, 42.350561] back ; 895 N30.0 [-71.109071, 42.350586] back ; 897 N27.2 [-71.109103, 42.350565] back ;
898 N29.2 [-71.109101, 42.350583] back ; 925 N36.0 [-71.109422, 42.350684] back ; 925 N33.9 [-71.109426, 42.350665] back ;
925 N31.7 [-71.109431, 42.350646] back ; 929 N36.1 [-71.109468, 42.350690] back

**Bins (20)**

95 S21.2 [-71.099559, 42.348972] ; 167 N19.5 [-71.100341, 42.349433] ; 214 S17.8 [-71.100985, 42.349170] ;
233 N21.7 [-71.101136, 42.349549] ; 294 N20.8 [-71.101875, 42.349630] ; 362 N22.7 [-71.102680, 42.349744] ;
408 N21.4 [-71.103240, 42.349796] ; 442 S15.2 [-71.103716, 42.349521] ; 453 N25.6 [-71.103773, 42.349900] ;
535 S15.1 [-71.104832, 42.349658] ; 539 N20.6 [-71.104810, 42.349981] ; 619 S19.5 [-71.105847, 42.349738] ;
625 N21.8 [-71.105841, 42.350113] ; 652 S17.1 [-71.106247, 42.349807] ; 720 N21.2 [-71.106989, 42.350248] ;
802 N19.1 [-71.107975, 42.350351] ; 850 S18.3 [-71.108623, 42.350091] ; 892 N30.3 [-71.109031, 42.350585] ;
928 N37.8 [-71.109457, 42.350704] ; 977 N37.9 [-71.110042, 42.350773]

**Recycling bins (14)**

168 N19.2 [-71.100355, 42.349433] ; 212 S17.5 [-71.100963, 42.349170] ; 233 N21.7 [-71.101136, 42.349549] ;
294 N20.8 [-71.101875, 42.349630] ; 362 N22.8 [-71.102681, 42.349744] ; 408 N21.4 [-71.103241, 42.349796] ;
440 S15.4 [-71.103700, 42.349517] ; 454 N26.1 [-71.103785, 42.349906] ; 535 S15.1 [-71.104837, 42.349659] ;
539 N20.4 [-71.104819, 42.349980] ; 617 S19.4 [-71.105832, 42.349737] ; 624 N20.4 [-71.105841, 42.350101] ;
802 N19.1 [-71.107977, 42.350351] ; 891 N30.4 [-71.109022, 42.350584]

**Bike racks (28)**

197 N29.8 [-71.100690, 42.349567] rack 40 ; 236 S17.4 [-71.101248, 42.349207] stands 8 ; 250 N20.7 [-71.101339, 42.349564] stands 6 ;
267 S17.4 [-71.101626, 42.349252] stands 8 ; 309 N21.0 [-71.102048, 42.349652] stands 6 ; 359 N22.8 [-71.102645, 42.349740] stands 6 ;
405 N21.4 [-71.103206, 42.349793] stands 6 ; 432 N34.4 [-71.103499, 42.349946] stands 4 ; 483 N21.5 [-71.104138, 42.349907] stands 6 ;
509 N20.8 [-71.104454, 42.349939] stands 4 ; 527 N20.7 [-71.104675, 42.349966] stands 6 ; 572 N18.8 [-71.105216, 42.350013] stands 15 ;
580 N22.5 [-71.105299, 42.350056] stands 6 ; 584 S18.1 [-71.105433, 42.349702] stands 2 ; 609 N22.1 [-71.105657, 42.350095] stands 6 ;
636 S35.6 [-71.106092, 42.349620] stands ; 638 N22.4 [-71.106005, 42.350138] stands 6 ; 654 S17.1 [-71.106275, 42.349810] stands 4 ;
686 S31.1 [-71.106679, 42.349733] stands 2 ; 718 S20.3 [-71.107051, 42.349878] stands 2 ; 741 N21.0 [-71.107239, 42.350277] stands 6 ;
748 N19.8 [-71.107321, 42.350277] stands 6 ; 752 N19.4 [-71.107379, 42.350280] stands 6 ; 809 S17.2 [-71.108125, 42.350039] stands 3 ;
828 N20.5 [-71.108285, 42.350402] stands 6 ; 835 S17.6 [-71.108444, 42.350075] stands 3 ; 844 N21.0 [-71.108473, 42.350431] stands 6 ;
858 N20.3 [-71.108641, 42.350445] rack 10

**Letter boxes (blue) (4)**

200 N22.0 [-71.100739, 42.349502] ; 558 S16.5 [-71.105112, 42.349679] ; 644 N19.4 [-71.106082, 42.350120] ;
704 S17.6 [-71.106871, 42.349880]

**Map boards (2)**

320 N26.5 [-71.102178, 42.349718] ; 861 N26.3 [-71.108672, 42.350504]

**Bus stop posts (8)**

213 N21.7 [-71.100899, 42.349520] shelter yes, bench yes ; 386 S20.4 [-71.103058, 42.349396] shelter yes, bench yes ; 424 S14.5 [-71.103498, 42.349499] shelter yes, bench no ;
464 N18.3 [-71.103918, 42.349852] shelter yes, bench yes ; 653 S16.6 [-71.106259, 42.349813] shelter no, bench yes ; 715 N21.4 [-71.106930, 42.350243] shelter no, bench no ;
857 S21.2 [-71.108711, 42.350075] shelter yes, bench yes ; 891 N17.9 [-71.109043, 42.350473] shelter yes, bench yes

### A4. Kerb ramps (MAP): "pad" = tactile pad tagged yes, "none" = tagged no


**Kerb points (65)**

170 S7.0 [-71.100438, 42.349204] pad ; 170 S15.8 [-71.100456, 42.349126] pad ; 170 S3.5 [-71.100436, 42.349236] ? ;
172 N3.1 [-71.100446, 42.349297] ? ; 173 N7.4 [-71.100448, 42.349336] pad ; 173 N18.7 [-71.100427, 42.349437] none lowered ;
177 S18.9 [-71.100545, 42.349108] ? ; 178 N22.3 [-71.100480, 42.349476] none lowered ; 189 S19.0 [-71.100685, 42.349123] ? ;
190 N22.9 [-71.100623, 42.349497] pad lowered ; 195 N4.6 [-71.100709, 42.349340] ? ; 195 S4.4 [-71.100727, 42.349260] ? ;
195 S7.0 [-71.100732, 42.349237] pad ; 195 S15.9 [-71.100752, 42.349159] pad lowered ; 196 N18.8 [-71.100699, 42.349469] pad lowered ;
196 N7.5 [-71.100724, 42.349368] ? ; 366 S18.8 [-71.102816, 42.349381] ? ; 378 S18.9 [-71.102953, 42.349396] ? ;
424 S3.5 [-71.103487, 42.349598] pad lowered ; 425 N4.0 [-71.103473, 42.349665] pad lowered ; 425 N8.0 [-71.103474, 42.349701] pad lowered ;
426 N17.3 [-71.103459, 42.349784] pad lowered ; 426 S15.9 [-71.103539, 42.349491] pad lowered ; 427 S6.7 [-71.103523, 42.349573] pad lowered ;
434 N23.9 [-71.103538, 42.349855] pad lowered ; 445 N24.1 [-71.103674, 42.349874] ? ; 449 S15.6 [-71.103806, 42.349528] pad lowered ;
449 N7.8 [-71.103759, 42.349736] pad lowered ; 449 N17.8 [-71.103742, 42.349826] pad lowered ; 450 S3.6 [-71.103798, 42.349637] pad lowered ;
450 N3.4 [-71.103785, 42.349699] pad lowered ; 451 S7.1 [-71.103808, 42.349606] pad lowered ; 541 S15.6 [-71.104913, 42.349663] pad lowered ;
543 S7.2 [-71.104921, 42.349742] pad lowered ; 544 N17.5 [-71.104882, 42.349962] pad lowered ; 544 S3.7 [-71.104923, 42.349774] pad flush ;
544 N3.4 [-71.104910, 42.349836] pad flush ; 544 N8.3 [-71.104901, 42.349880] pad lowered ; 548 S19.2 [-71.104996, 42.349641] none lowered ;
558 S19.1 [-71.105114, 42.349656] none lowered ; 668 N4.0 [-71.106397, 42.350016] pad lowered ; 670 S15.6 [-71.106464, 42.349846] pad lowered ;
670 S6.5 [-71.106448, 42.349927] pad lowered ; 671 S3.3 [-71.106453, 42.349956] pad lowered ; 672 N6.0 [-71.106444, 42.350040] pad lowered ;
674 N19.4 [-71.106438, 42.350162] pad lowered ; 678 S18.5 [-71.106566, 42.349833] pad lowered ; 687 S18.3 [-71.106670, 42.349848] pad lowered ;
691 N19.3 [-71.106640, 42.350187] pad lowered ; 694 S15.6 [-71.106749, 42.349883] pad lowered ; 694 N8.6 [-71.106701, 42.350097] pad lowered ;
694 S7.0 [-71.106733, 42.349959] pad lowered ; 696 S3.3 [-71.106750, 42.349995] pad flush ; 696 N3.5 [-71.106738, 42.350055] pad flush ;
884 N21.4 [-71.108952, 42.350493] pad raised ; 897 S16.7 [-71.109184, 42.350175] pad lowered ; 898 S7.0 [-71.109178, 42.350262] pad flush ;
903 S22.9 [-71.109267, 42.350129] pad lowered ; 911 S3.5 [-71.109322, 42.350312] pad flush ; 915 N19.4 [-71.109336, 42.350523] pad lowered ;
916 N2.6 [-71.109372, 42.350374] pad flush ; 917 N6.3 [-71.109375, 42.350408] pad flush ; 925 S24.0 [-71.109535, 42.350151] pad lowered ;
937 N24.9 [-71.109591, 42.350602] pad lowered ; 948 N25.4 [-71.109719, 42.350622] pad lowered

### A5. Crossings (MAP), centre points


**Street crossings (32)**

170 S10.4 [-71.100445, 42.349174] ladder ; 173 N11.1 [-71.100441, 42.349369] ladder ; 184 N22.6 [-71.100549, 42.349486] ladder ;
184 S19.0 [-71.100625, 42.349116] ladder ; 195 S10.8 [-71.100741, 42.349203] ladder ; 196 N11.2 [-71.100716, 42.349401] ladder ;
372 S18.9 [-71.102882, 42.349389] ladder ; 426 N11.9 [-71.103468, 42.349736] ladder ; 427 S10.4 [-71.103529, 42.349540] ladder ;
435 N23.9 [-71.103554, 42.349857] ladder ; 440 N24.0 [-71.103612, 42.349866] ladder ; 449 N11.7 [-71.103753, 42.349771] ladder ;
450 S10.3 [-71.103807, 42.349577] ladder ; 542 S10.8 [-71.104917, 42.349708] ladder ; 544 N12.1 [-71.104893, 42.349913] ladder ;
553 S19.2 [-71.105064, 42.349649] ladder ; 670 S10.4 [-71.106455, 42.349892] surface ; 673 N13.0 [-71.106441, 42.350104] lines ;
682 S18.4 [-71.106611, 42.349840] ladder ; 693 N12.9 [-71.106676, 42.350134] lines ; 694 S10.3 [-71.106739, 42.349930] lines ;
861 S21.2 [-71.108762, 42.350081] no ; 867 S21.2 [-71.108837, 42.350091] no ; 884 N20.3 [-71.108954, 42.350484] zebra ;
897 S11.3 [-71.109181, 42.350223] ladder ; 913 S23.4 [-71.109396, 42.350140] ladder ; 916 N9.6 [-71.109365, 42.350437] ladder ;
943 N25.1 [-71.109663, 42.350612] ladder ; 949 N33.0 [-71.109713, 42.350690] no ; 1032 S8.4 [-71.110796, 42.350440] ladder ;
1033 N11.8 [-71.110761, 42.350619] ladder ; 1046 N30.0 [-71.110881, 42.350799] ladder

**Track crossings on foot or by car (32)**

171 S1.7 [-71.100438, 42.349252] ; 172 N1.7 [-71.100444, 42.349284] ; 184 S2.5 [-71.100595, 42.349263] ;
184 N2.3 [-71.100587, 42.349305] ; 195 N3.0 [-71.100712, 42.349326] ; 195 S3.1 [-71.100724, 42.349271] ;
424 S1.7 [-71.103483, 42.349614] ; 425 N1.8 [-71.103477, 42.349645] ; 440 S1.7 [-71.103665, 42.349638] ;
440 N1.8 [-71.103657, 42.349669] ; 450 N1.6 [-71.103788, 42.349683] ; 450 S1.9 [-71.103795, 42.349652] ;
544 N2.1 [-71.104912, 42.349825] ; 544 S2.2 [-71.104920, 42.349787] ; 553 N2.1 [-71.105024, 42.349838] ;
553 S2.1 [-71.105033, 42.349801] ; 669 N2.0 [-71.106412, 42.349999] ; 671 S1.9 [-71.106442, 42.349968] ;
682 S1.7 [-71.106578, 42.349988] ; 682 N1.8 [-71.106571, 42.350019] ; 696 S1.7 [-71.106747, 42.350009] ;
696 N2.0 [-71.106741, 42.350042] ; 912 S1.7 [-71.109337, 42.350331] ; 915 N1.7 [-71.109364, 42.350364] ;
927 S1.8 [-71.109515, 42.350351] ; 929 N1.5 [-71.109538, 42.350383] ; 1033 N1.6 [-71.110780, 42.350529] ;
1033 S1.5 [-71.110786, 42.350502] ; 1044 S1.6 [-71.110921, 42.350516] ; 1044 N1.6 [-71.110921, 42.350545] ;
1047 N1.6 [-71.110953, 42.350549] ; 1048 S1.6 [-71.110965, 42.350521]

### A6. Hydrants (READ, city hydrant list [D4])

189 S27.5 [-71.100695, 42.349046] ; 198 N17.4 [-71.100720, 42.349458] ; 253 S17.6 [-71.101448, 42.349229] ;
327 N18.4 [-71.102273, 42.349655] ; 431 S17.2 [-71.103592, 42.349486] ; 531 S17.8 [-71.104791, 42.349629] ;
590 N18.8 [-71.105429, 42.350037] ; 623 S18.3 [-71.105898, 42.349755] ; 733 S15.6 [-71.107216, 42.349941] ;
757 N15.6 [-71.107441, 42.350253] ; 809 S14.6 [-71.108128, 42.350063] ; 848 N15.0 [-71.108536, 42.350384] ;
873 S22.4 [-71.108908, 42.350088] ; 922 N18.7 [-71.109421, 42.350526] ; 1011 N24.4 [-71.110476, 42.350701]

### A7. Signs (READ, city sign list [D2]): place, then plates as code and width x height in inches

Codes are the public standard numbers, so a builder can look up shape and colours in `poles_signs.md` 1.3. All lettering stays blank.
Plates marked removed are left out. "?" = no size in the list.

92 N18.9 [-71.099449, 42.349324] MP-6B ?, MPBZ ? ;
97 S17.9 [-71.099578, 42.349004] NA 12x30, MP-6B ? ;
107 N6.0 [-71.099660, 42.349231] D3-1 84x12 ;
109 S6.0 [-71.099706, 42.349127] D3-1 84x12 ;
111 N19.3 [-71.099679, 42.349354] T-1 12x18 ;
115 N19.1 [-71.099722, 42.349357] AC-# 18x18 ;
121 S18.3 [-71.099868, 42.349034] MPBZ 12x18, R7-107a 12x30 ;
128 S18.3 [-71.099947, 42.349043] MS-7 ? ;
129 N6.1 [-71.099915, 42.349262] D3-1 84x12 ;
130 S6.0 [-71.099948, 42.349155] D3-1 84x18 ;
134 N19.2 [-71.099958, 42.349386] MS-7 ?, MP-6B ? ;
135 S18.3 [-71.100041, 42.349054] AC-4 18x18, MP-6B ? ;
145 S18.4 [-71.100159, 42.349066] T-23(R) ? ;
151 N6.3 [-71.100182, 42.349294] D3-1 84x18 ;
152 N19.2 [-71.100170, 42.349410] MPBZ 12x18, R10-15R 24x24 ;
154 S6.2 [-71.100245, 42.349188] D3-1 84x12 ;
155 S16.4 [-71.100275, 42.349098] T-23 ? ;
161 N19.3 [-71.100275, 42.349424] T-23(L) 12x18 ;
168 S5.6 [-71.100407, 42.349213] R10-3 6x6 ;
169 N4.8 [-71.100398, 42.349307] R3-2 24x24 ;
170 N6.3 [-71.100404, 42.349321] R6-1R 30x12, R3-2 24x24 ;
172 N19.2 [-71.100403, 42.349439] R-12 18x18, D3-1a 42x6 ;
173 S18.2 [-71.100493, 42.349109] R10-3 6x6, W-23 12x18, R-12 18x18, D3-A51 ? ;
173 S11.4 [-71.100482, 42.349169] R3-2 24x24 ;
175 S17.3 [-71.100511, 42.349119] AC-4 18x18, R3-17 24x18 ;
176 N4.6 [-71.100482, 42.349315] NA 18x24, R10-3 6x6, W-23 12x18 ;
176 N20.8 [-71.100459, 42.349460] R10-3 6x6 ;
177 N27.5 [-71.100460, 42.349521] T-23(R) 12x18 ;
178 N32.6 [-71.100455, 42.349567] MS-7 ? ;
189 S27.9 [-71.100705, 42.349043] T-1 12x24 ;
191 N25.6 [-71.100626, 42.349522] R10-22 18x24 ;
192 S4.8 [-71.100694, 42.349253] R10-3 6x6 ;
192 N5.2 [-71.100679, 42.349342] R-12 18x18, R10-3 6x6 ;
193 S18.2 [-71.100731, 42.349135] R10-3 6x6 ;
195 S4.9 [-71.100737, 42.349256] R6-1R 42x12, R5-1 24x24, R3-2 24x24 ;
195 N21.4 [-71.100687, 42.349490] W-23 12x18, R10-3 6x6 ;
198 S6.4 [-71.100769, 42.349247] R5-1 24x24, R6-1R 30x12, R3-2 24x24 ;
200 S16.2 [-71.100813, 42.349163] NA 24x24, AC-4 18x18 ;
201 N10.3 [-71.100778, 42.349400] R3-2 24x24 ;
201 N19.2 [-71.100760, 42.349479] T-1 12x18 ;
201 N12.7 [-71.100774, 42.349422] D3-1a 72x18 ;
203 N19.5 [-71.100783, 42.349485] NA 24x30 ;
216 S5.0 [-71.100984, 42.349287] R3-2 24x24 ;
226 N19.1 [-71.101055, 42.349516] NA 12x30, MP-8B ? ;
227 S17.4 [-71.101144, 42.349194] D6-4 12x18 ;
232 N19.2 [-71.101131, 42.349526] MS-7 ? ;
249 N19.2 [-71.101333, 42.349550] MP-8B ?, AC-# 24x18, MPBZ 18x18 ;
252 S17.4 [-71.101445, 42.349230] T-23 12x18 ;
270 N19.3 [-71.101591, 42.349582] MPBZ 12x18 ;
273 N19.2 [-71.101625, 42.349585] TS-1N 12x18 ;
277 S17.2 [-71.101736, 42.349266] T-23 12x18 ;
285 N19.2 [-71.101771, 42.349602] R7-1 12x18, TS-1N 12x18 ;
293 N19.2 [-71.101867, 42.349614] R7-1 12x18, MS-7 ?, MP-8B ?, MPBZ ? ;
297 S18.9 [-71.101984, 42.349281] MP-8B ?, MS-7 ? ;
305 N19.5 [-71.102002, 42.349633] T-23 ? ;
314 S19.1 [-71.102183, 42.349303] TS-1CP 12x18 ;
315 N19.2 [-71.102132, 42.349646] T-23B 12x18, AC-# 18x18 ;
318 S18.8 [-71.102233, 42.349311] MPBZ 12x18 ;
323 N20.0 [-71.102227, 42.349665] TS-1N 36x30 ;
327 S18.9 [-71.102340, 42.349324] T-1A 12x18 ;
334 N21.5 [-71.102356, 42.349693] T-1 12x18 ;
342 S16.2 [-71.102514, 42.349369] T-23 12x18, AC-# 18x18 ;
344 N20.1 [-71.102477, 42.349695] TS-1N 36x30 ;
360 N19.2 [-71.102662, 42.349709] P-6A 12x18 ;
362 S16.2 [-71.102757, 42.349398] T-23 12x18, AC-# 18x18, D3-1a 42x6 ;
369 S5.7 [-71.102826, 42.349502] R3-2 24x24, R6-1R 36x12 ;
381 N19.1 [-71.102926, 42.349740] P-6A 12x18, M1-4 24x24, M3-4 24x12 ;
384 S16.2 [-71.103019, 42.349430] R10-15R 24x18 ;
391 N5.2 [-71.103074, 42.349630] R3-4 30x24 ;
403 S15.9 [-71.103256, 42.349459] AC-# 18x18, T-23 12x18 ;
407 N19.7 [-71.103234, 42.349780] AC-# 36x30, P-6A 12x18 ;
410 N19.6 [-71.103266, 42.349782] T-23(L) 12x18 ;
418 S16.0 [-71.103436, 42.349477] R7-107a 12x30 ;
421 N6.9 [-71.103421, 42.349684] R3-4 36x36, R6-1R 36x12, R5-1 36x36 ;
422 N19.5 [-71.103411, 42.349799] R10-3 6x6 ;
428 S4.1 [-71.103532, 42.349598] R10-3 6x6 ;
428 S17.4 [-71.103565, 42.349481] R10-3 6x6 ;
430 N5.5 [-71.103534, 42.349686] R10-3 6x6, R-12 18x18 ;
432 S4.4 [-71.103576, 42.349602] R10-15L 24x24 ;
433 S10.2 [-71.103601, 42.349551] R3-2 24x24 ;
433 S16.3 [-71.103623, 42.349499] D3-1a 42x6 ;
446 S16.0 [-71.103768, 42.349520] AC-# 18x18, T-23 12x18 ;
446 N5.9 [-71.103731, 42.349716] R10-11b 36x36 ;
447 N5.0 [-71.103743, 42.349709] NA 12x18, R10-15R 30x30, R-12 18x18, R10-3 6x6 ;
448 S4.5 [-71.103770, 42.349625] R10-3 6x6 ;
449 N21.1 [-71.103731, 42.349854] R10-3 6x6 ;
453 N18.4 [-71.103781, 42.349835] D3-1a 42x12, R10-15R 24x24, D3-1a 36x12 ;
453 N11.7 [-71.103799, 42.349777] R10-11a 36x36 ;
455 S6.0 [-71.103853, 42.349621] R5-1 24x24, R6-1R 30x12, R3-2 24x24 ;
465 S0.1 [-71.103963, 42.349689] NA 18x24 ;
471 S16.7 [-71.104076, 42.349551] R3-17 24x18 ;
488 N19.9 [-71.104200, 42.349900] NA 12x36, MP-8B ? ;
494 S16.2 [-71.104347, 42.349589] T-23 12x18 ;
516 S16.3 [-71.104612, 42.349620] R3-17 24x18 ;
517 N20.7 [-71.104549, 42.349951] MS-7 ?, MPBZ 12x18 ;
523 N19.7 [-71.104621, 42.349950] T-1 12x18 ;
536 S16.3 [-71.104855, 42.349650] AC-# 18x18, T-23 12x18 ;
539 N7.5 [-71.104837, 42.349865] R6-1R 36x12, R3-4 24x24, R5-1 30x30 ;
539 N17.9 [-71.104818, 42.349958] AC-# 18x18 ;
541 N6.0 [-71.104864, 42.349855] R10-3 6x6 ;
541 N19.0 [-71.104845, 42.349971] R10-3 6x6 ;
542 S4.3 [-71.104896, 42.349764] R10-3 6x6 ;
543 S17.9 [-71.104942, 42.349647] R10-3 6x6, D3-1 42x6 ;
544 S11.2 [-71.104934, 42.349707] R3-1 24x24 ;
547 S22.7 [-71.104998, 42.349610] R6-1L 36x12, R10-22 18x24, R5-1 30x30, T-23(R) 12x18 ;
547 S27.7 [-71.105008, 42.349565] R3-7R 30x30 ;
548 S4.5 [-71.104965, 42.349772] M6-3 12x18 ;
558 S28.2 [-71.105134, 42.349576] R3-7L 30x30 ;
558 S22.5 [-71.105127, 42.349626] R5-1 30x30 ;
558 N18.1 [-71.105053, 42.349987] T-1 12x18 ;
560 S17.2 [-71.105137, 42.349675] R10-3 6x6 ;
562 N21.5 [-71.105086, 42.350022] D3-1a 42x12 ;
563 N12.5 [-71.105115, 42.349943] R3-2 24x24 ;
563 N5.0 [-71.105137, 42.349878] NA 18x18 ;
564 S0.1 [-71.105154, 42.349834] R15-8 18x12 ;
580 N21.8 [-71.105305, 42.350050] MP-8B ? ;
581 S16.0 [-71.105389, 42.349716] T-1 12x18 ;
598 S4.4 [-71.105577, 42.349844] R3-7L 30x30 ;
607 S19.1 [-71.105706, 42.349725] AC-# 18x18, MPBZ 12x18, W16-1P 24x24, MP-8B ? ;
615 S19.2 [-71.105799, 42.349735] MS-7 ? ;
624 N21.3 [-71.105833, 42.350108] T-1 12x18, MP-8B ?, MS-7 ? ;
631 S18.8 [-71.105996, 42.349762] MPBZ 12x18, MP-8B ? ;
649 N5.4 [-71.106161, 42.350002] R3-7L 30x30 ;
654 S15.9 [-71.106266, 42.349820] T-1 12x18, NA 6x30 ;
659 N5.5 [-71.106283, 42.350016] R-12 18x18 ;
666 N5.8 [-71.106365, 42.350029] R6-1L 36x12, R5-1 30x30 ;
666 N19.9 [-71.106343, 42.350155] W16-1P 24x24, AC-# 18x18 ;
669 S15.0 [-71.106445, 42.349849] D3-1a 96x18 ;
669 S10.7 [-71.106440, 42.349888] R3-2 24x24 ;
673 N4.6 [-71.106456, 42.350030] R10-3 6x6 ;
674 S3.4 [-71.106486, 42.349960] R10-3 6x6, NA 18x18 ;
676 N22.7 [-71.106451, 42.350194] R10-3 6x6 ;
677 S29.2 [-71.106582, 42.349737] T-23 12x24 ;
687 S28.4 [-71.106687, 42.349759] NA 24x18, NA 12x18, R7-108 24x24 ;
689 S19.3 [-71.106697, 42.349843] R10-3 6x6 ;
690 S16.1 [-71.106703, 42.349872] R2-9C 24x48, R10-15R 24x24 ;
691 N4.8 [-71.106674, 42.350059] NA 12x18, R10-3 6x6 ;
692 S4.2 [-71.106704, 42.349981] R3-2 24x24, R10-3 6x6 ;
692 S18.7 [-71.106736, 42.349853] R10-3 6x6 ;
693 N21.6 [-71.106660, 42.350211] R10-3 6x6 ;
697 S6.4 [-71.106771, 42.349969] R6-1R 30x12, R5-1 24x24, R3-4 24x24 ;
699 N19.6 [-71.106737, 42.350202] R7-107a 12x30, T-1 12x18 ;
704 S18.0 [-71.106873, 42.349877] T-1 12x18, MS-7 ? ;
706 N0.1 [-71.106864, 42.350040] NA 18x24 ;
712 S18.7 [-71.106974, 42.349882] AC-# 18x18, MPBZ 12x18, MP-8B ? ;
717 S5.3 [-71.107000, 42.350008] D3-1 96x18 ;
719 N19.5 [-71.106980, 42.350232] AC-# 18x18 ;
725 N19.5 [-71.107046, 42.350240] NA 12x30 ;
728 N19.2 [-71.107089, 42.350243] T-1 12x18 ;
740 N19.1 [-71.107235, 42.350260] R3-17 24x18 ;
742 S0.1 [-71.107297, 42.350093] D3-1 84x12 ;
754 S19.0 [-71.107473, 42.349942] T-1 12x18 ;
754 N19.2 [-71.107397, 42.350281] MA-M1-5a 24x24, M1-4 24x24, M3-4 24x12 ;
759 N19.0 [-71.107463, 42.350287] T-1 12x18 ;
760 S18.9 [-71.107551, 42.349952] MP-8B ? ;
762 S5.4 [-71.107540, 42.350074] D3-1 96x18 ;
767 S19.2 [-71.107629, 42.349960] MPBZ 12x18, T-1 12x18 ;
768 S0.3 [-71.107610, 42.350130] NA 18x24 ;
773 S5.6 [-71.107673, 42.350089] D9-6 12x24 ;
778 S19.0 [-71.107758, 42.349977] MS-7 ? ;
786 S19.0 [-71.107855, 42.349989] AC-# 18x18, MPBZ 12x18, MP-8B ? ;
795 N18.9 [-71.107891, 42.350339] AC-# 18x18 ;
810 S16.3 [-71.108140, 42.350049] T-1 12x18 ;
810 N18.8 [-71.108076, 42.350362] T-1 12x18, R-30 30x42 ;
830 N18.7 [-71.108317, 42.350390] AC-# 18x18, R3-17 24x18 ;
832 S16.5 [-71.108409, 42.350081] T-1 12x18 ;
851 N18.6 [-71.108560, 42.350419] T-1 12x18, M1-4 24x24, M3-4 24x12, MA-M1-5a 24x24, R3-5a 18x12 ;
875 S19.3 [-71.108926, 42.350119] NA 24x30 ;
878 N18.2 [-71.108893, 42.350457] D3-1 54x54, E6-2 48x48 ;
885 S19.1 [-71.109053, 42.350137] R7-107a 12x30 ;
895 S19.1 [-71.109163, 42.350150] R10-10b 12x18, R10-3 6x6 ;
897 N21.8 [-71.109109, 42.350516] W20-1 36x36 ;
900 S24.0 [-71.109239, 42.350115] R10-3 6x6 ;
900 N17.2 [-71.109160, 42.350481] NA 12x30 ;
902 S25.9 [-71.109271, 42.350102] R10-15R 30x30, R6-1R 36x12 ;
903 N20.4 [-71.109189, 42.350514] T-23(L) 12x18 ;
906 S6.5 [-71.109279, 42.350280] M6-1R 18x12, M1-4 24x24, M3-2 24x12, D3-1 48x12 ;
907 S5.8 [-71.109290, 42.350287] R10-11b 30x30, D3-1 42x12 ;
909 S6.7 [-71.109312, 42.350281] M5-2L 18x12, M3-4 24x12, M1-5 24x24, M1-4 24x24 ;
910 N5.9 [-71.109292, 42.350394] R3-2 24x24 ;
910 S8.1 [-71.109325, 42.350271] R3-6R 30x36 ;
912 S9.4 [-71.109348, 42.350262] R3-18 30x30 ;
912 N20.4 [-71.109292, 42.350526] R-30 30x42 ;
915 S12.0 [-71.109391, 42.350243] R3-5 30x30 ;
922 N5.6 [-71.109437, 42.350408] R6-1R 36x12, R5-1 30x30 ;
925 S19.0 [-71.109526, 42.350195] R10-11b 30x30, R3-5 30x36 ;
928 S24.8 [-71.109572, 42.350147] R10-3 6x6 ;
930 N20.9 [-71.109515, 42.350557] D3-1a 42x12, R10-10b 12x18, R6-1L 36x12 ;
931 N11.2 [-71.109539, 42.350471] R3-18 30x30 ;
931 S21.5 [-71.109604, 42.350182] R5-1 30x30, R6-1L 36x12 ;
931 N15.3 [-71.109535, 42.350508] D3-1a 96x18 ;
933 N20.3 [-71.109543, 42.350555] R5-1 30x30 ;
934 S20.5 [-71.109634, 42.350194] M6-1R 18x12, M3-4 24x12, MA-M1-5 24x24 ;
935 S6.0 [-71.109625, 42.350325] R5-1 30x30 ;
936 S21.0 [-71.109664, 42.350192] R10-10b 12x18 ;
937 N31.8 [-71.109570, 42.350663] T-23 12x18 ;
945 S23.4 [-71.109769, 42.350183] D1-1e 60x60, D1-1d 42x30 ;
947 N16.8 [-71.109727, 42.350544] D3-1 48x12 ;
952 N24.3 [-71.109773, 42.350618] R6-1L 36x12, R6-1R 36x12, R10-3 6x12 ;
957 N23.9 [-71.109824, 42.350621] R3-5 18x30, T-23 12x18 ;
986 S23.6 [-71.110272, 42.350240] R3-17 30x24, T-23 12x18 ;
1000 N24.2 [-71.110344, 42.350683] R7-107a 12x30 ;
1019 N24.2 [-71.110574, 42.350710] M3-4 24x12, M6-1R 18x12, MA-M1-5a 24x24 ;
1030 S19.3 [-71.110787, 42.350339] R10-3 6x6 ;
1030 N27.6 [-71.110700, 42.350756] R10-10b 12x18, R6-1L 36x12, R10-3 6x6 ;
1034 N28.8 [-71.110741, 42.350772] R6-1R 36x12, R5-1 30x30 ;
1034 S3.4 [-71.110806, 42.350487] R10-3 6x6 ;
1035 N32.2 [-71.110745, 42.350803] R10-3 6x6 ;
1035 N4.0 [-71.110799, 42.350553] R10-3 6x6, R5-1 30x30 ;
1035 S19.5 [-71.110845, 42.350344] R10-3 6x6, R3-2 24x24, R6-1R 36x12, D3-1 36x6, R6-1L 36x12, R10-10b 12x18 ;
1036 S19.1 [-71.110856, 42.350349] D3-1 48x12 ;
1039 S15.3 [-71.110884, 42.350387] R10-11b 30x30 ;
1041 S13.3 [-71.110904, 42.350407] R3-7R 30x30 ;
1042 N24.3 [-71.110855, 42.350745] R10-10b 12x18 ;
1043 S33.9 [-71.110967, 42.350228] R4-7c 24x30 ;
1044 N22.3 [-71.110883, 42.350729] R10-11b 30x30, R10-11a 30x30 ;
1045 S8.9 [-71.110950, 42.350453] R3-18 24x24 ;
1053 N12.3 [-71.111008, 42.350653] R3-18 30x30 ;
1058 S25.9 [-71.111134, 42.350319] R10-3 6x6 ;
1058 N4.2 [-71.111084, 42.350588] R10-11b 24x24 ;
1060 S20.6 [-71.111152, 42.350370] R5-1 30x30, R6-1L 36x12 ;
1060 N4.7 [-71.111106, 42.350595] W9-2R 36x36 ;
1061 N25.5 [-71.111080, 42.350782] R3-2 24x24, R10-3 6x6 ;
1062 N22.0 [-71.111090, 42.350751] D3-1 48x12, R3-17 30x24, R3-7R 30x30, R6-1R 36x12, R6-1L 36x12, R10-15R 30x30 ;
1062 N21.3 [-71.111101, 42.350746] D3-1 42x12, R10-3 6x6 ;
1063 S3.1 [-71.111152, 42.350530] R5-1 30x30, R10-3 6x6 ;
1064 N4.2 [-71.111148, 42.350595] R10-3 6x6 ;

## 9. Sources

**Read**
- [R1] City project page for separated bike lanes on this stretch, last updated 2026-06-16, year "to be determined": https://www.boston.gov/departments/transportation/project/commonwealth-avenue-bu-east-bike-lanes
- [D1] City kerb lines, layer 6; sidewalk survey of 2011, layer 0; ramps of 2008, layer 3: https://gisportal.boston.gov/arcgis/rest/services/Infrastructure/OpenData/MapServer
- [D2] City signs: https://data.boston.gov/dataset/signs-cartegraph ; signals: https://data.boston.gov/dataset/traffic-signals
- [D3] City street lamps: https://data.boston.gov/dataset/streetlight-locations
- [D4] City hydrants: https://data.boston.gov/dataset/fire-hydrants ; meters (2017): https://data.boston.gov/dataset/parking-meters
- [D5] City tree list: https://data.boston.gov/dataset/bprd-trees
- [D6] City sheets for stall marks and ladder crossings: https://www.boston.gov/sites/default/files/file/document_files/2017/03/a302_pavement_markings_for_parking_meter_stalls.pdf and https://www.boston.gov/sites/default/files/file/document_files/2017/03/a306_crosswalks_with_12-inch_longitudinal_lines.pdf
- MAP: OpenStreetMap contributors, ODbL, https://www.openstreetmap.org/copyright

**Looked at, Wikimedia Commons**
- [W1] 2025-12-01, near s 690: https://commons.wikimedia.org/wiki/File:Boston_University_shuttle_on_Commonwealth_Avenue_December_2025.jpg
- [W2] 2025-06-21, near s 270: https://commons.wikimedia.org/wiki/File:Boston_University_Shuttle_on_Commonwealth_Avenue_June_2025.jpg
- [W3] 2018-12-29, floating stop: https://commons.wikimedia.org/wiki/File:Bus_boarding_island_at_University_Road,_December_2018.JPG
- [W4] 2024-04-26, Marsh Plaza bollards: https://commons.wikimedia.org/wiki/File:BUGWUSigns.jpg
- [W5] 2021-07-06, from the plaza: https://commons.wikimedia.org/wiki/File:Law_Tower_from_Marsh_Plaza,_July_2021.jpg
- [W6] 2021-07-06, library plaza: https://commons.wikimedia.org/wiki/File:Mugar_Memorial_Library_from_Commonwealth_Avenue,_July_2021.jpg
- [W7] 2024-06-06, s 730 N: https://commons.wikimedia.org/wiki/File:(USA-Massachusetts)_Massachusetts_Bay_Transportation_Authority_3237_MA-(T)3237_57_2024-06-06.jpg
- [W9] 2019-07-28, BU Central: https://commons.wikimedia.org/wiki/File:Outbound_train_at_BU_Central_station,_July_2019.JPG
- [W10] 2018-12-29, BU Central: https://commons.wikimedia.org/wiki/File:Inbound_train_at_BU_Central_station,_December_2018.JPG
- [W11] 2024-09-04, Blandford: https://commons.wikimedia.org/wiki/File:Outbound_train_at_Blandford_Street_station,_September_2024.JPG
- [W12] 2023-11-07, south lawn: https://commons.wikimedia.org/wiki/File:BU_Grounds_South.jpg

**Looked at, field photos in the city's open sign list.** L = field photo (2025-2026; the date is the upload, usually a day after the picture; two are older by their file names: L407N 2024-03-15, L432S 2024-10-22).
C = street-level crop; the record says 2023-10-31, the file name 2023-09-27, but trees are in full leaf and people wear graduation gowns, so
late spring 2023 is likely (ESTIMATE). All start with https://cartegraphattachments.blob.core.windows.net/signattachments/

- [L92N] uploaded 2026-11-20: image_1795099888121.jpg
- [L111N] uploaded 2025-09-13: a49c7b2f-c6e1-4454-a15b-6750d97b9833.jpg
- [L121S] uploaded 2026-03-28: c144d153-75b2-41f4-9119-e1783785e5d5.jpg
- [L128S] uploaded 2026-11-20: image_1795101405456.jpg
- [L134N] uploaded 2026-11-20: image_1795100267568.jpg
- [L155S] uploaded 2026-03-28: dc140875-aa26-4ff9-a06c-4e830a3c7b56.jpg
- [L175S] uploaded 2026-03-28: 9e7c9379-ac69-4d28-bde2-997062506e95.jpg
- [L178N] uploaded 2026-11-11: image_1794325604232.jpg
- [L200S] uploaded 2026-03-28: 2d2e43a7-94ca-4a90-9f62-615f029548cc.jpg
- [L226N] uploaded 2026-11-18: image_1794929562731.jpg
- [L249N] uploaded 2026-11-18: image_1794929805008.jpg
- [L293N] uploaded 2026-11-18: image_1794931642092.jpg
- [L297S] uploaded 2026-11-18: image_1794928200519.jpg
- [L305N] uploaded 2026-11-18: image_1794931580950.jpg
- [L334N] uploaded 2025-10-07: 2_80.jpg
- [L407N] uploaded 2025-08-11: JPEG_20240315_103850_5225866382904140453.jpg
- [L432S] uploaded 2025-08-11: Screenshot_20241022_102427_Photos.jpg
- [L488N] uploaded 2026-11-13: image_1794501677768.jpg
- [L517N] uploaded 2026-11-13: image_1794501724300.jpg
- [L560S] uploaded 2025-09-13: 7f5ae8f1-8ca1-4b2c-bbc2-82a261daa3b8.jpg
- [L580N] uploaded 2026-11-13: image_1794502751936.jpg
- [L607S] uploaded 2025-10-08: 8_74.jpg
- [L615S] uploaded 2026-11-18: image_1794926632050.jpg
- [L624N] uploaded 2026-11-13: image_1794503261375.jpg
- [L631S] uploaded 2026-11-18: image_1794926530191.jpg
- [L704S] uploaded 2026-11-18: image_1794925741276.jpg
- [L712S] uploaded 2026-11-13: image_1794505769980.jpg
- [L760S] uploaded 2026-11-13: image_1794505279771.jpg
- [L778S] uploaded 2026-11-18: image_1794925691443.jpg
- [L786S] uploaded 2026-11-13: image_1794505228030.jpg
- [L795N] uploaded 2026-12-18: image_1797520916797.jpg
- [L1035S] uploaded 2025-09-18: 947c4973-94e0-4fee-b5e6-a604236d6019.jpg
- [L1058N] uploaded 2025-08-11: Screensho(82).jpg
- [C323N] record 2023-10-31: 230927_08_0870242b-7c1a-4e12-88be-fee8f94d338e.jpg
- [C421N] record 2023-10-31: 230927_42_4213a66e-121a-42ad-a18a-c886b2d0bd75.jpg
- [C428S] record 2023-10-31: 230927_80_804ca93f-6d96-49ab-a4a7-68ec1a9cc257.jpg
- [C447N] record 2023-10-31: 230927_48_485d1feb-064d-436e-aee9-81864fd53381.jpg
- [C455S] record 2023-10-31: 230927_fc_fc041f86-cef4-4055-8c49-e3e269cafefb.jpg
- [C517N] record 2023-10-31: 230927_8e_8e315b65-1cba-4042-b544-40acce18e184.jpg
- [C541N] record 2023-10-31: 230927_d9_d9503222-dd7b-4b4e-ad27-e0791472af38.jpg
- [C649N] record 2023-10-31: 230927_ff_ff9e8be8-a01b-4eb6-a15d-1e4c327cb882.jpg
- [C674S] record 2023-10-31: 230927_91_91a3dd7a-96f5-4a1b-904e-61b7b543a392.jpg
- [C676N] record 2023-10-31: 230927_5a_5aba86c1-8aeb-4e61-8182-507b91f2a59e.jpg
- [C693N] record 2023-10-31: 230927_5c_5cc40429-df1c-4c95-b621-d41cd4977f46.jpg
- [C773S] record 2023-10-31: 230927_ec_ecb1db10-38db-467c-a786-3c4941ddaf76.jpg
- [C810N] record 2023-10-31: 230927_58_58e989fd-6d19-4e20-a7c2-a0d70ca502d0.jpg
- [C895S] record 2023-10-31: 230927_14_14e69b62-c18d-4e31-bc0d-892833af52ab.jpg
- [C900S] record 2023-10-31: 230927_b0_b02b13f6-9783-48c9-8365-44a0ba9a990b.jpg
- [C931S] record 2023-10-31: 230927_6a_6afa91e2-5f3c-480f-8ee8-c619f959794a.jpg
- [C953N] record 2023-10-31: 230927_02_02c97eb5-1c41-4dad-9477-6f12f005bd73.jpg
- [C1030S] record 2023-10-31: 230927_1d_1dca8dd2-c7a3-4648-86fb-892a205e0fdc.jpg

## 10. How it was done

Small read-only scripts in `streets/work-central` (`a.mjs`, `model.mjs`, `curbprof.mjs`, `osm.mjs`, `pts.mjs`, `tr.mjs`, `signs.mjs`, `gen.py`). 313 sign photos and 13 Commons
photos were fetched, viewed as contact sheets, and about 60 looked at closely. No picture is copied into the game. No measurement comes from Google's 3D view. Photo hosts
limited the number of fetches, so the stretch west of about s 1015 is thinner than the rest. No test, build or browser was run.

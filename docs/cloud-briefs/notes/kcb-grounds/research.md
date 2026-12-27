> **LEAD, 27 December, 02:32: the former hotel (section F: forecourt decks, curved ramps, rear deck, everything west of x 757) is NO LONGER part of area kcb-grounds.** The owner wants the whole building rebuilt with its decks; that is area-hojo, built in a cloud session. Leave the hotel's ground alone; if you have begun it, take it out again.

# KCB, the lot and the way to Marciano: research (research only, 2026-12-27)

World metres, x east, z SOUTH, frame of src/frame.js. S = stated in a record, P = seen in a photo, I = inferred.
Read tree: .claude/worktrees/wf_bfbf5aef-428-1 (campus-round-six, f25c1ea = both sides merged and committed).

## Corrections to the brief
- KCB (way/316156068) is x 751.4..791.6, z 39.3..84.6 (not 756..800, 33..85). It fills the W; its south side is L-shaped (notch).
- There are no gaps in the data: OpenStreetMap maps the lot, the walks, the benches and the gate; the land-cover survey maps the lawn. They just are not drawn (or not as such).

## Data found (first pass)
- Lot: OSM way/468821782 (S, amenity=parking, asphalt, access private, "supervised"): (793.2,46.9) (789.2,72.5) (787.5,72.3) (785,86.9) (830.3,94.8) (832.9,93) (833.3,91.8) (833.6,90.9) (833.7,89.8) (833.7,88.8) (833.2,87) (820.7,55.6) (819.3,54.1) (816.2,52.3) (812.2,50.5) (809.2,49.9) (805,49)
- Lot drive: OSM way/468821781: (790.5,74.3) (819.3,77.9) (821,88.6) (820.3,93.2) (819.7,96.7) (817.7,108.3). Lift gate node (820.3,93.2), S 2019. Only mapped entrance: Comm Ave.
- Walk east of KCB: OSM way/831595551 concrete: (787.8,71.5) (792.5,44.9) (798,45.8) (809.2,47.8) (815.6,50.4) (821,53.6) (824.6,58.4)
- Crosswalk over the alley: (798,45.8) (798.4,42.6) (798.8,39.2), marked; flush kerb at (798.8,39.2). Then concrete walk (798.8,39.2)-(818.3,38.9) along Yawkey's S wall to Deerfield.
- Walk from the avenue: OSM way/1396045845 PAVING STONES (764.1,87.5) (784.8,71) (787.8,71.5)
- 4 benches with backs (2023): (775.6,80.5) (770.8,80.4) (781.6,75.8) (776.9,75.7): two pairs facing over the diagonal.
- Lawn: MassGIS/NOAA land cover 2016: x 765..787, z 68..88 is lawn. East of x 787 all paved.
- Avenue strip: bike racks x6 at (760.3,90.3) (790.2,94.9); bench (785.1,93.7) (751.8,90.3); bins (774.4,92.1) (773.1,92) (813.3,98.2) (814.6,98.6); trees recorded by the city.
- City record lamp at (791.8,50.4): on the walk E of KCB.
- Alley 911 (OSM way/8638253), 2 lanes, passes between KCB and Yawkey: (776.7,39.5) (798.4,42.6) (808.4,44) (821.2,47.9) (829.2,44.7)

## Air photos (MassGIS state photos 2019, 2021, 2023, 2025, tile service of tiles.arcgis.com; looked at with a world grid laid over; to about 0.5 m)
All four years agree. Script for the views: ortho.py idea = web mercator tiles z20 cropped to world metres.
- NOTCH GARDEN between the avenue sidewalk, KCB and the lot: brick walk along KCB's west wing (x ~765..768, z 68..84), brick diagonal from (766..770,85) to (787,70), grass triangle N of it, grass triangle S of it, bare/mulched shrub beds along KCB's S wall and along the lot's W edge (row of small shrubs x ~786, z 73..86), 4 pale benches on the diagonal's sides, a tree about (780,76).
- LOT: N row, double middle row with hatched E end, S row, W half; E row of slanted bays along Deerfield with accessible bays (blue squares) and hatches at the S; attendant's booth (815,90); way in from the avenue x 818..823 at z 93.
- N edge: planted bed behind a curved low wall from (807,47) to (821,52). E edge: wall with planting strip, bike share docks before it x 829..834 z 71..86.
- Walk E of KCB pale concrete, x ~788.5..791 to z 73, ends there. Crosswalk over the alley at x 797..799.

## MAIN FIND: the notch garden was rebuilt in 2025/26 (after the spring 2025 air photo)
Page: https://www.bu.edu/cpo/project/kenmore-classroom-building-pocket-park-renovation/ (page last updated 2026-11-13): "was renovated", 3,720 sq ft
(345.6 m2), "more intensive plantings and a new outdoor room"; landscape architect and contractor named there. 3 photos (late summer, files of 2026-11):
/cpo/files/2026/11/Picture1-EDIT.jpg (from the NW corner to the SE), Picture2 (from the avenue to the N), Picture3 (from the SE corner to the NW). Looked at only. SEEN:
- red brick walks as before (herringbone/running bond, border course), W walk along the wing up to the doors, diagonal to KCB's SE corner;
- wide mulched beds with pink domed sedum, red coneflower, tufts of yellow-green grass, tall grasses, mid-green shrubs along the W walk, the avenue edge and the lot edge;
- lawn on both sides of the diagonal; a grey fine-gravel patch (the "outdoor room") N of the diagonal; one big round-crowned shade tree S of the diagonal;
- lot's W edge: granite kerb and a galvanized W-beam GUARD RAIL on grey posts; lot's S edge: low black metal railing with ball finials, planted strip;
- KCB itself: ONE-STOREY, pale pinkish-beige stucco with a dentil cornice, NOT red brick: covered loggia with square columns at its SW end, dark glass walls in the wing,
  recessed porch in the inner corner with two pairs of dark doors behind black railings, colourful abstract wall painting right of it, wide low windows with grey frames. The game's red brick box is wrong.

## Lidar (federal, MA_CentralEastern_1_2021, 11 points/m2; NAVD metres; own ground surface: sidewalk avenue 4.1)
- KCB: main block roof 10.6 (N part, x 757..784, z 40..61), low parts 7.9 (E strip, S strip, W wing), cornice of the low parts 8.3..9.6 seen at edges. So 3.7 m low / 6.5 m high, matches filed 21 ft 4 in. The game draws one box to 5.0.
- Lot surface: 3.5 (NE, z 62) .. 4.1 (SW and S edge); Deerfield walk 3.3..3.7; alley 3.0..3.5; avenue walk 4.1; garden 4.1..4.5 (highest at the porch, x 763..768 z 70).
- Walk E of KCB: 2.2 m wide from the wall, a double ramp: 4.02 at z 72, 4.47 at z 55..57, 3.93 at z 46. Lot side is an upright face 0.75 m at most, rail about 1.2 m above it. So a door is at z ~56 (I).
- E edge of the lot: planted bed rises 0.35 from the lot kerb, wall top 4.0..4.15, outside 0.55..0.65 above the Deerfield walk. NE bed likewise (0.65).
- S edge: strip bulges 0.15 m, 2.0..2.6 m deep; small trees 4..5 m near (795,89.3) (802,90) (809.5,92) (787,88.5) (825,94.5) in 2021.
- Booth x 813.3..817.2, z 88.2..92.3, 2.9 m high. Gate arms at x 818..823, z 93.5, 1.1 m up.
- HOTEL (HoJo): N deck behind the slab at 5.07, about 2.5 above the alley (2.5..2.8); N edge (689.8,30.2)-(758.4,40.0), one row of slanted cars nose to that edge (2025). Forecourt on both sides of the lobby is a pale concrete DECK at 5.0 (0.9 above the avenue walk 4.1), with curved ramps at both outer ends going DOWN (4.1 -> ~2.9) into the lower garage: W ramp x 684..692 z 60..73, E ramp x 740..753 z 69..81. Lobby roof 13.3. Drives up to the deck at x 693..701 and x 734..741.

## The code today
- The pale slab in kcbAir.jpg is the mapped lot, drawn in PALETTE.parking 0xc6c5c8 (main, round-five). On campus-round-six it is already 0x8a8988 with bays by rule (bay_lines.mjs, cover.stalls) in wrong rows,
  and cover.json paints a rough lawn blob in the notch, (770,85) etc.; the walk of paving stones is drawn as concrete (ground.json drops the surface). Nothing of the walls, rail, fence, booth, gate, beds.
- KCB's building is ALREADY redone on branch area-fronts-kenmore (tools/closeup/fronts_kenmore.py classroom(), deep_porch(): stucco, loggia, porch). It needs no second hand; it has no door in the E wall.
- Pattern to copy: src/stuvi-grounds.js + src/stuvi-lot.js + tools/closeup/stuvi_grounds.py + tools/streets/parts/stuvi_grounds.mjs and the exclusions in tools/bake_cover.mjs, bay_lines.mjs, traffic.js.
- src/land.js (levels) covers only the Student Village part; here landY = 0 everywhere.
- Bike share docks: game puts them at (839.7,84.1) (city record); map (831.6,80.5) and all air photos: along the lot's E wall, x 829..834 z 72..87.
- Marciano's main doors are on Bay State Road, W of the round corner (photo of bu.edu/cpo 2012..2015, and area-fronts-kenmore yawkey()). Whether there is a public door on Yawkey's S side: no source.

# BUILD SHEET (world metres, x east, z south; outlines good to about 0.5 m unless said; heights over the ground at 0)
Garden sums to 378 m2 against 346 m2 stated. Checked by laying the outlines over the 2025 air photo.
Confidence: H several air photos or records; M one photo with fitted camera; L inferred.

## A. Notch garden (2026 state, new file src/kcb-grounds.js, one zone kcbZone(x,z))
BRICK (H, P) 0x9c5a4a, border course 0.25 wide 0x8a4a3e:
 [763.1,84.4, 765.7,68.4, 773.6,69.6, 773.45,70.8, 769.4,70.2, 768.7,73.6, 767.9,78, 767.1,81.6, 767.1,82.7, 767.8,83.4, 768.7,83.3, 769.8,82.5, 772,80.2, 775,77.3, 778,74.9, 781,72.7, 783.1,71.3, 783.3,69.9, 787.5,70.6, 787.4,72.8, 785,73.3, 781.5,74.9, 778.5,76.9, 775.5,79.2, 773,81.6, 771.3,83.4, 770.2,84.8, 770.3,85.5]
 = W walk 3.3..4 wide from the avenue to the porch, diagonal 2.0 wide to KCB's SE corner, one sheet at the avenue.
BED_N (M) mulch 0x8a5a3c:
 [769.4,70.2, 771.2,70.5, 771.9,73, 772.6,75.8, 774,78.3, 772,80.2, 769.8,82.5, 768.7,83.3, 767.8,83.4, 767.1,82.7, 767.1,81.6, 767.9,78, 768.7,73.6]
BED_WALL (M) mulch, 7 round shrubs 0.6 high, 1.3 apart: [773.8,68.4, 783.3,69.9, 783.1,71.3, 773.45,69.8]
LAWN_N (M) grass: [771.2,70.5, 773.45,70.8, 773.45,69.8, 783.1,71.3, 782.4,71.75, 780.8,71.7, 778.8,72.2, 777,73.3, 775.8,75, 775.4,77, 775,77.3, 774,78.3, 772.6,75.8, 771.9,73]
GRAVEL (existence H, outline L..M) 0x9a9ea2, flush, leaf on the diagonal's N edge: [775.4,77, 775.8,75, 777,73.3, 778.8,72.2, 780.8,71.7, 782.4,71.75, 781,72.7, 778,74.9]
LAWN_S (M) grass, round the tree: [774.3,80.35, 775.5,79.2, 778.5,76.9, 781.5,74.9, 783.6,73.95, 784.7,75, 784.5,78, 783.2,80.7, 780.8,82.4, 777.8,82.9, 775.3,82.3]
BED_S (M) mulch, about 3..4 wide on the avenue side, 1.5..2.5 along the lot:
 [770.3,85.5, 770.2,84.8, 771.3,83.4, 773,81.6, 774.3,80.35, 775.3,82.3, 777.8,82.9, 780.8,82.4, 783.2,80.7, 784.5,78, 784.7,75, 783.6,73.95, 785,73.3, 787.4,72.8, 785.2,87.4, 785,87.9]
TREE (H) (780.2,78.7): one broadleaf, 9 high, crown radius 4.5, clear trunk 1.8, trunk 0.35 thick. Kind NOT RESOLVED. 2021: the lidar's crown r 3.7.
PLANTS (P, places by eye): pink sedum domes 0.7 wide 0.5 high 0xd59a8e/0xc77f86 in a double band down the middle of BED_N and along the avenue edge of BED_S (about 14 + 20);
 red coneflowers 0xb3262c between them; tufts 0.4 high 0x9fb84a along the brick edges; mid-green shrubs 0.8 high 0x4f8a3a on BED_N's lawn side (about 9);
 tall airy grasses 1.1 high 0xa7b56a over the rest of BED_S up to the lot. In winter: owner's scene is green, keep.
BENCHES: the four recorded ones (770.8,80.4) (775.6,80.5) (776.9,75.7) (781.6,75.8) stood there to spring 2025, none is visible in the 2026 photos: take them out (M). Seats on the gravel: NOT RESOLVED, none drawn.
RAILINGS (M): thin black upright bars 1.0 high: along the porch front before the E pair of doors, (770.2,69.9)-(773.5,70.4); and (783.6,71.1)-(786.2,71.5) at the diagonal's N side by the SE corner.
Little pale plaque on a post in BED_WALL about (777,70.6): blank (L).

## B. Lot edges
W edge (H, P): granite kerb 0.2 wide 0.18 high 0xb9b7b1 (787.4,72.8)-(785,87.9); 0.45 W of it a galvanized guard rail (786.9,73.2)-(784.7,86.6): W-beam 0.31 high, top 0.75, 0xa9b0b5, 8 grey posts 0.15 x 0.75, end curled.
S edge (H): lot kerb (785,86.9)-(812.8,91.7), planted strip 1.9 deep S of it, mulch, low green clumps, small trees 4.5 high at (788,88.5) (M) (795,89.3) (802,90) (809.5,92) (2021 lidar, L today);
 black two-rail railing 0.9 high, posts 0.07 with a ball on top, 2.4 apart, along the strip's sidewalk edge (785,88.4)-(812.4,93.2), returning N at x 785 (P at the W end; rest L).
Booth (H): x 813.4..817.4, z 87.7..92.4, ring [813.4,87.7, 817.4,88.3, 816.8,92.4, 812.8,91.8], walls about 2.4, top 2.9, low hipped roof 0xb9b5ab; walls' colour and openings NOT RESOLVED: 0xcfc8ba, one window band. Planter [812.7,92, 816.6,92.6, 816.4,93.6, 812.5,93].
Gate (H): opening x 817.4..822.3 on z 92.6..93.5, two lift arms at 1.1 m, white 0xe8e6e0 with dull red bars, posts 0.3 x 0.3 x 1.1 at (817.7,93.1) and (822.2,93.9). Arms raised or a gap so that nobody is trapped; the only way in for cars. Apron to the avenue pale concrete, x 817..823, z 93.5..100.
SE strip (H): [822.3,92.7, 829.6,94, 829.4,95.4, 822.1,94.1], mulch, low; pale cabinet 1.6 x 0.8 x 1.2 at (826.6,94.8).
E and NE wall (H, lidar): low wall 0.35 thick, 0.6 above the Deerfield walk, 0.3..0.4 above the lot, centre line
 [807.7,47.6, 810,47.9, 813,49.1, 815,50.1, 818,51.6, 820.5,53, 821.4,54.6, 823.9,62, 830.8,80, 833.4,86.6, 834.1,89.5, 833.6,92, 831.6,94.6, 829.4,95.3]; planted bed between it and the lot's mapped edge (0.7..1.2 wide on the E, 2 on the NE), soil 0.3 up. Face: reddish brown in the air photos, so brick 0x8f5a4a with a pale cap 0xc9c4b8 (L).
 A dark thin outline round the NE bed in 2023 may be the same black railing: NOT RESOLVED.
Lot surface: the mapped outline (OSM way/468821782), worn asphalt 0x8a8c8e; kerb 0.15.

## C. Bays (2025; lines worn yellow 0xc8a94a, white-grey before 2025), about 2.5 wide
 N row: open end (792,53.3)-(819,57.6), 5.3 deep to the N, 11 bays (the last three shortened by the bed).
 Double row: spine (789.8,69)-(812.4,72.4), 5.2 to each side, 9 bays each.
 Hatched: [813,67.9, 815.5,68.2, 814.2,77.7, 811.5,77.2].
 S row: kerb (785,87.6)-(812.6,91.6), 5.3 deep to the N, 11 bays.
 E row, at right angles to the E wall (direction .945,-.327), 5 deep; lines start on the lot side at (819,62.5) (819.6,69.5) (820.4,72) (821,74.3) (821.8,76.8) (822.7,79); hatched 79..81; two accessible bays (blue square 0x5b86b8 about (824,81.3) and (824.8,83.7)); hatched 85..86.5; two accessible (826.4,87.4) (827.1,89.7); fan-shaped hatching round the SE corner [826.8,91.3, 831.5,89.8, 833,91, 831,94, 828.5,93.6].
 Aisles: between N row and double row, double row and S row, and N to S along x 816..820 to the gate.

## D. Way to Marciano
 Walk E of KCB (H): pale concrete 0xd6d1c6, 2.2 wide from the wall: [791.6,44.6, 793.9,45, 789.7,72.9, 787.4,72.6]. Real: a double ramp, 0.4 above the lot at the ends' side to 0.75 at z 55..57. In the flat game: 0 at both ends, top 0.4 at z 54..58 at most, or flat; lot side always an upright concrete edge and a rail 1.05 high (rail: lidar points only, M). Whether a door is at z 56: NOT RESOLVED.
 Forecourt N of the lot (H): concrete [791.6,43.6, 796.6,44.3, 808,46, 807.7,47.6, 805,48.6, 793.2,46.9]; low wall with rail on the alley side (791.6,43.4)-(796.5,44.2), 0.6 drop in truth; two trees 7 m in square pits 1.3 x 1.6 at (798.7,46.6) (804.8,47.6); bike hoops, a row of about 6 at x 800.5..804 z 46.5 and one at 806.2 (2021 and 2023; number L).
 Crosswalk (H) over the alley, white bars 3 wide, (798,45.6)-(798.7,39.4). Then concrete between Yawkey's S wall and the alley, z 37..39.5, to Deerfield (818.3,38.9); hoops row x 784..793 z 35.3 in the recess (2021; 2023 not seen; L). Two posts at (799.5,39.5) (805.8,40.5).
 Then N on Deerfield's W walk to the main doors on Bay State Road. The alley's own asphalt ends at x 808, a pale concrete apron from there to Deerfield (H).
 Deerfield W walk (H): concrete along the wall, brick strip 0.9 wide at the kerb with the honeylocusts.
 Bike share: 19 docks along the outside of the E wall, line (829.9,74.5)-(834,86.5), backs to the wall; not (839.7,84.1).

## E. Avenue front
 Concrete to the wall line; brick panels between the furniture (city record): [792.8,94.2, 792.5,96.2, 804.6,98.3, 804.9,96, 800.6,95.1], [777.5,93.8, 789.5,95.7, 790,93.4, 785.6,92.6, 782.2,92.2, 777.9,91.5], [744.8,88.5, 758.3,90.7, 758.7,88.6, 753.7,87.4, 750.3,86.8, 745.3,86.1]; brick patch with the bins (772,91.2)-(777.5,93.5).
 Clipped evergreen blocks in the panels about (785,93.5) and (796,96) (2025). No lawn in front of KCB on the avenue; the lawn is in the notch.

> **LEAD, 27 December, 02:32: the former hotel (section F: forecourt decks, curved ramps, rear deck, everything west of x 757) is NO LONGER part of area kcb-grounds.** The owner wants the whole building rebuilt with its decks; that is area-hojo, built in a cloud session. Leave the hotel's ground alone; if you have begun it, take it out again.

## F. The hotel (NOT YOURS ANY MORE, see the note)
 Forecourt both sides of the lobby (H): pale concrete 0xd3cfc4, really a deck 0.9 above the avenue walk; two curved ramps go down to the lower garage at the outer ends. E ramp: outer wall arc (753.2,70)(753,73.5)(751.5,77)(748.5,79.8)(742,81.2), inner island arc (740.2,73.6)(742,76.2)(745,76.9)(748,75.6)(749.6,72.6); W ramp mirrored: outer (686.3,62)(686.7,65.5)(689,70)(692.5,73.3), inner (690,63.5)(692,67.3)(695,68.6)(697.2,67.8). Low walls 0.25 thick, pale.
 Planting beds outside the arcs: [748,80.3, 752,77.5, 751.3,83] and [683.5,68, 688,70.5, 692.5,73.5, 683,72] mulch.
 Behind (H): open upper deck [689.8,30.2, 758.4,40, 756.3,52.2, 690.7,41.7], 2.5 above the alley (the game's HOJO_DECK 2.6 fits), one row of about 24 slanted cars, noses to the N edge; low guard at the N edge (kind NOT RESOLVED).

## G. Files
 new src/kcb-grounds.js (outlines, kcbZone, kcbLot, kcbBays, KCB_TREES), src/markings.js (call beside stuviGrounds, palette), src/trees-landscape.js, src/people-places.js (no benches), src/traffic.js (cars from kcbBays, beside stuviBays),
 tools/bake_cover.mjs (own[] = HARD in the zone, so that the lawn blob, court and stalls there go), tools/streets/parts/bay_lines.mjs (skip), tools/streets/parts/kcb_grounds.mjs (plants), tools/closeup/kcb_grounds.py hung on way/316156068 (walls, guard rail, railings, booth, gate; via the main mesh so they stop the player),
 tools/fetch_street_records.mjs (dock place; benches out), tools/patch_ground.mjs (walk through the porch's edge; diagonal's line), src/citylights-place.js, frontage.mjs. Do NOT touch classroom()/yawkey()/hojo() of tools/closeup/fronts_kenmore.py (area-fronts-kenmore): merge it first.
 Then: ground:patch, buildings, collision, roadnet, records, cover, streets; robot --near 780,75,60 and 815,70,60.

## H. NOT RESOLVED: see the agent's answer; levels of Deerfield (0.4..0.8 under the avenue walk) are left flat.
- For the job on sidewalk maps: a free-standing upright thing about 3.4 m high stands at (835.5,96.2), about 1.4 m across (lidar 2021; its long shadow in the photos of 2021, 2023 and 2025). A map or sign panel is likely, not proven.
- Tree in the garden in 2021: top 7.6 above ground, crown x 776.4..784.1, z 74.8..82.8. N forecourt trees: (799.1,47.3) top 7.8, (805,48) top 6.5.
- NOT RESOLVED: tree and shrub kinds; seats on the gravel; exact outline of gravel, lawns, beds (three photos with fitted camera, no air photo later than spring 2025); black railing beyond the SW corner of the lot;
  facing of the lot's E/NE wall; booth's walls; arm colour; door at z 56 in KCB's E wall; public door on Yawkey's S side; hoops in Yawkey's S recess today; whether the lot's S strip still has its small trees; guard on the hotel's N deck; the wall painting (never copied).


## Owner additions, 27 Dec
Fences round Kenmore and the parking attendants booths belong to this job: for each parking lot near Kenmore inside the border, settle booth (place, size, colour, still there today?), barrier arms, pay machines, islands, price boards (no operator names), and the course, height and kind of every fence, wall and railing with its gates. Say for each: photo, stated or inferred.

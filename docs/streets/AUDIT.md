# Streets audit: how the streets look to a player on foot

State audited: branch `claude/realism-pass` at 9fd0854. No source code was changed.

How it was done:
- 133 street spots seen from 1.65 m at 13:00, nearly all twice (along the street, pitch -8, and at the
  ground, pitch -40); 35 of the spots again at 21:00; about 30 close checks of single faults; 27 junctions
  from above to place faults. High preset, software rendering, simulation time frozen (`t=40`).
- A geometric check of the running game's own data over the whole map: every lamp, tree, signal pole
  and piece of furniture against every carriageway, wall, crossing, cycle track and each other. The
  counts below come from it. The faults marked "geometry" were found that way and not looked at.
- Not possible here: judging flicker, shimmer and sudden changes in detail in motion. Nine stills
  1.5 m apart along Commonwealth Avenue showed no jump, and no still showed two surfaces fighting.
  Someone with a real GPU should walk one block and look.

Picture names are the labels under the pictures in `docs/streets-audit/` (12 contact sheets).
Not every picture fits on the sheets; `docs/streets-audit/views.txt` holds the exact view of every one, in the
form `tools/shoot.cjs` takes (night pictures: the same view with `--hour 21`).
"Cause" is the file and line that probably causes the fault: read from the code, not proven by a fix.

## Summary

1. **The street has no relief and no surface.** Road, kerb, pavement and plaza are one flat sheet in
   flat colours. There is no kerb upstand, no ramp, no joint, gutter, drain, cover, patch or crack
   anywhere. This is what separates the streets from the new buildings most, and it is in every picture.
2. **Pavements are three creams laid over each other.** The street's own ribbon, the mapped footway and
   the bare ground each have their own tone and their own raw edge, so nearly every pavement has
   meaningless stripes, wedges and steps in it.
3. **The junctions are wrong in detail almost everywhere.** Signal poles stand in the carriageway,
   crossings run over islands or stop in the road, warning pads lie on asphalt, corners are square.
4. **Parked cars stand on the pavement on practically every residential side street** (15.6 of the
   16.0 km where that parking rule applies).
5. **Park Drive, University Road, the BU Bridge, Mountfort Street west of Carlton Street and part of
   Carlton Street** are of class `trunk`, and that class gets no pavement, no street lamps and no furniture.
6. **Flat bridges.** The turnpike, the BU Bridge, Massachusetts Avenue and the Charlesgate flyover all
   lie at ground level with no parapet; lower roads show their paint and their round ends through them.
7. **Bare ground** surrounds most streets south of the turnpike, in every car park and west of Babcock Street.

Good and worth keeping: the lamp posts, hydrants, bins, tree pits, platform railings and shelters,
rails and overhead wires, the Kenmore busway canopy and its fence, and the brick crossings at St Mary's Street.

## Faults

Bad: **must** = a player sees it as broken; **should** = looks unfinished; **nice** = small.
Files are under `src/` unless a path is given.

### Everywhere (fix once)

| # | Example lng, lat | What is wrong | Bad | Picture | Probable cause |
|---|---|---|---|---|---|
| A1 | -71.10186, 42.34927 | No kerb: carriageway and pavement are level and meet in a colour change. No upstand, granite, gutter or dropped kerb. Feet, wheels and poles have nothing to stand against | must | ca27_warren_s_a | `ground.js:70` LAYER_Y, `:493-520` |
| A2 | -71.10352, 42.34999 | No surface at any distance: no joints, asphalt grain, patches, seams, covers or drains. A look at the ground is one or two flat colours | must | xs01_granby_a, ca19_carlton_s_b, bk02_back_mid_a | `ground.js:47` PALETTE, `:645` plain material |
| A3 | -71.12354, 42.35190 | Pavement in three creams with stray wedges, slits and steps, because ribbon, footway and bare ground never merge | must | ca04_naples_s_b, ca13_stpaul_s_b, ca26_hinsdale_s_b, sm03_stmarys_mount_a | `ground.js:48,55,56`, `:471-508` |
| A4 | -71.10980, 42.34735 | Parked cars on the pavement on residential streets: the outer wheels are about 1.2 m over the kerb, and beside a painted bike lane the whole car is. Only the avenue uses real parking strips | must | q_ivy_car, r3_ivy_a, bw01_buswell_a, mf03_mount_beacon_a | `traffic.js:162` (lane edge + 1.25 m ignores the road's width), `:166-171` |
| A5 | -71.08846, 42.34884 | Signal poles in the carriageway: 28 mast poles and 46 pedestrian posts more than 0.5 m inside it, 18 and 23 of them more than 1.5 m | must | fx_sigpole_mass, fx_sigpole_ken, fx_sigpole_packs, q_carlton_w | `tools/bake_roadnet.mjs:2547`, `:2551-2560` (offsets from a lane or a crossing end, never tested against the road) |
| A6 | -71.10647, 42.34983 | Cyclist signals: 19 of 48 stand more than 1.5 m inside the road | must | ca22_stmarys_s_a, ca28_silber_n_a, q_fence | `tools/bake_roadnet.mjs:2691` (1 m right of the lane end) |
| A7 | -71.12147, 42.35164 | Warning pads painted on the asphalt or loose in the pavement, not at a ramp; there are no ramps at all | must | ca07_babcock_s_a, ca13_stpaul_s_b, ca28_silber_n_b | `markings.js:243-247`; crossing ends from the bake |
| A8 | -71.10528, 42.34660 | Crossing bars painted across pavements and islands (21 crossings, up to 11.5 m); pads in pairs back to back | must | bn01_beacon_park_b, fx_beaconpark_isl, tp_beaconpark | `markings.js:222-242` draws every piece end to end; pieces from the bake |
| A9 | -71.12308, 42.35214 | The cycle track ends in a square cut about a metre before each side street and starts again beyond: no lead-in, no crossing paint, no way down to the road | must | ca03_alcorn_n_b, ca10_pleasant_s_b, ca14_amory_s_a, ca16_essex_s_b | `markings.js:163-173` |
| A10 | -71.12017, 42.35149 | Lamps in the cycle track (11, among them -71.10971,42.35023, -71.10849,42.35041 and -71.11046,42.35033) and 5 signal posts | must | ca08_crowninshield_s_a, ca14_amory_s_a, ca15_booth_n_a | `citylights.js:44` kerbOffset 0.7; `citylights-place.js` does not know the bikeways |
| A11 | -71.09777, 42.35016 | Square corners: kerbs meet in a point instead of a curve, some with a notch where a paint line ends | should | bs05_deerfield_b, bs06_raleigh_b, ln02_lansdowne_e_b, br02_brookline_jers_b | `ground.js:189` ribbon(), no corner radius |
| A12 | -71.12467, 42.35200 | Two or more identical mast poles side by side for one approach (31 pairs under 0.75 m apart) | should | ca02_packards_s_a, ca03_alcorn_n_a, ca18_univrd_n_a | `tools/bake_roadnet.mjs:2530-2547` (one pole per lane); `signal-hardware.js` |
| A13 | -71.10352, 42.35027 | Crossings of alleys are a stub of one or two bars between rails, narrower than the alley's mouth | should | al01_911_granby_a, bk01_back_granby_a, cm01_cumm_w_b | `markings.js:237-240`; crossing length from the bake |
| A14 | -71.10056, 42.34991 | Alleys and drives cut the pavement at road level: no apron, no dropped kerb, the pavement does not carry on across | should | al02_911_silber_a, br01_brookline_lans_a | `ground.js:513-520` paints service roads over the ribbon |
| A15 | -71.09733, 42.34907 | The lamp's light washes out the ground: near a post at night pavement, brick and paint all go one pale grey, while cars and trees in the same light stay black | should | km02_deerfield_n_a, ca20_gsu_n_a, ca30_portal_n_a (night) | `citylights.js:95` pool gain; pools are drawn on the ground only |
| A16 | -71.10119, 42.35167 | Trees in the carriageway or against a wall: 3 trunks more than 0.5 m in a road, 12 touching something solid by the river path | should | fx_vanness, geometry | `public/data/ground.json` trees; `tools/patch_ground.mjs:253-263` only clears Commonwealth Avenue |

### At one place

| # | lng, lat | What is wrong | Bad | Picture | Probable cause |
|---|---|---|---|---|---|
| B1 | -71.09270, 42.34920 | Charlesgate West: the low lawn fence runs straight across the avenue's westbound carriageway, through the traffic lanes; more of it crosses the flyover | must | q_fence, tp_chgatew | `trees-landscape.js:591` tests paths only; `:635` also tests roads |
| B2 | -71.10906, 42.35046 | Three trees with brick surrounds in the middle of the cycle track by University Road (also -71.10898 and -71.10890); riders pass through the trunks | must | q_track_tree, fx_lamptree2 | `tools/patch_ground.mjs:61` TREE_OUT 0.9 equals the track's `out: 0.9` at `:47` |
| B3 | -71.10852, 42.34888 | Mountfort Street at Carlton Street: traffic, the yellow line, stop lines and two crossings lie 5 to 8 m north of the drawn road, on pavement and bare ground | must | tp_mountcarl, fx_mountcarl | `public/data/roadnet.json` lanes 539 and 540 take a straight chord where the road bends; probably the junction folding at `tools/bake_roadnet.mjs:1053` |
| B4 | -71.11000, 42.35060 | The turnpike's lane dashes show diagonally across Commonwealth Avenue by the bridge, over the whole crossing | must | tp_bridge, tp_carlton, fx_turnpaint | `markings.js:179` skips raised lanes but paints ground-level lanes that lie under a deck, after all decks |
| B5 | -71.11060, 42.35260 | BU Bridge: no parapet, railing, lamp or kerb; a strip of river shows between road and footway; a player stands level with the water | must | r3_bridge_n_a, q_bridgepath | `ground.js:535-538`, `:86` ROAD_LAYER_STEP 0.03; class `trunk` not in `:102` |
| B6 | -71.10969, 42.35047 | University Road junction: two mast poles in the middle of the avenue's westbound lanes | must | q_carlton_w, ca18_univrd_n_a | as A5 |
| B7 | -71.08880, 42.34910 | Commonwealth Avenue under Massachusetts Avenue: the avenue breaks off in round blobs, its strips end in half circles east of the avenue, a pavement ring crosses the lanes | must | tp_massave, fx_massave | `ground.js:242` flushCaps on layers at one height; map edge at -71.0885 |
| B8 | -71.09712, 42.34880 | Kenmore Square: an L of three crossing pieces in the middle of the paved junction, joined to no pavement | must | tp_kenmore, fx_kenmore_mid | crossings split in the bake; `markings.js:647` draws them |
| B9 | -71.09725, 42.34869 | Kenmore Square: cream lozenges and a loose cream triangle left in the brick pavement | must | km02_deerfield_n_b, km03_brookline_s_b, km06_902_n_b, km07_raleigh_b | `markings.js:600-606` bricks only ribbons and footways, not the ground between |
| B10 | -71.09510, 42.34940 | Kenmore Square: the brick stops in a straight line across the pavement at the zone's edge (all four sides) | should | km07_raleigh_b, km05_kenmore_st_s_b, tp_beaconcomm | `markings.js:125` KENMORE.zone |
| B11 | -71.09780, 42.34862 | Beacon Street into the square: a cream sliver of island 0.3 m wide lies in the road | should | km01_beacon_s_a | `ground.js:493-520`: two ribbons that nearly touch |
| B12 | -71.10529, 42.34660 | Beacon Street at Park Drive: the island crossing is six separate bits with 12 pads, two lamps and a stub of track that ends in a pavement | must | tp_beaconpark, bn01_beacon_park_a | as A8 |
| B13 | -71.10649, 42.34628 | Beacon Street west of Park Drive: 124 m of traffic lane lie over the drawn kerb | must | geometry | `public/data/roadnet.json`; `tools/bake_roadnet.mjs:995` |
| B14 | -71.10649, 42.34628 | Beacon Street's tram line is a painted strip: flat sleepers, no rails, wires or platform, next to the avenue's modelled one | should | q_beacon_amory, tp_beaconpark | `ground.js:520-526`; `transit.js` only builds the avenue's line |
| B15 | -71.11869, 42.35141 | Harry Agganis Way: a stop line begins on the median pavement and the yellow dashes run along and under its edge | must | ca09_agganis_n_b | `markings.js:208`, `:211-217` |
| B17 | -71.10944, 42.35052 | University Road: the kerb line of the north pavement is notched and kinked where the bridge deck ends | should | ca18_univrd_n_b | `ground.js:493-508`: layers drawn one after another |
| B18 | -71.11098, 42.35025 | Essex and Mountfort Street: a splinter island, a dark parallelogram in it and a cluster of five posts | should | bg01_bridge_s_a | ribbons overlapping; as A5 |
| B19 | -71.12237, 42.35270 | Braves Field Way: 89 m of its kerb lie inside the Babcock tower's footprint, so the road runs through the building | must | geometry (building way/1282655709) | footprint and road overlap in the map data |
| B20 | -71.12089, 42.35246 | Braves Field Way: under 1.2 m between kerb and wall for 18 m; no pavement | should | wc06_braves_a | same |
| B21 | -71.12489, 42.35326 | Malvern Street: under 1 m of pavement beside the building | should | wc07_malvern_b | `ground.js:90` fixed 2.4 m ribbon under the building |
| B22 | -71.09509, 42.34973 | Raleigh Street: no pavement on the west side, wall at the kerb for 35 m | should | xs04_raleigh_a | road width 8.6 m from class |
| B23 | -71.09515, 42.35040 | Raleigh Street at Back Street: the darker road ends in a round tongue across the alley, a pale disc bulges into the grass strip | should | bk03_back_raleigh_a | `ground.js:242` end discs; same at every road's end |
| B24 | -71.10336, 42.35097 | Back Street: no edge, pavement or marking; asphalt fades into bare ground the whole length; nothing between it and Storrow Drive | should | bk01_back_granby_a, bk02_back_mid_a | `ground.js:102` |
| B25 | -71.10569, 42.34706 | Private Alley 920: runs against the building wall with its windows at the asphalt | nice | al05_920_a | road width against the footprint |
| B26 | -71.10860, 42.34896 | Carlton Street at Mountfort Street: mast pole standing in the line of the crossing, beside the pad | must | cl02_carlton_mount_a | as A5 |
| B27 | -71.09180, 42.34900 | Charlesgate: the Muddy River is two square pools cut off by the pavements; no banks, walls or bridge rails | should | tp_chgatee, fx_chgate_water | `ground.js` water below paths, all flat |
| B28 | -71.09220, 42.34905 | Charlesgate flyover: a wide grey road lies flat across the Mall, no ramps, kerbs or barrier | must | fx_chgate_fence, tp_chgatew | `ground.js:86` |
| B29 | -71.12488, 42.35215 | Packard's Corner: a paved wedge with nothing on it runs to the running rails; sleepers stop and start beside the track | should | ca01_packards_w_a, tp_packards | `transit.js` crossing gaps; `ground.js` islands |
| B30 | -71.12460, 42.35200 | Packard's Corner: a lane line drifts across the open junction and ends in the middle | should | tm06_packards_x_a | `markings.js:201-210` |
| B31 | -71.09850, 42.34717 | Brookline Avenue at Lansdowne Street: two crossings painted over each other at an angle | should | tp_lansd | bake adds one beside a mapped one |
| B32 | -71.12359, 42.35416 | The same at Ashford Street, and at -71.12268,42.34571 (Devotion Street) and -71.11577,42.35093 (St Paul Street) | should | tp_alcornash, geometry (29 pairs in all) | same |
| B33 | -71.10678, 42.34634 | St Mary's Street at Beacon Street: hydrant, bin, recycling bin and lamp within 1.5 m at the corner | nice | sm04_stmarys_beacon_b | `street-furniture-place.js:76` own: 0.45 |
| B34 | -71.09744, 42.34818 | Brookline Avenue at Newbury Street: hydrant right behind a lamp post | nice | br03_newbury_ext_b | same, `lamp: 0.7` |
| B35 | -71.10662, 42.34960 | A bike hoop seen from close by shows gaps between its bars | nice | sm01_stmarys_n_b | `street-furniture.js:90` bar() |
| B36 | -71.09661, 42.34589 | Van Ness Street: a row of about ten trees along the ballpark stands 0.2 to 0.6 m inside the road | should | fx_vanness | as A16 |
| B37 | -71.10273, 42.34938 | Hinsdale Mall and Cummington Mall mouths: one short white dash across the asphalt, belonging to nothing | nice | ca26_hinsdale_s_a, tp_hinsdale | `markings.js:211-217`: stop line one lane wide |
| B38 | -71.10055, 42.34991 | Silber Way: the yellow centre line starts and stops in mid-block | nice | al02_911_silber_a | `markings.js:190-194` |
| B39 | -71.09430, 42.34890 | Commonwealth Avenue Mall: the lawn runs past its kerb on to the path; kerbs stop short and leave open ends; fence rails overshoot their corner posts | should | ml01_mall_w_a, ml02_mall_e_a, ml02_mall_e_b | `trees-landscape.js:591-610` 3 m steps; grass and path overlap in `ground.js` |
| B40 | -71.09533, 42.34908 | A lamp post in the crossing at the east end of the busway | should | geometry | `citylights-place.js`: tests mapped crossings, not the added ones |
| B41 | -71.10853, 42.35008 | A lamp post inside a tree trunk (0.4 m); the same at -71.09245,42.34874 and -71.09214,42.34926 | should | fx_lamptree, geometry (7 lamps) | `citylights-place.js` does not test trees |
| B42 | -71.11400, 42.35180 | Freight line by the turnpike: painted sleepers, no rails, fence or wall; one can walk on to the motorway | should | cp01_lot_w_a, cp02_svc_buick_a | `ground.js:520-526` |
| B43 | -71.10577, 42.35146 | Storrow Drive: grass meets asphalt with a bare strip; no kerb, guard rail, wall, sign or edge line, one lane line only | should | sd01_storrow_a, r3_storrow_x_a | `ground.js:102`; `markings.js` |
| B44 | -71.09600, 42.35110 | River bank: grass and water meet in a straight line at one level | should | rp03_path_e_b | `ground.js:70` LAYER_Y |

### At night (21:00)

| # | lng, lat | What is wrong | Bad | Picture | Probable cause |
|---|---|---|---|---|---|
| C1 | -71.10570, 42.34770 | Park Drive, University Road, the BU Bridge and Mountfort Street west have no street lamp of their own | must | bg02_bridge_mid_a (north end of the bridge) | `citylights.js:38` classes leave out `trunk` |
| C2 | -71.09600, 42.34892 | Kenmore bus station: the canopy is dark, no light under it or on the busway | must | km04_busway_a | `citylights.js:519-535` lights tram platforms only |
| C3 | -71.10186, 42.34927 | The front of the long dormitory block: lit shop windows, but a dark pavement between lamps and nothing lit under the canopy | should | ca27_warren_s_a | `citylights.js:42` spacing; crossings and docks push lamps away |
| C4 | -71.09880, 42.35067 | Back Street and all alleys: no light at all, not even from doors | should | bk02_back_mid_a, al03_902_a | service roads get no lamps |
| C5 | -71.09784, 42.34715 | Lansdowne Street west half: no lamp in reach, garage and ballpark walls dark | should | ln01_lansdowne_w_a | probably `citylights.js:74` buildingClear: walls within 0.8 m of the lamp line |
| C6 | -71.10577, 42.35146 | Storrow Drive is black from end to end | should | sd01_storrow_a | as C1 |
| C7 | -71.10299, 42.34876 | Cummington Mall: two small lanterns in 60 m, black between | nice | cm02_cumm_mid_a | `citylights.js:64` spacing 32 to 42 m |

Shop windows at night do not light the pavement in front of them (al04_939_a, km06_902_n_a). That is the
cheapest gain for the feel of the streets after dark.

## What looks bare, street by street

Counts are what stands within 12 m of the street's centre line inside the map.

| Street | What is there | What is missing |
|---|---|---|
| Commonwealth Avenue, Packard's Corner to Babcock Street | lamps, masts, dark cycle track, wires | trees (18 on the whole stretch west of the bridge), bins, benches, shelters, driveway aprons; the south side is bare ground to the horizon between buildings |
| Commonwealth Avenue, Babcock Street to the bridge | as above, parked cars | trees, anything on the 1 m strip between track and kerb, boarding islands, bus shelters, bike racks at the arena |
| Commonwealth Avenue, the bridge to St Mary's Street | the best stretch: trees in pits, brick track, plaza | benches (4 on the whole map outside the tram shelters), more racks, tables, notice boards; brick paving has no visible unit size |
| Commonwealth Avenue, St Mary's Street to Blandford Street | lamps with banners, some trees | brick band and tree pits on the south side, benches, planters, standpipes; 20 m gaps along the blank wall at Cummington Mall |
| Commonwealth Avenue, Blandford Street to Kenmore Square | trees, pay stations, tunnel wall | the tunnel wall's top and railing detail, planting, shop boards |
| Kenmore Square | brick, fence, canopy, lamps | the brick has no pattern; no seats, planters, station entrances, timetable posts, queue rails; the plaza at the west point is plain cream |
| Kenmore bus station | canopy, fence | lanes and bay markings, kerbs, benches, stop posts, light |
| Commonwealth Avenue Mall | trees, lawn, fence, lanterns | benches, path edging, beds |
| Bay State Road | lamps, 14 bins, 12 hydrants, stoops | brick pavement (17 mapped trees stand near the whole street, none in the views east of Granby Street; the survey does not say whether more belong there), front gardens and tree pits; the west end by the lawn has no pavement edge |
| Back Street | trees on the Storrow side | everything: no bins, doors' lamps, parked cars, fences or wall toward Storrow Drive |
| Alleys 902, 911, 920, 939 | nothing (4 lanterns on 911) | wheeled bins, meters' posts, drains, patched asphalt, parked cars, wires, lights over doors |
| Granby, Silber, Deerfield and Raleigh Street | lamps, a few signs | trees (3 in all), racks, planting; Raleigh Street needs a west pavement |
| University Road | one lantern | all of it: pavement edge, lamps, trees, signs |
| Cummington Mall | 15 lanterns | it should be a pedestrian mall and is a grey road with a lane line: paving, benches, bollards, racks, trees, planters, loading bays |
| Hinsdale Mall, Blandford Mall | 2 lanterns each | the same; Blandford Mall is a grey lane between two cream strips |
| St Mary's Street | lamps, bins | trees (none), shop furniture; the bridge over the turnpike needs parapets |
| Carlton Street | lamps, masts | the bridge has no parapet, fence or view down; open ground south of it |
| Mountfort Street | 12 lamps on 1.2 km | pavement on both sides west of St Mary's Street, trees, fence toward the turnpike |
| Beacon Street | 148 lamps, 44 bins | trees (8 on 4.3 km), rails and platforms on the tram line, the bridge's parapets; west of Park Drive mostly open cream ground |
| Park Drive | nothing | pavement, lamps, trees on the parkway median, kerbs |
| Buswell Street, Ivy Street, Euston Street, Medfield Street | lamps, hydrants | trees (7 on Ivy Street, none elsewhere), hedges, front steps' paths, houses' plots: bare ground |
| Brookline Avenue | 40 lamps, bins | trees (none), bus stops, the bridge's walls over the turnpike |
| Lansdowne Street | 9 lamps | everything a street of clubs has: bollards, barriers, racks, vending pitches, wall lights |
| Newbury Street extension, Ipswich Street, Van Ness Street | a few lamps | fence and wall to the turnpike, trees, lots |
| Charlesgate | trees, lawn | river banks, bridge walls, flyover structure |
| Storrow Drive | trees | guard rails, edge lines, signs, kerb, lamps, the wall at Back Street |
| BU Bridge | people, cars | parapets, railings, lamps, expansion joints, height above the river |
| River path | trees, lanterns | benches, edge of the path, centre line, reeds and stones at the bank, landing stages; long flat lawns |
| Harry Agganis Way, Buick Street, Braves Field Way | lamps | trees (none), furniture, the far side of Buick Street is bare ground |
| Ashford, Gardner, Malvern, Alcorn and Babcock Street | lamps, hydrants, parked cars | trees (none), fences, front plots |
| Pleasant, St Paul, Amory, Essex and Dummer Street | lamps closer than elsewhere | trees (1 in all), front gardens, houses behind: lamps march across an empty plain |
| Car parks (-71.0976,42.3493; -71.1131,42.3501; -71.1004,42.3470; -71.1233,42.3537) | nothing | bay lines, cars, wheel stops, lamps, edges, trees: each is a flat grey sheet of 1,500 to 7,000 m2 |
| Tram platforms and crossings | shelters, fences, people | crossing panels with real slots across the full road, tactile edge at Packard's Corner, gravel texture; the ballast is one flat brown |

About 0.98 km2 of open ground (a 5 m grid) lies more than 15 m from any tree, lamp or piece of furniture,
and more than 8 m from any wall. Most of it is the plain base colour, not lawn (`ground.js:48`). This is the whole map, with the parts
across the river and south of the turnpike that a player seldom reaches.

## Suggested order

1. A shared street surface with kerb height, ramps and corner curves (A1, A2, A3, A7, A11, A14), because
   every later piece stands on it. It also settles B9 to B11, B17 and B23.
2. Pole and crossing positions in the bake (A5, A6, A8, A12, B3, B6, B8, B12, B13, B26, B31, B32).
3. Quick, separate fixes of a few lines each: the fence (B1), trees in the track (B2), turnpike paint (B4),
   parked cars (A4), lamps against trees and tracks (A10, B40, B41).
4. Class `trunk` treated as a street where it is one (C1, B5, and pavement on Park Drive).
5. Bridges with parapets and depth (B5, B7, B28).
6. Trees, furniture and plots, street by street, from the table above; car parks as one shared piece.

## Machine and timings

4 cores (Xeon, 2.1 GHz), 15 GB memory, no swap, no GPU.

| Step | Time |
|---|---|
| `npm ci` | 1.9 s |
| `npm run build` | 2.6 s |
| `npm test` | 2 min 11 s with picture runs beside it for half of that; **all checks passed** (collision, transit, road network, people with 3 of 3 seeds, traffic) |
| `tools/shoot.cjs`, page start | about 10 s a run |
| `tools/shoot.cjs`, one picture at the high preset | about 3 to 5 s; three runs side by side made 226 pictures in about 5 minutes |

Three picture runs at once is what four cores carry. The busiest views were 484,000 triangles and 62 draw calls.


## Who fixes what (orchestrator)

- crew `core`: A1, A3, A9 (the way down to the road), A11, A14, B5 (kerbs and footway), B7, B11, B17, B18, B22, B23, B24, class `trunk`
- crew `network`: A4, A5, A6, A7 and A8 (where the pieces lie), A12, A13, B1, B3, B4, B6, B8, B12, B13, B15, B26, B30, B31, B32, B37, B38, B39
- crew `records`: A10, A16, B2, B33, B34, B36, B40, B41 (nothing it places may stand in a road, cycle track, crossing, trunk or wall)
- crew `look`, then the surface jobs: A2, A15, B9, B10
- jobs of block O (river and bridges) and M (tram): B5 (parapets), B14, B27, B28, B29, B42, B43, B44
- jobs of block E: B35. Needs a closer look at the building and the map: B19, B20, B21, B25

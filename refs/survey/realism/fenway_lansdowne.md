> Survey notes for the building detail pass, area `fenway_lansdowne`, written 22 December 2026 from public sources, the map and the
> code of that day. Line numbers of tools/make_building_models.py have moved since: search for the function names.
> The rulings in docs/plan-realism-pass.md win over these notes. READ: has a source. LOOK: seen in a photo. ESTIMATE: ours.

# Dossier: fenway_lansdowne (14 buildings, 80,000 close triangles)

Read `docs/plan-realism-pass.md` and `CLAUDE.md` first. This file adds what is true of these fourteen
buildings. Studied at commit 3bb485e, high preset, port 4199, in 34 pictures (24 planned, 10 more to settle
the field and the speckle).

Confidence words: **READ** = published text, OpenStreetMap tags or the repo's own code and data;
**ESTIMATE** = derived, reason given; **NOT RESOLVED** = no source, use the generic treatment in section 5
and say so in the comment. Marks and "what breaks" lines are my own judgement from the pictures.

Main source: **[N]** National Register form 12000069 (2012),
https://npgallery.nps.gov/GetAsset/4a228416-5e5f-4a30-8a70-07de6e120580 (section 7, "Narrative
Description"). It describes every street front of the ballpark in words. It calls Jersey Street "Yawkey Way"
(the name was changed back later). Other sources are given where they are used.

## 0. Seven things to know before you start

1. **The ballpark's three brick streets are the wrong building.** Jersey St, Van Ness St and the Brookline
   Ave corner are one repeated 3.3 m office bay, three storeys, with not one gate, door, arch, pilaster or
   parapet in 300 m. [N] describes an arcade of eleven gates, an eight-bay grandstand wall with open
   second-storey bays, a ramp, loading doors, and the separate two-storey John B. Smith Building on the
   corner. This is the biggest job here. It needs main-mesh walls, not trim on what is there.
2. **A player can walk onto the field.** Tested with the baked collision: from Ipswich St through the slot
   between the bleachers and the right-field stand (real, called "the Cut", [N]), where the player's centre has about 2 m
   of play from (944,-384) to (922,-392), then the whole field, 622 m on foot from Lansdowne St. So the field side of the
   left-field wall, its scoreboard and ladder are seen from the ground.
3. **The garage is built twice too tall.** The City's own notice calls 49-67 Lansdowne a "two-story parking
   garage" (READ, search excerpt of boston.gov/node/15769276; the page itself now answers 404). The model
   has four decks to 15.8 m.
4. **35 Lansdowne has Gothic lancet windows.** The style came from a hash of the OSM id, not a survey. The
   same is true of the buff, limestone and concrete of 41, 35, 15-27, 51 and 62: no source for any of them.
5. **Storefront glass runs unbroken for up to 112 m with one door.** This is what makes Lansdowne St read as
   a model at eye level, more than any missing moulding.
6. **Everything already done, do not redo:** seven light towers, two of them in the Lansdowne sidewalk; the
   cantilever over the sidewalk; brick and louvres below, steel wall above; blank ad panels; video board;
   dugouts; foul poles; the diamond. (OPEN-ITEMS.md is older than these.)
7. **Roll-up doors and steel frames, which the brief asks for, are not in the kit yet.** See section 6.

**Rules that bite here.** No lettering, logos or brand names: every sign, plaque, marquee, ad panel and the
scoreboard stays blank or carries plain numbers. OSM tags carry trade names (51 Brookline, the garage, the
hall): do not put them in code comments that reach the screen, nor in colours. `mesh.detail` may not rise
above 24,484. Nothing on close stands out more than 0.3 m below 2.2 m. The outside walls stand 0.3 m
outside the outline, and collision pads the outline by the same 0.3 m, so an opening may be recessed up to
0.3 m without a player ever reaching into it.

**Night plates.** `light_windows()` draws the lit quad 0.12 m in front of the wall. A frame, mullion or
muntin must stand at least 0.135 m proud, or it vanishes after dark. The corner bay of the Music Hall
shows this today (D9).

**Overlap.** The 13 generic buildings go through `build_volume`, `blk_facade`, `blk_shopfront`,
`blk_doorway` and `blk_roof`. The `generic_walls` and `generic_roofs` agents are improving those functions
now. Look at what they emit first; add only what is missing, or it will z-fight. The ballpark is a landmark
and gets nothing from them.

**Surface shader names.** The surface agent draws real brick, stone and metal by material NAME. `wall_brick`
becomes brick at real size, so build blank ballpark walls from `wall_brick` instead of a stretched atlas band.
End your own names in `_brick`, `_stone`, `_granite`, `_frame`, `_steel` or `_metal`.

### Coordinates

Metres in the generator's XY (origin -71.1075, 42.35; x east, y north), wall faces as drawn (0.3 m outside the
outline). Outside is to the right of a to b. `u` = metres from the first point. Lansdowne St centreline
y -312; north sidewalk about y -306, south sidewalk about y -319.

**Ballpark outer walls** (`outline_o` in `landmark_ballpark`); H = 11.5 roof, 20.5 upper deck:

| Edge | Street | From, to | Length |
|---|---|---|---|
| o4 | Lansdowne, bleachers | (937.5,-322.3) (907.2,-322.3) | 30.2 |
| o7 | Lansdowne | (905.2,-319.5) (874.0,-319.8) | 31.2 |
| o9 | Lansdowne, overhang front (wall line behind it at y -320) | (874.0,-315.7) (794.7,-316.0) | 79.3 |
| o11 | Lansdowne | (794.6,-319.9) (776.2,-320.0) | 18.5 |
| o13 | Lansdowne side of the Smith Building | (776.2,-322.2) (737.8,-322.6) | 38.4 |
| o14 | Brookline Ave | (737.8,-322.6) (715.9,-349.9) | 35.0 |
| o15 | canted corner | (715.9,-349.9) (714.0,-355.5) | 5.9 |
| o16 | Jersey St | (714.0,-355.5) (760.1,-479.3) | 132.1 |
| o17 | Van Ness, set back | (760.1,-479.3) (826.7,-472.4) | 67.0 |
| o18 | jog | (826.7,-472.4) (828.5,-477.6) | 5.5 |
| o19 | Van Ness | (828.5,-477.6) (942.2,-436.7) | 120.8 |
| o20-o22 | south-east corner | (942.2,-436.7) (946.7,-425.3) (957.7,-401.0) (951.3,-383.6) | 12.2, 26.7, 18.5 |
| o23 | south side of the Cut | (951.3,-383.6) (914.1,-396.3) | 39.3 |

The mapped sidewalk line along o7 lies on the wall itself: keep pieces there to 0.15 m.

**Jersey St split of o16** (counts of bays READ [N]; metres ESTIMATE, sharing the length so that bays come
out near 4 m at the gates and 8 m at the stand): u 0-22 Smith Building, 4 bays of 5.5; u 22-33.5 west
pavilion, 3 of 3.8; u 33.5-52.5 central pavilion, 5 of 3.8; u 52.5-64 east pavilion, 3 of 3.8; u 64-124
grandstand, 5.4 + 6 of 8.2 + 5.4; u 124-132 corner by the ramp. [N]'s "west" is the end towards Brookline Ave.
Points: u 22 = (721.7,-376.1), 34 = (725.9,-387.4), 52 = (732.1,-404.2), 64 = (736.3,-415.5), 124 = (757.3,-471.7).

**Lamps** (x, y, foot, top): sidewalk stanchions (821.0,-318.0,0,38) and (848.0,-318.0,0,38); others
(937.0,-347.0,11.5,42), (915.0,-428.0,11.5,36), (830.0,-466.1,20.5,40), (747.0,-410.0,20.5,40),
(756.0,-355.0,20.5,40). Left-field wall: field face about y -324.5, x 798.2 to 868.9; scoreboard x 825.5 to 841.5,
y 2.6 to 8.6.

**The generic buildings** (`e<i>` = edge i to i+1 of `v.rings[0]`):

| Building | Edges that matter |
|---|---|
| Music Hall 148755803 | e4 Lansdowne 112.3 (1049.5,-321.8)-(937.2,-322.3); e3 corner 7.4; e2 Ipswich St 102.9 (986.8,-408.4)-(1052.0,-328.8); e0 south 15.3; e1, e5 party. Eave 11.3 |
| Garage 813954295 | e3 front 91.1 (807.0,-304.2)-(898.1,-304.7); e2 west 26.0; e0 rear, turnpike. Eave 14.9 |
| 45: 814049073 | e2 front 18.5 (897.8,-304.7)-(916.3,-304.6), 6 shop bays |
| 41: 1272611477 | e2 front 7.6 (916.4,-304.6)-(924.0,-304.6) |
| 35: 814049075 | e1 front 16.5 (924.1,-304.6)-(940.6,-304.6) |
| 15-27: 814049072 | e7 front 54.4 (940.6,-304.6)-(995.1,-304.5), 19 shop bays; e8 east 24.9 on a 5.5 m alley |
| 9: 814049074 | e1 front 25.0 (1000.6,-304.4)-(1025.5,-304.8); e0 west 34.9 on the alley. Eave 15.8 |
| 7-11: 29715163 | e0 front 46.7 (1025.6,-304.8)-(1072.3,-304.7); e1 22.9 and e2 15.6 on the Ipswich corner. Eave 15.8 |
| 814982634 | e0 Ipswich St 21.0 (974.1,-424.7)-(987.0,-408.2); e2 16.7; e3 43.2 facing the ballpark; e1 party |
| 29744570 | e8 Brookline Ave 37.6 (694.7,-378.4)-(671.8,-408.3); e2 Jersey St 36.5 (716.9,-414.6)-(705.2,-380.0); e0 10.3, e1 14.6; e5 north corner 9.8; e9 party |
| Demeter 29576125 | e1 Brookline Ave 35.9 (697.3,-343.6)-(719.7,-315.5); e0 44.9 side street; e2 30.7 side. Eave 14.9 |
| 51: 327674129 | e1 front 11.5 (726.9,-305.3)-(734.1,-296.3); sides 17.3, 17.3; rear 11.5; free-standing |
| 62: 29553902 | e1 Brookline Ave 33.2 (778.5,-270.1)-(757.8,-296.1); e2-e7 round corner in facets of 1.0-3.0; e8 Lansdowne 40.0 (762.8,-305.4)-(802.9,-304.7); e9 east 34.9. Eave 7.7 |

### Triangles today (generator run on a scratch copy)

| Building | mesh | detail | close |
|---|---|---|---|
| Ballpark | 4,407 | 13,484 | 0 |
| Music Hall | 290 | 2,082 | 0 |
| Garage | 109 | 72 | 0 |
| 45 / 41 / 35 | 152 / 152 / 152 | 524 / 282 / 358 | 0 |
| 15-27 | 439 | 914 | 0 |
| 9 / 7-11 | 226 / 352 | 756 / 1,560 | 0 |
| 814982634 / 29744570 | 194 / 410 | 530 / 862 | 0 |
| Demeter / 51 / 62 | 276 / 268 / 564 | 1,720 / 428 / 912 | 0 |
| **Area** | **7,991** | **24,484** (ceiling: may not rise) | 0 |

Views here cost 78,000-316,000 triangles and 19-45 draw calls today, so the budgets are not the limit.

## 1. Every building

| Id | Name, address, type | Has now | What breaks the illusion up close | Items |
|---|---|---|---|---|
| `relation/18354422` | Fenway Park, Jersey / Van Ness / Lansdowne; `landmark_ballpark`; 1912, 1934 (McLaughlin; Osborn Engineering, READ [N]) | Bowl, upper deck, seven light towers, diamond, Lansdowne wall with louvres and overhang, 0 gates | Three streets of blank-faced office windows; nowhere to go in; overhang is a flat slab on nothing; stanchion is a square box; every street wall black at night | A1-A5, B-F |
| `way/148755803` | MGM Music Hall, 2 Lansdowne St; generic brick, 3 storeys; DAIQ Architects, opened Aug 2022 (READ) | Old-style brick block, 39 identical shop bays on Lansdowne, 35 on Ipswich St, double-hung windows above, one door in 230 m | A 2022 theatre shown as a Victorian commercial row: no marquee, no bank of doors, no corner plaza, no screens | A7, G |
| `way/813954295` | Lansdowne Garage, 49 Lansdowne St; generic `B_GARAGE`, 4 decks | Four rows of openings in tan masonry, flat roof | Twice too tall; no way in for a car or a person; dark openings are paint; black at night | A6, K |
| `way/814049073` | 45 Lansdowne St; generic brick, 3 storeys (three: READ, City notice for 45-47, boston.gov/node/15769266, search excerpt) | 6 shop bays, one door, sash windows with stone heads | Full-height shop glass on a club; blank sign band; white rods above the eave at the party walls | I |
| `way/1272611477` | 41 Lansdowne St; generic buff, 3 storeys | 2 shop bays, one door | Same shopfront as next door in another brick | I |
| `way/814049075` | 35 Lansdowne St; generic limestone, 3 storeys | Shop bays below, **Gothic lancets above** | A chapel window on a club street | A8, I |
| `way/814049072` | 15-27 Lansdowne St; generic "concrete", 3 storeys; built 2008-09 on a taxi garage's site (READ) | 19 shop bays, one door, one flat canopy the full 54 m, painted windows | Published as a brick street front with corrugated metal sides and coloured accent panels; has neither. One door for a venue | A9, H |
| `way/814049074` | 9 Lansdowne St; generic brick, 4 storeys (height 15.3 m, OSM) | 8 shop bays, one door; west side on the alley has the same windows as the front | Rods above the eave; no fire door or vent on the alley side | J |
| `way/29715163` | 7-11 Lansdowne St; generic brick, 4 storeys (height 15.3 m, OSM), corner of Ipswich St | 16 shop bays and the corner, sash above | Long glass base wraps the corner with one door | J |
| `way/814982634` | No name, 2 levels (OSM); probably what is left of the Fenway Garage of 1913 (ESTIMATE from place and height) | Shopfront on Ipswich St and on the 43 m side facing the ballpark | Shop glass on a service gap; torn south corner (D7) | N3 |
| `way/29744570` | No name, 2 levels (OSM), between Brookline Ave and Jersey St; probably 78-88 Brookline Ave / 19-23 Jersey St (ESTIMATE) | Shopfront on two streets, canopy, one door | 36 m of shop glass facing Gate A with no door in it | N2 |
| `way/29576125` | Demeter Lofts, 61 Brookline Ave; brick flats, 4 storeys, 70 units, 1899 (READ, apartments.com excerpt) | 1,434 triangles of stone sills and heads, one small canopied door, raised granite base | Triple ground windows with every head drawn twice; no intercom, lamp, gutter or areaway; the entrance is lost in 36 m | M |
| `way/327674129` | Restaurant, 51 Brookline Ave; generic buff, 3 storeys, free-standing | Shopfront on the street, windows on all four sides | Corner pilasters hang over the corner; sides and back as smart as the front | N1 |
| `way/29553902` | 62 Brookline Ave, corner of Lansdowne; generic buff, 2 storeys; once a Ford dealership (READ, casknflagon.com/about) | Showroom-type glass base, rounded corner in facets | Two stone pilasters on every 2-3 m facet: the corner is a stack of posts with slits of glass | A10, L |

### Against the definition of done (my own marks)

0 = missing or model-like, 1 = thin, 2 = convincing. "?" = that side was not photographed; look before you score.
No building passes today.

| Building | Windows | Entrance | Wall | Top | Services | Sides, rear | Itself | Night |
|---|---|---|---|---|---|---|---|---|
| Ballpark | 0 | 0 | 1 | 0 | 0 | 0 | 1 | 0 |
| Music Hall | 0 | 0 | 1 | 1 | 0 | 1 | 0 | 0 |
| Garage | 1 | 0 | 1 | 0 | 0 | ? | 0 | 0 |
| 45 | 1 | 0 | 1 | 1 | 0 | ? | 0 | 1 |
| 41 | 1 | 0 | 1 | 1 | 0 | ? | 0 | 1 |
| 35 | 0 | 0 | 0 | 1 | 0 | ? | 0 | 1 |
| 15-27 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 1 |
| 9 | 1 | 0 | 1 | 1 | 0 | 0 | 0 | 1 |
| 7-11 | 1 | 0 | 1 | 1 | 0 | ? | 0 | 1 |
| 814982634 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 1 |
| 29744570 | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 1 |
| Demeter | 1 | 1 | 1 | 1 | 0 | ? | 0 | 1 |
| 51 | 1 | 0 | 1 | 1 | 0 | 0 | 0 | 1 |
| 62 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 |

## 2. Prioritised work list

Close budget: **ballpark 43,500 (B 11,000, C 10,500, D 6,000, E 5,500, F 10,500); Music Hall G 7,500; 15-27 H 4,500;
45, 41 and 35 I 4,600; 9 and 7-11 J 6,600; garage K 2,500; 62 Brookline L 3,500; Demeter M 3,300; the last
three N 4,000 = 80,000.** Main mesh: about +750 net in all (limit about 1,000). Moving and replacing pieces
(section 3) can take detail from 24,484 to about 2,000. That leaves ample room to put the arch rings, pilasters,
cornices and gate frames of B-E on detail, about 7,000, so the streets still read from across the road.
The close budgets include the pieces that move over from detail.
No 25 m cell comes near 40,000: the densest is Gate A, about 10,000.

Do A first, then B, F, C, H and I (the most walked), G, D, L, J, E, K, M, N.

### A. Wrong things first (main mesh)

**A1. Give each ballpark street its own wall.** In `landmark_ballpark`, step 3: stop looping
`B_BRICK_GROUND, B_BRICK, B_BRICK` over o13-o22 and drop the `lmb_windows` call. Emit `wall_brick` from -0.2
to 11.5 with openings recessed 0.25 m, laid out as in B-E, and dark panels (`glass_dark`) in the openings.
Call `light_windows` on the glazed ones and on the gates. Take o13 out of the Lansdowne louvre treatment: it is the
Smith Building's side (READ [N]). mesh about +380, detail -10,500.

**A2. The speckled patches on the upper deck.** Four calls in step 5 draw `facade` walls without a uv:
`mesh.wall(facade, bc, ba, H, H + 0.4)`, the two end walls `back[j], rear[j]`, and the wall behind the roof box
seats. `Mesh.face` then writes uv (0.5, 0.5); with 62 bands v = 0.5 is exactly the edge between bands 30 and 31, and
the atlas shader picks one or the other pixel by pixel. All 72 such triangles in the campus glb lie inside
this building's footprint, y 11.5 to 24.7 (READ, counted). Give them `B_WEST_3` with `BLANK_U`, or `wall_metal`. 0 triangles.

**A3. Green, not grey.** The rooftop storeys over Jersey and Van Ness are "clad in green metal panels" (READ [N]);
later additions are "painted green to match the interior" (READ, ballparks.substack.com, "Analyzing the
Renovations that Saved Fenway Park"). Today they are pale grey `B_WEST_3` and the Lansdowne steel is dark
grey (62,66,72). Add `fenway_green_metal` about (62,86,68) and `fenway_green_steel` about (44,64,52). Shades are an
ESTIMATE: in the family of the wall's `roof_green` (96,122,74) and `seat_green` (34,88,60), dulled by weather. Lay
the glass bays as strips with narrow mullions ("long glass bays with narrow mullions", [N]). 0 triangles.

**A4. The bowl from the field.** From the mound the stands are bare grey steps, because only the flat treads are
green and nobody at 1.7 m sees them. Paint the terrace risers `seat_green`, except the cross-aisle
(row `CROSS`): the riser wall in the `STEPS` loop. 0 triangles.

**A5. Gate D ramp and elevator tower**, on o17, u 3 to 30. "Large, steel-framed, switchback egress ramp ...
from street level to the back of the grandstand"; at its east end "a square, brick elevator tower rises two
stories above the ramp" (READ [N]). OSM maps the same switchback in that strip, 1 to 7 m from the wall:
(789,-478.5)-(763.4,-480.6)-(764.7,-485)-(790.3,-482.3) (READ, `ground.json` paths 193-195). Two flights 2.4 m
wide, landings at 3.0 and 6.2 m, steel stringers, round posts; tower 3.4 m square to y 13, `wall_brick`, at u 31.
Heights ESTIMATE. mesh about +170. **Check first:** `roadnet.json` has walk edges on that switchback (nodes
1099-1106), so walkers might pass through a solid ramp. Either record only its posts as solid and keep 2.3 m
clear under it, or report that the edges must go. If neither works, build the tower alone.

**A6. Garage: two storeys.** Top deck open, parapet about 6.6 m (two decks of 3.2 m; ESTIMATE; "two-story" READ). MLB's
guide says a lorry stands on the roof (READ), so the roof is a parking deck, not a roof with plant: drop
`blk_vent`, add 2.5 m bay lines and a stair head. Pin it with `HEIGHT_OVERRIDES` and say so to the
integrator. This opens the sky over the street and lets the light towers and overhang show, so check
`tools/test_*` after it. mesh about -30. A new block was approved for this site and could start in 2026
(CBS Boston, 4 June 2025, READ); whether it has is NOT RESOLVED. Keep the garage.

**A7. Music Hall: stop calling it a shop row.** It needs its own function in your module (`LANDMARKS` +
`LANDMARK_FN`, two outside lines). See G. mesh about +100.

**A8. 35 Lansdowne: plain windows.** `STYLE_BY_ID["way/814049075"] = "brick"` (one outside line). If it must
differ from 45, vary the brick tint, not the window shape.

**A9. 15-27 Lansdowne: brick front, metal sides.** Street front `wall_brick`; e8, the rear and the return above
its neighbours in corrugated metal (`wall_metal`). See H. mesh about 0.

**A10. 62 Brookline: one round corner.** Leave out the pilasters on facets shorter than 3.5 m (e2-e7) except
at the two ends of the curve, and run the glass and sign band round. The pilasters come from
`blk_shopfront`, so either ask `generic_walls` for a "short facet" rule or build this base yourself. mesh -60.

**A11. Night on the ballpark streets.** Nothing on the brick is ever lit. Gates and Smith Building glass: lit.
Second-storey grandstand bays: dim warm light from the concourse. Lansdowne louvres: stay dark.

### B. Ballpark, Gate A on Jersey St (o16, u 22-64): 11,000 close

The one front everybody knows. All of it READ [N] unless marked; all metres ESTIMATE.
- **Eleven segmental brick arches** in 3-5-3, each 3.0 m clear, springing 3.0, crown 3.6; a header course ring
  0.23 wide, 0.04 proud; stone keystone 0.25 x 0.35. Kit `arch(kind="segmental")`. Ring and keystone on
  detail. (about 2,000)
- **Gates in every arch**: "paired gates with heavy metal grilles" originally; today's leaves NOT RESOLVED. Build paired
  iron leaves 1.4 x 2.7 m, bars at 0.12, one mid rail, one pull each. One pair stands open 0.25 m, in the
  recess. Above the leaves a wood transom with a plain square-and-diagonal tracery in the central and east arches and
  solid wood panels in the three west arches. (about 4,200)
- **A bronze wall light between each two openings** (ten): box lantern 0.18 x 0.18 x 0.45 on a bracket, 0.25 proud, at
  2.5 m; lit after dark. Shape ESTIMATE. (about 700)
- **Central pavilion**, 0.25 m forward: panelled pilasters 0.9 wide at the ends and between bays; at eye level on
  each a blind brick panel 0.6 x 0.9 with a small pedimented brick surround; a blank bronze plate on the two end
  ones. Paired 3-over-1 windows over the arches (y 4.3-5.5), raised brick panels above them; tripartite
  second-storey windows, 6/1 between two 4/1, flat arches, y 6.2-8.4. Frieze y 8.8-9.7: stucco with brick
  diamonds, corner blocks with one stucco diamond. Stepped parapet with a stepped pediment, stucco field left
  BLANK (the real one carries letters and a date), two pedestals; coping to 12.6 at the centre. (about 2,700)
- **Side pavilions**: shallow pilasters 0.6 wide, 0.1 proud; paired 6/1 windows in segmental arches with a brick
  mullion; stepped courses, brick dentils, parapet, concrete coping at 11.5. West one: a narrow diamond band
  above the first storey. East one: paired 3/1 windows there. (about 1,400)
- Collision stays as it is: the pavilion's 0.25 m is inside the padding only if you set the side walls back
  instead of the centre forward. Do that.

### C. Ballpark, the John B. Smith Building (o13, o14, o15, o16 u 0-22): 10,500 close

A separate two-storey building of 1914 on the ballpark's corner, 64-78 Brookline Ave: concrete frame, red
pressed brick, cast stone (READ [N], as is all below; metres ESTIMATE within the present 11.5 m).
- **Arcade**: brick piers on a tall granite plinth (0.9 m) carry stilted segmental arches of cast stone, crown
  4.4. 8 bays on Lansdowne (4.8 m), 4 on Brookline (8.7 m) and one on the canted corner, 4 on Jersey (5.5 m).
  Third bay on Lansdowne and the east bay on Jersey are square-headed. Filled with folding glass doors in
  aluminium frames under a multi-light arched transom. (about 4,200)
- **Two eastern Lansdowne bays (u 0-9.6 of o13)** are plain, no cast stone: bay 1 is set back at an angle with
  paired mahogany doors with many small lights above (the old car lift), bay 2 has plain pedestrian doors
  and a triple window over. (about 700)
- **Jersey bay 4**: paired mahogany doors, two transoms, arched cast-stone pediment. (about 400)
- **Three pedestrian doors on Brookline**: square-arched surrounds, moulded cast-stone panels above, each in a
  shallow projecting pavilion. (about 900)
- **Second storey**: moulded sill course at 5.3; windows in threes over each arch, 8/12 sash (12/18 on
  Brookline), y 5.6-8.2; flush stone belt between them; simple cornice at 8.7. Pier capitals = shallow
  bracketed panel with one plain square block. (about 3,200)
- **Parapet** with cast-stone coping, low arched pediments, stepped corners, to 11.5. (about 800)
- A narrow areaway in front of the first two Jersey bays: it is outside the wall and would need a solid;
  build only a flush grating 0.3 m deep. (about 300)

### D. Ballpark, Jersey St grandstand (o16 u 64-124) and corner: 6,000 close

READ [N]; metres ESTIMATE. Tall first storey to 6.2, concrete sill course, open second storey to 9.6, brick
dentils, parapet, concrete coping at 11.5. Eight bays between brick pilasters 0.8 wide, 0.12 proud.
- **Second storey**: each bay split in three by two pilasters splayed at the top, soldier course over. The openings
  are open: recess 0.3, dark, with a ball-and-pipe railing (balls at each post, pipes at 0.5 and 1.05 m) and iron
  mesh, and a rolled blank shade at the head. Bay 1 is glazed. (about 2,600)
- **Bays 2 and 7: three gates each**, 2.2 x 2.9 m. Gate type NOT RESOLVED: use roll-up steel shutters, one of
  each three half up, with guides and a hood. (about 1,500)
- **Bay 1**: the old office door, wood with a transom in a flat-arched opening, shallow brick surround, brick
  panel over. (about 350)
- **Bays 4 and 5**: narrow louvred windows set high, y 4.2-5.6. (about 450)
- Services at sidewalk level, one of each: hose connection, wall lights at 3 m each second pilaster, a
  downspout at each end, two blank poster frames 1.2 x 1.8 m. ESTIMATE, generic. (about 1,100)

### E. Ballpark, Van Ness St (o17-o22): 5,500 close

- **o17, 67 m, the 1912 wall: eleven bays** (READ), three of them narrow (4.2 m) and eight of 6.8 (ESTIMATE); bays
  hidden by the ramp are bricked in (READ). First storey: industrial aluminium windows under flat brick arches.
  Second: as D, pilasters not splayed. Parapet 0.5 higher over the narrow bays and over bays 4-6. (about 2,000)
- **o19 u 0-49: five narrower bays, three storeys** (READ), hopper windows set high, wide pilasters, stone
  coping (the 2005 block, READ). (about 1,300)
- **o19 u 49-110: one storey only** (READ): brick to 4.8 with clerestory windows and three oversized doors; above it
  the back of the stand in green ribbed metal, in the same plane (ESTIMATE, so nothing moves). (about 900)
- **o19 u 110-120.8: two big overhead loading doors**, 4.2 x 4.4 m, slats, guides, hood, two bollards within 0.3 m
  of the wall (READ doors, ESTIMATE sizes). (about 700)
- **o20-o22**: plain brick, one personnel door, one light, one meter group. (about 600)

### F. Ballpark, Lansdowne St wall, overhang, field side: 10,500 close

"Almost no articulation"; "the only ornament on the brick wall is two rows of burnt headers" (READ [N]).
**So do not decorate it. It needs steel and plant, not trim.**
- **F1 Louvres.** Today 1.0 m louvres every 1.65 m with pale stone frames run the whole street. [N]: only the tall east part
  is "broken up by large louvered openings"; the louvres are steel. Keep them on o4 (and o7's first half), as
  real openings 2.4 x 3.0 m, two in each 6.6 m, blades at 0.15, no stone. Elsewhere blank brick, two dark header rows at
  y 3.4 and 3.7 (paint-thin, 0.01 proud). (about 1,800; takes about 2,900 off detail)
- **F2 Stepped wall top.** Brick to about 9.5 m at the bleachers (o4), about 3.4 m at the start of o7, then rising
  westward in steps of 0.6 m, and high again at o11 (READ: steps down "approximately twenty feet", then steps up).
  Steps ESTIMATE. mesh.
- **F3 The cantilever.** Under y 8.0 along o9: a steel bracket at each 6.6 m post from the wall (y 6.0) to the slab edge
  (a triangle of I-sections 0.2 deep), edge channel, purlins at 1.1 m, and a drip edge. Over 2.2 m, so free of
  the 0.3 m rule. 13 brackets. (about 2,600)
- **F4 Stanchions.** Two "heavy light stanchions placed in the sidewalk", their bases "wrapped in metal panels"
  (READ). Leave the mast; add a panelled casing 1.0 m square to y 3.2, inside the 1.0 m square already
  solid, with seams, a base angle and a cap; above it, flat bracing on the mast's faces (it is a solid 0.9 m
  box) and a caged ladder from 3.5 m. (about 1,300)
- **F5 Gates C and E.** Both open on Lansdowne (READ). Positions NOT RESOLVED: Gate C on o4 near u 24, Gate E on o11
  near u 9 (ESTIMATE from "bleachers" and "west end"). Each: two roll-up gates 2.4 x 2.8 m, hood, blank panel
  over, a caged light. (about 1,100)
- **F6 The bar under the bleachers** (READ: a former batting cage with "a metal and glass overhead door"; its
  street door NOT RESOLVED). One plain glazed door with a small blank blade sign on o7. (about 400)
- **F7 Under-deck lamps** each 6.6 m, conduit, two downspouts from the overhang. ESTIMATE. (about 700)
- **F8 Field side.** Steel **ladder** on the left-field wall "near the upper-left corner of the scoreboard",
  from thirteen feet up (4.0 m) to the top (READ [N]): at x 825.0, y 4.0-11.5, 0.45 wide, rungs at 0.3. Vertical
  panel seams at 1.2 m. **Scoreboard**: metal-clad, a door in its face "toward the west end" (READ); frame, rows of blank
  number plates 0.35 m square, no letters, no flags. Service door in the stand: overhead door with grille (READ).
  Rail on the wall seats. Padding seams on the low wall. (about 2,600)

### G. Music Hall (2 Lansdowne): 7,500 close

READ: "a brick facade, LED video displays, static signs, and a marquee" (digitalmusicnews.com); four levels,
floor, mezzanine, loge, balcony (BPDA memo, 15 Aug 2019,
https://www.bostonplans.org/getattachment/49c1947c-58e3-4c60-b818-eae0f37c1c5b); widened sidewalks and an
enhanced plaza at the Lansdowne / Ipswich corner (same); an open roof deck looking on Lansdowne St
(boston.com); solar panels (Gilbane). Amount of glass, height, door places: NOT RESOLVED. Dimensions ESTIMATE.
- **Main entrance at the corner**, e4 u 0-22 and e3: glazed lobby 5.2 m high in dark aluminium, mullions at 1.5 m,
  eight glass double doors in two banks with pulls, push bars, thresholds and floor springs. (about 2,600)
- **Marquee** over it: steel box 16 x 1.0 m, 2.4 m deep, underside at 3.7, blank pale panels on three sides, soffit lamp
  grid at 0.6 m, hung on rods. mesh 40. (about 900)
- **Two blank screens** in thin frames, 4 x 7 m, on e4 above the lobby and on e3. Dark by day, plain soft glow at night,
  no picture. (about 200)
- **The rest of e4** (u 22-112): large plain brick panels with a vertical joint each 7.5 m, a soldier course at each
  floor, a few tall windows on levels 2-3 over the lobby end, solid towards the stage. Four pairs of exit doors with panic bars and
  lights, one louvre field 3 x 2.4. (about 2,000)
- **e2, Ipswich St**: same brick; stage loading: two overhead doors 3.6 x 4.2 with dock bumpers, a personnel door
  (ESTIMATE: the side away from the entrance). (about 1,000)
- **Roof deck** over e4 u 0-30: glass rail behind the parapet, lamps on posts. mesh 60. (about 800)

### H. 15-27 Lansdowne: 4,500 close

READ: "three-story building with corrugated metal siding and colored accent panels, with the Lansdowne Street
facade clad in brick" (Suffolk, https://www.suffolk.com/?p=1249, search excerpt; the site refused the page). Opened 2009.
Openings NOT RESOLVED; what follows is generic for a purpose-built hall.
- Front e7 in five parts of 10.9 m, brick piers 0.9 wide, 0.1 proud. Ground storey: two entrance bays with a bank of
  four solid steel double doors each, two glazed bays, one roll-up for stage loading (3.4 x 3.6). (about 1,900)
- Break the single 54 m canopy: one 9 m marquee box with blank panels over the entrance bays, nothing elsewhere.
  Soffit lamps. (about 500)
- Above: paired steel windows in three bays only, the other two plain brick with a panel of soldier courses. (about 800)
- e8 on the alley: corrugated siding (ribs 0.03 deep at 0.15, close to y 5; the shader's ribbed kind above), four
  accent panels in muted ochre, rust and grey-blue, 1.2 x 2.4 (colours ESTIMATE), two exit doors with lights, gas meter,
  conduit. (about 1,300)

### I. 45, 41 and 35 Lansdowne: 4,600 close (1,900 / 1,000 / 1,700)

Architecture NOT RESOLVED. READ: garages were "the predominant use" here in the 1910s-20s and liquor companies
took them over by the 1930s ([N]); "the industrial feel of the Park is an important part of the context"
(Boston Preservation Alliance letter on the hall, 25 Mar 2019). So: brick garage or warehouse turned club, each different:
- **45** (18.5 m): replace four of six glass bays. Two solid double doors with a blank panel over, one former
  vehicle opening infilled with small-pane steel sash above a brick sill, one roll-up, two glazed. Gooseneck lamps
  over a blank board. Sash upstairs stays.
- **41** (7.6 m): one wide opening with a roll-up beside a single door; blank projecting blade 0.6 x 2.0 at y 3.4.
- **35** (16.5 m): three bays of steel industrial windows (after A8); two door bays, one glazed; small flat canopy on
  rods, 4 m.
Common services, a few each: standpipe connection, blank menu or poster case, door light, conduit,
hatch in the sidewalk line, one downspout at a party wall, rope-rail stubs folded against the wall.

### J. 9 and 7-11 Lansdowne: 6,600 close (2,400 / 4,200)

NOT RESOLVED. Four-storey brick loft type. Three or four storefronts instead of one, each with its own door
recessed 0.3 m, bulkhead and transom; one freight door 2.6 x 3.0 on 9; the corner entrance of 7-11 on e2-e3.
Upstairs: sash frames in place of bare paint to the second storey, sills and heads moved to close. Alley side of 9
(e0): two fire doors, vents, pipes, bricked-up windows (4), meter group; a fire escape with drop ladder above 3 m
(generic for the type; about 900). 7-11 has a street address range of three numbers, so three shop fronts is a fair
guess (ESTIMATE).

### K. Garage: 2,500 close

After A6. Real openings: spandrel top and soffit as solid pieces 0.3 deep, three-pipe rail behind each, on the
street front only (about 900). **Vehicle entry** in two of the 6 m bays near u 60: 3.0 m lanes, clearance bar on
chains, plain "height" number at most, barrier arm and ticket post inside the line, two bollards, roll-up hood
(about 700). A glazed stair door at u 3 with a light (200). Tube lights under each deck (night), drain pipes, one
exhaust louvre, corner guards, tyre-high scuff band (700). Which bay cars use is NOT RESOLVED.

### L. 62 Brookline Ave: 3,500 close

Showroom of a former Ford dealer (READ), storeys and material NOT RESOLVED. After A10: large plate-glass
bays with thin mullions and a band of small transom lights, low granite bulkhead; doors: one on the round corner,
two on e8, one on e1; retractable canvas awnings (blank) on e8, 1.2 m, above 2.3 m; blank sign band with
gooseneck lamps; coping with joints; kitchen vent, gas meter and a rear door on e9 beside the garage.

### M. Demeter Lofts: 3,300 close

READ only 1899, brick, 4 storeys, 70 units. Move its 1,434 stone triangles to close (section 3), then: a proper
entrance on e1 (stone surround, double glazed door, transom, two lamps, intercom panel, mailbox slot, two steps
inside the wall line), sash frames on the two lower storeys, a stone string course over the ground storey, brick
dentil course and coping, areaway gratings, downspouts at e0 and e2, window air units in 4 of the upper windows, a
second door on e0. Fix D3 first.

### N. The small ones: 4,000 close

- **N1 51 Brookline (1,000):** one storefront with recessed door, blank sign box, menu case; bring the corner
  pilasters inside the corner; sides: two high windows, exhaust duct with fan up e3, gas meter, back door with a light.
- **N2 29744570 (2,200):** four shop units on Jersey St (e2) and four on Brookline (e8), each with its own door, awning or
  blank sign of a different width, roll-shutter boxes over two; a service door on e0. It faces Gate A across
  the street, so it is much seen. All generic.
- **N3 814982634 (800):** as the surviving garage: replace shop glass on e3 (43 m, facing the ballpark) by brick with steel sash
  high up and one overhead door 3.6 x 3.8; on e0 one vehicle door and one personnel door. Fix D7.

## 3. From mesh.detail to mesh.close

Rough counts. Today's detail is 24,484, and nearly all of it is on this list. Move what is under about 0.15 m;
keep on detail whatever draws the outline of an opening from across the street.

| Piece | Function | Triangles |
|---|---|---|
| Painted-window frames, heads and sills on the ballpark | `lmb_windows(mesh.detail, fen_recs, ...)` in `landmark_ballpark` | 10,500: **remove** with A1 |
| Stone frames round the Lansdowne louvres | `wl.frame` in `_ballpark_lansdowne_walls.base` | about 2,900: remove (F1) |
| Stone sills and heads | `blk_facade` windows: Demeter 1,434, Music Hall 840, 7-11 624, 45 240, 9 234, 29744570 170, 35 120, 814982634 70 | 3,700 |
| Concrete sills and heads | the buff buildings 41, 51, 62, 15-27 (`trim_concrete`) | 330 |
| Shopfront mullions and rails | `blk_shopfront` (`blk_frame`): Music Hall 1,044, 7-11 738, 62 678, 15-27 672, 29744570 522, 9 408, 814982634 390, 51 300, 45 192, 35 168, 41 114 | 5,200: keep the bulkhead and head rail on detail (about 1,000), move the rest |
| Roof vents and vent caps | `blk_roof` (`blk_vent`) | 1,000: too small beyond 50 m |
| Canopy rods, rail iron | `blk_canopy`, `blk_iron` | 250 |

Shared functions belong to `generic_walls` / `generic_roofs`: ask them to do the move, or use the kit's
`demote(mesh, ctx, test)` on your buildings only.

## 4. Defects in what is built now

Every camera line: `?view=street&` + the text, `&hour=13` unless given; eye 1.7.

- **D1 Speckled noise on the upper deck ends and roof seats.** Cause found: A2.
  `lng=-71.0964873&lat=42.3458540&yaw=80.1&eye=1.7&pitch=12.0`
- **D2 Unbroken office wall where the gates are.**
  `lng=-71.0986898&lat=42.3462227&yaw=-54.5&eye=1.7&pitch=14.0`
- **D3 Heads and sills drawn twice.** Modelled stone does not coincide with the painted stone behind it; upper sills are
  thin bars standing past the painted ones. Ballpark (goes with A1) and Demeter.
  `lng=-71.0985316&lat=42.3461867&yaw=-110.6&eye=1.7&pitch=6.7` and `lng=-71.0989454&lat=42.3468343&yaw=-12.8&eye=1.7&pitch=10.8`
- **D4 Overhang without structure, stanchion without a base, ad panels on hair-thin posts.**
  `lng=-71.0972174&lat=42.3472300&yaw=-124.8&eye=1.7&pitch=12.7`
- **D5 White rods above the eave at party walls** (about x 924, 940.6 and 1025.5; cause not traced).
  `lng=-71.0963656&lat=42.3471311&yaw=-54.2&eye=1.7&pitch=9.9` and `lng=-71.0946984&lat=42.3471131&yaw=46.2&eye=1.7&pitch=17.2`
- **D6 Rounded corner of 62 Brookline is all pilasters.**
  `lng=-71.0983978&lat=42.3472030&yaw=-63.4&eye=1.7&pitch=7.3`
- **D7 Torn corner on 814982634** at (974.1,-424.7): slivers of sign band and bulkhead show between two corner
  pilasters, with a dashed z-fighting line.
  `lng=-71.0956719&lat=42.3461148&yaw=23.0&eye=1.7&pitch=5.7`
- **D8 Every ballpark street wall is black after dark**; the garage too.
  `lng=-71.0986898&lat=42.3462227&yaw=-54.5&eye=1.7&pitch=14.0&hour=21` and
  `lng=-71.0973026&lat=42.3471401&yaw=-41.6&eye=1.7&pitch=13.4&hour=21`
- **D9 Lit plates cover their mullions**: the corner bay of the Music Hall becomes one blank slab 7 m wide; some
  facets of 62 Brookline as well.
  `lng=-71.0945281&lat=42.3472480&yaw=139.9&eye=1.7&pitch=9.8&hour=21`
- **D10 Office windows run into the inner corner** at jog o18 on Van Ness.
  `lng=-71.0975824&lat=42.3457011&yaw=-57.4&eye=1.7&pitch=10.1`
- **D11 Fine moire low on long shopfronts**, seen by day.
  `lng=-71.0957936&lat=42.3472210&yaw=-42.3&eye=1.7&pitch=7.7`
- **D12 The bowl is grey from the field** (A4), and the scoreboard is one black rectangle.
  `lng=-71.0971565&lat=42.3465825&yaw=129.8&eye=1.7&pitch=5.3` and `lng=-71.0973390&lat=42.3468520&yaw=0.0&eye=1.7&pitch=8.2`
- **D13 Corner pilasters overhang** on 51 Brookline.
  `lng=-71.0984829&lat=42.3471761&yaw=35.5&eye=1.7&pitch=14.0`
- **Seen once, not repeated:** in the first of three runs the ballpark grass was missing and the pale map pitch showed
  instead; the same camera drew it correctly twice after. Possibly the culling had not settled after a jump. Cause
  not found.

I did not photograph the turnpike side (rears of the garage, 45 to 7-11), the rear of Demeter, or the top view.

## 5. Unresolved, and what to do instead

| Question | Use instead |
|---|---|
| Fronts of 9, 7-11, 35, 41, 45 Lansdowne (openings, colour) | Brick garage or loft turned club, as in I and J; blank signs |
| Openings of 15-27 | Generic hall front, as in H; only brick front, corrugated sides and accent panels are sourced |
| Music Hall: share of glass, height, door positions, size of screens | G; keep the present height (11.3 m eave). Four levels suggest it is really taller; do not change it without a source |
| Garage: 2 storeys (City) against 4 built; which bay cars use; still standing in Dec 2026? | Two storeys; entry near u 60; keep it standing |
| Exact bay widths on Jersey and Van Ness; where the Smith Building ends on Jersey St | The splits given under Coordinates |
| Present gate leaves at A, B, C, D, E | Paired iron grilles at A; roll-up shutters elsewhere |
| Positions of Gates C and E and of the bar's street door | As in F5, F6 |
| Shade of the green steel | A3 |
| Scoreboard size and its row layout | Keep the present 16 x 6 m; blank plates |
| 62 Brookline: material, storeys; 29744570: anything; 814982634: that it is the garage remnant | L, N2, N3, all generic |
| Demeter: entrance form, trim | Plain 1890s brick flats, as in M |

Do not invent murals, statues' faces, retired numbers, flags or team signs. (Two statues stand on Van Ness St outside
Gate B, READ [N]; if props wants them they are plain figures on a plinth, not this area's work.)

## 6. Pieces the kit does not have

The draft kit (`wt/kit/tools/closeup/kit.py`, still growing, 2,865 lines when I last looked) already has `arch`
(with "segmental"), `keystone`, `steel_sash`, `hung`, `fixed`, `storefront`, `louvre`, `door`, `push_bar`, `pull`,
`pilaster`, `dentils`, `panel`, `sweep`, `coping`, `railing`, `pipe_rail`, `areaway`, `awning`, `gooseneck`, `lantern`,
`wall_pack`, `glow`, `sign_panel`, `blade_sign`, `ladder(cage=True)`, `sprinkler_connection`, `gas_meter`,
`electric_meter`, `conduit`, `downspout`, `camera`, `intercom`, `ac_unit`, `duct`, `demote`. Missing, and
wanted here more than once:

1. Roll-up door: slats at 0.08, side guides 0.1, hood 0.35, bottom bar, `up=0..1`; 2.2 x 2.9 to 4.2 x 4.4 m.
2. Steel bracket: triangle of I-sections from a wall, 2-4 m reach.
3. Marquee box: blank panels on three sides, soffit lamp grid, tie rods; 4 to 16 m long, 1-2.4 m deep.
4. Iron gate pair: bars at 0.12, mid rail, ajar angle; 1.4 x 2.7 m a leaf.
5. Corrugated siding: ribs 0.03 deep at 0.15.
6. Ball-and-pipe railing with wire mesh panels, 1.05 m high.
7. Vehicle entry: clearance bar on chains, barrier arm, ticket post, bollards; 3.0 m lane.
8. Glass double door bank: 2 to 4 pairs in one frame with floor springs.

If they do not come, write them in your module and say so.

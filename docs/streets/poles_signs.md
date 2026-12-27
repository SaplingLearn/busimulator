# Everything on a pole: street lamps, signals, signs, meters, utility and trolley poles

Study for the street rebuild. Read on 2026-12-22 against branch realism/streets at 9fd0854. Nothing in the
source was changed, built, served or tested.

How each fact is known: READ (a document or city record says so), LOOK (seen in an openly published photo, with
its date), MAP (OpenStreetMap nodes, extract of 2026-06-01), ESTIMATE. NOT RESOLVED is listed at the end.
All hex colours are ESTIMATE by eye (the documents give only "black enamel", "aluminum color" and so on).

Places: x east, z south, in the model's world metres. `s` is the distance along the Green Line from the Kenmore
portal, growing west. N / S is the side of the tracks.

| s | x, z | near | s | x, z | near |
|---|---|---|---|---|---|
| 175 | 577, 81 | Blandford | 1053 | -290, -60 | BU Bridge / Essex |
| 201 | 551, 77 | Silber | 1430 | -662, -121 | St Paul / Buick |
| 449 | 306, 37 | Granby | 1661 | -890, -158 | Pleasant / Agganis |
| 543 | 213, 22 | Cummington | 1894 | -1120, -195 | Babcock |
| 676 | 82, 1 | St Mary's | 2098 | -1321, -228 | Alcorn / Naples |
| 931 | -169, -41 | Carlton / University Rd | 2219 | -1436, -223 | Packard's Corner |

## 0. The five things that matter most

1. **The Comm Ave lamp has the wrong shape and is about 1.5 m too tall west of Kenmore.** The real one is a fluted black post with a
   STRAIGHT horizontal arm 7.57 m up, scrollwork under it, and a bell pendant hanging from the arm end. We draw a
   smooth thin pole with a curved arm, about 9.4 m to the tip.
2. **There is lamp data.** The city publishes every lamp position (public domain): 1,602 in our map, 185 along Comm Ave.
   `src/citylights-place.js:1` says there is none and places lamps by rule; 14 of them stand almost on the tracks.
3. **Signs are nearly absent.** The city lists 5,554 signs in the map (1,022 on 549 posts within 30 m of the Comm Ave
   tracks). We draw three plain plates: no STOP, DO NOT ENTER, ONE WAY, no-turn, bike, route or warning sign.
4. **Signal gear is unit boxes and all black.** Most Comm Ave mast arms are bare galvanised grey. Black round posts on
   black pyramid bases with push buttons stand at every crossing; we have neither base nor button.
5. **Side streets have other lamps and real timber poles with wires.** Hexagonal concrete posts, octagonal steel posts,
   acorns; timber poles on Ashford, Gardner, Malvern, Buswell and Mountfort. We scale the Comm Ave lamp to 0.8.

## 1. Parts

### 1.1 Street lamps

| Part | Size | Colour | Count, spacing, place | Source |
|---|---|---|---|---|
| **Comm Ave lamp, post** | 7.57 m (24 ft 10 in) from the ground to the ARM PIPE; 7.98 m (26 ft 2 in) to the finial tip. Shaft 0.19 m across, 12 flat flutes that stop 25 mm above the base, hardly tapered to the eye | gloss black enamel #15171A | the main lamp along the whole avenue, N and S | READ [L1] details L.2.2.3, L.2.2.4; type LOOK [P1] [P2] [P3] [P4]. That the 7.57 m size is used everywhere: ESTIMATE |
| smaller version | 6.35 m (20 ft 10 in) to the arm, 6.76 m overall | same | where it is used: NOT RESOLVED | READ [L1] L.2.2.1, L.2.2.2 |
| its base | two-piece fluted wrap, 0.73 m high, 0.46 m across, swelling like a bell; under it a plate 0.38 m square, 25 mm thick, 4 bolts | same, dusty at the foot | every such post | READ [L1]; LOOK [P3] [P5] |
| its arm | straight horizontal pipe 60 mm thick, 1.55 m (61 in) from post centre to pipe end (short version 1.24 m); scroll bracket under it about 0.66 m out and 0.41 m deep; two clamps with small hooks 0.69 m and a further 0.58 m lower | same | over the road; a second, lower sidewalk arm (0.81 m long at 4.62 m) is an option | READ [L1]; LOOK s669 [P6] |
| its lantern | bell pendant 0.56 m across, 0.80 m tall: small dome, ringed neck, flared shroud, rim band, shallow clear bowl; hangs under the arm end from a round clamp block, photocell cap on top | black; bowl clear, slightly milky #DDE3E6 | bowl bottom about 6.6 m above ground (worked out: 7.57 less the 0.80 lantern and the clamp) | READ [L1] (22 in x 31 7/16 in, 150 W LED); LOOK [P6] |
| finial | spear-shaped casting, about 0.4 m above the arm | black | every post | READ [L1] |
| banner pair | two 0.79 x 1.52 m banners (31 x 60 in, `refs/survey/lamp-banners.md`) on rods top and bottom | printed: `src/banner-art.js` | many posts, BOTH sides | READ [L1] (option); LOOK s669 S [P6], s1756 N [P7] |
| lamp on a cabinet | same post on a black steel box about 0.6 m square, 0.9 m tall, louvred panel | black | s97 S | LOOK 2026-11-20 [P8]; sizes ESTIMATE |
| **Comm Ave spacing** | S side: 18.7 / 21.9 / 24.7 / 30.9 / 37.0 m (10 / 25 / 50 / 75 / 90 %); N side: 17.3 / 20.7 / 23.1 / 28.9 / 36.6 m | | 96 S, 89 N over 2,264 m; about 22-23 m east of the bridge, about 30 m west; facing pairs west of about s1430, staggered in places further east; 17.2 m S and 18.4 m N of the line's centre | READ (positions) [D1] |
| **acorn lamp** | posts 3.47, 4.08 or 5.00 m; shaft 0.167 m, 12 flutes; base 0.73 m high, 0.46 m across; globe 0.89 m tall, rippled clear plastic, on a leafy cup, pointed cap. Twin version 0.71 m between globes | black; globe #E6E9E4 by day | platforms of BU East, BU Central and Amory: 15 at s462, 480, 511, 529, 704, 722, 755, 771, 1224-1257, 4-6 m from the line. Also Lansdowne (1063, 345) | READ sizes [L1]; READ positions [D1]; LOOK s455 [P9], s421 [P10], Lansdowne 2026-10-08 [P11] |
| acorn on a square pedestal | dark green fluted post on a ribbed square box about 0.5 m wide, 1.0 m tall | #1F4A40 | Van Ness (762, 530), Jersey (771, 521) | LOOK 2026-10-05 [P12]; sizes ESTIMATE |
| **concrete post** | hexagonal, 0.10 m across flats at the top, 0.12-0.17 m near the foot, posts of 14, 19, 24 or 29 ft (4.3, 5.8, 7.3, 8.8 m); aluminium arm 1.83 m long rising 5 degrees | exposed stone, speckled #8D8A83 with #5E5A54 and #B9B4AA; arm #A9ADB0 | Silber (569, 29), Deerfield (792, -40), Buswell (94, 293), Brookline Ave (618, 414), Hemenway (1467, 592) | READ [L1] L.3.2.1, L.3.3.1; LOOK 2025-11 to 2026-11 [P13] [P14] [P15] |
| flat LED head | 0.77 m long, 0.44 m wide, 0.20 m deep, round photocell cap | #9CA1A5 | on concrete posts and timber poles | READ [L1] L.3.1.1 |
| octagonal steel post | tapered, about 0.20 m across, on a flared octagonal foot about 0.5 m wide and 0.7 m tall; another on a louvred box foot | pale #D3D1D6 (779, -22); grey-brown #6E6A66 (494, -55) | Bay State Rd | LOOK 2025-10-01 [P16], 2026-11-12 [P17]; sizes ESTIMATE |
| Packard's Corner post | tall round post, two curved arms of unequal height, flat heads | cream #CFC8B4 | s2219 S | LOOK, uploaded 2026-06-05 [P18] |
| old-style gas type | slender dark post with an old lantern head; the gas post is 2.87 m (9 ft 5 in) | #26332F | Marlborough (1384, 30) for the post; 4 gas lamps at Jersey (753-762, 487-505) | READ height [L1]; LOOK 2026-09-29 [P19]; MAP |
| ballpark floodlight masts | not a street lamp; 7 masts | grey | 775,342 / 817,461 / 940,391 / 754,400 / 861,320 / 878,450 / 814,321 | MAP |
| light colour | from below the lit lens is a round field of small LED dots (s2093 S, [P45]), white to slightly warm in the photo. The only figure the city gives is 4000 K, and it is for another lantern type | neutral white, about #FFF1E0 | Comm Ave exact value: NOT RESOLVED | READ [L2]; LOOK |

Lamps by street, city list against ours (READ [D1]; a lamp counts for the nearest named street within 16 m; the city
list leaves out Brookline and Cambridge, so Babcock, Carlton and outer Beacon cannot be judged):

| Street | city | ours | | Street | city | ours |
|---|---|---|---|---|---|---|
| Commonwealth Ave, all parts | 315 | 231 | | Cummington Mall | 13 | 0 |
| Storrow Drive | 117 | 2 | | Bay State Rd | 36 | 33 |
| Massachusetts Turnpike | 69 | 3 | | Buswell St | 22 | 9 |
| Soldiers Field Rd | 49 | 0 | | Deerfield St | 13 | 5 |
| Harry Agganis Way | 38 | 14 | | Boylston St | 54 | 11 |
| BU Bridge | 14 (MAP 21) | 0 | | Park Drive | 30 | 0 |

### 1.2 Traffic signals

| Part | Size | Colour | Count, place | Source |
|---|---|---|---|---|
| vehicle head | three sections, 12 in (0.305 m) or 8 in (0.203 m) lenses, tunnel visors with a cut-away underside (full circles are not accepted), hinged doors. A 12 in head is about 1.07 m tall, 0.34 m wide (ESTIMATE) | gloss black #17181A, visors dull black inside; second option yellow #E3A81B with black doors | nearly all black on Comm Ave; one yellow at s175 S | READ [S1]; LOOK [P20] [P21] |
| back plate | rounded rectangle, 0.13 m (5 in) border on arms | black | seen on heads that hang on ARMS (s201, 669, 931, 1053, 1661); not seen on heads fixed to POSTS (s421, 455, 1684) | READ border [S2] page 58; LOOK 2023 [P20] [P6] [P22] [P23] [P10] [P24] |
| yellow edge | bright reflective band about 60-80 mm wide round the back plate | #F2D91A | s1661 (Pleasant / Agganis) both heads. Others: NOT RESOLVED | LOOK 2023 [P23] |
| green arrow head | straight-up green arrow in the bottom lens | arrow #9FF5E0 on black | s931, 1053, 1661 | LOOK 2023 [P25] [P22] [P23] |
| height on an arm | housing bottom 4.57 to 5.18 m (15 to 17 ft) above the road | | all arms | READ [S2] page 46 |
| **mast arm, grey kind** | round tapered pole, bolted round flange on a concrete footing, cap on top; round arm held by a bolted plate, rising slightly | bare galvanised #9FA5A9, dull patches #B7BBBD | s201, 449, 543, 562, 666-669, 925-931, 1427-1432, 1661-1670, 1894-1922 | LOOK 2023-2026 [P20] [P26] [P6] [P25] [P23] |
| **mast arm, black kind** | same form, heavier | #1A1D20 | BU Bridge / Essex s1035-1061; dark at Blandford s175 S | LOOK [P22] [P1] [P21] |
| signal post | steel pipe 0.114 m across; whole post 2.44, 2.74 or 3.05 m tall, 1.52 m for a button-only post | black #17191B | every signalled crossing | READ [S2] page 42 (city notes [S3] tell crews to follow the state base standard); LOOK |
| **its base** | tapered square box with sunk panels: 0.38 m square at the foot, 0.56 m tall, then a 0.10 m eight-sided collar with 4 cap nuts, on a concrete pad 0.51 m square | black, chipped edges with grey or rust | same. Older low round-shouldered base: 0.44 m wide, 0.30 m tall | READ [S2] pages 40-45; LOOK s1441, 206/43 [P27] |
| **pedestrian head** | at most 0.476 tall x 0.470 wide x 0.229 m deep, one square 16 in face, tunnel visor, folding side bracket 0.28 x 0.13 x 0.06 m | gloss black | bottom 2.13 to 3.05 m above the sidewalk; at least 0.15 m behind the kerb face | READ [S4] [S2] page 41 [S3] |
| its symbols | on the LEFT, one over the other: solid hand, solid walking person, 0.28 m tall x 0.18 m wide. On the RIGHT: two countdown digits 0.23 x 0.18 m | hand and digits orange #FF7A1A; person white #F3F6FF; off: near black | all | READ [S5] |
| **push button** | black round-cornered case about 0.10 x 0.15 m with a metal button about 50 mm, 1.0-1.1 m up, on the post or a short stub, facing the sidewalk | black, button #B9BDC0 | 136 of 152 tagged crossings have one | READ (faces the sidewalk) [S3]; MAP; size, height ESTIMATE from LOOK |
| button plate | 0.15 x 0.15 m mostly (171 of 186); also 0.15 x 0.30 and 0.30 x 0.30 m | white, black border, blank | 186 in the map; 85 on Comm Ave | READ [D2] |
| yellow plate on posts | about 0.25 x 0.35 m | #E5A823, blank | many posts, s421, 1293, 1663 | LOOK 2023; size ESTIMATE |
| **control cabinet** | sloped roof with an overhang and vents under its front edge, one full door, lever handle, concrete pad. State pad for a small box: 0.91 x 0.56 m, 0.46 m above ground. Cabinet about 0.8-1.1 m wide, 0.6 deep, 1.4-1.7 tall (ESTIMATE) | aluminium paint #A7ACAE | one per signalled junction. Seen at s676 N (grey, electric meter dial on its side) and s692 S | READ [S6] [S2] page 36; LOOK |
| small line-side box | about 0.45 x 0.8 m on two pipes, on a trolley pole | blue-green #6F9C9D | s1684 | LOOK 2023 [P24]; size ESTIMATE |

Junctions (READ [D3], checked against MAP): the city lists 35 signal records in the map. Cummington (201, 30) IS signalled;
the survey's guess that it is not was wrong, and our baked road data already has it.

### 1.3 Signs

Positions, types and sizes: READ, city sign list [D2] (public domain, updated 2026-12-20). Colours: LOOK in its photos.
"In the map" leaves out signs marked removed or proposed.

| Sign (what we may draw) | Width x height, m | Colours | In the map | Typical place |
|---|---|---|---|---|
| STOP, eight-sided, the word STOP | 0.61 x 0.61 (61); 0.76 x 0.76 (23) | red #B3202C, white rim and word | 87 | side street mouths, both alleys and garages |
| "all way" plate, blank | 0.46 x 0.15 | red | 26 | under STOP |
| DO NOT ENTER | 0.61 (79) or 0.76 (76) square | white square, red disc, white bar | 165 (43 on Comm Ave) | rail gaps, one-way ends, ramps |
| ONE WAY arrow | 0.76 x 0.30 or 0.91 x 0.30 | black, white arrow | 171 | above STOP or on the far kerb |
| no left turn | 0.61 square; 2 at 0.91 | white, black arrow, red ring and slash | 69 (32 on Comm Ave) | arms, posts, trolley poles |
| no left or U turn / no U turn | 0.61, 0.76, 0.91 | same | 18 / 20 | arms at Carlton, Bridge, Buick, Agganis, Babcock |
| lane arrows (turn only) | 0.76 x 0.76, 0.76 x 0.91 | white, black arrow | 56 | s915-957, 1072, 1130 |
| no turn on red, blank text | 0.61 square; 0.30 x 0.46 | white, black border | 82 | beside the heads |
| turning cars yield | 0.61 square, 0.76 square, 0.76 x 0.91 | amber-yellow #E9A823 upper half with a black arrow, white lower half with a small red triangle and black walker | 44 | arms |
| bikes stop here on red, blank | 0.61 x 0.91 | white, black arrow | 14 | s1293-2188, on posts beside the bike lane |
| bike lane, bike symbol | 0.61 x 0.46 | black upper panel with a white bike, white lower panel, blank | 31 (11 on Comm Ave) | lamp posts |
| yield, three-sided | 0.91 x 0.76 | white, wide red rim | 13 | ramps |
| walker warning, diamond | 0.61 (19), 0.76 (8), 0.91 (5) | fluorescent yellow-green #C8E31F, black figure; older ones plain yellow #E6D21E | 35 + 28 arrow plates 0.61 x 0.30 | crossings without signals; Lansdowne (1054, 330) |
| bike two-way warning, diamond | about 0.61 | yellow #F4B81C, black | few | Bay State Rd (779, -22) |
| speed limit | 0.61 x 0.76 (14); 0.61 x 1.22 | white, black border and numerals | 22 in the WHOLE map | Comm Ave (-175, -116), (-1310, -166) |
| US route shield | 0.61 square + direction 0.61 x 0.30 + arrow plate | white shield on black | 15 | s851 N, a stack of four [P28] |
| bus stop | 0.30 x 0.76 (30), 0.30 x 0.91 (11), rounded top | white middle, yellow #E8A92A head and foot, thin red band low down, blank | 45 (16 on Comm Ave) | stops |
| tow zone, no stopping | 0.30 x 0.46 | white, red band #C0303A on top, red text lines | 319 + 207 no-parking | everywhere |
| street cleaning | 0.30 x 0.46 | white, red ring symbol, red foot band | 50 on Comm Ave | lamp posts |
| metered parking | 0.30 x 0.46 | white, green #1E8A5A corner, lines and arrow | 103 of one code | blocks with meters |
| pay zone plate | 0.30 x 0.46 | black or dark blue top third, white below | 209 | same posts |
| **pay here plate** | 0.30 x 0.46 | blue #2A56A6, white down arrow | 214 plates at 170 places | directly above a pay machine |
| accessible parking | 0.30 x 0.46 | white, blue square with the wheelchair symbol | 15 | |
| **street name, on an arm** | up to 2.44 x 0.46, hangs BELOW the arm on two straps | green #0E7A5C, white rim, blank | 4 at full size, 26 smaller in the same code | s669, 1663 [P6] |
| street name, on a post | 0.91 x 0.15 (42), 0.91 x 0.30 (37), 0.76 x 0.15, 1.07 x 0.15 | same | 268 | corners, strapped by ONE END to the lamp or signal post |
| street name, Brookline side | cast plate with raised rim, white, on its own black post | white, black rim | St Mary's (44, 413) | LOOK 2023 [P29] |

Posts and fixing:

| Part | Size | Colour | Source |
|---|---|---|---|
| perforated square tube | 2 in (51 mm) square, 11 mm holes every 25 mm on all four faces, 3.0-3.6 m tall | galvanised #A3A8AA, holes dark | "new 2 in pole" READ in [D2] notes; LOOK [P5] [P13]; holes and height ESTIMATE |
| plain round pipe | about 60 mm | same | LOOK, Agganis Way 2026-08, Arundel 2026-05 |
| strapped to a lamp, signal, timber or trolley pole | two stainless bands 19 mm wide per plate, plate 30 mm off the post | bands #C4C8CA | LOOK, most signs on Comm Ave |
| plate | 2-3 mm aluminium, corners rounded about 38 mm, border line set in | back bare grey #8F9598 with bolt heads | LOOK; numbers ESTIMATE |
| lower edge | about 2.1-2.4 m above the sidewalk; stacks climb to 3.5-4 m | | ESTIMATE from LOOK |

Grouping (READ [D2]): 2,657 posts in the map carry 1 sign (1,226), 2 (696), 3 (420), 4 (177), 5 (88) or more (50). On
Comm Ave 549 posts: 277 with one, 146 two, 82 three, 25 four, 15 five, 4 more. One post in ten leans 2-5 degrees (ESTIMATE).

### 1.4 Paying for parking

The city is replacing more than 5,600 old meters by shared pay-by-plate machines, to be complete by the end of 2026; the
list includes Comm Ave, Bay State, Beacon, Brookline Ave, Silber, Granby, Deerfield, Raleigh, Blandford, Cummington,
Babcock, Gardner, Ashford, Malvern and Alcorn (READ [M1]). Photos of Nov 2026 show the new state. **Build the new state.**

| Part | Size | Colour | Place, spacing | Source |
|---|---|---|---|---|
| **new pole meter** | slim upright case about 0.17 wide, 0.12 deep, 0.75 tall on a 60 mm pole; top at about 1.5 m; screen, keys and slot face the sidewalk, a blue disc with a white P faces the road | matt black #1B1C1E, screen #39424A, disc #2B62B8 | N: s134, 232, 294, 517, 624, 2001, 2098; also Bay State, Deerfield, Babcock, Malvern, Gardner. One per 75-150 m of kerb | LOOK 2026-11 [P30] [P31] [P14]; sizes ESTIMATE |
| pay kiosk | about 0.35 wide, 0.30 deep, 1.5 tall, slanted top, blue P disc | black #1E2022; dark green #16382F on Beacon (137, 380) | s1352 S, 1973 S, Beacon | LOOK 2025-12 [P32] [P33]; sizes ESTIMATE |
| older kiosk | same height, big overhanging hood | dark grey #33373A, blue P panel on the face | s1166 N | LOOK, uploaded 2025-08-08 [P34] |
| all pay places on Comm Ave | blue plate over each | | N s52, 134, 232, 294, 517, 624, 1114, 1166, 1203, 1356, 1407, 1542, 1583, 1622, 1756, 2001, 2098. S s128, 297, 614, 704, 778, 1172, 1352, 1404, 1973, 2048, 2125 | READ [D2]; places without a listed photo were not looked at |
| old single meter | domed head about 0.18 wide, 0.33 tall on a 60 mm pipe, top 1.45 m | grey #7E858A, dome clear | 1,425 in the older record (Comm Ave 426, Beacon 200, Bay State 175), 8.8 m apart. One still stood on Bay State (779, -22) in Oct 2025. How many remain: NOT RESOLVED | READ [D4]; LOOK [P16] |

### 1.5 Timber utility poles

| Part | Size | Colour | Place | Source |
|---|---|---|---|---|
| timber pole | about 0.30 m across at the foot, 0.22 m at the top, 10-12 m tall, often leaning 1-3 degrees | fresh brown #574D40; old grey #8A857B; tarred foot #38352F | **Ashford** (-1415, -461), (-1286, -451), two together at (-1144, -428); **Gardner** (-1378, -372); **Malvern** (-1427, -388), (-1419, -436); **Buswell / Arundel** (280, 247); **Mountfort / Arundel** (319, 228); **St Mary's / Beacon** (59, 405) | LOOK 2023-2026 [P35] [P36] [P37] [P38] [P39] [P40]; sizes ESTIMATE |
| crossarm | one, about 2.4 m long, 0.09 x 0.12, two flat braces, 4 pin insulators | grey-brown; insulators #6B5A4A | Malvern (-1427, -388) | LOOK 2026-11-23 [P37]; sizes ESTIMATE; form READ [S2] page 38 |
| grey service box and transformer | box about 0.5 x 0.6 x 0.35 m high on the pole at Ashford; a can about 0.5 m across, 0.9 m tall is the usual form | #A5A8A8 | (-1144, -428) for the box. Cans: not seen, places NOT RESOLVED | LOOK [P35]; sizes ESTIMATE |
| wires | 3-6 lines, thicker black bundle lower down, sag about 1-2 % of the span | #1E2022 | along Ashford and Malvern, across Mountfort | LOOK |
| on the pole | grey pipe up the side (Ashford), step irons high up (Mountfort), steel bands, a short yellow strip about 0.4 m tall at waist height (Gardner) | pipe #8E9599, strip #F0D21C | as named | LOOK [P35] [P39] [P38]; sizes ESTIMATE |
| lamp on it | flat LED or older head on a 1.8 m arm | #9CA1A5 | Mountfort (319, 228) | LOOK 2025-08 [P39] |
| Cambridge line | 4 timber lamp poles and one more | | (42, -476), (88, -488), (107, -518), (168, -559); (201, -582) | MAP |

**No such line was seen along the Comm Ave sidewalks** in the photos looked at (a sample, not every block); the crossarm poles
there belong to the track (1.6).

### 1.6 Trolley wire poles

| Part | Size | Colour | Place | Source |
|---|---|---|---|---|
| steel pole | round, about 0.25-0.30 m across, taller than our 6.6 m where feeders ride on top (ESTIMATE 8-9 m) | **dark green #22382F**, faded #3A5048 | s169-176, s421 (lower part), 1035, 1067, 1684, 1885 | LOOK 2023-2026 [P21] [P10] [P1] [P24] |
| **timber pole with a crossarm** | about 0.30 m across, one crossarm about 2 m long with insulators, several cables | weathered #7A6E5E | a row beside the track at BU East, seen along the line from s455; a brown upper pole at s421; crossarm poles also stand on the track side in the distance at s1166 and s1239 (steel or timber not clear there) | LOOK 2023 [P9] [P10], 2025 [P34], 2026-12-17 [P4]; sizes ESTIMATE |
| bare grey pole | | #8A8F92 | some at Blandford | LOOK |
| on the poles | road signs strapped on (no left turn at s169, no U turn at s1067), steel bands, cable drops | | crossings | LOOK [P21] [P41] |

### 1.7 Close neighbours found on the way (other studies own them)

- **Hydrants are black with a yellow bonnet and caps**, not all yellow: Raleigh (1001, -42), Bay State (599, -75), Beacon
  (1377, -67), Brookline Ave (529, 589), s1894, s1914 (LOOK 2024-2026 [P42] [P43]). 203 in the map; Comm Ave 19 S, 20 N,
  about 91-95 m apart (READ [D5]; positions in `(working scripts, not kept)`, key `hyd`).
- **Post clock** at s517 N (239, 26 is the track point; the clock is at lat 42.350004, lng -71.104525): dark green cast post,
  gold trim, white dial, black Roman numerals, small planted bed with four dark green bollards and chain (LOOK 2026-11-12
  [P44]). Not in our code.

## 2. How each should look at 0.5, 2, 10 and 50 m

| Part | 0.5 m | 2 m | 10 m | 50 m |
|---|---|---|---|---|
| Comm Ave lamp | 12 flutes catch light as thin vertical lines; they stop in rounded ends above the base; seam and two screws on the wrap; paint chips to grey at shoe height; tape marks, bands | base swells to 0.46 m; bolts hidden by the wrap; steel sign bands wrap the flutes | straight arm, open scrolls, bell with rings, clear bowl, spear on top; two banners | thin black T with one bell on the road side; the row reads by its even 22-30 m rhythm |
| same at night | lit from above, black gloss picks up a long vertical streak | own foot is darker than the road pool | bowl bright, shroud dark, faint light on the arm underside | row of small neutral-white points at 6.6 m, pools overlapping on the road |
| acorn | ripples in the globe, leaf cup, flutes | globe over your head, sky seen through it | pale lantern with a point | small pale dot by day, a soft round glow by night: the light source itself is seen, unlike the pendant |
| concrete post | brown, grey and white pebbles of 5-15 mm; steel bands; small zinc door 0.05 x 0.20 m at 1.5 m | six flat faces, two in shade | plain speckled-grey stick, thin silver arm | grey line, flat head |
| signal post | cap nuts, sunk base panel, scratches, stickers as blank patches | square base to knee height, button at waist, small white plate, pedestrian head at 2.4 m | black post, head to one side, deep visors hide the lens from the side | base still reads as a dark foot |
| pedestrian head | visor depth, dots of the LEDs | hand or walker left, digits right | one orange or white mark, digits readable | a coloured spark; no digits |
| vehicle head | not reachable | seen from below: visor undersides, door hinges | three discs with shading behind visors, dark back plate, arm behind | dark upright rectangle, one lit lens; yellow edge clear at s1661 |
| mast arm | zinc crystal pattern, flange with 4 nuts on concrete, nut caps | pole 0.25-0.30 m thick, weld lines, hand-hole door | arm tapers, slight rise, wires droop into each head, sign on straps below | light grey line against sky (black at the bridge) |
| cabinet | door seam, handle, hinge line, vent slots, stickers as blank patches | roof overhang throws a shadow line; pad 0.1-0.4 m | grey box shoulder to head high | grey block |
| sign plate | reflective sheet with a fine mesh, rounded corners, two bolt heads, bands behind | flat colour, crisp border; blank "text" as grey or red lines; stacks almost touching | shape and colour tell the kind: red octagon, red disc, blue, green | only STOP, DO NOT ENTER, blue plates and big green names read; plates edge-on vanish |
| perforated tube | see right through the holes | dotted line up each face | flat grey stick (holes gone: use a lighter tone, not dots) | hairline, or nothing |
| pole meter | screen, keys, slot, blue disc | narrow black slab at chest height, blue plate above | black mark plus blue plate | blue plate only |
| timber pole | long cracks, knots, tar streaks, staples and nail heads, tags | grey pipe, bands, stubs of old signs | brown trunk with slight lean, arm, wires | dark line and sagging wires against the sky; this is what makes Ashford Street look real |
| trolley pole | thick green paint, brush marks, rust at the band | signs strapped on, cable drops | dark green, clearly not black | dark line under the wire web |

Night: signs answer headlights. STOP, DO NOT ENTER, blue and green plates should jump up when a car's lights point at them and
stay dull otherwise (ESTIMATE from the use of reflective sheet).

## 3. What the code draws now, and what is wrong

| Code | Now | Wrong or missing |
|---|---|---|
| `src/citylights-place.js:1` | "there is no lamp data"; lamps by rule (`:155`, `:204`, `:217`) | data exists [D1]. Half of the real lamps stand more than 14.3 m from any of ours. Comm Ave: 145 ours, 185 real |
| same, result | 14 lamps 7-8 m from the track centre: N s583, 601, 703, 729, 755, 780, 806, 832, 1148, 1176, 1204, 1233, 1261; S s1748 | no real row there; real acorns stand 4-6 m from it on platforms, real street lamps 17-18 m |
| `src/citylights.js:46`, `:235` | lantern at 8.6 m, finial tip about 9.45 m, west of x = 800 | real: arm 7.57, tip 7.98, bowl about 6.6 m |
| `src/citylights.js:49-54` | the 7.57 m post only east of x = 800, "top of the finial" | 7.57 m is to the ARM; the tip is 7.98 m; the type runs the whole avenue |
| `src/citylights.js:233-248` | six-sided smooth shaft 0.065-0.12 m radius, curved arm, one ring, a cone | 12 flutes, constant 0.19 m, bell base, straight arm, scrolls, bell lantern with rings |
| `src/citylights.js:47`, `:493` | side streets: the same lamp x 0.8 | concrete, octagonal, acorn and timber kinds by street |
| `src/citylights.js:58-59` | no banners on the south side west of s682 | same posts there; banners LOOK at s669 S; further west on S: check photo by photo |
| `src/citylights.js:89` | street light 0xE4ECFF, bluish | only city figure is 4000 K, neutral; ours is colder (ESTIMATE) |
| `src/signal-hardware.js:18`, `:120` | every pole 0x17181A | most Comm Ave arms are galvanised grey |
| `src/signal-hardware.js:126-133` | square 0.2 m pole, square 0.13 m arm, square hangers | round, tapered, flange, clamp plate, cap; no wires |
| `src/signal-hardware.js:35-43` | 0.23 m lenses with 8 sides, flat slab visors, square back plate on every head | 0.305 m lenses, tunnel visors, rounded plate; no post-mounted heads at all; no arrow heads; no yellow edge |
| `src/signal-hardware.js:45-60` | hand ABOVE, walker BELOW, 0.40 x 0.66 m | 0.47 m square: hand and walker share the left half, countdown on the right |
| `src/signal-hardware.js:135-140` | name plate 1.0 x 0.24 m standing ABOVE the arm | hangs BELOW, up to 2.44 x 0.46 m |
| `src/signal-hardware.js:143` | square 0.12 m post, no base | pyramid base, collar, pad, push button, plate |
| `public/data/roadnet.json` nodes | no signal at (1513, -7), (1000, 529), (795, 604), (536, 568) | all four are in the city list and in MAP |
| same | signals at (586, -36) and at (-1309, -217), (-1291, -232), (-1321, -237) | no city record within 95 m, no MAP signal within 90 m of the first two: check before keeping |
| `src/street-furniture.js:174-182` | 3 sign kinds, plates 0.27 x 0.42 m, solid 50 mm post | about 25 kinds; plates 0.30 x 0.46 m; perforated tube; bands |
| `src/street-furniture.js:37` + `:226-227` | signs and name blades end at 65 m | large signs must hold to about 150-200 m |
| `src/street-furniture-place.js:67`, `:475-476` | sign every 55 m and at strip ends; side streets every 75 m; speed sign every 260 m | 549 sign posts on Comm Ave alone; only 22 speed signs in the whole map |
| `src/street-furniture.js:124-131` | pay station 0.36 m head on a 0.28 m pedestal, grey | slim black pole meter or slant-top kiosk, plus a blue plate over each |
| `src/street-furniture-place.js:69` | every 42 m east, 85 m west of the bridge | about one per 75-150 m per side; exact places in 1.4 |
| `src/street-furniture.js:151-155` | flat-roofed cabinet | sloped roof, overhang, front vents, handle |
| `src/street-furniture.js:42` | all-yellow hydrant 0xE2B81C | black barrel, yellow bonnet and caps |
| `src/transit.js:100`, `src/transit-data.js:146-149` | all trolley poles grey 0x8A8F92, 6.6 m, every 30 m in pairs | dark green steel, some timber with crossarms at BU East |
| nowhere | | timber utility poles, transformers, overhead street wires, push buttons, lamps on BU Bridge, Storrow, Soldiers Field and the Turnpike, post clock |

## 4. Suggested order for the builder

1. Comm Ave lamp model with 3 detail levels, one instanced mesh (near: flutes and scrolls as geometry; mid: 8 sides and a
   flute stripe in vertex colour; far: T and bell). Same for the acorn, concrete, octagonal and timber kinds.
2. Lamp positions from the city list. It is public domain; whether to ship it and how to credit it is the owner's decision.
   Ready in world metres: `(working scripts, not kept)` (lights, signals, old meters),
   `(working scripts, not kept)` (every sign with code, size, street, photo),
   `(working scripts, not kept)` (Comm Ave signs by s and side).
3. Signal set: grey and black arms, round posts, pyramid base, button, square pedestrian head, 12 in heads.
4. Sign plates as one instanced quad set with a drawn (not photographed) atlas: about 25 faces, all text blank except STOP,
   DO NOT ENTER, ONE WAY and symbols. Stack them by the post groups.
5. Pay machines, then timber poles and wires on Ashford, Malvern, Gardner, Mountfort and Buswell.

## 5. NOT RESOLVED

- Light colour of the Comm Ave lantern; whether 7.57 m or 6.35 m posts stand at each block.
- Mast-arm lengths, heads per arm and pole heights at each junction; which other heads carry the yellow edge.
- Exact cabinet size and position at each junction (the city's plans are not public).
- Trolley pole spacing, height, and where green, grey and timber change over.
- Timber pole positions pole by pole, and where transformers hang. Only the points in 1.5 are seen.
- How many old single meters still stand in December 2026.
- Lamp type on streets not named in 1.1; the split of Bay State Rd between post kinds.
- Brookline and Cambridge lamps, signs and hydrants away from Comm Ave: outside the city's lists.

## 6. Links

Documents and data (READ):
- [L1] Boston Street Lighting Standards, drawings dated 10/06/2026: https://www.boston.gov/sites/default/files/file/2026/11/Boston%20Street%20Lighting%20Standards.pdf
- [L2] Boston lighting special provisions: https://www.boston.gov/sites/default/files/file/2026/11/Boston%20Standard%20Lighting%20Special%20Provisions.pdf
- [S1] 8 and 12 inch signals (1993): https://d8-dev2.boston.gov/sites/default/files/file/document_files/2017/03/8in_12in_traffic_signals.pdf
- [S2] Massachusetts standard drawings for traffic signals and highway lighting, 1968 edition (page = page of the file, two more
  than the printed sheet number): https://www.mass.gov/doc/standard-drawings-for-traffic-signals-and-highway-lighting/download
  Old: use it for the form and size of posts, bases and back plates only.
- [S3] Signal general notes (31 May 2017): https://search.boston.gov/sites/default/files/file/document_files/2017/05/btd-general-notes-2017.pdf
- [S4] Pedestrian housings (19 Mar 2025): https://www.boston.gov/sites/default/files/file/2025/04/BTD-specifications-Pedestrian-Signal-Housings-3-19-25.pdf
- [S5] Pedestrian LED (18 Mar 2025): https://www.boston.gov/sites/default/files/file/2025/04/BTD-specifications-LED-Pedestrian-Signals-3-18-25.pdf
- [S6] Controller cabinet (30 Jul 2024): https://boston.gov/sites/default/files/file/2024/08/BTD-Actuated-Controller-Spec-7-30-24.pdf
- [M1] Meter replacement: https://www.boston.gov/departments/transportation/parking-meter-modernization
- [D1] Street lights: https://data.boston.gov/dataset/streetlight-locations
- [D2] Signs: https://data.boston.gov/dataset/signs-cartegraph
- [D3] Signals: https://data.boston.gov/dataset/traffic-signals
- [D4] Meters: https://data.boston.gov/dataset/parking-meters
- [D5] Hydrants: https://data.boston.gov/dataset/fire-hydrants
- MAP: OpenStreetMap contributors, https://www.openstreetmap.org

Photos (LOOK only, nothing copied). All start with https://cartegraphattachments.blob.core.windows.net/signattachments/ .
Names beginning 230927_ were taken 27 Sep 2023; "up." means only the upload date is known.

| | file | place, date |
|---|---|---|
| P1 | 947c4973-94e0-4fee-b5e6-a604236d6019.jpg | s1035 S, up. 2025-09-18 |
| P2 | image_1794929562731.jpg | s226 N, 2026-11-17 |
| P3 | image_1795192731517.jpg | Babcock (-1095, -409), 2026-11-20 |
| P4 | IMG_1426_20261217_103553_979.jpg | s1239 S, 2026-12-17 |
| P5 | image_1791304735189.jpg | Brookline Ave (529, 589), 2026-10-06 |
| P6 | 230927_10_10dd8f89-9f20-45f7-a247-9c4352691786.jpg | s669 S |
| P7 | 6e0487f1-a600-409d-a78a-b69bb09c77d3.jpg | s1756 N, up. 2025-09-13 |
| P8 | image_1795187006025.jpg | s97 S, 2026-11-20 |
| P9 | 230927_fc_fc041f86-cef4-4055-8c49-e3e269cafefb.jpg | s455, BU East |
| P10 | 230927_8f_8fd372f6-3a0c-41ea-88a6-b41475667d7f.jpg | s421 |
| P11 | image_1791480922787.jpg | Lansdowne (1063, 345), 2026-10-08 |
| P12 | image_1791216469707.jpg ; image_1791216253952.jpg | Van Ness ; Jersey, 2026-10-05 |
| P13 | image_1794327348845.jpg | Silber (569, 29), 2026-11-10 |
| P14 | image_1793889451309.jpg | Deerfield (792, -40), 2026-11-05 |
| P15 | 20251114_122049.jpg ; image_1791392602523.jpg | Buswell (94, 293), 2025-11 ; Hemenway, 2026-10-07 |
| P16 | 24_40.jpg | Bay State (779, -22), up. 2025-10-01 |
| P17 | image_1794493104046.jpg | Bay State (494, -55), 2026-11-12 |
| P18 | 3d59d440-522d-4ecb-9ead-6f149779f8be.jpg | s2219 S, up. 2026-06-05 |
| P19 | IMG_1530_20260929_101009_610.jpg | Marlborough (1384, 30), 2026-09-29 |
| P20 | 230927_9a_9a51cc80-6550-4845-beba-745c0fb19e8c.jpg | s201 |
| P21 | 230927_a9_a94b298c-b9b1-470c-a341-55f5de4aa704.jpg ; 16bd7cd7-f58e-40c4-8449-a33f1d25a2f1.jpg | s169 ; s175 S, up. 2026-03-28 |
| P22 | 230927_07_07017c7d-a9e7-46f4-9920-60ca576b49b3.jpg | s1053 |
| P23 | 230927_75_75d32344-a386-45e3-84a2-a1a9c8d405d9.jpg | s1661 |
| P24 | 230927_b3_b374ff79-65e2-4b42-8797-2577e5a70893.jpg | s1684 |
| P25 | 230927_47_471e4d44-249a-4307-9a87-ec836c2d04b0.jpg ; 230927_45_45c02f3f-d166-4020-9444-62732397cec3.jpg | s931 ; s925 |
| P26 | 230927_27_277817bf-1b25-4ce9-a4ca-07278eb04e89.jpg ; 230927_30_309dbac6-d657-49a6-a908-2a563e93461e.jpg | s453 ; s562 |
| P27 | 230927_bd_bdb47306-8111-4f25-a60a-56e63ad77e1e.jpg ; 230927_a4_a4866489-d961-4ac8-b5e1-a35ba17a3617.jpg | s1441 ; Cummington (206, 43) |
| P28 | 230927_ac_ace2541d-b49c-4501-87ce-a4c85f9b965e.jpg | s851 N |
| P29 | 230927_d8_d8eea046-bf00-4d8b-af1d-0b6a25a038a8.jpg | St Mary's (44, 413) |
| P30 | image_1795099028764.jpg | s134 N, 2026-11-19 |
| P31 | image_1795191637585.jpg | s2098 N, 2026-11-20 |
| P32 | f3d642ce-5392-4dee-96a3-9242e99b9e56.jpg | s1352 S, up. 2025-12-03 |
| P33 | 2da63de5-867e-43cb-b6d2-61b0b6003c80.jpg | Beacon (137, 380), up. 2025-12 |
| P34 | b1964eaf-859a-4c02-9cf0-354c5fba3fbb.jpg | s1166 N, up. 2025-08-08 |
| P35 | image_1795441720093.jpg | Ashford (-1144, -428), 2026-11-23 |
| P36 | image_1795439702515.jpg ; image_1795196492078.jpg | Ashford (-1415, -461) ; (-1286, -451), 2026-11 |
| P37 | image_1795439527396.jpg ; image_1795439646623.jpg | Malvern, 2026-11-23 |
| P38 | image_1795448665080.jpg | Gardner (-1378, -372), 2026-11-23 |
| P39 | 20241104_085921.jpg | Mountfort (319, 228), file name 2024-11-04 |
| P40 | IMG_0496_20260508_122306_310.jpeg ; 230927_22_224279dc-7a2a-48d9-9448-ac5d2c37f108.jpg | Buswell (280, 247), 2026-05-08 ; St Mary's (59, 405) |
| P41 | 230927_ef_ef2f4d78-0d80-4f09-8aa6-1a42283164e0.jpg | s1067 |
| P42 | 20240823_081237.jpg | Raleigh (1001, -42), 2024-08-23 |
| P43 | image_1794322715368.jpg | Bay State (599, -75), 2026-11-10 |
| P44 | image_1794501750955.jpg | s517 N, 2026-11-12 |
| P45 | 016940ec-7f95-4e26-95f0-1433f6949a27.jpg | s2093 S, up. 2026-06-24 |

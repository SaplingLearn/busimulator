> Survey notes for the building detail pass, area `east_sheets`, written 22 December 2026 from public sources, the map and the
> code of that day. Line numbers of tools/make_building_models.py have moved since: search for the function names.
> The rulings in docs/plan-realism-pass.md win over these notes. READ: has a source. LOOK: seen in a photo. ESTIMATE: ours.

# Dossier: area "east_sheets" (20 buildings, close-tier allowance 85,000 triangles)

Code read at commit 3bb485e. Nothing in the repository was changed.

- **Confidence words.** READ: a survey sheet or a published text says it. ESTIMATE: mine, or marked so in the survey. NOT RESOLVED: nobody has read it. Every size without a word is an ESTIMATE from ordinary building practice or the contract's "Real sizes".
- **Sheets.** `refs/survey/facades.json` was read by eye from Street View; its own confidence is "medium", and it calls its colours "starting points, not measurements". Nothing here was measured from Google 3D or satellite views, and no picture was copied.
- **Pictures.** (a scratch file, not in the repository) `s1` to `s5` and `s7` (day), `s6night` (21:00), each with a `sheet.png`, and `z_defects.png` (enlarged crops of the defects). That is 40 pictures; the brief asked for about 24.
- **Camera lines** go to `node tools/shoot.cjs <port> <outdir> --sheet 'name=view=street&lng=..&lat=..&yaw=..&eye=1.7&pitch=..'` (add `&hour=21` for night). Do not use the plain `way/<id>` form for 468 and 475: it picks the longest open wall and shoots their rears.
- **Line numbers** are for `tools/make_building_models.py`.
- **Axes.** World metres, x east, z south.

**The three things to know**

1. The ten sheet houses already have the right masses: oriels, turrets, mansards, cornice, stoops, awnings. What breaks them within 15 m is a handful of construction faults (section 4, D1 to D8) and flat, featureless parts. Fix the faults first; they cost almost no triangles.
2. Nine of the twenty are generic buildings in the wrong clothes: church lancets, shop glass where the survey reads none, no door at all. Sash bars will not rescue those. Do section 2A before any close work on them.
3. The kit's `painted()` and `street_faces()` **do not find most of the fronts here**. See "How to reach the windows", just below. I ran it: on 470, 472 and 474 `street_faces()` returned only 19 of 35 windows, and on the five stone houses `painted()` cannot see the stone front's windows at all.

---

## 0. How to reach the windows (read before writing code)

Tested with the kit as it stood in the worktree `wt/kit` (uncommitted then, so check again).

| Front | Why the kit misses it | What to do |
|---|---|---|
| Brick: 470, 472, 474 (`east_sheets_band_wall`, L14507) | Each window is its own wall tile, so `painted()` returns one Face per tile, most of them with `y0 > 1`. `street_faces()` drops those: 470 has 35 painted windows and it returns 19, the number on the rear wall. (On 531 the tiles line up from floor to floor, and it finds 27 of 28 on each half.) | Use `K.painted(mesh, ctx)` and pick the faces yourself: normal within 60 degrees of the front's (bow facets turn), plan distance to the front line under 1.2 m. |
| Stone: 468, 471, 475, 477, 479 (`east_sheets_flat_wall`, L14577) | The walls are plain colours (`east_lime_468`, `east_sandstone`, `east_lime_475`), not atlas bands, with real holes and real glass `reveal` metres back. | Record each opening as it is built (one line in `east_sheets_flat_wall`: append `(sg, u0, u1, gy0, gy1, k, rev)` to a list on `ctx` or `v`), then in `finish()` use `K.opening(u0, u1, gy0, gy1)` on a `K.Wall` whose two points are moved **back by `rev`** for the sash, and a Wall on the true face for the sill, head and grille. |

Lit quads stand 0.12 m proud of the wall by default (`light_windows`, L3602, `out=0.12`). The kit's sashes stand 0.014 to 0.036 proud. So at night a lit quad would cover every kit sash. `east_sheets_band_wall` calls `light_windows` itself, so pass `out=0.01` there and test by day and at `--hour 21` for z-fighting at distance. `east_sheets_flat_wall` already puts its lit quads 0.02 in front of the recessed glass. The generic and row builders use the default 0.12: that needs one campus-wide decision from whoever owns `light_windows`. (Read from the code; not seen in a picture yet.)

The surface shader (branch realism/surface) already draws ashlar joints on `east_lime_468` and `east_lime_475`, coursed sandstone on `east_sandstone`, rock-faced stone on `ord_brownstone`, and brick at real size on every brick band. **Do not model block or brick joints.** Model only the deep V-grooves of the rusticated basement.

---

## 1. The twenty buildings

Triangles now, from an instrumented run of the unmodified generator. Close is 0 everywhere. "Items" refer to sections 2 and 4.

| id | main | detail | | id | main | detail |
|---|---|---|---|---|---|---|
| `way/825276169` (468) | 790 | 1,434 | | `relation/9712515` (487) | 376 | 752 |
| `way/825276175` (470) | 270 | 1,128 | | `relation/9712514` (485) | 74 | 296 |
| `way/825276179` (472) | 256 | 1,104 | | `relation/9712516` (491) | 95 | 320 |
| `way/825276185` (474) | 274 | 1,116 | | `relation/9712503` (461) | 232 | 454 |
| `relation/9712508` (471) | 618 | 1,210 | | `way/29863510` (535 Newbury) | 222 | 284 |
| `relation/9712509` (475) | 720 | 1,440 | | `way/825276173` (533) | 142 | 176 |
| `relation/9712510` (477) | 622 | 1,208 | | `way/825276172` (525) | 142 | 206 |
| `relation/9712511` (479) | 644 | 1,300 | | `way/825276178` (523) | 222 | 242 |
| `way/825276170` (531 west) | 210 | 972 | | `relation/9679642` (Gryphon) | 170 | 132 |
| `way/825276177` (531 east) | 172 | 968 | | `relation/9679641` (60 CW) | 108 | 416 |

**Area total: mesh 6,359, detail 15,158 (detail must not rise).**

| id | address | type | has now | what most breaks the illusion up close | items |
|---|---|---|---|---|---|
| `way/825276169` | 468 Commonwealth Avenue (sheet row 1) | shop-base terrace house, pale limestone; `landmark_east_sheets` "s" | 5 storeys, two polygonal oriels, two copper turrets, two shopfronts, bracketed cornice, roof rail | No shop door. Slots of sky over every window. Turrets are bare 6-sided cones. | D1, D3, D9, S1 to S9 |
| `way/825276175` | 470 Commonwealth Avenue (row 3) | the same terrace, red brick | bowed oriel, stone shop base, awning, blank blade sign, 3 AC units | Window frames stand 15 cm out like picture frames. No shop door. | D3, D8, D9, S1 to S5, S7 to S9 |
| `way/825276179` | 472 Commonwealth Avenue (row 5) | the same | bowed oriel, shop base, 2 AC units | As 470; a red-brown stripe runs down the stone base at each party line | D3, D8, D9, S1 to S5, S7 to S9 |
| `way/825276185` | 474 Commonwealth Avenue (row 8) | the same; west end of the terrace | bowed oriel, shop base, house door on the west | As 470 | D3, D8, D9, S1 to S5, S7 to S9 |
| `relation/9712508` | 471 Commonwealth Avenue (row 2) | sandstone bow-front, mansard; "n"; east end house | raised stoop, railed areaway, bow, sill courses, consoles, 2 dormers | Sky slots over the windows; the stone front is smooth and empty; the door is flat | D1, D2, D3, D7, N1 to N9 |
| `relation/9712509` | 475 Commonwealth Avenue (row 4) | flat pale-stone front, arched centre door; runs through to Beacon Street | five bays, 5 dormers, thin courses, carved blocks, awning | The arch glass stands in front of the wall instead of inside it; green awning; sky slot under the rear eave | D1, D2, D6, D7, N1 to N9 |
| `relation/9712510` | 477 Commonwealth Avenue (row 7) | as 471, 5.8 m wide | bow, stoop, 2 dormers | As 471 | D1, D2, D3, D7, N1 to N9 |
| `relation/9712511` | 479 Commonwealth Avenue (row 10) | as 471, 8.7 m wide | bow, stoop, 2 dormers | As 471 | D1, D2, D7, N1 to N9 |
| `way/825276170` | 531 Newbury Street, west half (row 9); holds the door | one brick elevation on two footprints; "nb" | bow, arched middle floor, grilles, grey-green service door, sill courses | A stone course runs across the door leaf; the picture-frame windows; the seam | D3, D4, D5, D8, P1 to P5 |
| `way/825276177` | no address in OSM; east half of 531 Newbury (row 6) | the same elevation | bow, arched middle floor, grilles, AC units | The seam: a blue slot and a brown stripe down the middle | D3, D4, D8, P1 to P5 |
| `relation/9712515` | 487 Commonwealth Avenue, Phi Sigma Kappa (row 20) | Anglo-Dutch pair, 1897; `landmark_named_east_phisig` | flat brick front, white sash, stoop, Dutch gable | The door is flat; the white sash has no thickness; its twin next door is a plain brick box | A1, K1 to K5 |
| `relation/9712514` | no address in OSM; **485 Commonwealth Avenue** by position between 483 and 487 (ESTIMATE); BU (row 18) | the other half of the pair; generic brick | plain three-pane ground windows, stone base | **No door at all.** Nothing says it belongs with 487 | A1, D12, K1 to K5 |
| `relation/9712516` | 491 Commonwealth Avenue (row 22; a synagogue use in OSM) | generic brick | 3 storeys, thin cornice, one door | The door is pasted over a painted window | A3, D10, Q1 to Q4 |
| `relation/9712503` | no address in OSM; corner of Commonwealth Avenue and Charlesgate West, so **461** and the end house of the 1891 row 461 to 471 (ESTIMATE by position) | generic brick over shop glass | shopfront and canopy down the Charlesgate side | A shop on a street face the survey reads as having none | A2, D13, C1 to C4 |
| `way/29863510` | 535 Newbury Street (row 16) | generic brick over shop glass | shop glass, canopy | Shop glass on a back-of-block street, wrapped round to the alley | A4, D14, B1 to B4 |
| `way/825276173` | 533 Newbury Street (row 12) | generic limestone | pointed church windows over shop glass | Church lancets on a row house | A4, D14, B1 to B4 |
| `way/825276172` | 525 Newbury Street | generic brick over shop glass | shop glass | Same | A4, D14, B1 to B4 |
| `way/825276178` | 523 Newbury Street | generic limestone | church windows, shop glass, canopy | Same as 533, and the first one a walker meets from Charlesgate | A4, D14, B1 to B4 |
| `relation/9679642` | The Gryphon House, 9 Bay State Road | generic limestone with a mansard | two dormers, a bay, a slab door | It is an 1895 **brownstone**, and it is drawn as a pale Gothic chapel | A5, D11, G1 to G5 |
| `relation/9679641` | 60 Charlesgate West, corner of Bay State Road | generic brick, 4 storeys | plain windows, one door on Bay State Road | The door is pasted over a window; the side its address is on has no way in | A6, D10, H1 to H4 |

The number-to-house match for 470, 472, 474 and for 471, 477, 479 is NOT RESOLVED in the sheets: the three of each get the same pattern on purpose. Keep it so.

---

## 2. Work list, in the order a walking player notices it

### 2A. Put the right building there (main and detail tiers)

I ran the retypes in a scratch copy, so the triangle counts for A1, A2, A3 and A5 are real.

| Item | What and where | Main now to then | Detail now to then |
|---|---|---|---|
| **A1. 485 becomes the twin of 487** | Add `"relation/9712514": "named_east_phisig"` next to L15758. **Two more changes inside `landmark_named_east_phisig` (L15693):** set `v.front_street = "Commonwealth Avenue"` instead of `None`, and call `street_edges(v, walls, ctx, {**v.tags, "addr:street": "Commonwealth Avenue"})`. 485 has no address in OSM; without the first its door and stoop, and without the second its gable, are built on the rear, facing Beacon Street (I tried each). Then: 3 bays, door, stoop, areaway, white sash and the 3.4 m gable, on the right side. SAH Archipedia MA-01-WB2 describes 485-487 as one 1897 work by R. Clipston Sturgis, "red brick sharply contrasted with white limestone trim and window sash" (READ, through search text); `refs/survey/b5` 08c calls it "a paired dwelling reading as ONE grand house". Mirror the plan so the two doors stand together or at the outer ends, alike on both (which is NOT RESOLVED). A gable on 485 is an ESTIMATE, as the one on 487 already is; the published text does not mention a gable. | 74 to 380 | 296 to 736 |
| **A2. 461 becomes a stone row house fronted on Commonwealth Avenue** | `ORD_TYPE_BY_ID` row, `STYLE_BY_ID` brownstone, `ORD_FRONT_STREET` "Commonwealth Avenue", and skip `configure_context` so it loses the shop and the canopy. The row 461 to 471 is 1891, Samuel D. Kelley, Richardsonian Romanesque, rough-faced masonry, round arches, heavy lintels (READ, b5 08c). Use `ord_brownstone` for the base and arches: the surface shader draws it rock-faced. That this footprint is 461 is an ESTIMATE by position. | 232 to 128 | 454 to 704 |
| **A3. 491 becomes a plain brick row house** | `ORD_TYPE_BY_ID` row. No published description found: generic treatment. No gable. | 95 to 137 | 320 to 740 |
| **A4. Newbury 523, 525, 533, 535 lose shops and lancets** | Generic brick, no shop, no canopy, no canopy door: skip `configure_context`; set `STYLE_BY_ID` brick for 523 and 533; `BLK_NOTES` with `ground="brick", sills=True, service=True` (as 531 has at L4124) so each gets a two-step service door. `sidewalks.json` reads this block face as "the back-of-block condition", with "two-step service stoops" and grilles as "a defining feature of this block face" (READ, but from one viewpoint opposite 531, so for these four it is an ESTIMATE). **Do not use the row type**: it adds a 1.65 m areaway and a stoop on a 2.0 m sidewalk, and its seeded choice puts a Dutch gable on 525 and 533 with no source. | 728 to about 560 | 908 to about 1,250 |
| **A5. Gryphon House becomes brownstone** | `STYLE_BY_ID` brownstone, `ORD_TYPE_BY_ID` row, and add it to `ORD_MANSARD`, or it loses its mansard. "1895 brownstone", a suite lit by "east-facing bay windows" (READ, Boston magazine 2002); "Richardson Romanesque Victorian" (READ, iloveinns.com). Keep a bay with a facet that faces east. Storeys: two guides say four, one says five (NOT RESOLVED); keep what is there. | 170 to about 250 | 132 to about 650 |
| **A6. 60 Charlesgate West gets a front door on Charlesgate West** | Stay generic brick (one listing gives brick walls; another calls the style "brownstone"; 1895 and 16 condominiums in the listings: READ through search text, weak). A garden-level unit is listed (READ), so show half-sunken ground-floor windows. Add the entrance in the middle bay of the 7-bay Charlesgate side (where: ESTIMATE from the address) and keep the present one as a side door. Its night lighting is set as a dormitory; it is flats now. | 108 to about 170 | 416 to about 600 |

Sum: detail rises by about 2,150 and main by about 220 (A4 and A6 are estimates). Section 3 pays for the detail several times over. Main stays inside the 1,000 allowed, and the turret ribs, chimney caps and flights may use the rest.

`ROWS_SHEETS` (L16102) lists `relation/9712514`, `way/825276173` and `way/29863510`: any of these made a row type is skipped by `rows_conf` and gets no cornice idiom. Take them out if you do that.

### 2B. Fix the faults of section 4

D1 to D8 before anything else. Net triangles about zero.

### 2C. Close tier, by street front

Kit pieces are named `K.xxx`. Costs are the kit's own figures or a run of the kit over these buildings. Effort by height is the kit's default: full below 4.6 m, middle below 9 m, least above.

**South terrace, 468 to 474 Commonwealth Avenue: 22,300**

The shop storey is at the player's elbow and has the most to gain.

| Item | What, where, size, colour | Triangles | Source |
|---|---|---|---|
| **S1. Five shopfronts that can be entered** | `east_sheets_shop_storey` (L15020): 468 has two openings 2.6 m wide, 470 one of 6.2, 472 of 5.4, 474 of 5.3 m; glazing to y 4.05, transom about y 3.27. Each: a `K.storefront` bulkhead 0.45 high with a sill, uprights over the painted mullions, transom bar, and **one glazed door leaf** 0.91 x 2.13 in one painted lite beside a mullion, with frame, threshold, pull, kick plate 0.25, closer. Frames `blk_frame` (46,46,46). A moulded frame round the blank sign band, which sits 0.7 m above the glass (READ). Never lettered. In 470's and 472's wide openings set the door off centre. | 4,700 | shopfront READ; doors missing in the model; their place ESTIMATE |
| **S2. Four house doors** | `east_sheets_entrance` "s", leaf half-width 0.42 to 0.45, floor at y 0.45, 3 steps. "Dark glazed or panelled timber door in plain or moulded stone surround" (READ): 468 and 472 `door_leaf` "half9" (glazed top), 470 and 474 "panel4"; frame, transom bar, lever, letter plate, threshold; `door_case` "architrave" in the trim colour; nosings on the steps; an `intercom` beside each; a plain number plate (468, 470, 472, 474 are street numbers). | 2,300 | READ in kind; which door is which NOT RESOLVED |
| **S3. 76 front windows** | Storeys 1 to 4. Brick houses 0.88 to 1.1 m wide, double-hung one over one, **dark sash (46,46,46)** (READ #2E2E2E) covering the pale painted bars; sill 0.10 with drip, flat stone head 0.20. 468: recessed sash at 0.08 (`T["reveal"]`). | 4,200 | READ |
| **S4. Oriel feet and sill courses** | Each oriel starts at y 4.4 on a plain sloped underside (`east_sheets_corbel`, L15004). Replace the look of it with three stepped mouldings swept round the facets (`K.sweep` over `K.bow(points)`: ovolo, cavetto, fillet, 0.7 m high in all, or 0.45 m so the sign band stays clear, see D9). Give the sill courses, "carried around the round bays" (READ), a sloped top and a drip with `string_profile`. | 1,400 | course READ, corbel shape ESTIMATE |
| **S5. Cornice and consoles** | Soffit y 16.0, top 16.5, 0.55 out, following the bows; "a projecting bracketed cornice line is continuous across the houses" (READ). `cornice_profile` swept over the box and an "ogee" face on the existing brackets (0.14 wide, 0.42 high, 0.85 apart, about 44). Parapet coping joints. | 2,600 | READ; profile ESTIMATE |
| **S6. 468's two copper turrets** | On the two oriels, about 3 m above the parapet, green copper (READ). Now bare cones. Add raised seams up each hip (0.03), a moulded eave ring, three thin level seams and a ball finial 0.12 across; `row_copper` (95,140,123) with a darker underside. The hip seams and the finial change the outline: put a cheap copy on main (about 80). | 900 | READ; seam pattern ESTIMATE |
| **S7. Plinth and area rails** | "Black iron area railings at pavement level", "sunken basement areaways in front of most buildings, railed" (READ), against shop glass that comes to the ground. Real depth NOT RESOLVED. Use it where there is stone, not glass: a low rail 0.95 high on the piers beside each house door, no more than 0.3 m from the wall, and flush pavement gratings (dark bars in a frame, 0.3 deep) below the shop bulkheads. | 1,200 | READ; position ESTIMATE |
| **S8. Awnings, blade signs, lamps, AC** | Ribs and valance hem on the existing awning and signs; `lantern` or `wall_pack` with `K.glow` at each house door and a `gooseneck` pair over two of the shop signs; louvres and sleeve frames on the through-wall AC units ("at a scattering of openings", READ). | 1,500 | READ except the lamps (ESTIMATE) |
| **S9. Alley rears** | Four rears, 81 painted windows, seen from the alley at z 185, 11 m across. Kit windows at default effort (2,500, measured); on each a grey steel service door (`K.door`, style "flush") in a plain brick stretch, not over a window; downspout, two electric meters, one gas meter, a kitchen hood behind two of the shops. | 3,500 | NOT RESOLVED: generic service rear |

**North terrace, 471 to 479 Commonwealth Avenue: 24,300**

| Item | What, where, size, colour | Triangles | Source |
|---|---|---|---|
| **N1. Four stoops** | `ord_stoop`, floor at y 1.4, "5 to 6 steps", iron railings (READ). Nosings 0.025, sloped cheek walls with a coping 0.12 above the nosings, rails at 0.90 with square pickets at 0.11, a heavier newel 0.08 at the foot with a ball or urn. | 2,100 | READ; newel shape ESTIMATE |
| **N2. Entrances** | 471, 477, 479: `door_leaf` "panel6", 1.1 x 2.55, `blk_leaf` (60,44,36), transom 0.5 with a glazed light, deep moulded stone `door_case` ("moulded stone surround", READ), bell plate, letter slot, lamp: about 700 each. 475: see D6; then a pair of narrow glazed leaves with a fanlight **set back inside the arch**, a ring of voussoirs with a keystone, moulded jambs (READ: round arch, "a glazed lobby door set back inside it"): about 1,200. | 3,300 | READ |
| **N3. 77 front windows** | Basement 0.9 x 0.62, parlour 1.0 x 2.3, upper 0.95 x 1.55. **Deep reveal 0.22, dark sash (38,38,38)** (READ). Recessed one-over-one sash; a sloped sill with drip; a moulded cap on the parlour lintels only; iron guards on the basement windows (READ) with `window_bars`. | 5,600 | READ |
| **N4. Area railings** | `ord_rail` along z about 1.65 m from the wall, about 26 m in all, "near continuous" (READ). Move the pickets to close, 0.016 square at 0.11, spear points on every post and every fifth picket only (spears on all of them would cost 3,000 more), stone curb 0.16. | 2,700 | READ |
| **N5. Rusticated basement** | y -0.2 to 1.4: "a rusticated basement course" (READ). `K.rustication` between the openings, courses 0.40, V-grooves; it takes the place of `east_sheets_rustic`. Not on 475 unless the look needs it: its sheet does not say. | 600 | READ |
| **N6. Courses, cornice, consoles** | Sill courses round the bows with a drip; bed mould and crown on the cornice (soffit 15.0, top 15.62, 0.6 out); "heavy bracketed cornice on carved consoles" (READ): scroll sides on the 47 consoles, 0.2 x 0.62 x 0.5. 475: "much thinner sill courses"; "carved floral or scroll blocks sit between the top-floor window openings" (READ): four raised square panels 0.55 with a plain eight-petal rosette, no other carving. | 2,800 | READ; profiles ESTIMATE |
| **N7. Dormers and slate** | 11 dormers in the 3.9 m mansard: sash, a small cornice, cheek flashing. Slate butt lines (`K.slate_rows`, course 0.25) on the lowest 1.5 m only: the rest cannot be seen from the sidewalk, only from across the avenue. | 1,700 | mansard and dormers READ |
| **N8. Lamps and services** | One lantern at each door with `K.glow`, intercom, two downspouts at party lines, number plates 471, 475, 477, 479. | 1,000 | ESTIMATE |
| **N9. Rears** | 475 stands right on the Beacon Street sidewalk (6 bays, 30 windows): kit windows at default effort 1,900, sills, downspouts, meters 700. Its side walls over the yards: effort 0. 471, 477 and 479 rears are 13 m back from the sidewalk: effort 1 at most. **Nothing thicker than 0.3 m on 475's rear: the mapped sidewalk touches it.** | 4,500 | NOT RESOLVED: generic brick rear |

**531 Newbury Street, both halves: 7,300**

| Item | What, where, size, colour | Triangles | Source |
|---|---|---|---|
| **P1. 32 windows** | White sash (232,230,224), one over one, deep reveal 0.16 (READ). Middle floor: "round-arched heads with keystones" (READ): a stone or brick arch ring round the painted fan and a real keystone. Basement and ground floor: "black steel security grilles … a defining feature" (READ): `window_bars` with a frame, 0.07 proud, on all 16. | 3,900 | READ |
| **P2. The service door** | "Flush grey-green metal service door with a small vision panel, 2 low concrete steps, no stoop railing" (READ). Hinges, lever, closer, kick plate, framed vision panel, threshold; a wall-pack lamp above it with `K.glow`. No canopy. | 700 | READ; lamp ESTIMATE |
| **P3. Courses, cornice, parapet** | Thin course on the basement, sill courses at the middle and upper floors, "shallow dark band" cornice, plain brick parapet (READ): swept over **both halves in one line**; coping joints. | 800 | READ |
| **P4. Services** | AC sleeves ("at a few openings", READ), two downspouts at the outer ends, one bank of four electric meters and a gas meter by the service door. | 900 | AC READ, rest ESTIMATE |
| **P5. Alley rears** | 24 windows, two vents, one steel door. | 1,000 | generic |

**485 and 487 Commonwealth Avenue: 7,800**

| Item | What | Triangles | Source |
|---|---|---|---|
| **K1. White sash** | Double-hung, white (234,234,230), six over one on the front. White sash is READ; the number of panes is an ESTIMATE from the Georgian and Shaw manner. | 2,600 | SAH MA-01-WB2 |
| **K2. Two entrances** | Panelled door, transom, limestone door case with a small pediment or hood, lamp, bell plate. No letters of any kind on or near it. | 1,600 | generic for the type |
| **K3. Stoops and areaways** | Nosings, cheeks, rails, pickets as N1 and N4. | 1,400 | generic |
| **K4. Stone trim and gables** | Splayed or keyed limestone heads, moulded cornice at 12.0 m, coping stones with joints up the gable's curves. | 1,300 | trim READ, shapes ESTIMATE |
| **K5. Lamps, downspouts, rear** | | 900 | generic |

**461 Commonwealth Avenue, the corner house (after A2): 4,800**

| Item and what | Triangles | Source |
|---|---|---|
| **C1. Windows** on both street fronts, one over one, heavy rough lintels | 2,700 | lintels READ for the row |
| **C2. Entrance**: one round-arched stone doorway of rough voussoirs, panelled double leaf, stoop, lamp | 1,000 | round arches READ for the row, this door ESTIMATE |
| **C3. Area rail** along Commonwealth Avenue only | 400 | READ for the block face |
| **C4. Cornice, corner downspouts, services** | 700 | generic |

**491 Commonwealth Avenue (after A3): 3,300.** Q1 windows 1,400; Q2 panelled door, case, stoop, lamp 900; Q3 area rail 300; Q4 cornice, downspout, services 700. All generic (NOT RESOLVED). No religious symbol: keep the front plain.

**The Gryphon House (after A5): 3,700.** G1 windows and the bay 1,100; G2 entrance, stoop, rails and lamp 1,200, with a round arch in brownstone (ESTIMATE from "Richardson Romanesque"); G3 mansard dormers with sash and flashing, cornice 900; G4 services 500; G5 light the bay at night (D11).

**60 Charlesgate West (after A6): 4,500.** H1 51 windows, one over one 2,700; H2 two entrances with proper frames, lamps, intercom 900; H3 bars on the half-sunken garden-level windows 400; H4 cornice, downspouts, services 500. All generic.

**Newbury 523, 525, 533, 535 (after A4): 7,000**, 1,750 each. B1 windows 1,100 (one over one, sills, a different head on each house: flat stone, brick soldier, segmental, splayed); B2 steel or panelled door with frame, lamp, two steps 350; B3 cornice and coping 150; B4 downspout, meters, one vent 150. Vary sash colour and door, not the shape. All ESTIMATE: the four footprints and 531's two are all 13.0 m deep and 7.9 to 8.7 m wide, so one builder's row is likely, but nobody has read their fronts. Do not copy 531's bows or arches onto them.

**Budget check:** 22,300 + 24,300 + 7,300 + 7,800 + 4,800 + 3,300 + 3,700 + 4,500 + 7,000 = **85,000**.

Densest cell: the shop terrace is 30 m long, so a 25 x 25 m cell holds at most about 19,000 of its 22,300. Limit 40,000.

If triangles run short, cut in this order: N7 slate, S9 and N9 upper windows, P5, S5 console faces. Do not cut S1, S2, N1, N2.

---

## 3. Detail pieces that should move to `mesh.close`

`K.take(mesh, ctx, test, to="close")` moves them without touching the code that built them.

| From (function) | Which pieces | Triangles |
|---|---|---|
| `east_sheets_band_wall` | the side faces of the frames on 470 to 474 and 531 (they vanish if D8 replaces the frames) | 1,280 |
| `ord_rail` | pickets; leave posts, top and bottom rail on detail | 700 |
| `east_sheets_flat_wall` | meeting bars on 105 stone-front windows | 630 |
| `row_ledge` | ends and undersides of sills and lintels above the second storey | 600 |
| `east_sheets_grille` | all upright bars (keep the two flat rails for the far view) | 520 |
| `blk_slab` on the nine generic buildings | what the retypes replace | 500 |
| `ord_stoop` | balusters | 200 |
| `east_sheets_rustic` | all (replaced by N5) | 176 |
| `row_door` | panels, arch bars | 146 |
| **Total** | | **about 4,750** |

Detail after the work: 15,158 + 2,150 (2A) - 4,750 = about 12,600. The spare pays for the plain far copies of sills and heads (`far=mesh.detail`, 16 a window) on the lower two storeys. **Leave on detail:** consoles, cornices, sill courses, chimneys, roof-edge rails, window frames as flat strips.

---

## 4. Defects in what is built now

| No. | Defect | Fix | Camera |
|---|---|---|---|
| **D1** | **Open slots over (and under) every stone window** of 468, 471, 475, 477, 479: sky or the red party wall shows through. In `east_sheets_flat_wall` the call `W.block(mesh, mat, u0, u1, gy0, gy1, -rev, 0.0, "ud")` makes the head reveal face up and the sill reveal face down, so both are invisible. | Two calls: `block(…, gy1, gy1, …, "d")` and `block(…, gy0, gy0, …, "u")` | `lng=-71.093482&lat=42.348750&yaw=180&pitch=24` (468), `lng=-71.093609&lat=42.349173&yaw=0&pitch=22` (475) |
| **D2** | **A strip of sky under the rear eave** of 471 to 479: the wall stops at y 14.9, the mansard's soffit is at 15.02. | Raise the non-front walls to 15.04 | `lng=-71.093681&lat=42.349756&yaw=-160.2&pitch=24` (from Beacon Street) |
| **D3** | **Red-brown strips on the party lines**: down the pale shop base of 468 to 474, dashed z-fighting where 468/470, 471/475 and 475/477 meet, and one down the middle of 531's single front. Both neighbours draw a 5 cm strip 6 mm proud. | One strip only, by the house with the lower id, in the storey's own material; none on 531 | `lng=-71.093628&lat=42.348763&yaw=180&pitch=24` |
| **D4** | **The seam in 531**: cornice, courses and parapet stop 4 cm short on each side, leaving a blue slot. The sheet says one elevation, no seam. | Run them to the shared line on the partner's side | `lng=-71.093755&lat=42.348035&yaw=0&pitch=16` |
| **D5** | **531's basement course crosses the service door leaf** (course y 1.1 to 1.2, door y 0.3 to 2.45). | Break it at the door | `lng=-71.093737&lat=42.348110&yaw=0&pitch=6` |
| **D6** | **475's arched entrance**: glass stands 0.17 m in front of the wall; a square slab of stone wider than the jambs behind the arch; a 7-piece arch against an 8-piece fan leaves slivers; the awning is green where the sheet says dark (`Random(1)` picks the colour). | Cut a real opening 1.5 x 2.6 plus the half-round in the wall, put the lobby door 0.4 m back, awning `row_awning` | `lng=-71.093609&lat=42.349249&yaw=0&pitch=8` |
| **D7** | **Brown spikes above the mansards**: `mansard_top` (L3858) closes a shared side with a rectangle that sticks out past the slope. | Trapezoid that follows the slope, or a coped party wall 0.3 m above it | as D1 for 475; `s7/sheet.png`, picture c |
| **D8** | **Windows like picture frames** on 470, 472, 474 and 531: frames stand 0.135 to 0.15 m proud, only to clear the lit quads at 0.12. The sheets say shallow reveal (terrace) and deep (531). On 470 to 474 the painted bars are pale; the sheet says dark. | `light_windows(…, out=0.01)`, then kit casings 0.05 proud and dark sash bars over the pale ones | `lng=-71.093427&lat=42.348671&yaw=99&pitch=10` |
| **D9** | **No way into any of the five shops**; the oriel's sloped foot (0.7 m) covers part of the sign band; a blade sign's bracket runs into it. | S1; foot 0.45 m high; move the bracket 0.5 m along | `lng=-71.093695&lat=42.348676&yaw=-180&pitch=6`, `lng=-71.093500&lat=42.348676&yaw=-180&pitch=6` |
| **D10** | **Doors pasted over painted windows** on 60 Charlesgate West and 491: the window's sill crosses the leaf, its bars show above the hood, and at night its lit quad covers the door. | Leave that bay blank (`BLANK_U`) and unlit, then set the door in it | `lng=-71.093104&lat=42.349987&yaw=0&pitch=18`; night `lng=-71.093141&lat=42.350036&yaw=0&pitch=16&hour=21`; 491 `lng=-71.094333&lat=42.349173&yaw=-4.6&pitch=16` |
| **D11** | **Gryphon House**: lancets on pale stone, slab door, bay dark at night (`add_bay`, L3984, never lights its windows). | A5, then light the bay | `lng=-71.093141&lat=42.350077&yaw=12.5&pitch=6` |
| **D12** | **485 has no entrance.** | A1 | `lng=-71.094145&lat=42.349246&yaw=0&pitch=6` |
| **D13** | **461 has a shopfront and canopy**; the survey reads "no shopfronts, no awnings, no sign bands" on this side. | A2 | `lng=-71.092946&lat=42.349173&yaw=23.2&pitch=14` |
| **D14** | **Newbury 523, 525, 533, 535**: church windows and shop glass, on the alley side as well. | A4 | `lng=-71.093962&lat=42.348039&yaw=0&pitch=12`, `lng=-71.093561&lat=42.348048&yaw=0&pitch=12`; alley `lng=-71.093409&lat=42.348332&yaw=86.9&pitch=16` |
| **D15** | White sparkle along the vertical splits of the stone walls (window columns and plain walls split at different heights); AC boxes overlap the sills. | Split the plain walls at the same heights, or overlap by 2 mm; lift the AC units to the sill top | `lng=-71.093786&lat=42.349177&yaw=0&pitch=24` |
| **D16** | Slots of sky between neighbours' cornices at party lines: 485/487/491, 533/535, 523/525. | Run the cornice to the shared line where the neighbour is as tall | as D12 with `pitch=16`; D14 cameras |
| **D17** | Night: no lamp at any of the 20 entrances; shop glass is one flat orange sheet; 475's lobby is dark; 531's arched windows light only the rectangle, not the fan. | `K.lantern` with `K.glow`; a dark display back and a ceiling line behind the shop glass; light the fan | `lng=-71.093628&lat=42.348732&yaw=180&pitch=14&hour=21`, `lng=-71.093609&lat=42.349218&yaw=0&pitch=12&hour=21`, `lng=-71.093755&lat=42.348075&yaw=0&pitch=14&hour=21` |

`refs/survey/b5/OPEN-ITEMS.md`: its items for this area (mansards, turrets, flat fronts east of Kenmore, the three sheets) are already built. Nothing there is still to do.

### Seen, but not this area's code

- 465 and 469 Commonwealth Avenue (`relation/9712505`, `relation/9712507`) also have shopfronts on the side with none.
- `src/trees-landscape.js`, section 5: shrubs 0.4 to 0.65 m high stand in front of 531's service door. New doors on 523 to 535 will meet the same shrubs.
- `add_door` and `blk_facade` put any generic building's door over a painted window (D10), campus-wide.
- `light_windows` at 0.12 m proud would cover the kit's sashes at night, campus-wide (section 0).
- `configure_context` gives every untagged building on `SHOP_STREETS` a shopfront.
- The mapped Beacon Street sidewalk touches 475's rear wall line in `ground.json`.

---

## 5. What stays unresolved, and what to use instead

| Open question | Use |
|---|---|
| Which facade is 470, 472 or 474, and which is 471, 477 or 479 | The three of each alike, as now. Differ only in door style and lamp. |
| Which south house carries the "muted green" cornice | None. Do not pick one. |
| Which side each oriel or bow is on | The present seeded side |
| Whether 485 had its own gable, and where the pair's doors stand | Mirror of 487 |
| Storeys of 485 and 487 | The row type's count under a 12.0 m cornice |
| Fronts of 491, 60 Charlesgate West, 523, 525, 533, 535 Newbury: material, storeys, use | Plain brick for all, no shops, no gables, no bows |
| Heights of the untagged buildings (12.0 and 12.2 m) | They are the generator's default for three levels, not data. Keep them. Only 531 has a sheet that supports 12.0. |
| Gryphon House: architect, shape of the entrance, four or five storeys | Brownstone, one round-arched door, present height |
| Real depth of the south terrace's areaways against the shop glass | Flush gratings and short rails beside the house doors (S7) |
| Exact mouldings, console carving, 475's carved blocks | The kit's ogee cornice, plain scroll consoles, a plain rosette |
| All rear walls | Plain brick, one-over-one windows, one steel door, meters, downspout |

**Web sources used**

- READ, Gryphon House: bostonmagazine.com/best-of-boston-archive/2002/the-gryphon-house; iloveinns.com/the-gryphon-house-id8559.html.
- READ through search text only (the SAH page refused the request), 485-487 and 461-471 Commonwealth Avenue: SAH Archipedia MA-01-WB2.
- READ through search text only, weak and in conflict with each other, 60 Charlesgate West: the Compass listing for unit 3C (1895, "brownstone", 16 residences) and RentHop (brick walls, but 1999 and 5 storeys).
- Nothing published was found for 468 to 479 or 491 Commonwealth Avenue, or for 523 to 535 Newbury Street.

**Scratch tools** (they write nothing to the repository), in (a scratch file, not in the repository): `drive.py` counts triangles by building and function into `out.json`; `retype.py` tries the section 2A retypes A1, A2, A3 and A5 (its generator copy in `repo/` carries A1's two changes); `kit_try.py` shows what the kit's `painted()` finds on these twenty; `cam.py` turns world metres into a camera line.

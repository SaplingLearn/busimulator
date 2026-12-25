> Survey notes for the building detail pass, area `kenmore_towers`, written 22 December 2026 from public sources, the map and the
> code of that day. Line numbers of tools/make_building_models.py have moved since: search for the function names.
> The rulings in docs/plan-realism-pass.md win over these notes. READ: has a source. LOOK: seen in a photo. ESTIMATE: ours.

# Dossier: area "kenmore_towers" (15 buildings, close-tier allowance 80,000 triangles)

Code read at commit 3bb485e. Nothing in the repository was changed.
Pictures: (a scratch file, not in the repository) `s1` to `s5` (day), `spots` (the real fronts of the buildings the first pass missed), `night` (21:00). Each has a `sheet.png`.
Confidence words: READ (a published text, a filing or map data says it), ESTIMATE (mine), NOT RESOLVED.
Every size below is an ESTIMATE from ordinary building practice unless it says READ. Nothing was measured from Google 3D or satellite views. No picture is to be copied.
Camera lines go to `node tools/shoot.cjs <port> <outdir> --sheet 'name=view=street&lng=..&lat=..&yaw=..&eye=1.7&pitch=..' ...` (add `--hour 21` for night).
Line numbers are for `tools/make_building_models.py`.

**The one thing to know.** Seven of the fifteen buildings wear the wrong clothes: Kenmore Tower, Braemore, 10 Kenmore Street, Kenmore Abbey, Kilachand Hall, the hotel's Newbury Street wing and the footbridge. Sashes and door handles will not rescue them. Do section 2A first. It costs almost nothing.

---

## 1. The fifteen buildings

Triangles now, measured by running the unmodified generator. Close is 0 everywhere. Counter script (writes nothing to the repository): `cd (a scratch file, not in the repository) && PYTHONDONTWRITEBYTECODE=1 python3 probe.py`.

| id | mesh | detail | lit windows |
|---|---|---|---|
| `way/29650741` | 1,385 | 7,096 | 592 |
| `way/93458629` | 1,250 | 7,268 | 303 |
| `way/822618764` | 64 | 172 | 8 |
| `way/29718583` | 570 | 2,490 | 626 |
| `way/29949187` | 342 | 1,148 | 182 |
| `relation/11293728` | 490 | 280 | **0** |
| `way/29613388` | 230 | 1,186 | 501 |
| `way/29863053` | 462 | 1,522 | 891 |
| `way/29806578` | 518 | 1,784 | 129 |
| `way/29952155` | 1,745 | 1,516 | 476 |
| `way/242272535` | 442 | 2,340 | 567 |
| `way/316156067` | 726 | 3,706 | 234 |
| `way/29715237` | 196 | 1,490 | 255 |
| `way/29716750` | 146 | 1,356 | 171 |
| `way/29626354` | 339 | 1,112 | 110 |
| **area** | **8,905** | **34,466 (must not rise)** | |

| id | name, address | type | has now | what most breaks the illusion up close | items |
|---|---|---|---|---|---|
| `way/29650741` | Hotel Commonwealth, 500 to 528 Commonwealth Avenue, the block on the square | 2003 hotel over shops, French Empire dress; `landmark_named_east_hotel` | 5 painted brick storeys, glazed shop base, cornice with modillions, slate mansard with false dormers | 100 m of one identical glass front under one unbroken red board, and not one shop door on Comm Ave; no bay windows; the T entrance is missing | A6, A7, H1 to H8, D3, D4, D14, D15 |
| `way/93458629` | Hotel Commonwealth, the Newbury Street wing, 565 Newbury Street | 2015 modern wing over parking; same function | The same mansard, dormers and modillions, shop glass, a 92 m canopy | A 2015 building dressed as the 2003 one; shop glass where the garage is | A5, N1 to N5, D5 |
| `way/822618764` | Footbridge between the two hotel blocks, over Private Alley 939 | enclosed bridge; generic | A 12.2 m brick house standing on the ground, with a panelled front door | It plugs the alley that should pass under it | A4, F1, D2 |
| `way/29718583` | Kenmore Abbey, 486 to 490 Commonwealth Avenue, corner of Kenmore Street | 1914-16 hotel, now apartments; generic | 10 plain brick storeys, thin stone cornice, flat roof, canopy, door | No green tile mansard, no terracotta; the window behind the door shows through it | A2, B1 to B9, D6 |
| `way/29949187` | 10 Kenmore Street, corner of Newbury (once Hotel Wadsworth, then Wadsworth Hall) | 1901-02 apartment house, 7 storeys; generic | Pale stone with pointed church windows, shop glass, 30 m canopy, door on Newbury | Gothic lancets on an apartment house; its front door is on the wrong street | A3, W1 to W6, D7 |
| `relation/11293728` | Braemore, 464-466 Commonwealth Avenue, corner of Charlesgate West | 1916-17 luxury apartment hotel, 8 storeys; generic | A modern precast grid | Wrong century; the largest dark wall on the avenue at night | A1, R1 to R7, D8 |
| `way/29613388` | Kenmore Tower, 566 Commonwealth Avenue | 1966-68 co-op slab, 13 storeys; generic | Pale stone, pointed Gothic windows, canopy | Church windows on a 1960s tower; no balconies | A1, K1 to K7, D1 |
| `way/29863053` | Kilachand Hall (once Shelton Hall), 91 Bay State Road | 1923 hotel, U-shaped to the street, 9 storeys; generic + `SPECIAL` | Faded brick, nine equal floors, arched ground storey | The entrance court has no door; a house door and canopy sit on the end of one wing | A3, S1 to S7, D9 |
| `way/29806578` | Charlesview, 536 Commonwealth Avenue (shop at 534) | about 1910-12 Jacobethan apartments, 8 storeys; `landmark_named_east_charlesview` | Shaped gable, label moulds, Tudor door, plain parapet | The door is two flat brown planes; no shop | C1 to C5, D11 |
| `way/29952155` | 580 Commonwealth Avenue | 2003-04 student apartments, 11 storeys; `landmark_named_east_580` | Brick, glazed base, faceted round corner | The round corner is a bundle of fat stone posts | A7, E1 to E6, D10 |
| `way/242272535` | The Towers, 140 Bay State Road | 1958 dormitory, two 9-storey towers and a one-storey base; `landmark_named_east_towers` | Buff brick, lobby glass, three doors, a rod-hung canopy | The canopy rods end in the air; windows are flush paint | T1 to T6, D12 |
| `way/316156067` | The HoJo, 575 Commonwealth Avenue | 1963 motor hotel, now a dormitory; `landmark_hojo` | Two open parking decks, 7 ribbon floors, low lobby block | The covered driveway behind the lobby is walled up; bare beams at eye level | A4, J1 to J5, D13 |
| `way/29715237` | Danielsen Hall, 512 Beacon Street | 1925-26 Tudor apartment house, 10 storeys, free-standing; generic | Plain brick, keystones, canopy | No visible front door: the canopy hangs over a window | L1 to L6, D16 |
| `way/29716750` | 636 Beacon Street, corner of Raleigh Street | 5-storey apartments over restaurants; generic | Plain brick box, door on the Raleigh Street side | The end that faces the square is a bare window wall; three restaurants stand there | A7, P1 to P4, D17 |
| `way/29626354` | 595 Newbury Street | 4 storeys; generic | Brick over shop glass, canopy | Opaque blue shop door, flat brown "glass" | A7, Q1 to Q3, D18 |

Item letters: A = corrections to do first. H hotel, N Newbury wing, F footbridge, B Abbey, W 10 Kenmore St, R Braemore, K Kenmore Tower, S Kilachand, C Charlesview, E 580, T Towers, J HoJo, L Danielsen, P 636 Beacon, Q 595 Newbury. D1 to D20 are defects (section 4).

### Frames to work in
Lengths are of the OSM edge; the built wall stands 0.3 m outside it. "Bay" is what the generator rounds to. Use `kit.painted()` to get the walls and the exact window rectangles; never type them.

| building | wall (edge), length, bays | faces |
|---|---|---|
| Hotel, square block | e3 61.6 m, 18 bays; e4 10.2 m, 3 bays (one plane with e3); return e5 5.8 m; e6 28.5 m, 8 bays, **stands 5.8 m forward** | Comm Ave, N |
| | e8 15.7 + e9 20.8 m, 11 bays | Kenmore St, E |
| | e10 12.8, e11 21.9, e12 7.9 (bridge), e13 58.9 | alley, S, 5.6 to 6.1 m wide |
| Newbury wing | e1 35.5 + e2 35.2 + e3 30.5 m, 29 bays | Newbury St, S |
| | e0 18.1 m (W, open), e4 19.0 m (Kenmore St, E) | |
| | e5 34.4, e6 8.0 (bridge), e7 58.8 | alley, N |
| Footbridge | 8.0 m long east to west, 5.6 m across the alley; its open faces look W and E | |
| Kenmore Abbey | e12 49.7 m, 17 bays, N; e11 31.3 m, 11 bays, W (Kenmore St); e10 23.7 + e2 19.2 m, S alley, 5.1 m wide; light courts e5 to e9; E mostly party | |
| 10 Kenmore St | e0 20.7 m, 6 bays, W (Kenmore St); e5 33.1 m, 10 bays, S (Newbury); E 20.7 m (parking lot); N 33.1 m, 5.1 m from the Abbey | |
| Braemore | N 27.9 + 5.3 + 7.2 m, 15 bays; **E 57.1 m, 20 bays (Charlesgate West)**; S 33.9 + 4.4 m, 14 bays (Newbury); W court 36.7 m | |
| Kenmore Tower | N 49.8 m, 15 bays; S 49.8 m, 15 bays; W 22.7 m; E 22.7 m, 7 bays | |
| Kilachand | S: wing ends e0 13.1 m and e4 12.6 m, court back e2 17.4 m, court sides 6.6 and 6.9 m; N (river) the same shape, court 12.7 m deep; W 32.8 m (5 m gap); E 32.6 m (3 m gap) | |
| Charlesview | N 14.2 m, 5 bays; rear 15.1 m; sides party | |
| 580 Comm | N 32.2 m, 11 bays; W 22.2 m, 8 bays; corner facets e8 to e12, 2.1, 2.0, 2.1, 1.8, 1.5 m | |
| The Towers | N: tower ends 17.1 and 16.7 m, base 30.1 m, 10 bays, 5 m further back; W 31.1 m; E 29.3 m; S 17.0 / 30.1 / 16.8 m | |
| HoJo | N 66.4 m; slab S 9.3 + 18.7 and 20.0 + 7.9 m; lobby block S 19.1 m, sides 7.4 and 7.2 m | |
| Danielsen | S (Beacon St) 31.3 m, 11 bays; N 30.6 m; E and W 23.2 m; all open | |
| 636 Beacon | S end e4 19.7 m, 7 bays, open to the square; E 35.3 m on Raleigh St; W 35.3 m; N 17.2 m | |
| 595 Newbury | S 30.8 m, 11 bays; W 14.8 m; chamfer 4.5 m; E 10.5 + 5.8 m; N alley 27.4 m | |

Storey lines (from `storey_lines`; build from the function, not from these numbers): Hotel -0.2, 4.25, 7.59, 10.93, 14.27, 17.6. Wing -0.2, 4.72, 8.16, 11.6. Charlesview -0.2, 3.78, 6.86, then +3.07 to 25.3. 580: -0.2, 3.74, 6.82, then +3.08 to 34.5. Towers -0.2, 3.05, 5.57, then +2.52 to 23.2; base roof 4.1. HoJo decks to 5.2, seven floors to 23.1; lobby 3.8 and 7.7. Kenmore Tower -0.2, 3.43, 6.26, then +2.84 to 37.5. Abbey -0.2, 3.76, 6.84, 9.93, then +3.08 to 31.5. Braemore -0.2, 4.41, 7.97, then +3.55 to 29.3. 10 Kenmore St -0.2, 4.42, 7.97, 11.52 to 25.7. Kilachand -0.2, 4.4, 7.96, 11.52 to 32.9. Danielsen -0.2, 4.39, 7.96 to 36.5. 636 Beacon -0.2, 4.47, 7.98 to 18.5. 595: -0.2, 4.14, 7.33, 10.51, 13.7.

### What is published (new against refs/survey)

**1. Filed sizes.** BU Institutional Master Plan 2013, Tables 3-3 and 3-4 (bu.edu/community/files/2012/09/BU-IMP-1-17-13.pdf). READ.

| building | year | storeys filed | height filed | game roof now |
|---|---|---|---|---|
| 91 Bay State Rd (Kilachand) | 1923 | basement + 9 | 95 ft 6 in (29.1 m) | 32.9 m |
| 140 Bay State Rd (Towers) | 1958 | basement + 9 | 79 ft 2 in (24.1 m) | 23.2 m |
| 512 Beacon (Danielsen) | 1926 | basement + 10 | 103 ft (31.4 m) | 36.5 m |
| 575 Comm Ave (HoJo) | 1963 | basement + 8 | 60 ft (18.3 m) | 23.1 m |
| 580 Comm Ave | 2004 | basement + 11 | 116 ft (35.4 m) | 34.5 m |

Heights are the lead's decision; the contract keeps what is applied. Danielsen (5 m too tall) and Kilachand (4 m) are worth asking about. The HoJo figure cannot hold eight storeys over two decks, so leave it.

**2. Hotel Commonwealth.** Its first fibreglass front failed. It was replaced by cast stone in "a return to the original design", with "new bay windows and a copper roof" and eleven new shops along the base, some with patios on the sidewalk. READ, Daily Free Press ?p=49374. "French Empire style, similar to the Kenmore Abbey apartments right next door". READ, Daily Free Press ?p=37936. "Street-level storefronts, projecting columns of bay windows (oriels), ascending to an attractive mansard roof". READ, celebrateboston.com/hotel/commonwealth.htm. This replaces the survey's "cast fibreglass".
**3. The T entrance.** OSM puts Kenmore station's "Commonwealth Avenue" street entrance on the hotel's Comm Ave wall, exactly where e3 meets e4 (-71.095520, 42.348619), at street level, not wheelchair-accessible, with a 4 m wide stone-paved path from the sidewalk to it. READ (map data). It answers the open question in refs/survey/b5/06-transit.md, "which side the hotel entrance is on". That path is already in `public/data/ground.json`, so today it runs into shop glass.
**4. Uses along the hotel base.** A restaurant at 528, 7 m from the west end; a camera shop at 514, 38 m from the west end. READ (map data). Do not use the names.
**5. The Newbury wing.** Added in 2015 by Group One Partners over the parking behind the hotel, 96 rooms, floor-to-ceiling windows, joined by an enclosed footbridge. READ (lodgingmagazine, hotel trade press). OSM: 4 levels, multi-storey parking, the garage entrance on Newbury at -71.095401, 42.348110, where e2 meets e3, with a two-lane concrete drive and bollards; two benches against the wall at 10 and 19 m along e2; low planting along the front. READ (map data).
**6. The footbridge.** OSM: a covered bridge, one level up; the alley runs under it, tagged covered. READ (map data).
**7. Kenmore Abbey.** Hotel Kenmore, Blackall, 1914-16. "Distinctive green tile mansard roof and terracotta detailing" and a third-floor copper-clad bridge over the rear alley to Wadsworth Hall. READ, architecturalteam.com/?p=2784 (POAH's own page says second floors). It contradicts survey 8c, which says the only mansard here is the hotel's. A small music shop at 486, at the east end of the Comm Ave front. READ (map data).
**8. 10 Kenmore Street.** Hotel Wadsworth, opened 1901-02 as residential apartments; "exterior of the building remains unchanged from its original construction". READ, grahmjuniorcollege.com. OSM gives address 10, so its front door is on Kenmore Street. READ.
**9. Braemore.** 1916-17, Blackall, Clapp and Whittemore. READ (SAH and Back Bay Houses, through search extracts). Survey 8c, type F: flat front, no stoop, one recessed entrance, a regular grid of windows, stone-capped parapet. READ/ESTIMATE. No shop east of 468. READ (refs/survey facades.json).
**10. Kenmore Tower.** 13-storey co-op of 1966-68, brick, floor-to-ceiling windows and private balconies; two of the balcony units overlook Fenway Park, so they are on the south side; concierge; underground parking. READ (sale listings). OSM: a one-lane concrete drive runs down past its **east** wall, sloping down from the front to the back, with a chain across it at the rear. READ (map data). This settles OPEN-ITEMS (h)13: the 38.4 m geometry is this building's.
**11. Kilachand.** The Sheraton, 1923, Strickland, Blodget and Law; U-shaped, belt courses, Federal Revival ornament. READ (SAH extract). A patio in front, limestone over the front entrance with old lettering (keep a BLANK panel), a rooftop ballroom later enclosed in glass. READ (BU Today 2012, Wikipedia). OSM puts the dining hall behind the court, 1.8 m from its east corner. READ.
**12. Danielsen.** Maryland Apartments, 1925-26, Charles R. Greco: ten storeys, "design is Tudor, with a facade of brick and limestone". READ, backbayhouses.org/512-beacon.
**13. The Towers.** "Two handsome brick shells thrusting up nine stories". READ (BU Bridge, 1999). Old steel windows replaced with aluminium ones, here and at 575. READ (BU master plan, 9.3.6).
**14. The HoJo.** Opened November 1963, 150 rooms, 135-car garage. READ (Wikipedia). OSM: multi-storey parking under the whole slab with four mapped vehicle entrances, and a **one-way driveway that passes covered through the lobby block's rear**, from its east side to its west side. READ (map data). Its centre line lies about 7.3 m behind the lobby block's Comm Ave wall, the whole width of the block.
**15. 636 Beacon Street.** It is **not** the Myles Standish Annex, as survey 8c supposes. The Annex is 632 Beacon, three storeys and basement (BU filing of December 2015, READ). OSM gives this one 636 Beacon and three restaurants, all within 8 m of the end that faces Beacon Street. READ (map data).
**16.** 580 Comm Ave: 220 apartments, 2003-04 (READ); its round corner is in the map outline (READ, map data). 595 Newbury: nothing published found.

---

## 2. Work list, in the order a walking player notices

Close triangles sum to 80,000. Pieces moved from detail (section 3) count inside these numbers.

| building | close | building | close | building | close |
|---|---|---|---|---|---|
| Hotel, square block | 13,500 | Hotel, Newbury wing | 5,500 | Danielsen | 3,500 |
| Kenmore Abbey | 10,500 | 10 Kenmore St | 5,500 | Charlesview | 3,200 |
| Braemore | 8,500 | The Towers | 4,500 | 636 Beacon | 2,200 |
| Kilachand | 7,000 | 580 Comm Ave | 4,000 | 595 Newbury | 1,500 |
| Kenmore Tower | 6,500 | HoJo | 3,500 | Footbridge | 600 |

New geometry goes in `tools/closeup/kenmore_towers.py` (`PLAIN`, `BUILDINGS`, `finish(mesh, b, ctx, vols, top)`), shared pieces from `tools/closeup/kit.py` (on the kit branch when I read it: (a scratch file, not in the repository); read `example.py` there first). Check names and costs once it is merged.

**Tier.** Everything is `mesh.close` unless an item says otherwise. The densest 25 m cell, the Kenmore Street corner where four of these buildings meet, carries about 7,000.

**Rules that matter here**
- The night quads of `light_windows()` lie 0.12 m off the wall. A bar that stands out less is swallowed at night. Put meeting rails, mullions and muntins **0.13 to 0.15 m** proud on every window that can light up.
- Never lay an opaque quad over a pane.
- Nothing below 2.2 m stands out more than 0.3 m. On Kenmore Street, on both Newbury fronts and on Charlesgate West the footway runs 1.0 to 1.4 m off the wall: keep to 0.15 there.
- After any style change, run the counter again: sills and lintels of `blk_windows` are most of the detail tier.
- No name, logo or lettering on any sign, awning, canopy or plate. Blank panels and plain street numbers only.
- Bricks, mortar and stains come from the wall-surface work (branch realism/surface). Do not model them.

**New colours for `PLAIN`** (ESTIMATE unless marked): `kt_caststone` #DED7C9 (survey), `kt_copper` #5F8C7B (survey), `kt_tile_green` #5E7A62, `kt_tile_shadow` #4A6250, `kt_terracotta` #D8CDB4, `kt_limestone` #CFC8BA, `kt_joint` #8F887A, `kt_concrete` #B8B2A6, `kt_alum` #A9ADAE, `kt_dark_frame` #34373A, `kt_void` #1C1D1F.

### 2A. Corrections first (mesh and detail; no close triangles)

Do them in this order.

**A1. Two wrong centuries.** (Kenmore Tower is built since, see `refs/survey/kenmore-buildings.md`: the stack places given here for it are wrong.) Style is picked by a hash in `style_for` because the ids are not listed. Add entries to `SPECIAL` (15846).
- Kenmore Tower `way/29613388`: `style="brick"`, a plain upper band, `B_LOBBY` base, bay 3.3; `BLK_NOTES` `cornice=False`, a flat metal-capped parapet 1.0 high. `SPECIAL` takes `style`, `bands`, `tint`, `lit` and `top_band`. If the plain brick band shows painted keystones, cover them with a flat lintel (`K.head`). The pointed windows go. Brick is READ; its colour is NOT RESOLVED, use the plain red of the avenue.
- Kenmore Tower **balconies**, `mesh`: slabs 2.6 x 1.2 x 0.18 m at every floor from storey 1 to 12, on the south wall, four stacks at bays 3, 6, 10 and 13 of 15; and two stacks on the north wall at bays 4 and 12. Slabs 0.05 below each storey line. About 720 triangles. That there are balconies is READ, and that some face south is READ; the stacks are an ESTIMATE.
- Braemore `relation/11293728`: `style="brick"`, `B_BRICK` over `B_BRICK_GROUND`, bay 2.8, stone cornice on, no shop band, canopy kept. It gets its lit windows back, because this band registers them and the concrete one does not.

**A2. Kenmore Abbey's roof** (`mesh`, about +330; dormer faces on detail, about +700). READ: a green tile mansard. Where it starts: NOT RESOLVED. Use the top two storeys (25.3 to 31.5): stop the brick wall at 25.3 with a terracotta cornice 0.5 high, 0.45 out; slope the roof back 1.9 m to 31.5; flat deck behind. `configure` already knows `v.roof = "mansard"`; or reuse `named_east_mansard` (15327) with tile colours and one dormer per second bay, two rows on the N and W walls. Do not run it round the light courts. The overall height stays.

**A3. Doors on the right walls.** `add_door` / the volume's door choice.
- Kilachand: from wing end e0 to the **middle of the court's back wall e2** (-71.097013, 42.350263). Ground storey: square-headed windows in pale stone, not the pointed `B_HOTEL_BASE`; use `B_BRICK_GROUND` with a `kt_limestone` facing on detail between the openings. Top storey (29.4 to 32.9): set back 1.5 m and glazed on the middle block only (READ: ballroom enclosed in glass; its extent ESTIMATE). Mesh about +60.
- 10 Kenmore Street `way/29949187`: `style="brick"`, `B_BRICK` / `B_BRICK_GROUND`, no shop band, no 30 m canopy, stone belt and cornice; door to the **middle of the Kenmore Street wall e0** (-71.094864, 42.348203). Brick is an ESTIMATE; materials NOT RESOLVED.

**A4. Two passages that are walled up.**
- Footbridge: replace the 12.2 m block by a box from y 7.4 to 11.3 (soffit to roof) across the alley, flush with the hotel's third level; no door, no ground walls; collision only above 7 m: a `Volume` has a `base` (the building part's min_height), so give this one 7.4 and let `ctx.record(ring, 7.4, 11.3)` follow it. Check that `add_door` is skipped for a raised volume. That the alley passes under it is READ; which storey it joins is NOT RESOLVED (4.6 to 8.0 would be the next best guess: never lower, trucks pass here). If the player still collides, tell the owner of the collision grid.
- HoJo lobby block: the ground storey behind the lobby is a **covered drive**. Shorten the ground storey to the front 5 m and leave the rest open from side to side, 4.5 m wide and 3.4 m clear, under the upper storey: two dark side walls, a soffit, four square columns 0.45 at the openings. `landmark_hojo`, the `else` branch for the low volume. Mesh about +40. Its position is READ.

**A5. The hotel's Newbury wing** `way/93458629`. In `landmark_named_east_hotel`, branch on the id: no `named_east_mansard`, no `named_east_modillions`, `v.canopy = False`, no cornice; walls to the present top of the masonry plus one storey, so the outline height of 15.7 m stays; flat metal coping. Saves about 970 mesh and 4,750 detail. The upper windows must read tall (READ: floor to ceiling): use the tallest plain band that the atlas has. Cladding: NOT RESOLVED, use a quiet pale panel (`kt_caststone`) over brick piers.

**A6. The hotel's bay windows** `way/29650741` (`mesh`, about +420). READ that they exist and rise in columns from above the shops to the mansard; number and place NOT RESOLVED. ESTIMATE: three-sided oriels one bay wide, 0.75 m deep, front 1.9 m, from 4.6 to 17.0 m, at bays 3, 8, 13 and 17 of e3 + e4 counted from the west, bays 2 and 7 of e6, bays 3 and 9 of the Kenmore Street wall. Cast-stone aprons between storeys, a shallow copper hood on each. Each gets a glazed face with `light_windows`, or the wall behind keeps its lights and the oriel hides them.

**A7. No shopfronts in service alleys, no posts on short facets.** Hotel S walls e10 to e13, Newbury wing N walls e5 to e7, 595 Newbury N wall, Charlesview rear: plain brick ground storey with a granite foot, no glass band, no sign board. 580 corner facets e8 to e12: drop the two 0.6 m stone pilasters on each facet, make one curved stone sill and one curved head (saves about 400 mesh). 636 Beacon: shop band on the S end only, residents' door stays on Raleigh Street.

### 2B. Close work, by building

#### Hotel Commonwealth, square block, 13,500

**H1. Eleven shopfronts, Comm Ave and Kenmore Street, 37 bays (4,500).** READ: eleven shops. Split the base into 11 fronts of 2 to 5 bays, with a cast-stone pier 0.6 wide between them, and give each its own bulkhead height (0.35 to 0.6), frame colour (dark green, black, bronze, brown) and board.
- Per bay: frame 0.06, bulkhead panel, transom bar at 2.7, two mullions, 0.14 proud, 42 triangles.
- Each front: a pair or a single glazed door 0.91 x 2.13, recessed look by a dark jamb, push bar at 0.97, vertical pull, closer, threshold.
- Boards: blank, 0.5 to 0.65 high, 0.08 out, moulded edge, in muted dark colours instead of the one red band; three fronts get a striped or plain awning 0.9 out at 2.6 m; two goosenecks over each board, lit at night (`glow`).

**H2. The T entrance and the hotel's door (1,000).** `mesh.detail` for the canopy slab, the rest close.
- T entrance: 4.0 m wide zone centred on the joint of e3 and e4 (-71.095520, 42.348619). READ position, street level. An opening 3.6 x 2.9 with cast-stone jambs 0.4 deep in look, two pairs of aluminium doors 0.91 x 2.13, a lit ceiling behind the glass all evening, blank dark plate 3.0 x 0.45 above; steel kick plates; do **not** make a lit disc or a T of any kind.
- Hotel door: middle of e6, a pair of glazed doors with sidelights, canopy 3.4 x 1.2 at 3.0 m, two wall lanterns, mat. Position ESTIMATE.

**H3. Oriel windows, 8 columns x 4 storeys (1,500).** Front pane frame and meeting rail, two narrow side panes, a cast-stone sill moulding and a panel in each apron, copper drip at the hood.

**H4. Upper windows, 34 bays, storeys 1 to 4, paired (3,300).** Storey 1: 68 sashes at 26 triangles (frame, meeting rail, sill with drip). Storeys 2 to 4: 204 sashes at 7 (meeting rail and bottom rail only).

**H5. Cast-stone base and belt (900).** Piers: plinth 0.3, level joints every 0.6, cap at 3.9. Moulded band under storey 1 with a drip, joints every 1.4.

**H6. Cornice (400).** Bed mould under the modillions and a crown profile on the street walls. Remove the modillions on the alley (section 3).

**H7. Mansard (900).** Slate courses as thin shadow lines 0.25 apart on the lowest 1.5 m of the slope, a moulded sill and head on each street dormer, a copper ridge roll 0.12 (READ that there is copper; where is NOT RESOLVED).

**H8. Alley wall and services (1,000).** Steel double doors with a wall pack at three places, two louvres 1.5 x 1.0, two downspouts, gas meter group, conduit, sprinkler connection with alarm bell on Kenmore Street, hose bib, camera over each door.

#### Kenmore Abbey, 10,500

**B1. Entrance, middle of the Comm Ave front (1,400).** Now a door over a window (D6). Clear the painted window, its sill, lintel and lit quad behind it. Pair of glazed wood-look leaves 0.91 x 2.2, sidelights, transom in five lites, terracotta case 0.35 wide with a small cornice and a blank panel, marquee 4.2 x 1.8 at 3.2 m hung from two wall rods with small rosettes, row of downlights under it, two lanterns, brass handrail, intercom at 1.35, sprinkler connection to the left. Case and marquee form: ESTIMATE.

**B2. Ground storey, N and W, 27 bays (2,300).** Terracotta facing: joints 0.9 x 0.45, plinth 0.5 of granite with a sloped top; windows with casing, sash, sill, 60 triangles each. The last two bays at the east end: one small shopfront with a single door and a blank board (READ that a shop is there; its form ESTIMATE).

**B3. Mansard edge and dormers (1,500).** Tile rows on the lowest 1.6 m of the slope, 0.3 high rounded noses in two greens; terracotta dormer heads and sills on N and W; ridge roll.

**B4. Terracotta courses and cornice (1,300).** String course at 3.76 and 6.84, cornice at 25.3 with dentils (0.09 x 0.07 at 0.13 m) on N and W. Dentils ESTIMATE.

**B5. Storey 1 windows, N and W, 28 (1,100).** Six-over-one sash, 40 triangles. Sash pattern ESTIMATE, common for 1915.

**B6. Storeys 2 to 7, N and W, 168 windows (1,350).** Meeting rail and sill nose, 8 triangles.

**B7. The copper bridge (350, plus about 30 on `mesh`).** READ: copper-clad, over the alley to 10 Kenmore Street, third floor. A closed box 1.8 wide, 2.6 high, y 6.9 to 9.5, between e10 and the neighbour's N wall; standing seams every 0.45, one window with a frame each side, a drip edge, copper gone green. Where along the alley: NOT RESOLVED; put it 6 m from Kenmore Street so that it shows from there.

**B8. Alley walls and light courts (750).** Windows on the alley, storeys 0 to 2, 45 at 10 triangles; steel door with lamp; downspouts; a fire-escape is **not** to be added.

**B9. Corner of Kenmore Street (450).** Quoin-like terracotta blocks to 3.7 m, street-number plate, hose bib, vent hoods.

#### Braemore, 8,500

**R1. Entrance on Comm Ave (1,300).** Recessed: jamb and soffit 0.3 deep in look, panelled dark-wood pair with glazed upper halves, transom, limestone case with a flat entablature and one keystone, two lanterns, canopy 3.0 x 1.4, intercom, blank plate. One recessed entrance is READ (type F); its details ESTIMATE.

**R2. Limestone ground storey, N, E and S, 49 bays (1,500).** Level joints every 0.45, granite foot 0.5, moulded cap at 4.3. Extent of the stone ESTIMATE.

**R3. Ground windows, 48 (2,100).** Casing, one-over-one sash, sill, flat head: 44 triangles. On Charlesgate West the footway is 1.1 m off the wall: this is the wall people see closest.

**R4. Storey 1 windows, N and E, 35 (900)**, 26 triangles; **R5. storeys 2 to 6, N and E, 175 (1,400)**, 8 triangles.

**R6. Belt courses and cornice, N and E (800).** Belts at 4.41 and 25.7, cornice with a bed mould, stone parapet cap with joints. No swags or cartouches: a postcard record calls the building ornate, but what the ornament is stays NOT RESOLVED.

**R7. Newbury side and court (500).** Two steel doors with lamps, downspouts, dryer and boiler vents, gas meters, louvre.

#### Kilachand Hall, 7,000

**S1. Entrance court (1,500).** Back wall of the court. Limestone frontispiece 5.4 wide x 5.2 high (READ: limestone over the entrance): two flat pilasters, entablature, a **blank** panel 2.8 x 0.45 where the old lettering is; pair of glazed doors with sidelights and transom; two lanterns; two low steps; mat. The court floor belongs to the ground's owner; the steps stand inside the court, so they block nobody.

**S2. Limestone ground storey (1,000).** Joints, granite foot, moulded cap, on the S side and the wing ends; plain on W and E.

**S3. Ground windows, 38 (1,700)**, 44 triangles: casing, six-over-six sash, sill.

**S4. Storey 1 windows, S and N (1,200)**, 76 sashes at 16; **S5. storeys 2 and 3, S side (550)**, 68 at 8.

**S6. Belt courses (500).** READ: horizontal belt courses. Profiles at 7.96 and 29.4; ESTIMATE of the levels.

**S7. Glazed top floor and services (550).** Mullion caps on the glazed storey, coping, two downspouts in the court corners, sprinkler connection, kitchen louvre on the W side (dining hall READ).

#### Kenmore Tower, 6,500

**K1. Balcony railings (1,450).** WRONG: the fronts are solid concrete with one dark rail above (photos, 25 December 2026). Storeys 1 and 2, 12 balconies: steel pickets 0.016 at 0.11 as single quads on three sides, top rail at 1.07, posts, 104 triangles each. Storey 3: pickets at 0.33, 33 triangles. Every balcony also gets a top and bottom rail on detail, 12 triangles, so that they do not vanish at 50 m.

**K2. Lobby and entrance (1,400).** WRONG: a deep concrete portal two storeys high with steps, no flat canopy. Middle of N. Aluminium pair 0.91 x 2.13, sidelights, transom to 2.9; storefront mullions on the three lobby bays; flat canopy 0.2 thick, 5.0 x 1.6 at 3.0 m on `mesh.detail`, with six flush downlights (concierge READ, so the lobby is lit all night); buzzer panel, blank plate, mat.

**K3. Ground windows (900)**, N and S 30 bays at 30 triangles: aluminium frame, one mullion, thin concrete sill.

**K4. Windows of storeys 1 and 2, all four walls, 88 (1,230)**, 14 triangles: sliding pair, one mullion off centre, dark meeting line. **K5. storeys 3 to 5, N, 45 (360)**, 8 triangles.

**K6. Garage (500).** E wall, south end, beside the mapped drive that goes down (READ): overhead sectional door 4.9 x 2.3, clearance bar on two chains, dome lamp, small red and green signal. That the door is there: ESTIMATE.

**K7. Slab edges, coping, services (660).** Concrete floor line 0.2 high every storey to storey 3 on N, metal coping seams every 2.4, vent hoods under ground windows, sprinkler connection, hose bib.

#### Hotel Commonwealth, Newbury wing, 5,500

**N1. Parking level, 27 bays (1,600).** Between brick piers, dark openings with horizontal steel louvre screens 2.6 high over a 0.9 m wall. The parking is READ; the screens ESTIMATE.
**N2. Garage entry (500).** Where e2 meets e3 (-71.095401, 42.348110), 6.0 wide x 2.6 high for the mapped two-lane drive (READ): jambs, dark inside, clearance bar, a mirror, a lamp. No bollards from this file.
**N3. Upper windows (2,240).** S 58, E and W 22, 28 triangles: thin dark frame from floor line to 0.3 under the next, one mullion, low transom, shadow gap.
**N4. Panel joints and coping (500).** Vertical joints at every bay, level joints at the floors, coping seams.
**N5. Alley side (660).** Two steel doors with wall packs, louvres, conduit, downspouts, a small dock edge with a steel angle.

#### 10 Kenmore Street, 5,500

**W1. Entrance on Kenmore Street (1,200).** Two leaves with glazed upper panels, transom, stone case with pilasters and a flat hood 0.25 out, two steps, brass pull, intercom, number plate "10" (READ), two lanterns.
**W2. Ground windows, W and S, 16, and 4 on the parking lot (1,200)**, 60 triangles. **W3. Storey 1, 20 (720)**, 36. **W4. Storeys 2 to 5, 80 (800)**, 10. One-over-one sash, stone sills and flat stone heads.
**W5. Stone base, belts, cornice (1,180).** Granite foot 0.6, joints to 4.3, belt at 4.42 and 21.9, modest cornice with modillions 0.45 apart on W and S.
**W6. Alley and bridge landing (400).** Door, lamp, downspout, flashing round the copper bridge.

#### The Towers, 4,500

**T1. Entrance (1,100).** Middle of the base's N wall. Remove the thick stone surround; aluminium pair in the lobby glazing, transom; anchor the canopy rods into a steel bracket on the wall at 3.9 m, not above the coping (D12); fascia seams, four downlights, blank plate.
**T2. Lobby glazing (500).** `curtain_caps` on N and S, 0.14 proud.
**T3. Windows of storeys 0 and 1 (1,580)**, 88 at 18: aluminium frame, slider mullion, sill with drip (READ: aluminium replaced steel). **T4. Storeys 2 and 3 (530)**, 88 at 6.
**T5. Base coping and floor joints (400).** Metal coping, brick movement joints 0.012 every 9 m.
**T6. Side doors, services (390).** Tower-end doors as steel leaves with a vision lite, wall packs, louvre, downspout.

#### 580 Commonwealth Avenue, 4,000

**E1. Entrance (700).** Middle of N: aluminium pair, sidelights, flat canopy 2.6 x 1.2, buzzer, blank plate.
**E2. Glazed base, N, W and the corner, 19 bays (800).** Frames 42 triangles a bay, 0.14 proud. **E3. Round corner (500).** Curved sill, head and coping in five short pieces, mullions at the facet joints only.
**E4. Storeys 1 and 2, 48 windows (1,250)**, 26. **E5. Precast belts and coping (400).** **E6. Services on the W and S walls (350).**

#### The HoJo, 3,500

**J1. Decks (1,200).** Upper-deck guard: steel cap and two rails; wheel stops 1.8 x 0.12 at the front stalls; pipe runs under both ceilings; strip-light bodies under the lit strips so the lights have a source; joints in the beams at each column; clearance bars at the four mapped vehicle entrances: east end of the S side (-71.098362, 42.349379), (-71.098474, 42.349392), (-71.099034, 42.349456), and the west end (-71.099144, 42.349469). Entrances READ.
**J2. Covered drive and lobby door (1,000).** Six soffit downlights, column corner guards, curb lines, a second glazed door from the drive into the lobby; Comm Ave door as an aluminium pair with a transom.
**J3. Ribbon windows (620).** The thin mid-room bars of floors 1 to 3 move here; those above go (section 3). **J4. Spandrel panel joints, floors 1 and 2 (380).** **J5. Services (300).**

#### Danielsen Hall, 3,500

**L1. Tudor entrance on Beacon Street (900).** READ: Tudor, brick and limestone. Four-centred arch in a limestone case with a square label mould (reuse `named_east_tudor`, `named_east_tudor_door`, `named_east_labels`), plank-look pair of doors with glazed panels, strap hinges, two lanterns, two steps, a handrail. Placement ESTIMATE (middle of the front, where the canopy is now); remove the canopy.
**L2. Limestone base, 107 m round (600).** Joints, sloped water table 0.6 high: everybody can walk round this one.
**L3. Ground windows, 38 (990)**, 26: casement with a mullion and transom. **L4. Storey 1, 38 (530)**, 14.
**L5. Label moulds over the S ground windows, belt course, parapet cap (300).** **L6. Services on N and W (180).**

#### Charlesview, 3,200

**C1. The Tudor door (800).** Same arch, but moulded in two orders with a 0.12 reveal; ribbed plank leaves with a small leaded pane, ring pull, hinges, letter plate; lantern; intercom. **C2. The shop at 534 (500).** READ that a shop is there: one front two bays wide, east half of the ground storey, single door, blank board.
**C3. Mullioned windows, storeys 1 to 3, 15 (600)**, 40. **C4. Label moulds moved from detail (910), gable coping joints and a string course (200).** **C5. Rear door, meter, downspout (190).**

#### 636 Beacon Street, 2,200

**P1. Three restaurant fronts on the S end (1,000).** READ: three restaurants; one in the east half, two in the west half. Three fronts of 6 m with different frames and blank boards, one awning, a door each, menu box (blank), two goosenecks each. **P2. Residents' door on Raleigh Street (350).** Panelled door, transom, case, step, intercom. **P3. Ground windows, 24 (480)**, and belt course (200). **P4. Kitchen vent hoods, gas meter, downspouts (170).**

#### 595 Newbury Street, 1,500

**Q1. Shopfront, S and the chamfer, 13 bays (700)**, frames and one glazed door (replace the opaque blue one). **Q2. Storey 1 windows (250), belt and coping (250).** **Q3. Alley door, lamp, meters, vents, downspouts (300).**

#### The footbridge, 600

**F1.** W and E faces: a ribbon of four panes with frames 0.14 proud, metal panel joints every 0.9; underside with two channel beams and one lamp (lit at night) over the alley; flashing and a drip where it meets each hotel wall.

### 2C. The two shared budgets

**`mesh` (allowed about +1,000).** Out: wing mansard 970, 580 pilasters 400, alley shopfront blocks about 250, footbridge 30. In: Tower balconies 720, hotel oriels 420, Abbey mansard 330, Abbey bridge 30, Kilachand top 60, HoJo drive 40. Net about **-50**.

**`mesh.detail` (34,466, may not rise).** Out: see section 3, about 15,500. In: Braemore sills and lintels about 1,900, Abbey dormers 700, Tower balcony rails 860, canopies and case blocks 600, Kilachand stone facing 500. Net about **-11,000**. Use the room, if wanted, for simple shopfront posts beyond 50 m; do not fill it for its own sake.

---

## 3. Small pieces to move from `mesh.detail` to `mesh.close`, or to drop

Use `K.take(mesh, ctx, test, "detail", to=mesh.close)` to move and without `to` to remove; do it in `finish()`, not in shared functions.

| function | pieces | now | do |
|---|---|---|---|
| `named_east_modillions` (15399), wing | all | 2,560 | drop with A5 |
| `named_east_mansard` (15327), wing | 30 dormer frames and caps | 2,192 | drop with A5 |
| `named_east_modillions`, square block | alley run e10 to e13, about 41 per cent of 2,616 | 1,080 | drop; keep the street run on detail: it shows across the square |
| `named_east_mansard`, square block | dormer frames on the alley side, about 40 per cent of 2,174 | 870 | drop; keep the street ones |
| `photonics_metcalf_hojo_ribbon` (just above 10751) | thin mid-room bars, about half of 2,916 | 1,450 | floors 1 to 3 to close (620), the rest drop |
| `photonics_metcalf_hojo_lobby_bars` | bars | 468 | replace by J2 |
| `landmark_hojo` | stall lines | 168 | to close |
| `named_east_labels` (15502) | Charlesview label moulds | 910 | to close (in C4) |
| `named_east_tudor_door` (15463) | leaf pieces | 44 | replace by C1 |
| `blk_shopfront` (4311) | thin frames: hotel 900, wing 882, 580 720, 10 Kenmore St 402, 595 432 | 3,336 | replace by the `storefront` frames; keep one post a bay on detail, about 800 |
| `blk_doorway` (4238) | door panels and hardware, 13 buildings | 680 | replace by the kit doors; keep the case |
| `blk_canopy` (4293) | tie rods | 8 each | to close |
| `blk_windows` (4183) | sills and lintels of storeys 0 and 1 | about 3,000 of 13,602 | replace by kit `sill` and `head` with `far=mesh.detail` |

Keep on detail: `blk_windows` sills and lintels from storey 2 up, roof vents (`blk_roof`, 1,300), street modillions, room mullions of the HoJo.

---

## 4. Defects in what is built now

Cameras: `view=street&eye=1.7&` plus the text given. S = seen in a picture, C = from code or geometry.

| # | where | what | camera |
|---|---|---|---|
| D1 | Kenmore Tower | Pointed Gothic windows on a slab of 1968. S | `lng=-71.098850&lat=42.348975&yaw=171&pitch=14`; close: `lng=-71.098924&lat=42.348614&yaw=-9.3&pitch=6` |
| D2 | Footbridge | A brick house with a door stands in the alley and closes it; shop glass and coloured sign boards line both sides of a 6 m service lane. S | `lng=-71.095720&lat=42.348302&yaw=-90&pitch=8` |
| D3 | Hotel, Comm Ave | One red board 100 m long, one glass pattern, no door. S | `lng=-71.095901&lat=42.348734&yaw=-177.8&pitch=24`; rake: `lng=-71.096233&lat=42.348619&yaw=-107.1&pitch=12` |
| D4 | Hotel, e3/e4 | The mapped 4 m path to the T entrance ends in shop glass. C | `lng=-71.095520&lat=42.348720&yaw=180&pitch=6` (not photographed) |
| D5 | Newbury wing | A canopy 92 m long; false dormers and modillions on a building of 2015. S | `lng=-71.096239&lat=42.348081&yaw=-70.7&pitch=12` |
| D6 | Kenmore Abbey door | The sill and lintel of the window behind stick through the glazed door; at night that window's light glows through it. S | `lng=-71.094581&lat=42.348655&yaw=-178.2&pitch=6`; night: `lng=-71.094581&lat=42.348754&yaw=-178.2&pitch=24&hour=21` |
| D7 | 10 Kenmore Street | Lancets, shop band, 30 m canopy. S | `lng=-71.094477&lat=42.348100&yaw=72.6&pitch=12`; `lng=-71.094658&lat=42.348088&yaw=1.9&pitch=6` |
| D8 | Braemore | Precast grid; no lit window at night, because the concrete band registers none. S | `lng=-71.092773&lat=42.348402&yaw=91.2&pitch=24`; close: `lng=-71.092907&lat=42.348400&yaw=91.2&pitch=6` |
| D9 | Kilachand | Court without a door; door and canopy on a wing end; pointed windows. S | `lng=-71.097030&lat=42.350120&yaw=-5&pitch=16`; river side: `lng=-71.096998&lat=42.350405&yaw=174.5&pitch=6` |
| D10 | 580, round corner | Two 0.6 m stone posts on every 1.5 to 2.1 m facet overlap into a clump (848 mesh triangles in `blk_shopfront`). S | `lng=-71.099860&lat=42.349030&yaw=-136&pitch=14` |
| D11 | Charlesview door | Two flat brown planes and a grey strip; no reveal, no hardware. S | `lng=-71.096557&lat=42.348616&yaw=-176.8&pitch=6` |
| D12 | The Towers | Canopy rods end about 0.66 m above the base's coping, in the air; thick stone case pasted on glass; flush dark windows. S | `lng=-71.099770&lat=42.350215&yaw=174&pitch=10`; wall: `lng=-71.100223&lat=42.350038&yaw=-95.8&pitch=6` |
| D13 | HoJo | The mapped covered drive runs into the lobby block's side walls. C. Deck lights float with no fitting; bare beams. S | `lng=-71.098800&lat=42.349180&yaw=-9&pitch=14`; decks: `lng=-71.098690&lat=42.349604&yaw=170.8&pitch=6` |
| D14 | all shop bases | Glass reads as flat tan panels, the door leaf as solid navy, the single granite step as a loose grey cube. S | `lng=-71.096631&lat=42.348070&yaw=1.7&pitch=6`; `lng=-71.099483&lat=42.348938&yaw=170.5&pitch=6` |
| D15 | every building at night | Lit windows are blank flat rectangles without a sash; no entrance lamp is lit; Kenmore Tower's ground storey is dark; a few rooms glow pink or cyan. S | `lng=-71.098945&lat=42.348517&yaw=-9.3&pitch=24&hour=21`; `lng=-71.096985&lat=42.350504&yaw=174.5&pitch=24&hour=21` |
| D16 | Danielsen | A canopy over a window and no door to be seen, though the generator makes one on detail at -71.090257, 42.350786. The detail tier does not seem to be drawn here; cause NOT RESOLVED. S | `lng=-71.090200&lat=42.350670&yaw=19.8&pitch=24`; close: `lng=-71.090246&lat=42.350763&yaw=19.8&pitch=6` |
| D17 | 636 Beacon | No shop, no door at the end that faces the square. S (W wall) and C | `lng=-71.095392&lat=42.349552&yaw=-71&pitch=6`; S end: `lng=-71.095150&lat=42.349360&yaw=10&pitch=8` (not photographed) |
| D18 | 595 Newbury | Opaque blue shop door beside flat brown glass. S | `lng=-71.096631&lat=42.348070&yaw=1.7&pitch=6` |
| D19 | Hotel wing against the footbridge | Once the bridge is raised, the alley walls behind it have a bare strip 8 m wide: close them as plain brick. C | camera of D2 |
| D20 | Kenmore Street doors | The hotel's only door today stands at its Kenmore Street wall (-71.095038, 42.348500). Keep it as a shop door when H2 adds the real ones. C | `lng=-71.094950&lat=42.348500&yaw=90&pitch=6` (not photographed) |

The cause of D6 is shared: `add_door` puts a door at the middle of a wall with an odd number of bays, and `blk_windows` and `light_windows` still draw that bay. Danielsen, Kenmore Tower and 580 have the same layout. Fix it per building with `K.clear_box(mesh, ctx, wall, rect, tiers=("detail","main"))` and drop the matching lit quad.

---

## 5. What stays unresolved, and what to use instead

| open | use |
|---|---|
| Hotel: how many bay windows, where; where the copper is | Eight columns as in A6; copper on the oriel hoods and the ridge only. |
| Hotel: which door is the hotel's own | Middle of the forward block e6. |
| Newbury wing: cladding, window rhythm | Quiet pale panel over brick piers; one tall window a bay. No ornament. |
| Footbridge: which storey, its cladding | One storey at 7.4 to 11.3; metal panel and a plain ribbon of glass. |
| Kenmore Abbey: how many storeys the mansard takes; what the terracotta looks like; the copper bridge's place | Top two storeys; plain moulded courses, no swags, no shields; bridge 6 m from Kenmore Street. |
| 10 Kenmore Street: materials, windows, cornice | Red brick, stone sills and heads, modest cornice. |
| Braemore: brick colour, ornament, canopy | Red brick, limestone base; plain mouldings. |
| Kenmore Tower: brick colour, balcony stacks, garage door | Plain red; six stacks as in A1; door at the south end of the E wall. |
| Kilachand: how far the stone goes up, the door's design, how far the glass top runs | Ground storey only; a plain Federal case; the middle block only. |
| Danielsen: where the limestone is, the door's design | Base, door case, belt, parapet cap. |
| The Towers: brick colour, window pattern, lobby | Present buff; aluminium sliders. |
| 580: cladding, material of the round corner | Present brick; precast belts; glazed corner base. |
| HoJo: spandrel material, whether the decks are open on the N side | Present look. Open decks stay (multi-storey parking is READ, open sides are an ESTIMATE). |
| 636 Beacon and 595 Newbury: date, architect | Ordinary brick blocks; nothing named. |
| Filed heights of Danielsen, Kilachand and the HoJo | The lead decides (section 1). Items follow `storey_lines`. |

No name, seal, logo or lettering of any kind on any plate, board, canopy or door in this area, and no roof sign at Kenmore.

## 6. How this was checked

- Triangle counts: `probe.py` ran the unmodified generator's functions, no file written to the repository. `git status` was clean afterwards.
- Pictures: 42 views on the untouched game at port 4199, day and one night sheet, no page errors. Every S in section 4 was looked at. The three cameras marked "not photographed" were not.
- Map facts: OpenStreetMap API extracts, saved as `kt/map.xml`, `kt/map2.xml` (ODbL, the source the game already credits). `kt/parse.py` lists the entrances, shops and driveways per wall.
- Some publishers refused a direct read (SAH Archipedia, Historic New England); those facts come from search extracts and are marked so.
- Triangle figures in section 2 are estimates from the kit's piece costs, not builds.

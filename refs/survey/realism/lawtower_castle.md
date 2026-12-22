> Survey notes for the building detail pass, area `lawtower_castle`, written 22 December 2026 from public sources, the map and the
> code of that day. Line numbers of tools/make_building_models.py have moved since: search for the function names.
> The rulings in docs/plan-realism-pass.md win over these notes. READ: has a source. LOOK: seen in a photo. ESTIMATE: ours.

# Dossier: lawtower_castle (7 buildings, 70,000 close triangles)

Read `docs/plan-realism-pass.md` and `CLAUDE.md` first. This file adds what is true of these seven
buildings. Studied at commit e85160c, high preset, port
4199, in 42 pictures; the contract's "Definition of done" (commit 3bb485e) is taken in below.

Confidence words: **READ** = published text or the repo's own data and code; **ESTIMATE** = derived,
with the reason given; **NOT RESOLVED** = no source, use the generic treatment and say so in the comment.

## 0. Four things to know before you start

1. **Leventhal is built as the wrong building.** It stands as a Gothic limestone house (lancets, slate
   mansard, dormers, stoop, oriel). The real one is a 1953 International Style building: a flat-roofed
   triangle with a curved prow, horizontal limestone band, ribbon windows and a red glass canopy (READ,
   four sources). It needs its own build function, not trim.
2. **"Fuller's Pub" must not be drawn as a building.** Its OSM polygon lies inside the Castle, and a
   three-storey brick block pokes out through the Castle's east wall. The pub is the Castle's garden
   level (READ).
3. **The Castle's roof is broken towards the street**: blank limestone slabs stand above the eaves.
4. **`tools/closeup/example.py` and `kit.py` are not in the main checkout** at 3bb485e (only `__init__.py`
   is). The kit is being written in the `wt/kit` worktree. If example.py has landed when you start, take it
   over; else create `tools/closeup/lawtower_castle.py`.

The brief's focus also names the **School of Social Work**. It is NOT in this area's list:
`way/29631663` (264) and `way/822626746` (270 Bay State Rd) are `row` houses in `rows_entrances.json`,
built by the rows_* agents' functions. Leave them alone. For whoever has them: one school, two
party-walled brick houses about 19 m wide each (READ address, ESTIMATE widths, b5/08b Type B); 4 OSM
levels, built 15.2 m.

Overlap to agree with `generic_walls` and `generic_roofs`: Redstone, 29936567 and the Catholic Center go
through `build_volume` / `blk_*`, which those agents are giving reveals, sash, entrances, copings and
plant. Check what they emit before adding the same piece, or you will z-fight. The Tower and the Castle
(landmarks: `blk_on` is False) get nothing from them, and Leventhal gets nothing once it is a landmark.

**Night plates, check this first.** `light_windows()` draws the lit quad 0.12 m in front of the wall, in the
main checkout and in all three worktrees when I looked. Anything meant to sit in front of a lit pane must
stand at least 0.135 m proud, but the draft kit's sash and casing stand about 0.05 proud and so would vanish
behind the plate at night. Ask the integrator whether `out` changes; if not, use the proud values given here.

**Kit pieces that already exist in the draft** (`wt/kit/tools/closeup/kit.py`, names may still change): `louvre`
(B1), `curtain_caps`, `fixed`, `storefront` (B3, C1-C4, F2, F3), `arch(kind="pointed"|"tudor", orders=...)`,
`head("hood")` (E1-E3), `casement`, `quoins`, `joints`, `panel` (C5, E5, F1), `sweep` with
`coping_profile` / `string_profile` / `water_table_profile` (E5-E7), `balustrade` (E4), `orders_profile`.

### Coordinates

Metres in the generator's own XY (origin -71.1075, 42.35; x east, y north), raw rings as in
`v.rings[0]` (`e<i>` = edge i to i+1). Walls stand 0.3 m outside (`wall_out`). Bay State Road runs SOUTH
of the Castle group; Storrow Drive is to the north.

| Building | Edges that matter |
|---|---|
| Tower 485223499 | e4 S 8.6 m (30.0,100.4)-(38.5,99.1); e5 E 9.6 shared with 29936567; e7 E 29.1 (34.8,109.6)-(39.8,138.3); e10 N 13.0 (36.8,141.0)-(23.9,143.2); e13 W 38.5: south 30.1 m against Redstone, north 8.4 m OPEN |
| Redstone 485223500 | e0 S 9.2 in the notch (16.0,85.3)-(25.1,84.0); e2 S 3.9; e3 E 18.7; e9 E shared with the Tower; e10 N 8.8; e11 E 8.7; e12 N 24.5 (11.4,143.4)-(-12.8,147.0) river front; e13 W 46.1 against Mugar; e16 W 18.2; e17 S 33.4 (-18.3,82.6)-(14.6,76.9); e18 E 8.5 |
| Castle 29887049 | e0 S 8.9 south-wing front (304.5,87.2)-(313.3,85.8), the code's `front`; e1 E 7.9 wing side; e2-e8 forecourt steps; **e6 S 3.8 (320.0,89.7)-(323.8,89.4), a projection 1.5 m deep**; e8 S 4.5; e9 E 20.4 Granby St side; e10 N 24.7 river front; e11 W 25.9 shared with Leventhal |
| Leventhal 822625894 | e17 SW 30.1 (279.8,104.3)-(304.5,87.2) Bay State Rd front; e2-e16 curved prow, about 8 m of arc centred near (281,106.5), facing west; e1 N 16.8; e0 W 5.7 and e19 N 7.7: a 7.7 x 5.8 m stub at the north-east corner; e18 shared with the Castle |
| 29936567 | e0 S 22.4 (35.3,80.2)-(57.4,76.5); e1 E 38.5; e2 N 22.4; e3 W 38.4 (merged edge: shared with the Tower only for the middle 9.6 m) |
| Catholic Ctr r9685995 | e2 S 7.2 (369.4,74.4)-(376.6,73.6) street front; e0 N 7.2 alley; e1, e3 party |

Storey lines (y): Tower -0.2, 4.80, 9.58, 14.36, 19.14 ... 81.3 (17 levels). Redstone -0.2, 4.47, 7.98,
11.49, 14.99, 18.5. Castle -0.2, 4.67, 8.09, 11.5. The other generic ones -0.2, 4.59, 7.95, 11.3.

### Triangles today (counted by running the generator on a copy)

| Building | mesh | detail | close |
|---|---|---|---|
| Tower | 1,020 | 4,814 | 0 |
| Redstone | 355 | 786 | 0 |
| Castle | 1,146 | 6,132 | 0 |
| Leventhal | 435 | 248 | 0 |
| 29936567 | 92 | 926 | 0 |
| Fuller's Pub | 94 | 220 | 0 |
| Catholic Center | 74 | 236 | 0 |
| **Area** | **3,216** | **13,362** (ceiling: may not rise) | 0 |

## 1. Every building

| Id | Name, address, type | Has now | What breaks the illusion up close | Items |
|---|---|---|---|---|
| `way/485223499` | Law Tower (OSM "Education School Tower"), 765 (OSM 767) Comm Ave; `landmark_lawtower`; Sert, 1964 | 17 storeys to 80.8 m, 0.6 m fins every 2.8 m, painted window + louvre panel (red N/S, green E/W, correct: READ), frames up to 15 m, generic glazed lobby, mast | The facade is a flat sheet with thin fins: spandrels, panels and windows lie in one plane, louvres are paint. The north entrance has a canopy and no visible door. Blank concrete wall at the NW corner | A4, A7, A8, B1-B5, D5, D6 |
| `way/485223500` | Sumner M. Redstone Building, 765 Comm Ave; generic limestone, Bruner/Cott 2014 | 5 storeys at 18 m, painted strip windows, painted lobby glass round the whole base, one generic door on the river side | No atrium and no entrance on the south forecourt, where the real main entry is. Lobby mullions are paint: at night a blank white slab. Window glass flush with the stone | A5, A6, C1-C5, D7 |
| `way/29887049` | The Castle (Dahod Family Alumni Center), 225 Bay State Rd; `landmark_castle`; Chapman & Frazer, 1915 | Ashlar walls, 82 three-light windows with stone frames, square battlemented tower with a pointed door, cross gables, 3 stacks, balustraded terrace | Blank roof slabs; a rail across the door; brick strip through the east wall; arched light heads peeping over the hood moulds; same window everywhere; no bay; giant blank gables | A2, A3, E1-E9, D1-D4, D8-D12 |
| `way/822625894` | Alan & Sherry Leventhal Center, 233 Bay State Rd; generic limestone; Krokyn & Browne 1953, Goody Clancy 2014 | Lancet windows, mansard, 3 dormers, oriel, stoop with a panelled door | Wrong style altogether (see 0.1); blank curved prow; the door surround cuts across two lancets | A1, F1-F6 |
| `way/29936567` | No name, OSM number 767, row 165; generic brick, 3 storeys (the table entry `ORD_TYPE_BY_ID ... "row"` never takes effect, because `roof:shape=many` fails the test in `ordinary_configure`) | 29 identical bays a storey, stone sills and lintels, one door on the north | A 38 m wall of one repeated bay, no door on the two sides people pass; west wall one blank sheet; the style itself is doubtful (section 5) | G1-G3, D13 |
| `way/1563657701` | Fuller's Pub; generic brick, 3 storeys | A 12.2 m brick block inside the Castle | Comes through the Castle's east wall and lights up through it at night | A2, H1 |
| `relation/9685995` | BU Catholic Center, 211 Bay State Rd (READ); generic brick, 3 storeys, two windows wide | Red brick at 12.2 m, door at pavement level, no basement or stoop | A new-looking brick box in a brownstone terrace, 6 m lower than its east neighbour (18.4 m). It is "a four-story brownstone" with a basement and a third-floor chapel (READ) | A9, J1 |

### Against the definition of done (my own marks, from the pictures and the code)

0 = missing or model-like, 1 = thin, 2 = convincing. All six standing buildings fail today.

| Building | Windows | Entrance | Wall | Top | Services | Sides, rear | Itself | Night | Raised by |
|---|---|---|---|---|---|---|---|---|---|
| Law Tower | 1 | 0 | 1 | 1 | 0 | 0 | 1 | 1 | B1 B6; A8 B4; A7 B2 B5; -; B5; A4; A7 B1; A8 |
| Redstone | 0 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | C2 C6; A5 C3; C5; C5; C5; C5; A5 A6; C1 |
| Castle | 1 | 0 | 1 | 0 | 0 | 0 | 1 | 0 | E1; E3; E5; A3 E6-E8; E9; A2 A3; E2; D1 D12 |
| Leventhal | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | A1 for all, then F1-F6 |
| 29936567 | 0 | 1 | 1 | 1 | 0 | 0 | 1 | 1 | G2; G1; G1; generic; G3; D13; section 5; G1 |
| Catholic Center | 0 | 1 | 0 | 1 | 0 | 1 | 0 | 1 | A9 for all, then J1 |
| Fuller's Pub | - | - | - | - | - | - | - | - | A2: goes away as a building |

## 2. Prioritised work list

Item letters: A = wrong things first, B Tower, C Redstone, E Castle, F Leventhal, G 29936567, H and J the small
ones. D1-D14 are the defects in section 4.

Close-tier budget: **Tower 20,000; Redstone 12,500; Castle 21,000; Leventhal 10,000; 29936567 4,500;
Catholic Center 1,000; Fuller's Pub addition 1,000 = 70,000.** Main mesh net about +600 (limit about
1,000; the sum of the figures below is +596, plus whatever the rows code adds for A9). Moving pieces to close
drops detail from 13,362 to about 2,700, which leaves room for B6 and C6: about 10,700 in all, still under
the ceiling. No 25 m cell comes near 40,000: the densest is the
Castle's south court, about 12,000 with the Leventhal end.

### A. First: what is wrong (main mesh; do these before any close work)

**A1. Leventhal: replace the building.** Two one-line entries, `LANDMARKS["way/822625894"] = "leventhal"`
and `LANDMARK_FN["leventhal"]` pointing at a function in your module; drop it from `STYLE_BY_ID` (report
the outside lines). In it: `v.roof = "flat"`, no stoop, bay, dormers or lancets; keep the OSM ring, 3
storeys and the 11.3 m eave. Stone `wall_limestone` / `trim_stone (212,204,188)`. From the ground up, on
e17, the prow and e1 (all heights ESTIMATE; only the order of the parts is READ):
- 0.0-0.4 stone base, 0.03 proud. 0.4-3.7 ground floor: on e17 "strips of large glass panes" (READ, they
  replaced slot windows); limestone round the prow and on the north.
- 3.7-8.0 the "tall opaque limestone band on the second floor" (Banker & Tradesman, READ) with "a subtle
  checkerboard appearance" (Goody Clancy, READ). No windows in it on the street side.
- 8.0-9.9 a horizontal ribbon window ("horizontal ribbon windows", READ) running on round the prow.
- 9.9-11.8 limestone parapet, thin metal coping. Flat white membrane roof (READ). A mechanical penthouse
  (existence READ, size ESTIMATE 9 x 4 x 2.6 m), set back 4 m, `penthouse`.
- The 7.7 x 5.8 m stub (e0, e19) as a glass box on all storeys: "a mostly glass 2,500-square-foot addition
  on the north side" (BU Today, READ); that it is this stub is an ESTIMATE from the footprint.
- Wall the ribbon and the glass with a curtain band (`B_GLASS`) and call `light_windows`, so the night
  plates come free; frames then stand at least 0.135 m proud (the plate is at 0.12). No lettering.
- mesh about 450 (today 435).

**A2. Remove the Fuller's Pub block.** Skip `way/1563657701` in `select_buildings` (one line, outside your
functions: report it; check that `npm test` does not count buildings). mesh -94, detail -220, and its lit
quads go. See H1 for the real pub.

**A3. Castle roof.** In `landmark_castle` stop using `pitched_top(..., "hipped")` on the 12-corner ring: it
lays one hip over the bounding box and raises vertical `wall_limestone` slabs, several metres high, along
the south court. Build ranges instead: a main range over the north part (ridge east-west, y 18.5) and the
south wing (ridge north-south over e0-e1, ridge 1 m lower), meeting in a valley, eaves 0.35 m out, no
infill walls; a low lead flat over the court steps e2-e8 behind a 0.9 m parapet. `slate_grey`. mesh about
+120. Source for steep slate roofs: READ. The split into ranges: ESTIMATE from the footprint.

**A4. Tower: the blank north-west corner.** e13 is one merged edge flagged party, so its open north 8.4 m
(facing the notch behind Redstone, reached from the river path) is blank concrete to y 19. Add 3 bays x 4
storeys of the same tiles (`B_LOBBY`, then `B_SERT_TOWER_G`) 0.02 m in front, with `light_windows`.
mesh +26.

**A5. Redstone: the atrium entrance.** On the notch in the south front, e0 (9.2 m wide): a two-storey
all-glass winter garden, y 0 to 7.98, face brought forward to the line of e2 (1.7 m), returning to the
Tower. READ: "a new two-story all-glass atrium", the main entrance of both buildings, onto "a paved entry
forecourt off the main east-west pedestrian path". That it is this notch: ESTIMATE (the only recess next
to the Tower on that path). Dark aluminium frame. Keep a 0.25 m open reveal where its ceiling meets the
Tower ("10-inch-wide reveal", Architectural Record, READ). mesh +60. The generic door on the river side
becomes a plain exit without a canopy.

**A6. Redstone: the river cafe box.** "Glazed volumes that project from the smooth limestone skin"; a
cafe / commons on the second and third floors with floor-to-ceiling river views (READ). That the cafe is one
of the projecting volumes is an ESTIMATE. On e12: 11 m wide, projecting 1.2 m, y 4.47 to 11.49, starting 2 m from the east corner.
Width, depth and position ESTIMATE. mesh +40.

**A7. Tower: give the frame depth.** "Highly articulated cantilevered volumes ... the armature for windows,
scuppers, and precast spandrel panels", "part of the structure" (Architectural Record, READ). One
continuous concrete tray at every floor line on e7, e10, e4 and the north 8.4 m of e13: y from 0.45 below
to 0.15 above the storey line, 0.45 m proud (the fins are 0.6, so they still read in front),
`trim_concrete`; front, top and underside. Dimensions ESTIMATE. mesh about +384. The brief mentions
balconies: I found none in print (NOT RESOLVED). Do not add rails or balcony doors.

**A8. Tower entrance.** The door leaf and jambs that `add_door` places are 0.03 to 0.14 m proud, behind
`lawtower_detail`'s lobby mullions (0.17), so only a canopy and a head show. `lawtower_detail` also hangs
stiles and push bars at 0.24-0.34 m for a leaf that is no longer there. Leave out the mullions within
c +/- 1.9 m and hang two real leaves on the frame line (B4). The Tower's address door is Redstone's
atrium, so make this one modest.

**A9. Catholic Center as a brownstone.** `ORD_TYPE_BY_ID["relation/9685995"] = "row"`, `STYLE_BY_ID` =
`"brownstone"`, 4 storeys over a raised basement at about 14.2 m (b5 Type C; "four-story brownstone", BU
Parent Magazine 2012, READ; metres ESTIMATE). OSM gives no tags for this: address 211 Bay State Rd READ.
The rows agents' code then supplies stoop, areaway, sash and cornice at their cost. Report the table lines.

### B. Law Tower, 20,000 close

- **B1. The window bay, storeys 1-3 (y 4.8 to 19.1), 24 bays x 3 = 72 bays. ~195 each = 14,000.** In
  `lawtower_detail` or your module, using `lma_tiles(v)`; the pane stays the registered rectangle.
  - Precast spandrel below the sill (rows 50-64) and above the head (0-12) as a panel framed by the
    concrete: 0.03 proud, 0.02 open joints, one vertical joint at mid-bay. "Exposed aggregate precast
    panels" in a "cast-in-place" frame (READ). Panel `(176,168,152)`, frame `trim_concrete (190,186,178)`.
  - Aluminium window: outer frame 0.05, mullion at px 40, and a transom 0.55 m below the head that makes
    a clerestory light. "Cross ventilation through clerestory windows and brightly colored metal panels";
    new units "match the profile and rhythm of the originals and re-create their shadows" (READ). Colour
    `lma_metal`. Clerestory height ESTIMATE.
  - Ventilator (px 80-104, rows 12-50): a real one instead of the concrete strips: 0.03 frame, 9 sloped
    blades 0.10 deep at the painted 4-row pitch (about 0.30 m), colour as painted, red (176,58,46) N/S and
    green (63,122,74) E/W (READ by orientation), a tone darker under each blade.
  - Sill tray sloping 5 degrees with a 0.02 drip and one scupper spout per two bays, 0.10 x 0.08 x 0.14
    (scuppers READ, count ESTIMATE).
- **B2. Fins, 35 of them, lower three storeys. 2,400.** "Precast fins" (BU CPO, READ): a 0.02 open joint and
  a pair of plate shadows at each floor line; 0.02 arris chamfer; a tapered foot over the lobby band (they
  now stop dead at y 4.8, halfway up the band and 0.2 m in front of it).
- **B3. Lobby glass, 24 tiles, y -0.2 to 4.8. 1,700.** Flat caps 0.06 x 0.10 on the painted mullions, a
  0.15 sill, a head channel, a dark soffit line under the band. Lobby design NOT RESOLVED: generic.
- **B4. Entrance, north e10. 900.** Two leaves 0.91 x 2.13 in 0.05 frames, full pulls, panic bar at 0.97,
  threshold, closer, a downlight in the canopy soffit, mat.
- **B5. Concrete band and corners. 1,000.** The band at y 4.55-5.15 gets joints every 5.6 m, a drip groove
  and form-tie dimples (0.03 across, 1.2 m apart, ESTIMATE); "form-finished walls that frame the building as a
  quilt" (Boston Preservation Alliance director, READ). Plus one wall hydrant pair and a hose bib on e10. Generic.

- **B6. The bays above, storeys 4-16 (y 19.1 to 81.3), 312 bays. On DETAIL, about 18 each = 5,600.** They
  are too high for the close tier but are paint today, and the contract wants no bare paint. One front-only
  sill bar 0.12 proud, one mullion and one transom bar 0.14 proud, and the ventilator's two edges. Source as B1.

### C. Redstone, 12,500 close

- **C1. Ground-floor curtain wall, about 46 tiles. 3,000.** Today paint only. Caps 0.05 x 0.09 at px 0, 42,
  85, a transom at row 30-32, sill, head and a 0.10 slab-edge cover. This must be at least 0.135 proud:
  it also fixes the white slab at night (D7).
- **C2. Strip windows, storeys 1-2, 50 bays x 2. 4,000.** `B_LIME_STRIP` rectangle px 48-80: a stone reveal
  that reads 0.15 deep (a proud 0.06 metal frame plus side returns), centre mullion, two rails, sloped
  sill. Window layout NOT RESOLVED: keep the painted one.
- **C3. Atrium (A5). 2,200.** Fins 0.05 x 0.12 every 1.5 m, transoms at 2.6 and 4.4, a pair of double doors
  with pulls and closers, a vestibule line 2.4 m inside, the 0.25 m reveal beside the Tower.
- **C4. River box (A6). 1,700.** Caps every 1.4 m, glass corner posts, 0.35 m metal floor and roof edges,
  soffit seams.
- **C5. Rest. 1,600.** Coping joints every 1.5 m with a drip; limestone base joints; exit door on the river
  side; louvred service door and vents on e16 (generic); wall lights by the doors; two soffit downlights.

- **C6. Strip windows, storeys 3-4, 50 bays x 2. On DETAIL, about 24 each = 2,400.** Frame front faces, one
  mullion, sill. Agree with `generic_walls` first: it may already supply them.

Leave out: ashlar joints on the upper walls (the surface shader draws them).

### E. The Castle, 21,000 close

What is published: buff Amherst (Ohio) sandstone, "selected for its warm color" (BU, READ), colour as built
`sandstone (212,194,158)` (a 2015 BU article says "gray sandstone", written before the 2018 cleaning); an
"irregular ashlar pattern" (search extract, 2018 restoration), new stone hand-hammered to match (Traditional
Building, READ); wood windows, many leaded (READ; paint colour NOT RESOLVED); carving by Hugh Cairns; stone gargoyles, peaked roof, leaded Gothic windows; "arched windows, peaked dormers, and turrets";
"windows with drip molding"; castellations; slate and copper roof; a heavy oak door; set back from the
street, "a projecting ell and a walled garden adjacent to the street". The square tower with the pointed
door, the terrace balustrade, the finials and the one brick stack come from the photographs the first
builder looked at (code docstring): keep them.

- **E1. Mullioned windows. 13,100.** Replaces `lmb_castle_windows`' frames. Of 82 windows, 18 on e11 are
  buried in Leventhal and 3 on the tower's back face are inside the house: skip those 21. Ground and first
  storeys (about 40 windows x 270): chamfered jambs and mullions 0.12 wide standing to 0.16; a transom at
  rows 33-35; **pointed heads to the top lights, following the paint, whose arches rise 6 rows above the
  registered rectangle (0.46 m on the ground storey)**; sill 0.12 thick, sloped, 0.06 proud with a drip;
  hood mould 0.10 x 0.12 with 0.3 m returns and square label stops, placed ABOVE those heads; iron saddle
  bars, two to a light, 0.012, just in front of the lit quad (0.13). Second storey (21 x 110): frame,
  mullions, sill, hood only. Vary: single and two-light windows where the wall is under 3 m.
- **E2. The stone bay. 1,700 close, mesh +120.** BU: Athelhampton's south wing "with its great mullioned
  windows, stone dormers, and beautiful Gothic Bay" was the model for the Castle's "south wing and stone
  bay" (READ). Place it on **e6**, the 3.8 m wide, 1.5 m deep projection in the footprint (position
  ESTIMATE: the only bay-sized projection on the street side). Form from the model, not from the Castle:
  the RCHME describes the Athelhampton oriel as a five-sided bay with lights in four faces; Historic
  England has it buttressed, with paired transomed lights in pointed heads and a lower castellated parapet
  (READ for the model, ESTIMATE for the Castle). Build: canted front 0.35 m beyond e6, plinth to 0.9,
  paired lights y 1.4 to 7.4 with two transoms, small angle buttresses, parapet with merlons to 12.4. It
  must cover the three painted windows of e6; `glass_dark` panes 0.12 back in the opening; its own lit
  quads through `ctx.lit.wall(...)`.
- **E3. Door and porch. 1,000 close, mesh +30.** The tower front. Moulded four-centred arch of two orders
  over an oak door 1.6 x 2.9 (`door`): planks, studs, three strap hinges each leaf, ring pull, stone
  threshold, square hood with a blank shield either side (no arms, no lettering), a lantern at 2.6 m. The
  small ground-storey window behind the surround has to go (D3).
- **E4. Terrace and garden wall. 1,100 close, mesh about -250.** Fix D2: the terrace runs only from the
  Leventhal corner to the tower's west side (3.0 m), it does not pass in front of the door. Turned
  balusters on close, coping joints, pier caps, two steps. Move the plain baluster boxes from `mesh` to
  `detail`.
- **E5. Plinth, string courses, quoins. 1,500.** Mitred string courses with an underside (D9), chamfered
  plinth 0.6 high and 0.08 proud (there is none), hammered quoins 0.45 / 0.30 at the ten open corners,
  six blank carved bosses under the eaves course on the south (gargoyles READ, positions NOT RESOLVED).
- **E6. Gables. 500 close, mesh +75.** Every gable is `w = min(L*0.6, 10)`, rise = w: on the river side a
  10 m wide, 10 m high blank triangle 3 m above the main ridge, with one tiny window. Cap the rise at 0.8 w
  and the ridge height; use two 5.5 m gables on e10 and on e9 (the docstring says 2-3 a side); a full
  three-light window in each; coping 0.30 wide with joints and kneelers.
- **E7. Battlements. 400.** Moulded coping on merlons and embrasures, a string below, a lead spout a side.
- **E8. Chimneys. 600, mesh as now.** Shaft joints, moulded cap, pots with rims, lead flashing. Move the
  south stack 0.8 m north (D4).
- **E9. Copper and services. 1,100.** Leader heads and downspouts 0.10 x 0.075 in the re-entrant corners at
  e2 / e3 and e7 / e8, half-round copper gutters on e8, e9, e10, two wall lanterns, basement grilles.
  Copper READ; positions ESTIMATE.

### F. Leventhal, 10,000 close (after A1)

- **F1. Checkerboard band, e17 + prow. 1,900.** 0.6 x 0.6 m panels, alternate ones 0.02 proud and a tone
  lighter (212,204,188) / (200,192,176). Panel size ESTIMATE ("textured", "subtle checkerboard": READ).
- **F2. Ribbon windows. 1,800.** Slim frames, mullions every 1.5 m, a continuous sill and head that follow
  the prow in the ring's own short segments.
- **F3. Ground-floor glass on e17. 1,700.** Mullions every 1.8 m, 0.3 stone sill, a pair of glass doors at
  pavement level, no step ("at-grade", READ). Door position on e17 NOT RESOLVED: use the western third and
  say so in the comment.
- **F4. The red glass canopy. mesh +40, 900.** "A distinctive red canopy ... extends to the street", "a
  glass canopy in BU red above the main entrance" (READ). 3.0 m wide, underside 2.9 m up, reaching 4.0 m
  out (the mapped sidewalk's edge is about 4 m from the wall): red glass panes (152,28,40) in a thin steel
  frame, two slim posts within 0.3 m of the wall or none; carry it 1 m inside the glass ("pierces the
  building"). It "glows" at night (READ); the lit materials have no red: ask before adding one.
- **F5. North addition and penthouse. 2,500.** Caps, slab edges, corner posts; penthouse louvres, coping.
- **F6. Prow and base. 1,200.** Stone joints following the curve, metal coping, base course, plinth lights.

Trees, benches and the plaza to the west belong to the ground and props, not to this area.

### G. 29936567, 4,500 close

What it is, is NOT RESOLVED (section 5). Until someone looks: keep brick, but plain and institutional.
- **G1. 1,500.** Break the 38 m east wall: a recessed glazed exit door in the middle of e1 with a flat metal
  canopy, a pair of service doors on e0, expansion joints every 9 m with a downspout at each.
- **G2. 2,200.** Sash in reveals on the ground and first storeys of e0, e1, e2, but only if `generic_walls`
  does not already supply them.
- **G3. 800.** Vents, meters, wall lights, hose bibs, basement grilles on e1 and e2.

### H, J. Small ones

- **H1. Fuller's garden-level addition. mesh +30, 1,000.** "A simple glass box", "highly transparent", about
  1,000 sq ft, at the rear, not visible from the historic district, "three stone arches all lit up through
  the addition" (Traditional Building, READ). The rear is the river side by comparison with Leventhal's own
  rear addition (ESTIMATE). A box 14 x 5 x 3.4 m on the east part of e10, three pointed stone arches on the
  wall inside. Do it LAST, and only if the walk along the river side stays at least 2.5 m clear; otherwise
  give the 1,000 to E1.
- **J1. Catholic Center. 1,000.** Blank notice frame beside the door, entry lamp, a basement door under the
  stoop, bell plate. No cross and no lettering: none is documented.

## 3. Pieces to move from mesh.detail to mesh.close

| Function | What | Triangles |
|---|---|---|
| `lmb_castle_windows` | all of it (frames, mullions, sills, hoods, door ironwork); replaced by E1, E3 | 5,976 |
| `lawtower_detail` | window frames, sills, panel strips, push bars. Leave on detail one plain sill bar a bay, about 860 triangles | 3,900 of 4,760 |
| `_gable` | kneelers | 120 |
| `landmark_castle` | bands on the stacks | 36 |
| `blk_roof` (Redstone, 29936567, Catholic) | vents and unit louvres; owner `generic_roofs` | about 230 |
| `blk_doorway` (Redstone, 29936567, Catholic) | panels, rails; owner `generic_walls` | about 170 |
| Fuller's Pub, Leventhal | deleted with A2 and A1, not moved | 220 + 248 |

Move together: about 10,400. The other way, `landmark_castle`'s plain balusters go from mesh to detail (E4,
about 250).

Sills and lintels from `blk_windows` stay on detail: they read from across the street.

## 4. Defects, with a camera (use as `name='view=street&...'`)

- **D1. Fuller's Pub through the Castle's east wall**: a strip of red brick to 11 m, pieces of sill, base
  and lintel standing off the wall; lit panes in front of it at night. Its south-east corner is outside the
  Castle's ring. `view=street&lng=-71.103439&lat=42.350864&yaw=95.2&eye=1.7&pitch=12`; night:
  `lng=-71.103402&lat=42.350918&yaw=90&eye=1.7&pitch=14&hour=21`
- **D2. The terrace rail crosses the Castle's front door** at 2.35-2.5 m; the door is cut into the terrace
  wall, and the terrace's end pier sticks out of the tower. The terrace front (4.8 m out) lies 0.2 m in
  front of the tower face (4.6 m). `lng=-71.103700&lat=42.350693&yaw=16.7&eye=1.7&pitch=6`
- **D3. A painted three-light window behind the door surround**, its outer lights showing on both sides.
  Same camera.
- **D4. South chimney stack** stands across the court wall: its centre (324.0, 90.6) is outside the ring, so
  it hangs over the forecourt from the eaves up with nothing below it.
  `lng=-71.103475&lat=42.350594&yaw=17.1&eye=1.7&pitch=24`
- **D5. Tower north entrance**: canopy and head over an unbroken run of lobby mullions, no door.
  `lng=-71.107097&lat=42.351350&yaw=172.9&eye=1.7&pitch=6`
- **D6. Tower, blank concrete to y 19** on the open 8.4 m of its west side, at the left edge of
  `lng=-71.107487&lat=42.351430&yaw=171.5&eye=1.7&pitch=24`
- **D7. Redstone lobby at night**: one unbroken white plate over the whole front, door leaves included.
  `lng=-71.107486&lat=42.351458&yaw=180.0&eye=1.7&pitch=14&hour=21`
- **D8. Castle roof slabs**: blank tan walls above the eaves over the south court. Camera of D4.
- **D9. Castle string courses** have no underside and are not mitred: gaps at outer corners, overlaps at
  inner ones. `lng=-71.103657&lat=42.350756&yaw=0&eye=1.7&pitch=8`
- **D10. Arched heads above the hood moulds** on every ground-storey Castle window (dark half-moons).
  `lng=-71.103402&lat=42.350918&yaw=90&eye=1.7&pitch=14`
- **D11. The tower cuts the first window** on the south wing's east side: a sliver of one light shows beside
  the tower. `lng=-71.103402&lat=42.350720&yaw=39.1&eye=1.7&pitch=16`
- **D12. The entrance tower never lights up**: its 11 windows get stonework but no `light_windows` call.
  `lng=-71.103694&lat=42.350504&yaw=3.8&eye=1.7&pitch=12&hour=21`
- **D13. 29936567's west wall is one blank brick sheet, 38 m** (e3 is a merged party edge, though only 9.6 m
  touches the Tower). From the code; not photographed. A mapped footway runs along it.
- **D14. Leventhal**: the door surround cuts across two lancet windows.
  `lng=-71.104042&lat=42.350757&yaw=-34.6&eye=1.7&pitch=20.9`. Gone with A1.
- Wasted, not visible: 18 windows of the Castle's west wall (about 1,300 detail triangles and their lit
  quads) are inside Leventhal, because `v.party = False`. Skip e11.

No z-fighting showed in the 42 pictures.

## 5. Unresolved, and what to do instead

- **29936567: what is it?** The survey guessed a Bay State Road terrace (b5/08b "probably", "address NOT
  RESOLVED"). Against that: it shares a 9.6 m wall with the Law Tower, carries the same OSM number (767) and
  is tagged university, 3 levels. The school has a 396-seat fixed-seat auditorium listed at 765 (READ, BU
  classroom page); this 862 m2 block beside the Tower could be it (ESTIMATE; four searches found no text
  that places the auditorium). If so it is Sert concrete, not brick. Someone should look at one photograph.
  Until then: plain brick, no stoop, no bays, no row-house trim, and do not make the dead `"row"` entry work.
- **Tower**: balconies, the lobby and base design, fin depth and spacing, the true storey count (17 or 18:
  sources differ). Keep what is built.
- **Castle**: the position of the stone bay (e6 is an ESTIMATE); whether the first builder's square tower and
  the "stone bay" are one thing; places of the gargoyles; how many dormers. Text saying "south wing and stone
  bay" is READ; do not claim more in a comment.
- **Leventhal**: every height, the panel size, the door's place on e17, what the ground floor of the prow
  looks like.
- **Redstone**: exact place and width of the glazed volumes; the limestone's colour.
- **Fuller's addition**: which side "the rear" is.
- **Catholic Center**: height in metres, bay or flat front. Use the rows' default.
- OPEN-ITEMS has nothing open for this area: the red / green panels are built and correct by orientation.
  Its item 6 suggests the GSU's dark brick infill might be the Law Tower: nothing I read supports that
  (cast-in-place concrete with precast infill).

## 6. Sources

Read as quoted extracts through a page reader, not as whole pages; "search extract" means only a search
result's summary was seen, so treat it as one step weaker than READ:
- Tower and Redstone: architecturalrecord.com/articles/7590 (cantilevered volumes, scuppers, clerestories,
  coloured panels, winter garden, 10-inch reveal, projecting volumes, "limestone-clad"); brunercott.com and
  archinect.com project pages (two-storey glass atrium, cast-in-place and precast, original panel colours);
  bu.edu/cpo/?p=12314 (forecourt; precast fins, from a search extract); sgh.com Law Tower page;
  metropolismag.com "boston-sert-brutalism-preservation" (red N/S, green E/W); bu.edu/law/building (commons
  on floors 2 and 3); bu.edu/classrooms/classroom/law-aud (396 seats); sosbrutalism.org/cms/15963809
  ("precast infill panels", search extract only); bostonpreservation.org, Law Tower page.
- Castle: bu.edu/meetatbu, Dahod Family Alumni Center (stone, Athelhampton, Cairns);
  bu.edu/articles/2015/bu-castle-turns-100; bu.edu/articles/2018/dahod-family-alumni-center-opens;
  traditionalbuilding.com/projects/bu-castle (slate, copper, addition, arches); boston.com 2015 (gables,
  drip moulding); dreisnertravel.blogspot.com 2012 (ell and walled garden). The model:
  british-history.ac.uk RCHME Dorset vol. 3, and Historic England list entry 1323995 (search extracts).
- Leventhal: goodyclancy.com/projects/admissions-reception-center and -3; bu.edu/articles/2015/leventhal-
  center-wins-boston-preservation-award; bankerandtradesman.com/transformation-iconic-landmark-back-bay;
  bu.edu/cpo/?p=13511 (rounded facade, textured limestone band; search extract).
- Catholic Center: bu.edu/parentmagazine/2012/02/21/the-center-of-catholic-life-on-campus.
- SAH Archipedia (MA-01-WB10 the Castle, MA-01-WB15 the Sert campus) refused the reader (403 / 503): worth a
  person's look, both probably describe the exteriors.

Pictures used: (a scratch file, not in the repository) (sheet.png, b/, c/, d/,
e/ and night/sheet.png). Helper scripts there: `geo.py` (edges, neighbours, paths), `cam.py` (camera lines).

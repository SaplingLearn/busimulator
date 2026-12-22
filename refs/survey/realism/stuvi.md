> Survey notes for the building detail pass, area `stuvi`, written 22 December 2026 from public sources, the map and the
> code of that day. Line numbers of tools/make_building_models.py have moved since: search for the function names.
> The rulings in docs/plan-realism-pass.md win over these notes. READ: has a source. LOOK: seen in a photo. ESTIMATE: ours.

# Dossier: stuvi (2 buildings, 50,000 close triangles)

Student Village, Boston University. Studied at commit 3bb485e, high preset, port 4199, 28 pictures
((a scratch file, not in the repository)). Read `docs/plan-realism-pass.md` and `CLAUDE.md` first.

Confidence words: **READ** = published text, or the repo's own map data and code. **ESTIMATE** = derived, reason
given. **NOT RESOLVED** = no source: use the generic treatment and do not present it as a fact in a comment.

## 0. Know these before you start

1. **The windows are not the main problem, the ground floor is.** Both buildings stand on one endless black cage:
   290 m of identical dark mullions round StuVi 1 and 200 m round StuVi 2, no pier, no base, one door each. The
   mullions stand 0.26 m out every 0.9 m, so along the wall you see a solid black fence and no glass (picture `rake`).
2. **Two big walls are blank by mistake** (D1, D2 below): a 25 x 28 m brown wall in StuVi 1's north court, and the
   whole foot of StuVi 2 on Harry Agganis Way, 38 m long and 7.1 m high. Both fixes are one line each; I tried both
   in a scratch copy and they work.
3. **The map says where four entrances are.** Mapped footways and a mapped service drive end exactly on the walls,
   and today they run into plain glass (D3). StuVi 2's only door is on the wrong side.
4. **StuVi 2 is a silver metal building with terracotta in it, not the reverse** (READ, new since the survey, see
   section 1). The painted wall shows about 47 % terracotta and 28 % metal.
5. Your entry point `finish(mesh, b, ctx, vols, top)` gets `vols` = the ONE unsplit volume, not the five towers.
   Use `K.painted(mesh, ctx)` (kit), which returns the walls really drawn, with their storeys and windows.
6. **Lit quads stand in front of the wall**: `light_windows()` 0.12 m, the lobby plates 0.20 m. The kit's frames
   and caps are about 0.05 to 0.07 proud, so at night they vanish behind the light. Use at least 0.135 proud in front
   of a lit pane, or ask the integrator whether the lit offset has changed.
7. Both are landmarks, so `blk_on` is False: the generic_walls and generic_roofs agents add nothing here. But
   `add_door`, `blk_doorway`, `build_walls` belong to generic_walls and may change under you.

### Coordinates

Metres, x east, y north (generator XY; the game's z is -y). Raw outline; walls stand 0.3 m outside it, so `u` on a
drawn wall is up to 0.3 m larger. Outside is on the right of a -> b. Named walls used below:

| Wall | From -> to | Length, bays | What it is |
|---|---|---|---|
| **S1-E** | (-673.9, 227.2) -> (-666.8, 270.5) | 43.9, 15 | StuVi 1 front on Buick St; door at the middle (-670.0, 248.8) |
| S1-S | (-689.5, 225.1) -> (-677.9, 223.3) | 11.7, 4 | south end of the 18-storey slab, faces FitRec and Comm Ave |
| S1-N | (-669.3, 275.1) -> (-680.8, 277.1) | 11.7, 4 | north end of the 18-storey slab, faces the Turnpike |
| S1-SCw | (-687.2, 255.6) -> (-691.2, 230.3) | 25.6, 9 | south court, east side |
| S1-SCn | (-711.5, 259.4) -> (-687.2, 255.6) | 24.6, 8 | south court, back wall (15 storeys) |
| **S1-NCs** | (-684.4, 273.5) -> (-708.5, 277.6) | 24.5, 8 | north court, back wall (15 storeys) |
| **S1-NCe** | (-708.7, 277.6) -> (-704.8, 302.5) | 25.2, 9 | north court, west side: BLANK today (D1) |
| S1-W | (-721.7, 305.3) -> (-728.5, 262.1) | 43.8, 15 | west side of the 9-storey slab, on the car park |
| S1-Nw | (-707.2, 306.9) -> (-717.8, 308.3) | 10.7, 4 | north end of the 9-storey slab: the service drive ends here |
| **S2-WF** | (-851.7, 355.3) -> (-856.6, 325.0) | 30.7, 12 | StuVi 2 forecourt wall on Harry Agganis Way (19 storeys) |
| S2-WFs | (-863.4, 357.1) -> (-851.7, 355.3) | 11.9, 5 | the jog closing the forecourt on the north |
| **S2-W** | (-856.0, 402.9) -> (-861.9, 365.4) | 38.0, 15 | north tower on Harry Agganis Way, under the mapped canopy (D2) |
| S2-N | (-843.3, 400.9) -> (-856.0, 402.9) | 12.8, 5 | north end; has today's only door |
| S2-Es / S2-En | (-837.3, 322.1) -> (-831.3, 360.5) / (-845.3, 371.2) -> (-841.2, 396.6) | 38.8, 15 / 25.7, 10 | east, car park side |
| S2-S | (-856.6, 325.0) -> (-837.3, 322.1) | 19.5, 8 | south end, 8 m from the arena |

Storey lines. StuVi 1: -0.2, 3.80, then every 3.15; roofs 57.4 / 47.8 / 28.6, parapet 2.0 more. StuVi 2: -0.2, 3.88,
7.1, then every 3.23; roofs 84.6 (north) and 61.8 (south), parapet 2.0 more. `k` below is the storey index, 0 = ground.

Painted window glass. StuVi 1 (`B_BUFF`, tile 2.97 m): one per bay, 1.21 x 1.72 m, foot 0.74 m above the floor line,
one upright bar in the middle. StuVi 2 (`B_TERRA` north, `B_WEST_1` south, tile 2.56 m): two per bay, A 0.53 x 2.51 m
in terracotta at 0.42 to 0.95 m and B 0.40 x 2.61 m in the metal strip (strip 1.40 to 2.12 m); feet 0.35 m above the floor.

Bays on free walls after D1 and D2: StuVi 1 has 99 windows on each of k 1 to 8, 64 on k 9 to 14, 48 on k 15 and 16.
StuVi 2 has 84 bays (168 windows) on k 0 to 18 and 53 bays (106 windows) on k 19 to 24.

## 1. The two buildings

### `way/29927783`, StuVi 1, 10 Buick Street (landmark:stuvi, built 2000)

Has now: three towers of 18, 15 and 9 storeys in buff brick with punched windows; frames, sills and white heads on
floors 2 and 3, a loose sill strip on floors 4 to 9, nothing above; glazed ground floor all round; one door on Buick
St with a canopy; glazed 18th floor; boxes on the roof.
Breaks the illusion: the black glass cage down to the pavement under a brick tower; the blank wall in the north
court; white lintels on floors 2 and 3 only, so the facade changes kind at 10 m; a door that is a black hole by day
and gone at night. Items: D1, D3 to D8, W1 to W9, W16.

Facts: 18/15/9 storeys on a common base with two courtyards (READ, survey b5/05). 195 ft (READ). Triple-paned
windows (READ, b5/05). Ground floor holds a market with a coffee counter, rentable conference rooms and a 24-hour
front desk; floor 18 is a lounge and event room, 17 floors are residential (READ, bu.edu/meetatbu summer housing page).
**The building houses the steam plant for most of BU west of the BU Bridge**, gas with oil backup (READ, BU Institutional
Master Plan 2012, 7.6.3). The builder calls Phases I and II together "glass, steel, and masonry" (READ,
walshbrothers.com); the other phase has no masonry in any source, so masonry here is an ESTIMATE close to certain.
Brick colour, base, doors, canopy: NOT RESOLVED. Keep the buff.

### `way/155291470`, StuVi 2, 33 Harry Agganis Way (landmark:stuvi, built 2009)

Has now: a 26-storey orange and a 19-storey dark red terracotta tower with grey strips; thin frames and cream stone
sills on floors 2 and 3, loose sill strips on 4 to 9; one glazed storey; one door on the north end; glazed level 26.
Breaks the illusion: the blank brown foot on Harry Agganis Way behind the canopy; a path that leads to no door;
cream stone sills on a metal rainscreen; brown brick-coloured parapets on top of a terracotta tower; the
flickering joint between the towers; flat facades above floor 9. Items: D2 to D9, W10 to W16.

Facts (READ unless marked), from Metal Architecture, 31 Jan 2010
(metalarchitecture.com/projects/distinctive-and-contemporary-university-landmark):
- "metal is the **predominant** material on the exterior", used with terracotta in a rainscreen; the metal is **silver**,
  chosen so that it changes with the light. The panels were **shop fabricated** and hung on site, so the skin is
  made of units with joints between them.
- 2,560 m2 of metal panels; 5,691 m2 of curtain wall; 356 m2 of fixed window framing; **eight pairs of doors**.
- Bamboo ceilings and feature walls at the entry; student art in the main lobby and a second-floor gallery; a highly
  reflective roof.
From the survey (b5/04, b5/05): the shorter tower's terracotta is darker; windows are framed by steel tubes that also
carry decorative ceramic tile; glazed aluminium curtain wall at the lobby and study levels; railed terrace with
precast pavers at level 26. First **and second** floors are service floors: mail room, study areas, laundry, vending
(READ, Daily Free Press, Sept 2006), and BU's floor plans start at floor 3 (READ, bu.edu/housing).
Curtain wall check (ESTIMATE): two podium storeys plus level 26 come to about 2,000 m2, so some 3,600 m2 more runs up
the towers. The painted metal strip with window B, 0.72 m wide in every bay, is about that much. Treat that strip
as curtain wall: continuous silver mullions from the podium to the roof (W11). Terracotta colours, the panel
pattern and the tile's place: NOT RESOLVED.

### Score today against the definition of done (0 missing, 1 thin, 2 convincing)

| | Windows | Entrances | Wall | Top | Services | Sides, roof | Itself | Night |
|---|---|---|---|---|---|---|---|---|
| StuVi 1 | 1 | 0 | 1 | 1 | 0 | 0 (D1) | 1 | 0 (door covered) |
| StuVi 2 | 1 | 0 | 1 | 0 | 0 | 0 (D2) | 1 | 0 (street front dark) |

## 2. Work list, in order

Triangle figures use the draft kit's published costs. Tier is close unless it says otherwise.

### Fix first (almost free; about +35 main triangles)

D1 to D9 in section 4. After D1, D2 and D4 the towers are right from across the street, before any close work.

### StuVi 1 (25,000 close)

**W1. Rebuild the ground floor as a brick building's ground floor.** Generic treatment, all NOT RESOLVED.
- Brick piers on `mesh` (they change the base's outline): 0.90 m wide, 0.25 m proud, y -0.2 to 3.8, centred on every
  SECOND bay line of every public wall (S1-E, S1-S, both courts, S1-N). The brick between the windows above is
  1.75 m wide and centred on the same lines, so the piers carry straight down. Texture: `mesh.wall("facade_3", a, b, y0, y1,
  (BLANK_U[0], BLANK_U[1], *band_v(B_BUFF)))` plus two returns, 6 triangles each, about 46 piers, 280 main.
- Service stretches are not shopfront. The steam plant is in the building (READ), so give S1-Nw, its two short
  neighbours and the northern 6 bays of S1-W a brick wall: one quad per stretch, 0.02 m proud, over the lobby band, no
  lit plate behind it. Put louvres in it (W7). Which stretch is the plant: NOT RESOLVED, say "generic".
- Close: slim caps on the painted mullions, 0.05 wide and 0.14 proud (`curtain_caps`, about 300 uprights, 1,800); head,
  transom and sill rails (430); granite plinth 0.45 high at each pier and a 0.15 granite curb under the glass (650);
  a precast course 0.30 high, 0.08 proud, at y 3.65 to 3.95 that hides the join of glass and brick (420).
- **3,300 close.** Keep a 4-triangle version of the course on detail (120).

**W2. Buick Street entrance**, S1-E at (-670.0, 248.8), under the built canopy (y 3.85, 1.7 m deep, keep it). Two
glazed pairs 0.91 x 2.13 in dark bronze frames with a 0.60 m transom, side light each side, pull handles, push bars,
hinges, closers, 0.25 kick plates, saddle threshold; entry panel; plain number 10, 0.20 high, on the
canopy's front edge; three round downlights under the canopy, lit at night; a dark mat. A second glazed pair for
the market 9 m south on the same wall, with a BLANK sign panel. Position of the first from the address (ESTIMATE), of
the market door NOT RESOLVED. **900.**

**W3. The two court entrances the map shows** (footways end on the wall, READ; what the doors look like is generic).
- S1-NCs at u 12.2: (-696.4, 275.6), back wall of the north court.
- S1-NCe at u 6.9: (-707.5, 284.4), west side of the north court; exists only after D1.
One glazed pair each, transom, 1.2 m flat hood 0.15 thick on `mesh.detail` with its foot at 2.6, wall pack light.
**700.**

**W4. Windows on floors 2 and 3** (k 1, 2; 198 windows). Replace today's pieces, do not add to them. Dark aluminium
fixed frame with one centre mullion, 0.05 bars (`fixed`, 30); precast sill 0.08 high, 0.07 proud, sloped, with a drip (15); a
soldier-course head in the wall's own brick, nearly flush (8). **Drop the white lintels**: nothing supports them and they
stop dead at floor 4. 52 each, **10,300.**

**W5. Floors 4 to 6** (k 3 to 5; 297 windows): flat frame, mullion, sill with its underside, 16 each, **4,750.**

**W6. Floors 7 to 17** (k 6 to 16; 777 windows): sill front and underside only, 4 each, **3,100.** Every window gets
the same sill, so the tower reads as one facade all the way up.

**W7. Service end**, S1-Nw. The mapped service drive, 3 m wide, ends on this wall at u 5.1, (-712.3, 307.6) (READ).
Roller door 3.0 wide x 3.4 high: slats, guides, hood box, 2 yellow-topped bollards on `mesh` at its jambs; steel service door
0.91 x 2.13 with a wall pack beside it; one louvre 2.4 x 1.8 at y 1.2 on S1-Nw and two 2.4 x 1.2 at y 2.2 on S1-W. **900.**

**W8. Services**: sprinkler connection and alarm bell on S1-E, 4 m south of the door; two hose bibs; two dome
cameras (Buick door, north court); four wall packs along S1-W and the north ends. **750.**

**W9. Masonry**: one movement joint every second bay, full height, 0.012 wide, on every wall over 12 m; shelf-angle
joint at each floor to k 5. **300.** On `mesh`: three steel flues 0.6 m across and 3.0 m high beside the plant box on the
18-storey roof (the plant is READ, the place NOT RESOLVED), 75 main.

### StuVi 2 (19,900 close)

**W10. The forecourt entrance on Harry Agganis Way.** The mapped footway crosses the forecourt and ends on S2-WF at u
16.8, (-854.4, 338.7) (READ). Four panes, u 15.4 to 18.8 between painted mullions: two pairs of glazed doors in silver
frames with a 0.8 m transom, long pulls, push bars, pivots, threshold, 2.4 m walk-off mat. Flat silver hood on `mesh`, 4.4 m
wide, 1.8 deep, 0.20 thick, underside at 3.0, three downlights; entry panel; plain number 33, 0.25 high. Behind the glass
the entry is bamboo (READ): if a lit plate is used here, make it a warm honey tone. The hood is generic. **1,100.**
The other pairs (eight in all, READ; places NOT RESOLVED): one pair on S2-W under the canopy at u 19, one on S2-Es at u 19
toward the car park, plain, the same kit. Keep the door on S2-N as one plain pair without its canopy. **900.**

**W11. Make the metal read as metal.**
- On `mesh`: in every bay a silver strip from 1.00 to 1.40 m (between window A and the metal strip), 0.02 proud, one
  quad from y 7.1 to the eave: 2 triangles a bay, about 190 main. Windows and metal then form one silver group and the
  terracotta becomes 0.8 m piers between them.
- On `mesh.detail`: two silver ribs per bay at 1.40 and 2.12 m, 0.05 wide, 0.10 proud, y 7.1 to the eave, one piece each
  (about 1,100); a silver panel 0.53 x 0.40 between one window A and the next above (2 triangles, about 3,500).
- Silver: a new plain colour near (186, 190, 194). `trim_metal` is (92, 96, 102), far too dark for "silver".
- The better cure is repainting bands `B_TERRA` and `B_WEST_1` (atlas owner, reported). If that lands, drop the strips
  and panels here and keep the ribs.

**W12. Two-storey glazed podium** (after D4). `curtain_caps` in silver on the painted lines, one cap through both
storeys, 0.05 wide, 0.14 proud (about 255 uprights, 1,530); transoms, head and sill (310); a silver slab-edge panel 0.55
high at y 3.6 to 4.15 with joints at every bay (300; its flat face, 80, on detail); a 0.15 granite curb (160). **2,300.** The clear
silver finish is an ESTIMATE from "glazed aluminium curtain wall" and "silver".

**W13. Bedroom windows.** Steel-tube frame round each window (READ), silver, 0.05 square, 0.14 proud, and a thin
sloped silver flashing for a sill. **No cream sills.**
- Floor 3 (k 2, 168 windows): whole frame and flashing with drip, 33 each, 5,550.
- Floors 4 and 5 (k 3, 4; 336): flat frame and flashing, 14 each, 4,700.
- Floors 6 to 10 (k 5 to 9; 840): flashing only, front and underside, 4 each, 3,350.
**13,600.** Above that the ribs of W11 carry the depth.
Decorative ceramic tile (READ that it exists): leave it out, or one tiled panel under window B with 0.1 m tile joints, on
floor 3 only, marked as generic. Do not guess a colour pattern.

**W14. Unit joints**: dark line 0.015 wide at every floor line and at every second bay line from y 7.1 up to k 9. **400.**

**W15. Services**: sprinkler connection and bell beside the forecourt door; intercom at the car-park
door; a 2.4 x 1.2 louvre and a steel service door on S2-N; two hose bibs; four wall packs. **700.**

**W16. The long canopy on Harry Agganis Way** (`way/1284919694`, a roof on posts, 5.3 x 36.6 m, READ from the map). It
belongs to this building but sits in **arena_fitrec's** list: agree who does it. Wanted: fascia with a drip and a joint every
3.6 m, a flashing where it meets the wall, base plates on the posts, a row of soffit downlights lit at night, one downspout
at each end. The mapped sidewalk runs under it, so nothing new may stand between the posts. **900** if it is yours.

### Tops, both buildings (detail, seen from the river path and the top view)

StuVi 2 level 26: slim silver mullions on the glazed crown (110) and posts every 1.5 m on the terrace guard (440). StuVi 1
floor 18: the same mullions, dark (100). StuVi 2 roofs: `roof_light` on the south tower instead of gravel (reflective roof, READ).

### Totals

| | close | detail | main |
|---|---|---|---|
| Today | 0 | 29,270 (StuVi 1 13,426; StuVi 2 15,844) | 1,944 |
| StuVi 1: W1 to W9 (3,300 + 900 + 700 + 10,300 + 4,750 + 3,100 + 900 + 750 + 300) | 25,000 | about 400 | +360 |
| StuVi 2: W10 to W16 (2,000 + 2,300 + 13,600 + 400 + 700 + 900) | 19,900 | about 5,200 | +240 |
| Fixes D1 to D9 | 0 | | +45 |
| Reserve: review fixes, more frames on floors 5 to 7, short walls | 5,100 | | |
| **After** | **50,000** | **about 5,600 (must stay under 29,270)** | **about +650** |

Densest 25 m cell: the north-court corner of StuVi 1, about 6,000 close. No risk against the 40,000 limit.

## 3. Detail pieces that should leave `mesh.detail`

All of it is laid by `lmb_stuvi_detail`. Move or replace it; beyond 50 m the painted window, sill, mullion and head
rail stand in the same places, so nothing jumps, except the white heads, which are not in the paint (W4 drops them).

| Call | Pieces | Triangles | Do |
|---|---|---|---|
| `lmb_curtain(..., "lmb_frame_dark")` | ground-floor mullions, transom, foot rail, both buildings | 3,510 | replace on close (W1, W12) |
| `lmb_windows` full, k 1 and 2, StuVi 1 | 182 frames with mullion, sill, head | 9,100 | replace on close (W4) |
| `lmb_windows` full, k 1 and 2, StuVi 2 | 304 frames with cream sill | 10,336 | replace on close (W13) |
| `lmb_windows` "sill", k 3 to 8 | 1,554 loose sill strips (546 + 1,008) | 6,216 | replace on close (W5, W6, W13) |
| `add_door` (two doors) | jambs, leaf, push rail, tie rods | 108 | keep a plain leaf on detail, hardware on close |

Simplest: empty `lmb_stuvi_detail`, build everything from `tools/closeup/stuvi.py`. That frees about 29,000 detail
triangles in views from Comm Ave, the bridge and the river path.

## 4. Defects in what is built now

Cameras are `?view=street&...&quality=high` lines.

- **D1. Blank wall in StuVi 1's north court**, S1-NCe, 25.2 m x 28.6 m of plain brown. Cause: in `_west_split` a neighbour's
  corner counts only within 0.1 m of the edge, and the cross block's corner lies about 0.17 m off, so the whole 43.6 m
  edge is taken for a shared wall. Fix: `point_seg_dist(p, a, c)[0] < 0.1` -> `< 0.3`. Tried: the edge splits at (-708.7, 277.6)
  and 8 more bays per storey appear; StuVi 2 and the other joints do not change.
  `lng=-71.115872&lat=42.352698&yaw=119.1&eye=1.7&pitch=20&hour=13`
- **D2. StuVi 2's street foot is blank**, S2-W, 38 m long, y -0.2 to 7.1, and 3.5 m more at its south end. Cause: the canopy
  `way/1284919694` counts as a neighbouring building, so the wall is a party wall up to its roof. Fix in
  `landmark_stuvi`: pass `{b.ref, "way/1284919694"}` as `exclude` to `build_volume`. Tried: all 15 bays get glass and windows.
  `lng=-71.118160&lat=42.353345&yaw=-54.2&eye=1.7&pitch=12&hour=13`
- **D3. Ways that lead to no door.** Forecourt path into glass: `lng=-71.118075&lat=42.353031&yaw=-83.4&eye=1.7&pitch=12&hour=13`.
  Service drive into glass: `lng=-71.116158&lat=42.352860&yaw=175.6&eye=1.7&pitch=14&hour=13`. Two footways in the north court.
  Cures: W3, W7, W10. For StuVi 2 set `v.door = False` and place the doors yourself.
- **D4. StuVi 2 has one glazed storey, the source gives two** (section 1). `build_walls` and `lmb_storeys` both use
  `band = ground if (k == 0 and v.ground) else up`. Change both to `k < getattr(v, "ground_storeys", 1)` and set
  `v.ground_storeys = 2` on both towers. Those lines are outside your area: change only them and report it. Tried: works.
  Generic lit quads are off for this band (`FIXES_LIGHTS_OWN_LIT`), so also lay a lit band on storey 2.
- **D5. Bars and light across the doors.** `lmb_curtain` runs its mullions, transom and foot rail over both doors, and at night the
  lobby plate (0.20 out) covers leaf, frame and head completely. By day the Buick door is a black hole with bar stubs over its
  head. Fix: `keep_clear=[(x, y, half width)]` for the bars, split the plate at each door, set the plate 0.12 out.
  `lng=-71.115586&lat=42.352229&yaw=80.7&eye=1.7&pitch=8&hour=13`, and `lng=-71.115544&lat=42.352212&yaw=68.7&eye=1.7&pitch=0&hour=21`
- **D6. Z-fighting down the joint of StuVi 2's towers**, 0.3 m wide and 58 m high, east side at (-831.3, 360.5) and west side at
  (-861.9, 365.4): the north tower's shared edge is pushed out 0.3 m (`wall_out`), so its side wall overlaps the south tower's in
  the same plane, with a pale hairline beside it. Fix: a silver joint cover 0.6 m wide, 0.05 proud, y 3.9 to 61.8, on `mesh`
  (6 triangles a side), or no offset on edges shared by two pieces of one building.
  `lng=-71.117454&lat=42.353202&yaw=71.3&eye=1.7&pitch=30&hour=13`
- **D7. Floating sill strips on floors 4 to 9.** They have a front and a top but no underside, 0.21 m out, so from the pavement
  each is a thin pale line hanging in front of the lower window. 1,554 of them. Cure: W5, W6, W13.
  `lng=-71.115556&lat=42.352158&yaw=68.2&eye=1.7&pitch=42&hour=13`
- **D8. Mullions 0.26 m deep** hide the glass along the wall; they are that deep only to clear the 0.20 m plate. Cure: D5, W1, W12.
  `lng=-71.116387&lat=42.352380&yaw=-28.3&eye=1.7&pitch=12&hour=13`
- **D9. StuVi 2 wears StuVi 1's brick family**: style "buff" gives brown party walls, a brown 1.45 m parapet over the glazed crown and
  concrete trim. Use style "metal" with your silver as `v.trim_mat`; the bands are set by hand, so the walls do not change.
  Check the top from `lng=-71.1167&lat=42.3520&yaw=0&eye=170&pitch=-55&hour=13`.
- **Night, both.** StuVi 2's front on Harry Agganis Way is black for two storeys (D2). Both ground floors are one flat peach band with no
  break. Split the plates into rooms of 2 to 4 bays with two or three tones, leave StuVi 1's service stretches dark, keep entries
  brightest. Street-lit lobby hours (15:00 to 01:30) and the crown band are right.
  `lng=-71.118160&lat=42.353345&yaw=-54.2&eye=1.7&pitch=14&hour=21`

Not a defect: one picture came back without any detail pieces after a long camera jump; the same spot was right the second time.
Shoot again before you chase a missing piece.

## 5. What stays unresolved, and what to do instead

| Open | Use |
|---|---|
| StuVi 1 cladding and colour (OPEN-ITEMS (g) 11: built buff, survey guesses red-brown) | keep the buff brick; not worth a repaint without a photo check by a person |
| StuVi 1 ground floor: how much glass, piers, base stone | W1, the usual base of a brick apartment house of 2000 |
| StuVi 1 light precast banding (ESTIMATE in b5/05) | only the one course at y 3.8 |
| StuVi 1 plant room, louvres, flue | W7, W9, plain and few |
| StuVi 2 terracotta colours, panel layout, where the extra curtain wall goes | keep both colours; W11 changes only the share of metal |
| StuVi 2 decorative ceramic tile | leave out, or W13's one plain panel |
| Where six of StuVi 2's eight door pairs are | W10: two plain pairs on the walk sides, no more |
| StuVi 2 canopy: material, posts | as built, plain, W16 |
| Courtyard paving and planting; where the car park ends | not buildings: leave the ground to its owner |

Dead ends, do not repeat: the Penn State thesis site answered 503 on every page, cannondesign.com is blocked here; no written
source found gives StuVi 1's facade. The 2012 Master Plan text has nothing on either facade. A CC photo of both towers from the BU
Bridge is on Wikimedia Commons ("BU StuVi 1 and 2.jpg"); I did not open it, a person can settle the brick colour with it.

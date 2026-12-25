> Survey notes for the building detail pass, area `cds`, written 22 December 2026 from public sources, the map and the
> code of that day. Line numbers of tools/make_building_models.py have moved since: search for the function names.
> The rulings in docs/plan-realism-pass.md win over these notes. READ: has a source. LOOK: seen in a photo. ESTIMATE: ours.

> **Superseded, 25 December 2026:** the building was rebuilt from photos and the architect's published drawings of the finished
> building. See `refs/survey/cds-as-built.md`; where this dossier differs (panel spacing, lean of the louvres, glass podium, the
> open crown, doors), that file wins.

# Dossier: cds (Center for Computing & Data Sciences, 665 Comm Ave)

For the builder. Study only: nothing in the repository was changed. Code read at commit 3bb485e.
Pictures: (a scratch file, not in the repository) s1 (generic), s2 and s3 (day), s4 (21:00).
Every built coordinate below was printed by the generator's own functions. Confidence words: READ, ESTIMATE, NOT RESOLVED.

Code, `tools/make_building_models.py`: constants 8384 to 8390, `cds_frame` 8393 to `landmark_cds` 8633-8763; bands `B_CDS_1..4`
painted at 1629 (do not edit); `LMB_CURTAIN` 10004, `LmbWall` 10021, `lmb_curtain` 10190. Colours `cds_*` at 2599.

**Coordinates.** Everything here is in the building's own grid, from `cds_frame()`: `to_xy(u, v)`, u metres east along Comm Ave
from the south-west corner, v metres north. Comm Ave wall v = 0, Granby St wall u = 0. Tower floor f starts at `lvl(f)` =
21.2 + 4.517 (f - 5): L5 21.2, L7 30.2, L10 43.8, L12 52.8, L15 66.4, L17 75.4. Podium floors 6.0, 11.07, 16.13, 21.2.

## 0. The five things that matter most

1. **The blocks are stacked in the wrong order** (D1). The built tower is a north-south mirror image, with one break at the
   wrong floor. OSM's own parts and the architect's deck agree with each other on all six blocks. It is a one-line fix.
2. **The tower has two facades, not one** (item 2). Diagonal louvres on the two sides a block overhangs; tall silver sawtooth
   panels on its two recessed sides. Today all 24 block faces are flat rust stripes. The survey only INFERRED "one system".
3. **Both door groups are in walls with no overhang, under canopies nobody documents** (item 3). The survey says the canopy IS
   the podium overhang. The two recesses under it exist in the model, are empty, and are where the architect draws the doors.
4. **At 1.5 m the lobby is black sticks on a flat sheet.** No caps, gaskets, base, sill or door-height rail; at night the lit
   panes stop in mid-glass where a rail is painted but not modelled (D3), and the doors are black holes (D4).
5. **The overhang is a blank brown plane** 5.2 m deep over the sidewalk corner, the biggest empty surface a walker sees (item 5).

## 1. Buildings (1 of 1)

| id | building | now | what breaks it up close | items |
|---|---|---|---|---|
| `way/277434241` | Center for Computing & Data Sciences, 665 Comm Ave; `landmark:cds`; 93.0 m, 19 storeys, free-standing on all sides | main 1,469, detail 5,421, close 0, lit quads 310. Recessed lobby, 3-storey glass podium, five stacked blocks, L17, open crown frame, one podium-roof pavilion | see section 0 | 1 to 12, D1 to D11 |

Score today against the definition of done (0 / 1 / 2): windows 1, entrances 0, wall 1, top 1, services 0, sides 1, itself 0, night 1.

### Walls a player can reach

| wall | edges | reach |
|---|---|---|
| Lobby ring `way/1323777973`, 0 to 6 m, 230 m round (index: from, L) | 0 north 27.1; 1 NW recess, faces west, 5.4; 2 NW recess, faces north, 6.8; **3, 5, 11, 13 chamfered corners 1.3 to 1.7**; 4 Granby 23.3 at u 5.2; 6 south recess 22.2 at v 5.2, u 6.2 to 28.35; 7 step 5.2 at u 28.35; 8 Comm Ave 51.9 at v 0, u 28.35 to 80.2; 9 east step 4.9; 10 east recess, faces south, 4.15 at v 4.85, u 80.2 to 84.4; 12 east 11.7 at u 85.3; 14, 15 NE; 16 courtyard 39.6 at v 22.2; 17 courtyard west side 14.0 at u 40.25 | all of it, full close tier |
| Podium `way/1323777974`, 6 to 21.2 m | 0 south 87.0; 1 east 22.2; 2 north 46.8; 3 14.0; 4 north 40.3; 5 west 36.2 | all of it from below |
| Blocks, 21.2 m up | 36 x 36 m each | L5 to L11 are within 50 m of a sidewalk; above that detail tier only |

Overhang depth (podium past lobby): west 5.2 m, south 5.2 m for u 0 to 28.35, east 1.7 to 6.8 m, north-west recess 5.4 x 13.1 m.
Neighbours: Stone Science 24 m west, Sargent 8.8 m east (starts u 95.9), rear row houses about 12 m north (v 48).
Walkers use lines at v = -6, u = -4 and -8.3, u = 90.4 (2.2 m wide), and the rear path (56, 40) - (56, 34) - (81, 34) - (81, 30) - (90, 30).

## 2. Work list, in order of what a walker notices

| # | item | tier | close triangles |
|---|---|---|---|
| 1 | Block order (D1), no shadow gap (D2) | mesh | 0 |
| 2 | Two facades: louvre blades and sawtooth panels | detail + close | 4,144 + 5,040 |
| 3 | Four entrances and a service door | detail + close | 4,500 |
| 4 | Lobby curtain wall, base curb | close | 7,164 + 530 |
| 5 | Soffit under the podium | close | 3,500 |
| 6 | Podium curtain wall | close | 6,380 |
| 7 | Terrace edges, guards and planting (L5, L7) | mesh + close | 2,400 |
| 8 | Covered bicycle parking, east side | mesh + close | 2,200 |
| 9 | Services | close | 1,000 |
| 10 | Platform bench in the south recess | mesh + close | 500 |
| 11 | OPTIONAL, needs a yes: louvres on the podium | detail + close | 4,000 |
| 12 | Reserve for the reviewers' second look | close | 8,642 |
| | **Total** | | **50,000** |

Densest 25 m cell (south-west corner) is about 8,000 to 10,000: no danger to the 40,000 limit.
**Detail total after this list: 4,998** (blades 2,848, panels 1,680, copings 310, door outlines 160); with item 11 about 5,300. Today 5,421.
That only works if the moves in section 3 are made. Main: about +300 net (bench 130, bicycle shelter 260, terraces 200; canopies, drum and gap leave).

### Item 1. Block order (mesh, `landmark_cds`, `blocks = [...]`)

    blocks = [(("W","N"), 5, 6), (("E","N"), 7, 9), (("E","S"), 10, 11), (("W","S"), 12, 14), (("W","N"), 15, 16), (("E","N"), 17, 17)]

| floors | built now | OSM part and its extent | deck |
|---|---|---|---|
| 5-6 | SW | 1323777976, 21.2-30.1 m, u 0 to 35.6, v 7.6 to 43.0: **NW** | "Level 7 - West Terrace" |
| 7-9 | SE (7-8) | 1323777977, 30.1-43.7 m, u 6.9 to 43.3, v 7.6 to 43.0: **NE** | "Level 10 - North Terrace" |
| 10-11 | NE (9-11) | 1323777978, 43.7-52.6 m, u 6.9 to 43.3, v 0 to 36.2: **SE** | "Level 12 - East Terrace" |
| 12-14 | NW | 1323777979, 52.6-65.9 m, u 0 to 35.6, v 0 to 36.2: **SW** | "Level 15 - South Terrace" |
| 15-16 | SW | 1323777980, 65.9-74.7 m: **NW** | "Upper West Terrace" (L17) |
| 17+ | SE | 1323777981, 74.7-88.1 m: **NE** | |

- Source READ: OSM building:part data in the repo's snapshot; KPMB's deck to the Boston Civic Design Commission, 12 March 2019, pages 50 to 57
  (it also says the colour "wraps and steps vertically clockwise up the building"). The survey's two fixed facts (east terrace at L12, west at
  L17) hold in both orders, which is how the mirror got in: the survey followed one engineer's article that says "counterclockwise".
  **This changes massing the contract calls settled: get the coordinator's yes first, it is the best single fix here.**
- Use OSM's plate extents: W (0, 35.6), E (6.9, 43.3), S (0, 36.2), N (7.6, 43.0). The podium-roof pavilion then abuts the first block
  exactly (it starts at u 35.58; today it is 0.42 m inside).
- What follows by itself: `cds_strip`, `cds_corner`, `cds_parapet` covers. What you must redo by hand: the podium-roof planting rectangle
  `(36.3, 22.6, 39.9, 35.8)` and its two shrubs (that strip changes) and a new **L5 south terrace** v 0 to 7.6 along the whole front (READ,
  "a south facing terrace overlooking Commonwealth Avenue"). Block 5-6 now overhangs the rear lane by 6.8 m at 21.2 m: its soffit shows.

### Item 2. The two facades (`cds_storeys` call for the blocks, plus new geometry)

READ that both exist on the finished building: Green Engineer's case study ("diagonal louver facades and sawtooth blade facades that are
triple-glazed"). READ from the deck, pages 45 to 47 and 63, 64: louvres where the floor is two bays deep, sawtooth where it is one bay deep.
The core stays put, so that is one rule: **louvres on the two sides the block is shifted toward, sawtooth on the other two.**

| block | louvres | sawtooth |
|---|---|---|
| 5-6 NW, 15-16 NW | W, N | S, E |
| 7-9 NE, 17 NE | E, N | S, W |
| 10-11 SE | E, S | N, W |
| 12-14 SW | W, S | N, E |

So from Comm Ave, bottom to top: silver, silver, rust, rust, silver, silver. This agrees with the deck's Comm Ave elevation (page 93).

**Louvre blades.** Material: painted aluminium, use the painted rust (178, 84, 46), under side (118, 52, 32).
- Section (ESTIMATE, scaled from the deck's detail): rectangular tube 0.11 wide x 0.38 deep, its inner face 0.10 clear of the glass, on
  stainless pins (READ: "Stainless Steel Support Pin", "Aluminum Mullion", "Triple Pane Insulated Glazing Unit").
- They lean like "/" seen from outside, about 67 degrees from level (ESTIMATE, deck), run unbroken over the whole block, clipped level at top and bottom.
- Spacing: **exactly on the painted stripes**, or paint and blades will fight. 8 a tile, tile = wall length / 5 = 7.2 m, so 0.90 m apart; the
  stripe centre at the top of a storey is at px 4 + 16 n of 128. Painted lean today: 0.797 m along per m up (51 degrees). If the atlas owner makes
  the one-line change in section 6, it becomes 0.398 (68 degrees). Read the lean from one constant so both cases work.
- Detail: 44 to 46 blades a face, front, under and upper side, 6 triangles (4 on L15 and up): 2,848.
- Close, blocks 5-6, 7-9 and 10-11: end caps 1,072; on 5-6 and 7-9 the back face and one pin a storey (0.02 square, 0.10 long, 6 triangles): 3,072.

**Sawtooth panels.** Use the wall band `B_CDS_FRIT` (18) with `glassfacade_0`: it was painted for this building, has pale slab edges, light uprights and
registered windows, and **no building uses it**. No new paint needed.
- 6 a tile: spacing 1.20 m, panel 0.60, glass 0.60 (READ: "vertical sawtooth with 40% vision glazing"; widths and depth ESTIMATE from the deck's plan
  and detail). Put panel n at tile * n / 6; every second one then covers a painted upright (px 0, 42, 85).
- Section: a wedge. As you face the wall the right edge stands 0.27 out, the left edge 0.06, with a square return at the right edge.
- Colour: mirror-bright metal, about (206, 214, 220), ESTIMATE. The survey's cladding spec reads "Brite Mirror finish ... Russet Pearl" (READ); which of
  the two goes on which part is NOT RESOLVED. Do not put russet on the panels on a guess.
- Detail: 30 a face, front, return and lower cap, 5 triangles (4 on L15 and up): 1,680.
- Close, blocks 5-6 and 7-9 (four faces, 120 panels): a slim dark cap 0.05 x 0.04 at each side of the glass (12 a panel); a 0.012 lap joint across the
  panel at each floor and a sill and head bar at the glass (12 a panel a storey): 5,040.

**Lit panes.** `light_windows` puts its plate 0.12 m out, which would cut through both. Pass `out=0.05` through `cds_storeys` for this building and look for
flicker from 200 m at `--hour 21`; if there is any, use 0.08 and start the panel's thin edge at 0.10.

### Item 3. Entrances (`cds_entrance`, called at 8695)

READ: survey, "canopy: the podium overhang", "full-height glazed doors in the curtain wall", steps 0; IMP amendment 2019, "four main entrances", accessible.
Positions READ from the deck's ground plan (pages 17, 25), whose outline matches the lobby ring to the decimetre; as built they are ESTIMATE.

| door | wall | centre | leaves | camera (`view=street&eye=1.7&hour=13`) |
|---|---|---|---|---|
| Main | edge 6, v 5.22, under the south overhang | u 11.1 (8.65 to 13.55) | two pairs side by side | `lng=-71.103314&lat=42.349876&yaw=-9.1&pitch=6` |
| East | edge 10, v 4.85, east recess | u 82.3 | two pairs, the wall is 4.15 m long | `lng=-71.102458&lat=42.349774&yaw=-9.1&pitch=6` |
| North-west, accessible | edge 1, u 13.1, faces west | v 33.6 | one pair | `lng=-71.103290&lat=42.350184&yaw=-99.1&pitch=6` |
| Courtyard | edge 16, v 22.21, faces north | u 51.6 | one pair | `lng=-71.102773&lat=42.350067&yaw=170.9&pitch=6` |
| Service | edge 0, v 36.21, faces north | u 31.1 | one steel leaf | same as north-court camera in D5 |

- Remove both canopies and the present groups at u 36 and u 66 on the flush wall. The survey's note "main entrance near the tower/podium junction, multi-leaf
  or revolving" came from a small plan; no source shows a revolving door. Drop the drum (it is recorded for collision: re-bake).
  If the coordinator wants the old spots kept, keep the leaves and still delete the canopies.
- Each pair: `K.door(leaves=2, style="alum", handle="pull")` with leaves 0.95 x 2.45, dark frame `cds_doorframe`, transom light up to the painted rail at 3.89,
  pulls 0.03 round and 0.9 long, bottom rail 0.25, hinges, closer, threshold, push-to-open plate (post or wall) at 0.9, a mat flush in the floor.
  Do not put `glass_dark` boxes behind the leaves: frames only, and let the wall's own glass and lit pane show through.
- Lamps: two or three recessed downlights 0.15 across in the soffit over each door, lit at night (generic, ESTIMATE).
- Detail: only an outline of the frames, 160 for all.

### Item 4. Lobby curtain wall and base (replaces `lmb_curtain` for `recs_g`)

About 210 uprights at 1.17 to 1.25 m, on the painted lines px 1, 22, 43, 65, 86, 107. Module is NOT RESOLVED: keep the painted one.
- Upright (30 triangles, close): cap 0.065 wide standing 0.09, front edges bevelled 0.01; a dark gasket line 0.012 each side; a splice joint at 3.0 m; a foot
  clip. Today's are 0.12 x 0.16 and read as fence posts. Dark bronze-black: keep `cds_doorframe` (the deck's mullion swatch is near black, READ).
- Rails (864): 0.38 (sill, sloped, with drip), **3.89 (painted, missing today)**, 5.34, and a head channel under the soffit at 6.0.
- Base curb (530): 0.375 high, 0.05 proud, stone grey, joints every 1.5 m, cut at every door. The band already paints a dark base to exactly 0.375. READ that the
  building "is raised 1.25' above ground level" (0.38 m); the plaza is graded up to it, so no steps.

### Item 5. Soffit under the podium (`mesh.flat("cds_soffit", [p_ring], y_g, False)`)

- Linear slats 0.09 wide, 0.04 deep, 0.14 apart, warm grey-brown, broken every 7.2 m; along the wall on the west and south overhangs, mitred at the corner;
  filling the NW recess and the east overhang. A dark slot every 1.8 m, unlit. A drip channel 0.15 wide along the outer edge. 24 recessed downlights.
- Source: the deck's two street views (pages 16, 26) draw a slatted soffit with line lights: READ as design, as built NOT RESOLVED. Lit soffits are NOT RESOLVED
  in the survey: light only the downlights at the doors.
- Tower soffits: the surface shader already gives `cds_soffit` panel joints. Add nothing on close.

### Item 6. Podium curtain wall, 6 to 21.2 m (replaces `lmb_curtain` for `recs_p`)

146 uprights at 1.75 to 1.85 m on px 1, 33, 65, 97. First storey 20 triangles each (cap 0.06 x 0.08, gaskets, stack joint), upper two 10. Rails a storey: 1.03 m
above the floor (**painted, missing today**), 4.51, and a two-line slab edge at the painted trim. 6,380.
The white diagonal steel seen through the glass (two-storey trusses, READ) cannot be modelled behind an opaque wall: leave it out.

### Item 7. Terraces and roof edges

READ: eight green terraces for outdoor space and rainwater; the deck's L7 plan shows a planting band round the edge and a boarded deck about 4.1 x 11.5 m at the
north end with one door to it. So: planting on the outer 1.1 m, deck inside, not a solid green slab.
- Mesh: recolour the deck part (two flat quads a terrace) for L5, L7, L10, L12, L15, L17. Replace box shrubs by low grasses in the band.
- Close, L5 front and L7 only (the rest is out of range): coping joints every 2.4 m, a guard 1.07 high set 1.1 in from the edge (glass panels 1.5 m, shoe, top rail,
  ESTIMATE), 60 grass clumps, 6 scuppers.

### Item 8. Covered bicycle parking

READ: "120 covered bicycle storage spaces on the eastern edge of the Site" (IMP amendment), "transparent bike storage" along Sargent's west wall (deck); the survey
has a bike shelter in the plaza. Nothing is there. Glass-sided shed u 92.4 to 95.4, v 2 to 30, 2.6 high, flat roof, posts every 3.6 (mesh 260, recorded for
collision); hoops 0.75 apart, 60 of them, and panel clips (close). Dimensions ESTIMATE. It leaves the path at u 90.4 clear by 0.9 m. Camera
`lng=-71.102339&lat=42.349911&yaw=-99.1&pitch=4`. Ask first whether another area draws it in `src/props*.js`; today none does.

### Item 9. Services (generic, ESTIMATE)

Sprinkler connection with a bell on step 7 (u 28.35); three hose bibs; two intake louvres and two wall packs on the north
wall near the service door; the number 665 at the main door. No name, seal or lettering.

### Item 10. Platform bench

READ in the deck ("Bench Platform", page 19): a low stepped seat where the front steps out at u 28. As built NOT RESOLVED, so build only the part inside the recess:
u 20 to 28, v 0.6 to 4.6, 0.45 high, slatted top, mesh 130. Keep u 6 to 17 clear for the doors, and nothing on the sidewalk (v below 0).
Camera `lng=-71.103212&lat=42.349837&yaw=-58.5&pitch=2`.

### Item 11. OPTIONAL: louvres on the podium

The deck draws rust louvres over the upper podium floors on Comm Ave and Granby, and sawtooth on its east end. The survey, from Street View in July 2026, says "glass podium"
and "louvres starting above the podium line". **CONFLICT.** Default: leave the podium as open curtain wall. If someone confirms from a photo: south and west, floors at 11.07 and
16.13 m, blades 1.8 apart, same section and lean. Otherwise the 4,000 goes to the reserve.

## 3. Pieces to move from detail to close

| function | pieces | triangles |
|---|---|---|
| `lmb_curtain(... recs_g ...)` and `(... recs_p ...)`, 8700 and 8707 | all uprights and rails; replaced by items 4 and 6. The painted lines carry it beyond 50 m | 4,470 |
| `cds_entrance` | drum posts, floor ring, pulls, kick plates, mats, canopy lip; replaced by item 3 | 329 |
| block loop, `wl.bar(... "cds_trim" ...)` | spandrel lines and corner posts; drop them, blades and panels cover the same lines | 312 |
| `cds_parapet` copings | **keep on detail**, they read from across the street | 310 stay |

## 4. Defects in what is built now

Add `view=street&hour=13` to each line.

- **D1. Block order mirrored** (item 1). `lng=-71.103102&lat=42.349437&yaw=-1.7&eye=1.7&pitch=33`.
- **D2. A black band 1.1 m high round the foot of every block** (`cds_gap`, `CDS_GAP`). No source has it; the deck's elevation shows the facade running down to the soffit. It
  also squeezes a full-height tile into the first storey of each block, so the stripes change angle there. Start the storeys at y0 and delete the band (48 triangles). Same camera.
- **D3. Painted rails without bars.** Lit panes end at 3.84 m in the lobby and 1.11 m above each podium floor, in mid-glass, because `LMB_CURTAIN` lists only row 7 for `B_CDS_3` and `B_CDS_4`
  (missing: 51 and 22.5). `lng=-71.102827&lat=42.349796&yaw=24.6&eye=1.7&pitch=8&hour=21`.
- **D4. Doors at night:** the leaves are black in a lit wall, and the lit plate (0.12 out) covers the dark surround (0.08 out), so the frame disappears after dark.
  `lng=-71.103024&lat=42.349797&yaw=-9.1&eye=1.7&pitch=8&hour=21`.
- **D5. Black fences at the rounded corners.** Lobby edges 3, 5, 11, 13 are 1.3 to 1.7 m long but get a whole tile, so 6 uprights stand 0.2 m apart; the pavilion's four chamfers have the
  same squeezed paint. Give edges under 2.5 m the texture span of one pane (px 2 to 21) and a post at each end. The deck draws these corners as curved glass (READ): a bevel is enough.
  `lng=-71.102446&lat=42.349733&yaw=12.7&eye=1.7&pitch=16`; north court `lng=-71.102740&lat=42.350196&yaw=154.2&eye=1.7&pitch=14`.
- **D6. Corners of the curtain wall are two separate posts with an open notch.** Close them with one L-shaped post. `lng=-71.103185&lat=42.349852&yaw=-66.4&eye=1.7&pitch=6`.
- **D7. Canopies with no source** (item 3), 2.4 m over the sidewalk; the survey names the overhang as the canopy. `lng=-71.102508&lat=42.349765&yaw=61.5&eye=1.7&pitch=12`.
- **D8. Mats float:** a black slab 0.01 above the paving, on the open sidewalk. Same camera as D7.
- **D9. Revolving door** is a closed dark drum: no wings, no opening. Goes with item 3. `lng=-71.102987&lat=42.349826&yaw=41.6&eye=1.2&pitch=-12`.
- **D10. Pavilion on the podium roof** has no uprights and stands 0.42 m inside the first block. Fixed by item 1. `lng=-71.102302&lat=42.349488&yaw=37.4&eye=40&pitch=-22`.
- **D11. Comments to correct:** "One skin of rust-coloured diagonal louvres", "counterclockwise", "a shadow gap" in the `landmark_cds` docstring.

No z-fighting seen by day or at 21:00 at these spots.

## 5. What stays unresolved, and the stand-in

- Podium cladding (item 11): keep glass. Soffit finish and lighting: slats, door downlights only.
- Which floors carry the last two of the eight terraces: L5, L7, L10, L12, L15, L17 are READ; add none.
- Curtain wall module, joint sizes, door leaf counts as built: keep the painted module, generic doors.
- Crown: the survey's open-air frame over L17 is built; the deck only adds an "open skycourt" to the south-east. Leave it. How its sides are screened: NOT RESOLVED.
- Exterior columns at street level: none in any source, the podium overhangs freely. Add none.
- Site trees, planting beds, paving: `src/`, not yours.
- I could not check a photograph: loading the survey's open-licence photo links was blocked here. A person looking at one photo of the south side can settle D1, item 2 and item 11 in a minute.

**OPEN-ITEMS checked:** (f)2, the crown at night, is **already built** (`crown:` in `src/citylights.js`). (g) CDS "five blocks, corner terraces" is built, but in the wrong order (D1).
`landmark-corrections.md` "Podium 5 storeys" is superseded. `b5/09` row 10, "no vertical fins in any source", is **contradicted** by two READ sources.

## 6. For other owners

- Atlas (`paint_cds_bands`, `B_CDS_1`): change `d = (x + (y - oy)) % 16` to `(x + 0.5 * (y - oy)) % 16` for a 68 degree lean that still joins across storeys, and narrow the stripe from 8 px to about
  5 so it matches real blades. If it cannot be done, follow the painted 51 degrees.
- Surface table (`src/building-surface.js`): give the new panel material the `glass_sheet` class so it reflects.
- Night (`src/citylights.js`): the "block" groups are fixed 12 m slices from the ground; the real breaks are 6.0, 21.2, 30.2, 43.8, 52.8, 66.4, 75.4 m, so a lit group straddles two blocks.
- After item 1 and item 3: re-run `npm run buildings` and `npm run collision`.

## Sources

Repo: `refs/survey/facades.json` row 138; `landmark-corrections.md` (CDS); `b5/09` rows 9 to 15; `b5/07-night.md`; `b5/CHANGE-PLAN.md` (g)7; OSM parts in `tools/osm-snapshot`.
Web, facts only, no image copied:
- KPMB, "Project Review", Boston Civic Design Commission, 12 March 2019: bostonplans.org/getattachment/2abe0946-66cf-4b17-a437-3f1d9259d5f2 (103 pages; a design-stage set, three years before opening).
  Sizes marked ESTIMATE were scaled from its drawings against its own printed 117'-4" floor width.
- Fifth Amendment to the 2013-2023 IMP: bu.edu/community/files/2019/04/BUIMPAmendment04.26.2019.pdf, pages 4-2 and 4-3 (entrances, bicycle spaces, lane).
- greenengineer.com/case-study/bu-computing-data-sciences-center (finished building: two facade types, raised 1.25 ft).
- dezeen.com 2022/12/13 and metalocus.es (four-storey podium, louvres over triple glazing, eight terraces).
- SAH Archipedia, Archpaper, Archello and the Construction Specifier would not open.

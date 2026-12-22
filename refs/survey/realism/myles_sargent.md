> Survey notes for the building detail pass, area `myles_sargent`, written 22 December 2026 from public sources, the map and the
> code of that day. Line numbers of tools/make_building_models.py have moved since: search for the function names.
> The rulings in docs/plan-realism-pass.md win over these notes. READ: has a source. LOOK: seen in a photo. ESTIMATE: ours.

# Dossier: area "myles_sargent" (4 buildings, close-tier allowance 65,000 triangles)

Code read at commit e284be1. Nothing in the repository was changed.
Pictures: (a scratch file, not in the repository) a (Myles), b (CILSE), c (Academy), d (Sargent), e and f (custom day views), n (21:00). Each has a `sheet.png`.
Confidence words: **READ** (a published text or a filed drawing says it), **SEEN** (visible in a photograph published by the owner, the architect or in a city filing; looked at, not copied, not measured), **ESTIMATE** (mine), **NOT RESOLVED**. SEEN counts as a source for what a thing is, not for its size.
Sizes without a word are ESTIMATE from ordinary practice. Nothing was measured from Google 3D or satellite views. No picture may be copied into the repo.
Camera lines go to `node tools/shoot.cjs <port> <outdir> --sheet '<name>=view=street&lng=..&lat=..&yaw=..&eye=1.7&pitch=..' ...`.

**Read this first.** For all four buildings, published sources contradict what the survey inferred and the game built. The contract's "Rulings on the shape of buildings" has no row for them, but its general rule (architect's documents and city filings beat a shape the survey inferred) covers them. Items marked **[SHAPE]** change the main mesh and collision: get the lead's yes first. Everything else can start at once.

**Clear widths** (mapped footways, 2.4 m wide, near edge to wall): Myles Beacon Street 0.3 m, Myles Bay State Road 0.7 to 0.9 m, Academy University Road 0.6 m, CILSE front 1.2 m, Sargent front 4.7 m. On the first three keep everything under 2.2 m within 0.3 m of the wall.

## Triangles now (unmodified generator)

| building | mesh | detail | close |
|---|---|---|---|
| Myles Standish | 1,899 | 21,920 | 0 |
| BU Academy | 214 | 19,412 | 0 |
| Sargent | 416 | 270 | 0 |
| CILSE | 1,256 | 4,016 | 0 |
| area total | 3,785 | **45,618 (must not rise)** | 0 |

Recount: `cd (a scratch file, not in the repository) && python3 an.py way/<id>`. It passes no streets, so doors chosen by `street_edges` land on other walls than in the game; the totals are right.

Budget on close: **Myles 31,000 + CILSE 13,500 + Academy 11,500 + Sargent 9,000 = 65,000.** Expected detail after the work: about 20,000. Main mesh: about +600 net if every [SHAPE] item is approved. Densest 25 m cell: Myles around the Beacon Street entrance, about 9,000.

---

## 1. The four buildings

| id | name, address | type | has now | what most breaks the illusion up close | items |
|---|---|---|---|---|---|
| `way/29557600` | Myles Standish Hall, 610 Beacon Street (Raleigh Street to the point where Bay State Road meets Beacon) | 1926 hotel, now a residence; 9 storeys; `landmark_myles` L12213, `myles_storefront` L12141, `myles_nose` L12083, `BLK_NOTES` L4128 | Painted brick with paired sashes, frames and sills on detail, granite base, two canopies, two-storey black shopfronts beside the doors, round nose | The granite base runs across both doorways; no shopfronts along 90 m of Beacon Street; brick where the second floor is limestone; stone slivers at the pavement; bare nose | M1 to M11, D1 to D5, D10 |
| `way/29922737` | Boston University Academy, 1 University Road | 1931 oil-company office, Art Deco, concrete panels; 3 storeys, 46 ft; `landmark_academy` L12268 | Limestone paint with POINTED Gothic windows, small shell and wave panels under a classical cornice | It reads as a Gothic chapel hall. The one thing the building is known for, its shell frieze, is thin line-work lost under the eave | A1 to A6, D8 |
| `way/29579939` | Sargent College, 635 Commonwealth Avenue | six visible storeys, red brick with stone trim; filed 1957, B+7, 75 ft; `landmark_sargent` L12304 | Two stepped blocks with glass ribbons over a full glass ground floor | Everything: the real one is a plain brick box with separate windows, a stone ground floor and a stone portico | S1 to S8, D7, D9 |
| `way/337489367` | Rajen Kilachand Center (CILSE), 610 Commonwealth Avenue | 2017 laboratory (Payette), nine storeys plus penthouse, 100 ft; `landmark_cilse` L12363, `..._round` L12340 | Glass box, solid fins with diagonal grey cuts, rounded corner, orange soffit over a ground storey set back along the whole front | Ground floor is one flat brown pane; at night a glowing white slab; cuts, corner and soffit are misreadings of the source | C1 to C9, D6, D7 |

### Wall frames
Local metres (east, north), outward normal on the right of a to b, so u runs left to right as seen from outside. Line numbers of data: styles L3227, L3233, L3242, L3245; bands L15852; heights L16139, L16169, L16170; own-lit bands L2527-2528; colours L2709, L2727, L2811-2816.

**Myles.** Storey lines -0.2, 3.09, 5.64, 8.19, 10.74, 13.3, 15.85, 18.4, 20.95, 23.5 (eave), parapet 0.9.

| wall | from, to | length | what |
|---|---|---|---|
| e32 | (1031.06,-57.27) to (1128.54,-22.03) | 103.7 | Beacon Street. u 0 to 15 is the Annex, **u = 15.0 + x for Myles proper** (x in M1, M3) |
| e0 to e15 | (1128.54,-22.03) to (1127.64,-15.71) | 16 x 0.5 | the nose, tip at east 1130.1 |
| e16 | (1127.64,-15.71) to (1092.21,-15.82) | 35.4 | Bay State Road, east wing "C" |
| e17, e18, e19 | | 4.1, 12.0, 3.5 | court 2 (3.9 m deep) |
| e20 | | 16.4 | middle wing "B", ends about (1080,-16) to (1064,-16) |
| e21, e22, e23 | | 9.7, 11.3, 14.8 | court 1 |
| e24 | (1051.67,-15.52) to (1035.58,-15.58) | 16.1 | west wing "A" |
| e25 to e29 | | 26.4, 7.5, 16.2, 3.5, 11.7 | alley 4.3 m wide between Myles and the Annex |
| e30, e31 | (1031.32,-15.53) to (1017.93,-20.4) to (1031.06,-57.27) | 14.3, 39.1 | Annex: Bay State Road end, Raleigh Street side |

**Academy.** Lines -0.2, 4.8, 8.6, 12.4, top 14.0. e7 University Road (-181.17,90.12) to (-175.08,132.67) 43.0 m, door in its middle; e1 24.7; e2 north (-176.71,157.83) to (-237.51,167.87) 61.6; e3 west 31.6; e4 south 40.7; e5 west 36.4; e6 south 26.7; e0 5.2.
**Sargent.** Front e1 (427.56,-27.3) to (471.91,-34.23) 44.9 m; footprint about 45 x 31 m; rear (475.84,-2.62) to (433.45,4.0) 42.9 m. About 10 m of open ground from the front wall to the kerb.
**CILSE.** North front (521.61,-94.65) to (468.7,-86.49) 53.5 m, u from the EAST end; west (463.9,-89.73) to (458.07,-114.7) 25.6; south (458.07,-114.7) to (516.74,-127.98) 60.2; east (516.74,-127.98) to (521.61,-94.65) 33.7. The true north-west corner is where the north and west lines cross, about (464.6,-85.9).

### What is published
**Myles** (READ unless marked)
1. Project Notification Form, 2015 (Miller Dyer Spears, Fort Point Associates), text and figures 2-6, 3-3 to 3-9: https://www.bostonplans.org/getattachment/f1ca271b-b701-4c78-92e2-4bcded3f0bfe . Levels 1 and 2 are both limestone "with a similarly scaled coursing pattern and a granite base", brick above. Black window frames on 1 and 2, white on 3 to 9. "Service and specialty shops on the first floor along Beacon Street." Entry: "arch topped doorway, the larger windows flanking the door, the modification of granite coloring, and the pronounced glass and steel entry canopy". "Cast stone, balustrades, parapet, wrought iron fences, and double-hung and arched windows" repaired or replaced in kind. The Annex is a separate block of three storeys and a basement.
2. The filed elevations show: one-storey shopfronts the whole length of Beacon Street; limestone belt at 5.64 m; a second moulded limestone belt about 0.85 m high at the 9th-floor line (dentils on the Bay State side); a limestone cornice about 0.6 m high at the eave; about 0.65 m of brick parapet with a dark coping. Positions below are read off those drawings by proportion: about 0.3 m either way.
3. SEEN, architect's photographs on the city planning page for the project: a pair of oak doors under a grilled fanlight, near-black granite only at the entrance bay, two upright bar sconces, black steel canopy with small ribs on two rods.
- So the survey's "no cornice, no parapet" (b5/10 row 181) and "two-storey storefronts" are misreadings, and `cornice=False, band=True` in BLK_NOTES is wrong.

**Academy**
4. https://www.buacademy.org , "BUA Building Undergoes Historical Restoration", 12 Aug 2025: Art Deco, 1931, Gilbert Miles Ramsey; concrete facade panels; scallop motif; panels being recast as identical replicas, due 2026 (READ). Show it finished.
5. https://www.bu.edu/articles/2026/campus-construction-projects-you-should-know-about/ : 1931, scallop motif on the concrete facade, decorative panels recast with 3D scanning, planting renewed with perennials (READ).
6. SEEN in source 4's photographs: wide bays of dark metal strip windows (about 6 lights wide, 2 rows) between plain and FLUTED piers, broad fluted corner piers; directly over the top windows a continuous relief frieze, a scallop shell over each pier and wave or sea-life panels between; a plain jointed panel course; a small reeded coping. No pointed arch, no classical cornice.

**CILSE**
7. https://www.payette.com/projects/a-tale-of-two-facades , https://www.payette.com/project/bucilse (READ): fins are U-shaped GFRC channels 4 in wide, 14 in deep, 1/2 in thick, "8 mm radius" is the bend of the channel; "at floor levels, shallow cuts in each channel, infilled with contrasting grey GFRC... produce a conspicuous diagonal effect when seen from street level" (the cuts are LEVEL, the diagonal is an effect of the view); fins "alter their cadence as they approach and round the corner"; "large, three-story corner cutouts at the building's base"; courtyard faces: GFRC panels as wide as the glass between fins, a deep contrasting reveal as wide as a fin, flush windows with frit matched to the GFRC.
8. BU construction updates 2017 (READ): copper panel walls below the soffit; fresh-air intake in the soffit on the Commonwealth Avenue side; entry plaza toward the College of Communication (west).
9. Institutional Master Plan notification 2023-2033, p. 3-12, https://www.bu.edu/community/files/2022/11/2023-2033-BU-CRC-IMPNF.pdf (READ): 610 Comm Ave **9 + PH, 100 ft, 2017**. 635 Comm Ave **B+7, 75 ft, 1957**, 100,338 gsf.
10. Data Sciences Center deck to the Boston Civic Design Commission, KPMB, 12 March 2019, page 6 "Campus Development" (copy in `tmp-an-myles/cilse_bpda.pdf`; the file name is wrong, it is the CDS deck). Photograph "Kilachand Center, 2017", SEEN: ten glazed rows (seven above the cutouts, three beside them); **square corners**; fins over the middle of the front run down to the ground; a cutout at each end of the front; pale green glass and pale green metal inside the cutouts; a full-height recessed slot near the west end; fins close-set east of the slot, twice as far apart west of it.

**Sargent**
11. The same page 6: photograph captioned "Sargent College, 1990", SEEN: **one plain box, no step and no low front wing**; red-brown brick; five rows of separate dark windows with light stone sills and heads over a light stone ground storey, six storeys in view; stone belt between; two stone strings and a stone coping at the parapet; west wall plain brick without a window; stone portico with a flat roof on two front posts, right of the middle; brick paving under it; row of small upright trees in a bed along the front; on the roof a white unit, a screened unit and a low round-ended light.
12. https://www.bu.edu/sargent/about-us/our-publications/inside-sargent/inside-sargent-2020/a-sargent-timeline , photograph captioned "Sargent moved to its current home, 635 Commonwealth Avenue, in 1990", SEEN: frameless all-glass doors, four leaves and a sidelight at each side, each with one bent steel tube that is push bar and pull in one; a plain orange-red metal band above them, glass above that; large square stone blocks with open level joints; ceiling of narrow white metal slats with recessed downlights; brick paving; a push plate on the stone at the right.
13. https://www.bu.edu/sustainability/projects/sargent-college-lobby-and-classrooms (READ): lobby and first floor renovated 2023 (ICON Architecture). Whether the doors changed: NOT RESOLVED.
- So "Sert banding" in the brief has no source. The floor area agrees with the box: 100,338 gsf over a 14,900 sf footprint is 6.7 floors, basement included.

---

## 2. Work list

**Where.** New geometry in `tools/closeup/myles_sargent.py`; wall bands and [SHAPE] items in the four `landmark_*` functions and their helpers. Everything is `mesh.close` unless it says otherwise. More than 0.3 m out below 2.2 m goes on `mesh`.

**The trick this area needs: one cropped tile per window.** The real windows are not evenly spaced and have two widths; the atlas may not be edited. `mesh.wall(..., (u0, u1, vb, vt))` takes any part of a band, and the surface shader draws bricks in real metres, so a stretched tile keeps its brick size. For a painted window x0..x1 (units of 128, from `WINDOWS[band]`) to stand `w` wide, centred at `uc`, in a tile that covers `lo..hi` of the wall:

```
m  = w / (x1 - x0)                      # metres per painted unit
c  = (x0 + x1) / 2
u0 = (c - (uc - lo) / m) / 128 ;  u1 = (c + (hi - uc) / m) / 128
# night: light_windows(ctx, v, band, A, B, y0, y1, 1, nrm, floor=k)
#        with A, B = the wall points at uc - c*m and uc + (128 - c)*m
```
Let `lo` and `hi` be the midpoints to the neighbours: one quad a window, 2 triangles. The kit's `painted()` reads such tiles correctly (checked in `Storey.__init__`). `lo..hi` may run a little past 0..1 as long as the next painted window stays out. When a building's own lit plates are replaced this way, take its line out of the own-lit list (L2527-2528) or `light_windows` stays silent.

Useful existing bands: 0 red brick, one white 2x2 sash (41..87); 22 brick, pair of 6-over-1 sashes (25..57, 71..103); 47 limestone, one black 2x2 window (41..87); 51 concrete, two dark panes (6..62, 66..122); 52 blank concrete; 54 dark brick, dark two-light window, stone sill (41..87). `v.tint` sets the wall colour.

**Night rule.** Lit quads stand 0.12 m off the wall. A mullion or frame less than 0.13 proud vanishes behind them. Ground-floor frames 0.14 to 0.16.

**New colours** (ESTIMATE): `ms_frame_black` #1C1C1C and `ms_frame_white` #F2F0EB (survey), `ms_granite_dark` #2E2F31, `ms_lime_joint` #A9A496, `ms_oak` #7A5232, `ms_copper_green` #5F8C7B with `ms_copper_dark` #3F6A5E, `ms_glass_green` for the lobby (check first whether the glass shader takes a tint), `ms_gfrc_shade` #A9A69E, `ms_academy_conc` #CFC8B8, `ms_steel_dark` #2B2C2C, `ms_sarg_stone` #C9C0AE, `ms_sarg_band` #C4512B, `ms_slat` #E6E4DE.

### First, eight cheap repairs (no close triangles)

| # | change | where |
|---|---|---|
| F1 | No granite base, belt or painted window across a door: split the base at the entrance | Myles, `landmark_myles`; the shared cause is `blk_facade` L4470 |
| F2 | Level 2 (k = 1) in limestone: band 47, black frame | Myles, all street walls |
| F3 | `cornice=False, band=True` out of BLK_NOTES; the grey band at 8.19 m goes | Myles, L4128 and L4473 |
| F4 | Bay State Road door from wall e16 to wall **e20** | Myles, choice of `bay_state` |
| F5 | Pointed windows out: band 51 with a concrete tint, blank 52 for the piers | Academy, `v.bands` |
| F6 | Cuts level at every storey line; `CILSE_CUT_RUN` goes | CILSE |
| F7 | Copper from orange to weathered green | CILSE, L2812 |
| F8 | Night plates per bay between the mullions, not one per wall | CILSE and Sargent, `..._floors` L12043 |

### Myles Standish, 31,000

**M1. Beacon Street shopfronts, ground storey (4,900).** What a walking player passes for 90 m. READ (sources 1, 2). x = metres from the west end of Myles proper; add 15.0 for u on e32.
- Openings: 0.7-9.5, 10.3-19.1, 20.0-28.7, 29.4-33.9, [entrance], 44.0-48.1, 48.9-57.7, 58.6-67.3, 68.3-77.2 (its last leaf at 76.0-76.9 is an exit door), 79.6-88.3, and one on the south cant of the prow. The long ones are two units each side of a 0.4 m pier.
- Paint: storefront glass per unit (band 9 or 33 cropped), blank limestone between. One storey only: remove `myles_storefront`.
- Each unit: granite curb 0.60 high with a wash (mesh.detail as now, joints on close), black frame 0.06 wide and 0.15 proud, 4 or 5 lights, transom rail at 2.15, head at 2.75, projecting black metal hood 0.25 high, 0.25 out with a small cyma and drip; limestone pier returns. About 300 a unit, 16 units.
- Doors inside the shops: NOT RESOLVED which units have one. Give one unit in three a glazed leaf 0.91 x 2.13 with pull and threshold. Blank sign band only.

**M2. Beacon Street entrance (2,400).** Door centre x 38.9, u 53.9 (now 51.8). READ (1, 2), SEEN (3).
- Pair of varnished oak leaves 0.95 x 2.15, moulded panels, brass pulls, under an arched fanlight with a metal grille; stone arch of 13 voussoirs with a plain key. All of it sits under the canopy (underside 3.25): rise about 0.60, ring 0.35 (ESTIMATE).
- A window each side, x 34.9-37.3 and 40.5-42.9, black, from 0.35 to 2.9 m.
- Granite near black for this bay only (x 34.2 to 43.6), 0.95 high, polished plinth joints.
- Canopy on `mesh`: x 34.2 to 43.6 (9.4 m), 1.7 m deep, underside 3.25 m; close: 9 ribs 0.05 x 0.12, glass between, black channel fascia 0.25 left blank, two rods 0.03 to round wall plates at 4.9 m, gutter lip, 4 downlights.
- Two upright bar sconces 0.12 x 0.9 at 1.9 m, lit; mat; push plate; intercom. No lettering.

**M3. Beacon Street windows (8,350).** 27 columns, the same on every storey 2 to 9 (READ, 2). S = one sash 1.10 wide, T = triple 1.95 wide (sash and two narrow sidelights). u centres on e32:
`S16.8 T20.2 S23.5 S26.4 T29.8 S33.2 S36.1 T39.5 S42.8 S45.8 T49.1 S52.4 S55.4 T58.8 S62.1 S65.0 T68.3 S71.7 S74.6 T78.0 S81.4 S84.3 T87.7 S91.0 S94.5 T98.4 S102.2`
- Wall tiles: band 47 on storey 2, band 0 on 3 to 9, one tile a window (54 triangles a storey, `mesh`).
- S: 6-light upper sash over one pane. T: the same sash in the middle, mullions 0.10 at 23% and 77%, sidelights one light wide.
- Storey 2 black, limestone sill 0.10 and flat head: 84 each. Storey 3 white, stone sill with ears, brick soldier head 0.20: 68. Storeys 4 to 9: frame, meeting rail, mullions, sill: 26.
- Far copies on detail: sill and frame front, 12 each. That replaces the 19,700 now there.

**M4. Bay State Road windows (6,800).** READ (2). u fractions of each wall from its left (east) end:

| wall | storeys 3 to 9 | ground |
|---|---|---|
| C, e16 | small .06, T .15, S .25, S .33, T .43, small .52, S .60, S .66, T .75, S .845, S .90 | black rectangular .15 .25 .33 .43 .52, T .63, arched .75, T .875 |
| B, e20 | S .18, T .38, T .61, S .82; storey 2: four singles | T .18, the door (M6), rest limestone |
| A, e24 | S .18, T .38, T .62, S .83 | T .18, S .36, arched French window .51, S .65, T .82 |

- Ground 95 each, storey 2 66, storey 3 44, above 24. Courts and alley e25 to e29: storeys 1 and 2 only, sill and frame, 450 in all.
- Wing A, storey 2 over the arched window: shallow iron balcony 2.0 x 0.5 m (`mesh.detail` floor, pickets on close).

**M5. Court screens (2,500) [SHAPE, about 60 on mesh].** READ (2). Both courts are closed at the street by a one-storey limestone wall, about 4.6 m high, that the game lacks.
- On the street line: court 2 (12.0 m) with three round-arched windows at .19 .53 .86; court 1 (11.3 m) with two at .50 .71 and two small square ones to their left. Arches 1.5 m wide, crown at 3.5 m.
- Stone balustrade 0.9 high on top (kit, effort 0), scroll consoles under the arch sills, black picket fence 1.1 m high on a curb 1.5 m in front of the screen (fence and curb on `mesh`). **Keep the mapped footway clear:** its near edge is only 0.7 to 0.9 m from the wing fronts, so put the fence on the line of the wings and the screen 1.5 m back in the court (court 2 is 3.9 m deep).
- A flat roof behind the screen at 4.4 m; the court stays open above it.

**M6. Bay State Road entrance, wing B (900).** Double door at u .43 to .55 of e20, flat canopy from .29 to .64 (5.8 m wide), underside 2.9 m, 1.4 m deep, two tie rods; two bare angled flagpoles at 5 m; limestone case with a moulded head. Now an emergency exit: no outside pull on one leaf. READ (1, 2). Whether flags fly: NOT RESOLVED, leave the poles bare.

**M7. The prow (950) [SHAPE].** The filed drawings show flat facets, not a curve: a front with TWO windows a storey and a cant each side with one. Suggested ring (1128.54,-22.03), (1130.1,-20.6), (1130.1,-17.1), (1127.64,-15.71). The map outline is a 16-point curve within 0.5 m of that. Ground: one big black window in front, one in each cant; the granite curb, both belts and the cornice carry round. If the shape stays round, keep three windows but give the base, belts and cornice to the curve and rebuild the sills as arcs (D3). Delete `myles_nose`'s brick overlay either way when the wall itself is tiled.

**M8. Belts, cornice, parapet (1,200).** READ (2). Runs on all street walls and the prow; plain boxes on detail, profiles on close.
- Heights are the game's storey lines. 5.64: limestone belt 0.30 high, 0.12 out, wash and drip.
- 20.95 (9th floor): limestone belt 0.85 high, 0.30 out, moulded; on the Bay State side a dentil row 0.12 x 0.10 at 0.24 pitch.
- 22.9 to 23.5: limestone cornice, 0.40 out, crown and bed mould.
- Brick parapet 0.65 above, dark metal coping 0.40 wide with joints every 3 m.

**M9. Quoin strips and stone joints (1,100).** Brick strips 0.70 wide, 0.05 proud, grooved every 0.34 m, storeys 3 to 9, at u 15.5, 25.0, 44.3, 47.3, 60.7, 63.6, 82.9, 92.5 (READ, 2). Limestone joints on storeys 1 and 2: the shader draws the courses; model only the two level V-joints at 0.95 and 2.9 on the piers.

**M10. Annex and Raleigh Street (1,300) [SHAPE].** READ: three storeys and a basement. The game builds it nine storeys high with Myles. Split the ring at u 15.0 on Beacon Street and along the alley; Annex top about 14 m (ESTIMATE from the drawing's proportion; 3 x 4.0 plus basement plinth and parapet). Its front is light stone (source 2); openings NOT RESOLVED. Generic treatment: band 47 at 3.4 m, granite base 0.7, belt at the first floor, plain cornice, basement windows with grilles, one service door on Raleigh Street with a wall pack, two louvres. The party wall of Myles above 14 m then shows: plain brick, no windows (NOT RESOLVED).

**M11. Services (600).** Beacon Street: sprinkler connection and alarm bell near x 43.8, two hose bibs, blank plaque 0.5 x 0.35 beside the door. Bay State Road: gas regulator in the areaway, vent louvres, wall pack over the emergency exit. Alley: four downspouts, conduit, exhaust grilles.

### CILSE, 13,500

**C0. Outline, storeys, height [SHAPE, about +100 on mesh].**
- Square the north-west corner: `CILSE_CORNER_R` and `..._round` go (READ 7, SEEN 10).
- Height 30.5 m, ten glazed rows: three in the base zone up to about 8.4 m, seven above at 3.1 m (READ 9: 9 + PH, 100 ft; row count SEEN 10). The split of the height among the rows is an ESTIMATE. If the lead keeps 26.6 m, use ten rows of 2.6 m rather than six: the row count is what reads.
- Recess the ground only at the corners, not along the whole front. u fractions of the north front from the EAST end (ESTIMATE from proportions): north-east cutout 0 to .12, three storeys high, a glass room set back 3 m from the east end; north-west cutout .73 to 1.0, glass lobby set back 2.5 m and stopping about 2.7 m short of the west end; between .12 and .73 the fins and glass come down to the ground. Slot .785 to .828, full height above the cutout, 2 m deep.
- Mapped walks run along the west side (5 m off) and the front (near edge 1.2 m off the wall) and meet at the north-west corner; another passes 1 m from the western third of the south wall. Nothing but the fins may stand out.

**C1. Fins (1,400).** On `mesh` as now but 0.36 deep, 0.10 wide, pitch **1.05 m** east of the slot and **2.1 m** west of it and on the west wall (ESTIMATE from 10). Close: rolled front edges (two 0.012 bevels), hollow end shown at the bottom (dark inset under each channel), a bracket at each floor line, up to 12 m.

**C2. Grey cuts (3,400).** Level at every storey line, on every fin: 0.30 high (ESTIMATE), 0.006 recessed look: a grey face slightly darker than the fin on the front and both sides, with a 0.01 dark line above and below. 57 fins x 10 lines x 6. Keep plain front faces (1,140) on detail: the pattern is meant to read from across the avenue.

**C3. Glass wall behind the fins (1,500).** Slim dark mullion on every fin line, 0.05 x 0.06; level cap at each storey line and one 0.9 m above it; glass shader stays. Rows 2 and 3 are the mechanical floors: darker glass, no lit rooms (READ: mechanical on 2 and 3).

**C4. Corner cutouts (1,800).** Frameless-looking glass walls: panes 1.6 m wide, 2.8 m high, thin vertical glass fins inside at 1.6 m, a level line at 5.6 m, a pale band of fritted glass from 5.6 to 8.4 m (SEEN 10), floor channel, one round white column in each room, visible through the glass only if the shader's room allows it.

**C5. Copper (900).** Soffit of both cutouts and of the slot in 1.2 x 0.6 m panels with standing 0.02 joints; the wall panels just under the soffit; a 3.6 x 0.6 m louvre in the soffit on the Commonwealth Avenue side (READ 8: fresh-air intake). Weathered green, two tones by panel (SEEN 7, ESTIMATE of the hue).

**C6. Doors (1,200).** Put the main doors in the west wall of the north-west lobby, facing the plaza (ESTIMATE; READ only that the entry plaza is to the west). Two pairs of glass leaves 0.95 x 2.4 with full-height pulls, 0.10 bottom rail, closer; a glass vestibule 2.4 m deep behind; mat; push plate on a slim post; one single exit leaf mid-front. Remove the grey case now stuck on the glass.

**C7. South and east walls (2,300).** Now a flat lobby pane below and 2.4 m slabs above. Bands 1.05 m wide: GFRC panel, 0.10 reveal in dark grey 0.08 deep, window band with a flush dark frame. Panel joint at every storey line. Storeys 1 to 3 in full (seen from the mapped walk and the yard toward Cummington Mall), above that reveals only. A steel service door pair, wall pack, two louvres and a loading curb at the south-east. Ground here is panels and glass, not a glass lobby (READ 8).

**C8. Top and services (600).** Flat GFRC coping 0.10 high; cap returns; downlights in both soffits, lit; sprinkler connection on the east end of the front; intercom.

**C9. Foot of the wall (400).** Where the fins reach the ground: dark granite curb 0.15 high, 0.40 deep behind the fin line, drain slot, a stainless end shoe on each fin.

### BU Academy, 11,500

**A1. Windows (4,800).** SEEN 6. Wide bays: 7 on University Road, 9 or 10 on the north, by length elsewhere at about 6.4 m (number NOT RESOLVED; keep a pier at every corner).
- Tile: band 51 cropped, window 4.4 m wide; blank band 52 for the piers.
- Dark steel strip: frame 0.05, five uprights so that the painted middle one makes six lights, one transom, upper row as hopper vents with a slightly tilted leaf in one light out of eight; sill of cast concrete 0.12 high, sloped; 0.14 proud on the two lower storeys.
- University Road and north 70 each, the rest 34.

**A2. Piers (1,700).** Plain and fluted piers by turns, each 2.0 m wide from the base to the frieze, 0.10 proud; the fluted ones with 7 hollow flutes (V or segment, 0.20 wide, 0.04 deep); corner piers 2.6 m and fluted on both faces. Kit `pilaster(flutes=7, base=0.25, cap=0)`.

**A3. Shell frieze (3,000).** Directly above the top windows, about 1.3 m high, continuous round the building. A scallop shell over every pier, 1.2 m across, 9 ribs as single wedge faces with a common hinge: 36 triangles. Between them two wave panels a bay, bold crests 0.25 high: 36. Relief 0.06 to 0.08 with a sunk ground, so the sun draws it. No figure, no lettering, no sign: the shell is carved ornament of the building here, never the oil company's emblem (no colour, no outline ring, no name).
- Detail tier keeps a plain raised disc and band (8 each).

**A4. Top (600).** Above the frieze a plain course of square-jointed panels 0.9 high, then a reeded coping 0.30 high (five half-round reeds, sweep). The classical cornice and `cornice_h` lip go: set `v.cornice` off.

**A5. Entrance on University Road (900).** Its design is NOT RESOLVED. The address "One University Road" is READ. Generic: a pair of dark metal glazed doors 0.95 x 2.3 with a transom, plain moulded concrete case 0.35 wide, one relief shell panel over it, flat canopy 0.15 thick with a drip, two wall lanterns. Level threshold, no step or rail: the mapped footway starts 0.6 m from this wall.

**A6. Base, joints, services (500).** Granite base 0.45; panel joints at 1.6 m on plain faces; two scuppers with downspouts on the west; on the north and west a steel service door, wall pack, louvres, gas meter; hose bib.

### Sargent, 9,000

**S0. One box [SHAPE, about -100 on mesh].** Drop the clip into wing and main block; the whole footprint to 22.9 m (filed height). Six storeys: -0.2, 4.6, 8.0, 11.4, 14.8, 18.2, eave 21.7, parapet 1.2. The filing says B+7, the photograph shows six rows: build six (SEEN 11), and say so. Brick #9A5440 (survey, matches 11), stone #C9C0AE. West wall plain brick, no windows (SEEN 11).

**S1. Portico and doors (1,900).** SEEN 11, 12. Centre at u 26.75 of e1.
- `mesh`: flat stone roof 7.5 wide, 3.6 deep, 0.45 thick, top at 4.5 m, with a raised edge; two square stone posts 0.6 at the front corners. The near edge of the mapped footway is 4.7 m from the wall, so 3.6 m is the most it can project. It must reach the collision data.
- Close: open level joints every 0.60 m on posts and on the wall inside; soffit of white slats 0.10 wide with 0.02 gaps; six recessed downlights, lit.
- Doors: four frameless glass leaves 1.05 x 2.35, a fixed pane at each side, 5.6 m in all; steel patch fittings top and bottom, one bent tube a leaf (0.03 round: level at 1.0 m, turning down to the floor); orange-red metal band 0.35 high above them, plain; glass from 2.75 to 3.7; push plate on the right-hand stone; mat; brick paving under the roof if the ground owner agrees.

**S2. Front windows (2,000).** SEEN 11. Four groups between two single end windows. Group starts at u 5.6, 14.3, 23.0, 31.7, each 7.5 wide; end windows 2.0-3.9 and 41.0-42.9 (even layout, ESTIMATE).
- Storeys 3 to 5: two windows a group, 3.4 wide with a 0.7 pier. Storey 6: three a group, 2.0 wide with 0.75 piers. Storey 2: as storeys 3 to 5, but one window 7.5 wide over the portico.
- Tile: band 54 cropped with a red-brown tint, opening about 1.6 m high. Dark frame, painted middle mullion, one more in the wide ones; brick reveal; stone sill 0.25 high, 0.08 out; stone head 0.15.
- 70 triangles on storey 2, 50 on storey 3, 26 above.

**S3. Stone ground storey and belt (1,500).** Light stone, level open joints every 0.60 (SEEN 12). Openings behind the trees are NOT RESOLVED: put one 3.0 x 2.2 m dark window under each upper window pair (band 47 cropped), 90 triangles each. Belt at 4.6: 0.35 high, 0.10 out, drip.

**S4. Parapet (500).** From the photograph, bottom up: thin stone string 0.15, brick 0.5, thick stone coping 0.35 with 0.08 overhang; coping joints every 1.5 m.

**S5. Rear wall and yard (2,100).** Not visible in any source: NOT RESOLVED. Same windows at an even 4.3 m, 24 each (1,200); brick stair tower with one small window a storey at the north-east corner (SEEN 11 that a brick bulkhead rises there); steel service doors, dock bumper, wall pack, three louvres, exhaust duct up one pier, gas meter, downspouts.

**S6. Side walls (300).** Brick movement joints at 9 m, two downspouts with leader heads on the west, conduit, a wall pack over the bicycle racks that the CDS dossier places there. East wall: 6.7 m gap to the next row, nothing above 5 m.

**S7. Front services (500).** Sprinkler connection and bell left of the portico, hose bib, low bed curb.

**S8. Roof (200, detail).** White box unit 9 x 4 x 2.5 at the back, screened unit 6 x 5 x 2, a low light with a round end, vents (SEEN 11, places approximate). Seen from CDS height and the top view only.

---

## 3. From `mesh.detail` to `mesh.close`

| function | pieces | now on detail | keep on detail |
|---|---|---|---|
| `landmark_myles` -> `blk_windows` (451 calls) | frames 15,300, sills 4,400 | 19,700 | sill and frame front, 12 a window on street walls: about 3,500 |
| `myles_nose` | faceted frames, sills, bars | 1,360 | replaced by M7: 200 |
| `myles_storefront` | bars, posts, rails | 400 | removed (M1) |
| `landmark_academy` -> `..._panel` (82 calls) | shells, waves, borders | 18,600 | plain raised disc and band: 700. **This alone frees 18,000** |
| `landmark_academy` -> `blk_windows` | sills, lintels | 230 | replaced by A1 far copies, about 700 |
| `landmark_cilse` cuts | grey boxes round the fins | 3,320 | front faces only: 1,140 |
| `landmark_cilse` soffit joints, door frame | boxes | 480 | 0 |
| `add_door` at the five doors | leaves, frames | 330 | plain far copy |

`myles_penthouses` louvres stay on detail: they are seen only from above.

---

## 4. Defects in what is built now

| # | defect | camera line |
|---|---|---|
| D1 | Myles, both doors: the granite base crosses the doorway up to 0.95 m and hides the lower part of the leaves; the arched windows either side are cut in half by the door posts; canopy rods end on the storey-2 windows; a loose strip of dark glass shows above the belt | `view=street&lng=-71.094343&lat=42.349610&yaw=20.5&eye=1.7&pitch=0&hour=13` |
| D2 | Myles, whole base: beige sill slivers stick out of the granite at pavement level (ground-storey sills buried behind the 0.95 m base) | `view=street&lng=-71.094029&lat=42.349712&yaw=110.9&eye=1.7&pitch=-8&hour=13` |
| D3 | Myles, prow: base, belt and band stop dead where the nose starts; nose sills are stepped blocks, frames stand off the wall | `view=street&lng=-71.093731&lat=42.349766&yaw=35.5&eye=1.7&pitch=0&hour=13` and `view=street&lng=-71.093628&lat=42.349784&yaw=65.6&eye=1.7&pitch=10&hour=13` |
| D4 | Myles at night: lit panes of the ground floor hang down over the granite to the pavement and are narrower than the arched windows; two are bright turquoise and pink | `view=street&lng=-71.094114&lat=42.349586&yaw=61.9&eye=1.7&pitch=8&hour=21` |
| D5 | Myles: brick on storey 2, a grey stripe at 8.19 m, two-storey black shopfronts, Bay State door on the wrong wing, courts open to the street | `view=street&lng=-71.094321&lat=42.349955&yaw=151.9&eye=1.7&pitch=8&hour=13`, `view=street&lng=-71.093993&lat=42.349946&yaw=-180.0&eye=1.7&pitch=5&hour=13` |
| D6 | CILSE: orange soffit, cuts that climb like stairs, rounded corner, ground storey set back along the whole front, blue-grey "cornice" between storeys 1 and 2, stone-coloured door case standing off the glass | `view=street&lng=-71.101501&lat=42.349227&yaw=-141.3&eye=1.7&pitch=25&hour=13`, `view=street&lng=-71.101878&lat=42.349281&yaw=-148.0&eye=1.7&pitch=15&hour=13` |
| D7 | CILSE and Sargent at night: a lit floor is one blank white plate in front of its mullions; CILSE's ground floor is a glowing slab 25 m long that also covers the door | `view=street&lng=-71.101659&lat=42.349299&yaw=-139.4&eye=1.7&pitch=10&hour=21`, `view=street&lng=-71.102036&lat=42.349586&yaw=-3.8&eye=1.7&pitch=10&hour=21` |
| D8 | Academy: pointed windows; frieze panels as thin wire under the eave; the shell over the door is hidden by the canopy; at night the lit panes are square under pointed heads | `view=street&lng=-71.109520&lat=42.350944&yaw=59.7&eye=1.7&pitch=8&hour=13`, `view=street&lng=-71.109593&lat=42.350899&yaw=82.7&eye=1.7&pitch=40&hour=13`, the first again with `hour=21` |
| D9 | Sargent: brown glass ground floor without depth, ribbon windows, stepped massing, classical lip, stone case pasted on glass | `view=street&lng=-71.102036&lat=42.349649&yaw=-7.0&eye=1.7&pitch=5&hour=13` |
| D10 | Myles: Annex as tall as the hall | `view=street&lng=-71.095185&lat=42.349442&yaw=-35.2&eye=1.7&pitch=18&hour=13` |

After the work, compare with `sarg_sq=view=street&lng=-71.102061&lat=42.349550&yaw=-6.0&eye=1.7&pitch=14&hour=13`, `cilse_south=view=street&lng=-71.101416&lat=42.348804&yaw=29.1&eye=1.7&pitch=15&hour=13`, `bsr_wingB=view=street&lng=-71.094479&lat=42.349946&yaw=-168.7&eye=1.7&pitch=5&hour=13`.

OPEN-ITEMS (h) 7 to 10: all four are built (Myles nine storeys, shopfronts, canopies, prow; Academy panels; Sargent split; CILSE fins, cuts, soffit, corner). The list is out of date; what remains is what this file says is wrong.

---

## 5. Not resolved, and what to do instead

| open | do this |
|---|---|
| Annex: exact height, openings, Raleigh Street side | M10's generic limestone block at 14 m; no invented entrance |
| Which Myles shops have doors, tenants | one glazed leaf in three units, blank fascia |
| Myles flags, wing A's balcony detail, the wall above the Annex | bare poles, plain pickets, plain brick |
| CILSE: exact cutout sizes, door position, whether the penthouse stands above 100 ft, ground floor of the south wall | proportions in C0; doors toward the plaza; everything within 30.5 m; panels and one service door |
| Academy: bays per side, entrance, window vents, what the 2022 mural on the west wall shows | bays by length; generic Deco door; no mural, or one plain colour field if the owner wants it |
| Sargent: architect, ground-storey openings, rear and east walls, mullion pattern, whether the doors changed in 2023, the filed 7 against six visible storeys | S3 and S5 generic; doors as photographed; six storeys in the filed height |
| Colours of every building | the values above are ESTIMATE; compare by eye in both presets |

**For other owners.** The small plaza east of the prow (5,500 sq ft as filed; two round 5 ft and two 20 ft long granite seats, aggregate concrete paving, trees; READ, source 1), the bed and trees in front of Sargent (SEEN 11) and CILSE's bicycle hoops belong to the ground and street-furniture work.

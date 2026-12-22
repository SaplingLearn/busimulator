> Survey notes for the building detail pass, area `questrom_wheelock`, written 22 December 2026 from public sources, the map and the
> code of that day. Line numbers of tools/make_building_models.py have moved since: search for the function names.
> The rulings in docs/plan-realism-pass.md win over these notes. READ: has a source. LOOK: seen in a photo. ESTIMATE: ours.

# Dossier: area "questrom_wheelock" (4 buildings, close-tier allowance 55,000 triangles)

Code read at commit 3bb485e. Nothing in the repository was changed.
Pictures: (a scratch file, not in the repository) a (Questrom), b (Wheelock and Yawkey, north), c (565), d, e, f (custom day views), n (21:00). Each has a `sheet.png`.
Confidence words: READ (a published text, a filing, or map data says it), ESTIMATE (mine), NOT RESOLVED.
Every size below is an ESTIMATE from ordinary building practice unless it says READ. Nothing was measured from Google 3D or satellite views. No picture is to be copied.
Camera lines go to `node tools/shoot.cjs <port> <outdir> --sheet 'name=view=street&lng=..&lat=..&yaw=..&eye=1.7&pitch=..' ...` (add `--hour 21` for night).

Triangles now (measured by running the unmodified generator from a copy):

| building | mesh | detail | close |
|---|---|---|---|
| Questrom | 1,744 | 16,178 | 0 |
| Wheelock | 122 | 3,284 | 0 |
| Yawkey | 492 | 4,132 | 0 |
| 565 Comm Ave | 138 | 510 | 0 |
| area total | 2,496 | **24,104 (must not rise)** | 0 |

Counter script, writes nothing to the repository: `cd (a scratch file, not in the repository) && python3 drive.py`. It runs the copy in `qw/repo/tools`: copy your own versions of `make_building_models.py` and `closeup/` there first.

---

## 1. The four buildings

| id | name, address | type | has now | what most breaks the illusion up close | items |
|---|---|---|---|---|---|
| `way/256604722` | Questrom School of Business, Rafik B. Hariri Building, 595 Commonwealth Avenue (north side, Silber Way to the HoJo) | 1996 brick and cast-stone academic block, stepped; `landmark_questrom` + `lmb_questrom_detail` | Four tiers, painted brick with wide and narrow windows, white sunshade boxes, stone base with glazed bays, two glass slots, portal, 4 door leaves | A 27 m brick slab standing free on the sidewalk; a blank stone wall 9 m wide where the mapped path meets the door; a garage drive that runs into shop glass; hollow portal; jointless stone | Q0 to Q10, D1 to D6, D12 to D15 |
| `way/277435862` | BU Wheelock College, 2 Silber Way (Comm Ave corner; the game's older label is "605 Comm Ave") | 1890 brick block with stone trim; `landmark_named_wheelock` | 5 painted storeys, stone belt course, cornice with modillions, sash frames on S and E, stone door case, 2 steps | Ground windows hugged by a 2.4 m sidewalk on Silber Way are flat paint; the whole alley side has no modelled window; box lamps; slab cornice without a profile | W1 to W7, D10, D12 |
| `way/316156069` | Yawkey Center for Student Services, 100 Bay State Road (Deerfield St corner) | 2012 brick, cast stone, zinc; `landmark_named_east_yawkey` | 2-storey north wing with terrace, 6-storey main block, zinc top storey with ribs, painted windows in threes | A house door set across a pier and two panes; terrace guard hanging in the air; overlapping walls at the wing joint; no visible glazed entrance | Y1 to Y8, D7 to D9, D12, D13 |
| `way/316156068` | Kenmore Classroom Building (KCB), 565 Commonwealth Avenue (Deerfield St corner) | 1952 low block, one tall storey; generic code (`build_volume` -> `blk_facade`, `add_door`) | Brick, keystone lintels, stone cornice, granite base, panelled wood door | A 1952 building in 1890s dress; you can walk round all of it, so everything is at eye level | K1 to K5, D11 |

### Frames to work in
**Questrom.** along = metres east from the centre of the building's oriented box, v = metres out (south) from the front plane.
Direction east = (0.98725, -0.15920), out = (-0.15920, -0.98725) in local (east, north) metres. Walls stand 0.3 m outside the OSM line.

| wall | along | v | bays | note |
|---|---|---|---|---|
| S1 | -49.4 .. -44.0 | -8.7 | 1 | |
| S2 | -44.0 .. -24.9 | -5.9 | 5 (3.8 m) | |
| S3 | -24.95 .. -7.2 | -3.0 | 4 (4.4 m) | |
| **S4** | -7.2 .. 40.15 | 0 | **11 (4.31 m)** | bay k is centred at -7.2 + 4.31*(k + 0.5); bay 5 (counting from 0) is at **16.5** |
| S5 | 40.2 .. 49.4 | -2.95 | 2 | the garage drive ends here |
| E | 38.5 m | | 9 | 0.4 m from the HoJo about halfway: check `e["party"]` |
| W (Silber Way) | 29.8 m | | 7 (4.26 m) | a mapped path ends at the middle bay |
| N (alley) | 5.5 + 93.5 m | | 1 + 22 | service road 3.2 to 4 m off |

Storey lines: tier 0 at -0.2, 4.57, 8.22, 11.88, 15.53, 19.19, 22.84, 26.5; tier 1 (3 m back) to 33.0; tier 2 (6 m back) to 36.5; penthouse to 41.6.
Painted openings, in units of the 128 x 64 storey tile: windows x 12..78 and 94..116, y 27..50 (2.2 m and 0.75 m wide, 1.31 m high), sunshade over each at rows 10..25; base glazing x 22..106, y 12..64 (2.8 m wide, about 3.7 m high, transom at row 26, mullion in the middle).

**Wheelock.** South (Comm Ave) 41.4 m, 15 bays of 2.7; east (Silber Way) 34.3 m, 13 bays; north (alley) 41.5 m, 15 bays; west: the northern 13.7 m (5 bays) is open, the southern 20.7 m stands 0.4 m from `relation/9686027`.
Lines -0.2, 3.57, 6.41, 9.24, 12.07, 14.9. Painted windows: ground x 37..91, y 14..46 (three lights); upper x 41..87, y 16..49. Silber Way's mapped footway (2.4 m wide) runs 1.0 to 1.2 m off the wall: it touches the wall.

**Yawkey.** The wing (`vw`): 2 storeys, lines -0.2, 4.8, 7.98; north 43.4 m (14 bays), four short facets at the NE corner (2.0, 2.8, 2.1, 2.4 m, one bay each), Deerfield 5.1 m (2 bays).
The main block (`vm`): lines -0.2, 4.45, 7.98, 11.51, 15.04, 18.57, 22.1; Deerfield (E) 32.1 m, 11 bays; south 26.1 m (9 bays) + recess 14.5 m (5 bays) + 26.0 m (9 bays); west 20.8 m (7 bays) open, the rest 0.4 m from `way/29650727`.
Windows in threes: x 22..40, 56..74, 90..108, y 14..50; ground glazing as Questrom's base.

**565.** One storey -0.2 to 4.1, roof 5.0. Comm Ave wall 11.8 m (door), then stepping back 7.9 and 13.9 m; Deerfield side 16.4 + 1.2 + 26.3 m; north 33.7 m; west 44 m (HoJo 0.4 m away about halfway). Mapped footways run 0.5 to 0.9 m off the Deerfield wall and the 13.9 m wall.

### What is published (new against refs/survey)
1. **Filed sizes.** BU Institutional Master Plan 2013, Table 3-9 (bu.edu/community/files/2012/09/BU-IMP-1-17-13.pdf), repeated in later filings. READ.

| building | year | floors filed | height filed | game now |
|---|---|---|---|---|
| 595 Comm Ave | 1996 | 3 lower levels + 9 + penthouse | 166 ft 2 in (50.6 m) | 41.6 m |
| 2 Silber Way | 1890 | basement + 8 | 85 ft (25.9 m) | 15.8 m, 5 storeys |
| 100 Bay State Rd | 2012 | basement + 6 | 90 ft (27.4 m) | 23.0 m |
| 565 Comm Ave | 1952 | basement + 2 | 21 ft 4 in (6.5 m) | 5.0 m |

   refs/survey (b5 10) says Wheelock is missing from the filings. It is not: it is listed as "2 Silber Way".
   **Heights are the lead's decision** (the contract keeps applied heights; the survey elsewhere lets a filed height win). Wheelock is the one people would notice. Its filed floor area is about 63% of footprint x 9 levels, so the upper floors may be smaller than the footprint: NOT RESOLVED.
   Build every item from `storey_lines(...)`, never from the numbers above, so both answers work.
2. **Questrom.** "Red brick and concrete trim with half-round lintels", "bulky, ten-story structure"; the entrance lobby leads to a six-storey atrium. READ, SAH Archipedia MA-01-WB11 (K. N. Morgan). Where the half-round lintels are: NOT RESOLVED.
3. **Questrom entrance.** refs/survey facades.json row 93: atrium bay at "centre-right", projecting and angled slightly, blue-green curtain wall; the entrance in the stone base beside it, recessed, glazed doors, no steps, a sign band about 0.6 m high beside it. READ (survey).
   OSM's footway spur (in `public/data/ground.json`) leaves the sidewalk and ends on wall S4 at along **16.1**, the exact middle of S4 and the centre-right of the whole front. READ (map data). A second spur ends on the Silber Way wall 14.3 m from its north end, the middle bay. That both are doors is an ESTIMATE, a strong one.
4. **Questrom garage.** The building has an underground garage. READ (BU 2018 project list; the filing's use column says parking). A service drive leaves Comm Ave at along 44.3, forks and ends on wall **S5** at along about 43 and 46. READ (map data). It is the garage ramp: ESTIMATE, strong.
5. **Questrom colours.** Wall #8E5340, trim #CFC8BA, **window frames dark #3A3C3E**, thin stone sill courses, pale banded top storey. READ (survey, sampled by eye).
6. **Wheelock.** Formerly the Lahey Clinic building. READ (Wikipedia, no source given there). Windows replaced in 2011, "equally sensitive to the architectural style of the originals". READ (BU Summer Projects 2011): traditional sash stay. Lobby renovated 2023 with new lighting. READ (BU Today): a warm lit lobby behind the door is right.
7. **Yawkey.** "Exterior: brick, cast stone, zinc panels"; green roof with native planting on the third floor. READ (bu.edu/cpo/project/yawkey-center-for-student-services). "Green roof terrace on the 3rd floor overlooking the Charles River", an "airy, light-filled two-story dining hall". READ (Bruner/Cott). Dining on the first two floors, offices on the top four, late-night food and a bakery in the basement open to the public. READ (BU Today 2012).
   An OSM crossing of the alley ends on the easternmost south wall (26.0 m), 3.1 m from its west end, bay 1 of 9. READ (map data); that a door is there: ESTIMATE, strong.
8. **565.** BU's Kenmore Classroom Building. READ (BU building codes). refs/survey row 86 lists it as a B+4 row house: wrong.

---

## 2. Work list, in the order a walking player notices

Close triangles sum to 55,000: Questrom 26,500, Wheelock 12,500, Yawkey 11,500, 565 4,500. Moved detail pieces (section 3) count inside these numbers.
Put the new geometry in `tools/closeup/questrom_wheelock.py` (`PLAIN`, `BUILDINGS`, `finish(mesh, b, ctx, vols, top)`), the fixes in the four functions named above.
Kit names below are from the kit branch as it stood (`painted`, `window`, `fixed`, `hung`, `sill`, `head`, `storefront`, `curtain_caps`, `door`, `sweep`, `joints`, `coping`, `louvre`, `demote`...). Check them once the kit is merged.

**Tier.** Everything below is `mesh.close` unless it says otherwise. Exceptions: Q0 on `mesh`; canopy slabs and tie rods (Y1, K3), terrace posts and rail (Y3), the garage opening's stone and dark faces (Q4) on `mesh.detail`, paid for by section 3; anything that stands more than 0.3 m out below 2.2 m on `mesh`. No 25 m cell comes near 40,000: the densest, Questrom's S4, carries about 9,000.
**Not here.** Brick size, mortar and water stains come from the wall surface work (branch realism/surface); do not model bricks. The `facade_0` paint is a salmon (196, 132, 114), lighter than the survey's #8E5340: report it to the atlas owner, do not touch `paint_*`.

**Rules that matter here**
- The night quads of `light_windows()` lie 0.12 m off the wall (0.06 on the slots). A frame, mullion or transom that stands less than that is swallowed at night. Stand base mullions **0.14 to 0.16 m** proud, upper-window bars at least 0.13, slot caps 0.09 or more, or the lit panes stay blank white rectangles (D12).
- Never lay an opaque quad over a pane.
- Nothing below 2.2 m stands out more than 0.3 m. On Silber Way keep to 0.15.
- Tall storeys: detail effort falls with height in the kit (full below 4.6 m). Questrom's storey-1 windows start at 5.9 m and are the first thing seen: pass `effort=2` or 1 by hand where the item says so.

**New colours for `PLAIN`** (all ESTIMATE unless marked): `qw_frame_dark` #3A3C3E (READ, survey), or reuse `lmb_frame_dark`; `qw_caststone` #CFC8BA (READ); `qw_joint` #8F887A; `qw_louvre` #DAD9D2 and `qw_louvre_back` #8B8C88; `qw_garage_door` #8A8D8E; `qw_dark_void` #1C1D1F; `qw_zinc` #6E7276 (survey, inferred); `qw_zinc_seam` #5C6064; `qw_sedum` #6F7F4E; `qw_alum_50s` #B4B7B6.

### Questrom, 26,500

**Q0. Put the masses right (mesh, no net gain; do this first).** `landmark_questrom`, ESTIMATE from sources 3 and 4.
- Move the 9 m glass slot, its stone jambs, the portal and the doors from along 0 to **along 16.5** (bay 5 of S4). The function's own note says the slot is "in the middle of the Comm Ave front over the main entrance"; the box centre it used is not the middle of the front plane.
- The east brick bay stands at 13.3 .. 22.3, in the way of that. Move its centre to **along 2.0** (-2.5 .. 6.5), clear of the portal by 4 m.
- The west brick bay floats (D1). Seat it on S3: centre along **-16.1**, back at v -3.3.
- Both bays now stand 2.1 m proud and cover most of the mapped footway (centre 2.1 m off, 2.4 m wide). Make them **0.75 m** proud.
- Give both bays real base glazing: two B_QUESTROM_BASE bays each instead of the flat `stone_cream` wall, and call `light_windows()` for their upper storeys (D2, D3).
- Close the undersides of the portal and of the four jambs (`bottom=True`), and carry the jambs down to the ground beside the entrance (D4).
- The narrow slot stays at 28.4 .. 32.9.
- If the lead prefers to keep the present layout, the minimum is: seat the west bay, open the bases, close the undersides.

**Q1. Main entrance, S4 bay 5, door group along 13.6 .. 19.4 under the portal (1,600).** Recessed look, no canopy, no steps (READ, survey).
- Now four leaves 1.3 m wide x 2.7 m. Build two pairs of narrow-stile leaves, each leaf **0.91 x 2.13**, frames 0.05, glass, bottom rail 0.25, push bar at 0.97 and a vertical pull outside 0.45 long; a fixed sidelight 0.60 wide at each side and one between the pairs (5.75 m in all: it covers the painted pane of bay 5 and the painted piers beside it, not the panes of bays 4 and 6). Behind the piers only, a dark backing plate, as `warren_doors(backing=True)` does now; transom bar at 2.18, glazed transom to 2.75; closer boxes at the head. Dark bronze-grey frames.
- Portal: a real soffit 1.0 m deep with a 0.05 drip groove, six flush downlights 0.15 across (lit at night with `glow`), a moulded cap 0.12 high and 0.08 out, ashlar joints 0.9 x 0.45 on its face.
- On the stone pier between bays 6 and 7 (along 22.2 .. 23.7), at 1.7 to 2.3 m: one blank plate 1.2 x 0.6, 0.03 proud (READ: a sign band beside the entrance, kept blank).
- Rubber mat 5.0 x 1.4, a stainless threshold, an intercom plate at 1.4 m, a push plate for the automatic door at 1.0 m on the jamb.

**Q2. Base glazing, S1 to S4, W and E, about 36 bays (2,250) and N, 22 bays (650).**
- Opening 2.8 x 3.7: granite-grey bulkhead 0.35 high; frame 0.06; centre mullion 0.06; transom bar at 2.75 to meet the painted one; all 0.15 proud, dark.
- Cast-stone reveal 0.12 deep down both sides and under the head: carry the pier returns to the frame so the corner is stone, not paint.
- North: frame, mullion and transom only, 30 triangles a bay.

**Q3. Cast-stone base, piers and band, all street walls (2,900).** Now flat colour, 0.26 proud, no joint anywhere.
- Every pier: plinth 0.30 high, 0.04 out, with a sloped top; level joints 0.012 wide every 0.60 m wrapped on both returns; a cap 0.12 high, 0.05 out, at 4.0 m.
- Band course over the base (flat box 1.1 m high, 0.25 out, top at 4.57): a moulded top (ovolo and fillet, 0.12 high, 0.07 out), a drip under it, upright joints every 1.4 m.
- Second band under the first setback: joints only, S and W (it is 26 m up).

**Q4. Garage entry, wall S5, along 40.6 .. 49.0 (1,200).** Today the drive ends at two lobby windows (D14). Source 4; the look is generic, ESTIMATE.
- Take the painted glazing away first: paint this wall's base storey with the blank strip (`BLANK_U`), or build a stone wall 0.06 proud with two holes on detail.
- Two openings 3.4 wide x 2.75 high in the stone, 0.30 deep by dark jamb and soffit faces; one with an overhead sectional door in light grey (five sections of 0.53, a row of small lites in the fourth), one open to a dark plane with a rolled grille box at the head.
- Steel angle guards 0.10 x 1.2 m on the four jambs, a blank clearance bar 2.4 m long hung at 2.35 on two short chains, a dome lamp and a small red and green signal pair at 2.6 m, louvre 1.2 x 0.6 over each opening, a trench drain line across the threshold.
- No bollards from this file: they would stand on the drive (say so to the owner of the ground).
- Skip `light_windows` on these two bays and light the dark plane softly instead.

**Q5. Windows of storeys 1 and 2, S, W, E and the two brick bays, about 188 openings (6,500); N storey 1, 44 openings (700).**
- Frames dark (READ), not white. Frame 0.05, mullion in the wide window at the painted line, stool bar 0.05, all 0.13 to 0.14 proud.
- Reveal: brick returns 0.12 deep on both sides, dark soffit line under the shade.
- Cast-stone sill 0.13 high, 0.09 out, ears 0.10, sloped 0.02, drip groove.
- Storey 1 about 44 triangles an opening, storey 2 about 24.

**Q6. Louvred sunshades over those windows (4,900).** Now a plain white box that hides the painted louvre lines (D6); READ as "white louvred sunshade panel" (function note, from photographs).
- Keep the detail box but pull its face back from 0.32 to 0.26 and colour it `qw_louvre_back`. In front on close: end plates 0.025 thick, five flat blades 0.10 deep at 0.17 m pitch tilted 30 degrees, front edge at 0.32, a top rail.
- Storey 1: 38 triangles; storey 2: three blades, 14 triangles.
- North: none on close.

**Q7. The two glass slots, lowest 12 m (950).** Caps 0.05 wide, 0.09 proud on the painted lines; a grey spandrel strip 0.9 m high at each floor, 0.03 proud; jamb joints every 0.90 m; a sloped stone sill at the foot with a drip. The survey calls the glass blue-green: keep the present glass.

**Q8. Upper frames, storeys 3 to 6 and tier 1 (3,300).** Front faces only, dark. S: frame and mullion, 8 triangles a window (2,000). W, E, N storeys 3 to 6 and N storey 2: sill front and mullion, 4 triangles (1,300), so that no window a player can see is bare paint. Skip what `party` marks on E.

**Q9. Side entrance on Silber Way, middle bay of W (350).** One pair of the same leaves with sidelights in the painted opening, transom at 2.2, a wall lamp each side. Position from source 3.

**Q10. Joints and services (1,200).** Brick movement joints 0.012 wide at every second pier on S, W, E from 4.57 to 26; coping joints every 1.2 m on tier 0. S: sprinkler connection and alarm bell near the garage, two hose bibs. N alley: a pair of steel service doors with a wall pack, two 1.2 x 0.9 louvres, conduit run, gas and electric cabinets, camera at 3.2 m over the garage and over the doors.

### Wheelock, 12,500

**W1. Ground-floor windows, all four walls, 47 (4,000).** S and E about 105 triangles, N and W about 55.
- Painted opening 1.14 x 1.9 m, three lights: casing 0.06, two mullions 0.07, meeting rail at half height, sash 0.045, off-white `named_whk_sash`; brick reveal 0.12; stone sill 0.14 high, 0.10 out with ears; flat stone head 0.28 high with three joints and a 0.03 bead (keep the head shape painted now: the real one is NOT RESOLVED).

**W2. First-floor windows, 48 (2,700).** S and E 70 triangles, N and W 38. Two over two sash as painted, bars at least 0.13 proud for the night, sill, head.

**W3. Entrance, middle bay of the Comm Ave wall (1,100).** `landmark_named_wheelock`, door at bay 7 of 15.
- Now a dark leaf 1.8 m wide. Build a pair of glazed wood-look leaves 0.86 x 2.13 with a kick panel 0.30, brass pulls and push bars, closer, and the transom in three lites; lit lobby behind the glass (READ: renovated lobby with new lighting).
- Stone case: add a plinth block, a moulded inner edge 0.05 and a small cornice of 0.12 over the head. Case size stays.
- Replace the two box lamps: wall lanterns 0.42 high with a lit pane (`lantern`, `glow`). Today they are dark at night.
- Two steps stay (0.15 rise); add nosings, and a pipe rail on each side at 0.90 standing over the steps only (0.7 m out, so on `mesh`, about 60 triangles).

**W4. Cornice (900).** The lip is a flat slab 0.70 high, 0.55 out. On S, E and the open W: crown moulding (cyma, 0.18), fascia, a bed mould of 0.12 under the modillions. Move the present modillions to close (section 3) with a two-step profile.

**W5. Belt course and water table, S, E, W (700).** Belt at 3.47 to 3.79: rounded top and a drip. Granite water table: a 0.05 chamfer at 0.55, joints every 1.2 m, wrapped round the corners.

**W6. Upper windows, storeys 2 to 4 (1,700).** S and E 16 triangles (sash frame and meeting rail), N 8.

**W7. Alley and corner details (1,400).** N wall: two downspouts 0.10 across with leader heads, steel service door with wall pack in bay 2, gas meter, conduit, two dryer-size vents, hose bib. E corner: sprinkler connection at 0.75 and alarm bell at 3.0. S: blank plate 0.45 x 0.30 beside the door. No movement joints: they do not belong on brick of 1890.

### Yawkey, 11,500

**Y1. Glazed entrances (1,500).** Remove the house door (D9; the generic `add_door` puts it there because the wing's `door` flag is on).
- North-east corner: use the two middle facets (2.8 and 2.1 m) as the main entrance: a pair of leaves 0.91 x 2.13 in each, dark aluminium, transom to 2.9, a flat steel canopy 0.18 thick, 1.2 m deep at 3.1 m with a slim fascia and four downlights. Position ESTIMATE (corner toward both streets).
- South wall, 26.0 m stretch, bay 1 (3.1 m from the west end, source 7): one pair with a transom, no canopy.
- No lettering anywhere.

**Y2. Ground glazing (3,100).** N, corner and Deerfield, 31 bays: 62 triangles; S and W, 30 bays: 40.
- As Q2, but frames `kit_bronze` or `lmb_frame_dark`, bulkhead cast stone 0.40. Bars 0.15 proud.
- Late lights stay (`library_floors = (0,)`), READ. How the basement dining shows at the pavement is NOT RESOLVED: do not dig areaways.

**Y3. Terrace edge (1,100) and D7.** `landmark_named_east_yawkey`, wing roof, 58 m of edge.
- First stand the guard on the parapet line, not outside it. Then: posts 0.05 square every 1.2 m, top rail 0.05 at 1.07 above the deck, bottom rail, clear glass between with a visible edge.
- Behind it a planted strip 0.6 m wide of low sedum and grasses 0.15 to 0.35 high, broken shapes, not a box (READ: native planting on the third floor).

**Y4. Window groups, wing storey 1 and main storeys 1 to 4 (3,300).** Three slots per bay (0.42 m wide): each a dark frame 0.04 and a reveal 0.10; the three share one cast-stone sill 0.12 high, 0.07 out, running 2.1 m, and one head. Now each has its own block with gaps between. Storey 1 of N, corner and E: 20 triangles a slot; S storey 1: 12; higher: 6.

**Y5. Cast-stone base and bands (1,200).** Upright joints every 1.5 m and level ones every 0.60 on the ground-storey piers; band courses get a sloped top and a drip; coping joints every 1.5 m.

**Y6. Zinc top storey (500).** Ribs stand 3.0 m apart. Seams on close every 0.50 m, 0.025 wide, 0.03 proud, on E and N only; keep the detail ribs. Drip flashing with a 0.02 hem. Which faces carry zinc: NOT RESOLVED.

**Y7. Services (800).** W wall to the drive: steel double door, wall pack, two louvres 1.5 x 1.0, sprinkler connection near the south door, conduit.

**Y8.** Fix D8 (wing joint) in the same visit: no triangles. The dining hall has a "massive skylight" (READ, bu.edu/cpo/project/yawkey-center-for-student-services) and the model has none. The hall is on floors 1 and 2, so the skylight should come up through the second-floor roof: a low glazed ridge about 6 x 3 m, 0.9 m high, on the terrace, 3 m in from the edge, `mesh`, 30 triangles. Place and size are an ESTIMATE; it shows mainly from above.

### 565 Comm Ave (KCB), 4,500

**K1. Undress it (detail falls by about 150).** Drop keystone lintels, stone cornice and the panelled door for this id (`BLK_NOTES["way/316156068"]` or `configure`): plain soldier-course lintels, flat metal-capped parapet. The date is READ (1952); its real materials, windows and door are NOT RESOLVED, so all of this is a generic low block of the 1950s.

**K2. Windows, about 45 (1,900).** Aluminium, dull grey: frame 0.05, one mullion, a transom bar at a third with a hopper light under it, sill of precast 0.10 high, 0.06 out. 42 triangles.

**K3. Entrance on the 11.8 m Comm Ave wall (900).** Aluminium pair 0.91 x 2.13 with sidelights 0.6 and a transom to 2.75; flat canopy 0.15 thick, 1.2 deep at 2.9 m; mat; blank plate 0.6 x 0.4; two downlights in the soffit.

**K4. Roof edge (700).** Metal coping 0.10 high, 0.04 out, seams every 2.4 m, a scupper and downspout on the north wall.

**K5. Services (1,000).** N and W walls: steel door with lamp, gas meter, conduit, dryer vents, louvre 0.9 x 0.6, hose bib. One soldier course at 0.4 m round the whole building, because everyone walks along it.

---

## 3. Small pieces to move from `mesh.detail` to `mesh.close`

They cannot be seen beyond 50 m. Use the kit's `demote(mesh, ctx, test)` or call `mesh.close` directly.

| function | pieces | about |
|---|---|---|
| `lmb_questrom_detail` | storey-1 window frames and mullions (white, from `lmb_windows(..., "trim_white", full=2)`): replace by Q5 instead of moving | 3,500 |
| `lmb_questrom_detail` | base glazing bars (`lmb_windows` on `B_QUESTROM_BASE`): replace by Q2 | 1,400 |
| `lmb_questrom_detail` | `warren_doors` leaves and hardware, mat | 150 |
| `landmark_questrom` | `lmb_curtain` bars on the slots below 12 m (keep the upper ones) | 550 |
| `landmark_named_wheelock` | sash frames and bars of storeys 0 and 1 (`lmb_windows`, `named_whk_sash`) | 1,300 |
| `landmark_named_wheelock` | modillions under the cornice | 600 |
| `named_west_door`, lamps | leaf panels, hardware, lamp boxes | 100 |
| `landmark_named_east_yawkey` | none of the ribs (they show from afar); the door's panels and hardware | 200 |
| 565, `add_door` | door panels and hardware | 100 |

Keep on detail: sills and sunshade boxes, pier blocks, band courses, zinc ribs, cornices.
Drop altogether: Questrom sunshades, sills, frames and piers built on the wall **behind** the brick bays, the slots and the portal (D5, about 700).
Together this frees about 8,500 detail triangles. The new middle-distance needs (portal soffit, garage opening, terrace posts) take less than 1,000.

---

## 4. Defects in what is built now

Cameras: `view=street&eye=1.7&` plus the text given. S = seen in a picture, C = from code or geometry.

| # | where | what | camera |
|---|---|---|---|
| D1 | Questrom, west brick bay (along -26.8 .. -17.8) | A slab 9 x 2.4 x 27 m stands free on the sidewalk with a 2.7 m passage behind it. S | `lng=-71.100173&lat=42.349485&yaw=-99.2&pitch=14` |
| D2 | both brick bays | No frames, sills or shades, and no lit window at night. S | `lng=-71.099743&lat=42.349060&yaw=-9.2&pitch=18&hour=21` |
| D3 | both brick bays, base | Blank flat stone 9 x 4.8 m; the mapped path to the door ends in it. S | `lng=-71.099565&lat=42.349290&yaw=-9.2&pitch=6` |
| D4 | portal and slot jambs | Boxes without an underside, hanging 0.75 to 1.2 m proud: seen hollow from below. S | `lng=-71.099855&lat=42.349387&yaw=-46&pitch=22` and `lng=-71.099354&lat=42.349341&yaw=49.9&pitch=22` |
| D5 | wall behind bays and slots | Sunshades and sills built where nobody can see them; shade fronts 3 cm behind the slot glass. C, and S at the slot edges | second camera of D4 |
| D6 | sunshades | Plain white boxes cover the painted louvres; storey 1 has white frames, the rest none, the survey says dark. S | `lng=-71.099743&lat=42.349060&yaw=-9.2&pitch=18` |
| D7 | Yawkey terrace | The guard is an opaque blue-grey band 0.4 m outside the wall, touching nothing. `build_flat_top` puts `v.rail` on the cornice line although `v.cornice` is False. S | `lng=-71.097580&lat=42.350014&yaw=130&pitch=12` |
| D8 | Yawkey, wing against main block | The two rings overlap 0.6 m on both flanks in one plane: flicker, cut windows, floor lines 0.35 m apart. S and C | same camera, left part |
| D9 | Yawkey, north door | A panelled house door with a stone case across a pier and two panes. S | `lng=-71.098023&lat=42.350030&yaw=174.6&pitch=6` |
| D10 | Wheelock | Alley wall is bare paint, blurred at 3 m; entrance lamps unlit at night. S | `lng=-71.100821&lat=42.349935&yaw=171&pitch=6` and `lng=-71.100861&lat=42.349546&yaw=-9&pitch=8&hour=21` |
| D11 | 565 | Keystones, stone cornice and a panelled door on a building of 1952. S | `lng=-71.098285&lat=42.349132&yaw=-9&pitch=6` |
| D12 | all ground floors at night | The lit quad covers painted mullions: blank white rectangles. S | any of the above with `&hour=21` |
| D13 | all `stone_cream` and `trim_stone` flats | One flat colour without a joint, beside painted ashlar. S | D3 camera |
| D14 | Questrom, wall S5 | The service drive runs straight into two glazed lobby bays. S | `lng=-71.099254&lat=42.349317&yaw=-9&pitch=6` |
| D15 | Questrom doors | Four leaves 1.3 m wide and 2.7 m high: about a third too large beside a person. S | first camera of D4 |

Fixes for D7 and D8: for the wing, give the rail the ring the parapet uses (or set the wing's lip to 0). Clip the wing at the cut line plus 0.3 (or offset only its outer edges), so the main block's face covers the joint, and pass the main block's first storey line to the wing so 4.45 and 4.8 agree.

---

## 5. What stays unresolved, and what to use instead

| open | use |
|---|---|
| Questrom: where the "half-round lintels" are | Straight sills and shades as now. Do not add arches. |
| Questrom: whether the atrium bay projects at an angle (survey) or is a recessed slot (function note) | Keep the flat slot with stone jambs, 0.35 proud. |
| Questrom: the brick bays' true place and depth | Q0, or the lead's choice. Pieces only where a wall carries them. |
| Questrom: north side, garage door type, number of entrance leaves | Generic alley kit; one sectional door and one open lane; two pairs. |
| Questrom: the planted strip in front (READ, survey) | Not in this file: it stands more than 0.3 m out. Offer it to the owner of the ground and planting. |
| Wheelock: architect, materials, window heads, whether the upper floors fill the footprint | Brick with plain flat stone heads as painted; no carved ornament, no name. |
| Wheelock: what the basement level shows at the sidewalk | Closed granite base; no areaway. |
| Yawkey: the entrances' places and shape, the skylight's place, which faces carry zinc, window rhythm, how the basement food hall is entered | Y1, zinc on the top storey only, the painted rhythm. |
| 565: first use, materials, windows, door | Plain low block of the 1950s as in K1 to K5. |
| Heights of all four | Lead decides (section 1). Items follow `storey_lines`. |

No BU name, seal or logo, and no lettering of any kind, on any plate, band or door in this area.

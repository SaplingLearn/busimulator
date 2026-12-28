> Survey notes for the building detail pass, area `gsu_mugar`, written 22 December 2026 from public sources, the map and the
> code of that day. Line numbers of tools/make_building_models.py have moved since: search for the function names.
> The rulings in docs/plan-realism-pass.md win over these notes. READ: has a source. LOOK: seen in a photo. ESTIMATE: ours.

> The part on the student union is void since 27 December 2026: its massing was wrong, see `../student-union-front.md`.

# Dossier: gsu_mugar (George Sherman Union 775, Mugar Memorial Library 771)

For the builder. Two Sert, Jackson & Gourley concrete buildings, both built by landmark functions in
`tools/make_building_models.py`: `landmark_gsu` (from line 8078, helpers `gsu_*`) and `landmark_mugar`
(from line 7671, helpers `gsu_mugar_*`). Your module: `tools/closeup/gsu_mugar.py`.
Close-tier allowance 60,000 triangles. Measured today (offline probe of the generator, this commit):

| | mesh | mesh.detail | mesh.close |
|---|---|---|---|
| GSU `way/130209090` | 4,604 | 27,622 | 0 |
| Mugar `way/130209089` | 1,049 | 13,192 | 0 |

**The one-paragraph version.** Massing, heights and storeys are right and need no change. What breaks
the illusion up close: (a) every concrete member is a flat grey plank with no joint, lift line, arris,
drip or stain, and the piers do not even carry the speckle the floor bands beside them have; (b) several
pieces are open-backed or open-bottomed, so from the colonnades you see sky through them, and black
teeth under every Mugar sill; (c) the glass has thick bars but no real frame, and the doors are not on
the wall's module; (d) the library's real main entrance (inside the GSU Link) has no door at all.
12,135 of the GSU's 27,622 detail triangles (44 %) are buried on walls between its own blocks: remove
them first and the whole pass fits with room.

Confidence words: READ (a source or the survey says it), ESTIMATE, NOT RESOLVED.

## Frames and numbers you need

Both functions work in (u, w): u east along the Comm Ave front, w north into the building.
- GSU: origin = west end of the 59.15 m front. yaw facing the front from the street: -9.3.
- Mugar, in this dossier: origin = south-west corner of the main block's OPEN south face (the forward
  block is u -19.2..-0.6, w -19.8..0; main block u -17..27, w 0..66). `landmark_mugar` itself shifts this
  frame (du, dw): convert. yaw facing its south faces: -8.8.

Storey lines, y in metres (wall base -0.2):

| Block | u, w | Lines | Tile width, band |
|---|---|---|---|
| GSU west wing `vwest` | u 0..17, w 0..26 (juts to -5.6) | 4.72, 8.16, 11.6; parapet 12.4 | 1.88, B_GSU_4 brick infill |
| GSU entrance `vu` over `vg` | u 16.9..42.2, w 0..26, glass at w 4.2 | fascia 4.22 (soffit), 7.54, 10.86, 14.18, 17.5; parapet 18.3 | 2.877, B_GSU_1 over B_GSU_3 |
| GSU east block `veast` | u 42..60.8, w 0..26 | 4.45, 7.94, 11.42, 14.91, 18.4; parapet 19.3 | 2.8, B_GSU_1 |
| GSU back block `vback` | w 26..64 | 4.22, 7.54, 10.86, 14.18, 17.5; parapet 18.3 | 2.8, B_GSU_1 |
| GSU Link `vl` | u 61.4..84.5, w 22.9..33.5 | 4.8, 8.4; parapet 9.3 | 2.93, B_GSU_3 under B_GSU_1 |
| GSU river wing `vw` | u -3..23, w 64..81 | 4.52; terrace parapet 5.5 | 2.7, B_GSU_3 |
| Mugar main `vm`, forward `vf`, its ground `vg` | above | 4.8, 9.14, 13.48, 17.82, 22.16, 26.5; parapet 27.4; penthouse 31.4 | 3.2-3.3, B_SERT over B_LOBBY |

Painted windows (px of 128 x 64; pane rectangles registered for the glass shader and lit plates):
B_GSU_1 two lights 6-62 and 66-122, rows 10-47 (1.23 x 1.92 m upstairs, 1.23 x 2.56 m at ground);
B_GSU_3 three lights 3-41, 44-83, 86-125, rows 21-61 (0.86 x 2.95 m), transom at rows 19-21 (y about 3.0);
B_GSU_4 one 41-87, rows 15-45 (0.68 m wide); B_SERT one plate 14-114, rows 15-46 (2.10 m tall), fins
on px 39, 65, 91, so four slots 0.53 m clear; B_LOBBY mullions at px 1, 43, 86, transom row 30.5.
Lit plates stand 0.12 m out: every frame piece starts at the wall and ends at 0.16 m or more.

Which tiles a player can see (not buried in another block):

| Tiles | storey 0 | storey 1 | storeys 2 and up |
|---|---|---|---|
| GSU ribbon B_GSU_1 (436) | 62 | 94 (16 Link, 15 behind the sunscreen) | 280 (45 behind it) |
| GSU ground glass B_GSU_3 (45) | 9 entrance, 16 Link, 20 river wing | | |
| GSU west wing B_GSU_4 (81) | 29 | 26 | 26 |
| Mugar slots B_SERT (340) | | 68 | 68 on storey 2, 204 on storeys 3-5 |
| Mugar lobby glass (63), solid panels (5) | 68 | | |

## 1. Every building

1. **`way/130209090`, George Sherman Union, 775 Commonwealth Ave.** Type: landmark:gsu, Sert concrete
   student union, 1963 (READ). Now: stepped front (lower west wing with brick infill, entrance zone over a
   recessed glass wall and two columns, taller east block), diagonal concrete sunscreen on the south face
   of the entrance and east blocks, projecting floor bands and piers over ribbon windows, two-storey link
   to Mugar, one-storey river wing with a terrace, roof plant, five plain crimson banners.
   Worst up close: the fascia over the colonnade is hollow (sky shows through it), the sunscreen's feet
   hang in the air on the east block with window mullions poking out below, doors off the wall's module,
   flat featureless piers and columns, no door in the Link. Items: 1-4, 6-12, 14.
2. **`way/130209089`, Mugar Memorial Library, 771 Commonwealth Ave.** Type: landmark:mugar, Sert concrete
   library, opened 1966 (READ). Now: six storeys plus set-back penthouse, deep piers every 3.3 m, four tall
   slots a bay with fins, forward block oversailing a recessed ground storey with deep floor-edge bands.
   Worst up close: black teeth under every sill and sills that float like ladder rungs (no underside),
   see-through piers and a hollow edge band under the forward block, slots with no window frame at all,
   ground glass as three black bars a bay, cream spandrels against grey piers. Items: 1, 5, 9, 11, 13, 14.

## 2. Work list (order = what a walking player notices most)

Triangles are for `mesh.close` unless said. They include existing detail pieces that move there.

**1. Fix what is broken (section 4, defects A to H).** Main mesh and detail, about +240 main triangles,
paid for by dropping buried ones. Do this first: it is the largest gain per hour.

**2. GSU entrance, the recessed glass wall and colonnade** (`vg` south face, w 4.2, u 16.6..42.5).
Total 2,536.
   - Doors: replace the three `gsu_doors` calls (centres u 26.97, 29.57, 32.17, pitch 2.6) by doors ON the
     wall module: tiles 3, 4, 5 (u 25.23-28.11, 28.11-30.98, 30.98-33.86). In each tile the painted lights
     are the opening: two leaves 0.86 wide and one fixed sidelight 0.86, head at the painted transom
     (y 3.0), overlight above to 4.0. Then leaves, night plates and painted mullions agree. Leaf: stiles and
     top rail 0.09, bottom rail 0.25, panic bar inside at 0.97, vertical pull 0.30 long at 1.05, hinges,
     closer, 0.02 threshold. Colour `gsu_frame` (42,44,46). 3 x 420 = 1,260. READ: "full-height glazed
     doors in a dark frame, set in a recessed glass wall", centred, level entry, no steps (facades.json
     172). Leaf count, sizes: ESTIMATE.
   - The other 6 tiles: mullion 0.05 wide with a cap to 0.20 out, transom, 0.15 m concrete kerb at the
     foot, sealant line at the head. 6 x 48 = 288. ESTIMATE.
   - Soffit (y 4.22, w -0.3..4.2): recessed downlights, 0.18 m dark ring with a pale lens, 3 rows of 6
     between the two downstand beams, 26 each = 468; panel joints 80. Generic: exterior lighting here is
     NOT RESOLVED, so do not make them glow without the lights owner.
   - Two columns (u 25.2 and 33.9): 25 mm chamfered arrises (main mesh, +16), lift joint at 2.4 m, dark
     shadow joint at the foot. 60. Slot drain in front of the doors and thresholds, 60.
   - Banners: plain crimson `gsu_crimson`, no text. Two of the five now hang across the columns. Use four
     (READ: "four or more"), 1.3 x 2.6, centred on u 29.55 at pitch 1.95, so all sit between the columns;
     hang them 1.1 m off the wall on top and bottom rods with brackets back to the sunscreen fins (READ:
     "bracketed off the sunscreen wall"), bottom edge at about 3.7. 4 x 80 = 320. Height: ESTIMATE.

**3. The GSU Link, the library's main entrance** (`vl`, south face w 22.6, u 61.1..84.5, and its north face).
Total 2,556.
   - Doors on the south face in tiles 3 and 4 (u 69.9-72.8 and 72.8-75.8; world x -82.6..-76.7, z -83),
     between the piers at u 68.9 and 76.7: the brick walk and the clear paved spine already lead there and
     the bike racks start east of it. Same door tile as item 2: 2 x 420. READ that the entrance to Mugar is
     inside the Link, its 1966 position, reopened 25 July 2012 (BU Today; BU Capital Projects), and that the
     Link has its own east-side access (BU Reservations 2023). Which bay: ESTIMATE.
   - One door tile on the north face to the inner courtyard, tile over u 71..74: 420. ESTIMATE, generic.
   - Remaining 13 ground tiles as item 2 (48 each = 624); 16 ribbon tiles upstairs as item 6 (672).
   - Keep the Link itself: open item (g)7 is settled, see section 5.

**4. Make the concrete read as concrete** (all visible bands and piers of both buildings). Total 8,542.
   - Joints between precast units: strip 0.015 wide, 5 mm proud, colour about (98,95,89), on each GSU floor
     band and parapet at every window module (2.8 m), front face plus return under the band. 1,400.
   - Drip line under each band, 0.02 wide, 0.06 back from the edge, storeys 1 and 2. 320.
   - Pier lift joints round three faces of each pier: GSU 91 visible piers x 4 lines (2.4, 6.0, then per
     storey) = 2,184; Mugar 79 piers x 5 lines (every 2.4 m to 12 m) = 2,370.
   - Weather stains: slim tapered strips, 5 mm proud, 6 to 8 % darker than the wall, 0.05-0.12 wide and
     0.4-0.8 long, under mullion feet, sill ends and band joints; vary by `G.h32`. GSU 800, Mugar 1,088.
   - Mugar forward block's floor-edge bands: joint at each pier line and drip. 380.
   - No triangles: draw pier, column and sunscreen faces with the banded concrete (`facade_0`, B_GSU_2,
     rows 4 to 58 only, so the band's painted arris and drip do not repeat) in place of flat
     `gsu_concrete`; now the bands are speckled and the piers are smooth (B5, D3 pictures).
   Sources: coarse exposed aggregate at the GSU, READ (landmark-corrections batch 2). Cast-in-place frame
   plus exposed-aggregate precast panels is READ for the Law Tower next door by the same architects (SGH;
   Bruner/Cott on Archinect) and ESTIMATE here. Joint positions, stains: ESTIMATE, generic.

**5. Mugar's slot windows, ground glass and undercroft.** Total 14,848.
   - Storeys 1 and 2 (y 4.8..13.5), 136 tiles x 76 = 10,336: in each of the four slots a dark steel frame,
     0.045 bars, 0.16-0.20 out (jambs, head, sill); a sloped concrete sill 0.08 thick falling 0.03 to the
     front, with a drip. READ: tall narrow slots about 1:3.5, close-spaced, very deep reveals, dark frames
     #2E3032. Steel frames: READ for the Law Tower, ESTIMATE here. No opening lights: NOT RESOLVED.
   - Ground storey: 63 lobby tiles x 44 = 2,772: mullion caps, transom, 0.12 m kerb.
   - Doors: four pairs are already placed (two in the Comm Ave courtyard at u 2.7 and 6.0; two on the
     west jut's south face at u -22.2 and -19.3, facing the inner courtyard). Replace each with a kit pair,
     330 each = 1,320.
   - Solid Comm Ave ground wall behind the piers (READ "largely solid concrete"), five panels: joint grid
     3.3 x 2.4 m, 60. Undercroft soffit at y 4.8: 12 downlights and joints, 360.

**6. GSU ribbon windows on the two lowest storeys** (east, back; not the Link), 125 tiles x 42 = 5,250.
   Two lights a tile: each a dark frame of 0.045 bars 0.16-0.20 out, sloped concrete sill with drip, dark
   head reveal. READ: ribbon glazing in deep reveals between concrete mullions, dark frames #2A2C2E.

**7. GSU west wing infill** (81 tiles x 50 = 4,050; u 0..17 front, w 0..26 west side). Frame with real
   depth and centre mullion, sloped concrete sill with drip, steel lintel line over the opening, dark sealant
   line round each brick panel where it meets the frame, joints on the 0.70 m beams. READ: "concrete frame
   with dark brick infill panels, deep reveals, punched windows" (whose block it is: open item (g)6, keep).

**8. The sunscreen (brise-soleil)** (south face of entrance and east blocks, storeys 1-4). Total 2,880.
   - Set `GSU_BRISE_FINS_PER_BAY` to 6 (now 5): 18 and 12 cells, so every fin stands on a window mullion or
     the middle of a window and nothing shows crookedly behind (main mesh about +170). Spacing is not
     surveyed ("regular spacing" READ), so this is free to choose.
   - Per cell, 120 cells x 18 = 2,160: 20 mm chamfer strips on the fin's two front arrises, joint round the
     fin at each storey line, chamfers on the diagonal's front edges.
   - Behind it, 60 window tiles x 12 = 720: sill and centre mullion only; drop the 0.3 m concrete mullions.
   READ: deep vertical fins, one diagonal slab per cell, dark triangular voids, glazing well behind.

**9. Frames on upper storeys.** Total 6,678. GSU storeys 2-4, 235 tiles x 18 = 4,230 (existing pieces,
   moved). Mugar storeys 3-5, 204 tiles x 12 = 2,448 (a head and a sill bar across the four slots).

**10. GSU river wing** (`vw`, ground glass facing the river path and the rear patio). 19 tiles x 48 = 912, one
   door tile in the east face to the patio 420. Total 1,332. READ: terrace off the second-floor lounge on the
   river side, rear patio facing BU Beach. Door position: ESTIMATE.

**11. Small services, generic** (none surveyed; say so in the code). Total 2,300. Wall lamps by each door set
   (10 x 60), louvred vent panels 0.9 x 0.6 on the GSU's west side and north side at ground (4 x 80), hose
   bibbs and one standpipe on the west side (3 x 120), scuppers
   through the GSU parapet band, one a bay (320), conduit and boxes on the west side (100), parapet drip
   edges (300). Nothing more than 0.3 m out below 2.2 m.

**12. (Main mesh, no close cost) GSU east block floor band** under the sunscreen: see defect C.

**13. Optional: board marks on Mugar's piers below 4.8 m**, 79 x 40 = 3,160: strips 0.14 wide, alternate ones
   8 mm proud, very low contrast. Only a search summary mentioned board marking at the Law Tower and I could
   not confirm it on the page: ESTIMATE, weak. Not on the GSU (survey: "rather than board-marked").

**14. Reserve 5,868** for corners, short returns and trims.

Sum: 2,536 + 2,556 + 8,542 + 14,848 + 5,250 + 4,050 + 2,880 + 6,678 + 1,332 + 2,300 + 3,160 + 5,868 = 60,000.

Skip: Mugar's slot between its east face and the Redstone building (2.5 m wide), roofs, penthouse, the GSU's
clerestory and scoops, walls between blocks.

## 3. Detail pieces to move to mesh.close (visible ones; delete the buried ones)

| Function | Piece | Triangles | Action |
|---|---|---|---|
| `gsu_glazing` | everything on walls inside another block | 12,135 | delete (test below) |
| `gsu_glazing`, B_GSU_1 | dark centre mullion, head, sill bars, 18 a tile | about 7,800 | close (storeys 0-1 replaced by item 6) |
| `gsu_glazing`, B_GSU_3 | mullions, transom, bottom rail, 30 a tile | about 1,350 | close, replaced by items 2, 3, 10 |
| `gsu_glazing`, B_GSU_4 | frame, mullion, sill, 38 a tile | about 3,000 | close, replaced by item 7 |
| `gsu_doors` (3 GSU, 4 Mugar sets) | all | 546 | close, replaced |
| `lmb_curtain` in `landmark_mugar` | lobby mullions and transom | 1,320 | close, replaced by item 5 |

Stay on detail: the GSU's concrete module mullions (0.18 wide, 0.3 out; about 3,760 once those behind the
sunscreen go) and Mugar's slot fins, heads and sills (`gsu_mugar_reveals`, 11,560 + 680 for the missing
undersides): they are 0.5 m deep and read across the plaza, so they would pop at 50 m.
Detail goes from 40,814 to about 15,000 to 16,000.

The painted frames stay in the tile, so nothing jumps when the dark bars vanish at 50 m.

Buried-wall test (the GSU has none; Mugar passes `hidden`): build all volumes first, then skip a tile when the
point 0.8 m out from its middle, at its mid height, lies inside another block's ring below that block's
parapet top. It must test the height: the back block's south wall shows above the west wing (y > 12.4).
```python
def buried(q, y, blocks):  # blocks: [(ring, y0, y1)] of the building's volumes, q = (east, north)
    return any(y0 + 0.1 < y < y1 - 0.1 and G.point_in_ring(q, ring) for ring, y0, y1 in blocks)
```
The same test on `gsu_piers` and `gsu_slab_ring` frees about 680 main triangles (46 of 137 piers are buried).

## 4. Defects now (seen in pictures at the untouched build; camera lines to reproduce)

Use them as `name=view=street&...&hour=13`.

- **A. Hollow edge band under the oversailing blocks.** The fascia over the GSU colonnade hangs 0.45 m below the
  soffit but has no back face: from inside you see sky and trees through it (`gsu_slab_ring` draws front, top
  and bottom only). Same on Mugar's forward block (band 0.6 m below the soffit). Add the inner face (GSU y 3.77 to
  4.22, Mugar 4.2 to 4.8) on `mesh`: 2 triangles a run.
  GSU: `lng=-71.109166&lat=42.350643&yaw=-95.5&eye=1.7&pitch=14`. Mugar: `lng=-71.108135&lat=42.350625&yaw=-8.8&eye=1.7&pitch=10`.
- **B. Mugar's free-standing piers have no back.** `gsu_mugar_piers` uses `lma_bar` (no wall-side face): from
  the undercroft each pier is one thin plane. Close the back on the forward block's piers (about 17, 34
  triangles, y -0.2..4.8). `lng=-71.108217&lat=42.350632&yaw=-166.2&eye=1.7&pitch=8`.
- **C. The sunscreen's feet hang in the air on the GSU east block.** Fins and diagonals start at y 5.25 with no
  band under them (`dress` skips the floor band on sunscreen walls) and no bottom faces; behind and below, the 0.3 m
  concrete mullions and dark bars poke out at odd spots. Add a floor band y 4.35..5.25, 1.05 deep, with a soffit, on that
  wall, and close the ragged end of the entrance fascia at u 42.
  `lng=-71.108809&lat=42.350540&yaw=14.7&eye=1.7&pitch=38`.
- **D. Black teeth under every Mugar sill.** `gsu_mugar_reveals` draws the sill with `bottom=False`, so from the
  sidewalk you look past its lower edge to the painted dark glass. Set `bottom=True` (680 detail triangles).
  Worse the higher you look. `lng=-71.107976&lat=42.350727&yaw=-20.1&eye=1.7&pitch=42`.
- **E. GSU doors off the wall module** (pitch 2.6 against 2.877): wall mullions and the night plates' gaps run
  through the leaves, and `gsu_glazing` has no door gap. Fixed by item 2.
  `lng=-71.109078&lat=42.350550&yaw=-22.1&eye=1.7&pitch=12` (also at `hour=21`).
- **F. Dark head and sill bars have no ends** (`ends=False` in `gsu_glazing`): thin dark plates show beside the
  piers at every corner jog, and at the Link's east end they poke past the corner into Mugar's piers. Stop the bars 0.05
  short of piers and corners and close the ends.
  `lng=-71.108484&lat=42.351116&yaw=125.7&eye=1.7&pitch=28`; `lng=-71.108474&lat=42.350659&yaw=-35.9&eye=1.7&pitch=8`.
- **G. West wing window heads:** the painted frame starts at row 12, the modelled head stops at row 15 + 0.045 m, so
  a black band about 0.2 m high shows over each frame. Run the head up to row 12.
  `lng=-71.109288&lat=42.350603&yaw=11.3&eye=1.7&pitch=14`.
- **H. Mugar door placement is not what its comment says.** The scan for the open part of the south face stops at
  its first sample, so the doors sit at u 2.7 and 6.0, beside the forward block, not in the middle (13.7); and the
  same rule put two undocumented pairs on the west jut's south face. Both spots are plausible for generic doors:
  keep them, correct the comment. `lng=-71.107991&lat=42.350656&yaw=-4.4&eye=1.7&pitch=14`.
- **I. Night:** `lit-windows` holds 598 of the GSU's 1,553 lit plates and 26 of Mugar's 157 on buried walls (wasted,
  not seen). Two ground floors are dark by chance of the draw in `_floor_plan`: Mugar's main block
  (`way/130209089`, floor 0: the entrance courtyard) and the GSU's back block (`way/130209090`, floor 0: the whole north
  and west ground storey, though the survey calls the GSU the brightest, whitest interior after CDS). Set the plan before
  `build_volume`, for example `ctx.floor_plans[(v.key, 0)] = (True, 15.0, 25.0)`; that changes lit-windows.bin only for these.
  `lng=-71.107991&lat=42.350656&yaw=-4.4&eye=1.7&pitch=14&hour=21`,
  `lng=-71.108703&lat=42.351297&yaw=144.1&eye=1.7&pitch=20&hour=21`. Elsewhere lit panes sit inside their frames.
- No z-fighting seen. One look at the north front after your changes: `lng=-71.108703&lat=42.351297&yaw=144.1&eye=1.7&pitch=20`.

Useful extra cameras: Link north `lng=-71.108411&lat=42.350943&yaw=170.7&pitch=10`; river wing
`lng=-71.109088&lat=42.351453&yaw=170.7&pitch=8`; Mugar forward block `lng=-71.108263&lat=42.350532&yaw=-8.8&pitch=12`;
Mugar north `lng=-71.107890&lat=42.351490&yaw=171.2&pitch=14` (add `view=street&eye=1.7&hour=13`).

## 5. Open items checked, what stays unresolved, and the stand-in

- (g)1 GSU height (B+5, 60 ft) and (g)4 Mugar (six storeys + penthouse): **already built.** Mugar's six floors above
  a basement are confirmed by the library's own floor-plan page (READ). OPEN-ITEMS.md is out of date here.
- (g)7 Link: **settled, it exists** (READ, BU Today 2012, BU Capital Projects, BU Reservations 2023). Its height, storey count
  and glazing stay ESTIMATE: keep two storeys, B_GSU_3 under B_GSU_1.
- (g)6 Whose wall has the brick infill: NOT RESOLVED. Keep it on the west wing; no more invention there.
- NOT RESOLVED: which face carries the sunscreen and how much (keep as built); door leaf counts and positions;
  window opening lights; board marks; joint layout; any exterior light; Mugar's bay count, north and east faces and the
  basement storey toward Bay State Road (ground is flat); the inner courtyard's own features; service equipment.
  Stand-in: the plain treatment of the same building's surveyed face, generic doors and services, and a comment
  saying ESTIMATE.
- Coloured panels: **none here.** READ: "Do not model coloured panels"; the crimson on the GSU is banners. The red and
  green ventilation panels belong to the Law Tower. The stained glass is inside the GSU dining hall (READ); the night
  lights already give it a rare coloured pane.
- The name cut into the concrete over the doors is lettering of a real organisation: leave the fascia blank.
- Planters, benches, racks and paving are in `src/` (people-places.js, trees-landscape.js, markings.js): not yours.

- Not yours, report only: "Untitled 775" (src/props-data.js) stands 0.75 m from the forward block's Comm Ave piers
  (Mugar u -8.5, w -22.3), which leaves a very tight passage; the B_SERT tile's spandrel paint (181,174,159) is creamier than the
  survey's #9E9A92 / #A8A49B and than the piers beside it.

## Sources

Repo: refs/survey/facades.json rows 172, 170; landmark-corrections.md (GSU, batch 2 chunks A and B);
street-life-and-night.md; b5/03, 07-night, 09, 10; OPEN-ITEMS (g).
Web, read for text only: bu.edu/today/close-ups/2012/new-portal-for-library-patrons (Link entrance);
bu.edu/reservations/?p=1454 (Link east-side access); bu.edu/library Mugar floor-plans page (basement + six floors);
bu.edu/bridge/archive/1998/03-20/yesterday.html (north-side second-storey courtyard, now the ballroom);
bu.edu/today/close-ups/2012/a-colorful-view (stained glass in the dining hall); klopfermartin.com Mugar page (entry
courtyard on Comm Ave, inner courtyard shared with the GSU, east entry); sgh.com Law Tower page and
archinect.com/brunercott Law School page (cast-in-place plus exposed-aggregate precast, steel windows: Law Tower only).
bu.edu/cpo Mugar entrance page: seen only as a search extract (the page itself returned 404).
SAH Archipedia MA-01-WB15 would not open. No published bay, joint or door dimension was found for either building.
Pictures: (a scratch file, not in the repository) (sheet.png, A, B, D by day, N at 21:00).

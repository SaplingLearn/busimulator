> **CAS (its front, end wall and tower): `cas-castle-722.md` (26 December 2026) replaces what these notes say.**
> Survey notes for the building detail pass, area `cas_hayden`, written 22 December 2026 from public sources, the map and the
> code of that day. Line numbers of tools/make_building_models.py have moved since: search for the function names.
> The rulings in docs/plan-realism-pass.md win over these notes. READ: has a source. LOOK: seen in a photo. ESTIMATE: ours.
> **Hayden's front: section 8 replaces what the sections before it say** (7 even bays, a recess, 4 bays, one doorway).

# Dossier: cas_hayden (the limestone range, 675 to 725 Comm Ave)

For the builder. Study only: nothing in the repository was changed. Code read at commit e85160c.
Pictures: (a scratch file, not in the repository) s1 (generic), s2 (Comm Ave
day), s3 (close, tower, recess), s4 (21:00). Every measurement below was printed by the generator's
own functions, not read off a picture. Confidence words: READ, ESTIMATE, NOT RESOLVED.

Code: `cas_*`, `landmark_cas`, `hayden_*`, `landmark_hayden` are at lines 5829 to 6495 of
`tools/make_building_models.py`; `landmark_named_stone` at 13319 to 13410. Painted bands
`B_CAS_1..4` are at 1895 (do not edit). **`landmark_theology` calls the same `cas_*` helpers** and
belongs to area `chapel_theology`: agree who edits them. Fixes D1, D2 and D8 repair both.

## 0. The five things that matter most

1. **Every CAS arch head is broken**: a wedge of black and a wedge of stone in the right half of
   each arch (D1). It is a one-line bug.
2. **There are no doors on 200 m of front**, except one at Stone Science. The map has five footways
   that end exactly on the wall; the game already paints them, and they lead to blank arches (item 2).
3. **CAS windows are picture frames stuck on the wall**, 0.20 m proud, with a sill 0.28 m thick. In
   smooth limestone they must sit IN the wall (item 3).
4. **The arches are cut with 4 straight segments and no moulding**: one flat trim ring (item 1).
5. **The square tower stands off its own footprint** and its arches collide with the wing (D3).

## 1. Buildings (3 of 3)

| id | building | now | what breaks it up close | items |
|---|---|---|---|---|
| `way/1007090939` | College of Arts and Sciences, 705;725; `landmark:cas`; front parapet 21.6 m, set-back storey 24.4 m, tower tip 35.0 m | main 5,781, detail 13,870, close 0. Arcade recessed 0.45 m, 20 + 8 arches, 4 window rows, pier strips, frieze course | D1 arch heads, D2 black strip under every sill, D3 tower, stuck-on window frames, no doors, arcade never lit at night | 1, 2, 3, 6, 7, 9, 10, 11 |
| `way/1007090940` | Charles Hayden Memorial / Tsai Performance Center, 685; `landmark:hayden`; 24.1 m | main 3,303, detail 5,864, close 0. 7 bays, plain pier, recess 12.0 x 2.4 m with 2 window columns, 4 bays; teal spandrels; blank frieze; attic | flat black bars on a flat sheet of glass, no jamb mouldings, sliver of teal lattice above the plinth, loose-looking trim dashes over the piers, no door, small windows are glass quads stuck on the wall | 2, 4, 6, 8, 10, 11 |
| `way/1007090941` | Stone Science, 675; `landmark:named_stone`; **18.0 m built** | main 1,782, detail 3,162, close 0. 7 bays, 1.3 x 0.35 m piers, strip windows, one 1.2 m wide door | squashed top storey, door has no hardware and misses its own footway by 1.8 m, casement bars vanish at night behind the lit panes, plain blank piers | 2, 5, 6, 10 |

### Walls and who can see them (L = drawn length, nb = bays, gap = open ground in front)

| building | edge index: L / nb | gap | treat as |
|---|---|---|---|
| CAS | 4: 59.99 / 20 (725 wing), 6: 25.25 / 8 (705 wing) | street | full close tier |
| CAS | 1: 5.82 / 2, 2: 2.66 / 1, 3: 7.60 / 3, 20: 8.48 / 3 | Marsh Plaza | full close tier |
| CAS | 9: 9.93 / 3, 11: 15.31 / 5, 13: 46.93 / 16, 15: 7.01 / 2, 17: 5.46 / 2 | 21 m or more, rear | ground floor only |
| CAS | 8, 18, 19 | party walls | nothing |
| Hayden | 0: 48.30 / 7, 1: 3.30 pier, 3: 11.40 recess, 5: 28.22 / 4 | street | full close tier |
| Hayden | 18: 19.12 / 3, 19: 32.91 / 5, 11: 18.86 / 3, 13, 16 | rear lot | ground floor only |
| Hayden | 7: 33.35 / 5 (2 m slot for most of its length), 10: 10.88 / 2 (4 m), 8: 21.41 / 3 (16 m yard) | slot or yard | nothing on close |
| Stone | 0: 21.98 / 7 | street | full close tier |
| Stone | 1: 37.57 / 13 | 24 m to CDS | lowest two storeys |
| Stone | 4: 17.34 / 6 | **2 m slot behind Hayden** | nothing; today it gets the full front treatment |
| Stone | 2: 39.32 / 13 | 4 m alley | nothing |

(Hayden indices are after `hayden_notch`. "Rear" ground is open to the player.)

## 2. Work list, in order of what a walker notices

Close triangles add up to 74,985 of the 75,000 allowance. No 25 m cell passes about 18,000 (the
densest is CAS's west corner on the plaza). Do the defects D1 to D8 (section 4) first: they cost
nothing on close and change more than any new piece.

| # | item | tier | close triangles |
|---|---|---|---|
| 1 | CAS arcade openings, 28 street + 9 plaza bays x 460 | close | 17,020 |
| 2 | Six doorways with steps x 900 | mesh + close | 5,400 |
| 3 | CAS upper windows: 74 on rows 1-2 x 150, 74 on rows 3-4 x 70 | mesh + close | 16,280 |
| 4 | Hayden arched bays, 11 x 1,020 | close | 11,220 |
| 5 | Stone Science front 6 x 830; east flank lower storeys 13 x 185 | close | 7,385 |
| 6 | Moulded courses, copings, plinth and frieze panels | close | 2,000 |
| 7 | Edges and feet of the CAS pier strips | close | 560 |
| 8 | Hayden recess (10) and attic (11) windows x 120 | close | 2,520 |
| 9 | Belfry tracery, louvres, gablets | close | 1,500 |
| 10 | Services, lamps, numbers | close | 3,500 |
| 11 | Rear walls, ground floor only | close | 7,600 |

### Item 1. CAS arcade openings (`cas_arcade_recess`)
Opening today, for the 3.0 m bay: 1.41 m wide, sill 0.35, springing 2.50, apex 4.44, 0.45 m deep.
The painted trim ring runs out to half-width 0.84 and apex 4.86. Keep those lines.
- Two-order jamb and arch in `cas_lime`: outer hollow chamfer 0.10 wide x 0.08 deep, inner roll 0.05,
  as one swept profile up the jamb and round 6 segments a side. About 170 triangles.
- Hood mould over the head: 0.10 high, 0.08 proud, on the painted ring's outer edge, from the
  springing up, with a plain block stop at each end (no carved heads). About 85.
- Glazing in the recess, `cas_metal`: frame 0.05 following the arch, centre mullion 0.05, transom at
  the springing and two below, a Y in the head, two opening leaves with a handle. About 190.
- Sloped stone sill with a drip and a chamfered top to each plinth block. About 15.
- The back plane is today the whole band repeated, so a second painted arch shows inside the real
  one. Draw instead a stone inner order and one pointed `glass_dark` pane. The lit quad then has to be
  placed by hand (D8).
Source: arches at ground level only, narrow, one row of plain windows above: READ (batch 2). Pointed
arches with metal casements on this run: READ (SAH, as quoted in the survey). Moulding profile, Y
head and bar layout: ESTIMATE, generic for the style.

### Item 2. Doorways and steps (new code in `tools/closeup/cas_hayden.py`)
**Evidence for the positions.** Five mapped 2.4 m footways end exactly on the wall line (they are in
`public/data/ground.json`, from OpenStreetMap: READ). That a door stands at each: ESTIMATE, strong.

| address | footway end (lng, lat) | s along the wall | bay it meets | build |
|---|---|---|---|---|
| 725, centre | -71.105746, 42.350208 | 30.35 of 59.99 | pier between bays 9 and 10 | **both** arches, 9 and 10, as doorways, one shared landing; main entrance |
| 725, west end | -71.106076, 42.350246 | 2.91 | pier between bays 0 and 1 | bay 1 a doorway, landing stretched west to meet the path |
| 705 | -71.105377, 42.350157 | 1.26 of 25.25 | bay 0 | bay 0 a doorway |
| 685 | -71.104031, 42.350014 | 24.71 of the 28.22 m wing | **exact centre of the last bay (3.50)** | arched stone portal in the lowest storey of that bay |
| 675 | -71.103881, 42.349996 | 9.20 of 21.98 | pier with 7 bays; **exact centre of bay 2 with 6 bays** | see item 5 |

(Bays count from 0 at the west end of each wall. Hayden's hit also supports the 4-bay wing.)
- Steps: "all front entrances on Commonwealth Avenue have stairs" (READ, the Tsai access page, for 685;
  ESTIMATE for the rest). Ground here is flat, so build 2 risers of 0.175 to the 0.35 m sill, tread 0.32,
  granite, on `mesh`. Two risers stay under the collision step height (0.4 m), so they never block.
- Hayden: "arched doorways and windows" (READ, BU Bridge, 15 Oct 1999). Fill the lowest storey of the
  bay (5.95 m clear, y 0 to 4.6) with limestone, one pointed doorway 2.4 wide, springing 2.4, apex 3.7.
  Its size and the single opening are ESTIMATE.
- Each doorway: pair of 0.86 to 0.91 x 2.13 leaves (`cas_metal`, glazed over a 0.25 kick plate), panic
  bar at 0.97 behind the glass, pull, 3 hinges, closer, threshold, transom light to the springing, glazed
  head; plain square handrail 0.90 high each side; one wall lantern each side at 2.5 m (generic).
  Door design: NOT RESOLVED, so generic institutional doors.
- Drop the plinth, sill, mullions and lit quad in these bays.

### Item 3. CAS upper windows (`cas_window_frames`, `cas_walls`)
Storeys 5.2, 8.75, 12.3, 15.85, 19.4. Glass 1.08 x 2.00 m, from 0.83 above each storey line.
- First floor, street and plaza (37 bays): cut a real recess 0.15 deep on `mesh` exactly as the arcade
  does (4 face quads, 4 reveals, the band repeated behind). About 16 triangles a bay, 590 in all, paid
  for by removing the buried tower shaft (D3). Move the lit quads back with it.
- All rows: replace the 0.20 m box frame. Surround 0.117 wide standing 0.06 to 0.08 proud with a chamfered
  inner edge; sill 0.10 thick (now 0.28), sloped, 0.05 proud, with a drip.
- To allow a flat surround the lit quad must come in: pass `out=0.05` to `light_windows` from `cas_walls`
  and keep casement bars at 0.07. Depth precision holds at that spacing to about 500 m.
- Casement on close: frame 0.05, meeting stile 0.05, transom at row 31 (y0 + 1.83), one glazing bar in
  each lower leaf, stay and handle. Rows 3 and 4: frame, stile and transom only.
Source: plain rectangular windows in a tight grid, 4 storeys: READ. Metal casements, originally single-pane
steel from the late 1930s, replaced in phases (begun 2008, final phase 2013) to a design approved as
sensitive to the originals: READ (BU). So thin dark modern sections. Bar layout: ESTIMATE. Replacement
material: NOT RESOLVED.

### Item 4. Hayden bays (`hayden_bays`)
Pitch 6.90 west, 7.06 east. Piers 1.1 x 0.45. Glass 4.74 m wide, mullions at px 42, 64, 86. Spandrels y
4.66-5.66, 8.66-9.66, 12.69-13.78. Springing 15.14, apex 18.40.
- Jambs: two-step moulding on each pier arris (0.08 chamfer, 0.05 roll) from the plinth up and round the
  arch. 225 a bay.
- Steelwork: each of the 4 lights a sub-frame 0.04 inside the 0.08 mullions; one opening leaf a storey
  with a handle. 385 a bay.
- Spandrels: raised metal border 0.05, and real diamond lattice 0.012 thick on the lowest full panel only
  (y 4.66). Teal `#5F8C7B`. 280 a bay.
- **Stone sill 0.90 to 1.12 across each bay, sloped, over the plinth.** It hides D5. Pier feet: a 0.15
  splayed base. 130 a bay.
Source: 7 bays READ; wing of 3 or 4 bays ESTIMATE; 4 glazed levels, teal lattice panels READ. Mouldings ESTIMATE.

### Item 5. Stone Science (`landmark_named_stone`)
- Height: filed 62 ft = 18.9 m (READ); built 18.0. Add `"way/1007090941": 18.9` to `HEIGHT_OVERRIDES`. The
  top storey is 2.2 m today and becomes 3.1; the squat top lights in picture s2/stofront come right.
  The survey table also says "build 19.4" (the old map figure); 18.9 is the filed one.
- Front bays: 7 is only a pitch ESTIMATE. **6 bays (3.66 m)** put the mapped footway on the centre of bay 2.
  Pass `(6, 6)` as `front_bays` to `cas_walls` and set the door to bay 2, not `nb // 2`.
- Per bay: casement sections in `named_sto_casement` `#4A5048`, sloped sills, chamfered pier arrises, a
  splayed pier foot, moulded arch head. Reveals `#A8A090`.
Source: limestone ashlar, metal casements READ; pointed bays READ; counts ESTIMATE.

### Item 6. Horizontal mouldings (`cas_course`, `cas_roof`, `cas_plinth`)
All square boxes today. On close add a profile under and over each: ovolo and fillet under the arcade
course (y 5.15), the CAS frieze course (y 19.4), the Hayden courses (18.5 and 20.0) and all copings; a
chamfer on the plinth top; returns round Hayden's piers. Blank sunk panels 0.03 deep in the Hayden frieze,
one a bay: the real one is carved with names (READ), **keep it blank**. No dentils, no carving: no source.

### Item 7. CAS pier strips
0.42 wide, 0.16 proud, from y 5.52 to 19.4. Chamfer both arrises and give each a sloped foot.

### Item 8. Hayden recess and attic windows
Recess: 2 columns x 5, 1.10 x 1.60 m. Attic: one a bay, 1.40 x 1.50 m. They are `glass_dark` quads 0.03 m in
FRONT of the stone. Add a splayed reveal, frame, stile and sloped sill; the recess ones have no bars at all.
The attic count is READ as about 6 across the main block; 7 are built. Leave it.

### Item 9. The CAS tower belfry
Green louvres as real sloping blades 0.12 deep, moulded opening, gablet copings and a small finial.
Source: two-light opening, louvres, gableted buttresses, corbels READ (batch 2).

### Item 10. Services and small things (all generic, all below 3 m, none over 0.3 m out)
Plain house numbers at the doors (675, 685, 705, 725); paired fire-department inlet by the 725 and 685 doors;
low plinth grilles every third bay (these buildings have a filed basement); two hose taps; intercom and card
reader at each door; downpipes on the REAR only (the front shows none in any source).

### Item 11. Rear walls, ground floor only
Arch glazing bars and sills on 28 CAS bays; jamb moulding and sills on 12 Hayden bays; one guest entrance with a
ramp. That entrance is READ: "in the rear via the parking lot at 240 Bay State Road", ramped. Its exact place is
NOT RESOLVED: put it on Hayden edge 19 (the 32.91 m rear wall) near its east end and say ESTIMATE.

### Main-mesh account (limit about +1,000)
Tower shaft -496; first-floor recesses +590; steps +90; Hayden portal +80; tower buttresses carried down
+80; Hayden ledge +90. Net about +430. Option, only if wanted: the survey says the block behind Hayden's front is a
**15.8 m auditorium box**; today all of it is 24.1 m with 13 invented arched bays. Lowering it (edges 8 to 18)
frees about 670 main and 1,800 detail. Confidence ESTIMATE (survey 8b, row 148). Ask before changing massing.

## 3. Detail pieces to move to close

Area total on `mesh.detail` today 22,896. After this about 4,800, so about 18,000 are freed.

| function | piece | detail now | do |
|---|---|---|---|
| `cas_window_frames` | mullion and transom of 292 windows, 12 each | 3,504 | to close, front and plaza only; the paint shows them beyond |
| `cas_window_frames` | jambs, head, sill, 32 each | 9,344 | keep about 14 each (front faces and sill top) on detail; rest replaced by item 3 |
| `cas_shaft` | frames on the buried tower shaft | 1,520 (included in the rows above and below) | delete with D3 |
| `cas_arcade_recess` | sill, mullion, transom of 73 bays | 1,022 | replaced by item 1; the rear ones to close |
| `hayden_bays` | steel bars, 34 bays x 138 | 4,692 | front 11 bays: keep verticals, front face only (264). Rest to close, or drop in the slots |
| `landmark_hayden` | attic and recess surrounds | 1,172 | keep front faces, about 440 |
| `landmark_named_stone` | strip casements, sills | 2,262 | front to close; **drop edge 4 (1,164 in a 2 m slot)** |
| `named_west_sto_arches` | arch soffits | 880 | keep edge 0 on detail, edge 1 to close, drop edges 2, 3, 4 |

## 4. Defects in what is built now

Append `&hour=13` to a line below, or pass it to `tools/shoot.cjs` as `name='...'`.

- **D1. Arch heads (CAS and Theology).** `_face_toward` (line 9318) reverses the points of a face but not its
  `uvs`. Checked: 14 of 52 textured vertices a bay are wrong, all right of the centre line; reversing `uvs`
  with `pts` gives 0. `chapel_face` (4896) already does it right. `lma_pierced` from `cas_arcade_recess` is
  the only caller that passes uvs, so the fix is safe. A thin black sliver then remains on the left, because
  `k=4` chords cut inside the painted curve: use `k=6` and cut 0.03 m outside the painted line.
  `view=street&lng=-71.105740&lat=42.350175&yaw=-9.1&eye=1.7&pitch=8`
- **D2. Black strip under every arcade sill**, y -0.2 to 0.35, 1.4 m wide: the painted dark arch continues on the
  face below the sill. Draw that piece in `cas_trim`, or run the plinth through.
  `view=street&lng=-71.105742&lat=42.350163&yaw=10.9&eye=1.7&pitch=-22`
- **D3. The square tower is not on its footprint.** `CAS_TOWER` is 5.6 m wide and centred 1.7 m too far west.
  The south-west corner of the outline has a 5.82 m wall (edge 1) with a 2.66 m return (edge 2): a 5.82 m square
  there fits exactly. Its centre is **-71.106089, 42.350341, width 5.82** (ESTIMATE, from the map outline). Today
  the wing's corner comes through the tower's south arch, frames double up, and 312 of the shaft's 496 main and
  972 of its 1,520 detail triangles are inside the building. Move it and start the shaft at the roof: the
  building's own walls already draw the storeys below.
  `view=street&lng=-71.106218&lat=42.350265&yaw=-45&eye=1.7&pitch=10`
- **D4. Floating tower buttresses.** They start at y 20.1 in mid-air with no underside. Carry the two outer ones (west
  face) down with set-offs, or end them on corbels.
  `view=street&lng=-71.106303&lat=42.350220&yaw=-48.8&eye=1.7&pitch=44`
- **D5. Hayden: a 0.18 m sliver of teal lattice** shows above the plinth in every bay (panel y 0.12-1.08, plinth
  top 0.90). Item 4's sill covers it.
  `view=street&lng=-71.104564&lat=42.350049&yaw=-9&eye=1.7&pitch=6`
- **D6. Hayden: short trim dashes above the piers.** The sloped pier caps (y 18.25-18.60) stick out of the flush
  stone, and the 0.20 m course at 18.5 is hidden behind the 0.45 m ledge. Make one continuous sloped ledge.
  `view=street&lng=-71.104602&lat=42.349860&yaw=-15.1&eye=1.7&pitch=28`
- **D7. End piers straddle corners.** At the recess a pier hangs 0.55 m past the corner as a loose fin; the seam pier
  (1.8 m wide) cuts the surround of CAS's last arch. Keep end piers inside the wall's length; make the seam
  pier 1.2 m wide or shift it 0.4 m east.
  `view=street&lng=-71.104456&lat=42.350020&yaw=-37.1&eye=1.7&pitch=12`
  and `view=street&lng=-71.105115&lat=42.350042&yaw=-9.1&eye=1.7&pitch=26`
- **D8. Night, CAS arcade always dark.** The ground floor's schedule comes out "unlit" for the whole building, so only 4
  lit quads exist for 73 bays, although `src/citylights.js` wants the low floors brighter. Where a bay is lit, the
  quad stops at y 1.99, half way up the arch. Use the first floor's plan (`floor=1`) and place the quad with
  `_lit_quad` from the sill to the springing. Same check for Theology.
  `view=street&lng=-71.105730&lat=42.350076&yaw=-9.1&eye=1.7&pitch=20&hour=21`
- **D9. Night, Stone Science panes are blank.** Frame and bars stand 0.08 to 0.10 m proud, behind the lit quad at 0.12.
  Pass `out=0.05`, or stand the bars at 0.16.
  `view=street&lng=-71.103927&lat=42.349854&yaw=-1.1&eye=1.7&pitch=20&hour=21`
- **D10. Low.** CAS's set-back storey is never lit (`cas_upper` makes no lit quads). Hayden's west flank has no wall
  between CAS's roof (20.6) and y 22.2; the parapet hides it from the street.
- **D11. Untraced.** Thin curved shadow lines on the pavement, one per arch, about 1 m out from the CAS front, in
  s2/casfront and s4/nfront but not from 4.5 m away. Detail pieces cast no shadow, so suspect the arch
  soffits on `mesh`. Re-check after D1; if they stay, report to the runtime owner.

Belonging to others: the night wash on CAS (`src/citylights.js` `washes`) is a flat veil 0.8 m in front of the wall. It
greys out the glass, reads as fog from 3 m, and stops dead at the Hayden seam, which is left unlit
(`...lng=-71.105115&lat=42.350042&yaw=-9.1&eye=1.7&pitch=26&hour=21`).

## 5. Unresolved, and the generic treatment to use

- **CAS arch count**: "at least 11, run continues". 20 + 8 is an ESTIMATE. Keep it; the paired doorway handles the
  footway that lands on a pier.
- **All door designs** on the range: generic glazed metal pairs, no lettering, blank panels.
- **Hayden wing, 3 or 4 bays**: keep 4 (the mapped footway hits the last bay's centre exactly).
- **Mouldings, tracery, casement bar layout**: no written description found. Plain chamfer and roll; no foliage,
  heads, shields or figures.
- **Replacement window material**: use the same dark thin section, no claim in comments.
- **Rear guest entrance position, auditorium height and its windows**: see items 11 and the option in section 2.
- **Floodlighting of CAS**: none described; add none. Lanterns at doors are generic.
- **Rooftop plant**: "not resolvable from street level"; leave as built.

## 6. Notes for the builder

- `cas_lime` and `cas_trim` are plain colours beside coursed, textured walls, so piers, plinths and parapets read as
  blank plastic. If the surface shader can draw the same ashlar courses on these two materials, that is worth more than
  any joint geometry. Do not model joints.
- `cas_trim` `#ACA38E` is much browner than the wall `#C8BFAB`. Both come from the survey, but it is one stone: use
  `cas_lime` for new mouldings and keep `cas_trim` for weathered tops and the plinth.
- After moving the tower or changing the height of Stone Science, `npm run collision` must be re-run.
- `tools/shoot.cjs way/1007090939` picks the REAR wall. Use the fixed views above for the street front.

## 7. Sources

- Survey: `refs/survey/landmark-corrections.md` (batch 2 counts), `street-life-and-night.md` (leftover counts),
  `facades.json` row 156, `b5/08b` rows 143, 148, `b5/09` (filed heights), `b5/OPEN-ITEMS.md` (g). In (g) nothing for
  these three buildings is still open except Stone Science: it says "19.4 m built", but the code builds 18.0.
- BU window replacement: https://www.bu.edu/cpo/project/comm-ave-window-replacement and
  https://www.bu.edu/articles/2013/summer-construction-on-the-charles-river-campus/ (READ, through a page summary).
- Tsai access page (stairs at the front, ramp at the rear): https://www.bu.edu/tsai/visit/accessibility/ (READ, same).
- BU Bridge, 15 Oct 1999 ("six-story limestone structure, featuring arched doorways and windows", 1939):
  https://www.bu.edu/bridge/archive/1999/10-15/features8.html (READ, same).
- SAH Archipedia MA-01-WB13 refused automated access; only what the survey already quotes from it is used.
- Door positions: OpenStreetMap footways as baked in `public/data/ground.json`. No image was copied and nothing was
  measured from satellite or 3D views.

## 8. Hayden's front after the published street photograph (added 23 December 2026)

Source: https://www.bu.edu/tsai/files/2025/08/banner-front-BUbus.jpg (opened and looked at; no copy is kept in the
repository). A bus hides the ground up to about the doors' heads, trees hide the west half. LOOK, from west to east:

- Three pointed doorways side by side, bronze-coloured lattice in their heads, each in a flat ring of voussoirs with a
  line round it, between and beside slender buttresses with stepped caps that reach half way up the first tall windows.
- A tall window bay over each doorway, and two more to the right: blue-green steel windows in three lights (narrow,
  wide, narrow) with thin glazing bars, a ventilator in the head of some, pale green lattice panels between the storeys.
- A plain ground storey under a string course. Its windows have the same blue-green steel in three lights, a row of
  small panes at the top; the one left of the doors is at least 2.3 m high and has a second transom low down.
- A plain stretch with a narrow, a wide and a narrow column of windows, then a wing of six tall arched bays.

ESTIMATE in the model: the west half as a mirror of the east, every width off the doors' axis, the sill of the
ground-storey windows (1.45 m), the attic, the back. In the photograph a long flight of steps leads up to the doors;
the game's ground is flat, so there are two risers.

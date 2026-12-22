> Survey notes for the building detail pass, area `morse_cfa_booth`, written 22 December 2026 from public sources, the map and the
> code of that day. Line numbers of tools/make_building_models.py have moved since: search for the function names.
> The rulings in docs/plan-realism-pass.md win over these notes. READ: has a source. LOOK: seen in a photo. ESTIMATE: ours.

# Dossier: morse_cfa_booth (Morse Auditorium, College of Fine Arts and its rear wing, Booth Theatre)

For the builder. Study only: nothing in the repository was changed. Code read at commit 3bb485e.
Pictures: (a scratch file, not in the repository) (`morse`, `cfa`, `booth`, `mix`,
`extra` by day, `night2` at 21:00; each has a `sheet.png`). Dimensions come from the generator's own
constants or the map outlines, never from a picture. Confidence words: READ (a source says it),
ESTIMATE (a reasoned guess), NOT RESOLVED (no source: use the generic treatment in section 5).

Code, all in `tools/make_building_models.py`: helpers `morse_cfa_booth_*` 10885-11065, Morse 11068-11355,
CFA 11358-11585, Booth 11588-11830, their plain colours 2778-2805. The rear wing is a generic building
(`build_volume`, `blk_facade`, `blk_doorway`, 4124-4670), whose code belongs to nobody in this area: change it
from `finish()` only. OPEN-ITEMS (h) 4, 5 and 6 say NOT APPLIED for these buildings. That is out of date:
all three landmarks are built.

## 0. Read this first

**Three decisions for the coordinator, before building**

1. **Which way the Booth glass leans.** The survey says "leaning back 14 degrees" and the model does that. Two
   published descriptions say the opposite: it tilts TOWARD Commonwealth Avenue, "reaching out"
   (e-architect.com; Banker & Tradesman agrees that it is tilted forward). The contract ranks the survey above
   this dossier, so the builder may not simply change it. Recommendation: change it. Item B1 has both routes.
2. **Morse dome size.** The dome first clears the parapet about 39 m north of the wall. On the building's own sidewalk (9.5 m
   away) it cannot be seen, and from the far sidewalk of Comm Ave (52 m) only about its top 0.7 m shows. The radius, 5.6 m,
   is an ESTIMATE; only the 15.8 m apex is applied from the survey. A radius near 8 m would show from about 34 m.
   Recommendation: leave it unless someone finds a source.
3. **Morse north bay count.** Six bays put the door off the axis, and the map says it is on the axis (item M3).
   Six is an ESTIMATE of an earlier wave, not a survey count. Recommendation: seven bays.

**The five things that matter most**

1. The CFA arcade is what makes that building itself, and it is made of plain blocks in front of a blurry
   painted window. It is also dark at night: one bay in twenty has a light (C1 to C4).
2. The Booth glass wall has the wrong lean (decision 1), the wrong panel grid and **no door at all** (B1, B2).
3. Morse's vine is flat paper shapes 1 cm off the wall (M1).
4. Morse's windows are the wall's own colour with six-sided arches, so the marble reads as blank (M2).
5. Lit panes come out pink or blue (Morse, Booth) or in clashing whites and ambers (CFA's lanterns) at night. That is in `src/`, not
   here (section 4, N1).

**What the surface shader will already draw** (worktree `wt/surface`, `src/building-surface.js`; check the
final version). Do not model these again: Morse marble courses (0.406 x 0.84), CFA buff blocks (0.38 x 0.56),
copper seams every 0.42 m (but see M5 for the dome), Booth aluminium panel joints (1.2 x 1.5). UHPC gets none, so its joints need
geometry. The vine gets none.

**Kit.** `tools/closeup/kit.py` is still in progress in worktree `wt/kit`. `K.painted()` returns only textured
walls: on CFA the upper storeys, the side ground storeys and the set-back display glass, and on the wing
everything. **Morse and Booth are plain-coloured**, so build their `K.Wall(a, b)` from `vols[0].rings` and put
windows on it with `K.opening()`, or call your module from inside the landmark functions, which this area owns.

**Looking.** Prefix every camera line below with `?view=street&`. `tools/shoot.cjs` waits 6 s at most, and once
caught CFA's east side with its near window frames not drawn yet. Three repeats from the same spot drew all of
them. If a piece looks missing, shoot again before you call it a bug.

## 1. Buildings (4 of 4)

| id | building | type | what it has now | what most breaks it up close | items |
|---|---|---|---|---|---|
| `way/337210330` | Morse Auditorium, 602 Comm Ave at Blandford St | `landmark:morse`, walls 12.0 m, dome apex 15.8 m | main 5,685, detail 4,646, close 0. Three levels of real recesses (0.32 m), 72 openings, marble cornice, copper dome on a drum, vine on the main mesh | paper vine, polygon arches, blank marble, off-centre door without steps, lamp or handle | M1-M7 |
| `way/29680728` | College of Fine Arts, 855 Comm Ave | `landmark:cfa`, 24.7 m, five storeys | main 2,510, detail 13,163, close 0. 20-bay arcade set back 0.5 m, 10 lanterns, painted studio windows with 3D frames, pier strips | plain arches and capitals, blurry display glass, a dark box for a door, dark at night, painted lancets on the sides | C1-C10 |
| `way/29580360` | rear wing of 855, no name or number | generic brick, 15.8 m, 4 levels, use "office" | main 124, detail 1,430, close 0. Flat painted windows, stone sills, one door with a canopy | window sills run across the door leaves; everything else is flat paint | W1-W5 |
| `way/825285416` | Joan & Edgar Booth Theatre, 820 Comm Ave | `landmark:booth`, 17.4 m, four storeys | main 798, detail 10,756, close 0. Leaning glass wall in a frame, ribbed head band, diagonal stripes at the north corners, 132 louvred windows on the south | wrong lean, no door on any side, 67 m of blank grey on the west, 132 identical windows on the south | B1-B8 |

### Walls and who can see them (metres)

| building | wall: length | open ground in front | treat as |
|---|---|---|---|
| Morse | N 21.4 (Comm Ave), E 31.2 (Blandford) | street | full |
| Morse | W 31.2 | 12 m walk to the CILSE building | full on the ground storey, cheaper above |
| Morse | S 20.8 | party wall with `way/836247399` | nothing |
| CFA | S front 72.6 (Comm Ave) | street | full |
| CFA | E 34.5 | open | full on the ground storey |
| CFA | W 33.7 | alley 4.6 to 9.6 m to the CGS building | ground storey only |
| CFA | N 71.1 | against the wing to 15.8 m; upper storeys show above it | nothing on close (seen only from far off) |
| Wing | N 87.5 (faces a road), W 18.8 | open | full on N, ground storey on W |
| Wing | E 3.5 and the rest | sliver and party walls | nothing |
| Booth | N 36.5 (plaza) | open | full |
| Booth | W 67.1, S 99.4 (Dummer St), E end 17.7 | open | ground storey first |
| Booth | N-facing court 62.8, E court wall 49.5 | 6 to 8.6 m slots to 808, open at one end | base and coping only |

## 2. Work list, in the order a walking player notices it

Close triangles add up to the 65,000 allowance: Morse 21,500, CFA 26,500, Booth 12,500, wing 4,500. Morse stands
in one or two 25 m cells (at most 21,500) and CFA's front spreads over three, so no cell comes near 40,000.
Pieces moved from detail to close are counted in these figures.

| rank | item | tier | close triangles |
|---|---|---|---|
| 1 | C1 Tudor arches, 20 | close | 4,000 |
| 2 | B1 glass wall: lean, panel grid, foot channel | mesh + close | 1,800 |
| 3 | B2 lobby doors | mesh + close | 1,400 |
| 4 | M1 vine | mesh + detail + close | 6,200 |
| 5 | C3 display glazing | mesh + close | 2,600 |
| 6 | C4 centre entrance | close | 1,000 |
| 7 | M2 round-headed windows, 71 or 74 | mesh + close | 9,700 |
| 8 | M3 entrance on the axis, with steps | mesh + close | 1,100 |
| 9 | C2 piers, bases, capitals | close | 2,200 |
| 10 | C5 lanterns, 10 | detail + close | 2,000 |
| 11 | B3 UHPC scrim panels | main + close | 1,500 |
| 12 | C6 front studio windows, 80 | close | 6,000 |
| 13 | C7 side ground windows | close | 2,000 |
| 14 | B5 west wall: doors, base, services | close | 1,100 |
| 15 | B4 aluminium seams and diagonal laps | mesh + close | 1,300 |
| 16 | W1 entrance 700, W2 ground windows 1,700, W3 first floor 1,080 | close | 3,480 |
| 17 | B6 south windows on two floors, 66 | close | 3,300 |
| 18 | M4 mouldings | close | 2,600 |
| 19 | C8 rosettes and shields 1,300, string course and coping 1,400 | close | 2,700 |
| 20 | C9 side studio windows | close | 2,500 |
| 21 | B7 south boards 900, south doors 500 | close | 1,400 |
| 22 | B8 coping and base | close | 500 |
| 23 | services: M6 900, C10 700, W5 400 | close | 2,000 |
| 24 | W4 west wall 300, W5 cornice and coping 320 | close | 620 |
| 25 | M7 roof edge and flashing | close | 300 |
| 26 | M5 dome seams | **detail**, 400 | 0 |
| 27 | reserve: Morse 700, CFA 800, Booth 200 | close | 1,700 |

### Morse Auditorium (21,500)

READ: Clarence H. Blackall, 1906, built as a temple; salvaged white marble left over from the Harvard Medical School
project; a domed composition mixing Middle Eastern, Byzantine and Egyptian styles; much of the marble is covered in
vine; green copper dome (survey b5/08a row 102; Wikipedia, BU and SAH through search summaries). Portico, window
pattern and entrance design: NOT RESOLVED. Keep the present openings and add no columns or symbols.
Colours: marble `#D8D5CC`, vine `#4E6B3C`, copper `#6F8F7A` (ESTIMATE).

**M1. Vine** (`morse_cfa_booth_morse_blob` and the vine loop in `morse_wall`). Heavy vine is READ; where it grows
is ESTIMATE, so keep the present placement (`MORSE_VINE`, piers and the strips between levels).
- Under-layer, main mesh: keep the shapes, fewer of them (about 900 triangles, down from 2,569), so the green
  still reads from far off. Break the repeated cross shapes: no strip arm the same length on both sides of a pier.
- Rim, detail tier: about 600 triangles that give the under-layer a thickness of 0.05 to 0.10 with a soft edge.
- Leaves, close tier: 6,200. One leaf is a diamond folded on its midrib, 2 triangles, 0.12 to 0.18 long,
  hanging point down, tilted 20 to 50 degrees out, standing 0.05 to 0.25 proud. About 14 leaves to a clump, 220
  clumps, 70% of them below 5 m and most of them on the rims, where the outline shows.
- Stems, inside the same figure: 2 or 3 brown stems 0.03 to 0.05 thick from the ground to 2.5 m on each pier.
- Colours: `#4E6B3C` and `morse_vine_dk`, plus one lighter green, mixed by leaf. Never closer than 0.10 to a
  window's architrave, and none on the door bay. Below 2.2 m nothing beyond 0.3 from the wall.

**M2. Round-headed windows** (`morse_wall`, `MORSE_WINDOWS`).

| level | width | sill to crown | triangles each |
|---|---|---|---|
| ground | 1.24 | 0.90 to 3.77 | 190 |
| second | 1.10 | 5.35 to 7.50 | 130 to 140 |
| third | 1.00 | 8.45 to 10.40 | 75 to 80 |

- Raise the head from 6 to 12 segments in `morse_cfa_booth_round` (wall, soffit and glass follow). About 1,300 more
  on the main mesh, less than what the vine gives back.
- Architrave as two steps: 0.05 wide x 0.06 proud next to the opening, then 0.10 x 0.10 with a rolled inner edge
  (`K.arch(kind="round", orders=..., legs=...)`). Today it is one flat strip 0.15 x 0.09 in the wall's colour.
- Keystone wedge 0.18 to 0.26 wide, 0.14 proud. Sill 0.12 high, 0.10 proud, sloped, with a drip and two end blocks.
- In the recess: a frame 0.06 round the opening, one mullion, a transom at the springing and one lower bar, all at
  least 0.05 in front of the lit plane. Frame colour stays `morse_frame`.
- Lit plane (generator, no cost): one quad a window instead of two, at -R + 0.01. Today the body and the fanlight are
  two quads, so they take two colours, and they stand at -R + 0.07 in front of bars that end at -R + 0.06. The
  corners of one tall quad are hidden by the marble round the arch.

**M3. Entrance** (`morse_openings`, `MORSE_DOOR`). READ from the map: a path tagged as steps (`paths[647]` in
`public/data/ground.json`, 2.4 wide, 6.7 long) runs from the sidewalk footway and ends on the exact middle of the north
wall, 11.0 of 21.4 m (lng -71.100891, lat 42.349055). The game already paints it. The door stands half a bay beside it.
- Seven bays on the north wall only (2.71 m each, ESTIMATE), with the door in the middle one. The middle bay may be
  wider (3.4) and the others 2.6. East and west keep nine.
- Steps on the main mesh, about 60 triangles: 3 risers of 0.15, treads 0.32, 2.4 wide, with a landing 1.2 deep
  (`K.steps(mesh, ...)`). The number of risers is NOT RESOLVED. They stay in front of the wall and off the sidewalk,
  which is 9 m away. Move the door floor up to 0.45 and keep its crown under the string course at 4.45.
- Close, 1,100: a pair of panelled leaves 0.90 x 2.40 (not glazed: NOT RESOLVED, so plain), frame, meeting stile,
  threshold, pulls, hinges, kick plates; a fanlight with 5 rays; the architrave one step deeper than a window's
  (0.20 wide, 0.14 proud); a handrail each side of the steps, on the main mesh or detail because it stands free;
  one plain lantern each side at 2.4 m, with a `K.glow` quad. The door is black at night today.

**M4. Mouldings** (2,600, over about 84 m of wall). Water table on the 0.62 base, string profiles at 4.55 and
7.95 (`MORSE_LINES`), an ogee and a drip under the cornice (10.95 to 11.45, 0.42 out), a coping with a joint every
1.2 m. The string courses must stop at the vine or stand in front of it: today the two are 1 cm apart.

**M5. Dome seams** (`landmark_morse`, dome part). On the detail tier (about 400 triangles), because the dome is only
seen from beyond 39 m or from above. Pay for it with M2's moves. 40 standing seams 0.03 wide x 0.04 high from the drum
to a ring 0.5 m below the apex, in `morse_copper_dk`, in place of the 10 ribs. The green copper is READ; the seams and their
pitch (0.88 m at the foot) are ESTIMATE. The surface shader also draws seams on `morse_copper`, every 0.42 m, but its
parallel lines cannot run together at the top of a dome. Look at the merged shader first: if the two clash, ask its owner
to switch the drawn seams off for `morse_copper`. A plain finial cap 0.4 across is generic; no symbol.

**M6. Services** (900): two copper downspouts on the east wall and two on the west, one sprinkler connection and one
hose bib on the east wall, two wall packs on the west walk, a camera by the door. All generic.

**M7. Roof edge** (300): flashing at the foot of the drum and behind the parapet.

### College of Fine Arts (26,500)

READ: Admiral Building, 1919, Arthur Bowditch, for an auto dealer; "industrialized English Perpendicular Gothic";
Tudor-arch display arcade reopened in 2020; carved rosettes and shields, capitals with mechanics and drivers, copper
lanterns, very large studio windows (survey b5/08b row 180; SAH). The 2020 work replaced a concrete street front
with arched windows, has a "center entrance" with an alcove and a ramp on the east side (BU CPO project page).
Passers-by can see into the gallery (BU CFA). Colours: buff `#BFAE92`, trim `#DCD3BF`, lanterns `#5E7F6E` (ESTIMATE).
**The capitals stay abstract: no figures, faces or tools.**

Sizes: 20 bays of 3.63 m; piers 0.72 wide; openings 2.91 wide; springing 3.15; rise 1.00; storey line 4.8; upper
storeys about 5.0 high; painted studio glass 2.04 x 2.66.

**C1. Arches** (`morse_cfa_booth_cfa_arcade`), 20 x 200 = 4,000.
- `K.arch(kind="tudor", rise=1.0, orders=[(0.10, 0.07), (0.14, 0.12)], legs=0, hood="morse_cfa_trim")`, in
  `morse_cfa_trim`. It must cover the flat ring now on the main mesh (0.22 wide, 0.06 proud).
- The ring and label mould reach 0.33 from each opening, 0.66 of the 0.72 pier. End neighbouring moulds on one plain
  block stop 0.16 wide, just above the capital. This also cures the pinched feet of the arch rings.
- A sunk spandrel panel each side of the apex, 0.02 deep, with a plain edge.

**C2. Piers and capitals**, 21 piers x about 105 = 2,200.
- Shaft: chamfer both front edges 0.05. Base: 0.42 plinth, then a torus and a hollow up to 0.60.
- Capital between 2.81 and 3.15: necking bead, a bell of plain upright leaves or bevelled blocks, a moulded slab on
  top. `K.pilaster(cap=..., order="leaf")` has such a bell ("no carving"); keep today's outline (0.92 wide, 0.22 proud).

**C3. Display glazing**, 2,600.
- Replace the painted `B_ORD_SHOW` wall at -0.5 with a plain plate whose material name contains "glass", so the glass
  shader gives it a room behind. A neutral dark glass; no painted mullions left to disagree with the real ones.
- Steel frames in each bay: frame 0.06, two mullions, a transom at 3.05, two more bars in the head following the arch, a
  bronze bulkhead 0.30 high with a sloped sill. About 130 a bay. Mullion positions are ESTIMATE.
- Light: see defect D8. One `lit_neutral` quad a bay, behind the bars, from 16.5 to about 23.

**C4. Centre entrance**, 1,000 (`i == nb // 2`). READ: centre entrance, alcove. Keep the present bay: the count is
even, so there is no exact middle bay, and nothing resolves which one it is.
- A glazed pair in a steel frame, leaves 0.91 x 2.30, with pulls, push bars, kick plates, closers, threshold and a
  transom; side lights to the piers. The alcove cannot go deeper than the 0.5 recess without cutting the wall behind it,
  so give it a darker floor plate and a downlight. The present door is a dark box in front of painted mullions.

**C5. Lanterns** (`morse_cfa_booth_lantern`, 10 on the odd piers), 10 x 200 = 2,000. READ: copper lanterns. Form,
number and spacing: NOT RESOLVED. Keep today's size (2.15 to 2.75 high, 0.52 out), because it stands above 2.2 m.
- Slimmer square posts (0.03, today 0.05), a glazing bar across each pane, a pyramid cap with a bead and a small finial, a drip tray, and
  a scrolled bracket of three pieces with a wall plate. On detail leave the plain box and cap, about 20 each.
- At night the lit quads hide the posts, because they stand just outside the glass and are rounded to 5 cm (N2). Bring the
  glass in by 0.05 and light it from 0.05 behind the posts' faces. All three faces of one lantern: the same colour (N1).

**C6. Front studio windows**, 80 windows, 6,000: second storey 20 x 120, third 20 x 90, upper two 40 x 45.
- `K.window(kind="steel_sash")` on the painted rectangles, `morse_cfa_steel`, 3 x 2 lights with a vent in the middle bottom
  light on some. Moulded sill and a square label hood with short returns, in trim. Vary by window: vents ajar on about
  1 in 6, plain blinds at two heights. The room must stay visible.

**C7. Side ground windows** (B_HOTEL_BASE bays), 2,000: 9 or 10 bays on each side, painted arches with no geometry.
- Round-arch surround, sill and steel bars on the painted rectangle, about 105 each on the east; 70 on the west alley.
  The painted mullion stops short of the head: carry the real one up to it.
- East side: a steel service door with a ramp is READ as "east-elevation ramp", but its place is NOT RESOLVED. Do not
  build the ramp. One plain steel door near the rear of the east wall is generic and allowed.

**C8. Rosettes, shields, courses**, 2,700. Rosettes (19, over the inner piers, 4.02 to 4.36): eight plain petals round
a button, 40 each. Shields (19, under the top course): a bevelled border and a sunk plain field, 28 each; no device on them.
String course at 4.75 to 5.12: ogee, fascia, drip. Coping with joints every 1.2 m.

**C9. Side studio windows**, 2,500: east second and third storeys 45 each, everything above and on the west 25.

**C10. Services and north side**, 700: downspouts at the four corners, a sprinkler connection and a bell on the east
wall, wall packs over the alley, an intercom at the entrance. The painted windows of the north wall above the wing need
no geometry: they are only seen from below and far off.

### Booth Theatre (12,500)

READ: Elkus Manfredi, 2017, four storeys; 42 ft (12.8 m) north glass wall; UHPC scrim round the north face folding onto
east and west, coloured to suit 808 next door; aluminium in three shifting finishes, set diagonally at the north corners
of east and west; Ipe with louvred windows on Dummer Street; very few windows elsewhere (survey b5/08b row 175;
Architect's Newspaper and e-architect.com through search). READ, e-architect: the glass wall is 112 x 40 ft
(34.1 x 12.2 m) of panels 7 x 14 ft (2.13 x 4.27 m), 3 and 4 ply, joined with structural sealant; the UHPC is
83 panels of the same 7 x 14 ft, very thin, held off the slab edge on steel outriggers.
Colours: UHPC `#CBB89A`, glass `#45555C`, aluminium `#8A8F93` shifting to `#A89A86` and `#76838C`.

**B1. The glass wall** (`morse_cfa_booth_booth_lobby`), 1,800 on close.
- *If decision 1 is "forward"*: change `og(y)` from `-FD - max(0, y) * tl` to `-FD - (yt - max(0, y)) * tl`, so the top is
  0.90 behind the frame and the foot 4.09, and the normal `gn` from `dir(W, 0, tl, 1)` to `dir(W, 0, -tl, 1)`. Cheeks,
  soffit, mullions and lit quads already follow `og`. Then:
  - Lay a paving strip 33.9 x 4.1 m under the overhang if the ground there is not already the plaza's colour.
  - **Let the player in.** `ctx.record` is given a pulled-back ring, but one volume as tall as the building is not
    written to the manifest (`massing_entries` returns None), so the player hits an invisible wall at the outline.
    Record two volumes: the pulled-back ring from 0 to 12.8 and the full ring from 12.8 to the top. Then run
    `npm run collision` and walk up to the glass.
- *If "back"*: leave `og`, and do the rest.
- Panels: `BOOTH_MULLION` 1.6 becomes 2.13: 16 across, 3 rows of 4.27 (the source's "17 panels" does not fit a full
  grid; 16 x 3 is ESTIMATE). READ: sealant joints, not capped mullions. So replace the 0.08 x 0.14 mullions with flat
  dark joints 0.02 wide, 0.01 in front of the glass. What holds the glass up inside is NOT RESOLVED: leave it out.
- A steel channel 0.10 high at the foot, a shadow gap 0.05 at the cheeks and head, stainless patch plates at the corners
  of the panels up to the first row.

**B2. Lobby doors**, 1,400. There is no door on any side of this building. Positions: NOT RESOLVED. Generic: two
glazed pairs side by side, upright (not leaning), in a plain metal box frame 4.3 wide x 2.6 high x 0.5 deep that comes out
of the glass wall, two panels in from its west end, nearest the walk along the plaza. The box is an object: main mesh, about
60 triangles. On close: leaves, frames, pulls, push bars, closers, threshold, two downlights with `glow`.
No lettering (an inscription over a door inside the theatre is READ; it is indoors).

**B3. UHPC scrim**, 1,500. Head band 12.8 to 17.4 is about one 14 ft panel high.
- The vertical ribs every 0.6 m (`BOOTH_SCRIM`) have **no source**. Replace them with 17 flat panels 2.13 x 4.27, 0.04
  thick, open joints 0.02 and a dark gap 0.15 behind, on short steel stubs seen in the gap. The jambs: panels 1.3 wide x
  4.27 high with the same joints. The 3.0 m returns on east and west the same.
- The panel's surface pattern: NOT RESOLVED. Leave it smooth.

**B4. Aluminium**, 1,300. One backing plate behind the diagonal stripes on the main mesh cures the cracks (D3). On
close: stripe laps 0.02 proud with a shadow edge, seam lines at the panel joints, and the three finishes varied panel by
panel within a narrow range. Which tone goes where: NOT RESOLVED.

**B5. West wall**, 1,100, 67 m of plain grey today. A concrete base 0.45, a coping line, two steel exit doors with wall
packs, one plain roll-up door 3.6 x 4.2, louvres 2.4 x 1.2 beside it, a sprinkler connection, a gas or electric cabinet.
The production shops are READ (BU CPO: scenery and costume shops, a surface lot); every position is generic. Keep the wall
mostly blank: very few windows is READ.

**B6. South windows, lower two floors**, 66 x 50 = 3,300 (`morse_cfa_booth_booth_ipe`). Louvred windows in Ipe are READ;
132 of them in a perfect grid is not (3.0 m bays are ESTIMATE). Set the glass back 0.10 in an Ipe-lined reveal, a slim
metal frame, 7 real louvre blades tilted 30 degrees on two side rails. Vary by window: blade angle (3 settings), one
bay in five with its louvres folded to one side. Leave the upper two floors' slats on detail as they are.

**B7. South boards and doors**, 1,400. Boards 0.14 wide (the shader draws them), plain battens at the window bays, a dark base 0.30, a metal
drip at each floor. **Agree the board direction with the surface shader first** (N4). Weathering: slightly greyer near the
ground (READ: the finish is meant to weather). Two plain steel doors in the ground floor, replacing a window each.

**B8. Coping and base**, 500: a thin metal coping with joints on all outer walls, a plain base on the two court walls.

### Rear wing of 855 (4,500)

Nothing is known about it except its outline and that it stands behind 855 (survey row 181; height derived, ESTIMATE).
Everything here is the generic brick treatment.

- **W1. Entrance, 700.** Fix D9 first: clear the painted window pair behind the door (`K.clear_box` for the stone, and move
  the door to a pier with `Storey.piers()` if there is a pier wide enough; otherwise cover the bay with a brick panel). Then a
  steel and glass pair, canopy edge, lamp, intercom, threshold.
- **W2. Ground windows, 1,700** and **W3. First floor, 1,080** on the north wall: `K.window(kind="steel_sash")` or
  `"hung"`, whichever the painted bars show, with sills and flat heads, `far=mesh.detail`. Upper floors keep what they have.
- **W4. West wall, 300**: sills and frames on the ground storey.
- **W5. Services and top, 720**: four downspouts, an electric meter, two dryer vents, a hose bib, a wall pack; an ogee under the
  cornice box and coping joints.

## 3. What to move from `mesh.detail` to `mesh.close`

Detail today: Morse 4,646, CFA 13,163, Booth 10,756, wing 1,430: **29,995 together, and that is the ceiling**.

| function | piece | rough count | leave behind on detail |
|---|---|---|---|
| `morse_cfa_booth_morse_wall` | keystones and the arch rings' back edges (`morse_marble_dk`) | 1,296 | nothing |
| same | glazing bars and door bars (`morse_frame`) | 872 | nothing |
| same | sills | 710 | a 4-triangle copy each, 284 |
| `morse_cfa_booth_cfa_frames` | steel bars and frames (`morse_cfa_steel`), 156 windows | 6,050 | nothing: the painted bars show |
| same | hood returns and sill undersides (`morse_cfa_trim`) | 2,000 | the hood's and sill's front faces |
| `morse_cfa_booth_lantern` | posts and bracket | 600 | box and cap, 20 each |
| `morse_cfa_booth_booth_ipe` | louvre slats of the lower two floors | 2,772 | one dark plate a window, 132 |
| same | board lines (`morse_booth_ipe_dk`) | 1,656 | nothing |
| `landmark_booth` | aluminium panel joints (`morse_booth_alu_cool`) | 252 | nothing, the shader draws joints |
| `blk_windows` on the wing | stone sills and lintels of two storeys | 600 | the kit's `far` copies, about 300 |

New on detail: vine rim 600, dome seams 400, scrim joints 150. Expected total about 15,500, well under the ceiling.
Main mesh: vine -1,670, rounder arches +1,300, Morse steps +60, Booth door box +60, scrim panels in place of ribs about even.

## 4. Defects in what is built now

| # | defect | camera line |
|---|---|---|
| D1 | Booth glass leans back; the sources say forward (decision 1). No door on the north face | `lng=-71.112330&lat=42.350540&yaw=170&eye=1.7&pitch=14`, close: `lng=-71.112370&lat=42.350390&yaw=170&eye=1.7&pitch=20` |
| D2 | Booth: the recorded pulled-back ring never reaches the manifest, so collision uses the full outline | read in the code: `landmark_booth`, `massing_entries` |
| D3 | Booth diagonal stripes: cracks of bright pixels where stripes meet the aluminium and the UHPC (edges without shared corners) | `lng=-71.112090&lat=42.350440&yaw=130&eye=1.7&pitch=18` |
| D4 | Booth west wall: 67 x 17 m with no door, base, coping or service | `lng=-71.112950&lat=42.350040&yaw=-100&eye=1.7&pitch=14` |
| D5 | Booth south: 132 identical windows, glass in front of the wall (0.03 proud), no door | `lng=-71.112150&lat=42.349600&yaw=-10&eye=1.7&pitch=14` |
| D6 | Morse vine: flat cut-outs without thickness, repeated crosses, 1 cm from the string course | `lng=-71.100764&lat=42.348895&yaw=80.1&eye=1.7&pitch=6`, along the wall: `lng=-71.100744&lat=42.349021&yaw=150.8&eye=1.7&pitch=12` |
| D7 | Morse door half a bay off the mapped steps; flat leaves; no steps, lamp or handle; black at night. Windows two-toned, lit panes in front of their bars | day `lng=-71.100830&lat=42.349340&yaw=170&eye=1.7&pitch=10`, night `lng=-71.100860&lat=42.349200&yaw=170&eye=1.7&pitch=12&hour=21` |
| D8 | CFA arcade dark at night: `light_windows` gives floor 0 one lit bay (the "stair" bay) out of 20. Call `K.glow` or `morse_cfa_booth_lit_plate` for each bay instead | `lng=-71.113937&lat=42.351016&yaw=-9.4&eye=1.7&pitch=16&hour=21`, close: `lng=-71.113880&lat=42.351105&yaw=20&eye=1.7&pitch=8&hour=21` |
| D9 | Wing entrance: sills and surrounds of the painted windows cross in front of the door leaves | `lng=-71.113820&lat=42.351674&yaw=144.5&eye=1.7&pitch=6` |
| D10 | CFA arcade by day: blurry painted glass, a dark box for a door in front of painted mullions, arch rings pinched at the capital | `lng=-71.113915&lat=42.351114&yaw=-9.4&eye=1.7&pitch=6`, along the wall: `lng=-71.113522&lat=42.351073&yaw=61.3&eye=1.7&pitch=12` |
| D11 | CFA upper wall: the painted stone looks pink beside the greener plain pier strips. Match `morse_cfa_buff` to the tinted wall, or draw the strips textured | `lng=-71.113915&lat=42.351080&yaw=-9.4&eye=9&pitch=0` |
| D12 | CFA east ground storey: painted arches only, the mullion stops below the head, blocks far too big (the shader should cure the blocks) | `lng=-71.113370&lat=42.351130&yaw=50&eye=1.7&pitch=10` |
| D13 | Morse dome hidden by the parapet from its own side of the street, and only its tip shows from the far sidewalk (decision 2) | street: `lng=-71.100830&lat=42.349340&yaw=170&eye=1.7&pitch=10`, from above: `lng=-71.100870&lat=42.349140&yaw=170&eye=19&pitch=-12` |

Not defects: a brown beam, a post and pale dashes near the Booth in two early pictures. Those cameras stood inside other
buildings.

### Not yours, but it shows here

- **N1. Night colours** (`src/citylights-windows.js`). `lit_warm` and `lit_soft` are treated as homes: 5% become pink, blue
  or purple LED rooms, and about 44% are dropped at random. Seen on Morse (a pink window) and Booth (pink and blue panes);
  the faces of one CFA lantern take different colours. Two cures: a `WINDOWS.looks` entry in `src/citylights.js` for
  `way/337210330`, `way/29680728` and `way/825285416`, by the owner of `src/`; or, in this area's own code, use
  `lit_neutral` for these panes. A lamp class that is always lit and never recoloured would cure lanterns everywhere.
- **N2. Lit planes and thin bars.** `write_lit_bin` rounds x and z to 5 cm. Keep every bar at least 0.05 in front of its lit plane.
- **N3.** `blk_facade` puts window sills across a generic entrance (D9). Other generic buildings may share it.
- **N4.** By its settings (`wood`: joints every 0.14 m along the wall, none up it) the surface shader draws vertical boards
  on `morse_booth_ipe`, while the model draws horizontal lines every 0.45 m. Not looked at on screen. The real direction is
  NOT RESOLVED. Remove the modelled lines (section 3) and let the shader decide.

## 5. What stays unresolved, and what to do instead

| building | NOT RESOLVED | do this |
|---|---|---|
| Morse | portico, columns, carving, door design, window pattern, number of steps, dome radius and seams | present openings, plain marble mouldings, plain panelled door, 3 steps, no columns, no symbols, no letters |
| CFA | capital figures, lantern form and positions, which bay is the entrance, place of the east ramp, side elevations, mullion pattern | abstract leaf or block capitals, today's lanterns with real parts, today's entrance bay, no ramp, painted side bays with real frames |
| Booth | door positions on every side, scrim surface, loading doors, louvre form, board direction, which finish goes where, number of south windows | plain glazed box entrance, smooth panels, generic steel and roll-up doors, present window grid varied by window |
| Wing | everything: style, windows, entrance, use | the generic brick treatment, and no comment that calls it surveyed |

Say ESTIMATE in code comments for every size marked so above.

### Sources used

Survey: `refs/survey/b5/08a` row 102, `08b` rows 175, 180, 181, `OPEN-ITEMS.md` (h). Map: `public/data/ground.json`
(OpenStreetMap). Web, read as pages or as search summaries, no pictures copied: e-architect.com (Booth), Banker &
Tradesman (Booth), Architect's Newspaper (Booth, summary only: the page refused access), BU CPO project pages (CFA front, Booth),
BU CFA history, Bostonia, WBUR (CFA capitals), SAH Archipedia (Morse, CFA, summary only), Wikipedia (Morse).

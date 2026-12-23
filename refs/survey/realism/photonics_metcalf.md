> Survey notes for the building detail pass, area `photonics_metcalf`, written 22 December 2026 from public sources, the map and the
> code of that day. Line numbers of tools/make_building_models.py have moved since: search for the function names.
> The rulings in docs/plan-realism-pass.md win over these notes. READ: has a source. LOOK: seen in a photo. ESTIMATE: ours.

# Dossier: area "photonics_metcalf" (3 buildings, close-tier allowance 55,000 triangles)

Code read at commit e85160c. Pictures: (a scratch file, not in the repository) (a, b, c by day, n at 21:00, crops.png).
Confidence words: **READ** (a published text, drawing or OSM says it), **LOOK** (seen in a published photo; for looking only, never measured on Google, never copied),
**ESTIMATE** (mine), **NOT RESOLVED**. Every size is an ESTIMATE unless it says otherwise.
Never model: the letters on Photonics' south wall and entrance, the letters on Metcalf's front, the red plaza signs, any BU mark. A plain lit band or blank panel only.

**One decision for the lead first.** The survey's own source describes a different Photonics Center from the one in the game (section 4, D-P1). Item P1 rebuilds its massing.
If that is refused, P2 to P6, P9, P10 and P13 still work on today's shape; P7, P8, P11 and P12 do not (put their 12,500 into today's upper windows and caps instead).

## 1. The buildings

| id | name, address | type | has now | what most breaks the illusion up close | items |
|---|---|---|---|---|---|
| `way/29581513` | Photonics Center, 8 St Mary's St | `landmark_photonics`, lab block 82.9 x 25.9 to 33.4 m, 49.5 m | 602 mesh, 19,390 detail, 0 close, 3,296 lit. Three-storey base, NINE identical storeys over it, four corner towers with plain caps, one recessed entrance with canopy and lit band | Twelve storeys of the same triple window on every wall; no Babbitt St entrance and no loading dock (only windows on an 83 m service road); black slab for a canopy; double sills | P1 to P13, D-P1 to D-P5 |
| `way/29638497` | Metcalf Science Center, 590 Commonwealth Ave | `landmark_metcalf`, converted 1910s loft, 18.3 m, 5 storeys | 648 mesh, 12,680 detail, 0 close, 548 lit. Three masses with different bays and parapets, open "atrium" slot with 3 green pipes, HVAC box | The atrium is a hole: free-standing mullions, no glass, sky over it, a mullion in front of the doors. Cream lintels, belt course and granite base that the real front does not have | M1 to M8, D-M1 to D-M4 |
| `way/29630569` | Physics and Biology Research (PRB), 3-5 Cummington Mall | `landmark_named_physbio`, lab block 72 x 26 to 30 m, 5 levels | 142 mesh, 3,340 detail, 0 close, 1,016 lit. Punched triple windows over a 73 m glazed ground floor, two doors, slatted roof screen | One unbroken lobby 73 m long on a back street; at night it turns into blank white rectangles; doors dark on dark; the observatory dome (its one known feature) is missing | R1 to R6, D-R1 to D-R3 |

Area now: mesh 1,392, detail **35,410 (the area's detail total may not rise above this)**, close 0. After this list: mesh about 2,600, detail about 18,800, close 55,000.
OPEN-ITEMS (h)1 and (h)3 say NOT APPLIED; both ARE built. "Explosions" (e)1 is built too (`src/props-art.js`).

Score today (0 / 1 / 2: windows, entrances, wall, top, services, sides, itself, night): Photonics 1 1 1 1 0 0 0 1. Metcalf 1 0 0 1 0 1 1 1. PRB 1 0 1 0 0 1 0 0.

### Frame to work in (local east, north; edges run counter-clockwise, outside on the right; wall faces stand `wall_out` = 0.3 m outside)

| wall | from, length | u runs | what is in front |
|---|---|---|---|
| Photonics 0, Babbitt St (north) | (157.38, -82.09), 82.9 | EAST to WEST | service road 4 m wide, centre 4.0 to 4.8 m out, NO footway: a player walks at the wall |
| Photonics 1, St Mary's St (west) | (75.43, -69.45), 25.9 | NORTH to SOUTH | footway centre 5.7 m out |
| Photonics 2, Turnpike side (south) | (71.45, -95.03), 82.5 | WEST to EAST | walkable ground, motorway 12.4 m out |
| Photonics 3 (east) | (151.53, -114.94), 33.4 | south to north | 1.2 m gap to `way/1189269258` (15.8 m high). Only what is above 15 m shows: nothing on close |
| Metcalf 0 (east) | (648.86, -188.28), 33.8 | south to north | `way/29802915` (10.8 m) 6 to 12 m off |
| Metcalf 1 | (639.28, -155.88), 3.9 | | jog |
| Metcalf 2, plaza / Comm Ave (north) | (639.86, -151.99), 74.2 | EAST to WEST (same u as `MET_MASSES`) | plaza. OSM's walk (`ground.json` path 288) ends ON this wall at **u 51.2** (READ, OSM; checked) |
| Metcalf 3 (west) | (566.52, -140.77), 75.2 | north to south | footway touches the wall (0 to 2.2 m out), service road 8 m |
| Metcalf 4 (south) | (555.41, -215.16), 14.2 | west to east | footway end 1.2 m out |
| Metcalf 5 (south-east; the code calls it Beacon St) | (569.48, -217.35), 84.5 | west to east | footway centre 1.8 to 2.5 m out |
| PRB 0 (north) | (549.97, -143.28), 72.1 | east to west | annex `way/836247399` (14.9 m) over the east 40 %, CILSE 12 m off the rest |
| PRB 1 (west) | (478.83, -131.27), 25.8 | north to south | footway 2.4 to 3.3 m out, `way/29787983` 6 m off |
| PRB 2, Cummington Mall (south) | (474.62, -156.7), 72.8 | WEST to EAST | footway centre 1.4 m out: it touches the wall. No steps, nothing over 0.3 m |
| PRB 3 (east) | (545.54, -173.12), 30.2 | south to north | footway 1.0 to 1.6 m out |

Camera helper, prints `name=view=...` for tools/shoot.cjs from `name:edge:u:out:look:eye:pitch[:hour]` (P, M or R + edge; look 0 = straight at the wall, + = toward growing u):
`node (a scratch file, not in the repository) dock:P0:10.5:4.4:0:1.7:6`. Counter by function, writes nothing: `python3 .../tmp-an-photonics/geo.py`.

### How to make the windows (all three buildings)
No atlas band matches these buildings, so their windows need geometry. What works in this generator:
- Do not lay glass quads over an opaque wall on `mesh`: with near 0.3 m the depth buffer resolves about distance squared / 5,000,000, so a 2 cm offset fights beyond about 300 m. **Split the wall into strips**: a storey is one
  spandrel quad plus a row brick, glass, brick, glass ... (4 triangles a window, no overlap). Brick strips: plain `wall_brick`, which the surface shader being built (`wt/surface/src/building-surface.js`) draws as real brick; until it is merged plain
  `wall_brick` looks flat brown. If a strip must be textured today, use the window-free slice (`BLANK_U`) as `photonics_metcalf_hojo_storeys` does.
- Glass strips: `glass_dark` or `wall_glass` on `mesh`. The glass shader sets the pane back and draws a room, so no recess is needed for a 0.1 m reveal. For the deep reveals (Metcalf 0.3) set the quad back really and add four reveal quads.
- **No building material is transparent.** What stands behind glass has to be drawn a few centimetres in FRONT of the opaque pane and behind the bars.
- Material names matter: the surface shader picks by word. `..._brick`, `..._concrete`, `..._granite`, `..._frame`, `..._steel`, `..._glass` get the right surface.
- Night: the painted bands' lit quads do not know the new openings. Remove the storeys you rebuild from `light_windows()` and place one quad a pane with `_lit_quad(..., out, ...)` or kit `glow(ctx, w, r, o=0.02)`. `light_windows()` uses 0.12 m: any bar must stand
  at 0.14 or more, or draw your own lit quad at 0.02 behind bars at 0.045.
- Kit parts to use: `fixed`, `steel_sash`, `sill`, `louvre`, `joints`, `door`, `steps`, `wall_pack`, `corbel_table(kind="stepped")`, `coping`, `skylight`, `louvred_housing`, `duct`, `pipe_rail`, `cabinet`, `downspout`. Give them an explicit `opening(u0, u1, y0, y1)`.

## 2. Work list, in the order a walking player notices (close triangles; sum 55,000)

| # | building, item | mesh | detail | close |
|---|---|---|---|---|
| M1 | Metcalf entrance recess with black glazing, pipes behind the glass | about 0 | 150 | 2,600 |
| P2 | Photonics St Mary's St entrance | +40 | 100 | 3,000 |
| P4 | Photonics loading dock and services, Babbitt St | +60 | 150 | 2,300 |
| P3 | Photonics Babbitt St entrance | +60 | 100 | 2,400 |
| R1, R2 | PRB ground floor, two entrances, night fix | +40 | 700 | 3,900 |
| P1 | Photonics massing (needs a yes) | +650 | 0 | 0 |
| M2, M3 | Metcalf plaza front: windows, plain brick, parapet | +120 | 700 | 3,800 |
| P5, P6 | Photonics base: windows, precast joints | in P1 | 2,300 | 7,100 |
| M4, M5 | Metcalf west and south-east walls | -60 | 5,400 | 6,700 |
| P7, P12 | Photonics upper window groups, ribbed brick, joints | in P1 | 5,200 | 8,000 |
| P8, P9, P10 | Terrace screen, lantern boxes, wall lights, mast | +90 | 600 | 3,200 |
| R3, R4, R6 | PRB upper windows, sills, services, wall | 0 | 2,000 | 3,400 |
| P11 | Photonics crowns, louvres, roof fans | +50 | 600 | 3,200 |
| M6, M7, M8 | Metcalf services, doors, roof plant, east side | +40 | 250 | 2,900 |
| R5 | PRB roof: observatory dome, hatch, condensers | +110 | 550 | 1,200 |
| P13 | Photonics south wall services | 0 | 0 | 300 |
| | Reserve | | | 1,000 |
| | **Total** | **about +1,200** | **about 18,800** | **55,000** |

Mesh is about 200 over the plan's "about 1,000 an area". It is all silhouette (P1 650, dome 110). To get back under, make P1's link faces one quad a storey group.
Densest 25 m cell: Photonics' west end, about 12,000 close (ESTIMATE; `tools/check_closeup.py` tells). Limit 40,000.

### Photonics Center, `landmark_photonics` (close 29,500)

Colours in `PLAIN` today: `photonics_concrete` (166,162,154), `photonics_granite`, `photonics_frame` (62,66,72), `photonics_trim`, `photonics_steel`, `photonics_sign`, `photonics_louvre`.
New: `phot_alu_frame` about (186,190,190), pale silver aluminium (LOOK; today's frames are dark); `phot_panel_precast` about (196,192,182), crown panels and base (LOOK); `phot_brick_rib` a shade darker than the wall.

**P1. Massing (mesh, about +650).** READ, Cannon's own description (schooldesigns.com): "nine-story", "rises above a unifying three-story base", "four symmetrical towers, each with a distinctive crown", "the entry facade is set back above the second story".
SAH (MA-01-WB14): "nine-story structure, built of red brick, concrete, and glass". It never says CORNER towers. LOOK: the four towers are four equal bays in a row along the long sides.
- Levels: 0, 5.0, 9.2, **13.4** (base top, as built), then SIX storeys of 4.57: 17.97, 22.54, 27.1, 31.7, 36.25, **40.8** (brick top). Crown 40.8 to **49.5** (keep the filed 49.5 as the highest wall top; drop the 53.7 caps).
- x = metres from the WEST corner; on edge 2 u = x, on edge 0 u = 83.2 - x. Towers (12.6 wide) x 9.9 to 22.5, 29.0 to 41.6, 48.1 to 60.7, 67.2 to 79.8, projecting 0.8 (0.6 to 1.0). Links 6.4 to 6.5 wide between them. Same on both long sides
  (the floor plans show the same windows north and south: READ; the north crown is not in any photo: ESTIMATE).
- Openings, second floor and up (READ from BU's published floor plans, scaled, a few cm of error): x 1.7-5.1, 7.6-8.7 | **11.0-15.6, 16.8-21.4** | link 23.7-27.8 | **30.1-34.7, 35.9-40.5** | link 42.8-46.9 | **49.2-53.8, 55.0-59.6** | link 61.9-66.0 | **68.3-72.9, 74.1-78.7** | 81.0-82.1. Each wide one has a centre mullion.
- Storey groups on the long sides (LOOK): 1 single windows in pale precast; 2+3 one tall window; 4 short single; 5+6 tall; 7 to 9 gathered in one pale precast frame, 7 short and 8+9 tall; crown. Pale base stone runs up to about y 6.6, across the foot of the storey 2+3 windows.
- Crown: two storeys of pale horizontally jointed panels, one big louvre opening per tower with one centre mullion, pale band at its foot. Link crowns 1.5 m lower and 1.5 m back.
- West front: base to 13.4 all pale precast with a terrace edge; brick wall behind it set back 1.0; storeys 5+6 one window group about 6.5 wide; storeys 7 to 9 one projecting pale-framed box window, 4 lights (narrow, wide, wide, narrow), about 7.5 wide, 0.8 out; crown with a translucent 2 x 4 light window between two louvres and a flat plate on top.
  East end the same above y 15 (LOOK).
- After it: `npm run buildings`, `npm run collision`. The rise in the ground (St Mary's St climbs to the bridge, so its lobby is really on floor 2 and Babbitt St is a storey lower) cannot be shown: the game is flat. Keep both doors at y 0 and say so in the comment.

**P2. St Mary's St entrance, `photonics_metcalf_hojo_pho_entry` (close 3,000; detail 100; mesh +40).** Plan (READ, scaled): recess **u 10.1 to 21.2** from the north corner (11.1 wide, NOT centred), 2.2 deep; vestibule u 13.2 to 18.1, its front 1.55 behind the face, **four single leaves of 1.1** outside and four inside, a pane and a steel post at each side.
"Suspended canopy of steel and glass, granite stairs flanked by sentinel lights and fiber-optic signage" (READ).
- Canopy: replace the solid `photonics_steel` slab by a frame: two 0.12 x 0.18 edge beams, five ribs 0.06 x 0.14, `glass_rail` panes with a top AND an underside, 11.5 x 2.6 at y 4.3. Rods 0.03 dia with clevis plates 0.12 at both ends, four of them, in a V from the wall (LOOK: a pair of struts from one plate). 500.
- Four leaves 1.1 x 2.4 in pale aluminium with pulls, push bars, closers, threshold, transom to 3.4: 4 x 190. Side panes, posts 0.15. Mat.
- Two risers of granite stay inside the recess (stair count NOT RESOLVED), nosings, two short cheek rails 0.9 high at the recess sides. 350.
- Two sentinel lights (form NOT RESOLVED): plain square posts 0.25 x 0.25 x 1.5 on the landing at the recess corners, lit top 0.3. On mesh (they are bumped into), louvre bars on close. 200.
- Lit band stays plain, 0.45 high, now over the new recess; add its case ends and two brackets. Soffit: three round downlights, joints. Granite base course joints at 1.2. Rest about 1,100.

**P3. Babbitt St entrance, edge 0 (close 2,400; detail 100; mesh +60).** "Side entrance on Babbitt Street" (READ, BU directions). First-floor plan (READ, scaled): recess **u 29.3 to 47.3** (18 m), two free-standing piers 2.3 x 1.2 on the face line at u 34.0-36.3 and 40.4-42.7; glass line 5.15 back; vestibule u 35.7 to 41.0 with its front 3.85 back,
**three leaves** of about 1.0 outside, three inside; a door in each side wall of the recess.
Mesh: cut the ground storey (0 to 4.6), floor, soffit, side walls, two piers, back glass, vestibule box. Keep at least 1.6 m clear past the piers. Close: 3 leaves with hardware (570), glazing bars at 1.3 (300), two side doors in grey steel (230), pier joints and granite feet (250), soffit panel joints and 6 downlights (300), wall lamps, mat, corner guards (450), threshold and floor joints (300).
Night: one warm quad on the glass line, `lit_neutral` on the soffit lights.

**P4. Loading dock and the service road (close 2,300; detail 150; mesh +60).** Two truck openings **u 10.5 to 14.7 and 4.7 to 8.9** (4.2 wide), doors 0.4 behind the face, a round post 0.23 dia standing 0.19 proud at each jamb; raised platform with steps inside; service door **u 1.1 to 2.2** opening out (all READ from the plan).
Height 4.2, door type (sectional) and bumpers: ESTIMATE, ordinary dock.
- Two overhead doors `kit_grey`: 8 sections, a row of 4 small lights, bottom rubber, side tracks (2 x 220). Recess 0.4 on mesh. Bumpers 0.25 x 0.5 x 0.11 pairs, steel corner guards 0.1 x 0.1 x 1.5 to every jamb, a steel lintel angle, traffic lamp box with two blank lenses, bell, wall pack over each (500).
- Four bollards 0.23 dia, 1.0 high, on mesh at the jambs (0.19 out, plan position), rounded caps and scuff band on close (200).
- Service door 1.05 x 2.13, lever, closer, kick plate, hinges, lamp (150).
- Along the rest of the wall, one group west of the dock at u 16 to 28: louvre 1.6 x 1.2 at y 3.2, sprinkler connection, gas cabinet 1.2 x 1.8 x 0.29, conduit run with two boxes, hose bib (ESTIMATE, ordinary lab services) (800). Curb rail and staining the rest.

**P5. Base windows, storeys 1 to 3, edges 0, 1, 2 (close 5,200; detail 1,900).** First floor north: u 79.4-80.2 (slot), 74.5-75.6, 67.8-72.0, 62.0-66.1, 55.6-59.3, 48.7-52.9, then the recess, 23.8-27.9, 17.4-21.1. South: slot x 3.0-3.8, 7.6-8.7, then one window of about 4 m behind each upper one.
Sill 1.3, head 3.6 for storey 1 (LOOK: small single windows in blank pale stone). Storeys 2+3: one opening y 6.0 to 12.6 with a spandrel zone 8.7 to 9.7 closed by 5 horizontal bars 0.05 at 0.18 (LOOK).
Lights: 2 + 2 across (centre mullion READ, division of each half ESTIMATE). Frame 0.06, bars 0.05, pale aluminium, 0.045 proud. Pale sill 0.12 x 0.08. About 24 single windows at 75 and 28 tall ones at 120. Detail: frame outline, centre mullion and one spandrel bar only.

**P6. Base masonry (close 1,900; detail 400).** Precast panel joints: levels at 0.55, 2.4, 5.0, 6.6 and uprights at every pier centre, 0.012 wide (`joints`, 2 each). Granite base course 0.55 high with 1.2 m stones and a 0.03 chamfer. Drip under the 13.4 coping, coping joints at 1.5.
Weathering: dark runs under the terrace edge on the west front (LOOK: strongly stained there); the surface shader gives runs under ledges, so add nothing if it does.

**P7. Upper window groups, storeys 4 to 9 (detail 4,400; close 6,000, storeys 4 to 6 only).** Same frame and lights as P5. Storey 4: y 14.4 to 16.8. Storeys 5+6: y 18.8 to 26.2, spandrel bars 22.0 to 23.0. Storeys 7 to 9: pale precast surround 0.35 wide, 0.12 proud, round both windows of a tower, y 27.6 to 40.4, with a centre post 1.2 wide; 7 short, 8+9 tall.
Detail carries frames, centre mullions, sills and the pale surround for all six storeys (about 40 triangles a group). Close adds bars, sill slopes, reveals.

**P8. Terrace on the west base, y 10.4 to 13.4 (close 1,300; detail 250; mesh +30).** LOOK, clearly: the base's top storey is a screen of about 9 horizontal pale slats 0.12 high over about 60 % of the width, in 2 to 3 panels with posts, windows lit behind it; at each corner a **white glowing lantern box** about 2.6 wide x 2.4 high with 4 horizontal bars.
Boxes: `kit_lamp` panes by day, `lit_cool` at night, returned round the corner 1.0.

**P9. Small wall lights (close 500).** LOOK: white square fittings about 0.2 x 0.2 x 0.12 at window-group corners on the brick; they wash the wall at night. One at each tower edge at y 14.0 and 27.3, 32 in all, `kit_white` with a lit face. Boxes only, no light source.

**P10. The Photonics Mast (mesh +60; detail 350; close 1,400).** READ, BU's art guide: "The 80-foot Photonics Mast, designed by the architects at Cannon", at the southwest corner, "divided into three vertical sections, each illuminated by high-intensity light sources at their ends". It is not in the game at all.
Edge 1, about u 23, on the upper wall: foot y 27.0, tip y 51.4 (24.4 m). LOOK: a white lattice truss 0.9 wide standing 0.8 off the brick on about 6 short arms, a tube 0.4 dia in front of it in three 7.8 m lengths with collars. By day plain translucent white. At night three plain colours, bottom to top green, blue, orange-red (LOOK at dusk; the real one changes: ESTIMATE);
use `lit_cool` for all three if no coloured emissive exists (a new emissive material is the writer's, not yours). Mesh: tube and two chords. Detail: lacing, arms. Close: its foot is 27 m up, within 50 m of the footway, its tip is not: collars, clevis plates, lamp housings and bolts on the lower two sections.

**P11. Crowns and roof (detail 600; close 3,200; mesh +50).** Panel joints at 0.75, louvre blades 0.15 pitch in 6.5 x 5.5 openings (detail, 20 blades each), rail on the roof edge 1.0 high, flat plate over the west window. Roof, for the top view: "the large exhaust fans, known as strobic fans" (READ, BU Facilities 2014/2015; count and place NOT RESOLVED):
one row of four, 1.2 dia x 3.6 high, on a common 6 x 2 x 1.2 plenum behind the crowns, plus hatch, 4 vent pipes, two ducts, ladder. Louvre close-ups at y 41 are 45 m from the footway: do not over-spend; 1,200 crowns, 2,000 roof.

**P12. Ribbed brick and movement joints (detail 800; close 2,000).** LOOK: on the links, bands of horizontally corbelled brick above and below every window, about 5 ribs at 0.2 standing 0.05 out, whole link width. Detail: 2 ribs a band. Close to y 27. Vertical movement joints 0.012 dark at every tower edge and centre, over the whole height.

**P13. South wall services (close 300).** Two louvres, two downspouts in the link corners, one steel door at x 81.5. Generic.

### Metcalf Science Center, `landmark_metcalf` (close 16,000)

LOOK, plaza front (Wikimedia "Metcalf Center for Science and Engineering.JPG"; BU Today pumpkin-drop pictures 2012, 2024): mostly blank variegated red and purple-brown brick, NO cream lintels, NO belt course, NO granite base, NO cornice. Punched ribbon windows of 4 equal lights in black frames, pale precast sills only, deep brick jambs.
Stepped parapet with a dark metal coping. READ: SAH MA-01-WB16 (John Carl Warnecke remodelled a 1910s loft, 1983); Wikipedia (three industrial buildings, the atrium was the gap, "large green pipes running the height of the building"); BU 2014/2015: **309 precast window sills replaced**, so the other walls carry many windows. Keep the heights.
New colours: `met_black_frame` (30,31,32), `met_sill_precast` (190,186,176), `met_coping_metal` (52,50,48), `met_door_blue` (52,78,110).

**M1. Entrance recess and atrium glazing (close 2,600; detail 150; mesh about neutral).** Today's open slot is at u 24 to 30. Move it: OSM's walk ends on the wall at u 51.2 (READ), the photo puts the entrance roughly 26 m from the west end, u 48 plus or minus 3 (LOOK). **Centre u 50.5, width 3.8 (48.6 to 52.4).** Drop the slot and its code block: `MET_MASSES` becomes (-30, 30), (30, 52.4), (52.4, 90), the recess is cut into the west end of the middle mass, and the south-east end of the old slot (today a `B_GLASS` strip) becomes ordinary windowed brick (what is really there: NOT RESOLVED).
- Recess 0.9 deep in plain brick, y 0 to 13.4, plain brick above to the parapet. Black steel glazing **2 lights x 4 rows from y 4.8 to 13.4**; dark spandrel 3.6 to 4.8; glazed doors below, set back 0.6 more: one pair 1.0 x 2.4 with a transom.
- Green pipes (`photonics_pipe`, two or three of 0.38 radius as built) must read THROUGH the glass: put half-round faces 0.03 to 0.25 in front of the opaque pane and the bars 0.05 in front of them. Flanges at the floors on close. Leave one light a row free so the glass still shows.
- Bars 0.08 with glazing beads, a mid transom, door hardware, closers, threshold, push plates, mat, two recessed soffit lamps, call box, brick reveal corners. Lit at night: one warm quad a light at 0.02, the lower four rows until 23:00.
**M2. Plaza windows, edge 2 (close 2,400; detail 450).** Replace the whole bay grid (LOOK; places ESTIMATE): west part (u 53 to 74) one column of three ribbon windows 4.7 wide at u 60 to 64.7, ground 2.5 high (sill 1.0), storeys 2 and 3 2.0 high; middle (u 30 to 48) two columns 2.4 wide on 4 storeys; east (u 0 to 30) four rows of 4.7 m windows, 4 columns, the top row 2.6 high.
About 27 openings. Glass really set back 0.3, four brick reveals, black frame 0.06, 3 mullions, precast sill 0.14 high, 0.05 proud, ends square to the jamb. No lintel.
**M3. Plain brick front and parapet (close 1,400; detail 250).** Delete the granite base, belt, corbel and cornice slabs on all edges. Parapet steps: keep 0.9 and 1.5 heights, coping dark metal 0.12 high, 0.05 over, seams at 3.0; two soldier courses under it (joints at 0.21, brick 0.057 wide standing upright: every second joint is enough); vertical movement joints about every 9 m. Plinth: a plain brick rowlock course at 0.3.
**M4. West wall, edge 3 (close 3,500; detail 2,900) and M5. South-east wall, edge 5 (close 3,200; detail 2,500).** Elevations NOT RESOLVED; 309 sills say a dense window grid. Generic: keep the painted `B_ORD_UPPER` grid (17 and about 19 bays, 5 storeys), drop the cream lintels, turn the sills to precast, frame them black.
Close, storeys 1 and 2: `steel_sash` 6 x 3 with one vent at effort 1, sill with ears, three vents ajar; storeys 3 to 5: sash at effort 0. Footways touch both walls: nothing over 0.3 m.
**M6. Doors and services (close 1,500; detail 150).** LOOK: a **blue service door** east of the entrance on the plaza front (use u 34; place ESTIMATE). West wall: one grey double door at u 40, two louvres, wall pack over it, downspouts at the mass joints (4 in all, 120 each), sprinkler connection, hose bib, electrical cabinet. South-east wall: one steel door, two vent hoods, conduit. Generic.
**M7. Roof (close 900; detail 100; mesh +40).** LOOK: a glazed skylight box with steel trusses stands behind the parapet beside the entrance: 6 x 10 x 2.4 at u 42 to 48 (size ESTIMATE). The HVAC box (READ, 2008, two storeys, 1,000 tons) has flat pale grey-blue panels with riveted straps and stands close to the NORTH parapet (LOOK): move `pc` so its north face is 2.5 m behind the parapet; size stays.
Panel seams 1.2, straps, two access doors, louvre blades from detail, ladder, duct.
**M8. East wall, edges 0, 1 and south 4 (close 500; detail with M4).** Sills and steel sash at effort 0; nothing more.

### Physics and Biology Research, `landmark_named_physbio` (close 8,500)

No published elevation was found. Only the dome and "two buildings, 3 and 5, merged by OSM" (survey 08a) are known. Everything else is ordinary lab-block treatment.
**R1. Ground floor, edges 2, 1, 3 (close 3,000; detail 600).** Swap `B_LOBBY` for plain brick with punched windows (2.0 x 1.6, sill 1.2, every 3 m, translucent lower light) except two glazed entrance bays 6 m wide round the doors. Two halves for 3 and 5: a vertical movement joint and a 0.03 step in the sill line at u 36.4 (place ESTIMATE). Granite or precast base 0.5.
**R2. Two entrances, `named_west_door` at t 1/3 and 2/3 (close 900; detail 100; mesh +40).** Pale aluminium pair, 0.95 leaves, push bars, closers, threshold flush with the walk, transom, sidelight, flat metal hood 1.8 x 0.29 deep at 2.7, wall lamp each side, intercom, blank number plate.
**R3. Upper windows (close 2,000; detail 1,800).** Frames pale or mid grey instead of `lmb_frame_dark` on dark. One sill only (D-P4). Storeys 2 and 3 on edges 1, 2, 3: one meeting bar and beads a window. Above: detail sills only.
**R4. Services (close 1,000; detail 200).** Two louvres 1.2 x 0.9, gas cabinet, sprinkler connection, hose bib, conduit, two downspouts, two vent hoods, one flush steel door at u 6, meter cabinet. All on edge 2 and edge 1.
**R5. Roof (mesh +110; detail 550; close 1,200).** READ, BU 2019: an observatory dome "remains atop the southwest corner of PRB", put up for a telescope tested in 1994; reached by a stair, a ladder and a 2 ft x 2 ft hatch. LOOK: silver ribbed drum with a rusty door, seamed metal dome with a shutter hood about a third of its width, a rust line at the ring, gravel roof, a white gooseneck vent, a steel frame with two condensers.
Drum 5.5 dia x 2.6 high, 12 sides; dome 2.9 more, 4 rings; centre about 5.5 m in from edges 1 and 2, which is **local (480.9, -152.5)**. Drum ribs, dome seams, hood on detail; door, ring bolts, hatch 0.61 square, ladder, condensers on close. Roof material `roof_gravel`. From the walk at its foot the parapet hides it; it shows from farther along Cummington Mall and always in the top view (sight lines not tested).
**R6. Wall (close 400).** Parapet coping joints 1.5, flashing, vertical joints at 9 m. The slatted roof screen has no source: keep it, move its slats (432) to close or halve them.

## 3. Detail pieces to move to `mesh.close` or drop

| Function | Now on detail | Do |
|---|---|---|
| `landmark_photonics` -> `lmb_windows` (3 calls: framed, sills, upper_framed) | 19,220 | delete with P1; new outlines about 6,300 on detail, the rest close |
| `photonics_metcalf_hojo_pho_entry` -> `blk_doorway` x 2, `lobby_bars`, rods | 92 + 66 + 12 | doors and rods to close; 3 mullions stay |
| `landmark_metcalf` -> `photonics_metcalf_hojo_met_windows`, `blk_windows` | 5,460 | lintels dropped (about a third); sills and jambs: north to M2, other walls stay on detail |
| same, sash bars `blk_post` + transom slabs (north and west) | 4,806 + 1,914 | close, effort 1 below 8 m; keep one mullion a window on detail |
| pipe flanges | 264 | close (M1) |
| HVAC louvre blades | 168 | close; 3 stay |
| atrium transoms, doorway | 30 + 38 | replaced by M1 |
| `landmark_named_physbio` -> `lmb_windows` | 2,064 | sills stay, frames of storey 1 to 3 to close |
| same -> `lmb_curtain` | 804 | keep two entrance bays (about 70) |
| same -> roof screen slats (`blk_post`, chimney_brick) | 432 | close or halve |
| same -> `named_west_door` hardware | 40 | close |

## 4. Defects in what is built now (add `view=street&...&hour=13` unless an hour is given)

- **D-P1 Photonics' massing contradicts its own source.** b5/10, CHANGE-PLAN (h)13 and OPEN-ITEMS (h)1 read "four towers" as corner towers and "nine storeys" as nine above the base, so the game has 12 storeys. Item P1. `lng=-71.106913&lat=42.348827&yaw=-56.0&eye=1.7&pitch=26`
- **D-P2 The canopy is an opaque black slab from below** (`wl.block(... "photonics_steel" ... "fudlr")`, glass only on top). `lng=-71.106691&lat=42.349270&yaw=-98.8&eye=1.7&pitch=8`
- **D-P3 Lobby bars run across both door pairs** (bars every third of a tile, doors at 0.3 and 0.7). Same camera.
- **D-P4 Double sills.** The modelled sill of `lmb_windows` floats above and wider than the painted stone sill of `B_PHOTONICS`, every storey, PRB too. `lng=-71.106152&lat=42.349029&yaw=-14.0&eye=1.7&pitch=6`; PRB `lng=-71.101333&lat=42.348404&yaw=-13.0&eye=1.7&pitch=22`
- **D-P5 Babbitt St has no door and no dock**, only windows down to the road. `lng=-71.106025&lat=42.349394&yaw=141.2&eye=1.7&pitch=22`; dock place `lng=-71.105703&lat=42.349315&yaw=171.2&eye=1.7&pitch=6`
- **D-M1 The atrium has no glass**: an open slot 3.5 m deep with free-standing mullions, flat brown side walls, pipes on plinths; the mullions poke above the dark ceiling and the parapet has a gap to the sky. `lng=-71.100027&lat=42.348723&yaw=171.3&eye=1.7&pitch=12`; wide `lng=-71.100019&lat=42.348941&yaw=171.3&eye=1.7&pitch=8`
- **D-M2 A steel mullion stands in front of the middle of the door pair**, and the doors stand free in the gap: you can walk round them. `lng=-71.100033&lat=42.348696&yaw=171.3&eye=1.7&pitch=0`
- **D-M3 Night: the sash bars show over some lit panes of the plaza front and not over others.** Bars at 0.14, lit quads at 0.12. Not a culling fault (same picture with `&occlusion=0`; bars exist in every 5 m of the front). Cause not confirmed; M2 replaces both. Check the west wall afterwards. `lng=-71.100030&lat=42.348887&yaw=171.3&eye=1.7&pitch=8&hour=21`
- **D-M4 Cream lintels, belt course, granite base, corbel, cornice**: contradicted by the photographs of the front. `lng=-71.100447&lat=42.348780&yaw=116.3&eye=1.7&pitch=16`; south-east side `lng=-71.100185&lat=42.348054&yaw=60.1&eye=1.7&pitch=22`
- **D-R1 PRB at night: blank white rectangles over 20 m long.** The ground-floor lit quads (0.12) cover the curtain bars (`lmb_curtain(... d=0.09)`). Bars to 0.14 or lit quads to 0.06. `lng=-71.101402&lat=42.348425&yaw=-33.0&eye=1.7&pitch=14&hour=21`
- **D-R2 A lit quad ends in the middle of the door; the door is black at night and dark on dark by day.** `lng=-71.101447&lat=42.348506&yaw=-13.0&eye=1.7&pitch=4&hour=21`
- **D-R3 No dome, and the roof is `roof_light`** where BU's photo shows gravel. Top view, centre 480.9, -152.5.
- Not defects: the brown flat brick on the atrium's sides (plain `wall_brick`; the surface shader fixes it).

### For other owners
- `src/props-art.js`, "Explosions" in front of Metcalf: built as rusty weathering-steel blades. BU photos show a pinched sheaf of bare stainless square bars, narrow waist, flaring up and down, on a granite block (LOOK).
- `src/ground`: the plaza in front of 590 is plain tan with shrubs; really red brick paving with raised lawns inside pale concrete seat walls (LOOK).
- A huge blank tan wall with a ragged edge beside Cummington Mall, probably `way/697017104` (LSE; id inferred from position). `lng=-71.100956&lat=42.348413&yaw=52.0&eye=1.7&pitch=14`
- A wide tan beam in mid-air over St Mary's St close to the camera, probably a utility-pole crossarm (not verified). `lng=-71.106919&lat=42.349296&yaw=-98.8&eye=1.7&pitch=32`
- Docs: b5/10, CHANGE-PLAN (h)13, OPEN-ITEMS (h)1 (corner towers, nine over three) are wrong; OPEN-ITEMS (h)1 and (h)3 are marked NOT APPLIED though built.

## 5. Unresolved, and what to use instead

- Photonics: tower projection (0.8), north upper elevation and north crowns (copy the south), lights in each half window (2), exact storey levels (even 4.57), crown panel sizes, dock door type and height, number of risers, form of the sentinel lights, count and place of the roof fans, the mast's day look and changing colours. Use the values above, write ESTIMATE in the comment.
- Metcalf: west, south, south-east and east elevations; where the three old buildings meet; number and width of the plaza windows east of the entrance; door count; skylight and HVAC size. Generic: steel sash in plain brick with precast sills, plain steel doors.
- PRB: architect, date, wall between 3 and 5, ground floor, entrances, window type, frame colour, roof screen, dome size. BU's magazine says buildings hidden on Cummington Mall were "originally designed for carriage manufacture" (READ) without naming addresses: do NOT turn PRB into a carriage works. Generic: the punched lab block that is there, better made.
- One phone photo each of Babbitt St (dock and entrance), Metcalf's west wall and PRB's Cummington Mall front would settle most of this.

## Sources
- READ: schooldesigns.com/Projects/boston-university-photonics-center (architect's text); sah-archipedia.org MA-01-WB14 (Photonics), MA-01-WB16 (Metcalf); Wikipedia "Boston University Photonics Center" and "Metcalf Center"; bu.edu/photonics/files/2023/02/Photonics-Center-art_guide_final.pdf (mast text; floor plans pp. 30 to 35, scaled on the OSM outline);
  BU Facilities summer project pages 2014/2015 (strobic fans, 309 sills) and 2008 (HVAC unit); BU 2019 "The secret history of BU's PRB observatory"; Bostonia Winter-Spring 2015; OpenStreetMap snapshot in the repo.
- LOOK only, nothing copied: BU art guide p. 5; bu.edu/photonics facility photos (day, night); Wikimedia Commons "Boston University Photonics Center - DSC03068" and "Metcalf Center for Science and Engineering.JPG"; BU Today pumpkin-drop pictures 2012 and 2024; the 2019 dome photo.
- No measurement was taken from Google 3D, Street View or satellite pictures.

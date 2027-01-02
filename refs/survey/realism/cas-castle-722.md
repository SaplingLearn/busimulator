# As built: 718 to 726 Commonwealth Avenue, the College of Arts and Sciences, the Castle

26 December 2026; the College of Arts and Sciences anew on 1 January 2027 (the section at the end, which wins over the one below). Where older notes differ (`cas_hayden.md` on CAS, `lawtower_castle.md` on the Castle, `bay_state.md` on
the glass room, `landmark-corrections.md` on the CAS tower, `warren.md` on 722), this note wins. World metres, z south.
STATED: text, drawing or public data. SEEN: in a photograph, only looked at. ESTIMATE: ours.

## Sources

| What | Where |
|---|---|
| 718 and 722: cream brick, white sash, arched doorway, black iron balconies | City of Boston sign photographs (open data) at 42.349774, -71.105989: October 2023, October 2025, 17 November 2026. They look EAST: the red houses 708 to 714 stand behind the house with the arched door, so that one is 718 and the near one with the balconies is the east wing of 722 |
| Back of 718: red-brown common brick | City sign photograph, October 2023, at world (144, 69) |
| Castle: Granby Street side, garden wall | City sign photographs at world (331, -93), (330, -86) of 2025 and November 2026, and (321, -74) of October 2023 |
| CAS: end wall and tower | https://www.bu.edu/files/2025/09/13-2009-plaza4-feat.jpg (2009), https://www.bu.edu/files/2025/09/4-56-2002A-004-feat.jpg (1956) |
| CAS: avenue front | City sign photographs of 7 October 2025 and 12 November 2026 |
| Castle and glass room: plans, elevations, levels | https://content.boston.gov/sites/default/files/embed/file/2016-12/buac_2016_12_13_landmarks.pdf (architect's filing, 13 December 2016) |
| Castle finished | https://www.traditionalbuilding.com/projects/bu-castle |
| Roof outlines | data.boston.gov, "boston-buildings-with-roof-breaks" (PDDL 1.0) |

## 722-726 Commonwealth Avenue, `way/1189253160` (`tools/closeup/apartments_shops.py`, `dorm()`)

- One outline on the map, one building here. The brick was red by a rule of the generator; it is laid over in cream
  (`cream()`: `K.skin`, no new band in the atlas), rear and court too (ESTIMATE), with a pale stone base.
  The street behind and the light wells keep the red common brick, as the back of 718 has: ESTIMATE. The brick is a little
  lighter and warmer than the stone, or lintels and courses do not show.
- Black balconies on every storey over the ground floor before the pair in the flat front wall, the lowest pair in a stone
  frame: SEEN on 722, the same on 726 by ESTIMATE. The real flat wall has four windows (the pair in the middle), the game's two.
- The real 722 stands on a stone half-basement with sash windows behind a planted strip, and no door is SEEN in its flat wall.
  The game keeps its doors at the pavement and three-light ground-floor windows: they are painted on the wall.
- The shops (`pub()`), 708 to 714 (red, SEEN 2025) and 728 are as they were.
- Height 19.4 m kept; the city's roof data says 17.4 and 17.9 (doors and shops are laid out on the storeys).

## 718 Commonwealth Avenue, `way/1189253161` (`ROWS_KNOWN`, `ORD_TERRACE` in the generator; `closeup/rows_windows.py`)

- Not one of the red houses, but it was grey stone with black sash and a brownstone foot. SEEN: the same cream brick as 722,
  white sash, stone lintels, pale stone half-basement, a round-arched stone doorway with a glazed dark red-brown door.
- `cream` in `ROWS_KNOWN` lays the brick over a painted red row house (`_base()`); the back stays red (SEEN). The front steps,
  the railing and the stepped parapet are the terrace's own: ESTIMATE.

## College of Arts and Sciences, `way/1007090939` (`tools/closeup/cas_plaza.py`; the back is still `cas_hayden.py`)

Widths are the map's. Heights are scaled from the photographs against them: a metre either way.

- **End wall to the plaza**: plain ashlar. North block (top 22.8) with one tall pointed window between two pinnacled
  shafts; the blank shaft of the tower to 24.7; south block (21.6) with one column of five windows next to the shaft.
- **Tower**: square stage with one lancet a side, a band with three roundels, an eight-sided belfry with paired lancets
  and no louvres, buttresses stepping in at the corners under small gables, a spire with level courses, tip 38.3.
- **Avenue front**: tall pointed bays with steel and lattice panels like its neighbour's (Hayden), one wide window over each,
  three-light windows and basement grilles below. It was an arcade under four rows of small windows. Small pointed
  doorway 2.85 m from the west corner (SEEN). Bays every 3.3 m, 16 and 6: ESTIMATE from two photographs.
- Doorways stand where mapped footways end; the main one at 725 is an ESTIMATE in form.
- The set-back top storey is kept only over the east third: none shows behind the west end in 1956 or 2009.

## The Castle, `way/29887049`, and the glass room, `way/1563657701` (`tools/closeup/castle.py`)

- **The mapped river edge is not the house**: it is the front of the glass room and patio. The house stands 5.8 to 8 m
  south of it. The outline file is unchanged, so nobody can walk into the patio or the terrace.
- Heights over Granby Street's pavement (STATED): garden 1.43, floors 2.45, 6.5, 10.05, ridge 15.25, gables about 15.3.
- **River side**: two equal gables; the bow with five windows under four and battlements; between them the hall with a tall
  traceried window, two round-headed doors onto the balcony, and the studio window in the metal roof.
- **Street side**: the wing with eight lights in two tiers; the Gothic bay in the recess (not on the projection, as
  `lawtower_castle.md` E2 has it); the porch tower, lower than the gables; an eight-sided bow; the great chimney.
- **Granby Street**: gable, arched side door between two lanterns, blank tablet, iron grilles before the ground floor's paired
  windows (SEEN 2026). The oriel has one light a side with a transom, a dark roof (it was drawn in green copper) and tapers to
  a corbel (SEEN; the real one is a carved head, here plain).
- **Garden**: shrubs stand higher than the balustrade all along the wall (SEEN 2023 to 2026); kinds and places are ESTIMATES. A small
  tree west of the gate and the climber at the house corner are SEEN and not built.
- **Glass room**: 12.9 x 5.8 m, seven panels of 1.84 m, terrace at 2.45, guard to 3.5; clad service bay to 5.1 m; patio with
  the black fence and the old post. The portico under the balcony cannot be seen through the game's dark glass: left out.
- **Leventhal**: its east wall, uncovered between z -107 and -110, goes on down in the same rubble (ESTIMATE).
- Changed on purpose: the garden wall stands about 1.5 m further back than drawn, because the game's pavement is
  narrower; the gate is shut. The real ground falls 2.4 m to the back and the game's is level, so the room is about 0.7 m lower.

## NOT RESOLVED

- 722-726: brick of the rear and the court; whether 726 has the same balconies; where the front doors are.
- CAS: exact heights; what stands at the foot of the plaza window (left plain); the other sides of the tower; number of
  front bays and whether they repeat all along; the main door of 725; the river side (left as it was).
- Castle: what changed between the drawings of 2016 and the finished house; Leventhal's uncovered wall; the roof
  behind the ridge and the party wall.

## College of Arts and Sciences, second pass (1 January 2027)

Before the inside was built. `tools/closeup/cas_plaza.py` now draws every outside wall, the back too; `cas_hayden.py` keeps the pieces that
it shares with Hayden. `u` is metres along a wall from its west end, heights are over the pavement.

### Sources

| What | Where |
|---|---|
| Front, west part, 7 October 2025 and 12 November 2026; the small doorway at the corner; the basement | City of Boston sign photographs (open data, dataset 82e683a0-b2bb-4caf-b34c-7a6cbeadba0e): 6_65, 6_66, 6_67, image_1794503261375, image_1794503275650 |
| The joint of the two wings, the small east doorway, the stone walls of the stoop at 725 from the side | the same: 5_60, image_1794502751936 |
| Doorway 705, its stone walls and number; the slim window with its label | the same, October 2023: 230927_1a_1a56070f..., 230927_30_309dbac6... |
| The whole front and the roof from the east | Wikimedia Commons, "BU East Station.jpg" |
| The back | Wikimedia Commons, "BU Beach.jpg" |
| Bays under hoods, pairs of slim windows, the pavilion, the new windows | https://www.bu.edu/cpo/project/comm-ave-window-replacement (two pictures; the one after the work is taken to be printed mirrored, an inference: only so does it agree with the others) |
| Ways in without steps | https://www.bu.edu/tsai/visit/accessibility/ and the accessibility layer of the university's map |
| Roof height | city roof data (PDDL): 22.5 m over its own ground, for the range in one piece; the ground is lower at the back. 21.6 kept |
| 705's place | OpenStreetMap node 8748261851, at world x 193.2; footways end at x 117, 144.1 and 174.5 |

Pictures were only looked at; nothing of them is in the game.

### Heights

Two photographs of the front were solved together against surveyed lamp posts and the map's wall (camera 13.2 m from it). Good to about 5 %.

| Part | Height |
|---|---|
| Basement windows | 0.5 to 1.5 |
| Top of the base course | 2.04 |
| Windows of the first floor | 2.97 to 5.35 |
| String course, sill of the tall bays | 6.7 |
| One storey | 3.86 |
| The tall bay | **three** storeys, not four: panes from 6.7, 10.6 and 14.4; springing 16.2, top 17.45 |
| Wide windows over the bays | from 18.25 |
| Parapet | 23.1 +- 0.7 measured, 21.6 kept (city data) |
| So the floors lie at | basement about -1.8, then **2.05, 5.9, 9.8, 13.6, 17.5**, roof 20.6: ESTIMATE from the sills, and it agrees with the room numbers B, 1xx to 5xx |

Before, everything of the ground storey stood 1.5 to 2 m too low. `FLOORS` in `cas_plaza.py` hands these floors to `facades.json`
(`ys`: 0, 2.05, 5.9, 9.76, 13.62, 17.48, 20.6). The first line is the pavement, not a floor.

### Doorways (`tools/interiors/facades.json`)

World metres, z south; the middle of the leaves, all of them facing the avenue (outward normal x -0.158, z 0.987). Width: clear. Floor: over the pavement.

| Doorway | x, z | Floor | Width | Leads to | Word |
|---|---|---|---|---|---|
| West corner, small and pointed | 117.06, -27.55 | 0.35 | 1.44 (pair) | stair at the plaza end, where the lifts are said to be | place and form SEEN, leaves ESTIMATE |
| **725**, main | 144.27, -23.19 | 1.25 | 1.82 (pair) | entrance hall of the long wing, first floor 2.05 | place: footway; stone walls of the steps SEEN; the rest ESTIMATE after 705 |
| Joint of the wings, small and pointed | 174.71, -17.64 | 0.35 | 0.91 | stair between the wings | place and form SEEN, leaf ESTIMATE |
| **705**, main | 191.94, -14.89 | 1.25 | 1.82 (pair) | entrance hall of the east pavilion, first floor 2.05 | form SEEN from the side, place +- 1 m, threshold ESTIMATE |

- Every way in on the avenue has steps (STATED). The way in without steps is at Hayden's back (STATED, `HAYDEN_REAR_DOOR`), none is known on this
  building's own back: NOT RESOLVED, no door is drawn there.
- The two small ones light their stairs with slim windows whose heads lie half way between the floors (SEEN), so a stair stands behind each.
- From the threshold of the main ones (1.25, ESTIMATE: seven risers) it is another 0.8 m up to the first floor, inside. The real ones have been
  seen only from the side and in part: height of the stone walls about 1.2 to 1.9 (built 1.45 and 1.95, so that nobody climbs on to them from the steps), springing of the arch and number at about 4 m.

### What was wrong and is mended

- Heights of the whole front, three storeys in the bays instead of four, first-floor windows with corbelled corners (SEEN), air grilles under some.
- East wing: six plain bays and a bare wall where there are three bays under joined wavy hoods with finials, a pair of slim windows over each, and a
  pavilion with a raised parapet, two pinnacles, one taller bay and slim windows either side (SEEN). Its carved arms and ornaments are left as
  plain flutes and lozenges. Places along the wall are good to a metre.
- 705 stood at the small doorway at x 174.7. It is the large one of the pavilion.
- 725 and 705 had two risers; they have a flight between stone walls.
- The string course steps over the stair's window like a label (SEEN in the east; in the west and on the plaza ESTIMATE).
- The back was an old guess (arcade, four rows of small windows): it has the bays of the front (SEEN at its west end; the count is an ESTIMATE),
  piers with sloped heads between the first-floor windows (SEEN).
- Steel and panels are a stronger blue-green than Hayden's (SEEN 2025): `cas_steel`, `cas_teal`.
- The frieze of the long wing carries the university's name in reality: left blank on purpose.

### NOT RESOLVED

- The doorway of 725 itself and its exact bay; the real thresholds; what the leaves look like (705: dark, with a grille pattern).
- The back: its doors, the joints between its parts, the east half. The real ground there is lower and the basement has full windows; the game's is level.
- The east side of the pavilion: SEEN from the station it is a free wall of several windows, going back from the avenue. On the map Hayden starts
  a metre behind, as high as this building, so the game has nothing to show there.
- The observatory on the roof (STATED) and its domes: no picture of their place found. The set-back storey over the east third stays an ESTIMATE.
- The shrubs along the foot of the front (SEEN 2025: evergreens and flowering ones, about a metre high) are not there; parts of its lawn are paving in the game.

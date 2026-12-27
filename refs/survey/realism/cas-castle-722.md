# As built: 718 to 726 Commonwealth Avenue, the College of Arts and Sciences, the Castle

26 December 2026. Where older notes differ (`cas_hayden.md` on CAS, `lawtower_castle.md` on the Castle, `bay_state.md` on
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

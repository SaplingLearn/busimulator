# Marsh Chapel's front, Theology's plaza side, the Law library and the Law Tower, as built

What the model follows since December 2026 and where it comes from. Heights are metres above Marsh Plaza (the game's 0).
READ = stated in the source, SCALED = measured by us on a published drawing or fitted from ground-level photographs,
LOOK = seen in photographs, ESTIMATE = ours. Nothing comes from Google's 3D view; no picture ships with the game.

## Marsh Chapel, `way/1007090937` (`tools/closeup/chapel_theology.py`, `landmark_chapel`)

The gable was 50 degrees by a written ruling. The owner asked for the real one, and the sources agree on it:

| What | Value | From |
|---|---|---|
| Slope | 0.55, about 29 degrees | SCALED on the 1948 section (0.547); photographs of 1956, 1989, 2021, 2025 |
| Eave, ridge, coping | 13.65, 18.0, 18.7 | READ (El 67'-5 1/2" less 22'-8"); SCALED |
| Level shoulders | 15.1 end walls, about 16.3 front | SCALED, LOOK |
| Great arch | half width 2.6, crown 15.6 | SCALED |
| Landing | 1.48 in 10 risers of 0.148; **really 1.78 in 12** | READ (El 28'-6"); lowered because `src/player.js` takes a floor above 1.5 m for a bridge |
| Flight | 4.5 clear, cheek walls, square blocks with a lamp, one rail in the middle (it stops the player by a wall in `src/street-solids.js`) | LOOK |

| Side windows and buttresses | centres 9.1, 13.7, 18.25, 22.8 and 11.4, 15.95, 20.5, 25.1 m from the front | SCALED on the site plan of 2014 (buttresses 4.56 m apart, behind the arcades); the last pair ESTIMATE |
| Trees | one on each side of the steps | LOOK (2021, 2022, 2025); kind NOT RESOLVED, `tools/fetch_street_records.mjs` |

Shields, tympana, frieze and the notice board (on the east side) are blank on purpose. The roof is patinated metal (LOOK).
The filed 65 ft (19.8) is taken to be from the lower ground beside the chapel.

## The two arcades, `way/1007090934` and `way/1007090938`

Parapet 6.7, ceiling 5.15, arches 2.85 to 5.05: SCALED. The camera places of the photographs of 2022 and 2021 were solved
from the map's corners and the filed heights (errors about 3 pixels) and give 6.8 to 7.0 and 6.3; the frontal
photograph of 1989 gives 6.7 for the west one and the same line for the east one. The survey's 4.1 m came from the map.

## School of Theology, plaza side, `way/1007090933` (`tools/closeup/theology_plaza.py`)

All LOOK and SCALED from photographs (good to 1.5 m or so). Walls 27 to 31 of the outline: plain stone with one column of
five windows; a shaft with two blind recesses and a stepped top (25.5); one tall pointed window with green metal panels
between five glazed levels, a small gablet and two slim shafts over the plaza door (six steps, two lamps, two blank niches).
The tower stands behind the shaft at about (46.6, 49.5), 4.9 m across: belfry 28.4 to 35.5, tip 40.5 (39.9 from the river
photograph of 2014, 42 to 44 from the plaza). Orange floodlight up to the foot of the spire, which stays dark: photograph
from the river after dusk. The north end wall keeps its windows.

## Law library, `way/29936567` (`tools/closeup/law.py`)

Concrete (Sert, Jackson and Gourley, 1961-66), outline of the map. Storey lines 3.5, 6.5, 10.5 and top 14.4: SCALED on the
published section. Four quarter-round roof monitors running east-west, ribbed metal to the south, glass to the north, blank
ends: LOOK. Their depth (5 m) and pitch (9.6 m): ESTIMATE. The east ground
storey stands back 2.5 m (SCALED: 3.1 on the section, 2.2 on the site plan). The north front (LOOK, two photographs of 2015
from the tower's forecourt): the reading floor with seven large windows between fins stands out over one tall glass wall
with a ribbed soffit at 6.3; at the north-west corner the ground is open (3.2 by 7.6 m, SCALED on the site plan) before a
concrete pier. How far it stands out to the north (2.5): ESTIMATE. Dark brick only in the ground storey.

## Law Tower, `way/485223499` (`tools/closeup/law.py`)

Filed 265 ft (80.8) is the top of the blank shaft: the section scaled on it gives the map's widths within 0.5 m. Storey lines
3.5, 6.3, 10.3, 14.1, 17.9, 21.7, 29.3 (a double storey), then 3.8 m each to 63.5, 67.4, 71.3. East and west shoulders 65,
north and south end slabs 72, round chimney on the west side 83.1, link to the library with an open
passage, a glazed floor that stands back and over it a floor of narrow lights between fins (3.3, 6.5, 10.2: section, LOOK). Red panels north and south, green east and west (READ). Mast 25 m, slabs reaching 12.5 m and 9.4 m in: ESTIMATE.

## NOT RESOLVED

- Chapel: whether the built apex is exactly the drawing's 18.7 (the sheet is marked incomplete); the kind of the
  two trees beside the steps; the lower wing at the north end of the east side with a tall window over it, half seen in
  `Marsh_Chapel_Back.jpg` (the model has a plain wall there).
- Theology: exact heights of the three parts, the belfry and the tip; the tower's exact place; the number of steps at the
  plaza door; the ground storey behind the trees; whether all of the north end wall has windows; hours of the floodlight.
- Law library: size and spacing of the monitors (four are seen in 1989); how it looks at night (lit like other offices here).
- Law Tower: length of the mast; how far the shaft reaches north and south and the end slabs reach in; the chimney's cap;
  the lower west side.

## Sources

- Cram & Ferguson, section, sheet 10, 10/4/48, "incomplete, not to be used for construction":
  https://www.bu.edu/files/2025/09/1-14-11-4375-BLUEPRINTS-011-vert.jpg, in
  https://www.bu.edu/articles/2025/photo-gallery-marsh-chapels-history (also the photographs of 1953 to 2025)
- Wikimedia Commons: `Marsh_Chapel,_July_2021.jpg`, `Marsh_Chapel_and_Buildings.jpg` (2022), `Marsh_Chapel_Back.jpg`,
  `Law_Tower_from_Marsh_Plaza,_July_2021.jpg`, `Boston_University_Law_School_Complex.JPG`
- https://www.architecturalrecord.com/articles/7590-boston-university-law-school-renovation-amp-expansion (plans, section A-A)
- https://www.architectmagazine.com/?p=321534 and the project pictures on https://brunercott.com
- https://sah-archipedia.org/buildings/MA-01-WB15 (architects, years), https://sosbrutalism.org/cms/15963809 (coloured panels)

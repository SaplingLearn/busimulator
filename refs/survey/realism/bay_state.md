# As built: Leventhal Center, the Castle's glass room, BU Academy, Social Work, Sargent, Wheelock

Written 25 December 2026, with the code in `tools/closeup/bay_state.py`. Where it contradicts the older dossiers (A1, A5 and S1 to S3 in
`lawtower_castle.md`, `myles_sargent.md`, `questrom_wheelock.md` and the checklist rows 100, 125, 173), this note wins.

STATED: published text or filing. SEEN: in a photograph (looked at only, nothing measured from Google, nothing copied into the game).
CITY: the city's roofprint data. ESTIMATE: ours, from proportions. All colours are by eye.

## Sources

| Building | Source |
|---|---|
| All | BU filing 2023-2033 (storeys, feet): https://www.bu.edu/community/files/2022/11/2023-2033-BU-CRC-IMPNF.pdf |
| All, heights only | "Boston Buildings with Roof Breaks", City Planning Department: https://data.boston.gov/dataset/boston-buildings-with-roof-breaks . Used as a check on heights and on which parts are lower. Its licence has NOT been checked: none of its outlines is in the game |
| Leventhal | https://www.goodyclancy.com/project/alan-and-sherry-leventhal-center/ ; https://www.bu.edu/articles/2015/leventhal-center-wins-boston-preservation-award/ |
| Glass room beside the Castle | https://www.traditionalbuilding.com/projects/bu-castle |
| BU Academy | https://www.bu.edu/articles/2026/campus-construction-projects-you-should-know-about/ ; https://www.bu.edu/cpo/2026/06/03/2026-summer-projects/ |
| Social Work | https://commons.wikimedia.org/wiki/File:BU_School_of_Social_Work,_May_2015.JPG ; https://www.bu.edu/articles/2023/14-major-bu-construction-projects |
| Sargent | https://commons.wikimedia.org/wiki/File:Sargent_College,_Boston_University,_Boston_MA.jpg ; https://www.bu.edu/sustainability/projects/sargent-college-lobby-and-classrooms |
| Wheelock | https://en.wikipedia.org/wiki/File:Boston_University_School_of_Education,_Boston_MA.jpg ; https://commons.wikimedia.org/wiki/File:BU_School_of_Management.JPG |

## What was built

| Building | Height | Shape and looks (SEEN unless marked) |
|---|---|---|
| Leventhal Center, `way/822625894` | rubble to 15.2 m (filed 50 ft; CITY 14.6), stair tower 16, plant room 18.3 | Blank limestone round the prow over a glass and slate ground storey on a rubble foot; rubble above with four wide windows; slot window; doors near the east end under a red canopy on one slate pier. Prow: terrace, rail, timber drum under a round-ended roof. River side: channel-glass stair, a bay of clear glass, a one-storey glass room in line with them (its 5.7 m depth is the map's stub; with 16.6 m of length it fits the STATED 2,500 sq ft; not in the map's outline, so it is recorded as a volume of its own) |
| Glass room, `way/1563657701` | 3.4 m, guard to 4.5 | STATED "simple glass box" of about 1,000 sq ft with a terrace on top. The 12.2 m block of the map is gone. It stands against the Castle's river wall as the game draws it |
| BU Academy, `way/29922737` | 12.0 m (CITY) | Two tall storeys; three bays to the lawn (counted), five to University Road (ESTIMATE); fluted piers, ribbed panels, a shell over each pier and sea life between (our own drawing), plain top course; the way in at the west end of the south wall |
| Social Work, `way/29631663` (264) and `way/822626746` (270) | 17.7 m (filed 58 ft; CITY 18.5) | Buff brick on grooved pale stone; round bay at the court's corner, three-sided bays, hoods over the first floor's windows, deep cornice, green fire escapes, door in the court behind a two-column porch. 270 is the mirror image of 264, which is the one photographed |
| Sargent, `way/29579939` | 22.9 m (filed 75 ft; CITY 24.4) | One box of six storeys, no low wing. Two end windows and four groups a storey (counted; places ESTIMATE); a pale bar in each opening, stone sills; arcade with sunk brick panels; flat stone portico; blank west wall |
| Wheelock, `way/277435862` | 15.8 m, corner 11.4 (CITY 15.8 and 11.2 to 11.5), plant room 20.8 | Red-tan brick, dark single sashes, white keystones and sills; eleven window columns and four at the corner; arched stone doorway in a slightly proud bay under a small pediment |

Leventhal's and the glass room's night look follows the photographs (warm glass, limestone dark). No night photograph of the other four was
found: they have ordinary scattered windows.

## NOT RESOLVED

- Leventhal: the real footway before the doors is about twice as wide as the game's (kerb 1.9 m from the wall, from one width for the
  whole street), so canopy and pier are drawn 2.5 and 1.65 m deep and not the 3.5 to 4 m of the photographs. Whoever corrects the kerb there
  may put them back (`leventhal` in `tools/closeup/bay_state.py`: `cd`, `PIER`).
- Leventhal: exact heights, sizes of canopy and pier, depth of the glass room, ground floor at the back of the prow.
- Glass room: exact place and length. The Castle's own river wall is probably drawn about 6 m too far north (the map has it at
  y 111 to 113, the city's main wall is near y 105.7). The Castle was not touched: whoever changes it must move this room too.
- Academy: 12.0 m against the filed 46 ft and three storeys; where a third storey is; bays of the east, north and west walls (same bay by
  length, plain); which leaf of the entrance opens; the mural on the west wall (left off); the order of the frieze's panels.
- Social Work: whether the fire escapes outlived the 2023 repairs; 270's door; outer side walls and south ends (plain, same rows); exact place
  of the porch (4 m either way).
- Sargent: rear and east walls; the outside of the entrance since 2023; a red strip over the old doors (left off); the roof plant, about to be renewed.
- Wheelock: Silber Way, alley and west walls (the avenue's rows go on); plan of the plant room; what the filed B+8 and 85 ft mean; the door leaves.

Left out on purpose: every sign, name, flag and banner, window air conditioners, the Academy's ramp and handrails, planted strips.

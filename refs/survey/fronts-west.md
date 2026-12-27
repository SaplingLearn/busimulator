# The bare fronts west of the drum: what was seen

Written 27 December 2026 for `tools/closeup/fronts_west.py`. SEEN: in a photograph, for looking only. LIDAR: public survey points.
READ: in a text. ESTIMATE: ours. **Widths, counts and places along a wall are ESTIMATES by eye throughout**; heights are LIDAR
where the table says so. No name, number, letter or sign is built: those fields are blank. Where this note differs from
`arena_fitrec*.md`, `west-front.md` or the comments that `auto_row.py` used to have, this one is the newer.

## Sources

- City of Boston sign inventory photographs, 2023-10 to 2026-11, picked by position (the signs are the subject, the walls behind them the use).
- KartaView sequence 1261583, frames 36-76, a drive east along Commonwealth Avenue in July 2018 (CC BY-SA).
- USGS 3DEP lidar MA_CentralEastern_1_2021, points read directly. Heights below are metres above the pavement at the building.

## Built anew: the old rules had the wrong building

| Building | It was | LIDAR | SEEN | ESTIMATE |
|---|---|---|---|---|
| 950 Commonwealth Ave, `way/29827118` | brick, four storeys, 14.6 m | one storey, roof 5.4, bits to 6.1 | dark metal band over a row of glazed service doors between pale posts; plain pale wall at the west end; the east wing glass on two sides under a taller, forward band. Band green in 2018, slate blue in 2023: slate is built | seven doors; the shop door's place; both end walls and the back |
| 966, `way/29941560` | brick, three storeys, 11 m | one storey, 5.1-5.6 | the band in two tones, posts with dark feet, broad dark doors: the west end only, trees hide the rest | the number of doors, the glazed counter at the east end, three walls |
| 972, `way/29904687` | brick, two storeys, 9.7 m | wing on the avenue 5.5, range behind it 5.2 | beige brick band with a white edge going round a glass corner, bronze metal, brown brick pier at both ends of the glass, the door set back beside the eastern one; the range: white sectional doors, most with one strip of glass, one of glass throughout, wood-coloured posts, small lamps, a buff chimney | nine doors; the chimney's place and height; the back |
| 949, `way/408045401` | red brick, two storeys, 8.5 m throughout | in front (south of z -204) 4.2-4.7, behind 8.2-8.6 | tan brick; stucco corner with a thin steel canopy; black windows with one low bar, soldier courses, black lamps; on the avenue a stone-faced entry under a red fascia and a letter board, a black standing-seam eave, a painted red panel; the stages: patterned brick over a stone band | the size of the patterns; the stages' doors, louvre, cabinet; west and north |
| 285 Babcock St (Case), `way/29904697` | concrete office block with rows of windows, 15.8 m | ice hall 8.6, gymnasium 18.4, hall 16.2, towers 21.1 and 21.3, south part 12.9 | dark red-brown brick; the upper half of the long wall white ribbed metal with a yellowish edge; brick tower with a metal cap; hall with two upright light boxes, its foot set back; white canopy with a face that leans in; aluminium doors in a glass wall; a brick pier against 277's podium; a red door further north | where the metal starts (8.2); everything north, east and south |

The insides of 949, 950, 966 and 972 (`tools/interiors/_auto/b_*.py`) follow these storeys; they are invented rooms (ESTIMATE): a tyre shop
and service bays in the garages, a theatre behind the stone entry of 949 and a shop in its glass corner.

The hall of 285 is built out to the podium of 277 as in the photograph and the lidar; the map leaves a slot of 4 m between the two outlines.

## Dressed

| Wall | SEEN | built, and what of it is an ESTIMATE |
|---|---|---|
| Arena, Harry Agganis Way, `way/102384832` | a strip of pale metal from base to top; under it an entrance in the precast below a thin canopy; north of it seven blind squares in the brick, bare leaning poles between them, broad windows under them; tall dark lamps with a rust-coloured head; a tan steel door, bell, fire connection, small boxes and plates | all of it. The places along the wall, seven windows (one under each square), the size of the squares |
| 277 Babcock St (Rich), `way/29680668` | no pink ribs down to the pavement: square concrete slabs in four rows, over them a band of small rounded openings with bluish glass, a lip, a white cap; a grey steel door | five rows of square openings; the street falls 1.5 m along this wall and the game's does not, so the heights are fitted to the storeys (LIDAR: podium 10.0 over the low end) |
| FitRec, Buick Street and north, `way/102385045` | slim white louvred lamps, upright, near the avenue | the same lamps further on, grilles, cameras, overflow mouths: ESTIMATE. Nothing below 2.3 m, the ground there is to be lowered |
| Langsam Garage, `way/1026274040` | nothing; READ: brick and limestone | stone sills and heads, wires, strip lights, lamps, pipes: ESTIMATE |
| 1039 Commonwealth Ave, `way/109337434` | ribbed off-white fascia with a broad green stripe, rubble stone piers | yes |
| 1030, `way/1119478976` | door in a pale classical surround next to 1028, white metal fascia with bolts, alarm, camera, moulding under the big window | yes |
| 1032, `way/1119478975` | pale plaster, dark fascia | two lamps, the wall on the lane: ESTIMATE |

## Not built

- 285: the raised landing before the doors with its steps, rails and planter (the real street falls there; it needs `street-solids.js`
  and the collision steps), the red post.
- 950 and 966: hedge and low black railing along the pavement; pole signs (signs team).
- 949: the rails at the side door. (Its fascia, letter board and red square carry words now, `signs_table.py`: PLAYHOUSE, TONIGHT 8 PM, CHICKEN TENDERS; invented words, the places as seen.)

## NOT RESOLVED

- 966: its eastern two thirds. FitRec: doors on Buick Street and to the north. Garage: the way in, the brick's colour.
- 285: north, east and south walls. 277: the podium's northern end behind the pier. 273 and 275 towards the lane: not looked at.
- 996, side walls: in no photograph, left as they are. 1035: known from renderings only, left as it is.

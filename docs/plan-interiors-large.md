# The large buildings without an inside: what is left, in which order

1 January 2027. Of the 490 buildings in `tools/interiors/facades.json`, 363 had an inside and 127 had none. The first batch gave three of them one, the second four,
and the college of arts and sciences came on the same day (`cas.py`); two of the schools followed on 2 January, so 117 are left. How an inside is made: `docs/plan-interiors.md` (the contract) and `docs/interiors-kit.md`.

**Who can be entered at all.** The player stays within `BORDER` (`src/world-edge.js`). 27 of the 117 lie wholly outside it (group 9): nobody ever
reaches their doors, so they need no inside. Another 16 within it are open structures or have no door the outside draws (group 8).
That leaves 74 to build, of which about 35 are large.

Areas are of the ground floor, from the outline. "Doors" are those the outside draws.

## Order

| | Group | Buildings to build | Why here |
|---|---|---|---|
| 1 | Small halls and rooms of the university | 3, **built** | Tries the sloped floors, galleries and tiers that the larger ones need |
| 2 | Arts and performance | 4, **built** | Same pieces as 1 (seats, stages, tiers); each of them is something to find |
| 3 | The schools along the avenue | 6, 2 **built** | On the way of every player; much is repeated floors |
| 4 | Science buildings | 12 | One set of furniture for all; laboratories stay closed doors, so lobbies, corridors, class rooms and lounges |
| 5 | Students' services and the riverside | 5 | Small, close to things already built |
| 6 | Sport in the west | 5 | Very large rooms with little in them; the arena's and the recreation center's pieces serve again |
| 7 | Kenmore, flats and shops | 46 | Mostly by rule (`_block.py`, `_plans.py`): many in one go, each of them less to see |
| 8 | Open structures and houses without a door | 16 | Nothing to build, or a door has to be found for the outside first |
| 9 | Outside the border | 27 | Never |

## 1. Small halls and rooms of the university (built)

| Building | Inside |
|---|---|
| way/337210330, the domed auditorium, 602 Commonwealth Avenue | `tools/interiors/auditorium.py`: foyer, hall with 685 seats, gallery |
| way/316156068, the classroom building, 565 Commonwealth Avenue | `tools/interiors/kenmore_class.py`: two lobbies, lecture hall (203), tiered room (68), four class rooms, washrooms |
| way/29887049, the Tudor house, 225 Bay State Road | `tools/interiors/castle.py`: great hall with stair and gallery, library, dining room, music room, parlour, one room upstairs. Not built: the floor below, the rest upstairs |

## 2. Arts and performance (built)

| Building | Inside |
|---|---|
| way/825285416, the studio theatre, 820 Commonwealth Avenue | `tools/interiors/booth.py`: lobby with mezzanine, theatre of 250 seats, scene, paint and costume shops, corridor of 87 m, two class rooms |
| way/1007090940, the performance center, 685 Commonwealth Avenue | `tools/interiors/hayden.py`: two foyers, hall with 515 seats and balcony, stage, six class rooms in the wings |
| way/29680728, the college of the arts, 855 Commonwealth Avenue, and way/29580360, the wing behind it | `tools/interiors/fine_arts.py`: both ground floors with gallery, movement, painting, modelling and print studios, music rooms. Not built: the floors above |

## 3. The schools along the avenue

| Building | m2 | Doors |
|---|---|---|
| way/1007090941 Stone Science Building | 1,037 | 1 |
| way/485223500 Redstone Building, law | 2,324 | 3 |
| way/485223499 law tower | 875 (105 m high) | 1 |
| way/277435862 Wheelock College | 1,422 | 3 |
| way/29922737 the academy | 2,883 | 2 |
| way/29680807 Cummington Mall, west | 2,744 | 9 |

| Built | Inside |
|---|---|
| way/29787983, the college of communication, 640 Commonwealth Avenue | `tools/interiors/communication.py`: three floors with lecture hall (240), lounges, class rooms, two studios, edit bays, rooms with microphones, radio station. Not built: the basement |
| way/29579939, the college of health and rehabilitation sciences, 635 Commonwealth Avenue | `tools/interiors/sargent.py`: three floors with lobby, class rooms, a room to practise treatment in, study center with four quiet rooms, lounges. Not built: the floors above |

The two law buildings join on several floors and are one piece of work. The Stone Science Building (675) goes on from the corridors of the college of arts and sciences
(`cas.py`, built) through way/1007090940 (`hayden.py`).

## 4. Science buildings

| Building | m2 | Doors |
|---|---|---|
| way/29638497 Metcalf Science Center | 4,871 | 1 |
| way/29581513 Photonics Center | 2,446 | 1 |
| way/29630569 Physics and Biology Research | 2,024 | 3 |
| way/337489367 Integrated Life Sciences and Engineering | 1,804 | 5 |
| way/697017104 Life Science and Engineering | 1,402 | 2 |
| way/697017102, way/697017103, way/29825269, way/29680831, way/221299025, way/221299026, way/1189269258: Cummington Mall | 781 to 1,125 | 1 to 4 each |

## 5. Students' services and the riverside

| Building | m2 | Doors |
|---|---|---|
| way/316156069 Yawkey Center | 2,078 | 5 |
| way/822625894 Leventhal Center | 378 | 1 |
| way/1563657701 the pub behind the Tudor house | 119 | 4 |
| relation/9685995 Catholic Center | 141 | 1 |
| relation/9685913 the church on Beacon Street | 718 | 6 |

## 6. Sport in the west

| Building | m2 | Doors |
|---|---|---|
| way/29930171 Track and Tennis Center | 7,578 | 1 |
| way/29940991 Ashford Street | 5,100 | 2 |
| way/29904697 Case Center | 4,853 | 8 |
| way/29887815 Babcock Street | 3,835 | 6 |
| way/29888004 Buick Street | 2,611 | 1 |

## 7. Kenmore, flats and shops

- Large ones: way/93458629 (the hotel's wing on Newbury Street), way/286531247 (hotel on Beacon Street), way/1188211556 (offices on the square),
  way/29613388, way/29718583, relation/11293728, way/29806578, way/1282655709 (flats and towers: lobbies and corridors, flats stay closed).
- West of Packard's Corner and Babcock Street: relation/65401, way/29927955, way/109337434, way/29629463, way/29680723, way/29637604, way/408045323,
  way/1051737242, way/408045296, way/408045227, way/1119478974, way/1119478980.
- Kenmore and Charlesgate, small: way/29949187, way/485214628, way/485214631, way/29802508, way/29626354, relation/9712509, relation/9712511, relation/9712508,
  relation/9712510, relation/9712503, relation/9712514, relation/9712515, relation/9712516, relation/9679641, relation/9679642, way/825276175, way/825276185.
- Beacon Street: way/29513109, relation/9685917, way/1258740883, way/1258740891. Newbury Street: way/29863510, way/825276173 (way/825276172, way/825276178,
  way/822618764 are the same by rule).

## 8. Open structures, and houses without a door

- Open by design, one walks through them as they are: way/1007090934 and way/1007090938 (arcades), way/308329579 (canopy), way/1284919694 (loading dock),
  way/1026274040 (garage), way/813732837 (link over the yard).
- Too small: way/835548605 (booth), way/832992981 and way/835548607 (lift houses).
- No door that the outside draws, or none that can be reached: way/212129920 (a public lobby at most), way/408045321, way/408045237, way/29586325,
  way/825276170 and way/825276177, relation/9712520.

## 9. Outside the border

relation/18354422 (the ballpark), way/148755803, way/813954295, way/29715163, way/29576125, way/814049072, way/29553902, way/29744570, way/408045465, way/814049074,
way/29715237, way/814982634, way/814049073, way/814049075, way/1235203387, way/1051737245, way/696017180, way/1051737246, way/1051737248, way/1051737247,
way/1051737249, relation/9685931, way/1272611477, relation/9685926, relation/9685928, way/722271645, way/327674129.

## What the next batches have to watch

- `public/interiors/kit.bin` stands at 1.52 MB, a little over its limit of 1.5 MB in `docs/plan-interiors.md`. New furniture must replace something, be drawn into its room
  (`I.mesh`), or the limit has to be raised. All insides together take 11.0 of 25 MB. The second batch is made of what was there and `I.mesh` alone.
- A hall that rises through several floors, a sloped floor and a gallery can be copied from `auditorium.py`; tiers with tables from `kenmore_class.py`.
- Class rooms have streams of people when a class ends: after new ones run `node tools/make_class_doors.mjs` (`npm test` says so).
- Before a building is begun, look whether its door can be reached. The Tudor house stood behind a closed garden gate.

# Insides: where they stand (2026-12-26)

Branch `realism/interiors`, built on `claude/realism-pass` at 9fd0854. Read `docs/interiors-kit.md` first (a worked example that builds as it
stands), then `docs/plan-interiors.md` (the rules, every call, the file format).

## Done
- The engine: walk in through the real front door, stairs, lifts, doors, light by day and night, `?inside=<osm id>`.
- The shared kit of furniture and fittings.
- 264 row houses and Marsh Chapel: 11,451 rooms, 7.0 MB in all.

The scores of these 265 were given by the builder, mostly from the automatic test. Nobody else has judged them, and only 27 of the 264
houses were looked at in pictures then, and 34 on 2026-12-26 inside today's game.

## Left: 67 of the first 332 buildings

**Car showrooms, garages and other automatic types (`auto`, 37)**: way/29580235 (996 Commonwealth Avenue), way/29591283 (1010 Commonwealth Avenue), way/29630322 (957 Commonwealth Avenue), way/29822911 (881 Commonwealth Avenue), way/29823830 (916;918;920;922 Commonwealth Avenue), way/29827118 (950 Commonwealth Avenue), way/29828853 (989 Commonwealth Avenue), way/29889824, way/29904687 (972 Commonwealth Avenue), way/29930124 (985 Commonwealth Avenue), way/29932285 (910 Commonwealth Avenue), way/29941560 (966 Commonwealth Avenue), way/212272917 (860;872 Commonwealth Avenue), way/212273577, way/300843497 (930 Commonwealth Avenue), way/408045310 (963;965;967;969 Commonwealth Avenue), way/408045354 (971;973;975 Commonwealth Avenue), way/408045393 (961 Commonwealth Avenue), way/408045401 (949 Commonwealth Avenue), way/468538536 (730;736;738;740;744 Commonwealth Avenue), way/985664753 (850 Commonwealth Avenue), way/1119478978 (1022;1024 Commonwealth Avenue), way/1189678818, way/1189678819 (890 Commonwealth Avenue), way/1189678820 (888 Commonwealth Avenue), way/1189678823, way/1189678824, way/1189678825, way/1189678827 (940 Commonwealth Avenue), way/1189678829 (830,832,840,846,846A Commonwealth Avenue), way/1189678830 (163,167,169,171,173 Amory Street), way/1235201680 (730 Commonwealth Avenue), way/1235201681 (15 Saint Mary's Street), way/29513001 (Boston University Engineering Product Innovation Center), relation/65269 (808 Commonwealth Avenue), way/29939094 (Boston University College of General Studies), way/1189678822 (School of Hospitality Administration (SHA)).

**Apartment buildings and shops (`flats_shops`, 12)**: way/29559484 (660 Beacon Street), way/485216309, way/485216311, way/485216313, way/485216314, relation/9686033, relation/9686032, way/1189253160 (722;726 Commonwealth Avenue), way/1189253162 (714 Commonwealth Avenue), way/1189253163 (712 Commonwealth Avenue), way/1189253164 (710 Commonwealth Avenue), way/1189253165 (708 Commonwealth Avenue).

**Other generic buildings (`generic`, 15)**: way/29584368 (12 Arundel Street), way/29635363 (141 Carlton Street), way/29786804 (Boston University Sailing Pavilion), way/29793571 (BU Children's Center), way/29820161 (150 Mountfort Street), way/212272574, relation/65059, relation/9685954, way/29588011 (25;23 Aberdeen Street), way/29680834, way/29792470 (19;21 Aberdeen Street), way/29793580 (53 Worthington Road), way/29949141, way/263551761 (DeWolfe Boathouse), relation/9685889 (838 Beacon Street).

**School of Theology and the two arcades (`chapel_theology`, 3)**: way/1007090934, way/1007090938, way/1007090933 (School of Theology).

Unfinished code for the first three groups is in `tools/interiors/_drafts/`.

## Left: the other 120 buildings
The schools, halls, science, sport, Kenmore and landmark buildings. No inside has been started. Build an inside only after its outside is
finished: doors, windows and storeys come from the outside by themselves.

## The way in (2026-12-26)
The outsides were redrawn after the 265 insides had been built: 72 of them no longer fitted. Now the way in follows the drawn door by
itself (`docs/interiors-kit.md`, "The way in"):
- The vestibule lies at the height of the drawn threshold, and as many steps as are needed lead up inside it to the hall. A shop's floor
  is as high as its threshold.
- Only doors to the street count as front doors. A yard door is a way in where a hall, a kitchen or a shop lies behind it at the same
  height; otherwise it stays closed.
- In a row, each house gets the door that is drawn before it. A house without a door is one with its neighbour (way/697017063).
- way/29631663 and way/822626746 are blocks with floors of their own (`FLOORS` in `_rows_data.py`): their windows do not stand at the
  usual heights.
- The chapel takes its floor from the threshold and its windows from the outside.

## Known faults
- 3,573 of the 15,205 windows of the row houses have no room behind them: 3,050 in the 27 wide blocks, where most flats are closed
  doors, the rest at corner towers and canted corners outside of the plan's right angles (most: relation/9685985 half of them,
  relation/9685966 44 percent, way/871988068 38). From outside nothing shows.
- relation/9712512 and 9712513 have no door between them: only closets, washrooms and bedrooms touch there.
- way/29802915 has 268,499 triangles of furniture on one floor, but in five separate houses: at most 59,560 can be seen together.
- No stairs inside a round void. A front door set back more than about 3 m is not supported by `I.entry`.
- Rows of seats save bytes, not triangles. The arena and the large halls need rows of seats as parts of their own.
- 26 buildings have no drawn front door (list in `docs/plan-interiors.md`); their modules have to place it.
- The frame rate on a real graphics card was never measured.

## After an outside changes
    npm run buildings
    python3 tools/make_interiors.py --jobs 3
    node tools/test_interiors.mjs
`npm run buildings` also renews `tools/interiors/facades.json`. If a merge touches
`public/interiors/kit.bin` or `index.json`, take either side and run the generator again.

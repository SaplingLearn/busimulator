# Insides: where they stand (2026-12-26)

Read `docs/interiors-kit.md` first (a worked example that builds as it
stands), then `docs/plan-interiors.md` (the rules, every call, the file format).

## Done
- The engine: walk in through the real front door, stairs, lifts, doors, light by day and night, `?inside=<osm id>`.
- The shared kit of furniture and fittings.
- 264 row houses and Marsh Chapel: 11,451 rooms, 7.0 MB in all.
- The former car showrooms, garages and other automatic types (`auto`, 37 buildings, 2026-12-26): 1,529 rooms, 1.40 MB.
  `tools/interiors/auto.py` lists them; `tools/interiors/_auto/base.py` lays a floor out from cells, `uses.py`, `learn.py`, `work.py` and
  `trade.py` furnish the kinds of room, the `b_*.py` files hold one plan per building.
- Apartment buildings and shops (`flats_shops.py`, 12), other generic buildings (`generic.py`, 15) and the School of Theology (`theology.py`),
  2026-12-26. The two open arcades beside it (way/1007090934, way/1007090938) have nothing inside.

That is every one of the first 332 buildings. The scores of the houses and the chapel (265) were given by the builder, mostly from the
automatic test; 27 of the 264 houses were looked at in pictures then, and 34 on 2026-12-26 inside today's game.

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
    npm run interiors                    draws only the buildings that changed; exit code 1 and a list if one is faulty
    node tools/test_interiors.mjs
    node tools/test_doors.mjs            every front door, reached from the street past everything that stands there
`npm run buildings` also renews `tools/interiors/facades.json`. If a merge touches
`public/interiors/kit.bin` or `index.json`, take either side and run the generator again.

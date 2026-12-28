# Student Village I and II inside: finished

Branch `area-stuvi-inside`, on top of 52004e3. Sources, and what is READ, LOOK, OWNER or ESTIMATE: `refs/survey/stuvi-inside.md`.
Code: `tools/interiors/stuvi.py`, `_stuvi_rooms.py`, `_stuvi_kit.py`, `stuvi_two.py`; the old insides in `food_west.py` and `dorms_west.py` are gone.

## Student Village I, 10 Buick Street

- Before: one made-up ground floor with shops. Now 19 floors, 139 rooms, 61 kB.
- Court level: lobby after photographs (herringbone maple, red runner, two rows of ringed columns, slatted windows, desk, stair down before a
  window), market with cafe, letter boxes, common room, lounge.
- Lower level: study rooms, laundry, residence hall office, meeting rooms, students' lounge, practice room, bicycles, snacks; two doors to the north court.
- Floors 2 to 17: lift halls, stairs, corridors with notice boards, pictures, plants, mats. The link up to the ninth. The 18th: the great hall.
- **No flat can be entered** (owner, 28 December 2026): each is a shut door with nothing behind it, on the court level too. The furnished flats of an
  earlier state, their file and their kit parts are deleted. From outside their windows show the usual made-up rooms.

## Student Village II, 33 Harry Agganis Way

- Lobby after photographs (metal pillars, copper-brown ceiling, red-orange wall, black and white panels, round sofa), lift hall in maple.
  The other rooms of that floor are where they were. 25 rooms on 2 floors, 23 kB. The floors above are not built and no lift goes there.
- New level below by stair and lift: bicycles, storage, games, practice, recycling. NO SOURCE says what is there: all ESTIMATE.
- The practice room below is half as large as in the first state, and both are light instead of dark.

## Changes outside the two houses

- `src/interiors-world.js`, `src/interiors.js`: a door on ground lower than the house's own has its own `foot` (`tools/test_interiors.mjs` knows it).
- `src/building-glass.js`: where a real room lies behind the glass, blinds stay up and curtains away also when the wall is one of a home.
  Before, one lobby window showed drawn blinds. This holds for every house with an inside.
- `tools/closeup/stuvi.py`: two ground windows at the market's south end.

## Tests

On the final build: insides (both, 419 checks), front doors (all 6), people inside (478 seats, 54 standing places, 29 rooms), front glass, glass life, light cells, land:
passed; light inside (all 360 buildings): passed.
On the state before the flats came out: collision, and the robot at both entrances: nothing of the worst kind, but 29 lesser findings near Student Village I whose
origin was not looked into. The robot was not run again.
In the pictures: at most 58 draw calls and 383,000 triangles inside, 78,000 of them the inside's own.

## Still not right

- The north court is flooded with light at 21:00, much brighter than the court above. Not looked into; not known whether it was so before.
- The market stands empty at 21:00, its pay desk too, while its sign shines.
- Corridors are long and plain; every floor is alike.
- The builder warns of 631 windows with no room behind them: those of the flats, as intended.

## For the merge

`buildings`, `interiors`, `fronts`, `collision`, then what depends on `buildings`. The branch holds its own baked files; bake them anew instead of merging them.

## Open questions

At the end of `refs/survey/stuvi-inside.md`.

# Crew alleys: stairs, railings, walls, timber poles, docks, car parks, street works

Jobs 97 to 102 and 113. Branch `realism/alleys`, made from `realism/streets-next` with its kerb and parking fixes (509b068) merged in.

## What was built

| Part (`tools/streets/parts/`) | What | Places from |
|---|---|---|
| `steps_rails` | 51 pieces of stairs: risers, pale worn noses, mended treads, side walls, grey pipe rails | the map's flights; its riser count where it has one, else one every 0.4 m |
| `railings` | iron railings, bar fences, chain-link, one board fence, 188 straight pieces | the map's fences with their heights |
| `low_walls` | brick, stone and concrete walls with caps, 69 pieces | the map's walls |
| `utility_poles` | 45 timber poles with arm, insulators, pins, some with a transformer or a pipe; wires, drops to houses | streets where such poles were seen; the place along the street is a rule |
| `loading_docks` | roller doors, bumpers, yellow bollards, pipe rails, height bars | the map's docks and garage mouths |
| `bay_lines` | 2,433 worn yellow lines | both sides of the mapped aisles in mapped car parks |
| `alley_floor` | grates and cut patches in back lanes | rule |
| `street_works` | cones, a drum and a folded barrier put aside, at most ten places, 150 m apart | rule |

Shared: `tools/streets/alleys.mjs` (what is in the way of a walk line, lane, ramp or wall), `tools/streets/alleys.json` (the data, made by
`make_alleys_data.mjs` from the study's `places/service.json` and the map snapshot).

## Stairs: the ground stays flat

The campus is flat, so a flight cannot climb to anything. Each tread is a low wedge, 0.11 m high at its nose and level with the paving at its
back. From below one sees risers, from above noses. The feet follow: `src/street-steps.js` is added to `places.groundY`, for the player and
for walkers. The largest step is 0.15 m, the side walls; the player can take 0.25. The real rise of a flight is not shown.

Left out: stairs on bridges and decks, iron stairs (crew river), flights inside building models or on a road. The chapel flights down to the
lawn are marked below ground in the map and are among them.

## Seen from afar

`src/street-lines.js`: poles, wires, fences and walls in one batch, one draw call, no shadows. Poles are seen to 420 m, wires to 170 m,
fences and walls to 150 m. It reads the head of `streets-close.bin`, so far and near shapes stand in the same place.

## Cost, high preset, headless: calls and triangles

| View | without these parts | with them |
|---|---|---|
| Kenmore busway, west, 18:00 | 58, 527,414 | 59, 533,158 |
| Bridge, east, 17:30 | 58, 457,177 | 61, 473,855 |
| Avenue at Blandford St, east, 18:00 | 55, 389,067 | 55, 390,351 |
| the same, west | 59, 422,227 | 59, 422,481 |
| Avenue at Marsh Plaza, east, 13:00 | 56, 382,606 | 56, 379,050 |
| from 90 m up | 49, 429,911 | 50, 429,929 |
| Ashford Street, 13:00 | 41, 368,547 | 42, 371,751 |

One new draw call where something of it is in sight. Cars and people were not frozen between the two runs, so a few thousand triangles either way are
chance (one view got lighter). The bridge view went up by more than one call; how much of that is this crew's was not traced. Kenmore
and the bridge were over the 450,000 already. The baked file grows from 4.1 to 5.0 MB zipped.

## Tests

`npm test` passes once on the merged state, all suites, the robot's quick run included: 686 places, 264 explained, nothing of the worst kind.
Before that merge the robot was run with and without these parts: 843 against 840 places. `streets:check`: 29 parts, all good.
Pictures looked at: 14 views by day and 3 at 21:00 in the game, look sheets at 0.5, 2, 10 and 50 m for stairs, poles, docks and works only. The robot
walks the stairs; nobody has played them by hand.

## Files changed outside this crew's own

- `tools/streets/bake.mjs`, `builder.mjs`, `tools/bake_streets.mjs`: a part may export `floor(S)` and `lines(S)` (called `far(S)` before the join; `far(S, out)` is planting's now); both go into the head of the file.
- `src/streets.js`, `src/main.js`, `src/people-places.js` (`setStairs`): read them.
- `tools/robot/world.mjs`, `tools/robot/drawn.mjs`: the robot now loads the close tier. Before, it did not know what any part calls solid.
  It takes a part's solids as what is drawn there, so it cannot find a solid without a drawing; `check_streets.mjs` finds the reverse.

## For whoever joins this

- Bake with `npm run streets` before the robot runs, or it does not see the stairs, fences and poles.
- Fences open where a walk, lane or mapped gate goes through. A closed ring without a gate keeps a 1.3 m gap.
- Fences along the tram line, bins, steel plates, the parkway and the turnpike's barriers are left to the other crews.
- `CLAUDE.md` has no line about these files yet.

## Not done, or not right

- The dock on Blandford Mall (548, 140) is not drawn: the building model has windows there.
- Doors sit on the wall of the model, nothing is cut into it. Bay lines, stairs and floors end at the close tier's edge (40 m at high).
- Pole places, drains, patches and works are rules, not records. No guy wires, no knee posts with chains, no wheel stops, no booths.
- Nobody who did not build it has looked at it or scored it.

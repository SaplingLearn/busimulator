# The arena, round two (branch area-arena-two)

Follows `area-arena-inside.md`. Way/102384832, game nights Friday and Saturday.

## What changed

- **Spectators, three kinds.** Up to 7 m (15 at most) people of the streets' crowd; from there to at most 25 m a body of 202 triangles made at the
  start from the same torso, arms and legs with a head of its own (`createNear` in `src/arena/bodies.js`, one draw call); beyond, the simple ones,
  now 8 to 16 triangles by the side they are seen from. The last two dissolve into each other in a dither between, each person a little earlier or later.
  How far the finer ones reach follows the triangles left (`NIGHT.most`, `reach` in `src/arena/index.js`): 25 m in most views, 16 to 24 m in the widest.
- **Rows.** Who sits where the player comes along the row gets up and steps 14 cm back, then sits down again. The seats' solid is 6 cm deeper, so the player keeps clear.
- **Draw calls.** Outdoor pieces nobody misses through a pane are not drawn from inside, and up to six more go one at a time while a picture is
  over 57 calls (`LADDER` in `src/interiors.js`). This holds for every building with an inside.
- **A goal.** Red lamps behind both nets, all boards and the ring flash GOAL! in two colours, the stands get up with their arms raised.
- **West side.** A small lobby behind the side doors, and six offices with a corridor behind the low windows: locked, seen from outside only (ESTIMATE, all of it).
  `tools/test_interiors.mjs` now accepts a room that cannot be walked to if every way into it is a locked door.

## Measured (high, stands full, NVIDIA card, clock running)

| View | draw calls | triangles | from the inside |
|---|---|---|---|
| over the south end, the widest | 42 | 296,224 | 238,701 |
| into the faces of a side stand | 58 | 348,112 | 152,828 |
| from the ice's edge (before the shoulders were added) | 58 | 413,401 | 203,986 |
| behind the goal (before the shoulders were added) | 57 | 348,281 | 164,492 |
| walk from the concourse along a row and back, at most | 45 | 292,991 | 223,592 |
| lobby, east hall, foot of the stair, side lobby, 8 directions each | 59 at most (was 73 to 77) | 335,647 | 36,766 |

The arena's file is 109 kB, `kit.bin` 1,472 kB as before.

## Not right yet

- In the widest views the finer bodies end at 16 to 24 m, not 25.
- The finer bodies from 7 m have plain faces (eyes and mouth only) and hair cut in hard steps at the temple; caps have no peak. Next to a real
  crowd figure one sees the difference when more than 15 people are within 7 m.
- In the dissolve a person is dotted for the moment it takes.
- From across the street the offices show the made-up room of an office; the real one shows from nearby.
- Two windows at the north-west corner have a wall behind them and keep the made-up room of an office (17 before).
- What the first report lists otherwise.

## What the merge needs

`interiors` (kit: the seats' solid) and `fronts`; no `buildings`, `collision` or `streets`. `src/interiors.js` is shared: look at one other inside.

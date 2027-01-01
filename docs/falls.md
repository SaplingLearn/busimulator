# Falling over

Who runs into somebody, or is run into, falls: a loose body, no canned lie-down. Slapstick only: nobody is hurt, everybody gets up again,
says "I'm fine!" now and then and goes on with what he did.

| File | What |
|---|---|
| `src/fall-body.js` | the body: 14 points and their ties (verlet, 120 steps a second), joint limits, ground, walls, rails, cars; lying, getting up, dusting off; the stagger. Knows no crowd and no player |
| `src/falls.js` | when (`HIT`, all speeds in one place), whose body, the way back, those who look on, lines, sounds, dropped cups and papers; the player's own falls |
| `src/crowd.js` | `LIVE` 8 poses that are sent each picture (rows after the baked ones), `setLive`, `setFelled` |
| `src/people-sim.js` | `fell(slot, look, x, z, h, s)`: a walker lies there for `s` seconds, is in everybody's way, then goes on |

## When

| | |
|---|---|
| on foot, walking (3 m/s) | nobody falls; half a step aside |
| running, closing at 3 m/s and more | the other staggers; from 4.5 he falls and the player staggers; from 6.8, or the second one within 1.5 s, both fall. Glancing blows count for less |
| bike, closing at 2.5 | the other staggers; from 4.5 both go down, the bike lies beside the rider and can be taken again |
| bike at 4.6 against a wall or a car | off it; slower it rolls back a little (`bounces` in `src/player.js`) |
| car, W held (or a thumb pushed ahead), over 4 m/s | it does not brake for people: they go over the bonnet or aside, each costs it 12 % and 0.8 m/s |
| car, pedal let go, S, or under 4 m/s | it brakes by itself as before and stops before them (16 m/s² at most; what it still touches over 2.5 m/s goes over) |
| a parked car that somebody has pushed, or his own sideways after a blow, sliding at 2.5 m/s and more (`swept`) | who stands in its way goes over, slower: staggers |
| a car, bus or trolley at 3.5 against the player | he flies aside; slower ones push him |
| let go in the air, 13 m/s at the ground (some 4 m) | he rolls over it |
| flying at 6 m/s into people | they fall |
| indoors | the same at 0.7 times the speeds, and only those who stand: nobody at a table, on a path or on a machine |

The player has his legs back after 2 s at most, about 1.3 with any key or a finger put down on the stick. The camera follows him as he walks: it does not turn or roll.

## Rules

- Never more than 8 of the crowd at once (`LIVE`), and the player: a new one makes the oldest get up at once.
- A walker lies in the simulation too: a message to the worker (`docs/worker.md`), a call without it. His own way goes on from where he got up.
- Everybody else (happenings, errands, encounters, rooms, cyclists) is only DRAWN elsewhere and walks back to his place. What he
  belongs to notices nothing, so nobody can lose his part; `falls.vacant(x, z)` says that his place is empty meanwhile.
  If the player stands in that place, or before him on the way, he waits; what he did there (`own`) he does again once he is back.
- He gets up on free ground only: no wall, not on the rails, not in a car (`settle` in `src/fall-body.js` looks round for it). Between two tracks, with nothing free within 3 m: up where he lies, then some quick steps off them (`off` in `START`, 6 m at most; not the player).
- A joint at its limit must not give speed (`nudge`, `stopAlong`): else a body twitches on the ground for ever.
- No foot stays up in the air (`sink`), no knee lies the wrong way round.
- Sounds are the cues `fall` and `laughs` (`src/sound.js`), at most every 0.12 s and 7 s; lines at most every 9 s.
- No objects or arrays are made from picture to picture; what is left for the collector are short-lived numbers, some 7 KB a body and
  picture (the test allows 90 KB for eight). A body costs some 0.1 ms a picture.

Test: `node --expose-gc tools/test_falls.mjs` (`--body`: only the body, 5 s; `--only=car` one part; `--seed=2` other lots, each seed always the same). The worker's part: `tools/test_life.mjs`.

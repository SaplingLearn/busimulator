# area-bike-ride: how the player's bike rides

Finished. Start: `origin/campus-round-fourteen`. Bakes the merge needs: **none**.

## What was done
- `src/bike-pace.js` (new, pure): legs and motor against rolling, air and slope; one row of numbers for each kind; gears; tiredness.
- `src/player.js`, bicycle part: `rideBike()` asks it for the speed. The slope is felt from what the rider's height does over the
  last metres, so a kerb hardly counts and ramps, decks and the river slope do. Outside that part one line in `updateCamera()`:
  the camera falls back by up to 16 % between 5 and 10 m/s. The field of view stays (a wider one costs triangles, Kenmore has none to spare).
- W is an unhurried ride, Shift rides hard: more power, a higher cadence, the bike swings a little under the rider at the start.
  Riding hard tires: a city bike goes from 8.5 to 8.2 m/s in 40 s, 7.7 at the very least. It comes back within half a minute.
- E-bikes: help to 20 mph (class 1 and 2, the only classes in Massachusetts law), the shared one to 18 mph as in Boston. The hint
  says "E · get on the e-bike". `shareElectric` has its numbers already and works by its name; `isElectric` is not needed. Any other
  new kind with "electric" in its name rides like `electric`, the rest like `city`.
- Along a wall the bike loses speed more slowly than before (`BIKE_SCRAPE`), else it stuck to it with the gentler forces.
- Cyclists of the simulation: those whose bike has a motor ride at 5.8 to 7 m/s, the others at 4 to 7 as before. Nobody is faster
  than before, so nothing else had to change (`setElectric`: single lines in `people-sim`, `people`, `life`, `life-core`, `life-worker`).
- `tools/test_bike_pace.mjs`, a second. It is in `npm test`; `tools/build/run.mjs` reads its list from there and needed no line.
- `test_people`, `test_meet`, `test_flow`: every fourth rider has an e-bike now.

## Numbers
Before, every kind alike: 6.5 m/s, with Shift 9.5; 3 / 5 m/s after 1.2 / 1.9 s, with or without Shift; stopping from 6.5 m/s in 3.3 m; rolling out in 14 m.

After (`node tools/test_bike_pace.mjs --table`; braking alone, without the rider's reaction):

| kind | cruising m/s | hard m/s (after 40 s) | s to 3 / 5 / 7, easy | s to 3 / 5 / 7, hard | stopping from cruising m | rolling out m |
|---|---|---|---|---|---|---|
| city | 6.0 | 8.5 (8.2) | 1.8 / 5.7 / - | 1.2 / 2.9 / 6.9 | 3.8 | 22 |
| stepthrough | 5.8 | 8.3 (8.0) | 1.9 / 6.1 / - | 1.2 / 3.0 / 7.4 | 3.6 | 20 |
| road | 7.2 | 10.1 (9.7) | 1.6 / 4.3 / 15.2 | 1.1 / 2.5 / 5.3 | 5.5 | 31 |
| fixed | 7.0 | 9.7 (9.4) | 1.6 / 4.4 / - | 1.1 / 2.5 / 5.4 | 5.1 | 29 |
| mountain | 5.4 | 7.9 (7.7) | 1.9 / 7.1 / - | 1.2 / 3.0 / 7.9 | 3.0 | 17 |
| hybrid | 6.4 | 8.9 (8.6) | 1.8 / 5.1 / - | 1.1 / 2.8 / 6.2 | 4.2 | 24 |
| folding | 5.7 | 8.2 (7.9) | 1.8 / 6.2 / - | 1.1 / 2.9 / 7.2 | 3.3 | 19 |
| electric (e-bike) | 8.3 | 8.9 (8.8) | 1.3 / 3.2 / 7.2 | 0.9 / 1.9 / 3.6 | 7.1 | 36 |
| delivery (e-bike) | 7.9 | 8.7 (8.6) | 1.6 / 4.0 / 10.3 | 1.1 / 2.4 / 4.6 | 6.4 | 33 |
| share | 5.5 | 7.9 (7.7) | 2.0 / 7.5 / - | 1.3 / 3.3 / 8.7 | 3.1 | 18 |
| shareElectric (e-bike) | 7.5 | 8.0 (8.0) | 1.4 / 3.6 / 9.2 | 1.0 / 2.2 / 4.2 | 5.8 | 31 |
| cruiser | 5.2 | 7.6 (7.3) | 2.0 / 9.4 / - | 1.2 / 3.2 / 9.7 | 2.8 | 16 |

By leg it is therefore slower than before at an easy pace (city 6.0 instead of 6.5) and takes about three times as long to 5 m/s.
To make all of it livelier: `easy`, `startEasy` in `PACE`.
Up 8 % a city bike goes 4.6 m/s. A corner of 90 degrees from cruising speed: 4 to 7 m wide, down to 4.6 to 6 m/s.

## Tests
| | exit | |
|---|---|---|
| `test_bike_pace` | 0 | also slaloms: bollards 8 m apart at ease, 10 m with Shift, five kinds |
| `test_snags` | 0 | the ride along a wall has 5 s instead of 4: it begins from standing |
| `test_edge`, `test_passport` | 0, 0 | |
| `test_errands` | 0 | both companions reach a rider who went 300 m at 9 m/s; at most 28 m behind |
| `test_people --minutes 2` (3 seeds), `test_meet`, `test_flow`, `test_life 10` | 0, 0, 0, 0 | |
| `robot --near 82,-30,60`, `--near -300,-120,60` | 0, 0 | same open places as at the start |
| `test_collision` | **1** | 3 failures, **the same 3 on the untouched start**: "never inside the chapel" (twice, raw and baked), "baked sheets to hide behind". All of the bike's checks pass |
| `vite build` | 0 | |

Checks changed in `test_collision` because they held the old constant acceleration: speed after 0.5 s and 2.8 s, and Shift in the
short sprint of that test (over 4.5 m/s instead of over `BIKE_SPEED`; the sprint itself is checked in `test_bike_pace`).

In the built game (headless, worker on): a parked e-bike found by its hint, taken and ridden, no errors, cyclists up to 6.9 m/s.

## Certain and estimated
Law, limits, ranges of speed and acceleration: `refs/survey/bike-pace.md`, as quoted by a web search; the pages themselves were not
reachable. Masses, drag of each kind, powers and tiredness are estimates.

## Not done
- No standing up out of the saddle: there is no such pose, and `src/character.js` was left alone.
- Culling at speed was read, not measured: it is worked out anew in every picture, and the top speed on the level went from
  9.5 to 10.1 m/s (11.5 downhill, only with Shift).
- The companions are not faster on their feet: in plain sight they fall behind an e-bike and catch up when it stops, or out of sight.
- With one gear (fixed) the cadence at a start is under 50, as in life.
- Not tried by hand on a real graphics card: how it feels is for the owner to say.

# Riding the trolley

Status: FINISHED. Branch `area-trolley-ride`, from `campus-round-fifteen` (f168de2c). How it works in detail: `docs/tram-ride.md`. Sources: `refs/survey/trolley-inside.md`.

![](area-trolley-ride/1-inside-day.jpg) ![](area-trolley-ride/2-on-a-seat.jpg)
![](area-trolley-ride/3-boarding-bu-east.jpg) ![](area-trolley-ride/4-open-door.jpg)
![](area-trolley-ride/5-inside-night.jpg) ![](area-trolley-ride/6-down-to-the-tunnel.jpg)

## What was done
1. **The player rides.** He walks in through an open door, or presses E beside it; both work, walking in needs no key. In the car he walks about (both sections or all three of it), looks round and out,
   sits down and gets up with E, and walks out at the next stop. The line on the screen names the next stop. He has a place in the car, not in the world, so nothing trembles, in bends and on the grade neither.
2. **Doors** open and shut in sight, with moving leaves. A door that shuts waits for whoever stands in it, for one second: **the train itself leaves on time**, because signals, cars and the worker know only the
   timetable. Then he is walked in or out, whichever is nearer.
3. **The ends.** West: Packard's Corner is the last stop, who stays in is put on its platform in a short dark. Its two front doors (outbound) lie beyond the border and do not let him out. East: it gets dark on the way into the tunnel and
   he stands at Kenmore's stairs; E there takes him back in the next train. The clock is set on to when that comes (up to 8 minutes), in the dark.
4. **The inside** close up: benches, poles, straps, tape, lamps, the driver's door with a pane, a board for the next stop (blocks, no letters), the way through the bellows, 60 fields for small posters:
   `ctx.transit.inside.setPosters(texture, rects)`, tried with a texture of my own.
5. **People** wait beside where the doors will be, let others out, walk in over the sill and go to a seat; who gets off gets up in time and walks out. Painted riders in all other trains: fewer after leaving, more after boarding.
6. **Errands**: who goes along gets on too when he is within 7 m, else he waits, and says so. A bike stays behind. The first ride gives a sticker in the passport, not a stamp: its four pages of stamps are full (eight each).

## Keys
E: get on, sit down, stand up, down to the trains at Kenmore. W A S D and the mouse as everywhere. (`index.html`: "trolley" in the line of help.)

## Tests
| Script | Exit | |
|---|---|---|
| `test_tram_ride` (new, 25 to 35 s, in `npm test` and so in `tools/build/run.mjs`) | 0 | 39 checks: all stops both ways, 20 tries in shutting doors, 39 on the rails as a train comes in, random pushing in the moving car, both ends, people, companion, frozen clock |
| `test_transit`, `test_passport`, `test_errands`, `test_happenings`, `test_meet`, `test_inside_people`, `test_loading`, `test_steady` | 0 | |
| `test_people` | 0 | seeds 7, 11 and 17, run one by one. **I changed it**: who is walking through a train's door no longer counts as "on the tracks" or as vanishing; the new test watches those |
| `test_life` | **1** | "cars stop for the player", nearest -0.4 m. It depends on which cars happen to be there: at this one start time the start branch only just passes too (0.2 m, elsewhere about 3 m). At six other start times both pass alike. Not mended, not hidden |
| `test_driving` | **1** | "the hold on E is seldom needed", 3 of 5. The start branch fails the same check with 4 of 5 |

Not run: the whole `npm test`, the robot, the bakes other than `streets`.

## Budgets (high, 1 to 2 pictures a second in software; thousands of triangles / draw calls, looking ahead along the car)
| | s 90 | 240 | 494 | 737 | 1060 | 1362 | 1790 | 2170 |
|---|---|---|---|---|---|---|---|---|
| 13:00 west | 462 / 61 | 442 / 65 | 359 / 61 | 366 / 63 | 341 / 62 | 260 / 59 | 190 / 54 | 148 / 48 |
| 13:00 east | 285 / 60 | 337 / 62 | 347 / 64 | 400 / 70 | 421 / 60 | 423 / 64 | 408 / 65 | 445 / 58 |
| 18:00 west | 511 / 63 | 454 / 64 | 371 / 61 | 372 / 61 | 349 / 62 | not measured | not measured | not measured |

These are 24 pictures after a jump, before `keepBudget` has settled. After 100 pictures the worst, 18:00 at s 90 (out of the cut, the whole avenue ahead), is at **453 / 62 and still falling: 3,000 over**; s 240 is at 425 / 63.
The same view without the ride costs more (13:00, s 90: 527 / 72 against 455 / 65): from the car distant people and small shadows are left out and details end sooner. **18:00 east and the western half at 18:00 are not measured**; see below.
The room costs 6,600 triangles and one draw call, moving door leaves one more, posters one more.
Memory while riding: about 3,500 bytes a picture, player and figure included, all short-lived numbers; no objects or lists are made.

## Bakes the merge needs
`npm run streets` only if the baked files are older than their sources anyway. Nothing here changes a baked file on purpose, but the places where people wait on the platforms (`people-spots`, baked with the world by vite) are new and are made again by the build.

## For the lead
- **A picture that never ends.** In headless Chromium the game froze several times, mostly in the first pictures after entering, once in the middle of a ride: the graphics process works on without end. It happens with SwiftShader and with Mesa, where the
  pixel threads were the busy ones. **The start branch froze too** (one of four starts, still for at least 24 s), so I do not think the ride causes it, but it froze more often here (about six of fourteen) and I cannot prove it. When every draw is written to the console it never happened in ten starts.
  The cause is not found. It may have to do with the graphics hangs in CLAUDE.md, "Known problems". It is why 18:00 is only half measured.
- `area-trolley-look` works in `src/transit.js` too. Mine there: `trains_inside` is gone (now `drawCabin` in `src/tram-inside.js`), the end walls have a way through, the wall behind the driver a pane, wheels end below the floor, `LOD 3`, `hooks`, `sectionAt`, `kit`.
  If it moves a door or changes a length, `SECTIONS` in `src/tram-car.js` must follow; the new test says so.

## Not done, not certain
- **No photo of the insides was seen**: Wikipedia and Commons are blocked in this session. The room is a plausible one from text sources; colours, seats and poles are ESTIMATES, NOT RESOLVED ones are listed in the survey.
- Both cars have one level floor 0.5 m over the rails (a real Type 7 has steps). The step from the platform is 0.3 m, at Blandford and Packard's Corner 0.5 m.
- On the inner rails of the bend at Packard's Corner the sections, as they were drawn before, lap over each other by up to 0.4 m; whoever walks through the bellows just there is moved with them.
- The train cannot be held up: see 2. No sound. Nobody talks in the car. The posters are plain fields until the other job fills them.

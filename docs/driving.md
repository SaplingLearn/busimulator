# Driving a car

Any parked car can be driven. All of it is in `src/driving.js`; the numbers are in `DRIVE` at its top, those of motor, brakes and grip in `src/car-pace.js`.

| Key | |
|---|---|
| E | the horn, as long as it is held; twice quickly its tune (`docs/sound.md`) |
| F | beside a parked car: round to the driver's door and in. At the wheel: brake, stop, get out. W or a second F makes it quick |
| W, S | forward; brake, then reverse |
| A, D | steer |
| Space | handbrake; with A or D the tail comes round |
| W and S together | a burnout: the front holds the car, the back wheels spin; with A or D it goes round its front wheels |
| Shift | the foot to the floor: more pull, and up to 70 mph instead of 45 on a long straight |
| V | through the driver's eyes, and back |
| mouse, arrows, wheel | look around, as everywhere, which never steers; a second later the view swings back to the front |
| F held for a second | back onto the nearest free piece of street, when nothing else helps |

**Drifting.** The back wheels lose their grip (`createTail` in `src/car-pace.js`, numbers in `DRIFT`): a little with W in a bend, much with Shift or the handbrake. All of it is one
angle between where the car points and where it goes; the front wheels are turned against it by themselves, and past 30 degrees it is caught, so nobody spins round by accident. How
much by kind: `TAIL` (a bus not at all). What one hears (`src/car-voice.js`), the marks (`src/tire-marks.js`) and the smoke (`src/tire-smoke.js`) all ask `rubber` in `src/sound-rules.js`. Test: `node tools/test_drift.mjs`.

**Which cars.** Every parked one (`traffic.parkedCars`): sedans, hatchbacks, SUVs, pickups, vans, and box trucks, step vans, small and city buses, which stand along the
rows of the car parks. Not the bus in two parts, and not the cars on the two decks of the former hotel (they are walls of the collision). Test: `node tools/test_big_vehicles.mjs`.

**Which model it is.** Every body in `src/vehicle-bodies.js` is a model of one of three invented makers (`src/car-models.js`: name, colours it likes,
roof, stripe, one line about it). The hint beside a car names it, and who has got in reads its line. `modelOf(body, id)` says all of it, also a `pace` that
nothing uses yet; `ctx.systems.driving.model` is the car being driven. How many models somebody has driven stands in the passport (`src/passport-records.js`).
A new model: a row at the end of `MODELS`, for a second one on a shape that exists a row in `VARIANTS`, and its wheels in `WHEELS`. Search the web for the name first: no real
maker, model or business, and nothing that sounds like one; `tools/test_car_models.mjs` holds a list against it.

- *Badges and plates* (`src/car-badges.js`): the name, the maker's word and emblem, the plate (three digits, two letters, a design of our own), stickers. One sheet of
  one channel painted at the start, flat faces in the vehicles' own batch, their places found from the body's shape. Letters are gone at 26 m, a plate's at 20.
- *One car in nine* has something to know it by (`MARKS`): another door, a faded bonnet, a bicycle, a surfboard, a sign of who delivers soup, a cup left on the
  roof, dice (`src/car-extras.js`). One in eight has a sticker. By its number, so it is the same car tomorrow.
- The shares of bodies and colours on the street stay those of the survey: what one model has more of, the others have less (`mixColours`).
- *Wheels* (`src/car-wheels.js`): one row a model for rim, colour, cap, how tall the tyre is and what is on its side (a white wall, a thin line, blocks), its tread; no two alike. Close
  they are shapes, farther off the paint's shader draws them from the same rows. Height and width: `r`, `tw` of the body and `TYRES`; the arches follow `r`. A new model needs a row.
- Look at them: `dev/vehicles.html`. Test: `node tools/test_car_models.mjs`.

**Getting in and out** (`through` in `src/driving.js`, `poseEnter` in `src/character.js`). F makes a way round the car to the driver's door, on the side where
there is room; where neither door can open he is in at once. The door is a part of the body (`parts` in `src/vehicle-bodies.js`), it opens, he ducks in, sits, takes the
wheel, it shuts, the motor starts. The sounds hang on the same moments (`opened`, `shut`, `runs`). Nobody ends in a wall or another car. Tests: `node tools/test_car_seat.mjs`
(does he sit in the seat, are both hands on the wheel, in every body), `node tools/test_car_doors.mjs` (every body, one side blocked, broken off half way).

**From inside** (V; `eyeCamera` in `src/player.js`). The lens sits where the figure's eyes are, turns with the car and stays under its ceiling; his head is left out of the
picture, not of the shadow. What one sees is the close model of the car itself: no draw call more. The instruments (mph, revs, gear) are drawn by the paint's shader
(`vehDial` in `src/vehicle-paint.js`), their numbers come through `fleet.dash`. Test: `node tools/test_eyes.mjs`; pictures: `eyes: [yaw, down]` in `dev/vehicles.js`.

**How fast.** `src/car-pace.js`, one row a kind in `CAR_PACE`: the tyres limit the start, then the motor's power, so every mile an hour more takes longer; five gears, a short
breath at each change; the air; the motor holds back when nobody presses. The sound plays the same motor (`motor`). A sedan: 45 mph with W, 70 with Shift, 20 m/s in 6.4 s
(72 m), from there to a stand in 24 m; a minivan 41, 60 mph and 9.3 s. With speed the camera falls back and its lens widens a little.
Test: `node tools/test_car_pace.mjs`.

**How it moves.** A bicycle model on the rear axle: the front wheels turn less the faster it goes (`steerMost`: never past what the tyres hold). The box is moved in
steps of 14 cm. A step is allowed when it brings the box no deeper into anything than it is now, for what is built and for
bodies each by itself, so there is always a way back. A flat angle slides along a wall, a steep one stops. Asked are:

- `collision.forPlayer.boxDepth` in `src/collision.js`: walls, trees, posts, railings, water, everything that stops the player on foot;
- `ctx.obstacles`: vehicles, people, things of the happenings;
- the ground under the wheels and before the bumper (`level`): a kerb is climbed slowly, a stair or a drop is not;
- the border of the player's world: a glide to a stop.

**People.** With W held and over 4 m/s the car goes on, and whoever is in its way falls over and gets up again (`docs/falls.md`; `BOWL`, `bold`).
Else nobody is touched: `before()` gives the most the car may do so that it stands 45 cm before whoever is in its way or will be, also
round a bend and in reverse. People see it coming (`stepAside` in `src/people-sim.js`), also when it stands and wants to go. Birds fly up.

**Who knows of it.** In `ctx.obstacles` it is a car with `open` = `DRIVEN`. Traffic keeps a list of its own, `env.own`
(`createOwnCars` in `src/life-core.js`): the driven car and all that were left somewhere. It follows or waits for them, changes lanes
before one that stands, and does not come out of nothing beside one. The worker gets the driven car with its input (`IN.car`)
and each car taken or left as a message (`moved`).

**A car left behind** stays, solid, with its lamps off. One that stands in a lane goes back to its old bay when the player is 160 m away and
sees neither place. On the tracks nobody gets out; trams do not stop, they push the car off: ahead of
them and to the side where there is room, turned along the rails (`offTrack`); one that is wedged in all the same is put back onto the street.

**Drawing.** `drawMine` in `src/traffic.js`, with the other vehicles: no draw call more. The player's own figure sits at the wheel.

**Errands.** Who goes along gets in when he is within 14 m, and out with the player; else he waits. Stamps are collected from the car too.

**Flying.** One model flies, for everybody: the Pibbet Yesterling (body `hatchF`). `src/flying-car.js`, numbers in `AIR` at its top.

| Key | |
|---|---|
| Space twice | take off (once: the handbrake, as ever). On a touch screen the button "Fly" |
| W | push; it goes up and down where one looks, never sideways |
| S | slow down, then back off |
| A, D | turn; it leans into it |
| Space, Shift | up, down. Shift near level ground sets it down |

- One stands parked near the start in every session, in a bay of Commonwealth Avenue 28 m from where the player begins (`theFuture` in `src/traffic.js`: it takes the place of whichever car would be there).
- Up to 42 m/s (the player's own fast flight: 45), up to 180 m. Nothing held: it comes to rest and hovers.
- It is the same box as on the road, asked with heights (`boxDepth(..., air)`, `spanAt` in `src/collision.js`). Trees' crowns and what stands up on the roofs are
  bodies of its own. Along a wall it slides; from inside a passage it cannot rise through the ceiling; going up through a tree's leaves is allowed, or it would be caught there.
- It lands where all four wheels stand level: streets, walks, lawns, and the level empty pieces of 162 roofs that `npm run roofs` finds (`public/data/roofs.json`, after
  `collision`). Else it hovers and says so. There the roof is ground for the player's feet, and ends at its side as at a wall. Getting out: only when landed. Held F brings it back to a street.
- Who is below neither brakes nor falls (`src/life.js`, `src/obstacles.js`: bodies carry their height).
- For the sound: `flies`, `air` (0 to 1), `thrust` (0 to 1) of `player.car`.
- *Trail* (`src/flying-trail.js`): two ribbons of light from the jets along the way really flown, one draw call and only while there is one, 60 points a jet, gone 1.7 s later.
- The wheels fold flat, jets and strips shine brighter (`fleet.jets`, `uJet` in `src/vehicle-paint.js`), the shadow stays on the ground.

Test: `node --expose-gc tools/test_flying_car.mjs` (half a minute).

**Not there:** no damage, no blinkers, no traffic rules for the player, no garages.

Test: `node --expose-gc tools/test_driving.mjs` (a minute; `--way` prints where the test's driver is, `--memory` who allocates).

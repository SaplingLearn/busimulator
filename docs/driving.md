# Driving a car

Any parked car can be driven. All of it is in `src/driving.js`; the numbers are in `DRIVE` at its top, those of motor, brakes and grip in `src/car-pace.js`.

| Key | |
|---|---|
| E | the horn, as long as it is held; twice quickly its tune (`docs/sound.md`) |
| F | beside a parked car: round to the driver's door and in. At the wheel: brake, stop, get out. W or a second F makes it quick |
| W, S | forward; brake, then reverse |
| A, D | steer |
| Space | handbrake; with A or D the tail comes round |
| W and S together | a burnout: the front holds the car, the back wheels spin; with A or D the front wheels turn and the tail comes round them, slowly at first, and swings on when the key is let go (`whirl` in `src/car-pace.js`: why) |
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
steps of 1/120 s and 14 cm at most, however long the picture (`stepsFor`). A step is allowed when it brings the box no deeper into anything than it is now, for what is
built and for bodies each by itself, so there is always a way back. What refuses a step gives it a blow (below). Asked are:

- `collision.forPlayer.boxDepth` in `src/collision.js`: walls, trees, posts, railings, water, everything that stops the player on foot;
- `ctx.obstacles`: vehicles, people, things of the happenings;
- the ground under the wheels and before the bumper (`level`): a kerb is driven over (below), a stair, a ledge over 26 cm or a drop is not;
- the border of the player's world: a glide to a stop.

**Kerbs.** A kerb is a thump, not a wall (`bumped` in `src/driving.js`, numbers in `KERB`). Each wheel that goes over an edge pays for itself, once: squarely 2 to 5 % of the
speed an axle, the more the faster, aslant next to nothing, down 40 % of that; a small wheel pays more than a large one; at a walk it is held back for a moment. The lift itself is
paid by the slope between the axles. What is owed goes within a third of a second, never at a blow, and is the same at any number of pictures a second. Along an edge with
two wheels up it costs nothing. The body tips over each axle, leans by what the ground under its wheels leans (`cant`, drawn as `mine.bank`), and from 9 m/s straight at the
edge it leaves the ground for an instant (`mine.hop`, up to some 10 cm: only what is drawn and the eyes in it, never what collision asks). One thump an axle, by how hard it was, and
none of it while a wheel scrapes along. The traffic has no such thing: its speed never asks the ground, its springs are in `src/traffic.js` (`ride`); a car that has been hit pays
only the lift (`src/loose.js`). Test: `node tools/test_kerbs.mjs` (3 s, on a test ground of its own; `-v` every number).

**Hits.** `src/impact.js` is the arithmetic (pure), `src/loose.js` says who is a body and for how long, `advance` and `struck` in `src/driving.js` are his own car.

- *A blow.* Each car is a box with a weight (`WEIGHT`, by the kinds of `src/car-pace.js`: 1250 kg to 13.5 t) and a moment of inertia from its size. Where two touch they get one
  blow along the way out, and one against the rubbing. Momentum is kept, energy never grows. Little comes back, the less the faster (`bounce`). So a hit beside the middle turns
  it, a flat one scrapes along, straight into a wall it comes back at about 1 m/s. What is left across the wheels (`slip`) and as turning (`spin`) the tyres take away within a second.
  It slides in one way at a time: with the tail out (Drifting, above) or from a blow. A bin leaves the tail where it is, anything heavier turns the drift into `slip` and `spin`
  (`fromBody`); both at once would push each other along, and the car would get faster from nowhere.
  Who stands where it slides to goes over (`swept` in `src/falls.js`). A ledge has no way out: along it it goes with the nose a little aside, straight at it it stands.
- *Parked cars* are shoved, turned, slide on held tyres, push the next one and stay, solid, where they come to rest. At 16 m/s a sedan goes some 10 m, a truck 1 m, a bus
  30 cm. None ends in a wall, a car, a tree, the river or on the rails (`may`, `all`). Who only leans on one shoves it aside slowly (`LOOSE.slow`). Unseen and 160 m away
  they are back in their bay, also while he drives on (`tidy`), if no other car stands in it (`taken`). The worker hears of it by the same `moved` message as for a car
  left behind (`home` in it: as if nothing had been).
- *The traffic.* Who is hit, or runs into him, slides, stands with its hazard lights on for 3 s, then drives on from there back into its lane. Turned round too far for that it
  first backs and turns (`turnRound`); walled in, it waits. Nobody blocks a lane for good: from 15 s on it is taken away as soon as it is 12 m off and out of sight; from
  18 s on, if he stays and looks, it goes straight back into its lane at a walking pace (`glide`), past him if he stands in the way of that, in the end past any post or
  bumper, never through him or anybody on foot. In the simulation: `struck`, `STRUCK`, `laneFit` in `src/traffic-sim.js`.
  Buses and trams that drive are not moved by anybody.
- *Light things* (`src/light-things.js`, `src/tumble.js`): litter bins, the carts, sacks and cardboard of the alleys, the black boxes at the kerb, electric scooters fly, roll and
  lie, eight at once at most, and stand in their place again when nobody looks and no car stands there. The batch and the close tier fold up who is gone (`GONE_GLSL`); what lies about is one mesh, one
  draw call, and none when nothing does. Another kind: a row in `HEFT`.
- *Seen and heard.* The view gives way by up to 30 cm (`jolt` in `src/player.js`; not with "less motion"); 'bump' has three levels (`src/sound.js`).
- Nobody is hurt, nothing breaks, and nothing counts hits. Cars still brake for people.

Nobody gets through anything, at any speed or length of picture: on foot, by bike and in the air `ctx.obstacles.sweep` looks along the whole way of a picture and not
only at its end, and who flies is held by railings, posts and thin walls too (`brushes` in `src/player.js`). Test: `node --expose-gc tools/test_impact.mjs` (some
minutes; `--only=walls,parked,light,back,traffic,fast,foot,drives`, `-v` says where).

**People.** With W held and over 4 m/s the car goes on, and whoever is in its way falls over and gets up again (`docs/falls.md`; `BOWL`, `bold`).
Else nobody is touched: `before()` gives the most the car may do so that it stands 45 cm before whoever is in its way or will be, also
round a bend and in reverse. People see it coming (`stepAside` in `src/people-sim.js`), also when it stands and wants to go. Birds fly up.

**Who knows of it.** In `ctx.obstacles` it is a car with `open` = `DRIVEN`. Traffic keeps a list of its own, `env.own`
(`createOwnCars` in `src/life-core.js`): the driven car and those that were left somewhere, the 80 nearest to the focus. It follows or waits for them, changes lanes
before one that stands, and does not come out of nothing beside one. The worker gets the driven car with its input (`IN.car`)
and each car taken or left as a message (`moved`).

**A car left behind** stays, solid, with its lamps off. One that stands in a lane, or was pushed there, goes back to its old bay when the player is 160 m away and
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
  bodies of its own (`gather()`): crowns as eggs, and as boxes whatever is drawn higher than its building's outline or stands out of it (towers on a podium, bays, cornices,
  scaffolds, canopies: `tall` in `roofs.json`, 22,500 of them) and the roofs of the shelters at the stops. From inside a passage it cannot rise through the ceiling; going up
  through a tree's leaves is allowed, or it would be caught there. Rising under a cornice or a lamp's arm it slips out to the side (`AIR.slips`).
- *Hits* are those of the ground ("Hits" above), by the same code: `inAir()` in `src/driving.js` is what the flight asks of it, and `asBody()`/`fromBody()` take the speed from
  the flight instead of the wheels. It bounces off a little, turns when it is hit off its middle (3.5 rad/s at most; the view follows a little later), one hears and feels it. Slower than `IMPACT.quiet` it only
  leans on what is there and slides along. Leaves and edges of roofs give a blow in space (`brushes()` in `src/flying-car.js`), leaves a softer one.
- Who counts is a question of height (`passes()`): from `AIR.onto` under a car's real roof upwards it comes over it and hovers there; lower it runs into it and shoves it, parked or
  driving. People at its height fall as before a car on the road (W held and faster than `HIT.bold`); else it stops before them. Well over them nothing happens.
- A bus or a tram that drives into it takes it along; pinned between that and a wall it goes up and out (`AIR.lifts`), never into the wall.
- It lands where all four wheels stand level: streets, walks, lawns, and the level empty pieces of 162 roofs that `npm run roofs` finds (`public/data/roofs.json`, after
  `collision`). Else it hovers and says so. There the roof is ground for the player's feet, and ends at its side as at a wall. Getting out: only when landed. Held F brings it back to a street.
- Who is well below neither brakes nor falls (`src/life.js`, `src/obstacles.js`: bodies carry their height).
- For the sound: `flies`, `air` (0 to 1), `thrust` (0 to 1) of `player.car`.
- *Trail* (`src/flying-trail.js`): two ribbons of light from the jets along the way really flown, one draw call and only while there is one, 60 points a jet, gone 1.7 s later.
- The wheels fold flat, jets and strips shine brighter (`fleet.jets`, `uJet` in `src/vehicle-paint.js`), the shadow stays on the ground.

Test: `node --expose-gc tools/test_flying_car.mjs` (a minute; `--only=hits`: what it runs into; `--drawn`: also where it fits into anything that is drawn, all over the campus).
Still open: the wires over the tracks, and a few sign panels and eaves it can touch with a side; the boxes are as rough as the metre they are measured in.

**Not there:** no damage, no signs or posts that bend, no car that falls over, no blinkers, no traffic rules for the player, no garages.

Test: `node --expose-gc tools/test_driving.mjs` (a minute; `--way` prints where the test's driver is, `--memory` who allocates).

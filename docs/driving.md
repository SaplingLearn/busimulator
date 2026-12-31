# Driving a car

Any parked car can be driven. All of it is in `src/driving.js`; the numbers are in `DRIVE` at its top.

| Key | |
|---|---|
| E | beside a parked car: get in. At the wheel: brake, stop, get out |
| W, S | forward; brake, then reverse |
| A, D | steer |
| Space | handbrake |
| H | the horn, as long as it is held (`src/horns.js`: each car has its own) |
| Shift | up to 50 km/h instead of 40 |
| mouse, arrows, wheel | look around, as everywhere; a second later the view swings back behind the car |
| E held for a second | back onto the nearest free piece of street, when nothing else helps |

**Which cars.** Sedans, hatchbacks, SUVs and pickups of the parked ones (`traffic.parkedCars`). Not vans, not the cars on the two decks
of the former hotel (they are walls of the collision).

**How it moves.** A bicycle model on the rear axle: the front wheels turn less the faster it goes (`lock`, `grip`). The box is moved in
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

**Not there:** no damage, no blinkers, no traffic rules for the player, no garages, no door that opens.

Test: `node --expose-gc tools/test_driving.mjs` (a minute; `--way` prints where the test's driver is, `--memory` who allocates).

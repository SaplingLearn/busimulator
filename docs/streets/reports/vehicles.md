# Vehicles, bicycles, birds: state after the true street widths

Contains `realism/streets-next` up to 509b068.

## What is there

- 22 vehicle bodies in three levels (`src/vehicle-bodies.js`, `src/vehicle-big.js`, `src/vehicles.js`), 13 kinds of
  bicycles (`src/bicycle-models.js`), birds and squirrels (`src/birds.js`).
- **Parked cars** stand only on the parking strips of `roadnet.json`, on both kerbs, 0.12 to 0.38 m from the true kerb
  line. On the avenue there is one car to a painted stall; on side streets one every 6.3 to 7.7 m. 1,372 cars (it was
  1,750 before the strips). Kept: accessible bays free, nobody on a walking path (`onPath`), nobody across a driveway or
  ramp. New: never two cars on one spot where strips meet, and never closer than 1.05 m to the middle of the lane.
- **The 0.95 m sideways trick is gone.** The lanes leave the room, so traffic is drawn where the simulation has it.
- **Parked bicycles** moved to `src/parked-bikes.js`: 340 at 134 places, at every rack the furniture places from the
  records, besides the racks and docks of `people-places.js`. Two never overlap; locks go round a leg of the hoop.
- Taking a bicycle out of a tight row: `src/player.js` tries straight out, the other way, then a step aside. Before,
  the rider could end inside the next hoop (found by the robot).

## Known faults of the last round

| Fault | Now |
|---|---|
| Dark specks on pale paint | Gone. The cuts left corners in the middle of a neighbour's edge; `heal()` closes them on the close level |
| Headlights through the car ahead | The pool ends at the next vehicle (`freeAhead` in `src/traffic.js`) |
| Dots where levels change | A level now takes over in 0.35 s and is then whole; nothing stays half drawn at a distance |
| Lane points inside a parked car | None (nearest car 1.05 m from any lane's middle) |
| Articulated bus, tail lights | Same three round lights on the middle level as on the close one; far level two |
| Birds through crowns | They go round or under: 0.8 % of flying frames were in a crown, now 4 frames of 243,494 |

## Cost at the high preset (whole view, then traffic alone)

| View (`tools/measure_vehicles.cjs`) | joined game, old vehicles | this branch | traffic alone, old | traffic alone, now |
|---|---|---|---|---|
| Kenmore west 18:00 | 557,511, 58 calls | 535,871, 57 | 77,952, 14 calls | 55,396, 10 |
| Kenmore east 18:00 | 335,874, 47 | 328,018, 46 | 63,004, 14 | 51,120, 10 |
| Bridge, looking east 18:00 | 503,291, 60 | 486,351, 58 | 60,588, 14 | 44,200, 10 |
| East end, west 8:00 | 403,667, 58 | 410,714, 57 | 66,608, 14 | 67,447, 11 |
| Central, east 13:00 | 389,419, 56 | 388,213, 53 | 43,300, 14 | 38,364, 10 |
| East end, east 21:00 | 315,559, 59 | 318,133, 57 | 49,576, 15 | 43,450, 10 |
| Beside a parked row | 226,012, 41 | 265,081, 38 | 33,184, 8 | 72,253, 5 |
| Bay State Road | 293,634, 46 | 327,830, 43 | 28,268, 8 | 62,464, 5 |
| Bicycle racks | 117,432, 37 | 136,197, 41 | 8,680, 2 | 13,960, 4 |

Triangles, then draw calls. Beside a parked row the detailed cars cost about twice the old ones, in views far under the
budget. Bicycles: one draw call, 0.6 to 10 thousand triangles. Kenmore and the bridge are over the 450,000 budget with
or without this branch.

Saved by: shadows only from vehicles within 130 m, and no far body larger than 196 triangles (each instance costs as
much as the largest). `heal()` adds about 0.5 s to loading on this shared machine (4.8 s for all vehicles).

## Not done

- Bay State Road and the parked rows were not brought down to the cost of the old, plain cars.
- A car's headlights do not light the back of the car ahead; its pool only ends there.
- The step from one level to the next was checked by reasoning and on still pictures, not on a film.
- Tightly set hoops (1.1 m apart in line) hold a bicycle only at every second hoop: they come from the furniture.

## For whoever joins it

- Crew furniture has its own `src/parked-bikes.js` with the old shapes. **Take this one**: same names and arguments, and it
  knows `rack`, `ring` and `dock` items. Then set `PARKED_BIKES.leg.rack` to 0.18, the half width of their hoop.
- `traffic.parkedCars` carries `hl` and `hw` (half length and width); the robot reads them.
- `STALL` in `src/road-marks.js` and `DRAW.parked.stall` in `src/traffic.js` must stay equal (6.4 m).
- `CLAUDE.md` should name `src/vehicle-*.js`, `src/parked-bikes.js`, `src/birds.js`, `src/bicycle-models.js`, the pages
  `/dev/vehicles.html` and `/dev/bikes.html`, and the tools `shoot_vehicles.cjs` and `measure_vehicles.cjs`.

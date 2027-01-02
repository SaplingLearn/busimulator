# Riding the trolley

| Key | |
|---|---|
| W A S D, mouse | through the open door of a train that stands; about the car; out again |
| E | on the platform by an open door: get on. In the car by a free seat: sit down, stand up. Else: where the doors open next |
| E at the head of the stairs at Kenmore | down to the trains: back west |

| File | Part |
|---|---|
| `src/tram-car.js` | the plan: rooms, doors, benches, places, where a train stands at a moment, when its doors open, how many ride. Pure, also in the worker |
| `src/tram-ride.js` | the player: on, about, sitting, off, the two ends, who goes along with him |
| `src/tram-riders.js` | the people in the car beside him, drawn with the streets' crowd |
| `src/tram-inside.js` | what is drawn of the inside: the plain one seen from the street, which room is shown close up, door leaves, the light on who rides, the fields for posters |
| `src/tram-room.js` | the room close up: its shapes (`drawRoom`, `drawLeaf`) and the one material that shades them (`roomMaterial`) |
| `stepDoors`, `stepBoard` in `src/people-sim.js` | people on the platform: beside the door, let out, walk in over the sill |

**Coordinates.** `d` metres behind the front of the train, `w` metres to the right of the way it goes: the platform is always at `+w`.
`toWorld(frameAt(L, dir, s), d, w, h)` is the only place where a train's position becomes a point in the world. It repeats the sum of
`placeSection()` in `src/transit.js`; the test holds both against each other.

**Why nothing trembles.** The player has a place in the car, not in the world. First thing in a picture (`ride.carry()`, before `player.update()`)
the train is worked out for `clock.seconds`, and he, his view and the camera's focus are moved and turned with it at once (`carry()` in
`src/player.js`). Then he walks as anywhere. In the same picture `ctx.transit.update()` puts the car at the same `clock.seconds`. While he is in,
the ride answers for walls, floor and camera, as the houses do (`setIndoors()`).

**Doors.** They open 0.8 to 2.0 s after the train has stopped and shut from 17.3 to 18.5 s; it leaves at 20 s, whatever happens: signals, traffic and the
worker know the timetable and nothing else. A door with the player in it stays open for a second longer, then he is walked in or out, whichever
is nearer. A door without a platform (the last one at Packard's Corner) does not open; one beyond the border of the player's world opens, but not for him.

**The ends.** West: at Packard's Corner everybody gets off; who does not is put on the platform in a short dark. Nobody gets on a train that
leaves the campus there. East: on the way down into the tunnel it gets dark, and the player stands at the head of Kenmore's stairs. E there makes
it dark, sets the clock on to when the next train comes up (at most 8 minutes), and he is in it.

**People.** How many get off at which door follows from the train's number, the stop and the hour (`alighting()`), so the worker and the picture agree
without a message. Whoever waits stands beside where a door will be. Up to 34 people in the car beside the player are the crowd's: who comes in keeps his
clothes and goes to a seat; who gets off gets up in time and is handed over to the simulation in the door. All other trains have painted riders, shown up to
the train's `fill`, which falls and rises at every stop. Riders wait for the player, look for another seat, and only after some seconds squeeze past.

**The room close up.** One mesh, one draw call, about 30,000 triangles a car, with a light of its own: the trains' material counted the inside as a thing of the
street (sky from above, the train's own shadow, dust of the road) and everything in it came out flat. `roomMaterial()` knows two lines of lamps, the windows by day, the sun through
the windows of its side, and what steel mirrors; a vertex carries the kind of its surface, its gloss and its baked shade (`soften()`: under seats, in corners). Each kind is a few
instructions, drawn from metres in the car's frame, so nothing stretches; a pattern fades out before it is finer than the pixels (`finer()`). It asks for none of the scene's lights and
is in the scene from the start, so it is compiled behind the loading page. The insides of the doors are in the same mesh, drawn for the inside; the outer leaves are only there while they move.
Where it is shown the plain room and the lamps of `drawCabin()` go (`fill` 2). Who stands or sits in the car is lit by its lamps: `cabin` in `src/character.js`.
Poles, straps and backs right before the lens of the camera behind the player melt away (`lens()`).

**Taking a seat.** `guide()` in `src/tram-ride.js`: along the aisle, in between the rows with the back to the seat, round, and only then down, each on his own feet; up again the same way
backwards. He stays where he stood (`foot` of the place in `src/tram-car.js`) and his body goes back on to the seat (`character.sitOn`, as on the benches of the streets). `d` of a seat is its
front edge, which is where the seated poses have their origin. The camera comes down meanwhile and looks at him from over the aisle (`aim`). A window seat is offered only while nobody sits at the aisle.

**Hooks in `src/transit.js`.** `hooks.fill(train, section, slot)`: 0..1 how full, 2: the room is drawn close up instead. `hooks.open(train, section)`: 0..1.
`sectionAt(slot, section, matrix, tone)`: a section as drawn. LOD 3 is a section whose open doors have no leaves: they are moving and drawn by the inside.

**Posters.** `ctx.transit.inside.setPosters(texture, rects)`: `rects` is a list of `[u0, v0, u1, v1]`; card i shows `rects[i % rects.length]`, u from left to right as one
looks at it. `inside.fields` says how many cards there are, 0.55 x 0.30 m each. `null` brings the invented ones of `src/trolley-ads.js` back. One draw call while a room is shown.

Test: `node --expose-gc tools/test_tram_ride.mjs` (half a minute; `--memory`: who allocates).

# Rowing on the river

| Key | |
|---|---|
| E at one of the three landings (the boards say BOATS) | into a boat |
| W, S | row, back up |
| A, D | turn, also on the spot |
| Shift | with all one has |
| E in the boat | ashore, or back to the nearest landing from wherever it is |

With fingers: the left thumb rows and turns, a button takes the boat and brings it back.

| File | Part |
|---|---|
| `src/rowing.js` | pure: where floats, tied and moored boats, landings and the course are; the stroke, how the boat goes, where it may; the clock of the 400 metres |
| `src/row-boat.js` | the player in it: E, the short dark, view, hands, oars, words; the empty boat at the landing |
| `src/row-boat-shape.js` | boat, oars, buoys, the boards at the landings |
| `poseRow`, `rowAt` in `src/character.js` | the rower: back, legs, both hands on the oars |
| `createWake` in `src/streets/water-life.js` | what the boat leaves on the water |
| `src/streets/river.js`, `src/streets/river-bridges.js` | draw floats, buoys and boards; the boat that passes, and which boat has the wake |

**Where it may go.** From the bridge (x -198) to the narrows in the east (x 1108), between the bank and the border. `room(x, z)` is how many
metres of free water there are: it falls evenly towards the bank (`water.shoreAt()`), floats, boats, buoys and the border. Nothing stops the
boat dead: with the bow close to something it turns along it by itself and goes slower, and where it would touch it is pushed off. So W alone
gets one out of every corner. Not under the bridge: behind it the border comes at once.

**The stroke.** `phase` 0..1: the blades are in the water for the first 40 %, and only then does the boat get faster; between the strokes it runs
on. Each oar has its own share (`work`, `back`): to turn on the spot one pulls and the other pushes. A stroke begins just before the blades go
in, so the boat answers at once.

**The view.** He sits with his back to where he goes. From behind the camera looks over him to where the bow points, turns a little after the boat, and goes
back behind it 5 s after he has looked round. Through his own eyes one sees hands, oars, stern and wake; the back swings less, or the head would.

**Nobody is left on the water.** E always brings him back. Whatever else moves him (the map) ends the ride. What the page keeps to start again
where he was (`player.ashore`), and a link made on the river, lead to the landing where he got in.

**The 400 metres** lie between two pairs of flags. The clock starts when he comes in between one pair, from either side, and stops between
the other. The best time is a record in the book (`course` in `src/passport-records.js`).

**Cost.** One draw call (hull and both oars are one mesh of about 800 triangles; the oars' corners are worked out anew in every picture while he
rows) and one more for its shadow. While nobody rows: the empty boat at the nearest landing, within 170 m. The water's shader looks for the wake
only inside the circle that holds it, and not at `low`.

Test: `node --expose-gc tools/test_rowing.mjs` (hours of random rowing on the real river).

## The boat race

On the days `src/year.js` names (Thursdays; who has chosen the calendar in Settings: 10 to 31 October as well) eight boats with four at the oars start at two
o'clock, one every 12 s, in the east of the basin and row through the arch of the bridge, 1192 m. `src/regatta.js` has the race, `src/happenings/boatrace.js`
the people on the wall at the middle landing, who clap when a boat is within 88 m. The boat that passes on any other day (`src/streets/river-bridges.js`) rests.

`boatAt(i, t, out)` is pure: boat i, t seconds after the first start. Each has its own pace (`RACE.pace`, found so that six pass somebody, never three
abreast, never near the arch); whoever passes goes 6.8 m out to the north. A race that has begun is rowed to its end. While the hour stands still
(`?hour=15&day=4`) the next one follows a minute later.

**The player's boat.** They see it 48 m ahead and go round it, 7.6 m off, at most 1.7 m/s sideways; and it is pushed off by them as by any boat (`meet()`).
The lane of the 400 metres lies 20 m and more to the south of them.

**Cost.** One mesh, made when the first race begins: 3,440 triangles, one draw call, none while no boat is in sight or nothing is on. Rowers and oars are worked
out anew in every picture for the boats that are seen: under 0.1 ms. The nearest boat within 170 m has the wake.

Test: `node --expose-gc tools/test_regatta.mjs`.

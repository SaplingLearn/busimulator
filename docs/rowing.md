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

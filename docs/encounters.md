# Encounters: what happens to the player

A squirrel wants his bagel, geese hold up the river path, somebody waves at whoever stands behind him. `src/encounters/index.js`
puts one somewhere near him now and then; each is a file `src/encounters/<id>.js`, listed in `all.js`. Unlike a happening
(`docs/happenings.md`) none has a fixed place or a timetable, and unlike an errand nobody has to do anything.

- **When**: the first after 50 to 100 s on foot, the next 130 to 230 s after the last (`CHANCE`). One at a time, on foot (one in the
  tram, one in a room), never at the wheel. The last five do not come again; what he had least comes first. Remembered in
  localStorage `busimulator.encounters`.
- **Where**: `at` in the file, looked for by `src/encounters/spots.js`: `on` 'pave', 'grass', 'path' (on a walk: only for what does not
  stop anybody, `soft`), 'crossing'; `zones` circles; `d` metres from him; `room`; `tree`. Free and level, off roads, rails, walks and
  doors, away from what `src/happenings/` has there, and where nobody sees it appear (or 70 m off).
- **How**: every one is an event of `src/happenings/`: its people, things and card. So no shader and no draw call of its own.
- **Try one**: `?encounter=geese`, or `__sim.systems.encounters.start('geese')`; `?encounters=0`: none.
- **The book**: `ctx.passport?.add?.('encounter', id)` at the end: a mark like any other (`src/passport.js`). A new one needs a hint and a picture in `src/passport-found.js` (`tools/test_found.mjs`). `title` and `blurb` of each are
  what the note at the edge of the screen says, and are for its page (`ENCOUNTERS` of `all.js`), which is still to come.

## To add one

`{ id, title, blurb, hours, when(how), weight, alone, mode, at | spot(m, how, out), begin(m), people(m), props(kit, m), act(m), step(m, out) }`

- `begin` lays out `m.a`; false: not here. `step` runs every picture: moves things with `out.lift` and people with `out.person`.
- `m.talk(x, z, hint, r)`: E does something there now; `act(m)` does it and returns what is said. `m.hint = ''`: nothing.
- `m.go(phase)`, `m.pt` seconds in it. `m.finish()`: the end, with a mark. `m.drop()`: it came to nothing. It goes when nobody looks.
- `m.holding = 'cup'` and `m.hand()`: in his hand. `m.gesture('wave')`: what he does. `m.say(who, line, note)`.
- Animals: `KINDS`, `put`, `move` of `animals.js` (gaits `hop`, `trot`, `step`; under 500 triangles). `tools.js`: walkers, the trail, `carComes`.
- Lines: short, dry, kind. Nobody hurt, nobody laughed at, no real names. Test: `node --expose-gc tools/test_encounters.mjs <id>`.

## The encounters

| id | where, when | what one can do |
|---|---|---|
| bagel | sidewalk by a tree, 7 to 19 | take a bagel; a squirrel takes it; ask for it back |
| balloon | sidewalk, 8 to 21 | fly up to it or wait below until it sinks; bring it back |
| cat | sidewalk, always | say hello; it walks with you 110 m |
| commuter | in the trolley, at a stop where one gets on | nod to the pigeon |
| companion | sidewalk, 7 to 23 | walk 70 m beside a stranger in silence |
| geese | river path, 6 to 20 | bow; they come along for 70 m |
| hawk | open paving, 7:30 to 18:30 | see it miss eight pigeons, and say nothing |
| laptop | a room where somebody sits at a table and works | watch a laptop for half a minute |
| photo | sidewalk, 8 to 19 | take a photo, from farther back |
| proposal | the BU Bridge, the river landing, the plaza, 16:30 to 22 | nod |
| rabbit | lawns, 4:30 to 8:30 | stand still until it comes |
| raccoon | a bin, 20:30 to 5 | shake hands |
| snail | sidewalk, wet ground (evening to morning, P) | carry it over |
| speech | sidewalk, 9 to 22 | listen three times, applaud |
| turkey | a crossing, 6:30 to 20 | wave it across the road |
| wave | sidewalk, 7 to 22 | wave back |
| witness | sidewalk, within 90 s of a flight | point somewhere else |

Little scenes:

| id | where, when | what one can do |
|---|---|---|
| again | sidewalk, 7 to 22 | meet the same suitcase three times |
| ducks | open paving, 6:30 to 20 | salute eight ducks |
| glasses | sidewalk, 8 to 20 | point at a professor's head |
| lecture | open paving, 8:30 to 19 | raise a hand in a pigeon's lecture |
| phonecall | sidewalk, 8 to 23 | tie a shoe and hear half of a call |
| queue | open paving, 8 to 21 | ask what the line is for, then ask the first in it |
| sidestep | on a walk, 7 to 23 | stand still |
| sleeper | a trolley stop, 6 to 24 | wake a student, or not |
| sorry | a lamp post, 7 to 23 | ask if all is well |
| vending | open paving, 8 to 24 | take a side against a machine |

Reactions (`react: true`, `when(how)`: not by chance, but by what he does; each again after ten minutes at the earliest):

| id | what sets it off |
|---|---|
| gazers | flying lower than 15 m for 2.5 s |
| onlookers | standing still for 35 s |
| circles | running three times round in one direction |
| racer | riding a bike at 2 to 7 m/s |

`asides.js`: words only, out of the mouth of a passer-by who is there anyway: bumped into twice, walked at backwards, run past, landed
beside. One in 45 s at most, the same kind after four minutes. No mark in the book.

`how` has: `mode`, `hours`, `wet`, `speed`, `still`, `run`, `back`, `low` (seconds of each), `turns` (whole ones), `bumps`, `flown`.

## Sounds

`ctx.sound?.play?.(name, x, y, z)`; metres of the world, y above the sea. The name goes into `WORDS` of `src/sound-rules.js`, which says what is
played for it. `cat_meow`, `cat_purr`, `hawk_cry` and `bin_rattle` were made for them (`tools/sound/funny.mjs`); the others are sounds that were there, higher or lower.

Animals: `squirrel-run`, `squirrel-chatter`, `goose-hiss`, `goose-honk`, `cat-meow`, `cat-purr`, `rabbit-thump`, `rabbit-sniff`,
`hawk-cry`, `pigeons-up`, `pigeon-coo`, `turkey-gobble`, `raccoon-chitter`, `snail-pop`,
`duck-quack`, `duck-march` (small feet, many).
Voices without words: `gasp`, `oh`, `hey`, `hm`, `giggle`, `breath`, `cheer`, `psst`, `yawn`, `snore-small`, `voice-whisper`, `voice-speech`, `voice-phone`,
`voice-angry`, `oof`, `pant`.
Things: `paper-bag`, `bin-rattle`, `camera-click`, `balloon-squeak`, `applause-one`, `bonk` (a head, a lamp post, nobody hurt), `splat` (a sandwich),
`machine-hum`, `can-drop`.

## The animals' bodies

`src/encounters/body.js` makes rounded pieces: `loft` lays a closed skin round a row of stations (forward, height, half width, up, down) and colours it
point by point, `limb`, `egg`, `ear`, `blade` are shorter ways to the same. `src/encounters/animals.js` has a row for each kind (`KINDS`): lengths of the
bones, where the joints are, the pieces. `put(kit, KINDS.x, ...)` in `props()`, `move(out, beast, S, mood, dt)` in `step()`:

- `S` is where it is (`newBody()`): `gone`, the metres walked, turns the gait, `v` its speed. A foot on the ground stays where it is until it is lifted.
- `mood` (`newMood()`): `look` (sideways), `nod` (0 up, 1 at the ground), `sit`, `paws`, `wing` (0 folded, 1 open), `beat`, `wag`.
- `beast.fly = true` while it is in the air. `beast.mouth` and `beast.hands` are where it holds something, in the world.
- Every piece has a finer shape for near by (`fine`: 8 m, less for those who come in a flock) and a simple one (`p.simple`), which the happenings swap.
- Numbers with a fraction go from function to function in vectors that are there, not as arguments, so that a flock leaves next to nothing on the heap.

`node tools/test_encounters.mjs animals` (one second): each stands on the ground in every pose, feet do not slide, triangles.

## Contact with the ground, and places that are roads

- `src/happenings/contact.js` draws a soft dark patch under each foot and the body of an animal (one instanced draw call, the material
  the people have). `darken()` in `src/encounters/animals.js` lays it along the slope; at a kerb only the feet get one, in the air none.
  The snail gives its own (`out.dark` in `src/encounters/snail.js`), none while it is carried.
- `places.roadClear` leaves out the lanes of the parkway, the turnpike and bridges. `onFast()` in `src/encounters/spots.js` knows
  them; a new rule for a place has to go through `ok()`, `line()` or `dry()`. `line()` does not look at its own starting point.
- Whoever stands beside the place found (listeners, a queue) needs `off` in the rule, so that nobody stands on the walk.

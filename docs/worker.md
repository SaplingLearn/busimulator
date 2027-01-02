# Traffic and people in a worker

Cars, buses, walkers and cyclists are simulated in a Web Worker, so that drawing does not wait for them. The main
thread keeps what must be there: it says where the player and the camera are, puts everybody where they belong
between two steps, fills the instance buffers, and draws.

| File | Part |
|---|---|
| `src/life-core.js` | both simulations stepped as one, 30 times a second; what a question and an answer look like. Pure |
| `src/life-worker.js` | the worker: builds its own copy of the world from the same files, then runs the core |
| `src/life.js` | the main thread's end: starts the worker, asks once per picture, interpolates |
| `src/traffic.js`, `src/people.js` | draw from `ctx.life.cars` and `ctx.life.people`, or step the simulation themselves |
| `tools/test_life.mjs` | the worker's own file under node, at even, slow and uneven picture rates |

The simulations (`src/traffic-sim.js`, `src/people-sim.js`) know nothing of all this. A field that a drawing file
newly needs from them goes into `writeFrame()` and into the mirror in `src/life.js`.
Somebody knocked over (`docs/falls.md`) is a message of its own, `{ fell: [slot, look, x, z, heading, seconds] }`: `look` so that
it never reaches somebody else who has the slot by then.
A vehicle the player has run into (`docs/driving.md`, "Hits") is one too, `{ struck: [slot, serial, x, z, heading, what] }`, ten times a second while it
slides; `src/loose.js` moves it, the simulation keeps its place until `what` says it drives on or is gone (`STRUCK` in `src/traffic-sim.js`).

## Switches

| In the address | |
|---|---|
| (nothing) | the worker runs |
| `worker=0` | no worker: the simulations are stepped on the main thread, as before |
| `t=..`, `seed=..` | also no worker, so that a picture comes out the same every time |
| `worker=1` | the worker even with `t` or `seed` |

Without `Worker` (node: the bake, the robot, the tests), when the browser refuses it, when the file does not load, when
it reports an error or gives no answer for 30 s of pictures, the main thread takes over in the next frame, and the
console says why.

## How it works

- **It runs ahead.** At every picture the worker is asked for steps up to a little after the next one (30 ms at 60
  pictures a second, up to 300 ms on a slow machine), and the picture shows a moment between two steps that are
  there already. So cars, signals and trains stay on the same clock, and nothing is shown late. The price: whoever has to
  react to the player learns that much later where he is; he is sent where he will be if he goes on as he does.
- **When no new step has come**, things move on as they did for up to 0.1 s, and the worker is asked for more.
- **One time for all.** The clock (`src/clock.js`) starts at the wall clock and then goes on by the `dt` of each picture, at
  most 0.1 s, as the player does. Read off the wall clock at every picture, as it used to be, everybody leapt on whenever a
  picture took long: walkers by 0.3 m and cars by 4 m after a quarter of a second, while the player stood where he was.
- **Nobody appears in sight.** The worker has the camera and the buildings that hide things (`src/occlusion.js`).
  Because its camera is a little old, it takes it to see farther by as much as it was turning and moving.
- **A jump** (60 m for people, 90 m for vehicles, or the clock) fills the streets anew, in the worker. Until that is
  done, some tenths of a second, the picture goes on and what was there stands still. It used to be the picture that stood still.
- **Buffers go back and forth** as transferables and are used again. No SharedArrayBuffer: it needs headers that the host may not send.
- **The same world.** With the same clock and seed the streets are the same as without a worker, to the millimetre. What
  the worker cannot read from files is sent: the parked cars, and every wall that a system
  gives to `ctx.collision.addWalls()` (not those for the player only, `extra`). Trunks, lamp posts and other thin round things
  go there as `{ posts }` (`setPosts()` in `src/people-sim.js`, told by `src/street-solids.js`): walkers step round them.

`setShare(k)` of the two simulations (how many people and vehicles a preset has), where they have it, works the same with
the worker: `systems.traffic.setShare(0.5)` is passed on, and kept for the case that the main thread takes over. Said for the
first time, when the streets are full already, the people start anew with so many; later on the number changes out of sight.

## When a class ends

Monday to Friday `src/people.js` says `setClasses(true)` to the simulation (here the message `{ classes: true }`), never with `t`, `view`,
`seed` or `bench` in the address. Without it the streets are what they always were, to the millimetre. The hours are those of the rooms
inside (`CLASSES` in `src/class-times.js`): 9:15, 10:45, 12:15 and so on. Then, in `src/people-sim.js`:

- **Before the end** a few less are on their way, and nobody new sits down.
- **For a quarter of an hour** about 1.6 times as many want to walk. They come one party after the other from the doors of the buildings with
  class rooms (`src/class-doors.js`), the near ones and those with many rooms first of all. Out of a door that the camera sees nobody comes: then it is the
  nearest way out round a corner. More than half go to another such building. Of those who sit about, four in ten get up.
- **It is still the same number of people** (`capacity`, 250). On Marsh Plaza every place is taken at any time. Room for the wave is made by
  those who get up, by those who went in before unseen, and by whoever is more than 155 m away, where nobody is drawn.
- **Then** one after the other goes in where nobody sees it, until as many walk as before the end (`calm`), and the seats fill again until the next
  class ends. The last one, at 20:45, lets out half as many.

Somebody who finds no room on an island goes a little further along, with a shoulder between the others (`offRoad()`, on any day). Before, he stood
in the lane, a car waited for him, he and twenty others for the car, for minutes.

As long as the rush lasts nobody crosses against the light, not even the few who otherwise do. `tools/test_class_change.mjs` counts all that; `--look --series` prints how it goes.

## No line of cars stands for minutes

What held lines of four to twenty-three cars for up to 4.5 minutes, and what is done about it (`src/traffic-sim.js`, `src/signals.js`, `src/people-sim.js`):

- **A double-parked car.** A bus needs 12 m to swing out and stood 11 m behind it; it keeps its distance now (`roomFor`, `keepOff`), puts the blinker on,
  and the next lane lets one in (`asks`, `letsIn`). Nobody double-parks within 52 m after a crossing, and who does goes soon when three stand behind (`T.doublePark`).
- **A train over the green of a side street**, turn after turn. The street gets its green after the train (`sig.late`), the main street has its seconds back in the next turn.
- **Two who wait for each other:** a left turner passed over for a whole green goes first (`isPassedOver`); who stood a whole turn because others fill the piece
  behind the crossing gets the next room there (`roomFrom`); who has stood for 6 s creeps past somebody who waits beside his way (`T.pastPeople`); and a
  cyclist with the nose of a standing car before his wheel rolls back two metres and lets it by (`bBack`).
- **Kenmore, westbound at half past five:** the inner lane crosses the oncoming avenue and had its green beside theirs. It has its own now, with the street from
  the south (`OWN_GREEN` in `tools/bake_roadnet.mjs`). In three runs of six minutes 61 cars stood over two minutes instead of 155. The rest is rush hour:
  two lanes become one there, and who comes late waits a turn or two.

`tools/test_standing_lines.mjs` holds it, `--old <folder>` shows another version.

## What it saves

Main-thread time of both systems per picture, in ms. Built game in headless Chromium, nothing drawn (no graphics card
here, so this says nothing about pictures a second), clock pinned, quality high, 400 pictures a run, three runs each in turn
on a shared machine, of every number the middle one. Half of the pictures, 95 % and 99 % of them took no longer than:

| | before: 50 / 95 / 99 % | with the worker |
|---|---|---|
| Kenmore Square, 18:00, 203 vehicles, 160 walkers | 3.5 / 4.7 / 8.3 | 1.0 / 1.4 / 5.0 |
| Marsh Plaza, 13:00, 144 vehicles, 250 walkers | 3.0 / 4.1 / 7.4 | 0.9 / 2.0 / 5.2 |

About four fifths of the time was the two simulations; what is left is filling the instance buffers. The worker itself takes
about 0.1 s of processor time a second, on another core. It holds its own copy of the world: about 150 MB more memory (720 to
870 MB for the page after a collection). While the world is built it takes a core that the main thread may want: one wait
between two pictures at the start (0.6 to 0.7 s) was 0.1 s longer in two of three runs and 0.45 s in the third, when the
machine was busy. Until everything was there it took as long as before in those two, and longer in the busy one.

`__sim.ctx.life` in the console has `ahead`, `starved` (pictures without a step in time), `warmMs` and `failed`; F3 shows the
time the steps take in the worker as `sim`.

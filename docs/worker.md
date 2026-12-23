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
- **Nobody appears in sight.** The worker has the camera and the buildings that hide things (`src/occlusion.js`).
  Because its camera is a little old, it takes it to see farther by as much as it was turning and moving.
- **A jump** (60 m for people, 90 m for vehicles, or the clock) fills the streets anew, in the worker. Until that is
  done, some tenths of a second, the picture goes on and what was there stands still. It used to be the picture that stood still.
- **Buffers go back and forth** as transferables and are used again. No SharedArrayBuffer: it needs headers that the host may not send.
- **The same world.** With the same clock and seed the streets are the same as without a worker, to the millimetre. What
  the worker cannot read from files is sent: the parked cars, the treads of the stairs, and every wall that a system
  gives to `ctx.collision.addWalls()` (not those for the player only, `extra`).

`setShare(k)` of the two simulations (how many people and vehicles a preset has), where they have it, works the same with
the worker: `systems.traffic.setShare(0.5)` is passed on, and kept for the case that the main thread takes over.

## What it saves

Measured with software drawing thrown away; see the commit for the numbers. `__sim.ctx.life` in the console has
`ahead`, `starved` (pictures without a step in time), `warmMs` and `failed`; F3 shows the time the steps take in the worker
as `sim`.

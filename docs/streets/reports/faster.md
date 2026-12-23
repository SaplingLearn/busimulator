# Crew faster: the start, the bake, the frames

Branch `realism/faster`, with `realism/streets-next` (509b068) merged in. The older notes are in `faster-state.md`.
There is no graphics card on the machine where this was made: every number below only compares two versions, measured
the same way. How fast it runs on a real computer or phone nobody knows yet; `?bench=1` is there to find out.

## What a system must do to be baked or deferred

1. Add its `create...(ctx)` to `startRest` in `src/world-start.js` and `yield ['name', system]`. That alone defers it: the player
   walks already, its objects join the picture when it is whole and its shaders are compiled, `update()` runs from then on.
2. `main.js` calls `systems.name?.update(dt, ctx)`, with the `?`: for a second or two the system is not there.
3. Slow and small when done (places, tables, walls, merged meshes under about 1 MB): `await baked('name', () => value)`.
4. For a static mesh: `await bakedBatch('name', () => parts, material)` (`src/chunks.js`), the parts as for `ChunkedBatch`.
5. `make` depends on files, constants and other baked values only. Not on the seed, the hour, the query, the camera, the player.
6. It returns plain data (numbers, text, lists, objects, Map, Set, typed arrays): no functions, no three.js objects. A system with
   questions to answer keeps its functions and bakes what they look things up in (see `savedSurface` in `src/surface.js`).
7. Quick but big (a few shapes at a thousand places: lamp posts were 7 MB baked, 0.2 s made): not baked, `await breathe()` in the loop.
8. Needed before the first step: into `startFirst`, and tell `src/warm-up.js` its material. Its size then counts on a slow line.
9. No list of files to keep, nothing to run or commit. What `make` reads with `fetch` and what it imports is noted by itself.
10. `node tools/test_world.mjs`: fails when a value depends on what it must not, or is made a second time in the game.

A call without `await` works too when `make` is not async (`src/people-places.js`).

## Why a stale bake cannot ship

- `tools/bake_world.mjs` plays the game's own start under node and notes each file it read, with its hash, and each module.
- The key is a hash of all that. `npm run build` looks for a bake whose every input is still the same, else bakes (about 20 s, more on a busy
  machine), and fails if anything changed meanwhile. The dev server bakes in the background: the first load after a change is slow.
- The files lie in `world/<key>/` and the key is built into the script, so an old browser cache cannot mix versions.
- `public/models/streets-close.bin` (not committed) had no guard: the build now bakes it when it is missing or does not
  fit the sources (`tools/record-inputs.mjs`).
- NOT covered: `roadnet.json`, `street-records.json`, `ground.json` and the collision segments. They are committed; their tests watch them.

# Crew faster: the start, the bake, the frames

Branch `realism/faster`, with `realism/streets-next` (509b068) merged in.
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

## What it brought (before: `realism/streets-next` 509b068; same machine, shared with nine crews, draw calls thrown away)

| | before | now |
|---|---|---|
| can walk, 100 Mbit/s (2 runs) | 11.9 and 14.2 s | 2.0 and 2.3 s |
| can walk, 10 Mbit/s and a processor 4 times slower (2 runs) | 45 and 48 s | 6.6 and 6.7 s |
| everything there, 100 Mbit/s | the same 11.9 to 14.2 s | 13.1 s |
| longest task before walking | 4.5 s | 0.63 s |
| longest pause after walking (4 times slower) | | 0.47 s (1.4 s) |
| downloaded in all | 10.9 MB | 15.4 MB |
| shaded layers a pixel: bridge, centre, Kenmore, night | 2.77, 3.49, 4.63, 4.30 | 2.13, 2.60, 3.74, 3.25 |
| objects made a frame, KB, the same views | 389, 320, 495, 325 | 300, 294, 418, 261 |
| draw calls, triangles (Kenmore 18:00) | 58, 531,000 | 58, 534,000 (the traffic differs by run) |

The 1.1 s of `d14e5ee` was measured on a quiet machine and the old flat streets; today's 2.0 s was not, so the two do not compare.
Main-thread work a frame is unchanged within the noise (12 to 20 ms here).

Pictures: the 14 views of `measure_load --shots` before and after, frozen at `t=40`: at most 93 of 921,600 pixels differ by more than
2 of 255, 6 by more than 8. The game without any bake (every `world/` file refused) and from the dev server gives the same picture too.

## The rest of the job

- `e5ab315` (buildings by distance) is taken back: never seen running, a second path through the batches, and the avenue's far end
  would appear while one looks at it. It would have saved 0.9 MB before walking.
- The sky is drawn after everything solid, at the far plane. **Whoever opens the ground must write 0.9999 into the depth, not 1**, or the sky
  shows through (`src/transit.js` cut mask was changed for this).
- Each ground pixel once: NOT done here. Crew `surfaces` has it (opening first, stencil, top first) and theirs is better; keep theirs.
- `?bench=1`: six busy views at every preset, average and worst frame times, the processor's work, the graphics card's time where the browser tells
  it, and a button that copies the table. `?bench=high` or `?bench=low,medium` for some presets. About 90 s on a normal computer.
- `tools/measure_load.cjs`: lists the pauses after walking by the system that was being made; `--shots` opens one page at a time.

## For whoever joins

- `src/main.js`, `src/ground.js`: keep this branch's shape. `buildGround` is `groundValue()` (all the work, plain data) and `assembleGround()`
  (materials, order). Crew `surfaces`: its `chunkFlat`, `buildFlat` and the ties first go into `groundValue`, its materials into
  `groundMaterials()`, its orders into the table `HOW`; pass `net` along in `startFirst`; markings likewise return frozen batches.
- Crew `trees` drops the old trees: then delete `planTrees`, `thawTrees`, `mergeTrees`, `treeUnits`, keep `treePlan` in the value.
- What other crews added to the block of `create...` calls in `main.js` goes into `startRest`; per-frame calls get their `?`.
- `createTreesLandscape` and `createLampPosts` are async now. `createStreetKerbs(ctx)` became `streetKerbs(() => surface)`, part of the ground's group.
- `buildTransit` and `buildPlaces` are generators inside (`transitSteps`, `placesSteps`): a bare `yield` at top level lets a frame pass.
- After each join run `node tools/test_world.mjs`; it names what is wrong.
- `CLAUDE.md` was not changed and still needs three lines: the order of the systems is `src/world-start.js`; the build bakes the world and
  `streets-close.bin` by itself; `?bench=1`.

## Not done, not checked

- No real graphics card, no phone, no other browser than headless Chromium. Without `KHR_parallel_shader_compile` (this machine) shader compiling stalls.
- The longest pauses left: the traffic's and lamps' meshes and shaders, the lamp posts' and furniture's batches (0.2 to 0.5 s here).
- On a slow computer the rest takes as long as before (48 s in the slowest test), only one can walk meanwhile. Until the walls of
  `street-solids` are there, trees and lamps do not stop the player.
- The bench ends each view after 2.5 s and at least 6 frames: on a very slow device the worst frame says little.

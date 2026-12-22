# Crew faster: state when the work was put on hold

Branch `realism/faster`. Measured without a graphics card: draw calls thrown away, so the times are main-thread
work and downloads, not frames per second. "Slow" is 10 Mbit/s, 60 ms, processor slowed 4 times (workers are not).

## Done and pushed: four commits

| Commit | What | Can walk, normal | Can walk, slow |
|---|---|---|---|
| start | `realism/streets` 4669c94 | 4924 ms | 20.2 to 21.0 s |
| 92400b8 | the player walks while the far world still loads (`startRest` in `src/main.js`) | 2863 | 10.3 s, line not slowed for workers |
| 2b19ba1 | static world baked at build time, unpacked in workers (`tools/bake_world.mjs`, `tools/vite-world.mjs`, `src/pack.js`, `src/world-*.js`) | 1785 | 7.5 s |
| 732b277 | textures in a worker; Green Line, detail and close files after the first picture | 1465 | 5.7 s |
| d14e5ee | first shaders compiled during the download (`src/warm-up.js`) | 1147 | 4.1 s |

Pictures of 14 fixed views: the same to within a few dozen pixels after each commit. All of `npm test` last
passed on the code of 2b19ba1; it was NOT run again for 732b277 and d14e5ee.
Fixed views (`?view`, `?t`) still wait for everything, so other tools work unchanged.

## Half done, last commit: UNTESTED

Load by distance. Silhouettes further than 350 m from the start move from `near.bin` to `far.bin`
(2.1 -> 1.2 MB before walking) and join the same batches later, with no extra draw calls:
`ChunkedBatch.split` and `grow` (`src/chunks.js`), `room` and `base` (`src/pack.js`), `loadFar`
(`src/buildings.js`), `refresh` (`src/culling.js`). The bake itself ran; the game was never seen with it (the
picture check was cut off). If it misbehaves, revert that one commit: d14e5ee is sound.

## Next

1. Check and measure the last commit, run `npm test`.
2. Pauses after walking starts (one of 0.9 s, 4.5 s on slow): traffic, people, city lights, Green Line. Slice
   them, or bake the parked cars and places.
3. Frames, measured but not touched: about 5 ms of our own work, 380 to 500 KB allocated a frame, 1.6 to 4.7
   shaded layers a pixel. Draw the sky last (it shades every pixel now); ground once by stencil
   (`code_drawing.md` section 2); railway ties in the shader.

## How to test and measure

    npm run build && npm test
    node tools/measure_load.cjs --load [--link="slow link and processor"] [--profile]
    node tools/measure_load.cjs --frames        node tools/measure_load.cjs --layers [--shares]
    node tools/measure_load.cjs --shots=<dir>   (--dist=<other build> for the old one; compare the two)

Positions must stay exact in the packs: rounded even to 1/16384 m, faces in one plane flicker.

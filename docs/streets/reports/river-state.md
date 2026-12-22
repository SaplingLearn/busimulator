# State note of crew river (stopped on 2026-12-22 by the owner's hold on the street crews)

**Done and pushed**, all of `npm test` passing: everything in `river.md` under "What was built".

**Half done**
- *Merging.* The branch holds crew `core` up to c8708c8 (with `network`). `core` has pushed since; a trial merge of
  d4690ef gives 4 conflicts, not resolved. `core` says its cut at tram crossings is wrong there and right in `streets-next`.
- *The fresh look.* `TEAM.md` asks for a helper who did not build it. One was started and stopped before it reported, so
  there are no independent scores.

**Next, in this order**
1. Merge the newest `core`. Keep both sides: `isLowered` must go on skipping roads with `deck: true`, the river mask must be
   drawn after the plate under the lowered roads (renderOrder -8.75 after -8.8), and `places.groundY` takes the asker's height.
2. The independent check, at 0.5, 2, 10 and 50 m, by day and at 21:00.
3. The list "Not done, or not right" in `river.md`: lanes and bikeway on the bridge first (needs `network`'s bake).

**How to test**
- `node tools/test_river.mjs` (about 6 s) for heights, reach and traps; `npm test` for everything.
- `npm run build && npx vite preview --port 4201`, then `node tools/shoot.cjs 4201 <outdir> --quality high name='view=street&...'`.
  `eye` is an absolute height: on the bridge use 7 to 8.2, on the footbridges 5.85.
- If a new map bake moves a way, `src/streets/ways.js` no longer finds it: nothing is raised and the first check of
  `test_river.mjs` fails. Put the new end points there.

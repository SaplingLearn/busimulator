# Streets: how the crews work

Goal: the streets of the campus must look and feel as real as the best browser city there is, for a
player at 1.65 m eye height who looks along the street, down at their feet and at every object they
pass. The buildings are being rebuilt in fine detail on other branches; do not touch them
(`tools/make_building_models.py`, `tools/closeup/`, `src/building*.js` except where a job says so).

Read first: `CLAUDE.md` (rules), this file, and the studies in this folder that your job names.

## Rulings

- **S1. Real kerbs, by lowering the roads.** Sidewalks, buildings, trees and furniture stay at y = 0;
  carriageways go to y = -0.15. Drawn with the opening mask and two depth plates, as the rail cut does
  it (`code_heights.md` sections 3 to 5). Owner: crew `core`.
- **S2. One height function.** `src/surface.js` answers `surfaceY(x, z)`; nobody writes a ground height
  as a number. Until crew `core` is merged, parts ask `S.y(x, z)` of the street kit.
- **S3. One part, one file, one job.** A part of the street lives in `tools/streets/parts/<name>.mjs`
  (`code_drawing.md` section 8.2: `id`, `order`, `budget`, `materials`, `claim(S)`, `build(S, out)`);
  the bake finds it by listing the folder. No index file, no edits in shared files. Something shared
  that is missing is asked for in the report. Owner of the bake, the kit and the check: crew `tier`.
- **S4. Close tier:** 25 m cells, seen to 40 m, at most 12,000 triangles a cell (8,000 at Kenmore), one
  draw call. Flat patterns (grain, joints, courses, cracks, stains, worn paint) belong in the ground
  shader, not in triangles.
- **S5. Real places where public records give them** (hydrants, trees, lamps, signals, ramps, signs):
  crew `records` bakes them. Rules place only what the records do not know.
- **S6. No photo textures** (`CLAUDE.md`), until the owner decides otherwise. The one exception is the
  branch `realism/look-test`, which exists so that the owner can compare and decide.
- **S7. Lettering:** none of real organisations, makers or brands. Traffic symbols and plain words
  such as STOP are fine. Do not model or describe cameras, alarms or door access.

## The loop

Every job runs the same loop until nothing worth fixing is left:

1. look at the real thing (published photos for looking only, standards, public records), note the source;
2. build the smallest version that works; 3. run the checks; 4. photograph it in the game at 0.5, 2, 10
and 50 m, by day and at 21:00, and **look at every picture**; 5. write down the worst three things that
still give it away as a model; 6. fix them; go to 3.

Then a helper that did not build it looks at it fresh, tries to break it, and scores it from 0 to 2 on:
shape, size and place, surface, wear, how it meets the ground, night, no repeats, speed. A job is
done with no 0 and at most two 1s.

Big jobs are cut into tiny ones: one helper for one thing (only the hydrants, only the tree pits). Use
helpers side by side when the files do not overlap; at most four on one machine.

## Branches and reports

- Each crew pushes only to its own branch, `realism/<crew>`, at least every 30 minutes, so that no work
  is lost if a machine stops. Never to `main`, `claude/realism-pass` or `realism/streets`. No pull
  requests and no comments on GitHub: the orchestrator merges.
- Generated files (`public/models/*.bin`, `*.glb`, big bakes) are not committed unless the job says so.
- No model names and no personal details in files, commit messages or web requests.
- Finish with: `npm run build` and `npm test` passing, the branch pushed, and a report in
  `docs/streets/reports/<crew>.md`: what was built, sources, pictures looked at, scores, what is not
  done, what other crews should know.

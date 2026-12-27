# Plan: facade pass

Goal: buildings that hold up at eye level from 5 to 30 metres. Today 449 buildings are 126,000
triangles: flat walls, with every window, door and brick painted in a 128 x 64 pixel band per
storey, drawn into a 420,000 pixel frame. They are accurate and plain. After this pass a player
standing on the sidewalk should see window frames and sills, door surrounds, cornices, stoops,
storefronts and sharp brick and stone, in the same stylized look.

This file is the shared contract. Every build agent reads it first, then `CLAUDE.md`.

## What stays as it is

- Every rule in `CLAUDE.md`: no logos, wordmarks or lettering of real organisations, no brand
  names, nothing from a photo, Warren Towers finished (until 27 December 2026: now as it stands, `refs/survey/warren-today.md`), stylized and code-drawn only.
- Settled facts from the survey: heights, storey counts, opening counts, materials and colours
  already applied from `refs/survey/landmark-corrections.md`. This pass adds depth and sharpness.
  It does not re-decide shapes.
- Sources are the files under `refs/survey/` only. No web lookups. Where the survey says nothing
  about a building, use the generic treatment of its type; do not invent a specific feature.
  Anything marked NOT RESOLVED is not guessed at.
- Plain three.js, no new dependencies. The generator stays pure standard-library Python and runs
  offline (`python3 tools/make_building_models.py --lights`, about 7 seconds today; keep it
  under a minute).

## Sources, by what they hold

- `refs/survey/facades.json`: full facade sheets for checklist rows 1 to 18 and three terraces
  (east of Kenmore). `enums` and `notes` explain the fields.
- `refs/survey/b5/08a-building-rows-66-137.md`, `08b-building-rows-139-205.md`,
  `08c-rows-11-28-east-of-kenmore.md`, `10-second-pass-buildings.md`: row-by-row notes for the rest.
- `refs/survey/building-checklist.csv`: row number -> OSM id, position, segment.
- `refs/survey/landmark-corrections.md`, `b5/05-landmarks.md`, `b5/04-west-end.md`,
  `b5/03-gathering-places.md`: landmarks.
- `refs/survey/b5/OPEN-ITEMS.md`: survey items not in the code yet, with file and constant.
- `refs/survey/b6-quick-checks.md`: newest, overrides older notes where they differ.

## Two tiers of geometry

`Mesh` (in the generator) now has `mesh.detail`, a second `Mesh` with the same methods.

- `mesh`: anything that changes the silhouette or is seen from far away: cornices, parapets,
  bays, stoops, canopies, dormers, chimneys, roof plant.
- `mesh.detail`: small pieces that only matter up close: window frames, mullions and reveals,
  sills, lintels, hood moulds, door surrounds and leaves, railings, brackets, dentils, lamps by a
  door, downpipes. The runtime will draw this tier only within a distance set by the quality
  setting, will not use it for occlusion or collision, and it casts no shadow.

Until the runtime agent lands that tier, `main()` folds the detail into the main mesh, so
everything you add is visible in your own screenshots today.

Triangle allowances for the whole campus (the generator prints both totals):

| Area | main mesh, added | detail tier |
|---|---|---|
| rows | 30,000 | 160,000 |
| blocks | 30,000 | 160,000 |
| landmarks-a | 25,000 | 140,000 |
| landmarks-b | 25,000 | 140,000 |

Spend them where a walking player looks: the ground floor and first floor of street-facing
edges first, then upper floors, then sides. Nothing on walls that face a party wall or a rear
yard nobody can reach.

## Who owns what

One file, six agents. Stay inside your own functions so the branches merge.

| Agent | Owns |
|---|---|
| runtime | `src/main.js`, `src/buildings.js` (except the texture block), `src/chunks.js`, `src/culling.js`, `tools/bake_collision.mjs`, `src/collision.js`; in the generator only `Prim`, `Mesh`, `write_glb` and the write step in `main()` |
| atlas | in the generator everything that paints: `Canvas`, every `paint_*` function, `make_atlas`, `register_window`, `band_average`; in `src/buildings.js` only the `if (map) { ... }` texture block (or a new `src/atlas.js` it calls) |
| rows | rowhouse and terrace geometry: `ord_conf_row`, `ord_row_front`, `ord_bow`, `ord_door`, `ord_stoop`, `ord_rail`, `ord_gable`, `mansard_top`, `add_bay`, the row branch of `build_ordinary` |
| blocks | apartment, shop and auto types and every generic building: `ord_conf_apt`, `ord_conf_shop`, `ord_conf_auto`, their branches of `build_ordinary`, `build_volume`, `build_walls`, `add_door`, `build_flat_top`, `add_mech`, `add_fins`, `add_arcade`, `build_canopy` |
| landmarks-a | `landmark_chapel`, `landmark_arcade`, `landmark_cas`, `landmark_theology`, `landmark_hayden`, `landmark_gsu`, `landmark_lawtower` and their helpers (`chapel_*`, `cas_*`, `gsu_*`, `tower`) |
| landmarks-b | `landmark_warren`, `landmark_cds`, `landmark_questrom`, `landmark_modern`, `landmark_stuvi`, `landmark_arena`, `landmark_castle`, `landmark_garage`, `landmark_whoop`, `landmark_default`, `landmark_ballpark` and their helpers |

Rules that keep the merge clean:

- Geometry agents add NO atlas bands and do not edit any `paint_*` function, `NBANDS` or the band
  constants. If a painted band needs to change for your geometry to line up, say so in your
  report; the atlas agent owns it.
- The atlas agent keeps the logical layout: 128 x 64 logical pixels per band, the same band
  numbers, the same window rectangles from `register_window` (in logical units), the same `v` for
  each band. Geometry and lit windows are placed from those, so they must not move.
- New plain materials: each geometry agent has its own empty `PLAIN.update({})` block, labelled
  with its name, just above `material_defs()` in the generator. Add materials only inside your
  block, with names prefixed by your area (`row_`, `blk_`, `lma_`, `lmb_`). Do not edit the other
  blocks or the shared material tables.
- New helpers go next to your own functions with your prefix. Do not change the signature of a
  helper someone else calls (`ord_storeys`, `ord_box_strip`, `light_windows`, `storey_lines`,
  `facade_mats`, the `Mesh` methods).
- If you must touch a line outside your area, keep it to that line and list it in your report.

## Windows: paint, geometry and light must agree

A wall tile repeats one band per bay. The painted window sits at the rectangle the band
registered. `light_windows()` puts the night-time lit quad at that same rectangle, and
`settle_lit()` lays it on the wall itself, behind whatever stands in front. Any frame, sill, lintel or reveal you add goes around that same rectangle. If you
recess the glass, move the lit quad to the glass plane too. Check every change at night
(`&hour=21`) as well as by day: lit quads must sit inside the frames, with no floating panes.

## Working method

- Make your own worktree from the shared branch and work only there:
  `git -C /home/claude/busimulator worktree add .claude/worktrees/<NAME> -b facade-<NAME> origin/facade-detail`
  then `ln -s /home/claude/busimulator/node_modules node_modules` inside it.
- Loop: edit, `python3 tools/make_building_models.py --lights`, `npm run collision`,
  `npm run build`, `npx vite preview --port <YOUR PORT> --strictPort &`, then screenshots with
  `node /tmp/claude-0/s/212701904487/scratchpad/shoot.cjs <port> <outdir> name='<query>' ...`
  (it prints draw calls and triangles per shot). Use `?view=street&lng=..&lat=..&yaw=..&eye=1.7`
  with `&t=40&hour=13&pixels=2000000` so the picture is sharp, and `&hour=21` for night. Building
  positions are in `public/data/building-models.json` and `refs/survey/building-checklist.csv`.
- LOOK at your screenshots with the Read tool and keep going until they read well from the
  sidewalk: no z-fighting, no frames floating off their windows, no pieces poking through
  neighbours, nothing blocking a sidewalk or doorway. Take before and after pairs from at least
  six spots in your area, day and night, into
  `/tmp/claude-0/s/212701904487/scratchpad/shots/facade/<NAME>/`.
- `npm test` (about 3 minutes) and `npm run build` must pass before you finish.
- Commit SOURCE ONLY. The generated files (`public/models/*.glb`,
  `public/models/buildings-charles-river-detail.bin` (the detail tier, written by `npm run buildings`),
  `public/data/building-models.json`, `public/data/building-footprints.json`,
  `public/data/lit-windows.bin`, `public/data/collision-glb-segments.bin`) are regenerated by the
  integrator after the merge: restore them with `git checkout -- public/models public/data`
  (and delete an untracked `-detail.bin`) before committing. Push your own branch `facade-<NAME>` to origin. Never push to `main` or
  `facade-detail`.
- Commit messages end with these two lines:
  `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`
  `Claude-Session: https://claude.ai/code/session_01Gr79fiXSAQYHofgfRhQVku`

## Report

Finish with: what you built, which survey rows or landmark notes it came from, triangles before
and after (main and detail), absolute paths of your best before and after screenshots, what you
left out and why, and any line you touched outside your area.

# Plan: realism pass on the buildings

Goal: a player standing 1 to 15 metres from any building should see a real one: windows set back in
the wall with sashes, reveals and a room behind the glass, brick at brick size, moulded cornices and
sills that catch the light and shade the wall below, doors with leaves, frames and hardware, and the
small services every real building carries. The style stays the game's own: modelled and drawn in
code, flat-shaded, no photographs.

This file is the shared contract. Read it first, then `CLAUDE.md`. `docs/plan-facade-pass.md` is the
previous pass: its rules on windows, paint and light still hold where this file says nothing.

## What stays as it is

- Every rule in `CLAUDE.md`: no logos, seals, mascots, wordmarks or lettering of real
  organisations, no brand names, nothing from a photo in the repo, Warren Towers finished.
  Blank sign panels, plain street numbers and generic pictograms are fine.
- Heights, storey counts, opening counts, colours and massing already applied from the survey.
- No new dependencies. The generator is standard-library Python, offline and deterministic: the
  same input gives the same bytes. Sources of facts, best first: `refs/survey/b6-quick-checks.md`,
  the rest of `refs/survey/`, then what an area's dossier records with its source. Things marked
  NOT RESOLVED are not guessed at: use the generic treatment of the building's type, and never
  present a generic choice as a surveyed fact in a comment.

## Three tiers of geometry

| Tier | Holds | Drawn to (high preset) | Collision, occlusion, shadow |
|---|---|---|---|
| `mesh` | silhouette: cornices, bays, stoops, dormers, canopies, plant | always | yes |
| `mesh.detail` | what reads from across the street: frames, sills, lintels, railings | 150 m (ultra 240 m) | no |
| `mesh.close` | what only reads within about 40 m: recesses and sashes, moulding profiles, muntins, door panels and hardware, brackets, vents, meters, lamps, joints, fixings | 50 m (ultra 80 m), growing in over half a second | no |

- The generator writes the close tier to a file of its own, `buildings-charles-river-close.bin`
  (`write_close_bin` documents the format). `src/buildings-close.js` keeps it packed in memory and
  expands only the 25 m cells round the camera. It takes any flat face, textured or not, but no
  emissive material; a face with a side over 8 m is cut up, so that it cannot stand out from a wall
  half drawn. Copies of one piece cost almost nothing on disk, whatever way they face.
- Every vertex attribute worked out from the source material or the geometry is added in one
  place for all three tiers: `addVertexAttributes()` in `src/buildings.js`.
- New work goes on `mesh.close` unless it changes the silhouette. A piece on `mesh.close` must not
  leave a hole or a jump when it disappears at 50 m: it refines something the other tiers show.
- Where existing `mesh.detail` pieces are too small to see beyond 50 m, move them to `mesh.close`.
  That is how busy views get back under budget. **No area may raise its `mesh.detail` total**, and
  the main mesh may grow only for a silhouette change (about 1,000 triangles an area).
- Nobody walks into the close tier's pieces, so nothing on it stands out more than 0.3 m from the
  wall below 2.2 m. Anything bigger is a real object: put it on `mesh` and keep doorways, sidewalks
  and mapped footways clear.
- Triangles, whole campus: about 2.2 million on `mesh.close` (its file at most 8 MB), because only the nearest few
  buildings are ever drawn. Each area has its own allowance (in its brief). What counts per view is
  how much stands within 50 m of one spot: keep any single 25 m x 25 m x full-height cell under
  40,000 close triangles (the generator warns above that; the GPU batch holds 320,000 in all and
  drops the farthest cells first when it is full), and prefer street fronts, the ground floor and the first floor, then upper
  floors, then sides. Nothing on party walls or yards nobody can reach.

## Where the code goes

- `tools/closeup/<area>.py`: each area's own module (see `tools/closeup/__init__.py`: `G`, `PLAIN`,
  `BUILDINGS`, `finish()`). Put new geometry here.
- `tools/closeup/kit.py`: shared pieces (recessed windows, mouldings, railings, doors, services).
  Use it before writing your own. Only its owner edits it; if a piece is missing, write it in your
  module and say so in your report.
- `tools/make_building_models.py`: edit only the functions your area owns, and keep edits small: a
  call into your module, a piece moved from `detail` to `close`, a fix. If a line outside your area
  must change, change that line only and list it in your report.
- Never edit atlas painting (`paint_*`, `make_atlas`, band numbers, `register_window`), `src/`, or
  the glTF and binary writers, unless your brief says you own them.

## Real sizes

Use these unless the survey gives a better figure. Metres.

- Brick 0.203 x 0.057 with 0.010 joints: three courses to 0.203. Limestone ashlar courses 0.3 to 0.6.
- Window reveal (glass behind the wall face): masonry 0.10 to 0.15, punched openings in precast
  0.20 to 0.30, curtain wall 0.02 to 0.05 with caps standing 0.05 to 0.10 proud.
- Double-hung sash: stiles and top rail 0.045, meeting rail 0.035, bottom rail 0.075, upper sash
  0.035 in front of the lower one, muntins 0.022. Sill 0.06 to 0.12 thick, 0.04 to 0.06 proud, sloped,
  with a drip. Lintel 0.20 to 0.30 high.
- Door leaf 0.91 x 2.13, frame 0.05, panic bar at 0.97, lever at 0.95, kick plate 0.25 high.
- Step riser 0.15 to 0.18, tread 0.28 to 0.32, nosing 0.025. Handrail at 0.86 to 0.96, pickets 0.016
  square at 0.11 centres, newels 0.04 to 0.08.
- Downspout 0.10 x 0.075 with a bracket every 2.4 m; gutter 0.13 to 0.15.

## Windows: paint, geometry, glass shader and light must agree

A wall tile repeats one painted band per bay; the painted window sits at the rectangle its band
registered (`register_window`, logical 128 x 64 units). `light_windows()` puts the lit quad there.
The surface shader (`src/building-surface.js`, `src/building-glass.js`) reads the same rectangles:
it draws real-size brick and stone on the wall part, and on the glass part it draws the pane set
back in its reveal, reflections and a room behind it. So:

- Geometry goes around that rectangle: casings, sills, heads, a sash or muntins standing in the
  opening. Do not cover the pane with an opaque quad, and do not model a second pane in front of it.
- Plain-colour materials called glass (`glass_dark`, `wall_glass`, ...) get the glass shader too.
- Check every change by day and at `--hour 21`: lit panes sit inside their frames, nothing floats.

## Working method

- Your own worktree and branch (paths in your brief). Never edit the main checkout.
- Loop: edit; `python3 tools/make_building_models.py --lights` (about 17 s); `npm run build` (3 s);
  `npx vite preview --port <PORT> --strictPort` in the background; then
  `node tools/shoot.cjs <PORT> <outdir> --sheet way/<id> ...` (about 5 s a picture; it finds camera
  spots outside every footprint by itself; `--views front,close,rake`, `--sides`, `--hour 13,21`).
  Open the sheet with the Read tool and look. Four cores are shared by eight agents: keep sheets to
  six pictures or fewer, and stop your preview server when you finish (by its own process id).
- `python3 tools/check_closeup.py` must pass: no stray, degenerate or oversized pieces.
- Look at your work the way a player would: from the sidewalk, square on, along the wall, at a
  corner, by day and at night. Fix z-fighting, floating or buried pieces, pieces poking through a
  neighbour or a bay, repeats that look stamped, and anything that blocks a door or a sidewalk.
- Commit source only (`tools/`, `src/`, `docs/`). The generated files under `public/` are rebuilt
  after the merge: `git checkout -- public` before committing, and delete untracked files there.
  Do not push.

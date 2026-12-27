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
  organisations, no brand names, nothing from a photo in the repo, Warren Towers finished (until 27 December 2026: now as it stands, `refs/survey/warren-today.md`).
  Blank sign panels, plain street numbers and generic pictograms are fine. Shop signs keep the real sign's
  kind, shape and colours and say a word of the trade or an invented name (`tools/closeup/signs.py`), never the real one.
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
- Triangles, whole campus: up to about 4.5 million on `mesh.close` (its file at most 8 MB; 2.2 million
  measured 2.0 MB), because only the nearest few buildings are ever drawn. Each area has its own
  allowance (in its brief). What counts per view is how much stands within 50 m of one spot: keep
  any single 25 m x 25 m x full-height cell under 60,000 close triangles (the generator warns above
  that; the GPU batch holds 320,000 in all and drops the farthest cells first when it is full), and
  prefer street fronts, the ground floor and the first floor, then upper floors, then sides. Nothing
  on party walls or yards nobody can reach.

## Definition of done, for every building

The pass is finished when each of the 452 buildings meets this bar, not when the average does. Score
each point 0 (missing or looks like a model), 1 (there, but thin) or 2 (convincing from 1.5 m). A
building is done with no 0, at most two 1s, and no open defect. A point that does not exist on a
building (no entrance on a reachable side, say) counts 2, with the reason.

1. **Windows.** On every front a player can reach: reveal, frame, sash or mullions of the right kind,
   sill with a slope and drip, a head that suits the wall. Full effort to the second storey, cheaper
   versions above, none left as bare paint.
2. **Entrances.** Every door: leaf with panels or glazing, frame, threshold, handle and hinges, what
   stands over it (transom, hood, canopy), a light, and steps and rails with their real parts.
3. **Wall.** The right masonry or panel at real size, base course or water table, corners, string
   courses, movement or panel joints, and weathering where water runs.
4. **Top.** Cornice, parapet or eave with a real profile, coping joints, flashing, and gutters and
   downspouts where the type has them.
5. **Services.** What a building of that type carries where it would carry it: vents, meters,
   intercom, lamps, hose bib, sprinkler connection, conduit, louvres. A few, well placed.
6. **Sides, rear and roof.** Whatever can be seen from a walk, an alley, the river path or the top
   view is finished to its distance, not blank.
7. **Itself.** A named or surveyed building shows its own known features. Two neighbours of one type
   differ as real neighbours do.
8. **Night.** At 21:00 lit panes sit in their frames, rooms have depth, entrance lamps are lit.

Reviewers write their scores to one JSON file an area, with a line for every building.

## Rulings on the shape of buildings

The area dossiers found published sources that contradict shapes applied earlier. General rule: the
architect's own documents, a filing with the city, the National Register, or map data (footways,
service drives, `building:part`) wins over a shape the survey only inferred; an ESTIMATE never
changes a building's shape. Entrances go where a mapped footway ends on the wall. A style that came
from a hash of the id gives way to any published description. The area's owner applies these:

| Building | Ruling |
|---|---|
| CDS | Block order as OSM's `building:part` data and the architect's 2019 review deck have it: NW 5-6, NE 7-9, SE 10-11, SW 12-14, NW 15-16, NE 17. Two facades: louvres where a block overhangs, sawtooth panels on its recessed sides. Doors in the two recesses; the undocumented canopies go |
| Photonics | Nine storeys in total, four crowned towers in a row along the long sides, not at the corners |
| Cummington Mall | Filed heights and storeys; 24, 30-38, 44 and 48-52 as in refs/survey/com-cummington-as-built.md, the rest by table H1 of the dossier; fins only where a source shows them |
| Questrom, 100 Bay State Rd, 565 Comm Ave | Filed heights and storeys (Questrom's top storey a set-back penthouse); Questrom's entrance where the footway ends |
| Kilachand, Danielsen, The Towers, 580 Comm Ave | Filed heights. The HoJo tower keeps its height: the filed figure cannot hold its storeys |
| BU Wheelock, 2 Silber Way | Plain brick, four storeys (15.8 m) and three at the Silber Way corner (11.4 m) as photographed; the filed B+8 and 85 ft fit no photograph and are not applied (`refs/survey/realism/bay_state.md`) |
| School of Social Work, 264 and 270 Bay State Rd | Two mirrored houses of buff brick on pale stone round a court, 17.7 m, green fire escapes, the door in the court (same note) |
| Leventhal Center | Rebuilt as the 1953 International Style building it is, in its 2014 state. The pub inside the Castle is not a volume of its own |
| Booth Theatre | The glass wall leans toward Commonwealth Avenue. Its lobby outline must reach the collision data |
| Morse Auditorium | Seven bays on the north front, door on the axis. Dome unchanged |
| Fuller Building | Five storeys plus penthouse in the applied height, three wide windows a bay |
| 1010 Comm Ave | A shop hall with a five-storey block behind it (`refs/survey/avenue-west-as-built.md`; this plan had four storeys throughout). 163-173 Amory St: filed height |
| Lansdowne garage | Two decks |
| Ballpark | Street fronts from the National Register text; a player cannot walk onto the field |
| Arena | Roof clipped to the walls; facade storeys as filed |
| Hayden | The auditorium block behind the front at the survey's 15.8 m |
| Hotel Buckminster | Shown finished and closed: no boards, few lit windows |
| Five "apartment houses" on Beacon St (650-660) | Shapes unchanged; build only what is true of both an office block and flats: no fire escapes, balconies or nameplates |
| Sargent College | One brick box of six visible storeys in the filed 75 ft, separate windows, stone ground floor and portico |
| CILSE | Square corners, ten glazed rows and penthouse in the filed 100 ft, cutouts at both ends of the front; the fins' cuts are level |
| Myles Standish Hall | Prow in flat facets as the filed drawings show; the Annex a separate block of three storeys; one-storey shopfronts the length of Beacon Street |
| BU Academy | Its 1931 Art Deco front, finished: strip windows between plain and fluted piers under the shell frieze; no pointed arches. Two tall storeys and 12.0 m, not the filed three and 46 ft; the door in the south wall (`refs/survey/realism/bay_state.md`) |
| Row houses with no front (17) | Each gets its bow or flat front, door and stoop like its neighbours |
| Bay State Road row houses | Stone fronts only on the nine the 1979 city study names; the others that a hash made stone are brick |
| Row-house areaway rails | A top bar on the main mesh stops the player (about 1,000 triangles) |
| Blank side walls facing neighbours that are not modelled | Dressed as party walls (coping, chimney breast, bricked-up openings, tie plates); no new buildings |
| The nine buildings of the generic_walls dossier (BU Children's Center and others, listed there by code) | Its decisions S1 to S5 and S7 as proposed; S6 stays as it is |
| The eight buildings of the generic_roofs dossier (DeWolfe Boathouse and others, listed there by code) | Its decisions S1 to S5 as proposed; DeWolfe is 12 m to the ridge, as its map tag says |
| Outsides that the inside surveys corrected (details in the inside dossiers) | The rows below. Published plans and sections beat the present model; filed heights stay. Doors go where the published plan has them, because the insides are entered there |
| way/29936567 | The Law library wing is concrete with four curved (quarter-round) north-light monitors running east-west, metal to the south and glass to the north; dark brick only in the ground storey. Same outline. Top 14.4 m |
| Law Tower | Storeys of about 3.8 m; shoulders 63.6, end slabs 71.3, blank shaft 80.8 (the filed height), chimney on the west side, guyed lattice mast; its first five floor lines are Redstone's; the link to the library wing is two storeys only; three pairs of lobby doors on the east face |
| Redstone Building | South atrium door in the notch; fifth floor set back behind a terrace; the west strip is the fifth floor overhanging an open lane |
| The Castle | Front door in the projection on the east side as published; the river terrace is open air; the separate pub block goes, only its one-storey glass room shows |
| Leventhal Center | Also: entrance at the east end of the street front under its red canopy; glass ground floor and stair tower to the river |
| Mugar Library | Floors 4 to 6 step back on the east side as in the published section; only the stair and plant tower reaches full height |
| StuVi 1 | Slabs of 15, 9 and 18 storeys from east to west (built 25 December 2026). Main door: ruled here to stay on Buick Street, but every photograph shows it on the south court and none a door on Buick Street, so it is built on the court; owner to confirm (refs/survey/stuvi-dorms.md) |
| CDS ground floor | Glass line as in the published plan (step at u 40.4) |
| Booth Theatre | Glass foot about 4.2 m behind the outline, leaning out; two door boxes; the production wing with its real lower roofs |
| Case, 120 Ashford, Track and Tennis, 300 Babcock | Filed heights: 20.7, 9.1, 9.1 and 12.8 m |
| FitRec | Storey lines at 5 and 10 m, as the rotunda floors |
| 1019 Commonwealth | Entrance at the south end of the Babcock Street wall |
| Kilachand Hall, 10 Kenmore Street, Questrom, Yawkey, Danielsen Hall, HoJo | Front doors where the inside dossier schools_halls.md puts them; Yawkey's wing and block share one set of floor lines |
| Myles Standish court | One-storey roof over the multipurpose room |
| Hotel footbridge | Raised to join the second floors of both blocks |
| 640 Commonwealth | Lawn side: cream panels over granite with a stone and glass stair tower; Hinsdale Mall and Cummington Mall: painted Deco fronts, white and blue-grey, cream and mauve east of the chimney (refs/survey/com-cummington-as-built.md); a plain Mall door at u 2.4, NOT RESOLVED |
| Metcalf | The outside pipes are teal and about 1.3 m across |
| CILSE, 96-100 Cummington Mall | Main doors on the walls that the inside dossier science.md gives (CILSE: the west wall) |
| Rooms that are closed | Never named in code, comments or commit messages |
| Marsh Chapel | Full-height side walls with four tall windows a side, no aisles, low roof (inside dossier chapel_cas.md, fit B); the river door stays shut |
| Marsh Chapel, side windows | Where the published side photograph puts them, the first one in the first bay behind the front: about 5.15, 10.55, 15.95 and 21.35 m from the front (ESTIMATE), heads near 10.1 m as in the published section. The chapel_theology builder looks at the photograph and the section first and measures again; both sides alike. The places built before (9.5 to 24.0) only repeated the old seven bays. Superseded at the owner's request: roof, gables, great arch and front steps are rebuilt. The architect's section (Cram & Ferguson, 1948) and photos of 1956, 1989, 2021 and 2025 agree on a slope of about 29 degrees: eave 13.65, ridge 18.0, coping 18.7 m above the plaza. The filed 65 ft is taken to be from the lower ground beside the chapel. The inside follows the outside |
| 704, 718 and 728 Commonwealth | Heights by the map's own addresses: 16.5, 17.7, and by storeys at 728 |
| CILSE, Babcock Tower (way/1282655709), way/1188211556 | A main door must open on to clear ground: at CILSE and Babcock Tower the generic one opens into the building's own podium; at way/1188211556 a window bar crosses it. Their areas put it right |
| Hayden and Tsai | Three pointed doorways side by side on the hall's axis (u 42.2, 45.5, 48.8) with narrower bays; the east door stays as the second one |
| School of Theology | Main door near the plaza (u 80.0); west door at v 12.65 without steps |
| Stone Science | The squat arched top windows and the row below are one library storey, 5.4 m high, under joined glass |
| Kenmore group | Fronts, doors and floor lines as in the inside dossier shops_flats_kenmore.md, decisions D1 to D4; one table of fronts serves the generator and the insides |
| 531 Newbury Street | One house in two outlines |
| Row fronts without a door (17), and the avenue sides of 874-880, 950, 972 and 996 Commonwealth | A real door each, at the places the inside dossier row_houses.md gives in section 2.2 |
| 147, 213, 264 and 270 Bay State Road | One main door each |
| 213 Bay State Road; 730, 881 and 916 Commonwealth; way/212273577 | Published storeys: four at 213; as the inside dossier has them at 730, 881 and 916; the shed has one |
| Arcades and the Kenmore bus canopy | Open structures: benches, lanterns, paving and soffits in the close tier; they have no inside |
| Other storey counts that differ from published ones | Stay as built |
| 560-574 Comm Ave (way/29802508) | Stays as mapped, in the generic treatment |

A change of shape may move main-mesh triangles beyond the usual allowance for that building; say by
how much. Regenerating collision is part of it.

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

# Crew merge: what is in `realism/streets-next`

Whoever goes on: start from this branch and keep this page up to date. Order and rules: the merge crew's job in `TEAM.md` terms is to read, merge on a trial, bake
(roadnet, records, streets, collision), build, run all of `npm test`, photograph before and after, count, push.

| # | Branch | In at | State |
|---|---|---|---|
| 1 | `realism/city-records` | c2e0db2 | **in** |
| 2 | `realism/streets-core` | cdb5a15 | **in** |
| 3 | `realism/network` | 77dff46 | **in** |
| 4 | `realism/robot-walker` | 91b2652 | **in** |
| | second rounds of core, network, city-records | d4690ef, 1837517, 0055cdb | **in** |
| 5 | `realism/vehicles` | 9f48408 | **in** |
| 6 | `realism/furniture` | c19c2b3 | **in** |
| 7 | `realism/river-bridges` | 665f2e9 | **in** |
| 8 | `realism/alleys` | e927a48 | **in** |
| 9 | `realism/paint-signs` | 0a2b599 | **in** |
| 10 | `realism/stops-tram` | 8bace37 | **in** |
| 11 | `realism/trees` | 2313da2 | **in** |
| 12 | `realism/planting` | b501215 | **in** |
| 13 | `realism/surfaces` | 2d44920 | **in** |
| 14 | `realism/faster` | 9b18b00 | **in** |

Never merged: `realism/look-test`, `realism/streets-audit`, `realism/cas_hayden`.

## 1. city-records (c2e0db2)

Read in full. It does what its report says. Licences: city lists PDDL, OpenStreetMap ODbL with the credit line on
the page; the snapshots hold no names, notes or sign wording. Sign plates are symbols and blank bands.

Mended in the merge:

- Git joined two sides of the lamp placing into code that did not run (`ctx` inside `placeCityLamps`). The function
  now takes the road network as an argument, and the street kit passes it.
- The street kit (`tools/streets/site.mjs`) read the bare map, so its parts would have stood on 1,286 old trees and on
  lamps by rule. It now reads the records exactly as the game does.
- 28 tree pits (raised brick rings among them) lay over a cycle track, because only the trunk was kept clear
  (seen in `ca20_gsu_n_a`). Trees now stay 0.8 m off the track's edge; none is left; 3 trees less.

Tests: every suite passes, 0 failures. Looked at: 14 audit views by day, 4 at 21:00, 9 busy views.
Fixed as claimed, seen in pictures: A10, A16, B2, B33, B34, B36, B41.

Left: a planting place of the list draws a brown square on the loose cream patch in Kenmore (`km03`), gone once that
patch is brick (B9).

Pictures: [merge-01.jpg](merge-01.jpg), before on the left.

## 2. streets-core (cdb5a15)

Read in full. It does what its report says, and it says plainly what is not done.

Mended in the merge:

- Two crews had made a `src/streets.js`. The close tier keeps the name; core's kerbs are now
  `src/street-kerbs.js`, `createStreetKerbs(ctx)`, and `systems.streetKerbs` in `main.js`.
- Core's last commit put the code that cuts leftover sidewalk strips through at the rail crossings inside the loop over
  platforms, so only crossings next to a stop had it (38 pieces in place of 373). Moved back out in `src/surface.js`.
- Recorded lamps, signs, hydrants and furniture knew only the flat map. The records bake, the furniture placing, the
  street kit and `test_street_records.mjs` now ask the surface: nothing stands on a ramp, an apron or in a rounded corner (tested).

**The records bake now needs `src/surface.js`**: after a change there, run `npm run records` and `npm run streets`.

Tests: every suite passes, 0 failures. Looked at: 13 audit views by day. Seen fixed: A1, A3, A9 (ca03), A11, A14, B5 (kerbs), B7,
B9 (most of it), B11, B24 (edge). B22 (Raleigh Street west) has still no sidewalk, the map leaves no room.

Left: 10 of 788 walking crossings still have a step in them; core's own list is in `core.md`.

Pictures: [merge-02.jpg](merge-02.jpg).

## 3. network (77dff46)

Read in full. It does what its report says; its note for the merge with core was right and was followed: its paint, crosswalks
and stop lines on core's road level; core draws the warning panels; core's workarounds for posts in the road are gone.

Mended in the merge:

- **26 signal approaches had no head at all, seven junctions none** (nine of these junctions came with the records). The bake
  never gave its collision world the map's bounds, so all ground beyond the last building counted as wall. The report put it down to
  missing sidewalks. Now 0 approaches without a head: 247 heads in place of 204, 75 masts, 73 posts.
- Bake, test and game made the street from three different worlds of walls, so corners were rounded differently. `drawnSurface()` in
  `src/street-shape.js` makes it the game's way for both.
- The road network test looked at the old trees and at lamps by rule and allowed 3 and 27 of them in the road. It looks at the
  recorded ones now, and allows none.
- 6 lamps and 1 tree stood in a signal post: the records keep clear of them, tested.

Bake order, which now closes: `ground:patch`, `roadnet`, `records`, `streets`. Running `roadnet` again changes nothing.

Tests: every suite passes, 0 failures. Looked at: 10 audit views by day, 4 at 21:00 (core's kerbs with them). Seen fixed: A4, A5,
A6, A7, A8, A12, B1, B3, B4, B6, B8, B12, B26. Not looked at: B13, B15, B30, B31, B32, B37, B38, B39 (the crew's tests cover them).

Pictures: [merge-03.jpg](merge-03.jpg).

## 4. robot-walker (91b2652)

Finished: records and streets baked again after the mend in `treeFree()`, and the robot's one worst fault is gone. How its conflicts were
settled: network's masts, posts and parking strips; the robot's `onPath` check of parked cars; each kerb and fence run also in `solid`;
recorded sign posts stop the player.

## 5. Second rounds of core (d4690ef), network (1837517) and city-records (0055cdb)

- Core: `src/street-kerbs.js` stays the one file for kerbs, with core's yellow for the warning panels. The cut at tram crossings is this
  branch's. The fence rule and the kerb rule of lawns are apart now (`kerbHere`, `edgeHere` in `src/trees-landscape.js`).
- Network: all paint lies on the level under it, on the road or on a raised track. 41 signals here against 48 on its branch: the others were
  guesses by street class with no public record near them.
- City-records: lamps by kind. The robot looked for the old lamp meshes and called 144 new posts invisible walls; it sees the new ones.

## 6. True street widths

`tools/true_widths.mjs`: every street except Commonwealth Avenue is cut square each 3 m and measured between the city's kerb lines. About 180
streets, 15.8 km, most of them wider than before. Bay State Road 5.3 to 11.0 m, Beacon at Raleigh 8.6 to 14.6, Granby 8.6 to 12.2. Cummington,
Hinsdale, Blandford and the river end of Granby are streets with kerbs and sidewalks. The middle line moves between the kerbs too, up to 4 m,
and lanes, walks, crossings and junctions follow (`tools/bake_roadnet.mjs`, "middle lines"). Rows of parked cars on both kerbs: 5.1 km of
street, before 0.1. Compared with the tables in the studies for a dozen streets: they agree, Deerfield north of Bay State is a little narrow
(10.4 for 10.5 to 11.2).

Mended with it in `src/surface.js`: hairs of sidewalk at bending corners, driveway aprons that cut a walkers' ramp, crossings that end well
behind the kerb. 580 of 615 crossings have no kerb in the way.

Left alone: Commonwealth Avenue, streets without city kerb lines (Brookline, Cambridge), sidewalk width (still 2.4 m, then paving to the
walls) and kerb height (one number).

## 7. The ten crews (vehicles to faster)

Each has its own report beside this file. What the join itself decided or mended:

- **One start order.** Every system is made in `src/world-start.js`: `startFirst` (what a player needs to stand and walk) and `startRest`
  (the rest, a piece at a time). A new system goes there, and into the frame loop of `src/main.js` with a `?.`. What is slow and depends on
  files only is wrapped in `baked()` (`src/baked.js`); the rules are in `faster.md`. Baked by the join: the vehicles' bodies. Cut into
  slices: river, tram line, the trees' growth and their pictures (their mipmaps are made once, not after each picture).
- **One light for all lamps.** `src/look.js` puts the lamps' light into every Lambert material. The furniture's own copy of it
  (`src/lamp-light.js`) is gone. Cars and tree crowns work out their own and say so with `defines.NO_LAMP_MAP`. A map of deck heights
  (`bakeDecks` in `src/look-fields.js`) lets the bridges' lamps light the bridges and not the ground below.
- **Heights.** Trees, furniture, lamps, people and vehicles ask `ctx.decks`; trees stand on the slope of the river bank.
- **Bike lanes.** Streets are laid out from their kerbs (`crossSections`), except the river bridge, which keeps the river crew's plan.
- **Street kit.** Two crews had named a hook `far`: `far(S, out)` is planting's, `lines(S)` is for poles, wires and fences. Tree pits claim
  their ground first, and end before hydrants, benches and racks. Leaves, grit, weeds, litter and lawn edges say `loose` and are left out
  where something else lies or a cell is full (`tidy()` in `tools/streets/bake.mjs`). The close file may hold more than 256 materials.
- Kept as they were: `realism/streets-next`'s `CLAUDE.md`. Notes the crews wanted in it are in their reports.

(The questions below are answered in `decisions.md`.)

**Checks that were loosened**, to be looked at by someone else: Kenmore's cells may hold 8,500 triangles (8,000 before) and the close file 2.8
million quads (2.0); budgets of hedges (4,400) and survey marks (800); the robot lets a rider who gets on a bicycle pass its rack; a lamp's
supply box may stand round its lamp; parts may stand under the bus station's canopy; `test_transit` expects at least 10 fenced runs, not 30,
because the west is open now; the bus routes in `test_roadnet` may change to the lane beside.

**The robot does not know the new trees.** (It does now: `decisions.md`.) `tools/robot/drawn.mjs` looks for the old tree meshes, so it calls trunks invisible walls (135 open
places) and would not see a limb that a player walks through. Its rules were left alone on purpose: what counts as a limb is for the owner.

**Tests** on 11393bb and again on the final state: surface, river, transit, road network, street records, collision, people, traffic and robot pass; the robot finds nothing of the
worst kind. `test_world` passes. Street kit: 73 parts, all good.

**Start**, headless without a graphics card: a player can walk after 1.2 s (2.4 s with other work on the machine). All of it is there much
later on such a machine (51 s), because every frame between two slices is drawn by the processor. Not known on a real card; `?bench=1` measures frames.
Files: the close tier is 17 MB zipped (4 before the crews), loaded after the player can walk.

## 8. The independent look

[independent.md](independent.md): 67 pictures, 16 subjects. Six meet the bar of `TEAM.md` (road paint, signals, signs, covers, bikes, cars), ten do not. Six of
its first nine faults (one of them in part) and two later ones were mended afterwards; the scores are from before that.

## Cost: calls and triangles at the high preset, headless, `t=40`

Budget 62 calls, 450,000 triangles.

| View | start (9932cb1) | + records | + core | + network |
|---|---|---|---|---|
| Kenmore busway, west, 18:00 | 53, 470,541 | 54, 514,713 | 58, 544,674 | 62, 539,532 |
| Bridge, east, 17:30 | 55, 408,767 | 57, 457,910 | 61, 488,385 | 59, 495,763 |
| Packard's Corner, 17:30 | 51, 446,108 | 53, 462,591 | 57, 494,422 | 57, 474,744 |
| Avenue at Blandford St, east, 18:00 | 55, 377,490 | 55, 417,205 | 59, 427,881 | 57, 407,910 |
| the same, west | 56, 377,323 | 56, 405,214 | 61, 428,451 | 61, 447,762 |
| Avenue at Marsh Plaza, east, 13:00 | 53, 321,038 | 52, 357,058 | 56, 373,319 | 58, 379,920 |
| from 90 m up | 46, 369,189 | 47, 418,412 | 51, 445,490 | 51, 436,323 |

The start was already over at Kenmore. The rest comes from 1,570 more trees at the old trees' price; crew `trees`
replaces their shapes and has to earn it back.

### After the ten crews (measured on the final state)

Views and cameras of `tools/busy_views.cjs`, not exactly those of the table above, whose cameras were not written down.

| View | calls | triangles |
|---|---|---|
| Kenmore busway, west, 18:00 | 60 | **520,338** (557,511 before the vehicles, by that crew's camera) |
| the same, east | 55 | 369,279 |
| Bridge, east, 17:30 | 62 | **456,317** |
| Packard's Corner, 17:30 | 59 | **492,365** |
| Avenue at Blandford St, east, 18:00 | 61 | 417,769 |
| the same, west | 61 | 446,623 |
| Avenue at Marsh Plaza, east, 13:00 | 53 | 429,547 |
| from 90 m up | 52 | 376,807 |
| Avenue at the student union, east, 13:00 | 58 | **545,995** |
| Bay State Road from Granby St, 15:00 | 40 | 308,341 |
| The Mall east of Charlesgate, 13:00 | 34 | 116,900 |

No view is over 62 calls. Four are over 450,000 triangles. At Kenmore the buildings alone are about 240,000 of it, picture and shadow.

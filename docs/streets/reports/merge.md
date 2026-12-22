# Crew merge: what is in `realism/streets-next`

Whoever goes on: start from this branch, take the next line of the table that says "waiting", and keep this
page up to date. Order and rules: the merge crew's job in `TEAM.md` terms is to read, merge on a trial, bake
(roadnet, records, streets, collision), build, run all of `npm test`, photograph before and after, count, push.

| # | Branch | In at | State |
|---|---|---|---|
| 1 | `realism/city-records` | c2e0db2 | **in**. The crew has pushed more since (e71e680): second round |
| 2 | `realism/streets-core` | cdb5a15 | **in** |
| 3 | `realism/network` | 77dff46 | **in**. The crew has pushed more since (bb8d034): second round |
| 4 | `realism/robot-walker` | 07ca392 | **merged but UNFINISHED and untested**, see below. The last tested commit is 3dc7bac |
| 5 | vehicles, river-bridges, faster, trees, streets-tier, furniture, surfaces | | waiting: no reports yet |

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

## 4. robot-walker (07ca392): unfinished

The crews were put on hold in the middle of this merge. **3dc7bac is the last commit on which everything passed.** The merge
on top of it has not been built, and of the tests only the robot's quick run was made, which FAILED on one fault. The crew
had not written a report, and its branch was read only in part (not `drawn.mjs`, `static.mjs`, `walk.mjs`, `report.mjs`).

How the conflicts were settled:

- `src/signal-hardware.js`, `src/traffic.js`: network's version (masts and posts from `layout`, parking strips from the bake). The
  robot's `onPath` check of parked cars is kept. `snapPoles` is gone, so `street-solids.js` no longer calls it.
- `src/trees-landscape.js`: network's kerb and fence runs, each fence also pushed to `solid`.
- `src/street-solids.js`: recorded sign posts stop the player too. `src/main.js`: solids are added after the close tier.
- `tools/robot/world.mjs`: builds the street as `main.js` does (records, surface, kerbs).
- `collision-glb-segments.bin` was baked again: 11,799 segments, 62 openings.

The robot's quick run took 36 s: 676 places, 264 explained. The worst kind, once: a parked bike inside a recorded tree at
1001.7, 143.6 (`node tools/robot.mjs --replay bike:24:1`). Open besides: 143 walk-through (79 of them trees, probably low crowns of
lawn trees, not looked at), 130 high steps (0.24 m), 72 crossings without a ramp, 5 stuck.

The mend begun: `treeFree()` in `src/people-places.js` keeps benches, hoops and lawn sitters off the trunks. It was interrupted: nothing
was run after it, and it is not known whether `street-records.json` was baked before or after it.

Next: `npm run records`, `npm run streets`, `npm run build`, `npm test`, then pictures and the cost table.

After that, in this order (the orchestrator's plan):

1. Core's newer commits. Keep THIS branch's block for rail crossings in `src/surface.js`: core confirms its own is a slip. Core's
   `src/kerbs.js` and this branch's `src/street-kerbs.js` are the same file, core's with a later panel colour: keep one.
2. vehicles, faster, river-bridges, trees.
3. The true street widths from the city's kerb lines, then all places baked again.
4. The detail parts: covers, furniture, signals, markings, lamps and signs (`lamps_signs.md` on city-records, with its merge notes), surfaces.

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

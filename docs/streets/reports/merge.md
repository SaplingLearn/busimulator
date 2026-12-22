# Crew merge: what is in `realism/streets-next`

Whoever goes on: start from this branch, take the next line of the table that says "waiting", and keep this
page up to date. Order and rules: the merge crew's job in `TEAM.md` terms is to read, merge on a trial, bake
(roadnet, records, streets, collision), build, run all of `npm test`, photograph before and after, count, push.

| # | Branch | In at | State |
|---|---|---|---|
| 1 | `realism/city-records` | c2e0db2 | **in** |
| 2 | `realism/streets-core` | cdb5a15 | **in** |
| 3 | `realism/network` | | report is there (b5c7e90); goes in after core |
| 4 | `realism/robot-walker` | | waiting: no report yet |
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

## Cost: calls and triangles at the high preset, headless, `t=40`

Budget 62 calls, 450,000 triangles.

| View | start (9932cb1) | + records | + core |
|---|---|---|---|
| Kenmore busway, west, 18:00 | 53, 470,541 | 54, 514,713 | 58, 544,674 |
| Bridge, east, 17:30 | 55, 408,767 | 57, 457,910 | 61, 488,385 |
| Packard's Corner, 17:30 | 51, 446,108 | 53, 462,591 | 57, 494,422 |
| Avenue at Blandford St, east, 18:00 | 55, 377,490 | 55, 417,205 | 59, 427,881 |
| the same, west | 56, 377,323 | 56, 405,214 | 61, 428,451 |
| Avenue at Marsh Plaza, east, 13:00 | 53, 321,038 | 52, 357,058 | 56, 373,319 |
| from 90 m up | 46, 369,189 | 47, 418,412 | 51, 445,490 |

The start was already over at Kenmore. The rest comes from 1,570 more trees at the old trees' price; crew `trees`
replaces their shapes and has to earn it back.

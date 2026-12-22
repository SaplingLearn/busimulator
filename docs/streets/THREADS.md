# Every street thread, and where its work is

State on 22 December 2026, 22:40 UTC. All threads are stopped. The number in the last column is the handoff in Trov.

| # | Thread | Branch | What it made | State note | Handoff |
|---|---|---|---|---|---|
| 0 | Audit of the streets | `realism/streets-audit` | 133 views, every fault with its place and probable cause, 12 picture sheets | `AUDIT.md` here; pictures in `docs/streets-audit/` on the branch | 6 |
| 1 | Curbs and road heights | `realism/streets-core` | lowered roads, granite curbs, ramps, aprons, lowered tram line | `reports/core-state.md`, `core.md` | 1 (68) |
| 2 | Close-up layer and kit | `realism/streets-tier` | the close-up layer and its kit of shapes; manholes, drains, grates, pole feet | `reports/tier.md`, `covers.md` | 2 (69) |
| 3 | Look test | `realism/look-pictures` | three looks side by side: today, made in code, with photo materials | `docs/streets/look-test/README.md`, `CREDITS.md` on the branch | 4 |
| 4 | Robot player | `realism/robot-walker` | a robot that hunts for places to get stuck; open places from 6,858 to 106 | `reports/robot.md`, `robot-report.md` | 1 (68) |
| 5 | Make it faster | `realism/faster` | time until one can walk from 4,924 to 1,147 ms, without a graphics card | `reports/faster-state.md`; its last commit, e5ab315, is unfinished and untested | 5 |
| 6 | City records | `realism/city-records` | 2,857 trees, 1,755 lamps, 248 hydrants, 2,592 sign posts in their real places; lamps and signs close up | `reports/records.md`, `lamps_signs.md` | 1 and 2 |
| 7 | Road network | `realism/network` | 21 faults of the audit fixed; signals and lane paint | `reports/network-state.md`, `network.md` | 1 and 2 |
| 8 | Trees | `realism/trees` | 17 kinds of tree and a shrub, seasons, pits, planters | `reports/trees.md` | 3 (70) |
| 9 | Vehicles | `realism/vehicles` | cars, vans, buses, trucks, bicycles, birds | not on the branch: the report is in the appendix of handoff 6 | 3 (70) |
| 10 | River and bridges | `realism/river-bridges` | BU Bridge, water, parkway, footbridges, river path | `reports/river-state.md`, `river.md` | 3 (70) |
| 11 | Street furniture | `realism/furniture` | hydrants, bins, benches, racks, bollards; docks and letter boxes half done | `reports/furniture.md` | 2 (69) |
| 12 | Joining | `realism/streets-next` | records, core and network reviewed and joined | `reports/merge.md` | 1 (68) |
| 13 | New surfaces and light | `realism/surfaces` | a draft that has never run, kept as a patch | `reports/surfaces-look.md`, `surfaces-look-draft.patch` | 4 |

The 14 studies (`*.md` beside this page) belong to all of them; their measured places are in `places/`. Jobs that nobody has started
are in `JOBS.md`: blocks F, I, J, M, N and Q (handoff 6).

`realism/streets` holds the guides and studies, `realism/streets-next` the joined game. There, 3dc7bac is the last commit on which every test
passed; a221631 after it is an unfinished join of the robot player (section 4 of `reports/merge.md`). Never merge `realism/look-test`,
`realism/look-pictures` or `realism/streets-audit`.

# Bare roofs (package P5): report

Finished. Branch `area-fronts-roofs`, from `campus-round-six` with `area-fronts-kit` merged in (one conflict in CLAUDE.md, both lines kept).

## Done

A new pass, `tools/closeup/fronts_roofs.py`, looks at every finished building of the campus for its level sheets of roof, and for what
stands on them already, and fills in the rest. 455 of 490 buildings got something:

- **On the sheet**: seams of the membrane, a bare strip round gravel roofs, the membrane turned up the parapet with its metal
  strip, repairs, drains in sumps, walk pads from the hatch or stair house to the units.
- **Standing on it**: air units with fans, louvres, duct and gas pipe, exhaust fans, vent pipes, hatches; skylights on shop and motor-trade
  buildings; skylights, hatches, vents and condensers on row houses. The plain boxes that were there got fans, joints and louvres.
- **Known roofs**: solar arrays on the Track & Tennis Center (1,500 modules), 25 Buick St (525), the Booth Theatre (207), Kilachand Hall
  (16) and the School of Education (7), each module drawn; sedum in drifts on the planted roof of the Yawkey Center.

It works by rule, so all roofs the audit names have it: 808, 940, 888, 730 to 744, the student union, 111 Cummington, the Buckminster, 655 Beacon.

**How it is drawn.** Everything is on the detail tier in colours named `aloft_*`. `src/buildings.js` keeps those in parts of their own in the
same batch (no draw call more), and `src/main.js` (`ALOFT`) shows them only when the eye is over 7 m up, 1.5 times as far as the walls' details.
A street view pays nothing. The price: these pieces throw no shadow; the units have a painted shade instead.

Other files touched, by single lines: `tools/closeup/generic_roofs.py` (`tops()` calls the pass), `src/culling.js` (the new band),
`tools/check_closeup.py` (`aloft_*` does not count as detail tier), CLAUDE.md. `plant()`, `risers()` and `roof_plant()` did not need changing.

## Certain and estimated

READ: the five solar arrays by number of modules, the planted roof. Everything else, and how the modules lie, is an ESTIMATE: usual on such
roofs, by area and seed. **No roof was compared with a photograph**: aerial photographs, Wikimedia Commons and bu.edu were blocked in this
session. The READ facts are what a web search quoted of the pages; the pages were not opened. The seven panels on the School of Education
date from 2010 and may be gone. Sources and open points: `refs/survey/bare-roofs.md`.

## Tests

The parts of `npm test` were run one by one after a full bake. "Base" is this branch before the roofs (`35ac277`), baked the same way.

| Test | Exit | |
|---|---|---|
| world, cover, sports, loading, steady, facing, surface, land, rooms, river, levels, water, collision, edge, occlusion, transit, roadnet, people, traffic, life, meet, street_records, clear_lanes, flow | 0 | |
| test_interiors | **1** | 3 of 6,688 checks (874 and 722 Commonwealth Ave); the same 3 on the base. `npm run interiors` was not run |
| test_doors | **1** | 21 of 510 front doors; the same 21 on the base |
| robot --check | **1** | the same open places on the base (WORST: thrown at -755.1, -291.6); the base has one explained place more |
| check_closeup.py | **1** | 71 buildings "detail tier grew"; the same 71 with the same numbers on the base: the baseline file is old |
| robot --near -343,-15,60 | 0 | |
| npm run build | 0 | |

So `npm test` as a whole stops at test_interiors, before and after this job. Those faults are not from here and were left alone.

## Budgets, high preset (tools/busy_views.cjs), before and after

| View | Before | After |
|---|---|---|
| Kenmore busway, east, 18:00 | 321,837 / 59 calls | the same |
| Packard's Corner, 17:30 | 465,203 / 62 | the same (over the budget already) |
| Blandford St, east, 18:00 | 362,649 / 66 | the same |
| Marsh Plaza, east, 13:00 | 354,821 / 61 | the same |
| from 90 m up, 13:00 | 440,764 / 54 | 444,130 / 54 |

Bay State Road was measured only with an earlier version, which still had the units on the main mesh. The pass adds about 260,000 triangles in all, spread over the map.
The detail file grows from 4.1 to 5.6 MB (zipped); that is the cost to weigh. The bake takes about 7 s more.

## Bakes the merge needs

`npm run buildings`, then `collision`, then `streets` (and `interiors` for what the merged kit changed). The main mesh gets none of the new pieces, but the
pass over the bare walls sees plant rooms that are dressed now, so its result differs by about 1 kB.

## Not done

- Backdrop houses (1,497, not BU's): the pass does not go there.
- 874-880, 1010, 1027-1033, 1028, 1065, 722-726, CAS, the Castle, Warren Towers (left alone as asked); arena, Student Village, West Campus slabs, Fenway Park,
  Marsh Chapel, the church, garages' plant. The greenhouse on CAS is noted in the survey.
- Shadows of the new pieces; lamps on the roofs at night; the skylight over the Yawkey dining hall.
- Whether the roofs look like the real ones: needs someone who can open the state's aerial photographs.

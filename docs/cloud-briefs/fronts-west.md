# Bare fronts, package P1 west

Your branch: `area-fronts-west`, begun already. First read docs/cloud-briefs/README.md and docs/cloud-briefs/CONTINUE.md (on origin/cloud-briefs).

## Where it stands
Built (tools/closeup/fronts_west.py and its survey note): 950, 966, 972, 949, 1030, 1032, 1039, the Case building, 277's podium, the arena's west wall, FitRec's back walls, the garages. On its own base the tests passed. Open: (1) in one ride near 285 Babcock Street the robot (number 4) has a finding "stuck 1", at the Case building or at the street tree beside 277's podium, which was moved 0.36 m forward: replay that ride (`npm run robot -- --near` there) on the old and the new buildings, and fix it if the new walls cause it; (2) the merge with campus-round-six (conflicts in CLAUDE.md, tools/closeup/detail-baseline.json, which is written again with `check_closeup.py --write-baseline`, and tools/make_building_models.py), bakes, all tests, pictures again: the teammate's insides and bare_walls.py must not dress the same wall twice.

## The job
The owner: "many of the facades are lacking detail". The audit with ranked fronts and packages: docs/cloud-briefs/notes/facades/audit.md (its note at the top about the cloud concerns other packages). Your package: P1 west (x below -690).

# Area questrom-walks: sidewalk paving, and Questrom's garage way in

Status: FINISHED. Stretches, sources and confidence: `refs/survey/questrom-walks.md`.

## What was done

Sidewalks (`src/questrom-walks.js`, painted with the ground in `src/ground.js`)
- Red brick from kerb to wall in front of Questrom, along Silber Way's east side and over the plaza opposite; brick before
  Marsh Plaza's bollards (its granite now starts at the bollards) and right to the kerb at the student union, with pale bands.
- At Questrom: granite slabs 0.45 m behind the kerb, two pairs of pale bands before the main door, three long planted beds in
  granite rims with long granite seats, the lawn at the corner of Silber Way.
- Concrete with a brick strip of 0.5 m at the kerb: south side x 679 to 776, north side x 547 to 565.
- This session: the granite slabs and those strips were missing on the avenue (its kerb is one long piece that was
  judged by its middle), now they are laid; the brick was too orange and is a shade quieter, the brick lane at the student
  union and the avenue's narrow strip follow; the drive's granite edges have mitred joints.
- Every other stretch of the avenue, and Bay State Road, agreed with the sources or had none, and is unchanged.

Garage (`tools/closeup/questrom_garage.py`)
- At the south-east end of the front, x 675 to 681: a brick drive between granite edges that curve out to the kerb, an open
  bay with a lane that really goes down inside the building, height bar, lift arm, pylon with a blue P, card reader, rails,
  way for people, sign without a name, lights. The player can step in as far as the arm.

Robot (`tools/robot/drawn.mjs`, one line)
- `shade_floor`, the sheet inside buildings that only casts shade, no longer counts as a thing the player runs through. It was
  reported wherever a building has a deep bay, this garage included.

## Certain and estimated

Certain (air photos and street photos): where the brick lies round Questrom, on the plaza, at Marsh Plaza and at the student
union; the garage's place, its open bay, and what stands in it. The clearance, 6 ft 8 in, is published.
Estimated: the exact shades; the rims' height (0.24 m); every size in the bay but the clearance; the ramp's slope and depth
(1.38 m down in 9.2 m).
NOT RESOLVED: what closes the bay at night, where the people's way leads, the ramp's inside, the words on the pier's sign.

## Tests

Every part of `npm test`, run one by one (three at a time) after `buildings`, `collision` and `streets`; `test_people` once,
with its default seeds, as in package.json. 24 of 27 exit 0. Three exit 1, none at a place of this job:

| Test | Exit | What | On the start point 7955774 |
|---|---|---|---|
| test_doors | 1 | 21 of 510 front doors have no free spot before them, none at Questrom | the same 21 |
| test_interiors | 1 | 3 of 6,688 checks: way/1189678818 (2), way/1189253161 (1) | passes with the files committed there; the same 3 fail once `buildings` has been run on it |
| robot --check | 1 | thrown at -755.1, -291.6 (`--replay line:-16,-7:1:run`) | the same one |

`npm run interiors` stops with errors at way/29591283 and way/1189678818 and writes nothing, so the insides could not be
baked again. That was run on this branch only; but built from either branch, `tools/interiors/facades.json` differs in
Questrom's entry alone, so the cause lies in the start point.

Robot: `--near` 672,74,30; -65,-50,45; 630,70,60; 80,-20,60, and after the last change 640,72,60: all exit 0. Nothing is open
at the garage or the beds. What is open near by is the tram stop's fences, parked scooters and the former hotel's walls.

## Budgets (high, headless, one picture each)

| View | Before | After |
|---|---|---|
| Blandford St, east, 18:00 | 65 calls, 348,397 | 63 calls, 346,722 |
| Blandford St, west, 18:00 | 68 calls, 399,948 | 67 calls, 425,025 |
| Student union, east, 13:00 | 62 calls, 412,647 | 62 calls, 417,990 |
| Marsh Plaza, east, 13:00 | 61 calls, 332,324 | 61 calls, 354,958 |

All under 450,000 triangles. "Before" is the start point with its committed bakes, "after" has the buildings baked anew, so part
of the difference is work of others that was not baked yet. A view close to the van bay at (640, 77) took 448,707. Kenmore was not
measured; nothing was changed there.

## For the merge

- Bake `npm run buildings`, `npm run collision`, `npm run streets`; then `interiors` once the two buildings above are mended.
  Not needed: ground, ground:patch, roadnet, records, cover. No regenerated file is committed, `tools/interiors/facades.json` included.
- With `area-questrom`: tried, merges without conflict and `buildings` runs through; the result was not looked at.
- With `area-hojo`: one conflict, in `tools/streets/parts/loading_docks.mjs`. Both skip garage doors of their own: keep both lines.
- With `area-kcb-grounds`: one conflict, in `src/street-records.js`. Both filter the recorded benches or their neighbours: keep both.

## Not done

- The notes went into `refs/survey/questrom-walks.md`, not into the research file on `cloud-briefs`: only this branch may be pushed.
- The red rims round the lawns in the plaza opposite are older work and redder than the new brick.
- The mapped drive is a lane 4 m wide; only its paint is wider. No car drives into the garage.
- Paving of the former hotel and KCB belongs to area kcb-grounds.

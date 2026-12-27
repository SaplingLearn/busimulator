# area-questrom: the big entrance and the walls of 595 Commonwealth Avenue (way/256604722)

Finished, with one thing for a person to do: **hold it against photographs.** The session's network let through no place that has
any (Wikimedia Commons, Flickr, the university, the city, MassGIS all refused), so this was built from what earlier surveyors wrote
down after looking, from the map, and from text. Sources, what is certain and what is a guess: `refs/survey/questrom-entrance.md`.

## Done

- A module of its own, `tools/closeup/questrom.py` (masses, entrance, walls). It replaces `landmark_questrom()` and
  `lmb_questrom_detail()` in the generator. The branch also merges `area-fronts-kit`.
- **The big entrance**: moved to the right bays (middle at x 651, z 66, where the map's footpath ends; it was 16.5 m too far
  west). A cast-stone frame 12.9 m wide from the pavement to the first setback, with joints, foot, caps and a moulded head;
  blue-green glass 10 m wide in it with dark mullions and spandrels; under that an open porch 9.9 x 3.6 m, 1.6 m deep, with two pairs of doors
  between sidelights, lobby glass, ten soffit lamps, mat and slab floor. The lobby is lit at night. The player can walk into the porch. The
  plate says BUSINESS SCHOOL, no name.
- **The left part**: both brick bays now belong to the wall and are two window bays wide (the west one stood free on the sidewalk with
  a passage behind it). Avenue front, corner and Silber Way: a thin stone course under every row of windows, dark frames, ribbed pale panels over the
  windows, movement joints in the brick, stone base with plinth, joints and caps, framed tall windows. Side entrance in the middle bay of Silber Way
  with hood and lamps.
- North side the same, more simply, with two pairs of service doors. East wall kept plain and where it was (the hotel's side).
- Penthouse with a cap and louvres. The painted storey in the atlas: dark frames, ribs, a browner red.
- One line in `src/street-furniture-place.js`: no bike hoops in the porch (a recorded rack's row ran into it).

From the older list (questrom_wheelock.md): none of Q0 to Q10 had been built. Now done: Q0 to Q3 and Q5, Q7, Q9, the joints of Q10; Q6 as ribs.
Left out: Q4 (garage), Q8 (upper frames are painted only), most services of Q10.
Defects D1 to D6, D13 and D15 are gone.

## Certain and estimated

Strong: the place of both entrances, stone frame and tall glass over the main one, recessed level doors, dark frames, sill courses, pale
bands. Estimated: every size, the number of doors, which side the plate is on, the look of the side entrance, the service doors, that the pale panels are
ribbed. NOT RESOLVED: whether the tall glass stands out at an angle (one survey says so, another says it lies back; built lying
back), arches ("half-round lintels"), the brick's exact tone, the filed height of 50.6 m against the model's 41.6 m (left alone).

The garage's opening lies in wall S5 (x 678 to 687). Its foot has the old kind of piers and glazing still, nothing close up, so
area-questrom-walks can take it over.

## Tests

Every part of `npm test` was run by itself, on fresh `buildings`, `collision` and `streets` bakes. "Start" is campus-round-six, baked
the same way in a second checkout.

| exit code | what |
|---|---|
| 0 | test_world, cover, sports, loading, steady, facing, surface, land, rooms, river, levels, water, collision, edge, occlusion, transit, roadnet, people, traffic, life, meet, street_records, flow; clear_lanes --check |
| 0 | robot `--near 651,68,60` (the entrance, run again at the end) and `--near 582,34,60` (Silber Way) |
| 1, as at the start | test_doors: the same 21 of 510 doors cannot be reached, none of them here |
| 1, as at the start | test_interiors: the same 3 checks (way/1189678818, way/1189253161) |
| 1, as at the start | robot `--check`: the player is thrown at -755, -292 in both |
| 1, as at the start | `streets:check`: railings and bus stops over their budgets |
| 1, as at the start | check_closeup.py: the same 71 buildings whose detail tier has grown; this building has no fault |

So `npm test` as one command stops at test_interiors, here and on the start branch.

For the lead, both found on the start branch too:
- `npm run roadnet` run afresh there gives other lanes than the committed file (73 differ), and then test_flow fails (four turns
  over sidewalks: lanes 2392, 2741, 3433, 3434). On this branch a fresh one also left one car stuck at the bridge in test_traffic.
  The results above are with the committed roadnet.json, street-records.json and cover.json.
- `npm run interiors` on a fresh buildings bake stops at two buildings (way/29591283, way/1189678818) and writes nothing.

## Budgets

| | main | detail | close |
|---|---|---|---|
| before | 1,744 | 16,178 | 0 |
| after | 1,806 | 7,290 | 13,566 |

Avenue at Blandford Street, 18:00, high, against the start branch with its buildings baked afresh: east 358,181 triangles and 64
calls (before 359,068 and 65), west 438,543 and 67 (before 438,892 and 68).

## Bakes the merge needs

`npm run buildings`, `npm run collision`, `npm run streets`; no regenerated file is committed. The building bakes committed on
campus-round-six are older than its sources, so the glb changes in more places than this one. `npm run roadnet` is not
needed for this branch and see above before running it.

## Not done

- The comparison with photographs. The points to look at are at the end of the survey note.
- The doors do not open: the building has no inside.

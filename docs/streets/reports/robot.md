# Crew robot: a player that never gets tired

## How to run it

    npm run robot                          full run, writes docs/streets/robot-report.md, -findings.json, -map.png
    node tools/robot.mjs --quick           a tenth of the walking, every map check
    node tools/robot.mjs --check           the quick run without files; the last step of npm test
    node tools/robot.mjs --replay <walk> [--steps]    one walk again, step by step
    node tools/robot.mjs --near x,z,60     only the walks near a place

On this 4-core machine the full run took 4.5 minutes (184,658 walks, 29.6 million steps) and the quick
run 25 to 60 seconds. Exit code 1 when a player can be trapped, thrown, pushed through a wall, put
inside one by the bicycle, or left standing over the rail cut.

It builds the world with the game's own modules under node and presses the real player's keys, so
nothing is copied. The ground height is whatever the game hands to `player.setGround`: when the roads
are lowered it follows by itself. The ramp check (every crossing end) and the 0.20 m step check are in;
on today's flat ground the ramp check has nothing to find and has not been tried on real kerbs.
If crew core adds a new step to `src/main.js` that changes collision or ground height, add the same
line to `tools/robot/world.mjs`.

## Found and fixed

The same robot (quick run) on the code as it was and as it is now. "Explained" places are left out.

| | before | after |
|---|---|---|
| all open places | 6,858 | 106 |
| drawn but not solid | 5,820 | 41 |
| water one can walk on | 918 | 0 |
| standing on air over the rail cut | 16 | 0 |
| invisible walls and closed recesses | 55 | 32 |
| paths and sidewalks pinched | 15 | 1 |

A place is a joined spot, so most of the first number has a few causes. The full run, which walks ten
times more, has 137 open places; the extra ones are mostly walks that gave up on a path.

- **`src/street-solids.js` (new):** trees, lamps, signal and trolley poles, sign posts, bike hoops, benches,
  docks, shelters, railings, lawn fences and hedges stop the player. So do the shores of the Muddy River,
  the pond and the river under the bridges, open where a road or path crosses. Players only: walkers
  and cyclists still pass through these, as before.
- **`tools/collision_openings.mjs` (new, part of `npm run collision`):** set-back doors, arcades and passages
  are found in the drawn model and cut into the building outlines: 62 openings.
- **`src/player.js`:** no step up higher than 0.25 m (`STEP_UP`), so nobody climbs a 0.44 m platform from the
  track; getting off the bicycle beside a fence no longer puts the rider on its other side.
- **`src/traffic.js`:** no parked car on a mapped path (146 of 1,225 cars gone, all on side streets).
- **The tunnel ramp** is closed at its top. Nothing is drawn there, so it is an invisible wall, on purpose.

False alarms thrown out after looking: doors at the top of stoops (229), paths that end at a door (38), most
of the shaking, and a start inside a closed pier.

## The ten worst left

All are building faults, for the building crews; `robot-report.md` has the list by OSM id.

1. way/1007090941 (Stone Science) at 291, -23: a passage between two volumes, drawn open, closed to the player.
2. way/102385045 (FitRec) at -773, -165: the same.
3. way/316156067 (HoJo) at 749, 67 and four more: the ends of the covered parking are still closed.
4. way/1284919694 at -866, -364: the arcade is open end to end, but not between its piers.
5. way/1189253159 at 82, 29: a set-back corner shop window; the player stops up to 1.5 m short.
6. way/1189253166 at 191, 47: the same.
7. way/1189253161 at 147, 40: the same.
8. way/29638497 (Metcalf) at 612, 148: a doorway at the wall's end that cannot be entered.
9. relation/18354422 (Fenway Park): the field is drawn about half a metre up and the player wades through it.
10. way/256604722, way/130209090 and way/316156067: cladding on the piers is only in the detail tier, so the
    player sinks a little into the pier.

After those: 37 mapped paths where the robot gave up after 3.5 s. By what they touched, many are a
parked car or a post at the kerb, often on the bicycle; only a handful were replayed, none of the rest was checked.

## Pictures and checks

Samples of the first findings were photographed, then the thirty worst places twice (after the first full run
and after the last), and each sheet looked at. In the browser a player walked into a lamp and was stopped 0.42 m from its middle.
`npm run build` and all six parts of `npm test` pass (run side by side, not as the one command).

## For the others

- `street-solids` adds about 0.9 s to loading here (under node; not measured on a normal desktop). A fifth is
  reading the detail file for the railings.
- **Needs a ruling:** the railings come from the detail tier, which so far was never collision. Materials
  named `*_iron` and `lmb_frame_dark` now stop the player, so a building crew that names something `_iron`
  makes it solid.
- Stoops cannot be climbed: the ground is flat up to the stoop, so front doors above steps are seen from below.
- The robot does not look at moving cars, trains, walkers or the camera, and nobody scored this job from 0 to 2:
  no fresh helper was used.

## State when the street crews were put on hold

- **Done and pushed:** everything above. Nothing is half done.
- **Next, if someone goes on:** the 37 paths where the robot gave up (`--replay` each one); the ruling on railings
  from the detail tier; the robot again after crew core's kerbs are merged (first real trial of the ramp
  check); the ten building faults.
- **How to test:** `npm run build`, `npm test`, then `npm run robot`. After merging building changes run
  `npm run collision` first.

# Warren Towers as it stands today

Your branch: `area-warren-today`, begun already. First read docs/cloud-briefs/README.md and docs/cloud-briefs/CONTINUE.md (on origin/cloud-briefs).

## Where it stands
Nearly complete in the source: the state table (`STATE` in tools/closeup/warren_works.py), tower A new, B wrapped with scaffold and hoist, C old, the podium in scaffold and net, the covered walkway, works pieces, the footways led round it (src/warren-works.js, tools/bake_roadnet.mjs), light rules, survey note. Research: refs/survey/warren-today.md and docs/cloud-briefs/notes/warren-today/notes.md. Not done yet: the full bakes, tests, robot at the front and in the alley, pictures by day and night. Finish the list "when it changes" in the survey note (the zone of dark windows at night belongs in it).

## The job
The owner, who studies there: "the Warren that we have is the new one; as of now the first one is the only one that's new, the 2nd one is currently being worked on and there is still scaffolding there." So Warren is shown as it is in late December 2026: A (east) new, B (middle) under construction, C (west) old. One word in one table moves a tower on.

The covered walkway must be real to walk through, with lamps, and must not close shop doors, crossings, stops or the walking routes of the simulated people; its posts stop the player. Site fences and works pieces where they really are, without company names. At night A and C are lit like dorms, B is dark but for the works' lamps. Shops and the back alley go on working. Budgets as in README.md, no new draw calls if possible. Tests: world, facing, collision, occlusion, people, roadnet, check_closeup, the robot near the front and the alley, then all of npm test.

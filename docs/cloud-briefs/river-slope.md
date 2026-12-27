# The slope down to the parkway and the river

Your branch: `area-river-slope`, begun already. First read docs/cloud-briefs/README.md and docs/cloud-briefs/CONTINUE.md (on origin/cloud-briefs).

## Where it stands
Built and documented (refs/survey/river-slope.md; the test of the river, foot bridges, boathouse, planting, wall of the parkway); on its own base every picture looked right and only the last full `npm test` was outstanding. What is left is the harder part: the merge with campus-round-six, where the teammate rebuilt the river bridges and the river: conflicts in src/ground.js, src/streets/bridges.js, decks.js, mesh-kit.js, parkway.js, river-bridges.js, river.js and tools/check_closeup.py. Keep the teammate's bridges and water and carry the low ground into them; then all bakes, all tests, and pictures again at every bridge, stair, the boathouse and the parkway.

## The job
The owner: "the drop behind StuVi 1 and the slope to the river". The ground falls about 3 to 4 m from the campus edge to the parkway, the river path and the water, along the whole map; the foot bridges, trees, cars and people stand at the right height. Built with local levels (src/land.js); no general height field, no moved campus streets. Design and measured heights: docs/cloud-briefs/notes/levels-river/research.md, docs/cloud-briefs/notes/levels/design.md. The player can walk down and up again by the real ways and is never trapped, thrown or dropped through the ground (robot near every bridge and stair).

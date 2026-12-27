# The plaza in front of the Metcalf Center, with its raised planters

Your branch: `area-metcalf-plaza`. First read docs/cloud-briefs/README.md (on origin/cloud-briefs).

The owner, who studies there: "also the stuff in front of the Metcalf Center, like the raised planters there."

The building is the Metcalf Center for Science and Engineering, way/29638497, 590 Commonwealth Avenue, on the south side, with its long plaza front set back from the avenue; the plaza lies between about x 565 and 680, from the avenue's sidewalk (z about 85) to the front; settle the exact bounds. Notes: refs/survey/realism/photonics_metcalf.md (sources, plaza front, entrance), refs/survey/b5. The sculpture "Explosions" is in src/props-data.js.

Build: the raised planters (outline, height, wall material and coping, seat edges, what grows in them, trees standing IN them at the planter's height and not at the ground's), steps and ramps, paving with its pattern, benches, lamps, bins, bike racks, the sculpture on its right spot, the way to the main door and the passages at both sides. The player can sit-height step only where that is natural; planters are solid and can be walked round. Signs without the university's name.

The paving has been studied already: docs/cloud-briefs/notes/questrom-walks/research.md (red brick from the wall to the kerb, x 568..679, and the plaza behind, high confidence). The session on area-questrom-walks paints the SIDEWALK; the plaza behind it is yours: look at its branch so that both use the same brick, and draw a clean joint between them.

How: settle first what is there today from the state's air photos (MassGIS orthophotos 2019, 2021, 2023, 2025, open tile services, for looking only), the open federal lidar of 2021 for heights, OpenStreetMap, the city's records and sign photos, Wikimedia Commons, the university's news and construction pages, the public art register. Write a build sheet in refs/survey/<your key>.md in world metres (x east, z south) with source and confidence for each thing, and mark what no source settles. Then build it in modules of your own, after the pattern of src/stuvi-grounds.js + tools/closeup/stuvi_grounds.py + tools/streets/parts/stuvi_grounds.mjs and src/street-solids.js.
Everything that stands there stops the player and leaves the walking routes, doors, crossings and stops free; people of the simulation sit or stand there where the project already has places for it (src/people-places.js). Trees stand where they really stand, of the right size and kind as far as known; take out what the general rules (cover, records) put in the wrong place. By day, in the evening with its lamps, near and from the air, a student must recognise it at once.

Not yours: the walls of the building, 580 and the other neighbours, campus map signs (area-campus-maps), banners on lamp posts (area-lamp-banners). A check for trees at the right height is being made on area-tree-heights: raised planters must pass it, so look at that branch.

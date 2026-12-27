# The plaza and lawn in front of the College of Communication

Your branch: `area-com-plaza`. First read docs/cloud-briefs/README.md (on origin/cloud-briefs).

The owner, who studies there: "the plaza in front of the College of COM and the trees and stuff that is there, like the lawn chairs and all."

The building is way/29787983, 640 Commonwealth Avenue (world x 377..475, z 111..146), on the south side; the plaza and lawn lie between it and the avenue's sidewalk (z about 80 to 111), with Hinsdale Mall at the east end and the way to Cummington Mall at the west; settle the exact bounds. Today the game has ten trees and the "Armillary Sphere" (src/props-data.js, src/props-art.js) there and little else.

Build: the shape of the lawn and its edges, paths and their paving, steps, low walls and planters, trees, hedges and beds, the lawn chairs (colours, kind, how many, loosely grouped as people leave them), benches, tables, lamps, bins, bike racks, the entrance's forecourt, the sculpture on its right spot. Signs and banners without the university's name.

How: settle first what is there today from the state's air photos (MassGIS orthophotos 2019, 2021, 2023, 2025, open tile services, for looking only), the open federal lidar of 2021 for heights, OpenStreetMap, the city's records and sign photos, Wikimedia Commons, the university's news and construction pages, the public art register. Write a build sheet in refs/survey/<your key>.md in world metres (x east, z south) with source and confidence for each thing, and mark what no source settles. Then build it in modules of your own, after the pattern of src/stuvi-grounds.js + tools/closeup/stuvi_grounds.py + tools/streets/parts/stuvi_grounds.mjs and src/street-solids.js.
Everything that stands there stops the player and leaves the walking routes, doors, crossings and stops free; people of the simulation sit or stand there where the project already has places for it (src/people-places.js). Trees stand where they really stand, of the right size and kind as far as known; take out what the general rules (cover, records) put in the wrong place. By day, in the evening with its lamps, near and from the air, a student must recognise it at once.

Not yours: the walls of the building (rebuilt lately, refs/survey/com-cummington-as-built.md; area-fronts-mall works on fronts there), the sidewalk's paving along the avenue (area-questrom-walks), campus map signs (area-campus-maps), banners on lamp posts (area-lamp-banners), Warren Towers and its covered walkway next door to the east (area-warren-today).

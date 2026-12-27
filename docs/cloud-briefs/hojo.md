# The former hotel at 575 Commonwealth Avenue ("HoJo"), its parking decks and garage

Your branch: `area-hojo`. First read docs/cloud-briefs/README.md (on origin/cloud-briefs).

The owner, who knows the place: "HoJo isn't attached to Questrom and is very off, including the different parking structure attached to it, and the elevated parking lot and the level below it, and how one has to walk up those too isn't good."

The building is way/316156067 (world x 686..756, z 42..78), a university residence built in 1963 as a motor hotel. Questrom is way/256604722 (x 587..690, z 17..70); on the map the two outlines share a wall, so they touch in reality. Measured facts: docs/cloud-briefs/notes/hojo/measured.md. What the survey says: refs/survey/b5/08a-building-rows-66-137.md (rows 55, 151), refs/survey/b5/CHANGE-PLAN.md, refs/survey/realism/questrom_wheelock.md (wall E, party wall). Today's model: tools/closeup/parking.py (HOJO, HOJO_DECK, HOJO_CORE), the hojo functions in tools/make_building_models.py, and whatever draws the ground there (public/data/ground.json, cover.json, src/). Look at it from all sides and from the air first and list what is wrong against photos, air photos and lidar.

Build, as far as sources carry it:
1. THE JOIN WITH QUESTROM: where the two really meet, at which storeys and over which length, with no gap, no slit one can see or walk through, and no wall standing in another. Settle from photos whether it is the tower, the low part or the parking structure that touches.
2. THE BUILDING: true mass (slab on its base, how far the base and lobby reach out, storeys, heights, roof), its long window bands, end walls, the lobby front (now a beige sheet with a black door) with canopy and doors. No hotel or university names.
3. THE PARKING: each structure as what it is. The raised open deck behind the slab (about 2.5 m above the alley), the level below it, the forecourt decks on both sides of the lobby (about 0.9 m above the avenue's sidewalk), and the two curved ramps at the outer ends that go down to the lower garage, with walls, guards, columns, bays, parked cars, lamps, height bars and openings that look like openings and not like painted sheets.
4. WALKING THERE: the player must be able to walk up to the forecourt and the raised deck and down to the level below by the real ways (ramps, steps, drives), at a natural slope, without being stopped by unseen walls, thrown, or trapped, and must not fall through or float. Under the deck there must be room to walk where there is in reality. Look at how Student Village 1 does it: src/land.js (lowered ground), src/surface-levels.js, tools/collision_steps.mjs, tools/collision_openings.mjs, src/stuvi-grounds.js, tools/closeup/stuvi_grounds.py. Whatever stands there must stop the player. If cars drive in, they follow the same surfaces; if that cannot be had, leave them parked.

Settle how the lower garage is reached (from the avenue by the curved ramps, from the alley behind, or both), and whether Questrom's own garage is linked with it.

Test it: npm run robot -- --near for (721,60), (700,40), (745,75), (690,66), up and down every ramp, walking and running, and a check of your own in npm test that every level can be reached and left again.

Not yours: Questrom's walls beyond the join, its sidewalk and its garage entrance (area-questrom-walks); everything east of the hotel's own ground, from x 757 on (area-kcb-grounds); the other buildings of the avenue (area-fronts-*). All ground, ramps and decks of the hotel ARE yours, the lobby front too.

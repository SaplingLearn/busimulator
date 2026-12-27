# Questrom School of Business (the Hariri Building): the big entrance and the wall textures

Your branch: `area-questrom`. First read docs/cloud-briefs/README.md (on origin/cloud-briefs).

The owner, who knows the place: "the big Questrom-like entrance texture is missing too, and make sure we have that on the Rafik Hariri [building], on the left side of Questrom too."

The building is way/256604722, 595 Commonwealth Avenue (world x 587..690, z 17..70), on the north side between Silber Way (west, on the left as seen from the avenue) and the former hotel (east). Model: landmark_questrom() and lmb_questrom_detail() in tools/make_building_models.py; notes: refs/survey/realism/questrom_wheelock.md (Q0 to Q9, D1 to D5; check which of them were ever built), refs/survey/b5. Look at all four sides close up, from across the street and from the air, by day and night, and compare with photos (Wikimedia Commons, the university's pages, the city's records) before changing anything.

Build:
1. THE BIG ENTRANCE on the avenue: true place, size and shape of the portal and the tall glazing over it, with its material: stone or cast stone with joints and mouldings, frames and mullions, soffit with lamps, doors, the lobby behind the glass lit at night, paving before it. It must be recognisable from across the avenue.
2. THE LEFT PART: the west part of the avenue front, the corner and the whole side along Silber Way get the same care: brick with visible courses and tone, stone bands, lintels, window depth, frames, base, the side entrance. No wall stays a flat sheet of one colour.
3. The other sides and the penthouse in the same manner, more simply.
Textures as the project does them (painted atlas, shader patterns, geometry), no photo textures; no lettering of the university or of donors: a plate stays blank or has a generic word.
Known faults to check: a brick slab that stood free on the sidewalk with a passage behind it, pieces built behind the wall that carries them, the entrance placed at the wrong bay.

Not yours: the sidewalk and the garage entrance (area-questrom-walks), the join with the hotel and the hotel itself (area-hojo; keep the east wall simple and closed, and do not move it), shop signs. If you see that the garage's opening lies in a wall you change, leave it as it is and say so in the report.

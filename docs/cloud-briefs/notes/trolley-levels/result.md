# Result of the research: trolley-levels

The trolley line is not flat at the tunnel, and the three tracks are real. The game already has both in the right place; what is wrong is their shape and how recognisable they are. This was research only: nothing in the repo was changed except the notes file docs/cloud-briefs/notes/trolley-levels/research.md, which holds the evidence and the full build sheet. No browser, bake or test was run.

**The descent** (public 2021 lidar, high confidence)
- It begins about 105 m west of the tunnel front, right at the east end of the Blandford platforms. It ends at the front, (749.5, 108.1), where the game has it.
- It is an even 4.9 % slope and falls 5.1 m. The bed at the mouth lies 5.2 m below the road.
- The game falls 5.7 m, to a bed at y -6, in an S curve.
- The cut is about 7.8 m wide between its walls. The game's width and line are right. An apparent 1 m offset in the lidar is a map datum shift, which I checked on the kerbs.

**What stands around it** (lidar for the height, photos from 1933 to 2024)
- A solid panelled concrete wall stands 1.7 m above the road on both sides and across the front, with end piers and no railing.
- The front is one flat arch across both tracks, with no pillar. Behind it is a small lawn island with a half-round pale stone edge.

**Three tracks** (lidar, OpenStreetMap, state aerial photos of 2021, 2023 and 2025; high confidence)
- The third track lies between the other two from 207 to 419 m west of the front, that is from the Silber/Blandford crossing to just before Granby. The tracks are 3.1 to 3.2 m apart.
- OpenStreetMap calls it the "Blandford Storage track". It has no buffers.
- Both ends lead into the outbound track. One crossover, at 333 to 360 m, leads to the inbound track. A second leg to the inbound track at the east end had gone by spring 2025.
- Wikipedia says trains wait there at midday and overnight, and on Fenway game days. A 2012 photo shows one standing there.

**The rest of the line** (lidar, high confidence)
- The bed follows the street within about 0.3 m everywhere it could be measured; on the turnpike bridge the lidar shows the ground below, not the deck.
- The street itself climbs about 9 m west of the bridge, at up to 2.8 %. The game keeps the whole avenue flat, so that would be a job for the street, not the trolley line.

**What someone can see** (computed sight lines)
- From either pavement the descent is hidden in reality, and almost hidden in the game. That fits the owner's memory of it as flat.
- From the crossings at Silber Way the mouth is a black slot about 10 to 14 pixels high. From the end of a Blandford platform it is about 40 to 50 pixels.
- Flying over the pavement, the whole bed at the mouth shows only from about 14 to 15 m up.
- From the pavement the guard rail hides the third track. It shows from the crossings, from windows and when flying. A train standing on it would show from the pavement too, so that is the strongest single improvement.

**Corrections to the brief**
- The depth is about 5.2 m below the road, not 6 m.
- The middle track does not join both main tracks at both ends.
- The `src/streets/cutting*.js` files belong to the turnpike, not the trolley.
- Both sides of the merge have the same cut dimensions.

## Wrong in the game
- Slope shape and depth: the game drops to a bed at y -6.0 in an S curve. In truth it is an even 4.9 % grade to about y -5.45 (src/transit-data.js, DIMS.cutDepth and profileY).
- Wall beside the cut: the game has a 1.0 m parapet with a grey two-rail railing on top. In truth it is a solid panelled concrete wall 1.7 m above the road, with a coping and end piers and no railing.
- Tunnel front: the game has a rectangular opening narrower than the cut, 5.8 m high. In truth it is one flat arch nearly wall to wall over both tracks, its crown about 4.7 m above the ballast (estimate).
- Trolley poles at s 8, 38, 68 and 98 stand inside the cut beside the tracks. In the photos they stand on the line of the parapet.
- The ground beside the cut (s 0 to 105) is bare sidewalk. In truth it is a planted mulch strip; the trees and shrubs are already placed there.
- Behind the tunnel front there is no lawn. In truth there is a grass island with a half-round pale stone edge, shrubs, a rounded east end and a U-turn lane beyond.
- No train ever stands on the third track, and from the pavement the guard rail hides the track itself, so a walker cannot tell there are three tracks.
- Missing at the siding's east end: the asphalt pad between the tracks (s 201 to 214) with its equipment box.
- Blandford has one shelter per platform. The 2019 photo and the 2025 aerial show two on each.
- The chain-link fence between the tracks stops at the platform. In the photos it runs on into the top of the cut.
- Missing at the top of the cut: the three-lamp signal on the south wall. Missing on the inner walls: ribs, cables and green doors.
- Already right, do not change: the portal position, the 105 m length, the cut's width, the track line, the siding's two ends, its 3.1 to 3.2 m spacing and its crossover.
- Flat avenue: the real street climbs about 9 m west of the bridge and the tracks climb with it. The game has it level. This is a known, separate decision about the whole street.

## Build sheet
BUILD SHEET (branch campus-round-six; both sides of the merge have the same cut: 105 m, 6 m, S curve, 1.0 m parapet)
Frame: s, u as in src/transit-data.js. East of the front, and within the cut: x = 749.52 - 0.9879 s + 0.1552 u ; z = 108.15 - 0.1552 s - 0.9879 u. y 0 = sidewalk, road -0.15, bed on the street -0.34.
Do NOT move the line, the portal (749.5,108.1), cutLength 105 or the siding: all right within 0.3 m.

1. PROFILE. src/transit-data.js DIMS.cutDepth 6.0 -> 5.45; profileY(): an even 4.9 % grade with 4 m vertical curves, no S curve:
   c = 4, L = cutLength, d = cutDepth, g = (d - RAIL_DROP) / (L - c)
   s >= L: -RAIL_DROP | s <= 0: -d | s < c: -d + g s^2 / (2c) | s < L - c: -d + g (s - c/2) | else -d + g (L - c - (L - s)^2 / (2c))
   Gives bed y: s 10 -5.05, 20 -4.54, 30 -4.03, 50 -3.02, 70 -2.01, 90 -1.00, 100 -0.49 (within 0.13 m of the lidar). Correct the comments that say 6 m (src/street-solids.js about line 62).

2. PARAPET. src/transit.js, "portal: open cut". DIMS.parapetHeight 1.0 -> 1.6 (above the verge; 1.70 above the road). Solid concrete, NO rail: delete both parapetRail runs and the headwall's rail.
   0.35 thick. Coping 0.45 wide x 0.12 high, 0.05 proud each side. Both faces: pilasters 0.30 wide, 0.06 proud, every 2.5 m; between them sunk panels from 0.25 to 1.35.
   West ends (s 105, u +-4.1; world (646.4,88.0) and (645.2,95.7)): pier 0.65 x 0.65, 1.75 high, cap 0.8 x 0.8 x 0.15.

3. RETAINING WALL inside, u +-(h + 2.3) = +-3.9..4.06 (right as is). String course at y -0.1..-0.3, 0.12 proud. Below it buttress ribs 0.25 wide, 0.10 proud, every 1.25 m down to the bed. Two black cable lines (0.06) along it, falling with the grade about 2.2 m over the bed. Two flat green door panels 0.9 x 2.0 on the NORTH wall at about s 6 and s 9 (by eye). A few flat patches of grey-blue paint 1.0-1.5 m high. No graffiti, no lettering.

4. FRONT at s 0, 6.95 m from ballast to coping. One opening for BOTH tracks, no pillar: DIMS.tunnelHalfWidth 1.5 -> 2.2 (nearly wall to wall); flat segmental arch, springing 4.2 and crown 4.8 above the bed (tunnelHeight 5.8 -> 4.8, crown at y -0.65), 8 segments. Spandrel plain concrete with one sunk panel band. Black inside; two rows of small warm lamps receding, 0.08 m, every 4 m, 3.2 m over the bed.
   CLASH: wire and pantograph stand 5.64 m over the bed, so they would cut the spandrel. Lower the contact and messenger wires from 5.4 / 6.2 over the rail at s 35 to 4.3 / 4.45 at s 4 (wire code near src/transit.js:1103, 1143, 1905), and use a folded-pantograph head section (or hide it) for s < 20. If that is not wanted: crown at 5.8 (y +0.35), and say so in the comment.

5. POLES in the cut (now s 8, 38, 68, 98, standing IN the pit at h + 2.05): move outside, off = 2.85, base y 0, against the parapet. Rust-brown or dark green steel.

6. THREE-LAMP SIGNAL, blank plate, 0.35 x 1.1, on the south parapet at s 101 (649.1,96.5), lens centre y 1.9, facing WEST (inbound trains). Two dark boxes 0.4 x 0.5 on the inside of the parapet at s 92 and 96.

7. FENCE BETWEEN THE TRACKS (chain, 1.15 high): run it on from Blandford's east end (s 110) down the grade to s 90 (L.middle in src/transit-data.js; the foot must follow profileY, which fenceRun's P() already does).

8. VERGES beside the cut, s 0..105, u +-4.45 to the kerb (about 6.4..7.0): bark mulch instead of bare sidewalk. EDGE_STRETCHES starts only at 'cut': add a stretch from s 0, verge 'mulch', no fence, starting at h + 2.65; add 'mulch' to the verge colours in finish() of src/transit.js. Trees and shrubs already stand there (ROWS in src/trees/place.js).

9. LAWN BEHIND THE FRONT (now nothing). Traffic island s -0.6..-24, kerb u +6.4 / -6.5, round east end, tip (773.1,112.9). Mulch all over, and in it grass: s -1.5..-19, u +3.5..-4.5, east end a half circle. Round that end a low pale stone arc 0.45 wide, 0.45 high (ESTIMATE), centre (764.3,111.4) = s -15, u -0.9, radius 4.7, 180 degrees, open to the west; ends (764.8,107.7) and (763.6,115.1). Shrubs 0.8 at both corners of the front, a line of six small shrubs along each long side. Then a U-turn lane s -25..-34. AGREE with the Kenmore / KCB grounds work: only one of the two builds it.

10. SIDING ("three tracks"), geometry already right:
   outbound track toe s 207 (545.6,72.8); clear by s 235 (517.4,71.2); middle, 3.1-3.2 m from both neighbours; s 402 (352.6,44.4); joins the outbound track again at s 419 (336.1,40.2).
   Crossover: middle s 333 (420.7,55.5) to the inbound track s 360 (393.5,54.4). Through at both ends, NO buffers. Do not add the old east leg to the inbound track (gone by spring 2025).
   a) A STANDING TWO-CAR TRAIN on it, by far the strongest cue. Middle at s 277, from (497.7,68.0) to (453.3,60.8), 45.5 m, facing east, dark inside, headlights off. In src/transit.js: MAX_TRAINS 8 -> 9, the extra slot placed along L.extras (not through trackPoint, which puts it on a main track). NOT in trainsAt(), which signals, traffic and tests read. Static body for the player in src/street-solids.js. Show it at hours 10-15 and 20-5 (ESTIMATE from "middle of the day and overnight"). Measure the triangle budget at the student union and Kenmore views.
   b) Asphalt pad between the tracks s 201-214, u -1.5..+1.5, narrowing round the toe; equipment box 1.6 x 1.6 x 2.0 (height ESTIMATE) at (542.0,75.8), pale roof.
   c) One cross-span wire from pole to pole at s 215; dark switch machines 0.9 x 0.5 x 0.25 beside the toes at s 207, 333, 360, 419 if not there yet.
   d) Keep the rust fence and guard rail; an earlier street survey records them from photos.

11. BLANDFORD: two shelters on EACH platform, not one: outbound s 134 (617.9,82.4) and 156 (596.2,79.0), inbound s 123 (627.2,94.0) and 145 (605.5,90.6). STOP_DESIGN.blandford.shelters. The jersey barrier across the platform's east end is not in the 2019 photo; there the parapet's end pier and a rusty pipe rail close it.

COLOURS by eye: concrete sunlit 0xC4BBA8, shaded 0x8F897C, stain 0x6E6A60, blue-grey patches 0x9AA3A8, opening 0x0B0B0C, doors 0x2F6B57, cables 0x26282A, poles 0x5A4336 / 0x3F5548, fresh ballast 0xB9B5AD (street) and brown-grey 0x857A6B (in the cut), ties 0x6B5A46, mulch 0x6E5444, lawn 0x7F9A55, stone arc 0xDAD6CC, platform 0x3A3B3D, yellow band 0xE0AE2E.

FILES: src/transit-data.js (DIMS, profileY, EDGE_STRETCHES, L.middle, poles, STOP_DESIGN), src/transit.js (portal section, wires, poles, train slots, finish() verges), src/street-solids.js (standing train, comment on the depth). src/surface.js line 262 and the cut mask follow cutWall and cutLength and need no change while those stay.
AFTERWARDS: npm run roadnet, records and streets only if verges, poles or the island change what they read; then npm test (transit, surface, collision) and the robot with --near 700,100,80.
PICTURES to check: from (642,90) yaw -99 (platform end); from the crossing at s 171; from (720,85) at 14 m eye; from (560,78) looking west over the switches.

SOURCES AND CONFIDENCE: levels, slope, wall height, width, six rails: USGS 3DEP lidar 2021, high, measured. Siding, crossover, platforms: OpenStreetMap ways 534703889, 534703894, 217998213, 217998217, high, stated; agrees with state aerial photos 2025. Wall panels, arch, doors, signal, fence: Wikimedia Commons photos 1933, 2011, 2012, 2019, 2024, high for form, medium for sizes. Lawn, stone arc, pad, shelters: 2025 aerial, medium, heights estimated. Trains waiting: Wikipedia, stated; one photo of 2012. No MBTA track chart was found. Photos and aerials were looked at only; nothing comes from Google's 3D view.

## Not resolved
- Height of the tunnel arch's crown and springing: known only to about 0.3 m, from proportions in one photo.
- What the tunnel does east of the front (grade and depth towards Kenmore): the lidar cannot see it. Keep it level.
- The equipment box on the asphalt pad at s 210: its height and wall colours. It is seen only from above; a brick hut stood there in 2012.
- Height and material of the half-round stone edge on the lawn behind the front, and what the small white structure at about (803.8, 117.1) is.
- When exactly trains stand on the third track: the source says midday, overnight and game days. No timetable or MBTA document was found.
- Exact positions of the poles, lamps, doors and signal along the cut, and whether the 2023 track work changed any of them.
- Whether the lawn island and U-turn lane belong to this job or to the Kenmore / KCB grounds job. The lead needs to assign them to one.

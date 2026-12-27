# Trolley line: levels, tunnel mouth, third track (research, 27 Dec 2026)
World metres x east, z SOUTH. s = m west of the game's portal (749.5,108.1). u = m from the middle of the tracks, + north. Lidar in m NAVD88.
Read against branch campus-round-six (f25c1ea), which holds both sides of the merge.

## A. Lidar (USGS 3DEP 2021 bare earth, 1 m, dem.npz), high confidence
Track bed by s: 0 1.1 (wall edge) | 5 -0.96 | 10 -0.74 | 15 -0.47 | 20 -0.23 | 30 0.27 | 40 0.72 | 50 1.22 | 60 1.75 | 70 2.22 | 80 2.72 | 90 3.17 | 100 3.68 | 105 3.78 | 110-200 3.85..3.70..4.0 | 200-420 3.9-4.1. Road beside: 4.0-4.1.
East of s 0 the ground is whole again (4.4 at s -5): the portal front stands at s 0..2. So the game's portal place is RIGHT.
Real drop at the mouth: about 5.0 m below the road, an even slope of 4.9 % from s 105-108. (game: 6 m, S curve.)
Rest of the line: bed within 0.3 m of the road beside it all the way; the whole street climbs (4 m at Kenmore, 4.5 St Mary's, 6.7 at the bridge crest, 5.1 at x -514, 13.8 at x -909, 11.1 at the west edge).

## B. Raw lidar points (EPT MA_CentralEastern_1_2021), s -8..530, high
- Slope straight: 4.87 % from s 3 to 100, residual 4 cm. Bed -1.15 at s 0 (road 4.05: 5.2 m), meets the level bed at s ~103-106. NO S-curve.
- Pit walls (inner faces): u -4.9/+2.9 at the mouth, -4.6/+2.8 at s 30-50, -4.2/+3.1 at 75, -4.0/+3.4 at 95: 7.4-7.8 m wide, CENTRE u about -1.0..-0.5 (see D: a datum shift, not an error of the map line).
- Barrier (wall + fence) tops 5.7-5.8 all along both sides s -3..104 at u -4.9 and +3.2: 1.65-1.75 m above the road. Same height across the front at s -1..-3.
- Tracks in the pit at u -2.75 and +0.95 (3.7 apart).
- Wires: contact points at 9.5-9.75 (5.5-5.7 above bed), messenger 10.2-11.4 along s 108-420.
## C. OpenStreetMap (27 Dec 2026)
- way 534703889 "Blandford Storage track", service=siding, (546.0,72.8) to (336.3,40.3) = s 207..419; way 534703894 siding crossover (418.7,55.4)-(393.8,54.4) = s 335..360 from the middle to the INBOUND (south) track. Both ends join the OUTBOUND (north) track (u +3.1 at s 207, +1.9 at 419).
- Tunnel ways begin at (749.8,106.4)/(749.3,109.9), layer -2. Platforms: (642.7,94.1) start, i.e. s 107.

## D. CORRECTION to A/B: the lidar frame lies 1.0 m south of the map's (datum shift, checked on the kerbs)
Reservation kerbs, city lines: u -6.5/+6.4 at s 0, -7.2/+7.5 at s 230. The same kerbs in the lidar: -7.6/+5.5. So ADD 1.0 to every lidar u:
pit walls -3.9/+3.9 (game +-4.06: right), pit tracks -1.75/+1.95 (game +-1.76: right), three tracks -3.1 / 0 / +3.1 (game +-3.2..3.3 / 0: right). The line does NOT need moving.
Six rails seen in lidar from s ~205 to ~410, four outside it.

## E. Photos looked at (Wikimedia Commons, for looking only)
"Blandford Street Incline, July 2019.JPG", "Blandford Street Portal.JPG" (2012), "Blandford Street stop 3.JPG" (2012), "Blandford pocket track.JPG" (2012):
- NO railing on the parapet: solid pale concrete parapet, sunk panels between pilasters every ~2.5 m, thin projecting coping, heavier square end pier with cap at the west end; below it a string course and a sloping ledge with black cables and pipe racks; retaining wall below with narrow buttress ribs, patched grey-blue paint over graffiti, two green doors near the mouth.
- Front: same parapet height, one full-width flat (segmental) arch, black inside, two strings of small lamps. No divider between the tracks.
- Between the tracks a chain-link fence, black in 2019, from the platforms into the top of the cut (ends some 15-25 m down).
- Signal three lamps (green, red, dark) number plate at the top of the cut, south side. Poles of rusty/green steel on the parapet line. Trees in a row both sides outside the parapet.
- Pocket track: a train stands on it (22 Mar 2012). At its east end a turnout also from the INBOUND track (left), not in OSM: to check on the orthophoto. Dark red brick hut north side by the crossing.
Wikipedia "Blandford Street station": pocket track opened 30 June 1931; layover midday and overnight, disabled cars, Fenway trains, short turns; portal built October 1932.

## F. State orthophotos (MassGIS tiles, 15 cm, spring 2021, 2023, 2025; high)
- 2025: pocket track leaves the NORTH (outbound) track at both ends: east turnout toe s ~207-213, clear of it by s ~235; west: clear at s ~402, joins s ~419. Crossover middle -> SOUTH track s ~333 to ~360. = OSM = game's geometry.
- 2021 and 2023 show a second leg at the east end from the middle to the SOUTH track (s 213-232); GONE in 2025 (track renewal summer 2023, inferred). Build 2025. The 2012 photo shows the old one.
- s 201-214 between the tracks: asphalt pad with a small box, about 1.5 x 2 m, pale blue-white roof (the 2012 brick hut stood there or beside; its present form NOT RESOLVED). One gantry/span wire across at s ~215.
- Pit: pale coping lines both sides s 0..105, front at s -1..0, lawn directly behind it with shrubs at the front's corners; tree row on both verges.
- 1933 photo (as built): parapet with panels, end piers with a cap, flat arch across the whole width. Same today.
- Arch: crown 4.7 +-0.3 m above the bed (proportion in the 2012 photo against lidar 6.9 m front height, ESTIMATE), i.e. 0.5 m below the road; springing about 4.1.

## G. Sight lines (computed, eye 1.7 above the ground)
- Pavements (u 16..24): game wall 1.0 + rail: over it one sees the far wall only down to y +0.6; true wall 1.7: nothing at all. The descent is INVISIBLE from both pavements, now and in truth: hence the owner's "flat".
- Foot crossings s 171/195: bed drops out of sight at s ~103; the front shows as a black slot 2-2.6 m high = 10-14 px. From a platform's east end (s 108): whole cut and 40-50 px of black mouth. From Granby: nothing.
- Flying: whole bed at the mouth only from 14-15 m up over the pavement (u 20), at s 60 from 8-10 m.
- Siding from the pavement: the guard rail beam (0.39-0.70 at u 6.35) hides exactly the ground from u +1.2 to -4.6 (seen from u 20): the third track cannot be seen from the pavement; seen from the crossings s 192-197 and 422-427, from windows, flying. A train standing on it WOULD be seen.
Photos 2: 2024 Blandford (fresh grey ballast, timber ties, galvanised chain link, black asphalt, yellow band); 2011 from Warren Towers (whole cut, front, both yellow bands, siding).

## H. Verdict on the owner's two questions
- "Flat throughout": NO at the tunnel (falls 5.1 m in 105 m, s 105 to 0), but nobody on a pavement can see it: a 1.7 m solid wall hides it. YES everywhere else in the sense that the bed follows the street within 0.3 m. The street itself climbs (NAVD88): 4.0 Blandford, 4.5 St Mary's, 4.2 s 840, 6.7 s 960 and about 8 over the turnpike, 5.1 s 1280, then up at 2.3 % (max 2.8 %) to 13.8 at s 1680, 11.1 at the map's west edge. The game keeps the avenue flat; that is a job for the whole street, not for the trolley line.
- "Three tracks at a certain point": YES, s 207..419, from the Silber/Blandford crossing to just before Granby. Six rails in the lidar 2021, three tracks in the photos of 2021, 2023, 2025.
## I. Also seen in the photos
- Lawn island behind the front with a half-round pale bench or wall; Blandford has two shelters per platform (shadows/roofs 2025, photo 2019).
- The three-track part's third track is hidden from the pavement by the guard rail; a standing train is not.
Corrections to the brief: the depth is 5.1 m of fall (5.2 m below the road), not 6; the middle track is not joined to both main tracks at both ends: both ends lead to the OUTBOUND track, and one crossover (s 333-360) to the inbound; cutting*.js in src/streets is the turnpike's, not the trolley's.

BUILD SHEET (branch campus-round-six; both sides of the merge have the same cut: 105 m, 6 m, S curve, 1.0 m parapet)
Frame: s, u as in src/transit-data.js. East of the front, and within the cut: x = 749.52 - 0.9879 s + 0.1552 u ; z = 108.15 - 0.1552 s - 0.9879 u. y 0 = sidewalk, road -0.15, bed on the street -0.34.
Do NOT move the line, the portal (749.5,108.1), cutLength 105 or the siding: all right within 0.3 m.

1. PROFILE. src/transit-data.js DIMS.cutDepth 6.0 -> 5.45; profileY(): an even 4.9 % grade with 4 m vertical curves, no S curve:
   c = 4, L = cutLength, d = cutDepth, g = (d - RAIL_DROP) / (L - c)
   s >= L: -RAIL_DROP | s <= 0: -d | s < c: -d + g s^2 / (2c) | s < L - c: -d + g (s - c/2) | else -d + g (L - c - (L - s)^2 / (2c))
   Gives bed y: s 10 -5.05, 20 -4.54, 30 -4.03, 50 -3.02, 70 -2.01, 90 -1.00, 100 -0.49 (within 0.13 m of the lidar). Correct the comments that say 6 m (street-solids.js:62).
2. PARAPET. src/transit.js "portal: open cut". DIMS.parapetHeight 1.0 -> 1.6 (above the verge; 1.70 above the road). Solid concrete, NO rail: delete both parapetRail runs and the headwall's rail.
   0.35 thick. Coping 0.45 wide x 0.12 high, 0.05 proud each side. Both faces: pilasters 0.30 wide, 0.06 proud, every 2.5 m; between them sunk panels from 0.25 to 1.35.
   West ends (s 105, u +-4.1; world (646.4,88.0) and (645.2,95.7)): pier 0.65 x 0.65, 1.75 high, cap 0.8 x 0.8 x 0.15.
3. RETAINING WALL inside, u +-(h + 2.3) = +-3.9..4.06 (right as is). String course at y -0.1..-0.3, 0.12 proud. Below it buttress ribs 0.25 wide, 0.10 proud, every 1.25 m to the bed. Two black cable lines (0.06) along it, falling with the grade about 2.2 m over the bed.
   Two flat green door panels 0.9 x 2.0 on the NORTH wall at about s 6 and s 9 (place by eye). A few flat patches of grey-blue paint 1.0-1.5 m high. No graffiti, no lettering.
4. FRONT at s 0, 6.95 m from bed to coping. One opening for BOTH tracks, no pillar: DIMS.tunnelHalfWidth 1.5 -> 2.2 (nearly wall to wall), flat segmental arch: springing 4.2, crown 4.8 above the bed (tunnelHeight 5.8 -> 4.8, crown at y -0.65), 8 segments. Spandrel plain concrete with one sunk panel band. Black inside; two rows of small warm lamps receding, 0.08 m, every 4 m, 3.2 m over the bed.
   CLASH: wire and pantograph stand 5.64 over the bed, so they would cut the spandrel. Lower the two contact wires and messengers from 5.4 / 6.2 over the rail at s 35 to 4.3 / 4.45 at s 4 (wire code near transit.js:1103, 1143, 1905), and use a folded-pantograph head section (or hide it) for s < 20. If that is not wanted: crown at 5.8 (y +0.35), and say so in the comment.
5. POLES in the cut (now s 8, 38, 68, 98, standing IN the pit at h + 2.05): move them outside, off = 2.85, base y 0, against the parapet. Rust-brown / dark green steel.
6. THREE-LAMP SIGNAL, blank plate, 0.35 x 1.1, on the south parapet at s 101 (649.1,96.5), lens centre y 1.9, facing WEST (inbound trains). Two dark boxes 0.4 x 0.5 on the inside of the parapet at s 92 and 96.
7. FENCE BETWEEN THE TRACKS (chain, 1.15 high): run it on from Blandford's east end (s 110) down the grade to s 90 (L.middle in transit-data.js; the foot must follow profileY, which fenceRun's P() already does).
8. VERGES beside the cut, s 0..105, u +-4.45 to the kerb (about 6.4..7.0): bark mulch instead of bare sidewalk (EDGE_STRETCHES starts only at 'cut'; add a stretch from s 0, verge 'mulch', no fence, starting at h + 2.65). The trees and shrubs already stand there (ROWS in src/trees/place.js).
9. LAWN BEHIND THE FRONT (now nothing). Traffic island s -0.6..-24, kerb u +6.4 / -6.5, round east end, tip (773.1,112.9). Mulch all over, and in it grass: s -1.5..-19, u +3.5..-4.5, east end a half circle. Round that end a low pale stone arc 0.45 wide, 0.45 high (ESTIMATE), centre (764.3,111.4) = s -15, u -0.9, radius 4.7, 180 degrees open to the west: ends (764.8,107.7) and (763.6,115.1). Shrubs 0.8 at both corners of the front, a line of six small shrubs along each long side. Then a U-turn lane s -25..-34. AGREE with the Kenmore / KCB grounds work; one of the two builds it.
10. SIDING ("three tracks"), geometry already right:
   outbound track toe s 207 (545.6,72.8) - clear by s 235 (517.4,71.2) - middle, 3.1-3.2 m from both neighbours - s 402 (352.6,44.4) - joins the outbound track again s 419 (336.1,40.2).
   Crossover middle s 333 (420.7,55.5) to the inbound track s 360 (393.5,54.4). Through at both ends, NO buffers. Do not add the old east leg to the inbound track (gone by spring 2025).
   a) A STANDING TWO-CAR TRAIN on it: by far the strongest cue. Middle at s 277, from (497.7,68.0) to (453.3,60.8), 45.5 m, facing east, dark inside, headlights off. In src/transit.js: MAX_TRAINS 8 -> 9, the extra slot placed along L.extras (not through trackPoint, which puts it on a main track); NOT in trainsAt(), which signals, traffic and tests read. Static body for the player in src/street-solids.js. Show it at hours 10-15 and 20-5 (ESTIMATE from "middle of the day and overnight"). Measure the triangle budget at the student union and Kenmore views.
   b) Asphalt pad between the tracks s 201-214, u -1.5..+1.5, narrowing round the toe; equipment box 1.6 x 1.6 x 2.0 at (542.0,75.8), pale roof.
   c) One cross-span wire from pole to pole at s 215; dark switch machines 0.9 x 0.5 x 0.25 beside the toes s 207, 333, 360, 419 if not there yet.
   d) Keep the rust fence and guard rail (they are real).
11. BLANDFORD: two shelters on EACH platform, not one: outbound s 134 (617.9,82.4) and 156 (596.2,79.0), inbound s 123 (627.2,94.0) and 145 (605.5,90.6). STOP_DESIGN.blandford.shelters. A jersey barrier across the platform's east end is not seen in the photos of 2019; there the end pier and a rusty pipe rail close it.
COLOURS by eye: concrete sunlit 0xC4BBA8, shaded 0x8F897C, stain 0x6E6A60, blue-grey patches 0x9AA3A8, opening 0x0B0B0C, doors 0x2F6B57, cables 0x26282A, poles 0x5A4336 / 0x3F5548, fresh ballast 0xB9B5AD (street) and brown-grey 0x857A6B (in the cut), ties 0x6B5A46, mulch 0x6E5444, lawn 0x7F9A55, stone arc 0xDAD6CC, platform 0x3A3B3D, yellow band 0xE0AE2E.
AFTERWARDS: npm run roadnet, records, streets are needed only if verges, poles or the island change what they read; then npm test (transit, surface, collision) and the robot with --near 700,100,80. Pictures: from (642,90) yaw -99 (platform end), from s 171 on the crossing, from (720,85) at 14 m eye, and (560,78) looking west over the switches.

NOT RESOLVED
- Crown and springing of the arch: +-0.3 m (proportion in one photo).
- What the tunnel does east of the front (grade, depth to Kenmore): the lidar cannot see it; keep it level.
- The present equipment box on the pad at s 210 (seen only from above; a brick hut stood there in 2012): height, colour of walls.
- Height and material of the stone arc on the lawn; what the small white structure at s -55 (803.8,117.1) is.
- When exactly trains stand on the siding (source says midday, overnight, games; no timetable found).
- Whether the pit's poles, signal and fence of 2012-2024 were changed by the 2023 track work; exact pole places along the cut.
- Lamps inside the tunnel mouth, doors: places by eye from the 2012 photo.

## Sources
USGS 3DEP lidar 2021 (public domain); OpenStreetMap ways 534703889, 534703894, 196203216, 534703890, 217998213, 217998217 (ODbL); MassGIS aerial tiles 2021, 2023, 2025; City of Boston kerb lines; Wikipedia "Blandford Street station"; Wikimedia Commons files named in E, plus "Outbound train at Blandford Street station, September 2024.JPG", "Blandford Street station, July 2019.JPG", "Blandford Street Incline.jpg" (2011), "Looking into Blandford Street Portal (1), January 1933.jpg". No MBTA track chart was found. Photos and aerials were looked at only.

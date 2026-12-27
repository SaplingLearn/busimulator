TURNPIKE AND RAILWAY AT THEIR TRUE LEVEL: SURVEY AND DESIGN
Repo ~/Projects/busimulator, start from branch campus-round-three in a worktree. World metres: x east, z SOUTH, y up.
Notes, raw numbers and scripts: docs/cloud-briefs/notes/levels/research.md and .../levels/heights/.
Nothing here has been built, run or seen in a browser. Heights are measured; triangle counts, costs and everything marked ESTIMATE are reasoned. Line numbers marked ~ are approximate: search for the name.

========== 0. THE ANSWER IN SHORT ==========
- Streets and campus stay at y = 0. The Turnpike and the railway beside it get a corridor of their own from x 547 west to x -951, plus a short piece from x 794 to x 990.
- Below the streets it is about 6 to 7.5 m deep at every bridge and about 3.5 m between bridges. West of the avenue it climbs through street level at about x -462 onto a viaduct at +7.5 m.
- One new pure module (src/streets/corridor.js) owns the numbers. decks.js asks it for heights; the trench is opened with the mask that already serves the tram cut and the river; walls, floor, undersides and viaduct go into the existing river-structures batch. Expected new draw calls: 0.
- East of x 990 the road stays at street level: that is true there (land 3.0, road 2.6 to 3.0). The one error left there is the overpass at x 1246, which today comes down just before the Turnpike. That is step 8.

CORRECTION TO THE BRIEF: the heights in tools/city-snapshot/boston-contours.json.gz are DECIMETRES OF METRES, not feet. tools/fetch_street_records.mjs already converts (x 0.3048 x 10) and R.land.at(x,z) in src/street-records.js returns metres. Checked against the federal bare-earth grid at about 5,700 points: slope 0.97, median difference -0.05 m.

========== 1. TRUE HEIGHTS ==========
Sources: federal aerial laser survey of 2021 (points classed ground / bridge deck) and the federal 1 m bare-earth grid, both public domain, metres above sea level. They agree within about 0.1 m on open road: HIGH confidence. The city contours agree on open ground; do NOT use them at walls, bridges or the viaduct (20 m grid smears them), and they are empty at x -450..0, z > 70.
Published bridge clearances were NOT looked up. Differences below are deck surface to road surface, measured. Underside = deck minus 1.2 m is an ESTIMATE.

place                          Turnpike    railway    street above / beside      Turnpike against it
Brookline Ave, x 770-823       2.5         2.0        8.6-9.1                    -6.6
Beacon St, x 529-577           2.4-2.9     3.0        8.6-9.3                    -6.2 to -6.5
between bridges, x 100-510     2.6-3.2     2.3-3.0    campus 4.6-4.9             -2.0 to -2.5
St Mary's St, x 60             2.5         2.2        8.2-8.8                    -6.3
Carlton St, x -150             0.65-1.0    1.5        8.0 south, 6.2 north       -5.5 to -7.0
Commonwealth Ave, x -211..-365 0.15-3.1    1.1-1.6    7.3 east, 8.2 mid, 8.5 west -7.0 to -7.5
x -440                         6.9         1.7        avenue 5.8                 +1
x -528                         10.9        2.4        avenue 5.2                 +5.7
x -642                         13.1        3-5        avenue 7.5                 +5.6 (9 above the ground beneath)
crest, x -800..-842            15.1-15.3   5.5        avenue 11-12.5             +3 to +4 (10 above the ground beneath)
map edge, x -951               8.6         -          -                          -
x 930-1270                     2.6-3.0     2.0        land about 3.0             level
overpass, x 1246               2.65        2.1        8.6                        -6.0
Muddy River bridge, x 1272-1292 2.8        2.1        streets 2.0-3.1            level
Real abutment of the viaduct: about x -425 to -432.

Why the game cannot copy this directly: in reality the road is nearly flat and the STREETS hump up 4 m at each bridge. With flat streets the road has to do the moving. Rule: game y = road height minus the level of the street it meets.

NOT RESOLVED: viaduct pier positions and wall finishes (ESTIMATE below); what covers x 547-794 today. The map calls it a tunnel, so ground.json has no road there; the 2021 laser survey still saw open road at x 589-770. Keep it covered.

========== 2. PROFILE TO BUILD ==========
Coordinate s: metres along the westbound carriageway r261 -> r168 -> r116 -> r121 -> r658 (use pts1 where it exists) from its east end (547,226). o: metres to its SOUTH.
Landmarks: s 100 (449,205); 500 (62,105); 700 (-124,32); 800 (-208,-22); 900 (-287,-82); 980 (-352,-130); 1100 (-455,-190); 1200 (-541,-241); 1290 (-615,-293); 1500 (-786,-415); 1787 (-935,-656).
Both carriageways use the same y at the same s. Eastbound centre o is 16.0-18.5 as far as s about 1640, narrowing to 13.8 at s 1760. Project eastbound points onto the westbound line.

TURNPIKE [s, y]: [-30,-6.4] [0,-6.4] [60,-6.0] [160,-4.2] [330,-3.5] [500,-6.4] [560,-6.4] [640,-6.0] [720,-6.4] [812,-7.2] [850,-7.5] [920,-7.2] [960,-6.7] [980,-6.1] [1256,7.0] [1290,7.5] [1480,7.5] [1787,5.0]
Steepest 4.7 % between s 980 and 1256 (true: about 4 %); elsewhere 3 % or less. It crosses y = 0 at s about 1108, (-462,-194).
RAILWAY [s, y]: [-30,-6.0] [60,-6.0] [160,-4.5] [330,-4.1] [500,-6.7] [560,-6.7] [640,-6.2] [740,-6.0] [812,-6.4] [900,-7.0] [1120,-5.0] [1290,0] then 0.
Steepest 2.9 %. The yard west of s 1290 and all track under the viaduct beyond it stay at 0.
EAST PIECE, by x: Turnpike [764,-6.4] [812,-6.4] [970,0]; railway [764,-6.6] [812,-6.6] [990,0]. 4 %.
Use the monotone cubic already in decks.js. All y between bridges and on the viaduct are ESTIMATE compromises: true depth between bridges is 2-2.5 m, but with flat streets that needs dips over 2 %; true viaduct height is +3..+5 against the campus and +9..+10 against the ground beneath, hence +7.5.
Clearances with a 1.2 m deck: 5 m or more under every street bridge. Where the freight track t24 enters under the eastbound carriageway (s about 1122) road +0.6, track -5.0: 4.4 m clear. By s 1180: 5.4 m.

CROSS-SECTION, open trench:
- North wall at o = -10.3 normally. Where a building is nearer (way/1235201681, 7.0 m from the centre at s 570-610) the wall goes to its face at o = -6.9 and the shoulder narrows; the lanes themselves need 5.3 m. The other north buildings stand at 11.0-14.4, so the wall stays in front of them. Re-run heights/g2.py for the list.
- Road floor from o = -10.3 to eastbound centre + 9.5. Low retaining wall there (road and rail levels differ by up to about 1 m, more west of s 1000).
- Rails: t49/t53 at o 30-33 and t50/t52 at o 35-37.7 as far as s about 830; then t33/t32, then t29/t28 (o 35.3-39.8 at s 960-980).
- South wall 3.0 m beyond the southernmost track, about o = 40.7, following the tracks as they come in to o 28 by s 1180.
- From s 1108 the north side of the railway pit is a wall just north of t24. t0 (freight line to the river bridge) lies beside it at y 0 and stays there; it passes under the viaduct at s 1270-1320.

LIDS (street stays the painted ground at y 0; extent of the existing bridging ways plus 1.2 m). East edge -> west edge at o = 0 and at o = 36:
- Beacon St: starts at s -30; west edge s 3 (o 0), s 60 (o 36). Skewed.
- St Mary's St r240, p829, p872: s 496-511 (o 0), 493-507 (o 36).
- Carlton St r779, p1529, p1534: s 719-747 (o 0), 695-722 (o 36).
- Commonwealth Ave complex: s 804-913 (o 0), 855-982 (o 36). ONE lid, islands between the ramps included. Small gaps there must not become holes.
- Brookline Ave r766, p190: from x 764 to a skewed west-to-east edge through (812,222) and (789,251).
East of Beacon and west of Brookline the road runs on 30 m under the ground and ends at a dark flat wall: that reads as the tunnel mouth. No mask opening there.

========== 3. HOW TO BUILD IT ==========
3.1 NEW src/streets/corridor.js, pure (no three.js; the life worker needs it too)
export createCorridor(ground) -> {
  at(x,z,out): s, o, zone 'road' | 'rail' | none, y, lid (bool), viaduct (bool), wallN, wallS
  floorY(x,z): trench floor or NaN        deckY(x,z): viaduct top or NaN
  roadY(x,z): road level whichever it is  railY(x,z)
  openings: [[x,z,...]] rings, lids already cut out     lids: [[x,z,...]]
  walls: [{ax,az,bx,bz,base,top,name}]    piers: [...]   box }
Find ways by their end points, as src/streets/ways.js does, never by index. Add every way of the corridor to ENDS there and to `anchored`, so a new map bake fails loudly.
Use a coarse grid over the box so that at() costs nothing outside it.

3.2 src/streets/decks.js
- markDecks (~l.95-115): call the corridor; mark its motorway ways and its rails `deck: true` (ground.js then skips painting them, as it does for the river bridge). r168, r116, r60, r233, r121, r115, r658, r227, r746, r261, r343 go whole. r726/r727 and t8/t18 run on to x 1272: split them at x 990 and mark only the western part. t24 and t28/29/30/51 split at s 1290.
- Service ways r79, r82 and r108 cross the corridor at street level (x -332..-439). ESTIMATE: they are access tracks. Clip them at the wall.
- legs of kind 'viaduct' for s 1108 -> 1787: solid embankment to s 1160 (underside clearance too low to be a deck), then open; half width 8.9 for each carriageway, thick 1.2, joined slab between (gap only 1-2 m).
- groundY(x,z,y,low) (l.257): floor and lid are two candidates; take the nearest to the asker's y, as it already does for decks. With y undefined: the lid or street where there is one, else the floor, else the viaduct only when nothing walkable is below.
- standY (l.276): street over lids, floor in the open trench, ground under the viaduct (treat it like 'flyover').
- laneY (l.280) needs a NEW ARGUMENT. Layers do not tell the roads apart: Beacon St (r760, r761) and Brookline Ave (r766) are layer 0 exactly like the Turnpike below them. Add lane.corridor = true when the roadnet is loaded, for class motorway lanes inside the corridor (not the parkway), and laneY(x,z,layer,low,corridor): true -> roadY, false -> as today. Callers: src/traffic.js l.94-102, src/traffic-sim.js ~l.910, tools/test_meet.mjs l.82, tools/test_river.mjs l.43. roadnet.json itself need not change.
- over(x,z) (l.290) returns the height of the underside above y = 0. For a lid return CLEARANCE above the road (about 5), so that it stays > STOREY (2.5, src/obstacles.js l.24) and src/life-core.js l.79-83 keeps drawing cars under the bridge.
- walls (l.344): append corridor.walls.
src/life-worker.js l.46-49 builds decks itself and gets all this as long as it passes the same ground data; check that main thread and worker give the same laneY.

3.3 Opening the ground
Order today (top of src/ground.js l.36-57): ground -11..-10.5, road plate -8.8 at y -0.15, cut mask -8.5, water -8.45, kerbs -8.4, static tram -8, everything else 0. Keep it.
Add corridor.openings to the river's mask list (src/streets/river.js l.88-104: `mask`, `open`), open = 1; then the lids as closing polygons with open = 0 at ROAD_Y, exactly as river LEVEL does. joinMasks (src/streets/river-bridges.js l.137) already merges this with the tram's mask into one draw. No stencil is involved.
Rules: (a) the mask hides nothing by itself, so floor and walls below every opening must be watertight, or the painted lawn shows through; (b) openings and walls use the same vertices; (c) no opening may reach a building's footprint; (d) river-bridges.js l.98-106 switches mask and sheet off when no water is in sight: switch the mask by "water OR trench in sight", the water sheet by water alone, or the trench closes when the river leaves the view.
src/ground.js l.572-592 paints motorway ribbons and rails: they drop out through `deck`. Lawns, sidewalks and trees inside an opening are hidden by the mask, but trees and furniture standing there would float: none of the map's trees lies in the strip (checked s 0-1120 and x 794-960); check records and street furniture with corridor.at.

3.4 What is drawn (new src/streets/corridor-mesh.js, called from river-bridges.js riverSteps with the same Kit; flat colours, existing FIN and C values)
main tier: road floor in 5-8 m quads that follow the profile; ballast bed; north, middle and south retaining walls with a 0.35 m coping; lids' undersides with 6-9 long girders each, fascia and abutment face; viaduct slab, edge beams, embankment sides, piers (one row of three columns 1.1 m with a cap beam every 24 m, moved off the tracks and off the parkway: ESTIMATE); dark end walls.
mid: rails, wall joints every 8 m, parapets on lids, drain channel. close: sleepers within 55 m, bolts.
Finish: plain light grey concrete throughout, ESTIMATE. No signs with lettering; blank boards only.
Walls go down from y 0 (coping at +0.1) to floor - 0.3. Under edge buildings this same wall IS the missing lower wall: no change to the building generator. For way/1235201681 the wall is flush with the face.
Undersides and fascia hide the painted sheet from below. Check that ground materials are single-sided; if not, a camera in the trench sees the street from underneath at the edge.

3.5 What stands on it: src/streets/parkway.js
- low(x,z) is used by every piece. For the two "fast roads" loop (~l.145-180) take low = corridor.roadY when isPike and inside. The loop skips r.deck and (r.l ?? 0) < 0: let corridor ways through although they are deck.
- block() (~l.86) writes base -1, top h: make it low - 1, low + h, or the barriers stop nobody below and block people above.
- clear() refuses barriers where another way is within reach on plan: inside the corridor ignore layers above.
- The chain-link fence behind the road moves to the TOP of the retaining wall, at y 0: 0.35 m kerb plus 1.8 m fence. That is what the player meets from the campus side.
- Rail drawing (~l.215-240) tests low > -0.05 before ballast and sleepers: use railY and drop that test inside.
- Parapets where the avenue passes over (~l.197-203): pikeAt and cover work on plan, keep them; extend them from the bike paths to every lid edge.
- paint(): lane and edge lines at roadY + 0.012. The network's own paint for these lanes must leave src/markings.js: in src/streets/deck-paint.js splitPaint make `give` return null for points in the open trench or on the viaduct, and only for lines of motorway lanes on a lid (Beacon's own lines have to stay).

3.6 Lamps, signs, small things
- src/streets/deck-lamps.js l.24-40 removes lamps under decks lower than 9.5 m and raises those on a deck. Add: 'highway' lamps inside the corridor get y = roadY, those under a lid go, those on the viaduct move to its edge. src/citylights.js l.450 already takes L.y.
- src/look-fields.js bakeDecks (l.77-84) stores 0..DECK_MAX: pools of light in the trench would be drawn as if at street level. Clamp stays; give trench lamps `floor` and `slope` as deck lamps have. If the lamp light in the trench still looks wrong, leave the light field alone there and accept it.
- src/street-furniture.js l.146-147 (standY), src/birds.js l.939, src/drift.js heightAt: pass through decks, only check.

3.7 Traffic and people
- src/traffic.js: standOn takes y and pitch from laneY; 4.7 % works like the bridge. visible() tests a sphere at y 1.2 (l.~102 on): use the vehicle's own y.
- Lanes already change layer 0 -> 1 at s about 1066 by connectors 2475-2490. With lane.corridor this no longer matters for height.
- src/obstacles.js l.82 compares heights with STOREY 2.5: a car 6 m below no longer stops a walker on the bridge. Good. Between bridges (3.5 m) also fine.
- src/people-places.js l.125-126, 158 and src/people-sim.js l.569-571 keep people off the motorway on plan: unchanged. Walk edges on lids stay at 0 because groundY prefers the asker's height; people start with y 0.

3.8 The player
- Street side: retaining wall as a collision wall, base floor - 1, top +2.15 (fence). On lids: parapet top at least 1.3. In src/collision.js addWalls (l.929-937) uses w.base as given, negative included. Leave no gap where fence and parapet meet: the test below walks along every edge.
- src/player.js footing() (~l.316) is `pos.y > 1.5 ? pos.y : 0`. Make it `pos.y > 1.5 || pos.y < -1 ? pos.y : 0`, and the same in canStand (~l.271), otherwise someone below is tested against the street's walls. tools/robot/static.mjs l.145 and tools/robot/walk.mjs l.64 repeat this rule: change them too.
- Buildings have base 0, so they do not stop anyone below. The corridor's own walls must.
- Camera: freeBoom (~l.646) uses CAM_MIN_Y above 0 or above pos.y > 1.5. Use the ground under the player for pos.y < -1. In the trench clamp the boom at the walls (collision.pointInSolid ignores open walls: test the corridor's wallN and wallS directly).
- Landing below by flying: allowed, one lands on the floor. NOT TRAPPED: flying is for the development server only, but one could also be put there by an old saved place. Build two service stairs with a gate that opens from below only (one-way step): (a) south wall just west of St Mary's St, about s 530; (b) north wall about s 1000. If that proves fiddly: when the player stands at y < -1 for more than 20 s without flying, or presses R, set him back on the nearest lid's sidewalk. Do at least one of the two.
- src/player.js teleport (~l.722) and src/main.js applyFixedView take groundHeight(x,z): with y undefined that gives the street over lids and the floor in the open. For looking into the trench from a query address the eye must be above the fence: use &eye=6.

3.9 Shadows, culling, occlusion
- The structures batch casts and receives (src/streets/mesh-kit.js l.102). The painted ground casts nothing, so lids shade the road only through the underside slab: it must cast.
- src/daynight.js: check that the shadow box reaches y -8; its centre is at y 0.
- src/occlusion.js: OCC.below 20 lets walls hide things down to 20 m under ground; the comment there says no opening has a building in it. Still true if no opening reaches a footprint (rule c). Correct the comment. L.347 switches occlusion off below eye height 0.3: with a camera in the trench everything behind the walls is drawn. Rule: below 0.3 keep it off, but let the corridor's own retaining walls count as occluders when the eye is between them; measure first, only do it if a view from the road breaks the budget (only somebody flying gets there).
- Chunks: main far 1500 m cell 100, mid 200, close 55, as now. BatchedMesh bounds must include the lower y.

3.10 Budget (ESTIMATE)
Main: floor 3,000, walls 3,000, lids and girders 2,500, rails' bed 1,000, viaduct with piers 5,500, barriers as now. About 15,000 in all over 2.2 km, in one view at most about 8,000. Mid about 8,000, close under 4,000 per cell. Painted ribbons and rails drop out. Draw calls: 0 more if the batch and the mask are shared. Kenmore at 18:00 has only 3,000 triangles of room (447,000 of 450,000): measure that view after each step.

========== 4. TESTS ==========
NEW tools/test_corridor.mjs (pure, under 10 s, into `npm test`): grades at most 5 % road and 3 % rail; under every lid at least 4.9 m road clearance and 5.2 m over rail; rail against viaduct at least 4.3 m; openings do not touch a footprint, lids cover every bridging way; every opening edge has a wall below it and a fence of 1.1 m or more above it; floor watertight on a 0.5 m grid; no tree, lamp or furniture in an opening.
tools/test_river.mjs: lane jumps > 0.3 (l.43) with the new laneY argument; walk jumps > 0.36 (l.38) must stay green, it proves nobody falls off a lid; l.91-99 "nobody steps off a deck" extended to trench edges; main tier limit 60,000 (l.31): print the present number first and raise the limit only by what the corridor needs; lamps under decks (l.64).
tools/test_meet.mjs l.82: laneY argument. Its map check (l.32-51) uses lane.under and does not change.
tools/test_collision.mjs: walls with negative base; a walker on the street stopped at each edge; a body at -6 not stopped by a building and stopped by the wall.
tools/test_surface.mjs: motorway pieces inside the corridor are no longer ground.
tools/test_transit.mjs: shared mask has more triangles. tools/test_life.mjs, test_traffic.mjs, test_people.mjs: should pass unchanged; if not, that is a finding.
Robot: `npm run robot -- --near 60,120,60`, `--near -280,-60,120`, `--near -150,30,60`, `--near 540,240,60`. Anything accepted goes into tools/robot/explained.json with its reason.
Bakes: `npm run roadnet` then `npm run records` only if the service ways are clipped in tools/patch_ground.mjs instead of at run time; `npm run streets` and `streets:check` in any case (tools/streets/site.mjs l.90-107 uses decks); the world bake (`npm run world`) if test_world says so. No building is regenerated, so no `collision` bake.

========== 5. ORDER OF WORK (each step leaves the game working) ==========
1. corridor.js with profile, lids and openings, plus test_corridor.mjs. Nothing uses it yet.
2. Trench s -30..1000 in one go: mask, floor, walls, lids, portals, fence, collision, laneY, groundY, player footing and camera. This cannot be split by length without a visible step in the road; to try it out, end it with a temporary wall. This step cures the avenue, St Mary's St, Carlton St and Beacon St.
3. Barriers, paint, lamps, girders, parapets.
4. Railway bed and tracks at their level (until then the track zone gets a plain floor).
5. Climb and viaduct s 980-1787, with the railway pit rising beside it. Steps 2 and 5 must go live together, or the road is cut off at s 1000: until step 5 is done keep both behind one constant.
6. East piece x 764-990.
7. Service stairs or the way out, robot, budgets, shadows, then CLAUDE.md, docs/streets/code_heights.md and the comment in occlusion.js.
8. Overpass at x 1246, separate: extend 'cg-main' in SPECS (decks.js l.54) with [1245.6,255,5.2] and carry it down along r840 and r837 to y 0 at (1237,328), 7 %. In reality it stays up (7.9 there) because the street beyond is high too: ESTIMATE. The slips r824 and r119 begin at street level only 15 to 25 m from the Turnpike in the flat model, but stand at 7.8-8.3 in reality, so they cannot climb in time. Either raise them along their whole length and end them at a barrier with no traffic, or leave them out. r119 and r824 change the network: run roadnet, records and all network tests. Do NOT dig the Turnpike down here: the Muddy River passes under it 25 m further east at y -1.05.

LOOK AT (headless, own port, never 5173), each at &hour=13&t=40 and &hour=21: from the avenue looking east and west over the parapet (-215,-45) and (-310,-90); St Mary's St (60,120) both ways; the campus edge behind (300,150); Beacon St (540,240) west; under the viaduct (-640,-280); from the avenue at (-600,-230) towards the viaduct; one view from the air over (-300,-80), the owner's own. Compare draw calls and triangles before and after.

RISKS, honestly
- The road waves: 3 m up and down again between Beacon St and St Mary's St. It is visible from the air; a flat road at -6.4 is the alternative (set s 60-500 to -6.4). It looks calmer and needs about 20 % more wall, but is 4 m deeper than the truth there.
- The railway pit behind Student Village 1 (s 1120-1290) is close to the truth (2.5 to 3 m below the avenue), but its south edge comes near the towers' ground: check src/stuvi-grounds.js and src/stuvi-lot.js, both new, before choosing the wall line. Nearest buildings there stand at o 35 or more, the wall at o 28-30.
- Lids and mask must agree to the centimetre; a gap shows as a slit of sky. test_corridor checks it.

## OTHER PLACES
- Overpass over the Turnpike at x 1246 (z 224 to 330) and its two slip roads | The flyover comes down to street level at z 224, just before the Turnpike at z 231-250, so both cross on one level. Really the deck is at 8.6 over a road at 2.65, 6 m apart, and still 7.7-7.9 at z 320-342. The slips begin at 7.8 and 8.3, not at street level. | FIX Extend 'cg-main' (src/streets/decks.js l.54) at y 5.2 to z 255, then down to 0 at (1237,328), 7 % (ESTIMATE). Slips r824 and r119: raise them whole and close them, or leave them out. Step 8 of the design. | COST Medium: one deck spec and about 2,000 triangles, but the slips change the road network, so roadnet, records and all network tests run again. | High from the air; low on foot, it is at the far east end.
- Behind Student Village 1, x -496 to -600, down to the railway | Avenue 5.0-5.2, ground behind the towers 2.0-3.0: a drop of 2 to 3 m. Flat in the game. | FIX The railway pit of the main design (y -5 to 0 between s 1120 and 1290) gives the drop at the track edge, with a retaining wall. The strip between towers and tracks stays at 0. Lowering that strip too would need walls and steps round the towers' new grounds: not advised now. | COST None beyond the main design for the edge. Lowering the grounds: large, the generated towers would need lower walls and src/stuvi-grounds.js new heights. | High from the air and from the viaduct side, medium on foot.
- Buick Street, x -679 to -657, z -136 to -272, and the steps at (-689,-222) | Falls 3.6 m: 9.1 at the avenue, 6.7 at z -195, 5.5 at the low end. The broad shallow steps beside it lead to nothing on flat ground. | FIX Cannot be sloped without real terrain: buildings, kerbs, parked cars and walkers on both sides all stand at 0. Keep the steps as a low terrace of a few risers with a landing at 0.45 m at most. | COST Small for the terrace; the slope itself is only possible with terrain. | Medium: a street people walk.
- Harry Agganis Way and the arena terrace, x -908 to -663 | Falls from 13.6 at the avenue to 10.0 at (-863,-410) and 5.3-5.6 at the low end: 8 m. The arena terrace is at 10.1-10.5, the fields 5 m lower. | FIX Not possible without real terrain. A stand-in: a retaining wall and railing at the terrace's north edge, only if the ground beyond can be a sunken polygon like the Turnpike's (mask, floor, wall). The five steps before the arena (0.8 m) can be done alone as a raised platform. | COST Platform: small. Sunken fields: large, with collision, people and furniture. | Medium: from the air the missing step beside the viaduct shows.
- Slope from Back Street to the parkway and the river, x 50 to 985 | Back Street 2.8, parkway 0.8-1.1: the parkway lies about 1.8 m lower, behind a wall. In the game both lie at 0; the river surface is at -1.05. | FIX The corridor technique again: parkway floor at -1.0 (ESTIMATE, less than the truth, so that the river at -1.05 still lies below its bank), one wall on the town side, a gentle bank to the river path. Footbridges then get their true clearance. | COST Large: 1 km of road, ramps at both ends, path, trees, lamps, fence and river bank all follow. Best as its own project after the Turnpike, reusing corridor.js. | High from the river path and the air, low from the campus.
- Parkway underpass at x 1440 | Road at -1.4 under a ramp deck at 4.9; flat in the game. | FIX A short trench with lid, as for the Turnpike, 100 m of ramp each side. | COST Medium, about 1,500 triangles. | Low: the far east edge.
- Bay State Road and the side streets down to it, x 0 to 1000 | 2.7-3.4 against 4.2-4.6 on the avenue: 1.3 to 1.5 m lower. Granby Street climbs from 3.3 to 4.3, University Road from 4.1 to 6.0. | FIX Not possible without real terrain: every house, step, tree and kerb on both sides stands on the street. Leave flat. | COST Only with terrain. | Low: 1 m over 100 m is hardly noticed.
- Lawn side steps by the chapel and the court steps at (425,-11) | About 11 risers, 1.2-1.8 m, down to the lawn by the chapel; about 2.3 m of steps at the tower court (counted from photographs, medium confidence). In a flat game they lead nowhere or are missing. | FIX A small sunken polygon each (mask, floor, wall, steps), or keep one or two risers as a hint. Sinking the lawn is possible, since hardly anything stands in it. | COST Lawn: medium. Tower court: medium, buildings on three sides need lower walls. | Medium: busy walking routes.
- Alley behind Warren Towers and the way under its west end | Alley floor about 1.5 m below the street at the west end (from photographs and counted steps, medium confidence). | FIX Sunken strip with ramps at both ends and walls. Needs the tower's back walls drawn down to -1.5 in tools/closeup/warren_back.py. | COST Medium: strip about 1,000 triangles, plus a building and collision bake and work on src/cummington-court.js. | Low to medium: one has to walk behind the building.
- St Mary's Street at Photonics, (74,10) to (60,95), and Cummington / Babbitt Street | Climbs 3.6 m to the bridge: 4.6, 6.6, 8.2. Falls again south of it: 7.5 at z 157, 4.7 at z 216, 3.0 at z 413. Babbitt Street: 6.4 to 3.8 to 4.5. | FIX The main design turns this round: the street stays flat and the Turnpike goes 6.4 m down, so the bridge is right against the road below. A true ramp would lift the entrances of Photonics and its neighbours: not possible without terrain. | COST None beyond the main design. | High today, because the bridge has nothing beneath it; low afterwards.
- Steps at (566,219) to (558,217) by the Beacon Street bridge | 16 risers, about 3.0 m, from the mall at 4.5 up to the bridge road at 7.5 or more. In the game both ends are at 0. | FIX Not honest in a flat model. Show the flight as level paving with railings, or 2 or 3 low risers onto a slightly raised landing. A 3 m hump of Beacon Street would lift the junction and its buildings. | COST Small for paving; hump only with terrain. | Low to medium.
- Data-science building, lot H, union service court | Loading lane about 1.2 m lower with a retaining wall, alley under the building dips 1.5 m, lot H falls 2.7 m, union court falls 0.9 m (project notes docs/streets/service.md and the as-built notes). | FIX Loading lane and alley: a small sunken polygon with a ramp, as in the main design. Lot and court: leave flat. | COST Lane: small to medium, about 600 triangles, but the generated building needs lower walls there. | Low: back sides.
- Mountfort, Carlton, Ivy, Euston and Essex Streets south of the Turnpike | Mountfort runs 8.5, 5.4, 7.5, 3.3, 8.0 from x -217 to 460. Carlton 8.1-8.3 down to 4.0 at z 488. Ivy 8.3 to 4.1, Euston 9.1 to 4.6. Up to 5 m of rise and fall. | FIX Not possible without real terrain. The trench wall along Mountfort is the only visible edge and the main design supplies it. | COST Only with terrain. | Low from the campus, medium for somebody walking there.
- Beacon Street and Park Drive over the tram line, (246,520) | Park Drive stands at 8.2 over the tram line, the streets west of it at 3 to 4.9. Flat in the game. The level of the tracks there was not measured. | FIX The tram cut's own technique (src/transit.js mask) could open a second cut under the bridge. Measure the track level first. | COST Medium. | Low: background, far from the campus.
- The hill in the west: avenue west of x -600, Pleasant, Babcock, Naples Road, Gardner, Ashford, Brighton Avenue | The avenue climbs from 5.0 at x -493 to 13.6 at x -893, then falls to 11.1 at x -1456. Babcock 5.7 to 16.5, Egmont 4.8 to 14.8, Pleasant 13.6-16.2, Naples Road up to 20.1. | FIX Cannot be done without giving the whole map real terrain. That touches ground painting, kerbs, tram, traffic, people, every building's foot, collision, water and the robot. | COST Very large: a rebuild of the ground system. Not advised for this complaint. | Medium: the avenue's 2 % climb is felt in reality but hardly missed on screen.
- Station pit at Lansdowne, x 653 to 730, z 262 to 285 | Tracks t54 and t56 lie at 1.9-2.2 while the street bridges at both ends are at 7 to 9. In the game they lie at street level between two covered pieces of the Turnpike. | FIX Either cover them (do not draw them, as for the road beside them), or open a pit with platforms and the mapped stairs. Whether the place is open to the sky today is NOT RESOLVED: the 2021 survey shows it open, the map calls the road a tunnel. | COST Cover: tiny. Pit: medium, about 3,000 triangles close to the busiest budget view. | Medium from the air, low on foot.

# Real kerbs: where the code assumes a flat ground, and how to change it

Branch read: `realism/streets` at 9fd0854. All paths are relative to the repository. Nothing was edited, built or run;
the counts come from small node scripts over `public/data/*.json` that call the repository's own modules
(`(working scripts, not kept)` to `q7.mjs`, `q4.py`).
Source marks: CODE (file:line), DATA (counted from ground.json / roadnet.json), READ (document, link), MAP (OpenStreetMap), ESTIMATE, NOT RESOLVED.

## 1. Answer

**Leave the pavement at y = 0 and lower the carriageway to y = -0.15 m (option B).**

- Everything that stands on the pavement is already right: buildings, sills, stoops, trees, lamps, signals, furniture, benches, props, collision, occlusion, shadows. No bake becomes stale.
- What is on the road is short: road paint, road markings, vehicles and their light pools. Player, walkers and cyclists already ask one function for their height (`groundY`, src/people-places.js:460-469), so they follow by themselves.
- The rendering work (a step that hides and is hidden) is the same for both options, so it does not favour option A.
- Two things must be done with it or it looks worse than today: (a) the reservation must win over the carriageway where the map data lets them overlap, (b) the 12 road crossings of the tracks need a profile, because the paving there stands at +0.10 (src/transit.js:266).

The 0.15 m is right: READ, City of Boston Roadway Design Standards, October 2026, sheet C.1: "6 in reveal typical (9 in at catch basins)", 3 to 9 in with approval.
<https://www.boston.gov/sites/default/files/file/2026/11/Roadway%20Design%20Standards_October2026.pdf> (called RDS below).

### Cost and risk, side by side

| | A: pavement up to +0.15 | B: carriageway down to -0.15 |
|---|---|---|
| Buildings (three tiers, being rebuilt by others) | shift all, or an offset that every reader of y must know | untouched |
| Collision bake, solids, tests | base 0 in src/collision.js:399, 431, 523, 757 and feetY 0 defaults all shift | untouched: `blocks = top > feetY && base < headY` (483) gives the same answer for feet at 0 and at -0.15 |
| Trees, beds, fences | src/ground.js:582, 585; src/trees-landscape.js:458, 494-522, 596-605, 639-644, 708, 717 | only the mall kerb (596) |
| Lamps, signals, furniture | src/citylights.js:497-506; src/signal-hardware.js:125-126, 144-146; src/street-furniture.js:253 | posts that the data puts on the road (section 6) |
| People spots with literal heights | src/people-places.js:597-625, 673, 679, 782 | untouched |
| Occlusion, wall lights, lit windows, culling boxes | all hold world heights | untouched |
| Road paint, markings, vehicles, pools | stay (but the paint order must still be split) | change |
| Files touched (count) | about 25 and the building generator | 11, plus 2 new modules and 1 new test |
| If something is forgotten | it sinks 0.15 m into the pavement, everywhere | it floats 0.15 m over the road, only on the road |

## 2. Every place that assumes y = 0 or a layer height

"B: none" means correct as it is with option B.

### Ground and paint
| Place | Assumption | With B |
|---|---|---|
| src/ground.js:30-36, 69-86 | all layers from 0 to 0.06 m, drawn in painter order without depth; `ROAD_LAYER_STEP` 0.03 | road layers leave this mesh |
| src/ground.js:102-105 | kerbed streets = `SIDEWALK_CLASSES`; `trunk` is missing | must not be the kerb rule (section 6, fault 1) |
| src/ground.js:138-144, 289-291, 424-426 | every triangle is wound up and gets a +y normal | kerb faces and ramps cannot use FlatBuilder or chunkFlat; they need their own builder |
| src/ground.js:498-503 | the sidewalk ribbon runs the full width under the road | none: the opening cuts it |
| src/ground.js:513-519 | carriageway ribbons at `Y.road + lift` | move to a second batch at -0.15 |
| src/ground.js:521-526, 535-539 | rails and raised paths painted over roads of the same or a lower layer | see bridges, section 5 |
| src/ground.js:645, 657 | `depthWrite: false`, renderOrder -10 | same for the pavement part |
| src/ground.js:660-671 | colourless depth plate at y = 0, renderOrder -9, cut 8 x 8 because SwiftShader puts a huge plane up to 0.2 m too high | keep; the second plate at -0.15 must be cut the same way or finer, 0.2 m is more than the kerb |
| src/markings.js:88 | one `Y = 0.08` for all paint | split in road level and pavement level |
| src/markings.js:396, 406, 413, 432, 438, 451, 677 | helpers use that constant | take y from the builder they write to |
| src/markings.js:232-240 | crossing brick, bars, edge lines | road level |
| src/markings.js:245-246 | tactile pads just outside points a and b | on the ramp surface, sloped |
| src/markings.js:169-170 | cycle track "kerb" is a flat granite line | becomes a real kerb top; the face comes from the carriageway edge |
| src/markings.js:348 | tree pits | pavement level |
| src/markings.js:624-649 | Kenmore repaints carriageways over its brick | brick and soldier course to pavement level, carriageways, pavers and crossings to road level |
| src/markings.js:359-364 | one batch, renderOrder -9.5 | two batches |

### Things that move
| Place | Assumption | With B |
|---|---|---|
| src/player.js:231, 477, 588 | collision always with feet at 0 | none |
| src/player.js:571-574, 589, 665 | height from `setGround`, eased at 14 per second | none; a 0.15 m kerb takes about 0.2 s |
| src/player.js:60, 514 | camera never below y = 0.35, absolute | leave it. Lower would let the camera go under 0.3, where src/occlusion.js:338 switches all occlusion off |
| src/people-places.js:465 | inside a platform raster's box it returns the raster, 0 included | must fall through to the road height when the raster says 0 |
| src/people-places.js:468 | `return 0` | `return surfaceY(x, z)` |
| src/people-sim.js:298, 484, 993, 1035, 1137, 1185, 1224, 1446 | y from `groundY`, eased | none |
| src/people-sim.js:183, 276, 379, 614-621, 967, 1029, 1056, 1111, 1222 | "on the kerb" is `roadClear`, the distance to a LANE edge (src/people-places.js:160-173) | use the distance to the kerb (section 4) |
| src/people.js:97, 149, 201, 259, 277, 288, 295 | parked bikes, racks, cyclists, benches, docks, planters, stations from `groundY` | none |
| src/crowd.js:286, src/character.js:1949 | blob shadow 0.03 m above the feet | none on the flat; on a ramp half the disc sinks, tilt it or leave it (ESTIMATE: not seen at 1.65 m) |
| src/traffic.js:233-240 | far vehicles: matrix y written as 0 | add y and pitch |
| src/traffic.js:280-287 | parked cars: x, z, heading only | look the height up once when the strip is filled |
| src/vehicles.js:731-733 | near vehicles: matrix y written as 0 | add y and pitch |
| src/vehicles.js:797 | light pools at y = 0.17 | y = road + 0.17; one more instance value |
| src/traffic.js:206-216 | under a bridge deck vehicles are not drawn | none |
| src/transit.js:1891, src/transit-data.js:380-385 | trains follow `profileY`, 0 on the street | none in the first stage |

### Railway
| Place | Assumption | With B |
|---|---|---|
| src/transit-data.js:122-167 | ballast 0.10, tie 0.13, rail 0.24, platform 0.44, all above a street at 0 | rail head is 0.39 above the road; see section 5 |
| src/transit.js:266, 274-280 | crossing paving at 0.10, shoulders end at 0.03 | needs the approach profile |
| src/transit.js:1296-1298 | ballast shoulders end at 0.03 | toe stays on the reservation at 0 |
| src/transit.js:1480-1489 | platform faces start at 0 | start the back face at -0.17 where the back stands over the road |
| src/transit.js:1360-1385, 1415-1442 | portal parapet and jersey barriers stand on 0 | jersey barriers behind the platform stand on the road side: foot from the surface function |
| src/transit.js:1757-1759, 1775, 1783 | cut mask at y = 0.07, order -8.5; static line -8 | none; the new passes go before -8.5. It is the pattern to copy |

### Light, shade, occlusion
| Place | Assumption | With B |
|---|---|---|
| src/occlusion.js:34-38, 69 | occluder walls go 20 m below the ground because y = 0 writes depth and the rail cut is the only opening | still safe: a ray that dips under 0 inside a road opening meets the road or the far kerb face before it can reach a building |
| src/daynight.js:68-75 | a mesh flatter than 0.35 m never casts | kerbs cast nothing; fine, one shadow texel is 0.13 m (49) |
| src/daynight.js:191 | shadow box centred on y = 0 | none |
| src/ambient-occlusion.js:28 | radius 0.3 m close by | gives the gutter its shade without work, provided the road plate writes depth |
| src/citylights.js:97, 513 | street light pools at 0.12 | acceptable; pools lie across kerb and road, keep them at 0.12 |
| src/citylights.js:497 | bridge lamps lifted 0.03 per layer | none |

### Tools and tests
| Place | Assumption | With B |
|---|---|---|
| src/main.js:253 | `?eye=` is an absolute y | make it surface height + eye; tools/shoot.cjs:45-49 then stays right |
| tools/measure_culling.cjs:158 | camera at y = 1.7 | none |
| tools/test_people.mjs:93-104 | builds places without a surface | pass the surface; add checks |
| tools/test_people.mjs:276-281 | "on the road" by `roadClear` | same function as the simulation |
| tools/test_transit.mjs:75-76, 205-212 | platform heights; triangle count of `buildGround` | keep `stats.triangles` a sum over both batches |
| tools/test_collision.mjs, tools/test_traffic.mjs, tools/test_roadnet.mjs | plan view only | none |
| src/roadnet-debug.js:6 | overlay at 0.32 | none |
| tools/closeup/kit.py:4645-4654, tools/check_closeup.py:37 | an areaway is a kerb and a railing on y = 0; no hole. A foot may sink 0.3 m | none; the opening pass of section 3 would also allow real sunken areas later |

## 3. How to draw a step in a painted world

Simply painting the road lower does not work: without depth the near pavement edge would not hide the gutter behind it.
The rail cut already solves this (src/transit.js:34-37, 1777-1784). Same trick, no polygon cutting:

| Order | Pass | Depth |
|---|---|---|
| -10 | pavement-level ground (all of today's mesh except the lowered carriageways) | off |
| -9.5 | pavement-level markings, granite kerb tops, tree pits, pavement joints | off |
| -9 | plate at y = 0 (exists) | write |
| -8.95 | **opening mask**: carriageway ribbons and ramp footprints at y = 0, writes depth 1.0, AlwaysDepth, no colour | write 1.0 |
| -8.9 | road paint at -0.15, layers in today's order (src/ground.js:492-519) | test, no write |
| -8.85 | road markings | test, no write |
| -8.8 | second plate at -0.15, no colour; fills only the openings | test, write |
| -8.7 | kerb faces, ramps, aprons, raised tables, raised path slabs: real triangles, real normals, front side only | test, write |
| -8.5, -8 | rail cut mask, rail line (exist) | as today |

- Overlapping ribbons are harmless in the mask, so the carriageway stays a union of ribbons.
- Kerb faces are the ribbon edges and end arcs minus what lies inside another carriageway. That is one-dimensional interval cutting per edge; do it once at load or in a bake.
- Amount: 971 road pieces in the classes the code calls kerbed, 1284 with trunk; about 75 km of kerb face without the end arcs (DATA). Faces and tops, ramps and aprons together about 27,000 triangles over the whole map, a few thousand in view with a 300 m far band (ESTIMATE).
- Draw calls: 5 more; 4 if road paint and road markings share one batch (same material settings, src/ground.js:645 and src/markings.js:359). The budget in CLAUDE.md is about 62.
- In the mask `gl_FragDepth` turns early depth rejection off, for one very cheap pass.

## 4. The shared surface height function

New pure module `src/surface.js`: no three.js, no DOM, so node tests and bakes can import it.

```
createSurface({ ground, net, layout }) -> {
  surfaceY(x, z)            // metres: 0 pavement, -0.15 road, between on ramps, aprons, tables
  kerbDist(x, z)            // metres to the nearest kerb line, negative on the road, capped at 4
  slopeAt(x, z, out)        // out.nx, out.nz: optional, for vehicle pitch and ramp normals
  kerbs, ramps, aprons, tables   // the same lists the mesh builder draws, so sight and feet agree
}
```

- **Order of rules, first hit wins:** raised path slab: 0. Reservation strip outside a crossing (track centre + 2.2 m, or the platform's back): 0. Ramp, apron, table or crossing profile: its own slope. Inside a carriageway: -0.15. Else 0. Platforms and chapel steps stay in `groundY`, which calls this last.
- **Cost:** copy the bucket layout of src/people-places.js:109-142 (8 m cells, start and item arrays). Prototype over the 971 pieces: 61,502 cells, 16,042 items, 298 kB, built in 112 ms, about 0.4 microseconds a call. Measured on the overloaded machine, so an upper bound. 1000 calls a frame would be 0.4 ms at worst. Only numbers go in and out; nothing is allocated.
- **A height picture is no option:** the map is 3033 x 1265 m; at 0.1 m that is 380 million cells.
- **Sharp at the kerb.** The function steps from 0 to -0.15; the callers already ease (src/player.js:574, src/people-sim.js:1035).
- **Vehicles:** ask at both axles; y = mean, pitch = difference / wheelbase. Parked cars once.
- **`kerbDist` replaces `roadClear` only where a person's place is judged** (section 2). Traffic gaps keep the lanes. `roadClear` also skips every road that is not on layer 0 (src/people-places.js:117), so on the Commonwealth Avenue bridge people see no road at all.

Where it is made: after `loadRoadnet` (src/main.js:171), before markings, lights, traffic and people (173-176).

## 5. How the parts meet the kerb

**Which roads are lowered.** Every class except `service`, `motorway`, `motorway_link`; layers 0 and up. That includes trunk. Motorways stay at 0 because 29 footbridge crossing points and 6 rail crossing points are painted over them (DATA) and would be cut by their openings.

**Kerb ramps** (READ, RDS sheets R.2 and R.5): slope 7.5 % at most, so 0.152 m needs 2.03 m; side flares 9.5 % at most, 1.6 m along the kerb; ramp 1.83 m wide preferred, 1.22 m least; landing 1.5 m preferred, 1.2 m least; flush with the road; warning panel 0.61 m deep, full ramp width, at the kerb, cast iron, yellow unless brick red is asked for.
DATA: 1148 crossing ends lie over a lowered road; 981 have a kerb within reach; for the class list without trunk, 893 of the 900 with a kerb have at least 1.7 m of pavement behind it. The 167 others end inside another carriageway (islands the map does not draw).
In the model the ribbon is 2.4 m wide (src/ground.js:88-99), so ramp and landing do not both fit; draw the ramp and let the landing run into the plaza or path behind.

**Driveways** (READ, RDS sheet D.1): apron 0.91 m deep, a 25 mm lip at the road, then level sidewalk at least 1.2 m; granite corners of 0.61 m radius; opening 3.0 to 4.3 m wide. The commercial sheet D.2 was not read in detail. DATA: 271 service road ends lie in a lowered street. The service road stays at 0; the apron lies on its last 0.91 m before the kerb line and the kerb face is left out over that width. 9 of 70 parking areas have a corner inside a carriageway (DATA): cut them at the kerb line, same apron.

**Raised crossings** (READ, RDS sheet R.16): level with the sidewalk, 3.05 m wide preferred, 2.4 m least, panel along the kerb, no ramp. The approach slope is on a city traffic detail (A723) that was not found: NOT RESOLVED. MAP: one inside the map, way/1332083785, the cycle crossing at (-905.6, -180.8), `traffic_calming=table`. A second, way/1526641051 at (308.5, 612.8), lies just past the south edge.

**The reservation.** It stays at 0 and gets a kerb face along the carriageway. In the data the carriageway runs under it: 333 of 3790 sampled metres of the ballast toe, and these platform backs:

| Stop | Side | Deepest overlap | Share of the platform |
|---|---|---|---|
| Packard's Corner | inbound (-1) | 2.06 m at (-1436.9, -214.3) | 37 of 37 |
| Babcock | outbound (+1) | 1.03 m at (-986.1, -180.2) | 46 of 69 |
| Babcock | inbound (-1) | 0.68 m at (-1055.3, -178.5) | 18 of 69 |
| Amory | inbound (-1) | 0.68 m at (-629.9, -109.3) | 69 of 69 |
| Amory | outbound (+1) | 0.10 m at (-627.9, -121.7) | 32 of 69 |
| Blandford | inbound (-1) | 0.14 m at (639.9, 97.1) | 26 of 58 |

Side +1 is towards the outbound track (src/transit.js:1249-1253). The strip must be cut out of the opening mask, the road paint and the surface function alike, or the platforms will hang over a hole.

**Tracks across a street** (12 places: x = 568, 315, 203, 76, -167, -283, -681, -886, -906, -1133, -1407, -1425).
Real crossings have the rail head level with the road (general practice, ESTIMATE). The model has paving at 0.10 and rail heads at 0.24. Two steps:
1. With the kerbs: a profile from -0.15 to 0.10 over 4 m on each side of the ballast (6 %), used by cars, cyclists and walkers. A visible hump, but no floating.
2. Later, on its own: lower the line by one number in `profileY` (-0.39 puts the rail head level with the road and the platform 0.20 above it, which is the "8 in above top of rail" the survey reads, refs/survey/b5/11-second-pass-transit-and-street.md:12). Then the cut mask must cover the whole reservation, and every absolute height must follow: src/transit.js:276-277, 771, 1296-1298, 1360-1385, 1454-1462, 1759; src/transit-data.js:610 and the wall tops 614-660. How deep the ballast lies between crossings: NOT RESOLVED.

**Bridges.** Decks are painted flat over the road below (src/traffic.js:206-207). A street on a deck gets the same -0.15 and the same kerbs. DATA: lowered streets of two layers cross at 9 places only: four at the north end of the river bridge, (-300, -500), (-304, -494), (-232, -450), (-233, -442), and five in the far east, (1549, 94), (1553, 103), (1245, 130), (1246, 276), (1245, 90). Both at -0.15 with the layers painted in order is right there.
Special cases: motorway ramps on layer 2 over a lowered street at (1230, -3), (1239, -6), (1248, -9), (1256, -12), and five ramp ends in a lowered street, (1274.1, -19.1), (1304.2, -29.5), (1444.2, -193.7), (1543.7, 208.8), (1202, 7.9). Lower those ways with the street and let them rise to 0 over their last 10 m.
Raised paths over a lowered road (5 crossings in the east, and 79 m of bridge sidewalk, first at (-280.7, -71.2) and (-310.3, -45.2)) become slabs at y = 0 with a kerb face.

**Car parks** stay at 0. **Curb tops** are 0.15 m wide granite (READ, city item 508.1 "granite curb 6 in x 24 in", <https://boston.gov/sites/default/files/file/2025/01/Item%20508.1%20%26%20508.2%20%26%20508.3%20Spec_20241216.docx>, seen as a search result, not opened).

## 6. Faults found on the way

1. **Trunk streets have no sidewalk ribbon** (src/ground.js:102-105). In Boston this class is not a motorway: Commonwealth Avenue itself from about x = -268 to -202, the river bridge, Mountfort, Carlton, Essex, University Road, Park Drive (MAP, all tagged `sidewalk:both=separate`). 5109 m on layer 0.
2. **Posts on the road.** 44 of 235 mast-arm poles and 76 of 324 walk-signal posts stand inside a carriageway (DATA, raw positions; `snapPoles` may move some). Worst near campus: masts (-179.8, -51.8), (-182.5, -51.4), (802.8, 129), (-876.1, -147.1), (325.7, 49.6); posts (-279.3, -72.8), (-289.9, -73.1), (-272.7, -49.6), (840.3, 134.5). Boxes start at y = 0 (src/signal-hardware.js:125-126, 144-146): move them out in tools/bake_roadnet.mjs:2546-2555 or start them at `surfaceY`.
3. **29 trees** stand up to 0.6 m inside a carriageway, near campus (-81.5, -19.8), (-67, -17.5), (-51.4, -14.8).
4. **Buildings over the road:** way/308329579 by 4.3 m at (990.5, 117.9), way/1282655709 by 1.0 m at (-1222.2, -299.2). A 0.15 m slit would open under the wall.
5. **Platforms and ballast over the road:** table above.
6. **Rail heads stand 0.14 m above the crossing paving** (src/transit.js:266 against src/transit-data.js:122-167), and cars, cyclists and walkers cross at y = 0, through the paving.
7. **`groundY` returns 0 anywhere inside a stop's box** (src/people-places.js:465).
8. **`roadClear` measures to the lane, not the kerb, and ignores bridges** (src/people-places.js:117, 160-173).
9. **292 walk edges (851 m) that are not crossings run on the carriageway**, longest 25.8 m from (-1449, -68.3). Harmless for heights.
10. **240 footway ribbons (10.5 km) overlap a carriageway by their width.** Hidden today under the road paint; after the change the opening cuts them. Good, but the visible strip beside the kerb gets narrow there.
11. **The mall kerb is a 0.12 m box on the lawn's edge** (src/trees-landscape.js:596). Next to a real 0.15 m kerb it doubles. Make it a flat top or drop it where the lawn meets the carriageway.
12. **The cycle track's kerb is paint** (src/markings.js:169-170). Along the track the carriageway edge is the kerb: 9 of 1021 track samples lie inside a carriageway (DATA), so the track is already on the right side.

## 7. The change list

New
- `src/surface.js`: section 4.
- `src/streets.js`: mask, second plate, kerb faces and tops, ramps, aprons, tables, path slabs, in ChunkedBatches of 200 m cells with a far band; pass them to `ctx.culling.manage`.
- `tools/test_surface.mjs`, added to `npm test` (package.json:15).

Edit
- `src/ground.js`: 102-105 (class rule, trunk), 492-519 (carriageways into a second builder at -0.15), 639-689 (second batch, orders, stats).
- `src/main.js`: 171-173 (create surface, then streets), 253 (eye above the surface), 281-292 (nothing per frame).
- `src/markings.js`: 88, 141-389 (choose the level per class), 359-364 (two batches), 396-451 and 677-690 (height from the builder), 624-649 (Kenmore split), 245-246 (pads on the ramp), 169-170.
- `src/people-places.js`: 75 (take the surface), 465, 468, 160-173 (offer `kerbDist` beside it).
- `src/people-sim.js`: 183, 276, 379, 614-621, 967, 1029, 1056, 1111, 1222 (judge places by the kerb).
- `src/people.js`: 55 (hand the surface to `buildPlaces`).
- `src/traffic.js`: 104-193 (parked height once), 233-240, 268-270, 286 (y, pitch), 271-277 (pool height).
- `src/vehicles.js`: 731-733 (y, pitch), 780-797 (pool height).
- `src/transit.js`: 274-280 (profile at crossings), 1484-1485 (back face from -0.17), 1415-1442 (jersey foot).
- `src/trees-landscape.js`: 596.
- `src/signal-hardware.js`: 125-126, 144-146 (foot from the surface), or fix the bake.
- `tools/test_people.mjs`: 104, 276-281.

No change: src/collision.js, src/buildings*.js, src/building-*.js, src/occlusion.js, src/culling.js, src/daynight.js, src/ambient-occlusion.js, src/citylights*.js, src/wall-lights.js, src/street-furniture*.js, src/props*.js, src/player.js, src/crowd.js, src/character.js, src/bicycle.js, src/traffic-sim.js, src/obstacles.js, tools/make_building_models.py, tools/closeup/, all bakes.

### Order of work
1. `surface.js` and its test, with nothing drawn differently. Test: 0 at every building outline point, bench, lamp and furniture item; -0.15 on every street lane centre outside crossings of the tracks; no step inside a ramp; no jump above 0.16 m anywhere.
2. Fix the data faults 1 to 5, or they show at once.
3. Split paint and markings, add mask and plates, keep the road at 0. The picture must not change. This proves the pass order alone.
4. Set the road to -0.15, add faces and tops, give vehicles their height.
5. Ramps with panels, aprons, the one table, the crossing profile.
6. Later: the line's level.

Look at after step 4, eye 1.65 m: on the kerb looking at the feet; across a street at 5, 20 and 100 m; the platform backs at Packard's Corner and Amory; the crossings at x = 76 and x = -283; the river bridge sidewalk; a night view with headlights.

## 8. Not resolved

- Approach slope and exact height of the city's raised crossing (detail A723 not found).
- Where kerbs around campus differ from 0.15 m. The map has no kerb tags at all: 0 in the snapshots.
- Depth of the ballast and exact rail level against the road on Commonwealth Avenue.
- Whether the islands where 167 crossing ends stop are cut through or ramped.
- Whether the platforms' overlap comes from too wide carriageways or a too wide platform.
- Final positions of signal posts after `snapPoles` (src/signal-hardware.js:251-264); the counts are for the baked positions.
- Real frame cost of the extra passes; nothing was run.
- Brookline's own kerb and ramp standard for the south side west of St Mary's Street: not looked up.

## 9. Added 26 December 2026: the big levels

The turnpike, its railway and the streets over them have levels of their own, beside the kerbs' 0.15 m. Measured heights, what the
game makes of them and what is not resolved: `refs/survey/street-levels.md`.

- Below the streets: `src/streets/cutting.js` (plan), `cutting-draw.js` (picture and the opening in the ground). `floorY` is the
  roadway, `bedY` the tracks: west of the avenue they part, the road climbs and the tracks stay down in a pit under it.
- Above them: `src/streets/viaduct.js` (plan: legs for `decks.js`), `viaduct-draw.js` (picture).
- A lane of layer `DEEP` follows the cutting's floor and then the viaduct (`laneY` in `decks.js`). `sunkY` is the
  cutting's floor for the player, who can fly down there. `tools/test_levels.mjs` checks slopes, clear heights and that nothing has a step.

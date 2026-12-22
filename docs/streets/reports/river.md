# Crew river: the bridges, the water, the parkway, the river path

Branch `realism/river-bridges`, with crews `core` and `network` merged in. Contact sheet:
`docs/streets/reports/river-sheet.jpg`. All of `npm test` passes, with a new part, `tools/test_river.mjs`.

## The decision everything rests on

The campus stays flat at y = 0. **Bridges really climb over it, and the water really lies below it.**

- `src/streets/decks.js` holds every raised way and answers who stands on which level. A height is asked for
  together with the asker's present height, so the bridge and the path under it can share a point of the map.
- Heights are ESTIMATE. The river bridge climbs to 6.6 m (the study works out about 7.3 m at the stairs), 6 % on
  the south side and about 10 % at the steepest on the Cambridge side, where the map leaves only 77 m.
- The water is 1.05 m down, opened with the same mask trick as the railway's cut.

## What was built

| Faults | What | Source of the facts |
|---|---|---|
| B5 | River bridge: trussed arches, stepped towers, stone-faced side arch, steel below the deck, 1.5 m parapet, lattice railing along the arches, kerb wall with tube rail, green bike lanes, joints, drains, two iron stairs, the mapped lamps. Freight bridge under it, timber boardwalk | READ, LOOK, MAP; sizes ESTIMATE |
| B28 | Charlesgate flyover with its four ramps, and the parkway's own overpass: barriers, girders, columns, undersides | READ steel beams, 1965; the rest ESTIMATE |
| B27 | Muddy River with banks, and parapets on the streets that cross it | MAP; ESTIMATE |
| B43 | Parkway: green picket fence, a green rail for each carriageway in the median, kerbs, edge and lane lines, stone wall x 337 to 720, blank gantry, height frame, low-bridge boards | LOOK, MAP, CITY |
| B43 | Chapel footbridge (stairs) and Silber Way footbridge (stair and folded ramp) | MAP; heights ESTIMATE |
| B44 | Water by day and night, stone and rip-rap banks, mooring rings, three docks, moored boats, a rowing boat that passes with long pauses | banks and docks ESTIMATE |
| B42 | Turnpike barriers, walls, chain-link; parapets where the avenue's walks cross it; real rails and ties | ESTIMATE |
| B14 | Beacon Street: real track, poles, wires, two low platforms with plain shelters, no trains | MAP track; the rest ESTIMATE |
| | Path: grey asphalt, yellow dashes, SLOW and LOOK, worn edges, 25 mapped benches, fountain, map boards. Lawn: noise bank (walkable), chairs, boulder, white arch | MAP, LOOK; bank READ, its height ESTIMATE |

B29 (Packard's Corner) got nothing beyond real rails where the street's own line is not in the way: the wedge is still bare.

## Cost

One batch of structures (plus its shadow pass), one mask, one sheet of water. Mask and water are skipped when no water
is in sight. High preset, with and without this crew's objects, headless:

| View | Draw calls | Triangles, shadow pass included | of these in the camera pass |
|---|---|---|---|
| Kenmore west, 18:00 (the busiest in triangles) | 60 (+2) | 496,900 (+22,600) | 20,200 |
| Bridge junction east, 8:30 (the most calls) | **61 (+4)** | 445,300 (+30,900) | 18,700 |
| Bridge junction north, 8:30 | 54 (+4) | 200,800 (+79,000) | 40,200 |
| On the deck, 13:00 | 39 (+4) | 127,800 (+69,100) | 32,100 |

**Over the brief:** where water is in sight it is 4 more calls, not 3 (5 while the rowing boat is near). No real GPU was measured.

## Checked

- Pictures from the bridge, under it, the path, the parkway's edge and the footbridges, at 13:00 and 21:00, compared with
  the open photographs listed in the code and in the study.
- `tools/test_river.mjs`: no walking line or lane jumps in height; flooding outwards from the path at walking steps reaches
  the deck, both stairs, both footbridges, the boardwalk and Cambridge; nobody can stand on water or under a deck too low.
- The player was driven by key presses over the bridge, both footbridges, under the bridge and along the boardwalk.

## Not done, or not right

1. **Lanes on the bridge.** In life three lanes, two of them northbound; the network has one each way, so the paint has too.
   Riders do not use the green lanes: the network has no bikeway on the bridge.
2. **Harvard Bridge, the river road's overpass in Cambridge, and the turnpike viaduct** stay flat. Back Street meets the
   first at street level 12 m before the parkway, so it cannot climb in time.
3. **The slip roads at Charlesgate that cross the parkway near z -150** are still painted across it.
4. The turnpike is not sunk: it lies level with the avenue behind walls and fences.
5. Lamps are the city model's black ones; in life tall and green with a bent arm. No lamps on the arches.
6. The freight bridge clears the parkway by about 2.7 m, less than in life. No trains use it.
7. The pylons have no arched niche. The south pair stands up to about 4 m south of its place because the boardwalk needs room.
8. Lawn wear, brick paths and the pale lamp posts of BU Beach are not built.

## For other crews

- Ask `places.groundY(x, z, from)` with the height one has now; without `from`, the nearest walking line decides the level.
- Vehicles use `ctx.decks.laneY(x, z, layer, low)`.
- Roads, paths and rails marked `deck: true` are not painted, lowered or kerbed by anyone else.
- Map ways are found by their end points (`src/streets/ways.js`), because a new bake renumbers the lists.
- `network`: the parkway is 7.2 m wide now, and its lane and edge lines are drawn in `src/streets/parkway.js`.

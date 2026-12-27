# Campus maps on the sidewalk: finished

Branch `area-campus-maps`, from `campus-round-six` (7955774).

## What was done
- The real sign is a pair: a waist-high red table with a tilted map and a red pillar 3.3 m tall without one. **9 tables and 8 pillars at 11 places**,
  from the sports centre to Kenmore, all at or near the researched places (`refs/survey/campus-maps.md` has the table and the sources).
- `src/furniture/campus_maps.js`: places, shapes, colours; first in `FURNITURE` (one import, one name in `index.js`). They stop the player through
  `solid`; `src/street-solids.js` needed nothing.
- `tools/make_campus_map.mjs` (offline, a second): our own map from the game's OpenStreetMap data, the avenue level, campus houses red, others grey,
  river, lawns, streets. Writes `src/furniture/campus-map-data.js` (27 faces, seen from afar) and `tools/streets/campus-map-close.mjs`
  (701 faces, only read by the bake). Flat triangles: no texture, no atlas space. Each table has its own "you are here" dot.
- `tools/streets/parts/campus_maps.mjs`: the close part. Words as strokes: CAMPUS MAP, YOU ARE HERE, RIVER; WEST, CENTRAL or EAST CAMPUS on the pillars.
  No university name, seal or real picture; the picture on the pillar and the index are invented.
- Corrected in docs/streets: central.md ("red post" is a fire-alarm box), furniture.md (the pillar has no map; the table was missing). CLAUDE.md: one row.
- `area-lamp-banners` is not on GitHub, so nothing is shared with it. To join: replace `drawMap` in the part by one textured quad on `onFace`.

## Certain and estimated
- Seen in dated photos: the kind, the colours, M1, M5, M6, M8, M9, M10. From one photo, 4 to 6 m uncertain: M2, M3, M7. Only a map point,
  that it is a table is assumed: M4, M11.
- Moved from the researched place, on purpose: M4 1.2 m on to the walk (its point is in the lawn's fence), M5's pillar 3.4 m on to the grass (asphalt of
  the car park), M6 1.9 m east (it stood before the door of 881), M8's table 0.8 m off the low wall. Clearances: 1 m or more from every mapped
  walking line except M11 (0.8 m); 8 m or more from every crossing.
- ESTIMATE: all sizes (+-10 %), where WEST, CENTRAL and EAST change.
- NOT RESOLVED: whether any is lit at night (no night photo; built **unlit**, street lamps do light them), which side of a pillar has the picture, whether the map
  of the south side is turned round (same print everywhere), the slim direction posts (not built), signs farther west or on Bay State Road.

## Tests (each part of `npm test` run by itself, three at a time)
Exit 0: world, cover, sports, loading, steady, facing, surface, land, rooms, river, levels, water, edge, interiors, transit, roadnet, people, traffic, life, meet,
street_records, clear_lanes --check, flow; also `npm run build`.

Exit 1, **and exit 1 on the untouched starting branch too**, so `npm test` as a whole does not pass on either:

| | start | this branch | why |
|---|---|---|---|
| test_collision, test_occlusion | 1, 1 | 1, 1 | `collision-glb-segments.bin` on the start branch is stale. After `npm run collision` here: **0, 0** |
| test_doors | 1 | 1 | the same doors without a free spot before them; also after `npm run collision` |
| robot --check | 1 | 1 | the same "thrown at -755.1, -291.6"; open findings of each kind equal in number. After `npm run collision` still 1, the same place |
| streets:check | 1 | 1 | bus_stops over its budget; whole file 3,287,286 quads of 2,800,000 (start 3,275,541: +0.4 % from this). `campus_maps` itself passes |

Robot `--near x,z,60` at all 11 places (with the fresh collision bake): exit 0 each, no finding within 4 m of a table or pillar.

## Budgets (high, headless, frozen time, standing 5 to 10 m from the sign)
| view | before | after |
|---|---|---|
| Blandford 18:00 | 49 calls, 134,848 | 49 calls, 137,749 |
| 881 18:00 | 58, 126,437 | 58, 128,195 |
| chapel plaza 13:00 | 54, 270,833 | 55, 281,686 |
| Kenmore 18:00, west walk north of the square | 66, 472,160 | 66, 474,895 |

That Kenmore view was over 62 calls and 450,000 triangles before; the pillar adds 2,735. A table is about 2,040 triangles close up, a pillar about 600. No new batch and no texture.

## The merge needs
`npm run streets`, then `npm run build` (bakes the world). If ground, buildings or roads change: `node tools/make_campus_map.mjs` first. `npm run collision` is
due on `campus-round-six` anyway. No file under public/ is committed.

## Not done
Slim direction posts; anything lit; a comparison with the photos themselves by me: I worked from the research notes, not from the pictures.

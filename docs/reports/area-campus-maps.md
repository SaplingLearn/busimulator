# Campus maps on the sidewalk

Status: IN WORK. Plan:

1. `src/furniture/campus_maps.js`: map table, red pillar, the 11 known places (from the research in
   docs/cloud-briefs/notes/campus-maps), first in `FURNITURE`. Collision through `solid`.
2. `tools/make_campus_map.mjs` -> `src/furniture/campus-map-data.js`: our own map from the game's OpenStreetMap data,
   as flat triangles, no texture, with a "you are here" dot for each place.
3. `tools/streets/parts/campus_maps.mjs`: the close part (joints, rim, full map).
4. Look by day and night, near and far; bakes, tests, robot; correct the two wrong rows in docs/streets.

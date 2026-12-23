# Crew `records`: street things where they really stand

Branch `realism/city-records`. Public records now place 2,857 trees, 1,755 lamps, 248 hydrants, 2,592 sign posts,
168 pay machines, 144 bins, 333 benches, 116 bike stands and 19 post boxes. Rules add only what no record covers.

- Data: `public/data/street-records.json` (387 kB), read by `src/street-records.js`, which documents every list.
- Bake: `npm run records` (offline, from `tools/city-snapshot/`); add `-- --refresh [source]` to fetch again.
- Test: `tools/test_street_records.mjs`, part of `npm test`. `--compare docs/streets/reports` rewrites
  `records-compare.md` (by street) and the map picture.

![Map: before and after](records-map.png)

## 1. Sources used

All fetched on 2026-12-22 as `street-records-bake/1.0`, with nothing personal in the requests. "Date" is the publisher's.

| Records | Holder, page | Date | Licence | Used for |
|---|---|---|---|---|
| BPRD Trees (kind, trunk) | City of Boston, data.boston.gov/dataset/bprd-trees | 2026-12-21 | PDDL | trees, empty pits |
| Streetlight Locations (place only) | .../streetlight-locations | 2019 | PDDL | lamps |
| Fire Hydrants | .../fire-hydrants | 2019-01 | PDDL | hydrants |
| Traffic Signals (junctions) | .../traffic-signals | 2024-11-15 | PDDL | which junctions have signals |
| Signs (Cartegraph) | .../signs-cartegraph | 2026-12-20 | PDDL | sign posts, pay machines |
| Big Belly Locations | .../big-belly-locations | about 2014 | PDDL | compacting bins |
| Blue Bike Stations | .../blue-bike-stations | 2026-12-01 | PDDL | list only |
| Parking Meters (old single meters) | .../parking-meters | 2024-05-20 | PDDL | list only: the city is replacing them |
| Pedestrian Ramps; Sidewalk Inventory (material, width, kerb height) | .../pedestrian-ramp-inventory, .../sidewalk-inventory | 2014 | PDDL | lists only |
| Curbs; Catch Basin | bostonopendata-boston.opendata.arcgis.com | 2011; 2015-02 | PDDL (stated on the item) | lists only |
| Contours, 1 ft | .../2011-contours-1ft | 2011-04 | PDDL | land heights, 20 m grid, list only |
| Street Trees; Hydrants | City of Cambridge, data.cambridgema.gov/d/82zb-7qc9, /d/b3it-aidj | 2026-12-16 | PDDL | trees, hydrants |
| OpenStreetMap points, town line of Boston | openstreetmap.org/copyright | live, 2026-12-22 | ODbL | the rest; lamps, hydrants and signals the cities do not list |

PDDL is public domain: it may be shipped and asks for no credit. ODbL needs the credit line and passes on to data made
from it, so `street-records.json` as a whole is under the ODbL, like `ground.json`. The page now names both cities
beside the OpenStreetMap line.

## 2. Found and not used

| Records | Why not |
|---|---|
| Brookline tree inventory (1,731 trees in the map), sidewalks, parking | no licence stated on the data. The largest gap: **the owner could ask the town** |
| Emerald Necklace trees, city crown data | no licence stated (`planting.md`) |
| City asset services `Cartegraph_BTD_readonly`, `Cartegraph_PWD_readonly`: 67 mast arms, 341 signal heads, 251 push buttons, 83 bike racks, 234 flex posts, lamp types, control boxes | readable by anyone, but no licence stated and not on the open data site. They would settle most open signal questions: **ask the city** |
| City boundary | no licence stated; the OpenStreetMap town line is used instead |
| Primary Street Trees Public, 2024 and 2025 ramp and sidewalk layers | no licence stated |
| MassGIS contours, MassDOT roads, transit agency stops | terms not studied: contours are covered by the city, stops by OpenStreetMap |
| Live bike-share feed | own terms, not studied; the city's copy is PDDL |
| Overture Maps | not opened; its street furniture is said to come from OpenStreetMap |
| City roof outlines with ground heights | listed as PDDL, but the service answered "layer not found" |

**Not published by anyone, as far as I found:** manholes and covers, timber poles, trolley poles, lamp type and height
in the licensed list, hydrants and lamps of Brookline as a town list, BU's own path lamps and lawn trees, bench types.

## 3. Cleaning against the map

| Kind | Records | As recorded | Moved (median) | Dropped | Main reasons |
|---|---|---|---|---|---|
| trees | 2,867 | 2,619 | 238 (0.75 m) | 10 | 172 in a road, 33 at a wall, 24 in a cycle track; 9 dropped as doubles |
| lamps | 1,784 | 1,432 | 323 (0.75 m) | 29 | 209 in a road, 44 in a cycle track; 14 dropped in wide roads |
| hydrants | 250 | 191 | 58 (1.0 m) | 1 | 45 in a road |
| sign posts | 2,685 | 2,039 | 554 (0.75 m) | 92 | 363 in a road, 88 in a cycle track; 24 dropped on the tracks |
| bins | 159 | 120 | 24 (1.25 m) | 15 | 12 doubles of two lists |
| benches | 349 | 318 | 16 (0.5 m) | 15 | 12 doubles, 3 in the river |
| bike stands | 120 | 103 | 17 (0.5 m) | 0 | |

Most moves come from our roads being drawn wider than the real ones, not from bad records. No tree, lamp, bin or
hydrant moved more than 5 m in the bake. The game then nudges furniture by up to 2.2 m, clear of its own lamps, signal
poles and walking lines (73 hydrants, 290 sign posts); 1 hydrant and 1 sign post find no room.

## 4. How far off the rules were

Median distance from a real thing to the nearest one drawn before: **lamps 12.2 m, hydrants 37.9 m, trees 11.6 m**
(20.0 m on Commonwealth Avenue, over 85 m on Beacon Street and Brookline Avenue, which had almost no trees). There were
1,286 trees; 2,857 now. By street: [records-compare.md](records-compare.md).

## 5. What the game does with it

- **Trees** (`src/trees-landscape.js`, `src/trees/place.js`): 1,909 have a recorded kind and 1,883 a trunk size. Kind sets
  form, height, crown and leaf colour; there is a new cone form. Kinds and trunks are records. The heights and crowns
  are ESTIMATES. The other 948 come from OpenStreetMap without a kind and keep the old rules.
- **Lamps** (`src/citylights-place.js`): no street lamp by rule inside Boston. 1,060 rule lamps remain in Brookline,
  Cambridge and on campus paths. Arm or post-top is worked out from the place, not recorded.
- **Furniture** (`src/street-furniture-place.js`): recorded first. New shapes: sign post with its real stack of plates
  (flat colours and symbols, no words), bench, compacting bin.
- **Signals** (`tools/bake_roadnet.mjs`): 9 junctions gained signals, 12 with no record within 55 m lost them. Pole places
  are still by rule. `public/data/roadnet.json` is rebaked. The unchanged bake already gave a different file here from the
  committed one, so its diff is larger than this change.
- **Audit items** A10, A16, B2, B33, B34, B36, B40, B41: the test checks every tree, lamp and piece of furniture, by record or
  by rule, against roads, cycle tracks, crossings, walls, trunks and posts, and finds none. The signal posts in A10 belong
  to crew `network`. I did not go back to each spot for a picture.

## 6. Checks and cost

`npm run build` and every suite of `npm test` pass. Ten places before (left) and after (right):
[1](records-photos-01.jpg), [2](records-photos-04.jpg), [3](records-photos-08.jpg). Looking at them found a sign in the cycle track and
one on a platform edge; both are fixed.

Triangles at the high preset, headless: 6,000 to 39,000 more in nine of the ten views, 12,000 fewer at Agganis. The heaviest
measured is the bridge view at 17:30: 440,000 before, **463,000 now, over the 450,000 budget**. Packard's Corner is at 458,000
(450,000 before). Draw calls change by at most 3.

A helper who had not built it took 13 pictures and scored it: shape 1, size and place 1, surface 1, wear **0**, ground 1, night 1,
no repeats 1, speed 2. By the loop's rule (no 0, at most two 1s) the **look of the pieces is not finished**; the places are.
Fixed after that review: plates of two records cutting through each other on one pole, hydrants facing the wrong way, "all way" plates
apart from their STOP sign, sign faces going dark at night. The scores were not taken again. Left open: no wear on anything, and lamp heads
inside tree crowns (the helper estimates 59; for example -71.123307, 42.351876), which needs the crowns cut back in `src/trees-landscape.js`.

## 7. For other crews

- `trees`: `R.trees` has x, z, kind, dbh (cm), pit and room (metres to the nearest wall). `treeAt()` in `src/trees/place.js` is the one place to swap shapes.
- `core`: `R.kerbs`, `R.ramps`, `R.sidewalks` (material, width, kerb height), `R.catchBasins`, `R.land`. They are the real lines and
  do **not** match the drawn, wider roads. The height datum of `R.land` is NOT RESOLVED: use differences only.
- Furniture: `R.docks` (19 stations) is not drawn. The two dock rows in `src/people-places.js` still stand where the old survey had them.
- Hydrants are still all yellow; `poles_signs.md` says black with a yellow bonnet.
- `network`: if roads, tracks or crossings move, run `npm run roadnet`, then `npm run records`.

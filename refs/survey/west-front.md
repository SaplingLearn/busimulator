# West end: the street front from 1030 Commonwealth Avenue to Packard's Corner

Built by `tools/closeup/west_front.py` (one function per building, table `BUILD`). Front row only: fronts to the
street in three tiers, backs plain. Heights are metres above the pavement; photos were for looking only.

## Sources

- Heights and massing: USGS LiDAR MA_CentralEastern_1_2021 (public domain, flown 2021). Outlines: `tools/osm-snapshot`.
- Year, storeys, use: Boston Property Assessment FY2026 (data.boston.gov), Brookline Assessors (1030-1050 lie in Brookline).
- 1035: Boston planning agency project page (six storeys, 55 homes) and the letting agent's RENDERINGS (bostonpads.com).
- 1035's wall is drawn after the agent's front view: a block narrower than the lot, set a step behind a two-bay stone portal.
- Packard Building today: the engineers' award entry, iibec.org/ebec-award-submission/atrium-on-commonwealth (2025): two site
  photographs, one rendering of the avenue front, and the text (new metal panels, windows, balconies, entrance, shop fronts;
  phase 1 done mid-2024, phase 2 in 2025, phase 3 to be let for 2026). Its drawings are behind a login and were not read.
- 1092-1104, 1082-1086 and 1056-1066 by daylight: Wikimedia Commons, "MBTA Green Line Type 9 train at Packards Corner June 2025"
  and "Looking down Commonwealth Avenue inbound (53813070972)" (about 2009).
- 1047: Doerken project profile, 2016. Packard Building: SAH Archipedia MA-01-AB1; Wikipedia Packardscorner.jpg (about 2006).
- The rest: Wikimedia Commons, categories "Packards Corner station", "Packard's Corner", "Babcock Street station";
  subwaynut.com station pages (2011).

## What is built

| Building | OSM | Height | Seen in |
|---|---|---|---|
| 1035, off-white block set back over a taupe stone portal, navy-lined windows | way/408045323 | 20.4 / 5.9, INFERRED | renderings only |
| 1039-1045, brick flats east, one-storey shop west | way/109337434 | 14.6 / 5.3 | 2016-18 |
| 1047, grey panels, lavender metal top storey | way/29680690 | 20.2 | 2016-17 |
| 1055, beige concrete, gridded window over a set-back curved brick wall | way/29927955 | 9.1 / 7.4 | 2017 |
| Packard Building as reclad: pale dressed middle, blue-grey panels with rust-lined bays either side, open terrace storey east and north | relation/65401 | 19.3 / 18.6 / 21.5 / 24.4 | 2025 |
| 1030, 1032, 1034, pale plaster | way/1119478976, -75, -74 | 9.0 / 12.6 / 12.7 | 2018 |
| 1040-1050, brown brick, grey-green top storey | way/29680723 | 13.8 | 2011, 2018 |
| 1056, 1066, canted bays, stepped parapet | way/29586325, way/1051737242 | 17.1 / 17.2 | 2009 |
| 1082, 1086, canted bays, copper cornice, porticoes | way/408045296, way/408045227 | 17.1 / 17.3 | 2009 |
| 1092-1104, curved row of shops, a round and a pointed gable at its east end | way/29788111 | 5.6, gables 7.6 | 2009, 2025, east end only |
| 1110, podium and striped tower | way/29629463, part 1051737243 | 7.3 / 25.9 | 2025 |
| 1114-1124, buff brick flats | way/1051737245, 696017180, 1051737246 to -249 | 11.5 | 2025 |
| 1 Brighton Avenue, two parts | way/29931141, way/408045321 | 5.3 / 6.9 | to 2024 |
| The fork, two buildings | way/408045237, way/408045465 | 8.5 / 5.4 | to 2024 |

The map ends at x = -1469. The fork, 1 Brighton Avenue and 1120-1124 cross or lie past that edge and are a
backdrop. `npm run ground` would move the edge west; it was not run.

Every sign, awning and band is blank. The Packard Building's carved name and clock are left out.

## NOT RESOLVED

1. 1035: the finished look, the exact height, shop or homes on the ground floor.
2. 1092-1104: the units west of the third (more gables there?), and where each shop's awning is today.
3. 1034: front windows and entrance. 1030 and 1032: any change since 2018.
4. 1039-1045: present shop fronts. 1055: the front since 2017 and its west side.
5. 1114-1124: bays, entrances and windows (large trees stand before them); the bays are INFERRED from LiDAR.
6. 1056, 1066, 1082, 1086: ground floors and entrances today.
7. Packard Building: the finished west stretch and Malvern Street (phase 3): drawn like the east stretch, INFERRED; whether its
   scaffolding is down. The final colour of the piers (one site photograph shows them bare). The courtyard walls are drawn plain.
8. Whether the roof billboards at the fork and 1 Brighton Avenue still stand. Left out.
9. The look of all of these at night. Lit shops and scattered lit flats are INFERRED.

## Not built, or still wrong next to this row

- 1027-1033 (way/29588471): only the east 45 % of the front is four storeys (15.1 m); the rest is a shop row of 5.6 m.
- 1028 (way/1119478977): rebuilt since; LiDAR 13.4 m at the front, 16.1 m further back. Its look is NOT RESOLVED.
- 1065 (way/29680682): roof 8.1 m, parapet 8.3 m (the code has 6.6 and 7.8); pale piers with stepped pinnacles in 2011.
- 1090 (way/1051737244), a car-repair shed in the second row, and 1126-1132, past the map edge.

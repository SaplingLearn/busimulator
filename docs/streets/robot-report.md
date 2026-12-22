# What the robot found

Written by `node tools/robot.mjs` (seed 1): 184,658 walks, 29.6 million steps of the game's own player. Do not edit by hand; what is known and accepted goes into `tools/robot/explained.json`.

Every place has a link for the game (`npm run dev`, then add it to the address) and a way to repeat it: `node tools/robot.mjs --replay <walk>`. All places are in `robot-findings.json`, on the plan in `robot-map.png`.

| Kind | Open | Explained | Meaning |
|---|---|---|---|
| Invisible wall | 16 | 2 | the player is stopped and nothing is drawn there |
| Closed recess | 16 | 0 | the player is stopped in front of a drawn recess (a set-back door or window) instead of walking into it |
| Drawn but not solid | 41 | 24 | the player walks through something drawn |
| Step too high | 0 | 92 | one step changes the height by more than 0.20 m |
| Edge to hop down | 2 | 76 | an edge higher than a step: the player can hop down from it, not up onto it |
| Shaking | 1 | 0 | the player jitters on the spot between two things |
| Stuck on a path | 37 | 8 | going along a mapped path, no progress for 3.5 s even when trying both sides |
| Path pinched | 1 | 0 | the path itself is blocked, but there is a way round within 3 m |
| Cut off | 23 | 0 | open ground that no route reaches |

## The thirty worst

| | Kind | What | x, z | How | View |
|---|---|---|---|---|---|
| 1 | Invisible wall | footprint (way/1189253159) | 82.21, 29.08 | static: edge of footprint | [look](?view=street&lng=-71.106475&lat=42.349764&yaw=144&eye=1.7&pitch=-16&hour=13&t=40) |
| 2 | Invisible wall | Stone Science Building (way/1007090941) | 291.24, -22.8 | static: edge of volume | [look](?view=street&lng=-71.103975&lat=42.350207&yaw=-99&eye=1.7&pitch=-32&hour=13&t=40) |
| 3 | Invisible wall | HoJo Dormitory (way/316156067) | 748.91, 67.49 | static: edge of volume | [look](?view=street&lng=-71.098406&lat=42.349395&yaw=-99&eye=1.7&pitch=-32&hour=13&t=40) |
| 4 | Invisible wall | HoJo Dormitory (way/316156067) | 713.72, 61.4 | static: edge of volume | [look](?view=street&lng=-71.098834&lat=42.349450&yaw=-99&eye=1.7&pitch=-32&hour=13&t=40) |
| 5 | Invisible wall | footprint (way/1189253166) | 190.59, 46.69 | static: edge of footprint | [look](?view=street&lng=-71.105155&lat=42.349605&yaw=142&eye=1.7&pitch=-16&hour=13&t=40) |
| 6 | Invisible wall | HoJo Dormitory (way/316156067) | 750.76, 54.03 | static: edge of volume | [look](?view=street&lng=-71.098383&lat=42.349516&yaw=-99&eye=1.7&pitch=-32&hour=13&t=40) |
| 7 | Invisible wall | footprint (way/1284919694) | -866.01, -363.54 | static: edge of footprint | [look](?view=street&lng=-71.118067&lat=42.353246&yaw=-43&eye=1.7&pitch=-16&hour=13&t=40) |
| 8 | Invisible wall | HoJo Dormitory (way/316156067) | 688.65, 59.97 | static: edge of volume | [look](?view=street&lng=-71.099123&lat=42.349446&yaw=-9&eye=1.7&pitch=-32&hour=13&t=40) |
| 9 | Invisible wall | Boston University Fitness & Recreation Center (way/102385045) | -773.46, -165.38 | static: edge of volume | [look](?view=street&lng=-71.116913&lat=42.351473&yaw=-4&eye=1.7&pitch=-32&hour=13&t=40) |
| 10 | Invisible wall | footprint (way/1189253161) | 146.88, 39.86 | static: edge of footprint | [look](?view=street&lng=-71.105687&lat=42.349666&yaw=142&eye=1.7&pitch=-16&hour=13&t=40) |
| 11 | Invisible wall | footprint (way/1284919694) | -866.27, -375.88 | static: edge of footprint | [look](?view=street&lng=-71.118061&lat=42.353383&yaw=-99&eye=1.7&pitch=-32&hour=13&t=40) |
| 12 | Invisible wall | footprint (way/1189253166) | 178.54, 44.75 | static: edge of footprint | [look](?view=street&lng=-71.105287&lat=42.349608&yaw=110&eye=1.7&pitch=-16&hour=13&t=40) |
| 13 | Invisible wall | footprint (way/1284919694) | -860.08, -399.13 | static: edge of footprint | [look](?view=street&lng=-71.117963&lat=42.353604&yaw=170&eye=1.7&pitch=-32&hour=13&t=40) |
| 14 | Invisible wall | Metcalf Science Center (way/29638497) | 611.68, 147.97 | static: edge of volume | [look](?view=street&lng=-71.100090&lat=42.348689&yaw=-129&eye=1.7&pitch=-16&hour=13&t=40) |
| 15 | Invisible wall | HoJo Dormitory (way/316156067) | 691.93, 41.26 | static: edge of volume | [look](?view=street&lng=-71.099077&lat=42.349643&yaw=171&eye=1.7&pitch=-32&hour=13&t=40) |
| 16 | Invisible wall | Fenway Park (relation/18354422) | 913.57, 396.14 | static: edge of volume | [look](?view=street&lng=-71.096389&lat=42.346451&yaw=-161&eye=1.7&pitch=-32&hour=13&t=40) |
| 17 | Drawn but not solid | building-detail (way/256604722) | 591.7, 51.22 | static: drawn piece in open ground | [look](?view=street&lng=-71.100300&lat=42.349525&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 18 | Drawn but not solid | building-detail (way/256604722) | 586.98, 47.92 | static: drawn piece in open ground | [look](?view=street&lng=-71.100357&lat=42.349555&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 19 | Drawn but not solid | building (relation/18354422) | 798.79, 347.78 | line:15,7:22:run, step 215 | [look](?view=street&lng=-71.097780&lat=42.346858&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 20 | Closed recess | footprint (way/1189253159) | 93.2, 29.95 | static: edge of footprint | [look](?view=street&lng=-71.106377&lat=42.349742&yaw=-144&eye=1.7&pitch=-32&hour=13&t=40) |
| 21 | Closed recess | footprint (way/1189253159) | 80.98, 28.01 | static: edge of footprint | [look](?view=street&lng=-71.106527&lat=42.349759&yaw=-141&eye=1.7&pitch=-32&hour=13&t=40) |
| 22 | Drawn but not solid | building (relation/18354422) | 799, 360.07 | line:15,8:24:walk, step 577 | [look](?view=street&lng=-71.097777&lat=42.346747&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 23 | Drawn but not solid | building | 799.32, 375.06 | line:15,7:18:walk, step 41 | [look](?view=street&lng=-71.097773&lat=42.346613&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 24 | Drawn but not solid | building | 814.98, 418.12 | line:16,7:15:walk, step 521 | [look](?view=street&lng=-71.097583&lat=42.346225&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 25 | Drawn but not solid | building | 832.93, 417.74 | line:16,8:27:walk, step 160 | [look](?view=street&lng=-71.097364&lat=42.346229&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 26 | Drawn but not solid | building | 846.99, 417.45 | line:17,7:12:walk, step 532 | [look](?view=street&lng=-71.097193&lat=42.346231&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 27 | Drawn but not solid | building (relation/18354422) | 861.95, 417.13 | line:16,7:21:walk, step 324 | [look](?view=street&lng=-71.097011&lat=42.346234&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 28 | Drawn but not solid | building | 799.69, 393.04 | line:16,7:26:ride, step 116 | [look](?view=street&lng=-71.097769&lat=42.346451&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 29 | Drawn but not solid | building | 800.14, 405.93 | line:15,8:11:ride, step 69 | [look](?view=street&lng=-71.097763&lat=42.346335&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 30 | Drawn but not solid | building | 800.47, 418.06 | line:15,8:22:run, step 60 | [look](?view=street&lng=-71.097759&lat=42.346226&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |

## By building

| OSM id | Name | Places |
|---|---|---|
| way/316156067 | HoJo Dormitory | Invisible wall: 748.91, 67.49; 713.72, 61.4; 750.76, 54.03; 688.65, 59.97; 691.93, 41.26. Drawn but not solid: 736.51, 62.41; 742.79, 63.41; 703.79, 57.17; 729.79, 61.33; 697.51, 56.17 and 9 more. Closed recess: 690.36, 58.78; 692.22, 45.15 |
| way/130209090 | George Sherman Union | Drawn but not solid: -99.6, -62.7; -85.19, -117.58; -91.51, -127.51; -88.69, -127.05; -86.17, -123.44 and 4 more |
| way/1284919694 |  | Invisible wall: -866.01, -363.54; -866.27, -375.88; -860.08, -399.13. Closed recess: -865.67, -364.99; -862.18, -379.98; -859.37, -392.08 |
| way/256604722 | Questrom School of Business | Drawn but not solid: 591.7, 51.22; 586.98, 47.92; 674.05, 70.78; 591.82, 17.94; 597.36, 16.19 and 1 more |
| way/1189253166 |  | Invisible wall: 190.59, 46.69; 178.54, 44.75. Closed recess: 189.75, 45.6; 177.31, 44.01 |
| relation/18354422 | Fenway Park | Invisible wall: 913.57, 396.14. Drawn but not solid: 798.79, 347.78; 799, 360.07; 861.95, 417.13 |
| way/1189253159 |  | Invisible wall: 82.21, 29.08. Closed recess: 93.2, 29.95; 80.98, 28.01 |
| way/1189253161 |  | Invisible wall: 146.88, 39.86. Closed recess: 135.16, 37.56; 148.28, 39.53 |
| way/1007090937 | Marsh Chapel | Closed recess: 84.82, -55.42; 79.33, -85.41; 97.96, -78.78 |
| way/1007090941 | Stone Science Building | Invisible wall: 291.24, -22.8 |
| way/102385045 | Boston University Fitness & Recreation Center | Invisible wall: -773.46, -165.38 |
| way/29638497 | Metcalf Science Center | Invisible wall: 611.68, 147.97 |
| way/485223499 | Education School Tower | Drawn but not solid: 30.32, -142.79 |
| way/1007090938 |  | Closed recess: 118.46, -55.97 |
| way/1007090934 |  | Closed recess: 52.14, -62.18 |

## Invisible wall

The player is stopped and nothing is drawn there.

| | What | x, z | Size | How | View |
|---|---|---|---|---|---|
| 1 | footprint (way/1189253159) | 82.21, 29.08 | 0.86 | static: edge of footprint | [look](?view=street&lng=-71.106475&lat=42.349764&yaw=144&eye=1.7&pitch=-16&hour=13&t=40) |
| 2 | Stone Science Building (way/1007090941) | 291.24, -22.8 | 0.61 | static: edge of volume | [look](?view=street&lng=-71.103975&lat=42.350207&yaw=-99&eye=1.7&pitch=-32&hour=13&t=40) |
| 3 | HoJo Dormitory (way/316156067) | 748.91, 67.49 | 1.5 | static: edge of volume | [look](?view=street&lng=-71.098406&lat=42.349395&yaw=-99&eye=1.7&pitch=-32&hour=13&t=40) |
| 4 | HoJo Dormitory (way/316156067) | 713.72, 61.4 | 1.5 | static: edge of volume | [look](?view=street&lng=-71.098834&lat=42.349450&yaw=-99&eye=1.7&pitch=-32&hour=13&t=40) |
| 5 | footprint (way/1189253166) | 190.59, 46.69 | 0.76 | static: edge of footprint | [look](?view=street&lng=-71.105155&lat=42.349605&yaw=142&eye=1.7&pitch=-16&hour=13&t=40) |
| 6 | HoJo Dormitory (way/316156067) | 750.76, 54.03 | 1.5 | static: edge of volume | [look](?view=street&lng=-71.098383&lat=42.349516&yaw=-99&eye=1.7&pitch=-32&hour=13&t=40) |
| 7 | footprint (way/1284919694) | -866.01, -363.54 | 1.5 | static: edge of footprint | [look](?view=street&lng=-71.118067&lat=42.353246&yaw=-43&eye=1.7&pitch=-16&hour=13&t=40) |
| 8 | HoJo Dormitory (way/316156067) | 688.65, 59.97 | 1.12 | static: edge of volume | [look](?view=street&lng=-71.099123&lat=42.349446&yaw=-9&eye=1.7&pitch=-32&hour=13&t=40) |
| 9 | Boston University Fitness & Recreation Center (way/102385045) | -773.46, -165.38 | 0.58 | static: edge of volume | [look](?view=street&lng=-71.116913&lat=42.351473&yaw=-4&eye=1.7&pitch=-32&hour=13&t=40) |
| 10 | footprint (way/1189253161) | 146.88, 39.86 | 0.55 | static: edge of footprint | [look](?view=street&lng=-71.105687&lat=42.349666&yaw=142&eye=1.7&pitch=-16&hour=13&t=40) |
| 11 | footprint (way/1284919694) | -866.27, -375.88 | 1.5 | static: edge of footprint | [look](?view=street&lng=-71.118061&lat=42.353383&yaw=-99&eye=1.7&pitch=-32&hour=13&t=40) |
| 12 | footprint (way/1189253166) | 178.54, 44.75 | 0.52 | static: edge of footprint | [look](?view=street&lng=-71.105287&lat=42.349608&yaw=110&eye=1.7&pitch=-16&hour=13&t=40) |
| 13 | footprint (way/1284919694) | -860.08, -399.13 | 1.5 | static: edge of footprint | [look](?view=street&lng=-71.117963&lat=42.353604&yaw=170&eye=1.7&pitch=-32&hour=13&t=40) |
| 14 | Metcalf Science Center (way/29638497) | 611.68, 147.97 | 0.59 | static: edge of volume | [look](?view=street&lng=-71.100090&lat=42.348689&yaw=-129&eye=1.7&pitch=-16&hour=13&t=40) |
| 15 | HoJo Dormitory (way/316156067) | 691.93, 41.26 | 0.87 | static: edge of volume | [look](?view=street&lng=-71.099077&lat=42.349643&yaw=171&eye=1.7&pitch=-32&hour=13&t=40) |
| 16 | Fenway Park (relation/18354422) | 913.57, 396.14 | 0.39 | static: edge of volume | [look](?view=street&lng=-71.096389&lat=42.346451&yaw=-161&eye=1.7&pitch=-32&hour=13&t=40) |

## Closed recess

The player is stopped in front of a drawn recess (a set-back door or window) instead of walking into it.

| | What | x, z | Size | How | View |
|---|---|---|---|---|---|
| 1 | footprint (way/1189253159) | 93.2, 29.95 | 1.48 | static: edge of footprint | [look](?view=street&lng=-71.106377&lat=42.349742&yaw=-144&eye=1.7&pitch=-32&hour=13&t=40) |
| 2 | footprint (way/1189253159) | 80.98, 28.01 | 1.31 | static: edge of footprint | [look](?view=street&lng=-71.106527&lat=42.349759&yaw=-141&eye=1.7&pitch=-32&hour=13&t=40) |
| 3 | Marsh Chapel (way/1007090937) | 84.82, -55.42 | 0.7 | static: edge of volume | [look](?view=street&lng=-71.106471&lat=42.350484&yaw=-9&eye=1.7&pitch=-32&hour=13&t=40) |
| 4 | footprint (way/1189253166) | 189.75, 45.6 | 1.4 | static: edge of footprint | [look](?view=street&lng=-71.105204&lat=42.349600&yaw=-137&eye=1.7&pitch=-32&hour=13&t=40) |
| 5 | footprint (way/1189253161) | 135.16, 37.56 | 0.77 | static: edge of footprint | [look](?view=street&lng=-71.105868&lat=42.349673&yaw=-140&eye=1.7&pitch=-32&hour=13&t=40) |
| 6 | footprint (way/1189253161) | 148.28, 39.53 | 0.78 | static: edge of footprint | [look](?view=street&lng=-71.105680&lat=42.349653&yaw=124&eye=1.7&pitch=-32&hour=13&t=40) |
| 7 | HoJo Dormitory (way/316156067) | 690.36, 58.78 | 1.5 | static: edge of volume | [look](?view=street&lng=-71.099080&lat=42.349469&yaw=81&eye=1.7&pitch=-32&hour=13&t=40) |
| 8 | footprint (way/1189253166) | 177.31, 44.01 | 0.81 | static: edge of footprint | [look](?view=street&lng=-71.105355&lat=42.349615&yaw=-140&eye=1.7&pitch=-32&hour=13&t=40) |
| 9 | footprint (way/1284919694) | -865.67, -364.99 | 1.5 | static: edge of footprint | [look](?view=street&lng=-71.118044&lat=42.353252&yaw=-13&eye=1.7&pitch=-16&hour=13&t=40) |
| 10 | HoJo Dormitory (way/316156067) | 692.22, 45.15 | 1.5 | static: edge of volume | [look](?view=street&lng=-71.099057&lat=42.349592&yaw=81&eye=1.7&pitch=-32&hour=13&t=40) |
| 11 | volume (way/1007090938) | 118.46, -55.97 | 0.8 | static: edge of volume | [look](?view=street&lng=-71.106078&lat=42.350505&yaw=-98&eye=1.7&pitch=-32&hour=13&t=40) |
| 12 | volume (way/1007090934) | 52.14, -62.18 | 0.8 | static: edge of volume | [look](?view=street&lng=-71.106846&lat=42.350557&yaw=80&eye=1.7&pitch=-32&hour=13&t=40) |
| 13 | footprint (way/1284919694) | -862.18, -379.98 | 1.5 | static: edge of footprint | [look](?view=street&lng=-71.118001&lat=42.353387&yaw=-13&eye=1.7&pitch=-16&hour=13&t=40) |
| 14 | Marsh Chapel (way/1007090937) | 79.33, -85.41 | 0.79 | static: edge of volume | [look](?view=street&lng=-71.106554&lat=42.350771&yaw=-100&eye=1.7&pitch=-32&hour=13&t=40) |
| 15 | footprint (way/1284919694) | -859.37, -392.08 | 1.5 | static: edge of footprint | [look](?view=street&lng=-71.117967&lat=42.353495&yaw=-13&eye=1.7&pitch=-16&hour=13&t=40) |
| 16 | Marsh Chapel (way/1007090937) | 97.96, -78.78 | 0.96 | static: edge of volume | [look](?view=street&lng=-71.106289&lat=42.350706&yaw=80&eye=1.7&pitch=-32&hour=13&t=40) |

## Drawn but not solid

The player walks through something drawn.

| | What | x, z | Size | How | View |
|---|---|---|---|---|---|
| 1 | building-detail (way/256604722) | 591.7, 51.22 | 4.55 | static: drawn piece in open ground | [look](?view=street&lng=-71.100300&lat=42.349525&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 2 | building-detail (way/256604722) | 586.98, 47.92 | 4.55 | static: drawn piece in open ground | [look](?view=street&lng=-71.100357&lat=42.349555&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 3 | building (relation/18354422) | 798.79, 347.78 | 0.58 | line:15,7:22:run, step 215 | [look](?view=street&lng=-71.097780&lat=42.346858&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 4 | building (relation/18354422) | 799, 360.07 | 0.58 | line:15,8:24:walk, step 577 | [look](?view=street&lng=-71.097777&lat=42.346747&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 5 | building | 799.32, 375.06 | 0.58 | line:15,7:18:walk, step 41 | [look](?view=street&lng=-71.097773&lat=42.346613&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 6 | building | 814.98, 418.12 | 0.58 | line:16,7:15:walk, step 521 | [look](?view=street&lng=-71.097583&lat=42.346225&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 7 | building | 832.93, 417.74 | 0.58 | line:16,8:27:walk, step 160 | [look](?view=street&lng=-71.097364&lat=42.346229&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 8 | building | 846.99, 417.45 | 0.58 | line:17,7:12:walk, step 532 | [look](?view=street&lng=-71.097193&lat=42.346231&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 9 | building (relation/18354422) | 861.95, 417.13 | 0.58 | line:16,7:21:walk, step 324 | [look](?view=street&lng=-71.097011&lat=42.346234&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 10 | building | 799.69, 393.04 | 0.58 | line:16,7:26:ride, step 116 | [look](?view=street&lng=-71.097769&lat=42.346451&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 11 | building | 800.14, 405.93 | 0.71 | line:15,8:11:ride, step 69 | [look](?view=street&lng=-71.097763&lat=42.346335&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 12 | building | 800.47, 418.06 | 0.64 | line:15,8:22:run, step 60 | [look](?view=street&lng=-71.097759&lat=42.346226&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 13 | building | 813.02, 405.14 | 0.73 | line:15,8:26:ride, step 152 | [look](?view=street&lng=-71.097607&lat=42.346342&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 14 | building-detail (way/130209090) | -99.6, -62.7 | 4.01 | static: drawn piece in open ground | [look](?view=street&lng=-71.108712&lat=42.350550&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 15 | building-detail (way/256604722) | 674.05, 70.78 | 4.55 | static: drawn piece in open ground | [look](?view=street&lng=-71.099298&lat=42.349349&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 16 | building-detail (way/316156067) | 736.51, 62.41 | 4.8 | line:14,1:12:walk, step 57 | [look](?view=street&lng=-71.098538&lat=42.349424&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 17 | building-detail (way/130209090) | -85.19, -117.58 | 3.81 | static: drawn piece in open ground | [look](?view=street&lng=-71.108537&lat=42.351043&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 18 | building-detail (way/316156067) | 742.79, 63.41 | 4.8 | line:15,1:7:run, step 147 | [look](?view=street&lng=-71.098461&lat=42.349415&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 19 | building-detail (way/316156067) | 703.79, 57.17 | 4.8 | static: drawn piece in open ground | [look](?view=street&lng=-71.098936&lat=42.349471&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 20 | building-detail (way/316156067) | 729.79, 61.33 | 4.8 | line:14,1:19:run, step 144 | [look](?view=street&lng=-71.098619&lat=42.349434&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 21 | building-detail (way/316156067) | 697.51, 56.17 | 4.8 | static: drawn piece in open ground | [look](?view=street&lng=-71.099012&lat=42.349480&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 22 | building-detail (way/316156067) | 710.51, 58.25 | 4.8 | static: drawn piece in open ground | [look](?view=street&lng=-71.098854&lat=42.349462&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 23 | building-detail (way/316156067) | 718.1, 50.68 | 4.8 | line:13,0:6:walk, step 380 | [look](?view=street&lng=-71.098719&lat=42.349544&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 24 | building-detail (way/316156067) | 737.38, 53.76 | 4.8 | line:15,0:12:walk, step 270 | [look](?view=street&lng=-71.098484&lat=42.349517&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 25 | building-detail (way/316156067) | 731.1, 52.76 | 4.8 | line:14,0:15:walk, step 453 | [look](?view=street&lng=-71.098561&lat=42.349526&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 26 | building-detail (way/316156067) | 724.38, 51.68 | 4.8 | line:14,0:15:walk, step 327 | [look](?view=street&lng=-71.098643&lat=42.349535&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 27 | building-detail (way/316156067) | 711.38, 49.6 | 4.8 | line:14,0:15:walk, step 76 | [look](?view=street&lng=-71.098801&lat=42.349554&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 28 | building-detail (way/316156067) | 705.1, 48.6 | 4.8 | line:14,0:18:walk, step 383 | [look](?view=street&lng=-71.098877&lat=42.349563&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 29 | building-detail (way/316156067) | 698.38, 47.52 | 4.8 | line:14,0:18:walk, step 471 | [look](?view=street&lng=-71.098959&lat=42.349573&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 30 | building-detail (way/316156067) | 744.1, 54.84 | 4.8 | wander:100:mix, step 2042 | [look](?view=street&lng=-71.098403&lat=42.349507&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 31 | building-detail (way/485223499) | 30.32, -142.79 | 1.06 | static: drawn piece in open ground | [look](?view=street&lng=-71.107088&lat=42.351284&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 32 | building-detail (way/130209090) | -91.51, -127.51 | 3.81 | static: drawn piece in open ground | [look](?view=street&lng=-71.108571&lat=42.351147&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 33 | building-detail (way/130209090) | -88.69, -127.05 | 3.81 | static: drawn piece in open ground | [look](?view=street&lng=-71.108537&lat=42.351143&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 34 | building-detail (way/130209090) | -86.17, -123.44 | 3.81 | static: drawn piece in open ground | [look](?view=street&lng=-71.108549&lat=42.351096&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 35 | building-detail (way/130209090) | -111.3, -130.77 | 3.81 | static: drawn piece in open ground | [look](?view=street&lng=-71.108812&lat=42.351176&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 36 | building-detail (way/130209090) | -114.3, -131.26 | 3.81 | static: drawn piece in open ground | [look](?view=street&lng=-71.108848&lat=42.351180&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 37 | building-detail (way/130209090) | -108.47, -130.3 | 3.81 | static: drawn piece in open ground | [look](?view=street&lng=-71.108777&lat=42.351172&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 38 | building-detail (way/256604722) | 591.82, 17.94 | 4.55 | static: drawn piece in open ground | [look](?view=street&lng=-71.100320&lat=42.349811&yaw=-30&eye=1.7&pitch=-16&hour=13&t=40) |
| 39 | building-detail (way/256604722) | 597.36, 16.19 | 4.55 | static: drawn piece in open ground | [look](?view=street&lng=-71.100268&lat=42.349839&yaw=-60&eye=1.7&pitch=-16&hour=13&t=40) |
| 40 | building-detail (way/256604722) | 690.12, 31.17 | 4.55 | static: drawn piece in open ground | [look](?view=street&lng=-71.099102&lat=42.349705&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 41 | building-detail (way/130209090) | -150.32, -117.07 | 3.81 | static: drawn piece in open ground | [look](?view=street&lng=-71.109329&lat=42.351038&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |

## Edge to hop down

An edge higher than a step: the player can hop down from it, not up onto it.

| | What | x, z | Size | How | View |
|---|---|---|---|---|---|
| 1 | step of 0.39 m | 92.13, -55.45 | 0.39 | static: ground height | [look](?view=street&lng=-71.106379&lat=42.350484&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 2 | step of 0.39 m | 76.34, -57.88 | 0.39 | static: ground height | [look](?view=street&lng=-71.106534&lat=42.350505&yaw=60&eye=1.7&pitch=-16&hour=13&t=40) |

## Shaking

The player jitters on the spot between two things.

| | What | x, z | Size | How | View |
|---|---|---|---|---|---|
| 1 | way/1189253166 | 191.41, 51.12 | 0.31 | line:3,1:19:run, step 90 | [look](?view=street&lng=-71.105155&lat=42.349532&yaw=56&eye=1.7&pitch=-32&hour=13&t=40) |

## Stuck on a path

Going along a mapped path, no progress for 3.5 s even when trying both sides.

| | What | x, z | Size | How | View |
|---|---|---|---|---|---|
| 1 | station | 45.26, -4.65 | 1.49 | edge:6114:b:run, step 272 | [look](?view=street&lng=-71.106938&lat=42.350053&yaw=144&eye=1.7&pitch=-32&hour=13&t=40) |
| 2 | station | 43.1, -4.44 | 1.49 | edge:6114:b:walk, step 368 | [look](?view=street&lng=-71.106975&lat=42.350054&yaw=178&eye=1.7&pitch=-32&hour=13&t=40) |
| 3 | station | 248.63, 29.04 | 1.21 | edge:8531:a:run, step 489 | [look](?view=street&lng=-71.104475&lat=42.349753&yaw=-179&eye=1.7&pitch=-32&hour=13&t=40) |
| 4 | open ground | 5.37, -12.87 | 1.05 | edge:6110:b:run, step 515 | [look](?view=street&lng=-71.107440&lat=42.350102&yaw=-17&eye=1.7&pitch=-32&hour=13&t=40) |
| 5 | open ground | 27.16, -9.42 | 1.47 | edge:6110:a:run, step 388 | [look](?view=street&lng=-71.107162&lat=42.350071&yaw=23&eye=1.7&pitch=-32&hour=13&t=40) |
| 6 | trolley pole | -650.19, -120.91 | 0.88 | edge:6093:a:run, step 283 | [look](?view=street&lng=-71.115418&lat=42.351074&yaw=-17&eye=1.7&pitch=-32&hour=13&t=40) |
| 7 | reservation fence | -154.59, -42.81 | 2.59 | edge:9089:a:ride, step 317 | [look](?view=street&lng=-71.109385&lat=42.350371&yaw=-11&eye=1.7&pitch=-32&hour=13&t=40) |
| 8 | reservation fence | -666.3, -126.11 | 17.13 | edge:6093:a:ride, step 271 | [look](?view=street&lng=-71.115627&lat=42.351136&yaw=-99&eye=1.7&pitch=-32&hour=13&t=40) |
| 9 | parked car | 1538.22, 108.06 | 1.16 | edge:8022:b:walk, step 290 | [look](?view=street&lng=-71.088800&lat=42.349024&yaw=-72&eye=1.7&pitch=-32&hour=13&t=40) |
| 10 | open ground | 1539.6, 104.04 | 1.31 | edge:596:a:run, step 310 | [look](?view=street&lng=-71.088769&lat=42.349078&yaw=-168&eye=1.7&pitch=-32&hour=13&t=40) |
| 11 | glb | 920.16, 155.2 | 2.04 | edge:7788:a:ride, step 278 | [look](?view=street&lng=-71.096322&lat=42.348605&yaw=-93&eye=1.7&pitch=-32&hour=13&t=40) |
| 12 | signal pole | -305.67, -87.75 | 13.24 | edge:7604:a:ride, step 309 | [look](?view=street&lng=-71.111239&lat=42.350791&yaw=-98&eye=1.7&pitch=-32&hour=13&t=40) |
| 13 | parked car | -1018.72, -71.18 | 0.53 | edge:5371:b:walk, step 362 | [look](?view=street&lng=-71.119894&lat=42.350626&yaw=9&eye=1.7&pitch=-32&hour=13&t=40) |
| 14 | parked car | -1217.46, 34.52 | 0.62 | edge:5724:a:walk, step 328 | [look](?view=street&lng=-71.122318&lat=42.349704&yaw=-171&eye=1.7&pitch=-32&hour=13&t=40) |
| 15 | sign post | -1234.04, -177.97 | 0.63 | edge:5643:b:run, step 326 | [look](?view=street&lng=-71.122536&lat=42.351600&yaw=-87&eye=1.7&pitch=-32&hour=13&t=40) |
| 16 | parked car | 1036.01, 171.96 | 0.52 | edge:7356:a:walk, step 304 | [look](?view=street&lng=-71.094884&lat=42.348423&yaw=13&eye=1.7&pitch=-16&hour=13&t=40) |
| 17 | open ground | -473.42, 35.19 | 0.7 | edge:4650:b:run, step 263 | [look](?view=street&lng=-71.113266&lat=42.349670&yaw=-16&eye=1.7&pitch=-32&hour=13&t=40) |
| 18 | lamp | -1344.14, 133.92 | 0.71 | edge:5781:a:run, step 306 | [look](?view=street&lng=-71.123861&lat=42.348782&yaw=-14&eye=1.7&pitch=-32&hour=13&t=40) |
| 19 | open ground | -1083.86, 454.94 | 0.55 | edge:5503:b:walk, step 345 | [look](?view=street&lng=-71.120672&lat=42.345901&yaw=60&eye=1.7&pitch=-32&hour=13&t=40) |
| 20 | parked car | -979.09, 7.91 | 0.69 | edge:5398:b:walk, step 350 | [look](?view=street&lng=-71.119403&lat=42.349941&yaw=146&eye=1.7&pitch=-32&hour=13&t=40) |
| 21 | open ground | -969.02, -61.62 | 0.62 | edge:5367:a:run, step 268 | [look](?view=street&lng=-71.119299&lat=42.350541&yaw=-23&eye=1.7&pitch=-32&hour=13&t=40) |
| 22 | parked car | -962.68, 13.05 | 2.13 | edge:5396:a:run, step 307 | [look](?view=street&lng=-71.119228&lat=42.349872&yaw=-42&eye=1.7&pitch=-32&hour=13&t=40) |
| 23 | water | 1272.33, 270.06 | 20.27 | edge:8786:a:ride, step 325 | [look](?view=street&lng=-71.092037&lat=42.347571&yaw=-90&eye=1.7&pitch=-32&hour=13&t=40) |
| 24 | signal pole | 1310.34, -44.82 | 13.32 | edge:1555:a:ride, step 233 | [look](?view=street&lng=-71.091554&lat=42.350389&yaw=4&eye=1.7&pitch=-32&hour=13&t=40) |
| 25 | parked car | -987.29, -66.05 | 0.5 | edge:5369:b:walk, step 604 | [look](?view=street&lng=-71.119532&lat=42.350589&yaw=-71&eye=1.7&pitch=-32&hour=13&t=40) |
| 26 | glb | 1177.96, 26.63 | 16.75 | edge:783:a:ride, step 313 | [look](?view=street&lng=-71.093184&lat=42.349756&yaw=-70&eye=1.7&pitch=-32&hour=13&t=40) |
| 27 | parked car | -573.98, 16.09 | 1.7 | edge:4638:b:ride, step 309 | [look](?view=street&lng=-71.114503&lat=42.349860&yaw=-109&eye=1.7&pitch=-32&hour=13&t=40) |
| 28 | open ground | -985.95, -64.41 | 0.53 | edge:5369:b:run, step 320 | [look](?view=street&lng=-71.119494&lat=42.350565&yaw=10&eye=1.7&pitch=-32&hour=13&t=40) |
| 29 | open ground | -1085.94, 456.63 | 0.6 | edge:5503:b:run, step 270 | [look](?view=street&lng=-71.120723&lat=42.345880&yaw=-27&eye=1.7&pitch=-32&hour=13&t=40) |
| 30 | lamp | 1034.8, 174.96 | 1.64 | edge:7357:b:run, step 200 | [look](?view=street&lng=-71.094912&lat=42.348412&yaw=-13&eye=1.7&pitch=-32&hour=13&t=40) |
| 31 | open ground | -961.04, 14.7 | 1.97 | edge:5396:a:walk, step 417 | [look](?view=street&lng=-71.119194&lat=42.349853&yaw=1&eye=1.7&pitch=-32&hour=13&t=40) |
| 32 | lamp | -883.65, 114.77 | 4.03 | edge:5127:b:ride, step 314 | [look](?view=street&lng=-71.118251&lat=42.348954&yaw=7&eye=1.7&pitch=-32&hour=13&t=40) |
| 33 | glb | -11.79, -149.16 | 4.16 | edge:1945:a:ride, step 322 | [look](?view=street&lng=-71.107624&lat=42.351339&yaw=81&eye=1.7&pitch=-32&hour=13&t=40) |
| 34 | lamp | -1405.46, 160.98 | 20.86 | edge:5970:a:ride, step 268 | [look](?view=street&lng=-71.124585&lat=42.348547&yaw=68&eye=1.7&pitch=-32&hour=13&t=40) |
| 35 | parked car | -690.45, 265.36 | 2.28 | edge:8754:a:ride, step 351 | [look](?view=street&lng=-71.115918&lat=42.347622&yaw=-126&eye=1.7&pitch=-32&hour=13&t=40) |
| 36 | parked car | -1297.44, -461.2 | 2.39 | edge:8547:a:ride, step 359 | [look](?view=street&lng=-71.123273&lat=42.354139&yaw=52&eye=1.7&pitch=-32&hour=13&t=40) |
| 37 | glb | 1163.65, 31.68 | 13.37 | edge:782:a:ride, step 550 | [look](?view=street&lng=-71.093358&lat=42.349710&yaw=-70&eye=1.7&pitch=-32&hour=13&t=40) |

## Path pinched

The path itself is blocked, but there is a way round within 3 m.

| | What | x, z | Size | How | View |
|---|---|---|---|---|---|
| 1 | parked car | 1540.64, 108.34 | 11.8 | static: walk edge 8022 (path), stopped 1.0 m along 11.8 | [look](?view=street&lng=-71.088759&lat=42.349039&yaw=-160&eye=1.7&pitch=-32&hour=13&t=40) |

## Cut off

Open ground that no route reaches.

| | What | x, z | Size | How | View |
|---|---|---|---|---|---|
| 1 | glb | 651.88, 68.13 | 11.06 | static: open ground no route reaches | [look](?view=street&lng=-71.099567&lat=42.349373&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 2 | glb | 612.38, 61.38 | 14.19 | static: open ground no route reaches | [look](?view=street&lng=-71.100048&lat=42.349434&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 3 | Agganis Arena (way/102384832) | -856.88, -178.88 | 110.81 | static: open ground no route reaches | [look](?view=street&lng=-71.117927&lat=42.351594&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 4 | way/1189253160 | 94.38, 47.13 | 43.31 | static: open ground no route reaches | [look](?view=street&lng=-71.106352&lat=42.349562&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 5 | station | 698.38, 100.13 | 750.75 | static: open ground no route reaches | [look](?view=street&lng=-71.099002&lat=42.349085&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 6 | way/1189253160 | 131.38, 53.38 | 51.69 | static: open ground no route reaches | [look](?view=street&lng=-71.105901&lat=42.349506&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 7 | railing | 218.88, 242.88 | 7.06 | static: open ground no route reaches | [look](?view=street&lng=-71.104837&lat=42.347801&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 8 | glb | 305.63, -84.13 | 10.19 | static: open ground no route reaches | [look](?view=street&lng=-71.103781&lat=42.350742&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 9 | railing | 332.88, 240.13 | 9.75 | static: open ground no route reaches | [look](?view=street&lng=-71.103407&lat=42.347840&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 10 | glb | 310.13, -83.63 | 19.06 | static: open ground no route reaches | [look](?view=street&lng=-71.103726&lat=42.350738&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 11 | railing | 729.38, -33.38 | 8.5 | static: open ground no route reaches | [look](?view=street&lng=-71.098624&lat=42.350286&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 12 | railing | 535.63, -53.13 | 6.94 | static: open ground no route reaches | [look](?view=street&lng=-71.100982&lat=42.350463&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 13 | relation/9679646 | 1145.13, -9.63 | 7.75 | static: open ground no route reaches | [look](?view=street&lng=-71.093565&lat=42.350072&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 14 | railing | 383.13, -47.88 | 6.69 | static: open ground no route reaches | [look](?view=street&lng=-71.102795&lat=42.350431&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 15 | railing | 855.63, 6.13 | 6.75 | static: open ground no route reaches | [look](?view=street&lng=-71.097046&lat=42.349945&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 16 | railing | 558.38, -24.38 | 7.06 | static: open ground no route reaches | [look](?view=street&lng=-71.100663&lat=42.350219&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 17 | relation/9679558 | 984.63, 18.63 | 7 | static: open ground no route reaches | [look](?view=street&lng=-71.095476&lat=42.349833&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 18 | railing | 154.38, 306.63 | 8.06 | static: open ground no route reaches | [look](?view=street&lng=-71.105621&lat=42.347228&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 19 | glb | 305.88, -47.63 | 10.88 | static: open ground no route reaches | [look](?view=street&lng=-71.103778&lat=42.350414&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 20 | relation/11268507 | 282.13, -57.38 | 12.94 | static: open ground no route reaches | [look](?view=street&lng=-71.104067&lat=42.350502&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 21 | way/1189420784 | 54.63, 343.13 | 18.13 | static: open ground no route reaches | [look](?view=street&lng=-71.106857&lat=42.346887&yaw=-30&eye=1.7&pitch=-16&hour=13&t=40) |
| 22 | glb | 789.88, 391.88 | 30.69 | static: open ground no route reaches | [look](?view=street&lng=-71.097888&lat=42.346461&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 23 | glb | 827.63, 427.88 | 30.19 | static: open ground no route reaches | [look](?view=street&lng=-71.097429&lat=42.346138&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |

## Explained

| Kind | Where | Why it is all right |
|---|---|---|
| Invisible wall | 646.11, 93.93; 646.59, 90.95 | the tracks go down 6 m into the tunnel here and the player's ground does not follow them; stopped at the top of the ramp instead of walking on air (src/street-solids.js) |
| Drawn but not solid | -1031.99, -175.18; -1030.39, -186.88; -1028.42, -174.55; -1009.81, -183.52 and 20 more | a name board at head height, a hand's breadth in front of the fence that stops the player |
| Step too high | -1456.05, -197.38; -1446.05, -207.38; -1464.05, -198.88; -1461.05, -201.88 and 88 more | the kerb of a platform: 0.22 m is the height the survey gives for the low platforms, and the sides of the higher platforms' ramps pass through 0.20 to 0.25 m; the player's limit is 0.25 m (STEP_UP in src/player.js) |
| Stuck on a path | 42.12, -2.33; 41.92, -0.32; 24.04, -12.28; 24.64, -6.97 and 4 more | a mapped path that runs along or across a platform and its fence; the platform itself is reached by its ramp |
| Edge to hop down | -1044.88, -186.86; 246.13, 30.38; 251.13, 24.38; -1049.88, -180.86 and 72 more | the edge of a 0.44 m platform: one can hop down to the track but not climb up; the way up is the ramp, which the robot walks (platform:<n>) |

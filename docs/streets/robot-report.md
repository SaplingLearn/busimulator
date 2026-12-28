# What the robot found

Written by `node tools/robot.mjs` (seed 1): 827 walks, 0.1 million steps of the game's own player. Do not edit by hand; what is known and accepted goes into `tools/robot/explained.json`.

Every place has a link for the game (`npm run dev`, then add it to the address) and a way to repeat it: `node tools/robot.mjs --replay <walk>`. All places are in `robot-findings.json`, on the plan in `robot-map.png`.

| Kind | Open | Explained | Meaning |
|---|---|---|---|
| Invisible wall | 5 | 19 | the player is stopped and nothing is drawn there |
| Closed recess | 11 | 22 | the player is stopped in front of a drawn recess (a set-back door or window) instead of walking into it |
| Drawn but not solid | 9 | 42 | the player walks through something drawn |
| Step too high | 0 | 4 | one step changes the height by more than 0.20 m |
| Edge to hop down | 3 | 4 | an edge higher than a step: the player can hop down from it, not up onto it |
| Crossing without a ramp | 1 | 0 | a kerb is left on the line people walk |

## The thirty worst

| | Kind | What | x, z | How | View |
|---|---|---|---|---|---|
| 1 | Invisible wall | Marsh Chapel (way/1007090937) | 50.45, -35.3 | static: edge of volume | [look](?view=street&lng=-71.106906&lat=42.350318&yaw=-90&eye=1.7&pitch=-32&hour=13&t=40) |
| 2 | Invisible wall | station | 41.99, -2.34 | static: edge of street-solid | [look](?view=street&lng=-71.106992&lat=42.350007&yaw=-10&eye=1.7&pitch=-32&hour=13&t=40) |
| 3 | Invisible wall | Marsh Chapel (way/1007090937) | 106.76, -26.36 | static: edge of volume | [look](?view=street&lng=-71.106220&lat=42.350237&yaw=-90&eye=1.7&pitch=-32&hour=13&t=40) |
| 4 | Invisible wall | Metcalf Science Center (way/29638497) | 611.68, 147.97 | static: edge of volume | [look](?view=street&lng=-71.100090&lat=42.348689&yaw=-129&eye=1.7&pitch=-16&hour=13&t=40) |
| 5 | Invisible wall | George Sherman Union (way/130209090) | -147.31, -135.41 | static: edge of volume | [look](?view=street&lng=-71.109296&lat=42.351204&yaw=-9&eye=1.7&pitch=-32&hour=13&t=40) |
| 6 | Drawn but not solid | tree limb | 1067.56, 103.8 | static: drawn piece in open ground | [look](?view=street&lng=-71.094509&lat=42.349052&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 7 | Closed recess | station | 42.11, -3.05 | static: edge of street-solid | [look](?view=street&lng=-71.106984&lat=42.350042&yaw=170&eye=1.7&pitch=-32&hour=13&t=40) |
| 8 | Closed recess | Marsh Chapel (way/1007090937) | 50.45, -34.77 | static: edge of volume | [look](?view=street&lng=-71.106906&lat=42.350313&yaw=-90&eye=1.7&pitch=-32&hour=13&t=40) |
| 9 | Drawn but not solid | building-detail | -500.17, -70.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.113586&lat=42.350618&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 10 | Drawn but not solid | building-detail | -510.76, -66.89 | static: drawn piece in open ground | [look](?view=street&lng=-71.113715&lat=42.350587&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 11 | Drawn but not solid | building-detail | -502.05, -70.14 | static: drawn piece in open ground | [look](?view=street&lng=-71.113609&lat=42.350616&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 12 | Crossing without a ramp | kerb of 6.00 m | 1463.2, 267.73 | static: crossing 708 | [look](?view=street&lng=-71.089691&lat=42.347606&yaw=170&eye=1.7&pitch=-32&hour=13&t=40) |
| 13 | Drawn but not solid | building-detail | -503.71, -70.96 | static: drawn piece in open ground | [look](?view=street&lng=-71.113630&lat=42.350624&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 14 | Drawn but not solid | building-detail | -499.17, -64.71 | static: drawn piece in open ground | [look](?view=street&lng=-71.113574&lat=42.350568&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 15 | Closed recess | Marsh Chapel (way/1007090937) | 106.76, -25.83 | static: edge of volume | [look](?view=street&lng=-71.106220&lat=42.350232&yaw=-90&eye=1.7&pitch=-32&hour=13&t=40) |
| 16 | Closed recess | George Sherman Union (way/130209090) | -150.02, -70.35 | static: edge of volume | [look](?view=street&lng=-71.109329&lat=42.350618&yaw=-9&eye=1.7&pitch=-32&hour=13&t=40) |
| 17 | Drawn but not solid | building-detail | -511.1, -61.41 | static: drawn piece in open ground | [look](?view=street&lng=-71.113719&lat=42.350538&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 18 | Drawn but not solid | building-detail | -511.49, -63.62 | static: drawn piece in open ground | [look](?view=street&lng=-71.113724&lat=42.350558&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 19 | Closed recess | George Sherman Union (way/130209090) | -135.71, -68 | static: edge of volume | [look](?view=street&lng=-71.109155&lat=42.350597&yaw=-9&eye=1.7&pitch=-32&hour=13&t=40) |
| 20 | Drawn but not solid | building-detail | 777.14, 70.76 | static: drawn piece in open ground | [look](?view=street&lng=-71.098043&lat=42.349349&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 21 | Closed recess | Whoop (way/1188211556) | 912.35, 96.83 | static: edge of volume | [look](?view=street&lng=-71.096380&lat=42.349135&yaw=112&eye=1.7&pitch=-32&hour=13&t=40) |
| 22 | Closed recess | glb | -676.26, -282.57 | static: edge of glb | [look](?view=street&lng=-71.115733&lat=42.352527&yaw=-11&eye=1.7&pitch=-32&hour=13&t=40) |
| 23 | Closed recess | Boston Hotel Buckminster (way/286531247) | 833.46, 157.09 | static: edge of volume | [look](?view=street&lng=-71.097345&lat=42.348598&yaw=140&eye=1.7&pitch=-32&hour=13&t=40) |
| 24 | Closed recess | George Sherman Union (way/130209090) | -108.57, -63.56 | static: edge of volume | [look](?view=street&lng=-71.108824&lat=42.350557&yaw=-9&eye=1.7&pitch=-32&hour=13&t=40) |
| 25 | Closed recess | volume (way/485216313) | 964.67, 81.68 | static: edge of volume | [look](?view=street&lng=-71.095754&lat=42.349252&yaw=21&eye=1.7&pitch=-32&hour=13&t=40) |
| 26 | Closed recess | George Sherman Union (way/130209090) | -122.88, -65.9 | static: edge of volume | [look](?view=street&lng=-71.108998&lat=42.350578&yaw=-9&eye=1.7&pitch=-32&hour=13&t=40) |
| 27 | Edge to hop down | step of 0.35 m | 285.13, -0.86 | static: ground height | [look](?view=street&lng=-71.104030&lat=42.349993&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 28 | Edge to hop down | step of 0.35 m | -208.51, 132.13 | static: ground height | [look](?view=street&lng=-71.110018&lat=42.348812&yaw=90&eye=1.7&pitch=-32&hour=13&t=40) |
| 29 | Edge to hop down | step of 0.34 m | -99.28, 148.63 | static: ground height | [look](?view=street&lng=-71.108689&lat=42.348663&yaw=90&eye=1.7&pitch=-32&hour=13&t=40) |

## By building

| OSM id | Name | Places |
|---|---|---|
| way/1007090937 | Marsh Chapel | Invisible wall: 50.45, -35.3; 106.76, -26.36. Closed recess: 50.45, -34.77; 106.76, -25.83 |
| way/130209090 | George Sherman Union | Invisible wall: -147.31, -135.41. Closed recess: -150.02, -70.35; -135.71, -68; -108.57, -63.56; -122.88, -65.9 |
| way/29638497 | Metcalf Science Center | Invisible wall: 611.68, 147.97 |
| way/1188211556 | Whoop | Closed recess: 912.35, 96.83 |
| way/286531247 | Boston Hotel Buckminster | Closed recess: 833.46, 157.09 |
| way/485216313 |  | Closed recess: 964.67, 81.68 |

## Invisible wall

The player is stopped and nothing is drawn there.

| | What | x, z | Size | How | View |
|---|---|---|---|---|---|
| 1 | Marsh Chapel (way/1007090937) | 50.45, -35.3 | 1.14 | static: edge of volume | [look](?view=street&lng=-71.106906&lat=42.350318&yaw=-90&eye=1.7&pitch=-32&hour=13&t=40) |
| 2 | station | 41.99, -2.34 | 0.65 | static: edge of street-solid | [look](?view=street&lng=-71.106992&lat=42.350007&yaw=-10&eye=1.7&pitch=-32&hour=13&t=40) |
| 3 | Marsh Chapel (way/1007090937) | 106.76, -26.36 | 1.15 | static: edge of volume | [look](?view=street&lng=-71.106220&lat=42.350237&yaw=-90&eye=1.7&pitch=-32&hour=13&t=40) |
| 4 | Metcalf Science Center (way/29638497) | 611.68, 147.97 | 0.59 | static: edge of volume | [look](?view=street&lng=-71.100090&lat=42.348689&yaw=-129&eye=1.7&pitch=-16&hour=13&t=40) |
| 5 | George Sherman Union (way/130209090) | -147.31, -135.41 | 0.85 | static: edge of volume | [look](?view=street&lng=-71.109296&lat=42.351204&yaw=-9&eye=1.7&pitch=-32&hour=13&t=40) |

## Closed recess

The player is stopped in front of a drawn recess (a set-back door or window) instead of walking into it.

| | What | x, z | Size | How | View |
|---|---|---|---|---|---|
| 1 | station | 42.11, -3.05 | 0.65 | static: edge of street-solid | [look](?view=street&lng=-71.106984&lat=42.350042&yaw=170&eye=1.7&pitch=-32&hour=13&t=40) |
| 2 | Marsh Chapel (way/1007090937) | 50.45, -34.77 | 1.02 | static: edge of volume | [look](?view=street&lng=-71.106906&lat=42.350313&yaw=-90&eye=1.7&pitch=-32&hour=13&t=40) |
| 3 | Marsh Chapel (way/1007090937) | 106.76, -25.83 | 1.14 | static: edge of volume | [look](?view=street&lng=-71.106220&lat=42.350232&yaw=-90&eye=1.7&pitch=-32&hour=13&t=40) |
| 4 | George Sherman Union (way/130209090) | -150.02, -70.35 | 0.7 | static: edge of volume | [look](?view=street&lng=-71.109329&lat=42.350618&yaw=-9&eye=1.7&pitch=-32&hour=13&t=40) |
| 5 | George Sherman Union (way/130209090) | -135.71, -68 | 0.69 | static: edge of volume | [look](?view=street&lng=-71.109155&lat=42.350597&yaw=-9&eye=1.7&pitch=-32&hour=13&t=40) |
| 6 | Whoop (way/1188211556) | 912.35, 96.83 | 0.75 | static: edge of volume | [look](?view=street&lng=-71.096380&lat=42.349135&yaw=112&eye=1.7&pitch=-32&hour=13&t=40) |
| 7 | glb | -676.26, -282.57 | 1 | static: edge of glb | [look](?view=street&lng=-71.115733&lat=42.352527&yaw=-11&eye=1.7&pitch=-32&hour=13&t=40) |
| 8 | Boston Hotel Buckminster (way/286531247) | 833.46, 157.09 | 0.7 | static: edge of volume | [look](?view=street&lng=-71.097345&lat=42.348598&yaw=140&eye=1.7&pitch=-32&hour=13&t=40) |
| 9 | George Sherman Union (way/130209090) | -108.57, -63.56 | 0.68 | static: edge of volume | [look](?view=street&lng=-71.108824&lat=42.350557&yaw=-9&eye=1.7&pitch=-32&hour=13&t=40) |
| 10 | volume (way/485216313) | 964.67, 81.68 | 1.01 | static: edge of volume | [look](?view=street&lng=-71.095754&lat=42.349252&yaw=21&eye=1.7&pitch=-32&hour=13&t=40) |
| 11 | George Sherman Union (way/130209090) | -122.88, -65.9 | 0.69 | static: edge of volume | [look](?view=street&lng=-71.108998&lat=42.350578&yaw=-9&eye=1.7&pitch=-32&hour=13&t=40) |

## Drawn but not solid

The player walks through something drawn.

| | What | x, z | Size | How | View |
|---|---|---|---|---|---|
| 1 | tree limb | 1067.56, 103.8 | 2.25 | static: drawn piece in open ground | [look](?view=street&lng=-71.094509&lat=42.349052&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 2 | building-detail | -500.17, -70.3 | 0.71 | static: drawn piece in open ground | [look](?view=street&lng=-71.113586&lat=42.350618&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 3 | building-detail | -510.76, -66.89 | 0.75 | static: drawn piece in open ground | [look](?view=street&lng=-71.113715&lat=42.350587&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 4 | building-detail | -502.05, -70.14 | 0.56 | static: drawn piece in open ground | [look](?view=street&lng=-71.113609&lat=42.350616&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 5 | building-detail | -503.71, -70.96 | 0.47 | static: drawn piece in open ground | [look](?view=street&lng=-71.113630&lat=42.350624&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 6 | building-detail | -499.17, -64.71 | 2.15 | static: drawn piece in open ground | [look](?view=street&lng=-71.113574&lat=42.350568&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 7 | building-detail | -511.1, -61.41 | 0.57 | static: drawn piece in open ground | [look](?view=street&lng=-71.113719&lat=42.350538&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 8 | building-detail | -511.49, -63.62 | 0.75 | static: drawn piece in open ground | [look](?view=street&lng=-71.113724&lat=42.350558&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 9 | building-detail | 777.14, 70.76 | 0.72 | static: drawn piece in open ground | [look](?view=street&lng=-71.098043&lat=42.349349&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |

## Edge to hop down

An edge higher than a step: the player can hop down from it, not up onto it.

| | What | x, z | Size | How | View |
|---|---|---|---|---|---|
| 1 | step of 0.35 m | 285.13, -0.86 | 0.35 | static: ground height | [look](?view=street&lng=-71.104030&lat=42.349993&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 2 | step of 0.35 m | -208.51, 132.13 | 0.35 | static: ground height | [look](?view=street&lng=-71.110018&lat=42.348812&yaw=90&eye=1.7&pitch=-32&hour=13&t=40) |
| 3 | step of 0.34 m | -99.28, 148.63 | 0.34 | static: ground height | [look](?view=street&lng=-71.108689&lat=42.348663&yaw=90&eye=1.7&pitch=-32&hour=13&t=40) |

## Crossing without a ramp

A kerb is left on the line people walk.

| | What | x, z | Size | How | View |
|---|---|---|---|---|---|
| 1 | kerb of 6.00 m | 1463.2, 267.73 | 6 | static: crossing 708 | [look](?view=street&lng=-71.089691&lat=42.347606&yaw=170&eye=1.7&pitch=-32&hour=13&t=40) |

## Explained

| Kind | Where | Why it is all right |
|---|---|---|
| Invisible wall | 646.11, 93.93; 646.66, 90.46 | the tracks go down 5 m into the tunnel here and the player's ground does not follow them; stopped at the top of the ramp instead of walking on air (src/street-solids.js) |
| Invisible wall | -607.71, -145.14; 232.1, 5.85; 23.79, -30.21; 626.21, 63.39 and 13 more | a parked scooter stops the player as one box as long as the scooter, over its low deck: at most half a metre of air between post and tail, and one walks round it (src/street-solids.js) |
| Drawn but not solid | -1442.48, -210.4; -1444.43, -208.4; 42.62, -2.12; -1439.69, -213.27 and 38 more | a name board at head height, a hand's breadth in front of the fence that stops the player |
| Step too high | 1154.97, 79.63; 1126.13, 79.7; 1129.13, 80.2; 457.03, 121.13 | the kerb of a platform: 0.22 m is the height the survey gives for the low platforms, and the sides of the higher platforms' ramps pass through 0.20 to 0.25 m; the player's limit is 0.25 m (STEP_UP in src/player.js) |
| Closed recess | -608.47, -144.83; -1051.31, -206.15; 23.24, -29.61; 232.81, 5.45 and 18 more | a parked scooter stops the player as one box as long as the scooter, over its low deck: at most half a metre of air between post and tail, and one walks round it (src/street-solids.js) |
| Edge to hop down | 1056.38, 82.07; 456.86, 122.13; 560.13, -95.09; 1176.38, -10.76 | the edge of a 0.44 m platform: one can hop down to the track but not climb up; the way up is the ramp, which the robot walks (platform:<n>) |

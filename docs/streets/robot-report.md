# What the robot found

Written by `node tools/robot.mjs` (seed 1): 1,081 walks, 0.1 million steps of the game's own player. Do not edit by hand; what is known and accepted goes into `tools/robot/explained.json`.

Every place has a link for the game (`npm run dev`, then add it to the address) and a way to repeat it: `node tools/robot.mjs --replay <walk>`. All places are in `robot-findings.json`, on the plan in `robot-map.png`.

| Kind | Open | Explained | Meaning |
|---|---|---|---|
| Invisible wall | 7 | 17 | the player is stopped and nothing is drawn there |
| Closed recess | 9 | 22 | the player is stopped in front of a drawn recess (a set-back door or window) instead of walking into it |
| Drawn but not solid | 49 | 37 | the player walks through something drawn |
| Step too high | 0 | 4 | one step changes the height by more than 0.20 m |
| Edge to hop down | 1 | 5 | an edge higher than a step: the player can hop down from it, not up onto it |
| Crossing without a ramp | 1 | 0 | a kerb is left on the line people walk |

## The thirty worst

| | Kind | What | x, z | How | View |
|---|---|---|---|---|---|
| 1 | Invisible wall | station | 41.99, -2.34 | static: edge of street-solid | [look](?view=street&lng=-71.106992&lat=42.350007&yaw=-10&eye=1.7&pitch=-32&hour=13&t=40) |
| 2 | Drawn but not solid | building | 3.06, 10.75 | static: drawn piece in open ground | [look](?view=street&lng=-71.107463&lat=42.349889&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 3 | Drawn but not solid | building (way/1007090933) | 46.64, -38.8 | static: drawn piece in open ground | [look](?view=street&lng=-71.106932&lat=42.350335&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 4 | Invisible wall | Metcalf Science Center (way/29638497) | 611.68, 147.97 | static: edge of volume | [look](?view=street&lng=-71.100090&lat=42.348689&yaw=-129&eye=1.7&pitch=-16&hour=13&t=40) |
| 5 | Drawn but not solid | tree limb | 349.63, 37.26 | static: drawn piece in open ground | [look](?view=street&lng=-71.103245&lat=42.349650&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 6 | Invisible wall | glb | 163.53, 59.33 | static: edge of glb | [look](?view=street&lng=-71.105529&lat=42.349469&yaw=-99&eye=1.7&pitch=-32&hour=13&t=40) |
| 7 | Invisible wall | glb | 194.33, 317.64 | static: edge of glb | [look](?view=street&lng=-71.105142&lat=42.347157&yaw=-159&eye=1.7&pitch=-32&hour=13&t=40) |
| 8 | Drawn but not solid | building (way/408045323) | -1200.07, -235.42 | static: drawn piece in open ground | [look](?view=street&lng=-71.122103&lat=42.352103&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 9 | Drawn but not solid | building (way/29680682) | -1296.16, -250.03 | static: drawn piece in open ground | [look](?view=street&lng=-71.123273&lat=42.352234&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 10 | Invisible wall | HoJo Dormitory (way/316156067) | 738.5, 49.35 | static: edge of volume | [look](?view=street&lng=-71.098510&lat=42.349570&yaw=171&eye=1.7&pitch=-32&hour=13&t=40) |
| 11 | Invisible wall | HoJo Dormitory (way/316156067) | 715.19, 46.13 | static: edge of volume | [look](?view=street&lng=-71.098794&lat=42.349599&yaw=171&eye=1.7&pitch=-32&hour=13&t=40) |
| 12 | Drawn but not solid | building (way/485216309) | 946.84, 87.67 | static: drawn piece in open ground | [look](?view=street&lng=-71.095978&lat=42.349197&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 13 | Drawn but not solid | building (way/485216311) | 958.94, 83.25 | static: drawn piece in open ground | [look](?view=street&lng=-71.095831&lat=42.349237&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 14 | Drawn but not solid | building (way/1007090937) | 85.87, -56.61 | static: drawn piece in open ground | [look](?view=street&lng=-71.106455&lat=42.350495&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 15 | Invisible wall | glb | 173.15, 58.31 | static: edge of glb | [look](?view=street&lng=-71.105412&lat=42.349478&yaw=-99&eye=1.7&pitch=-32&hour=13&t=40) |
| 16 | Drawn but not solid | building (way/29802508) | 773.57, 137.75 | static: drawn piece in open ground | [look](?view=street&lng=-71.098087&lat=42.348747&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 17 | Drawn but not solid | tree limb | 342.73, 36.86 | static: drawn piece in open ground | [look](?view=street&lng=-71.103329&lat=42.349654&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 18 | Drawn but not solid | building (way/1189678822) | -811.99, -120.7 | static: drawn piece in open ground | [look](?view=street&lng=-71.117338&lat=42.351086&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 19 | Drawn but not solid | building (way/1189678819) | -670.73, -96.42 | static: drawn piece in open ground | [look](?view=street&lng=-71.115619&lat=42.350867&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 20 | Drawn but not solid | tree limb | 1153.37, 112.39 | static: drawn piece in open ground | [look](?view=street&lng=-71.093465&lat=42.348975&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 21 | Drawn but not solid | building (way/1189678825) | -711.5, -104.46 | static: drawn piece in open ground | [look](?view=street&lng=-71.116115&lat=42.350939&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 22 | Drawn but not solid | tree limb | 479.78, 58.06 | static: drawn piece in open ground | [look](?view=street&lng=-71.101662&lat=42.349463&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 23 | Drawn but not solid | tree limb | 1067.56, 103.8 | static: drawn piece in open ground | [look](?view=street&lng=-71.094509&lat=42.349052&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 24 | Drawn but not solid | tree limb | 383.8, 42.67 | static: drawn piece in open ground | [look](?view=street&lng=-71.102830&lat=42.349602&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 25 | Drawn but not solid | tree limb | 445.68, 52.43 | static: drawn piece in open ground | [look](?view=street&lng=-71.102077&lat=42.349514&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 26 | Drawn but not solid | tree limb | 548.05, 71.07 | static: drawn piece in open ground | [look](?view=street&lng=-71.100831&lat=42.349346&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 27 | Drawn but not solid | tree limb | 404.28, 45.86 | static: drawn piece in open ground | [look](?view=street&lng=-71.102580&lat=42.349573&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 28 | Drawn but not solid | tree limb | 398.07, 44.86 | static: drawn piece in open ground | [look](?view=street&lng=-71.102656&lat=42.349582&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 29 | Drawn but not solid | tree limb | 534.53, 67.08 | static: drawn piece in open ground | [look](?view=street&lng=-71.100995&lat=42.349382&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 30 | Drawn but not solid | tree limb | 527.72, 65.93 | static: drawn piece in open ground | [look](?view=street&lng=-71.101078&lat=42.349393&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |

## By building

| OSM id | Name | Places |
|---|---|---|
| way/316156067 | HoJo Dormitory | Invisible wall: 738.5, 49.35; 715.19, 46.13. Closed recess: 689.8, 51.39 |
| way/29638497 | Metcalf Science Center | Invisible wall: 611.68, 147.97. Drawn but not solid: 611.17, 147.81 |
| way/29680807 |  | Drawn but not solid: 244.59, 104.53; 304.83, 116.28 |
| way/1007090933 | School of Theology | Drawn but not solid: 46.64, -38.8 |
| way/408045323 |  | Drawn but not solid: -1200.07, -235.42 |
| way/29680682 |  | Drawn but not solid: -1296.16, -250.03 |
| way/485216309 |  | Drawn but not solid: 946.84, 87.67 |
| way/485216311 |  | Drawn but not solid: 958.94, 83.25 |
| way/1007090937 | Marsh Chapel | Drawn but not solid: 85.87, -56.61 |
| way/29802508 |  | Drawn but not solid: 773.57, 137.75 |
| way/1189678822 | School of Hospitality Administration (SHA) | Drawn but not solid: -811.99, -120.7 |
| way/1189678819 |  | Drawn but not solid: -670.73, -96.42 |
| way/1189678825 |  | Drawn but not solid: -711.5, -104.46 |
| way/822625894 | Alan & Sherry Leventhal Center | Drawn but not solid: 298.8, -91.42 |
| way/485216313 |  | Drawn but not solid: 971.99, 78.56 |
| relation/9685898 |  | Drawn but not solid: 438.21, 263.96 |
| way/221299025 |  | Drawn but not solid: 249.66, 123.81 |
| way/29629463 |  | Drawn but not solid: -1422.35, -175.75 |
| way/29557600 | Myles Standish Hall | Drawn but not solid: 1130.64, 17.36 |
| way/221299026 |  | Drawn but not solid: 205.44, 112.73 |
| relation/9685889 |  | Drawn but not solid: 356.91, 297.02 |
| way/1189269258 |  | Drawn but not solid: 181.24, 105.24 |
| way/1188211556 | Whoop | Closed recess: 909.84, 90.76 |
| way/286531247 | Boston Hotel Buckminster | Closed recess: 833.46, 157.09 |

## Invisible wall

The player is stopped and nothing is drawn there.

| | What | x, z | Size | How | View |
|---|---|---|---|---|---|
| 1 | station | 41.99, -2.34 | 0.65 | static: edge of street-solid | [look](?view=street&lng=-71.106992&lat=42.350007&yaw=-10&eye=1.7&pitch=-32&hour=13&t=40) |
| 2 | Metcalf Science Center (way/29638497) | 611.68, 147.97 | 0.59 | static: edge of volume | [look](?view=street&lng=-71.100090&lat=42.348689&yaw=-129&eye=1.7&pitch=-16&hour=13&t=40) |
| 3 | glb | 163.53, 59.33 | 0.72 | static: edge of glb | [look](?view=street&lng=-71.105529&lat=42.349469&yaw=-99&eye=1.7&pitch=-32&hour=13&t=40) |
| 4 | glb | 194.33, 317.64 | 0.99 | static: edge of glb | [look](?view=street&lng=-71.105142&lat=42.347157&yaw=-159&eye=1.7&pitch=-32&hour=13&t=40) |
| 5 | HoJo Dormitory (way/316156067) | 738.5, 49.35 | 0.44 | static: edge of volume | [look](?view=street&lng=-71.098510&lat=42.349570&yaw=171&eye=1.7&pitch=-32&hour=13&t=40) |
| 6 | HoJo Dormitory (way/316156067) | 715.19, 46.13 | 0.39 | static: edge of volume | [look](?view=street&lng=-71.098794&lat=42.349599&yaw=171&eye=1.7&pitch=-32&hour=13&t=40) |
| 7 | glb | 173.15, 58.31 | 0.72 | static: edge of glb | [look](?view=street&lng=-71.105412&lat=42.349478&yaw=-99&eye=1.7&pitch=-32&hour=13&t=40) |

## Closed recess

The player is stopped in front of a drawn recess (a set-back door or window) instead of walking into it.

| | What | x, z | Size | How | View |
|---|---|---|---|---|---|
| 1 | station | 42.11, -3.05 | 0.65 | static: edge of street-solid | [look](?view=street&lng=-71.106984&lat=42.350042&yaw=170&eye=1.7&pitch=-32&hour=13&t=40) |
| 2 | yardthing | 56.77, -55.67 | 1.05 | static: edge of street-furniture | [look](?view=street&lng=-71.106790&lat=42.350499&yaw=83&eye=1.7&pitch=-32&hour=13&t=40) |
| 3 | Whoop (way/1188211556) | 909.84, 90.76 | 0.76 | static: edge of volume | [look](?view=street&lng=-71.096410&lat=42.349189&yaw=113&eye=1.7&pitch=-32&hour=13&t=40) |
| 4 | HoJo Dormitory (way/316156067) | 689.8, 51.39 | 1.5 | static: edge of volume | [look](?view=street&lng=-71.099099&lat=42.349569&yaw=171&eye=1.7&pitch=-16&hour=13&t=40) |
| 5 | glb | 164.24, 59.44 | 0.72 | static: edge of glb | [look](?view=street&lng=-71.105482&lat=42.349463&yaw=81&eye=1.7&pitch=-32&hour=13&t=40) |
| 6 | glb | -676.26, -282.57 | 1.2 | static: edge of glb | [look](?view=street&lng=-71.115733&lat=42.352527&yaw=-11&eye=1.7&pitch=-32&hour=13&t=40) |
| 7 | Boston Hotel Buckminster (way/286531247) | 833.46, 157.09 | 0.7 | static: edge of volume | [look](?view=street&lng=-71.097345&lat=42.348598&yaw=140&eye=1.7&pitch=-32&hour=13&t=40) |
| 8 | glb | 1177.36, -11.07 | 0.82 | static: edge of glb | [look](?view=street&lng=-71.093192&lat=42.350099&yaw=-87&eye=1.7&pitch=-32&hour=13&t=40) |
| 9 | glb | 233.97, 338.67 | 0.82 | static: edge of glb | [look](?view=street&lng=-71.104671&lat=42.346949&yaw=-70&eye=1.7&pitch=-32&hour=13&t=40) |

## Drawn but not solid

The player walks through something drawn.

| | What | x, z | Size | How | View |
|---|---|---|---|---|---|
| 1 | building | 3.06, 10.75 | 1.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.107463&lat=42.349889&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 2 | building (way/1007090933) | 46.64, -38.8 | 1.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.106932&lat=42.350335&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 3 | tree limb | 349.63, 37.26 | 2.25 | static: drawn piece in open ground | [look](?view=street&lng=-71.103245&lat=42.349650&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 4 | building (way/408045323) | -1200.07, -235.42 | 1.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.122103&lat=42.352103&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 5 | building (way/29680682) | -1296.16, -250.03 | 1.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.123273&lat=42.352234&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 6 | building (way/485216309) | 946.84, 87.67 | 1.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.095978&lat=42.349197&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 7 | building (way/485216311) | 958.94, 83.25 | 1.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.095831&lat=42.349237&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 8 | building (way/1007090937) | 85.87, -56.61 | 1.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.106455&lat=42.350495&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 9 | building (way/29802508) | 773.57, 137.75 | 1.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.098087&lat=42.348747&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 10 | tree limb | 342.73, 36.86 | 2.25 | static: drawn piece in open ground | [look](?view=street&lng=-71.103329&lat=42.349654&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 11 | building (way/1189678822) | -811.99, -120.7 | 1.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.117338&lat=42.351086&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 12 | building (way/1189678819) | -670.73, -96.42 | 1.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.115619&lat=42.350867&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 13 | tree limb | 1153.37, 112.39 | 2.18 | static: drawn piece in open ground | [look](?view=street&lng=-71.093465&lat=42.348975&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 14 | building (way/1189678825) | -711.5, -104.46 | 1.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.116115&lat=42.350939&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 15 | tree limb | 479.78, 58.06 | 2.25 | static: drawn piece in open ground | [look](?view=street&lng=-71.101662&lat=42.349463&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 16 | tree limb | 1067.56, 103.8 | 2.25 | static: drawn piece in open ground | [look](?view=street&lng=-71.094509&lat=42.349052&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 17 | tree limb | 383.8, 42.67 | 2.25 | static: drawn piece in open ground | [look](?view=street&lng=-71.102830&lat=42.349602&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 18 | tree limb | 445.68, 52.43 | 2.25 | static: drawn piece in open ground | [look](?view=street&lng=-71.102077&lat=42.349514&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 19 | tree limb | 548.05, 71.07 | 2.28 | static: drawn piece in open ground | [look](?view=street&lng=-71.100831&lat=42.349346&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 20 | tree limb | 404.28, 45.86 | 2.25 | static: drawn piece in open ground | [look](?view=street&lng=-71.102580&lat=42.349573&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 21 | tree limb | 398.07, 44.86 | 2.28 | static: drawn piece in open ground | [look](?view=street&lng=-71.102656&lat=42.349582&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 22 | tree limb | 534.53, 67.08 | 2.25 | static: drawn piece in open ground | [look](?view=street&lng=-71.100995&lat=42.349382&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 23 | tree limb | 527.72, 65.93 | 2.25 | static: drawn piece in open ground | [look](?view=street&lng=-71.101078&lat=42.349393&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 24 | tree limb | 506.7, 62.69 | 2.25 | static: drawn piece in open ground | [look](?view=street&lng=-71.101334&lat=42.349422&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 25 | tree limb | 521.52, 65 | 2.25 | static: drawn piece in open ground | [look](?view=street&lng=-71.101154&lat=42.349401&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 26 | building-detail | 95.65, 27.88 | 1.12 | static: drawn piece in open ground | [look](?view=street&lng=-71.106336&lat=42.349735&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 27 | tree limb | 513.96, 65.32 | 2.25 | static: drawn piece in open ground | [look](?view=street&lng=-71.101246&lat=42.349398&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 28 | building-detail | 86.84, 26.43 | 1.12 | static: drawn piece in open ground | [look](?view=street&lng=-71.106443&lat=42.349748&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 29 | building (way/29638497) | 611.17, 147.81 | 1.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.100026&lat=42.348686&yaw=120&eye=1.7&pitch=-16&hour=13&t=40) |
| 30 | building (way/822625894) | 298.8, -91.42 | 1.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.103864&lat=42.350808&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 31 | tree limb | -327.9, -238.85 | 2.43 | static: drawn piece in open ground | [look](?view=street&lng=-71.111490&lat=42.352134&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 32 | tree limb | 387.07, 96.55 | 2.27 | static: drawn piece in open ground | [look](?view=street&lng=-71.102790&lat=42.349117&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 33 | building (way/485216313) | 971.99, 78.56 | 1.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.095672&lat=42.349279&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 34 | building (relation/9685898) | 438.21, 263.96 | 1.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.102168&lat=42.347612&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 35 | building (way/221299025) | 249.66, 123.81 | 1.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.104425&lat=42.348902&yaw=120&eye=1.7&pitch=-16&hour=13&t=40) |
| 36 | building (way/29629463) | -1422.35, -175.75 | 1.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.124851&lat=42.351581&yaw=-90&eye=1.7&pitch=-16&hour=13&t=40) |
| 37 | building (way/29680807) | 244.59, 104.53 | 1.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.104524&lat=42.349046&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 38 | building (way/29557600) | 1130.64, 17.36 | 1.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.093741&lat=42.349829&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 39 | building (way/221299026) | 205.44, 112.73 | 1.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.104957&lat=42.348986&yaw=90&eye=1.7&pitch=-16&hour=13&t=40) |
| 40 | building (relation/9685889) | 356.91, 297.02 | 1.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.103157&lat=42.347314&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 41 | building (way/1189269258) | 181.24, 105.24 | 1.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.105294&lat=42.349039&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 42 | building (way/29680807) | 304.83, 116.28 | 1.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.103791&lat=42.348940&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 43 | tree limb | 169.01, -124.86 | 1.89 | static: drawn piece in open ground | [look](?view=street&lng=-71.105443&lat=42.351108&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 44 | tree limb | 758.04, -100.53 | 2.38 | static: drawn piece in open ground | [look](?view=street&lng=-71.098276&lat=42.350890&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 45 | tree limb | 153.49, -130.88 | 1.05 | static: drawn piece in open ground | [look](?view=street&lng=-71.105632&lat=42.351163&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 46 | tree limb | 653.77, -108.99 | 2.31 | static: drawn piece in open ground | [look](?view=street&lng=-71.099544&lat=42.350966&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 47 | tree limb | 178.12, -129.03 | 1.11 | static: drawn piece in open ground | [look](?view=street&lng=-71.105332&lat=42.351146&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 48 | building | 79.7, -84.65 | 1.3 | static: drawn piece in open ground | [look](?view=street&lng=-71.106530&lat=42.350747&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |
| 49 | tree limb | 169.66, -133.21 | 1.8 | static: drawn piece in open ground | [look](?view=street&lng=-71.105435&lat=42.351184&yaw=0&eye=1.7&pitch=-32&hour=13&t=40) |

## Edge to hop down

An edge higher than a step: the player can hop down from it, not up onto it.

| | What | x, z | Size | How | View |
|---|---|---|---|---|---|
| 1 | step of 0.34 m | -99.26, 148.63 | 0.34 | static: ground height | [look](?view=street&lng=-71.108688&lat=42.348663&yaw=90&eye=1.7&pitch=-32&hour=13&t=40) |

## Crossing without a ramp

A kerb is left on the line people walk.

| | What | x, z | Size | How | View |
|---|---|---|---|---|---|
| 1 | kerb of 6.00 m | 1463.2, 267.73 | 6 | static: crossing 713 | [look](?view=street&lng=-71.089691&lat=42.347606&yaw=170&eye=1.7&pitch=-32&hour=13&t=40) |

## Explained

| Kind | Where | Why it is all right |
|---|---|---|
| Invisible wall | 646.11, 93.93; 646.59, 90.95 | the tracks go down 6 m into the tunnel here and the player's ground does not follow them; stopped at the top of the ramp instead of walking on air (src/street-solids.js) |
| Invisible wall | -607.71, -145.14; 232.1, 5.85; 23.79, -30.21; 626.21, 63.39 and 11 more | a parked scooter stops the player as one box as long as the scooter, over its low deck: at most half a metre of air between post and tail, and one walks round it (src/street-solids.js) |
| Drawn but not solid | -1442.48, -210.4; -1444.43, -208.4; 42.62, -2.12; -1439.69, -213.27 and 33 more | a name board at head height, a hand's breadth in front of the fence that stops the player |
| Step too high | 1154.97, 79.63; 1126.13, 79.7; 1129.13, 80.2; 456.8, 122.38 | the kerb of a platform: 0.22 m is the height the survey gives for the low platforms, and the sides of the higher platforms' ramps pass through 0.20 to 0.25 m; the player's limit is 0.25 m (STEP_UP in src/player.js) |
| Closed recess | 352.3, 22.11; -608.47, -144.83; -1051.31, -206.15; 23.24, -29.61 and 18 more | a parked scooter stops the player as one box as long as the scooter, over its low deck: at most half a metre of air between post and tail, and one walks round it (src/street-solids.js) |
| Edge to hop down | 284.84, -0.88; 1056.38, 82.07; 456.99, 121.13; 1176.38, -10.76 and 1 more | the edge of a 0.44 m platform: one can hop down to the track but not climb up; the way up is the ramp, which the robot walks (platform:<n>) |

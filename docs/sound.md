# Sound

Nobody who made this could hear it: levels, seams and rhythm were checked by numbers. **Listen to it at `/dev/sounds.html`** (`npm run dev`): every effect,
and the music and the wind with switches for hour, wet ground, mist, inside, speed and height.

Everything is synthesized by `npm run sounds` from noise and sines with fixed seeds. No recording, no known tune, no real chime, announcement or fight song.

## How it works

- `src/sound.js` comes by itself after Play and looks at what the others show anyway: bodies on the street, doors, trains, the player's state. Ten times a
  second it looks round; in between it only waits for a footfall (the gait phase of the figure's legs). The game does not know it, and if it fails it goes quiet.
- What cannot be seen from outside: `cue(name, x, z, n)` in `src/sound-cue.js`, or `ctx.sound?.play(name, x, y, z)` (names: `WORDS` in `src/sound-rules.js`,
  or any sound that does not go on for ever; an unknown name is silent).
- At most 24 voices: 8 things that go on, 6 that happen, 10 notes. The loudest at the player's ear win. The nodes are kept and used again.
- Files: `public/sound/street|air|music.mp3` after Play, `inside` in the first building, `events` near a happening or in the arena on a game night.
  2.0 MB in all, 42 MB unpacked if all are there. MP3 at 32 kHz mono, which Chrome, Firefox and Safari decode.
- Sound sleeps (the AudioContext too) when it is off, the page hidden or the menu open.
- Settings page: music, effects, no sound (`#menu-sound`); **X** in the game. Kept in `localStorage` as `busimulator.sound`.

## Music

One piece without an end (`src/music-score.js`): nine layers over the same bars (72 beats a minute), written bar by bar from the hour and the number of
the bar. The state of the world moves only the loudness of the layers, over seconds: drops when the ground is wet, duller in mist, wide and high in the air,
softer and duller inside. It has no rain, since the game has none.

## Wind

`src/wind.js` has the gusts that blow the leaves about (`src/drift.js`); the wind one hears follows the same sum at the same second. Stronger on roofs, on the
bridge and by the river. In the air the rush grows with speed and height; fast flight adds a roar.

## Everything, and what is left out

Written by `node tools/sound_table.mjs` from `tools/sound/rows.mjs`; the test holds the rows against the code.

<!-- table -->
| Area | Thing | When | Sounds | Hook | Status |
|---|---|---|---|---|---|
| Player | Steps, walking and running | each heel, from the gait phase of the legs | `step_pave` `step_brick` `step_grass` `step_gravel` `step_tile` `step_wood` `step_carpet` `step_soft` | `src/sound.js:90` | done |
| Player | What is underfoot outdoors | at a step: road, brick, lawn, path, gravel | `step_grass` `step_brick` `step_gravel` | `src/sound-ground.js:16` | done |
| Player | What is underfoot indoors | by the material of the room's floor | `step_wood` `step_carpet` `step_tile` `step_soft` | `src/interiors-make.js:269` | done |
| Player | Steps on stairs | as on the floor they belong to | `step_tile` | `src/sound.js:81` | done |
| Player | Shoes on a court | now and then when running in the gym | `squeak` | `src/sound.js:90` | done |
| Player | Out of breath | after 13 s of running, until rested | `breath` | `src/sound.js:94` | done |
| Player | Sitting down, getting up | in a trolley | `sit` | `src/sound.js:163` | done |
| Player | Jumping |  | - | `src/player.js:133` | left out: there is no jump in the game; Space is for flying |
| Player | Changing the character |  | - | `src/player.js:131` | left out: nothing moves; the next step sounds as before |
| Flying | Taking off | F, or Space twice | `fly_up` | `src/sound.js:112` | done |
| Flying | The rush of the air | by speed and height | `wind_fly` | `src/sound.js:113` | done |
| Flying | Fast, like superman | the burst at W twice, then the roar | `fly_burst` `wind_fast` | `src/sound.js:112` | done |
| Flying | A sharp turn | over 13 m/s2 across | `fly_turn` | `src/sound.js:114` | done |
| Flying | Coming down | soft or hard, by the speed of the fall | `land_soft` `land_hard` | `src/sound.js:115` | done |
| Flying | The word that lets one fly | typed | `cheat` | `src/cheat.js:23` | done |
| Bicycle | Getting on |  | `bike_stand` | `src/sound.js:97` | done |
| Bicycle | Leaving it, putting it into a dock |  | `bike_stand` `bike_dock` | `src/sound.js:97` | done |
| Bicycle | Tyres, chain, freewheel | by speed; the freewheel when nobody pedals | `bike_tyre` `bike_chain` `bike_free` | `src/sound.js:98` | done |
| Bicycle | The motor of an electric one | while it helps | `bike_motor` | `src/sound.js:98` | done |
| Bicycle | The player's own bell |  | - | `src/player.js:132` | left out: there is no key for a bell |
| Bicycle | Other cyclists | going by; a bell for who stands in the way | `bike_free` `bike_bell` | `src/sound.js:135` | done |
| Own car | Getting in and out | door open, shut | `car_open` `car_close` | `src/sound.js:100` | done |
| Own car | Starting |  | `car_start` | `src/sound.js:101` | done |
| Own car | Engine | by speed, gear and load | `car_idle` `car_run` | `src/sound.js:104` | done |
| Own car | Tyres | dry or wet | `tyre_dry` `tyre_wet` | `src/sound.js:104` | done |
| Own car | Hard braking, a sharp bend |  | `car_brake` | `src/sound.js:105` | done |
| Own car | A kerb |  | `car_kerb` | `src/driving.js:169` | done |
| Own car | A wall, another car | by speed | `car_bump` | `src/driving.js:171` | done |
| Own car | A horn of one's own |  | - | `src/driving.js:143` | left out: there is no key for it |
| Traffic | Cars and vans | standing with the engine on, going by, with Doppler | `car_idle` `car_electric` `tyre_dry` `tyre_wet` | `src/sound-rules.js:37` | done |
| Traffic | Trucks and buses | by speed | `diesel_idle` `diesel_run` | `src/sound-rules.js:39` | done |
| Traffic | Buses at a stop | brake, doors, every third one kneels | `air_brake` `bus_door` `bus_kneel` | `src/sound.js:130` | done |
| Traffic | Braking | softly | `car_brake` `air_brake` | `src/sound.js:131` | done |
| Traffic | The horn | who has stood for 70 s; once in 45 to 110 s at most | `horn` | `src/sound.js:132` | done |
| Traffic | Parked cars |  | - | `src/sound.js:128` | left out: their engines are off |
| Traffic | Lights for cars |  | - | `src/signals.js:46` | left out: the real ones are silent |
| Traffic | Signals for walkers | fast ticks for walk, slow ones for wait, within 15 m | `walk_tick` `walk_wait` | `src/sound.js:177` | done |
| Trolley | Rolling and motor | by speed, outside and within | `tram_roll` `tram_motor` | `src/sound.js:155` | done |
| Trolley | Brakes |  | `tram_brake` `air_brake` | `src/sound.js:156` | done |
| Trolley | Doors | open and shut, a tone of our own before | `tram_door` `tram_chime` | `src/sound.js:157` | done |
| Trolley | The bell | at leaving; our own two strokes | `tram_bell` | `src/sound.js:158` | done |
| Trolley | Announcements |  | - | `src/sound.js:149` | left out: the real voice and words are the agency's; where the car goes is written in it |
| Trolley | In the tunnel |  | - | `src/sound.js:152` | left out: nobody gets down there; the train fades with the distance |
| Doors | Glass, wood, steel, sliding | opening; shutting at the latch; also when others go through | `door_glass_open` `door_glass_close` `door_wood_open` `door_wood_close` `door_steel_open` `door_steel_close` `door_slide` | `src/sound.js:194` | done |
| Doors | Revolving doors, gates |  | - | `src/sound-rules.js:75` | left out: none of them turns in the game: they stand open |
| Doors | Lift | its doors, the ride, the arrival, the buttons | `lift_door` `lift_ride` `lift_arrive` `ui_click` | `src/sound.js:201` | done |
| People | Steps of others | the three nearest within 9 m | `step_pave` | `src/sound.js:134` | done |
| People | Murmur | from three people on, by how many | `murmur` | `src/sound.js:142` | done |
| People | Talk and laughter of others | who stands near by; laughter seldom | `talk` `laugh` | `src/sound.js:143` | done |
| People | Who speaks to the player | syllables without words; wind and beds step back | `talk` | `src/happenings/index.js:334` | done |
| People | In the buildings | murmur and talk by how many are near | `murmur` `talk` | `src/sound.js:202` | done |
| Animals | Pigeons, sparrows, gulls taking off | startled | `wings` | `src/birds.js:1109` | done |
| Animals | Geese | when one comes too near | `goose` | `src/birds.js:1174` | done |
| Animals | Squirrels | up a trunk | `squirrel` | `src/birds.js:1227` | done |
| Animals | Song birds | by day, most in the early morning, more under trees | `bird` | `src/sound.js:176` | done |
| Animals | Crickets | at night, not in winter | `crickets` | `src/sound.js:175` | done |
| Animals | Dogs | the dog park's, the lost one that comes along | `bark` | `src/sound.js:233` | done |
| Outdoors | Wind | always, with the gusts that blow the leaves about; more on roofs, on the bridge, by the river | `air` | `src/sound.js:172` | done |
| Outdoors | Leaves | near trees, with the same gusts | `leaves` | `src/sound.js:173` | done |
| Outdoors | The river | within 75 m of a bank | `river` | `src/sound.js:174` | done |
| Outdoors | The fountain at 640 Commonwealth Avenue |  | `fountain` | `src/sound.js:174` | done |
| Outdoors | Wet ground | tyres; the music gets its drops | `tyre_wet` | `src/sound-rules.js:39` | done |
| Outdoors | Rain, thunder |  | - | `src/weather.js:1` | left out: the game has wet ground and mist but no rain that falls |
| Outdoors | Mist | the music gets duller | - | `src/music-score.js:4` | done |
| Outdoors | Boats, bridges, flags, banners |  | - | `src/streets/water-life.js:9` | left out: farther than one hears, or in the wind anyway |
| Outdoors | Lamps, lit windows, the sign over Kenmore |  | - | `src/roof-sign.js:16` | left out: their hum would be under the street's noise |
| Rooms | Air of a room | by its use: library quiet, hall, kitchen, plant room | `room_quiet` `room_air` | `src/sound.js:200` | done |
| Rooms | Pool | the hall and somebody splashing | `pool` `splash` | `src/sound-rules.js:55` | done |
| Rooms | Gym, courts, weights | weights set down, a ball, shoes | `clank` `ball` `squeak` | `src/sound-rules.js:54` | done |
| Rooms | Cafes and dining halls | dishes | `dishes` | `src/sound-rules.js:56` | done |
| Rooms | Libraries, offices, classrooms | a page, a keyboard | `page` `typing` | `src/sound-rules.js:57` | done |
| Rooms | Practice rooms | somebody behind the wall | `practice` | `src/sound.js:204` | done |
| Rooms | Chapel | the organ, now and then | `organ` | `src/sound-rules.js:61` | done |
| Rooms | Machines: treadmills, washers, vending, boilers, fire | near them, the nearest of each sort | `treadmill` `washer` `hum` `fire` `room_air` | `src/sound-rules.js:69` | done |
| Rooms | Coffee machine, copier, clock, weights, dishwasher | now and then | `coffee` `copier` `clock` `clank` `dishes` | `src/sound-rules.js:72` | done |
| Rooms | Pianos, drums, televisions, showers |  | - | `src/sound-rules.js:74` | left out: nobody uses them; the reasons are in SILENT |
| Arena | The crowd | by how full it is, louder when it cheers | `crowd` `cheer` `claps` | `src/sound.js:214` | done |
| Arena | The game | skates, puck, whistle, horn at a goal | `skates` `puck` `whistle` `goal_horn` | `src/sound.js:215` | done |
| Happenings | The egg drop | as each egg lands | `egg` `cheer` `laugh` `claps` | `src/sound.js:228` | done |
| Happenings | The film crew | before each take | `clapper` `megaphone` | `src/sound.js:229` | done |
| Happenings | All others | see HAPPENING: club tables, busker, census, alarm, tour, beach, film night, market, brass, dogs, the line at the arena | `murmur` `talk` `laugh` `guitar` `squirrel` `alarm` `megaphone` `ball` `film` `page` `brass` `bark` `crowd` | `src/sound-rules.js:81` | done |
| Errands | Taking one, a step, done |  | `errand_take` `errand_step` `errand_done` | `src/sound.js:232` | done |
| Errands | Each errand's own thing | at each step | `page` `dishes` `bark` `clank` `bike_stand` | `src/sound-rules.js:101` | done |
| Errands | Giving one up |  | `ui_close` | `src/sound.js:232` | done |
| Passport | A stamp, a gift, an event seen, an errand |  | `stamp` `gift` `errand_done` | `src/sound.js:77` | done |
| Passport | Opening, turning a page, closing | B | `page` `ui_close` | `src/sound.js:238` | done |
| Map from above | Opening, choosing, closing | M | `ui_open` `ui_close` `ui_click` | `src/sound.js:239` | done |
| Encounters | Whatever is asked for by name | ctx.sound?.play(name, x, y, z) | `bark` `goose` `wings` `bird` `squirrel` `talk` `laugh` `cheer` `gift` `bike_bell` `whistle` `page` `car_bump` `splash` | `src/sound-rules.js:107` | done |
| Menu | Buttons | once the player has been in | `ui_click` | `src/sound.js:48` | done |
| Menu | Before the first Play |  | - | `src/sound.js:1` | left out: browsers allow no sound before a press, and nothing is loaded that early |
| Menu | The effects slider | a bird, to hear how loud | `bird` | `src/sound.js:45` | done |
| Keys | Hour, day speed, puddles, shadows, quality |  | - | `src/daynight.js:66` | left out: tools for looking; what they change is heard in the music and the birds |
| Music | One piece without an end | layers by hour, wet ground, mist, gusts, height, speed, inside | - | `src/music-score.js:44` | done |
<!-- /table -->

## Checks

`node --expose-gc tools/test_sound.mjs` (in `npm test`). By numbers in Chromium on the NVIDIA card, 30 December 2026: 41 loops without a step at their seam;
standing outdoors music about -30 dB, wind -31 dB (RMS); flying fast wind -21, music -25, together at most 0.64 of full; with both sliders at the top it stays
under full. A 30 s walk: -27 LUFS, peak -11 dB. Cost on the main thread with the processor slowed 4x: 0.11 ms a picture, at most 2.4 ms; off: 0.01 ms.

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
  `funny` a little after the first. 2.4 MB in all, 51 MB unpacked if all are there. MP3 at 32 kHz mono, which Chrome, Firefox and Safari decode.
- Sound sleeps (the AudioContext too) when it is off, the page hidden or the menu open.
- Settings page: all sound off or on, music, effects (`#menu-sound`); off or on also on the start screen, in the menu of the game, and by **X** anywhere (every button with `data-sound`; X says so in `#notice`). Off is silent within 30 ms, the sliders keep their values. Kept in `localStorage` as `busimulator.sound`.

## Music

One piece without an end (`src/music-score.js`): nine layers over the same bars (72 beats a minute), written bar by bar from the hour and the number of
the bar. The state of the world moves only the loudness of the layers, over seconds: drops when the ground is wet, duller in mist, wide and high in the air,
softer and duller inside. It has no rain, since the game has none.

The sounds of the pages, the book and the errands are felt-soft notes of F, G, A, C and D, which go with every bar of it.

## Wind

`createWind()` in `src/sound-rules.js`. On the ground there is next to nothing of it (owner, 30 December 2026: "wind is too loud"): on a calm day a gust
comes when it pleases, 50 to 190 s apart, each of another length, height and colour, and still stays under the music; more often in the wet, on roofs, on the
bridge. In the air it blows all the time, and the rush grows with speed and height. No sine and nothing with a period moves a loudness here: the
ear finds every pattern. The leaves one sees go by `src/wind.js`, which is not heard. By numbers: `node tools/sound/listen.mjs` (what every layer comes to at a place).

## Funny

`src/sound-funny.js`. Whoever says a line says it in gibberish of his own: 24 syllables (plain, through the nose, breathy, whispered) put together by the
length and the mood of the line (question, shouting, whispering, bored, excited), with a pitch, a speed and a mumble that belong to that person. No words, no
language. Around it noises: some answer what happens (oof, gasp, yelp, boing), some just happen (a sneeze and its wish, a yawn that goes round, snoring in the
library). Each has a pause of its own, none comes twice in a row, and the ones that just happen keep 10 to 20 s between them. A new one: a line in
`JUST_SO` or `REACTIONS`, its sound in `tools/sound/funny.mjs`, a row in `tools/sound/rows.mjs`.

## Everything, and what is left out

Written by `node tools/sound_table.mjs` from `tools/sound/rows.mjs`; the test holds the rows against the code.

<!-- table -->
| Area | Thing | When | Sounds | Hook | Status |
|---|---|---|---|---|---|
| Player | Steps, walking and running | each heel, from the gait phase of the legs | `step_pave` `step_brick` `step_grass` `step_gravel` `step_tile` `step_wood` `step_carpet` `step_soft` | `src/sound.js:116` | done |
| Player | What is underfoot outdoors | at a step: road, brick, lawn, path, gravel | `step_grass` `step_brick` `step_gravel` | `src/sound-ground.js:16` | done |
| Player | What is underfoot indoors | by the material of the room's floor | `step_wood` `step_carpet` `step_tile` `step_soft` | `src/interiors-make.js:275` | done |
| Player | Steps on stairs | as on the floor they belong to | `step_tile` | `src/sound.js:107` | done |
| Player | Shoes on a court | now and then when running in the gym | `squeak` | `src/sound.js:116` | done |
| Player | Out of breath | after 13 s of running, until rested | `breath` | `src/sound.js:120` | done |
| Player | Sitting down, getting up | in a trolley | `sit` | `src/sound.js:189` | done |
| Player | Jumping |  | - | `src/player.js:141` | left out: there is no jump in the game; Space is for flying |
| Player | Changing the character |  | - | `src/player.js:139` | left out: nothing moves; the next step sounds as before |
| Flying | Taking off | F, or Space twice | `fly_up` | `src/sound.js:138` | done |
| Flying | The rush of the air | by speed and height | `wind_fly` | `src/sound.js:139` | done |
| Flying | Fast, like superman | the burst at W twice, then the roar | `fly_burst` `wind_fast` | `src/sound.js:138` | done |
| Flying | A sharp turn | over 13 m/s2 across | `fly_turn` | `src/sound.js:140` | done |
| Flying | Coming down | soft or hard, by the speed of the fall | `land_soft` `land_hard` | `src/sound.js:141` | done |
| Flying | The word that lets one fly | typed | `cheat` | `src/cheat.js:23` | done |
| Bicycle | Getting on |  | `bike_stand` | `src/sound.js:123` | done |
| Bicycle | Leaving it, putting it into a dock |  | `bike_stand` `bike_dock` | `src/sound.js:123` | done |
| Bicycle | Tyres, chain, freewheel | by speed; the freewheel when nobody pedals | `bike_tyre` `bike_chain` `bike_free` | `src/sound.js:124` | done |
| Bicycle | The motor of an electric one | while it helps | `bike_motor` | `src/sound.js:124` | done |
| Bicycle | The player's own bell |  | - | `src/player.js:140` | left out: there is no key for a bell |
| Bicycle | Other cyclists | going by; a bell for who stands in the way | `bike_free` `bike_bell` | `src/sound.js:162` | done |
| Own car | Getting in and out | door open, shut | `car_open` `car_close` | `src/sound.js:126` | done |
| Own car | Starting |  | `car_start` | `src/sound.js:127` | done |
| Own car | Engine | by speed, gear and load | `car_idle` `car_run` | `src/sound.js:130` | done |
| Own car | Tyres | dry or wet | `tyre_dry` `tyre_wet` | `src/sound.js:130` | done |
| Own car | Hard braking, a sharp bend |  | `car_brake` | `src/sound.js:131` | done |
| Own car | A kerb |  | `car_kerb` | `src/driving.js:169` | done |
| Own car | A wall, another car | by speed | `car_bump` | `src/driving.js:171` | done |
| Own car | A horn of one's own |  | - | `src/driving.js:143` | left out: there is no key for it |
| Traffic | Cars and vans | standing with the engine on, going by, with Doppler | `car_idle` `car_electric` `tyre_dry` `tyre_wet` | `src/sound-rules.js:37` | done |
| Traffic | Trucks and buses | by speed | `diesel_idle` `diesel_run` | `src/sound-rules.js:39` | done |
| Traffic | Buses at a stop | brake, doors, every third one kneels | `air_brake` `bus_door` `bus_kneel` | `src/sound.js:156` | done |
| Traffic | Braking | softly | `car_brake` `air_brake` | `src/sound.js:157` | done |
| Traffic | The horn | who has stood for 70 s; once in 45 to 110 s at most | `horn` | `src/sound.js:158` | done |
| Traffic | Parked cars |  | - | `src/sound.js:154` | left out: their engines are off |
| Traffic | Lights for cars |  | - | `src/signals.js:46` | left out: the real ones are silent |
| Traffic | Signals for walkers | fast ticks for walk, slow ones for wait, within 15 m | `walk_tick` `walk_wait` | `src/sound.js:203` | done |
| Trolley | Rolling and motor | by speed, outside and within | `tram_roll` `tram_motor` | `src/sound.js:181` | done |
| Trolley | Brakes |  | `tram_brake` `air_brake` | `src/sound.js:182` | done |
| Trolley | Doors | open and shut, a tone of our own before | `tram_door` `tram_chime` | `src/sound.js:183` | done |
| Trolley | The bell | at leaving; our own two strokes | `tram_bell` | `src/sound.js:184` | done |
| Trolley | Announcements |  | - | `src/sound.js:175` | left out: the real voice and words are the agency's; where the car goes is written in it |
| Trolley | In the tunnel |  | - | `src/sound.js:178` | left out: nobody gets down there; the train fades with the distance |
| Doors | Glass, wood, steel, sliding | opening; shutting at the latch; also when others go through | `door_glass_open` `door_glass_close` `door_wood_open` `door_wood_close` `door_steel_open` `door_steel_close` `door_slide` | `src/sound.js:220` | done |
| Doors | Revolving doors, gates |  | - | `src/sound-rules.js:75` | left out: none of them turns in the game: they stand open |
| Doors | Lift | its doors, the ride, the arrival, the buttons | `lift_door` `lift_ride` `lift_arrive` `ui_click` | `src/sound.js:227` | done |
| People | Steps of others | the three nearest within 9 m | `step_pave` | `src/sound.js:161` | done |
| People | Murmur | from three people on, by how many | `murmur` | `src/sound.js:169` | done |
| People | Talk and laughter of others | who stands near by; laughter seldom | `syl_plain` `syl_nose` `syl_air` `talk` `laugh` | `src/sound.js:170` | done |
| People | Who speaks to the player | syllables without words; wind and beds step back | `talk` | `src/happenings/index.js:355` | done |
| People | In the buildings | murmur and talk by how many are near | `murmur` `talk` | `src/sound.js:228` | done |
| Animals | Pigeons, sparrows, gulls taking off | startled | `wings` | `src/birds.js:1113` | done |
| Animals | Geese | when one comes too near | `goose` | `src/birds.js:1178` | done |
| Animals | Squirrels | up a trunk | `squirrel` | `src/birds.js:1231` | done |
| Animals | Song birds | by day, most in the early morning, more under trees | `bird` | `src/sound.js:202` | done |
| Animals | Crickets | at night, not in winter | `crickets` | `src/sound.js:201` | done |
| Animals | Dogs | the dog park's, the lost one that comes along | `bark` | `src/sound.js:259` | done |
| Outdoors | Wind | next to nothing on a calm day, a gust when it pleases, minutes apart; more in the wet, on roofs, on the bridge, by the river | `air` | `src/sound.js:198` | done |
| Outdoors | Leaves | near trees, when a gust goes through them | `leaves` | `src/sound.js:199` | done |
| Outdoors | The river | within 75 m of a bank | `river` | `src/sound.js:200` | done |
| Outdoors | The fountain at 640 Commonwealth Avenue |  | `fountain` | `src/sound.js:200` | done |
| Outdoors | Wet ground | tyres; the music gets its drops | `tyre_wet` | `src/sound-rules.js:39` | done |
| Outdoors | Rain, thunder |  | - | `src/weather.js:1` | left out: the game has wet ground and mist but no rain that falls |
| Outdoors | Mist | the music gets duller | - | `src/music-score.js:4` | done |
| Outdoors | Boats, bridges, flags, banners |  | - | `src/streets/water-life.js:9` | left out: farther than one hears, or in the wind anyway |
| Outdoors | Lamps, lit windows, the sign over Kenmore |  | - | `src/roof-sign.js:16` | left out: their hum would be under the street's noise |
| Rooms | Air of a room | by its use: library quiet, hall, kitchen, plant room | `room_quiet` `room_air` | `src/sound.js:226` | done |
| Rooms | Pool | the hall and somebody splashing | `pool` `splash` | `src/sound-rules.js:55` | done |
| Rooms | Gym, courts, weights | weights set down, a ball, shoes | `clank` `ball` `squeak` | `src/sound-rules.js:54` | done |
| Rooms | Cafes and dining halls | dishes | `dishes` | `src/sound-rules.js:56` | done |
| Rooms | Libraries, offices, classrooms | a page, a keyboard | `page` `typing` | `src/sound-rules.js:57` | done |
| Rooms | Practice rooms | somebody behind the wall | `practice` | `src/sound.js:230` | done |
| Rooms | Chapel | the organ, now and then | `organ` | `src/sound-rules.js:61` | done |
| Rooms | Machines: treadmills, washers, vending, boilers, fire | near them, the nearest of each sort | `treadmill` `washer` `hum` `fire` `room_air` | `src/sound-rules.js:69` | done |
| Rooms | Coffee machine, copier, clock, weights, dishwasher | now and then | `coffee` `copier` `clock` `clank` `dishes` | `src/sound-rules.js:72` | done |
| Rooms | Pianos, drums, televisions, showers |  | - | `src/sound-rules.js:74` | left out: nobody uses them; the reasons are in SILENT |
| Arena | The crowd | by how full it is, louder when it cheers | `crowd` `cheer` `claps` | `src/sound.js:240` | done |
| Arena | The game | skates, puck, whistle, horn at a goal | `skates` `puck` `whistle` `goal_horn` | `src/sound.js:241` | done |
| Happenings | The egg drop | as each egg lands | `egg` `cheer` `laugh` `claps` | `src/sound.js:254` | done |
| Happenings | The film crew | before each take | `clapper` `megaphone` | `src/sound.js:255` | done |
| Happenings | All others | see HAPPENING: club tables, busker, census, alarm, tour, beach, film night, market, brass, dogs, the line at the arena | `murmur` `talk` `laugh` `guitar` `squirrel` `alarm` `megaphone` `ball` `film` `page` `brass` `bark` `crowd` | `src/sound-rules.js:81` | done |
| Errands | Taking one, a step, done |  | `errand_take` `errand_step` `errand_done` | `src/sound.js:258` | done |
| Errands | Each errand's own thing | at each step | `page` `dishes` `bark` `clank` `bike_stand` | `src/sound-rules.js:101` | done |
| Errands | Giving one up |  | `ui_close` | `src/sound.js:258` | done |
| Passport | A stamp, a gift, an event seen, an errand |  | `stamp` `gift` `errand_done` | `src/sound.js:86` | done |
| Passport | Opening, turning a page, closing | B | `page` `ui_close` | `src/sound.js:264` | done |
| Map from above | Opening, choosing, closing | M | `ui_open` `ui_close` `ui_click` | `src/sound.js:265` | done |
| Funny | Everybody's own voice | a line on the screen: length and mood of the line; whispered in a library | `syl_plain` `syl_nose` `syl_air` `syl_whisper` | `src/sound-funny.js:16` | done |
| Funny | Bumping into somebody |  | `oof` | `src/sound.js:98` | done |
| Funny | Standing in somebody's way | he had to stop | `huff` | `src/sound.js:98` | done |
| Funny | Flying past low | under 14 m, over 10 m/s, somebody within 12 m | `gasp` `oooh` | `src/sound.js:99` | done |
| Funny | Flying off fast beside somebody | fades away | `scream` | `src/sound.js:138` | done |
| Funny | Landing beside somebody | within 4 m | `yelp` | `src/sound.js:141` | done |
| Funny | Landing from very high | over 25 m/s | `boing` | `src/sound.js:141` | done |
| Funny | A sneeze, and a wish from somebody else | now and then | `sneeze` `bless` | `src/sound-funny.js:59` | done |
| Funny | Hiccups | three or four in a row | `hiccup` | `src/sound-funny.js:28` | done |
| Funny | A yawn that goes round | 5:30 to 10:00 | `yawn` | `src/sound-funny.js:29` | done |
| Funny | Giggling, humming out of tune, whistling | now and then | `giggle` `hum_tune` `whistle_tune` | `src/sound-funny.js:30` | done |
| Funny | Slurping and chewing | in cafes and dining halls | `slurp` `chew` | `src/sound-funny.js:31` | done |
| Funny | The player's stomach | 11:00 to 12:40 | `rumble` | `src/sound-funny.js:32` | done |
| Funny | Snoring in the library | stops with a snort when one comes near | `snore` `snort` | `src/sound-funny.js:55` | done |
| Funny | Bored in class and office |  | `bored` | `src/sound-funny.js:32` | done |
| Funny | A sigh in the lift | when it has been going for 2.4 s | `sigh` | `src/sound.js:101` | done |
| Funny | A tiny cheer | the bicycle is put away and somebody sees it | `yay` | `src/sound.js:123` | done |
| Funny | A cyclist's fright | in place of the bell | `whoa` | `src/sound.js:162` | done |
| Funny | The busker's wrong note | near him | `wrong_note` | `src/sound-funny.js:33` | done |
| Funny | A driver's small sad horn | who has stood for 25 s | `sad_horn` | `src/sound-funny.js:33` | done |
| Funny | The player: taking off, full speed, walls |  | `hup` `wheee` `ow` | `src/sound.js:101` | done |
| Funny | A grunt at a jump |  | - | `src/player.js:141` | left out: there is no jump; it is at taking off |
| Funny | Geese like a brass band, an offended pigeon, a cheeky squirrel | in place of the plain sound, now and then | `honk_band` `coo_huff` `cheeky` | `src/sound.js:83` | done |
| Funny | A turkey's gobble | asked for by name | `gobble` | `src/sound-rules.js:108` | done |
| Encounters | Whatever is asked for by name | ctx.sound?.play(name, x, y, z) | `bark` `goose` `wings` `bird` `squirrel` `talk` `laugh` `cheer` `gift` `bike_bell` `whistle` `page` `car_bump` `splash` | `src/sound-rules.js:107` | done |
| Encounters | Animals, voices and things of the encounters | their own names in WORDS; the lines on the card are babbled as all others | `cat_meow` `cat_purr` `hawk_cry` `bin_rattle` `cheeky` `squeak` `snore` `land_soft` `breath` `coo_huff` `gobble` `oooh` `yay` `syl_nose` `syl_whisper` `huff` `clank` `typing` `clapper` `rumble` | `src/sound-rules.js:111` | done |
| Menu | Buttons | once the player has been in | `ui_click` | `src/sound.js:48` | done |
| Menu | Before the first Play |  | - | `src/sound.js:1` | left out: browsers allow no sound before a press, and nothing is loaded that early |
| Menu | The effects slider | a bird, to hear how loud | `bird` | `src/sound.js:45` | done |
| Keys | Hour, day speed, puddles, shadows, quality |  | - | `src/daynight.js:72` | left out: tools for looking; what they change is heard in the music and the birds |
| Music | One piece without an end | layers by hour, wet ground, mist, gusts, height, speed, inside | - | `src/music-score.js:44` | done |
<!-- /table -->

## Checks

`node --expose-gc tools/test_sound.mjs` (in `npm test`). By numbers in Chromium on the NVIDIA card, 30 December 2026: 41 loops without a step at their seam;
standing outdoors music about -30 dB, wind -31 dB (RMS); flying fast wind -21, music -25, together at most 0.64 of full; with both sliders at the top it stays
under full. A 30 s walk: -27 LUFS, peak -11 dB. Cost on the main thread with the processor slowed 4x: 0.11 ms a picture, at most 2.4 ms; off: 0.01 ms.

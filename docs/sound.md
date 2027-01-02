# Sound

Nobody who made this could hear it: levels, seams and rhythm were checked by numbers. **Listen to it at `/dev/sounds.html`** (`npm run dev`): every effect,
and the music and the wind with switches for hour, wet ground, mist, inside, speed and height.

Everything is synthesized by `npm run sounds` from noise and sines with fixed seeds. No recording, no known tune, no real chime, announcement or fight song.

## How it works

- `src/sound.js` comes by itself after Play and looks at what the others show anyway: bodies on the street, doors, trains, the player's state. Ten times a
  second it looks round; in between it only waits for a footfall (the gait phase of the figure's legs). The game does not know it, and if it fails it goes quiet.
- What cannot be seen from outside: `cue(name, x, z, n)` in `src/sound-cue.js`, or `ctx.sound?.play(name, x, y, z)` (names: `WORDS` in `src/sound-rules.js`,
  or any sound that does not go on for ever; an unknown name is silent).
- At most 28 voices: 10 things that go on, 6 that happen, 12 notes. The loudest at the player's ear win. The nodes are kept and used again.
- Files: `public/sound/street|air|music.mp3` after Play, `inside` in the first building, `events` near a happening or in the arena on a game night.
  `funny` a little after the first. 3.3 MB in all, 70 MB unpacked if all are there. MP3 at 32 kHz mono, which Chrome, Firefox and Safari decode.
- The music begins in the start menu, at the first click or key (browsers allow nothing before; where they do, at once), and goes on into the game without a break:
  `src/menu-music.js`, whose context and voices `src/sound.js` takes over. With the menu open over the game the music goes on alone.
- Sound sleeps (the AudioContext too) when it is off or the page hidden.
- Settings page: all sound off or on, music, effects (`#menu-sound`); off or on also on the start screen, in the menu of the game, and by **X** anywhere (every button with `data-sound`; X says so in `#notice`). Off is silent within 30 ms, the sliders keep their values. Kept in `localStorage` as `busimulator.sound`.

## Music

One piece without an end (`src/music-score.js`): nine layers over the same bars (72 beats a minute), written bar by bar from the hour and the number of
the bar. The state of the world moves only the loudness of the layers, over seconds: drops when the ground is wet, duller in mist, wide and high in the air,
softer and duller inside. The rain itself is not in it: that is an effect (`rain`), and it falls when it is seen to.

The sounds of the pages, the book and the errands are felt-soft notes of F, G, A, C and D, which go with every bar of it.

## Wind

`createWind()` in `src/sound-rules.js`. On the ground there is next to nothing of it (owner, 30 December 2026: "wind is too loud"): on a calm day a gust
comes when it pleases, 50 to 190 s apart, each of another length, height and colour, and still stays under the music; more often in the wet, on roofs, on the
bridge. In the air it blows all the time, and the rush grows with speed and height. No sine and nothing with a period moves a loudness here: the
ear finds every pattern. The leaves one sees go by `src/wind.js`, which is not heard. By numbers: `node tools/sound/listen.mjs` (what every layer comes to at a place).

## Rain

One loop, `rain`, while the evening shower falls (`src/weather.js`: 18:09 to 19:00, or `?rain=1`). `shower()` in `src/sound-rules.js` says how loud and how dull: whole in the
open, duller under a canopy (`isCovered` in `src/shower.js`, the same roofs that keep the rain off), in a car, in a trolley, and hardly there in a room, a little more at an open
door. Snow makes none. On Marsh Plaza at 18:24, in the open, the shower at its full strength and both volumes as they are at first, it stays some 13 dB under the
music (`tools/test_sound.mjs`). It has no waves and no hiss, and melts into another part of itself as the wind does.

## No patterns, no noise

The owner on Marsh Plaza, 30 December 2026: "the sounds always come back to a murmring sound in waves, sounds like noise ... its in patterns very repetitive". It
was three things: wind and leaves on two sines (15 and 6 s), a murmur of six seconds that came round and round, and all three louder than the music. So:

- Nothing that sounds by itself has a beat: `pause(mean)` and `gap(least, most)` in `src/sound-rules.js` give the time till the next one (mostly soon, now and
  then not for long). Only what has a beat in truth keeps it: a clock, the signal at a crossing, legs, engines, tunes.
- Noises that go on (`MELTS`) melt into another part of themselves after some seconds, at random (`melt` in `src/sound-engine.js`), and are 6 to 12 s long.
- No bed of murmur. Where people are, one of them says something, often another answers, then nobody for a while (`TALKS` in `src/sound.js`; `voices` of a
  happening). Everybody keeps his voice as long as he stands there.
- Voices are high and bright, 240 to 370 Hz with small mouths (`size` in `tools/sound/dsp.mjs`), without vibrato, breath or echo: the low ones were "creepy".
- `node tools/test_sound.mjs` works out ten minutes on a small plaza (`tools/sound/plaza.mjs`) and fails when noise comes near the music, when the loudness has a
  period, or when voices or birds have a beat. `node tools/sound/listen.mjs --mp3 file` does the same in the whole world, layer by layer.

## Footsteps

The owner, 30 December 2026: they are "a bit loud", "too repetitive, they should be random because not every step is the same", "they both sound bad". They were four
or five takes of one recipe with a sine in it. Now nothing is a finished step any more: `src/footsteps.js` puts each one together from small pieces, all of them noise,
coloured and shaped (`tools/sound/effects.mjs`), eight to ten takes of each.

- Walking: a dull heel, the sole that rolls over the ground, the toes about a tenth of a second later (a fifth of the time between two steps), and what the ground adds
  (sand on paving, a swish in grass, stones, boards that give, a wet splash). Running, and up a stair: the forefoot, once, a slip of the sole, now and then the
  toes as they leave. The jog of W (3 m/s) runs, as it is drawn. Grass and gravel give twice in each step.
- Each piece has its own moment, pitch, loudness and dullness. No take comes again within three steps, no combination within 64. Left and right are not quite the same foot;
  about one step in five drags, is light or finds grit; weight, tone and dragging drift over some twenty steps.
- All pieces of a step have one voice (`E.step`), and a step never takes another sound's voice away.
- Others wear shoes of their own (`shoesOf`), softer than the player's, and are heard on the ground they walk on.
- Down from the air: two feet, one after the other, on that ground.
- What is published: a step's sound is broadband, the heel and the toes that slap down about 100 ms later are its two parts (Ekimov and Sabatier, J. Acoust. Soc. Am. 120,
  2006, as summarised; the paper itself was not read). No recording was used.
- `node tools/sound/steps.mjs [file.mp3]` measures the steps alone, through the game's own code. On paving, usual sliders, before and now: strolling -37 and -45 dB RMS, W -30
  and -43, with Shift -30 and -38 (the music about -35). Of the 50 steps before each one the likest was like it by 0.97, now by 0.72 to 0.75 (1: the same).

## The bicycle

The owner, 30 December 2026: "the bell sounds weird on the bike and the pedal sound is weird". The bell had two tones 23 Hz apart, which made it warble like an
alarm, and struck two or three times within 0.17 s; the chain was sixteen clicks a second of two pitches in turn, and the tyres were louder than the music. Now:

- The bell: a small cup, tones at 3 to 7 kHz that are no multiples of each other, struck twice 0.2 s apart, gone after a second; four takes. Others ring rarely.
- The chain: a soft whirr that follows the cranks (`turn` of `player.bikePace`). The freewheel only while nobody pedals: three sounds with 12, 26 and 56 ticks a
  second (`freewheel` in `src/sound-rules.js`), so its pitch stays and the ticks follow the wheel. The tyres by speed and ground (`TYRES`). The motor while it helps.
- `node tools/test_sound.mjs` rides one (`tools/sound/trips.mjs`): what is heard when, all of it under the music, silent when he stands.

## The car

Until 30 December 2026 one heard nothing of one's own car but its doors: the starter waited for a moment that never came (`now > 1e9`), and engine, tyres and
brakes waited for the starter. The engine there was lay under 330 Hz besides, which a laptop's speakers do not give back. Now (`self()` in `src/sound.js`):

- Door, starter, idle; out again: engine off, door. `steps` counts them; if the starter's file is not there yet, it waits for it.
- The motor and the tyres on asphalt (owner, 31 December 2026: recorded, not made up): `src/car-sound.js` runs `makeCarVoice` (`src/car-voice.js`) in the browser's sound thread.
  Which recordings a model has, how large its engine is and what it stands on: `src/car-voices.js` (`VOICES`, `TYRES`: no two alike). A piece of the recording that turned at the
  right speed is sought, laid on the beat of the one before it, and sinks into the next, so nothing comes round again. The Yesterling is electric: a scooter's motor, a Tesla coil,
  arcs when one floors it, a roar of plasma in the air (`air`, `thrust`). `src/driving.js` says what the pedals do (`gas`, `brake`, `hand`, `hard`), `rubber` how the tyres slide.
- Files: `npm run sounds:cars` (`tools/make_car_sounds.mjs`, 15 s) -> `public/sound/cars/`, `src/car-clips.js`. Fetched when somebody gets in, 250 to 700 KB. In the text of
  `makeCarVoice` nothing from outside it may be used: it goes into the thread as text. `node tools/test_car_sound.mjs` runs each one that way.
- Where a browser can do none of it, the older motor: four made sounds (`motorAt`), and `slide`. On brick, on grass and in the wet the made sounds of tyres (`WHEELS`) lie over it.
- Others: the motor when they pull away, brakes that sing now and then at a light, a short cry when one has to stop hard within 22 m.
- `node tools/test_sound.mjs` drives one round (`drive` in `tools/sound/trips.mjs`).

## The horns

E at the wheel is the horn, twice quickly (0.34 s) its tune (owner, 31 December 2026); F gets out. All are recordings of real horns, put to the right pitch: `tools/sound/horn-voices.mjs`
says which model has what, `horn-tunes.mjs` has the tunes, all long out of copyright. Heard one by one on the listening page (`node tools/sound/page.mjs <dir>`).

- The horn is one chord in the key of the tune, as long as the key is down. The train's horn only on the Clomper, the Dollop, the buses, the Wobblet and the Gumdrip. The Dirgel
  has an organ whose notes join one after the other, and Bach's toccata; the Bobbelo's chord is the one its toccata by Widor grows out of. The Yesterling's is a synthesizer's.
- A tune plays by itself to its end; E stops it, and so does getting out. The music makes room for it.
- Others honk (`createHonking` in `src/horns.js`) when the player stands in their way for 3.5 to 8 s or cuts in, and seldom after standing for 70 s; one in five gets an answer. The
  same car at most every 22 s, each with its own horn (`modelAt` in `src/traffic.js`).
- Whoever stands within 13 m of the player's horn sometimes jumps or laughs; at a tune mostly laughs.
- A bike: R is the bell, twice quickly an old car's ahooga, as it was recorded.
- `node tools/test_horn_tunes.mjs`: is each tune in tune; `node tools/test_car_sound.mjs`: the files, the voices, the key.

## Funny

`src/sound-funny.js`. Whoever says a line says it in gibberish of his own: 24 syllables (plain, through the nose, soft, under one's breath) put together by the
length and the mood of the line (question, shouting, whispering, bored, excited), with a pitch, a speed and a mumble that belong to that person. No words, no
language. Around it noises: some answer what happens (oof, gasp, yelp, boing), some just happen (a sneeze and its wish, a yawn that goes round, snoring in the
library). Each has a pause of its own, none comes twice in a row, and the ones that just happen keep 10 to 20 s between them. A new one: a line in
`JUST_SO` or `REACTIONS`, its sound in `tools/sound/funny.mjs`, a row in `tools/sound/rows.mjs`.

## Everything, and what is left out

Written by `node tools/sound_table.mjs` from `tools/sound/rows.mjs`; the test holds the rows against the code.

<!-- table -->
| Area | Thing | When | Sounds | Hook | Status |
|---|---|---|---|---|---|
| Player | Steps, walking and running | each foot, from the gait phase of the legs; put together anew each time (src/footsteps.js) | `step_heel` `step_sole` `step_toe` `step_fore` `step_wet` `step_pave` `step_brick` `step_grass` `step_gravel` `step_tile` `step_wood` `step_carpet` `step_soft` | `src/sound.js:128` | done |
| Player | What is underfoot outdoors | at a step: road, brick, lawn, path, gravel | `step_grass` `step_brick` `step_gravel` | `src/sound-ground.js:16` | done |
| Player | What is underfoot indoors | by the material of the room's floor | `step_wood` `step_carpet` `step_tile` `step_soft` | `src/interiors-make.js:275` | done |
| Player | Steps on stairs | as on the floor they belong to; up on the toes, down heavier | `step_tile` `step_fore` | `src/sound.js:118` | done |
| Player | Shoes on a court | now and then when running in the gym | `squeak` | `src/sound.js:128` | done |
| Player | Out of breath | after 13 s of running, until rested | `breath` | `src/sound.js:139` | done |
| Player | Sitting down, getting up | in a trolley, on a bench, a wall, steps, the ground | `sit` | `src/sound.js:259` | done |
| Player | Jumping |  | - | `src/player.js:160` | left out: there is no jump in the game; Space is for flying |
| Player | Changing the character |  | - | `src/player.js:157` | left out: nothing moves; the next step sounds as before |
| Flying | Taking off | F, or Space twice | `fly_up` | `src/sound.js:176` | done |
| Flying | The rush of the air | by speed and height | `wind_fly` | `src/sound.js:177` | done |
| Flying | Fast, like superman | the burst at W twice, then the roar | `fly_burst` `wind_fast` | `src/sound.js:176` | done |
| Flying | A sharp turn | over 13 m/s2 across | `fly_turn` | `src/sound.js:178` | done |
| Flying | Coming down | soft or hard, by the speed of the fall | `land_soft` `land_hard` | `src/sound.js:179` | done |
| Flying | The word that lets one fly | typed | `cheat` | `src/cheat.js:23` | done |
| Bicycle | Getting on |  | `bike_stand` | `src/sound.js:142` | done |
| Bicycle | Leaving it, putting it into a dock |  | `bike_stand` `bike_dock` | `src/sound.js:142` | done |
| Bicycle | Tyres, chain, freewheel | by speed and ground; the chain by the cranks, the freewheel by the wheel when nobody pedals | `bike_tyre` `bike_brick` `bike_chain` `bike_free_slow` `bike_free` `bike_free_fast` | `src/sound.js:145` | done |
| Bicycle | Braking | a soft rub | `bike_brake` | `src/sound.js:147` | done |
| Bicycle | The motor of an electric one | while it helps | `bike_motor` | `src/sound.js:146` | done |
| Bicycle | The player's own bell | R; twice quickly an old car's ahooga | `bike_bell` | `src/sound.js:87` | done |
| Bicycle | Other cyclists | going by; a bell for who stands in the way | `bike_free` `bike_bell` | `src/sound.js:214` | done |
| Own car | Getting in and out | door open, shut | `car_open` `car_close` | `src/sound.js:159` | done |
| Own car | Starting, switching off, engine | recorded engines, each model its own mixture, by revs and foot; the electric one a motor, a Tesla coil and arcs | - | `src/car-sound.js:27` | done |
| Own car | Tyres that slide | recorded squeals, each model its own, deeper the heavier: standing wheels, bends, spinning | - | `src/car-voice.js:86` | done |
| Own car | Where a browser cannot make them | an older, simpler motor | `car_start` `car_stop` `car_idle` `car_low` `car_mid` `car_high` `car_skid` | `src/sound.js:168` | done |
| Own car | The brakes | they sing a little when it comes to a stop gently | `car_squeal` | `src/sound.js:169` | done |
| Own car | Tyres | by speed and ground; wet | `tyre_dry` `tyre_wet` `tyre_brick` `tyre_grass` | `src/sound.js:164` | done |
| Own car | A kerb | one an axle, by how hard | `car_kerb` | `src/driving.js:163` | done |
| Own car | A wall, another car | by speed | `car_bump` | `src/driving.js:198` | done |
| Own car | The horn | E: each model its own chord, as long as it is held; twice quickly: its tune | - | `src/car-sound.js:65` | done |
| Funny | Whoever stands near a horn | jumps or laughs, now and then | `yelp` `gasp` `laugh` | `src/sound.js:187` | done |
| Traffic | Cars and vans | standing with the engine on, going by, with Doppler | `car_idle` `car_electric` `tyre_dry` `tyre_wet` | `src/sound-rules.js:46` | done |
| Traffic | Trucks and buses | by speed | `diesel_idle` `diesel_run` | `src/sound-rules.js:48` | done |
| Traffic | Buses at a stop | brake, doors, every third one kneels | `air_brake` `bus_door` `bus_kneel` | `src/sound.js:204` | done |
| Traffic | Braking | now and then at a light; the tyres when one has to stop hard close by | `car_squeal` `car_brake` `car_chirp` `air_brake` | `src/sound.js:207` | done |
| Traffic | Pulling away | the motor | `car_low` `car_mid` | `src/sound.js:218` | done |
| Traffic | The horn | the player stands in its way or cuts in; who has stood for 70 s, seldom; now and then another answers | - | `src/sound.js:192` | done |
| Traffic | Parked cars |  | - | `src/sound.js:202` | left out: their engines are off |
| Traffic | Lights for cars |  | - | `src/signals.js:46` | left out: the real ones are silent |
| Traffic | Signals for walkers | fast ticks for walk, slow ones for wait, within 15 m | `walk_tick` `walk_wait` | `src/sound.js:274` | done |
| Trolley | Rolling and motor | by speed, outside and within | `tram_roll` `tram_motor` | `src/sound.js:251` | done |
| Trolley | Brakes |  | `tram_brake` `air_brake` | `src/sound.js:252` | done |
| Trolley | Doors | open and shut, a tone of our own before | `tram_door` `tram_chime` | `src/sound.js:253` | done |
| Trolley | The bell | at leaving; our own two strokes | `tram_bell` | `src/sound.js:254` | done |
| Trolley | Announcements |  | - | `src/sound.js:245` | left out: the real voice and words are the agency's; where the car goes is written in it |
| Trolley | In the tunnel |  | - | `src/sound.js:248` | left out: nobody gets down there; the train fades with the distance |
| Doors | Glass, wood, steel, sliding | opening; shutting at the latch; also when others go through | `door_glass_open` `door_glass_close` `door_wood_open` `door_wood_close` `door_steel_open` `door_steel_close` `door_slide` | `src/sound.js:291` | done |
| Doors | Revolving doors, gates |  | - | `src/sound-rules.js:109` | left out: none of them turns in the game: they stand open |
| Doors | Lift | its doors, the ride, the arrival, the buttons | `lift_door` `lift_ride` `lift_arrive` `ui_click` | `src/sound.js:298` | done |
| People | Steps of others | the three nearest within 9 m, each in shoes of his own | `step_pave` `step_heel` `step_sole` `step_toe` `step_fore` | `src/sound.js:227` | done |
| People | People who talk with each other | from two on: one says something, often another answers, then a pause; oftener where many are; everybody keeps his voice | `talk` `laugh` `giggle` | `src/sound.js:231` | done |
| People | Who speaks to the player | syllables without words; wind and beds step back | `talk` | `src/happenings/index.js:360` | done |
| People | In the buildings | they talk with each other, by how many are near | `talk` | `src/sound.js:299` | done |
| Animals | Pigeons, sparrows, gulls taking off | startled | `wings` | `src/birds.js:1113` | done |
| Animals | Geese | when one comes too near | `goose` | `src/birds.js:1178` | done |
| Animals | Squirrels | up a trunk | `squirrel` | `src/birds.js:1231` | done |
| Animals | Song birds | by day, most in the early morning, more under trees | `bird` | `src/sound.js:273` | done |
| Animals | Crickets | at night, not in winter | `crickets` | `src/sound.js:272` | done |
| Animals | Dogs | the dog park's, the lost one that comes along | `bark` | `src/sound.js:331` | done |
| Outdoors | Wind | next to nothing on a calm day, a gust when it pleases, minutes apart; more in the wet, on roofs, on the bridge, by the river | `air` | `src/sound.js:268` | done |
| Outdoors | Leaves | near trees, when a gust goes through them | `leaves` | `src/sound.js:270` | done |
| Outdoors | The river | within 75 m of a bank | `river` | `src/sound.js:271` | done |
| Outdoors | The fountain at 640 Commonwealth Avenue |  | `fountain` | `src/sound.js:271` | done |
| Outdoors | Wet ground | tyres; the music gets its drops | `tyre_wet` | `src/sound-rules.js:48` | done |
| Outdoors | Rain | while the evening shower falls; duller under a roof, in a car, in a trolley; far off in a room; none by snow | `rain` | `src/sound.js:269` | done |
| Outdoors | Thunder |  | - | `src/weather.js:17` | left out: the shower is a light one, out of a sky with the sun in it |
| Outdoors | Mist | the music gets duller | - | `src/music-score.js:4` | done |
| Outdoors | Boats, bridges, flags, banners |  | - | `src/streets/water-life.js:10` | left out: farther than one hears, or in the wind anyway |
| Outdoors | Lamps, lit windows, the sign over Kenmore |  | - | `src/roof-sign.js:17` | left out: their hum would be under the street's noise |
| Outdoors | The oars of the player's boat | each time the blades go in; louder when he gives all he has | `splash` | `src/sound.js:92` | done |
| Rooms | Air of a room | by its use: library quiet, hall, kitchen, plant room | `room_quiet` `room_air` | `src/sound.js:297` | done |
| Rooms | Pool | the hall and somebody splashing | `pool` `splash` | `src/sound-rules.js:89` | done |
| Rooms | Gym, courts, weights | weights set down, a ball, shoes | `clank` `ball` `squeak` | `src/sound-rules.js:88` | done |
| Rooms | Cafes and dining halls | dishes | `dishes` | `src/sound-rules.js:90` | done |
| Rooms | Libraries, offices, classrooms | a page, a keyboard | `page` `typing` | `src/sound-rules.js:91` | done |
| Rooms | Practice rooms | somebody behind the wall | `practice` | `src/sound.js:301` | done |
| Rooms | Chapel | the organ, now and then | `organ` | `src/sound-rules.js:95` | done |
| Rooms | Machines: treadmills, washers, vending, boilers, fire | near them, the nearest of each sort | `treadmill` `washer` `hum` `fire` `room_air` | `src/sound-rules.js:103` | done |
| Rooms | Coffee machine, copier, clock, weights, dishwasher | now and then | `coffee` `copier` `clock` `clank` `dishes` | `src/sound-rules.js:106` | done |
| Rooms | Pianos, drums, televisions, showers |  | - | `src/sound-rules.js:108` | left out: nobody uses them; the reasons are in SILENT |
| Arena | The crowd | by how full it is, louder when it cheers | `crowd` `cheer` `claps` | `src/sound.js:311` | done |
| Arena | The game | skates, puck, whistle, horn at a goal | `skates` `puck` `whistle` `goal_horn` | `src/sound.js:312` | done |
| Arena | Five shots at the goalkeeper | whistle to begin, the puck, horn and cheer for a goal, else a gasp, a sigh or the post | `whistle` `puck` `goal_horn` `cheer` `gasp` `sigh` `clank` | `src/arena/shoot-view.js:21` | done |
| Happenings | The egg drop | as each egg lands | `egg` `cheer` `laugh` `claps` | `src/sound.js:326` | done |
| Happenings | The film crew | before each take | `clapper` `megaphone` | `src/sound.js:327` | done |
| Happenings | All others | see HAPPENING: club tables, club fair, busker, census, alarm, tour, beach, film night, market, brass, dogs, the line at the arena, the tea before the library | `talk` `laugh` `guitar` `squirrel` `alarm` `megaphone` `ball` `film` `page` `brass` `bark` `crowd` | `src/sound-rules.js:115` | done |
| Errands | Taking one, a step, done |  | `errand_take` `errand_step` `errand_done` | `src/sound.js:330` | done |
| Errands | Each errand's own thing | at each step | `page` `dishes` `bark` `clank` `bike_stand` | `src/sound-rules.js:138` | done |
| Errands | Giving one up |  | `ui_close` | `src/sound.js:330` | done |
| Passport | A stamp, a gift, an event seen, an errand |  | `stamp` `gift` `errand_done` | `src/sound.js:96` | done |
| Passport | Opening, turning a page, closing | B | `page` `ui_close` | `src/sound.js:336` | done |
| Map from above | Opening, choosing, closing | M | `ui_open` `ui_close` `ui_click` | `src/sound.js:337` | done |
| Funny | Everybody's own voice | a line on the screen: length and mood of the line; whispered in a library | `syl_plain` `syl_nose` `syl_air` `syl_whisper` | `src/sound-funny.js:16` | done |
| Funny | Bumping into somebody |  | `oof` | `src/sound.js:108` | done |
| Funny | Standing in somebody's way | he had to stop | `huff` | `src/sound.js:108` | done |
| Funny | Flying past low | under 14 m, over 10 m/s, somebody within 12 m | `gasp` `oooh` | `src/sound.js:109` | done |
| Funny | Flying off fast beside somebody | fades away | `scream` | `src/sound.js:176` | done |
| Funny | Landing beside somebody | within 4 m | `yelp` | `src/sound.js:179` | done |
| Funny | Landing from very high | over 25 m/s | `boing` | `src/sound.js:179` | done |
| Funny | A sneeze, and a wish from somebody else | now and then | `sneeze` `bless` | `src/sound-funny.js:61` | done |
| Funny | Hiccups | three or four in a row | `hiccup` | `src/sound-funny.js:28` | done |
| Funny | A yawn that goes round | 5:30 to 10:00 | `yawn` | `src/sound-funny.js:29` | done |
| Funny | Giggling, humming out of tune, whistling | now and then | `giggle` `hum_tune` `whistle_tune` | `src/sound-funny.js:30` | done |
| Funny | Slurping and chewing | in cafes and dining halls | `slurp` `chew` | `src/sound-funny.js:31` | done |
| Funny | The player's stomach | 11:00 to 12:40 | `rumble` | `src/sound-funny.js:32` | done |
| Funny | Snoring in the library | stops with a snort when one comes near | `snore` `snort` | `src/sound-funny.js:57` | done |
| Funny | Bored in class and office |  | `bored` | `src/sound-funny.js:32` | done |
| Funny | A sigh in the lift | when it has been going for 2.4 s | `sigh` | `src/sound.js:111` | done |
| Funny | A tiny cheer | the bicycle is put away and somebody sees it | `yay` | `src/sound.js:142` | done |
| Funny | A cyclist's fright | in place of the bell | `whoa` | `src/sound.js:214` | done |
| Funny | The busker's wrong note | near him | `wrong_note` | `src/sound-funny.js:33` | done |
| Funny | The player: taking off, full speed, walls |  | `hup` `wheee` `ow` | `src/sound.js:111` | done |
| Funny | A grunt at a jump |  | - | `src/player.js:160` | left out: there is no jump; it is at taking off |
| Funny | Geese like a brass band, an offended pigeon, a cheeky squirrel | in place of the plain sound, now and then | `honk_band` `coo_huff` `cheeky` | `src/sound.js:93` | done |
| Funny | A turkey's gobble | asked for by name | `gobble` | `src/sound-rules.js:145` | done |
| Encounters | Whatever is asked for by name | ctx.sound?.play(name, x, y, z) | `bark` `goose` `wings` `bird` `squirrel` `talk` `laugh` `cheer` `gift` `bike_bell` `whistle` `page` `car_bump` `splash` | `src/sound-rules.js:144` | done |
| Encounters | Animals, voices and things of the encounters | their own names in WORDS; the lines on the card are babbled as all others | `cat_meow` `cat_purr` `hawk_cry` `bin_rattle` `cheeky` `squeak` `snore` `land_soft` `breath` `coo_huff` `gobble` `oooh` `yay` `syl_nose` `syl_whisper` `huff` `clank` `typing` `clapper` `rumble` | `src/sound-rules.js:148` | done |
| Gestures | The player cheers; the first who answers | the cheer begins; somebody has turned round (once a minute a line on the card instead, which is babbled) | `yay` | `src/gestures.js:77` | done |
| Gestures | Clapping | each time the hands meet | `clapper` | `src/gestures.js:157` | done |
| Menu | Buttons | once the player has been in | `ui_click` | `src/sound.js:53` | done |
| Menu | Before the first Play | the music, from the first click or key on | - | `src/menu-music.js:4` | done |
| Menu | The effects slider | a bird, to hear how loud | `bird` | `src/sound.js:50` | done |
| Keys | Hour, day speed, puddles, shadows, quality |  | - | `src/daynight.js:72` | left out: tools for looking; what they change is heard in the music and the birds |
| Music | One piece without an end | layers by hour, wet ground, mist, gusts, height, speed, inside | - | `src/music-score.js:44` | done |
<!-- /table -->

## Checks

`node --expose-gc tools/test_sound.mjs` (in `npm test`). By numbers in Chromium on the NVIDIA card, 30 December 2026: 41 loops without a step at their seam;
standing outdoors music about -30 dB, wind -31 dB (RMS); flying fast wind -21, music -25, together at most 0.64 of full; with both sliders at the top it stays
under full. A 30 s walk: -27 LUFS, peak -11 dB. Cost on the main thread with the processor slowed 4x: 0.11 ms a picture, at most 2.4 ms; off: 0.01 ms.

## Recordings of the cars, horns and organs

Cut by `tools/sound/takes.mjs` into `tools/sound/takes/`, then bent, joined and mixed by `tools/sound/horn-voices.mjs` and `src/car-voice.js`. Where no licence is named it is Creative Commons Zero.
**The two organ pieces are CC BY 4.0: wherever they can be heard, Norbert Schenk has to be named, with the licence and that they were shortened.**

| Used as | Recording | By | Licence |
|---|---|---|---|
| k5la | [AirChime K5LA](https://commons.wikimedia.org/wiki/File:AirChime_K5LA.ogg) | Wikimedia Commons | CC0 |
| p5 | [Nathan P5](https://commons.wikimedia.org/wiki/File:Nathan_P5.ogg) | Wikimedia Commons | CC0 |
| m5 | [Nathan M5](https://commons.wikimedia.org/wiki/File:Nathan_M5.ogg) | Wikimedia Commons | CC0 |
| s3l | [Leslie S-3L](https://commons.wikimedia.org/wiki/File:Leslie_S-3L.ogg) | Wikimedia Commons | CC0 |
| s5t | [Leslie S-5T](https://commons.wikimedia.org/wiki/File:Leslie_S-5T.ogg) | Wikimedia Commons | CC0 |
| pm920 | [Prime PM-920](https://commons.wikimedia.org/wiki/File:Prime_PM-920.ogg) | Wikimedia Commons | CC0 |
| e2 | [WABCO E2](https://commons.wikimedia.org/wiki/File:WABCO_E2.ogg) | Wikimedia Commons | CC0 |
| maxima | [Nissan Maxima car horn](https://freesound.org/s/331540/) | jmpeeples | CC0 |
| fiesta | [Car horn (Ford Fiesta)](https://freesound.org/s/732545/) | Jokerman83 | CC0 |
| alfa | [Honking car horn](https://freesound.org/s/457425/) | boedie | CC0 |
| ford57 | [1957 Ford with horn](https://freesound.org/s/437991/) | craigsmith | CC0 |
| longA, longB | [Long old car horns](https://freesound.org/s/479996/) | craigsmith | CC0 |
| modelt | [Model T](https://freesound.org/s/438013/) | craigsmith | CC0 |
| horn416 | [Car horn long](https://freesound.org/s/164627/) | deleted_user_2104797 | CC0 |
| horn409 | [Car horn beeps](https://freesound.org/s/254678/) | hsaunier10 | CC0 |
| oldpair | [Assorted car horns](https://freesound.org/s/438617/) | craigsmith | CC0 |
| air | [Air horn close and loud](https://freesound.org/s/174819/) | goose278 | CC0 |
| ball | [Vintage bicycle horn](https://freesound.org/s/468441/) | Breviceps | CC0 |
| ahooga | [Old car ahooga horn](https://freesound.org/s/480002/) | craigsmith | CC0 |
| ahooga2 | [Aah-oo-gah](https://freesound.org/s/438614/) | craigsmith | CC0 |
| ahooga3 | [Mini klaxon horn](https://freesound.org/s/719876/) | Mastersoundboy2005 | CC0 |
| evmotor, evdown | [Electric scooter](https://freesound.org/s/697379/) | IENBA | CC0 |
| coil | [Tesla coil, ascending](https://freesound.org/s/145506/) | Rmutt | CC0 |
| arcs | [High voltage discharge](https://freesound.org/s/415962/) | follytowers | CC0 |
| sparks | [Sparking electricity bed](https://freesound.org/s/871766/) | harrisonlace | CC0 |
| plasma | [Plasma engine](https://freesound.org/s/196266/) | Insu | CC0 |
| evstart | [Machine charge](https://freesound.org/s/375925/) | Glitchedtones | CC0 |
| corner | [Chrysler LHS tire squeal 04](https://freesound.org/s/71739/) | audible-edge | CC0 |
| burnout | [Nissan Maxima burnout](https://freesound.org/s/71740/) | audible-edge | CC0 |
| slide | [Volvo 740 GLE handbrake turn 01](https://freesound.org/s/76804/) | audible-edge | CC0 |
| slide2 | [Volvo 740 GLE handbrake turn 03](https://freesound.org/s/76806/) | audible-edge | CC0 |
| slide3 | [Nissan Maxima handbrake turn](https://freesound.org/s/71741/) | audible-edge | CC0 |
| small | [Renault Duster exhaust, engine rising](https://freesound.org/s/380717/) | semenov_nick | CC0 |
| honda, starthonda | [Honda engine start and rev](https://freesound.org/s/487553/) | thepodcastdoctor | CC0 |
| open | [mm4revvin (a small roadster)](https://freesound.org/s/861293/) | Mihacappy | CC0 |
| boxer | [WRX, exhaust sounds](https://freesound.org/s/273334/) | ulose2piranha | CC0 |
| plain, startcar | [Car starting and accelerating](https://freesound.org/s/433584/) | jackthemurray | CC0 |
| six | [2019 Porsche Cayenne slowly revving](https://freesound.org/s/840305/) | Robo9418 | CC0 |
| diesel | [VW diesel engine](https://freesound.org/s/448217/) | Evilmikie | CC0 |
| eight | [V8 engine rev](https://freesound.org/s/651534/) | overmedium | CC0 |
| coach | [Old bus, complete sequence](https://freesound.org/s/438082/) | craigsmith | CC0 |
| starttruck | [Truck, Mack diesel semi engine, start](https://freesound.org/s/453630/) | kyles | CC0 |
| saucer | [UFO flying](https://freesound.org/s/865652/) | IENBA | CC0 |
| whistle | [Small ocarina, G5 (sounds an octave higher)](https://github.com/sgossner/VCSL) | Versilian Community Sample Library | CC0 |
| brassC4, brassE4, brassGs4, brassC5, brassE5, brassG5 | [Detuned Brass Stereo C1-C5](https://freesound.org/s/616540/) | Vanyamba | CC0 |
| deepC2 | [Cinematic Brass Waveform Stereo C2](https://freesound.org/s/653549/) | Vanyamba | CC0 |
| bach, bachbuild, bachchord | [J. S. Bach, Toccata and Fugue in D minor, church of Albshausen](https://commons.wikimedia.org/wiki/File:Bach,_Toccata_und_Fuge_d-moll_BWV_565,_Norbert_Schenk.mp3) | Norbert Schenk | CC BY 4.0 |
| widoropen, widor, widorchord | [C.-M. Widor, Toccata of the fifth organ symphony, church of Steindorf](https://commons.wikimedia.org/wiki/File:Widor,_Orgelsinfonie_Nr._5_f-moll,_Toccata,_Norbert_Schenk.mp3) | Norbert Schenk | CC BY 4.0 |

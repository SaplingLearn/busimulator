# The look: light, air, water and film

What lies over the campus model to make it read as a place. Everything is worked out in shaders or in code; no
photo is loaded. Which preset has what: `QUALITY` in `src/main.js`.

| Effect | What it does here | Where | From |
|---|---|---|---|
| Procedural grain | asphalt, concrete, brick, stone and grass have their own grain | `src/look-grain.js`, `src/street-surface.js` | low |
| Grooves (normal relief) | joints between bricks, slabs and boards, roof tiles and shingles are cut in and catch the sun on one side | `src/street-surface.js`, `src/building-surface.js` | streets: high, walls and roofs: medium |
| Roughness | wet film and standing pools beside dry paving; the pools stand where the ground dips | `WET_GLSL` in `src/street-surface.js`, `src/weather.js` | low |
| Ambient occlusion | corners and creases go darker | `src/ambient-occlusion.js` | medium (a cheap form), high in full |
| Clouds | heaps of a fair day with flat feet and lit crowns, marched through as a volume, more of them in the afternoon; they drift with the wind, take the colours of dusk, and stand in the river, window panes and wet ground too | `src/clouds.js`, `src/sky.js` | low (a smaller map) |
| The light of the city by night | a dim warm band in the sky low over the roofs toward downtown (east), so that roofs and towers there stand out; nothing of it behind one's back, overhead or by day. Only the sky has it: a lighter horizon and the same light in the water were tried and took the dark between the lamps out of the river | `src/town-glow.js` (which way, how strong), `src/sky.js`. `tools/test_night_sky.mjs` reckons it through the curve of `src/look.js` | low |
| Mended roads | stretches of different age, trenches closed again, tar over cracks and seams, braking marks, worn blotches; in junctions and parking lots cut-out patches, and oil where cars stand. Invented, not surveyed | `src/street-surface.js` | medium |
| The street close up | stones of three sizes in the asphalt, broom lines in the concrete, a skin for every brick, all with true slopes; asphalt crazed under the wheels and frayed at the kerb, grit in the gutter, corners knocked off slabs; worn stone and tar shine toward a low sun | `growRelief()` in `src/look-grain.js` (four layers of 1024 x 1024, made at the start), `src/street-surface.js` | high |
| Paint on the road | edges that catch the light, chipped; worn where wheels run and on the stones that stand up; crazed with the asphalt; what lies under it shows where it is gone (asphalt, green paint, brick). Signs in the true shapes of the federal manual | `src/street-paint.js`, `src/road-glyphs.js` | shapes and wear: low, edges: medium, chips: high |
| Headlights | the light before a car multiplies what lies there, so white paint flares up and asphalt hardly | `createPoolMesh` in `src/vehicles.js` | low |
| Cast covers | diamonds, basket weave, tread bars, pebbled lids; no letters: the real ones carry an agency's | `closeSurface()` in `src/street-surface.js` | low |
| Soft sun shadows | sharp at the foot of a thing, soft far from it | `src/look.js` (the sun's shadows) | medium (a cheap form), high in full |
| Mirror images | wet ground and the river show the last frame: windows, cars, people, signals | `src/look-mirror.js` | high |
| The far bank in the river | houses, trees, bridges and lit windows beyond the picture, from a narrow picture painted on the processor | `src/streets/skyline.js` | medium |
| Fish, rings, a wake | shoals by the bank that dart off, rings on the surface, the wake of the rowing boat | `src/streets/water-life.js` | medium |
| Clear shallows | the river near its bank is seen into, bent by the ripples and darker with depth: rounded stones, weed, shoals that shy away | `src/streets/river.js`, `src/streets/water-life.js` | medium |
| Caustics | a net of light on those stones, and thrown up onto bridge undersides and river walls | `src/streets/water-light.js`, `src/streets/mesh-kit.js` | medium (undersides and walls: low) |
| Air | haze that pushes far roofs back; mist that lies low over ground and river in the morning; sunbeams between trees and houses, mist round lamps | `src/picture.js`; how much by the hour: `FOG` in `src/weather.js` | medium (haze and mist, inside the last pass), high (beams as well, a pass of its own) |
| Lens | what lies far behind the point looked at goes a little out of focus | `src/picture.js` | ultra |
| Bloom | light spreads round lamps, windows and the low sun | `src/picture.js` | medium |
| Light through things | leaves against the sun, falling petals, blinds, awnings, sign boards, frosted lamp glass (hot middle, warm rim) | `src/trees/shade.js`, `src/drift.js`, `src/building-glass.js`, `src/citylights.js` | low |
| Glass | every pane has a room behind it: homes and offices with blinds, curtains and things on the sill, shops of five trades, halls with lifts, desk and seats; the glass shows the sky, houses, trees and pavement of a made-up street, each pane a little out of line with its neighbour. Invented, not surveyed | `src/building-glass.js`, `src/glass-rooms.js`, `src/glass-sheets.js` | low (a flat back wall and a plain sky), medium in full |
| Furnished ground floors | shops, halls, ways in, offices and open parking levels behind the glass: flat pictures of things, 3 to 15 m deep, people among them; also behind plain glass up to 4 m above the street; within 85 m | `src/room-kits.js`, `src/room-shader.js`, `src/building-glass.js` | medium |
| Built rooms behind the glass | within 15 to 38 m of a pane of a house one can walk into (the larger the row of glass, the farther; upper floors too; less on weaker presets: `DRAWN`), its real room takes the place of its picture: it is drawn first, into a picture of its own, and the glass takes it from there; blinds, bars, mirrors and lamps stay the glass's | `src/glass-inside.js`, `glassBuilt` in `src/building-glass.js` | low |
| Pictures of the rooms | farther off than that, behind all glass of a ground floor and large sheets upstairs: the real room as it was drawn once at the bake, with its depth, so it shifts as one walks past, and with the day's, the evening's and the always burning lamps' share, so the clock lights it like the room itself | `src/front-pictures.js`, `npm run fronts` | low |
| Neon | a coloured tube round some shop panes, or a blank ring in one; it colours the pavement too | `neonLight` in `src/citylights-windows.js`, `WINDOWS.neonLight` in `src/citylights.js` | low |
| Grown trees | limbs that fork toward the light (space colonization), as thick as the twigs they carry; blossom in spring | `src/trees/colony.js`, `src/trees/kinds/`, `src/trees/leaves.js` | low |
| Leaves up close | leaves of their true size on forked twigs, each folded along its midrib, rolled and with its shadow on those below; sprays bent, not flat cards; of each spray the upper leaves catch the sun, the fewer the deeper in the crown and away from the sun; no spray in the camera's face | `src/trees/leaves.js`, `src/trees/grow.js`, `sunlit` in `src/trees/shade.js` | low |
| Edge light | a thin line of light round people, bicycles, cars and trams: the sky by day, lamps and signs near by after dark | `src/character.js`, `src/bicycle.js`, `src/vehicle-paint.js`, `src/transit.js` (lamp light: `lookLampLight` in `src/look.js`) | low (lamps: medium) |
| Shape grammar | the background houses grow by rule: lot, mass, storeys, bays, openings, ornament; typical for their street, not surveyed | `tools/closeup/grammar*.py` | low, their fine parts near the camera |
| Falling leaves and petals | leaves in autumn, petals under blossom in spring, now and then a leaf in summer | `src/drift.js` | medium |
| Shower and snowflakes | thin streaks that end where a roof is over the ground, rings where they land, glow under the lamps by night; in winter flakes that sway. One instanced draw of at most 2,400 triangles while something falls, nothing otherwise | `src/shower.js`, `src/weather.js`, roofs: `src/open-sky.js` | low (300 pieces), medium (600), high (1,200) |
| Rainbow | opposite the low sun while it rains, red outside, the sky under it a little lighter; from high a second, fainter one | `bowBand` in `src/sky.js`, `bowAt` in `src/weather.js` | low |
| Snow in winter | lies on lawns, roofs, sills, hedges, benches, boughs; trodden on the walks, a bank along the kerbs, slush in the gutters, the roads wet and black. Blue in the shade. None under a roof, a bridge or a canopy | `src/snow.js`, `src/open-sky.js` | low (banks and hollows in patches: medium) |
| Film | ACES-like curve; then fuller colour, cool shadows and warm lights, darker corners, grain | `src/look.js` (`lookTone`, `lookFilm`) | tone: low, finish: medium |

## Switches

| In the address | |
|---|---|
| `wet=0` .. `wet=1` | how wet the ground is; without it the hour decides (dry by day, wet from about 19:00 to the morning). The `P` key steps through by the hour, dry, damp, after rain |
| `rain=0` .. `rain=1` | how much falls, held at any hour; `rain=0`: none. Without it the hour decides (below). In winter it is snow |
| `fog=0` .. `fog=1` | how much mist; without it the hour decides (most about 6 in the morning, none by day) |
| `season=summer`, `autumn`, `winter`, `spring` | the season for this one page, before what is chosen in Settings (`src/season-choice.js`). Pictures (`view=`, `t=`, `bench=`, `debug=`) are of summer without it |
| `dof=1`, `dof=0` | the lens blur on or off (from medium) |
| `surface=0` .. `surface=3` | how much of the walls' relief is drawn: 0 flat, 3 everything |
| `bloom=0`, `air=0`, `mirror=0`, `ao=0`, `shadows=0` | switches one effect off |
| `bench=1` | measures every preset on this computer (`src/bench.js`) |

## Things to know

- All of the street's surfaces and paint can be looked at without the campus: `/dev/street.html` (`?views=`, `?hour=low|noon|night`, `?wet=`,
  `?level=0..2`; `?sheet=0..3` shows the relief itself, its averages in the title: they belong into `RELIEF_MEAN`).
- A sign on the road is ONE rectangle with a piece of a small sheet of distances; its shader lets go of the pixels beside it, so the markings
  have a program of their own (`marks` in `groundMaterial()`), and the ground keeps its early stencil test. `node tools/test_street_look.mjs`.
- The mirrors read the frame before. What was outside that picture is not in them; `lookSky()` stands in, for the river the
  far bank of `src/streets/skyline.js`, and an image fades toward the picture's edge. Only a wall or crown cut off by the upper
  edge is taken to go on above it.
- `src/streets/skyline.js` surveys houses and trees in small pieces while the game runs, so after a jump the far bank comes
  into the water over some frames. `node tools/test_water.mjs` tests it without a browser.
- Clouds: marching for every pixel of the sky would cost far too much, so `src/clouds.js` works out a map of the whole sky, one
  tile of 64 x 64 a frame, and starts the next one some seconds after the last is done. Two maps lie side by side and change over softly; between
  them the wind moves what is shown. What reads the map pays two texture reads. A picture with `?t=` works it out whole.
- `src/look.js` changes two pieces of three.js's own shaders: the light of `MeshLambertMaterial` (lamp map) and the
  shadow lookup. If a new three.js words them otherwise, the console says so and the plain version stays.
- A production build does not report a shader that fails to compile. Look at the console of `npm run dev` after
  changing one.
- No draw call is added for haze, bloom or mirrors in the scene itself; the leaves are one.
- `src/weather.js` only changes the look. Nobody walks or drives differently on wet ground.
- When something falls (`RAIN`, `SNOWFALL` in `src/weather.js`): rain from 18:09 to 19:00, before the sun is down, so that an evening begins with it; in winter snow
  about 9:00 to 11:00, 17:30 to 22:24. Never on ground that `P` or `?wet=` holds dry. Mornings and noon stay as wet as they were. It is a table, not a forecast: nothing is asked of any service.
- Where it falls: `src/shower.js` keeps one box of 26 x 14 x 26 m round the camera; the shader wraps every piece in it and hides what is under the
  height of the roofs map (blue of `lookDeck`), below the ground, or inside the trolley one rides in. `isCovered()` is the same rule in JavaScript;
  change both. Rooms are drawn after the street, so the rain seen from inside is behind the panes. `node --expose-gc tools/test_shower.mjs`.
- `clock.seconds` counts from 1970. In a shader's 32-bit number that moves in steps of 128 seconds: whatever sways or
  drifts by it stands still. Hand a shader `seconds % 3600`, or count from the first frame.
- Trees: a kind's `colony` says how its wood grows (`stiff`, `light`, `droop`, `push`, `wild`), `wood` the most triangles of
  its four steps from near to far, `flower` its blossom; which trees blossom stands in `BLOOM` in `src/trees/place.js`.
  A leaf's lightness in the texture also says how high it lies in its spray (the shader gives the sun to the lightest first, and
  thins a spray seen edge-on from the lowest leaf up): keep that order when a tile changes. Bare twigs and blossom (tiles 12, 13, 15) have none.
- Walls: at medium the relief costs no further look into a table; high adds one on roofs (water marks) and one on brick
  close by.
- Lamps: a lens is a card of two triangles; the shader finds the globe on it and writes its own depth. Neon is drawn in the
  shop window's own rectangle (`neonOf`, `NEON_SHARE` in `src/citylights-windows.js`): tubes and blank rings, never letters.
  Every room lights up at its own darkness (`wait` there).
- A material whose name ends in awning, neon, sign or lamp lets light through by that name (rules in `src/building-surface.js`).
- Glass: a plain material whose name has `glass`, `glazing` or `pane` in it is a pane, one per quad with four corners of its own; the
  quad's size and room go into `surf` (`packSheets` in `src/glass-sheets.js`). Which room: `sheetRoom` there, by the material's name,
  the size and height of the pane, and whether the building is lived in; a front of shops goes into `SHOPS`, or its ground floor is a hall.
  A name with `blind` is a blind that stays down, one with `spandrel` has nothing behind it.
- The built room behind a pane (`src/glass-inside.js`): the picture's alpha says how far away the pane is for which it was drawn, so
  a wall, a sign or another house in between never shows it. A pane changes over as a whole, in 0.6 s, when one comes near. How bright: `DAY`, `LAMPS` there.
  A house that is dropped keeps its rooms until they have faded (`h.leaves` in `src/interiors.js`). `node tools/test_front_glass.mjs`.
  After dark the walls show it as long as the light of shops and halls is on, so one room is never bright behind one pane and black behind the next;
  late at night only the lit windows do (`sharesOf`).
  In that picture the inside's own frame, bars and glass of a pane are left out, the outside has its own (`PANES.frames`, `_framed` in `src/interiors-building.js`),
  and a dark sheet under each upper floor hides what stands on it from below. The people in there are drawn too, the nearest 17 at most, about 5,000
  triangles (`src/interiors-people.js`). Which rooms are ready first: "Loading" in `docs/plan-interiors.md`.
- Farther off than that, and while a house's inside is still on its way, the glass shows a picture of that very room (`src/front-pictures.js`, `glassReal` in
  `src/building-glass.js`). It is in the same light as the built one (`lightPictures`, by the same shares), so the change is not seen but in sharpness, and in the
  people: nobody is in a picture. What the picture cannot know, what stood behind a chair, is taken from beside it. Seen very aslant it is soft.
  One sheet for all, 4096 pixels wide, on phones half of that; homes have coarser pictures than shops. `npm run fronts` after every change of an inside.
- Small windows upstairs have no picture. Their made-up room is one of the same kind, with the walls' and the floor's colour of the real one:
  `src/front-looks.js`, from `public/data/fronts.json` (`npm run fronts`). Without the file every front has the room it had. A new kind of shop
  inside needs a line in `KINDS` there, or its windows show any shop. Each storey has a layer of its own. Glass with a wall of the inside behind it shows
  the picture as if that wall were not there; `node tools/bake_fronts.mjs --blanks` lists the houses with the most of it.
- The glass itself (`src/glass-life.js`, high and ultra only: `life` in `src/building-glass.js`): what it is like goes by the band of the
  facade atlas (`KINDS`, `OF`) or by the room behind a plain pane (`SHEET_KINDS`): how many houses have old wavy sashes, how dirty, how far
  its mirror takes the colour of the glass, single or double. From that come the waves, dust and rain marks, the dark seal and bright spacer,
  the second reflection (up to 25 m), the low sun in one pane of nine and the street's lamps in it at night. On fronts at the street now and
  then a paper with the hours, a sticker, PULL or PUSH on a door's leaf: only the `WORDS` there. They lie in `glassBehind`, so that the
  lit quads are covered by them too. `frosted` in a material's name makes a pane one sees nothing through.
- A hall behind plain glass has no lit quads: the wall's shader keeps its lamps on (`glassShops`). `packSheets` notes where such panes are (`isHallPane`);
  a lit quad that does not lie on one is kept, so a front the generator took for plain glass does not go dark. All other windows are lit by
  `src/citylights-windows.js`, which finds the same room by the same numbers. Shops and halls are lit by day too and are
  handed over at dusk without a gap (`SHOP_ON`).
- Beyond 60 to 85 m, and on low from the start, `glassAfar` draws a pane without its room: the same blind, the same colours. Where a
  pixel covers more than a pane it fades to the average; keep that when you add something, or far walls will flicker.

## Snow

`src/snow.js`. In winter (`src/season-choice.js`) every material that takes snow gets some lines more in its shader; no geometry, no draw call,
no texture more. In the other seasons `snowy()` hands the material back untouched: the shaders' texts and the programs' keys are letter
for letter those without snow (`node tools/test_snow.mjs` holds that, and that the ground stays at 13 textures or fewer).

- **Who takes it says so.** Where a material is made, after its own shader text is in: `snowy(material, 'roofs')`. The kinds are in `KINDS`: `roofs`
  (whatever looks up), `far` (the town outside the map), `green` (hedges, beds, small lawns), `kerbs`, `close` (the street's close parts), `line`
  (the trolley line), `bridges`, `trees`; the ground goes by its surfaces (`groundSnow`). Nobody else has any: people, animals, vehicles, trams,
  rooms, the arena. A file that begins to call it must be put on the list in the test.
- **Where the sky is shut** no snow lies: `src/open-sky.js` keeps the highest roof over every 2 m of the map (`npm run open-sky`, 178 KB, loaded in
  every season: the rain asks for it too) in the blue of the texture that tells how high decks lie. What is about 2 m under it is bare, and so is what lies that far below the ground: the
  turnpike's cutting has no snow, open or not. Between two cells the share is mixed, never the height. In the alpha of the same texture are the
  ways across: no bank lies where people cross a road (`layRoofs(roadnet.crossings)`).
- **Its shape** is in the shader too: `snLumps` (hills of a metre, a hand, a finger, each only while a pixel can show it), `snOver` (a sharp edge
  close by, a soft one far off: snow ends in a crust). Lawns are whole but for a few blades and the steps
  of those who went across (`snSteps`), and what shows of the grass is straw; walks are cleared, with patches trodden fast; on wide squares fields lie
  between broad ways; along a kerb there is a bank, and slush before it.
- **How bright.** `SNOW` 0.86 to 0.92: at noon a lawn comes to about 216 of 255, so that its hollows still show. `SHADE` turns the sky's light on snow
  blue and `NIGHT` gives more of it after dark. `SLUSH` is the grey in the gutter. The test reckons the four cases through the curve of `src/look.js`.
- **Wet roads.** `roadsWet()` is the least wetness of the ground in winter (0.29, `src/weather.js`); the evening's own is more.
- What has no snow though it stands outside: parked and driving cars, signal heads, the player. Nor has the far bank in the river's mirror (`src/streets/skyline.js`).

## Lamps over the front doors

`lightDoors()` in `src/wall-lights.js`: at night the six front doors nearest to the camera that lead into an inside light their steps, rails and wall, in the buildings' own shader (no draw call, no lamp body). The place comes from `public/interiors/index.json`; chosen just before the outdoors is drawn (`before()` in `src/interiors.js`). Without it the raised steps were black: the street lamps' light lies on the ground only.

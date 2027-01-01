# BU campus simulator

A walkable, stylized, low-poly 1:1 model of Boston University's Charles River Campus along
Commonwealth Ave, in the browser. Plain three.js 0.187 + vite, vanilla JS modules, no physics
engine, no other dependencies.

## Commands

    npm run dev          start the game (vite)
    npm run build        production build
    npm test             world, cover, sports, loading, pace, surface (kerbs), low ground, tree heights, rooms, river, levels, water, collision, border,
                         insides, people inside, doors, occlusion, transit, riding the trolley, road network, driving, the flying car, falling over, the view from above, people (3 seeds), traffic, street records,
                         lanes and flow, robot (quick); about 7 minutes
    npm run robot        the robot player: walks, runs and rides everywhere, writes docs/streets/robot-report.md

Bakes, in dependency order. Run the ones downstream of whatever you changed:

    npm run ground        fetch map data -> public/data/ground.json   (needs the internet: Overpass)
    npm run ground:patch  widen Commonwealth Ave in ground.json       (after `ground`, and after `buildings`: the lawns; idempotent)
    npm run buildings     tools/make_building_models.py --lights --facades -> buildings glb, the detail file, building json,
                          lit-windows.bin, and tools/interiors/facades.json (where the doors and windows really are)
    npm run interiors     tools/make_interiors.py -> public/interiors/ (after `buildings`, or a change in tools/interiors/;
                          draws only what changed, `-- --anew` everything; a faulty building is named at the end and stays as it was or closed)
    npm run fronts        bake public/data/fronts.json: what the made-up rooms behind the windows look like where a house has a real inside
                          (3 s; after `interiors`; `-- --blanks`: which glass has a wall of its inside behind it)
    npm run collision     re-bake public/data/collision-glb-segments.bin (after `buildings` or props changes)
    npm run roofs         bake public/data/roofs.json: where the flying car can land on a roof, and what stands up there (20 s; after `collision`)
    npm run roadnet       bake public/data/roadnet.json (after ground, ground:patch, src/transit-data.js or building outline changes)
    npm run records       bake public/data/street-records.json: where trees, lamps, hydrants, signs ... really stand
                          (after ground, ground:patch, roadnet or building changes; offline from tools/city-snapshot/;
                          `-- --refresh` fetches the public records again)
    npm run cover         bake public/data/cover.json: what lies where the map names nothing (yards, courts, lots, lawns, rail yard), its
                          trees, parking bays and the railway's fence (2 min; after ground, ground:patch, buildings, roadnet, records;
                          --look file.ppm draws it, --check measures the ground that is still bare)
    npm run open-sky      bake public/data/open-sky.bin: the highest roof over every 2 m, for the snow (8 s; after buildings, ground or roadnet)
    npm run beyond        bake public/data/beyond.json, beyond.bin: the town round the map (after `ground` or `ground:patch`;
                          offline from tools/beyond-snapshot/; tools/fetch_beyond.mjs fetches that again)
    npm run streets       bake public/models/streets-close.bin from tools/streets/parts (1 s; NOT committed; after any
                          change of ground, roadnet, records or what places lamps, trees, furniture). npm run streets:check checks it

    npm run rooms         paint public/models/rooms.png, the furniture behind the ground-floor windows
                          (a few seconds; after a change of tools/bake_rooms.mjs or of the list in src/room-sheet.js)

    npm run sounds:cars   the cars' engines, tyres, horns and tunes out of tools/sound/takes/ -> public/sound/cars/, src/car-clips.js (15 s, needs ffmpeg)
    npm run sounds        make every sound and the music (10 s, needs ffmpeg) -> public/sound/, src/sound-bank.js; and the table in docs/sound.md

The road network reads the recorded signals from street-records.json, and the records are cleaned against
its cycle tracks and crossings: after `npm run roadnet` run `npm run records`.
`npm run bake` runs all bakes from `buildings` on, those that do not need each other at the same time, and leaves out what has not
changed; `npm run test:fast` does the same for the parts of `npm test` (`tools/build/run.mjs`; `-- --all`, `-- --dry`, `-- roadnet`).
`npm test` fails if the collision bake is stale. `buildings` runs offline from `tools/osm-snapshot/`.
On Windows or macOS the regenerated glb differs by a few bytes from another machine's (PNG
compression); that is fine, but always re-run `npm run collision` after regenerating.

## Rules that are not negotiable

- No BU logos, seal, mascot or wordmarks. No real business, brand, agency or vehicle-maker names
  or logos, and no lettering of real organisations, on anything. (The arena's existing painted
  name and the CITGO sign over Kenmore Square are the two exceptions the owner allowed, the second on 27 December 2026:
  it is built as it really is, `src/roof-sign.js`. No other roof sign there.)
- Shop signs carry words: each keeps the real sign's kind, shape, place, main colours and light, and says a word of
  the trade or an invented name that hints at it, never the real name, logo, mascot, slogan or letter style.
- Reference photos, Street View and maps are for looking only. Nothing from them ships as a
  texture, and no measurements or geometry are taken from Google's 3D view.
- While playing only the first of these lines shows, small; the menu shows all of them (owner, 28 December 2026). The page keeps "© OpenStreetMap contributors", the City of Boston and City of Cambridge record credits, the MassGIS and NOAA land cover credit and "Independent fan project, not affiliated with
  Boston University".
- Warren Towers stands as it does today (owner, 27 December 2026; this concerns Warren only, everything else is shown finished): the first
  renovated tower (A, east) new, the second (B, middle) in its wrap with scaffolding, the third (C, west) old, the podium in scaffold and net
  behind a covered walkway. When a tower moves on, change its word in `STATE` in `tools/closeup/warren_works.py`. Sources: `refs/survey/warren-today.md`
- Stylized low-poly, flat colours, MeshLambert or a shader that matches it. No photo textures.

## How the code is organised

`docs/plan-life-and-light.md` is the contract: the shared `ctx`, the frame order, and the
interface of each system. `src/main.js` builds `ctx` and runs the systems; a system is
`create<Name>(ctx) -> { update(dt, ctx), stats?() }`.

| Area | Files |
|---|---|
| Buildings (generated) | `tools/make_building_models.py`: generic types plus one `landmark_*` function per landmark. `docs/plan-facade-pass.md` explains the two tiers (`mesh` for the silhouette, `mesh.detail` for close-up pieces), the painted atlas and who owns which functions |
| The town outside the map | `tools/bake_beyond.mjs` (what is where), `src/beyond-ways.js` (the first 130 m of its streets are ordinary ground, and traffic drives out there and comes from there), `src/beyond.js` (houses, painted ground, river banks, bridges; trees and lamps go into the forest and the city lights), `src/beyond-walls.js` (windows by shader). Nobody can go there. `?beyond=0` leaves out all but the streets No tree stands on the straight run-out of a raised turnpike ramp (`PIKE` in `src/streets/viaduct.js`). |
| Rooms behind windows | `src/building-glass.js` (panes, mirror, which room), `src/room-kits.js` (what stands where in each of the furnished rooms, and which look of front gets which), `src/room-shader.js` (draws them), `src/room-sheet.js` + `tools/bake_rooms.mjs` (the painted sheet). No geometry: a room costs no triangle and no draw call. The lit windows at night draw the same room. Look at all of them at `/dev/rooms.html` |
| Background houses | `tools/closeup/backdrop.py`: every mapped building of the walkable map (and 50 m beyond) that nothing else models, picked by rule, so one that gets a model of its own drops out. How they are built up: the rules in `tools/closeup/grammar*.py`; a wall stays bare only against a neighbour or where nobody can see it. Manifest entries carry `backdrop`; `yard` and `walk` become lawns in `npm run ground:patch`. Heights: map tags, else an estimate by kind and size. The street's close tier leaves their walls and doors alone (`S.backdrop` in `tools/streets/site.mjs`) |
| Shop signs, street numbers | `tools/closeup/signs.py` (letters as flat faces, the sign bodies, placing in front of what is modelled) and `tools/closeup/signs_table.py` (one row per sign: place, form, colours, text). `sg_lit_` colours shine while the shops are open (`signlit` in `src/building-surface.js`). Sources: `refs/survey/signs.md` |
| What lies on flat roofs | `tools/closeup/fronts_roofs.py`: seams, drains, walk pads, units, fans, skylights by rule, the solar arrays that are known (`refs/survey/bare-roofs.md`). Its colours are named `aloft_*`: those pieces are drawn only when the eye is over 7 m up (`ALOFT` in `src/main.js`), so a street view pays nothing for them |
| The former hotel at 575 Commonwealth Avenue: deck, forecourt, ramps, garage, lowered alley | `tools/hojo_levels.mjs` works out every level, wall, column and parked car once and writes `src/hojo-data.js`; `src/land.js` (what lies low), `src/hojo-grounds.js` (deck, feet, walls, camera), `src/traffic.js` (the cars) and `tools/closeup/hojo.py` (the building) read it. After a change: `buildings`, `collision`, `streets`. Test: `node tools/test_hojo.mjs`. Sources: `refs/survey/hojo-decks-and-garage.md` |
| Bare fronts and blank walls | `tools/closeup/fronts_kit.py` (`entrance`, `lobby_front`, `bare_wall`; `docs/closeup-kit.md`), one `fronts_<area>.py` each; `refs/survey/bare-fronts.md`, `bare-fronts-kenmore.md` |
| Loading, entry | `play.html` (`#loading`: the start menu and its pages, turned by the lines of script there from the first moment on, and those that speak when the game's own never comes), `src/loading.js` (everything is loaded behind the menu; the page "load" with the bar is only seen by who presses Play before it is there; downloads tried again, no key before the player is in), `theRest()` and `settle()` in `src/main.js`. A new system in `src/world-start.js` may get a line in `STAGES`; a big new file one in `FILES`. `node tools/test_loading.mjs` (not in `npm test`) |
| The files of the baked world: which value lies in which, and their names after their own bytes, so that an update costs only what is another one | `src/world-files.js` (`fileOf`, `worldFile`), `tools/bake_world.mjs`, `tools/vite-world.mjs`, `src/world-pack.js`; `docs/deploy.md`, "What an update costs who comes back". Test: `node tools/test_world_names.mjs` |
| The finest parts of walls and street (14 MB) come after everything else: nobody waits for them, and what is solid stands before they are there | `src/close-later.js`, `arrive()` in `src/streets.js` (its solid things and far shapes are the baked value `streets-head`), `fine` in `src/buildings.js`; `docs/deploy.md`, "What a first visit waits for". Test: `node tools/test_close_later.mjs` |
| The site is updated under a page that is open or on its way (old files answer 404) | `src/updated.js`, `anew` in `play.html`: before the player is in the page is fetched anew, three times at most; while playing a line offers to reload. A new worker or late `import()` tells `gone()` when it does not come. `node tools/test_updated.mjs` (in `test_loading`) |
| Start menu | `src/menu.js`: what is chosen (the stops to start from, `PLACES` and `LINE`; time of day, graphics, look speed, character), also before the world is there, and the view behind the signs (`POSE`: slowly to and fro round the player, the lens shifted so that he stands beside the words, above them in a tall window; `player.pose()`). HTML and CSS in `play.html`, measures and colours in `src/ui.css`, the look in `docs/ui.md`: white words on the picture, whose left side is darkened under them (no box, no blur; 4.5:1 over white), Play at the bottom right, and the bar in its place for who presses it early; the font is `public/fonts/gabarito.woff2` (OFL; Overpass is only the passport's and the front page's now). Everything is in em, one measure from the smaller of width and height. The same menu opens over the running game (`play()`: Tab, the button "Menu", or Esc once the mouse is free; `data-game` on `#loading`) with Resume, Progress (`openProgress()` in `src/main.js`: the one place that says what it opens), Map, Start somewhere else, Settings, Controls, Sound on or off (X); Tab, Esc or Resume close it; the game goes on behind it and hears none of its keys but X. A new group of settings is one more `.group` in `#menu-set .body`; what is too long scrolls. Keys, focus and all window sizes: `node tools/menu_keys.mjs [folder for pictures]` (part of `tools/test_loading.mjs`; loads nothing of the game). `?from=<stop>&at=morning\|midday\|evening\|night` chooses beforehand (the front page's links). Until the campus itself shows, `public/menu/campus.webp` stands behind it: the start view at 10:00, a picture of the game (1600x900, quality high); take it anew when the chapel square changes. Nobody stands before the lens: at BU Central he steps aside (`room`), and who comes closer than `CLEAR` melts away (`lensRoom`, `src/character.js`) |
| The film behind the start menu (owner, 30 December 2026) | nine scenes of the game, `public/menu/film/*.mp4`, from the first moment on; `SCENES` and the player are in the script of `play.html` (class `filming`: the game draws next to nothing meanwhile, `tick()` in `src/main.js`); it begins with the scene of the stop one starts at (`/kenmore`), who chooses a stop or a time sees that scene, and the place itself once the campus is there; so does who came with a link to a spot. None with reduced motion, data saving, or a camera in the address. Recorded with `tools/film/film.mjs` (paths: `tools/film/shots.mjs`); record a scene anew when its place has changed much. Test: `node tools/test_menu_film.mjs` |
| `/` and the page about the game (`/about`) | There is one menu, the start menu (owner, 30 December 2026): `index.html` only leads on from `/` to `/play`. `about.html`, the former front page: static, with pictures and a film of the game (`public/front/`), the seven stops from morning to night, stamps from `src/passport-stamps.js`. Its "Start here" are the seven short addresses. It loads nothing of the game. Numbers in its text (insides, places, errands, MB) are the game's: keep them true. The film is fetched whole: the host sends no parts of files, and Safari plays nothing without them |
| Links that lead somewhere: `/packards` ... `/kenmore`, "Copy link to this spot" in the menu over the game | `src/share-pages.js` (the seven stops with title, words, hour), `tools/vite-share.mjs` (writes `dist/<stop>.html`, copies of `play.html`; a changed line of its head may need one there), `tools/make_previews.py` (the pictures a chat shows, `public/share/`, `public/preview.jpg`: from those of `/about`, run it when they change), `src/here.js` (`?spot=lat,lng,yaw[,height]&when=17:45&day=3`; `createGround().find()`: is it a place to stand, on the ground, off road and rails, in no wall or car, inside the border, on foot from the walks; else the nearest one), `land()` in `src/menu.js`; `tools/test_here.mjs`; `docs/deploy.md` |
| The season | `src/season-choice.js`: the five choices in Settings, `DEFAULT_CHOICE` (one line: summer, or by the calendar), `seasonNow()`, which everything that depends on the season asks. Another season loads the campus again, where one stands and at the same hour. Test: `tools/test_season.mjs` |
| Snow in winter | `src/snow.js`: `snowy(material, kind)` where a material is made; other seasons get the material back untouched. Look and numbers: "Snow" in `docs/look.md`. How people dress and sit by season: `TIMES_OF_YEAR` in `src/season-choice.js`; what does not go on: `seasons` of an event. Test: `node tools/test_snow.mjs` |
| Roofs over every place | `src/open-sky.js`, baked by `tools/bake_open_sky.mjs`. Test: `node tools/test_open_sky.mjs` |
| Static world, culling | `src/buildings.js`, `src/atlas.js`, `src/ground.js`, `src/chunks.js`, `src/culling.js`, `src/occlusion.js` |
| Ground the map does not name (yards, courts, lots, rail yard), its trees and parking bays | `tools/bake_cover.mjs` (from `tools/city-snapshot/massgis-land-cover.bin.gz`), `tools/cover/`, `src/cover.js`; painted in `src/ground.js`, trees through `src/trees-landscape.js`, cars in lots `src/traffic.js`. Rules in `tools/cover/`: clean outlines, `slits.mjs` (thin strips of lawn along a walk are paved), `plaza_trees.mjs` and `lawn_trees.mjs` (large empty squares and lawns get trees); benches on them `src/furniture/plaza_seats.js`, `park_seats.js` (never on a playing field) No tree within 1 m of the open cutting of the turnpike (`stand` in `bake_cover.mjs`). |
| What the scan of the whole map found, which rule mended it, what is open | `docs/map-scan.md` |
| Road and sidewalk heights, kerbs | `src/surface.js` (`surfaceY(x, z)`: 0 sidewalk, -0.15 road; kerb lines, ramps, aprons; pure), `src/surface-levels.js` (the heights), `src/street-kerbs.js` (draws kerbs, ramps, aprons). The drawing order that makes the step work is at the top of `src/ground.js` |
| Ground lower than the avenue (Student Village I: steps, north court, car park) | `src/land.js` (`landY`; `decks.groundY / standY / laneY` add it to `surfaceY`, so ask those where somebody stands), `src/land-data.js` (written by `tools/fit_land.py`), `src/streets/land-draw.js`, `tools/closeup/land.py`, `tools/test_land.mjs`. The collision world counts heights from the ground there. Sources: `refs/survey/stuvi-levels.md` |
| The slope down to the parkway, the river path and the Charles | The second region of `src/land.js`: `src/land-river.js` (written by `tools/fit_river_land.py`). `footing(x, y, z)` says what the feet's height counts as for the collision. Structures follow the ground through `K.lift` and `K.drape` of `src/streets/mesh-kit.js`; water levels in `src/streets/water-light.js`; on such ground ask `S.lie` instead of `S.y` in `tools/streets/`. Sources: `refs/survey/river-slope.md` |
| Ground markings | `src/markings.js` (one batch per level); lane paint is worked out in the bake by `src/road-paint.js`; shapes of arrows, words, bicycles `src/road-glyphs.js` (a rectangle each, out of one sheet), how paint looks `src/street-paint.js` |
| The street's surfaces close up | `src/street-surface.js` with the relief that `src/look-grain.js` grows at the start (high and ultra); all of it at `/dev/street.html`. Test: `node tools/test_street_look.mjs` |
| Playing fields and courts: lines, goals, nets, hoops, bases, dugouts, stands, fences, light masts | one plan in `src/sports-fields.js` from `src/sports-data.js` (`tools/fetch_sports.mjs`); painted in `src/markings.js`, stands through `tools/streets/parts/sports.mjs` and `railings.mjs` (after a change `npm run streets`), light in `src/citylights.js`. The ballpark and the hockey field on the garage roof are in `tools/make_building_models.py`. Test: `node tools/test_sports.mjs` |
| Sidewalks up to the houses, driveways, cycle tracks as paved | `src/ground-paving.js` (the walk on to the walls and its course of pavers, the avenue's brick strip, plaza borders, `trackRuns`), `src/drive-shape.js` (even sides and square ends of driveways; bollards at dead ends in `src/street-furniture-place.js`). Pure, run in the bake |
| What the ground is (street, driveway, railway, sidewalk) | `src/street-shape.js`, from the true kerbs of `src/surface.js` |
| Draw calls without multi-draw, uploads | `src/multi-draw.js` (stands in for the extension: the visible ranges of a fixed batch are copied into one index buffer and drawn in one call, equal neighbours become instanced draws), `src/send.js` (sends only the used part of a buffer) |
| What low and medium leave out | `lean`, `shadowHalf`, `shadowStill`, `budget`, `reach` in `QUALITY` (`src/main.js`), read through `src/lean.js`: small things end where they are as few pixels as on high, bodies and shadows nearer; the shadows of what stands still are kept in a map of their own (`STILL` in `src/daynight.js`, `?still=0` without) |
| Memory: arrays and pictures the graphics card has are let go of | `src/let-go.js`. Who changes a fixed mesh after the start gives the attribute `DynamicDrawUsage`, a batch that takes more shapes later `userData.grows`; who reads one after the start names it at `letGo` in `src/main.js`. After a lost and restored context the page starts anew where the player stood (`comeBack`) |
| Border of the player's world | `src/world-edge.js`: one closed outline, `BORDER`, round what is built with care. It holds the player only (on foot, on the bike, in the air), through `setBorder` in `src/collision.js` and `softly()` in `src/player.js`; cars, trams and people cross it. After a change `node tools/test_edge.mjs`. Detail cells farther than 90 m past it are never drawn (`TUNABLES.outside` in `src/culling.js`) |
| Clock, sky, shadows | `src/clock.js`, `src/daynight.js`, `src/sky.js` |
| The look: haze, bloom, mirrors, wet ground, soft shadows, film | `docs/look.md`; `src/look.js`, `src/picture.js`, `src/look-mirror.js`, `src/weather.js`, `src/drift.js`; the river: `src/streets/river.js`, `water-light.js`, `skyline.js`, `water-life.js` |
| Evening shower, snowflakes, rainbow: when, how much, where it stays dry | `src/weather.js` (`RAIN`, `SNOWFALL`, `fallAt`, `bowAt`), `src/shower.js` (one draw for all of it; `isCovered`), `bowBand` in `src/sky.js`; `?rain=1` holds it. Test: `node --expose-gc tools/test_shower.mjs` |
| Blender and blosm (looking at the campus outside the game) | `docs/blender.md`; `tools/blender/` |
| Glass: rooms behind the panes, reflections | `src/building-glass.js`, `src/glass-rooms.js` (shops, halls, far windows, the street in the glass), `src/glass-sheets.js` (panes without paint), `src/glass-inside.js` (near a house with an inside: its real rooms), `src/glass-life.js` (high and ultra: what the glass itself is like, by kind; `node tools/test_glass_life.mjs`), `src/front-looks.js` (farther off: a room of the same kind and colours; which kit a room's name gets: `KINDS`; test: `node tools/test_front_glass.mjs`); notes in `docs/look.md` |
| Which of an inside's walls and things throw a shadow in the sun's map | `src/sun-cells.js`: only the boxes whose shadow can fall into a room in view (a big house was 127,000 triangles). Test: `node tools/test_sun_cells.mjs` |
| Lamps, lit windows | `src/citylights*.js`; which lit windows are drawn: `src/light-cells.js` (by square and side; `node tools/test_light_cells.mjs`) |
| Printed cloth and boards (lamp banners) | `src/street-prints.js` (one texture painted at the start; free fields for more), `src/banner-art.js`, `src/print-letters.js`; `refs/survey/lamp-banners.md` |
| The CITGO sign over Kenmore Square | `src/roof-sign.js` (faces, light, sequence), `tools/closeup/roof_sign.py` (steel, black trays; `npm run buildings`, `npm run collision`); `refs/survey/roof-sign.md`. Test: `node tools/test_roof_sign.mjs` |
| The street's close tier: covers, bolts, feet, plates | `tools/streets/` (one file per part; read `docs/streets/KIT.md`), `src/streets.js`, `src/street-materials.js` |
| Plaza before the science center (590) | `src/metcalf-plaza.js` (one PLAN for all: beds, seats, slabs, trees, bins, docks), `tools/closeup/metcalf_plaza.py` (walls, soil; reads the PLAN), `tools/streets/parts/metcalf_plaza.mjs` (joints, grass); after a change `npm run ground:patch`, `buildings`, `collision`, `streets`; `refs/survey/metcalf-plaza.md` |
| Marsh Plaza before the chapel: the seal in its paving (a stand-in of our own, not the real arms), dark bands, lawns, beds, benches, bollards | `src/marsh-plaza.js` (one PLAN for all), `tools/streets/parts/marsh_plaza.mjs` (the seal close up), `src/furniture/marsh_benches.js`, `chapel_plaza()` in `tools/make_building_models.py` and `_plaza()` in `tools/closeup/chapel_theology.py` (bushes, poles, bollards; read the PLAN), `src/happenings/seal.js` (what one hears for stepping on it); after a change `buildings`, `collision`, `streets`; `refs/survey/marsh-plaza.md` |
| Ground round Student Village 1 | `src/stuvi-grounds.js` (outlines, trees, seats), `src/stuvi-lot.js` (car parks north of it), `tools/closeup/stuvi_grounds.py` (walls, stone), `tools/streets/parts/stuvi_grounds.mjs` (planting); `refs/survey/stuvi-grounds.md` |
| Brick sidewalks; Questrom's beds and garage way in | `src/questrom-walks.js` (which stretches are brick all over; outlines, benches, the ramp's hole in the ground), `tools/streets/parts/questrom_beds.mjs`, `tools/closeup/questrom_garage.py`; `refs/survey/questrom-walks.md` |
| The recreation center's back: Buick Street, the north wall, the raised terrace; the steps that turn beside it | `tools/closeup/gym_back.py`; the turn: `python tools/fit_land.py --turn` (writes it into `src/land-data.js`), `src/streets/land-draw.js`; `refs/survey/gym-back.md` |
| Ground round the Kenmore Classroom Building: garden, car park, booth and gate, walk to the dining hall | `src/kcb-grounds.js` (outlines, bays, trees; `kcbZone`: no rule puts anything there), `tools/closeup/kcb_grounds.py` (walls, rails, booth, gate), `tools/streets/parts/kcb_grounds.mjs` (planting); `refs/survey/kcb-grounds.md` |
| Service station at 850 Commonwealth Avenue: canopy, pumps, pole, shop, yard | `src/gas-station.js` (ground, the ways in, cars, who fills up, lamps; `gasZone`: no rule puts anything there and no traffic runs through), `tools/closeup/gas_station.py` (all that stands); after a change `buildings`, `ground:patch`, `roadnet`, `records`, `cover`, `collision`, `streets`; `refs/survey/gas-station.md` |
| The student union (775): fins to the avenue, main entrance and banners in the glazed link, river slab | `tools/closeup/student_union.py`; the library beside it uses `GSU_LINK_TOP` in the generator; `refs/survey/student-union-front.md` |
| Ground round the computing building (665 Commonwealth Avenue): kerb beds, grove, court, passage with the bicycle stand | `src/cds-grounds.js` (PLAN, beds, benches, trees, footways; `cdsZone`: no lawn or lot of the land cover survey there, it is of 2016), `tools/closeup/cds_grounds.py` (stone planters, slab, bollards, bicycle stand), `tools/streets/parts/cds_grounds.mjs` (rims, plants, benches); after a change all bakes from `buildings` to `streets`; `refs/survey/cds-grounds.md` |
| Warren Towers under renovation | `tools/closeup/warren_works.py` (`STATE` a word a tower, `FRONT` the podium: scaffold, wrap, net, covered walkway, hoist, yard), `src/warren-works.js` (`WALKWAY`: the footways led round it, used by the `roadnet` and `records` bakes only); `refs/survey/warren-today.md` |
| Recorded places (public records) | `tools/fetch_street_records.mjs`, `src/street-records.js`, `src/trees/kinds/`; sources and licences in `docs/streets/reports/records.md` |
| Bike-share stations and their bikes: the real colours and shapes, no name or mark; which station has the newer docks (`PILLARS`) | `src/furniture/bike_docks.js`, `tools/streets/parts/bike_docks.mjs` (after a change `npm run streets`), kinds `share` and `shareElectric` in `src/bicycle-models.js` (`isElectric(kind)` in `src/bicycle.js`), colours `BIKE_SHARE` in `src/furniture/shared.js`; `refs/survey/bike-share.md` |
| Campus map tables and pillars on the sidewalks | `src/furniture/campus_maps.js` (places, shapes), `tools/streets/parts/campus_maps.mjs` (close up, the words), `refs/survey/campus-maps.md`; the picture is triangles made by `node tools/make_campus_map.mjs` (offline; after a change of ground, buildings or their list), then `npm run streets` |
| Street furniture, trees close up | `src/street-furniture*.js`, `src/trees-landscape.js` |
| At which height things stand | `src/stand-height.js` (trees; a crown ends at a deck's side), `src/raised-beds.js` (soil of the beds built with a building: a new one goes in here), `src/streets/parkway-sides.js` (trunks out of rails and the stone wall). `node tools/test_tree_heights.mjs --all` holds everything planted or put up against what is drawn over and under it (`tools/heights.mjs`) |
| Green Line | `src/transit-data.js`, `src/transit-schedule.js`, `src/transit.js`; the cars' outside, near and far, colours, fronts, boards' places: `src/trolley-body.js` (`refs/survey/trolley-look.md`; pictures: `dev/trolley.html`) |
| What the trolleys and stops have printed on them: panels, wraps, signs, numbers, posters, screens | `src/trolley-ads.js` (the sheet, painted by code; every advertisement invented), `src/trolley-look.js` (which train carries what, shader, prints at the stops); shapes in `src/transit.js`. Pictures in seconds: `/dev/trolley.html`, `tools/shoot_trolley.cjs`. Test: `node tools/test_trolley_look.mjs` (reads every word); `refs/survey/trolley-look.md` |
| Riding the trolley: the player and others get on, sit, get off; the inside of the cars; small posters over the windows (`setPosters`) | `docs/tram-ride.md`; `src/tram-car.js` (the plan: doors, seats, where a train stands; also in the worker), `src/tram-ride.js`, `src/tram-riders.js`, `src/tram-inside.js`, `stepDoors` in `src/people-sim.js`. A change of a car's lengths or doors in `src/transit.js` belongs into `SECTIONS` too. Test: `node --expose-gc tools/test_tram_ride.mjs`. Sources: `refs/survey/trolley-inside.md` |
| The cut down to the tunnel, the lawn behind its front, the train that waits on the third track | `src/trolley-cut.js` (drawn into `src/transit.js`); `refs/survey/trolley-levels.md` |
| Road network, signals | `tools/patch_ground.mjs`, `tools/bake_roadnet.mjs`, `src/roadnet.js`, `src/signals.js`. `tools/clear_lanes.mjs` (part of `npm run roadnet`) moves lanes and turns off sidewalks, islands, piers and walls; `--check` only looks |
| Lawn and plaza before the College of Communication (640 Commonwealth Avenue): fountain, chairs, beds, trees, banks to the basement | `src/com-plaza.js` (what stands where), `src/com-banks.js` (cuts the banks out of the painted ground; `src/land.js` does not know them, a rail and hedges keep the player out), `src/furniture/lawn_chairs.js`, `tools/closeup/com_plaza.py`, `tools/streets/parts/com_plaza.mjs`. Test: `node tools/test_com_plaza.mjs`. Sources: `refs/survey/com-plaza.md` |
| Bridges, underpasses | The ramps at Charlesgate: `cg-*` and `storrow-over` in `src/streets/decks.js` (heights along each; the river path and two ramps pass under `cg-n`). Which level a lane is on: `src/streets/decks.js` (`laneY`, `groundY`); lanes under the avenue lie in a cutting, layer `DEEP` (`src/streets/cutting.js`, drawn by `cutting-draw.js`) |
| Traffic | `src/traffic-sim.js`, `src/traffic.js`, `src/vehicles.js` (shapes: `src/vehicle-bodies.js`, `src/vehicle-big.js`; the car of the 1940s: `src/vehicle-old.js`; shading: `src/vehicle-paint.js`; wheels and tyres, one row a model: `src/car-wheels.js`; who sits inside: `src/vehicle-people.js`, solid within 12 m, in the middle distance painted in the pane; pictures: `dev/vehicles.html`), `src/signal-hardware.js`. Changing lanes (`laneChange`, `beside`, `getsPast`): a car drives over on a curve, front first, and stops far enough behind who stands there to swing out; `node tools/test_lane_changes.mjs [minutes] [--who]` |
| Car models: three invented makers, a name, a horn, colours and habits for every body; badges, plates, stickers; what single cars carry | `src/car-models.js` (the one table), `src/car-badges.js`, `src/car-extras.js`; `docs/driving.md`, "Which model it is". A new name is searched for on the web first. Test: `node tools/test_car_models.mjs` |
| People, cyclists | `src/people-sim.js`, `src/people-places.js`, `src/seats.js` (every place held against what is drawn), `src/people.js`, `src/crowd.js`, `src/character.js` (body, clothes, motion), `src/character-head.js` (head, hair), `src/character-paint.js` (face, folds, cloth, strands: painted in the shader), `src/bicycle.js`. The detailed body is for a few metres only (`LOD_DISTANCE` in `src/people.js`), and only parts somebody wears are sent; pictures: `dev/characters.html`. Does everything flow? `tools/test_flow.mjs [seconds] [--at kenmore,packards,bridge,blandford,marsh,charlesgate,fenway,circle]`: leaps, stutters, dead stops, cars in walls, cars taken away. On a lawn people sit at `places.groundY`, tilted with the slope. A path that ends in a road or runs along the rails is never used (`places.banned`); one with a metre of lane on it is crossed like a crossing (`places.roadEdge` 2) |
| Happenings: club tables on Marsh Plaza and whatever else goes on | `docs/happenings.md` (how to add one); `src/happenings/index.js` runs them, one file per event listed in `all.js`, `kit.js` the things, `sheet.js` the painted signs, `pocket.js` what the player was given. `?day=0..6` sets the weekday (0 Sunday; `&t=` alone: Wednesday). The club tables' places and ways: `node tools/club_tables.mjs --write` after a change of them. `node --expose-gc tools/test_happenings.mjs` |
| Who gives way to whom | Bodies in `src/obstacles.js` carry their height, so nobody stops for what is on the bridge above. Cyclists leave a bikeway that ends for the car lane beside it and join the next one (`x` and `e` of a bikeway in `roadnet.json`). `tools/test_meet.mjs`: nobody inside a moving car, no cyclist vanishes in sight |
| Traffic and people in a worker | `docs/worker.md`; `src/life.js` (main thread), `src/life-worker.js`, `src/life-core.js` (both simulations as one step, pure), `tools/test_life.mjs`. `?worker=0` switches it off |
| 808 Commonwealth Avenue (the common ground center, gallery): arcade with canopy at the corner; first and second floor inside | `_corner` in `tools/closeup/auto_row.py`; `tools/interiors/thurman.py` with `_thurman_*.py`; `refs/survey/thurman-center.md` (known and invented) |
| Insides of buildings | `tools/make_interiors.py`, `tools/interiors/*.py` (one module per area, `kit/` the furniture), `src/interiors*.js` (what takes long is made in a worker: `src/interiors-make.js`, `src/interiors-worker.js`; how bright a room looks at which hour, never darker at night than by day: `src/interiors-eyes.js`). `docs/plan-interiors.md` is the contract |
| No student's room and no flat of a university residence can be entered (owner, 28 December 2026) | `tools/interiors/residences.json` (the one list: which buildings, which rooms may stand open), `_residences.py` (the rule, for every module; `PRIVATE_HOUSES_TOO` is off), checked in `tools/test_interiors.mjs`; `refs/survey/university-housing.md`; `docs/plan-interiors.md`, "Residences" |
| The floors of the large halls after the university's published plans: corridors, stairs, washrooms, lounges, laundries, every student's door (shut) | `tools/interiors/_dorm_floors.py` (`raise_floors`), `_dorm_floor_rooms.py` (furniture), `_dorm_sheets.py` (West Campus), `_dorm_sheets_east.py` (the rest); `tools/test_dorm_floors.py`; `refs/survey/dorm-rooms.csv`; `docs/plan-dorm-rooms.md` |
| Playing with fingers (phone, tablet): the stick, the view, buttons made of the hints for E, R and F | `src/touch.js`, `src/touch.css`; what the player is told: `steer`, `turn`, `zoomBy`, `hold` in `src/player.js`; `tools/test_touch.mjs`; `docs/ui.md`, "Fingers" |
| Waving, clapping, cheering, pointing, the phone, sitting on the ground (keys 1 to 6, G; the hand for fingers), and who waves back | `src/gestures.js` (the list `GESTURES`), `src/wave-back.js`, `src/gesture-row.js`, `src/gesture-row.css`; the poses in `src/character.js`; `tools/test_gestures.mjs`; `docs/ui.md`, "Gestures" |
| The first half minute: one line at a time for who is new (walk, look, run, the bike close by, something to do near), "Three new things today" for who comes back; a bike by every start | `src/first-steps.js`, `src/first-steps.css`; the bikes: `src/start-bikes.js`, put by `src/parked-bikes.js`; `tools/test_first_steps.mjs`; `docs/ui.md`, "The first steps" |
| Riding a lift: the list of floors, arrow keys | `src/lift-panel.js`, `src/lift-panel.css`, `src/lift-floors.js` (which floors, which one next), wired in `src/interiors.js`; `tools/test_lift_panel.mjs` |
| Ground floors of the large halls of residence in the east | `tools/interiors/dorms_east.py`, `_dorm_rooms.py`, `_dorms_kit.py`; Warren's in `food_east.py`; `refs/survey/dorms-inside.md` |
| Student Village I and II inside: lobbies, market, lower levels, corridors, the 18th floor (the flats are shut doors: no student room in any dormitory can be entered) | `tools/interiors/stuvi.py` (`_stuvi_rooms.py`, `_stuvi_kit.py`), `stuvi_two.py`; doors on ground lower than the house's own: `foot` in `src/interiors-world.js`; `refs/survey/stuvi-inside.md` |
| The arena inside, and its game nights (Friday and Saturday, doors 17:30, puck 19:00) | `tools/interiors/arena.py`, `_arena_*.py` (the bowl's plan: `_arena_plan.py`); `src/arena/`: `schedule.js` (when, and the goals of an evening), `match.js` (the game, pure), `bodies.js` (near and near and far spectators, skaters: one shader each), `board.js`, `index.js` (hooked into `src/interiors.js`; the stands are read off the parts `arena_seats_N`). Outdoors: `src/happenings/gamenight.js`, `arenaline.js`. Look: `?inside=way/102384832&hour=19.5&day=5`. `refs/survey/arena-inside.md` |
| Five shots at the goalkeeper: the ice of the arena on any day without a game (until the doors open) | `src/arena/shootout.js` (puck, power, keeper: pure, all numbers in `RULE`), `src/arena/shoot-view.js` + `shoot.css` (who takes the player over and puts them back, the key, the words and the bar), drawn by `bodies.js` (keeper on his pads, the stick) and `board.js`; two draw calls while somebody plays, none else. A way of walking of its own may say `face` and `hold` (`setIndoors()` in `src/player.js`). Record: `records.take('shots', n)`. `docs/interiors-state.md`. Tests: `node --expose-gc tools/test_shootout.mjs` |
| The recreation center from inside: five floors, pools, courts, track, climbing, theater | `tools/interiors/gym.py`, `_gym_plan.py` (rooms, stairs, lift), `_gym_wet.py`, `_gym_dry.py`, `_gym_halls.py`, `_gym_kit.py`; who runs, swims, plays there: `src/inside-gym.js` (`lap`, `pace`, `busy`; drawn by `src/interiors-people.js`: who runs about is solid and goes round the player), the balls of their games `src/inside-games.js`, the strokes `poseCrawl` ff. in `src/character.js` (origin on the water), test `node --expose-gc tools/test_games.mjs`; machines and mats of every gym: `MACHINES` in `src/inside-places.js`; doors: `front_door` in `tools/closeup/arena_fitrec.py`; `refs/survey/gym-inside.md` |
| Errands (small jobs for people on the campus: a coffee, a lost dog, a book ...) | `docs/happenings.md`, "Errands"; `src/errands/index.js` (the one under way, the line on the screen, signs), one file for each, `src/errands/follower.js` (the dog and the student who come along), `tools/test_errands.mjs` (plays each with the game's keys; `<id>` for one) |
| Encounters (what happens to the player now and then: a squirrel takes his bagel, geese hold up the river path) | `docs/encounters.md`; `src/encounters/index.js` (chance, memory), one file each, `spots.js` (where one may be), `body.js` (rounded shapes), `animals.js` (the kinds, how they move). `?encounter=<id>`. Test: `node --expose-gc tools/test_encounters.mjs [id]` |
| Progress (B, or in the menu): stamps for places, what clubs give away, events seen, errands done, encounters, first times, secrets, day tickets. Each counts one mark, and marks go along eight stops (`TITLES`) that give something | What is collected, in the browser: `src/passport.js` (pure; version 1 of the store is read at every start, never written). What gives marks: `src/passport-places.js` (32 places: add one here and a stamp of the same id in `src/passport-stamps.js`), `src/passport-firsts.js` (done once), `src/passport-secrets.js`, `src/passport-today.js` (what is on, three things for each day), `src/encounters/` (a new one needs a hint and a picture in `src/passport-found.js`), `src/passport-gifts.js`. No marks: `src/passport-records.js` (records against oneself). What it gives: `src/wardrobe.js` (clothes, bell and colour of the bike, the trail: `src/trail.js`, flying). What stands on the five pages: `src/passport-pages.js` (pure); drawn by `src/passport-book.js` and `.css` in the look of `docs/ui.md`, with the notice when something is new. Tests: `test_passport` (walks to every place), `test_firsts` (plays every first time and every secret with the game's keys), `test_wardrobe`, `test_today`, `test_records`, `test_found`, `test_pages`, `test_trail`. Why it is as it is: `docs/proposals/progress/README.md` |
| How a bike rides: speed, gears, slopes, e-bikes | `src/bike-pace.js` (the balance of forces, one row of numbers a kind: a new kind of `BIKE_KIND` gets one), used by `rideBike()` in `src/player.js`; the cyclists of the streets only learn who has a motor (`setElectric`). Test: `node --expose-gc tools/test_bike_pace.mjs` (`--table`). Sources: `refs/survey/bike-pace.md` |
| The view from above (M, or the button): places and buildings to click, a card, "Go there", "Show the way" | `src/overview.js` and `.css` (camera, signs, card), `src/overview-places.js` (what can be clicked; `NAMES`: the names buildings have in the game, never their real ones; where one stands who goes there; pure), `src/overview-way.js` (the line on the ground). Up there the shadow box is another (`setShadowBox` in `src/daynight.js`). Test: `node tools/test_overview.mjs`. `docs/reports/area-overview.md` |
| Pictures (V, or "Take a picture" in the menu): lens, hour, pose, shape, the finished card with place and credits | `src/photo-mode.js` and `.css` (the page, the lens, the steps of a shot), `src/photo-lens.js` (sizes, shapes, where the lens may go; pure), `src/photo-card.js` (names, `CREDITS`: on every card, no switch for them; pure but for the canvas). `resize()` in `src/main.js` draws in the size of `shot` while one is taken. A new pose of `CHARACTER_POSES` gets a word in `POSES`. Tests: `node tools/test_photo.mjs`, `node tools/test_photo_card.mjs`; rules in `docs/ui.md` |
| Minutes on foot (on the cards of the view from above and on the signposts), the signposts in the street, E there and at the map tables | `src/walk-times.js` (80 m a minute); `src/furniture/fingerposts.js`, its places and arms in `fingerposts-data.js`, written by `node tools/make_signposts.mjs` (offline; after a change of walks, buildings or furniture near one); `src/map-posts.js`. Test: `node tools/test_walk_times.mjs`. `docs/streets/furniture.md`, part 7 |
| The walking camera | `updateCamera` in `src/player.js`: the boom comes in for walls only, never for street furniture. Signs, boards and shelters in the 3.2 m before the lens melt away instead (`src/lens-way.js`, a new material of street things calls `meltBeforeLens`); indoors the wall behind him is seen coming (`CAM_AHEAD`), and the character melts from 1.05 m on (`character.gone`). The start menu and the page of clothes turn the same camera by `player.pose()`: nothing melts then |
| Player, collision | `src/player.js`, `src/collision.js`, `src/obstacles.js`, `src/street-solids.js` (trees, lamps, posts, railings, shelters, water: for the player only), `tools/collision_openings.mjs` (recesses and passages cut into the outlines by the bake), `tools/collision_steps.mjs` (steps before doors the player can climb; furniture and gardens stay off their feet) |
| People inside the buildings | `src/inside-places.js` (where: read off the chairs and counters at load, nothing baked; who is there at which day and hour; `BY_HAND` for what the furniture cannot say), `src/interiors-people.js` (draws them with the streets' crowd, E), `src/inside-lines.js` (what they say). Solid like a chair, and never where they would close a way. `?insiders=0` leaves them out. Test: `node --expose-gc tools/test_inside_people.mjs [way/...]`. `docs/plan-interiors.md`, "People" |
| Through the player's own eyes (V): on foot, on the bike, in the air, in rooms, trolley and car | `eyeCamera`, `EYES_*` in `src/player.js`, `own`, `eyeAt` in `src/character.js` (the head is left out of the picture, not of the shadow), a car's instruments `vehDial` in `src/vehicle-paint.js`; remembered as `busimulator.eyes`. Test: `node tools/test_eyes.mjs` |
| The player drives a car (F beside a parked one, F again to get out; E is the horn) | `docs/driving.md`; `src/driving.js`; motor, gears, brakes, grip by kind: `src/car-pace.js` (the sound plays the same motor; `node tools/test_car_pace.mjs`); seat, wheel, doors, getting in: `cab` in `src/vehicle-bodies.js`, `poseDrive`, `poseEnter` in `src/character.js` (`node tools/test_car_seat.mjs`, `tools/test_car_doors.mjs`); drifting and burnouts: `createTail` in `src/car-pace.js`, smoke `src/tire-smoke.js`, marks `src/tire-marks.js` (`node tools/test_drift.mjs`, which also holds that no car stands higher driven than parked); the horn (E): `src/horns.js`; `boxDepth` in `src/collision.js`, `driven` in `src/traffic.js`, `env.own` in `src/traffic-sim.js`, `IN.car` in `src/life-core.js`. Test: `node --expose-gc tools/test_driving.mjs` |
| The car that flies (Space twice in the Pibbet Yesterling), its trail | `docs/driving.md`, "Flying"; `src/flying-car.js`, `src/flying-trail.js`, `src/vehicle-tilt.js`, `tools/bake_roofs.mjs` (roofs it can land on); one stands parked near the start (`theFuture` in `src/traffic.js`). Test: `node --expose-gc tools/test_flying_car.mjs` |
| Vans, box trucks, step vans, small and city buses to drive; where the big ones stand (along the rows of the car parks, `BIG_LOTS`) | `src/lot-bigs.js` (pure), `cockpit` and `cabAt` in `src/vehicle-big.js` (the driver's place; `step`: where one climbs in when no door swings), `doorstep` in `src/driving.js`. The articulated bus cannot be driven. Test: `node --expose-gc tools/test_big_vehicles.mjs [body]` |
| Tire marks where the player's tires slide (hard brakes, hand brake, corners, spinning wheels: just where one hears them) | `src/tire-marks.js` (one mesh, a ring of pieces that fade by themselves); `rubber` in `src/sound-rules.js`. Test: `node tools/test_tire_marks.mjs` |
| The cars' engines, tyres, horns and tunes (E at the wheel, twice for the tune; F gets out), the Yesterling's plasma | `src/car-sound.js` (fetches, the key), `src/car-voice.js` (engine and tyres, runs in the sound thread as text: uses nothing from outside itself), `src/car-voices.js` (which model has what), `tools/sound/horn-voices.mjs`, `horn-tunes.mjs`, `takes.mjs` (the recordings, all free; whose: `docs/sound.md`); after a change `npm run sounds:cars`. Tests: `node tools/test_car_sound.mjs`, `tools/test_horn_tunes.mjs` |
| Sound: music, wind, steps, doors, cars, everything | `docs/sound.md` (with a row for each thing, and why something is silent). All made by us: `tools/make_sounds.mjs`, `tools/sound/`. `src/sound.js` looks at what the others show and makes the sound of it; tables `src/sound-rules.js`, voices `src/sound-engine.js`, music `src/sound-music.js` + `src/music-score.js`, the gusts `src/wind.js`, footsteps `src/footsteps.js`, sliders and X `src/sound-settings.js`. What cannot be seen from outside: `cue()` of `src/sound-cue.js`, or `ctx.sound?.play(name, x, y, z)`. A new happening, errand or door kind needs a line in `sound-rules.js` and a row in `tools/sound/rows.mjs`. Hear them: `/dev/sounds.html`. Test: `node --expose-gc tools/test_sound.mjs` |
| Falling over: people who are run into, and the player himself | `docs/falls.md`; `src/fall-body.js` (the loose body), `src/falls.js` (`HIT`: at which speed who falls), `fell` in `src/people-sim.js`, `setLive` in `src/crowd.js`. Slapstick: nobody is hurt, everybody gets up. Test: `node --expose-gc tools/test_falls.mjs` |
| Robot player | `tools/robot.mjs`, `tools/robot/` |

Budgets for a busy street view: about 62 draw calls and 450,000 triangles at the high quality
preset (500,000 at ultra), of which at most 60,000 are the buildings' detail tier. No per-frame
allocation in update loops. What keeps a view under it:

- `src/facing.js` sorts a mesh's triangles by the side they face and `src/faced-batch.js` leaves out the
  groups that face away (`tools/test_facing.mjs`).
- Kerbs flush with the ground, thin grass and footpaths are kinds of the ground of their own (`FlatBuilder.thin` in `src/ground.js`,
  `GROUND_OPTIONS.far`): drawn up to 160 and 700 m, farther from a roof. The distance belongs to a kind, not to a part.
- The basic tier's small separate things are parts of their own (`SMALL` in `src/buildings.js`): what stands on a roof
  (vents, chimneys, dormers under 2, 4 and 8 m) is drawn up to 400, 750 and 1,300 m, windows and bands up to 1,000 and
  1,700 m. `tools/building_small.mjs` finds them at build time and keeps every one behind which a hole into the building
  would open. Look at a change from a roof, not only from the street.
- Undersides and tops of sills, ledges and window heads and the sides of openings, narrower than 35 cm, are a kind of their own too
  (`STRIP` in `src/buildings.js`, `markStrips` in `tools/building_small.mjs`): drawn up to 400 m, where they are under a pixel, and
  casting a shadow up to 150 m (`CAST` in `src/chunks.js`). They are a fifth of the basic tier.
- Cars throw their shadow from both sides (`shadowSide` in `src/vehicles.js`): from the far side alone it began at the roof and every
  car seemed to hover. The dark patch under a vehicle lies on the slope of the road, not level.
- `src/occlusion.js` leaves out what is certainly hidden behind walls within 700 m, and behind the long sheets inside
  rows of buildings that `npm run collision` finds (`tools/collision_sheets.mjs`). After a change there or of the
  buildings run `node tools/test_occlusion.mjs` (in `npm test`: follows sight lines, 15 s) and compare the picture with it
  on and off (`tools/measure_culling.cjs --occlusion`).
- Fixed parts are cut into small pieces (buildings and tram line 50 m, ground areas 100 m, other ground 200 m: at 50 m the
  ground's own cuts cost as many triangles as they save).
- Too much in view (`REACH` in `src/main.js`): walls, streets and the finest body of people start a little nearer, step by step.
- People and bicycles throw a shadow up to 120 m (`CAST_DISTANCE` in `src/crowd.js`, `src/bicycle.js`), cars and traffic lights
  up to 130 m: the shadow pass draws each caster once more. Those that cast stand first in their lists.
- The trees take what the rest leaves over (`src/trees/forest.js`); where even their least is too much,
  `keepBudget` in `src/main.js` draws the finest detail of walls and streets less far.

Buildings come in two files: `public/models/buildings-charles-river.glb` (walls, roofs, the
facade atlas) and `public/models/buildings-charles-river-detail.bin` (frames, sills, doors,
railings; drawn only near the camera, never used for collision or occlusion). Quality presets
(low, medium, high, ultra: `QUALITY` in `src/main.js`) set the render size, the detail distance, the
shadow map and the share of the usual traffic and people (low half, medium 70 %, high and ultra all).
A preset may change while playing: `setShare` of the two simulations lets the number fall and grow only
where the camera does not see it (`npm test` checks that); buses and the people at the stops stay.
A player who has not chosen gets the preset of `src/default-quality.js`: high with a graphics card, low on graphics inside the
processor (Intel, AMD), one lower than last time after the browser lost the graphics.
Firefox cannot say whether a shader is ready, and every question about one waits for all that were asked for: `src/patient-programs.js` hands them
over a few at a time and answers for the driver (`node tools/test_patient_programs.mjs`). So no new code asks a program anything (`getProgramParameter`,
`useProgram` too) before it is ready, and nothing in the running game may make all shaders anew: shadows off is an intensity of 0, another
quality is made ready behind a page of its own (`remake` in `src/main.js`, `#changing` in `play.html`), and shaders without a word of the level keep theirs (`src/shader-level.js`).
Shaders are asked for while the rest loads (`askShaders` in `src/main.js`, with the shadow map's and the picture's own): a shader
first met in a picture stops the game. `renderer.info.programs` before and after the first picture shows what was missed.
A light is never switched off or taken out (`visible`, `castShadow`), only dimmed to nothing, and every scene that draws the same things has the same
lights: one light less is another shader for everything lit (at each dusk that was 4 s without a picture on a good card, far more on a small chip).
Test: `node tools/test_no_late_shaders.mjs`.
The preset's level is a constant of every shader (`LOOK_LEVEL`, `SURF_LEVEL`, `GLASS_LEVEL`; `src/shader-level.js`), never a uniform:
what stands behind `if (LOOK_LEVEL > 0)` is not compiled at low. A weak chip spends over a minute on shaders otherwise. A pass of its
own must have the same fog, number of clipping planes and kind of target as the one its shaders were asked for with, or each
material gets a second program (`CLEAR`, `UNCUT` in `src/glass-inside.js`). A change of preset asks for the new programs first.
Low and medium draw the shadow map only every second frame (`shadowEvery`, `planShadow` in
`src/daynight.js`): whatever moves the light, or puts something new into the view at a jump, must have it
drawn at once. `frame.calls` and `frame.triangles` always count a whole frame, shadow map included; with
`&t=` it is drawn every frame.

Something new that stands on the street and is drawn must also stop the player: add it to
`src/street-solids.js`, then run the robot (`--near x,z,60` for one place, `--replay <walk>` for one
walk). It fails `npm test` when a player can be trapped, thrown, pushed through a wall or left without
a floor; what is known and accepted goes into `tools/robot/explained.json` with the reason.

## Reference material

`refs/survey/` holds the researcher's notes. Start with `refs/survey/b5/OPEN-ITEMS.md`: the work
list of what from the survey is NOT in the code yet (69 items by module, each with the file and
constant it touches and a status; doable-today items first; it ends with the list only a person
with a phone can settle). `refs/survey/b5/CHANGE-PLAN.md` is the full plan it was audited against.
Then `refs/survey/landmark-corrections.md` and
`refs/survey/street-life-and-night.md`. Items marked NOT RESOLVED are not to be guessed at.

## Looking at the game without playing it

The game is at `/play` (`play.html`; `/` leads there, with its query). Query parameters: `?view=street&lng=..&lat=..&yaw=..&eye=..&pitch=..` (yaw 0 north, positive
turns left; eye in metres; pitch positive up), `?view=top`, `&hour=13` (sets and freezes the time
of day; `&when=17:45` starts there and goes on), `&t=40` (freezes simulation seconds, so trains, cars and people hold still),
`&seed=`, `&shadows=0`, `&fps=` (the game draws at most 60 pictures a second, `src/pace.js`; 0: no limit; when pictures come late `src/steady.js` draws fewer pixels until they come evenly, `&steady=0` leaves it out), `?debug=roadnet`, `?occlusion=0`, `&quality=low|medium|high|ultra`,
`&pixels=2000000` (render size for one page load; headless runs default to low). The game waits behind the
start menu for "Play", Enter or a fresh W A S D; with `view`, `t`, `bench` or `debug` in the address it does not.
`__sim.loading` is false once everything is there, `__sim.playing` true once the player is in. In the game: `Q`
cycles the quality preset, `[` `]` step the hour,
`\` day speed, `O` shadows, `P` puddles, `C` character, `V` first person, `T` takes a picture, F3 stats, the arrow keys look around, `F` (or Space twice) flies in the development server (`player.canFly`: Space up, Shift down, W twice fast), and for everybody who has every stamp or has typed `protoboston` while playing (`src/cheat.js`, `tools/test_cheat.mjs`; the pose is `poseFly` in `src/character.js`), `E` gets on the parked bike within reach
and off again (the bike is left where the player gets off).

Inside a building: `?inside=way/29936567`, with `&floor=1&room=<name>`, `&at=u,v&yaw=..`, `&out=3` (from the street at its
open front door) or `&walk=1`; `?interiors=0` switches the insides off. `tools/shoot_inside.cjs` takes pictures of rooms.
In the game doors open for whoever walks up to them; `E` opens or closes one. In a lift the arrow keys choose a floor and `E` goes there.

Keep a query camera outside every footprint (`public/data/building-footprints.json`): walls are
one-sided, so from inside a building they vanish and the backs of its detail-tier window frames
seem to hang in mid-air (that was the "floating frames" once reported at Theology's north wing).

## Known problems

- What a scan of the whole map found and nobody has mended yet: the end of `docs/map-scan.md`.
- Some junctions still jam at rush hour now and then (stuck cars are removed out of sight). `tools/test_traffic.mjs 10 seed=1..7`,
  30 December 2026, ten minutes each at Marsh Plaza, the BU Bridge, Kenmore and at night: 6 cars removed in all seven runs, none
  stood over two minutes (58 and 9 before nobody drove round a block of short lanes back to where he came from: `leadsBack`). With some seeds the bus check of the
  thinned-out traffic at St Mary's St fails (seed 1). Packard's Corner (about 130 at 17:30) was not measured again.
- A truck that turns into the narrow service road at Kenmore (995, -45) and a car that comes up to its end can stand in each other: one run of
  18 (`tools/test_traffic.mjs 3 seed=3 site=Kenmore`, 31 December 2026). The car does not see the truck's tail, which is still in the junction.
- Triangles at the high preset, the most in any frame while the game runs, once `keepBudget` has settled (headless, software
  drawing at 2 pictures a second): Kenmore at 18:00 422,000, the student union 429,000, Packard's Corner 421,000, Blandford
  404,000, Marsh Plaza 341,000, the BU Bridge 332,000; 57 to 65 draw calls. The crossing east of Kenmore station, looking west
  into its crowd at 18:00, is the tightest: 436,000 on average and 449,900 at most in 201 frames; in
  another run a rush of cars took it to 459,000 for one frame of 116. After the scan of the map (27 December 2026): 438,000 on
  average, 460,000 at most, 7 % of the frames over 450,000 (5 % before it, measured the same day). The
  first pictures after arriving may be over (Blandford 464,000). Over the budget: `?view=top` (nobody gets there in the game).
  Not measured on a real graphics card (`?bench=1`).
- On the Carlton St bridge the painted bike lane lies inside the traffic lane, so cyclists and
  cars overlap there.
- The Packard's Corner stop position, the fence type west of the bridge and the extent of the
  brick cycle track are unconfirmed.
- Without WEBGL_multi_draw (Firefox) the start view takes about 360 draw calls instead of 50 (it was 1,260 before
  `src/multi-draw.js`).
- On 25 December 2026 the kernel logged six GPU hangs of an Intel chip (i915) within ten minutes: one with a headless
  Chromium, then five with Firefox at 2560x1429. The cause is not known and nothing since has been tried on such a chip.

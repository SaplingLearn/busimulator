# How to draw ten times more street without losing speed

A study of the code, for the people who will build the street detail. Read on branch `realism/streets`
(``), nothing in it was changed and the game was not run.

How each fact is known:

- **`file:line`** — READ in the code of that branch.
- **COMPUTED** — worked out in this study by a small read-only node script on `public/data/ground.json` and `src/ground.js`
  (scripts in `(working scripts, not kept)`).
- **READ (survey)** — the repo's own survey notes, with the file.
- **ESTIMATE** — a size, limit or distance proposed here. Nothing proposed here has been measured on a GPU.
- **NOT RESOLVED** — listed in section 12.

The word "eye" means the point the picture is drawn from.

---

## 0. The short answer

1. **The ground is a stack of overlapping paint, not a surface.** A point on a carriageway is shaded 3.0 times on average (95th percentile 5, most 14) before the markings are added (COMPUTED). A dearer ground shader has to come together with a way to shade each pixel once. A stencil test with the draw order reversed does it with no new geometry (section 2).
2. **There is no kerb.** Everything is flat, and the carriageway is drawn 5 mm *higher* than the sidewalk (`src/ground.js:80-81`). A true kerb line does not exist in the data either. It can be computed: about 137.6 km of carriageway edge, median 42 m in a 25 m cell, 95th percentile 82 m (COMPUTED).
3. **Put flat things in the shader and standing things in triangles.** Asphalt grain, cracks, patches, slab joints, brick courses, tooling, stains and worn paint: no triangles. Kerbs, covers' rims, posts, hardware, pits: a street close tier.
4. **The close tier can reuse the buildings' streaming code.** Baked by node, 25 m cells, seen to 40 m at high, at most 12,000 triangles in any cell, about 40,000 to 60,000 in view, one draw call (ESTIMATE).
5. **At night a white line almost vanishes under a street lamp.** The pools of light add the same amount to asphalt and to paint: contrast falls from 2.2 : 1 to between 1.03 and 1.09 : 1 (COMPUTED). Lamp light belongs in the ground shader.
6. **The registry is a directory.** One file per part under `tools/streets/parts/`, found by listing, the way `tools/closeup/__init__.py:37-47` finds building areas. No part edits a shared file.
7. **There is no free triangle room today.** Kenmore at 18:00 is at 486,000 and the bridge looking east at 431,000 against a target of 450,000 (CLAUDE.md:104-105). Section 9 says where the room comes from.

---

## 1. What draws the street today

| Drawn by | What | How | Draw calls |
|---|---|---|---|
| `src/ground.js` | base, grass, water, parking, plazas, paths, sidewalks, carriageways, rail beds | 88,267 triangles (COMPUTED; 81,197 without the tracks transit.js draws), 200 m cells, Lambert with vertex colours, no depth writes (645), renderOrder -10 (657) | 1 |
| `src/ground.js:660-668` | the "depth plate" at y = 0, no colour, 8 x 8 pieces | renderOrder -9: everything later is tested against a flat plane at 0 | 1 |
| `src/markings.js` | paving fields, lines, symbols, seen to 600 / 300 / 150 m (51) | one batch, everything at y = 0.08 (88), no depth writes (359), renderOrder -9.5 (363) | 1 |
| `src/transit.js` | cut mask at -8.5 (1777-1784), fixed track and platforms at -8 (1775) | the mask pushes depth away over the open cut, so the cut can be seen below 0 | 7 in all (12-30) |
| `src/trees-landscape.js` | trunk flare, pits, mall kerbs, fence, shrubs | one mesh **rebuilt on the CPU** when the eye moves 2 m or turns 5 degrees (44-45) | 1 |
| `src/street-furniture.js` | hydrants, bins, racks, boxes, posts | templates of coloured boxes in 40 m squares, full to 65 m, plain to 140 m (35-38) | 1 |
| `src/signal-hardware.js` | signal posts and heads | posts are square boxes 0.2 m wide (124-126) | 3 |
| `src/citylights.js` | lamp posts, lenses, pools, glows | pools are additive discs at y = 0.12 (97), renderOrder 6 (422) | 6 with windows (20-22) |

**What stands on what.** Everything that writes depth is tested against y = 0, because neither the ground nor the markings write depth. So a street piece at any height above 0 is drawn over all paint, and only street pieces can fight each other.

**The heights that are really used** (COMPUTED from `ground.js:491-493`: the lowest layer in the data is -1, so layer 0 is lifted by one step of 0.03 m):

| Surface | Table says | Drawn at |
|---|---|---|
| paths, plazas, parking, grass | 0.035, 0.03, 0.025, 0.01 | the same |
| sidewalk, layer 0 | 0.04 | **0.070** |
| carriageway, layer 0 | 0.045 | **0.075** |
| rail bed, layer 0 | 0.05 | **0.080** |
| markings | - | 0.080 |
| carriageway on bridges, layers 1 / 2 / 3 | - | 0.105 / 0.135 / 0.165 |
| lamp pools | - | 0.12 plus 0.03 a layer |
| head-lamp pools | - | 0.17 (`src/vehicles.js:797`) |

The comments at `ground.js:79` ("for OSM layer 0") and `citylights.js:97` ("roads at 0.045") are out of date. Do not build on them.

**How often a point is shaded** (COMPUTED, half-metre squares over the whole map, markings not included):

| Top surface | Area | Mean layers | 95th percentile | Most |
|---|---|---|---|---|
| carriageway | 55.6 ha | 2.99 | 5 | 14 |
| sidewalk | 14.8 ha | 2.51 | 3 | 10 |
| path | 14.8 ha | 2.49 | 5 | 9 |
| all paved | 96.2 ha | 2.83 | 5 | 18 |

Causes: the sidewalk ribbon is laid at full width and the carriageway painted over it (`ground.js:496-522`), crossings are drawn as footway under the road (468-470), and markings.js lays the whole Kenmore square again on top (591-653).

---

## 2. Shade each ground pixel once (do this before the shader)

**Recommended: reversed order with a stencil.**

- Draw the *top* layer first. Inside a cell, chunkFlat keeps the triangle order (`ground.js:336-435`), so reversing the index list of each piece reverses the painting. The cells do not overlap in plan (they are clipped to 200 m squares), so their order no longer matters.
- Markings first (renderOrder -10.5, its lists reversed too), then ground (-10).
- Material: `stencilWrite = true`, `stencilRef = 1`, `stencilFunc = NotEqualStencilFunc`, `stencilZPass = ReplaceStencilOp`. A covered sample refuses every later layer before its shader runs. The shader must not use `discard`.
- The scene target needs `stencilBuffer: true` (`src/main.js:121-129`). With ambient occlusion its depth texture must become `new DepthTexture(w, h, UnsignedInt248Type)` with `format = DepthStencilFormat` in place of the plain 24-bit one (`src/ambient-occlusion.js:259`). three.js r187 has this path (`WebGLTextures.js:262-272`, `1884`).
- Stencil is kept per sample, so multisampled edges stay as they are now.
- `orderBackToFront` (`src/chunks.js:172-187`) is then not needed for these two batches.
- Result: from about 3 layers to 1. That pays for a shader about three times as dear (ESTIMATE; the true cost is NOT RESOLVED).

This has not been tried. Try it alone first, with the plain material, and compare pictures: they must be the same to the pixel except where two heights part by parallax.

**Why not depth.** Layers 5 mm apart cannot be told apart by the depth buffer far away. With near 0.3 and far 6000 (`src/main.js:101`) and 24 bits, one step of depth at distance d is d² / (0.3 x 2^24): 0.5 mm at 50 m, 2 mm at 100 m, 72 mm at 600 m (COMPUTED).

**The true kerb line, without a polygon library** (the project depends on three.js only, `package.json`): take both edges of every layer-0 carriageway ribbon (`FlatBuilder.ribbon`, `ground.js:189-239`, already knows them with mitres), cut them where they cross other ribbons, and keep the parts that lie in no other carriageway. The rest joins into loops. Where two loops meet at a street corner, add an arc. Filling between arc and corner is a few more carriageway triangles. The bake does this once and writes the lines with, for each metre, the side the sidewalk is on, the street class and the distance along the street. Corner radius: 3 to 6 m, ESTIMATE; the surfaces study should settle it.

---

## 3. Kerb height: a ruling is needed before anyone builds a kerb

The player walks on a plane at y = 0 (`src/player.js:2`) and every door stands on it. A kerb needs one side to move.

| | Raise the sidewalks by 0.15 m | **Lower the carriageways by 0.15 m (recommended)** | Stay flat |
|---|---|---|---|
| Buildings | thresholds, steps and foot lines sink by 0.15 m in all of them | unchanged | unchanged |
| Lamp pools at 0.12 m | hidden under the sidewalk | fine on sidewalks; carriageway pools must be lowered | fine |
| Depth plate at 0 | unchanged | must go: it hides everything below 0 | unchanged |
| Ground mesh | needs disjoint surfaces | needs disjoint surfaces | nothing |
| Things that move | people via one function | see below | nothing |

What has to move if the carriageway drops (fewer places than expected):

- **People, cyclists, bikes in racks, the player:** all ask one function, `groundY(x, z)` (`src/people-places.js:460-469`, used in `src/people.js:97,149,201,259-295`, `src/people-sim.js:484,993,1035,1137,1185,1224,1446`, handed to the player at `people.js:114`). It returns 0 away from the platforms. Add the carriageway there and they all follow, with the easing they already have (`people-sim.js:1035`).
- **Vehicles:** the y in one matrix is a literal 0 (`src/vehicles.js:734`), and the head-lamp pool a literal 0.17 (797).
- **Markings:** one constant (`src/markings.js:88`).
- **Transit:** track crossings and the cut mask need a look.
- **The ground itself:** a lowered carriageway behind a near kerb would be painted over the kerb by today's order, by about 9 % of the distance (0.15 / 1.65). So this step needs surfaces that do not overlap and do write depth: cut every raised triangle by the carriageway triangles above it (convex pieces only, about 40 lines, offline), and drop the plate. Fine cracks between the cut pieces are the known danger; a plain grey sheet under them hides those.

**What to do now, whatever the ruling:** every part asks `S.y(x, z, side)` for its height and never writes a number. Today it returns the drawn heights in section 1. If the ruling is "lower", one commit changes it and everything baked follows on the next bake. Until then kerbs are drawn as flush granite with a dark gutter line.

A 0.15 m kerb throws almost no shadow in this renderer: the map covers 260 m (`src/daynight.js:49`), 12.7 cm a texel at 2048 and 6.3 cm at 4096, with a normal bias of 9 cm (53). Darken the gutter in the shader. Ambient occlusion finds a real kerb by itself (radius 0.3 to 0.8 m, `ambient-occlusion.js:28`).

---

## 4. The street close tier

### 4.1 Baked, not made on the fly

- The CPU-made near layer that exists (`trees-landscape.js:851-926`) rebuilds a whole mesh every 2 m and is capped at 6,500 triangles (42). Ten times that would stall a step.
- The buildings' close tier already does the hard part: file kept packed in memory, 25 m cells opened into a fixed GPU buffer, 2 ms and 8,192 quads a frame at most, farthest cells dropped when full, pieces pushed out of the surface over half a second (`src/buildings-close.js:27-41, 265-313, 332-341, 401-414`).
- That appearing works on the ground unchanged: the cell is scaled about the eye, so a piece at 0.08 m starts below 0, where the plate hides it, and rises through it (COMPUTED: at 40 m it starts 4 cm under).
- A bake can be checked by a script before anyone looks at a picture (section 8.4).

**The bake runs in node**, not in the building generator: `tools/bake_streets.mjs`. The placing rules are already pure node code: `placeStreetFurniture` (`src/street-furniture-place.js:180`), `placeLamps` (`src/citylights-place.js:155`), `buildFlat` (`ground.js:439`). So a bolt lands on the very post the game draws.

### 4.2 Numbers

| | Value | Basis |
|---|---|---|
| Cell | 25 m | same as `CLOSE_CELL`, `tools/make_building_models.py:19195` |
| Seen to: low / medium / high / ultra | 25 / 35 / 40 / 60 m | ESTIMATE; buildings use 25 / 35 / 50 / 80 (`main.js:46-49`) |
| Cells within 40 m | 15.4 on average, about 5 or 6 in the picture | COMPUTED, 91.5 degrees across at 16:9 |
| Most triangles in one cell | **12,000** (6,000 quads) | ESTIMATE; buildings allow 60,000 (`make_building_models.py:19198`) |
| Average in a Comm Ave cell | about 7,500 | ESTIMATE |
| In view | 40,000 typical, 70,000 at worst | follows from the lines above |
| Quads on the GPU | 60,000 (10 MB, and 10 MB on the CPU side) | 168 bytes a quad with uv, `buildings-close.js:28` |
| Quads in the whole file | at most 2,000,000 | ESTIMATE; about 10 bytes each in memory, 20 MB |
| File size | about 2 MB | from a synthetic test: repeated furniture 0.12 bytes a quad, unique kerb pieces 1.2, after gzip (COMPUTED) |

There are 4,243 cells with any paving, but only 649 touch a primary road (COMPUTED). Spend the triangles there. Side streets get kerbs, covers and pits only.

Repeated things cost next to nothing in the file only if they repeat exactly: round each item's origin to the file's unit (0.5 mm, `make_building_models.py:19196`) *before* working out its corners.

### 4.3 Reuse, with one change to a shared file

`CloseTier` takes the pack, the materials and the function that adds vertex attributes (`buildings-close.js:229`), but the name, the cell kind `'building-close'` (248), the far distance and `CLOSE` are fixed in the module. Give the constructor an options object `{ name, kind, far, capacity }` once. The street tier then is:

- file format `BCL1` as documented at `make_building_models.py:19294-19325`, written by a small JS encoder;
- **one material, in the textured slot** (it alone carries uv: `buildings-close.js:131`), so the whole tier is one draw call. uv = local metres of the piece, step 0.5 mm, which spans 32 m in 16 bits;
- band `'street-close'` in culling with `{ far, always: true, pad }`, as line 73 of `src/culling.js`. `street-furniture.js:293-298` shows a module adding its own bands and calling `ctx.culling.manage(group)`, so culling.js itself need not change;
- `update` right after the buildings' (`main.js:290`), because it needs this frame's culling.

**Pages are handed out lowest-free-first** (`buildings-close.js:172-183`), so the drawing order inside the tier is arbitrary. The painter trick of the ground does not work here: every piece needs a real height (section 6).

### 4.4 What goes in which tier

| | In the ground shader | Close tier, to 40 m | Today's far layer, to 140 m and beyond |
|---|---|---|---|
| Carriageway | grain, seams, cracks, patches, crack seal, oil, wheel tracks | covers, grates, valve boxes | colour |
| Sidewalk | slab joints, tooling, brick courses, stains, tone per slab | tactile domes, hatches, kerb stones, ramps | colour, tone per slab to about 50 m |
| Paint | edges, wear, thickness line | nothing | markings.js |
| Furniture | contact darkening | bolts, hinges, lids, caps, feet, blank plates, chains | street-furniture.js boxes |
| Trees | - | pit walls, grates, mulch lumps, tree rails | trunks and crowns |

A close piece never repeats what a far layer draws. It adds to it, as the buildings' tiers do (`src/buildings.js:19-35`).

---

## 5. The ground shader

New file `src/street-surface.js`, in the manner of `src/building-surface.js`. Its rules (10-12) carry over whole: every pattern multiplies the colour by something that averages 1, is averaged over the pixel, and has faded to exactly 1 before it goes under a pixel. **That is what stops the shimmer.** No photo is used: the grain is a 512 x 512 noise made in code (`building-surface.js:295-342`).

### 5.1 What the vertices must carry

Today ground vertices have position, colour and a constant normal (`ground.js:289-291`). `chunkFlat` cuts them with a fixed row of six numbers (`STRIDE = 6`, 317; its keys are x y z r g b). Add, once:

| Attribute | Type | Content |
|---|---|---|
| `kind` | byte | what it is made of, an index into one table |
| `seed` | byte | a number per street or plaza |
| `along`, `across` | 2 floats, metres | for ribbons: distance along the street and from its centre. `ribbon()` already works out the arc length (189-239). For areas: world x, z turned to the plaza's own axis |

So wheel tracks, paving seams and slab joints follow the bend of the street, and brick courses follow the plaza.

### 5.2 How the pattern stays still and does not flicker

1. **Metres from the eye first.** World coordinates run to 1,564 m, where a 32-bit float steps 0.12 mm: about a twentieth of a pixel at the player's feet, enough to make a slope taken from it tremble. Send position minus eye, take the slopes from that, and add the eye's own position, reduced by whole tiles, last. `building-surface.js:714-719` does this for walls.
2. **The size of the pixel along each axis of the pattern** (719), then `surfOverlap` (606-608) gives the share of the pixel that lies in a joint. A joint thinner than a pixel becomes a paler line and never a row of dots.
3. **Fade each pattern when its unit is 0.45 to 1 pixel wide** (649-650), and the tone of single units at 0.3 to 0.9 (657).
4. **Grain** by `textureGrad` with the true slopes (769) and a different offset per slab, so the tile never repeats. Walls stop it when the *longer* side of the pixel passes 0.3 m (766). On the ground that side is 0.3 m at only 23 m, so test the *shorter* side there and raise the noise's anisotropy from 4 (339) to 8.
5. Two sizes of noise, turned by an angle that is not a simple fraction, kill the visible repeat on a long road.

Size of a pixel on the ground at the high preset, eye at 1.65 m (COMPUTED, 1932 x 1087):

| Distance | Across | Along the view | What still shows |
|---|---|---|---|
| 2 m | 2.5 mm | 4 mm | stones in the asphalt, broom lines in concrete |
| 10 m | 1 cm | 6 cm | brick courses that run away from the eye, slab joints both ways |
| 25 m | 2.4 cm | 36 cm | slab joints along the view, faintly |
| 50 m | 4.8 cm | 1.45 m | tone per slab, seams, patches |
| 100 m | 10 cm | 5.8 m | wheel tracks, large patches |

The low preset has about half of these distances. It gets `streetLevel = 1` (no grain, no slope), as `setSurfaceQuality` does for walls (`building-surface.js:206-208`).

### 5.3 The kinds to start with

Sizes marked survey are READ in the repo's survey, which itself says its widths are eyeballed. The rest is ESTIMATE until the surfaces study speaks. Colours are the model's own (`ground.js:47-67`, `markings.js:53-86`): keep them as the average, the shader only varies them.

| Kind | Pattern | Average colour |
|---|---|---|
| asphalt, old | stones 5 to 12 mm, two paler wheel tracks per lane, seam between lanes, long cracks, square patches 1 to 3 m, crack seal 5 to 8 cm | 0x9aa0ad |
| asphalt, new (track) | finer, darker, no cracks | 0x4a4c51 |
| concrete slab | joints every 1.2 to 1.5 m (READ (survey), `refs/survey/sidewalks.json:27,124,193`), joint 1 cm, tooled smooth edge 5 cm, broom lines across the walk, tone per slab ±6 %, one in thirty replaced and paler | 0xebe6db |
| brick, running bond | 21.3 x 6.8 cm with 1 cm joints, the wall brick's own row (`building-surface.js:40`); at the student union running bond is READ (survey), `sidewalks.json:278` | 0xa45b45 union, 0xa8604a Kenmore, 0xa04c37 track |
| brick, soldier course | one row across, 0.3 m (`markings.js:127`) | 0x8e4d3b |
| granite kerb and setts | grain, joints 1 cm between stones about 2 m long | 0xbcbdbb |
| paint | 1 to 2 cm soft edge, worn where wheels cross | 0xe8e8e4, 0xd9ad3c |
| iron | flat tone, pattern from section 6 | dark grey |
| soil, mulch, gravel, grass foot | noise only | markings' own |

**Worn paint** mixes toward the asphalt colour in the shader, using the same grain and the same metres as the road under it. The line then breaks up on the stones of that very road, with no blending.

`surfMasonry` (624-679) can be reused for brick and slabs: it takes the metres, the pixel size and a kind. Its parts for walls (the shadow of the upper edge) need the sun turned into the ground's axes.

**Never write your own fragment.** Patch Lambert with the same guarded replace that throws when a chunk of three.js has gone (`building-surface.js:829-879`), and give the material its own `customProgramCacheKey` (878). Otherwise shadows, fog and the ambient channel (`ambient-occlusion.js:40-52`) are lost.

---

## 6. Lying flat without fighting

Order of drawing, unchanged except the first two lines (section 2):

| renderOrder | What | Depth |
|---|---|---|
| -10.5 | markings, top first | tested, not written; stencil 1 |
| -10 | ground, top first | same |
| -9 | depth plate at 0 | written |
| -8.5, -8 | cut mask, transit | written |
| 0 | **street close tier**, buildings, furniture | tested and written |
| 2, 6 | light pools | tested, not written |

Heights inside the close tier (ESTIMATE). Steps of 3 mm are safe: at an eye height of 1.65 m, one step of depth equals 0.016 mm of height at 50 m (COMPUTED), a margin of about 180. All stay under the light pools at 0.12.

| y (m) | What |
|---|---|
| 0.084 | anything that lies in the surface: patch frames, kerb stones while flush |
| 0.087 | the iron ring of a cover, the frame of a grate |
| 0.090 | lid, grate bars, tactile plate |
| 0.093 | relief: lifting holes, domes' tops |
| 0.100 | the most for anything flat |

Rules:

- Two flat pieces of different parts must not overlap. The bake's claims (section 8.2) forbid it.
- **Do not use `polygonOffset`** (only the shelter lamps' lenses do, `src/transit.js:650`) and do not use the same height twice for pieces that overlap.
- **Do not use `alphaToCoverage`** for round covers. three.js then no longer counts the material as opaque (`WebGLPrograms.js:272`), and the scene's alpha channel, which carries the ambient light (`ambient-occlusion.js:40-52`), would hold coverage. Cut the outline from triangles instead: 16 sides are 7 quads and leave 6 mm at a radius of 0.3 m.
- **The pattern of a lid is drawn by the shader**, from the piece's local metres in uv: rings, bars, a grid of studs, two lifting holes. A lid is 7 quads, a ring 16 quads. All lids are blank: no lettering, no maker, no agency.
- Tactile domes: shader with a slope at any distance; real domes only within one cell of the eye if the triangle count allows.

---

## 7. Light on the ground at night

**What is wrong today.** `lightMaterial` adds a colour to the picture (`citylights.js:397-406`) and the disc knows nothing of what it falls on (310-338). At the middle of a street pool it adds 0.42 in brightness to everything. Asphalt under the night sky has 0.01 to 0.03 and white paint 0.02 to 0.07. So (COMPUTED from `daynight.js:24,43-44`, `citylights.js:89,96`, with three.js dividing by pi):

| | asphalt | white paint | ratio |
|---|---|---|---|
| no lamp | 0.010 to 0.031 | 0.022 to 0.069 | 2.2 |
| middle of a pool | 0.43 to 0.45 | 0.44 to 0.49 | **1.03 to 1.09** |

All detail in sections 5 and 6 would drown in the same way, exactly where the player can see at night.

**Recommended: lamps in the shader.**

- `cityLights.lamps` is already public (`citylights.js:749`). There are 2,075 lamps: 1,601 street, 474 path (COMPUTED).
- Lay them into a grid of 16 m squares: 190 x 80 texels, a small `DataTexture` made in code at the start, with up to four lamps a square. Reaching 14 m, a square holds 2 in the middle case and 4 at the 95th percentile; 141 of 7,561 squares hold more, up to 7 (COMPUTED): keep the nearest four.
- In the shader: read one square, add for each lamp `colour x falloff x switched-on x night`. Falloff from height and distance: `h³ / (h² + d²)^1.5`, brought to zero at the edge of the reach. Heights 8.6 m, 7.57 m east of x = 800, 3.2 m on paths (`citylights.js:46,54,70`).
- Add it to `reflectedLight.directDiffuse` times the surface's own colour, **not** to `indirectDiffuse`: that one goes into the ambient channel. `building-surface.js:872-873` does the same for the wall lights.
- Copy `lampOn()` so each lamp still switches on at its own moment at dusk (`citylights.js:80-82`).
- Because lamps are now a direct light on a surface with slopes, joints and kerbs catch it.
- Then switch the street and path pools off (keep the platforms'). One draw call and a good deal of blending are saved.
- The same function, with the normal, lights the close tier and the street furniture, which are nearly black at night today.

**If that cannot be done at once:** blend the pools as *picture plus picture times light* (`CustomBlending`, source `DstColor`, destination `One`), with the gain set anew. Such a material must set its own alpha factors (source `Zero`, destination `One`), because `keepAmbientAlpha` only mends additive and normal blending (`ambient-occlusion.js:55-70`).

Head lamps stay additive for now: they move, and there are few.

---

## 8. The registry: a dozen agents, no shared file

### 8.1 Files

```
tools/bake_streets.mjs          finds the parts, bakes, writes public/models/streets-close.bin   (one owner)
tools/check_streets.mjs         the checks of 8.4, by --part or for all                          (one owner)
tools/streets/kit.mjs           shared shapes: box, tube, ring, lid, bolt, plate                 (one owner)
tools/streets/parts/<name>.mjs  ONE PART, ONE AGENT
src/streets.js                  loads the file, makes the CloseTier, one line in main.js         (one owner)
src/street-surface.js           the shader and its table of kinds                                (one owner)
src/streets/<name>.js           only for a part that moves; found by import.meta.glob            (one agent each)
```

The bake lists `parts/` in sorted order. There is **no index file**: an index is the one line everybody would fight over. The buildings do the same with `sorted(...glob("*.py"))` (`tools/closeup/__init__.py:37-47`). `import.meta.glob` is a vite function; it is not used in the project yet.

### 8.2 What a part looks like

```js
// tools/streets/parts/covers.mjs
export const id = 'covers';
export const order = 30;                // who claims ground first; lower wins
export const budget = 500;              // triangles in any one cell
export const materials = { covers_iron: { color: 0x4b4a48, kind: 'iron' } };   // names start with the id
export function claim(S) { /* S.claim(id, x, z, radius, tag) -> false when taken */ }
export function build(S, out) { /* out.quad(material, corners, normal, uv) ; out.at(x, z, yaw, () => ...) */ }
```

`S`, the street as the bake knows it (read only):

| Call | Gives |
|---|---|
| `S.kerbs` | the true kerb lines, each with street class, side, distance along the street |
| `S.surface(x, z)` | what is on top there: carriageway, sidewalk, plaza, path, crossing, track, building |
| `S.y(x, z, side)` | the height. **Nobody writes a height as a number** |
| `S.lamps`, `S.furniture`, `S.trees`, `S.signals`, `S.crossings`, `S.stops` | what the game places, from the same pure code |
| `S.claim`, `S.free` | who has which spot. Two passes: all claims in `order`, then all builds |
| `S.rand(tag)` | seeded numbers, from the part and the place, never `Math.random` |
| `S.zone(x, z)` | main avenue, side street, river path: how much to spend |

### 8.3 Parts, and how the 12,000 are shared out

All ESTIMATE; the sum is the limit of a cell.

| Part | Triangles in a cell | Part | Triangles in a cell |
|---|---|---|---|
| kerb stones and gutters | 1,000 | signal hardware | 1,000 |
| ramps, tactile plates | 600 | furniture hardware | 2,000 |
| covers, grates, valve boxes | 500 | bike racks and docks | 800 |
| tree pits, tree rails, grates | 2,000 | bus stops, platform edges | 900 |
| lamp feet, doors, bolts | 1,200 | planting edges, tufts | 500 |
| sign posts, clamps, blank plates | 1,200 | leaves, litter, wear | 300 |

Kerbs are cheap: 82 m of kerb (95th percentile) with a corner every 2 m and three faces is about 250 triangles. The joints between stones are the shader's.

### 8.4 Rules that keep it from breaking

- `tools/check_streets.mjs` fails on: more than `budget` for a part or 12,000 for a cell; a coordinate that is no number; a triangle under 1e-8 m² (`tools/check_closeup.py:40` uses 2e-8); a flat piece outside 0.08 to 0.10 m; a piece inside a building; two parts on one spot; a material whose name does not start with the part's id; anything over 0.3 m thick that the player walks through and that is not in collision.
- **Agents never commit `streets-close.bin`.** It would conflict on every merge. The integrator bakes after merging, as for the buildings (`docs/plan-realism-pass.md`, `docs/plan-facade-pass.md:123`).
- Solid things are not in this tier. They go through `ctx.collision.addWalls` like the furniture (`street-furniture.js:301`).
- A new kind in the shader's table is asked for from its owner, and is added at the end, so numbers never shift.
- `main.js` is changed by the integrator only (`docs/plan-life-and-light.md:33, 83-84`).

### 8.5 The shared edits, once, before the swarm starts

| # | File | Change |
|---|---|---|
| 1 | `src/main.js`, `src/ambient-occlusion.js`, `ground.js`, `markings.js` | stencil and reversed order (section 2) |
| 2 | `src/ground.js:317` and the keys in chunkFlat | room for `kind`, `seed`, `along`, `across` |
| 3 | `src/buildings-close.js:229-262` | options for name, kind, far, capacity |
| 4 | `src/main.js` | make the street tier, update it after line 290, `streetFar` in QUALITY (45-50), its triangles in the F3 text |
| 5 | `tools/measure_culling.cjs:47` | update the street tier too, or it is measured without it |
| 6 | the same file, 19-31 | views that look **down**: all nine street views look slightly up (pitch 2 or 4), the other two are from high above. Add pitch -20 and -60 on a sidewalk, a crossing, a plaza, by day and at 21:00 |
| 7 | `src/trees-landscape.js:43` | 220 becomes 150 |
| 8 | `tools/` | `bake_streets.mjs`, `kit.mjs`, `check_streets.mjs` with one example part that draws one lid from end to end |

Only when 1 to 8 are merged should the parts be handed out.

---

## 9. The budget

Target at high: about 62 draw calls and 450,000 triangles (CLAUDE.md:57-60). Known: Kenmore at 18:00 486,000 and 47, the bridge looking east 431,000 and 53 (104-105); on a real GPU 66 or 67 calls at the peaks (95-96).

| | Draw calls | Triangles in view |
|---|---|---|
| street close tier | +1 | +40,000 to 70,000 |
| pools of light into the shader | -1 | - a few |
| pits, mall kerbs, bed edges out of the CPU layer into the bake | 0 | up to -4,400 (its cap at high) |
| Kenmore no longer drawn twice (`markings.js:591-653`) | 0 | not measured |
| railway ties as a stripe in the shader (`ground.js:97, 524`) | 0 | -17,858 on the map, of 81,197 (COMPUTED); less in a view |
| union courses and patio joints into the shader (`markings.js:288-293, 413-430`) | 0 | not measured |

This does not balance at Kenmore. Either the street tier reaches only 30 m there, or the limit for a cell in that zone is 8,000, or the target rises. The buildings' own close tier will also fill up: its file is 10 KB in this branch. **Both tiers together need one common limit.** That is the orchestrator's to set.

---

## 10. Faults found in the model on the way

| Where | What is wrong |
|---|---|
| `src/ground.js:80-81` | the carriageway lies 5 mm above the sidewalk; there is no kerb anywhere |
| `src/ground.js:79`, `src/citylights.js:97` | comments give heights 3 cm too low: layer -1 exists in the data, so layer 0 is lifted by 0.03 (491-493) |
| `src/ground.js:90, 500-501` | every street gets sidewalks 2.4 m wide. The survey has 4.0 m on the north side of the central Comm Ave stretch, 4.0 and 4.5 m between Kenmore and Charlesgate West (`refs/survey/sidewalks.json`, eyeballed there) |
| `src/citylights.js:310-338, 397-406` | lamp pools wash the paint out: 2.2 : 1 falls to about 1.05 : 1 |
| `src/markings.js:343-349` and `src/trees-landscape.js:490-508` | tree pits on the student union block are drawn twice, 1.2 m and 1.5 m wide |
| `src/markings.js:591-653` | the Kenmore square's walks and carriageways are drawn again over the ground |
| `src/markings.js:288-293` | the union plaza's "running bond" is lines 1 m apart, not bricks |
| `src/markings.js:243-248` | tactile plates only at signalised crossings, and flat |
| `src/ground.js:524` | 17,858 triangles of railway ties, 22 % of the ground |
| `src/trees-landscape.js:43` | takes 220 m as the high preset's distance; it is 150 (`main.js:48`), so the close trees and pits reach only 68 % as far as meant |
| `tools/measure_culling.cjs:19-31, 40-47` | no view looks at the ground; none by night |
| `src/signal-hardware.js:124-126` | signal posts are square boxes |

---

## 11. Order of work

1. Stencil and reversed order, plain material, pictures compared.
2. Attributes on the ground; `street-surface.js` with asphalt and slabs only; look at it from 1.65 m, down and along, still and walking.
3. Lamps in the shader.
4. The street tier with one lid, then `check_streets.mjs`.
5. The swarm: one part each.
6. Kerb height, if the ruling is to lower.

---

## 12. NOT RESOLVED

- Whether the carriageway is lowered by 0.15 m. Section 3 recommends it; it needs a ruling.
- The real cost of the ground on a graphics card, before and after. Nothing was run for this study.
- Whether the stencil target works with the multisampled target and ambient occlusion on every browser. The three.js code path exists; it was not tried.
- How the two close tiers share the triangle budget.
- How many of the ground's triangles are in a street view (only whole-map figures here).
- Corner radii, true sidewalk widths, joint spacing by street, the size and spots of covers: for the other studies. The survey's own widths are eyeballed (`sidewalks.json`, "measurement_caveat").
- Whether transit's crossings and cut mask survive a lowered carriageway.
- Whether four lamps a square is enough where 141 squares have more.

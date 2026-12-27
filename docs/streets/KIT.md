# Making a part of the street

Read this page and `tools/streets/parts/_covers.mjs` (lies in the paving) or `tools/streets/parts/_standing.mjs`
(stands up, stops the player). That is enough. Nothing else has to be opened or edited.

**A part is one file, `tools/streets/parts/<name>.mjs`.** The bake finds it by listing the folder. Never edit a
shared file for a part; if the kit or a material lacks something, make it in your own file and say so in your report.

## The loop

```bash
npm ci                                       # once
node tools/check_streets.mjs mypart          # a few seconds: budget, heights, overlaps, buildings, solids
node tools/look_street.mjs mypart            # 3 s: tools/cache/look/mypart.png, 0.5 2 10 50 m, day, night, under a lamp
node tools/look_street.mjs mypart --item 12  # another one; --at x,z the nearest to a place; --turn 180 from behind (each has its own file)
node tools/look_street.mjs mypart --game     # the same item in the real game too: tools/cache/look/mypart-game/sheet.png
npm run streets && npm run dev               # walk there (F3 shows a line "streets-close")
```

`public/models/streets-close.bin` is made by `npm run streets` and is **not committed**. Commit your part file only.

## The file

```js
import { lid } from '../kit.mjs';
export const id = 'mypart';          // the file's name
export const order = 50;             // who takes ground first; lower goes first (kerbs 10, ramps 20, covers 30 ...)
export const budget = 500;           // most triangles in any one 25 m cell (code_drawing.md 8.3 shares out 12,000)
export const materials = {};         // only colours the table lacks; each name starts with the id
export function claim(S) {}          // first pass, all parts in order: take ground, draw nothing
export function build(S, out) {}     // second pass: draw
export const solid = (S) => [];      // optional: what the player bumps into
```

- `S.claim(id, x, z, radius, { anything }, { on: 'sidewalk' })` takes a disc of ground, or returns `false` when another
  part or something of the game's is there, or it is not wholly on that surface. `S.claimed(id)` gives them back in `build`.
  A long piece: `S.claimRect(id, x, z, h, w, d, { anything }, { on, margin })`, `w` along its +x.
- **What you add to a thing the game already stands there** (bolts on a lamp foot) needs no claim: loop over `S.lamps`.
- `solid` returns `{ x, z, r, top }` (a post) or `{ x, z, h, w, d, top }` (a box; `w` along the kerb). Give it for
  anything thicker than 0.18 m and higher than 0.4 m that the game does not already make solid. Furniture is already solid.
- Same input, same street: chance comes from `S.rand(id, x, z, 'why')` in [0, 1), never `Math.random`.

## Drawing

```js
out.at(x, z, h, (o) => { ... })      // LIES in the paving: y = 0 is the surface; nothing above LAY.most (2 cm)
out.stand(x, z, h, (o) => { ... })   // STANDS on the ground, or hangs on something that does
```

Inside, metres of the item's own: **+x along the kerb, +y up, +z away from the road** (the front of furniture, the side
people use). `h` comes from `S` (`S.along`, `lamp.h`, ...); `S.facing(nx, nz)` makes one from a direction. Never write
a ground height; `{ y: 1.2 }` as a last argument lifts an item above whatever the ground is there.

| in the callback | |
|---|---|
| `o.put([x, y, z], [rx, ry, rz], () => { ... }, k)` | draw moved, turned (radians), scaled by `k` (negative mirrors). `[Math.PI / 2, 0, 0]` lays what points up over to +z |
| `o.quad(mat, a, b, c, d, uv?)`, `o.tri`, `o.poly(mat, points)` | your own faces: corners `[x, y, z]`, **counter-clockwise seen from outside** (the other side is invisible). Convex and flat |
| every kit shape `(o, ..., { at: [x, y, z], turn: [rx, ry, rz] })` | the same as `put` in one line |

Everything is flat-shaded quads. Draw the same thing the same way each time: a thousand equal items cost almost nothing
in the file, a thousand slightly different ones do. Vary place, turn and which of three or four versions; the tone of
each item varies by itself (`vary` in the material table; `{ tone: -1..1 }` to set it).

**Do not model** what the ground shader draws: grain, joints, cracks, stains, worn paint, the studs on a lid (the
material `cast_iron_lid` asks for them). No lettering, makers or agencies: plates are blank.

### Heights in the paving

`LAY.sheet` 4 mm, `LAY.ring` 7, `LAY.lid` 10, `LAY.relief` 13. Two pieces that overlap must be 3 mm apart, or they flicker.

## The kit

![every shape](kit.png)

`import * as K from '../kit.mjs'`. Units are metres, numbers in brackets triangles. The comment above each function in
`tools/streets/kit.mjs` has all its options; `node tools/look_street.mjs --kit` draws the picture again. (The numbers in
the picture count the grey blocks behind hinges and doors too.)

**Where a shape has its origin.** `box`, `lathe`, `foot`, `bolt` stand on y = 0. Upright faces (`sheet`, `plate`, `sign`,
`panel`, `door`, `louvre`, `hinge`) have their **middle** at 0, their back on z = 0 and look to +z: a door 0.5 m high whose
sill is at 0.1 goes `at: [0, 0.35, z]`. `clamp` has the middle of its strap at y = 0.

| solids | |
|---|---|
| `box(o, mat, w, h, d, { bevel, edges: 'top' or 'all', open })` | stands on y = 0; bevel 5 mm [18], all edges [34], `bevel: 0` [10]. `open: '-y -z'` leaves faces out |
| `bar(o, mat, a, b, w, d)` | square bar between two points [12; `ends: false` 8] |
| `tube(o, mat, points, r, { n, closed, caps })` | pipe along points [2 n a stretch]; `bend(points, R, steps)` rounds the corners first |
| `lathe(o, mat, [[r, y], [r, y, 'other_material'], ...], { n, cap })` | anything turned, from the bottom up [2 n a step]; `...dome(r, y, h)` ends it round. The top is closed: `cap: false` where something stands on it |
| **flat things with an edge** | |
| `sheet(o, mat, outline, t, { bevel, back })` | upright plate, back on z = 0. Outlines: `rect(w, h, r)`, `regular(n, across, turn)`, or your own |
| `slab(o, mat, w, d, { r })`, `studs(o, mat, nx, nz)` | plate lying in the paving [10]; raised studs on it [10 each: dear] |
| `ring`, `disc`, `level`, `border` | flat ring [4 n], round plate [n - 2], rectangle [2], frame [16] |
| **covers** | |
| `lid(o, r)`, `hatch(o, w, d, { leaves })`, `grille(o, w, d, { pitch, way, cross })` | [100], [24], [18 + 2 a bar] |
| **hardware** | |
| `bolt(o, r, { kind: 'hex' 'dome' 'square' 'stud', washer })` | points up [16 to 46]. Under 8 mm use `dome` or leave it out |
| `hinge(o, h)`, `panel(o, mat, w, h, { gap })`, `door(o, mat, w, h, { hand, hinges })` | [64], folded sheet [18 or 26], service door [138] |
| `plate(o, mat, w, h, { bolts: 4 })`, `sign(o, outline, { mat, edge, border })` | blank plates [34 + 24 a bolt], [34 for eight sides] |
| `louvre(o, mat, w, h)`, `chain(o, a, b, { sag })`, `gusset(o, mat, w, h)` | [2 + 4 a slat], [24 a link: dear], [16] |
| `clamp(o, r)`, `foot(o, { w or r, bolts, kind })` | strap round a post [68]; grout, base plate, anchor bolts [154 to 210]: the post then starts at y = 0.036 |
| **placing** | |
| `around(o, n, r, fn, { y, from })`, `row(o, n, pitch, fn)` | round a post at height y, +z outwards, the first turned by `from` (0: the front); in a row along x |
| a flat door on a round post | first a frame sunk into the post, `box(o, mat, w + .03, h + .03, d, { open: '-y -z', at: [0, sill, z] })` with its front just outside the post, then `door` on that front |
| `onKerb(S, kerb, every, back, fn, { jitter })`, `onWall(S, wall, every, off, fn)` | places along a kerb line or a building; `fn(p)` usually claims `p.x, p.z` with `p.h` |

**Materials** (`src/street-materials.js`): `cast_iron` `cast_iron_worn` `cast_iron_lid` (diamonds) `cast_iron_weave` `tread_plate` `polymer_concrete` `rust` `galvanised` `stainless`
`aluminium` `bronze` `brass` · `lamp_black` (the lamp posts) `black_paint` `green_paint` `grey_paint` `white_paint` `red_paint` `blue_paint`
`hydrant_yellow` `hydrant_cap` `signal_yellow` `signal_black` `tactile_yellow` `tactile_red` · `granite` `granite_dark`
`asphalt_dark` `concrete` `grout` `asphalt_patch` `brick` `soil` `mulch` · `timber` `timber_dark` `rubber` `glass` `plastic_black`
`plastic_white` `plastic_orange` `leaf_green` `leaf_brown` `paper` · `gap_dark` (holes and slots). Say what it is made of
and never what colour it is; the looks are changed in that one table. Nothing here glows or is see-through.

## S, the street

| call | gives |
|---|---|
| `S.kerbs` | kerb lines `{ pts, cls, main, avenue, kind, layer, walk, length, closed, gaps }`, sidewalk on the right; `walk` is the sidewalk's drawn width. Side streets, main streets and bridges (`layer` > 0: skip these unless you mean them) |
| `S.along(kerb, every, fn, from)` | `fn({ x, z, h, nx, nz, s, i, gap })` along it; `gap`: in the mouth of a ramp or driveway; `n` points to the sidewalk. Also for `S.walls` |
| `S.inLanes(every, fn)`, `S.parked(x, z)` | points in the middle of every traffic lane `{ x, z, h, tx, tz, nx, nz, s, i, lane }`, +x the way cars go, +z to the kerb; is this a strip of parked cars |
| `S.surface(x, z)` | `carriageway` `crossing` `driveway` `track` `cycletrack` `sidewalk` `path` `plaza` `parking` `pitch` `grass` `wood` `water` `building` `base` |
| `S.y(x, z)`, `S.foot(x, z)` | height of the paving; of what stands on it. `out.at` and `out.stand` ask them for you |
| `S.zone(x, z)` | `main` `side` `path` `far`: how much to spend |
| `S.ramps`, `S.aprons`, `S.slope(x, z)` | kerb ramps and driveway aprons `{ x, z, h, half, flare, depth, ... }` (empty until `src/surface.js` is there); the lean of the paving, which `out.at` follows by itself |
| `S.lamps` | `{ x, z, h, kind: 'main' 'side' 'path', height, scale, layer }`; `S.lampRadius(lamp, y)`, y from the lamp's foot, for what hugs the post (material `lamp_black`) |
| `S.trees` | `{ x, z, h, pit: 'none' 'grate' 'open' 'brick' 'plain', half, trunk, trunkH, radius, form }` |
| `S.signals` | `.poles .posts .bikePosts`: `{ x, z, h, height, size }` (`onLamp`: the game has hung this one on a street lamp), square posts `size` wide; `.heads .pedHeads .bikeHeads` |
| `S.furniture`, `S.furnitureSize(t)` | `{ t, x, z, h, v }`, `t`: hydrant bin recycle pay bollard news cabinet postbox rack blade bladeLamp sign. Shapes: `src/street-furniture.js` buildTemplates. Size: half width, half depth, height |
| `S.crossings`, `S.stops` | every kerb end of every walk crossing `{ x, z, h, width, crossing }`; bus stops |
| `S.places`, `S.walls` | benches, racks, docks, planters; building walls that face a sidewalk `{ ax, az, bx, bz, h, length, osm }` |
| `S.nearestKerb(x, z, max)` | the kerb point nearest to a place `{ x, z, h, nx, nz, d, s, kerb }`, `d` negative on the road; or `null` |
| `S.near(list, x, z, r)` | what of a list (`S.trees`, `S.crossings` ...) stands within r: use it in loops, a scan of the whole list for every metre of kerb takes minutes |
| `S.claim`, `S.claimed`, `S.free`, `S.rand`, `S.facing` | above |
| `S.net`, `S.ground`, `S.transit`, `S.toWorld(lng, lat)`, `S.fromWorld` | the raw road network, map, tracks; coordinates |

Today the paving is drawn at 8 cm and everything the game stands on it stands at 0, so `at` and `stand` differ by 8 cm.
Nothing at 0 is hidden by the paving (it writes no depth): never lift a foot by those 8 cm, it would float.
When the roads are lowered (`src/ground.js` reads crew `core`'s `src/surface.js`; `S.lowered` is then true) both give the
true surface: 0 on the sidewalk, -0.15 on the road. The kerb lines, ramps and aprons are `core`'s as soon as that file is
there. A part that never writes a height needs no change.

## What a piece costs

What stands more than about 100 m outside the border of the player's world (`src/world-edge.js`) is left out of the file by
itself (`REACH` in `tools/streets/bake.mjs`): no camera of the game comes near enough to draw it. Its far shape stays.

The tier is seen to 40 m (25 to 60 by quality), 12,000 triangles a cell for all parts together, 8,000 round Kenmore.
Something 1 cm large is under a pixel from about 10 m: spend triangles on outlines, not on small bolts. The
check prints your fullest cell; for a repeated thing the number of items in that cell is what counts.

## Before you hand in

`check_streets.mjs` all good; every picture of the look sheet looked at, from the front and from behind; one picture in the
game; `git add tools/streets/parts/mypart.mjs` and nothing else.

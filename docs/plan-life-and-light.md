# Plan: life and light

Goal: the campus stops being an empty model. Detailed characters, people walking, cyclists, cars,
buses, trains and traffic lights that react to each other, a day and night cycle with sun, moon,
street lamps and lit windows, and a renderer that only draws what can be seen.

This file is the shared contract. Every build agent reads it first.

## Ground rules (unchanged from the landmark work)

- Plain three.js 0.187 + vite, vanilla JS modules, no new dependencies, no physics engine.
- The scene is drawn into a low-resolution target (`PIXEL_CAP` = 420,000 px) and upscaled. Fine
  detail is lost at that size, so spend effort on silhouette, motion and colour, not on tiny
  geometry.
- Stylized low-poly, flat colours, `MeshLambertMaterial` (or a shader that matches it, including
  fog). No photo textures. Nothing from any photo ships.
- No BU logos, seal, mascot or wordmarks. No real business, brand, agency or vehicle-maker names
  or logos. A bus is a plain bus, a bike-share dock has the real one's
  colours and shape and no name or mark (`refs/survey/bike-share.md`).
- No downloads from the internet at runtime. Assets must be in the repo, made in code or have a
  clear CC0 licence recorded next to them. The workspace can only reach GitHub and npm.
- World frame: metres, +x east, +y up, north is -z. `src/frame.js` converts lng/lat.
- Budgets for the whole frame on a street-level view with everything on:
  about 60 draw calls, about 450k triangles, and no per-frame allocation in update loops.
  Each system reports its own share through `stats()`.
- Everything that moves is simulated only near `ctx.focus` (see below) and culled by hand
  against `ctx.frustum` when it uses instancing.
- Deterministic where it can be: given the same `?t=`, `?hour=` and `?seed=`, a screenshot should
  come out the same. Streets must be populated on the first frame (warm start), not after
  minutes of spawning.

## Shared context

`src/main.js` builds one `ctx` and passes it to every system. Do not edit `src/main.js`; it is
already wired to every module below. If you need something added to `ctx` or to the loop, say so
in your report.

```
ctx = {
  THREE, renderer, scene, camera, canvas, params, frame,
  ground,      // { group, bounds, data }  data = public/data/ground.json
  buildings,   // { group, ... }
  props, collision, transit, player,
  clock,       // src/clock.js
  focus,       // Vector3: centre of the simulation this frame (player, or the fixed ?view camera)
  frustum,     // THREE.Frustum of the camera this frame
  roadnet,     // src/roadnet.js (set before signals, citylights, traffic, people are created)
  signals,     // src/signals.js
  obstacles,   // src/obstacles.js: moving bodies, add yours each frame, read last frame's
  culling,     // set by src/culling.js: sphereVisible(x, y, z, r, maxDist), pointVisible(x, y, z, maxDist),
               // occluded(x, y, z, r), distance(x, y, z). Uses last frame's state.
}
```

Frame order: `clock.update` -> `player.update` -> fixed view -> `ctx.frustum`, `ctx.focus` ->
`signals.update(seconds)` -> `transit.update(seconds)` -> `traffic.update` -> `people.update` ->
`dayNight.update` -> `cityLights.update` -> `culling.update` -> render.

Every system: `create<Name>(ctx)` returns `{ update(dt, ctx), stats?() }`. `stats()` returns one
short line for the F3 overlay (counts, draw calls, ms).

### The clock (`src/clock.js`, done)

- `clock.seconds`: simulation seconds. Trains and signals are pure functions of it. `?t=` freezes it.
- `clock.hours`: time of day 0..24. `?hour=14.5` sets and freezes it. `&dayrate=` un-freezes.
- `clock.sunDir`, `clock.moonDir`, `clock.sunElevation`.
- `clock.night`: 0 day .. 1 night, smooth. Fade lamps, windows, headlights and stars with it.
- `clock.twilight`: 0..1, peaks at sunrise and sunset.

## Modules and owners

| Module | Owner | What it is |
|---|---|---|
| `src/clock.js` | done | time of day and sun/moon direction |
| `src/daynight.js` | A | sky, sun, moon, stars, ambient, fog, shadows |
| `src/roadnet.js`, `src/signals.js`, `tools/bake_roadnet.mjs`, `public/data/roadnet.json` | B | lanes, intersections, walk and bike graphs, signal timing |
| `src/character.js`, `src/player.js`, `src/bicycle.js` | C | detailed characters and the bicycle model |
| `src/culling.js`, `src/buildings.js`, `src/ground.js`, static part of `src/transit.js` | D | chunking, frustum and distance culling, LOD |
| `src/citylights.js` | G | street lamps, lit windows, night glow |
| `src/traffic.js` | E (phase 2) | cars, buses, signal hardware, train crossings |
| `src/people.js` | F (phase 2) | pedestrians, cyclists, parked bikes |

Phase 1 (A, B, C, D, G) runs in parallel. Phase 2 (E, F) starts when B and C are merged.
An agent edits only its own files. Shared files (`src/main.js`, `package.json`, this plan) are
changed by the integrator only.

## Interfaces between modules

### roadnet (B) -> traffic (E), people (F), citylights (G later)

Baked by `tools/bake_roadnet.mjs` from `public/data/ground.json` plus the named-street ways in
`tools/osm-snapshot/736e6c676573b84d.json.gz` (tags: oneway, lanes, maxspeed, cycleway:*). No
street names are written. Loaded by `loadRoadnet(ctx)`.

```
roadnet = {
  lanes: [ { id, kind, width, speed, length, pts: Float32Array [x,z,...], cum: Float32Array,
             next: [laneId,...], from: nodeId, to: nodeId, bus: bool, bikeOk: bool,
             stop: { s, signal: signalId|null, crossings: [crossingId,...] } | null } ],
  intersections: [ { id, x, z, signalized, approaches: [laneId,...] } ],
  walk: { nodes: [ { id, x, z } ],
          edges: [ { a, b, length, kind: 'sidewalk'|'path'|'crossing'|'plaza'|'steps',
                     crossing: crossingId|null } ] },
  crossings: [ { id, a:[x,z], b:[x,z], signal: signalId|null, rail: bool, lanes: [laneId,...] } ],
  bikeways: [ { id, pts, cum, length, next: [id,...], kind: 'lane'|'path' } ],
  busRoutes: [ { id, lanes: [laneId,...], stops: [ { lane, s } ] } ],
  sampleLane(lane, s, out) -> { x, z, heading },   // also works for bikeways
  nearestLane(x, z), nearestWalkNode(x, z),
}
```

Driving is on the right. Lanes are offset from the road centre line by the bake.

### signals (B)

Pure function of simulation seconds, so every client agrees.

```
signals = {
  update(seconds),
  list: [ { id, x, z, intersection, phases } ],
  lane(laneId)       -> 'g' | 'y' | 'r' | null      // null: this lane has no signal
  crossing(crossId)  -> 'walk' | 'flash' | 'stop' | null
  heads: [ { signal, x, z, heading, lane } ],       // where to draw signal heads (E draws them)
  pedHeads: [ { signal, x, z, heading, crossing } ],
  trainHold(crossId) -> bool   // true while a train is on or about to reach a rail crossing
}
```

Trains keep their schedule (`trainsAt(t)` is pure). Signals read the schedule ahead and hold road
and walk movements across the reservation while a train passes. Cars and people obey the signals.

### character (C) -> people (F)

```
createCharacter(look?)            -> the player's single detailed character (same API as today)
createCrowd({ capacity, kind })   -> { object, setCount(n), set(i, { x, y, z, heading, speed, phase,
                                       look, pose }), update(dt) }   // few draw calls for all
LOOKS: list of looks (body build, skin, hair, top, bottom, shoes, bag ...), seeded random pick
createBicycle / bicycle crowd     -> same idea, rider pose 'ride'
```

The player rides the parked bikes: people hands them over with
`ctx.player.setBikes({ crowd, list })` (the parked bikes' instances and where each stands), and
`src/player.js` moves the one taken (E) through the crowd's setters and writes back to `list`
where it is left. `poseMount(pose, u, crankTurn)` in `src/character.js` is the getting-on
animation; `createCharacter().update` takes `{ mount, pedal, crank, lean }` while in 'ride'.

Poses at least: stand, walk, run, wait (idle with small shifts), sit, ride.

### dynamic obstacles (phase 2, added by the integrator)

`ctx.obstacles`: a per-frame list of circles and boxes (cars, buses, trains, people) that the
player is pushed out of and that vehicles and people brake or steer for.

## Verifying

- `npm test`, `npm run build` must pass.
- Screenshots with the headless helper `shoot.cjs` at `?hour=` 9, 13, 18.6 (sunset), 21 and 2,
  with `&t=0`, from: Marsh Plaza, Comm Ave at BU Central, the BU Bridge intersection, Kenmore.
- Each system reports draw calls, triangles and update milliseconds in its own `stats()`.

## The camera

`src/camera-way.js` says where the camera behind the player may be outdoors; `updateCamera` in `src/player.js` asks it, nobody else decides.

- The lens has a size. The way from the player to the camera is a tube of 0.2 m, traced by asking how much room there is (`roomAt`) and
  going on so far. The near plane is the widest of 0.3, 0.2, 0.13, 0.08 and 0.05 m whose corners (on a screen of any shape) fit into the room
  round the lens. It is 0.3 in the open, so far layers of the ground are told apart as before; closer only beside something.
- What is thin does not end the way but cuts it into stretches, and the boom always stands on one of them (`from`, `till` in `reach`, `follow`).
  Thin is what takes less than 1.4 m of the way with the open behind it, and anything that is no wall to both sides (`broad`: looked at 0.9 m to
  his left and right). What covers him (`covered`: from 0.45 m to both sides of him too) brings the camera in after 0.35 s. What he is seen past,
  a strut, a post, the edge of an awning, never brings it closer than 1.3 m: it steps over to the stretch behind. Beams (`F.slim`, narrower
  than 0.6 m, `src/streets/river-bridges.js`) only keep the lens out; on the river bridge he walks through them.
- It comes in at once only where it would be inside something. A wall is seen coming 0.45 s ahead from how he goes and the view turns, and the
  boom is on its way on a damped spring by then, the same at every number of pictures. What is still to come in t seconds counts only for what
  6 m/s (`CAM_CLOSE`) could not make good until then: so it does not shy at walls it never reaches. It goes out after 0.35 s, or 1.8 s where it
  was just let out and called back (a row of bays).
- The point it looks at stays 0.25 m under what hangs over him (`head`): a flying car held up against a roof has its own eye in it.
- Who flies hands over the floor under him; the ground under the camera counts as well (`sunk`).
- Of the detail tier only what reaches out from a wall stops the camera: Warren's works, awnings, canopies, hedges, the landings of fire escapes
  (`WORKS` in `tools/bake_camera.mjs`). Railings and scaffold tubes do not, and do not melt: that material has no `discard`, which would cost every wall.
- Posts, trunks, signals, cars, signs and shelters melt (`src/lens-way.js`), people too (`lensRoom` in `src/character.js`).
- A new deck, wall or roof by the river or over a street stops it by being drawn there (`src/streets/river-bridges.js`) or through `npm run collision`.

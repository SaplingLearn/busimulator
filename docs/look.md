# The look: light, air, water and film

What lies over the campus model to make it read as a place. Everything is worked out in shaders or in code; no
photo is loaded. Which preset has what: `QUALITY` in `src/main.js`.

| Effect | What it does here | Where | From |
|---|---|---|---|
| Procedural grain | asphalt, concrete, brick, stone and grass have their own grain | `src/look-grain.js`, `src/street-surface.js` | low |
| Grooves (normal relief) | joints between bricks and slabs are cut in and catch the sun on one side | `src/street-surface.js` | high |
| Roughness | wet film and standing pools beside dry paving; the pools stand where the ground dips | `WET_GLSL` in `src/street-surface.js`, `src/weather.js` | low |
| Ambient occlusion | corners and creases go darker | `src/ambient-occlusion.js` | high |
| Soft sun shadows | sharp at the foot of a thing, soft far from it | `src/look.js` (the sun's shadows) | high |
| Mirror images | wet ground and the river show the last frame: windows, cars, people, signals | `src/look-mirror.js` | high |
| Clear shallows | the river near its bank is seen into, bent by the ripples: stones, weed, fish | `src/streets/river.js` | medium |
| Caustics | a net of light on those stones, and thrown up onto bridge undersides and river walls | `src/streets/water-light.js`, `src/streets/mesh-kit.js` | medium (undersides and walls: low) |
| Air | haze that pushes far roofs back, sunbeams between trees and houses, mist round lamps | `src/picture.js` | high |
| Bloom | light spreads round lamps, windows and the low sun | `src/picture.js` | medium |
| Light through things | leaves against the sun, falling petals, blinds, frosted lamp glass (hot middle, warm rim) | `src/trees/shade.js`, `src/drift.js`, `src/building-glass.js`, `src/citylights.js` | low |
| Edge light | a thin line of sky light round people | `src/character.js` | low |
| Falling leaves and petals | leaves in autumn, petals under blossom in spring, now and then a leaf in summer | `src/drift.js` | medium |
| Film | ACES-like curve; then fuller colour, cool shadows and warm lights, darker corners, grain | `src/look.js` (`lookTone`, `lookFilm`) | tone: low, finish: medium |

## Switches

| In the address | |
|---|---|
| `wet=0` .. `wet=1` | how wet the ground is; without it the hour decides (dry by day, wet from about 19:00 to the morning). The `P` key steps through by the hour, dry, damp, after rain |
| `season=spring`, `autumn`, `winter` | trees, and what falls from them |
| `bloom=0`, `air=0`, `mirror=0`, `ao=0`, `shadows=0` | switches one effect off |
| `bench=1` | measures every preset on this computer (`src/bench.js`) |

## Things to know

- The mirrors read the frame before. What was outside that picture is not in them; `lookSky()` stands in, and an image
  fades toward the picture's edge.
- `src/look.js` changes two pieces of three.js's own shaders: the light of `MeshLambertMaterial` (lamp map) and the
  shadow lookup. If a new three.js words them otherwise, the console says so and the plain version stays.
- A production build does not report a shader that fails to compile. Look at the console of `npm run dev` after
  changing one.
- No draw call is added for haze, bloom or mirrors in the scene itself; the leaves are one.
- `src/weather.js` only changes the look. Nobody walks or drives differently on wet ground.

# Crew surfaces: light, ground, lamps, sky, made in code

No photo material and no code that loads one. Everything below is arithmetic and two textures the graphics card grows at the start.

## What was built

| What | Where |
|---|---|
| Stronger sun over a quieter sky light; a gentle film curve on the finished picture | `src/look.js` (`TONE_GLSL`), `src/daynight.js` KEYS, last pass of `src/ambient-occlusion.js`, `toneBlit()` for the plain upscale |
| Ground and paint at true sizes: asphalt with stones, wheel tracks, seams, sawn repairs, a few broken cracks; slabs of 1.5 m; brick 206 x 104 mm; herringbone; pavers; granite; worn paint; lawn | `src/street-surface.js` `groundMaterial()` |
| The same surfaces on kerbs, ramps, warning panels and the close tier. `sheeting` still gives back its colour at night | `KERB_GLSL`, `closeSurface()` |
| Each ground pixel is shaded once, top layer first, by the stencil | `chunkFlat()` in `src/ground.js` turns the triangle order round; list of the drawing order at the top of that file |
| Maps of kerb distance, wall distance and lamp light, worked out at the start | `src/look-fields.js` |
| Lamp light on ground, walls, cars, people and trees in place of the pale discs. Each lamp still comes on at its own moment | `LAMP_GLSL` in `src/look.js`: part of three.js's own Lambert shader, so every Lambert material has it |
| Clouds and high ice, read a few times a pixel, nothing baked | `src/sky.js` |
| Short form: low has no grain, cracks, gum or fine clouds; medium has no sunlit side of the grain | `lookState.y`, `setLookQuality()` |

Seams are hidden by data the ground has: slabs count from the kerb line, a corner is poured in one piece, and a street's own
wheel tracks, seams and repairs fade out inside a junction, where the kerb is farther away than the ribbon's own side.
Wheel tracks follow the lanes of the road network.

The walls got lamp light only. Their masonry was already drawn at true size, and `src/building*.js` is not ours.

![before, after](surfaces.jpg)

## What it costs

Headless on a processor (no graphics card), 640 x 360, both builds from the same data, same views, taking turns, 3 rounds.
The first number is the middle of the rounds, the second the best round; 1.00 is the game before.

| View | high | low | draw calls | triangles |
|---|---|---|---|---|
| Kenmore, 18:00 | 0.89, 1.15 | 0.98, 0.98 | 58, 58 | the same |
| Kenmore looking down, 21:00 | 0.96, 0.96 | 0.98, 1.12 | 59, 58 | 350 fewer |
| Student union, 13:00 | 0.96, 1.07 | 0.91, 0.90 | 59, 59 | the same |
| Straight down, 13:00 | 0.64, 1.03 | not measured | 32, 32 | the same |

The shader is dearer, and shading each pixel once instead of about three times pays for it. **Not measured on a real graphics card.**

Start-up: the two textures and the maps take 0.31 to 0.47 s on this loaded two-core machine without a graphics card, a little
over the 0.3 s asked for. `__sim.lookMs` gives the number on any machine. No file to download, nothing allocated per frame.

Shimmer: with the eye moved by 8 mm, the share of ground pixels that jump by more than 12 of 255 goes from 0.05 to 1.76 % before
to 0.54 to 2.62 % now (worst: brick at the student union). Patterns fade before their unit is a pixel high.

## What whoever joins it must know

- **A new colour in `PALETTE` or `MARKING_COLORS` stays plain** until it is named in `KIND` (`src/street-surface.js`).
- `FlatBuilder` vertices carry `ext` (the attribute `ground`). A colour array that is copied must keep `c.kind`.
- Draw order: anything flat is drawn BEFORE what lies under it. Markings are at -10.8 and -10.6, the ground at -10.7 and -10.5, the openings at -11.
- `cityLights` has no pools any more; a new lamp that should light the street goes into `heads` with `light: 'street' | 'path' | 'platform'`.
- The scene target needs its stencil (`src/main.js`), and the ambient occlusion its depth-stencil texture.
- Colours changed with the new light: road, driveways, sidewalk, plaza, lawn, old paint; `transit.js crossingRoad` and `street-kerbs.js asphalt` must equal `PALETTE.road`.
- A Lambert material that is meant to stay dark at night now takes lamp light within about 11 m of the ground.

## Looked at

About 30 pictures: 0.5, 2 and 10 m and from 12 m up; 9:00, 13:00, 15:00, 18:30, 18:45, 19:00 and 21:00; high, and three at medium and low.

## Known faults

- Slab joints break where a mapped path crosses a street's own sidewalk (a short offset in a joint). Round corners there are none.
- Brick courses kink where the line they follow bends.
- Sawn repairs were not caught in any picture. The rule is in the shader (about one lane cell in 13), not checked by eye.
- Herringbone (west-end buffer, now red as in the study, and Kenmore's junction) was not photographed close up.
- The whole-campus view (`?view=top`), ultra and `?shadows=0` were not looked at with the new light.
- The far kerb, the lawn and water have little pattern of their own; water only has slow blotches.
- Lamp light has no direction: a post throws no shadow under a lamp, and the side of a car away from it is as bright.
- The sky at dusk is still rosy near the sun's side.
- `surfaces-look.md` and `surfaces-look-draft.patch` in this folder are the older state and can go.

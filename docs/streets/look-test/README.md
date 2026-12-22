# Three looks of the same campus

A test to help the owner decide one thing: **may the game use photographed materials, or not?** Today's rule says
no. This branch (`realism/look-test`) is for looking only and is not to be merged as it is.

Open the game with `?look=now`, `?look=made` or `?look=photo`.

- **now**: the game as it is. Checked: pixel for pixel the same as before this branch in three views.
- **made**: no photographs. Road, slabs, brick, granite, worn paint, clouds and light are all worked out in code.
- **photo**: the same, with 13 materials and 2 skies that are free for any use (CC0), listed in [CREDITS.md](CREDITS.md).

Shapes are the same in all three: same triangles, same draw calls. Only surfaces, sky and light change.

## The pictures

Left: now. Middle: made. Right: photo. Cars and people move, so a few stand elsewhere from one picture to the next. Day pictures at 15:00, dusk at 18:57.

| Place | Day | Dusk |
|---|---|---|
| Bay State Road from the sidewalk | [baystate.jpg](baystate.jpg) | [baystate-dusk.jpg](baystate-dusk.jpg) |
| Kerb and ground, Commonwealth Avenue | [kerb.jpg](kerb.jpg) | |
| Marsh Plaza and the chapel | [marsh.jpg](marsh.jpg) | |
| Kenmore Square | [kenmore.jpg](kenmore.jpg) | [kenmore-dusk.jpg](kenmore-dusk.jpg) |
| A row house door from about 2 m | [door.jpg](door.jpg) | |
| A service alley by Bay State Road | [alley.jpg](alley.jpg) | |

## Recommendation

**Allow CC0 photographs, from Poly Haven and ambientCG only, and use them where they win: brick, brownstone,
bark, leaves and the sky.** Keep the code-made road, slabs, granite and paint: there the photographs win little.
Use `made` alone on weak computers and phones.

Whatever the owner decides, take over the light, the ground shader and the lamps from `made`. They need no change
of the rule, and they are most of the step from "model" to "street".

If the answer is no photographs at all, `made` is still a big step. It loses mainly at the front door and in the sky.

## What each look wins

| | made | photo |
|---|---|---|
| Road and sidewalk | Nearly all of the gain: stones, sealed cracks, patches, slab joints, worn lines | A little more grain. Hard to tell apart from 5 m |
| Brick | Real-size courses, but every brick is clean and equal | Clearly better near: chipped edges, uneven mortar, no two bricks alike |
| Brownstone steps | Smooth, looks like plastic | Clearly better: real chips and hollows |
| Limestone of the chapel | Good | A little better |
| Sky by day | Believable, but some clouds are soft lumps | Clearly better |
| Sky at dusk | Weakest part: flat pink clouds | Clearly better |
| Shade, sun, haze, lamps at night | Big gain | The same |

## What each look costs

Measured in the Kenmore view on a machine **without a graphics card**: the processor draws everything. Seconds and
frame times are therefore only good for comparing the looks with each other. **What a real graphics card needs is
not known** and has to be measured before anything ships.

| | now | made | photo |
|---|---|---|---|
| To download, packed | 7.2 MB | 7.2 MB | 13.4 MB |
| of that, new files | 0 | 0 | 6.1 MB |
| Ready to start | 4.8 s | 8.2 s | 7.0 s |
| First picture | 9.9 s | 26.6 s | 15.1 s |
| Draw calls | 39 | 39 | 39 |
| Triangles | 308,560 | 308,560 | 308,560 |
| One frame, 640 x 360 | 494 ms | 953 ms (1.9 x) | 1,478 ms (3.0 x) |
| Extra graphics memory (calculated) | 0 | about 100 MB | about 210 MB |

Each number is from one run, served from the same machine, so download time is not in the seconds. In the
full-size pictures, `made` took 2.1 to 5.3 times and `photo` 2.6 to 5.3 times as long as `now`, with three looks running side by side. Most of
the long wait of `made` is probably its clouds, drawn once by the processor; a graphics card should do that far faster.

## Next to the Manhattan game

Compared with its own published title picture only. The game itself did not start on this machine.

- **Close now:** the grey, cracked road, worn lines, the balance of sun and shade, the sky, brick walls.
- **Still far:** cars and people (flat, few faces), trees (lumps with holes), the kerb (painted on, no height),
  and small things on the street: covers, signs, wires, litter, leaves. Better materials make these stand out *more*.

## Faults left in this test

- Trees are the old lumps with gaps cut into them. Shadows of trees are still solid.
- The kerb is a flat stripe. Crew `core` is building the real one.
- The joints of brick paving are faint from standing height.
- Slabs on open ground follow one direction for the whole campus, so they stand askew on some side streets.
- `made`: pink clouds at dusk. `photo`: the slate roofs still use the code-made slates.
- Cars mirror the sky, but their flat sides show it as one plain tone.
- Picking an hour with the keys redraws the clouds of `made`, which can make the game stop for a moment.

## Work to take it through the whole game

Guesses, in jobs for one crew. This test was about one job.

| Part | made | photo |
|---|---|---|
| Clean up and merge light, sky, ground, lamps | 1 job | 1 job |
| Measure and tune on real graphics cards, all four quality steps | 1 job | 1 to 2 jobs |
| All building materials, each checked on its buildings | 1 job | 2 jobs |
| Trees, shrubs, grass (needs new shapes in both) | 2 jobs | 2 jobs |
| Cars, trains, street furniture | 1 to 2 jobs | 1 to 2 jobs |
| People (cloth, skin, hair; needs new shapes too) | 2 to 3 jobs | 3 jobs |
| Insides behind windows and open doors | 1 job | 2 jobs |
| **Sum** | **about 9 to 11** | **about 12 to 14** |

## Risks for weak computers and phones

- **Graphics memory.** 210 MB more can make a phone's browser close the page. Low and medium quality already load
  the pictures at half size, which brings the materials from about 145 to 36 MB. The files are AVIF; the KTX2 format
  would keep them packed in memory too (about a quarter), but no tool for it was at hand here.
- **Speed.** The ground shader reads up to about 30 pictures a pixel in `photo`. Each ground pixel is now shaded
  once instead of about three times, which pays part of it back. Low quality needs a short version without repairs,
  cracks and the second layer; it is not written yet.
- **Download.** 6 MB more. The game could start with `made` and bring the photographs in later.
- **Old browsers** that cannot read AVIF (before about 2024) would get no picture at all in `photo` today. They need
  `made` as a fallback.
- **Upkeep.** The shaders change pieces of three.js 0.187; an update may break them. They stop with a clear message
  if it does.

## For the crews

| File | What |
|---|---|
| `src/look.js` | the switch, light on every lit thing, gloss, film tone |
| `src/street-surface.js` | the ground shader and its table of kinds |
| `src/look-sky.js`, `src/look-fields.js`, `src/look-materials.js` | sky and its light; maps of kerb line, walls and lamps; the materials |
| `tools/look/` | fetch the files, take the pictures, measure |

- **`streetMaterial()` of crew `tier`** can use this. `lookMat(layer, uv, dx, dy, ...)` in `src/look.js` gives colour
  and relief of one material, and `applyLook(scene)` gives any Lambert material the light and lamps. Its kinds map to
  layers: `stone` to granite, `concrete` to concrete, `brick` to brick, `iron`, `metal` and `paint` to metal,
  `leaf` to leaves, `wood` to bark. The ground's own kinds are a separate list, since they name whole patterns.
- **The stencil works** (`code_drawing.md`, section 2): top layer first, each pixel shaded once, also with
  multisampling and ambient occlusion, in this browser.
- **A map of all lamps** (2 m a pixel) replaces the light discs. White lines stay white under a lamp.
- **The kerb line** comes from a map of distances to the carriageway, 1 m a pixel. No polygons were needed.

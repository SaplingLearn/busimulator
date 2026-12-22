# Crew tier: the workbench for the street's parts

## What there is

| File | What |
|---|---|
| `docs/streets/KIT.md`, `kit.png` | the one page a builder reads; every kit shape in a picture |
| `tools/streets/parts/<name>.mjs` | one part each, found by listing. `covers` is baked; `_standing` (stands, solid, own material) and `_lamp_feet` are examples: a name starting with `_` is only baked when asked for |
| `tools/bake_streets.mjs` (`npm run streets`) | writes `public/models/streets-close.bin` (ignored by git; bake after merging) |
| `tools/check_streets.mjs` (`npm run streets:check`) | the checks of `code_drawing.md` 8.4, for all or by part |
| `tools/look_street.mjs` (`npm run streets:look`) | one item at 0.5, 2, 10, 50 m, by day, at 21:00 and under a lamp, on one sheet; `--game` in the real game |
| `tools/streets/kit.mjs`, `gallery.mjs`, `builder.mjs`, `bake.mjs`, `site.mjs` | shapes; their pictures; `out` and the file writer; the two passes; `S` |
| `src/street-materials.js` | materials by name. The game reads it at load: a colour changed there needs no new bake |
| `src/streets.js` | the close tier in the game, and the collision of what parts call solid |

Shared edits 3 to 6 of section 8.5 are in: options for `CloseTier`; `src/main.js` (tier, `streetFar` 25/35/40/60 m, F3);
`tools/measure_culling.cjs` updates the tier and has twelve views looking down (sidewalk, crossing, plaza; -20 and -60
degrees; 13:00 and 21:00). One more was needed: `placeCityLamps()` in `src/citylights.js`, so that the bake finds the
very posts the game draws. Edit 7 (`trees-landscape.js`) was not in the job and is not done.

## Measured (headless, 4 cores, software drawing: no frame rates on a real graphics card)

- Bake 1.1 s, check 1.3 s, look sheet 2 to 3 s, `--game` about 40 s.
- Load test, a throw-away part with 11.5 million triangles (nearly three times the file's limit): baked in 15 s, 2 MB
  zipped but 146 MB in the browser's memory. Walking through it at the high preset the tier took 0.16 ms a frame on
  average, 1.7 ms at worst.
- Looking down at high: 19 to 24 draw calls and 50,000 to 94,000 triangles at -60 degrees; 49 to 56 and 332,000 to 383,000
  at -20. With only the covers baked the tier adds one draw call.
- The five scripts of `npm test` pass (run side by side, not through `npm test` itself), `npm run build` passes. The game
  runs without the baked file.
- A solid part stops the player: five posts of `_standing` tested in the game's collision.

## Looked at

The kit sheet, the look sheets of `covers`, `_standing`, `_lamp_feet` and a test plate on ramps; `covers` in the game by day
and at 21:00; `_standing` in the game at three distances by day and at 21:00. A helper who had not built any of this made
`_lamp_feet` from `KIT.md` and one example in three rounds; what tripped it (where a door has its origin, closed tops,
`around`'s options, one file for front and back) is mended. `covers` was not scored on the eight points of `TEAM.md`: it is
an example, not a finished part.

## For the other crews

- **core.** `S` already takes the kerbs, ramps, aprons and slopes of your `src/surface.js` (tried with commit ee57dd1:
  kerb side right at all but 7 of 7,462 points; a plate on each of the 868 ramps leans with it). Your heights are used **only
  once `src/ground.js` imports `./surface.js` or `./surface-levels.js`**, because until then the paving is drawn flat at 8 cm.
  If the lowered ground is drawn from another file, change the one line `S.lowered` in `tools/streets/site.mjs`. `S`
  calls `createSurface({ ground, net, layout, collision })`; if the game also passes `posts`, `S` must too, or the
  ramps can differ.
- **look.** The shader goes into `streetMaterial()` in `src/streets.js` (the look sheet uses it too). Vertices carry `color`,
  `uv` in metres (a lid: from its middle) and `streetKind`: x the place in `STREET_KINDS`, y a number equal within one item.
  At night the additive lamp pools wash covers out almost completely, and standing pieces are nearly black.
- **Whoever merges.** Run `npm run streets` and `npm run streets:check`. With all parts together the check also tests the
  12,000 triangles a cell (8,000 within 130 m of Kenmore) and parts on one spot.

## Not done, and limits

- The places of the covers are a rule (ESTIMATE), not records.
- One normal a face, as in the buildings' tier: round things show their facets. Nothing glows or is see-through.
- People and cars do not know the solids of parts, only the player does. The check warns of a solid on a road or crossing.
- The check cannot see a face turned the wrong way round (it is invisible), nor upright faces that flicker, nor that
  something hangs in the air: look at the sheet from both sides.
- Without `src/surface.js`, `S.kerbs` has square corners and no gaps at ramps and driveways.
- Both close tiers together still have no common triangle limit (`code_drawing.md` section 9).

# Blocks B and C, lamps and signs: state when the work was put on hold

2026-12-22, about 21:56 UTC, branch `realism/city-records`. The owner asked for a hold. Everything sound is pushed; nothing is
half written. The places themselves are described in [records.md](records.md).

## Done

- **Lamps, middle and far shapes**: seven kinds with their measures in one table, `src/lamp-looks.js`, drawn by
  `src/lamp-models.js` in one batch with the banners. The avenue lamp now has its real height (arm 7.57 m, tip 7.98 m) and a
  straight arm. Which kind stands where comes from the street, in the records bake; for streets the study does not name it is an
  ESTIMATE, and so are all highway and octagon sizes.
- **Lamps close up** (`tools/streets/parts/`): `lamp_avenue`, `lamp_acorn` (also path lanterns), `lamp_concrete` (also timber),
  `lamp_octagon` (also highway), `lamp_feet`.
- **Glow** (`src/citylights.js`): neutral white lanterns, halo by lantern size. The pools on the ground were left to crew `look`.
- **Signs**: stacking and flat shapes in `src/street-signs.js`; close up `sign_posts`, `sign_straps`, `sign_stop`, `sign_turns`,
  `sign_warning`, `sign_parking`, `sign_blades`. The only wording is STOP; a lone P may stand on parking plates.
- **Pay places**: slim meter and slant-top kiosk, `pay_places`.
- **Kit**: `S.lamps` has `look` and `spec`, `S.signs` is new, `S` reads the street records. New material kind `sheeting` in
  `src/streets.js`: signs give back their colour at night. **Crew `look`: keep that when you replace `streetMaterial()`.**

Checks: `npm run streets:check` is all good for all 14 parts, and every `npm test` suite passes. High preset, headless, with the close
tier: bridge view 438,000 triangles (463,000 before), Packard's Corner 447,000 (458,000), Kenmore at 18:00 362,000. The last
small sign changes came after that count.

## Not done

- **No independent score.** Two judges (lamps; signs) were stopped before they reported, so no part has passed the eight points of
  `TEAM.md`. I looked at 12 close views by day in the game myself; at night only the lamp glow, before the close-up parts.
- Not checked: jumps between the close, middle and far shapes.
- Known weak spots, from the builders: tube holes only front and back and too sparse; sign edges look 23 mm thick from the side;
  straps end slightly past the pole; acorn cap without ribs; the broom on cleaning plates is hard to read; name blades hang by
  their middle in the middle shape; warning plates under lime walkers should be lime.
- Lamp heads inside tree crowns: crew `trees`.

## Next

1. Have the lamps and the signs judged by someone who did not build them, by day and at 21:00; fix what fails.
2. Look at 30 to 45 m for jumps between the shapes (`LAMP_POSTS.nearFar` 32 m, furniture near shapes 65 m, close tier 40 m).
3. Packard's Corner has only 3,000 triangles to spare. Lamps, signs and the close tier are about 8,000 of its total; buildings and
   ground are most of the rest.

## How to test

```bash
npm ci && npm run streets && npm run build && npm test && npm run streets:check
node tools/look_street.mjs sign_stop --item 3          # one part alone, seconds
npx vite preview --port 4201 --strictPort &            # then pictures in the game:
node tools/shoot.cjs 4201 out $(node tools/look_at.mjs lamp:101.9,20.9,5,7 night:101.9,20.9,5,14,21)   # name:x,z,look height,distance,hour,side
```

`public/models/streets-close.bin` is not committed: without `npm run streets` the close-up parts are missing. After map or road changes:
`npm run roadnet`, `npm run records`, `npm run streets`.

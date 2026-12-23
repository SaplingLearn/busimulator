# Crew trees: state when the crews were held (22 Dec 2026)

Everything below is on `realism/trees`, which also contains `realism/city-records` (as of fc13150) and
`realism/streets-tier` (as of c22e04f). Pictures: `trees-sheet.jpg` (streets by day, the same at 21:00, four kinds).

## Done

- **All trees are new** (`src/trees/`): 17 kinds of tree and a shrub, each a rule in `kinds/`, 1 to 4 grown sizes, 1 or 2
  seeds, turned, mirrored and scaled per tree. Trunk width, height and crown from the city's records and the size table of
  `planting.md` 1.2; unknown kinds by place (`place.js`).
- **Close up** tapering trunk with flare, bark by kind (ridges, plates, flakes, patches, bands), three orders of branches,
  sprays of leaves drawn in code, light through the leaves, wind in the vertex shader, stakes on new trees.
- **Farther away** the number of leaf sprays falls smoothly; from about 11 crown radii one square with a picture of the same
  tree, baked at load from 21 directions. The shadow is that picture seen from the sun, with sun flecks.
- **Season** in one place, `src/trees/season.js` (or `?season=winter`): summer (now), autumn, winter, spring.
- **Night** each crown is lit by its nearest lamp, white or warm.
- **Jobs 57 to 60**: parts `tree_pits`, `granite_planters`, `bed_rails` (shared rules in `tools/streets/tree_beds.mjs`); the
  reservation rows and their shrubs in `place.js`. Old balloons, brick-walled pits and grates are gone.

## Costs (high preset, 21 views at 18:00, headless; old build against this one, camera pass and shadow together)

| | Old | New |
|---|---|---|
| Trees, worst change | 12,162 (Mall) | 47,940: +35,778 |
| Views from the bridge and the overview | 24,400 and 25,280 | 4,830 and 5,832 |
| Draw calls for trees | 2 or 3 | 2 |
| A far tree | 32 triangles | 2 |

After this table was measured the cap on near trees went from 55,000 to 70,000 triangles (`NEAR_CAP`, `forest.js`); the Mall
was the only place that reached the old one, so its change can now be up to about +58,000. NOT measured again.
Per frame: a few comparisons. The draw list is made anew after 1.3 m or 4 degrees: 0.1 to 1.2 ms in most views, 5.8 ms at worst
(just after loading). Loading: about 1 s to grow the trees on the main thread; the pictures' time on a real GPU is NOT measured.

## Checked

All six parts of `npm test`, `npm run build` and `streets:check` passed, on the commit before the last two small ones (lamp
colour, the cap); only the build was run after those. Pictures of all kinds at 1, 5, 20, 50 m by day, two kinds at 21:00.

## Not done, in this order

1. **Lamp heads in crowns** (the orchestrator counted about 59). Plan: in `shade.js`, shrink cards and thin twigs near the
   lamp head; each tree's nearest lamp is already in `uTree`, but at the pole, so add the arm (`cityLights.lampDirs`).
2. **From campus photos** (bu.edu, looked at only): real street trees are airier and more olive. Raise `step` in `TILES`
   (`leaves.js`) by about a fifth, let one spray in nine stand out of the outline, take a little saturation from summer
   leaves. Autumn trees turn unevenly: more colour spread between sprays. Blossom is too dense: leaf share 0.9 to about 0.45.
3. **The comparison with photos by kind is NOT done**: Wikimedia refused nearly all requests.
4. **No independent review**: the helper was stopped before it reported, so there are no scores.
5. Merge the newer `realism/city-records` (c2e0db2).
6. Pits rarely touch the kerb: the recorded trees stand 2 to 4 m from the kerb the map draws. Look again after crew `core`.
7. `src/markings.js:348` still paints a square pit under some trees of the student union block.
8. Lifted slabs round old roots; winter, spring and autumn seen on single trees only, never in the game; presets low, medium and
   ultra not looked at; trunks do not stop the walker.

Guesses to know about: which beds are raised (`BED_SHARE`, a quarter of the avenue's trees) and the kinds in the reservation
rows are ESTIMATES; the records do not say.

## How to test

`npm run streets && npm run build`, then `npm test`. Single trees: `npx vite --port 4310`, then
`node tools/shoot_trees.cjs 4310 out.jpg kind=elm size=3 d=1,5,20,80 hours=13,21 row=1`. In the game: `tools/shoot.cjs`; F3
shows a line "trees".

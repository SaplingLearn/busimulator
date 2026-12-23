# Crew planting: hedges, front gardens, and what lies on the ground

![by day, and at 21:00](planting.jpg)

Jobs 61 to 72 of `JOBS.md`. Branch `realism/planting`, with `realism/streets-next` (509b068) merged in. Not pushed.

## What there is

| Part (`tools/streets/parts/`) | What | Triangles |
|---|---|---|
| `front_gardens` | the beds between walk and house: ivy, mulch with shrubs, lawn; the low granite edge stones, broken at every stoop; the railed areas of the row houses planted | 360,000 |
| `hedges` | clipped yew and box, 0.7 to 1.1 m, in the deeper beds | 175,000 |
| `beds` | annuals in some mulch beds, pots beside doors at street level | 39,000 |
| `lawn_edges` | worn tongues of soil and tufts where a lawn meets a walk | 139,000 |
| `ivy_weeds` | weeds behind the kerb stone, at wall feet, along the railway's fences | 130,000 |
| `leaves` | single leaves under each tree, size and colour by its recorded kind | 70,000 |
| `drifts` | leaves and grit in the gutter, at the garden edging, beside doors | 183,000 |
| `litter` | cups, cans, napkins, cigarette ends, all blank, sparse | 84,000 |
| `river_plants` | reeds and long grass at the water's edge | 14,000 near, 46,000 far |

Shared by them: `tools/streets/frontage.mjs` (where the beds may lie, the doors, the railed areas; read from the kerbs and
the building models, no typed place), `tools/streets/plants.mjs` (leaf, ivy, tuft, shrub), `tools/streets/far.mjs` and
`src/planting.js` (the far mesh).

**How a bed is found.** Every 0.5 m along a kerb: the walk stays free for 2.75 m or to the end of the drawn walk; the bed goes from there to
the first wall, bay, stoop or area kerb of the models. It stops at doors (1.15 m or more each side of the middle), driveways, ramps, furniture
and the lines people walk. So it follows the streets if their width changes; nothing has to be moved by hand.

**Far and near.** The ground of the beds, edge stones, hedge and shrub bodies and reeds are one mesh drawn at every distance (`planting-far.bin`, one
draw call, not committed, made by `npm run streets`). The close tier only adds leaves and single stones on top, so nothing pops.

**Winter.** `npm run streets -- --winter`, then `?snow=1`: snow banks behind the kerbs, open at ramps, crossings, driveways and stops; white lawns and beds.
Off by default, and then not loaded. One more draw call when on. Snow is not solid.

## Cost (high preset, headless, 960 x 540, whole frame with shadows; same build, with and without the planting)

| View | without | with |
|---|---|---|
| Kenmore busway, west, 18:00 | 58 calls, 532,190 triangles | 59, 540,660 |
| Bridge, east, 17:30 | 58, 461,413 | 59, 462,195 |
| Packard's Corner, 17:30 | 60, 451,763 | 61, 456,093 |
| Avenue at Blandford St, east, 18:00 | 55, 387,439 | 56, 390,177 |
| the same, west | 59, 422,890 | 60, 428,819 |
| Avenue at Marsh Plaza, east, 13:00 | 56, 382,606 | 57, 387,040 |
| from 90 m up | 49, 429,911 | 50, 430,883 |
| Bay State Road at x 900 | 43, 293,094 | 44, 311,962 |

One draw call more in every view but the Mall (none). Kenmore, the bridge and Packard's Corner were over 450,000 before. `streets-close.bin` grows from 2.37 to
3.56 million triangles, 31 to 49 MB in memory, 4.1 to 9.7 MB zipped; `planting-far.bin` is 0.7 MB zipped. Fullest cell 10,300 of 12,000
(x 573, z -47), of which 7,300 are planting. The bake takes about 3 s longer.

## Checked

- `npm run streets:check`: all good, 30 parts. `npm test` passes, all eight suites (see the reply for the run on the last commit).
- The robot now meets what the parts call solid (about 990 solids: hedges, shrubs over 0.4 m, pots) and sees them as drawn; the same lines are in crew alleys'
  `tools/robot`. Of its open findings three touch planting, all "cut off": a bit of ground closed off behind a hedge or shrubs. None is a door, stoop, ramp or walk line.
- Looked at in the game: Bay State Road at 0.7, 2, 10 and 50 m by day, two places at 21:00, the river bank, a lawn edge, pots at a door, the avenue at Granby St, snow.

## Not done

- **Puddles (70):** built, looked at, taken out. Without a mirror a flat patch reads as a cover. It belongs in the ground shader.
- **The brown gutter wedge (71):** left to crew surfaces, whose shader draws it. Here are only the leaves and grit on it.
- **Ivy on walls (66):** no source says which walls, and the bake does not know where the windows are.
- The clipped hedge of the central campus (planting.md 1.5) has no resolved place. The six hedges of OpenStreetMap lie on the far shore; not built. The
  old hedges and shrubs of `src/trees-landscape.js` are as they were, without leaves.
- Which bed has ivy, lawn, hedge or flowers is an ESTIMATE by chance; so are pots, reeds, weeds, litter and amounts of leaves.

## Known faults

- The ground of mulch beds and lawns is one tone with a soft mottling: seen from 1 m it is flat. The far mesh is plain Lambert and does not get the street shader.
- In the study beds are 2 to 4 m deep; here they fill the ground up to the drawn house, up to 6.4 m on the south side.
- The leaves lie the same in every season. They were kept few and brown, because the trees are green by default.
- The worn lawn edges are the weakest part: flat tongues with a hard outline, small tufts. They read from 3 m, not from 1.
- Railed areas: about a quarter are left as stone on purpose.

## For whoever joins this

- Shared files touched: `src/main.js` (two lines), `src/streets.js` (gives back `solids`), `tools/bake_streets.mjs` (writes the far mesh; `--winter`),
  `tools/robot/world.mjs` and `drawn.mjs` (as crew alleys; keep theirs, it does more), `.gitignore`.
- **`npm run streets` now writes two files**; without `planting-far.bin` the beds have leaves but no ground.
- Crew alleys has a far mesh of its own. The two could share one draw call; `far(S, out)` in a part is all that is needed here.
- Crew trees moves trees and adds pits and planters: run `streets:check` after joining. `leaves` and `drifts` use `S.trees` in the order of `S.ground.treeInfo`; if
  the order changes, leaf kinds go wrong (not the places).
- The close tier may hold 60,000 quads on the card (`STREETS.capacity`). With all crews' parts together look at it on Bay State Road.
- To make it lighter: `lawn_edges`, `ivy_weeds` and `litter` give least for their triangles.

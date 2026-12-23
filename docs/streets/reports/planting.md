# Crew planting: hedges, front gardens, and what lies on the ground

Jobs 61 to 72 of `JOBS.md`. Branch `realism/planting`, with `realism/streets-next` (509b068) merged in.

## What there is

| Part (`tools/streets/parts/`) | What | Triangles |
|---|---|---|
| `front_gardens` | the beds between walk and house: ivy, mulch with shrubs, lawn; the low granite edge stones, broken at every stoop; the railed areas of the row houses planted | @FG |
| `hedges` | clipped yew and box, 0.7 to 1.1 m, in the deeper beds | @HE |
| `beds` | annuals in some mulch beds, pots beside doors at street level | @BE |
| `lawn_edges` | worn tongues of soil and tufts where a lawn meets a walk | @LA |
| `ivy_weeds` | weeds behind the kerb stone, at wall feet, along the railway's fences | @IV |
| `leaves` | single leaves under each tree, size and colour by its recorded kind | @LE |
| `drifts` | leaves and grit in the gutter, at the garden edging, beside doors | @DR |
| `litter` | cups, cans, napkins, cigarette ends, all blank, sparse | @LI |
| `puddles` | about 100 small wet patches at ramp feet | @PU |
| `river_plants` | reeds and long grass at the water's edge | @RI |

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

@REST

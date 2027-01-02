# The scan of the whole map (27 December 2026)

2,245 places, a net over every street, path, square, yard and bank inside the map, each photographed at eye level (1.7 m) in two
opposite directions: 4,490 pictures. Reviewers looked at every picture in parts, wrote down what is missing or wrong with its
place and cause, and a second look threw out what did not hold. 2,285 findings remained: 93 severe, 1,314 middling, 878 small. By
kind: 415 wrong shapes, 415 plain or unfinished, 320 gaps and seams, 229 in the wrong place, 227 textures or noise, 172 missing,
127 floating, 108 cutting through something, 76 about people, 63 light or shadow, 43 empty, 26 vehicles, 64 others.

They were not mended place by place but **by cause**: each cause is one rule in a generator or a drawing routine, so it holds for
places nobody photographed. The commit messages between the merge of the insides and this file name each rule. The large ones:

| Cause | Rule now | Where |
| --- | --- | --- |
| Black rectangles for doors, doors on top of windows, no way in at the back | every background building has real doors on every open side; windows, hedges, beds, bins and outdoor units give way to them | `tools/closeup/grammar.py`, `tools/interiors/facades.json`, `src/furniture/`, `tools/streets/` |
| Shops without a door | a glass door in the shop front (`_shopfront`); nothing is painted on the glass | `tools/closeup/grammar.py` |
| Bare sheets of asphalt and slabs, slivers, torn edges | leftover land is lawn, squeezed asphalt is walk, clean outlines, paths lead on to paving; trees in pits and benches on empty squares; loose groups of trees on large empty lawns; thin strips of lawn along a walk are paved | `tools/bake_cover.mjs`, `tools/cover/outline.mjs`, `plaza_trees.mjs`, `lawn_trees.mjs`, `slits.mjs` |
| Slabs to the horizon outside the map | car parks with bays and islands by the streets, lawns with trees farther in, some parked cars | `tools/bake_beyond.mjs` |
| Mosaic leaves, faceted shrubs, ivy like cactus, reeds on the path | leaf pictures without joints, round shrubs, ragged ivy that leaves windows free, reeds only in the shallows | `src/planting.js`, `src/shrubs.js`, `src/foliage.js`, `tools/closeup/` |
| Rails that stop, loose ties, lane dashes in the air | tracks run on through crossings and past the edge of the map, stone and ties end together | `src/transit*.js`, `src/markings.js` |
| Stray fence panels, gaps at corners | one line of chain-link along the turnpike that meets the parapet's posts | `tools/streets/parts/railings.mjs` |
| Outdoor units, skips and carts before doors | keep off every door and low window | `src/furniture/`, `tools/streets/` |
| Beards like masks, skin-coloured shorts, hands off the bars, riders inside cars after a leap | see `src/character.js`, `src/people.js`, `src/life-core.js` | |
| Rooms behind glass that hang in the air, tall bare shop walls | transoms show ceiling and lamps only; garage columns reach a beam; walls over 3.3 m have a frieze over a moulding, pictures hang above the racks | `src/room-shader.js`, `src/room-kits.js` |
| Willows with spikes on top | sprays on top of the dome lie over it before they hang | `src/trees/grow.js` |

The traffic test turned up one more cause of jams on the way: at a junction the first car also gave way to the car right behind it, or
to itself round the block, and nobody moved (`onlyBehind` in `src/traffic-sim.js`).

## How much is gone

The 93 severe findings were photographed again and looked at one by one: 85 are gone, 8 are open or half mended (first two lines
below). Of the 2,192 middling and small ones a random 72 were photographed again: 37 are gone, 23 are still there, 12 cannot be
told from the picture (a car or a passer-by stood there, or the finding named the wrong picture). So about half of the smaller
ones remain, mostly single places without a shared cause.

## What it costs

Kerbs flush with the ground, thin grass at the edges of lawns and the footpaths are kinds of the ground of their own
(`FlatBuilder.thin` in `src/ground.js`), because the distance at which something stops being drawn belongs to a kind
(`src/culling.js`): 160 m for kerbs and grass, 700 m for footpaths, farther the higher the eye (not from a room: `highIn`; from a room high up the houses' small things end nearer too: `highRoom`; and what lies behind the wall between two windows is left out: `src/pane-gap.js`). Pieces are sorted by layer first and
by cell second, so that neighbours stay in one run of the draw list.

## Together with the work on main of the same day

These fixes and the new fronts, records, banners, border and Warren Towers on `main` were made side by side. Where both had mended
the same thing, one of the two stays:

- Lawns have one function, `lawnAt` in `src/street-surface.js`. Morse Auditorium has one ivy (`ivy` in `tools/closeup/kit.py`); a
  second one laid over it had taken most of the first away. The street in the glass is `glassStreet` in `src/glass-rooms.js`.
- `src/pack.js` writes the number of a row in three bytes when a mesh has more than 65,535 different rows.
- The insides read windows from the finished outsides (`tools/interiors/_facade.py`): a triangle is the end of a skylight, no window, and
  a strip lower than 0.8 m does not make a court (`_auto/base.py`). Two bathrooms had been walled up behind a skylight.
- Traffic: two cars that wait for each other let go when both have stood long enough, whatever the light says; a truck never picks
  a lane that is closed to it.
- Awnings and plinths outside the border of `src/world-edge.js` are left out beyond 90 m on purpose.
- The two lots of new detail together were over the triangle budget at the crossing east of Kenmore. The narrow strips of the walls
  now have a drawing distance of their own (`STRIP` in `src/buildings.js`): 443,000 triangles on average there, 456,000 at most for
  moments (before the merge 438,000 and 460,000); the other busy views lie between 406,000 and 424,000.
- Buses are tried on several routes a step, not on one: a stop could stay without a bus for seconds.

## Still open

- 82b: outside the north edge (312.9, -656.5) a wide field of slabs is still empty. 2105b (-1283, 604): a triangle of paving in the lawn.
- 104a, 1624a, 1626a, 1627a, 265b: paving of several kinds meets at odd angles where the survey and the map disagree. 781b: a bare yard.
- Crosswalks and centre lines the map does not know (1663b, 1667a, 1111b, 1390a, 1448a, 1522a, 1593b, 1028b, 1556b).
- 1785a: the trolley's tunnel mouth is plain. 1773a, 1982b: roof edges at corners. 2027a: once, the feet of a row of
  windows were sheared sideways; in ten tries it did not come back and the cause is not known.
- (229, 472): a kerb bulges into the road beside two lanes; their middles come within a metre of each other and once in a while two cars touch.
- 1695b: a stretch of street without utility poles between two that have them.
- In the sample, still there: hedges read as boxes of cells close up (482b, 1765a), yards without fences, bins or sheds (1030b),
  back walls of large blocks without a door (1901b), a wall that rises straight from the asphalt (734b, 1516b), bands of worn earth or
  rough grass with a ruler-straight edge (1745a, 150a, 98b, 521b), a board behind a door in a meeting room (2034b), a root that
  stands apart from its trunk (405b), a white plate on the underpass wall (588b), a crack drawn as dashes (321a).

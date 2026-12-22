# Crew network: report

Branch `realism/network`, with `realism/streets-core` at ee57dd1 (surface.js) merged in. Sources: the
audit, `poles_signs.md` 1.2 (which junctions have arms), `markings_covers.md` (bar sizes, which
crossings are painted). `npm run build` and every test of `npm test` pass; the tests were run side by
side, not through the one command. The bake gives the same bytes twice.

## How it works now

- `src/street-shape.js` answers what lies at a point (street, driveway, railway, sidewalk), from core's
  true kerb lines. The bake and the tests both use it.
- `tools/bake_roadnet.mjs`: a crossing is what lies between two kerbs along the whole path, not a width
  round a centre line. Walk nodes wait 0.35 m behind the kerb.
- `src/road-paint.js`: all lane, centre, edge and bike lane lines and stop lines are worked out in the
  bake, so that a test can check them. They stop at kerbs, decks, painted crosswalks and open junctions
  and run on past alley mouths.
- `tools/patch_ground.mjs`: cycle ways mapped across the bridge deck's road no longer pave a strip over it.

New in `roadnet.json` (format in `src/roadnet.js`):

| Field | What |
|---|---|
| `crosswalks` | 430, each once: kerb points `a`, `b`, width, painted style, where the two sides meet the kerb |
| `ramps` | 796 for crew `core`: kerb point, kerb normal, direction of the walk, width, crosswalk, pad distance. None on islands under 2.7 m deep (core cuts those through) |
| `paint` | lines and stop lines |
| `heads[7]` | 1: the head stands on a post, not on an arm |
| `parking` | now also the residential streets |

## Faults

| # | State |
|---|---|
| A4 | fixed. One row inside the road along one kerb; none where the road has no room (1.7 of 17 km) or has a painted bike lane |
| A5, A6, B6, B26 | fixed. 0 of 395 poles within 0.3 m of a carriageway |
| A7, A8, B8, B12 | fixed. Bars only between kerbs, pads only on the sidewalk |
| A12 | fixed. 58 approaches with one mast and one arm; 76 posts for single lanes and for avenue junctions that the city data shows without arms |
| A13 | fixed: no paint across alleys, the sidewalk is meant to run on (core, A14) |
| B1, B39 | fixed. Fence and kerbs keep out of every street, the flyover too; corners meet |
| B3, B13 | fixed. Folded junctions no longer drag a road off its drawing |
| B4 | fixed |
| B15, B37, B38 | fixed |
| B30 | the paint is fixed. The pale line still seen there is a sliver of sidewalk between two road ribbons; `surface.js` closes it, so it goes when core's streets are drawn |
| B31, B32 | fixed. No crosswalk lies on another |

## Checks

`tools/test_roadnet.mjs`, section 11: poles (road, track, crossing, wall, each other), one mast for an
approach, bars, kerb to kerb, doubles, pads, lanes, lines, stop lines, paint under a deck, every parking
place with the largest car, trees, lamps, the Mall's fence. The parked car check is here and not in
`test_traffic.mjs`, because the places are baked. Faults that others own are held at today's number and
may only be lowered: `TREES_IN_ROAD` 3, `LAMPS_IN_ROAD` 27 (crew `records`). Five street lanes are
allowed to miss the drawn road (three on the turnpike, two at the east edge of the map).

## Pictures

48 audit views before and after at 13:00, three at 21:00, all at the high preset. I looked at contact
sheets of about 35 of them, not at every single one. The close-ups at 0.5 m that TEAM.md asks for, and
the fresh pair of eyes with scores, were **not done**. Busiest view: 479,000 triangles before, 457,000 after.

## Left

- Ten approaches at the east edge of the map have no head: no sidewalk is drawn there to stand on. Two
  signals there have none at all. Five cyclist signals found no place.
- Four junctions that the city lists as signalled are still without (`poles_signs.md` section 3), and the
  three signals without a city record are still there. Changing them changes the traffic; not my list.
- Crossings without a mapped crossing and without a signal are bare now. Only four of the crossings mapped
  as unpainted are known by place; the other tags are lost in `tools/fetch_ground.mjs`.
- Which side residential cars park on is a rule (north or west), not data.
- The posts, arms and heads are still plain boxes (later crew).

## For the merge with core

A trial merge with `realism/streets-core` at e5223ca conflicts in two files; its result was not tested.

- `src/markings.js`: keep this branch's loops over `net.paint`, `net.crosswalks` and `net.ramps`, and draw
  them with core's road-level builders (`Lr`, `Pr`, core's height for `Y`). Core's extension of crossings
  to the true kerb is no longer needed: `a` and `b` lie on it. Drop the `net.ramps` pads if core draws its own.
- `src/trees-landscape.js`: keep `edgeRuns` and the two calls for the Mall; take core's kerb height there.

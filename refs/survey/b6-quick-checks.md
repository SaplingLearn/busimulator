# Quick checks, settled (Trov artifact busim-survey-b6-quick-checks, handoff 71, 2026-12-06)

Method: OpenStreetMap platform ways for geometry, Street View dated September 2026 for surfaces
and edges. READ = seen directly, ESTIMATE = inferred. These override the earlier notes where they
differ, including `street-life-and-night.md` and items in `b5/OPEN-ITEMS.md` on the same subjects.

## 1. Train platforms (READ, from the map's platform ways; lengths run about 1.5 percent long)

| Stop | Direction | centre lng | centre lat | length |
|---|---|---|---|---|
| Packard's Corner | outbound | -71.125351 | 42.351775 | 79.0 m |
| Packard's Corner | inbound | -71.125276 | 42.351729 | 80.8 m |
| Babcock Street | outbound | -71.119899 | 42.351652 | 69.9 m |
| Babcock Street | inbound | -71.119921 | 42.351571 | 69.7 m |
| Amory Street | outbound | -71.114667 | 42.351023 | 69.6 m |
| Amory Street | inbound | -71.114686 | 42.350939 | 69.7 m |
| BU Central | outbound | -71.107213 | 42.350124 | 74.1 m |
| BU Central | inbound | -71.107229 | 42.350045 | 74.1 m |
| BU East | outbound | -71.104327 | 42.349776 | 79.5 m |
| BU East | inbound | -71.104346 | 42.349696 | 79.5 m |
| Blandford Street | outbound | -71.100050 | 42.349263 | 66.4 m |
| Blandford Street | inbound | -71.100058 | 42.349182 | 63.5 m |

- Packard's Corner has BOTH platforms, about 145 m west of the Brighton Ave junction, and they
  are the longest in the corridor. The game has it at about -71.125031, 42.351967 with 36.7 m
  platforms 1.8 m wide and a shelter on the inbound side only: move it to the centres above and
  lengthen it. (The map edge is close; fit what the map allows and say so.)
- BU East and BU Central are longer than the game's 62 m; Blandford is close to what is built.

## 2. Reservation edge

- It is fenced, and the fence is a BLACK VERTICAL BAR FENCE ON A LOW CONCRETE BASE, about waist
  to chest height, plain bars. READ at Amory Street (west of the bridge) and near St Mary's
  Street (east of the bridge, with a grass verge between fence and roadway).
- The stretches between those two points are an ESTIMATE of the same fence by continuity.
- The game has chain link from the cut to the crossover west of Babcock: change the material to
  black bar on a low concrete base. Platform back treatments stay per stop.
- The long jersey barrier in the map data belongs to the turnpike, not the reservation.

## 3. Bike facility

- Student union block (773 Comm Ave, north side), READ: a GREEN PAINTED LANE IN THE ROADWAY at
  road level against the granite kerb, solid white edge line, white bike stencils and arrows, a
  white hatched buffer on the traffic side. The red brick is the SIDEWALK behind the kerb (it
  carries benches, people and the bike-share dock). There is NO raised brick track here.
  The game bakes a brick track on the north side at chainage 810 to 872 (`BIKE_PLAN` in
  `tools/patch_ground.mjs`) and paints it in `src/markings.js`: replace with a green painted lane
  and keep the brick as sidewalk paving.
- West of the bridge (859 Comm Ave, north side), READ: a real raised track at sidewalk level
  whose running surface is GREY CONCRETE with RED BRICK EDGE BANDS on both sides and white
  stencils. Not asphalt, not brick. Raised track on both sides west of the bridge, behind the
  parked cars.
- South side east of the bridge near St Mary's, READ: a plain white-lined lane on asphalt, no
  green, no raised track.
- Where green starts and stops is NOT RESOLVED (two sample points). Likely green at conflict
  points and approaches; do not paint green everywhere.

## 4. Second-rank rows (from the researcher's map pull, same session)

Checklist rows 119 to 137 sit at about lat 42.3503, between Commonwealth Ave (42.3496) and Bay
State Road (42.3506): they front Bay State Road with their backs to Commonwealth Ave. That is 16
more second-rank rows on top of the nine found earlier (139 to 142, 144, 146, 149, 153, 165).
The ordinary-buildings pass already found from address tags that rows 96 to 141 are Bay State
Road houses facing that street, so check the built facing before changing anything.

## Still open

- Extent of green surfacing; whether any reservation stretch departs from black bar fence; the
  south side east of the bridge beyond the one sample point.
- The researcher's remaining visual list is Trov artifact `busim-survey-b6-visual-list`.

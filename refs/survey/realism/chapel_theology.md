> Survey notes for the building detail pass, area `chapel_theology`, written 23 December 2026 from public sources, the map
> and the code of that day. Search for function names, not line numbers. The rulings in docs/plan-realism-pass.md win over
> these notes. READ: has a source. LOOK: seen in a published photograph. ESTIMATE: ours. No picture is kept in the
> repository and nothing was measured from satellite or 3D views.

# Marsh Chapel, the two plaza arcades, the School of Theology

Main shapes: `landmark_chapel`, `landmark_arcade`, `landmark_theology` in `tools/make_building_models.py`. Everything seen
from nearby, and the arches, windows and the tower on the main mesh: `tools/closeup/chapel_theology.py`.

## 1. Marsh Chapel, `way/1007090937`

| part | what it follows | status |
|---|---|---|
| Side walls | Full height, no aisles, four windows a side; `CHAPEL_WINDOW_AT` 5.15, 10.55, 15.95, 21.35 m from the front, heads near 10.1 m | ruling; places ESTIMATE from the side photograph |
| Side windows | Two lights under a circle, moulded head, hood; sill 5.4 m | LOOK (side photograph); sizes ESTIMATE |
| Buttresses | One between two windows, two sloped set-offs, one at each corner | LOOK |
| Great arch | One deep pointed recess, stepped and moulded, three-light window with a big circle over it, three small lights under it, two doorways | LOOK (front photographs, 1950s to 2024) |
| Doorways | Pointed, six tufts of carved leaves along each arch, plain field with one roundel, brown oak pairs with gilded carved strips | LOOK (1953, 1957 and 2017 photographs); the roundels and the shields stay blank |
| Between the doorways | A corbelled pedestal, a robed stone figure holding a book, a flat-topped canopy that ends under the small lights | LOOK (front photographs of 1957 and 2026); sizes ESTIMATE, whose likeness it is is not said here |
| Rail up the steps | One dark iron rail on the axis, `step_rail` | LOOK (front photograph of 2026); height, posts and ends ESTIMATE |
| Small leaded windows beside the arch, downspouts with hoppers | LOOK | sizes ESTIMATE |
| Gable band | Blank shields up the slope | LOOK (a band is there); motif simplified |
| River gable | Rose, three lancets, one shut door in a tall recessed arch | READ (survey); tracery generic |
| Pinnacles | Panelled shaft, gablets, crocketed spirelet | LOOK; sizes ESTIMATE |

**Open.** The published photographs and the architects' cross-section of 1948 show a gable of about 28 to 30 degrees with
its top near 18.7 m. The model's gable is 50 degrees and 20.3 m high. The ruling says "roof, eave and front stay", so it was
left; the band, the coping and the pinnacles follow `slope` and `apex`, and will follow a change of the roof.
The front photograph of 2026 also shows a taller flight of steps than the model's six risers, between low stone cheek
walls with a lamp on each. `src/people-places.js` seats people on the present steps by number, so they were left.

## 2. The arcades, `way/1007090934` (west) and `way/1007090938` (east)

- Four arches each, a solid stretch with one narrow window next to the chapel (LOOK, two photographs of the 1950s). Widths
  in `ARCADE_BAYS`: ESTIMATE, the west row shifted 0.2 m so that the mapped path runs through its third arch.
- Buttresses with sloped caps on the piers, a string over the arches, small gabled blocks over the piers with a sunk
  quatrefoil (LOOK, the same photographs and one from the air).
- Outer edges moulded, inner edges a plain ring of stones, plain coursed walls inside, **a flat ceiling of glazed
  blue-green tile** in running bond (LOOK, photograph on the School's page). This replaces the plaster ceiling of the
  inside survey.
- Paving, benches, the notice case and one lantern a bay: ESTIMATE (ruling: open structures).
- Every arch leaves 3.4 m or more, 2.4 m between the walk's walls.

## 3. School of Theology, `way/1007090933`

- Storeys, bays (3 m), casements, pointed arches at the ground only, tower: the survey (`landmark-corrections.md`, batch 2).
- Ground windows: two narrow lights with pointed heads, blue-green steel, high sills, dark weathered sills (LOOK, two
  photographs on the School's own page). Which wall those show is not said: using them on every wall is an ESTIMATE.
- Main door: u 80.0 in the front wall (ruling). An oak pair under a carved lintel with three small niches between splayed
  walls with a lantern each (LOOK, the School's picture). The lintel is blank. Sizes ESTIMATE.
- West door: v 12.65, without a step (ruling). READ: the step-free entrance is on the lower level toward the Law School.
  The lantern on each side of it: generic, ESTIMATE.
- The wall beside the west arcade was blank to the roof because one test point fell into the 4 m high arcade: it has its
  windows now above the arcade. Walls and windows of the tower that stand inside the building are gone.
- Belfry lattice, lozenges, spire: the survey. Rolls on the spire's edges, capitals, labels over the first two storeys: generic.

## 4. Sources

- https://www.bu.edu/chapel/ and its banner pictures of 2025 and 2026 (front, front with the arcades, people on the steps)
- https://www.bu.edu/articles/2025/photo-gallery-marsh-chapels-history (doors 1953, side and arcades 1956 to 1958, the
  measured cross-section of 1948, plaza 1989 to 2010, details 2017)
- https://www.bu.edu/sth/admissions/visit/our-building/ and pictures on the School's pages of 2019, 2021 and 2023 (arcade
  ceiling, ground windows, courtyard steps); one of 1959 of a big moulded doorway between octagonal turrets, place not given
- BU Today 2009 "Icons Among Us: Marsh Chapel", BU 2017 "Discovering Marsh Chapel" (READ)
- `refs/survey/landmark-corrections.md`, `street-life-and-night.md`, `facades.json`, `b5/07`

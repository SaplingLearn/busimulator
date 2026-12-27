# Warren Towers as it stands today (27 December 2026)

What the model shows and how sure each part is. PHOTO: seen in a photograph (looking only, nothing measured or copied from it).
STATED: written by the university's works office. INFERRED: follows from those. ESTIMATE: a number or a thing by eye.
The owner, who studies there, on 27 December 2026: the first tower is the only new one, the second is being worked on and has
scaffolding, the third is still old. All sources agree.

Lengths along the avenue are metres from the block's west corner (0 to 166); the block is 35 m deep.

## Which tower is which

| Tower | Where | Metres | State | Known by |
|---|---|---|---|---|
| A | EAST, at Hinsdale Mall ("Fairfield" in the generator's old note) | 130 to 150 | finished, students back since August 2026 | plan of 4 December 2026 [1], photos [1][4], STATED [2] |
| B | MIDDLE | 84 to 104 | works, until August 2027 | the same |
| C | WEST, at Cummington Mall West | 38 to 58 | as built, students in it; works December 2027 to August 2028 | the same |

In the code: `STATE = {"A": "new", "B": "works", "C": "old"}` and `FRONT = "works"` in `tools/closeup/warren_works.py`.

## The towers

- **A, new.** Tan brick; nine tall strips on each long side between broad brick piers, copper-coloured frames, dark glass, grey
  panels; over the avenue one middle strip (PHOTO [1][4]). Ribbed copper-coloured screen round the roof (PHOTO, was in the model).
  The two-storey cross bars and the exact strip width: ESTIMATE.
- **C, old.** The same rhythm (nine strips): black edges, silver window frames over navy panels, brick piers standing out; over the
  avenue one strip of two lights, from the storey above the podium's roof up; toward the alley one strip and a small window on both sides.
  Low parapet, brick lift house at the avenue end, a long low box behind it, no screen (PHOTO [1]). All sizes ESTIMATE.
  Scaffolding "on all elevations will begin" (STATED [1]); none is up yet in the photographs, so none is shown.
- **B, works.** White wrap on scaffold round the tower, about ten rows between its seams, some bays standing out (PHOTO [1][3][8]). Distance
  from the wall about 1.8 m: STATED for the same wrap on Tower A [7]. The south side is an open stack of landings on scaffold as high as the
  tower, reaching over the alley and 111 Cummington Mall to a two-car hoist at the Mall (PHOTO [3], STATED: the hoistway stays [1]).
  Width of the stack 5.2 m, its foot and its legs: ESTIMATE. Dim patches of light in the wrap at night (PHOTO [8]).
  The crane was there 21 to 23 December and comes again on 9 January (STATED [1]): not shown.

## The podium and the avenue

- Scaffold with black net on all sides, tubes above the roof line (PHOTO [1][3]). At the west end (0 to about 38 m) and round its corner the
  net covers only the lower half; over it the finished beige metal panels with a copper-coloured band (PHOTO [1]).
- Between C and B (about 58 to 84 m) the old front shows: tan brick, the row of windows of the dining floor, a coloured panel (PHOTO
  September to October 2026 [3]; not seen in December). The panel here is plain fields of colour, nothing is copied.
- In the alley the net hangs on brackets above 4.6 m: net PHOTO, brackets ESTIMATE (the way through is in use, STATED).
- **Covered walkway** along the whole front, lit, until August 2028, open at shop doors, crossings and exits (STATED [2][5]). Galvanised posts,
  lattice, white panels on top with the shops' boards on them (PHOTO [1][3]). Posts every 2.4 m, 3.7 m from the wall, deck at 3.1 m: ESTIMATE.
- **Entrances in use:** the main entrance lies between C and B (plan [1]; the model had it under B: moved to 71 m). Garage entrance and east exit
  on Hinsdale Mall open; west exit open again since 23 December; the loading dock shut into February (STATED [1]).
- **Shops, west to east** (plan [1], good to 1 or 2 m): sandwiches 0 to 15, convenience store 15 to 37, lobby 58 to 84, sushi 113 to 127, cash machines
  127 to 130, coffee 144 to 166; copy shop round the west corner. Between them rooms of the towers and pumps: brick with steel doors, ESTIMATE.

## The sides and Cummington Mall

- Scaffold and net on the ground on both side malls, fences between (PHOTO, STATED). Openings left at the garage and the doors.
- Cummington Mall is a fenced yard: green and dark red skips, a pale office box, green cloth fence, the foot of a four-post hoist for C
  (PHOTO [1]), a roof of planks over the way along 111 (plan [1]). Exact places ESTIMATE.
- **Not as in truth:** the street is shut to through traffic; the model keeps its one lane open, so the yard is a strip by the kerb.
- The scaffold on Cummington Mall West is 0.62 m deep (1.1 m elsewhere): the city's kerb leaves only 1.7 to 2.1 m of pavement there. ESTIMATE.
- The people's footways are led inside the walkway and round the scaffold (`src/warren-works.js`). One small tree recorded 0.7 m inside
  the posts stands 1.7 m farther out, in the row of its neighbours (`tools/fetch_street_records.mjs`): INFERRED.

## Night

A and C lit like dorms, B dark but for dim patches of the stair bays and working lamps on the landings; caged lamps under the walkway and
the other covered ways (STATED that it is lit; number and colour ESTIMATE).

## When it changes

| When | What to do |
|---|---|
| August 2027 | `STATE["B"] = "new"`: wrap and hoist go with it. In `src/citylights.js` (`relation/20512578`) take out the two zones `x0: 278, x1: 315, y0: 12.7` ("lamps on the hoist's landings ..., then its wrap"): they keep the middle tower dark, and would dim its finished windows too |
| December 2027 | `STATE["C"] = "works"`; give its hoist a place in `STACK` (only B has one), two dark zones in `src/citylights.js` like those of B, with the west tower's box (about `x0: 235, x1: 272`; the entrance's zone ends at y 3 and is not touched), and the net before it the depth of the wrap (`podium_works()`) |
| August 2028 | `STATE["C"] = "new"`, `FRONT = "new"`, `WALKWAY = false` in `src/warren-works.js`; take C's dark zones out of `src/citylights.js`, and the zone of the caged lamps (`y0: 2.55, y1: 3.35`) |

After any of these: `npm run buildings`, `ground:patch`, `interiors`, `collision`, `roadnet`, `records`, `cover`, `streets`, then `npm test`.

Two traps for whoever adds to the works. A material with "canvas" in its name is awning cloth to `src/building-surface.js` and glows at night:
end sheets in `_fabric`. A post slimmer than `POST` (9.6 cm) is left out of the collision bake and stops nobody.

## Sources (all read December 2026)

1. Works update of 16 December 2026, with the elevation photo and the logistics plan of 4 December: https://www.bu.edu/cpo/2026/12/16/warren-towers-renovation-construction-update-intersession/
2. Project page: https://www.bu.edu/cpo/project/warren-towers-renovation/
3. Weekly updates April to 4 December 2026 on https://www.bu.edu/cpo/ (photo series; one of the photos is reused since September)
4. The same series, August 2026, finished Tower A
5. Schedule and walkway: https://www.bu.edu/articles/2025/what-to-know-about-warren-towers-renovation/
6. As-built back and side malls: `mall-warren-back-as-built.md`; older notes `b5/07-night.md`, `b5/09-second-pass-unresolved.md`, `realism/warren.md`
7. Wrap of Tower A, 9 April 2025: https://www.bu.edu/cpo/2025/04/09/warren-towers-renovation-scaffold-wrap-installation
8. The site's public camera, still of 27 December 2026, 02:15, from the west

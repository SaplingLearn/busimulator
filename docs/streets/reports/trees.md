# Crew trees: state (22 Dec 2026, second round)

On `realism/trees`, with `realism/streets-next` as of 509b068 merged in and baked. Pictures: `trees-sheet-2.jpg`
(before; now; a lantern in a crown; a row of maples; autumn; winter), `trees-sheet.jpg` (first round).

## Built

- **All trees** (`src/trees/`): 17 kinds and a shrub, a rule each in `kinds/`; size from the city's records. Near: trunk,
  branches, sprays of leaves drawn in code. Far: one square with a picture of the same tree, baked at load. The shadow is that picture.
- **One rule for how a tree stands** (`stand.js`): form, scale, turn, trunk width. The drawing and `src/street-solids.js` both use it,
  so the solid is the drawn trunk; new trees count with their stakes; shrubs stop nobody. Low limbs and leaves are not solid.
- **Lanterns** (`setLamps`, `shade.js`): 116 recorded or ruled lanterns hung in a crown. Each tree gets the one deepest in it from
  `cityLights.lampHeads`; sprays and limbs round it and its arm shrink away, open to the side away from the trunk. One lantern a
  tree (one tree in 3,157 has two). Far pictures are not pruned.
- **Leaves**: a fifth fewer on a spray, one spray in nine stands out of the outline, duller and nearer to olive, sprays seen from
  their edge fade out. Blossom halved. Autumn sprays differ in colour within a tree.
- **A share of the whole budget** (`SHARE`, `forest.js`): the trees take what the other systems leave of 450,000 triangles, at
  least 15,000 and at most 70,000 (high). `main.js` hands over last frame's count. The take-over by pictures comes nearer when little is left.
- **Pits, beds, rails** as before; pits now end before a sign post's own paving.

## Cost: calls and triangles, high, headless, `t=40`

`node tools/busy_views.cjs <port>` counts these views and says which system costs what; the camera places are in it. They are this
crew's choice, because merge.md does not give its own; streets-next comes within 2 % of merge.md's Kenmore figure. It takes the dearest of six frames.

| View | streets-next | with these trees | trees before | trees now |
|---|---|---|---|---|
| Kenmore busway, west, 18:00 | 58, 532,478 | 57, 506,276 | 35,308 | 9,484 |
| Kenmore busway, east, 18:00 | 46, 327,028 | 45, 298,208 | 34,524 | 5,771 |
| Bridge, east, 17:30 | 58, 461,413 | 58, 424,987 | 44,960 | 8,534 |
| Packard's Corner, 17:30 | 60, 451,763 | 59, 454,270 | 19,456 | 20,867 (17,025 once settled) |
| Avenue at Blandford St, east, 18:00 | 55, 387,439 | 55, 360,517 | 38,956 | 11,518 |
| the same, west | 59, 422,890 | 58, 413,006 | 25,220 | 14,591 |
| Avenue at Marsh Plaza, east, 13:00 | 56, 382,606 | 55, 379,595 | 35,176 | 25,440 |
| from 90 m up | 49, 429,911 | 49, 389,847 | 45,776 | 5,712 |
| The Mall, 13:00 | 32, 100,614 | 31, 107,204 | 15,936 | 21,730 |

**Kenmore at 18:00 stays 56,000 over.** With no tree at all it would be 496,792, still 47,000 over. What is there: buildings 239,000
(`buildings-plain` alone 169,000, picture and shadow), stations and track 49,000, ground 77,000, traffic, people. The avenue at the
student union (483,000) is over too, for the same reason. Calls fit in all views but the student union at 21:00 (63).
Loading: growing the trees 1.4 to 3.6 s here on a shared machine; not measured on a real GPU.

## Looked at

In the game: summer at 13:00, 15:00, 18:00 and 21:00; autumn, winter, spring on two streets; low, medium, ultra on two views.
Seasons change the trees only: lawns, hedges and clipped shrubs stay green.

## Not done, known faults

1. **The robot does not see the new trunks.** (Done since: `decisions.md`.) `tools/robot/drawn.mjs` looks for the old trees in the ground, so it reports tree
   solids as "invisible wall" (219 places, 160 before) and cannot report a low limb one walks through. Its zero for that is NOT proof.
   Teaching it needs a rule for what counts as a limb and what as a twig. That weakens or keeps a check, so it is left for the owner to decide.
2. When the camera jumps from a quiet to a busy view the share needs about half a second to settle.
3. No comparison with photographs kind by kind; no independent review.
4. The kinds in the rows by the track, and which beds are raised (`BED_SHARE`), are ESTIMATES.
5. `src/markings.js` may still paint a square pit under some trees of the student union block (not looked at again).

## Whoever joins this must keep

`src/trees/`, `src/trees-landscape.js` (streets-next's kerb and fence runs are in it), `src/tree-kinds.js` stays deleted, trunks by
`trunkRadius()` in `src/street-solids.js`, `cityLights.lampHeads`, the third argument of `forest.update` in `main.js`, and the pit
numbers 0 none, 1 kerb, 2 plain in street-records.json. After joining: roadnet, records, streets, collision.

Test: `npm test`; single trees `npx vite --port 4310`, then `node tools/shoot_trees.cjs 4310 out.jpg kind=elm size=3 d=1,5,20,80 hours=13,21 row=1`.

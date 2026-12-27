# Bare fronts: what was seen

Written 26 December 2026 for `tools/closeup/fronts_first.py` (tool: `fronts_kit.py`). SEEN: in a published photograph, for looking
only. READ: in a text. ESTIMATE: ours. **Every size and place in the code is an ESTIMATE by eye**, only the order of things is seen.
No name, number or sign is built. Where this differs from `realism/morse_cfa_booth.md` or `b5/`, this note is the newer one.

## Kenmore Tower, `way/29613388`

Sources: two undated listing photographs of the avenue's front and its entrance (hellocondo.com, 566 Commonwealth Avenue), one of the
whole tower (luxuryboston.com). They agree with `kenmore-buildings.md`.

| SEEN | built |
|---|---|
| A pair of glazed doors, long steel pulls, bright kick plates, in a deep dark frame | yes (the frame was there) |
| Left of a pale pier a narrow and a wide window, right of it a slim one, the doors, one more window; dark frames, pale wall between | yes |
| Round lamps hanging under the lid in rows | yes, eight, where the flush ones were |
| Steel rails: one down the middle of the steps, one on each side wall | yes |
| Tall black louvres in the brown brick, not all equally wide | yes, all of one width |
| Camera and a red warning beacon at the right-hand jamb | yes |
| A ramp behind a granite wall at the left of the steps, a rail on it | no: it needs the steps in `kenmore.py` made narrower |
| A course of upright bricks at the top of the brick wall | no |
| A window at the west end of the front, right of the last louvre | no |

NOT RESOLVED: any lamp on the brick, the foot of the other three sides, the garage door.

## Booth Theatre, `way/825285416`

Sources: photographs of 2017 to 2019 published with archpaper.com, "Boston University's Joan & Edgar Booth Theatre" (June 2019), and
e-architect.com. North front by day and at dusk, the west side from the north, the corner close up, Dummer Street.

| SEEN | built |
|---|---|
| Two portals of pale brown metal, as far from the middle on either side, outer jambs leaning out, a pair of doors and sidelights in each, light under the lid | yes |
| Steel clamps where the panes meet; a low dark kerb | yes |
| West: metal in upright ribs with a level band; from the white screen on a dark door under a grille, a wide pale roller door, a grille, one flat metal box over them; slim upright windows above and further south; steel posts along the wall | yes, as far as about 40 m from the north corner |
| The same ribbed metal on Dummer Street | on the court walls too; Dummer Street itself still wears wood |

What the photographs show and the model still has wrong (`landmark_booth()` in `tools/make_building_models.py`):

1. **The glass leans FORWARD**: its head stands out over the plaza, its foot is set back. This settles decision 1 of `realism/morse_cfa_booth.md`
   (route B1, "forward"). It needs the player let in under it, so two volumes and a new collision bake. The portals then stand on the foot
   of the glass: only `north.out(-.75)`, `front` and `back` in `booth()` change.
2. **The screen** is an open lattice of white slanting bars in panels one storey high, not upright ribs on a solid tan frame. It runs round
   the north-west corner over the full height for some 12 m and goes on along the upper half of the west wall, held off on brackets. The
   diagonal stripes at the corners are not there.
3. **Dummer Street** is ribbed metal in changing greys over a concrete foot, with two glazed corner bays under sunshades, a few wood-coloured
   panels and slim windows. The 132 equal louvred windows in wood are not there.
4. Behind the glass a wall of warm wood, lit from above, with stairs either side (for the glass team).

NOT RESOLVED: the east side in the lane to 808 (`F.typical()`, ordinary things in ordinary places: ESTIMATE); the west wall beyond 40 m
(two lamps, a door, a pipe: ESTIMATE); how wide the roller door is.

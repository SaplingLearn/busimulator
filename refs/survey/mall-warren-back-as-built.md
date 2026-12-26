# Cummington Mall 64, 96-100, 110-112, 111 and the back of Warren Towers, as built

Written 25 December 2026 for `tools/closeup/cummington_west.py`, `tools/closeup/warren_back.py` and `src/cummington-court.js`.
For these it replaces the type tables of `realism/cummington.md`, and items 4, 8 and 9 of `realism/warren.md`. Tags: S stated in a
published source or public data set, P seen in a photograph, I inferred. Metres without a source are by eye (about 10 %, places
+-2 m or as said). Photographs were for looking only. `u` runs to the right as you face a wall. World metres, x east, z south.

## Which outline is which

| outline | building | |
|---|---|---|
| way/29680807 | 111 Cummington Mall, NOT a part of Warren | S: map address, a roof of its own in the city's data, a photo caption of 2004 |
| way/221299025 | 64 | S |
| way/221299026 | 96-100 | S |
| way/1189269258 | 110-112: an old stable and a later two-storey block at its north end | S, P |
| relation/20512578 | Warren Towers | S |

111 stands between the Mall and Warren, so from the Mall one sees of Warren only the south ends of the towers; the podium's back
shows in the alley alone, its ends on Hinsdale Mall and the west arm (I, sight line).

## Sources

- C21: Commons, "BU College of Engineering building at 110 Cummington Mall, July 2021"
- C26, W26: Commons, "110 Cummington Mall and nearby buildings from Worcester Line train, August 2026" and "Warren Towers viewed from
  Worcester Line train, August 2026"
- S26: Commons, "Red Sky in July (55518751162)"; P12: Commons, "Cummington Street (stereographic projection) - panoramio" (Feb 2012)
- T23, W22: student slides on the Mall, spring 2023 and spring 2022 (bu.edu/igs)
- F: flickr 3457103239 (2004), the alley; D: town-hall deck on Warren, 7 Nov 2024 (see realism/warren.md)
- R: "Boston Buildings with Roof Breaks", City of Boston, PDDL; IMP: the institutional master plan's table of properties

## Heights (m)

| | filed (IMP) | roof by R | built |
|---|---|---|---|
| 111 | 8.8 | 10.3 | 8.8, pier tops 9.1, gablets 9.7 |
| 64 | 10.7 | 8.75 and 9.0 | 8.9, pier tops 9.45 |
| 96-100 | 10.7 | 9.4 | 9.4, pier tops 10.0, stepped south-west corner 10.7 |
| 110-112 | 16.5 | 17.9 | 16.5, the north block 8.2 (P), stair head 19.5 (P) |

For 64 and 96-100 the city's roofs were taken: two storeys, level with 48 next door in W26. This departs from the ruling that filed
heights win; the lead may decide otherwise in `HEIGHTS`.

## What each wall shows

- **111, Mall** (P12, T23, S26): a white frame, a low dado, band windows with narrow casements at both ends of each. Its panels change from
  west to east: steel blue, salmon, cream round the bend, sage green in a cream frame. A deep entrance recess with pale sides beside a
  pavilion with a stepped gablet; a service door under a louvre; a second recess. A roofed grey steel stair in the last two bays before Hinsdale
  Mall, its landing some 3 m from the corner (T23, by the picture's perspective, +-2 m); a hedge west of it.
- **111, Hinsdale Mall** (T23): a narrow, a wide and a narrow bay, about 1 : 2 : 1 by the picture's perspective; upright green strips in the four piers;
  a low gable over the south bay (the north one drawn alike: I); in the wide bay a long window over a cream foot, and the entrance in a recess at its right (the door: I).
- **111, alley** (F): painted brick, tall windows with many bars. **West end** (C26): white and pale blue, one large window, stepped gablet.
- **64, Mall** (W22): white-grey frame, cream panels, large display panes over a moulded sill, flush steel doors, one bay of high windows over
  a rowlock sill, a recess lined with cream block. **96-100, Mall** (W22): the same frame, mauve-brown painted block, slim windows, a dark recess.
- **Turnpike side of both** (W26, C26): white frame, mauve-brown block, three slits a bay at the foot of each panel, a dark line on the
  coping; the westernmost bay has band windows, the next one two small ones.
- **110-112** (C21, T23, C26): red brick, segmental-headed dark sash, rough granite lintels and foot stones, an arched recess; the later
  block has deep openings with thick concrete sills under a grey metal edge: one wide one a storey near the corner toward the Mall, and on the north side a close
  row, openings four times as wide as the brick between them, the first 2.8 m from the corner (C21, by perspective; pitch 2.4 m, count of ten: I). Toward the
  Turnpike pinkish-buff paint, bare brick at its foot, half bare up to the heads of the first windows, the stair's head on the roof the same (C26).
- **Court** (T23, W22, C26): red brick paving, a round bed with one broad tree, two benches, a block wall toward the Turnpike, white on its outer face (C26).
- **South footway**: the city's list has six red maples there; W22 shows cut stumps in pits. They are empty pits now (`FELLED` in
  tools/fetch_street_records.mjs). The yellow hatching along that kerb was there already and matches.
- **Tower south ends** (W26, the finished Tower A): one strip of three-light windows in copper-coloured metal up the middle with cross bars,
  one small window a storey on each side of it, a pale line at every floor. The roof screen is ribbed metal of a
  copper-tan close to the brick (`warren_screen_copper`; it was a strong orange before, on all sides).
- **Podium**: pierced concrete screens in two tiers, dock and exit together at the rear corner and the entry near the avenue on Hinsdale Mall (D);
  a concrete colonnade at the foot of the alley wall (F, I); the fourth level's windows in thin concrete surrounds (I).

## Decisions, not facts

- The alley is a sunken areaway in F, crossed by four small bridges (R). In the game it stays flat and passable: the map has a footway in it.
  Facing steel doors stand where the bridges are.
- The steel stair of 111 cannot be climbed (`STAIR_111` in src/cummington-court.js); a sheet closes the space under its upper flight.
- The shrub beds (court, 111) stop the player: `COURT_SHRUBS` in src/cummington-court.js; move both together.
- Fence, containers and skips of the works of 2024 to 2028 are not shown. All plates and fascias are blank. Night looks: I.
- Rendered colours come out stronger than the numbers in the table, so the panels were set paler than the photographs' own values.

## NOT RESOLVED

1. 111: the exact borders of its colours, the number of bays (12, 15 and 3 stand), the places of its two recesses, repainting since 2023; the ramp
   beside its door on Hinsdale Mall (left out: no room beside the mapped footway); the stair's landings; the thin raised courses on the piers beside the
   narrow bays there are seen in T23 and not drawn.
2. The height question above.
3. 64 and 96-100: the places of doors and recesses (+-5 to 8 m), where cream gives way to mauve (taken at the party line).
4. The alley as it is today, Warren's back wall after the renovation, the opening on Warren's west side (a steel door stands there).
5. 110-112: how deep the later block is (7.5 m stands), the windows of storeys 3 and 4, the roof.
6. Towers B and C when finished (2027, 2028): drawn as A. A's roof screen is stepped in W26; the game keeps its even band.
7. Two large trees beside the steel stair of 111 in T23 (2023): not in the city's list of December 2026 and gone in S26, so not drawn; whether
   they are replanted after the works. Three more stump pits seen in W22, any replanting since; the kind of the court's tree; whether the shade sails seen in the court in 2026 stay.

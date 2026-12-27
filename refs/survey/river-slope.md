# Ground that lies lower than the avenue: the parkway, the river path and the Charles

Since 27 December 2026 the strip between the campus and the river lies down where it is, x -906 to 1103. Same means as for
Student Village I (`stuvi-levels.md`): one more region of `src/land.js`. Code: `src/land-river.js` (the numbers, written by
`tools/fit_river_land.py`), `src/streets/land-draw.js` (the wall), `src/streets/parkway.js` (what lies on the slopes: `K.lift`,
`K.drape` of `mesh-kit.js`), `src/streets/river.js` (water, banks), `decks.js` and `bridges.js` (feet and heights of the
footbridges), `tools/closeup/land.py` (`DOWN`: the boathouse), `tools/test_land.mjs`, `tools/test_river.mjs`.

## Source
Heights: the bare-earth model from the federal lidar of 2021 (USGS 3DEP, 1 m, NAVD88, public domain), fetched from
elevation.nationalmap.gov. Under buildings, bridges and close to walls it is interpolated and counts for less. Lines of roads, paths
and shore: OpenStreetMap. Looks of the wall and the stairs: `docs/streets/river.md` 3 to 5, `docs/streets/baystate.md` 8 (looked at only).

y = height in NAVD88 less 4.0 m, never above 0. The campus is drawn level at 0 although it falls to the river too:

| Place | NAVD88 | y |
|---|---|---|
| Avenue, x -150 to 700 | 4.8 to 4.0 | 0 |
| Bay State Road, Back Street, the lawn | 3.3, 2.8, 2.7 to 3.6 | 0 (their own 0.7 to 1.4 m are left out) |
| Parkway, x 60 to 950 | 0.9 to 1.0 | -3.0 |
| Parkway behind the law tower and the union | 1.8 to 2.9 | -2.3 to -1.1 |
| Parkway under the bridge, x -440 | 1.9, 1.6 | -2.2, -2.3 |
| River path | 1.2 to 1.8, 2.7 at x -130 | -2.9 to -2.2, -1.1 |
| Boathouse, its door side | 2.0 | -1.95 |
| Water of the basin | 0.2, give or take 0.3 (lidar's own flat surface: 0.01) | -3.8 |

Roads down there climb 10 % at most, over 6 m of their line. Both ends of the strip come up to 0 at about 2 %.

## The edge towards the campus
- **x 337 to 1052: the stone wall.** 3.0 m from the road to the lane behind it; in truth the ground differs by 1.5 to 1.9 m and part of
  the 2 to 3 m seen from the road stands free as the lane's parapet. So the wall is about 1 m too high from the road. Big
  rough blocks, a smooth concrete band that is a parapet of 0.9 m for the lane, ivy in stretches (LOOK), a fence on top: black iron
  from the parkway (LOOK [K4]), chain link from the lane (LOOK [BACK7] 2026). Iron is drawn; which stretch has which is NOT RESOLVED.
  Whether the wall goes on from x 985 to 1052 is NOT RESOLVED.
- **x -6 to 337: the lawn's slope,** grass, about 1 in 2.5 to 1 in 6; the bank on its crest is 0.4 m high (lidar), no longer 1.5 m.
- **x -906 to -6: slopes and the ramps of the roads.** A short wall under the freight track's bank, x -365 to -334.
- **What grows there:** where the map names no surface, the low strip is painted as lawn, and between x -151 and 70 as the darker ground of
  the belt of trees (ESTIMATE: that it is green is seen from the pictures, where the one ends and the other begins is not mapped).

## The footbridges
Deck of the chapel's 1.5 m, of Silber Way's 0.9 m over the campus: 4.6 and 4.0 m over the parkway's paving, 24 steps of 0.17 m from
the path (MAP, READ) make the first. The map gives 4.27 m clear under the chapel's; 3.9 m are left. The chapel's flight on the campus side
has 9 steps here and 18 in truth, because the lawn's own fall is not drawn.

Feet: the collision counts heights from the ground, and whoever stands less than 1.5 m over it counts as standing on it. So no wall may stand
under the top of a stair lower than 1.9 m (it shut Silber Way's from the campus). `tools/test_river.mjs` walks both footbridges both ways.

## Together with the rebuilt bridges and the town round the map
The shore is the mapped water (`areas.water`); `river.json` is coarser and lies up to 4 m inland, so it is no longer painted or opened where the mapped one is there.
The slopes steeper than 12 % are painted green last: the paving beside the lanes ended half way down them. Water levels: `src/streets/water-level.js`.

## Left as it was
- The Muddy River and the pond in the Fens lie 1.05 m under level ground: nothing round them is lowered (true at the mouth: 2.8 m under the avenue).
- Cambridge's bank and the parkway east of x 1103 stay at 0 with a bank of 3.8 m to the water: true 2.5 to 3.8 m.
- The big bridge and the freight bridge keep their heights; only their piers and stairs reach further down.
- In the mirror of the water the far side's houses stand as if on y 0.

## NOT RESOLVED
The basin's normal level in NAVD88. The height of both footbridges' decks. The wall's height above the lane, its end in the east. The
service dock under the union's plaza (1.3 m NAVD88, some 3 m under it). The true slopes of Bay State Road, Back Street and the
lawn against the avenue: they need the general height field that would also give the avenue its hill of 9 m west of St Paul Street.

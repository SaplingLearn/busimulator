# Kenmore station above ground

Written 25 December 2026 for `tools/closeup/kenmore_station.py` (model) and `src/kenmore-station.js` (clear glass, the
openings in the ground, lamps, walking lines). It replaces item 10 of `realism/kenmore.md` and row 5 of `b5/06` and `b5/11`.
Tags: STATED in a text or map tag, LIDAR measured in public USGS point clouds, LOOK seen in photos (looked at only: nothing
of them is in the game), ESTIMATE ours. E, N: metres east and north of the frame's origin; heights above the platform's paving.

## Sources

- OSM (read 25 December 2026): canopy way/308329579, elevator house way/835548607, booth way/835548605, elevator at the hotel
  way/832992981 (outlines in `tools/osm-snapshot`); stairs way/731987529, 835548597, 731987527, 1469613370; guard rail 835548614
- USGS 3DEP point clouds `MA_CentralEastern_1_2021` and `MA_NE_CMGP_Sandy_Z19_A1_2015`, moved -0.2 E, +0.95 N onto OSM:
  heights +-0.1 m, plan +-0.3 m
- MBTA GTFS pathways: "Busway (Escalator)" at the west end, "Busway (Stairs)" at the east end
- SGH, sgh.com/project/mbta-kenmore-square-bus-station-canopy: nine stainless trusses, elliptical half arches, 16 ft apart, about
  26 x 130 ft, structural glass on glass purlins
- The architect, dimellashaffer.com/projects/kenmore-square-t-station: five photos; the one from the north-east shows all of the island
- Wikimedia Commons: bus shelter structure (June 2026), busway stair (February 2021), bus platform (April 2025), buses at
  Kenmore (2024 to 2026, day and night), Beacon Street entrance and hotel entrance (July 2019)

## What is built, and on what

| thing | built | basis |
|---|---|---|
| canopy glass | curve fitted to the 2021 lidar; north edge 4.6 m high in the west, 7.2 m in the east; E 948 to 991.7; begins 1.2 to 1.9 m up; nine lapped rows, clear, green edges | LIDAR, LOOK; high |
| trusses | one heavy tube, a pair below it with a bend where two raking struts arrive, one web under each row of clamps (a V at the bend, else down to a rung between the pair), four-armed clamps, a square bar along the north edge that carries the lamps | LOOK (2021, 2025, architect); tube sizes ESTIMATE |
| side braces | halfway between the ribs a slim twin tube from the low wall in under the glass, a small floodlight on its end (not lit in the game) | LOOK (2021, 2025); size and curve ESTIMATE |
| berth plates | hung from the glass, white under a yellow band, blank (blue until some time before 2021) | LOOK |
| paving | grey slabs between the benches, brick along the kerb and no yellow strip | LOOK (February 2021, April 2025) |
| rib places | rib 8 at E 988.3, 4.8 m west of the booth, then every 4.88 m | LOOK (architect's photo), pitch STATED; +-0.7 m |
| bases | battered black blocks on the avenue's side; a black wall 0.45 m high with undercut benches on the platform's | LIDAR tops, LOOK; high |
| escalator pit | E 966.4 to 975.6, down from the west; floor 3.05 m down | GTFS, LIDAR 2015; its west end ESTIMATE |
| stair pit | mouth at E 984.6 just east of rib 7, down to the west, a long bench with a glass railing beside it | LOOK (architect's photo, 2021 photo). OSM's line ends at E 978.6, which that photo contradicts |
| elevator house | black shell E 996.0 to 1000.2, N -126.2 to -124.0, 7.6 m, open to the north; glass shaft 5.7 m before it | LIDAR, LOOK; high |
| booth | centre (993.1, -123.8), rim 3.0 m, unit on its roof to 3.4 m | OSM, LIDAR, LOOK; high |
| lawn stair | OSM's outline; black curb, four granite posts, pickets, open to the east | OSM, LOOK; high |
| vent box | E 995.0 to 999.3, N -113.0 to -109.5; 1.6 m high on the game's flat lawn (1.95 above the paving) | LIDAR, LOOK; high |
| Beacon Street stair | mouth at (982.35, -79.4) facing east, painted walls, closed block with a board and a screen | OSM, LIDAR +-0.5 m, LOOK 2019 |
| elevator at the hotel | OSM's outline; plinth 0.6, eave 4.4, dome 4.8 m | LIDAR, LOOK; high |
| station entrance in the hotel | centre (984.5, -153.5); opening 3.4 x 2.7 m under a bowed bronze fascia, arched window over it | OSM, LOOK 2019; sizes ESTIMATE |
| guard rail | one grey pipe along the avenue's side (STATED, 0.8 m), in place of the picket fence that stood there | OSM, LOOK |

All signs, boards, maps and screens are blank. The round agency disc at the Beacon Street stair is left out.

## Where the game departs from the place

- The busway in `ground.json` is 8.6 m wide, the real one about 7.2 m, so the platform is 1 to 2 m too shallow. The benches stop
  1.3 m short of the game's kerb, both pits are 0.2 to 0.6 m narrower, and the planter lies about 1 m further south.
- The city's lamps at E 948.0 and 972.6 stay as recorded: the planter ends 1 m sooner, and 1.4 m of the guard rail beside
  the second one is in the detail tier only, which stops nobody (the lamp leaves no way through).
- The black stone is lighter than in the photos (#323437 for #1E1F21), or it shows no joints under the game's light.
- Every way down is shut with a gate and solid: the player's floor stays at street level. The gates are ours.
- The struts' bend lies at 41 % of the way out in the west and 37.5 % in the east; about 42 % by eye in the photos. The feet
  stand 1 to 2 m too far south, so the eastern struts lean more to the north than the real ones.
- The map's line along the platform would run on the too wide busway: its corners are moved half a metre behind the kerb
  and round the planter (`onStationWalk`), or people walk among the buses.
- Walkers no longer use the map's lines that end in these stairs, nor the one through the vent box (`stationShut`).

## NOT RESOLVED

1. The escalator's upper end, and whether it has a barrier of its own.
2. The planter's exact curve, and what grows in it now.
3. The exact plan of the Beacon Street stair: a scaffold covered it in the 2021 lidar.
4. The lawn stair today (the clear picture is from soon after completion; OSM checked it in June 2025).
5. The elevator house's east wall today, and the advertisement on its south and west walls: built plain black.
6. Whether its shaft is lit at night: looks nearly dark in 2025 and 2026; built dark.
7. The hotel elevator's panes and the wall round the entrance after 2019.
8. Tube diameters, clamp sizes, panel counts: judged by eye.
9. Air-conditioning units on the lawn west of the stair (2021, June 2026): permanent or not; left out.
10. The canopy's year: the code said 2008, the architect captions it 2009.

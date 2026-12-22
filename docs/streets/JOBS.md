# Tiny jobs

One helper, one thing. Each line is one job: `name` what it is (study to read). A crew takes one block,
runs its jobs side by side where files do not overlap, and follows the loop in `TEAM.md`. Parts go in
`tools/streets/parts/<name>.mjs`. A source file named in a block's heading belongs to that block alone.
Read `KIT.md` before the first part. Sizes, colours and places are in the studies (`docs/streets/*.md`); READ and MAP facts win over estimates. Far shapes that
are wrong (a yellow hydrant) are put right too, not only the close-up.

## A. Signals (`src/signal-hardware.js`; study poles_signs)
1. `mast_arms` round galvanised arms on bolted flanges; black at the bridge junction; straps, wire entry
2. `signal_posts` round steel posts on tapered square bases with collar and pad, in place of square boxes
3. `vehicle_heads` housings, tunnel visors, lenses with pattern, back plates on arms only, hangers
4. `ped_heads` hand and walker on the left, two countdown digits on the right, visor
5. `push_buttons` case, button, blank plate, at every crossing end that has one
6. `control_cabinets` sloped roof, vents, lever handle, concrete pad, conduit
7. `signal_blades` street-name plates hanging under the arms on two straps, blank

## B. Lamps (`src/citylights.js`, `src/citylights-place.js`; study poles_signs)
8. `lamp_avenue` fluted post, bell base, straight arm with scroll, pendant lantern, finial; right height
9. `lamp_acorn` globe on fluted post at the platforms, by size
10. `lamp_concrete` hexagonal exposed-stone posts of the side streets that have them
11. `lamp_octagon` steel posts with flared foot on Bay State Road and others
12. `lamp_path` lanterns of paths, plazas and the river
13. `lamp_feet` hand-hole doors, bolts, grout, worn paint and rust at the base, for all kinds
14. `lamp_glow` what a lit lantern looks like from 2, 20 and 200 m, and its light on the ground

## C. Signs (new files only; study poles_signs)
15. `sign_posts` perforated square tube, anchors, bent and leaning ones
16. `sign_straps` stainless bands and brackets on lamps, signals, trolley poles; bare grey backs
17. `sign_stop` STOP, yield, do not enter, one way
18. `sign_turns` no-turn and lane-use symbols
19. `sign_parking` parking plates in their real mix and stacking, wording blank
20. `sign_blades` street-name blades on posts, blank
21. `sign_warning` crossing, bicycle, speed limit, tram, height limit
22. `pay_places` slim meters, slant-top kiosks and their blue plates

## D. Water, waste, post (`src/street-furniture.js`; study furniture)
23. `hydrants` black with yellow bonnet in Boston, black in Brookline, silver and blue across the river; caps, chains
24. `compactors` the solar pair, dark, with hopper drawers
25. `litter_baskets` the other bins, by place
26. `letter_boxes` blue, blank, with leg feet and pull door; the olive relay box
27. `alley_bins` skips, wheeled carts, tied bags, cardboard, behind the rows
28. `street_cabinets` phone and power boxes at the back of the walk
29. `clean_out` remove what is not there in reality (paper boxes), and thin what is too regular

## E. Sitting and cycling (`src/bicycle.js` parked bikes only; study furniture)
30. `bench_iron` slats on scrolled iron ends
31. `bench_others` teak, granite slabs, slats on stone, grey metal, each at its place
32. `rack_ring` post-and-ring racks in groups
33. `rack_hoop` hoops between the tree beds
34. `bike_docks` all 22 bike-share stations at their real places, docks, plate, pay post with panel, blank
35. `parked_bikes` ten kinds of bike, locks, baskets, a missing wheel; how they lean
36. `scooters` a few standing scooters
37. `cafe_tables` tables and chairs where a source shows them

## F. Stops (study furniture; survey transit)
38. `bus_shelters` the glass shelters at the stops that have one
39. `bus_stops` posts, kerb zone, bench, bin
40. `platform_edges` tactile strips, edge stones, worn yellow, drains
41. `platform_things` benches, bins, blank maps, lamps, ticket machines without marks
42. `platform_shelters` the tram shelters close up
43. `busway` Kenmore bus station at eye level

## G. Covers (study markings_covers)
44. `manholes` round lids by kind of pattern, ring, asphalt collar, slightly sunk
45. `catch_basins` grates, hood and kerb inlet, dip in the gutter, leaves caught in it
46. `valve_boxes` small water and gas lids in road and walk
47. `hand_holes` rectangular lids for lamps and signals
48. `vault_grates` ventilation grates and steel hatches in the walk
49. `steel_plates` road plates over trenches, with ramps of cold asphalt
50. `survey_marks` pins, bolts, paint marks of the utilities

## H. Trees (`src/trees-landscape.js`; study planting)
51. `tree_trunks` right thickness for each tree, taper, flare, bark tone and ridges by kind
52. `crown_locust` honeylocust and pagoda: light, open
53. `crown_oak` pin oak and swamp white oak
54. `crown_elm` elms, vase, the giants of the Mall
55. `crown_gum` sweetgum, linden, maple of Bay State Road
56. `crown_pear` Callery pear, small and new trees with stakes
57. `tree_pits` flush pits at the kerb, mulch, stones, weeds; lifted slabs round old roots
58. `granite_planters` rounded planter kerbs with bark mulch and planting
59. `bed_rails` low black rails with ball tops
60. `reservation_trees` the two rows beside the track, and the shrubs

## I. Planting (new files only; study planting)
61. `hedges` clipped, by height and kind
62. `front_gardens` the strips and small yards of Bay State Road, with their edging
63. `lawn_edges` worn soil, desire lines, grass tufts at the edge
64. `beds` seasonal beds and pots at entrances
65. `river_plants` reeds, willows, long grass at the bank
66. `ivy_weeds` ivy on walls, weeds in joints and along fences

## J. On the ground (new files only; studies planting, surfaces)
67. `leaves` single leaves by tree kind, denser under crowns
68. `drifts` leaves and dirt along kerbs, walls, steps
69. `litter` cups, paper, butts: little, blank, where it gathers
70. `puddles` low points and ramp feet, mirror the sky
71. `gutter` brown dirt wedge, grit, small stones
72. `winter` a switch for snow banks, cleared walks, salt (off by default)

## K. Surfaces (crew look first; study surfaces)
73. `asphalt_main` 74. `asphalt_side` 75. `trenches_patches` 76. `cracks_sealing` 77. `concrete_walks`
78. `brick_walks` 79. `herringbone_buffer` 80. `pavers` 81. `granite_setts` 82. `bridge_deck`
83. `wheel_oil` 84. `gum_stains`

## L. Markings (`src/markings.js`; study markings_covers)
85. `crossings` real patterns by junction, worn where wheels run
86. `stop_lane_lines` stop, lane, double yellow, edge lines, dashes in true lengths
87. `arrows_words` arrows and plain words
88. `bike_marks` symbols, dashed crossings, coloured parts, boxes
89. `parking_marks` bays, bus zones, hatching
90. `old_paint` ghosts of removed lines, black-out

## M. Tram line (`src/transit.js`; survey transit)
91. `ballast` stones near, colour far, oil between the rails
92. `ties_rails` ties, clips, joints, worn rail heads, switch
93. `track_crossings` panels and flangeways at the twelve crossings
94. `wire_poles` green steel and timber poles, brackets, weights
95. `wires` contact wire, messenger, hangers, span wires, insulators
96. `track_fences` the fences and barriers along the reservation

## N. Alleys and edges (new files only; studies service, baystate)
97. `utility_poles` timber poles, transformers, lamps, guy wires
98. `service_wires` wires from pole to house
99. `alley_floor` drains, gutters, patched slabs, garage aprons
100. `railings_walls` low walls, chain-link, gates, retaining walls
101. `loading` docks, bumpers, ramps, bollards
102. `steps_rails` campus steps, handrails, ramps

## O. River and bridges (new files only; study river)
103. `bridge_rails` BU Bridge railings, joints, drains 104. `storrow_edge` walls, rails, end pieces
105. `foot_bridges` 106. `river_path` edges, benches, fountains 107. `docks_banks` docks, stones, mooring rings

## P. Moving and parked things (`src/vehicles.js`, `src/traffic.js`)
108. `cars_shapes` more kinds of car, vans, pickups in their real mix 109. `cars_close` lights, mirrors,
handles, wipers, wheels, blank plates 110. `cars_wear` dirt, dents, colours 111. `bus_close`
112. `delivery` stopped vans, hand trucks 113. `works` drums, cones, fences, plates at a few places
114. `birds` pigeons, geese on the bank, gulls, sparrows; squirrels

## Q. Places (after the parts)
115 and on: one job for each block and side of the street, from the stretch studies: set every part right
for that block, then walk it with the robot and a camera.

## Who has what (22 December, late evening)

First of all: **true street widths** from the city's kerb lines (crew `core`; section 1 of kenmore.md, baystate.md, south.md,
service.md). Everything at a kerb moves with them, so parts take their places from kerbs, lanes and records, never from typed
numbers.

A and L (signals, markings): `network`. B and C (lamps, signs): `records`. D and E (furniture): `furniture`. G (covers): `tier`.
H (trees): `trees`. K (surfaces): `look`, branch realism/surfaces. O, and B14 of the audit: `river`. P: `vehicles`.
Review and joining: `merge`, branch realism/streets-next. Next in line: F with M, I with J, N, then Q.

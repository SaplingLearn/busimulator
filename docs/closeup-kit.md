# The close-up kit, part by part

Every part of `tools/closeup/kit.py` in a line. Costs are triangles at effort 2/1/0 for the sizes the
gallery uses. `python3 tools/closeup/gallery.py out --only "text|text"` prints a part's cost,
`--shoot` photographs it. The docstring has all the arguments; how walls, tiers and `effort` work is at
the top of `kit.py`; a whole building done this way is `tools/closeup/example.py` (it runs on no building now; copy it).

`m` is the mesh of a tier: `mesh.close` for what is seen within 50 m and stands out less than 0.3 m,
`mesh.detail` to 150 m, `mesh` for what blocks the way or has a silhouette. `w` is a `Wall`, `r` a
`Rect` or a painted window, `line` a Wall, a list of Walls or plan points; `u` along the wall, `y` up,
`o` out, in metres. Every part takes `effort=` and nearly all `mat=`; `far=mesh.detail` leaves a plain
copy for the distance. `tools/check_closeup.py` enforces two rules: a close piece stays within 1.2 m of
the main mesh, so the slab of a deep canopy, a vestibule or a balcony goes on `mesh` and its small parts
on `small=mesh.close`; and an area's `mesh.detail` may not grow, so take out what a part replaces (below)
before you add to it. At effort 0 returns thinner than about 6 cm are left out: do not use it within reach.

## Find the walls, clear what is there, make holes

```python
faces = K.street_faces(K.join(K.painted(mesh, ctx)), ctx, b)       # best street front first
K.clear_windows(mesh, ctx, faces)                                  # the old plain sills and frames
for r in faces[0].storeys[0].windows: K.window(mesh.close, faces[0].w, r, "hung", far=mesh.detail)
```

| call | what it does |
|---|---|
| `painted(mesh, ctx)`, `street_faces(faces, ctx, b)` | the building's walls with storeys and painted windows; those a player can walk up to |
| `join(faces, gap=.5)` | walls made of one tile a window or a bay (sheet houses, some landmarks) put together to one Face |
| `panes(mesh, ctx)` | the glass of fronts without paint, as `(Wall, [Rect])` |
| `runs(faces)`, `along(line, s0, s1)`, `bow(points)` | chain walls so that mouldings turn corners; a stretch of a line; the walls of a bow |
| `Storey.piers()`, `.brick()`, `.blank(m, r)` | wall between windows; the wall's own brick; paint a window out |
| `fit_door(storey, u, width)` | the widest door and case that fit between two windows, for `door()` and `door_case()` |
| `clear_windows`, `clear_bands`, `clear_box`, `take` | remove the plain dressing already on the detail tier (`take(to=fn)` redraws it); `clear_bands` skips pieces under 3 m, and base courses now stop at doors: pass a smaller `least` |
| `cut(mesh, ctx, w, holes)` | real holes in a painted wall (Rects or `outline(r, "round")`), about 8 triangles each |
| `recess(m, w, r, depth, reveal=, back=, kind=, splay=)` | reveals and back of a hole; returns the back's Wall and Rect to stand a sash or a door on. 10/10/10 |
| `clear_lit(ctx, w, r, o=None)` | put out the night light of a window that is gone, or move it into its recess |
| `skin(mesh, face, mat)` | the painted wall in another material, windows kept |
| `buried(q, y, vols)` | is this spot inside another block of the building? |
| `Wall.lean(slope, y0)` | a wall that leans: raked glass, battered bases |
| `at_point(c, eu)`, `opening(u0, u1, y0, y1)`, `pick`, `rng` | a Wall anywhere (roofs, yards); a window that is not painted; the same choice on every machine |

```python
hole = K.Rect(1, 2.4, .5, 2.4)                                     # an arched window 30 cm deep
K.clear_lit(ctx, w, hole); K.cut(mesh, ctx, w, [K.outline(hole, "round")])
back, q = K.recess(mesh, w, hole, .3, reveal="trim_stone", kind="round")
```

## Mouldings and general tools

```python
K.sweep(mesh.detail, line, K.cornice_profile(.6, .45, 1), "trim_stone", y=9.4)
K.moulding(m, line, K.band_profile(.3, .06), 3.6, every=1.4)       # the same with stone joints
K.trim(m, w, K.around(r), K.orders_profile([(.1, .05), (.12, .1)]), "trim_stone")
```

| call | what it does | cost |
|---|---|---|
| `sweep(m, line, profile, mat, y)`, `trim(m, w, path, profile, mat)` | carry a profile along walls or along a path on the wall, mitred | 2 a facet and wall |
| profiles | `cornice_ sill_ string_ water_table_ torus_base_ drip_ coping_ band_ reeded_ brick_eave_ shop_cornice_profile`; own ones from `stack(step, ovolo, cavetto, cyma, ogee, bead)` | |
| `lathe`, `tube`, `frame`, `disc`, `spaced` | turned pieces; bars and pipes along a path; flat frames; discs; even spacing | |
| `moulding(m, line, profile, y, every=1.5)` | a sweep in stones | 18/18/14 |
| `joints(m, w, us, ys)`, `relief_joint(m, line, y)` | thin dark joint lines (also frit or prism lines: `mat="glass_rail"`); a shelf-angle joint | 2 a line; 6/2/2 |

## Windows

```python
K.window(m, w, r, "hung", mat="kit_white", lights=((3, 2), (1, 1)), head_kind="splayed", far=mesh.detail)
K.window_group(m, w, storey.windows[:3], "hung", lights=(1, 1))    # three under one lintel
K.arched_sash(m, w, r, "round", style="hung", surround="trim_stone")
```

| part | what it is | cost |
|---|---|---|
| `window(kind=, lights=, head_kind=, sill_mat=)` | casing, sash, sill, head. `"hung" "casement" "steel" "fixed"` or `None`; heads `"flat" "cap" "splayed" "soldier" "segmental"` ... | 84/50/28 |
| `casing sill head muntins hung casement steel_sash fixed` | its pieces one by one; a grouped bay is `fixed(us=, ys=)` | sill 20/8/4, steel 46/18/12, fixed 26/12/12 |
| `window_group(rs, post=)` | two or three lights in one opening | 204/118/60 |
| `slider(split=, screen=)` | horizontal sliding sash with its insect screen | 46/18/2 |
| `arched_sash(kind=, style=, rays=, surround=)` | glass running up into its arch | 279/135/57 |
| `metal_surround(proud=, lip=, pan=, mullions=)` | deep metal fin frame, or flat with `proud=.02` | 50/26/22 |
| `metal_casement(leaves=, transom=, vent=, kind=, saddles=)` | slim steel or bronze casement, square or pointed; leaded church light | 112/60/12 |
| `storefront(mullions=, transom=, bulkhead=, sill=, cap=, beads=, doors=)` | shop glazing between piers; `bulkhead=0` reaches the floor | 84/42/20 |
| `storefront_run(line, y0, y1, fascia=, gaps=)` | the same round a curve or a corner, ribbon windows | 200/200/90 |
| `curtain_caps(us, ys, y0, y1, nose=, gasket=, splice=, gaps=)` | snap-on caps on painted mullions | 6/6/2 an upright |
| `louvre`, `window_bars(belly=)`, `shutters(dogs=)` | grille; security bars, straight or bellied; louvred shutters with iron catches | 44/38/20; 90/62/12; 132/96/4 |

## Stone and Gothic work

```python
K.tracery(m, w, K.window_tracery(1, 3, .7, 2.4, lights=2))         # over the glass; the arch springs at 2.4
K.mullioned(m, w, r, lights=4, transom=.6, quarrels=.12)
K.arched_door(m, w, 3.0, width=1.6, height=2.9, far=mesh.detail)
```

| part | what it is | cost |
|---|---|---|
| `arch(kind=, ring=, key=, fill=, legs=, orders=)` | voussoirs or moulded orders over an opening: round, segmental, elliptic, pointed, tudor | 132/86/36 |
| `keystone`, `spandrels(kind=, rise=, margin=)` | wedge; the two sunk corner panels over an arch | -; 74/56/8 |
| `mould(u0, u1, y, kind, legs=, stops=)` | hood or label mould with block, boss or knob stops | square 64/38/32, pointed 256/188/152 |
| `mullioned(lights=, transom=, kind=, quarrels=)` | Tudor stone window with splayed surround | 222/118/40 |
| `tracery(paths)` with `window_tracery(u0, u1, y0, y1)`, `foil`, `circle` | bar tracery: ready-made lines, or your own | 294/196/98 |
| `shaft(rings=)`, `buttress(stages, gablet=)`, `pinnacle(sides=, crockets=)` | shafts, stepped buttresses, crocketed pinnacles | 108/40/6; 44/44/24; 310/226/28 |
| `battlements(line, y, merlon=, gap=)` | merlons with copings, both sides | 38/36/28 a merlon |
| `arched_door(kind=, leaves=, orders=, lights=, label=)` | planked church door in its moulded arch | 598/326/111 |

## Masonry, cornices, ornament

```python
K.brackets(mesh.detail, line, 9.4, "kit_cream", pitch=.9, pairs=True)
K.ashlar(m, w, 0, w.L, .6, 3.4, course=.4, gaps=[r.painted])       # joints cut round windows
K.ornament(m, w, 2.0, 3.4, .5, "rosette", effort=1)
```

| part | what it is | cost |
|---|---|---|
| `dentils(slots=)`, `modillions`, `console`, `brackets(pairs=)`, `corbel_table(kind=, steps=)` | what hangs under a cornice | 8/4/0, 28/16/8, 52/36/8, -, 24/16/0 each |
| `quoins`, `rustication(block=)`, `pier(plinth=, course=, cap=)`, `pilaster(flutes=, order=)`, `column` | corner stones, grooved courses, brick or stone piers, columns | 160/80/40; 82/82/34; 58/54/18; 150/120/36; 294/106/106 |
| `baluster`, `balustrade(engaged=)` | dear: effort 1 above the first floor | 1114/346/148 |
| `pediment`, `panel(fielded=)`, `anchor_plate` | pediment, spandrel panel, tie-rod star | 71/35/29; 24/24/10; 18/10/6 |
| `ashlar(u0, u1, y0, y1, course=, block=, gaps=)` | stone joints with real gaps round windows | 38/38/22 |
| `gable_coping(line, kneelers=, every=)`, `cornice_end`, `corner_board` | coping up a gable or steps; the moulded end of a cornice; clapboard corner | 56/52/44; 76/76/72; 8/8/4 |
| `bricked_up(r, mat)` | a filled opening with its old arch and sill | 28/16/12 |
| `ornament(kind=, size=, back=)` | blank relief: rosette roundel boss oval shield cartouche lozenge block shell leaf wave | 10 to 154 / 10 to 48 / 2 to 26 |
| `half_timber(posts=, rails=, braces=, gaps=)`, `bargeboard(kind=)` | timber framing on stucco; gable boards | 80/28/28; 135/127/4 |
| `corrugated(up=, pitch=)`, `seams(laps=)`, `cladding(cols, rows, bevel=, gaps=)`, `lattice_panel(kind=)` | ribbed sheet, standing seams (slopes too), rainscreen panels, grids | 148/84/10; 52/30/14; 68/56/24; 80/32/20 |

## Doors, garages, docks

```python
q = K.door(m, w, 2.0, 0, .91, leaves=1, style="panel6", mat="kit_green", transom=.4, far=mesh.detail)
K.door_case(m, w, q, "pilasters", far=mesh.detail)
K.door_bank(m, w, 6.0, "s22s", transom=.6, opener=True)            # sidelight, two pairs, sidelight
```

| part | what it is | cost |
|---|---|---|
| `door(style=, leaves=, transom=, fan=, side=, handle=, kick=)` | whole door. Styles: the keys of `LEAVES` (`panel6 flush alum entrance frameless` ...) or your own `grid(cols, rows, ...)` | 260/126/8 |
| `door_case(kind=)`, `fanlight` | plain, architrave, pilasters ...; arched light | 42/24/12 |
| `knob lever pull push_bar hinges strap_hinge kick_plate closer mail_slot knocker threshold` | hardware (`pull(plate=True)`) | 4 to 54 |
| `door_bank(plan, style=, handle=)` | any row of pairs, singles and sidelights in one frame | 336/216/28 |
| `vestibule(depth=, over=, lamps=, small=mesh.close)` | glazed entrance box with its slab: main mesh | 326/250/68 |
| `overhead_door(kind=, lift=, lites=)` | roller shutter, sectional door or grille | 166/84/20, 226/46/26, 122/62/18 |
| `dock(seal=, bumpers=)`, `corner_guard(stripes=)` | loading dock edge; steel jamb angle | 140/124/18; 18/18/18 |
| `garage_bay(curb=)`, `clearance_bar`, `signal`, `gate_arm(up=)`, `ticket_post(island=)` | car park openings and entry | 34/24/12; 156/124/44; 70/70/18; 70/58/22; 40/40/34 |
| `bollard(band=)`, `bike_hoop` | main mesh | 56/56/18; 150/74/38 |

## Canopies, balconies, rails, steps

```python
K.canopy(mesh, w, 1, 4, 2.7, 1.5, edge="kit_bronze", lamps=3, rods=2, ctx=ctx, small=m)
K.balcony(mesh.detail, w, 1, 3.6, 6.2, 1.2, kind="slab", rail="glass")
K.steps(mesh, w, 1, 3, .54, 3, cheeks=.25); K.handrail(m, w, [(1, .9), (3, .9)])
```

| part | what it is | cost |
|---|---|---|
| `canopy(edge=, soffit=, lamps=, rods=, signs=)` | flat slab, lit at night with `ctx` | 184/144/20 |
| `glass_canopy(ribs=, rods=, posts=)`, `slat_soffit(area, y, along_=, ends=)` | glass on steel ribs; wood or metal slats over dark | 270/206/94; 68/28/28 |
| `downlight`, `lamp_grid(cols, rows)`, `awning(scallops=)` | soffit lamps; canvas awning | 22/22/4 each; 156/124/20 |
| `balcony(kind=, rail=)` | `slab`, `stone` on consoles, `iron` fire balcony | 398/240/128 |
| `guard(path, infill=)` | `glass clamped cable picket mesh panel bars`, level or down steps | 28/28/20 to 164/108/58 |
| `railing(spears=, spear_every=, light=)`, `areaway(gate=)`, `iron_gate(ajar=, piers=)` | iron railings (`light=True` halves the pickets), area guard, gates | 294/160/106; 1176/572/254; 666/414/268 |
| `pipe_rail(square=, toe=)`, `handrail`, `newel`, `finial` | tube guard rail, wall rail, posts and points | 78/38/32; 56/30/22; 48/28/10; 12/4 |
| `steps(cheeks=)`, `nosings`, `cheek_coping(run)` | a flight; nosings on one already there; the coping beside it | 84/84/40; 36/36/36; 14/14/6 |

## Services and small things

```python
K.lantern(m, w, 1.4, 2.1); K.glow(ctx, w, K.Rect(1.32, 1.48, 2.0, 2.24), o=.3)
K.downspout(m, w, .3, 9.0, shifts=[(4.2, .3)], hopper=True); K.electric_meter(m, w, 2.2)
K.vine(m, w, K.Rect(4, 7, 0, 5), share=.8, clear=[r.opening for r in storey.windows])
K.ivy(mesh, w, lambda u: 6 + 2 * math.sin(u), clear=openings)            # a whole wall of old ivy, all three tiers
K.sprigs(mesh.close, c, r, y0, h, prof, "bed 3")                         # leaves (blossom=True: petals) on a turned shrub
```

| part | cost | part | cost |
|---|---|---|---|
| `downspout(shifts=, hopper=)` | 56/44/18 | `gutter(kind="ogee" or "half")` | 22/12/8 |
| `vent_hood`, `dryer_vent` | 24/8/8; 26/8/4 | `electric_meter`, `gas_meter` | 88/38/10; 130/70/14 |
| `conduit(path)`, `junction_box` | 42/20/6; 16/10/2 | `cabinet(doors=)`, `hose_bib` | 38/14/6; 70/22/0 |
| `sprinkler_connection` (fire department) | 116/68/20 | `alarm_bell`, `camera(kind=)` | 90/30/16; 76/40/24 |
| `intercom`, `bell_push(kind=)` bell, reader, plate | 54/8/2; 14/14/0 | `gooseneck`, `wall_pack`, `flood` | 144/56/44; 22/22/6; 32/32/10 |
| `lantern(square=)`, `glow(ctx, w, r)` | 136/56/16 | `ac_unit(r)`, `sleeve_grille(r)` | 60/24/14; 26/16/2 |
| `dish`, `letter_boxes(cols, rows)` | 66/46/12; 68/32/8 | `numerals(text)`, `number_plate` | about 15 a digit at 0; 32/32/32 |
| `sign_panel`, `blade_sign`: blank; words come from `signs.py` | 22/22/14; 52/36/10 | `display_case(sheets=)` blank papers | 38/32/24 |
| `boot_scraper`, `grating(kind=)` bars, doors, lens | 20/20/20; 66/36/36 | `cellar_bulkhead(width=, out=)` | 100/32/16 |
| `flagpole(rake=, banner=)` plain cloth | 106/48/23 | `vine(share=, clear=)`, `planting` | 378/154/42; 124/71/40 |
| `spider` (point-fixed glass) | 50/34/24 | `cresting(kind=)` leaf, spike, loop | 166/142/126 |

## Whole fronts: `fronts_kit.py`

For a bare ground floor or a blank wall, `from . import kit as K, fronts_kit as F` in a module `fronts_<area>.py`. The head of the file
says how; `fronts_first.py` does it on two buildings (a lobby with doors in a recess, a portal in a leaning glass wall, walls without windows).

```python
q = F.entrance(mesh, ctx, w, 9.0, "s22s", kind="canopy", lamps=4)                 # doors, canopy, lamps, mat; lit at night
F.lobby_front(mesh, ctx, w, [(1, q.u0, 4), (q.u1, 18, 4)], .15, 3.6, bars=(2.5,))  # frames and bars before glass that is there
F.bare_wall(mesh, ctx, side, [("door", 6), ("louvre", 8), ("lamp", 14), ("pipe", .3, {"top": 11.5})], base=.4)
```

| call | what it does | main/detail/close |
|---|---|---|
| `entrance(kind="canopy", "portal" or "doors")` | a bank of doors with what shelters it, threshold, mat, kick plates, lamps; returns its Rect | 12/16/276 |
| `lobby_front(bays, y0, y1, bars=, gaps=, kerb=, fittings=, piers=, lamps=)` | frames, uprights and bars before a sheet of glass, clamps, columns with foot and cap | 0/14/42 a bay |
| `bare_wall(items, gaps=, base=, bands=, coping=)` | things on a wall by name (the keys of `ITEMS`); two in one place stop the bake; `bare_walls.py` then hangs nothing more on that wall | by item |
| `typical(b, w, top)` | a list of ordinary items for a wall nobody has a picture of: an ESTIMATE, say so | |
| `can_lamps`, `step_rail` | round lamps under a lid; a rail down steps that also stops the player | close |

## Roofs

```python
K.coping(mesh.detail, faces[0].w, top, peak=.05)
K.dormer(mesh.detail, w, 3.0, 9.2, roof="pediment", small=m)
K.air_handler(mesh.detail, (x, y), (1, 0), 18.0, size=(6, 2.2), effort=1)
```

| part | cost | part | cost |
|---|---|---|---|
| `coping(line, y, peak=, closed=)` | 24/24/8 | `chimney_cap(pots=)` | 214/74/66 |
| `slate_rows(slates=)` slopes, mansards | 252/40/10 | `ridge_cap`, `flashing(stepped=)` | 24/4/4; 14/6/2 |
| `turret_roof(sides=, bell=)` | 450/268/76 | `dome_ribs(ribs=, shell=)` | 1360/690/240 |
| `dormer(roof=, kind=, body=)` gable, shed, flat, round, pediment | 133/87/41 | `skylight(bars=)`, `roof_hatch` | 116/76/24; 42/42/18 |
| `scupper`, `vent_stack` | 26/20/12; 70/28/16 | `mushroom_fan`, `duct(path)` | 140/96/50; 68/68/20 |
| `louvred_housing`, `ladder(cage=)` | 132/108/92; 200/112/64 | `exhaust_riser(cap=)`, `stack_row(n, cap=)` | 64/40/40; 570/342/110 |
| `lab_fan(stacks=)`, `air_handler(modules=)` | 308/124/74; 282/218/26 | `cooling_tower(cells=)`, `lattice(p, q)` masts, trusses | 238/158/72 a cell; 680/312/152 |

## Got from other parts, or left out on purpose

- Oriel or bow: `bow(points)`, then every part on each of its walls and mouldings along the whole line.
- Concrete sill: `sweep(sill_profile(.08, .05), mat="trim_concrete")`; sill course round a bow: the same along `along(bow, a, b)`.
- Grooved quoin strip: `rustication(w.part(u0, u1), y0, y1, course=.34)`. Stone door surround: `door_case("pilasters")`.
- Basement grille surround: `frame(m, w, mat, r.grow(.12), r, .15, returns="io")`. Half-round gable trim: `arch(orders=...)` with `fanlight`.
- Steel back door: `door(style="flush")` and `wall_pack`. Mansard: `slate_rows` on a Wall at its foot, `ridge_cap(slope=(0, ...))` on the kerb.
- One building's own shapes stay with its builder: inclined metal blades and sawtooth roofs, U-shaped fins, pierced screens, sunshades, stadium brackets, an observatory dome, clay tile eaves.
- Weather streaks, brick courses and slate patterns come from the surface shader; how bright and how deep a lit pane sits, from the glass shader. Do not model either.

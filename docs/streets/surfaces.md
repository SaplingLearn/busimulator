# Road and pavement surfaces over the whole map

Study for the street builders. Source tree read: `` at commit 9fd0854, not changed. Nothing was built, run or rendered: what is said about the present picture comes from reading the code and the map data.

**Marks.** READ = a document says so. LOOK = seen in an openly published photo, for looking only. MAP = OpenStreetMap, live tiles fetched 22 Dec 2026 for a strip of about 450 m around the avenue (lng -71.1255 to -71.0885), plus the repo's own snapshot of named ways. ESTIMATE = my judgement. CODE = read in the repo. NOT RESOLVED = not known.

**Colours.** Every hex value is an ESTIMATE by eye from the photos named. No pixels were sampled. Treat them as sunlit average colours and trim them once in the game's own light.

**Coordinates.** World metres as in `src/frame.js`: x to the east, z to the south. Comm Ave runs from about x 1550 (east of Kenmore) to x -1450 (west end). The BU Bridge junction is near x -160.

## 0. The short version

1. The streets are flat and painted: no kerb has any height, and the walk layer lies 5 mm *below* the road layer. A granite kerb 0.152 m wide and 0.152 m high is the biggest single gain at eye height.
2. The road is a pale blue-grey (`0x9aa0ad`). Real asphalt here is neutral and much darker: `#5F6061` for Comm Ave ("good" in the map), `#77766F` for most side streets ("fair").
3. The west-end buffer is **not** pale concrete. It is red brick-size pavers in 45 degree herringbone with charcoal units mixed in, one straight border course, between two granite kerbs.
4. Walks are concrete almost everywhere (81% of mapped sidewalk length, pavers 10%). Pavers are the exception, and the map says where: the north side from x -150 to 216, both sides near x 572 to 684, and Kenmore.
5. The repo already has the right tool. `src/building-surface.js` draws masonry in real metres, averages to the painted colour and fades out before it shimmers. The ground should use that method, not a second one.

## 1. Table of parts

Sources by short name are listed with links in section 6.

### 1a. Asphalt

| Part | True size | Colour | Count, spacing, place | Source |
|---|---|---|---|---|
| Main street surface | top course 51 mm of 12.5 mm mix | few years old `#4A4B4D` to `#5F6061`; stone specks `#8C8A84` | Comm Ave, Brighton Ave: map condition "good" | READ BPW P.1; MAP; LOOK 1, 5 |
| Side street surface | top course 38 mm of 9.5 mm mix, so a finer speckle | worn `#6E6E6C` to `#85837E` | most side streets: "fair" | READ BPW P.2; MAP; LOOK 4 |
| Poor streets | same, more cracks and patches | `#85837E` to `#8F8C85` | "deficient": Buick St, Essex St, part of Dummer St, Ewe St, part of Brookline Ave, part of St Mary's St. "intolerable": Sawyer Terrace | MAP (age of this tag unknown, probably an old state import) |
| Fresh asphalt | even, no light stones yet | `#2F3033` to `#3A3B3E` | BU Bridge deck, June 2025 | LOOK 6 |
| Wear | wheel paths paler and smoother, an oil-dark band between them, about 0.6 m wide paths 1.8 m apart | +8% / -6% brightness | every driving lane | ESTIMATE |
| Paving seam | 5 to 10 mm dark line, straight; the top seam sits on the centre line | `#2A2A2C` | one per lane edge, about every 3.3 m | READ BSP (place); ESTIMATE (width) |
| Strip along a reset kerb | up to 0.46 m wide, sawcut and refilled | one step darker, `#3A3B3E` | along every kerb renewed later than the road; seen ~0.5 m wide with a ragged edge at the west end | READ BPW C.1; LOOK 1 |
| Trench cut | straight, vertical sawcut edges, 0.6 to 1.2 m wide, runs along the lane or square across it, with a sealed edge line | patch `#3E3F41` (newer) or `#7D7B76` (older) | READ for the straight neat cut. Width and frequency ESTIMATE: one cross cut per 40 to 60 m on side streets, per 100 m on Comm Ave | READ BSP 482.4, 472.5 |
| Small patch | 0.6 x 0.6 to 1.5 x 2.0 m, round a cover or a valve | as trench | 1 or 2 per 50 m of side street | ESTIMATE |
| Cracks | 3 to 15 mm, wandering; mostly across the lane and along seams; a mesh of 0.1 to 0.3 m cells in poor wheel paths | `#3A3936`, some with weeds `#6F7A4A` at the kerb | seen on worn road and bridge | LOOK 4, 5; spacing 5 to 12 m ESTIMATE |
| Crack sealing | black, flush, a wandering band about 0.13 m wide | `#1E1E20`, slightly glossy | cracks of 13 mm and wider | READ BSP (dish at least 5 in wide); band width ESTIMATE from it |
| Gutter | dirt and leaf litter 0.3 to 0.5 m wide against the kerb, darkest at the kerb | `#6B5F4C` over the road at 50 to 70% | every kerb, stronger at low points and inlets | LOOK 5 |
| Bike track, west end | 1.52 to 1.98 m wide, asphalt, granite kerbs both sides | new `#2F3033`, now likely `#4A4B4D` | MAP asphalt both sides, width 6 ft 4 in south side and 5 ft to 5 ft 8 in north side, x -310 to -1309 | LOOK 1; MAP |

### 1b. Concrete

| Part | True size | Colour | Count, spacing, place | Source |
|---|---|---|---|---|
| Walk panel | scored in blocks of up to 36 sq ft (3.3 m2); on Comm Ave about 1.5 x 1.5 m, by Kenmore 1.2 to 1.5 m, Newbury St 1.2 m | new `#CFCBC2`, aged `#B5AEA2`, some whole panels tan `#B79A78` | about 27 km of 33 km of mapped sidewalk, every street | READ BSP; repo survey `refs/survey/sidewalks.json`; LOOK 2, 5; MAP |
| Score line | up to 9.5 mm wide (Boston), at least a quarter of the depth, rounded edges | `#8A8378`, darker where dirt sits | every panel edge | READ BCS ch2, BSP; MassDOT allows 13 mm |
| Expansion joint | 9.5 mm (Boston), 13 mm (MassDOT), filled | `#5B564E` | every 9.1 m, round castings, at each driveway side, along the kerb | READ BSP, MD2 |
| Gap behind the kerb | open and dark, 10 to 20 mm, ragged | `#2E2A25` | the whole length of an older walk | LOOK 5; width ESTIMATE |
| Finish | fine lines across the walk 2 to 3 mm apart (soft broom), or smooth | +-3% | broom lines seen west of the bridge in 2018. City guides disagree: BSP soft broom, BCS smooth | LOOK 2; READ |
| Panel tone | each panel its own shade, +-5%; one in about 15 clearly newer or tan | as above | seen on the bridge walk | LOOK 5; share ESTIMATE |
| Gum and tar spots | round, 25 to 40 mm | `#5A564F` | about 1 per 2 to 3 m2, more at stops and doors | LOOK 5; rate ESTIMATE |
| Pole break-out | square 0.51 x 0.51 m with a joint round it | a shade newer | at poles set in the walk | READ BSP |
| Temporary asphalt in the walk | strips about 0.5 m wide beside a trench | `#3A3B3E` | seen at number 623 in July 2019, surely gone now. Use the idea a few times, not at that place | LOOK 3 |
| Scored median | rounded ridges 25 mm high, 57 mm apart, plain border 0.15 m all round, sawn joints 9.5 mm wide at most 6.1 m apart | `#B5AEA2` | medians without planting | READ BPW P.3; which medians NOT RESOLVED |
| Bridge walk | two panels wide, buff, weeds in joints when old | `#C9BBA0` | BU Bridge; MAP concrete, 621 m | LOOK 5, 6; MAP |
| Concrete bus pad | recommended, no size taken | `#B5AEA2` | positions NOT RESOLVED | READ BCS ch3 |
| Concrete carriageway | whole street deck in concrete | `#A9A59B` | St Mary's St bridge, (60,95) to (52,147); Public Alley 909, (1502,392) to (1597,359) | MAP |

### 1c. Brick and pavers

| Part | True size | Colour | Count, spacing, place | Source |
|---|---|---|---|---|
| Wire-cut brick walk | 203 x 102 mm face, hand-tight joints with sand, about 2 to 3 mm | "red, full range": `#8E3B33` to `#A04A3A`; joint sand `#8F7F68` | Boston standard for historic districts and Kenmore | READ BPW S.2, BSP 706.25; joint width ESTIMATE |
| Mortared brick, older | 197 x 89 mm, joints 8 to 9.5 mm, 85% red and 15% dark to purple | red as above, dark `#5A3338`, mortar `#A79F92` | small repairs of old walks | READ BSP 706.05 |
| **West-end buffer** | units about 2 : 1, brick size; **45 degree herringbone**; one straight course along each kerb; strip 0.91 m wide, wider at signs and stops | red `#8E3B33` to `#A04A3A`, about 15 to 20% charcoal `#4E4648`, often in small clusters | west of the bridge between road and bike track. Seen on the north side only | LOOK 1; width from repo survey b5; share ESTIMATE |
| Brick strip at the kerb, Phase 1 | about 1 to 1.5 m between kerb and concrete walk; planters, benches and racks stand in it | `#9A4438` | Kenmore to the bridge, both sides according to a 2006 caption. A 2007 design picture shows it dark red behind the kerb with grey granite planters in it | READ BU 2006, 2007 ("concrete sidewalks and brick"); LOOK 9 (a design picture); width ESTIMATE, bond NOT RESOLVED |
| Paver walk, north side | unit size and bond NOT RESOLVED | plaza part `#CDBDB2` as in the repo; else `#9A4438` | x -150 to 216, 371 m | MAP (way 816287922) |
| Paver walk near x 572 to 684 | NOT RESOLVED | as above | north (582,59)-(684,74), south (572,99)-(596,104), and round the block at (558,217) | MAP |
| Kenmore walks | wire-cut brick; pavers in the junction | as in the repo | mapped as paving stones at (932,126)-(1019,103), (1083,112)-(1197,119), (1280,81)-(1299,138); "paved" at (1318,81)-(1528,74) | READ repo survey; MAP |
| Other paver walks | NOT RESOLVED | `#B9A896` ESTIMATE | Harry Agganis Way 224 m, Buick St 204 m, Bay State Rd 441 m plus 145 m of brick, Silber Way 132 m, Blandford Mall 156 m, Cummington Mall 178 m | MAP |
| Babbitt St carriageway | paving stones, 6.1 m wide, 130 m | `#A08C7C` ESTIMATE | (194,84) to (66,63) | MAP |
| Brick driveway | short, 11 m | `#9A4438` | (548,140) to (558,142) | MAP |
| Height step between paving and anything else | at most 1.6 mm | | so pavers are flush: no geometry | READ BPW S.2 |

### 1d. Granite kerbs

| Part | True size | Colour | Count, spacing, place | Source |
|---|---|---|---|---|
| Straight kerb | **0.152 m wide, 0.152 m high** above the gutter (0.076 to 0.229 allowed), stones at least 1.83 m long | new `#B9BDC0`, worn `#9C9A94`, old reused stones `#7D7468` | both sides of every street with a walk, about 41 km of street | READ BPW C.1, MD3 M9.04.1; LOOK 1, 2, 5 |
| Its top | sawn or hammered flat, +-3 mm, salt-and-pepper grain | specks `#5E6062` and `#D8DADB` | | READ; LOOK 2 |
| Its face | split: bumps up to 25 mm, hollows up to 13 mm | 10 to 15% darker than the top, dirt line at the foot | | READ MD2 501 |
| Kerb joint | up to 13 mm, pointed with mortar on top and front | `#A7A49C` new, `#6E6A62` old | every 1.83 to 2.4 m | READ; longest stone ESTIMATE |
| Curved kerb | stones at least 1.83 m (radius 15 to 30 m), 1.37 m (7.6 to 15 m), 0.91 m (under 7.6 m), joints radial | as straight | corners, driveway sides, bump-outs | READ MD3; LOOK 2 |
| Kerb at a drain | 0.229 m high, dropping back to 0.152 over about 2 m; inlet stone 1.83 m long with a mouth 0.61 m x 0.076 m | mouth `#17181A` | at every catch basin with a stone | READ BPW C.1, MD2; the 2 m ESTIMATE |
| Back-of-walk kerb | 0.152 m wide, up to 0.229 m high | as straight | where ground behind is higher | READ BPW C.4 |
| Hip gutter | three rows of granite block, 0.30 m wide together, joints lapped by 75 mm | `#8F9092`, grout `#6E6A62` | rare; places NOT RESOLVED | READ BPW C.5 |
| Planter kerb, big | rounded top edge, about 0.30 m wide and 0.35 to 0.45 m high, long pieces with tight joints | `#B9BDC0`; a red-brown variety `#8A5F55` at lawns | planting beds, west end north side, and the avenue east of the bridge | LOOK 1, 3, 9; size ESTIMATE |
| Kerbs of the west-end track | order from the road: road, granite 0.15, buffer 0.91, granite 0.15, track, granite 0.15, then planter kerb or walk | `#B9BDC0` | x -310 to -1309 | LOOK 1 (north side) |

### 1e. Ramps, tactile pads, aprons, raised crossings

| Part | True size | Colour | Count, spacing, place | Source |
|---|---|---|---|---|
| Kerb ramp | slope up to 7.5%, so about 2.0 m deep for 0.152 m; flares up to 9.5%, 1.6 m each side; landing 1.5 m (1.2 at least); kerb flush with the road | concrete, one shade newer: `#C6C1B6` | 126 "lowered" and 71 "flush" kerbs with a pad within 25 m of Comm Ave | READ BPW R.2; MAP |
| Material rule | outside historic districts the whole ramp is concrete, even in a brick walk. In them slope and flares are concrete, landing is brick | | | READ BSP 701 |
| Tactile pad | **0.61 m deep x 1.83 m wide (1.22 at least)**, full ramp width, at the kerb, concrete border up to 51 mm | yellow `#F2B01E` by rule; brick red `#BA481B` in historic districts; the repo survey saw red `#B8470F` east of Kenmore | as ramps. Colour at each BU corner NOT RESOLVED | READ BPW R.5 (Oct 2026); repo survey |
| Domes | base 23 to 36 mm, top half to two thirds of that, **5 mm high**, centres 41 to 61 mm, square grid | lit side +12%, foot -15% | about 11 x 33 on a 0.61 x 1.83 m pad at 55 mm | READ BPW R.5; count worked out |
| Pad wear | yellow scuffs to dull `#C99A35`, bare iron shows rust `#6A4A3A` at dome tops | | | ESTIMATE |
| Residential driveway | opening 3.0 to 4.3 m, apron 0.91 m deep, 25 mm lip at the road, 0.61 m radius corner stones | concrete `#B5AEA2`, tyre marks | side streets | READ BPW D.1 |
| Commercial driveway | opening 3.7 to 7.3 m, apron 1.17 m deep, 25 mm lip, 1.83 m radius corner stones, concrete 0.15 m thick, expansion joint each side | as above | Comm Ave south side at x -488, -609, -800, -934, -962, -1009; north side at -486 | READ BPW D.2; MAP |
| Driveway across a narrow walk | walk under 2.1 m: the whole walk dips to the lip | | side streets | READ BPW D.3 |
| Raised crossing | flush with the walk (0.152 m) or 0.076 m, flat top 3.0 m (2.4 at least), ramps 1.83 m each side, full-width pads, ladder marks. No unit pavers | asphalt, darker than the road; white ramp marks | five places, below | READ BPW R.16, BCS ch3 and ch4 |
| ... places | side-street mouths where the crossing and bike track stay level | asphalt | Harry Agganis Way (-905,-183); Pleasant St (-888,-136); Amory St (-518,-76); Essex St at Dummer St (-312,54), (-307,49), (-308,60). A yellow speed bump in an alley at (1482,-161) | MAP |
| Paver crossings | mapped as paving stones with edge lines | repo `0xa2573f` | St Mary's St (68,-16) and (87,-11); Brookline Ave (849,153) with lines; Bay State Rd (256,-104); Harry Agganis Way (-880,-323); Dummer St (-757,-24) | MAP |
| Brick crossings, no lines | 3.6 m wide | `#9A4438` | Marlborough St end (1391,30)-(1423,27) and (1464,18) | MAP |
| Green bike paint | textured coat, dulls to olive under dirt | `#4F8F4E`, worn `#6E7A4C` | seen on the BU Bridge 2023 and 2025. East of the bridge on Comm Ave: NOT RESOLVED | LOOK 5, 6 |

**Crossing base over the fetched strip (MAP).** 221 of 263 mapped crossings are plain asphalt, 12 concrete, 8 paving stones, 2 brick, 20 untagged. Coloured crossings are rare.

**Walk material along Comm Ave (MAP, mapped sidewalk length).** Concrete 4,573 m, paving stones 898 m, "paved" 266 m.

## 2. How each should look at 0.5, 2, 10 and 50 m

Eye height is 1.65 m. Looking straight down at the feet is 1.65 m away, so the 0.5 m column is for crouching and close pictures; 2 m is the one players see all the time.

| Part | 0.5 m | 2 m | 10 m | 50 m |
|---|---|---|---|---|
| Asphalt | single stones 5 to 12 mm, pale and dark, in black binder; tiny pits | fine salt-and-pepper grain, no single stone draws the eye; cracks have width and a pale worn lip | grain gone; wheel paths, seams, patches and the gutter strip are the picture | one even grey with a paler double track per lane; big patches just show |
| Crack seal | smooth black, slight shine, edges softly lobed | black ribbons, the clearest thing on an old road | thin black lines, still clear | gone, or a hint |
| Trench or patch | crisp saw line, different stone size | a clean rectangle in another grey, dark sealed edge | rectangle, no edge line | slight change of tone |
| Concrete walk | broom lines, sand grains, small pits, rounded score edge with dirt in it | panels with fine dark joints, gum spots, each panel its own shade | grid of joints, a few odd panels | joints fade; pale band with faint cross lines |
| Brick, pavers | wire-cut texture, chipped corner, sand in the joint | every unit clear, joint a thin line, dark units scattered | bond only just readable, joints going; dark clusters as spots | flat red-brown, no pattern and no shimmer |
| Kerb | crystals in the stone, split face with real bumps, mortar joint | sharp pale top, darker rough face, shadow line in the gutter, joint each 1.8 to 2.4 m | pale line plus dark line; the height reads by its shadow | one thin pale line along the street |
| Tactile pad | round domes with lit and shaded sides, scuffed tops | rows of dots, clear relief | bright plate with faint grain | a small bright bar at the corner |
| Ramp | tilted panel, flares with their own joints | the kerb sinks to nothing and rises again | a dip in the kerb line with a bright bar | the pale kerb line breaks |
| Raised crossing | as asphalt | clear slope with white marks | the road steps up to walk level | the white marks sit higher than the road |
| Gutter | grit, leaf bits, a damp dark edge | brown wedge fading over 0.3 to 0.5 m | darker edge along the kerb | thickens the kerb's shadow line |

## 3. How to draw it

This is advice from reading the code. None of it has been tried.

### 3a. Shader for everything that is flat

`src/building-surface.js` already solves this for walls: a `KINDS` table in metres (line 60 on), `surfOverlap` box filtering, `surfMasonry` courses, one shared noise texture, and a rule that each pattern averages to exactly 1 and fades before it goes under a pixel. It handles level faces too: `surfB` is taken from the cross product when the normal points up, and the wall-foot grime applies only to upright faces (`abs(surfN.y) < 0.3`).

So: keep the ground's vertex colours as the far picture, and add the surface as a multiplier.

- **Per vertex:** kind (1 byte), seed (1 byte), direction of the street (2 bytes). That is the existing `surf` attribute. `chunkFlat` in `src/ground.js` works on six floats per vertex and must carry the extra value through its clipping. Since kind and direction are flat per triangle, clipping only copies them.
- **New kinds, added at the end of the table** (h = course, l = unit length, both between joint centres, metres):

| Kind | h | l | joints | offset | tone | joint shade | notes |
|---|---|---|---|---|---|---|---|
| asphalt_new, asphalt, asphalt_worn | 0 | 0 | none | | | | grain 0.10, 0.16, 0.20; tile 0.6 |
| walk_concrete | 1.5 | 1.5 | 0.008 | 0 | 0.05 | 0.68 | broom as the "tooling" grain, 0.03 |
| walk_brick | 0.104 | 0.206 | 0.003 | 0.5 | 0.14 | 0.62 | running bond |
| walk_herring | 0.104 | 0.208 | 0.003 | special | 0.14 | 0.62 | dark unit when its hash is under 0.17 |
| kerb_granite | 0 | 2.1 | 0.010 | | 0.06 | 0.72 | joint across the kerb only |

- **Herringbone.** With square cells of side w = 0.104 and `r = mod(i - j, 4)`: r 0 and 1 are the two halves of a unit lying along one axis; r 3 and 2 are the lower and upper halves of a unit along the other. I checked this rule with a small script: every unit gets exactly two cells. Turn the axes 45 degrees to the kerb for the west-end buffer.
- **Panels must follow the street, not the map grid.** World x,z alone would put the joints askew on every street. Use distance along and across the ribbon. Two spare vertex values (along, across) give joints, wheel paths, gutter dirt and kerb strip in one go. This is the most useful thing to add to the ribbon builder.
- **Wheel paths and gutter** come from "across": two soft pale bands per lane, brown wedge within 0.45 m of the kerb.
- **Cracks:** the edge of a coarse cell noise (cells 2 to 6 m, bent by finer noise), kept only where a slow noise is high, so they come in groups. Seal the widest ones black. Share of road with cracks from the condition word: good 0.1, fair 0.35, deficient 0.7, intolerable 1.
- **Patches and trench cuts:** real rectangles, not noise. Two triangles each in the paving layer, placed by a fixed seed, with their own kind and colour. At about one per 40 m that is some 1,200 patches, or 2,400 triangles, for the whole map.
- **Fading:** let a pattern go when its unit is down to one or two pixels, measured along the view, where the ground is squeezed most. Worked out for 1080 lines, a 60 degree view and eyes at 1.65 m: asphalt stones 2.5 to 3.5 m, brick courses 9 to 13 m, joints across a concrete walk 34 to 48 m. Joints running along the view last much longer.
- **Low preset:** colour, wheel paths, panels and patches only; no grain, cracks or relief.

### 3b. Triangles for what has height

- **Kerb:** top strip and face. That is 4 triangles per length of ribbon and side. The streets that get a walk ribbon today have 971 ribbon pieces, so about 7,800 triangles for the whole map before corner curves and before the trunk roads that lack one. Joints come from the shader. A 10 mm bevel is best faked in the shader as a pale edge.
- **Kerbs need depth.** The ground writes no depth, so kerbs, ramps and planter kerbs belong in their own mesh that does. It can still be one draw per kind.
- **Level difference: a choice for the lead.**
  - *Sink the carriageways 0.15 m.* Buildings, doors, people and furniture stay put. Vehicles, tracks, markings, road crossings and the depth plate at y = 0 must follow.
  - *Raise the walks 0.15 m.* Roads and vehicles stay put. Doors, steps, furniture, trees and people must follow.
  - Sinking looks like less work and less risk to the finished buildings. Neither has been tried.
- **Ramp:** 8 to 10 triangles. **Pad:** 2 triangles with domes in the shader (tilted normals); 5 mm of height is not worth geometry.
- **Raised crossing:** 6 triangles for the table, plus markings lifted with it.
- **Kerb returns:** true corner arcs of 3 to 6 m radius (ESTIMATE), 6 to 8 pieces each, in place of today's round discs.

## 4. What the present code draws, and what is wrong or missing

| Subject | Where | What it does | What is wrong |
|---|---|---|---|
| Road colour | `src/ground.js` PALETTE `road 0x9aa0ad`, `roadService 0xb1b5bd` | one flat pale blue-grey for every street | too pale, too blue, no difference between streets, no grain, wear, cracks, seams or patches |
| Heights | `src/ground.js` LAYER_Y | walk 0.040, road 0.045, crossing 0.055 | no kerb height anywhere; the walk is under the road |
| Walk width | `src/ground.js` GROUND_OPTIONS `sidewalkWidth: 2.4` | same ribbon on every street | the repo's own survey has 4.0 to 4.5 m on Comm Ave and 2.0 m on Newbury St |
| Striped walk | `src/ground.js`, ribbon of walk at 2.4 m, then mapped path 2.4 m wide | kerb ribbon, then a strip of base colour, then the path, in three different pales | worked out from ground.json: beside primary and trunk roads 10.0 of 18.1 km of walk centre lines leave such a strip, for example 1.9 m wide at (-31,-43) and 4.7 m at (-407,-58). Plaza and brick layers may hide some of it |
| Trunk roads have no walk ribbon | `src/ground.js` SIDEWALK_CLASSES lacks `trunk` and `trunk_link` | nothing beside 6.2 km of trunk road | includes Comm Ave at the BU Bridge junction (x -249 to -160), the bridge, Carlton St, Mountfort St, Essex St, Park Drive |
| Corners | `src/ground.js` `flushCaps` | round discs at way ends | no kerb returns, no ramps |
| Base material | `src/ground.js` line 645 | Lambert with vertex colours only | no surface kind reaches the shader |
| West-end buffer | `src/markings.js` colour `buffer 0xc8c3b9`, strip at line 168 | pale plain strip | should be red herringbone with charcoal units |
| Buffer kerbs | `src/markings.js` lines 169 and 170 | granite lines at the track's two sides | the third one, between road and buffer at `TRACK_W/2 + BUFFER_W`, is missing |
| Busy crossings | `src/markings.js` lines 229 to 234 | 0.5 m bands in two reds | right place (the map agrees at St Mary's St), wrong pattern: should be paver units |
| Tactile pads | `src/markings.js` `TACTILE = [1.2, 0.6]`, lines 243 to 248 | flat rust rectangle, only at crossings with a signal | should be 1.83 m wide with domes; the map has 197 dropped or level kerbs with pads within 25 m of Comm Ave, 250 in the strip; no ramp, no flare |
| Union plaza | `src/markings.js` lines 278 to 294 | "running bond" as one line each 1.0 m | a brick course is about 0.104 m: ten times too coarse, and there are no cross joints |
| Brick strip at the kerb | `src/markings.js` line 118 `UNION_BAND_S = [780, 872]` | 1.5 m band for 92 m, north side only | sources say both sides, Kenmore to the bridge |
| Paver walks | nowhere | mapped walks all get `path 0xefe8d8` | the tag is thrown away: `tools/fetch_ground.mjs` keeps no surface, kerb, tactile or table tag |
| Raised crossings | nowhere | flat | five places in the map |
| Driveways | `src/ground.js` `roadService` | a grey ribbon that runs over the walk | the walk should run on across the drive in concrete, with an apron, a lip and curved kerb ends |
| Same colour written twice | `src/transit.js` line 106 `crossingRoad`; `src/markings.js` line 599 uses PALETTE.road | | change them together with `ground.js` or track crossings and Kenmore will not match |
| Green paint | `src/markings.js` line 23 "No green anywhere" | none | true for the b5 survey, contradicted by `refs/survey/sidewalks.json`, and wrong for the BU Bridge (photos of 2023 and 2025) |

## 5. NOT RESOLVED

1. Pad colour (yellow or brick red) at each BU corner. The rule is known, no close view was found.
2. Bond, width and exact ends of the brick strip between Kenmore and the bridge.
3. Unit size, bond and colour of the paver walks the map lists, including x -150 to 216.
4. Whether Comm Ave east of the bridge has green bike paint today. The repo's surveys disagree; the city's green lane drawing is a proposal.
5. Whether the west-end track ended flush with its kerbs. The photo of May 2019 is from before the last asphalt course.
6. Whether the south-side buffer at the west end has the same pavers. Only the north side was seen.
7. Brookline's own kerb, walk and driveway details: none found. The Boston and state sizes are used there as a stand-in.
8. Where real patches, cuts and cracks lie. Anything built is invented in place, true in kind.
9. Height of the mapped raised crossings (0.076 or 0.152 m).
10. Positions of concrete bus pads, hip gutters and scored medians.
11. How old the map's "condition" words are.
12. Broom or smooth finish, block by block.

## 6. Sources

**Read**
- BPW: Boston Roadway Design Standards, Oct 2026. https://www.boston.gov/sites/default/files/file/2026/11/Roadway%20Design%20Standards_October2026.pdf
- BSP: Boston Public Works Special Provisions, 23 Oct 2026. https://www.boston.gov/sites/default/files/file/2026/11/2026-10-23-PWD%20Special%20Provisions.pdf
- Boston sidewalk standards, rev. Jan 2014 (concrete unless a historic district has brick; then wire-cut brick without mortar). https://www.cityofboston.gov/images_documents/sidewalk%20policy%200114_tcm3-41668.pdf
- Bay State Road district standards ("Granite and brick are preferable materials" for public sidewalks). https://boston.gov/sites/default/files/file/2025/01/Bay%20State%20Road-Back%20Bay%20West%20UPDATED%20Standards%20and%20Criteria_tcm3-13474_2.pdf
- BCS: Boston Complete Streets, ch. 2 https://d8-dev2.boston.gov/sites/default/files/file/2020/09/02%20CHAPTER%202%20-%20SIDEWALKS.pdf , ch. 3 https://boston.gov/sites/default/files/file/2020/09/03%20CHAPTER%203%20-%20ROADWAYS.pdf , ch. 4 https://d8-dev2.boston.gov/sites/default/files/file/2020/09/04%20CHAPTER%204%20-%20INTERSECTIONS.pdf
- MD2: MassDOT Standard Specifications 2024. https://www.mass.gov/doc/2024-standard-specifications-for-highways-and-bridges/download
- MD3: MassDOT Division III, Materials. https://www.mass.gov/doc/2025-standard-specifications-for-highways-and-bridges-division-iii-materials-specifications/download
- MassDOT details: https://massdot.docs.mass.gov/hwy-construction-standards/701-2-1-2026Jul.pdf and https://massdot.docs.mass.gov/hwy-construction-standards/701-2-7.pdf
- BU 2006 (brick strip caption) https://www.bu.edu/articles/2006/construction-begins-on-commonwealth-avenue ; BU 2007 https://www.bu.edu/articles/2007/constructive-efforts ; BU 2008 https://www.bu.edu/articles/2008/comm-ave-construction-nears-final-stretch

**Looked at**
1. North side of Comm Ave west of the bridge, taken 8 May 2019. https://mass.streetsblog.org/2019/05/09/eyes-on-the-street-commonwealth-avenue-cycletrack-takes-shape
2. Kerb and walk under construction, winter 2018. https://www.bu.edu/files/2019/08/comm-ave.jpg
3. Walk at number 623, July 2019. https://www.bu.edu/files/2019/07/resize-19-1499-COM-003.jpg
4. City project picture, file dated 26 Mar 2025, part photo and part proposal. https://www.boston.gov/departments/transportation/project/commonwealth-avenue-bu-east-bike-lanes
5. BU Bridge bike lane and walk, uploaded Oct 2023. https://mass.streetsblog.org/wp-content/uploads/sites/16/2023/10/BUBridgeBikeLane.jpeg
6. BU Bridge, 5 June 2025. https://mass.streetsblog.org/2025/06/05/eyes-on-the-street-a-little-better-on-the-b-u-bridge
7. Comm Ave, Oct 2017. https://www.bu.edu/articles/2017/comm-ave-reconstruction-continues/
8. Brick by a pole foot, 22 Apr 2008. https://www.bu.edu/articles/2008/comm-ave-construction-nears-final-stretch
9. Design picture of the finished Phase 1 walk, 2007 (a picture of the plan, not proof of what was built). https://www.bu.edu/files/2011/08/constr_update2.jpg

**Map.** OpenStreetMap contributors, ODbL. https://www.openstreetmap.org/copyright

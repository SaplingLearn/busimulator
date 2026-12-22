# Street trees and planting, and what lies on the ground

Study for the street builders. Source tree read: `` (branch realism/streets), not changed. Nothing was built, run or rendered. What is said about the present picture comes from reading the code, the map data, and one node run of the tree plan function.

**Marks.** READ = a document or public data set says so (link given). DATA = computed by me from a READ data set (method in section 7). LOOK = seen in an openly published photo, for looking only (link, date). MAP = OpenStreetMap, fetched 22 Dec 2026. CODE = read in the repo. ESTIMATE = my judgement. NOT RESOLVED = not known.

**Colours.** Every hex is an ESTIMATE by eye, sunlit average. The code's own colours are marked CODE. Trim once in the game's light.

**Coordinates.** World metres: x east, z south. Inches are given where the source uses them (trunk size is measured 1.37 m up, called dbh).

## 0. The short version

1. **The species are known.** The repo says none can be resolved (`src/trees-landscape.js:27`). Three public tree inventories name nearly every street tree in the map, with trunk size and position.
2. **About 3,100 real trees are missing.** The inventories hold 3,391 trees inside the map; 3,119 of them have no game tree within 8 m. The game has 1,286 trees, mostly lawns, river bank and the far shore. Comm Ave has 387 inventoried trees, 93 of them matched.
3. **The trunks are about four times too thick.** The game draws 0.63 to 0.97 m at the foot for every tree. Real Comm Ave trunks have medians of 0.08 to 0.15 m west of Charlesgate.
4. **The track reservation is planted from the portal to the BU Bridge,** one row each side, a tree about every 7 m: 146 crowns measured from the air. The game has 21 of them, and draws 17 of those with brick-walled pits, as if they stood on the pavement.
5. **Pits are the wrong shape and in the wrong place.** Real: 1.22 m across by 1.83 m along the kerb, touching the kerb, dark mulch, flush. Drawn: a 1.2 or 1.5 m square round the trunk, half of them with a metal grate.
6. **There is no season.** Crowns are full and pale green all year. In late December the real street trees are bare.
7. **Nothing lies on the ground:** no leaves, litter, puddles, grit, snow or worn lawn edges.

## 1. Parts

### 1.1 Trees by street (what to plant where)

BOS = City of Boston street tree inventory, public domain licence, refreshed 22 Dec 2026: https://data.boston.gov/dataset/bprd-trees . BRK = Town of Brookline inventory: https://services1.arcgis.com/Oknk0tvfHOElpgGU/arcgis/rest/services/Brookline_Tree_Viewer_Web_WFL1/FeatureServer/0 . NECK = Emerald Necklace inventory, Oct 2024: https://services1.arcgis.com/QWTIBrIwJUnIdXND/arcgis/rest/services/Trees_Oct24/FeatureServer/0 . LIDAR = City tree crown points 2024: https://gisportal.boston.gov/arcgis/rest/services/BPRD/Tree_Canopy_Data_2024/FeatureServer/12 (dataset page: https://data.boston.gov/dataset/tree-canopy-change-assessment ).

**Commonwealth Avenue, kerb rows** (all READ BOS; spacing DATA, median)

| x from .. to | Side | Trees | Spacing | Trunk dbh, in (min, median, max) | Species, most common first |
|---|---|---|---|---|---|
| -1469 .. -1000 | N | 26 | 10.4 m | 2, 3, 32 | red maple 8 (x -1097..-1040), pin oak 4 (-1252..-1209), red oak 3, Accolade elm 3. Old red oaks 37 in at (-1468,-139), 31 in at (-1445,-158) |
| | S | 23 | 11.9 m | 2, 9, 35 | Accolade elm 4, American elm 4, pin oak 4, Norway maple 3 |
| -1000 .. -640 | N | 28 | 10.0 m | 2, 8, 15 | honeylocust 15 (-912..-736), zelkova 6 (-994..-943), red oak 3, 3 empty pits |
| | S | 19 | 10.1 m | 2, 3, 5 | Accolade elm 10, sweetgum 4, London plane 2 |
| -640 .. -285 | N | 23 | 4.2 m (cluster) | 2, 3, 3 | pin oak 13 (-575..-528), ginkgo 7 (-630..-579, -466), sweetgum 2 |
| | S | 27 | 9.3 m | 2, 3, 6 | Accolade elm 11 (-418..-312), red maple 7 (-602..-547), pin oak 5 |
| -285 .. 0 | N | 16 | 8.0 m | 2, 6, 10 | pagoda tree 6, honeylocust 5 (-143..-43), Chinese elm 5 (-36..-7) |
| | S | 6 | 15.6 m | 4, 6, 8 | honeylocust 4, red maple 2 |
| 0 .. 280 | N | 22 | 7.8 m | 2, 6, 8 | Chinese (lacebark) elm 17 (1..274), red oak 3 (206..228) |
| | S | 25 | 8.7 m | 2, 6, 19 | Callery pear 8 (191..272), pagoda tree 7 (31..164), red oak 4, honeylocust 3; empty pit at x 151 |
| 280 .. 560 | N | 32 | 7.6 m | 3, 4, 8 | swamp white oak 12 planted 2022 (340..431), honeylocust 7 (482..526), Chinese elm 6 (436..474), pagoda tree 3 |
| | S | 22 | 10.4 m | 4, 6, 8 | red maple 16 (395..552), Callery pear 6 (287..360) |
| 560 .. 850 | N | 12 | 15.8 m | 5, 8, 40 | honeylocust 6 (605..686), Chinese elm 5 (705..747), one American elm 40 in at x 597 |
| | S | 17 | 9.9 m | 2, 5, 9 | pagoda tree 7 (583..637), honeylocust 6 (647..729) |
| 850 .. 1035 | both | 22 | - | median 5 | zelkova 7, red maple 4 (971..1002, z 143), Princeton elm 3 |
| 1320 .. 1564 | mall edge rows, z about 78..81 and 130..135 | 32 | - | 20 to 51 for the old elms | American elm 17, Accolade elm 5, linden, zelkova. Largest 51 in at (1453,78) |

Trunks stand 1 to 3 m behind the kerb line in the game's map (DATA). The inventories sit on the map with no shift.

**Other streets** (READ BOS unless noted; count, then median trunk)

| Street | Trees | What |
|---|---|---|
| Bay State Rd, x 282 .. 560 | 42, 16 in | sweetgum 22, littleleaf linden 6, Norway maple 5, zelkova 5 |
| Bay State Rd, x 560 .. 850 | 34, 9 in, largest 38 in | linden, maple, elm, horsechestnut, mixed |
| Bay State Rd, x 850 .. 1173 | 30, 18 to 25 in | sweetgum 16, then shingle oak 8 at the east end |
| Beacon St (Boston part) | 145 | Accolade elm 21 and red maple 17 at x 0..560 |
| Cummington Mall | 26, 12 in | Callery pear 9, red maple 6, honeylocust 5, green ash 4 |
| Deerfield St | 20 | honeylocust 10, ginkgo 6 |
| University Rd | 8, 17 in | ginkgo |
| Silber Way | 8 | red maple 7 |
| Mass Ave | 19, 9 in | honeylocust |
| Ashford St, Van Ness St | 12, 13 | honeylocust 11, honeylocust 12 |
| Babcock St (Boston part) | 12 | red maple |
| Ipswich St | 35 | zelkova 10, mixed |
| Newbury St west end | 13 | swamp white oak 7 (x 850..1035, z 212..214), honeylocust 3, linden 3 (2 in) |
| Brookline side streets (READ BRK) | 1,731 | Norway maple 359, red oak 201, littleleaf linden 171, red maple 120, sycamore 93, pin oak 93, green ash 88, honeylocust 54, American elm 52. Naples Rd 65, Amory St 62, Babcock St 56, Beals 44, Browne 39, Fuller 36, Crowninshield 35 |
| Charlesgate (READ NECK) | 198, 8 in | black locust 50, tree of heaven 21, white mulberry 18, zelkova 16, elms |
| Back Bay Fens in the map (READ NECK) | 421 | red oak 63, littleleaf linden 55, pin oak 36 |

BU's own lawns (BU Beach, chapel, theology) are in no public inventory: species NOT RESOLVED. OSM marks 7 evergreens near (43..53, -130..-135) and singles at (45,-135), (230,-165), (295,-158) (MAP).

### 1.2 True sizes

Height and crown measured from the air in 2024, joined to 892 inventoried trees (DATA from LIDAR and BOS). Use a tree's own measured size where there is one; else this table.

| Trunk dbh | Trunk, m | Height, m: low, middle, high | Crown across, m: low, middle, high |
|---|---|---|---|
| up to 3 in | 0.05 .. 0.08 | 3.9, 5.4, 7.8 | 2.7, 3.8, 6.2 |
| 3 .. 6 in | 0.08 .. 0.15 | 5.1, 7.3, 11.2 | 3.8, 5.7, 8.1 |
| 6 .. 12 in | 0.15 .. 0.30 | 6.7, 8.8, 14.3 | 5.2, 7.7, 10.7 |
| 12 .. 18 in | 0.30 .. 0.46 | 8.6, 13.4, 16.8 | 6.0, 9.5, 13.1 |
| 18 .. 24 in | 0.46 .. 0.61 | 10.3, 14.1, 17.3 | 5.0, 11.5, 14.1 |
| 24 .. 30 in | 0.61 .. 0.76 | 9.8, 17.1, 22.5 | 6.0, 11.0, 15.3 |
| over 30 in | 0.76 .. 1.3 | 14.7, 21.3, 27.7 | 4.8, 11.6, 17.4 |

By place (middle height, middle crown): Comm Ave x -1469..-1000 8.0 and 6.9; -1000..-640 6.7 and 6.1; -640..-285 5.9 and 3.6; -285..0 6.9 and 7.2; 0..280 6.9 and 6.0; 280..560 6.7 and 4.8; 560..850 7.2 and 6.8. Bay State Rd 13.7 and 8.3. University Rd 15.0 and 8.5. The big elms of the mall: height 17 to 28, middle 23.4; crown 5 to 22, middle 13.

### 1.3 Species: form and colour through the year

Form and colours are ESTIMATE from general plant knowledge except where marked. Leaf sizes ESTIMATE.

| Species | Form | Bark | Summer leaf | Autumn | Winter / spring |
|---|---|---|---|---|---|
| Honeylocust | open, flat layered, light passes through; leaflets 2 cm | `#5A5148`, long plates | `#8FAE55` | yellow `#DDB532`, falls early as fine confetti | open zigzag twigs, some long dark pods |
| Red maple | upright oval, dense | smooth grey `#8C8780` young | `#5E8045` | orange-red `#C2481F` | red buds, red haze `#9A4A3E` in April |
| Accolade and American elm | vase, limbs from 3 m arch out | `#6B6156`, ridged | `#56763E` | yellow `#C9A53A` | fine drooping twigs |
| Chinese (lacebark) elm | rounded, fine | mottled grey, green, orange, brown (READ https://hgic.clemson.edu/factsheet/elm/ ): `#8D877B` with flakes `#B5794A` | `#4F7040`, 4 cm | dull yellow to purple, late | flaking trunk is the sign at 2 m |
| Pagoda tree | rounded | `#75695B`, green young twigs `#5E6B3E` | `#4E7038` | weak yellow-green | cream flowers on the ground in August |
| Callery pear | tight egg shape | `#5C534B` | glossy `#456B38` | purple-red `#7C2E30`, last to drop | white bloom `#F3F1EA`, 24 Apr 2026 (LOOK, 1.5) |
| Pin oak | cone, low branches hang down | `#6A645B` | `#4F7238` | rust `#8A4B2C`; keeps brown leaves into winter | brown leaves on |
| Red oak, swamp white oak | broad | `#5F5A52` | `#4C6B38` | brown-red `#8B4A2E`, tan `#A98452` | coarse twigs |
| Sweetgum | tall cone | `#756B5F` | star leaf `#55793C` | purple, red, yellow on one tree | spiky brown balls 3 cm underfoot |
| Ginkgo | narrow, sparse | `#80776B` | `#7C9A48` | clear yellow `#E6C02F`, drops in a day or two | short spurs |
| Littleleaf linden | dense egg | `#625B52` | `#4B6C3A` | dull yellow | - |
| Zelkova | vase, many upright limbs | smooth grey `#85807A` | `#5C7C44` | rust-orange `#A85F32` | - |
| Norway maple | dense round | `#5E574F` | dark `#3F6132` | yellow, late | - |
| Trunks of old street trees on Bay State Rd | 0.5 to 0.8 m thick | `#3E3833` (LOOK, 3 Mar 2026, https://www.bu.edu/articles/2026/a-look-back-winter-at-bu ) | | | |

Calendar: city autumn colour peaks mid to late October (READ, search extract, https://www.wbur.org/news/2026/09/22/new-englands-fall-foliage-forecast-2026-boston ). Bare from late November to mid April, full leaf by mid May (ESTIMATE).

### 1.4 Pits, stakes, mulch

| Part | Size | Colour | Count / place | Mark |
|---|---|---|---|---|
| Standard pit | 1.22 m across x 1.83 m along the kerb; **touches the granite kerb**; soil level with the walk; 76 mm mulch | mulch `#4A3428` fresh, `#6E6055` faded, wet `#2E211A` | one per kerb tree; spacing as 1.1 | READ https://www.boston.gov/sites/default/files/embed/s/s.5_-_sidewalk_-_tree_pit_4x6.pdf |
| Narrow pit | 0.91 x 2.44 m | same | narrow walks | READ https://www.boston.gov/sites/default/files/embed/s/s.6_-_sidewalk_-_tree_pit_3x8.pdf |
| Preferred newer pit | 1.2 x 3.0 m | same | rebuilt stretches | READ https://www.boston.gov/sites/default/files/file/2020/09/02%20CHAPTER%202%20-%20SIDEWALKS.pdf |
| Trunk position | at least 0.76 m from the kerb | | so not centred in a wide pit | READ same |
| Pit fill of fine stone | about 1.2 x 3 m, flush, touching the kerb, in running-bond red brick | dark grey `#5D5B58` | recreation centre frontage | LOOK 24 Apr 2026 https://www.bu.edu/articles/2026/look-back-at-spring-2026/ |
| Bound stone fill round a trunk | rectangle in the brick strip | brown-grey `#8A7C6C` | newer repairs | READ and LOOK Apr 2026 https://www.boston.gov/sites/default/files/file/2026/04/Street%20Tree%20Field%20Guide.pdf |
| Stakes on new trees | three 76 mm square timber stakes, 2.13 m showing, dark tie | raw timber `#B69A70`, tie `#2B2B2B` | trees up to 3 in; for the first two years (years ESTIMATE) | READ S.5 |
| Trunk wrap | white, ground to first branch | `#D9D4C8` | seen on new trees at the bridge | LOOK May 2008 https://www.bu.edu/articles/2008/comm-ave-construction-nears-final-stretch |
| Empty pit | same size, weeds or bare soil | soil `#6A5A48` | 33 in the Boston part of the map; Comm Ave x 151 S and three at x -1000..-640 N | READ BOS |
| Metal grate | - | - | city calls it an extra that needs a private upkeep agreement; none seen on this stretch | READ ch. 2; presence NOT RESOLVED |
| Trunk rails (low rail round a pit) | - | - | none seen | NOT RESOLVED |
| Planted beds between trees, west of the bridge | about 1.2 m deep, in the red paver strip; some joined for tens of metres | green over mulch | x -1000..-285 both kerbs, long bed just west of Amory St, N | READ, a design drawing of Nov 2016, not checked as built https://www.boston.gov/sites/default/files/document-file-12-2016/commonwealth_ave_roll_plan_24_x_72.pdf |
| Raised kerb islands with planting | 1.5 to 2 m wide, 5 to 12 m long, granite edge | green | bicycle lane corners at side streets | READ same |
| Heave | roots near the surface lift slabs; repaired with a black asphalt or bound stone wedge | patch `#3C3C3C` | old trees (over 18 in): Bay State Rd, Beacon St, Brookline streets | READ https://www.cityofboston.gov/images_documents/sidewalk%20policy%200114_tcm3-41668.pdf and the field guide. Lift 20 to 50 mm: ESTIMATE |

### 1.5 Planters, hedges, lawns, reservation

| Part | Size | Colour | Count / place | Mark |
|---|---|---|---|---|
| Granite planters, Comm Ave rebuild of 2006 to 2010 | rounded kerb 0.25 to 0.3 m wide, 0.15 to 0.2 m high (LOOK) | granite `#A9A6A0`, bark mulch `#5A3427` | Kenmore to the bridge; positions NOT RESOLVED | READ "raised granite planters" https://www.bu.edu/articles/2008/comm-ave-construction-nears-final-stretch ; LOOK Oct 2026 https://bu.edu/articles/2026/fall-photo-gallery/ |
| Planter content | annuals, ornamental grasses 0.6 to 1 m, rose of Sharon, butterfly bush, rhododendron, azalea, viburnum | mixed | about 600 cubic yards of mulch a year | READ 2013 https://www.bu.edu/cpo/?p=10735 |
| Raised planters, computing centre plaza | dark granite, about 0.45 m high | `#55565A` | cherry trees, bloom 14 Apr 2026 | LOOK spring link above |
| Tree rows, same plaza | two rows 6 to 7 m apart, small flush openings joined by lines of granite setts | setts `#8B8985` | | LOOK Oct 2024 https://www.bu.edu/articles/2024/photo-essay-a-look-back-at-fall-at-bu |
| Clipped hedge by the brick band | 0.9 m high | `#3F5E35` | Comm Ave, central campus | LOOK Oct 2026 |
| Yew hedges at stoops | 1.0 to 1.2 m, evergreen | `#2C3F2A`, winter `#33402C` | Bay State Rd front gardens | LOOK 27 Jan 2026 winter link |
| Bay State Rd planted strip | 1.5 to 2 m wide at the kerb, low dense shrubs, then about 2 m of concrete walk, then granite edging 0.15 to 0.2 m high, uneven | edging `#8F8C86` | widths ESTIMATE from the photo | LOOK 3 Mar 2026 |
| **Reservation trees** | one row each side, between fence and road; 3 to 5 m from the nearest track centre | bare `#6A5B50`; autumn dark red-brown | **146 crowns** (N 85, S 61), x -137..748, spacing 6.5 to 7.8 m | DATA LIDAR; LOOK 23 Feb 2026 |
| Reservation shrubs | dense line of many-stemmed shrubs under the trees | `#6B3A30` in November | by University Rd crossing | LOOK Nov 2021 https://www.bu.edu/today/close-ups/2021/comm-ave-foliage/ |
| Reservation ground there | grass and mulch strip, 1.0 to 4.6 m wide beyond the drawn fence line | winter grass `#8C8658` | width DATA from the game map | LOOK, DATA |
| Reservation west of the bridge | asphalt and ballast, no trees | | x -1469..-285; one crown in the data, on the road | DATA; READ 2016 plan |
| Mall lawn and Kenmore block | flat lawn, brick path, clipped yews about 1 m at both ends inside a low black fence, 24 trees | lawn `#5F7F3C` | x 1035..1200. Under rebuilding from Dec 2025 to autumn 2026; reopening not confirmed | READ https://www.boston.gov/sites/default/files/file/2022/11/20221115_Community%20Meeting%20%231%20-%20sm.pdf and https://www.boston.gov/sites/default/files/file/2025/07/Kenmore%20Block_Brfng%202-Notes_2025-07-10.pdf |
| Lawn edge | bare soil 0.1 to 0.4 m wide beside walks and at corners cut by feet; blades 50 to 80 mm | soil `#7A6850`; summer grass `#6A8A41`, winter `#9A9463` | every lawn beside a busy walk | ESTIMATE |
| Bulbs | tulips 4,000 planted west of the bridge; daffodil beds | `#E8C531`, `#C8313A` | April and May only | READ https://bu.edu/articles/2019/comm-ave-makeover-nears-completion ; LOOK 8 Apr 2025 |

Reservation rows for the builder (DATA; x from .. to, crowns, spacing, middle height, middle crown):
N -137..-11: 18, 7.7 m, 7.3, 5.5. N 4..55: 8, 7.4 m, 5.6, 5.0. N 178..192: 3. N 225..279: 9, 6.8 m, 5.3, 3.6. N 342..547: about 31, 6.9 m, 9.0, 4.1 (tall and narrow). N 648..748: 15, 7.5 m, 6.3, 5.4.
S -132..-28: 10, 7.8 m, 5.8, 4.3. S 99..136: 6, 6.5 m, 4.1, 2.7. S 340..545: 30, 7.1 m, 5.5, 3.4. S 646..748: 15, 7.4 m, 7.2, 4.9.
The gaps are the stops and crossings. Positions: `_pl_data/reservation_rows.json` in this folder.

### 1.6 What lies on the ground

| Thing | Size and amount | Colour | Where and when | Mark |
|---|---|---|---|---|
| Fallen leaves, open walk | 4 to 6 per square metre under a yellow tree, 5 to 8 cm | `#DFAF04` on concrete `#B0AA9E` | early November | LOOK 4 Nov 2025 https://www.bu.edu/articles/2025/fall-2025-photo-essay/ |
| Leaves at edges | drift 0.1 to 0.3 m wide against kerb, wall, hedge | `#A8762B`, wet `#5B4022` | October to December | LOOK Oct 2026 (that they gather); widths ESTIMATE |
| Winter leaf rest | brown scraps in pits, hedge feet, gutters | `#6E5238` | December to April | ESTIMATE |
| Litter | paper cup, lid, wrapper, bottle cap, cigarette ends, 1 piece per 10 to 20 m of kerb; more at stops and bins. All blank | white, brown, dull | gutter, pits, hedge feet | ESTIMATE; no count found |
| Gum spots | 20 to 40 mm, dark discs, up to 5 per square metre at stops and doors | `#4A4845` on concrete | busy walks | ESTIMATE |
| Puddles | 0.5 to 3 m long, 5 to 20 mm deep | dark, mirrors the sky | gutter low points, ramp feet, sunken slabs | wet road seen as a dark mirror LOOK 8 Oct 2025 (same page); sizes ESTIMATE |
| Snow | bank at the kerb 0.4 to 1 m, dirty on the road side; walks cleared | `#E9EDF0`, dirty `#8B8780` | January to March | LOOK 27 Jan and 23 Feb 2026; heights ESTIMATE |
| Cleared path | 42 in (1.07 m) at least | wet or white with dried salt | after snow | READ (search extract) https://www.boston.gov/departments/public-works/rules-clearing-snow |
| Grit and salt | sand or similar on ice (READ, same); grains 1 to 4 mm; dried salt bloom | sand `#B7A98C`, bloom `#C9C7C2`; pinkish-red grains seen on steps | December to April, gutters until swept | LOOK 27 Jan 2026; amounts ESTIMATE |
| Sweeping | April to November by day in most areas, main roads at night all year | | so gutters are cleanest on Comm Ave, dirtiest in March | READ https://www.boston.gov/departments/public-works/street-cleaning-boston |

## 2. How each should look

| Part | 0.5 m (feet) | 2 m | 10 m | 50 m |
|---|---|---|---|---|
| Trunk | bark relief: plates, ridges or flakes 10 to 40 mm by species; root flare entering mulch | round, never six flat sides; 8 to 15 cm for most of Comm Ave; ties and stakes on the youngest | thin dark line, species readable by form | trunk 1 to 3 pixels; rows and gaps read |
| Crown, summer | single leaves only where a twig hangs low | clusters of leaf, sky showing through honeylocust | broken edge, 2 or 3 greens, dark inside, light on top | form: vase, egg, cone, layered |
| Crown, winter | twigs 2 to 5 mm, buds | limbs, then branches | branch fan, sky through it | grey-brown haze about 25 to 40 % solid |
| Pit | shredded bark pieces 20 to 80 mm, scraps, a few weeds, stone edge joint 10 mm | dark rectangle against the kerb, slightly domed, trunk off centre | row of dark rectangles in the red band | gone; the band still reads |
| Hedge | leaf 10 to 25 mm, gaps, brown twigs low down, litter at the foot | cut face with soft lumps of 0.1 m | dark box with rounded edges | dark green line |
| Granite planter | tooled stone, joint every 1 to 1.5 m, mulch 30 mm below the rim | thickness and shadow of the rim | grey line, plants above | grey line |
| Lawn | blades at the edge, soil, clover | uneven edge, bare patches, 2 tones | worn corners and paths cut across | plain tone, slightly mottled |
| Reservation | behind the kerb: mulch, stems | fence, shrubs, young trunks | a green or brown screen hiding the rails in part | two dotted lines of trees down the middle of the street: the view the avenue is known by |
| Leaves, litter | curl, stem, shadow under it | separate flecks | drift line at the kerb | slight warm tint, none singly |
| Puddle | rim, wet dark ring, sky | reflection of the nearest wall | bright or dark patch | a glint in the gutter |
| Grit, salt | grains | speckle and pale tide lines | pale gutter | paler road edge in winter |

## 3. What the present code draws, and what is wrong or missing

| Code | What it draws | Wrong or missing |
|---|---|---|
| `public/data/ground.json` trees | 1,286 points from OSM | 3,119 of 3,391 inventoried trees have none within 8 m. 1,069 game trees have no inventory tree near (lawns, river bank, far shore: keep them) |
| `src/trees-landscape.js:27-31` | states that no species is resolved and Bay State Rd has no trees | both settled now: section 1.1; Bay State Rd has 105 |
| `src/trees-landscape.js:293` | `girth = 0.45 + height * 0.035`, used as foot diameter with `src/ground.js:564` | 0.63 to 0.97 m for all. On 112 matched trees the drawn foot is 4.3 times the measured trunk (middle value) |
| `src/trees-landscape.js:47, 256, 265-267` | box `gsuBlock` gives brick-walled pits and 10 to 11.5 m trees | the box spans the reservation. 17 trees at x -103..-35, z -36..-12 are in the track strip; real ones are about 6 to 7 m high, 4 to 5.5 m across. 4 more at x -34..-18 get a grate or open pit |
| `src/trees-landscape.js:233, 259, 267` | square pit, half size 0.6 or 0.75, centred on the trunk | should be 1.22 x 1.83 m, long side on the kerb, touching it |
| `src/trees-landscape.js:264, 270` | a metal grate for half the trees, by chance | no evidence of grates here; make mulch the rule |
| `src/trees-landscape.js:242` | mall trees 11 to 15 m | old elms are 17 to 28 m |
| `src/trees-landscape.js:260-264` | west of the bridge: young small trees | the rule hardly ever runs on the avenue: of the 150 real avenue trees there, 1 has a game tree within 8 m |
| `src/trees-landscape.js:729` | Newbury St north side, "no street trees" from the survey | 13 now (x 850..1564, z 207..214), planted since |
| `src/ground.js:66`, `src/trees-landscape.js:297-303` | five pale greens (`#86C98A` ..) by chance | not by species, too light and minty; no season; no light through the crown |
| `src/ground.js:562-566` | trunk of 6 sides, crown a 20-face ball | far picture only; at 2 m the trunk shows flat faces |
| `src/ground.js:49, 72, 450` | lawns: one flat colour `#B4D99A` at 10 mm | no blades, worn edges, patches or winter colour |
| `src/transit.js:1285-1298, 1444-1464` | ballast and a chain link fence | no planting strip, shrubs or trees outside the fence; 125 of 146 trees missing |
| `src/markings.js:118, 339-348` | brick band and 1.2 m square pit paint, along 92 m only (780..872) | pits and band run on both kerbs for the length of the avenue (see surfaces.md). The painted pit and the pit of trees-landscape.js lie on the same spots |
| whole `src/` | - | no leaves, litter, puddles, grit, snow, roots, stakes, granite planters |
| `src/trees-landscape.js:29` | trunks do not stop the walker | with the true trunks, 0.1 m, still worth a simple circle on the avenue |

## 4. Suggested order

1. Bake a tree list: place, species, trunk, height, crown, pit type. Boston rows are public domain. Brookline and Emerald Necklace data state no licence, and the crown data set says "License not specified": **ask the owner before baking those three.** They may still guide the eye.
2. Set trunk size from the list. This one line changes the whole avenue.
3. Reservation rows and strip.
4. Pits at the kerb, mulch, stakes on trees up to 3 in.
5. Six crown forms, colours by species, one season switch (winter bare, spring, summer, autumn) that also drives leaves on the ground.
6. Ground scatter in the shader, not in triangles (see code_drawing.md, section 5): leaf flecks, grit, gum, salt, puddle mask, lawn wear by distance to the walk edge. Real pieces only within about 6 m.

Load: 3,391 plus 146 trees is 2.9 times today's count. Side street trees should use the far form until near.

## 5. NOT RESOLVED

1. Which season the owner wants. The code has none.
2. Species of the reservation trees and shrubs (no inventory lists them).
3. Positions, number and exact height of the granite planters.
4. Whether any metal grate or trunk rail exists on this stretch.
5. Species on BU's own lawns.
6. Kenmore block: whether it has reopened, and its new species.
7. Licence of the Brookline, Emerald Necklace and crown data.
8. Where slabs are heaved, and by how much.
9. Litter, gum and grit amounts: no count found.
10. What the pinkish-red grains are.
11. Bay State Rd strip width by measurement.
12. Trees planted west of the bridge in 2019: 70 by the university page, 120 or more by the engineers' page (https://www.beta-inc.com/project/commonwealth-avenue-improvements-cap-2a/ ).

## 6. Limits

- Crowns were joined to trees within 3 m, one to one. In dense rows a crown can belong to the neighbour, and a few heights are plainly wrong (46 to 50 m, a building edge).
- The crown data is from 2024: trees planted since then have no measured size. It covers Boston only.
- A reservation "crown" is an aerial detection between fence line and road. The row is confirmed by the February 2026 photo; single trees are not checked one by one.
- The two pages marked "search extract" were read as search results, not opened.

## 7. Method

Scripts and data: `_pl_data/` in this folder (`inv_h.json` Boston trees with measured size, `brk_in.json`, `nk.json`, `tc.json` 4,455 crowns, `reservation_rows.json`, `a7.py` to `a11.py`). World position by the formula of `src/frame.js`. "Matched" = nearest game tree within 8 m. The plan of the game's trees was dumped once with node (`_plan.json`).

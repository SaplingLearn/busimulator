> Survey notes for the building detail pass, area `west_end`, written 22 December 2026 from public sources, the map and the
> code of that day. Line numbers of tools/make_building_models.py have moved since: search for the function names.
> The rulings in docs/plan-realism-pass.md win over these notes. READ: has a source. LOOK: seen in a photo. ESTIMATE: ours.

# Dossier: area "west_end" (16 buildings, close-tier allowance 85,000 triangles)

Code read at commit 3bb485e. Nothing in the repository was changed.
Pictures (24): (a scratch file, not in the repository) a (ticket office, Rich), b (Track, Case, 1065 north), c (dining link, Claflin, Babcock Tower, 1027, Packard, 1065 centre), n (21:00). Each has a `sheet.png`.
Confidence words: READ (a published text, a filing or map data says it), ESTIMATE (mine), NOT RESOLVED.
Every size is an ESTIMATE from ordinary building practice unless it says READ. Nothing was measured from Google 3D or satellite views. No picture is to be copied.
Camera lines go to `node tools/shoot.cjs <port> <outdir> --sheet 'name=view=street&lng=..&lat=..&yaw=..&eye=1.7&pitch=..' ...` (add `--hour 21` for night).
Module to write: `tools/closeup/west_end.py`. Functions of the area in `tools/make_building_models.py`: `landmark_west_end_braves` (with `west_end_ticket_side`, `west_end_hip_roof`, `west_end_wall_run`, `west_end_fence`, `west_end_grandstand`, `west_end_nickerson`), `landmark_west_end_1065`, `landmark_west_end_packard`. The other 13 buildings are generic (`build_volume`, `blk_facade`, `blk_roof`, `add_door`): reach them through the module (`take`, `clear_box`, `clear_windows`, `painted`).

Triangles now (measured by running the unmodified generator from a copy; close is 0 everywhere) and the plan:

| building | mesh | detail | close planned (work items) |
|---|---|---|---|
| `way/212129920` ticket office, field wall, fence, stand, billboard | 3,897 | 14,102 | 16,850 (W13-W15, W28, W29) |
| `relation/65401` Packard Building | 1,118 | 11,306 | 14,300 (W1, W18-W21) |
| `way/29680682` 1065 Comm Ave | 174 | 242 | 6,700 (W2, W3, W16, W17) |
| `way/29680668` Rich Hall | 222 | 1,542 | 5,000 (W7-W11) |
| `way/813732836` Sleeper Hall | 220 | 1,826 | 4,000 (W7-W11) |
| `way/29889456` Claflin Hall | 220 | 1,448 | 3,600 (W7-W11) |
| `way/813732837` dining link | 876 | 414 | 2,600 (W12) |
| `way/29904697` Case Center | 414 | 376 | 4,600 (W22, W23) |
| `way/29887815` 300 Babcock | 362 | 2,676 | 4,500 (W24) |
| `way/1282655709` Babcock Tower | 434 | 3,704 | 4,200 (W25) |
| `way/29930171` Track and Tennis | 120 | 248 | 3,800 (W26) |
| `way/300840086` 1019-1023 | 136 | 1,088 | 3,300 (W6) |
| `way/29588471` 1027-1033 | 116 | 1,048 | 3,000 (W5) |
| `way/29637604` 1001 | 110 | 1,030 | 3,000 (W4) |
| `way/29940991` 120 Ashford | 276 | 2,012 | 2,900 (W27) |
| `way/1119478980` 240 Babcock | 126 | 358 | 700 (W30) |
| reserve | | | 1,950 (W31) |
| **total** | **8,821** | **43,420 (must not rise)** | **85,000** |

Planned growth of the main mesh: about 970 triangles (vestibules, canopies, one step), against about 1,000 allowed. No 25 m cell comes near 40,000: the busiest is the ticket office front with about 9,000.

Helper scripts, in (a scratch file, not in the repository), write nothing to the repository: `drive.py` (triangles, storey lines and every wall with its number, length, normal and middle; output kept in `drive.txt`), `funcs.py` (detail triangles by function; `funcs.txt`), `doors.py` (where each generic door stands), `walls.py` (distance of the nearest footway, road and building from every wall), `cam.py` (camera lines from local metres). They run the copy in `we/repo/tools`: copy your own versions of `make_building_models.py` and `closeup/` there first.

---

## 1. The sixteen buildings

None of the 16 has a row in `building-checklist.csv` (it ends further east). All facts new against `refs/survey/b5/04-west-end.md` are in "What is published" below.

| id | name, address | type | has now | what most breaks the illusion up close | items |
|---|---|---|---|---|---|
| `way/212129920` | BU Police headquarters, 32 Harry Agganis Way; the 1915 Braves Field ticket office | Spanish Colonial stucco, two storeys over an arcade of walled-in arches; own function | Arcade of 30 arches, casements, rafter tails, one long hipped tile roof; also the field wall, fence, right-field stand, press box, billboard | The door is a dark slab without frame, handle or lamp; the arches are 8-sided; the infill is blank; no gutter, pipe or lamp anywhere | W13, W14, W15, W28, W29; D5, D6, D9, D10 |
| `way/29680682` | 1065 Commonwealth Avenue, grocery, ex car showroom | One tall showroom storey with an Art Deco centre; own function | Cream showroom front with 8 bays, stepped centre with flat strips for flutes; brown walls behind | 250 m of blank single-colour wall right on two sidewalks and an alley; no door leaf in a 4.4 x 5.4 m entrance | W2, W3, W16, W17; D3, D11 |
| `relation/65401` | Packard Building, 1079-1089 Commonwealth Avenue | Five-storey car showroom and service building, condominiums over shops; own function | Painted steel windows with frames, cream fluted piers, belt course, courtyard skylight | 41 shop bays with no door, frame, base or sign band; at night plain orange sheets; the alley and rear are glass from end to end | W1, W18-W21; D8 |
| `way/1282655709` | Babcock Tower Apartments, 270 Babcock Street | 21-storey slab on a two-storey podium; generic | Buff tower, red brick podium with keystone lintels and stone cornice | A garage and lobby podium dressed as a row of brick houses; no entrance on Babcock Street or Gardner Street | W25; D1, D7 |
| `way/29588471` | 1027-1033 Commonwealth Avenue | Four storeys, flats (student housing) over shops; generic | Brick, sash windows, stone lintels, canopied glass door | House windows where shopfronts belong; the door and its canopy cover parts of three windows | W5; D1 |
| `way/29637604` | No name in the map; it is 1001 Commonwealth Avenue, NE corner of Babcock Street, a school | 1919 three-storey car showroom; generic | Brick with domestic windows | No door on either street; no showroom glass | W4; D2 |
| `way/29680668` | Rich Hall, 277 Babcock Street | 1964 dormitory slab, 12 storeys drawn (13 filed); generic | Buff brick, punched windows, stone lintels, sills, granite base, glass door with canopy | A 1960s slab in 1890s stone; the door cuts two windows, a sill block sits in the doorway | W7-W11; D1 |
| `way/813732836` | Sleeper Hall, 275 Babcock Street | 1963 slab, as Rich | Same | Same; its entrance faces a lawn path 4 to 7 m off | W7-W11; D1 |
| `way/29889456` | Claflin Hall, 273 Babcock Street | 1963 slab, as Rich | Same; plain tan band without brick over the dining roof | Same; its only door is on the lane | W7-W11; D1, D12 |
| `way/813732837` | Dining link between Sleeper and Claflin, 275 Babcock Street | One-storey curved link, 1963; generic | Red brick, keystone windows, heavy cornice, panelled house door | A Victorian garden wall in front of two 1963 towers | W12; D4 |
| `way/29904697` | Case Physical Education Center, 285 Babcock Street | 1972 concrete sports building with an arena; generic | Painted concrete grid, glazed ground storey, canopied door on a pier | 79 m of flat paint 0.5 to 1.0 m from the sidewalk; a small generic door for an arena | W22, W23; D1 |
| `way/29930171` | Track and Tennis Center, 100 Ashford Street | 2002 metal-clad hall, 106 x 72 m; generic `metal` | Painted ribs, three glass ribbons all round, one house-type door | It reads as an office with ribbon windows; no exit door, vent, gutter or base | W26; D1, D13 |
| `way/29940991` | 120 Ashford Street | 1958 service building; generic | Four brick storeys, keystone windows, stone cornice | Wrong century and twice the filed height; no loading door | W27; D1, D14 |
| `way/29887815` | 300 Babcock Street | 1926 car-row block, 4 storeys + one-storey wings; generic | Brick, keystone windows, three doors | House windows where steel sash belongs; the sidewalk runs into the S wall | W24; D1, D11, D14 |
| `way/300840086` | 1019-1023 Commonwealth Avenue, NW corner of Babcock Street | 1989 dormitory, 6 storeys; generic | Brick, sash windows, stone lintels, panelled door on a window | A house door for 274 residents; sidewalk windows on Babcock Street are paint and boxes | W6; D1 |
| `way/1119478980` | 240 Babcock Street | Four-storey flats behind the south side of the avenue; generic | Buff, three bays on the sidewalk | The door covers the middle window | W30; D1, D11 |

### Frames to work in
u runs to the right as you face a wall from outside. Walls stand 0.3 m outside the OSM line (1065's E wall stands on it). `e00` numbers are those of `drive.txt`.

| building | storey lines (y) | walls that matter: length, bays, nearest footway edge |
|---|---|---|
| Ticket office | floor band 4.55 to 4.9; windows 5.8 to 7.6; eave 8.6; ridge about 11.5 | E 44.4 m, 12 x 3.70, 0.2 to 7.5 m; N 11.7, 3 x 3.9, 4 to 7; W 44.2, 1.4 to 15; S 11.9, a lane that overlaps the wall by 1.3 |
| 1065 | -0.2, 6.6, parapet 7.8, centre 10.8 | e02 S 35.8 (4 bays), 4 to 6.5 m; e04 S 31.8 (4 bays), 2.2; e05 E 91.7, footway overlaps by 0.2 to 1.1; e00 N 67.6, 0.9 to 2.9; e01 W 87.2, alley path 0.2 to 0.7 |
| Packard | -0.2, 4.47, 7.98, 11.49, 14.99, 18.5 | e00 S 28.1, e05 27.6, e04 25.6 (6 bays each), 0.9 to 3.8; e03 W 101.8 (23), footway touches; e02 N 79.6 (18), 1.0; e01 E 92.3 (21), alley path 0.1 to 0.7 |
| Rich | -0.2, 4.05, then every 3.32 to 40.6 | e01 W 48.0 (16 x 3.04), 2.2; e02 S 24.3 (8), 5 to 9; e00 N 24.3, slot 4.1 m to Case; e03 E 48.0, 10 to 27 |
| Sleeper | as Rich | e00 NW 22.1 (8), 4 to 7; e01 SW 46.4 (15), 6 to 30; e03 NE 46.1, 7.5; e02 SE party to the dining roof |
| Claflin | -0.2, 3.7, then every 3.05 to 37.2 | e00 S 47.0 (16), lane 1.4 to 1.9; e02 N 47.0, 8.5 to 10; e01 E 22.6, 6 to 17; e03 W party to the dining roof |
| Dining link | -0.2, 4.1 | e34 to e52, the curve, lane 0.8 to 1.3 at the south |
| Case | -0.2, 4.52, 7.98, 11.44, 14.9 | e11 W 78.6 (28 x 2.83), 0.5 to 1.0; e10 N 17.3, 2.5 to 16; e12 S 30.2, 4 to 28; the rest over 16 m away |
| Track | -0.2, 4.59, 7.95, 11.3 | e02 S 106 (27 x 3.95), 1.6 (east end) to 13; e03 E 72, slot 3.1 m to 120 Ashford; N and W over 20 m |
| 120 Ashford | -0.2, 4.52, 7.98, 11.44, 14.9 | e08 S 45.5 (16), 4.9; e05 E 45.5, lane 4.5; e06 N 92.8, lane 14 and more; e07 W slot |
| 300 Babcock | four-storey part as 120 Ashford; wings -0.2, 4.1 | S 38.0 (13), **footway overlaps by 1.1**; E 30.0 (11) + 31.9 wing, road 4.2 to 5.5; W wing S 23.3 (8), 5.5; W 63.3, lane 5.7 |
| Babcock Tower | podium -0.2, 4.74, 7.7; tower from 4.34 every 3.59 to 76.1 | N 97.1 (33), 1.6 to 2.2; E 23.5 (8), 0.2; S 90.7 (31), lane overlaps by 1.2; W 30.3, 5 to 19 |
| 1027-1033 | -0.2, 4.52, 7.98, 11.44, 14.9 | S 31.4 (11 x 2.88), 1.2 to 1.5; N 31.2, lane 1.0; W 51.9 above a neighbour's roof |
| 1019-1023 | -0.2, 4.09, 7.35, 10.62, 13.88, 17.14, 20.4 | S 18.8 (7 x 2.77), 1.0; E 52.0 (18), 0.2 to 0.3; N 18.9, lane 0.9 |
| 1001 | -0.2, 4.59, 7.95, 11.3 | S 18.6 (7 x 2.78), 0.9; W 52.5 (18), **footway overlaps by 0.8**; N 18.9, lane 0.5; E slot 3.1 m |
| 240 Babcock | -0.2, 4.52, 7.98, 11.44, 14.9 | E 9.2 (3), footway overlaps by 0.2 to 0.4; S 17.5, 2 to 16; N 17.6 |

Painted panes at 3bb485e (read them again from `M.WINDOWS` or with `kit.painted()`; the surface branch may move them). Width x height, sill above the floor line:
brick ground 1.22 x 2.36, +1.33 (bay 2.9), upper 1.04 x 1.78, +0.81; buff ground 1.22 x 2.32, +1.00 (bay 3.0), upper 1.22 x 1.82, +0.78; shop band 2 x 2.10 x 3.21, +0.51 (bay 4.4); Packard upper 3.30 x 1.86, +0.93; 1065 display 6.12 x 2.66, +0.96 (bay 8.0). The concrete and metal bands (Case, Track) register no rectangle: their openings are paint only and `painted()` gives you none.
**Doors on piers.** Clear pier between two ground panes: brick 1.68 m, buff 1.78 m. A single door in its frame (1.01 m) fits on a pier centre, u = k x bay. A double door (1.93 m) does not: put the entrance in a glazed box that covers one whole painted bay and stands at least 0.30 out, so that no pane is half covered and the night quad (0.12 out) stays inside it.

### What is published (new against refs/survey)
1. **Filed sizes**, BU Institutional Master Plan 2013 (bu.edu/community/files/2012/09/BU-IMP-1-17-13.pdf), repeated in the 2023 filing. READ.

| building | year | floors filed | height filed | game now |
|---|---|---|---|---|
| Claflin, 273 Babcock | 1963 | B+13 | 125 ft (38.1 m) | 38.1 m, 12 storeys |
| Sleeper 275, Rich 277 | 1963, 1964 | B+13 | 136 ft (41.5 m) | 41.5 m, 12 storeys |
| 1019 Comm Ave | 1989 | B+6 | 70 ft (21.3 m) | 21.3 m |
| Case, 285 Babcock | 1972 | B+5 | 68 ft (20.7 m) | **15.8 m** |
| 300 Babcock | 1926 | B+3 | 42 ft (12.8 m) | **15.8 m**, 4 storeys |
| 120 Ashford | 1958 | M+2 | 30 ft (9.1 m) | **15.8 m**, 4 storeys |
| Track, 100 Ashford | 2002 | 2 | 30 ft (9.1 m) | **12.2 m**, 3 storeys |
| 32 Harry Agganis Way with Nickerson Field | 1915 | 3+P | not filed | office eave 8.6, stand 10.4 |

2. **Ticket office.** "Spanish Colonial"; offices above, ticket arches walled in 1978 (bu.edu/preservation, Braves Field Afterlife). "Handsome stucco ticket office" (sabr.org, Braves Field). "Twin-peaked roof of the gatehouse" (caption, bu.edu/bostonia/web/braves-field-2). All READ.
3. **Field wall.** "Surrounded by a 10-foot concrete wall" (SABR); "pointed capstones along the perimeter wall of Nickerson Field" survive (staradvertiser.com, seen as a search excerpt only); part along Harry Agganis Way replaced in wrought iron, 2008 (Wikipedia, Braves Field). READ.
4. **1065.** Art Deco centre by Harold Field Kellogg, 1929 (bu.edu/today/2011/a-trip-down-automobile-row); restored and enlarged for a supermarket in 1995 (SAH Archipedia, search excerpt). READ.
5. **Packard.** Reinforced concrete frame and steel sash, built in stages 1909 to 1930 (bahistory.org/PackCornHist.html). Fluted columns, hanging lamps and the barrel-vaulted skylight were INSIDE the showroom (BU Today 2011). READ.
6. **1001 Comm Ave.** 1919 showroom, three storeys, at the corner of Babcock Street (ehiestand.com/essays-ellis; bu.edu/articles/2011/remembering-the-rim-man). The map gives this footprint no name; its place (next to 989, across Babcock Street from 1019) and its school tag settle it. READ for the facts, a firm ESTIMATE for the match.
7. **300 Babcock, Case.** New canopies and vestibules, entry at sidewalk level (bu.edu/cpo/?p=17867). 300 Babcock's facade and roof were repaired in 2012 (BU Summer Projects 2012). READ.
8. **120 Ashford** holds mail services, facilities, storage and distribution (BU IMP 2013, Site B). READ; this is the ground for loading doors.
9. Nothing useful was found on 240 Babcock, on the look of the dormitories, the Track hall, Case or Babcock Tower.

---

## 2. Work list, in the order a walking player notices

Close-tier triangles unless a line says otherwise. Costs use the kit's measured prices (hung window 84 / 50 / 28 at effort 2 / 1 / 0, fixed 52 / 22 / 18, steel 88 / 34 / 16, single door 134, double glazed door 270, storefront 84, downspout about 45, wall pack 22). Kit part names are those of the kit branch; check them after the merge.

> The Packard Building was rebuilt since (`tools/closeup/west_front.py`, `refs/survey/west-front.md`): what W1 and W18 to W21
> say about its colours, piers and windows no longer holds.

### W1. Packard Building: make the shopfronts shopfronts: 5,300
Where: shop storey (y -0.2 to 4.47) of the three Comm Ave walls (6 bays each: 28.1, 27.6, 25.6 m) and the west wall (23 bays, 101.8 m). Today there is no frame, bulkhead or shop door on any of the 41 bays: `lmb_windows` skips this storey because its band `B_SHOP` is a curtain band.
Model, in each bay between the cream piers (clear width about 3.7 to 4.0 m; painted panes are 2 x 2.10 m wide, y 0.31 to 3.52):
- base panel (bulkhead) 0.30 high under the glass, granite or dark metal, 0.06 proud;
- storefront frame `kit_bronze` (0.05 bars): the middle mullion on the painted one (u 2.15 to 2.30 of 4.4), a transom bar at y 2.45, jambs against the piers. **Stand all bars 0.14 to 0.16 proud** (`storefront(..., proud=0.15)`): the night quad stands at 0.12 and swallows anything lower (defect D8);
- a blank sign band 0.45 high at y 3.60 to 4.05, 3.2 m wide, 0.08 thick, three or four different quiet colours by hash, never lettered;
- a shop door in one bay of two on Comm Ave (8 doors): aluminium leaf 0.91 x 2.13 drawn as stiles 0.05, rails and push bar over the painted pane, no filled leaf, pull at 1.0, closer, threshold. The west wall gets none beyond the two bays nearest Comm Ave.
Sizes ESTIMATE; small shops at the street with condominiums above: READ (WBUR 2019).

### W2. 1065 Comm Ave: a real Art Deco entrance: 1,500
**Superseded:** built whole in `tools/closeup/avenue_west.py`, see `refs/survey/avenue-west-as-built.md`.
Where: `landmark_west_end_1065`, the centre of wall e04 (31.8 m; uc = 15.9; opening u 13.7 to 18.1, y 0 to 5.4; glass plane at o 0.15, wall front at o 0.5).
Today: one 4.4 x 5.4 m glass sheet with seven bars and no door in it. Model: two pairs of glazed doors (each pair 1.83 x 2.13, `kit_bronze`, push bars, pulls, closers, kick rail) in the lower tier under the bar at y 2.6; a deeper transom beam 0.20 high over them; slim bars in the two tiers above; a threshold plate 4.2 x 0.25; a glow under the beam at night.
Relief: the 30 flat strips called flutes become rounded flutes (5 a pilaster, 0.07 wide, 4 facets, y 0.5 to 8.8) on the four pilasters at uc -4.35, -2.75, +2.75, +4.35; a 0.03 bevel round each step of the stepped panel (y 6.0 to 8.5) and along the stepped top (9.0, 9.9, 10.8); a moulded cap on each pilaster.
READ: "1929 Art Deco design by Harold Field Kellogg on the center of the facade" (BU Today 2011). NOT RESOLVED: every ornament. Keep the present abstract steps, add no figure, sunburst, eagle or car.

### W3. 1065 Comm Ave: the eight showroom bays: 1,500
**Superseded:** built whole in `tools/closeup/avenue_west.py`, see `refs/survey/avenue-west-as-built.md`.
Where: walls e02 (35.8 m) and e04 (31.8 m), 4 bays each. The painted display window in an 8.0 m bay is 6.1 wide, y 0.75 to 3.4, with a small-paned transom above.
Model: bars on the painted mullions (3) and the transom line, 0.05 wide, 0.14 to 0.16 proud; sloped sill 0.10 x 0.12; base mould on the cream plinth; a cap and base profile on each pier; one blank sign band per wall, 0.6 high, y 4.9 to 5.5, 60 percent of the wall long; two automatic-door-size leaves are NOT needed here (the entrance is W2). Sizes ESTIMATE.

### W4. 1001 Comm Ave (way/29637604): a car showroom at the corner, with a door on the street: 3,000 (plus about 60 on `mesh`)
Where: S wall 18.6 m (7 bays of 2.78) and the first two bays of the W wall (Babcock Street), ground storey y -0.2 to 4.59.
Today: a brick house front, and **the building's only door is on the back lane** (N wall, -71.120916, 42.352458). Model:
- 1,000: showroom glazing. The panes are painted 1.22 x 2.4 m brick windows, so the wide glass needs `B_SHOP` or `B_ORD_SHOW` on those 9 bays: see "For the lead" L3. Then frames and transom as W1, stone base 0.45, a blank fascia 0.6 high at y 3.75. If the band stays, give the painted windows black steel sash and leave it honest;
- 750: the other 16 ground windows on Babcock Street: `steel_sash`, sloped sill, soldier head. The footway runs 0.8 m INTO this wall: nothing more than 0.10 proud below 2.2 m;
- 650: storey 1, 25 windows on S and W, effort 1;
- 600: a street door on the S wall (pair, 1.83 x 2.13, transom, plain canopy 0.9 deep at 2.9 m, lamp), a grey steel door on the lane, downspouts at the two rear corners, two wall lamps, a meter, coping joints.
READ: "Built in 1919, the building was designed as one of the glamorous new automotive showrooms", three storeys, "great glass windows", "on the corner of Comm Ave and Babcock Street" (ehiestand.com/essays-ellis); owner a school foundation (BU IMP 2013, Site G). The roof sign is gone: do not build it.

### W5. 1027-1033 Comm Ave: shops on the ground floor: 3,000 (plus about 40 on `mesh`)
**Superseded:** built whole in `tools/closeup/avenue_west.py`, see `refs/survey/avenue-west-as-built.md`.
Where: S wall 31.4 m, 11 bays of 2.88. Today 11 domestic windows and a dark door that lands on the middle one, its canopy hanging over both neighbours.
- 1,400: four shopfronts (bays 0-1, 2-3, 7-8, 9-10) with frames, base panel, blank fascia, two short plain awnings; the residential door in bay 5 as a narrow recessed-looking case: door 0.91 x 2.13, side light, transom, intercom, number plate. Same band question as W4 (L3);
- 700: 33 windows above on S: hung sash effort 1 on storey 1, effort 0 on 2 and 3;
- 550: rear wall (31.2 m) on the lane 1.0 m off, and the west wall south of the gap: two steel doors, sills, vents;
- 350: downspouts (rear corners), gas meters in a row of four at the rear, dryer vents, coping joints.
READ: the site is "Residential/Commercial/Retail" with BU student housing (BU IMPNF 2023, Site C). Which bay has what: NOT RESOLVED.

### W6. 1019-1023 Comm Ave: a 1989 residence hall entrance: 3,300 (plus about 60 on `mesh`)
Where: S wall 18.8 m, 7 bays of 2.77; the door now lands on the middle window (u 9.7).
- 900: a glazed vestibule on `mesh`, one bay wide (2.77) x 2.9 high x 0.30 deep over bay 3, covering that whole painted pane: double doors, side lights, transom, flat metal canopy 1.0 deep at 3.0 m, two recessed lights and intercom, number plate "1019";
- 1,400: ground windows, 6 on S and 18 on Babcock Street (footway touches the wall: 0.10 proud at most below 2.2 m): aluminium hung sash, brick rowlock sill, soldier head in place of the stone keystone lintel (1989: ESTIMATE);
- 600: storey 1, same, effort 1;
- 400: sprinkler connection, hose bib, louvre bank 1.2 x 0.6 at the rear, steel exit door on the lane, wall lamps, coping joints.
READ: 1989, basement + 6, 70 ft (BU IMP 2013); 274 beds. Facade: NOT RESOLVED.

### W7. Rich, Sleeper, Claflin: 1960s entrances: 2,380 (plus about 240 on `mesh`)
Where the generic doors stand: Rich W wall (Babcock Street, u 24.3 of 48.6, on the pier between bays 7 and 8), Sleeper NW wall (u 11.35 of 22.7), Claflin S wall on the lane (u 23.8 of 47.6). Each surround is 2.6 m wide on a 1.8 m pier, so it cuts two windows.
Model, on `mesh`: a glazed box one bay wide, set over ONE bay (Rich bay 8, Sleeper bay 4, Claflin bay 8), 3.0 x 2.9 x 1.0 deep (Rich and Sleeper have 2.2 to 4 m to the footway; Claflin 0.30 deep: the lane is 1.4 m off). `kit_alum` frame, slab canopy 0.18 thick, 0.8 beyond the box, at 3.0 m. On close: double doors, push bars, pulls, closers, side lights, transom, mat edge, four soffit lights, intercom, number plates "277", "275", "273".
900 (Rich) + 780 (Sleeper) + 700 (Claflin). ESTIMATE;

### W8. Rich, Sleeper, Claflin: undress the 1890s, ground floor: 4,580
Today: keystone-height stone lintels, box sills, granite base and string course on 1963-64 slabs.
Take out of `mesh.detail` the lintels, sills and string course (`blk_slab`: 1,382 + 1,688 + 1,288 triangles) and put back on detail one flat concrete floor band 0.25 high, 0.03 proud at every floor line (12 lines x 4 walls x 2 to 4 triangles, under 400 a building), plus a thin flat sill under the windows of the lowest four storeys of the street wall. That alone makes them read as slabs from Nickerson Field, and frees about 2,500 detail triangles.
On close, ground storey (painted pane 1.22 x 2.32, sill at 0.80): `fixed` aluminium frame 0.05, one horizontal bar at a third, a hopper sash below it, flat sill 0.05 x 0.05, no head stone. Rich 16 W + 8 S full effort, 16 E + 8 N effort 1 (1,750); Sleeper 8 NW + 15 SW full, 15 NE effort 1 (1,470); Claflin 16 S full, 16 N + 8 E effort 1 (1,360).
Type and period ESTIMATE, look NOT RESOLVED.

### W9. Rich, Sleeper, Claflin: storeys 1 and 2: 2,350
Same window at effort 1 on storey 1 and effort 0 on storey 2 (pane 1.22 x 1.82; Claflin 1.67), walls W, S, E of Rich, NW, SW, NE of Sleeper, S, N, E of Claflin. 1,050 + 700 + 600. Above storey 2 the paint and the floor bands are enough.

### W10. Rich, Sleeper, Claflin: window units and a stair strip: 1,250
Window air conditioners (`ac_unit`, 0.62 x 0.40, 0.28 out) in about one pane of ten, storeys 1 to 8, by hash, never two in a row and never below 2.5 m: 18 + 15 + 12 units at effort 1 (24 triangles). One stair strip per slab: the end-wall middle pair of bays gets a grey spandrel panel 1.3 x 0.9 between the windows of each storey, so that the column of windows joins into one tall strip (12 panels a slab). Generic, ESTIMATE; where the stairs really are: NOT RESOLVED.

### W11. Rich, Sleeper, Claflin: services: 2,040
Per slab (about 680): two grey steel doors 0.91 x 2.13 with lamp and lever on the pier centres of the back and side walls (buff piers are 1.78 m clear, so a 1.01 m frame fits), a louvre bank 2.4 x 0.8 at y 2.6 on the short end, sprinkler connection and bell beside the entrance, hose bib, gas meter and regulator at the rear, four wall packs at 3.6 m, metal coping with joints. No downspouts (flat roofs with inside drains, ESTIMATE).

### W12. Dining link of Sleeper and Claflin (way/813732837): 2,600 (plus about 60 on `mesh`)
Where: the curved south side (facets e34 to e52, 1.2 to 2.5 m each, about 45 m along) on the lane, y -0.2 to 4.1.
Today: red brick with keystone windows, a 0.55 m stone cornice and a panelled house door. The brick is one table line in the generator, outside this area: ask for L2 first.
Model: a plain concrete fascia 0.45 high instead of the cornice; at each facet joint a mullion post 0.06 x 0.10 full height; aluminium frames round the painted panes; in the 5.8 m straight piece (e52) a glazed box over one of its two bays, 2.87 wide x 2.8 high x 0.30 deep, with a pair of doors and a flat canopy 0.8 deep (the lane edge is 0.8 to 1.3 m away); on the side toward Claflin, a steel kitchen door, a wall louvre 1.2 x 0.6 and two mushroom fans on the roof.
READ: the dining room is on Sleeper's ground floor. The rest ESTIMATE.

### W13. Ticket office (BU Police): the entrance: 1,150 (plus about 20 on `mesh`)
Where: `west_end_ticket_side`, E wall, bay 6 of 12 (bay 3.70; centre u 24.05 from the south end; arch half width 1.4, springing 2.5, frame 0.25 in front of the infill).
Today: a 1.9 m dark slab with two raised patches; no frame, handle or lamp, black at night, and the step is buried (D5).
Model: a frame 0.10 round a pair of leaves 0.95 x 2.35, each with three panels, the top one glazed; 3 hinges a leaf, lever and lock plate, kick plates 0.25, closer; threshold; transom beam 0.16 with a small moulding at the springing; fanlight bars (`fanlight`, 5 rays) in the arch; one granite step 2.6 x 0.45 x 0.15 on `mesh`, top at 0.15, with the door sill raised to match (or no step at all); two iron lanterns at y 2.75 on the piers beside the arch with `glow`; number plate "32"; intercom at 1.35. No crest, star, agency word or shield; the blue lamp of a police station is NOT RESOLVED, so keep the lamps warm white.
READ: Spanish Colonial, offices above, ticket arches walled in 1978. Which arch holds the door: ESTIMATE.

### W14. Ticket office: arches that are round, and infill that looks filled in: 4,050
30 arches (12 E, 12 W, 3 N, 3 S).
- 3,000: a moulded ring over each arch: 20 facets on E, 16 elsewhere, 0.16 wide, 0.05 proud, inside radius 1.37. The 8-sided hole of the main mesh has its corners at 1.40 and its flats at 1.373 from the centre, so the ring hides every corner and the main mesh need not change. Return the ring 0.05 into the arch. Moulded impost blocks (0.22 x 0.18, cap 0.05) in place of the grey boxes. The old 8-sided rings and boxes leave `mesh.detail`, except a plain 8-sided ring at 0.03 proud (16 triangles each). 148 triangles an arch on E (outer edge, front, inner return, imposts), 84 on N and S (no outer edge), 60 on W (front and imposts);
- 1,050: on the 29 walled arches, a joint line 0.012 wide 0.05 inside the arch edge, one horizontal joint at the springing, a coved base 0.25 high, and on E three small louvred vents 0.4 x 0.3 at y 0.6.
Colour: cream stucco, one shade darker for the infill, not the grey-green it is now in shade: use own `PLAIN` colours (see D9). READ: arches walled in. NOT RESOLVED: whether windows or doors sit in the infill, so add none.

### W15. Ticket office: upper windows, eaves, pipes: 5,750 (plus about 10 on `mesh`)
- 1,350: 30 casements (1.3 x 1.8, y 5.8 to 7.6, glass 0.20 back): leaf stiles 0.045, meeting stiles, three-light leaves, sill with slope and drip 0.08 x 0.06, head trim. All bars must end at least 0.05 in front of the lit pane, which stands at o -0.17 (D6);
- 3,000: clay barrel tiles at the eaves on E, N and S (74 m at 0.25 centres, about 300): half round, 0.16 wide, 0.35 up the slope, 5 facets, open end facing out, colour `chimney` clay; a plain clay strip on W;
- 1,400: copper-brown half round gutter 0.13 on E and W, six downspouts 0.08 on the corners and at the third points, running down between arches; base course 0.30 x 0.05; a dark band of splash stain is the shader's work, not geometry; at the rear (W): two wall packs, conduit, meter cabinet 0.8 x 1.2, hose bib, a louvre 0.9 x 0.6, a bell.
Clay tile ESTIMATE (no text confirms it). Roof form: see section 5.

### W16. 1065 Comm Ave: the blank north and east walls: 2,500 (plus about 40 on `mesh`)
**Superseded:** built whole in `tools/closeup/avenue_west.py`, see `refs/survey/avenue-west-as-built.md`.
Where: N 67.6 m (sidewalk 0.9 to 2.9 m off) and E 91.7 m (Alcorn Street; the mapped sidewalk overlaps this wall by 0.2 to 1.1 m, so **nothing more than 0.10 proud below 2.2 m on E**).
Today: flat `wall_buff`, 0 to 7.8 m, no joint, door or pipe. The coming surface shader gives `wall_buff` real brick; the rest is geometry:
- shallow brick piers 0.6 wide, 0.08 proud every 7.5 m, y 0.35 to 6.6 (9 on N, 12 on E), a base course 0.35, a brick ledge at 6.6;
- N: two loading doors, 3.0 x 3.3 roll-up with hood box, side guides, two dock bumpers and a wall lamp each (between piers 2-3 and 4-5 from the east end); one steel door 0.91 x 2.13;
- E: three grey steel doors with levers and lamps at about 20, 45 and 75 m from Comm Ave; two louvres 1.2 x 0.8 at y 3.2; gas meter at the north end; sprinkler connection near Comm Ave; electrical cabinet; conduit run;
- four downspouts a wall on pier edges with leaders through the parapet.
A grocery needs such doors, their places are ESTIMATE. No windows: whether some are bricked up is NOT RESOLVED.

### W17. 1065 Comm Ave: alley side and top: 1,200
**Superseded:** built whole in `tools/closeup/avenue_west.py`, see `refs/survey/avenue-west-as-built.md`.
W wall 87.2 m, on the 3.9 m alley with the Packard Building (mapped path 0.2 to 0.7 m off): two steel doors, four louvres or vent hoods above 2.4 m, four downspouts, four wall packs (the alley is black at night), pipes: 850. Coping joints every 1.5 m, flashing, scuppers: 350. All ESTIMATE.

### W18. Packard Building: piers: 2,900
45 cream piers on S and W (0.70 wide, 0.28 proud, y -0.2 to 4.42). On close: rounded flutes (3, 0.09 wide) in place of the flat dark strips; a base of plinth 0.18 and torus 0.08; a neck bead at 3.95 and a two-step cap. The present 810 flute and 360 base triangles leave `mesh.detail`.
**Honesty note:** the published "fluted columns" stood INSIDE the showroom with the hanging lamps and the vaulted skylight (BU Today 2011, READ). Fluted piers outside are ESTIMATE; keep them, but fix the docstring of `landmark_west_end_packard`, which says otherwise.

### W19. Packard Building: steel windows: 2,600
Painted sash 3.30 x 1.86, sill 0.93 above each floor. Storey 1 on S, W, N (59 windows): steel sash with a centre pivoting vent outlined 0.03, 0.022 bars, `kit_black`, 34 triangles each. Storey 2 on S and W (41): vent outline only, 16 each. Brick rowlock sills on N.
READ: "a reinforced concrete frame and steel sash" (bahistory.org), Albert Kahn. Colour of brick and trim NOT RESOLVED.

### W20. Packard Building: north and alley ground storey: 1,900
N wall 79.6 m (18 bays, sidewalk 1.0 m) and E wall 92.3 m (21 bays, alley path 0.1 to 0.7 m): both are painted as shop windows from end to end with nothing round them. Add base panel, frame and sash bars (N effort 1, E effort 0); on N two roll-up doors 3.0 x 3.0 and two steel doors; on E one steel door and three wall packs. ESTIMATE. Better: a plainer band on these two walls (`landmark_west_end_packard` sets one band for all walls).

### W21. Packard Building: condominium door, top, services: 1,600 (plus about 20 on `mesh`)
700: the residents' entrance in bay 3 of the east Comm Ave wall (e00, u 16.4): frame 1.9 x 2.7 with a pair of leaves, bars 0.15 proud, side intercom, number plate "1079", two lanterns, a moulded hood on the present cream slab.
900: six downspouts on W, N, E; coping joints; sprinkler connection; wall packs 8 on N and E; four vents; a. Blank cartouches only if a photo shows where: "still has the Packard Motor Car ornamentation" is READ (WBUR 2019), its place and form NOT RESOLVED, and the name never appears.

### W22. Case Center: vestibule and canopy: 1,200 (plus about 160 on `mesh`)
Where: W wall on Babcock Street, 78.6 m, 28 bays of 2.83; generic door at u 39.6 on the pier between bays 13 and 14. The footway is only 0.5 to 1.0 m off.
Replace it on `mesh` by a glazed vestibule two bays wide (5.66 x 3.2, 0.40 deep) with a flat canopy 7.5 x 0.25 at 3.3 m, 1.2 deep; on close two double doors, three fixed lights, transom, mullion caps, six soffit lights, number plate "285".
READ (BU Campus Planning, cpo/?p=17867): the 2020 work replaced the vestibule, added "an overhead canopy", moved the entrance to the existing sidewalk "with a divided stair" and an accessible path. The text does not say that the stair is outside, and there is no room on the sidewalk: build none.

### W23. Case Center: walls, doors, services: 3,400
900: caps on the painted ground-storey glazing of the W wall (28 bays; mullions 0.05 x 0.08, sill). 900: a roll-up door 3.6 x 3.6 for the ice machine and two pairs of steel doors on the north walls (e06, e10), two steel doors on W; bumpers, lamps (an arena on the ground floor is READ, door places ESTIMATE). 900: concrete-framed windows of storeys 1 and 2 on W, frames and sills only, effort 0. 700: panel joints at each floor, coping, louvre banks on N, four downspouts, wall packs. The field side (e03, 82 m) has no path within 60 m: paint is enough. Facade material NOT RESOLVED.

### W24. 300 Babcock Street: entry, steel windows, loading: 4,500 (plus about 80 on `mesh`)
1926 car-row block, basement + 3 (READ), facing the Case Center.
- 850: entry on the E wall (e02, 30.0 m, 11 bays; the door lands on window 5): canopy 3.0 x 1.2 at 3.0 m on two rods, glazed vestibule 0.4 deep, on-grade threshold (canopy, vestibule and on-grade entry READ, cpo/?p=17867), number plate "300";
- 2,000: ground windows, 13 on S and 22 on E, `steel_sash` with one vent, brick rowlock sill, no keystones. **The S footway runs 1.1 m into the wall: 0.10 proud at most**;
- 500: storey 1, effort 0;
- 650: one-storey wings: roll-up door 3.0 x 3.0 and steel door on the W wing's yard side, flat metal coping instead of the stone cornice;
- 500: downspouts at corners, louvres, gas meter, wall packs.

### W25. Babcock Tower: lobby door, garage, base: 4,200 (plus about 120 on `mesh`)
Podium 97 x 30 m, two storeys, red brick with keystone lintels under a 1974 tower (year is a listing, weak READ).
- 900: lobby entrance on the short return that faces south beside Babcock Street (e00, 6.4 m, 2 bays, -71.121254, 42.352620; footway 1.2 to 6.3 m off, so there is room): a glazed box one bay wide, 0.8 deep, on `mesh`, with a flat canopy at 3.0 m; pair of doors, side lights, intercom panel with 24 buttons, number plate "270", two lights. Today the podium door is on the S lane and a second door is buried inside the podium (D7);
- 700: N wall (Gardner Street): one garage door 5.0 x 2.6, slatted, with frame and warning lamp, and six louvre panels 1.8 x 0.9 in place of window dressing (garage parking: listing, weak READ; place ESTIMATE);
- 1,300: podium ground windows, 32 N and 8 E: plain aluminium frame, flat sill, effort 1;
- 500: wall sleeves for air conditioners (0.65 x 0.42 grilles) under tower windows, storeys 2 to 5, E and S;
- 800: gas meters, sprinkler connection, wall packs, coping, downspouts on the S lane (0.10 proud: the lane overlaps the wall by 1.2 m).
Balconies are listed as a feature in one advertisement only: NOT RESOLVED, build none.

### W26. Track and Tennis Center: a metal building, not a glass one: 3,800 (plus about 60 on `mesh`)
106 x 72 m shed. Only the S wall (106 m; footway 1.6 m off at its east end, 13 m at the west) and the S end of the W wall are near a path.
- first ask for L1: the band paints a glass ribbon in every storey right round;
- 900: entrance on S: a glazed box 6.0 x 3.0 x 0.4 with two double doors, metal canopy, number plate "100", lamps; the generic door stands on a ribbon window at u 53.3;
- 850: four grey steel exit doors along S and W with a lamp each, one insulated sectional door 3.6 x 3.6 near the west end of S;
- 1,050: relief. The surface shader already draws ribs at 0.24 m on `wall_metal`, so do not model them all: a panel lap every 0.96 m on S up to 4.6 m (0.03 x 0.03), a base trim 0.15 with foam-closer shadow, corner trims 0.20, eave trim 0.25, jamb trims round every door;
- 1,000: eave gutter, 8 downspouts on S with kick-outs, six wall louvres 1.5 x 1.2 at y 7 (READ: "first-rate ventilation system"), eight wall packs, gas regulator, cabinet, four big rooftop units on `mesh` only if triangles allow.
Outside look NOT RESOLVED.

### W27. 120 Ashford Street: a 1958 service building: 2,900
READ: 1958, mezzanine + 2 floors, 30 ft (9.1 m), used for university mail, facilities, storage, distribution (BU IMP 2013, Table and Site B). The game has a four-storey 15.8 m brick block with keystone windows and a stone cornice (L4).
- 800: four roll-up doors 3.0 x 3.3 with bumpers, hoods and lamps: two on E (lane 4.5 m), two on N (lane 14 m);
- 550: four steel doors;
- 900: ground windows on the S wall by the sidewalk (e08, 45.5 m, 16 bays, 4.9 m off) as steel sash with vents, effort 1 on the set-back S pieces;
- 650: base, downspouts, lamps, louvres, gas meter, plain metal coping, number plate "120".

### W28. Nickerson Field fence and wall: 5,000
- 4,200: fence pickets (91.7 m on the Harry Agganis Way side, 0.13 m apart, about 695): move all from detail to close (section 3) and draw them two-sided flat plus tip, 6 triangles each instead of 12; leave on detail one picket in two as a 0.02 flat strip (about 1,400). Posts and rails stay on `mesh`. READ: wrought iron, 2008;
- 800: the concrete wall: height 3.6 becomes 3.05 (READ: "a 10-foot concrete wall", SABR) and the flat coping becomes a peaked capstone 0.55 wide, 0.12 + 0.12 high (READ: "pointed capstones along the perimeter wall", newspaper excerpt), both on `mesh` for the same triangles; on close, capstone joints every 1.2 m and form lines. No mapped path comes within 12 m of the wall, so no more than this.

### W29. Right-field stand: back entrances: 900
`west_end_grandstand`, not in the area list but built by this function. The back-wall portals are flat dark sheets 3.0 x 2.8, 0.03 proud: give each a frame, a pair of steel mesh gates, a lintel and a lamp. The seats and the press box are far from any path.

### W30. 240 Babcock Street: 700
17.5 x 9.2 m, four storeys, E end on the sidewalk (footway overlaps the wall by 0.2 to 0.4 m: 0.10 proud at most below 2.2 m). The door lands on the middle window of three. Door 0.91 x 2.13 with transom, lamp, intercom, number plate "240" on the pier north of the middle bay; the other ground and first-floor windows on E at full effort, S and N at effort 1; one downspout, one gas meter on S. NOT RESOLVED beyond the address.

### W31. Reserve for the review rounds: 1,950
Hold back; spend on what the reviewers score 0 or 1.

### Sum

| building | items | close triangles |
|---|---|---|
| Packard Building | W1, W18, W19, W20, W21 | 14,300 |
| 1065 Comm Ave | W2, W3, W16, W17 | 6,700 |
| 1001 Comm Ave | W4 | 3,000 |
| 1027-1033 Comm Ave | W5 | 3,000 |
| 1019-1023 Comm Ave | W6 | 3,300 |
| Rich 5,000, Sleeper 4,000, Claflin 3,600 | W7, W8, W9, W10, W11 | 12,600 |
| Dining link | W12 | 2,600 |
| Ticket office (BU Police) | W13, W14, W15 | 10,950 |
| Case Center | W22, W23 | 4,600 |
| 300 Babcock | W24 | 4,500 |
| Babcock Tower | W25 | 4,200 |
| Track and Tennis | W26 | 3,800 |
| 120 Ashford | W27 | 2,900 |
| Field fence, wall, stand (same function as the ticket office) | W28, W29 | 5,900 |
| 240 Babcock | W30 | 700 |
| Reserve | W31 | 1,950 |
| **total** | | **85,000** |

If triangles run short, cut in this order: W9, the W third of W14, W19 storey 2, W29, the eaves tiles on N and S.

### For the lead (lines outside this area)
- **L1.** Track hall: the metal band `B_METAL` paints a glass ribbon in every storey. Use only its rib rows on `way/29930171` (precedent: `WARREN_METAL_ROWS = (36, 63)` with `warren_v`, about line 6560), with at most one ribbon at the top storey.
- **L2.** `way/813732837` (dining link) comes out as red brick because nothing sets its style: give it `buff` or `modern` in `STYLE_BY_ID` (line 3224).
- **L3.** Showroom or shop band on the ground storey of the S walls of `way/29637604` (plus two bays W) and `way/29588471`: `ORD_TYPE_BY_ID` "auto" does this for the neighbours 949 to 989 already.
- **L4.** Heights: 120 Ashford 9.1 m and Track 9.1 m filed, against 15.8 and 12.2 drawn; Case 20.7 against 15.8; 300 Babcock 12.8 against 15.8. If they change, the storey lines above change with them: decide before the builder starts.
- **L5.** `add_door` always takes the wall's middle: it should snap to a pier or a whole bay, and `blk_facade` should skip sills and lintels inside the doorway. This hits every generic building on campus.
- **L6.** Surface shader names (branch in progress, `src/building-surface.js`): see D9.

---

## 3. Existing small pieces to move from `mesh.detail` to `mesh.close`

| function | what | triangles on detail now | leave on detail |
|---|---|---|---|
| `west_end_fence` | pickets with tips, about 695 at 12, and post caps | 8,520 | every second picket as a flat strip, about 1,400 |
| `west_end_ticket_side` | archivolts, imposts, upper casement bars and sills, door patches | 2,528 | plain 8-sided rings and sills, casement cross bars: about 1,300 |
| `landmark_west_end_braves` | rafter tails, 0.12 x 0.18 every 0.9 m | about 1,040 | all (they read from the street), or half on W |
| `west_end_hip_roof` | tile ribs, 0.07 high | 1,040 | all: they are the only texture on the roof at 100 m |
| `west_end_wall_run` | pier caps, mid-height band | 358 | none |
| `west_end_grandstand` | bench rows, press-box bars, portal frames | 616 | all but the portal frames |
| `landmark_west_end_packard` | pier flutes 810, pier base blocks 360 | 1,170 | none |
| `lmb_windows` for Packard | window frames: street and side walls 7,520, **courtyard walls 2,256** | 9,776 | delete the courtyard frames (nobody can get there; they are not to move either) |
| `landmark_west_end_packard` | skylight ribs in the courtyard | about 330 | delete most |
| `landmark_west_end_1065` | flute strips, incised lines | about 110 | none |
| `blk_slab` (generic) | lintels, sills, string courses, base strips | dorms 4,358, Babcock Tower 3,446, 300 Babcock 2,466, 120 Ashford 1,810, 1019 958, 1001 900, 1027 866, dining 414, 240 334 | the sill of each window on street fronts; stone lintels go altogether on the dorms, dining link, tower podium, 120 Ashford (see W8, W12, W25, W27) |

Freed on detail: about 7,100 (fence) + 2,600 (Packard courtyard) + 1,170 (piers) + about 2,500 (dorm stone) + the tower storeys buried in the podium (D7). That pays for every far version (`far=mesh.detail`) and leaves the total well under 43,420.

---

## 4. Defects in what is built now

- **D1. Doors that cut windows.** `add_door` puts a 2.6 m surround at the middle of the front wall. On an even number of bays it covers the edges of two panes (Rich, Sleeper, Claflin, Case, 120 Ashford, the 300 Babcock wing, the dining link), on an odd number it sits on one (300 Babcock E, 1019, 1027, 240 Babcock, Babcock Tower, Track). Neighbouring sill blocks stand inside the doorway and lintel ends hang at its head.
  `view=street&lng=-71.120814&lat=42.353502&yaw=-99.1&eye=1.7&pitch=6` (Rich), `view=street&lng=-71.121689&lat=42.351925&yaw=13.2&eye=1.7&pitch=12` (1027), `view=street&lng=-71.120832&lat=42.354118&yaw=-99.1&eye=1.7&pitch=23.9` (Case)
- **D2. 1001 Comm Ave has its only door on the back lane** (N wall). `view=street&lng=-71.121202&lat=42.351925&yaw=-37.9&eye=1.7&pitch=12` (computed, not photographed)
- **D3. 1065: blank walls** on N, E and W, one flat colour. `view=street&lng=-71.123836&lat=42.353173&yaw=-118.4&eye=1.7&pitch=12`
- **D4. Dining link in the wrong style.** `view=street&lng=-71.120302&lat=42.352356&yaw=-8.1&eye=1.7&pitch=6`
- **D5. Ticket office: the door step is buried.** `w.block(mesh, "stone", ..., -0.2, 0.0, 0.0, 0.8, "fulr")` ends at y 0.0, exactly the ground plane: it never shows and can flicker. `view=street&lng=-71.118498&lat=42.352487&yaw=81.4&eye=1.7&pitch=6`
- **D6. Ticket office at night.** Lit upper windows lose all their bars: bars end at o -0.15, the lit pane stands at -0.17, 0.02 m apart. The entrance is black. `view=street&lng=-71.118390&lat=42.352473&yaw=81.4&eye=1.7&pitch=14&hour=21`
- **D7. Babcock Tower: storeys buried in the podium.** The tower part starts at ground level inside the podium, 3.6 m behind its S wall, so its two lowest storeys, a door, a step and all their sills and lintels are drawn where nobody can see them. Take them out; keep the tower above y 7.93. (Seen in the numbers, not in a picture.)
- **D8. Packard at night: flat orange sheets.** Each lit quad runs from pier to pier at 0.12 out and covers the painted mullion; nothing stands in front of it. `view=street&lng=-71.125090&lat=42.352200&yaw=-50&eye=1.7&pitch=10&hour=21`
- **D9. Material names that the new surface shader will read wrongly.** `sandstone` (the stucco infill of the arches) becomes squared stone blocks; `stone` (field wall and stand, concrete) becomes ashlar; `chimney_brick` and `chimney` (the clay roof and its ridge) become brickwork. Use own `PLAIN` colours: concrete names ending in `_concrete` get cast concrete; for stucco only `kenmore_stucco` is known, so ask the shader's owner for a rule on `stucco` and one for clay tile. (Read in the branch, not seen in a picture.)
- **D10. A thin bright line at the window heads of the ticket office** (y 7.6, left of the fourth window from the left) by day, a dark one at the sills at night. Most likely (ESTIMATE) hairline gaps where the long wall strips meet the short piers without a shared corner. Fix: split the long strips at the same cuts, or one backing wall 0.21 behind. `view=street&lng=-71.118366&lat=42.352473&yaw=81.4&eye=1.7&pitch=24`
- **D11. Sidewalks drawn into walls** (mapped footways overlap the drawn wall): 1065 E by up to 1.1 m, 300 Babcock S 1.1, 1001 W 0.9, 240 Babcock E 0.4; lanes overlap the ticket office S by 1.3 and Babcock Tower S by 1.2. People and bicycles may walk through anything proud there. `view=street&lng=-71.121372&lat=42.353849&yaw=-57.5&eye=1.7&pitch=12` (300 Babcock; computed, not photographed)
- **D12. Claflin: a plain tan strip without brick** on its W wall over the dining roof, next to brick-painted walls. Same camera as D4, top right.
- **D13. Track hall: glass ribbons all round a metal shed**, and the door stands on one. `view=street&lng=-71.123646&lat=42.354112&yaw=-9.6&eye=1.7&pitch=17.4`
- **D14. Wrong storeys**: 120 Ashford and 300 Babcock, see L4. `view=street&lng=-71.122589&lat=42.353984&yaw=18.4&eye=1.7&pitch=12` (120 Ashford; computed, not photographed)
- **D15. Field wall** 3.6 m with a flat coping, against 10 ft and pointed capstones READ. `view=street&lng=-71.119924&lat=42.353004&yaw=66.3&eye=1.7&pitch=4` (computed, not photographed)
- **D16. No entrance lamp is lit** on the ticket office, Rich, 1019, 1027 or the Track hall at 21:00 (sheet n).

---

## 5. What stays unresolved, and what to do instead

| question | generic treatment |
|---|---|
| Ticket office roof: a caption says "twin-peaked", the game has one long hip | Keep the hip until someone finds a clear photo. If the lead wants the text followed now, the cheapest form is a low hip with a small raised pyramid over each end three bays; record it as ESTIMATE |
| What fills the walled-in arches (windows, vents, doors) | Plain stucco with joint lines, no window |
| Which arch is the police entrance; a blue lamp or sign | Bay 6 of the E wall, warm lanterns, number only |
| Clay tile on the ticket office | Keep; ordinary for the style, no text confirms it |
| 1065: the ornament of the Deco centre, whether side walls have bricked-up windows | Abstract steps and flutes; plain piers, no blind windows |
| Packard: brick and trim colours, outside flutes, where the car-company ornament is | Type colours as now, fluted piers kept as ESTIMATE, no ornament |
| Dormitories: window type, air conditioners, stair towers, entrances | Aluminium windows, floor bands, scattered window units, one strip per end wall, glazed box entrance |
| Case: facade material, the "divided stair" | Concrete grid as now, vestibule and canopy only |
| Track hall: cladding colour, doors, vents | Grey-white ribbed metal, ordinary hall doors |
| Babcock Tower: balconies, garage entrance, facade | No balconies, one garage door on Gardner Street |
| 120 Ashford, 240 Babcock, 1027-1033: everything but use and year | Type treatment by year |
| Where the 1915 field wall really runs | Leave the present line |
| Pictures: SAH Archipedia, the Honolulu paper and the archive viewer refused access | Facts from them are search excerpts only, marked above |


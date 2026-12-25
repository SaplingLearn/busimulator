> Survey notes for the building detail pass, area `cummington`, written 22 December 2026 from public sources, the map and the
> code of that day. Line numbers of tools/make_building_models.py have moved since: search for the function names.
> The rulings in docs/plan-realism-pass.md win over these notes. READ: has a source. LOOK: seen in a photo. ESTIMATE: ours.

# Dossier: area "cummington" (12 buildings, close-tier allowance 70,000 triangles)

> 25 December 2026: 640 Commonwealth Avenue and Cummington Mall 24, 30-38, 44 and 48-52 are rebuilt from photographs. For these five
> `refs/survey/com-cummington-as-built.md` holds, not H1, H2, L1, L2, M1 and C1 to C3 below: 24 has no set-back penthouse, 44 is brick
> only to 29.6 m, 30-38, 48 and the Mall side of 640 are painted concrete frames, 24 has one glass bay, 640 has a fire escape.

Code read at commit 3bb485e. Nothing in the repository was changed.
Pictures: (a scratch file, not in the repository) s1 (48, 24), s2 (111, 2, 640), s3 (110-112, Warren Hall, 22-24 Buswell), s4 (Mall both ways, LSEB from the Turnpike, 111 alley, 640 Hinsdale side, Warren Hall court), night (21:00). Each has a `sheet.png`. 30 pictures. 30-38, 44, 64 and 96-100 were judged from the Mall views and the code, not from their own front views. Roofs were not looked at from above.
Confidence words: READ (a published text, a filing or map data says it), ESTIMATE (mine), NOT RESOLVED.
**Every size and position below is an ESTIMATE from ordinary building practice unless it says READ.** Nothing was measured from Google 3D or satellite views. No picture is to be copied.
Camera lines go to `node tools/shoot.cjs <port> <outdir> --sheet 'name=view=street&lng=..&lat=..&yaw=..&eye=1.7&pitch=..' ...` (add `--hour 21` for night).

Four things to know first:

1. **Three buildings have the wrong size.** 30-38 and 48 Cummington stand as 44.6 m towers. They are filed at 3 and 2 storeys, 12.2 and 10.7 m. 44 is 10 m too tall. No close-up work repairs that. It needs lines in the generator, not in the area module (item H1). Ask the lead before you start; the triangle counts below assume it is done.
2. **The sand-coloured fins on LSEB, 30-38 and 44 have no source.** They are another building's front (CILSE, 610 Comm Ave) copied onto these three. The brief says "terracotta or fins as surveyed": `refs/survey` does not survey LSEB at all, and no text I found mentions terracotta or fins on it.
3. Almost no published text describes these fronts. LSEB is the only one with a written description. For the rest use the generic type named in each item and never call it a known feature.
4. The Mall is a 4 m service road with a footway each side. A player walks 1.6 to 2.6 m from the south range and 0 to 3.3 m from 111. Ground floors get most of the triangles.

---

## 1. The twelve buildings

Triangles now, from running the unmodified generator:

| building | mesh | detail | close |
|---|---|---|---|
| 24 LSEB | 1,116 | 228 | 0 |
| 30-38 | 712 | 164 | 0 |
| 44 | 1,112 | 206 | 0 |
| 48 | 221 | 2,276 | 0 |
| 64 | 90 | 1,422 | 0 |
| 96-100 | 76 | 806 | 0 |
| 110-112 | 108 | 1,128 | 0 |
| 2 | 124 | 1,258 | 0 |
| 111 | 121 | 1,796 | 0 |
| 640 Comm Ave | 204 | 2,000 | 0 |
| Warren Hall | 334 | 1,430 | 0 |
| 22-24 Buswell | 294 | 836 | 0 |
| **area** | **4,512** | **13,550 (must not rise)** | **0** |

All twelve go through the generic path: `configure` -> `build_volume` -> `build_walls`, `blk_facade` (`blk_windows`), `build_flat_top`, `add_mech` / `blk_roof`, `add_door` (`blk_doorway`, `blk_canopy`). None is a landmark. All have flat roofs and a 0.9 m parapet.

| id | address | type | has now | what most breaks the illusion up close | items |
|---|---|---|---|---|---|
| `way/697017104` | Life Science and Engineering Building (LSEB), 24 Cummington Mall | 2005 lab building (READ) | 12 levels, 44.6 m, painted glass wall, 47 blank sand fins each street wall, lobby band, 2.6 m wide door pair, canopy | From the footway the fins close into one blank 40 m tan wall; wrong material (it is brick and precast) | H1, H2, L1 to L5, S, D1, D2, D3 |
| `way/697017103` | 30, 36, 38 Cummington Mall | 1917 three-storey block (READ) | the same glass tower with fins, 12 levels, 44.6 m | A tower where a low brick block stands | H1, H2, G, F, E, S, D1, D4 |
| `way/697017102` | 44 Cummington Mall | 1986 seven-storey lab block (READ) | the same glass tower with fins, 44.6 m | Twin of LSEB; no services at all on a lab building | H1, H2, M1, G, F, U, E, S, D1, D3 |
| `way/29825269` | 48 (48-52) Cummington Mall | 1917 two-storey block (READ) | brick, 12 levels, 44.6 m, keystone lintels, door across two windows | A tower where a two-storey block stands | H1, H2, G, F, E, S, D4, D5 |
| `way/221299025` | 64 (64-86) Cummington Mall | 1917 (another list: 1909) two-storey block (READ) | brick, 3 levels, 12.2 m, same stamped window, one house door | 59 m of one repeated bay, wood house door on a lab block | H1, H2, G, F, E, S, D5, D7 |
| `way/221299026` | 96 and 100 Cummington Mall | 1909 two-storey block (READ) | brick, 2 levels, 8.6 m; the only door is on the 15.9 m west end | No door on the 51.5 m Mall front; flat painted windows | H1, H2, G, F, E, S, D7 |
| `way/1189269258` | 110 and 112 Cummington Mall | 1923 four-storey block, once "a stable for carriage horses" (READ) | brick, 4 levels, 15.8 m; faces the end of the Mall (east wall) | It closes the view along the Mall, and its door cuts two windows | H2, G, F, U, E, S, D5 |
| `way/29680831` | 2 Cummington Mall (Blandford Mall corner) | 1905 or 1916 five-storey block (READ) | buff brick picked by a hash, mid-century aluminium windows, 19.4 m | Mapped footway 0.2 to 0.4 m from its east wall: paint seen at arm's length | H1, H2, G, F, U, E, S, D6 |
| `way/29680807` | 111 Cummington Mall, Mathematics and Computer Science | 1909 or 1911 two-storey former warehouse (READ) | brick, 2 levels, 8.6 m, one door in 167 m of Mall front, 58 equal bays on the alley | The longest wall on the Mall is one stamped bay; no way in, no way to load | N1 to N3, G, F, E, S, B, D5, D7, D8 |
| `way/29787983` | College of Communication, 640 Commonwealth Avenue | 1956 three-storey block (READ, filing) | brick, 3 levels, 12.2 m; only door is on the Hinsdale end | Mapped path across the lawn ends at a wall with no door; 97 m of Mall front without a door | C1 to C3, G, F, E, S, D5, D6, D9 |
| `way/1189270380` | Warren Hall, 14 Buswell Street (10-18) | 1924 six-storey U-shaped apartment house, now a dormitory (READ) | brick, 5 levels, 19.4 m, a door on the east wing only | Nothing at the head of the court; door case lit across at night | H1, W1, W2, G, F, E, S, B, D5, D10 |
| `relation/65258` | 22 and 24 Buswell Street | 1914 four-storey apartment house, now a dormitory (READ) | brick, 4 levels, 15.8 m, one centred door, inner court nobody can enter | Same stamped windows as the lab blocks; rear 0.9 m from a footway | H1, W3, G, F, E, S, B |

### Walls you will work on

Edge numbers are the generator's order, `info[i]` in `build_walls` (dump: (a scratch file, not in the repository)). `K.painted()` gives Faces, not numbers: pick a Face by its facing and length. `u` runs to the right as you face the wall. Bearing 13 looks north to the Mall, 194 looks south to the Turnpike. "Bays new" is the count with H1 and H2 applied.

| building | wall | length m | facing | bays now / new | use |
|---|---|---|---|---|---|
| 24 LSEB | e2 | 59.8 | 13 Mall | 20 / 20 | front |
| | e0 | 59.7 | 194 Turnpike | 20 / 20 | back |
| | e1, e3 | 24.6, 23.8 | sides | party below, windows above the neighbour | far only |
| 30-38 | e2; e0 | 36.7; 36.6 | 12; 194 | 12 / 10 | front; back |
| 44 | e4; e0, e1, e2 | 54.5; 19.7, 3.4, 34.7 | 13; 193, 283, 193 | 18 / 17; 7, 1, 12 / 6, 1, 11 | front; back |
| 48 | e0; e2, e3 | 57.7; 36.6, 20.9 | 11; 194, 192 | 20; 13, 7 | front; back |
| 64 | e1; e3 | 59.1; 59.3 | 14; 194 | 20 / 16 | front; back |
| 96-100 | e3, e0; e1 | 51.5, 15.9; 50.6 | 14, 280; 194 | 18, 5; 17 | fronts; back |
| 110-112 | e1, e2; e0 | 35.6, 27.9; 27.6 | 101, 10; 193 | 12, 10 / 10, 8; 10 / 8 | fronts; back |
| 2 | e0, e3; e2 | 38.6, 25.1; 41.0 | 12, 98; 193 | 13, 8 / 11, 7; 14 / 11 | fronts; back |
| 111 | e2, e3 | 74.8, 92.0 | 193, 190 Mall | 26, 32 | fronts |
| | e1, e4 | 12.8, 19.2 | 280, 101 Hinsdale | 4, 7 | ends, footway touches the wall |
| | e0 | 167.2 | 9 | 58 | 3 m alley against Warren Towers |
| 640 | e6; e5 | 96.5; 19.6 | 190 Mall; 280 Hinsdale | 33; 7 | fronts |
| | e4; e3, e2, e1; e0 | 55.9; 6.3, 10.8, 6.1; 29.8 | 10; 280, 10, 100; 10 | 19; 2, 4, 2; 10 | lawn side |
| | e7 | 19.8 | 100 | 7 | 4 m gap |
| Warren Hall | e3, e11 | 17.6, 18.4 | 340 | 6, 6 | street wings |
| | e0, e1, e2 | 22.3, 17.4, 21.3 | 250, 340, 70 | 8, 6, 7 | court |
| | e7; e6, e8 | 43.8; 24.6, 25.1 | 160; 250, 70 | 15; 8, 9 | alley rear; side gaps |
| 22-24 | e5 | 22.3 | 339 | 8 | street |
| | e3, e7, e0 to e2 | 9.0, 9.6, 7.1, 3.4, 7.2 | 160 and sides | 3, 3, 2, 1, 2 | rear and its notch |
| | e6; ring e8 to e11 | 33.3; 4.3 x 5.7 | 250; court | 11; 6 | 7 m gap; unreachable, leave alone |

Doors today (all at the exact middle of the wall): LSEB e2 u 29.9; 30-38 e2 u 18.4; 44 e4 u 27.2; 48 e0 u 28.8; 64 e1 u 29.5; 96-100 e0 u 8.0; 110-112 e1 u 17.8; 2 e0 u 19.3; 111 e2 u 37.4; 640 e5 u 9.8; Warren Hall e11 u 9.2; 22-24 e5 u 11.2. The glazed ones are a pair of leaves 1.3 m wide each, a third too wide.

### What the painted windows leave you

Heights in metres above the storey's foot, `h` its height. Get the true Rects from `K.painted()`.

| band | glass, share of bay | frame, share of bay | glass foot and head, share of h | painted trim |
|---|---|---|---|---|
| `B_BRICK_GROUND` (2.9 m bay) | 0.29 to 0.71 | 0.27 to 0.73 = 1.36 m wide | 0.28 to 0.78 | 3 lights, white frame, keystone lintel, granite base to 0.19 h |
| `B_BRICK` (2.9) | 0.32 to 0.68 | 0.30 to 0.70 = 1.18 m | 0.23 to 0.75 | two over two sash, keystone lintel |
| `B_BUFF` (3.0) | 0.30 to 0.70 | 1.31 m | 0.23 to 0.78 | one mullion, concrete sill |
| `B_ORD_UPPER`, `_BUFF` (3.6) | 0.13 to 0.88 | 0.10 to 0.90 = 2.87 m | 0.27 to 0.80 | 6 x 3 steel sash, cream lintel and sill |

So a brick pier between frames is about 1.54 m wide and takes a single service door; an entrance pair (1.95 m with its frame) covers one whole painted window; with `B_ORD_UPPER` a door takes a whole bay, with sidelights.

### Facts and where they come from

1. **Filed sizes.** BU Institutional Master Plan filing 2023-2033, existing-building tables (https://www.bu.edu/community/files/2022/11/2023-2033-BU-CRC-IMPNF.pdf), the same figures in IMP 2013 (https://www.bu.edu/community/files/2012/09/BU-IMP-1-17-13.pdf). READ.

| building | year | floors filed (B = basement, P = penthouse) | height filed | game now |
|---|---|---|---|---|
| 24 LSEB | 2005 | B + 10 + P | 162 ft, 49.4 m | 12 levels, 44.6 m |
| **30-38** | 1917 | **B + 3** | **40 ft, 12.2 m** | **12 levels, 44.6 m** |
| **44** | 1986 | **B + 7** | **112 ft 5 in, 34.3 m** | **12 levels, 44.6 m** |
| **48** | 1917 | **B + 2** | **35 ft, 10.7 m** | **12 levels, 44.6 m** |
| 64 | 1917 (2010 list: 1909) | B + 2 | 35 ft, 10.7 m | 3 levels, 12.2 m |
| 96-100 | 1909 | B + 2 | 35 ft, 10.7 m | 2 levels, 8.6 m |
| 110-112 | 1923 | B + 4 | 54 ft, 16.5 m | 4 levels, 15.8 m |
| 2 | 1916 (2010 list: 1905) | B + 5 | 54 ft, 16.5 m | 5 levels, 19.4 m |
| 111 | 1909 (2010 list: 1911) | B + 2 | 28 ft 9 in, 8.8 m | 2 levels, 8.6 m |
| 640 | 1956 | B + 3 | 47 ft, 14.3 m | 3 levels, 12.2 m |
| Warren Hall | 1924 | 6 | 68 ft, 20.7 m | 5 levels, 19.4 m |
| 22-24 Buswell | 1914 | B + 4 each | 48 and 50 ft, 14.6 and 15.2 m | 4 levels, 15.8 m |

   Cross-check by filed floor area over footprint: 30-38 comes to 4 levels, 44 to 8, LSEB to about 12 with basement and penthouse. They agree with the filing, not with OSM's 12 levels.
2. **LSEB, materials.** "Red brick and pre-cast concrete with stainless steel accents", Cannon Design. GlobeSt, 20 April 2005. READ, but only as search-result text: the page itself gave no article body.
3. **LSEB, windows.** 10 floors, "punched and strip windows, and multi-level curtainwall bays", triple glazing, sound glazing toward the Turnpike. School Construction News, 9 December 2005 (https://schoolconstructionnews.com/?p=1655). READ.
4. **The south range** was "designed originally for making carriages". BU Today 2014 (https://www.bu.edu/today/2014/science-gets-a-front-door-on-comm-ave/). READ. IMP 2013: "warehouses became science classrooms and laboratories". READ. One re-roofing job covered 48 to 100 (BU Today, summer 2015). READ.
5. **110-112** was "a stable for carriage horses", opened for Engineering in 1963-64 (https://people.bu.edu/johnb/AME.History.pdf). READ.
6. **111** is a former warehouse whose front door faced Comm Ave around 1960; "today its front door is around the back" (https://www.bu.edu/bridge/archive/1999/11-12/yesterday.html). READ. So the Mall wall was the warehouse's rear.
7. **The front entrance of the College of Engineering is on Cummington Mall**, beside a pocket park. IMP 2013, READ. That this is No. 44: ESTIMATE.
8. **640**: a mapped footway crosses the lawn from Comm Ave and ends exactly on wall e4 at u 23.7. READ (map data, `public/data/ground.json`). That a door is there: ESTIMATE, strong.
9. **640's date**: the filing says 1956; one listing says 1912; a student paper says the college was once in an auto showroom, naming no address. NOT RESOLVED. Do not build a showroom front.
10. **The Mall**: used by delivery drivers and garage users (https://www.bu.edu/articles/2024/reimagining-cummington-mall). READ.
11. Colours in `refs/survey` for the Turnpike-side terrace: brick #8C4A3A, pale stone #C4BBA8, dark metal #3A3A38. Inferred there from material names: treat as ESTIMATE.

---

## 2. Work list, in the order a walking player notices

Close triangles by building and kind. Rows and columns both add to **70,000**.

| building | G ground windows | F first floor | U above | E entrances | S services | T edges, joints | B backs | total |
|---|---|---|---|---|---|---|---|---|
| 24 LSEB | 1,700 | 900 | 1,900 | 900 | 500 | 1,800 | 300 | 8,000 |
| 30-38 | 1,100 | 620 | 300 | 600 | 600 | 400 | 180 | 3,800 |
| 44 | 1,250 | 800 | 900 | 650 | 700 | 700 | 300 | 5,300 |
| 48 | 1,700 | 940 | 0 | 600 | 700 | 500 | 260 | 4,700 |
| 64 | 1,700 | 940 | 0 | 600 | 700 | 500 | 260 | 4,700 |
| 96-100 | 2,000 | 1,100 | 0 | 900 | 400 | 550 | 250 | 5,200 |
| 110-112 | 1,900 | 1,100 | 900 | 600 | 500 | 600 | 200 | 5,800 |
| 2 | 1,600 | 900 | 1,000 | 600 | 400 | 500 | 200 | 5,200 |
| 111 | 4,500 | 2,500 | 0 | 1,200 | 1,300 | 1,000 | 600 | 11,100 |
| 640 | 4,700 | 2,700 | 500 | 1,300 | 700 | 900 | 100 | 10,900 |
| Warren Hall | 1,400 | 650 | 250 | 450 | 150 | 200 | 200 | 3,300 |
| 22-24 Buswell | 650 | 400 | 150 | 450 | 150 | 100 | 100 | 2,000 |
| **area** | **24,200** | **13,550** | **5,900** | **8,850** | **6,800** | **7,750** | **2,950** | **70,000** |

The densest 25 m cell is the Mall between 48 or 64 and 111, about 5,000: far under 40,000.
New geometry goes in `tools/closeup/cummington.py` (`PLAIN`, `BUILDINGS`, `finish(mesh, b, ctx, vols, top)`). Kit names are from the kit branch as it stood (`painted`, `street_faces`, `clear_windows`, `clear_box`, `window`, `steel_sash`, `door`, `louvre`, `joints`, `coping`...). Check them once the kit is merged. The kit has no roll-up door, dock bumper, corner guard or bollard yet.

**Rules that matter here**
- Build every item from the painted Rects and `storey_lines`, never from the metre values below, so that both answers to H1 work.
- `light_windows()` draws lit panes 0.12 m off the wall. The kit's sash stands 0.014 to 0.05. At night every sash in this area is hidden until the generator passes a smaller `out` (reported as a shared defect). Do not make all the frames 0.13 deep to get round it: ask first.
- Lit panes are also drawn over any bay you turn into a door. Until the kit can drop lit quads in a Rect, leave the transom glass where the painted glass was, so that the lit pane falls on glass, not on a leaf.
- Entrance pairs go on a **bay centre** and cover that window whole. Single service doors go on a **pier** (u = a whole number of bays). Today's doors at the wall's middle do neither where the bay count is even.
- Nothing below 2.2 m stands out more than 0.3 m. On 2 Cummington's east wall and 111's two ends keep to 0.12: the footway touches them.
- Nothing on party walls. In 22-24's inner court nothing at all.

**New colours for `PLAIN`** (ESTIMATE): `cummington_precast` #C9C3B6, `cummington_precast_joint` #8F897C, `cummington_stainless` #B9BCBD, `cummington_sash_dark` #33383A, `cummington_sash_green` #3E4F47, `cummington_alum` #A9ADAE, `cummington_rollup` #8C9190, `cummington_guard_yellow` #C7A02E, `cummington_rubber` #222222.

### H1. Correct the massing (lead's decision, generator, no close triangles)

A few lines of data, tested in memory without changing the repository (`python3 (a scratch file, not in the repository)): it runs clean and gives the filed model tops (22-24: the mean of two; LSEB: without its penthouse).

| building | `HEIGHT_OVERRIDES` (filed height minus 1.4) | levels |
|---|---|---|
| 30-38 | 10.8 | 3 |
| 44 | 32.9 | 7 |
| 48 | 9.3 | 2 |
| 64, 96-100 | 9.3 | 2 |
| 110-112 | 15.1 | 4 |
| 2 | 15.1 | 5 |
| 111 | 7.4 | 2 |
| 640 | 12.9 | 3 |
| Warren Hall | 19.3 | 6 |
| 22-24 Buswell | 13.4 (mean of the two filed) | 4 |
| LSEB | 43.2, plus a set-back penthouse 4.8 m high on `mesh` | 10 |

- The level count must be forced as well. `volumes_for` recomputes it only above 5.2 or below 2.6 m a level, so 44 would keep 12, 48 would get 3, and 64 would keep 3.
- `main()` fills `ctx.heights` from OSM tags only. Put these values there too. Otherwise the neighbours of a lowered block still think it is 43 m tall: LSEB's west wall and both sides of 44 stay blank above the new roofs.
- LSEB's 162 ft includes the penthouse. The split 44.6 + 4.8 is an ESTIMATE.
- Main falls from 4,512 to 1,854 and detail from 13,550 to 11,898.
- Then `npm run buildings` and `npm run collision` (integrator).
- If only three lines are allowed, do 30-38, 48 and 44.

### H2. Undress the copied fronts and part the neighbours (generator `SPECIAL`, no close triangles)

- Remove `fins` from `way/697017104`, `...102` and `...103` in `SPECIAL`, and these three ids from the glass list in `STYLE_BY_ID`. READ for LSEB (sources 2 and 3); for the other two the fins simply have no source.
- Sill counts matter on the tier budget, see the warning below the table.
- Generic dress, by date and former use. These are types, ESTIMATE, not known features:

| building | `SPECIAL` entry | reason |
|---|---|---|
| LSEB | `style="brick", bands=(B_MED_BRICK, B_LOBBY, 3.0), tint="facade_0"` | brick with strip windows, READ |
| 44 | `style="brick", bands=(B_MED_BRICK, B_BRICK_GROUND, 3.2)` | plain 1980s lab block |
| 30-38 | `style="brick", bands=(B_ORD_UPPER, B_ORD_UPPER, 3.6)` | loft block of 1917, steel sash |
| 48 | none (sash windows stay) | differs from both neighbours |
| 64 | `style="brick", bands=(B_ORD_UPPER, B_ORD_UPPER, 3.6), tint="facade_1"` | loft block |
| 96-100 | `style="brick", tint="facade_faded"` | sash windows, other brick |
| 110-112 | `style="brick", bands=(B_ORD_UPPER, B_ORD_UPPER, 3.6), tint="facade_deep"` | loft block of 1923 |
| 2 | `style="buff", bands=(B_ORD_UPPER_BUFF, B_ORD_UPPER_BUFF, 3.6)` | 1905 or 1916, not mid-century |
| 640 | `style="brick", tint="facade_grey"` | today it shares one tint with 64, 96-100 and 110-112 |

- Tested in memory with H1 (`python3 (a scratch file, not in the repository)): clean, area main 1,922, detail 12,490. **Do not give LSEB `B_PHOTONICS`** (three windows a bay): that alone adds 6,000 detail triangles of sills.

### G. Ground-floor windows on the reachable fronts (24,200)

Take the old sills and lintels out with `clear_windows`, then `window(..., far=mesh.detail)`.

- **Sash fronts**, triangles a window: 94 on 48, 96-100 and 22-24; 65 on 111; 60 on 640 and Warren Hall's street wings; 32 in its court. Casing 0.05, two-over-two sash, or the painted three lights as a wide window with two mullions 0.07; meeting rail; brick reveal; stone sill 0.10 high, 0.08 out with ears and drip; **flat head without a keystone** 0.20 high. White on the dormitories, `cummington_sash_dark` on the lab blocks, `cummington_sash_green` on 111.
- **Steel-sash fronts** (30-38, 64, 110-112, 2), about 105 triangles: `steel_sash`, 6 x 3 panes on the painted bars, a tilting vent of 2 x 2 panes in every second window, one in six standing open 0.12; concrete sill 0.12 high, 0.07 out; soldier-course or steel-angle head 0.10 deep.
- **44**: aluminium ribbon, 70 triangles: frame 0.05, mullions on the painted lines, precast sill 0.12 with a drip.
- **Break the stamp.** On each front give 1 window in 8 a small irregularity, chosen with `K.pick` so it stays the same: a blanked pane with a 0.35 x 0.35 louvre, an air conditioner (two at most a building, above 2.2 m or under 0.3 deep), a drawn blind at another height.
- Order if you run short: Mall fronts from Hinsdale to Blandford, then 640's lawn side, then Buswell Street.

### E. Entrances (8,850)

Today every pair is 2.6 m wide with one bar across. Take it out with `clear_box`. General pattern, about 550: two leaves 0.91 x 2.13, narrow stiles, bottom rail 0.25, push bar at 0.97, a pull 0.45 long, closers, stainless threshold, transom to the painted window's head, rubber mat 2.0 x 1.2 and push plate at 1.0 on the jamb, one wall lamp each side at 2.4 with `glow`. A blank plate 0.45 x 0.30 and the plain street number 0.15 high beside the door. The canopy (`blk_canopy`, 4.6 x 1.7 m on `mesh`) stays: add a fascia edge, a drip and two downlights.

| building | place (all ESTIMATE unless noted) | kind |
|---|---|---|
| LSEB | e2, bay 11 (u 31.5) | see L2 |
| 44 | e4, bay 10 of 17 (u 30.8) | the College of Engineering's front door (source 7): pair with sidelights 0.45, transom, canopy; give it 650 |
| 30-38 | e2, bay 6 of 10 (u 20.2) | pair with sidelights filling the steel-sash bay, no canopy |
| 48 | e0, bay 11 (u 30.3) | pair and transom |
| 64 | e1, bay 9 of 16 (u 31.4) | pair with sidelights; drop the house door |
| 96-100 | e3, bay 5 (u 12.9) and bay 14 (u 38.6), one each for 96 and 100; keep the west-end door as a single steel door | pairs and transom |
| 110-112 | e1, bay 6 of 10 (u 19.6) | pair with sidelights 0.45: it closes the view along the Mall, so make it the best lit |
| 2 | e0, bay 6 of 11 (u 19.3) | pair with sidelights; flush lamps only |
| 111 | see N1 | |
| 640 | see C1 | |
| Warren Hall | see W1 | |
| 22-24 | e5, bays 3 and 6 (u 7.0 and 15.3), one each for 22 and 24 (two addresses, READ) | see W3 |

### L. LSEB, 24 Cummington (8,000)

The only building here with a written description (sources 2, 3). Where each part sits is NOT RESOLVED, so the layout is mine.

- **L1. Curtain-wall bays, wall e2** (mesh 60; close 1,000 of U, 400 of T). Two bays three painted bays wide (9.0 m), at u 27 to 36 over the entrance and u 48 to 57, from 4.8 m to the parapet. Each is a glass panel 0.15 m proud on `mesh` with the `B_GLASS` band and brick-coloured returns, with its own `light_windows` call; drop the brick wall's lit panes behind it. Close: caps 0.06 wide, 0.07 proud every 1.5 m and at each floor, up to 14 m only; stainless sill and jamb trim 0.05.
- **L2. Entrance and lobby glazing** (G 1,700, E 900). `B_LOBBY` has three lites a bay. Caps on the painted lines at u = k and k + 1/3, k + 2/3 of a bay; granite curb 0.20 high, 0.05 out; transom bar at 2.75; slab-edge trim in stainless. Door pair with sidelights fills bay 11. Canopy: stainless edge 0.12, four downlights.
- **L3. Strip windows** (F 900, U 900). Frame 0.05, a mullion on each painted line, precast sill 0.14 high, 0.06 out, running through each strip. Storey 1 full, 2 and 3 the frame only, none above 14 m.
- **L4. Precast** (T 1,400). Band course 0.45 high at each floor line up to storey 3, 0.05 proud, upright joints every 3.0 m, a chamfered drip; a precast base 0.80 high between the lobby glass and the corners; brick movement joints 0.012 wide every 6 m; metal coping with seams every 3.0 m. "Stainless steel accents" (READ): only the trims above, nothing invented.
- **L5. Turnpike wall e0** (B 300). Same strips, frames only on storeys 0 and 1. Sound glazing (READ) is not visible: do nothing for it.
- Roof, on `mesh.detail` (H1 and section 3 free far more than this needs): the set-back penthouse gets louvred panels, 5 exhaust stacks 0.35 across and 2.5 high in one row on the Turnpike side (generic lab building, ESTIMATE), at most 200 triangles.

### M1. 44 Cummington, 1986 lab block (5,300)

Generic. Ribbon windows of storeys 0 and 1 (G, F). Precast or cast-stone band 0.30 high under each ribbon up to storey 2, control joints at every second mullion, metal coping. A raised loading door on e4, bay 16 of 17 (u 50.2): foot at 1.10 m, 2.6 wide x 2.7 high, two rubber bumpers 0.25 x 0.50 x 0.10, a steel edge angle, a wall pack over it. Louvre group 2.4 x 1.2 at 2.6 m beside it. Upper windows (U): storeys 2 and 3, about 26 triangles each. No duct on the outside wall: no source shows one, and it would become a feature. Duct runs belong on the roof, where nobody on foot sees them.

### N. 111 Cummington, former warehouse (11,100)

- **N1. Entrances** (E 1,200). The front door is on the Mall side (READ). Main pair with sidelights, transom and canopy on e3 bay 4 (u 10.1), near the joint of the two walls, so it stands in the middle of the 167 m; keep a smaller pair on e2 bay 13 (u 36.0). Position ESTIMATE.
- **N2. Loading door** (S). On e2 bay 4 (u 10.1): roll-up door 2.7 wide x 3.2 high at grade over a whole painted window, slats every 0.075, guide channels, hood box 0.30 high under the head, steel corner guards 0.10 x 1.2 m, a wall pack, a steel service door on the pier at u 14.4. The type fits a warehouse whose rear this was; that there is one today is NOT RESOLVED.
- **N3. Break the 167 m.** Movement joints and a downspout at every eighth pier; in e3 bays 25 to 32 dark aluminium windows instead of green sash, as a later alteration would leave. If the kit can drop lit panes in a Rect, also brick up two windows (e2 bay 9, e3 bay 22): a flat brick panel 0.02 proud under a soldier-course head. ESTIMATE of the type.
- Ends e1 and e4 stand on the footway: windows with all mouldings kept to 0.10, no lamps below 2.3 m.

### C. 640 Commonwealth Avenue, College of Communication (10,900)

- **C1. Lawn entrance, wall e4, bay 9 of 19 (u 25.0)** (650). The mapped path ends at u 23.7 (source 8), on the pier beside this bay. Pair with sidelights 0.60 and a glazed transom, two granite steps at most 0.15 high if the ground asks for them (on `mesh`), flat canopy 0.15 thick, 1.4 deep at 3.0 m. This is what one sees from Comm Ave across the lawn.
- **C2. Mall door** on e6 at bay 17 of 33 (u 48.2): plain aluminium pair, wall lamps, no canopy (350). ESTIMATE. **Hinsdale door** e5: keep it, move to bay 4 centre (u 9.8 is right, the bay count is odd), but the sill block across it must go (D5) (300).
- **C3. Windows.** Type uncertain because the date is (source 9). Keep the painted sash, flat heads, no keystones, about 60 triangles each (77 windows). The projecting bay e1 to e3 gets neat brick corners and its cornice turned round it. No quoins.
- Services on the Mall wall between bays 26 and 31, the end near LSEB.

### S. Services (6,800)

Lab buildings carry these; which building has which is NOT RESOLVED, so spread them and keep each group on a pier.

- **One service group a building, on the Mall front near a party wall** (about 350): steel door 0.91 x 2.13 grey-green, closer, kick plate, wall pack at 2.6; louvre 1.2 x 0.6 over it; junction box, conduit up to the first sill line; electric cabinet 0.6 x 0.9.
- **Fire and water** (about 200): sprinkler connection at 0.75 m, alarm bell at 3.0, hose bib at 0.55. On every building but one per pair of party walls.
- **Gas meter** on 48, 64, 96-100 and the two dormitories, back or side wall. Dryer vents only on the dormitories' rear.
- **Wall louvres** for lab air on 44, 64, 110-112 and 111: replace the upper third of two ground windows each by a louvre 1.2 x 0.6.
- **Downspouts** 0.10 x 0.075 with leader heads, one at each party-wall joint of the Mall range (30-38, 48, 64, 96-100): they hide the seam between two brick tints. About 60 each.
- **Bollards**: 0.17 across, 0.95 high, dome top, 0.45 m from the wall, yellow or plain steel. Two at each loading door (44, 111) and two at LSEB's entrance corners. They stand more than 0.3 m out: on `mesh`, 30 triangles each, 180 in all. Keep 1.2 m clear of every door and off the mapped footway (nearest line 1.6 m from the south range; on 111 check `rows_clear`, some places have only 0.9 m).
- **Stair towers**: the brief asks. No source shows one, and IMP 2013 calls the parcels from 30 to 100 "too narrow" (READ). Do not add any. The one lit column a night (`stair` in `light_windows`) already hints at it.

### F. First-floor windows (13,550)

Same families at kit effort 1: sash 52 triangles, steel sash about 60, ribbons 44, 111 and 640 38 to 40. Sill always, head on the Mall and Buswell fronts.

### T. Edges, courses and joints (7,750)

- Coping: stone or terracotta tile look on the pre-1930 blocks (0.09 high, 0.05 over, joint every 0.9 m), metal on LSEB and 44. Fronts and one bay round each free corner.
- Cornice: the generic one is a plain box 0.55 high, 0.40 out on `mesh`. On the low Mall blocks (parapet now at 8.6 to 12 m) give its underside a bed mould 0.12 and its face a fillet, `sweep`, 36 triangles a wall. On 48, 64 and 96-100 a corbelled brick course is the more usual loft finish: use it on one of the three, for variety.
- String course at the first floor line: sloped top and drip. Water table: chamfer 0.05 on the granite, upright joints every 1.2 m.
- 111, 640: movement joints every 8 bays, ground to cornice.
- Cast-iron tie-rod washers at the first floor line on 48, 64, 96-100 and 111, every second pier, 10 triangles each. ESTIMATE of the loft type; leave out if the count is tight.

### U. Upper storeys (5,900)

Only 110-112, 2, 44, LSEB, 640, 30-38 storey 2, and the dormitories. Frame and meeting rail or two mullions, 7 to 30 triangles by height, front walls only, nothing above 14 m (20 m on 44).

### W. Buswell Street dormitories (Warren Hall 3,300, 22-24 2,000)

- **W1. Warren Hall entrance.** Add one at the head of the court, wall e1 bay 4 (u 10.2): pair of glazed wood-look leaves, transom, flat stone case 0.18 wide with a small cap, two lanterns. An open court facing the street normally leads to the door (ESTIMATE of type). Keep the east-wing door, moved to a bay centre (u 10.7), as a plain single leaf.
- **W2.** Sash white, one over one; stone sills; intercom at 1.4; numerals 14. No fire escapes: no source.
- **W3. 22-24.** Two doors for two addresses, half-glazed leaf with transom, flat stone case, one lamp each, intercom, numerals 22 and 24.
- Rear walls (Warren Hall e7, 22-24 e3 and e7) face a public alley 0.9 to 2.7 m off: sills and sash frame at 12 triangles, one steel door with wall pack each, gas meter, two dryer vents, one downspout.

### B. Backs (2,950)

The Turnpike walls of the south range can be walked along in the game (grade road 5 to 8 m behind them, no fence). Ground storey only: frame and one bar, 10 to 14 triangles a window. 111's alley wall (600): a sill front and frame line at 5 triangles a window, two steel doors with wall packs, one louvre 1.2 x 0.9, one conduit run. 640 e7 and Warren Hall's side gaps: sills only.

---

## 3. Small pieces to move from `mesh.detail` to `mesh.close`

| function | pieces | about |
|---|---|---|
| `blk_windows` (from `blk_facade`) | sill blocks (6 triangles) and lintels (4) in `trim_stone` / `trim_concrete` on storeys 0 and 1. Take out with `clear_windows` and replace by kit windows with `far=mesh.detail` (8 a window) | 48: 2,090 with string courses, 640: 1,710, 111: 1,592, 64: 1,234, Warren Hall 1,156, 2: 1,062, 110-112: 932, 96-100: 652, 22-24: 650. About 11,000 in all; about 5,500 come back as far copies |
| `blk_doorway` | leaf panels (32 a door), frames and push bar (6 to 20), transom (4) | 300 |
| `blk_canopy` | tie rods (`blk_iron`) | 60 |
| `blk_roof` | unit grilles and small vent hoods nobody at street level sees within 50 m; keep the stacks that break the skyline | 400 of about 1,300 |

Keep on detail: string courses, granite base, canopy edges, large roof units.
The area then stays under 9,000 detail triangles, well below 13,550.

---

## 4. Defects in what is built now

Cameras: `view=street&eye=1.7&` plus the text given. S = seen in a picture, C = from the code or the geometry.

| # | where | what | camera |
|---|---|---|---|
| D1 | LSEB, 30-38, 44 | Fins 0.35 wide and 0.70 deep every 1.3 m close into one blank tan wall from any slanting view; the glass is never seen. S | `lng=-71.100929&lat=42.348417&yaw=76&pitch=10`; Turnpike side `lng=-71.101781&lat=42.348093&yaw=-14&pitch=20` |
| D2 | LSEB, 30-38, 44, lobbies at night | The lit plate (0.12 m out) lies in front of the door leaves (0.03 to 0.05): door gone, only its frame left; no mullions; half the lobby white, half black. S on LSEB, C on the others | `lng=-71.101635&lat=42.348534&yaw=165&pitch=14&hour=21` |
| D3 | 24, 30-38, 44 | A fin stands at both ends of every front, so two buildings put fins into each other at the shared corners. C | `lng=-71.102255&lat=42.348651&yaw=168&pitch=14` |
| D4 | 30-38 and 48 | 12 storeys instead of 3 and 2; the Mall reads as a canyon. S | `lng=-71.101781&lat=42.348561&yaw=77&pitch=8` |
| D5 | 48, 110-112, 640 west, Warren Hall e11 (S); by code also 64, 111, 22-24, 30-38, 44 | Door at the wall's middle: with an even bay count it cuts two painted windows; sill blocks (0.09 out) run across the leaves (0.02 to 0.05). 640's west door has an odd bay count, so there only the sill crosses it | 48 `lng=-71.103480&lat=42.348752&yaw=168.6&pitch=6`; 640 `lng=-71.103046&lat=42.348993&yaw=-100&pitch=8`; 110 `lng=-71.105125&lat=42.349042&yaw=79.3&pitch=24`; night, lit panes running into the door case: Warren Hall `lng=-71.104287&lat=42.347842&yaw=-160&pitch=14&hour=21`, 48 `lng=-71.103448&lat=42.348831&yaw=168&pitch=14&hour=21` |
| D6 | all brick and buff blocks | Windows are flat paint, blurred at 3 m; sills 0.3 m high look like shelves; lit panes hide the painted bars at night. S | 111 at night `lng=-71.103606&lat=42.348822&yaw=-8&pitch=8&hour=21`; 640 `lng=-71.102146&lat=42.348561&yaw=-10&pitch=10&hour=21` |
| D7 | 96-100, 111, 64, 640 Mall side | 51 to 97 m of front with one door or none, and no service of any kind. S for 111 and 640 | `lng=-71.104884&lat=42.349029&yaw=-103&pitch=8` |
| D8 | 111, north alley | 58 equal bays in a 3 m alley, blank brick opposite. S | `lng=-71.104056&lat=42.349160&yaw=-100&pitch=6` |
| D9 | 640, lawn side | The mapped path ends at a painted window. C | `lng=-71.102584&lat=42.349101&yaw=170&pitch=8` |
| D10 | Warren Hall | No entrance in the court, one on the east wing only. S | `lng=-71.104579&lat=42.347788&yaw=-170&pitch=12` |

I found no floating or buried piece and no flicker in the area's own buildings.

---

## 5. What stays unresolved, and what to use instead

| open | use |
|---|---|
| LSEB: where the curtain-wall bays, strips and punched windows sit, brick and precast shades, canopy, penthouse form | L1 to L5. Plain red brick, two glass bays. No terracotta, no fins. |
| 30-38, 48, 64, 96-100, 110-112, 2, 111: wall material, colour, windows, architect | Brick loft types of H2. 2 Cummington's buff is the generator's hash, not a fact. |
| 44: every facade detail | Plain ribbon-window lab block (M1). |
| Entrance positions of all but 640's lawn side | Bays in table E. |
| Whether docks, roll-up doors, louvres or ducts exist, and where | One raised dock (44), one roll-up at grade (111), one service group a building. Never on a wall next to a named entrance. |
| Stair towers | None. |
| 640: 1912 or 1956, showroom or not | Painted sash, flat heads, no showroom glass. |
| Warren Hall and 22-24 Buswell: door cases, cornices, sash pattern, fire escapes | Plain 1910s and 1920s brick apartment house, W1 to W3. No fire escapes. |
| Heights | Lead decides (H1). All items follow the painted Rects. |
| 22-24's joint height | 13.4 as a mean; the two halves differ by 0.6 m and share one outline in the map. |

Not in this file, for the owners of ground, trees and street furniture: bike racks on the old meter posts, nine tree-stump pits on the south side and young trees on the north side of the Mall (READ, BU Today 2012 and two student studies on bu.edu/igs), small red and black no-parking signs, and a fence or barrier between the south range and the Turnpike.

No university name, seal or logo, and no lettering, on any plate, band or door in this area. Plain street numbers only.

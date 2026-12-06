# b5 chunk 8a: building rows 66 to 137 (Kenmore Square west to the CDS site)

Source: Trov handoff #59, artifact `busim-survey-b5-building-rows-66-to-137` (id 174, v1). Ladder
qualified by handoff #61 / artifact 176. Row numbers are `refs/survey/building-checklist.csv`.
Rows 80 (WHOOP) and 93 (Questrom) are surveyed elsewhere and excluded. Text sources only.

**Colour caveat:** every hex here is INFERRED FROM A READ MATERIAL NAME, not sampled from imagery.
Weaker than the eye-sampled values in `facades.json`; prefer the repo's sampled values wherever they
exist. Bay widths are arithmetic from floor areas, never read.

## CORRECTION BLOCK: the height ladder

| | Claim | Status |
|---|---|---|
| #59 | Nine BU buildings with filed storeys and heights give **2.99 m per level** including basement, flat roofs; so levels = h / 3.0. Handoff #59's own caveat: it only holds for the RESIDENTIAL row types; BU institutional buildings run taller per floor (from `facades.json`: GSU 4.0 m, Mugar 4.6, CDS 4.89, Theology 4.29, Questrom 4.12, CAS 3.49, Warren 3.22). **Never apply h / 3.0 to an institutional building.** | Current, with #61's warning |
| #61 | **The ladder is circular.** The OSM heights here are quantised (12.2 m = 40 ft 0 in, 15.6 m = 51 ft 2 in, 17.7 m = 58 ft 1 in): they were back-computed from storey counts, so the ladder will always "confirm" them. It still holds against one independent figure (481-483 Comm Ave, filed B+5 = 6 levels = 17.7 m). **Use it to decode OSM heights, never as confirmation that a building is really that tall. Where a filed height exists, the filed height wins.** | Current |

### The ladder (READ pairs, BU IMP 2012 Tables 3-3/3-4/3-9/3-10)

| Address | Filed | Height | m per level |
|---|---|---|---|
| 625 Comm Ave | B+4 | 48 ft | 2.93 |
| 627-629 Comm Ave | B+4 | 48 ft | 2.93 |
| 617-619-621 Comm Ave | B+4 | 51 ft 4 in | 3.13 |
| 590 Comm Ave | B+5 | 60 ft | 3.05 |
| 675 Comm Ave | B+5 | 62 ft | 3.15 |
| 541 Comm Ave | B+6 | 70 ft | 3.05 |
| 635 Comm Ave | B+7 | 75 ft | 2.86 |
| 580 Comm Ave | B+11 | 116 ft | 2.95 |
| 610 Beacon St (Myles Standish) | 9 storeys | 80 ft | 2.71 (but see chunk 8c: 33.8 m / 9 = 3.76) |

| OSM h | Levels incl. basement | Reads from the street as |
|---|---|---|
| 8.6 m | 3 | 2 storeys, or 1 tall retail storey + parapet (anchor 533 Comm Ave B+2) |
| 9.2-10.4 m | 3-4 | 2-3 storeys |
| 12.0-12.2 m | 4 | basement + 3 (anchor 130 Bay State Rd, 45 ft) |
| 14.2-14.6 m | 5 | basement + 4 (625, 627-629 exact) |
| 15.6-15.8 m | 5 | basement + 4 (617-621 exact) |
| **17.7 m** | **6** | **basement + 5** (590 and 675 bracket it) |
| 19.4 m | 6-7 | basement + 5, tall floors |
| **23.0 m** | **8** | **basement + 7** (635 Comm Ave 22.9 m, near exact) |
| 23.7 m | 8 | basement + 6 + heavy entablature (Buckminster) |
| 26.2-26.6 m | 9 | basement + 8 |

17.7 m = five storeys above the pavement over a half-exposed raised basement that reads as a sixth
level. Do not omit the basement.

## Contradictions and corrections (rows)

| # | Row | Correction | Tag |
|---|---|---|---|
| 1 | Type A run | **17.7 m is probably 2-3 m too tall for many row houses under it**: BU files 617-621 at 51 ft 4 in and 625 / 627-629 at 48 ft (14.6 and 15.6 m). Build 17.7 as B+5 but expect the real street to drop a storey often. | READ |
| 2 | **125 Sargent** `way/29579939` | OSM 15.8 m wrong. BU files 635 Comm Ave **B+7, 75 ft = 22.9 m**, 113,621 gsf, 1957. Use 22.9 m. OSM footprint probably only the low front wing (ESTIMATE). Sargent moved in 1990. | READ |
| 3 | **116 CILSE** `way/337489367` | 26.6 m against nine floors (read twice) = 2.95 m/floor, impossible for labs. Reconcile as **~6 tall levels (~4.1 m) above the Comm Ave kerb**, 9 on the Cummington Mall side (site falls away). | READ (9 floors); ESTIMATE (reconciliation) |
| 4 | **89 HoJo** `way/316156067` | Trust **OSM 30.2 m**, not BU's filed 60 ft (7.5 ft/level). **Seven floors over TWO OPEN-SIDED PARKING DECKS**: the bottom two levels are open deck, not wall. | READ |
| 5 | **84 Buckminster** `way/286531247` | **Does not front Comm Ave**: 645 Beacon St, on the Beacon / Kenmore / Brookline Ave wedge. Seen obliquely across the square, rounded corner first. | READ |
| 6 | **95 Metcalf** `way/29638497` | **Three converted industrial buildings** (1983), not a purpose-built lab; the 20.7 vs 18.3 m gap is a **two-storey rooftop HVAC box** (2008, $25 M). | READ |
| 7 | **78 "Charlesview"** `way/29806578` | **536 Comm Ave**, c.1910 Jacobethan apartment building. NOT "The Charlesview" at 534 Beacon St (don't use its imagery). | READ |
| 8 | **92** (unnamed, 37.4 m) `way/29952155` | **580 Comm Ave, B+11, 116 ft, 2004**, 126,333 gsf, residential with a retail lower floor. One of two tall south-side masses; modern. | READ |
| 9 | **109 Physics and Biology Research** `way/29630569` | **3 and 5 Cummington Mall, SET BACK**, not a Comm Ave frontage; OSM merged two footprints. Seen over and between the Morse dome and the CILSE fins. | READ |
| 10 | 90 Kenmore Tower site | A **29-storey hotel tower is PROPOSED** at 560-574 Comm Ave; build what is there. | READ |
| 11 | rows 126-137 | **645-665 Comm Ave was a 41,574 sf surface parking lot in 2012** (now CDS, row 138), so the twelve rows nominally between Sargent (635) and CDS (665) cannot all be Comm Ave frontage. Either the run is denser and shorter, or the extraction pulled in **Bay State Road** one block north. **NOT RESOLVED**; chunk 8b has since proved the Bay State Road phenomenon real a few rows west (#60). **Treat 126-137 as suspect.** | READ (lot), NOT RESOLVED |

## The five reusable types

### Type A: the 17.7 m north-side run (the workhorse)

Rows **68, 72, 82, 96, 97, 98, 99, 101, 104, 105, 106, 108, 112, 114, 117, 119, 121, 122, 123,
124, 126, 127, 128, 129, 131, 132, 133, 134, 135, 136, 137** (31 rows, all north side; 126-137
suspect, see #11).

| Aspect | Value | Tag |
|---|---|---|
| Storeys | basement + 5 | ESTIMATE (ladder) |
| Date | 1890s to about 1906 (617-621 1901, 625 1901, 627-629 1906; 510-522 1892) | READ |
| Bay / house width | 22-25 ft; use a **24 ft (7.3 m)** repeat module; 31 rows ~230 m | ESTIMATE (gsf arithmetic) |
| Windows per bay | alternate: **bowfront** with **three windows in the bow** + a **one-window entrance bay**; or **flat front** with **two windows** + door | ESTIMATE (bowfront is the named form, 59-61 Bay State Rd 1893 Wheelwright) |
| Roof | **flat behind a projecting cornice; NO mansards**; penthouses set back 10 ft in dark non-glass materials (invisible at the parapet) | READ (district standards; 1984 BLC report) |
| Base | **raised basement half exposed, areaway, masonry stoop**; **no front ramps** (ramps pushed to the rear) | READ |
| Railings | simple iron, flat black or very dark earth tone, `#1A1A1A` to `#241E1A` | READ / ESTIMATE hex |
| Body | red brick `#9E4F3A`; overburnt header variation `#7E3A2C`; buff brick variant (877 Beacon 1895) `#C9A882` | READ material, ESTIMATE hex |
| Trim | brownstone `#6E5341` or limestone `#D9D2C4`; rock-face brownstone on red brick (one variant); painted trim on Colonial/Federal Revival white or light, never pastel `#F2EFE6`; on European Revival dark earth `#4A3B2C` | READ / ESTIMATE hex |
| Brick | natural, weathered, varying house to house; never painted, never sandblasted | READ |
| **Ground floor** | default raised entry over an areaway, but **SHOPFRONTS CUT INTO THE BASEMENT AND FIRST FLOOR ON A SUBSTANTIAL MINORITY**: on Comm Ave the district permits commercial changes only up to the main floor; BU manages 500,000 sq ft of retail and office in the corridor; 627-629 is filed "with commercial space on the lower floor". Upper four floors untouched. Glass and dark frame colour fields, no names. This is what makes the run read as a real street. | READ |

### Type B: the 23.0 m Kenmore-end apartment house

Rows **69, 73, 74, 75, 76** (north, near Kenmore) plus **85 Yawkey** as a modern cousin.

- Basement + 7 (READ anchor 635 Comm Ave 22.9 m).
- Post-1900 multi-unit apartment houses mixed with 1890s rows raised and converted (READ: Inverness
  857 Beacon 1898; 492 (1915) and 460 (1916) Comm Ave by Blackall, Clapp and Whittemore;
  510-522 Comm Ave 1892 Kelley rows converted in the 1920s).
- **50-95 ft (15-29 m) frontage** spanning 2-4 old lots, flat roof, **U-shaped or light-court plan**
  on the deeper ones (Audubon Court 1915 U-shaped, READ). Widths ESTIMATE.
- Two-window-per-flat rhythm across the full width, with **stacked bow or oriel windows at irregular
  bays** (copy the Buckminster rhythm: bow stacks in bays 1, 4, 6, 9).
- **Heavy crowning cornice / entablature**; cresting on some, removed on others (READ).
- Red brick with pale stone ornament; cast stone from the 1920s (542-548 Comm Ave c.1925); one
  white-painted-brick variant with wrought-iron balconies and red tile roof for variety (READ).
  Hex: brick `#9E4F3A`, stone `#D9D2C4`, terracotta cornice `#C2A188`, white-painted brick
  `#EDE7DC`, red tile `#8C4330` (ESTIMATE).
- **Continuous glazed commercial base storey** with a **sharp band course** marking the break; the
  residential wall starts at the 2nd floor (READ: commercial conversion; nothing above the main
  floor).

### Type C: the 14.2-15.8 m row house

Rows **77, 79, 81, 86, 100, 107, 110, 111, 125** (100 and 125 named; 125 contradicted above).
Type A minus one storey: basement + 4, 48-51 ft. Best documented (617-619-621 B+4 51 ft 4 in 1901
22,762 gsf; 625 B+4 48 ft 1901; 627-629 B+4 48 ft 1906 with commercial lower floor; READ).
**One footprint can span three addresses** (617-619-621): footprint width is not bay width.

### Type D: the 12.0-12.2 m low row / infill

Rows **67, 83 (9.2 m), 87, 88, 91, 103, 113, 115, 130**.
- Basement + 3, ~40 ft (ESTIMATE; anchor 130 Bay State Rd brownstones 45 ft, READ).
- Sub-kinds (READ, BLC 1984): early-1900s three-storey townhouses alternating **Jacobethan and
  Georgian Revival**, red brick, **octagonal bays, Flemish gables**, one with a conically capped
  corner tower (899-909 Beacon); and three-family houses in red brick with rock-face brownstone,
  Queen Anne / Romanesque.
- One **white-stone-front outlier** (506 and 508 Comm Ave single-family townhouses, READ) `#E3DCCC`.
- Flat roofs on the plain ones, Flemish gables on the Jacobethan ones (READ). Chunk 8c: on gabled
  fronts the tagged 12 m is probably the eaves; add 2.5-4 m of gable above.

### Type E: the 8.6-10.4 m ground-floor retail structure

Rows **118, 120, 83, 87, 88** (rows 83, 87, 88 appear in both D and E in the artifact).
- One- to two-storey commercial infill between taller neighbours, hard to the pavement, flat roof,
  plain raised parapet 0.8-1.2 m (ESTIMATE). Anchor 533 Comm Ave commercial B+2 1916 (READ).
- One or two full-height glazed bays from a low bulkhead to a transom, dark slim frames, a recessed
  entry, a **blank fascia band** as a flat colour field (`#8C2F28`, `#1F3A5F`, `#2E2E2E`), glass
  `#2A3338`, bulkhead `#3A3A38` (ESTIMATE). 8.6 m = one tall storey + mezzanine or deep parapet.
- Row 118 is a small retail building; no business is modelled or signed.

### Detail rules across all types (READ, Bay State Road / Back Bay West ACD Standards)

Dormers no wider than two windows; 1/1 sash prevailing, three-part sash on one tall piano-nobile
floor; shutters half the window width (narrow flanking panels); masonry never sheathed; private
walkways scored concrete or brick, never asphalt; iron fences retained, open flat-black ironwork
along the areaway line; simple wrought-iron balconies; small projecting entry hoods scattered.

## Named buildings

| Row | Building | Key facts | Recognisable by |
|---|---|---|---|
| **70, 71** Hotel Commonwealth `way/29650741`, `way/93458629` | 500 Comm Ave, Kenmore Sq, south side; 2003-04, Ahearn Schopfer, 150 rooms; replaced twelve 19th-c. buildings (READ). Row 70 22.0 m (ESTIMATE B+6) on the square, row 71 15.8 m (B+4) wing west: **steps down away from the square** | **mansard with FALSE dormers**; ornament is **cast fibreglass** (crisp, repetitive identical units); facades remodelled after protest (READ). ESTIMATE brick `#A0543C`, cast ornament `#DED7C9`, slate mansard `#3C3E42`; glazed retail and hotel base with a canopy. Storeys from the ladder only. |
| **78** Charlesview | see correction 7. 26.2 m -> B+8 (ESTIMATE). Jacobethan: red brick, pale stone at entrance, string courses and parapet, flattened Tudor-arched or square-headed openings, shaped or crenellated parapet (ESTIMATE from style) | height vs neighbours, shaped parapet, one stone entrance surround. `#9A4E3C`, `#D4CDBD`. Whether 536 Comm and 534 Beacon are one block: NOT RESOLVED |
| **84** Buckminster | 645 Beacon St; 1897 Winslow and Wetherell, built 1897-1902, opened 1 Oct 1900, Guy Lowell finished c.1902 (READ, BLC 2023) | **storeys vary by elevation: 6 on a raised basement at Beacon St, 6 at Kenmore Sq, 5 on a raised basement at the Brookline Ave corner** (the most important thing). Trust OSM 23.7 m (the report's "100 feet" probably includes rooftop radio gear). Wedge, **rounded corner to Kenmore Sq**, built to the sidewalk. Granite base, **red Roman brick** (long thin units, finer coursing), limestone ornament changing by storey; Brookline Ave base painted since 1969; SW back face plain brick with imitation-stucco panels. Beacon St: symmetrical 9 bays, paired quoins on projecting pavilions; Kenmore: 5 bays round the corner + 4 on each return; Brookline Ave: 5-storey bow stacks in bays 1, 4, 6, 9. Arched 2nd-storey openings; 1/1 white aluminium sash; 3-part sash in the tall 3rd-storey windows. Entablature with consoles, metopes, fleur-de-lis, cresting (Kenmore one metal, cresting removed 1938). Beacon entrance boarded with a canopy; Kenmore centre entrance with pilasters, paired columns, suspended awning; Brookline Ave storefront with arched transom; **a 1930s doorway at 21 Brookline Ave stranded below the 1962 raised grade**. Hex: `#9E4F3A`, `#DCD5C6`, granite `#8A8C8A`, painted base `#C8C3B6`, stucco panels `#CFC9BC` (ESTIMATE). Kenmore Sq context: masonry mixed-use 3-6 storeys; 497 Comm Ave (1895, Walker and Kimball) has a rounded corner answering the Buckminster's. |
| **85** Yawkey Center `way/316156069` | 100 Bay State Rd at Deerfield St (Comm Ave flank); Bruner/Cott 2012; 122,000 gsf, FAR 3.8; storeys disputed (BU "6 + full basement" vs architect "4 over a basement" with a double-height dining hall) (READ); reconcile as 6 over a basement with a double-height dining volume (ESTIMATE) | brick, cast stone and **zinc panels** (READ) `#9A5440`, `#CFC8BA`, `#6E7276`; **hinge between scales**, massing visibly steps; **3rd-floor green-roof terrace facing the river**; **lit basement late-night dining and bakery visible at pavement level** (READ) |
| **89** HoJo | 575 Comm Ave, BU residence hall (456 residents, 2001); built as a motor hotel, opened Nov 1963 (150 rooms, 135-car garage); Howard Johnson's 1975; a summer hostel lessee (READ). Architect NOT RESOLVED | **open parking deck at the base** (two tiers), long unbroken horizontal ribbon-window banding reading as a motel, the only mid-century slab in a brick run. ESTIMATE spandrel `#B8B2A6`, deck `#A8A69F`, glass `#36424A` (unsourced) |
| **90** Kenmore Tower `way/29613388` | 566-574 Comm Ave, south side, residential high-rise; 38.4 m -> 12-13 levels, consistent with unit numbers to 11 + penthouse (READ / ESTIMATE). Date, architect, materials NOT RESOLVED | ESTIMATE plain post-war slab, flat roof, low glazed base |
| **92** 580 Comm Ave | see correction 8 | modern mass, glazed commercial ground floor, ten repetitive floors |
| **94** The Towers `way/242272535` | 140 Bay State Rd, BU residence; at least nine floors (floor plans 3-9); **a "West Tower"**: literally multiple towers on a shared base, not one slab (READ). 33.8 m vs ~30 m for 9 + basement: trust the 9-storey count. "Converted hotel" claim NOT confirmed: do not assert | |
| **95** Metcalf | 590 Comm Ave, south side; opened 1983, dedicated 1986; B+5, 60 ft, 280,838 gsf (READ) | three joined masses with different grids and parapets, industrial large-bay proportions; atrium in the old gap between two buildings with **large green pipes running the full height**, visible through glazing `#2E7D4F`; **two-storey HVAC box on the roof** (READ). Architect, facade materials NOT RESOLVED (ESTIMATE buff or red brick infill, steel glazing, precast bands) |
| **100** BU Wheelock `way/277435862` | former School of Education, 605 Comm Ave = Two Silber Way (ESTIMATE equivalence); 15.8 m -> B+4 (Type C scale). Date, architect, storeys, materials NOT RESOLVED | build as Type C with an institutional ground floor |
| **102** Morse Auditorium `way/337210330` | 602 Comm Ave at **Blandford St corner**, south side; **built as Temple Israel for Congregation Adath Israel** (both names right); **Clarence H. Blackall**; designed 1903-05, completed 1906, dedicated 1907; BU since 1967, Morse since 1971; B+3, 21,919 gsf (READ) | **green copper dome** (the only dome on the stretch, a sightline landmark from Kenmore), **salvaged white marble from the Harvard Medical School project**, **heavy vine cover**, Middle Eastern / Byzantine / Egyptian blend, two visible elevations on the corner (READ). `#D8D5CC`, vine `#4E6B3C`, patinated copper `#6F8F7A` (ESTIMATE). 3-level mass + dome (B+3 ~12 m vs OSM 15.8: the dome and drum). Portico and capacity NOT RESOLVED |
| **109** Physics / Biology Research | see correction 9; ESTIMATE B+5 tall floors, plain brick-and-glass lab block, punched grid, rooftop screen `#9A5440` (unsourced) | |
| **116** CILSE | Rajen Kilachand Center, 610 Comm Ave, south side; **Payette**, Thornton Tomasetti; nine floors, ~170,000 gsf, 2017 (READ) | **public faces (north to Comm Ave, west to the open space): glass curtain wall behind vertical GFRC fins ~4 in wide, U-channel, projecting 14 in**; shallow horizontal cuts at each floor infilled with **contrasting grey GFRC**, reading **diagonal at street level**; taut reflective glass; **solid from afar, the gaps open as you approach and close again** (vary fin occlusion with view angle if the engine can); fin spacing changes at a **rounded corner with an 8 mm visible radius**; courtyard faces are large GFRC panels with fritted vertical window bands; **copper panel soffit** on the Comm Ave side (all READ). `#CFCBC2`, cuts `#8E8E8B`, glass `#8FA3AC`, copper `#A6603C` (ESTIMATE). Rises behind the Morse dome from Kenmore (READ). Links to 3-5 Cummington Mall at ground and 3rd floor; entry plaza toward the College of Communication open space (READ) |
| **118** small retail building | 8.6 m, north side, in the Type A run | Type E; no business modelled |
| **125** Sargent | see correction 2; 1957 building. Architect, materials NOT RESOLVED. ESTIMATE flat-roofed brick-and-precast block, punched grid, `#9A5440` / `#CBC5B8` (unsourced) | |

## NOT RESOLVED (collected)

Whether the 31 Type A rows are all Comm Ave frontage (126-137 especially); Kenmore Tower; The
Towers' date and origin; BU Wheelock; Metcalf architect and materials; Physics / Biology Research;
Sargent architect and materials; HoJo architect and materials; Morse portico, capacity, exact date;
Hotel Commonwealth storey counts; Charlesview vs 534 Beacon; bay widths for every type; windows per
bay for A, C, D.

## Sources

- BU IMP 2012: https://www.bu.edu/community/files/2012/08/IMP.pdf
- Buckminster study report 2023: https://content.boston.gov/sites/default/files/file/2023/07/288%20Hotel%20Buckminster%20Study%20Report%20FINAL%20amended_0.pdf
- BLC Fenway report 1984: https://www.bostonpreservation.org/sites/default/files/2018-08/1984%20BLC%20Fenway%20Report-ilovepdf-compressed.pdf
- ACD Standards: https://boston.gov/sites/default/files/file/2025/01/Bay%20State%20Road-Back%20Bay%20West%20UPDATED%20Standards%20and%20Criteria_tcm3-13474_2.pdf ; district page: https://www.boston.gov/historic-district/bay-state-roadback-bay-west
- SAH Archipedia: https://sah-archipedia.org/node/14228 , https://sah-archipedia.org/buildings/MA-01-WB12 , https://sah-archipedia.org/buildings/MA-01-WB5 , https://sah-archipedia.org/node/14232
- Wikipedia: https://en.wikipedia.org/wiki/575_Commonwealth_Avenue , https://en.wikipedia.org/wiki/Morse_Auditorium , https://en.wikipedia.org/wiki/Metcalf_Center_for_Science_and_Engineering
- Payette: https://www.payette.com/projects/a-tale-of-two-facades/ ; BU Facilities CILSE: https://www.bu.edu/facilities/project/center-for-integrated-life-sciences-engineering ; Yawkey: https://www.bu.edu/facilities/project/yawkey-center-for-student-services ; Bruner/Cott: https://brunercott.com/projects/yawkey-center-for-student-services-mariciano-commons/
- BU Housing: https://www.bu.edu/housing/residence/large-traditional-style-residences/the-towers , https://www.bu.edu/housing/residence/east-campus-traditional-brownstones
- Sargent timeline: https://www.bu.edu/sargent/about-us/our-publications/inside-sargent/inside-sargent-2020/a-sargent-timeline
- BU Real Estate: https://www.bu.edu/realestate/commercial ; Harvard Crimson 1986: https://thecrimson.com/article/1986/4/12/boston-u-dedicates-science-complex-pboston-boston

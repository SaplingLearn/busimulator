# b5 chunk 9 (second pass): 40 long-unresolved items

Source: Trov handoff #62, artifact `busim-survey-b5-second-pass-earlier-artifacts` (id 177, v1).
Retries the NOT RESOLVED items from artifacts 159-166 (the b2-b4 batches behind
`landmark-corrections.md` and `street-life-and-night.md`). 40 retried, 32 resolved or advanced.
Documents only, no imagery: every hex is inferred from a material name; where the repo has an
eye-sampled value, the repo value stands.

**The unlock:** BU's Charles River Campus IMPNF 2023-2033, **Tables 3-1 and 3-2** (address, year,
storeys, height in feet, gross floor area), cross-checked against the 7th Amendment IMPNF.

## Intake notes: errors in this artifact (do not carry them forward)

| Claim in artifact 177 | Why it is wrong | Effect |
|---|---|---|
| "Mugar (771) and the Law Tower (765) are immediately WEST of GSU (775)", so the dark brick-infill wall seen "west/centre" is probably Mugar or the Law Tower | Odd numbers fall going EAST: Mugar and the Law complex are EAST of the GSU (checklist: GSU -71.108966, Mugar -71.10801; chunk 8b: GSU is the west end of the Sert group) | The inference that the brick-infill block is on the wrong building is **unsupported**. Keep the built GSU west block until a photo says otherwise. |
| BU Bridge "meets Comm Ave from the SOUTH" | The bridge runs NORTH to Cambridge; Essex St is the south leg (chunk 1, READ OSM) | Ignore "from the south"; the rest of item 27 stands |
| Phase 2A counts (70 lights, 70 trees) imply ~46 m spacing per side | Assumes ~1 mile; the run is 1,042 m (chunk 4, READ OSM longitudes). 70 over two sides of 1,042 m = **~30 m per side** | The lamp conflict with the repo's 25-30 m dissolves. Trees: ~30 m per side of planted Phase 2A trees vs the repo's 8-9 m tree pits (pits may not all hold trees, or east of the bridge is denser): still open. BETA Group says 120+ trees (chunk 11), which would make it ~17 m |

## A. Filed storeys and heights (READ, IMPNF Tables 3-1 / 3-2)

| Address | Building | Row | OSM id | Year | Storeys | Height | GSF |
|---|---|---|---|---|---|---|---|
| 685 | Charles Hayden Memorial / Tsai | 148 | `way/1007090940` | 1938 | B+6+P | 79 ft (24.1 m) | 144,032 |
| 705;725 | CAS | 156 | `way/1007090939` | 1947 | B+6+P | 80 ft (24.4 m) | 133,952 |
| 735 | Marsh Chapel | 162 | `way/1007090937` | 1951 | B+2 | 65 ft (19.8 m) | 18,926 |
| 745-755 | School of Theology (body) | 168 | `way/1007090933` | 1949 | B+6+P | 80 ft (24.4 m) | 116,717 |
| 675 | Stone Science | 143 | `way/1007090941` | 1948 | B+5 | 62 ft (18.9 m) | 55,587 |
| 771 | Mugar | 170 | `way/130209089` | 1966 | B+6+P | 114 ft (34.7 m) | 240,841 |
| 775 | George Sherman Union | 172 | `way/130209090` | 1963 | **B+5** | **60 ft (18.3 m)** | 194,568 |
| 700 | Warren Towers, residential | 147 | `relation/20512578` | 1967 | 18+P | 184 ft (56.1 m) | 386,422 |
| 700 | Warren Towers, podium | 147 | | 1966 | **B+3** | not given | 252,386 |
| 665 | CDS | 138 | `way/277434241` | 2023 | 19 | 305 ft (93.0 m) | 345,000 |
| 925 | Agganis Arena | 196 | `way/102384832` | 2004 | 2L+3 | **67 ft (20.4 m)** | 550,208 |
| 10 Buick St | StuVi 1 | 188 | `way/29927783` | 2000 | B+18 | 195 ft (59.4 m) | 384,988 |
| 33 Harry Agganis Way | StuVi 2 | 198 | `way/155291470` | 2009 | B+26 | 284 ft (86.6 m) | 400,268 |

Resolutions (all READ unless marked):
1. **CAS = B+6+P at 80 ft.** OSM `building:levels=5` reads the facade (ground arcade + four window
   rows). Mass: 6 + penthouse; elevation: 5 visible levels. They do not disagree.
2. **Hayden = B+6+P at 79 ft** (was recorded as 5). SAH: "seven stories tall". Tall arches span
   several floors.
3. **Theology body = B+6+P at 80 ft**; OSM's 49.4 m is the spire / tower. Agrees with chunk 8b.
4. **GSU = B+5 at 60 ft, not 4 storeys.** OSM `way/130209090` levels=4 is wrong or counts only what
   reads from Comm Ave; `facades.json` has 4 floors / 16.0 m.
5. **Warren podium = B+3**, not 4 (15.5 m over 3 is also too tall).
6. **Warren roof screen = a mechanical penthouse up to 25 ft** per tower, 184 -> 215 ft max (READ,
   IMPNF). About two residential storeys, not the "1 to 1.5" read off the rendering.
7. **Hayden + CAS = one 660 ft (201 m) block** (SAH).
8. **Why 79-80 ft**: the local 80 ft limit on this filled land (BU later had it raised to 155 ft);
   the Cram and Ferguson range was built to 80 ft. Stone (62) and GSU (60) sit below. A generative
   rule: one height band and a continuous cornice for the Gothic range.

## B. CDS (corrections to `landmark-corrections.md`)

**Superseded, 25 December 2026: `refs/survey/cds-as-built.md` (from the finished building) wins over this entry.**

| # | Finding | Tag |
|---|---|---|
| 9 | **FIVE stacked "vertical neighbourhoods", one per department, not four** (+ crown). 19 / 5 = ~3.8 floors each, consistent with "shift one bay every 2-3 storeys" | READ (architects' interview, BU Today 2022) |
| 10 | **One shading system: diagonal sun-shading louvres** over triple glazing; no vertical fins in any source. The fin-to-louvre change is mullion expression inside one block, **not a block boundary** | INFERRED |
| 11 | **Eight terraces at the CORNERS** of the step-backs (one faces the city), not strips along a face. Floor numbers unpublished | READ count and corner rule (MCHAP 2024) |
| 12 | **Crown = an event space under a THREE-STOREY OPEN-AIR PAVILION**: a framed void, not a solid rounded mechanical penthouse | READ (MCHAP) |
| 13 | **Podium = 4 storeys above grade** (+ basement) (KPMB "transparent, four-storey base"; Dezeen); STRUCTURE's 5 + basement is the outlier. Ground floor raised for flood protection; a street-level plaza with a bike shelter in front | READ |
| 14 | Facade: transparent and mirroring triple glazing, exposed steel, diagonal louvres, **rust-coloured painted aluminium panels** (nod to brick townhouses) `#9C4A2E` inferred | READ |
| 15 | Programme bands: maths and statistics low, computer science middle, interdisciplinary and public upper; stairs from the lower level to 17 | READ (SAH) |

## C. GSU and the Sert complex

- 16. **GSU abuts Mugar directly**; SAH treats Sherman Union, Mugar and the Law School as one work
  (Sert, Jackson and Gourley, 1961-66) under 765-775 Comm Ave, a "vertical academic enclave". No
  source describes a link structure (INFERRED that none exists). **Intake:** the built GSU has a
  two-storey east link to Mugar; "no link" is an inference from silence, low confidence.
- 17. The brick-infill "third wall type": artifact says "most likely NOT GSU". **Unsupported, see
  the error table above.**
- 18. **Law Tower ventilation panels coloured by orientation: red north and south `#A8322C`, green
  east and west `#3F7A4E`** (READ word, ArchDaily; hexes inferred).
- Inferred hexes: GSU exposed-aggregate concrete `#9B968E`; Mugar / Law dark brick infill `#6B4A3C`.

## D. Warren Towers renovation

- 19. **The podium of parking and retail is NOT part of the renovation** (IMPNF 5.4.2): the garage
  stays as built; work touches tower envelopes, cores, HVAC, lifts, access, podium facade
  restoration. READ.
- 20. **One garage entrance, one separate exit, one loading dock** (BU CPO town hall Nov 2024). No run
  of open decks. READ.
- 21. **A temporary covered walkway runs the full Comm Ave sidewalk, illuminated, out to the inside
  face of the planter kerbs, cross bracing removed at retail entrances, crosswalks and exits, until
  7 August 2028.** If the scene is "now", that is the Comm Ave frontage. READ.
- 22. Renovation 380,200 sf, ~1,800 undergraduates, 102,820 sf land. READ.

## E. Street and network

- 23. **Cycle track discontinuity explained by phase** (READ): Phase 1 (Kenmore to BU Bridge,
  complete 2010): rebuilt streetscape, conventional bike lanes, red-brick paver bands. Phase 2A (BU
  Bridge to Packard's Corner, 2017-19, $20.4 M): raised track both sides. BU East separated lanes:
  proposed only. Phase 3/4 (Packard's to Warren / Kelton): in design. Caveat from the researcher:
  the repo saw the track present at 775 and absent at 755, both east of the bridge, so either the
  boundary is further east than the addresses suggest or Phase 1 built an isolated piece at the
  GSU / Mugar frontage. **Precise termini NOT RESOLVED.** (Intake: chunk 1 places the OSM track from
  -71.1088, i.e. the GSU block, to the bridge; the GSU frontage sits in that stretch.)
- 24. Phase 2A quantities: 70 trees, 70 streetlights, 30 benches, 70 catch basins, 50 manholes,
  18,500 lf kerb, 10,000 sq ft markings, 4,000 tulips (READ). Spacing: see the error table.
- 25. **West of the bridge only** (Phase 2A standard, READ): protected intersections (Boston's
  first), raised crosswalks, bike-only signals, **all intersections accessible with ramps, tactile
  bumps and audible pedestrian signals**, far-side bus stops with boarding islands, transit signal
  priority for the Green Line and route 57. **None of this is established east of the bridge**
  (Phase 1, 2010).
- 26. Stop consolidation west of the bridge: four stops became two (St Paul + BU West = Amory;
  Pleasant + Babcock = Babcock). Already built that way.
- 27. **BU Bridge junction**: bridge ~40 ft wide; ~40,000 cars, 2,000 bikes, two MBTA routes and
  several shuttles a day; MassDOT owns it, **the City operates the signals**; the dominant conflict
  is **right turns off the bridge onto Comm Ave** across the crosswalk; City proposal: **two
  right-turn-only lanes** with a short clearing phase, then a longer phase for pedestrians, bikes and
  through traffic; the bridge's bike lane is an **unprotected centre "pocket" lane between traffic
  lanes** (relocation to the kerb behind flex posts proposed); a splitter island at the Cambridge
  end (READ, Streetsblog 20 Nov 2024). Lane counts and widths NOT RESOLVED.

## F. Props and landmarks

- 28. **Free at Last**: Sergio Castillo, 1975, ~20 ft, **50 doves** (READ). Material NOT RESOLVED by
  this artifact (chunk 3 had Cor-ten on granite, READ Waymarking).
- 29. **Public art on the corridor** (READ, BU CFA register): *Explosions* (Castillo), plaza in front
  of **590** (Metcalf); *Untitled 775* (Gregg LeFevre, epoxy over ferrocement), **GSU plaza**; **Rhett
  Bench** (Virgil Oertle), between BU Beach and the Admissions Center; *Armillary Sphere* (Carl
  Berkowitz) outside COM; **BU Academy mural** (2022) on its **west-facing wall**; *Kaleidoscope*
  mural (2013), **855 Comm Ave parking lot** (survival unknown); *Grow Your Future* (2022, interwoven
  turf strips), **west end of the Booth Theatre plaza, 820**; unidentified works at 871, 775, BU
  Beach / Alpert Mall and 10 Buick St. **No clock and no fountain** on the Charles River Campus in
  the register. Model murals as flat colour fields, no artwork copied.
- 30. Marsh Chapel arcades = "structural arcade cloisters" (SAH): second source. READ.
- 31. Flanking towers = "miniature tourelle-like towers"; the range's design source is the Palais des
  Papes at Avignon. READ.
- 32. Cram and Ferguson with Coolidge, Shepley, Bulfinch and Abbott; **Indiana limestone**
  (`#D6CDB6` inferred); Marsh Chapel glass by the Charles Connick Studio. READ.

## Still NOT RESOLVED after a second attempt (23)

CAS arcade arch count; Hayden west wing arches (3 or 4); Marsh Chapel eave vs ridge (65 ft whole);
plaza tower heights (host buildings now anchored at 80 ft); GSU bay and column counts; GSU east /
west elevations, north wing and roof terrace; which floors carry the CDS terraces; every building at
night; Warren's finished entrance; the junction-by-junction signal table; bus stop positions
Kenmore to the bridge (route 57 documents name none on Comm Ave); Kenmore Square lane arrangement;
left-turn pockets east of the bridge; cycle track termini; bike-share docks other than Warren's;
wayfinding signs; BU Beach lighting; signalled pedestrian crossings at the stops; MACRIS (a JS app,
unreachable; nothing here is individually on the National Register); Free at Last material; food
truck pitch and outdoor clock (none in any register).

The researcher's visual-survey priorities: GSU front square-on (bays, brise-soleil, storeys); the
Mugar / Law / GSU seam; CAS arcade end to end; Hayden west wing; each plaza spire with its base;
CDS and the others at night; lamp and tree spacing paced on one block each side of the bridge; the
cycle track termini; each junction (signals, fence breaks, pockets, crossings); bus stops; push
buttons east of the bridge; BU Beach; wayfinding; Free at Last close up; the three murals.

## Sources

- BU IMPNF 2023-2033: https://www.bu.edu/community/files/2022/11/2023-2033-BU-CRC-IMPNF.pdf ; 7th Amendment: https://www.bu.edu/community/files/2024/02/BU-IMPNF-for-Renewal-7th-Amendment.pdf
- SAH Archipedia: https://sah-archipedia.org/node/14232 , https://sah-archipedia.org/buildings/MA-01-WB15 , https://sah-archipedia.org/buildings/MA-01-025-0002
- BU Today architects' interview: https://www.bu.edu/articles/2022/architects-of-bu-data-science-building-explain-their-design ; KPMB: https://www.kpmb.com/boston-university-data-sciences-center/ ; MCHAP 2024 projects page
- Boston Planning, Warren Towers: https://www.bostonplans.org/projects/development-projects/warren-towers-renovation ; BU CPO town hall: https://www.bu.edu/cpo/files/2024/11/WT-Town-Hall-Presentation_07Nov24.pdf
- boston.gov: https://www.boston.gov/node/12331 , https://www.boston.gov/departments/transportation/project/commonwealth-avenue-bu-east-bike-lanes ; BU Today 2019: https://bu.edu/articles/2019/comm-ave-makeover-nears-completion
- Streetsblog Mass, BU Bridge area, 20 Nov 2024
- BU CFA public art: https://www.bu.edu/cfa/featured-work/bu-public-art/ ; BU Today Free at Last: https://www.bu.edu/today/close-ups/2015/free-at-last-marsh-plaza
- ArchDaily, Sert's Boston buildings (Law Tower panel colours)

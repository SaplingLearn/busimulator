# b5 chunk 8c: rows 11 to 28, east of Kenmore (Charlesgate West to Kenmore Square)

Source: Trov handoff #61 (arrived during intake, starts "TO BUILDER:"), artifact
`busim-survey-b5-rows-11-to-28-east-of-kenmore` (id 176, v1). The last of the eight chunks.
Documents only; no imagery of any kind.

## Corrections this chunk makes

| | Claim | Status |
|---|---|---|
| To #59 (chunk 8a ladder) | **The height ladder is circular.** Across these 18 rows there are only five heights (12.0, 12.2, 15.6, 17.7, 33.8), four repeating 3-6 times; 12.2 m = 40 ft 0 in, 15.6 m = 51 ft 2 in, 17.7 m = 58 ft 1 in. The OSM heights were back-computed from storey counts, so the ladder always "confirms" them. Still holds against an independent figure (481-483 Comm Ave filed 5 floors + basement = 6 levels = 17.7 m, READ, BU Housing). **Use it as a decoder, not as confirmation; a filed height wins.** | Current |
| To the researcher's own brief | "East of Kenmore is Back Bay proper with different protections": wrong. The Back Bay district stops at Charlesgate; Charlesgate West to Kenmore is in the **Bay State Road / Back Bay West ACD** (1979), the same district as Bay State Rd and the campus core; its Part III is titled "Commonwealth Avenue" (READ). **Types A, C, D extend east of Kenmore. Reuse the assets.** | Current |

## How this stretch differs from the campus stretch

- **There is NO streetcar reservation east of Kenmore.** The Green Line is underground from Kenmore
  eastward; the B branch surfaces at the Blandford St portal WEST of the square (READ, Wikipedia).
  No tracks, no poles, no wire, no platforms east of Kenmore: **all median hardware stops dead at
  the square.** (Intake: already true in the build and already in `refs/survey/sidewalks.json`.)
- Instead a **central green**: the Mall's terminal **Kenmore Block**, about **one acre** of lawn,
  trees and brick plazas, west of Charlesgate (READ, Boston Parks). **Currently a construction
  site**: reconstruction began Dec 2025, closed until fall 2026, two trees removed (READ). Width,
  paths, species, counts NOT RESOLVED. (sidewalks.json gives the Mall about 30 m wide on the block
  east of here.)
- **Flip bowfront to flat.** The documented 1895-97 architect-designed stock here is FLAT-FRONTED
  terrace work; SAH names the bowfront only as what these houses are NOT (READ). Bows become a
  minority. Reversal of the Type A default west of Kenmore.
- **Mansards on this block are 2003, not Victorian.** The only mansard is Hotel Commonwealth (500
  Comm Ave, 2003-04, Ahearn Schopfer, false dormers, cast-fibreglass ornament; replaced twelve 19th-c
  buildings) (READ). Historic fabric has flat roofs behind parapets and gables. (The ACD text does
  discuss mansards district-wide, so "no mansards" is not absolute across the district.) The
  researcher notes no row in 11-28 is tall enough to be the hotel; the checklist has it as rows 70
  and 71 (chunk 8a).
- Ground floors shift from commercial at the Kenmore end to residential eastward (ESTIMATE from READ
  context: Kenmore Sq lined with 3-6 storey masonry mixed-use; the ACD forbids commercial changes
  above the main floor).
- Front ground: shallow **railed areaway** with a small planted strip, **masonry stoops retained**,
  flat-black wrought and cast iron (READ, ACD). Not deep gardens, not a zero-setback commercial line.
- **Two rounded corners frame the Kenmore end**: 497 Comm Ave (Charles Rollins House, 1895) with a
  round corner and **conical roofs**, answering the Buckminster across the square (READ). Architect:
  Walker and Kimball (SAH) vs Arthur H. Vinal with Charles Howard Walker (Texas Tech): NOT RESOLVED.
- **The east end is elevated highway**: at Charlesgate the avenue meets the **Bowker Overpass**;
  **Charlesgate Park is a 10-acre site under and around it** (READ). Mature black locust at Beacon
  St / Charlesgate East; a nearby proposed palette of red maple, serviceberry, yellow birch, eastern
  redbud, American beech, black tupelo, swamp white oak (READ; not the Mall's species).
- Twelve buildings gone at the west end (Hotel Commonwealth) and six more across the square (533
  Comm Ave project) (READ): the plot rhythm breaks into long modern frontages at Kenmore.

## Types as applied here

| Type | Height | Levels | Description | Tag |
|---|---|---|---|---|
| **A-east** | 17.7 m | B+5 | Type A unchanged in size and material, but **FLAT front by default**, bows a minority (more on the earlier Federal Revival houses); flat roof, projecting cornice, raised basement, areaway, stoop retained; red brick, limestone trim and sometimes limestone sash | READ / ESTIMATE |
| **C-east** | 15.6 m | B+4 | A-east minus a storey (90-92 Bay State Rd and 517-521 Beacon St filed 4 + basement, READ). One footprint spanning 2-3 numbers is the norm here (461-471, 481-483, 485-487, 495/497) | READ |
| **D-east** | 12.0-12.2 m | B+3 | Jacobethan, Anglo-Dutch and Georgian Revival; octagonal and oriel bays; **Flemish and Dutch gables**. **The tagged 12.0-12.2 m is probably the EAVES or CORNICE of a gabled front: ADD 2.5 to 4 m OF GABLE ABOVE IT**, or the district's signature silhouette is lost | READ (style); ESTIMATE (gable height) |
| **E** (new, VARIANT) | not filed | | Richardsonian Romanesque speculative row of 1891 (461-471 Comm Ave, Samuel Dudley Kelley, six houses): rough-faced masonry, round arches, heavy lintels, **deliberately varied bay rhythm and parapet line, no shared cornice datum**. The standard reference says they "lack unity as a group or as single units": **non-uniformity is the brief, not an error**. Offered as a variant for rows 11-16, not an assignment | READ (building); ESTIMATE (mapping) |
| **F** (new) | | at least 6 | 1915-16 masonry apartment block (460 and 492 Comm Ave, Blackall, Clapp and Whittemore): full-width flat facade, no stoop, no areaway, one recessed entrance, regular punched grid, storefront or lobby band, flat roof with a corbelled or stone-capped parapet. Scale NOT RESOLVED | READ / ESTIMATE |
| **G** (new) | 33.8 m | 9 storeys | 1920s hotel block: Myles Standish Hall only | READ |

### Row to type (by height class; addresses and side are NOT in the CSV)

| Row | h | Type | | Row | h | Type |
|---|---|---|---|---|---|---|
| 11 | 12.0 | D-east (or E) | | 20 | 12.0 | D-east, Phi Sig Kappa (see below) |
| 12 | 12.2 | D-east (or E) | | 21 | 12.0 | D-east |
| 13 | 15.6 | C-east (or E) | | 22 | 12.2 | D-east |
| 14 | 12.0 | D-east (or E) | | 23 | 17.7 | A-east or F |
| 15 | 12.0 | D-east (or E) | | 24 | 15.6 | C-east |
| 16 | 12.2 | D-east (or E) | | 25 | 17.7 | A-east or F |
| 17 | 15.6 | C-east | | 26 | 33.8 | **G, Myles Standish Hall** |
| 18 | 12.2 | D-east | | 27 | 17.7 | A-east or F |
| 19 | 12.0 | D-east | | 28 | 15.6 | C-east |

Ten B+3, four B+4, three B+5, one tall. Rows 11-16 are the best candidates for the Type E group
(ESTIMATE, low confidence).

### Colours (all INFERRED FROM READ MATERIAL NAMES, no imagery; resample before final)

| Element | Source wording | Hex |
|---|---|---|
| Brick body | "red brick" (485-487); "red Roman brick" (Buckminster) | `#A05340` |
| Limestone trim and sash | "white limestone trim and window sash" (485-487) | `#DCD7C9` |
| Cast stone (Myles Standish) | "cast stone" | `#CFC8B8` |
| Granite base (Myles Standish) | "granite" | `#8E9093` |
| Rough masonry, Type E | none named: placeholder brownstone, flag it | `#6E5341` |
| Ironwork | "wrought and cast iron fences" | `#1C1C1C` |
| Copper flashing and bays | district material | `#5F8C7B` |

## Myles Standish Hall, row 26 (`way/29557600`)

- **610 Beacon St**, at the fork of Beacon St and Bay State Rd, immediately east of Kenmore Sq; does
  not front Comm Ave (READ).
- Built 1925-26, opened as the **Myles Standish Hotel** in 1928; BU bought it 1949 (men's dorm for
  returning GIs) (READ).
- **Architect Arthur H. Bowditch** (READ, Boston Preservation Alliance), the same architect as the
  CFA Admiral Building (chunk 8b) and the 1910-11 Peerless garage at 642-660 Beacon. **Miller Dyer
  Spears is the 2016-18 renovation architect: do not conflate.**
- **Nine storeys** (ground floor + eight residential; ninth-floor stonework band; suite 818) (READ).
  33.8 m / 9 = **3.76 m per storey**: the residential ladder does NOT apply (double-height ground
  floor and mezzanine) (ESTIMATE arithmetic).
- Massing (READ, compatible): **a sharp point like a SHIP'S PROW** at the Bay State Rd / Beacon St
  fork; an **E-shaped plan** with deep light courts (whose alcoves trapped moisture). Model a wedge
  with its acute corner aimed west-south-west into the fork, two deep light courts off the long
  side, three wings off a spine. 204,000 gsf, about 700 beds (730 earlier) (READ).
- Brick over a **granite base** with **cast stone**; concealed metal supports (READ). Brick colour
  NOT RESOLVED (could be buff or tapestry): `#A05340` / `#8E9093` / `#CFC8B8` inferred.
- **Flat WHITE roof** behind a parapet (2016-18 heat-island measure, READ); a **stone band at the
  ninth floor** as the crowning element rather than a bracketed cornice (ESTIMATE from READ).
- **Restored two-storey storefronts** at floors 1-2 (removed 1949, rebuilt), main entrance on Beacon
  St and a secondary on Bay State Rd, both rebuilt to the original design **with a canopy** (READ).
  Frontage type only, no names.
- Renovation 2016-18 (~$130 M; up to 65 % of masonry replaced, one wall rebuilt; 2019 Tsongas Award);
  the surrounding intersection, sidewalks, a park plaza and bike paths were rebuilt (READ): the
  public realm round row 26 is 2018 fabric.
- Myles Annex (former Grahm Junior College admin building, annexed 1979, integrated 2018): a lower
  adjoining footprint next to row 26 is probably it (READ / ESTIMATE).

## Phi Sig Kappa, row 20 (`relation/9712515`)

- **The MIT chapter, not BU's** (READ). 485-487 Comm Ave, mail address 487; "two adjacent buildings"
  = 485 and 487 (READ).
- **Architecturally distinct, not a type house**: **1897, R. Clipston Sturgis**; a **paired dwelling
  reading as ONE grand house** across two addresses; terrace-house transcription with **Anglo-Dutch
  accents from Stuart London via Richard Norman Shaw**; **red brick with white limestone trim AND
  WHITE-painted window sash** (the white sash is called out; most of the block reads darker) (READ,
  SAH MA-01-WB2). Practically: flat brick front with Dutch / Flemish gables, possibly a shaped
  parapet, banded openings, small-paned sash (ESTIMATE). Basement kitchen, twenty rooms (READ). A
  small park outside (READ).
- **Conflict:** CSV 12.0 m (B+3) vs the type expectation B+4. Storeys NOT RESOLVED (six attempts).
  Give both; **trust 12.0 m for the cornice line and add a gable above it**.

## NOT RESOLVED

Which side of Comm Ave each row is on and any row-to-address mapping (the big one); storeys for
485-487 and 461-471; storeys, heights, footprints of 460 and 492; Myles Standish brick colour and
roofline; Kenmore Block width, paths, species, counts; 497 Comm Ave architect; Back Bay Houses pages
returned client errors.

## Sources

- ACD Standards: https://boston.gov/sites/default/files/file/2025/01/Bay%20State%20Road-Back%20Bay%20West%20UPDATED%20Standards%20and%20Criteria_tcm3-13474_2.pdf ; district: https://www.boston.gov/historic-district/bay-state-roadback-bay-west , https://www.boston.gov/node/3231
- Buckminster study report: https://content.boston.gov/sites/default/files/file/2023/07/288%20Hotel%20Buckminster%20Study%20Report%20FINAL%20amended_0.pdf
- SAH Archipedia: https://sah-archipedia.org/node/14228 , https://sah-archipedia.org/buildings/MA-01-WB2 , https://sah-archipedia.org/buildings/MA-01-WB5
- Back Bay Houses: https://backbayhouses.org/samuel-dudley-kelley/
- BU Housing: https://www.bu.edu/housing/residence/east-campus-traditional-brownstones/481-483-commonwealth-avenue , https://www.bu.edu/housing/residence/east-campus-traditional-brownstones
- Myles Standish: https://bostonpreservation.org/advocacy-project/myles-standish-hall , https://en.wikipedia.org/wiki/Myles_Standish_Hall , https://www.bu.edu/sustainability/projects/610-beacon-street , https://www.bu.edu/bostonia/2016/myles-standish-to-get-major-reconstruction , https://theclio.com/entry/86828
- MIT Phi Sigma Kappa: https://web.mit.edu/psk/aboutus , https://phisig.mit.edu/house ; BU Today 2018: https://www.bu.edu/articles/2018/burglaries-at-mit-fraternities-in-kenmore-area-puts-bu-on-alert
- Texas Tech 497 Comm Ave: https://exhibits.lib.ttu.edu/s/openarch/item/46123
- Kenmore Block: https://www.boston.gov/departments/parks-and-recreation/project/commonwealth-avenue-kenmore-block-improvements
- Charlesgate trees: https://boston.gov/sites/default/files/file/2022/03/CharlesgateTrees_Combined.pdf
- Wikipedia Green Line B branch: https://en.wikipedia.org/wiki/Green_Line_B_branch

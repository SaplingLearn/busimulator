# b5 chunk 10 (second pass): buildings, and the height column decoder

Sources: Trov handoff #63, artifact `busim-survey-b5-second-pass-buildings` (id 178, v1), and
artifact `busim-survey-b5-height-column-decoder` (id 180, v1, announced in handoff #64; verified
by the coordinator against the CSV). Filed figures are BU's own Article 80 / IMP filings: 2010 IMP
Amendment (Tables 4-1, 4-2), 2013 IMP (Tables 3-3, 3-4, 3-9), 2023-2033 IMPNF (Tables 3-1, 3-2).
Documents only; every hex inferred from a material name (prefer `facades.json`).

## 1. The height column is mostly NOT a height (read first)

`refs/survey/building-checklist.csv` column `height_m_from_osm`: 205 rows, only 44 distinct values,
17.7 m appears 53 times. **174 of 205 rows (84.9 %) sit exactly on one of three series with a 3.6 m
step**: a transform of the OSM `building:levels` tag, not a measurement (READ, arithmetic on the CSV;
re-run at intake with the same counts: A 83, B 61, C 30, real 31).

| Series | Formula | Values | Rows | Decode |
|---|---|---|---|---|
| A | h = 3.6 L + 1.4 | 5.0, 8.6, 12.2, 15.8, 19.4, 23.0, 26.6, 30.2, 33.8, 37.4 | 83 | L = (h - 1.4) / 3.6 |
| B | h = 3.6 L + 3.3 | 10.5, 14.1, 17.7 | 61 | L = (h - 3.3) / 3.6 |
| C | h = 3.6 L + 1.2 | 12.0, 15.6, 19.2 | 30 | L = (h - 1.2) / 3.6 |

L is the OSM `building:levels` tag: conventionally above-ground floors, **excluding basements and
attics**. It is not BU's filed floor count.

### CORRECTION BLOCK: the ladder

| Handoff | Rule | Status |
|---|---|---|
| #59 (chunk 8a) | levels = h / 3.0 for the residential rows | **Valid only for REAL heights.** On series values it overstates by 1-2 levels (17.7 m -> 6 by /3.0, but 4 by decoding) |
| #61 (chunk 8c) | the ladder is circular; decoder only | Right in principle; the series analysis is the mechanism |
| #63 / artifact 180 | decode series values to L; use real tags as heights; **a filed figure beats both** | **Current** |

### The rule for builders

1. Row has a **filed figure** (tables below) -> use the filed height and storeys. Always.
2. Row's value is a **series value** (A, B, C) -> it is a level count. Build L above-ground storeys
   (plus a raised basement where the type has one) at a floor height that suits the type; the metres
   in the column mean nothing.
3. Row's value is **unique** (31 rows below) -> a real OSM height tag; use it, but a filed figure
   still wins (several are known wrong: 168, 170, 172, 156).

### Decoded rows (intake, from the CSV)

| Series | CSV value (m) | Decoded OSM levels | Rows |
|---|---|---|---|
| A | 5.0 | 1 | 182 |
| A | 8.6 | 2 | 45, 63, 65, 118, 120, 145, 167, 171, 173, 177, 178, 179, 184, 186, 187, 189, 192, 193, 194, 199, 200, 202, 203, 205 |
| A | 12.2 | 3 | 6, 9, 12, 16, 18, 22, 42, 47, 53, 55, 56, 59, 64, 67, 91, 103, 130, 165, 166, 169, 204 |
| A | 15.8 | 4 | 61, 71, 86, 100, 102, 125, 148, 152, 175, 176, 180, 181, 183, 190, 191, 195, 197, 201 |
| A | 19.4 | 5 | 66, 109, 143, 160, 174 |
| A | 23.0 | 6 | 69, 73, 74, 75, 76, 85, 185 |
| A | 26.6 | 7 | 32, 116 |
| A | 30.2 | 8 | 89 |
| A | 33.8 | 9 | 26, 94, 159 |
| A | 37.4 | 10 | 92 |
| B | 10.5 | 2 | 151, 154, 157 |
| B | 14.1 | 3 | 43, 48, 51, 54, 57 |
| B | 17.7 | 4 | 23, 25, 27, 30, 34, 35, 36, 37, 38, 44, 46, 49, 50, 52, 58, 60, 68, 72, 96, 97, 98, 99, 101, 104, 105, 106, 108, 112, 114, 117, 119, 121, 122, 123, 124, 126, 127, 128, 129, 131, 132, 133, 134, 135, 136, 137, 139, 140, 141, 142, 146, 149, 153 |
| C | 12.0 | 3 | 5, 11, 14, 15, 19, 20, 21, 113, 115 |
| C | 15.6 | 4 | 1, 2, 3, 4, 7, 8, 10, 13, 17, 24, 28, 33, 40, 41, 107, 110, 111, 144 |
| C | 19.2 | 5 | 150, 158, 163 |
Note the type scheme in chunk 8a collapses: Type A (17.7, series B) and Type C (15.6 / 15.8, series
C / A) **both decode to 4 OSM levels**; the 3.3 vs 1.2 / 1.4 constants are only a roof allowance in
the encoding. Type D (12.0 / 12.2) = 3 levels; Type E (8.6) = 2; Type B (23.0) = 6. The chunk 8b C2
units 151, 154, 157 (10.5, series B) = **2 levels**, not 3 (155 is a real 10.4 m tag).

### The 31 rows with real height tags

The artifact's table lists 30; **row 83 (9.2 m) is also a real tag** (intake check).

| Row | Name | OSM id | h (m) |
|---|---|---|---|
| 29 | Kenmore Abbey Apartments | `way/29718583` | 32.4 |
| 31 |  | `way/29715163` | 16.7 |
| 39 |  | `way/814049074` | 16.7 |
| 62 | Fenway Park | `relation/18354422` | 46.0 |
| 70 | Hotel Commonwealth | `way/29650741` | 22.0 |
| 77 |  | `way/29745294` | 14.2 |
| 78 | Charlesview | `way/29806578` | 26.2 |
| 79 |  | `way/29626354` | 14.6 |
| 80 | Whoop | `way/1188211556` | 34.6 |
| 81 |  | `way/485214630` | 15.7 |
| 82 |  | `way/29627896` | 17.2 |
| 83 |  | `way/485214631` | 9.2 |
| 84 | Boston Hotel Buckminster | `way/286531247` | 23.7 |
| 87 |  | `way/29802508` | 10.4 |
| 88 |  | `way/485214628` | 9.3 |
| 90 | Kenmore Tower | `way/29613388` | 38.4 |
| 93 | Questrom School of Business | `way/256604722` | 41.6 |
| 95 | Metcalf Science Center | `way/29638497` | 20.7 |
| 138 | Center for Computing & Data Sciences Building | `way/277434241` | 94.0 |
| 147 | Warren Towers | `relation/20512578` | 61.1 |
| 155 |  | `way/1189253163` | 10.4 |
| 156 | College of Arts and Sciences | `way/1007090939` | 42.2 |
| 161 |  | `way/1007090938` | 4.1 |
| 162 | Marsh Chapel | `way/1007090937` | 37.1 |
| 164 |  | `way/1007090934` | 4.1 |
| 168 | School of Theology | `way/1007090933` | 49.4 |
| 170 | Mugar Memorial Library | `way/130209089` | 23.4 |
| 172 | George Sherman Union | `way/130209090` | 16.2 |
| 188 | Boston University Student Village | `way/29927783` | 59.1 |
| 196 | Agganis Arena | `way/102384832` | 26.7 |
| 198 | Student Village Phase Two | `way/155291470` | 82.1 |
Known wrong against filed figures: 168 (49.4 = the tower; body 80 ft), 170 (23.4; filed 114 ft),
172 (16.2; filed 60 ft), 156 (42.2; filed 80 ft). Row 90 (38.4 m) may sit on the wrong building
(see below).

## 2. Filed heights by row (the list to build from)

All READ from BU filings unless marked. B = basement, P = penthouse, 2L = two lower levels.

| Row | OSM id | Address / building | Filed | Height to build | Note |
|---|---|---|---|---|---|
| 26 | `way/29557600` | 610 Beacon St, Myles Standish | 1926, B+9, **80 ft** | **24.4 m**, roof penthouses to ~27.4 m (90 ft, Article 80 post-renovation max) | CSV 33.8 = 9 levels |
| 85 | `way/316156069` | Yawkey Center, 100 Bay State Rd | 6 + full basement (BU) / 4 over a basement (architect) | from chunk 8a | |
| 89 | `way/316156067` | 575 Comm Ave, HoJo | 1963, **B+8**, 87,619 gsf; filed 60 ft is an error | **24-26 m (78-84 ft) ESTIMATE**; two parking levels + 7 room floors supported, not proven | CSV 30.2 = 8 levels |
| 92 | `way/29952155` | 580 Comm Ave | 2004, B+11, **116 ft** | **35.4 m** | BU gives it no name: label by address |
| 94 | `way/242272535` | 140 Bay State Rd, The Towers | **1958**, B+9, **79 ft 2 in** (2013) / 80 ft (2010), 128,887 gsf | **24.1 m**; one height for the address: ESTIMATE equal-height wings | CSV 33.8 = 9 levels, a **10 m error** |
| 95 | `way/29638497` | 590 Comm Ave, Metcalf | 1983 conversion, B+5, **60 ft**, 280,838 gsf | **18.3 m** + the 2-storey rooftop HVAC box | 20.7 is a real tag but loses |
| 102 | `way/337210330` | 602 Comm Ave, Morse | B+3 (no height) | chunk 8a | |
| 116 | `way/337489367` | 610 Comm Ave, CILSE | 9 floors | chunk 8a | |
| 125 | `way/29579939` | 635 Comm Ave, Sargent | 1957, **B+7, 75 ft**; 113,621 gsf (2013), 100,338 (2023) | **22.9 m**; the OSM way is almost certainly only the low front wing (ESTIMATE): model the main block separately | CSV 15.8 = 4 levels |
| 138 | `way/277434241` | 665, CDS | 2023, 19, 305 ft | 93.0 m | |
| 143 | `way/1007090941` | 675, Stone Science | 1948, B+5, 62 ft | 18.9 m | |
| 147 | `relation/20512578` | 700, Warren Towers | towers 18+P **184 ft**, penthouse up to **25 ft** -> **215 ft**; podium **B+3** | towers 56.1 m + penthouse to 65.5 m; podium 3 storeys | |
| 148 | `way/1007090940` | 685, Hayden | 1938, B+6+P, 79 ft | 24.1 m | already built |
| 156 | `way/1007090939` | 705;725, CAS | 1947, B+6+P, 80 ft | 24.4 m | already built (21.6 + top storey) |
| 158 | `way/1189253161` | 704 Comm Ave, Alden Hall | 1910, B+5, **54 ft** | **16.5 m** | CSV 19.2 = 5 levels; 8b's "trust OSM 19.2" is withdrawn |
| 159 | `way/29581513` | 6-8 St Mary's St, Photonics | 1996, **B+9 on a 3-storey base, 162 ft 6 in**, 289,059 gsf; CannonDesign | **49.5 m** | CSV 33.8 = 9 levels, **16 m error**, the largest |
| 162 | `way/1007090937` | 735, Marsh Chapel | 1951, B+2, 65 ft | 19.8 m | |
| 163 | `way/1189253159` | 718 Comm Ave, LNG | 1910, B+5, **58 ft** | **17.7 m** | CSV 19.2 = 5 levels |
| 166 | `way/1235201680` | 730, Eng. Manufacturing Annex | 1930, B+3, 36 ft | **11.0 m** | CSV 12.2 = 3 levels; 8b's "build 12.2" withdrawn |
| 167 | `way/1235201681` | 736-738 | 1939, B+1, 15 ft | 4.6 m (low ancillary) | CSV 8.6 = 2 levels |
| 168 | `way/1007090933` | 745-755, Theology body | 1949, B+6+P, 80 ft | 24.4 m (tower above) | already built |
| 169 | `way/468538536` | 742 | 1960, B+2, "15 ft" (impossible on 73,119 gsf) | 3 OSM levels (~11 m ESTIMATE) | |
| 170 | `way/130209089` | 771, Mugar | 1966, **B+6+P, 114 ft**, three filings | **34.7 m from the Bay State Rd grade**; ~6 storeys + penthouse above the Comm Ave plaza | the 23.4 m tag = 6 levels from the plaza side. **Mugar's gap is resolved** |
| 171 | `way/29513001` | 750, EPIC | 1929, B+2, 26 ft | 7.9 m | CSV 8.6 = 2 levels |
| 172 | `way/130209090` | 775, GSU | 1963, **B+5, 60 ft** | **18.3 m** | real tag 16.2 loses |
| 173 | `way/29922737` | 1 University Rd, BU Academy | **3 storeys, 46 ft**, 55,646 gsf | **14.0 m** | CSV 8.6 = 2 levels |
| 174 | `relation/65269` | 808, Peter Fuller | 1928, **B+6+P, 77 ft** | **23.5 m, 6 storeys + penthouse** | "five" = the interior ramp serves to floor 5 |
| 175 | `way/825285416` | 820, Booth | SB+B+4, 65 ft (IMPNF); architect ~57 ft | 17.4 m (chunk 8b) | |
| 177 | `way/985664753` | 830-846 | 1920, B+2, 22 ft | **6.7 m** by the rule (flag: low for a showroom) | CSV 8.6 = 2 levels |
| 180 | `way/29680728` | 855, CFA | 1919, B+5, 81 ft | 24.7 m | |
| 183 | `way/29939094` | 871, CGS | 1924, "5 storeys, 43 ft" in all three filings (impossible) | **17-20 m (55-65 ft) ESTIMATE, 4-5 levels** | CSV 15.8 = 4 levels |
| 185 | `way/29822911` | 881 | 1926, **B+7, 95 ft** | **29.0 m** | CSV 23.0 = 6 levels; 8b's "trust OSM 23.0" withdrawn |
| 187 | `way/1189678819` | 888 / 890 | B+3 50 ft / B+3 45 ft | 15.2 / 13.7 m | |
| 189 | `way/1189678825` | 900 | 1916, B+3, 40 ft | 12.2 m | |
| 190 | `way/102385045` | 915, FitRec | 2004, B+4, 55 ft | 16.8 m | |
| 191 | `way/29932285` | 910 | 1938, B+3, 45 ft | 13.7 m | |
| 193 | `way/29823830` | 916-922 | 1940, 2 storeys, 40 ft | 12.2 m | |
| 195 | `way/1189678822` | 928, SHA | 1949, **3 storeys, 40 ft**, 28,376 gsf (IMPNF 2023 only) | **12.2 m** | CSV 15.8 = 4 levels |
| 196 | `way/102384832` | 925, Agganis | 2004, **2L+3, 67 ft** | **20.4 m** above grade | real tag 26.7 loses |
| 197 | `way/300843497` | 930-940 front | 1916, B+3, 61 ft | 18.6 m | |
| 188 | `way/29927783` | 10 Buick St, StuVi 1 | 2000, B+18, 195 ft | 59.4 m | |
| 198 | `way/155291470` | 33 Harry Agganis Way, StuVi 2 | 2009, B+26, 284 ft | **86.6 m** (filed beats CTBUH 99 m) | |
| 200 | `way/408045401` | 949 | 1916, B+2, 28 ft | 8.5 m | |
| 202 | `way/29630322` | 971-975 | 1919, B+3, 43 ft | 13.1 m | |
| 203 | `way/408045393` | 985 | 1920, 2 storeys, 30 ft | 9.1 m | |
| 201 | `way/29827118` | ~950 Comm Ave (Brookline), a tire dealership today (READ that it exists; match ESTIMATE) | not BU | 4 OSM levels; at ~12 ft service floors ~14.6 m ESTIMATE | the "too tall for a tire store" conflict dissolves |
| 204 | `way/29941560` | ~966, unidentified | not BU | 3 OSM levels, ~11.0 m ESTIMATE | |

By address only (no row matched): 617-619-621 B+4 51 ft 4 in; 625 and 627-629 B+4 48 ft; 541 Comm
B+6 70 ft; 481-483 Comm 5 + basement (chunk 8a / 8c).

## 3. Building answers (artifact 178)

| Building | Finding | Tag |
|---|---|---|
| **Metcalf, 590** | A **1910s loft**, the regional distributor for a tire and battery firm; **converted 1983 by John Carl Warnecke** for the BU Science Center. B+5, 60 ft. Original architect NOT RESOLVED. Brick `#8E5346`, trim `#B9AFA2`, HVAC box `#9A9A96` (inferred) | READ (SAH MA-01-WB16, BU Today) |
| **Sargent, 635** | 1957, B+7, 75 ft; the OSM way is probably only the low front wing. Architect, materials NOT RESOLVED | READ / ESTIMATE |
| **Wheelock, 605 / Two Silber Way** | absent from all three BU filings (renaming). 4 OSM levels; ESTIMATE ~50-56 ft. Everything else NOT RESOLVED | NOT RESOLVED |
| **The Towers, 140 Bay State Rd** | 1958, B+9, 79 ft 2 in; floor plans 2 and 3-9; how many towers NOT RESOLVED (one filed height: ESTIMATE equal wings) | READ |
| **Kenmore Tower, row 90** | The 29-storey scheme is **One Kenmore Square by Studio Gang, 299 ft**, PDA filed 15 Aug 2019, **still pending** (also 28 storeys / 300 ft / 389 rooms on a tracker, developer Mark Kenmore LLC). Not the approved Related Beal project at 533-541 Comm Ave (the WHOOP building). **The existing building at 560-574 is a ~1954 commercial block or a single-storey bank**, so row 90's 38.4 m geometry may be attached to the wrong building. Model the existing low-rise; check row 90 before modelling | READ / NOT RESOLVED |
| **580 Comm Ave** | 2004, B+11, 116 ft; retail below, graduate housing above (220 units); no name, no architect in BU's filings | READ |
| **Mugar, 771** | 114 ft wins (three filings); four outdoor faces: Comm Ave entry courtyard, an interior courtyard shared with GSU, the Bay State Rd frontage (low side, basement above grade), the east entry from Campus Walk (Klopfer Martin). Facade ESTIMATE exposed-aggregate precast + cast-in-place concrete (carried from SGH's Law Tower page) `#A8A49B`, `#99968E` | READ / ESTIMATE |
| **Photonics, 6-8 St Mary's** | **CannonDesign**; **nine storeys rising above a three-storey base**; 162 ft 6 in; **roofline: four symmetrical towers, each with a distinctive crown** (form not described; ESTIMATE open or latticed caps); suspended steel-and-glass entry canopy, granite entry stairs `#8E8E88`; fibre-optic sign at the entrance = a lit band, no lettering. Main cladding NOT RESOLVED | READ |
| **CGS, 871** | 1924; "5 at 43 ft" reproduces in three filings (error); original use and architect NOT RESOLVED (probably auto row). Brick `#96594A`, trim `#C9C0B0` inferred from type | READ / NOT RESOLVED |
| **SHA, 928** | 1949, 3 storeys, 40 ft; BU opened it 2006. Exterior NOT RESOLVED (Brookline) | READ |
| **BU Academy, 1 University Rd** | the former **Shell Oil New England headquarters**, **Gilbert Miles Ramsey**, 1931 (SAH) / 1933 (BU Today) / 1937 (IMPNF, perhaps a wing); 785 Comm Ave frontage with the Academy on the University Rd line behind; **3 storeys, 46 ft**, 55,646 gsf; **facade with carved shells and aquatic relief** (model as shallow blank relief panels); the old roof sign is gone (do not model, it is a brand); limestone / cast stone ESTIMATE `#D6CFC0`, `#BCB4A4` | READ |
| **497 Comm Ave** | **Walker and Kimball, 1895, the Charles Rollins House** (BLC Buckminster report). C. Howard Walker was the Walker of the firm: the "Vinal with C.H. Walker" credit is a muddle. Conical roofs not confirmed by that report | READ |
| **Myles Standish, 610 Beacon** | 1926, B+9, 80 ft (penthouses to ~90 ft); Annex 3 + basement; **no cornice, parapet or mansard** described; new roof penthouses and mechanical platforms kept out of view; **granite base on levels 1-2, limestone (replacing cast stone) with similar coursing, brick above "matching the existing"; windows with BLACK frames on levels 1-2 and WHITE frames on levels 3-9** (READ, Article 80 filing; Grande Masonry). Brick `#9E5F4E`, limestone `#D8D2C4`, granite `#8E8E88`, frames `#1C1C1C` / `#F2F0EB` (inferred) | READ |
| **Peter Fuller, 808** | Albert Kahn, 1928, Alvan T. Fuller's Cadillac-Oldsmobile dealership ("Fuller's Folly"); wheel capitals on shallow fluted pilasters; terrazzo and gilded coffers inside; street-level showroom intact; the ramp is an **interior** concrete ramp to floor 5 (an exterior street ramp is NOT RESOLVED). Limestone not confirmed by this pass `#DCD6C8` | READ |
| **Rows 201, 204** | decoded 4 and 3 levels; nothing too tall. 201 = probably 950 Comm Ave, still a tire dealership | READ / ESTIMATE |
| **Kenmore block neighbours** | 510-522 Comm Ave Queen Anne rows (Samuel D. Kelley, 1892); 536 Charlesview (c.1910); 540-548 former bank branch (c.1925, cast stone, concrete, brick, Renaissance Revival and Baroque); 612 Comm "marble faced Temple Israel" (Blackall, 1905-06) = Morse | READ (BLC) |

## 4. Recommend visual survey (from the artifact)

Every colour; HoJo cladding and the two decks; Sargent's footprint; Wheelock entirely; The Towers'
wings; row 90's building; 580's cladding; Mugar's facade directly; Photonics cladding and crowns;
871; 928; row 204; 497's conical roofs; Myles Standish's roofline.

## Sources

- BU IMP 2013: https://www.bu.edu/community/files/2012/09/BU-IMP-1-17-13.pdf ; IMP Amendment 2010: https://www.bu.edu/community/files/2010/09/BU-IMP-Amendment-6-29-10wLinks.pdf ; IMPNF 2023-2033: https://www.bu.edu/community/files/2022/11/2023-2033-BU-CRC-IMPNF.pdf
- Myles Standish Article 80: https://www.bostonplans.org/getattachment/f1ca271b-b701-4c78-92e2-4bcded3f0bfe ; Boston Preservation Alliance: https://www.bostonpreservation.org/advocacy-project/myles-standish-hall ; Grande Masonry: https://grandemasonry.com/projects/boston-university-myles-standish-hall/
- One Kenmore Square PDA (Studio Gang): https://www.bostonplans.org/getattachment/0559c456-4e51-451a-a76c-1f9d7395fcc2 ; Kenmore Square Redevelopment: http://www.bostonplans.org/projects/development-projects/kenmore-square-redevelopment
- BLC Buckminster report: https://www.boston.gov/sites/default/files/file/2023/07/288%20Hotel%20Buckminster%20Study%20Report%20FINAL%20amended_0.pdf ; BLC Fenway 1984: https://bostonpreservation.org/sites/default/files/2018-08/1984%20BLC%20Fenway%20Report-ilovepdf-compressed.pdf
- SGH Law Tower: https://www.sgh.com/project/boston-university-law-tower/ ; Klopfer Martin Mugar: https://www.klopfermartin.com/projects/boston-university-mugar-library ; Shepley Bulfinch Mugar: https://shepleybulfinch.com/projects/boston-university-mugar-memorial-library/
- CannonDesign Photonics: https://schooldesigns.com/Projects/boston-university-photonics-center/
- SAH Automobile Row: https://sah-archipedia.org/buildings/MA-01-WB16 ; BU Today auto row: https://www.bu.edu/articles/2011/a-trip-down-automobile-row/
- BU Housing The Towers: https://www.bu.edu/housing/residence/large-traditional-style-residences/the-towers/
- Repo `refs/survey/building-checklist.csv` (decoder arithmetic)

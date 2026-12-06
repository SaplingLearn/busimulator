# b5 chunk 8b: building rows 139 to 205 (west of CDS to the Babcock St end)

Source: Trov handoff #60, artifact `busim-survey-b5-building-rows-139-to-205` (id 175, v1). 67
checklist rows. Rows 147, 156, 161, 162, 164, 172, 188, 196, 198 were surveyed earlier and appear
only where this chunk changes their context. Documents only.

Method (READ about the method): the checklist's own `lat` / `lng` are the spine. Positions,
frontage widths and setbacks are arithmetic on them (ESTIMATE, derived; 82,270 m per degree of
longitude at 42.3505). Fitted Comm Ave centreline: anchor (-71.10555, 42.34992), slope
dlat/dlng = 0.1233, residual ~3 m at a third check point. Street numbers on the south side are a
linear fit anchored on 820 (-71.112286) and 928 (-71.117508), one number per 0.00004835 deg
(reproduces 750 EPIC within two numbers). Heights, dates, storeys and areas: BU 2023-2033 IMPNF,
SAH Archipedia, BU pages, architecture press (READ).

**Colour caveat:** no imagery at all. Every hex is inferred from a named material; where
`facades.json` already had an eye-sampled value for the same material it was reused (`#94503E`,
`#8C4A3A`, `#C4BBA8`).

**Address / side rule, confirmed for this stretch: odd numbers NORTH, even numbers SOUTH** (READ):
665 CDS, 675 Stone, 685 Hayden, 725 CAS, 735 Marsh, 771 Mugar, 775 GSU, 855 CFA, 871 CGS, 915
FitRec, 925 Agganis north; 700 Warren, 730, 750, 808, 820, 888, 890, 900, 928 south.

## The five contradictions (read first)

1. **Nine north-side rows are NOT on Comm Ave: a second rank on BAY STATE ROAD.** The School of
   Social Work (rows 149, 153) is **264-270 Bay State Rd** (READ, BU building-code register). Its
   polygons sit ~90 m north of the centreline; confirmed north frontage sits **39-57 m** north (Stone
   57, Hayden 53, CAS 41, Theology 39, CFA 39, 881 Comm 38). Rows **139, 140, 141, 142, 144, 146,
   149, 153** are in the **84-94 m** band, and **165** (88 m). Mugar (90 m) and BU Academy (84 m) are
   known set-back buildings. **Do not put the nine on the street wall**: they belong on a parallel
   street behind, seen over rooflines and down cross streets. If built as frontage, the north side
   between CDS and Marsh Chapel is double-banked. Same worry applies to rows 126-137 (chunk 8a).
2. **The Brookline line is at about St Mary's St**, not at row 177 (correcting #56). IMPNF asterisks
   (Brookline): **730, 736-738, 742, 750, 808, 820, 830-846, 888, 890, 900, 910, 916-922, 928,
   930-940** and the 730-766 land parcel (READ). **Booth Theatre (820), Peter Fuller Building (808),
   EPIC (750) and SHA (928) are all in Brookline.** 704 and 718 are Boston.
3. **CFA (855) is itself an auto showroom, on the NORTH side**: the **Admiral Building**, 1919,
   built for **Noyes Buick**, **Arthur Bowditch**; ground-floor **Tudor-arch display arcade**
   (closed for decades, **reopened 2020**), carved rosettes and shields, **capitals carved with
   20th-century auto mechanics and drivers**, **copper lanterns** (READ, SAH; WBUR; BU CFA history).
   No BU-brick institutional treatment.
4. **675 to 755 north is ONE building, not five**: Cram and Ferguson with Coolidge, Shepley, Bulfinch
   and Abbott, 1939-48, a continuous **660 ft Indiana limestone range, seven storeys**, arcade
   cloisters to the chapel, turrets flanking the chapel courtyard (READ, SAH). Rows **143, 148, 156,
   161, 162, 164, 168** are segments. One wall material, one window grammar, **one continuous
   cornice line**.
5. **OSM is systematically too LOW on the auto row**: showroom storeys are 15-20 ft. IMPNF 916-922 =
   2 storeys at 40 ft; 930-940 = B+3 at 61 ft (READ). A two-storey showroom is **11-12 m, not
   8.6 m**. Worst case **CFA row 180: OSM 15.8 m vs IMPNF 81 ft = 24.7 m. Build 24.7.**

## Setback summary (distance of the row centroid from the fitted Comm Ave centreline)

| Band | Rows | What it means |
|---|---|---|
| North 38-57 m | 143 Stone, 148 Hayden (53), 156 CAS (41), 168 Theology (39), 180 CFA (39), 183 CGS (51), 185 881 Comm (38), 190 FitRec (47) | street wall |
| North 65 m | 172 GSU | behind its plaza |
| North 71 m | **181** | **CFA rear wing, not frontage** |
| North 84-94 m | **139, 140, 141, 142, 144, 146, 149, 153, 165**, 170 Mugar (90), 173 BU Academy (84) | **second rank / set back, not frontage** |
| South 44-76 m | Type A frontage rows, 166, 169, 171 EPIC (55), 174 Fuller (60), 195 SHA (57) | street wall |
| South 69 m | **145** | rear range east of Warren, not frontage |
| South 88 m | **175 Booth** | set back behind the 808 frontage line, glass wall facing Comm Ave |
| South 92-100 m | **152**, **159 Photonics (100, fronts St Mary's St)**, **178, 179, 192, 194, 197** | rear ranges / not Comm Ave frontage |

## Reusable types

### Type A: the Brookline auto row, south side

Rows **176, 177, 178, 179, 182, 184, 186, 187, 189, 191, 192, 193, 194, 195, 197, 199, 201, 204**
(about -71.1130 to -71.1193). Rows 166, 167, 169, 171, 174, 175 are the same town and trade but
named separately. All Town of Brookline (READ).

- Period: showrooms from 1912-13, most 1918-1930 (READ, MHC Brookline report).
- Storeys 2-3, occasional 4-5. IMPNF (READ): 830-846 B+2 22 ft; 888 B+3 50 ft; 890 B+3 45 ft;
  900 B+3 40 ft; 910 B+3 45 ft; 916-922 2 at 40 ft; 928 3 at 40 ft; 930-940 B+3 61 ft. **Mean storey
  4.6 m, range 3.4-6.2 m** (ESTIMATE derived): double-height display floor, often a mezzanine.
- **Frontage mean 41 m, range 28-52 m** (ESTIMATE derived; spacings 189>191 28.3, 191>193 36.0,
  193>195 42.0, 195>199 48.9, 199>201 51.6, 201>204 47.0, 176>177 41.7, 182>184 42.5, 184>186 39.7,
  186>187 29.5, 187>189 49.1 m). **Few, wide units, not a shopfront rhythm.**
- Front centroids 44-76 m south; rows **178, 179, 192, 194, 197** at 93-100 m are **rear service and
  garage ranges** (showroom to the street, repair bays and ramps behind).
- Glazing (ESTIMATE, from 855's arcade and 808's ramp): tall almost full-width glazed ground floor
  between closely spaced piers or pilasters, **3-6 bays per frontage at 7-12 m centres**, glass set
  slightly behind the pier face, **one vehicle-width opening per building** flush with the sidewalk.
  Bay counts NOT RESOLVED.
- Parapet: flat roof behind a raised parapet (READ for the type). Ornament NOT RESOLVED. Default a
  plain parapet with a lighter coping band; a stepped or panelled centre on the widest frontages
  (195, 199, 201) (ESTIMATE).
- Colours (inferred): red-brown brick `#94503E` (facades.json value) or buff / tan brick `#B49A78`;
  trim, coping, pilasters, panels cream `#E0D8C4`; piers and mullions dark steel `#3A3A38`. Mix the
  two walls; which building is which: NOT RESOLVED.
- Built out to the sidewalk, no stoop, no forecourt, glass at or just above pavement level, low
  plinth. Contrast deliberately with the north side, where FitRec, Agganis and Student Village sit
  back behind landscape.

| Row | OSM h | Derived address | Identity (READ) | Height to build |
|---|---|---|---|---|
| 176 `way/1189678829` | 15.8 | ~834 | private Brookline, not in IMPNF | 15.8, NOT RESOLVED |
| 177 | 8.6 | ~846 | 830-846, 1920, B+2, 22 ft, 38,979 gsf | 8.6 (OSM taller than IMPNF 6.7 m, both 2 storeys; unresolved) |
| 178 | 8.6 | ~845 rear | rear of 830-846 | 8.6 |
| 179 | 8.6 | ~841 deep rear | rear of 830-846 | 8.6 |
| 182 | 5.0 | ~861 | not in IMPNF; single-storey commercial pad between Amory and St Paul | 5.0 |
| 184 | 8.6 | ~872 | not in IMPNF | 8.6 |
| 186 | 8.6 | ~882 | not in IMPNF | 8.6 |
| 187 `way/1189678819` | 8.6 | 888-890 | 888 B+3 50 ft; 890 B+3 45 ft | **13.7-15.2** |
| 189 `way/1189678825` | 8.6 | 900 | 1916, B+3, 40 ft; Hinchcliffe-Potter Motor Car Co | **12.2** |
| 191 `way/29932285` | 15.8 | 910 | 1938, B+3, 45 ft; Hume Carriage Co 1911, later Kings | 13.7-15.8 |
| 192 | 8.6 | ~911 deep rear | rear of 916-922 | 8.6 |
| 193 `way/29823830` | 8.6 | ~917 | 916-922, 1940, 2 storeys, 40 ft; Columbia Tire and Top Co 1910 | **12.2** |
| 194 | 8.6 | ~920 deep rear | rear of 916-922 | 8.6 |
| 195 `way/1189678822` | 15.8 | 928 | **SHA**, see below | **12.2** |
| 197 `way/300843497` | 15.8 | ~934 | 930-940, 1916, B+3, 61 ft, 145,191 gsf; White Automobile Co 1913 | **18.6 front block** + two-storey rear wing (row 199) |
| 199 `way/1189678827` | 8.6 | ~940 | 930-940 rear wing; Kissell Kar Co 1912, later Boston Oldsmobile | 8.6 |
| 201 `way/29827118` | 15.8 | ~950-953 | General Tire store and service station 1967 (BHS); not in IMPNF | 15.8, NOT RESOLVED |
| 204 `way/29941560` | 12.2 | ~965-966 | muffler service station 1979 (BHS); not in IMPNF | 12.2, NOT RESOLVED |

Rows 201 and 204: a 1967 tire store and a 1979 muffler shop should not be 15.8 and 12.2 m.
NOT RESOLVED; if needed treat as 4-5 storey later infill and flag.

### Type B: the Bay State Road second rank, north side

Rows **139, 140, 141, 142, 144, 146, 149, 153, and probably 165** (h 15.6-17.7, 165 at 12.2).
OSM ids: 139 `relation/9686024`, 140 `relation/9686025`, 141 `relation/9686026`, 142
`way/29680758`, 144 `relation/11268507`, 146 `way/822626748`, 149 `way/29631663`, 153
`way/822626746`, 165 `way/29936567`.

- NOT Comm Ave facades (contradiction 1). Anchor: SSW 264-270 Bay State Rd = rows 149 and 153,
  **two polygons, one school, two party-walled houses, ~19.0 m wide each** (ESTIMATE). Fitted Bay
  State Rd numbers: 139-141 ~#199-205, 142 ~#215, 144 ~#225, 146 ~#232-236 (ESTIMATE); BU has
  buildings at 226, 232, 233, 236 (READ).
- Widths (ESTIMATE derived): 139>140 6.6 m, 140>141 6.4 m, 142>144 20.6 m, 144>146 17.9 m,
  149>153 19.0 m. So **three narrow townhouses ~6.5 m (21 ft)** then **four or five double-width
  blocks of 18-21 m**.
- Build: continuous party-walled terrace, **5 storeys over a basement at 17.7 m** (3.0 m/storey),
  flat roofs with a raised parapet or shallow mansard, short stoops over a basement area, bow or
  square bays on a good share. c. 1890-1899 (first blocks 1889, most 1895-99; ACD since 1979)
  (READ). 59-61 Bay State Rd (1893, Wheelwright): red brick, bowfront, revived Federal, one grand
  residence across two houses (READ).
- Colours (inferred): brick `#8C4A3A` (facades.json), brownstone basement / stoop / sills / lintels
  `#7A6A58`, limestone or cast stone `#C4BBA8` (facades.json), cornice shadow `#6E5B4C`.
- From Comm Ave: brick parapets and chimneys above the limestone range; full terraces glimpsed down
  Granby St and Silber Way.
- Row 165 (12.2 m, 88 m north, behind Marsh Chapel): same rank, 3-4 storeys, address NOT RESOLVED.

### Type C: the south-side mixed brick terrace, Cummington Mall to St Mary's St

Rows **150, 151, 154, 155, 157, 158, 160, 163** plus set-back rows 145 and 152. Boston, not
Brookline. A continuous c.1910 brick terrace with ground-floor retail (the student retail stretch).

- Anchors (READ): **704 Comm Ave**, Faculty Office Building / Alden Hall, 1910, B+5, 54 ft, 28,467
  gsf (row 158); **718 Comm Ave**, Romance Studies and Modern Foreign Languages, 1910, B+5, 58 ft,
  23,480 gsf (row 163); 722 dorm common areas and a coffee fit-out at 700 (2008).
- East to west (ESTIMATE derived): one wide 19.2 m block, then **four narrow 10.4-10.5 m units of
  6.7-7.2 m frontage**, then three wide blocks (19.2, 19.4, 19.2 m) at **26.3 and 26.6 m frontage**.
  Spacings 150>151 10.4, 151>154 7.2, 154>155 6.7, 155>157 6.9, 157>158 12.2, 158>160 26.3,
  160>163 26.6 m.
- **C1 (rows 150, 158, 160, 163)**: six storeys over a basement, 19.2-19.4 m (trust OSM: 3.2 m
  storeys; IMPNF 54-58 ft gives 2.75 m, and the IMPNF height column is demonstrably unreliable),
  ~26 m frontage, flat roof behind a parapet, red brick, square or shallow bays, tall retail ground
  floor.
- **C2 (rows 151, 154, 155, 157)**: three storeys, 10.4-10.5 m, **~7 m frontage**, flat roof, a
  shopfront with two residential floors over. **They sit ~4 m FORWARD of the C1 blocks** (0.00004 deg
  higher latitude): a **saw-tooth street wall**. Build that step.
- Continuous storefront base, a separate narrow residential door per building; frontage type only.
- Colours (inferred): brick `#8C4A3A`, pale stone surrounds and sills `#C4BBA8`, storefront metal
  `#3A3A38`.
- Rows **145** `way/29680807` (8.6 m, 69 m south, east of Warren) and **152** `way/1189269258`
  (15.8 m, 92 m south): rear ranges in the Cummington Mall / engineering interior, not street wall.
  Identities NOT RESOLVED.

### Type D: the north-side wide-block run (Amory to St Paul St)

Rows **180, 181, 183, 185** (OSM 15.8, 15.8, 15.8, 23.0). The north-side continuation of the auto
row; same grammar as Type A (tall glazed or formerly glazed ground floor, big piers, flat roof
behind a parapet, masonry with cast-stone trim).

| Row | Address | Data (READ) | Build | Why |
|---|---|---|---|---|
| 180 `way/29680728` | 855, CFA (Admiral Building) | 1919, B+5, 81 ft, 210,373 gsf | **24.7 m** | 4.9 m showroom floors clear the arcade; OSM ~9 m low |
| 181 `way/29580360` | CFA rear wing (71 m north) | | 15.8 | not a separate frontage |
| 183 `way/29939094` | 871, CGS | 1924, "5 storeys, 43 ft" (internally impossible) | **15.8 m** (OSM) | 3.2 m storeys; 43 ft is a probable data error |
| 185 `way/29822911` | 881 | 1926, B+7, 95 ft, 110,377 gsf; not in BU's register (probably not a teaching building) | **23.0 m** main roofline | extra 6 m = probable penthouse or parapet |

Three blocks of **~55-57 m frontage** each (180>183 57.3 m, 183>185 56.7 m, ESTIMATE). Colours
(inferred): 855 buff masonry `#BFAE92`, cast-stone / terracotta Gothic trim `#DCD3BF`, patinated
copper lanterns `#5E7F6E`; 871 and 881 brick `#94503E`, trim `#E0D8C4`.

### Type E: the north-side two-storey strip (Harry Agganis Way to Babcock St)

Rows **200, 202, 203, 205** (all OSM 8.6).

| Row | Address | Data (READ) | Build |
|---|---|---|---|
| 200 | 949 (theatre) | 1916, B+2, 28 ft, 17,811 gsf | 8.6 (agrees) |
| 202 `way/29630322` | 971-975 | 1919, **B+3, 43 ft**, 28,163 gsf | **13.1 m**: the one taller unit in the strip |
| 203 | 985 | 1920, 2 storeys, 30 ft, 36,843 gsf | 8.6 (agrees) |
| 205 | 1001 | charter school, old rim shop site | 8.6 |

Frontages **16.6, 16.9, 21.2 m** (ESTIMATE): **two and a half times narrower than the south side
opposite (41 m mean)**, same height band. Use this contrast. Colours as Type A.

### Type F: the 12.2 and 10.5 m rows, accounted for

- 10.4-10.5 m: rows 151, 154, 155, 157 = Type C2.
- 12.2 m: **165** (Type B, address unknown); **166** `way/1235201680` = **730 Comm Ave**, Engineering
  Manufacturing Annex, 1930, B+3, 36 ft (11.0 m), Brookline, build 12.2; **169** `way/468538536` =
  **742 Comm Ave**, IMPNF 1960, B+2, "15 ft" on 73,119 gsf (impossible), trust OSM 12.2, Brookline;
  **204** ~966, NOT RESOLVED.
- Row **167** `way/1235201681` (8.6 m): rear range behind 166/169; IMPNF 736-738 = 1939, B+1, 15 ft,
  4,971 gsf; build 8.6 but treat as low ancillary.
- Row **182** (5.0 m, context, ~861, Brookline): one-storey flat-roofed box built to the sidewalk.

## Named buildings

| Row | Building | Facts | Build / recognisable |
|---|---|---|---|
| **143** Stone Science `way/1007090941` | 675 Comm Ave, code STO; 1948; B+5 (READ) | OSM 19.4 vs IMPNF 62 ft = 18.9 m: agree; **build 19.4 m**, the low end of the limestone range, ~5 m below Hayden. Segment of the range: east flank party wall to CDS, west flank runs into Hayden. Indiana limestone ashlar, metal casements (READ) `#CFC7B3`, reveals `#A8A090`, casements `#4A5048` | lowest limestone bay with a visible step up to Hayden; slender pointed-arch bays (the Avignon motif, READ); abrupt collision with the 305 ft glass CDS |
| **148** Tsai / Charles Hayden Memorial `way/1007090940` | 685, 1938-39 (IMPNF 1938, SAH 1939); IMPNF **B+6+P, 79 ft = 24.1 m**, 144,032 gsf (READ) | **OSM 15.8 m is the auditorium box only** (row sits 53 m north): build a 24.1 m limestone frontage with a lower 15.8 m auditorium behind. (Intake: 24.1 m is already in `HEIGHT_OVERRIDES`.) | tallest segment east of CAS; auditorium entrance the only break in the ground-floor rhythm |
| **149, 153** School of Social Work | 264-270 Bay State Rd (READ); see Type B | 17.7 m each, Type B | second rank |
| **159** Photonics Center `way/29581513` | **6-8 St Mary's St; does NOT front Comm Ave**; centroid ~100 m south, rising above the Pike (READ, SAH); opened June 1997, $78.4 M, 235,000 sq ft; 9 storeys (SAH) vs 10 (Wikipedia); architect NOT RESOLVED | **33.8 m, ten floors**; the tallest south-side mass in the chunk by 14 m; 4 ft vibration-proof foundation, double glazing with 1 in airspace against Pike noise (READ). Red brick, concrete and glass (READ) `#8E4B3C`, `#A6A29A`, glass `#50605E`; tight punched grid; seen end-on down St Mary's St. Roofline NOT RESOLVED |
| **168** School of Theology body `way/1007090933` | 745-755, STH; 1949; IMPNF **B+6+P, 80 ft = 24.4 m**, 116,717 gsf (READ) | **49.4 m is the TOWER; the BODY is 24.4 m**, matching Hayden's 24.1 m for one even cornice 685-755. (Intake: already built at 24.4 m.) Turret at the courtyard corner; hard break at its west flank where 1949 Gothic limestone meets 1960s Sert concrete. Lead or copper turret caps `#5E7F6E` |
| **170** Mugar `way/130209089` | 771, MUG; Sert campus 1961-66, Mugar 1966 (READ); **set back** (90 m) behind the GSU plaza | IMPNF **B+6+P at 114 ft = 34.7 m**, 240,841 gsf (220,000 elsewhere in the same document) vs OSM **23.4 m**. Give the builder both; the researcher leans 23.4 m (34.7 over six storeys is 5.0 m/level; 114 ft probably measured from the lowest river-side grade incl. penthouse). **Reconciliation NOT RESOLVED; the largest unresolved height in the chunk.** Material NOT RESOLVED; build an exposed structural frame with recessed infill (READ "structural elements are stressed rather than masked") `#A6A29A`, infill `#6E6B66`, glass `#50605E` (weakest colour call) |
| **171** EPIC `way/29513001` | **750 Comm Ave** (READ; distinct from the Engineering Manufacturing Building at 15 St Mary's St); **Brookline**; 1929, B+2, 26 ft = 7.9 m, 44,168 gsf (READ) | **8.6 m** (agrees). A 1929 auto-row building converted to an engineering shop; wide deep two-storey shed to the sidewalk, ~36 m frontage, 55 m south; tall industrial ground-floor glazing and a vehicle-width roller opening (ESTIMATE). Type A colours |
| **173** BU Academy `way/29922737` | **1 University Rd**, not a Comm Ave address; 84 m north, behind the Sert group | 8.6 m, two storeys; date, architect, materials NOT RESOLVED; a two-storey brick block well back from the street, low confidence |
| **174** Peter Fuller Building `relation/65269` | **808 Comm Ave**, code FLR; built as a Cadillac flagship showroom; **Albert Kahn**; 1927 (Wikipedia) / 1928 (IMPNF, SAH); "Fuller's Folly"; **Brookline**; BU since 1979; Howard Thurman Center, 808 Gallery, Opera Institute, CFA studios (READ). The OSM id is suspiciously low: treat the footprint with suspicion; coordinates land on 808 | **23.5 m** (IMPNF B+6+P, 77 ft; Wikipedia says 5 storeys; storey conflict unresolved). OSM 19.4 m is ~4 m low. Largest single south-side mass between Warren and Student Village; ~4,000-4,800 m2 footprint (ESTIMATE). **Limestone Classical Revival over an industrial frame** (READ) `#D2CBBA`, fluting `#AFA896`, glazing `#3A3A38`. Recognisable (READ): **shallow fluted pilasters with "wheel" capitals**; **a surviving street-level auto ramp** (early car parked at it in 2019); pale limestone in a run of brick at the bridge turn-in, the gateway to the auto row |
| **175** Booth Theatre `way/825285416` | **820 Comm Ave**, THA; **Elkus Manfredi**, Dec 2017, 75,000 sq ft (IMPNF SB+B+4, 65 ft, 147,402 gsf, probably incl. an attached structure); **Brookline** (READ) | **17.4 m** (architect's ~57 ft; IMPNF 65 ft incl. parapet/plant; OSM 15.8). The dimension that matters: **a 42 ft (12.8 m) north glass curtain wall leaning back 14 degrees** facing Comm Ave; mostly rectangular, straight elevations otherwise (READ). Centroid 88 m south: set back behind the 808 frontage. **UHPC scrim frame** wrapping the north face and folding onto east and west, **colour chosen to relate to 808's stone next door** (READ) `#CBB89A`; **colour-shifting aluminium set diagonally on the north corners of the east and west elevations** (READ; base `#8A8F93` shifting to `#A89A86` / `#76838C`, vary or animate); **Ipe wood** on the south (residential) side with louvred windows (READ) `#6B4A32` fresh to `#8A8378` weathered; glass `#45555C`. Very few windows elsewhere |
| **180** CFA | see Type D and contradiction 3. Style: "industrialized English Perpendicular Gothic" (SAH) vs "Beaux-Arts" (BU CFA); take SAH. CFA moved in January 1958 (READ); WBUR says 1917, take 1919 | **24.7 m**; Tudor-arch arcade; carved driver / mechanic capitals; copper lanterns; very large upper-floor studio windows (READ) |
| **183** CGS | see Type D; no documented exterior alteration (2008 work was interior only), so the 1924 facade is probably intact (READ negative) | 15.8 m |
| **190** FitRec `way/102385045` | 915; 2004, B+4, 55 ft = 16.8 m, 285,033 gsf (READ) | **15.8 m** (agrees within 6 %). 47 m north: on the frontage band. **CONTINUOUS WITH AGGANIS (row 196, 26.7 m), no gap between them**; rotunda at the junction (from chunk 4) |
| **195** SHA | **928 Comm Ave**, **Brookline**; building 1949; BU conversion opened 5 Sep 2006, 27,000 sq ft, 420 students, $6 M (READ); 3 storeys confirmed twice | **12.2 m** (OSM 15.8 is ~3.6 m high). ~42 m frontage, 57 m south. Exterior NOT RESOLVED; a 1949 plainer Type A: brick `#94503E`, simple coping `#E0D8C4`, wide glazed ground floor, a blank name band over the entrance (no lettering in the model) |

## NOT RESOLVED

Auto-row parapet ornament and showroom bay counts; rows 201 and 204 heights; identities of rows
176, 165, 145, 152; Mugar material and the 23.4 vs 34.7 m gap; Photonics architect, storeys and
roofline; CGS original use, architect, materials; SHA exterior; BU Academy entirely; 830-846 height
(OSM vs IMPNF); Fuller storey count; per-building wall colour on the auto row.

## Sources

- BU IMPNF 2023-2033: https://www.bu.edu/community/files/2022/11/2023-2033-BU-CRC-IMPNF.pdf
- BU building codes: https://www.bu.edu/reservations/25live/building-codes
- SAH Archipedia: https://sah-archipedia.org/buildings/MA-01-WB13 , https://sah-archipedia.org/buildings/MA-01-WB14 , https://sah-archipedia.org/buildings/MA-01-WB15 , https://sah-archipedia.org/buildings/MA-01-WB16 , https://sah-archipedia.org/buildings/MA-01-WB5
- Wikipedia: https://en.wikipedia.org/wiki/Peter_Fuller_Building , https://en.wikipedia.org/wiki/Boston_University_Photonics_Center
- Architect's Newspaper (Booth): https://www.archpaper.com/2019/06/boston-university-joan-edgar-theatre-concrete-aluminum/ ; Elkus Manfredi: https://www.elkus-manfredi.com/project/boston-university-joan-edgar-booth-theatre-and-college-of-fine-arts-production-center/ ; BU CPO: https://www.bu.edu/cpo/project/booth-theatre-and-cfa-production-center/
- WBUR 2019: https://www.wbur.org/news/2019/09/08/commonwealth-avenue-auto-row-packards ; BU Today 2011: https://www.bu.edu/today/2011/a-trip-down-automobile-row
- MHC Brookline: https://www.sec.state.ma.us/divisions/mhc/preservation/survey/town-reports/bkl.pdf
- Bay State Road ACD: https://www.boston.gov/historic-district/bay-state-roadback-bay-west
- BU CFA history: https://www.bu.edu/cfa/about/history
- BU Today 2006 SHA: https://www.bu.edu/articles/2006/school-of-hospitality-administration-dedicates-new-home ; 2008: https://www.bu.edu/articles/2008/a-new-look-for-bu-buildings/
- Aberdeen ACD (regional palette only): https://cityofboston.gov/environment/pdfs/study_report.pdf
- Repo `refs/survey/building-checklist.csv` (every lat / lng and OSM height used)

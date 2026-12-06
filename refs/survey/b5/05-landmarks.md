# b5 chunk 5: remaining landmarks (StuVi 1, StuVi 2, Agganis Arena, Fenway Park, the WHOOP building)

Source: Trov handoff #54, artifact `busim-survey-b5-remaining-landmarks` (id 171, v1). One address
corrected by handoff #57. Documents only; OSM raw data was refused to the researcher (proxy 403,
robots), so **no footprints and no building:levels for any of the five**.

## CORRECTION BLOCK

| Item | Original | Correction | Status |
|---|---|---|---|
| WHOOP building location | Handoff #54 point 1: "THE WHOOP BUILDING IS ON THE CORRIDOR, NOT IN THE FENWAY", it "moved" from 1325 Boylston (The Van Ness) to One Kenmore Square; "the row-80 address of 1325 Boylston" | **Intake check:** the repo already has it right. `refs/survey/building-checklist.csv` row 80 (`way/1188211556`) is at 42.349256 / -71.09678, at Kenmore, and `tools/make_building_models.py` already builds it there as One Kenmore Square (`landmark_whoop`). Nothing needs to move. | Location already correct in the repo |
| Beacon Building address | #54: "650-660 Comm Ave carries the big elevated roof-sign structure" | #57: the address is **650-660 Beacon Street** (leasing material markets it as Comm Ave). The sign sits on the Beacon St side. | Current: #57 |
| StuVi 1 position | Chunk 5: ESTIMATE ~42.3532 / -71.1190, "fronts Buick St on its west; sits west of StuVi 2" | Buick St is the EAST edge of the village (chunk 4, OSM -71.11576). Repo row 188 is at 42.352391 / -71.115992. Use the repo position. | Chunk 5 position wrong |
| StuVi 2 height | Chunk 5: 99 m / 325 ft architectural (CTBUH), 98.37 m (Structurae) | Chunk 4: B+26, **284 ft** (86.6 m) (BU IMP 2012) | Two READ figures; see below |

## StuVi 1 (10 Buick St)

- **NOT ONE TOWER: three interconnected towers of 18, 15 and 9 storeys** on a common low base with
  **TWO courtyards** (READ, BU Bridge 28 Aug 1998). Roofline steps down twice from Comm Ave: this is
  the main recognisable feature.
- 18 storeys (READ, BU Bridge 2000); Residence Life plans list floors 1-17 only (floor 18 is
  amenity, "a multipurpose room overlooking the Charles"; READ).
- Height: chunk 5 ESTIMATE 175-195 ft (53-59 m); chunk 4 READ **195 ft (59.4 m)** from the IMP.
  Use 195 ft.
- Opened Sep 2000, 817 beds, Cannon, Walsh Brothers; construction from May 1998; 185 four-person +
  31 two-person apartments (READ). Pre-construction address 19 Buick St = same building (READ).
- Triple-paned windows against Turnpike noise (READ).
- Cladding: NOT RESOLVED. ESTIMATE red-brown brick with punched windows and light precast banding
  (date, architect, and Agganis next door). A very dense, very regular grid of small punched bedroom
  windows (ESTIMATE, one per single bedroom).
- Seen rising behind and north-west of the arena roof from Comm Ave, Pike and river behind.

## StuVi 2 (33 Harry Agganis Way)

- Position READ **42.35327, -71.11781** (Structurae).
- **TWO TOWERS: 26-storey NORTH tower, 19-storey SOUTH tower**, joined at a podium; small floor
  plates, so both read as slender shafts (READ storeys; ESTIMATE shape).
- Height: **99 m / 325 ft** architectural (READ, CTBUH; 98.37 m Structurae) vs **284 ft / 86.6 m**
  (READ, BU IMP 2012, chunk 4). Not reconciled by the researcher. South tower height ESTIMATE
  ~240 ft / 73 m. "Half the height of the Prudential Center Tower" (READ).
- All-steel frame (READ, CTBUH); 3,712 t steel, 7,000 cu yd concrete; five elevators (READ).
- Skin (READ): **panelised terracotta and metal rainscreen** at the bedroom floors (zinc-primed
  steel bracing, HSS window frames), **glazed aluminium curtain wall** at the lobby and study
  levels; bedroom glass two laminated layers. NOT brick. Terracotta colour NOT RESOLVED (ESTIMATE
  warm mid-tone buff-to-earth red banded with grey metal). Chunk 4 adds: darker terracotta on the
  shorter tower.
- Level 26: an occupied, railed roof terrace, precast pavers on a concrete deck (READ).
- Jan 2007 to Apr 2009, 396,000 sq ft, $291 M, 950-975 beds, Cannon Design / Weidlinger / Walsh
  (READ). North tower four-person apartments; south tower eight-person suites (READ).
- By far the tallest thing in the corridor; visible from most of Comm Ave and across the Charles.

## Agganis Arena (925 Comm Ave)

- Position READ 42.3513, -71.1173 (latitude.to). Arena 925, FitRec 915: one continuous building
  (READ).
- **Five levels** (READ, Penn State AE). Height above grade NOT RESOLVED; ESTIMATE **70-90 ft
  (21-27 m)** to the crown (54 ft 5 in clear to the trusses + up to 24 ft truss, less the sunk floor).
- **North and south facades fully curved** (READ): flattened oval in plan, not a box; the south
  curve faces Comm Ave.
- Roof: **eight main trusses, 8 ft deep at the ends rising to 24 ft at the centre** (READ): a
  shallow crowned / slightly arched roof, not flat, not a dome. Spot platforms 46 ft above the floor.
- Event floor about **three levels below grade** over 289,370 sq ft of parking (READ): it reads
  lower from the street than its capacity suggests.
- Rich red brick in decorative patterns plus precast panels; rotunda and main entrances entirely
  glass (READ). ESTIMATE colours: warm red-brown brick, light grey precast bands, clear glass, dark
  mullions.
- **Three-storey glazed rotunda** joining arena and FitRec (READ, Athletic Business). (Chunk 7: the
  rotunda belongs to the FitRec junction, not the arena.)
- Massing deliberately broken into distinct volumes (READ).
- Bronze standing figure of Harry Agganis at the main entrance, Comm Ave / Harry Agganis Way corner
  (READ); murals in the entry plaza; tall lobby with stairs at either end (READ).
- Ground-floor retail on Comm Ave (two food units named as adjacent, READ): a glazed retail base
  with awnings as colour fields. Extent NOT RESOLVED. Marquee NOT RESOLVED.
- Cannon Design; Halvorson (landscape), Nitsch (civil), Thornton Tomasetti (structure). Arena
  opened Jan 2005, FitRec Mar/Apr 2005. 286,134 gsf arena; complex 822,000-843,000 sq ft; $97 M
  arena; capacity 6,150-8,000 (READ).

## Fenway Park, exterior only

- Position READ 42.34668, -71.09734 (GeoNames). Bounded W by Brookline Ave and Jersey St, S by
  Van Ness St, E by the Fenway Garage (1912), N by Lansdowne St; irregular polygon, about 7.6 acres
  (parcel 8.12 acres, city lot 331,219 sq ft) (READ, NRHP 12000069). Streets slope gently down
  W-to-E and N-to-S (READ).
- **Fenway Park has NO Brookline Ave elevation**: that frontage is the separate **John B. Smith
  Building (1914)** attached to its NW wall (three pedestrian entries with square-arched surrounds,
  arched storefronts) (READ).
- 1912, James E. McLaughlin; rebuilt 1933-34 (READ).
- **The exterior reads nothing like the inside: no green wall is visible from outside.** From the
  street: 3-4 storey red brick with cast-stone trim and stucco panels, Tapestry Brick with diamond
  patterns; concrete grandstand on steel columns with a cantilevered flat trussed roof; a
  metal-clad upper level with glass bays and open walkways added 2003-2009 (READ, NRHP). Brick ->
  cornice -> lighter grey metal-and-glass storey -> light stanchions.
- Jersey St main elevation: a central five-bay pavilion between two three-bay pavilions; bold
  pilasters, patterned frieze, corner blocks with stucco diamonds; **eleven brick segmental arches
  with stone keystones** at the ground floor (Gate A); stepped parapet with a central pediment and
  a stucco tympanum carrying raised brick lettering (model as a blank light panel) (READ).
- Jersey St grandstand (Gate A to D): eight bays between brick pilasters, tall first storey, open
  second-storey bays with ball-and-pipe railings and iron mesh (READ).
- Van Ness St: 11 bays (1912) then a visible jog to the 1933-34 part; steel switchback ramp at the
  SE corner; one-storey brick wall with clerestory and overhead doors at Gate D (READ).
- **Lansdowne St**: stepped brick wall with louvred openings at the sidewalk, a metal-framed wall
  above, a steel seating structure cantilevered over the sidewalk; the rear of the left-field wall
  at its centre (READ).
- Gates (READ): B at Van Ness / Ipswich; C and E on Lansdowne; D with ramp at Jersey / Van Ness;
  A at the Jersey St central pavilion.
- Paint colour since 1934 "Dartmouth Green" belongs to ironwork, railings, seats and the outfield
  wall, not the brick (READ).
- Left-field wall: **37 ft** high (READ), **231 ft long, 228 ft fair** (READ, MLB; NRHP ~240 ft
  along Lansdowne); metal-clad with a steel ladder; manual scoreboard built in; seats on top since
  2003 (READ). From outside: brick-and-louvre base, open steel, then seating and blank advertising
  panels.
- **SEVEN steel light stanchions** (1947), each with **four or five rows** of fixtures, "visible
  from a distance"; **two stand in the Lansdowne St sidewalk** and rise above the left-field seats
  (READ, NRHP). The other five: ESTIMATE along the grandstand roof on the first- and third-base
  sides and behind home plate; exact positions NOT RESOLVED. Height NOT RESOLVED, ESTIMATE
  90-110 ft above grade. LED retrofit changed fixtures, not towers; a pitch clock on the CF tower.
- **What shows from Comm Ave: the stanchion silhouette IS the building.** Kenmore to the park is
  ESTIMATE ~300 m; the 8-11 storey Fenway blocks (The Van Ness to the south is 8-11) hide the brick.
  Model: seven tall steel masts with wide fixture banks over a low flat grey metal roof plane, the
  two Lansdowne masts lower and further north, green upper ironwork as a dark band.
- Exterior advertising: rectangular backlit blank panel fields on top of the left-field seating,
  along the Lansdowne steel and over the Jersey St bays. No marks.

## The Commonwealth Building (WHOOP HQ), One Kenmore Square

- Corner of Comm Ave and **Deerfield St** (READ, Related); part of the Kenmore Square Redevelopment,
  seven parcels at **533-541 Comm Ave and 650-660 Beacon St** (READ, BPDA; address 533 Comm Ave).
  Position ESTIMATE 42.3487, -71.0973. (Repo row 80: 42.349256, -71.09678; built already.)
- **Eight floors** (READ, three sources) over ground-floor retail; replaced a six-storey building.
  Height NOT RESOLVED, ESTIMATE ~115-130 ft (35-40 m).
- Roger Ferris + Partners for Related Beal; completed 2023; ~130,000 sq ft office + 7,000-10,000 sq
  ft retail; WHOOP takes all eight floors plus first-floor retail, 121,000 sq ft (READ).
- **Stepped curvilinear corner facade** "a deferential gesture" to the roof sign, top floors facing
  it (READ, Bisnow quoting the architect); **sloping columns and transfer girders** carry a curved
  stepped mass (READ, LeMessurier). **Five roof decks** on the setbacks (READ). Two levels of
  below-grade parking (READ).
- **Precast facade panels** (READ, LeMessurier). Glazing type and colours NOT RESOLVED. ESTIMATE pale
  precast frame with large glazed bays, fully glazed retail under a first-floor canopy (canopy READ).
- **A glowing ground-floor ceiling plane at the corner visible from the heart of Kenmore Square**
  (READ, tenant press release; chunk 7 downgrades this to "not a sourced lighting fact"; see 07).
- Signage: flat blank panel fields on the canopy fascia and a small panel at the corner. No marks.
- The Beacon Building next door: **650-660 Beacon St** (#57), 7 floors, ~196,000-200,000 sq ft,
  concrete core also stabilising a retained building, two roof decks, the roof supports include the
  points for repositioning the big roof sign (READ, LeMessurier / Related).
- **Intake note, conflict with the built model:** `landmark_whoop` was built from Wikimedia Commons
  photos (Nov 2025, Sep 2026) as six storeys of red brick with big square windows over a glazed
  shopfront floor, then two set-back glass storeys (WHOOP_BRICK_TOP 26.0 m, WHOOP_TOP 33.5 m). This
  chunk's documents say precast panels and a stepped curvilinear corner. Photos outrank documents
  (#55 rule). Needs a person to look before anything changes.

### 1325 Boylston St, The Van Ness (WHOOP's former office; context only)

Samuels & Associates, Elkus Manfredi, 2015 (READ). Two towers bridged by a landscaped plaza over
ground-level retail; office ~8 storeys / ~239,000 sq ft with a 5th-floor terrace; LoopNet 11
storeys, 242,329 sq ft; 3 parking levels, 534 spaces; whole development ~870,000 sq ft (READ).
Metal-and-glass curtain wall, punched windows, terracotta, metal panels, unitised panels (READ).
Its role here: part of the 8-11 storey wall that hides Fenway's brick from Comm Ave. WHOOP was only
an interior fit-out tenant there (Floor 4, 9,248 sq ft, 2020) (READ).

## Open items

Footprints and levels for all five (OSM refused); StuVi 1 cladding, height in feet, READ
coordinates; StuVi 2 terracotta colour and south-tower height; Agganis height above grade, retail
extent, marquee; Fenway stanchion height and five positions; Commonwealth Building height, glazing,
colours; Van Ness residential storeys.

## Sources

- BU Housing: https://www.bu.edu/housing/residence/student-village/10-buick-street , https://www.bu.edu/housing/residence/student-village/33-harry-agganis-way
- BU Bridge 1998: https://www.bu.edu/bridge/archive/1998/08-28/features1.html ; 2000: https://www.bu.edu/bridge/archive/2000/08-11/feature-studentvillage.html
- Wikipedia John Hancock Student Village: https://en.wikipedia.org/wiki/John_Hancock_Student_Village
- CTBUH: https://www.skyscrapercenter.com/building/student-village-ii/51022 , https://www.skyscrapercenter.com/complex/6605
- Structurae: https://structurae.net/en/structures/boston-university-student-village-ii
- Penn State AE: https://www.engr.psu.edu/ae/thesis/portfolios/2011/tmm5103/stats1.htm , https://www.engr.psu.edu/ae/thesis/portfolios/2007/AMK316/FINAL%20Background.pdf
- BU Today 2006: https://www.bu.edu/today/2006/new-dorm-cleared-for-takeoff ; 2009: https://www.bu.edu/articles/2009/up-it-went
- BD+C: https://www.bdcnetwork.com/bu-students-move-high-rise-dorm
- Wikipedia Agganis Arena: https://en.wikipedia.org/wiki/Agganis_Arena
- Athletic Business: https://www.athleticbusiness.com/project-galleries/architectural-showcase/4ruEIHjezK/boston-university-fitness-and-recreation-center-and-agganis-arena-boston-ma
- Agganis specs: https://www.agganisarena.com/?p=75 ; Halvorson: https://www.halvorsondesign.com/boston-university-student-village-arena
- Stadium Journey: https://www.stadiumjourney.com/stadiums/agganis-arena-s1213 ; latitude.to: https://latitude.to/articles-by-country/us/united-states/23026/agganis-arena
- NRHP Fenway Park 12000069: https://npgallery.nps.gov/GetAsset/4a228416-5e5f-4a30-8a70-07de6e120580 , https://npgallery.nps.gov/AssetDetail/NRIS/12000069
- Wikipedia Fenway Park: https://en.wikipedia.org/wiki/Fenway_Park ; MLB facts: https://www.mlb.com/redsox/ballpark/facts-figures ; 1947: https://www.mlb.com/redsox/ballpark/museum/features-of-fenway/1947 ; LED release: https://mlb.com/press-release/press-release-red-sox-locker-room-renovation-new-led-field-lighting-pitch-clocks
- GeoNames: https://www.geonames.org/6618682
- WHOOP press: https://www.whoop.com/ro/en/press-center/whoop-unlocks-doors-at-new-global-headquarters-in-boston-at-one-kenmore/
- Bisnow: https://www.bisnow.com/news/boston/life-sciences/whoop-signs-lease-for-121k-sf-hq-at-related-beals-kenmore-project-108801 , https://www.bisnow.com/news/boston/office/related-beal-reveals-how-it-will-develop-around-the-citgo-sign-88313
- Related: https://www.related.com/press-releases/2021-05-06/boston-based-whoop-open-new-global-headquarters-one-kenmore-square , https://www.related.com/our-company/properties/one-kenmore-square-beacon-building
- LeMessurier: https://www.lemessurier.com/project/one-kenmore-square-beacon-commonwealth-buildings/
- BPDA: https://www.bostonplans.org/Projects/Development-Projects/Kenmore-Square-Redevelopment
- LoopNet: https://www.loopnet.com/Listing/1325-Boylston-St-Boston-MA/35405477/ ; SGH: https://sgh.com/project/van-ness-at-1325-boylston-street ; Elkus Manfredi: https://www.elkus-manfredi.com/project/van-ness-office/ ; e-architect: https://www.e-architect.com/america/whoop-headquarters-in-boston-massachusetts

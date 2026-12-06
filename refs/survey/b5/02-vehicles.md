# b5 chunk 2: vehicles

Source: Trov handoff #51, artifact `busim-survey-b5-vehicles` (id 168, v1). Researched 2026-12-06,
documents only. Scope: Comm Ave, Kenmore (-71.0950) to Packard's Corner (-71.1236), weekday, BU
term time. Vehicle makers are named only so a builder can find photographs; nothing is modelled
with a maker's name, badge or livery mark.

## Two do-nots (from the handoff)

- Do NOT spawn **CT2** anywhere: replaced by route 85 on 5 Apr 2026; it no longer reaches the BU
  Bridge (READ).
- Do NOT put a **Type 10** Green Line car in a normal-day scene: first pilot car delivered 30 Sep
  2026, passenger service expected 2027 (READ). Only if the scene is explicitly set after 2027.

## 1. Traffic mix

Volume anchors (READ, City of Boston video counts at Comm Ave west of Silber Way, about 775, 2017):

| | Motor vehicles/day | Bikes/day | Bike share |
|---|---|---|---|
| Eastbound | 9,000 | 1,046 | 10.41 % |
| Westbound | 8,406 | 838 | 9.06 % |
| Two-way | about 17,400 | about 1,884 | |

- 2018 recounts: 1,359 bikes/day (12-13 Jun) and 1,376 (27-28 Sep, rainy). AM peak 8-10am
  277 bikes = 12.8 %; PM peak 5-7pm 294 = 13 % (READ). Whether 1,359/1,376 is one-way or two-way:
  NOT RESOLVED. Use 1,900 to 2,700 bikes/day two-way.
- 2017 peaks: bikes **22.11 % of eastbound vehicles 8-10am**, **16.16 % of westbound 5-7pm** (READ).
- boston.gov: "over 1,000 people bike near Silber Way on a regular day", "more than 2,000 on
  sunnier days" (READ).
- Route 57: 6 min AM peak, 8 midday, 6 PM peak (fall 2022), 7,600 weekday trips route-wide (READ).
- Ride-hail: 41.56 M TNC rides started in Boston in 2025, about 113,900/day (READ figure, arithmetic).
- Freight: operators report frequent double-parking (PM peak, e-hail and food delivery) and trucks
  using bus stops as loading zones; uneven kerb parking forces buses to straddle the centreline
  (READ, route 57 corridor report). Not a through-truck route; I-90 parallel; through freight
  effectively absent.

| Class | Share of running stream | Tag |
|---|---|---|
| Cars (sedan, hatchback, wagon) | 36 % | ESTIMATE |
| SUVs and crossovers | 34 % | ESTIMATE |
| Pickups | 3.5 % | ESTIMATE |
| Vans (minivan + cargo / step van) | 4 % | ESTIMATE |
| Box trucks | 1.5 % | ESTIMATE |
| Tractor-trailers | 0.1 % | ESTIMATE |
| Buses (route 57 + BU shuttle + coaches) | 2.5 % | ESTIMATE |
| Taxi or ride-hail | 7 % | ESTIMATE (physically cars and crossovers: same meshes, windscreen-corner permit plate, dash phone) |
| Motorcycles, mopeds, delivery scooters | 0.5 % | ESTIMATE |
| Bicycles incl. bike-share and e-bikes | 10 % | READ (shares), ESTIMATE (rounding) |
| Private e-scooters and other micromobility | 0.9 % | ESTIMATE (Boston has no shared e-scooter system) |

Delivery vehicles should be stationary and double-parked as often as moving. A Massachusetts car /
light-truck split and a Comm Ave classification count: NOT RESOLVED.

## 2. Car colours

Base: iSeeCars June 2026 (22 M used cars, MY2025). Massachusetts state figures for white and blue.

| Colour | US MY2025 (READ) | Corridor figure | Tag |
|---|---|---|---|
| White | 25.7 % | 24 % | READ (MA 24.3 %) |
| Black | 23.4 % | 23 % | ESTIMATE |
| Gray | 22.9 % | 23 % | ESTIMATE |
| Blue | 9.1 % | 11 % | READ (MA 10.6 %) |
| Silver | 8.4 % | 8 % | ESTIMATE |
| Red | 7.0 % | 7 % | ESTIMATE |
| Green | 2.2 % | 2 % | ESTIMATE |
| Brown | 0.4 % | 0.5 % | ESTIMATE |
| Beige | 0.4 % | 0.5 % | ESTIMATE |
| Orange | 0.3 % | 0.5 % | ESTIMATE |
| Yellow | 0.1 % | 0.3 % | ESTIMATE (taxis, a few vans) |
| Gold / purple | 0.0 % | 0.2 % combined | ESTIMATE |
| Greyscale subtotal | 80.4 % | about 78 % | |

Do NOT invent a bigger winter-city skew (no study supports one). A Boston-level breakdown is NOT
RESOLVED. Term-time surface: a dull salt-and-grime film on the lower third of bodies and wheels,
strongest on dark colours (ESTIMATE, no source).

## 3. The city bus (route 57)

- Only MBTA route along the corridor (READ). Routes 47 and the crosstowns touch the BU Bridge only.
- 40 ft two-axle low-floor, 102 in (2,591 mm) wide; **no MBTA articulated bus on Comm Ave** (all
  117 60-ft artics are Silver Line) (READ).
- Fleet split (READ): hybrid diesel-electric (several hundred), CNG (175), residual 2008 diesel.
  **Build two roof variants and mix them**: CNG = full-length low raised fairing almost the whole
  length; hybrid = shorter package behind the front door plus roof cooling. Which garage serves
  route 57: NOT RESOLVED.
- No trolleybuses (last ran March 2022). No battery-electric on this route (left-door XE40s are
  for the Harvard tunnel; artics are Silver Line). So no pantograph mast, no battery raft (READ /
  ESTIMATE).
- Front (ESTIMATE, verify from photos): near-vertical flat front slightly convex in plan; one large
  raked windscreen; dark grey bumper shelf at knee height; headlamps low and outboard; full-width
  destination recess above the windscreen.
- Doors (ESTIMATE, US standard): two, kerb side only. Front single wide leaf forward of the front
  axle with the ramp lip behind the wheel arch; rear double leaf about two thirds back.
- Colour blocking (ESTIMATE; NOT RESOLVED after six attempts): off-white / very light grey body,
  saturated yellow horizontal band at about sill height carried round front and rear, dark grey to
  black skirt to the bumper line, dark window masking reading as one ribbon, roof unpainted light
  grey. Yellow has been the bus-mode colour since 8 Jan 1972 (READ). Any roundel or route plate =
  flat colour patch only.
- Route displays (ESTIMATE): amber-on-black above the windscreen, a second on the kerb side behind
  the front door, a small one at the rear.

## 4. The university shuttle

| | Count (2025, READ) | Use |
|---|---|---|
| 40 ft standard | 8 | Fenway, 1BU, Comm Ave loop |
| 32 ft standard | 3 | Hyatt route, academic year only |
| 60 ft articulated | 2 | **Comm Ave loop and 1BU** (the artics are specific to Comm Ave) |

13 buses, five routes, 44,000+ riders served (READ, BU sponsorship sheet May 2025). Earlier: 8
buses in 2011, 10 in 2016, about 11,000 riders on a busy day, 1.9 M/year, about 7am to midnight.

- 60 ft: three axles, full-height concertina bellows (worn black ribbed material, rebuilt in 2017,
  READ), turntable plate. Doors ESTIMATE: front single, mid double, third double aft of the bellows.
- 40 ft: same family as the city bus.
- Base scheme (ESTIMATE): white body, deep scarlet band full length at about sill height, scarlet
  below the windows at the front third, dark grey skirt and bumpers, light grey roof.
- **Full-body advertising wraps are READ** across all three sizes. Model consequence: on two or
  three vehicles the whole flank and rear become ONE flat saturated colour field edge to edge,
  glazing cut out, roof / skirt / bumpers in base colour, a reserved uncoloured rectangle low
  between the doors. No artwork, no type.
- Service-name strip above the window line: a flat colour strip, no lettering. One amber
  destination display above the windscreen (ESTIMATE).

## 5. Green Line cars

| | Built | Count | Sections / articulations | Length | Width | Floor | Doors per side |
|---|---|---|---|---|---|---|---|
| Type 7 | 1986-88 + 1997 | 84 active | 2 / 1 | 72 ft (22 m) | 102-104 in | high | 2, outward-FOLDING (ESTIMATE from 4 total, READ) |
| Type 8 | 1998-2007 | 76 in service | 3 / 2 (Bo'+2'+Bo') | 74 ft 0 in (22,555 mm) | 8 ft 8 in (2,642 mm) | ~75 % low | 3 sliding (ESTIMATE from 6 total, READ) |
| Type 9 | 2017-19 | 24 (3900-3923) | 3 / 2 | 72 ft 0 in (21,946 mm) | 104 in (2,600 mm) | 70 % low | 3 sliding plug (ESTIMATE count) |
| Type 10 | from 2027 | 102 ordered | 7 / 6 | 113 ft 8.4 in (34,656 mm) | 104 in | full low | 5 sliding (READ) |

- Default consist (ESTIMATE from fleet counts plus two READ operating rules): **TYPE 8 LEADING**,
  Type 7 the common trailer, a second Type 8 or occasionally a Type 9. A 2006 settlement requires a
  low-floor car in every train; after a Feb 2025 rear-end collision the DPU directed the MBTA to
  consider Type 8-only leading cars.
- **Two cars per train** (READ; three-car trains ended March 2016; Feb 2023 B service 9-15 trains =
  18-30 LRVs). Type 10s will run as single cars.
- Type 7 folding doors: animate differently from the 8/9 sliders.
- **Pantograph on every car, never a trolley pole**; one single-arm pantograph raised per car on the
  leading section (READ for 8, 9, 10; ESTIMATE for 7).
- Fronts (ESTIMATE, NOT RESOLVED, build from photos): Type 8 rounded, slightly raked, single curved
  windscreen; Type 9 flatter and more angular; Type 7 squarest, two-piece screen, destination box.
- Colours: Types 7/8/9 **lower body green, upper body white**, split at about sill height (READ for
  Type 7, ESTIMATE carried to 8 and 9). Belt-line height and door colour NOT RESOLVED. Type 10
  (public vote 2023): dark green and grey, green doors, white and dark blue(-green) stripe low on
  the body (READ; panel split NOT RESOLVED). Roundel: flat light disc high near the cab, if at all.
  **Intake note:** `refs/survey/transit.json` (Street View, 2026-09) records the car seen at BU
  Central as brushed silver / pale grey body `#C9CDD0` with a green lower band `#2E8B57` and a red
  end accent. The repo observation wins where they differ (see handoff #55 / #58 rule).
- B branch headway Feb 2023: 8 min weekday peak, 8-12 min otherwise (READ). Surface boardings
  26,310 per weekday branch-wide (2010-11, READ).
- Chunk 2 also says platform works raise platforms 8 in and widen them to 7 ft 6 in by end 2026.
  Chunk 6 (later, more specific) says Blandford and Packards Corner are still at or below top of
  rail and their rebuilds are 2027-28 / rescoped. Use chunk 6.

## 6. Kerbside parking

| Stretch | Cross-section | Tag |
|---|---|---|
| West of the BU Bridge (about 730-1047 Comm Ave, Phase 2A, done Aug 2019) | Parking lane FLOATS: parked car's kerb side faces a low buffer kerb that is NOT the sidewalk kerb; then the 3 ft raised buffer, the raised track, then the sidewalk. Doors open into the buffer. Bus stops break the parking line, island between parking lane and track. | READ (design), READ-derived (where cars sit) |
| East of the BU Bridge (about 500-730, Kenmore to the bridge) | Conventional: parking hard against the sidewalk kerb, painted bike lane between the parking lane and moving traffic (door zone). Any quick-build separation since Feb 2023: NOT RESOLVED. | READ |

- No parking (ESTIMATE positions; NOT RESOLVED exactly): each bus stop and island (57 stops at
  Silber Way, Granby, St Mary's, University Rd, Buick, Babcock, 1079 Comm Ave, READ); intersection
  approaches at Blandford, Silber Way, St Mary's, University Rd, the bridge / Carlton signal, Buick,
  Pleasant, Babcock, Amory, Brighton Ave; hydrants; BU kerb cuts and loading docks (notably 700-900
  and the StuVi / West Campus block near Buick St); ADA spaces; the bridge approach turn lanes.
- Meters (READ): Mon-Sat 8am-8pm; Fenway/Kenmore $2.50/h, Allston/Brighton band $2.00/h, Back Bay
  $3.75. Which blocks are metered vs resident permit: NOT RESOLVED (ESTIMATE: Kenmore to bridge
  metered; west of the bridge more permit, metered at retail clusters near Pleasant, Babcock,
  1000-1047).
- Occupancy (ESTIMATE): **90-100 % full** mid-morning to late evening in term time, unbroken except
  at the gaps above. **One or two double-parked vehicles per block** in the right-hand travel lane
  (delivery van, ride-hail with hazards, box truck); on the Phase 2A stretch some stopped in the
  track or across the island approach (READ behaviour, route 57 report).

## NOT RESOLVED (second pass)

MBTA bus colour blocking and route 57 garage / roof variant; Type 7/8/9 nose geometry and belt-line
height; block-by-block metered vs permit; occupancy counts; quick-build separation east of the
bridge since Feb 2023.

## Sources

- 2017 bike counts: https://content.boston.gov/sites/default/files/file/document_files/2018/02/2017_boston_bike_counts_report.pdf
- 2018 bike counts: https://www.boston.gov/departments/boston-bikes/2018-boston-bike-counts
- BU East bike lanes: https://www.boston.gov/departments/transportation/project/commonwealth-avenue-bu-east-bike-lanes
- Phase 2A: https://www.boston.gov/node/12331 ; Phase 3/4: https://www.boston.gov/departments/public-works/commonwealth-avenue-phase-3-and-4
- BU Today 2019: https://bu.edu/articles/2019/comm-ave-makeover-nears-completion
- Streetsblog 2019: https://mass.streetsblog.org/2019/05/09/eyes-on-the-street-commonwealth-avenue-cycletrack-takes-shape
- Route 57 report: https://content.boston.gov/sites/default/files/file/2023/08/BTD_rt57_TPC_speed_reliability_access_report_20230716_0.pdf
- Route 57 open house 2024: https://content.boston.gov/sites/default/files/file/2024/03/BTD_rt57_2024_open_house_boards_20240215_upload.pdf
- Transit app route 57: https://transitapp.com/en/region/boston/mbta/bus-57
- Wikipedia: MBTA bus, Green Line (MBTA), Green Line B branch, Type 7 (wikiwand), Type 8, Type 9, Type 10
- Mass Transit Type 10 paint: https://www.masstransitmag.com/rail/vehicles/press-release/53075493/mbta-reveals-exterior-paint-design-of-new-green-line-type-10-supercars
- Trains: https://trains.com/trn/news-reviews/news-wire/mbta-unveils-new-look-for-green-line-equipment
- Streetsblog Nov 2024: https://mass.streetsblog.org/2024/11/15/heres-the-mbtas-plan-to-make-the-green-line-b-branch-accessible
- BU Shuttle sell sheet: https://www.bu.edu/sponsorships/files/2025/08/2025.05.28_BU_Shuttle_Sell_Sheet_Partner.pdf
- BU Today 2016: https://www.bu.edu/today/2016/bu-shuttle ; 2011: https://www.bu.edu/articles/2011/all-aboard-bu-shuttle-gets-facelift ; 2017 wrap: https://www.bu.edu/today/close-ups/2017/bus-wrap ; https://www.bu.edu/thebus/
- iSeeCars: https://www.iseecars.com/most-popular-car-colors-study , https://www.iseecars.com/articles/what-are-the-most-popular-car-colors-in-each-state
- Carscoops 2026: https://www.carscoops.com/2026/06/2026-color-study/
- S&P vehicle age: https://press.spglobal.com/2025-05-21-U-S-Vehicle-Age-Rises-Again-to-12-8-Years-in-2025,-According-to-S-P-Global-Mobility
- FHWA 2026: https://www.fhwa.dot.gov/policyinformation/pubs/our_nations_highways_2026/vehicles.cfm
- MA DPU rideshare 2025: https://www.mass.gov/info-details/2025-rideshare-data-report
- Boston meters: https://www.boston.gov/departments/parking-clerk/how-do-parking-meters-work
- CTPS trucks: https://ctps.org/data/html/studies/other/Trucks-in-the-South-Boston-Waterfront/Trucks-in-the-South-Boston-Waterfront.html

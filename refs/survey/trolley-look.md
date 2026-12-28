# How the Green Line's cars and stops look (researched 28 December 2026)

**No photograph was looked at.** The network settings of the session refused every photo host (Wikimedia Commons, Flickr, nycsubway.org,
bu.edu, mbta.com, universalhub.com ...) and even the media kits. What follows comes from the texts that a web search quotes, from
`refs/survey/transit.json` (street pictures of June and September 2026, looked at earlier) and from `b5/02-vehicles.md`. Only what is
marked READ stands in one of them. So the "NOT RESOLVED until somebody sees a photo" of 02-vehicles.md section 5 mostly stays.
To look at first: Commons `File:MBTA_Green_Line_Pride_train_near_BU_East_June_2025.jpg` (a Type 7 in a wrap, on this very stretch).

## Cars

| What | Finding | Basis |
|---|---|---|
| Pairs | since 2018 mostly one Type 8 with one Type 7, so that each train has a low-floor car | READ (Wikipedia, Type 8) |
| Type 8 | 74 ft x 8 ft 8 in, 11 ft 9.6 in high, 3 sections, floor 14 in; 6 doors a car | READ (Wikipedia, fandom) |
| Type 7 | 2 sections, floor 35 in, folding doors, air conditioning on the roof; "6 per car" in one text, "four a side" in another; 02-vehicles.md has 4 a car | CONFLICT. Doors left as they were: the riding job builds on them |
| Colours | the older scheme dark green and white, the recent one "light green and steel" (car 3611 repainted) | READ (bostonstreetcars.com); agrees with transit.json: silver body `#C9CDD0`, green `#2E8B57` |
| Where the green is | "lower body green", split at the sill | READ for Type 7; carried over to Type 8, with a light strip along its skirt: ESTIMATE |
| Front, Type 8 | "flat nose, full windshield" | one forum post, weak. Built: screen and sign as one dark face, ESTIMATE |
| Front, Type 7 | square, two-piece screen | ESTIMATE as before |
| Red at the ends | seen | transit.json; its exact shape NOT RESOLVED |
| Doors' colour, exact belt height, sign colour (built amber), places of the numbers, wear | NOT RESOLVED | built plain, ESTIMATE |

## Advertisements on the cars

- They carry them: the agency sells "bus or train wraps" (READ, mbta.com/business/advertising); a restaurant's ads ran on 25 trolleys in 2008
  (READ, Boston Globe); a whole train was wrapped for a ride company in 2018 (READ, WCVB); holiday and Pride wraps in 2025 and 2026 (READ).
- How many are wrapped or carry panels today: NOT RESOLVED. Built: 12 % of the cars wrapped, 45 % with panels, the rest plain. ESTIMATE
  (`SHARE` in `src/trolley-look.js`).
- Panels: king 144 x 30 in, queen 88 x 30 in are the trade's sizes on trains elsewhere (READ: SEPTA and Chicago media kits).
  That these are the ones used here, and their place below the windows: ESTIMATE. The queen on the low car, the king on the high one, because
  that is what fits between doors and trucks.
- Wraps cover windows with a film full of small holes (READ, a rate sheet of another city). That the cab stays free: ESTIMATE.
- Boards along the roof's edge: no source names any. NOT RESOLVED, none built.

## Stops

- Amory Street, Babcock Street: 225 ft platforms, 150 ft canopies, "countdown clocks, digital screens", benches, lighting (READ, boston.com 2021).
  Built: the hung screen now names the next train's minutes, one of two cases is a lit screen. Number and places: ESTIMATE.
- Shelter posters in this city: 68.5 x 47.5 in (READ, Intersection's Boston kit, for street shelters). Whether the platforms of BU East, BU Central
  and Blandford Street have poster cases: NOT RESOLVED. Built: one a platform, ESTIMATE; easy to take out (`ads`, `endCase` in `STATIONS_STOPS`).
- Packard's Corner: nothing added ("no amenities at all" outbound, 11-second-pass).
- Fares are paid on the cars at every door; for the street stops the readers are on the vehicles (READ, an official in 2017; NBC Boston 2024).
  So no machine and no reader stands on a platform. Readers at the doors belong to the inside of the car (`area-trolley-ride`).
- Line map: maps were promised for the 2021 stops (READ); built on the information panels, names of this game's stops only.
- Warning strips, benches, name boards: left as built.

Sources: en.wikipedia.org/wiki/MBTA_AnsaldoBreda_Type_8, .../MBTA_Kinki_Sharyo_Type_7; metro-trains-database.fandom.com (Type 7, Type 8);
bostonstreetcars.com/trolley-types-of-boston.html; railroad.net/what-are-boston-trolley-types-t107803.html; mbta.com/business/advertising;
bostonglobe.com 6 June 2008 "Hook, line, or stinker?"; wcvb.com/article/mbta-green-line-train-covered-in-lyft-advertisement/19611521;
capeanncurrent.com 25 December 2026 (holiday trains); intersection.com Boston, Philadelphia and Chicago media kits; go-rts.com Ad-Rate-Sheets-Exteriors.pdf;
boston.com 12 November 2021 (new B branch stations); masslive.com November 2017, nbcboston.com 2024 (fare readers). All as quoted by a search, none opened.

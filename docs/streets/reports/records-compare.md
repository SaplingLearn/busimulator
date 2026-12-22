# Rules against records, by street

Written by `node tools/test_street_records.mjs --compare docs/streets/reports`. "real" = records after cleaning, "rule" = what the
game drew without them, "off" = median distance in metres from a real one to the nearest one the rule had. A thing
counts for the nearest named street within 18 m; the 30 streets with most records.

| Street | lamps real | rule | off | hydrants real | rule | off | trees real | before | off |
|---|---|---|---|---|---|---|---|---|---|
| **All of the map** | 1755 | 2062 | 12.2 | 249 | 274 | 37.9 | 2857 | 1286 | 11.6 |
| Commonwealth Avenue | 326 | 262 | 9.1 | 48 | 20 | 51.8 | 468 | 208 | 20.0 |
| Dr. Paul Dudley White Path | 75 | 79 | 18.1 | 0 | 0 |  | 435 | 420 | 0.0 |
| Beacon Street | 106 | 166 | 8.4 | 20 | 18 | 23.8 | 136 | 13 | 85.3 |
| Memorial Drive | 41 | 1 | 29.0 | 7 | 0 | 76.5 | 155 | 77 | 3.0 |
| Storrow Drive | 84 | 2 | 32.8 | 4 | 0 | 81.5 | 86 | 86 | 0.0 |
| Boylston Street | 61 | 31 | 14.6 | 5 | 2 | 80.0 | 100 | 1 | 171.2 |
| Bay State Road | 44 | 49 | 9.9 | 15 | 12 | 28.2 | 116 | 19 | 52.3 |
| Vassar Street | 22 | 23 | 11.1 | 7 | 4 | 29.7 | 48 | 36 | 1.4 |
| Massachusetts Turnpike | 64 | 3 | 44.7 | 0 | 1 |  | 2 | 2 | 0.0 |
| Van Ness Street | 22 | 13 | 12.1 | 0 | 2 |  | 43 | 15 | 27.6 |
| Marlborough Street | 32 | 8 | 11.7 | 2 | 4 | 29.6 | 31 | 0 | 58.5 |
| Amherst Alley | 16 | 13 | 13.1 | 4 | 3 | 20.3 | 45 | 35 | 1.9 |
| Ipswich Street | 26 | 23 | 15.7 | 6 | 5 | 33.1 | 31 | 0 | 103.4 |
| Park Drive | 38 | 7 | 17.0 | 5 | 0 | 60.4 | 13 | 0 | 218.3 |
| Harry Agganis Way | 40 | 17 | 10.1 | 5 | 3 | 32.2 | 8 | 0 | 267.1 |
| Back Street | 22 | 1 | 41.8 | 1 | 0 | 71.7 | 26 | 26 | 0.0 |
| Charlesgate East | 19 | 19 | 7.3 | 3 | 4 | 39.1 | 28 | 28 | 0.0 |
| Brookline Avenue | 28 | 40 | 7.3 | 6 | 3 | 25.5 | 18 | 0 | 85.8 |
| Lansdowne Street | 31 | 9 | 11.3 | 3 | 4 | 9.7 | 13 | 0 | 118.6 |
| Lost Emerald Necklace | 1 | 6 | 16.8 | 0 | 0 |  | 43 | 0 | 290.2 |
| Massachusetts Avenue | 26 | 43 | 8.9 | 1 | 1 | 19.2 | 17 | 1 | 96.7 |
| Cummington Mall | 13 | 15 | 12.9 | 5 | 0 | 76.5 | 29 | 0 | 171.6 |
| Hemenway Street | 31 | 11 | 9.9 | 2 | 1 | 66.9 | 11 | 0 | 176.5 |
| Jersey Street | 24 | 9 | 10.3 | 3 | 3 | 19.6 | 17 | 4 | 21.1 |
| Henry Street | 0 | 8 |  | 0 | 2 |  | 41 | 0 | 126.7 |
| Waverly Street | 0 | 20 |  | 2 | 4 | 51.6 | 39 | 3 | 66.7 |
| Soldiers Field Road | 33 | 0 | 61.3 | 0 | 0 |  | 5 | 5 | 0.0 |
| Buswell Street | 22 | 9 | 10.6 | 2 | 3 | 11.9 | 14 | 0 | 314.2 |
| Deerfield Street | 13 | 6 | 12.3 | 2 | 0 | 38.1 | 21 | 0 | 42.5 |
| Audrey Street | 8 | 9 | 10.4 | 1 | 4 | 4.6 | 23 | 11 | 3.0 |

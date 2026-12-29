# Which buildings are residences of the university (28 December 2026)

The owner's rule: "none of the dorms they shoud be able to walk into". In every building of the first list no student's room and no
flat can be entered; halls, stairs, corridors, laundries, study rooms and common rooms stay open. The list the game reads is
`tools/interiors/residences.json`, the rule `tools/interiors/_residences.py`, the check `tools/test_interiors.mjs`.
Only the building and that it is university housing stands here: no names, no unit numbers.

## Sources
- A, READ: the university's housing pages, with a page for each residence: bu.edu/housing/residence/ (its sub-pages for brownstones and
  apartments) and bu.edu/housing/graduate-residences/. Read on 28 December 2026.
- B, READ: "Table 3-1: List of Residential Properties" in the university's Institutional Master Plan Notification Form of October 2022,
  bu.edu/community/files/2022/11/2023-2033-BU-CRC-IMPNF.pdf, pages 3-1 to 3-9. It holds flats for staff and graduates too. Table 3-2 there lists
  the houses used for teaching and offices.
- Which building has which address: `addr:*` of the offline map (`tools/osm-snapshot`). Two houses have none there and got theirs by their
  place in the row (72 and 82 Bay State Road).
- "bu" in `building-checklist.csv` was no help: it stands on private houses too.

## Residences: 188 buildings with an inside
175 houses (rule applied) and 13 large halls, drawn by hand with their rooms shut already. In both lists 158, only A 3, only B 23, NOT RESOLVED 4.

| address | building | source |
|---|---|---|
| 275 Babcock Street (large hall) | way/813732836 | A, B |
| 277 Babcock Street (large hall) | way/29680668 | A, B |
| 11 Bay State Road | relation/9679644 | B |
| 56 Bay State Road | relation/9679558 | A, B |
| 58 Bay State Road | relation/9679559 | A, B |
| 59 Bay State Road | relation/9679544 | B |
| 60 Bay State Road | relation/9679560 | A, B |
| 61 Bay State Road | relation/9679545 | B |
| 62 Bay State Road | relation/9679561 | A, B |
| 65 Bay State Road | relation/9679547 | B |
| 68 Bay State Road | relation/9679564 | B |
| 69 Bay State Road | relation/9679549 | B |
| 70 Bay State Road | relation/9679565 | B |
| 71 Bay State Road | relation/9679550 | B |
| 72 Bay State Road (by its place) | relation/9679566 | NOT RESOLVED |
| 73 Bay State Road | relation/9679551 | B |
| 74 Bay State Road | relation/9679567 | A, B |
| 75 Bay State Road | relation/9679552 | B |
| 76 Bay State Road | relation/9679568 | A, B |
| 77 Bay State Road | relation/9679553 | B |
| 78 Bay State Road | relation/9679569 | A, B |
| 79 Bay State Road | relation/9679554 | A, B |
| 80 Bay State Road | relation/9679570 | A, B |
| 81 Bay State Road | relation/9679555 | A, B |
| 82 Bay State Road (by its place) | relation/9679571 | A, B |
| 83 Bay State Road | relation/9679556 | A, B |
| 84 Bay State Road | relation/9679572 | A, B |
| 86 Bay State Road | relation/9679573 | A, B |
| 88 Bay State Road | relation/9679574 | A, B |
| 90 Bay State Road | relation/9679575 | A, B |
| 91 Bay State Road (large hall) | way/29863053 | A, B |
| 92 Bay State Road | relation/9679576 | A, B |
| 94 Bay State Road | way/316156070 | A, B |
| 96 Bay State Road | way/29650729 | B |
| 110 Bay State Road | way/1237917174 | A, B |
| 110 Bay State Road | way/29650727 | A, B |
| 113 Bay State Road | relation/9685865 | B |
| 115 Bay State Road | relation/9685866 | A, B |
| 117 Bay State Road | relation/9685867 | A, B |
| 124 Bay State Road | relation/9685885 | B |
| 126 Bay State Road | relation/9685886 | A |
| 131 Bay State Road | relation/9685872 | B |
| 133 Bay State Road | relation/9685873 | A, B |
| 135 Bay State Road | relation/9685874 | A, B |
| 139 Bay State Road | relation/9685876 | A, B |
| 140 Bay State Road (large hall) | way/242272535 | A, B |
| 153 Bay State Road | relation/9685966 | A, B |
| 155 Bay State Road | relation/9685967 | NOT RESOLVED |
| 157 Bay State Road | relation/9685968 | A, B |
| 158 Bay State Road | relation/9685999 | A, B |
| 159 Bay State Road | relation/9685969 | A, B |
| 160 Bay State Road | relation/9686000 | A, B |
| 161 Bay State Road | relation/9685970 | A, B |
| 162 Bay State Road | relation/9686001 | A, B |
| 163 Bay State Road | relation/9685971 | A, B |
| 164 Bay State Road | relation/9686002 | A, B |
| 165 Bay State Road | way/697017309 | A |
| 166 Bay State Road | relation/9686003 | A, B |
| 167 Bay State Road | relation/9685973 | A, B |
| 168 Bay State Road | relation/9686004 | A, B |
| 169 Bay State Road | relation/9685974 | A, B |
| 171 Bay State Road | relation/9685975 | A, B |
| 172 Bay State Road | relation/9686005 | A, B |
| 173 Bay State Road | relation/9685976 | A, B |
| 174 Bay State Road | relation/9686006 | NOT RESOLVED |
| 175 Bay State Road | relation/9685977 | A, B |
| 176 Bay State Road | relation/9686007 | A, B |
| 177 Bay State Road | relation/9685978 | A, B |
| 178 Bay State Road | relation/9686008 | A, B |
| 179 Bay State Road | relation/9685979 | A, B |
| 180 Bay State Road | relation/9686009 | A, B |
| 181 Bay State Road | relation/9685980 | A, B |
| 182 Bay State Road | relation/9686010 | A, B |
| 183 Bay State Road | relation/9685981 | A, B |
| 184 Bay State Road | relation/9686011 | A, B |
| 186 Bay State Road | relation/9686012 | A, B |
| 188 Bay State Road | relation/9686013 | A, B |
| 189 Bay State Road | relation/9685984 | NOT RESOLVED |
| 190 Bay State Road | relation/9686014 | A, B |
| 191 Bay State Road | relation/9685985 | B |
| 192 Bay State Road | relation/9686015 | A, B |
| 193 Bay State Road | relation/9685986 | B |
| 194 Bay State Road | relation/9686016 | A, B |
| 195 Bay State Road | relation/9685987 | A, B |
| 196 Bay State Road | relation/9686017 | A, B |
| 197 Bay State Road | relation/9685988 | A, B |
| 198 Bay State Road | relation/9686018 | A, B |
| 199 Bay State Road | relation/9685989 | A, B |
| 200 Bay State Road | relation/9686019 | A, B |
| 201 Bay State Road | relation/9685990 | A, B |
| 202 Bay State Road | relation/9686020 | A, B |
| 203 Bay State Road | relation/9685991 | A, B |
| 204 Bay State Road | relation/9686021 | A, B |
| 205 Bay State Road | relation/9685992 | A, B |
| 206 Bay State Road | relation/9686022 | A, B |
| 207 Bay State Road | relation/9685993 | A, B |
| 208 Bay State Road | relation/9686023 | A, B |
| 209 Bay State Road | relation/9685994 | A, B |
| 210 Bay State Road | relation/9686024 | A, B |
| 212 Bay State Road | relation/9686025 | A, B |
| 214 Bay State Road | relation/9686026 | A, B |
| 610 Beacon Street (large hall) | way/29557600 | A, B |
| 822 Beacon Street | relation/9685897 | A, B |
| 822 Beacon Street | relation/9685898 | A, B |
| 824 Beacon Street | relation/9685896 | A, B |
| 826 Beacon Street | relation/9685895 | A, B |
| 828 Beacon Street | relation/9685894 | A, B |
| 830 Beacon Street | relation/9685893 | A, B |
| 832 Beacon Street | relation/9685892 | A, B |
| 834, 836 Beacon Street | relation/9685891 | A, B |
| 836 Beacon Street | relation/9685890 | A, B |
| 844, 844A Beacon Street | relation/9685899 | A, B |
| 845 Beacon Street | way/1258740896 | A, B |
| 848 Beacon Street | relation/9685900 | A, B |
| 850 Beacon Street | relation/9685901 | A, B |
| 852 Beacon Street | relation/9685902 | A, B |
| 853 Beacon Street | way/1258740892 | A, B |
| 856 Beacon Street | relation/9685904 | A, B |
| 858 Beacon Street | relation/9685905 | B |
| 860 Beacon Street | relation/9685906 | A, B |
| 862 Beacon Street | relation/9685907 | A, B |
| 864 Beacon Street | relation/9685908 | A, B |
| 866 Beacon Street | relation/9685909 | A, B |
| 867 Beacon Street | way/1258740887 | A, B |
| 870 Beacon Street | relation/9685911 | A, B |
| 872 Beacon Street | relation/9685912 | A, B |
| 906, 906A Beacon Street | relation/9685915 | A, B |
| 908 Beacon Street | relation/9685916 | A, B |
| 10 Buick Street (large hall) | way/29927783 | A, B |
| 1, 1A Buswell Street | relation/9685943 | A, B |
| 1A Buswell Street | relation/9685944 | A, B |
| 2 Buswell Street | way/1189270382 | A, B |
| 3 Buswell Street | relation/9685945 | A, B |
| 5 Buswell Street | relation/9685946 | A, B |
| 6 Buswell Street | way/1189270381 | A, B |
| 7 Buswell Street | relation/9685947 | A, B |
| 11 Buswell Street | relation/9685949 | A, B |
| 13 Buswell Street | relation/9685950 | A |
| 14 Buswell Street (large hall) | way/1189270380 | A, B |
| 15 Buswell Street | relation/9685951 | A, B |
| 17 Buswell Street | relation/9685952 | A, B |
| 22 and 24 Buswell Street (large hall) | relation/65258 | A, B |
| 29 Buswell Street | relation/9685955 | A, B |
| 31 Buswell Street | relation/9685956 | A, B |
| 33 Buswell Street | relation/9685957 | A, B |
| 34 Buswell Street | way/1189420778 | A, B |
| 34 Buswell Street | way/1189420781 | A, B |
| 35 Buswell Street | relation/9685958 | A, B |
| 37 Buswell Street | relation/9685959 | A, B |
| 38 Buswell Street | way/1189420779 | A, B |
| 39 Buswell Street | relation/9685960 | A, B |
| 40 Buswell Street | way/1189420780 | A, B |
| 41 Buswell Street | relation/9685961 | A, B |
| 43 Buswell Street | relation/9685962 | A, B |
| 44 Buswell Street | way/29680872 | A, B |
| 45 Buswell Street | relation/9685963 | A, B |
| 47 Buswell Street | relation/9685964 | A, B |
| 48 Buswell Street | way/1189420782 | A, B |
| 52 Buswell Street | way/1189420783 | A, B |
| 55 Buswell Street | relation/9685965 | A, B |
| 141 Carlton Street | way/29635363 | A, B |
| 481 Commonwealth Avenue | relation/9712512 | A, B |
| 483 Commonwealth Avenue | relation/9712513 | A, B |
| 575 Commonwealth Avenue (large hall) | way/316156067 | A, B |
| 580 Commonwealth Avenue (large hall) | way/29952155 | A, B |
| 625 Commonwealth Avenue | relation/9686031 | A, B |
| 700 Commonwealth Avenue (large hall) | relation/20512578 | A, B |
| 708 Commonwealth Avenue | way/1189253165 | A, B |
| 710 Commonwealth Avenue | way/1189253164 | A, B |
| 714 Commonwealth Avenue | way/1189253162 | A, B |
| 722, 726 Commonwealth Avenue | way/1189253160 | A, B |
| 728 Commonwealth Avenue | way/1189253159 | A, B |
| 1019 Commonwealth Avenue (large hall) | way/300840086 | A, B |
| 7 Euston Street | relation/9685930 | A, B |
| 19 Euston Street | relation/9685927 | B |
| 33 Harry Agganis Way (large hall) | way/155291470 | A, B |
| 80 Ivy Street | relation/9811332 | B |
| 82 Ivy Street | relation/9811333 | B |
| 46 Mountfort Street | way/1189270383 | A, B |
| 96, 98, 100 Mountfort Street | way/29786702 | A, B |
| 500, 504 Park Drive | way/29904193 | A, B |
| 509 Park Drive | relation/9685953 | A, B |
| 514, 516, 518, 520, 522 Park Drive | way/29680834 | A, B |
| 515 Park Drive | way/29829063 | A, B |
| 2 Raleigh Street | relation/9679543 | B |
| 90 Saint Mary's Street | way/1189420784 | A, B |
| 53 Worthington Road | way/29793580 | B |
| 25 Aberdeen Street | way/29588011 | A, B |

### NOT RESOLVED, counted as residences because they stand in a row of them
- 155, 174 and 189 Bay State Road: the map calls them dormitories, neither A nor B has them, nor does Table 3-2.
- 72 Bay State Road: the map gives no address; by its place it is 72, which no list has.

### Worth knowing
- 165 Bay State Road is a residence by A (Lavender House); the map still shows the fraternity that was there. B, which is older, does not have it.
- 708 to 714 Commonwealth Avenue: 708, 710 and 714 are residences over shops (A, B), 712 is in neither. The offices we had drawn over the shop at 708 are shut now.
- 53 Worthington Road is in B as a residence of staff, but it is drawn with students' rooms: they are shut.
- 150 Mountfort Street is in B as a residence of staff; it is drawn as a practice and has no flat. Left as it is. 627 Commonwealth Avenue
  (A, B): only its shop is built, nothing of the flats. Left as it is.
- 16 Arundel Street (A, B): the map has only a 12 there, drawn as an office without a flat. Whether they are the same house is NOT RESOLVED.
- Residences without an inside, so nothing to shut: 512, 517 to 521, 531, 855, 875 and 1053 Beacon Street, 273 Babcock Street, 27 Aberdeen Street,
  455 and 457 Park Drive, 37 to 39 Carlton Street, 37 to 47 St. Mary's Street, 53 to 57 Deerfield Street, 83 Ivy Street.

## Not residences of the university: 70 buildings with a flat or a bedroom one can enter
In neither A nor B. They are left exactly as they were; the owner wants them left open, 28 December 2026 (`PRIVATE_HOUSES_TOO` in `_residences.py`).
97, 99, 111 and 119 Bay State Road are houses of fraternities and student societies, by the map not of this university: other people's
student housing, so the owner may want them shut as well.

| address | building |
|---|---|
| no address on the map | way/212272574 |
| no address on the map | way/29745294 |
| no address on the map | way/29802915 |
| no address on the map | way/485214630 |
| no address on the map | way/485216314 |
| 19, 21 Aberdeen Street | way/29792470 |
| 9 Bay State Road | relation/9679643 |
| 12, 13 Bay State Road | relation/9679645 |
| 15 Bay State Road | relation/9679646 |
| 17 Bay State Road | relation/9679647 |
| 19 Bay State Road | relation/9679648 |
| 21 Bay State Road | relation/9679649 |
| 23 Bay State Road | relation/9679650 |
| 25 Bay State Road | relation/9679651 |
| 27 Bay State Road | relation/9679652 |
| 29 Bay State Road | relation/9679653 |
| 31 Bay State Road | relation/9679654 |
| 33 Bay State Road | relation/9679655 |
| 35 Bay State Road | relation/9679656 |
| 37 Bay State Road | relation/9679657 |
| 39 Bay State Road | relation/9679658 |
| 41 Bay State Road | relation/9679659 |
| 43 Bay State Road | relation/9679660 |
| 45 Bay State Road | relation/9679661 |
| 47 Bay State Road | relation/9679662 |
| 52 Bay State Road | relation/9679557 |
| 64 Bay State Road | relation/9679562 |
| 66 Bay State Road | relation/9679563 |
| 97 Bay State Road | way/29949141 |
| 99 Bay State Road | way/871988068 |
| 111 Bay State Road | way/228160352 |
| 119 Bay State Road | relation/9685868 |
| 120 Bay State Road | relation/9685883 |
| 127 Bay State Road | relation/9685871 |
| 129 Bay State Road | relation/9685864 |
| 137 Bay State Road | relation/9685875 |
| 583 Beacon Street | relation/9712521 |
| 585 Beacon Street | relation/9712522 |
| 587 Beacon Street | relation/9712523 |
| 589 Beacon Street | relation/9712524 |
| 591 Beacon Street | relation/9712525 |
| 842 Beacon Street | relation/9685888 |
| 847 Beacon Street | way/1258740895 |
| 849 Beacon Street | way/1258740894 |
| 851 Beacon Street | way/1258740893 |
| 854 Beacon Street | relation/9685903 |
| 868 Beacon Street | relation/9685910 |
| 869 Beacon Street | way/1258740886 |
| 871 Beacon Street | way/1258740885 |
| 873 Beacon Street | way/1258740884 |
| 910 Beacon Street | way/29635323 |
| 9 Buswell Street | relation/9685948 |
| 463 Commonwealth Avenue | relation/9712504 |
| 465 Commonwealth Avenue | relation/9712505 |
| 467 Commonwealth Avenue | relation/9712506 |
| 469 Commonwealth Avenue | relation/9712507 |
| 476 Commonwealth Avenue | way/825276176 |
| 478 Commonwealth Avenue | way/825276174 |
| 480 Commonwealth Avenue | way/825276184 |
| 482 Commonwealth Avenue | way/825276182 |
| 484 Commonwealth Avenue | way/825276180 |
| 493 Commonwealth Avenue | relation/9712517 |
| 495 Commonwealth Avenue | relation/9712519 |
| 623 Commonwealth Avenue | relation/9686030 |
| 712 Commonwealth Avenue | way/1189253163 |
| 1018, 1020 Commonwealth Avenue | way/1119478979 |
| 459 Park Drive | way/1235203386 |
| 499,503 Park Drive | way/29793868 |
| 519 Park Drive | way/29629081 |
| 87 Saint Mary's Street | relation/9811331 |

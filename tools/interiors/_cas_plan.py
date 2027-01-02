"""The plan of cas.py: storeys, the lines of the bays, every room with its outline, number, use and door, the shut doors, the stairs.

No floor plan of the house is published. READ (refs/survey/cas-inside.md): which rooms there are, on which floor, their seats, seating and
boards; lounge 105 on the avenue opposite the dean; 522 and B12 at the back, one over the other; lifts at the west end; the stair to
the observatory beside 520; offices of the graduate school at 705. ESTIMATE: everything else here, above all the place of each room
along the corridor (odd numbers on the avenue, even ones at the back, rising to the east), the widths, the place of stairs and
washrooms, the suites behind one number, and that B18 and B20 lie in the east wing, where there is room for them.

Plan: u east along the avenue from the plaza, v into the block. Floor k is the college's floor k + 1, k = -1 the basement.
"""
LEVEL = {-1: -1.80, 0: 2.05, 1: 5.90, 2: 9.76, 3: 13.62, 4: 17.48, 5: 20.65}         # floors, metres over the pavement: fitted to the real windows
LABEL = {-1: "B", 0: "1", 1: "2", 2: "3", 3: "4", 4: "5", 5: "6"}
HIGH = {-1: 3.5, 0: 3.5, 1: 3.5, 2: 3.5, 3: 3.5, 4: 2.85, 5: 2.70}                    # clear height of the rooms
HALL = {k: min(3.3, h) for k, h in HIGH.items()}                                      # and of the corridors
TOP = 20.33                                                                           # ceiling of the fifth floor

S0, S1 = 1.03, 0.35                    # inner face of the front: the long wing, the east wing (from u 63.1 on)
C0, C1 = 9.50, 12.90                   # the corridor
F1, N0 = 9.35, 13.05                   # where the front rooms end and the back rooms begin
JOINT = 63.2                           # from here on the east wing
EAST, WEST = 87.40, 0.77
NORTH = ((3.72, 21.60), (8.42, 22.13), (16.05, 21.50), (63.12, 21.78), (77.55, 22.13), (99, 21.38))      # inner face of the back wall: (up to this u, v)
G = 0.06                               # half a partition

FB = lambda n: 8.55 + 3.3 * n          # lines between the bays of the front: bay n lies between FB(n) and FB(n + 1); bay 7 is the main entrance
BB = lambda n: 16.15 + 3.3 * n         # and of the back; bay 5 is the main stair


def front(u0, u1, v0=None, v1=F1):
    """The outline of a room on the avenue."""
    v = v0 if v0 is not None else S0 if u0 < JOINT - 0.2 else S1
    return [(u0, v), (u1, v), (u1, v1), (u0, v1)]


def back(u0, u1, v0=N0, v1=None):
    """The outline of a room at the back: its outer wall follows the building's."""
    if v1 is not None:
        return [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    top, lo = [], -9
    for to, v in NORTH:
        a, b = max(u0, lo), min(u1, to)
        if b - a > 0.3:
            top += [(a, v), (b, v)]
        lo = to
    top[0], top[-1] = (u0, top[0][1]), (u1, top[-1][1])
    return [(u0, v0), (u1, v0)] + top[::-1]


bay = lambda n, m: front(FB(n) + G, FB(m) - G)
rear = lambda n, m: back(BB(n) + G, BB(m) - G)
WIDE = dict(w=1.6, leaves=2)

# name: (floor, outline, use, look, where its door on the corridor is (u), more). look: LOOKS in cas.py. more: how the door is; number: what
# the plate beside it says; via: the room one comes from, when that is not the corridor (then the third last value is a place on their common wall).
ROOMS = {
    # ---- basement
    "office B02": (-1, back(WEST, 8.35), "office", "office", 7.4, dict(number="B02")),
    "washroom men B": (-1, back(8.50, 12.20), "washroom", "wash", 9.4, dict(number="MEN")),
    "washroom women B": (-1, back(12.32, 16.00), "washroom", "wash", 15.1, dict(number="WOMEN")),
    "office B04": (-1, rear(0, 1), "office", "office", 17.1, dict(number="B04")),
    "office B05": (-1, bay(3, 6), "office", "office", 27.3, dict(number="B05")),
    "classroom B06A": (-1, rear(1, 3), "classroom", "old", 25.0, dict(number="B06A")),
    "classroom B06B": (-1, rear(3, 5), "classroom", "old", 31.6, dict(number="B06B")),
    "lab B08A": (-1, rear(6, 8), "classroom", "old", 41.5, dict(number="B08A")),
    "lab B08B": (-1, rear(8, 9), "classroom", "old", 44.8, dict(number="B08B")),
    "lecture hall B12": (-1, back(BB(9) + G, 62.85), "lecture hall", "hall", 47.1, dict(number="B12", y=-2.60, **WIDE)),
    "lecture hall B18": (-1, back(JOINT, 73.59), "lecture hall", "hall", 64.6, dict(number="B18", **WIDE)),
    "case room B20": (-1, back(73.71, 82.94), "lecture hall", "hall", 75.0, dict(number="B20", **WIDE)),
    # ---- first floor
    "study lounge 105": (0, front(12.0, FB(7) - G), "lounge", "lounge", None, dict(number="105")),
    "meeting room 105 west": (0, front(7.12, 11.85, v1=5.10), "meeting room", "lounge", 3.9, dict(via="study lounge 105", glazed=True)),
    "meeting room 105 east": (0, front(7.12, 11.85, v0=5.25), "meeting room", "lounge", 7.3, dict(via="study lounge 105", glazed=True)),
    "dean's office 106": (0, back(BB(0) + G, BB(5) - G, v1=17.20), "office", "office", 24.4, dict(number="106", **WIDE)),
    "dean's room 1": (0, back(BB(0) + G, BB(2) - G, v0=17.35), "office", "office", 21.6, dict(via="dean's office 106")),
    "dean's room 2": (0, back(BB(2) + G, BB(4) - G, v0=17.35), "office", "office", 24.0, dict(via="dean's office 106")),
    "dean's room 3": (0, back(BB(4) + G, BB(5) - G, v0=17.35), "office", "office", 30.5, dict(via="dean's office 106")),
    "office 109": (0, bay(9, 12), "office", "office", 46.9, dict(number="109")),
    "graduate office 112": (0, back(JOINT, 70.29), "office", "office", 65.0, dict(number="112", **WIDE)),
    "seminar room 114A": (0, back(70.41, 73.59), "seminar room", "new", 72.6, dict(number="114A")),
    "seminar room 114B": (0, back(73.71, 77.35), "seminar room", "new", 74.7, dict(number="114B")),
    "washroom all 1": (0, back(77.47, 79.58, v1=17.6), "washroom", "wash", 78.5, dict(number="WC")),
    "classroom 116": (0, back(79.70, EAST), "classroom", "new", 86.3, dict(number="116")),
    # ---- second floor
    "classroom 201": (1, front(7.12, FB(2) - G), "classroom", "old", 14.1, dict(number="201")),
    "classroom 203": (1, bay(2, 5), "classroom", "old", 23.9, dict(number="203")),
    "lecture hall 211": (1, bay(8, 12), "lecture hall", "hall", 36.5, dict(number="211", **WIDE)),
    "classroom 213": (1, bay(12, 15), "classroom", "old", 56.9, dict(number="213")),
    "washroom all 2": (1, back(5.90, 8.35, v1=15.60), "washroom", "wash", 7.4, dict(number="WC")),
    "washroom men 2": (1, back(8.50, 12.20), "washroom", "wash", 9.4, dict(number="MEN")),
    "washroom women 2": (1, back(12.32, 16.00), "washroom", "wash", 15.1, dict(number="WOMEN")),
    "classroom 204A": (1, rear(0, 2), "classroom", "old", 17.2, dict(number="204A")),
    "classroom 204B": (1, rear(2, 4), "classroom", "old", 23.8, dict(number="204B")),
    "classroom 208": (1, rear(6, 8), "classroom", "old", 37.0, dict(number="208")),
    "classroom 212": (1, rear(9, 11), "classroom", "wheels", 46.9, dict(number="212")),
    "classroom 214": (1, rear(11, 13), "classroom", "wheels", 58.0, dict(number="214")),
    "classroom 216": (1, back(JOINT, 73.59), "classroom", "old", 64.4, dict(number="216")),
    "classroom 218": (1, back(73.71, 79.58), "classroom", "old", 74.7, dict(number="218")),
    "classroom 220": (1, back(79.70, EAST), "classroom", "old", 86.3, dict(number="220")),
    # ---- third floor
    "classroom 303A": (2, front(7.12, FB(1) - G), "classroom", "old", 10.8, dict(number="303A")),
    "classroom 306": (2, back(8.50, 16.00), "classroom", "wheels", 14.9, dict(number="306")),
    "seminar room 310": (2, rear(0, 2), "seminar room", "new", 17.2, dict(number="310")),
    "classroom 312": (2, rear(2, 4), "classroom", "new", 23.8, dict(number="312")),
    "lecture hall 313": (2, bay(8, 12), "lecture hall", "hall", 36.5, dict(number="313", **WIDE)),
    "classroom 314": (2, rear(6, 8), "classroom", "new", 41.5, dict(number="314")),
    "classroom 315": (2, bay(12, 15), "classroom", "old", 56.9, dict(number="315")),
    "classroom 316": (2, rear(8, 10), "classroom", "new", 43.6, dict(number="316")),
    "classroom 318": (2, rear(10, 12), "classroom", "new", 54.7, dict(number="318")),
    "classroom 320": (2, back(BB(12) + G, 62.85), "classroom", "new", 56.8, dict(number="320")),
    # ---- fourth floor; the lower half of 522 takes the back from bay 9 on
    "office 400": (3, back(4.47, 8.35), "office", "office", 7.4, dict(number="400")),
    "office 400B": (3, back(WEST, 4.35), "office", "office", 14.3, dict(via="office 400", number="400B")),
    "office 402": (3, back(8.50, 16.00), "office", "office", 9.5, dict(number="402")),
    "office 402B": (3, rear(0, 1), "office", "office", 14.3, dict(via="office 402", number="402B")),
    "office 403": (3, front(7.12, FB(1) - G), "office", "office", 10.8, dict(number="403")),
    "office 404A": (3, rear(1, 2), "office", "office", 21.7, dict(number="404A")),
    "office 404B": (3, rear(2, 3), "office", "office", 23.8, dict(number="404B")),
    "office 405": (3, bay(1, 2), "office", "office", 12.9, dict(number="405")),
    "office 406": (3, rear(3, 5), "office", "office", 27.1, dict(number="406")),
    "office 411": (3, bay(8, 10), "office", "office", 40.5, dict(number="411")),
    "office 412": (3, rear(6, 8), "office", "office", 37.0, dict(number="412")),
    "lab 415": (3, bay(10, 13), "classroom", "old", 42.6, dict(number="415")),
    "office 416A": (3, rear(8, 9), "office", "office", 43.6, dict(number="416A")),
    "office 417": (3, bay(13, 14), "office", "office", 52.5, dict(number="417")),
    "office 417B": (3, bay(14, 15), "office", "office", 57.0, dict(number="417B")),
    "office 418": (3, back(JOINT, 66.99), "office", "office", 66.0, dict(number="418")),
    "office 418A": (3, back(67.11, 70.29), "office", "office", 68.1, dict(number="418A")),
    "observing room": (3, back(70.41, 77.35), "office", "office", 71.5, dict(number="OBSERVING")),
    "office 422": (3, back(77.47, 82.94), "office", "office", 78.5, dict(number="422")),
    "office 422B": (3, back(83.06, EAST), "office", "office", 86.3, dict(number="422B")),
    "lecture hall 522": (3, back(BB(9) + G, 62.85), "lecture hall", "hall", 47.4, dict(number="522", h=TOP - LEVEL[3], **WIDE)),     # its upper door: OVER
    # ---- fifth floor
    "seminar lounge 500": (4, back(WEST, 8.35), "lounge", "office", 7.4, dict(number="500")),
    "office 501": (4, front(7.12, FB(1) - G), "office", "office", 10.8, dict(number="501")),
    "seminar room 502": (4, back(8.50, 16.00), "seminar room", "old", 14.9, dict(number="502")),
    "office 506": (4, back(BB(0) + G, BB(2) - G, v1=16.60), "office", "office", 19.4, dict(number="506")),
    "office 506A": (4, back(BB(0) + G, BB(1) - G, v0=16.75), "office", "office", 18.3, dict(via="office 506", number="506A")),
    "office 506D": (4, back(BB(1) + G, BB(2) - G, v0=16.75), "office", "office", 20.5, dict(via="office 506", number="506D")),
    "office 508": (4, rear(2, 3), "office", "office", 23.8, dict(number="508")),
    "office 513": (4, bay(8, 9), "office", "office", 36.0, dict(number="513")),
    "office 514": (4, back(BB(3) + G, BB(5) - G, v1=16.60), "office", "office", 29.3, dict(number="514")),
    "office 514B": (4, back(BB(3) + G, BB(4) - G, v0=16.75), "office", "office", 28.2, dict(via="office 514", number="514B")),
    "office 514C": (4, back(BB(4) + G, BB(5) - G, v0=16.75), "office", "office", 30.5, dict(via="office 514", number="514C")),
    "office 515": (4, bay(9, 10), "office", "office", 40.5, dict(number="515")),
    "office 517": (4, bay(10, 11), "office", "office", 42.6, dict(number="517")),
    "office 518": (4, rear(6, 7), "office", "office", 37.0, dict(number="518")),
    "office 519": (4, bay(11, 12), "office", "office", 47.1, dict(number="519")),
    "observatory stair 5": (4, back(BB(7) + G, BB(9) - G, v1=14.45), "stair", "stair", 40.05, dict(number="520")),
    "workshop 520": (4, back(BB(7) + G, BB(9) - G, v0=14.60, v1=17.60), "workshop", "office", 39.90, dict(via="observatory stair 5")),
    "lab 521": (4, bay(12, 15), "classroom", "old", 49.2, dict(number="521")),
    "office 524": (4, back(JOINT, 73.59), "office", "office", 64.4, dict(number="524")),
    # ---- sixth floor: the set-back storey on the roof
    "hall 6": (5, [(40.75, 11.20), (62.00, 11.20), (62.00, 14.50), (40.75, 14.50)], "corridor", "corridor", None, {}),
    "office 603": (5, [(40.75, 5.22), (46.64, 5.22), (46.64, 11.05), (40.75, 11.05)], "office", "office", 45.5, dict(via="hall 6", number="603")),
    "office 604": (5, [(46.76, 5.22), (52.89, 5.22), (52.89, 11.05), (46.76, 11.05)], "office", "office", 49.8, dict(via="hall 6", number="604")),
    "office 605": (5, [(53.01, 5.22), (62.00, 5.22), (62.00, 11.05), (53.01, 11.05)], "office", "office", 57.5, dict(via="hall 6", number="605")),
}
OVER = {"lecture hall 522": (4, 62.02)}                                # a second door, one floor up: (floor, u)
ROOF_STAIR = (40.95, 13.05, 45.65, 14.45)                              # from "observatory stair 5" to "hall 6"

# the wall with the boards, seen from above: left is west, right east; "front" is the corridor's wall of a back room, "back" that of one on the avenue
TEACH = {"classroom B06A": "left", "classroom B06B": "front", "lecture hall B12": "right", "lecture hall B18": "front", "case room B20": "front",
         "seminar room 114A": "front", "seminar room 114B": "front", "classroom 116": "left", "classroom 201": "left", "classroom 203": "left", "classroom 204A": "right", "classroom 204B": "right",
         "classroom 208": "right", "lecture hall 211": "left", "classroom 212": "right", "classroom 213": "left", "classroom 214": "left", "classroom 216": "right", "classroom 218": "right",
         "classroom 220": "left", "classroom 303A": "left", "classroom 306": "left", "seminar room 310": "front", "classroom 312": "right", "lecture hall 313": "left", "classroom 314": "left",
         "classroom 315": "left", "classroom 316": "right", "classroom 318": "left", "classroom 320": "right", "lab 415": "left", "seminar room 502": "left", "lab 521": "left", "lecture hall 522": "left"}
SEATS = {"classroom B06A": 38, "classroom B06B": 39, "lab B08A": 24, "lab B08B": 15, "lecture hall B12": 121, "lecture hall B18": 87, "case room B20": 68, "study lounge 105": 134,
         "seminar room 114A": 18, "seminar room 114B": 18, "classroom 116": 40, "classroom 201": 40, "classroom 203": 50, "classroom 204A": 38, "classroom 204B": 34, "classroom 208": 35,
         "lecture hall 211": 112, "classroom 212": 22, "classroom 213": 51, "classroom 214": 35, "classroom 216": 63, "classroom 218": 35, "classroom 220": 32, "classroom 303A": 20,
         "classroom 306": 45, "seminar room 310": 20, "classroom 312": 20, "lecture hall 313": 112, "classroom 314": 20, "classroom 315": 54, "classroom 316": 20, "classroom 318": 20,
         "classroom 320": 28, "lab 415": 16, "seminar room 502": 40, "lab 521": 16, "lecture hall 522": 208}

# rooms no source says anything of: doors nobody opens, without a number. "s" the avenue's side of the corridor, "n" the back
SHUT = {-1: (("s", (9.5, 14.0, 36.6, 42.0, 48.0, 54.0, 60.0, 68.5, 74.0, 79.5, 85.0)), ("n", (85.0,))),
        0: (("s", (50.0, 55.0, 60.5, 68.5, 73.5)), ("n", (7.0, 10.0, 14.5, 38.0, 43.0, 48.5, 54.0, 60.0))),
        1: (("s", (26.7, 30.0, 60.5, 68.5, 73.5, 79.0, 85.0)), ("n", (4.3, 31.0, 44.2, 61.0))),
        2: (("s", (13.5, 18.5, 24.0, 29.5, 60.5, 68.5, 73.5, 79.0, 85.0)), ("n", (6.5, 31.0, 65.5, 70.5, 75.5, 80.5, 85.5))),
        3: (("s", (17.0, 23.0, 29.0, 60.5, 68.5, 73.5, 79.0, 85.0)), ("n", ())),
        4: (("s", (13.5, 18.5, 24.0, 29.5, 60.5, 68.5, 73.5, 79.0, 85.0)), ("n", (75.5, 80.5, 85.5)))}

# The two entrances up the steps: a vestibule at the height of the threshold, steps inside up to the first floor, a hall open to the corridor
IN = 1.25
VESTIBULE = {"vestibule 725": ((FB(7) + G, S0, FB(8) - G, 5.45), 2.90, 4.20), "vestibule 705": ((80.15, S1, 83.21, 4.90), 2.20, 3.50)}       # (rect, the steps from v to v)
LOBBY = {"lobby 725": [(FB(8) + G, S0), (FB(9) - G, S0), (FB(9) - G, F1), (FB(7) + G, F1), (FB(7) + G, 5.60), (FB(8) + G, 5.60)],
         "lobby 705": [(76.15, S1), (80.03, S1), (80.03, 5.05), (83.33, 5.05), (83.33, S1), (EAST, S1), (EAST, F1), (76.15, F1)]}

# Stairs: one cell each from the basement to the fifth floor. (rect, wall on the corridor, depth of the landings of the floors, length of a flight,
# depth of the half landings, heights of the half landings, door on the corridor). The small pointed doorways of the front lead on to the lowest half
# landing of the stairs behind them, whose windows are the ones that stand between two floors outside.
HALVES = [(LEVEL[k] + LEVEL[k + 1]) / 2 for k in range(-1, 4)]
STAIRS = {"west stair": ((3.45, S0, 7.00, F1), "back", 3.40, 3.20, 1.72, [0.35, *HALVES[1:]], 5.25),
          "main stair": ((BB(5) + G, N0, BB(6) - G, 21.78), "front", 2.40, 3.30, 1.80, HALVES, 34.30),
          "joint stair": ((63.43, S1, 66.05, F1), "back", 3.88, 3.52, 1.60, [0.35, *HALVES[1:]], 64.75)}
LIFTS = {"A": (0.80, 9.50, 2.85, 11.12), "B": (0.80, 11.28, 2.85, 12.90)}

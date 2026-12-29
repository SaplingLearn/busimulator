"""The university's arena, 925 Commonwealth Avenue: what the public gets to see of it on the night of a hockey game.

Three levels. The lobby lies level with the avenue, a long bow between two glazed corner halls with a grand stair in each; these and three
lifts go up to the concourse, 5.1 m higher, which runs all the way round; from it 24 ways lead to the TOP of the bowl, and one walks down its 17 rows to
the ice, 4.5 m under the avenue. Facts, sources, estimates: refs/survey/arena-inside.md. The game, the skaters, the spectators and the
scoreboard's picture are not in the file: src/arena/ puts them in when a game is on.

_arena_plan.py  where things are    _arena_bowl.py  ice, stands, suites, roof    _arena_halls.py  concourse    _arena_lobby.py  lobby, stairs, club room    _arena_kit.py  parts
"""
from ._arena_bowl import BowlRoom, boxes, passages
from ._arena_halls import Halls
from ._arena_kit import MATERIALS, parts                 # noqa: F401  (make_interiors.py reads both here)
from ._arena_plan import HALL, ICE, UP, Bowl

REF = "way/102384832"
BUILDINGS = {REF}
FRONT = {REF: 188.37}                                    # the avenue: without it the side door on Harry Agganis Way would be the front


def build(I, b):
    I.floor(-1, y=ICE, h=4.2, label="E")
    I.floor(0, y=HALL, h=4.86, label="1")
    I.floor(1, y=UP, h=3.0, label="C")
    B = Bowl(b)
    bowl = BowlRoom(I, b, B)
    ways = passages(I, B, bowl)
    ring = boxes(I, B, bowl)
    H = Halls(I, b, B, bowl)
    H.ways(ways)
    H.boxes(ring)
    H.stands()

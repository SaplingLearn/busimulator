"""Row houses, group 3: Bay State Road, east part (docs/interiors-kit.md, "Row houses: where the choices live")."""

TABLE = """
r9679544 R6 H2 T6 S11 - - -
r9679545 R5 H1 T2 S9 - - -
r9679546 R6 O T8b O2 - - -
r9679547 R1 U T7 U1 - - -
r9679548 R6 O T8a O5 - - -
r9679549 R1 U T3 U4 - - -
r9679550 R6 U T7 U2 - - -
r9679551 R1 U T4 U5 - - -
r9679552 R6 U T3 U1 - - -
r9679553 R1 U T7 U3 - - -
r9679554 R6 D T5d D6 cklp - -
r9679555 R1 D T5b D3 cekl - r9679556
r9679556 R1 D T5c D1 cekl - r9679555
r9679558 R1 U T3 U3 - - -
r9679559 R3 U T7 U2 - - -
r9679560 R1 U T2 U4 - - -
r9679561 R1 U T3 U5 - - -
r9679562 R3 H3 T6 S9 - - -
r9679563 R1 H1 T1 S12 - - -
r9679564 R3 U T3 U1 - - -
r9679565 R1 U T7 U4 - - -
r9679567 R3 U T4 U2 - - -
r9679568 R3 U T7 U3 - - -
r9679569 R1 U T2 U5 - - -
r9679570 R3 U T3 U4 - - -
r9679572 R1 U T2 U1 - - -
r9679573 R1 U T4 U2 - - -
r9679574 R1 U T7 U3 - - -
r9679575 R1 D T5d D1 ckl - r9679576
r9679576 R1 D T5a D4 ckl - r9679575
r9685865 R2 U T7 U1 - - -
r9685866 R6 U T2 U5 l - -
r9685867 R5 D T5b D1 cl - -
r9685868 R6 C T1 C1 - - -
r9685881 R1 O T8c O1 - - -
r9685882 R3 O T8b O5 - - -
r9685883 R2 H2 T3 S4 - - -
r9685884 R2 O T8a O3 - - -
w1237917174 R4 U T4 U3 - - -
w228160352 R5 C T1 C2 - - -
w29650727 R4 U T2 U5 - - -
w29650729 R8 U T7 U2 - - -
w316156070 R1 U T4 U4 - - -
w871988068 R6 C T1 C1 - - -
"""

FRONTS = {
    "relation/9685883": (6.0, 6.4),
    "relation/9685884": (6.0, 6.2),
    "way/29650729": (7.0, 10.4),
}

BLOCKS = {
    "way/29650729": """lobby 9.0-11.8 2.3-7.4; F 0.9-8.8 2.3-7.4; F 12.0-21.2 2.6-7.4; core 7.4-12.4 7.6-12.6; F 0.8-7.2 7.6-16.9; F 12.6-19.0 7.6-12.6; corridor 7.4-8.9 12.8-17.4; F 1.8-8.9
17.7-24.6; F 9.1-13.3 12.8-22.6""",
}

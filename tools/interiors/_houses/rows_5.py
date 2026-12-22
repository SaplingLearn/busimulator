"""Row houses, group 5: Beacon Street and Buswell Street (docs/interiors-kit.md, "Row houses: where the choices live")."""

TABLE = """
r9685888 R1x2 H2 T6 S10 - - -
r9685890 R3 U T2 U1 l - -
r9685891 R3 U T4 U5 l - -
r9685892 R3 U T7 U4 l - -
r9685893 R3 U T2 U2 l - -
r9685894 R1 U T4 U3 - - -
r9685895 R3 U T7 U1 l - -
r9685896 R3 U T2 U5 l - -
r9685897 R6 U T4 U4 - - -
r9685898 R8 U T3 U2 - - -
r9685899 R6 U T2 U2 el - -
r9685948 R4 H2 T2 S3 - - -
r9685949 R2 D T5c D5 l - -
r9685950 R1 D T5a D3 - - -
r9685951 R2 U T3 U4 - - -
r9685952 R1 U T7 U3 - - -
r9685955 R3 D T5c D6 c - -
r9685956 R1 D T5d D3 cl - -
r9685957 R3 D T5b D1 cl - -
r9685958 R1 U T7 U2 - - -
r9685959 R3 D T5d D6 cl - -
r9685960 R1 U T3 U3 - - -
r9685961 R6 U T7 U4 - - -
r9685962 R1 D T5d D5 c - -
r9685963 R6 D T5b D2 - - -
r9685964 R1 D T5c D6 cl - -
r9685965 R8 U T2 U3 - - -
w1189420778 R1x2 U T4 U5 e - -
w1189420779 R6 U T7 U3 c - -
w1189420780 R1 D T5d D4 cp - -
w1189420781 R6 U T3 U1 e - -
w1189420782 R6 D T5d D6 clp - -
w1189420783 R6 U T4 U5 - - -
w1258740893 R1 H1 T6 S6 - - -
w1258740894 R1 H1 T2 S2 - - -
w1258740895 R2 H3 T7 S12 - - -
w1258740896 R2 U T2 U2 - - -
w29680872 R6 D T5c D5 cl - -
w300854780 R6x3 O T8c O3 - - -
r9712521 R9 S T7 U1 - K5 -
r9712522 R1 H3 T1 S8 - - -
r9712523 R9 S T3 U3 - K7 -
r9712524 R1 H3 T7 S10 - - -
r9712525 R3 H2 T6 S7 - - -
"""

FRONTS = {
    "way/1258740894": (340.0, 5.5),
    "way/1258740893": (340.0, 5.5),
}

LINES = {"relation/9685898": [7.45, 14.0, 20.9]}

BLOCKS = {
    "relation/9685898": """house1 0.4-7.2 0.4-18.8; house2 7.5-13.9 0.4-14.4; hall3 18.5-20.6 0.4-3.9; front3 14.3-18.3 0.4-3.9; stairs3 14.3-20.6 4.1-7.7; rear3 14.3-18.0 7.9-11.3; hall4 25.2-27.2
0.4-3.6; front4 21.1-25.0 0.4-4.2; corner4 27.4-28.9 1.0-3.4; stairs4 21.1-24.9 4.4-6.6""",
    "relation/9685965": """hall 15.9-17.7 0.4-5.4; core 13.2-17.7 5.6-10.8; F 5.4-13.0 0.4-10.8; own hall 1.9-5.2 0.4-4.4; passage 7.0-12.6 11.0-13.0; F 9.3-14.3 13.4-18.0; F 12.3-16.2 18.2-23.4;
store 15.0-16.2 23.6-27.5""",
}

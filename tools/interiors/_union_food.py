"""Stands in for the food court until its branch is merged: one empty hall."""


def shell(H, ring):
    H.cell("food hall", 0, ring, use="dining hall")


def furnish(H):
    from .union import AISLE, FOOD
    H.flat(H.r["food hall"], "un_plank", (AISLE[0], FOOD[0][1], AISLE[1], 50.0))
    H.lines(H.r["food hall"], (20, 30, 40, 50), (18, 26, 34, 42, 48))

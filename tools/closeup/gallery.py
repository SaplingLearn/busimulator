"""The kit's pattern book: every part of kit.py on a test wall, to look at and to count.

    python3 tools/closeup/gallery.py [outdir] [--shoot] [--only text|text] [--first 70] [--effort 2] [--serve]

Builds one bay of real-size brickwork per part (nothing here reaches the shipped models), writes it to
outdir (default: closeup-gallery in the temporary directory) with a small viewer page, and prints
what every part costs at effort 2 / 1 / 0. --shoot photographs each bay from the pavement, square on
and along the wall, with contact sheets; surfaces seen from behind are drawn in magenta, so a hole
or a face turned the wrong way cannot hide, and the ones found are listed. --serve keeps the viewer
open. Add a bay here with every part added to the kit.
"""
import functools
import inspect
import json
import pathlib
import subprocess
import sys

G = None      # set by closeup.load(), like every module here: nothing below runs inside the generator
K = None
BAYS = []


def bay(name, w=2.4, h=3.0, y=1.2, dist=2.4, roof=False, side=1):
    """Register a bay: w x h metres of wall, looked at from dist metres at the height y. roof=True:
    a flat roof 8 m up instead of a wall. side: which way the raking picture looks."""
    def add(fn):
        BAYS.append({"name": name, "w": w, "h": h, "y": y, "dist": dist, "roof": roof, "side": side, "fn": fn})
        return fn
    return add


class Bay:
    """What a bay's function draws on: m the mesh, w the test wall, holes the window openings."""

    def __init__(self, m, w):
        self.m, self.w, self.holes = m, w, []

    def pane(self, r):
        """A painted window: glass set back in its opening, as the game's shader draws it."""
        self.holes.append(r)
        return r


def win(u0, u1, y0, y1, cols=0, rows=1):
    f = .06
    return K.opening(u0, u1, y0, y1, f, (tuple(k / (cols + 1) for k in range(1, cols + 1)), tuple(k / (rows + 1) for k in range(1, rows + 1))))


# ---- the bays --------------------------------------------------------------------------------

@bay("hung one over one", w=1.9, y=1.75, dist=2.9)
def _(b):
    K.window(b.m, b.w, b.pane(win(.45, 1.45, .7, 2.4)), "hung")


@bay("hung six over six, splayed", w=1.9, y=1.75, dist=2.9)
def _(b):
    K.window(b.m, b.w, b.pane(win(.45, 1.45, .7, 2.4)), "hung", lights=(3, 2), head_kind="splayed", head_h=.24)


@bay("hung two over one, open, key", w=1.9, y=1.75, dist=2.9)
def _(b):
    K.window(b.m, b.w, b.pane(win(.45, 1.45, .7, 2.4)), "hung", lights=((2, 1), (1, 1)), up=.3, head_kind="key", head_h=.26, sill_mat="ord_brownstone", mat="kit_green")


@bay("cap head, black sash", w=1.9, y=1.75, dist=2.9)
def _(b):
    K.window(b.m, b.w, b.pane(win(.45, 1.45, .7, 2.3)), "hung", lights=(2, 1), mat="kit_black", head_kind="cap", head_mat="ord_brownstone", sill_mat="ord_brownstone", head_d=.08)


@bay("soldier head, casement ajar", w=2.2, y=1.75, dist=2.9)
def _(b):
    K.window(b.m, b.w, b.pane(win(.45, 1.75, .9, 2.3, 1, 2)), "casement", ajar=1, head_kind="soldier", head_mat="wall_brick", head_h=.2)


@bay("segmental head", w=1.9, y=1.75, dist=2.9)
def _(b):
    K.window(b.m, b.w, b.pane(win(.45, 1.45, .7, 2.1)), "hung", head_kind="segmental", head_h=.22, head_mat="wall_brick")


@bay("round head", w=1.9, h=3.4, y=1.9, dist=3.1)
def _(b):
    K.window(b.m, b.w, b.pane(win(.45, 1.45, .7, 2.0)), "hung", lights=(2, 1), head_kind="round", head_h=.22)


@bay("pointed head", w=1.9, h=3.6, y=2.0, dist=3.2)
def _(b):
    K.window(b.m, b.w, b.pane(win(.45, 1.45, .7, 1.9)), "casement", leaves=2, head_kind="pointed", head_h=.18)


@bay("hood mould", w=1.9, y=1.75, dist=2.9)
def _(b):
    K.window(b.m, b.w, b.pane(win(.45, 1.45, .7, 2.2)), "casement", leaves=2, lights=(1, 3), head_kind="hood", mat="kit_cream")


@bay("pediment head", w=1.9, y=1.75, dist=2.9)
def _(b):
    K.window(b.m, b.w, b.pane(win(.45, 1.45, .7, 2.1)), "hung", head_kind="pediment")


@bay("steel sash, vent shut", w=2.6, y=1.75, dist=2.9)
def _(b):
    K.window(b.m, b.w, b.pane(win(.3, 2.3, .8, 2.5, 3, 2)), "steel", vent=(1, 2, 0, 1), head_kind=None)


@bay("steel sash, vent open", w=2.6, y=1.75, dist=2.9)
def _(b):
    K.window(b.m, b.w, b.pane(win(.3, 2.3, .8, 2.5, 4, 3)), "steel", vent=(1, 3, 1, 2), open_by=.22, mat="kit_green", head_kind="soldier", head_mat="wall_brick")


@bay("fixed aluminium", w=2.6, y=1.75, dist=2.9)
def _(b):
    K.window(b.m, b.w, b.pane(win(.3, 2.3, .8, 2.4, 2, 1)), "fixed", head_kind=None, sill_h=.06, sill_d=.08)


@bay("storefront", w=3.4, y=1.4, dist=3.3)
def _(b):
    r = K.opening(.2, 3.2, 0, 2.75, 0)
    b.pane(K.Rect(r.u0, r.u1, .45, r.y1))
    K.storefront(b.m, b.w, r, mullions=2, transom=2.2)


@bay("curtain wall caps", w=3.0, h=3.4, dist=3)
def _(b):
    b.pane(K.Rect(0.02, 2.98, 0.02, 3.3))
    K.curtain_caps(b.m, b.w, [.03, 1.5, 2.97], [.1, 1.1, 3.0], 0, 3.4)


@bay("louvre and window bars", w=3.0)
def _(b):
    K.louvre(b.m, b.w, K.Rect(.2, 1.1, .8, 1.8))
    r = b.pane(win(1.5, 2.5, .8, 2.0))
    K.window(b.m, b.w, r, "hung", head_kind="flat")
    K.window_bars(b.m, b.w, r, o=.11)


@bay("shutters", w=2.6, y=1.75, dist=2.9)
def _(b):
    r = b.pane(win(.8, 1.8, .8, 2.3))
    K.window(b.m, b.w, r, "hung", lights=(3, 2))
    K.shutters(b.m, b.w, r)


@bay("splayed bow", w=3.6, dist=3.0)
def _(b):
    p = [b.w.at(.5), b.w.at(1.2, .7), b.w.at(2.4, .7), b.w.at(3.1)]
    K.sweep(b.m, p, [(0, 0), (0, 2.8)], "wall_brick", 0, ends=False)
    for f in K.bow(p):
        r = win(f.L / 2 - .33, f.L / 2 + .33, .9, 2.2)
        f.rect(b.m, "glass_dark", r.u0, r.u1, r.y0, r.y1, .002)
        K.window(b.m, f, r, "hung", mat="kit_black")
    K.sweep(b.m, p, K.water_table_profile(.5), "blk_granite", 0)
    K.sweep(b.m, p, K.string_profile(), "trim_stone", 2.5)


# mouldings

@bay("cornices 2 1 0", w=3.2, h=4.6, y=3.6, dist=3.2)
def _(b):
    for k in range(3):
        K.sweep(b.m, b.w.part(.2 + k, 1.0 + k), K.cornice_profile(effort=2 - k), "trim_stone", 3.6)


@bay("cornice round corners", w=3.2, h=4.6, y=3.6, dist=3.2)
def _(b):
    p = [b.w.at(.1), b.w.at(.9), b.w.at(.9, .45), b.w.at(2.3, .45), b.w.at(2.3), b.w.at(3.1)]
    K.sweep(b.m, p, [(0, 0), (0, 3.6)], "wall_brick", 0, ends=False)
    K.sweep(b.m, p, K.cornice_profile(), "trim_stone", 3.6)
    K.dentils(b.m, p, 3.6)


@bay("string, drip, sill, water table", w=3.4)
def _(b):
    w, m = b.w, b.m
    K.sweep(m, w, K.water_table_profile(), "blk_granite")
    K.sweep(m, w.part(.2, 1.5), K.string_profile(), "trim_stone", 1.2)
    K.sweep(m, w.part(1.8, 3.2), K.string_profile(effort=1), "trim_stone", 1.2)
    K.sweep(m, w.part(.2, 1.5), K.drip_profile(), "trim_stone", 1.7)
    K.sweep(m, w.part(1.8, 3.2), K.sill_profile(), "trim_stone", 1.7)
    K.sweep(m, w.part(.2, 1.5), K.stack(K.step(.02), K.bead(.05), K.step(.03), K.ovolo(.08, .06), K.step(0, .02), K.step(-.11)), "trim_stone", 2.2)
    K.sweep(m, w.part(1.8, 3.2), K.stack(K.step(.02), K.ogee(.12, .08), K.step(0, .03), K.step(-.1)), "trim_stone", 2.2)


@bay("dentils and modillions", w=3.0, h=4.4, y=3.4, dist=2.8)
def _(b):
    K.dentils(b.m, b.w.part(.1, 1.4), 3.5)
    K.sweep(b.m, b.w.part(.1, 1.4), K.cornice_profile(.4, .3), "trim_stone", 3.5)
    K.modillions(b.m, b.w.part(1.6, 2.9), 3.5)
    K.sweep(b.m, b.w.part(1.6, 2.9), [(0, 0), (.3, 0), (.3, .08), (.36, .16), (0, .16)], "trim_stone", 3.5)


@bay("consoles", w=3.4, h=4.0, y=3.0, dist=2.6)
def _(b):
    for k, s in enumerate(("scroll", "ogee", "block", "taper")):
        K.console(b.m, b.w, .5 + .8 * k, 3.4, style=s)
    K.console(b.m, b.w, .9, 2.3, h=.6, d=.35, width=.2, mat="ord_brownstone")


@bay("bracketed cornice", w=3.0, h=4.6, y=3.6, dist=3.0)
def _(b):
    K.brackets(b.m, b.w, 3.7, "kit_cream", pitch=.9, h=.5, d=.34, pairs=True, margin=.3)
    K.sweep(b.m, b.w, K.cornice_profile(.4, .42), "kit_cream", 3.7)


@bay("corbel table, stepped", w=2.4, h=4.4, y=3.4, dist=2.6)
def _(b):
    K.corbel_table(b.m, b.w, 3.8)


@bay("corbel table, arched", w=2.4, h=4.4, y=3.4, dist=2.6)
def _(b):
    K.corbel_table(b.m, b.w, 3.8, kind="arched")


@bay("quoins", w=2.2, h=3.2, dist=2.6)
def _(b):
    p = [b.w.at(.3), b.w.at(.3, .8), b.w.at(1.9, .8), b.w.at(1.9)]
    K.sweep(b.m, p, [(0, 0), (0, 3.2)], "wall_brick", 0, ends=False)
    a, c, d = K.bow(p)
    K.quoins(b.m, (a, c), 0, 3.2)
    K.quoins(b.m, (c, d), 0, 3.2, mat="wall_brick", d=.02)


@bay("rustication", w=3.0, h=3.0, dist=2.8)
def _(b):
    K.rustication(b.m, b.w.part(.1, 1.4), 0, 2.8)
    K.rustication(b.m, b.w.part(1.6, 2.9), 0, 2.8, block=.65)


@bay("pilasters", w=3.4, h=2.8, y=1.3, dist=3.0)
def _(b):
    for k, (kw) in enumerate(({}, {"flutes": 5}, {"order": "leaf", "flutes": 5, "cap": .4}, {"order": "block", "base": .2})):
        K.pilaster(b.m, b.w, .45 + .83 * k, 0, 2.4, **kw)


@bay("columns", w=3.6, h=2.8, y=1.3, dist=3.2)
def _(b):
    for k, (kw) in enumerate(({}, {"flutes": True}, {"order": "ionic", "flutes": True}, {"order": "leaf"})):
        K.column(b.m, b.w, (.5 + .87 * k, .5), 0, 2.4, **kw)


@bay("balustrade", w=2.8, h=2.0, y=.5, dist=2.2)
def _(b):
    K.balustrade(b.m, b.w, .3, 2.5, 0, .3)


@bay("pediment, panels, plates", w=3.4, h=3.8, y=2.2, dist=3.2)
def _(b):
    K.pediment(b.m, b.w, .4, 3.0, 2.7, .6)
    K.panel(b.m, b.w, K.Rect(.4, 1.5, 1.5, 2.2))
    K.panel(b.m, b.w, K.Rect(1.9, 3.0, 1.5, 2.2), fielded=True)
    K.anchor_plate(b.m, b.w, .9, .9)
    K.anchor_plate(b.m, b.w, 2.4, .9, star=False)


# arches

@bay("arch, round with key", w=3.0, h=3.4, y=1.9, dist=3.0)
def _(b):
    b.pane(K.Rect(.8, 2.2, 0, 1.7))
    K.arch(b.m, b.w, .8, 2.2, 1.7, "round", key="trim_stone", fill="glass_dark")


@bay("arch, brick rowlock, hood", w=3.0, h=3.4, y=1.9, dist=3.0)
def _(b):
    b.pane(K.Rect(.8, 2.2, 0, 1.7))
    K.arch(b.m, b.w, .8, 2.2, 1.7, "round", "wall_brick", stones=31, ring=.21, d=.02, fill="kit_white", hood="ord_brownstone")


@bay("arch, segmental and elliptic", w=3.6, h=3.0, y=1.9, dist=3.0)
def _(b):
    b.pane(K.Rect(.3, 1.5, .5, 2.0)); b.pane(K.Rect(2.0, 3.2, .5, 2.0))
    K.arch(b.m, b.w, .3, 1.5, 2.0, "segmental", fill="kit_white")
    K.arch(b.m, b.w, 2.0, 3.2, 2.0, "elliptic", key="trim_stone", fill="kit_white")


@bay("arch, pointed and tudor", w=3.8, h=3.6, y=1.9, dist=3.0)
def _(b):
    b.pane(K.Rect(.4, 1.6, .3, 1.7)); b.pane(K.Rect(2.2, 3.4, .3, 1.9))
    K.arch(b.m, b.w, .4, 1.6, 1.7, "pointed", fill="kit_oak")
    K.arch(b.m, b.w, 2.2, 3.4, 1.9, "tudor", fill="kit_oak", hood="trim_stone")


@bay("arch orders", w=4.0, h=3.6, y=1.7, dist=3.2)
def _(b):
    b.pane(K.Rect(.5, 1.6, 0, 1.6)); b.pane(K.Rect(2.4, 3.5, 0, 1.6))
    K.arch(b.m, b.w, .5, 1.6, 1.6, "round", orders=[(.12, .07), (.14, .14)], legs=1.6, fill="glass_dark")
    K.arch(b.m, b.w, 2.4, 3.5, 1.6, "pointed", orders=[(.1, .05), (.1, .1), (.12, .16)], legs=1.6, fill="kit_oak")


# doors

@bay("door, six panel", w=2.4, y=1.25, dist=2.7)
def _(b):
    r = K.door(b.m, b.w, 1.2, mat="kit_door_red", slot=True)
    K.door_case(b.m, b.w, r)


@bay("door, fanlight and sidelights", w=3.6, h=3.6, y=1.4, dist=3.0)
def _(b):
    r = K.door(b.m, b.w, 1.8, mat="kit_black", fan=True, side=.3)
    K.knocker(b.m, b.w, 1.8, 1.55)


@bay("door, pilasters and transom", w=2.8, h=3.6, y=1.6, dist=3.2)
def _(b):
    r = K.door(b.m, b.w, 1.4, style="panel4", mat="kit_green", transom=.4)
    K.door_case(b.m, b.w, r, "pilasters")


@bay("door, pediment", w=2.8, h=3.6, y=1.6, dist=3.2)
def _(b):
    r = K.door(b.m, b.w, 1.4, style="panel2", mat="kit_door_blue")
    K.door_case(b.m, b.w, r, "pediment")


@bay("door, blocks, half glazed", w=2.6, h=3.2, y=1.4, dist=2.9)
def _(b):
    r = K.door(b.m, b.w, 1.3, style="half9", mat="kit_green")
    K.door_case(b.m, b.w, r, "blocks", "ord_brownstone")


@bay("door, hood on consoles, oak pair", w=3.2, h=3.6, y=1.6, dist=3.2)
def _(b):
    r = K.door(b.m, b.w, 1.6, width=.75, leaves=2, style="glazed", mat="kit_oak", frame_mat="kit_oak", transom=.35)
    K.door_case(b.m, b.w, r, "hood")


@bay("door, strap hinges, plain case", w=2.6, h=3.0, y=1.3, dist=2.7)
def _(b):
    r = K.door(b.m, b.w, 1.3, style="panel2", mat="kit_oak", frame_mat="kit_oak", metal="kit_iron")
    K.door_case(b.m, b.w, r, "plain")
    for y in (.45, 1.7):
        K.strap_hinge(b.m, b.w, 1.3 - .45, y, o=.032)


@bay("door, aluminium pair", w=3.0, h=3.0, y=1.4, dist=2.9)
def _(b):
    K.door(b.m, b.w, 1.5, leaves=2, style="alum", mat="kit_alum", frame_mat="kit_alum", handle="bar", metal="kit_alum", transom=.45, closed_by=True)


@bay("door, alum with pulls and side", w=3.4, h=3.0, y=1.2, dist=2.6)
def _(b):
    K.door(b.m, b.w, 1.7, leaves=2, style="alum", mat="kit_bronze", frame_mat="kit_bronze", handle="pull", metal="kit_steel", side=.45)


@bay("door, steel service", w=3.6, h=3.0, y=1.2, dist=2.6)
def _(b):
    K.door(b.m, b.w, .8, style="vision", mat="kit_grey", frame_mat="kit_grey", handle="lever", metal="kit_steel", kick=True, closed_by=True)
    K.door(b.m, b.w, 2.6, leaves=2, width=.85, style="louvred", mat="kit_grey", frame_mat="kit_grey", handle="lever", metal="kit_steel")


@bay("door, french and flush", w=3.4, h=2.8, y=1.2, dist=2.6)
def _(b):
    K.door(b.m, b.w, .9, style="french", leaves=2, width=.65, mat="kit_white")
    K.door(b.m, b.w, 2.6, style="flush", mat="kit_door_blue", handle="lever", metal="kit_steel")


# steps and iron

@bay("steps, cheeks, railing", w=3.6, h=2.8, y=.8, dist=3.4)
def _(b):
    run = K.steps(b.m, b.w, 1.0, 2.6, .68, 4, cheeks=.2)
    f = run[-1][0] - .05
    K.railing(b.m, b.w, [(.9, .8, .05), (.9, .8, .36), (.9, .28, f)], h=.85, curl=True)
    K.railing(b.m, b.w, [(2.7, .8, .05), (2.7, .8, .36), (2.7, .28, f)], h=.85, curl=True)


@bay("steps, open, nosings", w=3.8, h=2.0, y=.4, dist=2.6)
def _(b):
    K.steps(b.m, b.w, .3, 1.6, .51, 3, "ord_brownstone")
    run = [(.35, .51), (.65, .34), (.95, .17)]
    for o, y in run:
        b.w.box(b.m, "trim_concrete", 2.2, 3.5, y - .17, y, 0, o, "flrt")
    K.nosings(b.m, b.w, 2.2, 3.5, run, "kit_steel")


@bay("railing, spears", w=3.0, h=2.0, y=.5, dist=2.0)
def _(b):
    K.railing(b.m, b.w, [(.2, 0, .5), (1.5, 0, .5), (2.8, 0, .5)], spears=True, newels="all", newel_top="urn")


@bay("railing, plain and round", w=3.0, h=2.0, y=.5, dist=2.0)
def _(b):
    K.railing(b.m, b.w, [(.2, 0, .4), (1.4, 0, .4)], top="round", newel_top=None)
    K.railing(b.m, b.w, [(1.7, 0, .4), (2.8, 0, .4)], newel_top="spear", low=None)


@bay("handrail and pipe rail", w=3.6, h=2.0, y=.6, dist=2.4)
def _(b):
    K.handrail(b.m, b.w, [(.2, 1.3), (1.6, .75)])
    K.pipe_rail(b.m, b.w, [(1.9, 0, .5), (3.4, 0, .5)], toe=True)


@bay("areaway", w=3.4, h=2.4, y=.5, dist=3.2)
def _(b):
    K.areaway(b.m, b.w, .3, 3.1, gate=(1.2, 2.0))


# services

@bay("downspout and gutter", w=2.4, h=4.6, y=2.6, dist=3.2)
def _(b):
    K.downspout(b.m, b.w, .5, 4.2, shifts=[(2.6, .25)])
    K.downspout(b.m, b.w, 1.6, 3.6, hopper=True, mat="kit_lead")
    K.gutter(b.m, b.w, 4.4, out=.02)


@bay("downspout close", w=1.8, h=3.0, y=.7, dist=1.5)
def _(b):
    K.downspout(b.m, b.w, .5, 3.0)
    K.downspout(b.m, b.w, 1.2, 3.0, shifts=[(1.3, .2)], mat="kit_bronze")


@bay("vents", w=2.4, h=3.0, y=2.0, dist=1.8)
def _(b):
    K.vent_hood(b.m, b.w, .5, 2.2)
    K.dryer_vent(b.m, b.w, 1.2, 2.1)
    K.louvre(b.m, b.w, K.Rect(1.6, 2.2, 1.9, 2.3), "kit_alum", pitch=.05, depth=.025)
    K.vent_hood(b.m, b.w, .5, 1.0)
    K.dryer_vent(b.m, b.w, 1.2, 1.2, "kit_steel")


@bay("meters", w=2.6, h=3.0, y=1.0, dist=1.9)
def _(b):
    K.electric_meter(b.m, b.w, .4)
    K.gas_meter(b.m, b.w, 1.2)
    K.cabinet(b.m, b.w, 1.8, 2.4, .7, 1.6, doors=2)


@bay("conduit, tap, box", w=2.4, h=2.6, y=1.0, dist=1.6)
def _(b):
    K.conduit(b.m, b.w, [(.3, .1), (.3, 1.5), (1.1, 1.5)], box_at_end=True)
    K.hose_bib(b.m, b.w, 1.0, .55)
    K.sprinkler_connection(b.m, b.w, 1.8, .8)
    K.junction_box(b.m, b.w, 1.8, 1.4)


@bay("bell, cameras, intercom", w=2.6, h=3.2, y=2.2, dist=1.9)
def _(b):
    K.alarm_bell(b.m, b.w, .4, 2.6)
    K.camera(b.m, b.w, 1.0, 2.7)
    K.camera(b.m, b.w, 1.6, 2.7, kind="dome")
    K.intercom(b.m, b.w, 2.1, 1.5)
    K.camera(b.m, b.w, 2.3, 2.7, "kit_black", to=-1)


@bay("lamps", w=3.4, h=3.4, y=2.4, dist=2.8)
def _(b):
    K.gooseneck(b.m, b.w, .5, 2.7)
    K.wall_pack(b.m, b.w, 1.3, 2.7)
    K.lantern(b.m, b.w, 2.0, 2.1)
    K.lantern(b.m, b.w, 2.8, 2.6, "kit_bronze", h=.6, o=.28)


@bay("air conditioner and dish", w=2.8, h=4.4, y=3.2, dist=2.8)
def _(b):
    r = b.pane(win(.4, 1.4, 2.6, 4.1))
    K.window(b.m, b.w, r, "hung")
    K.ac_unit(b.m, b.w, r)
    K.dish(b.m, b.w, 2.2, 3.4)


@bay("letter boxes, numbers", w=2.6, h=2.4, y=1.4, dist=1.4)
def _(b):
    K.letter_boxes(b.m, b.w, .5, 1.3)
    K.numerals(b.m, b.w, 1.4, 1.7, "0123456789", h=.12)
    K.numerals(b.m, b.w, 1.2, 1.2, "648", h=.2, mat="kit_black")
    K.number_plate(b.m, b.w, 1.9, 1.25, "72-4")
    K.number_plate(b.m, b.w, 2.35, 1.25)
    K.mail_slot(b.m, b.w, 1.2, .85, o=0)


@bay("signs", w=3.4, h=3.8, y=2.9, dist=3.0)
def _(b):
    K.sign_panel(b.m, b.w, K.Rect(.2, 2.2, 2.7, 3.2))
    K.blade_sign(b.m, b.w, 2.8, 3.3)


@bay("awning, scalloped", w=3.0, h=3.6, y=2.6, dist=3.4)
def _(b):
    K.awning(b.m, b.w, .4, 2.6, 3.2, scallops=8, mat="kit_canvas_red")


@bay("awning, open ends", w=3.0, h=3.6, y=2.6, dist=3.4)
def _(b):
    K.awning(b.m, b.w, .4, 2.6, 3.1, sides=False)


@bay("coping, scupper, flashing", w=3.0, h=4.6, y=3.8, dist=2.8)
def _(b):
    K.coping(b.m, b.w, 4.4)
    K.scupper(b.m, b.w, .6, 3.8)
    K.flashing(b.m, b.w.part(1.3, 1.9), 3.6)
    K.flashing(b.m, b.w.part(2.0, 2.9), 3.5, stepped=.7)


# roofs: u, o around the middle of the bay, y from 8

@bay("roof hatch and vents", w=3.4, roof=True, dist=3.0)
def _(b):
    K.roof_hatch(b.m, b.w.at(.8, 0), b.w.eu, 8)
    K.vent_stack(b.m, b.w.at(1.8, .2), 8)
    K.mushroom_fan(b.m, b.w.at(2.8, 0), 8)


@bay("duct and housing", w=4.6, roof=True, dist=4.0)
def _(b):
    a, c, d = b.w.at(.3, .3), b.w.at(1.9, .3), b.w.at(1.9, -1.0)
    K.duct(b.m, [(*a, 8.7), (*c, 8.7), (*d, 8.7)], foot=8)
    K.louvred_housing(b.m, b.w.at(3.6, -.1), b.w.eu, 8)


@bay("skylight and chimney", w=4.2, roof=True, dist=3.4)
def _(b):
    K.skylight(b.m, b.w.at(.9, 0), b.w.eu, 8)
    c = b.w.at(3.0, 0)
    K.sweep(b.m, K.ring(c, b.w.eu, .5, .3), [(0, 0), (0, 1.2)], "chimney", 8, closed=True)
    K.chimney_cap(b.m, c, b.w.eu, .5, .3, 9.2)


@bay("ladder", w=2.2, h=4.4, y=2.4, dist=3.2)
def _(b):
    K.ladder(b.m, b.w, 1.1, .4, 4.2)


@bay("ladder with cage", w=2.2, h=5.4, y=3.4, dist=3.4)
def _(b):
    K.ladder(b.m, b.w, 1.1, 2.4, 5.2, cage=True)


@bay("slate mansard", w=3.0, h=2.6, y=3.6, dist=3.4)
def _(b):
    K.slate_rows(b.m, b.w, 2.6, 4.9, .9, left=.5, slates=.25)
    m = b.w
    K.ridge_cap(b.m, (*m.at(0), 2.62), (*m.at(.5, -.9), 4.92), slope=(0, 2.3))
    K.ridge_cap(b.m, (*m.at(.5, -.9), 4.92), (*m.at(3.0, -.9), 4.92), slope=(0, 2.5), every=1.0)


# ---- the second half: what the areas asked for ---------------------------------------------------

@bay("recess, square and round-headed", w=3.6, h=3.4, y=1.6, dist=3.4)
def _(b):
    for q, kind in ((K.Rect(.4, 1.4, .9, 2.6), None), (K.Rect(2.2, 3.2, .3, 2.1), "round")):
        front = b.w.out(.25)                                  # the test wall cannot be cut: a thick front stands before it
        o = K.outline(q, kind)
        for ring in K._minus([(q.u0 - .35, 0), (q.u1 + .35, 0), (q.u1 + .35, 3.2), (q.u0 - .35, 3.2)], [o]):
            K._block(b.m.prim("trim_concrete"), lambda p: front.P(p[0], p[1], 0), (0, 0, 1), ring)
        b.w.box(b.m, "trim_concrete", q.u0 - .35, q.u1 + .35, 0, 3.2, 0, .25, "lr")
        back, r = K.recess(b.m, front, q, .22, reveal="trim_concrete", kind=kind)
        if kind:
            K.fixed(b.m, back, K.opening(q.u0, q.u1, q.y0, q.y1, .05), us=[.5], ys=[.5])
        else:
            K.steel_sash(b.m, back, K.opening(q.u0, q.u1, q.y0, q.y1, .05), cols=3, rows=4)
        K.sill(b.m, front, q, "trim_stone", .1, .06)


@bay("raked glass front", w=3.4, h=3.0, y=1.4, dist=3.4)
def _(b):
    w = b.w.out(.75).lean(-.25)
    w.rect(b.m, "glass_dark", .2, 3.2, 0, 2.7, 0)
    for sg, u in ((-1, .2), (1, 3.2)):
        q = [(u, 0, 0), (u, 2.7, 0), (u, 2.7, -.07)]
        w.face(b.m, "trim_concrete", q[::-1] if sg > 0 else q)
    K.storefront(b.m, w, K.Rect(.2, 3.2, 0, 2.7), mullions=2, transom=2.1, bulkhead=0, sill=.1)


@bay("slider", w=2.6, y=1.6, dist=2.9)
def _(b):
    r = b.pane(win(.4, 2.2, .9, 2.2))
    K.slider(b.m, b.w, r, split=.45, screen=True)
    K.sill(b.m, b.w, r, "trim_concrete", .07, .06)


@bay("window group", w=2.9, y=1.7, dist=3.1)
def _(b):
    rs = [b.pane(win(.4 + .62 * k, .9 + .62 * k, .8, 2.3)) for k in range(3)]
    K.window_group(b.m, b.w, rs, "hung", lights=(1, 1), head_h=.22)


@bay("wide sash between side lights", w=2.9, y=1.7, dist=3.1)
def _(b):
    rs = [b.pane(win(*q, .9, 2.33)) for q in ((.4, .72), (.8, 1.92), (2.0, 2.32))]
    K.window_group(b.m, b.w, rs, "hung", lights=[((1, 3), (1, 1)), ((3, 2), (1, 1)), ((1, 3), (1, 1))], head_kind="soldier", head_mat="wall_brick")


@bay("metal surround", w=2.6, h=3.4, y=1.7, dist=3.2)
def _(b):
    r = b.pane(win(.5, 2.1, .5, 2.9))
    K.metal_surround(b.m, b.w, r, "kit_bronze", proud=.18, lip=.1, mullions=1)
    K.fixed(b.m, b.w, r, "kit_bronze", us=[], ys=[.3], bar=.04)


@bay("metal surround, flat and pan", w=3.0, h=3.0, y=1.6, dist=3.0)
def _(b):
    K.metal_surround(b.m, b.w, b.pane(win(.3, 1.3, .8, 2.3)), "kit_alum", width=.14, proud=.025)
    K.metal_surround(b.m, b.w, b.pane(win(1.8, 2.7, .8, 2.3)), "kit_alum", proud=.12, pan=True)


@bay("metal casement", w=2.4, h=3.2, y=1.7, dist=3.0)
def _(b):
    r = b.pane(win(.6, 1.8, .7, 2.7))
    K.metal_casement(b.m, b.w, r, transom=.72, bars=(1, 3), vent=1)
    K.sill(b.m, b.w, r, "trim_stone")


@bay("metal casement, pointed", w=2.4, h=3.6, y=1.9, dist=3.3)
def _(b):
    K.metal_casement(b.m, b.w, K.opening(.6, 1.7, .6, 2.1, .05), kind="pointed", glass="glass_dark", bars=(2, 4), saddles=2, mat="kit_iron")
    K.mould(b.m, b.w, .6, 1.7, 2.1, "pointed", K.orders_profile([(.1, .08), (.1, .13)]), legs=1.5)


@bay("arched sash, hung", w=2.2, h=3.4, y=1.8, dist=3.1)
def _(b):
    r = K.opening(.55, 1.6, .7, 2.0, .06)
    K.arched_sash(b.m, b.w, r, surround="trim_stone")
    K.sill(b.m, b.w, r, "trim_stone")


@bay("arched sash, fixed bars", w=2.4, h=3.4, y=1.8, dist=3.1)
def _(b):
    r = K.opening(.5, 1.8, .7, 1.95, .06)
    K.arched_sash(b.m, b.w, r, style="fixed", rays=0, lights=(4, 2), mat="kit_green", surround="wall_brick", ring=.22)


@bay("storefront run round a corner", w=3.6, h=3.4, y=1.5, dist=4.2)
def _(b):
    pts = [b.w.at(.1, .0), b.w.at(.5, .55), b.w.at(1.2, .9), b.w.at(2.3, .9), b.w.at(3.0, .55), b.w.at(3.4, .0)]
    K.storefront_run(b.m, pts, 0, 2.6, transom=2.1, fascia=.45, fascia_mat="kit_green", gaps=())


@bay("storefront, sill, caps, a door", w=4.4, y=1.4, dist=4.0)
def _(b):
    r = K.opening(.2, 4.2, 0, 2.8, 0)
    b.pane(K.Rect(r.u0, r.u1, 0, r.y1))
    d = K.door(b.m, b.w, 2.2, 0, .95, 2.13, style="alum", mat="kit_alum", frame_mat="kit_alum", handle="pull", metal="kit_steel", transom=.5)
    K.storefront(b.m, b.w, r, mullions=[.22, (d.u0 - .2 - .025) / 4, (d.u1 - .2 + .025) / 4, .78], transom=2.21, bulkhead=0, sill=.1, cap=.06, beads=True, doors=[(d.u0 - .02, d.u1 + .02)])


@bay("storefront, bulkhead, caps, a door", w=4.4, y=1.2, dist=3.4)
def _(b):
    r = K.opening(.2, 4.2, 0, 2.8, 0)
    b.pane(K.Rect(r.u0, r.u1, 0, r.y1))
    d = K.door(b.m, b.w, 3.4, 0, .95, 2.13, style="alum", mat="kit_bronze", frame_mat="kit_bronze", handle="pull", metal="kit_steel", transom=.5)
    K.storefront(b.m, b.w, r, "kit_bronze", mullions=[.34, (d.u0 - .2 - .025) / 4], transom=2.21, cap=.06, beads=True, doors=[(d.u0 - .02, r.u1)])


@bay("curtain caps with nose, gasket, splice", w=3.0, h=3.4, y=1.2, dist=2.4)
def _(b):
    b.pane(K.Rect(0.02, 2.98, 0.02, 3.3))
    K.curtain_caps(b.m, b.w, [.05, 1.5, 2.95], [.1, 1.1, 3.0], 0, 3.4, proud=.14, nose=True, gasket=True, splice=2.0, gaps=[K.Rect(1.53, 2.92, .5, 2.4)])


@bay("moulds: labels with stops", w=3.6, h=3.2, y=1.6, dist=3.4)
def _(b):
    b.pane(win(.4, 1.6, .8, 2.3))
    K.mould(b.m, b.w, .4, 1.6, 2.32, "square", legs=.35, stops="block")
    b.pane(win(2.1, 3.2, .8, 1.9))
    K.mould(b.m, b.w, 2.05, 3.25, 1.92, "tudor", legs=.2, stops="boss")


@bay("spandrels", w=3.6, h=3.4, y=1.7, dist=3.6)
def _(b):
    K.arch(b.m, b.w, .6, 3.0, 1.7, "tudor", rise=.36, orders=[(.1, .05), (.08, .09)], legs=1.7)
    K.spandrels(b.m, b.w, .6, 3.0, 1.7, 3.0, "tudor", rise=.36, margin=.19)


@bay("tracery, two lights", w=2.8, h=4.6, y=2.4, dist=4.4)
def _(b):
    b.w.shape(b.m, "glass_dark", [(.4, .7), (2.4, .7)] + K.arch_points("pointed", .4, 2.4, 2.4), .004)
    K.tracery(b.m, b.w, K.window_tracery(.4, 2.4, .7, 2.4))
    K.mould(b.m, b.w, .4, 2.4, 2.4, "pointed", K.orders_profile([(.1, .14), (.14, .2)]), legs=1.7)


@bay("tracery, three lights", w=3.4, h=5.0, y=2.5, dist=5.0)
def _(b):
    b.w.shape(b.m, "glass_dark", [(.3, .7), (3.1, .7)] + K.arch_points("pointed", .3, 3.1, 2.3), .004)
    K.tracery(b.m, b.w, K.window_tracery(.3, 3.1, .7, 2.3, lights=3), width=.12)
    K.mould(b.m, b.w, .3, 3.1, 2.3, "pointed", K.orders_profile([(.1, .14), (.14, .2)]), legs=1.6)


@bay("foils", w=3.4, h=2.4, y=1.3, dist=3.1)
def _(b):
    for k, n in enumerate((3, 4, 6, 8)):
        u = .5 + .8 * k
        K.disc(b.m, b.w, u, 1.3, .003, .38, "glass_dark", 16)
        K.tracery(b.m, b.w, [(K.circle(u, 1.3, .38), True), (K.foil(u, 1.3, .32, n), True)], width=.08, fillet=.03, o1=.1)


@bay("mullioned stone window", w=2.6, h=3.0, y=1.6, dist=3.0)
def _(b):
    K.mullioned(b.m, b.w, K.Rect(.6, 1.9, .7, 2.2), glass="glass_dark", quarrels=.12)


@bay("mullioned, four lights and a transom", w=3.6, h=3.4, y=1.7, dist=3.8)
def _(b):
    K.mullioned(b.m, b.w, K.Rect(.5, 3.1, .6, 2.6), lights=4, transom=.6, glass="glass_dark", mat="cas_lime")


@bay("shafts and a buttress", w=3.0, h=4.4, y=2.0, dist=4.2)
def _(b):
    K.shaft(b.m, b.w, .4, 0, 3.0)
    K.shaft(b.m, b.w, .8, 0, 3.0, r=.05, rings=(1.4,))
    K.buttress(b.m, b.w, 1.9, [(1.8, .3), (3.2, .17)], plinth=.4)


@bay("buttress with a gablet", w=2.4, h=4.4, y=2.0, dist=4.2)
def _(b):
    K.buttress(b.m, b.w, 1.2, [(1.6, .45), (3.0, .3)], gablet=True, mat="cas_lime")


@bay("pinnacles", w=2.6, h=.1, dist=4.0, roof=True)
def _(b):
    K.pinnacle(b.m, (.7, 0), 8, 2.2, .2)
    K.pinnacle(b.m, (1.9, 0), 8, 1.6, .16, sides=4, crockets=3)


@bay("battlements", w=4.4, h=.1, dist=5.0, roof=True)
def _(b):
    K.battlements(b.m, b.w, 8, .9, .6, .55, .3)


@bay("arched door, tudor pair", w=2.9, h=3.8, y=1.7, dist=4.0)
def _(b):
    K.arched_door(b.m, b.w, 1.45)


@bay("arched door, round, one leaf", w=2.4, h=3.4, y=1.5, dist=3.2)
def _(b):
    K.arched_door(b.m, b.w, 1.2, 0, 1.1, 2.5, "round", leaves=1, mat="kit_green", lights=.3, label=True, orders=((.08, .07), (.16, .13)))


@bay("door bank, two pairs", w=4.8, h=3.4, y=1.4, dist=4.2)
def _(b):
    K.door_bank(b.m, b.w, 2.4, "22", opener=True)


@bay("door bank s22s, push bars", w=5.4, h=3.2, y=1.4, dist=4.6)
def _(b):
    K.door_bank(b.m, b.w, 2.7, "s2s1", mat="kit_alum", handle="bar", style="alum")


@bay("frameless doors", w=3.4, h=3.2, y=1.4, dist=3.4)
def _(b):
    K.door_bank(b.m, b.w, 1.7, "s2s", mat="kit_steel", style="frameless", handle="rail", width=1.0, height=2.35, transom=.4)


@bay("custom panel grids", w=3.4, h=2.8, y=1.2, dist=3.0)
def _(b):
    K.door(b.m, b.w, .8, style=K.grid(2, 4), mat="kit_oak", handle="lever")
    K.door(b.m, b.w, 2.4, style=K.grid(3, 3, lock=0), mat="kit_door_blue", handle="pull")


@bay("vestibule", w=5.0, h=3.6, y=1.5, dist=5.4)
def _(b):
    K.vestibule(b.m, b.w, 2.5, 1.1)


@bay("overhead door, slats", w=3.8, h=3.4, y=1.5, dist=3.8)
def _(b):
    K.overhead_door(b.m, b.w, K.Rect(.3, 3.3, 0, 3.0))
    K.corner_guard(b.m, b.w, .28, 1, stripes="kit_yellow")
    K.corner_guard(b.m, b.w, 3.32, -1)


@bay("overhead door, sectional with lites", w=3.8, h=3.4, y=1.5, dist=3.8)
def _(b):
    K.overhead_door(b.m, b.w, K.Rect(.3, 3.3, 0, 3.0), "sectional", mat="kit_white", lites=4)


@bay("overhead door, half open; grille", w=5.6, h=3.4, y=1.5, dist=4.6)
def _(b):
    K.overhead_door(b.m, b.w, K.Rect(.2, 2.6, 0, 3.0), lift=1.3, mat="kit_alum")
    K.overhead_door(b.m, b.w, K.Rect(3.0, 5.4, 0, 2.8), "grille", mat="kit_alum")


@bay("dock", w=4.4, h=4.4, y=1.9, dist=5.0)
def _(b):
    K.dock(b.m, b.w, .5, 3.9, seal=.18, door=K.Rect(1.0, 3.4, 1.15, 3.75))
    K.overhead_door(b.m, b.w, K.Rect(1.0, 3.4, 1.15, 3.75), "sectional", mat="kit_grey", lites=2, lite_row=2)


@bay("garage entry", w=4.6, h=3.6, y=1.6, dist=4.6)
def _(b):
    K.overhead_door(b.m, b.w, K.Rect(.6, 4.0, 0, 3.0), "grille", lift=2.4)
    K.clearance_bar(b.m, b.w, .7, 3.9, 2.45, chains=.3)
    K.signal(b.m, b.w, 4.3, 2.3)
    for u, s in ((.58, 1), (4.02, -1)):
        K.corner_guard(b.m, b.w, u, s, stripes="kit_yellow")


@bay("garage bay", w=5.0, h=2.6, y=1.3, dist=4.2)
def _(b):
    K.garage_bay(b.m, b.w, K.Rect(.3, 4.7, .5, 1.9), curb=.15)


@bay("bollard, hoop, gate, ticket", w=4.0, h=2.2, y=.8, dist=3.6)
def _(b):
    K.bollard(b.m, (.3, -.6), band="kit_red")
    K.bike_hoop(b.m, (1.1, -.5))
    K.gate_arm(b.m, (1.9, -.4), (1, 0), length=1.8)
    K.ticket_post(b.m, (3.0, -1.0), (1, 0), island=1.0)


@bay("canopy, lamps and rods", w=3.8, h=4.2, y=2.1, dist=4.6)
def _(b):
    K.canopy(b.m, b.w, .4, 3.4, 2.7, 1.5, edge="kit_bronze", lamps=3, rods=2)


@bay("canopy, bare, marquee panels", w=4.0, h=3.6, y=2.0, dist=4.6)
def _(b):
    K.canopy(b.m, b.w, .4, 3.6, 2.5, 1.0, .35, signs=2, soffit="kit_white", lamps=(4, 2))


@bay("glass canopy", w=4.6, h=4.2, y=2.1, dist=4.8)
def _(b):
    K.glass_canopy(b.m, b.w, .3, 4.3, 2.7)


@bay("glass canopy on posts", w=4.0, h=3.6, y=1.8, dist=5.0)
def _(b):
    K.glass_canopy(b.m, b.w, .3, 3.7, 2.6, 1.4, ribs=5, rods=False, posts=2, mat="kit_bronze")


@bay("slat soffit", w=3.6, h=3.6, y=2.2, dist=3.4)
def _(b):
    b.w.box(b.m, "trim_concrete", .3, 3.3, 2.6, 2.9, 0, 1.5, "flr")
    K.slat_soffit(b.m, b.w, (.3, 3.3, 0, 1.5), 2.6)


@bay("slat soffit, a cut corner", w=3.6, h=3.6, y=2.2, dist=3.4)
def _(b):
    K.slat_soffit(b.m, b.w, [(.3, 0), (3.3, 0), (3.3, .7), (2.5, 1.5), (.3, 1.5)], 2.6, .14, .09, .04, "kit_alum", along_="o", ends=True)


@bay("belts in stones", w=3.2, h=2.6, y=1.3, dist=2.6)
def _(b):
    K.moulding(b.m, b.w, K.band_profile(), 1.7)
    K.moulding(b.m, b.w, K.sill_profile(.09, .07), 1.2, every=1.0)
    K.moulding(b.m, b.w, K.reeded_profile(), .6, every=2.0)


@bay("shop cornice, brick eave", w=3.0, h=3.4, y=2.0, dist=2.9)
def _(b):
    K.sweep(b.m, b.w, K.shop_cornice_profile(), "kit_green", 2.2)
    K.sweep(b.m, b.w, K.brick_eave_profile(), "wall_brick", 2.9)
    K.gutter(b.m, b.w, 3.22, kind="half", out=.15, size=.12)


@bay("ashlar and piers", w=4.0, h=4.2, y=1.8, dist=4.4)
def _(b):
    b.w.rect(b.m, "trim_concrete", 0, 4, 0, 4.1, .01)
    q = K.Rect(1.3, 2.7, .8, 2.9)
    b.w.rect(b.m, "glass_dark", q.u0, q.u1, q.y0, q.y1, .02)
    K.ashlar(b.m, b.w.out(.01), .75, 3.25, 0, 4.1, gaps=[q])
    K.pier(b.m, b.w, .4, 0, 4.0, plinth=.5, course=.5)
    K.pier(b.m, b.w, 3.6, 0, 3.6, plinth=.5, cap=True)


@bay("relieving joint, peaked coping", w=3.0, h=2.4, y=1.2, dist=2.4)
def _(b):
    K.relief_joint(b.m, b.w, 1.3)
    K.coping(b.m, b.w, 2.0, .3, h=.1, peak=.1)


@bay("gable copings", w=5.4, h=.1, dist=5.2, roof=True)
def _(b):
    p = [(2.5, 8.4), (1.3, 9.5), (.1, 8.4)]
    b.w.shape(b.m, "wall_brick", [(.1, 8), (2.5, 8)] + p)
    K.gable_coping(b.m, b.w, p, every=.6)
    p = [(5.3, 8.4), (4.9, 8.4), (4.9, 8.85), (4.5, 8.85), (4.5, 9.3), (3.7, 9.3), (3.7, 8.85), (3.3, 8.85), (3.3, 8.4), (2.9, 8.4)]
    b.w.shape(b.m, "wall_brick", [(2.9, 8), (5.3, 8)] + p)
    K.gable_coping(b.m, b.w, p, kneelers=False)


@bay("cornice end, bricked up window", w=3.2, h=3.4, y=1.8, dist=3.2)
def _(b):
    p = K.cornice_profile()
    K.sweep(b.m, b.w.part(0, 2.3), p, "trim_stone", 2.7, ends=(True, False))
    K.cornice_end(b.m, b.w, 2.3, p, 2.7)
    K.bricked_up(b.m, b.w, K.Rect(.8, 1.7, .7, 2.2), "chimney")


@bay("corner board, corrugated", w=3.0, h=3.0, y=1.5, dist=3.0)
def _(b):
    K.corrugated(b.m, b.w, K.Rect(.3, 2.7, .3, 2.7))
    K.corner_board(b.m, ((-1, 0), (0, 0), (0, 1)), 0, 2.8)


@bay("corrugated lying, seams", w=3.6, h=2.8, y=1.4, dist=3.0)
def _(b):
    K.corrugated(b.m, b.w, K.Rect(.2, 1.6, .4, 2.4), "kit_bronze", up=False)
    K.seams(b.m, b.w, K.Rect(1.9, 3.4, .4, 2.4), "copper", .3, laps=1.0)


@bay("seams on a slope", w=3.2, h=.1, dist=3.4, roof=True)
def _(b):
    K.seams(b.m, b.w.lean(-.8, 8.2), K.Rect(.3, 2.8, 8.2, 9.3))


@bay("cladding", w=4.0, h=3.0, y=1.5, dist=3.4)
def _(b):
    q = K.Rect(1.4, 2.5, .9, 2.2)
    b.w.rect(b.m, "glass_dark", q.u0, q.u1, q.y0, q.y1, .002)
    K.cladding(b.m, b.w, K.Rect(.2, 3.8, .2, 2.8), gaps=[q])


@bay("lattice panels", w=3.4, h=2.2, y=1.2, dist=3.1)
def _(b):
    K.lattice_panel(b.m, b.w, K.Rect(.2, 1.4, .8, 1.6))
    K.lattice_panel(b.m, b.w, K.Rect(1.8, 3.2, .8, 1.6), .16, .02, "diamond", "kit_bronze")


@bay("ornament: rosette, roundel, oval, boss", w=3.4, h=2.2, y=1.2, dist=3.0)
def _(b):
    for k, (kind, kw) in enumerate((("rosette", {}), ("roundel", {}), ("oval", {"ratio": 1.25}), ("rosette", {"petals": 12, "back": "kit_soot"}))):
        K.ornament(b.m, b.w, .5 + .8 * k, 1.2, .55, kind, **kw)


@bay("ornament: shield, cartouche, lozenge, block", w=3.4, h=2.2, y=1.2, dist=3.0)
def _(b):
    for k, kind in enumerate(("shield", "cartouche", "lozenge", "block")):
        K.ornament(b.m, b.w, .5 + .8 * k, 1.2, .6, kind)


@bay("ornament: shell, leaves, waves", w=3.4, h=2.2, y=1.2, dist=3.0)
def _(b):
    K.ornament(b.m, b.w, .7, 1.3, 1.0, "shell", d=.08)
    for k in range(4):
        K.ornament(b.m, b.w, 1.6 + .3 * k, 1.4, .28, "leaf", d=.03)
    for k in range(5):
        K.ornament(b.m, b.w, 1.55 + .3 * k, .9, .3, "wave", d=.03)


@bay("half-timbering and bargeboard", w=4.4, h=4.6, y=2.4, dist=5.0)
def _(b):
    b.w.rect(b.m, "kit_cream", .2, 4.2, .4, 2.9, .003)
    b.w.shape(b.m, "kit_cream", [(.2, 2.9), (4.2, 2.9), (2.2, 4.3)], .003)
    K.half_timber(b.m, b.w, K.Rect(.2, 4.2, .4, 2.9), posts=5, gaps=[K.Rect(1.75, 2.65, 1.2, 2.3)])
    K.bargeboard(b.m, b.w, 0, 4.4, 2.8, 1.6, kind="scallop", drop=.35)


@bay("balcony slab, pickets", w=3.4, h=4.4, y=2.6, dist=4.6)
def _(b):
    K.balcony(b.m, b.w, .4, 3.0, 2.8)


@bay("balcony, stone and iron", w=3.0, h=4.4, y=2.6, dist=4.2)
def _(b):
    K.balcony(b.m, b.w, .5, 2.5, 2.8, .6, .2, "stone", "trim_stone", "iron", spears=False)


@bay("fire balcony, iron", w=3.4, h=4.4, y=2.6, dist=4.4)
def _(b):
    K.balcony(b.m, b.w, .4, 3.0, 2.8, .75, kind="iron", rail="iron")


@bay("guard: glass, cable", w=4.0, h=2.0, y=.9, dist=3.0)
def _(b):
    K.guard(b.m, b.w, [(.2, 0, .4), (3.2, 0, .4)][:2])
    K.guard(b.m, b.w, [(3.4, 0, .1), (3.4, 0, 1.2)], "cable")


@bay("guard: clamped, mesh", w=4.6, h=2.0, y=.9, dist=3.2)
def _(b):
    K.guard(b.m, b.w, [(.2, 0, .5), (2.2, 0, .5)], "clamped", every=1.0)
    K.guard(b.m, b.w, [(2.5, 0, .5), (4.4, 0, .5)], "mesh")


@bay("guard: pickets, panels, down steps", w=4.6, h=2.4, y=1.0, dist=3.4)
def _(b):
    K.guard(b.m, b.w, [(.2, .6, .5), (1.2, .6, .5), (2.2, 0, .5)], "picket", every=1.0)
    K.guard(b.m, b.w, [(2.6, 0, .5), (4.4, 0, .5)], "panel", glass="kit_bronze")


@bay("iron gates", w=4.4, h=3.6, y=1.5, dist=4.6)
def _(b):
    K.iron_gate(b.m, (2.2, -.9), (1, 0), ajar=12, piers=.5)


@bay("railing light, spears by fours", w=3.0, h=1.8, y=.7, dist=2.4)
def _(b):
    K.railing(b.m, b.w, [(.2, 0, .5), (2.8, 0, .5)], light=True, spears=True, spear_every=4)


@bay("bellied bars, shutters with dogs", w=3.6, h=3.0, y=1.5, dist=3.0)
def _(b):
    K.window_bars(b.m, b.w, b.pane(win(.3, 1.2, .5, 1.3)), belly=.12)
    r = b.pane(win(2.1, 2.9, .8, 2.3))
    K.shutters(b.m, b.w, r, dogs=True)


@bay("engaged balustrade, dentil slots", w=3.0, h=2.6, y=1.3, dist=2.6)
def _(b):
    K.balustrade(b.m, b.w, .5, 2.5, .6, h=.65, engaged=True)
    K.dentils(b.m, b.w, 2.1, slots=True)


@bay("flood, bell, reader, plate", w=2.0, h=3.4, y=2.1, dist=2.6)
def _(b):
    K.flood(b.m, b.w, 1.0, 2.7)
    for k, kind in enumerate(("bell", "reader", "plate")):
        K.bell_push(b.m, b.w, .7 + .3 * k, 1.3, kind=kind)


@bay("sleeve grille, display case", w=2.8, h=2.6, y=1.3, dist=2.2)
def _(b):
    K.sleeve_grille(b.m, b.w, K.Rect(.3, .95, .5, .92))
    K.display_case(b.m, b.w, K.Rect(1.5, 2.25, .7, 2.05))


@bay("scraper, grating, cellar light", w=3.6, h=1.6, y=.3, dist=2.6)
def _(b):
    K.boot_scraper(b.m, b.w, .3)
    K.grating(b.m, b.w, .7, 2.1)
    K.grating(b.m, b.w, 2.4, 3.3, kind="lens")


@bay("cellar doors", w=2.6, h=2.2, y=.8, dist=3.2)
def _(b):
    K.cellar_bulkhead(b.m, b.w, 1.3)


@bay("cheek walls", w=2.6, h=2.2, y=.6, dist=3.0)
def _(b):
    K.steps(b.m, b.w, .5, 2.1, .72, 4)
    for u in (.35, 2.25):
        b.w.bracket(b.m, "wall_brick", [(0, 0), (1.3, 0), (1.3, .1), (.4, .75), (0, .75)], u - .15, u + .15)
        K.cheek_coping(b.m, b.w, u, [(0, .75), (.4, .75), (1.3, .1)])


@bay("flagpole, banner", w=3.0, h=5.4, y=3.2, dist=5.0)
def _(b):
    K.flagpole(b.m, b.w, .8, 3.0, 2.4, banner="kit_canvas_blue", banner_size=(.9, 2.0))
    K.flagpole(b.m, b.w, 2.3, 4.6, rake=0, banner="kit_canvas_red", banner_size=(.6, 2.2))


@bay("vine", w=3.0, h=3.0, y=1.4, dist=2.6)
def _(b):
    K.vine(b.m, b.w, K.Rect(.2, 2.6, 0, 2.0), clear=[K.Rect(1.3, 1.9, .9, 1.6)])


@bay("planting", w=3.0, h=1.6, y=.4, dist=2.6)
def _(b):
    K.planting(b.m, b.w.part(.5, 2.5))


@bay("spiders, lattice", w=3.0, h=3.4, y=1.6, dist=3.2)
def _(b):
    for u in (.4, 1.4):
        for y in (.8, 2.0):
            K.spider(b.m, b.w, (u, y, .02))
    K.lattice(b.m, b.w, (2.4, 0, .4), (2.4, 3.2, .4), .3)


@bay("cresting", w=3.2, h=.1, dist=3.2, roof=True)
def _(b):
    for k, kind in enumerate(("leaf", "spike", "loop")):
        K.cresting(b.m, [(.1, -.6 + .7 * k), (3.1, -.6 + .7 * k)], 8, kind=kind, pitch=.4 if k else .55, mat="copper" if not k else "kit_iron", ends=.5 if k == 0 else None)


@bay("turret roofs", w=6.4, h=.1, dist=6.4, roof=True)
def _(b):
    K.turret_roof(b.m, (1.4, 0), 1.3, 8.4, 10.9)
    K.turret_roof(b.m, (4.8, 0), 1.3, 8.4, 10.4, sides=18, bell=.12, eave_mat="kit_white")


@bay("dome", w=6.0, h=.1, dist=6.0, roof=True)
def _(b):
    K.dome_ribs(b.m, (3.0, 0), 2.6, 8, 1.4, ribs=28, shell="copper")


@bay("dormers: gable, shed", w=5.0, h=.1, dist=4.6, roof=True)
def _(b):
    K.dormer(b.m, b.w, 1.2, 8.1)
    K.dormer(b.m, b.w, 3.7, 8.1, 1.6, 1.4, roof="shed", rise=.4, kind="casement", mat="kit_green")


@bay("dormers: round, pediment, flat", w=6.0, h=.1, dist=5.0, roof=True)
def _(b):
    K.dormer(b.m, b.w, 1.0, 8.1, 1.2, 1.5, roof="round", rise=.3)
    K.dormer(b.m, b.w, 3.0, 8.1, 1.2, 1.5, roof="pediment", rise=.4)
    K.dormer(b.m, b.w, 5.0, 8.1, 1.2, 1.5, roof="flat", mat="copper")


@bay("exhaust risers, flues", w=6.4, h=.1, dist=5.6, roof=True)
def _(b):
    K.exhaust_riser(b.m, (.6, 0), (1, 0), 8)
    K.exhaust_riser(b.m, (1.9, 0), (1, 0), 8, cap="rain")
    K.stack_row(b.m, (4.6, 0), (1, 0), 8)


@bay("lab fans", w=5.4, h=.1, dist=8.0, roof=True)
def _(b):
    K.lab_fan(b.m, (.9, 0), (1, 0), 8)
    K.lab_fan(b.m, (3.6, 0), (1, 0), 8, stacks=2)


@bay("air handler", w=7.0, h=.1, dist=6.4, roof=True)
def _(b):
    K.air_handler(b.m, (3.5, 0), (1, 0), 8)


@bay("cooling tower", w=5.4, h=.1, dist=6.0, roof=True)
def _(b):
    K.cooling_tower(b.m, (2.7, 0), (1, 0), 8, cells=2)


# ---- building, counting ----------------------------------------------------------------------

def counted(log):
    """Wrap the kit's parts so that every call a bay makes is logged with its triangles."""
    depth = [0]

    def wrap(name, fn):
        @functools.wraps(fn)
        def run(m, *a, **k):
            if depth[0]:
                return fn(m, *a, **k)
            depth[0] += 1
            t = triangles(m)
            try:
                return fn(m, *a, **k)
            finally:
                depth[0] -= 1
                note = " ".join([str(x) for x in a if isinstance(x, str)] + [f"{q}={v}" for q, v in k.items()])
                log.append((name, note, triangles(m) - t))
        return run
    for name, fn in list(vars(K).items()):
        if inspect.isfunction(fn) and not name.startswith("_") and name not in ("sweep", "tube", "lathe", "trim", "frame", "demote", "painted") and next(iter(inspect.signature(fn).parameters), "") == "m":
            setattr(K, name, wrap(name, fn))


def triangles(m):
    return sum(len(p.idx) for p in m.prims.values()) // 3


def build(gen, only="", first=0):
    colour = {m["name"]: tuple(c / 255 for c in m["color"]) for m in gen.MATERIALS}
    colour["wall_brick"] = (.56, .33, .27)
    log = []
    counted(log)
    real = K.effort_at
    out, blob, costs, bad = [], bytearray(), [], []
    import array
    import math
    for i, b in enumerate(q for k, q in enumerate(BAYS) if k >= first and any(t in q["name"] for t in only.split("|"))):
        rec = {k: b[k] for k in ("name", "w", "h", "y", "dist", "roof", "side")}
        rec["tris"], rec["at"], logs = [], [], []
        for e in (2, 1, 0):
            K.effort_at = lambda y, e=e: e
            m = gen.Mesh()
            w = K.Wall((0, 0), (b["w"], 0))
            t = Bay(m, w)
            del log[:]
            b["fn"](t)
            logs.append(list(log))
            data = array.array("f")
            for mat, p in m.prims.items():
                c = colour.get(mat) or tuple(x / 255 for x in gen.PLAIN.get(mat, ()))
                if not c:
                    raise SystemExit(f"{b['name']}: unknown material {mat}")
                for a in range(0, len(p.idx), 3):
                    tri = [p.idx[a + j] for j in range(3)]
                    P = [p.pos[3 * v:3 * v + 3] for v in tri]
                    if any(not math.isfinite(x) for q in P for x in q):
                        raise SystemExit(f"{b['name']}: NaN in {mat}")
                    A = math.dist(P[0], P[1]), math.dist(P[1], P[2]), math.dist(P[2], P[0])
                    s = sum(A) / 2
                    if e == 2 and s * (s - A[0]) * (s - A[1]) * (s - A[2]) < 1e-14:
                        bad.append((b["name"], mat, [tuple(round(x, 4) for x in q) for q in P]))
                    for v in tri:
                        data.extend(p.pos[3 * v:3 * v + 3])
                        data.extend(p.nrm[3 * v:3 * v + 3])
                        data.extend(c)
            rec["tris"].append(triangles(m))
            rec["at"].append([len(blob) // 4, len(data) // 9])
            blob += data.tobytes()
            if e == 2:
                rec["holes"] = [[r.u0, r.u1, r.y0, r.y1, r.fx, r.fy] for r in t.holes]
        K.effort_at = real
        out.append(rec)
        for calls in zip(*logs) if len({len(x) for x in logs}) == 1 else ():
            costs.append((calls[0][0], calls[0][1], [c[2] for c in calls]))
    return out, blob, costs, bad


# ---- the viewer and the pictures -------------------------------------------------------------

PAGE = """<!doctype html><meta charset="utf-8"><title>kit gallery</title>
<style>body{margin:0;background:#cfd6dc;font:14px sans-serif}#t{position:fixed;left:8px;top:6px;color:#111;background:#fffb;padding:2px 6px}</style><div id="t"></div>
<script type="importmap">{"imports":{"three":"/three/three.module.js"}}</script>
<script type="module">
import * as T from 'three';
const q = new URLSearchParams(location.search), data = await (await fetch('scene.json')).json(), buf = await (await fetch('scene.bin')).arrayBuffer();
const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; document.body.append(r.domElement);
const cam = new T.PerspectiveCamera(50, innerWidth / innerHeight, .4, 60), s = new T.Scene(); s.background = new T.Color('#b9cbdc');
s.add(new T.HemisphereLight('#dfeaff', '#8a8378', 1.5)); const sun = new T.DirectionalLight('#fff2dc', 2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .004;
Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 5, bottom: -5, near: .5, far: 30 }); s.add(sun, sun.target);
const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512; const g = cv.getContext('2d'); g.fillStyle = '#8d8378'; g.fillRect(0, 0, 512, 512); let k = 7;
const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647; for (let j = 0; j < 16; j++) for (let i = -1; i < 5; i++) { const v = .85 + .25 * rnd(); g.fillStyle = `rgb(${142 * v | 0},${82 * v | 0},${66 * v | 0})`; g.fillRect(i * 128 + (j % 2) * 64, j * 32, 122, 27); }
const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(1 / (4 * .213), 1 / (16 * .0677)); tex.anisotropy = 8;
const brick = new T.MeshLambertMaterial({ map: tex }), part = new T.MeshLambertMaterial({ vertexColors: true }), back = new T.MeshBasicMaterial({ color: '#ff00ff', side: T.BackSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 }), glass = new T.MeshLambertMaterial({ color: '#2b343c' }), wood = new T.MeshLambertMaterial({ color: '#d9d6cc' }), ground = new T.MeshLambertMaterial({ color: '#8f8c86' });
let group; const geo = (o, n) => { const a = new T.InterleavedBuffer(new Float32Array(buf, o * 4, n * 9), 9), x = new T.BufferGeometry(), c = new Float32Array(n * 3), col = new T.Color(); x.setAttribute('position', new T.InterleavedBufferAttribute(a, 3, 0)); x.setAttribute('normal', new T.InterleavedBufferAttribute(a, 3, 3));
  for (let i = 0; i < n; i++) { col.setRGB(a.array[i * 9 + 6], a.array[i * 9 + 7], a.array[i * 9 + 8], T.SRGBColorSpace); c.set([col.r, col.g, col.b], i * 3); } x.setAttribute('color', new T.BufferAttribute(c, 3)); return x; };
const plane = (m, x0, x1, y0, y1, z) => { const p = new T.PlaneGeometry(x1 - x0, y1 - y0); p.translate((x0 + x1) / 2, (y0 + y1) / 2, z); const uv = p.attributes.uv, P = p.attributes.position; for (let i = 0; i < 4; i++) uv.setXY(i, P.getX(i), P.getY(i)); const e = new T.Mesh(p, m); e.receiveShadow = e.castShadow = true; group.add(e); return e; };
window.show = (i, e = 0, view = 'front', debug = true) => {
  const b = data[i]; if (group) s.remove(group); group = new T.Group(); s.add(group); const [o, n] = b.at[e]; const base = b.roof ? 8 : 0;
  if (n) { const x = geo(o, n), a = new T.Mesh(x, part); a.castShadow = a.receiveShadow = true; group.add(a); if (debug) group.add(new T.Mesh(x, back)); }
  const f = plane(ground, -6, b.w + 6, -8, 8, 0); f.rotation.x = -Math.PI / 2; f.position.y = base;
  if (!b.roof) { const ys = [0, b.h], xs = [0, b.w]; const H = b.holes.map(([x0, x1, y0, y1, fx, fy]) => [x0 - fx, x1 + fx, y0 - fy, y1 + fy, x0, x1, y0, y1]); for (const h of H) { xs.push(h[0], h[1]); ys.push(h[2], h[3]); }
    xs.sort((a, c) => a - c); ys.sort((a, c) => a - c);
    for (let a = 0; a + 1 < xs.length; a++) for (let c = 0; c + 1 < ys.length; c++) { const x = (xs[a] + xs[a + 1]) / 2, y = (ys[c] + ys[c + 1]) / 2; if (xs[a + 1] - xs[a] > 1e-4 && ys[c + 1] - ys[c] > 1e-4 && !H.some((h) => x > h[0] && x < h[1] && y > h[2] && y < h[3])) plane(brick, xs[a], xs[a + 1], ys[c], ys[c + 1], 0); }
    for (const h of H) { plane(wood, h[0], h[1], h[2], h[3], 0).castShadow = false; plane(glass, h[4], h[5], h[6], h[7], .001).castShadow = false; } }
  const c = new T.Vector3(b.w / 2, b.y + base, 0), t = { front: 0, rake: 58 * b.side, other: -50 * b.side, near: 20 }[view] * Math.PI / 180, d = b.dist * (view === 'near' ? .6 : 1);
  cam.position.set(c.x + Math.sin(t) * d, base + (b.roof ? 1.7 : 1.65), Math.cos(t) * d + (b.roof ? .4 : 0)); if (b.roof) c.y = 8.45; cam.lookAt(c);
  sun.target.position.copy(c); sun.position.set(c.x - 5, c.y + 8, 7); r.render(s, cam); document.getElementById('t').textContent = `${i} ${b.name}  e${2 - e}  ${b.tris[e]} tris`;
  const gl = r.getContext(), W = gl.drawingBufferWidth, Hh = gl.drawingBufferHeight, px = new Uint8Array(W * Hh * 4); gl.readPixels(0, 0, W, Hh, gl.RGBA, gl.UNSIGNED_BYTE, px); let bad = 0; for (let j = 0; j < px.length; j += 4) if (px[j] > 250 && px[j + 1] < 5 && px[j + 2] > 250) bad++; return bad; };
window.bays = data; let at = Number(q.get('bay') || 0), ef = Number(q.get('e') || 0); const views = ['front', 'rake', 'other', 'near']; let v = 0; const go = () => window.show(at, ef, views[v]); go();
addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') at = (at + 1) % data.length; if (e.key === 'ArrowLeft') at = (at + data.length - 1) % data.length; if (e.key === 'e') ef = (ef + 1) % 3; if (e.key === 'v') v = (v + 1) % 4; go(); });
document.title = 'ready';
</script>"""

SHOOT = """const { chromium } = require('playwright'); const [port, out, e, views] = process.argv.slice(1);
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const p = await b.newPage({ viewport: { width: 640, height: 520 } });
p.on('pageerror', (x) => console.log('page error:', x.message)); p.on('console', (x) => { if (x.type() === 'error') console.log('console:', x.text()); });
await p.goto(`http://127.0.0.1:${port}/`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 }); const bays = await p.evaluate(() => window.bays.map((q) => q.name));
for (let i = 0; i < bays.length; i++) for (const v of views.split(',')) { const bad = await p.evaluate(([i, e, v]) => window.show(i, e, v), [i, 2 - Number(e), v]); if (bad > 2) console.log(`behind: ${bays[i]} (${v}): ${bad} pixels`); await p.screenshot({ path: `${out}/${String(i).padStart(3, '0')}-${v}.png` }); }
await b.close(); })().catch((x) => { console.error(x); process.exit(1); });"""


def serve(out, three):
    """A server for the viewer on a free port, in a thread of this process."""
    import http.server
    import threading

    class Handler(http.server.SimpleHTTPRequestHandler):
        def translate_path(self, path):
            path = path.split("?")[0]
            return str(three / path[7:]) if path.startswith("/three/") else str(out / (path.strip("/") or "index.html"))

        def log_message(self, *a):
            pass
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


def main():
    import argparse
    import tempfile
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("outdir", nargs="?", default=str(pathlib.Path(tempfile.gettempdir()) / "closeup-gallery"))
    ap.add_argument("--shoot", action="store_true")
    ap.add_argument("--serve", action="store_true")
    ap.add_argument("--only", default="", help="bays whose name has this text; several: a|b")
    ap.add_argument("--first", type=int, default=0, help="leave out the bays before this one")
    ap.add_argument("--effort", default="2")
    ap.add_argument("--views", default="front,rake")
    a = ap.parse_args()
    global K
    root = pathlib.Path(__file__).resolve().parents[2]
    sys.path.insert(0, str(root / "tools"))
    import make_building_models as gen
    book = gen.CLOSEUP.gallery      # the copy of this module the generator loaded
    book.K = K = gen.CLOSEUP.kit
    bays, blob, costs, bad = book.build(gen, a.only, a.first)
    out = pathlib.Path(a.outdir).resolve()
    out.mkdir(parents=True, exist_ok=True)
    (out / "scene.json").write_text(json.dumps(bays))
    (out / "scene.bin").write_bytes(bytes(blob))
    (out / "index.html").write_text(PAGE)
    for name, note, t in costs:
        print(f"  {name:20s} {' / '.join(map(str, t)):>16s}  {note[:110]}")
    for q in bad:
        print("degenerate:", *q)
    print(f"{len(bays)} bays, {sum(b['tris'][0] for b in bays):,} triangles at effort 2, {sum(b['tris'][2] for b in bays):,} at 0 -> {out}")
    if a.shoot or a.serve:
        s = serve(out, root / "node_modules/three/build")
        port = s.server_address[1]
        if a.shoot:
            for old in out.glob("[0-9][0-9][0-9]-*.png"):
                old.unlink()
            subprocess.run(["node", "-e", SHOOT, str(port), str(out), a.effort, a.views], check=True)
            shots = sorted(out.glob("[0-9][0-9][0-9]-*.png"))
            for k in range(0, len(shots), 12):
                subprocess.run(["montage", *map(str, shots[k:k + 12]), "-tile", "4x3", "-geometry", "480x390+3+3", str(out / f"sheet-{k // 12:02d}.jpg")], check=False)
        if a.serve:
            print(f"http://127.0.0.1:{port}/  arrows: next bay, e: effort, v: view, Ctrl-C to stop")
            try:
                import time
                while True:
                    time.sleep(3600)
            except KeyboardInterrupt:
                pass
        s.shutdown()


if __name__ == "__main__":
    main()

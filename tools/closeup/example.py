"""The worked example: one brick building finished with the kit, from the ground to the cornice.

It ran on way/29936567 while that was taken for a plain three-storey brick block with a stone cornice (it is
the concrete Law library: tools/closeup/law.py). It runs on nothing now and stays here to be copied: put
your own building into BUILDINGS. The block was made by the generic code: flat
painted windows with box sills and lintels, a flat door, a box of a cornice. This module takes the
parts that were only good enough from across the street out again and puts the kit's in. Copy the
order of the steps; every step says what to look out for. Nothing here is surveyed: the door, the
lamp, the pipes and the vents are ordinary parts in ordinary places.

    python3 tools/check_closeup.py --area example          counts, and what is wrong
    python3 tools/make_building_models.py --lights         build it; then look with tools/shoot.cjs

Three tiers. `mesh` is the massing, seen from everywhere and collided with: leave its outline alone.
`mesh.detail` is what reads from across the street, and its total per building may not rise: what goes
in must be paid for by what comes out. `mesh.close` is drawn within a few tens of metres: windows,
hardware, everything small. A close piece must cover the detail piece it refines; `far=mesh.detail` does that
for windows, doors and their surrounds.
"""
from . import kit as K

G = None

BUILDINGS = set()


def finish(mesh, b, ctx, vols, top):
    m, far = mesh.close, mesh.detail

    # 1. The walls. painted() reads every painted wall back from the mesh: a Face with its Wall (f.w),
    #    its storeys from the ground up and the exact rectangle of each painted window, whichever code
    #    built it: generic, a row house, a landmark. street_faces() keeps those with open ground in
    #    front, the address side first. Party walls and slots nobody can stand in are not in it.
    faces = K.street_faces(K.painted(mesh, ctx), ctx, b)
    front, side = faces[0], faces[1]
    lines = K.runs(faces)                # the same walls joined end to end, for mouldings that turn the corners
    ys = front.ys                        # floor levels, ys[-1] = the eaves
    roof = K.roofline(vols[0])           # the cornice box of a generic or typed volume

    # 2. What the kit replaces. Print what is there first (on() gives a face's place on a wall).
    K.clear_windows(mesh, ctx, faces)
    door = vols[0].door_at[0]                                             # where the generic code put its door
    door_u = K.on(front.w, [(door["c"][0], 0.0, -door["c"][1])])[0]
    K.clear_box(mesh, ctx, front.w, K.Rect(door_u - 1.6, door_u + 1.6, -.3, 3.6), tiers=("detail",))
    K.clear_box(mesh, ctx, front.w, K.Rect(door_u - 1.6, door_u + 1.6, 1.0, 3.6), tiers=("main",))    # its hood; the step stays
    K.clear_bands(mesh, ctx, faces, -1, ys[1] + .3)                       # the granite base and the string course

    # 3. Windows. The glass is painted and the shader sets it back, so nothing may stand in front of it;
    #    the kit frames it. The painted bars say what the window is: three tall lights on the ground
    #    storey, two over two above. effort follows the height by itself: less on the upper floors.
    #    Paint the sashes the colour the atlas painted them (white here): its bars show beside the kit's.
    #    A painted lintel or sill that the stone does not cover is hidden behind a patch of plain wall.
    paint = "kit_white"
    for f in faces:
        for s in f.storeys:
            for r in s.windows:
                if s.k == 0:
                    K.window(m, f.w, r, "casement", mat=paint, head_kind="splayed", head_h=.3, head_d=.09, sill_d=.11, far=far)
                else:
                    K.window(m, f.w, r, "hung", mat=paint, lights=(2, 1), sill_d=.1, head_d=.07, far=far)

    # 4. The door. It has to fit its pier: Storey.piers() gives the clear wall between the windows.
    #    door() returns the outside of its frame, and door_case() stands round that.
    case = .14                                                            # width of the architrave round it
    r = K.door(m, front.w, door_u, .14, width=.92, style="panel4", mat=K.pick(b, "door", "kit_black", "kit_door_blue", "kit_green"), frame_mat=paint, transom=.4, slot=True, far=far)
    head = K.door_case(m, front.w, r, "hood", "trim_stone", width=case, far=far)
    step = door["hw"] + .3
    K.nosings(m, front.w, door_u - step, door_u + step, [(.42, .14)])     # the edge of the step the generic code left on the main mesh
    number = b.tags.get("addr:housenumber", "")
    if number.isdigit():
        K.numerals(m, front.w, door_u, r.y1 - .25, number, h=.13, mat="kit_brass", o=.04)   # on the transom light
    lamp = head + .45
    K.lantern(m, front.w, door_u, lamp)
    K.glow(ctx, front.w, K.Rect(door_u - .05, door_u + .05, lamp - .1, lamp + .1), o=.31)

    # 5. Lines that run along the whole building. A sweep costs the same however long the wall is, so
    #    most of them fit on the detail tier in place of the plain bands taken out above; what does not
    #    fit there goes on the close tier. `lines` turns the corners; the base stops at the door, so it
    #    is swept over what is left of each wall, and its open ends die into the architrave.
    for f in faces:
        for u0, u1 in f.w.spans([(r.u0 - case, r.u1 + case)] if f is front else []):
            K.sweep(far, f.w.part(u0, u1), [(.07, -.2), (.07, .3), (.1, .33), (.1, .38), (0, .44)], "blk_granite", ends=False)
    for line, closed in lines:
        K.sweep(far, line, K.string_profile(.24, .1, 1), "trim_stone", ys[1] - .12, closed=closed, ends=False)
        # the cornice box: a moulding under its bed, blocks under its soffit, a crown on its face
        K.sweep(m, line, K.ogee(.16, .15), roof["trim"], roof["soffit"] - .36, closed=closed)
        K.modillions(m, line, roof["soffit"], roof["trim"], pitch=.62, d=.17, h=.12, out=.18, effort=1)
        K.sweep(far, line, K.stack(K.step(.02), K.step(0, .05), K.cyma(.2, .13, 1), K.step(0, .06), K.step(-.15)), roof["trim"], roof["top"] - .31, out=roof["lip"], closed=closed, ends=False)

    # 6. Services, on the sides rather than the front: rain pipes clear of the windows and bent over the
    #    string course, a meter and a tap near the back, vents.
    piers = side.storeys[0].piers(.12)
    for i in (1, len(piers) - 2):
        u = sum(piers[i]) / 2
        K.downspout(m, side.w, u, roof["soffit"] - .62, foot=.42, over=[(ys[1] - .12, ys[1] + .12, .1)], hopper=True, mat="kit_lead")
    u0, u1 = piers[-3]
    K.electric_meter(m, side.w, u0 + .35, 1.45, rise=1.6)
    K.hose_bib(m, side.w, u1 - .3, .75)
    K.louvre(m, side.w, K.Rect(piers[-4][0] + .3, piers[-4][0] + .8, 2.5, 2.9), pitch=.06, depth=.03)
    K.camera(m, side.w, piers[1][0] + .2, 3.4)
    for f in faces:
        for s in f.storeys[1:]:
            for u0, u1 in s.piers(.3)[::3]:
                if K.rng(b, f"vent{s.k}{u0:.1f}").random() < .5:
                    K.dryer_vent(m, f.w, (u0 + u1) / 2, s.y0 + .55, "kit_grey")

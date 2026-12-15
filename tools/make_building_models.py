"""Generate detailed 3D models of Boston University's buildings for the map client.

Mapbox Standard draws hand-made models for famous landmarks (Fenway Park, the Pru) but every BU
building is a plain grey box. This script pulls the real OpenStreetMap footprints of BU's
buildings on every campus and procedurally builds a detailed model of each one: storey-by-storey
window rows, a ground-floor base or storefront, doors on the street side, cornices and parapets,
rooftop plant, mansard roofs, bay fronts and stoops on the Bay State Road brownstones, and
hand-tuned shapes for the iconic buildings (CDS, Marsh Chapel, Warren Towers, StuVi, Agganis,
CAS, Mugar, GSU).

The streets around campus get the same treatment as scenery ("context" buildings, see
CONTEXT_AREAS): every building fronting Comm Ave from Kenmore out to 1019 Comm Ave / New Balance
Field, the Kenmore Square blocks, Lansdowne Street and Fenway Park (landmark_ballpark), in the
same campus GLBs, so they add vertices but no draws. The app never gives them crowd data.

Output (one draw-friendly GLB per campus, geometry merged per material):
    public/models/buildings-<campus>.glb
    public/data/building-models.json     (manifest: per-building osm id, height, landmark, volumes;
                                          src/collision.js builds the walk collision from it)
    public/data/building-footprints.json (outer rings; collision fallback where there are no volumes)

This file started as Flowcast's data-pipeline/make_building_models.py and is now owned by the
simulator. Only the Charles River campus is built here (BUILD_CAMPUSES). The Fenway and Medical
campus code paths are kept so the selection logic is unchanged, but nothing is written for them.

Coordinate frame of every GLB: metres, glTF's usual axes. +x = east, +y = up, +z = SOUTH
(so north is -z), relative to the campus origin [lng, lat] in the manifest. Horizontal metres are
deck.gl's own Web-Mercator metres at the origin, so the models land exactly on the OSM footprints.

Every model sits ~0.3 m outside its OSM footprint and its roof ~0.5 m above its height. The app
removes these buildings (and their building:part / relation member ids, also listed in the
manifest) from its city-buildings layer, so nothing else is drawn underneath them.

Lit windows: with --lights every window quad also goes into public/data/lit-windows.bin (see
write_lit_bin), with its own switch-on / switch-off times; src/citylights.js draws them at night.

Standard library only (like make_demo_routes.py):
    npm run buildings            (python tools/make_building_models.py)
    npm run buildings -- --lights   also writes public/data/lit-windows.bin (the night windows);
                                    run it with --lights whenever the buildings change

OpenStreetMap answers are saved gzipped in tools/osm-snapshot (or the directory named by the
BUSIM_OSM_CACHE environment variable) and that folder is committed: it pins the exact map data the
models were built from, so every machine and every later run produces the same buildings without
the network. To pick up newer OpenStreetMap edits on purpose, delete the snapshot files and run
again. After regenerating, re-bake the collision detail (npm run collision) and run npm test.
Data (c) OpenStreetMap contributors, ODbL.
"""

import array
import gzip
import hashlib
import json
import math
import os
import random
import re
import struct
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = Path(os.environ["BUSIM_OSM_CACHE"]) if os.environ.get("BUSIM_OSM_CACHE") else ROOT / "tools" / "osm-snapshot"
MODELS_DIR = ROOT / "public" / "models"
MANIFEST = ROOT / "public" / "data" / "building-models.json"
FOOTPRINTS = ROOT / "public" / "data" / "building-footprints.json"
OVERPASS = "https://overpass-api.de/api/interpreter"
USER_AGENT = "Flowcast-DSX-hackathon/0.1"

# ------------------------------------------------------------------------------------------------
# OpenStreetMap
# ------------------------------------------------------------------------------------------------

# Every building (and building:part) around the Charles River + Fenway campuses, and the Medical
# Campus. Kept byte-identical between runs so the on-disk cache hits.
Q_CHARLES = ('[out:json][timeout:120];(nwr["building"](42.3380,-71.1260,42.3575,-71.0900);'
             'nwr["building:part"](42.3380,-71.1260,42.3575,-71.0900););out geom;')
Q_MEDICAL = ('[out:json][timeout:120];(nwr["building"](42.3290,-71.0790,42.3420,-71.0610);'
             'nwr["building:part"](42.3290,-71.0790,42.3420,-71.0610););out geom;')
# BU's campus outlines as mapped in OSM (amenity=university): the main "Boston University"
# multipolygon (Charles River + South Campus + Fenway), the Fenway Campus, the Brookline Campus
# (43 Hawes St) and the two Medical Campus areas. Plus Wheelock's old Brookline campus (not used).
Q_CAMPUS = ('[out:json][timeout:90];(relation(6587738);way(1298798352);way(812987474);'
            'way(832668596);way(228917776);relation(3067734);way(228918082););out geom;')
Q_STREETS = '[out:json][timeout:120];way["highway"]["name"](42.3290,-71.1260,42.3575,-71.0610);out geom;'

BU_MAIN = "relation/6587738"
FENWAY_AREAS = ("way/1298798352", "way/228917776")
MEDICAL_AREAS = ("way/832668596", "way/812987474")

CAMPUSES = [
    {"id": "charles-river", "name": "Charles River Campus", "origin": (-71.1075, 42.3500)},
    {"id": "fenway", "name": "Fenway Campus", "origin": (-71.1060, 42.3425)},
    {"id": "medical", "name": "Medical Campus", "origin": (-71.0715, 42.3355)},
]
# The campuses this repo actually builds and ships. The simulator covers Charles River only.
BUILD_CAMPUSES = ("charles-river",)

BU_NAME = re.compile(r"boston univ|\bB\.?U\.?\b|wheelock", re.I)
SKIP_TYPES = {"garage", "garages", "shed", "hut", "gatehouse", "carport", "construction", "kiosk", "service",
              "grandstand"}  # Nickerson Field's stands are drawn by the sports-fields layer
SKIP_AMENITY = {"bicycle_parking", "shelter"}
# Single-family houses inside the coarse BU outline are Brookline homes, not BU's.
HOUSE_TYPES = {"detached", "house"}
# BU buildings just outside OSM's campus outline (West Campus, south side of Comm Ave).
EXTRA_IDS = {"way/29827118", "way/29932285"}
# Medical Campus: the OSM campus area also holds BMC's hospital, a hotel and private housing, so
# there only university buildings, named BU buildings and these are kept.
MEDICAL_EXTRA = {"way/484824710"}  # Crosstown Center (801 Mass Ave): BU School of Public Health
# Context buildings: not BU's, modelled generically (in their street's style) so the streets around
# campus have no plain grey boxes in them. Scenery only: the manifest marks them "context": true
# and the app never gives them crowd glow, tags or occupancy.
#
# FILL_IN_IDS: single buildings set in a row of BU buildings.
FILL_IN_IDS = {"way/697017309"}  # 165 Bay State Road (MIT's ΣΑΕ house, backs onto Back Street)
# CONTEXT_AREAS: every OSM building whose centroid falls inside one of these rings ([lng, lat]) is
# modelled, whoever owns it, except the SKIP_TYPES / SKIP_AMENITY ones, building=roof canopies and
# anything under CONTEXT_MIN_AREA. They go into `campus`'s GLB (no new files, no new draws).
CONTEXT_AREAS = [
    # Both block faces of Comm Ave from 1019 Comm Ave / Langsam Garage (New Balance Field) east to
    # Kenmore: the Allston / Brookline side across from West Campus, Agganis, FitRec, CGS and CFA
    # (first row of buildings only, not the side streets behind), the infill on the north side
    # between 957 and 989, and on to the BU Bridge and Kenmore.
    {"name": "Commonwealth Avenue", "campus": "charles-river", "ring": [
        (-71.12185, 42.35300), (-71.11800, 42.35300), (-71.11180, 42.35200), (-71.10800, 42.35100),
        (-71.10300, 42.35040), (-71.10030, 42.35000), (-71.10030, 42.34850), (-71.10300, 42.34880),
        (-71.10800, 42.34940), (-71.11180, 42.34990), (-71.11500, 42.35000), (-71.11750, 42.35010),
        (-71.11850, 42.35090), (-71.12185, 42.35105)]},
    # Kenmore Square: Bay State Road, Beacon Street and Comm Ave around Myles Standish Hall (610
    # Beacon) east to Charlesgate, and the Beacon Street / Brookline Avenue blocks down to the Pike.
    {"name": "Kenmore Square", "campus": "charles-river", "ring": [
        (-71.10030, 42.35080), (-71.09180, 42.35080), (-71.09180, 42.34790), (-71.10030, 42.34790)]},
    # Fenway Park (its own landmark model) and Lansdowne Street, Brookline Avenue to MGM Music Hall.
    {"name": "Fenway Park", "campus": "charles-river", "ring": [
        (-71.09950, 42.34785), (-71.09430, 42.34785), (-71.09430, 42.34660), (-71.09600, 42.34570),
        (-71.09850, 42.34570), (-71.09950, 42.34660)]},
]
CONTEXT_MIN_AREA = 40.0  # m²: kiosks, ticket booths and sheds stay as the base map draws them

METRES_PER_LEVEL = 3.6
# True heights where OSM's tags are missing or misleading (from the reference research).
HEIGHT_OVERRIDES = {
    "way/155291470": 80.0,      # StuVi II: 26 storeys (Cannon Design)
    "way/29927783": 57.0,       # StuVi I: 18 storeys
    "way/485223499": 80.8,      # Law Tower: 265 ft, 18 storeys (SkyscraperPage b22471; BU Law history)
    # West Campus, B+13 each; BU filings (b5 chunk 4): Claflin 125 ft, Sleeper and Rich 136 ft to
    # the parapet top (the model adds 1.4 m of roof and parapet above these)
    "way/29889456": 38.1 - 1.4, "way/813732836": 41.5 - 1.4, "way/29680668": 41.5 - 1.4,
}
PART_SKIP = {"balcony", "roof", "bleachers"}


def overpass(query):
    """Run an Overpass query, cached on disk. The public server is shared: be gentle."""
    cached = CACHE / f"{hashlib.sha1(query.encode()).hexdigest()[:16]}.json.gz"
    if cached.exists():
        return json.loads(gzip.decompress(cached.read_bytes()))
    req = urllib.request.Request(
        OVERPASS,
        data=urllib.parse.urlencode({"data": query}).encode(),
        headers={"User-Agent": USER_AGENT},  # overpass-api.de returns 406 without one
    )
    for attempt in range(6):
        try:
            with urllib.request.urlopen(req, timeout=180) as resp:
                elements = json.load(resp)["elements"]
            break
        except urllib.error.HTTPError as err:
            if err.code not in (429, 502, 503, 504) or attempt == 5:
                raise
            print(f"  Overpass busy ({err.code}), retrying...", file=sys.stderr)
            time.sleep(10 * (attempt + 1))
        except urllib.error.URLError as err:
            sys.exit(f"Could not reach {OVERPASS} ({err.reason}) and {cached} is not cached.\n"
                     "Run this once on a machine with internet access; later runs use the cache.")
    CACHE.mkdir(parents=True, exist_ok=True)
    # mtime=0 and sorted keys: the same answer always gives the same bytes
    cached.write_bytes(gzip.compress(json.dumps(elements, separators=(",", ":"), sort_keys=True).encode(), 9, mtime=0))
    time.sleep(2)
    return elements


def stitch_rings(segments):
    """Join multipolygon member ways end-to-end into closed rings."""
    segments = [list(seg) for seg in segments if len(seg) > 1]
    rings = []
    while segments:
        ring = segments.pop(0)
        while ring[0] != ring[-1]:
            for i, seg in enumerate(segments):
                if seg[0] == ring[-1]:
                    ring += seg[1:]
                elif seg[-1] == ring[-1]:
                    ring += seg[-2::-1]
                elif seg[-1] == ring[0]:
                    ring = seg[:-1] + ring
                elif seg[0] == ring[0]:
                    ring = seg[::-1][:-1] + ring
                else:
                    continue
                segments.pop(i)
                break
            else:
                break
        if len(ring) >= 4:
            rings.append(ring)
    return rings


def element_rings(el):
    """[(outer, [inners])] in lng/lat, rings open (last point != first)."""
    def pts(geom):
        return [(p["lon"], p["lat"]) for p in geom]
    if el["type"] == "way":
        g = pts(el.get("geometry", []))
        if len(g) < 4:
            return []
        return [(g[:-1] if g[0] == g[-1] else g, [])]
    outers = stitch_rings([pts(m["geometry"]) for m in el.get("members", []) if m.get("role") == "outer" and m.get("geometry")])
    inners = stitch_rings([pts(m["geometry"]) for m in el.get("members", []) if m.get("role") == "inner" and m.get("geometry")])
    out = []
    for o in outers:
        o = o[:-1] if o[0] == o[-1] else o
        mine = []
        for r in inners:
            r = r[:-1] if r[0] == r[-1] else r
            if point_in_ring(r[0], o):
                mine.append(r)
        out.append((o, mine))
    return out


def point_in_ring(pt, ring):
    x, y = pt
    inside = False
    n = len(ring)
    for i in range(n):
        x1, y1 = ring[i - 1]
        x2, y2 = ring[i]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            inside = not inside
    return inside


def ring_centroid(ring):
    a = cx = cy = 0.0
    n = len(ring)
    x0, y0 = ring[0]
    for i in range(n):
        x1, y1 = ring[i][0] - x0, ring[i][1] - y0
        x2, y2 = ring[(i + 1) % n][0] - x0, ring[(i + 1) % n][1] - y0
        c = x1 * y2 - x2 * y1
        a += c
        cx += (x1 + x2) * c
        cy += (y1 + y2) * c
    if abs(a) < 1e-14:
        return (sum(p[0] for p in ring) / n, sum(p[1] for p in ring) / n)
    return (x0 + cx / (3 * a), y0 + cy / (3 * a))


# ------------------------------------------------------------------------------------------------
# Projection: deck.gl's Web-Mercator metres at the campus origin
# ------------------------------------------------------------------------------------------------

DECK_EARTH_CIRCUMFERENCE = 40.03e6  # @math.gl/web-mercator's constant


class Frame:
    def __init__(self, lng0, lat0):
        self.lng0, self.lat0 = lng0, lat0
        # metres per unit of (lng radians) and per unit of mercator-y, at the origin
        self.k = DECK_EARTH_CIRCUMFERENCE / (2 * math.pi) * math.cos(math.radians(lat0))
        self.y0 = self._merc(lat0)

    @staticmethod
    def _merc(lat):
        return math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))

    def to_local(self, lng, lat):
        """(east, north) metres."""
        return (math.radians(lng - self.lng0) * self.k, (self._merc(lat) - self.y0) * self.k)

    def to_lnglat(self, x, y):
        lng = self.lng0 + math.degrees(x / self.k)
        lat = math.degrees(2 * math.atan(math.exp(y / self.k + self.y0)) - math.pi / 2)
        return (lng, lat)


# ------------------------------------------------------------------------------------------------
# 2D geometry (x east, y north, metres)
# ------------------------------------------------------------------------------------------------

def signed_area(r):
    s = 0.0
    n = len(r)
    for i in range(n):
        x1, y1 = r[i - 1]
        x2, y2 = r[i]
        s += x1 * y2 - x2 * y1
    return s / 2


def oriented(r, ccw=True):
    return list(r) if (signed_area(r) > 0) == ccw else list(reversed(r))


def dist(a, b):
    return math.hypot(b[0] - a[0], b[1] - a[1])


def clean_ring(r, min_len=0.3, sin_tol=0.035):
    """Drop duplicate, tiny and collinear vertices."""
    pts = []
    for p in r:
        if not pts or dist(p, pts[-1]) > 1e-3:
            pts.append(p)
    if len(pts) > 1 and dist(pts[0], pts[-1]) < 1e-3:
        pts.pop()
    changed = True
    while changed and len(pts) > 3:
        changed = False
        n = len(pts)
        for i in range(n):
            a, b, c = pts[i - 1], pts[i], pts[(i + 1) % n]
            ab, bc = dist(a, b), dist(b, c)
            if ab < min_len:
                del pts[i]
                changed = True
                break
            if bc > 1e-9:
                cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])
                if abs(cross) / (ab * bc) < sin_tol:
                    del pts[i]
                    changed = True
                    break
    return pts


def right_normal(a, b):
    L = dist(a, b) or 1.0
    return ((b[1] - a[1]) / L, -(b[0] - a[0]) / L)


def offset_ring(r, d, max_miter=3.0):
    """Move every edge d metres to its right (outward for a CCW outer / CW hole ring)."""
    n = len(r)
    out = []
    for i in range(n):
        p0, p1, p2 = r[i - 1], r[i], r[(i + 1) % n]
        n1 = right_normal(p0, p1)
        n2 = right_normal(p1, p2)
        mx, my = n1[0] + n2[0], n1[1] + n2[1]
        ml = math.hypot(mx, my)
        if ml < 1e-6:
            mx, my, scale = n1[0], n1[1], d
        else:
            mx, my = mx / ml, my / ml
            cosh = mx * n1[0] + my * n1[1]
            scale = d / max(cosh, 1.0 / max_miter)
        out.append((p1[0] + mx * scale, p1[1] + my * scale))
    return out


def offset_ring_var(r, ds, max_miter=3.0):
    """Like offset_ring, but each edge i (r[i] -> r[i+1]) moves its own distance ds[i]."""
    n = len(r)
    out = []
    for i in range(n):
        p0, p1, p2 = r[i - 1], r[i], r[(i + 1) % n]
        n0, n1 = right_normal(p0, p1), right_normal(p1, p2)
        d0, d1 = ds[i - 1], ds[i]
        det = n0[0] * n1[1] - n0[1] * n1[0]
        if abs(det) < 0.05:  # nearly straight: average
            d = (d0 + d1) / 2
            m = (n0[0] + n1[0], n0[1] + n1[1])
            ml = math.hypot(*m) or 1.0
            out.append((p1[0] + m[0] / ml * d, p1[1] + m[1] / ml * d))
            continue
        x = (d0 * n1[1] - d1 * n0[1]) / det
        y = (n0[0] * d1 - n1[0] * d0) / det
        lim = max_miter * max(abs(d0), abs(d1), 0.05)
        L = math.hypot(x, y)
        if L > lim:
            x, y = x / L * lim, y / L * lim
        out.append((p1[0] + x, p1[1] + y))
    return out


def inset_ok(orig, inset):
    """An inward offset is usable if it kept its orientation, every edge direction and some area."""
    a0, a1 = signed_area(orig), signed_area(inset)
    if a1 * a0 <= 0 or abs(a1) < 0.2 * abs(a0):
        return False
    n = len(orig)
    for i in range(n):
        d0 = (orig[(i + 1) % n][0] - orig[i][0], orig[(i + 1) % n][1] - orig[i][1])
        d1 = (inset[(i + 1) % n][0] - inset[i][0], inset[(i + 1) % n][1] - inset[i][1])
        if d0[0] * d1[0] + d0[1] * d1[1] <= 0:
            return False
    return True


def point_seg_dist(p, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    L2 = dx * dx + dy * dy
    t = 0.0 if L2 == 0 else max(0.0, min(1.0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2))
    q = (a[0] + t * dx, a[1] + t * dy)
    return dist(p, q), q


def obb(r):
    """Minimum-area bounding rectangle: (centre, unit long axis, unit short axis, half long, half short)."""
    best = None
    n = len(r)
    for i in range(n):
        a, b = r[i], r[(i + 1) % n]
        L = dist(a, b)
        if L < 1e-6:
            continue
        ux, uy = (b[0] - a[0]) / L, (b[1] - a[1]) / L
        us = [p[0] * ux + p[1] * uy for p in r]
        vs = [-p[0] * uy + p[1] * ux for p in r]
        area = (max(us) - min(us)) * (max(vs) - min(vs))
        if best is None or area < best[0]:
            best = (area, ux, uy, min(us), max(us), min(vs), max(vs))
    _, ux, uy, u0, u1, v0, v1 = best
    cu, cv = (u0 + u1) / 2, (v0 + v1) / 2
    centre = (cu * ux - cv * uy, cu * uy + cv * ux)
    eu, ev = (ux, uy), (-uy, ux)
    hu, hv = (u1 - u0) / 2, (v1 - v0) / 2
    if hv > hu:
        eu, ev, hu, hv = ev, (-eu[0], -eu[1]), hv, hu
    return centre, eu, ev, hu, hv


def clip_halfplane(poly, a, b, c):
    """Keep the part of poly where a*x + b*y + c <= 0 (Sutherland-Hodgman)."""
    out = []
    n = len(poly)
    for i in range(n):
        P, Q = poly[i], poly[(i + 1) % n]
        fp = a * P[0] + b * P[1] + c
        fq = a * Q[0] + b * Q[1] + c
        if fp <= 0:
            out.append(P)
        if (fp < 0 < fq) or (fq < 0 < fp):
            t = fp / (fp - fq)
            out.append((P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1])))
    return out


def poly_contains(rings, p):
    if not point_in_ring(p, rings[0]):
        return False
    return not any(point_in_ring(p, h) for h in rings[1:])


def min_edge_dist(rings, p):
    best = 1e9
    for r in rings:
        n = len(r)
        for i in range(n):
            d, _ = point_seg_dist(p, r[i - 1], r[i])
            best = min(best, d)
    return best


# ------------------------------------------------------------------------------------------------
# Earcut (port of mapbox/earcut, without the z-order hash)
# ------------------------------------------------------------------------------------------------

class _N:
    __slots__ = ("i", "x", "y", "prev", "next", "steiner")

    def __init__(self, i, x, y):
        self.i, self.x, self.y = i, x, y
        self.prev = self.next = None
        self.steiner = False


def earcut(data, holes=()):
    """data: flat [x0, y0, x1, y1, ...]; holes: start indices (in points). Returns triangle indices."""
    has_holes = bool(holes)
    outer_len = holes[0] * 2 if has_holes else len(data)
    outer = _linked(data, 0, outer_len, True)
    tris = []
    if outer is None or outer.next is outer.prev:
        return tris
    if has_holes:
        outer = _eliminate_holes(data, holes, outer)
    _earcut_linked(outer, tris, 0)
    return tris


def _linked(data, start, end, clockwise):
    last = None
    s = 0.0
    j = end - 2
    for i in range(start, end, 2):
        s += (data[j] - data[i]) * (data[i + 1] + data[j + 1])
        j = i
    if clockwise == (s > 0):
        for i in range(start, end, 2):
            last = _insert(i // 2, data[i], data[i + 1], last)
    else:
        for i in range(end - 2, start - 1, -2):
            last = _insert(i // 2, data[i], data[i + 1], last)
    if last is not None and _equals(last, last.next):
        _remove(last)
        last = last.next
    return last


def _insert(i, x, y, last):
    p = _N(i, x, y)
    if last is None:
        p.prev = p
        p.next = p
    else:
        p.next = last.next
        p.prev = last
        last.next.prev = p
        last.next = p
    return p


def _remove(p):
    p.next.prev = p.prev
    p.prev.next = p.next


def _equals(a, b):
    return a.x == b.x and a.y == b.y


def _area(p, q, r):
    return (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y)


def _filter(start, end=None):
    if start is None:
        return start
    if end is None:
        end = start
    p = start
    while True:
        again = False
        if not p.steiner and (_equals(p, p.next) or _area(p.prev, p, p.next) == 0):
            _remove(p)
            p = end = p.prev
            if p is p.next:
                break
            again = True
        else:
            p = p.next
        if not again and p is end:
            break
    return end


def _pit(ax, ay, bx, by, cx, cy, px, py):
    return ((cx - px) * (ay - py) >= (ax - px) * (cy - py) and
            (ax - px) * (by - py) >= (bx - px) * (ay - py) and
            (bx - px) * (cy - py) >= (cx - px) * (by - py))


def _is_ear(ear):
    a, b, c = ear.prev, ear, ear.next
    if _area(a, b, c) >= 0:
        return False
    p = c.next
    while p is not a:
        if _pit(a.x, a.y, b.x, b.y, c.x, c.y, p.x, p.y) and _area(p.prev, p, p.next) >= 0:
            return False
        p = p.next
    return True


def _earcut_linked(ear, tris, pss):
    if ear is None:
        return
    stop = ear
    while ear.prev is not ear.next:
        prev, nxt = ear.prev, ear.next
        if _is_ear(ear):
            tris.extend((prev.i, ear.i, nxt.i))
            _remove(ear)
            ear = nxt.next
            stop = nxt.next
            continue
        ear = nxt
        if ear is stop:
            if pss == 0:
                _earcut_linked(_filter(ear), tris, 1)
            elif pss == 1:
                ear = _cure(_filter(ear), tris)
                _earcut_linked(ear, tris, 2)
            elif pss == 2:
                _split_earcut(ear, tris)
            break


def _cure(start, tris):
    p = start
    while True:
        a, b = p.prev, p.next.next
        if not _equals(a, b) and _intersects(a, p, p.next, b) and _locally_inside(a, b) and _locally_inside(b, a):
            tris.extend((a.i, p.i, b.i))
            _remove(p)
            _remove(p.next)
            p = start = b
        p = p.next
        if p is start:
            break
    return _filter(p)


def _split_earcut(start, tris):
    a = start
    while True:
        b = a.next.next
        while b is not a.prev:
            if a.i != b.i and _valid_diagonal(a, b):
                c = _split(a, b)
                a = _filter(a, a.next)
                c = _filter(c, c.next)
                _earcut_linked(a, tris, 0)
                _earcut_linked(c, tris, 0)
                return
            b = b.next
        a = a.next
        if a is start:
            break


def _eliminate_holes(data, holes, outer):
    queue = []
    for k, h in enumerate(holes):
        start = h * 2
        end = holes[k + 1] * 2 if k < len(holes) - 1 else len(data)
        lst = _linked(data, start, end, False)
        if lst is None:
            continue
        if lst is lst.next:
            lst.steiner = True
        queue.append(_leftmost(lst))
    queue.sort(key=lambda n: (n.x, n.y))
    for q in queue:
        outer = _eliminate_hole(q, outer)
    return outer


def _eliminate_hole(hole, outer):
    bridge = _find_bridge(hole, outer)
    if bridge is None:
        return outer
    rev = _split(bridge, hole)
    _filter(rev, rev.next)
    return _filter(bridge, bridge.next)


def _find_bridge(hole, outer):
    p = outer
    hx, hy = hole.x, hole.y
    qx = -math.inf
    m = None
    while True:
        if hy <= p.y and hy >= p.next.y and p.next.y != p.y:
            x = p.x + (hy - p.y) * (p.next.x - p.x) / (p.next.y - p.y)
            if hx >= x > qx:
                qx = x
                m = p if p.x < p.next.x else p.next
                if x == hx:
                    return m
        p = p.next
        if p is outer:
            break
    if m is None:
        return None
    stop = m
    mx, my = m.x, m.y
    tan_min = math.inf
    p = m
    while True:
        if hx >= p.x >= mx and hx != p.x and _pit(hx if hy < my else qx, hy, mx, my, qx if hy < my else hx, hy, p.x, p.y):
            tan = abs(hy - p.y) / (hx - p.x)
            if _locally_inside(p, hole) and (tan < tan_min or (tan == tan_min and (p.x > m.x or (p.x == m.x and _sector(m, p))))):
                m = p
                tan_min = tan
        p = p.next
        if p is stop:
            break
    return m


def _sector(m, p):
    return _area(m.prev, m, p.prev) < 0 and _area(p.next, m, m.next) < 0


def _leftmost(start):
    p = start
    left = start
    while True:
        if p.x < left.x or (p.x == left.x and p.y < left.y):
            left = p
        p = p.next
        if p is start:
            break
    return left


def _valid_diagonal(a, b):
    return (a.next.i != b.i and a.prev.i != b.i and not _intersects_poly(a, b) and
            ((_locally_inside(a, b) and _locally_inside(b, a) and _middle_inside(a, b) and
              (_area(a.prev, a, b.prev) or _area(a, b.prev, b))) or
             (_equals(a, b) and _area(a.prev, a, a.next) > 0 and _area(b.prev, b, b.next) > 0)))


def _sign(v):
    return (v > 0) - (v < 0)


def _on_seg(p, q, r):
    return min(p.x, r.x) <= q.x <= max(p.x, r.x) and min(p.y, r.y) <= q.y <= max(p.y, r.y)


def _intersects(p1, q1, p2, q2):
    o1 = _sign(_area(p1, q1, p2))
    o2 = _sign(_area(p1, q1, q2))
    o3 = _sign(_area(p2, q2, p1))
    o4 = _sign(_area(p2, q2, q1))
    if o1 != o2 and o3 != o4:
        return True
    if o1 == 0 and _on_seg(p1, p2, q1):
        return True
    if o2 == 0 and _on_seg(p1, q2, q1):
        return True
    if o3 == 0 and _on_seg(p2, p1, q2):
        return True
    if o4 == 0 and _on_seg(p2, q1, q2):
        return True
    return False


def _intersects_poly(a, b):
    p = a
    while True:
        if p.i != a.i and p.next.i != a.i and p.i != b.i and p.next.i != b.i and _intersects(p, p.next, a, b):
            return True
        p = p.next
        if p is a:
            break
    return False


def _locally_inside(a, b):
    if _area(a.prev, a, a.next) < 0:
        return _area(a, b, a.next) >= 0 and _area(a, a.prev, b) >= 0
    return _area(a, b, a.prev) < 0 or _area(a, a.next, b) < 0


def _middle_inside(a, b):
    p = a
    inside = False
    px, py = (a.x + b.x) / 2, (a.y + b.y) / 2
    while True:
        if (p.y > py) != (p.next.y > py) and p.next.y != p.y and px < (p.next.x - p.x) * (py - p.y) / (p.next.y - p.y) + p.x:
            inside = not inside
        p = p.next
        if p is a:
            break
    return inside


def _split(a, b):
    a2 = _N(a.i, a.x, a.y)
    b2 = _N(b.i, b.x, b.y)
    an, bp = a.next, b.prev
    a.next = b
    b.prev = a
    a2.next = an
    an.prev = a2
    b2.next = a2
    a2.prev = b2
    bp.next = b2
    b2.prev = bp
    return b2


def triangulate(rings):
    """rings: [outer, *holes] (2D). Returns (points, triangle index list)."""
    pts, holes, data = [], [], []
    for k, r in enumerate(rings):
        if k:
            holes.append(len(pts))
        for p in r:
            pts.append(p)
            data.extend(p)
    return pts, earcut(data, holes)


# ------------------------------------------------------------------------------------------------
# Facade texture atlas: one 128 x 1024 PNG, 16 horizontal bands, each one storey of one style.
# A wall quad samples one band, with u repeating once per window bay along the wall.
# ------------------------------------------------------------------------------------------------

TEX_W, BAND_H, NBANDS = 128, 64, 62
B_BRICK, B_BRICK_GROUND, B_BROWNSTONE, B_LIME, B_LIME_GROUND, B_GLASS, B_LOBBY, B_CONCRETE, \
    B_MODERN, B_SHOP, B_WOOD, B_METAL, B_BUFF, B_CONCRETE_GROUND, B_CDS, B_LANCET = range(16)
# Building-specific storeys, painted from reference photos (see BUILDING_NOTES).
B_WARREN, B_GARAGE, B_CDS_FRIT, B_SERT, B_SERT_TOWER, B_HARIRI, B_HOTEL, B_HOTEL_BASE, \
    B_TERRA, B_TRACERY, B_TERRACOTTA, B_MED_BRICK, B_PHOTONICS, B_SERT_TOWER_G, B_LIME_STRIP, B_BLUEGLASS = range(16, 32)
B_QUESTROM, B_QUESTROM_BASE, B_TUDOR = 32, 33, 34
# Atlas bands reserved for the landmark work, four each, so the landmarks can be developed in
# parallel without two of them claiming the same band. Paint them in the landmark's own
# paint_<landmark>_bands function below; rename a slot when you use it, never renumber it.
# An unused slot stays blank. The atlas has room for 64 bands (4096 px) in total.
B_CDS_1, B_CDS_2, B_CDS_3, B_CDS_4 = 35, 36, 37, 38

B_CHAPEL_1, B_CHAPEL_2, B_CHAPEL_3, B_CHAPEL_4 = 39, 40, 41, 42

B_WARREN_1, B_WARREN_2, B_WARREN_3, B_WARREN_4 = 43, 44, 45, 46

B_CAS_1, B_CAS_2, B_CAS_3, B_CAS_4 = 47, 48, 49, 50

B_GSU_1, B_GSU_2, B_GSU_3, B_GSU_4 = 51, 52, 53, 54
# West-end landmarks (StuVi II's darker south tower, Fenway's Lansdowne Street base and its
# metal-clad upper level), added at the end so no earlier band moves. Painted in paint_west_bands.
B_WEST_1, B_WEST_2, B_WEST_3 = 55, 56, 57

# Ordinary (non-landmark) street types, painted in paint_ordinary_bands: a row house's raised
# basement, the auto row's showroom storey and its upper storeys in red and in buff brick.
# (55-57 are left to the west landmarks' bands, B_WEST_1..3, painted on their branch.)
B_ORD_BASE, B_ORD_SHOW, B_ORD_UPPER, B_ORD_UPPER_BUFF = 58, 59, 60, 61
BLANK_U = (0.03, 0.19)  # a window-free strip of every band, for short wall pieces


# The atlas is painted in logical pixels (128 x 64 per band, the units of every rectangle below and
# of register_window) but stored ATLAS_SX x ATLAS_SY texels finer, so the fine detail (mortar
# joints, frames, sash bars, reveal shadows) is drawn at the stored resolution. A band covers one
# bay of 2.4 to 4.2 m by one storey of 2.9 to 4.9 m (STYLES, storey_lines), so a logical pixel is
# about 2.5 cm across and 5 cm up; 2 x 4 makes the texels square, about 1.2 cm, and keeps the
# whole atlas (256 x 15,872) under a 16,384 texture limit. Horizontal resolution beyond that is
# wasted: from the sidewalk the walls are seen edge-on, so u is the minified direction.
ATLAS_SX, ATLAS_SY = 2, 4


def _c8(v):
    return 0 if v < 0 else 255 if v > 255 else int(v + 0.5)


def _cb(c):
    return bytes((_c8(c[0]), _c8(c[1]), _c8(c[2])))


_NOISE_RNG = random.Random(97)
NOISE = [_NOISE_RNG.uniform(-1.0, 1.0) for _ in range(8192)]  # a fixed grain, indexed by position


def _shade_table(f):
    return bytes(_c8(i * f) for i in range(256))


_SHADE_TABLES = {}


def shade_table(f):
    f = round(f, 3)
    t = _SHADE_TABLES.get(f)
    if t is None:
        t = _SHADE_TABLES[f] = _shade_table(f)
    return t


class Canvas:
    """RGB texels in one bytearray. Every method takes logical coordinates (fractions allowed);
    fill() visits each stored texel for fine shapes."""

    def __init__(self, w, h, sx=ATLAS_SX, sy=ATLAS_SY):
        self.w, self.h, self.sx, self.sy = w, h, sx, sy
        self.W, self.H = w * sx, h * sy
        self.buf = bytearray(self.W * self.H * 3)

    def span(self, x0, y0, x1, y1):
        """Logical box -> texel box, clipped to the canvas and to the band the box is centred in,
        so a shadow or a sill never spills into the next band."""
        X0 = max(0, int(round(x0 * self.sx)))
        X1 = min(self.W, int(round(x1 * self.sx)))
        band = int((y0 + y1) * 0.5 // BAND_H)
        Y0 = max(0, int(round(y0 * self.sy)), band * BAND_H * self.sy)
        Y1 = min(self.H, int(round(y1 * self.sy)), (band + 1) * BAND_H * self.sy)
        return X0, Y0, X1, Y1

    def put(self, x, y, c):
        """One logical pixel (a block of sx x sy texels)."""
        x, y = int(x), int(y)
        if 0 <= x < self.w and 0 <= y < self.h:
            row = _cb(c) * self.sx
            o = (y * self.sy * self.W + x * self.sx) * 3
            for _ in range(self.sy):
                self.buf[o:o + len(row)] = row
                o += self.W * 3

    def texel(self, X, Y):
        o = (Y * self.W + X) * 3
        b = self.buf
        return (b[o], b[o + 1], b[o + 2])

    def set_texel(self, X, Y, c):
        if 0 <= X < self.W and 0 <= Y < self.H:
            o = (Y * self.W + X) * 3
            self.buf[o:o + 3] = _cb(c)

    def mean(self, x0, y0, x1, y1):
        X0, Y0, X1, Y1 = self.span(x0, y0, x1, y1)
        s = [0, 0, 0]
        for Y in range(Y0, Y1):
            o = (Y * self.W + X0) * 3
            seg = self.buf[o:o + (X1 - X0) * 3]
            s[0] += sum(seg[0::3])
            s[1] += sum(seg[1::3])
            s[2] += sum(seg[2::3])
        n = max(1, (X1 - X0) * (Y1 - Y0))
        return (s[0] / n, s[1] / n, s[2] / n)

    def get(self, x, y):
        return self.mean(x, y, x + 1, y + 1)

    def rect(self, x0, y0, x1, y1, col, rng=None, jit=0):
        X0, Y0, X1, Y1 = self.span(x0, y0, x1, y1)
        n = X1 - X0
        if n <= 0 or Y1 <= Y0:
            return
        if not jit:
            row = _cb(col) * n
            for Y in range(Y0, Y1):
                o = (Y * self.W + X0) * 3
                self.buf[o:o + 3 * n] = row
            return
        r, g, b = col
        amp = jit * 0.8
        k = rng.randrange(8192) if rng else 0
        for Y in range(Y0, Y1):
            out = bytearray(3 * n)
            base = k + Y * 1543
            for i in range(n):
                j = amp * NOISE[(base + (X0 + i) * 37) & 8191]
                out[3 * i] = _c8(r + j)
                out[3 * i + 1] = _c8(g + j)
                out[3 * i + 2] = _c8(b + j)
            o = (Y * self.W + X0) * 3
            self.buf[o:o + 3 * n] = out

    def shade(self, x0, y0, x1, y1, f):
        X0, Y0, X1, Y1 = self.span(x0, y0, x1, y1)
        if X1 <= X0:
            return
        t = shade_table(f)
        for Y in range(Y0, Y1):
            o = (Y * self.W + X0) * 3
            e = o + (X1 - X0) * 3
            self.buf[o:e] = self.buf[o:e].translate(t)

    def shade_v(self, x0, y0, x1, y1, f0, f1):
        """Shade with a factor going from f0 at y0 to f1 at y1 (a soft cast shadow)."""
        X0, Y0, X1, Y1 = self.span(x0, y0, x1, y1)
        if X1 <= X0 or Y1 <= Y0:
            return
        for Y in range(Y0, Y1):
            t = (Y + 0.5 - Y0) / (Y1 - Y0)
            tab = shade_table(f0 + (f1 - f0) * t)
            o = (Y * self.W + X0) * 3
            e = o + (X1 - X0) * 3
            self.buf[o:e] = self.buf[o:e].translate(tab)

    def shade_h(self, x0, y0, x1, y1, f0, f1):
        """Shade with a factor going from f0 at x0 to f1 at x1."""
        X0, Y0, X1, Y1 = self.span(x0, y0, x1, y1)
        if X1 <= X0 or Y1 <= Y0:
            return
        tabs = [shade_table(f0 + (f1 - f0) * (X + 0.5 - X0) / (X1 - X0)) for X in range(X0, X1)]
        b = self.buf
        for Y in range(Y0, Y1):
            o = (Y * self.W + X0) * 3
            for i, tab in enumerate(tabs):
                p = o + 3 * i
                b[p] = tab[b[p]]
                b[p + 1] = tab[b[p + 1]]
                b[p + 2] = tab[b[p + 2]]

    def tint(self, x0, y0, x1, y1, col, a):
        """Blend towards col by a."""
        X0, Y0, X1, Y1 = self.span(x0, y0, x1, y1)
        if X1 <= X0:
            return
        tabs = [bytes(_c8(i + (col[ch] - i) * a) for i in range(256)) for ch in range(3)]
        for Y in range(Y0, Y1):
            o = (Y * self.W + X0) * 3
            e = o + (X1 - X0) * 3
            seg = self.buf[o:e]
            for ch in range(3):
                seg[ch::3] = seg[ch::3].translate(tabs[ch])
            self.buf[o:e] = seg

    def fill(self, x0, y0, x1, y1, fn):
        """fn(x, y) at every texel centre in the logical box; returns a colour or None to skip."""
        X0, Y0, X1, Y1 = self.span(x0, y0, x1, y1)
        sx, sy, W, b = self.sx, self.sy, self.W, self.buf
        xs = [(X + 0.5) / sx for X in range(X0, X1)]
        for Y in range(Y0, Y1):
            y = (Y + 0.5) / sy
            o = (Y * W + X0) * 3
            for x in xs:
                c = fn(x, y)
                if c is not None:
                    b[o] = _c8(c[0])
                    b[o + 1] = _c8(c[1])
                    b[o + 2] = _c8(c[2])
                o += 3

    def png(self):
        W3 = self.W * 3
        raw = bytearray()
        prev = None
        zero = bytes(W3)
        for Y in range(self.H):
            row = self.buf[Y * W3:(Y + 1) * W3]
            if row == prev:
                raw.append(2)          # "Up" filter: a repeated row is all zeros
                raw.extend(zero)
            else:
                raw.append(1)          # "Sub" filter: flat runs and gradients turn into small numbers
                sub = bytearray(row)
                sub[3:] = bytes((a - c) & 255 for a, c in zip(row[3:], row))
                raw.extend(sub)
            prev = row

        def chunk(tag, data):
            return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", self.W, self.H, 8, 2, 0, 0, 0)) +
                chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b""))


def mix(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t)


def scale(c, f):
    return (c[0] * f, c[1] * f, c[2] * f)


def add(c, d):
    return (c[0] + d, c[1] + d, c[2] + d)


# Brick at believable size: a modular brick (203 x 68 mm with its joint) is about 18 texels long
# and 5 high on a typical band (2.9 m bay, 3.4 m storey). Courses are laid in texel space so every
# brick field in a band shares one bond; 14 bricks per bay and 50 courses per storey tile exactly.
BRICK_ACROSS, BRICK_COURSES = 14, 50


def paint_brick(cv, oy, base, mortar, rng, x0=0, x1=TEX_W, y0=0, y1=BAND_H, var=10):
    """Running bond: one-texel mortar joints, a tone per brick (a few darker clinkers), a lit top
    edge and a shadowed bottom edge on each brick, and a faint grain."""
    sx, sy = cv.sx, cv.sy
    TW, TH = TEX_W * sx, BAND_H * sy
    X0, Y0, X1, Y1 = cv.span(x0, oy + y0, x1, oy + y1)
    if X1 <= X0:
        return
    top = oy * sy
    br, bg, bb = base
    mr, mg, mb = mortar
    bw = TW / BRICK_ACROSS
    tones = {}
    W, buf = cv.W, cv.buf
    for Y in range(Y0, Y1):
        r = Y - top
        c = r * BRICK_COURSES // TH
        last = (r + 1) * BRICK_COURSES // TH != c
        first = r == 0 or (r - 1) * BRICK_COURSES // TH != c
        lift = 5 if first else -6 if (r + 2) * BRICK_COURSES // TH != c and not last else 0
        off = (c % 2) * bw / 2 + (c % 7 == 3) * 1
        out = bytearray(3 * (X1 - X0))
        nb = Y * 2311
        i = 0
        for X in range(X0, X1):
            g = NOISE[(nb + X * 53) & 8191]
            if last:
                j = 3.5 * g
                out[i] = _c8(mr + j); out[i + 1] = _c8(mg + j); out[i + 2] = _c8(mb + j)
            else:
                xs = (X + off) % TW
                k = int(xs / bw)
                if int((xs + 2) / bw) != k:          # head joint, two texels
                    j = 3.5 * g
                    out[i] = _c8(mr + j); out[i + 1] = _c8(mg + j); out[i + 2] = _c8(mb + j)
                else:
                    key = (c, k % BRICK_ACROSS)
                    t = tones.get(key)
                    if t is None:
                        t = rng.uniform(-var, var) + var * 0.08
                        if rng.random() < 0.06:
                            t -= var * 1.4         # an over-fired, darker brick
                        tones[key] = t = (t, rng.uniform(-0.15, 0.15))
                    j = t[0] + lift + 2.5 * g
                    out[i] = _c8(br + j * (1 + t[1])); out[i + 1] = _c8(bg + j * 0.8); out[i + 2] = _c8(bb + j * (0.7 - t[1]))
            i += 3
        o = (Y * W + X0) * 3
        buf[o:o + len(out)] = out


def paint_stone(cv, oy, base, joint, rng, course=16, block=32, y0=0, y1=BAND_H, var=4):
    """Ashlar: courses `course` logical rows high, blocks `block` logical px long, half-bond, with
    fine joints, a tone per block, a lit arris along each block's top and a faint grain."""
    sx, sy = cv.sx, cv.sy
    X0, Y0, X1, Y1 = cv.span(0, oy + y0, TEX_W, oy + y1)
    top = oy * sy
    ch, bw = course * sy, block * sx
    TW = TEX_W * sx
    br, bg, bb = base
    jr, jg, jb = joint
    tones = {}
    W, buf = cv.W, cv.buf
    for Y in range(Y0, Y1):
        r = Y - top
        row, rr = divmod(r, ch)
        last = rr == ch - 1
        lift = 4 if rr == 0 else -3 if rr == ch - 2 else 0
        off = (row % 2) * (bw // 2)
        out = bytearray(3 * (X1 - X0))
        nb = Y * 3109
        i = 0
        for X in range(X0, X1):
            g = NOISE[(nb + X * 41) & 8191]
            xs = (X + off) % TW
            if last or xs % bw == bw - 1:
                j = var * 0.5 * g
                out[i] = _c8(jr + j); out[i + 1] = _c8(jg + j); out[i + 2] = _c8(jb + j)
            else:
                key = (row, xs // bw)
                t = tones.get(key)
                if t is None:
                    t = tones[key] = rng.uniform(-var, var) * 1.2
                j = t + lift + var * 0.6 * g
                if xs % bw == 0:
                    j += 2
                out[i] = _c8(br + j); out[i + 1] = _c8(bg + j); out[i + 2] = _c8(bb + j)
            i += 3
        o = (Y * W + X0) * 3
        buf[o:o + len(out)] = out


def paint_glass(cv, oy, x0, y0, x1, y1, top, bottom, rng, streak=True):
    """Glazing: a soft top-to-bottom gradient, a brighter band of reflected sky along the head and
    a soft diagonal sheen."""
    h = max(1e-6, y1 - y0)

    def px(x, y):
        t = (y - oy - y0) / h
        c = mix(top, bottom, t)
        lift = 9 * max(0.0, 1 - t / 0.22) ** 2
        if streak:
            s = ((x - x0) + (y - oy - y0) * 0.7) % 46
            d = abs(s - 5.0)
            if d < 6:
                lift += 15 * (1 - d / 6) ** 1.5
        return (c[0] + lift, c[1] + lift * 1.05, c[2] + lift * 1.1)
    cv.fill(x0, oy + y0, x1, oy + y1, px)


# Where the windows are in each band (logical pixel rects inside one 128 x 64 cell), so lit-window
# quads at Dusk/Night land exactly on painted windows.
WINDOWS = {}


def register_window(oy, x0, y0, x1, y1):
    WINDOWS.setdefault(oy // BAND_H, []).append((x0, y0, x1, y1))


def paint_sill(cv, oy, x0, x1, y, col, rng, h=3.0):
    """A projecting sill: lit top, front face, dark drip edge and a soft shadow cast below."""
    cv.rect(x0, oy + y, x1, oy + y + h, col, rng, 2)
    cv.rect(x0, oy + y, x1, oy + y + 0.5, scale(col, 1.08))
    cv.shade(x0, oy + y + h - 0.25, x1, oy + y + h, 0.72)
    cv.shade_v(x0 + 0.5, oy + y + h, x1 - 0.5, oy + y + h + 1.75, 0.7, 1.0)


def paint_lintel(cv, oy, x0, x1, y0, y1, col, rng, joints=0, keystone=False):
    """A stone lintel or flat arch over an opening, optionally cut into voussoirs."""
    cv.rect(x0, oy + y0, x1, oy + y1, col, rng, 2)
    cv.rect(x0, oy + y0, x1, oy + y0 + 0.25, scale(col, 1.06))
    cv.shade(x0, oy + y1 - 0.25, x1, oy + y1, 0.8)
    for k in range(1, joints):
        jx = x0 + (x1 - x0) * k / joints
        cv.shade(jx - 0.25, oy + y0, jx + 0.25, oy + y1, 0.82)
    if keystone:
        cx = (x0 + x1) / 2
        cv.rect(cx - 2.5, oy + y0 - 0.5, cx + 2.5, oy + y1 + 0.5, scale(col, 1.05), rng, 2)
        cv.shade(cx + 2.25, oy + y0 - 0.5, cx + 2.5, oy + y1 + 0.5, 0.8)
        cv.shade(cx - 2.5, oy + y1 + 0.25, cx + 2.5, oy + y1 + 0.5, 0.75)


def paint_reveal(cv, oy, x0, y0, x1, y1, depth=1.0):
    """The shadow an opening's head and one jamb cast on whatever sits inside it, so the window
    reads as set into the wall. depth scales the shadow (1 = a brick reveal of ~10 cm)."""
    cv.shade_v(x0, oy + y0, x1, oy + y0 + 3.0 * depth, 0.5, 0.95)
    cv.shade_h(x0, oy + y0, x0 + 2.5 * depth, oy + y1, 0.62, 0.97)


def paint_window(cv, oy, x0, y0, x1, y1, frame, top, bottom, rng, fw=2, cols=1, rows=1, lit=True,
                 sill=None, lintel=None, depth=1.0):
    """A framed window: frame with a bevel, glass, sash bars or mullions (`cols` vertical, `rows`
    horizontal), and the reveal's shadow along the head and the left jamb. `sill` and `lintel`
    are optional stone colours drawn round the opening."""
    if lit:
        register_window(oy, x0 + fw, y0 + fw, x1 - fw, y1 - fw)
    if lintel is not None:
        paint_lintel(cv, oy, x0 - 2, x1 + 2, y0 - 4, y0, lintel, rng)
    cv.rect(x0, oy + y0, x1, oy + y1, frame)
    dark = scale(frame, 0.72)
    light = scale(frame, 1.12)
    cv.rect(x0, oy + y0, x1, oy + y0 + 0.25, light)               # lit top of the frame
    cv.rect(x0, oy + y1 - 0.5, x1, oy + y1, scale(frame, 0.85))     # the bottom rail's lower edge
    paint_glass(cv, oy, x0 + fw, y0 + fw, x1 - fw, y1 - fw, top, bottom, rng)
    cv.rect(x0 + fw - 0.5, oy + y0 + fw, x0 + fw, oy + y1 - fw, dark)  # rebate shadow on the glass side
    cv.rect(x0 + fw, oy + y0 + fw - 0.25, x1 - fw, oy + y0 + fw, dark)
    for k in range(1, cols + 1):
        mx = x0 + (x1 - x0) * k // (cols + 1)
        cv.rect(mx - 1, oy + y0, mx + 1, oy + y1, frame)
        cv.rect(mx - 1, oy + y0 + fw, mx - 0.5, oy + y1 - fw, light)
        cv.rect(mx + 0.5, oy + y0 + fw, mx + 1, oy + y1 - fw, dark)
    for k in range(1, rows + 1):
        my = y0 + (y1 - y0) * k // (rows + 1)
        cv.rect(x0, oy + my - 0.75, x1, oy + my + 0.75, frame)
        cv.rect(x0 + fw, oy + my - 0.75, x1 - fw, oy + my - 0.5, light)
        cv.rect(x0 + fw, oy + my + 0.5, x1 - fw, oy + my + 0.75, dark)
    paint_reveal(cv, oy, x0, y0, x1, y1, depth)
    cv.shade(x0 - 0.5, oy + y0 - 0.25, x1 + 0.5, oy + y0, 0.85)     # the joint round the frame
    cv.shade(x0 - 0.5, oy + y0, x0, oy + y1, 0.85)
    if sill is not None:
        paint_sill(cv, oy, x0 - 2, x1 + 2, y1, sill, rng)


def paint_door(cv, oy, x0, y0, x1, y1, col, rng, leaves=2, panels=2, glazed=False, glass=((70, 80, 92), (40, 46, 56))):
    """Panelled door leaves: stiles and rails in `col`, sunk panels with a shadowed top and left
    edge and a lit bottom edge, a meeting line between leaves and a small handle; the top panel can
    be glazed."""
    cv.rect(x0, oy + y0, x1, oy + y1, col, rng, 2)
    lw = (x1 - x0) / leaves
    for L in range(leaves):
        lx0 = x0 + L * lw
        lx1 = lx0 + lw
        sw = max(1.0, lw * 0.16)
        rh = (y1 - y0 - 2) / panels
        for p in range(panels):
            py0 = y0 + 1.5 + p * rh
            py1 = py0 + rh - 1.5
            if glazed and p == 0:
                paint_glass(cv, oy, lx0 + sw, py0, lx1 - sw, py1, glass[0], glass[1], rng, streak=False)
            else:
                cv.rect(lx0 + sw, oy + py0, lx1 - sw, oy + py1, scale(col, 0.9), rng, 2)
            cv.shade(lx0 + sw, oy + py0, lx1 - sw, oy + py0 + 0.5, 0.7)
            cv.shade(lx0 + sw, oy + py0, lx0 + sw + 0.5, oy + py1, 0.75)
            cv.rect(lx0 + sw, oy + py1 - 0.25, lx1 - sw, oy + py1, scale(col, 1.15))
        if L:
            cv.shade(lx0 - 0.25, oy + y0, lx0 + 0.25, oy + y1, 0.6)
        hx = lx1 - sw * 0.6 if L == 0 else lx0 + sw * 0.6
        cv.rect(hx - 0.5, oy + (y0 + y1) / 2 - 0.5, hx + 0.5, oy + (y0 + y1) / 2 + 0.5, (196, 176, 120))
    paint_reveal(cv, oy, x0, y0, x1, y1, 0.8)


def pointed_halfwidth(y, top, spring, half):
    """Half-width of a pointed (gothic) arch at row y; the arch rises from `spring` up to `top`."""
    if y >= spring:
        return half
    t = (spring - y) / max(1, spring - top)
    return half * max(0.0, math.sqrt(max(0.0, 1 - t * t)) * (1 - 0.35 * t))


def paint_pointed(cv, oy, cx, top, spring, bottom, half, col, grad=None, shadow=0.0, bevel=0.0, rng=None, jit=0.0):
    """Fill a pointed arch (apex at `top`, straight sides below `spring`) at texel resolution, with
    an optional vertical gradient, a reveal shadow (`shadow` logical px) inside its head and left
    side, and a bevel that lights the left edge and darkens the right."""
    span = max(1e-6, bottom - top)

    def px(x, y):
        if y < top:
            return None
        hw = pointed_halfwidth(y, top, spring, half)
        dx = x - cx
        if abs(dx) >= hw:
            return None
        c = mix(grad[0], grad[1], (y - top) / span) if grad else col
        if jit:
            j = jit * NOISE[(int(x * 97) * 31 + int(y * 61) * 17) & 8191]
            c = add(c, j)
        if shadow:
            f = 1.0
            e = dx + hw
            if e < shadow * 1.2:
                f *= 0.62 + 0.38 * e / (shadow * 1.2)
            up = y - shadow * 1.5
            if up < top or pointed_halfwidth(up, top, spring, half) <= abs(dx):
                f *= 0.6
            c = scale(c, f)
        if bevel:
            if dx + hw < bevel:
                c = scale(c, 1.08)
            elif hw - dx < bevel:
                c = scale(c, 0.85)
        return c
    cv.fill(cx - half - 1, oy + top, cx + half + 1, oy + bottom, lambda x, y: px(x, y - oy))


def paint_lancet(cv, oy, cx, top, spring, bottom, half, stone, glass_top, glass_bot, rng, mullion=True, transoms=()):
    register_window(oy, int(cx - half * 0.8), spring, int(cx + half * 0.8), bottom)
    mould = (stone[0] * 0.8, stone[1] * 0.8, stone[2] * 0.8)
    paint_pointed(cv, oy, cx, top - 1, spring, bottom + 1, half + 1.5, mould, bevel=0.75)
    paint_pointed(cv, oy, cx, top, spring, bottom, half, None, grad=(glass_top, glass_bot), shadow=1.5)
    if mullion:
        cv.rect(int(cx) - 0.75, oy + top + 4, int(cx) + 0.75, oy + bottom, stone)
        cv.rect(int(cx) + 0.5, oy + top + 4, int(cx) + 0.75, oy + bottom, scale(stone, 0.85))
    for ty in transoms:
        hw = int(pointed_halfwidth(ty, top, spring, half))
        cv.rect(int(cx) - hw, oy + ty, int(cx) + hw, oy + ty + 1.25, stone)
        cv.shade(int(cx) - hw, oy + ty + 1.25, int(cx) + hw, oy + ty + 2, 0.75)
    paint_sill(cv, oy, int(cx - half - 3), int(cx + half + 3), bottom, (stone[0] * 1.04, stone[1] * 1.04, stone[2] * 1.04), rng)


def paint_round_arch(cv, oy, cx, spring, bottom, r, col, grad=None, shadow=0.0, joints=0, ring=0.0, ring_col=None, ky=1.0, clip=None):
    """A round-headed opening (semicircle of radius r springing at row `spring`, sides down to
    `bottom`). With `ring` > 0, an arched stone surround of that width is drawn round it, cut into
    `joints` voussoirs. ky stretches rows (2 makes a true semicircle on a typical band, where a
    logical row is twice as tall as a column wide). Nothing is drawn above row `clip`."""
    def inside(x, y, rad):
        dx = x - cx
        if clip is not None and y < clip:
            return False
        if y >= spring:
            return abs(dx) < rad
        dy = (spring - y) * ky
        return dx * dx + dy * dy < rad * rad
    if ring:
        rc = ring_col or col

        def surround(x, y):
            y -= oy
            if not inside(x, y, r + ring) or inside(x, y, r):
                return None
            c = rc
            if joints and y < spring:
                a = math.atan2((spring - y) * ky, x - cx)
                k = a / math.pi * joints
                if abs(k - round(k)) * (r + ring) * math.pi / joints < 0.35:
                    c = scale(c, 0.8)
            if y >= spring and abs(x - cx) > r + ring - 0.5:
                c = scale(c, 0.85)
            return c
        cv.fill(cx - r - ring, oy + spring - (r + ring) / ky, cx + r + ring, oy + bottom, surround)
    span = max(1e-6, bottom - (spring - r / ky))

    def opening(x, y):
        y -= oy
        if not inside(x, y, r):
            return None
        c = mix(grad[0], grad[1], (y - spring + r / ky) / span) if grad else col
        if shadow:
            f = 1.0
            e = x - (cx - r)
            if y >= spring and e < shadow * 1.2:
                f *= 0.62 + 0.38 * e / (shadow * 1.2)
            if not inside(x, y - shadow * 1.5, r):
                f *= 0.6
            c = scale(c, f)
        return c
    cv.fill(cx - r, oy + spring - r / ky, cx + r, oy + bottom, opening)


def make_atlas():
    rng = random.Random(11)
    cv = Canvas(TEX_W, BAND_H * NBANDS)
    glass_t, glass_b = (66, 80, 96), (34, 42, 54)
    stone = (206, 197, 178)

    # 0 red-brown brick, two-over-two sash window under a flat stone lintel cut into voussoirs,
    # a projecting stone sill, a darker brick course at the floor line
    oy = B_BRICK * BAND_H
    paint_brick(cv, oy, (142, 72, 55), (168, 150, 136), rng)
    paint_brick(cv, oy, (128, 66, 52), (150, 136, 124), rng, y0=61, y1=64, var=6)
    paint_lintel(cv, oy, 33, 95, 8, 13, stone, rng, joints=7, keystone=True)
    paint_window(cv, oy, 38, 13, 90, 52, (226, 222, 212), glass_t, glass_b, rng, fw=3, cols=1, rows=1)
    paint_sill(cv, oy, 34, 94, 52, stone, rng, h=4)

    # 1 brick ground floor: darker brick over a granite base course, a larger three-light window
    oy = B_BRICK_GROUND * BAND_H
    paint_brick(cv, oy, (124, 62, 49), (150, 136, 124), rng)
    paint_lintel(cv, oy, 30, 98, 6, 11, stone, rng, joints=8, keystone=True)
    paint_window(cv, oy, 34, 11, 94, 49, (222, 218, 208), glass_t, glass_b, rng, fw=3, cols=2, rows=0)
    paint_sill(cv, oy, 32, 96, 49, stone, rng, h=2.5)
    paint_stone(cv, oy, (118, 114, 108), (96, 92, 88), rng, course=6, block=36, y0=52, y1=64, var=5)
    cv.rect(0, oy + 52, TEX_W, oy + 54, (140, 136, 130), rng, 2)
    cv.rect(0, oy + 52, TEX_W, oy + 52.5, (152, 148, 142))
    cv.shade(0, oy + 53.75, TEX_W, oy + 54, 0.75)

    # 2 brownstone: chocolate sandstone ashlar, a tall one-over-one sash, a carved lintel with a
    # moulded underside, a projecting sill
    oy = B_BROWNSTONE * BAND_H
    paint_stone(cv, oy, (116, 82, 66), (98, 68, 55), rng, course=16, block=40, var=5)
    paint_lintel(cv, oy, 40, 88, 2, 8, (136, 100, 82), rng)
    cv.rect(41, oy + 7, 87, oy + 7.5, (150, 112, 92))           # a bead along the lintel's foot
    cv.rect(40, oy + 8, 88, oy + 9, (80, 56, 46))
    paint_window(cv, oy, 45, 9, 83, 54, (58, 50, 44), glass_t, glass_b, rng, fw=3, cols=0, rows=1)
    paint_sill(cv, oy, 42, 86, 54, (134, 98, 80), rng, h=4)

    # 3 limestone (collegiate gothic): ashlar with a pointed two-light window
    oy = B_LIME * BAND_H
    paint_stone(cv, oy, stone, (184, 175, 156), rng, course=16, block=32)
    paint_lancet(cv, oy, 64, 8, 22, 54, 17, stone, (60, 70, 84), (38, 45, 56), rng, transoms=(36,))
    cv.rect(0, oy + 61, TEX_W, oy + 64, (190, 181, 162))
    cv.rect(0, oy + 61, TEX_W, oy + 61.25, (214, 205, 186))

    # 4 limestone ground: rusticated base (deep V joints) with a round-arched window in a
    # voussoir surround
    oy = B_LIME_GROUND * BAND_H
    paint_stone(cv, oy, (196, 187, 168), (150, 141, 124), rng, course=8, block=40)
    for k in range(8):                                    # rustication: shadow under each joint
        cv.shade(0, oy + k * 8, TEX_W, oy + k * 8 + 0.5, 0.86)
    paint_round_arch(cv, oy, 64, 32, 56, 20, None, grad=((62, 72, 86), (36, 43, 54)), shadow=1.5,
                     ring=2.5, ring_col=(176, 168, 150), joints=9)
    cv.rect(63.25, oy + 14, 64.75, oy + 56, (176, 168, 150))
    cv.rect(64.25, oy + 14, 64.75, oy + 56, (150, 143, 128))
    cv.rect(44, oy + 34, 84, oy + 35, (176, 168, 150))           # transom at the springing
    cv.shade(44, oy + 35, 84, oy + 35.5, 0.75)
    paint_stone(cv, oy, (150, 144, 132), (124, 118, 108), rng, course=8, block=48, y0=56, y1=64, var=3)
    cv.rect(0, oy + 56, TEX_W, oy + 56.5, (172, 166, 154))

    # 5 glass curtain wall: two lites per bay, aluminium mullions with a lit edge, opaque spandrel
    oy = B_GLASS * BAND_H
    mull = (68, 74, 82)
    paint_glass(cv, oy, 0, 0, TEX_W, 49, (104, 130, 148), (70, 92, 112), rng)
    cv.rect(0, oy + 49, TEX_W, oy + 64, (112, 124, 136), rng, 2)
    cv.rect(0, oy + 49, TEX_W, oy + 49.5, (132, 144, 156))
    cv.rect(0, oy + 47, TEX_W, oy + 50, mull)
    cv.rect(0, oy + 47, TEX_W, oy + 47.25, (100, 108, 118))
    for x0 in (0, 63):
        cv.rect(x0, oy, x0 + 3, oy + 64, mull)
        cv.rect(x0, oy, x0 + 0.5, oy + 64, (96, 104, 114))
        cv.shade(x0 + 3, oy, x0 + 4, oy + 47, 0.9)
    cv.rect(0, oy + 62, TEX_W, oy + 64, (82, 88, 96))

    # 6 glass lobby: tall glazing in front of a warm-lit interior (a ceiling line, soft pools of
    # light), dark mullions and a transom
    oy = B_LOBBY * BAND_H

    def lobby(x, y):
        y -= oy
        t = (y - 6) / 58
        c = mix((112, 112, 108), (172, 150, 116), t)
        if 10 < y < 11.5:
            c = scale(c, 0.85)                             # the ceiling line behind the glass
        s = (x + y * 0.5) % 52
        d = abs(s - 6)
        if d < 8:
            c = mix(c, (150, 164, 176), 0.45 * (1 - d / 8))
        return c
    cv.fill(0, oy + 6, TEX_W, oy + 64, lobby)
    mull = (50, 52, 56)
    cv.rect(0, oy, TEX_W, oy + 6, mull)
    cv.rect(0, oy + 5.5, TEX_W, oy + 6, (70, 72, 78))
    cv.shade(0, oy + 6, TEX_W, oy + 8, 0.82)
    for x0 in (0, 42, 85):
        cv.rect(x0, oy, x0 + 3, oy + 64, mull)
        cv.rect(x0, oy, x0 + 0.5, oy + 64, (74, 76, 82))
    cv.rect(0, oy + 30, TEX_W, oy + 32, (60, 62, 66))
    cv.rect(0, oy + 30, TEX_W, oy + 30.25, (84, 86, 92))

    # 7 board-formed concrete: piers, a deep-set window under a dark head, a cast sill
    oy = B_CONCRETE * BAND_H

    def boards(x, y):
        y -= oy
        b = int(y / 2.75)                                  # ~15 cm form boards
        j = NOISE[(b * 131 + 7) & 8191] * 4 + NOISE[(int(x * 2) * 29 + int(y * 4) * 7) & 8191] * 2.5
        if y - b * 2.75 < 0.25:
            j -= 7                                         # the joint between two boards
        return (172 + j, 166 + j, 156 + j)
    cv.fill(0, oy, TEX_W, oy + 64, boards)
    cv.tint(0, oy, 18, oy + 64, (190, 184, 174), 0.85)
    cv.tint(110, oy, 128, oy + 64, (190, 184, 174), 0.85)
    cv.rect(18, oy, 21, oy + 64, (136, 130, 122))
    cv.shade_h(21, oy, 22, oy + 64, 0.8, 1.0)
    cv.rect(22, oy + 8, 106, oy + 15, (54, 56, 60))
    paint_glass(cv, oy, 22, 15, 106, 46, (60, 70, 84), (36, 44, 54), rng)
    cv.rect(63, oy + 15, 65, oy + 46, (90, 92, 96))
    cv.rect(63, oy + 15, 63.5, oy + 46, (110, 112, 116))
    paint_reveal(cv, oy, 22, 15, 106, 46, 1.4)
    paint_sill(cv, oy, 20, 108, 46, (200, 194, 184), rng, h=4)

    # 8 modernist band (Mugar, GSU): concrete fascia, ribbon window, dark-brick spandrel
    oy = B_MODERN * BAND_H
    cv.rect(0, oy, TEX_W, oy + 11, (186, 180, 170), rng, 3)
    cv.rect(0, oy, TEX_W, oy + 0.5, (198, 192, 182))
    cv.rect(0, oy + 11, TEX_W, oy + 13, (120, 116, 110))
    paint_glass(cv, oy, 0, 13, TEX_W, 44, (58, 68, 82), (32, 40, 50), rng)
    cv.shade_v(0, oy + 13, TEX_W, oy + 16, 0.6, 0.95)
    for x0 in (0, 32, 64, 96):
        cv.rect(x0, oy + 13, x0 + 2, oy + 44, (112, 112, 114))
        cv.rect(x0, oy + 13, x0 + 0.5, oy + 44, (136, 136, 138))
    cv.rect(0, oy + 44, TEX_W, oy + 47, (176, 170, 160))
    cv.rect(0, oy + 44, TEX_W, oy + 44.5, (194, 188, 178))
    paint_brick(cv, oy, (102, 68, 56), (124, 104, 92), rng, y0=47, y1=64, var=6)
    cv.shade_v(0, oy + 47, TEX_W, oy + 48.5, 0.75, 1.0)

    # 9 storefront: a blank recessed sign panel (no lettering), display glass with a lit interior,
    # slim dark mullions, a kick plate
    oy = B_SHOP * BAND_H
    cv.rect(0, oy, TEX_W, oy + 12, (60, 56, 54), rng, 2)
    cv.rect(4, oy + 2, 60, oy + 8.5, (52, 49, 47))
    cv.rect(68, oy + 2, 124, oy + 8.5, (52, 49, 47))
    cv.shade(4, oy + 2, 60, oy + 2.5, 0.7)
    cv.shade(68, oy + 2, 124, oy + 2.5, 0.7)
    cv.rect(0, oy + 10, TEX_W, oy + 12, (92, 88, 84))

    def shop(x, y):
        y -= oy
        t = (y - 12) / 46
        c = mix((132, 140, 146), (190, 160, 116), t)
        d = abs((x + y * 0.6) % 60 - 5)
        if d < 7:
            c = mix(c, (176, 186, 194), 0.5 * (1 - d / 7))
        return c
    cv.fill(0, oy + 12, TEX_W, oy + 58, shop)
    cv.shade_v(0, oy + 12, TEX_W, oy + 15, 0.65, 1.0)
    for x0 in (0, 64):
        cv.rect(x0, oy + 12, x0 + 3, oy + 64, (44, 44, 46))
        cv.rect(x0, oy + 12, x0 + 0.5, oy + 64, (70, 70, 74))
    cv.rect(0, oy + 58, TEX_W, oy + 64, (74, 70, 66))
    cv.rect(0, oy + 58, TEX_W, oy + 58.5, (96, 92, 88))

    # 10 painted clapboard (boathouses): lapped siding with a shadow under each lap, a trimmed
    # window, louvred shutters
    oy = B_WOOD * BAND_H

    def clap(x, y):
        y -= oy
        r = y % 5
        f = 0.84 + 0.16 * min(1.0, r / 1.0)                # shadow under the lap above
        j = NOISE[(int(x * 2) * 13 + int(y * 4) * 101) & 8191] * 1.5
        return ((198 + j) * f, (188 + j) * f, (164 + j) * f)
    cv.fill(0, oy, TEX_W, oy + 64, clap)
    paint_window(cv, oy, 46, 14, 82, 50, (234, 232, 224), glass_t, glass_b, rng, fw=3, cols=1, rows=1,
                 sill=(234, 232, 224))
    cv.rect(44, oy + 11, 84, oy + 14, (234, 232, 224))
    for sx0 in (37, 83):
        cv.rect(sx0, oy + 14, sx0 + 8, oy + 50, (54, 78, 62), rng, 2)
        for y in range(16, 49, 2):
            cv.rect(sx0 + 1, oy + y, sx0 + 7, oy + y + 0.5, (40, 60, 48))
        cv.shade(sx0 + 7.5, oy + 14, sx0 + 8, oy + 50, 0.7)

    # 11 ribbed metal panel with a ribbon window
    oy = B_METAL * BAND_H

    def ribs(x, y):
        m = (x % 8) / 8
        f = 0.80 if m < 0.25 else 1.12 if m < 0.32 else 0.98 - 0.08 * (m - 0.32)
        return (160 * f, 166 * f, 172 * f)
    cv.fill(0, oy, TEX_W, oy + 64, ribs)
    paint_glass(cv, oy, 0, 20, TEX_W, 33, (64, 76, 90), (42, 50, 62), rng)
    cv.rect(0, oy + 19, TEX_W, oy + 20, (110, 116, 122))
    cv.rect(0, oy + 33, TEX_W, oy + 34, (180, 186, 192))
    cv.shade_v(0, oy + 20, TEX_W, oy + 22, 0.7, 1.0)

    # 12 buff brick (mid-century): aluminium window, concrete sill
    oy = B_BUFF * BAND_H
    paint_brick(cv, oy, (182, 146, 110), (198, 186, 170), rng, var=7)
    paint_window(cv, oy, 36, 12, 92, 51, (84, 86, 90), glass_t, glass_b, rng, fw=2, cols=1, rows=0)
    paint_sill(cv, oy, 34, 94, 51, (196, 190, 180), rng)

    # 13 concrete ground floor: piers round a recessed glazed base
    oy = B_CONCRETE_GROUND * BAND_H
    cv.rect(0, oy, TEX_W, oy + 64, (74, 74, 76))
    paint_glass(cv, oy, 18, 8, 110, 64, (96, 104, 110), (128, 118, 100), rng)
    cv.rect(0, oy, 18, oy + 64, (184, 178, 168), rng, 3)
    cv.rect(110, oy, 128, oy + 64, (184, 178, 168), rng, 3)
    cv.rect(18, oy, 110, oy + 8, (52, 52, 54))
    cv.rect(62, oy + 8, 65, oy + 64, (60, 62, 66))
    cv.rect(62, oy + 8, 62.5, oy + 64, (84, 86, 90))
    paint_reveal(cv, oy, 18, 8, 110, 64, 1.6)
    cv.shade_h(110, oy, 111.5, oy + 64, 0.8, 1.0)

    # 14 CDS: white slab edge, pale blue-green glass, frit line, light mullions
    oy = B_CDS * BAND_H
    paint_glass(cv, oy, 0, 6, TEX_W, 64, (126, 158, 170), (88, 116, 132), rng)
    cv.rect(0, oy, TEX_W, oy + 6, (236, 238, 236))
    cv.shade(0, oy + 5.75, TEX_W, oy + 6, 0.85)
    cv.shade_v(0, oy + 6, TEX_W, oy + 7.5, 0.8, 1.0)
    cv.rect(0, oy + 33, TEX_W, oy + 36, (214, 220, 222))
    for x0 in (0, 32, 64, 96):
        cv.rect(x0, oy + 6, x0 + 2, oy + 64, (204, 208, 212))
        cv.rect(x0 + 1.5, oy + 6, x0 + 2, oy + 64, (176, 180, 184))

    # 15 tall gothic lancet (chapel nave, towers): one window spanning the band
    oy = B_LANCET * BAND_H
    paint_stone(cv, oy, stone, (184, 175, 156), rng, course=8, block=24)
    paint_lancet(cv, oy, 64, 3, 20, 58, 15, stone, (66, 72, 92), (40, 44, 60), rng, transoms=(30, 44))
    paint_specific_bands(cv, rng)
    # Per-landmark bands. Each uses its own random stream so painting one never changes another.
    paint_cds_bands(cv, random.Random("cds-bands"))
    paint_chapel_bands(cv, random.Random("chapel-bands"))
    paint_warren_bands(cv, random.Random("warren-bands"))
    paint_cas_bands(cv, random.Random("cas-bands"))
    paint_gsu_bands(cv, random.Random("gsu-bands"))
    paint_west_bands(cv, random.Random("west-bands"))
    paint_ordinary_bands(cv, random.Random("ordinary-bands"))
    return cv


# ---- CDS: reserved atlas bands B_CDS_1..4 ----------------------------------------------------
def paint_cds_bands(cv, rng):
    """Four CDS storeys. Colours from the survey row (russet #9A5A3C cladding, blue-grey #6E7A80
    trim) and the June 2025 photo notes. One band = one storey of one 7.01 m structural bay."""
    trim = (110, 122, 128)

    # B_CDS_1: typical tower storey. One shading system over the whole tower: rust-coloured
    # diagonal louvres (painted aluminium, ~#9C4A2E) in front of the glass, so each block reads as
    # one rust-and-glass box with a diagonal grain; the slab edge is a thin, quiet line. The
    # louvres repeat every 16 px both ways, so they run on unbroken across bays and storeys.
    oy = B_CDS_1 * BAND_H
    rust, rust_lt, rust_dk = (178, 84, 46), (204, 112, 68), (118, 52, 32)
    paint_glass(cv, oy, 0, 2, TEX_W, 64, (120, 140, 152), (84, 100, 112), rng)

    def louvre(x, y):
        d = (x + (y - oy)) % 16
        if d >= 8:
            if d < 9.5:
                c = cv.texel(int(x * cv.sx), int(y * cv.sy))
                return scale(c, 0.7)                     # the blade's shadow on the glass
            return None
        c = rust_lt if d < 1 else rust_dk if d >= 7 else mix(rust, rust_lt, 0.25 * (1 - (d - 1) / 6))
        return add(c, 2.5 * NOISE[(int(x * 2) * 17 + int(y * 4) * 5) & 8191])
    cv.fill(0, oy + 2, TEX_W, oy + 64, louvre)
    cv.rect(0, oy, TEX_W, oy + 2, (112, 104, 98))
    cv.shade(0, oy + 2, TEX_W, oy + 3, 0.8)
    register_window(oy, 0, 3, TEX_W, 62)

    # B_CDS_2: mechanical plant inside the crown frame: dense rust louvres over a dark plenum
    oy = B_CDS_2 * BAND_H
    cv.rect(0, oy, TEX_W, oy + 64, (52, 42, 38))

    def plant(x, y):
        d = (x + (y - oy)) % 8
        if d >= 5:
            return None
        return rust_dk if d >= 4 else rust_lt if d < 0.75 else rust
    cv.fill(0, oy + 3, TEX_W, oy + 64, plant)
    cv.rect(0, oy, TEX_W, oy + 3, trim, rng, 2)
    cv.shade(0, oy + 2.75, TEX_W, oy + 3, 0.75)

    # B_CDS_3: podium storey: open curtain wall, slim blue-grey mullions, thin slab edge
    oy = B_CDS_3 * BAND_H
    paint_glass(cv, oy, 0, 4, TEX_W, 64, (142, 166, 178), (92, 112, 124), rng)
    cv.rect(0, oy, TEX_W, oy + 4, trim, rng, 2)
    for x0 in (0, 32, 64, 96):
        cv.rect(x0, oy + 4, x0 + 2, oy + 64, trim)
        cv.rect(x0, oy + 4, x0 + 0.5, oy + 64, (134, 146, 152))
    cv.rect(0, oy + 50, TEX_W, oy + 52, trim)
    cv.rect(0, oy + 50, TEX_W, oy + 50.25, (134, 146, 152))
    cv.shade(0, oy + 4, TEX_W, oy + 6, 0.7)
    register_window(oy, 2, 6, TEX_W, 50)

    # B_CDS_4: tall glazed ground floor: lobby glass, mullions, dark base, warm interior below
    oy = B_CDS_4 * BAND_H
    paint_glass(cv, oy, 0, 6, TEX_W, 60, (112, 134, 146), (84, 82, 76), rng)
    cv.rect(0, oy, TEX_W, oy + 6, trim, rng, 2)
    for x0 in (0, 21, 42, 64, 85, 106):
        cv.rect(x0, oy + 6, x0 + 2, oy + 60, trim)
        cv.rect(x0, oy + 6, x0 + 0.5, oy + 60, (134, 146, 152))
    cv.rect(0, oy + 22, TEX_W, oy + 23, trim)
    cv.rect(0, oy + 60, TEX_W, oy + 64, (66, 70, 74))
    cv.shade(0, oy + 6, TEX_W, oy + 9, 0.6)
    register_window(oy, 2, 23, TEX_W, 60)


# ---- Marsh Chapel, the arcades and the School of Theology: bands B_CHAPEL_1..4 ---------------
def paint_chapel_bands(cv, rng):
    """1: one nave bay (4.6 m x 11 m) with a tall two-light lancet. 2: the back of the great
    front arch (7.6 m x 16.2 m): a five-light traceried window over one doorway with gold doors.
    3: the carved band across the front (a run of quatrefoils). 4: the back of the river-side
    arch (6 m x 14.5 m): rose window, three small lancets and a door."""
    stone, joint = (207, 198, 178), (188, 179, 160)
    shade = (184, 175, 156)       # limestone in the shadow of a deep arch
    glass_t, glass_b = (74, 76, 98), (44, 46, 64)
    gold, gold_d = (204, 164, 72), (160, 122, 48)

    def inside(cx, top, spring, half, x, y):
        return y >= top and abs(x - cx) < pointed_halfwidth(y, top, spring, half)

    def leaded(c, x, y):
        """Stained-glass quarries: a faint lead grid and a tone per quarry."""
        qx, qy = int(x / 2.5), int(y / 1.25)
        if x % 2.5 < 0.4 or y % 1.25 < 0.25:
            return scale(c, 0.72)
        t = NOISE[(qx * 131 + qy * 37) & 8191]
        return (c[0] + 6 * t, c[1] + 4 * t * ((qx + qy) % 2), c[2] + 8 * t)

    # 1 clerestory bay (4.7 m x 5.8 m): one tall two-light traceried pointed window
    oy = B_CHAPEL_1 * BAND_H
    paint_stone(cv, oy, stone, joint, rng, course=8, block=24)
    paint_lancet(cv, oy, 64, 4, 24, 58, 21, stone, glass_t, glass_b, rng, mullion=True, transoms=(40,))
    cv.fill(43, oy + 4, 85, oy + 58, lambda x, y: (leaded(cv.texel(int(x * cv.sx), int(y * cv.sy)), x, y - oy)
                                                 if inside(64, 4, 24, 21, x, y - oy) and abs(x - 64) > 0.75 else None))

    def circle(x, y):
        r = math.hypot((x - 64) / 9.5, (y - oy - 15) / 4.2)
        if 0.72 < r < 1.0:
            return stone if r < 0.9 else scale(stone, 0.86)
        return None
    cv.fill(44, oy + 8, 85, oy + 22, circle)

    # 2 the great arch: window rows 4..39, door rows 44..64 (row = (16.2 - h) * 3.95)
    oy = B_CHAPEL_2 * BAND_H
    paint_stone(cv, oy, shade, (168, 160, 142), rng, course=6, block=40)
    wt, ws, wb, wh = 4, 19, 39, 50          # window top, springing, bottom rows; half width (px)
    paint_pointed(cv, oy, 64, wt - 1, ws, wb + 2, wh + 3, (150, 142, 124), bevel=1.0)
    paint_pointed(cv, oy, 64, wt, ws, wb, wh, None, grad=(glass_t, glass_b), shadow=1.5)
    cv.fill(64 - wh, oy + wt, 64 + wh, oy + wb, lambda x, y: (leaded(cv.texel(int(x * cv.sx), int(y * cv.sy)), x, y - oy)
                                                              if inside(64, wt, ws, wh, x, y - oy) else None))
    for k in range(1, 5):                   # four mullions: five lights
        mx = 64 - wh + 2 * wh * k // 5
        cv.rect(mx - 1, oy + ws - 2, mx + 2, oy + wb, shade)
        cv.rect(mx + 1.5, oy + ws - 2, mx + 2, oy + wb, scale(shade, 0.82))
    cv.rect(64 - wh, oy + 28, 64 + wh, oy + 30, shade)          # transom
    cv.shade(64 - wh, oy + 29.75, 64 + wh, oy + 30, 0.8)

    def tracery(x, y):                      # in the head: a big circle and two lobes
        yy = y - oy
        if not inside(64, wt, ws, wh, x, yy):
            return None
        dx, dy = (x - 64) / 17.0, (yy - 11.5) / 4.6
        r = math.hypot(dx, dy)
        if 0.78 < r < 1.0 or abs(dx) < 0.06 and r < 1.0:
            return shade if r < 0.93 else scale(shade, 0.85)
        for sx in (-1, 1):
            r2 = math.hypot((x - 64 - sx * 31) / 10.0, (yy - 16.5) / 2.8)
            if 0.7 < r2 < 1.0:
                return shade
        return None
    cv.fill(64 - wh, oy + wt + 2, 64 + wh, oy + ws + 1, tracery)
    paint_sill(cv, oy, 64 - wh - 4, 64 + wh + 4, wb, (214, 206, 188), rng, h=2)
    # two pointed doorways side by side, split by a stone pier (rows 42..64 = h 5.6 m down to the
    # ground): each has a carved roundel in its tympanum over a pair of panelled gold doors
    tymp = (172, 163, 144)
    for dcx in (64 - 20, 64 + 20):
        paint_pointed(cv, oy, dcx, 42, 50, BAND_H, 17, (154, 145, 126), bevel=1.0)
        paint_pointed(cv, oy, dcx, 43, 50, 50, 15, tymp, shadow=1.0)

        def roundel(x, y, dcx=dcx):
            r = math.hypot((x - dcx) / 5.5, (y - oy - 46.5) / 2.4)
            return (140, 132, 114) if 0.6 < r < 1.0 else None
        cv.fill(dcx - 6, oy + 43, dcx + 6, oy + 50, roundel)
        cv.rect(dcx - 15, oy + 50, dcx + 15, oy + 51, (150, 141, 122))  # lintel
        cv.shade(dcx - 15, oy + 50.75, dcx + 15, oy + 51, 0.75)
        paint_door(cv, oy, dcx - 15, 51, dcx + 15, BAND_H, gold, rng, leaves=2, panels=2)
        cv.rect(dcx - 15, oy + 56, dcx + 15, oy + 56.5, gold_d)        # the original's rails
        cv.rect(dcx - 15, oy + 62, dcx + 15, oy + 62.5, gold_d)

    # 3 carved band: quatrefoils in a sunk panel
    oy = B_CHAPEL_3 * BAND_H
    trim = (186, 176, 154)
    cv.rect(0, oy, TEX_W, oy + BAND_H, trim, rng, 2)
    cv.rect(0, oy, TEX_W, oy + 6, (204, 195, 174))
    cv.rect(0, oy + 58, TEX_W, oy + 64, (204, 195, 174))
    cv.shade(0, oy + 6, TEX_W, oy + 7.5, 0.8)
    cv.rect(0, oy + 58, TEX_W, oy + 58.5, (216, 208, 188))

    def foil(x, y):
        yy = y - oy
        cx = (int(x // 16)) * 16 + 8
        dx, dy = (x - cx) / 7.0, (yy - 32) / 24.0
        lobes = min(math.hypot(dx - 0.45, dy), math.hypot(dx + 0.45, dy), math.hypot(dx, dy - 0.45), math.hypot(dx, dy + 0.45))
        if lobes < 0.5:
            c = (138, 130, 110)
            if lobes > 0.42 and dy < 0:
                c = (118, 111, 94)                 # the carved edge in shadow at the top
            elif lobes > 0.42:
                c = (160, 151, 130)
            return c
        return None
    cv.fill(0, oy + 8, TEX_W, oy + 56, foil)

    # 4 the river front's arch: rose (centre row 14, ~2.3 m radius), three lancets, a door
    oy = B_CHAPEL_4 * BAND_H
    paint_stone(cv, oy, shade, (168, 160, 142), rng, course=6, block=40)
    rcx, rcy, rx, ry = 64, 14, 49, 10.2

    def rose(x, y):
        dx, dy = (x - rcx) / rx, (y - oy - rcy) / ry
        r = math.hypot(dx, dy)
        if r >= 1.08:
            return None
        if r >= 0.92:
            return (150, 142, 124) if r > 0.97 else (136, 128, 112)
        c = mix(glass_t, glass_b, (y - oy - 3) / 22)
        ang = math.atan2(dy, dx)
        if r < 0.2 or (0.2 < r < 0.27) or abs(math.sin(ang * 6)) < 0.12 or 0.62 < r < 0.68:
            return shade
        c = leaded(c, x, y - oy)
        if r > 0.85:
            c = scale(c, 0.75)
        return c
    cv.fill(10, oy + 2, 118, oy + 27, rose)
    for cx in (34, 64, 94):
        paint_lancet(cv, oy, cx, 28, 31, 40, 7, shade, glass_t, glass_b, rng, mullion=False)
    dt, ds, dh = 51, 54, 19
    paint_pointed(cv, oy, 64, dt - 1, ds, BAND_H, dh + 3, (150, 142, 124), bevel=1.0)
    paint_pointed(cv, oy, 64, dt, ds, BAND_H, dh, (84, 62, 44), shadow=1.0)
    cv.rect(63.75, oy + dt, 64.25, oy + BAND_H, (60, 44, 32))
    for px0 in (48, 66):                                  # boarded leaves: panels in the wood
        cv.rect(px0, oy + 56, px0 + 14, oy + 62, (76, 56, 40))
        cv.shade(px0, oy + 56, px0 + 14, oy + 56.5, 0.7)
        cv.rect(px0, oy + 61.75, px0 + 14, oy + 62, (100, 76, 56))


# ---- Warren Towers: bands B_WARREN_1..4 ------------------------------------------------------
# Warren's palette, from BU's rendering of the finished renovation (renderings flatter colours,
# so these are the intent rather than measured values).
WARREN_BRICK = (201, 180, 142)      # tower and podium brick, ~#C9B48E
WARREN_PIER = (220, 203, 168)       # long-face piers, pale cream ~#DCCBA8
WARREN_TERRA = (193, 102, 58)       # roof band, fins, window surrounds ~#C1663A
WARREN_CRIMSON = (179, 58, 58)      # entrance accents ~#B33A3A
WARREN_TRIM = (180, 173, 162)       # concrete trim ~#B4ADA2


def paint_warren_bands(cv, rng):
    """Warren Towers as finished: warm tan brick, pale cream piers (modelled), terracotta accents,
    light aluminium windows, dark glazing."""
    brick, mortar = WARREN_BRICK, (218, 206, 186)
    frame = (200, 200, 196)
    glass_t, glass_b = (74, 86, 100), (38, 46, 58)

    # 1 tower long-face bay (3.2 m x one 2.85 m storey) between the pale precast ribs (modelled):
    # a dark recessed strip, a wide window over a dark spandrel panel
    oy = B_WARREN_1 * BAND_H
    cv.rect(0, oy, TEX_W, oy + 64, (66, 64, 62), rng, 2)
    paint_window(cv, oy, 16, 4, 112, 46, frame, glass_t, glass_b, rng, fw=3, cols=1, rows=0)
    cv.rect(16, oy + 31, 112, oy + 32, frame)                      # the vent rail of the lower lights
    cv.rect(10, oy + 50, 118, oy + 62, (84, 80, 76), rng, 2)
    cv.rect(10, oy + 50, 118, oy + 50.25, (100, 96, 92))
    for x in (37.5, 64, 90.5):
        cv.shade(x - 0.25, oy + 50, x + 0.25, oy + 62, 0.8)        # panel joints
    cv.shade(10, oy + 46, 118, oy + 49, 0.7)
    cv.shade_v(10, oy + 62, 118, oy + 63, 0.8, 1.0)

    # 2 plain tan brick (end walls, podium, parapets, penthouses)
    oy = B_WARREN_2 * BAND_H
    paint_brick(cv, oy, brick, mortar, rng, var=6)

    # 3 tower end-wall bay: tan brick with a pair of windows
    oy = B_WARREN_3 * BAND_H
    paint_brick(cv, oy, brick, mortar, rng, var=6)
    paint_window(cv, oy, 28, 10, 62, 48, frame, glass_t, glass_b, rng, fw=3, cols=0, rows=0)
    paint_window(cv, oy, 66, 10, 100, 48, frame, glass_t, glass_b, rng, fw=3, cols=0, rows=0)
    for x0 in (28, 66):
        cv.rect(x0 + 3, oy + 33, x0 + 31, oy + 34, frame)
    paint_sill(cv, oy, 26, 102, 48, WARREN_TRIM, rng)

    # 4 storefront (3 m bay, 4.9 m storey): dark glazing in dark frames with a transom, a blank
    # dark fascia (no signs) and a low stone base
    oy = B_WARREN_4 * BAND_H
    dark = (48, 50, 54)
    cv.rect(0, oy, TEX_W, oy + 64, dark)
    cv.rect(0, oy, TEX_W, oy + 11, (60, 62, 66), rng, 1)
    cv.rect(0, oy + 10.5, TEX_W, oy + 11, (74, 76, 80))
    register_window(oy, 4, 14, 124, 57)
    paint_glass(cv, oy, 3, 14, 125, 57, (88, 100, 112), (44, 52, 62), rng)
    cv.shade_v(3, oy + 14, 125, oy + 16, 0.65, 1.0)
    cv.rect(0, oy + 23, TEX_W, oy + 25, dark)
    cv.rect(0, oy + 23, TEX_W, oy + 23.25, (70, 72, 76))
    cv.rect(62, oy + 14, 66, oy + 57, dark)
    cv.rect(62, oy + 14, 62.5, oy + 57, (70, 72, 76))
    cv.rect(0, oy + 57, TEX_W, oy + 64, (118, 116, 112), rng, 3)
    cv.rect(0, oy + 57, TEX_W, oy + 57.5, (136, 134, 130))


# ---- CAS and the Charles Hayden Memorial: bands B_CAS_1..4 -----------------------------------
def _cas_pointed(cv, oy, cx, top, spring, bottom, half, col, rng=None, jit=0.0, grad=None, shadow=0.0, bevel=0.0):
    """Fill a pointed-arch shape (apex at `top`, straight sides below `spring`)."""
    paint_pointed(cv, oy, cx, top, spring, bottom, half, col, grad=grad, shadow=shadow, bevel=bevel, jit=jit)


def _cas_lattice(cv, oy, x0, y0, x1, y1, base, line, rng):
    """A teal metal spandrel panel with a diamond lattice."""
    def px(x, y):
        yy = y - oy
        a, b = (x + yy * 2) % 8, (x - yy * 2) % 8   # true 45 degree diamonds (a row is two columns tall)
        if a < 0.6 or b < 0.6:
            return line
        j = 2 * NOISE[(int(x * 2) * 11 + int(y * 4) * 7) & 8191]
        return add(base, j + (4 if a < 1.2 or b < 1.2 else 0))
    cv.fill(x0, oy + y0, x1, oy + y1, px)
    cv.shade(x0, oy + y0, x1, oy + y0 + 0.5, 0.7)


def paint_cas_bands(cv, rng):
    """Smooth Indiana limestone (#C8BFAB, trim #ACA38E), near-black metal casements, teal spandrels.
    1: CAS / Theology upper storey: one plain rectangular casement window per bay in a tight grid.
    2: CAS / Theology ground arcade: one narrow pointed arch per bay, a dark recessed opening.
    3: Hayden storey inside a tall arched bay: steel-framed glazing over a teal lattice spandrel.
    4: Hayden arch head: the same glazing closing in a broad pointed arch, stone above it."""
    lime, joint, trim = (200, 191, 171), (186, 177, 157), (172, 163, 142)
    frame, gt, gb = (42, 42, 40), (70, 80, 96), (44, 52, 64)
    teal, teal_dk = (95, 140, 123), (66, 104, 90)  # ~#5F8C7B

    # 1 CAS upper storey: rectangular window in a shallow reveal, stone sill
    oy = B_CAS_1 * BAND_H
    paint_stone(cv, oy, lime, joint, rng, course=16, block=64, var=3)
    cv.rect(36, oy + 9, 92, oy + 52, trim, rng, 2)
    cv.shade_h(36, oy + 9, 37.5, oy + 52, 0.8, 1.0)
    paint_window(cv, oy, 39, 11, 89, 51, frame, gt, gb, rng, fw=2, cols=1, rows=1, depth=1.3)
    paint_sill(cv, oy, 34, 94, 51, (210, 202, 184), rng, h=4)

    # 2 CAS ground arcade: a narrow pointed arch, deep and dark, with a stone reveal
    oy = B_CAS_2 * BAND_H
    paint_stone(cv, oy, lime, joint, rng, course=16, block=64, var=3)
    _cas_pointed(cv, oy, 64, 4, 30, 64, 36, trim, rng, 2, bevel=1.5)
    _cas_pointed(cv, oy, 64, 9, 32, 64, 30, None, rng, 1.0, grad=((30, 30, 30), (52, 50, 46)), shadow=2.0)
    _cas_pointed(cv, oy, 64, 20, 38, 58, 22, None, rng, 1.0, grad=((50, 58, 70), (36, 42, 52)), shadow=1.0)
    register_window(oy, 46, 38, 82, 58)

    def mull(x, y):
        yy = y - oy
        return frame if pointed_halfwidth(yy, 20, 38, 22) > 1 and 20 <= yy < 58 else None
    cv.fill(63, oy + 20, 65, oy + 58, mull)
    cv.shade(28, oy + 30, 34, oy + 64, 0.8)

    # 3 Hayden storey in the tall arched bay
    oy = B_CAS_3 * BAND_H
    paint_stone(cv, oy, lime, joint, rng, course=16, block=64, var=3)
    cv.rect(12, oy, 116, oy + 64, trim, rng, 2)
    cv.shade_h(12, oy, 17, oy + 64, 0.75, 0.95)
    cv.rect(18, oy, 110, oy + 64, frame)
    paint_glass(cv, oy, 20, 0, 108, 45, gt, gb, rng)
    register_window(oy, 20, 0, 108, 45)
    _cas_lattice(cv, oy, 20, 47, 108, 63, teal, teal_dk, rng)
    cv.rect(20, oy + 22, 108, oy + 23, frame)
    for mx in (42, 64, 86):
        cv.rect(mx - 1, oy, mx + 1, oy + 64, frame)
        cv.rect(mx - 1, oy, mx - 0.5, oy + 64, (66, 66, 62))
    cv.shade_h(20, oy, 22, oy + 63, 0.7, 1.0)

    # 4 Hayden arch head
    oy = B_CAS_4 * BAND_H
    paint_stone(cv, oy, lime, joint, rng, course=16, block=64, var=3)
    _cas_pointed(cv, oy, 64, 0, 36, 64, 52, trim, rng, 2, bevel=1.5)
    _cas_pointed(cv, oy, 64, 3, 37, 64, 46, frame)
    _cas_pointed(cv, oy, 64, 6, 38, 49, 44, None, rng, 1.5, grad=(gt, gb), shadow=1.2)
    register_window(oy, 22, 38, 106, 49)
    _cas_lattice(cv, oy, 20, 51, 108, 63, teal, teal_dk, rng)

    def bars(x, y):
        yy = y - oy
        for mx in (42, 64, 86):
            if abs(x - mx) < 1 and abs(mx - 64) + 1 < pointed_halfwidth(yy, 6, 38, 44):
                return frame
        return None
    cv.fill(40, oy + 6, 88, oy + 64, bars)
    hw = int(pointed_halfwidth(26, 6, 38, 44))
    cv.rect(64 - hw, oy + 26, 64 + hw, oy + 27, frame)


# ---- George Sherman Union: bands B_GSU_1..4 --------------------------------------------------
# Pale grey concrete ~#A8A49C with darker reveals ~#8E8A82 (facade survey row 172), dark window
# frames ~#2A2C2E.
GSU_CONC, GSU_REVEAL, GSU_FRAME = (168, 164, 156), (142, 138, 130), (42, 44, 46)


def gsu_concrete(cv, oy, rng, x0=0, y0=0, x1=TEX_W, y1=BAND_H, col=GSU_CONC):
    """Coarse exposed-aggregate concrete (survey): grey matrix speckled with darker and lighter
    stones about a centimetre across, subtle, in the same colour family."""
    seed = rng.randrange(8192)

    def px(x, y):
        cx, cy = int(x * 1.6), int(y * 3.2)          # aggregate cells ~1.5 cm
        n = NOISE[(cx * 73 + cy * 1999 + seed) & 8191]
        j = 3 * NOISE[(int(x * 2) * 31 + int(y * 4) * 977 + seed) & 8191]
        if n < -0.74:
            j -= 9 + 11 * (-n - 0.74) / 0.26           # dark stone
        elif n > 0.82:
            j += 7 + 7 * (n - 0.82) / 0.18             # pale stone
        return (col[0] + j, col[1] + j * 0.98, col[2] + j * 0.95)
    cv.fill(x0, oy + y0, x1, oy + y1, px)


def paint_gsu_bands(cv, rng):
    glass_t, glass_b = (62, 72, 86), (30, 36, 46)
    # 1: upper storey, one window module: deep-set ribbon window between concrete mullions. The
    #    bottom quarter (sill) sits behind the projecting floor band.
    oy = B_GSU_1 * BAND_H
    gsu_concrete(cv, oy, rng)
    cv.rect(4, oy + 6, 124, oy + 49, GSU_FRAME)
    paint_glass(cv, oy, 6, 10, 122, 47, glass_t, glass_b, rng)
    cv.rect(62, oy + 6, 66, oy + 49, GSU_FRAME)
    cv.rect(62, oy + 6, 62.5, oy + 49, (62, 64, 66))
    register_window(oy, 6, 10, 62, 47)
    register_window(oy, 66, 10, 122, 47)
    cv.shade_v(4, oy + 6, 124, oy + 14, 0.55, 0.9)   # deep reveal: shadow under the head
    cv.shade_h(4, oy + 6, 10, oy + 49, 0.7, 1.0)     # and down one jamb
    gsu_concrete(cv, oy, rng, 0, 0, 4, BAND_H, GSU_REVEAL)
    gsu_concrete(cv, oy, rng, 124, 0, 128, BAND_H, GSU_REVEAL)
    cv.shade_h(3, oy, 4, oy + 64, 0.85, 0.85)
    # 2: the face of the projecting concrete bands: plain exposed aggregate, a lit top arris and a
    #    shadowed drip at the bottom
    oy = B_GSU_2 * BAND_H
    gsu_concrete(cv, oy, rng)
    cv.shade(0, oy, TEX_W, oy + 2, 1.1)
    cv.shade_v(0, oy + BAND_H - 4, TEX_W, oy + BAND_H, 0.95, 0.72)
    # 3: recessed ground storey: full-height glazing in dark frames, a transom, shadowed head
    oy = B_GSU_3 * BAND_H
    cv.rect(0, oy, TEX_W, oy + BAND_H, GSU_FRAME)
    paint_glass(cv, oy, 2, 8, 126, 61, (78, 88, 100), (40, 48, 58), rng)
    for x0 in (0, 42, 84, 126):
        cv.rect(x0, oy + 8, x0 + 2, oy + 61, GSU_FRAME)
        cv.rect(x0, oy + 8, x0 + 0.5, oy + 61, (64, 66, 68))
    cv.rect(0, oy + 19, TEX_W, oy + 21, GSU_FRAME)
    cv.shade_v(0, oy, TEX_W, oy + 16, 0.55, 0.85)
    register_window(oy, 3, 21, 41, 61)
    register_window(oy, 44, 21, 83, 61)
    register_window(oy, 86, 21, 125, 61)
    # 4: the west wing's infill (survey, batch 2): a dark brown-red brick panel between the
    #    concrete frame's columns and beams (geometry), with one punched window in a deep reveal
    oy = B_GSU_4 * BAND_H
    paint_brick(cv, oy, (98, 56, 46), (84, 74, 68), rng, var=6)
    cv.rect(38, oy + 12, 90, oy + 48, GSU_FRAME)
    paint_glass(cv, oy, 41, 15, 87, 45, glass_t, glass_b, rng)
    cv.rect(63, oy + 15, 65, oy + 45, GSU_FRAME)
    register_window(oy, 41, 15, 87, 45)
    cv.shade_v(38, oy + 12, 90, oy + 19, 0.5, 0.9)   # deep reveal: shadow under the head
    cv.shade_h(38, oy + 12, 44, oy + 48, 0.65, 1.0)  # and down one jamb
    gsu_concrete(cv, oy, rng, 36, 48, 92, 51)         # concrete sill
    cv.shade_v(36, oy + 51, 92, oy + 52.5, 0.7, 1.0)


# ---- West-end landmarks: atlas bands B_WEST_1..3 --------------------------------------------
def paint_west_bands(cv, rng):
    # 1 StuVi II, the shorter south tower: the same terracotta rainscreen and window layout as
    # B_TERRA but a darker, redder terracotta (b5 chunk 4: the two towers read as different colours;
    # the exact colours are not resolved)
    oy = B_WEST_1 * BAND_H
    paint_terracotta(cv, oy, (124, 58, 44), (96, 46, 34))
    paint_window(cv, oy, 18, 4, 50, 60, (150, 152, 156), (96, 115, 128), (60, 74, 88), rng, fw=3, cols=0, rows=0, depth=0.6)
    paint_panel(cv, oy, 70, 0, 106, 64, (150, 152, 156), rng)
    paint_window(cv, oy, 76, 4, 100, 60, (138, 140, 144), (96, 115, 128), (60, 74, 88), rng, fw=2, cols=0, rows=0, depth=0.6)

    # 2 Fenway Park, Lansdowne Street at the sidewalk: red tapestry brick with tall louvred openings
    # (no windows: nothing here lights up), a cast-stone sill course and a granite base
    oy = B_WEST_2 * BAND_H
    paint_brick(cv, oy, (138, 70, 52), (160, 142, 128), rng, var=12)
    for x0 in (14, 78):
        cv.rect(x0 - 3, oy + 6, x0 + 39, oy + 50, (196, 186, 166), rng, 2)   # cast-stone surround
        cv.rect(x0 - 3, oy + 6, x0 + 39, oy + 6.25, (210, 200, 182))
        cv.rect(x0, oy + 9, x0 + 36, oy + 47, (40, 44, 42))
        for y in range(11, 46, 4):                                          # louvre blades
            cv.rect(x0 + 1, oy + y, x0 + 35, oy + y + 2, (74, 92, 78))
            cv.rect(x0 + 1, oy + y, x0 + 35, oy + y + 0.25, (98, 118, 102))
            cv.shade(x0 + 1, oy + y + 2, x0 + 35, oy + y + 2.75, 0.7)
        paint_reveal(cv, oy, x0, 9, x0 + 36, 47, 1.0)
    paint_sill(cv, oy, 0, TEX_W, 52, (196, 186, 166), rng)
    paint_stone(cv, oy, (122, 118, 112), (100, 96, 92), rng, course=10, block=40, y0=55, y1=64, var=4)

    # 3 Fenway Park's metal-clad upper level (2003-09): light grey ribbed panels and one wide glass
    # bay per module, the suites behind it lit after dark
    oy = B_WEST_3 * BAND_H

    def ribs(x, y):
        m = (x % 6) / 6
        c = (150, 154, 158) if m < 1 / 6 else (180, 184, 188) if m < 0.28 else (176, 180, 184) if m < 0.5 else (166, 170, 174)
        return c
    cv.fill(0, oy, TEX_W, oy + 64, ribs)
    paint_window(cv, oy, 18, 12, 110, 50, (70, 74, 80), (92, 110, 124), (58, 70, 84), rng, fw=3, cols=3, rows=0)
    cv.rect(0, oy, TEX_W, oy + 4, (96, 100, 106))
    cv.rect(0, oy + 60, TEX_W, oy + 64, (96, 100, 106))
    cv.shade_v(0, oy + 4, TEX_W, oy + 5, 0.8, 1.0)


def paint_concrete(cv, oy, x0, y0, x1, y1, col, amp=3.0, lifts=0.0, seed=0):
    """Smooth-formed concrete: a faint grain and, with `lifts`, a pour line every `lifts` rows."""
    def px(x, y):
        j = amp * NOISE[(int(x * 2) * 53 + int(y * 4) * 3109 + seed) & 8191]
        if lifts:
            r = (y - oy) % lifts
            if r < 0.25:
                j -= 6
            j += 1.5 * NOISE[(int((y - oy) / lifts) * 977 + seed) & 8191]
        return (col[0] + j, col[1] + j, col[2] + j)
    cv.fill(x0, oy + y0, x1, oy + y1, px)


def paint_specific_bands(cv, rng):
    """Storeys of particular BU buildings. Colours and rhythms from reference photos and
    descriptions (sources in the module notes / report); hex values are estimates."""
    stone = (214, 204, 180)      # Indiana limestone, warm cream (~#D6CCB4)
    glass_t, glass_b = (66, 80, 96), (34, 42, 54)

    # Warren Towers (1965), from photos: tan masonry, one narrow window per bay between piers
    oy = B_WARREN * BAND_H
    paint_brick(cv, oy, (186, 168, 142), (198, 186, 168), rng, var=4)
    paint_window(cv, oy, 40, 8, 88, 56, (150, 156, 164), (70, 84, 100), (40, 48, 60), rng, fw=3, cols=0, rows=1)
    paint_sill(cv, oy, 36, 92, 56, (200, 190, 172), rng, h=4)

    # Warren podium / garages: tan masonry, long horizontal openings onto a dark deck
    oy = B_GARAGE * BAND_H
    paint_brick(cv, oy, (184, 166, 140), (196, 184, 166), rng, var=4)
    cv.rect(10, oy + 18, 118, oy + 44, (38, 38, 40))
    cv.rect(10, oy + 38, 118, oy + 44, (58, 56, 54))
    cv.rect(10, oy + 38, 118, oy + 38.5, (70, 68, 66))
    paint_reveal(cv, oy, 10, 18, 118, 44, 1.5)
    paint_sill(cv, oy, 0, TEX_W, 44, (176, 170, 160), rng, h=4)

    # CDS (KPMB, 2022): patterned grey-blue glass, fritted, slab edges, light mullions
    oy = B_CDS_FRIT * BAND_H
    paint_glass(cv, oy, 0, 5, TEX_W, 64, (120, 136, 148), (88, 104, 116), rng)

    def frit(x, y):
        yy = y - oy
        row = int(yy / 1.5)                        # dots on a 7.5 cm staggered grid
        dx = (x - (row % 2) * 1.5) % 3 - 1.5
        dy = (yy % 1.5 - 0.75) * 2.0
        if dx * dx + dy * dy < 0.6:
            c = cv.texel(int(x * cv.sx), int(y * cv.sy))
            return (c[0] + 18, c[1] + 19, c[2] + 19)
        return None
    cv.fill(0, oy + 5, TEX_W, oy + 64, frit)
    cv.rect(0, oy, TEX_W, oy + 5, (212, 214, 212))
    cv.shade(0, oy + 4.75, TEX_W, oy + 5, 0.85)
    for x0 in (0, 42, 85):
        cv.rect(x0, oy + 5, x0 + 2, oy + 64, (186, 190, 192))
        cv.rect(x0 + 1.5, oy + 5, x0 + 2, oy + 64, (160, 164, 168))
    register_window(oy, 4, 8, 40, 60)
    register_window(oy, 46, 8, 83, 60)
    register_window(oy, 89, 8, 126, 60)

    # Sert (Mugar, GSU): exposed concrete frame, deep-set steel windows, precast spandrel
    oy = B_SERT * BAND_H
    paint_concrete(cv, oy, 0, 0, TEX_W, BAND_H, (172, 168, 156), 3.5, lifts=8, seed=11)
    cv.rect(12, oy + 8, 116, oy + 15, (62, 60, 58))
    paint_glass(cv, oy, 12, 15, 116, 46, (58, 66, 78), (30, 36, 46), rng)
    register_window(oy, 14, 15, 114, 46)
    for x0 in (38, 64, 90):
        cv.rect(x0, oy + 15, x0 + 2, oy + 46, (46, 46, 46))
        cv.rect(x0, oy + 15, x0 + 0.5, oy + 46, (70, 70, 70))
    paint_reveal(cv, oy, 12, 8, 116, 46, 2.0)
    paint_concrete(cv, oy, 0, 46, TEX_W, 58, (181, 174, 159), 5, seed=12)
    cv.rect(0, oy + 46, TEX_W, oy + 46.5, (196, 190, 176))
    cv.rect(0, oy + 58, TEX_W, oy + 64, (160, 156, 146), rng, 2)
    cv.shade(0, oy + 58, TEX_W, oy + 58.5, 0.8)

    # Sert's Law Tower: concrete grid, deep windows, coloured ventilation panels
    for band, panel in ((B_SERT_TOWER, (176, 58, 46)), (B_SERT_TOWER_G, (63, 122, 74))):
        oy = band * BAND_H
        paint_concrete(cv, oy, 0, 0, TEX_W, BAND_H, (176, 172, 160), 3, seed=band)
        paint_window(cv, oy, 10, 12, 70, 50, (52, 52, 52), (58, 66, 78), (30, 36, 46), rng, fw=4, cols=1, rows=0, depth=1.8)
        cv.rect(80, oy + 12, 104, oy + 50, panel, rng, 3)
        for y in range(14, 50, 4):
            cv.rect(82, oy + y, 102, oy + y + 1, scale(panel, 0.7))
            cv.rect(82, oy + y + 1, 102, oy + y + 1.25, scale(panel, 1.15))
        paint_reveal(cv, oy, 80, 12, 104, 50, 1.2)
        cv.rect(0, oy + 54, TEX_W, oy + 64, (158, 152, 142), rng, 2)
        cv.rect(0, oy + 54, TEX_W, oy + 54.5, (176, 170, 160))

    # Questrom / Rafik B. Hariri Building (1996): red brick, concrete trim, half-round arched heads
    oy = B_HARIRI * BAND_H
    paint_brick(cv, oy, (143, 74, 56), (172, 158, 146), rng, var=8)

    def hariri_arch(r, col_fn, k=4.5):
        def px(x, y):
            yy = y - oy
            d = (x - 64) ** 2 + (22 - yy) ** 2 * k
            return col_fn(x, yy, d) if d < r * r and yy < 22 else None
        return px
    trim = (201, 195, 181)

    def arch_trim(x, yy, d):
        a = math.atan2((22 - yy) * 2.1, x - 64)
        k = a / math.pi * 9
        c = trim
        if abs(k - round(k)) < 0.06 and d > 27.5 * 27.5:
            c = scale(c, 0.84)                     # voussoir joints in the concrete arch
        return c
    cv.fill(30, oy + 6, 98, oy + 22, hariri_arch(34, arch_trim))
    paint_window(cv, oy, 34, 20, 94, 52, (234, 232, 226), glass_t, glass_b, rng, fw=3, cols=2, rows=1)
    fan = mix(glass_t, (90, 100, 112), 0.4)

    def fanlight(x, yy, d):
        c = mix(fan, glass_t, (yy - 10) / 12)
        a = math.atan2((22 - yy) * 2.1, x - 64)
        if abs((a / math.pi * 6) % 1 - 0.5) > 0.47 or d < 4.5 * 4.5:
            c = (234, 232, 226)                    # radiating glazing bars, a small hub
        return c
    cv.fill(36, oy + 10, 92, oy + 22, hariri_arch(27, fanlight))
    cv.shade_v(36, oy + 10, 92, oy + 13, 0.6, 1.0)
    paint_sill(cv, oy, 30, 98, 52, trim, rng, h=4)

    # 1920s apartment hotels (Myles Standish, Kilachand): brick, paired sashes, cast-stone trim
    oy = B_HOTEL * BAND_H
    paint_brick(cv, oy, (160, 100, 74), (178, 160, 144), rng, var=9)
    for x0 in (22, 68):
        paint_lintel(cv, oy, x0 - 3, x0 + 41, 9, 13, (196, 188, 172), rng, joints=5, keystone=True)
        paint_window(cv, oy, x0, 13, x0 + 38, 52, (230, 226, 216), glass_t, glass_b, rng, fw=3, cols=0, rows=1)
        cv.rect(x0 + 3, oy + 22, x0 + 35, oy + 22.75, (230, 226, 216))     # muntins in the upper sash
        for mx in (x0 + 13.7, x0 + 24.3):
            cv.rect(mx - 0.5, oy + 16, mx + 0.5, oy + 31.5, (230, 226, 216))
        paint_sill(cv, oy, x0 - 2, x0 + 40, 52, (196, 188, 172), rng)

    # granite / cast-stone hotel base with tall round-headed windows
    oy = B_HOTEL_BASE * BAND_H
    paint_stone(cv, oy, (190, 180, 164), (150, 142, 128), rng, course=8, block=48)
    paint_round_arch(cv, oy, 64, 26, 58, 22, None, grad=((70, 80, 92), (40, 46, 56)), shadow=1.6, clip=8)
    register_window(oy, 44, 16, 84, 58)
    cv.rect(62, oy + 14, 66, oy + 58, (170, 162, 146))
    cv.rect(62, oy + 14, 62.5, oy + 58, (186, 178, 162))
    cv.rect(42, oy + 26, 86, oy + 27, (170, 162, 146))
    paint_sill(cv, oy, 40, 88, 58, (196, 188, 172), rng, h=2.5)

    # StuVi II (Cannon Design, 2009): terracotta rainscreen, full-height bedroom windows, metal panel
    oy = B_TERRA * BAND_H
    paint_terracotta(cv, oy, (181, 101, 63), (140, 78, 50))
    paint_window(cv, oy, 18, 4, 50, 60, (167, 169, 172), (96, 115, 128), (60, 74, 88), rng, fw=3, cols=0, rows=0, depth=0.6)
    paint_panel(cv, oy, 70, 0, 106, 64, (167, 169, 172), rng)
    paint_window(cv, oy, 76, 4, 100, 60, (150, 152, 156), (96, 115, 128), (60, 74, 88), rng, fw=2, cols=0, rows=0, depth=0.6)

    # gothic tracery: one great window with mullions, transoms and a traceried head
    oy = B_TRACERY * BAND_H
    paint_stone(cv, oy, stone, (190, 180, 160), rng, course=8, block=24)
    paint_lancet(cv, oy, 64, 2, 26, 60, 40, stone, (74, 82, 104), (44, 50, 66), rng, mullion=True, transoms=(38, 50))
    for x0 in (44, 84):
        cv.rect(x0 - 0.75, oy + 20, x0 + 0.75, oy + 60, stone)
        cv.rect(x0 + 0.5, oy + 20, x0 + 0.75, oy + 60, scale(stone, 0.85))

    def head(x, y):
        yy = y - oy
        r = math.hypot(x - 64, (yy - 17) * 2.2) / 10.5
        if 0.78 < r < 1.0:                          # a traceried circle in the head with four cusps
            return stone
        ang = math.atan2((yy - 17) * 2.2, x - 64)
        if r < 0.8 and abs(math.cos(2 * ang)) > 0.93 and r > 0.3:
            return stone
        return None
    cv.fill(50, oy + 8, 78, oy + 26, head)

    # College of Fine Arts (Bowditch, 1919, English Perpendicular): cream stone, big framed openings
    oy = B_TERRACOTTA * BAND_H
    paint_stone(cv, oy, (226, 214, 188), (200, 188, 162), rng, course=8, block=16, var=3)
    paint_window(cv, oy, 24, 10, 104, 52, (204, 192, 166), glass_t, glass_b, rng, fw=4, cols=2, rows=1, depth=1.4)
    paint_lintel(cv, oy, 18, 110, 4, 9, (200, 186, 156), rng)          # the drip mould
    cv.rect(18, oy + 9, 20, oy + 13, (200, 186, 156))
    cv.rect(108, oy + 9, 110, oy + 13, (200, 186, 156))
    paint_sill(cv, oy, 20, 108, 52, (210, 198, 172), rng, h=2.5)

    # Medical campus: brown brick with ribbon windows
    oy = B_MED_BRICK * BAND_H
    paint_brick(cv, oy, (124, 70, 54), (146, 126, 112), rng, var=6)
    paint_glass(cv, oy, 0, 18, TEX_W, 46, (66, 78, 92), (38, 46, 58), rng)
    register_window(oy, 4, 18, 60, 46)
    register_window(oy, 68, 18, 124, 46)
    for x0 in (0, 64):
        cv.rect(x0, oy + 18, x0 + 3, oy + 46, (94, 96, 100))
        cv.rect(x0, oy + 18, x0 + 0.5, oy + 46, (118, 120, 124))
    cv.shade_v(0, oy + 18, TEX_W, oy + 20.5, 0.6, 1.0)
    paint_sill(cv, oy, 0, TEX_W, 46, (180, 172, 160), rng)

    # Photonics Center (1997): red brick, concrete banding, tall windows in threes
    oy = B_PHOTONICS * BAND_H
    paint_brick(cv, oy, (142, 73, 54), (172, 158, 146), rng, var=8)
    cv.rect(0, oy + 56, TEX_W, oy + 60, (184, 178, 166), rng, 2)
    cv.rect(0, oy + 56, TEX_W, oy + 56.5, (198, 192, 180))
    cv.shade(0, oy + 59.75, TEX_W, oy + 60, 0.8)
    for x0 in (20, 54, 88):
        paint_window(cv, oy, x0, 12, x0 + 22, 52, (206, 202, 192), glass_t, glass_b, rng, fw=2, cols=0, rows=1)
        paint_sill(cv, oy, x0 - 1, x0 + 23, 52, (184, 178, 166), rng, h=2)

    # Central Campus limestone (CAS, Theology, Marsh Chapel block): tall vertical bays of metal
    # casements running storey to storey, thin dark spandrels
    oy = B_LIME_STRIP * BAND_H
    paint_stone(cv, oy, stone, (196, 186, 164), rng, course=16, block=64, var=3)
    cv.rect(44, oy, 84, oy + 64, (174, 166, 146))
    cv.shade_h(44, oy, 46, oy + 64, 0.75, 1.0)
    paint_glass(cv, oy, 48, 0, 80, 64, (70, 80, 96), (46, 54, 66), rng, streak=False)
    register_window(oy, 48, 4, 80, 56)
    cv.rect(63, oy, 65, oy + 64, (58, 58, 54))
    for y0 in (20, 40):
        cv.rect(48, oy + y0, 80, oy + y0 + 1, (58, 58, 54))
    for x0 in (48, 79):
        cv.rect(x0, oy, x0 + 1, oy + 64, (58, 58, 54))
    cv.shade_h(48, oy, 50, oy + 64, 0.7, 1.0)
    cv.rect(48, oy + 57, 80, oy + 63, (92, 86, 76))
    cv.rect(48, oy + 57, 80, oy + 57.25, (110, 104, 94))

    # Questrom (Hariri Building), from photos: warm red brick; wide and narrow rectangular windows,
    # each under a white louvred sunshade panel, on cast-stone sills
    oy = B_QUESTROM * BAND_H
    paint_brick(cv, oy, (196, 132, 114), (212, 194, 182), rng, var=5)  # warm salmon-pink brick (photo)
    for x0, x1 in ((10, 80), (92, 118)):
        cv.rect(x0 - 2, oy + 10, x1 + 2, oy + 25, (240, 238, 232))       # bold white louvred sunshade
        for y in range(13, 25, 4):
            cv.rect(x0, oy + y, x1, oy + y + 1, (188, 190, 192))
            cv.rect(x0, oy + y + 1, x1, oy + y + 1.25, (250, 250, 248))
        cv.shade_v(x0 - 2, oy + 25, x1 + 2, oy + 27, 0.7, 1.0)
        paint_window(cv, oy, x0, 25, x1, 52, (196, 198, 200), (82, 96, 112), (46, 56, 70), rng, fw=2, cols=1 if x1 - x0 > 40 else 0, rows=0)
        paint_sill(cv, oy, x0 - 2, x1 + 2, 52, (214, 208, 196), rng)

    # Questrom base: cream cast stone, square piers, recessed glazing with a transom
    oy = B_QUESTROM_BASE * BAND_H
    paint_stone(cv, oy, (232, 228, 218), (206, 202, 192), rng, course=16, block=64, var=3)
    cv.rect(18, oy + 8, 110, oy + 64, (64, 64, 66))
    paint_glass(cv, oy, 22, 12, 106, 64, (98, 108, 116), (140, 128, 108), rng)
    register_window(oy, 22, 12, 106, 64)
    cv.rect(22, oy + 26, 106, oy + 28, (70, 72, 76))
    cv.rect(63, oy + 12, 65, oy + 64, (70, 72, 76))
    paint_reveal(cv, oy, 18, 8, 110, 64, 1.6)

    # The Castle (Tudor Revival, 1915), from photos: buff Amherst sandstone ashlar, three-light
    # mullioned and transomed windows with arched heads, a carved hood mould over each
    oy = B_TUDOR * BAND_H
    paint_stone(cv, oy, (210, 192, 156), (186, 168, 134), rng, course=8, block=22, var=6)
    sand = (222, 206, 172)
    paint_lintel(cv, oy, 24, 104, 8, 12, sand, rng)            # hood mould
    cv.rect(22, oy + 12, 26, oy + 16, sand)
    cv.rect(102, oy + 12, 106, oy + 16, sand)
    cv.shade(22, oy + 15.75, 26, oy + 16, 0.75)
    cv.shade(102, oy + 15.75, 106, oy + 16, 0.75)
    for x0 in (30, 56, 82):
        cx = x0 + 8

        def light(x, y, cx=cx):
            yy = y - oy
            dx = x - cx
            hw = 9 if yy >= 19 else math.sqrt(max(0, 81 - (19 - yy) ** 2 * 2.2))
            if abs(dx) >= hw:
                return None
            c = mix((88, 96, 104), (48, 52, 60), (yy - 13) / 41)
            u, v = (x + yy * 2) % 4.5, (x - yy * 2) % 4.5   # leaded diamond quarries
            if u < 0.5 or v < 0.5:
                c = scale(c, 0.7)
            if dx + hw < 1.2:
                c = scale(c, 0.75)
            if yy < 21 and math.sqrt(max(0, 81 - (19 - (yy - 1.5)) ** 2 * 2.2)) <= abs(dx) and yy - 1.5 < 19:
                c = scale(c, 0.7)
            return c
        cv.fill(x0, oy + 13, x0 + 16, oy + 54, light)
        register_window(oy, x0, 19, x0 + 16, 54)
    cv.rect(26, oy + 13, 30, oy + 54, sand)                    # mullions and surround
    for x0 in (46, 72, 98):
        cv.rect(x0, oy + 13, x0 + 10 if x0 < 98 else x0 + 4, oy + 54, sand)
    for x0 in (30, 46, 72, 98):
        cv.shade(x0 - 0.5, oy + 13, x0, oy + 54, 0.85)
    cv.rect(26, oy + 33, 102, oy + 35, sand)                   # transom
    cv.shade(26, oy + 34.75, 102, oy + 35, 0.8)
    paint_sill(cv, oy, 24, 104, 54, sand, rng, h=4)

    # newer blue-green reflective curtain wall
    oy = B_BLUEGLASS * BAND_H
    paint_glass(cv, oy, 0, 0, TEX_W, 64, (110, 150, 168), (64, 98, 118), rng)
    register_window(oy, 4, 4, 60, 56)
    register_window(oy, 68, 4, 124, 56)
    for x0 in (0, 64):
        cv.rect(x0, oy, x0 + 3, oy + 64, (150, 164, 172))
        cv.rect(x0 + 2.5, oy, x0 + 3, oy + 64, (124, 138, 146))
    cv.rect(0, oy + 56, TEX_W, oy + 60, (120, 140, 150))
    cv.rect(0, oy + 56, TEX_W, oy + 56.25, (150, 170, 180))


def paint_terracotta(cv, oy, col, joint):
    """Terracotta rainscreen: baguette courses 8 rows high, alternately lighter and darker, with an
    open joint and a fine extruded ribbing."""
    def px(x, y):
        yy = y - oy
        k = int(yy // 8)
        r = yy - k * 8
        if r >= 7.25:
            return joint
        j = (3 if k % 2 else -3) + 1.8 * NOISE[(int(x * 2) * 7 + k * 811) & 8191]
        if r < 0.5:
            j += 6
        elif r > 6.5:
            j -= 7
        if (x * 2) % 3 < 0.6:
            j -= 2.5
        return (col[0] + j, col[1] + j * 0.7, col[2] + j * 0.5)
    cv.fill(0, oy, TEX_W, oy + BAND_H, px)


def paint_panel(cv, oy, x0, y0, x1, y1, col, rng):
    """A flat metal rainscreen panel with joints and a soft sheen."""
    cv.rect(x0, oy + y0, x1, oy + y1, col, rng, 2)
    cv.shade_h(x0, oy + y0, x0 + 1, oy + y1, 0.8, 1.0)
    cv.shade_h(x1 - 1, oy + y0, x1, oy + y1, 1.0, 0.85)
    cv.shade(x0, oy + 31.75, x1, oy + 32.25, 0.8)


# ---- Ordinary street types: atlas bands B_ORD_* ---------------------------------------------
ORD_CREAM = (224, 216, 196)   # auto-row trim, coping and piers, #E0D8C4 (b5 8b)
ORD_STEEL = (58, 58, 56)      # showroom piers' steel, mullions, bulkheads, #3A3A38


def paint_ordinary_bands(cv, rng):
    """The raised basement of the Back Bay West row house and the Brookline auto row's storeys
    (survey b5 chunks 8a and 8b; colours inferred from material names there)."""
    glass_t, glass_b = (66, 80, 96), (34, 42, 54)

    # raised basement, half above the pavement: rock-faced brownstone (#6E5341), a squat window
    # behind a plain iron grille, a smooth water table on top where the parlour floor starts
    oy = B_ORD_BASE * BAND_H
    paint_stone(cv, oy, (112, 84, 66), (86, 64, 50), rng, course=11, block=26, var=8)

    def rock(x, y):                                       # rock-faced: a pitted, bumpy face
        n = NOISE[(int(x * 0.8) * 211 + int((y - oy) * 1.6) * 1361) & 8191]
        if n > 0.55:
            c = cv.texel(int(x * cv.sx), int(y * cv.sy))
            return scale(c, 1.04)
        if n < -0.6:
            c = cv.texel(int(x * cv.sx), int(y * cv.sy))
            return scale(c, 0.94)
        return None
    cv.fill(0, oy + 7, TEX_W, oy + 58, rock)
    cv.rect(0, oy, TEX_W, oy + 6, (140, 110, 90), rng, 2)
    cv.rect(0, oy, TEX_W, oy + 0.5, (154, 122, 100))
    cv.rect(0, oy + 6, TEX_W, oy + 7, (78, 58, 46))
    paint_window(cv, oy, 36, 18, 92, 48, (44, 38, 34), glass_t, glass_b, rng, fw=3, cols=0, rows=0, depth=1.4)
    for x in range(42, 88, 7):
        cv.rect(x, oy + 18, x + 2, oy + 48, (26, 24, 22))
        cv.rect(x, oy + 18, x + 0.5, oy + 48, (50, 48, 46))
        cv.shade(x + 2, oy + 20, x + 3, oy + 48, 0.75)        # each bar's shadow on the glass
    cv.rect(36, oy + 21, 92, oy + 22, (26, 24, 22))
    cv.rect(36, oy + 44, 92, oy + 45, (26, 24, 22))
    paint_sill(cv, oy, 34, 94, 48, (140, 110, 90), rng)
    cv.rect(0, oy + 58, TEX_W, oy + 64, (92, 70, 56), rng, 3)
    cv.rect(0, oy + 58, TEX_W, oy + 58.5, (108, 84, 68))

    # showroom storey: cream piers and a blank fascia, a transom of small lites over tall display
    # glass on a low dark bulkhead (one 128 px cell = one 7-10 m bay)
    oy = B_ORD_SHOW * BAND_H
    cv.rect(0, oy, TEX_W, oy + 64, ORD_CREAM, rng, 3)
    cv.rect(0, oy + 9, TEX_W, oy + 10, (176, 168, 150))
    cv.rect(0, oy + 8.75, TEX_W, oy + 9, (236, 230, 212))
    cv.rect(11, oy + 11, 117, oy + 58, ORD_STEEL)
    paint_glass(cv, oy, 13, 13, 115, 20, (84, 96, 108), (70, 80, 92), rng, streak=False)
    for x in range(13, 115, 13):
        cv.rect(x, oy + 13, x + 2, oy + 20, ORD_STEEL)

    def display(x, y):
        yy = y - oy
        t = (yy - 22) / 34
        c = mix((128, 138, 146), (184, 158, 118), t)
        d = abs((x + yy * 0.6) % 58 - 4.5)
        if d < 6.5:
            c = mix(c, (176, 186, 194), 0.5 * (1 - d / 6.5))
        return c
    cv.fill(13, oy + 22, 115, oy + 56, display)
    cv.shade_v(13, oy + 22, 115, oy + 24, 0.7, 1.0)
    register_window(oy, 15, 30, 113, 55)   # after dark only the lower display glass glows
    for x in (45, 82):
        cv.rect(x, oy + 22, x + 2, oy + 56, ORD_STEEL)
        cv.rect(x, oy + 22, x + 0.5, oy + 56, (84, 84, 82))
    cv.rect(13, oy + 56, 115, oy + 58, (40, 40, 40))
    cv.rect(0, oy + 60, TEX_W, oy + 64, (176, 170, 158), rng, 2)
    cv.rect(0, oy + 60, TEX_W, oy + 60.5, (196, 190, 178))
    cv.shade_h(10, oy, 11, oy + 60, 1.0, 0.75)
    cv.shade_h(117, oy, 118, oy + 60, 0.75, 1.0)
    cv.shade_h(11, oy + 11, 13, oy + 58, 0.7, 1.0)

    # upper storeys: a wide steel industrial window between brick piers, cream lintel and sill
    for band, brick, mortar in ((B_ORD_UPPER, (148, 80, 62), (170, 152, 138)),          # #94503E
                                (B_ORD_UPPER_BUFF, (180, 154, 120), (202, 190, 172))):   # #B49A78
        oy = band * BAND_H
        paint_brick(cv, oy, brick, mortar, rng, var=7)
        paint_lintel(cv, oy, 10, 118, 6, 10, ORD_CREAM, rng)
        paint_window(cv, oy, 13, 10, 115, 50, ORD_STEEL, glass_t, glass_b, rng, fw=3, cols=5, rows=2)
        paint_sill(cv, oy, 10, 118, 50, ORD_CREAM, rng, h=4)


ATLAS = make_atlas()

# ---- fixes-lights: window rectangles of the glazed bands ----------------------------------------
# The storefront, curtain-wall, lobby and modernist ribbon bands paint their glass edge to edge and
# registered no rectangles, so light_windows() gave storefronts and glass buildings no lit windows at
# night. One rectangle per lite as the band paints it (logical px of the 128 x 64 cell, the atlas
# agent's rule), inside the painted mullions, transoms, sign band, kick plate and spandrel. All four
# are CURTAIN_BANDS, so a lit floor of one wall is drawn as one plate over the run of lit bays (from
# the first lite's left edge to the last one's right edge), at light_windows()'s 0.12 m: behind the
# storefront kit's mullions (BLK_FRAME_D) and the curtain walls' detail mullions (lmb_curtain).
FIXES_LIGHTS_GLAZED = {
    # B_SHOP: sign band rows 0-12, display glass 12-58, kick plate 58-64; mullions px 0-3 and 64-67
    B_SHOP: ((3, 13, 64, 57), (67, 13, 128, 57)),
    # B_GLASS: glass rows 0-49 under the slab line, transom 47-50, spandrel 49-64; mullions px 0-3, 63-66
    B_GLASS: ((3, 1, 63, 47), (66, 1, 128, 47)),
    # B_LOBBY: head rows 0-6, glazing 6-64 (to the floor), mid transom 30-32; mullions px 0, 42, 85 (3 wide)
    B_LOBBY: ((3, 7, 42, 63), (45, 7, 85, 63), (88, 7, 128, 63)),
    # B_MODERN: fascia rows 0-13, ribbon window 13-44, sill and brick spandrel 44-64; mullions every 32 px (2 wide)
    B_MODERN: ((2, 14, 32, 44), (34, 14, 64, 44), (66, 14, 96, 44), (98, 14, 128, 44)),
}


def fixes_lights_register_glazed():
    for band, rects in FIXES_LIGHTS_GLAZED.items():
        if WINDOWS.get(band):
            continue                     # already registered (by its paint): keep the painter's
        for r in rects:
            register_window(band * BAND_H, *r)


fixes_lights_register_glazed()

# Landmarks that already light these glazed storeys with plates of their own (found by diffing the
# lit quads before and after the registration above: the generic quads landed on theirs). For these
# light_windows() skips the generic quads of the listed bands, so their windows are not lit twice.
FIXES_LIGHTS_OWN_LIT = {
    "way/337489367": (B_LOBBY, B_GLASS),      # CILSE: its own lobby and curtain-wall plates
    "way/29579939": (B_LOBBY, B_MODERN),      # Sargent: its own ribbon-window and lobby plates
    "way/29927783": (B_LOBBY,),               # StuVi 1: its own ground-floor plates (the glazed level 26 keeps the generic)
    "way/155291470": (B_LOBBY, B_GLASS),      # StuVi 2: its own ground-floor and multipurpose-room plates
    "relation/65401": (B_SHOP,),              # Packard Building: its own shop lights (south and west fronts, not the condo door)
    "way/1188211556": (B_SHOP,),              # Whoop: its own continuous warm band behind the ground-floor glass
}


def fixes_lights_own_lit(v, band):
    """True when a landmark lights this glazed band itself (FIXES_LIGHTS_OWN_LIT)."""
    return band in FIXES_LIGHTS_OWN_LIT.get(str(v.key).split("#")[0], ())


def band_average(band, x0=3, x1=24):
    oy = band * BAND_H
    return ATLAS.mean(x0, oy, x1, oy + BAND_H)


# ------------------------------------------------------------------------------------------------
# Styles and materials
# ------------------------------------------------------------------------------------------------

STYLES = {
    #              upper band     ground band         bay width  family       cornice
    "brick":      (B_BRICK,       B_BRICK_GROUND,     2.9,       "brick",     "stone"),
    "brownstone": (B_BROWNSTONE,  B_BROWNSTONE,       2.4,       "brownstone", "brown"),
    "rowbrick":   (B_BRICK,       B_BRICK,            2.4,       "brick",     "stone"),
    "rowlime":    (B_LIME,        B_LIME_GROUND,      2.6,       "limestone", "stone"),
    "limestone":  (B_LIME,        B_LIME_GROUND,      3.3,       "limestone", "stone"),
    "gothic":     (B_LIME,        B_LIME_GROUND,      3.3,       "limestone", "stone"),
    "glass":      (B_GLASS,       B_LOBBY,            3.0,       "glass",     "metal"),
    "cds":        (B_CDS,         B_LOBBY,            3.2,       "glass",     "white"),
    "concrete":   (B_CONCRETE,    B_CONCRETE_GROUND,  2.8,       "concrete",  "concrete"),
    "modern":     (B_MODERN,      B_LOBBY,            3.4,       "modern",    "concrete"),
    "buff":       (B_BUFF,        B_BUFF,             3.0,       "buff",      "concrete"),
    "metal":      (B_METAL,       B_METAL,            4.0,       "metal",     "metal"),
    "wood":       (B_WOOD,        B_WOOD,             3.0,       "wood",      "white"),
}

# Plain (untextured) materials, sRGB colours.
PLAIN = {
    "trim_stone": (212, 204, 188), "trim_brown": (104, 76, 62), "trim_white": (234, 234, 230),
    "trim_metal": (92, 96, 102), "trim_concrete": (190, 186, 178),
    "roof_dark": (84, 84, 86), "roof_light": (164, 164, 160), "roof_gravel": (124, 120, 114),
    "slate": (74, 78, 88), "roof_green": (96, 122, 74), "roof_metal": (176, 182, 188),
    "roof_copper": (104, 146, 128), "mech": (156, 158, 160), "door": (56, 42, 34),
    "glass_dark": (42, 50, 62), "stone": (176, 168, 152), "chimney": (128, 66, 52),
    "glass_rail": (150, 172, 180), "fin_white": (226, 228, 226), "fin_metal": (120, 126, 132),
    "concrete_fin": (184, 178, 164), "water_tank": (112, 92, 72), "hatch": (120, 120, 118),
    "fin_rust": (160, 126, 104), "fin_sand": (205, 187, 154), "copper": (110, 156, 136),
    "awning": (150, 172, 192), "stone_cream": (216, 210, 196), "tan_pier": (190, 172, 146),
    "penthouse": (206, 210, 212), "brick_salmon": (192, 128, 110),
    "sandstone": (212, 194, 158), "sand_trim": (226, 212, 180), "slate_grey": (112, 118, 126),
    "copper_green": (112, 160, 138), "chimney_brick": (150, 76, 58),
}
FAMILY_BAND = {"brick": B_BRICK, "brownstone": B_BROWNSTONE, "limestone": B_LIME, "glass": B_GLASS,
               "concrete": B_CONCRETE, "modern": B_MODERN, "buff": B_BUFF, "metal": B_METAL, "wood": B_WOOD}
for fam, band in FAMILY_BAND.items():
    PLAIN["wall_" + fam] = band_average(band)
PLAIN["wall_glass"] = (84, 104, 122)
PLAIN["wall_modern"] = band_average(B_MODERN, 0, 128)
PLAIN["grass"] = (92, 150, 66)  # ballpark turf (last, so the existing materials keep their order)
# Fenway: the deep green of its seats, the foul poles' yellow, the scoreboards' black (appended for the same reason).
PLAIN["seat_green"] = (34, 88, 60)
PLAIN["pole_yellow"] = (230, 192, 46)
PLAIN["board_black"] = (22, 26, 30)
# Per-landmark flat colours. Each landmark adds only to its own block, so parallel edits never
# touch the same lines. A colour that is not used by any face costs nothing.

# ---- CDS flat colours ----
PLAIN.update({
    "cds_russet": (154, 90, 60),     # Russet Pearl metal panel (~#9A5A3C)
    "cds_trim": (110, 122, 128),     # blue-grey trim (~#6E7A80)
    "cds_soffit": (150, 146, 140),   # cantilever undersides (pale, but always in shade)
    "cds_gap": (34, 32, 32),         # the shadow gap where each block sits on the one below
    "cds_terrace": (100, 136, 70),   # planted terrace
    "cds_shrub": (62, 106, 54),
    "cds_pent": (196, 198, 196),     # rounded rooftop penthouse
    "cds_doorframe": (40, 44, 48),   # entrance door frames
    "cds_frame": (84, 90, 94),       # exposed steel of the open-air crown pavilion
})

# ---- Marsh Chapel, arcades and School of Theology flat colours ----
PLAIN.update({
    "chapel_stone": (207, 198, 178),   # smooth Indiana limestone, ~#CFC6B2 (facades.json row 162)
    "chapel_trim": (179, 169, 146),    # darker carved trim, ~#B3A992
    "chapel_slate": (63, 66, 69),      # steep slate roof, ~#3F4245
    "chapel_step": (196, 191, 180),    # granite steps
    "chapel_roof": (112, 112, 110),    # the arcades' flat roofs, seen from above
    "chapel_shrub": (74, 116, 60),     # shrubs in the plaza planters
    "chapel_soil": (92, 78, 62),
    "chapel_pole": (196, 198, 202),    # plain metal flagpole
    "chapel_granite": (176, 176, 172), # the plaza bollards, pale grey granite
    "chapel_frame": (48, 50, 54),      # notice board case
    "chapel_panel": (232, 230, 220),   # its blank panel
})

# ---- Warren Towers flat colours ----
PLAIN.update({
    "warren_pier": band_average(B_WARREN_2, 0, 128), "warren_trim": WARREN_TRIM,
    "warren_roof": (90, 90, 88), "warren_soffit": (200, 202, 202), "warren_frame": (54, 56, 60),
    "warren_rib_pale": WARREN_PIER, "warren_terra": WARREN_TERRA,
    "warren_terra_cap": (172, 92, 54), "warren_crimson": WARREN_CRIMSON,
    "warren_glass": (52, 62, 74), "warren_canopy": (204, 206, 204), "warren_post": (120, 124, 128),
})

# ---- CAS and Charles Hayden Memorial flat colours ----
PLAIN.update({
    "cas_lime": (200, 191, 171),   # smooth Indiana limestone, #C8BFAB
    "cas_trim": (172, 163, 142),   # copings, mouldings, base course, #ACA38E
    "cas_metal": (42, 42, 40),     # metal casements and doors, #2A2A28
    "cas_roof": (74, 75, 78),      # flat roofs, #4A4B4E
    "cas_louvre": (78, 112, 92),   # green belfry louvres on the east (CAS) tower
    "cas_void": (30, 30, 30),      # the dark behind pierced tracery
})

# ---- George Sherman Union flat colours ----
PLAIN.update({
    "gsu_concrete": (168, 164, 156), "gsu_reveal": (142, 138, 130), "gsu_frame": (42, 44, 46),
    "gsu_paving": (176, 150, 132), "gsu_crimson": (152, 28, 40),
})

# ---- West-end landmarks (StuVi, Agganis, Fenway, One Kenmore) flat colours ----
PLAIN.update({
    "west_crimson": (150, 30, 42), "west_blue": (38, 72, 140), "west_green": (36, 112, 72),  # Agganis banners
    "west_pole": (78, 80, 84),       # their angled flagpoles
    "west_panel": (226, 226, 220),   # Fenway's blank advertising panels
    "west_steel": (62, 66, 72),      # Fenway's open steel on Lansdowne Street
})

# ---- Ordinary street types flat colours (survey b5 8a / 8b, inferred from material names) ----
PLAIN.update({
    "ord_cream": ORD_CREAM,            # auto-row coping, pilasters, panels, #E0D8C4
    "ord_steel": ORD_STEEL,            # roller doors, #3A3A38
    "ord_iron": (30, 28, 26),          # area railings, flat black (#1A1A1A to #241E1A)
    "ord_brownstone": (110, 83, 65),   # stoops, bow bases, #6E5341
    "ord_fascia_red": (140, 47, 40),   # blank shop fascias as colour fields, no names
    "ord_fascia_blue": (31, 58, 95),
    "ord_fascia_char": (46, 46, 46),
})

CORNICE_MAT = {"stone": "trim_stone", "brown": "trim_brown", "white": "trim_white", "metal": "trim_metal",
               "concrete": "trim_concrete"}
# Textured facade materials share the atlas; small tints vary neighbouring buildings.
FACADE_TINTS = [(255, 255, 255), (238, 233, 226), (252, 242, 230), (230, 231, 236)]
GLASS_TINTS = [(255, 255, 255), (232, 242, 250)]
# Named tints for particular buildings: buff sandstone (the Castle), grey precast (NEIDL),
# deeper red brick, sun-faded brick.
EXTRA_TINTS = {"facade_sand": (255, 236, 196), "facade_grey": (226, 228, 230), "facade_deep": (226, 206, 198),
               "facade_faded": (255, 240, 228)}


def srgb_to_linear(c):
    c = c / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


# ---- facade pass, rows ---------------------------------------------------------------------
# Plain materials of the rows agent, names prefixed row_ (docs/plan-facade-pass.md).
# Only that agent edits between this line and the closing brace.
PLAIN.update({
    "row_trim_brown": (132, 100, 82),   # sills, lintels, cornices on brownstone fronts
    "row_trim_lime": (188, 180, 162),   # the same on limestone fronts
    "row_trim_s": (196, 187, 168),      # 468-474 Comm Ave south: pale stone trim, #C4BBA8 (facades.json)
    "row_trim_n": (139, 127, 108),      # 471-479 Comm Ave north: sandstone trim, #8B7F6C (facades.json)
    "row_trim_468": (168, 155, 134),    # 468's limestone trim, #A89B86 (facades.json deviation)
    "row_trim_475": (184, 180, 168),    # 475's pale stone trim, #B8B4A8 (facades.json deviation)
    "row_door_black": (32, 32, 34), "row_door_green": (38, 60, 48), "row_door_red": (94, 36, 32),
    "row_panel": (66, 58, 52),          # raised door panels, a shade off the leaf
    "row_area": (92, 88, 82),           # the areaway floor between the house and its railing
    "row_shrub": (70, 104, 58),         # low shrubs in the planted strip / forecourt
    "row_copper": (95, 140, 123),       # green-patinated copper turret caps, #5F8C7B (8c)
    "row_awning": (40, 40, 44),         # 475's dark fabric awning
    "row_pot": (150, 96, 72),           # chimney pots
})


# ---- facade pass, blocks ---------------------------------------------------------------------
# Plain materials of the blocks agent, names prefixed blk_ (docs/plan-facade-pass.md).
# Only that agent edits between this line and the closing brace.
PLAIN.update({
    "blk_granite": (138, 138, 134),     # base courses, plinths, steps (granite #8A8C8A / #8E9093, b5 8a, 8c)
    "blk_frame": (46, 46, 46),          # storefront frames and mullions, dark slim (#2E2E2E, facades.json terrace)
    "blk_frame_white": (238, 236, 230), # white-painted window frames (Myles Standish floors 3-9, b5 10)
    "blk_bulkhead": (58, 58, 56),       # storefront bulkheads (#3A3A38, b5 8a Type E)
    "blk_sign": (50, 50, 48),           # blank sign bands, as flat colour fields: never lettered
    "blk_sign_red": (140, 47, 40),
    "blk_sign_blue": (31, 58, 95),
    "blk_sign_green": (46, 72, 60),
    "blk_leaf": (60, 44, 36),           # panelled door leaves
    "blk_panel": (78, 60, 50),          # their raised panels
    "blk_service": (96, 108, 100),      # flush painted metal service doors, grey-green (facades.json row 9)
    "blk_slat": (72, 72, 70),           # roller-door slats
    "blk_iron": (28, 28, 28),           # security grilles and tie rods (#1C1C1C)
    "blk_vent": (150, 152, 154),        # roof vents and hoods
    "blk_unit": (184, 186, 184),        # condensing units
    "blk_copper": (94, 127, 110),       # patinated copper lanterns (#5E7F6E, CFA, b5 8b)
    "blk_relief": (214, 207, 192),      # blank relief panels (BU Academy #D6CFC0, b5 10)
    "blk_gfrc": (142, 142, 139),        # CILSE's grey floor-line cuts (#8E8E8B, b5 8a)
    "blk_band": (216, 210, 196),        # Myles Standish's limestone band (#D8D2C4, b5 10)
    "blk_cornice_dark": (78, 70, 64),   # shallow dark cornice band (facades.json Newbury terrace)
})


# ---- facade pass, landmarks-a ---------------------------------------------------------------------
# Plain materials of the landmarks-a agent, names prefixed lma_ (docs/plan-facade-pass.md).
# Only that agent edits between this line and the closing brace.
PLAIN.update({
    "lma_gold": (204, 164, 72),      # Marsh Chapel's gold doors (the B_CHAPEL_2 paint)
    "lma_gold_dk": (160, 122, 48),   # their rails, stiles and mouldings
    "lma_metal": (44, 46, 50),       # door pulls, handrails, glazing bars (dark bronze / steel)
    "lma_wood_dk": (58, 42, 30),     # rails of dark timber doors
})


# ---- facade pass, landmarks-b ---------------------------------------------------------------------
# Plain materials of the landmarks-b agent, names prefixed lmb_ (docs/plan-facade-pass.md).
# Only that agent edits between this line and the closing brace.
PLAIN.update({
    "lmb_frame_pale": (206, 204, 196),   # Warren's tower window frames, pale anodised aluminium
    "lmb_frame_dark": (46, 48, 52),      # storefront, door and curtain-wall frames, dark bronze
    "lmb_door_glass": (38, 46, 56),      # glass in door leaves
    "lmb_steel": (150, 154, 158),        # posts, push bars, kick plates, rails
    "lmb_precast": (214, 208, 194),      # sills, heads and copings in pale precast / cast stone
    "lmb_rubber": (40, 40, 40),          # expansion joints, mats, the lines between door planks
    "lmb_iron": (34, 32, 30),            # door ironwork
})

# ---- photonics-metcalf-hojo flat colours ----
PLAIN.update({
    "photonics_concrete": (166, 162, 154),     # Photonics' concrete bands and caps, #A6A29A (b5 8b row 159)
    "photonics_granite": (142, 142, 136),      # its granite entry stairs, #8E8E88 (b5 10)
    "photonics_frame": (62, 66, 72),           # dark window and door frames (colour ESTIMATE)
    "photonics_sign": (30, 34, 40),            # the dark panel behind the entrance's lit band (no lettering)
    "photonics_trim": (185, 175, 162),         # Metcalf trim, #B9AFA2 (b5 10, inferred)
    "photonics_hvac": (154, 154, 150),         # Metcalf's rooftop HVAC box, #9A9A96 (b5 10, inferred)
    "photonics_louvre": (118, 118, 114),       # its louvre blades, a shade darker
    "photonics_pipe": (46, 125, 79),           # Metcalf's atrium pipes, #2E7D4F (b5 8a, READ)
    "photonics_atrium": (50, 56, 62),          # the atrium's dim interior behind the glazing
    "photonics_steel": (66, 68, 72),           # atrium mullions, canopy steel
    "photonics_spandrel": (184, 178, 166),     # HoJo spandrels, #B8B2A6 (b5 8a, ESTIMATE, unsourced)
    "photonics_deck": (168, 166, 159),         # HoJo deck edges and columns, #A8A69F (b5 8a, ESTIMATE)
    "photonics_glass": (54, 66, 74),           # HoJo ribbon glass, #36424A (b5 8a, ESTIMATE)
    "photonics_deck_floor": (92, 92, 90),      # parking deck asphalt
    "photonics_deck_soffit": (138, 136, 130),  # underside of the deck slabs
    "photonics_deck_core": (70, 70, 68),       # the dim enclosed core behind the open decks
    "photonics_mullion": (72, 74, 78),         # HoJo window mullions
})


# ---- morse-cfa-booth flat colours ----
# Morse Auditorium, College of Fine Arts and Booth Theatre (landmark_morse, landmark_cfa,
# landmark_booth). Colours from the survey (b5 8a row 102, 8b Type D and row 175), names prefixed morse_.
PLAIN.update({
    "morse_marble": (216, 213, 204),     # Morse: salvaged white marble, #D8D5CC (b5 8a, ESTIMATE colour)
    "morse_marble_dk": (190, 186, 176),  # its base course and the shade side of mouldings
    "morse_reveal": (172, 168, 158),     # window reveals and soffits in marble, in shade
    "morse_vine": (78, 107, 60),         # heavy vine, #4E6B3C (b5 8a)
    "morse_vine_dk": (58, 84, 46),       # the vine's darker, deeper clumps
    "morse_copper": (111, 143, 122),     # patinated copper dome, #6F8F7A (b5 8a)
    "morse_copper_dk": (88, 118, 100),   # its ribs and the drum cornice
    "morse_glass": (40, 48, 58),         # window glass in the deep marble openings
    "morse_frame": (56, 54, 50),         # dark bronze window frames and door frames
    "morse_cfa_buff": (191, 174, 146),   # CFA: buff masonry, #BFAE92 (b5 8b Type D)
    "morse_cfa_trim": (220, 211, 191),   # its cast-stone / terracotta Gothic trim, #DCD3BF
    "morse_cfa_copper": (94, 127, 110),  # patinated copper lanterns, #5E7F6E
    "morse_cfa_steel": (58, 58, 56),     # steel window frames and mullions, #3A3A38 (b5 8b auto row)
    "morse_cfa_lamp": (226, 214, 176),   # lantern glass by day
    "morse_booth_uhpc": (203, 184, 154), # Booth: UHPC scrim frame, #CBB89A (b5 8b row 175)
    "morse_booth_uhpc_dk": (122, 110, 94),  # the shade behind its scrim ribs
    "morse_booth_alu": (138, 143, 147),  # colour-shifting aluminium, base tone #8A8F93
    "morse_booth_alu_warm": (168, 154, 134),  # its warm shift, #A89A86
    "morse_booth_alu_cool": (118, 131, 140),  # its cool shift, #76838C
    "morse_booth_ipe": (107, 74, 50),    # Ipe wood on the south side, fresh #6B4A32
    "morse_booth_ipe_dk": (82, 56, 38),  # the shadow lines between its boards
    "morse_booth_ipe_old": (138, 131, 120),  # weathered Ipe, #8A8378 (the louvres)
    "morse_booth_glass": (69, 85, 92),   # the leaning north glass wall, #45555C
    "morse_booth_mullion": (52, 56, 60), # its mullions and transoms
})


# ---- myles-academy-sargent-cilse flat colours ----
PLAIN.update({
    "myles_roof_white": (228, 228, 222),  # Myles Standish's flat white roof (2016-18 heat-island measure, b5 8c; READ)
    "myles_copper": (166, 96, 60),        # CILSE's copper panel soffit, #A6603C (b5 8a; colour ESTIMATE)
    "myles_gfrc": (207, 203, 194),        # CILSE's GFRC fins and courtyard panels, #CFCBC2 (b5 8a; ESTIMATE)
    "myles_gfrc_cut": (142, 142, 139),    # their grey floor-line cuts, #8E8E8B (b5 8a; ESTIMATE)
    "myles_relief": (214, 207, 192),      # BU Academy's carved limestone panels, #D6CFC0 (b5 10; ESTIMATE)
    "myles_relief_dk": (188, 180, 164),   # the shade behind and in its relief, #BCB4A4 (b5 10; ESTIMATE)
})

# ---- kenmore flat colours ----
# Kenmore Square (the Buckminster, 497 Comm Ave, the busway canopy). Colours from the survey's hex
# values (b5 8a row 84: all ESTIMATE from material names) where it gives them.
PLAIN.update({
    "kenmore_lime": (220, 213, 198),     # the Buckminster's limestone ornament, #DCD5C6
    "kenmore_stucco": (207, 201, 188),   # imitation-stucco panels on its plain back face, #CFC9BC
    "kenmore_board": (112, 104, 94),     # the boarded Beacon St entrance (a blank panel)
    "kenmore_steel": (188, 192, 196),    # the canopy's stainless ribs (no colour in the survey)
    "kenmore_glass_under": (200, 216, 222),  # the canopy glass seen from below: pale, as the sky through it
})

# ---- rows flat colours ----
# Row houses, second detail pass (b5 8a "Detail rules across all types"; 8a Type A trim notes).
# Every hex is inferred from a named material or finish (ESTIMATE), as the survey gives it.
PLAIN.update({
    "rows_paint_white": (242, 239, 230),  # painted trim on Colonial / Federal Revival fronts, white or light, #F2EFE6
    "rows_paint_earth": (74, 59, 44),     # painted trim on European Revival fronts, dark earth, #4A3B2C
    "rows_brick_dark": (126, 58, 44),     # overburnt header brick of a corbelled cornice, #7E3A2C
    "rows_shutter_green": (47, 68, 54),   # shutters (no hex in the survey): a dark green, flat
    "rows_shutter_black": (36, 36, 38),   # and flat black, like the ironwork
})


# ---- shops-auto flat colours ----
# Plain materials of the shops / auto-row agent (detail wave 2), names prefixed shops_.
PLAIN.update({
    "shops_soffit": (82, 80, 76),        # the ceiling of a recessed shop or showroom entry (ESTIMATE)
    "shops_floor": (150, 148, 142),      # the recess floor, a pale concrete threshold (ESTIMATE)
    "shops_rtu": (176, 178, 174),        # packaged rooftop units, galvanised grey (ESTIMATE)
    "shops_fan": (54, 56, 58),           # their fan openings and louvres
})

# ---- east-sheets flat colours ----
# The facade sheets east of Kenmore (refs/survey/facades.json: eye-sampled hex values, "starting
# points, not measurements"). Colours the sheets do not give are marked ESTIMATE.
PLAIN.update({
    "east_sandstone": (176, 161, 136),   # 471-479 Comm Ave north: buff to tan sandstone ashlar, #B0A188
    "east_sandstone_dk": (150, 136, 113),  # its rusticated basement's joints, a shade darker (ESTIMATE)
    "east_lime_468": (201, 191, 172),    # 468 Comm Ave: limestone front, #C9BFAC
    "east_lime_475": (213, 211, 204),    # 475 Comm Ave: pale limestone or painted stone, #D5D3CC
    "east_frame_n": (38, 38, 38),        # 471-479 window frames, #262626 (475's #242424 alike)
    "east_frame_white": (232, 230, 224),  # 531 Newbury St window frames, #E8E6E0
    "east_roof": (74, 74, 72),           # flat roofs, #4A4A48 (468-474) and #4A4745 (531 Newbury)
    "east_ac": (168, 170, 166),          # through-wall AC units (no colour in the sheets: ESTIMATE)
})

# ---- named-west flat colours ----
# Plain materials of the named buildings from Wheelock west (refs/survey/b5 8a, 8b, 10), prefixed
# named_. Hex values as the survey gives them; it marks most of them ESTIMATE or inferred.
PLAIN.update({
    "named_whk_stone": (217, 210, 196),     # [100] Wheelock, Type A/C limestone trim #D9D2C4 (8a, ESTIMATE hex)
    "named_whk_sash": (242, 239, 230),      # [100] painted window trim, white or light #F2EFE6 (8a Type A)
    "named_pbr_screen": (154, 84, 64),      # [109] Physics / Biology rooftop screen #9A5440 (8a: unsourced)
    "named_sto_casement": (74, 80, 72),     # [143] Stone Science metal casements #4A5048 (8b)
    "named_sto_reveal": (168, 160, 144),    # [143] Stone Science reveals #A8A090 (8b)
    "named_ful_flute": (175, 168, 150),     # [174] Peter Fuller Building, pilaster fluting #AFA896 (8b)
    "named_cgs_trim": (201, 192, 176),      # [183] CGS cast-stone trim #C9C0B0 (b5 10, inferred from the type)
})


def material_defs():
    mats = []
    for i, t in enumerate(FACADE_TINTS):
        mats.append({"name": f"facade_{i}", "color": t, "texture": True, "rough": 0.88, "metal": 0.0})
    for name, t in EXTRA_TINTS.items():
        mats.append({"name": name, "color": t, "texture": True, "rough": 0.88, "metal": 0.0})
    for i, t in enumerate(GLASS_TINTS):
        mats.append({"name": f"glassfacade_{i}", "color": t, "texture": True, "rough": 0.38, "metal": 0.15})
    for name, c in PLAIN.items():
        rough, metal = 0.9, 0.0
        if name in ("roof_metal", "mech", "trim_metal"):
            rough, metal = 0.55, 0.25
        if name in ("glass_dark", "wall_glass"):
            rough, metal = 0.35, 0.1
        mats.append({"name": name, "color": c, "texture": False, "rough": rough, "metal": metal})
    return mats


MATERIALS = material_defs()
# Lit windows: black base, warm emissive. Drawn as a separate mesh the layer shows at dusk/night.
# Lit windows: black base, emissive glow, one mesh per campus. Every window quad's TEXCOORD_0 holds
# its schedule, (on hour, off hour) on a 12..36 h axis (so 26 = 2 AM); buildings.ts switches them
# with a clock uniform in the shader, so lights come on and go off smoothly as the sim time moves.
LIT_MATERIALS = [
    {"name": "lit_warm", "color": (0, 0, 0), "emissive": (236, 170, 104), "texture": False, "rough": 1.0, "metal": 0.0},
    {"name": "lit_soft", "color": (0, 0, 0), "emissive": (240, 204, 150), "texture": False, "rough": 1.0, "metal": 0.0},
    {"name": "lit_neutral", "color": (0, 0, 0), "emissive": (232, 228, 210), "texture": False, "rough": 1.0, "metal": 0.0},
    {"name": "lit_cool", "color": (0, 0, 0), "emissive": (200, 214, 236), "texture": False, "rough": 1.0, "metal": 0.0},
]
DATA_UV = {m["name"] for m in LIT_MATERIALS}
MAT_INDEX = {m["name"]: i for i, m in enumerate(MATERIALS)}
TEXTURED = {m["name"] for m in MATERIALS if m["texture"]}


def h32(s):
    return int(hashlib.md5(s.encode()).hexdigest()[:8], 16)


# ------------------------------------------------------------------------------------------------
# Mesh builder (model space: x east, y up, z south)
# ------------------------------------------------------------------------------------------------

class Prim:
    def __init__(self, textured):
        self.pos = array.array("f")
        self.nrm = array.array("f")
        self.uv = array.array("f") if textured else None
        self.idx = array.array("I")
        self.n = 0
        # vertex count of each block face() / flat() appended, in order: lets write_detail_bin
        # store a fan as its vertex count alone (a block nothing recorded is written as triangles)
        self.polys = array.array("I")


class Mesh:
    """Geometry by material. `mesh.detail` is a second Mesh with the same methods, for small facade
    pieces that only matter up close (window frames and reveals, sills, lintels, door surrounds,
    railings, brackets). Big shapes that make the silhouette (cornices, bays, stoops, canopies)
    stay on the mesh itself. main() writes the detail to its own compact file (write_detail_bin,
    public/models/buildings-<campus>-detail.bin; same materials, same atlas); the runtime draws it
    only near the camera (the distance comes from the quality setting), never uses it for
    collision or occlusion, and it casts no shadow."""

    def __init__(self, detail=True):
        self.prims = {}
        self.detail = Mesh(detail=False) if detail else None

    def absorb(self, other):
        """Append every primitive of another Mesh."""
        for mat, q in other.prims.items():
            if not q.n:
                continue
            p = self.prim(mat)
            base = p.n
            p.pos.extend(q.pos)
            p.nrm.extend(q.nrm)
            if p.uv is not None:
                p.uv.extend(q.uv)
            p.idx.extend(i + base for i in q.idx)
            p.n += q.n
            p.polys.extend(q.polys)

    def prim(self, mat):
        p = self.prims.get(mat)
        if p is None:
            p = self.prims[mat] = Prim(mat in TEXTURED or mat in DATA_UV)
        return p

    def face(self, mat, pts, uvs=None):
        """A planar convex polygon (3D points, CCW seen from the front), fan-triangulated."""
        nx = ny = nz = 0.0
        n = len(pts)
        for i in range(n):
            x1, y1, z1 = pts[i]
            x2, y2, z2 = pts[(i + 1) % n]
            nx += (y1 - y2) * (z1 + z2)
            ny += (z1 - z2) * (x1 + x2)
            nz += (x1 - x2) * (y1 + y2)
        L = math.sqrt(nx * nx + ny * ny + nz * nz)
        if L < 1e-9:
            return
        nx, ny, nz = nx / L, ny / L, nz / L
        p = self.prim(mat)
        base = p.n
        for k, q in enumerate(pts):
            p.pos.extend(q)
            p.nrm.extend((nx, ny, nz))
            if p.uv is not None:
                p.uv.extend(uvs[k] if uvs else (0.5, 0.5))
        for k in range(1, n - 1):
            p.idx.extend((base, base + k, base + k + 1))
        p.n += n
        p.polys.append(n)

    def wall(self, mat, a, b, y0, y1, uv=None):
        """Vertical quad over 2D edge a->b (outside is to the right of a->b)."""
        P0, Q0 = (a[0], y0, -a[1]), (b[0], y0, -b[1])
        Q1, P1 = (b[0], y1, -b[1]), (a[0], y1, -a[1])
        if uv:
            u0, u1, v0, v1 = uv  # v0 at y0 (bottom), v1 at y1 (top)
            self.face(mat, [P0, Q0, Q1, P1], [(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
        else:
            self.face(mat, [P0, Q0, Q1, P1])

    def flat(self, mat, rings, y, up=True):
        """Horizontal polygon with holes at height y."""
        pts, tris = triangulate(rings)
        if not tris:
            return
        p = self.prim(mat)
        base = p.n
        for q in pts:
            p.pos.extend((q[0], y, -q[1]))
            p.nrm.extend((0.0, 1.0 if up else -1.0, 0.0))
            if p.uv is not None:
                p.uv.extend((0.5, 0.5))
        for k in range(0, len(tris), 3):
            a, b, c = tris[k], tris[k + 1], tris[k + 2]
            ax, ay = pts[a]
            bx, by = pts[b]
            cx, cy = pts[c]
            ccw = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax) > 0  # CCW in (east, north) = facing up
            if ccw != up:
                b, c = c, b
            p.idx.extend((base + a, base + b, base + c))
        p.n += len(pts)
        p.polys.append(len(pts))

    def sloped(self, mat, poly, height_fn):
        """Triangulated 2D polygon lifted onto a plane (height_fn linear), facing up."""
        pts, tris = triangulate([poly])
        for k in range(0, len(tris), 3):
            tri = [pts[tris[k]], pts[tris[k + 1]], pts[tris[k + 2]]]
            (ax, ay), (bx, by), (cx, cy) = tri
            if (bx - ax) * (cy - ay) - (by - ay) * (cx - ax) < 0:
                tri = [tri[0], tri[2], tri[1]]
            self.face(mat, [(q[0], height_fn(q), -q[1]) for q in tri])

    def box(self, mat, c, eu, hu, hv, y0, y1, top_mat=None, bottom=False):
        """Oriented box: centre c, unit axis eu, half sizes hu (along eu) and hv."""
        ev = (-eu[1], eu[0])
        corners = [(c[0] + sx * hu * eu[0] + sy * hv * ev[0], c[1] + sx * hu * eu[1] + sy * hv * ev[1])
                   for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]  # CCW
        self.prism(mat, corners, y0, y1, top_mat or mat, bottom)

    def prism(self, mat, ring, y0, y1, top_mat=None, bottom=False):
        ring = oriented(ring, True)
        n = len(ring)
        for i in range(n):
            self.wall(mat, ring[i], ring[(i + 1) % n], y0, y1)
        if top_mat:
            self.flat(top_mat, [ring], y1, True)
        if bottom:
            self.flat(mat, [ring], y0, False)

    def pyramid(self, mat, ring, y0, apex):
        ring = oriented(ring, True)
        cx = sum(p[0] for p in ring) / len(ring)
        cy = sum(p[1] for p in ring) / len(ring)
        n = len(ring)
        for i in range(n):
            a, b = ring[i], ring[(i + 1) % n]
            self.face(mat, [(a[0], y0, -a[1]), (b[0], y0, -b[1]), (cx, apex, -cy)])

    def vert_count(self):
        return sum(p.n for p in self.prims.values())


def band_v(band):
    """(v at storey bottom, v at storey top). glTF v=0 is the top row of the image."""
    pad = 0.6 / (BAND_H * NBANDS)
    return ((band + 1) / NBANDS - pad, band / NBANDS + pad)


# ------------------------------------------------------------------------------------------------
# Building selection
# ------------------------------------------------------------------------------------------------

class Building:
    def __init__(self, el, campus):
        self.el = el
        self.ref = f"{el['type']}/{el['id']}"
        self.tags = el.get("tags", {})
        self.name = self.tags.get("name")
        self.campus = campus
        self.rings_ll = element_rings(el)
        self.parts = []
        self.context = False  # scenery (FILL_IN_IDS / CONTEXT_AREAS), not one of BU's buildings
        self.area = None      # the CONTEXT_AREAS entry it was picked for


def is_bu_tagged(tags):
    return any(BU_NAME.search(str(tags.get(k, ""))) for k in ("operator", "owner", "name", "alt_name", "official_name"))


def foreign_operator(tags):
    op = tags.get("operator") or tags.get("owner")
    return bool(op) and not BU_NAME.search(op)


def context_area(pt):
    """The CONTEXT_AREAS entry holding this [lng, lat] point, if any."""
    return next((a for a in CONTEXT_AREAS if point_in_ring(pt, a["ring"])), None)


def footprint_area(ring_ll):
    """Approximate area (m²) of a [lng, lat] ring."""
    k = math.cos(math.radians(ring_ll[0][1]))
    return abs(signed_area([(p[0] * 111320 * k, p[1] * 110540) for p in ring_ll]))


def select_buildings(charles, medical, areas):
    def area_rings(ref):
        return [o for o, _ in areas[ref]]

    def inside(ref, pt):
        return any(point_in_ring(pt, r) for r in area_rings(ref))

    chosen = {}
    parts = []
    for elements, region in ((charles, "charles"), (medical, "medical")):
        for el in elements:
            tags = el.get("tags", {})
            rings = element_rings(el)
            if not rings:
                continue
            ref = f"{el['type']}/{el['id']}"
            if "building" not in tags:
                if tags.get("building:part") and tags["building:part"] not in PART_SKIP:
                    parts.append(el)
                continue
            btype = tags["building"]
            c = ring_centroid(rings[0][0])
            if region == "medical":
                if not any(inside(a, c) for a in MEDICAL_AREAS):
                    continue
                if foreign_operator(tags):
                    continue
                small_area = inside("way/812987474", c)
                # Untagged institutional blocks on the BU campus area (BioSquare, 670/650 Albany...)
                local = [(p[0] * 82000, p[1] * 111000) for p in rings[0][0]]
                big_block = (btype == "yes" and abs(signed_area(local)) > 900 and tags.get("amenity") != "parking"
                             and "East Brookline" not in tags.get("addr:street", "") and not tags.get("name", "").startswith("Hampton"))
                if not (btype in ("university", "college", "dormitory") or is_bu_tagged(tags) or ref in MEDICAL_EXTRA
                        or small_area or big_block):
                    continue
                campus = "medical"
            else:
                in_fenway = any(inside(a, c) for a in FENWAY_AREAS)
                in_main = inside(BU_MAIN, c)
                bu = ((in_fenway or in_main or is_bu_tagged(tags) or ref in EXTRA_IDS) and not foreign_operator(tags)
                      and not (btype in HOUSE_TYPES and "Bay State Road" not in tags.get("addr:street", "")))
                area = None
                if not bu and ref not in FILL_IN_IDS:
                    area = context_area(c)
                    if area is None or btype == "roof" or footprint_area(rings[0][0]) < CONTEXT_MIN_AREA:
                        continue
                campus = area["campus"] if area else "fenway" if in_fenway else "charles-river"
            if btype in SKIP_TYPES or tags.get("amenity") in SKIP_AMENITY:
                continue
            if ref not in chosen:
                b = chosen[ref] = Building(el, campus)
                if region == "charles" and not bu:
                    b.context, b.area = True, area
    # building:part pieces belong to the building whose outline holds their centre (BU's first).
    owners = sorted(chosen.values(), key=lambda b: b.context)
    for el in parts:
        rings = element_rings(el)
        c = ring_centroid(rings[0][0])
        for b in owners:
            if b.rings_ll and any(point_in_ring(c, o) for o, _ in b.rings_ll):
                b.parts.append(el)
                break
    return list(chosen.values())


# ------------------------------------------------------------------------------------------------
# Heights
# ------------------------------------------------------------------------------------------------

def num(v):
    if v is None:
        return None
    m = re.match(r"\s*([0-9.]+)", str(v))
    return float(m.group(1)) if m else None


DEFAULT_LEVELS = {"dormitory": 4, "apartments": 4, "residential": 4, "house": 4, "university": 4, "college": 4,
                  "retail": 2, "commercial": 2, "church": 4, "boathouse": 2, "grandstand": 2, "parking": 4,
                  "office": 5, "hotel": 5, "roof": 1, "bridge": 3}


def tag_height(tags, parent=None):
    """(height m, levels, min_height m) from OSM tags; falls back to the parent's or type defaults."""
    h = num(tags.get("height"))
    lv = num(tags.get("building:levels"))
    mh = num(tags.get("min_height")) or 0.0
    if h is None and lv is not None:
        per = METRES_PER_LEVEL
        if tags.get("building") in ("dormitory", "apartments", "residential", "hotel") and lv >= 10:
            per = 3.1  # high-rise housing has lower storeys than classroom buildings
        h = lv * per
    if h is None and parent is not None:
        h = parent[0]
        lv = lv or parent[1]
    if h is None:
        lv = DEFAULT_LEVELS.get(tags.get("building", ""), 3)
        h = lv * METRES_PER_LEVEL
    if lv is None:
        lv = max(1, round((h - mh) / METRES_PER_LEVEL))
    return h, lv, mh


# ------------------------------------------------------------------------------------------------
# Styles per building
# ------------------------------------------------------------------------------------------------

# Hand-curated styles for buildings whose OSM tags don't say what they're made of.
STYLE_BY_ID = {
    # Collegiate gothic limestone around Marsh Plaza
    "way/1007090939": "gothic", "way/1007090937": "gothic", "way/1007090933": "gothic",
    "way/1007090940": "limestone", "way/1007090941": "limestone", "way/29922737": "limestone",
    "way/337210330": "limestone", "way/29680728": "limestone", "way/822625894": "limestone",
    "way/29887049": "gothic", "way/485223500": "limestone",
    # School of Social Work, 264-270 Bay State Rd: two brick terrace houses (b5 8b Type B), not limestone
    "way/29631663": "rowbrick", "way/822626746": "rowbrick",
    # Glass and steel
    "way/277434241": "cds", "way/29927783": "glass", "way/155291470": "glass", "way/337489367": "glass",
    "way/697017104": "glass", "way/697017102": "glass", "way/697017103": "glass", "way/825285416": "glass",
    "way/102385045": "glass", "way/29513001": "glass", "way/1188211556": "brick", "way/212124942": "glass",
    "way/29888004": "glass",
    # Concrete (brutalism and its neighbours)
    "relation/20512578": "concrete", "way/485223499": "concrete", "way/316156067": "concrete",
    "way/277435862": "concrete", "way/29904697": "concrete", "way/1160558564": "concrete",
    "way/29650907": "concrete", "way/29638497": "concrete",
    # Sert's modernist banded boxes
    "way/130209089": "modern", "way/130209090": "modern", "way/29579939": "modern",
    # Mid-century buff brick
    "way/29889456": "buff", "way/813732836": "buff", "way/29680668": "buff", "way/242272535": "buff",
    "way/29557600": "brick", "way/29863053": "buff", "way/1007090933x": "buff",
    # Metal sheds
    "way/29930171": "metal", "way/29680684": "metal",
}
LANDMARKS = {
    "way/277434241": "cds", "way/1007090937": "chapel", "relation/20512578": "warren",
    "way/29927783": "stuvi", "way/155291470": "stuvi", "way/102384832": "arena",
    "way/256604722": "questrom", "way/1026274040": "garage", "way/29887049": "castle", "way/1007090933": "theology",
    "way/1007090939": "cas", "way/130209089": "mugar", "way/130209090": "gsu", "way/485223499": "lawtower",
    "relation/18354422": "ballpark",  # Fenway Park (a context building: scenery)
    "way/1188211556": "whoop",  # One Kenmore Square, WHOOP HQ (scenery; its rooftop sign is in the app)
}
ROWHOUSE_STREETS = ("Bay State Road", "Buswell Street", "Park Drive", "Mountfort Street", "Beacon Street",
                    "Euston Street", "Ivy Street", "Saint Mary's Street", "Raleigh Street", "Deerfield Street",
                    "Commonwealth Avenue", "Carlton Street", "Pilgrim Road", "Riverway")


def colour_style(c):
    c = c.lower().strip()
    named = {"white": "limestone", "beige": "buff", "cream": "limestone", "grey": "concrete", "gray": "concrete",
             "brown": "brownstone", "red": "brick", "darkred": "brick", "maroon": "brick", "tan": "buff",
             "yellow": "buff", "blue": "glass", "lightblue": "glass", "black": "glass", "silver": "metal"}
    if c in named:
        return named[c]
    m = re.match(r"#?([0-9a-f]{6})$", c)
    if not m:
        return None
    r, g, b = (int(m.group(1)[i:i + 2], 16) for i in (0, 2, 4))
    if b > r + 15:
        return "glass"
    if max(r, g, b) - min(r, g, b) < 25:
        return "limestone" if r > 170 else "concrete"
    return "brick" if r > g + 40 else "buff"


def style_for(b, area, levels):
    tags = b.tags
    if b.ref in STYLE_BY_ID:
        return STYLE_BY_ID[b.ref]
    mat = tags.get("building:material", "").lower()
    if mat:
        s = {"brick": "brick", "stone": "limestone", "limestone": "limestone", "sandstone": "brownstone",
             "glass": "glass", "concrete": "concrete", "metal": "metal", "steel": "glass", "wood": "wood",
             "timber_framing": "wood", "plaster": "limestone"}.get(mat)
        if s:
            if s == "brick" and is_rowhouse(b, area, levels):
                return "rowbrick"
            return s
    col = tags.get("building:colour")
    if col and colour_style(col):
        return colour_style(col)
    if tags.get("building") in ("boathouse",):
        return "wood"
    if is_rowhouse(b, area, levels):
        k = h32(b.ref) % 20
        if "Bay State Road" in tags.get("addr:street", ""):
            return "brownstone" if k < 7 else "rowlime" if k < 9 else "rowbrick"
        return "brownstone" if k < 4 else "rowbrick"
    if b.campus == "medical":
        return ("brick", "concrete", "buff", "brick", "glass")[h32(b.ref) % 5]
    if b.context:
        # The city around campus: mostly brick, some buff brick, limestone and precast; taller
        # blocks lean to buff, concrete and the odd glass front.
        k = h32(b.ref + "s") % 20
        if tags.get("building") == "parking":
            return "concrete"
        if levels >= 7:
            return "buff" if k < 6 else "brick" if k < 12 else "concrete" if k < 16 else "limestone" if k < 19 else "glass"
        return "brick" if k < 11 else "buff" if k < 15 else "limestone" if k < 18 else "concrete"
    if tags.get("building") in ("retail", "commercial"):
        return "brick"
    return "brick" if h32(b.ref) % 7 else "buff"


def is_rowhouse(b, area, levels):
    street = b.tags.get("addr:street", "")
    return (area < 650 and levels <= 6 and any(s in street for s in ROWHOUSE_STREETS)
            and b.tags.get("building") in ("apartments", "dormitory", "residential", "house", "yes", "university"))


# ------------------------------------------------------------------------------------------------
# The generic building
# ------------------------------------------------------------------------------------------------

WALL_OUT = 0.3      # model walls sit this far outside the OSM footprint
ROOF_UP = 0.5       # and the roof this far above the height Mapbox extrudes
# Optional extra clearance per metre of height. Not needed: buildings.ts gives the layer a polygon
# offset that matches the depth step Mapbox applies to its own buildings.
OUT_PER_M = 0.0
UP_PER_M = 0.0


def wall_out(top):
    return WALL_OUT + OUT_PER_M * max(0.0, top)


def roof_up(top):
    return ROOF_UP + UP_PER_M * max(0.0, top)


class Ctx:
    """Per-campus lookups: every OSM footprint (to find party walls) and the street network."""

    def __init__(self, frame, all_footprints, streets):
        self.frame = frame
        self.cell = 40.0
        self.grid = {}
        for key, rings in all_footprints:
            xs = [p[0] for p in rings[0]]
            ys = [p[1] for p in rings[0]]
            for gx in range(int(math.floor(min(xs) / self.cell)), int(math.floor(max(xs) / self.cell)) + 1):
                for gy in range(int(math.floor(min(ys) / self.cell)), int(math.floor(max(ys) / self.cell)) + 1):
                    self.grid.setdefault((gx, gy), []).append((key, rings))
        self.streets = streets  # [(name, [(x, y), ...])]
        self.lit = None
        self.floor_plans = {}
        self.heights = {}
        # The visible massing of the building being built: (raw ring, base, top of its walls or
        # parapet), one per volume or tower. Written to the manifest as `volumes` so the app's
        # crowd glow can trace the model's real shape (see massing_entries).
        self.massing = []
        # A landmark that replaces one of the base map's own 3D models sets the ring (local metres)
        # to hide that model under (written to the manifest as `clip`).
        self.clip = None
        # A landmark with floodlights (Fenway Park) sets their glow points, schedule and the lit
        # field's outline (written to the manifest as `floodlights`, for the fields layer).
        self.floodlights = None
        # A landmark with seats (Fenway Park) lists its seat rows (written to the manifest as
        # `seating`, for the app to seat event crowds in).
        self.seating = None
        # The building's shopfront, if it has one: top of the shop storey (m) and the edge carrying
        # its canopy, if any (written to the manifest as `storefront`, for make_signs.py).
        self.storefront = None

    def record(self, ring, base, top):
        self.massing.append((ring, max(0.0, base), top))

    def footprint_at(self, p, exclude=()):
        for key, rings in self.grid.get((int(math.floor(p[0] / self.cell)), int(math.floor(p[1] / self.cell))), ()):
            if key in exclude:
                continue
            if poly_contains(rings, p):
                return key
        return None

    def nearest_street(self, p, name=None):
        best = (1e9, None)
        for sname, line in self.streets:
            if name and sname != name:
                continue
            for a, b in zip(line, line[1:]):
                if abs(a[0] - p[0]) > 150 and abs(b[0] - p[0]) > 150:
                    continue
                d, q = point_seg_dist(p, a, b)
                if d < best[0]:
                    best = (d, q)
        return best


class Volume:
    """One extruded piece of a building: footprint rings (raw OSM, local metres), base and top."""

    def __init__(self, key, rings, base, top, levels, style, roof="flat", party=True, ground=True):
        self.key = key
        self.rings = rings
        self.base = base
        self.top = top
        self.levels = levels
        self.style = style
        self.roof = roof
        self.party = party
        self.ground = ground and base < 0.5
        self.door = True
        self.cornice = True
        self.parapet = 0.9
        self.mech = True
        self.bays = False
        self.stoop = False
        self.chimneys = False
        self.mansard = 2.6
        self.roof_mat = None
        self.fascia = False
        self.merlons = False
        self.terrace = False
        self.lit_share = 0.3
        self.use = "office"    # how it's lit after dark: see light_windows
        self.library_floors = ()  # floors lit late like a library (Pardee Library in Questrom)
        self.bands = None      # (upper, ground) band override for a specific building
        self.tint = None       # facade material override, e.g. "facade_3"
        self.fins = None       # (spacing m, depth m, width m, material, from y or None, to y or None)
        self.arcade = None     # pier spacing along street fronts, e.g. 4.5
        self.rail = False      # glass terrace railing instead of a parapet
        self.facing_bands = None  # (north/south band, east/west band)
        self.top_band = None   # a different top storey (glazed crowns, attic floors)
        self.canopy = False    # a street canopy over the shopfronts


def storey_lines(v, y0, y1):
    n = max(1, int(v.levels))
    if n == 1:
        return [y0, y1]
    g = (y1 - y0) / n
    if v.ground and v.style not in ("brownstone", "rowbrick", "rowlime", "wood"):
        g = min(5.0, g * 1.25)
    ys = [y0, y0 + g]
    rest = (y1 - ys[1]) / (n - 1)
    for k in range(1, n):
        ys.append(ys[1] + rest * k)
    ys[-1] = y1
    return ys


def facade_mats(v):
    upper, ground, bay, family, cornice = STYLES[v.style]
    if v.bands:
        upper, ground = v.bands[0], v.bands[1]
        if len(v.bands) > 2:
            bay = v.bands[2]
    glassy = family == "glass"
    tints = GLASS_TINTS if glassy else FACADE_TINTS
    mat = v.tint or ("glassfacade_" if glassy else "facade_") + str(h32(v.key) % len(tints))
    return upper, ground, bay, family, cornice, mat


def edge_list(ring):
    n = len(ring)
    return [(ring[i], ring[(i + 1) % n]) for i in range(n)]


def build_walls(mesh, v, ctx, rings_o, y0, y1, exclude):
    """Textured storeys on every edge; party walls (against a neighbouring building) stay blank."""
    upper, ground, bay, family, _, mat = facade_mats(v)
    ys = storey_lines(v, y0, y1)
    info = []
    for ri, (raw, out) in enumerate(zip(v.rings, rings_o)):
        n = len(raw)
        for i in range(n):
            a, b = out[i], out[(i + 1) % n]
            ra, rb = raw[i], raw[(i + 1) % n]
            L = dist(a, b)
            if L < 0.05:
                continue
            nrm = right_normal(ra, rb)
            mid = ((ra[0] + rb[0]) / 2, (ra[1] + rb[1]) / 2)
            if getattr(v, "edges", None):
                party, neighbour_h, _ = v.edges[ri][i]
            else:
                party, neighbour_h = False, 0.0
                if v.party:
                    for t in (0.5, 0.2, 0.8):
                        probe = (ra[0] + (rb[0] - ra[0]) * t + nrm[0] * 1.2, ra[1] + (rb[1] - ra[1]) * t + nrm[1] * 1.2)
                        key = ctx.footprint_at(probe, exclude)
                        if key:
                            party = True
                            neighbour_h = max(neighbour_h, ctx.heights.get(key, y1))
            info.append({"a": a, "b": b, "ra": ra, "rb": rb, "L": L, "n": nrm, "mid": mid, "party": party, "outer": ri == 0,
                         "st": []})  # st: the windowed storeys (k, band, y0, y1, bays), for blk_facade
            first = 0
            if party:
                # Blank party wall up to the neighbour's roof; windows again where we rise above it.
                above = [k for k in range(len(ys) - 1) if ys[k] >= neighbour_h + 0.5]
                if not above or y1 - neighbour_h < 4.0:
                    mesh.wall("wall_" + family, a, b, y0, y1)
                    continue
                first = above[0]
                mesh.wall("wall_" + family, a, b, y0, ys[first])
            if L < bay * 0.55:
                u0, u1 = BLANK_U
            else:
                u0, u1 = 0.0, float(max(1, round(L / bay)))
            up = upper
            if v.facing_bands:
                up = v.facing_bands[0] if abs(nrm[1]) >= abs(nrm[0]) else v.facing_bands[1]
            for k in range(first, len(ys) - 1):
                band = ground if (k == 0 and v.ground) else up
                if v.top_band is not None and k == len(ys) - 2 and len(ys) > 3:
                    band = v.top_band
                vb, vt = band_v(band)
                mesh.wall(mat, a, b, ys[k], ys[k + 1], (u0, u1, vb, vt))
                if u0 == 0.0:
                    light_windows(ctx, v, band, a, b, ys[k], ys[k + 1], int(u1), nrm, floor=k)
                    info[-1]["st"].append((k, band, ys[k], ys[k + 1], int(u1)))
    return info, ys


# How BU's buildings are used after dark, by use class. Each entry builds schedules for whole floors
# (institutional) or for rooms of 1-3 adjacent windows (housing). Hours are on a 12..36 axis.
def _floor_plan(ctx, v, floor):
    """One schedule per (building volume, floor): shared by every wall of that floor."""
    key = (v.key, floor)
    plan = ctx.floor_plans.get(key)
    if plan is None:
        r = random.Random(h32(f"{v.key}|{floor}"))
        use = v.use
        if floor in v.library_floors:
            use = "library"
        if use == "office":
            lit = r.random() < 0.82
            plan = (lit, 15.0 + r.random() * 2.0, 20.5 + r.random() * 2.0 if r.random() > 0.06 else 23.0 + r.random())
        elif use == "glass":
            plan = (r.random() < 0.9, 15.0 + r.random() * 1.5, 21.0 + r.random() * 2.0)
        elif use == "library":
            plan = (r.random() < 0.92, 15.0, 25.0 + r.random() * 1.5 if floor <= 3 else 22.5 + r.random() * 2.5)
        elif use == "medical":
            plan = (r.random() < 0.85, 15.0, 30.0 if r.random() < 0.25 else 21.0 + r.random() * 5.0)
        elif use == "arena":
            plan = (True, 16.0, 23.0)
        elif use == "church":
            plan = (True, 16.5, 21.0)
        elif use == "venue":  # the Castle: events and the pub in the evening
            plan = (r.random() < 0.85, 16.3, 23.0 + r.random() * 1.5)
        elif use == "retail":
            plan = (True, 15.0, 22.0 + r.random() * 1.5) if floor == 0 else None
        else:
            plan = None
        ctx.floor_plans[key] = plan
    return plan


# Rooms in use after dark, by housing use class ("site": a residence emptied for renovation, where
# only the odd room has a work light on).
ROOM_SHARE = {"cosy": 0.42, "site": 0.1}


def _room_schedule(r, use):
    """A dorm or apartment room: (used, on, off, morning?)."""
    if r.random() > ROOM_SHARE.get(use, 0.78):
        return None
    on = 16.0 + r.random() * 3.5
    x = r.random()
    if x < 0.15:
        off = 21.0 + r.random() * 2.0
    elif x < 0.65:
        off = 23.0 + r.random() * 3.0          # 11 PM - 2 AM
    elif x < 0.92:
        off = 26.0 + r.random() * 2.0          # 2 - 4 AM
    else:
        off = 30.5                             # up all night
    morning = r.random() < (0.12 if use == "cosy" else 0.2)
    return on, off, morning


def light_windows(ctx, v, band, a, b, y0, y1, nbays, nrm, out=0.12, floor=None):
    """Lit-window quads for one storey of one wall, grouped by floor and room, with schedules."""
    rects = WINDOWS.get(band)
    if not rects or ctx.lit is None or v.use == "none" or fixes_lights_own_lit(v, band):
        return
    if floor is None:
        floor = int(max(0.0, y0) // 3.6)
    h = y1 - y0
    plan = _floor_plan(ctx, v, floor)
    rng = random.Random(h32(f"{v.key}|{floor}|{a[0]:.1f},{a[1]:.1f}"))
    housing = plan is None
    mat_inst = {"venue": "lit_warm", "office": "lit_cool", "glass": "lit_cool", "medical": "lit_cool", "library": "lit_neutral",
                "arena": "lit_neutral", "church": "lit_soft", "retail": "lit_soft"}.get(v.use, "lit_neutral")
    # stairwell / corridor column: one bay per long wall stays dimly lit all night in institutions
    stair = rng.randrange(nbays) if (not housing and nbays >= 4 and v.use in ("office", "glass", "library", "medical")) else -1
    room_left = 0
    room = None
    merge = band in CURTAIN_BANDS
    runs = []  # (first bay, last bay, mat, spans) when merging curtain-wall glass into floor plates
    for i in range(nbays):
        if housing:
            if room_left == 0:
                room_left = 1 + rng.randrange(3)
                room = _room_schedule(rng, v.use)
            room_left -= 1
            if room is None:
                continue
            on, off, morning = room
            mat = "lit_warm" if rng.random() < 0.6 else "lit_soft"
            spans = [(on, off)] + ([(29.3 + rng.random() * 0.8, 31.0 + rng.random() * 0.6)] if morning and off < 29 else [])
        else:
            if i == stair:
                spans = [(15.0, 35.9)]
                mat = "lit_neutral"
            elif plan and plan[0] and rng.random() > 0.08:
                spans = [(plan[1] + rng.random() * 0.3, plan[2] + rng.random() * 0.25)]
                mat = mat_inst
            else:
                continue
        if merge:
            if runs and runs[-1][1] == i - 1 and runs[-1][2] == mat and (housing or i != stair) and runs[-1][4]:
                runs[-1][1] = i
            else:
                runs.append([i, i, mat, spans, housing or i != stair])
            continue
        for (x0, py0, x1, py1) in rects:
            _lit_quad(ctx, a, b, nrm, out, (i + x0 / TEX_W) / nbays, (i + x1 / TEX_W) / nbays,
                      y1 - h * py1 / BAND_H, y1 - h * py0 / BAND_H, mat, spans)
    if merge and runs:
        x0 = min(r[0] for r in rects) / TEX_W
        x1 = max(r[2] for r in rects) / TEX_W
        py0 = min(r[1] for r in rects)
        py1 = max(r[3] for r in rects)
        for first, last, mat, spans, _ in runs:
            _lit_quad(ctx, a, b, nrm, out, (first + x0) / nbays, (last + x1) / nbays,
                      y1 - h * py1 / BAND_H, y1 - h * py0 / BAND_H, mat, spans)


# Glass bands whose windows run edge to edge: a lit floor is drawn as one plate per wall.
CURTAIN_BANDS = {B_GLASS, B_CDS, B_CDS_FRIT, B_BLUEGLASS, B_LOBBY, B_MED_BRICK, B_SHOP, B_MODERN, B_SERT}


def _lit_quad(ctx, a, b, nrm, out, t0, t1, ya, yb, mat, spans):
    p0 = (a[0] + (b[0] - a[0]) * t0 + nrm[0] * out, a[1] + (b[1] - a[1]) * t0 + nrm[1] * out)
    p1 = (a[0] + (b[0] - a[0]) * t1 + nrm[0] * out, a[1] + (b[1] - a[1]) * t1 + nrm[1] * out)
    for on, off in spans:
        ctx.lit.wall(mat, p0, p1, ya, yb, (on, on, off, off))


def build_flat_top(mesh, v, rings_o, y_roof, edges, rng):
    """Parapet, cornice lip and roof slab."""
    upper, ground, bay, family, cornice, mat = facade_mats(v)
    trim = getattr(v, "trim_mat", None) or CORNICE_MAT[cornice]
    p = v.parapet
    lip = getattr(v, "lip", None) or (0.15 if family == "glass" else 0.4)
    ch = getattr(v, "cornice_h", None) or (0.35 if family == "glass" else 0.55)
    top = y_roof + p
    edges = getattr(v, "edges", None) or [[(False, 0, False)] * len(r) for r in rings_o]
    rings_c = [offset_ring_var(r, [0.0 if f[2] else lip for f in fl]) for r, fl in zip(rings_o, edges)]
    rings_in = v.rings
    for ro, rc, ri, fl in zip(rings_o, rings_c, rings_in, edges):
        n = len(ro)
        for i in range(n):
            j = (i + 1) % n
            if dist(ro[i], ro[j]) < 0.05 or fl[i][2]:
                continue
            # frieze between the top storey and the cornice
            if top - ch > y_roof:
                mesh.wall("wall_" + family, ro[i], ro[j], y_roof, top - ch)
            if v.cornice:
                if lip >= 0.3 and family != "glass" and not getattr(v, "blk_off", False):   # blocks: a bed moulding under the cornice
                    blk_slab(mesh, trim, ro[i], ro[j], right_normal(ro[i], ro[j]), top - ch - 0.2, top - ch, lip * 0.45,
                             ends=False, top=False, bottom=True)
                mesh.wall(trim, rc[i], rc[j], top - ch, top)
                # soffit under the lip (faces down)
                mesh.face(trim, [(ro[i][0], top - ch, -ro[i][1]), (ro[j][0], top - ch, -ro[j][1]),
                                 (rc[j][0], top - ch, -rc[j][1]), (rc[i][0], top - ch, -rc[i][1])])
                # cap from the lip back to the parapet's inner face
                mesh.face(trim, [(rc[i][0], top, -rc[i][1]), (rc[j][0], top, -rc[j][1]),
                                 (ri[j][0], top, -ri[j][1]), (ri[i][0], top, -ri[i][1])])
            else:
                mesh.wall("wall_" + family, ro[i], ro[j], top - ch, top)
                if not getattr(v, "blk_off", False):   # blocks: a coping on the plain parapet
                    blk_slab(mesh, trim, ro[i], ro[j], right_normal(ro[i], ro[j]), top - 0.14, top, 0.06, ends=False, bottom=True)
                mesh.face(trim, [(ro[i][0], top, -ro[i][1]), (ro[j][0], top, -ro[j][1]),
                                 (ri[j][0], top, -ri[j][1]), (ri[i][0], top, -ri[i][1])])
            # inner face of the parapet (faces into the roof)
            mesh.wall("wall_" + family, ri[j], ri[i], y_roof, top)
            if v.rail:
                mesh.wall("glass_rail", rc[i], rc[j], top, top + 1.05)
                mesh.wall("glass_rail", rc[j], rc[i], top, top + 1.05)
    roof_mat = v.roof_mat or ("roof_dark", "roof_light", "roof_gravel")[h32(v.key + "r") % 3]
    slab = [offset_ring_var(r, [-SHARED_INSET if f[2] else 0.0 for f in fl]) for r, fl in zip(rings_in, edges)]
    mesh.flat(roof_mat, slab, y_roof, True)
    if v.merlons:
        for ro, ri in zip(rings_o, rings_in):
            n = len(ro)
            for i in range(n):
                a, b = ro[i], ro[(i + 1) % n]
                L = dist(a, b)
                k = int(L // 2.2)
                if k < 1:
                    continue
                eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
                nrm = right_normal(a, b)
                for m in range(k):
                    t = (m + 0.5) / k
                    c = (a[0] + (b[0] - a[0]) * t - nrm[0] * 0.15, a[1] + (b[1] - a[1]) * t - nrm[1] * 0.15)
                    mesh.box(trim, c, eu, 0.5, 0.32, top, top + 0.75)


def add_mech(mesh, v, rings, y_roof, rng, kit=None):
    """Rooftop plant on tall flat roofs: boxes at the most interior points of the roof. `kit`, when
    given, is a type's own roof kit and replaces all of it (shops_auto_roof)."""
    if kit is not None:
        kit(mesh, v, rings, y_roof, rng)
        return
    if not getattr(v, "blk_off", False):
        blk_roof(mesh, v, rings, y_roof, rng)
    area = abs(signed_area(rings[0])) - sum(abs(signed_area(h)) for h in rings[1:])
    if v.top < 14 or area < 150:
        return
    centre, eu, ev, hu, hv = obb(rings[0])
    count = 1 + (area > 1200) + (area > 3000)
    if v.top < 22:
        count = 1
    cands = []
    steps = 14
    for i in range(steps):
        for j in range(steps):
            su = (i + 0.5) / steps * 2 - 1
            sv = (j + 0.5) / steps * 2 - 1
            p = (centre[0] + eu[0] * su * hu + ev[0] * sv * hv, centre[1] + eu[1] * su * hu + ev[1] * sv * hv)
            if poly_contains(rings, p):
                cands.append((min_edge_dist(rings, p), p))
    cands.sort(reverse=True)
    placed = []
    for d, p in cands:
        if len(placed) >= count:
            break
        if d < 2.5 or any(dist(p, q) < 10 for q in placed):
            continue
        s = min(d * 0.75, math.sqrt(area) * (0.16 if v.top < 22 else 0.22))
        su, sv = s * (0.9 + 0.5 * rng.random()), s * (0.6 + 0.3 * rng.random())
        su, sv = min(su, d * 0.8), min(sv, d * 0.8)
        hgt = 1.6 if v.top < 22 else 2.4 + 2.0 * rng.random()
        mesh.box("mech", p, eu, su, sv, y_roof, y_roof + hgt, top_mat="roof_metal")
        if v.top >= 30 and su > 3:
            # a cooling unit and a vent stack on the big ones
            mesh.box("trim_metal", (p[0] + eu[0] * su * 0.4, p[1] + eu[1] * su * 0.4), eu, su * 0.35, sv * 0.5,
                     y_roof + hgt, y_roof + hgt + 1.0, top_mat="glass_dark")
        placed.append(p)


def pitched_top(mesh, v, ring_o, y_eave, shape, rise=None):
    """Gabled / hipped / pyramidal / vaulted roof on the footprint's bounding rectangle."""
    _, _, _, family, cornice, _ = facade_mats(v)
    centre, eu, ev, hu, hv = obb(ring_o)
    if rise is None:
        rise = min(hv * (1.0 if shape == "gabled" else 0.8), 9.0)
    slope = rise / hv
    planes = []  # (gu, gv, h0) in OBB coords: h = h0 + gu*u + gv*v

    if shape in ("gabled", "saltbox"):
        planes = [(0, -slope, y_eave + rise), (0, slope, y_eave + rise)]
    elif shape in ("round", "vault", "barrel"):
        K = 8
        vs = [-hv + 2 * hv * k / K for k in range(K + 1)]
        hs = [y_eave + rise * math.sqrt(max(0.0, 1 - (x / hv) ** 2)) for x in vs]
        for k in range(K):
            g = (hs[k + 1] - hs[k]) / (vs[k + 1] - vs[k])
            planes.append((0, g, hs[k] - g * vs[k]))
    else:  # hipped, pyramidal, quadruple_saltbox, ...
        planes = [(0, -slope, y_eave + rise), (0, slope, y_eave + rise),
                  (-slope, 0, y_eave + slope * hu), (slope, 0, y_eave + slope * hu)]

    def to_xy(gu, gv, h0):
        gx = gu * eu[0] + gv * ev[0]
        gy = gu * eu[1] + gv * ev[1]
        return gx, gy, h0 - gx * centre[0] - gy * centre[1]

    xy = [to_xy(*p) for p in planes]

    def roof_h(p):
        return min(gx * p[0] + gy * p[1] + c for gx, gy, c in xy)

    mat = v.roof_mat or "slate"
    for i, (gx, gy, c) in enumerate(xy):
        poly = list(ring_o)
        for j, (hx, hy, d) in enumerate(xy):
            if i == j:
                continue
            poly = clip_halfplane(poly, gx - hx, gy - hy, c - d)
            if len(poly) < 3:
                break
        if len(poly) >= 3 and abs(signed_area(poly)) > 0.05:
            mesh.sloped(mat, poly, lambda q, gx=gx, gy=gy, c=c: gx * q[0] + gy * q[1] + c)
    # gable infill where the roof rises above the eave line along a wall
    wall_mat = "wall_" + family
    n = len(ring_o)
    for i in range(n):
        a, b = ring_o[i], ring_o[(i + 1) % n]
        ts = [0.0, 1.0]
        for p1 in range(len(xy)):
            for p2 in range(p1 + 1, len(xy)):
                g1, g2 = xy[p1], xy[p2]
                fa = (g1[0] - g2[0]) * a[0] + (g1[1] - g2[1]) * a[1] + g1[2] - g2[2]
                fb = (g1[0] - g2[0]) * b[0] + (g1[1] - g2[1]) * b[1] + g1[2] - g2[2]
                if (fa < 0 < fb) or (fb < 0 < fa):
                    ts.append(fa / (fa - fb))
        ts.sort()
        for t0, t1 in zip(ts, ts[1:]):
            if t1 - t0 < 1e-4:
                continue
            p0 = (a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0)
            p1 = (a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1)
            h0, h1 = roof_h(p0), roof_h(p1)
            if h0 < y_eave + 0.02 and h1 < y_eave + 0.02:
                continue
            pts = [(p0[0], y_eave, -p0[1]), (p1[0], y_eave, -p1[1])]
            if h1 > y_eave + 0.02:
                pts.append((p1[0], h1, -p1[1]))
            if h0 > y_eave + 0.02:
                pts.append((p0[0], h0, -p0[1]))
            mesh.face(wall_mat, pts)
    # a slim fascia board along the eaves
    trim = CORNICE_MAT[cornice]
    ring_f = offset_ring(ring_o, 0.25)
    for i in range(n):
        a, b = ring_f[i], ring_f[(i + 1) % n]
        mesh.wall(trim, a, b, y_eave - 0.35, y_eave)
        mesh.face(trim, [(ring_o[i][0], y_eave - 0.35, -ring_o[i][1]), (ring_o[(i + 1) % n][0], y_eave - 0.35, -ring_o[(i + 1) % n][1]),
                         (b[0], y_eave - 0.35, -b[1]), (a[0], y_eave - 0.35, -a[1])])
    return max(roof_h(p) for p in ring_o + [centre])


def mansard_top(mesh, v, rings_o, y_eave, front_edges, ctx=None):
    """Brownstone mansard: steep slate slopes up to a flat top, dormers on the street side. On a
    row house the dormers stand over its window bays (no wider than a window, b5 8a), each with a
    small pediment, a sill and, given ctx, a window lit in the evening."""
    _, _, _, family, cornice, _ = facade_mats(v)
    ring = rings_o[0]
    centre, eu, ev, hu, hv = obb(ring)
    d = min(1.3, hv * 0.35)
    r = v.mansard
    shared = [f[2] for f in (getattr(v, "edges", None) or [[(False, 0, False)] * len(ring)])[0]]
    inset = offset_ring_var(ring, [0.0 if sh else -d for sh in shared])
    if not inset_ok(ring, offset_ring(ring, -d)):
        return None
    trim = getattr(v, "trim_mat", None) or CORNICE_MAT[cornice]
    # cornice at the eave (not on shared party walls: the neighbour's cornice continues it)
    ring_c = offset_ring_var(ring, [0.0 if sh else 0.35 for sh in shared])
    n = len(ring)
    for i in range(n):
        j = (i + 1) % n
        if shared[i]:
            continue
        mesh.wall(trim, ring_c[i], ring_c[j], y_eave - 0.45, y_eave + 0.15)
        mesh.face(trim, [(ring[i][0], y_eave - 0.45, -ring[i][1]), (ring[j][0], y_eave - 0.45, -ring[j][1]),
                         (ring_c[j][0], y_eave - 0.45, -ring_c[j][1]), (ring_c[i][0], y_eave - 0.45, -ring_c[i][1])])
        mesh.face(trim, [(ring_c[i][0], y_eave + 0.15, -ring_c[i][1]), (ring_c[j][0], y_eave + 0.15, -ring_c[j][1]),
                         (ring[j][0], y_eave + 0.15, -ring[j][1]), (ring[i][0], y_eave + 0.15, -ring[i][1])])
    y0 = y_eave + 0.15
    for i in range(n):
        j = (i + 1) % n
        if shared[i]:
            mesh.wall("wall_" + family, ring[i], ring[j], y_eave - 0.45, y0 + r)  # gable end of the mansard
            continue
        mesh.face("slate", [(ring[i][0], y0, -ring[i][1]), (ring[j][0], y0, -ring[j][1]),
                            (inset[j][0], y0 + r, -inset[j][1]), (inset[i][0], y0 + r, -inset[i][1])])
    mesh.flat("roof_dark", [inset], y0 + r, True)
    # dormers
    o = getattr(v, "ord", None) or {}
    lrng = random.Random(h32(v.key + "|dormers"))
    for e in front_edges:
        a, b = e["a"], e["b"]
        L = e["L"]
        if o.get("nwin") and getattr(v, "otype", None) == "row":
            k = o["nwin"]
            hw = min(0.7, L / k * 0.32)
        else:
            k = min(3, int(L // 3.2))
            hw = 0.7
        if k < 1:
            continue
        eu2 = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        nrm = e["n"]
        for m in range(k):
            t = (m + 0.5) / k
            base = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
            front = (base[0] - nrm[0] * d * 0.35, base[1] - nrm[1] * d * 0.35)
            back = (base[0] - nrm[0] * d * 1.05, base[1] - nrm[1] * d * 1.05)
            cc = ((front[0] + back[0]) / 2, (front[1] + back[1]) / 2)
            hd = (dist(front, back)) / 2
            yb, yt = y0 + 0.2, y0 + r * 0.85
            # cheeks and front, then a small pediment roofed in slate
            mesh.box("trim_white", cc, eu2, hw, hd, yb, yt, top_mat="slate")
            fl, fr = row_off(front, eu2, -hw - 0.06), row_off(front, eu2, hw + 0.06)
            bl, br = row_off(back, eu2, -hw - 0.06), row_off(back, eu2, hw + 0.06)
            fa, ba = row_off(front, nrm, 0.04), back
            pk = yt + 0.42
            row_face(mesh, "trim_white", [row_p3(row_off(fl, nrm, 0.04), yt), row_p3(row_off(fr, nrm, 0.04), yt), row_p3(fa, pk)], row_d3(nrm))
            row_face(mesh, "slate", [row_p3(row_off(fl, nrm, 0.06), yt - 0.02), row_p3(fa, pk + 0.02), row_p3(ba, pk + 0.02), row_p3(bl, yt - 0.02)],
                     row_d3((-eu2[0], -eu2[1]), 1.0))
            row_face(mesh, "slate", [row_p3(row_off(fr, nrm, 0.06), yt - 0.02), row_p3(fa, pk + 0.02), row_p3(ba, pk + 0.02), row_p3(br, yt - 0.02)],
                     row_d3(eu2, 1.0))
            # the window: glass, a sill, and its evening light
            gy0, gy1 = y0 + r * 0.42, yt - 0.14
            wa = (front[0] - eu2[0] * hw * 0.68 + nrm[0] * 0.03, front[1] - eu2[1] * hw * 0.68 + nrm[1] * 0.03)
            wb = (front[0] + eu2[0] * hw * 0.68 + nrm[0] * 0.03, front[1] + eu2[1] * hw * 0.68 + nrm[1] * 0.03)
            mesh.wall("glass_dark", wa, wb, gy0, gy1)
            row_ledge(mesh.detail, "trim_white", row_off(wa, eu2, -0.06), row_off(wb, eu2, 0.06), nrm, gy0 - 0.07, gy0, 0.06, top=False)
            row_bar(mesh.detail, "trim_white", row_p3(row_off(front, nrm, 0.05), gy0), row_p3(row_off(front, nrm, 0.05), gy1), 0.025)
            if ctx is not None and ctx.lit is not None and v.use != "none":
                room = _room_schedule(lrng, v.use)
                if room:
                    _lit_quad(ctx, wa, wb, nrm, 0.01, 0.0, 1.0, gy0, gy1, "lit_warm" if lrng.random() < 0.6 else "lit_soft",
                              [(room[0], room[1])])
    return y0 + r


def add_door(mesh, v, e, y_floor, kind, rng, canopy=None):
    a, b, L, nrm = e["a"], e["b"], e["L"], e["n"]
    eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    t = 0.5 if kind != "row" else (0.78 if h32(v.key + "d") % 2 else 0.22)
    c = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
    if kind == "row":
        w, hgt = 0.75, 2.6
    elif kind == "big":
        w, hgt = 1.8, 3.4
    else:
        w, hgt = 1.2, 2.9
    w = min(w, L * 0.3)
    _, _, _, family, cornice, _ = facade_mats(v)
    trim = CORNICE_MAT[cornice] if family != "glass" else "trim_metal"
    if kind == "row":
        # surround, then the door leaf in front of it
        mesh.box(trim, (c[0] + nrm[0] * 0.08, c[1] + nrm[1] * 0.08), eu, w + 0.3, 0.12, y_floor, y_floor + hgt + 0.35, top_mat=trim)
        mesh.box("door", (c[0] + nrm[0] * 0.18, c[1] + nrm[1] * 0.18), eu, w, 0.06, y_floor, y_floor + hgt, top_mat="door")
        # stoop: three stone steps up to the raised parlour floor
        for k in range(4):
            depth = 0.35 * (4 - k)
            cc = (c[0] + nrm[0] * (0.2 + depth / 2), c[1] + nrm[1] * (0.2 + depth / 2))
            mesh.box("stone", cc, eu, w + 0.35, depth / 2, -0.1, y_floor * (k + 1) / 4, top_mat="stone")
        return c
    # blocks: a surround of two jambs and a head with a cornice, the leaf set back between them with
    # raised panels (or glazed on the big, glass and concrete buildings), a transom light, a step,
    # and a flat canopy on tie rods where the building has one
    glazed = kind == "big" or family in ("glass", "modern", "concrete")
    hw = w * 0.72
    door_h = min(2.4, hgt - 0.45)
    blk_doorway(mesh, a, b, nrm, t, hw, y_floor, door_h, "blk_leaf", trim, glazed=glazed, transom=y_floor + hgt)
    p = (c[0] - eu[0] * (hw + 0.42), c[1] - eu[1] * (hw + 0.42))
    q = (c[0] + eu[0] * (hw + 0.42), c[1] + eu[1] * (hw + 0.42))
    if family != "glass":
        blk_slab(mesh, trim, p, q, nrm, y_floor + hgt + 0.22, y_floor + hgt + 0.36, 0.26, bottom=True)
    blk_steps(mesh, a, b, nrm, t, hw + 0.3, 1, rise=0.14, tread=0.4)
    if canopy or (canopy is None and glazed):
        blk_canopy(mesh, a, b, nrm, t, hw + 1.0, y_floor + hgt + 0.45, depth=1.7)
    return c


def add_bay(mesh, v, e, y0, y1, avoid):
    """A three-sided bay window on a rowhouse's street front."""
    a, b, L, nrm = e["a"], e["b"], e["L"], e["n"]
    if L < 4.5:
        return
    eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    t = 0.3 if avoid > 0.5 else 0.7
    w = min(L * 0.42, 4.2)
    depth = 1.0
    c = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
    p0 = (c[0] - eu[0] * w / 2, c[1] - eu[1] * w / 2)
    p3 = (c[0] + eu[0] * w / 2, c[1] + eu[1] * w / 2)
    p1 = (p0[0] + eu[0] * depth * 0.8 + nrm[0] * depth, p0[1] + eu[1] * depth * 0.8 + nrm[1] * depth)
    p2 = (p3[0] - eu[0] * depth * 0.8 + nrm[0] * depth, p3[1] - eu[1] * depth * 0.8 + nrm[1] * depth)
    upper, ground, bay, family, cornice, mat = facade_mats(v)
    ys = [y for y in storey_lines(v, 0, y1) if y >= y0 - 0.01]
    if len(ys) < 2:
        ys = [y0, y1]
    ys[0] = y0
    vb, vt = band_v(upper)
    trim = CORNICE_MAT[cornice]
    for s, t2 in ((p0, p1), (p1, p2), (p2, p3)):
        for k in range(len(ys) - 1):
            mesh.wall(mat, s, t2, ys[k], ys[k + 1], (0.0, 1.0, vb, vt))
            # stone sill and lintel round each bay window (detail tier; the band's own rectangle)
            row_win_trim(mesh.detail, upper, s, t2, right_normal(s, t2), ys[k], ys[k + 1], 1, (0,), trim)
    ring = [p0, p1, p2, p3]
    mesh.flat(trim, [oriented(ring)], ys[-1] + 0.25, True)
    for s, t2 in ((p0, p1), (p1, p2), (p2, p3)):
        mesh.wall(trim, s, t2, ys[-1], ys[-1] + 0.25)
    # stone base under the bay
    for s, t2 in ((p0, p1), (p1, p2), (p2, p3)):
        mesh.wall("stone", s, t2, -0.1, y0)
    mesh.flat("stone", [oriented(ring)], y0, False)


def street_edges(v, info, ctx, tags):
    """Edges of the outer ring that face a street, nearest first."""
    street = tags.get("addr:street")
    cands = []
    for e in info:
        if e["party"] or not e["outer"] or e["L"] < 2.0:
            continue
        for name in ([street] if street else []) + [None]:
            d, q = ctx.nearest_street(e["mid"], name)
            if q is None or d > 80:
                continue
            to = (q[0] - e["mid"][0], q[1] - e["mid"][1])
            facing = (to[0] * e["n"][0] + to[1] * e["n"][1]) / max(d, 1e-6)
            if facing > 0.35:
                cands.append((d - 0.05 * min(e["L"], 40) + (0 if name else 15), id(e), e))
                break
    cands.sort(key=lambda c: c[0])
    out = [c[2] for c in cands]
    if not out:
        rest = [e for e in info if e["outer"] and not e["party"]] or [e for e in info if e["outer"]]
        out = sorted(rest, key=lambda e: -e["L"])[:1]
    return out


def add_fins(mesh, v, info, ys, y_eave):
    """Vertical fins / sun-shading blades standing proud of the facade."""
    spacing, depth, width, mat, fy0, fy1 = v.fins
    y0 = (ys[1] if v.ground else ys[0]) if fy0 is None else fy0
    y1 = y_eave if fy1 is None else fy1
    nf = blk_note(v).get("fins")
    if nf:
        # the survey's U-channel fins (CILSE) and the grey cuts at each floor line
        width, depth = nf
        for e in info:
            if e["party"] or e["L"] < spacing:
                continue
            for y in ys[1:-1]:
                blk_slab(mesh, "blk_gfrc", e["a"], e["b"], e["n"], y - 0.18, y + 0.12, 0.03, ends=False, top=True)
    for e in info:
        if e["party"] or e["L"] < spacing:
            continue
        a, b, L, nrm = e["a"], e["b"], e["L"], e["n"]
        eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        k = max(1, int(round(L / spacing)))
        for m in range(k + 1):
            t = m / k
            c = (a[0] + (b[0] - a[0]) * t + nrm[0] * depth / 2, a[1] + (b[1] - a[1]) * t + nrm[1] * depth / 2)
            mesh.box(mat, c, eu, width / 2, depth / 2, y0, y1, top_mat=mat)


def add_arcade(mesh, v, info, fronts, ys):
    """Street arcade: square piers standing in front of a recessed, shaded ground floor."""
    _, _, _, family, cornice, _ = facade_mats(v)
    trim = CORNICE_MAT[cornice]
    h = ys[1]
    for e in fronts[:2]:
        a, b, L, nrm = e["a"], e["b"], e["L"], e["n"]
        if L < 8:
            continue
        eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        k = max(2, int(round(L / v.arcade)))
        for m in range(k + 1):
            t = m / k
            c = (a[0] + (b[0] - a[0]) * t + nrm[0] * 0.35, a[1] + (b[1] - a[1]) * t + nrm[1] * 0.35)
            mesh.box(trim, c, eu, 0.45, 0.45, -0.2, h, top_mat=trim)
        a2 = (a[0] + nrm[0] * 0.8, a[1] + nrm[1] * 0.8)
        b2 = (b[0] + nrm[0] * 0.8, b[1] + nrm[1] * 0.8)
        mesh.wall(trim, a2, b2, h, h + 0.6)
        mesh.face(trim, [(a[0], h, -a[1]), (b[0], h, -b[1]), (b2[0], h, -b2[1]), (a2[0], h, -a2[1])])


# ------------------------------------------------------------------------------------------------
# Facade pass, blocks: depth for every generic building (build_volume) and the apt, shop and auto
# street types. Small pieces go on mesh.detail, pieces that shape the outline on the mesh itself.
# Ground-level pieces stay within BLK_PROUD of the wall, so the collision outline (the footprint
# padded by WALL_OUT + 0.15 m) still covers them and nothing narrows a sidewalk; only steps under
# 0.4 m, and things above head height, reach further out.
# ------------------------------------------------------------------------------------------------

BLK_PROUD = 0.14      # m: the most a piece between 0.4 and 1.6 m stands off the wall
BLK_FRAME_D = 0.135   # storefront mullions and frames: in front of the lit quads (0.12)
BLK_SIGNS = ("blk_sign", "blk_sign_red", "blk_sign_blue", "blk_sign_green")
# Bands whose windows have round or pointed heads (their registered rectangle stops at the spring).
BLK_ARCHED = {B_LIME, B_LIME_GROUND, B_HOTEL_BASE, B_LANCET, B_TUDOR, B_TRACERY}

# What the survey says about particular buildings, by OSM id [checklist row]. Anything a building
# here does not list gets the generic treatment of its type. Keys:
#   granite   height (m) of a granite base course, or "two" for floors 1-2
#   courses   "front": a string course at every storey line of the street fronts
#   sills     True: continuous sill courses at the upper storey lines
#   band      a stone band at the top storey line
#   cornice   False: no cornice (a plain parapet with a coping)
#   cornice_mat, lip: a different cornice
#   consoles  brackets under the cornice on the street fronts
#   frames    (lower floors material, upper floors material, first upper floor)
#   canopies  a flat canopy over the entrance on this many street fronts
#   arcade    the ground storey's display arcade: piers with capital blocks, four-centred heads, lanterns
#   ground    replace a storefront ground storey with this band (no shop there)
#   grilles   iron bars over the ground-storey windows
#   service   a flush metal service door with a two-step stoop, centred
#   plant     (width, depth, height): one big rooftop plant box
#   relief    blank relief panels in the frieze of the street fronts
#   fins      (width, depth) of the fins, and grey floor-line strips
#   nameband  a blank name band over the entrance
BLK_NOTES = {
    # [26] Myles Standish Hall, 610 Beacon St (b5 10, 8c): granite base on floors 1-2, black frames
    # on 1-2 and white on 3-9, restored storefronts with a canopy at both entrances (Beacon St and
    # Bay State Rd), no cornice, a stone band as the crowning element.
    "way/29557600": dict(granite="two", frames=("blk_frame", "blk_frame_white", 2), canopies=2, cornice=False, band=True),
    # [78] 536 Comm Ave "Charlesview" (b5 8a): string courses and a parapet, a stone entrance surround.
    "way/29806578": dict(courses="front"),
    # [9, 6] 531 Newbury St (facades.json terrace newbury_531_block_north): no retail; stone sill
    # courses at the middle and upper floors, a shallow dark cornice band and a plain brick parapet,
    # black steel grilles over the ground-floor windows, a centred grey-green service door on a
    # two-step stoop.
    "way/825276170": dict(ground="brick", sills=True, cornice_mat="blk_cornice_dark", lip=0.18, grilles=True, service=True),
    "way/825276177": dict(ground="brick", sills=True, cornice_mat="blk_cornice_dark", lip=0.18, grilles=True),
    # [195] SHA, 928 Comm Ave (b5 8b): a blank name band over the entrance.
    "way/1189678822": dict(nameband=True),
}


def blk_note(v):
    return BLK_NOTES.get(v.key.split("#")[0], {})


def blk_at(a, b, t, nrm, off=0.0):
    return (a[0] + (b[0] - a[0]) * t + nrm[0] * off, a[1] + (b[1] - a[1]) * t + nrm[1] * off)


def blk_slab(mesh, mat, p, q, nrm, y0, y1, d, back=0.0, ends=True, top=True, bottom=False, front=True):
    """A moulding or post standing on the wall line p -> q: its face d m proud, its back `back` m
    proud (outward normal nrm, to the right of p -> q). Only the faces asked for."""
    if dist(p, q) < 0.01 or y1 - y0 < 0.005:
        return
    p0 = (p[0] + nrm[0] * back, p[1] + nrm[1] * back)
    q0 = (q[0] + nrm[0] * back, q[1] + nrm[1] * back)
    p1 = (p[0] + nrm[0] * d, p[1] + nrm[1] * d)
    q1 = (q[0] + nrm[0] * d, q[1] + nrm[1] * d)
    if front:
        mesh.wall(mat, p1, q1, y0, y1)
    if top:
        mesh.face(mat, [(p1[0], y1, -p1[1]), (q1[0], y1, -q1[1]), (q0[0], y1, -q0[1]), (p0[0], y1, -p0[1])])
    if bottom:
        mesh.face(mat, [(p0[0], y0, -p0[1]), (q0[0], y0, -q0[1]), (q1[0], y0, -q1[1]), (p1[0], y0, -p1[1])])
    if ends:
        mesh.wall(mat, p0, p1, y0, y1)
        mesh.wall(mat, q1, q0, y0, y1)


def blk_post(mesh, mat, a, b, t, nrm, hw, y0, y1, d, top=False):
    """A vertical post (mullion, pier, jamb) centred at t along a -> b, half width hw (m)."""
    L = dist(a, b)
    eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    c = blk_at(a, b, t, nrm)
    blk_slab(mesh, mat, (c[0] - eu[0] * hw, c[1] - eu[1] * hw), (c[0] + eu[0] * hw, c[1] + eu[1] * hw), nrm, y0, y1, d, top=top)


def blk_trim(v):
    _, _, _, family, cornice, _ = facade_mats(v)
    return "trim_metal" if family == "glass" else CORNICE_MAT[cornice]


def blk_windows(mesh, band, e, y0, y1, nb, trim, lintel=True, sill=True, frame=None):
    """Sills and lintels (and optionally a proud frame) around every painted window of one storey of
    one wall, at the rectangles the band registered (the window rule of docs/plan-facade-pass.md):
    the sill under the painted frame, the lintel over it, the frame on the painted frame itself."""
    rects = WINDOWS.get(band)
    if not rects or band in CURTAIN_BANDS or nb < 1:
        return
    if band in BLK_ARCHED:   # round or pointed heads: a flat lintel or frame head would cut the arch
        lintel = False
    a, b, nrm = e["a"], e["b"], e["n"]
    h = y1 - y0
    for i in range(nb):
        for (x0, py0, x1, py1) in rects:
            fw = 3
            ys0 = y1 - h * (py1 + fw) / BAND_H          # bottom of the painted frame
            ys1 = y1 - h * (py0 - fw) / BAND_H          # top of the painted frame
            if sill:
                p = blk_at(a, b, (i + (x0 - fw - 4) / TEX_W) / nb, nrm)
                q = blk_at(a, b, (i + (x1 + fw + 4) / TEX_W) / nb, nrm)
                blk_slab(mesh, trim, p, q, nrm, ys0 - h * 4 / BAND_H, ys0, 0.09, bottom=True, ends=False)
            if lintel:
                p = blk_at(a, b, (i + (x0 - fw - 3) / TEX_W) / nb, nrm)
                q = blk_at(a, b, (i + (x1 + fw + 3) / TEX_W) / nb, nrm)
                blk_slab(mesh, trim, p, q, nrm, ys1, ys1 + h * 5 / BAND_H, 0.05, top=False, bottom=True, ends=False)
            if frame:
                # jambs and head on the painted frame, 6 cm proud: they never cover the lit glass
                fx = fw / TEX_W / nb
                for x in (x0, x1):
                    t = (i + x / TEX_W) / nb
                    t0, t1 = (t - fx, t) if x == x0 else (t, t + fx)
                    blk_slab(mesh, frame, blk_at(a, b, t0, nrm), blk_at(a, b, t1, nrm), nrm, ys0, ys1, 0.06, top=False)
                if band in BLK_ARCHED:
                    continue
                blk_slab(mesh, frame, blk_at(a, b, (i + (x0 - fw) / TEX_W) / nb, nrm), blk_at(a, b, (i + (x1 + fw) / TEX_W) / nb, nrm),
                         nrm, ys1 - h * fw / BAND_H, ys1, 0.06, top=False, bottom=True, ends=False)


def blk_grilles(mesh, band, e, y0, y1, nb):
    """Plain black steel bars over the painted ground-storey windows (in front of the lit quad)."""
    rects = WINDOWS.get(band)
    if not rects:
        return
    a, b, nrm = e["a"], e["b"], e["n"]
    h = y1 - y0
    for i in range(nb):
        for (x0, py0, x1, py1) in rects:
            yb, yt = y1 - h * py1 / BAND_H, y1 - h * py0 / BAND_H
            k = max(3, int((x1 - x0) / 8))
            for m in range(1, k):
                blk_post(mesh, "blk_iron", a, b, (i + (x0 + (x1 - x0) * m / k) / TEX_W) / nb, nrm, 0.012, yb, yt, 0.13)
            for y in (yb + 0.05, yt - 0.05):
                blk_slab(mesh, "blk_iron", blk_at(a, b, (i + x0 / TEX_W) / nb, nrm), blk_at(a, b, (i + x1 / TEX_W) / nb, nrm),
                         nrm, y - 0.02, y + 0.02, 0.13, ends=False, top=False)


def blk_doorway(mesh, a, b, nrm, t, hw, y_floor, hgt, leaf, trim, glazed=False, transom=None, panels=True):
    """A door: two jambs and a head on the wall, a leaf set back between them (so the opening reads
    recessed), raised panels or a glazed leaf with a mid rail, and a transom light above."""
    L = dist(a, b)
    dm = mesh.detail
    eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    c = blk_at(a, b, t, nrm)
    jw = 0.18
    top = y_floor + hgt
    head = top if transom is None else transom
    for s in (-1, 1):
        cc = (c[0] + eu[0] * s * (hw + jw / 2), c[1] + eu[1] * s * (hw + jw / 2))
        blk_slab(dm, trim, (cc[0] - eu[0] * jw / 2, cc[1] - eu[1] * jw / 2), (cc[0] + eu[0] * jw / 2, cc[1] + eu[1] * jw / 2),
                 nrm, y_floor, head, BLK_PROUD, top=False)
    p = (c[0] - eu[0] * (hw + jw), c[1] - eu[1] * (hw + jw))
    q = (c[0] + eu[0] * (hw + jw), c[1] + eu[1] * (hw + jw))
    blk_slab(dm, trim, p, q, nrm, head, head + 0.22, BLK_PROUD + 0.02, bottom=True)
    # the opening's reveal: a soffit under the head and the leaf 2 cm off the wall
    p = (c[0] - eu[0] * hw, c[1] - eu[1] * hw)
    q = (c[0] + eu[0] * hw, c[1] + eu[1] * hw)
    blk_slab(dm, "blk_frame" if glazed else leaf, p, q, nrm, y_floor, top, 0.02, ends=False, top=False)
    if transom is not None and transom - top > 0.25:
        blk_slab(dm, "blk_frame", p, q, nrm, top, top + 0.08, 0.05, ends=False, bottom=True)
        blk_slab(dm, "glass_dark", p, q, nrm, top + 0.08, transom, 0.025, ends=False, top=False)
    if glazed:
        # a glazed pair: dark glass with a frame, a meeting stile and a push bar rail
        blk_slab(dm, "glass_dark", (p[0] + eu[0] * 0.08, p[1] + eu[1] * 0.08), (q[0] - eu[0] * 0.08, q[1] - eu[1] * 0.08),
                 nrm, y_floor + 0.25, top - 0.1, 0.03, ends=False, top=False)
        blk_post(dm, "blk_frame", p, q, 0.5, nrm, 0.04, y_floor, top, 0.05)
        blk_slab(dm, "blk_frame", p, q, nrm, y_floor + 0.95, y_floor + 1.05, 0.05, ends=False, bottom=True)
    elif panels:
        # four raised panels (two for a narrow leaf) and a muntin
        cols = 2 if hw > 0.45 else 1
        for ci in range(cols):
            for (f0, f1) in ((0.1, 0.42), (0.52, 0.9)):
                u0 = ci / cols + 0.12 / cols
                u1 = (ci + 1) / cols - 0.12 / cols
                pp = (p[0] + (q[0] - p[0]) * u0, p[1] + (q[1] - p[1]) * u0)
                qq = (p[0] + (q[0] - p[0]) * u1, p[1] + (q[1] - p[1]) * u1)
                blk_slab(dm, "blk_panel", pp, qq, nrm, y_floor + (top - y_floor) * f0, y_floor + (top - y_floor) * f1, 0.05, back=0.02)
    return c


def blk_steps(mesh, a, b, nrm, t, hw, n, rise=0.16, tread=0.32, mat="blk_granite"):
    """n low steps up to a door (the top one at n * rise), standing on the pavement."""
    L = dist(a, b)
    eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    c = blk_at(a, b, t, nrm)
    for k in range(n):
        d = tread * (n - k) + 0.02
        p = (c[0] - eu[0] * hw, c[1] - eu[1] * hw)
        q = (c[0] + eu[0] * hw, c[1] + eu[1] * hw)
        blk_slab(mesh, mat, p, q, nrm, -0.2, rise * (k + 1), d)


def blk_canopy(mesh, a, b, nrm, t, hw, y, depth=1.6, mat="trim_metal"):
    """A flat entrance canopy on two tie rods to the wall above (no lettering)."""
    L = dist(a, b)
    eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    c = blk_at(a, b, t, nrm)
    p = (c[0] - eu[0] * hw, c[1] - eu[1] * hw)
    q = (c[0] + eu[0] * hw, c[1] + eu[1] * hw)
    blk_slab(mesh, mat, p, q, nrm, y, y + 0.22, depth, bottom=True)
    for s in (-1, 1):
        base = (c[0] + eu[0] * s * hw * 0.8, c[1] + eu[1] * s * hw * 0.8)
        tip = (base[0] + nrm[0] * (depth - 0.15), base[1] + nrm[1] * (depth - 0.15))
        y0, y1 = y + 0.22, y + 0.22 + depth * 0.7
        pts = [(tip[0] - eu[0] * 0.02, y0, -(tip[1] - eu[1] * 0.02)), (tip[0] + eu[0] * 0.02, y0, -(tip[1] + eu[1] * 0.02)),
               (base[0] + eu[0] * 0.02, y1, -(base[1] + eu[1] * 0.02)), (base[0] - eu[0] * 0.02, y1, -(base[1] - eu[1] * 0.02))]
        mesh.detail.face("blk_iron", pts)
        mesh.detail.face("blk_iron", pts[::-1])


def blk_shopfront(mesh, v, e, y0, y1, nb, door, sign, trim, gaps=None, cap=True):
    """Storefront kit over a painted B_SHOP storey (sign band rows 0-12, glass 12-58, kick plate
    58-64, a mullion at x 0 and 64 of every bay): a blank sign board with a cornice cap, slim dark
    mullions and a transom bar, a bulkhead, pilasters at the ends, and the entry (door: bay index or
    None) with its frame set back between the mullions."""
    a, b, L, nrm = e["a"], e["b"], e["L"], e["n"]
    dm = mesh.detail
    h = y1 - y0
    y_sign = y1 - h * 12 / BAND_H
    y_kick = y1 - h * 58 / BAND_H
    y_tr = y_sign - min(0.7, h * 0.16)
    # sign board (blank colour field) and the cornice over it, on the main mesh: seen from afar
    blk_slab(mesh, sign, a, b, nrm, y_sign + 0.04, y1 - 0.06, 0.1, bottom=True)
    if cap:
        blk_slab(mesh, trim, a, b, nrm, y1 - 0.06, y1 + 0.14, 0.24, bottom=True)
    blk_slab(dm, "blk_frame", a, b, nrm, y_sign - 0.04, y_sign + 0.04, BLK_FRAME_D, ends=False, bottom=True)
    blk_slab(dm, "blk_frame", a, b, nrm, y_tr - 0.035, y_tr + 0.035, BLK_FRAME_D, ends=False, bottom=True)
    dt = None
    if door is not None:
        dt = ((door + 3 / TEX_W) / nb, (door + 61 / TEX_W) / nb)   # the left lite of that bay
    # bulkhead, broken at the door
    cuts = sorted(([dt] if dt else []) + list(gaps or []))
    spans, s0 = [], 0.0
    for c0, c1 in cuts:
        spans.append((s0, c0))
        s0 = c1
    spans.append((s0, 1.0))
    for s0, s1 in spans:
        if (s1 - s0) * L > 0.1:
            blk_slab(mesh, "blk_bulkhead", blk_at(a, b, s0, nrm), blk_at(a, b, s1, nrm), nrm, y0, y_kick + 0.04, 0.1)
    for i in range(nb):
        for x in (0, 64):
            t = (i + (x + 1.5) / TEX_W) / nb
            if (i == 0 and x == 0) or any(c0 - 0.1 / L < t < c1 + 0.1 / L for c0, c1 in cuts):
                continue
            blk_post(dm, "blk_frame", a, b, t, nrm, 0.04, y_kick, y_sign, BLK_FRAME_D)
    for t in (0.0, 1.0):   # pilasters at the ends of the front
        tt = min(max(t, 0.3 / L), 1 - 0.3 / L)
        blk_post(mesh, trim, a, b, tt, nrm, 0.3, y0, y1 - 0.06, BLK_PROUD, top=False)
    if dt:
        hw = (dt[1] - dt[0]) * L / 2
        blk_doorway(mesh, a, b, nrm, (dt[0] + dt[1]) / 2, min(hw - 0.12, 0.55), -0.05, 2.25, "blk_frame", "blk_frame",
                    glazed=True, transom=y_tr - 0.035)
        blk_steps(mesh, a, b, nrm, (dt[0] + dt[1]) / 2, hw, 1, rise=0.1, tread=0.35)


def blk_arcade(mesh, v, e, y0, y1, nb, trim):
    """CFA's ground-storey display arcade (survey b5 8b): a pier at every bay line with a plain
    capital block, a four-centred (Tudor) head over each bay as flat spandrels, and a copper lantern
    on every other pier. No carving: the capitals are plain blocks (OPEN-ITEMS h5)."""
    a, b, L, nrm = e["a"], e["b"], e["L"], e["n"]
    dm = mesh.detail
    h = y1 - y0
    w = L / nb
    hw = min(0.45, w * 0.08)
    ycap = y1 - h * 22 / BAND_H

    def y_of(row):
        return y1 - h * row / BAND_H
    for i in range(nb + 1):
        t = min(max(i / nb, (hw + 0.02) / L), 1 - (hw + 0.02) / L)
        blk_post(mesh, trim, a, b, t, nrm, hw, y0, ycap, BLK_PROUD, top=False)
        blk_post(mesh, trim, a, b, t, nrm, hw + 0.1, ycap, ycap + 0.38, BLK_PROUD + 0.08, top=True)
        if i % 2 == 1 and i < nb:
            blk_post(dm, "blk_copper", a, b, t, nrm, 0.13, ycap - 1.0, ycap - 0.45, BLK_PROUD + 0.34, top=True)
    # spandrels: the bay's opening is a low four-centred arch from pier to pier
    xs = hw / w * TEX_W
    for i in range(nb):
        for side in (-1, 1):
            # counter-clockwise seen from the street, starting at the bay's top corner (a fan from there)
            # (the arch clears the painted round head, which rises to row 4 between x 42 and 86)
            pts2 = [(xs, 2), (xs, 32), (26, 19), (38, 10), (52, 6.2), (64, 5.4), (64, 2)]
            if side == 1:
                pts2 = [(TEX_W - xs, 2), (64, 2), (64, 5.4), (76, 6.2), (90, 10), (102, 19), (TEX_W - xs, 32)]
            pts = []
            for x, r in pts2:
                p = blk_at(a, b, (i + x / TEX_W) / nb, nrm, 0.08)
                pts.append((p[0], y_of(r), -p[1]))
            mesh.face(trim, pts)
        blk_slab(mesh, trim, blk_at(a, b, i / nb, nrm), blk_at(a, b, (i + 1) / nb, nrm), nrm, y_of(2), y_of(2) + 0.12, 0.12, ends=False)


def blk_showroom(mesh, e, y0, y1, nb, trim, door=None, gaps=None):
    """The auto row's showroom storey over the painted B_ORD_SHOW band (cream piers at the bay ends,
    a fascia over rows 0-9, a steel frame with a transom of small lites at rows 13-20, display glass
    22-56 with mullions at x 45 and 82, a dark bulkhead line, a cream base): the piers stand proud,
    the glass reads set behind them (b5 8b Type A)."""
    a, b, L, nrm = e["a"], e["b"], e["L"], e["n"]
    dm = mesh.detail
    h = y1 - y0
    w = L / nb

    def y_of(row):
        return y1 - h * row / BAND_H
    hw = w * 11 / TEX_W
    gaps = gaps or []
    for i in range(nb + 1):
        t = min(max(i / nb, (hw + 0.02) / L), 1 - (hw + 0.02) / L)
        if any(g0 - hw / L < t < g1 + hw / L for g0, g1 in gaps):
            continue
        blk_post(mesh, trim, a, b, t, nrm, hw, y0, y_of(9), 0.12, top=False)
    blk_slab(mesh, trim, a, b, nrm, y_of(10), y_of(10) + 0.2, 0.2, bottom=True)
    for i in range(nb):
        if any(g0 < (i + 1) / nb and g1 > i / nb for g0, g1 in gaps):
            continue
        p = blk_at(a, b, (i + 11 / TEX_W) / nb, nrm)
        q = blk_at(a, b, (i + 117 / TEX_W) / nb, nrm)
        blk_slab(dm, "blk_frame", p, q, nrm, y_of(22), y_of(20), BLK_FRAME_D, ends=False, bottom=True)
        blk_slab(dm, "blk_frame", p, q, nrm, y_of(13), y_of(11), BLK_FRAME_D, ends=False, bottom=True)
        if i == door:
            dt = ((i + 14 / TEX_W) / nb, (i + 44 / TEX_W) / nb)
            blk_slab(dm, "blk_bulkhead", blk_at(a, b, dt[1], nrm), q, nrm, y_of(58.5), y_of(55.5), 0.08, bottom=True)
            blk_slab(dm, trim, blk_at(a, b, dt[1], nrm), q, nrm, y0, y_of(58.5), 0.05)
            blk_doorway(mesh, a, b, nrm, (dt[0] + dt[1]) / 2, min(0.55, (dt[1] - dt[0]) * L / 2 - 0.15), -0.05, 2.4,
                        "blk_frame", "blk_frame", glazed=True, transom=y_of(22) - 0.05)
        else:
            blk_slab(dm, "blk_bulkhead", p, q, nrm, y_of(58.5), y_of(55.5), 0.08, bottom=True)
            blk_slab(dm, trim, p, q, nrm, y0, y_of(58.5), 0.05)
        for x in (45, 82):
            if i == door and x == 45:
                continue
            blk_post(dm, "blk_frame", a, b, (i + (x + 1) / TEX_W) / nb, nrm, 0.03, y_of(56), y_of(22), BLK_FRAME_D)
        for x in range(13 + 13, 115, 13):
            tt = (i + (x + 1) / TEX_W) / nb
            blk_slab(dm, "blk_frame", blk_at(a, b, tt - 0.02 / L, nrm), blk_at(a, b, tt + 0.02 / L, nrm), nrm, y_of(20), y_of(13),
                     BLK_FRAME_D, ends=False, top=False)


def blk_storey_policy(front, k):
    """(sills?, lintels?) for storey k: a street front gets sills up to the eighth storey and
    lintels on the lowest three; the other open walls only on the ground storey; party walls
    nothing (the detail allowance of docs/plan-facade-pass.md, spent where a walking player looks)."""
    if front:
        return k <= 7, k <= 2
    return k == 0, k == 0


def blk_facade(mesh, v, ctx, info, fronts, ys, y_eave):
    """Depth for a generic building's walls (build_volume): base course, string course, sills and
    lintels, storefronts, entrances' neighbours, and what BLK_NOTES says about this building."""
    note = blk_note(v)
    _, _, _, family, cornice, _ = facade_mats(v)
    trim = blk_trim(v)
    dm = mesh.detail
    front_ids = {id(e) for e in fronts[:2]}
    masonry = family in ("brick", "brownstone", "limestone", "buff")
    sign = BLK_SIGNS[h32(v.key + "|sign") % len(BLK_SIGNS)]
    top = y_eave + v.parapet
    ch = getattr(v, "cornice_h", None) or (0.35 if family == "glass" else 0.55)
    lip = getattr(v, "lip", None) or (0.15 if family == "glass" else 0.4)
    shop_front = None
    for e in info:
        if e["party"] or not e["outer"] or e["L"] < 1.0:
            continue
        a, b, L, nrm = e["a"], e["b"], e["L"], e["n"]
        front = id(e) in front_ids
        st = e.get("st", [])
        shop = bool(v.ground and st and st[0][0] == 0 and st[0][1] == B_SHOP)
        if v.ground and not shop and family not in ("glass", "metal"):
            gh = 0.95 if note.get("granite") == "two" else note.get("granite", 0.38)
            blk_slab(dm, "blk_granite" if family != "concrete" else trim, a, b, nrm, -0.2, gh, 0.06, ends=False)
            blk_slab(dm, "blk_granite" if family != "concrete" else trim, a, b, nrm, gh - 0.06, gh, 0.09, ends=False)
            if note.get("granite") == "two" and len(ys) > 3:
                blk_slab(mesh, "blk_granite", a, b, nrm, ys[2] - 0.14, ys[2] + 0.14, 0.1, ends=False, bottom=True)
        if v.ground and masonry and len(ys) > 3 and not shop:
            blk_slab(dm, trim, a, b, nrm, ys[1] - 0.1, ys[1] + 0.12, 0.08, ends=False, bottom=True)
        if note.get("courses") == "front" and front:
            for y in ys[2:-1]:
                blk_slab(dm, trim, a, b, nrm, y - 0.08, y + 0.1, 0.07, ends=False, bottom=True)
        if note.get("band") and len(ys) > 3:
            blk_slab(mesh, "blk_band", a, b, nrm, ys[-2] - 0.25, ys[-2] + 0.25, 0.1, bottom=True)
        for (k, band, y0, y1, nb) in st:
            if shop and k == 0:
                continue
            if note.get("arcade") and k == 0 and front:
                blk_arcade(mesh, v, e, y0, y1, nb, trim)
                continue
            if note.get("sills") and k >= 1 and WINDOWS.get(band):
                py1 = max(r[3] for r in WINDOWS[band])
                ysl = y1 - (y1 - y0) * (py1 + 3) / BAND_H
                blk_slab(dm, trim, a, b, nrm, ysl - 0.12, ysl, 0.07, ends=False, bottom=True)
            sill, lintel = blk_storey_policy(front, k)
            if not sill:
                continue
            frame = None
            if note.get("frames") and front:
                lo, hi, first = note["frames"]
                frame = lo if k < first else hi
            blk_windows(dm, band, e, y0, y1, nb, trim, lintel=lintel, sill=not note.get("sills") or k == 0, frame=frame)
            if note.get("grilles") and k == 0:
                blk_grilles(dm, band, e, y0, y1, nb)
        if shop and st[0][4] >= 1:
            door = None
            if fronts and e is fronts[0] and v.door:
                door = st[0][4] // 2
                shop_front = e
            blk_shopfront(mesh, v, e, st[0][2], st[0][3], st[0][4], door, sign, trim)
        if front and note.get("relief") and st:
            k, band, y0, y1, nb = st[-1]
            h = y1 - y0
            for i in range(nb):
                p = blk_at(a, b, (i + 36 / TEX_W) / nb, nrm)
                q = blk_at(a, b, (i + 92 / TEX_W) / nb, nrm)
                blk_slab(dm, "blk_relief", p, q, nrm, y1 - h * 16 / BAND_H, y1 - h * 4 / BAND_H, 0.06)
        if front and (note.get("consoles") or getattr(v, "otype", None) == "apt") and v.cornice:
            n = max(2, int(L / 1.4))
            for m in range(n + 1):
                t = min(max(m / n, 0.15 / L), 1 - 0.15 / L)
                blk_post(dm, trim, a, b, t, nrm, 0.09, top - ch - 0.5, top - ch, lip * 0.85, top=False)
    return shop_front


def blk_roof(mesh, v, rings, y_roof, rng):
    """Roof furniture on flat roofs, set back from every edge: a stair bulkhead with its door, a
    lift overrun on the taller ones, a few vents and condensing units (no water tanks: Boston roofs
    carry hatches and plant, not New York tanks)."""
    area = abs(signed_area(rings[0])) - sum(abs(signed_area(hh)) for hh in rings[1:])
    if area < 80 or v.top < 6:
        return
    note = blk_note(v)
    centre, eu, ev, hu, hv = obb(rings[0])
    r = random.Random(h32(v.key + "|blkroof"))
    family = facade_mats(v)[3]
    taken = []

    def spot(mind, sep, tries=60):
        for _ in range(tries):
            su, sv = r.uniform(-0.85, 0.85), r.uniform(-0.85, 0.85)
            p = (centre[0] + eu[0] * su * hu + ev[0] * sv * hv, centre[1] + eu[1] * su * hu + ev[1] * sv * hv)
            if poly_contains(rings, p) and min_edge_dist(rings, p) >= mind and all(dist(p, q) >= sep + s for q, s in taken):
                return p
        return None
    if note.get("plant"):
        pw, pd, ph = note["plant"]
        pw, pd = min(pw, hu * 1.2), min(pd, hv * 1.2)
        mesh.box("blk_unit", centre, eu, pw / 2, pd / 2, y_roof, y_roof + ph, top_mat="roof_metal")
        for k in range(4):   # louvre bands
            yy = y_roof + 1.2 + k * 1.3
            blk_slab(mesh.detail, "blk_vent", (centre[0] - eu[0] * pw / 2 - ev[0] * pd / 2, centre[1] - eu[1] * pw / 2 - ev[1] * pd / 2),
                     (centre[0] + eu[0] * pw / 2 - ev[0] * pd / 2, centre[1] + eu[1] * pw / 2 - ev[1] * pd / 2),
                     (-ev[0], -ev[1]), yy, yy + 0.12, 0.06, ends=False)
        taken.append((centre, max(pw, pd) / 2 + 1.0))
    if v.top >= 9.5 and area >= 140:
        p = spot(3.0, 2.5)
        if p:
            mat = "wall_" + family if family not in ("glass",) else "mech"
            mesh.box(mat, p, eu, 1.3, 1.6, y_roof, y_roof + 2.7, top_mat="roof_dark")
            door_c = (p[0] + eu[0] * 1.31, p[1] + eu[1] * 1.31)
            n = eu
            dl = (door_c[0] - ev[0] * 0.45, door_c[1] - ev[1] * 0.45)
            dr = (door_c[0] + ev[0] * 0.45, door_c[1] + ev[1] * 0.45)
            # the door on the bulkhead's +eu face (outward normal eu: right of dl -> dr is +eu? pick the order that faces out)
            if right_normal(dl, dr)[0] * n[0] + right_normal(dl, dr)[1] * n[1] < 0:
                dl, dr = dr, dl
            mesh.detail.wall("blk_service", dl, dr, y_roof, y_roof + 2.1)
            taken.append((p, 2.2))
            if v.top >= 16 and area >= 300:
                p2 = (p[0] - eu[0] * 2.5, p[1] - eu[1] * 2.5)
                if poly_contains(rings, p2) and min_edge_dist(rings, p2) >= 2.6:
                    mesh.box(mat, p2, eu, 1.2, 1.3, y_roof, y_roof + 3.5, top_mat="roof_dark")
                    taken.append((p2, 1.8))
    dm = mesh.detail
    for _ in range(min(6, 1 + int(area // 260))):
        p = spot(1.2, 0.8, 30)
        if p:
            hgt = r.uniform(0.45, 0.9)
            dm.box("blk_vent", p, eu, 0.18, 0.18, y_roof, y_roof + hgt, top_mat="blk_vent")
            dm.box("blk_vent", p, eu, 0.28, 0.28, y_roof + hgt, y_roof + hgt + 0.08, top_mat="roof_dark", bottom=True)
            taken.append((p, 0.4))
    if area >= 180 and v.top >= 8:
        for _ in range(min(3, 1 + int(area // 900))):
            p = spot(2.0, 1.0, 30)
            if p:
                dm.box("blk_unit", p, eu, 0.55, 0.4, y_roof, y_roof + 0.95, top_mat="blk_vent")
                dm.box("blk_iron", (p[0] + ev[0] * 0.41, p[1] + ev[1] * 0.41), eu, 0.3, 0.005, y_roof + 0.25, y_roof + 0.8)
                taken.append((p, 0.9))


def blk_ord_front(mesh, v, info, fronts, front_ids, ys, fbands, obands, bays, main, doors=None, gaps=None, cap=True):
    """Depth for the apt, shop and auto types: storefront and showroom kits on their ground storeys,
    fascia mouldings, base course, and sills and lintels by blk_storey_policy. doors: {id(edge):
    bay} for the shop or showroom door; gaps: spans of `main` (0..1) kept clear for another door."""
    trim = getattr(v, "trim_mat", None) or blk_trim(v)
    dm = mesh.detail
    family = facade_mats(v)[3]
    sign = v.ord.get("fascia") or BLK_SIGNS[h32(v.key + "|sign") % len(BLK_SIGNS)]
    doors = doors or {}
    for e in info:
        if e["party"] or not e["outer"] or e["L"] < 1.0:
            continue
        a, b, L, nrm = e["a"], e["b"], e["L"], e["n"]
        front = id(e) in front_ids
        bands = fbands if front else obands
        if bands[0] not in (B_SHOP, B_ORD_SHOW) and family in ("brick", "buff", "limestone"):
            blk_slab(dm, "blk_granite", a, b, nrm, -0.2, 0.38, 0.06, ends=False)
        for k in range(len(ys) - 1):
            band, y0, y1 = bands[k], ys[k], ys[k + 1]
            if isinstance(band, str):
                if front and k > 0:    # the shop type's blank fascia storey: a cap and a base fillet
                    blk_slab(mesh, trim, a, b, nrm, y1 - 0.12, y1 + 0.06, 0.18, bottom=True)
                    blk_slab(dm, trim, a, b, nrm, y0, y0 + 0.1, 0.07, ends=False)
                continue
            bay = bays.get(band, 2.9)
            nb = 0 if L < bay * 0.55 else max(1, round(L / bay))
            if not nb:
                continue
            if band == B_SHOP and k == 0:
                blk_shopfront(mesh, v, e, y0, y1, nb, doors.get(id(e)), sign, trim, gaps=gaps if e is main else None, cap=cap)
            elif band == B_ORD_SHOW and k == 0:
                blk_showroom(mesh, e, y0, y1, nb, "ord_cream", door=doors.get(id(e)), gaps=gaps if e is main else None)
            else:
                sill, lintel = blk_storey_policy(front, k)
                if sill:
                    blk_windows(dm, band, e, y0, y1, nb, trim, lintel=lintel)


def blk_service_door(mesh, a, b, nrm, t, y0=-0.05):
    """A flush painted metal service door with a small vision panel, in a plain frame."""
    dm = mesh.detail
    L = dist(a, b)
    eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    c = blk_at(a, b, t, nrm)
    p = (c[0] - eu[0] * 0.48, c[1] - eu[1] * 0.48)
    q = (c[0] + eu[0] * 0.48, c[1] + eu[1] * 0.48)
    blk_slab(dm, "blk_frame", p, q, nrm, y0, y0 + 2.25, 0.05, top=True)
    p2 = (c[0] - eu[0] * 0.42, c[1] - eu[1] * 0.42)
    q2 = (c[0] + eu[0] * 0.42, c[1] + eu[1] * 0.42)
    blk_slab(dm, "blk_service", p2, q2, nrm, y0, y0 + 2.18, 0.07, ends=False, top=False)
    p3 = (c[0] - eu[0] * 0.1 + eu[0] * 0.15, c[1] - eu[1] * 0.1 + eu[1] * 0.15)
    q3 = (c[0] + eu[0] * 0.1 + eu[0] * 0.15, c[1] + eu[1] * 0.1 + eu[1] * 0.15)
    blk_slab(dm, "glass_dark", p3, q3, nrm, y0 + 1.4, y0 + 1.75, 0.075, ends=False, top=False)


SHARED_INSET = 0.04  # shared party walls sit just inside the footprint, so neighbours never overlap


def party_edges(v, ctx, exclude):
    """Per ring, per edge: (party?, neighbour height, shared?). Shared = a neighbour at least as tall
    stands against this wall, so it gets no outward offset, cornice or parapet (rowhouses)."""
    out = []
    for ring in v.rings:
        flags = []
        n = len(ring)
        for i in range(n):
            ra, rb = ring[i], ring[(i + 1) % n]
            party, nh = False, 0.0
            if v.party and dist(ra, rb) > 0.05:
                nrm = right_normal(ra, rb)
                for t in (0.5, 0.2, 0.8):
                    probe = (ra[0] + (rb[0] - ra[0]) * t + nrm[0] * 1.2, ra[1] + (rb[1] - ra[1]) * t + nrm[1] * 1.2)
                    key = ctx.footprint_at(probe, exclude)
                    if key:
                        party = True
                        nh = max(nh, ctx.heights.get(key, v.top))
            flags.append((party, nh, party and nh >= v.top - 0.6))
        out.append(flags)
    return out


def build_volume(mesh, v, ctx, exclude, rng):
    """Walls, ground floor, doors and roof for one volume. Returns the top of the model (m)."""
    if getattr(v, "otype", None):
        return build_ordinary(mesh, v, ctx, exclude, rng)  # one of the street types (ordinary_configure)
    v.edges = party_edges(v, ctx, exclude)
    rings_o = [offset_ring_var(r, [-SHARED_INSET if f[2] else wall_out(v.top) for f in fl])
               for r, fl in zip(v.rings, v.edges)]
    # blocks: what the survey says about this building (BLK_NOTES) and whether it is a landmark's
    # piece (the landmark agents own those: they get no facade pass here)
    blk_on = not any(LANDMARKS.get(k) for k in exclude)
    note = blk_note(v) if blk_on else {}
    v.blk_off = not blk_on
    if note.get("ground") == "brick" and v.bands and v.bands[1] == B_SHOP:
        v.bands = (v.bands[0], B_BRICK_GROUND) + tuple(v.bands[2:])
    if "cornice" in note:
        v.cornice = note["cornice"]
    if note.get("cornice_mat"):
        v.trim_mat = note["cornice_mat"]
    if note.get("lip"):
        v.lip = note["lip"]
    y0 = v.base - 0.3 if v.base > 0.5 else -0.2
    y_eave = v.top + roof_up(v.top)
    info, ys = build_walls(mesh, v, ctx, rings_o, y0, y_eave, exclude)
    _, _, _, family, cornice, _ = facade_mats(v)
    if v.base > 0.5:
        mesh.flat("trim_white" if v.style == "cds" else "wall_" + family, rings_o, y0, False)
    fronts = street_edges(v, info, ctx, v.tags) if (v.door or v.bays or v.canopy or v.arcade) and v.ground else []
    if v.ground and v.bands and v.bands[1] == B_SHOP and ctx.storefront is None:
        # The shop storey's sign band is its top 12/64 (see the B_SHOP band); a canopy sits
        # 0.3-0.6 m under the storey line, 1.8 m deep, along fronts[0].
        ctx.storefront = {"top": ys[1], "canopy": (fronts[0]["a"], fronts[0]["b"]) if v.canopy and fronts else None}
    if v.fascia:
        trim = CORNICE_MAT[cornice]
        for e in info:
            if e["party"]:
                continue
            a, b = e["a"], e["b"]
            nrm = e["n"]
            a2 = (a[0] + nrm[0] * 0.4, a[1] + nrm[1] * 0.4)
            b2 = (b[0] + nrm[0] * 0.4, b[1] + nrm[1] * 0.4)
            for y in ys[1:-1]:
                mesh.wall(trim, a2, b2, y - 0.35, y)
                mesh.face(trim, [(a2[0], y, -a2[1]), (b2[0], y, -b2[1]), (b[0], y, -b[1]), (a[0], y, -a[1])])
                mesh.face(trim, [(a[0], y - 0.35, -a[1]), (b[0], y - 0.35, -b[1]), (b2[0], y - 0.35, -b2[1]), (a2[0], y - 0.35, -a2[1])])
    if v.fins:
        add_fins(mesh, v, info, ys, y_eave)
    if v.arcade and fronts:
        add_arcade(mesh, v, info, fronts, ys)
    shop_front = blk_facade(mesh, v, ctx, info, fronts, ys, y_eave) if blk_on else None
    if v.canopy and fronts:
        for e in fronts[:1]:
            a, b, L, nrm = e["a"], e["b"], e["L"], e["n"]
            eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
            if v.canopy == "barrel":
                # a long curved awning (quarter barrel) springing from the wall over the sidewalk
                d, h0 = 3.2, ys[1] - 0.4
                a0 = (a[0] + eu[0] * L * 0.05, a[1] + eu[1] * L * 0.05)
                b0 = (b[0] - eu[0] * L * 0.05, b[1] - eu[1] * L * 0.05)
                K = 6
                pts = [(d * math.sin(math.pi / 2 * k / K), h0 - 2.4 + 2.4 * math.cos(math.pi / 2 * k / K) + 2.4 * 0) for k in range(K + 1)]
                pts = [(d * (1 - math.cos(math.pi / 2 * k / K)), h0 - 2.0 * (1 - math.sin(math.pi / 2 * k / K)) + 0.0) for k in range(K + 1)]
                pts = [(d * math.sin(math.pi / 2 * k / K), h0 - 2.2 + 2.2 * math.cos(math.pi / 2 * k / K)) for k in range(K + 1)]
                for k in range(K):
                    (o0, y0_), (o1, y1_) = pts[k], pts[k + 1]
                    q = [(a0[0] + nrm[0] * o0, y0_, -(a0[1] + nrm[1] * o0)), (b0[0] + nrm[0] * o0, y0_, -(b0[1] + nrm[1] * o0)),
                         (b0[0] + nrm[0] * o1, y1_, -(b0[1] + nrm[1] * o1)), (a0[0] + nrm[0] * o1, y1_, -(a0[1] + nrm[1] * o1))]
                    mesh.face("awning", q[::-1])
                    mesh.face("trim_metal", q)
            else:
                c = ((a[0] + b[0]) / 2 + nrm[0] * 0.9, (a[1] + b[1]) / 2 + nrm[1] * 0.9)
                mesh.box("trim_metal", c, eu, L / 2 * 0.9, 0.9, ys[1] - 0.6, ys[1] - 0.3, top_mat="trim_metal", bottom=True)
                if blk_on:   # its fascia lip and tie rods back to the wall
                    blk_slab(mesh, "trim_metal", blk_at(a, b, 0.05, nrm, 1.8), blk_at(a, b, 0.95, nrm, 1.8), nrm,
                             ys[1] - 0.72, ys[1] - 0.3, 0.04, bottom=True)
                    k = max(2, int(L * 0.9 / 3.5))
                    for m in range(k + 1):
                        tt = 0.05 + 0.9 * m / k
                        base = blk_at(a, b, tt, nrm, 0.0)
                        tip = blk_at(a, b, tt, nrm, 1.65)
                        pts = [(tip[0] - eu[0] * 0.02, ys[1] - 0.3, -(tip[1] - eu[1] * 0.02)), (tip[0] + eu[0] * 0.02, ys[1] - 0.3, -(tip[1] + eu[1] * 0.02)),
                               (base[0] + eu[0] * 0.02, ys[1] + 0.8, -(base[1] + eu[1] * 0.02)), (base[0] - eu[0] * 0.02, ys[1] + 0.8, -(base[1] - eu[1] * 0.02))]
                        mesh.detail.face("blk_iron", pts)
                        mesh.detail.face("blk_iron", pts[::-1])
    top = rim = y_eave  # rim: where a pitched or mansard roof starts
    if v.roof == "mansard" and len(v.rings) == 1:
        t = mansard_top(mesh, v, rings_o, y_eave, fronts[:1])
        if t is None:
            v.roof = "flat"
        else:
            top = t
    if v.roof in ("gabled", "hipped", "pyramidal", "round", "vault", "quadruple_saltbox", "saltbox", "half-hipped") and len(v.rings) == 1:
        top = pitched_top(mesh, v, rings_o[0], y_eave, v.roof)
    elif v.roof != "mansard" or top == y_eave:
        build_flat_top(mesh, v, rings_o, y_eave, info, rng)
        top = rim = y_eave + v.parapet
        if v.mech:
            add_mech(mesh, v, v.rings, y_eave, rng)
        if v.chimneys:
            for e in info:
                if e["party"] and e["L"] > 6 and rng.random() < 0.7:
                    c = (e["mid"][0] - e["n"][0] * 0.6, e["mid"][1] - e["n"][1] * 0.6)
                    eu = ((e["b"][0] - e["a"][0]) / e["L"], (e["b"][1] - e["a"][1]) / e["L"])
                    mesh.box("chimney", c, eu, 0.9, 0.35, y_eave, y_eave + v.parapet + 1.4, top_mat="roof_dark")
            # roof hatch and a skylight (Boston rowhouses have these, not New York water tanks)
            centre, eu2, ev2, hu2, hv2 = obb(v.rings[0])
            if hu2 > 4 and hv2 > 2:
                mesh.box("hatch", (centre[0] + eu2[0] * hu2 * 0.3, centre[1] + eu2[1] * hu2 * 0.3), eu2, 0.5, 0.5, y_eave, y_eave + 0.6, top_mat="hatch")
                mesh.box("glass_dark", (centre[0] - eu2[0] * hu2 * 0.25, centre[1] - eu2[1] * hu2 * 0.25), eu2, 0.8, 0.6, y_eave, y_eave + 0.35, top_mat="glass_rail")
        if v.terrace:
            for r in v.rings[:1]:
                ins = offset_ring(r, -2.0)
                if inset_ok(r, ins):
                    mesh.flat("roof_green", [ins], y_eave + 0.08, True)
        if blk_on:
            building_clutter_generic(mesh, v, y_eave)   # building-clutter
    if v.ground and fronts:
        if v.bays:
            avoid = 0.78 if h32(v.key + "d") % 2 else 0.22
            add_bay(mesh, v, fronts[0], 1.1, ys[-2] if len(ys) > 2 else ys[-1], avoid)
        if v.door and shop_front is None:
            kind = "row" if v.stoop else ("big" if v.top > 25 or abs(signed_area(v.rings[0])) > 1500 else "small")
            if note.get("service"):
                blk_service_door(mesh, fronts[0]["a"], fronts[0]["b"], fronts[0]["n"], 0.5, y0=0.28)
                blk_steps(mesh, fronts[0]["a"], fronts[0]["b"], fronts[0]["n"], 0.5, 0.75, 2, rise=0.15, tread=0.3)
            else:
                n_doors = note.get("canopies", 1)
                for e in fronts[:n_doors]:
                    add_door(mesh, v, e, 1.1 if v.stoop else 0.0, kind, rng, canopy=True if note.get("canopies") else None)
    ctx.record(v.rings[0], v.base, rim)
    return top


# ------------------------------------------------------------------------------------------------
# Landmarks
# ------------------------------------------------------------------------------------------------

def tower(mesh, ring, y0, y1, storeys, spacing, key, roof="pyramid", band=B_LANCET, pinnacles=True, cap=None, cap_ratio=0.55):
    """A square gothic tower: lancet storeys, crenellated parapet, corner pinnacles, low pyramid."""
    ring = oriented(ring, True)
    ro = ring
    n = len(ro)
    ys = [y0 + (y1 - y0) * k / storeys for k in range(storeys + 1)]
    vb, vt = band_v(band)
    for i in range(n):
        a, b = ro[i], ro[(i + 1) % n]
        u1 = float(max(1, round(dist(a, b) / spacing)))
        for k in range(storeys):
            mesh.wall("facade_" + str(h32(key) % 2), a, b, ys[k], ys[k + 1], (0.0, u1, vb, vt))
    rc = offset_ring(ro, 0.35)
    for i in range(n):
        j = (i + 1) % n
        mesh.wall("trim_stone", rc[i], rc[j], y1, y1 + 0.6)
        mesh.face("trim_stone", [(ro[i][0], y1, -ro[i][1]), (ro[j][0], y1, -ro[j][1]), (rc[j][0], y1, -rc[j][1]), (rc[i][0], y1, -rc[i][1])])
    mesh.flat("trim_stone", [rc], y1 + 0.6, True)
    for i in range(n):
        a, b = rc[i], rc[(i + 1) % n]
        L = dist(a, b)
        eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        nrm = right_normal(a, b)
        k = max(2, int(L // 1.6))
        for m in range(1, k):
            t = m / k
            c = (a[0] + (b[0] - a[0]) * t - nrm[0] * 0.25, a[1] + (b[1] - a[1]) * t - nrm[1] * 0.25)
            mesh.box("trim_stone", c, eu, 0.35, 0.25, y1 + 0.6, y1 + 1.4)
    cx = sum(p[0] for p in ro) / n
    cy = sum(p[1] for p in ro) / n
    side = min(dist(ro[i], ro[(i + 1) % n]) for i in range(n))
    top = y1 + 1.4
    if pinnacles:
        for p in rc:
            q = (p[0] + (cx - p[0]) * 0.08, p[1] + (cy - p[1]) * 0.08)
            sq = [(q[0] - 0.5, q[1] - 0.5), (q[0] + 0.5, q[1] - 0.5), (q[0] + 0.5, q[1] + 0.5), (q[0] - 0.5, q[1] + 0.5)]
            mesh.prism("trim_stone", sq, y1, y1 + 3.2)
            mesh.pyramid("trim_stone", sq, y1 + 3.2, y1 + 5.6)
        top = y1 + 5.6
    if roof is None:
        pass
    elif roof == "pyramid":
        inner = offset_ring(ro, -0.6)
        mesh.pyramid(cap or "slate", inner, y1 + 0.6, y1 + 0.6 + side * cap_ratio)
        top = max(top, y1 + 0.6 + side * cap_ratio)
    return top


# ---- Marsh Chapel and the two plaza arcades ------------------------------------------------------
# Heights. BU's own filing gives 65 ft (19.8 m) for the chapel, which has no tower, so that is the
# ridge of the nave. The eave and the arcades' 4.1 m parapet are from refs/survey/landmark-corrections.md.
CHAPEL_EAVE = 13.0        # nave (clerestory) eave; not published, estimated
CHAPEL_RIDGE = 19.8
CHAPEL_ARCADE_TOP = 4.1
# The long sides (survey batch 2): a lower aisle with its own lean-to roof, and the nave wall
# rising behind it as a clerestory of tall traceried windows with buttresses between them.
CHAPEL_BAYS = 7           # clerestory bays per side. Only 3 were counted before trees blocked the
                          # view; 7 is the footprint length (~33 m) over a ~4.7 m bay. Unconfirmed.
CHAPEL_NAVE_HALF = 5.6    # half width of the clerestory (nave) walls, drawn; the aisles take the rest
CHAPEL_AISLE_LO = 5.4     # top of the outer aisle wall
CHAPEL_AISLE_HI = 7.2     # where the aisle's lean-to roof meets the clerestory wall
# Marsh Plaza details the chapel places: the flagpole toward the plaza's east side (lng, lat).
CHAPEL_FLAGPOLE = (-71.1062101, 42.3503597)
# The bollard row along the plaza's south edge, where the paving meets the Comm Ave sidewalk.
# ground.json has no plaza polygon in front of the chapel, so the row follows the north Comm Ave
# sidewalk footway (its centreline runs through the two points below, local metres) and spans
# the plaza between the Theology and CAS building lines (local x).
CHAPEL_BOLLARD_LINE = ((87.1, 23.2), (216.2, 2.7))
CHAPEL_BOLLARD_OFFSET = 2.0       # north of the sidewalk centreline (m)
CHAPEL_BOLLARD_SPAN = (50.0, 113.0)
CHAPEL_BOLLARD_SPACING = 2.2      # every 2 to 2.5 m
CHAPEL_BOLLARD_HEIGHT = 0.85      # waist high
CHAPEL_PARAPET_H = 0.8            # the carved arcaded parapet along the top of each clerestory wall


def chapel_xy(F, u, v):
    c, e, n = F
    return (c[0] + u * e[0] + v * n[0], c[1] + u * e[1] + v * n[1])


def chapel_p(F, u, v, h):
    x, y = chapel_xy(F, u, v)
    return (x, h, -y)


def chapel_dir(F, du, dv, dh=0.0):
    c, e, n = F
    return (du * e[0] + dv * n[0], dh, -(du * e[1] + dv * n[1]))


def chapel_face(mesh, mat, pts, want, uvs=None):
    """mesh.face, turned so its normal points along `want` (a 3D direction)."""
    nx = ny = nz = 0.0
    k = len(pts)
    for i in range(k):
        x1, y1, z1 = pts[i]
        x2, y2, z2 = pts[(i + 1) % k]
        nx += (y1 - y2) * (z1 + z2)
        ny += (z1 - z2) * (x1 + x2)
        nz += (x1 - x2) * (y1 + y2)
    if nx * want[0] + ny * want[1] + nz * want[2] < 0:
        pts = pts[::-1]
        uvs = uvs[::-1] if uvs else None
    mesh.face(mat, pts, uvs)


def chapel_box(mesh, mat, F, u0, u1, v0, v1, h0, h1, top=True):
    ring = [chapel_xy(F, u0, v0), chapel_xy(F, u1, v0), chapel_xy(F, u1, v1), chapel_xy(F, u0, v1)]
    mesh.prism(mat, ring, h0, h1, mat if top else None)
    return ring


def chapel_arch_y(o, s):
    """Height of the intrados of pointed arch o = (centre, half width, spring, rise) at s. A rise
    below the half width gives a drop (four-centred looking) arch, still pointed at the crown."""
    c, half, ys, rise = o
    cc = (rise * rise - half * half) / (2.0 * half)
    R = half + cc
    d = min(abs(s - c), half)
    return ys + math.sqrt(max(0.0, R * R - (d + cc) ** 2))


def chapel_arch_breaks(o, k=6):
    c, half = o[0], o[1]
    return [c - half + half * i / k for i in range(k)] + [c] + [c + half * i / k for i in range(1, k + 1)]


def chapel_pierced(mesh, mat, pt, want, s0, s1, top, kinks=(), openings=(), bottom=0.0, uvmap=None):
    """A wall from s0 to s1 (pt(s, h) -> 3D point on its plane), from `bottom` up to top(s), with
    pointed-arch openings cut out of it. Drawn as vertical strips (each a convex quad)."""
    br = [s0, s1] + [k for k in kinks]
    for o in openings:
        br += chapel_arch_breaks(o)
    br = sorted(set(round(s, 5) for s in br if s0 - 1e-6 <= s <= s1 + 1e-6))
    for sa, sb in zip(br, br[1:]):
        if sb - sa < 1e-3:
            continue
        m = (sa + sb) / 2
        o = next((o for o in openings if abs(m - o[0]) < o[1]), None)
        ta, tb = top(sa), top(sb)
        if o:
            ya, yb = min(chapel_arch_y(o, sa), ta), min(chapel_arch_y(o, sb), tb)
        else:
            ya = yb = bottom
        if ta - ya < 1e-3 and tb - yb < 1e-3:
            continue
        q = [(sa, ya), (sb, yb), (sb, tb), (sa, ta)]
        chapel_face(mesh, mat, [pt(s, h) for s, h in q], want, [uvmap(s, h) for s, h in q] if uvmap else None)


def chapel_arch_fill(mesh, mat, pt, want, o, s0, s1, bottom, uvmap=None):
    """The back of a recessed pointed arch: strips from `bottom` up to the arch curve."""
    br = sorted(set(round(s, 5) for s in chapel_arch_breaks(o) if s0 - 1e-6 <= s <= s1 + 1e-6) | {s0, s1})
    for sa, sb in zip(br, br[1:]):
        if sb - sa < 1e-3:
            continue
        q = [(sa, bottom), (sb, bottom), (sb, chapel_arch_y(o, sb)), (sa, chapel_arch_y(o, sa))]
        chapel_face(mesh, mat, [pt(s, h) for s, h in q], want, [uvmap(s, h) for s, h in q] if uvmap else None)


def chapel_reveal(mesh, mat, pt_out, pt_in, o, s0, s1, bottom):
    """Jambs and soffit of a pointed opening through a wall between planes pt_out and pt_in,
    clipped to [s0, s1] (a partial arch meets a wall at one side)."""
    c, half, ys, rise = o
    lo, hi = max(c - half, s0), min(c + half, s1)
    if hi - lo < 1e-3:
        return
    along = tuple(b - a for a, b in zip(pt_out(c - 1.0, 0.0), pt_out(c + 1.0, 0.0)))
    if c - half >= s0 - 1e-6:
        s = c - half
        chapel_face(mesh, mat, [pt_out(s, bottom), pt_in(s, bottom), pt_in(s, ys), pt_out(s, ys)], along)
    if c + half <= s1 + 1e-6:
        s = c + half
        chapel_face(mesh, mat, [pt_out(s, bottom), pt_in(s, bottom), pt_in(s, ys), pt_out(s, ys)],
                    (-along[0], -along[1], -along[2]))
    br = sorted(set(round(s, 5) for s in chapel_arch_breaks(o) if lo - 1e-6 <= s <= hi + 1e-6) | {lo, hi})
    mid = pt_out(c, ys)
    for sa, sb in zip(br, br[1:]):
        if sb - sa < 1e-3:
            continue
        ya, yb = chapel_arch_y(o, sa), chapel_arch_y(o, sb)
        p0, p1 = pt_out(sa, ya), pt_out(sb, yb)
        want = (mid[0] - (p0[0] + p1[0]) / 2, mid[1] - (p0[1] + p1[1]) / 2, mid[2] - (p0[2] + p1[2]) / 2)
        chapel_face(mesh, mat, [p0, p1, pt_in(sb, yb), pt_in(sa, ya)], want)


def chapel_band_uv(band, s0, s1, h0, h1):
    """uv map for a face that shows the whole of atlas band `band` stretched over s0..s1, h0..h1."""
    vb, vt = band_v(band)
    return lambda s, h: ((s - s0) / (s1 - s0), vb + (vt - vb) * (h - h0) / (h1 - h0))


def chapel_rake(mesh, mat, F, u0, h0, u1, h1, v0, v1, t=0.35):
    """Sloped coping on a gable edge from (u0, h0) to (u1, h1), running back from its outer face
    at v0 to v1."""
    up = (0.0, 1.0, 0.0)
    chapel_face(mesh, mat, [chapel_p(F, u0, v0, h0 + t), chapel_p(F, u1, v0, h1 + t), chapel_p(F, u1, v1, h1 + t),
                            chapel_p(F, u0, v1, h0 + t)], up)
    chapel_face(mesh, mat, [chapel_p(F, u0, v0, h0), chapel_p(F, u1, v0, h1), chapel_p(F, u1, v0, h1 + t),
                            chapel_p(F, u0, v0, h0 + t)], chapel_dir(F, 0, v0 - v1))


def chapel_pinnacle(mesh, F, u, v, base_top, shaft_top, spire_top, r=0.5):
    """Slender octagonal pinnacle with a stone spirelet, standing on a buttress at (u, v)."""
    c = chapel_xy(F, u, v)
    oct_ = [(c[0] + r * math.cos(math.pi / 8 + k * math.pi / 4), c[1] + r * math.sin(math.pi / 8 + k * math.pi / 4))
            for k in range(8)]
    mesh.prism("chapel_trim", oct_, base_top, shaft_top)
    ring = [(c[0] + (r + 0.12) * math.cos(math.pi / 8 + k * math.pi / 4), c[1] + (r + 0.12) * math.sin(math.pi / 8 + k * math.pi / 4))
            for k in range(8)]
    mesh.prism("chapel_trim", ring, shaft_top, shaft_top + 0.25, "chapel_trim")
    mesh.pyramid("chapel_stone", ring, shaft_top + 0.25, spire_top)


# ---- facade pass, landmarks-a: close-up helpers (docs/plan-facade-pass.md) ----------------------
# Small pieces go on mesh.detail. A wall frame F = (L, eu, nrm, P) maps (s metres along the wall
# from a, y up, d metres out along the outward normal) to a glTF point. Every frame, mullion and
# sill around a painted window stands at least 0.16 m proud, so the night-time lit quad (0.12 m
# proud of the wall) always sits inside it.

def lma_wall(a, b, nrm=None):
    L = dist(a, b)
    eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    if nrm is None:
        nrm = right_normal(a, b)

    def P(s, y, d):
        return (a[0] + eu[0] * s + nrm[0] * d, y, -(a[1] + eu[1] * s + nrm[1] * d))
    return L, eu, nrm, P


def lma_bar(mesh, mat, F, s0, s1, y0, y1, d0, d1, top=True, bottom=True, ends=True):
    """A rectangular moulding standing on the wall plane: front, top, bottom and end faces (the
    back is in the wall)."""
    L, eu, nrm, P = F
    if s1 - s0 < 1e-3 or y1 - y0 < 1e-3:
        return
    out3, al = (nrm[0], 0.0, -nrm[1]), (eu[0], 0.0, -eu[1])
    _face_toward(mesh, mat, [P(s0, y0, d1), P(s1, y0, d1), P(s1, y1, d1), P(s0, y1, d1)], out3)
    if top:
        _face_toward(mesh, mat, [P(s0, y1, d0), P(s1, y1, d0), P(s1, y1, d1), P(s0, y1, d1)], (0.0, 1.0, 0.0))
    if bottom:
        _face_toward(mesh, mat, [P(s0, y0, d0), P(s1, y0, d0), P(s1, y0, d1), P(s0, y0, d1)], (0.0, -1.0, 0.0))
    if ends:
        _face_toward(mesh, mat, [P(s0, y0, d0), P(s0, y0, d1), P(s0, y1, d1), P(s0, y1, d0)], (-al[0], 0.0, -al[2]))
        _face_toward(mesh, mat, [P(s1, y0, d0), P(s1, y0, d1), P(s1, y1, d1), P(s1, y1, d0)], al)


def lma_window(mesh, F, s0, s1, y0, y1, frame="cas_trim", mull="cas_metal", w=0.1, d=0.2, sill=0.08,
               cols=(), rows=(), head=True, md=0.16):
    """Moulded surround round the glass rectangle s0..s1 x y0..y1 (wall metres): jambs, a head and
    a projecting sill, plus slim mullions at s in `cols` and transoms at y in `rows`."""
    lma_bar(mesh, frame, F, s0 - w, s0, y0, y1, 0.0, d, top=False, bottom=False)
    lma_bar(mesh, frame, F, s1, s1 + w, y0, y1, 0.0, d, top=False, bottom=False)
    if head:
        lma_bar(mesh, frame, F, s0 - w, s1 + w, y1, y1 + w, 0.0, d)
    if sill:
        lma_bar(mesh, frame, F, s0 - w - 0.06, s1 + w + 0.06, y0 - sill, y0, 0.0, d + 0.06)
    for s in cols:
        lma_bar(mesh, mull, F, s - 0.035, s + 0.035, y0, y1, 0.0, md, top=False, bottom=False)
    for y in rows:
        lma_bar(mesh, mull, F, s0, s1, y - 0.03, y + 0.03, 0.0, md, ends=False)


def lma_pointed(top, spring, bottom, half):
    """Half width at height y of the painted pointed arch (pointed_halfwidth, in metres): apex at
    `top`, straight sides below `spring`, down to `bottom`."""
    def hw(y):
        if y <= spring:
            return half
        t = min(1.0, (y - spring) / max(1e-6, top - spring))
        return half * max(0.0, math.sqrt(max(0.0, 1 - t * t)) * (1 - 0.35 * t))
    return hw


def lma_arch_levels(top, spring, k=7):
    return [spring + (top - spring) * (1 - math.cos(math.pi / 2 * i / k)) for i in range(k + 1)]


def lma_pierced(mesh, mat, F, d, s0, s1, y0, y1, holes, want=None, uv=None, k=7):
    """A wall face at depth d from s0 to s1, y0 to y1, with pointed openings cut out of it. holes:
    [(centre s, bottom y, spring y, top y, hw(y))]. Drawn as convex quads, textured through uv(s, y)."""
    L, eu, nrm, P = F
    want = want or (nrm[0], 0.0, -nrm[1])

    def quad(q):
        _face_toward(mesh, mat, [P(s, y, d) for s, y in q], want, [uv(s, y) for s, y in q] if uv else None)
    cur = s0
    for c, yb, ys, yt, hw in sorted(holes, key=lambda h: h[0]):
        h0 = hw(yb)
        lo, hi = c - h0, c + h0
        if lo > cur + 1e-3:
            quad([(cur, y0), (lo, y0), (lo, y1), (cur, y1)])
        lv = lma_arch_levels(min(yt, y1), ys, k)
        for sg in (-1, 1):
            for ya, yb_ in zip(lv, lv[1:]):
                quad([(c + sg * hw(ya), ya), (c + sg * hw(yb_), yb_), (c + sg * h0, yb_), (c + sg * h0, ya)])
        if yb > y0 + 1e-3:
            quad([(lo, y0), (hi, y0), (hi, yb), (lo, yb)])
        if y1 > yt + 1e-3:
            quad([(lo, yt), (hi, yt), (hi, y1), (lo, y1)])
        cur = hi
    if s1 > cur + 1e-3:
        quad([(cur, y0), (s1, y0), (s1, y1), (cur, y1)])


def lma_reveal(mesh, mat, F, d0, d1, c, yb, ys, yt, hw, k=7):
    """The jambs and pointed soffit of an opening cut through a wall from depth d0 back to d1."""
    L, eu, nrm, P = F
    lv = [yb] + lma_arch_levels(yt, ys, k)
    for sg in (-1, 1):
        for ya, yb_ in zip(lv, lv[1:]):
            sa, sb = c + sg * hw(ya), c + sg * hw(yb_)
            down = -1.0 if ya >= ys - 1e-6 else 0.0
            want3 = (-sg * eu[0], down, sg * eu[1])
            _face_toward(mesh, mat, [P(sa, ya, d0), P(sb, yb_, d0), P(sb, yb_, d1), P(sa, ya, d1)], want3)


def lma_ring(mesh, mat, F, d, c, ys, yt, hw_out, hw_in, y_foot=None, side=0.0):
    """A pointed moulding (hood mould, arch order, door surround) on the wall plane at depth d:
    the band between the outlines hw_out and hw_in from the springing ys to the apex, standing
    `side` metres proud (its inner edge is drawn as well), with jambs down to y_foot."""
    L, eu, nrm, P = F
    out3 = (nrm[0], 0.0, -nrm[1])
    lv = lma_arch_levels(yt, ys)
    for sg in (-1, 1):
        for ya, yb in zip(lv, lv[1:]):
            q = [(c + sg * hw_in(ya), ya), (c + sg * hw_in(yb), yb), (c + sg * hw_out(yb), yb), (c + sg * hw_out(ya), ya)]
            _face_toward(mesh, mat, [P(s, y, d + side) for s, y in q], out3)
            if side > 0:
                _face_toward(mesh, mat, [P(q[0][0], ya, d), P(q[1][0], yb, d), P(q[1][0], yb, d + side), P(q[0][0], ya, d + side)],
                             (-sg * eu[0], -1.0, sg * eu[1]))
        if y_foot is not None:
            so, si = c + sg * hw_out(ys), c + sg * hw_in(ys)
            lo_, hi_ = min(so, si), max(so, si)
            lma_bar(mesh, mat, F, lo_, hi_, y_foot, ys, d, d + max(side, 0.02), top=False, bottom=False)


def lma_ellipse(mesh, mat, F, d0, d1, cs, cy, rx_o, ry_o, rx_i, ry_i, n=20):
    """An elliptical tracery ring (rose, oculus) standing from depth d0 to d1: its face and its
    inner edge. rx_i = 0 gives a solid disc."""
    L, eu, nrm, P = F
    out3 = (nrm[0], 0.0, -nrm[1])
    for k in range(n):
        a0, a1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        o0 = (cs + rx_o * math.cos(a0), cy + ry_o * math.sin(a0))
        o1 = (cs + rx_o * math.cos(a1), cy + ry_o * math.sin(a1))
        i0 = (cs + rx_i * math.cos(a0), cy + ry_i * math.sin(a0))
        i1 = (cs + rx_i * math.cos(a1), cy + ry_i * math.sin(a1))
        if rx_i > 1e-3:
            _face_toward(mesh, mat, [P(i0[0], i0[1], d1), P(i1[0], i1[1], d1), P(o1[0], o1[1], d1), P(o0[0], o0[1], d1)], out3)
            am = (a0 + a1) / 2
            _face_toward(mesh, mat, [P(i0[0], i0[1], d0), P(i1[0], i1[1], d0), P(i1[0], i1[1], d1), P(i0[0], i0[1], d1)],
                         (-math.cos(am) * eu[0], -math.sin(am), math.cos(am) * eu[1]))
        else:
            _face_toward(mesh, mat, [P(cs, cy, d1), P(o0[0], o0[1], d1), P(o1[0], o1[1], d1)], out3)


def lma_radial(mesh, mat, F, d0, d1, cs, cy, ang, r0, r1, w):
    """A straight tracery bar from radius r0 to r1 at angle ang round (cs, cy), w wide."""
    L, eu, nrm, P = F
    c, s_ = math.cos(ang), math.sin(ang)
    px, py = -s_ * w / 2, c * w / 2
    q = [(cs + c * r0 - px, cy + s_ * r0 - py), (cs + c * r1 - px, cy + s_ * r1 - py),
         (cs + c * r1 + px, cy + s_ * r1 + py), (cs + c * r0 + px, cy + s_ * r0 + py)]
    _face_toward(mesh, mat, [P(x, y, d1) for x, y in q], (nrm[0], 0.0, -nrm[1]))
    for (x0, y0), (x1, y1), sg in ((q[0], q[1], -1), (q[3], q[2], 1)):
        _face_toward(mesh, mat, [P(x0, y0, d0), P(x1, y1, d0), P(x1, y1, d1), P(x0, y0, d1)],
                     (sg * -s_ * eu[0], sg * c, -sg * -s_ * eu[1]))


def lma_leaves(mesh, F, d, c, hw, y0, y1, leaf="lma_gold", rail="lma_gold_dk", rails=(), handles=True):
    """A pair of door leaves filling c-hw..c+hw, y0..y1 on the plane at depth d: flat leaves, a
    meeting stile, raised rails and stiles, and two pulls."""
    lma_bar(mesh, leaf, F, c - hw, c + hw, y0, y1, d, d + 0.04, ends=False)
    lma_bar(mesh, rail, F, c - 0.025, c + 0.025, y0, y1, d + 0.04, d + 0.07, top=False, bottom=False)
    for s0, s1 in ((c - hw, c - hw + 0.09), (c + hw - 0.09, c + hw), (c - hw / 2 - 0.03, c - hw / 2 + 0.03),
                   (c + hw / 2 - 0.03, c + hw / 2 + 0.03)):
        lma_bar(mesh, rail, F, s0, s1, y0, y1, d + 0.04, d + 0.07, top=False, bottom=False)
    for y in (y0 + 0.12,) + tuple(rails) + (y1 - 0.08,):
        lma_bar(mesh, rail, F, c - hw, c + hw, y - 0.045, y + 0.045, d + 0.04, d + 0.07, ends=False)
    if handles:
        for sg in (-1, 1):
            lma_bar(mesh, "lma_metal", F, c + sg * 0.06 - 0.015, c + sg * 0.06 + 0.015, y0 + 0.95, y0 + 1.35, d + 0.07, d + 0.13)


def chapel_detail_front(mesh, F, uc, VF, FU0, FU1, AH, AS, AR, RD):
    """Close-up depth on the plaza front (detail tier): the stepped orders of the great arch with
    their caps, stone mullions, transom, sill and head tracery on the great window, the two
    doorways' moulded surrounds, central pier, lintels and gold leaves, a chamfered base course,
    and the weathered set-offs of the corner buttresses. Every piece lines up with the painted
    B_CHAPEL_2 fill (h = 16.2 m * (1 - row / 64), s = 7.6 m * (px / 128 - 0.5))."""
    D = mesh.detail
    south = (-F[2][0], -F[2][1])
    Ff = lma_wall(chapel_xy(F, uc, VF), chapel_xy(F, uc + 1.0, VF), south)
    a_apex = AS + AR
    px = 2 * AH / 128.0
    row = lambda r: a_apex * (1 - r / 64.0)
    sx = lambda x: -AH + px * x
    dr = -RD
    T, S = "chapel_trim", "chapel_stone"
    # the great window: four stone mullions to the springing, a transom, a deep sill, and the
    # head tracery (a big circle on the axis over two smaller ones)
    w_bot, w_spr = row(39), row(19)
    for k in range(1, 5):
        xm = 14 + 20 * k + 0.5
        lma_bar(D, S, Ff, sx(xm) - 0.08, sx(xm) + 0.08, w_bot, w_spr + 0.25, dr, dr + 0.18, bottom=False)
    lma_bar(D, S, Ff, sx(14), sx(114), row(30) + 0.06, row(28) - 0.06, dr, dr + 0.16)
    lma_bar(D, T, Ff, sx(10), sx(118), row(41), w_bot, dr, dr + 0.3)
    lma_ellipse(D, S, Ff, dr, dr + 0.16, 0.0, row(11.5), 17 * px, 4.6 * a_apex / 64, 17 * px * 0.78, 4.6 * a_apex / 64 * 0.78)
    lma_bar(D, S, Ff, -0.07, 0.07, w_spr + 0.25, row(11.5) - 4.6 * a_apex / 64 * 0.78, dr, dr + 0.16, bottom=False)
    for sg in (-1, 1):
        lma_ellipse(D, S, Ff, dr, dr + 0.14, sg * 31 * px, row(16.5), 10 * px, 2.8 * a_apex / 64, 10 * px * 0.7,
                    2.8 * a_apex / 64 * 0.7, n=14)
    # two pointed doorways split by a stone pier, each with a moulded surround, a lintel under
    # the tympanum and a pair of panelled gold leaves; the landing inside the arch is at 0.78 m
    land = 0.78
    d_top, d_spr = row(42), row(50)
    for sg in (-1, 1):
        dc = sg * 20 * px
        hw_out = lma_pointed(d_top + 0.08, d_spr, 0.0, 17 * px + 0.04)
        hw_in = lma_pointed(row(43), d_spr, 0.0, 15 * px)
        lma_ring(D, T, Ff, dr, dc, d_spr, d_top + 0.08, hw_out, hw_in, y_foot=land, side=0.14)
        lma_bar(D, T, Ff, dc - 15 * px, dc + 15 * px, d_spr - 0.22, d_spr, dr, dr + 0.1)
        lma_leaves(D, Ff, dr, dc, 15 * px - 0.02, land, d_spr - 0.22, rails=(row(56),))
    lma_bar(D, S, Ff, -10 * px / 2 - 0.02, 10 * px / 2 + 0.02, land, d_top - 0.1, dr, dr + 0.26)
    lma_bar(D, T, Ff, -10 * px / 2 - 0.08, 10 * px / 2 + 0.08, d_spr - 0.3, d_spr, dr, dr + 0.32)
    # chamfered base course along the front, between the corner buttresses and the arch
    for s0, s1 in ((FU0 + 0.65 - uc, -AH), (AH, FU1 - 0.65 - uc)):
        lma_bar(D, T, Ff, s0, s1, -0.2, 0.55, 0.0, 0.14, ends=False)   # within collision's GLB_COVER
        _face_toward(D, T, [Ff[3](s0, 0.55, 0.14), Ff[3](s1, 0.55, 0.14), Ff[3](s1, 0.75, 0.0), Ff[3](s0, 0.75, 0.0)],
                     (south[0], 1.0, -south[1]))
    # caps (imposts) at the springing on the arch's jambs and orders
    for sg in (-1, 1):
        for d0, w in ((0.0, AH), (-0.45, AH - 0.3), (-0.9, AH - 0.6)):
            lo, hi = sorted((sg * w, sg * (w + 0.3)))
            lma_bar(D, T, Ff, lo, hi, AS - 0.32, AS, d0, d0 + 0.1)
    # the corner buttresses: plinth and a sloped weathering on the set-off at 7.5 m
    for us, uw in ((-1, FU0), (1, FU1)):
        o0 = uw - 0.95 if us < 0 else uw - 0.65
        chapel_box(D, T, F, o0 - 0.12, o0 + 1.72, VF - 1.07, VF + 0.85, -0.2, 0.55)
        lo = [chapel_p(F, o0, VF - 0.95, 7.5), chapel_p(F, o0 + 1.6, VF - 0.95, 7.5),
              chapel_p(F, o0 + 1.6, VF + 0.85, 7.5), chapel_p(F, o0, VF + 0.85, 7.5)]
        hi = [chapel_p(F, o0 + 0.25, VF - 0.7, 7.9), chapel_p(F, o0 + 1.35, VF - 0.7, 7.9),
              chapel_p(F, o0 + 1.35, VF + 0.65, 7.9), chapel_p(F, o0 + 0.25, VF + 0.65, 7.9)]
        for i, w3 in ((0, chapel_dir(F, 0, -1, 1)), (1, chapel_dir(F, 1, 0, 1)), (3, chapel_dir(F, -1, 0, 1))):
            j = (i + 1) % 4
            chapel_face(D, T, [lo[i], lo[j], hi[j], hi[i]], w3)


def chapel_orders(mesh, F, uc, VF, arch, RD):
    """The great arch as three stepped orders: the outer reveal to 0.45 m, a face at 0.45 m
    stepping in 0.3 m, its reveal to 0.9 m, a second step, and the last reveal back to the recess
    plane. Replaces the single plain reveal; drawn on the main mesh (it is the arch's depth)."""
    c, AH, AS, AR = arch
    R = AH + (AR * AR - AH * AH) / (2 * AH)
    cc = R - AH

    def inset(t):
        return (c, AH - t, AS, math.sqrt(max(0.0, (R - t) ** 2 - cc * cc)))
    o1, o2 = inset(0.3), inset(0.6)
    S = "chapel_stone"
    south = chapel_dir(F, 0, -1)
    plane = lambda d: (lambda s, h: chapel_p(F, s, VF + d, h))
    chapel_reveal(mesh, S, plane(0.0), plane(0.45), arch, c - AH, c + AH, 0.0)
    for o_out, o_in, d in ((arch, o1, 0.45), (o1, o2, 0.9)):
        chapel_pierced(mesh, S, plane(d), south, c - o_out[1], c + o_out[1], lambda s, o=o_out: chapel_arch_y(o, s),
                       kinks=chapel_arch_breaks(o_out), openings=(o_in,))
    chapel_reveal(mesh, S, plane(0.45), plane(0.9), o1, c - o1[1], c + o1[1], 0.0)
    chapel_reveal(mesh, S, plane(0.9), plane(RD), o2, c - o2[1], c + o2[1], 0.0)


def chapel_detail_clerestory(mesh, F, uq, nrm2, VB, nb, bay, h_bot, h_top):
    """Hood moulds with label stops, a stone mullion, a transom and a sill on each clerestory
    window, lined up with the painted B_CHAPEL_1 lancet (cx 64, top 4, spring 24, bottom 58,
    half 21 px of a 128 x 64 bay)."""
    D = mesh.detail
    Fw = lma_wall(chapel_xy(F, uq, VB), chapel_xy(F, uq, VB + 1.0), nrm2)
    row = lambda r: h_top - (h_top - h_bot) * r / 64.0
    T, S = "chapel_trim", "chapel_stone"
    half = 21 * bay / 128
    top, spr, bot = row(4), row(24), row(58)
    for k in range(nb):
        c = (k + 0.5) * bay
        lma_ring(D, T, Fw, 0.0, c, spr, top + 0.32, lma_pointed(top + 0.32, spr, bot, half + 0.26),
                 lma_pointed(top + 0.14, spr, bot, half + 0.1), side=0.12)
        for sg in (-1, 1):   # label stops
            lma_bar(D, T, Fw, min(c + sg * (half + 0.1), c + sg * (half + 0.42)), max(c + sg * (half + 0.1), c + sg * (half + 0.42)),
                    spr - 0.14, spr, 0.0, 0.12)
        lma_bar(D, S, Fw, c - 0.06, c + 0.06, bot, spr + 0.5, 0.0, 0.16, bottom=False)
        lma_bar(D, S, Fw, c - half * 0.98, c + half * 0.98, row(41), row(39), 0.0, 0.14)
        lma_bar(D, T, Fw, c - half - 0.18, c + half + 0.18, bot - 0.14, bot, 0.0, 0.24)


def chapel_detail_back(mesh, F, uc, VK, bd):
    """The river front's recessed arch (B_CHAPEL_4, 6 m x 14.5 m): the rose window's moulded rim,
    middle ring, hub and twelve spokes in stone; sills under the three lancets; the door's
    moulded surround and a pair of dark timber leaves."""
    D = mesh.detail
    north = F[2]
    Fb = lma_wall(chapel_xy(F, uc, VK - bd), chapel_xy(F, uc - 1.0, VK - bd), north)
    px, py = 6.0 / 128, 14.5 / 64
    row = lambda r: 14.5 - py * r
    S, T = "chapel_stone", "chapel_trim"
    cy = row(14)
    R = 49 * px
    lma_ellipse(D, T, Fb, 0.0, 0.22, 0.0, cy, R * 1.08, R * 1.08, R * 0.92, R * 0.92, n=28)
    lma_ellipse(D, S, Fb, 0.0, 0.15, 0.0, cy, R * 0.68, R * 0.68, R * 0.62, R * 0.62, n=24)
    lma_ellipse(D, S, Fb, 0.0, 0.17, 0.0, cy, R * 0.27, R * 0.27, 0.0, 0.0, n=12)
    for k in range(12):
        lma_radial(D, S, Fb, 0.0, 0.14, 0.0, cy, math.pi * k / 6, R * 0.26, R * 0.93, 0.11)
    for x in (34, 64, 94):
        s = (x - 64) * px
        lma_bar(D, T, Fb, s - 10 * px, s + 10 * px, row(40) - 0.12, row(40), 0.0, 0.2)
    dtop, dspr = row(50), row(54)
    lma_ring(D, T, Fb, 0.0, 0.0, dspr, dtop + 0.1, lma_pointed(dtop + 0.1, dspr, 0.0, 22 * px + 0.05),
             lma_pointed(row(51), dspr, 0.0, 19 * px), y_foot=0.0, side=0.14)
    lma_leaves(D, Fb, 0.0, 0.0, 19 * px - 0.02, 0.0, dspr - 0.05, leaf="door", rail="lma_wood_dk", rails=(1.1,))


def landmark_chapel(mesh, b, ctx, rng, vols):
    """Marsh Chapel (Cram & Ferguson, dedicated 1950), per refs/survey/landmark-corrections.md:
    a tower-less Indiana-limestone nave with a steep slate roof. Each long side is a lower aisle
    with its own lean-to roof, and above it the nave wall as a clerestory of tall traceried
    windows with buttresses between (survey batch 2; CHAPEL_BAYS bays, count unconfirmed). The plaza (south) front is ONE steep gable: a single huge recessed pointed
    arch holding two pointed doorways (a pair of gold doors each, a roundel in each
    tympanum, a stone pier between) under a large traceried window, a carved band at
    the springing, two slender corner pinnacles and a cross on the apex, reached by a broad
    flight of steps. The back (BU Beach side) is a plain gable with a rose window, three small
    lancets and a door in a shallow recessed arch. The spired octagonal towers seen beside it
    belong to CAS and the School of Theology, not to the chapel. (The 350 ft bell tower once
    planned behind it was never built.)"""
    v = vols[0]
    ring = v.rings[0]
    W = WALL_OUT
    centre, eu, ev, hu, hv = obb(ring)
    nax = max((eu, ev, (-eu[0], -eu[1]), (-ev[0], -ev[1])), key=lambda a: a[1])  # towards the river
    F = (centre, (nax[1], -nax[0]), nax)
    uv = [((p[0] - centre[0]) * F[1][0] + (p[1] - centre[1]) * F[1][1],
           (p[0] - centre[0]) * nax[0] + (p[1] - centre[1]) * nax[1]) for p in ring]
    vf = min(q[1] for q in uv)
    proj = [q for q in uv if q[1] < vf + 0.6]               # the frontispiece's plaza face
    pu0, pu1 = min(q[0] for q in proj), max(q[0] for q in proj)
    near = [q for q in uv if q[1] < vf + 4.5]
    bu0, bu1 = min(q[0] for q in near), max(q[0] for q in near)
    body = [q for q in near if q[0] < pu0 - 0.3 or q[0] > pu1 + 0.3]
    vb = sum(q[1] for q in body) / len(body) if body else vf + 2.5
    vk = max(q[1] for q in uv)
    uc = (pu0 + pu1) / 2
    FU0, FU1, VF = pu0 - W, pu1 + W, vf - W                 # frontispiece (drawn)
    U0, U1, VB, VK = bu0 - W, bu1 + W, vb - W, vk + W       # nave (drawn)
    hc = CHAPEL_NAVE_HALF
    eave, ridge = CHAPEL_EAVE, CHAPEL_RIDGE
    alo, ahi = CHAPEL_AISLE_LO, CHAPEL_AISLE_HI
    slope = (ridge - eave) / hc
    S, T = "chapel_stone", "chapel_trim"
    south, north = chapel_dir(F, 0, -1), chapel_dir(F, 0, 1)
    west, east = chapel_dir(F, -1, 0), chapel_dir(F, 1, 0)
    up = (0.0, 1.0, 0.0)

    def gable_top(u, apex=ridge):
        return apex - slope * abs(u - uc)

    nb = CHAPEL_BAYS
    bay = (VK - VB) / nb
    vb1, vt1 = band_v(B_CHAPEL_1)
    ov = 0.45
    for sgn, uw, want in ((-1, U0, west), (1, U1, east)):
        uq = uc + sgn * hc                     # the clerestory wall
        aw = abs(uw - uq)                      # aisle width
        ak = (ahi - alo) / aw

        def ah(u, uq=uq, ak=ak):                # height of the lean-to roof at u
            return ahi - ak * abs(u - uq)
        # -- the aisle: a lower outer wall with its own lean-to slate roof --
        q = [(VB, 0.0), (VK, 0.0), (VK, alo), (VB, alo)]
        chapel_face(mesh, S, [chapel_p(F, uw, vv, h) for vv, h in q], want)
        o2 = uw if sgn > 0 else uw - 0.3
        chapel_box(mesh, T, F, o2, o2 + 0.3, VB, VK, alo - 0.4, alo)                # eave course
        o3 = uw if sgn > 0 else uw - 0.2
        chapel_box(mesh, T, F, o3, o3 + 0.2, VB, VK, -0.2, 0.6)                     # base course
        ue = uw + sgn * ov
        chapel_face(mesh, "chapel_slate", [chapel_p(F, ue, VB, alo - ov * ak), chapel_p(F, ue, VK + 0.3, alo - ov * ak),
                                           chapel_p(F, uq, VK + 0.3, ahi), chapel_p(F, uq, VB, ahi)], up)
        for vv, w2 in ((VB, south), (VK, north)):       # aisle end walls under the lean-to
            chapel_face(mesh, S, [chapel_p(F, uw, vv, 0.0), chapel_p(F, uq, vv, 0.0), chapel_p(F, uq, vv, ahi),
                                  chapel_p(F, uw, vv, alo)], w2)
        # -- the clerestory: one tall traceried window per bay, buttresses between --
        for k in range(nb):
            va, vb_ = VB + k * bay, VB + (k + 1) * bay
            q = [(va, ahi - 0.4), (vb_, ahi - 0.4), (vb_, eave), (va, eave)]
            chapel_face(mesh, "facade_0", [chapel_p(F, uq, vv, h) for vv, h in q], want,
                        [((vv - va) / bay, vb1 + (vt1 - vb1) * (h - ahi) / (eave - ahi)) for vv, h in q])
        chapel_detail_clerestory(mesh, F, uq, (sgn * F[1][0], sgn * F[1][1]), VB, nb, bay, ahi - 0.4, eave)
        o4 = uq if sgn > 0 else uq - 0.3
        chapel_box(mesh, T, F, o4, o4 + 0.3, VB, VK, eave - 0.4, eave)               # eave course
        # the carved parapet over it: a run of quatrefoils (the front's carved band, B_CHAPEL_3,
        # repeated every ~3 m) standing on the eave course, the roof's gutter behind it
        po, pi_ = uq + sgn * 0.25, uq - sgn * 0.05
        ph = eave + CHAPEL_PARAPET_H
        np_ = max(1, int(round((VK - VB) / 3.0)))
        vb3, vt3 = band_v(B_CHAPEL_3)
        for k in range(np_):
            va, vb_ = VB + (VK - VB) * k / np_, VB + (VK - VB) * (k + 1) / np_
            q = [(va, eave), (vb_, eave), (vb_, ph), (va, ph)]
            chapel_face(mesh, "facade_0", [chapel_p(F, po, vv, h) for vv, h in q], want,
                        [((vv - va) / (vb_ - va), vb3 + (vt3 - vb3) * (h - eave) / (ph - eave)) for vv, h in q])
        chapel_face(mesh, T, [chapel_p(F, pi_, VB, eave), chapel_p(F, pi_, VK, eave), chapel_p(F, pi_, VK, ph),
                              chapel_p(F, pi_, VB, ph)], chapel_dir(F, -sgn, 0))
        chapel_face(mesh, T, [chapel_p(F, pi_, VB, ph), chapel_p(F, po, VB, ph), chapel_p(F, po, VK, ph),
                              chapel_p(F, pi_, VK, ph)], up)
        for k in range(1, nb):
            vv = VB + k * bay
            # aisle buttress, then the clerestory buttress above the lean-to
            o0 = uw if sgn > 0 else uw - 0.9
            chapel_box(mesh, S, F, o0, o0 + 0.9, vv - 0.4, vv + 0.4, -0.2, alo + 0.2)
            cap = [chapel_xy(F, o0, vv - 0.4), chapel_xy(F, o0 + 0.9, vv - 0.4), chapel_xy(F, o0 + 0.9, vv + 0.4), chapel_xy(F, o0, vv + 0.4)]
            mesh.pyramid(T, cap, alo + 0.2, alo + 0.9)
            o1 = uq if sgn > 0 else uq - 0.6
            chapel_box(mesh, S, F, o1, o1 + 0.6, vv - 0.35, vv + 0.35, ahi - 0.6, eave + 0.3)
            cap = [chapel_xy(F, o1, vv - 0.35), chapel_xy(F, o1 + 0.6, vv - 0.35), chapel_xy(F, o1 + 0.6, vv + 0.35), chapel_xy(F, o1, vv + 0.35)]
            mesh.pyramid(T, cap, eave + 0.3, eave + 1.4)
        # back corners: a low buttress on the aisle, a pinnacled one on the clerestory
        o0 = uw - 0.4 if sgn > 0 else uw - 0.8
        chapel_box(mesh, S, F, o0, o0 + 1.2, VK - 0.8, VK + 0.8, -0.2, alo + 0.3)
        c4 = [chapel_xy(F, o0, VK - 0.8), chapel_xy(F, o0 + 1.2, VK - 0.8), chapel_xy(F, o0 + 1.2, VK + 0.8), chapel_xy(F, o0, VK + 0.8)]
        mesh.pyramid(T, c4, alo + 0.3, alo + 1.2)
        o1 = uq - 0.35 if sgn > 0 else uq - 0.65
        chapel_box(mesh, S, F, o1, o1 + 1.0, VK - 0.6, VK + 0.6, ah(o1 + 0.5) - 0.5, eave + 0.4)
        chapel_pinnacle(mesh, F, o1 + 0.5, VK, eave + 0.4, eave + 1.6, eave + 3.6, r=0.32)

    # -- the nave roof: steep slate, gabled at both ends -------------------------------------------
    for us in (-1, 1):
        ue = uc + us * hc        # no overhang: the eave sits behind the carved parapet
        he = eave
        pts = [chapel_p(F, ue, VB, he), chapel_p(F, ue, VK + 0.35, he), chapel_p(F, uc, VK + 0.35, ridge), chapel_p(F, uc, VB, ridge)]
        chapel_face(mesh, "chapel_slate", pts, up)
    chapel_box(mesh, T, F, uc - 0.18, uc + 0.18, VB, VK, ridge - 0.1, ridge + 0.18)  # ridge roll

    # -- the back (river) front: plain gable, rose window over three lancets and a door, all in a
    #    shallow recessed pointed arch --------------------------------------------------------
    back = (uc, 3.0, 10.6, 3.9)
    bd = 0.5
    chapel_pierced(mesh, S, lambda s, h: chapel_p(F, s, VK, h), north, uc - hc, uc + hc, gable_top, kinks=(uc,), openings=(back,))
    chapel_reveal(mesh, T, lambda s, h: chapel_p(F, s, VK, h), lambda s, h: chapel_p(F, s, VK - bd, h), back, uc - hc, uc + hc, 0.0)
    apex_b = back[2] + back[3]
    chapel_arch_fill(mesh, "facade_0", lambda s, h: chapel_p(F, s, VK - bd, h), north, back, uc - 3.0, uc + 3.0, 0.0,
                     chapel_band_uv(B_CHAPEL_4, uc - 3.0, uc + 3.0, 0.0, apex_b))
    chapel_detail_back(mesh, F, uc, VK, bd)
    for us in (-1, 1):
        chapel_rake(mesh, T, F, uc + us * (hc + 0.2), eave - 0.2 * slope, uc, ridge, VK + 0.2, VK - 0.6)
    cx_ = [chapel_xy(F, uc - 0.25, VK - 0.1), chapel_xy(F, uc + 0.25, VK - 0.1), chapel_xy(F, uc + 0.25, VK + 0.35), chapel_xy(F, uc - 0.25, VK + 0.35)]
    mesh.prism(T, cx_, ridge, ridge + 0.9)
    mesh.pyramid(T, cx_, ridge + 0.9, ridge + 1.6)

    # -- the nave's own south wall, behind the frontispiece ----------------------------------------
    chapel_pierced(mesh, S, lambda s, h: chapel_p(F, s, VB, h), south, uc - hc, uc + hc, gable_top, kinks=(uc,))

    # -- the plaza front: one steep gable with ONE great recessed pointed arch ---------------------
    apex = ridge + 0.5
    ftop = lambda u: gable_top(u, apex)
    AH, AS, AR = 3.8, 11.4, 4.8      # half width, springing, rise: the arch peaks at 16.2 m
    RD = 1.4                          # how deep the arch is recessed
    arch = (uc, AH, AS, AR)
    a_apex = AS + AR
    front = lambda s, h: chapel_p(F, s, VF, h)
    recess = lambda s, h: chapel_p(F, s, VF + RD, h)
    chapel_pierced(mesh, S, front, south, FU0, FU1, ftop, kinks=(uc,), openings=(arch,))
    chapel_orders(mesh, F, uc, VF, arch, RD)
    # the back of the arch: the traceried window over two pointed doorways, each with a pair of
    # gold doors (B_CHAPEL_2)
    chapel_arch_fill(mesh, "facade_0", recess, south, arch, uc - AH, uc + AH, 0.0,
                     chapel_band_uv(B_CHAPEL_2, uc - AH, uc + AH, 0.0, a_apex))
    # hood mould round the arch
    hood = (uc, AH + 0.4, AS, AR + 0.4)
    br = chapel_arch_breaks(hood)
    for sa, sb in zip(br, br[1:]):
        q = [chapel_p(F, sa, VF - 0.16, chapel_arch_y(arch, min(max(sa, uc - AH), uc + AH)) if abs(sa - uc) < AH else AS),
             chapel_p(F, sb, VF - 0.16, chapel_arch_y(arch, min(max(sb, uc - AH), uc + AH)) if abs(sb - uc) < AH else AS),
             chapel_p(F, sb, VF - 0.16, chapel_arch_y(hood, sb)), chapel_p(F, sa, VF - 0.16, chapel_arch_y(hood, sa))]
        chapel_face(mesh, T, q, south)
    # side walls of the frontispiece, back to the nave
    # (they run 0.6 m past the nave's front so the coping has a wall under it over the aisles)
    for uw, want in ((FU0, west), (FU1, east)):
        q = [(VF, 0.0), (VB + 0.6, 0.0), (VB + 0.6, ftop(uw)), (VF, ftop(uw))]
        chapel_face(mesh, S, [chapel_p(F, uw, vv, h) for vv, h in q], want)
        uq = uc + (hc if uw > uc else -hc)
        a0, a1 = (uq, uw) if uw > uc else (uw, uq)
        chapel_face(mesh, S, [chapel_p(F, a0, VB + 0.6, CHAPEL_AISLE_LO), chapel_p(F, a1, VB + 0.6, CHAPEL_AISLE_LO),
                              chapel_p(F, a1, VB + 0.6, ftop(a1)), chapel_p(F, a0, VB + 0.6, ftop(a0))], north)
    # the gable coping, running back into the nave roof, and the cross on the apex
    for us in (-1, 1):
        chapel_rake(mesh, T, F, uc + us * (FU1 - uc + 0.15), ftop(FU1) - 0.15 * slope, uc, apex, VF - 0.15, VB + 0.6, t=0.45)
    chapel_box(mesh, T, F, uc - 0.35, uc + 0.35, VF - 0.1, VF + 0.6, apex, apex + 0.5)
    chapel_box(mesh, T, F, uc - 0.08, uc + 0.08, VF + 0.17, VF + 0.33, apex + 0.5, apex + 2.4)
    chapel_box(mesh, T, F, uc - 0.45, uc + 0.45, VF + 0.17, VF + 0.33, apex + 1.6, apex + 1.8)
    # the carved band across the front at the springing of the arch (B_CHAPEL_3 frieze)
    vb3, vt3 = band_v(B_CHAPEL_3)
    hb0, hb1 = AS - 0.6, AS
    for s0, s1, dv in ((FU0 + 0.65, uc - AH, 0.2), (uc + AH, FU1 - 0.65, 0.2),
                       (FU0 - 1.05, FU0 + 0.75, 1.05), (FU1 - 0.75, FU1 + 1.05, 1.05)):
        q = [(s0, hb0), (s1, hb0), (s1, hb1), (s0, hb1)]
        chapel_face(mesh, "facade_0", [chapel_p(F, s, VF - dv, h) for s, h in q], south,
                    [((s - s0) / (s1 - s0), vb3 + (vt3 - vb3) * (h - hb0) / (hb1 - hb0)) for s, h in q])
        for h, want in ((hb1, (0.0, 1.0, 0.0)), (hb0, (0.0, -1.0, 0.0))):
            chapel_face(mesh, T, [chapel_p(F, s0, VF - dv, h), chapel_p(F, s1, VF - dv, h),
                                  chapel_p(F, s1, VF - dv + 0.25, h), chapel_p(F, s0, VF - dv + 0.25, h)], want)
    # two corner buttresses rising into slender pinnacles that flank the gable
    top = apex + 3.0
    shoulder = ftop(FU1)
    for us, uw in ((-1, FU0), (1, FU1)):
        o0 = uw - 0.95 if us < 0 else uw - 0.65
        chapel_box(mesh, S, F, o0, o0 + 1.6, VF - 0.95, VF + 0.85, -0.2, 7.5)
        chapel_box(mesh, S, F, o0 + 0.25, o0 + 1.35, VF - 0.7, VF + 0.65, 7.5, shoulder + 1.3)
        mesh.prism(T, [chapel_xy(F, o0 + 0.15, VF - 0.8), chapel_xy(F, o0 + 1.45, VF - 0.8), chapel_xy(F, o0 + 1.45, VF + 0.7),
                       chapel_xy(F, o0 + 0.15, VF + 0.7)], shoulder + 1.3, shoulder + 1.55, T)
        chapel_pinnacle(mesh, F, o0 + 0.8, VF - 0.05, shoulder + 1.55, shoulder + 4.8, shoulder + 9.0, r=0.36)
        top = max(top, shoulder + 9.0)
    # the wide flight of steps on the chapel axis: three on the plaza (kept under 0.4 m, the height
    # the walk code treats as a kerb), three more inside the arch up to the doors
    for k in range(3):
        chapel_box(mesh, "chapel_step", F, uc - 8.0 + 0.4 * k, uc + 8.0 - 0.4 * k, VF - 1.8 + 0.6 * k, VF, 0.0, 0.13 * (k + 1))
    for k in range(3):
        chapel_box(mesh, "chapel_step", F, uc - AH, uc + AH, VF + 0.35 * k, VF + RD, 0.0, 0.39 + 0.13 * (k + 1))
    chapel_detail_front(mesh, F, uc, VF, FU0, FU1, AH, AS, AR, RD)
    v.style = "gothic"
    v.roof_mat = "chapel_slate"
    ctx.record(ring, 0.0, CHAPEL_AISLE_LO)  # first: tools/test_collision.mjs walks into this front
    nave = [chapel_xy(F, uc - hc, VB), chapel_xy(F, uc + hc, VB), chapel_xy(F, uc + hc, VK), chapel_xy(F, uc - hc, VK)]
    ctx.record(oriented(nave, True), 0.0, eave)
    chapel_plaza(mesh, ctx, F, uc, VF)
    return max(top, apex + 2.4)


def chapel_plaza(mesh, ctx, F, uc, VF):
    """Marsh Plaza details that belong to the chapel (survey batch 2): low bench-height stone
    planters with shrubs on the chapel side of the plaza, one each side of the steps and clear of
    the arcade arches, a plain flagpole (no flag) toward the plaza's east side, a notice board by
    the steps, and the row of granite bollards along the plaza's south edge. The paving and
    the sculpture are not drawn here."""
    for sgn in (-1, 1):
        u0, u1 = (uc + 9.0, uc + 14.0) if sgn > 0 else (uc - 14.0, uc - 9.0)
        v0, v1 = VF - 4.2, VF - 2.4
        chapel_box(mesh, "chapel_stone", F, u0, u1, v0, v1, 0.0, 0.45, top=False)
        chapel_box(mesh, "chapel_trim", F, u0 - 0.05, u1 + 0.05, v0 - 0.05, v1 + 0.05, 0.45, 0.52, top=False)
        chapel_face(mesh, "chapel_trim", [chapel_p(F, u0 - 0.05, v0 - 0.05, 0.52), chapel_p(F, u1 + 0.05, v0 - 0.05, 0.52),
                                          chapel_p(F, u1 + 0.05, v0 + 0.25, 0.52), chapel_p(F, u0 - 0.05, v0 + 0.25, 0.52)], (0, 1, 0))
        chapel_face(mesh, "chapel_trim", [chapel_p(F, u0 - 0.05, v1 - 0.25, 0.52), chapel_p(F, u1 + 0.05, v1 - 0.25, 0.52),
                                          chapel_p(F, u1 + 0.05, v1 + 0.05, 0.52), chapel_p(F, u0 - 0.05, v1 + 0.05, 0.52)], (0, 1, 0))
        for uu in (u0, u1 - 0.25):
            chapel_face(mesh, "chapel_trim", [chapel_p(F, uu, v0 + 0.25, 0.52), chapel_p(F, uu + 0.25, v0 + 0.25, 0.52),
                                              chapel_p(F, uu + 0.25, v1 - 0.25, 0.52), chapel_p(F, uu, v1 - 0.25, 0.52)], (0, 1, 0))
        chapel_face(mesh, "chapel_soil", [chapel_p(F, u0 + 0.25, v0 + 0.25, 0.4), chapel_p(F, u1 - 0.25, v0 + 0.25, 0.4),
                                          chapel_p(F, u1 - 0.25, v1 - 0.25, 0.4), chapel_p(F, u0 + 0.25, v1 - 0.25, 0.4)], (0, 1, 0))
        for k in range(3):                     # shrub blobs: low-poly hexagonal bipyramids
            c = chapel_xy(F, u0 + (u1 - u0) * (k + 0.5) / 3, (v0 + v1) / 2)
            r = 0.72 + 0.08 * ((k + (sgn > 0)) % 2)
            hexr = [(c[0] + r * math.cos(k2 * math.pi / 3 + k), c[1] + r * math.sin(k2 * math.pi / 3 + k)) for k2 in range(6)]
            mesh.pyramid("chapel_shrub", hexr, 0.75, 1.45)
            for k2 in range(6):
                pa, pb = hexr[k2], hexr[(k2 + 1) % 6]
                m = ((pa[0] + pb[0]) / 2 - c[0], 0.0, -((pa[1] + pb[1]) / 2 - c[1]))
                chapel_face(mesh, "chapel_shrub", [(pa[0], 0.75, -pa[1]), (pb[0], 0.75, -pb[1]), (c[0], 0.3, -c[1])],
                            (m[0], -0.5, m[2]))
        rec = [chapel_xy(F, u0 + 0.25, v0 + 0.25), chapel_xy(F, u1 - 0.25, v0 + 0.25), chapel_xy(F, u1 - 0.25, v1 - 0.25),
               chapel_xy(F, u0 + 0.25, v1 - 0.25)]
        ctx.record(oriented(rec, True), 0.0, 0.52)
    # the flagpole: stone base, plain metal pole, ball finial; no flag
    c = ctx.frame.to_local(*CHAPEL_FLAGPOLE)
    base = [(c[0] + 0.6 * math.cos(math.pi / 8 + k * math.pi / 4), c[1] + 0.6 * math.sin(math.pi / 8 + k * math.pi / 4)) for k in range(8)]
    mesh.prism("chapel_stone", base, 0.0, 0.5, "chapel_trim")
    pole = [(c[0] + 0.09 * math.cos(k * math.pi / 3), c[1] + 0.09 * math.sin(k * math.pi / 3)) for k in range(6)]
    mesh.prism("chapel_pole", pole, 0.5, 14.5)
    ball = [(c[0] + 0.16 * math.cos(k * math.pi / 3), c[1] + 0.16 * math.sin(k * math.pi / 3)) for k in range(6)]
    mesh.pyramid("chapel_pole", ball, 14.5, 14.85)
    for k2 in range(6):
        pa, pb = ball[k2], ball[(k2 + 1) % 6]
        chapel_face(mesh, "chapel_pole", [(pa[0], 14.5, -pa[1]), (pb[0], 14.5, -pb[1]), (c[0], 14.3, -c[1])],
                    ((pa[0] + pb[0]) / 2 - c[0], -0.3, -((pa[1] + pb[1]) / 2 - c[1])))
    rec = [(c[0] + sx * 0.25, c[1] + sy * 0.25) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    ctx.record(rec, 0.0, 14.5)
    # a notice board to the west side of the steps: dark case on a post, pale blank panel
    pc = chapel_xy(F, uc - 6.6, VF - 3.0)
    chapel_box(mesh, "chapel_frame", F, uc - 6.66, uc - 6.54, VF - 3.06, VF - 2.94, 0.0, 1.0)
    chapel_box(mesh, "chapel_frame", F, uc - 7.15, uc - 6.05, VF - 3.08, VF - 2.92, 1.0, 2.05)
    chapel_face(mesh, "chapel_panel", [chapel_p(F, uc - 7.07, VF - 3.09, 1.08), chapel_p(F, uc - 6.13, VF - 3.09, 1.08),
                                       chapel_p(F, uc - 6.13, VF - 3.09, 1.97), chapel_p(F, uc - 7.07, VF - 3.09, 1.97)],
                chapel_dir(F, 0, -1))
    rec = [chapel_xy(F, uc - 6.85, VF - 3.02), chapel_xy(F, uc - 6.35, VF - 3.02), chapel_xy(F, uc - 6.35, VF - 2.98),
           chapel_xy(F, uc - 6.85, VF - 2.98)]
    ctx.record(oriented(rec, True), 0.0, 2.05)
    # the bollard row: square, tapered, pale grey granite, along the plaza's south edge
    (ax, ay), (bx, by) = CHAPEL_BOLLARD_LINE
    L = math.hypot(bx - ax, by - ay)
    d = ((bx - ax) / L, (by - ay) / L)
    nrm = (-d[1], d[0])
    t0, t1 = ((x - ax) / d[0] for x in CHAPEL_BOLLARD_SPAN)
    nb = int((t1 - t0) // CHAPEL_BOLLARD_SPACING)
    off = (t1 - t0 - nb * CHAPEL_BOLLARD_SPACING) / 2
    hgt = CHAPEL_BOLLARD_HEIGHT
    for k in range(nb + 1):
        t = t0 + off + k * CHAPEL_BOLLARD_SPACING
        c = (ax + d[0] * t + nrm[0] * CHAPEL_BOLLARD_OFFSET, ay + d[1] * t + nrm[1] * CHAPEL_BOLLARD_OFFSET)
        sq = lambda r: [(c[0] + sx * r * d[0] + sy * r * nrm[0], c[1] + sx * r * d[1] + sy * r * nrm[1])
                        for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        lo, hi = sq(0.17), sq(0.135)
        for i in range(4):
            a0, a1, b1, b0 = lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]
            mid = ((a0[0] + a1[0]) / 2 - c[0], 0.0, -((a0[1] + a1[1]) / 2 - c[1]))
            chapel_face(mesh, "chapel_granite", [(a0[0], 0.0, -a0[1]), (a1[0], 0.0, -a1[1]), (b1[0], hgt, -b1[1]),
                                                 (b0[0], hgt, -b0[1])], mid)
        mesh.pyramid("chapel_granite", hi, hgt, hgt + 0.06)
        ctx.record(oriented(sq(0.02), True), 0.0, hgt)


def arcade_layout(L, ref):
    """Arch openings (centre, half width, springing, rise) along an arcade's plaza face, from the
    chapel end (s = 0). East arcade: 3 large pointed arches between solid end piers. West arcade:
    4 arches plus a partial one cut off where it meets the chapel."""
    if ref == "way/1007090934":
        n, p, pe = 4, 1.2, 1.5
        o = (L - n * p - pe) / (n + 0.45)
        ys = 2.0
        ops = [(0.45 * o - o / 2, o / 2, ys, 3.35 - ys)]
        ops += [(0.45 * o + p + o / 2 + k * (o + p), o / 2, ys, 3.35 - ys) for k in range(n)]
        return ops
    n, p, pe = 3, 2.0, 1.8
    o = (L - 2 * pe - (n - 1) * p) / n
    ys = 1.7
    return [(pe + o / 2 + k * (o + p), o / 2, ys, 3.4 - ys) for k in range(n)]


def chapel_hood(mesh, mat, pt, out3, o, t, proud, stop=0.3, y_stop=0.18):
    """A hood mould over the pointed arch o (chapel_arch_y form) on the plane pt(s, h): a band t
    wide following the extrados, `proud` off the wall, ending in short horizontal label stops."""
    c, half, ys, rise = o
    R = half + (rise * rise - half * half) / (2 * half)
    cc = R - half
    oo = (c, half + t, ys, math.sqrt(max(0.0, (R + t) ** 2 - cc * cc)))
    off = lambda p, k=proud: (p[0] + out3[0] * k, p[1], p[2] + out3[2] * k)
    br = chapel_arch_breaks(oo)
    yin = lambda s: chapel_arch_y(o, s) if abs(s - c) < half else ys
    for sa, sb in zip(br, br[1:]):
        if sb - sa < 1e-4:
            continue
        a0, b0 = (sa, yin(sa)), (sb, yin(sb))
        a1, b1 = (sa, chapel_arch_y(oo, sa)), (sb, chapel_arch_y(oo, sb))
        chapel_face(mesh, mat, [off(pt(*a0)), off(pt(*b0)), off(pt(*b1)), off(pt(*a1))], out3)
        chapel_face(mesh, mat, [pt(*a1), pt(*b1), off(pt(*b1)), off(pt(*a1))], (out3[0], 1.0, out3[2]))
        chapel_face(mesh, mat, [pt(*a0), pt(*b0), off(pt(*b0)), off(pt(*a0))], (out3[0], -1.0, out3[2]))
    for sg in (-1, 1):
        s_in, s_out = c + sg * half, c + sg * (half + t + stop)
        q = [pt(s_in, ys - y_stop), pt(s_out, ys - y_stop), pt(s_out, ys), pt(s_in, ys)]
        chapel_face(mesh, mat, [off(p) for p in q], out3)
        chapel_face(mesh, mat, [q[0], q[1], off(q[1]), off(q[0])], (0.0, -1.0, 0.0))
        chapel_face(mesh, mat, [q[1], q[2], off(q[2]), off(q[1])],
                    tuple(sg * (b_ - a_) for a_, b_ in zip(pt(c, 0.0), pt(c + 1.0, 0.0))))


def arcade_detail(mesh, onl, pout, pin, nrm, T, ops, solid, s0, s1, ys, top_wall):
    """Close-up depth on one long face of an arcade (detail tier): hood moulds over the arches on
    both faces and a base course round every pier."""
    D = mesh.detail
    Tm = "chapel_trim"
    out3, in3 = (nrm[0], 0.0, -nrm[1]), (-nrm[0], 0.0, nrm[1])
    for o in ops:
        if o[0] - o[1] < s0 - 0.05 or o[0] + o[1] > s1 + 0.05:
            continue   # the partial arch where the west arcade meets the chapel
        chapel_hood(D, Tm, pout, out3, o, 0.15, 0.09)
        chapel_hood(D, Tm, pin, in3, o, 0.15, 0.09)

    def ring(sa, sb, d_out, d_in):
        p0, p1 = onl(sa), onl(sb)
        return [(p0[0] + nrm[0] * d_out, p0[1] + nrm[1] * d_out), (p1[0] + nrm[0] * d_out, p1[1] + nrm[1] * d_out),
                (p1[0] - nrm[0] * (T + d_in), p1[1] - nrm[1] * (T + d_in)), (p0[0] - nrm[0] * (T + d_in), p0[1] - nrm[1] * (T + d_in))]
    for p_lo, p_hi in solid:
        lo = p_lo - (0.08 if p_lo > s0 + 0.05 else 0.0)
        hi = p_hi + (0.08 if p_hi < s1 - 0.05 else 0.0)
        D.prism(Tm, ring(lo, hi, 0.08, 0.08), -0.2, 0.42, Tm)


def landmark_arcade(mesh, b, ctx, rng, vols):
    """The two one-storey limestone arcades that tie Marsh Chapel to CAS (east) and the School of
    Theology (west): square piers with simple imposts carrying pointed arches on both long faces,
    a flat roof behind a parapet with a stepped coping, 4.1 m high. Open: from Marsh Plaza you walk
    north through the arches to BU Beach, so only the piers and the end walls are solid."""
    v = vols[0]
    ring = oriented(v.rings[0], True)
    W, T = WALL_OUT, 0.9
    ringo = offset_ring(ring, W)
    n = len(ring)
    cx = sum(p[0] for p in ring) / n
    cy = sum(p[1] for p in ring) / n
    edges = []
    for i in range(n):
        a, bb = ringo[i], ringo[(i + 1) % n]
        L = dist(a, bb)
        if L < 0.05:
            continue
        nrm = (-(bb[1] - a[1]) / L, (bb[0] - a[0]) / L)
        m = ((a[0] + bb[0]) / 2, (a[1] + bb[1]) / 2)
        if nrm[0] * (m[0] - cx) + nrm[1] * (m[1] - cy) < 0:
            nrm = (-nrm[0], -nrm[1])
        edges.append((L, i, a, bb, nrm))
    south = max((e for e in edges if e[4][1] < -0.5), key=lambda e: e[0])
    north = max((e for e in edges if e[4][1] > 0.5), key=lambda e: e[0])
    # chapel end: the end of the plaza face nearer Marsh Chapel
    chap = None
    for cell in ctx.grid.values():
        for key, rr in cell:
            if key == "way/1007090937":
                chap = ring_centroid(rr[0])
    _, _, sa, sb, snrm = south
    if chap is None:
        chap = (cx + (1 if b.ref == "way/1007090934" else -1) * 50.0, cy)
    if dist(sb, chap) < dist(sa, chap):
        sa, sb = sb, sa
    Ls = dist(sa, sb)
    ax = ((sb[0] - sa[0]) / Ls, (sb[1] - sa[1]) / Ls)
    ops = arcade_layout(Ls, b.ref)
    ribs = []
    top_wall, h_top = 3.75, CHAPEL_ARCADE_TOP
    S, Tm = "chapel_stone", "chapel_trim"
    up = (0.0, 1.0, 0.0)
    for (_, _, a, bb, nrm) in (south, north):
        d = dist(a, bb)
        du = ((bb[0] - a[0]) / d, (bb[1] - a[1]) / d)
        k = du[0] * ax[0] + du[1] * ax[1]
        s_a = (a[0] - sa[0]) * ax[0] + (a[1] - sa[1]) * ax[1]

        def onl(s, a=a, du=du, k=k, s_a=s_a):
            t = (s - s_a) / k
            return (a[0] + du[0] * t, a[1] + du[1] * t)

        def pout(s, h, onl=onl):
            p = onl(s)
            return (p[0], h, -p[1])

        def pin(s, h, onl=onl, nrm=nrm):
            p = onl(s)
            return (p[0] - nrm[0] * T, h, -(p[1] - nrm[1] * T))

        s_b = (bb[0] - sa[0]) * ax[0] + (bb[1] - sa[1]) * ax[1]
        s0, s1 = min(s_a, s_b), max(s_a, s_b)
        mine = [o for o in ops if o[0] + o[1] > s0 + 0.3 and o[0] - o[1] < s1 - 0.3]
        out3 = (nrm[0], 0.0, -nrm[1])
        in3 = (-nrm[0], 0.0, nrm[1])
        flat_top = lambda s: top_wall
        chapel_pierced(mesh, S, pout, out3, s0, s1, flat_top, openings=mine)
        chapel_pierced(mesh, S, pin, in3, s0, s1, flat_top, openings=mine)
        for o in mine:
            chapel_reveal(mesh, S, pout, pin, o, s0, s1, 0.0)
        # end caps
        for s, sg in ((s0, -1), (s1, 1)):
            along = tuple(q - p for p, q in zip(pout(s0, 0), pout(s1, 0)))
            chapel_face(mesh, S, [pout(s, 0.0), pin(s, 0.0), pin(s, top_wall), pout(s, top_wall)],
                        tuple(sg * c for c in along))
        # stepped coping on the parapet
        def strip(sa_, sb_, d0, d1, h0, h1, mat):
            p0, p1 = onl(sa_), onl(sb_)
            rr = [(p0[0] + nrm[0] * d0, p0[1] + nrm[1] * d0), (p1[0] + nrm[0] * d0, p1[1] + nrm[1] * d0),
                  (p1[0] + nrm[0] * d1, p1[1] + nrm[1] * d1), (p0[0] + nrm[0] * d1, p0[1] + nrm[1] * d1)]
            mesh.prism(mat, rr, h0, h1, mat)
            return rr
        strip(s0, s1, 0.12, -T - 0.12, top_wall, top_wall + 0.15, Tm)
        strip(s0, s1, 0.0, -T, top_wall + 0.15, h_top, Tm)
        # piers: imposts at the springing; the solid stretches are what the walk code blocks
        solid, cur = [], s0
        for o in sorted(mine):
            lo, hi = max(s0, o[0] - o[1]), min(s1, o[0] + o[1])
            if lo - cur > 0.05:
                solid.append((cur, lo))
            cur = max(cur, hi)
        if s1 - cur > 0.05:
            solid.append((cur, s1))
        ys = min(o[2] for o in mine) if mine else 2.0
        for p_lo, p_hi in solid:
            if p_hi - p_lo < 4.0:
                strip(p_lo - 0.08, p_hi + 0.08, 0.1, -T - 0.1, ys - 0.2, ys, Tm)
            else:   # the end piers: the impost only where an arch springs from them
                if p_lo > s0 + 0.05:
                    strip(p_lo - 0.08, p_lo + 0.5, 0.1, -T - 0.1, ys - 0.2, ys, Tm)
                if p_hi < s1 - 0.05:
                    strip(p_hi - 0.5, p_hi + 0.08, 0.1, -T - 0.1, ys - 0.2, ys, Tm)
            p0, p1 = onl(p_lo + W), onl(max(p_lo + W + 0.1, p_hi - W))
            rec = [(p0[0] - nrm[0] * W, p0[1] - nrm[1] * W), (p1[0] - nrm[0] * W, p1[1] - nrm[1] * W),
                   (p1[0] - nrm[0] * (T - W), p1[1] - nrm[1] * (T - W)), (p0[0] - nrm[0] * (T - W), p0[1] - nrm[1] * (T - W))]
            ctx.record(oriented(rec, True), 0.0, h_top)
        arcade_detail(mesh, onl, pout, pin, nrm, T, mine, solid, s0, s1, ys, top_wall)
        if nrm[1] < 0:
            ribs = [(onl((lo_ + hi_) / 2), nrm) for lo_, hi_ in solid if lo_ > s0 + 0.05 and hi_ < s1 - 0.05]
    # transverse ribs under the walk's ceiling, one over each free-standing pier (detail)
    _, _, na, nb_, nn = north
    du_n = ((nb_[0] - na[0]) / dist(na, nb_), (nb_[1] - na[1]) / dist(na, nb_))
    A_n = (na[0] - nn[0] * T, na[1] - nn[1] * T)
    for p, sn in ribs:
        ps = (p[0] - sn[0] * T, p[1] - sn[1] * T)
        dv = (-sn[0], -sn[1])
        det = dv[0] * (-du_n[1]) - dv[1] * (-du_n[0])
        if abs(det) < 1e-6:
            continue
        rx, ry = A_n[0] - ps[0], A_n[1] - ps[1]
        lam = (rx * (-du_n[1]) - ry * (-du_n[0])) / det
        if not 0.5 < lam < 8.0:
            continue
        c = (ps[0] + dv[0] * lam / 2, ps[1] + dv[1] * lam / 2)
        mesh.detail.box(Tm, c, dv, lam / 2, 0.17, 3.18, 3.45, bottom=True)
    # the other edges: solid walls where the arcade meets the chapel and the classroom blocks
    for (L, i, a, bb, nrm) in edges:
        if i in (south[1], north[1]):
            continue
        mesh.wall(S, a, bb, 0.0, top_wall)
        mesh.prism(Tm, [a, bb, (bb[0] - nrm[0] * 0.5, bb[1] - nrm[1] * 0.5), (a[0] - nrm[0] * 0.5, a[1] - nrm[1] * 0.5)],
                   top_wall, h_top, Tm)
        if L > 0.8:
            ra, rb = ring[i], ring[(i + 1) % n]
            ctx.record(oriented([ra, rb, (rb[0] - nrm[0] * 0.2, rb[1] - nrm[1] * 0.2), (ra[0] - nrm[0] * 0.2, ra[1] - nrm[1] * 0.2)], True), 0.0, h_top)
    # flat roof over the walk: ceiling below, lead-grey roof above
    mesh.flat("chapel_stone", [ring], 3.45, up=False)
    mesh.flat("chapel_roof", [ring], top_wall + 0.1, up=True)
    ctx.record(ring, 3.45, h_top)  # overhead only: never blocks walking
    return h_top


# ---- CAS, the Charles Hayden Memorial and the School of Theology ------------------------------
# The Cram & Ferguson limestone row on the north side of Comm Ave (1938-1950), per the batch 2
# survey counts. Counts that are still estimates are named here so they are one-line fixes.
CAS_FRONT_BAYS = (20, 8)        # CAS arcade arches / window columns: 725 wing (60 m), 705 wing (25 m)
CAS_BAY_PITCH = 3.0             # m: CAS and Theology walls without a count (sides, back, Theology front)
# Hayden front, west to east: HAYDEN_WEST_BAYS arches, a wider plain pier, a recessed stretch of
# PLAIN wall (about 2 bays wide, no arches) with HAYDEN_RECESS_COLS columns of small punched
# windows, one per floor, then a projecting wing with HAYDEN_WING_BAYS arches. OSM draws the
# front as one straight 91 m line, so the recess is cut into it here; its width and depth are
# estimates, and the arch pitch falls out of the 91 m.
HAYDEN_WEST_BAYS, HAYDEN_RECESS_COLS, HAYDEN_WING_BAYS = 7, 2, 4
HAYDEN_PIER_W = 3.0             # m, the wider plain pier after the 7th arch
HAYDEN_RECESS_W, HAYDEN_RECESS_D = 12.0, 2.4
HAYDEN_BAY_PITCH = 6.9          # m: Hayden's sides and back
CAS_ROW_REFS = ("way/1007090939", "way/1007090940", "way/1007090933")
CAS_PARAPET = 1.0               # m of parapet above the roof slab
CAS_TOP_STOREY = 24.4           # m: CAS's set-back top storey (BU filing, 80 ft)
THEOLOGY_LEVELS = 7             # OSM building:levels; arcade storey + 6
# The two plaza towers are NOT a pair (batch 2): a square one on CAS's west end (east of the
# plaza) and an octagonal one on Theology's east end (west of it). Centre [lng, lat], width of the
# shaft (m), heights of the stages above the parapet, spire tip (m). Tips 1.75-1.8 x the chapel's
# 19.8 m ridge.
CAS_TOWER = dict(ll=(-71.106108, 42.350346), width=5.6, stage=2.8, belfry=4.4, tip=35.0)
THEOLOGY_TOWER = dict(ll=(-71.106840, 42.350444), width=5.8, stage=1.6, belfry=4.0, tip=35.6)


def cas_edges(v, ctx, b):
    """The volume's walls: offset rings plus, per edge, its normal, party / shared flags and whether
    it is a Comm Ave front. A wall against another block of this row counts as shared (hidden)."""
    flags = []
    for ring in v.rings:
        fl = []
        n = len(ring)
        for i in range(n):
            ra, rb = ring[i], ring[(i + 1) % n]
            party = shared = False
            if dist(ra, rb) > 0.05:
                nrm = right_normal(ra, rb)
                for t in (0.5, 0.2, 0.8):
                    probe = (ra[0] + (rb[0] - ra[0]) * t + nrm[0] * 1.2, ra[1] + (rb[1] - ra[1]) * t + nrm[1] * 1.2)
                    key = ctx.footprint_at(probe, {b.ref})
                    if key:
                        party = True
                        shared = shared or key in CAS_ROW_REFS or ctx.heights.get(key, 0.0) >= v.top - 0.6
            fl.append((party, shared))
        flags.append(fl)
    rings_o = [offset_ring_var(r, [-SHARED_INSET if f[1] else wall_out(v.top) for f in fl])
               for r, fl in zip(v.rings, flags)]
    edges = []
    for ri, (raw, ro, fl) in enumerate(zip(v.rings, rings_o, flags)):
        n = len(raw)
        for i in range(n):
            a, bb = ro[i], ro[(i + 1) % n]
            L = dist(a, bb)
            if L < 0.05:
                continue
            nrm = right_normal(raw[i], raw[(i + 1) % n])
            edges.append({"a": a, "b": bb, "L": L, "n": nrm, "eu": ((bb[0] - a[0]) / L, (bb[1] - a[1]) / L), "ri": ri, "i": i,
                          "party": fl[i][0], "shared": fl[i][1], "outer": ri == 0,
                          "front": ri == 0 and nrm[1] < -0.85 and L >= 8.0 and not fl[i][0]})
    return rings_o, flags, edges


def cas_at(e, t, off=0.0):
    """Point at fraction t along edge e, pushed `off` metres out from the wall."""
    a, bb, nrm = e["a"], e["b"], e["n"]
    return (a[0] + (bb[0] - a[0]) * t + nrm[0] * off, a[1] + (bb[1] - a[1]) * t + nrm[1] * off)


def cas_walls(mesh, v, ctx, edges, rows, front_bays, pitch, pier):
    """Storey bands on every wall, one band repeat per bay, with projecting limestone piers between
    the bays. rows: [(y0, y1, band or None for plain stone)]. pier: (width, depth, top y).
    Returns {id(edge): bays}."""
    fronts = sorted((e for e in edges if e["front"]), key=lambda e: (e["a"][0] + e["b"][0]))
    counts = {}
    if front_bays and len(fronts) == len(front_bays):
        for e, k in zip(fronts, front_bays):
            counts[id(e)] = k
    out = {}
    for e in edges:
        a, bb, L, nrm = e["a"], e["b"], e["L"], e["n"]
        if e["shared"]:
            continue
        if e["party"]:
            mesh.wall("cas_lime", a, bb, rows[0][0], rows[-1][1])
            continue
        nb = counts.get(id(e), int(round(L / pitch)) if L >= pitch * 0.55 else 0)
        out[id(e)] = nb
        for k, (y0, y1, band) in enumerate(rows):
            if band is None or nb == 0:
                mesh.wall("cas_lime", a, bb, y0, y1)
                continue
            if band == B_CAS_2 and L / nb > 1.6:
                cas_arcade_recess(mesh, ctx, v, e, nb, y0, y1, k)
                continue
            vb, vt = band_v(band)
            u0, u1 = (0.0, float(nb)) if nb else BLANK_U
            mesh.wall("facade_0", a, bb, y0, y1, (u0, u1, vb, vt))
            if nb:
                light_windows(ctx, v, band, a, bb, y0, y1, nb, nrm, floor=k)
                if band == B_CAS_1:
                    cas_window_frames(mesh, e, nb, y0, y1)
        if nb >= 2 and any(r[2] == B_CAS_1 for r in rows):
            # pier strips between the window columns (facades.json rows 156 and 168)
            ys_ = [r for r in rows if r[2] == B_CAS_1]
            F = lma_wall(a, bb, nrm)
            for m in range(1, nb):
                sm = L * m / nb
                lma_bar(mesh, "cas_lime", F, sm - 0.21, sm + 0.21, ys_[0][0] + 0.32, ys_[-1][1], 0.0, 0.16, bottom=False)
        # piers between the bays (and at the ends of the wall), with a sloped weathering on top
        if not pier:
            continue
        pw, pd, ptop = pier
        if nb >= 1 and L > 2.0:
            for m in range(nb + 1):
                c = cas_at(e, m / nb, pd / 2)
                mesh.box("cas_lime", c, e["eu"], pw / 2, pd / 2, rows[0][0], ptop - 0.35)
                q = [cas_at(e, m / nb, 0.0), cas_at(e, m / nb, pd)]
                ev = e["eu"]
                lo = [(p[0] + ev[0] * s * pw / 2, p[1] + ev[1] * s * pw / 2) for p in q for s in (-1, 1)]
                # lo: wall-left, wall-right, out-left, out-right
                y_lo, y_hi = ptop - 0.35, ptop
                _face_toward(mesh, "cas_trim", [(lo[2][0], y_lo, -lo[2][1]), (lo[3][0], y_lo, -lo[3][1]),
                                                (lo[1][0], y_hi, -lo[1][1]), (lo[0][0], y_hi, -lo[0][1])],
                             (nrm[0], 1.0, -nrm[1]))
                for s0, s1 in ((0, 2), (1, 3)):
                    side = (ev[0] * (1 if s0 else -1), -ev[1] * (1 if s0 else -1))
                    _face_toward(mesh, "cas_lime", [(lo[s0][0], y_lo, -lo[s0][1]), (lo[s1][0], y_lo, -lo[s1][1]),
                                                    (lo[s0][0], y_hi, -lo[s0][1])], (side[0], 0.0, side[1]))
    return out


CAS_RECESS = 0.45   # m: how deep the ground arcade's pointed openings are cut into the wall
CAS_SILL = 0.35     # m: the stone sill wall under each opening


def cas_arcade_recess(mesh, ctx, v, e, nb, y0, y1, floor):
    """The CAS / Theology ground arcade with real depth: the wall face is cut along the painted
    dark arch of B_CAS_2 (half 30 px, apex row 9, springing row 32), the painted band is repeated
    CAS_RECESS behind it (so the glass, its mullion and the dark head line up), the jambs and the
    pointed soffit are drawn in stone, and the lit quads move back with the glass."""
    a, bb, L, nrm = e["a"], e["b"], e["L"], e["n"]
    F = lma_wall(a, bb, nrm)
    bw = L / nb
    vb, vt = band_v(B_CAS_2)
    h = lambda r: y1 - (y1 - y0) * r / 64.0
    uv = lambda s_, y: (s_ / bw, vb + (vt - vb) * (y - y0) / (y1 - y0))
    top, spr = h(9), h(32)
    hw = lma_pointed(top, spr, CAS_SILL, 30 / 128 * bw)
    holes = [((m + 0.5) * bw, CAS_SILL, spr, top, hw) for m in range(nb)]
    lma_pierced(mesh, "facade_0", F, 0.0, 0.0, L, y0, y1, holes, uv=uv, k=4)
    D = CAS_RECESS
    a2 = (a[0] - nrm[0] * D, a[1] - nrm[1] * D)
    b2 = (bb[0] - nrm[0] * D, bb[1] - nrm[1] * D)
    mesh.wall("facade_0", a2, b2, y0, y1, (0.0, float(nb), vb, vt))
    if ctx is not None:
        light_windows(ctx, v, B_CAS_2, a2, b2, y0, y1, nb, nrm, floor=floor)
    P = F[3]
    half = hw(CAS_SILL)
    for c, yb, ys, yt, f in holes:
        lma_reveal(mesh, "cas_lime", F, 0.0, -D, c, yb, ys, yt, f, k=4)
        _face_toward(mesh, "cas_trim", [P(c - half, yb, 0.0), P(c + half, yb, 0.0), P(c + half, yb, -D), P(c - half, yb, -D)],
                     (0.0, 1.0, 0.0))
        # close-up: the glazing's sill and mullion on the back plane, a base course on each pier
        g0, g1 = c - 18 / 128 * bw, c + 18 / 128 * bw
        lma_bar(mesh.detail, "cas_trim", F, g0 - 0.05, g1 + 0.05, max(yb, h(58) - 0.1), h(58) + 0.04, -D, -D + 0.18)
        lma_bar(mesh.detail, "cas_metal", F, c - 0.035, c + 0.035, h(58), h(20), -D, -D + 0.17, bottom=False)
        lma_bar(mesh.detail, "cas_metal", F, g0, g1, h(38) - 0.03, h(38) + 0.03, -D, -D + 0.17, ends=False)
    for m in range(nb + 1):
        s0_ = max(0.0, m * bw - (bw / 2 - half))
        s1_ = min(L, m * bw + (bw / 2 - half))
        lma_bar(mesh, "cas_trim", F, s0_, s1_, -0.2, 0.9, 0.0, 0.14, bottom=False)
    e["recessed"] = True


def cas_window_frames(mesh, e, nb, y0, y1):
    """Close-up surround of each B_CAS_1 casement (detail tier): stone jambs, head and a projecting
    sill on the painted trim (px 36-92, rows 9-55), a slim metal mullion and transom on the
    painted ones (px 64, row 31). All stand 0.16-0.24 m proud, so the lit quad sits inside."""
    a, bb, L, nrm = e["a"], e["b"], e["L"], e["n"]
    F = lma_wall(a, bb, nrm)
    bw = L / nb
    h = lambda r: y1 - (y1 - y0) * r / 64.0
    w = 5 / 128 * bw
    for m in range(nb):
        x = lambda px, m=m: (m + px / 128) * bw
        lma_window(mesh.detail, F, x(41), x(87), h(49), h(13), frame="cas_trim", mull="cas_metal", w=w, d=0.2,
                   sill=h(49) - h(54), cols=(x(64),), rows=(h(31),))


def cas_roof(mesh, v, rings_o, flags, y_roof, top, roof_mat="cas_roof"):
    """Plain limestone parapet with a projecting coping, and the roof slab."""
    lip, coping = 0.15, 0.3
    for ro, ri, fl in zip(rings_o, v.rings, flags):
        rc = offset_ring_var(ro, [0.0 if f[1] else lip for f in fl])
        n = len(ro)
        for i in range(n):
            j = (i + 1) % n
            if fl[i][1] or dist(ro[i], ro[j]) < 0.05:
                continue
            mesh.wall("cas_lime", ro[i], ro[j], y_roof, top - coping)
            mesh.wall("cas_trim", rc[i], rc[j], top - coping, top)
            mesh.face("cas_trim", [(ro[i][0], top - coping, -ro[i][1]), (ro[j][0], top - coping, -ro[j][1]),
                                   (rc[j][0], top - coping, -rc[j][1]), (rc[i][0], top - coping, -rc[i][1])])
            mesh.face("cas_trim", [(rc[i][0], top, -rc[i][1]), (rc[j][0], top, -rc[j][1]),
                                   (ri[j][0], top, -ri[j][1]), (ri[i][0], top, -ri[i][1])])
            mesh.wall("cas_lime", ri[j], ri[i], y_roof, top)
        for i in range(n):
            j = (i + 1) % n
            if fl[i][1] and dist(ro[i], ro[j]) > 0.05:
                mesh.wall("cas_lime", ro[i], ro[j], y_roof - 1.0, top)  # closes the step to a neighbour
    slab = [offset_ring_var(r, [-SHARED_INSET if f[1] else 0.0 for f in fl]) for r, fl in zip(v.rings, flags)]
    mesh.flat(roof_mat, slab, y_roof, True)


def cas_plinth(mesh, rings_o, flags, h=0.9, d=0.14, skip=()):
    """The stone base course along the foot of every exposed wall (skip: (ring, edge) pairs whose
    base course cas_arcade_recess has drawn between its openings)."""
    for ri, (ro, fl) in enumerate(zip(rings_o, flags)):
        r2 = offset_ring_var(ro, [0.0 if f[0] else d for f in fl])
        n = len(ro)
        for i in range(n):
            j = (i + 1) % n
            if fl[i][0] or dist(ro[i], ro[j]) < 0.05 or (ri, i) in skip:
                continue
            mesh.wall("cas_trim", r2[i], r2[j], -0.2, h)
            _face_toward(mesh, "cas_trim", [(ro[i][0], h, -ro[i][1]), (ro[j][0], h, -ro[j][1]),
                                            (r2[j][0], h, -r2[j][1]), (r2[i][0], h, -r2[i][1])], (0.0, 1.0, 0.0))


def cas_course(mesh, e, y, h=0.3, d=0.18, mat="cas_trim"):
    """A projecting string course along one wall."""
    a2, b2 = cas_at(e, 0.0, d), cas_at(e, 1.0, d)
    a, bb = e["a"], e["b"]
    mesh.wall(mat, a2, b2, y, y + h)
    mesh.face(mat, [(a2[0], y + h, -a2[1]), (b2[0], y + h, -b2[1]), (bb[0], y + h, -bb[1]), (a[0], y + h, -a[1])])
    mesh.face(mat, [(a[0], y, -a[1]), (bb[0], y, -bb[1]), (b2[0], y, -b2[1]), (a2[0], y, -a2[1])])


def cas_arch_pts(half, y0, spring, apex, n=5):
    """A pointed (two-centred) arch outline in the wall's plane, as (s, y) counter-clockwise seen
    from outside: s runs along the wall, y up. Convex, so mesh.face can fan it."""
    H = max(apex - spring, half * 1.05)
    R = (half * half + H * H) / (2 * half)
    th = math.asin(min(1.0, H / R))
    pts = [(-half, y0), (half, y0)]
    for k in range(n + 1):
        f = th * k / n
        pts.append((half - R + R * math.cos(f), spring + R * math.sin(f)))
    pts[-1] = (0.0, spring + H)
    for k in range(n - 1, -1, -1):
        f = th * k / n
        pts.append((-(half - R + R * math.cos(f)), spring + R * math.sin(f)))
    return pts


def cas_upper(mesh, ctx, edges, y0, y1, setback, depth, band, pitch, frac=0.85):
    """A set-back top storey or penthouse behind the longest Comm Ave wall: walls (textured when a
    band is given), a coping and a flat roof. Returns its top."""
    fronts = [e for e in edges if e["front"]]
    if not fronts:
        return y0
    e = max(fronts, key=lambda e: e["L"])
    eu, n = e["eu"], e["n"]
    c = cas_at(e, 0.5, -(setback + depth / 2))
    hu, hv = e["L"] * frac / 2, depth / 2
    ring = oriented([(c[0] + sx * hu * eu[0] + sy * hv * n[0], c[1] + sx * hu * eu[1] + sy * hv * n[1])
                     for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))], True)
    y_band = y1 - 0.7
    for i in range(4):
        a, bb = ring[i], ring[(i + 1) % 4]
        nb = int(round(dist(a, bb) / pitch))
        if band is not None and nb:
            vb, vt = band_v(band)
            mesh.wall("facade_0", a, bb, y0, y_band, (0.0, float(nb), vb, vt))
            mesh.wall("cas_lime", a, bb, y_band, y1)
        else:
            mesh.wall("cas_lime", a, bb, y0, y1)
    mesh.prism("cas_trim", offset_ring(ring, 0.12), y1 - 0.25, y1 + 0.05, top_mat="cas_roof", bottom=True)
    ctx.record(ring, y0, y1 + 0.05)
    return y1 + 0.05


def cas_gablet(mesh, c, d, hl, hw, y0, rise, mat="cas_trim"):
    """A small gabled cap: ridge along unit vector d (half length hl), half width hw."""
    w = (-d[1], d[0])
    P = lambda s, t, y: (c[0] + d[0] * s + w[0] * t, y, -(c[1] + d[1] * s + w[1] * t))
    for side in (-1, 1):
        _face_toward(mesh, mat, [P(-hl, side * hw, y0), P(hl, side * hw, y0), P(hl, 0, y0 + rise), P(-hl, 0, y0 + rise)],
                     (w[0] * side, 1.0, -w[1] * side))
    for end in (-1, 1):
        _face_toward(mesh, mat, [P(end * hl, -hw, y0), P(end * hl, hw, y0), P(end * hl, 0, y0 + rise)],
                     (d[0] * end, 0.0, -d[1] * end))


def cas_face_frame(a, bb):
    """(centre, along, outward normal, P(s, y, off)) for one tower face a->bb."""
    L = dist(a, bb)
    eu = ((bb[0] - a[0]) / L, (bb[1] - a[1]) / L)
    n = right_normal(a, bb)
    c = ((a[0] + bb[0]) / 2, (a[1] + bb[1]) / 2)

    def P(s, y, off):
        return (c[0] + eu[0] * s + n[0] * off, y, -(c[1] + eu[1] * s + n[1] * off))
    return c, eu, n, P


def cas_shaft(mesh, ring, rows, y_top, nb):
    """Tower shaft walls: the building's storeys on each face (nb bays), plain stone above."""
    for i in range(len(ring)):
        a, bb = ring[i], ring[(i + 1) % len(ring)]
        L = dist(a, bb)
        e = {"a": a, "b": bb, "L": L, "n": right_normal(a, bb)}
        for y0, y1, band in rows:
            if band is None:
                mesh.wall("cas_lime", a, bb, y0, y1)
            elif band == B_CAS_2 and L / nb > 1.6:
                cas_arcade_recess(mesh, None, None, e, nb, y0, y1, 0)
            else:
                vb, vt = band_v(band)
                mesh.wall("facade_0", a, bb, y0, y1, (0.0, float(nb), vb, vt))
                if band == B_CAS_1:
                    cas_window_frames(mesh, e, nb, y0, y1)
        mesh.wall("cas_lime", a, bb, rows[-1][1], y_top)


def cas_tower_east(mesh, ctx, spec, axis, rows, body_top):
    """The tower on CAS's west end, east of Marsh Plaza: a SQUARE shaft rising two stages over the
    roofline, a corbel table at the stage change, a belfry with one tall two-light pointed opening
    per face with green louvres behind, corner buttresses with set-offs capped by small gablets, and
    an octagonal straight-sided stone spire."""
    c = ctx.frame.to_local(*spec["ll"])
    L = math.hypot(*axis)
    eu = (axis[0] / L, axis[1] / L)
    ev = (-eu[1], eu[0])

    def sq(r):
        return oriented([(c[0] + sx * r * eu[0] + sy * r * ev[0], c[1] + sx * r * eu[1] + sy * r * ev[1])
                         for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))], True)
    h = spec["width"] / 2
    shaft = sq(h)
    y_s1 = body_top + spec["stage"]
    cas_shaft(mesh, shaft, rows, y_s1, 2)  # its base course is drawn between the openings
    mesh.prism("cas_trim", sq(h + 0.2), body_top - 0.35, body_top, top_mat="cas_trim", bottom=True)
    # stage 1: a narrow slit per face
    for i in range(4):
        fc, fe, fn, P = cas_face_frame(shaft[i], shaft[(i + 1) % 4])
        _face_toward(mesh, "cas_metal", [P(-0.25, body_top + 0.6, 0.03), P(0.25, body_top + 0.6, 0.03),
                                         P(0.25, y_s1 - 0.6, 0.03), P(-0.25, y_s1 - 0.6, 0.03)], (fn[0], 0.0, -fn[1]))
    # corbel table at the stage change
    y_b0 = y_s1 + 0.4
    mesh.prism("cas_trim", sq(h + 0.3), y_s1, y_b0, top_mat="cas_trim", bottom=True)
    for i in range(4):
        fc, fe, fn, P = cas_face_frame(shaft[i], shaft[(i + 1) % 4])
        for k in range(6):
            s = -h + 0.5 + (2 * h - 1.0) * k / 5
            mesh.box("cas_trim", (fc[0] + fe[0] * s + fn[0] * 0.15, fc[1] + fe[1] * s + fn[1] * 0.15), fe, 0.14, 0.15,
                     y_s1 - 0.45, y_s1)
    # belfry
    y_b1 = y_b0 + spec["belfry"]
    for i in range(4):
        a, bb = shaft[i], shaft[(i + 1) % 4]
        mesh.wall("cas_lime", a, bb, y_b0, y_b1)
        fc, fe, fn, P = cas_face_frame(a, bb)
        want = (fn[0], 0.0, -fn[1])
        bot, spring, apex = y_b0 + 0.5, y_b1 - 1.6, y_b1 - 0.45
        _face_toward(mesh, "cas_trim", [P(s, y, 0.02) for s, y in cas_arch_pts(1.45, bot - 0.15, spring, apex + 0.25)], want)
        _face_toward(mesh, "cas_metal", [P(s, y, 0.04) for s, y in cas_arch_pts(1.2, bot, spring, apex)], want)
        for s0 in (-0.6, 0.6):
            y = bot + 0.15
            while y + 0.14 < spring + 0.2:
                _face_toward(mesh, "cas_louvre", [P(s0 - 0.48, y, 0.07), P(s0 + 0.48, y, 0.07),
                                                  P(s0 + 0.48, y + 0.16, 0.09), P(s0 - 0.48, y + 0.16, 0.09)], want)
                y += 0.32
        # mullion and a small lozenge of tracery in the head
        mesh.box("cas_lime", (fc[0] + fn[0] * 0.08, fc[1] + fn[1] * 0.08), fe, 0.1, 0.08, bot, spring + 0.45)
        ym = spring + 0.75
        _face_toward(mesh, "cas_lime", [P(0, ym - 0.3, 0.08), P(0.3, ym, 0.08), P(0, ym + 0.3, 0.08), P(-0.3, ym, 0.08)], want)
        mesh.box("cas_trim", (fc[0] + fn[0] * 0.12, fc[1] + fn[1] * 0.12), fe, 1.5, 0.12, bot - 0.3, bot)
    # corner buttresses with set-offs, capped by gablets at the belfry
    for p in shaft:
        d = (p[0] - c[0], p[1] - c[1])
        Ld = math.hypot(*d)
        d = (d[0] / Ld, d[1] / Ld)
        mesh.box("cas_lime", (p[0] + d[0] * 0.25, p[1] + d[1] * 0.25), d, 0.6, 0.42, body_top - 1.5, y_b0 + 0.6, top_mat="cas_trim")
        mesh.box("cas_lime", (p[0] + d[0] * 0.12, p[1] + d[1] * 0.12), d, 0.45, 0.34, y_b0 + 0.6, y_b1 - 1.1, top_mat="cas_trim")
        cas_gablet(mesh, (p[0] + d[0] * 0.12, p[1] + d[1] * 0.12), d, 0.47, 0.36, y_b1 - 1.1, 0.95)
    # cornice and spire
    y_sp = y_b1 + 0.5
    mesh.prism("cas_trim", sq(h + 0.3), y_b1, y_sp, top_mat="cas_trim", bottom=True)
    rot = math.atan2(eu[1], eu[0])
    R = h * 0.62 / math.cos(math.pi / 8)
    octo = [(c[0] + R * math.cos(rot + math.pi / 8 + k * math.pi / 4), c[1] + R * math.sin(rot + math.pi / 8 + k * math.pi / 4))
            for k in range(8)]
    mesh.prism("cas_trim", octo, y_sp, y_sp + 0.35)
    tip = spec["tip"]
    mesh.pyramid("cas_lime", octo, y_sp + 0.35, tip)
    mesh.box("cas_trim", c, eu, 0.09, 0.09, tip - 0.6, tip + 0.7)
    ctx.record(shaft, 0.0, y_sp)
    return tip + 0.7


def cas_tower_west(mesh, ctx, spec, axis, rows, body_top):
    """The tower on Theology's east end, west of Marsh Plaza: an OCTAGONAL shaft rising two stages
    over the roofline, the belfry's tall pointed openings filled with pierced stone tracery (a
    lattice of small dark holes, no louvres), slender colonnettes on the angles, a carved lozenge on
    each face under the spire, and an octagonal straight-sided stone spire."""
    c = ctx.frame.to_local(*spec["ll"])
    rot = math.atan2(axis[1], axis[0])

    def octo(r):
        R = r / math.cos(math.pi / 8)
        return [(c[0] + R * math.cos(rot + math.pi / 8 + k * math.pi / 4), c[1] + R * math.sin(rot + math.pi / 8 + k * math.pi / 4))
                for k in range(8)]
    half = spec["width"] / 2
    shaft = octo(half)
    y_s1 = body_top + spec["stage"]
    cas_shaft(mesh, shaft, rows, y_s1, 1)
    mesh.prism("cas_trim", octo(half + 0.2), body_top - 0.35, body_top, top_mat="cas_trim", bottom=True)
    y_b0 = y_s1 + 0.3
    mesh.prism("cas_trim", octo(half + 0.22), y_s1, y_b0, top_mat="cas_trim", bottom=True)
    rb = half * 0.94
    bel = octo(rb)
    y_b1 = y_b0 + spec["belfry"]
    for i in range(8):
        a, bb = bel[i], bel[(i + 1) % 8]
        mesh.wall("cas_lime", a, bb, y_b0, y_b1)
        fc, fe, fn, P = cas_face_frame(a, bb)
        want = (fn[0], 0.0, -fn[1])
        bot, spring, apex = y_b0 + 0.45, y_b1 - 1.15, y_b1 - 0.35
        _face_toward(mesh, "cas_trim", [P(s, y, 0.03) for s, y in cas_arch_pts(0.74, bot, spring, apex)], want)
        y = bot + 0.25
        while y + 0.22 < spring + 0.35:
            for s in (-0.38, 0.0, 0.38):
                _face_toward(mesh, "cas_void", [P(s - 0.11, y, 0.05), P(s + 0.11, y, 0.05),
                                                P(s + 0.11, y + 0.22, 0.05), P(s - 0.11, y + 0.22, 0.05)], want)
            y += 0.42
        for s, yy in ((-0.19, spring + 0.32), (0.19, spring + 0.32), (0.0, spring + 0.66)):
            _face_toward(mesh, "cas_void", [P(s - 0.09, yy, 0.05), P(s + 0.09, yy, 0.05),
                                            P(s + 0.09, yy + 0.18, 0.05), P(s - 0.09, yy + 0.18, 0.05)], want)
    for p in octo(rb + 0.04):
        d = (p[0] - c[0], p[1] - c[1])
        Ld = math.hypot(*d)
        t = (-d[1] / Ld, d[0] / Ld)
        mesh.box("cas_trim", p, t, 0.13, 0.13, y_b0, y_b1)
        mesh.box("cas_trim", p, t, 0.2, 0.2, y_b1 - 0.35, y_b1)
    # cornice, the lozenge band, the spire
    mesh.prism("cas_trim", octo(rb + 0.25), y_b1, y_b1 + 0.35, top_mat="cas_trim", bottom=True)
    y_l0, y_l1 = y_b1 + 0.35, y_b1 + 1.1
    lb = octo(rb * 0.72)
    for i in range(8):
        a, bb = lb[i], lb[(i + 1) % 8]
        mesh.wall("cas_lime", a, bb, y_l0, y_l1)
        fc, fe, fn, P = cas_face_frame(a, bb)
        ym = (y_l0 + y_l1) / 2
        _face_toward(mesh, "cas_trim", [P(0, ym - 0.27, 0.04), P(0.24, ym, 0.04), P(0, ym + 0.27, 0.04), P(-0.24, ym, 0.04)],
                     (fn[0], 0.0, -fn[1]))
    tip = spec["tip"]
    mesh.prism("cas_trim", octo(rb * 0.76), y_l1, y_l1 + 0.2, top_mat="cas_trim")
    mesh.pyramid("cas_lime", octo(rb * 0.7), y_l1 + 0.2, tip)
    mesh.box("cas_trim", c, (math.cos(rot), math.sin(rot)), 0.09, 0.09, tip - 0.6, tip + 0.7)
    ctx.record(oriented(shaft, True), 0.0, y_l1)
    return tip + 0.7


def cas_rows(y_roof, y_arc, levels):
    """CAS and Theology: a ground arcade of narrow pointed arches, then levels - 1 storeys of plain
    rectangular windows in a tight grid."""
    n = levels - 1
    rows = [(-0.2, y_arc, B_CAS_2)]
    for k in range(n):
        rows.append((y_arc + (y_roof - y_arc) * k / n, y_arc + (y_roof - y_arc) * (k + 1) / n, B_CAS_1))
    return rows


def landmark_cas(mesh, b, ctx, rng, vols, plaza_side="west"):
    """College of Arts and Sciences (705-725 Comm Ave, 1947) and, with plaza_side="east", the School
    of Theology (745, 1949), per the batch 2 survey: smooth Indiana limestone; pointed arches at
    ground level only, as an arcade of narrow dark arched recesses; above it plain rectangular
    windows in a tight regular grid (CAS 4 storeys, Theology 6); a flat parapet. CAS's front reads
    5 floors, with a set-back top storey reaching the filed 80 ft. Each block carries one of the two
    different plaza towers: the square one on CAS's west end, the octagonal one on Theology's east."""
    theology = plaza_side == "east"
    top = 0.0
    for vi, v in enumerate(vols):
        v.style = "gothic"
        rings_o, flags, edges = cas_edges(v, ctx, b)
        y_top = v.top
        y_roof = y_top - CAS_PARAPET
        y_arc = 4.6 if theology else 5.2
        # CAS: a plain frieze band (no lettering) between the top window row and the parapet
        y_fr = y_roof if theology else y_roof - 1.2
        rows = cas_rows(y_fr, y_arc, THEOLOGY_LEVELS if theology else 5)
        if not theology:
            rows.append((y_fr, y_roof, None))
        cas_walls(mesh, v, ctx, edges, rows, None if theology else CAS_FRONT_BAYS, CAS_BAY_PITCH, None)
        cas_plinth(mesh, rings_o, flags, skip={(e["ri"], e["i"]) for e in edges if e.get("recessed")})
        cas_roof(mesh, v, rings_o, flags, y_roof, y_top)
        for e in edges:
            if not (e["party"] or e["shared"]) and e["L"] >= 2.0:
                cas_course(mesh, e, y_arc - 0.05, 0.3, 0.14)
                if not theology:
                    cas_course(mesh, e, y_fr, 0.22, 0.12)
        ctx.record(v.rings[0], 0.0, y_top)
        top = max(top, y_top)
        if vi:
            continue
        centre, eu, ev, hu, hv = obb(v.rings[0])
        if theology:
            top = max(top, cas_upper(mesh, ctx, edges, y_roof, y_roof + 3.0, 6.0, 8.0, None, CAS_BAY_PITCH, 0.8))
            # the antenna mast on the penthouse (survey)
            fr = max((e for e in edges if e["front"]), key=lambda e: e["L"], default=None)
            if fr:
                mesh.box("trim_metal", cas_at(fr, 0.62, -9.5), fr["eu"], 0.12, 0.12, y_roof, y_roof + 9.5)
                top = max(top, y_roof + 9.5)
            top = max(top, cas_tower_west(mesh, ctx, THEOLOGY_TOWER, eu, rows, y_top))
        else:
            top = max(top, cas_upper(mesh, ctx, edges, y_roof, CAS_TOP_STOREY, 4.5, 10.0, B_CAS_1, CAS_BAY_PITCH, 0.9))
            top = max(top, cas_tower_east(mesh, ctx, CAS_TOWER, eu, rows, y_top))
    return top


def landmark_theology(mesh, b, ctx, rng, vols):
    return landmark_cas(mesh, b, ctx, rng, vols, plaza_side="east")


def hayden_notch(ring):
    """Cut the recessed stretch into Hayden's straight OSM front (see HAYDEN_* above)."""
    n = len(ring)
    best = None
    for i in range(n):
        a, bb = ring[i], ring[(i + 1) % n]
        if right_normal(a, bb)[1] < -0.85 and (best is None or dist(a, bb) > best[1]):
            best = (i, dist(a, bb))
    i, L = best
    a, bb = ring[i], ring[(i + 1) % n]
    eu = ((bb[0] - a[0]) / L, (bb[1] - a[1]) / L)
    nrm = right_normal(a, bb)
    p = (L - HAYDEN_PIER_W - HAYDEN_RECESS_W) / (HAYDEN_WEST_BAYS + HAYDEN_WING_BAYS)
    s1 = HAYDEN_WEST_BAYS * p
    s2 = s1 + HAYDEN_PIER_W
    s3 = s2 + HAYDEN_RECESS_W
    d = HAYDEN_RECESS_D
    at = lambda s, off: (a[0] + eu[0] * s - nrm[0] * off, a[1] + eu[1] * s - nrm[1] * off)
    new = [at(s1, 0), at(s2, 0), at(s2, d), at(s3, d), at(s3, 0)]
    return ring[:i + 1] + new + ring[i + 1:]


def hayden_bays(mesh, e, nb, rows, y_arch, pier):
    """Depth in Hayden's tall arched bays. Main mesh: a stone spandrel on the face of the piers
    fills each bay's head round the painted pointed arch (B_CAS_4: trim apex row 0, springing
    row 36), with the arch soffit cut back to the glazing, so every bay reads as a real pointed
    opening. Detail tier: the steel mullions (px 42, 64, 86) and the transoms at the lattice
    spandrels and mid-light (B_CAS_3 rows 22 and 46, B_CAS_4 rows 26 and 50), 0.16 m proud."""
    pw, pd = pier
    L = e["L"]
    F = lma_wall(e["a"], e["b"], e["n"])
    bw = L / nb
    D = mesh.detail
    for y0, y1, band in rows:
        if band not in (B_CAS_3, B_CAS_4):
            continue
        h = lambda r, y0=y0, y1=y1: y1 - (y1 - y0) * r / 64.0
        for m in range(nb):
            x = lambda px, m=m: (m + px / 128) * bw
            if band == B_CAS_3:
                yf = max(y0, 0.9)   # above the base course
                for px in (42, 64, 86):
                    lma_bar(D, "cas_metal", F, x(px) - 0.04, x(px) + 0.04, yf, y1, 0.0, 0.16, top=False, bottom=False)
                for r in (22.5, 46):
                    if h(r) > yf:
                        lma_bar(D, "cas_metal", F, x(20), x(108), h(r) - 0.04, h(r) + 0.04, 0.0, 0.16, ends=False)
                if y0 > 0.9:
                    lma_bar(D, "cas_metal", F, x(20), x(108), y0, y0 + 0.07, 0.0, 0.16, ends=False)
                continue
            glass = lma_pointed(h(6), h(38), y0, 44 / 128 * bw)
            for px in (42, 64, 86):
                off = abs(px - 64) / 128 * bw
                yt = h(6)
                while yt > y0 and glass(yt) < off + 0.05:
                    yt -= 0.05
                lma_bar(D, "cas_metal", F, x(px) - 0.04, x(px) + 0.04, y0, yt, 0.0, 0.16, top=False, bottom=False)
            for r in (26.5, 50):
                gw = glass(h(r)) - 0.02
                lma_bar(D, "cas_metal", F, x(64) - gw, x(64) + gw, h(r) - 0.04, h(r) + 0.04, 0.0, 0.16, ends=False)
            lma_bar(D, "cas_metal", F, x(20), x(108), y0, y0 + 0.07, 0.0, 0.16, ends=False)
            # the arch head: stone on the piers' face plane, cut round the painted trim arch
            spr = h(36)
            s0, s1 = m * bw + pw / 2, (m + 1) * bw - pw / 2
            c = (m + 0.5) * bw
            hw = lma_pointed(y_arch, spr, spr, (s1 - s0) / 2)
            lma_pierced(mesh, "cas_lime", F, pd, s0, s1, spr, y_arch + 0.1, [(c, spr, spr, y_arch, hw)], k=6)
            lma_reveal(mesh, "cas_lime", F, pd, 0.0, c, spr, spr, y_arch, hw, k=6)
            P = F[3]
            _face_toward(mesh, "cas_lime", [P(s0, y_arch + 0.1, 0.0), P(s1, y_arch + 0.1, 0.0), P(s1, y_arch + 0.1, pd),
                                            P(s0, y_arch + 0.1, pd)], (0.0, 1.0, 0.0))


def landmark_hayden(mesh, b, ctx, rng, vols):
    """Charles Hayden Memorial (685 Comm Ave, 1938, the Tsai Performance Center inside), per the
    batch 2 survey: the tall pointed arches ARE the facade and start at the ground. West to east:
    7 arched bays, a wider plain pier, a recessed stretch, then a projecting wing with more arches.
    Four glazed levels inside each arch with teal lattice spandrels between, limestone piers between
    the arches, a blank frieze band over the arch heads (the real one is carved with names), one
    plain attic storey, a flat roof with parapet and rooftop plant at the east end. A projecting
    pier marks the seam with CAS's narrow arcade. Entrance bay not resolved, so none is drawn."""
    top = 0.0
    for vi, v in enumerate(vols):
        v.style = "gothic"
        if vi == 0:
            v.rings = [hayden_notch(v.rings[0])] + v.rings[1:]
        rings_o, flags, edges = cas_edges(v, ctx, b)
        y_top = v.top
        y_roof = y_top - 0.9
        y_arch, y_frieze = 18.4, 20.0  # top of the arched bays; top of the blank frieze
        rows = [(-0.2, 4.6, B_CAS_3), (4.6, 8.6, B_CAS_3), (8.6, 12.6, B_CAS_3), (12.6, y_arch, B_CAS_4),
                (y_arch, y_roof, None)]
        bays = cas_walls(mesh, v, ctx, edges, rows, (HAYDEN_WEST_BAYS, 0, HAYDEN_WING_BAYS),
                         HAYDEN_BAY_PITCH, (1.1, 0.45, y_arch + 0.2))
        cas_plinth(mesh, rings_o, flags)
        cas_roof(mesh, v, rings_o, flags, y_roof, y_top)
        ctx.record(v.rings[0], 0.0, y_top)
        top = max(top, y_top)
        for e in edges:
            nb = bays.get(id(e), 0)
            if e["party"] or e["shared"] or e["L"] < 2.0:
                continue
            cas_course(mesh, e, y_arch + 0.1, 0.35, 0.2)
            cas_course(mesh, e, y_frieze, 0.3, 0.16)
            if nb:
                hayden_bays(mesh, e, nb, rows, y_arch, (1.1, 0.45))
            Fw = lma_wall(e["a"], e["b"], e["n"])
            for m in range(nb):
                t0, t1 = (m + 0.5) / nb - 0.7 / e["L"], (m + 0.5) / nb + 0.7 / e["L"]
                lma_window(mesh.detail, Fw, t0 * e["L"], t1 * e["L"], y_frieze + 0.9, y_frieze + 2.4, w=0.12, d=0.18,
                           sill=0.0, cols=((m + 0.5) / nb * e["L"],))
                mesh.wall("glass_dark", cas_at(e, t0, 0.03), cas_at(e, t1, 0.03), y_frieze + 0.9, y_frieze + 2.4)
                mesh.wall("cas_trim", cas_at(e, t0 - 0.12 / e["L"], 0.06), cas_at(e, t1 + 0.12 / e["L"], 0.06),
                          y_frieze + 0.75, y_frieze + 0.9)
            # the recess: plain wall, small punched windows stacked one per floor level
            if nb == 0 and e["front"]:
                for k in range(HAYDEN_RECESS_COLS):
                    t = (k + 1) / (HAYDEN_RECESS_COLS + 1)
                    t0, t1 = t - 0.55 / e["L"], t + 0.55 / e["L"]
                    for yb in (1.4, 5.6, 9.6, 13.6, y_frieze + 0.9):
                        lma_window(mesh.detail, Fw, t0 * e["L"], t1 * e["L"], yb, yb + 1.6, w=0.12, d=0.18, sill=0.0)
                        mesh.wall("glass_dark", cas_at(e, t0, 0.03), cas_at(e, t1, 0.03), yb, yb + 1.6)
                        mesh.wall("cas_trim", cas_at(e, t0 - 0.12 / e["L"], 0.06), cas_at(e, t1 + 0.12 / e["L"], 0.06),
                                  yb - 0.15, yb)
            # the wider plain pier between the 7th arch and the recess
            if nb == 0 and e["n"][1] < -0.85 and 2.0 < e["L"] < 5.0:
                mesh.box("cas_lime", cas_at(e, 0.5, 0.3), e["eu"], e["L"] / 2, 0.3, -0.2, y_frieze, top_mat="cas_trim")
        if vi:
            continue
        fronts = sorted((e for e in edges if e["front"]), key=lambda e: e["a"][0] + e["b"][0])
        if fronts:
            w, east = fronts[0], fronts[-1]
            # the seam with CAS: a projecting pier where the wide arches meet the narrow arcade
            mesh.box("cas_lime", cas_at(w, 0.0, 0.6), w["eu"], 0.9, 0.6, -0.2, y_top - 0.3, top_mat="cas_lime")
            mesh.box("cas_trim", cas_at(w, 0.0, 0.6), w["eu"], 1.05, 0.75, y_top - 0.3, y_top + 0.1, top_mat="cas_trim")
            # rooftop plant at the east end
            mesh.box("mech", cas_at(east, 0.72, -8.0), east["eu"], 4.5, 3.2, y_roof, y_roof + 2.6, top_mat="roof_metal")
            top = max(top, y_roof + 2.6)
    return top


def landmark_warren(mesh, b, ctx, rng, vols):
    """Warren Towers (1965), shown as finished by the 2025-2028 renovation (Miller Dyer Spears),
    after BU's own rendering of the finished design. Three identical 18-storey rectangular slab
    towers (Shields, Marshall, Fairfield, west to east, staggered as OSM places them) set
    perpendicular to Comm Ave on one long podium of B+3 (BU filings). Towers: 15 residential floors
    over the podium; the long faces are pale cream piers with dark window strips between (11 bays);
    the narrow end walls are warm tan brick with two columns of paired windows; a ribbed terracotta
    roof screen about two storeys high wraps each tower at the parapet round a mechanical penthouse
    up to 25 ft (IMPNF). Podium: floor-to-ceiling glazing the length of the Comm Ave
    front under a long thin flat canopy on slender posts, a recessed central entrance (six door
    leaves under a glazed panel) with crimson accent panels either side, tan brick above with
    groups of terracotta fins and punched windows in terracotta surrounds, and a row of punched
    windows on the dining floor."""
    # The towers are the relation pieces under OSM's named tower parts; the rest is podium.
    tower_rings = []
    for el in b.parts:
        if str(el.get("tags", {}).get("name", "")).endswith("Tower"):
            for o, inn in element_rings(el):
                tower_rings.append(local_rings(ctx.frame, o, inn)[0])
    towers = [v for v in vols if any(point_in_ring(ring_centroid(v.rings[0]), r) for r in tower_rings)]
    if len(towers) != 3:
        # OSM part names missing or changed: the 7 pieces run west to east podium, TOWER, podium,
        # TOWER, podium, TOWER, podium. (Never pick by size: the east-end podium piece is small.)
        ordered = sorted(vols, key=lambda v: ring_centroid(v.rings[0])[0])
        towers = [ordered[i] for i in (1, 3, 5)] if len(ordered) == 7 else towers
    towers.sort(key=lambda v: ring_centroid(v.rings[0])[0])
    if not towers:
        return landmark_default(mesh, b, ctx, rng, vols)
    # Axes: n points from the podium out to Comm Ave (the towers' long axis), s runs along the avenue.
    _, eu, _, _, _ = obb(towers[0].rings[0])
    n_ax = eu if eu[1] > 0 else (-eu[0], -eu[1])
    s_ax = (n_ax[1], -n_ax[0])
    ring = warren_podium_ring(vols, n_ax, s_ax)
    mid = towers[len(towers) // 2]
    entrance_u = ring_centroid(mid.rings[0])[0] * s_ax[0] + ring_centroid(mid.rings[0])[1] * s_ax[1]
    vp = Volume(b.ref + "#podium", [ring], 0.0, WARREN_POD_YS[-1], len(WARREN_POD_YS) - 1, "buff")
    vp.use = "retail"
    top = warren_podium(mesh, ctx, vp, ring, n_ax, s_ax, entrance_u)
    for v in towers:
        v.use = "dorm"
        top = max(top, warren_tower(mesh, ctx, v, n_ax, WARREN_POD_YS[-1]))
    return top


# All the Warren dimensions in one place, so the finished (post-renovation) look is easy to adjust.
WARREN_POD_YS = (0.0, 4.9, 8.75, 12.6)  # podium B+3 (BU filings, b5 OPEN-ITEMS g2): shops, the level over them, the dining floor
WARREN_FLOOR = 2.85       # residential floor to floor (floors 4 to 18): roof at 55.35 m (filed 184 ft = 56.1 m)
WARREN_FLOORS = 15
WARREN_PENTHOUSE = 7.6    # mechanical penthouse per tower: "up to 25 ft" (7.6 m) above the 184 ft roof (IMPNF, READ; b5 OPEN-ITEMS g2)
WARREN_BAY = 3.2          # one dorm room per bay on the long tower faces (11 a side)
WARREN_SHOP_BAY = 3.0
WARREN_DINING_WIN = (3.2, 2.2, 1.9, 0.85)  # dining-floor punched windows: spacing, width, height, sill above the floor
WARREN_POD_WIN = (4.8, 1.6, 1.5, 1.0)      # punched windows on the two floors over the shops (Comm Ave front)
WARREN_SURROUND = 0.25    # terracotta surround round each punched window
WARREN_FINS = (24.0, 4, 0.9, 0.22, 0.55)   # fin groups on the front: spacing, fins per group, fin pitch, width, depth
WARREN_CANOPY = (4.2, 4.35, 0.25, 9.0)     # canopy depth, underside height, slab thickness, post spacing
WARREN_ROOF_BAND = 2 * 2.85  # the terracotta roof screen round the penthouse: "about two residential storeys, not the
                              # 1 to 1.5 read off the rendering" (b5 09 #6, READ); the penthouse box rises behind it
WARREN_SCREEN_RIB = (1.5, 0.14, 0.1)  # the screen's ribbed metal panels (READ "ribbed metal screens"): rib spacing, width,
                                      # depth (ESTIMATE)
WARREN_END_SET = 0.5      # tower end walls stand this far inside the OSM line, so the podium parapet runs past them
WARREN_ENTRANCE_W = 11.0  # the recessed main entrance, centred on the middle tower
WARREN_ENTRANCE_RECESS = 1.2
WARREN_GLASS_ROWS = (14, 57)  # glazing rows of B_WARREN_4 (storefront glass, reused for the entrance)
WARREN_METAL_ROWS = (36, 63)  # rib-only rows of the shared standing-seam band B_METAL (the canopy's slatted soffit)


def warren_v(band, r0, r1):
    """(v at bottom, v at top) for pixel rows r0 (top) to r1 (bottom) of one atlas band."""
    tot = BAND_H * NBANDS
    return ((band * BAND_H + r1 - 0.4) / tot, (band * BAND_H + r0 + 0.4) / tot)


def warren_wall(mesh, a, b, y0, y1, band, bay, rows=None, ctx=None, v=None, floor=None, n=None):
    """One textured storey (or strip) of wall a->b, a whole number of bays wide; lit windows if asked."""
    L = dist(a, b)
    if L < 0.05:
        return 0
    n = n or max(1, int(round(L / bay)))
    vb, vt = band_v(band) if rows is None else warren_v(band, *rows)
    mesh.wall("facade_0", a, b, y0, y1, (0.0, float(n), vb, vt))
    if ctx is not None:
        light_windows(ctx, v, band, a, b, y0, y1, n, right_normal(a, b), floor=floor)
    return n


def warren_brick(mesh, a, b, y0, y1):
    """Plain tan brick from y0 to y1, one atlas storey per ~3.2 m of height."""
    k = max(1, int(round((y1 - y0) / 3.2)))
    for i in range(k):
        warren_wall(mesh, a, b, y0 + (y1 - y0) * i / k, y0 + (y1 - y0) * (i + 1) / k, B_WARREN_2, WARREN_BAY)


def warren_lerp(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


def warren_podium_ring(vols, n_ax, s_ax):
    """The 7 relation pieces merged into one outline: back corners west to east, front east to west."""
    pts = {}
    for v in vols:
        for p in v.rings[0]:
            pts[(round(p[0], 2), round(p[1], 2))] = p
    pts = list(pts.values())
    wv = [p[0] * n_ax[0] + p[1] * n_ax[1] for p in pts]
    wc = (min(wv) + max(wv)) / 2
    su = lambda p: p[0] * s_ax[0] + p[1] * s_ax[1]
    back = sorted([p for p, w in zip(pts, wv) if w < wc], key=su)
    front = sorted([p for p, w in zip(pts, wv) if w >= wc], key=su, reverse=True)
    return oriented(clean_ring(back + front), True)


def warren_canopy(mesh, ctx, p, q, nrm):
    """A long thin flat canopy over the sidewalk from p to q, slatted underneath, on slender posts."""
    d, y0, th, step = WARREN_CANOPY
    L = dist(p, q)
    eu = ((q[0] - p[0]) / L, (q[1] - p[1]) / L)
    o0 = (p[0] + nrm[0] * d, p[1] + nrm[1] * d)
    o1 = (q[0] + nrm[0] * d, q[1] + nrm[1] * d)
    y1 = y0 + th
    mesh.flat("warren_canopy", [oriented([p, q, o1, o0])], y1, True)
    for a, b in ((o0, o1), (o1, q), (p, o0)):
        mesh.wall("warren_canopy", a, b, y0, y1)
    vb, vt = warren_v(B_METAL, *WARREN_METAL_ROWS)
    u = L / 1.2  # a slat every ~0.15 m
    soffit = [(p[0], y0, -p[1]), (o0[0], y0, -o0[1]), (o1[0], y0, -o1[1]), (q[0], y0, -q[1])]
    uvs = [(0.0, vt), (0.0, vb), (u, vb), (u, vt)]
    if (o0[0] - p[0]) * (q[1] - p[1]) - (o0[1] - p[1]) * (q[0] - p[0]) > 0:  # make it face down
        soffit, uvs = soffit[::-1], uvs[::-1]
    mesh.face("facade_0", soffit, uvs)
    k = max(1, int(round(L / step)))
    ev = (-eu[1], eu[0])
    # close up: the steel beam the posts carry, under the soffit, and a gutter lip on the edge
    wl = LmbWall(p, q, nrm)
    wl.block(mesh.detail, "warren_post", 0.0, L, y0 - 0.3, y0, d - 0.42, d - 0.18, "fudlr")
    wl.block(mesh.detail, "warren_canopy", -0.02, L + 0.02, y1, y1 + 0.1, d - 0.06, d + 0.02, "fulr")
    for m in range(k + 1):
        c = warren_lerp(p, q, 0.02 + 0.96 * m / k)
        c = (c[0] + nrm[0] * (d - 0.3), c[1] + nrm[1] * (d - 0.3))
        mesh.box("warren_post", c, eu, 0.07, 0.07, -0.1, y0, top_mat="warren_post")
        # close up: a base plate on the paving and a bracket cap under the beam
        mesh.detail.box("lmb_steel", c, eu, 0.15, 0.15, -0.1, 0.04, top_mat="lmb_steel")
        mesh.detail.box("warren_post", c, eu, 0.11, 0.11, y0 - 0.55, y0 - 0.3, top_mat="warren_post", bottom=True)
        ctx.record(oriented([(c[0] + sx * 0.1 * eu[0] + sy * 0.1 * ev[0], c[1] + sx * 0.1 * eu[1] + sy * 0.1 * ev[1])
                             for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]), 0.0, y0)


def warren_punched(mesh, ctx, a, b, nrm, y_floor, spec, mat, spans, skip=(), lights=1):
    """A row of punched windows along a->b, each in a deep terracotta surround with the glass set
    back in it, a dark metal frame (`lights` lights) and a sill; each with its own lit rect at the
    glass."""
    step, w, h, sill = spec
    L = dist(a, b)
    k = int(L // step)
    if k < 1:
        return
    pad = (L - k * step) / 2 + step / 2
    y0, y1 = y_floor + sill, y_floor + sill + h
    s = WARREN_SURROUND
    wl = LmbWall(a, b, nrm)
    det = mesh.detail
    for m in range(k):
        t = (pad + m * step) / L
        if any(lo <= t <= hi for lo, hi in skip):
            continue
        u0, u1 = pad + m * step - w / 2, pad + m * step + w / 2
        wl.frame(mesh, "warren_terra", u0, u1, y0, y1, s, 0.24)
        g0, g1 = wl.xy(u0, 0.06), wl.xy(u1, 0.06)
        mesh.wall("warren_glass", g0, g1, y0, y1)
        wl.frame(det, "lmb_frame_dark", u0 + 0.05, u1 - 0.05, y0 + 0.05, y1 - 0.05, 0.05, 0.06, outer=False, o0=0.06)
        for f in range(1, lights):
            uc = u0 + (u1 - u0) * f / lights
            wl.bar(det, "lmb_frame_dark", uc - 0.035, uc + 0.035, y0, y1, 0.08, o0=0.06)
        wl.block(det, "warren_terra_cap", u0 - s - 0.05, u1 + s + 0.05, y0 - s - 0.08, y0 - s + 0.02, 0.0, 0.32)
        _lit_quad(ctx, g0, g1, nrm, 0.02, 0.0, 1.0, y0 + 0.05, y1 - 0.05, mat, spans)


def warren_podium(mesh, ctx, vp, ring, n_ax, s_ax, entrance_u):
    ys = WARREN_POD_YS
    wo = wall_out(ys[-1])
    ro = offset_ring(ring, wo)
    rb = offset_ring(ring, wo + 0.12)   # belt course and coping
    n = len(ro)
    y_roof = ys[-1] + roof_up(ys[-1])
    y_par = y_roof + 0.8
    y_cap = y_par + 0.3
    for i in range(n):
        j = (i + 1) % n
        a, bb = ro[i], ro[j]
        nrm = right_normal(ring[i], ring[j])
        L = dist(a, bb)
        eu = ((bb[0] - a[0]) / L, (bb[1] - a[1]) / L)
        front = nrm[0] * n_ax[0] + nrm[1] * n_ax[1] > 0.7
        segs = [(a, bb, False)]
        if front:
            ua, ub = (a[0] * s_ax[0] + a[1] * s_ax[1]), (bb[0] * s_ax[0] + bb[1] * s_ax[1])
            if abs(ub - ua) > 1e-6:
                h = WARREN_ENTRANCE_W / 2
                t0 = (entrance_u - h - ua) / (ub - ua)
                t1 = (entrance_u + h - ua) / (ub - ua)
                t0, t1 = max(0.0, min(t0, t1)), min(1.0, max(t0, t1))
                if t1 - t0 > 1e-3:
                    p0, p1 = warren_lerp(a, bb, t0), warren_lerp(a, bb, t1)
                    segs = [s for s in ((a, p0, False), (p0, p1, True), (p1, bb, False)) if dist(s[0], s[1]) > 0.05]
        ent_t = (0.0, 0.0)
        for p, q, ent in segs:
            if ent:
                warren_entrance(mesh, ctx, p, q, nrm, eu)
                ent_t = (dist(a, p) / L, dist(a, q) / L)
            elif front:
                # floor-to-ceiling glazing the whole length of the front, tan brick above
                ns = warren_wall(mesh, p, q, ys[0] - 0.2, ys[1], B_WARREN_4, WARREN_SHOP_BAY, ctx=ctx, v=vp, floor=0)
                warren_brick(mesh, p, q, ys[1], ys[-2])
                # close up: storefront mullions and transoms on the painted lines, a dark kick
                # rail, and a door pair in the middle of every fourth bay (no shop names)
                wl = LmbWall(p, q, nrm)
                lmb_curtain(mesh.detail, [(wl, ys[0] - 0.2, ys[1], B_WARREN_4, ns, 0)], "lmb_frame_dark", d=0.16, mw=0.05)
                wl.block(mesh.detail, "lmb_frame_dark", 0.0, wl.L, -0.2, 0.35, 0.0, 0.16, "fu")
                tile = wl.L / max(1, ns)
                for m in range(2, ns - 1, 4):
                    warren_doors(mesh.detail, wl, tile * m + tile * 0.5 - 1.0, tile * m + tile * 0.5 + 1.0, 2, 2.6)
            else:
                # back and ends (no photo or rendering checked): plain brick
                warren_brick(mesh, p, q, ys[0] - 0.2, ys[-2])
        warren_brick(mesh, a, bb, ys[-2], y_par)
        if front:
            warren_canopy(mesh, ctx, a, bb, nrm)
            # groups of terracotta fins, clear of the entrance; punched windows between them
            fs, fn, fp, fw, fd = WARREN_FINS
            g = int(L // fs)
            pad = (L - (g - 1) * fs) / 2 if g > 1 else L / 2
            fin_t = []
            for m in range(max(1, g)):
                tc = (pad + m * fs) / L
                half = (fn - 1) * fp / 2 + fw
                if ent_t[0] - half / L - 0.02 < tc < ent_t[1] + half / L + 0.02:
                    continue
                fin_t.append((tc - (half + 1.0) / L, tc + (half + 1.0) / L))
                for f in range(fn):
                    c = warren_lerp(a, bb, tc + ((f - (fn - 1) / 2) * fp) / L)
                    mesh.box("warren_terra", (c[0] + nrm[0] * fd / 2, c[1] + nrm[1] * fd / 2), eu, fw / 2, fd / 2,
                             ys[1] + 0.3, y_par, top_mat="warren_terra")
            skip = fin_t + ([(ent_t[0] - 3.6 / L, ent_t[1] + 3.6 / L)] if ent_t[1] > 0 else [])  # clear of the crimson panels
            for k in range(1, len(ys) - 2):
                warren_punched(mesh, ctx, a, bb, nrm, ys[k], WARREN_POD_WIN, "lit_soft", [(17.0, 23.5)], skip)
            # crimson accent panels either side of the entrance
            for t, sgn in ((ent_t[0], -1), (ent_t[1], 1)):
                if t <= 0.0:
                    continue
                if True:
                    c = warren_lerp(a, bb, t + sgn * 1.6 / L)
                    mesh.box("warren_crimson", (c[0] + nrm[0] * 0.06, c[1] + nrm[1] * 0.06), eu, 0.9, 0.06, ys[1] + 0.4, ys[-2] - 0.4,
                             top_mat="warren_crimson")
            warren_punched(mesh, ctx, a, bb, nrm, ys[-2], WARREN_DINING_WIN, "lit_warm", [(16.6, 21.3)], fin_t, lights=2)
        else:
            warren_punched(mesh, ctx, a, bb, nrm, ys[-2], WARREN_DINING_WIN, "lit_warm", [(16.6, 21.3)], lights=2)
        # concrete belt under the dining floor, coping on the parapet, the parapet's inner face
        ba, bq = rb[i], rb[j]
        mesh.wall("warren_trim", ba, bq, ys[-2] - 0.25, ys[-2] + 0.05)
        mesh.flat("warren_trim", [oriented([a, bb, bq, ba])], ys[-2] + 0.05, True)
        mesh.flat("warren_trim", [oriented([ba, bq, bb, a])], ys[-2] - 0.25, False)
        mesh.wall("warren_trim", ba, bq, y_par, y_cap)
        mesh.wall("facade_0", ring[j], ring[i], y_roof, y_par, (0.0, 1.0) + warren_v(B_WARREN_2, 2, 40))
    mesh.flat("warren_trim", [rb, oriented(ring, False)], y_cap, True)
    mesh.flat("warren_roof", [ring], y_roof, True)
    ctx.record(ring, 0.0, y_cap)
    return y_cap


def warren_doors(det, wl, u0, u1, leaves, h, o0=0.0, backing=False):
    """Glass door leaves from u0 to u1 on wall `wl`: dark frames, a steel push bar and kick plate
    on each leaf, a transom bar over the set. Frames stand 0.16 out, clear of the lit plate."""
    lw = (u1 - u0) / leaves
    if backing:  # dark glass behind the leaves where the wall behind is not glazed
        wl.block(det, "lmb_door_glass", u0, u1, 0.0, h, o0, o0 + 0.01, "f")
    for k in range(leaves):
        a0, a1 = u0 + lw * k, u0 + lw * (k + 1)
        wl.frame(det, "lmb_frame_dark", a0 + 0.07, a1 - 0.07, 0.25, h - 0.07, 0.07, 0.16, outer=False, o0=o0)
        wl.block(det, "lmb_steel", a0 + 0.07, a1 - 0.07, 0.0, 0.25, o0, o0 + 0.17, "fu")
        wl.block(det, "lmb_steel", a0 + 0.15, a1 - 0.15, 1.0, 1.06, o0 + 0.16, o0 + 0.24, "fud")
    wl.block(det, "lmb_frame_dark", u0 - 0.05, u1 + 0.05, h, h + 0.14, o0, o0 + 0.18, "fudlr")


def warren_entrance(mesh, ctx, p, q, nrm, eu):
    """The main entrance, recessed into the podium: a row of six glass door leaves under a two-storey
    glazed panel, brick reveals either side and a concrete head. No lettering."""
    ys = WARREN_POD_YS
    r = WARREN_ENTRANCE_RECESS
    pi = (p[0] - nrm[0] * r, p[1] - nrm[1] * r)
    qi = (q[0] - nrm[0] * r, q[1] - nrm[1] * r)
    y_door, y_top = 3.0, ys[-2] - 0.6
    warren_wall(mesh, pi, qi, ys[0] - 0.2, y_door, B_WARREN_4, 0, rows=WARREN_GLASS_ROWS, n=3)  # 6 leaves
    warren_wall(mesh, pi, qi, y_door + 0.3, y_top, B_WARREN_4, 0, rows=WARREN_GLASS_ROWS, n=5)
    L = dist(pi, qi)
    c = warren_lerp(pi, qi, 0.5)
    for y0, y1 in ((y_door, y_door + 0.3), ((y_door + y_top) / 2 - 0.08, (y_door + y_top) / 2 + 0.08)):
        mesh.box("warren_frame", (c[0] + nrm[0] * 0.1, c[1] + nrm[1] * 0.1), eu, L / 2, 0.1, y0, y1, top_mat="warren_frame")
    _lit_quad(ctx, pi, qi, nrm, 0.12, 0.0, 1.0, 0.3, y_top - 0.3, "lit_neutral", [(15.0, 35.9)])
    # close up: six framed door leaves with push bars, the glazed panel's mullions (on the
    # painted lines), a dark entrance mat
    wl = LmbWall(pi, qi, nrm)
    warren_doors(mesh.detail, wl, 0.0, L, 6, y_door)
    for i in range(5):
        for x in (1, 63.5, 126):
            uc = L * (i + x / TEX_W) / 5
            wl.bar(mesh.detail, "lmb_frame_dark", max(0.0, uc - 0.06), min(L, uc + 0.06), y_door + 0.3, y_top, 0.2)
    wl.block(mesh.detail, "lmb_rubber", 0.4, L - 0.4, -0.15, -0.13, 0.25, r - 0.1, "u")
    warren_brick(mesh, pi, qi, y_top, ys[-2])
    # reveals (facing into the recess), soffit, and the concrete frame round the opening
    warren_wall(mesh, pi, p, ys[0] - 0.2, ys[-2], B_WARREN_2, WARREN_BAY, rows=(2, 40))
    warren_wall(mesh, q, qi, ys[0] - 0.2, ys[-2], B_WARREN_2, WARREN_BAY, rows=(2, 40))
    mesh.flat("warren_soffit", [oriented([p, q, qi, pi])], ys[-2] - 0.01, False)
    mesh.flat("warren_trim", [oriented([p, q, qi, pi])], -0.15, True)
    for t in (0.0, 1.0):
        cc = warren_lerp(p, q, t)
        mesh.box("warren_trim", (cc[0] + nrm[0] * 0.15, cc[1] + nrm[1] * 0.15), eu, 0.35, 0.2, -0.2, ys[-2], top_mat="warren_trim")
    cc = warren_lerp(p, q, 0.5)
    mesh.box("warren_trim", (cc[0] + nrm[0] * 0.15, cc[1] + nrm[1] * 0.15), eu, dist(p, q) / 2 + 0.35, 0.2, ys[-2] - 0.6, ys[-2], top_mat="warren_trim")


def warren_tower(mesh, ctx, v, n_ax, y0):
    """One residential slab from the podium roof (y0) up. Returns its top (m)."""
    R = oriented(v.rings[0], True)
    n = len(R)
    ends = []
    for i in range(n):
        nrm = right_normal(R[i], R[(i + 1) % n])
        ends.append(abs(nrm[0] * n_ax[0] + nrm[1] * n_ax[1]) > 0.7)
    wo = wall_out(60.0)
    T = offset_ring_var(R, [-WARREN_END_SET if e else wo for e in ends])
    ys = [y0 + k * WARREN_FLOOR for k in range(WARREN_FLOORS + 1)]
    y_roof = ys[-1]
    y_par = y_roof + 1.0
    y_cap = y_par + 0.3
    recs = []
    for i in range(n):
        a, b = T[i], T[(i + 1) % n]
        L = dist(a, b)
        if L < 0.5:
            continue
        eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        nrm = right_normal(a, b)
        if not ends[i]:
            # long face: pale precast ribs with a dark recessed window strip in every bay
            nb = 1
            for k in range(WARREN_FLOORS):
                nb = warren_wall(mesh, a, b, ys[k], ys[k + 1], B_WARREN_1, WARREN_BAY, ctx=ctx, v=v, floor=k + 3)
                recs.append((LmbWall(a, b, nrm), ys[k], ys[k + 1], B_WARREN_1, nb, k))
            for m in range(nb + 1):
                c = warren_lerp(a, b, m / nb)
                mesh.box("warren_rib_pale", (c[0] + nrm[0] * 0.22, c[1] + nrm[1] * 0.22), eu, 0.36, 0.22, y0, y_roof,
                         top_mat="warren_rib_pale")
        else:
            # end wall: tan brick with two columns of paired windows
            w = WARREN_BAY / L
            cuts = [0.0, 0.3 - w / 2, 0.3 + w / 2, 0.7 - w / 2, 0.7 + w / 2, 1.0]
            pts = [warren_lerp(a, b, t) for t in cuts]
            for k in range(WARREN_FLOORS):
                for s in range(5):
                    if s in (1, 3):
                        nb = warren_wall(mesh, pts[s], pts[s + 1], ys[k], ys[k + 1], B_WARREN_3, WARREN_BAY, ctx=ctx, v=v, floor=k + 3)
                        recs.append((LmbWall(pts[s], pts[s + 1], nrm), ys[k], ys[k + 1], B_WARREN_3, nb, k))
                    else:
                        warren_wall(mesh, pts[s], pts[s + 1], ys[k], ys[k + 1], B_WARREN_2, WARREN_BAY)
    # close up: pale window frames with their centre mullions and precast sills on the lowest
    # four residential floors, only the sills above (the painted frames stay where they are)
    lmb_windows(mesh.detail, recs, "lmb_frame_pale", "warren_trim", full=4, upper="sill")
    # the new roof screen: a terracotta band wrapping the whole tower at the top, standing just
    # proud of the faces and the piers
    y_band = y_roof + WARREN_ROOF_BAND
    outer = offset_ring(T, 0.5)
    inner = offset_ring(T, -0.25)
    for i in range(n):
        j = (i + 1) % n
        mesh.wall("warren_terra", outer[i], outer[j], y_roof - 0.4, y_band)
        mesh.wall("warren_terra", inner[j], inner[i], y_roof, y_band)
    mesh.flat("warren_terra_cap", [outer, oriented(inner, False)], y_band, True)
    mesh.flat("warren_terra", [oriented(outer), oriented(T, False)], y_roof - 0.4, False)
    warren_screen_ribs(mesh, outer, y_roof - 0.4, y_band)
    mesh.flat("warren_roof", [inner], y_roof, True)
    # a low set-back brick penthouse toward the back (south) end, behind the band
    centre, eu, ev, hu, hv = obb(R)
    if eu[0] * n_ax[0] + eu[1] * n_ax[1] < 0:
        eu = (-eu[0], -eu[1])
    ev = (-eu[1], eu[0])
    ph = oriented([(centre[0] + eu[0] * u + ev[0] * s * (hv - 3.5), centre[1] + eu[1] * u + ev[1] * s * (hv - 3.5))
                   for u, s in ((-hu + 3.0, -1), (-hu + 11.0, -1), (-hu + 11.0, 1), (-hu + 3.0, 1))])
    y_ph = y_roof + WARREN_PENTHOUSE
    for i in range(4):
        for y_a, y_b in ((y_roof, (y_roof + y_ph) / 2), ((y_roof + y_ph) / 2, y_ph)):
            warren_wall(mesh, ph[i], ph[(i + 1) % 4], y_a, y_b, B_WARREN_2, WARREN_BAY)
    mesh.flat("warren_roof", [ph], y_ph, True)
    y_cap = y_band
    ctx.record(R, 0.0, y_cap)
    ctx.record(ph, y_roof, y_ph)
    return max(y_band, y_ph)


def warren_screen_ribs(mesh, ring, y0, y1):
    """Vertical ribs standing off the roof screen's outer face (ring CCW, outside to the right),
    one every WARREN_SCREEN_RIB[0] m, in a slightly darker terracotta so the panels read from afar."""
    step, w, d = WARREN_SCREEN_RIB
    n = len(ring)
    for i in range(n):
        a, b = ring[i], ring[(i + 1) % n]
        wl = LmbWall(a, b)
        k = int(wl.L // step)
        if k < 2:
            continue
        pad = (wl.L - (k - 1) * step) / 2
        for m in range(k):
            u = pad + m * step
            wl.block(mesh, "warren_terra_cap", u - w / 2, u + w / 2, y0 + 0.35, y1 - 0.05, 0.0, d, "flr")


# ---- FitRec and its rotunda (b5 04-west-end, 05-landmarks, 07-night; CHANGE-PLAN (g); OPEN-ITEMS g3) --
# The Fitness & Recreation Center (915 Comm Ave, 2004, B+4) keeps the generic brick treatment it had
# as a SPECIAL entry (brick storeys over a glazed lobby floor, a glazed top floor). At its south-west
# corner, the FitRec / arena junction, OSM draws a quarter-round corner: the rotunda, "a three-storey
# drum glazed on its upper two floors, climbing wall visible inside" (READ, Athletic Business; built on
# the FitRec side, CHANGE-PLAN (g)). The drum stands on that arc's circle: a brick-and-precast ground
# storey ("red brick in patterns plus precast", READ) with the FitRec entrance (ESTIMATE, b5 04), two
# storeys of mullioned glazing, open onto a dark interior with the climbing wall as one plain slab, and
# a precast crown just above FitRec's parapet, so the drum reads as its own form ("broken into distinct
# forms", READ). Storey heights, the crown and the entrance width are ESTIMATES; no lettering.
FITREC_DRUM_C = (-71.1168925, 42.3516506)  # centre of OSM's corner arc (least-squares fit to its 8 points)
FITREC_DRUM_R = 17.6                       # its radius (m)
FITREC_DRUM_YS = (0.0, 5.0, 10.0, 15.0)    # ground storey, two glazed storeys, roof (ESTIMATE: gym storeys)
FITREC_DRUM_CAP = 16.8                     # top of the crown: FitRec's filed 55 ft (b5 10, READ) given to the drum,
                                           # 1 m over the OSM body's parapet (ESTIMATE where the 55 ft is measured)
FITREC_DRUM_STEP = 7.5                     # degrees per facet (about 2.3 m of glazing)
FITREC_DOORS = (2, 3.0, 4.4)               # entrance: facets wide (centred on the arc), door height, glass head (ESTIMATE)
FITREC_CLIMB = (14.0, 5.5, 0.5, 1.8)       # climbing wall across the back of the drum: half its spread (degrees),
                                           # height of the upright part, its depth, the overhang's reach (ESTIMATE)
FITREC_NIGHT = [(16.0, 23.5)]              # the rotunda glows evenly through the evening (07-night: ~4000 K)


class warren_fitrec_Ctx:
    """The real ctx, except that FitRec's own footprint never counts as a neighbour (so its body can
    be built under another key and keep the blocks agent's generic facade pass), and the rotunda
    does: the body's walls round the drum are blank shared walls, with no windows, parapet or lights."""

    def __init__(self, ctx, ref, C, R, top):
        self._ctx = ctx
        self._ref = ref
        self._C, self._R = C, R
        self.heights = dict(ctx.heights)
        self.heights[ref + "#rotunda"] = top

    def footprint_at(self, p, exclude=()):
        if dist(p, self._C) < self._R:
            return self._ref + "#rotunda"
        return self._ctx.footprint_at(p, set(exclude) | {self._ref})

    def __getattr__(self, name):
        return getattr(self._ctx, name)


def landmark_fitrec(mesh, b, ctx, rng, vols):
    """FitRec: its generic brick body with the rotunda's circle cut out of it, and the drum."""
    C = ctx.frame.to_local(*FITREC_DRUM_C)
    R = FITREC_DRUM_R
    top, drum = 0.0, None
    wctx = warren_fitrec_Ctx(ctx, b.ref, C, R, FITREC_DRUM_CAP)
    for v in vols:
        # what FitRec's old SPECIAL entry gave it
        v.style, v.bands, v.top_band, v.tint, v.fins = "brick", (B_BRICK, B_LOBBY, 3.2), B_GLASS, None, None
        if drum is None:
            cut = warren_fitrec_cut(v.rings[0], C, R)
            if cut:
                v.rings = [cut[0]] + v.rings[1:]
                drum = cut[1:]
        top = max(top, build_volume(mesh, v, wctx, {b.ref + "#body"}, rng))
    if drum:
        y_body = min(v.top + roof_up(v.top) for v in vols)
        top = max(top, warren_fitrec_drum(mesh, ctx, C, R, *drum, y_body))
    return top


def warren_fitrec_cut(ring, C, R):
    """The body ring with its run of arc vertices (on the circle C, R) replaced by the rest of the
    circle, the long way round (a polygon just outside it, inside the drum's walls), so the body,
    its roof plant included, keeps out of the whole drum; and the arc's end angles (degrees, CCW,
    a < e). None if the ring has no such arc."""
    n = len(ring)
    on = [abs(dist(p, C) - R) < 0.6 for p in ring]
    best = None
    for s in range(n):
        if on[s] and not on[s - 1]:
            k = 0
            while k < n and on[(s + k) % n]:
                k += 1
            if k >= 4 and (best is None or k > best[1]):
                best = (s, k)
    if best is None:
        return None
    s, k = best
    A, E = ring[s], ring[(s + k - 1) % n]
    ta = math.degrees(math.atan2(A[1] - C[1], A[0] - C[0]))
    te = math.degrees(math.atan2(E[1] - C[1], E[0] - C[0]))
    if te < ta:
        te += 360.0
    if not 30.0 < te - ta < 180.0:
        return None
    sweep = 360.0 - (te - ta)
    m = max(4, int(math.ceil(sweep / 14.0)))
    h = sweep / m
    rr = R / math.cos(math.radians(h / 2))   # tangent polygon: never inside the circle
    back = [(C[0] + rr * math.cos(math.radians(ta - h / 2 - h * j)), C[1] + rr * math.sin(math.radians(ta - h / 2 - h * j)))
            for j in range(m)]               # A clockwise round the back to E
    rest = [ring[(s + k - 1 + i) % n] for i in range(n - k + 2)]   # E ... A, the rest of the outline
    body = clean_ring(rest + back)
    return oriented(body, True), ta, te


def warren_fitrec_drum(mesh, ctx, C, R, ta, te, y_body):
    """The rotunda on circle (C, R) whose outside arc runs from ta to te degrees; FitRec's roof
    round the rest of it is at y_body. Returns its top."""
    ys = FITREC_DRUM_YS
    y1, y2, y3, cap = ys[1], ys[2], ys[3], FITREC_DRUM_CAP
    Rd = R + wall_out(cap)
    det = mesh.detail
    k = max(3, int(round((te - ta) / FITREC_DRUM_STEP)))
    m = max(3, int(round((ta + 360.0 - te) / FITREC_DRUM_STEP)))
    angs = [ta + (te - ta) * i / k for i in range(k + 1)] + [te + (ta + 360.0 - te) * i / m for i in range(1, m)]
    at = lambda t, r: (C[0] + r * math.cos(math.radians(t)), C[1] + r * math.sin(math.radians(t)))
    circ = [at(t, Rd) for t in angs]   # CCW; the first k + 1 points are the outside arc
    n = len(circ)
    d0 = k // 2 - FITREC_DOORS[0] // 2
    doors = set(range(d0, d0 + FITREC_DOORS[0]))
    for i in range(k):
        a, q = circ[i], circ[i + 1]
        wl = LmbWall(a, q)
        L = wl.L
        # ground storey: brick between precast bands, or the entrance
        if i in doors:
            wl.block(mesh, "glass_dark", 0.0, L, -0.2, FITREC_DOORS[2], -0.45, -0.45, "f")
            wl.block(mesh, "wall_brick", 0.0, L, FITREC_DOORS[2], y1, 0.0, 0.0, "f")
            wl.block(mesh, "trim_stone", 0.0, L, FITREC_DOORS[2], FITREC_DOORS[2] + 0.3, -0.45, 0.05, "fd")
            if i == d0:   # reveals, facing into the opening
                wl.block(mesh, "trim_stone", 0.0, 0.0, -0.2, FITREC_DOORS[2], -0.45, 0.0, "r")
            if i == d0 + FITREC_DOORS[0] - 1:
                wl.block(mesh, "trim_stone", L, L, -0.2, FITREC_DOORS[2], -0.45, 0.0, "l")
            dl = LmbWall(wl.xy(0.0, -0.45), wl.xy(L, -0.45), wl.n)
            warren_doors(det, dl, 0.12, L - 0.12, 2, FITREC_DOORS[1])
            for x in (0.0, L / 2, L):   # glass head over the doors: its mullions
                dl.bar(det, "lmb_frame_dark", max(0.0, x - 0.04), min(L, x + 0.04), FITREC_DOORS[1] + 0.14, FITREC_DOORS[2], 0.1)
            _lit_quad(ctx, dl.xy(0.0), dl.xy(L), wl.n, 0.12, 0.03, 0.97, 0.1, FITREC_DOORS[2] - 0.1, "lit_neutral", FITREC_NIGHT)
            wl.block(mesh, "trim_stone", 0.0, L, -0.2, 0.25, -0.45, -0.05, "u")   # threshold
        else:
            wl.block(mesh, "wall_brick", 0.0, L, -0.2, y1, 0.0, 0.0, "f")
            wl.block(mesh, "trim_stone", 0.0, L, -0.2, 0.6, 0.0, 0.06, "fu")    # base course
            wl.block(mesh, "trim_stone", 0.0, L, 2.9, 3.2, 0.0, 0.05, "fud")    # band at the door head
        wl.block(mesh, "trim_stone", 0.0, L, y1 - 0.45, y1, 0.0, 0.1, "fud")   # sill band under the glass
        # the floor spandrel between the two glazed storeys: a precast band, both faces
        wl.block(mesh, "trim_stone", 0.0, L, y2 - 0.4, y2 + 0.4, -0.3, 0.06, "fud")
        lmb_quad(mesh, "glass_dark", [wl.P(0.0, y2 - 0.4, -0.3), wl.P(L, y2 - 0.4, -0.3), wl.P(L, y2 + 0.4, -0.3),
                                               wl.P(0.0, y2 + 0.4, -0.3)], (-wl.N[0], 0.0, -wl.N[2]))
        # mullions: one at every facet edge (main mesh), one mid-facet and transoms up close
        tq = wl.eu
        if i == 0:
            mesh.box("warren_frame", a, tq, 0.08, 0.13, y1, y3, top_mat=None)
        mesh.box("warren_frame", q, tq, 0.08, 0.13, y1, y3, top_mat=None)
        wl.bar(det, "lmb_frame_dark", L / 2 - 0.035, L / 2 + 0.035, y1, y3, 0.1, o0=-0.04)
        for yy in (y1, y2 + 0.4):
            h = (y2 - 0.4 - y1) if yy == y1 else (y3 - y2 - 0.4)
            wl.bar(det, "lmb_frame_dark", 0.0, L, yy + h * 0.62 - 0.035, yy + h * 0.62 + 0.035, 0.1, o0=-0.04)
        # night: each glazed storey of each facet one even plane just inside the glass
        for ya, yb in ((y1 + 0.05, y2 - 0.4), (y2 + 0.4, y3 - 0.05)):
            _lit_quad(ctx, a, q, wl.n, -0.12, 0.0, 1.0, ya, yb, "lit_cool", FITREC_NIGHT)
    # the crown all round (where the drum stands inside FitRec only this part shows, over its roof,
    # so there it starts under that roof), a coping and the roof
    co = [at(t, Rd + 0.15) for t in angs]
    for i in range(n):
        j = (i + 1) % n
        mesh.wall("trim_stone", circ[i], circ[j], y3 if i < k else min(y3, y_body - 0.3), cap - 0.3)
        mesh.wall("trim_stone", co[i], co[j], cap - 0.3, cap)
    mesh.flat("trim_stone", [oriented(co), oriented(circ, False)], cap - 0.3, False)
    mesh.flat("roof_dark", [oriented(co)], cap, True)
    # inside, one round room: the floor of the glazed storeys, the ceiling, a dark lining all round
    # the back (in front of FitRec's blank walls) and the climbing wall facing the glass
    mesh.flat("roof_gravel", [oriented(circ)], y1 + 0.01, True)
    mesh.flat("trim_metal", [oriented(circ)], y3 - 0.01, False)
    ri = R - 0.5
    for i in range(k, n):
        t0, t1 = angs[i], (angs[i + 1] if i + 1 < n else angs[0] + 360.0)
        mesh.wall("glass_dark", at(t1, ri), at(t0, ri), y1, y3)
    spread, hu, dd, reach = FITREC_CLIMB
    tc = (ta + te) / 2 + 180.0
    bw = LmbWall(at(tc + spread, R - 1.2), at(tc - spread, R - 1.2))   # a chord across the back, facing the glass
    L = bw.L
    yu = y1 + hu
    bw.block(mesh, "fin_sand", 0.0, L, y1, yu, 0.0, dd, "flru")
    # the overhang: a panel leaning out from the top of the upright part, with its two side faces
    P = bw.P
    yt = y3 - 0.9
    lmb_quad(mesh, "fin_sand", [P(0.0, yu, dd), P(L, yu, dd), P(L, yt, dd + reach), P(0.0, yt, dd + reach)],
             (bw.N[0], -0.6, bw.N[2]))
    for u, sg in ((0.0, -1.0), (L, 1.0)):
        lmb_quad(mesh, "fin_sand", [P(u, yu, 0.0), P(u, yu, dd), P(u, yt, dd + reach), P(u, yt, 0.0)],
                 (bw.E[0] * sg, 0.0, bw.E[2] * sg))
    bw.block(mesh, "fin_sand", 0.0, L, yt, yt + 0.1, 0.0, dd + reach, "fu")
    ctx.record([at(t, R) for t in angs], 0.0, cap)
    return cap


# ---- Student Village (b5 chunks 4 and 5, CHANGE-PLAN (g)) ----------------------------------------
# StuVi I (10 Buick St, 2000) is three interconnected towers of 18, 15 and 9 storeys on a common
# base with two courtyards (BU Bridge 1998, READ): the OSM outline is an H of two north-south slabs
# joined by a cross block, so the pieces are the east slab (on Buick St, nearest Comm Ave), the
# cross block and the west slab, the roofline stepping down twice away from Comm Ave. 195 ft
# (59.4 m) to the top (BU IMP 2012, READ). Cladding is not resolved: it keeps the buff brick.
# StuVi II (33 Harry Agganis Way, 2009) is two towers on one core: 26 storeys north, 19 south
# (READ), the shorter one in a darker terracotta (READ; colours not resolved). Height: the plan
# gives 86.6 m (BU IMP, 284 ft) or 99 m (CTBUH, architectural); the more modest 86.6 m is used.
# Each cut is a line through two (lng, lat) points, drawn so the piece listed first is on its left.
STUVI_FLOOR = 3.2              # m per storey, StuVi I (18 storeys to the 57.4 m roof)
STUVI1_TOP = 56.9              # Volume.top of the 18-storey tower: eave 57.4, parapet to 59.4 (195 ft)
STUVI1_PARAPET = 2.0
STUVI1_CUTS = (((-71.1158624, 42.3522986), (-71.1159111, 42.3520711)),   # east slab | cross block
               ((-71.1160607, 42.3527699), (-71.1161398, 42.3524155)))   # cross block | west slab
STUVI1_STOREYS = (18, 15, 9)   # east slab, cross block, west slab
STUVI2_CUT = ((-71.1176342, 42.3532438), (-71.1179944, 42.3532869))      # south tower | north tower
STUVI2_TOP = 84.1              # Volume.top of the 26-storey north tower: eave 84.6, parapet to 86.6 m (284 ft)
STUVI2_PARAPET = 2.0
STUVI2_STOREYS = (19, 26)      # south, north
STUVI_CROWN_ON = (16.5, 23.5)  # StuVi II level 26 (lounge / event floor): a bright crown band
STUVI_LOBBY_ON = (15.0, 25.5)  # the glazed lobby and study levels


class _WestCtx:
    """The real ctx, except that the other pieces of a building split into towers count as
    neighbours, so where two pieces touch the lower one's wall is a blank shared wall and the
    taller one's has windows only above the lower roof."""

    def __init__(self, ctx, pieces):
        self._ctx = ctx
        self._pieces = pieces  # [(key, ring, top)]
        self.heights = dict(ctx.heights)
        self.heights.update({k: t for k, _, t in pieces})

    def footprint_at(self, p, exclude=()):
        for key, ring, _ in self._pieces:
            if key not in exclude and point_in_ring(p, ring):
                return key
        return self._ctx.footprint_at(p, exclude)

    def __getattr__(self, name):
        return getattr(self._ctx, name)


def _west_split(ctx, ring, cuts):
    """ring cut by the lines `cuts` (each two (lng, lat) points) into len(cuts) + 1 pieces: what
    lies left of the first cut (looking from its first point to its second), then what of the rest
    lies left of the second, and so on, and last what is left over."""
    pieces, rest = [], ring
    for P, Q in cuts:
        p, q = ctx.frame.to_local(*P), ctx.frame.to_local(*Q)
        a, b = q[1] - p[1], -(q[0] - p[0])
        c = -(a * p[0] + b * p[1])
        pieces.append(clean_ring(clip_halfplane(rest, a, b, c)))      # left: a*x + b*y + c <= 0
        rest = clean_ring(clip_halfplane(rest, -a, -b, -c))
    pieces.append(rest)
    pieces = [oriented(r, True) for r in pieces if len(r) >= 3 and abs(signed_area(r)) > 20]
    # Split each edge where a corner of another piece lies on it, so a wall only part of which
    # touches a neighbouring piece becomes a shared stretch and a free (windowed) stretch.
    out = []
    for k, r in enumerate(pieces):
        others = [p for j, o in enumerate(pieces) if j != k for p in o]
        nr = []
        for i in range(len(r)):
            a, c = r[i], r[(i + 1) % len(r)]
            L = dist(a, c)
            nr.append(a)
            if L < 1.0:
                continue
            on = []
            for p in others:
                t = ((p[0] - a[0]) * (c[0] - a[0]) + (p[1] - a[1]) * (c[1] - a[1])) / (L * L)
                if 0.02 < t < 0.98 and point_seg_dist(p, a, c)[0] < 0.1:
                    on.append((t, (a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t)))
            nr += [q for _, q in sorted(on)]
        out.append(nr)
    return out


# src/citylights-windows.js keeps only a seeded share of the lit quads (about half of each
# material; low shopfront panes always). A band that must read as one even plane is therefore laid
# as WEST_LIT_COPIES stacked copies a centimetre apart, so nearly every wall shows it.
WEST_LIT_COPIES = 4


def _west_plate(ctx, a, b, nrm, out, y0, y1, mat, on, copies=WEST_LIT_COPIES):
    for k in range(copies):
        _lit_quad(ctx, a, b, nrm, out + 0.01 * k, 0.02, 0.98, y0, y1, mat, [on])


def _west_lit_band(ctx, v, rings_o, y0, y1, mat, on, out=0.2, copies=WEST_LIT_COPIES, above=False):
    """An even lit band (one plate per wall) round a volume's walls between y0 and y1, except
    party walls (or with `above`, only walls against a neighbour reaching that high)."""
    if ctx.lit is None:
        return
    for ro, fl in zip(rings_o, v.edges):
        n = len(ro)
        for i in range(n):
            a, b = ro[i], ro[(i + 1) % n]
            if (fl[i][0] and (not above or fl[i][1] > y0)) or dist(a, b) < 1.0:
                continue
            _west_plate(ctx, a, b, right_normal(a, b), out, y0, y1, mat, on, copies)


def landmark_stuvi(mesh, b, ctx, rng, vols):
    """StuVi I as three towers and StuVi II as two (see the constants above)."""
    v0 = vols[0]
    ring = v0.rings[0]
    stuvi2 = b.ref == "way/155291470"
    if stuvi2:
        rings = _west_split(ctx, ring, (STUVI2_CUT,))
        storeys = STUVI2_STOREYS
        floor = (STUVI2_TOP + roof_up(STUVI2_TOP) + 0.2) / STUVI2_STOREYS[1]
        tops = [STUVI2_TOP - (STUVI2_STOREYS[1] - n) * floor for n in storeys]
    else:
        rings = _west_split(ctx, ring, STUVI1_CUTS)
        storeys = STUVI1_STOREYS
        tops = [STUVI1_TOP - (STUVI1_STOREYS[0] - n) * STUVI_FLOOR for n in storeys]
    if len(rings) != len(storeys):  # the outline changed: one prism, as before
        rings, storeys, tops = [ring], storeys[-1:] if stuvi2 else storeys[:1], tops[-1:] if stuvi2 else tops[:1]
    tint = v0.tint or f"facade_{h32(v0.key) % len(FACADE_TINTS)}"
    pieces = []
    for k, (r, n, t) in enumerate(zip(rings, storeys, tops)):
        v = Volume(f"{v0.key}#w{k}", [r], 0.0, t, n, "buff")
        v.tags, v.use = v0.tags, v0.use
        v.tint = tint
        v.top_band = None
        v.mech = True
        if stuvi2:
            north = n == STUVI2_STOREYS[1]
            v.bands = (B_TERRA if north else B_WEST_1, B_LOBBY, 2.6)
            v.parapet = STUVI2_PARAPET
            if north:
                v.top_band = B_GLASS        # level 26, glazed
                v.rail = True               # its railed roof terrace
                v.roof_mat = "trim_stone"   # precast pavers
        else:
            v.bands = (B_BUFF, B_LOBBY, 3.0)
            v.parapet = STUVI1_PARAPET
            if n == STUVI1_STOREYS[0]:
                v.top_band = B_GLASS        # floor 18: the multipurpose room over the river
        v.door = n == max(storeys)
        pieces.append(v)
    wctx = _WestCtx(ctx, [(v.key, v.rings[0], v.top) for v in pieces])
    top = 0
    for v in pieces:
        top = max(top, build_volume(mesh, v, wctx, {b.ref}, rng))
        lmb_stuvi_detail(mesh, v, wctx, b, stuvi2)
        if ctx.lit is not None:
            rings_o = [offset_ring_var(r, [-SHARED_INSET if f[2] else wall_out(v.top) for f in fl])
                       for r, fl in zip(v.rings, v.edges)]
            ys = storey_lines(v, -0.2, v.top + roof_up(v.top))
            _west_lit_band(ctx, v, rings_o, 0.3, ys[1] - 0.4, "lit_soft", STUVI_LOBBY_ON, copies=1)  # a shopfront: always kept
            if v.top_band == B_GLASS and stuvi2:
                _west_lit_band(ctx, v, rings_o, ys[-2] + 0.3, ys[-1] - 0.3, "lit_soft", STUVI_CROWN_ON, above=True)
    return top


def lmb_stuvi_detail(mesh, v, ctx, b, stuvi2):
    """Close-up pieces for one StuVi tower (facade pass): mullions and a base rail on the glazed
    ground floor, window frames (StuVi II: the HSS tube frame round each window) and sills on the
    lowest two residential floors, then only a sill per window up to the eighth floor and nothing
    higher, where the painted band is all a player can make out; the many storeys stay cheap."""
    recs = lmb_volume_storeys(v, ctx, {b.ref})
    det = mesh.detail
    lmb_curtain(det, recs, "lmb_frame_dark", full=1, d=0.26, mw=0.05, upper=False)  # in front of the 0.2 m lobby plate
    if stuvi2:
        lmb_windows(det, recs, "trim_metal", "lmb_precast", full=3, upper="sill", w=0.07, upto=9)
    else:
        lmb_windows(det, recs, "lmb_frame_dark", "lmb_precast", full=3, upper="sill", w=0.06, head_mat="lmb_precast", upto=9)


# Agganis Arena's frontage (repo survey, street-life-and-night.md: flagpoles projecting at an angle
# from the facade between window bays, narrow vertical banners in crimson, blue and green; the b5
# count and spacing are not resolved): one pole on the middle pier of each segment of the curved Comm
# Ave front outside the entrance pavilion. Plain colour fields, no emblems or text.
ARENA_FLAG = (9.6, 4.0, 30.0, 0.9, 3.6)    # foot height on the wall, pole length, rake above level (deg), banner width, drop
ARENA_FLAG_COLOURS = ("west_crimson", "west_blue", "west_green")
ARENA_ENTRANCE_ON = (16.0, 23.5)
# Height: filed 67 ft (20.4 m) above grade (researcher's second pass). Eave 15.5 m (wall top under
# the cornice) and a 3.7 m barrel rise over its 0.8 m curb put the crown at 20.3 m; the glazed
# entrance pavilion (eave + 3 m, cap 1.2 m) stays under it at 19.7 m.
ARENA_EAVE = 15.0
ARENA_RISE = 3.7           # the glazed entrance pavilion after dark


def _arena_flags(mesh, info, bay, avoid):
    yb, length, rake, bw, drop = ARENA_FLAG
    ca, sa = math.cos(math.radians(rake)), math.sin(math.radians(rake))
    k = 0
    for e in info:
        if e["party"] or not e["outer"] or e["n"][1] > -0.35:
            continue
        nb = int(round(e["L"] / bay))
        if nb < 2:
            continue
        a, c, n = e["a"], e["b"], e["n"]
        t = (nb // 2) / nb
        foot = (a[0] + (c[0] - a[0]) * t + n[0] * 0.05, a[1] + (c[1] - a[1]) * t + n[1] * 0.05)
        if avoid(foot):
            continue
        d = (n[0] * ca, sa, n[1] * ca)          # (east, up, north)
        side = (-n[1], 0.0, n[0])
        up2 = (d[1] * side[2] - d[2] * side[1], d[2] * side[0] - d[0] * side[2], d[0] * side[1] - d[1] * side[0])

        def P(s, u=0.0, w=0.0):
            return (foot[0] + d[0] * s + side[0] * u + up2[0] * w, yb + d[1] * s + up2[1] * w,
                    -(foot[1] + d[2] * s + side[2] * u + up2[2] * w))
        r = 0.06
        # close up: the wall plate the pole is bolted to, and a collar at its foot
        wl = LmbWall((foot[0] - n[1] * 0.2, foot[1] + n[0] * 0.2), (foot[0] + n[1] * 0.2, foot[1] - n[0] * 0.2), n)
        wl.block(mesh.detail, "west_pole", 0.0, 0.4, yb - 0.45, yb + 0.35, -0.05, 0.04, "fudlr")
        mesh.detail.box("west_pole", (foot[0] + n[0] * 0.12, foot[1] + n[1] * 0.12), (n[1], -n[0]), 0.1, 0.1, yb - 0.12, yb + 0.12, top_mat="west_pole", bottom=True)
        for (u0, w0), (u1, w1) in (((-r, -r), (r, -r)), ((r, -r), (r, r)), ((r, r), (-r, r)), ((-r, r), (-r, -r))):
            want = ((u0 + u1) * side[0] + (w0 + w1) * up2[0], (w0 + w1) * up2[1], -((u0 + u1) * side[2] + (w0 + w1) * up2[2]))
            _face_toward(mesh, "west_pole", [P(0, u0, w0), P(0, u1, w1), P(length, u1, w1), P(length, u0, w0)], want)
        s0, s1 = length - 0.25 - bw / ca, length - 0.25
        q0, q1 = P(s0, 0, -0.08), P(s1, 0, -0.08)
        quad = [q0, q1, (q1[0], q1[1] - drop, q1[2]), (q0[0], q0[1] - drop, q0[2])]
        mat = ARENA_FLAG_COLOURS[k % len(ARENA_FLAG_COLOURS)]
        _face_toward(mesh, mat, quad, (side[0], 0.0, -side[2]))
        _face_toward(mesh, mat, quad, (-side[0], 0.0, side[2]))
        k += 1


def landmark_arena(mesh, b, ctx, rng, vols):
    """Agganis Arena (CannonDesign, 2005; 925 Comm Ave). Sources describe mostly red brick and
    architectural precast panels on a steel frame, punched windows and a couple of large
    curtain-wall sections, a 6,200-7,200-seat bowl, and the Harry Agganis statue at the corner of
    Comm Ave and Harry Agganis Way. Modelled as: a cast-stone base, brick walls with precast
    banding and punched windows, a long shallow standing-seam barrel roof with rooftop plant, a
    full-height glazed entrance pavilion on the Comm Ave / Harry Agganis Way corner with a canopy
    and an AGGANIS ARENA sign band, and loading docks further up Harry Agganis Way."""
    v = vols[0]
    ring = v.rings[0]
    eave = ARENA_EAVE
    v.top = eave
    v.style = "brick"
    v.bands = (B_PHOTONICS, B_HOTEL_BASE, 4.2)
    v.top_band = B_BRICK
    v.levels = 4
    v.ground = True
    v.door = False
    v.roof = "flat"
    v.mech = False
    v.parapet = 0.6
    v.cornice = True
    v.lit_share = 0.35
    # After dark the bowl's brick wall and roof stay dark (b5 chunk 7: on a non-event night the
    # darkest large object on the corridor); only the glazed entrance pavilion glows (below).
    v.use = "none"
    rings_o = [offset_ring(r, wall_out(eave)) for r in v.rings]
    y_eave = eave + roof_up(eave)
    info, ys = build_walls(mesh, v, ctx, rings_o, -0.2, y_eave, {b.ref})
    # close up: dark frames and cast-stone sills on the narrow upper windows (frames on the first
    # upper storey, sills on the second); on the ground storey's arched windows a sill and a keystone
    recs = lmb_storeys(v, ctx, rings_o, -0.2, y_eave, {b.ref})
    lmb_windows(mesh.detail, recs, "lmb_frame_dark", "trim_stone", full=2, upper="sill", only=(B_PHOTONICS,), w=0.06, upto=3)
    for (wl, y0, y1, band, nb, k) in recs:
        if band == B_HOTEL_BASE:
            for (u0, u1, ya, yb) in lmb_rects(wl, y0, y1, band, nb):
                uc = (u0 + u1) / 2
                wl.block(mesh.detail, "trim_stone", u0 - 0.12, u1 + 0.12, ya - 0.12, ya, 0.0, 0.2, "fudlr")
                # keystone over the painted arch's crown (row 7 of the band; the registered rect starts lower)
                wl.block(mesh.detail, "trim_stone", uc - 0.16, uc + 0.16, y1 - (y1 - y0) * 9 / BAND_H, y1 - (y1 - y0) * 1 / BAND_H, 0.0, 0.14, "fudlr")
    # precast band courses between storeys
    for e in info:
        if e["party"]:
            continue
        a, bb, nrm = e["a"], e["b"], e["n"]
        a2 = (a[0] + nrm[0] * 0.18, a[1] + nrm[1] * 0.18)
        b2 = (bb[0] + nrm[0] * 0.18, bb[1] + nrm[1] * 0.18)
        for y in ys[1:-1]:
            mesh.wall("trim_stone", a2, b2, y - 0.45, y)
            mesh.face("trim_stone", [(a2[0], y, -a2[1]), (b2[0], y, -b2[1]), (bb[0], y, -bb[1]), (a[0], y, -a[1])])
    ring_o = rings_o[0]
    centre, eu, ev, hu, hv = obb(ring_o)
    # cornice
    rc = offset_ring(ring_o, 0.45)
    n = len(ring_o)
    rcap = offset_ring(ring_o, 0.53)
    for i in range(n):
        j = (i + 1) % n
        mesh.wall("trim_stone", rc[i], rc[j], y_eave - 0.7, y_eave + 0.3)
        # close up: a metal coping flashing proud of the cornice top, and a drip line under it
        mesh.detail.wall("trim_metal", rcap[i], rcap[j], y_eave + 0.22, y_eave + 0.36)
        mesh.detail.wall("trim_metal", rcap[i], rcap[j], y_eave - 0.55, y_eave - 0.47)
        mesh.face("trim_stone", [(ring_o[i][0], y_eave - 0.7, -ring_o[i][1]), (ring_o[j][0], y_eave - 0.7, -ring_o[j][1]),
                                 (rc[j][0], y_eave - 0.7, -rc[j][1]), (rc[i][0], y_eave - 0.7, -rc[i][1])])
    mesh.flat("roof_dark", [rc], y_eave + 0.3, True)
    ctx.record(ring, 0.0, y_eave + 0.3)  # the cornice, under the barrel roof
    # long shallow barrel roof over the bowl, ridge along the long axis, standing seams across it
    rise = ARENA_RISE
    inset = 3.0
    hu_r, hv_r = hu - inset, hv - inset
    K = 10
    y_r = y_eave + 0.3

    def P(u, w, y):
        return (centre[0] + eu[0] * u + ev[0] * w, y, -(centre[1] + eu[1] * u + ev[1] * w))
    ws = [-hv_r + 2 * hv_r * k / K for k in range(K + 1)]
    hs = [y_r + 0.8 + rise * math.sqrt(max(0.0, 1 - (w / hv_r) ** 2)) for w in ws]
    for k in range(K):
        mesh.face("roof_metal", [P(-hu_r, ws[k], hs[k]), P(-hu_r, ws[k + 1], hs[k + 1]),
                                 P(hu_r, ws[k + 1], hs[k + 1]), P(hu_r, ws[k], hs[k])][::-1])
    for end in (-1, 1):  # end walls of the vault
        pts = [P(end * hu_r, w, h) for w, h in zip(ws, hs)] + [P(end * hu_r, hv_r, y_r), P(end * hu_r, -hv_r, y_r)]
        cx = sum(q[0] for q in pts) / len(pts)
        cz = sum(q[2] for q in pts) / len(pts)
        for k in range(K):
            tri = [P(end * hu_r, ws[k], y_r), P(end * hu_r, ws[k], hs[k]), P(end * hu_r, ws[k + 1], hs[k + 1]), P(end * hu_r, ws[k + 1], y_r)]
            mesh.face("trim_metal", tri if end > 0 else tri[::-1])
    for side in (-1, 1):  # low curb walls along the vault's edges
        a = (centre[0] + eu[0] * -hu_r + ev[0] * side * hv_r, centre[1] + eu[1] * -hu_r + ev[1] * side * hv_r)
        bb = (centre[0] + eu[0] * hu_r + ev[0] * side * hv_r, centre[1] + eu[1] * hu_r + ev[1] * side * hv_r)
        if side < 0:
            a, bb = bb, a
        mesh.wall("trim_metal", a, bb, y_r, y_r + 0.8)
    # standing seams: thin ribs following the curve
    nseam = int(2 * hu_r / 2.4)
    for m in range(nseam + 1):
        u = -hu_r + 2 * hu_r * m / nseam
        for k in range(K):
            p0, p1 = P(u, ws[k], hs[k] + 0.06), P(u, ws[k + 1], hs[k + 1] + 0.06)
            q0, q1 = P(u + 0.09, ws[k], hs[k] + 0.06), P(u + 0.09, ws[k + 1], hs[k + 1] + 0.06)
            mesh.face("roof_light", [p0, q0, q1, p1])
    # rooftop plant on the flat margin beside the vault
    for su in (-0.75, -0.25, 0.25, 0.75):
        c = (centre[0] + eu[0] * su * hu + ev[0] * (hv - 1.6), centre[1] + eu[1] * su * hu + ev[1] * (hv - 1.6))
        mesh.box("mech", c, eu, 2.2, 1.0, y_r, y_r + 2.0, top_mat="roof_metal")
    # corner entrance pavilion where the statue stands: Comm Ave (south side) x Harry Agganis Way
    # (which runs up the arena's west side and round the back)
    south = min((eu, ev, (-eu[0], -eu[1]), (-ev[0], -ev[1])), key=lambda d: d[1])
    east = (-south[1], south[0]) if (-south[1]) > 0 else (south[1], -south[0])
    # the rounded south end faces Comm Ave: the glass pavilion stands proud of it, towards the
    # Harry Agganis Way corner
    tip = max(ring_o, key=lambda q: q[0] * south[0] + q[1] * south[1])
    pw, pd = 28.0, 12.0
    pc = (tip[0] - east[0] * 9.0 + south[0] * (4.0 - pd / 2), tip[1] - east[1] * 9.0 + south[1] * (4.0 - pd / 2))
    pav = [(pc[0] + sx * pw / 2 * east[0] + sy * pd / 2 * south[0], pc[1] + sx * pw / 2 * east[1] + sy * pd / 2 * south[1])
           for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    pav = oriented(pav)
    vb, vt = band_v(B_GLASS)
    lvb, lvt = band_v(B_LOBBY)
    ptop = y_eave + 3.0
    for i in range(4):
        a, bb = pav[i], pav[(i + 1) % 4]
        nb = float(max(1, round(dist(a, bb) / 3.0)))
        nrm = right_normal(a, bb)
        mesh.wall("glassfacade_0", a, bb, -0.2, 5.5, (0.0, nb, lvb, lvt))
        for y0, y1 in ((5.5, 10.0), (10.0, 14.5), (14.5, ptop)):
            mesh.wall("glassfacade_0", a, bb, y0, y1, (0.0, nb, vb, vt))
        if ctx.lit is not None:  # lobby and box office: one even, bright plane per side, no floor banding
            _lit_quad(ctx, a, bb, nrm, 0.12, 0.01, 0.99, 0.2, 4.9, "lit_soft", [ARENA_ENTRANCE_ON])
            _west_plate(ctx, a, bb, nrm, 0.12, 4.9, ptop - 0.5, "lit_soft", ARENA_ENTRANCE_ON)
        # close up: the curtain wall's mullions and transoms on the painted lines, door sets
        # under the canopy on the Comm Ave face (in front of the lit plates, which stop at 0.15)
        wl = LmbWall(a, bb, nrm)
        pav_recs = [(wl, -0.2, 5.5, B_LOBBY, int(nb), 0)] + [(wl, y0, y1, B_GLASS, int(nb), k + 1)
                                                              for k, (y0, y1) in enumerate(((5.5, 10.0), (10.0, 14.5), (14.5, ptop)))]
        front_face = nrm[0] * south[0] + nrm[1] * south[1] > 0.7
        clear = [(pc[0] + south[0] * pd / 2, pc[1] + south[1] * pd / 2, 4.4)] if front_face else []
        lmb_curtain(mesh.detail, pav_recs, "lmb_frame_dark", full=2, d=0.2, mw=0.06, keep_clear=clear)
        if front_face:
            warren_doors(mesh.detail, wl, wl.L / 2 - 3.9, wl.L / 2 + 3.9, 6, 2.8, o0=0.02)
    mesh.box("trim_metal", pc, east, pw / 2 + 0.6, pd / 2 + 0.6, ptop, ptop + 1.2, top_mat="roof_light")
    # canopy over the Comm Ave doors and the sign band above it
    cc = (pc[0] + south[0] * (pd / 2 + 2.0), pc[1] + south[1] * (pd / 2 + 2.0))
    mesh.box("trim_metal", cc, east, pw / 2 - 1.0, 2.0, 4.6, 5.0, top_mat="trim_metal", bottom=True)
    face_c = (pc[0] + south[0] * (pd / 2), pc[1] + south[1] * (pd / 2))
    band_c = (face_c[0] + south[0] * 0.3, face_c[1] + south[1] * 0.3)
    mesh.box("glass_dark", band_c, east, pw / 2 - 0.5, 0.25, 15.2, 18.0, top_mat="glass_dark")
    sign_text(mesh, ctx.lit, "AGGANIS ARENA",
              (band_c[0] + south[0] * 0.25, band_c[1] + south[1] * 0.25), east, south, 15.6, 2.0)
    # angled flagpoles with plain banners on the piers of the curved Comm Ave front, either side of
    # the pavilion
    _arena_flags(mesh, info, v.bands[2], lambda p: abs((p[0] - pc[0]) * east[0] + (p[1] - pc[1]) * east[1]) < pw / 2 + 1.5)
    # loading docks on Harry Agganis Way: the west wall, up towards the back, away from the corner
    east_edges = [e for e in info if e["n"][0] < -0.7 and e["L"] > 15]
    for e in east_edges[:1]:
        a, bb, L, nrm = e["a"], e["b"], e["L"], e["n"]
        eu2 = ((bb[0] - a[0]) / L, (bb[1] - a[1]) / L)
        for k in range(3):
            t = 0.62 + 0.11 * k if eu2[1] > 0 else 0.38 - 0.11 * k
            c = (a[0] + (bb[0] - a[0]) * t + nrm[0] * 0.06, a[1] + (bb[1] - a[1]) * t + nrm[1] * 0.06)
            mesh.box("glass_dark", c, eu2, 2.0, 0.05, -0.1, 4.2, top_mat="glass_dark")
            mesh.box("trim_metal", (c[0] + nrm[0] * 1.0, c[1] + nrm[1] * 1.0), eu2, 2.4, 1.0, 4.4, 4.7, top_mat="trim_metal", bottom=True)
    return max(hs) + 0.1


def landmark_modern(mesh, b, ctx, rng, vols, glass_ground=True):
    """Sert's banded concrete box: exposed concrete frame, deep-set windows, floor-edge slabs and
    precast sun-shading fins, glazed ground floor. What Mugar (landmark_mugar) and the GSU
    (landmark_gsu) fall back to if their OSM outlines ever stop matching what those expect."""
    top = 0
    for v in vols:
        v.style = "concrete"
        v.bands = (B_SERT, B_LOBBY, 3.2)
        v.fascia = True
        v.fins = (3.2, 0.75, 0.28, "concrete_fin", None, None)
        v.parapet = 1.3
        v.lit_share = 0.45
        top = max(top, build_volume(mesh, v, ctx, {b.ref}, rng))
        # close up: dark frames in the deep-set ribbon windows with their painted mullions and a
        # concrete sill (lowest two upper storeys; sills to the fourth), lobby mullions below
        recs = lmb_volume_storeys(v, ctx, {b.ref})
        lmb_windows(mesh.detail, recs, "lmb_frame_dark", "trim_concrete", full=3, upper="sill", upto=5, w=0.06)
        lmb_curtain(mesh.detail, recs, "lmb_frame_dark", full=1, d=0.16, mw=0.05, upper=False)
    return top


# ---- Mugar Memorial Library (Sert, Jackson & Gourley, 1966), 771 Commonwealth Ave ---------------
# Sources: refs/survey/facades.json row 170, b5/08b row 170, b5/10-second-pass (Mugar, 771),
# b5/OPEN-ITEMS (g)4. Massing from the OSM outline (way/130209089), in the frame of its Comm Ave
# faces (u east, w north, origin at the outline's south-west corner, as for the GSU): a main block
# (u ~1..46, w ~20..85) and a forward block (u 0..18.6, w 0..20) that comes out toward Comm Ave
# beside the GSU's east link, with the Comm Ave entry courtyard east of it.
#   Height (OPEN-ITEMS (g)4): filed B+6+P at 114 ft (34.7 m) from the Bay State Rd grade, where the
#   basement stands above grade; it reads as about six storeys and a penthouse from the Comm Ave
#   plaza (READ). OSM's 23.4 m is the facade survey's five visible storeys. The game's ground is
#   flat, so: six storeys at the survey's ~4.3 m library floor-to-floor over a 5.0 m ground storey,
#   26.5 m to the roof and a plain parapet to 27.4 m, and a set-back one-storey penthouse to 31.4 m:
#   the filed 34.7 m less an exposed basement storey of about 3.3 m on the river side (ESTIMATE).
#   Walls (facades.json, READ): grey exposed concrete (~#A8A49B, b5 10: the GSU's own gsu_concrete),
#   "deeply modelled": tall narrow window slots (1:3.5) in very deep reveals at close spacing,
#   "reading almost as a solid wall from an angle"; no cornice; a plain concrete parapet; nothing
#   on the roof seen from the street. The slots are the four lights of the B_SERT tile (0.65 m x
#   2.1 m at a 3.2 m bay, 1:3.2) between deep concrete piers (main mesh) and reveal fins, heads and
#   sills (detail tier).
#   The forward block (facades.json, READ): "an upper section projects forward over the lower
#   floors, carried on the frame", with "horizontal louvres or balcony edges", floor bands
#   "expressed at the projecting upper section only", and "largely solid concrete at ground level on
#   the Comm Ave side". So its ground storey sits back behind the frame's piers, solid on the Comm
#   Ave face, glazed on the courtyard and plaza faces (generic lobby), and deep floor-edge bands
#   run round its upper storeys.
#   Entrances (b5 10, READ): from the Comm Ave entry courtyard and from Campus Walk on the east.
#   Where on those faces is not surveyed (facades.json: "entrance_close_up": NOT SURVEYED): the
#   courtyard face gets generic glazed doors in the middle of its open part (ESTIMATE); the east
#   one is left out (OSM puts the Redstone Building against most of the east face).
#   Not modelled: the Bay State Rd basement storey (the ground is flat) and the shared courtyard's
#   own features (not surveyed).
MUGAR_TOP = 26.0           # Volume.top: roof (eave) at 26.5 m
MUGAR_LEVELS = 6           # storeys above the plaza (READ, "~6 + P")
MUGAR_PARAPET = 0.9        # plain concrete parapet, to 27.4 m (ESTIMATE height)
MUGAR_BAY = 3.2            # one B_SERT tile per structural bay
MUGAR_PIER_PX = 24         # pier width in tile pixels: the painted concrete between two tiles' glass
MUGAR_PIER_D = 0.75        # ESTIMATE: how far the frame's piers stand off the wall ("very deep")
MUGAR_REVEAL_D = 0.5       # ESTIMATE: depth of the slot reveals (fins, heads and sills)
MUGAR_UNDERCUT = 2.4       # ESTIMATE: how far the forward block's ground storey sits back
MUGAR_BAND_D = 1.0         # ESTIMATE: projection of the forward block's floor-edge bands
MUGAR_PH_SET = 3.0         # ESTIMATE: penthouse set back from the main block's faces (so it shows
                           # over the parapet from the plaza, 20 m or more away)
MUGAR_PH_DEPTH = 30.0      # ESTIMATE: penthouse depth, back from its south face
MUGAR_PH_TOP = 31.4        # top of the penthouse coping (see the height note above)
MUGAR_DOORS = 2            # door pairs per entrance (ESTIMATE, generic)


def gsu_mugar_span(ring, w):
    """(u_min, u_max) where the line at w crosses a (u, w) ring, or None."""
    xs = []
    n = len(ring)
    for i in range(n):
        (u0, w0), (u1, w1) = ring[i], ring[(i + 1) % n]
        if (w0 <= w < w1) or (w1 <= w < w0):
            xs.append(u0 + (u1 - u0) * (w - w0) / (w1 - w0))
    return (min(xs), max(xs)) if len(xs) >= 2 else None


def gsu_mugar_restore(ring, keep):
    """Put points of `keep` back on the edges of a clipped (u, w) ring that they lie on (clean_ring
    merges nearly collinear edges), so a wall can turn from open to party where a neighbour starts."""
    out = list(ring)
    for p in keep:
        n = len(out)
        for i in range(n):
            a, b = out[i], out[(i + 1) % n]
            L = dist(a, b)
            if L < 1.0 or dist(p, a) < 0.5 or dist(p, b) < 0.5:
                continue
            t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (L * L)
            off = abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / L
            if 0.0 < t < 1.0 and off < 0.25:
                out.insert(i + 1, p)
                break
    return out


def gsu_mugar_vol(v0, key, ring, base, top, levels, bands, ground=True, facing=None, parapet=MUGAR_PARAPET):
    v = Volume(key, [ring], base, top, levels, "concrete", party=True, ground=ground)
    v.tags = v0.tags
    v.use = v0.use            # "library": lit late (LIBRARIES)
    v.lit_share = 0.45
    v.bands = bands
    v.facing_bands = facing
    v.tint = "facade_0"
    v.door = False
    v.mech = False
    v.cornice = False
    v.fascia = False
    v.fins = None
    v.parapet = parapet
    v.roof_mat = "roof_dark"   # facades.json #55565A
    return v


def gsu_mugar_walls(v, hidden):
    """The drawn, open walls of a volume after build_volume: [(F, nt, convex at start, convex at
    end)], F = lma_wall frame; party walls and walls inside the building's other blocks left out."""
    out = []
    for raw, ro, fl in zip(v.rings, lma_rings_o(v), v.edges):
        n = len(raw)
        for i in range(n):
            a, b = ro[i], ro[(i + 1) % n]
            L = dist(a, b)
            if L < 0.5 or fl[i][0]:
                continue
            nrm = right_normal(raw[i], raw[(i + 1) % n])
            mid = ((a[0] + b[0]) / 2 + nrm[0] * 1.0, (a[1] + b[1]) / 2 + nrm[1] * 1.0)
            if hidden(mid):
                continue
            pa, pb = ro[i - 1], ro[(i + 2) % n]
            cross_a = (a[0] - pa[0]) * (b[1] - a[1]) - (a[1] - pa[1]) * (b[0] - a[0])
            cross_b = (b[0] - a[0]) * (pb[1] - b[1]) - (b[1] - a[1]) * (pb[0] - b[0])
            nt = max(1, round(L / MUGAR_BAY)) if L >= MUGAR_BAY * 0.55 else 0
            out.append((lma_wall(a, b, nrm), nt, cross_a > 0, cross_b > 0))
    return out


def gsu_mugar_piers(mesh, walls, y0, y1, hidden):
    """The exposed concrete frame: a deep pier on every tile edge of every open wall (main mesh),
    as wide as the painted concrete between two tiles' glass. At a convex corner the pier of the
    wall that ends there runs on across the corner, so the frame turns it solid."""
    for F, nt, cvx0, cvx1 in walls:
        L, eu, nrm, P = F
        if nt == 0:
            continue
        hw = MUGAR_PIER_PX / 2 / TEX_W * L / nt
        for m in range(nt + 1):
            s = m * L / nt
            s0, s1 = max(0.0, s - hw), min(L, s + hw)
            if m == nt and cvx1:
                s1 = L + MUGAR_PIER_D
            c = P((s0 + s1) / 2, 0.0, MUGAR_PIER_D / 2)
            if hidden((c[0], -c[2])):
                continue
            lma_bar(mesh, "gsu_concrete", F, s0, s1, y0, y1, 0.0, MUGAR_PIER_D, top=False, bottom=False)


def gsu_mugar_reveals(mesh, v, hidden):
    """Deep reveals round the slot windows of every B_SERT tile (detail tier): a fin on each of the
    tile's three painted mullions, a deep head over the painted head shadow (px rows 8-15) and a
    sill; the piers make the outer jambs. The lit plates (0.12 m out) sit inside them."""
    D = mesh.detail
    d = MUGAR_REVEAL_D
    for F, s0, tw, y0, y1, band, k in lma_tiles(v):
        if band != B_SERT:
            continue
        x = lambda px: s0 + px / TEX_W * tw
        h = lambda r: y1 - (y1 - y0) * r / BAND_H
        c = F[3](s0 + tw / 2, y0, 1.0)
        if hidden((c[0], -c[2])):
            continue
        for px in (39, 65, 91):
            lma_bar(D, "gsu_concrete", F, x(px) - 0.06, x(px) + 0.06, h(46), h(15), 0.0, d, top=False, bottom=False)
        lma_bar(D, "gsu_concrete", F, x(12), x(116), h(15), h(8), 0.0, d, top=False)
        lma_bar(D, "gsu_concrete", F, x(12), x(116), h(49), h(46), 0.0, d, bottom=False)


def landmark_mugar(mesh, b, ctx, rng, vols):
    """Mugar Memorial Library (see the note above): an exposed concrete frame of deep piers over
    tall narrow window slots in deep reveals, a forward block whose upper storeys oversail a
    recessed ground storey on the frame and carry deep floor-edge bands, six storeys and a plain
    parapet, and a set-back penthouse."""
    v0 = vols[0]
    if len(vols) != 1:
        return landmark_modern(mesh, b, ctx, rng, vols)
    raw = oriented(v0.rings[0], True)
    O, eu, en, _ = gsu_frame(raw)       # the main block's south face, west end
    q0 = [((p[0] - O[0]) * eu[0] + (p[1] - O[1]) * eu[1], (p[0] - O[0]) * en[0] + (p[1] - O[1]) * en[1]) for p in raw]
    du, dw = min(p[0] for p in q0), min(p[1] for p in q0)
    wm = -dw                             # the main block's south face, in the shifted frame

    def UW(p):
        q = (p[0] - O[0], p[1] - O[1])
        return (q[0] * eu[0] + q[1] * eu[1] - du, q[0] * en[0] + q[1] * en[1] - dw)

    def XY(u, w):
        u, w = u + du, w + dw
        return (O[0] + eu[0] * u + en[0] * w, O[1] + eu[1] * u + en[1] * w)

    exclude = {b.ref}
    ruw = [UW(p) for p in raw]
    # corners of the neighbours' outlines on this one (where the GSU's east link starts and ends),
    # put back after clipping, so the walls turn from open to party there
    keep, seen = [], set(exclude)
    xs, ys_ = [p[0] for p in raw], [p[1] for p in raw]
    for gx in range(int(math.floor(min(xs) / ctx.cell)), int(math.floor(max(xs) / ctx.cell)) + 1):
        for gy in range(int(math.floor(min(ys_) / ctx.cell)), int(math.floor(max(ys_) / ctx.cell)) + 1):
            for key, rings in ctx.grid.get((gx, gy), ()):
                if key in seen:
                    continue
                seen.add(key)
                keep += [UW(p) for p in rings[0] if min_edge_dist([raw], p) < 0.3]
    main = gsu_clip(ruw, [(0, -1, wm)])
    fwd = gsu_clip(ruw, [(0, 1, -wm)])
    if not main or not fwd or wm < 8.0:
        return landmark_modern(mesh, b, ctx, rng, vols)
    main, fwd = gsu_mugar_restore(main, keep), gsu_mugar_restore(fwd, keep)
    fe = gsu_mugar_span(fwd, wm * 0.5)
    ground = gsu_clip(fwd, [(0, -1, min(p[1] for p in fwd) + MUGAR_UNDERCUT), (1, 0, -(fe[1] - MUGAR_UNDERCUT))]) if fe else None
    if not ground:
        return landmark_modern(mesh, b, ctx, rng, vols)
    ground = gsu_mugar_restore(ground, keep)
    to_xy = lambda r: oriented([XY(u, w) for u, w in r], True)
    main_xy, fwd_xy = to_xy(main), to_xy(fwd)
    in_main = lambda p: point_in_ring(p, main_xy)
    in_fwd = lambda p: point_in_ring(p, fwd_xy)
    eave = MUGAR_TOP + ROOF_UP
    top = 0.0
    # Mugar's west walls stand against the GSU's two-storey east link, not the GSU's full height
    # (the tag's 16.2 m): blank up to the link's parapet, windows above it
    gsu_ref = "way/130209090"
    gsu_h = ctx.heights.get(gsu_ref)
    if gsu_h is not None and LANDMARKS.get(gsu_ref) == "gsu":
        ctx.heights[gsu_ref] = GSU_LINK_TOP + ROOF_UP + 0.9

    # the main block: six storeys over a glazed ground storey
    vm = gsu_mugar_vol(v0, v0.key, main_xy, 0.0, MUGAR_TOP, MUGAR_LEVELS, (B_SERT, B_LOBBY, MUGAR_BAY))
    top = max(top, build_volume(mesh, vm, ctx, exclude, rng))
    yg = storey_lines(vm, -0.2, eave)[1] + 0.3   # the forward block's upper walls start 0.3 below
    # the forward block: five storeys on the frame over a recessed ground storey (solid on the Comm
    # Ave face, glazed east and west)
    vf = gsu_mugar_vol(v0, v0.key + "#fwd", fwd_xy, yg, MUGAR_TOP, MUGAR_LEVELS - 1, (B_SERT, B_SERT, MUGAR_BAY), ground=False)
    top = max(top, build_volume(mesh, vf, ctx, exclude, rng))
    vg = gsu_mugar_vol(v0, v0.key + "#g", to_xy(ground), 0.0, yg - ROOF_UP, 1, (B_GSU_2, B_GSU_2, MUGAR_BAY),
                       ground=False, facing=(B_GSU_2, B_LOBBY), parapet=0.0)
    build_volume(mesh, vg, ctx, exclude, rng)
    # the set-back penthouse (filed "+P"; plain concrete, no plant seen from the street)
    pw0, pw1 = wm + MUGAR_PH_SET, wm + MUGAR_PH_SET + MUGAR_PH_DEPTH
    spans = [gsu_mugar_span(main, pw0 + (pw1 - pw0) * t / 8) for t in range(9)]
    vp = None
    if all(spans):
        pu0, pu1 = max(s[0] for s in spans) + MUGAR_PH_SET, min(s[1] for s in spans) - MUGAR_PH_SET
        if pu1 - pu0 > 8.0:
            ph = [(pu0, pw0), (pu1, pw0), (pu1, pw1), (pu0, pw1)]
            vp = gsu_mugar_vol(v0, v0.key + "#ph", to_xy(ph), eave, MUGAR_PH_TOP - 0.4 - ROOF_UP, 1,
                               (B_GSU_2, B_GSU_2, MUGAR_BAY), ground=False, parapet=0.4)
            vp.use = "none"
            tp = build_volume(mesh, vp, ctx, exclude, rng)
            top = max(top, tp)
            gsu_slab_ring(mesh, gsu_edges(vp.rings[0], ctx, exclude), tp - 0.3, tp, 0.15)   # coping
    if gsu_h is not None:
        ctx.heights[gsu_ref] = gsu_h

    # the frame: deep piers on every bay line of the open walls, from the ground to the parapet top
    # (under the forward block they stand free, carrying it)
    hid_m = lambda p: in_fwd(p)
    hid_f = lambda p: in_main(p)
    wm_walls = gsu_mugar_walls(vm, hid_m)
    wf_walls = gsu_mugar_walls(vf, hid_f)
    y_beam = eave + MUGAR_PARAPET - 0.35
    gsu_mugar_piers(mesh, wm_walls, -0.2, y_beam, hid_m)
    gsu_mugar_piers(mesh, wf_walls, -0.2, y_beam, hid_f)
    for v in (vm, vf):   # and the frame's top beam along the parapet, flush with the piers' faces
        ed = gsu_edges(v.rings[0], ctx, exclude)
        hid = hid_m if v is vm else hid_f
        gsu_slab_ring(mesh, ed, y_beam, eave + MUGAR_PARAPET, MUGAR_PIER_D,
                      skip=lambda e, hid=hid: hid(((e[0][0] + e[1][0]) / 2 + e[2][0], (e[0][1] + e[1][1]) / 2 + e[2][1])))
    # the forward block's floor-edge bands ("balcony edges"), the deepest at the soffit
    ef = gsu_edges(vf.rings[0], ctx, exclude)
    skip_f = lambda e: hid_f(((e[0][0] + e[1][0]) / 2 + e[2][0], (e[0][1] + e[1][1]) / 2 + e[2][1]))
    ysf = storey_lines(vf, yg - 0.3, eave)
    gsu_slab_ring(mesh, ef, ysf[0] - 0.6, ysf[0] + 0.35, MUGAR_BAND_D + 0.1, skip=skip_f)
    for y in ysf[1:-1]:
        gsu_slab_ring(mesh, ef, y - 0.12, y + 0.3, MUGAR_BAND_D, skip=skip_f)

    # close up: slot reveals on every slot storey; mullions on the glazed lobby storeys
    gsu_mugar_reveals(mesh, vm, hid_m)
    gsu_mugar_reveals(mesh, vf, hid_f)
    # the entrance from the Comm Ave entry courtyard (the main block's south face east of the
    # forward block): door sets in the middle of its open part. (The east entry from Campus Walk
    # is not placed: OSM has the Redstone Building against most of the east face, and where the
    # door is is not surveyed.)
    doors = []
    for F, nt, _, _ in wm_walls:
        L, e2, nrm, P = F
        if nrm[0] * en[0] + nrm[1] * en[1] < -0.9:           # south-facing: the courtyard
            a = P(0.0, 0.0, 0.0)
            # the open part of the face starts at the forward block's east wall
            s_open = 0.0
            for k in range(1, 200):
                c = P(L * k / 200, 0.0, 1.0)
                if not in_fwd((c[0], -c[2])):
                    s_open = L * k / 200
                    break
            doors.append((F, (s_open + L) / 2))
    keep_clear = []
    for F, sc in doors:
        L, e2, nrm, P = F
        nt = max(1, round(L / MUGAR_BAY))
        tile = L / nt
        b0 = max(0, min(nt - MUGAR_DOORS, int(round(sc / tile - MUGAR_DOORS / 2))))
        for m in range(MUGAR_DOORS):   # one pair of glass doors in each bay, between the piers
            uc = (b0 + m + 0.5) * tile
            gsu_doors(mesh, F, uc, hw=tile / 2 * (1 - MUGAR_PIER_PX / TEX_W) - 0.25, ht=3.0)
            c = P(uc, 0.0, 0.0)
            keep_clear.append((c[0], -c[2], tile / 2))
    for v in (vm, vg):
        recs = lmb_volume_storeys(v, ctx, exclude)
        lmb_curtain(mesh.detail, recs, "lmb_frame_dark", full=1, d=0.16, mw=0.05, upper=False, keep_clear=keep_clear)
    return max(top, eave + MUGAR_PARAPET)


# ---- George Sherman Union (Sert, Jackson & Gourley, 1963) -------------------------------------
# Massing from the OSM outline (way/130209090), which is orthogonal in the frame of its Comm Ave
# edge: u runs east along that edge from its west end, w runs north (into the building).
#   main block  u 0..61.3, w 0..64.1   five storeys above grade, 18.3 m to the parapet: BU's filing
#                                       is B+5 at 60 ft (READ, IMPNF; OPEN-ITEMS (g)1), which wins
#                                       over OSM's 16.2 m and the facade survey's 4-level count
#   east link   u 61.3..84.6           two storeys, stepping down to Mugar (survey: "steps down to a
#                                       lower block adjoining Mugar")
#   north wedge w 64.1..80.6           one storey toward Bay State Road and the river, its roof a
#                                       terrace (the river-facing terrace of the 2nd-floor lounges)
# The Comm Ave front (7 structural bays, survey) is stepped (survey, medium confidence): a LOWER
# west wing (bays 1-2, three storeys), the entrance zone (bays 3-5, four storeys) whose upper floors
# oversail a glazed ground floor recessed 4.5 m behind a colonnade, and a TALLER east block (bays
# 6-7, five storeys). The flanking blocks come forward to the building line at ground level;
# behind them (from w = GSU_FLANK_W) the main block runs back at five storeys. Projecting concrete
# floor bands and piers over deep-set ribbon windows; coarse exposed-aggregate concrete.
# The signature feature is a deep concrete brise-soleil: vertical fins about a metre deep with one
# diagonal slab per storey running from the foot of one fin to the head of the next, a field of
# dark triangular voids in front of the recessed glazing. Which elevation carries it and how much
# is not resolved (survey); it is placed by the GSU_BRISE_* constants below.
GSU_LINK_U, GSU_BACK_W, GSU_RECESS = 61.35, 64.1, 4.5
GSU_LINK_TOP = 2 * 3.6 + 0.7             # Volume.top of the two-storey east link (as built, (g)7)
GSU_WEST_BAYS, GSU_EAST_BAYS = 2, 2      # bays of the west wing and the east block on the front
GSU_FLANK_W = 26.0                       # depth of the stepped front blocks (m back from the front)
GSU_WEST_TOP, GSU_WEST_LEVELS = 11.1, 3  # west wing: eave 11.6, parapet to 12.4
# east block: eave 18.4, parapet to 19.3. ESTIMATE: the filed 60 ft is taken as the main body's
# parapet; the survey's "taller block to the east" (medium confidence) is kept as a 1 m step.
GSU_EAST_TOP, GSU_EAST_LEVELS = 17.9, 5
GSU_BRISE_FACE = "south"                 # elevation carrying the brise-soleil: south/north/east/west
GSU_BRISE_BLOCKS = ("entrance", "east")  # which of the front blocks (west, entrance, east, back)
GSU_BRISE_FINS_PER_BAY = 5               # fin spacing = bay / 5, about 1.7 m
GSU_BRISE_DEPTH = 1.0                    # how far the fins and slabs stand off the wall (m)
GSU_BANNERS = 5                          # crimson banners over the doors; 0 removes them
GSU_BANNER_W, GSU_BANNER_H, GSU_BANNER_PITCH = 1.3, 2.6, 2.3
GSU_LEVELS = 5              # storeys above grade (filed B+5, READ)
GSU_TOP = 17.0              # Volume.top of the main block: eave 17.5, parapet to 18.3 = 60 ft (filed)
GSU_PARAPET = 0.8
# Top of the tall ground storey (model y, metres): the back block's first storey line as
# storey_lines() draws it (a ground storey 1.25 x the mean, from y = -0.2), plus the 0.3 m the
# entrance block's walls start below their base, so the entrance zone's upper storeys and floor
# bands line up with the main block's: 4.53 m for five storeys to the 17.5 m eave.
GSU_Y_GROUND = 0.1 + min(5.0, (GSU_TOP + ROOF_UP + 0.2) / GSU_LEVELS * 1.25)
GSU_FACES = {"south": (0, -1), "north": (0, 1), "east": (1, 0), "west": (-1, 0)}  # (u, w) normals


def gsu_frame(ring):
    """(origin, eu, en) from the longest south-facing edge of the outline (the Comm Ave front)."""
    best = None
    n = len(ring)
    for i in range(n):
        a, b = ring[i], ring[(i + 1) % n]
        nrm = right_normal(a, b)
        L = dist(a, b)
        if nrm[1] < -0.9 and (best is None or L > best[0]):
            best = (L, a, b)
    _, a, b = best
    L = dist(a, b)
    eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    return a, eu, (-eu[1], eu[0]), L


def gsu_clip(ring_uw, conds):
    """Clip a (u, w) ring by half-planes given as (a, b, c): keep a*u + b*w + c <= 0."""
    r = ring_uw
    for a, b, c in conds:
        r = clip_halfplane(r, a, b, c)
        if len(r) < 3:
            return None
    r = clean_ring(r)
    return r if len(r) >= 3 and abs(signed_area(r)) > 4.0 else None


def gsu_edges(ring, ctx, exclude):
    """Outer (drawn) edges of a raw ring: [(a, b, nrm, L, party)], a/b on the WALL_OUT offset."""
    ro = offset_ring(ring, WALL_OUT)
    out = []
    n = len(ring)
    for i in range(n):
        ra, rb = ring[i], ring[(i + 1) % n]
        L = dist(ra, rb)
        if L < 0.05:
            continue
        nrm = right_normal(ra, rb)
        party = False
        for t in (0.25, 0.5, 0.75):
            p = (ra[0] + (rb[0] - ra[0]) * t + nrm[0] * 1.2, ra[1] + (rb[1] - ra[1]) * t + nrm[1] * 1.2)
            if ctx.footprint_at(p, exclude):
                party = True
        out.append((ro[i], ro[(i + 1) % n], nrm, dist(ro[i], ro[(i + 1) % n]), party))
    return out


def gsu_slab_ring(mesh, edges, y0, y1, d, skip=None):
    """A projecting concrete band round a whole ring, corners mitred so it wraps without gaps."""
    pts = [e[0] for e in edges]
    outer = offset_ring(pts, d)
    n = len(edges)
    for i in range(n):
        a, b, nrm, L, party = edges[i]
        if party or L < 0.3 or (skip and skip(edges[i])):
            continue
        a2, b2 = outer[i], outer[(i + 1) % n]
        vb, vt = band_v(B_GSU_2)
        mesh.wall("facade_0", a2, b2, y0, y1, (0.0, max(1.0, round(dist(a2, b2) / 2.8)), vb, vt))
        _face_toward(mesh, "gsu_concrete", [(a2[0], y1, -a2[1]), (b2[0], y1, -b2[1]), (b[0], y1, -b[1]), (a[0], y1, -a[1])], (0, 1, 0))
        _face_toward(mesh, "gsu_reveal", [(a[0], y0, -a[1]), (b[0], y0, -b[1]), (b2[0], y0, -b2[1]), (a2[0], y0, -a2[1])], (0, -1, 0))


def gsu_piers(mesh, edges, y0, y1, bay, depth=0.5, width=0.75, ends=True, skip=None):
    """Expressed concrete piers standing proud of the wall, one per structural bay."""
    for a, b, nrm, L, party in edges:
        if party or L < 4.0 or (skip and skip((a, b, nrm, L, party))):
            continue
        eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        k = max(1, int(round(L / bay)))
        for m in range(0 if ends else 1, k + 1 if ends else k):
            t = m / k
            t = min(max(t, width / 2 / L), 1 - width / 2 / L)
            c = (a[0] + (b[0] - a[0]) * t + nrm[0] * depth / 2, a[1] + (b[1] - a[1]) * t + nrm[1] * depth / 2)
            mesh.box("gsu_concrete", c, eu, width / 2, depth / 2, y0, y1, top_mat="gsu_concrete")


def gsu_brise(mesh, a, b, nrm, L, ys, depth, nfins):
    """Deep brise-soleil on wall a->b over the storeys ys (storey lines, bottom to top): vertical
    fins, a horizontal plate at each storey line, and in every cell a diagonal slab from the foot
    of one fin to the head of the next, leaving dark triangular voids."""
    e2 = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    hw, th = 0.15, 0.32
    gn = (nrm[0], 0.0, -nrm[1])

    def at(s, d, y):
        return (a[0] + e2[0] * s + nrm[0] * d, y, -(a[1] + e2[1] * s + nrm[1] * d))
    k = max(1, nfins)
    ss = [min(max(L * i / k, hw), L - hw) for i in range(k + 1)]
    for s_ in ss:
        c = (a[0] + e2[0] * s_ + nrm[0] * depth / 2, a[1] + e2[1] * s_ + nrm[1] * depth / 2)
        mesh.box("gsu_concrete", c, e2, hw, depth / 2, ys[0], ys[-1], top_mat="gsu_concrete")
    for y in ys[1:-1]:
        _face_toward(mesh, "gsu_concrete", [at(0, 0, y + 0.1), at(L, 0, y + 0.1), at(L, depth, y + 0.1), at(0, depth, y + 0.1)], (0, 1, 0))
        _face_toward(mesh, "gsu_reveal", [at(0, 0, y - 0.1), at(L, 0, y - 0.1), at(L, depth, y - 0.1), at(0, depth, y - 0.1)], (0, -1, 0))
        _face_toward(mesh, "gsu_concrete", [at(0, depth, y - 0.1), at(L, depth, y - 0.1), at(L, depth, y + 0.1), at(0, depth, y + 0.1)], gn)
    for ya, yb in zip(ys, ys[1:]):
        ya2, yb2 = ya + (0.1 if ya > ys[0] else 0.0), yb - (0.1 if yb < ys[-1] else 0.0)
        for s0, s1 in zip(ss, ss[1:]):
            s0, s1 = s0 + hw, s1 - hw
            ds, dy = s1 - s0, yb2 - ya2
            up = (-dy * e2[0], ds, dy * e2[1])
            dn = (-up[0], -up[1], -up[2])
            for d0, d1 in ((0.0, depth),):
                _face_toward(mesh, "gsu_concrete", [at(s0, d0, ya2 + th), at(s1, d0, yb2), at(s1, d1, yb2), at(s0, d1, ya2 + th)], up)
                _face_toward(mesh, "gsu_reveal", [at(s0, d0, ya2), at(s1, d0, yb2 - th), at(s1, d1, yb2 - th), at(s0, d1, ya2)], dn)
                _face_toward(mesh, "gsu_concrete", [at(s0, d1, ya2), at(s1, d1, yb2 - th), at(s1, d1, yb2), at(s0, d1, ya2 + th)], gn)


def gsu_ladder(mesh, p, eu, nrm, y0, y1):
    """A caged access ladder on a wall at plan point p (outward normal nrm): two stiles, rungs
    implied, and hoops of a safety cage every 0.9 m."""
    for sx in (-0.25, 0.25):
        c = (p[0] + eu[0] * sx + nrm[0] * 0.2, p[1] + eu[1] * sx + nrm[1] * 0.2)
        mesh.box("trim_metal", c, eu, 0.03, 0.03, y0, y1 + 1.0, top_mat="trim_metal")
    y = y0 + 2.4
    while y < y1 + 0.8:
        for sx in (-0.4, 0.4):
            c = (p[0] + eu[0] * sx + nrm[0] * 0.55, p[1] + eu[1] * sx + nrm[1] * 0.55)
            mesh.box("trim_metal", c, eu, 0.025, 0.35, y, y + 0.05)
        c = (p[0] + nrm[0] * 0.9, p[1] + nrm[1] * 0.9)
        mesh.box("trim_metal", c, eu, 0.42, 0.025, y, y + 0.05)
        y += 0.9
    for sx in (-0.4, 0.4):  # cage straps
        c = (p[0] + eu[0] * sx + nrm[0] * 0.9, p[1] + eu[1] * sx + nrm[1] * 0.9)
        mesh.box("trim_metal", c, eu, 0.025, 0.025, y0 + 2.4, y - 0.85)


def gsu_scoop(mesh, P, D, u0, u1, w0, w1, y0, rise):
    """A Sert light scoop: a monitor whose roof rises toward the south, glazed on its north face.
    P(u, w, y) -> glTF point; D(du, dw, dy) -> glTF direction."""
    lo, hi = y0 + 0.7, y0 + rise
    _face_toward(mesh, "gsu_concrete", [P(u0, w1, y0), P(u0, w0, y0), P(u0, w0, hi), P(u0, w1, lo)], D(-1, 0, 0))
    _face_toward(mesh, "gsu_concrete", [P(u1, w0, y0), P(u1, w1, y0), P(u1, w1, lo), P(u1, w0, hi)], D(1, 0, 0))
    _face_toward(mesh, "gsu_concrete", [P(u0, w0, y0), P(u1, w0, y0), P(u1, w0, hi), P(u0, w0, hi)], D(0, -1, 0))
    _face_toward(mesh, "gsu_concrete", [P(u0 - 0.2, w0 - 0.2, hi + 0.2), P(u1 + 0.2, w0 - 0.2, hi + 0.2),
                                        P(u1 + 0.2, w1 + 0.5, lo - 0.05), P(u0 - 0.2, w1 + 0.5, lo - 0.05)], D(0, 0.3, 1))
    _face_toward(mesh, "glass_dark", [P(u1, w1, y0), P(u0, w1, y0), P(u0, w1, lo), P(u1, w1, lo)], D(0, 1, 0))


def lma_rings_o(v):
    """The drawn (offset) rings of a volume after build_volume, as build_volume makes them."""
    return [offset_ring_var(r, [-SHARED_INSET if f[2] else wall_out(v.top) for f in fl])
            for r, fl in zip(v.rings, v.edges)]


def lma_tiles(v, y0=None):
    """Yield (frame, s0, tile width, storey y0, y1, band, storey index) for every textured tile
    build_walls drew on a volume's non-party walls (same bands, same tiling)."""
    upper, ground, bay, _, _, _ = facade_mats(v)
    yb = (v.base - 0.3 if v.base > 0.5 else -0.2) if y0 is None else y0
    ys = storey_lines(v, yb, v.top + roof_up(v.top))
    for raw, ro, fl in zip(v.rings, lma_rings_o(v), v.edges):
        n = len(raw)
        for i in range(n):
            a, b = ro[i], ro[(i + 1) % n]
            L = dist(a, b)
            if L < 0.05 or fl[i][0] or L < bay * 0.55:
                continue
            nrm = right_normal(raw[i], raw[(i + 1) % n])
            up = upper
            if v.facing_bands:
                up = v.facing_bands[0] if abs(nrm[1]) >= abs(nrm[0]) else v.facing_bands[1]
            F = lma_wall(a, b, nrm)
            nt = max(1, round(L / bay))
            for k in range(len(ys) - 1):
                band = ground if (k == 0 and v.ground) else up
                for m in range(nt):
                    yield F, m * L / nt, L / nt, ys[k], ys[k + 1], band, k


def gsu_glazing(mesh, v):
    """Close-up glazing on a GSU block (detail tier), lined up with its painted bands: on the
    ribbon windows (B_GSU_1) a slim concrete mullion at each module edge, the dark centre
    mullion, head and sill frames; on the recessed ground glazing (B_GSU_3) the mullions, the
    transom and the bottom rail; on the west wing's brick panels (B_GSU_4) a dark window frame
    with a mullion and a concrete sill. Mullions stand 0.16-0.3 m proud, round the lit quads."""
    D = mesh.detail
    for F, s0, tw, y0, y1, band, k in lma_tiles(v):
        x = lambda px: s0 + px / 128 * tw
        h = lambda r: y1 - (y1 - y0) * r / 64.0
        if band == B_GSU_1:
            if s0 > 0.05:
                lma_bar(D, "gsu_concrete", F, s0 - 0.09, s0 + 0.09, h(49), h(6), 0.0, 0.3)
            lma_bar(D, "gsu_frame", F, x(62), x(66), h(47), h(10), 0.0, 0.17, top=False, bottom=False)
            lma_bar(D, "gsu_frame", F, x(4), x(124), h(10), h(6), 0.0, 0.17, ends=False)
            lma_bar(D, "gsu_frame", F, x(4), x(124), h(49), h(47), 0.0, 0.2, ends=False)
        elif band == B_GSU_3:
            for px in (1.5, 43, 85):
                if s0 + px / 128 * tw > 0.1:
                    lma_bar(D, "gsu_frame", F, x(px) - 0.045, x(px) + 0.045, max(h(61), 0.0), h(8), 0.0, 0.17,
                            top=False, bottom=False)
            lma_bar(D, "gsu_frame", F, x(0), x(128), h(21), h(19), 0.0, 0.17, ends=False)
            lma_bar(D, "gsu_frame", F, x(0), x(128), max(h(64), 0.0), max(h(61), 0.12), 0.0, 0.17, ends=False)
        elif band == B_GSU_4:
            lma_window(D, F, x(41), x(87), h(45), h(15), frame="gsu_frame", mull="gsu_frame", w=3 / 128 * tw,
                       d=0.17, sill=0.0, cols=(x(64),))
            lma_bar(D, "gsu_concrete", F, x(36), x(92), h(51), h(45), 0.0, 0.26)


def gsu_doors(mesh, F, u, hw=1.15, ht=3.0):
    """One GSU door set on the recessed glass wall (detail tier): a dark frame, two glass leaves
    with stiles and rails, and push bars."""
    D = mesh.detail
    lma_bar(D, "gsu_frame", F, u - hw, u - hw + 0.1, 0.0, ht, 0.0, 0.22, bottom=False)
    lma_bar(D, "gsu_frame", F, u + hw - 0.1, u + hw, 0.0, ht, 0.0, 0.22, bottom=False)
    lma_bar(D, "gsu_frame", F, u - hw, u + hw, ht - 0.12, ht, 0.0, 0.22)
    lma_bar(D, "glass_dark", F, u - hw + 0.1, u + hw - 0.1, 0.0, ht - 0.12, 0.0, 0.08, ends=False, top=False)
    for s0, s1 in ((u - hw + 0.1, u - hw + 0.18), (u - 0.05, u + 0.05), (u + hw - 0.18, u + hw - 0.1)):
        lma_bar(D, "gsu_frame", F, s0, s1, 0.0, ht - 0.12, 0.08, 0.13, top=False, bottom=False)
    lma_bar(D, "gsu_frame", F, u - hw + 0.1, u + hw - 0.1, 0.0, 0.22, 0.08, 0.13, ends=False)
    lma_bar(D, "gsu_frame", F, u - hw + 0.1, u + hw - 0.1, ht - 0.22, ht - 0.12, 0.08, 0.13, ends=False, top=False)
    for sg in (-1, 1):
        lma_bar(D, "lma_metal", F, min(u + sg * 0.12, u + sg * (hw - 0.22)), max(u + sg * 0.12, u + sg * (hw - 0.22)),
                1.0, 1.05, 0.16, 0.2)


def landmark_gsu(mesh, b, ctx, rng, vols):
    """George Sherman Union (Josep Lluis Sert, 1963), 775 Commonwealth Ave: pale grey concrete frame
    of heavy faceted precast floor bands and expressed piers over deep-set ribbon windows; the upper
    storeys oversail a recessed, glazed ground floor behind a colonnade on the Comm Ave plaza; a
    lower link steps down to Mugar; a one-storey terrace wing on the river side; light scoops,
    a clerestory over the ballroom and plant on the roof. Stepped front and deep brise-soleil per
    the batch 2 survey (refs/survey/landmark-corrections.md)."""
    v0 = vols[0]
    raw = oriented(v0.rings[0], True)
    O, eu, en, front_len = gsu_frame(raw)

    def UW(p):
        q = (p[0] - O[0], p[1] - O[1])
        return (q[0] * eu[0] + q[1] * eu[1], q[0] * en[0] + q[1] * en[1])

    def XY(u, w):
        return (O[0] + eu[0] * u + en[0] * w, O[1] + eu[1] * u + en[1] * w)

    def P(u, w, y):
        x, z = XY(u, w)
        return (x, y, -z)

    def D(du, dw, dy):
        return (eu[0] * du + en[0] * dw, dy, -(eu[1] * du + en[1] * dw))

    ruw = [UW(p) for p in raw]
    bay = front_len / 7.0          # seven structural bays across the plaza front (survey)
    module = bay / 3.0             # window modules per bay
    uw_, ue_ = GSU_WEST_BAYS * bay, front_len - GSU_EAST_BAYS * bay
    main = gsu_clip(ruw, [(1, 0, -GSU_LINK_U), (0, 1, -GSU_BACK_W)])
    link = gsu_clip(ruw, [(-1, 0, GSU_LINK_U)])
    wedge = gsu_clip(ruw, [(0, -1, GSU_BACK_W), (1, 0, -GSU_LINK_U)])
    blocks = {}
    if main:
        blocks = {"west": gsu_clip(main, [(1, 0, -uw_), (0, 1, -GSU_FLANK_W)]),
                  "entrance": gsu_clip(main, [(-1, 0, uw_), (1, 0, -ue_), (0, 1, -GSU_FLANK_W)]),
                  "east": gsu_clip(main, [(-1, 0, ue_), (0, 1, -GSU_FLANK_W)]),
                  "back": gsu_clip(main, [(0, -1, GSU_FLANK_W)])}
    ground = gsu_clip(blocks["entrance"], [(0, -1, GSU_RECESS)]) if blocks.get("entrance") else None
    if not (main and ground and all(blocks.values())) or len(vols) != 1 or front_len < 40:
        return landmark_modern(mesh, b, ctx, rng, vols)
    to_xy = lambda r: oriented([XY(u, w) for u, w in r], True)
    exclude = {b.ref}
    yg = GSU_Y_GROUND
    eave = GSU_TOP + ROOF_UP
    top_all = eave + GSU_PARAPET

    def vol(key, ring, base, top, levels, bands, ground_flag=True, facing=None):
        v = Volume(key, [ring], base, top, levels, "concrete", party=True, ground=ground_flag)
        v.tags = v0.tags
        v.use = "venue"
        v.lit_share = 0.45
        v.bands = bands
        v.facing_bands = facing
        v.tint = "facade_0"
        v.door = False
        v.mech = False
        v.cornice = False
        v.fascia = False
        v.fins = None
        v.parapet = GSU_PARAPET
        v.roof_mat = "roof_dark"
        return v

    fn = GSU_FACES[GSU_BRISE_FACE]

    def facing(e, f):
        return e[2][0] * (eu[0] * f[0] + en[0] * f[1]) + e[2][1] * (eu[1] * f[0] + en[1] * f[1]) > 0.95

    def on_front(e):
        m = ((e[0][0] + e[1][0]) / 2, (e[0][1] + e[1][1]) / 2)
        return facing(e, (0, -1)) and UW(m)[1] < 1.0

    def dress(v, name, y_from, front_fascia=False):
        """Bands, piers and (where placed) the brise-soleil on one block, from y_from up."""
        y_e = v.top + ROOF_UP
        ys_ = [y for y in storey_lines(v, v.base - 0.3 if v.base > 0.5 else -0.2, y_e) if y > y_from + 0.5]
        edges = gsu_edges(v.rings[0], ctx, exclude)
        brise = (lambda e: facing(e, fn) and e[3] > 6.0) if name in GSU_BRISE_BLOCKS else (lambda e: False)
        if front_fascia:  # the deep plain fascia over the colonnade
            gsu_slab_ring(mesh, edges, yg - 0.75, yg + 0.95, 0.65, skip=lambda e: not on_front(e))
            gsu_slab_ring(mesh, edges, yg - 0.35, yg + 0.55, 0.55, skip=on_front)
        for y in ys_[:-1]:
            gsu_slab_ring(mesh, edges, y - 0.1, y + 0.8, 0.55, skip=lambda e: brise(e) or (front_fascia and abs(y - yg) < 1.0))
        gsu_slab_ring(mesh, edges, y_e - 0.1, y_e + v.parapet, 0.6)
        gsu_piers(mesh, edges, max(-0.2, y_from), y_e + v.parapet, bay, depth=0.45, width=0.8,
                  skip=lambda e: brise(e) or (front_fascia and on_front(e)))
        if front_fascia:
            gsu_piers(mesh, edges, yg - 0.3, y_e + v.parapet, bay, depth=0.45, width=0.8, skip=lambda e: not on_front(e) or brise(e))
        for e in edges:
            if not e[4] and brise(e):
                lo = yg + 0.95 if front_fascia else ys_[0] + 0.8
                yb = [lo] + [y for y in ys_ if y > lo + 1.5 and y < y_e - 1.0] + [y_e - 0.1]
                gsu_brise(mesh, e[0], e[1], e[2], e[3], yb, GSU_BRISE_DEPTH,
                          max(1, int(round(e[3] / bay * GSU_BRISE_FINS_PER_BAY))))

    top = 0.0
    # the stepped front: lower west wing, taller east block (both come forward to the building
    # line at ground level), and the main block running back behind them
    vwest = vol(v0.key + "#west", to_xy(blocks["west"]), 0.0, GSU_WEST_TOP, GSU_WEST_LEVELS, (B_GSU_4, B_GSU_4, module / 1.5))
    veast = vol(v0.key + "#east", to_xy(blocks["east"]), 0.0, GSU_EAST_TOP, GSU_EAST_LEVELS, (B_GSU_1, B_GSU_1, module), facing=(B_GSU_1, B_GSU_1))
    veast.parapet = 0.9
    vback = vol(v0.key, to_xy(blocks["back"]), 0.0, GSU_TOP, GSU_LEVELS, (B_GSU_1, B_GSU_1, module), facing=(B_GSU_1, B_GSU_1))
    for v, name in ((vwest, "west"), (veast, "east"), (vback, "back")):
        top = max(top, build_volume(mesh, v, ctx, exclude, rng))
        if name != "west":
            dress(v, name, -0.2)
    # the west wing is the third wall type (survey): an exposed concrete frame of columns and floor
    # beams, flush with each other, with brick infill panels set back behind them, one punched
    # window per panel (the B_GSU_4 tiles line up with the columns: same spacing on every edge)
    we_ = gsu_edges(vwest.rings[0], ctx, exclude)
    y_ew = vwest.top + ROOF_UP
    for y in storey_lines(vwest, -0.2, y_ew)[1:-1]:
        gsu_slab_ring(mesh, we_, y - 0.35, y + 0.35, 0.45)
    gsu_slab_ring(mesh, we_, y_ew - 0.35, y_ew + vwest.parapet, 0.5)
    gsu_piers(mesh, we_, -0.2, y_ew + vwest.parapet, module / 1.5, depth=0.45, width=0.55)
    # the entrance zone: glazed ground storey recessed behind the colonnade, three storeys over it
    vg = vol(v0.key + "#g", to_xy(ground), 0.0, yg - ROOF_UP, 1, (B_GSU_3, B_GSU_3, module), facing=(B_GSU_3, B_GSU_1))
    vg.ground = False  # one storey: facing_bands pick glass N/S, concrete E/W
    vg.parapet = 0.0
    top = max(top, build_volume(mesh, vg, ctx, exclude, rng))
    vu = vol(v0.key + "#entrance", to_xy(blocks["entrance"]), yg, GSU_TOP, GSU_LEVELS - 1, (B_GSU_1, B_GSU_1, module), ground_flag=False, facing=(B_GSU_1, B_GSU_1))
    top = max(top, build_volume(mesh, vu, ctx, exclude, rng))
    dress(vu, "entrance", yg - 0.3, front_fascia=True)
    # the east link to Mugar, two storeys
    if link:
        vl = vol(v0.key + "#link", to_xy(link), 0.0, GSU_LINK_TOP, 2, (B_GSU_1, B_GSU_3, module), facing=(B_GSU_1, B_GSU_1))
        vl.parapet = 0.9
        top = max(top, build_volume(mesh, vl, ctx, exclude, rng))
        le = gsu_edges(vl.rings[0], ctx, exclude)
        yl = storey_lines(vl, -0.2, vl.top + ROOF_UP)[1]  # its own storey line (4.8 m, as built)
        gsu_slab_ring(mesh, le, yl - 0.45, yl + 0.5, 0.5)
        gsu_slab_ring(mesh, le, vl.top + ROOF_UP, vl.top + ROOF_UP + vl.parapet, 0.5)
        gsu_piers(mesh, le, -0.2, vl.top + ROOF_UP + vl.parapet, bay, depth=0.45)
    # the river-side wing: one glazed storey, its roof a terrace off the second floor
    if wedge:
        vw = vol(v0.key + "#w", to_xy(wedge), 0.0, yg - ROOF_UP, 1, (B_GSU_3, B_GSU_3, module))
        vw.parapet = 1.0  # a solid concrete balustrade round the terrace
        vw.roof_mat = "gsu_paving"
        top = max(top, build_volume(mesh, vw, ctx, exclude, rng))
        we = gsu_edges(vw.rings[0], ctx, exclude)
        gsu_slab_ring(mesh, we, yg - 0.5, yg + 1.0, 0.45)
        gsu_piers(mesh, we, -0.2, yg - 0.5, bay, depth=0.4)

    # the colonnade: square columns under the entrance zone's front, between the flanking blocks
    for a, bb, nrm, L, party in gsu_edges(vu.rings[0], ctx, exclude):
        if not on_front((a, bb, nrm, L, party)):
            continue
        e2 = ((bb[0] - a[0]) / L, (bb[1] - a[1]) / L)
        k = max(1, int(round(L / bay)))
        for m in range(1, k):
            t = m / k
            c = (a[0] + (bb[0] - a[0]) * t - nrm[0] * 0.1, a[1] + (bb[1] - a[1]) * t - nrm[1] * 0.1)
            col = oriented([(c[0] + sx * 0.4 * e2[0] + sy * 0.55 * nrm[0], c[1] + sx * 0.4 * e2[1] + sy * 0.55 * nrm[1])
                            for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))], True)
            mesh.prism("gsu_concrete", col, -0.2, yg - 0.3)
            ctx.record(col, 0.0, yg - 0.3)
            # a downstand beam across the soffit from each column back to the glass wall
            dn = (-nrm[0], -nrm[1])
            ln = GSU_RECESS + 0.2
            mesh.detail.box("gsu_concrete", (c[0] + dn[0] * (ln / 2 - 0.4), c[1] + dn[1] * (ln / 2 - 0.4)), dn, ln / 2, 0.22,
                            yg - 0.68, yg - 0.3, bottom=True)
    # entrance: three pairs of glass doors in dark frames in the middle of the recessed wall, level
    # with the plaza
    wd = GSU_RECESS - WALL_OUT - 0.08
    uc = (uw_ + ue_) / 2
    Fd = lma_wall(XY(0.0, wd + 0.08), XY(1.0, wd + 0.08), (-en[0], -en[1]))
    for du in (-2.6, 0.0, 2.6):
        gsu_doors(mesh, Fd, uc + du)
    mesh.box("gsu_frame", XY(uc, wd - 0.05), eu, 4.0, 0.15, 3.0, 3.3, top_mat="gsu_frame")
    # close-up glazing on every block
    for v in (vwest, veast, vback, vg, vu) + ((vl,) if link else ()) + ((vw,) if wedge else ()):
        gsu_glazing(mesh, v)
    # plain crimson banners hung flat on the fascia over the doors, facing the plaza (no text)
    for k in range(GSU_BANNERS):
        ub = uc + (k - (GSU_BANNERS - 1) / 2) * GSU_BANNER_PITCH
        mesh.box("gsu_crimson", XY(ub, -WALL_OUT - 0.65 - 0.06), eu, GSU_BANNER_W / 2, 0.03,
                 yg + 0.85 - GSU_BANNER_H, yg + 0.85, top_mat="gsu_crimson", bottom=True)

    # plant seen from Comm Ave (survey): grey boxes on the west wing roof, and a caged ladder from
    # the west wing roof up the entrance block
    yw = GSU_WEST_TOP + ROOF_UP
    mesh.box("mech", XY(6.5, 5.0), eu, 3.0, 1.8, yw, yw + 2.8, top_mat="roof_metal")
    mesh.box("mech", XY(12.5, 9.0), eu, 1.8, 1.6, yw, yw + 2.0, top_mat="roof_metal")
    mesh.box("mech", XY(5.0, 15.0), eu, 2.4, 1.8, yw, yw + 2.4, top_mat="roof_metal")
    mesh.box("mech", XY(12.0, 20.0), eu, 2.0, 1.6, yw, yw + 1.8, top_mat="roof_metal")
    gsu_ladder(mesh, XY(uw_ - WALL_OUT, 14.0), en, (-eu[0], -eu[1]), yw, top_all)

    # ---- roof: ballroom clerestory, light scoops and plant, all well back from the front ------
    yr = eave
    cl = [XY(16.0, 30.0), XY(44.0, 30.0), XY(44.0, 56.0), XY(16.0, 56.0)]
    vc = vol(v0.key + "#c", oriented(cl, True), yr, yr + 2.6 - ROOF_UP, 1, (B_GSU_1, B_GSU_1, module), ground_flag=False)
    vc.parapet = 0.5
    vc.party = False
    vc.roof_mat = "roof_dark"
    top = max(top, build_volume(mesh, vc, ctx, exclude, rng))
    yc = yr + 2.6
    for k in range(4):
        u0 = 17.5 + k * 6.6
        gsu_scoop(mesh, P, D, u0, u0 + 5.0, 38.0, 46.0, yc, 2.4)
    for k in range(3):
        u0 = 3.0 + k * 6.0
        gsu_scoop(mesh, P, D, u0, u0 + 4.4, 44.0, 50.0, yr, 2.4)
    mesh.box("mech", XY(52.5, 50.0), eu, 4.5, 4.0, yr, yr + 2.6, top_mat="roof_metal")
    mesh.box("trim_metal", XY(51.0, 50.0), eu, 2.2, 1.8, yr + 2.6, yr + 3.4, top_mat="glass_dark")
    mesh.box("mech", XY(8.0, 30.0), eu, 3.0, 2.5, yr, yr + 1.8, top_mat="roof_metal")
    return max(top, top_all, yc + 2.4 + 0.2)


LAWTOWER_DETAIL_TO = 15.0   # m: window frames on the storeys a walking player sees close up


def lawtower_detail(mesh, v, ctx):
    """The tower's base and lower storeys up close, after build_volume (survey: exposed concrete,
    precast fins, red / green ventilation panels; nothing published on the base, so its glazed
    lobby keeps the generic treatment). Main mesh: a projecting concrete band over the lobby.
    Detail tier: on the lobby glass (B_LOBBY) its mullions and transom; on the tower storeys up
    to LAWTOWER_DETAIL_TO a dark frame and mullion round each painted window (px 14-66, rows
    16-46), a concrete sill, and a concrete surround on each coloured panel (px 80-104); on the
    generic entrance build_volume placed, stiles, rails and push bars on its glass leaf."""
    D = mesh.detail
    yb = -0.2
    ys = storey_lines(v, yb, v.top + roof_up(v.top))
    for F, s0, tw, y0, y1, band, k in lma_tiles(v):
        x = lambda px: s0 + px / 128 * tw
        h = lambda r: y1 - (y1 - y0) * r / 64.0
        if band == B_LOBBY:
            for px in (1.5, 43.5, 86.5):
                if s0 + px / 128 * tw > 0.1:
                    lma_bar(D, "lma_metal", F, x(px) - 0.04, x(px) + 0.04, 0.0, h(6), 0.0, 0.17, top=False, bottom=False)
            lma_bar(D, "lma_metal", F, x(0), x(128), h(32), h(30), 0.0, 0.17, ends=False)
            lma_bar(D, "lma_metal", F, x(0), x(128), 0.0, 0.12, 0.0, 0.17, ends=False)
        elif band in (B_SERT_TOWER, B_SERT_TOWER_G) and y0 < LAWTOWER_DETAIL_TO:
            lma_window(D, F, x(14), x(66), h(46), h(16), frame="lma_metal", mull="lma_metal", w=4 / 128 * tw, d=0.17,
                       sill=0.0, cols=(x(40),))
            lma_bar(D, "trim_concrete", F, x(8), x(72), h(54), h(50), 0.0, 0.24)
            lma_bar(D, "trim_concrete", F, x(78), x(80), h(50), h(12), 0.0, 0.14, top=False, bottom=False)
            lma_bar(D, "trim_concrete", F, x(104), x(106), h(50), h(12), 0.0, 0.14, top=False, bottom=False)
            lma_bar(D, "trim_concrete", F, x(78), x(106), h(12), h(10), 0.0, 0.14, ends=False)
    if v.ground and len(ys) > 2:
        # the concrete band over the glazed lobby, wrapping every exposed wall
        for raw, ro, fl in zip(v.rings, lma_rings_o(v), v.edges):
            n = len(raw)
            out = offset_ring_var(ro, [0.0 if f[0] else 0.4 for f in fl])
            for i in range(n):
                j = (i + 1) % n
                if fl[i][0] or dist(ro[i], ro[j]) < 0.05:
                    continue
                mesh.wall("trim_concrete", out[i], out[j], ys[1] - 0.25, ys[1] + 0.35)
                _face_toward(mesh, "trim_concrete", [(ro[i][0], ys[1] + 0.35, -ro[i][1]), (ro[j][0], ys[1] + 0.35, -ro[j][1]),
                                                     (out[j][0], ys[1] + 0.35, -out[j][1]), (out[i][0], ys[1] + 0.35, -out[i][1])], (0, 1, 0))
                _face_toward(mesh, "trim_concrete", [(ro[i][0], ys[1] - 0.25, -ro[i][1]), (ro[j][0], ys[1] - 0.25, -ro[j][1]),
                                                     (out[j][0], ys[1] - 0.25, -out[j][1]), (out[i][0], ys[1] - 0.25, -out[i][1])], (0, -1, 0))
    if v.door and v.ground:
        # stiles, rails and push bars on the glass leaf of the entrance build_volume placed
        # (add_door: "big", centred on the first street edge, leaf face 0.24 m out)
        info = []
        for ri, (raw, ro, fl) in enumerate(zip(v.rings, lma_rings_o(v), v.edges)):
            n = len(raw)
            for i in range(n):
                a, bb = ro[i], ro[(i + 1) % n]
                if dist(a, bb) < 0.05:
                    continue
                info.append({"a": a, "b": bb, "L": dist(a, bb), "n": right_normal(raw[i], raw[(i + 1) % n]),
                             "mid": ((raw[i][0] + raw[(i + 1) % n][0]) / 2, (raw[i][1] + raw[(i + 1) % n][1]) / 2),
                             "party": fl[i][0], "outer": ri == 0})
        fronts = street_edges(v, info, ctx, v.tags)
        if fronts:
            e = fronts[0]
            F = lma_wall(e["a"], e["b"], e["n"])
            c, w, hgt, d = e["L"] / 2, min(1.8, e["L"] * 0.3), 3.4, 0.24
            for s0_, s1_ in ((c - w, c - w + 0.1), (c - 0.05, c + 0.05), (c + w - 0.1, c + w)):
                lma_bar(D, "lma_metal", F, s0_, s1_, 0.0, hgt, d, d + 0.05, top=False, bottom=False)
            for y_ in (0.0, hgt - 0.12, 2.5):
                lma_bar(D, "lma_metal", F, c - w, c + w, y_, y_ + 0.12, d, d + 0.05, ends=False)
            for sg in (-1, 1):
                lma_bar(D, "trim_metal", F, min(c + sg * 0.15, c + sg * (w - 0.25)), max(c + sg * 0.15, c + sg * (w - 0.25)),
                        1.0, 1.06, d + 0.05, d + 0.1)


def landmark_lawtower(mesh, b, ctx, rng, vols):
    """Sert's Law Tower (1964): exposed concrete with precast fins, red ventilation panels on the
    north and south faces and green ones on the east and west, and a stepped rooftop crown."""
    top = 0
    for v in vols:
        v.style = "concrete"
        v.facing_bands = (B_SERT_TOWER, B_SERT_TOWER_G)
        v.bands = (B_SERT, B_LOBBY, 2.8)
        v.fins = (2.8, 0.6, 0.24, "concrete_fin", None, None)
        v.parapet = 1.4
        v.mech = False
        t = build_volume(mesh, v, ctx, {b.ref}, rng)
        lawtower_detail(mesh, v, ctx)
        centre, eu, ev, hu, hv = obb(v.rings[0])
        y = v.top + ROOF_UP + 1.4
        mesh.box("trim_concrete", centre, eu, hu * 0.7, hv * 0.62, y - 1.4, y + 3.2, top_mat="roof_light")
        mesh.box("trim_concrete", (centre[0] + eu[0] * hu * 0.2, centre[1] + eu[1] * hu * 0.2), eu, hu * 0.36, hv * 0.4, y + 3.2, y + 6.0, top_mat="roof_light")
        # photos: a tall lattice antenna mast on the crown
        mc = (centre[0] + eu[0] * hu * 0.2, centre[1] + eu[1] * hu * 0.2)
        mesh.box("trim_metal", mc, eu, 0.35, 0.35, y + 6.0, y + 22.0, top_mat="trim_metal")
        for k in range(4):
            mesh.box("trim_metal", mc, eu, 1.2 - k * 0.25, 0.08, y + 8 + k * 3.5, y + 8.2 + k * 3.5)
        top = max(top, t, y + 22.0)
    return top


CDS_BAY = 7.01        # 23 ft structural bay (STRUCTURE, 2021)
CDS_GAP = 1.1         # shadow gap at the foot of each stacked block
CDS_PARAPET = 1.0
CDS_PODIUM_KEY = "way/1323777974"   # OSM building:part, the podium (4.5-21.2 m)
CDS_GROUND_KEY = "way/1323777973"   # OSM building:part, recessed glazed ground floor
CDS_PAVILION_KEY = "way/1323777975"  # OSM building:part, one-storey pavilion on the podium roof
CDS_PENT_KEY = "way/1323777972"     # OSM building:part, rooftop plant (inside the crown frame)


def cds_frame(podium_ring):
    """The tower's own grid: origin at the podium's south-west corner, u along the Comm Ave face
    (west to east), v at right angles (north). Returns (to_xy, to_uv)."""
    r = podium_ring
    best = max(range(len(r)), key=lambda i: dist(r[i], r[(i + 1) % len(r)]))
    a, b = r[best], r[(best + 1) % len(r)]
    if b[0] < a[0]:
        a, b = b, a
    L = dist(a, b)
    eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    ev = (-eu[1], eu[0])
    cx = sum(p[0] for p in r) / len(r)
    cy = sum(p[1] for p in r) / len(r)
    if (cx - a[0]) * ev[0] + (cy - a[1]) * ev[1] < 0:  # the long edge was the north one
        ev = (-ev[0], -ev[1])
        eu = (-eu[0], -eu[1])
        a = b
    us = [(p[0] - a[0]) * eu[0] + (p[1] - a[1]) * eu[1] for p in r]
    vs = [(p[0] - a[0]) * ev[0] + (p[1] - a[1]) * ev[1] for p in r]
    o = (a[0] + min(us) * eu[0] + min(vs) * ev[0], a[1] + min(us) * eu[1] + min(vs) * ev[1])

    def to_xy(u, v):
        return (o[0] + u * eu[0] + v * ev[0], o[1] + u * eu[1] + v * ev[1])

    def to_uv(p):
        d = (p[0] - o[0], p[1] - o[1])
        return (d[0] * eu[0] + d[1] * eu[1], d[0] * ev[0] + d[1] * ev[1])
    return to_xy, to_uv, eu


def cds_rect(to_xy, r):
    u0, v0, u1, v1 = r
    return [to_xy(u0, v0), to_xy(u1, v0), to_xy(u1, v1), to_xy(u0, v1)]  # CCW


def cds_storeys(mesh, ctx, lv, ring, ys, band, mat, lit=True, recs=None):
    """Textured walls round a CCW ring, one quad per storey per edge, one tile per bay. With
    `recs`, each storey is also listed there for the close-up pieces (lmb_storeys format)."""
    vb, vt = band_v(band)
    n = len(ring)
    for i in range(n):
        a, bb = ring[i], ring[(i + 1) % n]
        L = dist(a, bb)
        if L < 0.05:
            continue
        reps = max(1, round(L / CDS_BAY))
        nrm = right_normal(a, bb)
        for k, (y0, y1) in enumerate(zip(ys, ys[1:])):
            mesh.wall(mat, a, bb, y0, y1, (0.0, float(reps), vb, vt))
            if lit:
                light_windows(ctx, lv, band, a, bb, y0, y1, reps, nrm)
            if recs is not None:
                recs.append((LmbWall(a, bb, nrm), y0, y1, band, reps, k))


def cds_seg_outside(p, q, rects, eps=0.05):
    """Parts of segment p-q (uv) outside every rect (u0, v0, u1, v1): list of (t0, t1)."""
    cuts = []
    for (u0, v0, u1, v1) in rects:
        u0, v0, u1, v1 = u0 - eps, v0 - eps, u1 + eps, v1 + eps
        t0, t1 = 0.0, 1.0
        d = (q[0] - p[0], q[1] - p[1])
        ok = True
        for pk, qk in ((-d[0], p[0] - u0), (d[0], u1 - p[0]), (-d[1], p[1] - v0), (d[1], v1 - p[1])):
            if abs(pk) < 1e-9:
                if qk < 0:
                    ok = False
                    break
            else:
                t = qk / pk
                if pk < 0:
                    t0 = max(t0, t)
                else:
                    t1 = min(t1, t)
        if ok and t1 > t0:
            cuts.append((t0, t1))
    out, t = [], 0.0
    for c0, c1 in sorted(cuts):
        if c0 > t:
            out.append((t, c0))
        t = max(t, c1)
    if t < 1.0:
        out.append((t, 1.0))
    return [(a, b) for a, b in out if b - a > 1e-3]


def cds_parapet(mesh, to_xy, ring_uv, covers, y, h=CDS_PARAPET, w=0.3, mat="cds_trim"):
    """A low parapet just inside the edges of a roof (uv ring, CCW), left out where a block above
    stands on the edge."""
    n = len(ring_uv)
    for i in range(n):
        p, q = ring_uv[i], ring_uv[(i + 1) % n]
        L = dist(p, q)
        if L < 0.5:
            continue
        nu = ((q[1] - p[1]) / L, -(q[0] - p[0]) / L)  # outward in uv
        for t0, t1 in cds_seg_outside(p, q, covers):
            a = (p[0] + (q[0] - p[0]) * t0, p[1] + (q[1] - p[1]) * t0)
            c = (p[0] + (q[0] - p[0]) * t1, p[1] + (q[1] - p[1]) * t1)
            ring = [a, c, (c[0] - nu[0] * w, c[1] - nu[1] * w), (a[0] - nu[0] * w, a[1] - nu[1] * w)]
            mesh.prism(mat, [to_xy(*pt) for pt in ring], y, y + h, top_mat=mat)
            if mat == "cds_trim":  # close up: a metal coping a little wider than the parapet
                cap = [(a[0] + nu[0] * 0.04, a[1] + nu[1] * 0.04), (c[0] + nu[0] * 0.04, c[1] + nu[1] * 0.04),
                       (c[0] - nu[0] * (w + 0.04), c[1] - nu[1] * (w + 0.04)), (a[0] - nu[0] * (w + 0.04), a[1] - nu[1] * (w + 0.04))]
                mesh.detail.prism("cds_doorframe", [to_xy(*pt) for pt in cap], y + h, y + h + 0.06, top_mat="cds_doorframe")


def cds_shrubs(mesh, to_xy, eu, pts, y):
    for k, (u, v) in enumerate(pts):
        s = 0.7 + 0.25 * (k % 3)
        mesh.box("cds_shrub", to_xy(u, v), eu, s, s * 0.8, y, y + 0.5 + 0.2 * (k % 2), top_mat="cds_shrub")


def cds_strip(lower, upper):
    """The part of rect `lower` not under rect `upper` when they differ by one bay along one axis."""
    u0, v0, u1, v1 = lower
    U0, V0, U1, V1 = upper
    if U0 > u0 + 0.5:
        return (u0, v0, U0, v1)
    if U1 < u1 - 0.5:
        return (U1, v0, u1, v1)
    if V0 > v0 + 0.5:
        return (u0, v0, u1, V0)
    if V1 < v1 - 0.5:
        return (u0, V1, u1, v1)
    return None


def cds_strip_shrubs(strip, n=3):
    u0, v0, u1, v1 = strip
    long_u = (u1 - u0) >= (v1 - v0)
    out = []
    for k in range(n):
        t = (k + 0.5) / n + (0.06 if k % 2 else -0.04)
        if long_u:
            out.append((u0 + (u1 - u0) * t, (v0 + v1) / 2 + (0.8 if k % 2 else -0.6)))
        else:
            out.append(((u0 + u1) / 2 + (0.8 if k % 2 else -0.6), v0 + (v1 - v0) * t))
    return out


def cds_entrance(mesh, ctx, to_xy, eu, uc, vw, pairs, revolving):
    """A door group in the ground-floor glazing of the south wall (v = vw, outside is -v): dark
    framed glass leaves in pairs, a revolving drum in the middle of the main one, a slim canopy."""
    lw, h = 1.0, 2.8                         # leaf width, door height
    gw = pairs * 2 * lw + (pairs - 1) * 0.6 + (3.0 if revolving else 0.0)
    u = uc - gw / 2
    # dark surround the whole group sits in
    mesh.box("cds_doorframe", to_xy(uc, vw - 0.04), eu, gw / 2 + 0.25, 0.04, 0.0, h + 0.35, top_mat="cds_doorframe")
    for k in range(pairs):
        if revolving and k == pairs // 2:
            # revolving door: a glass drum standing half out of the wall, with a dark roof disc
            c = (uc, vw)
            ring = [to_xy(c[0] + 1.35 * math.cos(a), c[1] + 1.35 * math.sin(a))
                    for a in (math.pi + math.pi * j / 6 for j in range(7))]
            ring = oriented(ring, True)
            mesh.prism("glass_dark", ring, 0.0, h, top_mat="cds_doorframe")
            mesh.prism("cds_doorframe", ring, h, h + 0.3, top_mat="cds_doorframe")
            ctx.record(ring, 0.0, h + 0.3)
            # close up: the drum's frame posts and a floor ring
            for p in ring:
                mesh.detail.box("cds_doorframe", p, eu, 0.05, 0.05, 0.0, h, top_mat="cds_doorframe")
            mesh.detail.prism("lmb_steel", offset_ring(ring, 0.06), -0.02, 0.06, top_mat="lmb_steel")
            u += 3.0
        for j in range(2):
            lc = to_xy(u + lw / 2, vw - 0.1)
            mesh.box("cds_doorframe", lc, eu, lw / 2, 0.05, 0.0, h, top_mat="cds_doorframe")
            mesh.box("glass_dark", to_xy(u + lw / 2, vw - 0.16), eu, lw / 2 - 0.09, 0.02, 0.09, h - 0.12)
            # close up: a vertical pull bar on the leaf's meeting edge and a kick plate
            mesh.detail.box("lmb_steel", to_xy(u + (lw - 0.18 if j == 0 else 0.18), vw - 0.25), eu, 0.025, 0.04, 0.8, 2.0, top_mat="lmb_steel")
            mesh.detail.box("cds_doorframe", to_xy(u + lw / 2, vw - 0.19), eu, lw / 2 - 0.09, 0.02, 0.09, 0.35, top_mat="cds_doorframe")
            u += lw
        u += 0.6
    # slim canopy over the group, well above head height
    mesh.box("cds_trim", to_xy(uc, vw - 1.2), eu, gw / 2 + 1.0, 1.2, 3.35, 3.7, top_mat="cds_trim", bottom=True)
    # close up: a dark fascia lip on the canopy edge and a dark mat in front of the doors
    mesh.detail.box("cds_doorframe", to_xy(uc, vw - 2.38), eu, gw / 2 + 1.0, 0.04, 3.28, 3.78, top_mat="cds_doorframe")
    mesh.detail.box("lmb_rubber", to_xy(uc, vw - 1.0), eu, gw / 2, 0.8, -0.02, 0.01, top_mat="lmb_rubber")
    c = to_xy(uc, vw)
    return (c[0], c[1], gw / 2 + 0.5)


def cds_corner(strip, pos, bays=2):
    """The planted corner of a one-bay step-back strip: its two bays at the end toward the lower
    block's own corner (the terraces sit at the corners where the blocks shift)."""
    u0, v0, u1, v1 = strip
    L = bays * CDS_BAY
    if (u1 - u0) >= (v1 - v0):
        return (u1 - L, v0, u1, v1) if pos[0] == "E" else (u0, v0, u0 + L, v1)
    return (u0, v1 - L, u1, v1) if pos[1] == "N" else (u0, v0, u1, v0 + L)


def cds_crown(mesh, ctx, lv, to_xy, to_uv, eu, r, y0, y1, pen):
    """The crown: a three-storey open-air pavilion over the floor-17 event space. A frame of
    columns on the bay grid with two tiers of beams and a ring beam, partly roofed by a trellis,
    with the mechanical plant as a louvred box inside, so sky shows through round it."""
    u0, v0, u1, v1 = r
    ring = cds_rect(to_xy, r)
    mesh.flat("roof_light", [ring], y0, True)
    # low glass rail round the deck
    cds_parapet(mesh, to_xy, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)], [], y0, h=1.1, w=0.12, mat="glass_rail")
    cw = 0.35  # half column width
    nu, nv = max(1, round((u1 - u0) / CDS_BAY)), max(1, round((v1 - v0) / CDS_BAY))
    cols = set()
    for i in range(nu + 1):
        for vv in (v0, v1):
            cols.add((round(u0 + (u1 - u0) * i / nu, 3), vv))
    for j in range(nv + 1):
        for uu in (u0, u1):
            cols.add((uu, round(v0 + (v1 - v0) * j / nv, 3)))
    for (cu, cv_) in sorted(cols):
        cu = min(max(cu, u0 + cw), u1 - cw)
        cv_ = min(max(cv_, v0 + cw), v1 - cw)
        mesh.box("cds_frame", to_xy(cu, cv_), eu, cw, cw, y0, y1 - 0.9)
    # beams: two intermediate tiers and the ring beam at the top
    h3 = (y1 - y0) / 3
    for yb, d in ((y0 + h3, 0.45), (y0 + 2 * h3, 0.45), (y1 - 0.9, 0.9)):
        for e in ((u0, v0, u1, v0 + 0.5), (u0, v1 - 0.5, u1, v1), (u0, v0 + 0.5, u0 + 0.5, v1 - 0.5),
                  (u1 - 0.5, v0 + 0.5, u1, v1 - 0.5)):
            mesh.prism("cds_frame", cds_rect(to_xy, e), yb, yb + d, top_mat="cds_frame", bottom=True)
    # trellis roof over part of the frame: beams across every other bay
    for i in range(1, nu, 2):
        uu = u0 + (u1 - u0) * i / nu
        mesh.prism("cds_frame", cds_rect(to_xy, (uu - 0.3, v0 + 0.5, uu + 0.3, v1 - 0.5)), y1 - 0.9, y1 - 0.2,
                   top_mat="cds_frame", bottom=True)
    # mechanical plant inside the frame, on OSM's penthouse footprint
    if pen is not None:
        pu = [to_uv(p) for p in pen.rings[0]]
        pr = (min(p[0] for p in pu), min(p[1] for p in pu), max(p[0] for p in pu), max(p[1] for p in pu))
    else:
        pr = (19.5, 13.3, 30.0, 29.7)
    pr = (max(pr[0], u0 + 3.0), max(pr[1], v0 + 3.0), min(pr[2], u1 - 3.0), min(pr[3], v1 - 3.0))
    p_ring = cds_rect(to_xy, pr)
    y_pl = y0 + 2 * h3 - 0.4
    cds_storeys(mesh, ctx, lv, p_ring, [y0, (y0 + y_pl) / 2, y_pl], B_CDS_2, "facade_0", lit=False)
    mesh.flat("roof_dark", [p_ring], y_pl, True)
    ctx.record(p_ring, y0, y_pl)
    ctx.record(ring, y0, y1)


def landmark_cds(mesh, b, ctx, rng, vols):
    """CDS (KPMB, 2022), the 'stack of books'. A recessed, raised glazed ground floor and a
    4-storey glass podium on OSM's footprint, running east along Comm Ave; above it five stacked
    neighbourhoods of 5 x 5-bay plates on a 7.01 m bay, shifting one bay counterclockwise round the
    core (SW 5-6, SE 7-8, NE 9-11, NW 12-14, SW 15-16), so every face shows cantilevers; then the
    SE crown: the floor-17 event space under a three-storey open-air pavilion frame with the plant
    inside. One skin of rust-coloured diagonal louvres over glass, a shadow gap and soffit under
    each block, planted terraces at the corners of the step-backs (east at L12, west at L17, as
    the plans show). OSM's own building:part stack is used only for the footprints of the podium,
    ground floor, podium pavilion and the plant."""
    by_key = {v.key: v for v in vols}
    pod = by_key.get(CDS_PODIUM_KEY)
    if pod is None:  # snapshot changed: fall back to OSM's volumes as plain glass
        top = 0
        for v in vols:
            v.style = "cds"
            top = max(top, build_volume(mesh, v, ctx, {b.ref}, rng))
        return top
    to_xy, to_uv, eu = cds_frame(oriented(pod.rings[0], True))
    lv = pod
    lv.use = "office"

    # heights: 19 storeys, 93 m. A 4-storey podium (KPMB, Dezeen) to OSM's 21.2 m with a tall
    # raised ground floor; tower floors 5-16 at ~4.52 m (floor 17 at 75.4 m, CTBUH); floor 17 is
    # the event space, under a three-storey open-air pavilion frame to 93 m.
    y_g, y_pod = 6.0, 21.2
    fl = (75.4 - y_pod) / 12

    def lvl(f):
        return y_pod + fl * (f - 5)
    y17, y_top = lvl(17), 93.0
    y_ev = y17 + 5.0                      # top of the event-space storey, deck of the pavilion

    # plate positions in the tower grid (u east, v north), from OSM's own plate extents
    W, E = (0.0, 36.0), (7.3, 43.3)
    S, N = (0.0, 36.2), (6.8, 43.0)
    # five neighbourhoods plus the crown, shifting one bay counterclockwise seen from above.
    # Fixed by the plans: an east terrace at L12 (NE -> NW) and a west terrace at L17 (SW -> SE).
    # (position, first floor, last floor)
    blocks = [(("W", "S"), 5, 6), (("E", "S"), 7, 8), (("E", "N"), 9, 11), (("W", "N"), 12, 14),
              (("W", "S"), 15, 16), (("E", "S"), 17, 17)]

    def plate(pos):
        uu = W if pos[0] == "W" else E
        vv = S if pos[1] == "S" else N
        return (uu[0], vv[0], uu[1], vv[1])
    plates = [plate(p) for p, _, _ in blocks]

    # ---- ground floor: OSM's recessed glazed ring, tall raised lobby
    gnd = by_key.get(CDS_GROUND_KEY)
    if gnd is not None:
        g_ring = oriented(gnd.rings[0], True)
        recs_g = []
        cds_storeys(mesh, ctx, lv, g_ring, [0.0, y_g], B_CDS_4, "glassfacade_0", recs=recs_g)
        ctx.record(g_ring, 0.0, y_g)
        # entrances on the Comm Ave (south) wall: the main one near the tower/podium junction,
        # a second door group further east along the podium
        g_uv = [to_uv(p) for p in g_ring]
        south = [(min(p[0], q[0]), max(p[0], q[0]), p[1]) for p, q in zip(g_uv, g_uv[1:] + g_uv[:1])
                 if abs(p[1] - q[1]) < 0.3 and abs(p[1]) < 0.6 and abs(p[0] - q[0]) > 20]
        if south:
            u0, u1, vw = south[0]
            doors = [cds_entrance(mesh, ctx, to_xy, eu, max(u0 + 6.0, min(36.0, u1 - 6.0)), vw, 2, True),
                     cds_entrance(mesh, ctx, to_xy, eu, max(u0 + 6.0, min(66.0, u1 - 6.0)), vw, 3, False)]
        else:
            doors = []
        # close up: the lobby curtain wall's mullions and transom on the painted lines
        lmb_curtain(mesh.detail, recs_g, "cds_doorframe", full=99, d=0.16, mw=0.06, keep_clear=doors)
    # ---- podium: 3 glass storeys over the ground floor, soffit where it overhangs the lobby
    p_ring = oriented(pod.rings[0], True)
    p_uv = [to_uv(p) for p in p_ring]
    ys = [y_g + (y_pod - y_g) * k / 3 for k in range(4)]
    recs_p = []
    cds_storeys(mesh, ctx, lv, p_ring, ys, B_CDS_3, "glassfacade_0", recs=recs_p)
    lmb_curtain(mesh.detail, recs_p, "cds_doorframe", full=99, d=0.14, mw=0.05)
    mesh.flat("cds_soffit", [p_ring], y_g, False)
    mesh.flat("roof_light", [p_ring], y_pod, True)
    covers = [plates[0]]
    pav = by_key.get(CDS_PAVILION_KEY)
    if pav is not None:
        pv_ring = oriented(pav.rings[0], True)
        pv_uv = [to_uv(p) for p in pv_ring]
        us, vs = [p[0] for p in pv_uv], [p[1] for p in pv_uv]
        covers.append((min(us) - 0.3, min(vs) - 0.3, max(us) + 0.3, max(vs) + 0.3))
        cds_storeys(mesh, ctx, lv, pv_ring, [y_pod, y_pod + 4.8], B_CDS_3, "glassfacade_0")
        mesh.flat("cds_terrace", [pv_ring], y_pod + 4.8, True)
        cds_parapet(mesh, to_xy, pv_uv, [], y_pod + 4.8, h=0.6)
        ctx.record(pv_ring, y_pod, y_pod + 5.4)
    cds_parapet(mesh, to_xy, p_uv, covers, y_pod)
    ctx.record(p_ring, y_g, y_pod + CDS_PARAPET)
    # planted corners of the podium roof: the east end of the wing (it faces the city) and the
    # north corner of the strip beside the first tower block
    for r in ((73.0, 0.6, 86.5, 21.7), (36.3, 22.6, 39.9, 35.8)):
        mesh.flat("cds_terrace", [cds_rect(to_xy, r)], y_pod + 0.05, True)
    cds_shrubs(mesh, to_xy, eu, [(76.0, 4.0), (82.5, 9.0), (79.0, 16.5), (38.0, 25.0), (38.2, 32.5)], y_pod)

    # ---- the stacked neighbourhoods
    for k, ((pos, f0, f1), r) in enumerate(zip(blocks, plates)):
        y0 = lvl(f0)
        crown = k == len(blocks) - 1
        y1 = y_ev if crown else lvl(f1 + 1)
        ring = cds_rect(to_xy, r)
        ys = [y0 + CDS_GAP] + [y0 + fl * j for j in range(1, f1 - f0 + 1)] + [y1]
        recs_b = []
        cds_storeys(mesh, ctx, lv, ring, ys, B_CDS_1, "facade_0", recs=recs_b)
        # close up (it reads from the street on the lower blocks): a slim spandrel line at each
        # floor and the block's corner posts
        for (wl, ya, yb, band, nb, j) in recs_b:
            if j:
                wl.bar(mesh.detail, "cds_trim", 0.0, wl.L, ya - 0.06, ya + 0.06, 0.16)
            if j == 0:
                wl.bar(mesh.detail, "cds_trim", 0.0, 0.12, ys[0], ys[-1], 0.16)
        # shadow gap: a dark band where the block sits on the one below
        mesh.prism("cds_gap", ring, y0, y0 + CDS_GAP)
        # soffit under the whole block (only the cantilevered strip is ever seen)
        mesh.flat("cds_soffit", [ring], y0, False)
        if crown:
            cds_crown(mesh, ctx, lv, to_xy, to_uv, eu, r, y1, y_top, by_key.get(CDS_PENT_KEY))
            ctx.record(ring, y0, y1)
            continue
        above = plates[k + 1]
        mesh.flat("roof_light", [ring], y1, True)
        cds_parapet(mesh, to_xy, [(r[0], r[1]), (r[2], r[1]), (r[2], r[3]), (r[0], r[3])], [above], y1)
        strip = cds_strip(r, above)
        if strip:
            c = cds_corner(strip, pos)
            mesh.flat("cds_terrace", [cds_rect(to_xy, c)], y1 + 0.05, True)
            cds_shrubs(mesh, to_xy, eu, cds_strip_shrubs(c, 2), y1)
        ctx.record(ring, y0, y1)
    return y_top


# 5 x 7 pixel letters for building signage, built as small boxes.
FONT = {
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "G": ["01111", "10000", "10000", "10011", "10001", "10001", "01111"],
    "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    "I": ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    " ": ["00000"] * 7,
}


def sign_text(mesh, lit_mesh, text, centre, eu, nrm, y0, height, mat="trim_white"):
    """Raised letters on a wall: centre is the wall point, eu runs along the wall, nrm faces out."""
    px = height / 7
    w = len(text) * 6 * px - px
    for ci, ch in enumerate(text):
        rows = FONT.get(ch, FONT[" "])
        for r, row in enumerate(rows):
            for col, bit in enumerate(row):
                if bit != "1":
                    continue
                u = -w / 2 + (ci * 6 + col + 0.5) * px
                c = (centre[0] + eu[0] * u + nrm[0] * 0.18, centre[1] + eu[1] * u + nrm[1] * 0.18)
                yb = y0 + (6 - r) * px
                mesh.box(mat, c, eu, px * 0.48, 0.1, yb, yb + px * 0.96, top_mat=mat)
                if lit_mesh is not None:
                    c2 = (c[0] + nrm[0] * 0.11, c[1] + nrm[1] * 0.11)
                    a = (c2[0] - eu[0] * px * 0.48, c2[1] - eu[1] * px * 0.48)
                    b = (c2[0] + eu[0] * px * 0.48, c2[1] + eu[1] * px * 0.48)
                    lit_mesh.wall("lit_neutral", a, b, yb, yb + px * 0.96, (15.0, 15.0, 24.5, 24.5))


def landmark_questrom(mesh, b, ctx, rng, vols):
    """Questrom School of Business, Rafik B. Hariri Building (Canon Associates, 1996), rebuilt from
    photos (Wikimedia Commons: "BU School of Management", "Boston University Graduate School of
    Management", Blandford Street station views). What they show:
    - a big flat-topped block of warm red brick that steps back in tiers: full footprint to about
      the 7th floor, a ~3 m setback for two more floors, then a top storey set back again, with a
      light-grey metal penthouse and a ridged glass skylight (over the six-storey atrium) on the roof;
    - rectangular windows in wide and narrow pairs, each under a white louvred sunshade panel,
      on cast-stone sills;
    - light cast-stone band courses where the tiers step, a tall cast-stone base with square piers
      and recessed glazing, and stone coping on every parapet;
    - a tall recessed glass slot (stone-framed curtain wall) in the middle of the Comm Ave front over
      the main entrance, and a second, narrower one towards the east end."""
    v0 = vols[0]
    raw = v0.rings[0]
    tiers = [(raw, 0.0, 26.0, 7)]
    r1 = offset_ring(raw, -3.0)
    if inset_ok(raw, r1):
        tiers.append((r1, 26.0, 33.0, 2))
        r2 = offset_ring(raw, -6.0)
        if inset_ok(raw, r2):
            tiers.append((r2, 33.0, 36.5, 1))
    top = 0
    tier_vols = []
    for k, (ring, base, height, levels) in enumerate(tiers):
        v = Volume(v0.key if k == 0 else f"{v0.key}#t{k}", [ring], base, height, levels, "brick")
        v.tags = v0.tags
        v.bands = (B_QUESTROM, B_QUESTROM_BASE, 4.2)
        v.tint = "facade_0"
        v.door = False
        v.mech = False
        v.cornice = True
        v.parapet = 0.9
        v.party = False
        v.use = "office"
        v.library_floors = (1, 2) if k == 0 else ()
        if k:
            v.ground = False
        top = max(top, build_volume(mesh, v, ctx, {b.ref}, rng))
        tier_vols.append(v)
    v = tier_vols[0]
    ring_o = offset_ring(raw, wall_out(v.top))
    centre, eu, ev, hu, hv = obb(ring_o)
    ys = storey_lines(v, -0.2, v.top + roof_up(v.top))
    # cast-stone band course over the base, and one under the first setback
    n = len(ring_o)
    for i in range(n):
        a, bb = ring_o[i], ring_o[(i + 1) % n]
        if dist(a, bb) < 1:
            continue
        nrm = right_normal(a, bb)
        a2 = (a[0] + nrm[0] * 0.25, a[1] + nrm[1] * 0.25)
        b2 = (bb[0] + nrm[0] * 0.25, bb[1] + nrm[1] * 0.25)
        for y, hgt in ((ys[1], 1.1), (ys[-2], 0.7)):
            mesh.wall("stone_cream", a2, b2, y - hgt, y)
            mesh.face("stone_cream", [(a2[0], y, -a2[1]), (b2[0], y, -b2[1]), (bb[0], y, -bb[1]), (a[0], y, -a[1])])
            mesh.face("stone_cream", [(a[0], y - hgt, -a[1]), (bb[0], y - hgt, -bb[1]), (b2[0], y - hgt, -b2[1]), (a2[0], y - hgt, -a2[1])])
    south = min((eu, ev, (-eu[0], -eu[1]), (-ev[0], -ev[1])), key=lambda d: d[1])
    east = (-south[1], south[0]) if -south[1] > 0 else (south[1], -south[0])
    face = max(ring_o, key=lambda q: q[0] * south[0] + q[1] * south[1])
    fd = face[0] * south[0] + face[1] * south[1] - (centre[0] * south[0] + centre[1] * south[1])
    # tall glass slots in stone frames on the Comm Ave front
    gvb, gvt = band_v(B_GLASS)
    for along, w in ((0.0, 9.0), (0.62 * hu, 4.5)):
        c = (centre[0] + east[0] * along + south[0] * (fd + 0.35), centre[1] + east[1] * along + south[1] * (fd + 0.35))
        y0, y1 = ys[1] + 0.2, ys[-2] - 0.8
        mesh.box("stone_cream", (c[0] - east[0] * (w / 2 + 0.5), c[1] - east[1] * (w / 2 + 0.5)), east, 0.5, 0.4, ys[1], ys[-2], top_mat="stone_cream")
        mesh.box("stone_cream", (c[0] + east[0] * (w / 2 + 0.5), c[1] + east[1] * (w / 2 + 0.5)), east, 0.5, 0.4, ys[1], ys[-2], top_mat="stone_cream")
        ga = (c[0] - east[0] * w / 2, c[1] - east[1] * w / 2)
        gb = (c[0] + east[0] * w / 2, c[1] + east[1] * w / 2)
        nb = max(1, round(w / 3.0))
        storeys = max(1, round((y1 - y0) / 3.6))
        for k in range(storeys):
            ya = y0 + (y1 - y0) * k / storeys
            yb = y0 + (y1 - y0) * (k + 1) / storeys
            mesh.wall("glassfacade_0", ga, gb, ya, yb, (0.0, float(nb), gvb, gvt))
            light_windows(ctx, v, B_GLASS, ga, gb, ya, yb, nb, south, out=0.06, floor=k + 1)
            lmb_curtain(mesh.detail, [(LmbWall(ga, gb, south), ya, yb, B_GLASS, nb, 0)], "lmb_frame_dark", d=0.12, mw=0.05)
    # two tall projecting brick bays on the Comm Ave front, rising to the first setback (photo)
    qvb, qvt = band_v(B_QUESTROM)
    for along in (-0.45 * hu, 0.36 * hu):
        c = (centre[0] + east[0] * along + south[0] * (fd + 0.9), centre[1] + east[1] * along + south[1] * (fd + 0.9))
        bay_ring = oriented([(c[0] + sx * 4.5 * east[0] + sy * 1.2 * south[0], c[1] + sx * 4.5 * east[1] + sy * 1.2 * south[1])
                             for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        for i in range(4):
            a, bb = bay_ring[i], bay_ring[(i + 1) % 4]
            for k in range(1, len(ys) - 1):
                mesh.wall("facade_0", a, bb, ys[k], ys[k + 1], (0.0, max(1.0, round(dist(a, bb) / 4.2)), qvb, qvt))
            mesh.wall("stone_cream", a, bb, -0.2, ys[1])
        mesh.prism("stone_cream", offset_ring(bay_ring, 0.25), ys[-1], ys[-1] + 0.9, top_mat="stone_cream")
    # main entrance: recessed under the centre slot, with a stone portal
    pc = (centre[0] + south[0] * (fd + 0.6), centre[1] + south[1] * (fd + 0.6))
    mesh.box("stone_cream", pc, east, 6.0, 0.6, ys[1] - 1.1, ys[1] + 0.3, top_mat="stone_cream")
    lmb_questrom_detail(mesh, ctx, b, tier_vols, pc, east, south)
    # roof: metal penthouse to the west, ridged glass skylight over the atrium in the middle
    t2 = tier_vols[-1]
    y_r = t2.top + roof_up(t2.top)
    # photos: a long, prominent light-grey ribbed metal penthouse runs along the top
    pc_ = (centre[0] - east[0] * hu * 0.12, centre[1] - east[1] * hu * 0.12)
    pen = oriented([(pc_[0] + sx * hu * 0.62 * east[0] + sy * hv * 0.30 * south[0], pc_[1] + sx * hu * 0.62 * east[1] + sy * hv * 0.30 * south[1])
                    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    mesh.prism("penthouse", pen, y_r, y_r + 4.6, top_mat="roof_light")
    for i in range(4):  # standing ribs
        a, bb = pen[i], pen[(i + 1) % 4]
        L = dist(a, bb)
        e2 = ((bb[0] - a[0]) / L, (bb[1] - a[1]) / L)
        nrm = right_normal(a, bb)
        for k in range(1, int(L // 2.4)):
            c = (a[0] + e2[0] * k * 2.4 + nrm[0] * 0.08, a[1] + e2[1] * k * 2.4 + nrm[1] * 0.08)
            mesh.box("roof_metal", c, e2, 0.08, 0.08, y_r, y_r + 4.6)
    sw, sd, rise = 7.0, 4.5, 2.4
    sk = (centre[0] + east[0] * hu * 0.72, centre[1] + east[1] * hu * 0.72)
    lo = oriented([(sk[0] + sx * sw * east[0] + sy * sd * south[0], sk[1] + sx * sw * east[1] + sy * sd * south[1])
                   for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    mesh.prism("trim_metal", lo, y_r, y_r + 0.8)

    def P(u, w, y):
        return (sk[0] + east[0] * u + south[0] * w, y, -(sk[1] + east[1] * u + south[1] * w))
    y0 = y_r + 0.8
    # three parallel glass ridges (photos show a ridged glazed roof)
    for r in range(3):
        w0 = -sd + 2 * sd * r / 3
        w1 = w0 + 2 * sd / 3
        wm = (w0 + w1) / 2
        for (wa, wb) in ((w0, wm), (wm, w1)):
            ha = y0 + (rise if wa == wm else 0)
            hb = y0 + (rise if wb == wm else 0)
            q = [P(-sw, wa, ha), P(sw, wa, ha), P(sw, wb, hb), P(-sw, wb, hb)]
            mesh.face("glass_rail", q)
            mesh.face("glass_rail", q[::-1])
            if ctx.lit is not None:
                pr = ctx.lit.prim("lit_soft")
                base_i = pr.n
                for qq in q:
                    pr.pos.extend((qq[0], qq[1] - 0.05, qq[2]))
                    pr.nrm.extend((0.0, 1.0, 0.0))
                    pr.uv.extend((15.5, 23.5))
                pr.idx.extend((base_i, base_i + 1, base_i + 2, base_i, base_i + 2, base_i + 3, base_i, base_i + 2, base_i + 1, base_i, base_i + 3, base_i + 2))
                pr.n += 4
        for end in (-1, 1):
            tri = [P(end * sw, w0, y0), P(end * sw, w1, y0), P(end * sw, wm, y0 + rise)]
            mesh.face("glass_rail", tri)
            mesh.face("glass_rail", tri[::-1])
    return max(top, y_r + 4.6, y0 + rise)


def lmb_questrom_detail(mesh, ctx, b, tier_vols, door_c, east, south):
    """Close-up pieces for Questrom (facade pass): on the brick tiers, cast-stone sills, a light
    frame and centre mullion on the lowest storeys and the white louvred sunshade over every window
    standing off the wall; on the cast-stone base, square piers standing proud so the dark-framed
    glazing reads recessed; a door set under the main portal."""
    det = mesh.detail
    clear = [(door_c[0], door_c[1], 6.0)]
    for t, v in enumerate(tier_vols):
        recs = lmb_volume_storeys(v, ctx, {b.ref})
        if t == 0:
            lmb_windows(det, recs, "trim_white", "lmb_precast", full=2, upper=None, only=(B_QUESTROM,))
        lmb_windows(det, recs, "lmb_frame_dark", None, full=1, upper=None, only=(B_QUESTROM_BASE,))
        for (wl, y0, y1, band, nb, k) in recs:
            h, tile = y1 - y0, wl.L / nb
            if band == B_QUESTROM:
                # sunshades: painted at px 8-81 and 90-120, rows 10-25 of the storey
                for i in range(nb):
                    for x0, x1 in ((8, 81), (90, 120)):
                        wl.block(det, "trim_white", tile * (i + x0 / TEX_W), tile * (i + x1 / TEX_W),
                                 y1 - h * 25 / BAND_H, y1 - h * 10 / BAND_H, 0.0, 0.32, "fdlr" if k < 3 else "fd")
            elif band == B_QUESTROM_BASE:
                gaps = lmb_gaps(wl, clear)
                edges = [0.0] + [tile * (i + 22 / TEX_W) for i in range(nb)] + [wl.L]
                ends = [tile * (i - 1 + 106 / TEX_W) for i in range(nb)] + [tile * (nb - 1 + 106 / TEX_W), wl.L]
                for k2 in range(nb + 1):
                    u0 = 0.0 if k2 == 0 else tile * (k2 - 1 + 106 / TEX_W)
                    u1 = wl.L if k2 == nb else tile * (k2 + 22 / TEX_W)
                    if u1 - u0 < 0.1 or any(g0 < (u0 + u1) / 2 < g1 for g0, g1 in gaps):
                        continue
                    wl.block(det, "stone_cream", u0, u1, y0, y1 - 0.02, 0.0, 0.26, "fulr")
    # the main doors: four glass leaves in a dark frame under the portal
    a = (door_c[0] - south[0] * 0.6 - east[0] * 3.2, door_c[1] - south[1] * 0.6 - east[1] * 3.2)
    bq = (door_c[0] - south[0] * 0.6 + east[0] * 3.2, door_c[1] - south[1] * 0.6 + east[1] * 3.2)
    wl = LmbWall(a, bq, south)
    warren_doors(det, wl, 0.6, wl.L - 0.6, 4, 2.7, o0=0.02, backing=True)
    wl.block(det, "lmb_rubber", 0.6, wl.L - 0.6, -0.15, -0.13, 0.2, 1.6, "u")


def _gable(mesh, a, b, nrm, y_eave, rise, depth, wall_mat, roof_mat, trim_mat, finial=True):
    """A cross gable on wall a->b: triangular stone gable face with a coped edge and finial, and a
    small pitched roof running back into the main roof."""
    L = dist(a, b)
    e2 = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    apex = (m[0], y_eave + rise, -m[1])
    mesh.face(wall_mat, [(a[0], y_eave, -a[1]), (b[0], y_eave, -b[1]), apex])
    back = (-nrm[0] * depth, -nrm[1] * depth)
    a2 = (a[0] + back[0], a[1] + back[1])
    b2 = (b[0] + back[0], b[1] + back[1])
    m2 = (m[0] + back[0], m[1] + back[1])
    ov = 0.35  # eaves overhang
    ao = (a[0] - e2[0] * ov + nrm[0] * ov, a[1] - e2[1] * ov + nrm[1] * ov)
    bo = (b[0] + e2[0] * ov + nrm[0] * ov, b[1] + e2[1] * ov + nrm[1] * ov)
    mo = (m[0] + nrm[0] * ov, m[1] + nrm[1] * ov)
    yl = y_eave - ov * rise / (L / 2)
    for (p, q, pb, qb) in (((ao, mo, a2, m2)), ((mo, bo, m2, b2))):
        yp = yl if p is ao else y_eave + rise
        yq = y_eave + rise if q is mo else yl
        quad = [(p[0], yp, -p[1]), (q[0], yq, -q[1]), (qb[0], yq if q is mo else y_eave, -qb[1]), (pb[0], yp if p is mo else y_eave, -pb[1])]
        mesh.face(roof_mat, quad[::-1])
        mesh.face(roof_mat, quad)
    # coping along the gable edges and a stone finial on the apex
    for p, q in ((a, m), (m, b)):
        yp = y_eave if p is a else y_eave + rise
        yq = y_eave + rise if q is m else y_eave
        pp = (p[0] + nrm[0] * 0.15, p[1] + nrm[1] * 0.15)
        qq = (q[0] + nrm[0] * 0.15, q[1] + nrm[1] * 0.15)
        mesh.face(trim_mat, [(pp[0], yp, -pp[1]), (qq[0], yq, -qq[1]), (qq[0], yq + 0.35, -qq[1]), (pp[0], yp + 0.35, -pp[1])])
    # close up: kneeler blocks where the coping meets the eaves
    for p, sgn in ((a, 1), (b, -1)):
        k0 = (p[0] + nrm[0] * 0.05, p[1] + nrm[1] * 0.05)
        mesh.detail.box(trim_mat, (k0[0] + e2[0] * sgn * 0.2 + nrm[0] * 0.1, k0[1] + e2[1] * sgn * 0.2 + nrm[1] * 0.1), e2, 0.32, 0.2,
                        y_eave - 0.35, y_eave + 0.45, top_mat=trim_mat, bottom=True)
    if finial:
        sq = [(m[0] + sx * 0.3, m[1] + sy * 0.3) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        mesh.prism(trim_mat, sq, y_eave + rise, y_eave + rise + 0.9)
        mesh.pyramid(trim_mat, sq, y_eave + rise + 0.9, y_eave + rise + 1.7)
    return y_eave + rise + 1.7


def lmb_castle_windows(mesh, recs, door_c, e2, nrm):
    """Close-up stonework for the Castle (facade pass): each painted three-light window gets a
    stone surround, stone mullions between its lights, a projecting sill and a hood mould with
    short returns (the photos' Tudor drip moulding); the entrance door gets planked leaves, iron
    strap hinges and a ring pull, and a stone step."""
    det = mesh.detail
    for (wl, y0, y1, band, nb, k) in recs:
        if band != B_TUDOR:
            continue
        rects = lmb_rects(wl, y0, y1, band, nb)
        per = len(WINDOWS.get(B_TUDOR) or ()) or 1
        for g in range(0, len(rects), per):
            grp = rects[g:g + per]
            u0, u1 = grp[0][0], grp[-1][1]
            ya, yb = min(r[2] for r in grp), max(r[3] for r in grp)
            wl.frame(det, "sand_trim", u0, u1, ya, yb, 0.1, 0.16)
            for r0, r1 in zip(grp, grp[1:]):
                wl.bar(det, "sand_trim", r0[1], r1[0], ya, yb, 0.16)
            wl.block(det, "sand_trim", u0 - 0.2, u1 + 0.2, ya - 0.24, ya - 0.1, 0.0, 0.26, "fudlr")
            wl.block(det, "sand_trim", u0 - 0.3, u1 + 0.3, yb + 0.1, yb + 0.28, 0.0, 0.26, "fudlr")
            for ua, ub in ((u0 - 0.3, u0 - 0.12), (u1 + 0.12, u1 + 0.3)):
                wl.block(det, "sand_trim", ua, ub, yb - 0.3, yb + 0.1, 0.0, 0.26, "fdlr")
    # the door: two planked leaves, strap hinges, a ring pull, a stone step
    a = (door_c[0] + nrm[0] * 0.16 - e2[0] * 0.8, door_c[1] + nrm[1] * 0.16 - e2[1] * 0.8)
    b = (door_c[0] + nrm[0] * 0.16 + e2[0] * 0.8, door_c[1] + nrm[1] * 0.16 + e2[1] * 0.8)
    wl = LmbWall(a, b, nrm)
    for k in range(1, 6):
        wl.bar(det, "lmb_rubber", 0.8 + (k - 3) * 0.27 - 0.015, 0.8 + (k - 3) * 0.27 + 0.015, 0.05, 2.85, 0.02)
    for y in (0.5, 2.2):
        for ua, ub in ((0.05, 0.6), (1.0, 1.55)):
            wl.block(det, "lmb_iron", ua, ub, y, y + 0.07, 0.0, 0.035, "fud")
    wl.block(det, "lmb_iron", 0.62, 0.72, 1.0, 1.12, 0.0, 0.06, "fudlr")
    wl.block(det, "sand_trim", -0.7, 2.3, -0.2, 0.0, 0.0, 0.55, "fulr")


def landmark_castle(mesh, b, ctx, rng, vols):
    """The Castle, Dahod Family Alumni Center (Chapman & Frazer, c. 1915; 225 Bay State Rd), rebuilt
    from Wikimedia Commons photos: a Tudor Revival mansion of buff Amherst sandstone, three storeys
    under steep grey-slate roofs with copper-green flashing; several steep cross gables with coped
    edges and stone finials; a square battlemented entrance tower with a Gothic arched doorway; three-
    light mullioned and transomed leaded windows with hood moulds; tall stone chimney stacks (and one
    red-brick stack at the back); and a raised terrace with a stone balustrade along the street.
    Warm light glows through the leaded windows in the evening."""
    v = vols[0]
    v.style = "gothic"
    v.top = 11.0
    v.levels = 3
    v.bands = (B_TUDOR, B_TUDOR, 4.8)
    v.tint = "facade_0"
    v.use = "venue"
    v.party = False
    v.door = False
    v.ground = True
    rings_o = [offset_ring(r, wall_out(v.top)) for r in v.rings]
    y_eave = v.top + roof_up(v.top)
    info, ys = build_walls(mesh, v, ctx, rings_o, -0.2, y_eave, {b.ref})
    tudor = lmb_storeys(v, ctx, rings_o, -0.2, y_eave, {b.ref})  # for the stone window surrounds (lmb_castle_windows)
    ctx.record(v.rings[0], 0.0, y_eave)
    ring_o = rings_o[0]
    centre, eu, ev, hu, hv = obb(ring_o)
    # stone string courses between storeys and a moulded eaves course
    n = len(ring_o)
    for i in range(n):
        a, bb = ring_o[i], ring_o[(i + 1) % n]
        if dist(a, bb) < 0.5:
            continue
        nrm = right_normal(a, bb)
        a2 = (a[0] + nrm[0] * 0.18, a[1] + nrm[1] * 0.18)
        b2 = (bb[0] + nrm[0] * 0.18, bb[1] + nrm[1] * 0.18)
        for y, hgt in ((ys[1], 0.3), (ys[2], 0.3), (y_eave, 0.5)):
            mesh.wall("sand_trim", a2, b2, y - hgt, y)
            mesh.face("sand_trim", [(a2[0], y, -a2[1]), (b2[0], y, -b2[1]), (bb[0], y, -bb[1]), (a[0], y, -a[1])])
    # steep slate roof (hipped, ridge along the longer axis) with a copper ridge
    v.roof_mat = "slate_grey"
    ridge = pitched_top(mesh, v, ring_o, y_eave, "hipped", rise=7.0)
    long_ax, half = (eu, hu) if hu >= hv else (ev, hv)
    for sgn in (-1, 1):
        pass
    mesh.box("copper_green", centre, long_ax, max(0.5, half - (min(hu, hv))), 0.22, ridge - 0.15, ridge + 0.12, top_mat="copper_green")
    top = ridge + 0.12
    # cross gables on every long-enough outer wall facing a street or the river (photos: 2-3 per side)
    fronts = street_edges(v, info, ctx, v.tags)
    front = fronts[0] if fronts else max(info, key=lambda e: e["L"])
    for e in sorted([e for e in info if e["outer"] and e["L"] > 5.5], key=lambda e: -e["L"])[:5]:
        L = e["L"]
        w = min(L * 0.6, 10.0)
        e2 = ((e["b"][0] - e["a"][0]) / L, (e["b"][1] - e["a"][1]) / L)
        t = 0.3 if e is front else 0.5
        c = (e["a"][0] + e2[0] * L * t, e["a"][1] + e2[1] * L * t)
        ga = (c[0] - e2[0] * w / 2 + e["n"][0] * 0.05, c[1] - e2[1] * w / 2 + e["n"][1] * 0.05)
        gb = (c[0] + e2[0] * w / 2 + e["n"][0] * 0.05, c[1] + e2[1] * w / 2 + e["n"][1] * 0.05)
        top = max(top, _gable(mesh, ga, gb, e["n"], y_eave, w * 1.0, 6.5, "sandstone", "slate_grey", "sand_trim"))
        # attic window in the gable
        wa = (c[0] - e2[0] * 1.0 + e["n"][0] * 0.1, c[1] - e2[1] * 1.0 + e["n"][1] * 0.1)
        wb = (c[0] + e2[0] * 1.0 + e["n"][0] * 0.1, c[1] + e2[1] * 1.0 + e["n"][1] * 0.1)
        tvb, tvt = band_v(B_TUDOR)
        mesh.wall("facade_0", wa, wb, y_eave + 0.5, y_eave + 2.6, (0.0, 1.0, tvb, tvt))
        tudor.append((LmbWall(wa, wb, e["n"]), y_eave + 0.5, y_eave + 2.6, B_TUDOR, 1, 3))
        light_windows(ctx, v, B_TUDOR, wa, wb, y_eave + 0.5, y_eave + 2.6, 1, e["n"], out=0.06, floor=3)
    # battlemented entrance tower on the street front, Gothic arched doorway
    a, bb, nrm = front["a"], front["b"], front["n"]
    L = front["L"]
    e2 = ((bb[0] - a[0]) / L, (bb[1] - a[1]) / L)
    tc = (a[0] + e2[0] * L * 0.72 + nrm[0] * 1.2, a[1] + e2[1] * L * 0.72 + nrm[1] * 1.2)
    ts = 3.4
    tring = oriented([(tc[0] + sx * ts * e2[0] + sy * ts * nrm[0], tc[1] + sx * ts * e2[1] + sy * ts * nrm[1])
                      for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    ty = y_eave + 2.5
    tvb, tvt = band_v(B_TUDOR)
    for i in range(4):
        p0, p1 = tring[i], tring[(i + 1) % 4]
        for k in range(3):
            mesh.wall("facade_0", p0, p1, ys[k] if k else -0.2, ys[k + 1] if k < 2 else ty, (0.0, 1.0, tvb, tvt))
            rn = right_normal(p0, p1)
            if k or rn[0] * nrm[0] + rn[1] * nrm[1] < 0.7:  # not behind the door
                tudor.append((LmbWall(p0, p1), ys[k] if k else -0.2, ys[k + 1] if k < 2 else ty, B_TUDOR, 1, k))
    mesh.flat("roof_dark", [tring], ty, True)
    rc = offset_ring(tring, 0.25)
    for i in range(4):
        p0, p1 = rc[i], rc[(i + 1) % 4]
        mesh.wall("sand_trim", p0, p1, ty - 0.4, ty + 0.5)
        Lq = dist(p0, p1)
        eq = ((p1[0] - p0[0]) / Lq, (p1[1] - p0[1]) / Lq)
        nq = right_normal(p0, p1)
        for m in range(4):
            c = (p0[0] + eq[0] * Lq * (m + 0.5) / 4 - nq[0] * 0.2, p0[1] + eq[1] * Lq * (m + 0.5) / 4 - nq[1] * 0.2)
            mesh.box("sand_trim", c, eq, 0.45, 0.2, ty + 0.5, ty + 1.3)
    top = max(top, ty + 1.3)
    door_c = (tc[0] + nrm[0] * (ts + 0.08), tc[1] + nrm[1] * (ts + 0.08))
    mesh.box("sand_trim", door_c, e2, 1.3, 0.12, -0.2, 3.6, top_mat="sand_trim")
    mesh.box("door", (door_c[0] + nrm[0] * 0.1, door_c[1] + nrm[1] * 0.1), e2, 0.8, 0.06, 0.0, 2.9, top_mat="door")
    sq = [(door_c[0] + nrm[0] * 0.18 + e2[0] * dx, door_c[1] + nrm[1] * 0.18 + e2[1] * dx) for dx in (-0.8, 0.8)]
    mesh.face("door", [(sq[0][0], 2.9, -sq[0][1]), (sq[1][0], 2.9, -sq[1][1]), ((sq[0][0] + sq[1][0]) / 2, 3.5, -(sq[0][1] + sq[1][1]) / 2)])
    lmb_castle_windows(mesh, tudor, door_c, e2, nrm)
    # chimney stacks: tall stone stacks with pots, one red-brick stack at the back
    stacks = [(0.55, 0.6, "sandstone"), (-0.5, 0.3, "sandstone"), (0.1, -0.7, "chimney_brick")]
    for su, sv, mat in stacks:
        c = (centre[0] + eu[0] * su * hu + ev[0] * sv * hv, centre[1] + eu[1] * su * hu + ev[1] * sv * hv)
        mesh.box(mat, c, eu, 0.9, 0.55, y_eave, ridge + 2.6, top_mat="sand_trim")
        # close up: a stone band round the stack where it clears the ridge
        mesh.detail.box("sand_trim", c, eu, 0.98, 0.63, ridge + 0.5, ridge + 0.75, top_mat="sand_trim", bottom=True)
        mesh.box("sand_trim", c, eu, 1.05, 0.7, ridge + 2.0, ridge + 2.3, top_mat="sand_trim")
        for k in (-0.45, 0.0, 0.45):
            mesh.box("chimney_brick", (c[0] + eu[0] * k, c[1] + eu[1] * k), eu, 0.13, 0.13, ridge + 2.6, ridge + 3.3)
        top = max(top, ridge + 3.3)
    # raised terrace with a stone balustrade along the street front
    ta = (a[0] + nrm[0] * 0.3, a[1] + nrm[1] * 0.3)
    tb = (bb[0] + nrm[0] * 0.3, bb[1] + nrm[1] * 0.3)
    depth = 4.5
    terr = oriented([ta, tb, (tb[0] + nrm[0] * depth, tb[1] + nrm[1] * depth), (ta[0] + nrm[0] * depth, ta[1] + nrm[1] * depth)])
    mesh.prism("sandstone", terr, -0.2, 1.5, top_mat="roof_gravel")
    ea, eb = (ta[0] + nrm[0] * depth, ta[1] + nrm[1] * depth), (tb[0] + nrm[0] * depth, tb[1] + nrm[1] * depth)
    mesh.wall("sand_trim", ea, eb, 1.5, 1.65)
    k = int(L / 0.35)
    for m in range(k + 1):
        c = (ea[0] + (eb[0] - ea[0]) * m / k - nrm[0] * 0.1, ea[1] + (eb[1] - ea[1]) * m / k - nrm[1] * 0.1)
        mesh.box("sand_trim", c, e2, 0.07, 0.07, 1.65, 2.35)
    mesh.box("sand_trim", ((ea[0] + eb[0]) / 2 - nrm[0] * 0.1, (ea[1] + eb[1]) / 2 - nrm[1] * 0.1), e2, L / 2, 0.16, 2.35, 2.5, top_mat="sand_trim")
    for p_ in (ea, eb):
        mesh.box("sandstone", (p_[0] - nrm[0] * 0.1, p_[1] - nrm[1] * 0.1), e2, 0.3, 0.3, 1.5, 2.8, top_mat="sand_trim")
    return top


def landmark_garage(mesh, b, ctx, rng, vols):
    """Langsam Garage (278 Babcock St): one level, partly below grade, with New Balance Field on its
    roof deck (~3.5 m up) behind a ~0.9 m parapet. The deck is left plain for the field layer."""
    top = 0
    for v in vols:
        v.top = 3.5 - ROOF_UP
        v.levels = 1
        v.style = "concrete"
        v.bands = (B_GARAGE, B_GARAGE, 6.0)
        v.door = False
        v.mech = False
        v.cornice = False
        v.parapet = 0.9
        v.use = "none"
        v.roof_mat = "roof_gravel"
        top = max(top, build_volume(mesh, v, ctx, {b.ref}, rng))
        lmb_garage_detail(mesh, v)
    return top


def lmb_garage_detail(mesh, v):
    """Close-up pieces for the Langsam Garage (facade pass): a projecting concrete deck edge
    with a drip line at the field level, a precast coping on the parapet, and a steel railing of
    posts and two rails on it round the open (non-party) edges. Where the ramps are is not in the
    survey, so none is drawn."""
    det = mesh.detail
    y_deck = v.top + roof_up(v.top)
    y_par = y_deck + v.parapet
    rings_o = [offset_ring_var(r, [-SHARED_INSET if f[2] else wall_out(v.top) for f in fl])
               for r, fl in zip(v.rings, v.edges)]
    for ro, fl in zip(rings_o, v.edges):
        n = len(ro)
        for i in range(n):
            if fl[i][0]:
                continue
            wl = LmbWall(ro[i], ro[(i + 1) % n])
            if wl.L < 0.5:
                continue
            wl.block(det, "trim_concrete", -0.05, wl.L + 0.05, y_deck - 0.35, y_deck, 0.0, 0.2, "fud")
            wl.block(det, "lmb_precast", -0.05, wl.L + 0.05, y_par, y_par + 0.08, -0.3, 0.06, "fud")
            k = max(1, round(wl.L / 2.4))
            for m in range(k + 1):
                u = min(max(wl.L * m / k, 0.04), wl.L - 0.04)
                wl.block(det, "lmb_steel", u - 0.03, u + 0.03, y_par + 0.08, y_par + 1.1, -0.18, -0.12, "flr")
            for y in (y_par + 0.55, y_par + 1.05):
                wl.block(det, "lmb_steel", 0.0, wl.L, y, y + 0.05, -0.19, -0.11, "fud")


def _ray_hit(ring, p, d, max_t=400.0):
    """Distance along the unit ray p + t*d to the first edge of the ring (max_t if none)."""
    best = max_t
    n = len(ring)
    for i in range(n):
        a, c = ring[i], ring[(i + 1) % n]
        ex, ey = c[0] - a[0], c[1] - a[1]
        den = d[0] * ey - d[1] * ex
        if abs(den) < 1e-12:
            continue
        wx, wy = a[0] - p[0], a[1] - p[1]
        t = (wx * ey - wy * ex) / den
        s = (wx * d[1] - wy * d[0]) / den
        if 1e-6 < t < best and 0.0 <= s <= 1.0:
            best = t
    return best


def convex_hull(pts):
    """Counter-clockwise convex hull (monotone chain)."""
    pts = sorted(set(pts))
    if len(pts) < 3:
        return pts

    def half(seq):
        out = []
        for p in seq:
            while len(out) >= 2 and ((out[-1][0] - out[-2][0]) * (p[1] - out[-2][1]) - (out[-1][1] - out[-2][1]) * (p[0] - out[-2][0])) <= 0:
                out.pop()
            out.append(p)
        return out
    lower, upper = half(pts), half(reversed(pts))
    return lower[:-1] + upper[:-1]


def _face_up(mesh, mat, pts):
    """A planar quad / polygon, wound so it faces up (or towards +y-ish for steep ones)."""
    nx = ny = nz = 0.0
    n = len(pts)
    for i in range(n):
        x1, y1, z1 = pts[i]
        x2, y2, z2 = pts[(i + 1) % n]
        ny += (z1 - z2) * (x1 + x2)
    mesh.face(mat, pts if ny >= 0 else pts[::-1])


FT = 0.3048
# Fenway Park's home plate (its back point, where the foul lines meet) and the bearing from there
# to centre field. Fitted to the OSM outline with the park's real dimensions: 310 ft down the
# left-field line to the Green Monster, 302 ft down the right-field line to Pesky's Pole, 390 ft
# to centre field.
FENWAY_HOME = (-71.097761, 42.346236)
FENWAY_CF_BEARING = 43.8
# The light towers: (lng, lat of the mast, top of its lamp bank in metres, lamp heads across,
# rows, foot of the mast or None for the stand's roof). SEVEN (NRHP 12000069, READ; b5 chunk 5),
# with four or five rows of lamps: two heavy stanchions standing in the Lansdowne Street sidewalk
# under the overhang behind the Green Monster, rising above the left-field seats (READ; lower than
# the rest, ESTIMATE), one behind the centre-field bleachers (it carries the pitch clock), one over
# the right-field grandstand and three on the grandstand roof down the lines (positions ESTIMATE;
# none straight behind home plate, where it would stand in the view from behind the plate).
FENWAY_LIGHTS = [
    (-71.0975094, 42.3471401, 38.0, 8, 4, 0.0),   # Lansdowne St sidewalk, left field
    (-71.0971809, 42.3471401, 38.0, 8, 4, 0.0),   # Lansdowne St sidewalk, left-centre
    (-71.096098, 42.346879, 42.0, 8, 4, None),    # behind the bleachers
    (-71.096366, 42.346151, 36.0, 6, 4, None),    # right-field grandstand
    (-71.097400, 42.345808, 40.0, 8, 5, None),    # roof, first-base side
    (-71.098410, 42.346313, 40.0, 8, 5, None),    # roof, third-base side
    (-71.098300, 42.346807, 40.0, 8, 4, None),    # roof, third base towards left field
]
# Lansdowne Street (b5 chunk 5, READ): at the sidewalk a brick wall with louvred openings, a
# metal-framed wall above, and behind the Monster a steel seating structure cantilevered over the
# sidewalk (the OSM outline's strip north of the wall line); no green wall shows from outside, only
# blank (backlit) advertising panels on top of the left-field seats.
FENWAY_LANSDOWNE = "Lansdowne Street"
FENWAY_OVERHANG = 8.0           # underside of the cantilevered seating structure (m), ESTIMATE
FENWAY_POST = 3.3               # steel posts of the metal-framed wall
FENWAY_PANELS = (1.6, 5.2, 7.5, 1.0)   # ad panels on the Monster seats: bottom and top over the stand roof, width, gap
# When the floodlights burn, on the lit mesh's 12..36 h axis: from late afternoon (the layer's
# daylight fade keeps them dark until dusk) to 11:30 PM, when a night game has let out.
FENWAY_LIGHTS_ON = (15.0, 23.5)


def _face_toward(mesh, mat, pts, want, uvs=None):
    """mesh.face, wound so the face's normal points along `want` (glTF axes)."""
    nx = ny = nz = 0.0
    n = len(pts)
    for i in range(n):
        x1, y1, z1 = pts[i]
        x2, y2, z2 = pts[(i + 1) % n]
        nx += (y1 - y2) * (z1 + z2)
        ny += (z1 - z2) * (x1 + x2)
        nz += (x1 - x2) * (y1 + y2)
    mesh.face(mat, pts if nx * want[0] + ny * want[1] + nz * want[2] >= 0 else pts[::-1], uvs)


def _clip_half(poly, nrm, origin, d):
    """Sutherland-Hodgman: the part of poly where (p - origin) . nrm >= d."""
    def side(p):
        return (p[0] - origin[0]) * nrm[0] + (p[1] - origin[1]) * nrm[1] - d
    out = []
    for i in range(len(poly)):
        a, c = poly[i - 1], poly[i]
        sa, sc = side(a), side(c)
        if (sa >= 0) != (sc >= 0):
            t = sa / (sa - sc)
            out.append((a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t))
        if sc >= 0:
            out.append(c)
    return [p for i, p in enumerate(out) if dist(p, out[i - 1]) > 1e-6]


def _ballpark_home(ctx, F):
    """Home plate and the unit vector from it towards centre field (local metres)."""
    hp = ctx.frame.to_local(*FENWAY_HOME)
    b = math.radians(FENWAY_CF_BEARING)
    if poly_contains([F], hp):
        return hp, (math.sin(b), math.cos(b))
    # Some other outline (OSM redrawn): home in the field's south-west corner, the diamond
    # pointing out between the foul poles.
    home = min(F, key=lambda p: p[0] + p[1])
    lf = max(F, key=lambda p: p[1] - p[0])
    rf = max(F, key=lambda p: p[0] - p[1])
    ax = ((lf[0] - home[0]) / dist(home, lf) + (rf[0] - home[0]) / dist(home, rf),
          (lf[1] - home[1]) / dist(home, lf) + (rf[1] - home[1]) / dist(home, rf))
    ax = (ax[0] / math.hypot(*ax), ax[1] / math.hypot(*ax))
    return (home[0] + ax[0] * 17.0, home[1] + ax[1] * 17.0), ax


def _floodlight(mesh, lit, q, base, top, aim, cols, rows):
    """A light tower: a steel mast from `base` and at its head a bank of cols x rows floodlights
    (white lenses on a dark frame), tilted down at the field towards `aim`. The lenses are also
    lit-mesh quads on the FENWAY_LIGHTS_ON schedule, facing the field like the real lamps (from
    behind, a bank is dark). Returns the bank's centre (x, y, height) for the app's glow."""
    L = dist(q, aim) or 1.0
    u = ((aim[0] - q[0]) / L, (aim[1] - q[1]) / L)
    e = (-u[1], u[0])
    pitch, rim = 0.95, 0.2
    hw, hh = cols * pitch / 2 + rim, rows * pitch / 2 + rim
    yc = top - hh
    tilt = min(0.7, max(0.25, math.atan2(yc, L)))  # aimed at the field: 14-40 degrees down
    c = (q[0] + u[0] * 0.8, q[1] + u[1] * 0.8)  # the bank hangs in front of the mast
    nrm = (u[0] * math.cos(tilt), -math.sin(tilt), u[1] * math.cos(tilt))  # (east, up, north)
    up = (u[0] * math.sin(tilt), math.cos(tilt), u[1] * math.sin(tilt))

    def P(a, b, d):
        return (c[0] + e[0] * a + up[0] * b + nrm[0] * d, yc + up[1] * b + nrm[1] * d,
                -(c[1] + e[1] * a + up[2] * b + nrm[2] * d))

    def g(v, k=1.0):  # (east, up, north) -> glTF axes
        return (v[0] * k, v[1] * k, -v[2] * k)
    mesh.box("trim_metal", q, u, 0.45, 0.45, base, yc + 0.2)
    D = -0.4  # the frame's depth
    for pts, want in (([P(-hw, -hh, 0), P(hw, -hh, 0), P(hw, hh, 0), P(-hw, hh, 0)], g(nrm)),
                      ([P(-hw, -hh, D), P(hw, -hh, D), P(hw, hh, D), P(-hw, hh, D)], g(nrm, -1)),
                      ([P(-hw, hh, 0), P(hw, hh, 0), P(hw, hh, D), P(-hw, hh, D)], g(up)),
                      ([P(-hw, -hh, 0), P(hw, -hh, 0), P(hw, -hh, D), P(-hw, -hh, D)], g(up, -1)),
                      ([P(hw, -hh, 0), P(hw, hh, 0), P(hw, hh, D), P(hw, -hh, D)], (e[0], 0.0, -e[1])),
                      ([P(-hw, -hh, 0), P(-hw, hh, 0), P(-hw, hh, D), P(-hw, -hh, D)], (-e[0], 0.0, e[1]))):
        _face_toward(mesh, "trim_metal", pts, want)
    lens = 0.75
    sched = [FENWAY_LIGHTS_ON] * 4
    for i in range(cols):
        a0 = -hw + rim + i * pitch + (pitch - lens) / 2
        for j in range(rows):
            b0 = -hh + rim + j * pitch + (pitch - lens) / 2
            for target, mat, d, uvs in ((mesh, "trim_white", 0.05, None), (lit, "lit_neutral", 0.09, sched)):
                if target is not None:
                    _face_toward(target, mat, [P(a0, b0, d), P(a0 + lens, b0, d), P(a0 + lens, b0 + lens, d), P(a0, b0 + lens, d)],
                                 g(nrm), uvs)
    return (c[0] + nrm[0] * 1.0, c[1] + nrm[2] * 1.0, yc + nrm[1] * 1.0)


def _ballpark_field(mesh, F, hp, ax):
    """The playing field, in flat layers 12 cm apart so nothing z-fights: mown stripes over the
    whole field; the warning track and the infield dirt; the infield grass; the home-plate circle
    and the mound; then the chalk lines, bases and plate. Real sizes (MLB rules): bases 90 ft
    apart, the rubber 60 ft 6 in from home, the infield arc 95 ft from the rubber, a 26 ft circle
    round home plate, an 18 ft mound 10 in high, 6 x 4 ft batter's boxes. The chalk lines are
    drawn wider than the real 4 in so they hold up at map zooms. F: the field's edge, stands on
    its left (its closing edge is the bullpen gap)."""
    pp = (-ax[1], ax[0])  # across the diamond, towards third base
    r2 = math.sqrt(2.0)

    def at(s, t):  # s along the line to centre field, t towards third base, from home plate
        return (hp[0] + ax[0] * s + pp[0] * t, hp[1] + ax[1] * s + pp[1] * t)

    def flat(mat, st, y):
        mesh.flat(mat, [oriented([at(s, t) for s, t in st], True)], y, True)

    def circle(cs, r, k):
        return [(cs + r * math.cos(2 * math.pi * i / k), r * math.sin(2 * math.pi * i / k)) for i in range(k)]
    Y_GRASS, Y_DIRT, Y_INFIELD, Y_CIRCLE, Y_LINE = 0.1, 0.22, 0.34, 0.46, 0.58
    field = oriented(F, True)
    # Mown stripes 5 m wide, parallel to the line from home plate to centre field.
    ts = [(p[0] - hp[0]) * pp[0] + (p[1] - hp[1]) * pp[1] for p in field]
    W = 5.0
    for i in range(math.floor(min(ts) / W - 0.5), math.ceil(max(ts) / W + 0.5) + 1):
        stripe = _clip_half(_clip_half(field, pp, hp, (i - 0.5) * W), (-pp[0], -pp[1]), hp, -(i + 0.5) * W)
        if len(stripe) >= 3:
            mesh.flat("grass" if i % 2 == 0 else "roof_green", [oriented(stripe, True)], Y_GRASS, True)
    # The warning track: 15 ft of dirt along the walls and the stands.
    n = len(F)
    rn = [right_normal(F[k], F[k + 1]) for k in range(n - 1)]  # into the field
    inner = []
    for k in range(n):
        nb = [rn[j] for j in (k - 1, k) if 0 <= j < n - 1]
        mx, my = sum(v[0] for v in nb), sum(v[1] for v in nb)
        ml = math.hypot(mx, my) or 1.0
        mx, my = mx / ml, my / ml
        sc = 15 * FT / max(0.5, mx * nb[0][0] + my * nb[0][1])
        inner.append((F[k][0] + mx * sc, F[k][1] + my * sc))
    for k in range(n - 1):
        if dist(F[k], F[k + 1]) > 1.0:
            _face_up(mesh, "fin_rust", [(p[0], Y_DIRT, -p[1]) for p in (F[k], F[k + 1], inner[k + 1], inner[k])])
    # Infield dirt: the 95 ft arc round the rubber from foul line to foul line, and the base
    # paths, 3 ft either side of the lines.
    rub, R, off, B = 60.5 * FT, 95 * FT, 3 * FT, 90 * FT / r2
    c0 = off * off + r2 * rub * off + rub * rub - R * R
    d = (r2 * rub + math.sqrt(2 * rub * rub - 4 * c0)) / 2  # where the 1B path's outer edge meets the arc
    e1 = ((d - off) / r2, -(d + off) / r2)
    a1 = math.atan2(e1[1], e1[0] - rub)
    arc = [(rub + R * math.cos(a1 - 2 * a1 * i / 24), R * math.sin(a1 - 2 * a1 * i / 24)) for i in range(25)]
    flat("fin_rust", [(-off * r2, 0.0)] + arc, Y_DIRT)
    # Infield grass: the square inside the base paths.
    g = B - off * r2
    flat("grass", [(B - g, 0.0), (B, -g), (B + g, 0.0), (B, g)], Y_INFIELD)
    # The dirt circle round home plate, and the mound (rising 10 in to a flat top) with the rubber.
    flat("fin_rust", circle(0.216, 13 * FT, 24), Y_CIRCLE)
    mound, table = circle(59 * FT, 9 * FT, 16), circle(59 * FT, 0.9, 16)
    for i in range(16):
        quad = [at(*mound[i - 1]), at(*mound[i]), at(*table[i]), at(*table[i - 1])]
        _face_up(mesh, "fin_rust", [(p[0], y, -p[1]) for p, y in zip(quad, (Y_CIRCLE, Y_CIRCLE, Y_CIRCLE + 0.25, Y_CIRCLE + 0.25))])
    flat("fin_rust", table, Y_CIRCLE + 0.25)
    flat("trim_white", [(rub, -FT), (rub + 0.5 * FT, -FT), (rub + 0.5 * FT, FT), (rub, FT)], Y_CIRCLE + 0.27)

    # Chalk: the foul lines out to the poles, the batter's and catcher's boxes.
    def line(s0, t0, s1, t1, w):
        L = math.hypot(s1 - s0, t1 - t0) or 1.0
        ns, nt = -(t1 - t0) / L * w / 2, (s1 - s0) / L * w / 2
        flat("trim_white", [(s0 - ns, t0 - nt), (s1 - ns, t1 - nt), (s1 + ns, t1 + nt), (s0 + ns, t0 + nt)], Y_LINE)
    s0, s1 = 0.216 - 3 * FT, 0.216 + 3 * FT
    catcher = 43 / 24 * FT  # half of the catcher's box, 43 in wide
    for side in (1, -1):  # third base, first base
        u = ((ax[0] + side * pp[0]) / r2, (ax[1] + side * pp[1]) / r2)
        reach = _ray_hit(field, hp, u)
        if reach < 200:
            line(0.0, 0.0, reach / r2, side * reach / r2, 0.2)
        ti, to = side * 0.368, side * (0.368 + 4 * FT)
        for q in ((s0, ti, s1, ti), (s1, ti, s1, to), (s1, to, s0, to), (s0, to, s0, ti)):
            line(*q, 0.12)
        line(s0, side * catcher, s0 - 8 * FT, side * catcher, 0.12)
    line(s0 - 8 * FT, -catcher, s0 - 8 * FT, catcher, 0.12)
    # Bases (18 in bags; first and third inside the diamond's corners) and home plate.
    inset = 9 * 0.0254 * r2
    side_dir = ((ax[0] - pp[0]) / r2, (ax[1] - pp[1]) / r2)
    for s, t in ((B, -B + inset), (2 * B, 0.0), (B, B - inset)):
        mesh.box("trim_white", at(s, t), side_dir, 9 * 0.0254, 9 * 0.0254, Y_DIRT, Y_LINE + 0.06)
    flat("trim_white", [(0.0, 0.0), (0.216, -0.216), (0.432, -0.216), (0.432, 0.216), (0.216, 0.216)], Y_LINE + 0.06)


def _complement(gaps):
    """The spans of 0..1 outside the (sorted, possibly touching) gaps."""
    out, f = [], 0.0
    for g0, g1 in sorted(gaps):
        if g0 > f:
            out.append((f, g0))
        f = max(f, g1)
    if f < 1.0:
        out.append((f, 1.0))
    return out


def _ballpark_lansdowne(ctx, outline, outline_o):
    """Edges of the outline on Lansdowne Street (facing it, within 15 m of it), and of those the
    overhang fronts: a long edge whose neighbours are short jogs back from the street, so the
    strip between it and the wall line behind is the sidewalk under the cantilevered seats."""
    on = len(outline)
    lans, over = set(), set()
    for i in range(on):
        a, c = outline[i], outline[(i + 1) % on]
        if dist(a, c) < 0.5:
            continue
        n = right_normal(a, c)
        mid = ((a[0] + c[0]) / 2, (a[1] + c[1]) / 2)
        if n[1] > 0.7 and ctx.nearest_street(mid, FENWAY_LANSDOWNE)[0] < 15.0:
            lans.add(i)
    for i in sorted(lans):
        p, nx = (i - 1) % on, (i + 1) % on
        a, c = outline[i], outline[nx]
        if dist(a, c) < 20.0 or dist(outline[p], a) > 6.0 or dist(c, outline[(i + 2) % on]) > 6.0:
            continue
        n = right_normal(a, c)
        back0 = (outline[p][0] - a[0]) * n[0] + (outline[p][1] - a[1]) * n[1]
        back1 = (outline[(i + 2) % on][0] - c[0]) * n[0] + (outline[(i + 2) % on][1] - c[1]) * n[1]
        if back0 < -1.5 and back1 < -1.5:
            over.add(i)
            lans.update((p, nx))
    return lans, over


def _ballpark_lansdowne_walls(mesh, ctx, outline_o, lans, over, ys, H, facade):
    """Lansdowne Street: brick and louvres at the sidewalk, a metal-framed wall above (dark steel
    behind light posts), and the overhang: its jogs and front from FENWAY_OVERHANG up, a steel
    underside over the sidewalk, and blank advertising panels on the seats over it (lit after dark,
    facing the field)."""
    on = len(outline_o)
    Y_O = FENWAY_OVERHANG
    jogs = {j for i in over for j in ((i - 1) % on, (i + 1) % on)}
    bv0, bv1 = band_v(B_WEST_2)

    def framed(a, c, y0, y1):  # the metal-framed wall: dark steel, light posts
        L = dist(a, c)
        mesh.wall("west_steel", a, c, y0, y1)
        if L < 2.0:
            return
        eu = ((c[0] - a[0]) / L, (c[1] - a[1]) / L)
        n = right_normal(a, c)
        k = max(1, round(L / FENWAY_POST))
        for m in range(k + 1):
            t = m / k
            p = (a[0] + (c[0] - a[0]) * t + n[0] * 0.12, a[1] + (c[1] - a[1]) * t + n[1] * 0.12)
            mesh.box("trim_metal", p, eu, 0.14, 0.12, y0, y1)
        mesh.box("trim_metal", ((a[0] + c[0]) / 2 + n[0] * 0.12, (a[1] + c[1]) / 2 + n[1] * 0.12), eu, L / 2, 0.12, y1 - 0.3, y1)

    def base(a, c, y1):  # brick with louvred openings
        L = dist(a, c)
        uv = (0.0, float(max(1, round(L / 3.3))), bv0, bv1) if L > 1.8 else (BLANK_U[0], BLANK_U[1], bv0, bv1)
        mesh.wall(facade, a, c, ys[0], y1, uv)
        mesh.wall("trim_stone", a, c, y1 - 0.25, y1 + 0.05)
        if L > 1.8:  # close up: stone surrounds round the painted louvres (px 14-50 and 78-114, rows 9-47)
            wl, nb, h = LmbWall(a, c), int(uv[1]), y1 - ys[0]
            for i in range(nb):
                for x0, x1 in ((14, 50), (78, 114)):
                    u0, u1 = L * (i + x0 / TEX_W) / nb, L * (i + x1 / TEX_W) / nb
                    wl.frame(mesh.detail, "trim_stone", u0, u1, y1 - h * 47 / BAND_H, y1 - h * 9 / BAND_H, 0.08, 0.1)

    for i in sorted(lans):
        a, c = outline_o[i], outline_o[(i + 1) % on]
        if dist(a, c) < 0.05:
            continue
        if i in jogs:
            mesh.wall("west_steel", a, c, Y_O, H)
        elif i in over:
            mesh.wall("west_steel", a, c, Y_O, H + 1.1)
        else:
            base(a, c, ys[1])
            framed(a, c, ys[1], H - 0.7)
            mesh.wall("trim_metal", a, c, H - 0.7, H)
    for i in sorted(over):
        p0, a, c, p3 = outline_o[(i - 1) % on], outline_o[i], outline_o[(i + 1) % on], outline_o[(i + 2) % on]
        # the wall line behind the sidewalk, under the overhang
        base(p0, p3, ys[1])
        framed(p0, p3, ys[1], Y_O)
        mesh.flat("west_steel", [oriented([p0, a, c, p3], True)], Y_O, False)
        # blank advertising panels on posts along the back of the Monster seats
        L = dist(a, c)
        eu = ((c[0] - a[0]) / L, (c[1] - a[1]) / L)
        n = right_normal(a, c)
        y0, y1, w, gap = H + FENWAY_PANELS[0], H + FENWAY_PANELS[1], FENWAY_PANELS[2], FENWAY_PANELS[3]
        k = int((L - 2.0 + gap) // (w + gap))
        if k < 1:
            continue
        s0 = (L - k * w - (k - 1) * gap) / 2
        for m in range(k):
            t0, t1 = s0 + m * (w + gap), s0 + m * (w + gap) + w
            q0 = (a[0] + eu[0] * t0 - n[0] * 0.6, a[1] + eu[1] * t0 - n[1] * 0.6)
            q1 = (a[0] + eu[0] * t1 - n[0] * 0.6, a[1] + eu[1] * t1 - n[1] * 0.6)
            mesh.wall("west_panel", q0, q1, y0, y1)
            mesh.wall("west_panel", q1, q0, y0, y1)
            for q in (q0, q1):
                mesh.box("trim_metal", q, eu, 0.1, 0.1, H + 1.1, y0)
            if ctx.lit is not None:  # backlit, facing the field
                _lit_quad(ctx, q1, q0, (-n[0], -n[1]), 0.06, 0.02, 0.98, y0 + 0.1, y1 - 0.1, "lit_neutral", [FENWAY_LIGHTS_ON])


def landmark_ballpark(mesh, b, ctx, rng, vols):
    """Fenway Park (1912), modest. OSM maps the stands as one ring wrapped round the field (open to
    the outside through a narrow gap in right-centre). From the field's edge a raked seating bowl
    (green seats, a concourse aisle) climbs from the padded wall to the concourse roof at 11.5 m;
    where the stand is too thin for seats (left field, along Lansdowne Street) the bowl is a sheer
    wall instead: the Green Monster, 37 ft (11.3 m). The deep grandstands behind home plate and down
    the lines carry a roofed upper deck (suites and press box under an overhanging metal roof).
    Seven light towers (FENWAY_LIGHTS) stand on that roof, behind the bleachers and in the Lansdowne
    Street sidewalk, their floodlights lit after dark. Outside: red brick, three storeys, the ground
    floor arcaded; on Lansdowne Street brick and louvres, open steel and the seats cantilevered over
    the sidewalk (_ballpark_lansdowne_walls); the upper deck metal-clad with glass bays. The field is a real-size diamond from home plate (FENWAY_HOME) in the south-west
    corner, centre field to the north-east (_ballpark_field).
    Mapbox Standard draws its own (white) Fenway Park; the manifest's `clip` hides it. The
    manifest's `floodlights` give the app the lamps' glow points, their schedule and the field."""
    b.name = b.name or "Fenway Park"
    ring = local_rings(ctx.frame, *b.rings_ll[0])[0]
    n = len(ring)
    H, H_UP, WALL_H = 11.5, 20.5, 1.2
    dirs = [(math.cos(k * math.pi / 12), math.sin(k * math.pi / 12)) for k in range(24)]
    # 1. Edges facing the field: every ray ahead lands on the stands again, most of them far away
    #    (the gap between the bleachers and the right-field deck has only very short ones).
    field = []
    for i in range(n):
        a, c = ring[i], ring[(i + 1) % n]
        nrm = right_normal(a, c)
        mid = ((a[0] + c[0]) / 2, (a[1] + c[1]) / 2)
        probe = (mid[0] + nrm[0], mid[1] + nrm[1])
        ahead = sorted(_ray_hit(ring, probe, d) for d in dirs if d[0] * nrm[0] + d[1] * nrm[1] > 0.05)
        field.append(dist(a, c) > 0.3 and ahead[-1] < 400 and ahead[len(ahead) // 2] > 8)
    best, run = [], []
    for i in list(range(n)) * 2:
        run = run + [i] if field[i] else []
        if len(best) < len(run) <= n - 2:
            best = list(run)
    if len(best) < 3:  # not a bowl after all: a plain block
        top = 0
        for v in vols:
            top = max(top, build_volume(mesh, v, ctx, {b.ref}, rng))
        return top
    F = [ring[i] for i in best] + [ring[(best[-1] + 1) % n]]           # field edge, stands on its left
    inner = set(best[1:])
    outline = [ring[i] for i in range(n) if i not in inner]           # stands + field (the gap closed)
    chord = (F[0], F[-1])                                              # across the field's mouth
    m = len(F)
    rn = [right_normal(F[k], F[k + 1]) for k in range(m - 1)]          # into the field
    # 2. Per field-edge vertex: the way into the stands, how deep the stand is, the seats' depth.
    into, slant, thick = [], [], []
    for k in range(m):
        e = [rn[j] for j in (k - 1, k) if 0 <= j < m - 1]
        sx, sy = -sum(v[0] for v in e), -sum(v[1] for v in e)
        L = math.hypot(sx, sy) or 1.0
        u = (sx / L, sy / L)
        into.append(u)
        slant.append(1.0 / max(0.6, -(u[0] * e[-1][0] + u[1] * e[-1][1])))
        thick.append(_ray_hit(ring, (F[k][0] + u[0] * 0.05, F[k][1] + u[1] * 0.05), u))
    seg = [dist(F[k], F[k + 1]) for k in range(m - 1)]

    def smooth(d, cap):
        d[0] = d[-1] = 0.0
        for _ in range(4):
            for k in range(1, m - 1):
                d[k] = min(d[k], d[k - 1] + cap * seg[k - 1], d[k + 1] + cap * seg[k])
        return d

    def push(base, d, sign=1.0):
        pts = []
        for k in range(m):
            dk = d[k]
            while True:
                p = (base[k][0] + into[k][0] * dk * slant[k] * sign, base[k][1] + into[k][1] * dk * slant[k] * sign)
                if dk <= 0.0 or poly_contains([outline], p):
                    break
                dk = dk * 0.5 if dk > 0.5 else 0.0
            d[k] = dk
            pts.append(p)
        return pts
    depth = smooth([0.0 if t < 14 else min(30.0, 0.62 * t) for t in thick], 0.8)
    back = push(F, depth)  # back of the seats, at the concourse roof
    # the hole's two ends sit just inside the field, so it never touches the outline
    for k, j in ((0, 0), (m - 1, m - 2)):
        back[k] = (F[k][0] + rn[j][0] * 0.3, F[k][1] + rn[j][1] * 0.3)
    width = smooth([min(14.0, t - d - 8.0) if t >= 40 else 0.0 for t, d in zip(thick, depth)], 0.6)
    width = [w if w > 1.0 else 0.0 for w in width]
    rear = push(back, width)  # back of the upper deck
    facade = f"facade_{h32(b.ref) % len(FACADE_TINTS)}"
    # 3. Outside: red brick, an arcaded ground floor, two storeys of windows, a stone cornice.
    ys = [-0.2, 4.4, 8.0, H - 0.7]
    on = len(outline)
    outline_o = offset_ring_var(outline, [0.0 if {outline[i], outline[(i + 1) % on]} == set(chord) else WALL_OUT
                                          for i in range(on)])
    lans, over = _ballpark_lansdowne(ctx, outline, outline_o)
    fen_recs = []
    for i in range(on):
        if {outline[i], outline[(i + 1) % on]} == set(chord) or i in lans:
            continue
        a, c = outline_o[i], outline_o[(i + 1) % on]
        L = dist(a, c)
        if L < 0.05:
            continue
        u0, u1 = (0.0, float(max(1, round(L / 3.3)))) if L > 1.8 else BLANK_U
        for k, band in enumerate((B_BRICK_GROUND, B_BRICK, B_BRICK)):
            vb, vt = band_v(band)
            mesh.wall(facade, a, c, ys[k], ys[k + 1], (u0, u1, vb, vt))
            if u0 == 0.0:
                fen_recs.append((LmbWall(a, c), ys[k], ys[k + 1], band, int(u1), k))
        mesh.wall("trim_stone", a, c, H - 0.7, H)
    # close up, only on the street walls a player walks past: white frames with their mullions
    # and stone heads on the ground storey, sills on the first floor, a granite water table
    lmb_windows(mesh.detail, fen_recs, "trim_white", "trim_stone", full=1, upper="sill", head_mat="trim_stone", upto=2)
    for (wl, y0, y1, band, nb, k) in fen_recs:
        if k == 0:
            wl.block(mesh.detail, "trim_stone", 0.0, wl.L, -0.2, 0.45, 0.0, 0.12, "fu")
    _ballpark_lansdowne_walls(mesh, ctx, outline_o, lans, over, ys, H, facade)
    # 4. The bowl: padded wall, then NROWS rows of green seats on stepped terraces up to the
    #    concourse roof, with a concrete cross-aisle walkway part way up and
    #    stair aisles every AISLE_EVERY metres along the field. Where the stand is too thin for seats
    #    (left field, along Lansdowne Street) the bowl is the Green Monster, with three rows of
    #    Monster seats on its top. Every row of seats is kept (local metres) for the manifest.
    NROWS, CROSS, AISLE_EVERY, AISLE_HALF, SEAT_W = 26, 15, 22.0, 0.7, 0.5
    STEPS = (0, 3, 6, 9, 12, 15, 16, 19, 22, 26)  # terrace edges, in rows; row CROSS is the walkway
    cum = [0.0]
    for k in range(m - 1):
        cum.append(cum[-1] + seg[k])
    seat_rows = []  # (x0, y0, x1, y1, height, seats, facing (east, north), section)

    def lerp(p, q, t):
        return (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)

    def seat_runs(p0, p1, gaps, y, facing, section):
        """Seats along p0->p1 (fractions 0..1), skipping the aisle gaps."""
        L = dist(p0, p1)
        if L < SEAT_W * 2:
            return
        for f0, f1 in _complement(gaps):
            n = int((f1 - f0) * L / SEAT_W)
            if n >= 2:
                q0, q1 = lerp(p0, p1, f0 + SEAT_W / 2 / L), lerp(p0, p1, f1 - SEAT_W / 2 / L)
                seat_rows.append((q0[0], q0[1], q1[0], q1[1], y, n, facing, section))
    monster = []
    for k in range(m - 1):
        a, c, sa, sc = F[k], F[k + 1], back[k], back[k + 1]
        mesh.wall("roof_green", a, c, -0.2, WALL_H)
        facing = rn[k]  # seats look into the field
        if depth[k] < 1.0 and depth[k + 1] < 1.0:
            mesh.wall("roof_green", a, c, WALL_H, H)  # the Green Monster
            mesh.wall("trim_metal", a, c, H, H + 1.0)  # the Monster seats' railing
            monster.append(k)
            u = ((into[k][0] + into[k + 1][0]) / 2, (into[k][1] + into[k + 1][1]) / 2)
            for d in (1.4, 2.3, 3.2):
                seat_runs((a[0] + u[0] * d, a[1] + u[1] * d), (c[0] + u[0] * d, c[1] + u[1] * d), [], H, facing, 1)
            continue
        # Stair aisles crossing this stretch of field edge, as fractions of it.
        gaps = []
        if seg[k] > 1.0:
            first = math.ceil((cum[k] - AISLE_EVERY / 2) / AISLE_EVERY)
            for j in range(first, int((cum[k + 1] - AISLE_EVERY / 2) / AISLE_EVERY) + 1):
                f = (AISLE_EVERY / 2 + j * AISLE_EVERY - cum[k]) / seg[k]
                hw = AISLE_HALF / seg[k]
                if 0.0 < f < 1.0:
                    gaps.append((max(0.0, f - hw), min(1.0, f + hw)))
        # A few wide terraces, each a riser and a green tread a few rows deep, carry the seats:
        # one quad per row (riser, tread, seat back, stairs) cost tens of thousands of faces and
        # slowed the whole map. The seat rows themselves are kept for the fans.
        for s0, s1 in zip(STEPS, STEPS[1:]):
            t0, t1 = s0 / NROWS, s1 / NROWS
            y0 = WALL_H + (H - WALL_H) * t0
            y1 = WALL_H + (H - WALL_H) * t1
            fa0, fc0, fa1, fc1 = lerp(a, sa, t0), lerp(c, sc, t0), lerp(a, sa, t1), lerp(c, sc, t1)
            mesh.wall("trim_concrete", fa0, fc0, y0, y1)  # the riser
            walk = s0 == CROSS
            _face_up(mesh, "trim_concrete" if walk else "seat_green",
                     [(fa0[0], y1, -fa0[1]), (fc0[0], y1, -fc0[1]), (fc1[0], y1, -fc1[1]), (fa1[0], y1, -fa1[1])])
            if walk:
                continue
            for g0, g1 in gaps:  # concrete stair aisles across the terrace
                _face_up(mesh, "trim_concrete", [(p[0], y1 + 0.03, -p[1]) for p in
                         (lerp(fa0, fc0, g0), lerp(fa0, fc0, g1), lerp(fa1, fc1, g1), lerp(fa1, fc1, g0))])
            for r in range(s0, s1):
                tm = (r + 0.55) / NROWS  # where people sit
                seat_runs(lerp(a, sa, tm), lerp(c, sc, tm), gaps, y1, facing, 0)
    mesh.flat("roof_gravel", [oriented(outline_o, True), oriented(back, False)], H, True)
    # 5. Upper deck: glazed suites and press box facing the field, the metal-clad upper level behind,
    #    a metal roof overhanging the upper rows.
    vb, vt = band_v(B_BRICK)
    suites = Volume(f"{b.ref}#suites", [ring], 0.0, H_UP, 4, "metal")
    suites.use = "glass"
    for k in range(m - 1):
        if not (width[k] and width[k + 1]):
            continue
        fa, fc, ba, bc = back[k], back[k + 1], rear[k], rear[k + 1]
        mesh.wall("glass_dark", fa, fc, H, H + 3.6)
        mesh.wall("trim_concrete", fa, fc, H + 3.6, H_UP)
        # the metal-clad upper level with glass bays (2003-09) on the outside of the deck
        nbu = max(1, round(dist(ba, bc) / 4.0))
        wb, wt = band_v(B_WEST_3)
        mesh.wall(facade, bc, ba, H, H + 0.4)
        mesh.wall(facade, bc, ba, H + 0.4, H_UP, (0.0, float(nbu), wb, wt))
        light_windows(ctx, suites, B_WEST_3, bc, ba, H + 0.4, H_UP, nbu, right_normal(bc, ba), floor=3)
        _face_up(mesh, "roof_metal", [(fa[0], H_UP, -fa[1]), (fc[0], H_UP, -fc[1]), (bc[0], H_UP, -bc[1]), (ba[0], H_UP, -ba[1])])
        oa = (fa[0] + rn[k][0] * 4.0, fa[1] + rn[k][1] * 4.0)
        oc = (fc[0] + rn[k][0] * 4.0, fc[1] + rn[k][1] * 4.0)
        _face_up(mesh, "roof_metal", [(oa[0], H_UP, -oa[1]), (oc[0], H_UP, -oc[1]), (fc[0], H_UP, -fc[1]), (fa[0], H_UP, -fa[1])])
        mesh.wall("trim_metal", oa, oc, H_UP - 0.4, H_UP)
        # Roof box seats on top of the deck, stepped up away from the field (Fenway's roof
        # seating above the suites), behind a railing at the deck's front edge.
        wd = min(width[k], width[k + 1])
        rows_up = int(max(0.0, wd - 1.5) / 0.9)
        if rows_up >= 2:
            mesh.wall("trim_metal", fa, fc, H_UP, H_UP + 1.0)
            for r in range(rows_up):
                t0, t1 = (0.6 + r * 0.9) / wd, (0.6 + (r + 1) * 0.9) / wd
                y0, y1 = H_UP + 0.32 * r, H_UP + 0.32 * (r + 1)
                p0a, p0c = lerp(fa, ba, t0), lerp(fc, bc, t0)
                p1a, p1c = lerp(fa, ba, t1), lerp(fc, bc, t1)
                mesh.wall("trim_concrete", p0a, p0c, y0, y1)
                _face_up(mesh, "seat_green", [(p0a[0], y1, -p0a[1]), (p0c[0], y1, -p0c[1]), (p1c[0], y1, -p1c[1]), (p1a[0], y1, -p1a[1])])
                tm = t0 + (t1 - t0) * 0.55
                seat_runs(lerp(fa, ba, tm), lerp(fc, bc, tm), [], y1, rn[k], 2)
            back_y = H_UP + 0.32 * rows_up
            mesh.wall(facade, lerp(fc, bc, (0.6 + rows_up * 0.9) / wd), lerp(fa, ba, (0.6 + rows_up * 0.9) / wd), H_UP, back_y)
        for j, other in ((k, k - 1), (k + 1, k + 1)):  # end walls where the deck stops
            if not (0 <= other < m - 1 and width[other] and width[other + 1]):
                mesh.wall(facade, back[j], rear[j], H, H_UP)
                mesh.wall(facade, rear[j], back[j], H, H_UP)
    # 6. Light towers: steel masts on the grandstand roof, atop the Green Monster and behind the
    #    bleachers, each with a bank of floodlights aimed at the field (lit after dark).
    hp, ax = _ballpark_home(ctx, F)
    aim = (hp[0] + ax[0] * 45.0, hp[1] + ax[1] * 45.0)  # between second base and centre field
    deck = [[back[k], back[k + 1], rear[k + 1], rear[k]] for k in range(m - 1) if width[k] and width[k + 1]]
    top = H_UP
    lamps = []
    for lng, lat, mast_top, cols, rows, foot in FENWAY_LIGHTS:
        q = ctx.frame.to_local(lng, lat)
        if not poly_contains([outline], q):
            continue
        base = foot if foot is not None else H_UP if any(point_in_ring(q, quad) for quad in deck) else H
        lamps.append(_floodlight(mesh, ctx.lit, q, base, mast_top, aim, cols, rows))
        if base < 1.0:  # a stanchion standing in the sidewalk
            ctx.record([(q[0] + sx * 0.5, q[1] + sy * 0.5) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 0.0, mast_top)
        top = max(top, mast_top)
    # 7. The field: a real-size diamond (see _ballpark_field).
    _ballpark_field(mesh, F, hp, ax)
    # 8. Dugouts along both baselines, the yellow foul poles (Pesky's Pole in right), the
    #    centre-field video board (lit after dark) and the manual scoreboard on the Monster.
    pp = (-ax[1], ax[0])
    r2 = math.sqrt(2.0)
    field_ring = oriented(F, True)
    for side in (1, -1):  # third base, first base
        u = ((ax[0] + side * pp[0]) / r2, (ax[1] + side * pp[1]) / r2)
        away = ((side * pp[0] - ax[0]) / r2, (side * pp[1] - ax[1]) / r2)  # into foul ground
        for off in (10.0, 8.0, 6.0):
            cen = (hp[0] + u[0] * 27.0 + away[0] * off, hp[1] + u[1] * 27.0 + away[1] * off)
            if poly_contains([field_ring], cen):
                mesh.box("glass_dark", cen, u, 7.5, 1.4, 0.0, 1.1, top_mat="roof_green")
                break
        reach = _ray_hit(field_ring, hp, u)
        if reach < 200:
            pole = (hp[0] + u[0] * (reach - 0.4), hp[1] + u[1] * (reach - 0.4))
            mesh.box("pole_yellow", pole, u, 0.22, 0.22, 0.0, H + 7.0)
    cf = _ray_hit(oriented(outline, True), hp, ax)
    if cf < 300:
        e = (-ax[1], ax[0])
        cen = (hp[0] + ax[0] * (cf - 4.0), hp[1] + ax[1] * (cf - 4.0))
        p1, p2 = (cen[0] + e[0] * 13.0, cen[1] + e[1] * 13.0), (cen[0] - e[0] * 13.0, cen[1] - e[1] * 13.0)
        front = (p1, p2) if right_normal(p1, p2)[0] * -ax[0] + right_normal(p1, p2)[1] * -ax[1] > 0 else (p2, p1)
        mesh.wall("board_black", front[0], front[1], H + 1.5, H + 10.5)  # the screen faces home plate
        mesh.wall("trim_metal", front[1], front[0], H + 1.5, H + 10.5)
        mesh.wall("trim_metal", front[0], front[1], H + 10.5, H + 11.2)
        for p in front:
            mesh.box("trim_metal", p, ax, 0.4, 0.4, H, H + 1.5)
        if ctx.lit is not None:  # the screen glows when the floodlights are on
            n_home = (-ax[0], 0.0, ax[1])
            q = [(x, y, -z) for x, y, z in ((front[0][0] - ax[0] * 0.08, H + 2.2, front[0][1] - ax[1] * 0.08),
                 (front[1][0] - ax[0] * 0.08, H + 2.2, front[1][1] - ax[1] * 0.08),
                 (front[1][0] - ax[0] * 0.08, H + 9.8, front[1][1] - ax[1] * 0.08),
                 (front[0][0] - ax[0] * 0.08, H + 9.8, front[0][1] - ax[1] * 0.08))]
            _face_toward(ctx.lit, "lit_neutral", q, n_home, [FENWAY_LIGHTS_ON] * 4)
    if monster:
        k = max(monster, key=lambda j: seg[j])
        a, c = F[k], F[k + 1]
        shift = (rn[k][0] * 0.06, rn[k][1] * 0.06)
        f0, f1 = 0.5 - min(0.45, 8.0 / max(seg[k], 1.0)), 0.5 + min(0.45, 8.0 / max(seg[k], 1.0))
        pa, pc = lerp(a, c, f0), lerp(a, c, f1)
        mesh.wall("board_black", (pa[0] + shift[0], pa[1] + shift[1]), (pc[0] + shift[0], pc[1] + shift[1]), 2.6, 8.6)
    ctx.floodlights = {"on": FENWAY_LIGHTS_ON[0], "off": FENWAY_LIGHTS_ON[1],
                       "lamps": [[*ctx.frame.to_lnglat(x, y), round(z, 1)] for x, y, z in lamps],
                       "field": [ctx.frame.to_lnglat(*p) for p in oriented(F, True)],
                       # The seating bowl (field edge out to the back of the seats), lit with the field.
                       "stands": [ctx.frame.to_lnglat(*p) for p in oriented(F + back[::-1], True)],
                       # The bowl's slope for the app's lit-stands overlay: its front edge at `low`
                       # (the padded wall), its back edge at `high` (the concourse roof), per vertex.
                       "bowl": {"front": [ctx.frame.to_lnglat(*p) for p in F], "back": [ctx.frame.to_lnglat(*p) for p in back],
                                "low": WALL_H, "high": H}}
    ctx.seating = {"rows": [(*ctx.frame.to_lnglat(x0, y0), *ctx.frame.to_lnglat(x1, y1), y, n,
                             round(math.degrees(math.atan2(fx, fy)), 1), sec) for x0, y0, x1, y1, y, n, (fx, fy), sec in seat_rows],
                   "total": sum(r[5] for r in seat_rows)}
    # Collision: the whole bowl, except the sidewalk under the Lansdowne Street overhang.
    cut = {p for i in over for p in (outline[i], outline[(i + 1) % on])}
    ctx.record([p for p in ring if p not in cut] if cut else ring, 0.0, H)
    ctx.clip = offset_ring(convex_hull(ring), 3.0)
    return top


WHOOP_BRICK_TOP = 26.0   # six brick storeys (a tall shopfront floor and five office floors)
WHOOP_TOP = 33.5         # two glass storeys set back on top
WHOOP_BASE_ON = (15.0, 24.0)  # the luminous ground-floor band, dusk to midnight


def landmark_whoop(mesh, b, ctx, rng, vols):
    """One Kenmore Square (545 Commonwealth Ave, WHOOP's headquarters since July 2023; Related
    Beal's "Commonwealth Building", eight storeys, Boston Globe 14 Jul 2023). From Wikimedia
    Commons photos (File:Whoop (54924676654).jpg, Nov 2025; File:Whoop headquarters and new Citgo
    sign frame September 2026.jpg): six storeys of red brick with big square office windows over a
    glazed shopfront floor, then two storeys of curtain-wall glass set back behind a glass terrace
    railing. The rooftop WHOOP letters are drawn by the app (map-client/src/layers/signs.ts) on
    this model's roof, so they follow its height."""
    v0 = vols[0]
    raw = v0.rings[0]
    tiers = [(raw, 0.0, WHOOP_BRICK_TOP, 6, "brick")]
    r1 = offset_ring(raw, -2.5)
    if inset_ok(raw, r1):
        tiers.append((r1, WHOOP_BRICK_TOP, WHOOP_TOP, 2, "glass"))
    top = 0
    for k, (ring, base, height, levels, style) in enumerate(tiers):
        v = Volume(v0.key if k == 0 else f"{v0.key}#t{k}", [ring], base, height, levels, style)
        v.tags = v0.tags
        v.use = "office"
        v.lit_share = 0.45
        v.party = False
        if k == 0:
            v.bands = (B_BRICK, B_SHOP, 3.4)
            v.door = True
            v.mech = False
            v.cornice = False
            v.parapet = 1.1
            v.rail = True  # glass terrace railing round the setback
        else:
            v.ground = False
            v.door = False
            v.cornice = False
            v.parapet = 0.6
        top = max(top, build_volume(mesh, v, ctx, {b.ref}, rng))
        # close up: frames, sills and cast heads on the brick office windows (lowest two office
        # floors, sills to the fourth), mullions on the shopfronts and on the glass storeys
        recs = lmb_volume_storeys(v, ctx, {b.ref})
        lmb_windows(mesh.detail, recs, "trim_white", "trim_stone", full=3, upper="sill", upto=5, head_mat="trim_stone")
        lmb_curtain(mesh.detail, recs, "lmb_frame_dark", full=2, d=0.22, mw=0.05, upper=False)  # in front of the 0.16 m base plate
        if k == 0 and ctx.lit is not None:
            # After dark an even, continuous warm band behind the ground-floor glass, brighter
            # than the shopfronts either side (b5 chunk 7, ESTIMATE): one plate per street wall,
            # just in front of the shop windows' own lights, under the sign band.
            rings_o = [offset_ring_var(r, [-SHARED_INSET if f[2] else wall_out(v.top) for f in fl])
                       for r, fl in zip(v.rings, v.edges)]
            ys = storey_lines(v, -0.2, v.top + roof_up(v.top))
            _west_lit_band(ctx, v, rings_o, 0.4, ys[1] - (ys[1] + 0.2) * 12 / BAND_H - 0.2, "lit_soft", WHOOP_BASE_ON, out=0.16, copies=1)
    return top


LANDMARK_FN = {"whoop": landmark_whoop, "castle": landmark_castle, "theology": landmark_theology, "questrom": landmark_questrom, "garage": landmark_garage, "chapel": landmark_chapel, "cas": landmark_cas, "warren": landmark_warren, "stuvi": landmark_stuvi,
               "arena": landmark_arena, "mugar": landmark_modern, "gsu": landmark_modern, "lawtower": landmark_lawtower,
               "cds": landmark_cds, "ballpark": landmark_ballpark}


def landmark_default(mesh, b, ctx, rng, vols):
    """What a building with no landmark function gets. Landmark functions that only change some
    volumes can call this for the rest."""
    top = 0
    for v in vols:
        if v.roof == "canopy":
            t = build_canopy(mesh, v)
            ctx.record(v.rings[0], 0.0, t)
            top = max(top, t)
        else:
            top = max(top, build_volume(mesh, v, ctx, {b.ref} | {f"{p['type']}/{p['id']}" for p in b.parts}, rng))
    return top

# ------------------------------------------------------------------------------------------------
# Facade pass, landmarks-b: shared close-up pieces (docs/plan-facade-pass.md). Everything here
# goes on the detail tier unless a caller passes the main mesh. Window frames are placed from the
# same band rectangles (WINDOWS) and the same bay maths as light_windows(), so the lit quads at
# night sit inside them; frames stand LMB_FRAME_D proud of the wall, the lit quad 0.12.
# ------------------------------------------------------------------------------------------------

LMB_FRAME_W = 0.08     # frame member width (m)
LMB_FRAME_D = 0.15     # how far a frame stands off the wall (lit quads are at 0.12)
# Painted subdivisions inside each band's window rectangles, as fractions of the rectangle:
# (vertical mullions, horizontal transoms). Read off the painted bands (paint_* functions).
LMB_LIGHTS = {
    B_WARREN_1: ((0.5,), ()), B_BUFF: ((0.5,), ()), B_BRICK: ((), (0.5,)),
    B_QUESTROM: ((0.5,), ()), B_QUESTROM_BASE: ((0.5,), (0.25,)), B_TERRA: ((), ()),
    B_WEST_1: ((), ()), B_PHOTONICS: ((), ()), B_BRICK_GROUND: ((0.32, 0.69), ()), B_SERT: ((0.235, 0.51, 0.77), ()),
}
# Curtain-wall bands: (mullion centres in px of the 128 px tile, transom centres in px from the top)
LMB_CURTAIN = {
    B_LOBBY: ((1, 43, 86), (30.5,)), B_GLASS: ((1, 64), (48,)), B_CDS_3: ((1, 33, 65, 97), (7,)),
    B_CDS_4: ((1, 22, 43, 65, 86, 107), (7,)), B_WARREN_4: ((1, 63.5, 126), (12, 23.5)), B_SHOP: ((1, 64), (11,)),
}


def lmb_quad(det, mat, pts, want):
    """A quad (glTF points) wound to face `want` (glTF vector)."""
    (x0, y0, z0), (x1, y1, z1), (x2, y2, z2) = pts[0], pts[1], pts[2]
    ux, uy, uz = x1 - x0, y1 - y0, z1 - z0
    vx, vy, vz = x2 - x0, y2 - y0, z2 - z0
    n = (uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx)
    if n[0] * want[0] + n[1] * want[1] + n[2] * want[2] < 0:
        pts = pts[::-1]
    det.face(mat, pts)


class LmbWall:
    """A wall a->b (2D, outside on the right) as a local frame: P(u, y, o) is u metres along the
    wall, y up, o metres out from it, in glTF space."""

    def __init__(self, a, b, nrm=None):
        self.a, self.L = a, dist(a, b)
        L = max(self.L, 1e-9)
        self.eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        self.n = nrm or right_normal(a, b)
        self.E = (self.eu[0], 0.0, -self.eu[1])
        self.N = (self.n[0], 0.0, -self.n[1])

    def P(self, u, y, o):
        return (self.a[0] + self.eu[0] * u + self.n[0] * o, y, -(self.a[1] + self.eu[1] * u + self.n[1] * o))

    def xy(self, u, o=0.0):
        return (self.a[0] + self.eu[0] * u + self.n[0] * o, self.a[1] + self.eu[1] * u + self.n[1] * o)

    def block(self, det, mat, u0, u1, y0, y1, o0, o1, faces="fudlr"):
        """An axis-aligned block in wall space; `faces` picks front, up, down, left, right."""
        P, E, N = self.P, self.E, self.N
        if "f" in faces:
            lmb_quad(det, mat, [P(u0, y0, o1), P(u1, y0, o1), P(u1, y1, o1), P(u0, y1, o1)], N)
        if "u" in faces:
            lmb_quad(det, mat, [P(u0, y1, o0), P(u1, y1, o0), P(u1, y1, o1), P(u0, y1, o1)], (0, 1, 0))
        if "d" in faces:
            lmb_quad(det, mat, [P(u0, y0, o0), P(u1, y0, o0), P(u1, y0, o1), P(u0, y0, o1)], (0, -1, 0))
        if "l" in faces:
            lmb_quad(det, mat, [P(u0, y0, o0), P(u0, y1, o0), P(u0, y1, o1), P(u0, y0, o1)], (-E[0], 0, -E[2]))
        if "r" in faces:
            lmb_quad(det, mat, [P(u1, y0, o0), P(u1, y1, o0), P(u1, y1, o1), P(u1, y0, o1)], E)

    def frame(self, det, mat, u0, u1, y0, y1, w=LMB_FRAME_W, d=LMB_FRAME_D, outer=True, o0=0.0):
        """A picture frame whose inner edge is the opening u0..u1 x y0..y1 (24 triangles, 16
        without the outer edges)."""
        P, E, N = self.P, self.E, self.N
        o1 = o0 + d
        for (a0, a1, b0, b1) in ((u0 - w, u1 + w, y1, y1 + w), (u0 - w, u1 + w, y0 - w, y0), (u0 - w, u0, y0, y1), (u1, u1 + w, y0, y1)):
            lmb_quad(det, mat, [P(a0, b0, o1), P(a1, b0, o1), P(a1, b1, o1), P(a0, b1, o1)], N)
        # reveals, facing into the opening
        lmb_quad(det, mat, [P(u0, y1, o0), P(u1, y1, o0), P(u1, y1, o1), P(u0, y1, o1)], (0, -1, 0))
        lmb_quad(det, mat, [P(u0, y0, o0), P(u1, y0, o0), P(u1, y0, o1), P(u0, y0, o1)], (0, 1, 0))
        lmb_quad(det, mat, [P(u0, y0, o0), P(u0, y1, o0), P(u0, y1, o1), P(u0, y0, o1)], E)
        lmb_quad(det, mat, [P(u1, y0, o0), P(u1, y1, o0), P(u1, y1, o1), P(u1, y0, o1)], (-E[0], 0, -E[2]))
        if outer:
            lmb_quad(det, mat, [P(u0 - w, y1 + w, o0), P(u1 + w, y1 + w, o0), P(u1 + w, y1 + w, o1), P(u0 - w, y1 + w, o1)], (0, 1, 0))
            lmb_quad(det, mat, [P(u0 - w, y0 - w, o0), P(u1 + w, y0 - w, o0), P(u1 + w, y0 - w, o1), P(u0 - w, y0 - w, o1)], (0, -1, 0))
            lmb_quad(det, mat, [P(u0 - w, y0 - w, o0), P(u0 - w, y1 + w, o0), P(u0 - w, y1 + w, o1), P(u0 - w, y0 - w, o1)], (-E[0], 0, -E[2]))
            lmb_quad(det, mat, [P(u1 + w, y0 - w, o0), P(u1 + w, y1 + w, o0), P(u1 + w, y1 + w, o1), P(u1 + w, y0 - w, o1)], E)

    def bar(self, det, mat, u0, u1, y0, y1, d, o0=0.0):
        """A thin bar (mullion or transom) standing d off the wall: front and the two long sides."""
        if (u1 - u0) <= (y1 - y0):
            self.block(det, mat, u0, u1, y0, y1, o0, o0 + d, "flr")
        else:
            self.block(det, mat, u0, u1, y0, y1, o0, o0 + d, "fud")


def lmb_storeys(v, ctx, rings_o, y0, y1, exclude):
    """The windowed storeys build_walls() lays on a volume, without drawing anything: a list of
    (wall, y0, y1, band, nbays, storey index) in the same order and with the same bay maths."""
    upper, ground, bay, family, _, _ = facade_mats(v)
    ys = storey_lines(v, y0, y1)
    out = []
    for ri, (raw, ro) in enumerate(zip(v.rings, rings_o)):
        n = len(raw)
        for i in range(n):
            a, b = ro[i], ro[(i + 1) % n]
            ra, rb = raw[i], raw[(i + 1) % n]
            L = dist(a, b)
            if L < 0.05:
                continue
            nrm = right_normal(ra, rb)
            if getattr(v, "edges", None):
                party, neighbour_h, _ = v.edges[ri][i]
            else:
                party, neighbour_h = False, 0.0
                if v.party:
                    for t in (0.5, 0.2, 0.8):
                        probe = (ra[0] + (rb[0] - ra[0]) * t + nrm[0] * 1.2, ra[1] + (rb[1] - ra[1]) * t + nrm[1] * 1.2)
                        key = ctx.footprint_at(probe, exclude)
                        if key:
                            party = True
                            neighbour_h = max(neighbour_h, ctx.heights.get(key, y1))
            first = 0
            if party:
                above = [k for k in range(len(ys) - 1) if ys[k] >= neighbour_h + 0.5]
                if not above or y1 - neighbour_h < 4.0:
                    continue
                first = above[0]
            if L < bay * 0.55:
                continue
            nb = max(1, round(L / bay))
            up = upper
            if v.facing_bands:
                up = v.facing_bands[0] if abs(nrm[1]) >= abs(nrm[0]) else v.facing_bands[1]
            w = LmbWall(a, b, nrm)
            for k in range(first, len(ys) - 1):
                band = ground if (k == 0 and v.ground) else up
                if v.top_band is not None and k == len(ys) - 2 and len(ys) > 3:
                    band = v.top_band
                out.append((w, ys[k], ys[k + 1], band, nb, k))
    return out


def lmb_volume_storeys(v, ctx, exclude):
    """lmb_storeys for a volume built by build_volume() (call after it: it uses v.edges)."""
    rings_o = [offset_ring_var(r, [-SHARED_INSET if f[2] else wall_out(v.top) for f in fl])
               for r, fl in zip(v.rings, v.edges)]
    y0 = v.base - 0.3 if v.base > 0.5 else -0.2
    return lmb_storeys(v, ctx, rings_o, y0, v.top + roof_up(v.top), exclude)


def lmb_rects(w, y0, y1, band, nb):
    """Every painted window of one storey: (u0, u1, ya, yb) in wall metres, as light_windows()."""
    rects = WINDOWS.get(band) or ()
    h = y1 - y0
    out = []
    for i in range(nb):
        for (x0, py0, x1, py1) in rects:
            out.append((w.L * (i + x0 / TEX_W) / nb, w.L * (i + x1 / TEX_W) / nb, y1 - h * py1 / BAND_H, y1 - h * py0 / BAND_H))
    return out


def lmb_windows(det, storeys, frame_mat, sill_mat=None, full=4, upper="sill", skip_bands=(), lights=True,
                w=LMB_FRAME_W, d=LMB_FRAME_D, sill=0.07, head_mat=None, only=None, upto=999):
    """Frames, sills (and optional heads) round every painted window of `storeys`. Storeys with
    index < `full` get the whole frame and its lights; above them `upper` is "frame" (a shallow
    frame, no outer edges), "sill" (only the sill) or None, up to storey `upto`."""
    n = 0
    for (wl, y0, y1, band, nb, k) in storeys:
        if k >= upto or band in skip_bands or band in LMB_CURTAIN or (only is not None and band not in only):
            continue
        hi = k >= full
        if hi and upper is None:
            continue
        mull, trans = LMB_LIGHTS.get(band, ((), ()))
        for (u0, u1, ya, yb) in lmb_rects(wl, y0, y1, band, nb):
            if not hi:
                wl.frame(det, frame_mat, u0, u1, ya, yb, w, d)
                if lights:
                    for f in mull:
                        uc = u0 + (u1 - u0) * f
                        wl.bar(det, frame_mat, uc - w * 0.4, uc + w * 0.4, ya, yb, d * 0.9)
                    for f in trans:
                        yc = yb - (yb - ya) * f
                        wl.bar(det, frame_mat, u0, u1, yc - w * 0.4, yc + w * 0.4, d * 0.9)
                if head_mat:
                    wl.block(det, head_mat, u0 - w - 0.08, u1 + w + 0.08, yb + w, yb + w + 0.18, 0.0, d + 0.03, "fudlr")
            elif upper == "frame":
                wl.frame(det, frame_mat, u0, u1, ya, yb, w, d * 0.7, outer=False)
            if sill_mat and (not hi or upper in ("sill", "frame")):
                wl.block(det, sill_mat, u0 - w - 0.06, u1 + w + 0.06, ya - w - sill, ya - w, 0.0, d + 0.06, "fudlr" if not hi else "fu")
            n += 1
    return n


def lmb_gaps(wl, keep_clear):
    """u-intervals of wall `wl` within reach of the (x, y, half width) points in keep_clear."""
    out = []
    for (x, y, r) in keep_clear:
        dx, dy = x - wl.a[0], y - wl.a[1]
        if abs(dx * wl.n[0] + dy * wl.n[1]) < 1.5:
            u = dx * wl.eu[0] + dy * wl.eu[1]
            if -r < u < wl.L + r:
                out.append((u - r, u + r))
    return out


def lmb_curtain(det, storeys, mat, full=4, d=0.14, mw=0.07, upper=True, edge_cap=True, keep_clear=()):
    """Mullions and transoms on the curtain-wall storeys of `storeys`, on the painted lines
    (LMB_CURTAIN); above storey `full`, mullions only, shallower (if `upper`). Nothing low is
    put within the (x, y, half width) door zones of `keep_clear`."""
    for (wl, y0, y1, band, nb, k) in storeys:
        spec = LMB_CURTAIN.get(band)
        if spec is None:
            continue
        gaps = lmb_gaps(wl, keep_clear) if keep_clear else []
        hi = k >= full
        if hi and not upper:
            continue
        px, rows = spec
        h = y1 - y0
        tile = wl.L / nb
        cols = [tile * (i + x / TEX_W) for i in range(nb) for x in px] + [wl.L]
        dd = d * (0.6 if hi else 1.0)
        for uc in cols:
            u0, u1 = max(0.0, uc - mw), min(wl.L, uc + mw)
            if u1 - u0 > 0.02 and not any(g0 < uc < g1 for g0, g1 in gaps):
                wl.bar(det, mat, u0, u1, y0 + 0.02, y1 - 0.02, dd)
        if not hi:
            for r in rows:
                yc = y1 - h * r / BAND_H
                wl.bar(det, mat, 0.0, wl.L, yc - mw * 0.8, yc + mw * 0.8, dd * 0.85)
        if edge_cap and not hi:
            t = 0.0
            for g0, g1 in sorted(gaps) + [(wl.L, wl.L)]:
                if g0 - t > 0.05:
                    wl.bar(det, mat, t, min(g0, wl.L), y0 + 0.02, y0 + 0.02 + mw * 1.6, dd)
                t = max(t, g1)


# ------------------------------------------------------------------------------------------------
# Photonics Center, Metcalf Science Center and the HoJo (survey b5 OPEN-ITEMS (h)1-3, b5 8a / 8b /
# 10, CHANGE-PLAN (h)). One landmark function each; helpers carry the prefix photonics_metcalf_hojo_
# and the flat colours are the photonics_* block above material_defs(). Sizes the survey does not
# give are marked ESTIMATE where they are set. No lettering, names or signs anywhere.
# ------------------------------------------------------------------------------------------------

def photonics_metcalf_hojo_g(p, y):
    """2D local point (east, north) at height y -> glTF point."""
    return (p[0], y, -p[1])


def photonics_metcalf_hojo_want(n):
    """2D outward normal -> glTF direction."""
    return (n[0], 0.0, -n[1])


def photonics_metcalf_hojo_vquad(mesh, mat, p, q, y0, y1, want):
    """A vertical quad over p -> q, wound to face the 2D direction `want`."""
    lmb_quad(mesh, mat, [photonics_metcalf_hojo_g(p, y0), photonics_metcalf_hojo_g(q, y0),
                         photonics_metcalf_hojo_g(q, y1), photonics_metcalf_hojo_g(p, y1)],
             photonics_metcalf_hojo_want(want))


def photonics_metcalf_hojo_hquad(mesh, mat, pts, y, up=True):
    """A horizontal convex polygon (2D points) at height y, facing up or down."""
    lmb_quad(mesh, mat, [photonics_metcalf_hojo_g(p, y) for p in pts], (0.0, 1.0 if up else -1.0, 0.0))


def photonics_metcalf_hojo_party(ctx, a, b, nrm, exclude):
    """(party?, neighbour height) for raw edge a -> b, probed like build_walls()."""
    h = 0.0
    hit = False
    for t in (0.5, 0.2, 0.8):
        probe = (a[0] + (b[0] - a[0]) * t + nrm[0] * 1.2, a[1] + (b[1] - a[1]) * t + nrm[1] * 1.2)
        key = ctx.footprint_at(probe, exclude)
        if key:
            hit = True
            h = max(h, ctx.heights.get(key, 0.0))
    return hit, h


def photonics_metcalf_hojo_storeys(mesh, ctx, v, a, b, nrm, rows, bay, mat, plain, lit=True, above=None, floor0=0):
    """Textured storeys on one wall a -> b (outside on the right). rows: [(y0, y1, band)], one per
    storey from the floor index floor0 up. Storeys below `above` (a neighbour's roof) and walls too
    short for one bay stay window-free. Returns the windowed storeys as lmb_storeys() does,
    (wall, y0, y1, band, nbays, storey), for frames and sills."""
    L = dist(a, b)
    if L < 0.05:
        return []
    nb = max(1, round(L / bay)) if L >= bay * 0.55 else 0
    wl = LmbWall(a, b, nrm)
    out = []
    for k, (y0, y1, band) in enumerate(rows):
        if nb and (above is None or y0 >= above + 0.5):
            vb, vt = band_v(band)
            mesh.wall(mat, a, b, y0, y1, (0.0, float(nb), vb, vt))
            if lit:
                light_windows(ctx, v, band, a, b, y0, y1, nb, nrm, floor=floor0 + k)
            out.append((wl, y0, y1, band, nb, floor0 + k))
        elif L < 3.0:
            vb, vt = band_v(band)
            mesh.wall(mat, a, b, y0, y1, (BLANK_U[0], BLANK_U[1], vb, vt))
        else:
            mesh.wall(plain, a, b, y0, y1)
    return out


def photonics_metcalf_hojo_parapet(mesh, ring, y0, y1, wall, cap, t=0.3, lip=0.08, cap_h=0.16, roof=None,
                                   walls=None):
    """A parapet on the CCW outer ring `ring` from the roof (y0) to y1: its outer face in `wall`
    (only on the edges in `walls`, if given), its inner face, a coping in `cap` with a small lip,
    and the roof slab inside it at y0 when `roof` names a material."""
    ring = oriented(ring, True)
    inner = offset_ring(ring, -t)
    outer = offset_ring(ring, lip)
    n = len(ring)
    for i in range(n):
        j = (i + 1) % n
        if dist(ring[i], ring[j]) < 0.05:
            continue
        if walls is None or i in walls:
            mesh.wall(wall, ring[i], ring[j], y0, y1 - cap_h)
        mesh.wall(wall, inner[j], inner[i], y0, y1)
        mesh.wall(cap, outer[i], outer[j], y1 - cap_h, y1)
        photonics_metcalf_hojo_hquad(mesh, cap, [ring[i], ring[j], outer[j], outer[i]], y1 - cap_h, up=False)
    mesh.flat(cap, [outer, list(reversed(inner))], y1, True)
    if roof:
        mesh.flat(roof, [inner], y0, True)


def photonics_metcalf_hojo_lobby_bars(det, wl, nb, y0, y1, mat="photonics_frame"):
    """The painted mullions, transom and head of a B_LOBBY storey (nb tiles) again as bars, in
    front of its night glow (lit at 0.06 m), so the lit lobby still reads as framed glass."""
    h = y1 - y0
    for i in range(nb):
        for px in (1.5, 43.5, 86.5):
            uc = min(max(wl.L * (i + px / TEX_W) / nb, 0.05), wl.L - 0.05)
            wl.bar(det, mat, uc - 0.05, uc + 0.05, y0, y1, 0.1)
    wl.bar(det, mat, 0.0, wl.L, y1 - h * 32 / BAND_H, y1 - h * 30 / BAND_H, 0.1)
    wl.bar(det, mat, 0.0, wl.L, y1 - h * 6 / BAND_H, y1, 0.1)


def photonics_metcalf_hojo_prism(mesh, mat, c, r, y0, y1, k=8, top=None):
    """A k-sided upright prism (pipes, flanges) of radius r about 2D centre c."""
    ring = [(c[0] + r * math.cos(2 * math.pi * (i + 0.5) / k), c[1] + r * math.sin(2 * math.pi * (i + 0.5) / k))
            for i in range(k)]
    mesh.prism(mat, ring, y0, y1, top_mat=top)


# ---- Photonics Center, 6-8 St Mary's St (CannonDesign, 1997) ------------------------------------
# b5 10 / CHANGE-PLAN (h)13: nine storeys rising above a three-storey base, 162 ft 6 in (49.5 m),
# four symmetrical corner towers each with a crown (crown form NOT RESOLVED: plain caps), red
# brick, concrete and glass (#8E4B3C, #A6A29A), a suspended steel-and-glass entry canopy over
# granite entry stairs (#8E8E88) on St Mary's St and a fibre-optic sign at the entrance, drawn as
# a lit band with no lettering. Main cladding NOT RESOLVED: the brick band the model already had.
PHO_GROUND = 5.0        # ground storey (ESTIMATE)
PHO_BASE_TOP = 13.4     # top of the three-storey base: 5.0 + 2 x 4.2 (ESTIMATE)
PHO_SETBACK = 1.0       # the nine upper storeys stand this far behind the base face (ESTIMATE)
PHO_TOWER = 6.6         # side of each corner tower along the walls (ESTIMATE)
PHO_TOWER_OUT = 0.6     # how far a tower stands out of the upper walls (ESTIMATE)
PHO_TOWER_RISE = 4.2    # towers rise this far over the main parapet (ESTIMATE)
PHO_BAY = 3.0           # the band's bay (three tall windows), as SPECIAL had it
PHO_ENTRY_W = 8.0       # the recessed entrance on St Mary's St (ESTIMATE)
PHO_ENTRY_D = 1.6


def photonics_metcalf_hojo_pho_entry(mesh, ctx, a, b, nrm, y_top):
    """The St Mary's St entrance, centred on the base wall a -> b: a recess with a glazed lobby
    wall, granite stairs inside it, a suspended steel-and-glass canopy and the lit band over it.
    Returns the wall's (u0, u1) left open for it."""
    L = dist(a, b)
    eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    u0, u1 = L / 2 - PHO_ENTRY_W / 2, L / 2 + PHO_ENTRY_W / 2
    wl = LmbWall(a, b, nrm)
    D = PHO_ENTRY_D
    # lobby glass at the back of the recess (B_LOBBY: tall glazing, a warm interior), warm at night
    pa, pb = wl.xy(u0, -D), wl.xy(u1, -D)
    vb, vt = band_v(B_LOBBY)
    mesh.wall("facade_0", pa, pb, -0.2, y_top, (0.0, 3.0, vb, vt))
    h = y_top + 0.2
    _lit_quad(ctx, pa, pb, nrm, 0.06, 0.0, 1.0, -0.1, y_top - h * 6.5 / BAND_H, "lit_soft", [(15.0, 35.9)])
    photonics_metcalf_hojo_lobby_bars(mesh.detail, LmbWall(pa, pb, nrm), 3, -0.2, y_top)
    # returns and soffit of the recess
    photonics_metcalf_hojo_vquad(mesh, "photonics_concrete", wl.xy(u0, -D), wl.xy(u0, 0.0), -0.2, y_top, eu)
    photonics_metcalf_hojo_vquad(mesh, "photonics_concrete", wl.xy(u1, -D), wl.xy(u1, 0.0), -0.2, y_top, (-eu[0], -eu[1]))
    photonics_metcalf_hojo_hquad(mesh, "photonics_concrete", [wl.xy(u0, -D), wl.xy(u1, -D), wl.xy(u1, 0.0), wl.xy(u0, 0.0)],
                                 y_top, up=False)
    # granite stairs: two risers up to a landing, all inside the recess (nothing on the sidewalk)
    wl.block(mesh, "photonics_granite", u0, u1, -0.2, 0.16, -D, 0.0, "fu")
    wl.block(mesh, "photonics_granite", u0, u1, 0.16, 0.32, -D, -0.4, "fu")
    # glazed door pairs in the lobby wall (detail)
    for f in (0.3, 0.7):
        blk_doorway(mesh, pa, pb, nrm, f, 0.9, 0.32, 2.5, "photonics_frame", "photonics_frame", glazed=True, transom=3.2)
    # suspended canopy: a glass plate in a steel frame, hung on rods from the wall above
    yc = y_top - 0.6
    cu0, cu1, cd = u0 - 1.2, u1 + 1.2, 2.6
    wl.block(mesh, "photonics_steel", cu0, cu1, yc - 0.06, yc + 0.12, 0.0, cd, "fudlr")
    wl.block(mesh, "glass_rail", cu0 + 0.15, cu1 - 0.15, yc + 0.12, yc + 0.16, 0.15, cd - 0.15, "u")
    dm = mesh.detail
    for f in (0.12, 0.5, 0.88):
        u = cu0 + (cu1 - cu0) * f
        tip, base = wl.P(u, yc + 0.12, cd - 0.2), wl.P(u, yc + 1.6, 0.0)
        E = (eu[0] * 0.025, 0.0, -eu[1] * 0.025)
        pts = [(tip[0] - E[0], tip[1], tip[2] - E[2]), (tip[0] + E[0], tip[1], tip[2] + E[2]),
               (base[0] + E[0], base[1], base[2] + E[2]), (base[0] - E[0], base[1], base[2] - E[2])]
        dm.face("photonics_steel", pts)
        dm.face("photonics_steel", pts[::-1])
    # the fibre-optic sign: a plain lit band on a dark panel over the canopy (no lettering)
    wl.block(mesh, "photonics_sign", u0 + 0.6, u1 - 0.6, y_top + 0.1, y_top + 0.55, 0.0, 0.12, "fudlr")
    _lit_quad(ctx, wl.xy(u0 + 0.75), wl.xy(u1 - 0.75), nrm, 0.13, 0.0, 1.0, y_top + 0.22, y_top + 0.43, "lit_cool",
              [(15.0, 35.9)])
    return u0, u1


def landmark_photonics(mesh, b, ctx, rng, vols):
    """Photonics Center: the three-storey base fills the footprint; the nine storeys above stand
    PHO_SETBACK behind it between four corner towers that rise over the roof under plain caps."""
    v = vols[0]
    v.style, v.bands, v.tint, v.use = "brick", (B_PHOTONICS, B_BRICK_GROUND, PHO_BAY), None, "office"
    raw = oriented(v.rings[0], True)
    exclude = {b.ref}
    mat, plain = "facade_0", "wall_brick"
    y_eave = v.top + roof_up(v.top)              # 48.6: the filed 49.5 m is the parapet top
    y_par = y_eave + 0.9
    out_b = wall_out(v.top)
    ring_b = offset_ring(raw, out_b)             # base walls
    ring_u = offset_ring(raw, out_b - PHO_SETBACK)  # upper walls
    n = len(raw)
    rise = (y_eave - PHO_BASE_TOP) / 9.0
    base_rows = [(-0.2, PHO_GROUND, B_BRICK_GROUND), (PHO_GROUND, PHO_GROUND + 4.2, B_PHOTONICS),
                 (PHO_GROUND + 4.2, PHO_BASE_TOP, B_PHOTONICS)]
    upper_rows = [(PHO_BASE_TOP + rise * k, PHO_BASE_TOP + rise * (k + 1), B_PHOTONICS) for k in range(9)]
    west = min(range(n), key=lambda i: right_normal(raw[i], raw[(i + 1) % n])[0])   # St Mary's St front
    south = min(range(n), key=lambda i: right_normal(raw[i], raw[(i + 1) % n])[1])  # the Pike side
    tw = PHO_TOWER
    framed, sills, upper_framed = [], [], []
    for i in range(n):
        j = (i + 1) % n
        nrm = right_normal(raw[i], raw[j])
        party, nh = photonics_metcalf_hojo_party(ctx, raw[i], raw[j], nrm, exclude)
        above = nh if party else None
        a, bb = ring_b[i], ring_b[j]
        # the base: three storeys; the entrance recess on St Mary's St
        if i == west and not party:
            u0, u1 = photonics_metcalf_hojo_pho_entry(mesh, ctx, a, bb, nrm, PHO_GROUND)
            wl = LmbWall(a, bb, nrm)
            for (p, q) in ((a, wl.xy(u0)), (wl.xy(u1), bb)):
                st = photonics_metcalf_hojo_storeys(mesh, ctx, v, p, q, nrm, base_rows[:1], 2.9, mat, plain)
                framed += st
            framed += photonics_metcalf_hojo_storeys(mesh, ctx, v, a, bb, nrm, base_rows[1:], PHO_BAY, mat, plain, floor0=1)
        else:
            st = photonics_metcalf_hojo_storeys(mesh, ctx, v, a, bb, nrm, base_rows, PHO_BAY, mat, plain, above=above)
            (sills if i == south else framed).extend(st)
        # granite base course (within BLK_PROUD of the wall) and the base's concrete cornice
        if not party:
            if i == west:
                for (p, q) in ((a, LmbWall(a, bb, nrm).xy(u0)), (LmbWall(a, bb, nrm).xy(u1), bb)):
                    blk_slab(mesh, "photonics_granite", p, q, nrm, -0.2, 0.55, 0.08)
            else:
                blk_slab(mesh, "photonics_granite", a, bb, nrm, -0.2, 0.55, 0.08, ends=False)
            blk_slab(mesh, "photonics_concrete", a, bb, nrm, PHO_BASE_TOP - 0.7, PHO_BASE_TOP, 0.3, ends=False, bottom=True, top=False)
        # the nine upper storeys, between the towers
        ua, ub = ring_u[i], ring_u[j]
        L = dist(ua, ub)
        eu = ((ub[0] - ua[0]) / L, (ub[1] - ua[1]) / L)
        s0 = tw + PHO_TOWER_OUT * 0.5   # runs a little into the towers: no gap at a skewed corner
        p, q = (ua[0] + eu[0] * s0, ua[1] + eu[1] * s0), (ub[0] - eu[0] * s0, ub[1] - eu[1] * s0)
        st = photonics_metcalf_hojo_storeys(mesh, ctx, v, p, q, nrm, upper_rows, PHO_BAY, mat, plain, above=above, floor0=3)
        (upper_framed if i == west else sills).extend(st)
    ring_c = offset_ring(raw, out_b + 0.3)
    mesh.flat("photonics_concrete", [ring_c, list(reversed(ring_u))], PHO_BASE_TOP, True)
    # roof and parapet over the upper storeys
    photonics_metcalf_hojo_parapet(mesh, ring_u, y_eave, y_par, plain, "photonics_concrete", roof="roof_gravel")
    # the four corner towers: brick shafts with the band's windows, a plain stage over the roof
    # and a plain concrete cap (crown form NOT RESOLVED)
    y_tw = y_par + PHO_TOWER_RISE
    for i in range(n):
        P = ring_u[i]
        d1 = ring_u[(i + 1) % n]
        d2 = ring_u[i - 1]
        e1 = ((d1[0] - P[0]) / dist(P, d1), (d1[1] - P[1]) / dist(P, d1))
        e2 = ((d2[0] - P[0]) / dist(P, d2), (d2[1] - P[1]) / dist(P, d2))
        quad = [P, (P[0] + e1[0] * tw, P[1] + e1[1] * tw), (P[0] + (e1[0] + e2[0]) * tw, P[1] + (e1[1] + e2[1]) * tw),
                (P[0] + e2[0] * tw, P[1] + e2[1] * tw)]
        tr = offset_ring(oriented(quad, True), PHO_TOWER_OUT)
        m = len(tr)
        for k in range(m):
            ta, tb = tr[k], tr[(k + 1) % m]
            tn = right_normal(ta, tb)
            out_a, out_b2 = not point_in_ring(ta, ring_u), not point_in_ring(tb, ring_u)
            if out_a and out_b2:      # a face on the street: the band's windows, a plain stage on top
                sills += photonics_metcalf_hojo_storeys(mesh, ctx, v, ta, tb, tn, upper_rows, 3.4, mat, plain, floor0=3)
                rows = [(y_eave, y_tw - 1.0, B_PHOTONICS)]
            elif out_a or out_b2:     # a return, PHO_TOWER_OUT deep where it leaves the wall: plain
                rows = [(PHO_BASE_TOP, y_tw - 1.0, B_PHOTONICS)]
            else:                     # an inner face: seen only above the roof
                rows = [(y_eave - 0.2, y_tw - 1.0, B_PHOTONICS)]
            photonics_metcalf_hojo_storeys(mesh, ctx, v, ta, tb, tn, rows, 99.0, mat, plain, lit=False)
            # a concrete band where the shaft meets the stage over the roof
            blk_slab(mesh, "photonics_concrete", ta, tb, tn, y_par - 0.5, y_par, 0.12, ends=False, bottom=True)
        # the cap: a concrete slab with a lip, and a low plinth on it
        cap = offset_ring(tr, 0.35)
        mesh.prism("photonics_concrete", cap, y_tw - 1.0, y_tw - 0.4, top_mat="photonics_concrete", bottom=True)
        mesh.prism("photonics_concrete", offset_ring(tr, -0.6), y_tw - 0.4, y_tw, top_mat="roof_light")
        ctx.record(offset_ring(tr, -out_b), PHO_BASE_TOP, y_tw - 0.4)
    # rooftop plant, centred between the towers (generic treatment)
    centre, eu, ev, hu, hv = obb(ring_u)
    mesh.box("mech", centre, eu, min(9.0, hu * 0.35), min(5.0, hv * 0.4), y_eave, y_eave + 3.2, top_mat="roof_metal")
    mesh.box("trim_metal", (centre[0] + eu[0] * 4.0, centre[1] + eu[1] * 4.0), eu, 2.0, 1.6, y_eave + 3.2, y_eave + 4.1,
             top_mat="glass_dark")
    # close-up pieces: full frames on the base storeys facing St Mary's St and Babbitt St, sills
    # elsewhere and on every upper storey (B_BRICK_GROUND's two mullions come from LMB_LIGHTS)
    lmb_windows(mesh.detail, framed, "photonics_frame", "photonics_concrete", full=3, upper="sill")
    lmb_windows(mesh.detail, sills, "photonics_frame", "photonics_concrete", full=0, upper="sill")
    lmb_windows(mesh.detail, upper_framed, "photonics_frame", "photonics_concrete", full=0, upper="frame")
    ctx.record(v.rings[0], 0.0, PHO_BASE_TOP)
    ctx.record(offset_ring(v.rings[0], -PHO_SETBACK), PHO_BASE_TOP, y_par)
    return y_tw


# ---- Metcalf Science Center, 590 Comm Ave ------------------------------------------------------
# b5 8a / 10, OPEN-ITEMS (h)3: a 1910s loft (a tire and battery distributor's), three joined
# industrial masses with different window grids and parapets, converted 1983; an atrium in the old
# gap between two of them with large green pipes running the full height, seen through the glazing
# (#2E7D4F); a two-storey HVAC box on the 18.3 m roof (2008; #9A9A96, size ESTIMATE). Brick
# #8E5346, trim #B9AFA2 (b5 10, inferred). Architect and facade materials NOT RESOLVED: the
# industrial loft treatment (steel windows in brick, cream lintels and sills) of the auto row.
# Where each mass starts along the Comm Ave face is not in the survey: ESTIMATE. u runs west
# along the north (Comm Ave) face from its east end.
MET_MASSES = (
    # (u0, u1, bay of its window grid, tint, parapet: (height, kind))
    (-30.0, 24.0, 5.4, "facade_0", (0.9, "coping")),
    (30.0, 50.0, 3.6, "facade_deep", (1.5, "corbel")),
    (50.0, 90.0, 4.5, "facade_faded", (0.9, "cornice")),
)
MET_ATRIUM = (24.0, 30.0)   # the glazed gap (ESTIMATE width)
MET_ATRIUM_D = 3.5          # how deep the glazed front of the atrium is open to view (ESTIMATE)
MET_PLANT = (16.0, 10.0, 6.5)   # the HVAC box, w x d x h (ESTIMATE, carried from BLK_NOTES)


def photonics_metcalf_hojo_met_cut(raw, O, eu, u0, u1):
    """The part of the footprint between u0 and u1 (CCW), and which of its edges lie on a cut."""
    c0 = O[0] * eu[0] + O[1] * eu[1]
    poly = clip_halfplane(raw, -eu[0], -eu[1], c0 + u0)
    poly = clip_halfplane(poly, eu[0], eu[1], -c0 - u1) if poly else []
    poly = clean_ring(poly, min_len=0.05) if len(poly) >= 3 else []
    if len(poly) < 3:
        return None, None
    poly = oriented(poly, True)
    cuts = []
    m = len(poly)
    for k in range(m):
        p, q = poly[k], poly[(k + 1) % m]
        up, uq = p[0] * eu[0] + p[1] * eu[1] - c0, q[0] * eu[0] + q[1] * eu[1] - c0
        cuts.append(any(abs(up - c) < 0.02 and abs(uq - c) < 0.02 for c in (u0, u1)))
    return poly, cuts


def photonics_metcalf_hojo_met_windows(det, storeys, mullions):
    """Lintels, sills and jambs round the painted steel windows (blk_windows) and, where asked, the
    steel sash bars on the painted lines of B_ORD_UPPER (5 mullions, 2 transoms), in front of the
    lit quads (0.12 m)."""
    for (wl, y0, y1, band, nb, k) in storeys:
        a, b = wl.xy(0.0), wl.xy(wl.L)
        e = {"a": a, "b": b, "n": wl.n}
        blk_windows(det, band, e, y0, y1, nb, "photonics_trim", frame="ord_steel" if mullions else None)
        if not mullions:
            continue
        h = y1 - y0
        for i in range(nb):
            for px in (30, 47, 64, 81, 98):
                t = (i + px / TEX_W) / nb
                blk_post(det, "ord_steel", a, b, t, wl.n, 0.025, y1 - h * 47 / BAND_H, y1 - h * 13 / BAND_H, 0.14)
            for py in (23, 36):
                yc = y1 - h * py / BAND_H
                blk_slab(det, "ord_steel", blk_at(a, b, (i + 16 / TEX_W) / nb, wl.n), blk_at(a, b, (i + 112 / TEX_W) / nb, wl.n),
                         wl.n, yc - 0.025, yc + 0.025, 0.14, ends=False, bottom=True)


def landmark_metcalf(mesh, b, ctx, rng, vols):
    """Metcalf Science Center: three loft masses side by side along Comm Ave, the glazed atrium
    with its green pipes in the gap between the east and middle ones, the HVAC box on the roof."""
    v = vols[0]
    v.style, v.bands, v.tint, v.use = "brick", None, None, "office"
    raw = oriented(v.rings[0], True)
    n = len(raw)
    exclude = {b.ref}
    north = max(range(n), key=lambda i: right_normal(raw[i], raw[(i + 1) % n])[1] * dist(raw[i], raw[(i + 1) % n]))
    O, Q = raw[north], raw[(north + 1) % n]
    eu = ((Q[0] - O[0]) / dist(O, Q), (Q[1] - O[1]) / dist(O, Q))
    nN = right_normal(O, Q)
    y_eave = v.top + roof_up(v.top)            # 17.4; the filed 18.3 m is the parapet top
    out = wall_out(v.top)
    g = (y_eave - 4.2) / 4.0
    rows = [(-0.2, 4.2, B_ORD_UPPER)] + [(4.2 + g * k, 4.2 + g * (k + 1), B_ORD_UPPER) for k in range(4)]
    plain = "wall_brick"
    top = y_eave + 0.9
    for (u0, u1, bay, tint, (ph, kind)) in MET_MASSES:
        poly, cuts = photonics_metcalf_hojo_met_cut(raw, O, eu, u0, u1)
        if not poly:
            continue
        ring_o = offset_ring_var(poly, [0.0 if c else out for c in cuts])
        m = len(poly)
        st_front, st_other = [], []
        for k in range(m):
            if cuts[k]:
                continue
            a, bb = ring_o[k], ring_o[(k + 1) % m]
            nrm = right_normal(poly[k], poly[(k + 1) % m])
            party, nh = photonics_metcalf_hojo_party(ctx, poly[k], poly[(k + 1) % m], nrm, exclude)
            st = photonics_metcalf_hojo_storeys(mesh, ctx, v, a, bb, nrm, rows, bay, tint, plain, above=nh if party else None)
            # Comm Ave plaza and Blandford St get the sash bars; Beacon St and the east side the trim
            (st_front if nrm[1] > 0.7 or nrm[0] < -0.7 else st_other).extend(st)
            if not party:
                blk_slab(mesh, "photonics_granite", a, bb, nrm, -0.2, 0.6, 0.07, ends=False)
            # a cream band course over the ground storey
            blk_slab(mesh, "photonics_trim", a, bb, nrm, 4.05, 4.35, 0.1, ends=False, bottom=True)
        y_p = y_eave + ph
        walls = [k for k in range(m)]
        photonics_metcalf_hojo_parapet(mesh, ring_o, y_eave, y_p, plain, "photonics_trim", lip=0.06, cap_h=0.14,
                                       roof="roof_gravel", walls=walls)
        if kind == "corbel":     # a corbelled brick band under a taller parapet
            for k in range(m):
                if not cuts[k]:
                    blk_slab(mesh, plain, ring_o[k], ring_o[(k + 1) % m], right_normal(poly[k], poly[(k + 1) % m]),
                             y_eave + 0.25, y_eave + 0.6, 0.12, ends=False, bottom=True)
        elif kind == "cornice":  # a projecting cast-stone cornice band at the roof line
            for k in range(m):
                if not cuts[k]:
                    blk_slab(mesh, "photonics_trim", ring_o[k], ring_o[(k + 1) % m], right_normal(poly[k], poly[(k + 1) % m]),
                             y_eave - 0.45, y_eave + 0.05, 0.32, ends=False, bottom=True)
        photonics_metcalf_hojo_met_windows(mesh.detail, st_front, True)
        photonics_metcalf_hojo_met_windows(mesh.detail, st_other, False)
        ctx.record(poly, 0.0, y_p)
        top = max(top, y_p)
    # the atrium in the gap: open to view behind the Comm Ave glazing line, glazed on Beacon St
    poly, cuts = photonics_metcalf_hojo_met_cut(raw, O, eu, *MET_ATRIUM)
    if poly:
        c0 = O[0] * eu[0] + O[1] * eu[1]
        ua, ub = MET_ATRIUM
        # the north edge of the gap and the plane of the glazing (the walls' line)
        on = [k for k in range(len(poly)) if not cuts[k] and right_normal(poly[k], poly[(k + 1) % len(poly)])[1] > 0.7]
        ring_o = offset_ring_var(poly, [0.0 if c else out for c in cuts])
        m = len(poly)
        for k in range(m):
            if cuts[k] or k in on:
                continue
            a, bb = ring_o[k], ring_o[(k + 1) % m]
            nrm = right_normal(poly[k], poly[(k + 1) % m])
            vb, vt = band_v(B_GLASS)
            mesh.wall("glassfacade_0", a, bb, -0.2, y_eave, (0.0, max(1.0, float(round(dist(a, bb) / 3.0))), vb, vt))
        mesh.flat("glass_dark", [ring_o], y_eave - 0.05, True)   # the glazed roof
        for k in on:
            a, bb = ring_o[k], ring_o[(k + 1) % m]
            nrm = right_normal(poly[k], poly[(k + 1) % m])
            wl = LmbWall(a, bb, nrm)
            D = MET_ATRIUM_D + out
            L = wl.L
            eu2 = wl.eu
            # dim interior wall at the back, the two brick side walls, a floor and the ceiling
            pa, pb = wl.xy(0.0, -D), wl.xy(L, -D)
            mesh.wall("photonics_atrium", pa, pb, -0.2, y_eave)
            photonics_metcalf_hojo_vquad(mesh, plain, wl.xy(0.0, -D), wl.xy(0.0, 0.0), -0.2, y_eave, eu2)
            photonics_metcalf_hojo_vquad(mesh, plain, wl.xy(L, -D), wl.xy(L, 0.0), -0.2, y_eave, (-eu2[0], -eu2[1]))
            photonics_metcalf_hojo_hquad(mesh, "photonics_granite", [pa, pb, wl.xy(L, 0.0), wl.xy(0.0, 0.0)], 0.03)
            photonics_metcalf_hojo_hquad(mesh, "photonics_atrium", [pa, pb, wl.xy(L, 0.0), wl.xy(0.0, 0.0)], y_eave - 0.1, up=False)
            # its floors glow at night behind the pipes
            for fk in range(len(rows)):
                ya, yb, _ = rows[fk]
                _lit_quad(ctx, pa, pb, nrm, 0.05, 0.04, 0.96, ya + 0.6, yb - 0.4, "lit_neutral",
                          [(15.2 + 0.3 * fk, 23.0 + 0.4 * fk)])
            # the green pipes: three, full height, turning back into the wall at the top
            for f in (0.22, 0.5, 0.78):
                c = wl.xy(L * f, -D * 0.45)
                photonics_metcalf_hojo_prism(mesh, "photonics_pipe", c, 0.38, 0.0, y_eave - 1.4, 8)
                cb = wl.xy(L * f, -D)
                mesh.box("photonics_pipe", ((c[0] + cb[0]) / 2, (c[1] + cb[1]) / 2), (wl.n[0], wl.n[1]),
                         dist(c, cb) / 2 + 0.38, 0.38, y_eave - 2.15, y_eave - 1.4, top_mat="photonics_pipe", bottom=True)
                photonics_metcalf_hojo_prism(mesh, "photonics_concrete", c, 0.6, 0.0, 0.45, 8, top="photonics_concrete")
                for yf in [r[0] for r in rows[1:]]:   # flanges at each floor (detail)
                    photonics_metcalf_hojo_prism(mesh.detail, "photonics_pipe", c, 0.46, yf - 0.1, yf + 0.1, 8, top="photonics_pipe")
            # the glazing line: steel mullions (silhouette) and transoms at the floors (detail)
            nm = max(2, round(L / 1.5))
            for k2 in range(nm + 1):
                uc = min(max(L * k2 / nm, 0.07), L - 0.07)
                wl.block(mesh, "photonics_steel", uc - 0.07, uc + 0.07, -0.2, y_eave, -0.05, 0.12, "flr")
            for yf in [r[0] for r in rows[1:]] + [y_eave - 0.3]:
                wl.bar(mesh.detail, "photonics_steel", 0.0, L, yf - 0.06, yf + 0.06, 0.12, -0.05)
            # a pair of glazed doors at the foot of the glazing
            wl.block(mesh, "photonics_frame", L / 2 - 1.3, L / 2 + 1.3, 2.4, 2.6, -0.05, 0.14, "fud")
            blk_doorway(mesh, a, bb, nrm, 0.5, 1.1, 0.0, 2.4, "photonics_frame", "photonics_frame", glazed=True)
        ctx.record(poly, 0.0, y_eave + 0.9)
    # the two-storey HVAC box, centred on the roof
    centre, oe, ov, hu, hv = obb(raw)
    pw, pd, ph = MET_PLANT
    pc = (centre[0] - nN[0] * 3.0, centre[1] - nN[1] * 3.0)
    mesh.box("photonics_hvac", pc, eu, pw / 2, pd / 2, y_eave, y_eave + ph, top_mat="roof_metal")
    mesh.box("photonics_louvre", pc, eu, pw / 2 + 0.05, pd / 2 + 0.05, y_eave, y_eave + 0.5, top_mat="photonics_louvre")
    for s in (-1, 1):    # exhaust fans on its roof
        fc = (pc[0] + eu[0] * s * pw * 0.25, pc[1] + eu[1] * s * pw * 0.25)
        photonics_metcalf_hojo_prism(mesh, "trim_metal", fc, 1.3, y_eave + ph, y_eave + ph + 0.9, 8, top="glass_dark")
    # louvre blades on its upper storey (detail)
    corners = [(pc[0] + eu[0] * su * pw / 2 + nN[0] * sv * pd / 2, pc[1] + eu[1] * su * pw / 2 + nN[1] * sv * pd / 2)
               for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    corners = oriented(corners, True)
    for k in range(4):
        a, bb = corners[k], corners[(k + 1) % 4]
        nrm = right_normal(a, bb)
        for yl in [y_eave + ph * 0.5 + 0.45 * i for i in range(7)]:
            blk_slab(mesh.detail, "photonics_louvre", a, bb, nrm, yl, yl + 0.12, 0.07, ends=False, bottom=True)
    return max(top, y_eave + ph + 0.9)


# ---- The HoJo, 575 Comm Ave (a 1963 motor hotel, now a BU residence) --------------------------
# b5 8a row 89, OPEN-ITEMS (h)2: seven room floors over two open-sided parking decks (B+8 READ;
# the decks ESTIMATE), long unbroken horizontal ribbon-window banding (a motel), the only mid-
# century slab in a brick run; spandrel #B8B2A6, deck #A8A69F, glass #36424A (ESTIMATE,
# unsourced). Height 24.0 m, the lower end of the 24-26 m ESTIMATE. No name and no sign.
# The low two-level front part (OSM building:part) is not described: the generic treatment of a
# lobby block, a glazed ground storey and one banded storey.
HOJO_DECK = 2.6         # storey of each open parking deck (ESTIMATE)
HOJO_SPAN = 6.6         # deck column spacing (ESTIMATE)
HOJO_CORE = 5.0         # the decks are open this deep before the enclosed core (ESTIMATE)
HOJO_SPANDREL = 1.0     # spandrel band under each ribbon window (ESTIMATE)
HOJO_ROOM = 3.9         # room width along the ribbon, two lights a room (ESTIMATE)
HOJO_RECESS = 0.1       # glass behind the spandrel face


def photonics_metcalf_hojo_ribbon(mesh, ctx, v, a, b, nrm, floors, y_top, rooms=True):
    """Motel banding on one wall: per floor a spandrel (proud) and a recessed ribbon window with
    mullions (detail), lit room by room at night; a solid band from the last floor to y_top."""
    wl = LmbWall(a, b, nrm)
    L = wl.L
    det = mesh.detail
    nr = max(1, round(L / HOJO_ROOM))
    R = -HOJO_RECESS
    for k, (y0, y1) in enumerate(floors):
        ys = y0 + HOJO_SPANDREL
        mesh.wall("photonics_spandrel", a, b, y0, ys)
        # recess: sill (up), head (down), glass
        wl.block(mesh, "photonics_spandrel", 0.0, L, ys - 0.02, ys, R, 0.0, "u")
        wl.block(mesh, "photonics_spandrel", 0.0, L, y1, y1 + 0.02, R, 0.0, "d")
        mesh.wall("photonics_glass", wl.xy(0.0, R), wl.xy(L, R), ys, y1)
        for (uu, sg) in ((0.0, 1), (L, -1)):   # ends of the recess
            photonics_metcalf_hojo_vquad(mesh, "photonics_spandrel", wl.xy(uu, R), wl.xy(uu, 0.0), ys, y1,
                                         (wl.eu[0] * sg, wl.eu[1] * sg))
        # mullions: a heavier one between rooms, a light one mid-room
        for i in range(nr):
            u = L * i / nr
            if i:
                wl.block(det, "photonics_mullion", u - 0.06, u + 0.06, ys, y1, R, 0.0, "flr")
            um = L * (i + 0.5) / nr
            wl.block(det, "photonics_mullion", um - 0.03, um + 0.03, ys, y1, R, -0.02, "flr")
        if rooms and ctx.lit is not None:
            r = random.Random(h32(f"{v.key}|{k}|{a[0]:.1f},{a[1]:.1f}"))
            for i in range(nr):
                room = _room_schedule(r, v.use)
                if room is None:
                    continue
                on, off, morning = room
                spans = [(on, off)] + ([(29.3 + r.random() * 0.8, 31.0 + r.random() * 0.6)] if morning and off < 29 else [])
                mat = "lit_warm" if r.random() < 0.6 else "lit_soft"
                _lit_quad(ctx, wl.xy(0.0, R), wl.xy(L, R), nrm, 0.02, (i + 0.03) / nr, (i + 0.97) / nr,
                          ys + 0.04, y1 - 0.04, mat, spans)
    mesh.wall("photonics_spandrel", a, b, floors[-1][1], y_top)


def landmark_hojo(mesh, b, ctx, rng, vols):
    """The HoJo: the slab's long faces are two open parking decks (columns, deck edges with a
    guard wall, a dim core behind) under seven floors of ribbon windows and spandrels; the end
    walls are blank; a parapet with a coping; the low front part a glazed lobby block."""
    exclude = {b.ref} | {f"{p['type']}/{p['id']}" for p in b.parts}
    top = 0.0
    for v in vols:
        raw = oriented(v.rings[0], True)
        n = len(raw)
        out = wall_out(v.top)
        ring = offset_ring(raw, out)
        y_eave = v.top + roof_up(v.top)
        v.style, v.use = "concrete", "dorm"
        if v.top > 12.0:
            # ---- the slab: 2 decks + 7 room floors
            y_d = HOJO_DECK * 2
            rise = (y_eave - y_d) / 7.0
            floors = [(y_d + rise * k, y_d + rise * (k + 1)) for k in range(7)]
            longs = [i for i in range(n) if dist(raw[i], raw[(i + 1) % n]) > 20.0]
            for i in range(n):
                j = (i + 1) % n
                a, bb = ring[i], ring[j]
                nrm = right_normal(raw[i], raw[j])
                if i in longs:
                    photonics_metcalf_hojo_ribbon(mesh, ctx, v, a, bb, nrm, floors, y_eave)
                    wl = LmbWall(a, bb, nrm)
                    L = wl.L
                    # the deck edges: a beam and guard wall at the upper deck, the first room
                    # floor's slab edge above it; columns between
                    wl.block(mesh, "photonics_deck", 0.0, L, HOJO_DECK - 0.35, HOJO_DECK + 1.0, -0.25, 0.0, "fud")
                    wl.block(mesh, "photonics_deck", 0.0, L, y_d - 0.4, y_d, -0.25, 0.0, "fd")
                    nc = max(1, round(L / HOJO_SPAN))
                    for c in range(nc + 1):
                        uc = min(max(L * c / nc, 0.3), L - 0.3)
                        wl.block(mesh, "photonics_deck", uc - 0.3, uc + 0.3, -0.2, y_d - 0.4, -0.55, 0.05, "flr")
                    # a pale line along the upper deck's guard top (detail): its steel rail
                    wl.bar(mesh.detail, "trim_metal", 0.0, L, HOJO_DECK + 1.0, HOJO_DECK + 1.06, 0.03, -0.2)
                else:
                    # blank end walls (and the stair jog), full height
                    mesh.wall("photonics_spandrel", a, bb, -0.2, y_eave)
            # inside the decks: the core, the deck floors and their undersides
            centre, eu, ev, hu, hv = obb(raw)
            core = [(centre[0] + eu[0] * su * (hu - HOJO_CORE) + ev[0] * sv * (hv - HOJO_CORE),
                     centre[1] + eu[1] * su * (hu - HOJO_CORE) + ev[1] * sv * (hv - HOJO_CORE))
                    for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            core = oriented(core, True)
            if hv > HOJO_CORE + 1.0:
                for i in range(len(core)):
                    p, q = core[i], core[(i + 1) % len(core)]
                    mesh.wall("photonics_deck_core", p, q, -0.2, y_d)
                    # the decks' lights wash the core walls all night: one strip under each ceiling
                    if dist(p, q) > 20.0:
                        for yc in (HOJO_DECK - 0.35, y_d - 0.4):
                            _lit_quad(ctx, p, q, right_normal(p, q), 0.04, 0.02, 0.98, yc - 0.9, yc - 0.15,
                                      "lit_neutral", [(16.2, 30.8)])
                inner = offset_ring(raw, out - 0.25)
                hole = list(reversed(core))
                mesh.flat("photonics_deck_floor", [inner, hole], 0.04, True)
                mesh.flat("photonics_deck_floor", [inner, hole], HOJO_DECK, True)
                mesh.flat("photonics_deck_soffit", [inner, hole], HOJO_DECK - 0.35, False)
                mesh.flat("photonics_deck_soffit", [inner, hole], y_d - 0.4, False)
                # painted stall lines on both deck floors, in the open bays (detail)
                for i in range(len(core)):
                    p, q = core[i], core[(i + 1) % len(core)]
                    Lc = dist(p, q)
                    if Lc < 20.0:
                        continue
                    cw = LmbWall(p, q)
                    for yfl in (0.05, HOJO_DECK + 0.01):
                        for c in range(1, int(Lc / 2.6)):
                            u = c * 2.6
                            photonics_metcalf_hojo_hquad(mesh.detail, "trim_white", [cw.xy(u - 0.05, 0.3), cw.xy(u + 0.05, 0.3),
                                                                                       cw.xy(u + 0.05, 4.6), cw.xy(u - 0.05, 4.6)], yfl)
                # interior columns along the core face (detail)
                for i in range(len(core)):
                    p, q = core[i], core[(i + 1) % len(core)]
                    Lc = dist(p, q)
                    if Lc < 20.0:
                        continue
                    cw = LmbWall(p, q)
                    ncol = max(1, round(Lc / HOJO_SPAN))
                    for c in range(1, ncol):
                        cw.block(mesh.detail, "photonics_deck", Lc * c / ncol - 0.25, Lc * c / ncol + 0.25, -0.2, y_d - 0.4,
                                 0.0, 0.5, "flr")
            y_p = y_eave + 0.9
            photonics_metcalf_hojo_parapet(mesh, ring, y_eave, y_p, "photonics_spandrel", "photonics_deck", roof="roof_light")
            # a small lift overrun and stair bulkhead at the west end (generic)
            centre, eu, ev, hu, hv = obb(raw)
            wend = (centre[0] - eu[0] * hu * 0.8, centre[1] - eu[1] * hu * 0.8) if eu[0] > 0 else \
                (centre[0] + eu[0] * hu * 0.8, centre[1] + eu[1] * hu * 0.8)
            mesh.box("photonics_spandrel", wend, eu, 3.0, 2.6, y_eave, y_eave + 3.0, top_mat="roof_dark")
            mesh.box("mech", (centre[0], centre[1]), eu, 4.0, 2.2, y_eave, y_eave + 1.6, top_mat="roof_metal")
            ctx.record(v.rings[0], 0.0, y_p)
            top = max(top, y_eave + 3.0)
        else:
            # ---- the low front part: glazed ground storey, one banded storey, a coping
            y1 = min(3.8, y_eave * 0.5)
            fronts = []
            for i in range(n):
                j = (i + 1) % n
                a, bb = ring[i], ring[j]
                nrm = right_normal(raw[i], raw[j])
                L = dist(a, bb)
                vb, vt = band_v(B_LOBBY)
                if L > 3.0:
                    nl = max(1, round(L / 2.8))
                    mesh.wall("facade_0", a, bb, -0.2, y1, (0.0, float(nl), vb, vt))
                    photonics_metcalf_hojo_lobby_bars(mesh.detail, LmbWall(a, bb, nrm), nl, -0.2, y1)
                    _lit_quad(ctx, a, bb, nrm, 0.06, 0.0, 1.0, 0.0, y1 - (y1 + 0.2) * 6.5 / BAND_H, "lit_soft", [(15.2, 24.2)])   # (not 15.0-24.5: LIT_SKIP_SCHEDULE)
                    photonics_metcalf_hojo_ribbon(mesh, ctx, v, a, bb, nrm, [(y1, y_eave - 0.4)], y_eave, rooms=False)
                    blk_slab(mesh, "photonics_deck", a, bb, nrm, y1 - 0.25, y1 + 0.05, 0.12, ends=False, bottom=True)
                    if nrm[1] < -0.9:
                        fronts.append((a, bb, nrm))
                else:
                    mesh.wall("photonics_spandrel", a, bb, -0.2, y_eave)
            for (a, bb, nrm) in fronts[:1]:
                blk_doorway(mesh, a, bb, nrm, 0.5, 1.0, 0.0, 2.5, "photonics_frame", "photonics_frame", glazed=True)
                blk_canopy(mesh, a, bb, nrm, 0.5, 2.2, 2.9, depth=1.4, mat="photonics_deck")
            y_p = y_eave + 0.6
            photonics_metcalf_hojo_parapet(mesh, ring, y_eave, y_p, "photonics_spandrel", "photonics_deck", roof="roof_gravel")
            ctx.record(v.rings[0], 0.0, y_p)
            top = max(top, y_p)
    return top


# ------------------------------------------------------------------------------------------------

# Morse Auditorium, the College of Fine Arts and the Booth Theatre (morse-cfa-booth). Shared small
# helpers first (prefix morse_cfa_booth_), then one landmark function per building. A wall frame W
# maps (u metres along the wall from a, y up, o metres out along the outward normal) to a glTF
# point, W["P"](u, y, o). Close-up pieces go on mesh.detail; anything that makes the outline or is
# read from across the street stays on the mesh.
# ------------------------------------------------------------------------------------------------

def morse_cfa_booth_wall(a, b, nrm=None):
    L = dist(a, b)
    eu = ((b[0] - a[0]) / max(L, 1e-9), (b[1] - a[1]) / max(L, 1e-9))
    n = nrm or right_normal(a, b)

    def P(u, y, o=0.0):
        return (a[0] + eu[0] * u + n[0] * o, y, -(a[1] + eu[1] * u + n[1] * o))

    def xy(u, o=0.0):
        return (a[0] + eu[0] * u + n[0] * o, a[1] + eu[1] * u + n[1] * o)
    return {"a": a, "b": b, "L": L, "eu": eu, "n": n, "P": P, "xy": xy,
            "N": (n[0], 0.0, -n[1]), "E": (eu[0], 0.0, -eu[1])}


def morse_cfa_booth_face(m, mat, pts, want):
    """A planar polygon (glTF points) wound to face `want`. The fan starts at pts[0], which stays
    first, so a star-shaped polygon seen from pts[0] triangulates correctly."""
    nx = ny = nz = 0.0
    k = len(pts)
    for i in range(k):
        x1, y1, z1 = pts[i]
        x2, y2, z2 = pts[(i + 1) % k]
        nx += (y1 - y2) * (z1 + z2)
        ny += (z1 - z2) * (x1 + x2)
        nz += (x1 - x2) * (y1 + y2)
    if nx * want[0] + ny * want[1] + nz * want[2] < 0:
        pts = [pts[0]] + pts[1:][::-1]
    m.face(mat, pts)


def morse_cfa_booth_dir(W, du, dy, do=0.0):
    """A glTF direction from wall-space components."""
    E, N = W["E"], W["N"]
    return (E[0] * du + N[0] * do, dy, E[2] * du + N[2] * do)


def morse_cfa_booth_block(m, W, mat, u0, u1, y0, y1, o0, o1, faces="fudlr", void=False):
    """An axis-aligned block in wall space; `faces` picks front, up, down, left and right. A void
    (an opening's reveals) has its faces turned inward."""
    if u1 - u0 < 1e-4 or y1 - y0 < 1e-4 or o1 - o0 < 1e-4:
        return
    P, N, E = W["P"], W["N"], W["E"]
    sg = -1.0 if void else 1.0

    def f(m_, mat_, pts, want):
        morse_cfa_booth_face(m_, mat_, pts, (want[0] * sg, want[1] * sg, want[2] * sg))
    if "f" in faces:
        f(m, mat, [P(u0, y0, o1), P(u1, y0, o1), P(u1, y1, o1), P(u0, y1, o1)], N)
    if "u" in faces:
        f(m, mat, [P(u0, y1, o0), P(u1, y1, o0), P(u1, y1, o1), P(u0, y1, o1)], (0.0, 1.0, 0.0))
    if "d" in faces:
        f(m, mat, [P(u0, y0, o0), P(u1, y0, o0), P(u1, y0, o1), P(u0, y0, o1)], (0.0, -1.0, 0.0))
    if "l" in faces:
        f(m, mat, [P(u0, y0, o0), P(u0, y1, o0), P(u0, y1, o1), P(u0, y0, o1)], (-E[0], 0.0, -E[2]))
    if "r" in faces:
        f(m, mat, [P(u1, y0, o0), P(u1, y1, o0), P(u1, y1, o1), P(u1, y0, o1)], E)


def morse_cfa_booth_plate(m, W, mat, uy, o):
    """A flat polygon given in (u, y) on the plane o, facing out."""
    morse_cfa_booth_face(m, mat, [W["P"](u, y, o) for u, y in uy], W["N"])


def morse_cfa_booth_curve_face(m, W, mat, pts, o0, o1, inward):
    """The faces swept by a (u, y) polyline from plane o0 to plane o1 (an arch's soffit, a moulding's
    edge): each segment faces its left normal if `inward`, else its right normal."""
    P = W["P"]
    for (u0, y0), (u1, y1) in zip(pts, pts[1:]):
        du, dy = u1 - u0, y1 - y0
        want = morse_cfa_booth_dir(W, dy, -du) if inward else morse_cfa_booth_dir(W, -dy, du)
        morse_cfa_booth_face(m, mat, [P(u0, y0, o0), P(u1, y1, o0), P(u1, y1, o1), P(u0, y0, o1)], want)


def morse_cfa_booth_band(m, W, mat, inner, outer, o):
    """A flat band between two (u, y) polylines of equal length (an arch ring), on the plane o."""
    for i in range(len(inner) - 1):
        morse_cfa_booth_plate(m, W, mat, [inner[i], inner[i + 1], outer[i + 1], outer[i]], o)


def morse_cfa_booth_round(uc, hw, spring, k=6):
    """A round (semicircular) head over uc +- hw from `spring`: (u, y) left spring to right spring."""
    return [(uc - hw * math.cos(math.pi * j / k), spring + hw * math.sin(math.pi * j / k)) for j in range(k + 1)]


def morse_cfa_booth_tudor(uc, hw, spring, rise, r1=0.32, alpha=58.0, k1=2, k2=3):
    """A four-centred (Tudor) arch over uc +- hw from `spring`, `rise` m high at its point: small
    arcs of radius r1 * hw at the springs turning alpha degrees, then two flat arcs meeting at the
    apex. (u, y) points from the left spring to the right one."""
    r = r1 * hw
    al = math.radians(alpha)
    c1 = (uc - hw + r, spring)
    J = (c1[0] - r * math.cos(al), spring + r * math.sin(al))
    A = (uc, spring + rise)
    d = (math.cos(al), -math.sin(al))
    ax, ay = A[0] - J[0], A[1] - J[1]
    dot = ax * d[0] + ay * d[1]
    left = [(c1[0] - r * math.cos(al * j / k1), spring + r * math.sin(al * j / k1)) for j in range(k1 + 1)]
    if dot > 1e-6:
        R = (ax * ax + ay * ay) / (2 * dot)
        c2 = (J[0] + R * d[0], J[1] + R * d[1])
        t0 = math.atan2(J[1] - c2[1], J[0] - c2[0])
        t1 = math.atan2(A[1] - c2[1], A[0] - c2[0])
        left += [(c2[0] + R * math.cos(t0 + (t1 - t0) * j / k2), c2[1] + R * math.sin(t0 + (t1 - t0) * j / k2))
                 for j in range(1, k2 + 1)]
    else:
        left.append(A)
    right = [(2 * uc - u, y) for u, y in reversed(left[:-1])]
    return left + right


def morse_cfa_booth_offset_curve(pts, d):
    """A (u, y) polyline moved d to its left (outward for an arch drawn left to right)."""
    out = []
    n = len(pts)
    for i in range(n):
        p0, p1 = pts[max(0, i - 1)], pts[min(n - 1, i + 1)]
        du, dy = p1[0] - p0[0], p1[1] - p0[1]
        L = math.hypot(du, dy) or 1.0
        out.append((pts[i][0] - dy / L * d, pts[i][1] + du / L * d))
    return out


def morse_cfa_booth_lit(ctx, pts, mat, spans):
    """A lit-window quad (4 glTF points, wound to face out) with its schedule (on, off) spans."""
    if ctx.lit is None:
        return
    for on, off in spans:
        ctx.lit.face(mat, pts, [(on, off)] * 4)


def morse_cfa_booth_lit_plate(ctx, W, uy, o, mat, spans):
    """A lit quad on a wall plane, given as four (u, y) points counter-clockwise seen from outside."""
    morse_cfa_booth_lit(ctx, [W["P"](u, y, o) for u, y in uy], mat, spans)


def morse_cfa_booth_rings(v, ctx, exclude, out=None):
    """Party flags per edge (party_edges) and the rings moved out to the model's wall line (shared
    walls stay just inside the footprint, as build_volume does)."""
    v.party = True
    flags = party_edges(v, ctx, exclude)
    d = wall_out(v.top) if out is None else out
    rings_o = [offset_ring_var(r, [-SHARED_INSET if f[2] else d for f in fl]) for r, fl in zip(v.rings, flags)]
    return flags, rings_o


def morse_cfa_booth_cornice(m, ring_o, flags, y0, y1, proj, mat):
    """A projecting cornice or string course round a ring: front, soffit and top; none on shared walls."""
    ring_c = offset_ring_var(ring_o, [0.0 if f[2] else proj for f in flags])
    n = len(ring_o)
    for i in range(n):
        j = (i + 1) % n
        if flags[i][2] or dist(ring_o[i], ring_o[j]) < 0.05:
            continue
        a, b, ca, cb = ring_o[i], ring_o[j], ring_c[i], ring_c[j]
        m.wall(mat, ca, cb, y0, y1)
        m.face(mat, [(a[0], y0, -a[1]), (b[0], y0, -b[1]), (cb[0], y0, -cb[1]), (ca[0], y0, -ca[1])])
        m.face(mat, [(ca[0], y1, -ca[1]), (cb[0], y1, -cb[1]), (b[0], y1, -b[1]), (a[0], y1, -a[1])])


def morse_cfa_booth_parapet(m, ring_raw, ring_o, flags, y_roof, top, wall_mat, cap_mat, roof_mat, cap=0.08, cap_h=0.16):
    """A parapet from y_roof to top on the wall line, a coping cap_h deep standing cap m proud, its
    inner face back at the footprint, and the roof slab."""
    n = len(ring_o)
    ring_cap = offset_ring_var(ring_o, [0.0 if f[2] else cap for f in flags])
    for i in range(n):
        j = (i + 1) % n
        if dist(ring_o[i], ring_o[j]) < 0.05:
            continue
        a, b, ia, ib = ring_o[i], ring_o[j], ring_raw[i], ring_raw[j]
        if not flags[i][2]:
            m.wall(wall_mat, a, b, y_roof, top - cap_h)
            ca, cb = ring_cap[i], ring_cap[j]
            m.wall(cap_mat, ca, cb, top - cap_h, top)
            m.face(cap_mat, [(a[0], top - cap_h, -a[1]), (b[0], top - cap_h, -b[1]), (cb[0], top - cap_h, -cb[1]), (ca[0], top - cap_h, -ca[1])])
            m.face(cap_mat, [(ca[0], top, -ca[1]), (cb[0], top, -cb[1]), (ib[0], top, -ib[1]), (ia[0], top, -ia[1])])
            m.wall(wall_mat, ib, ia, y_roof, top)
    m.flat(roof_mat, [offset_ring_var(ring_raw, [-SHARED_INSET if f[2] else 0.0 for f in flags])], y_roof, True)


# ---- Morse Auditorium (602 Comm Ave at the Blandford St corner; b5 8a row 102, OPEN-ITEMS h4) ------
# Built as Temple Israel (Clarence H. Blackall, 1906): a three-level mass of salvaged white marble
# under heavy vine, with a green copper dome, the only dome on the stretch. Portico, window
# pattern and bay count are NOT RESOLVED: the openings follow the generic limestone bay (3.3 m) as
# round-headed windows, and no portico is drawn.
MORSE_BAY = 3.3              # generic limestone bay (STYLES); the survey gives no bay count
MORSE_CORNER = 1.2           # plain corner piers (ESTIMATE)
MORSE_RECESS = 0.32          # how deep the glass sits behind the marble face (ESTIMATE)
# Per level: (sill, spring of the round head, half width), all ESTIMATE within B+3 ~12 m (b5 8a).
MORSE_WINDOWS = ((0.9, 3.15, 0.62), (5.35, 6.95, 0.55), (8.45, 9.9, 0.5))
MORSE_LINES = (4.55, 7.95)   # string courses between the levels (ESTIMATE)
MORSE_CORNICE = (10.95, 11.45, 0.42)   # bottom, top, projection (ESTIMATE)
MORSE_TOP = 12.0             # parapet top: the survey's "B+3 ~12 m" mass
# Dome on a drum, centred on the mass: radius, drum top, dome springing, apex. The apex is the
# survey's 15.8 m ("B+3 ~12 m vs OSM 15.8: the dome and drum"); the radius and drum are ESTIMATE.
MORSE_DOME = (5.6, 12.75, 13.0, 15.8)
MORSE_DOOR = (0.95, 2.75)    # Comm Ave door: half width, spring of its round head (ESTIMATE)
MORSE_VINE = {"north": 0.85, "east": 0.85}  # share of piers carrying vine on the two street faces
MORSE_VINE_REST = 0.45       # elsewhere


def morse_cfa_booth_morse_openings(L, front, floor):
    """The openings of one level of one wall: [(u centre, half width, sill, spring)]."""
    span = L - 2 * MORSE_CORNER
    if span < 2.0:
        return []
    nb = max(1, int(round(span / MORSE_BAY)))
    sill, spring, hw = MORSE_WINDOWS[floor]
    out = []
    for i in range(nb):
        uc = MORSE_CORNER + (i + 0.5) * span / nb
        out.append((uc, hw, sill, spring))
    if front and floor == 0 and out:
        k = min(range(len(out)), key=lambda i: abs(out[i][0] - L / 2))
        out[k] = (out[k][0], MORSE_DOOR[0], 0.0, MORSE_DOOR[1])
    return out


def morse_cfa_booth_morse_wall(mesh, ctx, v, W, front, rng, face_name):
    """One marble wall with deep round-headed openings, their surrounds (close up), glass, lit
    quads and vine on the piers and between the levels."""
    P, L = W["P"], W["L"]
    dm = mesh.detail
    R = MORSE_RECESS
    levels = [morse_cfa_booth_morse_openings(L, front, f) for f in range(3)]
    # the wall face, level by level: full strips between the levels, piers and arch corners beside
    # the openings
    y = -0.2
    for f, ops in enumerate(levels):
        if not ops:
            continue
        z0 = min(o[2] for o in ops)
        z1 = max(o[3] + o[1] for o in ops)
        if z0 > y:
            morse_cfa_booth_plate(mesh, W, "morse_marble", [(0, y), (L, y), (L, z0), (0, z0)], 0.0)
        u = 0.0
        for uc, hw, sill, spring in ops:
            u0, u1, top = uc - hw, uc + hw, spring + hw
            morse_cfa_booth_plate(mesh, W, "morse_marble", [(u, z0), (u0, z0), (u0, z1), (u, z1)], 0.0)
            if sill > z0:
                morse_cfa_booth_plate(mesh, W, "morse_marble", [(u0, z0), (u1, z0), (u1, sill), (u0, sill)], 0.0)
            if top < z1:
                morse_cfa_booth_plate(mesh, W, "morse_marble", [(u0, top), (u1, top), (u1, z1), (u0, z1)], 0.0)
            head = morse_cfa_booth_round(uc, hw, spring)
            half = len(head) // 2
            morse_cfa_booth_plate(mesh, W, "morse_marble", [(u0, top)] + head[:half + 1], 0.0)
            morse_cfa_booth_plate(mesh, W, "morse_marble", [(u1, top)] + head[half:][::-1], 0.0)
            # reveals: jambs, sill, the round head's soffit; the glass at the back
            morse_cfa_booth_block(mesh, W, "morse_reveal", u0, u1, sill, spring, -R, 0.0, faces="lrd" if sill > 0.05 else "lr", void=True)
            morse_cfa_booth_curve_face(mesh, W, "morse_reveal", head, -R, 0.0, True)
            glass = [(u0, sill), (u1, sill)] + head[::-1]
            morse_cfa_booth_plate(mesh, W, "morse_glass", glass, -R)
            u = u1
        morse_cfa_booth_plate(mesh, W, "morse_marble", [(u, z0), (L, z0), (L, z1), (u, z1)], 0.0)
        y = z1
    morse_cfa_booth_plate(mesh, W, "morse_marble", [(0, y), (L, y), (L, MORSE_CORNICE[0]), (0, MORSE_CORNICE[0])], 0.0)
    # close up: an architrave round each opening, a projecting sill, a keystone, the glazing bars;
    # the Comm Ave door gets two leaves under a glazed fanlight
    for f, ops in enumerate(levels):
        for uc, hw, sill, spring in ops:
            u0, u1 = uc - hw, uc + hw
            door = sill < 0.05
            w = 0.2 if door else 0.15
            head = morse_cfa_booth_round(uc, hw, spring)
            ring = morse_cfa_booth_round(uc, hw + w, spring)
            morse_cfa_booth_block(dm, W, "morse_marble", u0 - w, u0, sill if not door else -0.2, spring, 0.0, 0.09, faces="flr")
            morse_cfa_booth_block(dm, W, "morse_marble", u1, u1 + w, sill if not door else -0.2, spring, 0.0, 0.09, faces="flr")
            morse_cfa_booth_band(dm, W, "morse_marble", head, ring, 0.09)
            morse_cfa_booth_curve_face(dm, W, "morse_marble_dk", ring, 0.0, 0.09, False)
            morse_cfa_booth_block(dm, W, "morse_marble_dk", uc - 0.13, uc + 0.13, spring + hw - 0.05, spring + hw + w + 0.08, 0.0, 0.13, faces="fud")
            if not door:
                morse_cfa_booth_block(dm, W, "morse_marble", u0 - w - 0.08, u1 + w + 0.08, sill - 0.14, sill, 0.0, 0.13)
                morse_cfa_booth_block(dm, W, "morse_frame", uc - 0.035, uc + 0.035, sill, spring + hw, -R, -R + 0.06, faces="flr")
                morse_cfa_booth_block(dm, W, "morse_frame", u0, u1, spring - 0.03, spring + 0.03, -R, -R + 0.06, faces="fud")
            else:
                for s in (-1, 1):
                    morse_cfa_booth_block(dm, W, "door", min(uc, uc + s * (hw - 0.06)), max(uc, uc + s * (hw - 0.06)), 0.0,
                                          spring - 0.05, -R, -R + 0.05, faces="f")
                    morse_cfa_booth_block(dm, W, "morse_frame", uc + s * hw * 0.5 - 0.05, uc + s * hw * 0.5 + 0.05, 1.05, 1.15,
                                          -R + 0.05, -R + 0.08, faces="fud")
                morse_cfa_booth_block(dm, W, "morse_frame", u0, u1, spring - 0.05, spring + 0.05, -R, -R + 0.08, faces="fud")
                morse_cfa_booth_block(dm, W, "morse_frame", uc - 0.03, uc + 0.03, 0.0, spring, -R + 0.05, -R + 0.08, faces="f")
            # lit after dark (an auditorium: most windows lit for an evening event), at the glass plane
            if rng.random() < 0.7:
                on, off = 16.4 + rng.random() * 0.8, 21.5 + rng.random() * 1.5
                o = -R + 0.07
                lo = 0.05
                if not door:
                    morse_cfa_booth_lit_plate(ctx, W, [(u0 + 0.04, sill + lo), (u1 - 0.04, sill + lo), (u1 - 0.04, spring), (u0 + 0.04, spring)],
                                              o, "lit_warm", [(on, off)])
                morse_cfa_booth_lit_plate(ctx, W, [(u0 + 0.04, spring), (u1 - 0.04, spring), (uc + hw * 0.5, spring + hw * 0.82),
                                                   (uc - hw * 0.5, spring + hw * 0.82)], o, "lit_warm", [(on, off)])
    # string courses between the levels (close up) and a base course of darker marble
    for y in MORSE_LINES:
        morse_cfa_booth_block(dm, W, "morse_marble", 0.0, L, y - 0.1, y + 0.12, 0.0, 0.1, faces="fud")
    door_ops = [o for o in levels[0] if o[2] < 0.05]
    u = 0.0
    for uc, hw, _, _ in sorted(door_ops) + [(L + 10.0, 0.0, 0, 0)]:
        e = min(L, uc - hw - 0.2)
        if e > u:
            morse_cfa_booth_block(mesh, W, "morse_marble_dk", u, e, -0.2, 0.62, 0.0, 0.08, faces="fu")
        u = uc + hw + 0.2
    # vine: irregular green masses climbing the piers from the ground and spreading along the strips
    # between the levels, built from overlapping blobs kept clear of the openings, darker clumps on
    # top (flat colour patches on the wall)
    share = MORSE_VINE.get(face_name, MORSE_VINE_REST)
    cols = []
    u = 0.0
    centres = [o[0] for o in levels[0]]
    for i, uc in enumerate(centres):
        hw = max(lv[i][1] for lv in levels if len(lv) > i)
        cols.append((u + 0.04 if u > 0 else 0.12, uc - hw - 0.24))
        u = uc + hw + 0.24
    cols.append((u + 0.04, L - 0.12))
    strips = [(MORSE_WINDOWS[0][1] + MORSE_WINDOWS[0][2] + 0.26, MORSE_WINDOWS[1][0] - 0.18),
              (MORSE_WINDOWS[1][1] + MORSE_WINDOWS[1][2] + 0.26, MORSE_WINDOWS[2][0] - 0.18),
              (MORSE_WINDOWS[2][1] + MORSE_WINDOWS[2][2] + 0.26, MORSE_CORNICE[0] - 0.05)]
    for ci, (c0, c1) in enumerate(cols):
        if c1 - c0 < 0.4 or rng.random() > share:
            continue
        hgt = 2.5 + rng.random() * 8.5
        cu, half = (c0 + c1) / 2, (c1 - c0) / 2
        y = 0.25
        while y < hgt:
            # wider low down, narrowing as it climbs
            rx = half * (1.0 - 0.3 * y / 11.0) * rng.uniform(0.75, 1.0)
            ry = rng.uniform(0.35, 0.6)
            morse_cfa_booth_morse_blob(mesh, W, "morse_vine", cu + rng.uniform(-0.1, 0.1) * half, y, rx, ry,
                                       (c0, c1), None, 0.11, rng)
            if rng.random() < 0.3:
                morse_cfa_booth_morse_blob(mesh, W, "morse_vine_dk", cu + rng.uniform(-0.4, 0.4) * half, y + 0.1,
                                           rx * 0.45, ry * 0.6, (c0, c1), None, 0.125, rng)
            y += ry * 1.1
        # spreading along the strips it reaches, both ways, thinning out
        for s0, s1 in strips:
            if hgt < s0 + 0.1 or rng.random() > 0.7:
                continue
            sm, sh = (s0 + s1) / 2, (s1 - s0) / 2
            for dirn in (-1, 1):
                ext = rng.uniform(0.6, 3.5)
                uu = cu
                while abs(uu - cu) < ext:
                    k = 1.0 - abs(uu - cu) / (ext + 0.5)
                    rx = rng.uniform(0.35, 0.6)
                    morse_cfa_booth_morse_blob(mesh, W, "morse_vine", uu, sm + rng.uniform(-0.2, 0.2) * sh, rx,
                                               sh * (0.6 + 0.4 * k), (0.12, L - 0.12), (s0, s1), 0.112, rng)
                    uu += dirn * rx * 1.2


def morse_cfa_booth_morse_blob(mesh, W, mat, uc, yc, rx, ry, ulim, ylim, o, rng, k=7):
    """One irregular leafy blob (a star-shaped polygon) at (uc, yc), clipped to the u range ulim
    and the y range ylim (the clear wall between the openings)."""
    pts = [(uc, yc)]
    for j in range(k + 1):
        t = 2 * math.pi * (j % k) / k + 0.3
        r = rng.uniform(0.7, 1.15)
        u = uc + rx * r * math.cos(t)
        y = yc + ry * r * math.sin(t)
        u = min(max(u, ulim[0]), ulim[1])
        if ylim:
            y = min(max(y, ylim[0]), ylim[1])
        pts.append((u, max(0.0, y)))
    pts[-1] = pts[1]       # closes the fan round the centre
    morse_cfa_booth_plate(mesh, W, mat, pts, o)


def landmark_morse(mesh, b, ctx, rng, vols):
    """Morse Auditorium (b5 8a row 102; OPEN-ITEMS h4): a three-level mass of white marble
    (#D8D5CC) to ~12 m, deep round-headed openings with marble architraves, heavy vine (#4E6B3C)
    on the two street faces of the Blandford St corner, a marble cornice and parapet, and a green
    copper dome (#6F8F7A) on a drum rising to 15.8 m."""
    exclude = {b.ref} | {f"{p['type']}/{p['id']}" for p in b.parts}
    top = 0.0
    for vi, v in enumerate(vols):
        v.top = MORSE_TOP
        v.rings = [oriented(clean_ring(r, 0.3, 0.06), ri == 0) for ri, r in enumerate(v.rings)]
        flags, rings_o = morse_cfa_booth_rings(v, ctx, exclude)
        y_roof = MORSE_CORNICE[1]
        for ri, (raw, ro, fl) in enumerate(zip(v.rings, rings_o, flags)):
            n = len(ro)
            # the street fronts: Comm Ave (north) carries the door
            fronts = []
            for i in range(n):
                a, bb = ro[i], ro[(i + 1) % n]
                if dist(a, bb) < 0.3:
                    continue
                nrm = right_normal(raw[i], raw[(i + 1) % n])
                W = morse_cfa_booth_wall(a, bb, nrm)
                if fl[i][0] or ri:
                    mesh.wall("morse_marble", a, bb, -0.2, MORSE_CORNICE[0])
                    continue
                name = "north" if nrm[1] > 0.7 else "east" if nrm[0] > 0.7 else "other"
                fronts.append((name, W))
            front = max((W for nm, W in fronts if nm == "north"), key=lambda W: W["L"], default=None) if vi == 0 else None
            for name, W in fronts:
                morse_cfa_booth_morse_wall(mesh, ctx, v, W, W is front, rng, name)
            # corner piers standing a little proud on the open corners (the outline from across the street)
            for i in range(n):
                if fl[i][0] or fl[i - 1][0] or ri:
                    continue
                p = ro[i]
                n0 = right_normal(raw[i - 1], raw[i])
                n1 = right_normal(raw[i], raw[(i + 1) % n])
                if n0[0] * n1[0] + n0[1] * n1[1] > 0.5:
                    continue
                for nn, (q0, q1) in ((n0, (ro[i - 1], p)), (n1, (p, ro[(i + 1) % n]))):
                    W = morse_cfa_booth_wall(q0, q1, nn)
                    if W["L"] < 2 * MORSE_CORNER:
                        continue
                    u0, u1 = (W["L"] - MORSE_CORNER * 0.75, W["L"]) if q1 is p else (0.0, MORSE_CORNER * 0.75)
                    morse_cfa_booth_block(mesh, W, "morse_marble", u0, u1, 0.62, MORSE_CORNICE[0], 0.0, 0.07, faces="flr")
            morse_cfa_booth_cornice(mesh, ro, fl, MORSE_CORNICE[0], MORSE_CORNICE[1], MORSE_CORNICE[2], "morse_marble")
            morse_cfa_booth_cornice(mesh, ro, fl, MORSE_CORNICE[0] - 0.3, MORSE_CORNICE[0], MORSE_CORNICE[2] * 0.45, "morse_marble_dk")
            morse_cfa_booth_parapet(mesh, raw, ro, fl, y_roof, MORSE_TOP, "morse_marble", "morse_marble", "roof_gravel")
        ctx.record(v.rings[0], 0.0, MORSE_TOP)
        top = max(top, MORSE_TOP)
        if vi:
            continue
        # the dome: a drum with small windows, a copper cornice, a shallow copper dome with ribs
        R, y_drum, y_dome, y_apex = MORSE_DOME
        c = ring_centroid(v.rings[0])
        K = 20
        ang = [2 * math.pi * k / K for k in range(K)]
        drum = [(c[0] + R * math.cos(t), c[1] + R * math.sin(t)) for t in ang]
        for k in range(K):
            p, q = drum[k], drum[(k + 1) % K]
            mesh.wall("morse_marble", p, q, y_roof - 0.1, y_drum)
            if k % 2 == 0:
                W = morse_cfa_booth_wall(p, q)
                morse_cfa_booth_block(mesh, W, "morse_glass", W["L"] * 0.3, W["L"] * 0.7, y_roof + 0.25, y_drum - 0.25, 0.0, 0.03, faces="f")
                if rng.random() < 0.6:
                    morse_cfa_booth_lit_plate(ctx, W, [(W["L"] * 0.3, y_roof + 0.25), (W["L"] * 0.7, y_roof + 0.25),
                                                       (W["L"] * 0.7, y_drum - 0.25), (W["L"] * 0.3, y_drum - 0.25)], 0.05,
                                              "lit_warm", [(16.6, 22.0)])
        ring_c = [(c[0] + (R + 0.28) * math.cos(t), c[1] + (R + 0.28) * math.sin(t)) for t in ang]
        mesh.prism("morse_copper_dk", ring_c, y_drum, y_dome, top_mat="morse_copper_dk", bottom=True)
        J = 6
        prof = [(R * math.cos(math.pi / 2 * j / J), y_dome + (y_apex - y_dome) * math.sin(math.pi / 2 * j / J)) for j in range(J + 1)]
        apex = (c[0], y_apex, -c[1])
        for k in range(K):
            t0, t1 = ang[k], ang[(k + 1) % K] if k + 1 < K else 2 * math.pi
            for j in range(J):
                (r0, h0), (r1, h1) = prof[j], prof[j + 1]
                p00 = (c[0] + r0 * math.cos(t0), h0, -(c[1] + r0 * math.sin(t0)))
                p01 = (c[0] + r0 * math.cos(t1), h0, -(c[1] + r0 * math.sin(t1)))
                if j == J - 1:
                    morse_cfa_booth_face(mesh, "morse_copper", [p00, p01, apex], (math.cos((t0 + t1) / 2), 1.0, -math.sin((t0 + t1) / 2)))
                    continue
                p11 = (c[0] + r1 * math.cos(t1), h1, -(c[1] + r1 * math.sin(t1)))
                p10 = (c[0] + r1 * math.cos(t0), h1, -(c[1] + r1 * math.sin(t0)))
                morse_cfa_booth_face(mesh, "morse_copper", [p00, p01, p11, p10], (math.cos((t0 + t1) / 2), 0.5, -math.sin((t0 + t1) / 2)))
        # ribs: a low ridge up every other seam
        for k in range(0, K, 2):
            t = ang[k]
            pts = []
            for j in range(J):
                rr, hh = prof[j]
                phi = math.pi / 2 * j / J
                dt = 0.07 / max(rr, 0.4)
                pts.append([(c[0] + rr * math.cos(t + s_ * dt) + (0.09 * math.cos(phi) * math.cos(t) if s_ == 0 else 0.0),
                             hh + (0.09 * math.sin(phi) if s_ == 0 else 0.0),
                             -(c[1] + rr * math.sin(t + s_ * dt) + (0.09 * math.cos(phi) * math.sin(t) if s_ == 0 else 0.0)))
                            for s_ in (-1, 0, 1)])
            for j in range(J - 1):
                for s_ in (0, 1):
                    q = [pts[j][s_], pts[j][s_ + 1], pts[j + 1][s_ + 1], pts[j + 1][s_]]
                    morse_cfa_booth_face(mesh, "morse_copper_dk", q, (math.cos(t), 0.6, -math.sin(t)))
        ctx.record(drum, y_roof, y_apex)
        top = max(top, y_apex)
    return top


# ---- College of Fine Arts, the Admiral Building (855 Comm Ave; b5 8b Type D, row 180, OPEN-ITEMS h5) --
# Built for Noyes Buick (Arthur Bowditch, 1919), "industrialized English Perpendicular Gothic"
# (SAH): a ground-floor Tudor-arch display arcade with carved capitals, rosettes and shields and
# copper lanterns, very large studio windows above, buff masonry #BFAE92 with cast-stone trim
# #DCD3BF (b5 8b). The carving is drawn as plain blocks; no figures. Bay widths are NOT RESOLVED,
# so the arcade keeps the generic bay the building already had (one arch per 3.6 m bay).
CFA_BAY = 3.6            # the generic pass's bay (bay widths NOT RESOLVED)
CFA_LEVELS = 5           # B+5, 81 ft (READ): five storeys above grade, "4.9 m showroom floors"
CFA_RECESS = 0.5         # the display glass set behind the arcade's pier faces (ESTIMATE)
CFA_PIER = 0.36          # half width of an arcade pier (ESTIMATE)
CFA_ARCH = (3.15, 1.0)   # arches spring at 3.15 m and rise 1.0 m to their point (ESTIMATE)
CFA_UPPER_PIER = 0.3     # half width of the pier strips between the upper bays (ESTIMATE)
CFA_LANTERN = (2.15, 2.75, 0.52)  # lantern body bottom, top, and how far out from the pier (ESTIMATE)


def morse_cfa_booth_cfa_frames(dm, W, y0, y1, nb, trim, steel):
    """Close up, round each painted B_TERRACOTTA studio window of one storey (frame 24..104 x
    10..52 px, glass 28..100 x 14..48, mullions at 50 and 77, a transom at 31, a drip mould at rows
    4..9 and a sill at 52): steel frame and bars proud of the lit quad, a cast-stone hood and sill."""
    h = y1 - y0
    w = W["L"] / nb

    def U(j, x):
        return (j + x / TEX_W) * w

    def Y(row):
        return y1 - h * row / BAND_H
    B = morse_cfa_booth_block
    for j in range(nb):
        B(dm, W, steel, U(j, 24), U(j, 28), Y(48), Y(14), 0.0, 0.16, faces="flr")
        B(dm, W, steel, U(j, 100), U(j, 104), Y(48), Y(14), 0.0, 0.16, faces="flr")
        B(dm, W, steel, U(j, 24), U(j, 104), Y(14), Y(10), 0.0, 0.16, faces="fd")
        B(dm, W, steel, U(j, 24), U(j, 104), Y(52), Y(48), 0.0, 0.16, faces="fu")
        for x in (50, 77):
            B(dm, W, steel, U(j, x - 1), U(j, x + 1), Y(48), Y(14), 0.0, 0.145, faces="flr")
        B(dm, W, steel, U(j, 28), U(j, 100), Y(31.75), Y(30.25), 0.0, 0.145, faces="fud")
        B(dm, W, trim, U(j, 18), U(j, 110), Y(9), Y(4), 0.0, 0.13, faces="fudlr")
        for x0, x1 in ((18, 20.5), (107.5, 110)):
            B(dm, W, trim, U(j, x0), U(j, x1), Y(13), Y(9), 0.0, 0.11, faces="fdlr")
        B(dm, W, trim, U(j, 20), U(j, 108), Y(54.5), Y(52), 0.0, 0.13, faces="fudlr")


def morse_cfa_booth_lantern(dm, ctx, W, u, rng):
    """A copper lantern on a bracket off an arcade pier (patinated copper #5E7F6E, b5 8b), lit after
    dark: corner posts, glass sides, a base and a pyramid cap."""
    y0, y1, out = CFA_LANTERN
    o0 = 0.1
    B = morse_cfa_booth_block
    cu = "morse_cfa_copper"
    hs = 0.15
    # the bracket: an arm from the pier to over the lantern, a short drop rod
    B(dm, W, cu, u - 0.03, u + 0.03, y1 + 0.24, y1 + 0.3, o0, out + 0.03, faces="fudlr")
    B(dm, W, cu, u - 0.03, u + 0.03, y1 + 0.2, y1 + 0.24, out - 0.03, out + 0.03, faces="flr")
    B(dm, W, cu, u - 0.05, u + 0.05, y1 - 0.15, y1 + 0.3, o0, o0 + 0.04, faces="flr")
    # base, posts, glass, cap
    B(dm, W, cu, u - hs - 0.03, u + hs + 0.03, y0 - 0.06, y0, out - hs - 0.03, out + hs + 0.03, faces="fudlr")
    for su in (-1, 1):
        for so in (-1, 1):
            B(dm, W, cu, u + su * hs - 0.025, u + su * hs + 0.025, y0, y1, out + so * hs - 0.025, out + so * hs + 0.025, faces="fudlr")
    B(dm, W, "morse_cfa_lamp", u - hs, u + hs, y0, y1, out - hs, out + hs, faces="flr")
    P = W["P"]
    apex = P(u, y1 + 0.2, out)
    c = [P(u - hs - 0.05, y1, out - hs - 0.05), P(u + hs + 0.05, y1, out - hs - 0.05),
         P(u + hs + 0.05, y1, out + hs + 0.05), P(u - hs - 0.05, y1, out + hs + 0.05)]
    for k in range(4):
        mx = ((c[k][0] + c[(k + 1) % 4][0]) / 2 - apex[0], 0.4, (c[k][2] + c[(k + 1) % 4][2]) / 2 - apex[2])
        morse_cfa_booth_face(dm, cu, [c[k], c[(k + 1) % 4], apex], mx)
    morse_cfa_booth_face(dm, cu, c, (0.0, -1.0, 0.0))
    # lit from dusk (the glass sides, a hair outside them)
    on = 16.4 + rng.random() * 0.3
    e = 0.006
    sides = [((u - hs, out + hs + e), (u + hs, out + hs + e)), ((u + hs + e, out + hs), (u + hs + e, out - hs)),
             ((u - hs - e, out - hs), (u - hs - e, out + hs))]
    for (ua, oa), (ub, ob) in sides:
        morse_cfa_booth_lit(ctx, [P(ua, y0 + 0.03, oa), P(ub, y0 + 0.03, ob), P(ub, y1 - 0.03, ob), P(ua, y1 - 0.03, oa)],
                            "lit_warm", [(on, 30.5)])


def morse_cfa_booth_cfa_arcade(mesh, ctx, v, W, y_g, nb, rng):
    """The Tudor-arch display arcade along the Comm Ave front: display glass set back behind piers
    with plain capital blocks, four-centred arches with a cast-stone ring and soffit, buff
    spandrels with plain rosettes, a copper lantern on every other pier, a door in the middle bay."""
    P, L = W["P"], W["L"]
    dm = mesh.detail
    R = CFA_RECESS
    w = L / nb
    spring, rise = CFA_ARCH
    B = morse_cfa_booth_block
    trim, buff = "morse_cfa_trim", "morse_cfa_buff"
    # the display storey set back: the painted showroom glass (B_ORD_SHOW) and its lit quads
    a_r, b_r = W["xy"](0.0, -R), W["xy"](L, -R)
    vb, vt = band_v(B_ORD_SHOW)
    mesh.wall("facade_0", a_r, b_r, -0.2, y_g, (0.0, float(nb), vb, vt))
    light_windows(ctx, v, B_ORD_SHOW, a_r, b_r, -0.2, y_g, nb, W["n"], out=0.12, floor=0)
    piers = []
    for i in range(nb + 1):
        u = i * w
        u0, u1 = max(0.0, u - CFA_PIER), min(L, u + CFA_PIER)
        if i == 0:
            u1 = 2 * CFA_PIER
        if i == nb:
            u0 = L - 2 * CFA_PIER
        piers.append((u0, u1))
        faces = "f" + ("l" if i else "") + ("r" if i < nb else "")
        B(mesh, W, trim, u0, u1, 0.42, spring - 0.34, -R, 0.1, faces=faces)
        # plinth and the plain capital block (the carved driver and mechanic capitals, uncarved)
        B(mesh, W, trim, u0 - (0.05 if i else 0.0), u1 + (0.05 if i < nb else 0.0), -0.2, 0.42, -R, 0.16, faces="fulr")
        B(mesh, W, trim, u0 - (0.1 if i else 0.0), u1 + (0.1 if i < nb else 0.0), spring - 0.34, spring, -R, 0.22, faces="fudlr")
        if i in (0, nb):
            # the corner pier's end, where it stands proud of the side wall
            side = "l" if i == 0 else "r"
            B(mesh, W, trim, u0, u1, 0.42, spring - 0.34, 0.0, 0.1, faces=side)
            B(mesh, W, trim, u0, u1, -0.2, 0.42, 0.0, 0.16, faces=side)
            B(mesh, W, trim, u0, u1, spring - 0.34, spring, 0.0, 0.22, faces=side)
        # above the capital the pier is the spandrel wall
        morse_cfa_booth_plate(mesh, W, buff, [(u0, spring), (u1, spring), (u1, y_g), (u0, y_g)], 0.0)
        if 0 < i < nb:
            # a plain rosette block in the spandrel over the pier
            B(dm, W, trim, u - 0.17, u + 0.17, y_g - 0.78, y_g - 0.44, 0.0, 0.09, faces="fudlr")
            if i % 2 == 1:
                morse_cfa_booth_lantern(dm, ctx, W, u, rng)
    for i in range(nb):
        uL, uR = piers[i][1], piers[i + 1][0]
        uc, hw = (uL + uR) / 2, (uR - uL) / 2
        arch = morse_cfa_booth_tudor(uc, hw, spring, rise)
        mid = len(arch) // 2
        morse_cfa_booth_plate(mesh, W, buff, [(uL, y_g)] + arch[:mid + 1] + [(uc, y_g)], 0.0)
        morse_cfa_booth_plate(mesh, W, buff, [(uR, y_g), (uc, y_g)] + arch[mid:], 0.0)
        ring = morse_cfa_booth_offset_curve(arch, 0.22)
        morse_cfa_booth_band(mesh, W, trim, arch, ring, 0.06)
        morse_cfa_booth_curve_face(mesh, W, trim, ring, 0.0, 0.06, False)
        morse_cfa_booth_curve_face(mesh, W, trim, arch, -R, 0.06, True)
        if i == nb // 2:
            # the entrance: a dark steel door frame with two glazed leaves in the display glass
            d0, d1 = uc - 0.95, uc + 0.95
            for uu in (d0, uc, d1):
                B(dm, W, "morse_cfa_steel", uu - 0.05, uu + 0.05, -0.2, 2.55, -R, -R + 0.16, faces="flr")
            B(dm, W, "morse_cfa_steel", d0 - 0.05, d1 + 0.05, 2.45, 2.6, -R, -R + 0.16, faces="fud")
            for uu in (uc - 0.55, uc + 0.55):
                B(dm, W, "morse_cfa_steel", uu - 0.18, uu + 0.18, 1.0, 1.05, -R + 0.13, -R + 0.17, faces="fud")
            morse_cfa_booth_plate(dm, W, "glass_dark", [(d0, -0.2), (d1, -0.2), (d1, 2.45), (d0, 2.45)], -R + 0.13)


def landmark_cfa(mesh, b, ctx, rng, vols):
    """College of Fine Arts (b5 8b Type D and row 180; OPEN-ITEMS h5): 24.7 m, five storeys. The
    ground storey is the Tudor-arch display arcade (morse_cfa_booth_cfa_arcade) on the Comm Ave
    front; above it the painted studio windows (B_TERRACOTTA) between buff pier strips that run up
    through the parapet, with steel frames, hoods and sills close up, plain shields on the piers,
    cast-stone courses and coping."""
    exclude = {b.ref} | {f"{p['type']}/{p['id']}" for p in b.parts}
    top = 0.0
    for vi, v in enumerate(vols):
        v.style = "limestone"
        v.bands = (B_TERRACOTTA, B_HOTEL_BASE, CFA_BAY)
        v.tint = "facade_deep"      # the painted cream stone toned to the survey's buff #BFAE92
        v.top_band = v.facing_bands = None
        v.levels = CFA_LEVELS
        v.ground = True
        v.rings = [oriented(clean_ring(r, 0.3, 0.06), ri == 0) for ri, r in enumerate(v.rings)]
        flags, rings_o = morse_cfa_booth_rings(v, ctx, exclude)
        v.edges = flags
        y_eave = v.top + roof_up(v.top)
        y_top = y_eave + 0.9
        y_g = storey_lines(v, -0.2, y_eave)[1]
        # the upper storeys (studio windows; blank party walls up to the rear wing's roof)
        v.ground, v.levels = False, CFA_LEVELS - 1
        info, ys = build_walls(mesh, v, ctx, rings_o, y_g, y_eave, exclude)
        v.ground, v.levels = True, CFA_LEVELS
        mat = facade_mats(v)[5]
        fronts = street_edges(v, info, ctx, v.tags)
        front = fronts[0] if fronts and vi == 0 else None
        vb, vt = band_v(B_HOTEL_BASE)
        dm = mesh.detail
        for e in info:
            a, bb, L, nrm = e["a"], e["b"], e["L"], e["n"]
            W = morse_cfa_booth_wall(a, bb, nrm)
            if e["party"] or not e["outer"]:
                mesh.wall("morse_cfa_buff", a, bb, -0.2, y_g)
            elif e is front:
                morse_cfa_booth_cfa_arcade(mesh, ctx, v, W, y_g, max(1, int(round(L / CFA_BAY))), rng)
            elif L < CFA_BAY * 0.55:
                mesh.wall(mat, a, bb, -0.2, y_g, (BLANK_U[0], BLANK_U[1], vb, vt))
            else:
                nb = max(1, int(round(L / CFA_BAY)))
                mesh.wall(mat, a, bb, -0.2, y_g, (0.0, float(nb), vb, vt))
                light_windows(ctx, v, B_HOTEL_BASE, a, bb, -0.2, y_g, nb, nrm, floor=0)
                morse_cfa_booth_block(dm, W, "morse_cfa_trim", 0.0, L, -0.2, 0.42, 0.0, 0.06, faces="fu")
            if e["party"] or not e["outer"] or L < 2.0:
                continue
            # the cast-stone course over the arcade storey
            morse_cfa_booth_block(mesh, W, "morse_cfa_trim", 0.0, L, y_g - 0.05, y_g + 0.32, 0.0, 0.2, faces="fud")
            # close up: the studio windows' frames, hoods and sills (B_TERRACOTTA storeys)
            for (k, band, sy0, sy1, nbb) in e["st"]:
                if band == B_TERRACOTTA:
                    morse_cfa_booth_cfa_frames(dm, W, sy0, sy1, nbb, "morse_cfa_trim", "morse_cfa_steel")
            # pier strips: every bay line on the front, the two ends elsewhere, up through the parapet
            nb = max(1, int(round(L / CFA_BAY)))
            lines = range(nb + 1) if e is front else (0, nb)
            for i in lines:
                u = L * i / nb
                u0, u1 = max(0.0, u - CFA_UPPER_PIER), min(L, u + CFA_UPPER_PIER)
                faces = "f" + ("l" if i else "") + ("r" if i < nb else "")
                corner = front is not None and (e["a"] is front["b"] if i == 0 else e["b"] is front["a"])
                if i == 0:
                    u1 = 0.55
                    if e is front:
                        u0, faces = -0.22, faces + "l"     # round the corner over the side's strip
                    elif not corner:
                        faces += "l"
                if i == nb:
                    u0 = L - 0.55
                    if e is front:
                        u1, faces = L + 0.22, faces + "r"
                    elif not corner:
                        faces += "r"
                morse_cfa_booth_block(mesh, W, "morse_cfa_buff", u0, u1, y_g + 0.32, y_top, 0.0, 0.22, faces=faces)
                morse_cfa_booth_block(mesh, W, "morse_cfa_trim", u0 - 0.06, u1 + 0.06, y_top, y_top + 0.2, -0.3, 0.28, faces="fudlr")
                if e is front and 0 < i < nb:
                    # a plain shield on each pier under the cornice line (the carved shields, uncarved)
                    yc = y_eave - 0.75
                    sh = [(u - 0.2, yc + 0.32), (u + 0.2, yc + 0.32), (u + 0.2, yc - 0.05), (u, yc - 0.34), (u - 0.2, yc - 0.05)]
                    morse_cfa_booth_plate(dm, W, "morse_cfa_trim", sh, 0.28)
                    morse_cfa_booth_curve_face(dm, W, "morse_cfa_trim", sh + sh[:1], 0.22, 0.28, False)
        ro, raw, fl = rings_o[0], v.rings[0], flags[0]
        morse_cfa_booth_cornice(mesh, ro, fl, y_eave - 0.3, y_eave, 0.16, "morse_cfa_trim")
        morse_cfa_booth_parapet(mesh, raw, ro, fl, y_eave, y_top, "morse_cfa_buff", "morse_cfa_trim", "roof_dark", cap=0.1, cap_h=0.2)
        ctx.record(v.rings[0], 0.0, y_top)
        top = max(top, y_top + 0.2)
    return top


# ---- Joan & Edgar Booth Theatre (820 Comm Ave; b5 8b row 175, OPEN-ITEMS h6) ---------------------
# Elkus Manfredi, 2017: 17.4 m (the architect's 57 ft). A 12.8 m north glass wall facing Comm Ave,
# leaning back 14 degrees, behind a UHPC scrim frame #CBB89A that wraps the north face and folds
# onto the east and west; colour-shifting aluminium set diagonally on the north corners of the east
# and west elevations (flat alternating tones #8A8F93 / #A89A86 / #76838C); Ipe wood #6B4A32 with
# louvred windows on the south side; very few windows elsewhere (all READ). Sizes not given are
# ESTIMATE.
BOOTH_GLASS_H = 12.8      # the north glass wall, 42 ft (READ)
BOOTH_LEAN = 14.0         # degrees it leans back (READ)
BOOTH_FRAME = (1.3, 0.9, 0.2)   # UHPC frame: jamb width, glass foot behind the frame face, frame proud (ESTIMATE)
BOOTH_RETURN = 3.0        # how far the frame folds round onto the east and west walls (ESTIMATE)
BOOTH_DIAG = (9.0, 1.1)   # the diagonal aluminium at the north corners: zone length, stripe width (ESTIMATE)
BOOTH_FLOORS = 4          # storeys on the south side (IMPNF SB+B+4: four above grade)
BOOTH_IPE_BAY = 3.0       # one louvred window per bay (ESTIMATE; the generic glass bay)
BOOTH_IPE_WIN = (1.0, 2.4, 0.75)  # sill above the floor, window height, half width (ESTIMATE)
BOOTH_MULLION = 1.6       # lobby glass mullion spacing (ESTIMATE)
BOOTH_PANEL = 1.5          # aluminium panel width on the plain walls (ESTIMATE)
BOOTH_SCRIM = 0.6         # spacing of the slender UHPC ribs over the frame's head (ESTIMATE)


def morse_cfa_booth_clip(poly, a, b, c):
    """The part of a convex (u, y) polygon where a * u + b * y + c >= 0."""
    out = []
    n = len(poly)
    for i in range(n):
        p, q = poly[i], poly[(i + 1) % n]
        fp, fq = a * p[0] + b * p[1] + c, a * q[0] + b * q[1] + c
        if fp >= 0:
            out.append(p)
        if (fp >= 0) != (fq >= 0):
            t = fp / (fp - fq)
            out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
    return out


def morse_cfa_booth_booth_diag(mesh, W, u0, u1, y0, y1, flip):
    """Colour-shifting aluminium set diagonally: 45-degree stripes in three alternating tones."""
    sw = BOOTH_DIAG[1] * math.sqrt(2.0)
    tones = ("morse_booth_alu", "morse_booth_alu_warm", "morse_booth_alu_cool")
    rect = [(u0, y0), (u1, y0), (u1, y1), (u0, y1)]
    sg = -1.0 if flip else 1.0
    lo = min(sg * u0 + y0, sg * u1 + y0, sg * u0 + y1, sg * u1 + y1)
    hi = max(sg * u0 + y0, sg * u1 + y0, sg * u0 + y1, sg * u1 + y1)
    k0 = int(math.floor(lo / sw))
    for k in range(k0, int(math.ceil(hi / sw)) + 1):
        poly = morse_cfa_booth_clip(rect, sg, 1.0, -k * sw)
        poly = morse_cfa_booth_clip(poly, -sg, -1.0, (k + 1) * sw)
        if len(poly) >= 3:
            morse_cfa_booth_plate(mesh, W, tones[k % 3], poly, 0.0)


def morse_cfa_booth_booth_lobby(mesh, ctx, W, y_eave, y_top, rng):
    """The north face: a UHPC frame (jambs, a head band with slender scrim ribs) round a glass wall
    12.8 m high leaning back 14 degrees from just behind the frame, with its cheeks and soffit,
    mullions and transoms close up, and the lobby lit after dark."""
    P, L = W["P"], W["L"]
    FJ, FD, FP = BOOTH_FRAME
    yt = BOOTH_GLASS_H
    tl = math.tan(math.radians(BOOTH_LEAN))
    B = morse_cfa_booth_block
    U = "morse_booth_uhpc"

    def og(y):
        return -FD - max(0.0, y) * tl
    yc = y_top + 0.05
    B(mesh, W, U, 0.0, FJ, -0.2, yt, 0.0, FP, faces="fl")
    B(mesh, W, U, L - FJ, L, -0.2, yt, 0.0, FP, faces="fr")
    B(mesh, W, U, 0.0, L, yt, yc, -0.35, FP, faces="fulr")
    # the inner face of the head band above the roof (seen from the roof only)
    morse_cfa_booth_face(mesh, U, [P(0.0, y_eave, -0.35), P(L, y_eave, -0.35), P(L, yc, -0.35), P(0.0, yc, -0.35)],
                         morse_cfa_booth_dir(W, 0.0, 0.0, -1.0))
    # cheeks and soffit of the recess
    for u, sgn in ((FJ, 1.0), (L - FJ, -1.0)):
        morse_cfa_booth_face(mesh, U, [P(u, -0.2, FP), P(u, -0.2, og(0.0)), P(u, yt, og(yt)), P(u, yt, FP)],
                             morse_cfa_booth_dir(W, sgn, 0.0))
    morse_cfa_booth_face(mesh, U, [P(FJ, yt, og(yt)), P(L - FJ, yt, og(yt)), P(L - FJ, yt, FP), P(FJ, yt, FP)], (0.0, -1.0, 0.0))
    # the leaning glass
    gn = morse_cfa_booth_dir(W, 0.0, tl, 1.0)
    morse_cfa_booth_face(mesh, "morse_booth_glass", [P(FJ, -0.2, og(0.0)), P(L - FJ, -0.2, og(0.0)), P(L - FJ, yt, og(yt)), P(FJ, yt, og(yt))], gn)
    # scrim ribs over the head band, and a rail top and bottom
    nr = max(2, int(round((L - 2 * FJ) / BOOTH_SCRIM)))
    # the band behind the ribs in shade, so the open scrim reads from the street
    morse_cfa_booth_plate(mesh, W, "morse_booth_uhpc_dk", [(FJ, yt + 0.4), (L - FJ, yt + 0.4), (L - FJ, y_top - 0.4),
                                                           (FJ, y_top - 0.4)], FP + 0.04)
    for j in range(1, nr):
        u = FJ + (L - 2 * FJ) * j / nr
        B(mesh, W, U, u - 0.09, u + 0.09, yt + 0.4, y_top - 0.4, FP, FP + 0.3, faces="flr")
    for y in (yt + 0.4, y_top - 0.4):
        B(mesh, W, U, FJ, L - FJ, y - 0.12, y, FP, FP + 0.3, faces="fud")

    # close up: mullions and transoms on the glass (a point d metres off the glass)
    def G(u, y, d):
        return P(u, y, og(y) + d)
    dm = mesh.detail
    nm = max(2, int(round((L - 2 * FJ) / BOOTH_MULLION)))
    us = [FJ + (L - 2 * FJ) * j / nm for j in range(nm + 1)]
    levels = (0.0, yt / 3, 2 * yt / 3, yt)
    for u in us[1:-1]:
        for s in (-1, 1):
            morse_cfa_booth_face(dm, "morse_booth_mullion", [G(u + s * 0.04, -0.2, 0.0), G(u + s * 0.04, -0.2, 0.14),
                                                             G(u + s * 0.04, yt, 0.14), G(u + s * 0.04, yt, 0.0)], morse_cfa_booth_dir(W, s, 0.0))
        morse_cfa_booth_face(dm, "morse_booth_mullion", [G(u - 0.04, -0.2, 0.14), G(u + 0.04, -0.2, 0.14), G(u + 0.04, yt, 0.14),
                                                         G(u - 0.04, yt, 0.14)], gn)
    for y in levels[1:-1]:
        morse_cfa_booth_face(dm, "morse_booth_mullion", [G(FJ, y - 0.05, 0.12), G(L - FJ, y - 0.05, 0.12), G(L - FJ, y + 0.05, 0.12),
                                                         G(FJ, y + 0.05, 0.12)], gn)
        morse_cfa_booth_face(dm, "morse_booth_mullion", [G(FJ, y + 0.05, 0.0), G(L - FJ, y + 0.05, 0.0), G(L - FJ, y + 0.05, 0.12),
                                                         G(FJ, y + 0.05, 0.12)], (0.0, 1.0, 0.0))
    morse_cfa_booth_face(dm, "morse_booth_mullion", [G(FJ, -0.2, 0.0), G(L - FJ, -0.2, 0.0), G(L - FJ, 0.3, 0.0), G(FJ, 0.3, 0.0)], gn)
    # the lobby after dark: most bays of each level lit through the evening, a few late
    for j in range(nm):
        for k in range(3):
            r = rng.random()
            if r > 0.88:
                continue
            spans = [(16.2 + rng.random() * 0.5, 23.0 + rng.random() * 0.8 if r < 0.8 else 26.0)]
            u0, u1 = us[j] + 0.05, us[j + 1] - 0.05
            y0, y1 = levels[k] + 0.08, levels[k + 1] - 0.08
            morse_cfa_booth_lit(ctx, [G(u0, y0, 0.05), G(u1, y0, 0.05), G(u1, y1, 0.05), G(u0, y1, 0.05)],
                                "lit_warm" if k == 0 else "lit_soft", spans)


def morse_cfa_booth_booth_ipe(mesh, ctx, W, y_eave, rng):
    """The south side in Ipe: board courses close up, louvred windows (glass, a frame and horizontal
    louvres in weathered Ipe), lit after dark behind the louvres."""
    P, L = W["P"], W["L"]
    dm = mesh.detail
    B = morse_cfa_booth_block
    morse_cfa_booth_plate(mesh, W, "morse_booth_ipe", [(0.0, -0.2), (L, -0.2), (L, y_eave), (0.0, y_eave)], 0.0)
    nb = max(1, int(round(L / BOOTH_IPE_BAY)))
    fh = y_eave / BOOTH_FLOORS
    sill, wh, hw = BOOTH_IPE_WIN
    wins = []
    for f in range(BOOTH_FLOORS):
        for i in range(nb):
            uc = (i + 0.5) * L / nb
            wins.append((uc - hw, uc + hw, f * fh + sill, f * fh + sill + wh, f))
    for u0, u1, y0, y1, f in wins:
        morse_cfa_booth_plate(mesh, W, "morse_booth_glass", [(u0, y0), (u1, y0), (u1, y1), (u0, y1)], 0.03)
        B(dm, W, "morse_booth_mullion", u0 - 0.06, u0, y0, y1, 0.0, 0.16, faces="flr")
        B(dm, W, "morse_booth_mullion", u1, u1 + 0.06, y0, y1, 0.0, 0.16, faces="flr")
        B(dm, W, "morse_booth_mullion", u0 - 0.06, u1 + 0.06, y1, y1 + 0.06, 0.0, 0.16, faces="fud")
        B(dm, W, "morse_booth_mullion", u0 - 0.06, u1 + 0.06, y0 - 0.08, y0, 0.0, 0.18, faces="fud")
        ns = 7
        for s in range(ns):
            y = y0 + (y1 - y0) * (s + 0.75) / ns
            B(dm, W, "morse_booth_ipe_old", u0, u1, y - 0.07, y, 0.07, 0.17, faces="fud")
        if rng.random() < 0.55:
            on = 16.3 + rng.random() * 2.0
            morse_cfa_booth_lit_plate(ctx, W, [(u0 + 0.03, y0 + 0.03), (u1 - 0.03, y0 + 0.03), (u1 - 0.03, y1 - 0.03), (u0 + 0.03, y1 - 0.03)],
                                      0.05, "lit_soft", [(on, 21.0 + rng.random() * 2.5)])
    # board courses: thin shadow lines every 0.45 m, broken at the windows
    y = 0.25
    while y < y_eave - 0.1:
        cuts = sorted((u0 - 0.06, u1 + 0.06) for u0, u1, y0, y1, _ in wins if y0 - 0.08 <= y <= y1 + 0.06)
        u = 0.0
        for c0, c1 in cuts + [(L, L)]:
            if c0 - u > 0.05:
                morse_cfa_booth_plate(dm, W, "morse_booth_ipe_dk", [(u, y), (min(c0, L), y), (min(c0, L), y + 0.025), (u, y + 0.025)], 0.012)
            u = max(u, c1)
        y += 0.45


def landmark_booth(mesh, b, ctx, rng, vols):
    """Joan & Edgar Booth Theatre (b5 8b row 175; OPEN-ITEMS h6): the lobby (morse_cfa_booth_booth_lobby)
    on the north face, the UHPC frame folding round onto the east and west walls, diagonal
    colour-shifting aluminium beyond it at the north corners, Ipe with louvred windows on the south
    (morse_cfa_booth_booth_ipe), plain aluminium elsewhere, a parapet and a flat roof."""
    exclude = {b.ref} | {f"{p['type']}/{p['id']}" for p in b.parts}
    top = 0.0
    for vi, v in enumerate(vols):
        v.rings = [oriented(clean_ring(r, 0.3, 0.06), ri == 0) for ri, r in enumerate(v.rings)]
        flags, rings_o = morse_cfa_booth_rings(v, ctx, exclude)
        y_eave = v.top + roof_up(v.top)
        y_top = y_eave + 0.9
        raw, ro, fl = v.rings[0], rings_o[0], flags[0]
        n = len(raw)
        edges = []
        for i in range(n):
            a, bb = ro[i], ro[(i + 1) % n]
            if dist(a, bb) < 0.05:
                continue
            nrm = right_normal(raw[i], raw[(i + 1) % n])
            mid = ((raw[i][0] + raw[(i + 1) % n][0]) / 2, (raw[i][1] + raw[(i + 1) % n][1]) / 2)
            edges.append({"i": i, "W": morse_cfa_booth_wall(a, bb, nrm), "n": nrm, "mid": mid, "party": fl[i][0]})
        norths = [e for e in edges if e["n"][1] > 0.8 and e["W"]["L"] > 12 and not e["party"]]
        souths = [e for e in edges if e["n"][1] < -0.8 and e["W"]["L"] > 12 and not e["party"]]
        north = max(norths, key=lambda e: e["mid"][1]) if norths and vi == 0 else None
        south = min(souths, key=lambda e: e["mid"][1]) if souths and vi == 0 else None
        west_side = east_side = None
        if north:
            k = edges.index(north)
            west_side, east_side = edges[(k + 1) % len(edges)], edges[k - 1]
        RET, (Z, _) = BOOTH_RETURN, BOOTH_DIAG
        for e in edges:
            W = e["W"]
            L = W["L"]
            if e is north:
                morse_cfa_booth_booth_lobby(mesh, ctx, W, y_eave, y_top, rng)
                continue
            if e is south:
                morse_cfa_booth_booth_ipe(mesh, ctx, W, y_eave, rng)
                continue
            parts = [(0.0, L, "alu")]
            if not e["party"] and e is west_side:
                parts = [(0.0, min(L, RET), "uhpc"), (min(L, RET), min(L, RET + Z), "diag"), (min(L, RET + Z), L, "alu")]
            elif not e["party"] and e is east_side:
                parts = [(0.0, max(0.0, L - RET - Z), "alu"), (max(0.0, L - RET - Z), max(0.0, L - RET), "diag"), (max(0.0, L - RET), L, "uhpc")]
            for u0, u1, kind in parts:
                if u1 - u0 < 0.01:
                    continue
                if kind == "alu":
                    morse_cfa_booth_plate(mesh, W, "morse_booth_alu", [(u0, -0.2), (u1, -0.2), (u1, y_eave), (u0, y_eave)], 0.0)
                    # close up: the panel joints, a vertical every BOOTH_PANEL and a horizontal at each floor
                    nj = int((u1 - u0) / BOOTH_PANEL)
                    for j in range(1, nj + 1):
                        u = u0 + (u1 - u0) * j / (nj + 1)
                        morse_cfa_booth_plate(mesh.detail, W, "morse_booth_alu_cool", [(u - 0.025, -0.2), (u + 0.025, -0.2),
                                                                                    (u + 0.025, y_eave), (u - 0.025, y_eave)], 0.03)
                    for f in range(1, BOOTH_FLOORS):
                        y = y_eave * f / BOOTH_FLOORS
                        morse_cfa_booth_plate(mesh.detail, W, "morse_booth_alu_cool", [(u0, y - 0.03), (u1, y - 0.03),
                                                                                    (u1, y + 0.03), (u0, y + 0.03)], 0.03)
                elif kind == "diag":
                    morse_cfa_booth_booth_diag(mesh, W, u0, u1, -0.2, y_eave, e is east_side)
                else:
                    # the UHPC frame folding round the corner, up through the parapet; it reaches past
                    # the corner by the frame's depth, so the two meet without a notch
                    FP = BOOTH_FRAME[2]
                    morse_cfa_booth_block(mesh, W, "morse_booth_uhpc", u0 - (FP if u0 < 0.01 else 0.0), u1 + (FP if u1 > L - 0.01 else 0.0),
                                          -0.2, y_top + 0.05, 0.0, FP, faces="fulr")
        # parapet and roof (the north edge's parapet is the frame's head band)
        pfl = [(f[0], f[1], f[2] or (north is not None and i == north["i"])) for i, f in enumerate(fl)]
        morse_cfa_booth_parapet(mesh, raw, ro, pfl, y_eave, y_top, "morse_booth_alu", "morse_booth_alu", "roof_gravel")
        # the massing for the app (crowd glow, occlusion): the lobby's face pulled back behind the
        # leaning glass, so nothing counts the open recess as solid
        rec = list(raw)
        if north is not None:
            i, back = north["i"], BOOTH_FRAME[1] + BOOTH_GLASS_H * math.tan(math.radians(BOOTH_LEAN)) + 0.3
            nn = north["n"]
            for j in (i, (i + 1) % n):
                rec[j] = (rec[j][0] - nn[0] * back, rec[j][1] - nn[1] * back)
        ctx.record(rec, 0.0, y_top)
        top = max(top, y_top + 0.05)
    return top


# ------------------------------------------------------------------------------------------------

# Myles Standish Hall [26], BU Academy [173], Sargent College [125] and CILSE [116]
# (refs/survey/b5/OPEN-ITEMS.md (h) 7-10; b5 8a, 8c, 10). Each one keeps the generic block pass
# (build_volume, BLK_NOTES: granite base, frames, sills, canopies) and adds what the survey reads
# for it. Sizes the survey does not give are marked ESTIMATE.
# ------------------------------------------------------------------------------------------------

MYLES_LEVELS = 9                # [26] nine storeys, B+9 at 80 ft (b5 8c, 10; READ)
MYLES_PENTHOUSE_TOP = 27.4      # roof penthouses to ~90 ft, the post-renovation maximum (b5 10; READ)
MYLES_PENTHOUSE = (7.0, 4.5)    # m, plan of each penthouse (ESTIMATE)
MYLES_PENTHOUSE_SET = 7.0       # m, kept back from every outer wall, out of view from the street (ESTIMATE)
MYLES_NOSE_WINDOWS = 3          # windows a storey round the rounded east nose, one per ~3 m of arc (ESTIMATE)
MYLES_STOREFRONT_BAYS = 2       # storefront bays each side of an entrance (ESTIMATE; READ that they are two storeys)
ACADEMY_LEVELS = 3              # [173] three storeys, 46 ft (b5 10; READ)
ACADEMY_TOP = 14.0              # m to the top of the frieze parapet (b5 10, 46 ft; READ)
ACADEMY_FRIEZE = 1.6            # m: the parapet that carries the relief frieze (ESTIMATE)
SARGENT_WING_TOP = 15.8         # [125] the low front wing: OSM's own height, 4 levels (checklist; READ)
SARGENT_WING_LEVELS = 4
SARGENT_LEVELS = 7              # the main block, B+7 at 75 ft (BU filing; READ); 22.9 m (ORD_HEIGHTS)
SARGENT_WING_DEPTH = 10.0       # m of the footprint, from the Comm Ave face, that is the low wing (ESTIMATE)
SARGENT_SIDE_SET = 1.0          # m: the main block stands in from the wing's side walls (ESTIMATE)
CILSE_LEVELS = 6                # ~6 tall levels above the Comm Ave kerb (b5 8a correction 3; ESTIMATE)
CILSE_CORNER_R = 4.0            # m: the rounded north-west corner (READ that it is rounded; the radius is
                                # ESTIMATE: the survey's "8 mm visible radius" is not a building-scale figure)
CILSE_FIN = (1.3, 0.36, 0.10)   # spacing (as before), U-channel fins projecting 14 in, 4 in wide (b5 8a; READ)
CILSE_RECESS = 2.0              # m: the Comm Ave ground storey set back under the copper soffit (ESTIMATE)
CILSE_CUT_RUN = 8.5             # m along the face over which a floor-line cut climbs one storey (ESTIMATE)
CILSE_CUT_H = 0.3               # m, height of a grey cut on a fin (ESTIMATE)
CILSE_PANEL = (2.4, 0.9)        # courtyard faces: GFRC panel width, fritted window band width (ESTIMATE)


def myles_academy_sargent_cilse_build(mesh, b, v, ctx, rng):
    """build_volume for one of these four with the generic block pass still on: build_volume
    leaves that pass out for any landmark's volume, so the claim is lifted for the call."""
    exclude = {b.ref} | {f"{p['type']}/{p['id']}" for p in b.parts}
    kind = LANDMARKS.pop(b.ref, None)
    try:
        return build_volume(mesh, v, ctx, exclude, rng)
    finally:
        if kind is not None:
            LANDMARKS[b.ref] = kind


def myles_academy_sargent_cilse_clone(v, **kw):
    """A copy of a configured Volume with some fields changed."""
    nv = Volume.__new__(Volume)
    nv.__dict__.update(v.__dict__)
    nv.__dict__.update(kw)
    return nv


def myles_academy_sargent_cilse_walls(v):
    """After build_volume: the walls it drew for v as build_walls' edges (a, b on the wall face,
    outward n, unit eu, length L, raw midpoint, party, outer, painted bays nb), the storey lines and
    the eave."""
    _, _, bay, _, _, _ = facade_mats(v)
    y0 = v.base - 0.3 if v.base > 0.5 else -0.2
    y_eave = v.top + roof_up(v.top)
    ys = storey_lines(v, y0, y_eave)
    out = []
    for ri, (raw, fl) in enumerate(zip(v.rings, v.edges)):
        ro = offset_ring_var(raw, [-SHARED_INSET if f[2] else wall_out(v.top) for f in fl])
        n = len(raw)
        for i in range(n):
            a, b = ro[i], ro[(i + 1) % n]
            L = dist(a, b)
            if L < 0.05:
                continue
            ra, rb = raw[i], raw[(i + 1) % n]
            out.append({"a": a, "b": b, "L": L, "n": right_normal(ra, rb), "eu": ((b[0] - a[0]) / L, (b[1] - a[1]) / L),
                        "mid": ((ra[0] + rb[0]) / 2, (ra[1] + rb[1]) / 2), "party": fl[i][0], "outer": ri == 0,
                        "nb": 0 if L < bay * 0.55 else max(1, round(L / bay))})
    return out, ys, y_eave


def myles_academy_sargent_cilse_bands(v, ys):
    upper, ground, _, _, _, _ = facade_mats(v)
    return [ground if (k == 0 and v.ground) else upper for k in range(len(ys) - 1)]


def myles_academy_sargent_cilse_clip(ring, o, nrm, d):
    """The part of a ring where (p - o) . nrm >= d (one half-plane, Sutherland-Hodgman)."""
    def f(p):
        return (p[0] - o[0]) * nrm[0] + (p[1] - o[1]) * nrm[1] - d
    out = []
    n = len(ring)
    for i in range(n):
        p, q = ring[i], ring[(i + 1) % n]
        fp, fq = f(p), f(q)
        if fp >= 0:
            out.append(p)
        if (fp >= 0) != (fq >= 0):
            t = fp / (fp - fq)
            out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
    return out


def myles_academy_sargent_cilse_face(mesh, mat, pts, want):
    """A planar polygon of 3D points facing the 3D direction `want` (either winding given)."""
    nx = ny = nz = 0.0
    for i in range(len(pts)):
        x1, y1, z1 = pts[i]
        x2, y2, z2 = pts[(i + 1) % len(pts)]
        nx += (y1 - y2) * (z1 + z2)
        ny += (z1 - z2) * (x1 + x2)
        nz += (x1 - x2) * (y1 + y2)
    mesh.face(mat, pts if nx * want[0] + ny * want[1] + nz * want[2] >= 0 else pts[::-1])


def myles_academy_sargent_cilse_relief(mesh, mat, e, poly, d0, d1):
    """A shallow relief piece on wall e: the polygon `poly` in wall coordinates (s along a -> b from
    a, y up), standing from d0 to d1 off the wall face: its front and its sides."""
    a, eu, n = e["a"], e["eu"], e["n"]

    def p3(s, y, d):
        return (a[0] + eu[0] * s + n[0] * d, y, -(a[1] + eu[1] * s + n[1] * d))
    out3 = (n[0], 0.0, -n[1])
    myles_academy_sargent_cilse_face(mesh, mat, [p3(s, y, d1) for s, y in poly], out3)
    m = len(poly)
    cs = sum(s for s, _ in poly) / m
    cy = sum(y for _, y in poly) / m
    for i in range(m):
        (s0, y0), (s1, y1) = poly[i], poly[(i + 1) % m]
        ds, dy = s1 - s0, y1 - y0
        L = math.hypot(ds, dy)
        if L < 1e-4:
            continue
        side = (dy / L, -ds / L)   # one of the two in-plane normals of this edge: point it away from the centre
        if side[0] * ((s0 + s1) / 2 - cs) + side[1] * ((y0 + y1) / 2 - cy) < 0:
            side = (-side[0], -side[1])
        want = (eu[0] * side[0], side[1], -eu[1] * side[0])
        myles_academy_sargent_cilse_face(mesh, mat, [p3(s0, y0, d0), p3(s1, y1, d0), p3(s1, y1, d1), p3(s0, y0, d1)], want)


def myles_academy_sargent_cilse_bar(mesh, mat, e, s0, y0, s1, y1, w, d0, d1):
    """A straight relief bar of width w from (s0, y0) to (s1, y1) on wall e."""
    L = math.hypot(s1 - s0, y1 - y0)
    if L < 1e-4:
        return
    ps, py = -(y1 - y0) / L * w / 2, (s1 - s0) / L * w / 2
    myles_academy_sargent_cilse_relief(mesh, mat, e, [(s0 - ps, y0 - py), (s1 - ps, y1 - py), (s1 + ps, y1 + py),
                                                      (s0 + ps, y0 + py)], d0, d1)


def myles_academy_sargent_cilse_shell(mesh, mat, e, sc, yc, r, ribs, d0, d1):
    """A scallop shell in shallow relief (no figure, no lettering): ribs fanning up from a hinge at
    (sc, yc), the scalloped rim on their tips and the hinge's two ears."""
    for k in range(ribs):
        ang = math.pi * (0.08 + 0.84 * k / (ribs - 1))
        tip = (sc + math.cos(ang) * r * 0.92, yc + math.sin(ang) * r * 0.92)
        w1 = r * 0.36 / ribs * 2.2
        c, s = math.cos(ang), math.sin(ang)
        poly = [(sc - s * 0.012, yc + c * 0.012), (tip[0] - s * w1, tip[1] + c * w1),
                (tip[0] + s * w1, tip[1] - c * w1), (sc + s * 0.012, yc - c * 0.012)]
        if (poly[1][0] - poly[0][0]) * (poly[2][1] - poly[0][1]) - (poly[1][1] - poly[0][1]) * (poly[2][0] - poly[0][0]) < 0:
            poly = poly[::-1]
        myles_academy_sargent_cilse_relief(mesh, mat, e, poly, d0, d1)
    K = 9
    for k in range(K):
        a0, a1 = math.pi * k / K, math.pi * (k + 1) / K
        myles_academy_sargent_cilse_bar(mesh, mat, e, sc + math.cos(a0) * r, yc + math.sin(a0) * r,
                                        sc + math.cos(a1) * r, yc + math.sin(a1) * r, r * 0.09, d0, d1 * 0.8)
    myles_academy_sargent_cilse_relief(mesh, mat, e, [(sc - r * 0.34, yc - r * 0.16), (sc + r * 0.34, yc - r * 0.16),
                                                      (sc + r * 0.2, yc + r * 0.08), (sc - r * 0.2, yc + r * 0.08)], d0, d1)


def myles_academy_sargent_cilse_waves(mesh, mat, e, s0, s1, yb, h, d0, d1):
    """Aquatic relief: a run of curling wave crests over a sea line, in shallow relief."""
    n = 3
    w = (s1 - s0) / n
    myles_academy_sargent_cilse_bar(mesh, mat, e, s0, yb + h * 0.08, s1, yb + h * 0.08, h * 0.1, d0, d1)
    for k in range(n):
        cx, cy, r = s0 + w * (k + 0.5), yb + h * 0.42, min(w * 0.38, h * 0.36)
        pts = [(cx - r * math.cos(math.pi * j / 4), cy + r * math.sin(math.pi * j / 4)) for j in range(5)]
        pts += [(cx + r * 0.55 * math.cos(math.pi * j / 2), cy - r * 0.55 * math.sin(math.pi * j / 2)) for j in range(1, 3)]
        for p, q in zip(pts, pts[1:]):
            myles_academy_sargent_cilse_bar(mesh, mat, e, p[0], p[1], q[0], q[1], h * 0.09, d0, d1)
        myles_academy_sargent_cilse_bar(mesh, mat, e, cx - w * 0.5, yb + h * 0.08, cx - r, cy, h * 0.08, d0, d1 * 0.85)


def myles_academy_sargent_cilse_panel(mesh, e, s0, s1, y0, y1, kind):
    """One blank relief panel of BU Academy's frieze: a moulded border round a sunk field carrying a
    scallop shell or a run of waves (b5 10: carved shells and aquatic relief, as blank panels)."""
    dm = mesh.detail
    a, nrm = e["a"], e["n"]
    p = blk_at(a, e["b"], s0 / e["L"], nrm)
    q = blk_at(a, e["b"], s1 / e["L"], nrm)
    bw = 0.07
    blk_slab(dm, "myles_relief_dk", p, q, nrm, y0, y1, 0.012, ends=False, top=False)          # sunk field
    blk_slab(dm, "myles_relief", p, q, nrm, y1 - bw, y1, 0.06, ends=True, bottom=True)        # border
    blk_slab(dm, "myles_relief", p, q, nrm, y0, y0 + bw, 0.06, ends=True, top=True)
    for s in (s0, s1 - bw):
        blk_slab(dm, "myles_relief", blk_at(a, e["b"], s / e["L"], nrm), blk_at(a, e["b"], (s + bw) / e["L"], nrm),
                 nrm, y0 + bw, y1 - bw, 0.06, top=False)
    h = y1 - y0 - 2 * bw
    if kind == "shell":
        r = min(h * 0.78, (s1 - s0) * 0.3)
        myles_academy_sargent_cilse_shell(dm, "myles_relief", e, (s0 + s1) / 2, y0 + bw + h * 0.1, r, 7, 0.012, 0.05)
    else:
        myles_academy_sargent_cilse_waves(dm, "myles_relief", e, s0 + bw + 0.08, s1 - bw - 0.08, y0 + bw, h, 0.012, 0.045)


def myles_academy_sargent_cilse_lit(ctx, p, q, nrm, out, ya, yb, mat, spans):
    for on, off in spans:
        ctx.lit.wall(mat, (p[0] + nrm[0] * out, p[1] + nrm[1] * out), (q[0] + nrm[0] * out, q[1] + nrm[1] * out),
                     ya, yb, (on, on, off, off))


def myles_academy_sargent_cilse_floors(ctx, v, walls, ys, rows):
    """Lit floor plates for the storeys whose bands register no windows (curtain glass, ribbon
    windows): one plate a wall a floor at the band's glass rows (`rows`: band -> (py0, py1)), on the
    floor's schedule (_floor_plan), as light_windows does for curtain walls."""
    if ctx.lit is None or v.use == "none":
        return
    bands = myles_academy_sargent_cilse_bands(v, ys)
    for k in range(len(ys) - 1):
        spec = rows.get(bands[k])
        plan = _floor_plan(ctx, v, k)
        if not spec or not plan or not plan[0]:
            continue
        h = ys[k + 1] - ys[k]
        ya, yb = ys[k + 1] - h * spec[1] / BAND_H, ys[k + 1] - h * spec[0] / BAND_H
        r = random.Random(h32(f"{v.key}|floor|{k}"))
        for e in walls:
            if e["party"] or e["L"] < 1.0:
                continue
            spans = [(plan[1] + r.random() * 0.3, plan[2] + r.random() * 0.25)]
            _lit_quad(ctx, e["a"], e["b"], e["n"], 0.12, 0.0, 1.0, ya, yb, "lit_cool", spans)


def myles_academy_sargent_cilse_along(pts, s0, s1):
    """The piece of polyline pts between arc lengths s0 and s1."""
    out, s = [], 0.0
    for p, q in zip(pts, pts[1:]):
        L = dist(p, q)
        if L < 1e-9:
            continue
        lo, hi = max(s0, s), min(s1, s + L)
        if lo < hi:
            a = (p[0] + (q[0] - p[0]) * (lo - s) / L, p[1] + (q[1] - p[1]) * (lo - s) / L)
            b = (p[0] + (q[0] - p[0]) * (hi - s) / L, p[1] + (q[1] - p[1]) * (hi - s) / L)
            if not out or dist(out[-1], a) > 1e-6:
                out.append(a)
            out.append(b)
        s += L
    return out


def myles_nose(mesh, ctx, v, walls, ys, frames):
    """Myles Standish's rounded east nose, where Beacon St and Bay State Rd meet (the prow of the
    wedge, b5 8c): its 0.4 m facets are too short for the painted bays, so each storey gets windows
    wrapped round the curve, framed as the rest (black on floors 1-2, white above), with sills and
    their own lit rooms after dark; the painted strips between them are laid over with plain brick."""
    best, run = [], []
    for e in walls + walls:
        if e["outer"] and not e["party"] and e["L"] < 1.2:
            run.append(e)
            if len(run) > len(best):
                best = list(run)
        else:
            run = []
    best = best[:len([e for e in walls if e["outer"]])]
    if len(best) < 6:
        return
    pts = [best[0]["a"]] + [e["b"] for e in best]
    S = sum(dist(p, q) for p, q in zip(pts, pts[1:]))
    upper, _, _, _, _, mat = facade_mats(v)
    rects = WINDOWS.get(upper)
    if not rects:
        return
    vb, vt = band_v(upper)
    dm = mesh.detail
    w = (rects[0][2] - rects[0][0]) / TEX_W * 3.4    # the painted window's width at the 3.4 m bay
    r = random.Random(h32(v.key + "|nose"))
    for k in range(1, len(ys) - 1):
        y0, y1 = ys[k], ys[k + 1]
        h = y1 - y0
        for p, q in zip(pts, pts[1:]):   # plain brick over the painted strips (a window-free run of the band)
            mesh.wall(mat, blk_at(p, q, 0, right_normal(p, q), 0.03), blk_at(p, q, 1, right_normal(p, q), 0.03),
                      y0, y1, (0.88, 0.99, vb, vt))
        py0, py1 = rects[0][1], rects[0][3]
        yb, yt = y1 - h * py1 / BAND_H, y1 - h * py0 / BAND_H
        frame = frames[0] if k < frames[2] else frames[1]
        for j in range(MYLES_NOSE_WINDOWS):
            sc = S * (j + 0.5) / MYLES_NOSE_WINDOWS
            span = myles_academy_sargent_cilse_along(pts, sc - w / 2, sc + w / 2)
            room = _room_schedule(r, v.use)
            for p, q in zip(span, span[1:]):
                nrm = right_normal(p, q)
                mesh.wall("glass_dark", blk_at(p, q, 0, nrm, 0.05), blk_at(p, q, 1, nrm, 0.05), yb, yt)
                blk_slab(dm, frame, p, q, nrm, yt, yt + 0.07, 0.11, back=0.03, ends=False, bottom=True)     # head
                blk_slab(dm, "trim_stone", p, q, nrm, yb - 0.12, yb, 0.12, back=0.03, ends=False, bottom=True)  # sill
                blk_slab(dm, frame, p, q, nrm, yb, yb + 0.05, 0.09, back=0.03, ends=False)                  # bottom rail
                if room:
                    on, off, morning = room
                    spans = [(on, off)] + ([(29.5, 31.0)] if morning and off < 29 else [])
                    myles_academy_sargent_cilse_lit(ctx, p, q, nrm, 0.07, yb + 0.05, yt, "lit_warm", spans)
            for s in (sc - w / 2, sc + w / 2):   # jambs and a centre mullion
                jam = myles_academy_sargent_cilse_along(pts, s - 0.04, s + 0.04)
                if len(jam) >= 2:
                    blk_slab(dm, frame, jam[0], jam[-1], right_normal(jam[0], jam[-1]), yb, yt, 0.11, back=0.03, top=False)
            mid = myles_academy_sargent_cilse_along(pts, sc - 0.025, sc + 0.025)
            if len(mid) >= 2:
                blk_slab(dm, frame, mid[0], mid[-1], right_normal(mid[0], mid[-1]), yb, yt, 0.09, back=0.03, ends=False, top=False)


def myles_storefront(mesh, ctx, v, e, ys, door_hw, frame="blk_frame"):
    """Myles Standish's restored two-storey storefronts each side of an entrance (b5 8c, 10: rebuilt
    to the original design at floors 1-2 with a canopy; READ): stone piers between tall glazed bays
    with a transom at the mezzanine line, black frames (floors 1-2), lit in the evening. Returns the
    bays they cover, so their painted windows get no other frames."""
    L, nb, nrm = e["L"], e["nb"], e["n"]
    if nb < 3:
        return set()
    lo, hi = 0.5 - (door_hw + 0.15) / L, 0.5 + (door_hw + 0.15) / L
    bays = [i for i in range(nb) if (i + 1) / nb <= lo or i / nb >= hi]
    bays = sorted(bays, key=lambda i: abs((i + 0.5) / nb - 0.5))[:2 * MYLES_STOREFRONT_BAYS]
    dm = mesh.detail
    y0, ym, y1 = 0.95, ys[1], ys[2] - 0.32
    for i in bays:
        pier = 0.32 / L
        t0, t1 = i / nb + pier, (i + 1) / nb - pier
        p, q = blk_at(e["a"], e["b"], t0, nrm), blk_at(e["a"], e["b"], t1, nrm)
        mesh.wall("glass_dark", blk_at(e["a"], e["b"], t0, nrm, 0.16), blk_at(e["a"], e["b"], t1, nrm, 0.16), y0, y1)
        blk_slab(mesh, "blk_granite", blk_at(e["a"], e["b"], t0 - 0.06 / L, nrm), blk_at(e["a"], e["b"], t1 + 0.06 / L, nrm),
                 nrm, -0.2, y0, 0.2, bottom=False)                                         # stall riser
        blk_slab(dm, frame, p, q, nrm, ym - 0.22, ym + 0.12, 0.21, back=0.16, bottom=True)  # transom panel
        blk_slab(dm, frame, p, q, nrm, y1 - 0.08, y1, 0.21, back=0.16, ends=False, bottom=True)
        blk_slab(dm, frame, p, q, nrm, y0, y0 + 0.06, 0.21, back=0.16, ends=False)
        for t in (t0, t1):
            blk_post(dm, frame, e["a"], e["b"], t, nrm, 0.05, y0, y1, 0.21)
        for f in (1 / 3, 2 / 3):
            blk_post(dm, frame, e["a"], e["b"], t0 + (t1 - t0) * f, nrm, 0.03, y0, y1, 0.2)
        blk_slab(dm, frame, p, q, nrm, 2.55, 2.61, 0.2, back=0.16, ends=False, bottom=True)   # rail at the door head
        myles_academy_sargent_cilse_lit(ctx, p, q, nrm, 0.18, y0 + 0.08, ym - 0.24, "lit_soft", [(15.6, 23.8)])
        myles_academy_sargent_cilse_lit(ctx, p, q, nrm, 0.18, ym + 0.14, y1 - 0.1, "lit_soft", [(16.0, 22.9)])
    return set(bays)


def myles_penthouses(mesh, v, y_roof):
    """Two roof penthouses to ~27.4 m (b5 10), set well back from every outer wall so the street
    does not see them, and their louvres."""
    rings = v.rings
    centre, eu, ev, hu, hv = obb(rings[0])
    pw, pd = MYLES_PENTHOUSE
    cands = []
    for i in range(40):
        for j in range(24):
            p = (centre[0] + eu[0] * hu * (i / 19.5 - 1) + ev[0] * hv * (j / 11.5 - 1),
                 centre[1] + eu[1] * hu * (i / 19.5 - 1) + ev[1] * hv * (j / 11.5 - 1))
            if not poly_contains(rings, p):
                continue
            corners = [(p[0] + eu[0] * sx * pw / 2 + ev[0] * sy * pd / 2, p[1] + eu[1] * sx * pw / 2 + ev[1] * sy * pd / 2)
                       for sx in (-1, 1) for sy in (-1, 1)]
            if all(poly_contains(rings, c) and min_edge_dist(rings, c) >= MYLES_PENTHOUSE_SET - 3.5 for c in corners) \
                    and min_edge_dist(rings, p) >= MYLES_PENTHOUSE_SET:
                cands.append((min_edge_dist(rings, p), p))
    cands.sort(reverse=True)
    placed = []
    for _, p in cands:
        if len(placed) == 2:
            break
        if all(dist(p, q) > 20.0 for q in placed):
            placed.append(p)
    for p in placed:
        mesh.box("penthouse", p, eu, pw / 2, pd / 2, y_roof, MYLES_PENTHOUSE_TOP, top_mat="roof_light")
        for s in (-1, 1):
            f = (p[0] + ev[0] * s * pd / 2, p[1] + ev[1] * s * pd / 2)
            a, b = (f[0] - eu[0] * pw * 0.4, f[1] - eu[1] * pw * 0.4), (f[0] + eu[0] * pw * 0.4, f[1] + eu[1] * pw * 0.4)
            nrm = (ev[0] * s, ev[1] * s)
            if right_normal(a, b)[0] * nrm[0] + right_normal(a, b)[1] * nrm[1] < 0:
                a, b = b, a
            for k in range(3):
                yy = y_roof + 1.0 + k * 0.7
                blk_slab(mesh.detail, "blk_vent", a, b, nrm, yy, yy + 0.4, 0.05, ends=False, bottom=True)
    return MYLES_PENTHOUSE_TOP if placed else y_roof


def landmark_myles(mesh, b, ctx, rng, vols):
    """Myles Standish Hall, 610 Beacon St (Arthur H. Bowditch, 1926; row 26, b5 8c and 10). The
    OSM footprint already is the wedge: its E-plan's three light courts open to Bay State Rd and it
    narrows east to a rounded prow where Beacon St and Bay State Rd meet, so the massing is kept.
    Added here: nine storeys (READ), the flat white roof and set-back penthouses, the main entrance
    on Beacon St and the secondary on Bay State Rd with canopies and the restored two-storey
    storefronts each side (positions along those faces ESTIMATE), black frames on floors 1-2 and
    white above on every street face (lower floors on the courts and the Raleigh St end), and
    windows round the rounded prow. BLK_NOTES keeps the granite base, the ninth-floor stone band
    and no cornice."""
    top = 0.0
    for vi, v in enumerate(vols):
        v.levels = MYLES_LEVELS
        v.roof_mat = "myles_roof_white"
        v.mech = False
        v.door = False
        top = max(top, myles_academy_sargent_cilse_build(mesh, b, v, ctx, rng))
        if vi:
            continue
        walls, ys, y_eave = myles_academy_sargent_cilse_walls(v)
        frames = blk_note(v).get("frames") or ("blk_frame", "blk_frame_white", 2)
        outer = [e for e in walls if e["outer"] and not e["party"]]
        beacon = max((e for e in outer if e["n"][1] < -0.3), key=lambda e: e["L"], default=None)
        bay_state = max((e for e in outer if e["n"][1] > 0.7), key=lambda e: e["L"], default=None)
        covered = {}
        for e in (beacon, bay_state):
            if e is None:
                continue
            add_door(mesh, v, e, 0.0, "big", rng, canopy=True)
            covered[id(e)] = myles_storefront(mesh, ctx, v, e, ys, 1.6, frames[0])
        bands = myles_academy_sargent_cilse_bands(v, ys)
        trim = blk_trim(v)
        dm = mesh.detail
        for e in outer:
            if e["nb"] < 1:
                continue
            # every storey on the two street fronts (Beacon St, the Bay State Rd line); every other
            # face (the Raleigh St end, the light courts, the short returns) its lower floors only,
            # which keeps the detail tier inside the Kenmore view's triangle budget
            street = e is beacon or e is bay_state
            for k in range(1, len(ys) - 1):
                if not street and k > 2:
                    break
                frame = frames[0] if k < frames[2] else frames[1]
                for i in range(e["nb"]):
                    if k < 2 and i in covered.get(id(e), ()):
                        continue
                    sub = {"a": blk_at(e["a"], e["b"], i / e["nb"], e["n"]), "b": blk_at(e["a"], e["b"], (i + 1) / e["nb"], e["n"]),
                           "n": e["n"]}
                    blk_windows(dm, bands[k], sub, ys[k], ys[k + 1], 1, trim, lintel=False, sill=True, frame=frame)
        myles_nose(mesh, ctx, v, walls, ys, frames)
        top = max(top, myles_penthouses(mesh, v, y_eave))
    return top


def landmark_academy(mesh, b, ctx, rng, vols):
    """BU Academy, 1 University Rd (the former oil-company headquarters, Gilbert Miles Ramsey, 1930s;
    row 173, b5 10): three storeys and 46 ft (READ) in limestone, its mass on the University Rd
    line (the OSM footprint), the entrance facing it. The carved shells and aquatic relief are
    modelled as shallow blank relief panels (READ): a frieze round the top of the walls with a
    panel over every bay, scallop shells and runs of waves by turns, and a large shell over the
    entrance. No sign (the old roof sign was a brand)."""
    top = 0.0
    for vi, v in enumerate(vols):
        v.levels = ACADEMY_LEVELS
        v.parapet = ACADEMY_FRIEZE
        v.top = ACADEMY_TOP - ACADEMY_FRIEZE - roof_up(ACADEMY_TOP)
        top = max(top, myles_academy_sargent_cilse_build(mesh, b, v, ctx, rng))
        if vi:
            continue
        walls, ys, y_eave = myles_academy_sargent_cilse_walls(v)
        ch = getattr(v, "cornice_h", None) or 0.55
        f0, f1 = y_eave + 0.14, y_eave + v.parapet - ch - 0.1    # the plain frieze under the cornice
        n_panel = 0
        for e in walls:
            if not e["outer"] or e["party"] or e["nb"] < 1 or e["L"] < 4.0:
                continue
            for i in range(e["nb"]):
                s0, s1 = e["L"] * (i + 0.2) / e["nb"], e["L"] * (i + 0.8) / e["nb"]
                myles_academy_sargent_cilse_panel(mesh, e, s0, s1, f0, f1, "shell" if n_panel % 2 == 0 else "waves")
                n_panel += 1
        fronts = street_edges(v, walls, ctx, v.tags)
        if fronts:
            e = fronts[0]                   # the entrance (build_volume's door at the middle of this face)
            sc, yb = e["L"] * 0.5, 3.4 + 0.75
            p, q = blk_at(e["a"], e["b"], (sc - 1.1) / e["L"], e["n"]), blk_at(e["a"], e["b"], (sc + 1.1) / e["L"], e["n"])
            blk_slab(mesh, "myles_relief", p, q, e["n"], yb, yb + 1.05, 0.08, bottom=True)
            myles_academy_sargent_cilse_shell(mesh.detail, "myles_relief_dk", e, sc, yb + 0.1, 0.85, 11, 0.08, 0.14)
    return top


def landmark_sargent(mesh, b, ctx, rng, vols):
    """Sargent College, 635 Comm Ave (1957; row 125, b5 8a and 10). The OSM way is probably only the
    low front wing, with the B+7, 75 ft main block behind it (ESTIMATE): here the front of the
    footprint is the wing at OSM's own 15.8 m (4 levels) and the main block rises at the filed
    22.9 m behind it, set back from Comm Ave and a little in from the side walls, all inside the
    footprint. Architect and materials are NOT RESOLVED, so both keep the generic style."""
    top = 0.0
    for vi, v in enumerate(vols):
        if vi or len(v.rings) != 1:
            top = max(top, myles_academy_sargent_cilse_build(mesh, b, v, ctx, rng))
            continue
        ring = v.rings[0]
        n = len(ring)
        edges = [(ring[i], ring[(i + 1) % n]) for i in range(n)]
        fa, fb = max((ed for ed in edges if right_normal(*ed)[1] < -0.7), key=lambda ed: dist(*ed))   # the Comm Ave face
        ni = (-right_normal(fa, fb)[0], -right_normal(fa, fb)[1])
        eu = ((fb[0] - fa[0]) / dist(fa, fb), (fb[1] - fa[1]) / dist(fa, fb))
        wing = clean_ring(myles_academy_sargent_cilse_clip(ring, fa, (-ni[0], -ni[1]), -SARGENT_WING_DEPTH))
        main = clean_ring(myles_academy_sargent_cilse_clip(ring, fa, ni, SARGENT_WING_DEPTH))
        if len(wing) < 3 or len(main) < 3:
            return max(top, myles_academy_sargent_cilse_build(mesh, b, v, ctx, rng))
        main = oriented(main, True)
        main = offset_ring_var(main, [-SARGENT_SIDE_SET if abs(right_normal(main[i], main[(i + 1) % len(main)])[0] * eu[0]
                                                               + right_normal(main[i], main[(i + 1) % len(main)])[1] * eu[1]) > 0.7 else 0.0
                                      for i in range(len(main))])
        vm = myles_academy_sargent_cilse_clone(v, key=v.key + "#main", rings=[main], levels=SARGENT_LEVELS, door=False)
        vw = myles_academy_sargent_cilse_clone(v, rings=[oriented(wing, True)], top=SARGENT_WING_TOP - 1.4,
                                               levels=SARGENT_WING_LEVELS)
        top = max(top, myles_academy_sargent_cilse_build(mesh, b, vm, ctx, rng))
        top = max(top, myles_academy_sargent_cilse_build(mesh, b, vw, ctx, rng))
        for vv in (vm, vw):   # the ribbon windows and the lobby after dark (their bands register no windows)
            walls, ys, _ = myles_academy_sargent_cilse_walls(vv)
            myles_academy_sargent_cilse_floors(ctx, vv, walls, ys, {B_MODERN: (13, 44), B_LOBBY: (8, 63)})
    return top


def myles_academy_sargent_cilse_round(ring, corner, r, k=3):
    """ring with the vertex nearest `corner` replaced by an arc of radius r (k chords) inside it."""
    n = len(ring)
    i = min(range(n), key=lambda j: dist(ring[j], corner))
    C, P, N = ring[i], ring[i - 1], ring[(i + 1) % n]
    u1 = ((P[0] - C[0]) / dist(P, C), (P[1] - C[1]) / dist(P, C))
    u2 = ((N[0] - C[0]) / dist(N, C), (N[1] - C[1]) / dist(N, C))
    th = math.acos(max(-1.0, min(1.0, u1[0] * u2[0] + u1[1] * u2[1])))
    t = r / math.tan(th / 2)
    if t > 0.45 * min(dist(P, C), dist(N, C)):
        return ring, None
    bis = (u1[0] + u2[0], u1[1] + u2[1])
    bl = math.hypot(*bis)
    O = (C[0] + bis[0] / bl * r / math.sin(th / 2), C[1] + bis[1] / bl * r / math.sin(th / 2))
    T1 = (C[0] + u1[0] * t, C[1] + u1[1] * t)
    T2 = (C[0] + u2[0] * t, C[1] + u2[1] * t)
    a1 = math.atan2(T1[1] - O[1], T1[0] - O[0])
    a2 = math.atan2(T2[1] - O[1], T2[0] - O[0])
    da = (a2 - a1 + math.pi) % (2 * math.pi) - math.pi
    arc = [(O[0] + r * math.cos(a1 + da * j / k), O[1] + r * math.sin(a1 + da * j / k)) for j in range(k + 1)]
    return ring[:i] + arc + ring[i + 1:], (T1, T2)


def landmark_cilse(mesh, b, ctx, rng, vols):
    """CILSE, the Rajen Kilachand Center, 610 Comm Ave (Payette, 2017; row 116, b5 8a): on its
    public faces (north to Comm Ave, west to the open space) a glass wall behind U-channel GFRC
    fins whose grey floor-line cuts read as diagonals at street level, a rounded north-west corner
    where the fin spacing changes, and a copper soffit over the Comm Ave ground storey (set back
    under the floors above). The courtyard faces are large GFRC panels with fritted vertical
    window bands. Six tall levels (ESTIMATE)."""
    top = 0.0
    for vi, v in enumerate(vols):
        if vi or len(v.rings) != 1:
            top = max(top, myles_academy_sargent_cilse_build(mesh, b, v, ctx, rng))
            continue
        v.levels = CILSE_LEVELS
        v.fins = None
        ring = v.rings[0]
        nw = min(ring, key=lambda p: p[0] - p[1])
        rounded, tang = myles_academy_sargent_cilse_round(ring, nw, CILSE_CORNER_R)
        y0 = -0.2
        yg = storey_lines(v, y0, v.top + roof_up(v.top))[1]
        vu = myles_academy_sargent_cilse_clone(v, key=v.key + "#upper", rings=[rounded], base=yg, levels=CILSE_LEVELS - 1,
                                               ground=False, door=False)
        # the ground storey: the Comm Ave face set back CILSE_RECESS from the arc to 2 m short of the east end
        gring = list(rounded)
        soffit = None
        if tang:
            T1 = tang[0]
            j = gring.index(T1)
            NE = gring[j - 1]
            d = dist(NE, T1)
            if d > 8.0:
                fu = ((T1[0] - NE[0]) / d, (T1[1] - NE[1]) / d)
                ni = (-fu[1], fu[0])          # into the building (the ring runs counter-clockwise)
                E = (NE[0] + fu[0] * 2.0, NE[1] + fu[1] * 2.0)
                Ei = (E[0] + ni[0] * CILSE_RECESS, E[1] + ni[1] * CILSE_RECESS)
                Ti = (T1[0] + ni[0] * CILSE_RECESS, T1[1] + ni[1] * CILSE_RECESS)
                gring = gring[:j] + [E, Ei, Ti] + gring[j:]
                soffit = (E, T1, ni)
        vg = myles_academy_sargent_cilse_clone(v, rings=[gring], levels=1, mech=False, cornice=False, parapet=0.4,
                                               top=yg - 0.3 - 0.4 - roof_up(yg), door=False)
        top = max(top, myles_academy_sargent_cilse_build(mesh, b, vg, ctx, rng))
        top = max(top, myles_academy_sargent_cilse_build(mesh, b, vu, ctx, rng))
        gw, _, _ = myles_academy_sargent_cilse_walls(vg)
        door = max((e for e in gw if e["outer"] and e["n"][1] > 0.8), key=lambda e: e["L"], default=None)
        if door:
            add_door(mesh, vg, door, 0.0, "big", rng, canopy=False)
        if soffit:
            E, T1, ni = soffit
            w = wall_out(vu.top)
            ys_ = yg - 0.3 - 0.01
            quad = [(E[0] - ni[0] * w, E[1] - ni[1] * w), (T1[0] - ni[0] * w, T1[1] - ni[1] * w),
                    (T1[0] + ni[0] * (CILSE_RECESS - w), T1[1] + ni[1] * (CILSE_RECESS - w)),
                    (E[0] + ni[0] * (CILSE_RECESS - w), E[1] + ni[1] * (CILSE_RECESS - w))]
            mesh.flat("myles_copper", [oriented(quad, True)], ys_, False)
            # the copper's joints, close up
            L = dist(E, T1)
            for m in range(1, int(L / 1.3)):
                t = m / int(L / 1.3)
                p = (E[0] + (T1[0] - E[0]) * t, E[1] + (T1[1] - E[1]) * t)
                c = (p[0] + ni[0] * (CILSE_RECESS / 2 - w), p[1] + ni[1] * (CILSE_RECESS / 2 - w))
                mesh.detail.box("blk_frame", c, ni, CILSE_RECESS / 2 - 0.05, 0.012, ys_ - 0.025, ys_ - 0.002, bottom=True)
        # fins on the public faces, grey cuts on them, panels on the courtyard faces
        uw, ys, y_eave = myles_academy_sargent_cilse_walls(vu)
        myles_academy_sargent_cilse_floors(ctx, vu, uw, ys, {B_GLASS: (1, 47)})
        myles_academy_sargent_cilse_floors(ctx, vg, gw, myles_academy_sargent_cilse_walls(vg)[1], {B_LOBBY: (8, 63)})
        sp, depth, width = CILSE_FIN
        ring_w = [e for e in uw if e["outer"]]

        def public(e):
            return not e["party"] and (e["n"][1] > 0.4 or e["n"][0] < -0.4)
        start = next((i for i in range(len(ring_w)) if public(ring_w[i]) and not public(ring_w[i - 1])), 0)
        s_run = 0.0
        for idx in range(len(ring_w)):
            e = ring_w[(start + idx) % len(ring_w)]
            nxt = ring_w[(start + idx + 1) % len(ring_w)]
            if not public(e):
                if e["party"]:
                    continue
                pw, gap = CILSE_PANEL
                k = max(1, int((e["L"] - gap) // (pw + gap)))
                pad = (e["L"] - k * pw - (k - 1) * gap) / 2
                for m in range(k):
                    s0 = pad + m * (pw + gap)
                    blk_slab(mesh, "myles_gfrc", blk_at(e["a"], e["b"], s0 / e["L"], e["n"]),
                             blk_at(e["a"], e["b"], (s0 + pw) / e["L"], e["n"]), e["n"], ys[0], y_eave, 0.16)
                continue
            k = max(1, int(round(e["L"] / sp)))
            for m in range(k + (0 if public(nxt) else 1)):
                t = m / k
                c = blk_at(e["a"], e["b"], t, e["n"], depth / 2)
                mesh.box("myles_gfrc", c, e["eu"], width / 2, depth / 2, ys[0], y_eave, top_mat="myles_gfrc")
                s = s_run + t * e["L"]
                frac = (s / CILSE_CUT_RUN) % 1.0
                for kk in range(len(ys) - 1):
                    yc = ys[kk] + frac * (ys[kk + 1] - ys[kk])
                    if yc - CILSE_CUT_H / 2 < ys[0] + 0.1 or yc + CILSE_CUT_H / 2 > y_eave - 0.1:
                        continue
                    mesh.detail.box("myles_gfrc_cut", c, e["eu"], width / 2 + 0.012, depth / 2 + 0.012,
                                    yc - CILSE_CUT_H / 2, yc + CILSE_CUT_H / 2, top_mat="myles_gfrc_cut")
            s_run += e["L"]
    return top


# ------------------------------------------------------------------------------------------------

# West end (survey b5 chunk 4, OPEN-ITEMS (i)): the Braves Field remnants at Nickerson Field and the
# two auto-row corners at Packard's Corner. Flat colours from the shared PLAIN table only (no new
# materials, so no new draw calls); sizes the survey does not give are marked ESTIMATE.
#   - The Spanish Colonial Braves Field ticket and administration building on Harry Agganis Way,
#     BU Police HQ today (way/212129920): offices on top, the ground-level ticket arches walled in
#     since 1978 (READ). landmark_west_end_braves also builds what the OSM building layer does not
#     carry: the 1915 outer wall round the field, its 2008 wrought-iron section along Harry Agganis
#     Way (READ), the right-field pavilion (the grandstand, way/29680684, skipped as a building type)
#     with its 1960 press box, and the blank billboard and press-box roof panels facing I-90 (READ).
#   - 1065 Comm Ave (way/29680682; 1929 showroom, Art Deco centre, a grocery today, READ).
#   - The Packard Building, 1079-1089 Comm Ave (relation/65401: the only building between 1065 and
#     Brighton Ave on the north side; OSM gives it no address, so the id is matched by position,
#     ESTIMATE): showroom with fluted columns and a barrel-vaulted skylight, condos above small
#     shopfronts (READ).
# ------------------------------------------------------------------------------------------------

WEST_END_GROUND = 4.8   # ticket office: the arcaded ticket storey (ESTIMATE)
WEST_END_EAVE = 8.6     # and its eaves: two storeys, "offices on top" (READ storeys, ESTIMATE height)
WEST_END_BAY = 3.6      # arch spacing (ESTIMATE)
WEST_END_PITCH = 0.40   # roof pitch, tan(22 deg) (ESTIMATE, a low Spanish Colonial tile roof)
# The 1915 outer wall (ESTIMATE trace, [lng, lat]): from the grandstand's west corner round the
# south-west end of the pitch and along its north-west side, 6-8 m off the pitch and clear of the
# path south of the field, Case Center and the tennis courts; then the 2008 wrought-iron section on
# the Harry Agganis Way side, ending short of the grandstand so the ramp path into the field stays
# open as the gate. Where the real wall runs is not in the survey.
WEST_END_WALL = [(-71.1194923, 42.3528373), (-71.1196165, 42.3528058), (-71.1201434, 42.3535459),
                 (-71.1188608, 42.3540450)]
WEST_END_FENCE = [(-71.1188608, 42.3540450), (-71.1183412, 42.3533157)]
WEST_END_FIELD = (-71.11925, 42.35346)        # the pitch centre (ground.json), inside the wall
WEST_END_WALL_H = 3.6                         # ESTIMATE
WEST_END_FENCE_H = 2.4                        # ESTIMATE
WEST_END_GRANDSTAND = "way/29680684"
WEST_END_STAND_FRONT, WEST_END_STAND_TOP = 1.4, 10.4  # field wall and back promenade (ESTIMATE: "3 storeys", READ)
WEST_END_BILLBOARD = (-71.1187561, 42.3542986)  # between the field and I-90 (READ: "behind the field along I-90"; spot ESTIMATE)
WEST_END_PIKE = (0.958, 0.287)                # a panel facing both ways along the Pike here (unit, east/north)


def west_end_ticket_side(mesh, ctx, w, rng, door, spans_all):
    """One side of the ticket office: the arcade of walled-in round arches (main mesh), the upper
    storey with recessed casements, their lights at night, frames and sills (detail tier)."""
    det = mesh.detail
    L, G, EAVE = w.L, WEST_END_GROUND, WEST_END_EAVE
    F = 0.25                                  # arcade frame depth in front of the infill
    nb = max(1, round(L / WEST_END_BAY))
    bay = L / nb
    hw = min(1.4, bay / 2 - 0.45)
    ys = 2.5                                  # arch springing (ESTIMATE)
    K = 8
    N, E = w.N, w.E
    # the walled-in infill behind the arches, one plane, a shade darker than the stucco frame
    mesh.wall("sandstone", w.a, w.xy(L), -0.2, G)
    # the arcade frame: piers full height, spandrels over each arch, soffits and jambs
    opens = [((k + 0.5) * bay - hw, (k + 0.5) * bay + hw) for k in range(nb)]
    edges = [-F] + [x for o in opens for x in o] + [L]
    for i in range(0, len(edges), 2):
        u0, u1 = edges[i], edges[i + 1]
        lmb_quad(mesh, "sand_trim", [w.P(u0, -0.2, F), w.P(u1, -0.2, F), w.P(u1, G, F), w.P(u0, G, F)], N)
    w.block(mesh, "sand_trim", -F, -F + 0.01, -0.2, G, 0.0, F, "l")   # the corner end
    for k, (u0, u1) in enumerate(opens):
        uc = (u0 + u1) / 2
        for uu, want in ((u0, E), (u1, (-E[0], 0.0, -E[2]))):
            lmb_quad(mesh, "sand_trim", [w.P(uu, -0.2, 0.0), w.P(uu, ys, 0.0), w.P(uu, ys, F), w.P(uu, -0.2, F)], want)
        pts = [(uc + hw * math.cos(math.pi * (1 - j / K)), ys + hw * math.sin(math.pi * (1 - j / K))) for j in range(K + 1)]
        for j in range(K):
            (ua, ya), (ub, yb) = pts[j], pts[j + 1]
            lmb_quad(mesh, "sand_trim", [w.P(ua, ya, F), w.P(ub, yb, F), w.P(ub, G, F), w.P(ua, G, F)], N)
            th = math.pi * (1 - (j + 0.5) / K)
            want = (-math.cos(th) * E[0], -math.sin(th), -math.cos(th) * E[2])
            lmb_quad(mesh, "sand_trim", [w.P(ua, ya, 0.0), w.P(ub, yb, 0.0), w.P(ub, yb, F), w.P(ua, ya, F)], want)
        # close up: a thin raised archivolt round each arch and a sill-height plinth in the infill
        for j in range(K):
            (ua, ya), (ub, yb) = pts[j], pts[j + 1]
            th0, th1 = math.pi * (1 - j / K), math.pi * (1 - (j + 1) / K)
            r2 = hw + 0.16
            qa = (uc + r2 * math.cos(th0), ys + r2 * math.sin(th0))
            qb = (uc + r2 * math.cos(th1), ys + r2 * math.sin(th1))
            lmb_quad(det, "stone_cream", [w.P(ua, ya, F + 0.04), w.P(ub, yb, F + 0.04), w.P(qb[0], qb[1], F + 0.04), w.P(qa[0], qa[1], F + 0.04)], N)
        w.block(det, "stone_cream", u0 - 0.2, u0 + 0.02, ys - 0.18, ys, F, F + 0.06, "fudl")
        w.block(det, "stone_cream", u1 - 0.02, u1 + 0.2, ys - 0.18, ys, F, F + 0.06, "fudr")
        if door and k == nb // 2:
            # the one opened arch: a panelled double door under a glazed fanlight (police HQ entrance)
            w.block(mesh, "door", uc - 0.95, uc + 0.95, 0.0, ys, 0.0, 0.07, "fudlr")
            fan = [w.P(uc + (hw - 0.02) * math.cos(math.pi * (1 - j / K)), ys + (hw - 0.02) * math.sin(math.pi * (1 - j / K)), 0.03) for j in range(K + 1)]
            lmb_quad(mesh, "glass_dark", fan, N)
            w.bar(det, "door", uc - 0.03, uc + 0.03, ys, ys + hw * 0.95, 0.05, o0=0.03)
            w.bar(det, "door", uc - 0.03, uc + 0.03, 0.0, ys, 0.04, o0=0.07)
            for uu in (uc - 0.6, uc + 0.6):
                w.block(det, "trim_brown", uu - 0.25, uu + 0.25, 0.5, 1.6, 0.07, 0.1, "fudlr")
            w.block(mesh, "stone", uc - 1.3, uc + 1.3, -0.2, 0.0, 0.0, 0.8, "fulr")   # a stone step
    # string course between the storeys, carried round the corner
    w.block(mesh, "stone_cream", -(F + 0.12), L, G - 0.25, G + 0.1, 0.0, F + 0.12, "fudl")
    # upper storey: stucco with one recessed casement over each arch
    D = 0.2
    ya, yb = 5.8, 7.6
    wins = [((k + 0.5) * bay - 0.65, (k + 0.5) * bay + 0.65) for k in range(nb)]
    mesh.wall("sand_trim", w.a, w.xy(L), G + 0.1, ya)
    mesh.wall("sand_trim", w.a, w.xy(L), yb, EAVE)
    cuts = [0.0] + [x for o in wins for x in o] + [L]
    for i in range(0, len(cuts), 2):
        mesh.wall("sand_trim", w.xy(cuts[i]), w.xy(cuts[i + 1]), ya, yb)
    for (u0, u1) in wins:
        lmb_quad(mesh, "glass_dark", [w.P(u0, ya, -D), w.P(u1, ya, -D), w.P(u1, yb, -D), w.P(u0, yb, -D)], N)
        w.block(mesh, "sand_trim", u0, u1, ya, ya, -D, 0.0, "u")
        w.block(mesh, "sand_trim", u0, u1, yb, yb, -D, 0.0, "d")
        lmb_quad(mesh, "sand_trim", [w.P(u0, ya, -D), w.P(u0, yb, -D), w.P(u0, yb, 0.0), w.P(u0, ya, 0.0)], E)
        lmb_quad(mesh, "sand_trim", [w.P(u1, ya, -D), w.P(u1, yb, -D), w.P(u1, yb, 0.0), w.P(u1, ya, 0.0)], (-E[0], 0.0, -E[2]))
        # dark timber casement: perimeter, a centre mullion and a transom; a cast-stone sill
        for (a0, a1, b0, b1) in ((u0, u0 + 0.07, ya, yb), (u1 - 0.07, u1, ya, yb), (u0, u1, ya, ya + 0.07), (u0, u1, yb - 0.07, yb),
                                 ((u0 + u1) / 2 - 0.035, (u0 + u1) / 2 + 0.035, ya, yb), (u0, u1, yb - 0.5, yb - 0.44)):
            w.bar(det, "door", a0, a1, b0, b1, 0.05, o0=-D)
        w.block(det, "stone_cream", u0 - 0.12, u1 + 0.12, ya - 0.1, ya, -0.02, 0.1, "fudlr")
        # the lit room behind the glass, on the glass plane
        on, off = spans_all[rng.randrange(len(spans_all))]
        if on is not None:
            _lit_quad(ctx, w.a, w.xy(L), w.n, -D + 0.03, u0 / L, u1 / L, ya, yb, "lit_neutral", [(on, off)])


def west_end_hip_roof(mesh, centre, eu, ev, hu, hv, y):
    """A hipped clay-tile roof over the rectangle (centre, eu, ev, hu, hv) with its eaves at y:
    fascia, stucco soffit, hips and ridge (main), tile ribs and rafter tails (detail)."""
    det = mesh.detail
    t = WEST_END_PITCH
    ye = y + 0.16
    yr = ye + hv * t

    def p(su, sv, yy):
        return (centre[0] + su * eu[0] + sv * ev[0], yy, -(centre[1] + su * eu[1] + sv * ev[1]))
    up = lambda d: (d[0] * 0.5, 1.0, -d[1] * 0.5)
    r = hu - hv
    for s in (1, -1):
        sv = (ev[0] * s, ev[1] * s)
        lmb_quad(mesh, "chimney_brick", [p(-hu, s * hv, ye), p(hu, s * hv, ye), p(r, 0, yr), p(-r, 0, yr)], up(sv))
        su = (eu[0] * s, eu[1] * s)
        lmb_quad(mesh, "chimney_brick", [p(s * hu, -hv, ye), p(s * hu, hv, ye), p(s * r, 0, yr)], up(su))
    rect = [(centre[0] + a * hu * eu[0] + c * hv * ev[0], centre[1] + a * hu * eu[1] + c * hv * ev[1]) for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    rect = oriented(rect, True)
    for i in range(4):
        mesh.wall("door", rect[i], rect[(i + 1) % 4], y, ye)
    mesh.box("chimney", centre, eu, r + 0.1, 0.13, yr - 0.06, yr + 0.12, top_mat="chimney")
    # hips: a raised cap from each corner to the ridge end
    for a in (-1, 1):
        for c in (-1, 1):
            A, B = p(a * hu, c * hv, ye), p(a * r, 0, yr)
            for side in (-1, 1):
                q = (eu[0] * a * side * 0.1 - ev[0] * c * side * 0.1, eu[1] * a * side * 0.1 - ev[1] * c * side * 0.1)
                A2 = (A[0] + q[0], A[1] + 0.02, A[2] - q[1])
                B2 = (B[0] + q[0], B[1] + 0.02, B[2] - q[1])
                lmb_quad(mesh, "chimney", [A2, B2, (B[0], B[1] + 0.1, B[2]), (A[0], A[1] + 0.1, A[2])], (0.0, 1.0, 0.0))
    # tile ribs down each slope (detail): every 0.45 m, from the eaves to the hip or ridge
    step = 0.45
    for s in (1, -1):
        k = int((2 * hu - 0.5) / step)
        for m in range(k + 1):
            su = -hu + 0.25 + m * step
            vt = max(0.0, abs(su) - r)              # where the rib meets the ridge or a hip
            if hv - vt < 0.3:
                continue
            y0, y1 = ye, ye + (hv - vt) * t
            for side in (-1, 1):
                lmb_quad(det, "chimney", [p(su + side * 0.07, s * hv, y0 + 0.005), p(su + side * 0.07, s * vt, y1 + 0.005),
                                          p(su, s * vt, y1 + 0.07), p(su, s * hv, y0 + 0.07)],
                         (eu[0] * side, 1.0, -eu[1] * side))
        k = int((2 * hv - 0.5) / step)
        for m in range(k + 1):
            sv = -hv + 0.25 + m * step
            ut = r + abs(sv)                        # where the rib meets a hip
            if hu - ut < 0.3:
                continue
            y0, y1 = ye, ye + (hu - ut) * t
            for side in (-1, 1):
                lmb_quad(det, "chimney", [p(s * hu, sv + side * 0.07, y0 + 0.005), p(s * ut, sv + side * 0.07, y1 + 0.005),
                                          p(s * ut, sv, y1 + 0.07), p(s * hu, sv, y0 + 0.07)],
                         (ev[0] * side, 1.0, -ev[1] * side))
    return yr + 0.12, rect


def west_end_wall_run(mesh, pts, inside, h, piers=True):
    """The concrete outer wall along `pts` (local metres): a 0.4 m slab with a plinth, pilasters on
    the outer face every ~6 m, a coping, and corner caps. Main mesh, so it blocks walking."""
    det = mesh.detail
    T = 0.4
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        n = right_normal(a, b)
        mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        if (inside[0] - mid[0]) * n[0] + (inside[1] - mid[1]) * n[1] > 0:
            n = (-n[0], -n[1])
        w = LmbWall(a, b, n)
        L = w.L
        u0, u1 = (-T / 2 if i else 0.0), L + T / 2
        w.block(mesh, "stone", u0, u1, -0.1, h, T / 2, T / 2, "f")
        lmb_quad(mesh, "stone", [w.P(u0, -0.1, -T / 2), w.P(u1, -0.1, -T / 2), w.P(u1, h, -T / 2), w.P(u0, h, -T / 2)], (-w.N[0], 0.0, -w.N[2]))
        w.block(mesh, "trim_concrete", 0.0, L, h, h + 0.18, -T / 2 - 0.06, T / 2 + 0.06, "fud")
        lmb_quad(mesh, "trim_concrete", [w.P(0.0, h, -T / 2 - 0.06), w.P(L, h, -T / 2 - 0.06), w.P(L, h + 0.18, -T / 2 - 0.06), w.P(0.0, h + 0.18, -T / 2 - 0.06)], (-w.N[0], 0.0, -w.N[2]))
        w.block(mesh, "trim_concrete", 0.0, L, -0.1, 0.5, T / 2, T / 2 + 0.08, "fu")
        if piers:
            k = max(1, round(L / 6.0))
            for m in range(1, k):
                u = L * m / k
                w.block(mesh, "stone", u - 0.35, u + 0.35, 0.5, h, T / 2, T / 2 + 0.2, "fulr")
                w.block(det, "trim_concrete", u - 0.42, u + 0.42, h - 0.35, h - 0.2, T / 2, T / 2 + 0.26, "fudlr")
        # close up: a weathered mid-height band on the outer face
        w.block(det, "trim_concrete", 0.0, L, 2.3, 2.42, T / 2, T / 2 + 0.04, "fud")
    for c in pts[1:-1]:
        mesh.box("trim_concrete", c, (1.0, 0.0), 0.36, 0.36, h, h + 0.22, top_mat="trim_concrete")
    return h + 0.22


def west_end_fence(mesh, a, b, inside):
    """The 2008 wrought-iron section: posts, rails (main: the low rail blocks walking) and close-set
    pickets with spear tips (detail), between concrete gate piers."""
    det = mesh.detail
    H = WEST_END_FENCE_H
    n = right_normal(a, b)
    mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    if (inside[0] - mid[0]) * n[0] + (inside[1] - mid[1]) * n[1] > 0:
        n = (-n[0], -n[1])
    w = LmbWall(a, b, n)
    L = w.L
    u0, u1 = 0.5, L - 0.4
    k = max(1, round((u1 - u0) / 2.4))
    for m in range(k + 1):
        u = u0 + (u1 - u0) * m / k
        w.block(mesh, "row_door_black", u - 0.06, u + 0.06, -0.05, H - 0.1, -0.06, 0.06, "fulr")
        lmb_quad(mesh, "row_door_black", [w.P(u - 0.06, -0.05, -0.06), w.P(u + 0.06, -0.05, -0.06), w.P(u + 0.06, H - 0.1, -0.06), w.P(u - 0.06, H - 0.1, -0.06)], (-w.N[0], 0.0, -w.N[2]))
        ring = [w.xy(u - 0.08, -0.08), w.xy(u + 0.08, -0.08), w.xy(u + 0.08, 0.08), w.xy(u - 0.08, 0.08)]
        det.pyramid("row_door_black", ring, H - 0.1, H + 0.12)
    for (y0, y1) in ((0.42, 0.5), (H - 0.32, H - 0.26), (H - 0.12, H - 0.06)):
        w.block(mesh, "row_door_black", u0, u1, y0, y1, -0.025, 0.025, "fud")
        lmb_quad(mesh, "row_door_black", [w.P(u0, y0, -0.025), w.P(u1, y0, -0.025), w.P(u1, y1, -0.025), w.P(u0, y1, -0.025)], (-w.N[0], 0.0, -w.N[2]))
    m = int((u1 - u0) / 0.13)
    for j in range(1, m):
        u = u0 + (u1 - u0) * j / m
        ring = [w.xy(u - 0.011, -0.011), w.xy(u + 0.011, -0.011), w.xy(u + 0.011, 0.011), w.xy(u - 0.011, 0.011)]
        ring = oriented(ring, True)
        for i in range(4):
            det.wall("row_door_black", ring[i], ring[(i + 1) % 4], 0.1, H - 0.02)
        tip = [w.xy(u - 0.03, 0.0), w.xy(u, -0.03), w.xy(u + 0.03, 0.0), w.xy(u, 0.03)]
        det.pyramid("row_door_black", oriented(tip, True), H - 0.02, H + 0.1)
    # concrete gate piers at both ends
    for u in (0.0, L):
        c = w.xy(u)
        mesh.box("stone", c, w.eu, 0.35, 0.35, -0.1, 2.9, top_mat="trim_concrete")
        mesh.box("trim_concrete", c, w.eu, 0.43, 0.43, 2.9, 3.1, top_mat="trim_concrete")
    return 3.1


def west_end_find_ring(ctx, key):
    for cell in ctx.grid.values():
        for k, rings in cell:
            if k == key:
                return rings
    return None


def west_end_grandstand(mesh, ctx):
    """The right-field pavilion (READ: the only Braves grandstand standing; squared off on the west,
    filled in on the east in 1955, press box on top 1960, seats 2001) on its OSM outline: a raked
    concrete stand of stepped rows facing the field, a parapet round it, a plain back wall with
    pilasters and entrances, the press box with a glazed front, and blank panels on its roof facing
    I-90 both ways (READ; never lettered). Returns (raw ring, top of the stand, top of it all)."""
    rings = west_end_find_ring(ctx, WEST_END_GRANDSTAND)
    if not rings:
        return None
    det = mesh.detail
    raw = oriented(rings[0], True)
    ro = offset_ring(raw, WALL_OUT)
    n_ = len(ro)
    i_f = max(range(n_), key=lambda i: dist(ro[i], ro[(i + 1) % n_]))     # the field face: the longest side
    A, B = ro[i_f], ro[(i_f + 1) % n_]
    fw = LmbWall(A, B)                    # o > 0 is the field
    nx, ny = fw.n
    vof = lambda p: -((p[0] - A[0]) * nx + (p[1] - A[1]) * ny)     # depth behind the field face
    uof = lambda p: (p[0] - A[0]) * fw.eu[0] + (p[1] - A[1]) * fw.eu[1]
    D = max(vof(p) for p in ro)
    VR = D - 4.5                          # the rake; behind it a flat back promenade (ESTIMATE)
    NR = max(4, int(VR / 0.85))
    dv = VR / NR
    Y0, YT = WEST_END_STAND_FRONT, WEST_END_STAND_TOP
    rise = (YT - Y0) / NR
    height = lambda v: YT if v >= VR else Y0 + int(max(0.0, v) / dv) * rise

    def strip(lo, hi):
        poly = clip_halfplane(ro, nx, ny, lo - A[0] * nx - A[1] * ny)
        return clip_halfplane(poly, -nx, -ny, A[0] * nx + A[1] * ny - hi) if poly else []
    Nf = (nx, 0.0, -ny)
    for k in range(NR + 1):
        lo, hi = k * dv, (D + 1.0 if k == NR else (k + 1) * dv)
        poly = strip(lo, hi)
        if len(poly) < 3:
            continue
        y = height(lo + 1e-6)
        mesh.flat("trim_concrete", [oriented(poly, True)], y, True)
        on = [p for p in poly if abs(vof(p) - lo) < 1e-6]
        if len(on) >= 2:
            p0, p1 = min(on, key=uof), max(on, key=uof)
            yb = 0.0 if k == 0 else height(lo - 1e-6)
            lmb_quad(mesh, "hatch" if k else "stone", [(p0[0], yb, -p0[1]), (p1[0], yb, -p1[1]), (p1[0], y, -p1[1]), (p0[0], y, -p0[1])], Nf)
            if 0 < k < NR:
                # close up: a row of plain grey bench seats on the tread (2001 seats; colour not in the survey)
                sw = LmbWall(p0, p1, (-nx, -ny))
                if sw.L > 1.0:
                    sw.block(det, "trim_metal", 0.3, sw.L - 0.3, y, y + 0.42, 0.15, 0.5, "udlr")
                    lmb_quad(det, "trim_metal", [sw.P(0.3, y, 0.15), sw.P(sw.L - 0.3, y, 0.15), sw.P(sw.L - 0.3, y + 0.42, 0.15), sw.P(0.3, y + 0.42, 0.15)], Nf)
    # perimeter: the outer walls follow the rake in steps, with a 1 m parapet round the top
    for i in range(n_):
        if i == i_f:
            continue
        a, b = ro[i], ro[(i + 1) % n_]
        L = dist(a, b)
        if L < 0.2:
            continue
        va, vb = vof(a), vof(b)
        cuts = [0.0, 1.0]
        for k in range(1, NR + 1):
            lo = k * dv
            if (va - lo) * (vb - lo) < 0:
                cuts.append((lo - va) / (vb - va))
        cuts.sort()
        wl = LmbWall(a, b)
        back = min(va, vb) > VR - 1.0
        for t0, t1 in zip(cuts, cuts[1:]):
            if (t1 - t0) * L < 0.02:
                continue
            h = height(va + (vb - va) * (t0 + t1) / 2)
            u0, u1 = t0 * L, t1 * L
            wl.block(mesh, "stone", u0, u1, -0.1, h + 1.0, 0.0, 0.0, "f")
            wl.block(mesh, "stone", u0, u1, h, h + 1.0, -0.25, 0.0, "ulr")
            lmb_quad(mesh, "stone", [wl.P(u0, h, -0.25), wl.P(u1, h, -0.25), wl.P(u1, h + 1.0, -0.25), wl.P(u0, h + 1.0, -0.25)], (-wl.N[0], 0.0, -wl.N[2]))
        if back and L > 4.0:
            # the back wall: pilasters every ~5 m and dark entrance portals at the ground
            k = max(1, round(L / 5.0))
            for m in range(1, k):
                u = L * m / k
                wl.block(mesh, "stone", u - 0.3, u + 0.3, -0.1, YT + 1.0, 0.0, 0.22, "fulr")
            if L > 12.0:
                for m in range(max(1, int(L // 22))):
                    u = L * (m + 0.5) / max(1, int(L // 22))
                    wl.block(mesh, "glass_dark", u - 1.5, u + 1.5, 0.0, 2.8, 0.0, 0.03, "f")
                    wl.frame(det, "trim_concrete", u - 1.5, u + 1.5, 0.0, 2.8, 0.18, 0.12)
    # press box (1960): on the back of the stand, centred along the field face
    L_f = fw.L
    uc = L_f / 2
    vb = D
    for u in (uc - 15.0, uc, uc + 15.0):
        # depth of the outline along the line u: the furthest outline point near it
        cand = [vof(p) for p in ro if abs(uof(p) - u) < 12.0]
        if cand:
            vb = min(vb, max(cand))
    v0, v1 = max(VR - 8.0, vb - 10.0), vb - 2.0
    yb0, yb1 = YT - 1.5, YT + 4.4
    P2 = lambda u, v: (A[0] + fw.eu[0] * u - nx * v, A[1] + fw.eu[1] * u - ny * v)
    box = oriented([P2(uc - 15.0, v0), P2(uc + 15.0, v0), P2(uc + 15.0, v1), P2(uc - 15.0, v1)], True)
    pw = LmbWall(P2(uc - 15.0, v0), P2(uc + 15.0, v0), (nx, ny))     # its front, facing the field
    for i in range(4):
        a, b = box[i], box[(i + 1) % 4]
        nn = right_normal(a, b)
        if nn[0] * nx + nn[1] * ny > 0.9:
            continue
        mesh.wall("trim_concrete", a, b, yb0, yb1)
    pw.block(mesh, "trim_concrete", 0.0, 30.0, yb0, YT + 1.2, 0.0, 0.0, "f")
    pw.block(mesh, "glass_dark", 0.0, 30.0, YT + 1.2, YT + 3.6, -0.15, -0.15, "f")
    pw.block(mesh, "trim_concrete", 0.0, 30.0, YT + 1.2, YT + 1.2, -0.15, 0.0, "u")
    pw.block(mesh, "trim_concrete", 0.0, 30.0, YT + 3.6, YT + 3.6, -0.15, 0.0, "d")
    pw.block(mesh, "trim_concrete", 0.0, 30.0, YT + 3.6, yb1, 0.0, 0.0, "f")
    for u in [1.5 * m for m in range(1, 20)]:
        pw.bar(det, "trim_metal", u - 0.04, u + 0.04, YT + 1.2, YT + 3.6, 0.05, o0=-0.15)
    cbox = P2(uc, (v0 + v1) / 2)
    mesh.box("trim_concrete", cbox, fw.eu, 15.4, (v1 - v0) / 2 + 0.4, yb1, yb1 + 0.3, top_mat="roof_gravel", bottom=True)
    top = yb1 + 0.3
    # blank panels on its roof, facing the Pike both ways (READ; no lettering)
    pe = (WEST_END_PIKE[1], -WEST_END_PIKE[0])
    mesh.box("west_panel", cbox, pe, 6.0, 0.15, top + 1.0, top + 3.4, top_mat="trim_metal", bottom=True)
    for s in (-4.5, 0.0, 4.5):
        mesh.box("trim_metal", (cbox[0] + pe[0] * s, cbox[1] + pe[1] * s), pe, 0.08, 0.08, top, top + 1.0)
    return raw, YT + 1.0, top + 3.4


def landmark_west_end_braves(mesh, b, ctx, rng, vols):
    """The Braves Field ticket and administration building (1915, Spanish Colonial), BU Police HQ
    since 1978, on Harry Agganis Way (READ): two storeys of stucco under a low hipped clay-tile roof
    (ESTIMATE heights), the ticket storey an arcade of round arches walled in (READ) with one opened
    as the entrance (ESTIMATE), offices above with timber casements. Plus the rest of the ballpark
    that survives round Nickerson Field (see west_end_nickerson)."""
    v = vols[0]
    v.use = "office"
    centre, eu, ev, hu, hv = obb(v.rings[0])
    raw = oriented([(centre[0] + a * hu * eu[0] + c * hv * ev[0], centre[1] + a * hu * eu[1] + c * hv * ev[1])
                    for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))], True)
    ring_o = offset_ring(raw, WALL_OUT)
    ctx.record(raw, 0.0, WEST_END_EAVE)
    # a police HQ: some rooms lit all night, the rest office hours into the evening (ESTIMATE)
    spans = [(17.2, 35.9), (17.4, 23.5), (17.0, 19.5), (None, None), (17.6, 22.0), (16.9, 35.9)]
    door_side = max(range(4), key=lambda i: right_normal(ring_o[i], ring_o[(i + 1) % 4])[0])   # Harry Agganis Way
    for i in range(4):
        w = LmbWall(ring_o[i], ring_o[(i + 1) % 4])
        west_end_ticket_side(mesh, ctx, w, rng, i == door_side, spans)
    top, _ = west_end_hip_roof(mesh, centre, eu, ev, hu + WALL_OUT + 0.65, hv + WALL_OUT + 0.65, WEST_END_EAVE)
    mesh.flat("sand_trim", [oriented([(centre[0] + a * (hu + WALL_OUT + 0.65) * eu[0] + c * (hv + WALL_OUT + 0.65) * ev[0],
                                       centre[1] + a * (hu + WALL_OUT + 0.65) * eu[1] + c * (hv + WALL_OUT + 0.65) * ev[1])
                                      for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))], True), oriented(ring_o, False)], WEST_END_EAVE, False)
    # rafter tails under the eaves (detail)
    for i in range(4):
        w = LmbWall(ring_o[i], ring_o[(i + 1) % 4])
        k = int(w.L / 0.9)
        for m in range(k + 1):
            u = w.L * m / max(1, k)
            w.block(mesh.detail, "door", u - 0.06, u + 0.06, WEST_END_EAVE - 0.18, WEST_END_EAVE, 0.0, 0.6, "fdlr")
    return max(top, west_end_nickerson(mesh, ctx))


def west_end_nickerson(mesh, ctx):
    """Nickerson Field's enclosure (READ: the original 1915 Braves Field outer wall round the field,
    except a 2008 wrought-iron section along Harry Agganis Way), the right-field pavilion and the
    blank billboard along I-90. All ESTIMATE in plan (see WEST_END_WALL)."""
    fr = ctx.frame
    loc = lambda ll: fr.to_local(*ll)
    inside = loc(WEST_END_FIELD)
    top = west_end_wall_run(mesh, [loc(p) for p in WEST_END_WALL], inside, WEST_END_WALL_H)
    a, b = (loc(p) for p in WEST_END_FENCE)
    top = max(top, west_end_fence(mesh, a, b, inside))
    gs = west_end_grandstand(mesh, ctx)
    if gs:
        raw, stand_top, t = gs
        ctx.record(raw, 0.0, stand_top)
        top = max(top, t)
    # the billboard behind the field along I-90 (READ): a blank double-faced panel on a steel column
    c = loc(WEST_END_BILLBOARD)
    pe = (WEST_END_PIKE[1], -WEST_END_PIKE[0])
    mesh.box("trim_metal", c, pe, 0.35, 0.35, -0.1, 9.0, top_mat="trim_metal")
    mesh.box("trim_metal", c, pe, 7.6, 0.7, 8.6, 9.0, top_mat="trim_metal", bottom=True)
    mesh.box("west_panel", c, pe, 7.3, 0.2, 9.0, 13.3, top_mat="trim_metal", bottom=True)
    return max(top, 13.3)


def landmark_west_end_1065(mesh, b, ctx, rng, vols):
    """1065 Comm Ave: a 1929 auto showroom (Commonwealth Chevrolet; Harold Field Kellogg), a grocery
    today (READ). One tall showroom storey of display glass between cream piers on the Comm Ave
    front (8b Type A), buff brick elsewhere, a parapet with a cream coping, and the Art Deco centre
    (READ) as a raised cream pavilion over the entrance: stepped top, fluted pilasters, a stepped
    relief over the glazed entrance (the ornament is the generic Art Deco grammar, ESTIMATE; which
    part of the front is the centre is ESTIMATE: the middle of the forward, eastern block). No name
    or brand anywhere."""
    det = mesh.detail
    v = vols[0]
    v.use, v.blk_off = "retail", True
    YE, YP = 6.6, 7.8          # ESTIMATE: one double-height showroom storey (8b: storeys 3.4-6.2 m) and its parapet
    raw = v.rings[0]
    n_ = len(raw)
    norms = [right_normal(raw[i], raw[(i + 1) % n_]) for i in range(n_)]
    # the east side is drawn on the OSM line: the Alcorn St sidewalk runs half a metre from it
    east = [nn[0] > 0.8 for nn in norms]
    ring_o = offset_ring_var(raw, [0.0 if e else WALL_OUT for e in east])
    ctx.record(offset_ring_var(raw, [-WALL_OUT if e else 0.0 for e in east]), 0.0, YP)
    mat = "facade_" + str(h32(v.key) % len(FACADE_TINTS))
    vb, vt = band_v(B_ORD_SHOW)
    fronts = []
    for i in range(n_):
        a, b2 = ring_o[i], ring_o[(i + 1) % n_]
        L = dist(a, b2)
        if L < 0.05:
            continue
        nn = norms[i]
        if nn[1] < -0.8 and L > 6.0:
            nb = max(1, round(L / 8.0))
            mesh.wall(mat, a, b2, -0.2, YE, (0.0, float(nb), vb, vt))
            light_windows(ctx, v, B_ORD_SHOW, a, b2, -0.2, YE, nb, nn, floor=0)
            fronts.append((a, b2, nn, L, nb))
        else:
            mesh.wall("wall_buff", a, b2, -0.2, YE)
        w = LmbWall(a, b2, nn)
        mesh.wall("wall_buff", a, b2, YE, YP)
        lmb_quad(mesh, "wall_buff", [w.P(0, YE, -0.3), w.P(L, YE, -0.3), w.P(L, YP, -0.3), w.P(0, YP, -0.3)], (-nn[0], 0.0, nn[1]))
        w.block(mesh, "ord_cream", 0.0, L, YP, YP + 0.14, -0.36, 0.08, "fud")
        if nn[1] < -0.8:
            # close up: the cream base course and sill band of the display windows
            w.block(det, "ord_cream", 0.0, L, -0.2, 0.35, 0.0, 0.08, "fu")
            w.block(det, "ord_cream", 0.0, L, YE - 0.12, YE + 0.05, 0.0, 0.1, "fud")
    mesh.flat("roof_gravel", [ring_o], YE, True)
    # rooftop plant (a grocery's condensers), at interior points
    centre, eu, ev, hu, hv = obb(raw)
    for (su, sv, sx, sy, h) in ((0.3, 0.2, 2.2, 1.4, 1.6), (-0.25, 0.35, 1.6, 1.2, 1.3), (0.05, -0.3, 3.0, 1.0, 1.1)):
        c = (centre[0] + eu[0] * su * hu + ev[0] * sv * hv, centre[1] + eu[1] * su * hu + ev[1] * sv * hv)
        mesh.box("mech", c, eu, sx, sy, YE, YE + h, top_mat="mech")
    top = YP + 0.14
    if not fronts:
        return top
    # the Art Deco centre, on the forward (southernmost) front block
    a, b2, nn, L, nb = min(fronts, key=lambda f: (f[0][1] + f[1][1]))
    w = LmbWall(a, b2, nn)
    uc, HW = L / 2, 5.0
    Y1, Y2, Y3 = 9.0, 9.9, 10.8
    O = 0.5
    N, E = w.N, w.E
    dw, dh = 2.2, 5.4          # the entrance opening, half width and height
    for (u0, u1, y0, y1) in ((uc - HW, uc - dw, -0.2, Y1), (uc + dw, uc + HW, -0.2, Y1), (uc - dw, uc + dw, dh, Y1)):
        lmb_quad(mesh, "ord_cream", [w.P(u0, y0, O), w.P(u1, y0, O), w.P(u1, y1, O), w.P(u0, y1, O)], N)
    w.block(mesh, "ord_cream", uc - HW, uc + HW, -0.2, Y1, -1.0, O, "ulr")
    w.block(mesh, "ord_cream", uc - 3.2, uc + 3.2, Y1, Y2, -0.8, O - 0.15, "fulr")
    w.block(mesh, "ord_cream", uc - 1.4, uc + 1.4, Y2, Y3, -0.5, O - 0.3, "fulr")
    # the entrance: reveals, recessed glass with steel bars, lit after dark while the store is open
    lmb_quad(mesh, "ord_cream", [w.P(uc - dw, dh, 0.15), w.P(uc + dw, dh, 0.15), w.P(uc + dw, dh, O), w.P(uc - dw, dh, O)], (0.0, -1.0, 0.0))
    lmb_quad(mesh, "ord_cream", [w.P(uc - dw, -0.2, 0.15), w.P(uc - dw, dh, 0.15), w.P(uc - dw, dh, O), w.P(uc - dw, -0.2, O)], E)
    lmb_quad(mesh, "ord_cream", [w.P(uc + dw, -0.2, 0.15), w.P(uc + dw, dh, 0.15), w.P(uc + dw, dh, O), w.P(uc + dw, -0.2, O)], (-E[0], 0.0, -E[2]))
    lmb_quad(mesh, "glass_dark", [w.P(uc - dw, 0.0, 0.15), w.P(uc + dw, 0.0, 0.15), w.P(uc + dw, dh, 0.15), w.P(uc - dw, dh, 0.15)], N)
    _lit_quad(ctx, a, b2, nn, 0.18, (uc - dw + 0.1) / L, (uc + dw - 0.1) / L, 0.1, dh - 0.1, "lit_soft", [(16.8, 23.1)])
    for f in (-1.0, -0.33, 0.33, 1.0):
        u = uc + f * (dw - 0.05)
        w.bar(det, "cas_metal", u - 0.05, u + 0.05, 0.0, dh, 0.06, o0=0.15)
    for y in (0.15, 2.6, 3.4):
        w.bar(det, "cas_metal", uc - dw, uc + dw, y - 0.05, y + 0.05, 0.06, o0=0.15)
    # fluted pilasters rising through the stepped top
    for f in (-4.35, -2.75, 2.75, 4.35):
        u = uc + f
        w.block(mesh, "ord_cream", u - 0.35, u + 0.35, -0.2, Y1 + 0.5, O, O + 0.25, "fulr")
        for df in (-0.2, 0.0, 0.2):
            w.block(det, "row_trim_s", u + df - 0.045, u + df + 0.045, 0.5, Y1 - 0.2, O + 0.25, O + 0.27, "flr")
        w.block(det, "ord_cream", u - 0.42, u + 0.42, -0.2, 0.5, O, O + 0.32, "fulr")
    # a stepped relief over the entrance, and three incised lines on the outer bays
    for j, (hw2, y0, y1) in enumerate(((1.9, 6.0, 6.5), (1.4, 6.5, 7.1), (0.9, 7.1, 7.8), (0.4, 7.8, 8.5))):
        w.block(det, "trim_stone", uc - hw2, uc + hw2, y0, y1, O, O + 0.06 + 0.03 * j, "fudlr")
    for su in (-1, 1):
        for y in (6.3, 6.7, 7.1):
            u0, u1 = sorted((uc + su * 3.15, uc + su * 3.95))
            w.block(det, "row_trim_s", u0, u1, y, y + 0.08, O, O + 0.02, "fud")
    return max(top, Y3)


def landmark_west_end_packard(mesh, b, ctx, rng, vols):
    """The Packard Building, 1079-1089 Comm Ave at Packard's Corner (Albert Kahn; READ): condos over
    small shopfronts, the old showroom with its fluted columns and barrel-vaulted skylight (READ).
    Five storeys on the OSM levels; auto-row red-brown brick with steel industrial windows and cream
    trim (8b Type A palette; which colour this building is: NOT RESOLVED, so the type's default).
    The fluted columns stand as cream piers between the shopfronts on the street faces; the
    skylight closes the courtyard over the showroom storey (where it sits is ESTIMATE)."""
    det = mesh.detail
    for v in vols:
        v.style = "brick"
        v.bands = (B_ORD_UPPER, B_SHOP, 4.4)
        v.levels = max(2, v.levels)
        v.ground, v.door, v.bays, v.canopy = True, False, False, False
    v = vols[0]
    top = build_volume(mesh, v, ctx, {b.ref}, rng)
    storeys = lmb_volume_storeys(v, ctx, {b.ref})
    lmb_windows(det, storeys, "cas_metal", sill_mat="ord_cream", full=2, upper="frame")
    ys = storey_lines(v, -0.2, v.top + roof_up(v.top))
    y1 = ys[1]
    door_done = False
    for (wl, s0, s1, band, nb, k) in storeys:
        if k != 0 or (wl.n[1] > -0.6 and wl.n[0] > -0.6):   # the shop storey of the south and west faces
            continue
        outer = any(dist(wl.a, p) < 0.5 for p in offset_ring(v.rings[0], wall_out(v.top)))
        if not outer:
            continue
        # cream belt course over the shop storey
        wl.block(mesh, "ord_cream", 0.0, wl.L, y1 - 0.05, y1 + 0.3, 0.0, 0.32, "fud")
        tile = wl.L / nb
        door_bay = nb // 2 if (wl.n[1] < -0.6 and not door_done) else -1
        for i in range(nb + 1):
            u = min(max(tile * i, 0.4), wl.L - 0.4)
            # fluted pier (main) with its flutes, base and capital (detail)
            wl.block(mesh, "ord_cream", u - 0.35, u + 0.35, -0.2, y1 - 0.05, 0.0, 0.28, "fulr")
            for df in (-0.18, 0.0, 0.18):
                wl.block(det, "row_trim_s", u + df - 0.04, u + df + 0.04, 0.55, y1 - 0.45, 0.28, 0.3, "flr")
            wl.block(det, "ord_cream", u - 0.42, u + 0.42, -0.2, 0.45, 0.0, 0.34, "fulr")
            wl.block(mesh, "ord_cream", u - 0.45, u + 0.45, y1 - 0.4, y1 - 0.05, 0.0, 0.36, "fudlr")
        # the small shops lit in the evening behind their display glass (rows 12-58 of the B_SHOP band)
        ga, gb = s1 - (s1 - s0) * 58 / 64, s1 - (s1 - s0) * 12 / 64
        for i in range(nb):
            if i != door_bay:
                _lit_quad(ctx, wl.a, wl.xy(wl.L), wl.n, 0.12, (tile * i + 0.4) / wl.L, (tile * (i + 1) - 0.4) / wl.L, ga, gb,
                          "lit_soft", [(16.8 + rng.random() * 0.6, 21.3 + rng.random() * 1.6)])
        if door_bay >= 0:
            # the condo entrance: a glazed door pair in the middle bay of the Comm Ave front
            uc = tile * (door_bay + 0.5)
            wl.block(mesh, "glass_dark", uc - 0.95, uc + 0.95, 0.0, 2.7, 0.0, 0.08, "fulr")
            wl.frame(det, "cas_metal", uc - 0.95, uc + 0.95, 0.0, 2.7, 0.08, 0.1, o0=0.0)
            wl.bar(det, "cas_metal", uc - 0.04, uc + 0.04, 0.0, 2.7, 0.06, o0=0.08)
            wl.block(mesh, "ord_cream", uc - 1.5, uc + 1.5, 2.9, 3.15, 0.0, 0.5, "fudlr")
            door_done = True
    # the barrel-vaulted skylight over the showroom, in the courtyard (ESTIMATE: segmental, 3 m rise)
    for hole in v.rings[1:]:
        centre, eu, ev, hu, hv = obb(hole)
        hu, hv = hu - WALL_OUT - 0.05, hv - WALL_OUT - 0.05
        if hu < 2 or hv < 2:
            continue
        R = min(3.0, hv)
        rr = (hv * hv + R * R) / (2 * R)
        ph = math.asin(min(1.0, hv / rr))
        K = 10
        arc = [(rr * math.sin(-ph + 2 * ph * j / K), y1 + rr * math.cos(-ph + 2 * ph * j / K) - (rr - R)) for j in range(K + 1)]
        P3 = lambda su, sv, yy: (centre[0] + su * eu[0] + sv * ev[0], yy, -(centre[1] + su * eu[1] + sv * ev[1]))
        for j in range(K):
            (va, ya), (vb2, yb2) = arc[j], arc[j + 1]
            vm = (va + vb2) / 2
            want = (ev[0] * vm, 1.0, -ev[1] * vm)
            lmb_quad(mesh, "glass_dark", [P3(-hu, va, ya), P3(hu, va, ya), P3(hu, vb2, yb2), P3(-hu, vb2, yb2)], want)
        for s in (-1, 1):
            lmb_quad(mesh, "glass_dark", [P3(s * hu, va, ya) for (va, ya) in arc], (eu[0] * s, 0.0, -eu[1] * s))
        # the curb round it, between the vault and the courtyard walls
        vault = oriented([(centre[0] + a * hu * eu[0] + c * hv * ev[0], centre[1] + a * hu * eu[1] + c * hv * ev[1])
                          for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))], False)
        mesh.flat("roof_gravel", [oriented(hole, True), vault], y1 - 0.02, True)
        # steel ribs across the vault every ~2.4 m, and the ridge and purlins (detail)
        nr = max(2, round(2 * hu / 2.4))
        for m in range(nr + 1):
            su = -hu + 2 * hu * m / nr
            for j in range(K):
                (va, ya), (vb2, yb2) = arc[j], arc[j + 1]
                lmb_quad(det, "cas_metal", [P3(su - 0.05, va, ya + 0.01), P3(su + 0.05, va, ya + 0.01), P3(su + 0.05, vb2, yb2 + 0.01), P3(su - 0.05, vb2, yb2 + 0.01)],
                         (ev[0] * (va + vb2), 1.0, -ev[1] * (va + vb2)))
        for (va, ya) in arc[1:-1:2]:
            lmb_quad(det, "cas_metal", [P3(-hu, va - 0.04, ya + 0.015), P3(hu, va - 0.04, ya + 0.015), P3(hu, va + 0.04, ya + 0.015), P3(-hu, va + 0.04, ya + 0.015)],
                     (ev[0] * va, 1.0, -ev[1] * va))
    return top


# ------------------------------------------------------------------------------------------------

# Named buildings from Wheelock west (named-west): BU Wheelock [100], Physics / Biology Research
# [109], Stone Science [143], EPIC [171], the Peter Fuller Building [174], CGS [183] and SHA [195]
# (refs/survey/b5 8a and 8b "Named buildings", b5 10; checklist rows in brackets). Walls, lit
# windows and roofs come from the shared builders (build_volume, build_ordinary for the auto-row
# ones, the limestone range's cas_* pieces for Stone Science); these functions set them up and add
# what the survey names, close-up pieces on the detail tier. Where the survey has nothing (most of
# Wheelock, the entrances), the generic treatment of the type is used and the size is an ESTIMATE.
# ------------------------------------------------------------------------------------------------

NAMED_WEST_LEAF = 0.18   # m: door leaves and transoms stand this far proud, in front of the lit quads (0.12)


NAMED_WEST_SPLIT = 4.0  # m: ground-storey volume recorded for a one-box landmark (see named_west_occluder)


def named_west_occluder(ctx):
    """A landmark that is one plain box up to its height gets no `volumes` in the manifest, and
    then src/occlusion.js leaves it out (landmarks occlude only through their recorded volumes).
    Record the ground storey once more as a volume of its own inside the whole box, so the box is
    written out and still hides what is behind it, as it did as an ordinary building (one whole
    wall per side: stacked halves would leave an uncovered row in the occlusion buffer)."""
    if len(ctx.massing) == 1 and ctx.massing[0][1] < 0.5 and ctx.massing[0][2] > NAMED_WEST_SPLIT + 3.5:
        ctx.massing.append((ctx.massing[0][0], 0.0, NAMED_WEST_SPLIT))


def named_west_exclude(b):
    return {b.ref} | {f"{p['type']}/{p['id']}" for p in b.parts}


def named_west_walls(v):
    """After build_volume / build_ordinary (they set v.edges): the offset rings and every wall as
    they drew them (a, b on the wall face, outward normal n, unit direction eu, party flag)."""
    rings_o = [offset_ring_var(r, [-SHARED_INSET if f[2] else wall_out(v.top) for f in fl])
               for r, fl in zip(v.rings, v.edges)]
    info = []
    for ri, (raw, out) in enumerate(zip(v.rings, rings_o)):
        n = len(raw)
        for i in range(n):
            a, b = out[i], out[(i + 1) % n]
            L = dist(a, b)
            if L < 0.05:
                continue
            ra, rb = raw[i], raw[(i + 1) % n]
            party, nh, _ = v.edges[ri][i]
            info.append({"a": a, "b": b, "ra": ra, "rb": rb, "L": L, "n": right_normal(ra, rb),
                         "eu": ((b[0] - a[0]) / L, (b[1] - a[1]) / L), "mid": ((ra[0] + rb[0]) / 2, (ra[1] + rb[1]) / 2),
                         "party": party, "nh": nh, "outer": ri == 0})
    return rings_o, info


def named_west_facing(info, want, min_len=4.0, cos=0.7):
    """Open outer walls whose normal is within ~45 degrees of `want` (2D, x east, y north), longest first."""
    out = [e for e in info if e["outer"] and not e["party"] and e["L"] >= min_len
           and e["n"][0] * want[0] + e["n"][1] * want[1] > cos]
    return sorted(out, key=lambda e: -e["L"])


def named_west_door(mesh, w, uc, hw, y0, yh, yt, surround, leaf, jw=0.3, d=0.3, head=0.42, glass="glass_dark"):
    """An entrance on LmbWall w centred at uc: jambs and a head block in `surround` (main mesh, d
    proud), and on the detail tier a glazed pair of leaves (floor y0 to yh) and a transom light (to
    yt) NAMED_WEST_LEAF proud, so they hide the painted window and its lit quad behind them."""
    dm = mesh.detail
    w.block(mesh, surround, uc - hw - jw, uc - hw, y0 - 0.2, yt, 0.0, d, "flr")
    w.block(mesh, surround, uc + hw, uc + hw + jw, y0 - 0.2, yt, 0.0, d, "flr")
    w.block(mesh, surround, uc - hw - jw - 0.08, uc + hw + jw + 0.08, yt, yt + head, 0.0, d + 0.05, "fudlr")
    lf = NAMED_WEST_LEAF
    w.block(dm, leaf, uc - hw, uc + hw, y0, yt, 0.0, lf, "f")                      # leaves, stiles and transom bar
    for s0 in (-1, 1):                                                              # a glass panel in each leaf
        u0, u1 = (uc - hw + 0.1, uc - 0.07) if s0 < 0 else (uc + 0.07, uc + hw - 0.1)
        w.block(dm, glass, u0, u1, y0 + 0.9, yh - 0.12, lf, lf + 0.01, "f")
    w.block(dm, glass, uc - hw + 0.08, uc + hw - 0.08, yh + 0.08, yt - 0.08, lf, lf + 0.01, "f")
    w.block(dm, leaf, uc - 0.025, uc + 0.025, y0, yh, lf, lf + 0.03, "flr")          # meeting stile
    w.block(dm, leaf, uc - hw, uc + hw, yh, yh + 0.08, lf, lf + 0.03, "fud")         # transom bar


def named_west_auto(b, v, style=None, n_up=None, parapet=None):
    """Type a volume as the auto row (8b Type A / D) the way ordinary_configure would: a landmark is
    never typed there, so the setup is repeated here, then the survey's numbers for this building."""
    if v.base > 0.5 or not v.ground or v.roof not in ("flat", "mansard"):
        return False
    v.otype, v.ord = "auto", {}
    ORD_SEEN[b.ref] = "auto"
    v.front_street = ORD_FRONT_STREET.get(b.ref)
    v.mech = False
    ord_conf_auto(b, v, random.Random(h32(b.ref + "|ord")), ring_centroid(b.rings_ll[0][0]))
    if style:
        v.style = style
        v.ord["upper"] = {"limestone": B_LIME_STRIP, "buff": B_ORD_UPPER_BUFF, "brick": B_ORD_UPPER}[style]
    if n_up:
        v.ord["n_up"] = n_up
    if parapet is not None:
        v.parapet = parapet
    return True


def named_west_auto_front(v, ctx, info):
    """(street fronts, storey lines, front bands, bays, eave) of an auto-row volume, as build_ordinary
    computed them."""
    y_eave = v.top + ROOF_UP + 0.9 - v.parapet
    ys, fbands, _, bays = ord_storeys(v, y_eave)
    tags = {**v.tags, "addr:street": v.front_street} if getattr(v, "front_street", None) else v.tags
    return street_edges(v, info, ctx, tags), ys, fbands, bays, y_eave


def named_west_box_tex(mesh, mat, band, a, b, nrm, t, hw, d, ys, u=(0.01, 0.1)):
    """A pier standing d proud at t along a -> b, faced storey by storey with a window-free slice
    of `band` (so the brick matches the wall behind it)."""
    L = dist(a, b)
    eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    c = blk_at(a, b, t, nrm)
    p0 = (c[0] - eu[0] * hw, c[1] - eu[1] * hw)
    q0 = (c[0] + eu[0] * hw, c[1] + eu[1] * hw)
    p1 = (p0[0] + nrm[0] * d, p0[1] + nrm[1] * d)
    q1 = (q0[0] + nrm[0] * d, q0[1] + nrm[1] * d)
    vb, vt = band_v(band)
    for y0, y1 in zip(ys, ys[1:]):
        mesh.wall(mat, p1, q1, y0, y1, (u[0], u[1], vb, vt))
        mesh.wall(mat, p0, p1, y0, y1, (u[0], u[0] + (u[1] - u[0]) * 0.3, vb, vt))
        mesh.wall(mat, q1, q0, y0, y1, (u[0], u[0] + (u[1] - u[0]) * 0.3, vb, vt))


# ---- [100] BU Wheelock, 605 Comm Ave / Two Silber Way ----
# 8a: "build as Type C with an institutional ground floor"; date, architect, storeys and materials
# NOT RESOLVED. Type C = Type A less a storey: basement + 4 under OSM's 15.8 m, red brick with pale
# stone trim, flat roof behind a projecting cornice, painted sashes white or light (8a Type A).
NAMED_WHK_BAY = 2.7        # m, ESTIMATE: windows per bay NOT RESOLVED for Type C (8a)


def landmark_named_wheelock(mesh, b, ctx, rng, vols):
    top = 0.0
    ex = named_west_exclude(b)
    for v in vols:
        v.style, v.tint, v.top_band, v.fins, v.facing_bands = "brick", None, None, None, None
        v.bands = (B_BRICK, B_BRICK_GROUND, NAMED_WHK_BAY)
        v.levels = 5                                     # basement + 4
        v.door = v.mech = v.chimneys = v.bays = v.stoop = v.canopy = False
        v.cornice, v.parapet, v.lip, v.cornice_h, v.trim_mat = True, 0.9, 0.55, 0.7, "named_whk_stone"
        top = max(top, build_volume(mesh, v, ctx, ex, rng))
        if v.base > 0.5:
            continue
        _, info = named_west_walls(v)
        y_eave = v.top + roof_up(v.top)
        ys = storey_lines(v, -0.2, y_eave)
        rim = y_eave + v.parapet
        # street faces: Comm Ave (south), Silber Way (east) and the west flank; the rear stays plain
        open_ = [e for e in info if e["outer"] and not e["party"] and e["L"] >= 3.0 and e["n"][1] < 0.6]
        for e in open_:
            a, bb, nrm = e["a"], e["b"], e["n"]
            blk_slab(mesh, "named_whk_stone", a, bb, nrm, ys[1] - 0.1, ys[1] + 0.22, 0.12, bottom=True)   # belt course
            blk_slab(mesh.detail, "blk_granite", a, bb, nrm, -0.2, 0.55, 0.06, ends=False)                   # water table
            # modillions under the projecting cornice
            k = int(e["L"] / 0.9)
            for m in range(1, k):
                blk_post(mesh.detail, "named_whk_stone", a, bb, m / k, nrm, 0.07, rim - v.cornice_h - 0.26,
                         rim - v.cornice_h, v.lip * 0.85)
        sts = [s for s in lmb_volume_storeys(v, ctx, ex) if s[0].n[1] < 0.6]
        lmb_windows(mesh.detail, sts, "named_whk_sash", sill_mat="named_whk_stone", full=2, upper="sill", d=0.14)
        # the institutional entrance: centred on the Comm Ave front, in its middle bay, up two steps
        fr = named_west_facing(info, (0.0, -1.0), 8.0, 0.85)
        if fr:
            e = fr[0]
            nb = max(1, round(e["L"] / NAMED_WHK_BAY))
            t = (nb // 2 + 0.5) / nb
            w = LmbWall(e["a"], e["b"], e["n"])
            blk_steps(mesh, e["a"], e["b"], e["n"], t, 1.35, 2, rise=0.15, tread=0.33)
            yt = min(ys[1] - 0.55, 3.15)
            named_west_door(mesh, w, t * e["L"], 0.9, 0.3, yt - 0.6, yt, "named_whk_stone", "blk_leaf", jw=0.32)
            for s in (-1, 1):       # a lamp each side of the door (detail)
                uu = t * e["L"] + s * 1.55
                w.block(mesh.detail, "blk_iron", uu - 0.09, uu + 0.09, 2.2, 2.7, 0.0, 0.2, "fudlr")
    named_west_occluder(ctx)
    return top


# ---- [109] Physics and Biology Research, 3 and 5 Cummington Mall ----
# 8a correction 9: set back on Cummington Mall, not a Comm Ave frontage (OSM merged two footprints);
# seen over and between the Morse dome and the CILSE fins. ESTIMATE basement + 5 tall floors, a
# plain brick-and-glass lab block, punched grid, rooftop screen #9A5440 (unsourced).
NAMED_PBR_SCREEN = (0.55, 0.5, 3.0)   # ESTIMATE: screen half-extents as a share of the roof, and its height (m)


def landmark_named_physbio(mesh, b, ctx, rng, vols):
    top = 0.0
    ex = named_west_exclude(b)
    for v in vols:
        v.style, v.tint, v.top_band, v.fins, v.facing_bands = "brick", None, None, None, None
        v.bands = (B_PHOTONICS, B_LOBBY, 3.0)     # punched grid over a glazed ground floor
        v.levels = 5
        v.door = v.mech = v.chimneys = v.bays = v.canopy = False
        v.cornice, v.parapet, v.trim_mat = False, 1.0, "lmb_precast"
        t = build_volume(mesh, v, ctx, ex, rng)
        top = max(top, t)
        if v.base > 0.5:
            continue
        _, info = named_west_walls(v)
        y_eave = v.top + roof_up(v.top)
        for e in info:
            if e["outer"] and not e["party"]:
                blk_slab(mesh, "lmb_precast", e["a"], e["b"], e["n"], y_eave + v.parapet - 0.16, y_eave + v.parapet + 0.02, 0.07,
                         ends=False, bottom=True)                                     # coping
        # the rooftop screen, centred on the roof
        c, eu, ev, hu, hv = obb(v.rings[0])
        su, sv, sh = NAMED_PBR_SCREEN
        mesh.box("named_pbr_screen", c, eu, hu * su, hv * sv, y_eave, y_eave + sh, top_mat="roof_dark")
        ctx.record([(c[0] + eu[0] * x * hu * su + ev[0] * y * hv * sv, c[1] + eu[1] * x * hu * su + ev[1] * y * hv * sv)
                    for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], y_eave, y_eave + sh)
        top = max(top, y_eave + sh)
        for (ax, half, other) in ((eu, hu * su, hv * sv), (ev, hv * sv, hu * su)):     # its vertical slats (detail)
            k = int(2 * half / 1.4)
            for sg in (-1, 1):
                nrm = (ax[1] * -sg, -ax[0] * -sg) if ax is eu else (ax[1] * sg, -ax[0] * sg)
                base = (c[0] + nrm[0] * other, c[1] + nrm[1] * other)
                p = (base[0] - ax[0] * half, base[1] - ax[1] * half)
                q = (base[0] + ax[0] * half, base[1] + ax[1] * half)
                for m in range(1, k):
                    blk_post(mesh.detail, "chimney_brick", p, q, m / k, nrm, 0.05, y_eave + 0.1, y_eave + sh - 0.1, 0.06)
        # the two entrances on Cummington Mall (3 and 5; positions ESTIMATE) in the glazed ground floor
        fr = named_west_facing(info, (0.0, -1.0), 20.0, 0.85)
        sts = lmb_volume_storeys(v, ctx, ex)
        keep = []
        if fr:
            e = fr[0]
            w = LmbWall(e["a"], e["b"], e["n"])
            ys = storey_lines(v, -0.2, y_eave)
            for t in (1 / 3, 2 / 3):
                named_west_door(mesh, w, t * e["L"], 0.9, -0.05, 2.45, min(3.1, ys[1] - 0.3), "lmb_frame_dark",
                                "lmb_frame_dark", jw=0.14, d=0.22, head=0.2)
                keep.append((*w.xy(t * e["L"]), 1.2))
        lit = [s for s in sts if s[0].n[1] < 0.6]                     # the Mall and the west flank
        lmb_curtain(mesh.detail, lit, "lmb_frame_dark", full=1, d=0.09, mw=0.04, upper=False, keep_clear=keep)
        lmb_windows(mesh.detail, lit, "lmb_frame_dark", sill_mat="lmb_precast", full=1, upper="sill")
    named_west_occluder(ctx)
    return top


# ---- [143] Stone Science, 675 Comm Ave ----
# 8b: the lowest bay of the one limestone range (675-755), 19.4 m, ~5 m under Hayden; Indiana
# limestone ashlar, metal casements #4A5048, reveals #A8A090; slender pointed-arch bays (the Avignon
# motif). Built with the range's own pieces (cas_edges, cas_walls, cas_roof, cas_plinth,
# cas_course) so it reads as part of it: stacked casement strips between projecting piers, each
# bay closed at the top by a pointed arch, a plain parapet. Entrance not described: one plain
# door in the middle bay (generic). The flanks against Hayden and CDS are hidden as shared walls.
NAMED_STO_PITCH = 3.0      # m between pier centres (ESTIMATE: no bay count in the survey)
NAMED_STO_PIER = (1.3, 0.35)   # pier width and depth (m), ESTIMATE


def named_west_sto_arches(mesh, e, nb, pw, pd, spring, apex, ytop):
    """Spandrels closing the top of each recessed bay into a pointed arch (main mesh, in the
    piers' front plane) and the arch soffits back to the wall (detail)."""
    w = LmbWall(e["a"], e["b"], e["n"])
    bw = e["L"] / nb
    hr = bw / 2 - pw / 2
    if hr < 0.3:
        return
    arc = cas_arch_pts(hr, spring, spring, apex, n=5)[2:]
    for m in range(nb):
        uc = (m + 0.5) * bw
        for (s0, y0), (s1, y1) in zip(arc, arc[1:]):
            lmb_quad(mesh, "cas_lime", [w.P(uc + s0, y0, pd), w.P(uc + s1, y1, pd), w.P(uc + s1, ytop, pd), w.P(uc + s0, ytop, pd)], w.N)
            ds, dy = s1 - s0, y1 - y0
            want = (w.E[0] * -dy, ds, w.E[2] * -dy)
            lmb_quad(mesh.detail, "named_sto_reveal", [w.P(uc + s0, y0, 0.0), w.P(uc + s1, y1, 0.0), w.P(uc + s1, y1, pd),
                                                       w.P(uc + s0, y0, pd)], want)


def landmark_named_stone(mesh, b, ctx, rng, vols):
    top = 0.0
    for v in vols:
        v.style = "limestone"
        rings_o, flags, edges = cas_edges(v, ctx, b)
        y_top = v.top
        y_roof = y_top - 0.9
        ysl = [-0.2, 4.1, 7.7, 11.3, 14.9, y_roof]          # basement + 5 (8b, READ): a tall ground floor, four 3.6 m floors
        rows = [(ysl[k], ysl[k + 1], B_LIME_STRIP) for k in range(4)] + [(ysl[4], y_roof, B_LANCET)]
        pw, pd = NAMED_STO_PIER
        bays = cas_walls(mesh, v, ctx, edges, rows, None, NAMED_STO_PITCH, (pw, pd, y_roof - 0.05))
        cas_plinth(mesh, rings_o, flags)
        cas_roof(mesh, v, rings_o, flags, y_roof, y_top)
        ctx.record(v.rings[0], 0.0, y_top)
        top = max(top, y_top)
        h4 = y_roof - ysl[4]
        apex = y_roof - 0.75
        for e in edges:
            nb = bays.get(id(e), 0)
            if e["party"] or e["shared"] or e["L"] < 2.0 or not nb:
                continue
            cas_course(mesh, e, y_roof - 0.4, 0.4, pd + 0.1)
            cas_course(mesh, e, ysl[1] - 0.05, 0.22, 0.2)
            named_west_sto_arches(mesh, e, nb, pw, pd, apex - min(1.6, h4 * 0.42), apex, y_roof - 0.4)
            if not e["front"]:
                continue
            # close-up: metal casement frames, a mid transom and a stone sill on every strip window
            w = LmbWall(e["a"], e["b"], e["n"])
            for k, (y0, y1, band) in enumerate(rows):
                for (u0, u1, ya, yb) in lmb_rects(w, y0, y1, band, nb):
                    if band == B_LIME_STRIP:
                        w.frame(mesh.detail, "named_sto_casement", u0, u1, ya, yb, 0.06, 0.1)
                        ym = (ya + yb) / 2
                        w.bar(mesh.detail, "named_sto_casement", u0, u1, ym - 0.03, ym + 0.03, 0.09)
                        w.bar(mesh.detail, "named_sto_casement", (u0 + u1) / 2 - 0.025, (u0 + u1) / 2 + 0.025, ya, yb, 0.08)
                    w.block(mesh.detail, "cas_trim", u0 - 0.1, u1 + 0.1, ya - 0.14, ya - 0.06 if band == B_LIME_STRIP else ya, 0.0, 0.16, "fud")
        # one plain entrance in the middle bay of the longest front
        fr = sorted((e for e in edges if e["front"] and bays.get(id(e))), key=lambda e: -e["L"])
        if fr:
            e = fr[0]
            nb = bays[id(e)]
            t = (nb // 2 + 0.5) / nb
            w = LmbWall(e["a"], e["b"], e["n"])
            blk_steps(mesh, e["a"], e["b"], e["n"], t, 0.95, 1, rise=0.15, tread=0.35)
            named_west_door(mesh, w, t * e["L"], 0.6, 0.15, 2.75, 3.95, "cas_trim", "named_sto_casement", jw=0.12, d=0.2, head=0.15)
    named_west_occluder(ctx)
    return top


# ---- auto-row named buildings: EPIC [171], Peter Fuller [174], CGS [183], SHA [195] ----

def landmark_named_epic(mesh, b, ctx, rng, vols):
    """[171] EPIC, 750 Comm Ave (8b): a 1929 auto-row building, B+2 (26 ft, 7.9 m), a wide deep
    two-storey shed to the sidewalk, tall industrial ground-floor glazing, one vehicle-width roller
    opening (ESTIMATE), Type A colours. A 0.9 m parapet leaves room for the second storey."""
    top = 0.0
    ex = named_west_exclude(b)
    for v in vols:
        typed = named_west_auto(b, v, parapet=0.9)
        top = max(top, build_volume(mesh, v, ctx, ex, rng))
        if not typed:
            continue
        _, info = named_west_walls(v)
        fronts, ys, fbands, bays, y_eave = named_west_auto_front(v, ctx, info)
        if not fronts or len(ys) < 3 or fbands[0] != B_ORD_SHOW:
            continue
        e = fronts[0]
        a, bb, L, nrm = e["a"], e["b"], e["L"], e["n"]
        o = v.ord
        nbs = max(1, round(L / o["bay"]))
        nbu = max(1, round(L / (o["bay"] / 2)))
        trim = v.trim_mat
        # the showroom piers carried up through the upper storey where the window bays line up
        if nbu == 2 * nbs:
            hw = L / nbs * 11 / TEX_W
            gap = (o["door_t"] - 2.3 / L, o["door_t"] + 2.3 / L)
            for i in range(nbs + 1):
                t = min(max(i / nbs, (hw + 0.02) / L), 1 - (hw + 0.02) / L)
                if gap[0] < t < gap[1]:
                    continue
                blk_post(mesh, trim, a, bb, t, nrm, hw * 0.8, ys[1], y_eave + 0.25, 0.12, top=True)
        # a cream band course between the storeys
        blk_slab(mesh, trim, a, bb, nrm, ys[1] - 0.05, ys[1] + 0.18, 0.15, bottom=True)
    named_west_occluder(ctx)
    return top


NAMED_FUL_WHEEL = (0.46, 0.34, 0.13, 6)   # wheel capital: rim outer / inner radius, hub radius (m), spokes (ESTIMATE)
NAMED_FUL_PENTHOUSE = (0.4, 0.22, 3.0)    # ESTIMATE: penthouse half-extents as a share of the roof, height (m)


def named_west_wheel(det, w, uc, yc, o0, ro, ri, rh, spokes, mat, n=12):
    """A spoked wheel in relief on wall w: a rim (front and outer edge), a hub and its spokes."""
    o1 = o0 + 0.06
    ang = [2 * math.pi * k / n for k in range(n + 1)]
    for a0, a1 in zip(ang, ang[1:]):
        c0, s0, c1, s1 = math.cos(a0), math.sin(a0), math.cos(a1), math.sin(a1)
        lmb_quad(det, mat, [w.P(uc + ri * c0, yc + ri * s0, o1), w.P(uc + ro * c0, yc + ro * s0, o1),
                            w.P(uc + ro * c1, yc + ro * s1, o1), w.P(uc + ri * c1, yc + ri * s1, o1)], w.N)
        cm, sm = math.cos((a0 + a1) / 2), math.sin((a0 + a1) / 2)
        lmb_quad(det, mat, [w.P(uc + ro * c0, yc + ro * s0, o0), w.P(uc + ro * c1, yc + ro * s1, o0),
                            w.P(uc + ro * c1, yc + ro * s1, o1), w.P(uc + ro * c0, yc + ro * s0, o1)],
                 (w.E[0] * cm, sm, w.E[2] * cm))
    lmb_quad(det, mat, [w.P(uc + rh * math.cos(a), yc + rh * math.sin(a), o1 + 0.03) for a in ang[:-1]], w.N)
    for k in range(spokes):
        a = 2 * math.pi * (k + 0.5) / spokes
        ca, sa = math.cos(a), math.sin(a)
        px, py = -sa * 0.025, ca * 0.025
        lmb_quad(det, mat, [w.P(uc + rh * ca - px, yc + rh * sa - py, o1), w.P(uc + ri * ca - px, yc + ri * sa - py, o1),
                            w.P(uc + ri * ca + px, yc + ri * sa + py, o1), w.P(uc + rh * ca + px, yc + rh * sa + py, o1)], w.N)


def named_west_penthouse_spot(v, front_n, setback=1.5):
    """Centre, axes and half-extents of a roof box NAMED_FUL_PENTHOUSE's share of the roof's
    bounding box, at the first candidate spot (middle, then the halves away from the street first)
    that lies wholly on the roof, `setback` metres from every wall and clear of any light court."""
    c, eu, ev, hu, hv = obb(v.rings[0])
    su, sv, _ = NAMED_FUL_PENTHOUSE
    pu, pv = hu * su, hv * sv
    cands = [(0.0, 0.0), (0.0, -0.6), (0.0, 0.6), (-0.6, 0.0), (0.6, 0.0)]
    if front_n is not None:
        cands = cands[:1] + sorted(cands[1:], key=lambda o: (eu[0] * o[0] + ev[0] * o[1]) * front_n[0]
                                   + (eu[1] * o[0] + ev[1] * o[1]) * front_n[1])
    for ou, ov in cands:
        pc = (c[0] + eu[0] * ou * hu + ev[0] * ov * hv, c[1] + eu[1] * ou * hu + ev[1] * ov * hv)
        pts = [(pc[0] + eu[0] * x * pu + ev[0] * y * pv, pc[1] + eu[1] * x * pu + ev[1] * y * pv)
               for x in (-1, -0.5, 0, 0.5, 1) for y in (-1, 0, 1)]
        if not all(poly_contains(v.rings, q) and min_edge_dist(v.rings, q) >= setback for q in pts):
            continue
        box = [pts[0], pts[12], pts[14], pts[2]]
        if any(point_in_ring(q, box) for h in v.rings[1:] for q in h):
            continue
        return pc, eu, ev, pu, pv
    return None


def landmark_named_fuller(mesh, b, ctx, rng, vols):
    """[174] Peter Fuller Building, 808 Comm Ave (8b, b5 10): Albert Kahn's 1928 Cadillac showroom,
    limestone Classical Revival over an industrial frame, 23.5 m, six storeys + penthouse (B+6+P).
    Recognisable: shallow fluted pilasters with "wheel" capitals; the street-level showroom intact.
    The pilasters and showroom come from the auto type (ORD_LIMESTONE); this adds the flutes, the
    wheel capitals, an architrave and a heavier cornice, and the set-back penthouse (size ESTIMATE).
    An exterior street ramp is NOT RESOLVED (b5 10: the ramp is inside), so none is drawn."""
    top = 0.0
    ex = named_west_exclude(b)
    for v in vols:
        typed = named_west_auto(b, v)
        if typed:
            v.lip, v.cornice_h = 0.45, 0.6
            v.mech = False   # the penthouse below stands in for the auto type's rooftop plant
        top = max(top, build_volume(mesh, v, ctx, ex, rng))
        if not typed:
            continue
        _, info = named_west_walls(v)
        fronts, ys, fbands, bays, y_eave = named_west_auto_front(v, ctx, info)
        ro, ri, rh, nsp = NAMED_FUL_WHEEL
        for e in fronts[:2]:
            if e["L"] < 8:
                continue
            a, bb, L, nrm = e["a"], e["b"], e["L"], e["n"]
            w = LmbWall(a, bb, nrm)
            k = max(1, round(L / v.ord["bay"]))
            blk_slab(mesh, "stone_cream", a, bb, nrm, y_eave, y_eave + 0.28, 0.3, bottom=True)          # architrave
            for m in range(k + 1):
                uc = L * m / k
                # the capital: a deeper block over the auto type's square one, a wheel on its face
                w.block(mesh, "stone_cream", uc - 0.62, uc + 0.62, y_eave - 1.3, y_eave + 0.02, 0.0, 0.47, "fudlr")
                named_west_wheel(mesh.detail, w, uc, y_eave - 0.64, 0.47, ro, ri, rh, nsp, "named_ful_flute")
                for du in (-0.24, 0.0, 0.24):                                                          # three flutes
                    w.block(mesh.detail, "named_ful_flute", uc + du - 0.05, uc + du + 0.05, ys[1] + 0.2, y_eave - 1.3, 0.32, 0.345, "flr")
        # the penthouse (B+6+P), set back on the roof, clear of the light court (position ESTIMATE)
        pent = named_west_penthouse_spot(v, fronts[0]["n"] if typed and fronts else None)
        if pent:
            c, eu, ev, hu, hv = pent
            sh = NAMED_FUL_PENTHOUSE[2]
            y_roof = v.top + roof_up(v.top)
            mesh.box("stone_cream", c, eu, hu, hv, y_roof, y_roof + sh, top_mat="roof_dark")
            ring = [(c[0] + eu[0] * x * hu + ev[0] * y * hv, c[1] + eu[1] * x * hu + ev[1] * y * hv)
                    for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            mesh.prism("trim_stone", offset_ring(ring, 0.1), y_roof + sh, y_roof + sh + 0.18, top_mat="trim_stone")
            ctx.record(ring, y_roof, y_roof + sh)
            top = max(top, y_roof + sh + 0.18)
    named_west_occluder(ctx)
    return top


def landmark_named_cgs(mesh, b, ctx, rng, vols):
    """[183] CGS, 871 Comm Ave (8b Type D, b5 10): 1924, facade probably intact; the north-side
    continuation of the auto row: tall glazed ground floor, big piers, flat roof behind a parapet,
    brick #96594A with cast-stone trim #C9C0B0. 17.0 m (ORD_HEIGHTS) = four levels (CSV 15.8 = 4)."""
    top = 0.0
    ex = named_west_exclude(b)
    for v in vols:
        typed = named_west_auto(b, v, style="brick", n_up=3)
        if typed:
            v.trim_mat = "named_cgs_trim"
        top = max(top, build_volume(mesh, v, ctx, ex, rng))
        if not typed:
            continue
        _, info = named_west_walls(v)
        fronts, ys, fbands, bays, y_eave = named_west_auto_front(v, ctx, info)
        _, _, _, _, _, mat = facade_mats(v)
        for e in fronts[:1]:
            a, bb, L, nrm = e["a"], e["b"], e["L"], e["n"]
            blk_slab(mesh, "named_cgs_trim", a, bb, nrm, ys[1] - 0.05, ys[1] + 0.3, 0.26, bottom=True)   # belt course
            # big brick piers between the window pairs of the upper storeys, cast-stone caps
            nbu = max(1, round(L / bays[v.ord["upper"]]))
            for j in range(0, nbu + 1, 2):
                t = min(max(j / nbu, 0.36 / L), 1 - 0.36 / L)
                named_west_box_tex(mesh, mat, v.ord["upper"], a, bb, nrm, t, 0.32, 0.24, [ys[1] + 0.3] + ys[2:-1] + [y_eave - 0.3])
                blk_post(mesh, "named_cgs_trim", a, bb, t, nrm, 0.38, y_eave - 0.3, y_eave + 0.05, 0.3, top=True)
    named_west_occluder(ctx)
    return top


def landmark_named_sha(mesh, b, ctx, rng, vols):
    """[195] SHA, 928 Comm Ave (8b, b5 10): 1949, three storeys, 12.2 m; exterior NOT RESOLVED, so a
    plainer Type A: brick #94503E, simple coping #E0D8C4, a wide glazed ground floor and a blank name
    band over the entrance (BLK_NOTES nameband, no lettering). OSM's front is 17.8 m against the
    survey's ~42 m frontage; the footprint is kept. Adds a cast-stone surround framing the
    entrance bay and the name band."""
    top = 0.0
    ex = named_west_exclude(b)
    for v in vols:
        typed = named_west_auto(b, v, style="brick")
        top = max(top, build_volume(mesh, v, ctx, ex, rng))
        if not typed:
            continue
        _, info = named_west_walls(v)
        fronts, ys, fbands, bays, y_eave = named_west_auto_front(v, ctx, info)
        if not fronts or fbands[0] != B_ORD_SHOW:
            continue
        e = fronts[0]
        a, bb, L, nrm = e["a"], e["b"], e["L"], e["n"]
        nbs = max(1, round(L / v.ord["bay"]))
        if nbs < 2:
            continue
        sdoor = nbs - 1 if v.ord["door_t"] < 0.5 else 0
        h0 = ys[1] - ys[0]
        # a cast-stone frame round the blank name band build_ordinary puts over the entrance bay
        t0, t1 = (sdoor + 14 / TEX_W) / nbs, (sdoor + 114 / TEX_W) / nbs
        y0, y1 = ys[1] - h0 * 7 / BAND_H, ys[1] - h0 * 0.8 / BAND_H
        p, q = blk_at(a, bb, t0 - 0.2 / L, nrm), blk_at(a, bb, t1 + 0.2 / L, nrm)
        blk_slab(mesh, "ord_cream", p, q, nrm, y0 - 0.16, y0, 0.22, bottom=True)        # sill
        blk_slab(mesh, "ord_cream", p, q, nrm, y1, y1 + 0.2, 0.26, bottom=True)         # cap
        for t in (t0 - 0.1 / L, t1 + 0.1 / L):                                         # ends
            blk_post(mesh, "ord_cream", a, bb, t, nrm, 0.1, y0, y1, 0.18)
    named_west_occluder(ctx)
    return top


# ------------------------------------------------------------------------------------------------
# Per-landmark registrations. Each landmark edits ONLY its own block: which OSM ids it claims
# (LANDMARKS), any height it pins (HEIGHT_OVERRIDES) and which function builds it (LANDMARK_FN).
# Keeping these apart is what lets the landmarks be worked on in parallel.
# ------------------------------------------------------------------------------------------------

# ---- CDS ----
LANDMARKS.update({
})
HEIGHT_OVERRIDES.update({
})
LANDMARK_FN.update({
})

# ---- Marsh Chapel, the two arcades and the School of Theology ----
LANDMARKS.update({
    "way/1007090938": "arcade",   # east arcade, chapel to CAS (3 arches)
    "way/1007090934": "arcade",   # west arcade, chapel to the School of Theology (4 + a partial)
})
HEIGHT_OVERRIDES.update({
    "way/1007090937": CHAPEL_RIDGE,       # BU filing: 65 ft; no tower (OSM's 37.1 m is wrong)
    "way/1007090938": CHAPEL_ARCADE_TOP,
    "way/1007090934": CHAPEL_ARCADE_TOP,
})
LANDMARK_FN.update({
    "arcade": landmark_arcade,
})

# ---- Warren Towers ----
LANDMARKS.update({
})
HEIGHT_OVERRIDES.update({
})
LANDMARK_FN.update({
})

# ---- CAS and the Charles Hayden Memorial ----
LANDMARKS.update({
    "way/1007090940": "hayden",   # Charles Hayden Memorial (OSM names it after the Tsai Performance Center inside)
})
HEIGHT_OVERRIDES.update({
    # BU IMP 2012 Table 3-9 / IMPNF 2023 Table 3-2: basement + 6 + penthouse each; to the parapet top
    # CAS: the front reads 5 floors (arcade + 4); its parapet is put at 21.6 m and the filed 80 ft
    # (24.4 m) is reached by the set-back top storey behind it (landmark_cas). OSM's 42.2 m is wrong.
    "way/1007090939": 21.6,
    "way/1007090933": 24.4,       # School of Theology, 745-755, 80 ft, 7 levels (OSM's 49.4 m is not the body)
    "way/1007090940": 24.1,       # Charles Hayden Memorial, 685, 79 ft
})
LANDMARK_FN.update({
    "hayden": landmark_hayden,
})

# ---- George Sherman Union ----
LANDMARKS.update({
})
HEIGHT_OVERRIDES.update({
})
LANDMARK_FN.update({"gsu": landmark_gsu})

# ---- West-end landmarks: StuVi I and II, Agganis Arena, Fenway Park, One Kenmore Square ----
LANDMARKS.update({
})
HEIGHT_OVERRIDES.update({
    "way/29927783": STUVI1_TOP,    # StuVi I: B+18, 195 ft (59.4 m) to the top (BU IMP 2012); landmark_stuvi steps it
    "way/155291470": STUVI2_TOP,   # StuVi II: B+26, 284 ft (86.6 m) (BU IMP 2012), the more modest of two READ figures
})
LANDMARK_FN.update({
})

# ---- gsu-mugar ----
LANDMARKS.update({
})
HEIGHT_OVERRIDES.update({
    "way/130209089": MUGAR_TOP,    # Mugar: B+6+P, 114 ft from the Bay State Rd grade; roof 26.5 m here (landmark_mugar)
})
LANDMARK_FN.update({
    "mugar": landmark_mugar,
})

# ---- warren-fitrec ----
LANDMARKS.update({
    "way/102385045": "fitrec",     # FitRec: its generic brick body plus the rotunda (b5 OPEN-ITEMS g3)
})
HEIGHT_OVERRIDES.update({
})
LANDMARK_FN.update({
    "fitrec": landmark_fitrec,
})

# ---- photonics-metcalf-hojo ----
LANDMARKS.update({
    "way/29581513": "photonics",   # [159] Photonics Center, 6-8 St Mary's St
    "way/29638497": "metcalf",     # [95] Metcalf Science Center, 590 Comm Ave
    "way/316156067": "hojo",       # [89] the HoJo, 575 Comm Ave (its parts way/814309584 and way/814309585)
})
HEIGHT_OVERRIDES.update({
    # heights stay as filed in ORD_HEIGHTS: Photonics 49.5, Metcalf 18.3, the HoJo's slab 24.0
})
LANDMARK_FN.update({
    "photonics": landmark_photonics,
    "metcalf": landmark_metcalf,
    "hojo": landmark_hojo,
})

# ---- morse-cfa-booth ----
LANDMARKS.update({
    "way/337210330": "morse",     # Morse Auditorium, 602 Comm Ave (b5 8a row 102)
    "way/29680728": "cfa",        # College of Fine Arts, 855 Comm Ave (b5 8b row 180)
    "way/825285416": "booth",     # Booth Theatre, 820 Comm Ave (b5 8b row 175)
})
HEIGHT_OVERRIDES.update({
    # CFA (24.7 m) and Booth (17.4 m) keep their ORD_HEIGHTS entries; Morse's heights are MORSE_*.
})
LANDMARK_FN.update({
    "morse": landmark_morse,
    "cfa": landmark_cfa,
    "booth": landmark_booth,
})

# ---- myles-academy-sargent-cilse ----
LANDMARKS.update({
    "way/29557600": "myles",      # [26] Myles Standish Hall, 610 Beacon St
    "way/29922737": "academy",    # [173] BU Academy, 1 University Rd
    "way/29579939": "sargent",    # [125] Sargent College, 635 Comm Ave
    "way/337489367": "cilse",     # [116] CILSE, 610 Comm Ave
})
HEIGHT_OVERRIDES.update({
})
LANDMARK_FN.update({
    "myles": landmark_myles,
    "academy": landmark_academy,
    "sargent": landmark_sargent,
    "cilse": landmark_cilse,
})


# ---- kenmore ----
# Kenmore Square (survey b5 8a row 84, 8c, 10, 11 #5; OPEN-ITEMS (h)11, (h)12 and (c)3): the Hotel
# Buckminster and 497 Commonwealth Ave, the two rounded corners that face each other across the
# square, and the busway canopy. No lettering, no names and no roof sign anywhere here. Helpers
# are kenmore_*; the walls are drawn bay by bay so each bay can carry its own storeys, and a bay
# on a curve is cut into five facets with the window on the flat middle one (KENMORE_ARC_T).

KENMORE_ARC_T = (0.0, 0.135, 0.27, 0.73, 0.865, 1.0)
KENMORE_TEX = "facade_0"


def kenmore_cum(pts):
    c = [0.0]
    for a, b in zip(pts, pts[1:]):
        c.append(c[-1] + dist(a, b))
    return c


def kenmore_at(pts, cum, s):
    """The point s metres along the polyline pts (cum: kenmore_cum(pts))."""
    s = max(0.0, min(cum[-1], s))
    for i in range(len(pts) - 1):
        if s <= cum[i + 1] + 1e-9 or i == len(pts) - 2:
            L = cum[i + 1] - cum[i]
            t = 0.0 if L < 1e-9 else (s - cum[i]) / L
            return (pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t)
    return pts[-1]


def kenmore_off(p, n, d):
    return (p[0] + n[0] * d, p[1] + n[1] * d)


def kenmore_p3(p, y):
    return (p[0], y, -p[1])


def kenmore_vline(a, b, u0, u1):
    """The whole-bay line through a facet a -> b that carries band u0..u1: light_windows() and the
    frames assume a bay spans u 0..1, so this puts their windows where the paint has them."""
    k = u1 - u0
    dx, dy = (b[0] - a[0]) / k, (b[1] - a[1]) / k
    A = (a[0] - dx * u0, a[1] - dy * u0)
    return A, (A[0] + dx, A[1] + dy)


def kenmore_split(raw):
    """Edge indices (first, last; last may exceed len(raw)) of the rounded corner: the longest run
    of at least four short (< 3 m) edges of the ring."""
    n = len(raw)
    short = [dist(raw[i], raw[(i + 1) % n]) < 3.0 for i in range(n)]
    best = None
    for i in range(n):
        if short[i] and not short[i - 1]:
            j = i
            while short[(j + 1) % n] and j - i < n:
                j += 1
            if j - i + 1 >= 4 and (best is None or j - i > best[1] - best[0]):
                best = (i, j)
    return best


def kenmore_bays(pts, spans, curved):
    """Bays along a polyline: spans [(s0, s1, kind, number)] -> [{p: facet points, u, kind, j}]."""
    cum = kenmore_cum(pts)
    ts = KENMORE_ARC_T if curved else (0.0, 1.0)
    return [{"p": [kenmore_at(pts, cum, s0 + (s1 - s0) * t) for t in ts], "u": list(ts), "kind": kind, "j": j}
            for s0, s1, kind, j in spans]


def kenmore_bay_line(bay, off=0.0):
    """(facet points, window line A, B) of a bay, its wall moved `off` m out."""
    p, u = bay["p"], bay["u"]
    if off:
        nrm = right_normal(p[0], p[-1])
        p = [kenmore_off(q, nrm, off) for q in p]
    m = len(p) // 2 - 1 if len(p) > 2 else 0
    A, B = kenmore_vline(p[m], p[m + 1], u[m], u[m + 1])
    return p, A, B


def kenmore_storey(mesh, ctx, v, bay, y0, y1, what, k, off=0.0, lights=True, recs=None):
    """One storey of one bay: a painted band (textured, lit, its windows listed in recs for the
    frames) or a plain material. Returns the bay's window line."""
    p, A, B = kenmore_bay_line(bay, off)
    u = bay["u"]
    if isinstance(what, str):
        for a, b in zip(p, p[1:]):
            mesh.wall(what, a, b, y0, y1)
        return A, B
    vb, vt = band_v(what)
    for i in range(len(p) - 1):
        mesh.wall(KENMORE_TEX, p[i], p[i + 1], y0, y1, (u[i], u[i + 1], vb, vt))
    if lights:
        light_windows(ctx, v, what, A, B, y0, y1, 1, right_normal(A, B), floor=k)
    if recs is not None and WINDOWS.get(what):
        recs.append((LmbWall(A, B), y0, y1, what, 1, k))
    return A, B


def kenmore_bow(mesh, ctx, v, p0, p3, stack, recs, depth=0.6, side=0.5, cap="kenmore_lime"):
    """A three-sided bow stacked from the first storey of `stack` to the eaves, on a stone corbel:
    each facet carries the middle of its band (u 0.25-0.75 on the sides, 0.15-0.85 in front) so
    its window fills it."""
    w = dist(p0, p3)
    eu = ((p3[0] - p0[0]) / w, (p3[1] - p0[1]) / w)
    nrm = right_normal(p0, p3)
    pts = [p0, kenmore_off(kenmore_off(p0, eu, side), nrm, depth), kenmore_off(kenmore_off(p3, eu, -side), nrm, depth), p3]
    uw = [(0.25, 0.75), (0.15, 0.85), (0.25, 0.75)]
    for (y0, y1, band, k) in stack:
        vb, vt = band_v(band)
        for (a, b), (u0, u1) in zip(zip(pts, pts[1:]), uw):
            mesh.wall(KENMORE_TEX, a, b, y0, y1, (u0, u1, vb, vt))
            A, B = kenmore_vline(a, b, u0, u1)
            light_windows(ctx, v, band, A, B, y0, y1, 1, right_normal(A, B), floor=k)
            recs.append((LmbWall(A, B), y0, y1, band, 1, k))
    yb, yt = stack[0][0], stack[-1][1]
    for a, b in zip(pts, pts[1:]):
        mesh.wall(cap, a, b, yb - 0.3, yb)
    ring = oriented(pts, True)
    mesh.flat(cap, [ring], yb - 0.3, False)
    mesh.flat(cap, [ring], yt, True)


def kenmore_course(mesh, mat, ro, rd, idxs, y0, y1, top=True, bottom=True):
    """A band standing out from the wall line ro to the offset line rd along ring edges idxs
    (mitred at the corners; a run of edges gets end caps)."""
    n = len(ro)
    S = set(idxs)
    for i in idxs:
        j = (i + 1) % n
        mesh.wall(mat, rd[i], rd[j], y0, y1)
        q = [ro[i], ro[j], rd[j], rd[i]]
        if top:
            lmb_quad(mesh, mat, [kenmore_p3(p, y1) for p in q], (0, 1, 0))
        if bottom:
            lmb_quad(mesh, mat, [kenmore_p3(p, y0) for p in q], (0, -1, 0))
        if (i - 1) % n not in S:
            mesh.wall(mat, ro[i], rd[i], y0, y1)
        if j not in S:
            mesh.wall(mat, rd[j], ro[j], y0, y1)


def kenmore_parapet(mesh, ro, ri, mats, y0, y1, cap):
    """A parapet between the wall line ro and the inner line ri on the edges in mats (edge ->
    material), with a coping."""
    n = len(ro)
    for i, mat in mats.items():
        j = (i + 1) % n
        mesh.wall(mat, ro[i], ro[j], y0, y1)
        mesh.wall(mat, ri[j], ri[i], y0, y1)
        lmb_quad(mesh, cap, [kenmore_p3(p, y1) for p in (ro[i], ro[j], ri[j], ri[i])], (0, 1, 0))
        if (i - 1) % n not in mats:
            mesh.wall(mat, ri[i], ro[i], y0, y1)
        if j not in mats:
            mesh.wall(mat, ro[j], ri[j], y0, y1)


def kenmore_consoles(det, mat, ro, idxs, y0, y1, depth, pitch, o0=0.0):
    """Paired-block consoles under a cornice: y0..y1 on the wall line ro, every `pitch` m."""
    n = len(ro)
    for i in idxs:
        a, b = ro[i], ro[(i + 1) % n]
        L = dist(a, b)
        if L < 0.4:
            continue
        w = LmbWall(a, b)
        k = max(1, int(round(L / pitch)))
        for m in range(k):
            u = (m + 0.5) * L / k
            w.block(det, mat, u - 0.09, u + 0.09, y1 - 0.2, y1, o0, depth, "fdlr")
            w.block(det, mat, u - 0.07, u + 0.07, y0, y1 - 0.2, o0, o0 + (depth - o0) * 0.45, "fdlr")


def kenmore_door_canopy(mesh, w, uc, hw, y, depth, mat="trim_metal"):
    """A flat suspended canopy over a door (wall frame w, centre uc, half width hw) with two tie
    rods back to the wall."""
    w.block(mesh, mat, uc - hw, uc + hw, y, y + 0.15, 0.0, depth, "fudlr")
    for s in (-1, 1):
        u = uc + s * (hw - 0.15)
        q = [w.P(u - 0.02, y + 0.15, depth - 0.1), w.P(u + 0.02, y + 0.15, depth - 0.1),
             w.P(u + 0.02, y + 1.0, 0.0), w.P(u - 0.02, y + 1.0, 0.0)]
        mesh.detail.face("blk_iron", q)
        mesh.detail.face("blk_iron", q[::-1])


# ---- Hotel Buckminster, 645 Beacon St (row 84, way/286531247; b5 8a, 10; OPEN-ITEMS (h)11) ----
# Storey lines (ESTIMATE from the 23.7 m OSM top: a raised basement, six storeys, the entablature).
# The ground is flat in the model, so the stepping the survey describes (6 storeys on a raised
# basement at Beacon St, 6 at Kenmore, 5 on a raised basement at Brookline Ave) is shown in the
# base: Beacon St has the granite basement and a first floor; the Kenmore elevation one tall
# shopfront storey; Brookline Ave one tall painted base (the storey hidden by the raised grade)
# under the same five storeys, its bow stacks five storeys tall. One level cornice all round.
BUCK_YS = (-0.2, 1.5, 5.3, 8.9, 12.7, 15.8, 18.9, 22.0)
BUCK_SHOP = 4.2                 # the Kenmore shopfronts; a limestone fascia above them (ESTIMATE)
BUCK_FRIEZE, BUCK_CORONA, BUCK_TOP = 22.55, 23.0, 23.7
BUCK_RET = 3.6                  # Kenmore elevation: 5 bays round the corner + 4 on each return (READ); pitch ESTIMATE
BUCK_BOWS = (1, 4, 6, 9)        # Brookline Ave bays with bow stacks (READ)
BUCK_PAVILIONS = (1, 9)         # Beacon St bays on projecting pavilions with quoins (which bays: ESTIMATE)


def landmark_kenmore_buckminster(mesh, b, ctx, rng, vols):
    """Hotel Buckminster (Winslow and Wetherell, 1897-1902; BLC study report 2023, as read in the
    survey): a wedge built to the sidewalk with a rounded corner to Kenmore Square, red Roman brick
    over a granite base, limestone trim, arched second-storey openings, tall three-part third-storey
    windows, an entablature with consoles (no cresting: removed in 1938). Beacon St: nine bays with
    projecting end pavilions and quoins, a boarded entrance under a canopy. Kenmore: five bays round
    the corner and four on each return, shopfronts and a centre entrance with pilasters, columns and
    a suspended awning. Brookline Ave: a painted base, bow stacks in bays 1, 4, 6 and 9. The back
    (south-west) face is plain brick with imitation-stucco panels."""
    v = vols[0]
    raw = v.rings[0]
    n = len(raw)
    sp = kenmore_split(raw)
    if sp is None:
        return landmark_default(mesh, b, ctx, rng, vols)
    arc = [k % n for k in range(sp[0], sp[1] + 1)]
    brook, beacon = (sp[0] - 1) % n, (sp[1] + 1) % n   # counter-clockwise: Brookline Ave, the corner, Beacon St
    if right_normal(raw[beacon], raw[(beacon + 1) % n])[1] < right_normal(raw[brook], raw[(brook + 1) % n])[1]:
        return landmark_default(mesh, b, ctx, rng, vols)
    v.use = "hotel"
    v.top = BUCK_CORONA
    v.party = True
    flags = party_edges(v, ctx, {b.ref})[0]
    ro = offset_ring_var(raw, [-SHARED_INSET if f[2] else WALL_OUT for f in flags])
    rd = lambda d: offset_ring_var(raw, [-SHARED_INSET if f[2] else WALL_OUT + d for f in flags])
    street = [brook] + arc + [beacon]
    back = [i for i in range(n) if i not in street]
    ys = BUCK_YS
    det = mesh.detail

    # ---- the bays ----
    bp = [ro[brook], ro[(brook + 1) % n]]       # from the south end to the corner
    pb = (dist(*bp) - 4 * BUCK_RET) / 9
    spans = [(j * pb, (j + 1) * pb, "bow" if j + 1 in BUCK_BOWS else "brook", j + 1) for j in range(9)]
    spans += [(9 * pb + j * BUCK_RET, 9 * pb + (j + 1) * BUCK_RET, "shop", j) for j in range(4)]
    bays = kenmore_bays(bp, spans, False)
    ap = [ro[k] for k in arc] + [ro[(arc[-1] + 1) % n]]
    La = kenmore_cum(ap)[-1]
    bays += kenmore_bays(ap, [(j * La / 5, (j + 1) * La / 5, "door" if j == 2 else "shop", j) for j in range(5)], True)
    kp = [ro[beacon], ro[(beacon + 1) % n]]     # from the corner west along Beacon St
    pk = (dist(*kp) - 4 * BUCK_RET) / 9
    spans = [(j * BUCK_RET, (j + 1) * BUCK_RET, "shop", j) for j in range(4)]
    spans += [(4 * BUCK_RET + j * pk, 4 * BUCK_RET + (j + 1) * pk,
               "pav" if j + 1 in BUCK_PAVILIONS else "entry" if j == 4 else "beacon", j + 1) for j in range(9)]
    bays += kenmore_bays(kp, spans, False)

    upper = [(ys[2], ys[3], B_HARIRI, 2), (ys[3], ys[4], B_BRICK_GROUND, 3)] + [(ys[k], ys[k + 1], B_BRICK, k) for k in (4, 5, 6)]
    recs, arched, shops = [], [], []
    r_shop = random.Random(h32(b.ref + "|shop"))
    for bay in bays:
        kind = bay["kind"]
        off = 0.25 if kind == "pav" else 0.0
        if kind in ("shop", "door"):
            lower = [(ys[0], BUCK_SHOP, B_SHOP, 0), (BUCK_SHOP, ys[2], "kenmore_lime", 1)]
        elif kind in ("brook", "bow"):
            lower = [(ys[0], ys[2], B_LIME_GROUND, 0)]
        else:
            lower = [(ys[0], ys[1], "blk_granite", 0), (ys[1], ys[2], B_BRICK, 1)]
        for (y0, y1, what, k) in lower + upper:
            hidden = kind == "bow" and k >= 2
            A, B = kenmore_storey(mesh, ctx, v, bay, y0, y1, what, k, off, lights=not hidden and what != B_SHOP,
                                  recs=None if hidden else (arched if what == B_HARIRI else recs))
            if what == B_SHOP:
                if len(bay["p"]) == 2:
                    shops.append((LmbWall(A, B), y0, y1, B_SHOP, 1, 0))
                # one warm plate behind the shop glass, on the window line (on a curve it stands a
                # little further out at its ends, never behind the facets)
                h = y1 - y0
                on, off_h = 15.0 + r_shop.random() * 1.5, 22.0 + r_shop.random() * 1.5
                _lit_quad(ctx, A, B, right_normal(A, B), 0.12, 0.04, 0.96, y0 + h * 5 / BAND_H, y1 - h * 13 / BAND_H,
                          "lit_soft", [(on, off_h)])
        p0, p1 = bay["p"][0], bay["p"][-1]
        nrm = right_normal(p0, p1)
        if kind == "bow":
            wb = dist(p0, p1)
            m = (wb - 3.4) / 2
            eu = ((p1[0] - p0[0]) / wb, (p1[1] - p0[1]) / wb)
            stack = [(y0, y1, B_BRICK if band == B_BRICK_GROUND else band, k) for (y0, y1, band, k) in upper]
            kenmore_bow(mesh, ctx, v, kenmore_off(p0, eu, m), kenmore_off(p1, eu, -m), stack, recs)
        if kind == "pav":
            # the pavilion's sides and top, and paired quoins at its two corners
            q0, q1 = kenmore_off(p0, nrm, off), kenmore_off(p1, nrm, off)
            for (a, c) in ((p0, q0), (q1, p1)):
                mesh.wall("blk_granite", a, c, ys[0], ys[1])
                mesh.wall("wall_brick", a, c, ys[1], ys[-1])
            lmb_quad(mesh, "kenmore_lime", [kenmore_p3(p, ys[-1]) for p in (p0, p1, q1, q0)], (0, 1, 0))
            w = LmbWall(q0, q1)
            # the courses carried across the pavilion's face
            for (y0, y1, d) in ((ys[2] - 0.3, ys[2], 0.14), (ys[3] - 0.05, ys[3] + 0.66, 0.05), (ys[4] - 0.18, ys[4], 0.08)):
                w.block(mesh, "kenmore_lime", -0.02, w.L + 0.02, y0, y1, 0.0, d, "fudlr")
            y, c = ys[1], 0
            while y + 0.4 < ys[-1]:
                lw = 0.6 if c % 2 == 0 else 0.35
                w.block(det, "kenmore_lime", 0.0, lw, y, y + 0.4, 0.0, 0.04, "fudr")
                w.block(det, "kenmore_lime", w.L - lw, w.L, y, y + 0.4, 0.0, 0.04, "fudl")
                y, c = y + 0.44, c + 1
        if kind in ("beacon", "pav"):
            # a barred basement window in the granite
            w = LmbWall(*kenmore_bay_line(bay, off)[1:])
            uc = w.L / 2
            w.block(mesh, "glass_dark", uc - 0.5, uc + 0.5, 0.35, 1.15, 0.0, 0.05, "f")
            w.frame(det, "blk_granite", uc - 0.5, uc + 0.5, 0.35, 1.15, 0.07, 0.1)
            for t in range(1, 6):
                u = uc - 0.5 + t / 6
                w.bar(det, "blk_iron", u - 0.015, u + 0.015, 0.35, 1.15, 0.08)
        if kind == "entry":
            # the boarded Beacon St entrance under its canopy; the first-floor window is its transom
            w = LmbWall(p0, p1)
            uc = w.L / 2
            w.block(mesh, "kenmore_board", uc - 0.75, uc + 0.75, 0.0, 2.25, 0.0, 0.04, "f")
            w.frame(det, "kenmore_lime", uc - 0.75, uc + 0.75, 0.0, 2.25, 0.16, 0.12)
            kenmore_door_canopy(mesh, w, uc, 1.3, 2.45, 1.5)
        if kind in ("shop", "door"):
            # stone pilasters between the shopfronts
            fa, fb = LmbWall(bay["p"][0], bay["p"][1]), LmbWall(bay["p"][-2], bay["p"][-1])
            fa.block(mesh, "kenmore_lime", 0.0, 0.22, ys[0], BUCK_SHOP, 0.0, 0.12, "fulr")
            fb.block(mesh, "kenmore_lime", fb.L - 0.22, fb.L, ys[0], BUCK_SHOP, 0.0, 0.12, "fulr")
        if kind == "door":
            # the Kenmore centre entrance: engaged columns either side, glazed doors, a suspended awning
            p, A, B = kenmore_bay_line(bay)
            w = LmbWall(A, B)
            uc = w.L / 2
            for u in (uc - 0.68, uc + 0.68):
                w.block(mesh, "kenmore_lime", u - 0.16, u + 0.16, ys[0], BUCK_SHOP - 0.3, 0.0, 0.13, "flr")
                w.block(mesh, "kenmore_lime", u - 0.22, u + 0.22, BUCK_SHOP - 0.3, BUCK_SHOP, 0.0, 0.22, "fudlr")
            w.frame(det, "blk_frame", uc - 0.48, uc + 0.48, 0.0, 2.6, 0.07, 0.15)
            w.bar(det, "blk_frame", uc - 0.03, uc + 0.03, 0.0, 2.6, 0.14)
            kenmore_door_canopy(mesh, w, uc, 1.1, 3.05, 1.6)

    # ---- courses, the entablature, parapet and roof ----
    kenmore_course(mesh, "blk_granite", ro, rd(0.1), street, ys[0], 0.45)                  # granite plinth
    kenmore_course(mesh, "blk_granite", ro, rd(0.1), [beacon], ys[1] - 0.15, ys[1])          # basement cap
    kenmore_course(mesh, "kenmore_lime", ro, rd(0.14), street, ys[2] - 0.3, ys[2])           # belt over the base
    kenmore_course(mesh, "kenmore_lime", ro, rd(0.05), street, ys[3] - 0.05, ys[3] + 0.66, top=True, bottom=False)  # third-storey sill band
    kenmore_course(mesh, "kenmore_lime", ro, rd(0.08), street, ys[4] - 0.18, ys[4])          # sill course
    kenmore_course(mesh, "kenmore_lime", ro, rd(0.06), street, ys[-1], BUCK_FRIEZE, top=False)  # frieze
    kenmore_course(mesh, "kenmore_lime", ro, rd(0.65), street, BUCK_FRIEZE, BUCK_CORONA)         # corona
    kenmore_consoles(det, "kenmore_lime", ro, street, ys[-1] + 0.05, BUCK_FRIEZE, 0.6, 1.1, o0=0.06)
    for i in back:
        if flags[i][2]:
            continue
        a, c = ro[i], ro[(i + 1) % n]
        mesh.wall("wall_brick", a, c, ys[0], BUCK_CORONA)
        L = dist(a, c)
        k = int(L // 4.5)
        if flags[i][0] or k < 1:
            continue
        w = LmbWall(a, c)
        for s in range(1, len(ys) - 1):          # imitation-stucco panels, storey by storey
            for m in range(k):
                u = (m + 0.5) * L / k
                w.block(mesh, "kenmore_stucco", u - 1.0, u + 1.0, ys[s] + 0.6, ys[s + 1] - 0.6, 0.0, 0.04, "f")
    ri = offset_ring_var(raw, [-SHARED_INSET - 0.3 if f[2] else 0.0 for f in flags])
    kenmore_parapet(mesh, ro, ri, {i: ("kenmore_lime" if i in street else "wall_brick")
                                   for i in range(n) if not flags[i][2]}, BUCK_CORONA, BUCK_TOP, "kenmore_lime")
    mesh.flat("roof_dark", [ri], BUCK_CORONA, True)

    # ---- frames and sills ----
    lmb_windows(det, recs, "trim_white", "kenmore_lime", full=4, upper="sill", head_mat="kenmore_lime")
    lmb_windows(det, arched, "trim_white", "kenmore_lime", full=4, upper="sill")
    lmb_curtain(det, shops, "blk_frame", full=1)

    # ---- roof plant (sizes ESTIMATE; the survey's rooftop radio gear is not drawn) ----
    ctx.record(raw, 0.0, BUCK_CORONA)
    c = ring_centroid(raw)
    if poly_contains([raw], c):
        eu = ((kp[1][0] - kp[0][0]) / dist(*kp), (kp[1][1] - kp[0][1]) / dist(*kp))
        mesh.box("mech", c, eu, 3.0, 2.0, BUCK_CORONA, BUCK_CORONA + 2.4, top_mat="roof_metal")
        ev = (-eu[1], eu[0])
        ctx.record([kenmore_off(kenmore_off(c, eu, sx * 3.0), ev, sy * 2.0) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))],
                   BUCK_CORONA, BUCK_CORONA + 2.4)
    return BUCK_TOP


# ---- 497 Commonwealth Ave, the Charles Rollins House (1895; row 33, relation/9712520; b5 8c, 10;
# OPEN-ITEMS (h)12) ----
# The rounded corner is READ; the conical roofs are not confirmed by the BLC report, so the corner
# is drawn flat-topped under the cornice. Otherwise the 8c Type C-east treatment (B+4, 15.6 m):
# red brick, limestone trim, a raised basement, a stoop, a projecting cornice on consoles, a flat
# roof. Storey lines, bay counts and the stoop's place (the bay by the party wall) are ESTIMATE.
C497_YS = (-0.2, 1.4, 5.0, 8.2, 11.4, 14.6)
C497_FRIEZE, C497_CORONA, C497_TOP = 14.9, 15.2, 15.6


def landmark_kenmore_497(mesh, b, ctx, rng, vols):
    """497 Commonwealth Ave: the round corner at the west end of the Comm Ave / Beacon St wedge,
    answering the Buckminster's across Kenmore Square."""
    v = vols[0]
    raw = v.rings[0]
    n = len(raw)
    sp = kenmore_split(raw)
    if sp is None:
        return landmark_default(mesh, b, ctx, rng, vols)
    arc = [k % n for k in range(sp[0], sp[1] + 1)]
    e0, e1 = (sp[0] - 1) % n, (sp[1] + 1) % n
    ny = lambda i: right_normal(raw[i], raw[(i + 1) % n])[1]
    comm = e0 if ny(e0) < ny(e1) else e1
    v.use = "apartment"
    v.top = C497_CORONA
    v.party = True
    flags = party_edges(v, ctx, {b.ref})[0]
    ro = offset_ring_var(raw, [-SHARED_INSET if f[2] else WALL_OUT for f in flags])
    rd = lambda d: offset_ring_var(raw, [-SHARED_INSET if f[2] else WALL_OUT + d for f in flags])
    street = [e0] + arc + [e1]
    ys = C497_YS
    det = mesh.detail
    bays = []
    for e in (e0, e1):
        pts = [ro[e], ro[(e + 1) % n]]
        L = dist(*pts)
        nb = max(1, int(round(L / 2.5)))
        # the door: the Comm Ave bay furthest from the corner
        door = (nb - 1 if e == e1 else 0) if e == comm else -1
        bays += kenmore_bays(pts, [(j * L / nb, (j + 1) * L / nb, "door" if j == door else "flat", j) for j in range(nb)], False)
    ap = [ro[k] for k in arc] + [ro[(arc[-1] + 1) % n]]
    La = kenmore_cum(ap)[-1]
    bays += kenmore_bays(ap, [(j * La / 3, (j + 1) * La / 3, "flat", j) for j in range(3)], True)
    recs = []
    stoop = None
    for bay in bays:
        door = bay["kind"] == "door"
        for k in range(len(ys) - 1):
            band = B_ORD_BASE if k == 0 else B_BRICK
            quiet = door and k <= 1
            kenmore_storey(mesh, ctx, v, bay, ys[k], ys[k + 1], band, k, lights=not quiet, recs=None if quiet else recs)
        if door:
            p0, p1 = bay["p"][0], bay["p"][-1]
            w = LmbWall(p0, p1)
            uc = w.L / 2
            w.block(mesh, "row_door_black", uc - 0.6, uc + 0.6, ys[1], ys[1] + 2.3, 0.0, 0.05, "f")
            w.block(mesh, "glass_dark", uc - 0.6, uc + 0.6, ys[1] + 2.4, ys[2] - 0.75, 0.0, 0.05, "f")
            w.frame(det, "kenmore_lime", uc - 0.6, uc + 0.6, ys[1], ys[2] - 0.75, 0.16, 0.12)
            # the stoop: six risers up to the raised first floor
            nr, rise, tread, land = 6, (ys[1] + 0.2) / 6, 0.3, 1.1
            for r in range(nr):
                depth = land + (nr - 1 - r) * tread
                w.block(mesh, "ord_brownstone", uc - 0.85, uc + 0.85, -0.2, -0.2 + (r + 1) * rise, 0.0, depth, "fulr")
            depth = land + (nr - 1) * tread
            for s in (-1, 1):
                u = uc + s * 0.8
                hand = [w.P(u, ys[1] + 0.9, 0.05), w.P(u, ys[1] + 0.9, land), w.P(u, 0.9, depth),
                        w.P(u, 0.84, depth), w.P(u, ys[1] + 0.84, land), w.P(u, ys[1] + 0.84, 0.05)]
                for q in (hand[:2] + hand[4:], hand[1:5]):
                    det.face("ord_iron", q)
                    det.face("ord_iron", q[::-1])
                for t in (0.0, 0.5, 1.0):
                    o = land + (depth - land) * t
                    yb = ys[1] - (ys[1] + 0.2) * t + 0.05
                    w.bar(det, "ord_iron", u - 0.02, u + 0.02, yb, yb + 0.85, 0.04, o0=o - 0.02)
    kenmore_course(mesh, "kenmore_lime", ro, rd(0.1), street, ys[1] - 0.15, ys[1])           # water table
    kenmore_course(mesh, "kenmore_lime", ro, rd(0.08), street, ys[2] - 0.2, ys[2])           # belt course
    kenmore_course(mesh, "kenmore_lime", ro, rd(0.05), street, ys[-1], C497_FRIEZE, top=False)  # frieze
    kenmore_course(mesh, "kenmore_lime", ro, rd(0.5), street, C497_FRIEZE, C497_CORONA)          # cornice
    kenmore_consoles(det, "kenmore_lime", ro, street, ys[-1] + 0.03, C497_FRIEZE, 0.45, 0.9, o0=0.05)
    for i in range(n):
        if i not in street and not flags[i][2]:
            mesh.wall("wall_brick", ro[i], ro[(i + 1) % n], ys[0], C497_CORONA)
    ri = offset_ring_var(raw, [-SHARED_INSET - 0.3 if f[2] else 0.0 for f in flags])
    kenmore_parapet(mesh, ro, ri, {i: "wall_brick" for i in range(n) if not flags[i][2]}, C497_CORONA, C497_TOP, "kenmore_lime")
    mesh.flat("roof_dark", [ri], C497_CORONA, True)
    lmb_windows(det, recs, "trim_white", "kenmore_lime", full=3, upper="sill", head_mat="kenmore_lime")
    ctx.record(raw, 0.0, C497_CORONA)
    # a roof hatch (also gives the manifest a second volume, so the house stays an occluder)
    c = ring_centroid(raw)
    if poly_contains([raw], c):
        mesh.box("hatch", c, (1.0, 0.0), 0.45, 0.45, C497_CORONA, C497_CORONA + 0.6, top_mat="hatch")
        ctx.record([(c[0] - 0.45, c[1] - 0.45), (c[0] + 0.45, c[1] - 0.45), (c[0] + 0.45, c[1] + 0.45), (c[0] - 0.45, c[1] + 0.45)],
                   C497_CORONA, C497_CORONA + 0.6)
    return C497_TOP


# ---- Kenmore busway canopy (b5 06, 11 #5; CHANGE-PLAN (c)5; OPEN-ITEMS (c)3) ----
# Nine stainless trusses formed into elliptical half arches at 4.88 m (16 ft) centres, structural
# glass on glass purlins, ~7.9 m by ~39.6 m (READ, SGH). The geometry is a section of a cone, so
# each arch differs along the length (READ): here span and rise grow linearly from the west end to
# the east (similar curves, as sections of one cone; the direction follows OSM's outline, which
# widens to the east). Every truss springs from one line of bases and cantilevers (strong
# ESTIMATE). WHICH EDGE is NOT RESOLVED: chosen here, the south edge (the platform by Comm Ave's
# south carriageway, OSM's straight edge), cantilevering north over the platform and the busway's
# near lane. How the arches meet the ground is NOT RESOLVED: a plain base plate. The glass is drawn
# opaque (the building materials have no transparency), pale, from 2.7 m up, so under it only the
# rib feet block walking. Its outline is OSM's building=roof way/308329579 ("transparent roof for
# Kenmore Station bus stop"), added through FILL_IN_IDS.
CANOPY_PITCH, CANOPY_RIBS = 4.88, 9
CANOPY_START = 1.4               # m from the west end of the outline to the first rib
CANOPY_IN = 0.5                  # the springing line, m inside OSM's south edge
CANOPY_SPAN = (6.0, 9.8)         # west and east rib: mean 7.9 m (READ ~26 ft); the spread is ESTIMATE
CANOPY_RISE = (5.4, 8.4)         # crown heights above the base plate, ESTIMATE (clear of buses)
CANOPY_BASE = 0.15               # base plate
CANOPY_GLASS_FROM = 2.7          # the glass starts at this height (ESTIMATE)
CANOPY_OVERHANG = 0.9            # glass beyond the end ribs (ESTIMATE)


def kenmore_canopy_frame(a, c):
    L = dist(a, c)
    d = ((c[0] - a[0]) / L, (c[1] - a[1]) / L)
    nn = (-d[1], d[0])   # north: the way the arches reach
    sp0, sp1 = CANOPY_SPAN
    h0, h1 = CANOPY_RISE

    def rib(i):
        """(foot (x, y), span, rise) of rib i (fractional i extrapolates)."""
        t = i / (CANOPY_RIBS - 1)
        s = CANOPY_START + CANOPY_PITCH * i
        return kenmore_off(kenmore_off(a, d, s), nn, CANOPY_IN), sp0 + (sp1 - sp0) * t, h0 + (h1 - h0) * t

    def P(i, th, off=0.0):
        """glTF point on rib i at angle th (0 at the foot, pi/2 at the crown), `off` m along the
        outward normal of the arch (negative: inward, under it)."""
        f, W, H = rib(i)
        nx, ny = -H * math.cos(th), W * math.sin(th)       # outward normal in (north, up)
        nl = math.hypot(nx, ny) or 1.0
        s = W * (1 - math.cos(th)) + off * nx / nl
        h = CANOPY_BASE + H * math.sin(th) + off * ny / nl
        p = kenmore_off(f, nn, s)
        return (p[0], h, -p[1])

    def R(i, th):
        """Unit outward normal of the arch at (i, th), glTF."""
        f, W, H = rib(i)
        nx, ny = -H * math.cos(th), W * math.sin(th)
        nl = math.hypot(nx, ny) or 1.0
        return (nn[0] * nx / nl, ny / nl, -nn[1] * nx / nl)

    return d, nn, rib, P, R


def kenmore_tube(mesh, mat, i, ths, P, R, D, hw, hr, off):
    """A chord of square section (half sizes hw across, hr radial) along rib i at radial `off`."""
    for t0, t1 in zip(ths, ths[1:]):
        c0, c1 = P(i, t0, off), P(i, t1, off)
        r0, r1 = R(i, t0), R(i, t1)

        def q(c, r, sa, sr):
            return (c[0] + D[0] * hw * sa + r[0] * hr * sr, c[1] + r[1] * hr * sr, c[2] + D[2] * hw * sa + r[2] * hr * sr)
        for sa, sr, want in ((None, 1, r0), (None, -1, (-r0[0], -r0[1], -r0[2])), (1, None, D), (-1, None, (-D[0], 0, -D[2]))):
            if sa is None:
                pts = [q(c0, r0, -1, sr), q(c0, r0, 1, sr), q(c1, r1, 1, sr), q(c1, r1, -1, sr)]
            else:
                pts = [q(c0, r0, sa, -1), q(c0, r0, sa, 1), q(c1, r1, sa, 1), q(c1, r1, sa, -1)]
            lmb_quad(mesh, mat, pts, want)


def landmark_kenmore_canopy(mesh, b, ctx, rng, vols):
    """The Kenmore busway canopy (DiMella Shaffer, completed 2008): see the notes above."""
    raw = vols[0].rings[0]
    n = len(raw)
    best = None
    for i in range(n):
        p, q = raw[i], raw[(i + 1) % n]
        if right_normal(p, q)[1] < -0.9 and (best is None or dist(p, q) > dist(*best)):
            best = (p, q)
    if best is None:
        return 0.0
    a, c = sorted(best)
    d, nn, rib, P, R = kenmore_canopy_frame(a, c)
    D = (d[0], 0.0, -d[1])
    det = mesh.detail
    K = 14
    ths = [math.pi / 2 * k / K for k in range(K + 1)]
    top = 0.0
    for i in range(CANOPY_RIBS):
        f, W, H = rib(i)
        # base plate and the truss: an outer chord under the glass, an inner chord that meets it at
        # the foot and the tip, and a zigzag of webs between them
        mesh.box("kenmore_steel", kenmore_off(f, nn, 0.1), d, 0.25, 0.35, -0.05, CANOPY_BASE, top_mat="kenmore_steel")
        depth = lambda th: 0.06 + 0.42 * math.sin(2 * th) ** 0.8 + 0.12 * th / (math.pi / 2)
        kenmore_tube(mesh, "kenmore_steel", i, ths, P, R, D, 0.07, 0.07, 0.0)
        inner = [(th, -depth(th)) for th in ths]
        for (t0, o0), (t1, o1) in zip(inner, inner[1:]):
            c0, c1 = P(i, t0, o0), P(i, t1, o1)
            r0 = R(i, t0)
            for sa, want in ((1, D), (-1, (-D[0], 0, -D[2]))):
                pts = [(c0[0] + D[0] * 0.05 * sa - r0[0] * 0.05, c0[1] - r0[1] * 0.05, c0[2] + D[2] * 0.05 * sa - r0[2] * 0.05),
                       (c0[0] + D[0] * 0.05 * sa + r0[0] * 0.05, c0[1] + r0[1] * 0.05, c0[2] + D[2] * 0.05 * sa + r0[2] * 0.05),
                       (c1[0] + D[0] * 0.05 * sa + r0[0] * 0.05, c1[1] + r0[1] * 0.05, c1[2] + D[2] * 0.05 * sa + r0[2] * 0.05),
                       (c1[0] + D[0] * 0.05 * sa - r0[0] * 0.05, c1[1] - r0[1] * 0.05, c1[2] + D[2] * 0.05 * sa - r0[2] * 0.05)]
                lmb_quad(mesh, "kenmore_steel", pts, want)
            lmb_quad(mesh, "kenmore_steel", [(c0[0] - D[0] * 0.05, c0[1] - 0.05 * r0[1] - 0.0, c0[2] - D[2] * 0.05),
                                             (c0[0] + D[0] * 0.05, c0[1] - 0.05 * r0[1], c0[2] + D[2] * 0.05),
                                             (c1[0] + D[0] * 0.05, c1[1] - 0.05 * r0[1], c1[2] + D[2] * 0.05),
                                             (c1[0] - D[0] * 0.05, c1[1] - 0.05 * r0[1], c1[2] - D[2] * 0.05)],
                     (-r0[0], -r0[1], -r0[2]))
        for k in range(1, K):
            # webs: outer chord at k to inner chord at k + 1 and back, a flat strip seen from the side
            ta, tb = ths[k], ths[k + 1] if k % 2 else ths[k - 1]
            pa, pb = P(i, ta, -0.06), P(i, tb, -depth(tb) + 0.04)
            for s in (1, -1):
                q = [(pa[0] - D[0] * 0.015 * s, pa[1] - 0.03, pa[2] - D[2] * 0.015 * s),
                     (pa[0] - D[0] * 0.015 * s, pa[1] + 0.03, pa[2] - D[2] * 0.015 * s),
                     (pb[0] - D[0] * 0.015 * s, pb[1] + 0.03, pb[2] - D[2] * 0.015 * s),
                     (pb[0] - D[0] * 0.015 * s, pb[1] - 0.03, pb[2] - D[2] * 0.015 * s)]
                lmb_quad(det, "kenmore_steel", q, (D[0] * s, 0, D[2] * s))
        # the foot blocks walking (a small ring: the collision pads it by WALL_OUT)
        fc = kenmore_off(f, nn, 0.1)
        ctx.record([kenmore_off(kenmore_off(fc, d, sx * 0.08), nn, sy * 0.08) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))],
                   0.0, 2.5)
        top = max(top, CANOPY_BASE + H + 0.1)
    # the glass: between neighbouring ribs, from CANOPY_GLASS_FROM up to the free edge, both faces;
    # glass purlins under it, along the length
    G = 10
    ov = CANOPY_OVERHANG / CANOPY_PITCH
    stops = [-ov] + list(range(CANOPY_RIBS)) + [CANOPY_RIBS - 1 + ov]

    def gth(i, g):
        H = rib(i)[2]
        t0 = math.asin(min(1.0, (CANOPY_GLASS_FROM - CANOPY_BASE) / H))
        return t0 + (math.pi / 2 - t0) * g / G

    for i0, i1 in zip(stops, stops[1:]):
        for g in range(G):
            q = [P(i0, gth(i0, g), 0.09), P(i1, gth(i1, g), 0.09), P(i1, gth(i1, g + 1), 0.09), P(i0, gth(i0, g + 1), 0.09)]
            r = R((i0 + i1) / 2, (gth(i0, g) + gth(i0, g + 1)) / 2)
            lmb_quad(mesh, "glass_rail", q, r)
            lmb_quad(mesh, "kenmore_glass_under", q, (-r[0], -r[1], -r[2]))
        if i0 < 0 or i1 > CANOPY_RIBS - 1:
            continue
        for g in (2, 5, 8):
            p0, p1 = P(i0, gth(i0, g), 0.07), P(i1, gth(i1, g), 0.07)
            r = R((i0 + i1) / 2, gth(i0, g))
            fin = [p0, p1, (p1[0] - r[0] * 0.22, p1[1] - r[1] * 0.22, p1[2] - r[2] * 0.22),
                   (p0[0] - r[0] * 0.22, p0[1] - r[1] * 0.22, p0[2] - r[2] * 0.22)]
            det.face("glass_rail", fin)
            det.face("glass_rail", fin[::-1])
    return top


# ---- kenmore: registrations ----
FILL_IN_IDS.add("way/308329579")   # OSM's building=roof outline of the busway canopy
LANDMARKS.update({
    "way/286531247": "kenmore_buckminster",
    "relation/9712520": "kenmore_497",
    "way/308329579": "kenmore_canopy",
})
HEIGHT_OVERRIDES.update({
})
LANDMARK_FN.update({
    "kenmore_buckminster": landmark_kenmore_buckminster,
    "kenmore_497": landmark_kenmore_497,
    "kenmore_canopy": landmark_kenmore_canopy,
})

# ---- west-end ----
FILL_IN_IDS.update({"way/29680682", "relation/65401"})   # 1065 Comm Ave and the Packard Building (outside CONTEXT_AREAS)
LANDMARKS.update({
    "way/212129920": "west_end_braves",    # Braves Field ticket office (BU Police); also builds Nickerson's wall and stand
    "way/29680682": "west_end_1065",
    "relation/65401": "west_end_packard",
})
HEIGHT_OVERRIDES.update({
})
LANDMARK_FN.update({
    "west_end_braves": landmark_west_end_braves,
    "west_end_1065": landmark_west_end_1065,
    "west_end_packard": landmark_west_end_packard,
})

# ---- east-sheets ----
# The buildings refs/survey/facades.json describes facade by facade: checklist rows 1-10 and its
# three terraces east of Kenmore (468-474 Comm Ave south, 471-479 Comm Ave north, 531 Newbury St).
# One builder (landmark_east_sheets), driven by EAST_SHEETS and EAST_TERRACES. The sheets'
# hex values, storey counts, bay counts, window ratios, reveals, entrances, cornices and trim are
# eye-sampled from Street View ("starting points, not measurements"); every size the sheets do not
# give is marked ESTIMATE. What the sheets leave open is not guessed: which of 470/472/474 and of
# 471/477/479 is which facade (so the three of each get the pattern alike; the side of each oriel or
# bow is seeded, as before), and which south house carries the muted green cornice (none is green).
#
# Brick fronts lay the facade atlas bay by bay, one painted window per bay centred on the window
# the sheet asks for; the pale stone fronts (468, 471-479) are flat colour with real openings, the
# glass set back by the sheet's reveal depth. Frames, sills, lintels, grilles, brackets and
# railings go on the detail tier; walls, oriels, cornices, stoops and awnings on the main mesh.

EAST_SHEETS = {
    # comm-ave_468-474_south [1, 3, 5, 8]: storefront base, one oriel from the second floor
    "way/825276169": dict(row=1, terrace="s", lime="east_lime_468", trim="row_trim_468", oriels=2, turrets=True),
    "way/825276175": dict(row=3, terrace="s"),
    "way/825276179": dict(row=5, terrace="s"),    # OSM's 12.0 m overridden: one cornice line (sheet)
    "way/825276185": dict(row=8, terrace="s"),
    # comm-ave_471-479_north [2, 7, 10]: sandstone bow fronts, raised stoops, mansards
    "relation/9712508": dict(row=2, terrace="n"),
    "relation/9712510": dict(row=7, terrace="n"),
    "relation/9712511": dict(row=10, terrace="n"),
    # [4] 475, the deviation: flat pale stone front, five single bays, a round-arched centre entrance
    "relation/9712509": dict(row=4, terrace="n", lime="east_lime_475", trim="row_trim_475", flat_front=True),
    # newbury_531_block_north [9, 6]: one elevation over two OSM polygons, split at their seam
    "way/825276170": dict(row=9, terrace="nb", partner="way/825276177"),
    "way/825276177": dict(row=6, terrace="nb", partner="way/825276170"),
}

# Per terrace: storey lines (m above the pavement; the first is the wall's foot), the masonry top,
# the cornice (soffit, top, projection), the roof, and window sizes (width, height, sill above the
# storey line) for flat-colour fronts. Heights from each sheet's height_basis.
EAST_TERRACES = {
    # "5 storeys from the street: tall retail base at about 4.5 m, four upper floors at about 3.0 m",
    # one continuous bracketed cornice; height_suggested 16.0-16.5 m. Low parapet hidden behind it.
    "s": dict(ys=(-0.2, 4.4, 7.3, 10.2, 13.1, 16.0), cornice=(16.0, 16.5, 0.55), brackets=(0.07, 0.42, 0.85),
              parapet=0.7, roof="flat", wall="brick", trim="row_trim_s", frame="blk_frame", reveal=0.08,
              win=(0.85, 1.45, 0.75)),   # 1:1.7 windows (flat-colour 468 only)
    # "6 storeys from the street including the mansard, over a half-sunken basement", 19.5 m to the
    # mansard ridge; OSM's 15.6 m "stops at the cornice". Basement 1.4 m above the walk (ESTIMATE),
    # parlour floor 3.6 m, three floors of 3.3 m (ESTIMATE), heavy cornice on consoles to 15.6 m,
    # a 3.9 m slate mansard with dormers.
    "n": dict(ys=(-0.2, 1.4, 5.0, 8.3, 11.6, 14.9), cornice=(15.0, 15.62, 0.6), brackets=(0.1, 0.62, 0.8),
              roof="mansard", mansard=3.9, wall="sandstone", trim="row_trim_n", frame="east_frame_n", reveal=0.22,
              win=(0.95, 1.55, 0.75), parlour_win=(1.0, 2.3, 0.55), base_win=(0.9, 0.62, 0.42)),   # 1:1.6
    # "3 storeys over a half-sunken basement, about 3.3 m per floor plus the raised basement showing
    # roughly 1.2 m": 12.0 m with the plain brick parapet. Shallow dark cornice band.
    "nb": dict(ys=(-0.2, 1.2, 4.5, 7.8, 11.1), cornice=(11.1, 11.38, 0.18), parapet=0.8, roof="flat", wall="brick",
               trim="row_trim_s", frame="east_frame_white", reveal=0.16),
}
EAST_S_ORIEL = (4.0, 0.85)     # south oriel: chord and projection (m, ESTIMATE); 468's two: (2.45, 0.62)
EAST_N_BOW = (4.0, 0.9)        # north bow front: chord (at most) and projection (m, ESTIMATE)
EAST_NB_BOW = (3.7, 0.7)       # Newbury bowed bays (m, ESTIMATE)
EAST_SHOP_LIT = (16.5, 22.0)   # shop windows lit from dusk to 10 PM (hours on the 12..36 axis)


def east_sheets_seg(p, q):
    L = dist(p, q)
    return {"p": p, "q": q, "L": L, "eu": ((q[0] - p[0]) / L, (q[1] - p[1]) / L), "n": right_normal(p, q)}


def east_sheets_bow_pts(p0, p3, nrm, depth, shape):
    """Plan points of a bow ("curved": five facets, the middle three glazed) or a polygonal oriel
    ("poly": three facets, all glazed) standing on the wall between p0 and p3. As ord_bow draws them."""
    w = dist(p0, p3)
    eu = ((p3[0] - p0[0]) / w, (p3[1] - p0[1]) / w)
    if shape == "curved":
        s = min(depth, w * 0.45)
        R = (w * w / 4 + s * s) / (2 * s)
        th = math.asin(min(1.0, w / 2 / R))
        mid = row_off(row_off(p0, eu, w / 2), nrm, s - R)
        pts = []
        for f in (0.0, 0.13, 0.38, 0.62, 0.87, 1.0):
            ang = -th + 2 * th * f
            pts.append(row_off(row_off(mid, eu, R * math.sin(ang)), nrm, R * math.cos(ang)))
        pts[0], pts[-1] = p0, p3
        return pts, {1, 2, 3}
    s = min(depth, w * 0.28)
    return [p0, row_off(row_off(p0, eu, s), nrm, depth), row_off(row_off(p3, eu, -s), nrm, depth), p3], {0, 1, 2}


def east_sheets_line(front, bows, k):
    """The street front's plan line at storey k: the wall, with the facets of every bow standing at
    that storey. Returns [(segment, bow index or None, facet index, glazed?)]."""
    a, eu, L = front["a"], front["eu"], front["L"]
    out = []
    s = 0.0
    for bi, bw in enumerate(sorted(bows, key=lambda x: x["s0"])):
        if k < bw["k0"]:
            continue
        if bw["s0"] - s > 0.02:
            out.append((east_sheets_seg(row_off(a, eu, s), row_off(a, eu, bw["s0"])), None, 0, False))
        for fi, (p, q) in enumerate(zip(bw["pts"], bw["pts"][1:])):
            out.append((east_sheets_seg(p, q), bw, fi, fi in bw["glazed"]))
        s = bw["s1"]
    if L - s > 0.02:
        out.append((east_sheets_seg(row_off(a, eu, s), row_off(a, eu, L)), None, 0, False))
    return out


def east_sheets_lit_spans(rng, use):
    room = _room_schedule(rng, use)
    if room is None:
        return None, None
    on, off, morning = room
    spans = [(on, off)] + ([(29.3 + rng.random() * 0.8, 31.0 + rng.random() * 0.6)] if morning and off < 29 else [])
    return ("lit_warm" if rng.random() < 0.6 else "lit_soft"), spans


def east_sheets_band_wall(mesh, ctx, v, sg, y0, y1, band, tint, wins, k, T, lights=True, grille=False):
    """One storey of a brick front segment, laid bay by bay: each window (centre c along the
    segment, width w) gets one tile of `band` scaled so its painted window is w wide; the wall
    between is the band's window-free strip. Frames and sills round each painted window, on the
    detail tier, and its lit quad."""
    det = mesh.detail
    p, eu, L, nrm = sg["p"], sg["eu"], sg["L"], sg["n"]
    x0, py0, x1, py1 = WINDOWS[band][0]
    vb, vt = band_v(band)
    h = y1 - y0
    tiles = []
    for c, w in sorted(wins):
        wb = w * TEX_W / (x1 - x0)
        tiles.append([c - wb * ((x0 + x1) / 2) / TEX_W, c + wb * (1 - (x0 + x1) / 2 / TEX_W), c, wb, w])
    for i in range(len(tiles) - 1):           # neighbouring tiles meet half way
        if tiles[i][1] > tiles[i + 1][0]:
            m = (tiles[i][1] + tiles[i + 1][0]) / 2
            tiles[i][1], tiles[i + 1][0] = m, m
    cuts = []
    s = 0.0
    for t0, t1, c, wb, w in tiles:
        u0, u1 = max(0.0, t0), min(L, t1)
        if u0 > s + 0.01:
            cuts.append((s, u0, None))
        cuts.append((u0, u1, (c, wb)))
        s = max(s, u1)
    if L > s + 0.01:
        cuts.append((s, L, None))
    for u0, u1, tile in cuts:
        if u1 - u0 < 0.005:
            continue
        if tile is None:
            n = max(1, int(math.ceil((u1 - u0) / 0.6)))
            for j in range(n):
                a0, a1 = u0 + (u1 - u0) * j / n, u0 + (u1 - u0) * (j + 1) / n
                mesh.wall(tint, row_off(p, eu, a0), row_off(p, eu, a1), y0, y1, (BLANK_U[0], BLANK_U[1], vb, vt))
        else:
            c, wb = tile
            ua, ub = (u0 - c) / wb + ((x0 + x1) / 2) / TEX_W, (u1 - c) / wb + ((x0 + x1) / 2) / TEX_W
            mesh.wall(tint, row_off(p, eu, u0), row_off(p, eu, u1), y0, y1, (ua, ub, vb, vt))
    W = LmbWall(p, q_of(sg), nrm)
    for t0, t1, c, wb, w in tiles:
        a0, a1 = c - wb * ((x0 + x1) / 2) / TEX_W, c - wb * ((x0 + x1) / 2) / TEX_W + wb
        wa, wbx = a0 + wb * x0 / TEX_W, a0 + wb * x1 / TEX_W
        gy0, gy1 = y1 - h * py1 / BAND_H, y1 - h * py0 / BAND_H
        if lights:
            light_windows(ctx, v, band, row_off(p, eu, a0), row_off(p, eu, a1), y0, y1, 1, nrm, floor=k)
        W.frame(det, T["frame"], wa, wbx, gy0, gy1, 0.06, T["frame_d"])
        if band in BLK_ARCHED_EAST:
            # keystone at the head of the round arch, as ROW_TRIM's "key"
            row_ledge(det, T["trim"], row_off(p, eu, c - 0.09), row_off(p, eu, c + 0.09), nrm,
                      y1 - h * 13 / BAND_H, y1 - h * 4 / BAND_H, 0.08, top=False)
        else:
            # the stone lintel, over the band's painted one (8 px above its window to 13 px)
            row_ledge(det, T["trim"], row_off(p, eu, wa - wb * 8 / TEX_W), row_off(p, eu, wbx + wb * 8 / TEX_W), nrm,
                      gy1 + 0.06, max(gy1 + 0.16, y1 - h * 8 / BAND_H), 0.07, top=True, bottom=True, ends=True)
        if k not in T["courses"]:
            row_ledge(det, T["trim"], row_off(p, eu, wa - 0.08), row_off(p, eu, wbx + 0.08), nrm, gy0 - 0.12, gy0, 0.09,
                      top=gy0 < 2.2, bottom=True, ends=True)
        if grille:
            east_sheets_grille(det, W, wa, wbx, gy0, gy1, T["frame_d"] + 0.02)


def q_of(sg):
    return row_off(sg["p"], sg["eu"], sg["L"])


BLK_ARCHED_EAST = {B_HARIRI}


def east_sheets_flat_wall(mesh, ctx, v, sg, y0, y1, mat, wins, k, T, lights=True, grille=False, rng=None):
    """One storey of a flat-colour stone front segment with real openings: wins = [(c, w, gy0,
    gy1)]; the glass set back T["reveal"], reveals in the wall's colour, a dark frame at the glass,
    a stone sill and lintel, and a lit quad just in front of the glass."""
    det = mesh.detail
    p, eu, L, nrm = sg["p"], sg["eu"], sg["L"], sg["n"]
    rev = T["reveal"]
    W = LmbWall(p, q_of(sg), nrm)
    s = 0.0
    for c, w, gy0, gy1 in sorted(wins):
        u0, u1 = c - w / 2, c + w / 2
        if u0 > s + 0.005:
            mesh.wall(mat, row_off(p, eu, s), row_off(p, eu, u0), y0, y1)
        mesh.wall(mat, row_off(p, eu, u0), row_off(p, eu, u1), y0, gy0)
        mesh.wall(mat, row_off(p, eu, u0), row_off(p, eu, u1), gy1, y1)
        s = u1
        # reveals and the glass
        W.block(mesh, mat, u0, u1, gy0, gy1, -rev, 0.0, "ud")
        W.block(mesh, mat, u0, u0, gy0, gy1, -rev, 0.0, "r")
        W.block(mesh, mat, u1, u1, gy0, gy1, -rev, 0.0, "l")
        mesh.wall("glass_dark", row_off(row_off(p, eu, u0), nrm, -rev), row_off(row_off(p, eu, u1), nrm, -rev), gy0, gy1)
        W.frame(det, T["frame"], u0 + 0.06, u1 - 0.06, gy0 + 0.06, gy1 - 0.06, 0.06, 0.05, outer=False, o0=-rev)
        W.bar(det, T["frame"], u0 + 0.06, u1 - 0.06, (gy0 + gy1) / 2 - 0.03, (gy0 + gy1) / 2 + 0.03, 0.04, o0=-rev)
        if k not in T["courses"]:
            row_ledge(det, T["trim"], row_off(p, eu, u0 - 0.1), row_off(p, eu, u1 + 0.1), nrm, gy0 - 0.13, gy0, 0.1,
                      top=gy0 < 2.2, bottom=True, ends=True)
        if not T.get("no_lintel"):
            row_ledge(det, T["trim"], row_off(p, eu, u0 - 0.12), row_off(p, eu, u1 + 0.12), nrm, gy1, gy1 + 0.18, 0.06,
                      top=gy1 + 0.18 < 1.7, bottom=False, ends=True)
        if grille:
            east_sheets_grille(det, W, u0, u1, gy0, gy1, 0.04)
        if lights and ctx.lit is not None and v.use != "none" and rng is not None:
            mat_l, spans = east_sheets_lit_spans(rng, v.use)
            if spans:
                _lit_quad(ctx, p, q_of(sg), nrm, -rev + 0.02, (u0 + 0.06) / L, (u1 - 0.06) / L, gy0 + 0.06, gy1 - 0.06, mat_l, spans)
    if L > s + 0.005:
        mesh.wall(mat, row_off(p, eu, s), row_off(p, eu, L), y0, y1)


def east_sheets_grille(det, W, u0, u1, gy0, gy1, o):
    """Black steel security grille over a window: two rails and vertical bars (detail tier)."""
    n = max(3, int((u1 - u0) / 0.13))
    for j in range(1, n):
        u = u0 + (u1 - u0) * j / n
        W.block(det, "ord_iron", u - 0.012, u + 0.012, gy0, gy1, o, o + 0.025, "f")
    for y in (gy0 + 0.08, gy1 - 0.1):
        W.block(det, "ord_iron", u0, u1, y, y + 0.03, o, o + 0.03, "fu")


def east_sheets_moulding(m, mat, line, y0, y1, d, top=True, bottom=True, ends=True):
    """A moulding d m proud of a plan polyline (the front with its bows), mitred at the corners."""
    segs = [sg for sg, *_ in line]
    offs = [(row_off(sg["p"], sg["n"], d), row_off(q_of(sg), sg["n"], d)) for sg in segs]

    def meet(l1, l2):
        (a1, b1), (a2, b2) = l1, l2
        d1 = (b1[0] - a1[0], b1[1] - a1[1])
        d2 = (b2[0] - a2[0], b2[1] - a2[1])
        den = d1[0] * d2[1] - d1[1] * d2[0]
        if abs(den) < 1e-9:
            return b1
        t = ((a2[0] - a1[0]) * d2[1] - (a2[1] - a1[1]) * d2[0]) / den
        return (a1[0] + d1[0] * t, a1[1] + d1[1] * t)
    pts = [offs[0][0]] + [meet(offs[i], offs[i + 1]) for i in range(len(offs) - 1)] + [offs[-1][1]]
    base = [segs[0]["p"]] + [sg["p"] for sg in segs[1:]] + [q_of(segs[-1])]
    for i, sg in enumerate(segs):
        m.wall(mat, pts[i], pts[i + 1], y0, y1)
        quad = [base[i], base[i + 1], pts[i + 1], pts[i]]
        if bottom:
            row_face(m, mat, [row_p3(x, y0) for x in quad], (0, -1, 0))
        if top:
            row_face(m, mat, [row_p3(x, y1) for x in quad], (0, 1, 0))
    if ends:
        m.wall(mat, base[0], pts[0], y0, y1)
        m.wall(mat, pts[-1], base[-1], y0, y1)
    return pts


def east_sheets_party(v, ctx, exclude):
    """party_edges, with the neighbours' heights as this builder draws them where it draws them."""
    out = []
    for ring in v.rings:
        flags = []
        n = len(ring)
        for i in range(n):
            ra, rb = ring[i], ring[(i + 1) % n]
            party, nh = False, 0.0
            if dist(ra, rb) > 0.05:
                nrm = right_normal(ra, rb)
                for t in (0.5, 0.2, 0.8):
                    probe = (ra[0] + (rb[0] - ra[0]) * t + nrm[0] * 1.2, ra[1] + (rb[1] - ra[1]) * t + nrm[1] * 1.2)
                    key = ctx.footprint_at(probe, exclude)
                    if key:
                        party = True
                        sh = EAST_SHEETS.get(key)
                        nh = max(nh, EAST_TERRACES[sh["terrace"]]["ys"][-1] if sh else ctx.heights.get(key, v.top))
            flags.append((party, nh, party and nh >= v.top - 0.6))
        out.append(flags)
    return out


def east_sheets_front(v, ctx, info):
    """The street edge (the longest edge that faces a street)."""
    fronts = street_edges(v, info, ctx, v.tags)
    e = fronts[0]
    return {"a": e["a"], "b": e["b"], "L": e["L"], "eu": ((e["b"][0] - e["a"][0]) / e["L"], (e["b"][1] - e["a"][1]) / e["L"]),
            "n": e["n"], "info": e}


def east_sheets_ring(ctx, key):
    for cell in ctx.grid.values():
        for k, rings in cell:
            if k == key:
                return rings
    return None


def east_sheets_layout(b, sp, T, front, ctx):
    """Where the bows, window columns, doors and shopfronts stand along the front (metres from
    its start). Window columns: (centre, width). Doors: (centre, half width)."""
    L, eu = front["L"], front["eu"]
    r = random.Random(h32(b.ref + "|east"))
    lay = {"bows": [], "cols": [], "door": None, "shops": [], "bowcols": []}
    t = sp["terrace"]
    if t == "s":
        if sp.get("oriels") == 2:
            # 468: two polygonal oriels over two shopfronts, the house door between them
            ch, dp = 2.45, 0.62
            m = (L - 2 * ch) / 3
            for s0 in (m, L - m - ch):
                lay["bows"].append({"s0": s0, "s1": s0 + ch, "shape": "poly", "depth": dp, "k0": 1})
            lay["door"] = (L / 2, 0.42)
            lay["cols"] = [(L / 2, 0.62)]                    # a narrow single over the door (ESTIMATE)
            lay["shops"] = [(0.3, L / 2 - 0.62), (L / 2 + 0.62, L - 0.3)]
        else:
            ch, dp = EAST_S_ORIEL
            ch = min(ch, L * 0.52)
            left = r.random() < 0.5                          # which side: not in the sheet, seeded
            door_w = 1.5
            if left:
                s0 = 0.45
                lay["door"] = (L - 0.3 - door_w / 2, 0.45)
                lay["shops"] = [(0.3, L - 0.3 - door_w - 0.15)]
            else:
                s0 = L - 0.45 - ch
                lay["door"] = (0.3 + door_w / 2, 0.45)
                lay["shops"] = [(0.3 + door_w + 0.15, L - 0.3)]
            lay["bows"].append({"s0": s0, "s1": s0 + ch, "shape": "curved", "depth": dp, "k0": 1})
            free = (s0 + ch, L) if left else (0.0, s0)
            lay["cols"] = [((free[0] + free[1]) / 2, 0.88)]  # the single on the flat wall
    elif t == "n":
        if sp.get("flat_front"):
            # 475: five single bays, evenly spaced; the arch in the middle one
            n = 5
            lay["cols"] = [((i + 0.5) * L / n, 1.0) for i in range(n)]
            lay["door"] = (L / 2, 0.75)
            lay["arch"] = True
        else:
            ch, dp = EAST_N_BOW
            ch = min(ch, L * 0.6)
            left = r.random() < 0.5
            s0 = 0.35 if left else L - 0.35 - ch
            lay["bows"].append({"s0": s0, "s1": s0 + ch, "shape": "curved", "depth": dp, "k0": 0})
            free = (s0 + ch, L) if left else (0.0, s0)
            c = (free[0] + free[1]) / 2
            lay["door"] = (c, 0.55)
            lay["cols"] = [(c, 0.95)]
    else:
        # 531 Newbury: one elevation over both polygons. Elevation coordinates run from its start
        # along this front's direction; bows at both ends, a single beside each, the door central.
        ring2 = east_sheets_ring(ctx, sp["partner"])
        lo, hi = 0.0, L
        if ring2:
            ax = front["a"]
            for p in ring2[0]:
                d = (p[0] - ax[0]) * eu[0] + (p[1] - ax[1]) * eu[1]
                lo, hi = min(lo, d), max(hi, d)
            lo, hi = lo - WALL_OUT, hi + WALL_OUT
        E = hi - lo
        ch, dp = EAST_NB_BOW
        items = [("bow", 0.3), ("col", 0.3 + ch + (E / 2 - 0.3 - ch) * 0.45), ("door", E / 2 - 0.9),
                 ("col", E - 0.3 - ch - (E / 2 - 0.3 - ch) * 0.45), ("bow", E - 0.3 - ch)]
        for kind, x in items:
            s = x + lo
            if kind == "bow" and s > -0.01 and s + ch < L + 0.01:
                lay["bows"].append({"s0": s, "s1": s + ch, "shape": "curved", "depth": dp, "k0": 0})
            elif kind == "col" and 0.6 < s < L - 0.6:
                lay["cols"].append((s, 1.05))
            elif kind == "door" and 0.6 < s < L - 0.6:
                lay["door"] = (s, 0.5)
    for bw in lay["bows"]:
        p0, p3 = row_off(front["a"], eu, bw["s0"]), row_off(front["a"], eu, bw["s1"])
        bw["pts"], bw["glazed"] = east_sheets_bow_pts(p0, p3, front["n"], bw["depth"], bw["shape"])
    return lay


def east_sheets_storey_band(t, k, nk):
    """The atlas band of storey k on a brick front, or None for the shop storey."""
    if t == "s":
        return None if k == 0 else B_BRICK
    if t == "nb":
        return B_HARIRI if k == 2 else B_BRICK     # round-arched heads with keystones at the middle floor
    return B_BRICK


def landmark_east_sheets(mesh, b, ctx, rng, vols):
    sp = EAST_SHEETS[b.ref]
    t = sp["terrace"]
    T = dict(EAST_TERRACES[t])
    T["trim"] = sp.get("trim", T["trim"])
    T["frame_d"] = 0.15 if T["reveal"] > 0.12 else 0.135   # band fronts: in front of the lit quads (0.12)
    T["tkey"] = t
    # storeys with a continuous sill course (the windows there get no sill of their own)
    T["courses"] = {2, 3} if t == "nb" else set(range(1, len(T["ys"]) - 1))
    stone = sp.get("lime") or ("east_sandstone" if t == "n" else None)
    det = mesh.detail
    v = vols[0]
    for extra in vols[1:]:
        landmark_default(mesh, b, ctx, rng, [extra])
    ys = T["ys"]
    yt = ys[-1]
    v.top = yt
    v.use = "apartment"
    v.style = "rowlime" if sp.get("lime") else ("brownstone" if t == "n" else "rowbrick")
    exclude = {b.ref}
    v.edges = east_sheets_party(v, ctx, exclude)
    rings_o = [offset_ring_var(rr, [-SHARED_INSET if f[2] else wall_out(yt) for f in fl]) for rr, fl in zip(v.rings, v.edges)]
    info = []
    for ri, (raw, out) in enumerate(zip(v.rings, rings_o)):
        n = len(raw)
        for i in range(n):
            a, bb = out[i], out[(i + 1) % n]
            L = dist(a, bb)
            if L < 0.05:
                continue
            party, nh, shared = v.edges[ri][i]
            info.append({"a": a, "b": bb, "L": L, "n": right_normal(raw[i], raw[(i + 1) % n]),
                         "mid": ((raw[i][0] + raw[(i + 1) % n][0]) / 2, (raw[i][1] + raw[(i + 1) % n][1]) / 2),
                         "party": party, "nh": nh, "outer": ri == 0})
    front = east_sheets_front(v, ctx, info)
    lay = east_sheets_layout(b, sp, T, front, ctx)
    tint = "facade_0"
    lr = random.Random(h32(b.ref + "|east-lit"))
    # ---- side and rear walls: plain brick on party walls, the brick band where exposed ----
    for e in info:
        if e is front["info"]:
            continue
        if e["party"]:
            mesh.wall("wall_brick", e["a"], e["b"], ys[0], yt)
            continue
        nb_ = 0 if e["L"] < 1.6 else max(1, round(e["L"] / 2.6))
        for k in range(len(ys) - 1):
            band = B_BRICK if k > 0 or t != "s" else B_BRICK_GROUND
            vb, vt = band_v(band)
            if nb_:
                mesh.wall(tint, e["a"], e["b"], ys[k], ys[k + 1], (0.0, float(nb_), vb, vt))
                light_windows(ctx, v, band, e["a"], e["b"], ys[k], ys[k + 1], nb_, e["n"], floor=k)
            else:
                mesh.wall(tint, e["a"], e["b"], ys[k], ys[k + 1], (BLANK_U[0], BLANK_U[1], vb, vt))
    # ---- the street front, storey by storey ----
    fa, feu, fL, fn = front["a"], front["eu"], front["L"], front["n"]
    door_c, door_hw = lay["door"] if lay["door"] else (None, 0)
    nk = len(ys) - 1
    sill_lines = []
    for k in range(nk):
        y0, y1 = ys[k], ys[k + 1]
        line = east_sheets_line(front, lay["bows"], k)
        for sg, bw, fi, glazed in line:
            s_base = None if bw else ((sg["p"][0] - fa[0]) * feu[0] + (sg["p"][1] - fa[1]) * feu[1])
            if t == "s" and k == 0 and bw is None:
                east_sheets_shop_storey(mesh, ctx, v, sg, s_base, y0, y1, lay, T, stone, lr)
                continue
            wins = []
            if bw is not None:
                if glazed:
                    w = min(T["win"][0] if stone else 0.88, sg["L"] * 0.72)
                    if t == "nb":
                        w = min(1.0, sg["L"] * 0.78)
                    wins.append((sg["L"] / 2, w))
            else:
                for c, w in lay["cols"]:
                    u = c - s_base
                    if not (w / 2 < u + 0.01 and u < sg["L"] - w / 2 + 0.01):
                        continue
                    if t == "n" and k == 1 and door_c is not None and abs(c - door_c) < 0.3:
                        continue                                     # the door takes this bay
                    if t == "n" and k == 0 and door_c is not None and abs(c - door_c) < 1.2:
                        continue                                     # under the stoop
                    wins.append((u, w))
            if stone and not (t == "s" and k == 0):
                ww = []
                for u, w in wins:
                    if k == 0 and t == "n":
                        bw_, bh, bs = T["base_win"]
                    elif k == 1 and t == "n":
                        bw_, bh, bs = T["parlour_win"]
                    else:
                        bw_, bh, bs = T["win"]
                    w2 = min(w, bw_)
                    ww.append((u, w2, y0 + bs, min(y0 + bs + bh, y1 - 0.35)))
                if k == 0 and t == "n":
                    east_sheets_rustic(mesh, sg, y0 + 0.15, y1, stone)
                east_sheets_flat_wall(mesh, ctx, v, sg, y0 + (0.0 if k else 0.0), y1, stone, ww, k, T,
                                      grille=(k == 0), rng=lr)
                for u, w2, gy0, gy1 in ww:
                    sill_lines.append(gy0)
            else:
                band = east_sheets_storey_band(t, k, nk)
                mat = "facade_deep" if (t == "nb" and k == 0) else tint
                east_sheets_band_wall(mesh, ctx, v, sg, y0, y1, band, mat, wins, k, T,
                                      grille=(t == "nb" and k <= 1))
        # bow floors and soffits where a bow starts above the ground
        for bw in lay["bows"]:
            if k == bw["k0"] and k > 0:
                east_sheets_corbel(mesh, bw, y0, T, fn)
    # ---- party-line strips: close the slot between two fronts, where the party walls showed ----
    for end, sgn in ((fa, -1.0), (row_off(fa, feu, fL), 1.0)):
        if any(e["party"] and (dist(e["a"], end) < 0.02 or dist(e["b"], end) < 0.02) for e in info if e is not front["info"]):
            p0 = row_off(end, fn, 0.006)
            p1 = row_off(p0, feu, sgn * (SHARED_INSET + 0.05))
            pa, pb = (p1, p0) if sgn < 0 else (p0, p1)
            mesh.wall(stone or "wall_brick", pa, pb, ys[0], T["cornice"][0])
    # ---- courses: a sill course at every upper storey, carried round the bows ----
    for k in sorted(T["courses"]):
        y0, y1 = ys[k], ys[k + 1]
        line = east_sheets_line(front, lay["bows"], k)
        if stone:
            if t == "s":
                sy = y0 + T["win"][2]
            elif k == 1:
                sy = y0 + T["parlour_win"][2]
            else:
                sy = y0 + T["win"][2]
        else:
            band = east_sheets_storey_band(t, k, nk)
            sy = y1 - (y1 - y0) * WINDOWS[band][0][3] / BAND_H
        thin = sp.get("flat_front")          # 475: "much thinner sill courses"
        east_sheets_moulding(det, T["trim"], line, sy - (0.07 if thin else 0.13), sy, 0.04 if thin else 0.09)
    if t == "nb":
        # thin sill course over the basement storey
        line = east_sheets_line(front, lay["bows"], 0)
        east_sheets_moulding(det, T["trim"], line, ys[1] - 0.1, ys[1], 0.07)
    if t == "n":
        # the water table over the rusticated basement
        line = east_sheets_line(front, lay["bows"], 0)
        east_sheets_moulding(mesh, T["trim"], line, ys[1] - 0.18, ys[1] + 0.02, 0.12, bottom=False)
    # ---- cornice ----
    cb, ct, lip = T["cornice"]
    top_line = east_sheets_line(front, lay["bows"], nk - 1)
    cmat = "blk_cornice_dark" if t == "nb" else T["trim"]
    if cb > yt + 0.01:
        for sg, *_ in top_line:
            mesh.wall(stone or "wall_brick", sg["p"], q_of(sg), yt, cb)
    east_sheets_moulding(mesh, cmat, top_line, cb, ct, lip)
    if t != "nb":
        bw_, bh, step = T["brackets"]
        east_sheets_moulding(det, cmat, top_line, cb - 0.12, cb, 0.12, top=False)   # bed moulding
        for sg, *_ in top_line:
            nbk = max(1, int(round(sg["L"] / step)))
            for j in range(nbk):
                row_console(det, cmat, row_off(sg["p"], sg["eu"], sg["L"] * (j + 0.5) / nbk), sg["eu"], sg["n"],
                            bw_, lip - 0.06, cb, bh)
        if sp.get("flat_front"):
            # 475: carved blocks between the top-floor openings, under the cornice (plain blocks)
            cols = sorted(c for c, w in lay["cols"])
            for c0, c1 in zip(cols, cols[1:]):
                row_block(det, T["trim"], row_off(fa, feu, (c0 + c1) / 2), feu, fn, 0.18, 0.1, cb - 0.62, cb - 0.12,
                          top=False, bottom=True)
    # ---- roof ----
    top = ct
    v.parapet = T.get("parapet", 0.6)
    v.cornice = False
    v.blk_off = True
    v.roof_mat = "east_roof"
    if T["roof"] == "mansard" and len(v.rings) == 1:
        v.mansard = T["mansard"]
        v.otype, v.ord = "row", {"nwin": 2 if not sp.get("flat_front") else 5}
        tm = mansard_top(mesh, v, rings_o, ct - 0.15, [front["info"]], ctx=ctx)
        v.otype = None
        if tm is not None:
            top = tm
            east_sheets_chimneys(mesh, v, info, ct, tm + 1.1, r=random.Random(h32(b.ref + "|ch")))
        else:
            build_flat_top(mesh, v, rings_o, yt, info, rng)
    else:
        build_flat_top(mesh, v, rings_o, yt, info, rng)
        top = max(top, yt + v.parapet)
        east_sheets_chimneys(mesh, v, info, yt, yt + v.parapet + 1.3, r=random.Random(h32(b.ref + "|ch")))
    if t == "s":
        # roof-edge railings along the front, behind the cornice
        ord_rail(mesh, row_off(fa, fn, lip - 0.2), row_off(row_off(fa, feu, fL), fn, lip - 0.2), h=0.95, base=ct, curb=False)
        top = max(top, ct + 0.95)
    # ---- bows: their caps under the cornice line, turrets on 468 ----
    for bw in lay["bows"]:
        ring = oriented(list(bw["pts"]), True)
        mesh.flat(cmat, [ring], ct, True)
        if sp.get("turrets"):
            # copper turret cap over each oriel, about 3 m above the parapet (facades.json 468)
            drum = ct + 0.9
            mesh.prism(cmat, ring, ct, drum)
            cap = offset_ring(ring, 0.12)
            mesh.flat("row_copper", [cap], drum, False)
            mesh.pyramid("row_copper", cap, drum, drum + 2.1)
            cx = sum(p[0] for p in ring) / len(ring)
            cy = sum(p[1] for p in ring) / len(ring)
            row_bar(det, "row_copper", (cx, drum + 2.0, -cy), (cx, drum + 2.6, -cy), 0.04)
            top = max(top, drum + 2.6)
    # ---- the entrance ----
    if lay["door"]:
        east_sheets_entrance(mesh, ctx, v, b, sp, T, front, lay, ys, stone, lr)
    if t == "s":
        east_sheets_ac(mesh, b, front, lay, ys, T)
    if t == "nb":
        east_sheets_ac(mesh, b, front, lay, ys, T)
    ctx.record(v.rings[0], 0.0, ct)
    return top


def east_sheets_rustic(mesh, sg, y0, y1, stone):
    """Rusticated basement: dark joints between the courses of the sandstone (detail tier)."""
    det = mesh.detail
    y = y0 + 0.3
    while y < y1 - 0.15:
        det.wall("east_sandstone_dk", row_off(sg["p"], sg["n"], 0.012), row_off(q_of(sg), sg["n"], 0.012), y, y + 0.035)
        y += 0.32


def east_sheets_corbel(mesh, bw, yb, T, nrm):
    """The sloped stone underside of an oriel that starts above the shop storey."""
    pts = bw["pts"]
    p0, p3 = pts[0], pts[-1]
    w = dist(p0, p3)
    eu = ((p3[0] - p0[0]) / w, (p3[1] - p0[1]) / w)
    drop = 0.7

    def chord(p):
        tt = (p[0] - p0[0]) * eu[0] + (p[1] - p0[1]) * eu[1]
        return row_off(p0, eu, tt)
    for s0, s1 in zip(pts, pts[1:]):
        row_face(mesh, T["trim"], [row_p3(s0, yb), row_p3(s1, yb), row_p3(chord(s1), yb - drop), row_p3(chord(s0), yb - drop)],
                 row_d3(right_normal(s0, s1), -1.0))


def east_sheets_shop_storey(mesh, ctx, v, sg, s_base, y0, y1, lay, T, stone, lr):
    """468-474's pale stone ground storey: shopfront glazing (the atlas storefront, its painted
    blank sign panel as the sign band), stone piers and a stone band course over it, the house
    door's bay in plain stone; a fabric awning or a blank blade sign on some shops."""
    det = mesh.detail
    p, eu, L, nrm = sg["p"], sg["eu"], sg["L"], sg["n"]
    pale = stone or T["trim"]
    vb, vt = band_v(B_SHOP)
    s = 0.0
    shops = []
    for a0, a1 in lay["shops"]:
        u0, u1 = max(0.0, a0 - s_base), min(L, a1 - s_base)
        if u1 - u0 < 1.0:
            continue
        shops.append((u0, u1))
    for u0, u1 in shops:
        if u0 > s + 0.005:
            mesh.wall(pale, row_off(p, eu, s), row_off(p, eu, u0), y0, y1)
        nb = max(1, round((u1 - u0) / 2.8))
        gt = y1 - 0.35
        mesh.wall("facade_0", row_off(p, eu, u0), row_off(p, eu, u1), y0, gt, (0.0, float(nb), vb, vt))
        mesh.wall(pale, row_off(p, eu, u0), row_off(p, eu, u1), gt, y1)
        s = u1
        # stone piers at either side
        for uu in (u0, u1):
            row_block(mesh, T["trim"], row_off(p, eu, uu), eu, nrm, 0.22, 0.14, y0, gt, top=False)
        # the lit shop interior behind the glass
        if ctx.lit is not None:
            on = EAST_SHOP_LIT[0] + lr.random() * 0.8
            _lit_quad(ctx, p, q_of(sg), nrm, 0.11, (u0 + 0.25) / L, (u1 - 0.25) / L, 0.5, gt - (gt - y0) * 11 / BAND_H - 0.05,
                      "lit_soft", [(on, EAST_SHOP_LIT[1] + lr.random() * 1.0)])
        # dark slim frames over the painted mullions (#2E2E2E), the transom and a kick plate
        W = LmbWall(p, q_of(sg), nrm)
        ytr = gt - (gt - y0) * 11 / BAND_H
        W.block(det, "blk_frame", u0 + 0.2, u1 - 0.2, ytr - 0.05, ytr + 0.03, 0.0, 0.135, "fud")
        W.block(det, "blk_frame", u0 + 0.2, u1 - 0.2, y0, 0.45, 0.0, 0.1, "fu")
        for j in range(1, nb * 2):
            uu = u0 + (u1 - u0) * j / (nb * 2)
            W.block(det, "blk_frame", uu - 0.03, uu + 0.03, 0.45, ytr - 0.05, 0.0, 0.135, "flr")
        kind = lr.random()
        if kind < 0.55:
            east_sheets_awning(mesh, p, eu, nrm, u0 + 0.25, u1 - 0.25, ytr + 0.1, lr)
        if kind > 0.35:
            # a blank blade sign on a bracket at the shop's end (no lettering)
            uu = u1 - 0.35 if lr.random() < 0.5 else u0 + 0.35
            sm = BLK_SIGNS[lr.randrange(len(BLK_SIGNS))]
            W.block(det, "ord_iron", uu - 0.02, uu + 0.02, ytr + 0.55, ytr + 0.6, 0.0, 0.8, "fud")
            W.block(mesh, sm, uu - 0.025, uu + 0.025, ytr - 0.35, ytr + 0.5, 0.2, 0.78, "fudlr")
    # stone band course over the storey (the second-floor sill course sits on it)
    if L > s + 0.005:
        mesh.wall(pale, row_off(p, eu, s), row_off(p, eu, L), y0, y1)
    row_ledge(mesh, T["trim"], p, q_of(sg), nrm, y1 - 0.12, y1 + 0.16, 0.2, top=False, bottom=True, ends=True)


def east_sheets_awning(mesh, p, eu, nrm, u0, u1, y1, lr):
    """A fabric shop awning (flat colour, no lettering): a sloped face and a valance."""
    mat = ("row_awning", "blk_sign_green", "blk_sign_red", "blk_sign_blue")[lr.randrange(4)]
    d, drop = 1.1, 0.55
    l, r = row_off(p, eu, u0), row_off(p, eu, u1)
    lo, ro = row_off(l, nrm, d), row_off(r, nrm, d)
    row_face(mesh, mat, [row_p3(l, y1), row_p3(r, y1), row_p3(ro, y1 - drop), row_p3(lo, y1 - drop)], row_d3(nrm, 1.0))
    row_face(mesh, mat, [row_p3(l, y1), row_p3(r, y1), row_p3(ro, y1 - drop), row_p3(lo, y1 - drop)], row_d3(nrm, -1.0))
    mesh.wall(mat, lo, ro, y1 - drop - 0.25, y1 - drop)
    row_face(mesh, mat, [row_p3(l, y1), row_p3(lo, y1 - drop), row_p3(lo, y1 - drop - 0.25)], row_d3((-eu[0], -eu[1])))
    row_face(mesh, mat, [row_p3(r, y1), row_p3(ro, y1 - drop), row_p3(ro, y1 - drop - 0.25)], row_d3(eu))


def east_sheets_entrance(mesh, ctx, v, b, sp, T, front, lay, ys, stone, lr):
    det = mesh.detail
    t = sp["terrace"]
    fa, feu, fn = front["a"], front["eu"], front["n"]
    dc, hw = lay["door"]
    c = row_off(fa, feu, dc)
    if t == "s":
        # the narrow house door beside the shop: dark leaf in a stone case, 2-4 steps (3 drawn)
        yf = 0.45
        h = 2.45
        tr = min(0.55, ys[1] - 0.6 - yf - h)
        row_door(mesh, ctx, v, c, feu, fn, yf, hw, h, tr, "case", "row_door_black", T["trim"], lr, head=ys[1])
        ord_stoop(mesh, c, feu, fn, yf, hw, mat=T["trim"], steps=3, rail=False, depth=0.9)
    elif t == "n":
        yf = ys[1]
        if lay.get("arch"):
            # 475: glazed lobby door set back in a round-arched stone opening, five steps
            h = 2.6
            row_door(mesh, ctx, v, c, feu, fn, yf, hw, h, 0.0, "arch", "glass_dark", T["trim"], lr, head=ys[2])
            D = ord_stoop(mesh, c, feu, fn, yf, hw, mat=T["trim"], steps=5, depth=1.65)
            # a dark fabric awning over the opening right of the arch (as seen from the street)
            right = (-fn[1], fn[0])
            cols = sorted(cc for cc, w in lay["cols"])
            i = cols.index(min(cols, key=lambda x: abs(x - dc)))
            j = i + (1 if right[0] * feu[0] + right[1] * feu[1] > 0 else -1)
            if 0 <= j < len(cols):
                ac = row_off(fa, feu, cols[j])
                y1 = ys[1] + T["parlour_win"][2] + T["parlour_win"][1] + 0.35
                east_sheets_awning(mesh, row_off(ac, feu, -0.75), feu, fn, 0.0, 1.5, y1, random.Random(1))
        else:
            h = 2.55
            tr = 0.5
            row_door(mesh, ctx, v, c, feu, fn, yf, hw, h, tr, "case", "blk_leaf", T["trim"], lr, head=ys[2])
            D = ord_stoop(mesh, c, feu, fn, yf, hw, mat=T["trim"], steps=6, depth=1.65)
        # planted forecourt: a railed sunken areaway on both sides of the stoop, low shrubs
        ra = 1.65
        L = front["L"]
        sw = hw + 0.32 + 0.25
        for t0, t1 in ((0.15, dc - sw), (dc + sw, L - 0.15)):
            if t1 - t0 < 0.6:
                continue
            pp, qq = row_off(row_off(fa, feu, t0), fn, ra), row_off(row_off(fa, feu, t1), fn, ra)
            ord_rail(mesh, pp, qq)
            row_face(mesh, "row_area", [row_p3(row_off(fa, feu, t0), 0.07), row_p3(row_off(fa, feu, t1), 0.07),
                                         row_p3(row_off(qq, fn, -0.1), 0.07), row_p3(row_off(pp, fn, -0.1), 0.07)], (0, 1, 0))
            for f in (0.25, 0.75):
                sc = row_off(row_off(fa, feu, t0 + (t1 - t0) * f), fn, ra - 0.4)
                mesh.box("row_shrub", sc, feu, min(0.45, (t1 - t0) * 0.18), 0.26, 0.0, 0.6, top_mat="row_shrub")
    else:
        # 531 Newbury: a flush grey-green metal service door with a small vision panel, two steps
        yf = 0.3
        W = LmbWall(fa, row_off(fa, feu, front["L"]), fn)
        W.block(mesh, "wall_brick", dc - hw - 0.05, dc + hw + 0.05, -0.2, yf + 2.25, 0.0, 0.02, "f")
        W.block(mesh, "blk_service", dc - hw, dc + hw, yf, yf + 2.15, 0.0, 0.06, "fudlr")
        W.block(mesh, "glass_dark", dc - 0.12, dc + 0.12, yf + 1.35, yf + 1.75, 0.06, 0.07, "f")
        W.frame(det, "east_frame_white", dc - hw, dc + hw, yf, yf + 2.15, 0.07, 0.1)
        for k, (d0, d1) in enumerate(((0.0, 0.7), (0.0, 0.35))):
            yy = yf * (k + 1) / 2
            W.block(mesh, T["trim"], dc - hw - 0.15, dc + hw + 0.15, -0.1, yy, d0, d1 if k == 0 else 0.35, "fulr")


def east_sheets_chimneys(mesh, v, info, y0, y1, r):
    """Chimney stacks on the party walls, with a cap and two pots (detail)."""
    for e in info:
        if not e["party"] or e["L"] < 6 or r.random() > 0.7:
            continue
        c = (e["mid"][0] - e["n"][0] * 0.6, e["mid"][1] - e["n"][1] * 0.6)
        c = row_off(c, ((e["b"][0] - e["a"][0]) / e["L"], (e["b"][1] - e["a"][1]) / e["L"]), (r.random() - 0.5) * e["L"] * 0.4)
        eu = ((e["b"][0] - e["a"][0]) / e["L"], (e["b"][1] - e["a"][1]) / e["L"])
        mesh.box("chimney", c, eu, 0.9, 0.35, y0, y1, top_mat="roof_dark")
        mesh.detail.box("chimney", c, eu, 1.0, 0.43, y1 - 0.2, y1, top_mat="roof_dark", bottom=True)
        for sg in (-1, 1):
            mesh.detail.box("row_pot", row_off(c, eu, sg * 0.42), eu, 0.12, 0.12, y1, y1 + 0.4, top_mat="roof_dark")


def east_sheets_ac(mesh, b, front, lay, ys, T):
    """Through-wall AC units at a few openings (the sheets: "at scattered openings"), seeded."""
    r = random.Random(h32(b.ref + "|ac"))
    fa, feu, fn = front["a"], front["eu"], front["n"]
    for c, w in lay["cols"]:
        for k in range(1, len(ys) - 1):
            if r.random() > 0.3:
                continue
            band = east_sheets_storey_band(T.get("tkey", "s"), k, 0) or B_BRICK
            sy = ys[k + 1] - (ys[k + 1] - ys[k]) * WINDOWS[band][0][3] / BAND_H
            W = LmbWall(fa, row_off(fa, feu, front["L"]), fn)
            W.block(mesh.detail, "east_ac", c - 0.32, c + 0.32, sy - 0.6, sy - 0.18, 0.0, 0.32, "fudlr")


# ---- east-sheets: registrations ----
LANDMARKS.update({k: "east_sheets" for k in EAST_SHEETS})
HEIGHT_OVERRIDES.update({
    "relation/9712512": 17.7 - 1.4,   # [13] 481 Comm Ave: 481-483 filed 5 floors + basement, 17.7 m (b5 8c, 8a #61; READ)
    "relation/9712513": 17.7 - 1.4,   # [15] 483 Comm Ave, the same filing
})
LANDMARK_FN.update({"east_sheets": landmark_east_sheets})


# ---- named-east ----
# Named buildings from Kenmore Square west to the Sert group that had no function of their own
# (survey b5 8a "Named buildings" and its corrections 7 and 8, 8c, 10): Hotel Commonwealth [70,
# 71], 536 Comm Ave "Charlesview" [78], the Yawkey Center [85], 580 Comm Ave [92], The Towers [94]
# and Phi Sig Kappa, 485-487 Comm Ave [20]. Each is built by build_volume (or the row type) with
# the generic facade pass left on, then given what the survey says it is recognised by. No name,
# sign or lettering on any of them. The colours reuse shared flat materials (slate, stone_cream,
# trim_stone, trim_white, trim_metal, roof_dark, wall_brick, roof_green), so nothing adds a draw call.
# [90] "Kenmore Tower" is left as it is: the survey flags its geometry as maybe another building's.

def named_east_build(mesh, b, v, ctx, rng):
    """build_volume for one of these with the generic facade pass still on (build_volume leaves
    that pass out for a landmark's volume, so the claim is lifted for the call)."""
    exclude = {b.ref} | {f"{p['type']}/{p['id']}" for p in b.parts}
    kind = LANDMARKS.pop(b.ref, None)
    try:
        return build_volume(mesh, v, ctx, exclude, rng)
    finally:
        if kind is not None:
            LANDMARKS[b.ref] = kind


def named_east_clone(v, **kw):
    nv = Volume.__new__(Volume)
    nv.__dict__.update(v.__dict__)
    nv.__dict__.update(kw)
    return nv


def named_east_walls(v):
    """After build_volume: the walls it drew for v (a, b on the wall face, outward n, unit eu,
    length L, raw midpoint, party, shared, outer, painted bays nb), its storey lines and eave."""
    _, _, bay, _, _, _ = facade_mats(v)
    y_eave = v.top + roof_up(v.top)
    ys = storey_lines(v, v.base - 0.3 if v.base > 0.5 else -0.2, y_eave)
    out = []
    for ri, (raw, fl) in enumerate(zip(v.rings, v.edges)):
        ro = offset_ring_var(raw, [-SHARED_INSET if f[2] else wall_out(v.top) for f in fl])
        n = len(raw)
        for i in range(n):
            a, b = ro[i], ro[(i + 1) % n]
            L = dist(a, b)
            if L < 0.05:
                continue
            ra, rb = raw[i], raw[(i + 1) % n]
            out.append({"a": a, "b": b, "L": L, "n": right_normal(ra, rb), "eu": ((b[0] - a[0]) / L, (b[1] - a[1]) / L),
                        "mid": ((ra[0] + rb[0]) / 2, (ra[1] + rb[1]) / 2), "party": fl[i][0], "shared": fl[i][2],
                        "outer": ri == 0, "i": i, "nb": 0 if L < bay * 0.55 else max(1, round(L / bay))})
    return out, ys, y_eave


def named_east_open(ctx, b, e, d=4.0):
    """True when nothing of another building stands within d m in front of wall e."""
    exclude = {b.ref} | {f"{p['type']}/{p['id']}" for p in b.parts}
    for t in (0.25, 0.5, 0.75):
        p = (e["a"][0] + (e["b"][0] - e["a"][0]) * t + e["n"][0] * d, e["a"][1] + (e["b"][1] - e["a"][1]) * t + e["n"][1] * d)
        if ctx.footprint_at(p, exclude):
            return False
    return True


def named_east_face(mesh, mat, pts, want):
    """A planar polygon of 3D points facing the 3D direction `want` (either winding given)."""
    nx = ny = nz = 0.0
    for i in range(len(pts)):
        x1, y1, z1 = pts[i]
        x2, y2, z2 = pts[(i + 1) % len(pts)]
        nx += (y1 - y2) * (z1 + z2)
        ny += (z1 - z2) * (x1 + x2)
        nz += (x1 - x2) * (y1 + y2)
    mesh.face(mat, pts if nx * want[0] + ny * want[1] + nz * want[2] >= 0 else pts[::-1])


def named_east_wp(e, u, y, d):
    """3D point on wall e: u m along it from its middle, y up, d m out from the wall face."""
    c = ((e["a"][0] + e["b"][0]) / 2, (e["a"][1] + e["b"][1]) / 2)
    return (c[0] + e["eu"][0] * u + e["n"][0] * d, y, -(c[1] + e["eu"][1] * u + e["n"][1] * d))


def named_east_profile(mesh, e, uc, y0, prof, d0, d1, mat, cap_mat=None, cap=0.0, lip=0.0, sides=True):
    """A slab standing on wall e between depths d0 and d1 (d0 < d1, from the wall face), whose top
    outline is the profile prof (a list of (u, h): u along the wall from uc, h above y0, u rising,
    h = 0 at both ends). Drawn as vertical strips so the outline may be any single-valued shape.
    With cap > 0 a coping `cap` thick (cap_mat) runs along the outline, `lip` proud front and back."""
    out3 = (e["n"][0], 0.0, -e["n"][1])
    back3 = (-out3[0], 0.0, -out3[2])
    eu3 = (e["eu"][0], 0.0, -e["eu"][1])
    P = lambda u, h, d: named_east_wp(e, uc + u, y0 + h, d)
    for (u0, h0), (u1, h1) in zip(prof, prof[1:]):
        if u1 - u0 > 1e-4:
            named_east_face(mesh, mat, [P(u0, 0, d1), P(u1, 0, d1), P(u1, h1, d1), P(u0, h0, d1)], out3)
            named_east_face(mesh, mat, [P(u0, 0, d0), P(u1, 0, d0), P(u1, h1, d0), P(u0, h0, d0)], back3)
            if cap <= 0:
                named_east_face(mesh, mat, [P(u0, h0, d0), P(u1, h1, d0), P(u1, h1, d1), P(u0, h0, d1)], (0.0, 1.0, 0.0))
        elif sides and abs(h1 - h0) > 1e-4:
            s = 1.0 if u0 > 0 else -1.0      # a vertical step of the outline faces away from the middle
            named_east_face(mesh, mat, [P(u0, min(h0, h1), d0), P(u0, min(h0, h1), d1), P(u0, max(h0, h1), d1),
                                        P(u0, max(h0, h1), d0)], (eu3[0] * s, 0.0, eu3[2] * s))
    if cap <= 0:
        return
    for (u0, h0), (u1, h1) in zip(prof, prof[1:]):
        L = math.hypot(u1 - u0, h1 - h0)
        if L < 1e-4:
            continue
        nu, nh = (h0 - h1) / L, (u1 - u0) / L          # outward normal of the outline (left of travel, u rising)
        q0, q1 = (u0 + nu * cap, h0 + nh * cap), (u1 + nu * cap, h1 + nh * cap)
        a0, a1 = d0 - lip, d1 + lip
        named_east_face(mesh, cap_mat, [P(u0, h0, a1), P(u1, h1, a1), P(q1[0], q1[1], a1), P(q0[0], q0[1], a1)], out3)
        named_east_face(mesh, cap_mat, [P(u0, h0, a0), P(u1, h1, a0), P(q1[0], q1[1], a0), P(q0[0], q0[1], a0)], back3)
        named_east_face(mesh, cap_mat, [P(q0[0], q0[1], a0), P(q1[0], q1[1], a0), P(q1[0], q1[1], a1), P(q0[0], q0[1], a1)],
                        (eu3[0] * nu, nh, eu3[2] * nu))
        if lip > 0:
            named_east_face(mesh, cap_mat, [P(u0, h0, a0), P(u1, h1, a0), P(u1, h1, a1), P(u0, h0, a1)],
                            (-eu3[0] * nu, -nh, -eu3[2] * nu))


def named_east_arc(cu, ch, r, a0, a1, k):
    """Points (u, h) on a circle round (cu, ch), angles a0 -> a1 (degrees), k chords."""
    return [(cu + r * math.cos(math.radians(a0 + (a1 - a0) * j / k)), ch + r * math.sin(math.radians(a0 + (a1 - a0) * j / k)))
            for j in range(k + 1)]


def named_east_mirror(half):
    """A symmetric outline from its left half ((u <= 0, h) points, left to right)."""
    right = [(-u, h) for u, h in reversed(half)]
    if abs(half[-1][0]) < 1e-6:
        right = right[1:]
    return half + right


# ---- Hotel Commonwealth, 500 Comm Ave (rows 70 and 71) ----
NAMED_EAST_HOTEL = {
    # OSM id -> (eave m, mansard rise m, storeys under the eave), all ESTIMATE from the survey's
    # ladder (b5 8a): [70] 22.0 m on the square = B+6: a tall glazed ground storey, four brick
    # floors and the mansard; [71] the wing west, 15.8 m = B+4, steps down away from the square.
    "way/29650741": (17.6, 3.7, 5),
    "way/93458629": (11.6, 3.5, 3),
}
NAMED_EAST_HOTEL_BAY = 3.4     # m: one bay of B_HOTEL's paired sashes; one false dormer over each
NAMED_EAST_HOTEL_SLOPE = 1.5   # m: how far the mansard's slopes lean in (ESTIMATE)


def named_east_mansard(mesh, b, ctx, v, walls, y0, rise):
    """A slate mansard on the cornice of v (its inner parapet line), with a FALSE dormer over every
    window bay of the open street walls: a cast-stone box with a pediment and a blind slate panel
    in a moulded frame, never glazed or lit (b5 8a). Returns the top."""
    raw = v.rings[0]
    flags = v.edges[0]
    d = NAMED_EAST_HOTEL_SLOPE
    if not inset_ok(raw, offset_ring(raw, -d)):
        d = 0.8
        if not inset_ok(raw, offset_ring(raw, -d)):
            return y0
    inset = offset_ring_var(raw, [0.0 if f[2] else -d for f in flags])
    n = len(raw)
    y1 = y0 + rise
    for i in range(n):
        j = (i + 1) % n
        if dist(raw[i], raw[j]) < 0.05:
            continue
        if flags[i][2]:
            mesh.wall("wall_brick", raw[i], raw[j], y0, y1)
            continue
        mesh.face("slate", [(raw[i][0], y0, -raw[i][1]), (raw[j][0], y0, -raw[j][1]),
                            (inset[j][0], y1, -inset[j][1]), (inset[i][0], y1, -inset[i][1])])
    mesh.flat("roof_dark", [oriented(inset, True)], y1, True)
    for i in range(n):           # a thin metal cap along the top edge of every slope
        j = (i + 1) % n
        if not flags[i][2] and dist(inset[i], inset[j]) > 0.3:
            nrm = right_normal(inset[i], inset[j])
            blk_slab(mesh.detail, "trim_metal", inset[i], inset[j], nrm, y1 - 0.08, y1 + 0.06, 0.06, ends=False)
    dm = mesh.detail
    hw, yb, yt = 0.72, y0 + 0.2, y0 + rise * 0.74
    f0 = 0.22                     # the dormer front, in from the cornice line (m)
    for e in walls:
        if not e["outer"] or e["party"] or e["nb"] < 2 or e["L"] < 6.0 or not named_east_open(ctx, b, e):
            continue
        ra, rb = raw[e["i"]], raw[(e["i"] + 1) % n]
        L = dist(ra, rb)
        eu = ((rb[0] - ra[0]) / L, (rb[1] - ra[1]) / L)
        nrm = e["n"]
        for k in range(e["nb"]):
            t = (k + 0.5) / e["nb"]
            base = (ra[0] + (rb[0] - ra[0]) * t, ra[1] + (rb[1] - ra[1]) * t)
            if L * min(t, 1 - t) < hw + d + 0.3:
                continue                                 # clear of the hips at the corners
            fr = (base[0] - nrm[0] * f0, base[1] - nrm[1] * f0)
            bk = (base[0] - nrm[0] * (d + 0.05), base[1] - nrm[1] * (d + 0.05))
            cc = ((fr[0] + bk[0]) / 2, (fr[1] + bk[1]) / 2)
            mesh.box("stone_cream", cc, eu, hw, dist(fr, bk) / 2, yb, yt, top_mat="slate")
            # the pediment: a cast triangle on the front, slate slopes back into the mansard
            pk = yt + 0.46
            fl, frt = (fr[0] - eu[0] * (hw + 0.08), fr[1] - eu[1] * (hw + 0.08)), (fr[0] + eu[0] * (hw + 0.08), fr[1] + eu[1] * (hw + 0.08))
            out3 = (nrm[0], 0.0, -nrm[1])
            fo = lambda p, o=0.04: (p[0] + nrm[0] * o, p[1] + nrm[1] * o)
            named_east_face(mesh, "stone_cream", [(fo(fl)[0], yt, -fo(fl)[1]), (fo(frt)[0], yt, -fo(frt)[1]), (fo(fr)[0], pk, -fo(fr)[1])], out3)
            for s, side in ((-1, fl), (1, frt)):
                sb = (side[0] - nrm[0] * (d - f0), side[1] - nrm[1] * (d - f0))
                ab = (fr[0] - nrm[0] * (d - f0), fr[1] - nrm[1] * (d - f0))
                named_east_face(mesh, "slate", [(fo(side, 0.08)[0], yt - 0.03, -fo(side, 0.08)[1]), (fo(fr, 0.08)[0], pk + 0.03, -fo(fr, 0.08)[1]),
                                                (ab[0], pk + 0.03, -ab[1]), (sb[0], yt - 0.03, -sb[1])], (eu[0] * s, 1.0, -eu[1] * s))
            # the blind panel in its frame (detail): a false dormer has no window behind it
            pa, pb = (fr[0] - eu[0] * hw * 0.62, fr[1] - eu[1] * hw * 0.62), (fr[0] + eu[0] * hw * 0.62, fr[1] + eu[1] * hw * 0.62)
            py0, py1 = yb + 0.35, yt - 0.22
            blk_slab(dm, "roof_dark", pa, pb, nrm, py0, py1, 0.02, ends=False, top=False)
            for (p, q, z0, z1) in ((pa, pb, py0 - 0.09, py0), (pa, pb, py1, py1 + 0.09)):
                blk_slab(dm, "stone_cream", (p[0] - eu[0] * 0.09, p[1] - eu[1] * 0.09), (q[0] + eu[0] * 0.09, q[1] + eu[1] * 0.09),
                         nrm, z0, z1, 0.06, ends=True, bottom=True)
            for p in (pa, pb):
                s = -1 if p is pa else 1
                blk_slab(dm, "stone_cream", p, (p[0] + eu[0] * 0.09 * s, p[1] + eu[1] * 0.09 * s), nrm, py0, py1, 0.06, top=False)
    return y1


def named_east_modillions(dm, v, walls, y_soffit, lip):
    """Cast modillions in one unbroken run of identical units under the cornice soffit of every
    open outer wall (the hotel's cast-fibreglass ornament: crisp, repetitive, identical)."""
    for e in walls:
        if not e["outer"] or e["party"] or e["L"] < 2.0:
            continue
        m = max(2, int(e["L"] / 0.75))
        for k in range(m):
            t = (k + 0.5) / m
            c = blk_at(e["a"], e["b"], t, e["n"])
            p = (c[0] - e["eu"][0] * 0.07, c[1] - e["eu"][1] * 0.07)
            q = (c[0] + e["eu"][0] * 0.07, c[1] + e["eu"][1] * 0.07)
            blk_slab(dm, "stone_cream", p, q, e["n"], y_soffit - 0.2, y_soffit, lip * 0.8, top=False, bottom=True)


def landmark_named_east_hotel(mesh, b, ctx, rng, vols):
    """Hotel Commonwealth, 500 Comm Ave (Ahearn Schopfer, 2003-04; rows 70 and 71, b5 8a and 8c):
    red brick with cast trim over a glazed retail and hotel base with a canopy, a slate mansard
    with FALSE dormers, and its ornament in crisp identical cast units: a cornice on an unbroken run
    of identical modillions and an identical blind dormer over every window bay. The block on the
    square [70] and the lower wing [71] step down away from the square (storey counts are the
    ladder's ESTIMATE). No name, sign or lettering anywhere."""
    eave, rise, n = NAMED_EAST_HOTEL[b.ref]
    top = 0.0
    for vi, v in enumerate(vols):
        v.style = "brick"
        v.bands = (B_HOTEL, B_SHOP, NAMED_EAST_HOTEL_BAY)
        v.levels = n
        v.top = eave - roof_up(eave)
        v.roof = "flat"
        v.parapet = 0.6
        v.cornice = True
        v.lip, v.cornice_h = 0.45, 0.5
        v.mech = v.chimneys = v.bays = v.stoop = False
        v.canopy = True
        top = max(top, named_east_build(mesh, b, v, ctx, rng))
        if vi or len(v.rings) != 1:
            continue
        walls, ys, y_eave = named_east_walls(v)
        y_top = y_eave + v.parapet
        named_east_modillions(mesh.detail, v, walls, y_top - v.cornice_h, v.lip)
        top = max(top, named_east_mansard(mesh, b, ctx, v, walls, y_top, rise))
    return top


# ---- 536 Comm Ave, "Charlesview" (row 78, b5 8a correction 7) ----
NAMED_EAST_CV_LEVELS = 8       # B+8 (ESTIMATE: 26.2 m = 9 levels with the basement, b5 8a ladder)
NAMED_EAST_CV_PARAPET = 1.1    # m: the plain parapet (no classical cornice on a Jacobethan front)
# The shaped parapet's centre gable on the Comm Ave front (ESTIMATE from style): its left half
# as (u, h) from the middle and the parapet top: a scrolled shoulder, a step, a neck and a round head.
NAMED_EAST_CV_GABLE = named_east_mirror([(-2.8, 0.0), (-2.8, 0.45)] + named_east_arc(-2.05, 0.45, 0.75, 0, 90, 4)[1:]
                                        + [(-1.3, 1.2), (-1.3, 1.5)] + named_east_arc(0.0, 1.5, 1.3, 180, 90, 6))
NAMED_EAST_CV_GABLE = [(1.3 * u, 1.3 * h) for u, h in NAMED_EAST_CV_GABLE]   # 7.3 m wide, 3.6 m high (ESTIMATE)


def named_east_tudor(hw, spring, rise):
    """The head of a flattened Tudor (four-centred) arch: (u, h) from -hw to hw, its haunches
    quarter-round (radius 0.35 hw) and its two flatter arms meeting in a point."""
    r1 = 0.35 * hw
    pts = [(-hw + r1 + r1 * math.cos(math.radians(a)), spring + r1 * math.sin(math.radians(a))) for a in (180, 165, 150, 135, 120)]
    pts.append((0.0, spring + rise))
    return pts + [(-u, h) for u, h in reversed(pts[:-1])]


def named_east_tudor_door(mesh, e, y_floor, hw=0.8, spring=2.3, rise=0.55, ow=1.4, oh=3.45):
    """One pale stone entrance surround (b5 8a: "one stone entrance surround") on wall e at its
    middle: a plate round a flattened Tudor-arched opening, a square label over it with drops, the
    panelled leaf in the opening and a granite step."""
    dm = mesh.detail
    head = named_east_tudor(hw, spring, rise)
    P = lambda u, h, d: named_east_wp(e, u, y_floor + h, d)
    out3 = (e["n"][0], 0.0, -e["n"][1])
    eu3 = (e["eu"][0], 0.0, -e["eu"][1])
    D, Dl = BLK_PROUD, 0.13
    # the plate: full height beside the opening, over the arch above it (vertical strips)
    for u0, u1 in ((-ow, -hw), (hw, ow)):
        named_east_face(mesh, "trim_stone", [P(u0, -0.2, D), P(u1, -0.2, D), P(u1, oh, D), P(u0, oh, D)], out3)
    for (u0, h0), (u1, h1) in zip(head, head[1:]):
        named_east_face(mesh, "trim_stone", [P(u0, h0, D), P(u1, h1, D), P(u1, oh, D), P(u0, oh, D)], out3)
    for s in (-1, 1):
        named_east_face(mesh, "trim_stone", [P(s * ow, -0.2, 0), P(s * ow, -0.2, D), P(s * ow, oh, D), P(s * ow, oh, 0)],
                        (eu3[0] * s, 0.0, eu3[2] * s))
        named_east_face(mesh, "trim_stone", [P(s * hw, 0.0, Dl), P(s * hw, 0.0, D), P(s * hw, spring, D), P(s * hw, spring, Dl)],
                        (-eu3[0] * s, 0.0, -eu3[2] * s))
    named_east_face(mesh, "trim_stone", [P(-ow, oh, 0), P(ow, oh, 0), P(ow, oh, D), P(-ow, oh, D)], (0.0, 1.0, 0.0))
    for (u0, h0), (u1, h1) in zip(head, head[1:]):     # the arch's soffit
        named_east_face(mesh, "trim_stone", [P(u0, h0, Dl), P(u1, h1, Dl), P(u1, h1, D), P(u0, h0, D)], (0.0, -1.0, 0.0))
    # the leaf in the opening, a pair of boards with a meeting stile
    named_east_face(dm, "blk_leaf", [P(-hw, 0.0, Dl), P(hw, 0.0, Dl), P(hw, spring, Dl), P(-hw, spring, Dl)], out3)
    for (u0, h0), (u1, h1) in zip(head, head[1:]):
        named_east_face(dm, "blk_leaf", [P(u0, spring, Dl), P(u1, spring, Dl), P(u1, h1, Dl), P(u0, h0, Dl)], out3)
    blk_post(dm, "trim_metal", e["a"], e["b"], 0.5, e["n"], 0.025, y_floor + 0.05, y_floor + spring + rise - 0.12, Dl + 0.006)
    # the square label (hood mould) over the plate, its drops, and a step at the door
    blk_slab(mesh, "trim_stone", blk_at(e["a"], e["b"], 0.5 - (ow + 0.12) / e["L"], e["n"]), blk_at(e["a"], e["b"], 0.5 + (ow + 0.12) / e["L"], e["n"]),
             e["n"], y_floor + oh, y_floor + oh + 0.2, D + 0.08, bottom=True)
    for s in (-1, 1):
        u = s * (ow + 0.02)
        p = blk_at(e["a"], e["b"], 0.5 + (u - 0.1) / e["L"], e["n"])
        q = blk_at(e["a"], e["b"], 0.5 + (u + 0.1) / e["L"], e["n"])
        blk_slab(dm, "trim_stone", p, q, e["n"], y_floor + oh - 0.45, y_floor + oh, D + 0.05, top=False, bottom=True)
    blk_steps(mesh, e["a"], e["b"], e["n"], 0.5, hw + 0.35, 1, rise=0.14, tread=0.4)


def named_east_labels(dm, e, ys, bands, k0=1):
    """Jacobethan label moulds: a stone hood over every painted window of the storeys from k0 up,
    with short drops at its ends, round the band's own window rectangles."""
    a, b, nrm, nb = e["a"], e["b"], e["n"], e["nb"]
    for k in range(k0, len(ys) - 1):
        band = bands[k]
        rects = WINDOWS.get(band)
        if not rects or band in CURTAIN_BANDS or nb < 1:
            continue
        h = ys[k + 1] - ys[k]
        for i in range(nb):
            for (x0, py0, x1, py1) in rects:
                fw = 3
                yh = ys[k + 1] - h * (py0 - fw) / BAND_H
                yl = yh + h * 5 / BAND_H + 0.03
                p = blk_at(a, b, (i + (x0 - fw - 5) / TEX_W) / nb, nrm)
                q = blk_at(a, b, (i + (x1 + fw + 5) / TEX_W) / nb, nrm)
                blk_slab(dm, "trim_stone", p, q, nrm, yh, yl, 0.1, bottom=True)
                for x in (x0 - fw - 5, x1 + fw + 1):
                    p = blk_at(a, b, (i + x / TEX_W) / nb, nrm)
                    q = blk_at(a, b, (i + (x + 4) / TEX_W) / nb, nrm)
                    blk_slab(dm, "trim_stone", p, q, nrm, yh - 0.34, yh, 0.08, top=False, bottom=True)


def landmark_named_east_charlesview(mesh, b, ctx, rng, vols):
    """536 Comm Ave, "Charlesview" (c.1910 Jacobethan apartment house; row 78, b5 8a correction 7;
    NOT the Charlesview at 534 Beacon St). Red brick with pale stone: string courses (BLK_NOTES), a
    plain parapet with a shaped centre gable on the Comm Ave front instead of a cornice, square-
    headed openings under stone label moulds, and one stone entrance surround with a flattened
    Tudor arch. B+8 (ESTIMATE). Whether 536 Comm and 534 Beacon are one block is NOT RESOLVED and
    not modelled."""
    top = 0.0
    for vi, v in enumerate(vols):
        v.levels = NAMED_EAST_CV_LEVELS
        v.cornice = False
        v.parapet = NAMED_EAST_CV_PARAPET
        top = max(top, named_east_build(mesh, b, v, ctx, rng))
        if vi:
            continue
        walls, ys, y_eave = named_east_walls(v)
        open_ = [e for e in walls if e["outer"] and not e["party"] and e["L"] > 6.0]
        if not open_:
            continue
        front = max(open_, key=lambda e: e["n"][1])          # the north face, on Comm Ave
        upper, ground, _, _, _, _ = facade_mats(v)
        bands = [ground if k == 0 else upper for k in range(len(ys) - 1)]
        named_east_labels(mesh.detail, front, ys, bands)
        named_east_tudor_door(mesh, front, 0.0)
        y_par = y_eave + v.parapet
        named_east_profile(mesh, front, 0.0, y_par - 0.02, NAMED_EAST_CV_GABLE, -0.3, 0.0, "wall_brick",
                           cap_mat="trim_stone", cap=0.16, lip=0.05)
        top = max(top, y_par + max(h for _, h in NAMED_EAST_CV_GABLE) + 0.16)
    return top


# ---- Yawkey Center for Student Services, 100 Bay State Rd (row 85) ----
NAMED_EAST_YAWKEY_WING = 9.0   # m: depth of the low Bay State Rd wing under the terrace (ESTIMATE)
NAMED_EAST_YAWKEY_LEVELS = 6   # "6 + full basement" (BU), the survey's reconciliation


def named_east_clip(ring, o, nrm, d):
    """The part of a ring where (p - o) . nrm >= d (one half-plane, Sutherland-Hodgman)."""
    def f(p):
        return (p[0] - o[0]) * nrm[0] + (p[1] - o[1]) * nrm[1] - d
    out = []
    n = len(ring)
    for i in range(n):
        p, q = ring[i], ring[(i + 1) % n]
        fp, fq = f(p), f(q)
        if fp >= 0:
            out.append(p)
        if (fp >= 0) != (fq >= 0):
            t = fp / (fp - fq)
            out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
    return out


def landmark_named_east_yawkey(mesh, b, ctx, rng, vols):
    """Yawkey Center for Student Services (Bruner/Cott, 2012; row 85, b5 8a and 10): brick, cast
    stone and zinc; a hinge between scales whose massing visibly steps: a low wing on the Bay State
    Rd front carrying the green-roof terrace that faces the river, behind it the main block of six
    storeys over the basement (the survey's reconciliation of BU's "6 + basement" and the
    architect's "4 over a basement"), its top storey clad in zinc panels (ESTIMATE where). The
    ground storey is cast stone and glass at pavement level, lit late for the late-night dining.
    Which part is the wing, and its depth, are ESTIMATE."""
    top = 0.0
    for vi, v in enumerate(vols):
        v.style = "brick"
        v.bands = (B_PHOTONICS, B_QUESTROM_BASE, 3.0)
        v.cornice = False
        v.parapet = 0.9
        v.library_floors = (0,)            # the ground storey's dining stays lit late
        if vi or len(v.rings) != 1:
            top = max(top, named_east_build(mesh, b, v, ctx, rng))
            continue
        ring = v.rings[0]
        n = len(ring)
        edges = [(ring[i], ring[(i + 1) % n]) for i in range(n)]
        fa, fb = max((ed for ed in edges if right_normal(*ed)[1] > 0.7), key=lambda ed: dist(*ed))   # the Bay State Rd face
        nn = right_normal(fa, fb)
        wing = clean_ring(named_east_clip(ring, fa, nn, -NAMED_EAST_YAWKEY_WING))
        main = clean_ring(named_east_clip(ring, fa, (-nn[0], -nn[1]), NAMED_EAST_YAWKEY_WING))
        vm = named_east_clone(v, levels=NAMED_EAST_YAWKEY_LEVELS, top_band=B_METAL)
        if len(wing) < 3 or len(main) < 3:
            top = max(top, named_east_build(mesh, b, vm, ctx, rng))
            continue
        vm.rings = [oriented(main, True)]
        ys = storey_lines(vm, -0.2, vm.top + roof_up(vm.top))
        y_w = ys[2]                         # the terrace at the main block's third floor
        vw = named_east_clone(v, rings=[oriented(wing, True)], levels=2, top=y_w - roof_up(y_w), top_band=None,
                              terrace=True, rail=True, parapet=0.35, mech=False)
        top = max(top, named_east_build(mesh, b, vm, ctx, rng))
        top = max(top, named_east_build(mesh, b, vw, ctx, rng))
        # zinc: a standing-seam rib at every bay of the top storey's open walls and a drip under it (detail)
        walls, ys, y_eave = named_east_walls(vm)
        for e in walls:
            if not e["outer"] or e["party"] or e["nb"] < 1:
                continue
            for i in range(e["nb"] + 1):
                blk_post(mesh.detail, "trim_metal", e["a"], e["b"], min(max(i / e["nb"], 0.03 / e["L"]), 1 - 0.03 / e["L"]),
                         e["n"], 0.03, ys[-2], ys[-1], 0.07)
            blk_slab(mesh.detail, "trim_metal", e["a"], e["b"], e["n"], ys[-2] - 0.12, ys[-2] + 0.04, 0.09, ends=False, bottom=True)
    return top


# ---- 580 Comm Ave (row 92, b5 8a correction 8) ----
def landmark_named_east_580(mesh, b, ctx, rng, vols):
    """580 Comm Ave (2004; B+11, 116 ft; graduate housing over retail; no name, no architect in
    BU's filings; row 92, b5 8a correction 8 and 10): a modern mass, a glazed commercial ground
    floor and ten repetitive floors, flat-topped with a plain coping, no classical cornice. Its
    cladding is NOT RESOLVED, so the floors keep the generic brick of the type."""
    top = 0.0
    for v in vols:
        v.style = "brick"
        v.bands = (B_BRICK, B_SHOP, 2.9)
        v.levels = 11
        v.cornice = False
        v.parapet = 0.9
        v.canopy = False
        top = max(top, named_east_build(mesh, b, v, ctx, rng))
    return top


# ---- The Towers, 140 Bay State Rd (row 94) ----
NAMED_EAST_TOWERS_LEVELS = 9   # B+9 filed (1958), 79 ft 2 in: nine storeys over the basement


def landmark_named_east_towers(mesh, b, ctx, rng, vols):
    """The Towers, 140 Bay State Rd (1958, B+9, 79 ft 2 in; row 94, b5 8a and 10): literally
    multiple towers on a shared base (READ): OSM's two nine-storey parts at one filed height
    (ESTIMATE equal wings) and the one-storey part between them as the base, glazed, with the
    entrance and a flat canopy on Bay State Rd. Flat roofs behind a plain coping (no mansard,
    stoop or chimneys: the Bay State Rd row-house rule does not fit a 1958 slab). The buff brick
    stays the existing style's; the towers' number, origin and materials are NOT RESOLVED."""
    top = 0.0
    for v in vols:
        v.roof = "flat"
        v.stoop = v.chimneys = v.bays = False
        v.cornice = False
        v.parapet = 0.7
        tower = v.top > 8.0
        if tower:
            v.levels = NAMED_EAST_TOWERS_LEVELS
            v.mech = True
        else:
            v.style = "buff"
            v.bands = (B_BUFF, B_LOBBY, 3.0)
            v.levels = 1
            v.mech = False
            v.door = False
            v.parapet = 0.5
        top = max(top, named_east_build(mesh, b, v, ctx, rng))
        if tower:
            continue
        walls, ys, y_eave = named_east_walls(v)
        north = [e for e in walls if e["outer"] and not e["party"] and e["n"][1] > 0.7 and e["L"] > 6.0]
        if north:
            e = max(north, key=lambda e: e["L"])
            add_door(mesh, v, e, 0.0, "big", rng, canopy=True)
    return top


# ---- Phi Sig Kappa, 485-487 Comm Ave (row 20, b5 8c) ----
# The Dutch gable over the front (left half, (u, h) from the middle and the cornice top): scrolled
# shoulders, a step, a neck with a second smaller scroll and a pediment at the head. Its rise,
# 3.4 m, is the survey's "2.5 to 4 m of gable above the tagged 12.0 m" (ESTIMATE).
NAMED_EAST_PSK_GABLE = named_east_mirror([(-3.9, 0.0), (-3.9, 0.35)] + named_east_arc(-3.05, 0.35, 0.85, 0, 90, 4)[1:]
                                         + [(-2.2, 1.2), (-2.2, 1.95)] + named_east_arc(-1.75, 1.95, 0.45, 0, 90, 3)[1:]
                                         + [(-1.35, 2.4), (-1.35, 2.7), (0.0, 3.4)])


def landmark_named_east_phisig(mesh, b, ctx, rng, vols):
    """Phi Sig Kappa, 485-487 Comm Ave (MIT's chapter; R. Clipston Sturgis, 1897; row 20, b5 8c):
    a paired dwelling reading as ONE grand house, Anglo-Dutch: a flat red brick front (no bow) with
    white limestone trim and WHITE-painted sash, and a Dutch gable above the cornice at the tagged
    12.0 m (the survey: trust 12.0 m for the cornice and add the gable above). The house itself is
    the row type's (raised basement, stoop, railed areaway, door case, cornice); the storey count
    is NOT RESOLVED and stays the row type's."""
    top = 0.0
    for vi, v in enumerate(vols):
        r = random.Random(h32(b.ref + "|ord"))
        v.otype, v.ord = "row", {}
        v.front_street = None
        v.mech = False
        ord_conf_row(b, v, r, ring_centroid(b.rings_ll[0][0]))
        o = v.ord
        o["gable"] = False          # the Dutch gable below instead of the type's stepped one
        o["shop"] = False
        o["bow_share"] = 0.0        # a flat front
        o["body"] = o["top"] = B_BRICK
        v.roof = "flat"
        top = max(top, named_east_build(mesh, b, v, ctx, rng))
        if vi:
            continue
        rim = v.top + ROOF_UP + 0.9
        y_eave = rim - v.parapet
        ys, fbands, _, _ = ord_storeys(v, y_eave)
        walls, _, _ = named_east_walls(v)
        fronts = street_edges(v, walls, ctx, v.tags)
        if not fronts or fronts[0]["L"] < 6.0:
            continue
        e = fronts[0]
        prof = [(u * e["L"] / 9.1, h) for u, h in NAMED_EAST_PSK_GABLE] if e["L"] < 9.1 else NAMED_EAST_PSK_GABLE
        named_east_profile(mesh, e, 0.0, rim - 0.02, prof, -0.3, 0.0, "wall_brick", cap_mat="trim_stone", cap=0.15, lip=0.05)
        top = max(top, rim + 3.4 + 0.15)
        # white-painted sash: a white frame and meeting rail on every front window (row windows:
        # o["nwin"] equal units, the door unit left out on the two lowest storeys)
        nwin = o.get("nwin")
        if not nwin:
            continue
        doors = {hs.get("door") for hs in o.get("houses", ())}
        dm = mesh.detail
        for k in range(len(ys) - 1):
            band = fbands[k]
            if isinstance(band, str) or band in CURTAIN_BANDS or not WINDOWS.get(band):
                continue
            h = ys[k + 1] - ys[k]
            for i in range(nwin):
                if k <= 1 and i in doors:
                    continue
                sub = {"a": blk_at(e["a"], e["b"], i / nwin, e["n"]), "b": blk_at(e["a"], e["b"], (i + 1) / nwin, e["n"]), "n": e["n"]}
                blk_windows(dm, band, sub, ys[k], ys[k + 1], 1, "trim_stone", lintel=False, sill=False, frame="trim_white")
                for (x0, py0, x1, py1) in WINDOWS[band]:
                    ym = ys[k + 1] - h * (py0 + py1) / 2 / BAND_H
                    blk_slab(dm, "trim_white", blk_at(sub["a"], sub["b"], x0 / TEX_W, e["n"]), blk_at(sub["a"], sub["b"], x1 / TEX_W, e["n"]),
                             e["n"], ym - 0.03, ym + 0.03, 0.05, ends=False, bottom=True)
    return top


LANDMARKS.update({
    "way/29650741": "named_east_hotel",        # [70] Hotel Commonwealth, the block on Kenmore Square
    "way/93458629": "named_east_hotel",        # [71] Hotel Commonwealth, the lower wing
    "way/29806578": "named_east_charlesview",  # [78] 536 Comm Ave "Charlesview"
    "way/316156069": "named_east_yawkey",      # [85] Yawkey Center, 100 Bay State Rd
    "way/29952155": "named_east_580",          # [92] 580 Comm Ave
    "way/242272535": "named_east_towers",      # [94] The Towers, 140 Bay State Rd
    "relation/9712515": "named_east_phisig",   # [20] Phi Sig Kappa, 485-487 Comm Ave
})
HEIGHT_OVERRIDES.update({
    # heights stay as they were: OSM's tags (Hotel 22.0 / 15.8 to the mansard top, Charlesview 26.2,
    # Yawkey 23.0, Phi Sig 12.0 to the cornice) and the filed ones in ORD_HEIGHTS (580 35.4, The Towers 24.1)
})
LANDMARK_FN.update({
    "named_east_hotel": landmark_named_east_hotel,
    "named_east_charlesview": landmark_named_east_charlesview,
    "named_east_yawkey": landmark_named_east_yawkey,
    "named_east_580": landmark_named_east_580,
    "named_east_towers": landmark_named_east_towers,
    "named_east_phisig": landmark_named_east_phisig,
})

# ---- named-west ----
# Named buildings from Wheelock west (b5 8a / 8b "Named buildings", b5 10; checklist rows in
# brackets). Heights stay where they were: OSM for [100], [109], [143]; ORD_HEIGHTS for the rest.
LANDMARKS.update({
    "way/277435862": "named_wheelock",    # [100] BU Wheelock, 605 Comm Ave / Two Silber Way
    "way/29630569": "named_physbio",      # [109] Physics and Biology Research, 3-5 Cummington Mall
    "way/1007090941": "named_stone",      # [143] Stone Science, 675 Comm Ave
    "way/29513001": "named_epic",         # [171] EPIC, 750 Comm Ave
    "relation/65269": "named_fuller",     # [174] Peter Fuller Building, 808 Comm Ave
    "way/29939094": "named_cgs",          # [183] CGS, 871 Comm Ave
    "way/1189678822": "named_sha",        # [195] SHA, 928 Comm Ave
})
HEIGHT_OVERRIDES.update({
})
LANDMARK_FN.update({
    "named_wheelock": landmark_named_wheelock, "named_physbio": landmark_named_physbio,
    "named_stone": landmark_named_stone, "named_epic": landmark_named_epic,
    "named_fuller": landmark_named_fuller, "named_cgs": landmark_named_cgs, "named_sha": landmark_named_sha,
})


# ------------------------------------------------------------------------------------------------
# Volumes for a building
# ------------------------------------------------------------------------------------------------

def local_rings(frame, outer, inners):
    o = clean_ring([frame.to_local(*p) for p in outer])
    if len(o) < 3:
        return None
    rings = [oriented(o, True)]
    for h in inners:
        hr = clean_ring([frame.to_local(*p) for p in h])
        if len(hr) >= 3:
            rings.append(oriented(hr, False))
    return rings


def volumes_for(b, frame, floors):
    """Building -> [Volume]. Uses building:part pieces when OSM has them."""
    h, lv, mh = tag_height(b.tags)
    vols = []
    roof_shape = b.tags.get("roof:shape", "flat")
    if b.parts and LANDMARKS.get(b.ref) != "warren":
        for el in b.parts:
            tags = el.get("tags", {})
            ph, plv, pmh = tag_height(tags, (h, lv))
            if ph - pmh < 0.5:
                continue
            for o, inn in element_rings(el):
                rings = local_rings(frame, o, inn)
                if not rings:
                    continue
                key = f"{el['type']}/{el['id']}"
                top = floors.get(key, ph)
                levels = plv if pmh < 0.5 else max(1, round((ph - pmh) / METRES_PER_LEVEL))
                vols.append(Volume(key, rings, pmh, top, levels, None, tags.get("roof:shape", "flat"), party=False))
    if not vols:
        for k, (o, inn) in enumerate(b.rings_ll):
            rings = local_rings(frame, o, inn)
            if not rings:
                continue
            top = floors.get(f"{b.ref}#{k}", floors.get(b.ref, h))
            vols.append(Volume(b.ref if k == 0 else f"{b.ref}#{k}", rings, mh, top, lv, None, roof_shape))
    for v in vols:
        v.tags = b.tags
        # Re-derive storeys when Mapbox's height overrides OSM's.
        per = (v.top - v.base) / max(1, v.levels)
        if per > 5.2 or per < 2.6:
            v.levels = max(1, round((v.top - v.base) / METRES_PER_LEVEL))
    return vols


# Per-building treatments from reference photos and descriptions (see the report for sources).
SPECIAL = {
    # Central Campus limestone block (Cram & Ferguson): tall vertical bays of casements
    "way/1007090933": dict(bands=(B_LIME_STRIP, B_LIME_GROUND, 2.6), top_band=B_LIME),
    "way/1007090940": dict(bands=(B_LIME_STRIP, B_LIME_GROUND, 2.6), top_band=B_LIME),
    "way/1007090941": dict(bands=(B_LIME_STRIP, B_LIME_GROUND, 2.6), top_band=B_LIME),
    "way/485223500": dict(style="limestone", bands=(B_LIME_STRIP, B_LOBBY, 2.8)),          # Redstone Building
    "way/29557600": dict(style="brick", bands=(B_HOTEL, B_HOTEL_BASE, 3.4), lit=0.5),       # Myles Standish
    "way/29863053": dict(style="brick", bands=(B_HOTEL, B_HOTEL_BASE, 3.4), tint="facade_faded", lit=0.5),  # Kilachand
    "way/697017104": dict(style="glass", fins=(1.3, 0.7, 0.35, "fin_sand", None, None)),   # LSEB
    "way/697017102": dict(style="glass", fins=(1.3, 0.7, 0.35, "fin_sand", None, None)),
    "way/697017103": dict(style="glass", fins=(1.3, 0.7, 0.35, "fin_sand", None, None)),
    "way/337489367": dict(style="glass", fins=(1.3, 0.7, 0.35, "fin_sand", None, None)),   # CILSE
    "way/212128584": dict(style="glass", bands=(B_BLUEGLASS, B_LOBBY, 3.0)),               # 150 Riverway
    "way/212124942": dict(style="limestone", bands=(B_LIME_STRIP, B_LIME_GROUND, 3.0), tint="facade_grey"),  # NEIDL
    "way/1160558564": dict(style="concrete"),                                               # Instructional Bldg
}


LIBRARIES = {"way/130209089", "way/29513254"}  # Mugar (open late), Wheelock library
HOUSING = {"dormitory", "apartments", "residential", "house", "hotel", "detached"}


def use_class(b, style, area, v):
    btype = b.tags.get("building", "")
    if b.ref in LIBRARIES or b.tags.get("amenity") == "library":
        return "library"
    if LANDMARKS.get(b.ref) == "arena":
        return "arena"
    if btype in ("church",) or b.tags.get("amenity") == "place_of_worship":
        return "church"
    if btype in ("parking", "roof", "bridge") or b.tags.get("amenity") == "parking":
        return "none"
    if style in ("brownstone", "rowbrick", "rowlime") or (btype in HOUSING and is_rowhouse(b, area, v.levels)):
        return "cosy" if btype not in ("dormitory",) else "dorm"
    if btype in HOUSING or LANDMARKS.get(b.ref) in ("warren", "stuvi"):
        return "dorm"
    if btype in ("retail", "commercial"):
        return "retail"
    if b.campus == "medical":
        return "medical"
    if style in ("glass", "cds"):
        return "glass"
    return "office"


def configure(b, v, area):
    style = style_for(b, area, v.levels)
    v.style = style
    btype = b.tags.get("building", "")
    v.lit_share = {"dormitory": 0.45, "apartments": 0.4, "residential": 0.4, "house": 0.35, "retail": 0.7,
                   "commercial": 0.6, "hotel": 0.45}.get(btype, 0.3)
    if b.campus == "medical" and style == "brick":
        v.bands = (B_MED_BRICK, B_BRICK_GROUND, 3.2)
    v.use = use_class(b, style, area, v)
    sp = SPECIAL.get(b.ref)
    if sp:
        if "style" in sp:
            v.style = style = sp["style"]
        v.bands = sp.get("bands", v.bands)
        v.tint = sp.get("tint")
        v.top_band = sp.get("top_band")
        v.fins = sp.get("fins")
        v.lit_share = sp.get("lit", v.lit_share)
    btype = b.tags.get("building", "")
    shape = b.tags.get("roof:shape", "flat")
    row = style in ("brownstone", "rowbrick", "rowlime") or is_rowhouse(b, area, v.levels)
    if row:
        v.stoop = v.ground
        v.bays = v.ground and h32(b.ref + "b") % 3 != 0
        v.chimneys = True
        v.mech = False
        v.parapet = 0.7
        if "Bay State Road" in b.tags.get("addr:street", "") and shape in ("flat", "") and v.levels <= 6:
            v.roof = "mansard"
    if shape in ("gabled", "hipped", "pyramidal", "round", "quadruple_saltbox", "saltbox", "half-hipped", "mansard"):
        v.roof = shape
    if shape in ("gabled", "hipped") and b.tags.get("roof:colour", "").lower() == "green":
        v.roof_mat = "roof_copper"
    if btype == "roof":
        v.roof = "canopy"
    if btype in ("grandstand",):
        v.door = False
        v.mech = False
    if style == "gothic":
        v.merlons = True
    if style == "modern":
        v.fascia = True
    if b.context:
        configure_context(b, v, area)
    ordinary_configure(b, v, area)


# Context buildings on these streets with no residential tag have shops at street level.
SHOP_STREETS = ("Commonwealth Avenue", "Beacon Street", "Brookline Avenue", "Lansdowne Street", "Newbury Street")
SHOP_TYPES = {"retail", "commercial", "industrial", "restaurant", "kiosk", "supermarket"}
SHOP_AMENITY = {"restaurant", "cafe", "fast_food", "bar", "pub", "bank", "pharmacy", "ice_cream", "nightclub"}


def configure_context(b, v, area):
    """Context buildings (scenery): parking garages get garage openings; commercial blocks (shops at
    street level, flats or offices above) get shopfronts, some with a canopy."""
    tags = b.tags
    btype = tags.get("building", "")
    street = tags.get("addr:street", "")
    if btype == "parking":
        v.bands = (B_GARAGE, B_GARAGE, 6.0)
        v.door = v.mech = v.cornice = False
        v.use = "none"
        return
    shop = (btype in SHOP_TYPES or tags.get("shop") or tags.get("amenity") in SHOP_AMENITY
            or (btype in ("yes", "office", "hotel") and area >= 90
                and (any(s in street for s in SHOP_STREETS) or (not street and b.area is not None))))
    if shop and v.ground and v.style != "glass":
        upper, _, bay, _, _ = STYLES[v.style]
        if v.bands:
            upper, bay = v.bands[0], v.bands[2] if len(v.bands) > 2 else bay
        v.bands = (upper, B_SHOP, bay)
        v.stoop = v.bays = False
        v.canopy = h32(b.ref + "c") % 3 == 0
        if btype not in HOUSING:
            v.use = "retail"  # shops lit in the evening; the floors above like flats


def build_canopy(mesh, v):
    """building=roof: a slab on columns (covered walkways)."""
    ring_o = offset_ring(v.rings[0], 0.2)
    top = min(v.top, 5.0) + ROOF_UP
    mesh.prism("trim_stone", ring_o, top - 0.45, top, top_mat="roof_light", bottom=True)
    n = len(v.rings[0])
    for i in range(n):
        a, b = v.rings[0][i], v.rings[0][(i + 1) % n]
        L = dist(a, b)
        k = max(1, int(L // 3.5))
        for m in range(k + 1):
            t = m / k
            c = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
            mesh.box("trim_stone", c, (1.0, 0.0), 0.22, 0.22, -0.1, top - 0.45)
    return top


# ------------------------------------------------------------------------------------------------
# Ordinary buildings: a few repeatable street types (survey b5, chunks 8a, 8b, 8c and 4;
# refs/survey/b5/CHANGE-PLAN.md groups (h) and (i)). Each typed volume is built by build_ordinary
# instead of the generic storeys; landmarks and SPECIAL buildings are never typed.
#   row   Back Bay West row house (8a Types A, C, D; 8b Type B second rank; 8c east of Kenmore):
#         raised basement, masonry stoop and black area railing, bow front (three windows in the
#         bow) or flat front, flat roof behind a projecting cornice, Flemish gables on some low
#         fronts, shops cut into basement and parlour floor on a share of the Comm Ave houses
#   apt   Kenmore-end apartment house (8a Type B): continuous glazed commercial base under a sharp
#         band course, two-window rhythm, stacked bows, heavy entablature
#   shop  one tall retail storey (8a Type E): glazed bays, blank fascia colour field, plain parapet
#   auto  the auto row (8b Types A, D, E; chunk 4): showroom storey between cream piers, steel
#         industrial windows above, parapet with a light coping, one vehicle opening
# ------------------------------------------------------------------------------------------------

ORD_TOWN_LNG = -71.10675    # St Mary's St: the south side is the Town of Brookline west of here (b5 #60)
ORD_WEST_LNG = -71.1240     # Packard's Corner
ORD_KENMORE_LNG = -71.0957  # east of Kenmore Square (rows 11-28, chunk 8c): flat fronts by default


def ord_comm_offset(lng, lat):
    """Metres north (+) or south (-) of Comm Ave's centreline west of Kenmore (the 8b linear fit)."""
    return (lat - (42.34992 - 0.1233 * (lng + 71.10555))) * 109500


# Assignments by OSM id (checklist rows in brackets). Everything else is assigned by rule in
# ordinary_configure: row-house styles become "row", and non-residential buildings on the SOUTH
# side between St Mary's St and Packard's Corner become "auto".
ORD_TYPE_BY_ID = {
    # 8a Type B, 23 m apartment houses at the Kenmore end of the north side [69, 73, 74, 75, 76]
    "way/485216314": "apt", "way/485216313": "apt", "way/485216311": "apt", "way/485216309": "apt",
    "way/29559484": "apt",
    # 8a Type E, one tall retail storey [118 Noodle Street, 120; Kenmore south 83, 87, 88]
    "relation/9686032": "shop", "relation/9686033": "shop", "way/485214631": "shop", "way/29802508": "shop",
    "way/485214628": "shop",
    # 8a Types C and D that OSM does not tag as houses [77, 81 Comm Ave south at Kenmore; 91; 103; 82]
    "way/29745294": "row", "way/485214630": "row", "way/29802915": "row", "way/836247399": "row",
    "way/29627896": "row",
    # 8b Type B, the Bay State Road second rank behind Marsh Chapel [165]; it carries a Comm Ave
    # address but stands 88 m north of the street, so it is fronted on Bay State Road
    "way/29936567": "row",
    # 8b Type D, the north-side auto blocks [183 CGS, 185 881] (CFA keeps its own treatment), and
    # Type E / chunk 4, the low north-side strip from Harry Agganis Way to Babcock St [200, 202,
    # 203, 205; 971-975, 985, 989 by their OSM addresses]
    "way/29939094": "auto", "way/29822911": "auto",
    "way/408045401": "auto", "way/29630322": "auto", "way/408045393": "auto", "way/408045310": "auto",
    "way/408045354": "auto", "way/29930124": "auto", "way/29828853": "auto",
    # 8b named Brookline auto-row buildings the rule would miss [171 EPIC (styled glass), 174 Fuller]
    "way/29513001": "auto", "relation/65269": "auto",
}
# Second-rank rows that must face the street they really stand on, not their address.
ORD_FRONT_STREET = {"way/29936567": "Bay State Road"}
# Rear service and garage ranges of the auto row [167, 178, 179, 192, 194]: no showroom glass.
ORD_REAR = {"way/1235201681", "way/29889824", "way/1189678830", "way/1189678824", "way/1189678823"}
# The widest auto-row frontages get a stepped centre panel in the parapet [195 SHA, 199, 201].
ORD_WIDE = {"way/1189678822", "way/1189678827", "way/29827118"}
# Fuller Building: pale limestone Classical Revival over the showroom frame, fluted pilasters.
ORD_LIMESTONE = {"relation/65269"}
# East of Kenmore, 471-479 Comm Ave north keep their mansard storey (facades.json rows 2, 4, 7, 10).
ORD_MANSARD = {"relation/9712508", "relation/9712509", "relation/9712510", "relation/9712511"}
# 461-471-style rough round-arched fronts offered for rows 11-16 (8c Type E, a variant only).
ORD_ARCHED = {"way/825276176", "relation/9712512", "way/825276174", "relation/9712513"}
# Jacobethan fronts with Dutch / Flemish gables: Phi Sig Kappa (485-487, 8c) [20].
# The south-side brick terrace from Cummington Mall to St Mary's St (8b Type C): a continuous
# storefront base under flat roofs, wide C1 blocks [150, 158, 160, 163] and narrow C2 units
# [151, 154, 155, 157] standing forward of them in a saw-tooth (the footprints already step).
ORD_TERRACE_SHOPS = {"way/1189253166", "way/1189253165", "way/1189253164", "way/1189253163",
                     "way/1189253162", "way/1189253161", "way/1189253160", "way/1189253159"}
ORD_GABLED = {"relation/9712515"}

# Row houses the survey describes facade by facade (refs/survey/facades.json, terraces east of
# Kenmore; checklist rows in brackets). Every other row house gets the generic Back Bay West
# treatment of its type (b5 8a Type A, 8c A/C/D-east): stoop over a railed areaway, a door case,
# stone sills and lintels, a bracketed cornice.
ROW_SURVEY = {
    # comm-ave_468-474_south [1, 3, 5, 8]: storefront base, one oriel from the 2nd floor per house
    "way/825276169": "s468", "way/825276175": "s47x", "way/825276179": "s47x", "way/825276185": "s47x",
    # comm-ave_471-479_north [2, 7, 10]: raised stoop of 5-6 steps, full-height bow, mansard
    "relation/9712508": "n47x", "relation/9712510": "n47x", "relation/9712511": "n47x",
    # [4] 475, the deviation: flat limestone front, five bays, round-arched centre entrance
    "relation/9712509": "n475",
}
_ROW_S = dict(shop=True, bow="curved", bow_from=1, nwin=3, course=True, cornice="bracket", roof_rail=True,
              steps=3, area=False, door="case", trim="row_trim_s")
_ROW_N = dict(shop=False, bow="curved", bow_from=0, nwin=3, course=True, cornice="console", steps=6, area=True,
              shrubs=True, door="case", trim="row_trim_n")
ROW_PATTERNS = {
    # Red brick over a pale stone shop storey; stone sill courses carried round the oriels; a
    # projecting bracketed cornice; roof-edge railings; a narrow house door with 2-4 steps beside
    # the shop; dark door in a stone surround. Which number is which facade is unresolved, so the
    # three get the pattern alike.
    "s47x": _ROW_S,
    # 468: limestone, TWO polygonal oriels, each under a green copper turret cap about 3 m above
    # the parapet, and two shopfronts.
    "s468": {**_ROW_S, "bow": "poly", "oriels": 2, "nwin": 5, "turrets": True, "style": "rowlime",
             "trim": "row_trim_468"},
    # Tan sandstone over a rusticated basement, a full-height bow with a curved triple, the door
    # beside it up a stoop, sill courses round the bows, a heavy cornice on consoles, a slate
    # mansard with dormers, a planted forecourt with a railed areaway.
    "n47x": _ROW_N,
    # 475: flat pale-stone front, five single bays, a round-arched centre entrance with a glazed
    # lobby door set back in it up five steps, much thinner sill courses, carved blocks between the
    # top-floor openings under the cornice, a dark awning over the opening right of the arch.
    "n475": {**_ROW_N, "bow": None, "nwin": 5, "door": "arch", "door_unit": 2, "steps": 5, "course": "thin",
             "blocks": True, "awning_unit": 3, "style": "rowlime", "trim": "row_trim_475"},
}
# Painted window pieces each row band carries (from its paint function): which get a stone sill
# and which a lintel ("flat") or a keystone over a round head ("key").
ROW_TRIM = {B_BRICK: ("flat",), B_BROWNSTONE: ("flat",), B_HARIRI: ("key",), B_LIME_STRIP: (), B_ORD_BASE: ()}

# ---- rows: second detail pass (b5 8a Types C, D and "Detail rules across all types"; 8b Types B,
# C, F). Close-up pieces on the detail tier; the silhouette changes only where a cornice type does.
# The houses the facades.json sheets describe (checklist rows 1-18, east of Kenmore) are drawn
# exactly as before: this pass adds nothing to them.
ROWS_SHEETS = {"way/825276169", "relation/9712508", "way/825276175", "relation/9712509", "way/825276179",
               "way/825276177", "relation/9712510", "way/825276185", "way/825276170", "relation/9712511",
               "way/825276176", "way/825276173", "relation/9712512", "way/825276174", "relation/9712513",
               "way/29863510", "way/825276184", "relation/9712514"}
# The sub-kinds the survey names for the row types (8a Type A trim; Type D sub-kinds, BLC 1984;
# 59-61 Bay State Rd revived Federal; 8b Types B and C). Which house is which is not recorded, so
# they are seeded per building, as the bows and door hoods already are:
#   italianate  brownstone or brick: bracketed cornice, moulded cornice caps over the windows; on a
#               share of the brick ones the trim painted dark earth (European Revival)
#   federal     Colonial / Federal / Georgian Revival brick: dentil cornice and door case painted
#               white or light, keystone lintels, shutters half the window width on some
#   queen       Queen Anne / Romanesque red brick with rock-face brownstone: a corbelled brick cornice
#               under a brownstone coping, brownstone belt courses, a round-arched entrance on some
#   jacobethan  the Flemish-gabled low fronts (Type D): a stone string course at every floor, a
#               raised brick parapet with a stone coping, octagonal (canted) bays
#   classical   the pale stone fronts: dentil cornice, keystone lintels
#   terrace     the south-side brick terrace with shops (8b Type C): flat roof behind a parapet,
#               square or shallow bays on the wide C1 blocks
# Every type: a stone water table over the raised basement, and simple wrought-iron balconies
# scattered on the flat fronts ("simple wrought-iron balconies", Detail rules).
# 59-61 Bay State Rd (1893, Wheelwright): "red brick, bowfront, revived Federal, one grand residence
# across two houses" (8b Type B, READ).
ROWS_FEDERAL_BOW = {"relation/9679544", "relation/9679545"}
ROWS_CORNICE = {"italianate": "bracket", "federal": "dentil", "classical": "dentil", "queen": "corbel",
                "jacobethan": "parapet", "terrace": "parapet"}
ROWS_HEAD = {"italianate": "cap", "federal": "key", "classical": "key", "queen": "flat", "jacobethan": "flat",
             "terrace": "flat"}
ROWS_AREA = 1.6       # m: the areaway railing's line in front of the wall, where the walkway allows
ROWS_STOOP = 1.65     # m: the stoop's run, likewise
ROWS_WALK_GAP = 0.15  # m kept clear between the railing and the sidewalk or mapped footway

# Heights to the parapet top, as the manifest's `height` reports them; the overrides below are
# 1.4 m lower (the model adds 0.5 m of roof and a 0.9 m parapet). Survey b5 second pass (file 10,
# section 2): F = filed by BU (always wins), E = the survey's estimate. Rows are matched by OSM's own
# address tags where those disagree with the survey's fitted addresses (830-846, 888, 971-975, 985).
# Buildings without an entry take their height from their OSM level count (ordinary_configure);
# the checklist's height column is a level count, not metres, and is never used as a height.
ORD_HEIGHTS = {
    "way/29680728": 24.7,     # F [180] CFA, 855: B+5, 81 ft
    "way/29579939": 22.9,     # F [125] Sargent, 635: B+7, 75 ft
    "relation/65269": 23.5,   # F [174] Peter Fuller Building, 808: B+6+P, 77 ft
    "way/825285416": 17.4,    # F [175] Booth Theatre, 820: the architect's 57 ft
    "way/1189678822": 12.2,   # F [195] School of Hospitality Administration, 928: 3 storeys, 40 ft
    "way/1189678820": 15.2,   # F [186] 888 (OSM address): B+3, 50 ft
    "way/1189678819": 13.7,   # F [187] 890 (OSM address): B+3, 45 ft
    "way/1189678825": 12.2,   # F [189] 900: B+3, 40 ft
    "way/29932285": 13.7,     # F [191] 910: B+3, 45 ft
    "way/29823830": 12.2,     # F [193] 916-922: 2 storeys, 40 ft
    "way/300843497": 18.6,    # F [197] 930-940 front block: B+3, 61 ft (the rear wing [199] stays low)
    "way/1189678829": 6.7,    # F [176] 830-846 (OSM address): B+2, 22 ft (low for a showroom; flagged)
    "way/1235201680": 11.0,   # F [166] 730: B+3, 36 ft
    "way/1235201681": 4.6,    # F [167] 736-738: B+1, 15 ft
    "way/468538536": 11.0,    # E [169] 742: 3 OSM levels (its filed "15 ft" is impossible)
    "way/29513001": 7.9,      # F [171] EPIC, 750: B+2, 26 ft
    "way/29827118": 14.6,     # E [201] ~950: 4 OSM levels of service floors
    "way/29941560": 11.0,     # E [204] ~966: 3 OSM levels
    "way/29939094": 17.0,     # E [183] CGS, 871: 17-20 m (its filed 43 ft is impossible), the lower figure
    "way/29822911": 29.0,     # F [185] 881: B+7, 95 ft
    "way/408045401": 8.5,     # F [200] 949: B+2, 28 ft
    "way/408045354": 13.1,    # F 971-975 (OSM address): B+3, 43 ft
    "way/29930124": 9.1,      # F 985 (OSM address): 2 storeys, 30 ft
    "way/300840086": 21.3,    # F 1019 residence hall: B+6, 70 ft (chunk 4)
    "relation/9686031": 14.6,  # F [115] 625 Comm Ave: B+4, 48 ft
    "relation/9686027": 15.6, "relation/9686028": 15.6, "relation/9686029": 15.6,  # F [107, 110, 111] 617-621: B+4, 51 ft 4 in
    "way/1189253161": 16.5,   # F [158] 704 Alden Hall: B+5, 54 ft
    "way/1189253159": 17.7,   # F [163] 718: B+5, 58 ft
    "way/29952155": 35.4,     # F [92] 580 Comm Ave: B+11, 116 ft
    "way/29638497": 18.3,     # F [95] Metcalf, 590: B+5, 60 ft (plus its rooftop plant)
    "way/29581513": 49.5,     # F [159] Photonics Center: 162 ft 6 in
    "way/29922737": 14.0,     # F [173] BU Academy, 1 University Rd: 3 storeys, 46 ft
    "way/29557600": 24.4,     # F [26] Myles Standish Hall: B+9, 80 ft
    "way/814006894": 24.1, "way/814006896": 24.1,  # F [94] The Towers (its two 9-level parts): 79 ft 2 in
    "way/814309584": 24.0,    # E [89] HoJo's 8-level block: 24-26 m (the filed 60 ft is an error), the lower figure
}
HEIGHT_OVERRIDES.update({k: h - 1.4 for k, h in ORD_HEIGHTS.items()})
CURTAIN_BANDS.add(B_ORD_SHOW)
ORD_SEEN = {}  # OSM id -> type, for reporting


def ord_housenumber(tags):
    m = re.match(r"\s*(\d+)", tags.get("addr:housenumber", "") or "")
    return int(m.group(1)) if m else None


def ordinary_configure(b, v, area):
    """Give the volume one of the street types (v.otype, its settings in v.ord), or leave it generic."""
    v.otype = None
    if (b.campus != "charles-river" or b.ref in LANDMARKS or b.ref in SPECIAL or b.parts or v.base > 0.5
            or v.roof not in ("flat", "mansard") or not v.ground):
        return
    c = ring_centroid(b.rings_ll[0][0])
    btype = b.tags.get("building", "")
    kind = ORD_TYPE_BY_ID.get(b.ref)
    if kind is None:
        if ORD_WEST_LNG < c[0] < ORD_TOWN_LNG and -110 < ord_comm_offset(*c) < -8 and btype not in HOUSING:
            kind = "auto"    # the Brookline side of the west end (b5 chunk 4, 8b Type A)
        elif v.style in ("brownstone", "rowbrick", "rowlime") and is_rowhouse(b, area, v.levels):
            kind = "row"
    if not kind:
        return
    r = random.Random(h32(b.ref + "|ord"))
    v.otype, v.ord = kind, {}
    ORD_SEEN[b.ref] = kind
    v.front_street = ORD_FRONT_STREET.get(b.ref)
    v.mech = False
    {"row": ord_conf_row, "apt": ord_conf_apt, "shop": ord_conf_shop, "auto": ord_conf_auto}[kind](b, v, r, c)


def ord_conf_row(b, v, r, c):
    o, tags = v.ord, b.tags
    street = tags.get("addr:street", "")
    num = ord_housenumber(tags)
    east = c[0] > ORD_KENMORE_LNG
    comm = "Commonwealth Avenue" in street
    if v.style not in ("brownstone", "rowbrick", "rowlime"):
        v.style = "rowbrick"
    # Storeys above the raised basement: OSM's level count (b5 second pass: the checklist's 17.7 /
    # 15.6 m are 4 levels, 12.0 / 12.2 m are 3). A filed or real tagged height keeps its metres;
    # otherwise 1.4 m of basement, a 3.6 m parlour floor and 3.2 m floors, cornice included.
    o["levels"] = max(2, int(round(v.levels)))
    if b.ref not in HEIGHT_OVERRIDES and not tags.get("height"):
        v.top = 3.6 + 3.2 * (o["levels"] - 1) + 0.6
    elif not tags.get("building:levels"):
        o["levels"] = max(2, round((v.top - 0.6) / 3.3))
    shop = bool(v.bands and len(v.bands) > 1 and v.bands[1] == B_SHOP)   # context shops (configure_context)
    if comm and not east:
        shop = shop or r.random() < 0.4     # "shopfronts cut into basement and first floor on a substantial minority"
    if comm and east and num is not None and num % 2 == 0:
        shop = r.random() < 0.7             # 468-484 south: storefront base (facades.json terrace)
    if b.ref in ("way/29745294", "way/485214630", "way/29802915") or b.ref in ORD_TERRACE_SHOPS:
        shop = True                          # Kenmore Square's mixed use; the student retail terrace
    pat = ROW_PATTERNS.get(ROW_SURVEY.get(b.ref))
    o["pat"] = pat
    if pat:                                  # a house the survey describes (facades.json)
        shop = pat["shop"]
        v.style = pat.get("style", v.style)
    o["shop"] = shop
    o["bow_share"] = 0.25 if east else 0.6   # bows a minority east of Kenmore (8c), the norm west of it
    if east and comm and num is not None and num % 2 == 0:
        o["bow_share"] = 0.8                 # the south terrace's oriels (facades.json)
    if v.style == "brownstone":
        body = B_BROWNSTONE
    elif v.style == "rowlime":
        body = B_LIME_STRIP
    else:
        body = B_HARIRI if (b.ref in ORD_ARCHED or r.random() < 0.1) else B_BRICK
    o["body"] = body
    o["top"] = B_HARIRI if (body == B_BRICK and r.random() < 0.3) else body
    mansard = b.ref in ORD_MANSARD or ("Bay State Road" in street and num is not None and num % 2 == 1 and r.random() < 0.2)
    v.roof = "mansard" if mansard else "flat"
    o["gable"] = not mansard and b.ref not in ORD_TERRACE_SHOPS and (b.ref in ORD_GABLED or (o["levels"] <= 3 and r.random() < 0.45))
    o["gable_rise"] = r.uniform(2.5, 3.4)
    v.parapet = 0.6
    v.lip, v.cornice_h = 0.5, 0.6
    if pat:
        v.trim_mat = pat["trim"]
        if pat.get("cornice") == "console":
            v.lip, v.cornice_h = 0.6, 0.75       # "heavy bracketed cornice on carved consoles"
    v.chimneys = True
    rows_conf(b, v)


def rows_conf(b, v):
    """The second pass's choices for one row volume (o["rows"]): its sub-kind (ROWS_CORNICE notes),
    cornice, window heads, belt courses, shutters, balcony and entrance. A separate seed, so the
    first pass's seeded choices (bows, doors, gables) stay as they were."""
    o = v.ord
    o["rows"] = None
    if b.ref in ROWS_SHEETS or o.get("pat"):
        return
    r = random.Random(h32(b.ref + "|rows2"))
    if b.ref in ORD_TERRACE_SHOPS:
        idiom = "terrace"
    elif b.ref in ROWS_FEDERAL_BOW:
        idiom = "federal"
    elif o["gable"]:
        idiom = "jacobethan"
    elif v.style == "brownstone":
        idiom = "italianate"
    elif v.style == "rowlime":
        idiom = "classical"
    else:
        x = r.random()
        idiom = "federal" if x < 0.35 else ("queen" if x < 0.65 else "italianate")
    rs = {"idiom": idiom, "cornice": ROWS_CORNICE[idiom], "head": ROWS_HEAD[idiom], "shutters": None,
          "balcony": False, "arch": False, "door_trim": None,
          "course": {"queen": "belt", "jacobethan": "string"}.get(idiom)}
    if v.roof == "mansard":
        rs["cornice"] = "bracket"            # mansard_top draws the eave cornice
    if rs["cornice"] == "dentil":
        v.lip, v.cornice_h = 0.45, 0.55
        if idiom == "federal":
            v.trim_mat = "rows_paint_white"
    elif rs["cornice"] == "corbel":
        v.lip, v.cornice_h = 0.28, 0.3       # a brownstone coping over the corbelled brick
        v.trim_mat = "row_trim_brown"
    elif rs["cornice"] == "parapet":
        v.lip, v.cornice_h = 0.1, 0.2        # a stone coping on a raised brick parapet
        v.parapet = 0.9
    elif idiom == "italianate" and v.style != "brownstone" and r.random() < 0.35:
        v.trim_mat = "rows_paint_earth"
    if idiom == "federal":
        rs["door_trim"] = "rows_paint_white"
        if r.random() < 0.4:
            rs["shutters"] = "rows_shutter_green" if r.random() < 0.6 else "rows_shutter_black"
    if idiom in ("italianate", "federal", "classical") and not o["shop"] and o["levels"] >= 3:
        rs["balcony"] = r.random() < 0.3
    if idiom == "queen" and not o["shop"]:
        rs["arch"] = r.random() < 0.5
    rs["box"] = r.random()                   # square bays: on Bay State Road and the C1 terrace blocks
    o["rows"] = rs


def ord_conf_apt(b, v, r, c):
    o = v.ord
    v.style = "brick"
    n = max(3, int(round(v.levels)))          # 23.0 m in the checklist = 6 OSM levels
    o["floors"] = n - 1
    if b.ref not in HEIGHT_OVERRIDES and not b.tags.get("height"):
        # tall shop floor, 3.2 m flats, the entablature (ESTIMATE: 22.1 m to the cornice top, in
        # the survey's 23.0 m class; the checklist's metres are a level count, b5 10 section 1)
        v.top = 4.6 + 3.2 * (n - 1) + APARTMENTS_ENTABLATURE - 1.4
    v.parapet = APARTMENTS_ENTABLATURE
    look = APARTMENTS_LOOK.get(b.ref, {})
    o["cornice"] = look.get("cornice", "trim_stone")
    o["cresting"] = look.get("cresting", False)
    o["hood"] = look.get("hood", "stone")
    v.lip, v.cornice_h, v.trim_mat = 0.8, 0.75, o["cornice"]
    v.chimneys = False
    v.mech = True   # blocks: stair bulkhead, lift overrun and vents (blk_roof)


# ---- apartments: the Kenmore-end apartment houses (b5 8a Type B) ----------------------------------
# Rows 69, 73, 74, 75, 76: post-1900 apartment houses on through lots between Comm Ave and Beacon St
# (READ, 8a). What the type is built from: a continuous glazed commercial base under a sharp band
# course; the residential wall from the 2nd floor in a two-window-per-flat rhythm; stacked bows at
# irregular bays (the Buckminster rhythm, bays 1, 4, 6, 9); a heavy crowning entablature with
# cresting on some and not on others; red brick with pale stone ornament, a terracotta cornice
# (#C2A188) on some. Which house has which of these is not in the survey: APARTMENTS_LOOK spreads
# them over the five (ESTIMATE). Not built: the U-shaped / light-court plans (OSM's footprints are
# plain rectangles here), the white-painted brick variant with balconies and a red tile roof (the
# atlas has no painted-brick band), fire escapes (nothing in the survey).
APARTMENTS_ENTABLATURE = 1.5   # m above the top storey: architrave, frieze, cornice (ESTIMATE)
# Per house: the cornice's colour (pale stone, or the terracotta #C2A188 drawn in the existing
# wall_buff, the nearest flat colour already in the file, so no material and no draw call is
# added), whether the cresting survives, and a stone or a metal entry hood. All ESTIMATE.
APARTMENTS_LOOK = {
    "way/29559484": dict(cornice="trim_stone", cresting=True, hood="stone"),    # [76] 660 Beacon St, the square end
    "way/485216309": dict(cornice="wall_buff", cresting=False, hood="metal"),    # [75]
    "way/485216311": dict(cornice="trim_stone", cresting=False, hood="stone"),  # [74]
    "way/485216313": dict(cornice="wall_buff", cresting=True, hood="stone"),     # [73]
    "way/485216314": dict(cornice="trim_stone", cresting=False, hood="metal"),  # [69]
}
APARTMENTS_BOW_BAYS = (1, 4, 6, 9)   # of every ten bays along the street (8a, from the Buckminster)
APARTMENTS_BOW_D = 0.75              # m a bow stands out from the wall (ESTIMATE)


def apartments_sub(e, t0, t1):
    """The piece t0..t1 of a wall edge, as an edge dict the blk_* helpers take."""
    a, b, n = e["a"], e["b"], e["n"]
    p, q = blk_at(a, b, t0, n), blk_at(a, b, t1, n)
    return {"a": p, "b": q, "L": dist(p, q), "n": n}


def apartments_bows(e):
    """Bay indices of the front edge e that carry a bow stack: bays counted along the wall's line
    from the local origin, so the rhythm runs on from one house to the next instead of restarting
    at every party wall."""
    L = e["L"]
    nb = max(1, round(L / 3.1))
    if L / nb < 2.2 or L < 8.0:
        return nb, set()
    a, b = e["a"], e["b"]
    eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    off = int(round((a[0] * eu[0] + a[1] * eu[1]) / (L / nb)))
    return nb, {i for i in range(nb) if (i + off) % 10 in APARTMENTS_BOW_BAYS}


def apartments_bow_pts(p0, p3, nrm, depth):
    """The four corners of ord_bow's three-facet bow (its own construction, repeated here)."""
    w = dist(p0, p3)
    eu = ((p3[0] - p0[0]) / w, (p3[1] - p0[1]) / w)
    s = min(depth, w * 0.28)
    return [p0, row_off(row_off(p0, eu, s), nrm, depth), row_off(row_off(p3, eu, -s), nrm, depth), p3]


def apartments_windows(dm, band, e, y0, y1, nb, trim, skip=(), sill="pair", lintel=True, frame=None):
    """Window trim of one storey of a front: a lintel on every painted window, a proud frame on
    the lowest flats, and either one sill shared by the bay's pair of windows (the two-window
    flat) or a continuous sill course along the whole front (sill="course"), broken at the bows."""
    rects = WINDOWS.get(band)
    if not rects or nb < 1:
        return
    a, b, n = e["a"], e["b"], e["n"]
    h = y1 - y0
    fw = 3
    py1 = max(r[3] for r in rects)
    ys0 = y1 - h * (py1 + fw) / BAND_H
    x0 = min(r[0] for r in rects) - fw - 4
    x1 = max(r[2] for r in rects) + fw + 4
    for i in range(nb):
        if i in skip:
            continue
        blk_windows(dm, band, apartments_sub(e, i / nb, (i + 1) / nb), y0, y1, 1, trim, lintel=lintel, sill=False, frame=frame)
        if sill == "pair":
            blk_slab(dm, trim, blk_at(a, b, (i + x0 / TEX_W) / nb, n), blk_at(a, b, (i + x1 / TEX_W) / nb, n), n,
                     ys0 - h * 4 / BAND_H, ys0, 0.09, bottom=True)
    if sill == "course":
        cuts = sorted(skip)
        s0 = 0
        for i in cuts + [nb]:
            t0 = s0 / nb if s0 == 0 else (s0 - 0.1) / nb
            t1 = 1.0 if i == nb else (i + 0.1) / nb
            if t1 - t0 > 0.02:
                blk_slab(dm, trim, blk_at(a, b, t0, n), blk_at(a, b, t1, n), n, ys0 - 0.13, ys0, 0.08, ends=False, bottom=True)
            s0 = i + 1


def apartments_entrance(mesh, e, t0, t1, y_band, hood):
    """The residential entrance in one bay of the glazed base (t0..t1 along e): stone backing over
    the painted shop glass, a glazed double door with a transom light, a granite step, and over
    it a stone entablature with a projecting cornice, or a flat metal hood on tie rods (the small
    projecting entry hoods the district standards describe, 8a)."""
    a, b, n = e["a"], e["b"], e["n"]
    dm = mesh.detail
    blk_slab(mesh, "trim_stone", blk_at(a, b, t0, n), blk_at(a, b, t1, n), n, -0.2, y_band, 0.02, ends=False, top=False)
    tc = (t0 + t1) / 2
    w = (t1 - t0) * e["L"]
    hw = min(0.8, w / 2 - 0.55)
    blk_doorway(mesh, a, b, n, tc, hw, -0.05, 2.45, "blk_leaf", "trim_stone", glazed=True, transom=3.05)
    blk_steps(mesh, a, b, n, tc, hw + 0.25, 1, rise=0.12, tread=0.4)
    L = e["L"]
    eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    c = blk_at(a, b, tc, n)
    ew = hw + 0.45
    p = (c[0] - eu[0] * ew, c[1] - eu[1] * ew)
    q = (c[0] + eu[0] * ew, c[1] + eu[1] * ew)
    # pilaster strips either side of the jambs, on plinth blocks
    for s in (-1, 1):
        cc = (c[0] + eu[0] * s * (hw + 0.3), c[1] + eu[1] * s * (hw + 0.3))
        pp = (cc[0] - eu[0] * 0.12, cc[1] - eu[1] * 0.12)
        qq = (cc[0] + eu[0] * 0.12, cc[1] + eu[1] * 0.12)
        blk_slab(dm, "trim_stone", pp, qq, n, -0.2, 3.27, 0.1, top=False)
        blk_slab(dm, "blk_granite", (pp[0] - eu[0] * 0.03, pp[1] - eu[1] * 0.03), (qq[0] + eu[0] * 0.03, qq[1] + eu[1] * 0.03),
                 n, -0.2, 0.45, BLK_PROUD)
    if hood == "metal":
        blk_canopy(mesh, a, b, n, tc, ew + 0.1, 3.4, depth=1.1, mat="trim_metal")
        return
    blk_slab(dm, "trim_stone", p, q, n, 3.27, 3.62, 0.16, bottom=True)                 # frieze
    blk_slab(mesh, "trim_stone", (p[0] - eu[0] * 0.12, p[1] - eu[1] * 0.12), (q[0] + eu[0] * 0.12, q[1] + eu[1] * 0.12),
             n, 3.62, 3.82, 0.36, bottom=True)                                         # cornice hood
    for s in (-1, 1):   # a console under each end of the hood
        cc = (c[0] + eu[0] * s * (ew - 0.08), c[1] + eu[1] * s * (ew - 0.08))
        blk_slab(dm, "trim_stone", (cc[0] - eu[0] * 0.07, cc[1] - eu[1] * 0.07), (cc[0] + eu[0] * 0.07, cc[1] + eu[1] * 0.07),
                 n, 3.3, 3.62, 0.3, back=0.16, top=False, bottom=True)


def apartments_entablature(mesh, e, y_eave, top, ch, lip, mat, cresting):
    """The crowning entablature on a street front, over build_flat_top's cornice: an architrave
    fillet and a flat frieze above the top storey, modillions under the cornice's soffit, and on
    some houses a light iron cresting along the cornice top (8a: cresting kept on some, removed on
    others)."""
    a, b, n, L = e["a"], e["b"], e["n"], e["L"]
    dm = mesh.detail
    yc = top - ch                       # soffit of the cornice
    blk_slab(mesh, mat, a, b, n, y_eave + 0.16, yc - 0.2, 0.04, ends=False, top=False)          # frieze
    blk_slab(dm, mat, a, b, n, y_eave, y_eave + 0.16, 0.09, ends=False, top=False, bottom=True)  # architrave
    k = max(1, int(L / 0.62))
    for m in range(k):
        t = (m + 0.5) / k
        c = blk_at(a, b, t, n)
        eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        blk_slab(dm, mat, (c[0] - eu[0] * 0.07, c[1] - eu[1] * 0.07), (c[0] + eu[0] * 0.07, c[1] + eu[1] * 0.07), n,
                 yc - 0.24, yc, lip - 0.12, back=0.3, top=False, bottom=True)
    if cresting:
        a2, b2 = blk_at(a, b, 0.0, n, lip - 0.16), blk_at(a, b, 1.0, n, lip - 0.16)
        k = max(2, int(L / 0.3))
        for m in range(k + 1):
            t = min(max(m / k, 0.03 / L), 1 - 0.03 / L)
            blk_post(dm, "ord_iron", a2, b2, t, n, 0.014, top, top + (0.55 if m % 4 == 0 else 0.42), 0.03, top=True)
        for y in (top + 0.06, top + 0.36):
            blk_slab(dm, "ord_iron", a2, b2, n, y, y + 0.03, 0.03, ends=False)


def apartments_front(mesh, ctx, v, info, fronts, front_ids, ys, fbands, obands, bays, mat, y_eave, rim):
    """Everything an apartment house adds to its walls (the apt branch of build_ordinary): bows,
    band course, the glazed base with its shop doors and the residential entrance, window trim by
    floor, the entablature; the granite base and ground-storey sills on its other open walls."""
    o = v.ord
    dm = mesh.detail
    trim = "trim_stone"
    sign = BLK_SIGNS[h32(v.key + "|sign") % len(BLK_SIGNS)]
    nflo = len(ys) - 1
    fr = [e for e in fronts if id(e) in front_ids]
    # the residential entrance: on the address street's front, else on the Comm Ave front
    door_e = fr[0] if fr else None
    if not v.tags.get("addr:street") and fr:
        best = None
        for e in fr:
            d, q = ctx.nearest_street(e["mid"], "Commonwealth Avenue")
            if q is not None and (best is None or d < best[0]):
                best = (d, e)
        door_e = best[1] if best else fr[0]
    bow_bands = [B_SHOP] + [B_BRICK] * (nflo - 1)
    for e in info:
        if e["party"] or not e["outer"] or e["L"] < 1.0:
            continue
        a, b, L, n = e["a"], e["b"], e["L"], e["n"]
        if id(e) not in front_ids:
            if obands[0] not in (B_SHOP, B_ORD_SHOW):
                blk_slab(dm, "blk_granite", a, b, n, -0.2, 0.38, 0.06, ends=False)
            nb = round(L / bays.get(obands[0], 2.9))
            if nb >= 1 and L >= bays.get(obands[0], 2.9) * 0.55:
                blk_windows(dm, obands[0], e, ys[0], ys[1], nb, trim)
            continue
        # bows, stacked from the 2nd floor to the entablature
        nbw, bows = apartments_bows(e)
        eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        for i in sorted(bows):
            p0 = row_off(a, eu, L * (i + 0.1) / nbw)
            p3 = row_off(a, eu, L * (i + 0.9) / nbw)
            ord_bow(mesh, ctx, v, p0, p3, n, ys, bow_bands, 1, mat, APARTMENTS_BOW_D)
            pts = apartments_bow_pts(p0, p3, n, APARTMENTS_BOW_D)
            for k in range(1, nflo):
                for s0, s1 in zip(pts, pts[1:]):
                    fe = {"a": s0, "b": s1, "L": dist(s0, s1), "n": right_normal(s0, s1)}
                    if k in (1, nflo - 1):     # the sill courses carried round the bow
                        blk_windows(dm, bow_bands[k], fe, ys[k], ys[k + 1], 1, trim, sill=False)
                        h = ys[k + 1] - ys[k]
                        ysl = ys[k + 1] - h * (max(r[3] for r in WINDOWS[bow_bands[k]]) + 3) / BAND_H
                        blk_slab(dm, trim, s0, s1, fe["n"], ysl - 0.13, ysl, 0.08, ends=False, bottom=True)
                    else:
                        blk_windows(dm, bow_bands[k], fe, ys[k], ys[k + 1], 1, trim)
        # the band course over the glazed base
        ord_box_strip(mesh, trim, a, b, n, ys[1] - 0.4, ys[1], 0.3)
        # the glazed base, split round the entrance bay so the shop kit stays on its painted bays
        nbs = 0 if L < 3.4 * 0.55 else max(1, round(L / 3.4))
        if fbands[0] == B_SHOP and nbs >= 1:
            ent = nbs // 2 if (e is door_e and nbs >= 2) else None
            parts = [(0, nbs)] if ent is None else [(0, ent), (ent + 1, nbs)]
            for i0, i1 in parts:
                if i1 - i0 < 1:
                    continue
                sub = apartments_sub(e, i0 / nbs, i1 / nbs)
                blk_shopfront(mesh, v, sub, ys[0], ys[1], i1 - i0, (i1 - i0) // 2 if i1 - i0 >= 3 else None, sign, trim,
                              cap=False)
            if ent is not None:
                apartments_entrance(mesh, e, ent / nbs, (ent + 1) / nbs, ys[1] - 0.4, o["hood"])
        # the flats: a sill course under the 2nd floor and under the top floor, paired sills
        # between; lintels on every window; proud frames on the two lowest floors
        for k in range(1, nflo):
            band = fbands[k]
            if isinstance(band, str):
                continue
            nb = 0 if L < bays.get(band, 2.9) * 0.55 else max(1, round(L / bays.get(band, 2.9)))
            if nb < 1:
                continue
            skip = {i for i in range(nb) if any(abs((i + 0.5) / nb - (j + 0.5) / nbw) < 0.5 / nb for j in bows)}
            apartments_windows(dm, band, e, ys[k], ys[k + 1], nb, trim, skip=skip,
                               sill="course" if k in (1, nflo - 1) else "pair",
                               frame="blk_frame_white" if k <= 2 else None)
        apartments_entablature(mesh, e, y_eave, rim, v.cornice_h, v.lip, o["cornice"], o["cresting"])
        # the slot to an equally tall neighbour: party walls stand SHARED_INSET back on both sides,
        # so the cornices stop 8 cm apart and the sky shows through; fill it with the profile
        nxt = [f for f in info if f["outer"] and f["ra"] == e["rb"]]
        if nxt and nxt[0]["party"] and nxt[0]["nh"] >= v.top - 0.6:
            f = nxt[0]
            fu = ((f["b"][0] - f["a"][0]) / f["L"], (f["b"][1] - f["a"][1]) / f["L"])
            g = min(0.2, 2 * SHARED_INSET / max(0.3, abs(eu[0] * fu[1] - eu[1] * fu[0])))
            q = row_off(b, eu, g)
            yc = rim - v.cornice_h
            for y0, y1, d in ((y_eave, yc - 0.2, 0.04), (yc - 0.2, yc, v.lip * 0.45), (yc, rim, v.lip)):
                blk_slab(mesh, o["cornice"], b, q, n, y0, y1, d, back=-0.3, ends=False, bottom=True)


def ord_conf_shop(b, v, r, c):
    v.style = "brick"
    v.ord["fascia"] = ("ord_fascia_red", "ord_fascia_blue", "ord_fascia_char")[r.randrange(3)]
    v.parapet = 1.0
    v.lip, v.cornice_h, v.trim_mat = 0.12, 0.3, "trim_stone"
    v.use = "retail"
    v.mech = True   # blocks: vents and units (blk_roof)


def ord_conf_auto(b, v, r, c):
    o = v.ord
    v.style = "limestone" if b.ref in ORD_LIMESTONE else ("buff" if r.random() < 0.4 else "brick")
    o["upper"] = {"limestone": B_LIME_STRIP, "buff": B_ORD_UPPER_BUFF, "brick": B_ORD_UPPER}[v.style]
    north = ord_comm_offset(*c) > 0
    o["bay"] = r.uniform(6.0, 7.2) if north else r.uniform(7.5, 10.0)   # the north strip is 2.5x narrower
    o["rear"] = b.ref in ORD_REAR
    o["wide"] = b.ref in ORD_WIDE
    o["door_t"] = 0.1 if r.random() < 0.5 else 0.9
    o["n_up"] = 5 if b.ref == "relation/65269" else None   # Fuller: six storeys under the penthouse
    if b.ref not in HEIGHT_OVERRIDES and not b.tags.get("height"):
        # no filing: OSM's level count at showroom storeys of ~4.2 m (8.6 m in the checklist = 2 levels)
        v.top = 4.2 * max(1, int(round(v.levels))) + 1.3 - 1.4
    v.tint = None
    v.parapet = 1.3
    v.lip, v.cornice_h, v.trim_mat = 0.12, 0.32, "ord_cream"
    v.mech = True   # shops-auto: rooftop units on every roof of the row (shops_auto_roof)
    if b.tags.get("building", "") in ("retail", "commercial", "industrial"):
        v.use = "retail"


def ord_storeys(v, y_eave):
    """(storey lines, bands on the street front, bands elsewhere, bay width per band). A band is an
    atlas band, or a flat material name for a plain storey."""
    o, t = v.ord, v.otype
    if t == "row":
        n = o["levels"]
        base = 1.4                                   # the raised basement, half above the pavement
        parl = min(3.6, (y_eave - base) / n * 1.15)  # the taller parlour floor
        rest = (y_eave - base - parl) / max(1, n - 1)
        ys = [-0.2, base] + [base + parl + rest * k for k in range(n)]
        ys[-1] = y_eave
        body = [o["body"]] * n
        body[-1] = o["top"]
        front, other = [B_ORD_BASE] + body, [B_ORD_BASE] + [o["body"]] * n
        if o["shop"]:
            ys = [ys[0]] + ys[2:]
            front, other = [B_SHOP] + body[1:], [o["body"]] * n
        bays = {o["body"]: 2.4, o["top"]: 2.4, B_ORD_BASE: 2.4, B_SHOP: 3.5}
    elif t == "apt":
        n = o["floors"]
        ys = [-0.2, 4.6] + [4.6 + (y_eave - 4.6) * k / n for k in range(1, n + 1)]
        front, other = [B_SHOP] + [B_HOTEL] * n, [B_BRICK_GROUND] + [B_BRICK] * n
        bays = {B_SHOP: 3.4, B_HOTEL: 3.1, B_BRICK_GROUND: 2.9, B_BRICK: 2.9}
    elif t == "shop":
        g = min(4.4, y_eave - 1.0)
        f = min(g + 1.1, y_eave)
        ys = [-0.2, g, f] + ([y_eave] if y_eave - f > 0.3 else [])
        front = [B_SHOP, o["fascia"], "wall_brick"][:len(ys) - 1]
        other = ["wall_brick"] * (len(ys) - 1)
        bays = {B_SHOP: 3.2}
    else:  # auto
        up = o["upper"]
        if y_eave < 7.0:
            ys = [-0.2, y_eave]
            front, other = [B_ORD_SHOW], [up]
        else:
            g = max(4.4, min(5.6, y_eave * 0.42))
            n = o["n_up"] or max(1, round((y_eave - g) / 4.2))
            ys = [-0.2, g] + [g + (y_eave - g) * k / n for k in range(1, n + 1)]
            front, other = [B_ORD_SHOW] + [up] * n, [up] * (n + 1)
        if o["rear"]:
            front = other
        bays = {B_ORD_SHOW: o["bay"], B_ORD_UPPER: o["bay"] / 2, B_ORD_UPPER_BUFF: o["bay"] / 2, B_LIME_STRIP: o["bay"] / 3}
    return ys, front, other, bays


def ord_box_strip(mesh, mat, a, b, nrm, y0, y1, d):
    """A horizontal moulding d metres proud of the wall a->b, between heights y0 and y1."""
    a2 = (a[0] + nrm[0] * d, a[1] + nrm[1] * d)
    b2 = (b[0] + nrm[0] * d, b[1] + nrm[1] * d)
    mesh.wall(mat, a2, b2, y0, y1)
    mesh.face(mat, [(a2[0], y1, -a2[1]), (b2[0], y1, -b2[1]), (b[0], y1, -b[1]), (a[0], y1, -a[1])])
    mesh.face(mat, [(a[0], y0, -a[1]), (b[0], y0, -b[1]), (b2[0], y0, -b2[1]), (a2[0], y0, -a2[1])])


def row_face(m, mat, pts, want):
    """A planar convex polygon of 3D points, wound so it faces `want` (a 3D vector)."""
    nx = ny = nz = 0.0
    n = len(pts)
    for i in range(n):
        x1, y1, z1 = pts[i]
        x2, y2, z2 = pts[(i + 1) % n]
        nx += (y1 - y2) * (z1 + z2)
        ny += (z1 - z2) * (x1 + x2)
        nz += (x1 - x2) * (y1 + y2)
    if nx * want[0] + ny * want[1] + nz * want[2] < 0:
        pts = pts[::-1]
    m.face(mat, pts)


def row_p3(p, y):
    return (p[0], y, -p[1])


def row_d3(d, y=0.0):
    """A 2D direction (east, north) as a 3D vector, with an optional vertical part."""
    return (d[0], y, -d[1])


def row_off(p, d, k):
    return (p[0] + d[0] * k, p[1] + d[1] * k)


def row_ledge(m, mat, a, b, nrm, y0, y1, d, top=True, bottom=True, ends=True):
    """A moulding d metres proud of the wall a->b between y0 and y1: front, ends, and the top and
    underside where they can be seen (no back: it sits on the wall)."""
    a2, b2 = row_off(a, nrm, d), row_off(b, nrm, d)
    m.wall(mat, a2, b2, y0, y1)
    if ends:
        m.wall(mat, a, a2, y0, y1)
        m.wall(mat, b2, b, y0, y1)
    if top:
        row_face(m, mat, [row_p3(a, y1), row_p3(b, y1), row_p3(b2, y1), row_p3(a2, y1)], (0, 1, 0))
    if bottom:
        row_face(m, mat, [row_p3(a, y0), row_p3(b, y0), row_p3(b2, y0), row_p3(a2, y0)], (0, -1, 0))


def row_block(m, mat, c, eu, nrm, hw, d, y0, y1, top=True, bottom=False):
    """A block standing on the wall at c: 2*hw wide, d deep."""
    row_ledge(m, mat, row_off(c, eu, -hw), row_off(c, eu, hw), nrm, y0, y1, d, top, bottom)


def row_console(m, mat, c, eu, nrm, hw, d, ytop, h):
    """A cornice bracket under a soffit at ytop: deep at the top, tapering back to the wall."""
    l, r = row_off(c, eu, -hw), row_off(c, eu, hw)
    lo, ro = row_off(l, nrm, d), row_off(r, nrm, d)
    yo = ytop - h * 0.4
    row_face(m, mat, [row_p3(l, ytop), row_p3(l, ytop - h), row_p3(lo, yo), row_p3(lo, ytop)], row_d3((-eu[0], -eu[1])))
    row_face(m, mat, [row_p3(r, ytop), row_p3(r, ytop - h), row_p3(ro, yo), row_p3(ro, ytop)], row_d3(eu))
    m.wall(mat, lo, ro, yo, ytop)
    row_face(m, mat, [row_p3(l, ytop - h), row_p3(r, ytop - h), row_p3(ro, yo), row_p3(lo, yo)], row_d3(nrm, -1.0))


def row_bar(m, mat, P, Q, w):
    """A square bar between two 3D points, half-width w (railings, posts, handrails)."""
    t = (Q[0] - P[0], Q[1] - P[1], Q[2] - P[2])
    L = math.sqrt(t[0] ** 2 + t[1] ** 2 + t[2] ** 2) or 1.0
    t = (t[0] / L, t[1] / L, t[2] / L)
    s = (t[2], 0.0, -t[0]) if abs(t[1]) < 0.95 else (1.0, 0.0, 0.0)
    ls = math.sqrt(s[0] ** 2 + s[2] ** 2) or 1.0
    s = (s[0] / ls, 0.0, s[2] / ls)
    u = (t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0])
    for a, b in ((s, u), (u, s)):
        for sg in (1, -1):
            o = (a[0] * w * sg, a[1] * w * sg, a[2] * w * sg)
            q = (b[0] * w, b[1] * w, b[2] * w)
            pts = [(P[0] + o[0] - q[0], P[1] + o[1] - q[1], P[2] + o[2] - q[2]),
                   (Q[0] + o[0] - q[0], Q[1] + o[1] - q[1], Q[2] + o[2] - q[2]),
                   (Q[0] + o[0] + q[0], Q[1] + o[1] + q[1], Q[2] + o[2] + q[2]),
                   (P[0] + o[0] + q[0], P[1] + o[1] + q[1], P[2] + o[2] + q[2])]
            row_face(m, mat, pts, (a[0] * sg, a[1] * sg, a[2] * sg))


def row_window_px(band):
    """The painted window's frame (x0, y0, x1, y1, logical pixels) of a band, or None."""
    rects = WINDOWS.get(band)
    if not rects or band not in ROW_TRIM:
        return None
    x0, y0, x1, y1 = rects[0]
    return x0 - 3, y0 - 3, x1 + 3, y1 + 3


def row_sill_y(band, y0, y1, thin=False):
    """(bottom, top) of the stone sill under a band's painted window, in metres."""
    f = row_window_px(band)
    if f is None:
        return None
    h = y1 - y0
    top = y1 - h * f[3] / BAND_H
    return top - max(0.08 if thin else 0.12, h * (2 if thin else 4) / BAND_H), top


def row_win_trim(m, band, a, b, nrm, y0, y1, nb, bays, mat, sill=True, deep=False):
    """Sills and lintels (or a keystone) round the painted windows of the listed bays of one storey
    of the wall a->b, tiled nb bays across: exactly on the band's own window rectangle."""
    f = row_window_px(band)
    if f is None:
        return
    fx0, fy0, fx1, fy1 = f
    h = y1 - y0
    L = dist(a, b)
    eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    kinds = ROW_TRIM[band]
    s0, s1 = row_sill_y(band, y0, y1)
    lt = y1 - h * max(0, fy0 - 5) / BAND_H
    lb = y1 - h * fy0 / BAND_H
    for i in bays:
        def at(px):
            return row_off(a, eu, L * (i + px / TEX_W) / nb)
        if sill:
            row_ledge(m, mat, at(fx0 - 4), at(fx1 + 4), nrm, s0, s1, 0.09, top=s1 < 2.2, bottom=s0 > 1.2, ends=s1 < 2.2)
        if "flat" in kinds:
            row_ledge(m, mat, at(fx0 - 5), at(fx1 + 5), nrm, lb, lt, 0.13 if deep else 0.07, top=lt < 1.7, bottom=True,
                      ends=deep)
        elif "key" in kinds:
            row_ledge(m, mat, at(60), at(68), nrm, y1 - h * 13 / BAND_H, y1 - h * 4 / BAND_H, 0.08, top=False)


def row_trim_mat(v, pat):
    if pat:
        return pat["trim"]
    if ((getattr(v, "ord", None) or {}).get("rows") or {}).get("idiom") == "queen":
        return "row_trim_brown"   # rock-face brownstone trim on red brick (b5 8a Types A and D)
    return {"brownstone": "row_trim_brown", "rowlime": "row_trim_lime"}.get(v.style, "trim_stone")


def ord_bow(mesh, ctx, v, p0, p3, nrm, ys, bands, k0, mat, depth, trim="trim_stone", spec=None):
    """A bow standing on the wall between p0 and p3, from storey k0 up to the eaves; corbelled out
    over the storey below when it does not start at the ground. Without `spec` (the apartment
    houses): three facets, one window each, and a plain cap. With `spec` (row houses): "curved"
    is five facets with the three middle ones glazed (a bowfront's curved triple), "poly" three;
    stone sills and lintels or sill courses round it, its own cornice and brackets at the house's
    cornice line, and a copper turret cap above the roof if asked. "box" (rows pass): a square bay,
    its front glazed with spec["wins"] windows, its cheeks blank; spec["rows_cornice"] other than
    "bracket" draws that cornice type (rows_cornice) round it instead of brackets."""
    w = dist(p0, p3)
    eu = ((p3[0] - p0[0]) / w, (p3[1] - p0[1]) / w)
    wins = {}
    if spec and spec.get("shape") == "box":
        pts = [p0, row_off(p0, nrm, depth), row_off(p3, nrm, depth), p3]
        glazed = {1}
        wins = {1: spec.get("wins", 1)}
    elif spec and spec.get("shape") == "curved":
        s = min(depth, w * 0.45)
        R = (w * w / 4 + s * s) / (2 * s)
        th = math.asin(min(1.0, w / 2 / R))
        mid = row_off(row_off(p0, eu, w / 2), nrm, s - R)
        pts = []
        for f in (0.0, 0.13, 0.38, 0.62, 0.87, 1.0):
            ang = -th + 2 * th * f
            pts.append(row_off(row_off(mid, eu, R * math.sin(ang)), nrm, R * math.cos(ang)))
        pts[0], pts[-1] = p0, p3
        glazed = {1, 2, 3}
    else:
        s = min(depth, w * 0.28)
        pts = [p0, row_off(row_off(p0, eu, s), nrm, depth), row_off(row_off(p3, eu, -s), nrm, depth), p3]
        glazed = {0, 1, 2}
    facets = list(zip(pts, pts[1:]))
    for k in range(k0, len(ys) - 1):
        vb, vt = band_v(bands[k])
        for fi, (s0, s1) in enumerate(facets):
            if fi in glazed:
                nw = wins.get(fi, 1)
                mesh.wall(mat, s0, s1, ys[k], ys[k + 1], (0.0, float(nw), vb, vt))
                light_windows(ctx, v, bands[k], s0, s1, ys[k], ys[k + 1], nw, right_normal(s0, s1), floor=k)
            else:
                mesh.wall(mat, s0, s1, ys[k], ys[k + 1], (BLANK_U[0], BLANK_U[1], vb, vt))
    ring = oriented(list(pts), True)
    if spec is None:
        yt = ys[-1]
        for s0, s1 in facets:
            mesh.wall(trim, s0, s1, yt, yt + 0.3)
        mesh.flat(trim, [ring], yt + 0.3, True)
        if k0 > 0:
            mesh.flat(trim, [ring], ys[k0], False)
        return
    det = mesh.detail
    tm = spec["trim"]
    # sills and lintels on the glazed facets, or sill courses carried round every facet
    for k in range(max(k0, 0), len(ys) - 1):
        band = bands[k]
        sy = row_sill_y(band, ys[k], ys[k + 1], thin=spec.get("course") == "thin")
        for fi, (s0, s1) in enumerate(facets):
            fn = right_normal(s0, s1)
            if fi in glazed:
                nw = wins.get(fi, 1)
                row_win_trim(det, band, s0, s1, fn, ys[k], ys[k + 1], nw, range(nw), tm, sill=not spec.get("course"))
                if spec.get("head") and 1 <= k <= 2:
                    rows_heads(det, band, s0, s1, fn, ys[k], ys[k + 1], nw, range(nw), tm, spec["head"])
            if spec.get("course") and sy and k > 0:
                row_ledge(det, tm, s0, s1, fn, sy[0], sy[1], 0.08, top=sy[1] < 2.2, bottom=True)
    if k0 > 0:
        # corbel: a sloped stone underside from the oriel's floor back into the wall
        yb = ys[k0]
        drop = min(1.0, (yb - ys[k0 - 1]) * 0.3)

        def chord(p):
            t = (p[0] - p0[0]) * eu[0] + (p[1] - p0[1]) * eu[1]
            return row_off(p0, eu, t)
        for s0, s1 in facets:
            row_face(mesh, tm, [row_p3(s0, yb), row_p3(s1, yb), row_p3(chord(s1), yb - drop), row_p3(chord(s0), yb - drop)],
                     row_d3(right_normal(s0, s1), -1.0))
        row_ledge(det, tm, row_off(p0, eu, -0.05), row_off(p3, eu, 0.05), nrm, yb - drop - 0.12, yb - drop, 0.06, top=False)
    # the oriel's own cornice, continuing the house's: front at `lip` from every facet
    cb, ct, lip = spec["cornice"]
    lines = [(row_off(s0, right_normal(s0, s1), lip), row_off(s1, right_normal(s0, s1), lip)) for s0, s1 in facets]
    wl = (row_off(p0, nrm, lip), row_off(p3, nrm, lip))

    def meet(l1, l2):
        (a1, b1), (a2, b2) = l1, l2
        d1 = (b1[0] - a1[0], b1[1] - a1[1])
        d2 = (b2[0] - a2[0], b2[1] - a2[1])
        den = d1[0] * d2[1] - d1[1] * d2[0]
        if abs(den) < 1e-9:
            return b1
        t = ((a2[0] - a1[0]) * d2[1] - (a2[1] - a1[1]) * d2[0]) / den
        return (a1[0] + d1[0] * t, a1[1] + d1[1] * t)
    q = [meet(wl, lines[0])] + [meet(lines[i], lines[i + 1]) for i in range(len(lines) - 1)] + [meet(lines[-1], wl)]
    for i in range(len(q) - 1):
        mesh.wall(spec["cmat"], q[i], q[i + 1], cb, ct)
        quad = [pts[i], pts[i + 1], q[i + 1], q[i]]
        row_face(mesh, spec["cmat"], [row_p3(p, cb) for p in quad], (0, -1, 0))
        row_face(mesh, spec["cmat"], [row_p3(p, ct) for p in quad], (0, 1, 0))
    if cb > ys[-1] + 0.01:
        for s0, s1 in facets:
            mesh.wall(mat, s0, s1, ys[-1], cb, (BLANK_U[0], BLANK_U[1]) + band_v(bands[-1]))
    mesh.flat(spec["cmat"], [ring], ct, True)
    rc = spec.get("rows_cornice") or "bracket"
    for s0, s1 in facets:
        L = dist(s0, s1)
        fe = ((s1[0] - s0[0]) / L, (s1[1] - s0[1]) / L)
        fn = right_normal(s0, s1)
        if rc != "bracket":
            rows_cornice(det, rc, s0, s1, fn, cb, lip, spec["cmat"])
            continue
        n = max(1, int(L / 0.8))
        for j in range(n):
            row_console(det, spec["cmat"], row_off(s0, fe, L * (j + 0.5) / n), fe, fn,
                        spec["bw"], lip - 0.06, cb, spec["bh"])
    for y0, y1, d in spec.get("rows_courses") or ():
        # the house's water table and belt courses carried round the bay
        if y0 >= ys[k0] - 0.01:
            for s0, s1 in facets:
                row_ledge(det, tm, s0, s1, right_normal(s0, s1), y0, y1, d, top=y1 < 2.2, bottom=y0 > 1.2)
    if spec.get("turret"):
        # copper turret cap over the oriel, standing about 3 m above the parapet (facades.json 468)
        drum = ct + 0.9
        mesh.prism(spec["cmat"], ring, ct, drum)
        cap = offset_ring(ring, 0.12)
        mesh.flat("row_copper", [cap], drum, False)
        mesh.pyramid("row_copper", cap, drum, drum + 2.1)
        cx = sum(p[0] for p in ring) / len(ring)
        cy = sum(p[1] for p in ring) / len(ring)
        row_bar(det, "row_copper", (cx, drum + 2.0, -cy), (cx, drum + 2.6, -cy), 0.04)


def ord_door(mesh, c, eu, nrm, yf, hw, h, leaf="door", trim="trim_stone"):
    mesh.box(trim, (c[0] + nrm[0] * 0.08, c[1] + nrm[1] * 0.08), eu, hw + 0.18, 0.12, yf, yf + h + 0.35, top_mat=trim)
    mesh.box(leaf, (c[0] + nrm[0] * 0.18, c[1] + nrm[1] * 0.18), eu, hw, 0.06, yf, yf + h, top_mat=leaf)


ROW_LEAF = 0.17   # door leaves and transoms stand this far proud of the wall, in front of the lit quads (0.12)


def row_door(mesh, ctx, v, c, eu, nrm, yf, hw, h, tr, kind, leaf, trim, rng, head=None):
    """A row-house entrance: panelled leaf and a glazed transom in a stone door case of pilasters
    and an entablature, or a hood on consoles ("hood"), or a round-arched opening with a glazed
    lobby door set back in it ("arch"). The leaf is on the main mesh, the case on the detail tier."""
    det = mesh.detail
    top = yf + h + tr
    if kind == "arch":
        span = hw + 0.18
        spring = yf + h * 0.72
        for sg in (-1, 1):
            row_block(det, trim, row_off(c, eu, sg * (span + 0.2)), eu, nrm, 0.2, 0.34, yf - 0.02, spring, top=False)
        K = 7
        for k in range(K):
            a0, a1 = math.pi * k / K, math.pi * (k + 1) / K
            pi0 = row_off(c, eu, span * math.cos(a0))
            pi1 = row_off(c, eu, span * math.cos(a1))
            po0 = row_off(c, eu, (span + 0.4) * math.cos(a0))
            po1 = row_off(c, eu, (span + 0.4) * math.cos(a1))
            yi0, yi1 = spring + span * math.sin(a0), spring + span * math.sin(a1)
            yo0, yo1 = spring + (span + 0.4) * math.sin(a0), spring + (span + 0.4) * math.sin(a1)
            f = [row_p3(row_off(p, nrm, 0.34), y) for p, y in ((pi0, yi0), (po0, yo0), (po1, yo1), (pi1, yi1))]
            row_face(det, trim, f, row_d3(nrm))
            # the soffit of the arch, back to the glass
            ins = [row_p3(row_off(pi0, nrm, 0.34), yi0), row_p3(row_off(pi1, nrm, 0.34), yi1),
                   row_p3(row_off(pi1, nrm, ROW_LEAF), yi1), row_p3(row_off(pi0, nrm, ROW_LEAF), yi0)]
            row_face(det, trim, ins, (-(math.cos(a0) + math.cos(a1)) * eu[0] / 2, -1.0, (math.cos(a0) + math.cos(a1)) * eu[1] / 2))
        for sg in (-1, 1):
            p = row_off(c, eu, sg * span)
            q2 = row_off(p, nrm, 0.34)
            row_face(det, trim, [row_p3(row_off(p, nrm, ROW_LEAF), yf), row_p3(q2, yf), row_p3(q2, spring), row_p3(row_off(p, nrm, ROW_LEAF), spring)],
                     row_d3((-eu[0] * sg, -eu[1] * sg)))
        # glazed lobby door and the fanlight in the arch, set back at the leaf plane
        g = [row_off(row_off(c, eu, span * math.cos(math.pi * k / 8)), nrm, ROW_LEAF) for k in range(9)]
        row_face(mesh, "glass_dark", [row_p3(p, spring + span * math.sin(math.pi * k / 8)) for k, p in enumerate(g)], row_d3(nrm))
        ga, gb = row_off(row_off(c, eu, -span), nrm, ROW_LEAF), row_off(row_off(c, eu, span), nrm, ROW_LEAF)
        mesh.wall("glass_dark", ga, gb, yf, spring)
        row_bar(det, "row_door_black", row_p3(row_off(c, nrm, ROW_LEAF + 0.02), yf), row_p3(row_off(c, nrm, ROW_LEAF + 0.02), spring), 0.04)
        row_bar(det, "row_door_black", row_p3(row_off(ga, nrm, 0.02), yf + h * 0.55), row_p3(row_off(gb, nrm, 0.02), yf + h * 0.55), 0.03)
        if ctx.lit is not None:
            _lit_quad(ctx, ga, gb, nrm, 0.01, 0.1, 0.9, yf + 0.3, spring - 0.1, "lit_warm", [(16.3, 30.5)])
        if head is not None and head > spring + 0.3:
            # a plain stone field round the arch, over the window painted in the door's bay
            row_block(mesh, trim, c, eu, nrm, span + 0.6, 0.05, spring, head - 0.08, top=False)
        return spring + span + 0.4
    # pilasters and the head
    pw = 0.13
    for sg in (-1, 1):
        row_block(det, trim, row_off(c, eu, sg * (hw + pw + 0.02)), eu, nrm, pw, 0.3, yf - 0.02, top, top=False)
    if kind == "hood":
        row_block(det, trim, c, eu, nrm, hw + 0.42, 0.62, top + 0.12, top + 0.34, top=True, bottom=True)
        for sg in (-1, 1):
            row_console(det, trim, row_off(c, eu, sg * (hw + 0.2)), eu, nrm, 0.07, 0.56, top + 0.12, 0.42)
    else:
        row_block(det, trim, c, eu, nrm, hw + 0.36, 0.36, top, top + 0.22, top=top + 0.22 < 1.7, bottom=True)
        row_block(det, trim, c, eu, nrm, hw + 0.44, 0.44, top + 0.22, top + 0.36, top=True, bottom=True)
    # reveals, leaf, panels, transom
    for sg in (-1, 1):
        p = row_off(row_off(c, eu, sg * hw), nrm, ROW_LEAF)
        q2 = row_off(row_off(c, eu, sg * hw), nrm, 0.3)
        row_face(det, trim, [row_p3(p, yf), row_p3(q2, yf), row_p3(q2, top), row_p3(p, top)], row_d3((-eu[0] * sg, -eu[1] * sg)))
    a = row_off(row_off(c, eu, -hw), nrm, ROW_LEAF)
    b = row_off(row_off(c, eu, hw), nrm, ROW_LEAF)
    mesh.wall(leaf, a, b, yf, yf + h)
    row_face(det, trim, [row_p3(row_off(a, nrm, 0.13), top), row_p3(row_off(b, nrm, 0.13), top), row_p3(b, top), row_p3(a, top)], (0, -1, 0))
    for cx in (-0.5, 0.5):
        for y0, y1 in ((0.12, 0.42), (0.52, 0.92)):
            pc = row_off(row_off(c, eu, cx * hw), nrm, ROW_LEAF + 0.02)
            det.wall("row_panel", row_off(pc, eu, -hw * 0.36), row_off(pc, eu, hw * 0.36), yf + h * y0, yf + h * y1)
    if tr > 0.15:
        mesh.wall("glass_dark", a, b, yf + h + 0.07, top - 0.02)
        row_ledge(det, trim, a, b, nrm, yf + h, yf + h + 0.07, 0.03, top=True, bottom=True)
        if ctx.lit is not None and rng.random() < 0.8:
            _lit_quad(ctx, a, b, nrm, 0.01, 0.06, 0.94, yf + h + 0.1, top - 0.05, "lit_warm", [(16.0 + rng.random(), 30.0)])
    return top + 0.36


def ord_stoop(mesh, c, eu, nrm, yf, hw, mat="ord_brownstone", steps=None, rail=True, depth=1.65):
    """Masonry stoop: a landing at the parlour floor and a flight of steps down to the pavement,
    between stone cheeks carrying black iron handrails (rails on the detail tier)."""
    n = steps or max(3, min(7, round(yf / 0.22)))
    r = yf / n
    land = min(0.7, depth * 0.42)
    t = (depth - land) / max(1, n - 1)
    sw = hw + 0.3
    l, rr = row_off(c, eu, -sw), row_off(c, eu, sw)
    for k in range(n):
        y = yf - k * r
        d0 = 0.0 if k == 0 else land + (k - 1) * t
        d1 = land + k * t
        row_face(mesh, mat, [row_p3(row_off(l, nrm, d0), y), row_p3(row_off(rr, nrm, d0), y),
                             row_p3(row_off(rr, nrm, d1), y), row_p3(row_off(l, nrm, d1), y)], (0, 1, 0))
        mesh.wall(mat, row_off(l, nrm, d1), row_off(rr, nrm, d1), -0.1 if k == n - 1 else y - r, y)
    D = land + (n - 1) * t
    ch = 0.14   # cheek top above the nosings
    cw = 0.17
    for sg in (-1, 1):
        i0 = row_off(c, eu, sg * sw)
        o0 = row_off(c, eu, sg * (sw + cw))
        prof = [(0.0, -0.1), (D, -0.1), (D, r + ch), (land, yf + ch), (0.0, yf + ch)]
        for base, want in ((o0, (eu[0] * sg, eu[1] * sg)), (i0, (-eu[0] * sg, -eu[1] * sg))):
            row_face(mesh, mat, [row_p3(row_off(base, nrm, dd), yy) for dd, yy in prof], row_d3(want))
        row_face(mesh, mat, [row_p3(row_off(i0, nrm, 0), yf + ch), row_p3(row_off(o0, nrm, 0), yf + ch),
                             row_p3(row_off(o0, nrm, land), yf + ch), row_p3(row_off(i0, nrm, land), yf + ch)], (0, 1, 0))
        row_face(mesh, mat, [row_p3(row_off(i0, nrm, land), yf + ch), row_p3(row_off(o0, nrm, land), yf + ch),
                             row_p3(row_off(o0, nrm, D), r + ch), row_p3(row_off(i0, nrm, D), r + ch)], row_d3(nrm, 1.0))
        e0, e1 = (o0, i0) if sg < 0 else (i0, o0)
        mesh.wall(mat, row_off(e0, nrm, D), row_off(e1, nrm, D), -0.1, r + ch)
        if rail:
            m = row_off(c, eu, sg * (sw + cw / 2))
            rh = 0.86
            top_in = row_p3(row_off(m, nrm, 0.05), yf + ch + rh)
            top_out = row_p3(row_off(m, nrm, land), yf + ch + rh)
            foot = row_p3(row_off(m, nrm, D - 0.08), r + ch + rh)
            det = mesh.detail
            row_bar(det, "ord_iron", top_in, top_out, 0.025)
            row_bar(det, "ord_iron", top_out, foot, 0.025)
            row_bar(det, "ord_iron", row_p3(row_off(m, nrm, D - 0.08), r + ch), (foot[0], foot[1] + 0.1, foot[2]), 0.035)
            k = max(2, int((D - land) / 0.28))
            for j in range(1, k):
                dd = land + (D - 0.08 - land) * j / k
                yy = yf + ch + (r - yf) * (dd - land) / (D - 0.08 - land)
                pb = row_off(m, nrm, dd)
                det.wall("ord_iron", row_off(pb, nrm, 0.014 * sg), row_off(pb, nrm, -0.014 * sg), yy, yy + rh)
    return D


def ord_rail(mesh, p, q, h=0.95, base=0.0, curb=True, mat="ord_iron"):
    """Flat-black iron area railing on a low stone curb: top and bottom rails, posts at the ends and
    close-set pickets facing the street (the right of p->q). All on the detail tier."""
    L = dist(p, q)
    if L < 0.4:
        return
    det = mesh.detail
    eu = ((q[0] - p[0]) / L, (q[1] - p[1]) / L)
    nrm = right_normal(p, q)
    y0 = base
    if curb:
        row_ledge(det, "row_trim_brown", row_off(p, nrm, -0.12), row_off(q, nrm, -0.12), nrm, base - 0.05, base + 0.18, 0.24,
                  top=True, bottom=False)
        y0 = base + 0.18
    row_bar(det, mat, row_p3(p, base + h - 0.03), row_p3(q, base + h - 0.03), 0.022)
    det.wall(mat, row_off(p, nrm, 0.02), row_off(q, nrm, 0.02), y0 + 0.06, y0 + 0.1)
    for pp in (p, q):
        row_bar(det, mat, row_p3(pp, y0), row_p3(pp, base + h + 0.08), 0.035)
    k = int(L / 0.15)
    for j in range(1, k):
        c = row_off(p, eu, L * j / k)
        det.wall(mat, row_off(row_off(c, eu, -0.011), nrm, 0.015), row_off(row_off(c, eu, 0.011), nrm, 0.015), y0, base + h)


def ord_gable(mesh, c, eu, nrm, y, w, rise, mat, band, cap="trim_stone"):
    """Stepped (Flemish) gable over one house front: three coped steps on the parapet."""
    vb, vt = band_v(band)
    steps = 3
    for k in range(steps):
        hw = w / 2 * (1 - 0.27 * k)
        y0, y1 = y + rise * k / steps, y + rise * (k + 1) / steps
        p = (c[0] - eu[0] * hw + nrm[0] * 0.05, c[1] - eu[1] * hw + nrm[1] * 0.05)
        q = (c[0] + eu[0] * hw + nrm[0] * 0.05, c[1] + eu[1] * hw + nrm[1] * 0.05)
        pb = (p[0] - nrm[0] * 0.35, p[1] - nrm[1] * 0.35)
        qb = (q[0] - nrm[0] * 0.35, q[1] - nrm[1] * 0.35)
        mesh.wall(mat, p, q, y0, y1, (BLANK_U[0], BLANK_U[1], vb, vt))
        mesh.wall("wall_brick", qb, pb, y0, y1)
        mesh.wall("wall_brick", pb, p, y0, y1)
        mesh.wall("wall_brick", q, qb, y0, y1)
        cc = (c[0] - nrm[0] * 0.12, c[1] - nrm[1] * 0.12)
        mesh.box(cap, cc, eu, hw + 0.08, 0.26, y1, y1 + 0.14, top_mat=cap, bottom=True)   # (seen from below)
    return y + rise + 0.14


def row_layout(v, e):
    """The houses along a row's street front, in window units (bays) of equal width: per house
    its units, its door unit, its bows or oriels (unit spans), and its kinds. Survey-described houses
    take their facades.json pattern; the rest the generic type with seeded variation."""
    o = v.ord
    pat = o.get("pat")
    rng = random.Random(h32(v.key + "|rows"))
    houses = []
    if pat:
        n = pat["nwin"]
        left = rng.random() < 0.5
        hs = {"u0": 0, "n": n, "shape": pat["bow"], "k0": pat["bow_from"], "kind": pat["door"],
              "leaf": "row_door_black", "steps": pat["steps"], "area": pat["area"]}
        if pat.get("oriels") == 2:
            hs["door"], hs["bows"] = 2, [(0, 2), (3, 5)]
        elif pat["bow"]:
            hs["door"], hs["bows"] = (0, [(1, 3)]) if left else (2, [(0, 2)])
        else:
            hs["door"], hs["bows"] = pat["door_unit"], []
        houses.append(hs)
        o["nwin"] = n
        return houses
    nh = o["nh"]
    unit = e["L"] / (3 * nh)
    for h in range(nh):
        left = rng.random() < 0.5
        u0 = 3 * h
        hs = {"u0": u0, "n": 3, "door": u0 if left else u0 + 2, "k0": 1 if o["shop"] else 0,
              "kind": "hood" if rng.random() < 0.35 else "case",
              "leaf": ("door", "row_door_black", "row_door_green", "row_door_red")[rng.randrange(4)],
              "steps": None, "area": True, "bows": [], "shape": "curved" if rng.random() < 0.6 else "poly"}
        if rng.random() < o["bow_share"] and unit > 1.5:
            hs["bows"] = [(u0 + 1, u0 + 3) if left else (u0, u0 + 2)]
        houses.append(hs)
    o["nwin"] = 3 * nh
    rs = o.get("rows")
    if rs:
        # rows pass (own seed): octagonal bays on the Jacobethan fronts (8a Type D), square bays on
        # the C1 terrace blocks (8b Type C) and on a share of Bay State Road (8b Type B "bow or
        # square bays"), round-arched entrances on the Romanesque ones
        rr = random.Random(h32(v.key + "|rows3"))
        bsr = "Bay State Road" in (v.tags.get("addr:street") or "") or getattr(v, "front_street", None) == "Bay State Road"
        for hs in houses:
            x = rr.random()
            if rs["idiom"] == "jacobethan":
                hs["shape"] = "poly"
            elif rs["idiom"] == "terrace":
                hs["shape"] = "box" if o["levels"] >= 4 else hs["shape"]
            elif bsr and x < 0.3:
                hs["shape"] = "box"
            if rs["arch"]:
                hs["kind"] = "arch"
            if v.key.split("#")[0] in ROWS_FEDERAL_BOW:
                hs["shape"] = "curved"
                if not hs["bows"]:
                    hs["bows"] = [(hs["u0"] + 1, hs["u0"] + 3) if hs["door"] == hs["u0"] else (hs["u0"], hs["u0"] + 2)]
    return houses


def row_lit_runs(units, skip):
    """Contiguous runs [i0, i1) of window units not in `skip`."""
    runs, i0 = [], None
    for i in range(units + 1):
        if i < units and i not in skip:
            if i0 is None:
                i0 = i
        elif i0 is not None:
            runs.append((i0, i))
            i0 = None
    return runs


def rows_runs(cuts):
    """[0, 1] minus the intervals (t0, t1) in `cuts`, as a list of (t0, t1)."""
    out, t = [], 0.0
    for c0, c1 in sorted((max(0.0, c0), min(1.0, c1)) for c0, c1 in cuts if c1 > c0):
        if c0 > t:
            out.append((t, c0))
        t = max(t, c1)
    if t < 1.0:
        out.append((t, 1.0))
    return [(t0, t1) for t0, t1 in out if t1 - t0 > 1e-4]


_ROWS_WALK = {}


def rows_walk_index():
    """The walkways the ground draws (public/data/ground.json, baked before the buildings): every
    street's carriageway with its sidewalk ribbon (src/ground.js: 2.4 m a side, 0.4 m where OSM
    says there is none) and every mapped footway or path, as segments in local metres, gridded."""
    if "grid" in _ROWS_WALK:
        return _ROWS_WALK["grid"]
    grid = {}
    path = ROOT / "public" / "data" / "ground.json"
    try:
        g = json.loads(path.read_text())
    except (OSError, ValueError):
        _ROWS_WALK["grid"] = grid
        return grid
    side = {"primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "road",
            "primary_link", "secondary_link", "tertiary_link", "busway"}   # SIDEWALK_CLASSES in src/ground.js
    segs = []
    for r in g.get("roads", ()):
        hw = r["w"] / 2
        ns = r.get("ns", 0)
        if r["k"] in side:
            hl = hw + (0.4 if ns in (1, 2) else 2.4)
            hr = hw + (0.4 if ns in (1, 3) else 2.4)
        else:
            hl = hr = hw
        segs.append((r["pts"], hl, hr))
    for p in g.get("paths", ()):
        segs.append((p["pts"], p["w"] / 2, p["w"] / 2))
    cell = 20.0
    for pts, hl, hr in segs:
        P = [(pts[i], -pts[i + 1]) for i in range(0, len(pts) - 1, 2)]   # world (x, z) -> (east, north)
        for p, q in zip(P, P[1:]):
            L = dist(p, q)
            if L < 1e-6:
                continue
            m = max(hl, hr) + 0.5
            for gx in range(int(math.floor((min(p[0], q[0]) - m) / cell)), int(math.floor((max(p[0], q[0]) + m) / cell)) + 1):
                for gy in range(int(math.floor((min(p[1], q[1]) - m) / cell)), int(math.floor((max(p[1], q[1]) + m) / cell)) + 1):
                    grid.setdefault((gx, gy), []).append((p, ((q[0] - p[0]) / L, (q[1] - p[1]) / L), L, hl, hr))
    _ROWS_WALK["grid"] = grid
    return grid


def rows_on_walk(pt):
    for p, d, L, hl, hr in rows_walk_index().get((int(math.floor(pt[0] / 20.0)), int(math.floor(pt[1] / 20.0))), ()):
        rx, ry = pt[0] - p[0], pt[1] - p[1]
        t = rx * d[0] + ry * d[1]
        if -0.3 < t < L + 0.3:
            s = d[0] * ry - d[1] * rx            # left of travel is positive (src/ground.js ribbon)
            if -hr <= s <= hl:
                return True
    return False


def rows_clear(pts, nrm, far=2.6):
    """How far in front of the wall points `pts` (along nrm) the ground is free of walkways: the
    smallest over the points, at most `far`."""
    best = far
    for p in pts:
        d = 0.0
        while d < best:
            if rows_on_walk(row_off(p, nrm, d)):
                best = d
                break
            d += 0.1
    return best


def rows_cornice(m, kind, a, b, nrm, cb, lip, cmat):
    """The bed of a cornice whose soffit is at cb, along the wall a->b: "dentil" a fascia and a row
    of dentils under it; "corbel" a corbel table of two stepped brick courses over small corbels;
    "parapet" nothing (its coping is the cornice). Front and underside faces only on the small
    pieces: their few-centimetre sides are not seen from the street."""
    L = dist(a, b)
    if L < 0.2 or kind not in ("dentil", "corbel"):
        return
    eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    if kind == "dentil":
        f = min(0.12, lip - 0.2)
        row_ledge(m, cmat, a, b, nrm, cb - 0.3, cb, f, top=False, bottom=True)
        n = max(1, int(L / 0.26))
        for j in range(n):
            c = row_off(a, eu, L * (j + 0.5) / n)
            row_ledge(m, cmat, row_off(row_off(c, eu, -0.065), nrm, f), row_off(row_off(c, eu, 0.065), nrm, f), nrm,
                      cb - 0.17, cb, 0.07, top=False, bottom=True, ends=False)
    else:
        bm = "rows_brick_dark"
        row_ledge(m, bm, a, b, nrm, cb - 0.14, cb, min(0.2, lip - 0.04), top=False, bottom=True)
        row_ledge(m, bm, a, b, nrm, cb - 0.28, cb - 0.14, 0.11, top=False, bottom=True)
        n = max(1, int(L / 0.5))
        for j in range(n):
            c = row_off(a, eu, L * (j + 0.5) / n)
            row_ledge(m, bm, row_off(c, eu, -0.09), row_off(c, eu, 0.09), nrm, cb - 0.6, cb - 0.28, 0.11,
                      top=False, bottom=True, ends=False)


def rows_heads(m, band, a, b, nrm, y0, y1, nb, bays, mat, kind):
    """Window heads over the painted windows of the listed bays (the band's own rectangle), on top
    of the flat lintel row_win_trim draws: "cap" a projecting cornice cap (Italianate), "key" a
    keystone standing out of the lintel (Federal / Georgian Revival)."""
    f = row_window_px(band)
    if f is None or "flat" not in ROW_TRIM[band] or kind not in ("cap", "key"):
        return
    fx0, fy0, fx1, fy1 = f
    h = y1 - y0
    L = dist(a, b)
    eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    lt = y1 - h * max(0, fy0 - 5) / BAND_H
    lb = y1 - h * fy0 / BAND_H
    for i in bays:
        def at(px):
            return row_off(a, eu, L * (i + px / TEX_W) / nb)
        if kind == "cap":
            row_ledge(m, mat, at(fx0 - 8), at(fx1 + 8), nrm, lt, lt + 0.09, 0.17, top=lt + 0.09 < 1.7, bottom=True)
        else:
            cx = (fx0 + fx1) / 2
            row_ledge(m, mat, at(cx - 4), at(cx + 4), nrm, lb - 0.07, lt + 0.05, 0.12, top=False, bottom=True)


def rows_shutters(m, band, a, b, nrm, y0, y1, nb, bays, mat):
    """A pair of shutters beside each painted window of the listed bays, each half the window's
    width (Detail rules: "shutters half the window width"), between its lintel and its sill."""
    f = row_window_px(band)
    if f is None:
        return
    fx0, fy0, fx1, fy1 = f
    h = y1 - y0
    L = dist(a, b)
    eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    w = (fx1 - fx0) / 2
    yb, yt = y1 - h * fy1 / BAND_H + 0.02, y1 - h * fy0 / BAND_H - 0.02
    for i in bays:
        for x0, x1 in ((fx0 - w, fx0 - 0.5), (fx1 + 0.5, fx1 + w)):
            row_ledge(m, mat, row_off(a, eu, L * (i + x0 / TEX_W) / nb), row_off(a, eu, L * (i + x1 / TEX_W) / nb), nrm,
                      yb, yt, 0.05, top=False, bottom=False)


def rows_balcony(m, c, eu, nrm, y, hw, depth=0.5, slab="trim_stone", iron="ord_iron"):
    """A simple wrought-iron balcony on a stone slab whose top is at y: a top rail round three
    sides, corner posts, a bottom rail and plain pickets (Detail rules: "simple wrought-iron
    balconies")."""
    row_block(m, slab, c, eu, nrm, hw, depth, y - 0.12, y, top=True, bottom=True)
    l, r = row_off(c, eu, -hw + 0.04), row_off(c, eu, hw - 0.04)
    lo, ro = row_off(l, nrm, depth - 0.04), row_off(r, nrm, depth - 0.04)
    yt = y + 0.95
    for P, Q in ((l, lo), (lo, ro), (ro, r)):
        row_bar(m, iron, row_p3(P, yt), row_p3(Q, yt), 0.02)
    for P in (lo, ro):
        row_bar(m, iron, row_p3(P, y), row_p3(P, yt), 0.025)
    m.wall(iron, row_off(lo, nrm, 0.012), row_off(ro, nrm, 0.012), y + 0.08, y + 0.12)
    k = max(2, int(2 * hw / 0.13))
    for j in range(1, k):
        pc = row_off(lo, eu, (2 * hw - 0.08) * j / k)
        m.wall(iron, row_off(row_off(pc, eu, -0.011), nrm, 0.012), row_off(row_off(pc, eu, 0.011), nrm, 0.012), y, yt)
    for P, sg in ((l, -1), (r, 1)):
        for j in (1, 2):
            pc = row_off(P, nrm, (depth - 0.04) * j / 3)
            p0, p1 = row_off(pc, nrm, -0.011), row_off(pc, nrm, 0.011)
            row_face(m, iron, [row_p3(p0, y), row_p3(p1, y), row_p3(p1, yt), row_p3(p0, yt)], row_d3((eu[0] * sg, eu[1] * sg)))


def ord_row_front(mesh, ctx, v, e, ys, bands, mat, rng, rim):
    """Houses along the row's street front (row_layout): stoops with iron railings over a railed
    areaway, door cases, bows and oriels, sills and lintels round the painted windows, cornice
    brackets, roof railings and turrets where the survey has them; Flemish gables on some low
    fronts. Returns the top of the gables and turrets."""
    o = v.ord
    pat = o.get("pat") or {}
    det = mesh.detail
    a, b, L, nrm = e["a"], e["b"], e["L"], e["n"]
    eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    nwin = o["nwin"]
    unit = L / nwin
    tm = row_trim_mat(v, pat)
    cmat = getattr(v, "trim_mat", None) or CORNICE_MAT[STYLES[v.style][4]]

    def at(t, off=0.0):
        return (a[0] + eu[0] * L * t + nrm[0] * off, a[1] + eu[1] * L * t + nrm[1] * off)

    top = rim
    shop = o["shop"]
    mansard = v.roof == "mansard" and o.get("mansard_done")
    if mansard:
        cb, ct, lip = ys[-1] - 0.45, ys[-1] + 0.15, 0.35
    else:
        cb, ct, lip = rim - v.cornice_h, rim, v.lip
    heavy = pat.get("cornice") == "console"
    bw, bh = (0.1, 0.62) if heavy else (0.07, 0.42)
    covered = set()
    for hs in o["houses"]:
        for u0, u1 in hs["bows"]:
            covered.update(range(u0, u1))
    course = pat.get("course")
    rs = o.get("rows")
    bowcut = [((b0 + 0.15) / nwin, (b1 - 0.15) / nwin) for hs in o["houses"] for b0, b1 in hs["bows"]]
    courses = []          # rows pass: (y0, y1, depth) of the water table and belt or string courses
    if rs:
        if not shop and len(ys) > 2:
            hb = ys[1] - ys[0]
            courses.append((ys[1] - hb * 6 / BAND_H, ys[1] - 0.01, 0.1))   # on the painted water table of B_ORD_BASE
        k1 = 1 if shop else 2
        if rs["course"] == "string":
            courses += [(ys[k] - 0.1, ys[k] + 0.04, 0.07) for k in range(k1, len(ys) - 1)]
            courses.append((ys[-1] - 0.04, ys[-1] + 0.1, 0.07))             # at the foot of the parapet
        elif rs["course"] == "belt":
            courses += [(ys[k] - 0.12, ys[k] + 0.06, 0.08) for k in sorted({k1, len(ys) - 2}) if k < len(ys) - 1]
    # sills and lintels round the flat wall's windows (or sill courses), floor by floor
    for k in range(len(ys) - 1):
        band = bands[k]
        if isinstance(band, str) or band == B_SHOP:
            continue
        skip = set(covered)
        if k <= 1 and not shop:
            skip.update(hs["door"] for hs in o["houses"])
        bays = [i for i in range(nwin) if i not in skip]
        row_win_trim(det, band, a, b, nrm, ys[k], ys[k + 1], nwin, bays, tm, sill=not course, deep=(k == 1 and not shop))
        if rs and 1 <= k <= 2 and rs["head"] != "flat":
            rows_heads(det, band, a, b, nrm, ys[k], ys[k + 1], nwin, bays, tm, rs["head"])
        if rs and rs["shutters"] and k >= 1:
            rows_shutters(det, band, a, b, nrm, ys[k], ys[k + 1], nwin, bays, rs["shutters"])
        sy = row_sill_y(band, ys[k], ys[k + 1], thin=course == "thin")
        if course and sy and k > 0:
            row_ledge(det, tm, a, b, nrm, sy[0], sy[1], 0.08, top=sy[1] < 2.2, bottom=True)
    if shop:
        # the shop storey: a stone band course on top (the sign band sits under it) and stone piers
        # at the house ends, covering the shop glass where the house door stands
        row_ledge(mesh, tm, a, b, nrm, ys[1] - 0.12, ys[1] + 0.18, 0.2, top=False, bottom=True)
        for t in (0.3 / L, 1.0 - 0.3 / L):
            row_block(det, tm, at(t), eu, nrm, 0.28, 0.2, -0.1, ys[1] - 0.12, top=False)
    # cornice brackets and a bed moulding under the soffit, clear of the bows (or the rows pass's
    # dentils, corbel table or plain parapet)
    rc = rs["cornice"] if rs else "bracket"
    if rc == "bracket":
        for i in range(nwin):
            if i in covered:
                continue
            nb = max(1, round(unit / (0.8 if heavy else 1.05)))
            for j in range(nb):
                t = (i + (j + 0.5) / nb) / nwin
                row_console(det, cmat, at(t), eu, nrm, bw, lip - 0.06, cb, bh)
        row_ledge(det, cmat, a, b, nrm, cb - 0.1, cb, 0.1, top=False, bottom=True)
    else:
        for t0, t1 in rows_runs(bowcut):
            rows_cornice(det, rc, at(t0), at(t1), nrm, cb, lip, cmat)
    if pat.get("blocks"):
        # 475: carved blocks between the top-floor openings, under the cornice (plain blocks here)
        for i in range(1, nwin):
            row_block(det, tm, at(i / nwin), eu, nrm, 0.16, 0.08, cb - 0.55, cb - 0.12, top=False, bottom=True)
    if pat.get("roof_rail"):
        ord_rail(mesh, at(0.0, lip - 0.15), at(1.0, lip - 0.15), h=0.95, base=ct, curb=False)
    bspec = {"trim": tm, "course": course, "cornice": (cb, ct, lip), "cmat": cmat, "bw": bw, "bh": bh,
             "turret": pat.get("turrets")}
    if rs:
        bspec.update({"rows_cornice": rc, "rows_courses": courses, "head": rs["head"] if rs["head"] != "flat" else None})
    doorcut = []
    for hs in o["houses"]:
        u0, n = hs["u0"], hs["n"]
        # bows and oriels
        for b0, b1 in hs["bows"]:
            p0, p3 = at((b0 + 0.12) / nwin), at((b1 - 0.12) / nwin)
            depth = min(1.0, unit * 0.42)
            if rs and hs["shape"] == "box" and rs["idiom"] == "terrace":
                depth = 0.5                  # "square or shallow bays" (8b Type C1)
            ord_bow(mesh, ctx, v, p0, p3, nrm, ys, bands, hs["k0"], mat, depth,
                    spec={**bspec, "shape": hs["shape"], "wins": b1 - b0})
            if pat.get("turrets"):
                top = max(top, ct + 3.0)
        # the entrance
        du = hs["door"]
        tc = (du + 0.5) / nwin
        c = at(tc)
        if hs["kind"] == "arch":
            hw, yf = min(0.75, unit * 0.27), ys[1]
        else:
            hw = min(0.55, unit * 0.3)
            yf = 0.45 if shop else ys[1]
        ytop = ys[1] if shop else ys[2]
        avail = ytop - yf - 0.45
        h = min(2.6, avail * 0.8)
        tr = max(0.0, min(0.55, avail - h))
        row_door(mesh, ctx, v, c, eu, nrm, yf, hw, h, tr, hs["kind"], hs["leaf"], (rs and rs["door_trim"]) or tm, rng, head=ytop)
        sh = hw + 0.32
        ra, run = ROWS_AREA, ROWS_STOOP
        if rs and not shop:
            # keep the stoop and the areaway railing off the sidewalk or mapped footway in front
            clr = rows_clear([at((u0 + j + 0.5) / nwin) for j in range(n)], nrm)
            run = max(1.05, min(ROWS_STOOP, clr - 0.05))
            ra = min(ROWS_AREA, clr - ROWS_WALK_GAP)
            doorcut.append((tc - (hw + 0.45) / L, tc + (hw + 0.45) / L))
            if rs["balcony"] and len(ys) > 3:
                rows_balcony(det, at(tc), eu, nrm, ys[2] + 0.04, min(0.85, unit * 0.36), slab=tm)
        if shop:
            D = ord_stoop(mesh, c, eu, nrm, yf, hw, steps=3, rail=False, depth=0.9)
        else:
            D = ord_stoop(mesh, c, eu, nrm, yf, hw, steps=hs["steps"], depth=run)
        if pat.get("awning_unit") is not None and not shop:
            # 475: a dark fabric awning over the opening right of the arch
            ac = at((pat["awning_unit"] + 0.5) / nwin)
            aw = unit * 0.36
            y1 = ys[2] - 0.35
            l, r2 = row_off(ac, eu, -aw), row_off(ac, eu, aw)
            lo, ro = row_off(l, nrm, 0.75), row_off(r2, nrm, 0.75)
            row_face(mesh, "row_awning", [row_p3(l, y1), row_p3(r2, y1), row_p3(ro, y1 - 0.6), row_p3(lo, y1 - 0.6)], row_d3(nrm, 1.0))
            mesh.wall("row_awning", lo, ro, y1 - 0.85, y1 - 0.6)
            row_face(mesh, "row_awning", [row_p3(l, y1), row_p3(lo, y1 - 0.6), row_p3(lo, y1 - 0.85)], row_d3((-eu[0], -eu[1])))
            row_face(mesh, "row_awning", [row_p3(r2, y1), row_p3(ro, y1 - 0.6), row_p3(ro, y1 - 0.85)], row_d3(eu))
        if hs["area"] and not shop and ra >= 0.75:
            # railed areaway on both sides of the stoop, its floor a step below the pavement
            sw = (sh + 0.2) / L
            for t0, t1 in ((u0 / nwin, tc - sw), (tc + sw, (u0 + n) / nwin)):
                if (t1 - t0) * L < 0.6:
                    continue
                p, q = at(t0 + 0.04 / L, ra), at(t1 - 0.04 / L, ra)
                ord_rail(mesh, p, q)
                row_face(mesh, "row_area", [row_p3(at(t0), 0.07), row_p3(at(t1), 0.07),
                                             row_p3(at(t1, ra - 0.1), 0.07), row_p3(at(t0, ra - 0.1), 0.07)], (0, 1, 0))
                if pat.get("shrubs"):
                    for f in (0.25, 0.75):
                        sc = at(t0 + (t1 - t0) * f, ra - 0.45)
                        mesh.box("row_shrub", sc, eu, min(0.45, (t1 - t0) * L * 0.18), 0.28, 0.0, 0.62, top_mat="row_shrub")
    if rs:
        # the water table over the basement (clear of the stoops) and the belt or string courses,
        # clear of the bows (ord_bow carries them round)
        for y0, y1, d in courses:
            cuts = bowcut + (doorcut if y1 <= ys[1] + 0.05 else [])
            for t0, t1 in rows_runs(cuts):
                row_ledge(det, tm, at(t0), at(t1), nrm, y0, y1, d, top=y1 < 2.2, bottom=y0 > 1.2)
    if o["gable"] and unit * 3 > 4.0 and not pat:
        for hs in o["houses"]:
            top = max(top, ord_gable(mesh, at((hs["u0"] + 1.5) / nwin), eu, nrm, rim, unit * 3 * 0.84, o["gable_rise"],
                                     mat, o["top"]))
    return top


# ---- shops-auto: storefront and showroom detail (detail wave 2) -------------------------------------
# The shop type (b5 8a Type E) and the auto row (8b Types A, D, E; chunk 4): a recessed entry cut
# into the glazed storey, mullion patterns and per-lite night light in the shopfront, the showroom
# kit with its entry recessed between the piers, steel frames on the upper industrial windows of the
# street fronts, and packaged rooftop units. No awnings and no roll-down grilles: the survey reads
# neither on these buildings. No lettering anywhere: sign bands stay flat colour fields.
SHOPS_RECESS_D = 1.0        # m: a shop's recessed entry (b5 8a Type E "a recessed entry"; depth ESTIMATE)
SHOPS_SHOW_RECESS_D = 1.2   # m: a showroom's entry, set back between its piers (ESTIMATE)
SHOPS_FLOOR_Y = 0.02        # the recess floor, just above the pavement
SHOPS_LIT_OUT = 0.06        # m: storefront lit quads, behind the mullions (BLK_FRAME_D) and frames
SHOPS_SHOP_LITES = ((3, 13, 62, 57), (67, 13, 126, 57))   # B_SHOP's two display lites per bay (its paint)
SHOPS_SHOW_LITE = (15, 30, 113, 55)                       # B_ORD_SHOW's registered display glass


def shops_auto_entry(v, t, main, fbands, ys, bays):
    """The recessed entry on the main front of a shop or showroom: {bay, nb, x0, x1 (its span in the
    bay, band pixels), t0, t1 (0..1 along the edge), yh (head), kick (bulkhead top), d (depth)}, or
    None. The bay is the one blk_shopfront / blk_showroom put the door in; the span is that door's,
    moved clear of a pier or pilaster that the end of the front pulls inwards."""
    o = v.ord
    if not main or fbands[0] not in (B_SHOP, B_ORD_SHOW):
        return None
    L = main["L"]
    y0, y1 = ys[0], ys[1]
    h = y1 - y0
    if t == "shop":
        bay_w = bays[B_SHOP]
        if L < bay_w * 0.55:
            return None
        nb = max(1, round(L / bay_w))
        bay = nb // 2
        x0, x1 = 3, 61                                 # the left lite of the middle bay
        if nb == 1:
            x0, x1 = 22, 61                            # clear of the end pilaster (0.6 m)
        y_sign = y1 - h * 12 / BAND_H
        yh = y_sign - min(0.7, h * 0.16)               # under the transom bar
        kick = y1 - h * 58 / BAND_H + 0.04
        d = SHOPS_RECESS_D
    else:
        if o["rear"]:
            return None
        nb = max(1, round(L / o["bay"]))
        if nb < 2:
            return None
        bay = nb - 1 if o["door_t"] < 0.5 else 0      # the bay at the far end from the vehicle door
        x0, x1 = 14, 44
        if bay == 0:
            x0, x1 = 26, 56                            # clear of the end pier, pulled inwards
        yh = y1 - h * 22 / BAND_H                      # under the transom of small lites
        kick = y1 - h * 55.5 / BAND_H
        d = SHOPS_SHOW_RECESS_D
    t0, t1 = (bay + x0 / TEX_W) / nb, (bay + x1 / TEX_W) / nb
    if (t1 - t0) * L < 1.2 or yh < 2.6 or t0 * L < 0.65 or (1 - t1) * L < 0.65:
        return None
    return {"bay": bay, "nb": nb, "x0": x0, "x1": x1, "t0": t0, "t1": t1, "yh": yh, "kick": kick, "d": d}


def shops_auto_pair(p, q, want):
    """p, q ordered so a wall p -> q faces `want` (2D)."""
    n = right_normal(p, q)
    return (p, q) if n[0] * want[0] + n[1] * want[1] >= 0 else (q, p)


def shops_auto_storey(mesh, ctx, v, e, band, y0, y1, nb, mat, ent):
    """The glazed street storey of a shop or showroom: the painted wall (with the entry cut out of
    it when `ent`) and its night light, one quad per display lite behind the mullions (the merged
    curtain-wall plate would run across the piers and the entry)."""
    a, b, nrm = e["a"], e["b"], e["n"]
    vb, vt = band_v(band)
    if ent:
        t0, t1, yf, yh = ent["t0"], ent["t1"], SHOPS_FLOOR_Y, ent["yh"]

        def vv(y):
            return vb + (vt - vb) * (y - y0) / (y1 - y0)
        pa, pb = blk_at(a, b, t0, nrm), blk_at(a, b, t1, nrm)
        mesh.wall(mat, a, pa, y0, y1, (0.0, nb * t0, vb, vt))
        mesh.wall(mat, pb, b, y0, y1, (nb * t1, float(nb), vb, vt))
        mesh.wall(mat, pa, pb, y0, yf, (nb * t0, nb * t1, vb, vv(yf)))
        mesh.wall(mat, pa, pb, yh, y1, (nb * t0, nb * t1, vv(yh), vt))
        shops_auto_recess(mesh, ctx, v, e, ent, band)
    else:
        mesh.wall(mat, a, b, y0, y1, (0.0, float(nb), vb, vt))
    lit = shops_auto_schedule(ctx, v)
    if lit is None:
        return
    mat_l, on, off = lit
    r = random.Random(h32(f"{v.key}|shopslit|{a[0]:.1f},{a[1]:.1f}"))
    h = y1 - y0
    for i in range(nb):
        spans = [(on + r.random() * 0.3, off + r.random() * 0.25)]
        if r.random() < 0.1:
            continue                                   # a dark unit now and then
        if band == B_SHOP:
            rects = SHOPS_SHOP_LITES
        else:
            rects = (SHOPS_SHOW_LITE,)
        if ent and i == ent["bay"]:     # the lit glass either side of the entry
            cut = []
            for x0, r0, x1, r1 in rects:
                for u0, u1 in ((x0, min(x1, ent["x0"] - 3)), (max(x0, ent["x1"] + 3), x1)):
                    if u1 - u0 >= 10:
                        cut.append((u0, r0, u1, r1))
            rects = cut
        for x0, r0, x1, r1 in rects:
            _lit_quad(ctx, a, b, nrm, SHOPS_LIT_OUT, (i + x0 / TEX_W) / nb, (i + x1 / TEX_W) / nb,
                      y1 - h * r1 / BAND_H, y1 - h * r0 / BAND_H, mat_l, spans)


def shops_auto_schedule(ctx, v):
    """(lit material, on hour, off hour) of a shop or showroom floor, or None when it stays dark."""
    if ctx.lit is None or v.use == "none":
        return None
    plan = _floor_plan(ctx, v, 0)
    if plan is not None and not plan[0]:
        return None
    on, off = (plan[1], plan[2]) if plan else (15.0, 21.5)
    mat = {"office": "lit_cool", "glass": "lit_cool", "medical": "lit_cool", "library": "lit_neutral",
           "venue": "lit_warm"}.get(v.use, "lit_soft")
    return mat, on, off


def shops_auto_recess(mesh, ctx, v, e, ent, band):
    """The entry recess behind the cut: a floor and a soffit, display-glass returns over a bulkhead
    on both sides (the window wraps into the entry), and a back wall with a glazed door pair and a
    transom light. The returns' glass glows at night with the shop."""
    a, b, L, nrm = e["a"], e["b"], e["L"], e["n"]
    dm = mesh.detail
    eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    d, yh, yf, kick = ent["d"], ent["yh"], SHOPS_FLOOR_Y, ent["kick"]
    p0, p1 = blk_at(a, b, ent["t0"], nrm), blk_at(a, b, ent["t1"], nrm)
    q0 = (p0[0] - nrm[0] * d, p0[1] - nrm[1] * d)
    q1 = (p1[0] - nrm[0] * d, p1[1] - nrm[1] * d)
    mesh.flat("shops_floor", [[p0, p1, q1, q0]], yf, True)
    mesh.flat("shops_soffit", [[p0, p1, q1, q0]], yh, False)
    lit = shops_auto_schedule(ctx, v)
    neg = (-eu[0], -eu[1])
    for p, q, want in ((p0, q0, eu), (p1, q1, neg)):
        s, t = shops_auto_pair(p, q, want)
        mesh.wall("blk_bulkhead", s, t, yf, kick)
        mesh.wall("glass_dark", s, t, kick, yh)
        # the return's frame: a sill bar on the bulkhead and a post at the back corner
        blk_slab(dm, "blk_frame", s, t, want, kick - 0.02, kick + 0.06, 0.04, ends=False, top=True)
        u, w = shops_auto_pair(q, (q[0] + nrm[0] * 0.07, q[1] + nrm[1] * 0.07), want)
        blk_slab(dm, "blk_frame", u, w, want, kick + 0.06, yh, 0.04, top=False)
        if lit:
            mat_l, on, off = lit
            r = random.Random(h32(f"{v.key}|shopsret|{p[0]:.1f}"))
            _lit_quad(ctx, s, t, want, 0.03, 0.06, 0.94, kick + 0.1, yh - 0.08, mat_l,
                      [(on + r.random() * 0.3, off + r.random() * 0.25)])
    # the back wall and its door
    s, t = shops_auto_pair(q0, q1, nrm)
    mesh.wall("blk_frame", s, t, yf, yh)
    W = (ent["t1"] - ent["t0"]) * L
    hw = min(0.55, W / 2 - 0.24)
    hgt = min(2.4, yh - yf - 0.4)
    blk_doorway(mesh, s, t, nrm, 0.5, hw, yf, hgt, "blk_frame", "blk_frame", glazed=True)
    top = yf + hgt + 0.22
    if yh - top > 0.2:
        blk_slab(dm, "glass_dark", blk_at(s, t, 0.5 - (hw + 0.18) / W, nrm), blk_at(s, t, 0.5 + (hw + 0.18) / W, nrm), nrm,
                 top + 0.06, yh - 0.06, 0.02, ends=False, top=False)
    # corner posts where the returns meet the front (the shop's right one is its painted x 64 mullion)
    for tt, sg in ((ent["t0"], -1), (ent["t1"], 1)):
        if sg > 0 and band == B_SHOP and ent["x1"] == 61:
            continue
        blk_post(dm, "blk_frame", a, b, tt + sg * 0.05 / L, nrm, 0.05, yf, yh, BLK_FRAME_D)


def shops_auto_shopfront(mesh, v, e, y0, y1, nb, ent, sign, trim, gaps=None, cap=True):
    """blk_shopfront for the shop type: the same sign board, cap, bulkhead, mullions, transom and
    end pilasters over the painted B_SHOP storey, with the entry recessed (shops_auto_recess) instead
    of a door in the glass line, and one of three transom patterns per building (plain, halves,
    quarters: the small lites of a 1910s-20s storefront transom; b5 8a Type E "dark slim frames")."""
    a, b, L, nrm = e["a"], e["b"], e["L"], e["n"]
    dm = mesh.detail
    h = y1 - y0
    y_sign = y1 - h * 12 / BAND_H
    y_kick = y1 - h * 58 / BAND_H
    y_tr = y_sign - min(0.7, h * 0.16)
    blk_slab(mesh, sign, a, b, nrm, y_sign + 0.04, y1 - 0.06, 0.1, bottom=True)
    if cap:
        blk_slab(mesh, trim, a, b, nrm, y1 - 0.06, y1 + 0.14, 0.24, bottom=True)
    blk_slab(dm, "blk_frame", a, b, nrm, y_sign - 0.04, y_sign + 0.04, BLK_FRAME_D, ends=False, bottom=True)
    blk_slab(dm, "blk_frame", a, b, nrm, y_tr - 0.035, y_tr + 0.035, BLK_FRAME_D, ends=False, bottom=True)   # also the entry's head
    cuts = sorted(([(ent["t0"], ent["t1"])] if ent else []) + list(gaps or []))
    spans, s0 = [], 0.0
    for c0, c1 in cuts:
        spans.append((s0, c0))
        s0 = c1
    spans.append((s0, 1.0))
    for s0, s1 in spans:
        if (s1 - s0) * L > 0.1:
            blk_slab(mesh, "blk_bulkhead", blk_at(a, b, s0, nrm), blk_at(a, b, s1, nrm), nrm, y0, y_kick + 0.04, 0.1)
    pattern = h32(v.key + "|shopsmull") % 3      # 0 plain transom, 1 halves, 2 quarters
    xs_tr = {0: (), 1: (32, 96), 2: (16, 32, 48, 80, 96, 112)}[pattern]
    for i in range(nb):
        for x in (0, 64):
            t = (i + (x + 1.5) / TEX_W) / nb
            if (i == 0 and x == 0) or any(c0 - 0.1 / L < t < c1 + 0.1 / L for c0, c1 in cuts):
                continue
            blk_post(dm, "blk_frame", a, b, t, nrm, 0.04, y_kick, y_sign, BLK_FRAME_D)
        for x in xs_tr:
            t = (i + x / TEX_W) / nb
            blk_post(dm, "blk_frame", a, b, t, nrm, 0.025, y_tr + 0.035, y_sign - 0.04, BLK_FRAME_D, top=False)
    for t in (0.0, 1.0):   # pilasters at the ends of the front
        tt = min(max(t, 0.3 / L), 1 - 0.3 / L)
        blk_post(mesh, trim, a, b, tt, nrm, 0.3, y0, y1 - 0.06, BLK_PROUD, top=False)


def shops_auto_showroom(mesh, e, y0, y1, nb, trim, door=None, gaps=None, ent=None):
    """blk_showroom with the entry recessed between the piers (shops_auto_recess) when `ent`; the
    rest as there: cream piers proud of the glass, the fascia moulding, the transom of small lites,
    the display glass's mullions, a dark bulkhead line over a cream base (b5 8b Type A)."""
    a, b, L, nrm = e["a"], e["b"], e["L"], e["n"]
    dm = mesh.detail
    h = y1 - y0
    w = L / nb

    def y_of(row):
        return y1 - h * row / BAND_H
    hw = w * 11 / TEX_W
    gaps = gaps or []
    for i in range(nb + 1):
        t = min(max(i / nb, (hw + 0.02) / L), 1 - (hw + 0.02) / L)
        if any(g0 - hw / L < t < g1 + hw / L for g0, g1 in gaps):
            continue
        blk_post(mesh, trim, a, b, t, nrm, hw, y0, y_of(9), 0.12, top=False)
    blk_slab(mesh, trim, a, b, nrm, y_of(10), y_of(10) + 0.2, 0.2, bottom=True)
    for i in range(nb):
        if any(g0 < (i + 1) / nb and g1 > i / nb for g0, g1 in gaps):
            continue
        # the glass between the piers; the end piers stand pulled inwards, so it starts behind them
        lo, hi = (2 * hw + 0.04) / L, 1 - (2 * hw + 0.04) / L
        pt, qt = max((i + 11 / TEX_W) / nb, lo), min((i + 117 / TEX_W) / nb, hi)
        p, q = blk_at(a, b, pt, nrm), blk_at(a, b, qt, nrm)
        blk_slab(dm, "blk_frame", p, q, nrm, y_of(22), y_of(20), BLK_FRAME_D, ends=False, bottom=True)
        blk_slab(dm, "blk_frame", p, q, nrm, y_of(13), y_of(11), BLK_FRAME_D, ends=False, bottom=True)
        if i == door:
            dt = ((i + (ent["x0"] if ent else 14) / TEX_W) / nb, (i + (ent["x1"] if ent else 44) / TEX_W) / nb)
            for s0, s1 in ((p, blk_at(a, b, dt[0], nrm)), (blk_at(a, b, dt[1], nrm), q)):
                if dist(s0, s1) > 0.1:
                    blk_slab(dm, "blk_bulkhead", s0, s1, nrm, y_of(58.5), y_of(55.5), 0.08, bottom=True)
                    blk_slab(dm, trim, s0, s1, nrm, y0, y_of(58.5), 0.05)
            if ent is None:
                blk_doorway(mesh, a, b, nrm, (dt[0] + dt[1]) / 2, min(0.55, (dt[1] - dt[0]) * L / 2 - 0.15), -0.05, 2.4,
                            "blk_frame", "blk_frame", glazed=True, transom=y_of(22) - 0.05)
        else:
            blk_slab(dm, "blk_bulkhead", p, q, nrm, y_of(58.5), y_of(55.5), 0.08, bottom=True)
            blk_slab(dm, trim, p, q, nrm, y0, y_of(58.5), 0.05)
        for x in (45, 82):
            if i == door and (ent["x0"] - 4 if ent else 14) <= x <= (ent["x1"] + 4 if ent else 46):
                continue
            blk_post(dm, "blk_frame", a, b, (i + (x + 1) / TEX_W) / nb, nrm, 0.03, y_of(56), y_of(22), BLK_FRAME_D)
        for x in range(13 + 13, 115, 13):
            tt = (i + (x + 1) / TEX_W) / nb
            if not pt < tt < qt:
                continue
            blk_slab(dm, "blk_frame", blk_at(a, b, tt - 0.02 / L, nrm), blk_at(a, b, tt + 0.02 / L, nrm), nrm, y_of(20), y_of(13),
                     BLK_FRAME_D, ends=False, top=False)


SHOPS_STEEL_SASH = {B_ORD_UPPER, B_ORD_UPPER_BUFF}   # the auto row's painted steel industrial windows


def shops_auto_front(mesh, v, info, fronts, front_ids, ys, fbands, obands, bays, main, doors=None, gaps=None, ent=None):
    """blk_ord_front for the shop and auto types: the shopfront and showroom kits above (with the
    recessed entry `ent` on `main`), the fascia storey's mouldings, the base course, sills and
    lintels by blk_storey_policy, and a steel frame on the auto row's upper industrial windows of the
    street fronts' two lowest upper storeys."""
    trim = getattr(v, "trim_mat", None) or blk_trim(v)
    dm = mesh.detail
    family = facade_mats(v)[3]
    sign = v.ord.get("fascia") or BLK_SIGNS[h32(v.key + "|sign") % len(BLK_SIGNS)]
    doors = doors or {}
    for e in info:
        if e["party"] or not e["outer"] or e["L"] < 1.0:
            continue
        a, b, L, nrm = e["a"], e["b"], e["L"], e["n"]
        front = id(e) in front_ids
        bands = fbands if front else obands
        if bands[0] not in (B_SHOP, B_ORD_SHOW) and family in ("brick", "buff", "limestone"):
            blk_slab(dm, "blk_granite", a, b, nrm, -0.2, 0.38, 0.06, ends=False)
        for k in range(len(ys) - 1):
            band, y0, y1 = bands[k], ys[k], ys[k + 1]
            if isinstance(band, str):
                if front and k > 0:    # the shop type's blank fascia storey: a cap and a base fillet
                    blk_slab(mesh, trim, a, b, nrm, y1 - 0.12, y1 + 0.06, 0.18, bottom=True)
                    blk_slab(dm, trim, a, b, nrm, y0, y0 + 0.1, 0.07, ends=False)
                continue
            bay = bays.get(band, 2.9)
            nb = 0 if L < bay * 0.55 else max(1, round(L / bay))
            if not nb:
                continue
            here = ent if e is main else None
            if band == B_SHOP and k == 0:
                shops_auto_shopfront(mesh, v, e, y0, y1, nb, here, sign, trim, gaps=gaps if e is main else None)
            elif band == B_ORD_SHOW and k == 0:
                shops_auto_showroom(mesh, e, y0, y1, nb, "ord_cream", door=doors.get(id(e)), gaps=gaps if e is main else None,
                                    ent=here)
            else:
                sill, lintel = blk_storey_policy(front, k)
                frame = "ord_steel" if front and band in SHOPS_STEEL_SASH and k <= 2 else None
                if sill:
                    blk_windows(dm, band, e, y0, y1, nb, trim, lintel=lintel, frame=frame)


def shops_auto_roof(mesh, v, rings, y_roof, rng):
    """Roof kit of the shop and auto types (replaces blk_roof and the generic plant boxes there, so
    nothing lands on top of anything): on the tall blocks one plant box, a stair bulkhead with its
    door on those of two storeys or more, packaged rooftop units (ESTIMATE ~2.2 x 1.4 x 1.1 m, a fan
    opening on top and a louvred side) spread along the roof, a few vents and hoods."""
    area = abs(signed_area(rings[0])) - sum(abs(signed_area(hh)) for hh in rings[1:])
    if area < 60 or v.top < 4:
        return
    centre, eu, ev, hu, hv = obb(rings[0])
    r = random.Random(h32(v.key + "|shopsroof"))
    family = facade_mats(v)[3]
    dm = mesh.detail
    taken = []

    def spot(mind, sep, tries=60):
        for _ in range(tries):
            su, sv = r.uniform(-0.85, 0.85), r.uniform(-0.85, 0.85)
            p = (centre[0] + eu[0] * su * hu + ev[0] * sv * hv, centre[1] + eu[1] * su * hu + ev[1] * sv * hv)
            if poly_contains(rings, p) and min_edge_dist(rings, p) >= mind and all(dist(p, q) >= sep + s for q, s in taken):
                return p
        return None
    if v.top >= 14 and area >= 150:
        p = spot(4.0, 0.0, 80)
        if p:
            s = min(min_edge_dist(rings, p) * 0.6, math.sqrt(area) * 0.14)
            mesh.box("mech", p, eu, s, s * 0.7, y_roof, y_roof + 1.6, top_mat="roof_metal")
            taken.append((p, s + 0.8))
    if v.top >= 9.5 and area >= 140:
        p = spot(3.0, 2.5)
        if p:
            mesh.box("wall_" + family, p, eu, 1.3, 1.6, y_roof, y_roof + 2.7, top_mat="roof_dark")
            dl = (p[0] + eu[0] * 1.31 - ev[0] * 0.45, p[1] + eu[1] * 1.31 - ev[1] * 0.45)
            dr = (p[0] + eu[0] * 1.31 + ev[0] * 0.45, p[1] + eu[1] * 1.31 + ev[1] * 0.45)
            dl, dr = shops_auto_pair(dl, dr, eu)
            dm.wall("blk_service", dl, dr, y_roof, y_roof + 2.1)
            taken.append((p, 2.2))
    for _ in range(max(1, min(4, int(area // 350)))):
        p = spot(2.2, 1.4, 40)
        if not p:
            break
        mesh.box("shops_rtu", p, eu, 1.1, 0.7, y_roof + 0.15, y_roof + 1.25, top_mat="shops_rtu")
        mesh.box("shops_fan", p, eu, 1.15, 0.75, y_roof, y_roof + 0.15, top_mat=None)   # the curb
        dm.box("shops_fan", (p[0] + eu[0] * 0.45, p[1] + eu[1] * 0.45), eu, 0.4, 0.4, y_roof + 1.25, y_roof + 1.33,
               top_mat="shops_fan")
        lo, hi = shops_auto_pair((p[0] - eu[0] * 0.9 + ev[0] * 0.71, p[1] - eu[1] * 0.9 + ev[1] * 0.71),
                                 (p[0] - eu[0] * 0.1 + ev[0] * 0.71, p[1] - eu[1] * 0.1 + ev[1] * 0.71), ev)
        dm.wall("shops_fan", (lo[0] + ev[0] * 0.01, lo[1] + ev[1] * 0.01), (hi[0] + ev[0] * 0.01, hi[1] + ev[1] * 0.01),
                y_roof + 0.4, y_roof + 1.0)
        taken.append((p, 1.5))
    for _ in range(min(5, 1 + int(area // 300))):
        p = spot(1.2, 0.8, 30)
        if p:
            hgt = r.uniform(0.45, 0.9)
            dm.box("blk_vent", p, eu, 0.18, 0.18, y_roof, y_roof + hgt, top_mat="blk_vent")
            dm.box("blk_vent", p, eu, 0.28, 0.28, y_roof + hgt, y_roof + hgt + 0.08, top_mat="roof_dark", bottom=True)
            taken.append((p, 0.4))


# ---- building-clutter: the small things on ordinary buildings (detail wave 3) ------------------------
# What makes the plain row houses, apartment houses, shops and generic blocks read as lived-in, all on
# the detail tier (drawn near the camera only) except the mansard chimney stacks, which make the
# silhouette. Sources: b5 8a Types A-E and "Detail rules across all types", 8b Type B ("brick parapets
# and chimneys above the limestone range"), facades.json (471-479 north: "Chimney stacks" over the
# slate mansards); everything else is the plain generic version of a common object, sizes ESTIMATE.
# Not built, because the survey does not read them on these types: fire escapes (nothing anywhere in
# refs/survey), window AC units (the sheets read through-wall units only on the terraces east of
# Kenmore, which landmark_east_sheets already draws), basement window wells (the raised basement's
# windows stand 0.2 m above the pavement, so there is nothing to sink a well for; the front areaway is
# the well). Only existing materials, so no draw call is added.
BUILDING_CLUTTER_PIPE = "trim_metal"     # downspouts and leader heads, painted dark grey (ESTIMATE)
BUILDING_CLUTTER_METER = "east_ac"       # gas and electric meter boxes, light grey (ESTIMATE)
BUILDING_CLUTTER_COUNT = {}              # what was placed, by kind (for checking the triangle budget)


def building_clutter_n(what, k=1):
    BUILDING_CLUTTER_COUNT[what] = BUILDING_CLUTTER_COUNT.get(what, 0) + k


def building_clutter_pipe(dm, p, eu, nrm, y0, y1, mat=BUILDING_CLUTTER_PIPE):
    """A downspout on the wall at p (a point on the wall line, outside towards nrm) from a leader head
    whose top is at y1 down to the pavement at y0. ESTIMATE: a 0.1 m square pipe, a 0.32 x 0.22 x 0.3 m
    leader head. 16 triangles."""
    yh = y1 - 0.3
    if yh - y0 < 0.5:
        return
    row_ledge(dm, mat, row_off(p, eu, -0.05), row_off(p, eu, 0.05), nrm, y0, yh, 0.12, top=False, bottom=False)
    row_ledge(dm, mat, row_off(p, eu, -0.16), row_off(p, eu, 0.16), nrm, yh, y1, 0.22)
    building_clutter_n("downspouts")


def building_clutter_meters(dm, p, eu, nrm, y0=0.0, two=True):
    """A gas meter on its riser near the foot of a wall and, above it, an electric meter box (plain
    grey boxes, no marks). ESTIMATE: 0.3 x 0.2 x 0.36 m and 0.3 x 0.14 x 0.4 m."""
    row_ledge(dm, BUILDING_CLUTTER_METER, row_off(p, eu, -0.15), row_off(p, eu, 0.15), nrm, y0 + 0.3, y0 + 0.66, 0.2,
              bottom=False)
    row_ledge(dm, BUILDING_CLUTTER_PIPE, row_off(p, eu, -0.025), row_off(p, eu, 0.025), nrm, y0, y0 + 0.3, 0.11,
              top=False, bottom=False)
    if two:
        row_ledge(dm, BUILDING_CLUTTER_METER, row_off(p, eu, -0.15), row_off(p, eu, 0.15), nrm, y0 + 0.86, y0 + 1.26, 0.14)
    building_clutter_n("meters")


def building_clutter_vent(dm, p, eu, y, h, r=0.06):
    """A plumbing vent stack through a flat roof (ESTIMATE 0.12 m square, h tall)."""
    dm.box(BUILDING_CLUTTER_PIPE, p, eu, r, r, y, y + h, top_mat="roof_dark")
    building_clutter_n("vents")


def building_clutter_hatch(dm, p, eu, y, hw=0.42):
    """A roof hatch: a low curb with a metal lid (ESTIMATE 0.85 m square, 0.5 m tall)."""
    dm.box("blk_vent", p, eu, hw, hw, y, y + 0.5, top_mat=BUILDING_CLUTTER_PIPE)
    building_clutter_n("hatches")


def building_clutter_skylight(dm, p, eu, y):
    """A low flat skylight over a stair (ESTIMATE 1.1 x 0.8 m, 0.28 m tall)."""
    dm.box(BUILDING_CLUTTER_PIPE, p, eu, 0.55, 0.4, y, y + 0.28, top_mat="glass_dark")
    building_clutter_n("skylights")


def building_clutter_spot(rings, p, clear):
    return poly_contains(rings, p) and min_edge_dist(rings, p) >= clear


def building_clutter_eave(v, rim):
    """Top of a leader head under the eave of a flat-topped wall (build_flat_top's cornice, its bed
    moulding, or a plain coped parapet)."""
    if v.cornice:
        ch = getattr(v, "cornice_h", None) or 0.55
        lip = getattr(v, "lip", None) or 0.4
        return rim - ch - (0.22 if lip >= 0.3 and not getattr(v, "blk_off", False) else 0.03)
    return rim - 0.3


def building_clutter_grilles(dm, band, a, b, nrm, y0, y1, nb, units, d=0.14, mat="ord_iron"):
    """Black steel bars over the raised basement's painted windows (the band already paints a grille
    behind the glass; these stand proud of the night light so the bars still read after dark): a
    frame of two returned stiles and two rails, and a bar over each painted bar."""
    rects = WINDOWS.get(band)
    if not rects:
        return
    x0, py0, x1, py1 = rects[0]
    h = y1 - y0
    yb, yt = y1 - h * py1 / BAND_H, y1 - h * py0 / BAND_H
    L = dist(a, b)
    eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    bars = list(range(43, 88, 7))   # the painted bars (paint_ordinary_bands: x = 42..84 step 7, 2 px wide)
    for i in units:
        def at(px):
            return row_off(a, eu, L * (i + px / TEX_W) / nb)
        for px in (x0 + 1, x1 - 1):
            row_ledge(dm, mat, row_off(at(px), eu, -0.02), row_off(at(px), eu, 0.02), nrm, yb, yt, d, top=False, bottom=False)
        for px in bars:
            dm.wall(mat, row_off(at(px - 1), nrm, d), row_off(at(px + 1), nrm, d), yb, yt)   # a->b runs along eu: faces nrm
        for y in (yb + 0.04, yt - 0.04):
            row_ledge(dm, mat, at(x0 + 1), at(x1 - 1), nrm, y - 0.02, y + 0.02, d + 0.005, bottom=False, ends=False)
        building_clutter_n("grilles")


def building_clutter_rows(mesh, v, info, main, ys, y_eave, rim, top, flat):
    """Row houses (b5 8a Types A, C, D; 8b Type B; 8c): a downspout at the start of the street front
    and of the longest exposed rear or side wall, meters at the foot of the rear, bars over the front
    basement windows, and on the flat roofs a hatch, a vent stack and on some a skylight per house,
    and low coped party walls between the houses and along the shared edges; chimney stacks on the
    mansards."""
    o = v.ord
    dm = mesh.detail
    pat = o.get("pat") or {}
    r = random.Random(h32(v.key + "|clutter"))
    rings = v.rings
    mansard = not flat
    nwin = o.get("nwin") or 0
    covered = {u for hs in o.get("houses") or () for u0, u1 in hs["bows"] for u in range(u0, u1)}
    # ---- walls: a downspout at the start of the street front (one per party line along the row),
    # one on the longest other exposed wall, meters at the foot of that wall when it is the rear
    if main is not None and 0 not in covered and nwin and main["L"] >= 4.0:
        a, b, L, nrm = main["a"], main["b"], main["L"], main["n"]
        eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        y1 = (ys[-1] - 0.47) if mansard else (rim - v.cornice_h - 0.1)
        building_clutter_pipe(dm, row_off(a, eu, 0.15), eu, nrm, (ys[1] + 0.18) if o["shop"] else 0.0, y1)
    walls = [e for e in info if not e["party"] and e["outer"] and e is not main and e["L"] >= 3.0]
    if walls:
        e = max(walls, key=lambda x: x["L"])
        a, b, L, nrm = e["a"], e["b"], e["L"], e["n"]
        eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        building_clutter_pipe(dm, row_off(a, eu, 0.15), eu, nrm, 0.0, (y_eave - 0.47) if mansard else building_clutter_eave(v, rim))
        rear = main is not None and nrm[0] * main["n"][0] + nrm[1] * main["n"][1] < -0.7
        if rear and L >= 3.5:
            building_clutter_meters(dm, row_off(b, eu, -0.42), eu, nrm, two=L >= 5.0)
    # ---- the front basement windows' bars (not the shop fronts, not the houses the sheets describe)
    if main is not None and not o["shop"] and not pat and nwin and main["L"] >= 4.0:
        skip = covered | {hs["door"] for hs in o["houses"]}
        units = [i for i in range(nwin) if i not in skip]
        building_clutter_grilles(dm, B_ORD_BASE, main["a"], main["b"], main["n"], ys[0], ys[1], nwin, units)
    # ---- roofs
    if mansard:
        # chimney stacks on the party walls, through the slate (facades.json 471-479: "Chimney stacks")
        for e in info:
            if e["party"] and e["L"] > 6 and e["outer"]:
                c = (e["mid"][0] - e["n"][0] * 0.6, e["mid"][1] - e["n"][1] * 0.6)
                eu = ((e["b"][0] - e["a"][0]) / e["L"], (e["b"][1] - e["a"][1]) / e["L"])
                mesh.box("chimney", c, eu, 0.9, 0.35, y_eave, top + 1.1, top_mat="roof_dark")
                dm.box("chimney", c, eu, 1.0, 0.43, top + 0.95, top + 1.15, top_mat="roof_dark", bottom=True)
                for sg in (-1, 1):
                    dm.box("row_pot", row_off(c, eu, sg * 0.42), eu, 0.12, 0.12, top + 1.15, top + 1.5, top_mat="roof_dark")
                building_clutter_n("mansard chimneys")
        return
    if main is None or not o.get("houses"):
        return
    ra, rb, n = main["ra"], main["rb"], main["n"]
    Lr = dist(ra, rb)
    eu = ((rb[0] - ra[0]) / Lr, (rb[1] - ra[1]) / Lr)
    inward = (-n[0], -n[1])
    yr = y_eave

    def deep(t):
        p = (ra[0] + (rb[0] - ra[0]) * t + inward[0] * 0.02, ra[1] + (rb[1] - ra[1]) * t + inward[1] * 0.02)
        D = _ray_hit(rings[0], p, inward, 80.0)
        return p, (D if D < 80.0 else 0.0)

    def inside(p, D, f, s=0.0):
        return (p[0] + inward[0] * D * f + eu[0] * s, p[1] + inward[1] * D * f + eu[1] * s)
    for k, hs in enumerate(o["houses"]):
        t0, t1 = hs["u0"] / nwin, (hs["u0"] + hs["n"]) / nwin
        w = (t1 - t0) * Lr
        tc = (t0 + t1) / 2
        p, D = deep(tc)
        if D < 4.0 or w < 3.0:
            continue
        # a hatch a little off the house's middle, a vent stack nearer the back, a skylight on some
        h = inside(p, D, r.uniform(0.38, 0.5), r.uniform(-0.15, 0.15) * w)
        if building_clutter_spot(rings, h, 1.1):
            building_clutter_hatch(dm, h, eu, yr)
        q = inside(p, D, r.uniform(0.65, 0.8), (0.28 if r.random() < 0.5 else -0.28) * w)
        if building_clutter_spot(rings, q, 0.5):
            building_clutter_vent(dm, q, eu, yr, r.uniform(0.6, 0.95))
        if r.random() < 0.35:
            s = inside(p, D, 0.25, (-0.2 if h[0] * eu[0] + h[1] * eu[1] > p[0] * eu[0] + p[1] * eu[1] else 0.2) * w)
            if building_clutter_spot(rings, s, 1.0):
                building_clutter_skylight(dm, s, eu, yr)
        # the party wall to the previous house of the same building, coped in stone
        if k > 0:
            p0, D0 = deep(t0)
            if D0 > 1.0:
                c = inside(p0, D0, 0.5)
                dm.box("chimney_brick", c, inward, D0 / 2 - 0.02, 0.12, yr, rim - 0.12, top_mat="trim_stone")
                building_clutter_n("party walls")
    # the half party walls along the shared edges: each house builds its own side, so neighbours of
    # one height meet in one coped wall and a taller one shows its own above a lower one
    for ri, (raw, fl) in enumerate(zip(rings, v.edges)):
        if ri:
            break
        m = len(raw)
        for i in range(m):
            party, nh, shared = fl[i]
            if not shared:
                continue
            pa, pb = raw[i], raw[(i + 1) % m]
            L = dist(pa, pb)
            if L < 2.0:
                continue
            ue = ((pb[0] - pa[0]) / L, (pb[1] - pa[1]) / L)
            nn = right_normal(pa, pb)
            o1, o2 = -SHARED_INSET, -SHARED_INSET - 0.2
            a1 = (pa[0] + nn[0] * o1 + ue[0] * 0.02, pa[1] + nn[1] * o1 + ue[1] * 0.02)
            b1 = (pb[0] + nn[0] * o1 - ue[0] * 0.02, pb[1] + nn[1] * o1 - ue[1] * 0.02)
            a2 = (pa[0] + nn[0] * o2 + ue[0] * 0.02, pa[1] + nn[1] * o2 + ue[1] * 0.02)
            b2 = (pb[0] + nn[0] * o2 - ue[0] * 0.02, pb[1] + nn[1] * o2 - ue[1] * 0.02)
            yt = rim - 0.12
            dm.wall("chimney_brick", b2, a2, yr, yt)                 # faces into this roof
            if nh < v.top - 0.05:
                dm.wall("chimney_brick", a1, b1, yr, yt)             # seen over a lower neighbour
            row_face(dm, "trim_stone", [row_p3(a1, yt), row_p3(b1, yt), row_p3(b2, yt), row_p3(a2, yt)], (0, 1, 0))
            building_clutter_n("shared party walls")


def building_clutter_typed(mesh, v, info, main, rim, y_eave, front_ids):
    """The apartment, shop and auto types: a downspout at the start of each of the (up to three)
    longest exposed rear or side walls that are not street fronts (those carry the shopfronts and
    showrooms), meters at the foot of the first rear one."""
    dm = mesh.detail
    y1 = building_clutter_eave(v, rim)
    walls = sorted((e for e in info if not e["party"] and e["outer"] and id(e) not in front_ids and e["L"] >= 5.0),
                   key=lambda x: -x["L"])[:3]
    metered = False
    for e in walls:
        a, b, L, nrm = e["a"], e["b"], e["L"], e["n"]
        eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        building_clutter_pipe(dm, row_off(a, eu, 0.15), eu, nrm, 0.0, y1)
        rear = main is not None and nrm[0] * main["n"][0] + nrm[1] * main["n"][1] < -0.7
        if rear and not metered:
            building_clutter_meters(dm, row_off(b, eu, -0.5), eu, nrm)
            metered = True


def building_clutter_ordinary(mesh, v, info, fronts, ys, y_eave, rim, top, flat):
    """Entry point from build_ordinary (after its roof); fronts as street_edges gave them."""
    main = fronts[0] if fronts else None
    if v.otype == "row":
        building_clutter_rows(mesh, v, info, main, ys, y_eave, rim, top, flat)
    else:
        building_clutter_typed(mesh, v, info, main, rim, y_eave, {id(e) for e in fronts})


def building_clutter_generic(mesh, v, y_roof):
    """Flat roofs of generic blocks that carry nothing yet (no plant, no chimneys): a roof hatch and a
    few vent stacks, set back from every edge so they stay below the parapet line from the street."""
    if v.mech or v.chimneys or v.rail or v.terrace or facade_mats(v)[3] == "glass":
        return
    rings = v.rings
    area = abs(signed_area(rings[0])) - sum(abs(signed_area(hh)) for hh in rings[1:])
    if area < 60 or v.top < 4 or v.top > 45:
        return
    centre, eu, ev, hu, hv = obb(rings[0])
    r = random.Random(h32(v.key + "|clutter"))
    dm = mesh.detail
    taken = []

    def spot(clear, sep):
        for _ in range(30):
            p = (centre[0] + eu[0] * r.uniform(-0.8, 0.8) * hu + ev[0] * r.uniform(-0.8, 0.8) * hv,
                 centre[1] + eu[1] * r.uniform(-0.8, 0.8) * hu + ev[1] * r.uniform(-0.8, 0.8) * hv)
            if building_clutter_spot(rings, p, clear) and all(dist(p, q) >= sep for q in taken):
                taken.append(p)
                return p
        return None
    p = spot(1.6, 0.0)
    if p:
        building_clutter_hatch(dm, p, eu, y_roof)
    for _ in range(min(3, 1 + int(area // 400))):
        p = spot(1.0, 1.2)
        if p:
            building_clutter_vent(dm, p, eu, y_roof, r.uniform(0.55, 0.9))


def build_ordinary(mesh, v, ctx, exclude, rng):
    """Walls, street front and roof of a typed volume (see ordinary_configure). Returns its top (m)."""
    o, t = v.ord, v.otype
    r = random.Random(h32(v.key + "|front"))
    v.edges = party_edges(v, ctx, exclude)
    rings_o = [offset_ring_var(rr, [-SHARED_INSET if f[2] else wall_out(v.top) for f in fl])
               for rr, fl in zip(v.rings, v.edges)]
    rim = v.top + ROOF_UP + 0.9              # where the generic parapet would top out
    y_eave = rim - v.parapet
    ys, fbands, obands, bays = ord_storeys(v, y_eave)
    _, _, _, family, cornice, mat = facade_mats(v)
    info = []
    for ri, (raw, out) in enumerate(zip(v.rings, rings_o)):
        n = len(raw)
        for i in range(n):
            a, b = out[i], out[(i + 1) % n]
            L = dist(a, b)
            if L < 0.05:
                continue
            ra, rb = raw[i], raw[(i + 1) % n]
            party, nh, _ = v.edges[ri][i]
            info.append({"a": a, "b": b, "ra": ra, "rb": rb, "L": L, "n": right_normal(ra, rb),
                         "mid": ((ra[0] + rb[0]) / 2, (ra[1] + rb[1]) / 2), "party": party, "nh": nh, "outer": ri == 0})
    tags = {**v.tags, "addr:street": v.front_street} if getattr(v, "front_street", None) else v.tags
    fronts = street_edges(v, info, ctx, tags)
    main = fronts[0] if fronts else None
    if t == "row":
        front_ids = {id(main)} if main else set()
        if main:
            o["nh"] = max(1, round(main["L"] / 7.0))
            o["houses"] = row_layout(v, main)
    else:
        front_ids = {id(e) for e in fronts if e["L"] > 2.5}
    ent = shops_auto_entry(v, t, main, fbands, ys, bays) if t in ("shop", "auto") else None   # shops-auto
    for e in info:
        a, b, L, nrm = e["a"], e["b"], e["L"], e["n"]
        bands = fbands if id(e) in front_ids else obands
        first = 0
        if e["party"]:
            above = [k for k in range(len(ys) - 1) if ys[k] >= e["nh"] + 0.5]
            if not above or y_eave - e["nh"] < 4.0:
                mesh.wall("wall_" + family, a, b, ys[0], y_eave)
                continue
            first = above[0]
            mesh.wall("wall_" + family, a, b, ys[0], ys[first])
        for k in range(first, len(ys) - 1):
            band = bands[k]
            if isinstance(band, str):
                mesh.wall(band, a, b, ys[k], ys[k + 1])
                continue
            if t == "row" and e is main and L >= 4.0 and band != B_SHOP:
                nb = o["nwin"]
                # no lit quads behind the bows and the door (they would glow inside them)
                dark = {u for hs in o["houses"] for u0, u1 in hs["bows"] for u in range(u0, u1)}
                if k <= 1 and not o["shop"]:
                    dark |= {hs["door"] for hs in o["houses"]}
                vb, vt = band_v(band)
                mesh.wall(mat, a, b, ys[k], ys[k + 1], (0.0, float(nb), vb, vt))
                eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
                for i0, i1 in row_lit_runs(nb, dark):
                    light_windows(ctx, v, band, row_off(a, eu, L * i0 / nb), row_off(a, eu, L * i1 / nb), ys[k], ys[k + 1],
                                  i1 - i0, nrm, floor=k)
                continue
            else:
                bay = bays.get(band, 2.9)
                nb = 0 if L < bay * 0.55 else max(1, round(L / bay))
            if t in ("shop", "auto") and k == 0 and band in (B_SHOP, B_ORD_SHOW) and nb:
                shops_auto_storey(mesh, ctx, v, e, band, ys[k], ys[k + 1], nb, mat, ent if e is main else None)
                continue
            vb, vt = band_v(band)
            if nb:
                mesh.wall(mat, a, b, ys[k], ys[k + 1], (0.0, float(nb), vb, vt))
                light_windows(ctx, v, band, a, b, ys[k], ys[k + 1], nb, nrm, floor=k)
            else:
                mesh.wall(mat, a, b, ys[k], ys[k + 1], (BLANK_U[0], BLANK_U[1], vb, vt))
    if fbands[0] == B_SHOP and main and ctx.storefront is None:
        ctx.storefront = {"top": ys[1], "canopy": None}
    # roof
    top = rim
    flat = True
    if v.roof == "mansard" and len(v.rings) == 1:
        tm = mansard_top(mesh, v, rings_o, y_eave, fronts[:1], ctx=ctx)
        if tm is not None:
            top, rim, flat = tm, y_eave, False
            o["mansard_done"] = True
    if flat:
        build_flat_top(mesh, v, rings_o, y_eave, info, rng)
        if v.mech:
            add_mech(mesh, v, v.rings, y_eave, rng, kit=shops_auto_roof if t in ("shop", "auto") else None)
        if v.chimneys:
            for e in info:
                if e["party"] and e["L"] > 6 and r.random() < 0.6:
                    c = (e["mid"][0] - e["n"][0] * 0.6, e["mid"][1] - e["n"][1] * 0.6)
                    eu = ((e["b"][0] - e["a"][0]) / e["L"], (e["b"][1] - e["a"][1]) / e["L"])
                    mesh.box("chimney", c, eu, 0.9, 0.35, y_eave, rim + 1.3, top_mat="roof_dark")
                    if t == "row":
                        # a corbelled cap and two pots
                        mesh.detail.box("chimney", c, eu, 1.0, 0.43, rim + 1.15, rim + 1.35, top_mat="roof_dark", bottom=True)
                        for sg in (-1, 1):
                            mesh.detail.box("row_pot", row_off(c, eu, sg * 0.42), eu, 0.12, 0.12, rim + 1.35, rim + 1.75, top_mat="roof_dark")
    building_clutter_ordinary(mesh, v, info, fronts, ys, y_eave, rim, top, flat)   # building-clutter
    # the type's street front
    if main and t == "row" and main["L"] >= 4.0:
        top = max(top, ord_row_front(mesh, ctx, v, main, ys, fbands, mat, r, rim))
    elif main and t == "apt":
        apartments_front(mesh, ctx, v, info, fronts, front_ids, ys, fbands, obands, bays, mat, y_eave, rim)
    elif main and t == "shop":
        nbs = max(1, round(main["L"] / 3.2))
        shops_auto_front(mesh, v, info, fronts, front_ids, ys, fbands, obands, bays, main, ent=ent)
    elif main and t == "auto":
        a, b, L, nrm = main["a"], main["b"], main["L"], main["n"]
        eu = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        if L > 7.0:
            # the one vehicle-width opening, flush with the sidewalk
            dc = (a[0] + eu[0] * L * o["door_t"], a[1] + eu[1] * L * o["door_t"])
            hw = 1.8
            dh = min(4.0, ys[1] - 0.7)
            p = (dc[0] - eu[0] * hw + nrm[0] * 0.17, dc[1] - eu[1] * hw + nrm[1] * 0.17)
            q = (dc[0] + eu[0] * hw + nrm[0] * 0.17, dc[1] + eu[1] * hw + nrm[1] * 0.17)
            mesh.wall("ord_steel", p, q, -0.2, dh)
            mesh.box("ord_cream", (dc[0] + nrm[0] * 0.2, dc[1] + nrm[1] * 0.2), eu, hw + 0.3, 0.12, dh, dh + 0.45, top_mat="ord_cream")
            for s in (-1, 1):
                mesh.box("ord_cream", (dc[0] + eu[0] * s * (hw + 0.15) + nrm[0] * 0.2, dc[1] + eu[1] * s * (hw + 0.15) + nrm[1] * 0.2),
                         eu, 0.15, 0.12, -0.2, dh, top_mat="ord_cream")
            # blocks: the roller door's slats and its hood
            for k in range(int((dh - 0.1) / 0.3)):
                yy = 0.1 + k * 0.3
                blk_slab(mesh.detail, "blk_slat", p, q, nrm, yy, yy + 0.05, 0.02, ends=False, top=True)
            blk_slab(mesh.detail, "blk_slat", p, q, nrm, dh - 0.35, dh, 0.1, ends=False, bottom=True)
            vgap = (o["door_t"] - (hw + 0.5) / L, o["door_t"] + (hw + 0.5) / L)
            if o["rear"] or fbands[0] != B_ORD_SHOW:
                # a flush service door beside the vehicle opening
                ts = o["door_t"] + (1 if o["door_t"] < 0.5 else -1) * (hw + 1.2) / L
                if 0.6 / L < ts < 1 - 0.6 / L:
                    blk_service_door(mesh, a, b, nrm, ts)
        else:
            vgap = None
        sdoor = None
        if fbands[0] == B_ORD_SHOW and not o["rear"]:
            nbs = max(1, round(L / o["bay"]))
            if nbs >= 2:
                sdoor = nbs - 1 if o["door_t"] < 0.5 else 0
                if blk_note(v).get("nameband"):
                    h0 = ys[1] - ys[0]
                    blk_slab(mesh, "stone_cream", blk_at(a, b, (sdoor + 14 / TEX_W) / nbs, nrm), blk_at(a, b, (sdoor + 114 / TEX_W) / nbs, nrm),
                             nrm, ys[1] - h0 * 7 / BAND_H, ys[1] - h0 * 0.8 / BAND_H, 0.1, bottom=True)
        shops_auto_front(mesh, v, info, fronts, front_ids, ys, fbands, obands, bays, main,
                         doors={id(main): sdoor} if sdoor is not None else None, gaps=[vgap] if vgap else None, ent=ent)
        if o["wide"] and L > 30:
            # stepped, panelled centre of the parapet on the widest frontages
            mc = (a[0] + eu[0] * L / 2 + nrm[0] * 0.1, a[1] + eu[1] * L / 2 + nrm[1] * 0.1)
            hu = min(7.0, L * 0.14)
            mesh.box("ord_cream", mc, eu, hu, 0.3, rim - 0.3, rim + 0.9, top_mat="ord_cream")
            mesh.box("ord_cream", mc, eu, hu * 0.45, 0.3, rim + 0.9, rim + 1.5, top_mat="ord_cream")
            top = max(top, rim + 1.5)
        if v.style == "limestone":
            # shallow fluted pilasters with square capitals, one per showroom bay (Fuller)
            for e in fronts[:2]:
                if e["L"] < 8:
                    continue
                ea, eb, eL, en = e["a"], e["b"], e["L"], e["n"]
                ev = ((eb[0] - ea[0]) / eL, (eb[1] - ea[1]) / eL)
                k = max(1, round(eL / o["bay"]))
                for m in range(k + 1):
                    pc = (ea[0] + ev[0] * eL * m / k + en[0] * 0.16, ea[1] + ev[1] * eL * m / k + en[1] * 0.16)
                    mesh.box("stone_cream", pc, ev, 0.42, 0.16, -0.2, y_eave - 0.6, top_mat="stone_cream")
                    mesh.box("stone_cream", pc, ev, 0.6, 0.24, y_eave - 0.6, y_eave, top_mat="stone_cream")
    ctx.record(v.rings[0], v.base, rim)
    return top


# ------------------------------------------------------------------------------------------------
# glTF writer
# ------------------------------------------------------------------------------------------------

def massing_entries(massing, frame, top):
    """The manifest's `volumes` for one building: each modelled volume's footprint ([lng, lat],
    open ring, counter-clockwise), base and top (m; the top of its walls or parapet, below any
    pitched roof, spire or rooftop crown). Only where the model isn't one plain box up to its
    `height`, i.e. where a single outline at `height` wouldn't fit it: several volumes (CDS's
    stacked pieces, Warren's towers on their podium, CAS's tower), a raised base, or a roof,
    spire or mast well above the walls."""
    if not massing:
        return None
    if len(massing) == 1 and massing[0][1] < 0.5 and abs(massing[0][2] - top) <= 1.5:
        return None
    out = []
    for ring, base, vtop in massing:
        pts = [frame.to_lnglat(x, y) for x, y in ring]
        out.append({"ring": [[round(lng, 7), round(lat, 7)] for lng, lat in pts],
                    "base": round(base, 1), "top": round(vtop, 1)})
    return out


def manifest_json(manifest):
    """The manifest as indented JSON, with each of the `volumes` on one line (indented, their
    coordinates would be most of the file)."""
    compact = {}

    def stub(v):
        key = f"@@volume{len(compact)}@@"
        compact[key] = json.dumps(v, separators=(",", ":"))
        return key
    def entry(e):
        if "volumes" in e:
            e = {**e, "volumes": [stub(v) for v in e["volumes"]]}
        if "floodlights" in e:  # Fenway's lamps and field, one line too
            e = {**e, "floodlights": stub(e["floodlights"])}
        if "seating" in e:  # Fenway's seat rows, one line
            e = {**e, "seating": stub(e["seating"])}
        if "storefront" in e:
            e = {**e, "storefront": stub(e["storefront"])}
        return e
    stubbed = {**manifest, "campuses": [{**c, "buildings": [entry(e) for e in c["buildings"]]} for c in manifest["campuses"]]}
    text = json.dumps(stubbed, indent=1)
    text = re.sub(r'"(@@volume\d+@@)"', lambda m: compact[m.group(1)], text)
    return text + "\n"


def write_glb(path, mesh, png=None, materials=None, normals=True, detail=None):
    """One glb: `mesh` as node 0 (named after the file), and `detail`, when it has any triangles,
    as node 1 named `detail` with its own primitives over the same materials list and atlas. A
    glb without detail is byte for byte what it was before the detail tier existed."""
    blob = bytearray()
    views, accessors = [], []

    def view(data, target=None):
        while len(blob) % 4:
            blob.append(0)
        off = len(blob)
        blob.extend(data)
        v = {"buffer": 0, "byteOffset": off, "byteLength": len(data)}
        if target:
            v["target"] = target
        views.append(v)
        return len(views) - 1

    def accessor(data_view, ctype, count, typ, mn=None, mx=None):
        a = {"bufferView": data_view, "componentType": ctype, "count": count, "type": typ}
        if mn is not None:
            a["min"], a["max"] = mn, mx
        accessors.append(a)
        return len(accessors) - 1

    has = lambda ms, name: ms is not None and name in ms.prims and ms.prims[name].n
    if detail is not None and not any(q.n for q in detail.prims.values()):
        detail = None
    used = [m for m in (materials or MATERIALS) if has(mesh, m["name"]) or has(detail, m["name"])]
    mat_ids = {m["name"]: i for i, m in enumerate(used)}
    gl_materials = []
    for m in used:
        pbr = {"baseColorFactor": [round(srgb_to_linear(c), 5) for c in m["color"]] + [1.0],
               "metallicFactor": m["metal"], "roughnessFactor": m["rough"]}
        if m["texture"]:
            pbr["baseColorTexture"] = {"index": 0}
        gm = {"name": m["name"], "pbrMetallicRoughness": pbr}
        if m.get("emissive"):
            gm["emissiveFactor"] = [round(srgb_to_linear(c), 5) for c in m["emissive"]]
        gl_materials.append(gm)

    def emit(src):
        primitives = []
        for m in used:
            if not has(src, m["name"]):
                continue
            p = src.prims[m["name"]]
            # split into chunks of < 65536 vertices so indices fit in uint16
            tri_idx = p.idx
            start = 0
            while start < len(tri_idx):
                remap = {}
                idx = array.array("H")
                k = start
                while k < len(tri_idx) and (len(remap) < 65530 or all(t in remap for t in tri_idx[k:k + 3])):
                    for t in tri_idx[k:k + 3]:
                        if t not in remap:
                            remap[t] = len(remap)
                        idx.append(remap[t])
                    k += 3
                start = k
                order = sorted(remap, key=remap.get)
                pos = array.array("f")
                nrm = array.array("f")
                uv = array.array("f") if p.uv is not None else None
                for o in order:
                    pos.extend(p.pos[o * 3:o * 3 + 3])
                    nrm.extend(p.nrm[o * 3:o * 3 + 3])
                    if uv is not None:
                        uv.extend(p.uv[o * 2:o * 2 + 2])
                count = len(order)
                mn = [min(pos[i::3]) for i in range(3)]
                mx = [max(pos[i::3]) for i in range(3)]
                attrs = {"POSITION": accessor(view(pos.tobytes(), 34962), 5126, count, "VEC3", mn, mx)}
                if normals:
                    attrs["NORMAL"] = accessor(view(nrm.tobytes(), 34962), 5126, count, "VEC3")
                if uv is not None:
                    attrs["TEXCOORD_0"] = accessor(view(uv.tobytes(), 34962), 5126, count, "VEC2")
                ind = accessor(view(idx.tobytes(), 34963), 5123, len(idx), "SCALAR")
                primitives.append({"attributes": attrs, "indices": ind, "material": mat_ids[m["name"]], "mode": 4})
        return primitives

    primitives = emit(mesh)
    detail_primitives = emit(detail) if detail is not None else []

    textured = any(m["texture"] for m in used)
    img_view = view(png) if textured else None
    gltf = {
        "asset": {"version": "2.0", "generator": "Flowcast make_building_models.py"},
        "scene": 0,
        "scenes": [{"nodes": [0, 1] if detail_primitives else [0]}],
        "nodes": [{"mesh": 0, "name": path.stem}] + ([{"mesh": 1, "name": "detail"}] if detail_primitives else []),
        "meshes": [{"name": path.stem, "primitives": primitives}]
                  + ([{"name": "detail", "primitives": detail_primitives}] if detail_primitives else []),
        "materials": gl_materials,
        "accessors": accessors,
        "bufferViews": views,
    }
    if textured:
        gltf["textures"] = [{"sampler": 0, "source": 0}]
        gltf["samplers"] = [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}]
        gltf["images"] = [{"bufferView": img_view, "mimeType": "image/png"}]
    while len(blob) % 4:
        blob.append(0)
    gltf["buffers"] = [{"byteLength": len(blob)}]
    js = json.dumps(gltf, separators=(",", ":")).encode()
    while len(js) % 4:
        js += b" "
    out = struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob))
    out += struct.pack("<II", len(js), 0x4E4F534A) + js
    out += struct.pack("<II", len(blob), 0x004E4942) + bytes(blob)
    path.write_bytes(out)
    return len(out)


DETAIL_CELL = 50.0  # metres: a group of the detail file is one material in one cell this size


def write_detail_bin(path, mesh, materials=None):
    """The detail tier as a compact gzip-wrapped binary (src/buildings.js loadDetail), instead of a
    second glb node: about a sixth of the bytes. Most detail is small quads, so each block that
    face() or flat() appended (Prim.polys) is kept whole: a fan is stored as its vertex count, its
    normal once (int8 x 3) and its vertices quantised to uint16 within its group's box (a group:
    one material, the blocks whose first vertex lies in one DETAIL_CELL cell; ~1 mm steps).
    No indices for fans, no per-vertex normals; uvs (float32) only for textured materials.

        'BDT1', uint32 J, J bytes of JSON (padded with spaces to 4):
            { version, cell, materials: [{ name, color, emissive, textured }],
              groups: [{ m, nv, np, min: [x,y,z], step: [x,y,z] }] }      (glb axes: z south)
        then for every group, each section padded to 4 bytes:
            uint16 x[nv], y[nv], z[nv]
            float32 uv[2 nv]                 (textured materials only)
            uint8 code[np]                   (3..253: a fan of that many vertices; 254: a
                                              parallelogram quad, 3 vertices stored, the fourth
                                              is v1 + v3 - v0 (exact in quantised units);
                                              255: a block with explicit triangles)
            int8 normal[3 np]                (round(n * 127))
            for every code 255, in order: uint32 n, uint32 t, uint32 idx[3 t] (block-local)

    Vertices of a group are its blocks' vertices in block order. Returns the byte count, or 0
    (and removes the file) when there is no detail."""
    mats = {m["name"]: m for m in (materials or MATERIALS)}
    out_mats, groups = [], {}
    for name, p in mesh.prims.items():
        if not p.n:
            continue
        m = mats[name]
        mi = len(out_mats)
        out_mats.append({"name": name, "color": [round(srgb_to_linear(c), 5) for c in m["color"]],
                         "emissive": [round(srgb_to_linear(c), 5) for c in m["emissive"]] if m.get("emissive") else None,
                         "textured": p.uv is not None})
        blocks = list(p.polys) if sum(p.polys) == p.n else [p.n]  # unrecorded writes: one block
        idx, t, b = p.idx, 0, 0
        ntri = len(idx) // 3
        for n in blocks:
            t0 = t
            while t < ntri and b <= min(idx[3 * t:3 * t + 3]) and max(idx[3 * t:3 * t + 3]) < b + n:
                t += 1
            fan = 3 <= n <= 253 and t - t0 == n - 2 and all(
                idx[3 * k] == b and idx[3 * k + 1] == b + 1 + k - t0 and idx[3 * k + 2] == b + 2 + k - t0 for k in range(t0, t))
            key = (mi, math.floor(p.pos[3 * b] / DETAIL_CELL), math.floor(p.pos[3 * b + 2] / DETAIL_CELL))
            groups.setdefault(key, []).append((p, b, n, fan, idx[3 * t0:3 * t]))
            b += n
    body = bytearray()
    pad = lambda: body.extend(b"\0" * (-len(body) % 4))
    gjson = []
    for (mi, _, _), blocks in sorted(groups.items()):
        allv = [(p, v) for p, b, n, _, _ in blocks for v in range(b, b + n)]
        lo = [min(p.pos[3 * v + a] for p, v in allv) for a in range(3)]
        hi = [max(p.pos[3 * v + a] for p, v in allv) for a in range(3)]
        step = [max(hi[a] - lo[a], 1e-6) / 65535 for a in range(3)]
        q = lambda p, v: tuple(round((p.pos[3 * v + a] - lo[a]) / step[a]) for a in range(3))
        textured = out_mats[mi]["textured"]
        verts, codes = [], []
        for p, b, n, fan, _ in blocks:
            if fan and n == 4 and not textured:
                P0, P1, P2, P3 = (q(p, b + k) for k in range(4))
                if all(P1[a] + P3[a] - P0[a] == P2[a] for a in range(3)):
                    # a parallelogram (most quads): the fourth corner is implied
                    verts += [P0, P1, P3]
                    codes.append(254)
                    continue
            verts += [q(p, v) for v in range(b, b + n)]
            codes.append(n if fan else 255)
        for a in range(3):
            body += array.array("H", [v[a] for v in verts]).tobytes()
            pad()
        if textured:
            body += array.array("f", [x for p, b, n, _, _ in blocks for v in range(b, b + n) for x in p.uv[2 * v:2 * v + 2]]).tobytes()
        body += bytes(codes)
        pad()
        body += array.array("b", [max(-127, min(127, round(p.nrm[3 * b + a] * 127)))
                                  for p, b, _, _, _ in blocks for a in range(3)]).tobytes()
        pad()
        for p, b, n, fan, tris in blocks:
            if not fan:
                body += array.array("I", [n, len(tris) // 3] + [i - b for i in tris]).tobytes()
        gjson.append({"m": mi, "nv": len(verts), "np": len(blocks),  # nv: vertices stored
                      "min": [round(x, 6) for x in lo], "step": [float(f"{x:.9g}") for x in step]})
    if not gjson:
        if path.exists():
            path.unlink()
        return 0
    js = json.dumps({"version": 1, "cell": DETAIL_CELL, "materials": out_mats, "groups": gjson}, separators=(",", ":")).encode()
    js += b" " * (-len(js) % 4)
    raw = b"BDT1" + struct.pack("<I", len(js)) + js + bytes(body)
    # gzip-wrapped (mtime 0: the same input gives the same bytes); the browser inflates it with
    # DecompressionStream. The quantised streams shrink about 3.5x, so the file is small even
    # where the host does not compress
    data = gzip.compress(raw, compresslevel=9, mtime=0)
    path.write_bytes(data)
    print(f"  {path.name}: {len(raw) / 1e6:.2f} MB, {len(data) / 1e6:.2f} MB gzip-wrapped")
    return len(data)


LIT_BIN = ROOT / "public" / "data" / "lit-windows.bin"
# Lit quads that are lettering (sign_text's glowing letters, the only quads on this schedule):
# never written, no lettering of real organisations glows in the simulator.
LIT_SKIP_SCHEDULE = (15.0, 24.5)


def write_lit_bin(path, lit, owner, refs):
    """Every lit quad of `lit` as a parallelogram P0 + s*U + t*V (P0, P1 = P0 + U, P3 = P0 + V of
    the face as built, so the winding is kept), sorted by x, structure-of-arrays, little endian:

        'LIT2', uint32 count, float32 minX, float32 minZ
        uint32 table length, the building table (OSM ids, UTF-8, '\\n'-separated), padded to 4
        uint16 x0[n], z0[n]   (metres * 20 above minX / minZ: 5 cm steps)
        uint16 y0[n]          (metres * 500: 2 mm steps)
        int16  ux[n], uy[n], uz[n], vx[n], vy[n], vz[n]   (metres * 100)
        uint8  on[n], off[n]  ((hour - 12) * 10 on the 12..36 h axis, 26 = 2 AM)
        uint16 bld[n]         (the quad's building: index into the table; inside the 2-byte block)
        uint8  mat[n]         (index into LIT_MATERIALS)

    A quad with a second span (the morning lights of a dorm room) is simply two records."""
    recs = []
    names = [m["name"] for m in LIT_MATERIALS]
    for name, p in lit.prims.items():
        mi = names.index(name)
        pos, uv = p.pos, p.uv
        own = owner.get(name, array.array("H"))
        for b in range(0, p.n, 4):
            on, off = uv[2 * b], uv[2 * b + 1]
            if abs(on - LIT_SKIP_SCHEDULE[0]) < 1e-4 and abs(off - LIT_SKIP_SCHEDULE[1]) < 1e-4:
                continue
            P0 = pos[3 * b:3 * b + 3]
            P1 = pos[3 * b + 3:3 * b + 6]
            P3 = pos[3 * b + 9:3 * b + 12]
            recs.append((P0[0], P0[1], P0[2], P1[0] - P0[0], P1[1] - P0[1], P1[2] - P0[2],
                         P3[0] - P0[0], P3[1] - P0[1], P3[2] - P0[2], on, off, mi, own[b // 4] if b // 4 < len(own) else 0))
    recs.sort(key=lambda r: r[0])
    n = len(recs)
    min_x = math.floor(min(r[0] for r in recs))
    min_z = math.floor(min(r[2] for r in recs))
    q16 = lambda v: max(-32768, min(32767, round(v * 100)))
    qh = lambda h: max(0, min(255, round((h - 12.0) * 10)))
    out = bytearray(b"LIT2") + struct.pack("<Iff", n, min_x, min_z)
    table = "\n".join(refs).encode()
    table += b" " * (-len(table) % 4)
    out += struct.pack("<I", len(table)) + table
    out += array.array("H", [round((r[0] - min_x) * 20) for r in recs]).tobytes()
    out += array.array("H", [round((r[2] - min_z) * 20) for r in recs]).tobytes()
    out += array.array("H", [max(0, round(r[1] * 500)) for r in recs]).tobytes()
    for k in range(3, 9):
        out += array.array("h", [q16(r[k]) for r in recs]).tobytes()
    out += array.array("H", [r[12] for r in recs]).tobytes()
    out += bytes(qh(r[9]) for r in recs) + bytes(qh(r[10]) for r in recs) + bytes(r[11] for r in recs)
    if sys.byteorder != "little":
        raise SystemExit("write_lit_bin: little-endian host expected")
    path.write_bytes(out)
    print(f"  {path.name}: {n:,} lit quads, {len(out) / 1e6:.2f} MB")
    return len(out)


# ------------------------------------------------------------------------------------------------
# Main
# ------------------------------------------------------------------------------------------------

def main():
    write_lights = "--lights" in sys.argv[1:]
    print(f"Fetching OpenStreetMap buildings (cached in {CACHE})...")
    charles = overpass(Q_CHARLES)
    medical = overpass(Q_MEDICAL) if "medical" in BUILD_CAMPUSES else []
    area_els = overpass(Q_CAMPUS)
    streets_raw = overpass(Q_STREETS)
    areas = {f"{e['type']}/{e['id']}": element_rings(e) for e in area_els}

    buildings = select_buildings(charles, medical, areas)
    frames = {c["id"]: Frame(*c["origin"]) for c in CAMPUSES}

    # Heights come from OSM tags and the reference research (HEIGHT_OVERRIDES), not from Mapbox:
    # the app hides Mapbox's own copies of these buildings (basemap.excludeBuildings).
    floors = HEIGHT_OVERRIDES

    png = ATLAS.png()
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    manifest = {"frame": "glTF metres: +x east, +y up, +z south (north is -z), relative to origin [lng, lat]",
                "campuses": []}
    total = 0
    model_footprints = []
    for campus in CAMPUSES:
        cid = campus["id"]
        if cid not in BUILD_CAMPUSES:
            continue
        frame = frames[cid]
        # BU's buildings first, then the context ones: BU's geometry comes out exactly as without them.
        mine = sorted((b for b in buildings if b.campus == cid), key=lambda b: (b.context, b.ref))
        # every OSM footprint near the campus, for party-wall detection
        footprints = []
        for el in (medical if cid == "medical" else charles):
            if "building" not in el.get("tags", {}):
                continue
            for k, (o, inn) in enumerate(element_rings(el)):
                rings = local_rings(frame, o, inn)
                if rings:
                    footprints.append((f"{el['type']}/{el['id']}", rings))
        streets = []
        for w in streets_raw:
            if w["type"] == "way" and w.get("geometry"):
                streets.append((w["tags"].get("name"), [frame.to_local(p["lon"], p["lat"]) for p in w["geometry"]]))
        ctx = Ctx(frame, footprints, streets)
        for el in (medical if cid == "medical" else charles):
            if "building" in el.get("tags", {}):
                ctx.heights[f"{el['type']}/{el['id']}"] = tag_height(el["tags"])[0]
        ctx.lit = Mesh()
        ctx.lit_owner, ctx.lit_refs = {}, []  # per material: the building index of every lit quad
        ctx.floor_plans = {}
        mesh = Mesh()
        entries = []
        bu_verts = bu_lit = None
        context_counts = {}
        for b in mine:
            if b.context and bu_verts is None:
                bu_verts, bu_lit = mesh.vert_count(), ctx.lit.vert_count()
            rng = random.Random(h32(b.ref))
            vols = volumes_for(b, frame, floors)
            if not vols:
                continue
            lit_before = {m: q.n for m, q in ctx.lit.prims.items()}  # lit quads -> building (write_lit_bin)
            for v in vols:
                configure(b, v, abs(signed_area(v.rings[0])))
            kind = LANDMARKS.get(b.ref)
            ctx.massing = []
            ctx.storefront = None
            if kind:
                top = LANDMARK_FN[kind](mesh, b, ctx, rng, vols)
            else:
                top = 0
                for v in vols:
                    if v.roof == "canopy":
                        t = build_canopy(mesh, v)
                        ctx.record(v.rings[0], 0.0, t)
                        top = max(top, t)
                    else:
                        top = max(top, build_volume(mesh, v, ctx, {b.ref} | {f"{p['type']}/{p['id']}" for p in b.parts}, rng))
            for m, q in ctx.lit.prims.items():
                ctx.lit_owner.setdefault(m, array.array("H")).extend([len(ctx.lit_refs)] * ((q.n - lit_before.get(m, 0)) // 4))
            ctx.lit_refs.append(b.ref)
            outer = b.rings_ll[0][0]
            c = ring_centroid(outer)
            # Outer rings of every modelled building (and its parts), for the app to hide the base
            # map's own buildings, labels and trees wherever ours stand (building-footprints.json).
            model_footprints.append({"osm": b.ref, "rings": [[[round(x, 6), round(y, 6)] for x, y in o]
                                                           for o, _ in b.rings_ll]})
            entries.append({"osm": b.ref, "name": b.name, "center": [round(c[0], 6), round(c[1], 6)],
                            "height": round(top, 1), **({"landmark": kind} if kind else {})})
            vols_out = massing_entries(ctx.massing, frame, top)
            if vols_out:
                entries[-1]["volumes"] = vols_out
            if ctx.storefront:
                sf = {"top": round(ctx.storefront["top"], 2)}
                if ctx.storefront["canopy"]:
                    sf["canopy"] = [[round(lng, 7), round(lat, 7)] for lng, lat in (frame.to_lnglat(x, y) for x, y in ctx.storefront["canopy"])]
                entries[-1]["storefront"] = sf
            if kind == "garage":
                entries[-1]["deck"] = 3.5  # roof deck under New Balance Field; "height" includes the parapet
            if b.context:
                entries[-1]["context"] = True
                label = b.area["name"] if b.area else "fill-in"
                context_counts[label] = context_counts.get(label, 0) + 1
            if ctx.clip:
                # The base map's own model of this landmark (Mapbox Standard's Fenway Park), hidden
                # by the app's clip layer so the two never overlap.
                entries[-1]["clip"] = [[round(lng, 7), round(lat, 7)] for lng, lat in (frame.to_lnglat(x, y) for x, y in ctx.clip)]
                ctx.clip = None
            if ctx.floodlights:
                fl = ctx.floodlights
                entries[-1]["floodlights"] = {"on": fl["on"], "off": fl["off"],
                                              "lamps": [[round(lng, 7), round(lat, 7), z] for lng, lat, z in fl["lamps"]],
                                              "field": [[round(lng, 7), round(lat, 7)] for lng, lat in fl["field"]],
                                              "stands": [[round(lng, 7), round(lat, 7)] for lng, lat in fl["stands"]],
                                              "bowl": {"front": [[round(lng, 7), round(lat, 7)] for lng, lat in fl["bowl"]["front"]],
                                                       "back": [[round(lng, 7), round(lat, 7)] for lng, lat in fl["bowl"]["back"]],
                                                       "low": fl["bowl"]["low"], "high": fl["bowl"]["high"]}}
                ctx.floodlights = None
            if ctx.seating:
                # Seat rows: [lng0, lat0, lng1, lat1, height of the tread (m), seats, facing (bearing), section (0 bowl, 1 Monster, 2 roof)]
                entries[-1]["seating"] = {"total": ctx.seating["total"],
                                          "rows": [[round(r[0], 7), round(r[1], 7), round(r[2], 7), round(r[3], 7), round(r[4], 2), r[5], r[6], r[7]]
                                                   for r in ctx.seating["rows"]]}
                ctx.seating = None
            # Pieces Mapbox's vector tiles carry as separate features: building:part ways and a
            # relation's member ways. Listed so the app's city layer leaves them out too.
            extra = [f"{p['type']}/{p['id']}" for p in b.parts]
            extra += [f"way/{m['ref']}" for m in b.el.get("members", []) if m.get("type") == "way"]
            for ref in dict.fromkeys(extra):
                if ref != b.ref:
                    entries.append({"osm": ref, "name": None, "center": [round(c[0], 6), round(c[1], 6)],
                                    "height": round(top, 1), "partOf": b.ref, **({"context": True} if b.context else {})})
        out = MODELS_DIR / f"buildings-{cid}.glb"
        detail_triangles = sum(len(p.idx) // 3 for p in mesh.detail.prims.values())
        # flat normals are rebuilt at load (src/buildings.js), so the glb carries none
        size = write_glb(out, mesh, png, normals=False)
        size += write_detail_bin(MODELS_DIR / f"buildings-{cid}-detail.bin", mesh.detail)
        for old in MODELS_DIR.glob(f"buildings-{cid}-lights-*.glb"):
            old.unlink()
        lp = MODELS_DIR / f"buildings-{cid}-lights.glb"
        lights = None
        if lp.exists():
            lp.unlink()
        if write_lights:
            # Lit windows for dusk and night, for the simulator's src/citylights.js: a compact
            # binary (write_lit_bin) instead of the 3.7 MB glb Flowcast used. It is loaded by a
            # fixed path, so the manifest stays exactly as without --lights (the collision bake
            # fingerprints it). Without --lights the existing file is left alone.
            size += write_lit_bin(LIT_BIN, ctx.lit, ctx.lit_owner, ctx.lit_refs)
        total += size
        manifest["campuses"].append({
            "id": cid, "name": campus["name"], "origin": [campus["origin"][0], campus["origin"][1]],
            "model": f"/models/{out.name}", **({"lights": lights} if lights else {}), "buildings": entries,
        })
        triangles = sum(len(p.idx) // 3 for p in mesh.prims.values())
        detail_prims = sum(1 for q in mesh.detail.prims.values() if q.n)
        print(f"  {out.name}: {triangles:,} main triangles in {len(mesh.prims)} primitives, "
              f"{detail_triangles:,} detail triangles in {detail_prims} primitives (buildings-{cid}-detail.bin)")
        nlit = ctx.lit.vert_count() // 4
        print(f"  {campus['name']}: {sum(1 for e in entries if 'partOf' not in e)} buildings ({len(entries)} OSM ids), {mesh.vert_count():,} vertices, {nlit:,} lit windows, {size / 1e6:.2f} MB")
        if bu_verts is not None:
            print(f"    of which context (scenery): {sum(context_counts.values())} buildings "
                  f"({', '.join(f'{k} {n}' for k, n in context_counts.items())}), "
                  f"{mesh.vert_count() - bu_verts:,} vertices, {(ctx.lit.vert_count() - bu_lit) // 4:,} lit windows")
    MANIFEST.write_text(manifest_json(manifest))
    FOOTPRINTS.write_text(json.dumps(model_footprints, separators=(",", ":")) + "\n")
    print(f"Total {total / 1e6:.2f} MB. Manifest -> {MANIFEST.relative_to(ROOT)}, footprints -> {FOOTPRINTS.relative_to(ROOT)}")


if __name__ == "__main__":
    main()

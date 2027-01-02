#!/usr/bin/env node
// Bake the road, walk and bike network that traffic and people move on.
//
//   node tools/bake_roadnet.mjs          writes public/data/roadnet.json
//
// Node 22, no dependencies, no network, deterministic (same inputs -> byte-identical output).
//
// Inputs
//   public/data/ground.json                      roads (class, width, layer, sidewalk flags), paths,
//                                                plazas; world metres (see tools/fetch_ground.mjs)
//   tools/osm-snapshot/736e6c676573b84d.json.gz  every NAMED highway way in the area with full tags
//                                                and node ids: topology, oneway, lanes, maxspeed,
//                                                cycleway, sidewalk. Names are used here only to
//                                                tell roads apart and to find Commonwealth Ave;
//                                                no name is written to the output.
//   src/transit-data.js                          the Green Line B branch: centre line, chainage,
//                                                crossing gaps, stops (for rail crossings, places)
//   building-models.json + building-footprints.json via src/collision.js (keep out of buildings)
//
// Output: public/data/roadnet.json. The format is documented in src/roadnet.js (RAW FORMAT),
// which unpacks it. Coordinates are world metres (+x east, +z south), rounded to 0.1 m.
//
// Pipeline
//   1. road graph: snapshot ways (exact topology from shared node ids, clipped to the map) plus
//      the unnamed ground roads (service roads, ramps) whose ends are snapped onto the network;
//      very short edges collapsed, same-attribute chains joined, dead-end service stubs and
//      service clusters with a single way in dropped, islands dropped
//   2. edges crossing the B branch reservation at grade: both ends must reach a junction (else the
//      edge is dropped); those junctions are signalized as one group and hold for trains
//   3. walk graph: mapped paths + sidewalks generated along streets that have none mapped +
//      crosswalks at junctions without a mapped one; noded (intersections split, loose ends
//      snapped), pieces over a roadway or the reservation become crossings, plazas filled in,
//      islands linked or dropped, anything through a building dropped
//   4. crossings near a junction push that junction's stop lines back; mid-block crossings split
//      the road (node kind 'xing')
//   5. lanes: directed polylines offset from the centre lines (right-hand traffic), trimmed back
//      from junctions; connectors for every allowed movement; next links; stop lines
//   6. signals: which junctions are signalized, signal groups (a divided-road junction is one
//      group), phases from movement conflicts, timings, green-wave offsets on Comm Ave, ped
//      phases, where the heads stand
//   7. bikeways, bus routes, places

import { decodeStreetRecords } from '../src/street-records.js';
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toWorld } from '../src/frame.js';
import { buildTransitLayout, KENMORE_LNGLAT } from '../src/transit-data.js';
import { buildCollision, BAKED_SEGMENTS_PATH } from '../src/collision.js';
import { createStreetShape, drawnSurface } from '../src/street-shape.js';
import { buildRoadnet } from '../src/roadnet.js';
import { roadPaint } from '../src/road-paint.js';
import { roadMarks } from '../src/road-marks.js';
import * as MARKS from './street-marks.mjs';
import { BIKE_PLAN, BIKE_LANE_W, PARKING_W, unpatched } from './patch_ground.mjs';
import { streetClass } from './true_widths.mjs';
import { createDecks, markDecks } from '../src/streets/decks.js';
import { DEEP } from '../src/streets/cutting.js';
import { STOREY } from '../src/obstacles.js';
import { pastWarren } from '../src/warren-works.js';
import { gasWay } from '../src/gas-station.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public/data/roadnet.json');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

// ---- tunables --------------------------------------------------------------------------------
const MAIN_NAME = 'Commonwealth Avenue';   // the divided avenue with the rail reservation
const SNAP_ROAD = 3.0;          // unnamed road ends snap onto the network within this
const MERGE_EDGE = 4.0;         // edges shorter than this between two junctions collapse
const SIDEWALK_OUT = 1.2;       // generated sidewalk centre beyond the kerb (ground ribbon is 2.4)
const WALK_SNAP = 2.5;          // loose path ends snap onto the walk graph within this
const WALK_MERGE = 0.4;         // walk vertices closer than this merge
const SIGNAL_GROUP_REACH = 50;  // signalized junctions this close along a road form one group
const SIGNAL_RECORD_GAP = 55;   // a junction this far from every recorded signal has none
const XING_ZONE = 12;           // a crossing this far beyond a junction's box belongs to it
const GREEN_WAVE_SPEED = 11;    // m/s, progression along Comm Ave (eastbound)
const MAIN_CYCLE = 100;         // s, every Comm Ave signal (same cycle for the green wave)
const WIDE_CROSSING_W = 5;      // m, the busy crossing's crosswalks
// Lefts from Comm Ave across the reservation exist only where the survey reads them: eastbound Comm
// Ave onto the BU Bridge (survey b5 chunk 1). [lng, lat, radius m] around the junction.
const LEFT_ACROSS_OK = [[-71.1109, 42.3505, 45]];
// Lane use overrides (survey b5 chunk 1): southbound off the BU Bridge, two right-turn lanes and
// one straight lane. at: [lng, lat, radius]; dir: travel direction (x, z) the approach must match.
const MOVE_OVERRIDES = [
  // (three lanes: two right + one straight as restriped; two lanes: one right-only + one straight-only)
  { at: [-71.1109, 42.3508, 45], dir: [0, 1], minLanes: 2, rights: (n) => (n >= 3 ? 2 : 1), straightFrom: (n) => n - 1, noLeft: true },
];
// The busy pedestrian crossing (Comm Ave at the cross street by Marsh Chapel): always signalized,
// with an exclusive pedestrian phase and wide crosswalks.
const BUSY_CROSSING_LNGLAT = [-71.10655, 42.3500]; // St Mary's St (the junction it has always snapped to)
// Comm Ave bike facility by stretch and side: BIKE_PLAN in tools/patch_ground.mjs (shared with the
// ground patch, which widens the carriageways to hold it).
// Reservation crossings closed to vehicles (second pass #64: Cummington Mall is a pedestrian mall):
// chainage +- 25 m. An edge crossing the reservation there is not built.
const CLOSED_RESERVATION_S = [553];
// Junctions signalized beyond the general rule (second pass: Brighton Ave at Packard's Corner),
// by chainage +- 45 m: the Comm Ave junctions there with a street.
const FORCE_SIGNAL_S = [2101];
// Pedestrian-only signals on Comm Ave (second pass: the Amory St platform-end crossing): the side
// street there keeps its stop sign; Comm Ave stops for the walk phase only.
const PED_ONLY_S = [1284];
// cyclist-only signals with a head start: eastbound (south side) at Carlton St and at the BU Bridge
const BIKE_LEAD = [{ s: 926, r: 40, side: 'S' }, { s: 1048, r: 40, side: 'S' }];
const BIKE_LEAD_S = 5;
const MAIN_PARKING = 2.2;       // m of parked cars along the kerb (src/traffic.js parks at kerbGap 1.25: car centre 1.25 m in)
const TRAVEL_MIN_PAINTED = 2.9;  // m, travel lanes beside a painted bike lane (narrower ones jam the traffic sim)
// NOTE: ground.json draws a Comm Ave carriageway lanes * 3.3 + 2 m wide, about 1.5 m short of
// travel lanes + painted lane + parked cars; what is left at the kerb for parking is 0.7-1.3 m.
// Route 57 stops (survey b5 chunk 1, change plan (a)6), offset between the two sides. s = the
// cross street's chainage; far: a far-side stop (Phase 2A, boarding islands) placed at s itself,
// otherwise a kerbside stop NEAR_SIDE m before the cross street. Kenmore is the busway end (its
// position on Comm Ave is an ESTIMATE). The route's start off Comm Ave (Brighton Ave) is not modelled.
const BUS_STOPS = {
  west: [ // westbound, north side (+s): Kenmore, Silber Way, Granby, St Mary's, University Rd, Buick (far), Babcock (far), 1079 Comm Ave (ESTIMATE)
    { kenmore: true }, { s: 184 }, { s: 440 }, { s: 682 }, { s: 936 }, { s: 1460, far: true }, { s: 1920, far: true }, { s: 2090 },
  ],
  east: [ // eastbound, south side (-s): Babcock (far), Pleasant (far), Carlton, St Mary's, Hinsdale, Blandford, Kenmore
    { s: 1890, far: true }, { s: 1640, far: true }, { s: 926 }, { s: 682 }, { s: 372 }, { s: 184 }, { kenmore: true },
  ],
};
const NEAR_SIDE = 15;
// The university shuttle on Comm Ave (second pass #64, READ names and order; sides ESTIMATE):
// westbound on the north kerb at Silber Way, Granby, Marsh Plaza, the student union, Buick St and
// Harry Agganis Way; eastbound on the south kerb at Amory St.
const SHUTTLE_STOPS = {
  west: [{ s: 184 }, { s: 440 }, { s: 682 }, { s: 830 }, { s: 1460, far: true }, { s: 1677 }],
  east: [{ s: 1284 }],
};
// Routes 47 and 85: one Comm Ave stop, University Rd, north kerb (ESTIMATE side)
const CROSSTOWN_STOPS = [{ s: 936 }];
// places for behaviour code (role only, no names)
const PLACES = [
  { kind: 'plaza', lnglat: [-71.10656, 42.35054], r: 25 },       // Marsh Plaza, centre (survey b5 chunk 3)
  { kind: 'plaza', lnglat: [-71.10833, 42.35073], r: 18 },       // the student union's front plaza (chunk 3)
  // the river lawn behind the chapel (ESTIMATE extent -71.1090..-71.1035, 42.3511..42.3525; the
  // modest 300 m by 75 m): a long east-west hotspot. heading 0 = the long axis east-west
  { kind: 'lawn', lnglat: [-71.10625, 42.3518], r: 37, length: 300, alongLngLat: [-71.1035, 42.3518] },
];

const ROAD_CLASSES = new Set([
  'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential',
  'living_street', 'service', 'busway', 'road',
  'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link',
]);
const RANK = {
  motorway: 9, trunk: 8, primary: 7, secondary: 6, tertiary: 5, motorway_link: 4, trunk_link: 4,
  primary_link: 4, secondary_link: 4, tertiary_link: 4, unclassified: 3, residential: 3, road: 3,
  living_street: 2, busway: 2, service: 1,
};
const MPH = 0.44704;
const SPEED = { // m/s when there is no maxspeed
  motorway: 55 * MPH, motorway_link: 35 * MPH, trunk: 40 * MPH, trunk_link: 30 * MPH,
  primary: 25 * MPH, primary_link: 20 * MPH, secondary: 25 * MPH, secondary_link: 20 * MPH,
  tertiary: 25 * MPH, tertiary_link: 20 * MPH, unclassified: 20 * MPH, residential: 20 * MPH,
  road: 20 * MPH, living_street: 10 * MPH, busway: 25 * MPH, service: 10 * MPH,
};
const SIDEWALK_CLASSES = new Set(['primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'road', 'primary_link', 'secondary_link', 'tertiary_link', 'busway']);
const BIKE_OK = new Set(['primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'road', 'service', 'busway']);

// copied from tools/fetch_ground.mjs so the lanes sit on the drawn carriageway
const ROAD_DEFAULT_W = {
  motorway: 11, trunk: 9, primary: 11, secondary: 9.5, tertiary: 8.5, unclassified: 7,
  residential: 7, living_street: 5.5, service: 4, busway: 4, road: 6,
  motorway_link: 5.5, trunk_link: 5.5, primary_link: 5, secondary_link: 5, tertiary_link: 5,
};
const SERVICE_W = { driveway: 3, alley: 3.6, parking_aisle: 5.5, 'drive-through': 3 };
const LANE_W = 3.3;
const CONTRA = BIKE_LANE_W + 0.35; // a bicycle lane against the traffic and the double yellow line beside it
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function parseMetres(v) {
  if (v == null) return null;
  const s = String(v).trim().toLowerCase();
  let m = s.match(/^(\d+(?:\.\d+)?)\s*(m|metres?|meters?)?$/);
  if (m) return parseFloat(m[1]);
  m = s.match(/^(\d+(?:\.\d+)?)\s*(ft|feet|')$/);
  if (m) return parseFloat(m[1]) * 0.3048;
  m = s.match(/^(\d+)'\s*(\d+)"?$/);
  if (m) return parseInt(m[1], 10) * 0.3048 + parseInt(m[2], 10) * 0.0254;
  return null;
}
function roadWidth(tags) {
  const k = tags.highway;
  let def = ROAD_DEFAULT_W[k] ?? 6;
  if (k === 'service' && SERVICE_W[tags.service]) def = SERVICE_W[tags.service];
  const oneway = tags.oneway === 'yes';
  const lanes = parseInt(tags.lanes, 10);
  if (lanes > 0 && k !== 'service') {
    const extra = /^(motorway|trunk)/.test(k) ? 1.5 : /_link$/.test(k) ? 1 : 2;
    return clamp(lanes * LANE_W + extra, 3.5, 30);
  }
  const w = parseMetres(tags.width);
  if (w) {
    const cap = def * 1.4;
    if (w <= cap) return clamp(w, 2.5, 30);
    return oneway ? def : Math.min(w * 0.65, cap);
  }
  if (oneway && !/_link$|^service$|^busway$/.test(k)) def *= 0.75;
  return def;
}
const isTunnel = (t) => (t.tunnel && t.tunnel !== 'no') || t.location === 'underground' || t.indoor === 'yes';
const layerOf = (t) => { const l = parseInt(t.layer, 10); return Number.isFinite(l) ? l : (t.bridge && t.bridge !== 'no' ? 1 : 0); };

// ---- small geometry ---------------------------------------------------------------------------
const r1 = (v) => Math.round(v * 10) / 10;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function polyLen(p) { let L = 0; for (let i = 1; i < p.length; i++) L += dist(p[i - 1], p[i]); return L; }
function cumOf(p) { const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + dist(p[i - 1], p[i])); return c; }
function pointAt(p, s, c = cumOf(p)) {
  const L = c[c.length - 1];
  s = clamp(s, 0, L);
  let i = 1; while (i < p.length - 1 && c[i] < s) i++;
  const t = (s - c[i - 1]) / ((c[i] - c[i - 1]) || 1);
  return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t];
}
function dirAt(p, s, c = cumOf(p)) {
  const L = c[c.length - 1];
  const a = pointAt(p, clamp(s - 1, 0, L), c), b = pointAt(p, clamp(s + 1, 0, L), c);
  const d = dist(a, b) || 1;
  return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
}
/** Part of a polyline between arc lengths s0 and s1 (s0 < s1). */
function subPoly(p, s0, s1, c = cumOf(p)) {
  const out = [pointAt(p, s0, c)];
  for (let i = 1; i < p.length - 1; i++) if (c[i] > s0 + 0.05 && c[i] < s1 - 0.05) out.push(p[i]);
  out.push(pointAt(p, s1, c));
  return out;
}
const right = (d) => [-d[1], d[0]]; // right of the direction of travel (world x east, z south)
/** Offset a polyline to the right by `off` (negative: left), mitred, limited. */
function offsetPoly(p, off) {
  if (!off) return p.map((q) => [q[0], q[1]]);
  const n = p.length, out = [];
  const segN = [];
  for (let i = 0; i + 1 < n; i++) {
    const dx = p[i + 1][0] - p[i][0], dz = p[i + 1][1] - p[i][1], L = Math.hypot(dx, dz) || 1;
    segN.push(right([dx / L, dz / L]));
  }
  for (let i = 0; i < n; i++) {
    const a = segN[Math.max(0, i - 1)], b = segN[Math.min(n - 2, i)];
    let nx = a[0] + b[0], nz = a[1] + b[1];
    const l = Math.hypot(nx, nz);
    if (l < 1e-6) { nx = b[0]; nz = b[1]; } else { nx /= l; nz /= l; }
    const cos = Math.max(0.5, nx * b[0] + nz * b[1]);
    out.push([p[i][0] + (nx * off) / cos, p[i][1] + (nz * off) / cos]);
  }
  return out;
}
function segX(a, b, c, d) {
  const rx = b[0] - a[0], rz = b[1] - a[1], sx = d[0] - c[0], sz = d[1] - c[1];
  const den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / den;
  const u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null;
}
function projSeg(p, a, b) {
  const ex = b[0] - a[0], ez = b[1] - a[1], L2 = ex * ex + ez * ez;
  const t = L2 ? clamp(((p[0] - a[0]) * ex + (p[1] - a[1]) * ez) / L2, 0, 1) : 0;
  const x = a[0] + ex * t, z = a[1] + ez * t;
  return { t, x, z, d: Math.hypot(x - p[0], z - p[1]) };
}
/** Nearest point on a polyline: { d, x, z, i (segment), t, s (arc length) } */
function nearestOnPoly(p, q, c = null) {
  let best = { d: Infinity, x: 0, z: 0, i: 0, t: 0, s: 0 };
  let acc = 0;
  for (let i = 0; i + 1 < p.length; i++) {
    const r = projSeg(q, p[i], p[i + 1]);
    const L = dist(p[i], p[i + 1]);
    if (r.d < best.d) best = { d: r.d, x: r.x, z: r.z, i, t: r.t, s: acc + r.t * L };
    acc += L;
  }
  return best;
}
const angOf = (d) => Math.atan2(d[1], d[0]);
/** Signed turn from direction a to direction b, radians, positive = left (counter-clockwise on a map). */
function turnAngle(a, b) {
  const cross = -a[0] * b[1] + a[1] * b[0]; // map y = -z
  const dot = a[0] * b[0] + a[1] * b[1];
  return Math.atan2(cross, dot);
}
const yawOf = (d) => Math.atan2(-d[0], -d[1]); // collision.js / player.js yaw: forward = (-sin, -cos)

class Grid {
  constructor(cell = 25) { this.cell = cell; this.m = new Map(); }
  key(i, j) { return i * 100003 + j; }
  add(id, x0, z0, x1, z1) {
    const c = this.cell;
    for (let i = Math.floor(Math.min(x0, x1) / c); i <= Math.floor(Math.max(x0, x1) / c); i++)
      for (let j = Math.floor(Math.min(z0, z1) / c); j <= Math.floor(Math.max(z0, z1) / c); j++) {
        const k = this.key(i, j); let a = this.m.get(k); if (!a) this.m.set(k, (a = [])); a.push(id);
      }
  }
  query(x0, z0, x1, z1) {
    const c = this.cell, out = new Set();
    for (let i = Math.floor(Math.min(x0, x1) / c); i <= Math.floor(Math.max(x0, x1) / c); i++)
      for (let j = Math.floor(Math.min(z0, z1) / c); j <= Math.floor(Math.max(z0, z1) / c); j++) {
        const a = this.m.get(this.key(i, j)); if (a) for (const id of a) out.add(id);
      }
    return [...out].sort((a, b) => a - b);
  }
}
function maxKink(pts) {
  let worst = 0;
  for (let i = 1; i + 1 < pts.length; i++) {
    const a = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]), b = Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]);
    let d = Math.abs(b - a); if (d > Math.PI) d = 2 * Math.PI - d;
    worst = Math.max(worst, d);
  }
  return worst;
}
function bezier(p0, d0, p3, d3) {
  let best = null;
  for (const mode of [0, 1, 2]) {
    const pts = bezierTry(p0, d0, p3, d3, mode);
    const k = maxKink(pts);
    if (!best || k < best.k) best = { pts, k };
    if (k < 0.9) break;
  }
  return best.pts;
}
function bezierTry(p0, d0, p3, d3, mode) {
  const L = dist(p0, p3);
  let k0 = L / (mode === 2 ? 5 : 3), k3 = k0;
  // where the two tangent rays meet: a circular-ish turn
  const den = d0[0] * d3[1] - d0[1] * d3[0];
  if (Math.abs(den) > 0.2) {
    const t = ((p3[0] - p0[0]) * d3[1] - (p3[1] - p0[1]) * d3[0]) / den;
    const u = ((p3[0] - p0[0]) * d0[1] - (p3[1] - p0[1]) * d0[0]) / den;
    if (mode === 0 && t > 0 && u > 0) { k0 = t * 0.55; k3 = u * 0.55; }
  }
  const p1 = [p0[0] + d0[0] * k0, p0[1] + d0[1] * k0], p2 = [p3[0] - d3[0] * k3, p3[1] - d3[1] * k3];
  const n = clamp(Math.ceil(L / 2), 3, 20);
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = 1 - t;
    out.push([s * s * s * p0[0] + 3 * s * s * t * p1[0] + 3 * s * t * t * p2[0] + t * t * t * p3[0],
      s * s * s * p0[1] + 3 * s * s * t * p1[1] + 3 * s * t * t * p2[1] + t * t * t * p3[1]]);
  }
  return out;
}
function uturn(p0, d0, p3) {
  const w = dist(p0, p3); let r = Math.max(w, 5);
  // a house close behind the end of the street: a tighter turn
  for (const m = [(p0[0] + p3[0]) / 2, (p0[1] + p3[1]) / 2]; r > 2.5 && [0, 0.4, 0.8].some((k) => inBuilding(m[0] + d0[0] * (r * 0.75 + k), m[1] + d0[1] * (r * 0.75 + k)));) r -= 0.25;
  return bezier(p0, d0, p3, [-d0[0], -d0[1]]).length && (() => {
    const p1 = [p0[0] + d0[0] * r, p0[1] + d0[1] * r], p2 = [p3[0] + d0[0] * r, p3[1] + d0[1] * r];
    const out = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10, s = 1 - t;
      out.push([s * s * s * p0[0] + 3 * s * s * t * p1[0] + 3 * s * t * t * p2[0] + t * t * t * p3[0],
        s * s * s * p0[1] + 3 * s * s * t * p1[1] + 3 * s * t * t * p2[1] + t * t * t * p3[1]]);
    }
    return out;
  })();
}

// ---- inputs -------------------------------------------------------------------------------------
const t0 = Date.now();
const ground = readJson('public/data/ground.json');
const B = ground.bounds;
const snapshot = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'tools/osm-snapshot/736e6c676573b84d.json.gz'))));
const T = buildTransitLayout(ground);
const collision = buildCollision({ models: readJson('public/data/building-models.json'), footprints: readJson('public/data/building-footprints.json') });
collision.setBounds(B); // else everything beyond the last building counts as a wall
// the drawn streets: true kerb lines, rounded corners, islands (no network yet: no ramps, no cuts)
const shape = createStreetShape(ground, drawnSurface({ ground, layout: T, read: (f) => readJson(`public/data/${f}`), segments: fs.readFileSync(path.join(ROOT, 'public', BAKED_SEGMENTS_PATH)) }));
const inBuilding = (x, z) => { const s = collision.solidAt(x, z, 0.2, 2); return !!s && s.kind !== 'river'; };
/** metres of the polyline inside buildings (sampled every 1 m) */
function insideLen(p) {
  let n = 0;
  const c = cumOf(p), L = c[c.length - 1];
  for (let s = 0.5; s < L; s += 1) { const q = pointAt(p, s, c); if (inBuilding(q[0], q[1])) n++; }
  return n;
}
/** a service road whose centre or either lane runs into a building */
const throughBuilding = (p) => insideLen(p) > 1 || insideLen(offsetPoly(p, 1.5)) > 1 || insideLen(offsetPoly(p, -1.5)) > 1;
const onEdgeOfMap = (q) => q[0] <= B.minX + 0.3 || q[0] >= B.maxX - 0.3 || q[1] <= B.minZ + 0.3 || q[1] >= B.maxZ - 0.3;
const busyXY = toWorld(...BUSY_CROSSING_LNGLAT);

// =================================================================================================
// 1. road graph
// =================================================================================================
const ways = [];
function clipKeyed(P, keys) {
  const pieces = []; let cur = null;
  for (let i = 0; i + 1 < P.length; i++) {
    const [x0, z0] = P[i], [x1, z1] = P[i + 1];
    const dx = x1 - x0, dz = z1 - z0;
    let a = 0, b = 1, ok = true;
    for (const [p, q] of [[-dx, x0 - B.minX], [dx, B.maxX - x0], [-dz, z0 - B.minZ], [dz, B.maxZ - z0]]) {
      if (p === 0) { if (q < 0) { ok = false; break; } continue; }
      const t = q / p;
      if (p < 0) { if (t > b) { ok = false; break; } if (t > a) a = t; } else { if (t < a) { ok = false; break; } if (t < b) b = t; }
    }
    if (!ok) { cur = null; continue; }
    if (a > 0) {
      const q = [x0 + a * dx, z0 + a * dz];
      cur = { pts: [q], keys: [`e${r1(q[0])},${r1(q[1])}`] }; pieces.push(cur);
    } else if (!cur) { cur = { pts: [P[i]], keys: [keys[i]] }; pieces.push(cur); }
    if (b < 1) {
      const q = [x0 + b * dx, z0 + b * dz];
      cur.pts.push(q); cur.keys.push(`e${r1(q[0])},${r1(q[1])}`); cur = null;
    } else { cur.pts.push(P[i + 1]); cur.keys.push(keys[i + 1]); }
  }
  return pieces.filter((p) => p.pts.length >= 2 && polyLen(p.pts) > 0.5);
}
const snapSegGrid = new Grid(30);
const snapSegs = [];
// tunnel portals of major roads become map-edge ends: traffic leaves into / comes out of the tunnel
const portals = new Set();
for (const el of snapshot) {
  if (el.type !== 'way' || !el.geometry) continue;
  let t = el.tags ?? {};
  if (streetClass(el) !== t.highway) { const { service, ...rest } = t; t = { ...rest, highway: streetClass(el) }; } // a street that the map calls an alley
  if (ROAD_CLASSES.has(t.highway) && isTunnel(t) && (RANK[t.highway] ?? 0) >= 4) { portals.add(`n${el.nodes[0]}`); portals.add(`n${el.nodes[el.nodes.length - 1]}`); }
  if (!ROAD_CLASSES.has(t.highway) || isTunnel(t) || t.area === 'yes') continue;
  const P = el.geometry.map((g) => toWorld(g.lon, g.lat));
  for (let i = 0; i + 1 < P.length; i++) {
    const id = snapSegs.length; snapSegs.push([P[i], P[i + 1]]);
    snapSegGrid.add(id, Math.min(P[i][0], P[i + 1][0]) - 1, Math.min(P[i][1], P[i + 1][1]) - 1, Math.max(P[i][0], P[i + 1][0]) + 1, Math.max(P[i][1], P[i + 1][1]) + 1);
  }
  for (const pc of clipKeyed(P, el.nodes.map((n) => `n${n}`))) {
    if ((t.highway === 'service' || t.covered === 'yes') && throughBuilding(pc.pts)) continue; // through a building
    ways.push({ ...pc, tags: t, cls: t.highway, name: t.name ?? null, layer: t.highway === 'service' ? Math.max(0, layerOf(t)) : layerOf(t), w: roadWidth(t), osm: true }); // (an alley the map puts a layer down lies on the ground here)
  }
}
// unnamed ground roads: those not lying on a snapshot way
let groundUnnamed = 0;
ground.roads.forEach((r, ri) => {
  // (a street that tools/patch_ground.mjs widened or moved is matched by its original centre line)
  const src = r.pts1 ?? r.pts0 ?? r.gasPts ?? r.pts;
  const p = []; for (let i = 0; i < src.length; i += 2) p.push([src[i], src[i + 1]]);
  // on a snapshot way (sampled every 2 m, at least 80% within 1.5 m): it is that named street
  let on = 0, n = 0;
  { const c = cumOf(p), L = c[c.length - 1];
    for (let s0 = 0; s0 <= L; s0 += Math.min(2, Math.max(L / 2, 0.1))) {
      const q = pointAt(p, s0, c); n++;
      let best = Infinity;
      for (const id of snapSegGrid.query(q[0] - 2, q[1] - 2, q[0] + 2, q[1] + 2)) best = Math.min(best, projSeg(q, snapSegs[id][0], snapSegs[id][1]).d);
      if (best <= 1.5) on++;
    } }
  if (n && on / n >= 0.8) return;
  if (r.gas || (r.k === 'service' && gasWay(p))) return; // the yard of the service station: cars stand there
  if (r.k === 'service' && throughBuilding(p)) return; // through a building (garage ramps, covered drives)
  groundUnnamed++;
  ways.push({ pts: p, keys: p.map((q, i) => (onEdgeOfMap(q) && (i === 0 || i === p.length - 1) ? `e${r1(q[0])},${r1(q[1])}` : `g${ri}_${i}`)), tags: {}, cls: r.k, name: null, layer: r.l ?? 0, w: r.w, ns: r.ns ?? 0, osm: false });
});
// snap the ends of unnamed roads onto the network
{
  const wg = new Grid(40);
  ways.forEach((w, i) => { for (const q of w.pts) wg.add(i, q[0], q[1], q[0], q[1]); });
  let jn = 0;
  ways.forEach((w, wi) => {
    if (w.osm) return;
    for (const end of [0, w.pts.length - 1]) {
      if (w.keys[end][0] === 'e') continue;
      const q = w.pts[end];
      let best = null;
      for (const oi of wg.query(q[0] - SNAP_ROAD - 40, q[1] - SNAP_ROAD - 40, q[0] + SNAP_ROAD + 40, q[1] + SNAP_ROAD + 40)) {
        if (oi === wi) continue;
        const o = ways[oi];
        for (let i = 0; i + 1 < o.pts.length; i++) {
          const r = projSeg(q, o.pts[i], o.pts[i + 1]);
          if (r.d < SNAP_ROAD && (!best || r.d < best.d - 1e-9)) best = { ...r, oi, i };
        }
      }
      if (!best) continue;
      const o = ways[best.oi];
      let key;
      const pa = o.pts[best.i], pb = o.pts[best.i + 1];
      if (dist(pa, [best.x, best.z]) < 1) { key = o.keys[best.i]; w.pts[end] = [pa[0], pa[1]]; }
      else if (dist(pb, [best.x, best.z]) < 1) { key = o.keys[best.i + 1]; w.pts[end] = [pb[0], pb[1]]; }
      else {
        key = `j${jn++}`;
        o.pts.splice(best.i + 1, 0, [best.x, best.z]); o.keys.splice(best.i + 1, 0, key);
        w.pts[end] = [best.x, best.z];
      }
      w.keys[end] = key;
    }
  });
}

// nodes and edges
const nodes = []; // { id, x, z, edge (map edge), kind }
const edges = []; // { id, a, b, pts, attrs }
{
  const count = new Map();
  for (const w of ways) { const seen = new Set(); for (const k of w.keys) { if (seen.has(k)) count.set(k, (count.get(k) ?? 0) + 2); else count.set(k, (count.get(k) ?? 0) + 1); seen.add(k); } }
  const nodeOf = new Map();
  const getNode = (k, q) => {
    let n = nodeOf.get(k);
    if (n == null) { n = nodes.length; nodes.push({ id: n, x: q[0], z: q[1], edge: k[0] === 'e' || portals.has(k) }); nodeOf.set(k, n); }
    return n;
  };
  for (const w of ways) {
    const attrs = edgeAttrs(w);
    let start = 0;
    for (let i = 1; i < w.pts.length; i++) {
      const k = w.keys[i];
      if (i === w.pts.length - 1 || count.get(k) > 1) {
        const pts = w.pts.slice(start, i + 1);
        if (polyLen(pts) > 0.2) {
          const a = getNode(w.keys[start], w.pts[start]), b = getNode(k, w.pts[i]);
          if (a === b) { // a closed loop: split it in the middle
            const L = polyLen(pts), c = cumOf(pts), m = pointAt(pts, L / 2, c);
            const mid = getNode(`m${edges.length}_${start}`, m);
            edges.push({ a, b: mid, pts: subPoly(pts, 0, L / 2, c), attrs });
            edges.push({ a: mid, b, pts: subPoly(pts, L / 2, L, c), attrs });
          } else edges.push({ a, b, pts, attrs });
        }
        start = i;
      }
    }
  }
}

function edgeAttrs(w) {
  const t = w.tags, cls = w.cls, green = t['cycleway:both'] === 'track' && t['cycleway:both:buffer'] === 'no';
  const yes = (v) => v === 'yes' || v === '1' || v === 'true';
  let oneway = yes(t.oneway) || t.junction === 'roundabout' || t.junction === 'circular' || cls === 'motorway' || (!w.osm && /_link$/.test(cls));
  if (w.osm && /^motorway_link$/.test(cls) && t.oneway !== 'no') oneway = true;
  const rev = t.oneway === '-1';
  if (rev) oneway = true;
  const n = parseInt(t.lanes, 10);
  let F, Bk;
  if (oneway) { F = n > 0 ? n : ({ motorway: 3, trunk: 2, primary: 2 }[cls] ?? 1); Bk = 0; }
  else {
    const lf = parseInt(t['lanes:forward'], 10), lb = parseInt(t['lanes:backward'], 10);
    if (lf > 0 && lb > 0) { F = lf; Bk = lb; }
    else if (n > 1) { F = Bk = Math.max(1, Math.floor(n / 2)); }
    else F = Bk = (cls === 'primary' || cls === 'secondary' || cls === 'trunk') && w.w >= 13 ? 2 : 1;
  }
  F = clamp(F, 0, 5); Bk = clamp(Bk, 0, 5);
  const ms = String(t.maxspeed ?? '').match(/^(\d+)\s*(mph)?/);
  const speed = ms ? (ms[2] || true ? parseInt(ms[1], 10) * MPH : 0) : SPEED[cls] ?? 8;
  // sidewalks: 'y' generate, 'n' none, 's' a separate mapped way
  const sw = (side) => {
    const v = t[`sidewalk:${side}`] ?? t['sidewalk:both'] ?? (t.sidewalk === 'both' || t.sidewalk === 'yes' ? 'yes' : t.sidewalk === side ? 'yes' : t.sidewalk === 'left' || t.sidewalk === 'right' ? 'no' : t.sidewalk);
    if (v === 'separate') return 's';
    if (v === 'no' || v === 'none') return 'n';
    if (v === 'yes') return 'y';
    if (!w.osm) { if (w.ns === 1 || (w.ns === 2 && side === 'left') || (w.ns === 3 && side === 'right')) return 'n'; }
    return SIDEWALK_CLASSES.has(cls) ? 'y' : 'n';
  };
  // parked cars along the kerb: true or false where the map says so, null where it does not
  const park = (side) => { const v = t[`parking:${side}`] ?? t['parking:both']; return v == null ? null : v === 'lane' || v === 'street_side' || v === 'yes'; };
  const cyc = (side) => {
    // (a track with no buffer and no line of its own on the map: a painted lane at the kerb, as on the river bridge)
    if (green) return 'lane';
    const v = t[`cycleway:${side}`] ?? t['cycleway:both'] ?? t.cycleway;
    if (v === 'lane' && side === 'left' && t['cycleway:left:oneway'] === '-1') return 'contra'; // against the cars of a one-way street
    return v === 'lane' ? 'lane' : v === 'track' || v === 'separate' ? 'sep' : null;
  };
  const cycTag = (side) => t[`cycleway:${side}`] ?? t['cycleway:both'] ?? t.cycleway;
  // free of cars between the riders and the traffic; a track at the level of the road always has it
  const buf = (side) => (t[`cycleway:${side}:buffer`] ?? t['cycleway:both:buffer'] ?? t['cycleway:buffer']) === 'yes' || cycTag(side) === 'track';
  // turn:lanes, per lane from the RIGHT (OSM lists them left to right): a Set of 's' 'l' 'r', empty
  // for a lane without a restriction. turnB: the lanes arriving at the edge's b end, turnA: at a.
  const turns = (v) => (v ? String(v).split('|').map((x) => {
    const set = new Set();
    for (const q of x.split(';')) {
      if (q === 'through' || q.startsWith('merge') || q.startsWith('slight')) set.add('s');
      if (!q.startsWith('merge') && (q.includes('left') || q === 'reverse')) set.add('l');
      if (!q.startsWith('merge') && q.includes('right')) set.add('r');
    }
    return set;
  }).reverse() : null);
  const a = {
    cls, rank: RANK[cls] ?? 1, name: w.name, main: w.name === MAIN_NAME && cls !== 'service', layer: w.layer, w: w.w,
    F, B: Bk, odd: !oneway && n > 2 && n % 2 && F + Bk === n - 1 ? n : 0, speed, green, swL: sw('left'), swR: sw('right'), pkL: park('left'), pkR: park('right'), cycL: cyc('left'), cycR: cyc('right'), osm: w.osm,
    bufL: buf('left'), bufR: buf('right'),
    service: t.service ?? null, bus: t.highway === 'busway',
    turnB: turns(oneway ? t['turn:lanes'] ?? t['turn:lanes:forward'] : t['turn:lanes:forward']),
    turnA: oneway ? null : turns(t['turn:lanes:backward']),
  };
  if (rev) reverseAttrs(a);
  a.rev = rev;
  return a;
}
function reverseAttrs(a) {
  [a.F, a.B] = [a.B, a.F]; [a.swL, a.swR] = [a.swR, a.swL]; [a.cycL, a.cycR] = [a.cycR, a.cycL];
  [a.turnA, a.turnB] = [a.turnB, a.turnA]; [a.pkL, a.pkR] = [a.pkR, a.pkL]; [a.bufL, a.bufR] = [a.bufR, a.bufL];
}
// apply oneway=-1: the way runs against traffic, so flip the geometry and keep F as the direction
for (const e of edges) {
  if (e.attrs.rev) { e.attrs = { ...e.attrs }; reverseAttrs(e.attrs); e.attrs.rev = false; e.pts = e.pts.slice().reverse(); [e.a, e.b] = [e.b, e.a]; }
}

function rebuildIncidence() {
  for (const n of nodes) n.edges = [];
  edges.forEach((e, i) => { e.id = i; nodes[e.a].edges.push(i); if (e.b !== e.a) nodes[e.b].edges.push(i); });
}
function compact() {
  // drop dead edges (and loops from a node back to itself), renumber
  const keep = edges.filter((e) => !e.dead && !(e.a === e.b && nodes[e.a] && edges.length && e.pts.length && polyLen(e.pts) < 400 && e.attrs.cls === 'service'));
  edges.length = 0; edges.push(...keep);
  rebuildIncidence();
}
const flipEdge = (e) => { e.pts = e.pts.slice().reverse(); [e.a, e.b] = [e.b, e.a]; e.attrs = { ...e.attrs }; reverseAttrs(e.attrs); };
rebuildIncidence();

// three lanes and no word on whose the third is (the river bridge): each direction has as many as reach it from the
// next piece of the same street, where that adds up
{
  const next = (e, n) => nodes[n].edges.map((i) => edges[i]).filter((o) => o !== e && o.attrs.name === e.attrs.name && o.attrs.cls === e.attrs.cls);
  const feed = (e, n) => next(e, n).reduce((v, o) => v + (o.b === n ? o.attrs.F : o.attrs.B), 0);
  const asked = new Set(edges.filter((e) => e.attrs.odd));
  for (const e of asked) { // the whole run of pieces that share the question, from its a end: [edge, runs with e]
    const run = [[e, true]];
    for (const end of [1, 0]) for (let k = 0; k < 40; k++) {
      const [o, along] = end ? run[run.length - 1] : run[0], n = (along ? 1 : 0) === end ? o.b : o.a, list = next(o, n);
      if (list.length !== 1 || !asked.has(list[0]) || run.some(([x]) => x === list[0])) break;
      const step = [list[0], (list[0].a === n) === (end === 1)]; if (end) run.push(step); else run.unshift(step);
    }
    const [h, ha] = run[0], [t, ta] = run[run.length - 1], F = feed(h, ha ? h.a : h.b), Bk = feed(t, ta ? t.b : t.a);
    for (const [o, along] of run) { asked.delete(o); if (F > 0 && Bk > 0 && F + Bk === e.attrs.odd) o.attrs = { ...o.attrs, F: along ? F : Bk, B: along ? Bk : F }; }
    console.log(`lanes: ${e.attrs.name} at ${e.pts[0].map(Math.round)}: ${e.attrs.odd} lanes, ${F} and ${Bk} reach it (${run.length} pieces)`);
  }
}

/**
 * Merge groups of nodes into one: `pairs` are [nodeA, nodeB] to unite. The merged node sits at the
 * mean position; edges between merged nodes disappear, the others are re-attached.
 */
function mergeNodes(pairs) {
  const parent = nodes.map((n) => n.id);
  const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  for (const [a, b] of pairs) { const ra = find(a), rb = find(b); if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb); }
  const groups = new Map();
  nodes.forEach((n) => { const r = find(n.id); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(n); });
  for (const [r, list] of groups) {
    if (list.length < 2) continue;
    const edgeNode = list.find((n) => n.edge);
    const x = edgeNode ? edgeNode.x : list.reduce((s, n) => s + n.x, 0) / list.length, z = edgeNode ? edgeNode.z : list.reduce((s, n) => s + n.z, 0) / list.length;
    nodes[r].x = x; nodes[r].z = z; nodes[r].edge = list.some((n) => n.edge);
    if (list.some((n) => n.forceSignal)) nodes[r].forceSignal = true;
  }
  for (const e of edges) {
    if (e.dead) continue;
    const a = find(e.a), b = find(e.b);
    if (a === b && (e.a !== e.b) && polyLen(e.pts) < 30) { e.dead = true; continue; }
    if (a !== e.a || b !== e.b) {
      // move the ends; drop the old points the moved end has passed (no hooks)
      let p = e.pts.slice();
      // the new end pulls only the last metres of the road over to it: a road whose next bend is far
      // away would otherwise leave its drawn carriageway for all that length (Mountfort at Carlton St)
      // far folded links: the old end stays as a bend, the road goes on to the new end from there
      const pull = (q, old, next) => {
        const m = dist(q, old); if (m < 0.5) return null;
        const u = [(old[0] - q[0]) / m, (old[1] - q[1]) / m], l = dist(old, next) || 1;
        if (m > 4 && (u[0] * (next[0] - old[0]) + u[1] * (next[1] - old[1])) / l > 0.5) return old;
        const k = Math.max(8, 1.2 * m); return l > k + 1 ? [old[0] + ((next[0] - old[0]) * k) / l, old[1] + ((next[1] - old[1]) * k) / l] : null;
      };
      const n0 = p.length, sp = n0 === 2 && a !== e.a && b !== e.b ? pointAt(p, polyLen(p) / 2) : null; // (both ends move: each has its half)
      const qa = a !== e.a ? pull([nodes[a].x, nodes[a].z], p[0], sp ?? p[1]) : null, qb = b !== e.b ? pull([nodes[b].x, nodes[b].z], p[n0 - 1], sp ?? p[n0 - 2]) : null;
      if (qb) p.splice(n0 - 1, 0, qb);
      if (qa) p.splice(1, 0, qa);
      if (a !== e.a) {
        const na = [nodes[a].x, nodes[a].z], moved = dist(na, p[0]) + 1;
        p[0] = na;
        // drop only points that now lie behind the new end (a hook), not the road's own bends
        while (p.length > 2 && dist(p[1], na) < moved && (p[1][0] - na[0]) * (p[2][0] - p[1][0]) + (p[1][1] - na[1]) * (p[2][1] - p[1][1]) < 0) p.splice(1, 1);
      }
      if (b !== e.b) {
        const nb = [nodes[b].x, nodes[b].z], moved = dist(nb, p[p.length - 1]) + 1;
        p[p.length - 1] = nb;
        while (p.length > 2 && dist(p[p.length - 2], nb) < moved && (nb[0] - p[p.length - 2][0]) * (p[p.length - 2][0] - p[p.length - 3][0]) + (nb[1] - p[p.length - 2][1]) * (p[p.length - 2][1] - p[p.length - 3][1]) < 0) p.splice(p.length - 2, 1);
      }
      e.pts = p; e.a = a; e.b = b;
      delete e._rail;
    }
    if (e.a === e.b && polyLen(e.pts) < 30) e.dead = true;
  }
  compact();
  return find;
}
// collapse very short edges between junctions, and dead ends lying on another node (a topology gap:
// two ways that end at the same spot without sharing a node)
{
  const pairs = [];
  const ng = new Grid(5);
  nodes.forEach((n) => ng.add(n.id, n.x, n.z, n.x, n.z));
  for (const n of nodes) {
    if (n.edge || n.edges.length !== 1) continue;
    for (const o of ng.query(n.x - 1, n.z - 1, n.x + 1, n.z + 1)) if (o !== n.id && nodes[o].edges.length && Math.hypot(nodes[o].x - n.x, nodes[o].z - n.z) < 1) pairs.push([n.id, o]);
  }
  for (const e of edges) {
    if (polyLen(e.pts) >= MERGE_EDGE || nodes[e.a].edge || nodes[e.b].edge) continue;
    if (nodes[e.a].edges.length < 3 && nodes[e.b].edges.length < 3) continue;
    pairs.push([e.a, e.b]);
  }
  mergeNodes(pairs);
}

// duplicate ways: two edges between the same nodes along the same line (OSM draws some streets
// twice, or a ground road duplicates a named one): keep one
function dropDuplicates() {
  const byPair = new Map();
  let n = 0;
  for (const e of edges) {
    if (e.dead || e.a === e.b) continue;
    const k = e.a < e.b ? `${e.a},${e.b}` : `${e.b},${e.a}`;
    const list = byPair.get(k) ?? []; byPair.set(k, list);
    const L = polyLen(e.pts), c = cumOf(e.pts);
    const dup = list.find((o) => {
      const Lo = polyLen(o.pts); if (Math.abs(Lo - L) > Math.max(3, L * 0.15)) return false;
      for (let f = 0.25; f < 0.8; f += 0.25) if (nearestOnPoly(o.pts, pointAt(e.pts, L * f, c)).d > 2.5) return false;
      return true;
    });
    if (dup) {
      // keep the named one, else the wider one
      const keepE = (e.attrs.osm && !dup.attrs.osm) || (e.attrs.osm === dup.attrs.osm && e.attrs.rank > dup.attrs.rank);
      if (keepE) { dup.dead = true; list.splice(list.indexOf(dup), 1, e); } else e.dead = true;
      n++;
    } else list.push(e);
  }
  if (n) { compact(); console.log(`edges: ${n} duplicates dropped`); }
}
dropDuplicates();

/**
 * One street mapped twice with separate nodes (two OSM ways on the same line): drop the copy that
 * lies along another edge for most of its length, and tie its ends onto the edge it duplicates.
 */
function dropOverlaps() {
  let dropped = 0;
  for (let guard = 0; guard < 60; guard++) {
    rebuildIncidence();
    const g = new Grid(30), segs = [];
    for (const e of edges) for (let i = 0; i + 1 < e.pts.length; i++) { const a = e.pts[i], b = e.pts[i + 1]; const id = segs.length; segs.push({ e, a, b }); g.add(id, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])); }
    const order = [...edges].sort((p, q) => polyLen(p.pts) - polyLen(q.pts) || p.id - q.id);
    let hit = null;
    for (const e of order) {
      const L = polyLen(e.pts), c = cumOf(e.pts);
      if (L < 8) continue;
      const cover = new Map();
      let n = 0;
      for (let s0 = 1; s0 < L - 1; s0 += 3) {
        n++;
        const q = pointAt(e.pts, s0, c), d = dirAt(e.pts, s0, c);
        const seen = new Set();
        for (const id of g.query(q[0] - 3, q[1] - 3, q[0] + 3, q[1] + 3)) {
          const sg = segs[id], o = sg.e;
          if (o === e || seen.has(o) || o.attrs.layer !== e.attrs.layer || o.a === e.a || o.a === e.b || o.b === e.a || o.b === e.b) continue;
          const r = projSeg(q, sg.a, sg.b);
          const sl = dist(sg.a, sg.b) || 1;
          if (r.d < 2 && Math.abs(((sg.b[0] - sg.a[0]) * d[0] + (sg.b[1] - sg.a[1]) * d[1]) / sl) > 0.9) { seen.add(o); cover.set(o, (cover.get(o) ?? 0) + 1); }
        }
      }
      for (const [o, k] of cover) if (n >= 3 && k / n > 0.7 && (o.attrs.rank >= e.attrs.rank)) { hit = { e, o }; break; }
      if (hit) break;
    }
    if (!hit) break;
    const { e, o } = hit;
    e.dead = true; dropped++;
    if (process.env.RN_DEBUG) console.log('overlap', e.attrs.cls, e.attrs.name, e.attrs.osm, polyLen(e.pts).toFixed(0), '|', o.attrs.cls, o.attrs.name, o.attrs.osm, e.pts[0].map(Math.round).join(','));
    // tie the copy's ends onto the kept edge
    const pairs = [];
    for (const ni of [e.a, e.b]) {
      const nd = nodes[ni];
      if (nd.edges.length <= 1 || nd.edge) continue;
      const r = nearestOnPoly(o.pts, [nd.x, nd.z]);
      const Lo = polyLen(o.pts);
      if (r.s < 6) pairs.push([ni, o.a]);
      else if (r.s > Lo - 6) pairs.push([ni, o.b]);
      else { const [m] = splitEdge(o, [r.s]); if (m != null) { nodes[m].kind = undefined; pairs.push([ni, m]); } }
    }
    compact();
    if (pairs.length) mergeNodes(pairs);
  }
  rebuildIncidence();
  if (dropped) console.log(`edges: ${dropped} copies of another edge dropped`);
  // a service road or a ramp drawn on top of another road for 5 m or more without a node there
  // (e.g. a ramp laid over the parkway it never joins): dropped
  const g = new Grid(30), segs = [];
  for (const e of edges) for (let i = 0; i + 1 < e.pts.length; i++) { const a = e.pts[i], b = e.pts[i + 1]; const id = segs.length; segs.push({ e, a, b }); g.add(id, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])); }
  let over = 0;
  for (const e of edges) {
    if (!(e.attrs.cls === 'service' || /_link$/.test(e.attrs.cls)) || e.attrs.main) continue;
    const L = polyLen(e.pts), c = cumOf(e.pts);
    let run = 0, worst = 0;
    for (let s0 = 0; s0 <= L; s0 += 1) {
      const q = pointAt(e.pts, s0, c);
      let on = false;
      for (const id of g.query(q[0] - 8, q[1] - 8, q[0] + 8, q[1] + 8)) {
        const sg = segs[id], o = sg.e;
        if (o === e || o.dead || o.attrs.layer !== e.attrs.layer || o.attrs.rank < e.attrs.rank) continue;
        const shared = [o.a, o.b].filter((x) => x === e.a || x === e.b);
        if (shared.some((x) => Math.hypot(nodes[x].x - q[0], nodes[x].z - q[1]) < 10)) continue; // merging at their node
        const sl = dist(sg.a, sg.b) || 1, d = dirAt(e.pts, s0, c);
        if (Math.abs(((sg.b[0] - sg.a[0]) * d[0] + (sg.b[1] - sg.a[1]) * d[1]) / sl) < 0.9) continue; // crossing, not lying along
        if (projSeg(q, sg.a, sg.b).d < Math.max(2, o.attrs.w / 2)) { on = true; break; }
      }
      if (on) { run++; worst = Math.max(worst, run); } else run = 0;
    }
    if (worst >= 5) { e.dead = true; over++; }
  }
  if (over) { compact(); console.log(`edges: ${over} service roads or ramps lying over another road dropped`); }
  // a service road with a mapped footway running on it (a shared alley): walkers own it, no cars
  const fg = new Grid(20), fsegs = [];
  for (const p of ground.paths) {
    if (p.k !== 'f') continue;
    for (let i = 0; i + 3 < p.pts.length; i += 2) { const a = [p.pts[i], p.pts[i + 1]], b = [p.pts[i + 2], p.pts[i + 3]]; const id = fsegs.length; fsegs.push([a, b]); fg.add(id, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])); }
  }
  let shared = 0;
  for (const e of edges) {
    if (e.attrs.cls !== 'service') continue;
    const L = polyLen(e.pts), c = cumOf(e.pts);
    let n = 0, on = 0;
    for (let s0 = 1; s0 < L - 1; s0 += 2) {
      n++;
      const q = pointAt(e.pts, s0, c), d = dirAt(e.pts, s0, c);
      for (const id of fg.query(q[0] - 3, q[1] - 3, q[0] + 3, q[1] + 3)) {
        const [a, b] = fsegs[id], sl = dist(a, b) || 1;
        if (Math.abs(((b[0] - a[0]) * d[0] + (b[1] - a[1]) * d[1]) / sl) < 0.9) continue;
        if (projSeg(q, a, b).d < e.attrs.w / 2 + 0.3) { on++; break; }
      }
    }
    if (n >= 3 && on / n >= 0.5) { e.dead = true; shared++; }
  }
  if (shared) { compact(); console.log(`edges: ${shared} service roads with a footway on them dropped`); }
}

const sig = (a) => [a.cls, a.name, a.layer, a.w, a.F, a.B, Math.round(a.speed), a.swL, a.swR, a.cycL, a.cycR, a.bufL, a.bufR, a.pkL, a.pkR, a.main, a.service].join('|');
function joinChains() {
  let changed = true;
  while (changed) {
    changed = false;
    for (const n of nodes) {
      if (n.edge || n.edges.length !== 2) continue;
      let [e1, e2] = n.edges.map((i) => edges[i]);
      if (e1 === e2 || e1.dead || e2.dead || e1.a === e1.b || e2.a === e2.b) continue;
      if (e1.b !== n.id) flipEdge(e1);
      if (e2.a !== n.id) flipEdge(e2);
      if (e1.b !== n.id || e2.a !== n.id || sig(e1.attrs) !== sig(e2.attrs)) continue;
      if (e1.a === e2.b) continue; // would make a loop
      e1.pts = [...e1.pts, ...e2.pts.slice(1)]; e1.b = e2.b; e2.dead = true;
      e1.attrs = { ...e1.attrs, turnB: e2.attrs.turnB }; // (turn lanes are not part of sig: they belong to an end)
      n.edges = [];
      nodes[e2.b].edges = nodes[e2.b].edges.map((i) => (i === e2.id ? e1.id : i));
      changed = true;
    }
    compact();
  }
}
joinChains();

// prune: dead-end service stubs; service clusters with one way in; islands
{
  let changed = true;
  while (changed) {
    changed = false;
    for (const n of nodes) {
      if (n.edge || n.edges.length !== 1) continue;
      const e = edges[n.edges[0]];
      if (e.dead) continue;
      if (e.attrs.cls === 'service' || polyLen(e.pts) < 12 || e.attrs.F + e.attrs.B === 0 || (e.attrs.B === 0 && e.a === n.id) || (e.attrs.F === 0 && e.b === n.id) || (e.attrs.B === 0 && e.b === n.id && true)) {
        // a one-way into a dead end can never leave: drop it too
        e.dead = true; changed = true;
      }
    }
    if (changed) compact();
  }
  // service clusters
  const seen = new Set();
  for (const e0 of edges) {
    if (e0.attrs.cls !== 'service' || seen.has(e0.id)) continue;
    const comp = [], stack = [e0.id], attach = new Set();
    seen.add(e0.id);
    while (stack.length) {
      const ei = stack.pop(); comp.push(ei);
      for (const ni of [edges[ei].a, edges[ei].b]) {
        const n = nodes[ni];
        if (n.edge) attach.add(ni);
        for (const fi of n.edges) {
          if (edges[fi].attrs.cls !== 'service') attach.add(ni);
          else if (!seen.has(fi)) { seen.add(fi); stack.push(fi); }
        }
      }
    }
    if (attach.size <= 1) { for (const ei of comp) edges[ei].dead = true; continue; }
    // keep only the service edges on shortest routes between the ways in (drops parking aisles)
    const inComp = new Set(comp), keep = new Set();
    const att = [...attach].sort((a, b) => a - b);
    for (const src of att) {
      const dd = new Map([[src, 0]]), via = new Map(), open = [src], done = new Set();
      while (open.length) {
        open.sort((a, b) => dd.get(a) - dd.get(b) || a - b);
        const ni = open.shift(); if (done.has(ni)) continue; done.add(ni);
        if (ni !== src && attach.has(ni)) continue; // do not route through another way in
        for (const ei of nodes[ni].edges) {
          if (!inComp.has(ei)) continue;
          const e = edges[ei], o = e.a === ni ? e.b : e.a, d = dd.get(ni) + polyLen(e.pts);
          if (d < (dd.get(o) ?? Infinity)) { dd.set(o, d); via.set(o, ei); open.push(o); }
        }
      }
      for (const dst of att) {
        if (dst <= src || !via.has(dst)) continue;
        let k = dst;
        while (k !== src) { const ei = via.get(k); keep.add(ei); const e = edges[ei]; k = e.a === k ? e.b : e.a; }
      }
    }
    for (const ei of comp) if (!keep.has(ei)) edges[ei].dead = true;
  }
  compact();
  // islands
  const compOf = new Array(nodes.length).fill(-1);
  let nc = 0;
  for (const n0 of nodes) {
    if (compOf[n0.id] >= 0 || !n0.edges.length) continue;
    const st = [n0.id]; compOf[n0.id] = nc;
    let hasEdge = false, len = 0;
    const list = [];
    while (st.length) {
      const ni = st.pop(); list.push(ni); if (nodes[ni].edge) hasEdge = true;
      for (const ei of nodes[ni].edges) { const e = edges[ei]; const o = e.a === ni ? e.b : e.a; if (compOf[o] < 0) { compOf[o] = nc; st.push(o); } }
    }
    for (const ni of list) for (const ei of nodes[ni].edges) len += polyLen(edges[ei].pts) / 2;
    if (!hasEdge && len < 400) for (const ni of list) for (const ei of nodes[ni].edges) edges[ei].dead = true;
    nc++;
  }
  compact();
  joinChains();
}

// the width of every street as it is drawn (ground.json), not as the tags would have it
{
  const G2 = new Grid(30), sg = []; let n = 0;
  ground.roads.forEach((r) => { const p = r.pts1 ?? r.pts0 ?? r.gasPts ?? r.pts, w = r.w0 ?? r.gasW ?? r.w; for (let i = 0; i + 3 < p.length; i += 2) { const a = [p[i], p[i + 1]], b = [p[i + 2], p[i + 3]]; G2.add(sg.length, Math.min(a[0], b[0]) - 2, Math.min(a[1], b[1]) - 2, Math.max(a[0], b[0]) + 2, Math.max(a[1], b[1]) + 2); sg.push({ a, b, w, k: r.k, l: r.l ?? 0 }); } });
  for (const e of edges) {
    const L = polyLen(e.pts), c = cumOf(e.pts), ws = [];
    for (let k = 1; k < 8; k++) {
      const q = pointAt(e.pts, (L * k) / 8, c), d = dirAt(e.pts, (L * k) / 8, c); let best = null;
      for (const id of G2.query(q[0], q[1], q[0], q[1])) { const g = sg[id]; if (g.k !== e.attrs.cls || g.l !== e.attrs.layer) continue; const r = projSeg(q, g.a, g.b), l = dist(g.a, g.b) || 1; if (r.d > 1.5 || Math.abs(((g.b[0] - g.a[0]) * d[0] + (g.b[1] - g.a[1]) * d[1]) / l) < 0.9) continue; if (!best || r.d < best.d) best = { d: r.d, w: g.w }; }
      if (best) ws.push(best.w);
    }
    if (ws.length < 4) continue;
    const w = ws.sort((a, b) => a - b)[Math.floor(ws.length / 2)];
    if (Math.abs(w - e.attrs.w) > 0.06) { e.attrs = { ...e.attrs, w }; n++; }
  }
  console.log(`widths: ${n} edges take the width of the drawn street`);
}
// ... and its middle line: where the city's kerbs lie to one side of the map's line, the drawn street was moved
// between them (tools/true_widths.mjs), and its lanes, walks and crossings go with it. A junction goes to
// where the moved lines meet; the lines of the streets that did not move hold it in place.
{
  const G3 = new Grid(30), sg = [], lines = [];
  ground.roads.forEach((r) => { if (!r.kerb || !r.pts1) return; const old = r.pts1, now = []; for (let i = 0; i < r.pts.length; i += 2) now.push([r.pts[i], r.pts[i + 1]]); const id = lines.push(now) - 1; for (let i = 0; i + 3 < old.length; i += 2) { const a = [old[i], old[i + 1]], b = [old[i + 2], old[i + 3]]; G3.add(sg.length, Math.min(a[0], b[0]) - 2, Math.min(a[1], b[1]) - 2, Math.max(a[0], b[0]) + 2, Math.max(a[1], b[1]) + 2); sg.push({ a, b, id, k: r.k, l: r.l ?? 0 }); } });
  /** metres that the drawn middle lies to the right of the edge's line at s; null where no moved street is drawn */
  const aside = (e, s, c) => {
    const q = pointAt(e.pts, s, c), d = dirAt(e.pts, s, c), n = right(d); let best = null;
    for (const id of G3.query(q[0], q[1], q[0], q[1])) { const g = sg[id]; if (g.k !== e.attrs.cls || g.l !== e.attrs.layer) continue; const r = projSeg(q, g.a, g.b), l = dist(g.a, g.b) || 1; if (r.d > 1.5 || Math.abs(((g.b[0] - g.a[0]) * d[0] + (g.b[1] - g.a[1]) * d[1]) / l) < 0.9) continue; if (!best || r.d < best.d) best = { d: r.d, id: g.id }; }
    if (!best) return null;
    const m = nearestOnPoly(lines[best.id], q); return (m.x - q[0]) * n[0] + (m.z - q[1]) * n[1];
  };
  const moves = new Map(), pull = nodes.map(() => []);
  for (const e of edges) {
    const c = cumOf(e.pts), L = c[c.length - 1], n = Math.max(2, Math.round(L / 6)), off = [];
    if (!e.attrs.main) for (let k = 0; k <= n; k++) off.push(aside(e, (L * k) / n, c)); else off.push(null);
    const known = off.filter((v) => v !== null), moved = known.length > n / 2 && known.some((v) => Math.abs(v) > 0.05);
    if (moved) { for (let k = 0; k <= n; k++) if (off[k] === null) { let a = k, b = k; while (a > 0 && off[a] === null) a--; while (b < n && off[b] === null) b++; off[k] = off[a] ?? off[b]; } moves.set(e, off); }
    // (what holds a junction is the line some metres before it, clear of the bend at its mouth)
    for (const [node, s, k] of [[e.a, 0, Math.min(2, n)], [e.b, L, Math.max(0, n - 2)]]) pull[node].push({ n: right(dirAt(e.pts, Math.abs(s - Math.min(6, L / 3)), c)), off: moved ? off[k] : 0, w: moved || L > 15 ? 1 : 0.2 });
  }
  let far = 0, count = 0;
  for (const nd of nodes) {
    const list = pull[nd.id]; if (!list.some((p) => p.off)) continue;
    let a = 0.02, b = 0, d = 0.02, x = 0, z = 0; for (const p of list) { a += p.w * p.n[0] * p.n[0]; b += p.w * p.n[0] * p.n[1]; d += p.w * p.n[1] * p.n[1]; x += p.w * p.n[0] * p.off; z += p.w * p.n[1] * p.off; }
    const det = a * d - b * b; let vx = (x * d - z * b) / det, vz = (a * z - b * x) / det; const l = Math.hypot(vx, vz); if (l > 6) { vx *= 6 / l; vz *= 6 / l; }
    if (nd.x <= B.minX + 0.3 || nd.x >= B.maxX - 0.3) vx = 0; if (nd.z <= B.minZ + 0.3 || nd.z >= B.maxZ - 0.3) vz = 0; // stays on the edge of the map
    nd.mv = [vx, vz]; far = Math.max(far, l); count++;
  }
  for (const e of edges) {
    const va = nodes[e.a].mv, vb = nodes[e.b].mv, off = moves.get(e); if (!va && !vb && !off) continue;
    const c = cumOf(e.pts), L = c[c.length - 1], n = off ? off.length - 1 : 0, T = Math.min(8, L / 3), at = new Set([0, L]);
    if (off) for (let k = 1; k < n; k++) at.add((L * k) / n); for (const v of c) at.add(v); if (!off && L > 3 * T) { at.add(T); at.add(L - T); }
    const ends = [va ?? [0, 0], vb ?? [0, 0]], out = [];
    for (const s of [...at].sort((p, q) => p - q)) {
      const q = pointAt(e.pts, s, c), nn = right(dirAt(e.pts, s, c)), f = off ? (s / L) * n : 0, k = Math.min(n - 1, Math.floor(f)), o = off ? off[k] + (off[k + 1] - off[k]) * (f - k) : 0;
      let x = nn[0] * o, z = nn[1] * o; for (const [v, t] of [[ends[0], s], [ends[1], L - s]]) if (t < T) { const u = t / T, h = 1 - u * u * (3 - 2 * u); x += (v[0] - x) * h; z += (v[1] - z) * h; }
      const p = [q[0] + x, q[1] + z]; if (!out.length || dist(out[out.length - 1], p) > 0.4 || s === L) { if (s === L && out.length > 1 && dist(out[out.length - 1], p) <= 0.4) out.pop(); out.push(p); }
    }
    e.pts = simplifyLine(out, 0.04); delete e._rail;
  }
  for (const nd of nodes) if (nd.mv) { nd.x += nd.mv[0]; nd.z += nd.mv[1]; delete nd.mv; }
  console.log(`middle lines: ${moves.size} edges moved between the true kerbs, ${count} junctions with them (at most ${far.toFixed(1)} m)`);
}
/** The line without the points that lie within `tol` of the straight between their neighbours. */
function simplifyLine(p, tol) {
  if (p.length < 3) return p;
  let far = 0, at = 0; const a = p[0], b = p[p.length - 1];
  for (let i = 1; i < p.length - 1; i++) { const d = projSeg(p[i], a, b).d; if (d > far) { far = d; at = i; } }
  return far <= tol ? [a, b] : [...simplifyLine(p.slice(0, at + 1), tol).slice(0, -1), ...simplifyLine(p.slice(at), tol)];
}
// Comm Ave carriageways widened toward the kerb by tools/patch_ground.mjs: each main edge keeps its
// original centre line and width (the travel lanes stay where they were), and learns how many
// metres the kerb moved out (attrs.kerbAdd, on the right of the direction of travel)
{
  const pr = ground.roads.filter((r) => r.w0 != null).map((r) => ({ add: r.w - r.w0, p: (() => { const o = []; for (let i = 0; i < r.pts0.length; i += 2) o.push([r.pts0[i], r.pts0[i + 1]]); return o; })() }));
  let n = 0;
  for (const e of edges) {
    if (!e.attrs.main) continue;
    const L = polyLen(e.pts), c = cumOf(e.pts);
    let add = Infinity, hits = 0;
    for (let k = 1; k < 6; k++) {
      const q = pointAt(e.pts, (L * k) / 6, c);
      let best = null;
      for (const r of pr) { const nr = nearestOnPoly(r.p, q); if (nr.d < 1.5 && (!best || nr.d < best.d)) best = { d: nr.d, add: r.add }; }
      if (best) { hits++; add = Math.min(add, best.add); }
    }
    if (hits >= 3 && add > 0) { e.attrs = { ...e.attrs, kerbAdd: add }; n++; }
  }
  console.log(`kerbs: ${n} Comm Ave edges with a widened kerb side`);
}
/** metres from the centre line to the kerb on the right of travel (dir +1 along the points, -1 against) */
const kerbOff = (e) => e.attrs.w / 2 + (e.attrs.kerbAdd ?? 0);

// =================================================================================================
// 2. rail crossings. An edge that crosses the B branch at grade is NOT split: vehicles never stop
//    on the reservation (it is only a few metres wide; there is no room to wait). Both ends of
//    such an edge must reach a junction; those junctions are signalized and form one signal group
//    (section 6), and the train hold is applied at their stop lines. An edge whose end does not
//    reach a junction is dropped: every vehicle crossing of the reservation is signalized or absent.
// =================================================================================================
function railHits(pts, layer, minSin = 0.42) {
  const out = [];
  const X = T.centre.X, Z = T.centre.Z, N = T.centre.N;
  let acc = 0;
  for (let k = 0; k + 1 < pts.length; k++) {
    const a = pts[k], b = pts[k + 1], L = dist(a, b);
    for (let i = 0; i + 1 < N; i++) {
      if (Math.max(X[i], X[i + 1]) < Math.min(a[0], b[0]) - 1 || Math.min(X[i], X[i + 1]) > Math.max(a[0], b[0]) + 1) continue;
      if (Math.max(Z[i], Z[i + 1]) < Math.min(a[1], b[1]) - 1 || Math.min(Z[i], Z[i + 1]) > Math.max(a[1], b[1]) + 1) continue;
      const h = segX(a, b, [X[i], Z[i]], [X[i + 1], Z[i + 1]]);
      if (!h) continue;
      const s = (i + h[1]) * T.step;
      if (s < T.D.cutLength) continue;
      const q = T.at(s);
      // same level only: the tracks are on the deck over the turnpike (layer 1) through the bridge
      // junction, and so are the roads that cross them there
      if ((q.layer ?? 0) !== layer) continue;
      const sx = (b[0] - a[0]) / L, sz = (b[1] - a[1]) / L;
      const sin = Math.abs(sx * q.tz - sz * q.tx);
      if (sin < minSin) continue;
      out.push({ pos: acc + h[0] * L, s, sin, layer, half: (q.h + T.D.fenceOffset) / sin, x: a[0] + (b[0] - a[0]) * h[0], z: a[1] + (b[1] - a[1]) * h[0], tx: q.tx, tz: q.tz });
    }
    acc += L;
  }
  return out;
}
// (Structure comes from ground-level crossings only. On the deck over the turnpike the roads
// meet in one junction and cross the tracks inside it: see "tracks inside a junction" below.)
const railEdgeHits = (e) => (e._rail ??= (RANK[e.attrs.cls] ?? 0) >= 9 || e.attrs.layer !== 0 ? [] : railHits(e.pts, e.attrs.layer));
/** Split edge e at the given positions (ascending, metres from e.a); returns the new node ids. */
function splitEdge(e, positions, kind) {
  const c = cumOf(e.pts), L = c[c.length - 1];
  const cuts = positions.filter((p) => p > 0.5 && p < L - 0.5);
  if (!cuts.length) return [];
  const ids = [];
  let prevS = 0, prevN = e.a;
  const pieces = [];
  for (const p of cuts) {
    const q = pointAt(e.pts, p, c);
    const n = { id: nodes.length, x: q[0], z: q[1], edge: false, kind, edges: [] };
    nodes.push(n); ids.push(n.id);
    pieces.push({ a: prevN, b: n.id, pts: subPoly(e.pts, prevS, p, c), attrs: e.attrs });
    prevS = p; prevN = n.id;
  }
  pieces.push({ a: prevN, b: e.b, pts: subPoly(e.pts, prevS, L, c), attrs: e.attrs });
  e.dead = true;
  edges.push(...pieces);
  return ids;
}
/** The junction reached from node n along edge e, through joints, within `max` m (or null). */
function junctionBeyond(e, n, max = 90) {
  let cur = n, prev = e, d = 0;
  for (let k = 0; k < 20; k++) {
    const node = nodes[cur];
    if (node.edge || node.edges.length === 1) return null;
    if (node.edges.length >= 3) return cur;
    const nx = node.edges.map((i) => edges[i]).find((f) => f !== prev);
    if (!nx) return null;
    d += polyLen(nx.pts); if (d > max) return null;
    cur = nx.a === cur ? nx.b : nx.a; prev = nx;
  }
  return null;
}
const railPairs = []; // [junctionA, junctionB]: one signal group each
function findRailEdges() {
  railPairs.length = 0;
  let dropped = 0;
  for (const e of edges) {
    if (e.dead || !railEdgeHits(e).length) continue;
    if (railEdgeHits(e).some((h) => CLOSED_RESERVATION_S.some((c) => Math.abs(h.s - c) < 25))) { e.dead = true; dropped++; continue; }
    const ja = junctionBeyond(e, e.a), jb = junctionBeyond(e, e.b);
    if (ja == null || jb == null) { e.dead = true; dropped++; continue; }
    nodes[ja].forceSignal = nodes[jb].forceSignal = true;
    railPairs.push([ja, jb]);
  }
  if (dropped) { compact(); console.log(`rail: ${dropped} reservation crossings without a junction at each end dropped`); }
}
rebuildIncidence();
findRailEdges();

// node kinds
function classifyNodes() {
  for (const n of nodes) {
    if (n.kind === 'xing') continue;
    n.kind = n.edge ? 'edge' : n.edges.length >= 3 ? 'junction' : n.edges.length === 2 ? 'joint' : n.edges.length === 1 ? 'end' : 'none';
  }
}
classifyNodes();

/** unit direction leaving node n along edge e */
function outDir(e, n) {
  const L = polyLen(e.pts), c = cumOf(e.pts);
  const at = e.a === n ? 0 : L;
  const d = Math.min(8, L / 2);
  const q = pointAt(e.pts, e.a === n ? d : L - d, c), p = pointAt(e.pts, at, c);
  const l = dist(p, q) || 1;
  return [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
}

// geometric setbacks: how far the lanes stop short of a junction centre
function computeSetbacks() {
  for (const e of edges) { e.sa = 0; e.sb = 0; }
  for (const n of nodes) {
    if (n.kind === 'joint') {
      // where the lane count changes, a longer transition: lanes split or merge over several metres
      const [e1, e2] = n.edges.map((ei) => edges[ei]);
      // lanes arriving / leaving in each direction of travel; a split (more lanes after the joint)
      // gets a long transition, a merge a short one (cars zip in at a point, not side by side)
      let dn = 0;
      if (e2) {
        const inOut = (e) => (e.b === n.id ? [e.attrs.F, e.attrs.B] : [e.attrs.B, e.attrs.F]); // [arriving, leaving]
        const [a1, l1] = inOut(e1), [a2, l2] = inOut(e2);
        dn = Math.max(0, l2 - a1, l1 - a2);
      }
      // a sharp bend at the joint: room for the lanes to turn without crossing
      let bend = 0;
      if (e2) { const d1 = outDir(e1, n.id), d2 = outDir(e2, n.id); bend = Math.PI - Math.acos(clamp(d1[0] * d2[0] + d1[1] * d2[1], -1, 1)); }
      const want = Math.max(3 + 5 * dn, bend > 0.8 ? 7 : 0);
      for (const ei of n.edges) { const e = edges[ei]; const v = Math.min(want, polyLen(e.pts) * (dn || bend > 0.8 ? 0.35 : 0.25)); if (e.a === n.id) e.sa = v; if (e.b === n.id) e.sb = v; }
      continue;
    }
    if (n.kind !== 'junction') continue;
    const list = n.edges.map((ei) => ({ e: edges[ei], d: outDir(edges[ei], n.id) })).map((o) => ({ ...o, ang: angOf(o.d) })).sort((a, b) => a.ang - b.ang);
    for (let i = 0; i < list.length; i++) {
      const me = list[i];
      let t = 0;
      for (const nb of [list[(i + 1) % list.length], list[(i - 1 + list.length) % list.length]]) {
        if (nb === me) continue;
        const cos = clamp(me.d[0] * nb.d[0] + me.d[1] * nb.d[1], -1, 1), th = Math.acos(cos);
        if (th > 2.6) continue;
        const sin = Math.max(0.35, Math.sin(th));
        t = Math.max(t, (nb.e.attrs.w / 2 + (me.e.attrs.w / 2) * cos) / sin);
      }
      let v = clamp(t + 1.5, 2, 30);
      // a two-way road at a T: the left turn from it into the side street sweeps across the start
      // of its opposite lane; set that start back so a car queued there is clear of the sweep
      if (list.length === 3 && me.e.attrs.F && me.e.attrs.B && me.e.attrs.rank >= 7) v += 2;
      // roads meeting at a small angle (a ramp joining, a fork): stop where the two carriageways
      // have come apart, not while one still runs over the other
      const L = polyLen(me.e.pts), c = cumOf(me.e.pts);
      for (const o of list) {
        if (o === me) continue;
        const cos = clamp(me.d[0] * o.d[0] + me.d[1] * o.d[1], -1, 1);
        if (Math.acos(cos) > 0.7) continue;
        const need = me.e.attrs.w / 2 + o.e.attrs.w / 2 + 0.3;
        let sep = L * 0.8;
        for (let t2 = 0; t2 <= L * 0.8; t2 += 1) {
          const q = pointAt(me.e.pts, me.e.a === n.id ? t2 : L - t2, c);
          if (nearestOnPoly(o.e.pts, q).d >= need) { sep = t2; break; }
        }
        v = Math.max(v, Math.min(sep + 1, 60));
      }
      if (me.e.a === n.id) me.e.sa = Math.max(me.e.sa, v);
      if (me.e.b === n.id) me.e.sb = Math.max(me.e.sb, v);
    }
  }
}
// junction-to-junction edges too short for their two setbacks: one junction, not two joined by a
// one-metre lane
for (let round = 0; round < 8; round++) {
  computeSetbacks();
  const pairs = [];
  for (const e of edges) {
    if (railEdgeHits(e).length || e.a === e.b) continue;
    if (nodes[e.a].kind !== 'junction' || nodes[e.b].kind !== 'junction') continue;
    // (a long link is not folded even when its setbacks eat it, as where roads meet at a small
    // angle: that drags the junction tens of metres off its roads and loses the through movement
    // along them; seen at Kenmore, where it sent the westbound buses round the side streets)
    const len = polyLen(e.pts);
    if (len - e.sa - e.sb < 3 && len < (e.attrs.main ? 15 : 40)) pairs.push([e.a, e.b]);
  }
  if (!pairs.length) break;
  console.log(`junctions: ${pairs.length} short links collapsed (round ${round + 1})`, round > 2 ? pairs.map(([a, b]) => `${a}@${nodes[a].x.toFixed(0)},${nodes[a].z.toFixed(0)}-${b}@${nodes[b].x.toFixed(0)},${nodes[b].z.toFixed(0)}`).join(' ') : '');
  mergeNodes(pairs);
  classifyNodes();
}
dropOverlaps();
dropDuplicates();
findRailEdges();
classifyNodes();
computeSetbacks();

// =================================================================================================
// 3. walk graph
// =================================================================================================
const walkPolys = []; // { pts, kind, layer, w }
// cycleways are shared-use paths here (the river paths), except the Comm Ave cycle track, which
// walkers keep off: it gets a bikeway of its own (section 7)
const PATH_KIND = { f: 'path', x: 'path', s: 'steps', b: 'path', c: 'path' };
const mainSegsW = [];
for (const e of edges) if (e.attrs.main) for (let i = 0; i + 1 < e.pts.length; i++) mainSegsW.push([e.pts[i], e.pts[i + 1], e]);
function alongMain(pts) {
  const L = polyLen(pts), c = cumOf(pts), q = pointAt(pts, L / 2, c), d = dirAt(pts, L / 2, c);
  return mainSegsW.some(([a, b, e]) => { const r = projSeg(q, a, b); if (r.d > e.attrs.w / 2 + 5) return false; const l = dist(a, b); return Math.abs(((b[0] - a[0]) * d[0] + (b[1] - a[1]) * d[1]) / l) > 0.85; });
}
const mappedFoot = new Grid(20), mappedFootSegs = [];
/**
 * A mapped path that runs beside the tracks from crossing to crossing over a platform: along the paved walks
 * (T.edges, verge 'walk') in the middle between their fence and the kerb, over the platform, and where there is no
 * walk not at all, for there lies ballast. Any other path as it is.
 */
function besideTracks(pts) {
  const q = {}, on = pts.map(([x, z]) => { const s = T.project(x, z).s; T.at(s, q); return { s, lat: ((x - q.x) * q.ox + (z - q.z) * q.oz) / (q.h || 1) }; });
  if (pts.length !== 2 || on.some((o) => Math.abs(o.lat) > 7 || Math.abs(o.lat) < 2)) return pts;
  const side = Math.sign(on[0].lat), [a, b] = on[0].s < on[1].s ? [0, 1] : [1, 0], st = T.stops.find((x) => x.reach && x.s0 > on[a].s && x.s1 < on[b].s);
  if (!st || Math.sign(on[1].lat) !== side) return pts;
  const at = (s, d) => { T.at(s, q); return [q.x + (q.ox / q.h) * side * (q.h + d), q.z + (q.oz / q.h) * side * (q.h + d)]; };
  const walk = (s) => { let d = T.D.fenceOffset + 0.4; while (d < 5.5 && shape.S.kerbDist(...at(s, d)) > 0.02) d += 0.05; return T.D.fenceOffset + Math.min((d - T.D.fenceOffset) / 2, 1.3); };
  const out = [], mid = T.D.platformEdge + st.width / 2, along = (s0, s1) => { const n = Math.max(1, Math.round((s1 - s0) / 9)); for (let k = 0; k <= n; k++) { const s = s0 + ((s1 - s0) * k) / n; out.push(at(s, walk(s))); } };
  if (st.reach[side].includes('east')) { out.push(pts[a]); along(on[a].s + 3.2, st.s0 - 1); }
  for (const s of [st.s0 + st.ramp + 1, st.s, st.s1 - st.ramp - 1]) out.push(at(s, mid));
  if (st.reach[side].includes('west')) { along(st.s1 + 1, on[b].s - 3.2); out.push(pts[b]); }
  console.log(`walk beside the tracks: ${st.id} ${side > 0 ? 'outbound' : 'inbound'}, ${st.reach[side].join(' and ')} end, ${polyLen(out).toFixed(0)} of ${polyLen(pts).toFixed(0)} m`);
  return out;
}
for (const p of ground.paths) {
  if (!PATH_KIND[p.k]) continue;
  let pts = []; for (let i = 0; i < p.pts.length; i += 2) pts.push([p.pts[i], p.pts[i + 1]]);
  if (p.k === 'f') pts = pastWarren(besideTracks(pts)); // (round the works at Warren Towers)
  if (p.k === 'c' && alongMain(pts)) continue;
  walkPolys.push({ pts, kind: PATH_KIND[p.k], layer: p.l ?? 0, w: p.k === 'x' ? 3 : p.w, rankX: p.k === 'x' && !p.bare ? 3 : 2 });
  for (let i = 0; i + 1 < pts.length; i++) {
    const id = mappedFootSegs.length; mappedFootSegs.push({ a: pts[i], b: pts[i + 1], x: p.k === 'x' });
    mappedFoot.add(id, Math.min(pts[i][0], pts[i + 1][0]), Math.min(pts[i][1], pts[i + 1][1]), Math.max(pts[i][0], pts[i + 1][0]), Math.max(pts[i][1], pts[i + 1][1]));
  }
}
const hasSidewalk = (e, side) => (side === 'L' ? e.attrs.swL : e.attrs.swR) === 'y';
// the kerb side of a widened Comm Ave carriageway is its right for travel along the points (F) or
// its left (B)
const swOff = (e, side) => e.attrs.w / 2 + SIDEWALK_OUT + (e.attrs.kerbAdd && ((side === 'R' && e.attrs.F) || (side === 'L' && !e.attrs.F)) ? e.attrs.kerbAdd : 0);
/** A mapped footway runs alongside q in direction d (within r m, within 30 degrees)? */
function mappedAlongside(q, d, r) {
  for (const id of mappedFoot.query(q[0] - r, q[1] - r, q[0] + r, q[1] + r)) {
    const s = mappedFootSegs[id]; if (s.x) continue;
    const pr = projSeg(q, s.a, s.b); if (pr.d > r) continue;
    const L = dist(s.a, s.b) || 1, ux = (s.b[0] - s.a[0]) / L, uz = (s.b[1] - s.a[1]) / L;
    if (Math.abs(ux * d[0] + uz * d[1]) > 0.86) return true;
  }
  return false;
}
/** does a mapped crossing cross edge e within [s0, s1] m of its end at node n? */
function mappedCrossingNear(e, n, s0, s1) {
  const c = cumOf(e.pts), L = c[c.length - 1];
  const a = e.a === n ? s0 : L - s1, b = e.a === n ? s1 : L - s0;
  const sub = subPoly(e.pts, clamp(a, 0, L), clamp(b, 0, L), c);
  for (let i = 0; i + 1 < sub.length; i++) {
    const p = sub[i], q = sub[i + 1];
    for (const id of mappedFoot.query(Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1]))) {
      const s = mappedFootSegs[id];
      if (segX(p, q, s.a, s.b)) return true;
    }
  }
  return false;
}
// generated sidewalks: per edge side, between corner points; corner links; crosswalks
{
  // corner distance along each edge end for each side
  for (const e of edges) { e.cA = { L: 0, R: 0 }; e.cB = { L: 0, R: 0 }; e.cornerPt = {}; }
  const sideAtNode = (e, n) => (e.a === n ? { L: 'L', R: 'R' } : { L: 'R', R: 'L' }); // outward-left side -> edge side
  for (const n of nodes) {
    if (n.kind === 'edge' || n.kind === 'none') continue;
    const all = n.edges.map((ei) => ({ e: edges[ei], d: outDir(edges[ei], n.id) })).map((o) => ({ ...o, ang: angOf(o.d) }));
    const sw = all.filter((o) => hasSidewalk(o.e, sideAtNode(o.e, n.id).L) || hasSidewalk(o.e, sideAtNode(o.e, n.id).R));
    if (!sw.length) continue;
    sw.sort((a, b) => a.ang - b.ang);
    // walking counter-clockwise in world angle (atan2(z,x)): the next edge is on the outward-right
    // side?  right(d) = (-dz, dx) is +90 deg in atan2(z, x), i.e. the next edge in ascending angle.
    for (let i = 0; i < sw.length; i++) {
      const me = sw[i], nb = sw.length > 1 ? sw[(i + 1) % sw.length] : null;
      const sMe = sideAtNode(me.e, n.id).R, sNb = nb ? sideAtNode(nb.e, n.id).L : null;
      if (!hasSidewalk(me.e, sMe)) continue;
      const oMe = swOff(me.e, sMe);
      let tMe = 0, tNb = 0, linkTo = null;
      if (nb && nb !== me && hasSidewalk(nb.e, sNb)) {
        const oNb = swOff(nb.e, sNb);
        let th = nb.ang - me.ang; if (th <= 0) th += 2 * Math.PI;
        if (th < Math.PI * 0.86) {
          const sin = Math.max(0.3, Math.sin(th)), cos = Math.cos(th);
          tMe = (oNb + oMe * cos) / sin; tNb = (oMe + oNb * cos) / sin;
        }
        linkTo = { o: nb, side: sNb, t: tNb };
      }
      const Lme = polyLen(me.e.pts);
      tMe = clamp(tMe, 0, Lme * 0.45);
      if (me.e.a === n.id) me.e.cA[sMe] = tMe; else me.e.cB[sMe] = tMe;
      if (linkTo) {
        const Lnb = polyLen(linkTo.o.e.pts);
        linkTo.t = clamp(linkTo.t, 0, Lnb * 0.45);
        if (linkTo.o.e.a === n.id) linkTo.o.e.cA[linkTo.side] = Math.max(linkTo.o.e.cA[linkTo.side], linkTo.t); else linkTo.o.e.cB[linkTo.side] = Math.max(linkTo.o.e.cB[linkTo.side], linkTo.t);
        (n.cornerLinks ??= []).push([me.e, sMe, linkTo.o.e, linkTo.side]);
      } else if (sw.length === 1 || n.kind === 'end') {
        (n.cornerLinks ??= []).push([me.e, sMe, me.e, sMe === 'R' ? 'L' : 'R']);
      }
    }
  }
  const sidePoly = (e, side, sFrom, sTo) => {
    const c = cumOf(e.pts);
    const sub = subPoly(e.pts, sFrom, sTo, c);
    return offsetPoly(sub, side === 'R' ? swOff(e, 'R') : -swOff(e, 'L'));
  };
  const endPt = (e, side, n) => {
    const L = polyLen(e.pts);
    const s = e.a === n ? e.cA[side] : L - e.cB[side];
    const p = sidePoly(e, side, Math.max(0, s - 0.01), Math.min(L, s + 0.01));
    return p[0];
  };
  let generated = 0;
  for (const e of edges) {
    const L = polyLen(e.pts);
    for (const side of ['L', 'R']) {
      if (!hasSidewalk(e, side)) continue;
      const s0 = e.cA[side], s1 = L - e.cB[side];
      if (s1 - s0 < 1) continue;
      const poly = sidePoly(e, side, s0, s1);
      // drop stretches where a mapped footway already runs alongside
      const c = cumOf(poly), PL = c[c.length - 1];
      let run = null;
      const runs = [];
      for (let s = 0; s <= PL + 1e-6; s += Math.min(3, Math.max(PL / 2, 0.5))) {
        const q = pointAt(poly, s, c), d = dirAt(poly, s, c);
        const cov = mappedAlongside(q, d, 3.5);
        if (!cov) { if (!run) run = [s, s]; else run[1] = s; } else if (run) { runs.push(run); run = null; }
      }
      if (run) runs.push(run);
      for (const [a, b] of runs) {
        const aa = a === 0 ? 0 : a, bb = Math.abs(b - PL) < 3.01 ? PL : b;
        if (bb - aa < 4 && !(aa === 0 && bb === PL)) continue;
        walkPolys.push({ pts: subPoly(poly, aa, bb, c), kind: 'sidewalk', layer: e.attrs.layer, w: 2.4 });
        generated++;
      }
    }
  }
  // corner links
  for (const n of nodes) for (const [e1, s1, e2, s2] of n.cornerLinks ?? []) {
    const p = endPt(e1, s1, n.id), q = endPt(e2, s2, n.id);
    if (dist(p, q) > 0.3 && dist(p, q) < 40) walkPolys.push({ pts: [p, q], kind: 'sidewalk', layer: e1.attrs.layer, w: 2.4 });
  }
  // crosswalks at junctions where none is mapped
  for (const n of nodes) {
    if (n.kind !== 'junction') continue;
    const swEdges = n.edges.filter((ei) => hasSidewalk(edges[ei], 'L') || hasSidewalk(edges[ei], 'R'));
    if (swEdges.length < 3) continue;
    for (const ei of swEdges) {
      const e = edges[ei];
      if (!(hasSidewalk(e, 'L') && hasSidewalk(e, 'R'))) continue;
      const L = polyLen(e.pts);
      const cc = e.a === n.id ? e.cA : e.cB;
      const d = Math.max(cc.L, cc.R) + 1.6;
      if (d > L * 0.45) continue;
      if (mappedCrossingNear(e, n.id, 0, d + XING_ZONE)) continue;
      const s = e.a === n.id ? d : L - d;
      const p = sidePoly(e, 'L', Math.max(0, s - 0.01), Math.min(L, s + 0.01))[0], q = sidePoly(e, 'R', Math.max(0, s - 0.01), Math.min(L, s + 0.01))[0];
      walkPolys.push({ pts: [p, q], kind: 'path', layer: e.attrs.layer, w: 3, rankX: 1 });
    }
  }
  console.log(`sidewalks: ${generated} generated stretches`);
}

// ---- noding -------------------------------------------------------------------------------------
const W = { nodes: [], edges: [] }; // nodes {x,z,layer}, edges {a,b,kind,layer,w}
{
  const segs = [];
  walkPolys.forEach((wp, pi) => {
    for (let i = 0; i + 1 < wp.pts.length; i++) {
      if (dist(wp.pts[i], wp.pts[i + 1]) < 0.05) continue;
      segs.push({ a: wp.pts[i], b: wp.pts[i + 1], rankX: wp.rankX ?? 0, kind: wp.kind, layer: wp.layer, w: wp.w, poly: pi, splits: [], first: i === 0, last: i + 2 === wp.pts.length });
    }
  });
  const g = new Grid(20);
  segs.forEach((s, i) => g.add(i, Math.min(s.a[0], s.b[0]) - WALK_SNAP, Math.min(s.a[1], s.b[1]) - WALK_SNAP, Math.max(s.a[0], s.b[0]) + WALK_SNAP, Math.max(s.a[1], s.b[1]) + WALK_SNAP));
  // intersections
  segs.forEach((s, i) => {
    for (const j of g.query(Math.min(s.a[0], s.b[0]), Math.min(s.a[1], s.b[1]), Math.max(s.a[0], s.b[0]), Math.max(s.a[1], s.b[1]))) {
      if (j <= i) continue;
      const o = segs[j];
      if (o.layer !== s.layer) continue;
      const h = segX(s.a, s.b, o.a, o.b);
      if (!h) continue;
      s.splits.push(h[0]); o.splits.push(h[1]);
    }
  });
  // loose ends: snap onto the nearest other polyline
  const extra = [];
  segs.forEach((s) => {
    for (const [isEnd, q] of [[s.first, s.a], [s.last, s.b]]) {
      if (!isEnd) continue;
      let best = null;
      for (const j of g.query(q[0], q[1], q[0], q[1])) {
        const o = segs[j];
        if (o.poly === s.poly) continue;
        if (Math.abs(o.layer - s.layer) > 1) continue;
        const r = projSeg(q, o.a, o.b);
        if (r.d < WALK_SNAP && (!best || r.d < best.r.d)) best = { r, o };
      }
      if (!best) continue;
      if (best.r.d < WALK_MERGE) { best.o.splits.push(best.r.t); continue; }
      best.o.splits.push(best.r.t);
      extra.push({ a: q, b: [best.r.x, best.r.z], kind: s.kind === 'sidewalk' ? 'sidewalk' : 'path', layer: s.layer, w: 2, splits: [], endpoint: true });
    }
  });
  segs.push(...extra);
  // vertices
  const vg = new Map();
  const cellK = (x, z) => `${Math.floor(x / 0.5)},${Math.floor(z / 0.5)}`;
  const vertex = (q, layer, isEnd) => {
    const i0 = Math.floor(q[0] / 0.5), j0 = Math.floor(q[1] / 0.5);
    let best = -1, bd = WALK_MERGE;
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) {
      for (const id of vg.get(`${i},${j}`) ?? []) {
        const v = W.nodes[id];
        if (v.layer !== layer && !isEnd && !v.end) continue;
        const d = Math.hypot(v.x - q[0], v.z - q[1]);
        if (d < bd) { bd = d; best = id; }
      }
    }
    if (best >= 0) { if (isEnd) W.nodes[best].end = true; return best; }
    const id = W.nodes.length;
    W.nodes.push({ x: q[0], z: q[1], layer, end: isEnd });
    const k = cellK(q[0], q[1]); if (!vg.has(k)) vg.set(k, []); vg.get(k).push(id);
    return id;
  };
  const seen = new Set();
  for (const s of segs) {
    const ts = [0, ...s.splits.filter((t) => t > 0.001 && t < 0.999).sort((a, b) => a - b), 1];
    let prev = null;
    for (let k = 0; k < ts.length; k++) {
      const t = ts[k];
      const q = [s.a[0] + (s.b[0] - s.a[0]) * t, s.a[1] + (s.b[1] - s.a[1]) * t];
      const v = vertex(q, s.layer, (k === 0 && (s.first || s.endpoint)) || (k === ts.length - 1 && (s.last || s.endpoint)));
      if (prev != null && prev !== v) {
        const key = prev < v ? `${prev},${v}` : `${v},${prev}`;
        if (!seen.has(key)) { seen.add(key); W.edges.push({ a: prev, b: v, kind: s.kind, layer: s.layer, w: s.w, rankX: s.rankX ?? 0 }); }
      }
      prev = v;
    }
  }
}
// drop edges through buildings
{
  const before = W.edges.length;
  W.edges = W.edges.filter((e) => {
    const a = W.nodes[e.a], b = W.nodes[e.b];
    return insideLen([[a.x, a.z], [b.x, b.z]]) < 1;
  });
  console.log(`walk: ${before - W.edges.length} edges through buildings dropped`);
}

// ---- road crossings: pieces of walk edges over a roadway or the reservation ----------------------
const roadSegGrid = new Grid(25), roadSegs = [];
function indexRoadSegs() {
  roadSegs.length = 0; roadSegGrid.m.clear();
  for (const e of edges) {
    let acc = 0;
    for (let i = 0; i + 1 < e.pts.length; i++) {
      const a = e.pts[i], b = e.pts[i + 1], L = dist(a, b);
      const id = roadSegs.length; roadSegs.push({ e, a, b, s0: acc, L });
      roadSegGrid.add(id, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]));
      acc += L;
    }
  }
}
indexRoadSegs();
const crossings = []; // walk and road-rail crossings
const crosswalks = []; // one per way over one carriageway, kerb to kerb: { a, b (on the kerb lines), w, layer, rank, crossings (after section 6) }
{
  // Follow every path over the streets as they are drawn: the crossing is what lies between two
  // kerbs, also where the path bends or meets another one on the way over. Walk nodes of a crossing
  // stand KERB_WAIT m behind the kerb line.
  const KERB_WAIT = 0.35, SLIVER = 0.5, BEND = 1.5;
  const adj = W.nodes.map(() => []);
  W.edges.forEach((e, i) => { adj[e.a].push(i); adj[e.b].push(i); });
  const P = (i) => [W.nodes[i].x, W.nodes[i].z];
  const other = (e, n) => (e.a === n ? e.b : e.a);
  const dirFrom = (e, n) => { const p = P(n), q = P(other(e, n)), L = dist(p, q) || 1; return [(q[0] - p[0]) / L, (q[1] - p[1]) / L]; };
  // on a carriageway of the walk edge's own layer
  const onRoad = (x, z, layer) => { const l = shape.layer(x, z); return l !== null && l === layer; };
  // at a node on the carriageway, which edge carries on: the straightest (paths only join on paths)
  const partner = new Map(); // `${edge}:${node}` -> edge
  W.nodes.forEach((n, ni) => {
    const list = adj[ni]; if (list.length < 2 || shape.layer(n.x, n.z) === null) return;
    const pairs = [];
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const e = W.edges[list[i]], f = W.edges[list[j]]; if (e.layer !== f.layer) continue;
      const d = dirFrom(e, ni), g = dirFrom(f, ni), c = -(d[0] * g[0] + d[1] * g[1]);
      if (c > (list.length === 2 ? 0.75 : 0.9)) pairs.push([c + (e.kind === f.kind ? 0.05 : 0), list[i], list[j]]);
    }
    pairs.sort((p, q) => q[0] - p[0] || p[1] - q[1]);
    const used = new Set();
    for (const [, i, j] of pairs) { if (used.has(i) || used.has(j)) continue; used.add(i); used.add(j); partner.set(`${i}:${ni}`, j); partner.set(`${j}:${ni}`, i); }
  });
  const done = new Uint8Array(W.edges.length), out = [];
  let bent = 0, open = 0;
  for (let k0 = 0; k0 < W.edges.length; k0++) {
    if (done[k0]) continue;
    // the chain through k0
    let start = W.edges[k0].a, ei = k0;
    for (let g = 0; g < 200; g++) { const p = partner.get(`${ei}:${start}`); if (p == null || p === k0) break; ei = p; start = other(W.edges[p], start); }
    const list = [], ids = [start];
    for (let n = start, e = ei; e != null && !done[e];) { done[e] = 1; list.push(W.edges[e]); n = other(W.edges[e], n); ids.push(n); e = partner.get(`${e}:${n}`); }
    const pts = ids.map(P), c = cumOf(pts), L = c[c.length - 1], layer = list[0].layer;
    const edgeAt = (s) => { let i = 0; while (i < list.length - 1 && c[i + 1] <= s) i++; return i; };
    const plain = () => { list.forEach((e, i) => out.push({ ...e, a: ids[i], b: ids[i + 1] })); };
    if (L < 0.3) { plain(); continue; }
    // stretches on a carriageway
    const ivs = [], at = (s) => pointAt(pts, s, c), on = (s) => { const q = at(s); return onRoad(q[0], q[1], layer); };
    const cut = (a, b) => { for (let k = 0; k < 6; k++) { const m = (a + b) / 2; if (on(m) === on(a)) a = m; else b = m; } return (a + b) / 2; };
    let cur = null, prev = false;
    const steps = Math.max(1, Math.ceil(L / 0.2));
    for (let k = 0; k <= steps; k++) {
      const s = (L * k) / steps, o = on(s);
      if (o && !prev) { const s0 = k ? cut((L * (k - 1)) / steps, s) : 0; if (cur && s0 - cur.s1 < SLIVER) cur.open = false; else { cur = { s0, s1: s, rail: null, hits: [] }; ivs.push(cur); } }
      if (cur && !o && prev) cur.s1 = cut((L * (k - 1)) / steps, s);
      if (o) cur.s1 = s;
      prev = o;
    }
    // the street centre lines crossed on the way
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], l = dist(a, b); if (l < 1e-6) continue;
      for (const id of roadSegGrid.query(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]))) {
        const rs = roadSegs[id];
        if (rs.e.attrs.layer !== layer) continue;
        const h = segX(a, b, rs.a, rs.b); if (!h) continue;
        const sin = Math.abs(((b[0] - a[0]) * (rs.b[1] - rs.a[1]) - (b[1] - a[1]) * (rs.b[0] - rs.a[0])) / (l * (rs.L || 1)));
        if (sin < 0.42) continue;
        const s = c[i] + h[0] * l, iv = ivs.find((v) => s >= v.s0 - 0.3 && s <= v.s1 + 0.3);
        if (iv && !iv.hits.some((x) => x.e === rs.e && Math.abs(x.pos - rs.s0 - h[1] * rs.L) < 0.5)) iv.hits.push({ e: rs.e, pos: rs.s0 + h[1] * rs.L, x: a[0] + (b[0] - a[0]) * h[0], z: a[1] + (b[1] - a[1]) * h[0], s });
      }
    }
    const roads = ivs.filter((v) => v.hits.length && v.s1 - v.s0 > 0.4);
    const rails = railHits(pts, layer).map((rh) => ({ s0: Math.max(0, rh.pos - rh.half), s1: Math.min(L, rh.pos + rh.half), rail: rh, hits: [] }));
    const all = [...roads, ...rails].sort((p, q) => p.s0 - q.s0);
    if (!all.length) { plain(); continue; }
    // walk nodes at the ends: behind the kerb, halfway where the next crossing begins closer
    // (a wider step back at the reservation: the lanes there run close to its edge)
    const wait = (s, dir) => { const q = at(clamp(s + dir * 0.3, 0, L)); return shape.at(q[0], q[1]) === 'rail' ? 0.8 : KERB_WAIT; };
    all.forEach((v, i) => {
      const before = i ? all[i - 1].s1 : 0, after = i + 1 < all.length ? all[i + 1].s0 : L;
      v.k0 = v.s0; v.k1 = v.s1;
      v.n0 = i && v.s0 - before < (v.rail || all[i - 1].rail ? 1.3 : 2 * KERB_WAIT + 0.4) ? all[i - 1].n1 : Math.max(before, v.s0 - (v.rail ? KERB_WAIT : wait(v.s0, -1)));
      v.n1 = i + 1 < all.length && after - v.s1 < (v.rail || all[i + 1].rail ? 1.3 : 2 * KERB_WAIT + 0.4) ? Math.max(v.n0, (v.s1 + after) / 2) : Math.min(after, v.s1 + (v.rail ? KERB_WAIT : wait(v.s1, 1)));
    });
    const made = new Map(); // rounded chain distance -> node
    const nodeAt = (s) => {
      for (let i = 0; i < c.length; i++) if (Math.abs(c[i] - s) < 0.3) return ids[i];
      const key = Math.round(s * 20); if (made.has(key)) return made.get(key);
      const q = at(s), id = W.nodes.length; W.nodes.push({ x: q[0], z: q[1], layer }); made.set(key, id); return id;
    };
    const walkTo = (s0, n0, s1, n1) => { // the plain walk from s0 to s1
      let n = n0, i = edgeAt(s0 + 1e-6);
      for (; i < list.length; i++) {
        const last = c[i + 1] >= s1 - 0.3 || i === list.length - 1, m = last ? n1 : ids[i + 1];
        if (c[i + 1] < s0 + 0.3 && !last) continue;
        if (m !== n) out.push({ ...list[i], a: n, b: m }); n = m;
        if (last) break;
      }
    };
    let pS = 0, pN = ids[0];
    for (const v of all) {
      if (v.n1 - v.n0 < 0.05) continue;
      const n0 = v.n0 <= pS + 0.05 ? pN : nodeAt(v.n0), n1 = nodeAt(v.n1);
      if (n0 !== pN) walkTo(pS, pN, v.n0, n0);
      if (n1 === n0) { pN = n1; pS = v.n1; continue; }
      const e = list[edgeAt((v.s0 + v.s1) / 2)];
      // straight over: the mapped way's points on the road are only its joint with the street
      const A = P(n0), Z = P(n1), LL = dist(A, Z) || 1, ux = (Z[0] - A[0]) / LL, uz = (Z[1] - A[1]) / LL;
      const inner = []; let dev = 0;
      for (let i = 1; i + 1 < ids.length; i++) if (c[i] > v.n0 + 0.3 && c[i] < v.n1 - 0.3 && ids[i] !== n0 && ids[i] !== n1) { const q = pts[i]; dev = Math.max(dev, Math.abs((q[0] - A[0]) * -uz + (q[1] - A[1]) * ux)); inner.push(i); }
      const straight = dev < BEND;
      const keep = inner.filter((i) => !straight || adj[ids[i]].length > 2);
      if (straight) for (const i of keep) { const q = pts[i], t = (q[0] - A[0]) * ux + (q[1] - A[1]) * uz; W.nodes[ids[i]].x = A[0] + ux * t; W.nodes[ids[i]].z = A[1] + uz * t; }
      let xw = -1;
      if (!v.rail) {
        const whole = v.s0 > 0.01 && v.s1 < L - 0.01; // both ends reach a kerb
        if (e.kind === 'path' && straight && whole) {
          xw = crosswalks.length;
          const pt = (s) => { const q = at(s), t = (q[0] - A[0]) * ux + (q[1] - A[1]) * uz; return [A[0] + ux * t, A[1] + uz * t]; };
          crosswalks.push({ a: pt(v.s0), b: pt(v.s1), w: Math.max(e.w >= 2.5 ? e.w : 3, ...list.filter((x) => x.rankX === 3).map((x) => x.w)), layer, rank: Math.max(...list.filter((x, i) => c[i + 1] > v.s0 && c[i] < v.s1).map((x) => x.rankX)), crossings: [] });
        } else if (e.kind === 'path') { if (!straight) bent++; else open++; }
      }
      const seq = [[v.n0, n0], ...keep.map((i) => [c[i], ids[i]]), [v.n1, n1]];
      for (let k = 0; k + 1 < seq.length; k++) {
        const [s0, m0] = seq[k], [s1, m1] = seq[k + 1]; if (m0 === m1) continue;
        const cid = crossings.length;
        const hits = v.hits.filter((h) => h.s >= s0 && (h.s < s1 || k + 2 === seq.length));
        crossings.push({ id: cid, wa: m0, wb: m1, hits, rail: v.rail, w: e.w >= 2.5 ? e.w : 3, walk: true, layer, mapped: e.kind === 'path', xw });
        out.push({ ...e, a: m0, b: m1, kind: 'crossing', crossing: cid });
      }
      pN = n1; pS = v.n1;
    }
    if (pS < L - 0.05 && pN !== ids[ids.length - 1]) walkTo(pS, pN, L, ids[ids.length - 1]);
  }
  W.edges = out.filter((e) => e.a !== e.b);
  console.log(`crosswalks: ${crosswalks.length} kerb to kerb; not marked: ${bent} that bend on the road, ${open} that end on it`);
}

// ---- plazas: link loose ends across open plazas -------------------------------------------------
function pointInRing(x, z, r) {
  let inside = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const xi = r[i], zi = r[i + 1], xj = r[j], zj = r[j + 1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
function walkDegrees() { const d = new Uint16Array(W.nodes.length); for (const e of W.edges) { d[e.a]++; d[e.b]++; } return d; }
{
  const deg = walkDegrees();
  const ng = new Grid(10); W.nodes.forEach((n, i) => ng.add(i, n.x, n.z, n.x, n.z));
  let added = 0;
  const has = new Set(W.edges.map((e) => (e.a < e.b ? `${e.a},${e.b}` : `${e.b},${e.a}`)));
  for (const poly of ground.areas.plaza) {
    const r = poly[0];
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); }
    const inPlaza = (x, z) => pointInRing(x, z, r) && !poly.slice(1).some((h) => pointInRing(x, z, h));
    const ids = ng.query(x0, z0, x1, z1).filter((i) => deg[i] > 0 && W.nodes[i].layer === 0 && inPlaza(W.nodes[i].x, W.nodes[i].z));
    for (const i of ids) {
      if (deg[i] !== 1) continue;
      const n = W.nodes[i];
      const cand = ids.filter((j) => j !== i).map((j) => ({ j, d: Math.hypot(W.nodes[j].x - n.x, W.nodes[j].z - n.z) })).sort((p, q) => p.d - q.d).slice(0, 3);
      for (const { j, d } of cand) {
        if (d > 60) break;
        const key = i < j ? `${i},${j}` : `${j},${i}`;
        if (has.has(key)) continue;
        const m = W.nodes[j];
        let ok = true;
        for (let s = 1; s < d; s += 1.5) { const x = n.x + ((m.x - n.x) * s) / d, z = n.z + ((m.z - n.z) * s) / d; if (!inPlaza(x, z) || inBuilding(x, z)) { ok = false; break; } }
        if (!ok) continue;
        has.add(key); W.edges.push({ a: i, b: j, kind: 'plaza', layer: 0, w: 2 }); added++;
      }
    }
  }
  console.log(`walk: ${added} plaza links`);
}
// ---- islands: link small components to the main one, drop what cannot be linked ----------------
function walkComponents() {
  const adj = W.nodes.map(() => []);
  W.edges.forEach((e, i) => { adj[e.a].push(i); adj[e.b].push(i); });
  const comp = new Int32Array(W.nodes.length).fill(-1);
  const sizes = [];
  for (let s = 0; s < W.nodes.length; s++) {
    if (comp[s] >= 0 || !adj[s].length) continue;
    const id = sizes.length; let ne = 0; comp[s] = id; const st = [s];
    while (st.length) { const v = st.pop(); for (const ei of adj[v]) { ne++; const e = W.edges[ei]; const o = e.a === v ? e.b : e.a; if (comp[o] < 0) { comp[o] = id; st.push(o); } } }
    sizes.push(ne / 2);
  }
  return { comp, sizes, adj };
}
{
  for (let round = 0; round < 3; round++) {
    const { comp, sizes } = walkComponents();
    const main = sizes.indexOf(Math.max(...sizes));
    const ng = new Grid(10);
    W.nodes.forEach((n, i) => { if (comp[i] === main) ng.add(i, n.x, n.z, n.x, n.z); });
    const best = new Map();
    W.nodes.forEach((n, i) => {
      const c = comp[i]; if (c < 0 || c === main) return;
      for (const j of ng.query(n.x - 8, n.z - 8, n.x + 8, n.z + 8)) {
        const m = W.nodes[j]; if (m.layer !== n.layer) continue;
        const d = Math.hypot(m.x - n.x, m.z - n.z);
        if (d > 8) continue;
        const b = best.get(c);
        if (!b || d < b.d) best.set(c, { i, j, d });
      }
    });
    let linked = 0;
    for (const [, b] of [...best.entries()].sort((p, q) => p[0] - q[0])) {
      const n = W.nodes[b.i], m = W.nodes[b.j];
      if (insideLen([[n.x, n.z], [m.x, m.z]]) >= 1) continue;
      W.edges.push({ a: b.i, b: b.j, kind: 'path', layer: n.layer, w: 2 }); linked++;
    }
    if (!linked) break;
  }
  const { comp, sizes } = walkComponents();
  const before = W.edges.length;
  W.edges = W.edges.filter((e) => sizes[comp[e.a]] >= 6);
  console.log(`walk: ${before - W.edges.length} edges in unlinkable islands dropped`);
}
// long straight walk edges get nodes at most 20 m apart: a walker who has to find its way back to
// the network looks for a node it can reach without crossing a road, and a sidewalk whose nodes are
// 100 m apart leaves none within reach (it then went for a platform node across the road)
{
  let split = 0;
  const out = [];
  for (const e of W.edges) {
    const A = W.nodes[e.a], Bn = W.nodes[e.b], L = Math.hypot(Bn.x - A.x, Bn.z - A.z);
    if (e.kind === 'crossing' || L <= 30) { out.push(e); continue; }
    const n = Math.ceil(L / 20);
    let prev = e.a;
    for (let k = 1; k <= n; k++) {
      let v = e.b;
      if (k < n) { v = W.nodes.length; W.nodes.push({ x: A.x + ((Bn.x - A.x) * k) / n, z: A.z + ((Bn.z - A.z) * k) / n, layer: A.layer ?? e.layer }); }
      out.push({ ...e, a: prev, b: v }); prev = v;
    }
    split++;
  }
  W.edges = out;
  console.log(`walk: ${split} long edges given nodes every 20 m`);
}
// renumber walk nodes and crossings (drop unused)
{
  const used = new Int32Array(W.nodes.length).fill(-1);
  const nn = [];
  for (const e of W.edges) for (const k of ['a', 'b']) { if (used[e[k]] < 0) { used[e[k]] = nn.length; nn.push(W.nodes[e[k]]); } e[k] = used[e[k]]; }
  W.nodes = nn;
  const cmap = new Map(); const nc = [];
  for (const e of W.edges) if (e.kind === 'crossing') {
    const c = crossings[e.crossing]; const id = nc.length; cmap.set(e.crossing, id);
    nc.push({ ...c, id, wa: e.a, wb: e.b }); e.crossing = id;
  }
  crossings.length = 0; crossings.push(...nc);
}

{
  // the busy crossing: the Comm Ave junction nearest the given point
  let best = null;
  for (const n of nodes) if (n.kind === 'junction' && n.edges.some((ei) => edges[ei].attrs.main) && n.edges.some((ei) => !edges[ei].attrs.main && edges[ei].attrs.cls !== 'service')) {
    const d = Math.hypot(n.x - busyXY[0], n.z - busyXY[1]); if (!best || d < best.d) best = { d, n };
  }
  if (best && best.d < 100) { best.n.busy = true; busyXY[0] = best.n.x; busyXY[1] = best.n.z; console.log(`busy crossing junction ${best.d.toFixed(0)} m from the given point`); }
}
// =================================================================================================
// 4. crossings vs junctions: push stop lines back, or split the road mid-block
// =================================================================================================
{
  const splits = new Map(); // edge -> [pos]
  for (const c of crossings) {
    const a = W.nodes[c.wa], b = W.nodes[c.wb];
    const cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2;
    c.x = cx; c.z = cz;
    if (Math.hypot(cx - busyXY[0], cz - busyXY[1]) < 30) { c.busy = true; c.w = Math.max(c.w, WIDE_CROSSING_W); }
    for (const h of c.hits) {
      const e = h.e; if (e.dead) continue;
      const L = polyLen(e.pts);
      const halfW = c.w / 2 + 0.8;
      const na = nodes[e.a], nb = nodes[e.b];
      // near a junction: the stop line goes before the crosswalk, or (no room for that) the
      // crosswalk lies inside the junction box and its stop lines protect it
      if (na.kind === 'junction' && h.pos < e.sa + XING_ZONE) { if (h.pos + halfW < L * 0.6) e.sa = Math.max(e.sa, h.pos + halfW); h.node = e.a; continue; }
      if (nb.kind === 'junction' && L - h.pos < e.sb + XING_ZONE) { if (L - h.pos + halfW < L * 0.6) e.sb = Math.max(e.sb, L - h.pos + halfW); h.node = e.b; continue; }
      if (!splits.has(e)) splits.set(e, []);
      splits.get(e).push({ pos: h.pos, c, h });
    }
  }
  for (const [e, list] of splits) {
    list.sort((p, q) => p.pos - q.pos);
    const clusters = [];
    for (const it of list) { const last = clusters[clusters.length - 1]; if (last && it.pos - last.pos < 6) last.items.push(it); else clusters.push({ pos: it.pos, items: [it] }); }
    const ids = splitEdge(e, clusters.map((c) => c.pos), 'xing');
    // clusters too near an end were not split: let them belong to that end
    const L = polyLen(e.pts);
    let k = 0;
    for (const cl of clusters) {
      if (cl.pos > 0.5 && cl.pos < L - 0.5) { for (const it of cl.items) it.h.node = ids[k]; k++; }
      else for (const it of cl.items) it.h.node = cl.pos <= 0.5 ? e.a : e.b;
    }
  }
  // the split pieces inherit setbacks from the old edge's ends
  for (const e of edges) if (!e.dead && e.sa == null) e.sa = 0;
  const old = edges.filter((e) => e.dead);
  for (const o of old) {
    for (const p of edges) {
      if (p.dead || p.attrs !== o.attrs) continue;
      if (p.sa == null) p.sa = 0; if (p.sb == null) p.sb = 0;
      if (p.a === o.a) p.sa = o.sa; if (p.b === o.b) p.sb = o.sb;
    }
  }
  compact();
  for (const e of edges) { e.sa ??= 0; e.sb ??= 0; if (nodes[e.a].kind !== 'junction' && nodes[e.a].kind !== 'joint') e.sa = 0; if (nodes[e.b].kind !== 'junction' && nodes[e.b].kind !== 'joint') e.sb = 0; }
  for (const c of crossings) c.nodes = [...new Set(c.hits.map((h) => h.node).filter((n) => n != null))];
}
// road-rail crossings (vehicles crossing the reservation) as crossing records too: the band across
// the reservation along the road, and the junctions whose stop lines hold traffic for trains
for (const e of edges) {
  for (const r of railEdgeHits(e)) {
    const id = crossings.length;
    const d = dirAt(e.pts, r.pos);
    const ja = junctionBeyond(e, e.a), jb = junctionBeyond(e, e.b);
    crossings.push({ id, walk: false, rail: r, x: r.x, z: r.z, ax: r.x - d[0] * r.half, az: r.z - d[1] * r.half, bx: r.x + d[0] * r.half, bz: r.z + d[1] * r.half, w: e.attrs.w, nodes: [ja, jb].filter((n) => n != null), hits: [], layer: r.layer });
  }
}

// where a junction was folded together (or two ways meet askew) the first metres of a lane can miss
// the drawn carriageway: the lane starts, or stops, where it lies on it
{
  let n = 0;
  for (const e of edges) {
    if (e.attrs.cls === 'service') continue;
    const L = polyLen(e.pts), c = cumOf(e.pts), { fwd, bwd, lw } = laneOffsets(e), offs = [...fwd, ...bwd.map((o) => -o)];
    if (!offs.length) continue;
    const outer = [Math.min(...offs) - lw / 2 + 0.5, Math.max(...offs) + lw / 2 - 0.5];
    const lies = (s0) => { const q = pointAt(e.pts, s0, c), r = right(dirAt(e.pts, s0, c)); return outer.every((o) => { const x = q[0] + r[0] * o, z = q[1] + r[1] * o; return shape.at(x, z) !== 'walk'; }); };
    for (const [end, node] of [['sa', e.a], ['sb', e.b]]) {
      if (nodes[node].kind !== 'junction') continue;
      const at = (v) => (end === 'sa' ? v : L - v);
      if (lies(at(e[end]))) continue;
      for (let v = e[end] + 0.5; v < Math.min(e[end] + 25, L * 0.45); v += 0.5) if (lies(at(v))) { e[end] = v + 0.5; n++; break; }
    }
  }
  console.log(`lanes: ${n} ends moved back on to the drawn carriageway`);
}
// clamp setbacks so every lane keeps some length (3 m where the edge allows it)
for (const e of edges) {
  const L = polyLen(e.pts), keep = L > 6 ? 3 : 1;
  if (e.sa + e.sb > L - keep) { const k = Math.max(0, L - keep) / (e.sa + e.sb); e.sa *= k; e.sb *= k; }
}

// =================================================================================================
// 5. lanes
// =================================================================================================
const lanes = []; // { id, kind, pts, from, to, speed, width, cls, layer, edge, dir, idx, off, next:[], ... }
/** The Comm Ave bike facility row for a main edge (see BIKE_PLAN), or null. */
function bikePlanFor(e) {
  if (!e.attrs.main) return null;
  if (e._plan !== undefined) return e._plan;
  const L = polyLen(e.pts), m = pointAt(e.pts, L / 2);
  const { s } = T.project(m[0], m[1]);
  const q = T.at(s);
  const side = (m[0] - q.x) * q.ox + (m[1] - q.z) * q.oz > 0 ? 'N' : 'S';
  return (e._plan = BIKE_PLAN.find((r) => r.side.includes(side) && s >= r.s0 && s < r.s1) ?? null);
}
/**
 * Comm Ave: metres kept free of travel lanes at the kerb for the parked cars and (painted lane) the
 * bike lane, as far as the carriageway is wide enough to keep travel lanes 2.9 m wide.
 */
function mainReserve(e) {
  const plan = bikePlanFor(e);
  if (!plan) return 0;
  const n = (e.attrs.F && e.attrs.B) ? Math.max(e.attrs.F, e.attrs.B) : e.attrs.F + e.attrs.B;
  const half = e.attrs.F && e.attrs.B ? e.attrs.w / 2 : e.attrs.w;
  // with a painted lane the kerb strip holds the painted lane and the parked cars
  // (by the row at the edge's middle: the travel lanes stay as the traffic agent tuned them)
  const painted = plan.kind === 'lane';
  return clamp(half - n * (painted ? TRAVEL_MIN_PAINTED : 2.9), 0, MAIN_PARKING + (painted ? BIKE_LANE_W : 0));
}
function laneOffsets(e) {
  const a = e.attrs, w = a.w, F = a.F, Bk = a.B;
  let bikeR = a.cycR === 'lane' ? 1.6 : 0, bikeL = a.cycL === 'lane' ? 1.6 : 0;
  const plan = bikePlanFor(e);
  if (plan) bikeR = bikeL = mainReserve(e); // parked cars (+ the painted lane) at the kerb
  const fwd = [], bwd = [];
  let lw;
  if (a.sec) { // measured in from the two kerbs (crossSections below)
    const { R, L } = a.sec; lw = a.sec.lw;
    for (let i = 0; i < F; i++) fwd.push(w / 2 - R.used - (i + 0.5) * lw);
    for (let i = 0; i < Bk; i++) bwd.push(w / 2 - L.used - (i + 0.5) * lw);
    return { fwd, bwd, lw };
  }
  if (F > 0 && Bk > 0) {
    // a narrow two-way street still keeps opposing traffic apart: lanes at least 2.8 m (service 2.4)
    // (and at least 2.6 m where the city's kerbs leave no more beside two bicycle lanes: the bridge's approach)
    const minW = a.cls === 'service' ? 2.4 : bikeR && bikeL && !plan ? clamp((w - bikeR - bikeL) / (F + Bk), 2.6, 2.8) : 2.8;
    // the line between the two directions: the middle, but beside parked cars, or with more lanes
    // one way than the other, where the lanes still fit between the kerbs. (m right of the centre)
    const p = a.park, pR = p?.R ?? 0, pL = p?.L ?? 0;
    let mid = (pL - pR) / 2;
    if (!p && F !== Bk) {
      const each = clamp((w - bikeR - bikeL) / (F + Bk), minW, 3.3), hi = w / 2 - bikeR - F * each, lo = -w / 2 + bikeL + Bk * each; // mid at most hi: the forward lanes fit; at least lo: the others do
      mid = hi < 0 ? Math.max(hi, lo) : lo > 0 ? Math.min(lo, hi) : 0;
    }
    const lwF = clamp((w / 2 - mid - bikeR - pR) / F, minW, 3.3), lwB = clamp((w / 2 + mid - bikeL - pL) / Bk, minW, 3.3);
    for (let i = 0; i < F; i++) fwd.push(mid + (F - 1 - i + 0.5) * lwF);
    for (let i = 0; i < Bk; i++) bwd.push(-mid + (Bk - 1 - i + 0.5) * lwB);
    lw = Math.min(lwF, lwB);
  } else {
    const n = F || Bk, bike = F ? bikeR : bikeL;
    lw = clamp((w - bike) / n, 2.3, 3.4);
    const c = -bike / 2;
    const arr = F ? fwd : bwd;
if (a.park || (a.cycL === 'contra' && F)) { // from the right: parked cars, the lanes, the bicycle lane against them, parked cars
      const R = a.park?.R ?? 0, rest = w - R - (a.park?.L ?? 0) - (a.cycL === 'contra' ? CONTRA : 0) - 0.05;
      lw = clamp(rest / n, 2.6, 3.2); for (let i = 0; i < n; i++) arr.push(w / 2 - R - (i + 0.5) * lw);
    }
    else if (a.fit) { lw = a.fit.lw; for (let i = 0; i < n; i++) arr.push(a.fit.kerb - (i + 0.5) * lw); } // (see fitBesideReservation)
    else for (let i = 0; i < n; i++) arr.push(c + ((n - 1) / 2) * lw - i * lw);
  }
  return { fwd, bwd, lw };
}
/** The turn marks of n lanes, for n2 of them: what is given up comes out of the largest group marked alike. */
function fewerTurns(t, n, n2) {
  if (!t || t.length !== n) return t;
  t = t.slice();
  while (t.length > n2) {
    const key = (x) => [...x].sort().join(''), count = new Map();
    for (const x of t) count.set(key(x), (count.get(key(x)) ?? 0) + 1);
    let best = null; // the largest group; of two alike, the one that is not the through lanes
    for (const [k, v] of count) if (!best || v > best[1] || (v === best[1] && best[0] === 's')) best = [k, v];
    t.splice(t.map(key).lastIndexOf(best[0]), 1);
  }
  return t;
}
/**
 * A two-way street the map gives more lanes than there is room for between its true kerbs (three lanes and a bicycle
 * lane on 7.9 m): the outer lane lay on the sidewalk. The direction with more lanes gives one up.
 */
function fitBetweenKerbs() {
  for (const e of edges) {
    const a = e.attrs;
    if (e.dead || a.main || a.cls === 'service' || !a.F || !a.B || (RANK[a.cls] ?? 0) >= 9) continue;
    const bikes = (a.cycL === 'lane' ? 1.6 : 0) + (a.cycR === 'lane' ? 1.6 : 0), lane = bikes > 3 ? 2.6 : 2.8; let { F, B: K } = a; // (as laneOffsets)
    while (F + K > 2 && (F + K) * lane + bikes > a.w + 0.4 && F !== K) { if (F > K) F--; else K--; }
    if (F === a.F && K === a.B) continue;
    const m = pointAt(e.pts, polyLen(e.pts) / 2);
    console.log(`kerbs: ${a.cls} ${a.name ?? ''} @${m[0].toFixed(0)},${m[1].toFixed(0)} is ${a.w} m wide: ${a.F} + ${a.B} lanes -> ${F} + ${K}`);
    // turnB is for the lanes that arrive at the end b (with the line), turnA for those that arrive at a
    e.attrs = { ...a, F, B: K, turnB: fewerTurns(a.turnB, a.F, F), turnA: fewerTurns(a.turnA, a.B, K) };
  }
}
fitBetweenKerbs();
/**
 * A one-way carriageway beside the reservation: its lanes are laid out about the mapped centre
 * line, and where the road flares into turn lanes that put the inside lane on the track bed. A
 * queue stood on the rails, through the fence, on the approach to the bridge junction. Keep the
 * kerb-side edge where it is and fit the lanes between it and the fence: narrower lanes first (to
 * 2.6 m), then fewer. A lane given up comes out of the largest group of lanes marked alike.
 */
function fitBesideReservation() {
  const CLEAR = 0.9, MIN_W = 2.6; // half a car between a lane's centre line and the fence
  const o = {};
  for (const e of edges) {
    const a = e.attrs;
    if (e.dead || a.fit || (a.F > 0) === (a.B > 0) || (RANK[a.cls] ?? 0) >= 9) continue;
    const n = a.F || a.B;
    const { fwd, bwd, lw } = laneOffsets(e);
    const arr = a.F ? fwd : bwd, kerb = arr[0] + lw / 2;
    const pts = a.F ? e.pts : e.pts.slice().reverse();
    const c = cumOf(pts), L = c[c.length - 1];
    let lim = -Infinity;
    for (let d = 0; d <= L; d += 3) {
      const p = pointAt(pts, d, c), dir = dirAt(pts, d), s = T.project(p[0], p[1]).s;
      if (s < T.D.cutLength || s > T.length - 1) continue;
      const q = T.at(s, o);
      // (beside the tracks, within 6 degrees: a road swinging in to cross them is not this case)
      if ((q.layer ?? 0) !== a.layer || Math.abs(dir[0] * q.tz - dir[1] * q.tx) > 0.1) continue;
      const r = right(dir), off = (q.x - p[0]) * r[0] + (q.z - p[1]) * r[1]; // the track centre, to the right of travel
      if (off > 0 || off < -14) continue;
      lim = Math.max(lim, off + q.h + T.D.fenceOffset + CLEAR);
    }
    if (arr[n - 1] >= lim - 0.05) continue;
    let n2 = n, lw2 = lw;
    for (; n2 >= 1; n2--) { lw2 = Math.min(lw, (kerb - lim) / (n2 - 0.5)); if (lw2 >= MIN_W || n2 === 1) break; }
    lw2 = Math.max(lw2, 2.5);
    e.attrs = { ...a, [a.F ? 'F' : 'B']: n2, fit: { lw: lw2, kerb }, turnA: fewerTurns(a.turnA, n, n2), turnB: fewerTurns(a.turnB, n, n2) };
    const m = pointAt(pts, L / 2, c);
    console.log(`reservation: ${a.cls} @${m[0].toFixed(0)},${m[1].toFixed(0)} (${L.toFixed(0)} m) had its inside lane ${(lim - CLEAR - (arr[n - 1] - lw / 2)).toFixed(1)} m into the track bed: ${n} lanes of ${lw.toFixed(2)} m -> ${n2} of ${lw2.toFixed(2)} m`);
  }
}
fitBesideReservation();

/**
 * Residential streets: cars park along one kerb where the drawn carriageway holds them beside the
 * travel lanes, and nowhere else. One-way streets: on the right. Two-way ones: on the side that
 * looks north or west, so that it stays the same along a street.
 */
const HOME_PARKING = 2.1, HOME_LANE = 2.95; // m: the strip, and the travel lane that has to be left
{
  let km = 0, none = 0, both = 0;
  for (const e of edges) {
    const a = e.attrs;
    if (a.main || a.layer || a.cycL === 'lane' || a.cycR === 'lane' || a.fit || MARKS.NO_PARKING_STREETS.includes(a.name) || (a.cls !== 'residential' && !((a.pkL || a.pkR) && ['tertiary', 'unclassified', 'secondary', 'trunk'].includes(a.cls)))) continue;
    const L = polyLen(e.pts), n = a.F + a.B, need = n * HOME_LANE + (a.cycL === 'contra' ? CONTRA : 0);
    // which kerbs may have cars: what the map says; on a residential street it says nothing of, both
    const say = (v) => v ?? a.cls === 'residential';
    let R = say(a.pkR), Lf = say(a.pkL); const two = a.F > 0 && a.B > 0;
    if (n > 2 || (two && a.F !== a.B)) { none += L; continue; }
    const rows = Math.floor((a.w - need + 0.01) / HOME_PARKING);
    if (rows < 1) R = Lf = false;
    else if (rows < 2 && R && Lf) { const m = dirAt(e.pts, L / 2), r = right(m), side = two ? (Math.abs(r[1]) > 0.3 ? r[1] < 0 : r[0] < 0) : true; R = side; Lf = !side; }
    if (!R && !Lf) { none += L; continue; }
    e.attrs = { ...a, park: { R: R ? HOME_PARKING : 0, L: Lf ? HOME_PARKING : 0 } }; km += L; both += R && Lf ? L : 0;
  }
  console.log(`residential parking: ${(km / 1000).toFixed(1)} km of street with room for a row of cars (${(both / 1000).toFixed(1)} on both sides), ${(none / 1000).toFixed(1)} km without`);
}

/**
 * The other streets, laid out from both kerbs inwards as the map and the studies describe them: a painted
 * bicycle lane (outside the parked cars where the map calls it a track, inside them where it calls it a lane),
 * its hatched buffer, the parked cars, then the travel lanes. What is left over in the middle of a two-way
 * street, or on the left of a one-way one, is hatched. a.sec = { R, L: { used, park, bike, strips }, lw,
 * middle: [r0, r1] | null } (m right of the street's centre line; `used` m from that kerb to the first lane,
 * park = [from, to], bike = the middle of the lane, both m from that kerb).
 */
const SEC = { bike: 1.62, buffer: 0.9, park: 2.1, lane: 2.95, roomy: 3.2, most: 3.5, hatch: 0.9 };
{
  let n0 = 0, km = 0; const roomy = [];
  for (const e of edges) {
    const a = e.attrs, n = a.F + a.B, two = a.F > 0 && a.B > 0, L = polyLen(e.pts);
    if (a.main || a.green || a.fit || a.park || !n || a.cycL === 'contra' || /^(service|motorway)/.test(a.cls) || /_link$/.test(a.cls)) continue;
    // a cycle way that is mapped by itself and lies off the carriageway needs nothing here
    const apart = (S) => { const m = pointAt(e.pts, L / 2), d = right(dirAt(e.pts, L / 2)), sg = S === 'R' ? 1 : -1; return ground.paths.some((q) => q.k === 'c' && (() => { for (let i = 0; i + 3 < q.pts.length; i += 2) { const r = projSeg(m, [q.pts[i], q.pts[i + 1]], [q.pts[i + 2], q.pts[i + 3]]); if (r.d > a.w / 2 - 0.3 && r.d < a.w / 2 + 5 && ((r.x - m[0]) * d[0] + (r.z - m[1]) * d[1]) * sg > 0) return true; } return false; })()); };
    const say = (v) => (a.layer || MARKS.NO_PARKING_STREETS.includes(a.name) ? false : v ?? (a.cls === 'residential' ? true : null));
    const side = {};
    for (const S of ['R', 'L']) {
      const c = a[`cyc${S}`], bike = c === 'lane' || (c === 'sep' && !apart(S));
      side[S] = { bike: bike ? SEC.bike : 0, outer: c === 'sep', buf: bike && a[`buf${S}`] ? SEC.buffer : 0, park: say(a[`pk${S}`]) ? SEC.park : 0, hatch: 0 };
    }
    // (a street that is mapped as two one-way halves has a kerb on one side only: nothing stands in its middle)
    const d0 = dirAt(e.pts, L / 2), r0 = right(d0), kerb = (sg) => [0.25, 0.5, 0.75].filter((f) => { const q = pointAt(e.pts, L * f), y = (a.w / 2 + 0.7) * sg; return shape.at(q[0] + r0[0] * y, q[1] + r0[1] * y) !== 'street'; }).length >= 2;
    for (const [S, sg] of [['R', 1], ['L', -1]]) if (!two && !kerb(sg)) Object.assign(side[S], { bike: 0, buf: 0, park: 0 });
    const hatched = MARKS.KERB_HATCH.find((h) => h.name === a.name);
    if (hatched) { const r = right(dirAt(e.pts, L / 2)); if (Math.abs(r[1]) > 0.7) side[(r[1] > 0) === (hatched.side === 'S') ? 'R' : 'L'].hatch = hatched.width; }
    const used = (S) => side[S].bike + side[S].buf + side[S].park + side[S].hatch, free = (lane) => a.w - used('R') - used('L') - n * lane;
    // too much for the street: narrower buffers, then the cars on the left, the cars on the right
    for (const S of ['R', 'L']) if (free(SEC.lane) < 0 && side[S].buf) side[S].buf = 0.6;
    for (const S of a.F ? ['L', 'R'] : ['R', 'L']) if (free(SEC.lane) < 0) side[S].park = 0;
    for (const S of ['R', 'L']) if (free(SEC.lane) < 0) side[S].buf = 0;
    if (free(2.8) < 0) continue;
    // room for a row of cars at a kerb where the map does not forbid it is where people park
    if (n <= (two ? 2 : 1) && !a.layer && !/^(primary|trunk)/.test(a.cls) && !MARKS.NO_PARKING_STREETS.includes(a.name)) for (const [S, sg] of a.F ? [['R', 1], ['L', -1]] : [['L', -1], ['R', 1]]) {
      if (side[S].park || side[S].hatch || side[S].outer || a[`pk${S}`] != null || free(SEC.roomy) < SEC.park || (!two && !kerb(sg))) continue;
      side[S].park = SEC.park; roomy.push(`${a.name || a.cls} ${S} ${L.toFixed(0)}`);
    }
    if (!used('R') && !used('L') && free(SEC.most) < (two ? SEC.hatch : 1.6)) continue; // nothing to lay out
    let lw = Math.min(SEC.most, (a.w - used('R') - used('L')) / n), left = free(lw), middle = null;
    // more than one lane each way: the rest is hatched, in the middle or on the left of a one-way street. One lane
    // each way: the lanes lie along the double line in the middle, one-way with one lane: in the middle of what is free
    const own = a.F ? 'R' : 'L', kerbRoom = { R: 0, L: 0 };
    if (left < SEC.hatch) { lw += left / n; } else if (two && n > 2) middle = 'median'; else if (two) kerbRoom.R = kerbRoom.L = left / 2; else if (n === 1) kerbRoom[own] = left / 2;
    else { if (!side[own].bike && !side[own].park && left > SEC.park + SEC.hatch) { kerbRoom[own] = SEC.park; left -= SEC.park; } if (left > 1.4) middle = 'gore'; else kerbRoom[own] += left / 2; }
    lw = Math.round(lw * 100) / 100;
    const at = (S) => { // from the kerb inwards
      const v = side[S], o = { used: used(S) + kerbRoom[S], room: kerbRoom[S] >= SEC.park, park: null, bike: null, strips: [] }; let y = 0;
      const put = (k) => { const w = v[k]; if (!w) return; if (k === 'park') o.park = [y, y + w]; else if (k === 'bike') o.bike = y + w / 2; else o.strips.push([y, y + w, k === 'hatch' ? 'kerb' : 'buffer']); y += w; };
      for (const k of v.outer ? ['hatch', 'bike', 'buf', 'park'] : ['hatch', 'park', 'bike', 'buf']) put(k);
      return o;
    };
    const R = at('R'), Lf = at('L');
    e.attrs = { ...a, sec: { R, L: Lf, lw, middle: middle && (two ? [-a.w / 2 + Lf.used + a.B * lw, a.w / 2 - R.used - a.F * lw] : a.F ? [-a.w / 2 + Lf.used, a.w / 2 - R.used - n * lw] : [-a.w / 2 + Lf.used + n * lw, a.w / 2 - R.used]), kind: middle } };
    n0++; km += L;
  }
  console.log(`cross-sections: ${n0} street pieces laid out from their kerbs, ${(km / 1000).toFixed(1)} km; cars at a kerb the map says nothing of: ${roomy.join(', ') || 'none'}`);
}

const edgeLanes = new Map(); // edge id -> { fwd: [laneId by idx], bwd: [...] }
for (const e of edges) {
  const L = polyLen(e.pts), c = cumOf(e.pts);
  const centre = subPoly(e.pts, e.sa, L - e.sb, c);
  const { fwd, bwd, lw } = laneOffsets(e);
  const rec = { fwd: [], bwd: [] };
  const mk = (pts, dir, idx, off) => {
    const id = lanes.length;
    lanes.push({
      id, kind: 'lane', pts, from: dir > 0 ? e.a : e.b, to: dir > 0 ? e.b : e.a, speed: e.attrs.speed, width: lw,
      cls: e.attrs.cls, rank: e.attrs.rank, layer: e.attrs.layer, edge: e.id, dir, idx, off, next: [], main: e.attrs.main,
      bikeOk: BIKE_OK.has(e.attrs.cls), bus: false,
    });
    return id;
  };
  fwd.forEach((off, i) => rec.fwd.push(mk(offsetPoly(centre, off), 1, i, off)));
  const rc = centre.slice().reverse();
  bwd.forEach((off, i) => rec.bwd.push(mk(offsetPoly(rc, off), -1, i, off)));
  edgeLanes.set(e.id, rec);
}
const lenOf = (l) => polyLen(l.pts);
// approach direction: from 3 m (or half the lane) before the end to the end (tools/test_roadnet.mjs uses the same)
const endDir = (l) => { const L = lenOf(l); const a = pointAt(l.pts, L - Math.min(3, L / 2)), b = l.pts[l.pts.length - 1]; const d = dist(a, b) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
const startDir = (l) => { const L = lenOf(l); return dirAt(l.pts, Math.min(2, L / 3)); };
// approaches and exits at each node
const arrivals = new Map(), departures = new Map(); // node -> [{edge, lanes: [ids by idx]}]
for (const e of edges) {
  const r = edgeLanes.get(e.id);
  const push = (m, n, list) => { if (!list.length) return; if (!m.has(n)) m.set(n, []); m.get(n).push({ edge: e, lanes: list }); };
  push(arrivals, e.b, r.fwd); push(departures, e.a, r.fwd);
  push(arrivals, e.a, r.bwd); push(departures, e.b, r.bwd);
}
let nConnectors = 0;
/** turn:lanes of the lanes of `rec` (an arrivals/departures entry) where they reach `nodeId`, or null. */
function turnLanesAt(rec, nodeId) {
  const e = rec.edge, fwd = lanes[rec.lanes[0]].dir > 0;
  if ((fwd ? e.b : e.a) !== nodeId) return null;
  const t = fwd ? e.attrs.turnB : e.attrs.turnA;
  return t && t.length === rec.lanes.length ? t : null;
}
/**
 * An exit that ends in turn lanes (turn:lanes at its far end): which of its lanes carry on
 * (`thru`, lane ids from the right) and which are turn pockets to the right / left of them.
 * null when it has none, or they are not one run.
 */
function exitSplit(ex) {
  const far = turnLanesAt(ex, lanes[ex.lanes[0]].to);
  if (!far) return null;
  const ix = far.map((t, j) => (t.size === 0 || t.has('s') ? j : -1)).filter((j) => j >= 0);
  if (!ix.length || ix.length === far.length || ix[ix.length - 1] - ix[0] !== ix.length - 1) return null;
  return { thru: ix.map((j) => ex.lanes[j]), right: ex.lanes.slice(0, ix[0]), left: ex.lanes.slice(ix[ix.length - 1] + 1) };
}
const noteTurns = { junctions: 0, flares: 0, noLeft: 0 };
function moveOverride(n, dIn, nIn) {
  for (const o of MOVE_OVERRIDES) {
    const [x, z] = toWorld(o.at[0], o.at[1]);
    if (Math.hypot(n.x - x, n.z - z) > o.at[2] || nIn < o.minLanes) continue;
    if (dIn[0] * o.dir[0] + dIn[1] * o.dir[1] < 0.8) continue;
    return o;
  }
  return null;
}
function addConnector(inId, outId, node, turn) {
  const li = lanes[inId], lo = lanes[outId];
  const p0 = li.pts[li.pts.length - 1], p3 = lo.pts[0];
  if (dist(p0, p3) < 0.3) { li.next.push(outId); return; }
  const d0 = endDir(li), d3 = startDir(lo);
  const pts = turn === 'u' ? uturn(p0, d0, p3) : bezier(p0, d0, p3, d3);
  const id = lanes.length;
  lanes.push({
    id, kind: 'connector', pts, from: node, to: node, speed: turn === 's' ? Math.min(li.speed, lo.speed) : Math.min(li.speed, lo.speed, turn === 'u' ? 3 : 6),
    width: Math.min(li.width, lo.width), cls: li.cls, rank: Math.min(li.rank, lo.rank), layer: Math.max(li.layer, lo.layer), edge: -1, turn, src: inId, dst: outId, next: [outId],
    bikeOk: li.bikeOk && lo.bikeOk, bus: false, main: li.main && lo.main,
  });
  li.next.push(id); nConnectors++;
}
/** Connectors of one approach whose paths cross: swap their exits (lane i must not cross lane j). */
function untangle(apLanes, node) {
  for (let it = 0; it < 12; it++) {
    const cs = apLanes.flatMap((li) => lanes[li].next.filter((k) => lanes[k].kind === 'connector'));
    let fixed = false;
    for (let i = 0; i < cs.length && !fixed; i++) for (let j = i + 1; j < cs.length && !fixed; j++) {
      const A = lanes[cs[i]], Bc = lanes[cs[j]];
      if (A.src === Bc.src || A.dst === Bc.dst) continue;
      let crossing = false;
      for (let p = 0; p + 1 < A.pts.length && !crossing; p++) for (let q = 0; q + 1 < Bc.pts.length; q++) {
        const h = segX(A.pts[p], A.pts[p + 1], Bc.pts[q], Bc.pts[q + 1]);
        if (h) { const tp = (p + h[0]) / (A.pts.length - 1), tq = (q + h[1]) / (Bc.pts.length - 1); if (tp > 0.03 && tp < 0.97 && tq > 0.03 && tq < 0.97) { crossing = true; break; } }
      }
      if (!crossing) continue;
      // swap the exits and rebuild both curves
      for (const [K, dst] of [[A, Bc.dst], [Bc, A.dst]]) {
        const li = lanes[K.src], lo = lanes[dst];
        K.dst = dst; K.next = [dst];
        const d0 = endDir(li), d3 = startDir(lo);
        const a = turnAngle(d0, d3);
        K.turn = Math.abs(a) > 2.6 ? 'u' : Math.abs(a) < 0.6 ? 's' : a > 0 ? 'l' : 'r';
        K.pts = K.turn === 'u' ? uturn(li.pts[li.pts.length - 1], d0, lo.pts[0]) : bezier(li.pts[li.pts.length - 1], d0, lo.pts[0], d3);
      }
      fixed = true;
    }
    if (!fixed) return;
  }
}
/** a left or U-turn from Comm Ave across the reservation is generated only where the survey reads one */
const leftAcrossOk = (n) => LEFT_ACROSS_OK.some(([lng, lat, r]) => { const [x, z] = toWorld(lng, lat); return Math.hypot(n.x - x, n.z - z) < r; });
const isMedianEdge = (e) => railEdgeHits(e).length > 0;
let droppedLefts = 0;
for (const n of nodes) {
  const ins = arrivals.get(n.id) ?? [], outs = departures.get(n.id) ?? [];
  if (n.kind === 'edge') continue;
  for (const ap of ins) {
    const lIn = ap.lanes.map((i) => lanes[i]);
    const dIn = endDir(lIn[0]);
    const moves = [];
    for (const ex of outs) {
      const sameEdge = ex.edge === ap.edge;
      const dOut = startDir(lanes[ex.lanes[0]]);
      const a = turnAngle(dIn, dOut);
      let turn = Math.abs(a) < 0.6 ? 's' : a > 0 ? 'l' : 'r';
      if (sameEdge || Math.abs(a) > 2.6) turn = 'u';
      moves.push({ ex, turn, a });
    }
    // no left or U-turn from Comm Ave into a crossing of the reservation: there is no room to
    // wait there for the cross street's green (except where the survey reads the movement)
    const isMain = lIn[0].main;
    const kept = moves.filter((m) => {
      if (isMain && (m.turn === 'l' || m.turn === 'u') && isMedianEdge(m.ex.edge) && n.kind === 'junction' && !leftAcrossOk(n)) { droppedLefts++; return false; }
      return true;
    });
    let usable = kept.filter((m) => m.turn !== 'u');
    if (!usable.length) usable = kept; // a dead end or nothing else: turn around
    if (!usable.length) continue;
    const nIn = lIn.length;
    if (usable.every((m) => m.turn === 'u')) {
      // turning around: every lane into the leftmost lane back (one path, no nested U-turns)
      for (const m of usable) for (let i = 0; i < nIn; i++) addConnector(ap.lanes[i], m.ex.lanes[m.ex.lanes.length - 1], n.id, 'u');
      continue;
    }
    if (n.kind === 'joint' || n.kind === 'xing') {
      // the same road continues: lane i -> lane i from the right, merge or split the extras
      for (const m of usable) {
        const nOut = m.ex.lanes.length;
        // The road widens into turn lanes before a junction (turn:lanes on the far end of the
        // exit): the lanes carry on into its THROUGH lanes, and the turn lanes branch off the
        // lane beside them. Lane i -> lane i sent a whole lane of through traffic into a
        // right-turn-only lane.
        const sp = nOut > nIn ? exitSplit(m.ex) : null;
        if (sp) {
          for (let i = 0; i < Math.max(nIn, sp.thru.length); i++) addConnector(ap.lanes[Math.min(i, nIn - 1)], sp.thru[Math.min(i, sp.thru.length - 1)], n.id, 's');
          for (const lo of sp.right) addConnector(ap.lanes[0], lo, n.id, 's');
          for (const lo of sp.left) addConnector(ap.lanes[nIn - 1], lo, n.id, 's');
          noteTurns.flares++;
          continue;
        }
        for (let i = 0; i < Math.max(nIn, nOut); i++) addConnector(ap.lanes[Math.min(i, nIn - 1)], m.ex.lanes[Math.min(i, nOut - 1)], n.id, m.turn === 'u' ? 'u' : 's');
      }
      untangle(ap.lanes, n.id);
      continue;
    }
    // junction. Movements from the sharpest right to the sharpest left get lanes from the right to
    // the left, each a contiguous run, and inside a movement lane i feeds exit lane i from the
    // right: no two lanes of one approach ever cross inside the junction.
    usable.sort((p, q) => p.a - q.a);
    // A bus-only exit (the busway) takes no share of a general road's lanes: counted as one more
    // straight movement it left two of the three eastbound lanes at Kenmore with the busway as
    // their only way on. It gets one connector per busway lane from the approach lane on its
    // side, after the general movements have their lanes.
    let busExits = [];
    if (!ap.edge.attrs.bus && usable.some((m) => !m.ex.edge.attrs.bus)) {
      busExits = usable.filter((m) => m.ex.edge.attrs.bus);
      usable = usable.filter((m) => !m.ex.edge.attrs.bus);
    }
    const ov = moveOverride(n, dIn, nIn);
    const rights = usable.filter((m) => m.turn === 'r'), lefts = usable.filter((m) => m.turn === 'l' || m.turn === 'u'), straights = usable.filter((m) => m.turn === 's');
    // turn:lanes on the approach (no survey override here): which lanes may turn right, go
    // straight, turn left. Used for a movement only when some lane is marked for it, in one run.
    const tl = ov ? null : turnLanesAt(ap, n.id);
    const run = (c) => { if (!tl) return null; const ix = tl.map((t, j) => (t.has(c) || (c === 's' && t.size === 0) ? j : -1)).filter((j) => j >= 0); return ix.length && ix[ix.length - 1] - ix[0] === ix.length - 1 ? ix : null; };
    const tlR = rights.length ? run('r') : null, tlS = straights.length ? run('s') : null, tlL = lefts.length ? run('l') : null;
    if (tlR || tlS || tlL) noteTurns.junctions++;
    const nRight = ov ? ov.rights(nIn) : 1;
    if (tlR) { for (const m of rights) tlR.forEach((j, q) => addConnector(ap.lanes[j], m.ex.lanes[Math.min(q, m.ex.lanes.length - 1)], n.id, 'r')); }
    else for (const m of rights) for (let j = 0; j < Math.min(nRight, nIn); j++) addConnector(ap.lanes[j], m.ex.lanes[Math.min(j, m.ex.lanes.length - 1)], n.id, 'r');
    if (tlL) { for (const m of lefts) tlL.slice().reverse().forEach((j, q) => addConnector(ap.lanes[j], m.ex.lanes[Math.max(0, m.ex.lanes.length - 1 - q)], n.id, m.turn)); }
    // (every lane marked and none of them for the left: there is no left turn here. Not where the
    // survey reads a left the map does not show: eastbound onto the bridge.)
    else if (tl && lefts.length && tl.every((t) => t.size > 0) && !leftAcrossOk(n)) noteTurns.noLeft += lefts.length;
    else if (!ov?.noLeft) for (const m of lefts) addConnector(ap.lanes[nIn - 1], m.ex.lanes[m.ex.lanes.length - 1], n.id, m.turn);
    // straight lanes: all, unless an override or turn:lanes reserves lanes for turning
    let lo = ov ? ov.straightFrom(nIn) : tlS ? tlS[0] : 0;
    if (lo > nIn - 1) lo = nIn - 1;
    const hi = tlS ? tlS[tlS.length - 1] : nIn - 1, nS = hi - lo + 1;
    const k = straights.length;
    straights.forEach((m, j) => {
      // an exit that ends in turn pockets: the straight lanes feed its through lanes, and the
      // pockets branch off the straight lane beside them
      const sp = exitSplit(m.ex);
      const outL = sp ? sp.thru : m.ex.lanes, nOut = outL.length;
      if (sp) noteTurns.flares++;
      let g0, g1;
      if (k === 1) { g0 = lo; g1 = hi; }
      else { g0 = lo + Math.floor((j * nS) / k); g1 = Math.max(g0, lo + Math.floor(((j + 1) * nS) / k) - 1); if (nS < k) g0 = g1 = lo + Math.round((j * (nS - 1)) / Math.max(1, k - 1)); }
      const nG = g1 - g0 + 1;
      for (let t = 0; t < Math.max(nG, nOut); t++) {
        if (t >= nG && nG > 1) break; // extra exit lanes are fed by a single lane only when there is one
        addConnector(ap.lanes[g0 + Math.min(t, nG - 1)], outL[Math.min(t, nOut - 1)], n.id, 's');
      }
      if (sp) { for (const lo2 of sp.right) addConnector(ap.lanes[g0], lo2, n.id, 's'); for (const lo2 of sp.left) addConnector(ap.lanes[g1], lo2, n.id, 's'); }
    });
    untangle(ap.lanes, n.id);
    // a lane left without a movement: the nearest movement in lane order
    for (let i = 0; i < nIn; i++) {
      const l = lanes[ap.lanes[i]];
      if (l.next.length) continue;
      const m = straights[0] ?? (i < nIn / 2 ? rights[0] : lefts[0]) ?? usable[0];
      addConnector(ap.lanes[i], m.ex.lanes[Math.min(i, m.ex.lanes.length - 1)], n.id, m.turn);
    }
    if (busExits.length) {
      const mid = usable.reduce((s, m) => s + m.a, 0) / usable.length;
      for (const m of busExits) for (const lo of m.ex.lanes) addConnector(ap.lanes[m.a > mid ? nIn - 1 : 0], lo, n.id, m.turn);
    }
  }
}
// DEBUG_AT=x,z,r node tools/bake_roadnet.mjs: print the lane-to-lane mapping of every node within r m of (x, z)
if (process.env.DEBUG_AT) { const [dx, dz, dr] = process.env.DEBUG_AT.split(',').map(Number); for (const n of nodes) { if (Math.hypot(n.x - dx, n.z - dz) > dr) continue; console.log(`DEBUG node ${n.id} ${n.kind} @${n.x.toFixed(0)},${n.z.toFixed(0)}`); for (const ap of arrivals.get(n.id) ?? []) { const t = turnLanesAt(ap, n.id); console.log(`  approach edge ${ap.edge.id} ${ap.edge.attrs.cls} lanes ${ap.lanes.length} turn ${t ? t.map((x) => [...x].join('') || '*').join('|') : '-'} raw B=${ap.edge.attrs.turnB?.length} A=${ap.edge.attrs.turnA?.length}`); for (const li of ap.lanes) console.log(`    lane idx${lanes[li].idx}: ` + lanes[li].next.map((c) => (lanes[c].kind === 'connector' ? `${lanes[c].turn}>e${lanes[lanes[c].dst].edge}.idx${lanes[lanes[c].dst].idx}` : `direct>e${lanes[c].edge}.idx${lanes[c].idx}`)).join(' ')); } } }
// two approaches side by side at a small angle (a driveway beside a street mouth) whose turns merge
// into one exit lane: the minor one gives that movement up (no slow side-by-side squeeze)
let droppedSqueeze = 0;
{
  const byDst = new Map();
  for (const k of lanes) if (k.kind === 'connector') { if (!byDst.has(k.dst)) byDst.set(k.dst, []); byDst.get(k.dst).push(k); }
  for (const [, ks] of byDst) {
    for (let i = 0; i < ks.length; i++) for (let j = 0; j < ks.length; j++) {
      const a = ks[i], b = ks[j];
      if (a === b || a.dead || b.dead) continue;
      const la = lanes[a.src], lb = lanes[b.src];
      if (la.edge === lb.edge) continue;
      const da = endDir(la), db = endDir(lb);
      if (da[0] * db[0] + da[1] * db[1] < Math.cos(0.6)) continue;
      if (la.rank > lb.rank || (la.rank === lb.rank && la.id < lb.id)) continue; // a is the minor one
      if (la.next.filter((x) => !lanes[x].dead).length < 2) continue; // its only way on: keep
      a.dead = true; la.next = la.next.filter((x) => x !== a.id); droppedSqueeze++;
    }
  }
}
console.log(`turn lanes: used at ${noteTurns.junctions} junction approaches, ${noteTurns.flares} exits ending in turn pockets, ${noteTurns.noLeft} lefts not generated where every lane is marked otherwise`);
console.log(`connectors: ${nConnectors}; ${droppedLefts} left/U-turns from Comm Ave across the reservation not generated; ${droppedSqueeze} side-by-side merges dropped`);

// ---- prune lanes: no way on (not a map-edge sink), or unreachable from any source ---------------
function pruneLanes() {
  let alive = new Uint8Array(lanes.length).fill(1);
  for (const l of lanes) if (l.dead) alive[l.id] = 0;
  for (let round = 0; round < 50; round++) {
    let changed = false;
    for (const l of lanes) {
      if (!alive[l.id]) continue;
      l.next = l.next.filter((i) => alive[i]);
      const sink = l.kind === 'lane' && nodes[l.to].kind === 'edge';
      if (!l.next.length && !sink) { alive[l.id] = 0; changed = true; }
    }
    // reachability from sources
    const reach = new Uint8Array(lanes.length);
    const st = [];
    for (const l of lanes) if (alive[l.id] && l.kind === 'lane' && nodes[l.from].kind === 'edge') { reach[l.id] = 1; st.push(l.id); }
    while (st.length) { const i = st.pop(); for (const j of lanes[i].next) if (alive[j] && !reach[j]) { reach[j] = 1; st.push(j); } }
    for (const l of lanes) if (alive[l.id] && !reach[l.id]) { alive[l.id] = 0; changed = true; }
    if (!changed) break;
  }
  return alive;
}
const alive = pruneLanes();
console.log(`lanes: ${lanes.length} built, ${lanes.length - alive.reduce((a, b) => a + b, 0)} pruned`);

// =================================================================================================
// stop lines (computed before renumbering, on the live lanes)
// =================================================================================================
const laneSegGrid = new Grid(25), laneSegs = [];
lanes.forEach((l) => {
  if (!alive[l.id]) return;
  let acc = 0;
  for (let i = 0; i + 1 < l.pts.length; i++) {
    const a = l.pts[i], b = l.pts[i + 1], L = dist(a, b);
    const id = laneSegs.length; laneSegs.push({ l, a, b, s0: acc, L });
    laneSegGrid.add(id, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]));
    acc += L;
  }
});
// walk edges that cross a lane or a connector the road-centre test missed (a turn bulging over the
// corner of a footway, a lane offset over a path): those pieces are crossings too (unsignalized)
{
  let added = 0;
  const N0 = W.edges.length;
  for (let k = 0; k < N0; k++) {
    const we = W.edges[k];
    if (we.kind === 'crossing') continue;
    const A = W.nodes[we.a], Bn = W.nodes[we.b];
    const a = [A.x, A.z], b = [Bn.x, Bn.z], L = dist(a, b);
    if (L < 0.3) continue;
    const ivs = [];
    for (const id of laneSegGrid.query(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]))) {
      const ls = laneSegs[id];
      if (ls.l.layer !== we.layer) continue;
      const h = segX(a, b, ls.a, ls.b);
      if (!h) continue;
      const sin = Math.max(0.3, Math.abs(((b[0] - a[0]) * (ls.b[1] - ls.a[1]) - (b[1] - a[1]) * (ls.b[0] - ls.a[0])) / (L * (ls.L || 1))));
      const half = (ls.l.width / 2 + 0.3) / sin / L;
      ivs.push([h[0] - half, h[0] + half, ls.l]);
    }
    if (!ivs.length) continue;
    ivs.sort((p, q) => p[0] - q[0]);
    const merged = [];
    for (const iv of ivs) { const m = merged[merged.length - 1]; if (m && iv[0] <= m[1]) { m[1] = Math.max(m[1], iv[1]); m[2].push(iv[2]); } else merged.push([iv[0], iv[1], [iv[2]]]); }
    const pieces = [];
    let prevT = 0, prevN = we.a;
    const nodeAt = (t) => { if (t <= 0.3 / L) return we.a; if (t >= 1 - 0.3 / L) return we.b; const id = W.nodes.length; W.nodes.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, layer: we.layer }); return id; };
    for (const [t0r, t1r, ls] of merged) {
      const t0 = clamp(t0r, 0, 1), t1 = clamp(t1r, 0, 1);
      const n0 = t0 <= prevT + 1e-9 ? prevN : nodeAt(t0);
      if (n0 !== prevN) pieces.push({ ...we, a: prevN, b: n0 });
      const n1 = nodeAt(t1);
      if (n1 !== n0) {
        const cid = crossings.length;
        const x = (W.nodes[n0].x + W.nodes[n1].x) / 2, z = (W.nodes[n0].z + W.nodes[n1].z) / 2;
        crossings.push({ id: cid, wa: n0, wb: n1, hits: [], rail: null, w: 2.5, walk: true, layer: we.layer, x, z, nodes: [...new Set(ls.map((l) => (l.kind === 'connector' ? l.from : l.to)))], late: true });
        pieces.push({ ...we, a: n0, b: n1, kind: 'crossing', crossing: cid });
        added++;
      }
      prevN = n1; prevT = t1;
    }
    if (prevN !== we.b) pieces.push({ ...we, a: prevN, b: we.b });
    W.edges[k] = pieces[0]; for (let i = 1; i < pieces.length; i++) W.edges.push(pieces[i]);
  }
  W.edges = W.edges.filter((e) => e.a !== e.b);
  console.log(`walk: ${added} more crossings over lanes and connectors`);
}
// Tracks inside a junction: where no road edge crosses the reservation but a junction's turning
// paths do (the bridge junction, on the deck), nothing told traffic the tracks were there. No
// stop line held for a train and nothing kept a queue from standing on the rails. One crossing
// record per such junction, as wide as the paths that cross.
{
  const covered = (x, z, layer) => crossings.some((c) => !c.walk && c.layer === layer && Math.hypot(c.x - x, c.z - z) < c.w / 2 / Math.max(0.42, c.rail.sin) + 4);
  const byNode = new Map();
  for (const l of lanes) {
    if (l.kind !== 'connector' || l.dead) continue;
    for (const h of railHits(l.pts, l.layer, 0.1)) { if (covered(h.x, h.z, l.layer)) continue; if (!byNode.has(l.from)) byNode.set(l.from, []); byNode.get(l.from).push({ ...h, width: l.width }); }
  }
  for (const [ni, hs] of byNode) {
    const s0 = Math.min(...hs.map((h) => h.s)), s1 = Math.max(...hs.map((h) => h.s)), sc = (s0 + s1) / 2;
    const q = T.at(sc), nx = q.tz, nz = -q.tx, half = q.h + T.D.fenceOffset;
    const x = q.x, z = q.z;
    crossings.push({
      id: crossings.length, walk: false, rail: { pos: 0, s: sc, sin: 1, half, x, z, tx: q.tx, tz: q.tz, layer: hs[0].layer }, x, z,
      ax: x - nx * half, az: z - nz * half, bx: x + nx * half, bz: z + nz * half, w: s1 - s0 + Math.max(...hs.map((h) => h.width)) + 1, nodes: [ni], hits: [], layer: hs[0].layer,
    });
    nodes[ni].forceSignal = true;
    console.log(`rail: tracks inside junction ${ni} @${nodes[ni].x.toFixed(0)},${nodes[ni].z.toFixed(0)}: ${hs.length} turning paths cross them over ${(s1 - s0).toFixed(0)} m`);
  }
}
// which lanes each crossing physically crosses, and where
for (const c of crossings) {
  let a, b;
  if (c.walk) { const A = W.nodes[c.wa], Bn = W.nodes[c.wb]; a = [A.x, A.z]; b = [Bn.x, Bn.z]; } else { a = [c.ax, c.az]; b = [c.bx, c.bz]; }
  c.a = a; c.b = b;
  c.hitLanes = new Map(); // lane id -> s along the lane
  // walk crossings: their own centre line; road-rail crossings: the rail centre line through the band
  let p = a, q = b;
  if (!c.walk) { const r = c.rail, h = c.w / 2 / Math.max(0.42, r.sin) + 4; p = [r.x - r.tx * h, r.z - r.tz * h]; q = [r.x + r.tx * h, r.z + r.tz * h]; }
  for (const id of laneSegGrid.query(Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1]))) {
    const ls = laneSegs[id];
    if (ls.l.layer !== c.layer) continue;
    const h = segX(p, q, ls.a, ls.b);
    if (h && !c.hitLanes.has(ls.l.id)) c.hitLanes.set(ls.l.id, ls.s0 + h[1] * ls.L);
  }
}
// per lane: crossings it meets (s)
const laneCross = new Map();
for (const c of crossings) for (const [lid, s] of c.hitLanes) { if (!laneCross.has(lid)) laneCross.set(lid, []); laneCross.get(lid).push({ c, s }); }

// =================================================================================================
// 6. intersections: control, signals
// =================================================================================================
const isMergeNode = (n) => {
  if (n.edges.length !== 3) return false;
  let ins = 0, outs = 0;
  for (const ei of n.edges) { const e = edges[ei]; if (e.attrs.F && e.attrs.B) return false; const into = (e.b === n.id) === (e.attrs.F > 0); if (into) ins++; else outs++; }
  return ins === 1 || outs === 1;
};
const roadId = (e) => e.attrs.name ?? `#${e.id}`;
const near = (n, [lng, lat, r]) => { const [x, z] = toWorld(lng, lat); return Math.hypot(n.x - x, n.z - z) < r; };
/** a cross street that runs from this Comm Ave carriageway across the median to the other one */
function crossesMedian(n0) {
  const own = new Set(nodes[n0].edges.filter((ei) => edges[ei].attrs.main));
  const dd = new Map([[n0, 0]]), st = [n0];
  while (st.length) {
    const ni = st.shift();
    for (const ei of nodes[ni].edges) {
      const e = edges[ei];
      if (e.attrs.main || e.attrs.cls === 'service') continue;
      const o = e.a === ni ? e.b : e.a, d = dd.get(ni) + polyLen(e.pts);
      if (d > 60 || dd.has(o)) continue;
      if (nodes[o].edges.some((fi) => edges[fi].attrs.main && !own.has(fi))) return true;
      dd.set(o, d); st.push(o);
    }
  }
  return false;
}
const atPlace = (n, list, r = 22) => list.some(([x, z]) => Math.hypot(n.x - x, n.z - z) < r);
for (const n of nodes) {
  n.signal = null;
  n.signalized = false;
  if (n.kind !== 'junction') continue;
  if (atPlace(n, MARKS.NO_SIGNAL) && !n.forceSignal) continue;
  const es = n.edges.map((i) => edges[i]).filter((e) => e.attrs.cls !== 'service');
  const byRoad = new Map();
  for (const e of es) byRoad.set(roadId(e), Math.max(byRoad.get(roadId(e)) ?? 0, e.attrs.rank));
  const ranks = [...byRoad.values()].sort((a, b) => b - a);
  const main = es.some((e) => e.attrs.main), other = es.some((e) => !e.attrs.main && e.attrs.rank >= 2 && e.attrs.rank < 9);
  if (n.forceSignal) { n.signalized = true; continue; } // either end of a crossing of the reservation
  if (ranks[0] >= 9 || isMergeNode(n)) continue;
  if (main && es.some((e) => !e.attrs.main && e.attrs.rank >= 5 && e.attrs.rank < 9)) n.signalized = true;
  if (main && other && crossesMedian(n.id)) n.signalized = true;
  if (main && other && FORCE_SIGNAL_S.some((c) => { const q = T.at(c); return Math.hypot(n.x - q.x, n.z - q.z) < 45; })) n.signalized = true;
  if (n.busy || atPlace(n, MARKS.SIGNALS)) n.signalized = true;
  else if (ranks.length >= 2 && ranks[0] >= 6 && ranks[1] >= 4) n.signalized = true;
  else if (ranks.length >= 2 && ranks[0] >= 5 && ranks[1] >= 5) n.signalized = true;
}
// The recorded signals (public/data/street-records.json: the city's list and OpenStreetMap, which
// between them cover the whole map) correct the rule: a recorded junction the rule missed gets one, a
// junction with no record near it loses one. Forced and surveyed ones stay.
{
  const file = path.join(ROOT, 'public/data/street-records.json');
  const recorded = fs.existsSync(file) ? decodeStreetRecords(JSON.parse(fs.readFileSync(file, 'utf8'))).signals : [];
  const at = (n) => `(${n.x.toFixed(0)}, ${n.z.toFixed(0)})`, added = [], removed = [];
  const gap = (n) => Math.min(...recorded.map((p) => Math.hypot(p.x - n.x, p.z - n.z)));
  const surveyed = (n) => n.forceSignal || n.busy || FORCE_SIGNAL_S.some((c) => { const q = T.at(c); return Math.hypot(n.x - q.x, n.z - q.z) < 45; });
  if (recorded.length) for (const n of nodes) if (n.signalized && !surveyed(n) && gap(n) > SIGNAL_RECORD_GAP) { n.signalized = false; removed.push(at(n)); }
  for (const p of recorded) {
    if (nodes.some((n) => n.signalized && Math.hypot(n.x - p.x, n.z - p.z) < 40)) continue;
    let best = null, bs = 0;
    for (const n of nodes) {
      const d = Math.hypot(n.x - p.x, n.z - p.z);
      if (n.kind !== 'junction' || d > 25 || isMergeNode(n)) continue;
      const es = n.edges.map((i) => edges[i]).filter((e) => e.attrs.cls !== 'service'), names = new Set(es.map(roadId)), top = Math.max(0, ...es.map((e) => e.attrs.rank));
      if (names.size < 2 || top >= 9) continue;
      const score = top * 10 - d;
      if (score > bs) { bs = score; best = n; }
    }
    if (best) { best.signalized = true; added.push(at(best)); }
  }
  console.log(`  signals from the records: added at ${added.join(' ') || '-'}; no record near ${removed.join(' ') || '-'}`);
}
// signal groups
const groups = [];
const gid = new Map();
{
  const reachFrom = (n0) => {
    // signalized junctions and xing nodes within reach along roads, through joints and xing nodes
    const out = [n0], dist0 = new Map([[n0, 0]]), st = [n0];
    while (st.length) {
      const ni = st.shift();
      for (const ei of nodes[ni].edges) {
        const e = edges[ei], o = e.a === ni ? e.b : e.a, d = dist0.get(ni) + polyLen(e.pts);
        if (d > SIGNAL_GROUP_REACH || dist0.has(o)) continue;
        const k = nodes[o].kind;
        if (k === 'junction' && !nodes[o].signalized) continue;
        if (k === 'edge' || k === 'end') continue;
        dist0.set(o, d); out.push(o); st.push(o);
      }
    }
    return out;
  };
  const parent = [];
  const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  for (const n of nodes) {
    if (!n.signalized || gid.has(n.id)) continue;
    const g = { id: groups.length, nodes: new Set() };
    parent.push(g.id);
    const st = [n.id];
    while (st.length) {
      const ni = st.pop(); if (gid.has(ni)) continue;
      gid.set(ni, g.id); g.nodes.add(ni);
      for (const o of reachFrom(ni)) {
        if (gid.has(o)) continue;
        if (nodes[o].kind === 'junction') st.push(o);
        else if (nodes[o].kind === 'xing' && edges[nodes[o].edges[0]].attrs.rank >= 5) { gid.set(o, g.id); g.nodes.add(o); }
      }
    }
    groups.push(g);
  }
  // the two ends of a crossing of the reservation are one group, however far apart
  for (const [a, b] of railPairs) {
    if (!gid.has(a) || !gid.has(b)) continue;
    const ra = find(gid.get(a)), rb = find(gid.get(b));
    if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb);
  }
  for (const g of groups) { const r = find(g.id); if (r !== g.id) { for (const ni of g.nodes) groups[r].nodes.add(ni); g.dead = true; } }
  const live = groups.filter((g) => !g.dead);
  groups.length = 0; groups.push(...live);
  // mid-block crossings across Comm Ave not in a group: pedestrian signals
  for (const n of nodes) {
    if (n.kind !== 'xing' || [...groups].some((g) => g.nodes.has(n.id))) continue;
    if (!n.edges.some((ei) => edges[ei].attrs.main)) continue;
    const g = { id: groups.length, nodes: new Set(), ped: true };
    const st = [n.id];
    const taken = new Set(groups.flatMap((x) => [...x.nodes]));
    while (st.length) {
      const ni = st.pop(); if (taken.has(ni)) continue;
      taken.add(ni); g.nodes.add(ni);
      for (const c of crossings) {
        if (!c.walk || !c.nodes.includes(ni)) continue;
        for (const c2 of crossings) {
          if (c2 === c || Math.hypot(c2.x - c.x, c2.z - c.z) > 45) continue;
          for (const o of c2.nodes) if (!taken.has(o) && nodes[o].kind === 'xing' && nodes[o].edges.some((ei) => edges[ei].attrs.main)) st.push(o);
        }
      }
    }
    groups.push(g);
  }
  gid.clear();
  groups.forEach((g, i) => { g.id = i; for (const ni of g.nodes) gid.set(ni, i); });
  for (const g of groups) {
    let cx = 0, cz = 0; for (const ni of g.nodes) { cx += nodes[ni].x; cz += nodes[ni].z; } cx /= g.nodes.size; cz /= g.nodes.size;
    const pr = T.project(cx, cz);
    if (pr.d < 40 && PED_ONLY_S.some((c) => Math.abs(pr.s - c) < 30)) g.pedOnly = true;
  }
}

// approaches: live lanes ending at a junction or a mid-block crosswalk. A short lane inside a signal
// group (a link across a median, a short link inside a big junction) is not an approach: it has no
// stop line, the vehicles on it were let in at the group's outer stop line and drive on through.
const liveLane = (i) => alive[i];
const INTERNAL_STOPLESS = 15;
const isInternal = (l) => l.kind === 'lane' && gid.has(l.from) && gid.get(l.from) === gid.get(l.to) && lenOf(l) < INTERNAL_STOPLESS;
const approachesOf = new Map(); // node -> [lane ids]
for (const l of lanes) {
  if (!liveLane(l.id) || l.kind !== 'lane' || isInternal(l)) continue;
  const k = nodes[l.to].kind;
  if (k === 'junction' || k === 'xing') { if (!approachesOf.has(l.to)) approachesOf.set(l.to, []); approachesOf.get(l.to).push(l.id); }
}
/**
 * Where a vehicle from approach lane `l` can go before it reaches another stop line or leaves the
 * junction: branches of lane ids (connectors, stopless internal lanes, and the exit lane last).
 */
function branchesFrom(l) {
  const out = [];
  const walk = (id, path, depth) => {
    const k = lanes[id];
    const p2 = [...path, id];
    if (depth > 8) { out.push(p2); return; }
    if (k.kind === 'connector' || isInternal(k)) {
      const nx = k.next.filter(liveLane);
      if (!nx.length) { out.push(p2); return; }
      for (const n2 of nx) walk(n2, p2, depth + 1);
    } else out.push(p2); // an exit lane (or another approach): the branch ends here
  };
  for (const id of l.next) if (liveLane(id)) walk(id, [], 0);
  return out;
}
const firstTurn = (br) => lanes[br[0]].turn ?? 's';
const branchTurn = (br) => (br.map((i) => lanes[i]).filter((k) => k.kind === 'connector').every((k) => k.turn === 's') ? 's' : firstTurn(br) === 's' ? br.map((i) => lanes[i]).find((k) => k.kind === 'connector' && k.turn !== 's').turn : firstTurn(br));
// stop line position, crossings beyond it, train holds
const BRIDGE = LEFT_ACROSS_OK[0];
const STOP_BACK = 1.6; // m from a crosswalk to the front of the stop line (city sheets: 1.52 or more)
const stopNote = { inBand: 0, besideRoad: 0, railUp: 0, onBed: 0 };
for (const [ni, list] of approachesOf) {
  const n = nodes[ni];
  for (const li of list) {
    const l = lanes[li], L = lenOf(l);
    let s;
    if (n.kind === 'junction') s = L - 0.8;
    else { // xing: before the widest crossing at this node
      let w = 3; for (const { c } of laneCross.get(li) ?? []) if (c.nodes.includes(ni)) w = Math.max(w, c.w);
      s = L - (w / 2 + 1.5);
    }
    if (l.main && l.layer === 0) { const q = pointAt(l.pts, L), p = T.project(q[0], q[1]), t = T.at(p.s); l.box = Math.abs(p.s - MARKS.BIKE_BOX[1]) < 12 && p.d < 30 && ((q[0] - t.x) * t.ox + (q[1] - t.z) * t.oz > 0 ? 'N' : 'S') === MARKS.BIKE_BOX[0]; }
    // never inside a crossing band on this lane: walk crossings and the reservation
    for (let it = 0; it < 6; it++) {
      let moved = false;
      for (const { c, s: cs } of laneCross.get(li) ?? []) {
        // (a crossing that lies askew: the whole line across the lane keeps its distance, not only its middle)
        let ask = 0; if (c.walk) { const d = dirAt(l.pts, Math.min(cs, L)), m = dist(c.a, c.b) || 1, cos = Math.abs(((c.b[0] - c.a[0]) * d[0] + (c.b[1] - c.a[1]) * d[1]) / m), sin = Math.sqrt(1 - Math.min(0.98, cos * cos)); if (sin > 0.5) ask = Math.min(3, (l.width / 2 * cos) / sin + (c.w / 2) * (1 / sin - 1)); }
        const want = c.w / 2 + STOP_BACK + ask + (l.box ? 4.6 : 0), half = !c.walk ? c.rail.half + 1.5 : cs - want >= 0.3 ? want : c.w / 2 + 1.0; // (closer where the lane is short)
        if (cs + (c.walk ? c.w / 2 + 1.0 + ask : half) > s && cs - half < s + 0.5) {
          // before the band; or, when the band covers the start of a short lane (it belongs to
          // the junction behind), just after it
          const before = cs - half, after = cs + (c.walk ? c.w / 2 : c.rail.half) + 0.6;
          const ns = before >= 0.3 ? before : after <= L ? after : cs - (c.walk ? c.w / 2 : c.rail.half) - 0.6 > 0.3 ? 0.3 : after - 0.6 <= L ? L : 0.3;
          if (Math.abs(ns - s) > 1e-6) { s = ns; moved = true; stopNote.inBand++; }
        }
      }
      if (!moved) break;
    }
    // nor on the reservation, where the lane itself ends on the track bed and only its turning
    // path goes on across the rails (Packard's Corner: the queue at the red light stood on the
    // tracks, with trains passing through it)
    if (l.next.some((k) => (laneCross.get(k) ?? []).some(({ c }) => !c.walk))) {
      const onBed = (ss) => { const q = pointAt(l.pts, ss), ts = T.project(q[0], q[1]).s; if (ts < T.D.cutLength || ts > T.length - 1) return false; const t = T.at(ts); return (t.layer ?? 0) === l.layer && Math.hypot(q[0] - t.x, q[1] - t.z) < t.h + T.D.fenceOffset + 0.5; };
      let back = 0;
      while (s - back > 0.3 && onBed(s - back)) back += 0.5;
      if (back) { s -= back; stopNote.onBed++; }
    }
    // a lane that still runs beside another road (a ramp joining it): stop where it has come apart
    const clearOf = (ss) => {
      const q = pointAt(l.pts, ss);
      for (const id of laneSegGrid.query(q[0] - 6, q[1] - 6, q[0] + 6, q[1] + 6)) {
        const o = laneSegs[id].l;
        if (o.kind !== 'lane' || o.edge === l.edge || o.layer !== l.layer || !liveLane(o.id) || o.from === l.to || o.to === l.to) continue;
        if (projSeg(q, laneSegs[id].a, laneSegs[id].b).d < (l.width + o.width) / 2 + 0.2) return false;
      }
      return true;
    };
    if (!clearOf(s)) { for (let back = 0.5; back <= 12; back += 0.5) if (s - back > 1 && clearOf(s - back)) { s -= back; stopNote.besideRoad++; break; } }
    s = clamp(s, Math.min(0.3, L / 2), L);
    const strict = new Set(), yieldTo = new Set();
    for (const { c, s: cs } of laneCross.get(li) ?? []) if (cs >= s - 0.5) strict.add(c.id);
    const brs = branchesFrom(l);
    for (const br of brs) {
      const turn = branchTurn(br);
      br.forEach((id, k) => {
        const K = lanes[id], KL = lenOf(K);
        const exit = k === br.length - 1 && K.kind === 'lane' && !isInternal(K);
        for (const { c, s: cs } of laneCross.get(id) ?? []) {
          if (!c.walk) { strict.add(c.id); continue; } // the reservation: a train hold on this stop line
          if (exit) { if (cs < 10) (turn === 's' ? strict : yieldTo).add(c.id); continue; }
          if (k === 0 && K.kind === 'connector') ((K.turn === 's' || cs < KL * 0.5) ? strict : yieldTo).add(c.id);
          else (turn === 's' ? strict : yieldTo).add(c.id);
        }
      });
    }
    // the bridge's right turn has its own green, separate from the walk (survey b5 chunk 1)
    if (near(n, BRIDGE)) for (const x of yieldTo) strict.add(x);
    for (const x of strict) yieldTo.delete(x);
    l.stop = { s, signal: gid.get(ni) ?? null, crossings: [...strict].sort((a, b) => a - b), yieldCrossings: [...yieldTo].sort((a, b) => a - b), control: null, phase: -1, node: ni, branches: brs };
  }
}
console.log(`stop lines: ${stopNote.inBand} moved out of a crossing band, ${stopNote.besideRoad} moved back from a road alongside, ${stopNote.onBed} moved back off the track bed`);
// non-signal control
for (const [ni, list] of approachesOf) {
  const n = nodes[ni];
  if (gid.has(ni)) {
    const g = groups[gid.get(ni)];
    for (const li of list) {
      if (g.pedOnly && !lanes[li].main) { lanes[li].stop.control = 'stop'; lanes[li].stop.signal = null; lanes[li].stop.pedOnlySkip = true; } // the side street keeps its stop sign
      else lanes[li].stop.control = 'signal';
    }
    continue;
  }
  if (n.kind === 'xing') { for (const li of list) lanes[li].stop.control = 'yield'; continue; }
  // junction: the through road has priority, the rest stop (or yield at a merge)
  const es = n.edges.map((i) => edges[i]);
  let bestPair = null;
  for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) {
    const a = es[i], b = es[j];
    const da = outDir(a, ni), db = outDir(b, ni);
    if (da[0] * db[0] + da[1] * db[1] > -0.7) continue;
    const score = Math.min(a.attrs.rank, b.attrs.rank) * 10 + (roadId(a) === roadId(b) ? 5 : 0);
    if (!bestPair || score > bestPair.score) bestPair = { score, ids: new Set([a.id, b.id]), rank: Math.min(a.attrs.rank, b.attrs.rank) };
  }
  const allWay = atPlace(n, MARKS.ALL_WAY_STOPS) || es.length >= 4 && es.every((e) => e.attrs.rank === es[0].attrs.rank) && es[0].attrs.rank <= 3;
  const merge = isMergeNode(n);
  for (const li of list) {
    const l = lanes[li];
    const pri = bestPair && bestPair.ids.has(l.edge) && !allWay;
    l.stop.control = pri ? 'priority' : merge ? 'yield' : 'stop';
  }
}

// ---- phases per signal group -------------------------------------------------------------------
const mainAxisOf = (g) => {
  let sx = 0, sz = 0;
  const pick = [];
  for (const ni of g.nodes) for (const ei of nodes[ni].edges) pick.push(edges[ei]);
  const top = Math.max(...pick.map((e) => (e.attrs.main ? 100 : e.attrs.rank)));
  for (const e of pick) {
    if ((e.attrs.main ? 100 : e.attrs.rank) !== top) continue;
    const L = polyLen(e.pts); const d = dirAt(e.pts, L / 2);
    const a = 2 * Math.atan2(d[1], d[0]);
    sx += Math.cos(a) * L; sz += Math.sin(a) * L;
  }
  const a = Math.atan2(sz, sx) / 2;
  return [Math.cos(a), Math.sin(a)];
};
/** two polylines cross (not at shared ends)? */
function polysCross(p, q) {
  for (let i = 0; i + 1 < p.length; i++) for (let j = 0; j + 1 < q.length; j++) {
    const h = segX(p[i], p[i + 1], q[j], q[j + 1]);
    if (!h) continue;
    const tp = (i + h[0]) / (p.length - 1), tq = (j + h[1]) / (q.length - 1);
    if (tp > 0.04 && tp < 0.96 && tq > 0.04 && tq < 0.96) return true;
  }
  return false;
}
/**
 * Do two approach lanes conflict (some pair of their paths through the group must not run
 * together)? Paths cross or merge, unless the approaches are head-on and one of the two paths
 * turns (a permissive turn yields). tools/test_roadnet.mjs checks the same rule.
 */
function approachesConflict(l1, l2) {
  if (l1.edge === l2.edge && l1.dir === l2.dir) return false;
  const d1 = endDir(l1), d2 = endDir(l2);
  const opposing = d1[0] * d2[0] + d1[1] * d2[1] < -0.77;
  for (const b1 of l1.stop.branches) for (const b2 of l2.stop.branches) {
    const t1 = branchTurn(b1), t2 = branchTurn(b2);
    const permissive = opposing && (t1 !== 's' || t2 !== 's');
    if (permissive) continue;
    if (b1.some((id) => b2.includes(id))) return true; // merging
    for (const i1 of b1) for (const i2 of b2) {
      const k1 = lanes[i1], k2 = lanes[i2];
      if (k1.kind === 'lane' && !isInternal(k1)) continue;
      if (k2.kind === 'lane' && !isInternal(k2)) continue;
      if (polysCross(k1.pts, k2.pts)) return true;
    }
  }
  return false;
}
/**
 * Kenmore, westbound: from the inner lane every way leads across the oncoming avenue. With its green beside theirs it mostly stood and gave way at rush
 * hour (in some turns one car got over), and the line behind it stood for up to six minutes. So it has its green with the street from the south, whose way turns off beside it, and the
 * seconds are shared out anew. line, beside: where the two stop lines are, m; green: s of each phase.
 */
const OWN_GREEN = [{ line: [886, 116], beside: [852, 156], green: [24, 16, 39] }];
const lineAt = (l, [x, z]) => Math.hypot(l.pts.at(-1)[0] - x, l.pts.at(-1)[1] - z) < 2.5;
const RANK_W = (l) => (l.main ? 1.2 : { 9: 1.2, 8: 1.1, 7: 1, 6: 0.9, 5: 0.8, 4: 0.9, 3: 0.5, 2: 0.4, 1: 0.3 }[l.rank] ?? 0.5);
const signals = [];
for (const l of lanes) if (l.stop) l.stop.signal = null;
for (const n of nodes) n.signal = null;
for (const g of groups) {
  const axis = mainAxisOf(g);
  const appr = [];
  for (const ni of [...g.nodes].sort((a, b) => a - b)) for (const li of approachesOf.get(ni) ?? []) if (!lanes[li].stop.pedOnlySkip) appr.push(lanes[li]);
  if (!appr.length) continue;
  const phaseOf = new Map();
  // one unit per approach lane. Lanes along the main axis first, the busiest roads first, and
  // a lane with a left across the reservation after the through lanes.
  const crossesRes = (l) => l.stop.branches.some((br) => br.some((id) => (laneCross.get(id) ?? []).some(({ c }) => !c.walk)) && branchTurn(br) === 'l');
  const units = appr.map((l) => { const d = endDir(l); return { l, along: Math.abs(d[0] * axis[0] + d[1] * axis[1]) > 0.72, rank: l.main ? 100 : l.rank, late: crossesRes(l) && l.main }; });
  units.sort((a, b) => (b.along - a.along) || (a.late - b.late) || (b.rank - a.rank) || (a.l.id - b.l.id));
  const phases = [[], []];
  for (const u of units) {
    let p = u.along ? 0 : 1;
    while (phases[p] && phases[p].some((o) => approachesConflict(o.l, u.l))) p++;
    if (!phases[p]) phases[p] = [];
    phases[p].push(u);
    phaseOf.set(u.l.id, p);
  }
  const own = OWN_GREEN.find((o) => appr.some((l) => lineAt(l, o.line)));
  if (own) phaseOf.set(appr.find((l) => lineAt(l, own.line)).id, phaseOf.get(appr.find((l) => lineAt(l, own.beside)).id));
  const used = [...new Set(phaseOf.values())].sort((a, b) => a - b);
  const remap = new Map(used.map((p, i) => [p, i]));
  for (const [li, p] of phaseOf) { phaseOf.set(li, remap.get(p)); lanes[li].stop.phase = remap.get(p); }
  let nPh = used.length;
  // pedestrian crossings in the group
  const gCross = crossings.filter((c) => c.walk && c.nodes.some((ni) => g.nodes.has(ni)));
  const strictApproaches = new Map(gCross.map((c) => [c.id, new Set()]));
  for (const l of appr) for (const ci of l.stop.crossings) if (strictApproaches.has(ci)) strictApproaches.get(ci).add(phaseOf.get(l.id));
  const busy = gCross.some((c) => c.busy) || g.ped;
  const pedOnly = !!g.pedOnly;
  let pedPhase = -1;
  const needPed = busy || pedOnly || gCross.some((c) => { const bad = strictApproaches.get(c.id); return bad.size && [...Array(nPh).keys()].every((p) => bad.has(p)); });
  if (needPed) pedPhase = nPh++;
  // timings: one cycle for every Comm Ave signal (the green wave), greens shared by demand
  const isMain = [...g.nodes].some((ni) => nodes[ni].edges.some((ei) => edges[ei].attrs.main));
  const hasThrough = appr.some((l) => l.stop.branches.some((br) => br.some((id) => isInternal(lanes[id]))));
  const demand = [], ph = [];
  for (let p = 0; p < nPh; p++) {
    const ls = appr.filter((l) => phaseOf.get(l.id) === p);
    const byApp = new Map();
    for (const l of ls) { const k = `${l.edge}:${l.dir}`; byApp.set(k, (byApp.get(k) ?? 0) + RANK_W(l)); }
    // demand: the busiest approach counts fully, the others in the phase half (lanes x class weight)
    const vals = [...byApp.values()].sort((a, b) => b - a);
    demand.push(p === pedPhase ? 0 : Math.max(0.3, (vals[0] ?? 0) + 0.5 * vals.slice(1).reduce((a, b) => a + b, 0)));
    const rank = ls.length ? Math.max(...ls.map((l) => l.rank)) : 0;
    ph.push({ green: 0, yellow: p === pedPhase ? 0 : rank >= 6 ? 4 : 3, allRed: hasThrough ? 3 : 2 });
  }
  const cycleTarget = isMain ? MAIN_CYCLE : clamp(55 + 15 * (nPh - 2), 55, 100);
  const pedGreen = pedPhase >= 0 ? (busy ? 20 : 14) : 0;
  void pedOnly;
  const lost = ph.reduce((s, p) => s + p.yellow + p.allRed, 0);
  const avail = Math.max(nPh * 10, cycleTarget - lost - pedGreen);
  const dsum = demand.reduce((a, b) => a + b, 0) || 1;
  // a phase serving a primary road or bigger gets at least 15 s
  const minG = (i) => (i === 0 && isMain ? 24 : appr.some((l) => phaseOf.get(l.id) === i && l.rank >= 7) ? 15 : 10);
  ph.forEach((p, i) => { p.green = i === pedPhase ? pedGreen : Math.max(minG(i), Math.round((avail * demand[i]) / dsum)); });
  let cycle = ph.reduce((s, p) => s + p.green + p.yellow + p.allRed, 0);
  if (isMain && cycle !== MAIN_CYCLE) {
    let extra = MAIN_CYCLE - cycle;
    for (let k = ph.length - 1; k >= 0 && extra < 0; k--) { if (k === pedPhase) continue; const p = ph[k]; const cut = Math.max(0, Math.min(p.green - minG(k), -extra)); p.green -= cut; extra += cut; }
    if (extra > 0) ph[0].green += extra;
    cycle = ph.reduce((s, p) => s + p.green + p.yellow + p.allRed, 0);
  }
  if (own) { if (ph.length !== own.green.length || own.green.reduce((a, g, i) => a + g + ph[i].yellow + ph[i].allRed, 0) !== cycle) throw new Error('OWN_GREEN: the phases there are others now'); ph.forEach((p, i) => { p.green = own.green[i]; }); }
  // centre and green-wave offset
  let cx = 0, cz = 0; for (const ni of g.nodes) { cx += nodes[ni].x; cz += nodes[ni].z; } cx /= g.nodes.size; cz /= g.nodes.size;
  let offset = (g.id * 29) % cycle;
  if (isMain) { const { s } = T.project(cx, cz); offset = (((-s / GREEN_WAVE_SPEED) % cycle) + cycle) % cycle; }
  let t = 0; for (const p of ph) { p.start = t; t += p.green + p.yellow + p.allRed; }
  // crossings: walk where no strictly conflicting approach has green
  for (const c of gCross) {
    const bad = strictApproaches.get(c.id);
    let okPh = [...Array(nPh).keys()].filter((p) => !bad.has(p));
    if ((busy || pedOnly) && pedPhase >= 0 && c.hits.length) okPh = okPh.filter((p) => p === pedPhase || !bad.size); // busy junction: the ped phase only
    if (!c.hits.length && c.rail) okPh = [...Array(nPh).keys()]; // reservation only: always (but trains)
    const len = dist(c.a, c.b);
    const flash = clamp(len / 1.2 + 2, 5, 14);
    c.signal = signals.length;
    c.walkTimes = okPh.map((p) => {
      const P = ph[p], end = P.start + P.green + P.yellow;
      const walkEnd = Math.max(P.start + 4, end - flash);
      return [P.start, walkEnd, end];
    });
  }
  const sigId = signals.length;
  for (const l of appr) l.stop.signal = sigId;
  for (const ni of g.nodes) nodes[ni].signal = sigId;
  signals.push({ id: sigId, x: cx, z: cz, nodes: [...g.nodes].sort((a, b) => a - b), cycle, offset, phases: ph, pedPhase, main: isMain, busy: gCross.some((c) => c.busy), axis, ped: !!g.ped || pedOnly });
}
// crossings outside any group: no signal (yield); rail ones still get a train hold
for (const c of crossings) { c.signal ??= null; }
for (const l of lanes) if (l.stop && l.stop.signal == null && l.stop.control === 'signal') { l.stop.control = 'stop'; l.stop.phase = -1; }
// road-rail crossings that no live lane uses are not kept (see the output: unused crossings dropped)
for (const c of crossings) if (!c.walk && ![...c.hitLanes.keys()].some((i) => alive[i])) c.unused = true;
// road-rail crossings: the signal of the stop lines that hold for them
for (const c of crossings) if (!c.walk) {
  for (const l of lanes) if (l.stop && l.stop.signal != null && l.stop.crossings.includes(c.id)) { c.signal = l.stop.signal; break; }
}

// =================================================================================================
// 7. bikeways
// =================================================================================================
const bikeways = []; // { id, kind, pts, next:[], exits:[{lane,s}], source, sink, edge, dir }
const edgeBikes = new Map(); // edge -> { fwd: { first, last }, bwd: { first, last } } bikeway ids
/** The BIKE_PLAN row at a point on Comm Ave (chainage and side there), or null. */
function planAtPoint(q) {
  const { s } = T.project(q[0], q[1]);
  const c = T.at(s);
  const side = (q[0] - c.x) * c.ox + (q[1] - c.z) * c.oz > 0 ? 'N' : 'S';
  return BIKE_PLAN.find((r) => r.side.includes(side) && s >= r.s0 && s < r.s1) ?? null;
}
for (const e of edges) {
  const L = polyLen(e.pts), c = cumOf(e.pts);
  const centre = subPoly(e.pts, e.sa, L - e.sb, c);
  const rec = {};
  const { fwd: offF, bwd: offB, lw } = laneOffsets(e);
  for (const dir of [1, -1]) {
    const nLanes = dir > 0 ? e.attrs.F : e.attrs.B;
    if (!nLanes) continue;
    const tag = dir > 0 ? (e.attrs.F && !e.attrs.B ? e.attrs.cycR ?? e.attrs.cycL : e.attrs.cycR) : (!e.attrs.F ? e.attrs.cycL ?? e.attrs.cycR : e.attrs.cycL);
    const base = dir > 0 ? centre : centre.slice().reverse();
    const bc = cumOf(base), BL = bc[bc.length - 1];
    // pieces along the edge: Comm Ave changes facility by chainage and side (BIKE_PLAN), so the
    // edge is cut wherever the plan row changes; other streets are one piece
    const pieces = [];
    if (e.attrs.main) {
      let cur = null;
      for (let s0 = 0; s0 <= BL + 1e-6; s0 = s0 >= BL ? BL + 1 : Math.min(BL, s0 + 1)) {
        const row = planAtPoint(pointAt(base, s0, bc));
        if (!cur || cur.row !== row) { if (cur) cur.s1 = s0; cur = { row, s0, s1: BL }; pieces.push(cur); }
      }
      // drop slivers under 2 m into their neighbour
      for (let i = pieces.length - 1; i > 0; i--) if (pieces[i].s1 - pieces[i].s0 < 2) { pieces[i - 1].s1 = pieces[i].s1; pieces.splice(i, 1); }
    } else pieces.push({ row: null, s0: 0, s1: BL });
    const ids = [];
    const rightLane = (dir > 0 ? offF : offB)[0];
    for (const pc of pieces) {
      let kind = null, off, surface;
      if (e.attrs.main) {
        const row = pc.row;
        if (row && row.kind === 'track') { kind = 'track'; off = kerbOff(e) + row.out; surface = row.surface; }
        // painted: just right of the kerb-side travel lane, between it and the parked cars
        else if (row && row.kind === 'lane') { kind = 'lane'; off = rightLane + lw / 2 + BIKE_LANE_W / 2; }
      } else if (e.attrs.sec) {
        const { R, L: Lf } = e.attrs.sec, own = dir > 0 ? R : Lf, other = dir > 0 ? Lf : R;
        if (own.bike != null) { kind = 'lane'; off = e.attrs.w / 2 - own.bike; }
        else if (other.bike != null && !(e.attrs.F && e.attrs.B)) { kind = 'lane'; off = -(e.attrs.w / 2 - other.bike); } // on the left of a one-way street
      } else if (tag === 'lane') { kind = 'lane'; off = e.attrs.w / 2 - 0.8; if (e.attrs.green) surface = 'green'; }
      if (!kind || pc.s1 - pc.s0 < 1) { ids.push(null); continue; }
      const id = bikeways.length;
      bikeways.push({ id, kind, pts: offsetPoly(subPoly(base, pc.s0, pc.s1, bc), off), next: [], exits: [], from: -1, to: -1, edge: e.id, dir, surface });
      ids.push(id);
    }
    // link the pieces (a short connector where the facility steps sideways)
    for (let i = 0; i + 1 < ids.length; i++) {
      const A = ids[i] != null ? bikeways[ids[i]] : null, Bn = ids[i + 1] != null ? bikeways[ids[i + 1]] : null;
      if (!A || !Bn) continue;
      const p0 = A.pts[A.pts.length - 1], p3 = Bn.pts[0];
      if (dist(p0, p3) < 0.3) { A.next.push(Bn.id); continue; }
      // the step: back the end and the start off a few metres so the transition is gradual
      const cut = Math.min(4, polyLen(A.pts) / 3, polyLen(Bn.pts) / 3);
      A.pts = subPoly(A.pts, 0, polyLen(A.pts) - cut); Bn.pts = subPoly(Bn.pts, cut, polyLen(Bn.pts));
      const q0 = A.pts[A.pts.length - 1], q3 = Bn.pts[0];
      const cid = bikeways.length;
      bikeways.push({ id: cid, kind: 'connector', pts: bezier(q0, dirAt(A.pts, polyLen(A.pts) - 0.3), q3, dirAt(Bn.pts, 0.3)), next: [Bn.id], exits: [], from: -1, to: -1, edge: -1, dir: 0 });
      A.next.push(cid);
    }
    const live = ids.filter((x) => x != null);
    if (!live.length) continue;
    // only the first and last pieces touch the nodes (and only when they reach the edge's ends)
    const first = bikeways[live[0]], last = bikeways[live[live.length - 1]];
    if (ids[0] != null) first.from = dir > 0 ? e.a : e.b;
    if (ids[ids.length - 1] != null) last.to = dir > 0 ? e.b : e.a;
    rec[dir > 0 ? 'fwd' : 'bwd'] = { first: ids[0], last: ids[ids.length - 1] };
  }
  if (e.attrs.cycL === 'contra' && e.attrs.F && !e.attrs.B && polyLen(centre) > 3) { // against the cars, left of their lane
    const id = bikeways.length, y = offF[offF.length - 1] - lw / 2 - CONTRA + BIKE_LANE_W / 2;
    bikeways.push({ id, kind: 'lane', pts: offsetPoly(centre.slice().reverse(), -y), next: [], exits: [], from: e.b, to: e.a, edge: e.id, dir: -1, contra: true });
    rec.bwd = { first: id, last: id };
  }
  edgeBikes.set(e.id, rec);
}
// Comm Ave: the track replaces the mapped cycle ways that run alongside it
const mainSegs = [];
for (const e of edges) if (e.attrs.main) for (let i = 0; i + 1 < e.pts.length; i++) mainSegs.push([e.pts[i], e.pts[i + 1], e]);
const nearMain = (q, d) => mainSegs.some(([a, b, e]) => { const r = projSeg(q, a, b); if (r.d > e.attrs.w / 2 + 5) return false; const L = dist(a, b); return Math.abs(((b[0] - a[0]) * d[0] + (b[1] - a[1]) * d[1]) / L) > 0.85; });
// street bikeway connectors at nodes
for (const n of nodes) {
  if (n.kind === 'edge') continue;
  const ins = [], outs = [];
  for (const ei of n.edges) {
    const e = edges[ei], r = edgeBikes.get(e.id) ?? {};
    for (const d of [r.fwd, r.bwd]) {
      if (!d) continue;
      if (d.last != null && bikeways[d.last].to === n.id) ins.push(d.last);
      if (d.first != null && bikeways[d.first].from === n.id) outs.push(d.first);
    }
  }
  for (const bi of ins) {
    const b = bikeways[bi], p0 = b.pts[b.pts.length - 1], d0 = dirAt(b.pts, polyLen(b.pts) - 0.5);
    let any = false;
    for (const bo of outs) {
      const o = bikeways[bo];
      if (o.edge === b.edge && n.kind !== 'xing' && n.kind !== 'rail' && n.kind !== 'joint') continue;
      const d3 = dirAt(o.pts, 0.5);
      if (Math.abs(turnAngle(d0, d3)) > 2.6) continue;
      const p3 = o.pts[0];
      if (dist(p0, p3) < 0.3) { b.next.push(bo); any = true; continue; }
      const id = bikeways.length;
      bikeways.push({ id, kind: 'connector', pts: bezier(p0, d0, p3, d3), next: [bo], exits: [], from: n.id, to: n.id, edge: -1, dir: 0, ...(b.surface === 'green' && o.surface === 'green' && Math.abs(turnAngle(d0, d3)) < 0.6 ? { surface: 'green' } : {}) });
      b.next.push(id); any = true;
    }
    // continue on the road: the car connectors from the rightmost lane of the same approach
    const e = edges[b.edge], r = edgeLanes.get(e.id), lane0 = (b.dir > 0 ? r.fwd : r.bwd)[0];
    if (lane0 != null && liveLane(lane0)) for (const ci of lanes[lane0].next) if (liveLane(ci) && lanes[ci].bikeOk !== false) b.exits.push({ lane: ci, s: 0 });
    void any;
  }
}
// bike signals: a street bikeway arriving at a signalized junction shows the phase of the car lane
// beside it. Eastbound at Carlton St and at the BU Bridge the riders get a head start (cyclist-only
// signals, survey b5 chunk 1): the car lane beside them waits BIKE_LEAD s into its green.
let bikeStops = 0;
for (const b of bikeways) {
  if (b.edge < 0 || b.to < 0 || nodes[b.to].kind !== 'junction') continue;
  const e = edges[b.edge], r = edgeLanes.get(e.id), lane0 = (b.dir > 0 ? r.fwd : r.bwd)[0];
  const l = lanes[lane0];
  if (!l?.stop || l.stop.signal == null || l.stop.phase < 0 || !liveLane(lane0)) continue;
  const sig = signals[l.stop.signal];
  const { s: sc } = T.project(sig.x, sig.z);
  const plan = bikePlanFor(e);
  const lead = plan && BIKE_LEAD.some((x) => Math.abs(sc - x.s) < x.r && (() => { const q = T.at(sc); const m = pointAt(b.pts, polyLen(b.pts)); return ((m[0] - q.x) * q.ox + (m[1] - q.z) * q.oz > 0 ? 'N' : 'S') === x.side; })()) ? BIKE_LEAD_S : 0;
  b.stop = { s: Math.max(0.3, polyLen(b.pts) - 0.5), signal: l.stop.signal, phase: l.stop.phase, lead };
  if (lead) l.stop.delay = lead;
  bikeStops++;
}
console.log(`bike signals: ${bikeStops} bikeway stop lines, ${bikeways.filter((b) => b.stop?.lead).length} with a head start`);
// mapped cycle paths ('c'): one-way where the snapshot says so, else both ways
{
  const cyc = snapshot.filter((el) => el.type === 'way' && el.tags?.highway === 'cycleway' && el.geometry).map((el) => ({ t: el.tags, p: el.geometry.map((g) => toWorld(g.lon, g.lat)) }));
  const cg = new Grid(30), cs = [];
  cyc.forEach((w, wi) => { for (let i = 0; i + 1 < w.p.length; i++) { const id = cs.length; cs.push([w.p[i], w.p[i + 1], wi]); cg.add(id, Math.min(w.p[i][0], w.p[i + 1][0]), Math.min(w.p[i][1], w.p[i + 1][1]), Math.max(w.p[i][0], w.p[i + 1][0]), Math.max(w.p[i][1], w.p[i + 1][1])); } });
  const paths = [];
  for (const gp of ground.paths) {
    if (gp.k !== 'c') continue;
    const p = []; for (let i = 0; i < gp.pts.length; i += 2) p.push([gp.pts[i], gp.pts[i + 1]]);
    if ((gp.l ?? 0) !== 0 && false) continue;
    const L = polyLen(p), c = cumOf(p);
    const mid = pointAt(p, L / 2, c), md = dirAt(p, L / 2, c);
    if (nearMain(mid, md)) continue; // replaced by the Comm Ave track
    if (insideLen(p) > 1) continue;
    // one-way? find the snapshot cycleway under the middle
    let oneway = 0;
    for (const id of cg.query(mid[0] - 1, mid[1] - 1, mid[0] + 1, mid[1] + 1)) {
      const [a, b, wi] = cs[id]; if (projSeg(mid, a, b).d > 0.8) continue;
      const t = cyc[wi].t; if (t.oneway === 'yes') { const sd = [b[0] - a[0], b[1] - a[1]]; oneway = sd[0] * md[0] + sd[1] * md[1] > 0 ? 1 : -1; }
      break;
    }
    paths.push({ p, oneway });
  }
  const startIdx = new Map();
  const ends = [];
  for (const { p, oneway } of paths) {
    for (const dir of oneway ? [oneway] : [1, -1]) {
      const base = dir > 0 ? p : p.slice().reverse();
      const id = bikeways.length;
      bikeways.push({ id, kind: 'path', pts: oneway ? base : offsetPoly(base, 0.6), next: [], exits: [], from: -1, to: -1, edge: -1, dir, raw: base, twoWay: !oneway });
      ends.push(id);
    }
  }
  // link: an end near the start of another path bikeway
  const sg = new Grid(10);
  for (const id of ends) { const q = bikeways[id].pts[0]; sg.add(id, q[0], q[1], q[0], q[1]); }
  const streetStarts = bikeways.filter((b) => b.kind === 'lane' || b.kind === 'track');
  for (const id of ends) {
    const b = bikeways[id], q = b.pts[b.pts.length - 1], d0 = dirAt(b.pts, polyLen(b.pts) - 0.3);
    for (const o of sg.query(q[0] - 3, q[1] - 3, q[0] + 3, q[1] + 3)) {
      if (o === id) continue;
      const ob = bikeways[o];
      if (dist(ob.pts[0], q) > 2.5) continue;
      const tw = turnAngle(d0, dirAt(ob.pts, 0.3));
      if (Math.abs(tw) > 2.6 && !(ob.raw && b.raw && dist(ob.raw[0], b.raw[b.raw.length - 1]) < 0.1 && b.twoWay)) continue;
      b.next.push(o);
    }
    // street bikeways starting near
    for (const ob of streetStarts) if (dist(ob.pts[0], q) < 12 && Math.abs(turnAngle(d0, dirAt(ob.pts, 0.5))) < 2.2) b.next.push(ob.id);
    if (onEdgeOfMap(b.raw[b.raw.length - 1])) b.sink = true;
    if (onEdgeOfMap(b.raw[0])) b.source = true;
    // dead end with nothing: turn around onto the twin (two-way paths), or join a car lane
    if (!b.next.length && !b.sink) {
      const twin = b.twoWay ? (b.dir > 0 ? id + 1 : id - 1) : -1;
      let best = null;
      for (const id2 of laneSegGrid.query(q[0] - 10, q[1] - 10, q[0] + 10, q[1] + 10)) {
        const ls = laneSegs[id2]; if (!ls.l.bikeOk || ls.l.kind !== 'lane' || !liveLane(ls.l.id)) continue;
        const r = projSeg(q, ls.a, ls.b); if (r.d > 10) continue;
        if (!best || r.d < best.d) best = { d: r.d, lane: ls.l.id, s: ls.s0 + r.t * ls.L };
      }
      if (best) b.exits.push({ lane: best.lane, s: best.s });
      else if (twin >= 0) b.next.push(twin);
    }
  }
  // street bikeways ending into nothing: join a path that starts near
  for (const b of streetStarts) {
    const q = b.pts[b.pts.length - 1];
    if (b.surface === 'green' && !b.next.length) { // off the bridge: on to the path that lies ahead, never across the cars
      const d = dirAt(b.pts, polyLen(b.pts) - 0.5); let best = null;
      for (const o of sg.query(q[0] - 20, q[1] - 20, q[0] + 20, q[1] + 20)) { const p = bikeways[o].pts[0], l = dist(p, q); if (l > 20 || l < 1 || (p[0] - q[0]) * d[0] + (p[1] - q[1]) * d[1] < 0.8 * l || (p[0] - q[0]) * -d[1] + (p[1] - q[1]) * d[0] < 0) continue; if (!best || l < best.l) best = { o, l }; }
      if (best) { const p = bikeways[best.o], id = bikeways.length; bikeways.push({ id, kind: 'connector', pts: bezier(q, d, p.pts[0], dirAt(p.pts, 0.3)), next: [best.o], exits: [], from: -1, to: -1, edge: -1, dir: 0 }); b.next.push(id); continue; }
    }
    for (const o of sg.query(q[0] - 12, q[1] - 12, q[0] + 12, q[1] + 12)) if (dist(bikeways[o].pts[0], q) < 12 && !b.next.includes(o)) b.next.push(o);
  }
}
for (const b of bikeways) {
  if (b.from >= 0 && nodes[b.from]?.kind === 'edge' && b.kind !== 'connector') b.source = true;
  if (b.to >= 0 && nodes[b.to]?.kind === 'edge' && b.kind !== 'connector') b.sink = true;
}
// Where a bikeway ends with nothing after it the riders go on in the car lane that lies there, and where one begins
// they come back out of it: b.exits and b.enter, { lane, s }.
{
  const rides = (l, deep = 2) => l.bikeOk && liveLane(l.id) && (!deep || l.sink || l.next.some((n) => rides(lanes[n], deep - 1)));
  const beside = (q, h, reach, ok) => {
    let best = null;
    for (const id of laneSegGrid.query(q[0] - reach, q[1] - reach, q[0] + reach, q[1] + reach)) {
      const ls = laneSegs[id], r = projSeg(q, ls.a, ls.b); if (r.d > reach || (best && r.d >= best.d) || !ok(ls.l)) continue;
      if (Math.abs(turnAngle(h, [(ls.b[0] - ls.a[0]) / ls.L, (ls.b[1] - ls.a[1]) / ls.L])) < 0.8) best = { d: r.d, lane: ls.l.id, s: ls.s0 + r.t * ls.L };
    }
    return best && { lane: best.lane, s: best.s };
  };
  let on = 0, off = 0; const still = [];
  for (const b of bikeways) {
    b.enter = [];
    if (b.kind === 'connector' || polyLen(b.pts) < 1) continue;
    const L = polyLen(b.pts), h0 = dirAt(b.pts, 0.3), h1 = dirAt(b.pts, L - 0.3);
    if (b.kind !== 'path') { const e = beside(b.pts[0], h0, 7, (l) => l.kind === 'lane' && l.bikeOk && liveLane(l.id)); if (e) { b.enter.push(e); off++; } }
    if (b.next.length || b.sink) continue;
    b.exits = b.exits.filter((x) => rides(lanes[x.lane]));
    if (!b.exits.length) { const e = beside(b.pts[b.pts.length - 1], h1, 12, (l) => rides(l)); if (e) b.exits.push(e); }
    if (b.exits.length) on++; else still.push(b.pts[b.pts.length - 1].map(Math.round).join(','));
  }
  console.log(`bikeways: ${on} lead on to a car lane, ${off} can be joined from one, ${still.length} stop dead${still.length ? ` at ${still.join(' ')}` : ''}`);
}

// =================================================================================================
// 7b. crosswalks as marked, kerb ramps, and where the signals stand
// =================================================================================================
// Crosswalks: each way over a carriageway from kerb line to kerb line, once. Where two lie on each
// other the better known one stays: with a signal, then mapped as a crossing, then the longer.
const BARE_CROSSINGS = [[-889, 50], [-163, -153], [310, 231], [1267, -27]]; // mapped as unpainted
const ramps = []; // { x, z (kerb), nx, nz (kerb's normal, to the sidewalk), ux, uz (the walk, outwards), w, pad, crosswalk, signal }
{
  for (const c of crossings) if (c.walk && c.xw >= 0) crosswalks[c.xw].crossings.push(c);
  let cand = crosswalks.filter((x) => x.crossings.length);
  const minorOnly = (x) => x.crossings.every((c) => c.hits.every((h) => h.e.attrs.cls === 'service'));
  cand = cand.filter((x) => !minorOnly(x)); // driveways and alleys: the sidewalk runs on across them
  const n0 = cand.length, styled = MARKS.CROSSING_STYLES.map(([lng, lat, style]) => { const [x, z] = toWorld(lng, lat); return { x, z, style }; });
  for (const w of snapshot) { const m = w.tags?.['crossing:markings']; if (m !== 'zebra' || !w.geometry) continue; const p = w.geometry.map((g) => toWorld(g.lon, g.lat)), q = pointAt(p, polyLen(p) / 2); if (!styled.some((k) => Math.hypot(k.x - q[0], k.z - q[1]) < 4)) styled.push({ x: q[0], z: q[1], style: 'bars' }); }
  for (const x of cand) {
    // (the way was laid straight: where that line meets the kerbs)
    { const L = dist(x.a, x.b), u = [(x.b[0] - x.a[0]) / L, (x.b[1] - x.a[1]) / L], s = shape.span(x.a[0], x.a[1], u[0], u[1], -3, L + 3, L / 2, (px, pz) => shape.layer(px, pz) === x.layer); if (s && s[0] > -2.9 && s[1] < L + 2.9) { const p = x.a; x.a = [p[0] + u[0] * s[0], p[1] + u[1] * s[0]]; x.b = [p[0] + u[0] * s[1], p[1] + u[1] * s[1]]; } }
    x.signal = x.crossings.find((c) => c.signal != null)?.signal ?? -1;
    // what is painted (docs/streets/markings_covers.md 1b): a ladder where a crossing is mapped or has a
    // signal, or what the map says of it (tools/street-marks.mjs); two lines where only a path meets the street and
    // ramps lead down to it (ESTIMATE); nothing where a crossing is mapped as unpainted
    const mid = [(x.a[0] + x.b[0]) / 2, (x.a[1] + x.b[1]) / 2], near = (list) => list.some(([a, b]) => Math.hypot(a - mid[0], b - mid[1]) < 9);
const known = styled.map((k) => ({ k, d: Math.hypot(k.x - mid[0], k.z - mid[1]) })).filter((k) => k.d < 6.5).sort((p, q) => p.d - q.d)[0]?.k;
    x.style = known ? { ladder: 1, lines: 2, bars: 3, surface: 0, none: 0 }[known.style] : near(BARE_CROSSINGS) ? 0 : x.rank < 3 && x.signal < 0 ? 2 : 1;
    x.busy = x.crossings.some((c) => c.busy); if (x.busy) x.w = Math.max(x.w, WIDE_CROSSING_W);
    const L = (x.L = dist(x.a, x.b)); x.u = [(x.b[0] - x.a[0]) / L, (x.b[1] - x.a[1]) / L]; x.n = right(x.u);
    // the kerbs along the crosswalk's two sides (a kerb at an angle, a rounded corner)
    const lim = x.w * 0.8, along = (o) => {
      const s = shape.span(x.a[0] + x.n[0] * o, x.a[1] + x.n[1] * o, x.u[0], x.u[1], -lim, L + lim, L / 2, (px, pz) => shape.layer(px, pz) === x.layer);
      if (!s) return [0, L];
      return [s[0] <= -lim + 0.05 ? 0 : s[0], s[1] >= L + lim - 0.05 ? L : s[1]];
    };
    x.sides = [-1, 1].map((sg) => { const p = along(sg * (x.w / 2 - 0.3)), q = along(sg * (x.w / 2)); const e = [Math.max(p[0], q[0]), Math.min(p[1], q[1])], m = sg * (x.w / 2 - 0.15), on = (t) => shape.layer(x.a[0] + x.n[0] * m + x.u[0] * t, x.a[1] + x.n[1] * m + x.u[1] * t) !== null;
      for (let k = 0; k < 10 && !on(e[0] + 0.1); k++) e[0] += 0.1; for (let k = 0; k < 10 && !on(e[1] - 0.1); k++) e[1] -= 0.1; return e; }); // (a line's own middle too)
    const in2 = [-0.25, 0.25].map((v) => along(v * x.w));
    x.bars = [Math.max(0, x.sides[0][0], x.sides[1][0], in2[0][0], in2[1][0]), Math.min(L, x.sides[0][1], x.sides[1][1], in2[0][1], in2[1][1])];
    // (a notch in the kerb between those lines)
    const bare = (s) => [-x.w / 2 + 0.35, 0, x.w / 2 - 0.35].some((v) => shape.layer(x.a[0] + x.u[0] * s + x.n[0] * v, x.a[1] + x.u[1] * s + x.n[1] * v) === null);
    for (let k = 0; k < 12 && (bare(x.bars[0] + 0.12) || bare(x.bars[0] + 0.4)); k++) x.bars[0] += 0.1;
    for (let k = 0; k < 12 && (bare(x.bars[1] - 0.12) || bare(x.bars[1] - 0.4)); k++) x.bars[1] -= 0.1;
  }
  const kerbAt = (x, s, sg) => { const on = (t) => shape.layer(x.a[0] + x.u[0] * t, x.a[1] + x.u[1] * t) !== null; return on(s - sg * 0.1) && !on(s + sg * 0.1); };
  cand = cand.filter((x) => kerbAt(x, 0, -1) && kerbAt(x, x.L, 1) && x.L >= 2.4 && x.bars[1] - x.bars[0] > 1.2);
  const score = (x) => (x.signal >= 0 ? 100 : 0) + x.rank * 20 + (x.style ? 5 : 0) + Math.min(19, x.L);
  cand.sort((p, q) => score(q) - score(p) || p.a[0] - q.a[0]);
  const kept = [];
  const overlap = (x, y) => { // share of the shorter one's centre line that lies on the other
    let n = 0, on = 0;
    for (let s = 0.3; s < x.L; s += 0.4) { n++; const px = x.a[0] + x.u[0] * s - y.a[0], pz = x.a[1] + x.u[1] * s - y.a[1], a = px * y.u[0] + pz * y.u[1], b = px * y.n[0] + pz * y.n[1]; if (a > -0.2 && a < y.L + 0.2 && Math.abs(b) < (x.w + y.w) / 2 - 0.2) on++; }
    return n ? on / n : 0;
  };
  // two that run side by side with less than a metre and a half between them are one crossing the map has twice
  const twin = (x, y) => { if (Math.abs(x.u[0] * y.u[0] + x.u[1] * y.u[1]) < 0.94) return false; const m = [(x.a[0] + x.b[0]) / 2 - y.a[0], (x.a[1] + x.b[1]) / 2 - y.a[1]], a = m[0] * y.u[0] + m[1] * y.u[1]; return a > 0 && a < y.L && Math.abs(m[0] * y.n[0] + m[1] * y.n[1]) < (x.w + y.w) / 2 + 1.5; };
  for (const x of cand) {
    if (kept.some((y) => y.layer === x.layer && Math.hypot(x.a[0] - y.a[0], x.a[1] - y.a[1]) < 80 && (Math.max(overlap(x, y), overlap(y, x)) > 0.12 || twin(x, y)))) continue;
    kept.push(x);
  }
  crosswalks.length = 0; crosswalks.push(...kept);
  crosswalks.sort((p, q) => p.crossings[0].id - q.crossings[0].id);
  // ramps: at every end with a sidewalk behind it, or an island long enough to stand on
  const ISLAND = 2.7, PAD = [0.6];
  let shared = 0;
  crosswalks.forEach((x, i) => {
    for (const [p, u] of [[x.a, [-x.u[0], -x.u[1]]], [x.b, x.u]]) {
      const k = shape.S.nearestKerb(p[0], p[1], 1.5); if (!k) continue; // the edge of the track bed: level
      if (shape.at(p[0] + u[0] * 0.5, p[1] + u[1] * 0.5) !== 'walk') continue;
      let room = 0; while (room < 4 && shape.at(p[0] + u[0] * (room + 0.25), p[1] + u[1] * (room + 0.25)) === 'walk') room += 0.25;
      let nx = k.nx, nz = k.nz; if (nx * u[0] + nz * u[1] < 0.35) { nx = u[0]; nz = u[1]; }
      if (k.d > 0.1) continue; // (a joint between two kerbs)
      if (room < ISLAND) continue; // cut through at the level of the street
      const r = { x: p[0], z: p[1], nx, nz, ux: u[0], uz: u[1], w: x.w, crosswalk: i, signal: x.signal, pad: 0 };
      if (ramps.some((o) => Math.hypot(o.x - r.x, o.z - r.z) < 1.3)) { shared++; continue; }
      // the pad lies wholly on the sidewalk: back from the kerb where that is rounded or runs askew
      r.pad = 0;
      for (let in0 = 0.05; in0 < 0.9 && !r.pad; in0 += 0.1) if ([[in0 - 0.03, -PAD[0]], [in0 - 0.03, PAD[0]], [in0, -PAD[0]], [in0, 0], [in0, PAD[0]], [in0 + 0.6, -PAD[0]], [in0 + 0.6, PAD[0]]].every(([a, b]) => shape.at(p[0] + nx * a - nz * b, p[1] + nz * a + nx * b) === 'walk')) r.pad = in0;
      ramps.push(r);
    }
  });
  console.log(`crosswalks: ${crosswalks.length} marked of ${n0} over streets (the others too short, or doubles); ${ramps.length} ramps, ${ramps.filter((r) => r.pad).length} with a pad, ${shared} shared`);
}

// stop lines and the crosswalks as they are painted: the whole line keeps a metre from the band
{
  let n = 0;
  for (const l of lanes) {
    if (!alive[l.id] || l.kind !== 'lane' || !l.stop || l.cls === 'service' || !['signal', 'stop'].includes(l.stop.control)) continue;
    const near = crosswalks.filter((x) => x.style && x.layer === l.layer && Math.abs(x.a[0] - l.pts[l.pts.length - 1][0]) < 40 && Math.abs(x.a[1] - l.pts[l.pts.length - 1][1]) < 40); if (!near.length) continue;
    const hit = (s) => { const q = pointAt(l.pts, s), d = dirAt(l.pts, s), r = right(d); return [-l.width / 2, 0, l.width / 2].some((v) => [0.4, -0.2].some((f) => near.some((x) => { const px = q[0] + r[0] * v + d[0] * f - x.a[0], pz = q[1] + r[1] * v + d[1] * f - x.a[1], t = px * x.u[0] + pz * x.u[1]; return t > -0.5 && t < x.L + 0.5 && Math.abs(px * x.n[0] + pz * x.n[1]) < x.w / 2 + 0.9; }))); };
    if (!hit(l.stop.s)) continue;
    for (let back = 0.25; back <= 5 && l.stop.s - back > 0.5; back += 0.25) if (!hit(l.stop.s - back)) { l.stop.s -= back; n++; break; }
  }
  console.log(`stop lines: ${n} moved back from a crosswalk that lies askew`);
}

// ---- heads ---------------------------------------------------------------------------------------
// One mast for each approach, all its heads on one arm that reaches over the lanes; or posts at the
// kerb, where the city has no arms (docs/streets/poles_signs.md 1.2) and for a single lane. Every
// pole stands on the sidewalk or on an island: clear of carriageways, driveways, tracks, crosswalks
// and their ramps, walls, trees, the railway and one another.
const POLE = { kerb: 0.6, drive: 0.4, bike: 0.35, ramp: 2.2, wall: 0.45, tree: 0.9, apart: 0.9, reach: 17 };
const ARM_S = [175, 201, 449, 543, 562, 668, 928, 1048, 1430, 1665, 1908], ARM_R = 30; // Comm Ave junctions with mast arms, by chainage
const heads = [], pedHeads = [], bikeHeads = [];
const poles = []; // { x, z, kind: 'mast' | 'post' | 'ped' | 'bike' }
{
  const trees = new Grid(10), treeList = [];
  for (let i = 0; i + 1 < ground.trees.length; i += 2) { trees.add(treeList.length, ground.trees[i], ground.trees[i + 1], ground.trees[i], ground.trees[i + 1]); treeList.push([ground.trees[i], ground.trees[i + 1]]); }
  const bg = new Grid(20), bs = [];
  for (const b of bikeways) for (let i = 0; i + 1 < b.pts.length; i++) {
    const p = b.pts[i], q = b.pts[i + 1], w = b.kind === 'track' ? 0.76 : b.kind === 'path' ? 0.7 : b.kind === 'lane' ? 0.76 : 0.6;
    bg.add(bs.length, Math.min(p[0], q[0]) - 2, Math.min(p[1], q[1]) - 2, Math.max(p[0], q[0]) + 2, Math.max(p[1], q[1]) + 2); bs.push([p, q, w]);
  }
  const xg = new Grid(20), xl = crossings.filter((c) => c.walk);
  xl.forEach((c, i) => xg.add(i, Math.min(c.a[0], c.b[0]) - 5, Math.min(c.a[1], c.b[1]) - 5, Math.max(c.a[0], c.b[0]) + 5, Math.max(c.a[1], c.b[1]) + 5));
  const o = {};
  const onRails = (x, z) => {
    const p = T.project(x, z); if (p.s < 0.5 || p.s > T.length - 0.5) return false;
    T.at(p.s, o); const d = Math.hypot(x - o.x, z - o.z), st = T.stops.some((s) => p.s > s.s0 - 1 && p.s < s.s1 + 1);
    return d < o.h + (st ? T.D.platformEdge + T.D.platformWidth + 0.6 : 3.1);
  };
  const free = (x, z, share = null) => {
    if (shape.S.kerbDist(x, z) < POLE.kerb || shape.drive(x, z) < POLE.drive || shape.at(x, z) !== 'walk') return false;
    for (const id of bg.query(x, z, x, z)) if (projSeg([x, z], bs[id][0], bs[id][1]).d < bs[id][2] + POLE.bike) return false;
    for (const id of xg.query(x, z, x, z)) {
      const c = xl[id], L = dist(c.a, c.b) || 1, u = [(c.b[0] - c.a[0]) / L, (c.b[1] - c.a[1]) / L], s = (x - c.a[0]) * u[0] + (z - c.a[1]) * u[1], v = Math.abs((x - c.a[0]) * -u[1] + (z - c.a[1]) * u[0]);
      if (s > -POLE.ramp && s < L + POLE.ramp && v < c.w / 2 + 0.25) return false;
    }
    for (const id of trees.query(x - 1, z - 1, x + 1, z + 1)) if (Math.hypot(treeList[id][0] - x, treeList[id][1] - z) < POLE.tree) return false;
    if (poles.some((p) => p !== share && Math.hypot(p.x - x, p.z - z) < POLE.apart)) return false;
    return collision.isFree(x, z, POLE.wall) && !onRails(x, z);
  };
  /** The cheapest free place: spots [[x, z, cost], ...]; a pole already there (of `kinds`) is shared. */
  const settle = (spots, kinds) => {
    spots.sort((p, q) => p[2] - q[2] || p[0] - q[0] || p[1] - q[1]);
    for (const s of spots) {
      const near = kinds && poles.find((p) => kinds.includes(p.kind) && Math.hypot(p.x - s[0], p.z - s[1]) < 0.9);
      if (near) return near;
      if (free(s[0], s[1])) return { x: s[0], z: s[1], fresh: true };
    }
    return null;
  };
  const add = (p, kind) => { if (p.fresh) { p = { x: Math.round(p.x * 10) / 10, z: Math.round(p.z * 10) / 10, kind }; poles.push(p); } return p; };
  let arms = 0, posts = 0; const lost = [];
  for (const s of signals) {
    const appr = [];
    for (const ni of s.nodes) for (const li of approachesOf.get(ni) ?? []) if (liveLane(li)) appr.push(lanes[li]);
    // an approach: the lanes that arrive side by side in one direction (also over two edges)
    const groups = [];
    for (const l of appr) {
      const d = endDir(l), q = pointAt(l.pts, l.stop.s), r = right(d);
      const g = groups.find((x) => x.d[0] * d[0] + x.d[1] * d[1] > 0.94 && x.lanes.some((k) => { const dx = q[0] - k.q[0], dz = q[1] - k.q[1]; return Math.abs(dx * d[0] + dz * d[1]) < 9 && Math.abs(dx * r[0] + dz * r[1]) < 4.2; }));
      if (g) g.lanes.push({ l, q }); else groups.push({ d, lanes: [{ l, q }] });
    }
    const sc = T.project(s.x, s.z), onMain = s.main && sc.d < 45;
    for (const g of groups) {
      const d = g.d, r = right(d), O = g.lanes[0].q;
      const lat = (q) => (q[0] - O[0]) * r[0] + (q[1] - O[1]) * r[1], fwd = (q) => (q[0] - O[0]) * d[0] + (q[1] - O[1]) * d[1];
      const ls = g.lanes.map((k) => ({ l: k.l, u: lat(k.q) })).sort((p, q) => q.u - p.u); // kerb lane first
      const f0 = Math.max(...g.lanes.map((k) => fwd(k.q)));
      // the far side of the whole crossing: follow the straight path through stopless links
      let far = -Infinity;
      for (const { l } of ls) {
        const st = l.next.map((i) => lanes[i]).find((k) => k.kind === 'connector' && k.turn === 's' && liveLane(k.id));
        if (!st) continue;
        let k = lanes[st.dst];
        for (let hop = 0; hop < 6 && isInternal(k); hop++) {
          const nx = k.next.map((i) => lanes[i]).filter((x) => liveLane(x.id)), sc2 = nx.find((x) => x.kind === 'connector' && x.turn === 's') ?? nx[0];
          if (!sc2) break; k = sc2.kind === 'connector' ? lanes[sc2.dst] : sc2;
        }
        far = Math.max(far, fwd(k.pts[0]) - f0);
      }
      const straight = far > -Infinity;
      far = clamp(straight ? far + 1.5 : 16, 12, 48);
      const uR = ls[0].u, uL = ls[ls.length - 1].u;
      const useArm = ls.length > 1 && (!onMain || ARM_S.some((x) => Math.abs(x - sc.s) < ARM_R));
      // what the photos show (docs/streets/poles_signs.md 1.2): black arms at the bridge and at Blandford
      // St, a yellow edge at Pleasant St, straight-on arrows at three junctions, two large name plates
      const by = (list, r = 25) => sc.d < 45 && list.some((x) => Math.abs(x - sc.s) < r);
      const extra = (by([1048, 175], 16) ? 2 : 0) | (by([1661]) ? 4 : 0) | (onMain && by([669, 1663]) ? 16 : 0), arrows = by([931, 1053, 1661]);
      const thru = new Set(ls.filter(({ l }) => { const t = l.next.map((i) => lanes[i]).filter((k) => k.kind === 'connector' && liveLane(k.id)); return t.length && t.every((k) => k.turn === 's'); }).map(({ l }) => l.id));
      const spot = (f, u) => [O[0] + d[0] * (f0 + f) + r[0] * u, O[1] + d[1] * (f0 + f) + r[1] * u];
      const put = (p, list, mount) => {
        for (const { l, u } of list) {
          // on the arm: straight out from the pole across the lanes. On a post: beside it.
          const f = fwd([p.x, p.z]), up = lat([p.x, p.z]), side = u < up ? -1 : 1;
          const at = mount === 'arm' && Math.abs(u - up) > 1.2 ? u : up + side * (mount === 'arm' ? 1.2 : 0);
          heads.push({ signal: s.id, x: O[0] + d[0] * f + r[0] * at, z: O[1] + d[1] * f + r[1] * at, heading: yawOf([-d[0], -d[1]]), lane: l.id, poleX: p.x, poleZ: p.z, flags: (mount === 'post' ? 1 : 0) | extra | (thru.has(l.id) && arrows ? 8 : 0) });
        }
      };
      const scan = (near, cost) => { const out = []; for (let f = near ? -4 : 6; f <= (near ? 5.5 : far + 14); f += 0.75) for (let u = uL - 13; u <= uR + 13; u += 0.5) { if (u > uL - 1.4 && u < uR + 1.4) continue; const c = cost(f, u, u > uR); if (c < 60) { const q = spot(f, u); out.push([q[0], q[1], c]); } } return out; };
      let ok = false;
      if (useArm) {
        const cost = (f, u, isR) => { const reach = isR ? u - uL : uR - u; return reach > POLE.reach ? 99 : Math.abs(f - far) * 0.55 + reach * 0.8 + (isR ? 0 : 5) + (f < 6 ? 14 : 0); };
        const p0 = settle(scan(false, cost), ['mast']) ?? settle(scan(true, cost), ['mast']);
        if (p0) { const p = add(p0, 'mast'); put(p, ls, 'arm'); arms++; ok = true; }
      }
      if (!ok) {
        // a post on the right, and for more than one lane another on the left
        const cost = (side) => (f, u, isR) => (isR !== side ? 99 : Math.abs(f - far) * 0.5 + (side ? u - uR : uL - u) * 1.2 + (f < 6 ? 14 : 0));
        const two = ls.length > 1, R = settle([...scan(false, cost(true)), ...scan(true, cost(true))], ['post', 'mast']);
        const pr = R ? add(R, 'post') : null;
        const Lp = two || !pr ? settle([...scan(false, cost(false)), ...scan(true, cost(false))], ['post', 'mast']) : null, pl = Lp ? add(Lp, 'post') : null;
        if (pr) put(pr, [ls[0]], 'post');
        if (pl) put(pl, [ls[ls.length - 1]], 'post');
        if (pr || pl) posts += !!pr + !!pl; else lost.push(`${O.map(Math.round).join(',')}`);
      }
    }
  }
  console.log(`signals: ${arms} mast arms, ${posts} posts with heads, ${heads.length} heads; approaches without a place for one: ${lost.length} ${lost.join(' ')}`);
  // pedestrian heads: beside the crosswalk at each end, facing the people waiting at the other
  let none = 0;
  for (const c of crossings) {
    if (!c.walk || c.signal == null || !c.hits.length) continue;
    const L = dist(c.a, c.b) || 1, u = [(c.b[0] - c.a[0]) / L, (c.b[1] - c.a[1]) / L];
    for (const [p, f] of [[c.a, u], [c.b, [-u[0], -u[1]]]]) {
      if (shape.at(p[0] - f[0] * 0.6, p[1] - f[1] * 0.6) !== 'walk' && shape.at(p[0] - f[0] * 0.1, p[1] - f[1] * 0.1) !== 'walk') { none++; continue; } // a joint on the way over, the track bed
      const side = right(f), spots = [];
      for (let b = -0.4; b <= 3.6; b += 0.4) for (let v = c.w / 2 + 0.35; v <= c.w / 2 + 3.6; v += 0.3) for (const sg of [1, -1]) spots.push([p[0] - f[0] * b + side[0] * v * sg, p[1] - f[1] * b + side[1] * v * sg, Math.abs(b - 0.9) + (v - c.w / 2) * 1.1 + (sg > 0 ? 0 : 0.25)]);
      const s = settle(spots, ['ped', 'mast', 'post']);
      if (!s) { none++; continue; }
      const q = add(s, 'ped');
      if (pedHeads.some((h) => h.x === q.x && h.z === q.z && Math.abs(Math.sin((h.heading - yawOf(f)) / 2)) < 0.3)) continue; // one head for two pieces of one crosswalk
      pedHeads.push({ signal: c.signal, x: q.x, z: q.z, heading: yawOf(f), crossing: c.id });
    }
  }
  console.log(`signals: ${pedHeads.length} pedestrian heads on ${poles.filter((p) => p.kind === 'ped').length} posts of their own; ${none} crossing ends without one (islands, the tracks)`);
  // cyclists: a small head right of the bike lane or track, at its stop line or a little beyond
  let nb = 0;
  for (const b of bikeways) if (b.stop) {
    const L = polyLen(b.pts), q = pointAt(b.pts, L), d = dirAt(b.pts, L - 0.5), rg = right(d), spots = [];
    for (let f = -2.5; f <= 9; f += 0.5) for (let v = 1.1; v <= 7; v += 0.3) spots.push([q[0] + d[0] * f + rg[0] * v, q[1] + d[1] * f + rg[1] * v, Math.abs(f - 1) * 0.5 + v]);
    const s = settle(spots, null);
    if (!s) { nb++; continue; }
    const p = add(s, 'bike');
    bikeHeads.push([b.stop.signal, p.x, p.z, yawOf([-d[0], -d[1]]), b.id]);
  }
  console.log(`bike signals: ${bikeHeads.length} heads, ${nb} without a place`);
}

// =================================================================================================
// 8. bus routes along Comm Ave, both ways, kerb lane
// =================================================================================================
const busRoutes = [], shuttle = [], crosstown = [];
{
  const mainSources = lanes.filter((l) => liveLane(l.id) && l.kind === 'lane' && l.main && nodes[l.from].kind === 'edge');
  const mainSinks = lanes.filter((l) => liveLane(l.id) && l.kind === 'lane' && l.main && nodes[l.to].kind === 'edge');
  const route = (src, dstSet) => {
    const distA = new Map([[src.id, 0]]), prev = new Map(), done = new Set(), hops = new Set();
    const open = [[0, src.id]];
    while (open.length) {
      open.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const [d, i] = open.shift();
      if (done.has(i)) continue; done.add(i);
      if (dstSet.has(i)) { const out = [i]; let k = i; while (prev.has(k)) { k = prev.get(k); out.push(k); } return out.reverse(); }
      for (const j of lanes[i].next) {
        if (!liveLane(j)) continue;
        const l = lanes[j];
        const cost = lenOf(l) * (l.main ? 1 : 8) * (l.kind === 'lane' && l.idx > 0 ? 1.6 : 1) + (l.turn && l.turn !== 's' ? 40 : 0);
        const nd = d + cost;
        if (nd < (distA.get(j) ?? Infinity)) { distA.set(j, nd); prev.set(j, i); open.push([nd, j]); }
      }
      // over to the lane beside it, where there is room for that (src/traffic-sim.js does it): back to the
      // kerb after a lane that turned off, away from one that will
      const a = lanes[i]; if (a.kind === 'lane' && a.main && lenOf(a) >= 60 && !hops.has(prev.get(i) + ':' + i)) {
        const r = edgeLanes.get(a.edge), own = a.dir > 0 ? r.fwd : r.bwd;
        for (const j of [own[a.idx - 1], own[a.idx + 1]]) if (j != null && liveLane(j)) { const nd = d + 30; if (nd < (distA.get(j) ?? Infinity)) { distA.set(j, nd); prev.set(j, i); hops.add(i + ':' + j); open.push([nd, j]); } }
      }
    }
    return null;
  };
  // a stop at chainage s: the point on the line there (Kenmore: its own position)
  const stopPoint = (st) => { if (st.kenmore) return toWorld(KENMORE_LNGLAT[0], KENMORE_LNGLAT[1]); const q = T.at(st.s); return [q.x, q.z]; };
  for (const eastbound of [true, false]) {
    // west edge -> east edge (eastbound), and back
    const srcs = mainSources.filter((l) => l.idx === 0).sort((a, b) => (eastbound ? a.pts[0][0] - b.pts[0][0] : b.pts[0][0] - a.pts[0][0]));
    const sinks = mainSinks.filter((l) => (eastbound ? l.pts[l.pts.length - 1][0] > 0 : l.pts[l.pts.length - 1][0] < 0));
    if (!srcs.length || !sinks.length) continue;
    const src = srcs[0];
    const farSink = sinks.sort((a, b) => (eastbound ? b.pts[b.pts.length - 1][0] - a.pts[a.pts.length - 1][0] : a.pts[a.pts.length - 1][0] - b.pts[b.pts.length - 1][0]));
    const r = route(src, new Set(farSink.slice(0, 3).map((l) => l.id)));
    if (!r) continue;
    // (whole: the longest bus of the line and a little: past a crossing the whole of it has to stand clear, or its tail blocks the crossing)
    const placeStops = (list, whole = 15) => { const stops = [];
    for (const st of list) {
      // near-side stops sit NEAR_SIDE m before the cross street in the direction of travel
      const sAdj = st.kenmore || st.far ? st.s : st.s + (eastbound ? NEAR_SIDE : -NEAR_SIDE);
      const sp = stopPoint({ ...st, s: sAdj });
      let best = null;
      for (const li of r) {
        const l = lanes[li]; if (l.kind !== 'lane') continue;
        const L = lenOf(l); if (L < 20) continue;
        const nr = nearestOnPoly(l.pts, sp);
        if (nr.d > 40) continue;
        const sMax = (l.stop ? l.stop.s : L) - 12;
        const s = clamp(nr.s, Math.min(whole, sMax), sMax);
        if (sMax < 8) continue;
        const d = nr.d + l.idx * 6; // (at the kerb, where the route has both lanes)
        if (!best || d < best.d) best = { lane: li, s, d };
      }
      if (best) stops.push({ lane: best.lane, s: best.s, far: !!st.far });
    }
    stops.sort((a, b) => r.indexOf(a.lane) - r.indexOf(b.lane) || a.s - b.s);
    return stops; };
    const stops = placeStops(eastbound ? BUS_STOPS.east : BUS_STOPS.west);
    busRoutes.push({ id: busRoutes.length, dir: eastbound ? 'east' : 'west', line: 'main', lanes: r, stops });
    // the university shuttle runs the same lanes with its own stops (second pass #64)
    const sh = placeStops(eastbound ? SHUTTLE_STOPS.east : SHUTTLE_STOPS.west, 21);
    if (sh.length) shuttle.push({ dir: eastbound ? 'east' : 'west', line: 'shuttle', lanes: r, stops: sh });
    // the cross-town routes' one Comm Ave stop (University Rd, north kerb): a place only, their
    // route turns off over the bridge
    if (!eastbound) for (const st of placeStops(CROSSTOWN_STOPS)) crosstown.push(st);
    for (const li of r) lanes[li].bus = true;
  }
}

for (const sr of shuttle) busRoutes.push({ id: busRoutes.length, ...sr });

// =================================================================================================
// 8b. kerbside parking: on residential streets the row planned in section 5; on Comm Ave where the strip between the kerb-side travel lane (and the
// painted lane, where there is one) and the kerb holds parked cars. Cut out at junction
// approaches and exits, crosswalks, bus stops, and wherever it is narrower than PARK_MIN.
// =================================================================================================
const parking = [], hydrantBoxes = []; // [lane, s, the kerb (m right of the lane), depth of the strip]
const HYDRANTS = (() => { const f = path.join(ROOT, 'public/data/street-records.json'); return fs.existsSync(f) ? decodeStreetRecords(JSON.parse(fs.readFileSync(f, 'utf8'))).hydrants : []; })();
{
  const PARK_MIN = 2.2, END_CLEAR = 6, APPROACH_CLEAR = 10, CROSS_CLEAR = 1.5, BUS_BEFORE = 18, BUS_AFTER = 10;
  const bg = new Grid(20), bsegs = [];
  for (const b of bikeways) { if (b.kind === 'path') continue; for (let i = 0; i + 1 < b.pts.length; i++) { const a = b.pts[i], c2 = b.pts[i + 1]; const id = bsegs.length; bsegs.push([a, c2]); bg.add(id, Math.min(a[0], c2[0]), Math.min(a[1], c2[1]), Math.max(a[0], c2[0]), Math.max(a[1], c2[1])); } }
  const walkX = crossings.filter((x) => x.walk && !x.rail);
  /** the strip centred at q, `half` wide each side, is clear of every other lane and every bikeway */
  const clearAt = (q, half, self) => {
    // (nor across the mouth of a driveway: the way itself, or the kerb beside q cut by one)
    if (shape.drive(q[0], q[1]) < half) return false;
    { const own = nearestOnPoly(lanes[self].pts, q); if (own.d < half + lanes[self].width / 2 - 0.05) return false; } // (the inside of a bend)
    for (const x of walkX) if (Math.abs(x.x - q[0]) < 40 && Math.abs(x.z - q[1]) < 40 && projSeg(q, x.a, x.b).d < x.w / 2 + CROSS_CLEAR + 1) return false;
    for (const id of laneSegGrid.query(q[0] - 6, q[1] - 6, q[0] + 6, q[1] + 6)) {
      const ls = laneSegs[id];
      if (ls.l.id === self || !alive[ls.l.id] || ls.l.layer) continue;
      if (projSeg(q, ls.a, ls.b).d < half + ls.l.width / 2 - 0.05) return false;
    }
    for (const id of bg.query(q[0] - 4, q[1] - 4, q[0] + 4, q[1] + 4)) if (projSeg(q, bsegs[id][0], bsegs[id][1]).d < half + 0.74) return false;
    return true;
  };
  const busAt = new Map();
  for (const r of busRoutes) for (const st of r.stops) { if (!busAt.has(st.lane)) busAt.set(st.lane, []); busAt.get(st.lane).push(st.s); }
  // no car within 3.05 m of a hydrant (city sheet A303); src/road-paint.js boxes the place
  const hydrants = new Grid(20); HYDRANTS.forEach((h, i) => hydrants.add(i, h.x, h.z, h.x, h.z));
  for (const l of lanes) {
    if (!alive[l.id] || l.kind !== 'lane' || l.idx !== 0 || l.layer) continue;
    const e = edges[l.edge], sec = e.attrs.sec, inset = sec ? { R: sec.R.park?.[0] ?? 0, L: sec.L.park?.[0] ?? 0 } : { R: 0, L: 0 }; // (a bicycle lane between the cars and the kerb)
    const pk = sec ? { R: sec.R.park ? SEC.park : 0, L: sec.L.park ? SEC.park : 0 } : e.attrs.park, oneWay = e.attrs.B === 0 || e.attrs.F === 0;
    for (const left of [false, true]) {
    const home = pk && (left ? oneWay && (l.dir > 0 ? pk.L : pk.R) : l.dir > 0 ? pk.R : pk.L);
    if (left ? !home : !l.main && !home) continue;
    const L = lenOf(l), c = cumOf(l.pts);
    const kerbFromLane = kerbOff(e) - l.off;           // lane centre -> kerb, to the right of travel
    const sEnd = (l.stop ? l.stop.s : L) - APPROACH_CLEAR;
    const blocked = [];
    for (const { c: x, s: cs } of laneCross.get(l.id) ?? []) blocked.push([cs - x.w / 2 - CROSS_CLEAR, cs + x.w / 2 + CROSS_CLEAR]);
    for (const bs of busAt.get(l.id) ?? []) blocked.push([bs - BUS_BEFORE, bs + BUS_AFTER]);
    if (!l.main) for (const q of new Set(l.pts.flatMap((v, i) => { const w = l.pts[i + 1] ?? v; return hydrants.query(Math.min(v[0], w[0]) - 12, Math.min(v[1], w[1]) - 12, Math.max(v[0], w[0]) + 12, Math.max(v[1], w[1]) + 12); }))) {
      const h = HYDRANTS[q], p = nearestOnPoly(l.pts, [h.x, h.z]), at = pointAt(l.pts, p.s, c), rt = right(dirAt(l.pts, p.s, c)), y = (h.x - at[0]) * rt[0] + (h.z - at[1]) * rt[1];
      if ((y < 0) !== left || p.s < 0.5 || p.s > L - 0.5) continue;
      const over = left ? -y - (e.attrs.w / 2 + l.off) : y - kerbFromLane; if (over < -0.6 || over > 3.2) continue;
      blocked.push([p.s - 3.05, p.s + 3.05]);
      if (home) hydrantBoxes.push([l.id, p.s, left ? -(e.attrs.w / 2 + l.off - (inset.L || inset.R)) : kerbFromLane - inset[l.dir > 0 ? 'R' : 'L'], home]);
    }
    let cur = null;
    const flush = () => {
      if (cur && cur.s1 - cur.s0 >= 6) {
        const asWritten = l.pts.map((q) => [r1(q[0]), r1(q[1])]), cw = cumOf(asWritten); // (to the decimetre, as the game reads it)
        // whole cars on the carriageway: a bend or a rounded corner takes places out of the row
        const fits = (s) => { const q = pointAt(asWritten, s, cw), d = dirAt(asWritten, s, cw), r = right(d); return [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 1], [0, -1]].every(([a, b]) => shape.street(q[0] + r[0] * (cur.offset + b * 1.03) + d[0] * a * 2.75, q[1] + r[1] * (cur.offset + b * 1.03) + d[1] * a * 2.75)); };
        let from = null, last = -1; const H = 2.7, end = cur.s1 - H; // last: where the row before ends
        for (let s = cur.s0 + H; ; s = Math.min(end, s + 0.4)) {
          const ok = fits(s);
          if (ok && from === null && s - H >= last) from = s;
          if ((!ok || s >= end) && from !== null) { const to = ok ? s : s - 0.4; if (to - from >= 0.6) { parking.push({ ...cur, s0: from - H, s1: to + H }); last = to + H; } from = null; }
          if (s >= end) break;
        }
      }
      cur = null;
    };
    for (let s0 = END_CLEAR; s0 <= sEnd; s0 += 1) {
      const q = pointAt(l.pts, s0, c);
      const row = planAtPoint(q);
      if ((!home && !row) || blocked.some(([a, b]) => s0 >= a && s0 <= b)) { flush(); continue; }
      const inner = home ? 0 : l.width / 2 + (row.kind === 'lane' ? BIKE_LANE_W : 0);
      const width = home ? home : Math.min(PARKING_W, kerbFromLane - inner);
      if (!home && width < PARK_MIN) { flush(); continue; }
      const y = home ? inset[(l.dir > 0) === left ? 'L' : 'R'] : 0;
      const offset = left ? -(e.attrs.w / 2 + l.off - width / 2 - y - 0.03) : kerbFromLane - width / 2 - y - (home ? 0.03 : 0);          // the strip hugs the kerb
      const dq = dirAt(l.pts, s0, c), rq = right(dq);
      const pc = [q[0] + rq[0] * offset, q[1] + rq[1] * offset], out = width / 2 - 0.15; // (the cars stand 0.15 m off the kerb)
      if (!clearAt(pc, width / 2, l.id)) { flush(); continue; }
      if (!shape.street(pc[0] + rq[0] * out, pc[1] + rq[1] * out) || !shape.street(pc[0] - rq[0] * out, pc[1] - rq[1] * out)) { flush(); continue; } // on the drawn carriageway
      if (cur && Math.abs(cur.offset - offset) < 0.05 && Math.abs(cur.width - width) < 0.05) cur.s1 = s0;
      else { flush(); cur = { lane: l.id, s0, s1: s0, offset, width }; }
    }
    flush();
    }
  }
  console.log(`parking: ${parking.length} kerbside strips, ${(parking.reduce((a, p) => a + p.s1 - p.s0, 0) / 1000).toFixed(2)} km`);
}

// =================================================================================================
// 9. places
// =================================================================================================
const places = [];
for (const p of PLACES) {
  const [x, z] = toWorld(...p.lnglat);
  const o = { kind: p.kind, x, z, r: p.r };
  if (p.length) { const [ax, az] = toWorld(...p.alongLngLat); o.length = p.length; o.heading = yawOf([ax - x, az - z]); }
  places.push(o);
}
for (const st of T.stops) {
  for (const side of [1, -1]) {
    const q = T.at(st.s);
    const off = q.h + T.D.platformEdge + T.D.platformWidth / 2;
    places.push({ kind: 'platform', x: q.x + (q.ox / (q.h || 1)) * side * off, z: q.z + (q.oz / (q.h || 1)) * side * off, r: (st.s1 - st.s0) / 2, heading: yawOf([q.tx, q.tz]) });
  }
}
{
  const busy = crossings.filter((c) => c.busy);
  if (busy.length) { const x = busy.reduce((s, c) => s + c.x, 0) / busy.length, z = busy.reduce((s, c) => s + c.z, 0) / busy.length; places.push({ kind: 'busy-crossing', x, z, r: 25 }); }
  else places.push({ kind: 'busy-crossing', x: busyXY[0], z: busyXY[1], r: 25 });
}
for (const r of [...busRoutes, { line: 'crosstown', stops: crosstown }]) for (const st of r.stops) {
  const l = lanes[st.lane], q = pointAt(l.pts, st.s), d = dirAt(l.pts, st.s), rg = right(d);
  const e = edges[l.edge];
  const kerb = kerbOff(e) - l.off + 1.5;
  places.push({ kind: 'bus-stop', x: q[0] + rg[0] * kerb, z: q[1] + rg[1] * kerb, r: 6, heading: yawOf(d), far: st.far, line: r.line });
}

// =================================================================================================
// output: renumber live lanes, pack
// =================================================================================================
// Two levels. Where one way passes over another, one of them has to stand higher or lie lower: the decks of
// src/streets/decks.js and the cuttings of src/streets/cutting.js. A lane that runs down in a cutting gets the layer
// DEEP, and where it goes into a tunnel it goes on for 26 m, so that nobody sees its cars come and go.
// Any place left where two ways cross on two layers of the map without a storey between them is listed here:
// per lane the stretches (s0, s1 pairs) in which the renderer has to leave vehicles out. There should be none.
const LEVELS = JSON.parse(JSON.stringify({ roads: ground.roads, paths: ground.paths, rails: ground.rails, trees: [], areas: ground.areas }));
markDecks(LEVELS);
const DECKS = createDecks(LEVELS);
{
  const TUNNEL = 26; let deep = 0;
  for (const l of lanes) {
    if (!alive[l.id] || !DECKS.cut.lane(l)) continue;
    l.layer = DEEP; deep++;
    const p = l.pts, n = p.length, on = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [b[0] + ((b[0] - a[0]) / L) * TUNNEL, b[1] + ((b[1] - a[1]) / L) * TUNNEL]; };
    const lost = !l.next.length && DECKS.cut.within(...p[n - 1], 4), found = !lanes.some((o) => alive[o.id] && o.next.includes(l.id)) && DECKS.cut.within(...p[0], 4);
    if (lost) p[n - 1] = on(p[n - 2], p[n - 1]);
    if (found) p[0] = on(p[1], p[0]);
  }
  console.log(`down in a cutting: ${deep} lanes`);
}
// (the generated sidewalks beside a cutting keep clear of its parapet)
{
  let n = 0;
  for (const q of W.nodes) if (DECKS.cut.open(q.x, q.z, 0.95)) for (let k = 1; k <= 8; k++) { const a = [[0, -1], [0, 1], [-1, 0], [1, 0]].map(([dx, dz]) => [q.x + dx * k * 0.15, q.z + dz * k * 0.15]).find(([x, z]) => !DECKS.cut.open(x, z, 0.95)); if (a) { q.x = a[0]; q.z = a[1]; n++; break; } }
  console.log(`walking nodes moved off a cutting's edge: ${n}`);
}
{
  const o = {};
  const prevOf = new Map();
  for (const l of lanes) if (alive[l.id]) for (const j of l.next) { if (!prevOf.has(j)) prevOf.set(j, []); prevOf.get(j).push(l.id); }
  let nUnder = 0, mUnder = 0;
  // a storey between the lane at p and what passes over it, whose own line is nearest at q; or a deck of any kind
  // stands above one of them (p may be beside it: its rail and the air next to it are no reason to hide a car)
  const apart = (p, l, layer, q) => l.layer === DEEP || DECKS.over(p[0], p[1]) < 50 || DECKS.over(q[0], q[1]) < 50 || Math.abs(DECKS.laneY(q[0], q[1], layer) - DECKS.laneY(p[0], p[1], l.layer)) > STOREY || atGrade(q, l.layer);
  // where a higher way comes down: within 20 m of a point at which it is joined to one of the lower layer
  const landings = [];
  for (const w of [...ground.roads, ...ground.paths]) if ((w.l ?? 0) > 0) for (const i of [0, w.pts.length - 2]) for (const o of [...ground.roads, ...ground.paths]) if ((o.l ?? 0) < w.l) { const n = o.pts.length; if (Math.hypot(o.pts[0] - w.pts[i], o.pts[1] - w.pts[i + 1]) < 1 || Math.hypot(o.pts[n - 2] - w.pts[i], o.pts[n - 1] - w.pts[i + 1]) < 1) landings.push([w.pts[i], w.pts[i + 1], o.l ?? 0]); }
  const atGrade = (q, layer) => landings.some(([x, z, l]) => l >= layer && Math.hypot(x - q[0], z - q[1]) < 20);
  const overhead = [], overGrid = new Grid(40); // { a, b, layer, r }: r metres to either side
  const above = (a, b, layer, r) => { overGrid.add(overhead.length, Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r); overhead.push({ a, b, layer, r }); };
  for (const e of W.edges) above([W.nodes[e.a].x, W.nodes[e.a].z], [W.nodes[e.b].x, W.nodes[e.b].z], e.layer, e.w / 2 + 1);
  for (const b of bikeways) for (let i = 1; i < b.pts.length; i++) above(b.pts[i - 1], b.pts[i], b.edge >= 0 ? edges[b.edge].attrs.layer : 0, 2);
  for (const l of lanes) {
    if (!alive[l.id]) continue;
    const c = cumOf(l.pts), L = c[c.length - 1], runs = [];
    // (a road that carries on to the deck, or meets it at a junction, is not under it: nothing
    // within two lanes of this one counts)
    const own = new Set([l.from, l.to]);
    for (const a of [...l.next, ...(prevOf.get(l.id) ?? [])]) { own.add(lanes[a].from); own.add(lanes[a].to); for (const b of [...lanes[a].next, ...(prevOf.get(a) ?? [])]) { own.add(lanes[b].from); own.add(lanes[b].to); } }
    for (let d = 0; d <= L; d += 2) {
      const p = pointAt(l.pts, d, c);
      let hit = false, why = 'tracks';
      for (const id of laneSegGrid.query(p[0] - 10, p[1] - 10, p[0] + 10, p[1] + 10)) {
        const ls = laneSegs[id];
        if (ls.l.layer <= l.layer || !alive[ls.l.id] || own.has(ls.l.from) || own.has(ls.l.to)) continue;
        const ax = ls.b[0] - ls.a[0], az = ls.b[1] - ls.a[1], t = clamp(((p[0] - ls.a[0]) * ax + (p[1] - ls.a[1]) * az) / (ax * ax + az * az || 1), 0, 1);
        if (apart(p, l, ls.l.layer, [ls.a[0] + ax * t, ls.a[1] + az * t])) continue;
        if (Math.hypot(p[0] - ls.a[0] - ax * t, p[1] - ls.a[1] - az * t) < ls.l.width / 2 + 5) { hit = true; why = `lane ${ls.l.id} ${ls.l.cls} L${ls.l.layer}`; break; } // (+ the kerb strip and the sidewalk)
      }
      if (!hit) for (const id of overGrid.query(p[0], p[1], p[0], p[1])) {
        const g = overhead[id];
        if (g.layer > l.layer && projSeg(p, g.a, g.b).d < g.r) { const t = projSeg(p, g.a, g.b).t; if (!apart(p, l, g.layer, [g.a[0] + (g.b[0] - g.a[0]) * t, g.a[1] + (g.b[1] - g.a[1]) * t])) { hit = true; why = `walk ${g.a.map((v) => v.toFixed(0))} L${g.layer}`; break; } }
      }
      if (!hit) {
        const s = T.project(p[0], p[1]).s;
        if (s > T.D.cutLength && s < T.length - 1) { const q = T.at(s, o); hit = (q.layer ?? 0) > l.layer && !apart(p, l, q.layer, [q.x, q.z]) && Math.hypot(p[0] - q.x, p[1] - q.z) < q.h + T.D.fenceOffset + 1; }
      }
      if (!hit) continue;
      l.why = why;
      if (runs.length && d - runs[runs.length - 1] <= 14) runs[runs.length - 1] = d; else runs.push(d, d); // (gaps between two carriageways close)
    }
    if (!runs.length) continue;
    for (let k = 0; k < runs.length; k += 2) { runs[k] = Math.max(0, runs[k] - 5); runs[k + 1] = Math.min(L, runs[k + 1] + 5); mUnder += runs[k + 1] - runs[k]; }
    l.under = runs; nUnder++;
  }
  console.log(`under a deck: ${nUnder} lanes, ${mUnder.toFixed(0)} m`);
  for (const l of lanes) if (l.under && alive[l.id]) for (let k = 0; k < l.under.length; k += 2) { const q = pointAt(l.pts, (l.under[k] + l.under[k + 1]) / 2); console.log(`  NO STOREY BETWEEN at ${q[0].toFixed(0)}, ${q[1].toFixed(0)}: lane ${l.id} (${l.cls}, layer ${l.layer}) under ${l.why}, ${(l.under[k + 1] - l.under[k]).toFixed(0)} m`); }
}
const laneMap = new Int32Array(lanes.length).fill(-1);
const liveList = lanes.filter((l) => alive[l.id]);
liveList.forEach((l, i) => { laneMap[l.id] = i; });
const usedNodes = new Set();
for (const l of liveList) { usedNodes.add(l.from); usedNodes.add(l.to); }
for (const c of crossings) for (const n of c.nodes) usedNodes.add(n);
const nodeList = nodes.filter((n) => usedNodes.has(n.id));
const nodeMap = new Map(nodeList.map((n, i) => [n.id, i]));
const r2 = (v) => Math.round(v * 100) / 100;
const flat = (pts) => { const o = []; for (const q of pts) o.push(r1(q[0]), r1(q[1])); return o; };
// crossing ids: unused road-rail crossings are dropped (walk crossings come first and keep theirs)
const xMap = new Int32Array(crossings.length).fill(-1);
{ let k = 0; crossings.forEach((c, i) => { if (!c.unused) xMap[i] = k++; }); }
const xs = (list) => list.map((i) => xMap[i]).filter((i) => i >= 0);
const KIND_L = { lane: 0, connector: 1 };
const CONTROL = { signal: 0, stop: 1, yield: 2, priority: 3, rail: 4 };
const TURN = { s: 0, l: 1, r: 2, u: 3 };
const outLanes = liveList.map((l) => {
  const o = {
    k: KIND_L[l.kind], c: l.cls, w: r1(l.width), v: r1(l.speed), p: flat(l.pts),
    n: l.next.map((i) => laneMap[i]).filter((i) => i >= 0), f: nodeMap.get(l.from), t: nodeMap.get(l.to),
  };
  if (l.layer) o.y = l.layer;
  if (l.under) o.u = l.under.map(r1);
  if (l.kind === 'lane') { o.e = l.edge; o.d = l.dir; o.i = l.idx; o.o = r1(l.off); }
  else { o.tn = TURN[l.turn]; o.sl = laneMap[l.src]; }
  if (l.bus) o.b = 1;
  if (l.bikeOk) o.bk = 1;
  if (l.main) o.m = 1;
  if (l.kind === 'lane') {
    const e = edges[l.edge], t = (l.dir > 0 ? e.attrs.turnB : e.attrs.turnA)?.[l.idx];
    // (southbound off the bridge the lanes were restriped: what they lead to, MOVE_OVERRIDES)
    const ov = l.stop && nodes[l.to].kind === 'junction' ? moveOverride(nodes[l.to], endDir(l), l.dir > 0 ? e.attrs.F : e.attrs.B) : null;
    const set = ov ? new Set(l.next.map((i) => lanes[i]).filter((k) => k.kind === 'connector' && alive[k.id]).map((k) => k.turn)) : t;
    if (set?.size && l.stop && nodes[l.to].kind !== 'xing') o.a = ['l', 'r', 's'].filter((c) => set.has(c)).join('');
    if (MARKS.CENTRE_LINE_STREETS.includes(e.attrs.name)) o.cy = 1;
    if (MARKS.SHARED_LANE_STREETS.includes(e.attrs.name)) o.sh = 1;
    if (l.box) o.bx = 1;
    if (MARKS.STALL_STREETS.includes(e.attrs.name)) o.tk = 1;
    if (e.attrs.cycL === 'contra' && l.dir > 0) o.cx = 1;
    // hatched strips and the edge of parked cars, m right of this lane's middle; each once, on the outermost lane
    const sec = e.attrs.sec;
    if (sec) {
      const own = l.dir > 0 ? sec.R : sec.L, half = e.attrs.w / 2, one = !(e.attrs.F && e.attrs.B), x = [], add = (r0, r1, k) => x.push([r2(r0), r2(r1), k]);
      const K = { buffer: 0, median: 1, kerb: 2, gore: 3 };
      if (l.idx === 0) {
        for (const [y0, y1, k] of own.strips) add(half - y1 - l.off, half - y0 - l.off, K[k]);
        if (own.room) add(half - own.used - l.off, half - own.used - l.off, 4);
        if (own.park && !own.strips.some((q) => q[0] === own.park[1])) add(half - own.park[1] - l.off, half - own.park[1] - l.off, 4);
        if (one) for (const [y0, y1, k] of (l.dir > 0 ? sec.L : sec.R).strips) add(-half + y0 - l.off, -half + y1 - l.off, K[k]);
      }
      if (sec.middle && l.idx === 0 && (one || l.dir > 0)) { const [m0, m1] = l.dir > 0 ? sec.middle : [-sec.middle[1], -sec.middle[0]]; add(m0 - l.off, m1 - l.off, K[sec.kind]); }
      if (x.length) o.hx = x;
    }
  }
  if (l.stop) o.st = [r1(l.stop.s), l.stop.signal ?? -1, CONTROL[l.stop.control] ?? 1, l.stop.phase, xs(l.stop.crossings), xs(l.stop.yieldCrossings), ...(l.stop.delay ? [l.stop.delay] : [])];
  return o;
});
const KIND_N = { junction: 0, joint: 1, end: 2, edge: 3, xing: 4, rail: 5 };
const outNodes = nodeList.map((n) => {
  const o = { x: r1(n.x), z: r1(n.z), k: KIND_N[n.kind] ?? 1 };
  if (n.signal != null) o.s = n.signal;
  return o;
});
// approaches per node
const nodeAppr = new Map();
for (const l of liveList) if (l.stop) { const k = nodeMap.get(l.to); if (!nodeAppr.has(k)) nodeAppr.set(k, []); nodeAppr.get(k).push(laneMap[l.id]); }
outNodes.forEach((o, i) => { if (nodeAppr.has(i)) o.a = nodeAppr.get(i); });
const WK = { sidewalk: 0, path: 1, crossing: 2, plaza: 3, steps: 4 };
const walkOut = {
  n: [], e: [], y: [],
};
for (const n of W.nodes) { walkOut.n.push(r1(n.x), r1(n.z)); walkOut.y.push(n.layer); }
for (const e of W.edges) { walkOut.e.push(e.a, e.b, WK[e.kind] ?? 1, e.kind === 'crossing' ? xMap[e.crossing] : -1); }
if (walkOut.y.every((v) => v === 0)) delete walkOut.y;
const outCross = crossings.filter((c) => !c.unused).map((c) => {
  const o = {
    a: [r1(c.a[0]), r1(c.a[1])], b: [r1(c.b[0]), r1(c.b[1])], w: r1(c.w),
    s: c.signal ?? -1, l: [...c.hitLanes.keys()].map((i) => laneMap[i]).filter((i) => i >= 0).sort((a, b) => a - b),
    n: c.nodes.map((n) => nodeMap.get(n)).filter((n) => n != null),
  };
  if (c.walk) { o.wa = c.wa; o.wb = c.wb; } else o.road = 1;
  if (c.rail) { o.r = [r1(c.rail.s), r1((c.w / 2) / Math.max(0.42, c.rail.sin) + 1)]; }
  if (c.walkTimes) o.wt = c.walkTimes.map((t) => t.map(r1));
  if (c.busy) o.busy = 1;
  if (c.hits?.some((h) => h.e.attrs.cls === 'service') && c.hits.every((h) => h.e.attrs.cls === 'service')) o.minor = 1;
  return o;
});
const outSignals = signals.map((s) => ({
  x: r1(s.x), z: r1(s.z), n: s.nodes.map((n) => nodeMap.get(n)).filter((n) => n != null), c: s.cycle, o: r1(s.offset),
  p: s.phases.map((p) => [p.green, p.yellow, p.allRed]), pp: s.pedPhase, ...(s.main ? { m: 1 } : {}), ...(s.busy ? { busy: 1 } : {}), ...(s.ped ? { ped: 1 } : {}),
}));
const outBikes = (() => {
  const keep = bikeways; // all; ids are their index
  return keep.map((b) => {
    const o = { k: b.kind, p: flat(b.pts), n: [...new Set(b.next)] };
    if (b.surface) o.sf = b.surface;
    if (b.contra) o.cf = 1;
    { const e = edges[b.edge], g = e && b.kind === 'lane' && !e.attrs.main ? MARKS.STREET_GREEN[e.attrs.name] : 0, open = (n) => n >= 0 && nodes[n].kind === 'junction' && nodes[n].edges.filter((i) => edges[i].attrs.cls !== 'service').length > 2; if (g) { const v = g === 2 ? 4 : (open(b.from) ? 1 : 0) + (open(b.to) ? 2 : 0); if (v) o.g = v; } }
    if (b.stop) o.st = [r1(b.stop.s), b.stop.signal, b.stop.phase, b.stop.lead];
    const ex = b.exits.map((x) => [laneMap[x.lane], r1(x.s)]).filter((x) => x[0] >= 0);
    if (ex.length) o.x = ex;
    const en = b.enter.map((x) => [laneMap[x.lane], r1(x.s)]).filter((x) => x[0] >= 0);
    if (en.length) o.e = en;
    if (b.source) o.src = 1;
    if (b.sink) o.snk = 1;
    return o;
  });
})();
const outParking = parking.filter((p) => laneMap[p.lane] >= 0).map((p) => ({ lane: laneMap[p.lane], s0: r1(p.s0), s1: r1(p.s1), offset: r2(p.offset), width: r1(p.width) }));
const outBus = busRoutes.map((r) => ({ dir: r.dir, line: r.line, l: r.lanes.map((i) => laneMap[i]), s: r.stops.map((s) => [laneMap[s.lane], r1(s.s)]) }));
const outPlaces = places.map((p) => ({ kind: p.kind, x: r1(p.x), z: r1(p.z), r: r1(p.r), ...(p.heading != null ? { h: Math.round(p.heading * 1000) / 1000 } : {}), ...(p.length ? { len: p.length } : {}), ...(p.far ? { far: 1 } : {}), ...(p.line ? { line: p.line } : {}) }));
const outHeads = heads.filter((h) => laneMap[h.lane] >= 0).map((h) => [h.signal, r1(h.x), r1(h.z), Math.round(h.heading * 1000) / 1000, laneMap[h.lane], r1(h.poleX), r1(h.poleZ), ...(h.flags ? [h.flags] : [])]);
const outPedHeads = pedHeads.map((h) => [h.signal, r1(h.x), r1(h.z), Math.round(h.heading * 1000) / 1000, xMap[h.crossing]]);

const json = {
  version: 1,
  attribution: ground.attribution ?? '© OpenStreetMap contributors, ODbL 1.0',
  bounds: B,
  lanes: outLanes, nodes: outNodes, walk: walkOut, crossings: outCross, bikeways: outBikes,
  crosswalks: crosswalks.map((x) => ({ a: x.a.map(r2), b: x.b.map(r2), w: r1(x.w), s: x.signal, st: x.style, e: [...x.sides.flat(), ...x.bars].map(r2), ...(x.layer ? { y: x.layer } : {}), ...(x.busy ? { busy: 1 } : {}), x: x.crossings.map((c) => xMap[c.id]) })),
  ramps: ramps.map((r) => [r2(r.x), r2(r.z), r2(r.nx), r2(r.nz), r2(r.ux), r2(r.uz), r1(r.w), r.crosswalk, r2(r.pad)]),
  signals: outSignals, heads: outHeads, pedHeads: outPedHeads, bikeHeads: bikeHeads.map((h) => [h[0], r1(h[1]), r1(h[2]), Math.round(h[3] * 1000) / 1000, h[4]]), busRoutes: outBus, parking: outParking, places: outPlaces,
};
// each hydrant's place once, where cars really park before and behind it
const boxes = hydrantBoxes.filter(([l]) => laneMap[l] >= 0).map(([l, s, k, d]) => [laneMap[l], r2(s), r2(k), d]);
json.paint = roadPaint(buildRoadnet(json), shape, (x, z) => { const p = T.project(x, z); return p.s > T.D.cutLength && p.d < 30 ? p.s : -1; }, { hydrants: boxes, reservation: MARKS.RESERVATION_HATCH, sideOf: (x, z) => { const p = T.project(x, z), q = T.at(p.s); return (x - q.x) * q.ox + (z - q.z) * q.oz > 0 ? 'N' : 'S'; }, corners: MARKS.CORNER_HATCH.map(([a, b]) => toWorld(a, b)) });
console.log(`paint: ${json.paint.lines.length} lines, ${json.paint.stops.length} stop lines`);
{
  const o = {};
  const chainage = (x, z) => { const p = T.project(x, z), q = T.at(p.s, o); return { s: p.s, d: p.d, side: (x - q.x) * q.ox + (z - q.z) * q.oz > 0 ? 'N' : 'S', tx: q.tx, tz: q.tz }; };
  const place = (side, s, d) => { const q = T.at(s, o), sg = side === 'N' ? 1 : -1, h = Math.hypot(q.ox, q.oz) || 1; return { x: q.x + (q.ox / h) * sg * d, z: q.z + (q.oz / h) * sg * d, ux: (-q.ox / h) * sg, uz: (-q.oz / h) * sg }; }; // facing the tracks
  json.marks = roadMarks(buildRoadnet(json), shape, { chainage, place, world: toWorld }, MARKS);
  const by = {}; for (const g of json.marks.glyphs) by[g[0]] = (by[g[0]] ?? 0) + 1;
  console.log(`marks: ${json.marks.glyphs.length} glyphs ${JSON.stringify(by)}, ${json.marks.fields.length} fields, ${json.marks.bays.length} accessible bays, ${json.marks.boxes} turn boxes; crosswalk styles ${JSON.stringify(crosswalks.reduce((m, x) => ((m[x.style] = (m[x.style] ?? 0) + 1), m), {}))}`);
}
const text = JSON.stringify(json);
fs.writeFileSync(OUT, text);
const total = (arr) => arr.reduce((s, l) => s + l, 0);
console.log(`roadnet.json: ${(text.length / 1024).toFixed(0)} kB in ${Date.now() - t0} ms`);
console.log(`  lanes ${outLanes.length} (${outLanes.filter((l) => l.k === 0).length} road, ${outLanes.filter((l) => l.k === 1).length} connectors), ${(total(liveList.filter((l) => l.kind === 'lane').map(lenOf)) / 1000).toFixed(1)} km`);
console.log(`  nodes ${outNodes.length}, signals ${outSignals.length}, heads ${outHeads.length}, ped heads ${outPedHeads.length}`);
console.log(`  walk ${W.nodes.length} nodes ${W.edges.length} edges, crossings ${outCross.length} (${outCross.filter((c) => c.r).length} rail), bikeways ${outBikes.length}, bus routes ${outBus.map((r) => `${r.dir}: ${r.l.length} lanes ${r.s.length} stops`).join(', ')}`);
console.log(`  unnamed ground roads used: ${groundUnnamed}`);

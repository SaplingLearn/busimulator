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
//   2. edges split where they cross the B branch reservation at grade (node kind 'rail')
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

import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toWorld } from '../src/frame.js';
import { buildTransitLayout, STOPS, KENMORE_LNGLAT } from '../src/transit-data.js';
import { buildCollision } from '../src/collision.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public/data/roadnet.json');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

// ---- tunables --------------------------------------------------------------------------------
const MAIN_NAME = 'Commonwealth Avenue';   // the divided avenue with the rail reservation
const SNAP_ROAD = 3.0;          // unnamed road ends snap onto the network within this
const MERGE_EDGE = 4.0;         // edges shorter than this between two junctions collapse
const SIDEWALK_OUT = 1.2;       // generated sidewalk centre beyond the kerb (ground ribbon is 2.4)
const TRACK_OUT = 0.9;          // Comm Ave raised cycle track centre beyond the kerb
const WALK_SNAP = 2.5;          // loose path ends snap onto the walk graph within this
const WALK_MERGE = 0.4;         // walk vertices closer than this merge
const SIGNAL_GROUP_REACH = 50;  // signalized junctions this close along a road form one group
const XING_ZONE = 12;           // a crossing this far beyond a junction's box belongs to it
const GREEN_WAVE_SPEED = 11;    // m/s, progression along Comm Ave (eastbound)
const MAIN_CYCLE = 100;         // s, every Comm Ave signal (same cycle for the green wave)
const WIDE_CROSSING_W = 5;      // m, the busy crossing's crosswalks
// The busy pedestrian crossing (Comm Ave at the cross street by Marsh Chapel): always signalized,
// with an exclusive pedestrian phase and wide crosswalks.
const BUSY_CROSSING_LNGLAT = [-71.1056, 42.3500];
// Comm Ave raised cycle track: on everywhere by default. Add [s0, s1] chainage ranges (metres
// along the B branch, west of the portal; see src/transit-data.js) where there is none, e.g.
// [[300, 420]]. Edges whose middle falls in a range get no track.
const TRACK_OFF = [];
// places for behaviour code (role only, no names)
const PLACES = [
  { kind: 'plaza', lnglat: [-71.10644, 42.3502], r: 28 },
  { kind: 'plaza', lnglat: [-71.1090, 42.3506], r: 20 },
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
function bezier(p0, d0, p3, d3) {
  const L = dist(p0, p3);
  let k0 = L / 3, k3 = L / 3;
  // where the two tangent rays meet: a circular-ish turn
  const den = d0[0] * d3[1] - d0[1] * d3[0];
  if (Math.abs(den) > 0.2) {
    const t = ((p3[0] - p0[0]) * d3[1] - (p3[1] - p0[1]) * d3[0]) / den;
    const u = ((p3[0] - p0[0]) * d0[1] - (p3[1] - p0[1]) * d0[0]) / den;
    if (t > 0 && u > 0) { k0 = t * 0.55; k3 = u * 0.55; }
  }
  const p1 = [p0[0] + d0[0] * k0, p0[1] + d0[1] * k0], p2 = [p3[0] - d3[0] * k3, p3[1] - d3[1] * k3];
  const n = clamp(Math.ceil(L / 2), 3, 14);
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = 1 - t;
    out.push([s * s * s * p0[0] + 3 * s * s * t * p1[0] + 3 * s * t * t * p2[0] + t * t * t * p3[0],
      s * s * s * p0[1] + 3 * s * s * t * p1[1] + 3 * s * t * t * p2[1] + t * t * t * p3[1]]);
  }
  return out;
}
function uturn(p0, d0, p3) {
  const w = dist(p0, p3), r = Math.max(w, 5);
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
  const t = el.tags ?? {};
  if (ROAD_CLASSES.has(t.highway) && isTunnel(t) && (RANK[t.highway] ?? 0) >= 4) { portals.add(`n${el.nodes[0]}`); portals.add(`n${el.nodes[el.nodes.length - 1]}`); }
  if (!ROAD_CLASSES.has(t.highway) || isTunnel(t) || t.area === 'yes') continue;
  const P = el.geometry.map((g) => toWorld(g.lon, g.lat));
  for (let i = 0; i + 1 < P.length; i++) {
    const id = snapSegs.length; snapSegs.push([P[i], P[i + 1]]);
    snapSegGrid.add(id, P[i][0] - 1, P[i][1] - 1, P[i][0] + 1, P[i][1] + 1); snapSegGrid.add(id, P[i + 1][0], P[i + 1][1], P[i + 1][0], P[i + 1][1]);
  }
  for (const pc of clipKeyed(P, el.nodes.map((n) => `n${n}`))) {
    if ((t.highway === 'service' || t.covered === 'yes') && throughBuilding(pc.pts)) continue; // through a building
    ways.push({ ...pc, tags: t, cls: t.highway, name: t.name ?? null, layer: layerOf(t), w: roadWidth(t), osm: true });
  }
}
// unnamed ground roads: those not lying on a snapshot way
let groundUnnamed = 0;
ground.roads.forEach((r, ri) => {
  const p = []; for (let i = 0; i < r.pts.length; i += 2) p.push([r.pts[i], r.pts[i + 1]]);
  let named = true;
  for (const q of p) {
    let best = Infinity;
    for (const id of snapSegGrid.query(q[0] - 2, q[1] - 2, q[0] + 2, q[1] + 2)) best = Math.min(best, projSeg(q, snapSegs[id][0], snapSegs[id][1]).d);
    if (best > 0.6) { named = false; break; }
  }
  if (named) return;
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
  const t = w.tags, cls = w.cls;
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
  const cyc = (side) => {
    const v = t[`cycleway:${side}`] ?? t['cycleway:both'] ?? t.cycleway;
    return v === 'lane' ? 'lane' : v === 'track' || v === 'separate' ? 'sep' : null;
  };
  const a = {
    cls, rank: RANK[cls] ?? 1, name: w.name, main: w.name === MAIN_NAME && cls !== 'service', layer: w.layer, w: w.w,
    F, B: Bk, speed, swL: sw('left'), swR: sw('right'), cycL: cyc('left'), cycR: cyc('right'), osm: w.osm,
    service: t.service ?? null, bus: t.highway === 'busway',
  };
  if (rev) reverseAttrs(a);
  a.rev = rev;
  return a;
}
function reverseAttrs(a) {
  [a.F, a.B] = [a.B, a.F]; [a.swL, a.swR] = [a.swR, a.swL]; [a.cycL, a.cycR] = [a.cycR, a.cycL];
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
  // drop dead edges, renumber
  const keep = edges.filter((e) => !e.dead);
  edges.length = 0; edges.push(...keep);
  rebuildIncidence();
}
const flipEdge = (e) => { e.pts = e.pts.slice().reverse(); [e.a, e.b] = [e.b, e.a]; e.attrs = { ...e.attrs }; reverseAttrs(e.attrs); };
rebuildIncidence();

// collapse very short edges between junctions
{
  const parent = nodes.map((n) => n.id);
  const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  for (const e of edges) {
    if (polyLen(e.pts) >= MERGE_EDGE || nodes[e.a].edge || nodes[e.b].edge) continue;
    if (nodes[e.a].edges.length < 3 && nodes[e.b].edges.length < 3) continue;
    const ra = find(e.a), rb = find(e.b);
    if (ra !== rb) { parent[rb] = ra; e.dead = true; }
  }
  const groups = new Map();
  nodes.forEach((n) => { const r = find(n.id); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(n); });
  for (const [r, list] of groups) {
    if (list.length < 2) continue;
    const x = list.reduce((s, n) => s + n.x, 0) / list.length, z = list.reduce((s, n) => s + n.z, 0) / list.length;
    nodes[r].x = x; nodes[r].z = z;
  }
  for (const e of edges) {
    if (e.dead) continue;
    e.a = find(e.a); e.b = find(e.b);
    e.pts = e.pts.slice(); e.pts[0] = [nodes[e.a].x, nodes[e.a].z]; e.pts[e.pts.length - 1] = [nodes[e.b].x, nodes[e.b].z];
    if (e.a === e.b && polyLen(e.pts) < 30) e.dead = true;
  }
  compact();
}

const sig = (a) => [a.cls, a.name, a.layer, a.w, a.F, a.B, Math.round(a.speed), a.swL, a.swR, a.cycL, a.cycR, a.main, a.service].join('|');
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

// =================================================================================================
// 2. rail crossings: split edges where they cross the B branch at grade
// =================================================================================================
const railCrossings = []; // { edge, pos, s, half, x, z }
function railHits(pts, layer) {
  const out = [];
  if (layer !== 0) return out;
  const X = T.centre.X, Z = T.centre.Z, N = T.centre.N;
  let acc = 0;
  for (let k = 0; k + 1 < pts.length; k++) {
    const a = pts[k], b = pts[k + 1], L = dist(a, b);
    if (Math.max(a[0], b[0]) < -1e9) continue;
    for (let i = 0; i + 1 < N; i++) {
      if (Math.max(X[i], X[i + 1]) < Math.min(a[0], b[0]) - 1 || Math.min(X[i], X[i + 1]) > Math.max(a[0], b[0]) + 1) continue;
      if (Math.max(Z[i], Z[i + 1]) < Math.min(a[1], b[1]) - 1 || Math.min(Z[i], Z[i + 1]) > Math.max(a[1], b[1]) + 1) continue;
      const h = segX(a, b, [X[i], Z[i]], [X[i + 1], Z[i + 1]]);
      if (!h) continue;
      const s = (i + h[1]) * T.step;
      if (s < T.D.cutLength) continue;
      const q = T.at(s);
      const sx = (b[0] - a[0]) / L, sz = (b[1] - a[1]) / L;
      const sin = Math.abs(sx * q.tz - sz * q.tx);
      if (sin < 0.42) continue;
      out.push({ pos: acc + h[0] * L, s, sin, half: (q.h + T.D.fenceOffset) / sin, x: a[0] + (b[0] - a[0]) * h[0], z: a[1] + (b[1] - a[1]) * h[0] });
    }
    acc += L;
  }
  return out;
}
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
{
  const n0 = edges.length;
  for (let i = 0; i < n0; i++) {
    const e = edges[i];
    if (RANK[e.attrs.cls] >= 9) continue;
    const hits = railHits(e.pts, e.attrs.layer);
    if (!hits.length) continue;
    hits.sort((a, b) => a.pos - b.pos);
    const ids = splitEdge(e, hits.map((h) => h.pos), 'rail');
    ids.forEach((nid, k) => { nodes[nid].rail = hits[k]; });
  }
  compact();
}

// node kinds
function classifyNodes() {
  for (const n of nodes) {
    if (n.kind === 'rail' || n.kind === 'xing') continue;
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
    if (n.kind === 'joint') { for (const ei of n.edges) { const e = edges[ei]; const v = Math.min(3, polyLen(e.pts) * 0.25); if (e.a === n.id) e.sa = v; if (e.b === n.id) e.sb = v; } continue; }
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
      const v = clamp(t + 1.5, 2, 30);
      if (me.e.a === n.id) me.e.sa = Math.max(me.e.sa, v);
      if (me.e.b === n.id) me.e.sb = Math.max(me.e.sb, v);
    }
  }
}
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
for (const p of ground.paths) {
  if (!PATH_KIND[p.k]) continue;
  const pts = []; for (let i = 0; i < p.pts.length; i += 2) pts.push([p.pts[i], p.pts[i + 1]]);
  if (p.k === 'c' && alongMain(pts)) continue;
  walkPolys.push({ pts, kind: PATH_KIND[p.k], layer: p.l ?? 0, w: p.k === 'x' ? 3 : p.w, mappedX: p.k === 'x' });
  for (let i = 0; i + 1 < pts.length; i++) {
    const id = mappedFootSegs.length; mappedFootSegs.push({ a: pts[i], b: pts[i + 1], x: p.k === 'x' });
    mappedFoot.add(id, Math.min(pts[i][0], pts[i + 1][0]), Math.min(pts[i][1], pts[i + 1][1]), Math.max(pts[i][0], pts[i + 1][0]), Math.max(pts[i][1], pts[i + 1][1]));
  }
}
const hasSidewalk = (e, side) => (side === 'L' ? e.attrs.swL : e.attrs.swR) === 'y';
const swOff = (e) => e.attrs.w / 2 + SIDEWALK_OUT;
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
      const oMe = swOff(me.e);
      let tMe = 0, tNb = 0, linkTo = null;
      if (nb && nb !== me && hasSidewalk(nb.e, sNb)) {
        const oNb = swOff(nb.e);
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
    return offsetPoly(sub, side === 'R' ? swOff(e) : -swOff(e));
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
      walkPolys.push({ pts: [p, q], kind: 'path', layer: e.attrs.layer, w: 3, genX: true });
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
      segs.push({ a: wp.pts[i], b: wp.pts[i + 1], kind: wp.kind, layer: wp.layer, w: wp.w, poly: pi, splits: [], first: i === 0, last: i + 2 === wp.pts.length });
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
        if (!seen.has(key)) { seen.add(key); W.edges.push({ a: prev, b: v, kind: s.kind, layer: s.layer, w: s.w }); }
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
{
  const out = [];
  const N0 = W.edges.length;
  for (let k = 0; k < N0; k++) {
    const we = W.edges[k];
    const A = W.nodes[we.a], Bn = W.nodes[we.b];
    const a = [A.x, A.z], b = [Bn.x, Bn.z], L = dist(a, b);
    if (L < 0.3) { out.push(we); continue; }
    const ivs = [];
    for (const id of roadSegGrid.query(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]))) {
      const rs = roadSegs[id];
      if (rs.e.attrs.layer !== we.layer) continue;
      const h = segX(a, b, rs.a, rs.b);
      if (!h) continue;
      const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, vx = (rs.b[0] - rs.a[0]) / rs.L, vz = (rs.b[1] - rs.a[1]) / rs.L;
      const sin = Math.abs(ux * vz - uz * vx);
      if (sin < 0.42) continue;
      const half = (rs.e.attrs.w / 2 + 0.2) / sin / L;
      ivs.push({ t0: h[0] - half, t1: h[0] + half, hits: [{ e: rs.e, pos: rs.s0 + h[1] * rs.L, x: a[0] + (b[0] - a[0]) * h[0], z: a[1] + (b[1] - a[1]) * h[0] }], rail: null });
    }
    for (const rh of railHits([a, b], we.layer)) {
      const half = rh.half / L;
      ivs.push({ t0: rh.pos / L - half, t1: rh.pos / L + half, hits: [], rail: rh });
    }
    if (!ivs.length) { out.push(we); continue; }
    ivs.sort((p, q) => p.t0 - q.t0);
    const merged = [];
    for (const iv of ivs) {
      const m = merged[merged.length - 1];
      if (m && iv.t0 <= m.t1) { m.t1 = Math.max(m.t1, iv.t1); m.hits.push(...iv.hits); m.rail = m.rail ?? iv.rail; } else merged.push({ ...iv, hits: [...iv.hits] });
    }
    // split
    let prevT = 0, prevN = we.a;
    const nodeAt = (t) => {
      if (t <= 0.3 / L) return we.a;
      if (t >= 1 - 0.3 / L) return we.b;
      const id = W.nodes.length; W.nodes.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, layer: we.layer }); return id;
    };
    for (const m of merged) {
      const t0 = clamp(m.t0, 0, 1), t1 = clamp(m.t1, 0, 1);
      const n0 = t0 <= prevT + 1e-9 ? prevN : nodeAt(t0);
      if (n0 !== prevN) out.push({ ...we, a: prevN, b: n0 });
      const n1 = nodeAt(t1);
      if (n1 === n0) { prevN = n1; prevT = t1; continue; }
      const cid = crossings.length;
      crossings.push({ id: cid, wa: n0, wb: n1, hits: m.hits, rail: m.rail, w: we.w >= 2.5 ? we.w : 3, walk: true, layer: we.layer, mapped: we.kind === 'path' });
      out.push({ ...we, a: n0, b: n1, kind: 'crossing', crossing: cid });
      prevN = n1; prevT = t1;
    }
    if (prevN !== we.b) out.push({ ...we, a: prevN, b: we.b });
  }
  W.edges = out.filter((e) => e.a !== e.b);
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
      if (na.kind === 'junction' && h.pos < e.sa + XING_ZONE && h.pos + halfW < L * 0.6) { e.sa = Math.max(e.sa, h.pos + halfW); h.node = e.a; continue; }
      if (nb.kind === 'junction' && L - h.pos < e.sb + XING_ZONE && L - h.pos + halfW < L * 0.6) { e.sb = Math.max(e.sb, L - h.pos + halfW); h.node = e.b; continue; }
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
// road-rail crossings (vehicles crossing the reservation) as crossing records too
for (const n of nodes) {
  if (n.kind !== 'rail') continue;
  const r = n.rail;
  const q = T.at(r.s);
  const id = crossings.length;
  // the span across the reservation, along the road
  const e = edges[n.edges[0]]; const d = outDir(e, n.id);
  crossings.push({ id, walk: false, rail: r, x: n.x, z: n.z, ax: n.x - d[0] * r.half, az: n.z - d[1] * r.half, bx: n.x + d[0] * r.half, bz: n.z + d[1] * r.half, w: e.attrs.w, nodes: [n.id], hits: [], layer: 0 });
  n.railCrossing = id;
  void q;
}

// clamp setbacks so every lane keeps some length
for (const e of edges) {
  const L = polyLen(e.pts);
  if (e.sa + e.sb > L - 1) { const k = Math.max(0, L - 1) / (e.sa + e.sb); e.sa *= k; e.sb *= k; }
}

// =================================================================================================
// 5. lanes
// =================================================================================================
const lanes = []; // { id, kind, pts, from, to, speed, width, cls, layer, edge, dir, idx, off, next:[], ... }
function laneOffsets(e) {
  const a = e.attrs, w = a.w, F = a.F, Bk = a.B;
  const bikeR = a.cycR === 'lane' ? 1.6 : 0, bikeL = a.cycL === 'lane' ? 1.6 : 0;
  const fwd = [], bwd = [];
  let lw;
  if (F > 0 && Bk > 0) {
    const lwF = clamp((w / 2 - bikeR) / F, 2.3, 3.3), lwB = clamp((w / 2 - bikeL) / Bk, 2.3, 3.3);
    for (let i = 0; i < F; i++) fwd.push((F - 1 - i + 0.5) * lwF);
    for (let i = 0; i < Bk; i++) bwd.push((Bk - 1 - i + 0.5) * lwB);
    lw = Math.min(lwF, lwB);
  } else {
    const n = F || Bk, bike = F ? bikeR : bikeL;
    lw = clamp((w - bike) / n, 2.3, 3.4);
    const c = -bike / 2;
    const arr = F ? fwd : bwd;
    for (let i = 0; i < n; i++) arr.push(c + ((n - 1) / 2) * lw - i * lw);
  }
  return { fwd, bwd, lw };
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
    let usable = moves.filter((m) => m.turn !== 'u');
    if (!usable.length) usable = moves; // a dead end or nothing else: turn around
    const nIn = lIn.length;
    const done = new Set();
    if (n.kind === 'joint' || n.kind === 'xing' || n.kind === 'rail') {
      // the same road continues: lane i -> lane i from the right, merge or split the extras
      for (const m of usable) {
        const nOut = m.ex.lanes.length;
        for (let i = 0; i < Math.max(nIn, nOut); i++) addConnector(ap.lanes[Math.min(i, nIn - 1)], m.ex.lanes[Math.min(i, nOut - 1)], n.id, m.turn === 'u' ? 'u' : 's');
      }
      continue;
    }
    for (const m of usable) {
      const nOut = m.ex.lanes.length;
      if (m.turn === 's') {
        for (let i = 0; i < Math.max(nIn, nOut); i++) {
          const ii = Math.min(i, nIn - 1), oo = Math.min(i, nOut - 1);
          if (i >= nIn && nIn > 1) continue; // extra exit lanes are fed by the rightmost through lanes only
          addConnector(ap.lanes[ii], m.ex.lanes[oo], n.id, 's'); done.add(ii);
        }
      } else if (m.turn === 'r') { addConnector(ap.lanes[0], m.ex.lanes[0], n.id, 'r'); done.add(0); }
      else { addConnector(ap.lanes[nIn - 1], m.ex.lanes[nOut - 1], n.id, m.turn); done.add(nIn - 1); }
    }
    // a lane with no movement: give it the movement of its nearest neighbour lane
    for (let i = 0; i < nIn; i++) {
      if (done.has(i) || !usable.length) continue;
      const m = usable.reduce((best, mv) => (Math.abs(mv.a) < Math.abs(best.a) ? mv : best));
      addConnector(ap.lanes[i], m.ex.lanes[Math.min(i, m.ex.lanes.length - 1)], n.id, m.turn);
    }
  }
}

// ---- prune lanes: no way on (not a map-edge sink), or unreachable from any source ---------------
function pruneLanes() {
  let alive = new Uint8Array(lanes.length).fill(1);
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
// which lanes each crossing physically crosses, and where
for (const c of crossings) {
  let a, b;
  if (c.walk) { const A = W.nodes[c.wa], Bn = W.nodes[c.wb]; a = [A.x, A.z]; b = [Bn.x, Bn.z]; } else { a = [c.ax, c.az]; b = [c.bx, c.bz]; }
  c.a = a; c.b = b;
  c.hitLanes = new Map(); // lane id -> s along the lane
  if (c.walk) {
    for (const id of laneSegGrid.query(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]))) {
      const ls = laneSegs[id];
      if (ls.l.layer !== c.layer) continue;
      const h = segX(a, b, ls.a, ls.b);
      if (h && !c.hitLanes.has(ls.l.id)) c.hitLanes.set(ls.l.id, ls.s0 + h[1] * ls.L);
    }
  } else {
    const n = nodes[c.nodes[0]];
    for (const l of lanes) if (alive[l.id] && l.kind === 'lane' && (l.to === n.id || l.from === n.id)) c.hitLanes.set(l.id, l.to === n.id ? lenOf(l) : 0);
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
/** a rail crossing node within d metres along the roads */
function railWithin(n0, dmax) {
  const dd = new Map([[n0, 0]]), st = [n0];
  while (st.length) {
    const ni = st.shift();
    for (const ei of nodes[ni].edges) {
      const e = edges[ei], o = e.a === ni ? e.b : e.a, d = dd.get(ni) + polyLen(e.pts);
      if (d > dmax || dd.has(o)) continue;
      if (nodes[o].kind === 'rail') return true;
      dd.set(o, d); st.push(o);
    }
  }
  return false;
}
for (const n of nodes) {
  n.signal = null;
  if (n.kind !== 'junction') continue;
  const es = n.edges.map((i) => edges[i]).filter((e) => e.attrs.cls !== 'service');
  const byRoad = new Map();
  for (const e of es) byRoad.set(roadId(e), Math.max(byRoad.get(roadId(e)) ?? 0, e.attrs.rank));
  const ranks = [...byRoad.values()].sort((a, b) => b - a);
  const main = es.some((e) => e.attrs.main), other = es.some((e) => !e.attrs.main && e.attrs.rank >= 2 && e.attrs.rank < 9);
  n.signalized = false;
  if (ranks[0] >= 9 || isMergeNode(n)) continue;
  if (main && es.some((e) => !e.attrs.main && e.attrs.rank >= 5 && e.attrs.rank < 9)) n.signalized = true;
  if (main && other && (railWithin(n.id, 50) || crossesMedian(n.id))) n.signalized = true;
  if (n.busy) n.signalized = true;
  else if (ranks.length >= 2 && ranks[0] >= 6 && ranks[1] >= 4) n.signalized = true;
  else if (ranks.length >= 2 && ranks[0] >= 5 && ranks[1] >= 5) n.signalized = true;
}
// signal groups
const groups = [];
{
  const gid = new Map();
  const reachFrom = (n0) => {
    // other signalized junctions, xing and rail nodes within reach along roads, passing only through xing/rail/joint nodes
    const out = [n0], dist0 = new Map([[n0, 0]]), st = [n0];
    while (st.length) {
      const ni = st.shift();
      for (const ei of nodes[ni].edges) {
        const e = edges[ei], o = e.a === ni ? e.b : e.a, d = dist0.get(ni) + polyLen(e.pts);
        if (d > SIGNAL_GROUP_REACH || dist0.has(o)) continue;
        const k = nodes[o].kind;
        if (k === 'junction' && !nodes[o].signalized) continue;
        if (k === 'edge' || k === 'end') continue;
        dist0.set(o, d); out.push(o);
        if (k !== 'junction') st.push(o);
        else st.push(o);
      }
    }
    return out;
  };
  for (const n of nodes) {
    if (!n.signalized || gid.has(n.id)) continue;
    const g = { id: groups.length, nodes: new Set() };
    const st = [n.id];
    while (st.length) {
      const ni = st.pop(); if (gid.has(ni)) continue;
      gid.set(ni, g.id); g.nodes.add(ni);
      for (const o of reachFrom(ni)) {
        if (gid.has(o)) continue;
        if (nodes[o].kind === 'junction') st.push(o);
        else if (nodes[o].kind === 'rail' || (nodes[o].kind === 'xing' && edges[nodes[o].edges[0]].attrs.rank >= 5)) { gid.set(o, g.id); g.nodes.add(o); }
      }
    }
    groups.push(g);
  }
  // mid-block crossings across Comm Ave not in a group: pedestrian signals (+ the rail between)
  for (const n of nodes) {
    if (n.kind !== 'xing' || gid.has(n.id)) continue;
    if (!n.edges.some((ei) => edges[ei].attrs.main)) continue;
    const g = { id: groups.length, nodes: new Set(), ped: true };
    const st = [n.id];
    while (st.length) {
      const ni = st.pop(); if (gid.has(ni)) continue;
      gid.set(ni, g.id); g.nodes.add(ni);
      // the matching crossing on the other carriageway and the reservation between: walk graph
      for (const c of crossings) {
        if (!c.walk || !c.nodes.includes(ni)) continue;
        for (const c2 of crossings) {
          if (c2 === c || Math.hypot(c2.x - c.x, c2.z - c.z) > 45) continue;
          for (const o of c2.nodes) if (!gid.has(o) && (nodes[o].kind === 'xing') && nodes[o].edges.some((ei) => edges[ei].attrs.main)) st.push(o);
        }
      }
    }
    groups.push(g);
  }
  for (const g of groups) for (const ni of g.nodes) nodes[ni].signal = g.id;
}

// approaches: live lanes ending at a junction / xing / rail node
const liveLane = (i) => alive[i];
const approachesOf = new Map(); // node -> [lane ids]
for (const l of lanes) {
  if (!liveLane(l.id) || l.kind !== 'lane') continue;
  const k = nodes[l.to].kind;
  if (k === 'junction' || k === 'xing' || k === 'rail') { if (!approachesOf.has(l.to)) approachesOf.set(l.to, []); approachesOf.get(l.to).push(l.id); }
}
// stop line position and crossings beyond it
for (const [ni, list] of approachesOf) {
  const n = nodes[ni];
  for (const li of list) {
    const l = lanes[li], L = lenOf(l);
    let s;
    if (n.kind === 'junction') s = L - 0.8;
    else if (n.kind === 'rail') s = L - (n.rail.half + 1.5);
    else { // xing: before the widest crossing at this node
      let w = 3; for (const { c } of laneCross.get(li) ?? []) if (c.nodes.includes(ni)) w = Math.max(w, c.w);
      s = L - (w / 2 + 1.5);
    }
    s = clamp(s, Math.min(0.5, L / 2), L);
    const strict = new Set(), yieldTo = new Set();
    for (const { c, s: cs } of laneCross.get(li) ?? []) if (cs >= s - 0.5) strict.add(c.id);
    for (const ci of l.next) {
      const k = lanes[ci];
      if (!liveLane(ci)) continue;
      if (k.kind === 'connector') {
        const KL = lenOf(k);
        for (const { c, s: cs } of laneCross.get(ci) ?? []) ((k.turn === 's' || cs < KL * 0.5) ? strict : yieldTo).add(c.id);
        for (const { c, s: cs } of laneCross.get(k.next[0]) ?? []) if (cs < 10) (k.turn === 's' ? strict : yieldTo).add(c.id);
      } else for (const { c, s: cs } of laneCross.get(ci) ?? []) if (cs < 4) strict.add(c.id);
    }
    if (n.kind === 'rail') strict.add(n.railCrossing);
    for (const x of strict) yieldTo.delete(x);
    l.stop = { s, signal: n.signal, crossings: [...strict].sort((a, b) => a - b), yieldCrossings: [...yieldTo].sort((a, b) => a - b), control: null, phase: -1, node: ni };
  }
}
// non-signal control
for (const [ni, list] of approachesOf) {
  const n = nodes[ni];
  if (n.signal != null) { for (const li of list) lanes[li].stop.control = nodes[ni].kind === 'rail' ? 'rail' : 'signal'; continue; }
  if (n.kind === 'rail') { for (const li of list) lanes[li].stop.control = 'rail'; continue; }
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
  const allWay = es.length >= 4 && es.every((e) => e.attrs.rank === es[0].attrs.rank) && es[0].attrs.rank <= 3;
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
/** two connector polylines cross (not at shared ends)? */
function polysCross(p, q) {
  for (let i = 0; i + 1 < p.length; i++) for (let j = 0; j + 1 < q.length; j++) {
    const h = segX(p[i], p[i + 1], q[j], q[j + 1]);
    if (!h) continue;
    const tp = (i + h[0]) / (p.length - 1), tq = (j + h[1]) / (q.length - 1);
    if (tp > 0.04 && tp < 0.96 && tq > 0.04 && tq < 0.96) return true;
  }
  return false;
}
/** Do two approach lanes at one junction conflict (some pair of their movements must not run together)? */
function approachesConflict(l1, l2) {
  if (l1.edge === l2.edge) return false;
  const d1 = endDir(l1), d2 = endDir(l2);
  const opposing = d1[0] * d2[0] + d1[1] * d2[1] < -0.77; // head-on: permissive lefts yield
  for (const c1 of l1.next) for (const c2 of l2.next) {
    const k1 = lanes[c1], k2 = lanes[c2];
    if (!liveLane(c1) || !liveLane(c2) || k1.kind !== 'connector' || k2.kind !== 'connector') continue;
    if (k1.dst === k2.dst) { if (!opposing) return true; continue; } // merging into one lane
    if (!polysCross(k1.pts, k2.pts)) continue;
    if (opposing && (k1.turn !== 's' || k2.turn !== 's')) continue;
    return true;
  }
  return false;
}
const signals = [];
// group ids become signal ids below; anything left unassigned has no signal
for (const l of lanes) if (l.stop) l.stop.signal = null;
for (const n of nodes) n.signal = null;
for (const g of groups) {
  const axis = mainAxisOf(g);
  const appr = [];
  for (const ni of g.nodes) for (const li of approachesOf.get(ni) ?? []) appr.push(lanes[li]);
  const phaseOf = new Map();
  // junction and xing approaches by axis; rail approaches later
  const byEdgeDir = new Map();
  for (const l of appr) {
    if (nodes[l.to].kind === 'rail') continue;
    const d = endDir(l);
    const along = Math.abs(d[0] * axis[0] + d[1] * axis[1]) > 0.72;
    const k = `${l.edge}:${l.dir}`;
    if (!byEdgeDir.has(k)) byEdgeDir.set(k, { lanes: [], along, rank: l.main ? 100 : l.rank, node: l.to });
    byEdgeDir.get(k).lanes.push(l);
  }
  const phases = [[], []]; // lists of approach groups
  const order = [...byEdgeDir.values()].sort((a, b) => (b.along - a.along) || (b.rank - a.rank) || (a.lanes[0].id - b.lanes[0].id));
  const conflict = (A, Bp) => A.node === Bp.node && A.lanes.some((x) => Bp.lanes.some((y) => approachesConflict(x, y)));
  for (const ap of order) {
    let p = ap.along ? 0 : 1;
    while (phases[p] && phases[p].some((o) => conflict(o, ap))) p++;
    if (!phases[p]) phases[p] = [];
    phases[p].push(ap);
    for (const l of ap.lanes) phaseOf.set(l.id, p);
  }
  // rail-stop lanes: the phase of the approach they lead to
  for (const l of appr) {
    if (nodes[l.to].kind !== 'rail') continue;
    let cur = l, p = null;
    for (let k = 0; k < 6 && p == null; k++) {
      const nx = cur.next.find((i) => liveLane(i)); if (nx == null) break;
      cur = lanes[nx];
      if (cur.kind === 'lane' && phaseOf.has(cur.id)) p = phaseOf.get(cur.id);
    }
    if (p == null) { const d = endDir(l); p = Math.abs(d[0] * axis[0] + d[1] * axis[1]) > 0.72 ? 0 : 1; }
    phaseOf.set(l.id, p);
  }
  // drop empty phases (renumber)
  const used = [...new Set(phaseOf.values())].sort((a, b) => a - b);
  const remap = new Map(used.map((p, i) => [p, i]));
  for (const [li, p] of phaseOf) { phaseOf.set(li, remap.get(p)); lanes[li].stop.phase = remap.get(p); }
  let nPh = used.length;
  // pedestrian crossings in the group
  const gCross = crossings.filter((c) => c.walk && c.nodes.some((ni) => g.nodes.has(ni)));
  const strictApproaches = new Map(gCross.map((c) => [c.id, new Set()]));
  for (const l of appr) for (const ci of l.stop.crossings) if (strictApproaches.has(ci)) strictApproaches.get(ci).add(phaseOf.get(l.id));
  const busy = gCross.some((c) => c.busy) || g.ped;
  let pedPhase = -1;
  const needPed = busy || gCross.some((c) => { const bad = strictApproaches.get(c.id); return bad.size && [...Array(nPh).keys()].every((p) => bad.has(p)); });
  if (needPed) { pedPhase = nPh++; }
  // timings
  const isMain = [...g.nodes].some((ni) => nodes[ni].edges.some((ei) => edges[ei].attrs.main));
  const ph = [];
  for (let p = 0; p < nPh; p++) {
    const ls = appr.filter((l) => phaseOf.get(l.id) === p);
    const rank = ls.length ? Math.max(...ls.map((l) => l.rank)) : 0;
    const green = p === pedPhase ? (busy ? 22 : 16) : rank >= 7 ? 34 : rank >= 5 ? 26 : 20;
    ph.push({ green, yellow: p === pedPhase ? 0 : rank >= 6 ? 4 : 3, allRed: 2 });
  }
  if (!ph.length) continue;
  let cycle = ph.reduce((s, p) => s + p.green + p.yellow + p.allRed, 0);
  if (isMain) {
    // every Comm Ave signal runs the same cycle (the green wave needs it): stretch phase 0 or
    // squeeze every green toward 10 s
    let extra = MAIN_CYCLE - cycle;
    for (let k = ph.length - 1; k >= 0 && extra < 0; k--) { const p = ph[k]; const cut = Math.max(0, Math.min(p.green - (k === 0 ? 24 : k === pedPhase ? 18 : 12), -extra)); p.green -= cut; extra += cut; }
    if (extra > 0) ph[0].green += extra;
    cycle = ph.reduce((s, p) => s + p.green + p.yellow + p.allRed, 0);
  }
  // centre and green-wave offset
  let cx = 0, cz = 0; for (const ni of g.nodes) { cx += nodes[ni].x; cz += nodes[ni].z; } cx /= g.nodes.size; cz /= g.nodes.size;
  let offset = (g.id * 29) % cycle;
  if (isMain) { const { s } = T.project(cx, cz); offset = (((-s / GREEN_WAVE_SPEED) % cycle) + cycle) % cycle; }
  // phase start times
  let t = 0; for (const p of ph) { p.start = t; t += p.green + p.yellow + p.allRed; }
  // crossings: walk where no strictly conflicting approach has green
  for (const c of gCross) {
    const bad = strictApproaches.get(c.id);
    let okPh = [...Array(nPh).keys()].filter((p) => !bad.has(p));
    if (busy && pedPhase >= 0 && c.hits.length) okPh = okPh.filter((p) => p === pedPhase || !bad.size); // busy junction: the ped phase only
    if (!c.hits.length && c.rail) okPh = [...Array(nPh).keys()]; // reservation only: always (but trains)
    const len = dist(c.a, c.b);
    const flash = clamp(len / 1.2 + 2, 5, 14);
    c.signal = signals.length;
    c.walkTimes = okPh.map((p) => {
      const P = ph[p], end = P.start + P.green + P.yellow;
      const walkEnd = Math.max(P.start + 4, end - flash);
      return [P.start, walkEnd, end];
    });
    c.always = okPh.length === nPh;
  }
  const sigId = signals.length;
  for (const l of appr) l.stop.signal = sigId;
  for (const ni of g.nodes) nodes[ni].signal = sigId;
  signals.push({ id: sigId, x: cx, z: cz, nodes: [...g.nodes].sort((a, b) => a - b), cycle, offset, phases: ph, pedPhase, main: isMain, busy, axis, ped: !!g.ped });
}
// crossings outside any group: no signal (yield); rail ones still get a train hold
for (const c of crossings) { c.signal ??= null; }
for (const l of lanes) if (l.stop && l.stop.signal == null && l.stop.control === 'signal') { l.stop.control = 'stop'; l.stop.phase = -1; }

// ---- heads ---------------------------------------------------------------------------------------
const heads = [], pedHeads = [];
for (const s of signals) {
  const appr = [];
  for (const ni of s.nodes) for (const li of approachesOf.get(ni) ?? []) if (liveLane(li)) appr.push(lanes[li]);
  const byEdge = new Map();
  for (const l of appr) { const k = `${l.edge}:${l.dir}`; if (!byEdge.has(k)) byEdge.set(k, []); byEdge.get(k).push(l); }
  for (const [, ls] of byEdge) {
    ls.sort((a, b) => a.idx - b.idx);
    const d = endDir(ls[0]), rgt = right(d);
    const e = edges[ls[0].edge];
    // mast arm: one head over each lane on the far side, pole at the far-right kerb
    for (const l of ls) {
      const st = l.next.map((i) => lanes[i]).find((k) => k.kind === 'connector' && k.turn === 's');
      let p;
      if (st) p = lanes[st.dst].pts[0];
      else { const q = l.pts[l.pts.length - 1]; p = [q[0] + d[0] * 2, q[1] + d[1] * 2]; }
      const kerb = l.off != null ? (e.attrs.F && e.attrs.B ? e.attrs.w / 2 : e.attrs.w / 2 - (l.dir > 0 ? 0 : 0)) - l.off + 0.6 : 2;
      heads.push({ signal: s.id, x: p[0] + d[0] * 1.5, z: p[1] + d[1] * 1.5, heading: yawOf([-d[0], -d[1]]), lane: l.id, poleX: p[0] + d[0] * 1.5 + rgt[0] * Math.max(1, kerb), poleZ: p[1] + d[1] * 1.5 + rgt[1] * Math.max(1, kerb) });
    }
  }
}
for (const c of crossings) {
  if (!c.walk || c.signal == null || !c.hits.length) continue;
  const L = dist(c.a, c.b) || 1, u = [(c.b[0] - c.a[0]) / L, (c.b[1] - c.a[1]) / L], side = right(u);
  for (const [p, f] of [[c.a, u], [c.b, [-u[0], -u[1]]]]) {
    const off = c.w / 2 + 0.5;
    // stands at end p, faces the people waiting at the other end
    pedHeads.push({ signal: c.signal, x: p[0] - f[0] * 0.6 + side[0] * off * (f === u ? 1 : -1), z: p[1] - f[1] * 0.6 + side[1] * off * (f === u ? 1 : -1), heading: yawOf(f), crossing: c.id });
  }
}

// =================================================================================================
// 7. bikeways
// =================================================================================================
const bikeways = []; // { id, kind, pts, next:[], exits:[{lane,s}], source, sink, edge, dir }
const trackOn = (e) => { if (!e.attrs.main) return false; const L = polyLen(e.pts); const m = pointAt(e.pts, L / 2); const { s } = T.project(m[0], m[1]); return !TRACK_OFF.some(([a, b]) => s >= a && s <= b); };
const edgeBikes = new Map(); // edge -> { fwd, bwd } bikeway ids
for (const e of edges) {
  const L = polyLen(e.pts), c = cumOf(e.pts);
  const centre = subPoly(e.pts, e.sa, L - e.sb, c);
  const rec = {};
  const track = trackOn(e);
  for (const dir of [1, -1]) {
    const nLanes = dir > 0 ? e.attrs.F : e.attrs.B;
    if (!nLanes) continue;
    const tag = dir > 0 ? (e.attrs.F && !e.attrs.B ? e.attrs.cycR ?? e.attrs.cycL : e.attrs.cycR) : (!e.attrs.F ? e.attrs.cycL ?? e.attrs.cycR : e.attrs.cycL);
    let kind = null, off;
    if (track) { kind = 'track'; off = e.attrs.w / 2 + TRACK_OUT; }
    else if (tag === 'lane') { kind = 'lane'; off = e.attrs.w / 2 - 0.8; }
    if (!kind) continue;
    if (!e.attrs.F || !e.attrs.B) { /* one-way: offset from the centre of the carriageway */ }
    const base = dir > 0 ? centre : centre.slice().reverse();
    const id = bikeways.length;
    bikeways.push({ id, kind, pts: offsetPoly(base, off), next: [], exits: [], from: dir > 0 ? e.a : e.b, to: dir > 0 ? e.b : e.a, edge: e.id, dir });
    rec[dir > 0 ? 'fwd' : 'bwd'] = id;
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
    if (r.fwd != null) (bikeways[r.fwd].to === n.id ? ins : outs).push(r.fwd);
    if (r.bwd != null) (bikeways[r.bwd].to === n.id ? ins : outs).push(r.bwd);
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
      bikeways.push({ id, kind: 'connector', pts: bezier(p0, d0, p3, d3), next: [bo], exits: [], from: n.id, to: n.id, edge: -1, dir: 0 });
      b.next.push(id); any = true;
    }
    // continue on the road: the car connectors from the rightmost lane of the same approach
    const e = edges[b.edge], r = edgeLanes.get(e.id), lane0 = (b.dir > 0 ? r.fwd : r.bwd)[0];
    if (lane0 != null && liveLane(lane0)) for (const ci of lanes[lane0].next) if (liveLane(ci) && lanes[ci].bikeOk !== false) b.exits.push({ lane: ci, s: 0 });
    void any;
  }
}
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
    for (const o of sg.query(q[0] - 12, q[1] - 12, q[0] + 12, q[1] + 12)) if (dist(bikeways[o].pts[0], q) < 12 && !b.next.includes(o)) b.next.push(o);
  }
}
for (const b of bikeways) {
  if (b.from >= 0 && nodes[b.from]?.kind === 'edge' && b.kind !== 'connector') b.source = true;
  if (b.to >= 0 && nodes[b.to]?.kind === 'edge' && b.kind !== 'connector') b.sink = true;
}

// =================================================================================================
// 8. bus routes along Comm Ave, both ways, kerb lane
// =================================================================================================
const busRoutes = [];
{
  const mainSources = lanes.filter((l) => liveLane(l.id) && l.kind === 'lane' && l.main && nodes[l.from].kind === 'edge');
  const mainSinks = lanes.filter((l) => liveLane(l.id) && l.kind === 'lane' && l.main && nodes[l.to].kind === 'edge');
  const route = (src, dstSet) => {
    const distA = new Map([[src.id, 0]]), prev = new Map(), done = new Set();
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
    }
    return null;
  };
  const stopPts = [...STOPS.map((s) => toWorld(s.lnglat[0], s.lnglat[1])), toWorld(KENMORE_LNGLAT[0], KENMORE_LNGLAT[1])];
  for (const eastbound of [true, false]) {
    // west edge -> east edge (eastbound), and back
    const srcs = mainSources.filter((l) => l.idx === 0).sort((a, b) => (eastbound ? a.pts[0][0] - b.pts[0][0] : b.pts[0][0] - a.pts[0][0]));
    const sinks = mainSinks.filter((l) => (eastbound ? l.pts[l.pts.length - 1][0] > 0 : l.pts[l.pts.length - 1][0] < 0));
    if (!srcs.length || !sinks.length) continue;
    const src = srcs[0];
    const farSink = sinks.sort((a, b) => (eastbound ? b.pts[b.pts.length - 1][0] - a.pts[a.pts.length - 1][0] : a.pts[a.pts.length - 1][0] - b.pts[b.pts.length - 1][0]));
    const r = route(src, new Set(farSink.slice(0, 3).map((l) => l.id)));
    if (!r) continue;
    const stops = [];
    for (const sp of stopPts) {
      let best = null;
      for (const li of r) {
        const l = lanes[li]; if (l.kind !== 'lane') continue;
        const L = lenOf(l); if (L < 20) continue;
        const nr = nearestOnPoly(l.pts, sp);
        if (nr.d > 40) continue;
        const sMax = (l.stop ? l.stop.s : L) - 12;
        const s = clamp(nr.s, 8, sMax);
        if (sMax < 8) continue;
        if (!best || nr.d < best.d) best = { lane: li, s, d: nr.d };
      }
      if (best) stops.push({ lane: best.lane, s: best.s });
    }
    stops.sort((a, b) => r.indexOf(a.lane) - r.indexOf(b.lane) || a.s - b.s);
    busRoutes.push({ id: busRoutes.length, dir: eastbound ? 'east' : 'west', lanes: r, stops });
    for (const li of r) lanes[li].bus = true;
  }
}

// =================================================================================================
// 9. places
// =================================================================================================
const places = [];
for (const p of PLACES) { const [x, z] = toWorld(...p.lnglat); places.push({ kind: p.kind, x, z, r: p.r }); }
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
for (const r of busRoutes) for (const st of r.stops) {
  const l = lanes[st.lane], q = pointAt(l.pts, st.s), d = dirAt(l.pts, st.s), rg = right(d);
  const e = edges[l.edge];
  const kerb = (e.attrs.F && e.attrs.B ? e.attrs.w / 2 : e.attrs.w / 2) - l.off + 1.5;
  places.push({ kind: 'bus-stop', x: q[0] + rg[0] * kerb, z: q[1] + rg[1] * kerb, r: 6, heading: yawOf(d) });
}

// =================================================================================================
// output: renumber live lanes, pack
// =================================================================================================
const laneMap = new Int32Array(lanes.length).fill(-1);
const liveList = lanes.filter((l) => alive[l.id]);
liveList.forEach((l, i) => { laneMap[l.id] = i; });
const usedNodes = new Set();
for (const l of liveList) { usedNodes.add(l.from); usedNodes.add(l.to); }
for (const c of crossings) for (const n of c.nodes) usedNodes.add(n);
const nodeList = nodes.filter((n) => usedNodes.has(n.id));
const nodeMap = new Map(nodeList.map((n, i) => [n.id, i]));
const flat = (pts) => { const o = []; for (const q of pts) o.push(r1(q[0]), r1(q[1])); return o; };
const KIND_L = { lane: 0, connector: 1 };
const CONTROL = { signal: 0, stop: 1, yield: 2, priority: 3, rail: 4 };
const TURN = { s: 0, l: 1, r: 2, u: 3 };
const outLanes = liveList.map((l) => {
  const o = {
    k: KIND_L[l.kind], c: l.cls, w: r1(l.width), v: r1(l.speed), p: flat(l.pts),
    n: l.next.map((i) => laneMap[i]).filter((i) => i >= 0), f: nodeMap.get(l.from), t: nodeMap.get(l.to),
  };
  if (l.layer) o.y = l.layer;
  if (l.kind === 'lane') { o.e = l.edge; o.d = l.dir; o.i = l.idx; o.o = r1(l.off); }
  else { o.tn = TURN[l.turn]; o.sl = laneMap[l.src]; }
  if (l.bus) o.b = 1;
  if (l.bikeOk) o.bk = 1;
  if (l.main) o.m = 1;
  if (l.stop) o.st = [r1(l.stop.s), l.stop.signal ?? -1, CONTROL[l.stop.control] ?? 1, l.stop.phase, l.stop.crossings, l.stop.yieldCrossings];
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
for (const e of W.edges) { walkOut.e.push(e.a, e.b, WK[e.kind] ?? 1, e.kind === 'crossing' ? e.crossing : -1); }
if (walkOut.y.every((v) => v === 0)) delete walkOut.y;
const outCross = crossings.map((c) => {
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
    const ex = b.exits.map((x) => [laneMap[x.lane], r1(x.s)]).filter((x) => x[0] >= 0);
    if (ex.length) o.x = ex;
    if (b.source) o.src = 1;
    if (b.sink) o.snk = 1;
    return o;
  });
})();
const outBus = busRoutes.map((r) => ({ dir: r.dir, l: r.lanes.map((i) => laneMap[i]), s: r.stops.map((s) => [laneMap[s.lane], r1(s.s)]) }));
const outPlaces = places.map((p) => ({ kind: p.kind, x: r1(p.x), z: r1(p.z), r: r1(p.r), ...(p.heading != null ? { h: Math.round(p.heading * 1000) / 1000 } : {}) }));
const outHeads = heads.filter((h) => laneMap[h.lane] >= 0).map((h) => [h.signal, r1(h.x), r1(h.z), Math.round(h.heading * 1000) / 1000, laneMap[h.lane], r1(h.poleX), r1(h.poleZ)]);
const outPedHeads = pedHeads.map((h) => [h.signal, r1(h.x), r1(h.z), Math.round(h.heading * 1000) / 1000, h.crossing]);

const json = {
  version: 1,
  attribution: ground.attribution ?? '© OpenStreetMap contributors, ODbL 1.0',
  bounds: B,
  lanes: outLanes, nodes: outNodes, walk: walkOut, crossings: outCross, bikeways: outBikes,
  signals: outSignals, heads: outHeads, pedHeads: outPedHeads, busRoutes: outBus, places: outPlaces,
};
const text = JSON.stringify(json);
fs.writeFileSync(OUT, text);
const total = (arr) => arr.reduce((s, l) => s + l, 0);
console.log(`roadnet.json: ${(text.length / 1024).toFixed(0)} kB in ${Date.now() - t0} ms`);
console.log(`  lanes ${outLanes.length} (${outLanes.filter((l) => l.k === 0).length} road, ${outLanes.filter((l) => l.k === 1).length} connectors), ${(total(liveList.filter((l) => l.kind === 'lane').map(lenOf)) / 1000).toFixed(1)} km`);
console.log(`  nodes ${outNodes.length}, signals ${outSignals.length}, heads ${outHeads.length}, ped heads ${outPedHeads.length}`);
console.log(`  walk ${W.nodes.length} nodes ${W.edges.length} edges, crossings ${outCross.length} (${outCross.filter((c) => c.r).length} rail), bikeways ${outBikes.length}, bus routes ${outBus.map((r) => `${r.dir}: ${r.l.length} lanes ${r.s.length} stops`).join(', ')}`);
console.log(`  unnamed ground roads used: ${groundUnnamed}`);

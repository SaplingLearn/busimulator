#!/usr/bin/env node
// Give the streets of public/data/ground.json their true width. Two rules:
//   - every street that the city's kerb lines cover, except Commonwealth Avenue: measured from kerb to
//     kerb, width and middle line (tools/true_widths.mjs; fields w1, pts1, k1 keep what was there);
//   - Commonwealth Avenue, as follows.
//
// Widen Commonwealth Ave's two one-way carriageways in public/data/ground.json so they hold what
// the street really has, per direction: the travel lanes, the painted bike lane where the bike
// plan has one, and a strip of kerbside parking (survey: refs/survey/street-life-and-night.md
// "Comm Ave cross-section", refs/survey/b5/01-junctions-and-bike-facility.md).
//
//   node tools/patch_ground.mjs            patch public/data/ground.json in place
//   node tools/patch_ground.mjs --check    report what it would do, write nothing
//
// The drawn carriageway (tools/fetch_ground.mjs: lanes * 3.3 + 2 m) is about 1.5 m too narrow for
// that. Each carriageway is widened toward its KERB only: the edge along the rail reservation does
// not move. So the centre line shifts out (to the right of the direction of travel, which is the
// kerb side under right-hand traffic) by half the added width, and `w` grows by the added width.
//
// Idempotent: the unpatched values stay on each patched object and every run starts from them.
//   road:  w0 (original width), pts0 (original centre line), shift (m the centre moved right)
//   path:  pts0 (a mapped crossing lengthened to the new kerb, or a footway pushed out of the
//          widened carriageway)
//   trees0 (top level): the original tree list, when a tree had to move out of the carriageway
//   patch (top level): { version, comment, roads: [{ i, w0, w, shift, tight }] }
// Re-running tools/fetch_ground.mjs writes a fresh unpatched file; run this again after it.
//
// Where a building is too close for the widened carriageway plus the 2.4 m sidewalk ribbon that
// src/ground.js draws beyond it, the carriageway is widened less (the report lists those).
//
// Also exports the bike plan and the kerb-strip widths, which tools/bake_roadnet.mjs imports, so
// the two tools agree on what goes beside the travel lanes.

import { gasBack, gasWays } from '../src/gas-station.js';
import { COURT_WALK, GRANBY_WALK } from '../src/cds-grounds.js';
import { metcalfZone } from '../src/metcalf-plaza.js';
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { toWorld } from '../src/frame.js';
import { buildTransitLayout } from '../src/transit-data.js';
import { buildCollision } from '../src/collision.js';
import { restoreWidths, trueWidths } from './true_widths.mjs';
import { deckRoads } from '../src/streets/decks.js';

// Comm Ave bike facility, by stretch AND by side (survey b5 chunk 1 after corrections #55/#56,
// change plan (a)1-2, second pass #64). s = chainage, metres along the B branch west of the tunnel
// portal (src/transit-data.js); points east of the portal count as s = 0, west of the layout's end
// as its length. side: 'N' the north (westbound) carriageway, 'S' the south (eastbound) one.
// kind 'lane': painted, in the roadway between the parked cars and the travel lanes; 'track':
// raised, behind the kerb, `out` m from the kerb to its centre; 'none'. surface is data for the
// ground painter. The first matching row wins. Edit here to switch a stretch.
export const BIKE_PLAN = [
  { side: 'NS', s0: -Infinity, s1: 760, kind: 'lane' },                    // Kenmore to 755: painted (READ)
  { side: 'N', s0: 760, s1: 810, kind: 'lane' },                           // NOT RESOLVED: default painted
  { side: 'N', s0: 810, s1: 872, kind: 'track', out: 0.9, surface: 'brick' }, // GSU block: red brick (repo)
  { side: 'S', s0: 760, s1: 872, kind: 'lane' },                           // NOT RESOLVED: default painted
  { side: 'NS', s0: 872, s1: 1048, kind: 'track', out: 0.9 },              // Carlton to the bridge: kerb-separated (READ)
  // bridge to Alcorn St (Phase 2A, second pass #64): parking-protected, 0.91 m buffer + 1.52-1.98 m
  // track: centre 0.91 + 0.76 = 1.7 m beyond the parking lane's kerb (the modest end of the range)
  { side: 'NS', s0: 1048, s1: 2068, kind: 'track', out: 1.7 },
  { side: 'NS', s0: 2068, s1: 2200, kind: 'lane' },                        // painted (READ)
  { side: 'NS', s0: 2200, s1: Infinity, kind: 'none' },                    // nothing (READ)
];
export const BIKE_LANE_W = 1.52;   // m, painted lane (5 ft)
export const PARKING_W = 2.4;      // m, kerbside parking strip
export const TRAVEL_LANE_MIN = 2.9; // m, the narrowest travel lane the bake lays (as tuned with traffic)
export const MAIN_NAME = 'Commonwealth Avenue';
const SIDEWALK_RIBBON = 2.4;       // src/ground.js GROUND_OPTIONS.sidewalkWidth
const TREE_OUT = 0.9;              // a tree pushed out of the carriageway stands this far beyond the kerb
const VERSION = 2;
/** Car parks the map lacks, as rings of world x, z: round 996 Comm Ave (aerials of 2023 and 2025, +-1.5 m; refs/survey/west-small-as-built.md). */
const LOTS = [[[-1090, -166, -1059, -162, -1069, -124, -1096, -126]]];

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GROUND = path.join(ROOT, 'public/data/ground.json');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

// ---- small geometry ---------------------------------------------------------------------------
const r1 = (v) => Math.round(v * 10) / 10;
const toPairs = (f) => { const o = []; for (let i = 0; i + 1 < f.length; i += 2) o.push([f[i], f[i + 1]]); return o; };
const flat = (p) => p.flatMap((q) => [r1(q[0]), r1(q[1])]);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function cumOf(p) { const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + dist(p[i - 1], p[i])); return c; }
function pointAt(p, s, c = cumOf(p)) {
  const L = c[c.length - 1]; s = Math.max(0, Math.min(L, s));
  let i = 1; while (i < p.length - 1 && c[i] < s) i++;
  const t = (s - c[i - 1]) / ((c[i] - c[i - 1]) || 1);
  return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t];
}
function dirAt(p, s, c = cumOf(p)) {
  const L = c[c.length - 1];
  const a = pointAt(p, Math.max(0, s - 1), c), b = pointAt(p, Math.min(L, s + 1), c), d = dist(a, b) || 1;
  return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
}
const right = (d) => [-d[1], d[0]];
/** Offset a polyline to the right by `off` (mitred, limited): the same as tools/bake_roadnet.mjs. */
export function offsetPoly(p, off) {
  if (!off) return p.map((q) => [q[0], q[1]]);
  const n = p.length, out = [], segN = [];
  for (let i = 0; i + 1 < n; i++) { const dx = p[i + 1][0] - p[i][0], dz = p[i + 1][1] - p[i][1], L = Math.hypot(dx, dz) || 1; segN.push(right([dx / L, dz / L])); }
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
function projSeg(p, a, b) {
  const ex = b[0] - a[0], ez = b[1] - a[1], L2 = ex * ex + ez * ez;
  const t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * ex + (p[1] - a[1]) * ez) / L2)) : 0;
  const x = a[0] + ex * t, z = a[1] + ez * t;
  return { t, x, z, d: Math.hypot(x - p[0], z - p[1]) };
}
/** nearest point on a polyline: { d, x, z, s, side } (side: signed lateral, + right of its direction) */
function nearestOn(p, q) {
  let best = null, acc = 0;
  for (let i = 0; i + 1 < p.length; i++) {
    const r = projSeg(q, p[i], p[i + 1]), L = dist(p[i], p[i + 1]);
    if (!best || r.d < best.d) {
      const ux = (p[i + 1][0] - p[i][0]) / (L || 1), uz = (p[i + 1][1] - p[i][1]) / (L || 1);
      best = { d: r.d, x: r.x, z: r.z, s: acc + r.t * L, side: (q[0] - r.x) * -uz + (q[1] - r.z) * ux, ux, uz };
    }
    acc += L;
  }
  return best;
}

/**
 * The patch, pure: takes parsed ground.json (+ the snapshot, footprints and models) and returns a
 * new ground object and a report. Starts from the original values on every object.
 */
export function patchGround(ground, { snapshot, models, footprints, kerbs = [] }) {
  const g = structuredClone(ground);
  const T = buildTransitLayout(unpatched(ground));
  const collision = buildCollision({ models, footprints });
  const inBuilding = (x, z) => { const s = collision.solidAt(x, z, 0.2, 2); return !!s && s.kind !== 'river'; };

  // restore originals first (idempotent)
  g.roads = g.roads.filter((r) => !r.gas).map(gasBack);
  restoreWidths(g);
  for (const r of g.roads) if (r.w0 != null) { r.w = r.w0; r.pts = r.pts0; delete r.w0; delete r.pts0; delete r.shift; }
  for (const p of g.paths) if (p.pts0) { p.pts = p.pts0; delete p.pts0; }
  g.paths = joinCut(g.paths);
  if (g.trees0) { g.trees = g.trees0; delete g.trees0; }
  delete g.patch;
  for (const lot of LOTS) if (!g.areas.parking.some((r) => r[0][0] === lot[0][0] && r[0][1] === lot[0][1])) g.areas.parking.push(structuredClone(lot));

  // the named Comm Ave carriageways of the snapshot (one-way primaries)
  const mainWays = snapshot.filter((el) => el.type === 'way' && el.tags?.name === MAIN_NAME && el.tags.highway === 'primary' && el.tags.oneway === 'yes' && el.geometry)
    .map((el) => ({ lanes: parseInt(el.tags.lanes, 10) || 2, p: el.geometry.map((q) => toWorld(q.lon, q.lat)) }));
  const planAt = (q) => {
    const { s } = T.project(q[0], q[1]);
    const c = T.at(s);
    const side = (q[0] - c.x) * c.ox + (q[1] - c.z) * c.oz > 0 ? 'N' : 'S';
    return BIKE_PLAN.find((row) => row.side.includes(side) && s >= row.s0 && s < row.s1) ?? null;
  };
  const report = [];
  const patched = [];
  const X = T.centre.X, Z = T.centre.Z;
  const crossesLine = (p) => {
    for (let k = 0; k + 1 < p.length; k++) for (let i = 0; i + 1 < T.centre.N; i++) {
      const a = p[k], b = p[k + 1], c0 = [X[i], Z[i]], d0 = [X[i + 1], Z[i + 1]];
      const rx = b[0] - a[0], rz = b[1] - a[1], sx = d0[0] - c0[0], sz = d0[1] - c0[1], den = rx * sz - rz * sx;
      if (Math.abs(den) < 1e-12) continue;
      const t = ((c0[0] - a[0]) * sz - (c0[1] - a[1]) * sx) / den, u = ((c0[0] - a[0]) * rz - (c0[1] - a[1]) * rx) / den;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return true;
    }
    return false;
  };
  /** the Comm Ave carriageway that road r lies on, running its direction (its points follow the one-way traffic) */
  const mainWay = (r) => {
    if (r.k !== 'primary') return null;
    const p = toPairs(r.pts), c = cumOf(p), L = c[c.length - 1];
    if (L < 2) return null;
    for (const w of mainWays) {
      let ok = 0, n = 0;
      for (let s = 0; s <= L; s += Math.max(1, L / 8)) { n++; const q = pointAt(p, s, c); const nr = nearestOn(w.p, q); const d = dirAt(p, s, c); if (nr.d < 1.5 && nr.ux * d[0] + nr.uz * d[1] > 0.9) ok++; }
      if (n && ok / n >= 0.8) return w;
    }
    return null;
  };
  // a street the tracks cross is left alone, as below; so is all of Comm Ave
  const own = new Map(g.roads.map((r) => [r, !!mainWay(r) || crossesLine(toPairs(r.pts))]));
  const widths = trueWidths(g, { snapshot, kerbs, skip: (r) => own.get(r), inBuilding });
  // the river bridge between its kerb walls (src/streets/decks.js): the city's kerb lines end at the abutment
  for (const { road: r, w, shift } of deckRoads(g)) {
    const p = toPairs(r.pts); r.w1 = r.w; r.pts1 = r.pts; r.kerb = 1; r.w = r1(w);
    r.pts = flat(p.map((q, k) => { const a = p[Math.max(0, k - 1)], b = p[Math.min(p.length - 1, k + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [q[0] - ((b[1] - a[1]) / L) * shift, q[1] + ((b[0] - a[0]) / L) * shift]; }));
  }
  g.roads.forEach((r, i) => {
    if (r.k !== 'primary' || (r.l ?? 0) !== 0) return;
    const p = toPairs(r.pts), c = cumOf(p), L = c[c.length - 1];
    if (L < 2) return;
    const way = mainWay(r);
    if (!way) return;
    // a carriageway the tracks cross (the west end, where the line leaves the reservation) is left
    // alone: its width sets the train's crossing gaps and slow zones (src/transit-data.js)
    if (crossesLine(p)) { report.push({ i, w0: r.w, w: r.w, shift: 0, skipped: 'crossed by the tracks' }); return; }
    const w0 = r.w, n = way.lanes;
    // what goes beside the travel lanes along this piece
    let painted = false, any = false;
    for (let s = 0; s <= L; s += Math.max(1, L / 10)) { const row = planAt(pointAt(p, s, c)); if (row) any = true; if (row?.kind === 'lane') painted = true; }
    if (!any) return;
    // the travel lanes as the bake lays them (tools/bake_roadnet.mjs laneOffsets for a one-way
    // Comm Ave edge): their outer edge, metres right of the original centre line. The bake
    // reserves this much at the kerb before laying them; take the larger travel band of the two
    // possible reserves (with / without a painted lane at the edge's middle)
    const outer = (pt) => { const res = Math.max(0, Math.min(w0 - n * TRAVEL_LANE_MIN, 2.2 + (pt ? BIKE_LANE_W : 0))); const lw = Math.max(2.3, Math.min(3.4, (w0 - res) / n)); return -res / 2 + (n * lw) / 2; };
    const travelOuter = Math.max(outer(false), outer(true));
    const kerbWanted = travelOuter + (painted ? BIKE_LANE_W : 0) + PARKING_W;
    let add = Math.max(0, Math.ceil((kerbWanted - w0 / 2) * 10) / 10);
    // room before the buildings: the new kerb plus the sidewalk ribbon must stay out of them
    let room = Infinity, tightAt = null;
    for (let s = 0; s <= L; s += 2) {
      const q = pointAt(p, s, c), d = right(dirAt(p, s, c));
      for (let x = 0; x <= add + SIDEWALK_RIBBON + 1e-6; x += 0.25) {
        const off = w0 / 2 + x;
        if (inBuilding(q[0] + d[0] * off, q[1] + d[1] * off)) { const free = x - SIDEWALK_RIBBON; if (free < room) { room = free; tightAt = q; } break; }
      }
    }
    let tight = false;
    if (room < add) { add = Math.max(0, Math.floor(room * 10) / 10); tight = true; }
    if (add <= 0) { report.push({ i, w0, w: w0, shift: 0, tight, at: tightAt }); return; }
    const shift = add / 2;
    r.w0 = w0; r.pts0 = r.pts;
    r.w = r1(w0 + add);
    r.pts = flat(offsetPoly(p, shift));
    r.shift = shift;
    patched.push({ i, p0: p, w0, w: w0 + add, shift, pNew: toPairs(r.pts) });
    report.push({ i, w0, w: r.w, shift, tight, at: tight ? tightAt : null, painted, n, length: L });
  });

  // mapped footways inside the widened carriageway: pushed out to the new sidewalk; mapped
  // crossings ending inside it: lengthened to the new kerb
  const roadsNew = patched.map((x) => ({ ...x, cNew: cumOf(x.pNew) }));
  for (const r of g.roads) if (r.kerb && (r.l ?? 0) === 0 && r.k !== 'service') roadsNew.push({ w: r.w, both: true, pNew: toPairs(r.pts) });
  const insideAt = (q) => {
    for (const rd of roadsNew) {
      const nr = nearestOn(rd.pNew, q);
      if (nr.d > rd.w / 2 + 0.5) continue;
      // of Comm Ave only the kerb side (the reservation side did not move)
      if (rd.both || nr.side > -rd.w / 2 + 0.3) return { rd, nr, sg: rd.both && nr.side < 0 ? -1 : 1 };
    }
    return null;
  };
  let pushed = 0, lengthened = 0;
  for (const pth of g.paths) {
    if ((pth.l ?? 0) !== 0) continue;
    const p = toPairs(pth.pts);
    let changed = false;
    if (pth.k === 'x') {
      for (const end of [0, p.length - 1]) {
        const hit = insideAt(p[end]); if (!hit) continue;
        const other = p[end === 0 ? 1 : p.length - 2];
        const ux = p[end][0] - other[0], uz = p[end][1] - other[1], ul = Math.hypot(ux, uz) || 1;
        // walk outward along the crossing until past the new kerb (+0.3)
        for (let k = 0.2; k < 6; k += 0.2) {
          const q = [p[end][0] + (ux / ul) * k, p[end][1] + (uz / ul) * k];
          const nr = nearestOn(hit.rd.pNew, q);
          if (nr.d >= hit.rd.w / 2 + 0.3) { p[end] = q; changed = true; break; }
        }
      }
      if (changed) lengthened++;
    } else if (pth.k === 'f' || pth.k === 'c') {
      for (let k = 0; k < p.length; k++) {
        const hit = insideAt(p[k]); if (!hit) continue;
        // a footway along the road (not across it): out to the new sidewalk centre
        const a = p[Math.max(0, k - 1)], b = p[Math.min(p.length - 1, k + 1)];
        const dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        if (Math.abs(((b[0] - a[0]) * hit.nr.ux + (b[1] - a[1]) * hit.nr.uz) / dl) < 0.85) continue;
        const want = hit.rd.w / 2 + 1.2, rx = -hit.nr.uz * hit.sg, rz = hit.nr.ux * hit.sg;
        p[k] = [hit.nr.x + rx * want, hit.nr.z + rz * want];
        changed = true;
      }
      if (changed) pushed++;
    }
    if (changed) { pth.pts0 = pth.pts; pth.pts = flat(p); }
  }
  // the footway from the avenue into the alley beside the arena is mapped through a raised bed and a gate pier
  // (tools/closeup/arena_fitrec.py): round them, between the two beds, then along the arena's wall, clear of the
  // alley's hoops, free-standing wall, benches and trees (src/stuvi-grounds.js, src/arena-plaza.js)
  for (const p of g.paths) if (p.k === 'f' && Math.hypot(p.pts[0] + 808.4, p.pts[1] + 167.5) < 1 && Math.hypot(p.pts[2] + 791.9, p.pts[3] + 272.8) < 1) {
    p.pts0 = p.pts; p.pts = [-804.4, -166.8, -803.6, -181, -804.4, -190, -800.2, -221, -792.6, -272.9, ...p.pts.slice(4)];
  }
  // round the Kenmore Classroom Building (src/kcb-grounds.js): the walk beside it clear of its rail and lamp, on along the alley
  // outside the car park's wall; the diagonal clear of the garden's railing; Deerfield Street's sidewalk between the docks and the kerb
  for (const p of g.paths) if (p.k === 'f') {
    const at = (i, x, z) => Math.hypot(p.pts.at(i) - x, p.pts.at(i + 1) - z) < 0.3, set = (pts) => { p.pts0 ??= p.pts; p.pts = pts; };
    if (at(0, 787.8, 71.5) && at(-2, 824.6, 58.4)) set([788.7, 72.2, 792.5, 50.4, 793, 46.2, 798, 45.8, 803, 45.7, 808.4, 46.3, 815.5, 48.1, 822.3, 50.7, 824.6, 58.4]);
    else if (at(0, 764.1, 87.5) && at(-2, 787.8, 71.5)) set([764.1, 87.5, 768.4, 84.6, 772.5, 80.9, 775.3, 78.25, 778.3, 75.9, 781.2, 73.8, 784, 72.3, 788.7, 72.2]);
    else { const i = p.pts.findIndex((v, k) => k % 2 === 0 && v === 824.6 && p.pts[k + 1] === 58.4 && p.pts[k + 2] === 837.6); if (i >= 0) set([...p.pts.slice(0, i + 2), 829, 69, 833.4, 74.8, 836.3, 84.5, ...p.pts.slice(i + 2)]); }
  }
  // round the computing building (src/cds-grounds.js): Granby Street's walk between its beds and planters, the way through the court. Its
  // cycle track is raised at the kerb in truth; the map's line lies on the game's wider street, and pushed out of it ran through the beds:
  // left out, so that tools/bake_roadnet.mjs lays a bicycle lane with a buffer along the kerb, as it does for every track that has no line
  g.paths = g.paths.filter((p) => !(p.k === 'c' && Math.hypot((p.pts0 ?? p.pts)[0] - 317.4, (p.pts0 ?? p.pts)[1] - 27.1) < 0.3 && Math.hypot((p.pts0 ?? p.pts).at(-2) - 333.4, (p.pts0 ?? p.pts).at(-1) + 68.2) < 0.3));
  for (const p of g.paths) if (p.k === 'f') {
    const is = (r) => Math.hypot(p.pts[0] - r[0], p.pts[1] - r[1]) < 0.3 && Math.hypot(p.pts.at(-2) - r.at(-2), p.pts.at(-1) - r.at(-1)) < 0.3;
    for (const r of [GRANBY_WALK, COURT_WALK]) if (is(r)) { p.pts0 ??= p.pts; p.pts = [...r]; }
  }
  const deckCrossings = cutDeckFootways(g);
  gasWays(g.roads); // the ways into the service station, as wide as the kerb is open
  // the raised beds before the science center are built (src/metcalf-plaza.js): their lawns are no ground
  g.areas = { ...g.areas, grass: (g.areas.grass ?? []).filter(([r]) => !metcalfZone(r[0], r[1])) };
  // trees standing in the widened carriageway: out to just beyond the new kerb
  let moved = 0;
  const trees = g.trees.slice();
  for (let i = 0; i + 1 < trees.length; i += 2) {
    const q = [trees[i], trees[i + 1]];
    const hit = insideAt(q); if (!hit) continue;
    const want = hit.rd.w / 2 + TREE_OUT, rx = -hit.nr.uz * hit.sg, rz = hit.nr.ux * hit.sg;
    trees[i] = r1(hit.nr.x + rx * want); trees[i + 1] = r1(hit.nr.z + rz * want);
    moved++;
  }
  if (moved) { g.trees0 = g.trees; g.trees = trees; }
  g.areas = { ...g.areas, ...yardsOf(models, footprints) };
  g.patch = {
    version: VERSION,
    comment: 'tools/patch_ground.mjs: Comm Ave carriageways widened toward the kerb (w0/pts0/shift keep the originals); other streets measured from kerb to kerb (w1/pts1/k1 keep the originals)',
    roads: report.filter((x) => x.w !== x.w0).map((x) => ({ i: x.i, w0: x.w0, w: x.w, shift: r1(x.shift * 100) / 100, ...(x.tight ? { tight: 1 } : {}) })),
  };
  return { ground: g, report, widths, pushed, lengthened, moved, deckCrossings };
}

/**
 * Lawns round the houses of the side streets (manifest: `yard`, metres of it; `walk`, from the door to the
 * street; tools/closeup/backdrop.py). Drawn under everything the map knows, so a rough shape will do: the
 * hull of the outline, moved outwards.
 */
function yardsOf(models, footprints) {
  const rings = new Map(footprints.map((f) => [f.osm, f.rings])), yard = [], walk = [];
  for (const b of models.campuses[0].buildings) {
    if (!b.yard) continue;
    const pts = rings.get(b.osm)[0].map(([lng, lat]) => toWorld(lng, lat)).sort((p, q) => p[0] - q[0] || p[1] - q[1]), hull = [];
    for (const side of [pts, [...pts].reverse()]) {
      const from = hull.length;
      for (const p of side) {
        while (hull.length >= from + 2) { const [a, c] = hull.slice(-2); if ((c[0] - a[0]) * (p[1] - a[1]) - (c[1] - a[1]) * (p[0] - a[0]) > 0) break; hull.pop(); }
        hull.push(p);
      }
      hull.pop();
    }
    const c = hull.reduce((s, p) => [s[0] + p[0] / hull.length, s[1] + p[1] / hull.length], [0, 0]);
    yard.push([hull.flatMap((p) => { const dx = p[0] - c[0], dz = p[1] - c[1], k = 1 + (b.yard * 1.3) / Math.hypot(dx, dz); return [r1(c[0] + dx * k), r1(c[1] + dz * k)]; })]);
    if (b.walk) {
      const [x, z, nx, nz, L] = b.walk, w = 0.65;
      walk.push([[x - nz * w, z + nx * w, x + nz * w, z - nx * w, x + nx * L + nz * w, z + nz * L - nx * w, x + nx * L - nz * w, z + nz * L + nx * w].map(r1)]);
    }
  }
  return { yard, walk };
}

/** Footways cut at a deck's carriageways (below), whole again. */
const joinCut = (paths) => paths.filter((p) => !p.cut).map((p) => (p.whole ? { ...p, k: p.k0, pts: p.whole, whole: undefined, k0: undefined, bare: undefined } : p));

/**
 * A footway mapped on a deck (layer above 0) that crosses a carriageway of that deck: the part on the
 * carriageway becomes a crossing (k 'x'; `bare`: a cycle way's, without paint), or src/ground.js paves a strip of sidewalk over the road.
 */
function cutDeckFootways(g) {
  const out = []; let n = 0;
  for (const p of g.paths) {
    const l = p.l ?? 0; if (l <= 0 || (p.k !== 'f' && p.k !== 'b')) { out.push(p); continue; }
    const pts = toPairs(p.pts), c = cumOf(pts), L = c[c.length - 1], decks = g.roads.filter((r) => (r.l ?? 0) === l && r.k !== 'service').map((r) => ({ p: toPairs(r.pts), h: r.w / 2 }));
    const N = Math.max(1, Math.ceil(L / 0.25)), runs = []; let cur = null;
    for (let i = 0; i <= N; i++) {
      const s = (L * i) / N, q = pointAt(pts, s, c), d = dirAt(pts, s, c); let on = false, over = false;
      for (const r of decks) { const nr = nearestOn(r.p, q); if (nr.d < r.h - 0.8) { on = true; if (nr.d < 0.4 && Math.abs(nr.ux * d[1] - nr.uz * d[0]) > 0.42) over = true; } }
      if (on) { if (!cur) runs.push((cur = { s0: s, s1: s, over: false })); cur.s1 = s; cur.over ||= over; } else if (cur && s - cur.s1 > (p.k === 'b' ? 3.5 : 0)) cur = null; // (no crumbs of paving left between two cuts)
    }
    if (p.k === 'b') for (const r of runs) { if (r.s0 < 3.5) r.s0 = 0; if (L - r.s1 < 3.5) r.s1 = L; }
    const cuts = runs.filter((r) => (r.over || p.k === 'b') && r.s1 - r.s0 > 2); if (!cuts.length) { out.push(p); continue; }
    const pieces = []; let s = 0;
    const sub = (a, b) => [pointAt(pts, a, c), ...pts.filter((_, i) => c[i] > a + 0.05 && c[i] < b - 0.05), pointAt(pts, b, c)];
    for (const r of cuts) { if (r.s0 - s > 0.3) pieces.push(['f', sub(s, r.s0)]); pieces.push(['x', sub(r.s0, r.s1)]); s = r.s1; }
    if (L - s > 0.3) pieces.push(['f', sub(s, L)]);
    pieces.forEach(([k, q], i) => { const o = { ...p, k, pts: flat(q) }; if (i) o.cut = 1; else { o.whole = p.pts; o.k0 = p.k; } if (k === 'x' && p.k === 'b') o.bare = 1; else if (k === 'f') o.k = p.k; out.push(o); }); n += cuts.length;
  }
  g.paths = out;
  return n;
}

/** ground.json with every patched value put back (what tools/fetch_ground.mjs wrote). */
export function unpatched(ground) {
  const plain = { roads: ground.roads.map((r) => ({ ...r })) }; restoreWidths(plain);
  return {
    ...ground,
    roads: plain.roads.filter((r) => !r.gas).map(gasBack).map((r) => (r.w0 != null ? { ...r, w: r.w0, pts: r.pts0, w0: undefined, pts0: undefined, shift: undefined } : r)),
    paths: joinCut(ground.paths).map((p) => (p.pts0 ? { ...p, pts: p.pts0, pts0: undefined } : p)),
    trees: ground.trees0 ?? ground.trees,
    areas: { ...ground.areas, yard: undefined, walk: undefined },
  };
}

// ---- command line ------------------------------------------------------------------------------
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const check = process.argv.includes('--check');
  const ground = JSON.parse(fs.readFileSync(GROUND, 'utf8'));
  const snapshot = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'tools/osm-snapshot/736e6c676573b84d.json.gz'))));
  const { rows: kerbs } = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'tools/city-snapshot/boston-kerbs.json.gz'))));
  const { ground: out, report, widths, pushed, lengthened, moved, deckCrossings } = patchGround(ground, { snapshot, models: readJson('public/data/building-models.json'), footprints: readJson('public/data/building-footprints.json'), kerbs });
  const T = buildTransitLayout(unpatched(out));
  console.log('Comm Ave carriageways (road index, chainage, lanes, painted lane, width before -> after, centre shift):');
  for (const x of report) {
    const r = out.roads[x.i], p = toPairs(r.pts0 ?? r.pts), m = pointAt(p, cumOf(p).at(-1) / 2);
    const { s } = T.project(m[0], m[1]);
    console.log(`  road ${x.i}  s ${s.toFixed(0).padStart(5)}  ${x.n ?? '?'} lanes${x.painted ? ' + painted lane' : ''}  w ${x.w0} -> ${x.w}  shift ${(x.shift ?? 0).toFixed(2)}${x.tight ? `  TIGHT (building at ${x.at.map((v) => v.toFixed(0)).join(',')})` : ''}${x.skipped ? `  not widened: ${x.skipped}` : ''}`);
  }
  if (process.argv.includes('-v')) for (const x of widths.roads) console.log(`  road ${x.i}  ${x.k}  w ${x.w1} -> ${x.w}  real ${x.real}  middle moved ${x.shift}  ${x.cuts} cuts${x.borrowed ? ', width of the street it continues' : ''}${x.room != null ? `  TIGHT, room for ${x.room} m from the middle` : ''}  ${x.L} m  (${x.at.map((v) => v.toFixed(0)).join(',')})`);
  console.log(`true widths: ${widths.roads.length} streets measured from kerb to kerb, ${(widths.roads.reduce((a, x) => a + x.L, 0) / 1000).toFixed(1)} km, ${widths.roads.filter((x) => x.w > x.w1 + 0.5).length} wider, ${widths.roads.filter((x) => x.w < x.w1 - 0.5).length} narrower; ${widths.reclassed} alleys are streets now; ${widths.left} streets without kerb lines keep the map's width`);
  console.log(`footways pushed out: ${pushed}, crossings lengthened: ${lengthened}, trees moved: ${moved}, deck footways made crossings: ${deckCrossings}`);
  if (!check) { fs.writeFileSync(GROUND, JSON.stringify(out)); console.log(`wrote ${path.relative(ROOT, GROUND)}`); }
}

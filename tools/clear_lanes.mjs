#!/usr/bin/env node
// No vehicle drives through a wall: the second half of `npm run roadnet`.
//
// The lanes come from the map's middle lines, the corners from curves between them. Beside a narrow alley, a
// lamp or a signal post that is often closer than half a car. This goes along every lane metre by metre with the
// finished world round it (buildings, walls, fences, posts, trees: what stops the player), moves the line
// aside where something is in the way, softly over a few metres, and joints of lanes together. An alley in which
// no car fits is closed to traffic (`z: 1` in public/data/roadnet.json).
//
//   node tools/clear_lanes.mjs [--check]     --check: writes nothing, fails if a lane is too close to something

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadWorld } from './robot/world.mjs';
import { DEEP } from '../src/streets/cutting.js';
import { landY } from '../src/land.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), FILE = path.join(ROOT, 'public/data/roadnet.json');
const CHECK = process.argv.includes('--check');
const CAR = 0.95, BIG = 1.28;       // m: half the width of a car, of a bus or truck
const AIR = 0.17, SOFT = 7, MOST = 2.6; // m of air beside it; the shift fades over; no lane is moved further than
const ABREAST = 2.05;                // m between the middles of two lanes where two cars can pass
const LOW = 0.35, HIGH = 1.4;       // m above the road: what lies between counts (a kerb does not)

const w = await loadWorld(), C = w.collision, raw = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const L = raw.lanes, net = w.net.lanes;
if (L.length !== net.length) throw new Error('the road network and its file differ');
/** The sharpest bend of a line of points a metre apart, in degrees over 2 m. */
function kink(q) { let most = 0; for (let k = 2; k + 2 < q.length; k++) { const a = Math.atan2(q[k][0] - q[k - 2][0], q[k][1] - q[k - 2][1]), b = Math.atan2(q[k + 2][0] - q[k][0], q[k + 2][1] - q[k][1]); let d = Math.abs(a - b); if (d > Math.PI) d = 2 * Math.PI - d; if (d > most) most = d; } return (most * 180) / Math.PI; }
const roomy = (l) => l.w >= 3 && l.c !== 'service'; // where the big ones drive (src/traffic-sim.js wideOnly)

// Turns that wobble on the map (a jog of a hand's breadth between two of its points, over a metre or two) made every
// car on them twitch: those are drawn smooth between the same two ends, never further than WOBBLE from where they were.
const WOBBLE = 0.7;
let smooth = 0;
if (!CHECK) for (const l of L) {
  if (!l.k || l.p.length < 6) continue;
  const p = l.p, q = []; for (let k = 0; k + 3 < p.length; k += 2) { const n = Math.max(1, Math.round(Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]) / 0.6)); for (let j = 0; j < n; j++) q.push([p[k] + ((p[k + 2] - p[k]) * j) / n, p[k + 1] + ((p[k + 3] - p[k + 1]) * j) / n]); }
  q.push([p.at(-2), p.at(-1)]);
  const bends = () => { let sum = 0, net = 0; for (let k = 1; k + 1 < q.length; k++) { let d = Math.atan2(q[k + 1][0] - q[k][0], q[k + 1][1] - q[k][1]) - Math.atan2(q[k][0] - q[k - 1][0], q[k][1] - q[k - 1][1]); d = Math.atan2(Math.sin(d), Math.cos(d)); sum += Math.abs(d); net += d; } return sum - Math.abs(net); };
  if (q.length < 4 || bends() < 0.35) continue;
  const was = q.map((v) => [...v]);
  for (let r = 0; r < 400 && bends() > 0.12; r++) { const h = q.map((v) => [...v]); for (let k = 1; k + 1 < q.length; k++) for (let c = 0; c < 2; c++) q[k][c] = h[k][c] / 2 + (h[k - 1][c] + h[k + 1][c]) / 4; if (q.some((v, k) => Math.hypot(v[0] - was[k][0], v[1] - was[k][1]) > WOBBLE)) break; }
  l.p = thin(q).flatMap((v) => v.map((n) => Math.round(n * 100) / 100)); smooth++;
}
if (smooth) console.log(`wobbly turns drawn smooth: ${smooth}`);
// Turns cut corners: the map has no curbs. On public roads they stay off the sidewalk (a driveway or a ramp has to cross it).
const leads = L.map(() => []); L.forEach((l, i) => { for (const n of l.n) leads[n].push(i); });
const curbed = (l) => { const i = L.indexOf(l); return !(l.y ?? 0) && !l.z && !(l.k && l.tn === 3) && !/service|motorway|busway/.test(l.c) && ![...l.n, ...leads[i]].some((n) => /service|busway|motorway/.test(L[n].c)); };
// A turn drawn right across an island or the end of a median goes round it instead: the shortest way over the road
// with a metre and more of air, then drawn smooth.
function wayRound(p) {
  const G = 0.5, WIDE = 16, kd = (x, z) => w.surface.kerbDist(x, z), n = p.length / 2, A = [p[0], p[1]], B = [p[2 * n - 2], p[2 * n - 1]];
  const dirA = Math.atan2(p[2] - p[0], p[3] - p[1]), dirB = Math.atan2(B[0] - p[2 * n - 4], B[1] - p[2 * n - 3]);
  const x0 = Math.min(A[0], B[0]) - WIDE, z0 = Math.min(A[1], B[1]) - WIDE, W = Math.ceil((Math.max(A[0], B[0]) + WIDE - x0) / G), H = Math.ceil((Math.max(A[1], B[1]) + WIDE - z0) / G);
  const air = new Float32Array(W * H).fill(NaN), airAt = (c) => { if (air[c] !== air[c]) { const x = x0 + (c % W) * G, z = z0 + Math.floor(c / W) * G, y = w.surface.surfaceY(x, z); air[c] = Math.min(-kd(x, z), C.clearance(x, z, y + LOW, y + HIGH, 3)); } return air[c]; };
  let first = null;
  for (const need of [1.05, 0.7]) for (const lead of [3, 1.5, 0]) {
    const a = [A[0] + Math.sin(dirA) * lead, A[1] + Math.cos(dirA) * lead], b = [B[0] - Math.sin(dirB) * lead, B[1] - Math.cos(dirB) * lead], cell = ([x, z]) => Math.round((z - z0) / G) * W + Math.round((x - x0) / G), from = cell(a), to = cell(b);
    const cost = new Float64Array(W * H).fill(Infinity), back = new Int32Array(W * H).fill(-1), heap = [[0, from]]; cost[from] = 0;
    const put = (v) => { let k = heap.push(v) - 1; while (k && heap[(k - 1) >> 1][0] > heap[k][0]) { const m = (k - 1) >> 1; [heap[k], heap[m]] = [heap[m], heap[k]]; k = m; } };
    const take = () => { const v = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let k = 0; for (;;) { let m = 2 * k + 1; if (m >= heap.length) break; if (m + 1 < heap.length && heap[m + 1][0] < heap[m][0]) m++; if (heap[m][0] >= heap[k][0]) break; [heap[k], heap[m]] = [heap[m], heap[k]]; k = m; } } return v; };
    while (heap.length) {
      const [f, c] = take(); if (c === to) break;
      const cx = c % W, cz = Math.floor(c / W); if (f > cost[c] + Math.hypot(cx - (to % W), cz - Math.floor(to / W)) * G + 1e-6) continue;
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
        if ((!dx && !dz) || (Math.abs(dx) !== 1 && Math.abs(dz) !== 1)) continue;
        const ex = cx + dx, ez = cz + dz; if (ex < 0 || ez < 0 || ex >= W || ez >= H) continue;
        const gx = x0 + ex * G, gz = z0 + ez * G, da = (gx - A[0]) * Math.sin(dirA) + (gz - A[1]) * Math.cos(dirA), db = (gx - B[0]) * Math.sin(dirB) + (gz - B[1]) * Math.cos(dirB); // (nobody turns by backing up first)
        if ((da < -0.3 && Math.hypot(gx - A[0], gz - A[1]) < 12) || (db > 0.3 && Math.hypot(gx - B[0], gz - B[1]) < 12)) continue;
        const e = ez * W + ex, r = airAt(e); if (r < need && Math.hypot(ex - (from % W), ez - Math.floor(from / W)) * G > 2 && Math.hypot(ex - (to % W), ez - Math.floor(to / W)) * G > 2) continue;
        const t = cost[c] + Math.hypot(dx, dz) * G * (1 + Math.max(0, 2.6 - Math.max(0, r)) * 0.5);
        if (t < cost[e]) { cost[e] = t; back[e] = c; put([t + Math.hypot(ex - (to % W), ez - Math.floor(to / W)) * G, e]); }
      }
    }
    if (cost[to] === Infinity) continue;
    const mid = []; for (let c = to; c >= 0; c = back[c]) mid.unshift([x0 + (c % W) * G, z0 + Math.floor(c / W) * G]);
    const all = [A, ...(lead ? [a] : []), ...mid.slice(1, -1), ...(lead ? [b] : []), B];
    // an even bend, as one steers: as little curve as there is room for. First with few points, then finer
    const even = (line, gap) => { const cum = [0]; for (let k = 1; k < line.length; k++) cum.push(cum[k - 1] + Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1])); const m = Math.max(5, Math.round(cum.at(-1) / gap)), out = []; for (let j = 0, k = 1; j <= m; j++) { const at = (cum.at(-1) * j) / m; while (k < line.length - 1 && cum[k] < at) k++; const t = (at - cum[k - 1]) / ((cum[k] - cum[k - 1]) || 1); out.push([line[k - 1][0] + (line[k][0] - line[k - 1][0]) * t, line[k - 1][1] + (line[k][1] - line[k - 1][1]) * t]); } return out; };
    let q = all;
    for (const [gap, turns] of [[1.6, 1500], [0.8, 500]]) {
      q = even(q, gap); const e = Math.max(1, Math.round((lead || 0.1) / gap)), m = q.length;
      q[1] = [A[0] + Math.sin(dirA) * gap, A[1] + Math.cos(dirA) * gap]; q[m - 2] = [B[0] - Math.sin(dirB) * gap, B[1] - Math.cos(dirB) * gap];
      for (let r = 0; r < turns; r++) for (let k = 2; k < m - 2; k++) {
        let x = q[k][0] + 0.09 * (-q[k - 2][0] + 4 * q[k - 1][0] - 6 * q[k][0] + 4 * q[k + 1][0] - q[k + 2][0]) + 0.02 * (q[k - 1][0] + q[k + 1][0] - 2 * q[k][0]), z = q[k][1] + 0.09 * (-q[k - 2][1] + 4 * q[k - 1][1] - 6 * q[k][1] + 4 * q[k + 1][1] - q[k + 2][1]) + 0.02 * (q[k - 1][1] + q[k + 1][1] - 2 * q[k][1]);
        const d = kd(x, z), lack = Math.min(need, -kd(q[k][0], q[k][1]) + 0.05) + d; // (never nearer to the curb than it needs to be; where it was nearer already it only comes away from it)
        if (lack > 0 && k > e && k < m - 1 - e) { const gx = kd(x + 0.1, z) - kd(x - 0.1, z), gz = kd(x, z + 0.1) - kd(x, z - 0.1), g = Math.hypot(gx, gz); if (g > 1e-3) { x -= (gx / g) * lack; z -= (gz / g) * lack; } else continue; }
        q[k] = [x, z];
      }
    }
    let len = 0; for (let k = 1; k < q.length; k++) len += Math.hypot(q[k][0] - q[k - 1][0], q[k][1] - q[k - 1][1]);
    if (kink(q) >= 110) continue;
    first ??= { q, len };
    let over = -9; for (let k = 1; k < q.length; k++) for (const t of [0, 0.5]) over = Math.max(over, kd(q[k][0] + (q[k - 1][0] - q[k][0]) * t, q[k][1] + (q[k - 1][1] - q[k][1]) * t));
    if (over < 0) return { q, len }; // (round the tip of an island the two leads may meet right across it: then the next way is tried)
  }
  return first;
}
if (!CHECK) {
  const none = []; let round = 0;
  L.forEach((l, i) => {
    if (!l.k || !curbed(l)) return;
    const p = l.p; let over = -9, was = 0; for (let k = 0; k + 3 < p.length; k += 2) { const d = Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]); was += d; for (let t = 0; t <= d; t += 0.5) over = Math.max(over, w.surface.kerbDist(p[k] + ((p[k + 2] - p[k]) * t) / (d || 1), p[k + 1] + ((p[k + 3] - p[k + 1]) * t) / (d || 1))); }
    if (over < -0.2) return;
    const v = wayRound(p); if (!v || v.len > was * 2 + 8) { none.push(i); return; }
    l.p = thin(v.q).flatMap((c) => c.map((n) => Math.round(n * 100) / 100)); round++;
  });
  if (round || none.length) console.log(`turns led round a sidewalk or an island: ${round}${none.length ? `; no way round for ${none.join(', ')}` : ''}`);
}

// The same where lanes meet: the last metre of many a lane has a little hook (the map's lanes end on each other's
// middles). A car goes over it in a tenth of a second and jerks. Round such a place all lanes that go more or less
// straight on through it are drawn smooth together.
if (!CHECK) {
  const pt = (q, s) => { let k = 1; while (k < q.length - 1 && s > q[k][2]) k++; const a = q[k - 1], b = q[k], t = Math.max(0, Math.min(1, (s - a[2]) / ((b[2] - a[2]) || 1))); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  const BODY = 4.2, JERK = 0.075, REACH = 9, STEPS = 60, SHIFT = 0.5; // m between a car's ends; rad in a thirtieth of a second; m
  const wrap = (v) => Math.atan2(Math.sin(v), Math.cos(v)), dirs = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  // nodes: one for each point of each lane, one for all the lane ends that meet
  const nodes = [], ends = new Map(), line = L.map((l, i) => { const p = l.p, out = []; for (let k = 0; k + 3 < p.length; k += 2) { const d = Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]), n = Math.max(1, Math.ceil(d)); for (let j = 0; j < n; j++) out.push([p[k] + ((p[k + 2] - p[k]) * j) / n, p[k + 1] + ((p[k + 3] - p[k + 1]) * j) / n]); } out.push([p.at(-2), p.at(-1)]);
    return out.map(([x, z], k) => { const end = k === 0 || k === out.length - 1, key = `${x.toFixed(2)},${z.toFixed(2)},${l.y ?? 0}`; if (end && ends.has(key)) return ends.get(key); const n = { x, z, x0: x, z0: z, pairs: [], on: false, end }; nodes.push(n); if (end) ends.set(key, n); return n; }); });
  line.forEach((q) => { for (let k = 1; k + 1 < q.length; k++) q[k].pairs.push([q[k - 1], q[k + 1]]); });
  L.forEach((l, i) => { for (const n of l.n) { const A = line[i], B = line[n]; if (A.at(-1) !== B[0] || A.length < 2 || B.length < 2) continue; if (Math.abs(wrap(dirs(B[0], B[1]) - dirs(A.at(-2), A.at(-1)))) < 0.9) A.at(-1).pairs.push([A.at(-2), B[1]]); } });
  const jerks = (mark) => { let n = 0; L.forEach((l, i) => { if (l.k || l.c === 'service' || l.z) return; for (const c of l.n) straight(i, c, mark, () => n++); }); return n; };
  function straight(i, c, mark, count) { const ch = [i, c, L[c].n[0]].filter((v) => v !== undefined), q = []; let s = 0, first = 0; for (const [m, id] of ch.entries()) { line[id].forEach((v, k) => { if (m && !k) return; if (q.length) s += Math.hypot(v.x - q.at(-1)[0], v.z - q.at(-1)[1]); q.push([v.x, v.z, s, v, id]); }); if (m === 0) first = s; }
    const [p0, p1, p2, p3] = [first - 9, first - 5, first + long(c) + 5, first + long(c) + 9].map((d) => pt(q, Math.max(0, Math.min(s, d))));
    const turn = Math.abs(wrap(Math.atan2(p3[0] - p2[0], p3[1] - p2[1]) - Math.atan2(p1[0] - p0[0], p1[1] - p0[1]))), corner = turn > 0.45 && turn < 1.4 && L[c].tn === 0 && long(c) < 4; // (one road running on into another, with a corner in it)
    if (first < 9 || (turn > 0.45 && !corner)) return; // a real turn: they slow down for it
    const v0 = L[i].v ?? 11, until = Math.min(s, first + REACH + 6); let last = null; for (let at = Math.max(BODY, first - 30); at < until; at += Math.min(v0, 11.2) / 30) { const a = pt(q, at), b = pt(q, at - BODY), h = Math.atan2(a[0] - b[0], a[1] - b[1]); if (last !== null && Math.abs(wrap(h - last)) > JERK && Math.abs(at - first) < 14) { count(); if (mark) for (const v of q) if (v[2] > at - BODY - REACH && v[2] < at + REACH) { v[3].on = true; if (corner) v[3].far = 1; } } last = h; } }
  function long(c) { let d = 0; for (let k = 1; k < line[c].length; k++) d += Math.hypot(line[c][k].x - line[c][k - 1].x, line[c][k].z - line[c][k - 1].z); return d; }
  const had = jerks(true);
  for (let r = 0; r < STEPS; r++) { const to = nodes.map((n) => { if (!n.on || !n.pairs.length) return null; let x = 0, z = 0; for (const [a, b] of n.pairs) { x += (a.x + b.x) / 2; z += (a.z + b.z) / 2; } return [n.x / 2 + x / n.pairs.length / 2, n.z / 2 + z / n.pairs.length / 2]; });
    nodes.forEach((n, k) => { if (!to[k]) return; [n.x, n.z] = to[k]; const d = Math.hypot(n.x - n.x0, n.z - n.z0); const most = n.far ?? SHIFT; if (d > most) { n.x = n.x0 + ((n.x - n.x0) / d) * most; n.z = n.z0 + ((n.z - n.z0) / d) * most; } }); }
  L.forEach((l, i) => { if (line[i].some((n) => n.on)) l.p = thin(line[i].map((n) => [n.x, n.z])).flatMap((v) => v.map((c) => Math.round(c * 100) / 100)); });
  if (had) console.log(`jerks where lanes meet: ${had} steps, after smoothing ${jerks(false)}`);
}

const bare = new Set();             // and those that would even then: the curb is let be
const gentle = new Set();           // turns that would get a kink from the full width: there a car's width has to do
const lay = () => L.map((l, i) => { // every lane as points at most a metre apart
  const p = l.p, out = [];
  for (let k = 0; k + 3 < p.length; k += 2) { const d = Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]), n = Math.max(1, Math.ceil(d)); for (let j = 0; j < n; j++) out.push([p[k] + ((p[k + 2] - p[k]) * j) / n, p[k + 1] + ((p[k + 3] - p[k + 1]) * j) / n]); }
  out.push([p[p.length - 2], p[p.length - 1]]);
  let s = 0; const at = out.map((q, k) => (s += k ? Math.hypot(q[0] - out[k - 1][0], q[1] - out[k - 1][1]) : 0));
  return { i, q: out, was: out.map((v) => [...v]), at, wasKink: kink(out), need: gentle.has(i) ? CAR + 0.08 : (roomy(l) ? BIG : CAR) + AIR, skip: (l.y ?? 0) <= DEEP, moved: false, curb: curbed(l) && !bare.has(i) ? (gentle.has(i) ? 0.6 : CAR + 0.05) : 0 };
});
let S = lay();
// where lanes meet
const joints = new Map(); let nj = 0; const jointOf = (i, end) => `${i}${end}`;
const join = (a, b) => { const A = joints.get(a), B = joints.get(b); if (A !== undefined && B !== undefined) { if (A !== B) for (const [k, v] of joints) if (v === B) joints.set(k, A); } else { const j = A ?? B ?? nj++; joints.set(a, j); joints.set(b, j); } };
L.forEach((l, i) => { for (const n of l.n) if (Math.hypot(S[i].q.at(-1)[0] - S[n].q[0][0], S[i].q.at(-1)[1] - S[n].q[0][1]) < 0.35) join(jointOf(i, 'b'), jointOf(n, 'a')); });

const height = (i, x, z) => w.decks.laneY(x, z, L[i].y ?? 0, w.surface.surfaceY(x, z)) - landY(x, z); // over the ground there, as the collision counts (src/land.js)
const room = (x, z, y, r) => C.clearance(x, z, y + LOW, y + HIGH, r + 1);
// A car stands with both its ends on the line, so in a bend its middle lies further in: the point halfway between
// the places HALF before and behind, on the lanes before and after this one where it has to be.
const HALF = 2, before = L.map(() => -1); L.forEach((l, i) => { for (const n of l.n) if (before[n] < 0) before[n] = i; });
function middle(o, k) {
  const at = (m) => { if (m < 0) { const p = before[o.i] >= 0 ? S[before[o.i]].q : null; return p && p.length + m - 1 >= 0 ? p[p.length + m - 1] : null; } if (m >= o.q.length) { const n = L[o.i].n[0], p = n === undefined ? null : S[n].q; return p?.[m - o.q.length + 1] ?? null; } return o.q[m]; };
  const a = at(k - HALF), b = at(k + HALF); return a && b ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : null;
}
/** What to add to a point of a lane to give it air, or null. */
function push(o, k) {
  const v = pushAt(o, k, o.q[k], o.need); if (v) return v;
  const m = middle(o, k), in_ = m && Math.hypot(m[0] - o.q[k][0], m[1] - o.q[k][1]) > 0.12;
  return (in_ ? pushAt(o, k, m, CAR + 0.05) : null) ?? (o.curb ? offCurb(o.q[k], o.curb) ?? (in_ ? offCurb(m, o.curb - 0.15) : null) : null);
}
/** From a sidewalk (or an island, or the end of a median) the shortest way back on to the road, at most a step at a time, or null. */
function offCurb([x, z], need) {
  if (w.surface.kerbDist(x, z) <= -need) return null;
  for (let d = 0.2; d <= 5; d += 0.2) for (let a = 0; a < 24; a++) {
    const ux = Math.cos(a * Math.PI / 12), uz = Math.sin(a * Math.PI / 12);
    if (w.surface.kerbDist(x + ux * d, z + uz * d) <= -need) { const t = Math.min(d, 0.8); return [ux * t, uz * t]; }
  }
  return null;
}
function pushAt(o, k, [x, z], need) {
  const y = height(o.i, x, z), have = room(x, z, y, need); if (have >= need) return null;
  const r = C.resolve(x, z, need, y + LOW, y + HIGH), d = Math.hypot(r.x - x, r.z - z);
  if (d < 1.2 && room(r.x, r.z, y, need) >= need - 0.02) return [r.x - x, r.z - z];
  const a = o.q[Math.max(0, k - 1)], b = o.q[Math.min(o.q.length - 1, k + 1)], ex = b[0] - a[0], ez = b[1] - a[1], e = Math.hypot(ex, ez) || 1, nx = -ez / e, nz = ex / e;
  let best = have, at = 0; for (let u = 0.1; u <= 1.8; u += 0.1) for (const v of [u, -u]) { const c = Math.min(need, room(x + nx * v, z + nz * v, y, need)); if (c > best + 0.02) { best = c; at = v; } }
  return at ? [nx * at, nz * at] : null;
}
/** Lanes that run side by side the same way: one that is moved aside takes the next one along, or two cars abreast on them
 *  touch (nobody gives way there). Its own place comes first: a lane goes over only where there is room and road. */
const SIDE = 2.6, KEEP = 2.5; // m between the middles: lanes that were this far apart at least; and stay
let beside = null;
function pairUp() {
  const G = 6, cells = new Map(), key = (x, z) => Math.floor(x / G) * 100003 + Math.floor(z / G), dir = (o, k) => { const a = o.was[Math.max(0, k - 1)], b = o.was[Math.min(o.was.length - 1, k + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
  for (const o of S) if (!o.skip && !L[o.i].z && L[o.i].c !== 'service') o.was.forEach((p, k) => { const c = key(...p); if (!cells.has(c)) cells.set(c, []); cells.get(c).push([o, k]); });
  return S.map((o) => (o.skip || L[o.i].z || L[o.i].c === 'service' ? null : o.was.map((p, k) => {
    const [ux, uz] = dir(o, k), near = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [t, m] of cells.get(key(p[0] + i * G, p[1] + j * G)) ?? []) {
      if (t === o || (L[t.i].y ?? 0) !== (L[o.i].y ?? 0)) continue;
      const dx = t.was[m][0] - p[0], dz = t.was[m][1] - p[1], [vx, vz] = dir(t, m), side = Math.abs(dz * ux - dx * uz);
      if (Math.abs(dx * ux + dz * uz) < 0.6 && ux * vx + uz * vz > 0.97 && side >= SIDE && side < 4.5) near.push([t, m, Math.min(side, KEEP)]);
    }
    return near.length ? near : null;
  })));
}
function aside(o, k) {
  for (const [t, m, keep] of beside[o.i]?.[k] ?? []) {
    if (!t.moved) continue;
    const [x, z] = o.q[k], [ax, az] = t.q[m], a = o.was[Math.max(0, k - 1)], b = o.was[Math.min(o.was.length - 1, k + 1)], e = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / e, nz = (b[0] - a[0]) / e;
    const to = Math.sign((o.was[k][0] - t.was[m][0]) * nx + (o.was[k][1] - t.was[m][1]) * nz), less = keep - ((x - ax) * nx + (z - az) * nz) * to; if (less < 0.05) continue;
    const d = Math.min(less, 0.5) * to, qx = x + nx * d, qz = z + nz * d;
    if (room(qx, qz, height(o.i, qx, qz), o.need) >= o.need && (!o.curb || w.surface.kerbDist(qx, qz) <= -o.curb)) return [nx * d, nz * d];
  }
  return null;
}
/** How much of what the two ends of a lane do counts s metres along it; on a short one they share it out. */
const share = (s, len) => (len < SOFT ? [Math.cos((s / (len || 1)) * (Math.PI / 2)) ** 2, Math.sin((s / (len || 1)) * (Math.PI / 2)) ** 2] : [fade(s), fade(len - s)]);
const fade = (d) => (d >= SOFT ? 0 : Math.cos((d / SOFT) * (Math.PI / 2)) ** 2);
for (let round = 0, tries = 0; round < (CHECK ? 0 : 24); round++) {
  if (round === 23 && tries++ < 5) { // look at the shapes, and lay out again with less room where one is bent
    const n = gentle.size + bare.size; for (const o of S) if (o.moved && kink(o.q) > Math.max(o.curb ? 30 : 38, o.wasKink + 12)) { (gentle.has(o.i) ? bare : gentle).add(o.i); if (o.curb && !L[o.i].k) for (const m of [...L[o.i].n, ...leads[o.i]]) bare.add(m); } // (a lane bent at its end: the turns there pulled at it)
    if (gentle.size + bare.size > n) { S = lay(); round = 0; }
  }
  if (!round) beside = pairUp();
  const want = S.map((o) => (o.skip ? [] : o.q.map((_, k) => push(o, k) ?? aside(o, k)))), J = new Map();
  const stronger = (a, b) => (!a || (b && Math.hypot(...b) > Math.hypot(...a)) ? b : a);
  S.forEach((o, i) => { for (const [e, k] of [['a', 0], ['b', o.q.length - 1]]) { const j = joints.get(jointOf(i, e)); if (j !== undefined) for (let m = 0; m < o.q.length; m++) { const v = want[i][m], d = Math.abs(o.at[m] - o.at[k]); if (v && d < SOFT) { const f = fade(d); J.set(j, stronger(J.get(j), [v[0] * f, v[1] * f])); } } } });
  let n = 0;
  S.forEach((o, i) => {
    if (o.skip) return;
    const ends = [joints.get(jointOf(i, 'a')), joints.get(jointOf(i, 'b'))].map((j) => J.get(j)), len = o.at.at(-1);
    if (!ends[0] && !ends[1] && !want[i].some(Boolean)) return;
    const add = o.q.map((_, k) => {
      const s = o.at[k]; let v = null;
      for (let m = k; m >= 0 && s - o.at[m] < SOFT; m--) if (want[i][m]) { const f = fade(s - o.at[m]); v = stronger(v, [want[i][m][0] * f, want[i][m][1] * f]); }
      for (let m = k + 1; m < o.q.length && o.at[m] - s < SOFT; m++) if (want[i][m]) { const f = fade(o.at[m] - s); v = stronger(v, [want[i][m][0] * f, want[i][m][1] * f]); }
      const free = joints.has(jointOf(i, 'a')) ? [s, len - s] : [1e9, len - s]; // (at a joint only what all its lanes do)
      if (!joints.has(jointOf(i, 'b'))) free[1] = 1e9;
      const hold = 1 - Math.max(fade(free[0]), fade(free[1])); let x = (v?.[0] ?? 0) * hold, z = (v?.[1] ?? 0) * hold;
      const W = share(s, len); for (let e = 0; e < 2; e++) if (ends[e]) { x += ends[e][0] * W[e]; z += ends[e][1] * W[e]; }
      return [x, z];
    });
    o.q.forEach((q, k) => { q[0] += add[k][0] * 0.8; q[1] += add[k][1] * 0.8; const dx = q[0] - o.was[k][0], dz = q[1] - o.was[k][1], d = Math.hypot(dx, dz); if (d > MOST) { q[0] = o.was[k][0] + (dx / d) * MOST; q[1] = o.was[k][1] + (dz / d) * MOST; } if (d > 0.03) o.moved = true; });
    n++;
  });
  if (!n) break;
}

/** Fewest points that keep a line within 2 cm. */
function thin(q) {
  const keep = new Uint8Array(q.length); keep[0] = keep[q.length - 1] = 1; const todo = [[0, q.length - 1]];
  while (todo.length) { const [a, b] = todo.pop(), ex = q[b][0] - q[a][0], ez = q[b][1] - q[a][1], e = Math.hypot(ex, ez) || 1; let m = -1, far = 0.02; for (let k = a + 1; k < b; k++) { const d = Math.abs((q[k][0] - q[a][0]) * ez - (q[k][1] - q[a][1]) * ex) / e; if (d > far) { far = d; m = k; } } if (m > 0) { keep[m] = 1; todo.push([a, m], [m, b]); } }
  return q.filter((_, k) => keep[k]);
}
let moved = 0, most = 0, closed = 0; const bad = [], shut = new Set();
for (const o of S) {
  if (o.skip) continue;
  let least = Infinity, where = null; o.q.forEach((p, k) => { for (const [q, soft] of [[p, 0], [middle(o, k), 0.1]]) if (q) { const c = room(q[0], q[1], height(o.i, q[0], q[1]), 1.5) + soft; if (c < least) { least = c; where = q; } } });
  const l = L[o.i];
  if (least < CAR - 0.2 /* a mirror past a post */) { bad.push({ i: o.i, c: l.c, k: l.k, least, where }); if (l.c === 'service') shut.add(o.i); }
  if (shut.has(o.i) && !CHECK) { // nobody drives here: its own shape again, only the ends where the others are
    const d0 = o.q[0].map((v, c) => v - o.was[0][c]), d1 = o.q.at(-1).map((v, c) => v - o.was.at(-1)[c]);
    o.q.forEach((q, k) => { const W = share(o.at[k], o.at.at(-1)); for (let c = 0; c < 2; c++) q[c] = o.was[k][c] + d0[c] * W[0] + d1[c] * W[1]; });
  }
  if (!o.moved) continue;
  moved++; let own = 0, at = null; o.q.forEach((q, k) => { const d = Math.hypot(q[0] - o.was[k][0], q[1] - o.was[k][1]); if (d > own) { own = d; at = q; } }); most = Math.max(most, own);
  if (process.argv.includes('--list')) console.log(`  moved ${own.toFixed(2)} m: lane ${o.i} (${l.c}${l.k ? ', a turn' : ''}) at ${at.map((v) => v.toFixed(0))}`);
  if (CHECK) continue;
  if (l.st) { let k = 0; while (k + 1 < o.at.length && o.at[k + 1] <= l.st[0]) k++; let s = 0; for (let m = 1; m <= k; m++) s += Math.hypot(o.q[m][0] - o.q[m - 1][0], o.q[m][1] - o.q[m - 1][1]); l.st[0] = Math.round((s + Math.max(0, l.st[0] - o.at[k])) * 10) / 10; }
  l.p = thin(o.q).flatMap((q) => q.map((v) => Math.round(v * 100) / 100));
}
// an alley with room for one car only: one way through it, or two would stand nose to nose
{
  const cells = new Map(), lanes = S.filter((o) => !L[o.i].k && !o.skip && !shut.has(o.i) && !L[o.i].z), key = (x, z) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`, dir = (q, k) => { const a = q[Math.max(0, k - 1)], b = q[Math.min(q.length - 1, k + 1)]; return Math.atan2(b[0] - a[0], b[1] - a[1]); };
  for (const o of lanes) o.q.forEach((p, k) => { const c = key(...p); if (!cells.has(c)) cells.set(c, []); cells.get(c).push([p, dir(o.q, k), o.i]); });
  const tight = new Map();
  for (const o of lanes) { if (L[o.i].c !== 'service') continue; o.q.forEach((p, k) => { const h = dir(o.q, k); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [q, g, id] of cells.get(key(p[0] + i * 4, p[1] + j * 4)) ?? []) if (id !== o.i && (L[id].y ?? 0) === (L[o.i].y ?? 0) && Math.cos(g - h) < -0.8 && Math.hypot(q[0] - p[0], q[1] - p[1]) < ABREAST) { const t = [Math.min(id, o.i), Math.max(id, o.i)].join(); tight.set(t, (tight.get(t) ?? 0) + 1); } }); }
  for (const [t, n] of tight) { const [a, b] = t.split(',').map(Number); if (n >= 2 && !shut.has(a) && !shut.has(b)) shut.add(L[b].c === 'service' ? b : a); }
}
// what leads only to closed lanes is closed too (a dead end that only goes in)
for (let more = true; more;) { more = false; L.forEach((l, i) => { if (!l.k && !shut.has(i) && l.c === 'service' && l.n.length && l.n.every((t) => shut.has(t) || (L[t].k && L[t].n.length && L[t].n.every((u) => shut.has(u))))) { shut.add(i); more = true; } }); }
// closed: the lanes no car fits through, and the turns that lead only to them
for (const i of shut) { L[i].z = 1; closed++; }
L.forEach((l) => { if (l.k === 1 && l.n.length && l.n.every((n) => shut.has(n))) { l.z = 1; } });
const open = bad.filter((b) => !shut.has(b.i));
if (gentle.size) console.log(`  with less room, for a smooth line: ${[...gentle].join(', ')}`);
console.log(`lanes moved aside: ${moved}, at most ${most.toFixed(2)} m; too narrow for a car, closed: ${closed}; still too close to something: ${open.length}`);
for (const b of open) console.log(`  lane ${b.i} (${b.c}${b.k ? ', a turn' : ''}) at ${b.where.map((v) => v.toFixed(0))}: ${b.least.toFixed(2)} m`);
if (CHECK) process.exit(open.length ? 1 : 0);
fs.writeFileSync(FILE, JSON.stringify(raw));

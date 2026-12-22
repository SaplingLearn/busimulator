// The river road and the turnpike at eye level: guard rails with their end pieces, the barrier between
// the carriageways, edge lines, walls and fences, blank sign gantries and height bars; the railways'
// edges and real track; the avenue's parapets over the turnpike; and what stands along the river path.
//
// Sources: READ the parkway carries cars only, 10 ft (3.05 m) limit (en.wikipedia.org Storrow Drive);
// READ a grassed noise bank of 1974 between the lawn and the parkway (refs/survey/b5/03); MAP where the
// ways run; ESTIMATE every size: a W-beam guard rail 0.7 m high on posts 1.9 m apart, a concrete median
// barrier 0.81 m, chain-link 1.8 m. No lettering on anything.

import { FIN } from './mesh-kit.js';
import { C } from './bridges.js';
import { PALETTE } from '../ground.js';

const hyp = Math.hypot;
const hash = (a) => { const s = Math.sin(a * 127.1) * 43758.5453; return s - Math.floor(s); };
const motor = (r) => r.k === 'motorway' || r.k === 'motorway_link';
/** The bank between the lawn and the parkway: along `line`, half width, height (READ it exists; ESTIMATE its size). */
export const BANK = { line: [[98, -137], [236, -121.5]], half: 8.2, y: 1.5, end: 12 };
export function bankY(x, z) {
  const [[ax, az], [bx, bz]] = BANK.line, ex = bx - ax, ez = bz - az, L = hyp(ex, ez), s = ((x - ax) * ex + (z - az) * ez) / L, u = Math.abs(((x - ax) * -ez + (z - az) * ex) / L);
  if (s <= 0 || s >= L || u >= BANK.half) return 0;
  const e = Math.min(1, s / BANK.end, (L - s) / BANK.end), k = (1 + Math.cos((u / BANK.half) * Math.PI)) / 2;
  return BANK.y * k * e * e * (3 - 2 * e);
}

/** Lines of the map in 16 m cells: who is near a point? */
class Near {
  constructor() { this.m = new Map(); }
  add(pts, half, tag) {
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const s = [pts[i], pts[i + 1], pts[i + 2], pts[i + 3], half, tag];
      for (let a = Math.floor((Math.min(s[0], s[2]) - half - 9) / 16); a <= Math.floor((Math.max(s[0], s[2]) + half + 9) / 16); a++) for (let b = Math.floor((Math.min(s[1], s[3]) - half - 9) / 16); b <= Math.floor((Math.max(s[1], s[3]) + half + 9) / 16); b++) {
        const k = a * 65536 + b; let l = this.m.get(k); if (!l) this.m.set(k, (l = [])); l.push(s);
      }
    }
  }
  /** Distance from (x, z) to the edge of the nearest line that passes `ok`, at most 9. */
  gap(x, z, ok = null) {
    let d = 9; this.hit = null;
    for (const s of this.m.get(Math.floor(x / 16) * 65536 + Math.floor(z / 16)) ?? []) {
      if (ok && !ok(s[5])) continue;
      const ex = s[2] - s[0], ez = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * ex + (z - s[1]) * ez) / (ex * ex + ez * ez || 1))), e = hyp(s[0] + ex * t - x, s[1] + ez * t - z) - s[4];
      if (e < d) { d = e; this.hit = s[5]; }
    }
    return d;
  }
}

export function buildParkway({ data, decks, K, surface = null, wet, buildings = null }) {
  let medians = null;
  const walls = [], lamps = [], roads = new Near(), paths = new Near(), rails = new Near();
  data.roads.forEach((r, i) => { if (!r.deck && (r.l ?? 0) >= 0) roads.add(r.pts, r.w / 2, r); void i; });
  data.paths.forEach((p) => { if (!p.deck && (p.l ?? 0) >= 0) paths.add(p.pts, p.w / 2, p); });
  data.rails.forEach((r) => { if (!r.deck && (r.l ?? 0) >= 0) rails.add(r.pts, 1.6, r); });
  const inBuilding = (x, z) => buildings?.pointInSolid?.(x, 1, z) ?? false;
  const low = (x, z) => surface?.surfaceY(x, z) ?? 0;
  const onDeck = (x, z) => decks.groundY(x, z, 0, 0) > 0.05 || decks.piers().some((p) => hyp(p.x - x, p.z - z) < (p.kind === 'column' ? 0.9 : 0) || (p.kind !== 'column' && Math.abs((x - p.x) * p.nx + (z - p.z) * p.nz) < p.hw + 0.2 && Math.abs((x - p.x) * p.tx + (z - p.z) * p.tz) < p.hl + 0.2));
  const set = (tier, fin, col) => { K.tier = tier; K.fin = fin; K.col = col; };

  /** Walk along one side of a polyline: points every `step` m at `off` m beside it, cut into runs by keep(). */
  function runs(pts, side, off, step, keep) {
    const out = []; let cur = [], carry = 0;
    const end = () => { if (cur.length > 2) out.push(cur); cur = []; };
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const ex = pts[i + 2] - pts[i], ez = pts[i + 3] - pts[i + 1], L = hyp(ex, ez); if (L < 1e-3) continue;
      const tx = ex / L, tz = ez / L, nx = -tz * side, nz = tx * side;
      let s = carry; for (; s < L; s += step) { const x = pts[i] + tx * s + nx * off, z = pts[i + 1] + tz * s + nz * off; if (keep(x, z, nx, nz)) { const l = cur[cur.length - 1]; if (l && hyp(l.x - x, l.z - z) > step * 2.2) end(); cur.push({ x, z, nx, nz, tx, tz }); } else end(); }
      carry = s - L;
    }
    end(); return out;
  }
  /** Every point of a run where it bends more than `tol` m from the chord: long straight pieces stay one. */
  function bends(run, tol = 0.08, most = 12) {
    const out = [0];
    for (let i = 0; i < run.length - 1;) {
      let j = i + 1;
      for (; j + 1 < run.length && j + 1 - i <= most; j++) {
        const a = run[i], b = run[j + 1], ex = b.x - a.x, ez = b.z - a.z, L = hyp(ex, ez);
        let ok = Math.abs(low(a.x, a.z) - low(b.x, b.z)) < 0.02; for (let k = i + 1; k <= j && ok; k++) ok = Math.abs((run[k].x - a.x) * ez - (run[k].z - a.z) * ex) / L < tol && Math.abs(low(run[k].x, run[k].z) - low(a.x, a.z)) < 0.02;
        if (!ok) break;
      }
      out.push(j); i = j;
    }
    return out.map((i) => run[i]);
  }
  const block = (pts, h) => { for (let i = 0; i + 1 < pts.length; i++) walls.push({ ax: pts[i].x, az: pts[i].z, bx: pts[i + 1].x, bz: pts[i + 1].z, base: -1, top: h, name: 'parkway' }); };
  const V = (p, y) => [p.x, y, p.z];

  // ---- pieces ---------------------------------------------------------------------------------------
  function guardRail(run) { // the face looks to the road: against n
    const n = run.length;
    for (let i = 0; i < n; i++) {
      const p = run[i], y = low(p.x, p.z);
      set('close', FIN.steel, 0x8f9596); K.box([p.x + p.nx * 0.13, y + 0.36, p.z + p.nz * 0.13], [0.045, 0.37, 0.07], [p.tx, p.tz], 'b');
    }
    const long = bends(run, 0.05, 6); block(bends(run, 0.1, 14), 0.72);
    for (let i = 0; i + 1 < long.length; i++) {
      const p = long[i], q = long[i + 1], y = low(p.x, p.z);
      set('mid', FIN.steel, 0xa9adad); // the W: three folds, seen from both sides
      const f = [[0.0, 0.72], [-0.06, 0.65], [0.0, 0.57], [-0.06, 0.48], [0.0, 0.41]];
      for (let k = 0; k + 1 < f.length; k++) { const P = (r, j) => [r.x + r.nx * f[j][0], y + f[j][1], r.z + r.nz * f[j][0]]; K.sheet(P(p, k), P(q, k), P(q, k + 1), P(p, k + 1)); }
    }
    // ends: turned down and away, with a striped plate
    for (const [p, d] of [[run[0], -1], [run[n - 1], 1]]) {
      const y = low(p.x, p.z), e = { x: p.x + p.tx * d * 2.4 + p.nx * 0.5, z: p.z + p.tz * d * 2.4 + p.nz * 0.5 };
      set('mid', FIN.steel, 0xa9adad); K.beam([p.x, y + 0.56, p.z], [e.x, y + 0.12, e.z], 0.06, 0.3, true);
      set('close', FIN.plain, 0xe0b429); K.box([p.x + p.tx * d * 0.2 - p.nx * 0.05, y + 0.6, p.z + p.tz * d * 0.2 - p.nz * 0.05], [0.02, 0.16, 0.14], [p.tx, p.tz]);
      K.col = 0x1f2020; for (const k of [-0.08, 0.04]) K.box([p.x + p.tx * d * 0.2 - p.nx * 0.05, y + 0.6 + k, p.z + p.tz * d * 0.2 - p.nz * 0.05], [0.024, 0.025, 0.142], [p.tx, p.tz]);
    }
  }
  function jersey(all, h = 0.81) { // both faces
    const run = bends(all, 0.05, 8); block(run, h);
    const f = [[0.3, 0], [0.3, 0.08], [0.17, 0.33], [0.08, h], [-0.08, h], [-0.17, 0.33], [-0.3, 0.08], [-0.3, 0]];
    for (let i = 0; i + 1 < run.length; i++) {
      const p = run[i], q = run[i + 1], y = low(p.x, p.z), y2 = low(q.x, q.z), P = (r, j, yy) => [r.x + r.nx * f[j][0], yy + f[j][1], r.z + r.nz * f[j][0]];
      set('main', FIN.concrete, C.concrete); const A = P(p, 0, y), B = P(q, 0, y2), U = P(p, 1, y), up = (B[0] - A[0]) * p.nz - (B[2] - A[2]) * p.nx; void U;
      for (let k = 0; k + 1 < f.length; k++) if (up < 0) K.quad(P(p, k, y), P(p, k + 1, y), P(q, k + 1, y2), P(q, k, y2)); else K.quad(P(q, k, y2), P(q, k + 1, y2), P(p, k + 1, y), P(p, k, y));
    }
    set('close', FIN.concrete, 0x77756e); for (const p of all) K.box([p.x, low(p.x, p.z) + h / 2 + 0.17, p.z], [0.012, h / 2 - 0.168, 0.105], [p.tx, p.tz], 'b'); // joints
    for (const p of [run[0], run[run.length - 1]]) { set('main', FIN.concrete, C.concrete); K.box([p.x, low(p.x, p.z) + 0.3, p.z], [0.28, 0.3, 0.22], [p.tx, p.tz], 'b'); }
  }
  function fence(all, h = 1.8, wall = 0) {
    set('mid', FIN.steel, 0x8f9695); for (const p of all) { const y = low(p.x, p.z) + wall; K.beam(V(p, y), V(p, y + h), 0.055, 0.055); }
    const run = bends(all, 0.05, 7); block(run, wall + h);
    for (let i = 0; i < run.length; i++) {
      const p = run[i], q = run[i + 1], y = low(p.x, p.z);
      if (wall && q) { set('main', FIN.concrete, C.concrete); const c = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }, l = hyp(q.x - p.x, q.z - p.z) / 2; K.box([c.x, y + wall / 2 - 0.1, c.z], [l + 0.01, wall / 2 + 0.1, 0.14], [(q.x - p.x) / l / 2, (q.z - p.z) / l / 2], 'b'); }
      if (!q) break; set('mid', FIN.steel, 0x8f9695);
      const y2 = low(q.x, q.z);
      K.beam(V(p, y + wall + h - 0.02), V(q, y2 + wall + h - 0.02), 0.04, 0.04);
      K.fin = FIN.mesh; K.col = 0x9da3a1; K.sheet(V(p, y + wall), V(q, y2 + wall), V(q, y2 + wall + h), V(p, y + wall + h));
    }
  }
  const paint = (all, w, col) => { const run = bends(all, 0.04, 8); set('mid', FIN.plain, col); for (let i = 0; i + 1 < run.length; i++) { const p = run[i], q = run[i + 1], y = 0.02 + low(p.x, p.z), a = [p.x - p.nx * w / 2, y, p.z - p.nz * w / 2], b = [p.x + p.nx * w / 2, y, p.z + p.nz * w / 2], c = [q.x + q.nx * w / 2, y, q.z + q.nz * w / 2], d = [q.x - q.nx * w / 2, y, q.z - q.nz * w / 2]; if ((b[0] - a[0]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[0] - a[0]) < 0) K.quad(a, b, c, d); else K.quad(d, c, b, a); } };

  // ---- the two fast roads ------------------------------------------------------------------------------
  const isPike = (r) => motor(r) && r.w > 14;
  for (const r of data.roads) {
    if (!motor(r) || r.deck || (r.l ?? 0) < 0) continue;
    const pike = isPike(r), h = r.w / 2;
    for (const side of [-1, 1]) {
      const clear = (x, z, nx, nz, d) => { // nothing else within the strip that a rail needs
        if (onDeck(x, z) || wet(x, z) || inBuilding(x, z)) return false;
        return roads.gap(x, z, (o) => o !== r) > d && paths.gap(x, z, null) > 0.35;
      };
      const facing = (x, z, nx, nz) => { for (let d = 0.5; d < 8; d += 0.75) if (roads.gap(x + nx * d, z + nz * d, (o) => o !== r && motor(o)) < 0) return true; return false; };
      // the outer side: a guard rail; towards the other carriageway: one concrete barrier for both
      for (const run of runs(r.pts, side, h + 0.75, 1.9, (x, z, nx, nz) => clear(x, z, nx, nz, 0.5) && !facing(x, z, nx, nz) && rails.gap(x, z) > 0.4)) if (run.length > 4) { if (pike) jersey(run); else guardRail(run); }
      for (const run of runs(r.pts, side, h + 0.62, 3, (x, z, nx, nz) => clear(x, z, nx, nz, 0.35) && facing(x, z, nx, nz))) {
        if (medianFree(run)) jersey(run);
      }
      // the edge line, yellow on the left of the traffic's side that faces the other carriageway
      for (const run of runs(r.pts, side, h - 0.32, 6, (x, z) => roads.gap(x, z, (o) => o !== r) > 0.1 && !onDeck(x, z) && !(r.l > 0 && decks.over(x, z) < 1))) paint(run, 0.13, facing(run[0].x + run[0].nx, run[0].z + run[0].nz, run[0].nx, run[0].nz) ? C.yellow : C.white);
      // a fence behind: chain-link on a low wall along the turnpike, on the town side of the parkway
      const back = pike ? 1.35 : 2.3;
      for (const run of runs(r.pts, side, h + back, 3, (x, z, nx, nz) => clear(x, z, nx, nz, 0.4) && !facing(x, z, nx, nz) && rails.gap(x, z) > 0.4 && (pike || (nz > 0.3 && r.k === 'motorway' && x > -230 && x < 990)))) if (run.length > 3) fence(run, pike ? 1.8 : 1.5, pike ? 0.35 : 0.5);
    }
  }
  /** One barrier in each gap: refused where one already stands within 5 m. */
  function medianFree(run) {
    medians ??= [];
    const m = run[run.length >> 1], near = (p) => medians.some((q) => hyp(q.x - p.x, q.z - p.z) < 5.5);
    if (near(m) && near(run[0])) return false;
    medians.push(...run); return true;
  }

  // ---- parapets where the avenue and its walks pass over the turnpike -------------------------------------
  const pikeAt = (x, z) => roads.gap(x, z, isPike) < 0 || rails.gap(x, z) < 0.6;
  const cover = (x, z) => roads.gap(x, z, (o) => !motor(o)) < 0.15 || paths.gap(x, z, (o) => (o.l ?? 0) > 0) < 0.05;
  for (const p of data.paths) if (!p.deck && (p.l ?? 0) === 1 && p.k === 'b' && p.pts[1] > -140 && p.pts[0] > -480) for (const side of [-1, 1]) {
    for (const run of runs(p.pts, side, p.w / 2 + 0.12, 2.4, (x, z, nx, nz) => pikeAt(x + nx * 0.5, z + nz * 0.5) && !cover(x + nx * 0.3, z + nz * 0.3) && !wet(x, z))) if (run.length > 3) { fence(run, 1.5, 1.0); }
  }

  // ---- gantries and height bars over the parkway: blank boards -----------------------------------------------
  function gantry(x, zA, zB, boards) {
    set('main', FIN.steel, 0x8b9193);
    for (const z of [zA, zB]) { K.tube([x, -0.1, z], [x, 6.1, z], 0.16, 8); walls.push({ ax: x - 0.2, az: z, bx: x + 0.2, bz: z, base: -1, top: 3, name: 'gantry' }); }
    for (const y of [5.35, 6.05]) for (const o of [-0.3, 0.3]) K.beam([x + o, y, zA], [x + o, y, zB], 0.09, 0.09);
    const n = Math.round(Math.abs(zB - zA) / 1.4); K.tier = 'mid';
    for (let k = 0; k < n; k++) { const z0 = zA + ((zB - zA) * k) / n, z1 = zA + ((zB - zA) * (k + 1)) / n; for (const o of [-0.3, 0.3]) K.beam([x + o, k % 2 ? 5.35 : 6.05, z0], [x + o, k % 2 ? 6.05 : 5.35, z1], 0.05, 0.05); K.beam([x - 0.3, 6.05, z0], [x + 0.3, 6.05, z0], 0.05, 0.05); }
    for (const [z, w, h, face] of boards) { K.tier = 'main'; K.fin = FIN.plain; K.col = 0x2f6b4c; K.box([x + face * 0.42, 5.75, z], [0.04, h / 2, w / 2], [1, 0]); K.col = 0xe8e9e4; K.tier = 'mid'; for (const e of [-1, 1]) { K.box([x + face * 0.465, 5.75 + e * (h / 2 - 0.09), z], [0.004, 0.025, w / 2 - 0.08], [1, 0]); K.box([x + face * 0.465, 5.75, z + e * (w / 2 - 0.09)], [0.004, h / 2 - 0.08, 0.025], [1, 0]); } }
  }
  function heightBar(x, zA, zB) { // a yellow tube hung on chains under a light frame, at the 10 ft limit
    set('main', FIN.steel, 0x8b9193); K.tube([x, -0.1, zA], [x, 4.3, zA], 0.09, 7); K.beam([x, 4.25, zA], [x, 4.25, zB], 0.12, 0.12);
    walls.push({ ax: x - 0.12, az: zA, bx: x + 0.12, bz: zA, base: -1, top: 3, name: 'height bar' });
    const d = Math.sign(zB - zA); K.tier = 'mid'; for (const z of [zA + d * 1.4, (zA + zB) / 2 + d * 0.6, zB - d * 0.5]) K.beam([x, 4.2, z], [x, 3.2, z], 0.02, 0.02);
    K.tier = 'main'; K.fin = FIN.plain; const n = 8; for (let k = 0; k < n; k++) { K.col = k % 2 ? 0x26282a : 0xe2b52c; const z0 = zA + d * 1.1 + ((zB - zA - d * 1.3) * k) / n; K.tube([x, 3.13, z0], [x, 3.13, z0 + (zB - zA - d * 1.3) / n], 0.09, 7); }
  }
  const zEdge = (x, from, dir) => { let z = from; while (roads.gap(x, z) > 0.9 && Math.abs(z - from) < 60) z += dir * 0.25; return z - dir * 0.25; }; // first road from a side
  for (const [x, zN, zS] of [[430, -160, -96], [-120, -220, -160]]) { const a = zEdge(x, zN, 1), b = zEdge(x, zS, -1); if (Math.abs(b - a) < 34 && Math.abs(b - a) > 12) gantry(x, a, b, [[a + 5.2, 3.6, 1.7, 1], [a + 9.2, 2.4, 1.3, 1], [b - 5.4, 4.2, 1.7, -1]]); }
  for (const x of [330, -62]) { const a = zEdge(x, x > 0 ? -165 : -215, 1); heightBar(x, a, a + 8.6); }

  // ---- the noise bank ------------------------------------------------------------------------------------------
  {
    const [[ax, az], [bx, bz]] = BANK.line, L = hyp(bx - ax, bz - az), tx = (bx - ax) / L, tz = (bz - az) / L, P = (s, u) => { const x = ax + tx * s - tz * u, z = az + tz * s + tx * u; return [x, bankY(x, z) + 0.006, z]; };
    set('main', FIN.grass, PALETTE.grass);
    const cos = []; for (let k = 0; k <= 8; k++) cos.push((k / 8) * 2 - 1);
    for (let s = 0; s < L - 0.1; s += 6) for (let k = 0; k < 8; k++) { const s1 = Math.min(L, s + 6), a = P(s, cos[k] * BANK.half), b = P(s, cos[k + 1] * BANK.half), c = P(s1, cos[k + 1] * BANK.half), d = P(s1, cos[k] * BANK.half); K.quad(a, b, c, d); }
  }

  // ---- track: rails, ties and their fastenings on the painted bed ---------------------------------------------------
  function track(r, wide = 0.75) {
    const y = (x, z) => { const l = low(x, z); return l < -0.05 ? l + 0.012 : 0.15; };
    for (const side of [-1, 1]) for (const all of runs(r.pts, side, wide, 5, (x, z) => !(r.l < 0) && !onDeck(x, z) && !(roads.gap(x, z, (o) => (o.l ?? 0) > 0) < 0) && !(paths.gap(x, z, (o) => (o.l ?? 0) > 0) < 0))) for (let i = 0, run = bends(all, 0.02, 8); i + 1 < run.length; i++) {
      const p = run[i], q = run[i + 1], ya = y(p.x, p.z), yb = y(q.x, q.z), P = (o, u, h) => [o.x + o.nx * u * side, h, o.z + o.nz * u * side];
      if (hyp(q.x - p.x, q.z - p.z) > 60) continue;
      set('mid', FIN.steel, 0x7a5b48); K.quad(P(p, -0.036, ya - 0.14), P(p, -0.036, ya), P(q, -0.036, yb), P(q, -0.036, yb - 0.14)); K.quad(P(p, 0.036, ya), P(p, 0.036, ya - 0.14), P(q, 0.036, yb - 0.14), P(q, 0.036, yb));
      K.col = C.railHead; K.quad(P(p, -0.036, ya), P(p, 0.036, ya), P(q, 0.036, yb), P(q, -0.036, yb));
    }
    for (const all of runs(r.pts, 1, 0, 3, (x, z) => low(x, z) > -0.05 && !onDeck(x, z) && roads.gap(x, z) > 0.3 && paths.gap(x, z) > 0.3)) for (let i = 0, run = bends(all, 0.05, 12); i + 1 < run.length; i++) {
      const p = run[i], q = run[i + 1], P = (o, u, h) => [o.x + o.nx * u, h, o.z + o.nz * u];
      set('mid', FIN.ballast, C.ballast); K.quad(P(p, -1.75, 0.006), P(p, -1.35, 0.03), P(q, -1.35, 0.03), P(q, -1.75, 0.006)); K.quad(P(p, -1.35, 0.03), P(p, 1.35, 0.03), P(q, 1.35, 0.03), P(q, -1.35, 0.03)); K.quad(P(p, 1.35, 0.03), P(p, 1.75, 0.006), P(q, 1.75, 0.006), P(q, 1.35, 0.03));
    }
    for (const run of runs(r.pts, 1, 0, 0.62, (x, z) => low(x, z) > -0.05 && !onDeck(x, z) && roads.gap(x, z) > 0 && paths.gap(x, z) > 0.1)) for (const p of run) {
      const j = hash(p.x * 3.7 + p.z); set('close', FIN.wood, j > 0.5 ? C.tie : 0x65584a); K.box([p.x, 0.03, p.z], [0.115, 0.045, 1.24 + j * 0.06], [p.tx, p.tz], 'b');
    }
  }
  const nearCampus = (r) => { const p = r.pts; for (let i = 0; i < p.length; i += 2) if (p[i] > -760 && p[i] < 1400) return true; return false; };
  for (const r of data.rails) if (r.track && nearCampus(r)) track(r);

  // ---- the tram line in Beacon Street: poles between the tracks, wires, two low platforms -----------------------------
  const tram = data.rails[39]?.pts, tramB = data.rails[40]?.pts;
  if (tram && data.rails[39].track) {
    const line = []; for (const i of [39, 41, 42]) for (let k = 0; k < data.rails[i].pts.length; k += 2) { const q = [data.rails[i].pts[k], data.rails[i].pts[k + 1]], l = line[line.length - 1]; if (!l || hyp(l[0] - q[0], l[1] - q[1]) > 0.5) line.push(q); }
    // the middle between both tracks: half the distance to the second one, on its side
    const other = new Near(); for (const i of [40, 43]) other.add(data.rails[i].pts, 0, i);
    const flat = line.flat(), mids = [];
    for (const run of runs(flat, 1, 0, 1, () => true)) for (const p of run) { let best = 9, bs = 0; for (const s of [-1, 1]) for (let d = 1; d < 7; d += 0.25) { const g = other.gap(p.x + p.nx * d * s, p.z + p.nz * d * s); if (g < best) { best = g; bs = d * s; } } mids.push(best < 0.3 ? { ...p, off: bs } : null); }
    let last = null, since = 99;
    for (const m of mids) {
      since++; if (!m || since < 30) continue;
      const c = { x: m.x + m.nx * m.off / 2, z: m.z + m.nz * m.off / 2 };
      if (low(c.x, c.z) < -0.05 || paths.gap(c.x, c.z) < 0.5) continue;
      since = 0;
      set('main', FIN.steel, 0x3c4a43); K.tube([c.x, -0.1, c.z], [c.x, 7, c.z], 0.13, 7, 0.09);
      walls.push({ ax: c.x - 0.13, az: c.z, bx: c.x + 0.13, bz: c.z, base: -1, top: 3, name: 'pole' });
      const A = [m.x, 5.6, m.z], B = [m.x + m.nx * m.off, 5.6, m.z + m.nz * m.off];
      K.tier = 'mid'; K.beam([A[0], 5.95, A[2]], [B[0], 5.95, B[2]], 0.06, 0.06); for (const q of [A, B]) { K.beam([c.x, 6.7, c.z], [q[0], 5.98, q[2]], 0.025, 0.025); K.beam([q[0], 5.95, q[2]], q, 0.04, 0.04); }
      if (last) for (const [q, r] of [[last.A, A], [last.B, B]]) {
        set('mid', FIN.plain, 0x2b2d2d); K.beam(q, r, 0.02, 0.02); // contact wire
        const n = 6, sag = (t) => 6.35 - 0.45 * 4 * t * (1 - t); let o = [q[0], sag(0), q[2]]; // messenger and hangers
        for (let k = 1; k <= n; k++) { const t = k / n, e = [q[0] + (r[0] - q[0]) * t, sag(t), q[2] + (r[2] - q[2]) * t]; K.beam(o, e, 0.02, 0.02); if (k < n) K.beam(e, [e[0], 5.6, e[2]], 0.012, 0.012); o = e; }
      }
      last = { A, B };
    }
    // platforms: low, at the outer sides (stops MAP by name; length and height ESTIMATE)
    for (const [sx, sz] of [[34, 440], [-285, 562]]) for (const e of [-1, 1]) {
      let best = null, bd = 1e9; for (const m of mids) if (m) { const d = hyp(m.x - sx, m.z - sz); if (d < bd) { bd = d; best = m; } }
      if (!best || bd > 30) continue;
      const out = Math.sign(best.off) || 1, o = e < 0 ? -out * 2.75 : best.off + out * 2.75, w = 1.15;
      let half = 21; const at = (s, u) => [best.x + best.tx * s + best.nx * u, best.z + best.tz * s + best.nz * u];
      while (half > 6 && [-half, 0, half].some((s) => roads.gap(...at(s, o)) < w * 0.6 || paths.gap(...at(s, o)) < 0.5)) half -= 1.5;
      if (half < 8) continue;
      const c = at(0, o); set('main', FIN.concrete, 0xc9c4b8); K.box([c[0], 0.1, c[1]], [half, 0.11, w], [best.tx, best.tz], 'b');
      set('mid', FIN.plain, 0xd8b13a); const f = at(0, o + (e < 0 ? out : -out) * (w - 0.3)); K.box([f[0], 0.212, f[1]], [half, 0.004, 0.3], [best.tx, best.tz], 'b');
      // a plain shelter
      const s = at(0, o - (e < 0 ? out : -out) * 0.55), ax = [best.tx, best.tz]; set('main', FIN.steel, 0x3c4a43); K.box([s[0], 2.62, s[1]], [2.6, 0.06, 0.8], ax);
      K.tier = 'mid'; for (const k of [-2.4, 0, 2.4]) { const q = [s[0] + best.tx * k, s[1] + best.tz * k]; K.beam([q[0], 0.2, q[1]], [q[0], 2.6, q[1]], 0.08, 0.08); }
      K.fin = FIN.wood; K.col = 0x8a6f4c; K.box([s[0], 0.66, s[1]], [1.5, 0.03, 0.2], ax);
      const bk = at(0, o - (e < 0 ? out : -out) * (w - 0.1)), a = { x: bk[0] - best.tx * half, z: bk[1] - best.tz * half }, b = { x: bk[0] + best.tx * half, z: bk[1] + best.tz * half };
      set('mid', FIN.steel, 0x3c4a43); for (const y of [0.75, 1.25]) K.beam(V(a, y), V(b, y), 0.05, 0.05); for (let k = 0; k <= 12; k++) { const t = k / 12, q = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; K.beam(V(q, 0.15), V(q, 1.25), 0.05, 0.05); }
      walls.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, base: -1, top: 1.25, name: 'platform' });
    }
    void tramB;
  }

  // ---- along the river path --------------------------------------------------------------------------------------------
  const river = data.paths.filter((p) => p.k === 'c' && p.w >= 4 && !p.deck && p.pts[1] < -80);
  let k = 0;
  for (const p of river) {
    // the edge walked bare: ragged strips of earth between asphalt and grass
    for (const side of [-1, 1]) for (const run of runs(p.pts, side, p.w / 2, 1.6, (x, z, nx, nz) => paths.gap(x + nx * 0.3, z + nz * 0.3, (o) => o !== p) > 0.2 && roads.gap(x, z) > 0.6 && !onDeck(x, z) && !wet(x, z))) for (let i = 0; i + 1 < run.length; i++) {
      const a = run[i], b = run[i + 1], w = (q) => 0.1 + 0.62 * hash(Math.round(q.x * 1.3) + Math.round(q.z) * 7.7) ** 1.6, q = [V(a, 0.007), [a.x + a.nx * w(a), 0.007, a.z + a.nz * w(a)], [b.x + b.nx * w(b), 0.007, b.z + b.nz * w(b)], V(b, 0.007)];
      set('mid', FIN.ballast, 0xa4957a); if (side > 0) K.quad(...q); else K.quad(q[3], q[2], q[1], q[0]);
    }
    for (const run of runs(p.pts, -1, p.w / 2 + 1.25, 1, (x, z) => paths.gap(x, z) > 0.7 && !onDeck(x, z) && !wet(x, z) && roads.gap(x, z) > 1.5)) for (let i = 12; i < run.length - 3; i += 46) {
      const q = run[i], face = -Math.sign(q.nz) || 1; // benches look to the water, north
      if (q.nz > 0) continue;
      bench(q, face); if (k % 2 === 0) bin(run[Math.min(run.length - 1, i + 3)]); if (k % 9 === 4) fountain(run[i - 4]); k++;
    }
    for (const run of runs(p.pts, 1, p.w / 2 + 1.25, 1, (x, z, nx, nz) => nz < 0 && paths.gap(x, z) > 0.7 && !onDeck(x, z) && !wet(x, z) && roads.gap(x, z) > 1.5)) for (let i = 12; i < run.length - 3; i += 46) { bench(run[i]); if (k % 2 === 0) bin(run[Math.min(run.length - 1, i + 3)]); if (k % 9 === 4) fountain(run[i - 4]); k++; }
  }
  // bollards where the bridges' stairs and the boathouse's apron meet the path
  for (const [x, z, tx, tz, n] of [[-249.2, -234, 0.95, 0.3, 3], [-306.2, -240.4, -0.4, -0.9, 0], [76, -180.2, 1, 0, 0]]) for (let i = 0; i < n; i++) bollard(x + tx * (i - (n - 1) / 2) * 1.45, z + tz * (i - (n - 1) / 2) * 1.45);

  function bench(q) { // timber slats on two iron frames, back to the road, face to the water (-n is the path)
    const ax = [q.tx, q.tz], P = (s, y, u) => [q.x + q.tx * s + q.nx * u, y, q.z + q.tz * s + q.nz * u];
    set('mid', FIN.wood, 0x7d6748); for (const [y, u] of [[0.45, -0.18], [0.45, 0.0], [0.45, 0.18]]) K.box(P(0, y, u), [0.9, 0.02, 0.075], ax);
    for (const y of [0.62, 0.8]) K.box(P(0, y, -0.28 - (y - 0.6) * 0.2), [0.9, 0.065, 0.018], ax);
    set('close', FIN.steel, 0x2e3331); for (const s of [-0.75, 0.75]) { K.beam(P(s, 0, 0.2), P(s, 0.44, 0.2), 0.05, 0.05); K.beam(P(s, 0, -0.26), P(s, 0.88, -0.36), 0.05, 0.05); K.beam(P(s, 0.42, -0.27), P(s, 0.42, 0.22), 0.05, 0.04); K.beam(P(s, 0.64, -0.3), P(s, 0.64, 0.2), 0.05, 0.03); }
    set('mid', FIN.concrete, 0xb9b4a8); K.box(P(0, 0.0, 0), [1.15, 0.012, 0.5], ax, 'b');
    walls.push({ ax: P(-0.9, 0, 0)[0], az: P(-0.9, 0, 0)[2], bx: P(0.9, 0, 0)[0], bz: P(0.9, 0, 0)[2], base: -1, top: 0.85, name: 'bench' });
  }
  function post(q, r, top) { walls.push({ ax: q.x - r, az: q.z, bx: q.x + r, bz: q.z, base: -1, top, name: 'post' }); }
  function bin(q) { set('mid', FIN.steel, 0x33433b); K.lathe(q.x, 0, q.z, [[0.25, 0.04], [0.29, 0.1], [0.3, 0.82], [0.32, 0.86], [0.24, 0.98], [0.14, 1.0]], 9); K.col = 0x151716; K.lathe(q.x, 0.99, q.z, [[0.14, 0.004], [0, 0.0041]], 9); post(q, 0.2, 0.95); }
  function fountain(q) { set('mid', FIN.concrete, 0xa7a49b); K.lathe(q.x, 0, q.z, [[0.2, 0], [0.17, 0.12], [0.15, 0.78], [0.25, 0.88], [0.26, 0.95], [0.2, 0.95], [0.16, 0.9], [0, 0.89]], 9); K.fin = FIN.steel; K.col = 0xb7bbbb; K.beam([q.x + 0.15, 0.93, q.z], [q.x + 0.1, 1.02, q.z], 0.035, 0.035, true); post(q, 0.18, 0.95); }
  function bollard(x, z) { set('mid', FIN.concrete, 0x9b9a94); K.lathe(x, 0, z, [[0.12, 0], [0.11, 0.78], [0.08, 0.86], [0, 0.9]], 8); post({ x, z }, 0.1, 0.9); }

  // ---- lamps along the parkway: on the median side of nothing, behind the outer guard rails ------------------------------
  for (const r of data.roads) if (r.k === 'motorway' && !isPike(r) && !r.deck && !r.l) for (const run of runs(r.pts, 1, r.w / 2 + 1.35, 1, (x, z, nx, nz) => roads.gap(x, z) > 0.8 && paths.gap(x, z) > 0.4 && !onDeck(x, z) && decks.over(x, z) > 20 && !wet(x, z) && nz !== 0)) for (let i = 14; i < run.length - 6; i += 42) { const q = run[i]; if (lamps.some((l) => hyp(l.x - q.x, l.z - q.z) < 26)) continue; lamps.push({ x: q.x, z: q.z, kind: 0, cls: 'trunk', dx: -q.nx, dz: -q.nz, ax: q.tx, az: q.tz, layer: 0 }); }

  return { walls, lamps };
}

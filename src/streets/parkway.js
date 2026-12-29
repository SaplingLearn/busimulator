// The river road and the turnpike at eye level: guard rails with their end pieces, the barrier between
// the carriageways, edge lines, walls and fences, blank sign gantries and height bars; the railways'
// edges and real track; the avenue's parapets over the turnpike; and what stands along the river path.
// The road and the path lie lower than the campus (src/land.js): what stands on them is built from the ground there
// (K.lift), what is painted on them is cut along its folds (K.drape). The wall beside the road: land-draw.js.
//
// Sources: READ the parkway carries cars only, 10 ft (3.05 m) limit (en.wikipedia.org Storrow Drive);
// READ a grassed noise bank of 1974 between the lawn and the parkway (refs/survey/b5/03); MAP where the
// ways run; LOOK and MAP for the parkway's fence, rails, wall, benches and painted warnings, with their
// photographs and dates in docs/streets/river.md (branch realism/streets) sections 3, 6 and 8; ESTIMATE
// the turnpike's barriers and fences. No lettering but the plain words SLOW and LOOK.

import { RIVER_BENCHES as BENCHES, RIVER_BINS, RIVER_FOUNTAINS, RIVER_TABLES } from './river-things.js';
import { FIN } from './mesh-kit.js';
import { C } from './bridges.js';
import { way } from './ways.js';
import { BANK, bankY } from './bank.js';
import { RAIL, RAMP_RAIL } from './parkway-sides.js';
import { PALETTE } from '../ground.js';
import { landY } from '../land.js';
import { identifyBBranch } from '../transit-data.js';

const hyp = Math.hypot;
const hash = (a) => { const s = Math.sin(a * 127.1) * 43758.5453; return s - Math.floor(s); };
const motor = (r) => r.k === 'motorway' || r.k === 'motorway_link';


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
      if (ok && !ok(s[5], s)) continue;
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
  K.lift = landY;
  const inBuilding = (x, z) => buildings?.pointInSolid?.(x, 1, z) ?? false;
  const low = (x, z) => surface?.surfaceY(x, z) ?? 0;
  const onDeck = (x, z) => { const y = landY(x, z); return decks.groundY(x, z, y, 0) - y > 0.05 || onPier(x, z); };
  const onPier = (x, z) => decks.piers().some((p) => hyp(p.x - x, p.z - z) < (p.kind === 'column' ? 0.9 : 0) || (p.kind !== 'column' && Math.abs((x - p.x) * p.nx + (z - p.z) * p.nz) < p.hw + 0.2 && Math.abs((x - p.x) * p.tx + (z - p.z) * p.tz) < p.hl + 0.2));
  const set = (tier, fin, col) => { K.tier = tier; K.fin = fin; K.col = col; };

  /** Walk along one side of a polyline: points every `step` m at `off` m beside it (`whole`: and its very end), cut into runs by keep(). */
  function runs(pts, side, off, step, keep, whole = false) {
    const out = []; let cur = [], carry = 0;
    const end = () => { if (cur.length > 2) out.push(cur); cur = []; };
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const ex = pts[i + 2] - pts[i], ez = pts[i + 3] - pts[i + 1], L = hyp(ex, ez); if (L < 1e-3) continue;
      const tx = ex / L, tz = ez / L, nx = -tz * side, nz = tx * side;
      let s = carry; for (; s < L; s += step) { const x = pts[i] + tx * s + nx * off, z = pts[i + 1] + tz * s + nz * off; if (keep(x, z, nx, nz)) { const l = cur[cur.length - 1]; if (l && hyp(l.x - x, l.z - z) > step * 2.2) end(); cur.push({ x, z, nx, nz, tx, tz }); } else end(); }
      carry = s - L;
      if (whole && i + 5 > pts.length && cur.length && carry < step - 0.1) { const x = pts[i + 2] + nx * off, z = pts[i + 3] + nz * off; if (keep(x, z, nx, nz)) cur.push({ x, z, nx, nz, tx, tz }); }
    }
    end(); return out;
  }
  /** Every point of a run where it bends more than `tol` m from the chord: long straight pieces stay one. */
  const bends = (run, tol, most) => bendsIn(run, low, tol, most);
  function bendsIn(run, low, tol = 0.08, most = 12) {
    const out = [0];
    for (let i = 0; i < run.length - 1;) {
      let j = i + 1;
      for (; j + 1 < run.length && j + 1 - i <= most; j++) {
        const a = run[i], b = run[j + 1], ex = b.x - a.x, ez = b.z - a.z, L = hyp(ex, ez);
        let ok = Math.abs(low(a.x, a.z, a) - low(b.x, b.z, b)) < 0.02; const ya = landY(a.x, a.z), yb = landY(b.x, b.z); for (let k = i + 1; k <= j && ok; k++) ok = Math.abs(landY(run[k].x, run[k].z) - ya - (yb - ya) * (k - i) / (j + 1 - i)) < 0.04;
        for (let k = i + 1; k <= j && ok; k++) ok = Math.abs((run[k].x - a.x) * ez - (run[k].z - a.z) * ex) / L < tol && Math.abs(low(run[k].x, run[k].z, run[k]) - low(a.x, a.z, a)) < 0.02;
        if (!ok) break;
      }
      out.push(j); i = j;
    }
    return out.map((i) => run[i]);
  }
  const block = (pts, h) => { for (let i = 0; i + 1 < pts.length; i++) walls.push({ ax: pts[i].x, az: pts[i].z, bx: pts[i + 1].x, bz: pts[i + 1].z, base: -1, top: h, name: 'parkway' }); };
  const V = (p, y) => [p.x, y, p.z];

  // ---- pieces ---------------------------------------------------------------------------------------
  function pickets(all) { // the river fence: flat dark green pickets that close to a wall at a slant (LOOK 2025)
    const run = bends(all, 0.06, 4), T = C.teal; block(bends(all, 0.1, 12), 1.25);
    set('mid', FIN.steel, T); for (let i = 0; i < all.length; i++) { const p = all[i], y = low(p.x, p.z); K.box([p.x, y + 0.6, p.z], [0.035, 0.62, 0.035], [p.tx, p.tz], 'b'); }
    for (let i = 0; i + 1 < run.length; i++) { const p = run[i], q = run[i + 1], y = low(p.x, p.z); set('mid', FIN.picket, T); K.sheet(V(p, y + 0.06), V(q, y + 0.06), V(q, y + 1.2), V(p, y + 1.2)); K.fin = FIN.steel; for (const h of [0.8, 1.05]) K.beam(V(p, y + h), V(q, y + h), 0.045, 0.05); }
  }
  function kerb(all) { // low, worn, 0.15 m
    set('main', FIN.concrete, 0xb3ab99); const run = bends(all, 0.05, 10);
    for (let i = 0; i + 1 < run.length; i++) { const p = run[i], q = run[i + 1], y = low(p.x, p.z), P = (o, u, h) => [o.x + o.nx * u, y + h, o.z + o.nz * u]; const c = [[0, 0], [0.02, 0.15], [0.17, 0.15], [0.17, 0]]; const f = (q.x - p.x) * p.nz - (q.z - p.z) * p.nx > 0; for (let k = 0; k < 3; k++) { K.tier = k < 2 ? 'main' : 'mid'; const A = [P(p, ...c[k]), P(q, ...c[k]), P(q, ...c[k + 1]), P(p, ...c[k + 1])]; if (f) K.quad(...A); else K.quad(A[3], A[2], A[1], A[0]); } }
  }
  function guardRail(run, col = 0xa9adad) { // the face looks to the road: against n
    const n = run.length;
    for (let i = 0; i < n; i++) {
      const p = run[i], y = low(p.x, p.z);
      set('close', FIN.steel, 0x8f9596); K.box([p.x + p.nx * 0.13, y + 0.36, p.z + p.nz * 0.13], [0.045, 0.37, 0.07], [p.tx, p.tz], 'b');
    }
    const long = bends(run, 0.05, 6); block(bends(run, 0.1, 14), 0.72);
    for (let i = 0; i + 1 < long.length; i++) {
      const p = long[i], q = long[i + 1], y = low(p.x, p.z);
      set('mid', FIN.steel, col); // the W: three folds, seen from both sides
      const f = [[0.0, 0.72], [-0.06, 0.65], [0.0, 0.57], [-0.06, 0.48], [0.0, 0.41]];
      for (let k = 0; k + 1 < f.length; k++) { const P = (r, j) => [r.x + r.nx * f[j][0], y + f[j][1], r.z + r.nz * f[j][0]]; K.sheet(P(p, k), P(q, k), P(q, k + 1), P(p, k + 1)); }
    }
    railEnds.push([run[0], -1, col, run], [run[n - 1], 1, col, run]);
  }
  /** Once every guard rail stands: its ends, turned down and away with a striped plate. Where two rails meet (the tip between a road and its ramp), or where it would lie across a walk or a carriageway, there is no room for that: a rounded shoe. */
  const railEnds = [];
  function drawRailEnds() {
    for (const [p, d, col, own] of railEnds) {
      const y = low(p.x, p.z), to = (s, u) => ({ x: p.x + p.tx * d * s + p.nx * u, z: p.z + p.tz * d * s + p.nz * u });
      const inWay = [[1.2, 0.1], [1.9, 0.22], [2.6, 0.33], [3.3, 0.45]].some(([s, u]) => { const q = to(s, u); return paths.gap(q.x, q.z) < 0.15 || roads.gap(q.x, q.z) < 0.15; }); // over a walk or a carriageway
      if (inWay || railEnds.some(([q, , , o]) => o !== own && hyp(q.x - p.x, q.z - p.z) < 6)) {
        set('mid', FIN.steel, col); let a = V(p, y + 0.565);
        for (const [f, u] of [[0.16, 0.03], [0.26, 0.1], [0.27, 0.2]]) { const b = [p.x + p.tx * d * f + p.nx * u, y + 0.565, p.z + p.tz * d * f + p.nz * u]; K.beam(a, b, 0.03, 0.31, true); a = b; }
        continue;
      }
      // (over one more post, and with its tip in the ground: an end in the air is no end)
      const m = to(1.2, 0.1), e = to(3.3, 0.45), rise = (q) => { const g = landY(p.x, p.z) - landY(q.x, q.z); return Math.abs(g) > 0.5 ? g : 0; }, yM = y + 0.5 + rise(m), yE = low(e.x, e.z) - 0.17 + rise(e); // (rise: into a wall beside it, not up on to what lies behind)
      set('mid', FIN.steel, col); K.beam([p.x, y + 0.565, p.z], [m.x, yM, m.z], 0.06, 0.31, true); K.beam([m.x, yM, m.z], [e.x, yE, e.z], 0.06, 0.31, true);
      set('mid', FIN.steel, 0x8f9596); K.box([m.x + p.nx * 0.1, yM - 0.2, m.z + p.nz * 0.1], [0.045, 0.31, 0.07], [p.tx, p.tz], 'b');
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
  const paint = (all, w, col) => { K.drape = true; const run = bends(all, 0.04, 8); set('mid', FIN.plain, col); for (let i = 0; i + 1 < run.length; i++) { const p = run[i], q = run[i + 1], y = 0.02 + low(p.x, p.z), a = [p.x - p.nx * w / 2, y, p.z - p.nz * w / 2], b = [p.x + p.nx * w / 2, y, p.z + p.nz * w / 2], c = [q.x + q.nx * w / 2, y, q.z + q.nz * w / 2], d = [q.x - q.nx * w / 2, y, q.z - q.nz * w / 2]; if ((b[0] - a[0]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[0] - a[0]) < 0) K.quad(a, b, c, d); else K.quad(d, c, b, a); } K.drape = false; };

  // ---- the two fast roads ------------------------------------------------------------------------------
  const isPike = (r) => motor(r) && r.w > 14;
  const dug = (x, z, pad = 0) => decks.cut.within(x, z, pad); // in the turnpike's cutting: cutting-draw.js builds what is there
  for (const r of data.roads) {
    if (!motor(r) || r.deck || (r.l ?? 0) < 0) continue;
    const pike = isPike(r), h = r.w / 2;
    for (const side of [-1, 1]) {
      const clear = (x, z, nx, nz, d) => { // nothing else within the strip that a rail needs
        if (onDeck(x, z) || wet(x, z) || inBuilding(x, z) || dug(x, z, 3)) return false;
        return roads.gap(x, z, (o) => o !== r) > d && paths.gap(x, z, null) > 0.35;
      };
      const facing = (x, z, nx, nz) => { for (let d = 0.5; d < 8; d += 0.75) if (roads.gap(x + nx * d, z + nz * d, (o) => o !== r && motor(o)) < 0) return true; return false; };
      // the outer side: a guard rail; towards the other carriageway: one concrete barrier for both
      // the parkway (docs/streets/river.md 3): the green picket fence on the river side, a guard rail on
      // the city side only west of the bridge
      const main = r.k === 'motorway' && !pike;
      for (const run of runs(r.pts, side, h + (main ? RAIL : RAMP_RAIL), main ? 2.4 : 1.9, (x, z, nx, nz) => clear(x, z, nx, nz, 0.5) && !facing(x, z, nx, nz) && rails.gap(x, z) > 0.4 && (!main || nz < 0 || x < -240 || x > 990))) if (run.length > (pike || main ? 4 : 7)) { if (pike) jersey(run); else if (main && run[0].nz < 0 && run[0].x > -760) pickets(run); else guardRail(run, C.teal); }
      if (main) for (const run of runs(r.pts, side, h + 0.02, 2.4, (x, z, nx, nz) => clear(x + nx * 0.2, z + nz * 0.2, nx, nz, 0.15))) if (run.length > 4) kerb(run);
      // between the carriageways: on the parkway one green rail for each, on the turnpike one barrier for both
      if (main) { for (const run of runs(r.pts, side, h + 0.5, 1.9, (x, z, nx, nz) => clear(x, z, nx, nz, 0.4) && facing(x, z, nx, nz))) if (run.length > 4) guardRail(run, C.teal); }
      else for (const run of runs(r.pts, side, h + 0.62, 3, (x, z, nx, nz) => clear(x, z, nx, nz, 0.35) && facing(x, z, nx, nz))) {
        if (medianFree(run)) jersey(run);
      }
      // the edge lines, solid: yellow beside the median, white at the outer kerb (LOOK 2018, 2022)
      for (const run of runs(r.pts, side, h - 0.32, 6, (x, z) => roads.gap(x, z, (o) => o !== r) > 0.1 && !onDeck(x, z) && !dug(x, z))) paint(run, 0.13, facing(run[0].x + run[0].nx, run[0].z + run[0].nz, run[0].nx, run[0].nz) ? C.yellow : C.white);
      // the lane line: 4.4 m dashes every 12.2 m (LOOK 2018; the network's paint leaves the parkway out)
      if (main && side > 0) for (const run of runs(r.pts, 1, 0, 1.1, (x, z) => roads.gap(x, z, (o) => o !== r) > 1.5 && !onDeck(x, z) && !dug(x, z))) for (let i = 1; i + 4 < run.length; i += 11) paint(run.slice(i, i + 5), 0.13, C.white);
      // a fence behind: chain-link on a low wall along the turnpike, on the town side of the parkway
      const back = pike ? 1.35 : 2.3;
      for (const run of runs(r.pts, side, h + back, 3, (x, z, nx, nz) => clear(x, z, nx, nz, 0.4) && !facing(x, z, nx, nz) && rails.gap(x, z) > 0.4 && pike)) if (run.length > 3) fence(run, 1.8, 0.35);
    }
  }
  /** One barrier in each gap: refused where one already stands within 5 m. */
  function medianFree(run) {
    medians ??= [];
    const m = run[run.length >> 1], near = (p) => medians.some((q) => hyp(q.x - p.x, q.z - p.z) < 5.5);
    if (near(m) && near(run[0])) return false;
    medians.push(...run); return true;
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
  // CITY: two signs, 3.7 x 1.7 and 3.0 x 1.7 m, over the city-bound lanes at x 697; a height frame over the ramp
  { const a = zEdge(697, -128, 1), b = zEdge(697, -72, -1); gantry(697, a, b, [[-85.6, 3.7, 1.7, -1], [-90.6, 3.0, 1.7, -1]]); }
  heightBar(-147, zEdge(-147, -182, 1), zEdge(-147, -182, 1) + 7);

  // ---- the noise bank ------------------------------------------------------------------------------------------
  {
    const [[ax, az], [bx, bz]] = BANK.line, L = hyp(bx - ax, bz - az), tx = (bx - ax) / L, tz = (bz - az) / L, P = (s, u) => { const x = ax + tx * s - tz * u, z = az + tz * s + tx * u; return [x, bankY(x, z) + 0.006, z]; };
    set('main', FIN.grass, PALETTE.grass);
    const cos = []; for (let k = 0; k <= 8; k++) cos.push((k / 8) * 2 - 1);
    for (let s = 0; s < L - 0.1; s += 6) for (let k = 0; k < 8; k++) { const s1 = Math.min(L, s + 6), a = P(s, cos[k] * BANK.half), b = P(s, cos[k + 1] * BANK.half), c = P(s1, cos[k + 1] * BANK.half), d = P(s1, cos[k] * BANK.half); K.quad(a, b, c, d); }
  }

  // ---- track: rails, and ties sunk to their tops in a bed of crushed stone ------------------------------------------
  // Where a street or a walk goes across, ties and stone end and the rails sink, over SINK m, until they lie flush in the paving.
  const BED = [[-2.35, 0.006], [-1.6, 0.05], [1.6, 0.05], [2.35, 0.006]], TIE_TOP = 0.068, RAIL_TOP = 0.2, FLUSH = 0.014, SINK = 3; // (across, height)
  function track(r, wide = 0.75) {
    // (down in the cutting the bed is the cutting's floor, whatever passes over it)
    const bed = (x, z) => { const c = decks.cut.bedY(x, z); return c === c ? c : 0; };
    const sunk = (x, z) => dug(x, z) && hidden(x, z) < 14, hidden = (x, z) => { if (decks.cut.open(x, z)) return 0; for (const d of [3, 6, 10, 14]) if (decks.cut.open(x, z, d)) return d; return 99; };
    /** m from the next paving that goes across at (x, z), at most SINK; 0 or less on it. What runs along the track only counts where it lies under the ties. */
    const paved = []; // stretches between two crossings that are too short for a bed of their own
    const loose = (x, z, nx, nz) => {
      for (const p of paved) if (hyp(p.x - x, p.z - z) < 1.6) return 0;
      const across = (s) => { const ex = s[2] - s[0], ez = s[3] - s[1]; return Math.abs(ex * nx + ez * nz) > 0.45 * hyp(ex, ez); };
      return Math.min(SINK, roads.gap(x, z, (o, s) => across(s)) - 2.4, paths.gap(x, z, (o, s) => across(s)) - 0.3, roads.gap(x, z, (o, s) => !across(s)) - 1.3);
    };
    const top = (x, z, p) => { if (dug(x, z)) return bed(x, z) + RAIL_TOP; const l = low(x, z); return l < -0.05 ? l + FLUSH : FLUSH + (RAIL_TOP - FLUSH) * Math.max(0, loose(x, z, p.nx, p.nz)) / SINK; };
    const lies = (x, z) => sunk(x, z) || !dug(x, z) && !(r.l < 0) && !onDeck(x, z), stone = (x, z, nx, nz) => sunk(x, z) || lies(x, z) && low(x, z) > -0.05 && loose(x, z, nx, nz) > 0;
    for (const run of runs(r.pts, 1, 0, 1.5, (x, z, nx, nz) => lies(x, z) && loose(x, z, nx, nz) > 0, true)) if (run.length < 7) paved.push(...run);
    for (const side of [-1, 1]) for (const all of runs(r.pts, side, wide, 1.5, lies, true)) for (let i = 0, run = bendsIn(all, top, 0.02, 26); i + 1 < run.length; i++) {
      const p = run[i], q = run[i + 1], ya = top(p.x, p.z, p), yb = top(q.x, q.z, q), P = (o, u, h, v = 0) => [o.x + o.nx * u * side, h, o.z + o.nz * u * side, v];
      if (hyp(q.x - p.x, q.z - p.z) > 60) continue;
      const face = (u0, h0, u1, h1, v = 0) => K.quad(P(p, u0, ya + h0, -v), P(p, u1, ya + h1, v), P(q, u1, yb + h1, v), P(q, u0, yb + h0, -v));
      set('mid', FIN.rail, 0x6b4d3c); face(-0.036, -0.15, -0.036, 0); face(0.036, 0, 0.036, -0.15);
      K.col = C.railHead; face(-0.036, 0, 0.036, 0, 0.18);
      set('close', FIN.rail, 0x5d4434); face(-0.075, -0.125, -0.036, -0.1); face(0.036, -0.1, 0.075, -0.125); // its foot
    }
    const fall = (p) => dug(p.x, p.z) ? 0 : top(p.x, p.z, p) - RAIL_TOP; // how far the track has sunk here
    for (const all of runs(r.pts, 1, 0, 1.5, stone, true)) for (let i = 0, run = bendsIn(all, (x, z, p) => bed(x, z) + fall(p), 0.05, 24); i + 1 < run.length; i++) {
      const p = run[i], q = run[i + 1], P = (o, [u, h]) => [o.x + o.nx * u, bed(o.x, o.z) + Math.max(0.006, h + fall(o) * 0.3), o.z + o.nz * u, u / 10];
      set('mid', FIN.bed, C.ballast); for (let k = 0; k < 3; k++) K.quad(P(p, BED[k]), P(p, BED[k + 1]), P(q, BED[k + 1]), P(q, BED[k]));
    }
    for (const run of runs(r.pts, 1, 0, 0.62, stone)) if (run.length > 7) for (const p of run) { // (not three by themselves)
      const sink = fall(p); if (sink < -0.09) continue; // (under the stone)
      const j = hash(p.x * 3.7 + p.z), b = [p.x + p.nx * (j - 0.5) * 0.08, bed(p.x, p.z) + TIE_TOP + sink - 0.03, p.z + p.nz * (j - 0.5) * 0.08], h = [0.115, 0.03, 1.24 + j * 0.06]; K.fin = FIN.wood; K.col = j > 0.5 ? C.tie : 0x65584a;
      K.tier = 'mid'; K.box(b, h, [p.tx, p.tz], 'bfklr'); K.tier = 'close'; K.box(b, h, [p.tx, p.tz], 'bt');
    }
  }
  const own = identifyBBranch(data).ids; // (the trolley line draws its own: a second track here lay like a lid over its ramp)
  // (-800: with the siding that goes on into the western yard; without it the rails stopped dead beside the street)
  const nearCampus = (r) => { const p = r.pts; for (let i = 0; i < p.length; i += 2) if (p[i] > -800 && p[i] < 1400) return true; return false; };
  // a scrap of siding beside the cutting that joins no other track is not laid: rails that begin and end in the paving
  const reach = (r) => {
    const all = new Set([r]); let sum = 0;
    for (const o of all) { const p = o.pts; for (let i = 0; i + 3 < p.length; i += 2) sum += hyp(p[i + 2] - p[i], p[i + 3] - p[i + 1]); for (const q of data.rails) if (!all.has(q) && [0, p.length - 2].some((i) => q.pts.some((x, k) => k % 2 === 0 && hyp(x - p[i], q.pts[k + 1] - p[i + 1]) < 3) || [0, q.pts.length - 2].some((k) => hyp(q.pts[k] - p[i], q.pts[k + 1] - p[i + 1]) < 3))) all.add(q); }
    return sum;
  };
  data.rails.forEach((r, i) => { if (r.track && !own.has(i) && nearCampus(r) && reach(r) > 100) track(r); });
  // from the freight bridge to the line it belongs to, across the road between them (the map leaves that piece out)
  for (const l of decks.legs) if (l.kind === 'rail') for (const p of [l.st[0], l.st[l.st.length - 1]]) {
    let best = 45, to = null; for (const r of data.rails) if (r.track) for (const i of [0, r.pts.length - 2]) { const d = hyp(r.pts[i] - p.x, r.pts[i + 1] - p.z); if (d < best) { best = d; to = [r.pts[i], r.pts[i + 1]]; } }
    if (to && best > 3) track({ pts: [p.x, p.z, ...to] });
  }

  // ---- the tram line in Beacon Street: poles between the tracks, wires, two low platforms -----------------------------
  if (way(data, 't39')?.track) {
    const line = []; for (const { pts } of ['t39', 't41', 't42'].map((id) => way(data, id))) for (let k = 0; k < pts.length; k += 2) { const q = [pts[k], pts[k + 1]], l = line[line.length - 1]; if (!l || hyp(l[0] - q[0], l[1] - q[1]) > 0.5) line.push(q); }
    // the middle between both tracks: half the distance to the second one, on its side
    const other = new Near(); for (const id of ['t40', 't43']) other.add(way(data, id).pts, 0, id);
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
  }

  // ---- along the river path --------------------------------------------------------------------------------------------
  const river = data.paths.filter((p) => p.k === 'c' && p.w >= 4 && !p.deck && p.pts[1] < -80);
  K.drape = true; // (all of it lies on the ground)
  for (const p of river) {
    // the edge walked bare: ragged strips of earth between asphalt and grass
    for (const side of [-1, 1]) for (const run of runs(p.pts, side, p.w / 2, 1.6, (x, z, nx, nz) => paths.gap(x + nx * 0.3, z + nz * 0.3, (o) => o !== p) > 0.2 && roads.gap(x, z) > 0.6 && !onDeck(x, z) && !wet(x, z))) for (let i = 0; i + 1 < run.length; i++) {
      const a = run[i], b = run[i + 1], w = (q) => 0.1 + 0.62 * hash(Math.round(q.x * 1.3) + Math.round(q.z) * 7.7) ** 1.6, q = [V(a, 0.007), [a.x + a.nx * w(a), 0.007, a.z + a.nz * w(a)], [b.x + b.nx * w(b), 0.007, b.z + b.nz * w(b)], V(b, 0.007)];
      set('mid', FIN.ballast, 0xa4957a); if (side > 0) K.quad(...q); else K.quad(q[3], q[2], q[1], q[0]);
    }
    // one yellow dashed line down the middle: 0.9 m, every 3.65 m (LOOK 2025); not over a street and its walks
    for (const run of runs(p.pts, 1, 0, 0.45, (x, z, nx, nz) => !onDeck(x, z) && !wet(x, z) && roads.gap(x, z, (o, s) => Math.abs((s[2] - s[0]) * nx + (s[3] - s[1]) * nz) > 0.45 * hyp(s[2] - s[0], s[3] - s[1])) > 2.6)) for (let i = 0; i + 2 < run.length; i += 8) { const a = run[i], b = run[i + 2], P = (q, u) => [q.x + q.nx * u, 0.012, q.z + q.nz * u]; set('mid', FIN.plain, 0xd2ab45); K.quad(P(a, -0.05), P(a, 0.05), P(b, 0.05), P(b, -0.05)); }
  }
  K.drape = false;
  // MAP: the benches, green timber, facing the river; the bin, the fountain, the map boards (blank)
  for (const [x, z] of BENCHES) bench({ x, z, nx: 0, nz: -1, tx: 1, tz: 0 });
  for (const [x, z] of RIVER_BINS) bin({ x, z });
  for (const [x, z] of RIVER_FOUNTAINS) fountain({ x, z });
  for (const [x, z] of [[-149.1, -214.9], [543.5, -131.5]]) { set('mid', FIN.steel, 0x3b4a43); for (const e of [-0.8, 0.8]) K.box([x + e, 0.95, z], [0.05, 0.95, 0.05], [1, 0], 'b'); K.box([x, 1.35, z], [0.75, 0.5, 0.05], [1, 0]); K.fin = FIN.plain; K.col = 0xd9d6c8; K.box([x, 1.35, z], [0.68, 0.43, 0.056], [1, 0]); post({ x, z }, 0.8, 1.8); }
  // the foot of the chapel stair: two short timber rails (LOOK); the exercise place: bars
  for (const [x0, z0, x1, z1] of [[74.2, -176.9, 76.2, -177.05], [74.2, -179.5, 77.1, -179.35]]) { set('mid', FIN.wood, 0x9b9486); K.beam([x0, 0.44, z0], [x1, 0.44, z1], 0.14, 0.14, true); for (const [x, z] of [[x0 + 0.2, z0], [x1 - 0.2, z1]]) K.box([x, 0.2, z], [0.09, 0.22, 0.09], [1, 0], 'b'); walls.push({ ax: x0, az: z0, bx: x1, bz: z1, base: -1, top: 0.5, name: 'timber rail' }); }
  for (const [x, z, h] of [[613.5, -134.5, 2.2], [634.3, -139, 1.1], [640, -137.2, 1.4], [646.9, -141.9, 2.4]]) { set('mid', FIN.steel, 0x4d6a60); for (const e of [-0.7, 0.7]) K.tube([x + e, 0, z], [x + e, h, z], 0.05, 6); K.beam([x - 0.7, h, z], [x + 0.7, h, z], 0.05, 0.05); post({ x, z }, 0.7, h); }
  for (const [x, z] of RIVER_TABLES) picnic(x, z);
  // painted warnings of October 2025: SLOW in a triangle, LOOK in a box (READ, LOOK): plain words
  warn(-211, -217, 1, 'SLOW'); warn(-245.8, -220.2, 1, 'SLOW'); warn(73.5, -176.4, 1, 'LOOK'); warn(556, -130.6, -1, 'LOOK');

  // ---- the lawn: chairs left about, a boulder, a white steel arch (LOOK 2023, MAP) ---------------------------
  [[150, -106.5, 0.3], [151.6, -107.4, -0.4], [153, -106, 0.9], [176, -113.4, 0.1], [177.7, -112.8, -0.6], [204, -110.6, 0.5], [205.5, -111.6, 0.1], [221, -109, -0.3], [131.5, -107.6, 0.2], [133.2, -108.1, -0.5]].forEach(([x, z, a], i) => { if (roads.gap(x, z) > 0.4 && !inBuilding(x, z)) chair(x, z, a, [0xb8433a, 0xd9b03c, 0xe6e4dc, 0x2f3234, 0x3c8a86][i % 5]); });
  { const [x, z] = [163, -114.6]; set('mid', FIN.stone, 0xb8b2a4); K.lathe(x, bankY(x, z), z, [[0.62, -0.1], [0.66, 0.3], [0.48, 0.68], [0.2, 0.84], [0, 0.86]], 7); post({ x, z }, 0.55, 0.8); }
  { const [x, z] = [112.5, -129.2], y = bankY(x, z); set('main', FIN.plain, 0xe9e9e4); let o = null; for (let k = 0; k <= 10; k++) { const a = (k / 10) * Math.PI, q = [x - Math.cos(a) * 1.9, y - 0.1 + Math.sin(a) * 2.7, z + Math.sin(a * 2) * 0.25]; if (o) K.beam(o, q, 0.24, 0.24); o = q; } for (const e of [-1.9, 1.9]) post({ x: x + e, z }, 0.15, 3); }

  function picnic(x, z) { const y = bankY(x, z); set('mid', FIN.wood, 0x4f6b55); K.box([x, y + 0.74, z], [0.9, 0.03, 0.38], [1, 0]); for (const e of [-0.65, 0.65]) { K.box([x, y + 0.44, z + e], [0.9, 0.025, 0.14], [1, 0]); K.beam([x + e, y, z - 0.6], [x + e, y + 0.72, z + 0.1], 0.08, 0.05); K.beam([x + e, y, z + 0.6], [x + e, y + 0.72, z - 0.1], 0.08, 0.05); } walls.push({ ax: x - 0.8, az: z, bx: x + 0.8, bz: z, base: -1, top: 0.8, name: 'table' }); }
  function chair(x, z, a, col) { const y = bankY(x, z), c = Math.cos(a), s = Math.sin(a), P = (u, h, v) => [x + c * u - s * v, y + h, z + s * u + c * v]; set('mid', FIN.wood, col); K.beam(P(0, 0.36, -0.32), P(0, 0.22, 0.28), 0.54, 0.03, true); K.beam(P(0, 0.2, 0.26), P(0, 0.98, 0.62), 0.54, 0.03, true); for (const e of [-0.33, 0.33]) { K.beam(P(e, 0, -0.34), P(e, 0.54, -0.34), 0.06, 0.06); K.beam(P(e, 0.55, -0.42), P(e, 0.55, 0.42), 0.12, 0.03); } }
  function warn(x, z, d, word) { // white on the asphalt, read coming along +x (d 1) or -x
    let tx = 1, tz = 0, bd = 9; for (const p of river) for (let i = 0; i + 3 < p.pts.length; i += 2) { const ex = p.pts[i + 2] - p.pts[i], ez = p.pts[i + 3] - p.pts[i + 1], L = hyp(ex, ez), t = Math.max(0, Math.min(1, ((x - p.pts[i]) * ex + (z - p.pts[i + 1]) * ez) / (L * L))), e = hyp(p.pts[i] + ex * t - x, p.pts[i + 1] + ez * t - z); if (e < bd) { bd = e; const g = Math.sign(ex) || 1; tx = (ex / L) * g * d; tz = (ez / L) * g * d; } }
    const rx = -tz, rz = tx, P = (u, v) => [x + rx * u + tx * v, 0.013, z + rz * u + tz * v]; // u right, v ahead
    set('close', FIN.plain, 0xe6e5de); K.drape = true;
    const bar = (a, b, w) => { const L = hyp(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / L) * w / 2, ny = ((b[0] - a[0]) / L) * w / 2; K.quad(P(a[0] + nx, a[1] + ny), P(a[0] - nx, a[1] - ny), P(b[0] - nx, b[1] - ny), P(b[0] + nx, b[1] + ny)); };
    const G = { S: [[1, 1, 0, 1], [0, 1, 0, 0.5], [0, 0.5, 1, 0.5], [1, 0.5, 1, 0], [1, 0, 0, 0]], L: [[0, 1, 0, 0], [0, 0, 1, 0]], O: [[0, 0, 0, 1], [0, 1, 1, 1], [1, 1, 1, 0], [1, 0, 0, 0]], W: [[0, 1, 0.25, 0], [0.25, 0, 0.5, 0.7], [0.5, 0.7, 0.75, 0], [0.75, 0, 1, 1]], K: [[0, 0, 0, 1], [0, 0.45, 1, 1], [0.35, 0.6, 1, 0]] };
    const text = (v, h, w) => [...word].forEach((c, i) => { const u = (i - 2) * w * 1.35 + w * 0.17; for (const [a, b, e, f] of G[c]) bar([u + a * w, v + b * h], [u + e * w, v + f * h], 0.055); });
    if (word === 'SLOW') { bar([-0.74, 1.2], [0.74, 1.2], 0.09); bar([0.74, 1.2], [0, -0.1], 0.09); bar([0, -0.1], [-0.74, 1.2], 0.09); text(0.8, 0.26, 0.19); bar([0, 0.68], [0, 0.36], 0.09); bar([0, 0.28], [0, 0.19], 0.09); }
    else { bar([-0.76, 0], [0.76, 0], 0.07); bar([-0.76, 0.7], [0.76, 0.7], 0.07); bar([-0.76, 0], [-0.76, 0.7], 0.07); bar([0.76, 0], [0.76, 0.7], 0.07); text(0.32, 0.26, 0.2); bar([-0.5, 0.16], [0.5, 0.16], 0.05); for (const e of [-1, 1]) { bar([e * 0.5, 0.16], [e * 0.38, 0.24], 0.05); bar([e * 0.5, 0.16], [e * 0.38, 0.08], 0.05); } }
    K.drape = false;
  }
  // bollards where the bridges' stairs and the boathouse's apron meet the path
  for (const [x, z, tx, tz, n] of [[-249.2, -234, 0.95, 0.3, 3], [-306.2, -240.4, -0.4, -0.9, 0], [76, -180.2, 1, 0, 0]]) for (let i = 0; i < n; i++) bollard(x + tx * (i - (n - 1) / 2) * 1.45, z + tz * (i - (n - 1) / 2) * 1.45);

  function bench(q) { // MAP timber slats on two iron frames, back to the road, face to the water (-n is the path)
    const ax = [q.tx, q.tz], P = (s, y, u) => [q.x + q.tx * s + q.nx * u, y, q.z + q.tz * s + q.nz * u];
    set('mid', FIN.wood, 0x4b6652); for (const [y, u] of [[0.45, -0.18], [0.45, 0.0], [0.45, 0.18]]) K.box(P(0, y, u), [0.9, 0.02, 0.075], ax);
    for (const y of [0.62, 0.8]) K.box(P(0, y, -0.28 - (y - 0.6) * 0.2), [0.9, 0.065, 0.018], ax);
    set('close', FIN.steel, 0x2e3331); for (const s of [-0.75, 0.75]) { K.beam(P(s, 0, 0.2), P(s, 0.64, 0.2), 0.05, 0.05); K.beam(P(s, 0, -0.26), P(s, 0.88, -0.36), 0.05, 0.05); K.beam(P(s, 0.42, -0.27), P(s, 0.42, 0.22), 0.05, 0.04); K.beam(P(s, 0.64, -0.3), P(s, 0.64, 0.2), 0.05, 0.03); }
    set('mid', FIN.concrete, 0xb9b4a8); K.box(P(0, 0.0, 0), [1.15, 0.012, 0.5], ax, 'b');
    walls.push({ ax: P(-0.9, 0, 0)[0], az: P(-0.9, 0, 0)[2], bx: P(0.9, 0, 0)[0], bz: P(0.9, 0, 0)[2], base: -1, top: 0.85, name: 'bench' });
  }
  function post(q, r, top) { walls.push({ ax: q.x - r, az: q.z, bx: q.x + r, bz: q.z, base: -1, top, name: 'post' }); }
  function bin(q) { set('mid', FIN.steel, 0x33433b); K.lathe(q.x, 0, q.z, [[0.25, 0.04], [0.29, 0.1], [0.3, 0.82], [0.32, 0.86], [0.24, 0.98], [0.14, 1.0]], 9); K.col = 0x151716; K.lathe(q.x, 0.99, q.z, [[0.14, 0.004], [0, 0.0041]], 9); post(q, 0.2, 0.95); }
  function fountain(q) { set('mid', FIN.concrete, 0xa7a49b); K.lathe(q.x, 0, q.z, [[0.2, 0], [0.17, 0.12], [0.15, 0.78], [0.25, 0.88], [0.26, 0.95], [0.2, 0.95], [0.16, 0.9], [0, 0.89]], 9); K.fin = FIN.steel; K.col = 0xb7bbbb; K.beam([q.x + 0.15, 0.93, q.z], [q.x + 0.1, 1.02, q.z], 0.035, 0.035, true); post(q, 0.18, 0.95); }
  function bollard(x, z) { set('mid', FIN.concrete, 0x9b9a94); K.lathe(x, 0, z, [[0.12, 0], [0.11, 0.78], [0.08, 0.86], [0, 0.9]], 8); post({ x, z }, 0.1, 0.9); }

  // ---- lamps along the parkway: on the median side of nothing, behind the outer guard rails ------------------------------
  for (const r of data.roads) if (r.k === 'motorway' && !isPike(r) && !r.deck && !r.l) for (const run of runs(r.pts, 1, r.w / 2 + 1.35, 1, (x, z, nx, nz) => roads.gap(x, z) > 0.8 && paths.gap(x, z) > 0.4 && !onDeck(x, z) && decks.over(x, z) > 20 && !wet(x, z) && nz !== 0)) for (let i = 14; i < run.length - 6; i += 42) { const q = run[i]; if (lamps.some((l) => hyp(l.x - q.x, l.z - q.z) < 26)) continue; lamps.push({ x: q.x, z: q.z, kind: 0, cls: 'trunk', dx: -q.nx, dz: -q.nz, ax: q.tx, az: q.tz, layer: 0 }); }

  drawRailEnds();
  K.lift = null;
  return { walls, lamps };
}

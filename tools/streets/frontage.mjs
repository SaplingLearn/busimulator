// The ground between the public walk and the houses, for the parts that plant it: front_gardens, hedges, beds,
// ivy_weeds, drifts. Nothing is typed in: the strip begins where the drawn walk ends and stops at what the
// building models draw low down (walls, bays, stoops, the kerbs of railed areas), and it is left open in front
// of every door the models have.
//
//   const F = frontage(S)         made once for each S
//   F.doors    [{ x, z, nx, nz, w, sill }]   door leaves of the models, tops of their stoops and what the generator noted as a way in
//              (doors of any material, roller doors, docks: tools/interiors/facades.json), the normal pointing out
//   F.areas    [{ x, z, h, w, d }]           floors of the railed areas in front of row houses (7 cm up)
//   F.hit(x, z, nx, nz, max)                 metres to the first low piece of a building, or max
//   F.blocked(x, z, r)                       a low piece of a building within r
//   F.beds     [{ kerb, cols: [{ s, x, z, nx, nz, d1 }], d0, len, depth, osm, row, open: [left, right], seed }]
//              x, z on the kerb line; the bed lies between d0 and d1 metres behind it
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { ROOT } from './site.mjs';
import { readGlbTriangles } from '../../src/collision.js';
import { decodeDetail } from '../../src/buildings.js';

export const FRONT = {
  step: 0.5,        // m between the columns a frontage is read in
  walk: 2.75,       // m behind the kerb that always stay free (two concrete panels, baystate.md section 2)
  pair: 1.5,        // m from the line people walk to the edge of a bed, where there is room
  deep: 6.4,        // m: the deepest bed; behind it the ground stays as it is (2 to 4 m in the study; the drawn houses stand farther back)
  reach: 13,        // m: a building farther behind the kerb has no front garden
  thin: 0.6,        // m: narrower strips are left alone
  short: 1.3,       // m: shorter ones too
  door: 1.15,       // m each side of a door's middle that stay open, at least
};
const LOW = 0.03, HIGH = 1.5;      // m: the slab in which a piece of a building counts
const DOOR = /door|leaf|leaves/i, NOT_DOOR = /frame|glass_dark/i, PLANT = /shrub|vine|grass|seat_green/i;
const CLASSES = new Set(['residential', 'tertiary', 'secondary', 'unclassified', 'living_street']);

const made = new WeakMap();
export function frontage(S) { let f = made.get(S); if (!f) made.set(S, (f = read(S))); return f; }

/** The ways into the buildings as their generator noted them; before it did, their doors. */
function noted() {
  const [head, ...rows] = fs.readFileSync(path.join(ROOT, 'tools/interiors/facades.json'), 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
  return head.ways ?? rows.flatMap((b) => b.doors.filter((d) => d[5] < 1.9).map((d) => d.slice(0, 6)));
}

/** Every low triangle of the building models, by material. */
function pieces() {
  const glb = fs.readFileSync(path.join(ROOT, 'public/models/buildings-charles-river.glb')), names = [];
  const j = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString());
  for (const nd of j.nodes ?? []) if (nd.mesh !== undefined && nd.name !== 'detail') for (const p of j.meshes[nd.mesh].primitives) {
    if ((p.mode ?? 4) !== 4 || p.indices === undefined || j.accessors[p.attributes.POSITION].componentType !== 5126) continue;
    names.push(j.materials?.[p.material]?.name ?? '');
  }
  const out = readGlbTriangles(glb).map((p, i) => ({ name: names[i] ?? '', pos: p.pos, idx: p.idx }));
  const file = path.join(ROOT, 'public/models/buildings-charles-river-detail.bin');
  if (fs.existsSync(file)) {
    let b = fs.readFileSync(file); if (b[0] === 0x1f) b = gunzipSync(b);
    for (const m of decodeDetail(new Uint8Array(b), null).children) out.push({ name: m.name.replace(/^detail-/, ''), pos: m.geometry.attributes.position.array, idx: m.geometry.index.array });
  }
  return out;
}

function read(S) {
  const C = 2, segs = new Map(), key = (i, j) => i * 100003 + j, faces = [], floors = [];
  const seen = new Set();
  const seg = (ax, az, bx, bz) => {
    if (Math.abs(ax - bx) + Math.abs(az - bz) < 0.01) return;
    const q = (v) => Math.round(v * 50), a = q(ax) * 1e6 + q(az), b = q(bx) * 1e6 + q(bz), k = a < b ? a * 7 + b * 13 : b * 7 + a * 13; // (the same edge twice, at two heights)
    if (seen.has(k)) return; seen.add(k);
    const s = [ax, az, bx, bz];
    for (let i = Math.floor(Math.min(ax, bx) / C); i <= Math.floor(Math.max(ax, bx) / C); i++) for (let l = Math.floor(Math.min(az, bz) / C); l <= Math.floor(Math.max(az, bz) / C); l++) { const c = key(i, l), t = segs.get(c); if (t) t.push(s); else segs.set(c, [s]); }
  };
  for (const { name, pos, idx } of pieces()) {
    const door = DOOR.test(name) && !NOT_DOOR.test(name), floor = name === 'row_area';
    if (PLANT.test(name)) continue;
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ya = pos[a + 1], yb = pos[b + 1], yc = pos[c + 1], lo = Math.min(ya, yb, yc), hi = Math.max(ya, yb, yc);
      if (lo > 1.75) continue;
      if (!floor && !door && (lo > HIGH || hi < LOW + 0.05)) continue;
      const P = [[pos[a], pos[a + 2]], [pos[b], pos[b + 2]], [pos[c], pos[c + 2]]];
      if (floor) { floors.push(P); continue; }
      if (door && hi - lo > 0.9) {
        const ux = pos[b] - pos[a], uy = yb - ya, uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = yc - ya, vz = pos[c + 2] - pos[a + 2], nx = uy * vz - uz * vy, nz = ux * vy - uy * vx, l = Math.hypot(nx, nz);
        if (l > 1e-6) faces.push({ x: (P[0][0] + P[1][0] + P[2][0]) / 3, z: (P[0][1] + P[1][1] + P[2][1]) / 3, nx: nx / l, nz: nz / l, P, lo, hi });
      }
      if (lo > HIGH || hi < LOW + 0.05) continue;
      for (let k = 0; k < 3; k++) seg(...P[k], ...P[(k + 1) % 3]);
    }
  }
  const near = (x, z, r, fn) => { for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++) for (let l = Math.floor((z - r) / C); l <= Math.floor((z + r) / C); l++) for (const s of segs.get(key(i, l)) ?? []) if (fn(s)) return true; return false; };
  const F = {};
  F.blocked = (x, z, r) => near(x, z, r, (s) => { const dx = s[2] - s[0], dz = s[3] - s[1], L = dx * dx + dz * dz; let t = L ? ((x - s[0]) * dx + (z - s[1]) * dz) / L : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(s[0] + dx * t - x, s[1] + dz * t - z) < r; });
  F.hit = (x, z, nx, nz, max) => { // square by square along the line
    let i = Math.floor(x / C), l = Math.floor(z / C), best = max;
    const si = nx > 0 ? 1 : -1, sl = nz > 0 ? 1 : -1, di = Math.abs(C / nx), dl = Math.abs(C / nz);
    let ti = nx === 0 ? Infinity : ((nx > 0 ? i + 1 : i) * C - x) / nx, tl = nz === 0 ? Infinity : ((nz > 0 ? l + 1 : l) * C - z) / nz, t = 0;
    while (t < best) {
      const list = segs.get(key(i, l));
      if (list) for (const s of list) {
        const ex = s[2] - s[0], ez = s[3] - s[1], D = nx * ez - nz * ex; if (D > -1e-9 && D < 1e-9) continue;
        const wx = s[0] - x, wz = s[1] - z, d = (wx * ez - wz * ex) / D; if (d < -0.01 || d >= best) continue;
        const u = (wx * nz - wz * nx) / D; if (u > -0.01 && u < 1.01) best = d;
      }
      if (ti < tl) { t = ti; ti += di; i += si; } else { t = tl; tl += dl; l += sl; }
    }
    return Math.max(0, best);
  };
  F.doors = doorways(faces, S);
  // a stoop without a leaf among those (another material, one of many small panes): its steps say where the door is
  for (const f of S.collision.flights) if (!F.doors.some((d) => Math.hypot(d.x - f.x, d.z - f.z) < Math.max(1.3, f.w / 2))) F.doors.push({ x: f.x, z: f.z, nx: f.nx, nz: f.nz, w: f.w, sill: f.y });
  for (const [x, y, nx, ny, half, foot] of noted()) { // (y: north)
    const d = F.doors.find((q) => Math.hypot(q.x - x, q.z + y) < Math.max(0.8, Math.min(q.w / 2, half)));
    if (d) d.w = Math.max(d.w, 2 * half); else F.doors.push({ x, z: -y, nx, nz: -ny, w: 2 * half, sill: foot, gate: half > 1.4 });
  }
  for (const d of F.doors) d.plain = d.gate || S.backdrop.has(S.buildingAt(d.x - d.nx * 0.6, d.z - d.nz * 0.6)); // a background house or a roller door: nothing beside it
  F.areas = joinFloors(floors);
  F.beds = frontBeds(S, F);
  return F;
}

/** The leaves of one doorway joined (as tools/robot/drawn.mjs), the normal turned outdoors. */
function doorways(faces, S) {
  const doors = [], grid = new Map(), k = (x, z) => Math.floor(x / 2) * 100003 + Math.floor(z / 2);
  for (const f of faces) {
    let d = null;
    for (let i = -1; i <= 1 && !d; i++) for (let j = -1; j <= 1 && !d; j++) d = (grid.get(k(f.x + i * 2, f.z + j * 2)) ?? []).find((e) => Math.abs(e.nx * f.nx + e.nz * f.nz) > 0.9 && Math.hypot(e.x - f.x, e.z - f.z) < 1.3) ?? null;
    if (!d) { d = { x: f.x, z: f.z, nx: f.nx, nz: f.nz, lo: Infinity, hi: -Infinity, pts: [] }; doors.push(d); const c = k(f.x, f.z); if (grid.has(c)) grid.get(c).push(d); else grid.set(c, [d]); }
    d.lo = Math.min(d.lo, f.lo); d.hi = Math.max(d.hi, f.hi); d.pts.push(...f.P);
  }
  const out = [];
  for (const d of doors) {
    if (d.hi - d.lo < 1.7 || d.hi - d.lo > 5) continue;
    let lo = Infinity, hi = -Infinity; for (const p of d.pts) { const s = -(p[0] - d.x) * d.nz + (p[1] - d.z) * d.nx; lo = Math.min(lo, s); hi = Math.max(hi, s); }
    if (hi - lo < 0.5) continue;
    let room = 0; for (let t = 0.5; t <= 5; t += 0.5) room += (S.buildingAt(d.x + d.nx * t, d.z + d.nz * t) ? 0 : 1) - (S.buildingAt(d.x - d.nx * t, d.z - d.nz * t) ? 0 : 1);
    const s = room >= 0 ? 1 : -1, m = (lo + hi) / 2;
    out.push({ x: d.x - d.nz * m, z: d.z + d.nx * m, nx: d.nx * s, nz: d.nz * s, w: hi - lo, sill: d.lo });
  }
  return out;
}

/** Pairs of triangles that make the rectangle of one railed area. */
function joinFloors(tris) {
  const out = [], used = new Uint8Array(tris.length);
  const same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.02;
  for (let i = 0; i < tris.length; i++) {
    if (used[i]) continue; used[i] = 1;
    let pts = [...tris[i]];
    for (let j = i + 1; j < Math.min(tris.length, i + 6); j++) if (!used[j] && tris[j].filter((p) => tris[i].some((q) => same(p, q))).length === 2) { used[j] = 1; pts.push(...tris[j]); break; }
    // its long side, and its box along that
    let L = -1, ux = 1, uz = 0;
    for (let k = 0; k < 3; k++) { const p = tris[i][k], q = tris[i][(k + 1) % 3], l = Math.hypot(q[0] - p[0], q[1] - p[1]); const other = tris[i][(k + 2) % 3], c = ((other[0] - p[0]) * (q[0] - p[0]) + (other[1] - p[1]) * (q[1] - p[1])) / (l * l || 1); if ((Math.abs(c) < 0.03 || Math.abs(c - 1) < 0.03) && l > L) { L = l; ux = (q[0] - p[0]) / l; uz = (q[1] - p[1]) / l; } }
    if (L < 0) continue;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x, z] of pts) { const u = x * ux + z * uz, v = -x * uz + z * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const u = (u0 + u1) / 2, v = (v0 + v1) / 2;
    out.push({ x: u * ux - v * uz, z: u * uz + v * ux, h: Math.atan2(-uz, ux), w: u1 - u0, d: v1 - v0 });
  }
  return out;
}

const PAVED = new Set(['sidewalk', 'path', 'cycletrack', 'plaza']);
/** Brick or paving runs up to these walls, no garden or hedge: the arena and the recreation center (src/arena-plaza.js), Student Village I (src/stuvi-grounds.js);
 *  Cummington Mall 24, 30-38, 44 and 48 in the photographs (refs/survey/com-cummington-as-built.md); the Photonics
 *  Center, brick up to its ramp and steps (refs/survey/photonics-as-built.md). */
const PAVED_TO_THE_WALL = new Set(['way/102384832', 'way/102385045', 'way/697017104', 'way/697017103', 'way/697017102', 'way/29825269', 'way/29927783', 'way/29581513',
  'way/221299025', 'way/221299026', 'way/1189269258', 'way/29680807', 'way/316156068']);  // ... 64, 96-100, 110-112 and 111 (refs/survey/mall-warren-back-as-built.md)
/** The kerb at the arena's south-west corner, where the statue's bed is met before the building. */
const statueCorner = (x, z) => x > -902 && x < -880 && z > -215 && z < -170;
/** The kerb before the Castle's garden gate (tools/closeup/castle.py): the pavement runs up to it. */
const castleGate = (x, z) => x > 317 && x < 326 && z > -83 && z < -75;
function frontBeds(S, F) {
  const beds = [], { step, walk, deep, reach, thin, short } = FRONT;
  // what stands about: its surroundings stay free
  const things = new Map(), C = 4, k = (x, z) => Math.floor(x / C) * 100003 + Math.floor(z / C);
  const put = (x, z, r, d = null) => { const e = { x, z, r, d }, c = k(x, z); if (things.has(c)) things.get(c).push(e); else things.set(c, [e]); };
  for (const f of S.furniture) if (f.t !== 'bladeLamp') { const s = S.furnitureSize(f.t); put(f.x, f.z, (s ? Math.hypot(s[0], s[1]) : 0.2) + 0.35); }
  for (const l of [S.places.benches, S.places.racks, S.places.docks]) for (const b of l ?? []) put(b.x, b.z, 1.3);
  for (const l of S.lamps) put(l.x, l.z, 0.35);
  { const { n, x, z } = S.places.spots; for (let i = 0; i < n; i++) put(x[i], z[i], 0.6); } // where people wait and stand: a queue at a stop is not in the ivy
  for (const t of S.trees) if (t.pit !== 'none') put(t.x, t.z, 1.15); // its pit
  const doorAt = new Map(); for (const d of F.doors) { const c = k(d.x, d.z); if (doorAt.has(c)) doorAt.get(c).push(d); else doorAt.set(c, [d]); }
  const around = (map, x, z, r, fn) => { for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++) for (let j = Math.floor((z - r) / C); j <= Math.floor((z + r) / C); j++) for (const e of map.get(i * 100003 + j) ?? []) if (fn(e)) return e; return null; };
  // the lines people walk: nothing is planted over them
  const W = S.net.walk, lines = new Map();
  W.edges.forEach((e) => {
    const a = W.nodes[e.a], b = W.nodes[e.b], n = Math.max(1, Math.ceil(e.length / 2));
    for (let i = 0; i <= n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n, c = k(x, z); if (lines.has(c)) lines.get(c).push({ x, z, a, b }); else lines.set(c, [{ x, z, a, b }]); }
  });
  const onLine = (x, z, r) => !!around(lines, x, z, r + 1.1, ({ a, b }) => { const dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L)); return Math.hypot(a.x + dx * t - x, a.z + dz * t - z) < r; });
  F.onWalkLine = onLine;
  const areaAt = new Map(); for (const a of F.areas) { const c = k(a.x, a.z); if (areaAt.has(c)) areaAt.get(c).push(a); else areaAt.set(c, [a]); }

  for (const kerb of S.kerbs) {
    if (kerb.layer !== 0 || kerb.length < 4 || kerb.kind !== 'street') continue;
    const row = !CLASSES.has(kerb.cls); if (row && kerb.cls !== 'primary') continue;
    let run = [];
    const flush = () => { finish(run); run = []; };
    const finish = (cols) => {
      while (cols.length && cols[cols.length - 1].d1 - cols[cols.length - 1].d0 < thin) cols.pop();
      if ((cols.length - 1) * step < short) return;
      const d0 = Math.max(...cols.map((c) => c.d0)); let q = cols.filter((c) => c.d1 - d0 >= thin * 0.7);
      if (q.length !== cols.length) { // the walk's edge wanders: keep the longest unbroken part
        let best = [], cur = []; for (const c of cols) { if (c.d1 - d0 >= thin * 0.7) cur.push(c); else { if (cur.length > best.length) best = cur; cur = []; } } q = cur.length > best.length ? cur : best;
        if ((q.length - 1) * step < short) return;
      }
      const m = q[q.length >> 1], len = (q.length - 1) * step, depth = q.reduce((t, c) => t + c.d1 - d0, 0) / q.length;
      const rowHouse = !!around(areaAt, m.x + m.nx * 5, m.z + m.nz * 5, 14, (a) => Math.hypot(a.x - m.x, a.z - m.z) < 16);
      if (row && !rowHouse) return;
      beds.push({ kerb, cols: q, d0, len, depth, osm: m.osm, row: rowHouse, x: m.x + m.nx * (d0 + depth / 2), z: m.z + m.nz * (d0 + depth / 2), seed: S.rand('front', m.x, m.z) });
    };
    S.along(kerb, step, ({ x, z, nx, nz, s, gap, h }) => {
      const stop = () => { if (run.length) flush(); };
      if (gap) return stop();
      let some = false; for (let d = 3; d < reach + 4 && !some; d += 1.5) some = !!S.buildingAt(x + nx * d, z + nz * d);
      if (!some) return stop();
      // the first wall, bay, stoop or area kerb behind the walk
      const far = F.hit(x + nx * 2, z + nz * 2, nx, nz, reach - 2) + 2;
      let wall = far, osm = null;
      for (let d = 2; d <= Math.min(far + 5, reach + 2); d += 0.5) if ((osm = S.buildingAt(x + nx * d, z + nz * d))) { let lo = d - 0.5, hi = d; for (let i = 0; i < 5; i++) { const c = (lo + hi) / 2; if (S.buildingAt(x + nx * c, z + nz * c)) hi = c; else lo = c; } wall = Math.min(wall, hi); break; }
      if (wall >= reach - 0.01 || wall < walk + thin || PAVED_TO_THE_WALL.has(osm) || statueCorner(x, z) || castleGate(x, z) || (osm === 'way/29787983' && z < 122)) return stop(); // (before the College of Communication: src/com-plaza.js)
      let d0 = walk, d = 2.2; while (d < wall && PAVED.has(S.surface(x + nx * d, z + nz * d))) d += 0.2;
      d0 = Math.max(walk, d - 0.1);
      let d1 = Math.min(wall, d0 + deep);
      const bare = (e) => S.surface(x + nx * e, z + nz * e) === 'base';
      for (let e = d0 + 0.15; e < d1; e += 0.35) if (!bare(e)) { let lo = Math.max(d0, e - 0.35), hi = e; for (let i = 0; i < 5; i++) { const c = (lo + hi) / 2; if (bare(c)) lo = c; else hi = c; } d1 = lo - 0.05; break; } // (to the very edge, or the bed's back would run in steps)
      for (let k = 0; k < 5 && d0 < d1 && onLine(x + nx * d0, z + nz * d0, FRONT.pair); k++) d0 += 0.2; // two who walk side by side do not tread on it
      if (d1 - d0 < thin) return stop();
      // doors: the way to each stays open, as wide as its stoop
      const mid = (d0 + d1) / 2, mx = x + nx * mid, mz = z + nz * mid;
      if (around(doorAt, mx, mz, 9, (D) => {
        const front = D.nx * nx + D.nz * nz, side = Math.abs(-(D.x - x) * nz + (D.z - z) * nx), out = (D.x - x) * nx + (D.z - z) * nz;
        if (out < 0 || out > reach + 2) return false;
        if (front < -0.5) return side < Math.max(D.w / 2 + 0.45, FRONT.door + (D.sill > 0.5 ? 0.25 : 0)); // it looks at the street
        if (Math.abs(front) <= 0.5) { const px = D.x + D.nx * 1.1, pz = D.z + D.nz * 1.1; return Math.abs(-(px - x) * nz + (pz - z) * nx) < 1.2; } // it looks along it
        return false;
      })) return stop();
      for (let e = d0; e <= d1; e += 0.7) { const px = x + nx * e, pz = z + nz * e; if (around(things, px, pz, 1.4, (t) => Math.hypot(t.x - px, t.z - pz) < t.r) || onLine(px, pz, 0.55)) return stop(); }
      const last = run[run.length - 1];
      if (last && (Math.abs(last.d0 - d0) > 0.9 || (last.osm && osm && last.osm !== osm) || run.length * step > 11)) flush();
      if (run.length && run[0].nx * nx + run[0].nz * nz < 0.985) flush(); // round a corner the columns would cross each other
      run.push({ s, x, z, nx, nz, h, d0, d1, wall: d1 >= wall - 0.01, osm });
    }, step / 2);
    flush();
  }
  return beds;
}

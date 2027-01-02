// What a player sees at body height, as segments on the ground plan: every triangle of the still
// world that reaches into the slab LO..HI above the ground there, cut to the slab and flattened.
// The robot compares this with what stops the player: a wall nobody drew, a post one walks through.
//
//   drawn = { n, ax, az, bx, bz, lo, hi, src, names, near(x, z, r, fn), dist(x, z, r, hardOnly) , doors }
//     lo, hi   how far above the local ground the piece reaches (not cut to the slab)
//     src      index into names: 'building', 'building-detail', 'tree', 'lamp', 'signal post', ...
//     doors    [{ x, z, nx, nz, w }] door leaves found in the building models, normal pointing out

import fs from 'node:fs';
import path from 'node:path';
import { treePieces } from './trees.mjs';

/** m above the ground: lower things are stepped over (as src/collision.js GLB_STEP_UP), higher pass overhead. */
export const LO = 0.4, HI = 1.6;
const CELL = 2;
/** Drawn, but nothing a player would expect to be stopped by. */
export const SOFT = new Set(['shrub', 'canopy', 'wire', 'parked bike', 'planting']);

const DOOR = /door|leaf|leaves/i, NOT_DOOR = /frame|glass_dark/i;

export async function collectDrawn({ THREE, world, ground, transit, cityLights, traffic, trees, furniture, people, buildArtProps, propsData, zlib, PUBLIC, src, raw = null }) { // raw: fn(name, x0, y0, z0, ... z2) is given every triangle as it is instead, at any height (tools/test_flying_car.mjs --drawn)
  const names = [], nameId = new Map();
  const idOf = (n) => { let i = nameId.get(n); if (i === undefined) { i = names.length; names.push(n); nameId.set(n, i); } return i; };
  const out = [], seen = new Set(), doorFaces = [];
  const groundY = world.groundY;
  const { footing, landY, LAND_BOXES } = await src('land.js'), { onHojo } = await src('hojo-grounds.js');
  /** The ground a drawn face stands before: where it is lower than the avenue, the ground outside the wall and not that under the house. */
  const groundBefore = (x, z, ax, ay, az, bx, by, bz) => {
    const g = groundY(x, z), nx = ay * bz - az * by, nz = ax * by - ay * bx, L = Math.hypot(nx, az * bx - ax * bz, nz);
    return L > 0 ? Math.min(g, landY(x + nx / L * 0.35, z + nz / L * 0.35) + g - landY(x, z)) : g;
  };
  const A = [], T = [];
  const clip = (s, d, y, above) => {
    d.length = 0;
    for (let i = 0; i < s.length; i += 3) {
      const j = (i + 3) % s.length, ya = s[i + 1], yb = s[j + 1], ia = above ? ya >= y : ya <= y, ib = above ? yb >= y : yb <= y;
      if (ia) d.push(s[i], ya, s[i + 2]);
      if (ia !== ib) { const t = (y - ya) / (yb - ya); d.push(s[i] + (s[j] - s[i]) * t, y, s[i + 2] + (s[j + 2] - s[i + 2]) * t); }
    }
  };
  function tri(id, x0, y0, z0, x1, y1, z1, x2, y2, z2, door, over = HI) {
    if (raw) { raw(names[id], x0, y0, z0, x1, y1, z1, x2, y2, z2); return; }
    const top = Math.max(y0, y1, y2), bot = Math.min(y0, y1, y2);
    const x = (x0 + x1 + x2) / 3, z = (z0 + z1 + z2) / 3, low = LAND_BOXES.some((b) => x > b[0] && z > b[1] && x < b[2] && z < b[3]);
    if ((top < LO - 0.3 && !low) || bot > over + 1.2) return;
    let g = low ? groundBefore(x, z, x1 - x0, y1 - y0, z1 - z0, x2 - x0, y2 - y0, z2 - z0) : groundY(x, z);
    // (the flank of a step stands on the ground beside the step, not on its tread)
    const ux = (y1 - y0) * (z2 - z0) - (z1 - z0) * (y2 - y0), uz = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0), uy = (z1 - z0) * (x2 - x0) - (x1 - x0) * (z2 - z0), uh = Math.hypot(ux, uz);
    if (uh > Math.abs(uy) && g > 0.02 && g < 1.5 && !onHojo(x, z)) g = Math.min(g, groundY(x + ux / uh * 0.12, z + uz / uh * 0.12), groundY(x - ux / uh * 0.12, z - uz / uh * 0.12));
    const lo = g + LO, hi = g + over, foot = g - footing(x, g, z); // (on a deck: counted like the player's feet)
    if (top <= lo || bot >= hi) return;
    A.length = 0; A.push(x0, y0, z0, x1, y1, z1, x2, y2, z2);
    clip(A, T, lo, true); clip(T, A, hi, false);
    if (A.length < 6) return;
    // the plan of the cut piece: its two farthest points for a wall, its outline for anything flat
    let far = 0, a = 0, b = 0;
    for (let i = 0; i < A.length; i += 3) for (let j = i + 3; j < A.length; j += 3) { const d = (A[i] - A[j]) ** 2 + (A[i + 2] - A[j + 2]) ** 2; if (d > far) { far = d; a = i; b = j; } }
    const ex = A[b] - A[a], ez = A[b + 2] - A[a + 2], L = Math.sqrt(far);
    let thick = 0;
    if (L > 1e-6) for (let i = 0; i < A.length; i += 3) thick = Math.max(thick, Math.abs((A[i] - A[a]) * ez - (A[i + 2] - A[a + 2]) * ex) / L);
    const push = (ax, az, bx, bz) => {
      const q = (v) => Math.round(v * 50);
      const k1 = `${q(ax)},${q(az)}`, k2 = `${q(bx)},${q(bz)}`, k = `${id}:${k1 < k2 ? k1 + ';' + k2 : k2 + ';' + k1}`;
      if (seen.has(k)) return; seen.add(k);
      out.push(ax, az, bx, bz, bot - foot, top - foot, id);
    };
    if (thick < 0.03) push(A[a], A[a + 2], A[b], A[b + 2]);
    else for (let i = 0; i < A.length; i += 3) { const j = (i + 3) % A.length; push(A[i], A[i + 2], A[j], A[j + 2]); }
    if (door && top - bot > 0.9 && thick < 0.05) {
      const nx = (y1 - y0) * (z2 - z0) - (z1 - z0) * (y2 - y0), nz = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0), l = Math.hypot(nx, nz);
      if (l > 0) doorFaces.push({ x: (x0 + x1 + x2) / 3, z: (z0 + z1 + z2) / 3, nx: nx / l, nz: nz / l, ax: A[a], az: A[a + 2], bx: A[b], bz: A[b + 2], bot, top });
    }
  }
  /** all triangles of a geometry (a range of it), with an optional 4x4 (column-major) */
  function geometry(id, pos, idx, m = null, from = 0, count = Infinity, door = false) {
    const n = Math.min(idx ? idx.length - from : pos.length / 3 - from, count), P = new Float64Array(9);
    for (let i = from; i < from + n; i += 3) {
      for (let k = 0; k < 3; k++) {
        const o = (idx ? idx[i + k] : i + k) * 3, x = pos[o], y = pos[o + 1], z = pos[o + 2];
        if (m) { P[k * 3] = m[0] * x + m[4] * y + m[8] * z + m[12]; P[k * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; P[k * 3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]; } else { P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z; }
      }
      tri(id, P[0], P[1], P[2], P[3], P[4], P[5], P[6], P[7], P[8], door);
    }
  }
  const mesh = (name, o, m = null) => geometry(idOf(name), o.geometry.attributes.position.array, o.geometry.index?.array ?? null, m, 0, o.geometry.drawRange.count === Infinity ? Infinity : o.geometry.drawRange.count);
  const instanced = (name, o, n = o.count) => { for (let i = 0; i < n; i++) geometry(idOf(name), o.geometry.attributes.position.array, o.geometry.index?.array ?? null, o.instanceMatrix.array.subarray(i * 16, i * 16 + 16)); };
  /** every near piece of a ChunkedBatch; kindName(kind) -> name, or null to leave it out */
  const batch = (b, kindName) => {
    const g = b.geometry, pos = g.attributes.position.array, idx = g.index?.array ?? null;
    for (let i = 0; i < b.chunks.count; i++) {
      const name = b.chunks.near[i] > 0 ? null : kindName(b.chunks.kind[i]);
      if (!name) continue;
      const r = b.getGeometryRangeAt(i);
      geometry(idOf(name), pos, idx, null, r.start, r.count);
    }
  };

  // ---- buildings: the glb, then the detail tier ----------------------------------------------------
  const { readGlbTriangles } = await src('collision.js');
  const glb = fs.readFileSync(path.join(PUBLIC, 'models/buildings-charles-river.glb'));
  const materialNames = (bytes) => {
    const j = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString()), list = [];
    for (const nd of j.nodes ?? []) if (nd.mesh !== undefined && nd.name !== 'detail') for (const p of j.meshes[nd.mesh].primitives) {
      if ((p.mode ?? 4) !== 4 || p.indices === undefined || j.accessors[p.attributes.POSITION].componentType !== 5126) continue;
      list.push(j.materials?.[p.material]?.name ?? '');
    }
    return list;
  };
  const isDoor = (n) => DOOR.test(n) && !NOT_DOOR.test(n);
  const mats = materialNames(glb);
  const PLANT = /shrub|vine|grass|seat_green/i;
  readGlbTriangles(glb).forEach((p, i) => mats[i] !== 'shade_floor' /* only in the shadow map */ && geometry(idOf(PLANT.test(mats[i]) ? 'planting' : process.env.ROBOT_MATS ? 'main-' + mats[i] : 'building'), p.pos, p.idx, null, 0, Infinity, isDoor(mats[i] ?? '')));
  const { decodeDetail } = await src('buildings.js');
  const df = path.join(PUBLIC, 'models/buildings-charles-river-detail.bin');
  if (fs.existsSync(df)) {
    let bytes = fs.readFileSync(df); if (bytes[0] === 0x1f) bytes = zlib.gunzipSync(bytes);
    for (const m of decodeDetail(new Uint8Array(bytes), null).children) geometry(idOf(process.env.ROBOT_MATS ? m.name : 'building-detail'), m.geometry.attributes.position.array, m.geometry.index.array, null, 0, Infinity, isDoor(m.name));
  }
  // ---- props -----------------------------------------------------------------------------------------
  const { toWorld } = await src('frame.js');
  for (const p of propsData.PROPS) if (p.model) {
    const [x, z] = toWorld(...p.lnglat), m = new THREE.Matrix4().makeRotationY(propsData.bearingToRotationY(p.bearing)).setPosition(x, 0, z).elements;
    for (const q of readGlbTriangles(fs.readFileSync(path.join(PUBLIC, p.model)))) geometry(idOf('sculpture'), q.pos, q.idx, m);
  }
  const art = buildArtProps(propsData.PROPS);
  if (art.batch) batch(art.batch, () => 'sculpture or fence');
  // ---- trees (src/trees/), then the close-up layer by the colour of the piece (fence, kerb, hedge, shrub) --
  const { HEAD } = await src('trees/stand.js');
  for await (const p of treePieces(THREE, ground.treePlan, src)) { const t = p.tri; tri(idOf(p.name), t[0], t[1], t[2], t[3], t[4], t[5], t[6], t[7], t[8], false, p.name === 'tree limb' ? HEAD : HI); }
  {
    const g = trees.mesh.geometry, pos = g.attributes.position.array, col = g.attributes.color.array, n = g.drawRange.count, c = new THREE.Color();
    const like = (hex, i) => { c.setHex(hex); return Math.abs(col[i] - c.r) + Math.abs(col[i + 1] - c.g) + Math.abs(col[i + 2] - c.b) < 0.004; };
    const kinds = [[0x24272a, 'lawn fence'], [0x4f7d45, 'hedge'], [0x9a7b62, 'tree'], [0xb9b8b2, 'kerb'], [0x9a4b38, 'planter wall']];
    for (let v = 0; v < n; v += 3) {
      const hit = kinds.find(([hex]) => like(hex, v * 3));
      geometry(idOf(hit ? hit[1] : 'shrub'), pos, null, null, v, 3);
    }
  }
  // ---- street furniture, lamps, signal posts, what people.js puts up -----------------------------------
  {
    // each piece keeps its own name: nearest item
    const grid = new Map(), key = (x, z) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`;
    for (const it of furniture.items) { const k = key(it.x, it.z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(it); }
    const nameAt = (x, z) => { let b = null, bd = 4; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const it of grid.get(key(x + i * 4, z + j * 4)) ?? []) { const d = Math.hypot(it.x - x, it.z - z); if (d < bd) { bd = d; b = it; } } return b ? { blade: 'street-name post', bladeLamp: 'lamp', sign: 'sign post', rack: 'bike hoop', ring: 'bike ring', benchOther: 'bench', dock: 'bike dock', dockplate: 'bike dock', dockpay: 'bike dock', dockmap: 'bike dock', pay: 'pay station', postbox: 'post box' }[b.t] ?? b.t : 'street furniture'; };
    const b = furniture.batch, pos = b.geometry.attributes.position.array, idx = b.geometry.index.array;
    for (let i = 0; i < b.chunks.count; i++) if (!(b.chunks.near[i] > 0)) {
      const r = b.getGeometryRangeAt(i);
      for (let v = r.start; v < r.start + r.count; v += 3) geometry(idOf(nameAt(pos[idx[v] * 3], pos[idx[v] * 3 + 2])), pos, idx, null, v, 3);
    }
  }
  scene(cityLights, traffic, people);
  function scene() {
    world.player.object.parent.traverse((o) => { if (o.name === 'citylights-posts') for (const b of o.children) if (b.chunks) batch(b, () => 'lamp'); });
    for (const o of traffic.hardware.meshes) instanced('signal post', o);
    people.object.traverse((o) => { if (o.name === 'people-furniture') mesh('planter', o); });
  }
  // ---- the street's close tier: what its parts call solid stands for what they draw (tools/check_streets.mjs
  // fails when a part draws something thick that is not in this list) ----------------------------------------
  for (const w of world.streetWalls ?? []) { const a = landY(w.ax, w.az), b = landY(w.bx, w.bz); geometry(idOf(`street part ${w.name}`), new Float32Array([w.ax, a, w.az, w.bx, b, w.bz, w.bx, b + w.top, w.bz, w.ax, a, w.az, w.bx, b + w.top, w.bz, w.ax, a + w.top, w.az])); }

  // ---- the Green Line: everything but the trains and the wires --------------------------------------------
  transit.group.traverse((o) => {
    if (!o.isMesh || /train/i.test(o.name)) return;
    if (o.chunks) batch(o, (k) => (/wire/.test(k) ? null : /pole/.test(k) ? 'trolley pole' : process.env.ROBOT_MATS ? 't-' + o.name + '-' + k : 'station or track fence'));
    else if (!o.isInstancedMesh && !o.isBatchedMesh) mesh('station or track fence', o);
  });

  // ---- index -------------------------------------------------------------------------------------------------
  const n = out.length / 7;
  const D = { n, names, ax: new Float32Array(n), az: new Float32Array(n), bx: new Float32Array(n), bz: new Float32Array(n), lo: new Float32Array(n), hi: new Float32Array(n), src: new Uint16Array(n) };
  for (let i = 0; i < n; i++) { const o = i * 7; D.ax[i] = out[o]; D.az[i] = out[o + 1]; D.bx[i] = out[o + 2]; D.bz[i] = out[o + 3]; D.lo[i] = out[o + 4]; D.hi[i] = out[o + 5]; D.src[i] = out[o + 6]; }
  D.doors = clusterDoors(doorFaces, world);
  return indexDrawn(D, world.bounds);
}

/** Leaves of one doorway joined; the normal turned to the side that is outdoors. */
function clusterDoors(faces, world) {
  const doors = [];
  for (const f of faces) {
    let d = doors.find((e) => Math.abs(e.nx * f.nx + e.nz * f.nz) > 0.9 && Math.hypot(e.x - f.x, e.z - f.z) < 1.3);
    if (!d) doors.push((d = { x: f.x, z: f.z, nx: f.nx, nz: f.nz, n: 0, sx: 0, sz: 0, bot: Infinity, top: -Infinity, pts: [] }));
    d.n++; d.sx += f.x; d.sz += f.z; d.x = d.sx / d.n; d.z = d.sz / d.n; d.bot = Math.min(d.bot, f.bot); d.top = Math.max(d.top, f.top); d.pts.push(f.ax, f.az, f.bx, f.bz);
  }
  const out = [];
  for (const d of doors) {
    if (d.top - d.bot < 1.7 || d.top - d.bot > 5 || d.bot > 1.7) continue;
    const tx = -d.nz, tz = d.nx; let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < d.pts.length; i += 2) { const s = (d.pts[i] - d.x) * tx + (d.pts[i + 1] - d.z) * tz; lo = Math.min(lo, s); hi = Math.max(hi, s); }
    if (hi - lo < 0.5) continue;
    // outdoors: the side with more room
    const room = (s) => { let r = 0; for (let k = 0.5; k <= 6; k += 0.5) { if (!world.collision.solidAt(d.x + d.nx * k * s, d.z + d.nz * k * s)) r++; } return r; };
    const a = room(1), b = room(-1), s = a >= b ? 1 : -1;
    if (Math.max(a, b) < 3) continue;
    out.push({ x: +(d.x + tx * (lo + hi) / 2).toFixed(3), z: +(d.z + tz * (lo + hi) / 2).toFixed(3), nx: d.nx * s, nz: d.nz * s, w: +(hi - lo).toFixed(2), sill: +d.bot.toFixed(2) });
  }
  return out;
}

/** Grid over the segments (arrays may live in SharedArrayBuffers: the workers call this again). */
export function indexDrawn(D, B) {
  const nx = Math.ceil((B.maxX - B.minX) / CELL) + 1, nz = Math.ceil((B.maxZ - B.minZ) / CELL) + 1;
  const ci = (x) => Math.max(0, Math.min(nx - 1, Math.floor((x - B.minX) / CELL))), cj = (z) => Math.max(0, Math.min(nz - 1, Math.floor((z - B.minZ) / CELL)));
  const start = new Uint32Array(nx * nz + 1);
  const each = (i, fn) => { const x0 = ci(Math.min(D.ax[i], D.bx[i])), x1 = ci(Math.max(D.ax[i], D.bx[i])), z0 = cj(Math.min(D.az[i], D.bz[i])), z1 = cj(Math.max(D.az[i], D.bz[i])); for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) fn(z * nx + x); };
  for (let i = 0; i < D.n; i++) each(i, (c) => { start[c + 1]++; });
  for (let c = 0; c < nx * nz; c++) start[c + 1] += start[c];
  const items = new Uint32Array(start[nx * nz]), fill = start.slice(0, nx * nz);
  for (let i = 0; i < D.n; i++) each(i, (c) => { items[fill[c]++] = i; });
  const soft = D.names.map((n) => SOFT.has(n));
  const segDist = (i, x, z) => {
    const ax = D.ax[i], az = D.az[i], ex = D.bx[i] - ax, ez = D.bz[i] - az, L = ex * ex + ez * ez;
    let t = L > 0 ? ((x - ax) * ex + (z - az) * ez) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(ax + ex * t - x, az + ez * t - z);
  };
  D.segDist = segDist;
  D.near = (x, z, r, fn) => { for (let j = cj(z - r); j <= cj(z + r); j++) for (let i = ci(x - r); i <= ci(x + r); i++) { const c = j * nx + i; for (let k = start[c]; k < start[c + 1]; k++) fn(items[k]); } };
  /** the nearest piece within r: { d, i } (i = -1: none). hard: leave out plants and the like */
  D.nearest = (x, z, r, hard = true) => {
    let d = r, best = -1;
    for (let j = cj(z - r); j <= cj(z + r); j++) for (let i = ci(x - r); i <= ci(x + r); i++) { const c = j * nx + i; for (let k = start[c]; k < start[c + 1]; k++) { const s = items[k]; if (hard && soft[D.src[s]]) continue; const e = segDist(s, x, z); if (e < d) { d = e; best = s; } } }
    return { d, i: best };
  };
  D.soft = soft;
  return D;
}

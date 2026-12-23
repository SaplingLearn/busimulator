// Checks every part of the street's close tier before anyone looks at a picture (docs/streets/KIT.md).
//
//   node tools/check_streets.mjs              all parts (npm run streets:check), a few seconds
//   node tools/check_streets.mjs manholes       only this one, among the claims of the others
//
// FAIL: more triangles in a cell than the part's budget, or than the cell may hold; a corner that is no number;
// a face without area; a piece in the paving that lies too high or too low; two level faces at one height that
// overlap (they flicker); a piece inside a building; two parts on one spot; a material of the part's own not named after it;
// something a player walks through that is thick enough to stop them; Math.random or a clock in a part.
// Exit code 1 when anything fails. Each complaint gives a place: add it to the game's address to stand there.
import fs from 'node:fs';
import path from 'node:path';
import { createSite, ROOT } from './streets/site.mjs';
import { loadParts, bakeParts, cellCounts } from './streets/bake.mjs';
import { worldQuad } from './streets/builder.mjs';
import { LAY } from './streets/kit.mjs';

/** Roofs on posts that the map draws as buildings: people walk under them (the bus station's canopy at Kenmore). */
const OPEN_ROOF = new Set(['way/308329579']);
const MAX_QUADS = 2_600_000, SHOW = 4;
const t0 = performance.now(), only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const S = await createSite(), parts = await loadParts(only.length ? only : null), { B, solids } = bakeParts(S, parts);
const wanted = parts.filter((p) => p.wanted), found = new Map(); // part -> Map(text -> [place, ...])
const say = (level, part, text, x, z) => { const k = `${level} ${text}`; if (!found.has(part)) found.set(part, new Map()); const m = found.get(part); if (!m.has(k)) m.set(k, []); m.get(k).push([x, z]); };
const fail = (...a) => say('FAIL', ...a), warn = (...a) => say('warn', ...a);

for (const [part, text, x, z] of B.problems) fail(part, text, x, z);
for (const p of wanted) {
  const src = fs.readFileSync(path.join(ROOT, `tools/streets/parts/${p.id}.mjs`), 'utf8').replace(/\/\/.*|\/\*[^]*?\*\//g, '');
  if (/Math\.random|Date\.now|new Date|performance\.now/.test(src)) fail(p.id, 'uses Math.random or a clock: use S.rand(id, x, z, ...)');
  if (!p.quads) warn(p.id, 'draws nothing');
}

// ---- how much
const cells = cellCounts(B), most = {};
for (const c of cells.values()) {
  if (c.all > S.cellMax(c.x, c.z)) for (const id of Object.keys(c.parts)) fail(id, `in a cell that holds more than its ${S.cellMax(c.x, c.z)} triangles, all parts together`, c.x, c.z);
  for (const [id, n] of Object.entries(c.parts)) if (!(most[id]?.n >= n)) most[id] = { n, x: c.x, z: c.z };
}
for (const p of wanted) if (most[p.id]?.n > p.budget) fail(p.id, `${most[p.id].n} triangles in one cell, its budget is ${p.budget}`, most[p.id].x, most[p.id].z);
if (B.n > MAX_QUADS) fail(wanted.reduce((a, b) => (a.quads > b.quads ? a : b)).id, `the whole file has ${B.n} quads, the limit is ${MAX_QUADS}`);

// ---- every item: its box; every face: inside a building?
const N = B.items.length, box = new Float64Array(N * 6), w = new Float64Array(12);
for (let i = 0; i < N; i++) box.fill(Infinity, i * 6, i * 6 + 3), box.fill(-Infinity, i * 6 + 3, i * 6 + 6);
const edgeNear = (b, x, z, d) => b.rings.some((r) => { for (let i = 0; i < r.length; i += 2) { const k = (i + 2) % r.length, dx = r[k] - r[i], dz = r[k + 1] - r[i + 1], L = dx * dx + dz * dz, t = L ? Math.max(0, Math.min(1, ((x - r[i]) * dx + (z - r[i + 1]) * dz) / L)) : 0; if (Math.hypot(r[i] + dx * t - x, r[i + 1] + dz * t - z) < d) return true; } return false; });
const levels = new Map(); // level faces low on the ground, by half metre
for (let q = 0; q < B.n; q++) {
  worldQuad(B, q, w);
  const i = B.own[q], it = B.items[i], o = i * 6;
  if (it.slope) for (let k = 0; k < 12; k += 3) w[k + 1] -= it.slope[0] * (w[k] - it.x) + it.slope[1] * (w[k + 2] - it.z); // heights above its own ramp
  for (let k = 0; k < 12; k++) { const a = k % 3; if (w[k] < box[o + a]) box[o + a] = w[k]; if (w[k] > box[o + 3 + a]) box[o + 3 + a] = w[k]; }
  const mx = (w[0] + w[3] + w[6] + w[9]) / 4, mz = (w[2] + w[5] + w[8] + w[11]) / 4;
  if (w[1] < 2.2 && it.inside === undefined) { const b = S.buildingPoly(mx, mz); if (b && !OPEN_ROOF.has(b.osm) && !edgeNear(b, mx, mz, 0.06) && !S.collision.isFree(mx, mz, 0.05)) { // an outline one can walk into is a canopy, no building
      it.inside = true; fail(it.part, 'inside a building', mx, mz); } }
  if (B.nrm[q * 3 + 1] > 125 && w[1] - it.y < 0.05) {
    const P = [[w[0], w[2]], [w[3], w[5]], [w[6], w[8]], [w[9], w[11]]], f = { P, y: w[1], q, i, r: Math.max(...P.map((p) => Math.hypot(p[0] - mx, p[1] - mz))), x: mx, z: mz };
    const x0 = Math.floor((mx - f.r) * 2), x1 = Math.floor((mx + f.r) * 2), z0 = Math.floor((mz - f.r) * 2), z1 = Math.floor((mz + f.r) * 2);
    for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) { const k = a * 100003 + b, l = levels.get(k); if (l) l.push(f); else levels.set(k, [f]); }
  }
}
/** Do two convex outlines overlap by more than a millimetre? */
function overlap(P, Q) {
  for (const [A, C] of [[P, Q], [Q, P]]) for (let i = 0; i < A.length; i++) {
    const a = A[i], b = A[(i + 1) % A.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) continue;
    const nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L, pa = A.map((p) => p[0] * nx + p[1] * nz), pb = C.map((p) => p[0] * nx + p[1] * nz);
    if (Math.max(...pa) < Math.min(...pb) + 1e-3 || Math.max(...pb) < Math.min(...pa) + 1e-3) return false;
  }
  return true;
}
const seen = new Set();
for (const l of levels.values()) {
  l.sort((a, b) => a.y - b.y);
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length && l[j].y - l[i].y < 0.0011; j++) {
    const a = l[i], b = l[j], own = a.i === b.i, key = own ? a.i : `${Math.min(a.i, b.i)}/${Math.max(a.i, b.i)}`;
    if (seen.has(key) || Math.hypot(a.x - b.x, a.z - b.z) > a.r + b.r || !overlap(a.P, b.P)) continue;
    seen.add(key);
    fail(B.items[a.i].part, own ? 'two level faces of one item overlap at the same height: they will flicker (LAY in the kit)' : `level faces overlap those of ${B.items[b.i].part === B.items[a.i].part ? 'another item' : B.items[b.i].part} at the same height`, a.x, a.z);
  }
}

// ---- items: heights, neighbours, what should be solid
const near = new Map(), solidAt = (x, z, r) => solids.some((s) => Math.hypot(s.x - x, s.z - z) < Math.max(s.w, s.d) / 2 + r);
for (let i = 0; i < N; i++) {
  const it = B.items[i], [x0, y0, z0, x1, y1, z1] = box.subarray(i * 6, i * 6 + 6), x = (x0 + x1) / 2, z = (z0 + z1) / 2, lo = y0 - it.y, hi = y1 - it.y;
  if (!(x1 >= x0)) continue; // drew nothing
  if (!it.standing) {
    if (lo < -0.0011) fail(it.part, 'an item in the paving reaches below it: the ground will hide that part', x, z);
    if (hi > LAY.most + 0.0011) fail(it.part, `an item placed with out.at() is higher than ${LAY.most} m: use out.stand() for things that stand up`, x, z);
    const r = Math.hypot(x1 - x0, z1 - z0) / 2 * 0.7, k = Math.floor(x / 3) * 100003 + Math.floor(z / 3);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of near.get(k + a * 100003 + b) ?? []) if (o.part !== it.part && Math.hypot(o.x - x, o.z - z) < o.r + r) fail(it.part, `on the same spot as ${o.part}: claim the ground (S.claim)`, x, z);
    const c = S.claimAt(x, z, r * 0.9, it.part); if (c) fail(it.part, `on ground that ${c.id} has claimed: claim it first (S.claim)`, x, z);
    if (r < 1.5) { if (!near.has(k)) near.set(k, []); near.get(k).push({ x, z, r, part: it.part }); }
  } else {
    if (lo < -0.05) warn(it.part, `reaches ${(-lo).toFixed(2)} m below the ground`, x, z);
    const h = it.h, C = Math.abs(Math.cos(h)), D = Math.abs(Math.sin(h)), thin = Math.min((x1 - x0) / Math.max(C, D), (z1 - z0) / Math.max(C, D));
    if (y0 - S.foot(x, z) < 1.7 && hi > 0.4 && y1 - y0 > 0.4 && thin >= 0.18 && !solidAt(x, z, 0.1) && S.free(x, z, 0.05, { over: false, ground: true }) && !S.buildingPoly(x, z)) fail(it.part, `${thin.toFixed(2)} m thick and ${(y1 - y0).toFixed(1)} m high, and the player walks through it: export solid(S)`, x, z);
  }
}
for (const s of solids) {
  if (![s.x, s.z, s.h, s.w, s.d, s.top].every(Number.isFinite) || !(s.w > 0 && s.d > 0)) { fail(s.part, 'a solid without a proper size', s.x, s.z); continue; }
  const on = S.surface(s.x, s.z);
  if (['carriageway', 'crossing', 'driveway', 'cycletrack', 'track'].includes(on)) warn(s.part, `a solid stands on a ${on}`, s.x, s.z);
}

// ---- the list
let bad = 0;
for (const p of wanted) {
  const list = [...(found.get(p.id) ?? [])], fails = list.filter(([k]) => k.startsWith('FAIL')).length; bad += fails;
  console.log(`${fails ? 'FAIL' : 'ok  '} ${p.id.padEnd(22)} ${String(p.items).padStart(6)} items, ${(2 * p.quads).toLocaleString()} triangles, fullest cell ${most[p.id]?.n ?? 0} of ${p.budget}`);
  for (const [k, places] of list) {
    console.log(`       ${k}${places.length > 1 ? `  (${places.length} times)` : ''}`);
    for (const [x, z] of places.slice(0, SHOW)) if (Number.isFinite(x) && Number.isFinite(z)) { const [lng, lat] = S.fromWorld(x, z + 2); console.log(`            x ${x.toFixed(1)} z ${z.toFixed(1)}   ?view=street&lng=${lng.toFixed(6)}&lat=${lat.toFixed(6)}&yaw=0&eye=1.65&pitch=-35`); }
  }
}
let full = { all: 0, x: 0, z: 0 }; for (const c of cells.values()) if (c.all > full.all) full = c;
if (full.all > 0 && wanted.length > 1) console.log(`fullest cell: ${Object.entries(full.parts).sort((p, q) => q[1] - p[1]).slice(0, 8).map((e) => e.join(' ')).join(', ')}`);
console.log(`${wanted.length} parts, ${(2 * B.n).toLocaleString()} triangles, fullest cell ${full.all.toLocaleString()} (x ${full.x.toFixed(0)} z ${full.z.toFixed(0)}), ${solids.length} solids: ${bad ? `${bad} kinds of fault` : 'all good'}, ${((performance.now() - t0) / 1000).toFixed(1)} s`);
process.exit(bad ? 1 : 0);

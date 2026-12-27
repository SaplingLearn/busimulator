// The baking itself, for tools/bake_streets.mjs, tools/check_streets.mjs and tools/look_street.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Builder, worldQuad, cellOf, CELL } from './builder.mjs';
import { beyond } from '../../src/world-edge.js';
import { ROOT } from './site.mjs';

const DIR = path.join(ROOT, 'tools/streets/parts');
/** Metres past the border of the player's world (src/world-edge.js) at which a cell can still be drawn: the close tier at ultra
 *  (QUALITY streetFar in src/main.js, 60), the camera zoomed out as far as it goes (CAM_MAX_DISTANCE in src/player.js, 40), the
 *  tier's hysteresis. What lies in cells farther out no player can ever see: two quads in five of the whole file were that.
 *  The far shapes there (lines(), far(), the game's own) stay. */
const REACH = 60 + 40 + 4;
const inReach = (known = new Map()) => (x, z) => {
  const i = Math.floor(x / CELL), j = Math.floor(z / CELL), k = i * 100003 + j; let r = known.get(k);
  if (r === undefined) known.set(k, (r = beyond(i * CELL, j * CELL, (i + 1) * CELL, (j + 1) * CELL) < REACH));
  return r;
};

/** Every part in tools/streets/parts, by listing the folder; `only`: a list of ids. Lower order first. */
export async function loadParts(only = null, drafts = []) {
  const parts = []; // a file that starts with _ is an example or a draft: only taken when asked for by name
  for (const f of fs.readdirSync(DIR).filter((n) => n.endsWith('.mjs') && (!n.startsWith('_') || [...(only ?? []), ...drafts].includes(n.slice(0, -4)))).sort()) {
    const m = await import(pathToFileURL(path.join(DIR, f)));
    const name = path.basename(f, '.mjs');
    if (m.id !== name) throw new Error(`parts/${f}: export const id = '${name}'`);
    if (typeof m.build !== 'function' || !(m.budget > 0)) throw new Error(`parts/${f}: needs build(S, out) and a budget`);
    parts.push(m);
  }
  if (only) for (const n of only) if (!parts.some((p) => p.id === n)) throw new Error(`no part '${n}' in tools/streets/parts`);
  // all parts are kept: what the others claim decides where these may stand
  return parts.sort((a, b) => (a.order ?? 50) - (b.order ?? 50) || (a.id < b.id ? -1 : 1)).map((m) => ({ ...m, wanted: !only || only.includes(m.id) }));
}

/** All claims in order, then all builds. extra: what parts hand to the game itself, in the head of the file:
 *  far (a part's lines(S): poles, wires, fences, src/street-lines.js). */
export function bakeParts(S, parts, log = () => {}) {
  const B = new Builder(S), solids = [], extra = { far: [] };
  B.reach = inReach();
  B.replaces = []; // types of src/furniture that a part draws wholly: the game folds up its far shape there
  for (const p of parts) if (p.claim) { const t = performance.now(); p.claim(S); p.ms = performance.now() - t; }
  for (const p of parts) {
    if (!p.wanted) continue;
    const t = performance.now(), n0 = B.n, i0 = B.items.length;
    B.part = p.id; B.partMaterials = p.materials ?? {};
    for (const name of Object.keys(B.partMaterials)) if (!name.startsWith(p.id)) B.problem(`its own material '${name}' must start with '${p.id}'`);
    p.build(S, B);
    if (p.replaces) B.replaces.push(...p.replaces);
    if (p.solid) for (const s of p.solid(S) ?? []) if (!(beyond(s.x, s.z, s.x, s.z) - Math.max(s.w ?? 0, s.d ?? 0, s.r ?? 0) / 2 > REACH + 2 * CELL)) solids.push({ part: p.id, x: s.x, z: s.z, h: s.h ?? 0, w: s.w ?? 2 * s.r, d: s.d ?? 2 * s.r, top: s.top ?? 1, r: s.r ?? 0 });
    extra.far.push(...(p.lines?.(S) ?? []));
    p.quads = B.n - n0; p.items = B.items.length - i0;
    log(`  ${p.id.padEnd(22)} ${String(p.items).padStart(7)} items ${(2 * p.quads).toLocaleString().padStart(11)} triangles  ${((p.ms ?? 0) + performance.now() - t).toFixed(0).padStart(5)} ms`);
  }
  tidy(S, B, parts, log);
  return { B, solids, extra };
}

/**
 * Leaves, grit, weeds and litter lie where nothing else does and give way where a cell is full. A part says so with
 *   export const loose = 3;   the lowest goes first
 * Dropped are its items that touch ground another part has claimed, whose level faces would flicker with those of
 * another part, and then, picked by place, as many as bring the cell under S.cellMax and under the part's own budget.
 */
function tidy(S, B, parts, log) {
  const loose = new Map(parts.filter((p) => p.loose).map((p) => [p.id, p]));
  if (!loose.size) return;
  const N = B.items.length, box = new Float64Array(N * 4), gone = new Uint8Array(N), isLoose = B.items.map((it) => loose.has(it.part)), w = new Float64Array(12), CELL = 0.5;
  for (let i = 0; i < N; i++) { box[i * 4] = box[i * 4 + 1] = Infinity; box[i * 4 + 2] = box[i * 4 + 3] = -Infinity; }
  const faces = new Map(), mine = []; // level faces low on the ground: of the fixed parts by half metre, and the loose ones
  for (let q = 0; q < B.n; q++) {
    worldQuad(B, q, w);
    const i = B.own[q], it = B.items[i], o = i * 4;
    for (let k = 0; k < 12; k += 3) { box[o] = Math.min(box[o], w[k]); box[o + 1] = Math.min(box[o + 1], w[k + 2]); box[o + 2] = Math.max(box[o + 2], w[k]); box[o + 3] = Math.max(box[o + 3], w[k + 2]); }
    const y = w[1] - (it.slope ? it.slope[0] * (w[0] - it.x) + it.slope[1] * (w[2] - it.z) : 0);
    if (!(B.nrm[q * 3 + 1] > 125 && y - it.y < 0.05)) continue;
    const P = [[w[0], w[2]], [w[3], w[5]], [w[6], w[8]], [w[9], w[11]]], f = { P, y, i, x0: Math.min(...P.map((p) => p[0])), x1: Math.max(...P.map((p) => p[0])), z0: Math.min(...P.map((p) => p[1])), z1: Math.max(...P.map((p) => p[1])) };
    if (isLoose[i]) mine.push(f); // (a loose part also gives way to a loose one before it)
    for (let a = Math.floor(f.x0 / CELL); a <= Math.floor(f.x1 / CELL); a++) for (let b = Math.floor(f.z0 / CELL); b <= Math.floor(f.z1 / CELL); b++) { const k = a * 100003 + b, l = faces.get(k); if (l) l.push(f); else faces.set(k, [f]); }
  }
  for (const f of mine) for (let a = Math.floor(f.x0 / CELL); a <= Math.floor(f.x1 / CELL) && !gone[f.i]; a++) for (let b = Math.floor(f.z0 / CELL); b <= Math.floor(f.z1 / CELL) && !gone[f.i]; b++)
    for (const o of faces.get(a * 100003 + b)) if (o.i < f.i && !gone[o.i] && B.items[o.i].part !== B.items[f.i].part && Math.abs(o.y - f.y) < 0.0012 && o.x0 < f.x1 && f.x0 < o.x1 && o.z0 < f.z1 && f.z0 < o.z1 && overlap(o.P, f.P)) { gone[f.i] = 1; break; }
  for (let i = 0; i < N; i++) if (isLoose[i] && !gone[i] && !B.items[i].standing && box[i * 4 + 2] >= box[i * 4]) {
    const b = box.subarray(i * 4, i * 4 + 4), c = S.claimAt((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, Math.hypot(b[2] - b[0], b[3] - b[1]) * 0.35, B.items[i].part);
    if (c && !loose.has(c.id)) gone[i] = 1;
  }
  // ---- and the budgets of the cells
  const cells = new Map(); // key -> { all, x, z, by: Map(part -> triangles), items: Map(item -> triangles) }
  for (let q = 0; q < B.n; q++) {
    const i = B.own[q]; if (gone[i]) continue;
    worldQuad(B, q, w);
    const k = cellOf(w[0], w[2]); let c = cells.get(k); if (!c) cells.set(k, (c = { all: 0, x: w[0], z: w[2], by: new Map(), items: new Map() }));
    c.all += 2; if (isLoose[i]) { const id = B.items[i].part; c.by.set(id, (c.by.get(id) ?? 0) + 2); c.items.set(i, (c.items.get(i) ?? 0) + 2); }
  }
  const first = [...loose.values()].sort((a, b) => a.loose - b.loose).map((p) => p.id);
  for (const c of cells.values()) for (const own of [true, false]) for (const id of first) {
    const over = () => (own ? (c.by.get(id) ?? 0) > loose.get(id).budget : c.all > S.cellMax(c.x, c.z));
    if (!over()) continue;
    const list = [...c.items].filter(([i]) => !gone[i] && B.items[i].part === id).sort(([a], [b]) => S.rand('tidy', B.items[a].x, B.items[a].z) - S.rand('tidy', B.items[b].x, B.items[b].z));
    for (const [i, n] of list) { if (!over()) break; gone[i] = 1; c.all -= n; c.by.set(id, c.by.get(id) - n); }
  }
  const before = B.n; B.keep((q) => !gone[B.own[q]]);
  log(`  loose things that gave way: ${gone.reduce((a, b) => a + b, 0)} items, ${(2 * (before - B.n)).toLocaleString()} triangles`);
  for (const p of loose.values()) { p.quads = 0; for (let q = 0; q < B.n; q++) if (B.items[B.own[q]].part === p.id) p.quads++; p.items = B.items.filter((it, i) => it.part === p.id && !gone[i]).length; }
}
/** Do two convex outlines overlap by more than a millimetre? */
export function overlap(P, Q) {
  for (const [A, C] of [[P, Q], [Q, P]]) for (let i = 0; i < A.length; i++) {
    const a = A[i], b = A[(i + 1) % A.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) continue;
    const nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L, pa = A.map((p) => p[0] * nx + p[1] * nz), pb = C.map((p) => p[0] * nx + p[1] * nz);
    if (Math.max(...pa) < Math.min(...pb) + 1e-3 || Math.max(...pb) < Math.min(...pa) + 1e-3) return false;
  }
  return true;
}

/** Triangles per cell, whole and by part: Map(cell key -> { all, parts: { id: n }, x, z }). */
export function cellCounts(B) {
  const cells = new Map(), w = new Float64Array(12);
  for (let q = 0; q < B.n; q++) {
    worldQuad(B, q, w);
    const k = cellOf(w[0], w[2]); let c = cells.get(k);
    if (!c) cells.set(k, (c = { all: 0, parts: {}, x: w[0], z: w[2] }));
    const id = B.items[B.own[q]].part;
    c.all += 2; c.parts[id] = (c.parts[id] ?? 0) + 2;
  }
  return cells;
}

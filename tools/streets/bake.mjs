// The baking itself, for tools/bake_streets.mjs, tools/check_streets.mjs and tools/look_street.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Builder, worldQuad, cellOf } from './builder.mjs';
import { ROOT } from './site.mjs';

const DIR = path.join(ROOT, 'tools/streets/parts');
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
 *  floors (a part's floor(S): treads, src/street-steps.js) and far (its far(S): poles, wires, fences, src/street-lines.js). */
export function bakeParts(S, parts, log = () => {}) {
  const B = new Builder(S), solids = [], extra = { floors: [], far: [] };
  B.replaces = []; // types of src/furniture that a part draws wholly: the game folds up its far shape there
  for (const p of parts) if (p.claim) { const t = performance.now(); p.claim(S); p.ms = performance.now() - t; }
  for (const p of parts) {
    if (!p.wanted) continue;
    const t = performance.now(), n0 = B.n, i0 = B.items.length;
    B.part = p.id; B.partMaterials = p.materials ?? {};
    for (const name of Object.keys(B.partMaterials)) if (!name.startsWith(p.id)) B.problem(`its own material '${name}' must start with '${p.id}'`);
    p.build(S, B);
    if (p.replaces) B.replaces.push(...p.replaces);
    if (p.solid) for (const s of p.solid(S) ?? []) solids.push({ part: p.id, x: s.x, z: s.z, h: s.h ?? 0, w: s.w ?? 2 * s.r, d: s.d ?? 2 * s.r, top: s.top ?? 1, r: s.r ?? 0 });
    extra.floors.push(...(p.floor?.(S) ?? [])); extra.far.push(...(p.far?.(S) ?? []));
    p.quads = B.n - n0; p.items = B.items.length - i0;
    log(`  ${p.id.padEnd(22)} ${String(p.items).padStart(7)} items ${(2 * p.quads).toLocaleString().padStart(11)} triangles  ${((p.ms ?? 0) + performance.now() - t).toFixed(0).padStart(5)} ms`);
  }
  return { B, solids, extra };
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

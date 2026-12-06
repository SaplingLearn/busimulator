#!/usr/bin/env node
// Bake the glb wall segments for collision.
//
//   npm run collision        (node tools/bake_collision.mjs)
//
// RE-RUN THIS whenever public/models/buildings-charles-river.glb or public/data/building-models.json
// is regenerated (tools/make_building_models.py), or building-footprints.json or src/props-data.js
// changes. tools/test_collision.mjs fails with "run npm run collision" when the baked file is stale.
//
// Why: src/collision.js derives thin wall segments for what the building glb draws outside the
// building outlines (stoops, bays, piers, landmark extras; glbWallSegments()). Doing that in the
// browser meant fetching the 7 MB glb a second time just to read its triangles. This runs the
// same derivation once, here, through buildCollision() itself, and writes the result to
// public/data/collision-glb-segments.bin (format and quantization: encodeGlbSegments() in
// src/collision.js; 20 bytes a segment, millimetre coordinates). The browser loads that instead.
//
// The header carries a fingerprint of the inputs (byte length + SHA-256 of each file that can
// change the segments): the glb, the manifest and footprints (they decide which faces are
// already covered by a building outline) and props-data.js (props count as covering too).
// river.json is read, as the game does, but the river is added after the segments and cannot
// change them, so it is not fingerprinted. Node 22, no dependencies.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildCollision, encodeGlbSegments, decodeGlbSegments, BAKED_SEGMENTS_PATH } from '../src/collision.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const GLB_PATH = 'public/models/buildings-charles-river.glb';
export const BAKED_PATH = path.posix.join('public', BAKED_SEGMENTS_PATH);
/** The files whose bytes decide the segments, by role. */
export const INPUTS = {
  glb: GLB_PATH,
  models: 'public/data/building-models.json',
  footprints: 'public/data/building-footprints.json',
  props: 'src/props-data.js',
};

/** { role: { path, bytes, sha256 } } for the current INPUTS on disk. */
export function fingerprint(root = ROOT) {
  const out = {};
  for (const [role, rel] of Object.entries(INPUTS)) {
    const buf = fs.readFileSync(path.join(root, rel));
    out[role] = { path: rel, bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex') };
  }
  return out;
}

/** Roles whose fingerprint in `baked` differs from `current` (empty when up to date). */
export function staleInputs(baked, current = fingerprint()) {
  return Object.keys(current).filter((k) => baked?.[k]?.bytes !== current[k].bytes || baked?.[k]?.sha256 !== current[k].sha256);
}

function main() {
  const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
  const t0 = performance.now();
  const inputs = fingerprint();
  const glb = fs.readFileSync(path.join(ROOT, GLB_PATH));
  const riverPath = 'public/data/river.json';
  const river = fs.existsSync(path.join(ROOT, riverPath)) ? readJson(riverPath) : null;
  const col = buildCollision({ models: readJson(INPUTS.models), footprints: readJson(INPUTS.footprints), river, glb });
  // the glb segments, in the order buildCollision added them
  const segs = col.solids.filter((s) => s.kind === 'glb').map((s) => {
    const r = s.rings[0];
    return { ax: r[0], az: r[1], bx: r[2], bz: r[3], base: s.base, top: s.top };
  });
  if (segs.length !== col.stats.glbSegments) throw new Error('segment count does not match stats.glbSegments');

  const bytes = encodeGlbSegments(segs, { generator: 'tools/bake_collision.mjs', inputs });

  // round trip: same count, nothing moved more than half a millimetre
  const back = decodeGlbSegments(bytes).segments;
  let worst = 0;
  for (let i = 0; i < segs.length; i++) {
    for (const k of ['ax', 'az', 'bx', 'bz', 'base', 'top']) worst = Math.max(worst, Math.abs(back[i][k] - segs[i][k]));
  }
  if (back.length !== segs.length || worst > 0.0005 + 1e-9) throw new Error(`round trip failed: ${back.length} segments, worst error ${worst} m`);

  fs.writeFileSync(path.join(ROOT, BAKED_PATH), bytes);
  console.log(`${BAKED_PATH}: ${segs.length} segments, ${bytes.length} bytes (largest quantization error ${(worst * 1000).toFixed(3)} mm) in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
  for (const [role, f] of Object.entries(inputs)) console.log(`  ${role.padEnd(10)} ${f.path}  ${f.bytes} bytes  sha256 ${f.sha256.slice(0, 16)}...`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();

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
// Set-back doors, arcades and passages through buildings are found in the same triangles
// (tools/collision_openings.mjs) and kept in the header as `openings`; so are the steps a player can
// climb (tools/collision_steps.mjs), as `treads`. Risers between treads are left out of the segments.
// `hiding` is for src/occlusion.js: what things may be hidden behind (tools/collision_sheets.mjs).
//
// The header carries a fingerprint of the inputs (byte length + SHA-256 of each file that can
// change the segments): the glb, the manifest and footprints (they decide which faces are
// already covered by a building outline) and props-data.js (props count as covering too).
// The glb's detail tier (the node named `detail`: frames, sills, door surrounds) is never
// collision, so it is not fingerprinted either: for a glb with a detail node the glb entry is
// the triangles collision reads (positions and indices of every other node, see
// readGlbTriangles), so new detail or a repainted atlas does not make the bake stale. A glb
// without a detail node is fingerprinted whole, as before.
// river.json is read, as the game does, but the river is added after the segments and cannot
// change them, so it is not fingerprinted. Node 22, no dependencies.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildCollision, encodeGlbSegments, decodeGlbSegments, readGlbTriangles, BAKED_SEGMENTS_PATH, GLB_DETAIL_NODE } from '../src/collision.js';
import { findOpenings } from './collision_openings.mjs';
import { findSteps } from './collision_steps.mjs';
import { findSheets } from './collision_sheets.mjs';
import { aboveLand } from '../src/land.js';
import { outlinesOf, seeThrough } from '../src/occlusion.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const GLB_PATH = 'public/models/buildings-charles-river.glb';
export const BAKED_PATH = path.posix.join('public', BAKED_SEGMENTS_PATH);
/** The files whose bytes decide the segments, by role. Of the three building tiers only the glb (the
 *  silhouette): the detail and close files refine walls nobody can walk into, so they may change
 *  without a new bake. */
export const INPUTS = {
  glb: GLB_PATH,
  models: 'public/data/building-models.json',
  footprints: 'public/data/building-footprints.json',
  props: 'src/props-data.js',
  land: 'src/land-data.js', // heights are kept above the ground there
  river: 'src/land-river.js',
};

/** The glb's detail node, if any (by name, see GLB_DETAIL_NODE). */
function hasDetailNode(buf) {
  if (buf.length < 20 || buf.readUInt32LE(0) !== 0x46546c67) return false;
  const gltf = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'));
  return (gltf.nodes ?? []).some((n) => n.name === GLB_DETAIL_NODE);
}

/** { role: { path, bytes, sha256 } } for the current INPUTS on disk. */
export function fingerprint(root = ROOT) {
  const out = {};
  for (const [role, rel] of Object.entries(INPUTS)) {
    const buf = fs.readFileSync(path.join(root, rel));
    if (role === 'glb' && hasDetailNode(buf)) {
      // only what collision reads: the triangles of every node but the detail tier
      const hash = crypto.createHash('sha256');
      let bytes = 0;
      for (const { pos, idx } of readGlbTriangles(buf)) {
        for (const a of [pos, idx]) { hash.update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); bytes += a.byteLength; }
      }
      out[role] = { path: `${rel}#main`, bytes, sha256: hash.digest('hex') };
      continue;
    }
    out[role] = { path: rel, bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex') };
  }
  return out;
}

/** Roles whose fingerprint in `baked` differs from `current` (empty when up to date). */
export function staleInputs(baked, current = fingerprint()) {
  return Object.keys(current).filter((k) => baked?.[k]?.bytes !== current[k].bytes || baked?.[k]?.sha256 !== current[k].sha256);
}

/** Recesses and passages in the outlines (tools/collision_openings.mjs). */
/** The steps before the doors, in the outlines with their openings cut. */
export const bakeTreads = ({ models, footprints, glb, openings }) => findSteps(buildCollision({ models, footprints, openings }), aboveLand(readGlbTriangles(glb)));
export const bakeOpenings = ({ models, footprints, glb }) => findOpenings(buildCollision({ models, footprints }), aboveLand(readGlbTriangles(glb)));

/** What things may be hidden behind (src/occlusion.js): sheets inside the rows of buildings, and walls that are not drawn. */
export function bakeHiding({ models, footprints, glb, openings }) {
  const solids = buildCollision({ models, footprints, openings }).solids, skip = seeThrough(models);
  const { sheets, bare, lower } = findSheets(solids, readGlbTriangles(glb), skip, outlinesOf(solids, skip));
  return { sheets, bare, lower };
}

function main() {
  const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
  const t0 = performance.now();
  const inputs = fingerprint();
  const glb = fs.readFileSync(path.join(ROOT, GLB_PATH));
  const riverPath = 'public/data/river.json';
  const river = fs.existsSync(path.join(ROOT, riverPath)) ? readJson(riverPath) : null;
  const models = readJson(INPUTS.models), footprints = readJson(INPUTS.footprints);
  const openings = bakeOpenings({ models, footprints, glb });
  const { treads, flights } = bakeTreads({ models, footprints, glb, openings });
  const hiding = bakeHiding({ models, footprints, glb, openings });
  const col = buildCollision({ models, footprints, river, glb, openings, treads });
  // the glb segments, in the order buildCollision added them
  const segs = col.solids.filter((s) => s.kind === 'glb').map((s) => {
    const r = s.rings[0];
    return { ax: r[0], az: r[1], bx: r[2], bz: r[3], base: s.base, top: s.top };
  });
  if (segs.length !== col.stats.glbSegments) throw new Error('segment count does not match stats.glbSegments');

  const bytes = encodeGlbSegments(segs, { generator: 'tools/bake_collision.mjs', inputs, openings, treads, flights, hiding });

  // round trip: same count, nothing moved more than half a millimetre
  const back = decodeGlbSegments(bytes).segments;
  let worst = 0;
  for (let i = 0; i < segs.length; i++) {
    for (const k of ['ax', 'az', 'bx', 'bz', 'base', 'top']) worst = Math.max(worst, Math.abs(back[i][k] - segs[i][k]));
  }
  if (back.length !== segs.length || worst > 0.0005 + 1e-9) throw new Error(`round trip failed: ${back.length} segments, worst error ${worst} m`);

  fs.writeFileSync(path.join(ROOT, BAKED_PATH), bytes);
  console.log(`${BAKED_PATH}: ${segs.length} segments, ${openings.length} openings, ${treads.length} treads in ${flights.length} flights, ${hiding.sheets.length} sheets to hide behind (${hiding.bare.length} walls not drawn), ${bytes.length} bytes (largest quantization error ${(worst * 1000).toFixed(3)} mm) in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
  for (const [role, f] of Object.entries(inputs)) console.log(`  ${role.padEnd(10)} ${f.path}  ${f.bytes} bytes  sha256 ${f.sha256.slice(0, 16)}...`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();

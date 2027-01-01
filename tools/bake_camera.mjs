#!/usr/bin/env node
// The faces that stop the camera besides the buildings' outlines -> public/data/camera-faces.bin
//
//   npm run collision        (tools/bake_collision.mjs, then this; alone: node tools/bake_camera.mjs)
//
// The camera (src/camera-way.js) knows a building by its outline and height. What is drawn outside of that, piers, bays, porches,
// canopies, decks, roofs, it went through. Here every drawn triangle of some size that has no such solid right behind it is kept,
// two that make a rectangle as one. The detail tier is mostly frames and sills: of it only what reaches out from the wall is
// read: Warren Towers' works, whose planks and nets stand metres before the house, awnings, canopies, hedges, the landings of fire escapes. tools/test_camera.mjs fails when the file is stale.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { buildCollision, decodeGlbSegments, readGlbTriangles } from '../src/collision.js';
import { decodeDetail } from '../src/buildings.js';
import { CAMERA_FACES_PATH, decodeFaces, encodeFaces, pickFaces } from '../src/camera-faces.js';
import { edge } from '../src/world-edge.js';
import { shedRoof } from '../src/warren-works.js';
import { BAKED_PATH, ROOT, GLB_PATH, INPUTS } from './bake_collision.mjs';

export const FACES_PATH = path.posix.join('public', CAMERA_FACES_PATH), DETAIL_PATH = 'public/models/buildings-charles-river-detail.bin';
const BEHIND = 0.25;   // m behind a face: is a solid there, it stops the camera already
const OUTSIDE = 25;    // m past the border of the player's world
const LOW = 0.3;       // m: a level face lower than this is ground (the camera asks for that by itself)
const WORKS = /^warren_(plank|deck|shed|net|wrap|ply|clad|beam)|awning|canvas|shrub|canopy|fire_escape/;
const FROM = [GLB_PATH, DETAIL_PATH, INPUTS.models, INPUTS.footprints, BAKED_PATH, 'src/camera-faces.js', 'src/warren-works.js', 'tools/bake_camera.mjs'];
const file = (rel) => fs.readFileSync(path.join(ROOT, rel)), bare = (b) => (b[0] === 0x1f && b[1] === 0x8b ? zlib.gunzipSync(b) : b);

/** What the file was made from; where it differs, it is stale. */
export const madeFrom = () => Object.fromEntries(FROM.map((f) => [f, crypto.createHash('sha256').update(f === BAKED_PATH ? JSON.stringify(decodeGlbSegments(file(f)).segments.openings) : bare(file(f))).digest('hex').slice(0, 20)]));
export const readFaces = () => decodeFaces(new Uint8Array(bare(file(FACES_PATH))));

function main() {
  const t0 = performance.now(), json = (rel) => JSON.parse(file(rel).toString('utf8'));
  const col = buildCollision({ models: json(INPUTS.models), footprints: json(INPUTS.footprints), glbSegments: decodeGlbSegments(file(BAKED_PATH)).segments });
  const list = readGlbTriangles(file(GLB_PATH));
  for (const m of decodeDetail(new Uint8Array(bare(file(DETAIL_PATH))), null).children) if (WORKS.test(m.material.name)) list.push({ pos: m.geometry.attributes.position.array, idx: m.geometry.index.array });
  const SPOTS = [[1 / 3, 1 / 3, 1 / 3], [0.9, 0.05, 0.05], [0.05, 0.9, 0.05], [0.05, 0.05, 0.9], [0.48, 0.48, 0.04], [0.04, 0.48, 0.48], [0.48, 0.04, 0.48]];
  const keep = (t) => {
    if (edge.distance((t[0] + t[3] + t[6]) / 3, (t[2] + t[5] + t[8]) / 3) < -OUTSIDE) return false;
    const ux = t[3] - t[0], uy = t[4] - t[1], uz = t[5] - t[2], vx = t[6] - t[0], vy = t[7] - t[1], vz = t[8] - t[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (Math.max(t[1], t[4], t[7]) < LOW && Math.abs(ny) > 0.7) return false;
    return !SPOTS.every(([a, b, c]) => col.pointInSolid(t[0] * a + t[3] * b + t[6] * c - nx * BEHIND, t[1] * a + t[4] * b + t[7] * c - ny * BEHIND, t[2] * a + t[5] * b + t[8] * c - nz * BEHIND));
  };
  const faces = pickFaces(list, keep), drawn = faces.quad.length;
  pickFaces([{ pos: shedRoof(), idx: null }], undefined, faces);
  const raw = encodeFaces(faces, { made: madeFrom() }), packed = zlib.gzipSync(raw, { level: 9 });
  fs.writeFileSync(path.join(ROOT, FACES_PATH), packed);
  console.log(`${FACES_PATH}: ${drawn} faces (${faces.quad.reduce((a, b) => a + b, 0)} rectangles), ${packed.length} bytes (${raw.length} unpacked) in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();

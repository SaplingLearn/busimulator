#!/usr/bin/env node
// The ground that the map does not name (src/cover.js, tools/bake_cover.mjs): is all of it something, and does what stands
// there leave the streets, the paths and the houses alone?   node tools/test_cover.mjs
import fs from 'node:fs';
import { createSite } from './streets/site.mjs';
import { decodeCover, encodeCover, COVER_KINDS } from '../src/cover.js';

const J = JSON.parse(fs.readFileSync(new URL('../public/data/cover.json', import.meta.url), 'utf8')), cover = decodeCover(J);
let bad = 0; const check = (ok, what, more = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? `  (${more})` : ''}`); if (!ok) bad++; };
const S = await createSite(), at = (list, n = 3) => list.slice(0, n).map((q) => `${q.x} ${q.z}`).join(', ');

check(JSON.stringify(decodeCover(JSON.parse(JSON.stringify(encodeCover(cover))))) === JSON.stringify(cover), 'reads back what was written');
check(COVER_KINDS.every((k) => cover.areas[k].every((p) => p.every((r) => r.length >= 6 && r.every(Number.isFinite)))), 'every outline has three corners or more');

// a lattice of 3.7 m over the map
const B = S.ground.bounds; let bare = 0, none = 0; const where = [], house = ['yard', 'walk'].flatMap((k) => S.ground.areas[k] ?? []).map((p) => { const xs = p[0].filter((_, i) => !(i & 1)), zs = p[0].filter((_, i) => i & 1); return [p, Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]; });
const inside = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const garden = (x, z) => house.some(([p, x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1 && p.every((r, k) => inside(r, x, z) === !k));
for (let x = B.minX + 1; x < B.maxX; x += 3.7) for (let z = B.minZ + 1; z < B.maxZ; z += 3.7) if (S.surface(x, z) === 'base' && !garden(x, z)) { bare++; if (!S.cover(x, z)) { none++; where.push({ x: Math.round(x), z: Math.round(z) }); } }
check(none < 0.03 * bare, 'less than 3 in 100 of the ground without a name is still bare', `${none} of ${bare} places; ${at(where)}`);

const OFF = new Set(['carriageway', 'crossing', 'cycletrack', 'track', 'water', 'building', 'path', 'sidewalk', 'driveway', 'plaza']);
const lost = cover.trees.filter((t) => OFF.has(S.surface(t.x, t.z))); check(!lost.length, 'no new tree in a street, on a path or in a house', `${lost.length} of ${cover.trees.length}; ${at(lost)}`);
const tight = cover.trees.filter((t) => t.place !== 'shrub' && !S.collision.isFree(t.x, t.z, 1.4)); check(!tight.length, 'no trunk within 1.4 m of anything solid', `${tight.length}; ${at(tight)}`);
const HARD = new Set(['carriageway', 'crossing', 'cycletrack', 'track', 'water', 'building', 'path', 'driveway']);
const ends = (q) => [[0, 0], [0, 2.2], [0, -2.1], [0.85, 0], [-0.85, 0]].map(([a, b]) => S.surface(q.x + Math.cos(q.h) * a + Math.sin(q.h) * b, q.z - Math.sin(q.h) * a + Math.cos(q.h) * b));
const out = cover.stalls.filter((q) => ends(q).some((k) => HARD.has(k))); check(!out.length, 'every parking bay clear of streets, lanes, paths and houses', `${out.length} of ${cover.stalls.length}; ${at(out)}`);
console.log(bad ? `cover: ${bad} FAILED` : 'cover: all passed'); process.exit(bad ? 1 : 0);

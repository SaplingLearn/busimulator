#!/usr/bin/env node
// The plaza before the College of Communication (src/com-plaza.js, src/com-banks.js): nothing stands on a walk or in something
// else, the ground cut out at the banks is laid down whole, and a rail or hedge closes them.    node tools/test_com_plaza.mjs (1 s)
import fs from 'node:fs';
import { BANKS, COM_BENCHES, COM_CHAIRS, COM_HEDGES, COM_LAMPS, COM_TABLES, COM_TREES, FOUNTAIN, FRONT, SPHERE_BED, bankRing, comWalls, comZone, fountainAt } from '../src/com-plaza.js';
import { sinkBanks } from '../src/com-banks.js';

let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`${ok ? '  ok  ' : '  FAIL'} ${what}${more ? ` (${more})` : ''}`); };
const g = JSON.parse(fs.readFileSync(new URL('../public/data/ground.json', import.meta.url)));
const toSeg = (x, z, ax, az, bx, bz) => { const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); return Math.hypot(ax + ex * t - x, az + ez * t - z); };
const walk = (x, z) => { let d = Infinity; for (const p of g.paths) if (p.k === 'f') for (let i = 0; i + 3 < p.pts.length; i += 2) d = Math.min(d, toSeg(x, z, ...p.pts.slice(i, i + 4)) - p.w / 2); return d; };
const inBasin = (x, z, r) => { const [ox, oz] = FOUNTAIN.o, dx = x - ox, dz = z - oz, a = dx * FRONT.u[0] + dz * FRONT.u[1], b = -dx * FRONT.u[1] + dz * FRONT.u[0]; return a > FOUNTAIN.basin[0] - r && a < FOUNTAIN.w + r && b > -r && b < FOUNTAIN.d + r; };
const things = [...COM_CHAIRS.map(([x, z]) => ['chair', x, z, 0.5]), ...COM_TABLES.map(([x, z]) => ['table', x, z, 1.15]), ...COM_BENCHES.map(([x, z, h]) => ['bench', x, z, 0.3, h]), ...COM_TREES.map(([x, z]) => ['tree', x, z, 0.3]), ...COM_LAMPS.map(([x, z]) => ['lamp', x, z, 0.15]), ['sphere', SPHERE_BED.x, SPHERE_BED.z, 0.6]];
const name = ([t, x, z]) => `${t} ${x.toFixed(1)},${z.toFixed(1)}`;
{ const l = things.filter(([, x, z, r]) => walk(x, z) < r + 0.05); check(!l.length, 'nothing stands on a walk', l.map(name).join('; ')); }
{ const l = things.filter(([, x, z, r]) => inBasin(x, z, r)); check(!l.length, 'nothing stands in the fountain', l.map(name).join('; ')); }
{ const l = []; things.forEach((a, i) => things.slice(i + 1).forEach((b) => { if (Math.hypot(a[1] - b[1], a[2] - b[2]) < a[3] + b[3] + 0.1) l.push(`${name(a)} and ${name(b)}`); })); check(!l.length, 'nothing stands in anything else', l.join('; ')); }
{ const l = things.filter(([, x, z]) => !comZone(x, z)); check(!l.length, 'all of it lies in the zone the general rules leave alone', l.map(name).join('; ')); }
{ const l = COM_HEDGES.flatMap((h) => { const o = []; for (let i = 0; i + 3 < h.line.length; i += 2) for (let t = 0; t <= 1; t += 0.1) { const x = h.line[i] + (h.line[i + 2] - h.line[i]) * t, z = h.line[i + 1] + (h.line[i + 3] - h.line[i + 1]) * t; if (walk(x, z) < h.w / 2 - 0.15) o.push(`${x.toFixed(1)},${z.toFixed(1)}`); } return o; }); check(!l.length, 'the hedges leave the walks free', l.join('; ')); }
{
  const b = { pos: [], col: [], ext: [], idx: [] }, low = { pos: [], col: [], ext: [], idx: [] }, put = (x, z) => { b.pos.push(x, 0, z); b.col.push(1, 1, 1); b.ext.push(0, 0, 0, 0); return b.pos.length / 3 - 1; };
  for (let x = 370; x < 450; x += 7) for (let z = 98; z < 130; z += 5) { const q = [put(x, z), put(x + 7, z), put(x + 7, z + 5), put(x, z + 5)]; b.idx.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
  const area = (B) => { let a = 0; for (let i = 0; i < B.idx.length; i += 3) { const [p, q, r] = [0, 1, 2].map((k) => B.idx[i + k] * 3), P = B.pos; a += ((P[q + 2] - P[p + 2]) * (P[r] - P[p]) - (P[q] - P[p]) * (P[r + 2] - P[p + 2])) / 2; } return a; };
  const ring = BANKS.reduce((s, k) => { const r = bankRing(k); let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1]; return s + Math.abs(a / 2); }, 0), before = area(b);
  sinkBanks(b, low);
  check(Math.abs(before - area(b) - area(low)) < 0.05 && Math.abs(area(low) - ring) < 0.05, 'what is cut out at the banks is laid down whole, face up', `${before.toFixed(1)} = ${area(b).toFixed(1)} + ${area(low).toFixed(1)}`);
  let least = 0; for (let i = 1; i < low.pos.length; i += 3) least = Math.min(least, low.pos[i]); check(least > -2.5 && least < -2.3, 'down to the basement', `${least.toFixed(2)} m`);
}
{ const W = comWalls(), open = BANKS.filter((b) => { for (let i = 0; i + 1 < b.length; i++) for (let t = 0.05; t < 1; t += 0.1) { const s = b[i][0] + (b[i + 1][0] - b[i][0]) * t, d = b[i][1] + (b[i + 1][1] - b[i][1]) * t, x = FRONT.o[0] + FRONT.u[0] * s + FRONT.u[1] * d, z = FRONT.o[1] + FRONT.u[1] * s - FRONT.u[0] * d; if (!W.some((w) => toSeg(x, z, w.ax, w.az, w.bx, w.bz) < 0.1)) return true; } return false; }); check(!open.length, 'no way down the banks for the player'); }
check(fountainAt(0, 0).every((v, i) => v === FOUNTAIN.o[i]), 'the fountain stands where it is said to stand');
console.log(bad ? `com plaza: ${bad} FAILED` : 'com plaza: all good'); process.exit(bad ? 1 : 0);

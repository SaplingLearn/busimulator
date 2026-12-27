#!/usr/bin/env node
// The playing fields (src/sports-fields.js): has every one of ground.json its lines or its things, do the lines lie inside it and have the
// sizes of the rule book, does everything stand clear of paths and streets, and can one walk in?   node tools/test_sports.mjs
import { createSite } from './streets/site.mjs';
import { inTheWay } from './streets/alleys.mjs';
import { loadParts, bakeParts } from './streets/bake.mjs';
import { FIELDS, TRACK } from '../src/sports-data.js';
import { IN_MODELS, clipBox, onField, onMap, sportsPlan, within } from '../src/sports-fields.js';

let bad = 0; const check = (ok, what, more = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? `  (${more})` : ''}`); if (!ok) bad++; };
const S = await createSite(), P = sportsPlan(), B = S.ground.bounds, pts = (r) => Array.from({ length: r.length / 2 }, (_, i) => [r[2 * i], r[2 * i + 1]]);
const say = (l, n = 4) => l.slice(0, n).join('; ') + (l.length > n ? ` and ${l.length - n} more` : '');
const edge = (r, x, z) => { let b = 1e9; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const dx = r[i] - r[j], dz = r[i + 1] - r[j + 1], L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - r[j]) * dx + (z - r[j + 1]) * dz) / L)); b = Math.min(b, Math.hypot(r[j] + dx * t - x, r[j + 1] + dz * t - z)); } return b; };
const inMap = (x, z, m = 0) => x > B.minX + m && x < B.maxX - m && z > B.minZ + m && z < B.maxZ - m;

// ---- every field is something
const areas = S.ground.areas.pitch, own = new Map(FIELDS.map((f) => [f.area, f]));
const off = areas.map(([r], i) => { const f = own.get(i); return !f || !pts(r).every(([x, z]) => within(f.ring, x, z) || edge(f.ring, x, z) < 0.3) ? i : -1; }).filter((i) => i >= 0);
check(!off.length, `each of the ${areas.length} pitches of the map has its field, on the same ground`, off.join(' '));
const plain = areas.map((_, i) => i).filter((i) => !IN_MODELS.includes(i) && !P.lines.some((l) => l.area === i)); check(!plain.length, 'each has its lines, here or in the building models', plain.join(' '));

// ---- the lines
const BALL = new Set(['baseball', 'softball']), out = [];
for (const l of P.lines) {
  const f = own.get(l.area), slack = BALL.has(f.sport) ? 6 : 0.35; // (a coach's box is painted 15 ft outside the line, the catcher's behind home)
  for (const [x, z] of pts(l.ring)) if (l.on === 'track' ? !(within(TRACK.outer, x, z) || edge(TRACK.outer, x, z) < 0.6) || within(TRACK.inner, x, z) && edge(TRACK.inner, x, z) > 0.2 : !within(f.ring, x, z) && edge(f.ring, x, z) > slack) { out.push(`${l.area}: ${x.toFixed(1)} ${z.toFixed(1)}`); break; }
}
check(!out.length, `the ${P.lines.length} painted pieces lie inside their field`, say(out));
const odd = P.lines.filter((l) => { const r = clipBox(l.ring, B), p = pts(l.ring); let s = 0, t = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], c = p[(i + 2) % p.length], k = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); s = Math.min(s, k); t = Math.max(t, k); } return !l.ring.every(Number.isFinite) || s < -1e-9 && t > 1e-9 || r && pts(r).some(([x, z]) => !inMap(x, z, -0.01)); });
check(!odd.length, 'each is a convex piece, cut at the edge of the map', say(odd.map((l) => l.area)));
const street = new Set(['carriageway', 'crossing', 'driveway', 'path', 'sidewalk', 'cycletrack', 'track', 'building', 'water']), over = new Set();
for (const l of P.lines) for (const [x, z] of pts(l.ring)) if (inMap(x, z) && l.on !== 'track' && street.has(S.surface(x, z)) && !BALL.has(own.get(l.area).sport)) over.add(`${l.area} on ${S.surface(x, z)}`);
check(!over.size, 'none runs over a street, a path or a house', say([...over]));

// ---- the rule book
const of = (area, t) => P.things.filter((q) => q.area === area && q.t === t), gap = ([a, b]) => Math.hypot(a.x - b.x, a.z - b.z), near = (a, b, e = 0.02) => Math.abs(a - b) < e;
const span = (area) => { const r = P.lines.filter((l) => l.area === area).flatMap((l) => pts(l.ring)); let most = 0; for (const a of r) for (const b of r) most = Math.max(most, Math.hypot(a[0] - b[0], a[1] - b[1])); return most; };
const courts = FIELDS.filter((f) => f.sport === 'tennis'); check(courts.length === 13 && courts.every((f) => near(span(f.area), Math.hypot(23.774, 10.973)) && of(f.area, 'net').length === 1), 'tennis: 13 courts of 78 by 36 ft, each with a net');
check([27, 32].every((i) => near(gap(of(i, 'hoop')), 25.5, 0.2)) && FIELDS.filter((f) => f.sport === 'basketball').every((f) => of(f.area, 'hoop').length === (f.hoops ?? 2)), 'basketball: as many hoops as the map counts, 84 ft apart on the full courts');
const FT = 0.3048, bases = (i, d) => { const [a, b, c] = of(i, 'base'), e = a.w / 2 * Math.SQRT2; return near(gap([a, b]), d, e + 0.02) && near(gap([b, c]), d, e + 0.02); }; // (first and third lie inside the lines, second on its point)
check(bases(8, 90 * FT) && [0, 1, 2, 9].every((i) => bases(i, 60 * FT)), 'diamonds: 90 ft between the bases on the big one, 60 ft on the others');
check([5, 7, 12, 13, 6, 30].every((i) => of(i, 'goal').length === 2) && near(gap(of(13, 'goal')), 109.2, 0.3), 'soccer: two goals each');

// ---- what stands there
const SIZE = { goal: (t) => [t.w / 2, 0, t.d], net: (t) => [t.w / 2, 0, 0], hoop: () => [0.1, 0.9, 1], bench: (t) => [t.w / 2, 0, 0.5], dugout: (t) => [t.w / 2, 0, t.d], stand: (t) => [t.w / 2, -t.d / 2, t.d / 2], board: (t) => [t.w / 2, 0, 0.2] }, wrong = [];
let seen = 0;
for (const t of P.things) {
  if (!onMap(t, B)) continue; seen++;
  const [w, d0, d1] = SIZE[t.t]?.(t) ?? [0.1, 0, 0], c = Math.cos(t.h), s = Math.sin(t.h);
  for (let a = -1; a <= 1; a += 0.125) for (const b of [d0, d1]) { const x = t.x + a * w * c + b * s, z = t.z - a * w * s + b * c, why = inTheWay(S, x, z, 0.05) ?? (S.collision.isFree(x, z, 0.12) ? null : 'something solid'); if (why) { wrong.push(`${t.t} of ${t.area}: ${why} at ${x.toFixed(1)} ${z.toFixed(1)}`); a = 2; break; } }
}
check(!wrong.length, `the ${seen} things stand clear of paths, lanes, walls and houses`, say(wrong));
const dark = P.things.filter((t) => t.t === 'mast' && !own.get(t.area).lit); check(!dark.length, 'light masts only where the map says lit');
const under = P.things.filter((t) => t.t === 'mast' && onMap(t, B) && S.trees.some((r) => Math.hypot(r.x - t.x, r.z - t.z) < 1.5)); check(!under.length, 'no mast stands at the foot of a tree', say(under.map((t) => `${t.area}: ${t.x.toFixed(1)} ${t.z.toFixed(1)}`)));
const grown = S.trees.filter((t) => onField(t.x, t.z)), left = [...S.furniture, ...(S.places.benches ?? [])].filter((t) => onField(t.x, t.z)), post = S.lamps.filter((l) => { const f = FIELDS.find((q) => !IN_MODELS.includes(q.area) && within(q.ring, l.x, l.z)); return f && edge(f.ring, l.x, l.z) > 1; });
check(!grown.length && !left.length && !post.length, 'no tree, bin, bench or lamp stands on a field', say([...grown, ...left, ...post].map((t) => `${t.t ?? t.kind} ${t.x.toFixed(1)} ${t.z.toFixed(1)}`)));

// ---- a way in: from the middle of each field to a walk, among everything the street parts put up
const { solids } = bakeParts(S, await loadParts()), CELL = 4, grid = new Map(), key = (i, j) => i * 100003 + j;
for (const s of solids) { const r = s.r ?? Math.hypot(s.w, s.d) / 2; for (let i = Math.floor((s.x - r - 0.4) / CELL); i <= Math.floor((s.x + r + 0.4) / CELL); i++) for (let j = Math.floor((s.z - r - 0.4) / CELL); j <= Math.floor((s.z + r + 0.4) / CELL); j++) { const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s); } }
const R = 0.3, free = (x, z) => S.collision.isFree(x, z, R) && !(grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []).some((s) => { const dx = x - s.x, dz = z - s.z; if (s.r) return Math.hypot(dx, dz) < s.r + R; const c = Math.cos(s.h), q = Math.sin(s.h), a = Math.max(0, Math.abs(dx * c - dz * q) - s.w / 2), b = Math.max(0, Math.abs(dx * q + dz * c) - s.d / 2); return a * a + b * b < R * R; });
const shut = [];
for (const f of FIELDS) {
  if (IN_MODELS.includes(f.area)) continue;
  const p = pts(f.ring).filter(([x, z]) => inMap(x, z, 1)), x0 = p.reduce((s, q) => s + q[0], 0) / p.length + 1.3, z0 = p.reduce((s, q) => s + q[1], 0) / p.length + 0.7, step = 0.3, been = new Set(['0,0']); let line = [[0, 0]], done = false;
  while (line.length && !done && been.size < 900_000) { const next = []; for (const [i, j] of line) { const x = x0 + i * step, z = z0 + j * step; if (['sidewalk', 'path'].includes(S.surface(x, z)) && !within(f.ring, x, z)) { done = true; break; } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${i + a},${j + b}`; if (been.has(k) || !free(x + a * step, z + b * step)) continue; been.add(k); next.push([i + a, j + b]); } } line = next; }
  if (!done) shut.push(`${f.area} (${x0.toFixed(0)} ${z0.toFixed(0)}, ${been.size} cells)`);
}
check(!shut.length, 'from the middle of every field one can walk out to a path', say(shut));
console.log(bad ? `sports: ${bad} FAILED` : 'sports: all passed'); process.exit(bad ? 1 : 0);

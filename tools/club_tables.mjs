#!/usr/bin/env node
// How the club tables on Marsh Plaza stand (src/happenings/club-tables.js, DAYS), and who goes where between them. Offline, a few seconds:
//   node tools/club_tables.mjs            is anything too near to anything, is the way to the chapel open; how near do visitors come to each other
//   node tools/club_tables.mjs --write    finds the ways anew and when each visitor goes, writes src/happenings/club-walks.js
//   node tools/club_tables.mjs --look f.svg   draws the five days from above (green: the visitors' ways; grey: how people come)
import fs from 'node:fs';
import { FAIR } from '../src/happenings/club-tables.js';
import { WALKS } from '../src/happenings/club-walks.js';
import { createKit, solidsOf } from '../src/happenings/kit.js';
import { route } from '../src/happenings/walk.js';
import { PLAN, SEAL, at, uv } from '../src/marsh-plaza.js';
import { PROPS } from '../src/props-data.js';
import { toWorld } from '../src/frame.js';

const { DAYS, planOf, props, visitorAt, W, ROUND, GOES } = FAIR, args = process.argv.slice(2), WRITE = args.includes('--write'), r2 = (v) => Math.round(v * 100) / 100;
const LANE = 3.6;                   // m: nothing stands nearer to the axis
const TIGHT = 0.36, BY = 0.5;       // m from a walker's middle to a thing, to somebody who stands
const GATES = [[[64.2, -49], [64.3, -62.5]], [[100.8, -46.5], [103.4, -59]]]; // where people come from, west and east: through the arcades
const TOP = 25.6, LOW = 2.6, SIDE = 24;

const monument = PROPS.find((p) => p.id === 'free-at-last'), [mx, mz] = toWorld(...monument.lnglat);
const FIXED = [[SEAL.x, SEAL.z, SEAL.r], [mx, mz, 1.25]];
/** Metres from x, z to a disc [x, z, r] or a box [x, z, h, half depth, half width]; less than 0: in it. */
const off = (q, x, z) => { if (q.length === 3) return Math.hypot(q[0] - x, q[1] - z) - q[2]; const dx = x - q[0], dz = z - q[1], c = Math.cos(q[2]), s = Math.sin(q[2]), a = Math.abs(dx * c - dz * s) - q[4], b = Math.abs(-dx * s - dz * c) - q[3]; return Math.hypot(Math.max(0, a), Math.max(0, b)) + Math.min(0, Math.max(a, b)); };
const toLine = (x, z, [ax, az], [bx, bz]) => { const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))); return Math.hypot(ax + ex * t - x, az + ez * t - z); };

let seed = 7; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** All that stands on a day. */
function scene(day) {
  const kit = createKit(day); props(kit, day);
  const P = planOf(day), things = kit.things.filter((t) => t.solid && !t.moves).flatMap(solidsOf), stand = P.people.filter((p) => p.role !== 'visitor' && p.role !== 'slow'), D = DAYS[day];
  return { P, things, stand, lines: [D.fly, D.slow].filter(Boolean).map((l) => l.map((p) => at(...p))), D };
}
/** The shortest way from a to b (u, v) that keeps clear of everything; spots: other places people stand at. */
function way(S, a, b, spots, { easy = [] } = {}) {
  const C = 0.2, NU = Math.round((2 * SIDE) / C), NV = Math.round((TOP - LOW) / C), pos = (i) => [-SIDE + (i % NU) * C, LOW + Math.floor(i / NU) * C], cell = ([u, v]) => Math.round((u + SIDE) / C) + NU * Math.round((v - LOW) / C);
  const wa = at(...a), wb = at(...b), near = (x, z) => Math.min(Math.hypot(x - wa[0], z - wa[1]), Math.hypot(x - wb[0], z - wb[1]));
  const discs = [...S.stand.map((p) => [p.x, p.z]), ...spots].filter(([x, z]) => near(x, z) > 0.05);
  /** how much room there is beyond what is needed; less than 0: no way */
  const room = (u, v) => {
    const [x, z] = at(u, v); let r = 9;
    for (const q of [...S.things, ...FIXED]) if (!easy.some((e) => off(q, ...e) < 0.05)) r = Math.min(r, off(q, x, z) - TIGHT);
    const own = near(x, z); for (const [px, pz] of discs) { const need = Math.min(BY, near(px, pz) - 0.05 + own); r = Math.min(r, Math.hypot(px - x, pz - z) - need); }
    for (const l of S.lines) r = Math.min(r, toLine(x, z, ...l) - BY);
    return own < 0.45 ? Math.max(r, 0.001) : r;
  };
  const known = new Map(), roomAt = (i) => { let r = known.get(i); if (r === undefined) known.set(i, (r = room(...pos(i)))); return r; };
  const A = cell(a), B = cell(b), [bu, bv] = pos(B), g = new Map([[A, 0]]), from = new Map(), heap = [[0, A]], done = new Set();
  const push = (e) => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
  while (heap.length) {
    const [, i] = pop(); if (done.has(i)) continue; done.add(i); if (i === B) break;
    const x = i % NU, y = Math.floor(i / NU);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      if ((!dx && !dy) || x + dx < 0 || x + dx >= NU || y + dy < 0 || y + dy >= NV) continue;
      const k = i + dx + dy * NU, r = roomAt(k); if (r < 0) continue;
      const c = g.get(i) + Math.hypot(dx, dy) * C * (1 + 1.5 * Math.max(0, 0.5 - r)); if (c < (g.get(k) ?? Infinity)) { g.set(k, c); from.set(k, i); const [u, v] = pos(k); push([c + Math.hypot(u - bu, v - bv), k]); }
    }
  }
  if (!done.has(B)) return null;
  let p = [b]; for (let i = from.get(B); i !== undefined && i !== A; i = from.get(i)) p.push(pos(i)); p.push(a); p.reverse();
  // pulled straight as far as there is room
  const sees = (q, w) => { const L = Math.hypot(w[0] - q[0], w[1] - q[1]), n = Math.ceil(L / 0.08); for (let k = 0; k <= n; k++) if (room(q[0] + ((w[0] - q[0]) * k) / n, q[1] + ((w[1] - q[1]) * k) / n) < 0) return false; return true; };
  const out = [a]; for (let i = 0; i < p.length - 1;) { let k = p.length - 1; while (k > i + 1 && !sees(p[i], p[k])) k--; out.push(p[k]); i = k; }
  // the corners cut, where there is room
  const soft = [out[0]]; for (let i = 1; i + 1 < out.length; i++) { const q = out[i], cut = (w) => { const L = Math.hypot(w[0] - q[0], w[1] - q[1]), c = Math.min(0.7, L * 0.4) / L; return [q[0] + (w[0] - q[0]) * c, q[1] + (w[1] - q[1]) * c]; }, s = cut(out[i - 1]), e = cut(out[i + 1]); if (sees(s, e)) soft.push(s, e); else soft.push(q); }
  soft.push(out.at(-1)); return soft.map((q) => q.map(r2));
}

function waysOf(day, S) {
  const { P } = S, M = P.n, N = 2 * M, spots = P.spots.map((p) => [p.x, p.z]), bad = [];
  const routes = P.spots.map((p, j) => { const q = P.spots[(j + 1) % N], w = way(S, uv(p.x, p.z), uv(q.x, q.z), spots.filter((_, k) => k !== j && k !== (j + 1) % N)); if (!w) bad.push(`no way from place ${j} to the next`); return w?.slice(1, -1) ?? []; });
  const ways = P.people.map((p, i) => {
    const [u] = uv(p.x, p.z), o = ((i * 0.618) % 1) * 2 - 1, [near, far] = GATES[u < 0 ? 0 : 1], g = [near[0] + o * 0.8, near[1]];
    const w = way(S, uv(p.x, p.z), uv(...g), [], { easy: p.role === 'sleeper' ? [[p.x, p.z]] : [] }); if (!w) bad.push(`no way in for ${p.role} ${i}`);
    return [...(w ?? []).slice(1), uv(far[0] + o * 0.5, far[1]).map(r2)];
  });
  return { routes, ways, bad };
}
/** When each visitor goes: by trial, so that those who walk pass each other as far apart as can be. */
function startsOf(P, routes) {
  const M = P.n, N = 2 * M, DT = 0.25, K = ROUND / DT, w = { x: 0, z: 0, h: 0 };
  const go = routes.map((r) => Array.from({ length: Math.ceil(r.long / GOES / DT) + 3 }, (_, k) => { r.at(Math.max(0, k * DT - 0.4) * GOES, w); return [w.x, w.z]; }));
  const memo = new Map(), pair = (i, j, late) => { // j goes `late` steps after i
    const key = (i * N + j) * 1000 + late; let d = memo.get(key); if (d !== undefined) return d; d = 9;
    for (const shift of [late, late - K]) for (let k = Math.max(0, shift); k < go[i].length && k - shift < go[j].length; k++) { const a = go[i][k], b = go[j][k - shift]; d = Math.min(d, Math.hypot(a[0] - b[0], a[1] - b[1])); }
    memo.set(key, d); return d;
  };
  const worth = (s) => { let least = 9; for (let a = 0; a < M; a++) for (let b = a + 1; b < M; b++) for (let r = 0; r < N; r++) { // whoever starts earlier in the day's round is a place ahead
    const [i, j] = s[a] <= s[b] ? [a, b] : [b, a], late = s[j] - s[i]; least = Math.min(least, pair((2 * i + r) % N, (2 * j + r) % N, late), late ? pair((2 * j + r) % N, (2 * i + r + 1) % N, K - late) : 9); if (least < 0.2) return least; } return least; };
  let best = null, value = -1;
  for (let t = 0; t < 60 && value < 1.1; t++) {
    let s = Array.from({ length: M }, () => Math.floor(rnd() * K)), v = worth(s);
    for (let k = 0; k < 160; k++) { const q = [...s]; q[Math.floor(rnd() * M)] = Math.floor(rnd() * K); const z = worth(q); if (z >= v) { s = q; v = z; } }
    if (v > value) { value = v; best = s; }
  }
  return { starts: best.map((k) => k * DT), nearest: value };
}

let wrong = 0; const say = (ok, text) => { if (!ok) wrong++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${text}`); };
const found = {}, svg = [];
for (const day of Object.keys(DAYS).map(Number)) {
  const S = scene(day), { P } = S, M = P.n; console.log(`day ${day}: ${M} tables`);
  let made = WALKS[day];
  if (WRITE || !made) { const { routes, ways, bad } = waysOf(day, S); for (const b of bad) say(false, b); made = { routes, ways }; }
  const long = P.spots.map((p, j) => { const q = P.spots[(j + 1) % (2 * M)]; return route([[p.x, p.z], ...(made.routes[j] ?? []).map((w) => at(...w)), [q.x, q.z]]); });
  if (!made.starts) Object.assign(made, (({ starts }) => ({ starts }))(startsOf(P, long)));
  P.routes = long; P.starts = made.starts; found[day] = made;
  // the way to the chapel
  let lane = 9; for (const q of S.things) for (let v = LOW; v < 26; v += 0.1) for (const s of [-1, 1]) for (let u = 0; u < lane; u += 0.05) if (off(q, ...at(s * u, v)) < 0) { lane = u; break; }
  for (const p of S.stand) lane = Math.min(lane, Math.abs(uv(p.x, p.z)[0]) - 0.25);
  say(lane >= LANE, `nothing within ${lane.toFixed(2)} m of the axis`);
  // too near?
  const bodies = [...S.stand, ...P.spots], close = []; let gap = 9;
  bodies.forEach((a, i) => { bodies.forEach((b, j) => { if (j > i) { const d = Math.hypot(a.x - b.x, a.z - b.z); gap = Math.min(gap, d); if (d < 0.6) close.push(`people ${uv(a.x, a.z).map(r2)}`); } }); if (a.y === undefined || a.role !== 'sleeper') for (const q of [...S.things, ...FIXED]) if (off(q, a.x, a.z) < 0.24) close.push(`${a.role ?? 'visitor'} ${uv(a.x, a.z).map(r2)} at a thing`); });
  say(!close.length, `people stand at least ${gap.toFixed(2)} m apart${close.length ? `: ${close.slice(0, 6).join('; ')}` : ''}`);
  const over = []; const boxes = createKit(day); props(boxes, day); const T = boxes.things.filter((t) => t.solid && !t.moves), big = [];
  T.forEach((t) => { if (t.solid.w > 1.5) big.push(t); });
  T.forEach((t, i) => T.forEach((o, j) => { if (j <= i) return; for (const a of solidsOf(t)) for (const b of solidsOf(o)) { const cs = (q) => { if (q.length === 3) return [[q[0], q[1]]]; const c = Math.cos(q[2]), s = Math.sin(q[2]), l = []; for (let e = -1; e <= 1; e += 0.25) for (const [x, z] of [[e, -1], [e, 1], [-1, e], [1, e], [0, 0]]) l.push([q[0] + c * x * q[4] + s * z * q[3], q[1] - s * x * q[4] + c * z * q[3]]); return l; }; const d = Math.min(...cs(b).map((p) => off(a, ...p)), ...cs(a).map((p) => off(b, ...p))) - (a.length === 3 && b.length === 3 ? b[2] : 0); if (d < 0.05 && !(t.solid.w > 1.5 && o.solid.w < 0.6)) over.push(`${uv(t.x, t.z).map(r2)} and ${uv(o.x, o.z).map(r2)}`); } }));
  say(!over.length, `things stand clear of each other${over.length ? `: ${[...new Set(over)].join('; ')}` : ''}`);
  // the visitors, all of a day's rounds, as the game moves them
  let nearest = 9, where = ''; const pos = Array.from({ length: M }, () => [0, 0]), going = [];
  for (let t = 0; t < 2 * M * ROUND; t += 0.1) { for (let b = 0; b < M; b++) { going[b] = visitorAt(P, b, t)[0] < 0; pos[b][0] = W.x; pos[b][1] = W.z; } for (let a = 0; a < M; a++) for (let b = a + 1; b < M; b++) { const d = Math.hypot(pos[a][0] - pos[b][0], pos[a][1] - pos[b][1]); if (d < nearest) { nearest = d; where = `${t.toFixed(0)} s, ${uv(...pos[a]).map(r2)}${going[a] && going[b] ? '' : ', one stands'}`; } } }
  say(nearest >= 0.45, `visitors come no nearer than ${nearest.toFixed(2)} m (${where}); the longest way ${Math.max(...long.map((r) => r.long)).toFixed(0)} m`);
  // the picture
  const X = (day - 1) * 520, F = 10, pt = ([u, v]) => `${(X + 260 + u * F).toFixed(1)},${(290 - v * F).toFixed(1)}`, w2 = (x, z) => pt(uv(x, z)), g = [];
  g.push(`<rect x="${X + 3}" y="0" width="514" height="300" fill="#c6b0a7"/><circle cx="${X + 260}" cy="${290 - PLAN.seal.v * F}" r="${SEAL.r * F}" fill="#474a52"/><text x="${X + 12}" y="20" font-size="14">day ${day}</text>`);
  { const [u, v] = uv(mx, mz); g.push(`<rect x="${X + 260 + u * F - 9}" y="${290 - v * F - 9}" width="18" height="18" fill="#888"/>`); }
  for (const w of made.ways) g.push(`<polyline points="${w.map(pt).join(' ')}" fill="none" stroke="#777" stroke-width=".6"/>`);
  for (const r of long) g.push(`<polyline points="${r.points.map((p) => w2(...p)).join(' ')}" fill="none" stroke="#287a3c" stroke-width="1"/>`);
  for (const l of S.lines) g.push(`<polyline points="${l.map((p) => w2(...p)).join(' ')}" fill="none" stroke="#1c62b0" stroke-dasharray="4 3"/>`);
  for (const q of S.things) if (q.length === 3) g.push(`<circle cx="${w2(q[0], q[1]).split(',')[0]}" cy="${w2(q[0], q[1]).split(',')[1]}" r="${Math.max(1.2, q[2] * F)}" fill="#333"/>`); else { const c = Math.cos(q[2]), s = Math.sin(q[2]); g.push(`<polygon points="${[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => w2(q[0] + c * a * q[4] + s * b * q[3], q[1] - s * a * q[4] + c * b * q[3])).join(' ')}" fill="${q[4] > 0.9 ? '#b3302a' : '#6a4a30'}"/>`); }
  for (const p of [...S.stand, ...P.spots]) { const [x, y] = w2(p.x, p.z).split(','); g.push(`<circle cx="${x}" cy="${y}" r="2.4" fill="${p.role ? '#22408a' : '#fff'}"/>`); }
  svg.push(...g);
}
if (WRITE) fs.writeFileSync(new URL('../src/happenings/club-walks.js', import.meta.url), `// Written by node tools/club_tables.mjs --write. For each day, all in u, v of src/marsh-plaza.js:\n// routes: the corners between one place before the tables and the next; ways: how everybody comes, backwards; starts: when in a round each visitor goes (s).\nexport const WALKS = {\n${Object.entries(found).map(([d, w]) => `  ${d}: {\n    starts: ${JSON.stringify(w.starts)},\n    routes: [\n${w.routes.map((r) => `      ${JSON.stringify(r)},`).join('\n')}\n    ],\n    ways: [\n${w.ways.map((r) => `      ${JSON.stringify(r)},`).join('\n')}\n    ],\n  },`).join('\n')}\n};\n`);
const look = args.indexOf('--look'); if (look >= 0) fs.writeFileSync(args[look + 1], `<svg xmlns="http://www.w3.org/2000/svg" width="2600" height="300" viewBox="0 0 2600 300">${svg.join('')}</svg>`);
console.log(wrong ? `${wrong} FAILED` : 'all good'); process.exit(wrong ? 1 : 0);

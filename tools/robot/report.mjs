// The robot's findings joined into places, sorted by how much a player would mind, and written as
// a list, a readable report and a map.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fromWorld } from '../../src/frame.js';
import { blockerAt } from './static.mjs';

/** kind -> [how much a player minds (0..100), title, what it means] */
export const KINDS = {
  trapped: [100, 'Trapped', 'a spot the player cannot leave in any direction'],
  thrown: [98, 'Thrown', 'the player is moved in one frame farther than anyone can go'],
  'slipped through': [96, 'Slipped through a wall', 'the player crossed a wall of the collision world'],
  'walks on air': [94, 'No floor', 'the player stands over the open rail cut'],
  'bike inside a wall': [93, 'Bike inside a wall', 'getting on puts the player into a wall'],
  'platform out of reach': [78, 'Platform out of reach', 'no way on foot from the street onto the platform'],
  'path blocked': [80, 'Path blocked', 'a mapped path or sidewalk with no way 0.6 m wide, within 3 m either side'],
  'door out of reach': [72, 'Door out of reach', 'a drawn door nobody can stand in front of'],
  'invisible wall': [70, 'Invisible wall', 'the player is stopped and nothing is drawn there'],
  'closed recess': [44, 'Closed recess', 'the player is stopped in front of a drawn recess (a set-back door or window) instead of walking into it'],
  'walks on water': [66, 'Walks on water', 'water the player can walk on'],
  'walk-through': [60, 'Drawn but not solid', 'the player walks through something drawn'],
  'high step': [58, 'Step too high', 'one step changes the height by more than 0.20 m'],
  edge: [8, 'Edge to hop down', 'an edge higher than a step: the player can hop down from it, not up onto it'],
  'crossing without ramp': [55, 'Crossing without a ramp', 'a kerb is left on the line people walk'],
  shaking: [50, 'Shaking', 'the player jitters on the spot between two things'],
  stuck: [40, 'Stuck on a path', 'going along a mapped path, no progress for 3.5 s even when trying both sides'],
  'path pinched': [30, 'Path pinched', 'the path itself is blocked, but there is a way round within 3 m'],
  'cut off': [5, 'Cut off', 'open ground that no route reaches'],
};
export const WORST = new Set(['trapped', 'thrown', 'slipped through', 'walks on air', 'bike inside a wall']);
const REACH = { edge: 6, 'walk-through': 1.6, 'invisible wall': 3, 'closed recess': 3, 'high step': 3, 'walks on water': 12, 'walks on air': 6, stuck: 2, shaking: 1.5, 'path blocked': 3, 'path pinched': 3, 'door out of reach': 1.5 };

/** Findings of one kind (and one touched thing, for walk-throughs) at one spot become one place. */
export function join(all, w) {
  const out = [], by = new Map();
  all.sort((a, b) => (KINDS[b.kind]?.[0] ?? 0) - (KINDS[a.kind]?.[0] ?? 0) || b.n - a.n || a.x - b.x || a.z - b.z);
  for (const f of all) {
    const r = f.kind === 'walk-through' && f.touch === 'building' || /invisible|recess/.test(f.kind) && f.osm ? 12 : REACH[f.kind] ?? 2, g = f.kind + (f.kind === 'walk-through' ? f.touch : /invisible|recess/.test(f.kind) ? f.osm ?? '' : ''), c = 4;
    let m = by.get(g); if (!m) by.set(g, (m = new Map()));
    let hit = null; const i0 = Math.floor(f.x / c), j0 = Math.floor(f.z / c), n = Math.ceil(r / c);
    for (let i = -n; i <= n && !hit; i++) for (let j = -n; j <= n && !hit; j++) for (const o of m.get(`${i0 + i},${j0 + j}`) ?? []) if (Math.hypot(o.x - f.x, o.z - f.z) <= r) { hit = o; break; }
    if (hit) { hit.n += f.n; hit.len += f.len; hit.much = Math.max(hit.much, f.much); if (!hit.how.startsWith('--replay') && f.how.startsWith('--replay')) { hit.how = f.how; hit.step = f.step; } continue; }
    const o = { ...f }; out.push(o); const k = `${i0},${j0}`; if (!m.has(k)) m.set(k, []); m.get(k).push(o);
  }
  // how busy the spot is: the nearer to Commonwealth Avenue and to a walking line, the more people meet it
  for (const f of out) {
    const n = w.net.nearestWalkNode(f.x, f.z, 60), d = n >= 0 ? Math.hypot(w.net.walk.nodes[n].x - f.x, w.net.walk.nodes[n].z - f.z) : 60;
    const busy = w.places.nodeDay && n >= 0 ? Math.min(1, w.places.nodeDay[n] / 2.5) : 0;
    f.score = (KINDS[f.kind]?.[0] ?? 10) + busy * 14 - Math.min(8, d / 5) + Math.min(4, Math.log2(1 + f.len));
    if (f.kind === 'walk-through' && /building/.test(f.touch) && !f.osm) f.osm = blockerAt(w, f.x, f.z, true);
    if (f.kind === 'walk-through' && /detail/.test(f.touch)) f.score -= 12;
    if (f.kind === 'invisible wall') f.score += Math.min(6, f.much * 4) - 3;
    if (f.osm === undefined) f.osm = null;
    [f.lng, f.lat] = fromWorld(f.x, f.z);
    f.view = viewOf(f, w);
  }
  return out.sort((a, b) => b.score - a.score || a.x - b.x);
}

/** A camera that sees the spot: a few metres back, outdoors, nothing solid between. */
export function viewOf(f, w) {
  const col = w.collision; let best = null;
  const d0 = Number.isFinite(f.dir) ? f.dir * Math.PI / 180 : 0;
  for (const back of [3.5, 2.5, 5, 1.6]) for (let k = 0; k < 12; k++) {
    const a = d0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 6; // look along a from behind
    let ok = true; for (let s = 0.4; s <= back + 0.3 && ok; s += 0.3) ok = !col.pointInSolid(f.x + Math.sin(a) * s, 1.7, f.z + Math.cos(a) * s);
    if (ok) { best = { a, back }; break; }
    if (best) break;
  }
  best ??= { a: d0, back: 1.6 };
  const [lng, lat] = fromWorld(f.x + Math.sin(best.a) * best.back, f.z + Math.cos(best.a) * best.back);
  return `?view=street&lng=${lng.toFixed(6)}&lat=${lat.toFixed(6)}&yaw=${(best.a * 180 / Math.PI).toFixed(0)}&eye=1.7&pitch=${(-Math.atan2(1.0, best.back) * 180 / Math.PI).toFixed(0)}&hour=13&t=40`;
}

const r1 = (v) => +v.toFixed(2);
export function writeReport({ places, w, out, info }) {
  fs.mkdirSync(out, { recursive: true });
  const clean = places.map((f) => ({ kind: f.kind, score: r1(f.score), x: r1(f.x), z: r1(f.z), lng: +f.lng.toFixed(6), lat: +f.lat.toFixed(6), touch: f.touch, osm: f.osm, much: r1(f.much), times: f.n, how: f.how, ...(f.step ? { step: f.step } : {}), seed: info.seed, view: f.view, ...(f.explained ? { explained: f.explained } : {}) }));
  fs.writeFileSync(path.join(out, 'robot-findings.json'), '[\n' + clean.map((c) => JSON.stringify(c)).join(',\n') + '\n]\n');
  const open = clean.filter((f) => !f.explained), kinds = Object.keys(KINDS).filter((k) => clean.some((f) => f.kind === k));
  const L = [];
  L.push('# What the robot found', '', `Written by \`node tools/robot.mjs${info.quick ? ' --quick' : ''}\` (seed ${info.seed}): ${info.tasks.toLocaleString('en')} walks, ${(info.steps / 1e6).toFixed(1)} million steps of the game's own player. Do not edit by hand; what is known and accepted goes into \`tools/robot/explained.json\`.`, '',
    'Every place has a link for the game (`npm run dev`, then add it to the address) and a way to repeat it: `node tools/robot.mjs --replay <walk>`. All places are in `robot-findings.json`, on the plan in `robot-map.png`.', '',
    '| Kind | Open | Explained | Meaning |', '|---|---|---|---|');
  for (const k of kinds) L.push(`| ${KINDS[k][1]} | ${open.filter((f) => f.kind === k).length} | ${clean.filter((f) => f.kind === k && f.explained).length} | ${KINDS[k][2]} |`);
  const row = (f, i) => `| ${i + 1} | ${f.touch}${f.osm && f.osm !== f.touch ? ` (${f.osm})` : ''} | ${f.x}, ${f.z} | ${f.much} | ${f.how.replace(/^--replay /, '').replace(/\|/g, '/')}${f.step ? `, step ${f.step}` : ''} | [look](${f.view}) |`;
  L.push('', '## The thirty worst', '', '| | Kind | What | x, z | How | View |', '|---|---|---|---|---|---|');
  open.slice(0, 30).forEach((f, i) => L.push(`| ${i + 1} | ${KINDS[f.kind][1]} | ${f.touch}${f.osm && f.osm !== f.touch ? ` (${f.osm})` : ''} | ${f.x}, ${f.z} | ${f.how.replace(/^--replay /, '')}${f.step ? `, step ${f.step}` : ''} | [look](${f.view}) |`));
  // for the building crews
  const osm = new Map(); for (const f of open) if (f.osm && f.osm !== 'river' && f.kind !== 'cut off') { if (!osm.has(f.osm)) osm.set(f.osm, []); osm.get(f.osm).push(f); }
  if (osm.size) {
    L.push('', '## By building', '', '| OSM id | Name | Places |', '|---|---|---|');
    const nameOf = new Map(w.collision.solids.filter((s) => s.osm).map((s) => [s.osm, s.name]));
    for (const [id, fs2] of [...osm].sort((a, b) => b[1].reduce((s, f) => s + f.score, 0) - a[1].reduce((s, f) => s + f.score, 0)).slice(0, 80)) {
      const c = {}; for (const f of fs2) (c[KINDS[f.kind][1]] ??= []).push(`${f.x}, ${f.z}`);
      L.push(`| ${id} | ${nameOf.get(id) ?? ''} | ${Object.entries(c).map(([k, v]) => `${k}: ${v.slice(0, 5).join('; ')}${v.length > 5 ? ` and ${v.length - 5} more` : ''}`).join('. ')} |`);
    }
  }
  for (const k of kinds) {
    const list = open.filter((f) => f.kind === k); if (!list.length) continue;
    L.push('', `## ${KINDS[k][1]}`, '', `${KINDS[k][2][0].toUpperCase()}${KINDS[k][2].slice(1)}.${list.length > 60 ? ` The first 60 of ${list.length}.` : ''}`, '', '| | What | x, z | Size | How | View |', '|---|---|---|---|---|---|');
    list.slice(0, 60).forEach((f, i) => L.push(row(f, i)));
  }
  const ex = clean.filter((f) => f.explained);
  if (ex.length) { L.push('', '## Explained', '', '| Kind | Where | Why it is all right |', '|---|---|---|'); const g = new Map(); for (const f of ex) { const q = `${f.kind}|${f.explained}`; if (!g.has(q)) g.set(q, []); g.get(q).push(f); } for (const [q, l] of g) L.push(`| ${KINDS[l[0].kind][1]} | ${l.slice(0, 4).map((f) => `${f.x}, ${f.z}`).join('; ')}${l.length > 4 ? ` and ${l.length - 4} more` : ''} | ${q.split('|')[1]} |`); }
  fs.writeFileSync(path.join(out, 'robot-report.md'), L.join('\n') + '\n');
  fs.writeFileSync(path.join(out, 'robot-map.png'), map(open, w));
}

/** The plan: streets, paths and buildings in greys, every place a dot, the worst largest. */
function map(places, w) {
  const B = w.bounds, S = 0.8, W = Math.ceil((B.maxX - B.minX) * S), H = Math.ceil((B.maxZ - B.minZ) * S), px = Buffer.alloc(W * H * 3, 0xf4);
  const put = (i, j, c) => { if (i >= 0 && j >= 0 && i < W && j < H) { const o = (j * W + i) * 3; px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; } };
  const line = (p, hw, c) => { for (let k = 0; k + 3 < p.length; k += 2) { const n = Math.ceil(Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]) * S * 1.5) + 1; for (let q = 0; q <= n; q++) disc(p[k] + (p[k + 2] - p[k]) * q / n, p[k + 1] + (p[k + 3] - p[k + 1]) * q / n, hw, c); } };
  const disc = (x, z, r, c) => { const cx = (x - B.minX) * S, cz = (z - B.minZ) * S, R = r * S; for (let j = Math.floor(cz - R); j <= cz + R; j++) for (let i = Math.floor(cx - R); i <= cx + R; i++) if ((i - cx) ** 2 + (j - cz) ** 2 <= R * R + 0.3) put(i, j, c); };
  for (const r of w.ground.roads) line(r.pts, r.w / 2, [205, 207, 212]);
  for (const r of w.ground.paths) line(r.pts, 0.8, [226, 222, 212]);
  for (const s of w.collision.solids) if (!s.open && s.base < 2) for (let z = s.minZ; z <= s.maxZ; z += 1 / S) { const xs = []; for (const r of s.rings) for (let a = 0, b = r.length - 2; a < r.length; b = a, a += 2) if ((r[a + 1] > z) !== (r[b + 1] > z)) xs.push((r[b] - r[a]) * (z - r[a + 1]) / (r[b + 1] - r[a + 1]) + r[a]); xs.sort((p, q) => p - q); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = xs[k]; x <= xs[k + 1]; x += 1 / S) put(Math.round((x - B.minX) * S), Math.round((z - B.minZ) * S), s.kind === 'river' ? [190, 214, 230] : [168, 170, 176]); }
  for (const f of [...places].reverse()) { const v = KINDS[f.kind][0]; disc(f.x, f.z, v >= 90 ? 9 : v >= 65 ? 6 : v >= 40 ? 4 : 2.5, v >= 90 ? [200, 0, 40] : v >= 65 ? [230, 110, 0] : v >= 40 ? [40, 90, 200] : [120, 140, 150]); }
  const raw = Buffer.alloc((W * 3 + 1) * H); for (let j = 0; j < H; j++) px.copy(raw, j * (W * 3 + 1) + 1, j * W * 3, (j + 1) * W * 3);
  const crc = (b) => { let c = ~0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
  const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(d.length, 0); b.copy(o, 4); o.writeUInt32BE(crc(b), b.length + 4); return o; };
  const head = Buffer.alloc(13); head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

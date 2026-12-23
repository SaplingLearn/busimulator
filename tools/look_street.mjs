// Look at one part alone: 0.5, 2, 10 and 50 m away, by day, at night, and at night under a lamp, on one
// sheet, in a few seconds. No server and no build needed.
//
//   node tools/look_street.mjs manholes                      the first item of the part -> tools/cache/look/manholes.png
//   node tools/look_street.mjs manholes --item 12            another one
//   node tools/look_street.mjs manholes --at 323,10          the one nearest to world x, z
//   node tools/look_street.mjs manholes --turn 180           from the other side (degrees; 0: from the front)
//   node tools/look_street.mjs manholes --game               the same item in the real game too (about 40 s more)
//   node tools/look_street.mjs --kit                       every shape of the kit -> docs/streets/kit.png
//   node tools/look_street.mjs manholes --wide               two more pictures from 4 m up
//   The last row compares the shape the game draws from afar (src/furniture) with the close-up.
//   --out FILE   --hours 13,21   --dist 0.5,2,10,50   --size 480x320
//
// It uses the game's light, sky and material (src/streets.js). What the game itself stands at that place (lamp
// posts, signal posts, furniture, trunks) is plain grey. The lamp of the third row is not in the game yet.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createSite, ROOT } from './streets/site.mjs';
import { loadParts, bakeParts } from './streets/bake.mjs';
import { Builder, encode, worldQuad } from './streets/builder.mjs';
import { FURNITURE_TYPES } from '../src/street-furniture-place.js';
import { Pen, toneAt } from '../src/furniture/shared.js';
import { GALLERY } from './streets/gallery.mjs';

const args = process.argv.slice(2), opt = {}; let id = null;
while (args.length) { const a = args.shift(); if (a === '--kit' || a === '--game' || a === '--wide') opt[a.slice(2)] = true; else if (a.startsWith('--')) opt[a.slice(2)] = args.shift(); else id = a; }
if (!id && !opt.kit) { console.error('usage: node tools/look_street.mjs <part> [--item n | --at x,z] [--turn deg] [--game] | --kit'); process.exit(2); }
const [w, h] = (opt.size ?? (opt.kit ? '300x220' : '480x320')).split('x').map(Number);
const file = path.resolve(opt.out ?? path.join(ROOT, opt.kit ? 'docs/streets/kit.png' : `tools/cache/look/${id}${opt.item ? `-${opt.item}` : opt.at ? `-at${opt.at.replace(',', '_')}` : ''}${opt.turn ? `-turn${opt.turn}` : ''}.png`));
fs.mkdirSync(path.dirname(file), { recursive: true });

/** The box of the quads of item i, and their number. */
function measure(B, i) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], v = new Float64Array(12); let n = 0;
  for (let q = 0; q < B.n; q++) { if (B.own[q] !== i) continue; n++; worldQuad(B, q, v); for (let k = 0; k < 12; k++) { lo[k % 3] = Math.min(lo[k % 3], v[k]); hi[k % 3] = Math.max(hi[k % 3], v[k]); } }
  return { lo, hi, tris: 2 * n, mid: lo.map((a, k) => (a + hi[k]) / 2), size: Math.hypot(...lo.map((a, k) => hi[k] - a)) };
}
const COLORS = { carriageway: 0x838489, crossing: 0x838489, driveway: 0x939392, sidewalk: 0xd6d1c6, cycletrack: 0xa04c37, grass: 0x98bb7d };
let job, game = null;
if (opt.kit) {
  const B = new Builder(); B.part = 'kit';
  GALLERY.forEach(([, fn], i) => B.at(i * 40, 0, 0, fn, { tone: 0 }));
  for (const p of B.problems) console.log('PROBLEM', GALLERY[Math.round(p[2] / 40)]?.[0], p[1]);
  const shots = GALLERY.map(([label, , view], i) => {
    const m = measure(B, i), d = m.size * (view ? 0.85 : 1.15) + 0.02, up = view ? 1.0 : 0.45, dir = [0.42, up, 0.8], L = Math.hypot(...dir);
    return { label: `${label} [${m.tris}]`, hour: 13, ground: 0, color: 0xb9bcc2, fov: 50, look: m.mid, eye: m.mid.map((v, k) => v + (dir[k] / L) * d) };
  });
  job = { data: encode(B).raw.toString('base64'), shots, cols: 6, w, h, title: 'The street kit (tools/streets/kit.mjs). In brackets: triangles of the whole picture.' };
} else {
  const S = await createSite(), { B, solids } = bakeParts(S, await loadParts([id]));
  if (!B.items.length) { console.error(`${id} drew nothing`); process.exit(1); }
  let i = Number(opt.item ?? 0);
  if (opt.at) { const [x, z] = opt.at.split(',').map(Number); let best = Infinity; B.items.forEach((t, k) => { const d = Math.hypot(t.x - x, t.z - z); if (d < best) { best = d; i = k; } }); }
  const it = B.items[Math.max(0, Math.min(B.items.length - 1, i))], m = measure(B, B.items.indexOf(it)), ground = it.standing ? S.foot(it.x, it.z) : S.y(it.x, it.z);
  const near = B.items.map((t) => Math.hypot(t.x - it.x, t.z - it.z) < 60), a = it.h + ((Number(opt.turn ?? 0) + 25) * Math.PI) / 180, dir = [Math.sin(a), Math.cos(a)];
  const context = [], close = (o) => Math.hypot(o.x - it.x, o.z - it.z) < 12;
  for (const l of S.lamps.filter(close)) for (let y = 0; y < l.height; y += y < 1 ? 1 * l.scale : l.height) context.push({ x: l.x, z: l.z, y, h: y < 0.5 ? 1 * l.scale : l.height - y, r: S.lampRadius(l, y + 0.001), top: S.lampRadius(l, y < 0.5 ? l.scale * 0.999 : l.height) });
  for (const p of [...S.signals.poles, ...S.signals.posts, ...S.signals.bikePosts].filter(close)) context.push({ x: p.x, z: p.z, y: 0, w: p.size, d: p.size, h: p.height });
  // the shapes of src/furniture as the game draws them from afar: of the other things round it, and of this part itself
  const others = { pos: [], nrm: [], col: [] }, mine = { pos: [], nrm: [], col: [] };
  for (const f of S.furniture) {
    const d = FURNITURE_TYPES[f.t], to = B.replaces.includes(f.t) ? mine : others; if (!d?.mid || Math.hypot(f.x - it.x, f.z - it.z) > 45) continue;
    const o = new Pen(d.of.materials); d.mid(o, f.v, f); const c = Math.cos(f.h), s = Math.sin(f.h), tone = toneAt(d.of.id, f.x, f.z), y = S.foot(f.x, f.z);
    for (let k = 0; k < o.pos.length; k += 3) { const [x, yy, z] = o.pos.slice(k, k + 3), [a, b, e] = o.nrm.slice(k, k + 3); to.pos.push(f.x + x * c + z * s, y + yy, f.z - x * s + z * c); to.nrm.push(a * c + e * s, b, -a * s + e * c); for (let q = 0; q < 3; q++) to.col.push(o.col[k + q] * (1 + o.vary[k / 3] * tone)); }
  }
  for (const f of S.furniture.filter(close)) { if (FURNITURE_TYPES[f.t]) continue; const s = S.furnitureSize(f.t) ?? (f.t === 'sign' || f.t === 'blade' ? [0.025, 0.025, 2.6] : null); if (s) context.push({ x: f.x, z: f.z, y: 0, w: 2 * s[0], d: 2 * s[1], h: s[2], turn: f.h }); }
  for (const t of S.trees.filter(close)) context.push({ x: t.x, z: t.z, y: 0, r: t.trunk, top: t.trunk * 0.7, h: t.trunkH });
  const dist = (opt.dist ?? '0.5,2,10,50').split(',').map(Number), hours = (opt.hours ?? '13,21').split(',').map(Number), shots = [];
  const rows = [...hours.map((hour) => ({ hour })), ...(hours.some((x) => x > 19 || x < 6) ? [{ hour: 21, lamp: true }] : [])];
  for (const r of rows) for (const d of dist) {
    const look = d < 1.5 ? m.mid : [m.mid[0], Math.min(m.mid[1], ground + 1.5), m.mid[2]];
    const far = d < 1.5 ? d + Math.min(0.4, m.size * 0.3) : d, eye = d < 1.5 ? [look[0] + dir[0] * far * 0.75, look[1] + far * 0.66, look[2] + dir[1] * far * 0.75] : [look[0] + dir[0] * d, ground + 1.65, look[2] + dir[1] * d];
    shots.push({ ...r, eye, look, ground, color: COLORS[S.surface(it.x, it.z)] ?? 0xcdc7b8, label: `${d} m, ${r.hour}:00${r.lamp ? ', under a lamp' : ''}${d > 40 ? ' (the game stops at 40 m)' : ''}` });
  }
  if (mine.pos.length) for (const [d, far] of [[3, true], [3, false], [40, true], [40, false]]) { const look = m.mid; shots.push({ hour: 13, far, fov: d > 10 ? 2 * Math.atan(Math.max(1.4, m.size) / 40) * 57.3 : 60, eye: [look[0] + dir[0] * d, ground + 1.65, look[2] + dir[1] * d], look, ground, color: COLORS[S.surface(it.x, it.z)] ?? 0xcdc7b8, label: `${far ? 'the shape from AFAR' : 'the close-up'}, ${d} m${d > 10 ? ' (zoomed)' : ''}` }); }
  if (opt.wide) for (const far of [true, false]) shots.push({ hour: 13, far, eye: [it.x + dir[0] * 14, ground + 4, it.z + dir[1] * 14], look: [it.x, ground, it.z], ground, color: 0xd8d2c4, label: `${far ? 'from afar' : 'close-up'}, 14 m, from 4 m up` });
  job = { others, mine, data: encode(B, [], (q) => near[B.own[q]]).raw.toString('base64'), shots, cols: dist.length, w, h, context, title: `${id}: item ${B.items.indexOf(it)} of ${B.items.length} at x ${it.x.toFixed(1)} z ${it.z.toFixed(1)}, ${m.tris} triangles, on ${S.surface(it.x, it.z)}. Seen from ${Number(opt.turn ?? 0)} + 25 degrees off its front (+z); the road is on the other side of the front` };
  console.log(job.title);
  if (opt.game) game = shots.filter((s) => !s.lamp && s.far === undefined && Math.hypot(s.eye[0] - s.look[0], s.eye[2] - s.look[2]) < 15).map((s, k) => { const [lng, lat] = S.fromWorld(s.eye[0], s.eye[2]), dx = s.look[0] - s.eye[0], dz = s.look[2] - s.eye[2]; return `${String(k).padStart(2, '0')}-${s.hour}h=view=street&lng=${lng.toFixed(7)}&lat=${lat.toFixed(7)}&yaw=${((Math.atan2(-dx, -dz) * 180) / Math.PI).toFixed(2)}&eye=${s.eye[1].toFixed(3)}&pitch=${((Math.atan2(s.look[1] - s.eye[1], Math.hypot(dx, dz)) * 180) / Math.PI).toFixed(2)}&hour=${s.hour}`; });
  if (opt.game) fs.writeFileSync(path.join(ROOT, `tools/cache/look/${id}.bin`), encode(B, solids).bytes); // the game is shown this file
}

// a page of vite's own, on a free port
const { createServer } = await import('vite');
const server = await createServer({ root: ROOT, configFile: false, logLevel: 'error', server: { port: 0, hmr: false, watch: null }, optimizeDeps: { include: ['three'] } });
await server.listen();
const port = server.httpServer.address().port, { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = false;
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => { failed = true; console.log('page error:', e.message); });
  page.on('console', (m) => { if (m.type() === 'error') console.log('page:', m.text()); });
  await page.goto(`http://localhost:${port}/tools/streets/look.html`);
  await page.waitForFunction(() => window.ready, null, { timeout: 30000 });
  fs.writeFileSync(file, Buffer.from(await page.evaluate((j) => window.sheet(j), job), 'base64'));
  console.log(path.relative(ROOT, file));
} finally { await browser.close(); }
if (game) { // the real game, everything baked afresh; the 50 m picture shows nothing of the tier there
  const { spawn } = await import('node:child_process');
  const dir = file.replace(/\.png$/, '-game');
  await new Promise((ok, no) => spawn('node', [path.join(ROOT, 'tools/shoot.cjs'), String(port), dir, '--size', '960x540', '--sheet', '--also', `streetsFile=tools/cache/look/${id}.bin`, ...game], { stdio: 'inherit' }).on('close', (c) => (c ? no(new Error('shoot.cjs failed')) : ok())));
}
await server.close();
process.exit(failed ? 1 : 0);

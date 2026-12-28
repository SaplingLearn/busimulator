// Screenshots of the running game, for looking at buildings while working on them.
//
//   npm run build && npx vite preview --port 4201 --strictPort &
//   node tools/shoot.cjs 4201 <outdir> [options] [target ...]
//
// A target is one of
//   way/29936567                 a building by OSM id: finds its longest reachable walls itself and
//                                shoots each from the street, always from outside every footprint
//   name='view=street&lng=..&lat=..&yaw=..&eye=..&pitch=..'   a fixed view (CLAUDE.md, query params)
// Options (before or after the targets)
//   --views front,rake,close     per wall: front = square on from --dist; rake = along the wall;
//                                close = 3 m away at door height (default front,close)
//   --sides 2                    how many walls per building      --dist 14   metres for `front`
//   --hour 13,21                 one picture per hour             --quality high
//   --size 960x540               --sheet                          one contact sheet (needs montage)
//   --also 'a=b&c=d'             more query parameters
//   --mesa                       draw with Mesa instead of SwiftShader; run it under `xvfb-run -a`.
//                                Closer than about 2 m to a long wall SwiftShader shifts the paint in
//                                one of the wall's two triangles by up to half a metre: windows that
//                                look torn along a slanting line, beside their frames. Not the game.
// The page is loaded once and the camera moved, so extra pictures cost a few seconds each. Prints
// draw calls and triangles per picture, and any page error. Playwright: a global install is fine.
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2), port = argv.shift(), out = argv.shift();
const opt = { views: 'front,close', sides: '2', dist: '14', hour: '13', quality: 'high', size: '960x540' }, flags = new Set(), targets = [];
while (argv.length) {
  const a = argv.shift();
  if (a === '--sheet' || a === '--mesa') flags.add(a.slice(2));
  else if (a.startsWith('--')) opt[a.slice(2)] = argv.shift();
  else targets.push(a);
}
if (!port || !out || !targets.length) { console.error('usage: node tools/shoot.cjs <port> <outdir> [options] <way/id | name=query> ...'); process.exit(2); }

(async () => {
  const { toWorld, fromWorld } = await import(path.join(ROOT, 'src/frame.js'));
  const feet = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/building-footprints.json'), 'utf8'))
    .map((f) => ({ osm: f.osm, rings: f.rings.map((r) => r.map(([lng, lat]) => toWorld(lng, lat))) }));
  const heights = new Map(JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/building-models.json'), 'utf8')).campuses[0].buildings.map((b) => [b.osm, b.height]));
  const inside = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, az] = r[i], [bx, bz] = r[j]; if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) c = !c; } return c; };
  const solid = (x, z) => feet.some((f) => f.rings.some((r) => inside(r, x, z)));
  const clear = (x, z, m = 0.7) => ![[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]].some(([a, b]) => solid(x + a, z + b));
  const deg = (dx, dz) => (Math.atan2(-dx, -dz) * 180) / Math.PI;
  const shots = [];
  const add = (name, x, z, yaw, eye, pitch) => { const [lng, lat] = fromWorld(x, z); for (const h of opt.hour.split(',')) shots.push({ name: opt.hour.includes(',') ? `${name}-h${h}` : name, lng, lat, yaw, eye, pitch, hour: Number(h) }); };
  for (const t of targets) {
    if (!/^(way|relation)\/\d+$/.test(t)) {
      const i = t.indexOf('='), q = new URLSearchParams(t.slice(i + 1));
      shots.push({ name: t.slice(0, i), lng: Number(q.get('lng')), lat: Number(q.get('lat')), yaw: Number(q.get('yaw')) || 0, eye: Number(q.get('eye')) || 1.7, pitch: Number(q.get('pitch')) || 0, hour: Number(q.get('hour') ?? opt.hour.split(',')[0]) });
      continue;
    }
    const f = feet.find((e) => e.osm === t); if (!f) { console.error(`no footprint ${t}`); continue; }
    const H = heights.get(t) ?? 12, D = Number(opt.dist), id = t.replace('/', ''), walls = [];
    for (const r of f.rings) for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 2.5) continue;
      const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      let n = [u[1], -u[0]]; if (inside(r, m[0] + n[0] * 0.4, m[1] + n[1] * 0.4)) n = [-n[0], -n[1]];
      let open = 0; while (open < D && clear(m[0] + n[0] * (open + 1.2), m[1] + n[1] * (open + 1.2), 0.3)) open += 0.5;
      if (open < 2.5) continue; // a party wall or a slot nobody stands in
      walls.push({ m, u, n, L, open, score: Math.min(L, 40) * Math.min(open, D) });
    }
    walls.sort((p, q) => q.score - p.score);
    const picked = []; // one per direction first
    for (const w of walls) if (picked.length < Number(opt.sides) && !picked.some((p) => p.n[0] * w.n[0] + p.n[1] * w.n[1] > 0.8)) picked.push(w);
    for (const w of walls) if (picked.length < Number(opt.sides) && !picked.includes(w)) picked.push(w);
    if (!picked.length) console.error(`${t}: no wall with open ground in front`);
    picked.forEach((w, k) => {
      const { m, u, n, L } = w, d = Math.min(D, w.open);
      for (const v of opt.views.split(',')) {
        if (v === 'front') add(`${id}-${k}-front`, m[0] + n[0] * d, m[1] + n[1] * d, deg(-n[0], -n[1]), 1.7, Math.min(24, Math.max(4, Math.atan2(Math.min(H, 16) / 2 - 1.7, d) * 180 / Math.PI)));
        if (v === 'close') add(`${id}-${k}-close`, m[0] + n[0] * Math.min(3, d), m[1] + n[1] * Math.min(3, d), deg(-n[0], -n[1]), 1.7, 6);
        if (v === 'rake') { // look along the wall from near one end
          for (const s of [-1, 1]) { const x = m[0] + n[0] * 2.2 + u[0] * s * L * 0.45, z = m[1] + n[1] * 2.2 + u[1] * s * L * 0.45; if (clear(x, z, 0.5)) { add(`${id}-${k}-rake`, x, z, deg(-s * u[0] - n[0] * 0.35, -s * u[1] - n[1] * 0.35), 1.7, 12); break; } }
        }
      }
    });
  }
  fs.mkdirSync(out, { recursive: true });
  const [width, height] = opt.size.split('x').map(Number);
  const browser = await chromium.launch(flags.has('mesa') ? { headless: false, args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] }
    : { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|GL Driver/.test(m.text()))) console.log(m.type(), m.text().slice(0, 300)); });
  const s0 = shots[0];
  await page.goto(`http://localhost:${port}/play.html?view=street&lng=${s0.lng}&lat=${s0.lat}&yaw=${s0.yaw}&hour=${s0.hour}&t=40&quality=${opt.quality}&pixels=${width * height}${opt.also ? `&${opt.also}` : ""}`);
  await page.waitForFunction(() => document.getElementById('loading').hidden && window.__sim?.frame.calls > 0, null, { timeout: 120000 });
  await page.addStyleTag({ content: '#help,#credit,#stats,#hint{display:none!important}' });
  const files = [];
  for (const s of shots) {
    await page.evaluate((v) => { const p = __sim.ctx.params; for (const k of ['lng', 'lat', 'yaw', 'eye', 'pitch']) p.set(k, String(v[k])); __sim.clock.setHours(v.hour); }, s);
    // let culling and streamed detail settle on a tiny render target (software GL is slow per pixel),
    // until the triangle count holds; then draw two frames at full size
    await page.evaluate(async (full) => {
      const S = __sim, frame = () => new Promise((r) => requestAnimationFrame(r));
      const size = (n) => { S.quality.pixelOverride = n; window.dispatchEvent(new Event('resize')); };
      size(50_000);
      let same = 0, last = -1; const t0 = performance.now();
      for (let i = 0; (i < 6 || same < 3) && performance.now() - t0 < 6000; i++) { await frame(); const n = S.frame.triangles; same = n === last ? same + 1 : 0; last = n; }
      size(full); await frame(); await frame();
    }, width * height);
    const file = path.join(out, `${s.name}.png`);
    await page.screenshot({ path: file }); files.push(file);
    const f = await page.evaluate(() => ({ calls: __sim.frame.calls, tris: __sim.frame.triangles }));
    console.log(`${s.name}  ${f.calls} calls  ${f.tris.toLocaleString()} tris  lng=${s.lng.toFixed(6)}&lat=${s.lat.toFixed(6)}&yaw=${s.yaw.toFixed(1)}&eye=${s.eye}&pitch=${s.pitch.toFixed(1)}&hour=${s.hour}`);
  }
  await browser.close();
  if (flags.has('sheet') && files.length > 1) {
    const cols = files.length > 6 ? 3 : 2, sheet = path.join(out, 'sheet.png');
    execFileSync('montage', [...files.flatMap((f) => ['-label', path.basename(f, '.png'), f]), '-tile', `${cols}x`, '-geometry', cols === 3 ? '640x360+4+4' : '960x540+4+4', sheet]);
    console.log('sheet', sheet);
  }
})().catch((e) => { console.error(e); process.exit(1); });
